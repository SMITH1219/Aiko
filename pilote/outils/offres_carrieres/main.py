"""Career Site Jobs Feed — point d'entrée Apify (SDK Python 4.3, pay-per-event).

Une ligne par offre d'emploi lue sur les pages carrières des entreprises (11 plateformes). Deux modes :
- recherche : sans liste d'entreprises, on cherche dans l'index collecté chaque jour sur des dizaines de milliers de
  pages carrières (mots-clés, pays, lieu, ancienneté, télétravail, salaire publié) ;
- entreprises : avec une liste, on lit en direct la page carrières de chacune.
Mode « nouvelles offres seulement » dans les deux cas. Aucune donnée personnelle.
"""
from __future__ import annotations

import asyncio
import gzip
import hashlib
import heapq
import json
import os
import random
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

import httpx
from apify import Actor

from .extractor import MAX_DETAILS_BAMBOOHR, MAX_OFFRES_SMARTRECRUITERS, NORMALISER, URL_API, domaine, liens_ats, lire_entree, personio_depuis_xml, teamtailor_depuis_rss
from .extractor import filtrer_offres, ligne_offre

EVENEMENT = "job-listing"
UA = "CareerSiteJobsFeed/1.0 (Apify Actor)"
ECHELLE_ATTENTE = float(os.environ.get("AIKO_BACKOFF_SCALE", "1"))
MAGASIN_SUIVI = "aiko-career-jobs-seen"
URL_SURCHARGE = {a: os.environ.get(f"AIKO_{a.upper()}_URL") for a in URL_API}   # pour les tests
# Adresse de l'index : secret posé par le pilote au déploiement (l'identifiant du magasin n'est écrit nulle part
# en clair, sinon n'importe qui lirait l'index sans passer par l'outil) ; l'adresse par nom ne sert que de secours.
URLS_INDEX = [u for u in (os.environ.get("AIKO_INDEX_URL"),
                           os.environ.get("AIKO_INDEX_SECOURS", "https://api.apify.com/v2/key-value-stores/aiko-data~jobs-index/records")) if u]
LOT = 500   # offres envoyées (et facturées) par appel
SOURCE_INDEX = {"par": "none"}   # adresse qui a répondu (jamais l'adresse elle-même) : contrôlé par le pilote
CLES_INDEX = {"a": "ats", "s": "board", "c": "company", "i": "id", "t": "title", "d": "department", "l": "location",
              "p": "country", "r": "remote", "j": "published_at", "u": "url", "n": "salary_min", "x": "salary_max",
              "v": "salary_currency"}


async def _get_index(client: httpx.AsyncClient, cle: str) -> httpx.Response:
    for essai in range(4):
        for base in URLS_INDEX:
            try:
                r = await client.get(f"{base}/{cle}", timeout=120, headers={"User-Agent": UA})
                if r.status_code == 200:
                    SOURCE_INDEX["par"] = "secret" if base == os.environ.get("AIKO_INDEX_URL") else "name"
                    return r
            except httpx.HTTPError:
                pass
        await asyncio.sleep((2 ** essai + random.random()) * ECHELLE_ATTENTE)
    raise RuntimeError(f"index illisible ({cle})")


def offre_index(court: Dict[str, Any]) -> Dict[str, Any]:
    """Une ligne courte de l'index remise au format des offres lues en direct."""
    o: Dict[str, Any] = {long: court.get(c) for c, long in CLES_INDEX.items()}
    o["remote"] = bool(o["remote"])
    return o


def nombre(v: Any) -> Optional[float]:
    """Salaire en nombre (certaines plateformes le publient en texte) ; None s'il n'est pas lisible."""
    try:
        return float(v) if v not in (None, "") else None
    except (TypeError, ValueError):
        return None


def ligne(entree: str, ats: str, slug: str, o: Dict[str, Any], societe: str) -> Dict[str, Any]:
    l = {**ligne_offre(entree, ats, slug, o), "company": societe}
    l["salary_min"], l["salary_max"] = nombre(l.get("salary_min")), nombre(l.get("salary_max"))
    return l


def garder(o: Dict[str, Any], lieux: List[str], salaire: bool) -> bool:
    if salaire and o.get("salary_min") is None and o.get("salary_max") is None:
        return False
    if lieux:
        lieu = (o.get("location") or "").lower()
        if not any(x in lieu for x in lieux):
            return False
    return True


async def chercher_index(client: httpx.AsyncClient, mots: List[str], pays: List[str], jours: Optional[int], teletravail: bool,
                         lieux: List[str], salaire: bool, societes: List[str], plafond: int, vus: set,
                         aujourd_hui) -> Tuple[List[Dict[str, Any]], int, Dict[str, Any]]:
    """Les offres de l'index qui passent les filtres, les plus récentes d'abord (plafond). Rend (offres, total, manifeste)."""
    manifeste = (await _get_index(client, "manifeste")).json()
    tas: List[Tuple[str, int, Dict[str, Any]]] = []
    total = n = 0
    for f in manifeste.get("fichiers", []):
        brut = gzip.decompress((await _get_index(client, f["nom"])).content).decode("utf-8")
        for texte in brut.split("\n"):          # pas splitlines() : un titre peut contenir un séparateur Unicode (U+2028)
            if not texte or (mots and not any(m in texte.lower() for m in mots)):      # tri rapide avant de décoder la ligne
                continue
            try:
                o = offre_index(json.loads(texte))
            except ValueError:
                continue
            if societes and not any(s in (o.get("company") or "").lower() or s == (o.get("board") or "").lower() for s in societes):
                continue
            if not garder(o, lieux, salaire) or not filtrer_offres([o], mots, pays, jours, teletravail, aujourd_hui):
                continue
            total += 1
            if cle_vue(o) in vus:
                continue
            n += 1
            element = (o.get("published_at") or "", n, o)
            if len(tas) < plafond:
                heapq.heappush(tas, element)
            else:
                heapq.heappushpop(tas, element)
        await asyncio.sleep(0)
    return [o for _, _, o in sorted(tas, key=lambda e: (e[0], -e[1]), reverse=True)], total, manifeste


def cle_vue(o: Dict[str, Any]) -> str:
    return hashlib.sha256(f"{o.get('ats')}:{o.get('board')}:{o.get('id')}".encode()).hexdigest()[:14]


async def _lire(client: httpx.AsyncClient, ats: str, slug: str) -> Optional[Any]:
    """Réponse JSON de l'ATS, ou None si l'entreprise n'y a pas de page (404) ou si la page est vide."""
    if ats == "smartrecruiters":
        return await _lire_smartrecruiters(client, slug)
    if ats == "bamboohr":
        return await _lire_bamboohr(client, slug)
    return await _get(client, ats, (URL_SURCHARGE.get(ats) or URL_API[ats]).format(slug=slug), slug)


async def _lire_smartrecruiters(client: httpx.AsyncClient, slug: str) -> Optional[Dict[str, Any]]:
    """Pages de 100 offres réunies ; une entreprise inconnue répond 200 avec totalFound = 0."""
    tout: List[Dict[str, Any]] = []
    total = None
    for offset in range(0, MAX_OFFRES_SMARTRECRUITERS, 100):
        url = (URL_SURCHARGE.get("smartrecruiters") or URL_API["smartrecruiters"]).format(slug=slug, offset=offset)
        page = await _get(client, "smartrecruiters", url, slug)
        if not page:
            break
        total = int(page.get("totalFound") or 0)
        tout += page.get("content") or []
        if not page.get("content") or len(tout) >= total:
            break
        await asyncio.sleep(0.2 * ECHELLE_ATTENTE)
    return {"content": tout, "totalFound": total} if tout else None


async def _lire_bamboohr(client: httpx.AsyncClient, slug: str) -> Optional[Dict[str, Any]]:
    """Liste publique, puis la fiche de chaque offre (100 au plus) pour la date de publication, le salaire et le pays."""
    liste = await _get(client, "bamboohr", (URL_SURCHARGE.get("bamboohr") or URL_API["bamboohr"]).format(slug=slug), slug)
    if not liste:
        return None
    base = (URL_SURCHARGE.get("bamboohr") or URL_API["bamboohr"]).format(slug=slug).rsplit("/list", 1)[0]
    sem = asyncio.Semaphore(4)

    async def fiche(j: Dict[str, Any]) -> None:
        async with sem:
            try:
                r = await client.get(f"{base}/{j.get('id')}/detail", timeout=30, headers={"User-Agent": UA, "Accept": "application/json"})
                if r.status_code == 200 and "json" in r.headers.get("content-type", ""):
                    j["_detail"] = (r.json().get("result") or {}).get("jobOpening") or {}
            except Exception:   # la fiche manque : l'offre reste, sans date ni salaire
                pass
    await asyncio.gather(*(fiche(j) for j in (liste.get("result") or [])[:MAX_DETAILS_BAMBOOHR]))
    return liste


async def _get(client: httpx.AsyncClient, ats: str, url: str, slug: str) -> Optional[Any]:
    for essai in range(4):
        try:
            r = await client.get(url, timeout=60, headers={"User-Agent": UA, "Accept": "application/json"})
            if r.status_code == 200 and ats == "bamboohr" and "json" not in r.headers.get("content-type", ""):
                return None   # entreprise inconnue : BambooHR renvoie vers sa page d'accueil
            if r.status_code == 200:
                data = personio_depuis_xml(r.text) if ats == "personio" else teamtailor_depuis_rss(r.text) if ats == "teamtailor" else r.json()
                vide = (ats == "greenhouse" and not any(d.get("jobs") for d in data.get("departments") or [])) or \
                       (ats == "lever" and not data) or (ats == "ashby" and not data.get("jobs")) or \
                       (ats == "smartrecruiters" and not data.get("content")) or \
                       (ats == "personio" and not data.get("positions")) or (ats == "recruitee" and not data.get("offers")) or \
                       (ats in ("rippling", "breezy") and not data) or (ats == "pinpoint" and not data.get("data")) or (ats == "teamtailor" and not data.get("items")) or \
                       (ats == "bamboohr" and not data.get("result"))
                return None if vide else data
            if r.status_code in (404, 400, 403):
                return None
        except Exception as e:   # réseau, JSON ou XML illisible (page HTML à la place du flux) : nouvel essai puis abandon
            if type(e).__name__ == "ParseError":
                return None
            Actor.log.warning(f"{ats}/{slug} : réseau ({type(e).__name__}), nouvel essai")
        await asyncio.sleep((2 ** (essai + 1) + random.random()) * ECHELLE_ATTENTE)
    return None


async def _liens_du_site(client: httpx.AsyncClient, dom: str) -> List[Tuple[str, str]]:
    """Cherche sur le site de l'entreprise (accueil, /careers, /jobs) un lien vers sa page carrières hébergée."""
    trouves: List[Tuple[str, str]] = []
    for chemin in ("/careers", "/jobs", "/"):
        try:
            r = await client.get(f"https://{dom}{chemin}", timeout=20,
                                 headers={"User-Agent": "Mozilla/5.0 (compatible; HiringSignalsByCompany/1.0)"})
            if r.status_code == 200:
                for c in liens_ats(r.text[:2_000_000]):
                    if c not in trouves:
                        trouves.append(c)
                if trouves:
                    break
        except Exception:
            continue
    return trouves


async def _trouver(client: httpx.AsyncClient, entree: str) -> Optional[Tuple[str, str, Any]]:
    candidats = lire_entree(entree)
    dom = domaine(entree)
    if dom and not any(entree.lower().find(h) >= 0 for h in ("greenhouse.io", "lever.co", "ashbyhq.com", "smartrecruiters.com",
                                                             "personio.", "recruitee.com", "rippling.com", "breezy.hr", "pinpointhq.com", "teamtailor.com", "bamboohr.com")):
        candidats = (await _liens_du_site(client, dom)) + candidats
    for ats, slug in candidats:
        data = await _lire(client, ats, slug)
        if data is not None:
            return ats, slug, data
    return None


async def main() -> None:
    async with Actor:
        e = await Actor.get_input() or {}
        entreprises = list(dict.fromkeys(c.strip() for c in (e.get("companies") or []) if isinstance(c, str) and c.strip()))[:500]
        mots = [m.strip() for m in (e.get("keywords") or []) if isinstance(m, str) and m.strip()][:30]
        pays = [p.strip().upper() for p in (e.get("countries") or []) if isinstance(p, str) and p.strip()]
        jours = int(e["postedWithinDays"]) if e.get("postedWithinDays") not in (None, "", 0) else None
        teletravail = bool(e.get("remoteOnly", False))
        nouveaux = bool(e.get("onlyNew", False))
        plafond = max(1, min(int(e.get("maxJobs", 1000) or 1000), 50000))
        lieux = [x.strip().lower() for x in (e.get("locations") or []) if isinstance(x, str) and x.strip()][:30]
        salaire = bool(e.get("salaryOnly", False))
        magasin = await Actor.open_key_value_store(name=MAGASIN_SUIVI) if nouveaux else None
        aujourd_hui = datetime.now(timezone.utc).date()
        if not entreprises:          # mode recherche : dans l'index collecté chaque jour
            filtres = json.dumps([sorted(m.lower() for m in mots), sorted(pays), jours, teletravail, lieux, salaire], sort_keys=True)
            cle = "seen-index-" + hashlib.sha256(filtres.encode()).hexdigest()[:16]
            vus = set((await magasin.get_value(cle)) or []) if magasin else set()
            async with httpx.AsyncClient(follow_redirects=True) as client:
                try:
                    offres, total, manifeste = await chercher_index(client, [m.lower() for m in mots], pays, jours, teletravail,
                                                                    lieux, salaire, [], plafond, vus, aujourd_hui)
                except Exception as err:
                    await Actor.fail(status_message=f"Job index temporarily unavailable ({type(err).__name__}). Nothing was charged; please retry.")
                    return
            Actor.log.info(f"Index source: {SOURCE_INDEX['par']}")
            livres = 0
            for debut in range(0, len(offres), LOT):          # par lots : un appel pour 500 offres, facturées une à une
                lot = offres[debut:debut + LOT]
                res = await Actor.push_data([ligne(o.get("company") or o["board"], o["ats"], o["board"], o, o.get("company") or o["board"])
                                             for o in lot], charged_event_name=EVENEMENT)
                # hors facturation à l'événement (essais locaux), charged_count vaut 0 sans que la limite soit atteinte
                envoyes = len(lot) if res is None or (not res.charged_count and not res.event_charge_limit_reached) else min(len(lot), res.charged_count)
                livres += envoyes
                vus.update(cle_vue(o) for o in lot[:envoyes])
                if res is not None and res.event_charge_limit_reached:
                    Actor.log.info("Budget du client atteint : arrêt.")
                    break
            if magasin:
                await magasin.set_value(cle, list(vus)[-200000:])
            await Actor.set_status_message(f"{livres} jobs delivered out of {total} matching, from an index of "
                                           f"{manifeste.get('offres')} open jobs refreshed {str(manifeste.get('collecte'))[:10]}.")
            return
        livres, introuvables, trouves = 0, [], 0
        async with httpx.AsyncClient(follow_redirects=True) as client:
            for entree in entreprises:
                if livres >= plafond:
                    break
                trouve = await _trouver(client, entree)
                if not trouve:
                    introuvables.append(entree)
                    continue
                ats, slug, data = trouve
                offres = NORMALISER[ats](data, slug) if ats in ("personio", "bamboohr") else NORMALISER[ats](data)
                offres = [o for o in filtrer_offres(offres, mots, pays, jours, teletravail, aujourd_hui) if garder(o, lieux, salaire)]
                trouves += len(offres)
                cle = "seen-" + hashlib.sha256(f"{ats}:{slug}".encode()).hexdigest()[:16]
                vus = set((await magasin.get_value(cle)) or []) if magasin else set()
                nouveaux_ids = []
                arret = False
                for o in sorted(offres, key=lambda o: o["published_at"] or "", reverse=True):
                    if livres >= plafond:
                        break
                    if o["id"] in vus:
                        continue
                    res = await Actor.push_data(ligne(entree, ats, slug, o, slug), charged_event_name=EVENEMENT)   # 1 offre livrée = 1 événement
                    livres += 1
                    nouveaux_ids.append(o["id"])
                    if res is not None and res.event_charge_limit_reached:
                        arret = True
                        break
                if magasin:
                    await magasin.set_value(cle, (list(vus) + nouveaux_ids)[-20000:])
                if arret:
                    Actor.log.info("Budget du client atteint : arrêt.")
                    break
                await asyncio.sleep(0.2 * ECHELLE_ATTENTE)
        if introuvables:
            Actor.log.warning("Aucune page carrières trouvée (non facturé) pour : " + ", ".join(introuvables[:50]))
        await Actor.set_status_message(f"{livres} jobs delivered ({trouves} matching), {len(introuvables)} companies not found (not charged).")


if __name__ == "__main__":
    asyncio.run(main())
