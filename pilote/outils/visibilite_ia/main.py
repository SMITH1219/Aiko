"""AI Visibility Tracker — point d'entrée Apify (SDK Python 4.3, pay-per-event).

Pose les questions choisies par le client aux API OFFICIELLES (OpenAI Responses + web_search, Perplexity Agent API
+ web_search), puis mesure si sa marque est citée, à quelle place, face à quels concurrents, avec quelles sources.

Sécurité et argent (décidé le 11 déc. 2026) :
- Clés de la plateforme (variables d'environnement secrètes OPENAI_API_KEY / PERPLEXITY_API_KEY) : modèles limités à
  une liste au coût connu, réponse plafonnée en tokens, plafond quotidien global, budget du client réservé AVANT
  chaque appel payant, et refus de tourner si le prix des événements n'est pas configuré (sinon on paierait l'API
  sans être payé).
- Clé du client (champ secret, chiffré par Apify) : n'importe quel modèle, événement « own-key-answer » moins cher.
- Les adresses des API ne viennent JAMAIS de l'entrée (une adresse fournie par le client pourrait lui envoyer nos clés).
- Aucune clé n'est écrite dans les journaux ni dans les résultats.
"""
from __future__ import annotations

import asyncio
import json
import os
import random
from datetime import datetime, timezone
from decimal import Decimal
from typing import Any, Dict, List, Optional

import httpx
from apify import Actor

from .extractor import (analyser, concurrent_depuis_texte, cout_api, entite, lire_openai, lire_perplexity, masquer, resume)

MOTEURS = ("openai", "perplexity")
EVENEMENT_CLE_CLIENT = "own-key-answer"
MODELE_DEFAUT = {"openai": "gpt-6-luna", "perplexity": "fast"}   # « fast » = préréglage Perplexity qui remplace Sonar
# Modèles permis avec NOS clés → événement facturé (chacun a un prix qui couvre son coût dans le pire cas)
MODELES_PLATEFORME: Dict[str, Dict[str, str]] = json.loads(os.environ.get("AIKO_PLATFORM_MODELS", "") or json.dumps({
    "openai": {"gpt-6-luna": "openai-answer", "gpt-6.2-sol": "openai-premium-answer"},
    "perplexity": {"fast": "perplexity-answer"},
}))
# Coût d'API estimé PRUDEMMENT (arrondi vers le haut) pour surveiller la marge réelle : $ par million de tokens (entrée, sortie)
COUTS: Dict[str, Any] = json.loads(os.environ.get("AIKO_COST_TABLE", "") or json.dumps({
    "openai_web_search_call": 0.01, "openai_models": {"gpt-6-luna": [0.10, 0.50], "gpt-6.2-sol": [2.0, 10.0]},
    "openai_unknown_model": [10.0, 50.0], "perplexity_fallback_answer": 0.02,
}))
SEUIL_COUT = float(os.environ.get("AIKO_MAX_COST_RATIO", "0.6"))   # coût réel > 60 % du prix encaissé → arrêt de nos clés
MIN_REPONSES_SEUIL = int(os.environ.get("AIKO_COST_RATIO_MIN_ANSWERS", "20"))
ADRESSE = {  # jamais depuis l'entrée du client
    "openai": os.environ.get("AIKO_OPENAI_BASE_URL", "https://api.openai.com").rstrip("/") + "/v1/responses",
    "perplexity": os.environ.get("AIKO_PERPLEXITY_BASE_URL", "https://api.perplexity.ai").rstrip("/") + "/v1/agent",
}
CLE_ENV = {"openai": "OPENAI_API_KEY", "perplexity": "PERPLEXITY_API_KEY"}
CLE_ENTREE = {"openai": "openaiApiKey", "perplexity": "perplexityApiKey"}
MODELE_ENTREE = {"openai": "openaiModel", "perplexity": "perplexityModel"}
MAX_TOKENS_SORTIE = int(os.environ.get("AIKO_MAX_OUTPUT_TOKENS", "1500"))
PLAFOND_JOUR = int(os.environ.get("AIKO_DAILY_PLATFORM_ANSWER_CAP", "2000"))
MAGASIN_GARDE = "aiko-ai-visibility-guard"
TEMPS_MAX_S = 120.0
ECHELLE_ATTENTE = float(os.environ.get("AIKO_BACKOFF_SCALE", "1"))   # 1 en production ; plus petit dans les tests


class ErreurCle(Exception):
    """Clé refusée (401/403) : inutile de réessayer avec ce moteur."""


class ErreurAppel(Exception):
    pass


def _texte_liste(v: Any) -> List[str]:
    return [x.strip() for x in (v or []) if isinstance(x, str) and x.strip()]


async def appeler(client: httpx.AsyncClient, moteur: str, cle: str, modele: str, question: str, pays: Optional[str]) -> Dict[str, Any]:
    if moteur == "openai":
        outil: Dict[str, Any] = {"type": "web_search", "search_context_size": "low"}
        if pays:
            outil["user_location"] = {"type": "approximate", "country": pays}
        corps = {"model": modele, "input": question, "tools": [outil], "max_output_tokens": MAX_TOKENS_SORTIE,
                 "include": ["web_search_call.action.sources"]}   # liste complète des sources consultées
    elif "/" not in modele:
        # Préréglage Perplexity (ex. « fast ») : il fournit lui-même le modèle et l'outil web_search
        corps = {"preset": modele, "input": question}
    else:
        corps = {"model": modele, "input": question, "tools": [{"type": "web_search"}], "max_output_tokens": MAX_TOKENS_SORTIE}
    derniere = ""
    for essai in range(4):
        try:
            r = await client.post(ADRESSE[moteur], json=corps, headers={"Authorization": f"Bearer {cle}"}, timeout=TEMPS_MAX_S)
        except httpx.HTTPError as e:
            derniere = f"réseau : {type(e).__name__}"
        else:
            if r.status_code == 200:
                try:
                    return r.json()
                except ValueError:
                    raise ErreurAppel("réponse illisible (pas du JSON)")
            message = masquer(r.text[:300])
            if r.status_code in (401, 402, 403) or any(k in r.text for k in ("credit_balance_exhausted", "insufficient_quota", "insufficient credits")):
                raise ErreurCle(f"{moteur} indisponible pour le moment (clé ou crédit) ({r.status_code})")
            if r.status_code not in (408, 409, 429, 500, 502, 503, 504):
                raise ErreurAppel(f"{moteur} a refusé la requête ({r.status_code}) : {message}")
            derniere = f"{moteur} indisponible ({r.status_code})"
            attente = r.headers.get("retry-after", "")
            if attente.isdigit() and int(attente) <= 30:
                await asyncio.sleep(int(attente) * ECHELLE_ATTENTE)
                continue
        if essai < 3:
            await asyncio.sleep((min(30, 2 ** (essai + 1)) + random.random()) * ECHELLE_ATTENTE)
    raise ErreurAppel(derniere or "échec répété")


async def main() -> None:
    async with Actor:
        e = await Actor.get_input() or {}
        marque = (e.get("brand") or "").strip()
        questions = list(dict.fromkeys(q[:1000] for q in _texte_liste(e.get("prompts"))))
        moteurs = [m for m in (e.get("engines") or list(MOTEURS)) if m in MOTEURS]
        repetitions = max(1, min(int(e.get("repetitions", 1) or 1), 5))
        max_reponses = max(1, min(int(e.get("maxAnswers", 200) or 200), 5000))
        concurrence = max(1, min(int(e.get("maxConcurrency", 4) or 4), 10))
        pays = (e.get("country") or "").strip().upper() or None
        if not marque:
            await Actor.fail(status_message="Le champ « brand » est obligatoire.")
            return
        if not questions:
            await Actor.fail(status_message="Ajoutez au moins une question dans « prompts ».")
            return
        if not moteurs:
            await Actor.fail(status_message="Choisissez au moins un moteur : openai, perplexity.")
            return
        if pays and (len(pays) != 2 or not pays.isalpha()):
            await Actor.fail(status_message="« country » doit être un code pays à 2 lettres (ex. CH, FR, US).")
            return

        entites = [entite(marque, _texte_liste(e.get("brandAliases")), _texte_liste(e.get("brandDomains")), est_marque=True)]
        entites += [c for c in (concurrent_depuis_texte(x) for x in _texte_liste(e.get("competitors"))[:50]) if c]

        cm = Actor.get_charging_manager()
        infos = cm.get_pricing_info()
        prix = {k: Decimal(str(v)) for k, v in (infos.per_event_prices or {}).items()}

        garde = await Actor.open_key_value_store(name=MAGASIN_GARDE)
        aujourd_hui = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        jour, jour_cout = "used-" + aujourd_hui, "cost-" + aujourd_hui
        compta = dict(await garde.get_value(jour_cout) or {}) or {"answers": 0, "cost": 0.0, "revenue": 0.0}
        en_pause = bool(await garde.get_value("PAUSE-" + aujourd_hui))

        # Configuration de chaque moteur : clé, modèle, événement facturé
        conf: Dict[str, Dict[str, Any]] = {}
        refus: List[str] = []
        for m in moteurs:
            cle_client = (e.get(CLE_ENTREE[m]) or "").strip()
            cle = cle_client or os.environ.get(CLE_ENV[m], "").strip()
            modele = (e.get(MODELE_ENTREE[m]) or MODELE_DEFAUT[m]).strip()
            if not cle:
                refus.append(f"{m} : aucune clé disponible")
                continue
            if not cle_client:
                if modele not in MODELES_PLATEFORME[m]:
                    refus.append(f"{m} : avec nos clés, modèles possibles {', '.join(MODELES_PLATEFORME[m])} (ou fournissez votre propre clé)")
                    continue
                if en_pause:
                    refus.append(f"{m} : service avec nos clés en pause de sécurité aujourd'hui (fournissez votre propre clé)")
                    continue
                prix_ok = infos.is_pay_per_event and prix.get(MODELES_PLATEFORME[m][modele], Decimal(0)) > 0
                if not prix_ok and os.environ.get("AIKO_ALLOW_UNPRICED") != "1":
                    refus.append(f"{m} : tarif non configuré, nos clés ne sont pas utilisées")
                    continue
            conf[m] = {"cle": cle, "modele": modele, "propre": bool(cle_client),
                       "evenement": EVENEMENT_CLE_CLIENT if cle_client else MODELES_PLATEFORME[m][modele], "actif": True}
        for r in refus:
            Actor.log.warning(r)
            await Actor.push_data({"prompt": "", "engine": r.split(" :")[0], "error": r})   # non facturé
        if not conf:
            await Actor.fail(status_message="Aucun moteur utilisable : " + " ; ".join(refus))
            return

        taches = [(q, m, i + 1) for q in questions for m in conf for i in range(repetitions)][:max_reponses]
        verrou = asyncio.Lock()
        etat = {"reserve_usd": Decimal(0), "plateforme_jour": int(await garde.get_value(jour) or 0), "stop": False, "faits": 0}
        lignes: List[Dict[str, Any]] = []

        async def reserver(m: str) -> bool:
            """Réserve le prix de la réponse AVANT l'appel payant ; refuse si budget client ou plafond du jour atteint."""
            async with verrou:
                if etat["stop"] or not conf[m]["actif"]:
                    return False
                if not conf[m]["propre"] and etat["plateforme_jour"] >= PLAFOND_JOUR:
                    etat["stop"] = True
                    Actor.log.warning("Plafond quotidien de réponses avec nos clés atteint : arrêt.")
                    return False
                p = prix.get(conf[m]["evenement"], Decimal(0))
                if infos.is_pay_per_event and p > 0:
                    reste = Decimal(str(infos.max_total_charge_usd)) - cm.calculate_total_charged_amount() - etat["reserve_usd"]
                    if reste < p:
                        etat["stop"] = True
                        Actor.log.info("Budget du client atteint : arrêt.")
                        return False
                etat["reserve_usd"] += p
                if not conf[m]["propre"]:
                    etat["plateforme_jour"] += 1
                return True

        async def liberer(m: str, utilise_api: bool) -> None:
            async with verrou:
                etat["reserve_usd"] -= prix.get(conf[m]["evenement"], Decimal(0))
                if not conf[m]["propre"] and not utilise_api:
                    etat["plateforme_jour"] -= 1

        sem = asyncio.Semaphore(concurrence)
        async with httpx.AsyncClient(follow_redirects=False) as client:
            async def traiter(q: str, m: str, rep: int) -> None:
                async with sem:
                    if not await reserver(m):
                        return
                    c = conf[m]
                    base = {"prompt": q, "engine": m, "model": c["modele"], "run_index": rep,
                            "key_source": "own" if c["propre"] else "platform"}
                    api_utilisee = False
                    reserve = {"libre": False}

                    async def rendre() -> None:
                        if not reserve["libre"]:
                            reserve["libre"] = True
                            await liberer(m, api_utilisee)
                    try:
                        api_utilisee = True
                        brut = await appeler(client, m, c["cle"], c["modele"], q, pays)
                        if not c["propre"]:   # le coût compte même si la réponse est inutilisable (non facturée)
                            async with verrou:
                                compta["cost"] = round(compta["cost"] + cout_api(m, c["modele"], brut, COUTS), 6)
                        texte, cites, meta = (lire_openai if m == "openai" else lire_perplexity)(brut)
                        if meta.get("status") == "failed" or not texte:
                            raise ErreurAppel(f"{m} n'a pas donné de réponse (statut {meta.get('status')})")
                        ligne = {**base, "model": meta.get("model") or c["modele"], "answer": texte,
                                 "truncated": meta.get("status") == "incomplete", "citations": cites,
                                 **analyser(texte, cites, entites), "answered_at": datetime.now(timezone.utc).isoformat(),
                                 "charged_event": c["evenement"]}
                        async with verrou:
                            etat["reserve_usd"] -= prix.get(c["evenement"], Decimal(0))
                            reserve["libre"] = True
                            res = await Actor.push_data(ligne, charged_event_name=c["evenement"])   # facturé : réponse livrée
                            if res is not None and res.event_charge_limit_reached:
                                etat["stop"] = True
                            if not c["propre"]:
                                await garde.set_value(jour, etat["plateforme_jour"])
                                compta["answers"] += 1
                                compta["revenue"] = round(compta["revenue"] + float(prix.get(c["evenement"], Decimal(0))) * 0.8, 6)
                                await garde.set_value(jour_cout, compta)
                                if compta["answers"] >= MIN_REPONSES_SEUIL and compta["cost"] > SEUIL_COUT * compta["revenue"]:
                                    # Coupe-circuit : la marge réelle est mauvaise → plus aucun appel avec nos clés aujourd'hui
                                    for autre in conf.values():
                                        if not autre["propre"]:
                                            autre["actif"] = False
                                    await garde.set_value("PAUSE-" + aujourd_hui, {"reason": "cost ratio", **compta})
                                    Actor.log.warning("Coupe-circuit : coût réel trop élevé par rapport au prix, nos clés sont en pause pour aujourd'hui.")
                            etat["faits"] += 1
                        lignes.append(ligne)
                        await Actor.set_status_message(f"{etat['faits']}/{len(taches)} réponses")
                    except ErreurCle as err:
                        await rendre()
                        async with verrou:
                            premier = c["actif"]
                            c["actif"] = False
                        if premier:
                            await Actor.push_data({**base, "error": str(err)})   # non facturé
                    except (ErreurAppel, ValueError, KeyError, TypeError, AttributeError) as err:
                        await rendre()
                        await Actor.push_data({**base, "error": masquer(str(err))[:300]})   # non facturé
                    except Exception as err:   # imprévu : on journalise sans clé, la suite du lancement continue
                        await rendre()
                        Actor.log.error(f"Erreur imprévue ({m}) : {masquer(repr(err))[:300]}")
                        await Actor.push_data({**base, "error": "erreur interne, réponse non facturée"})

            await asyncio.gather(*(traiter(*t) for t in taches))

        await garde.set_value(jour_cout, compta)   # coût du jour à jour, même si toutes les réponses ont échoué
        synthese = resume(lignes, marque)
        await Actor.set_value("SUMMARY", synthese)
        await Actor.set_status_message(f"Terminé : {etat['faits']} réponses analysées sur {len(taches)} prévues.")


if __name__ == "__main__":
    asyncio.run(main())
