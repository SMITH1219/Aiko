"""Public Tenders Monitor — EU (TED) + UK (Find a Tender) + Canada (CanadaBuys), point d'entrée Apify (SDK Python 4.3, pay-per-event).

Un seul outil pour suivre les appels d'offres publics européens et britanniques : mots-clés, codes CPV, pays,
valeur minimale, échéance, et mode « nouveaux seulement » pour une veille planifiée. Données au niveau organisation,
aucun contact personnel. Mentions de source et de licence sur chaque ligne.
"""
from __future__ import annotations

import asyncio
import csv
import io
import hashlib
import json
import os
import random
from datetime import date, datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

import httpx
from apify import Actor

from .extractor import CHAMPS_TED, cle_suivi, garder, noter_pertinence, normaliser_canada, normaliser_fts, normaliser_ted, requete_ted

EVENEMENT = "tender-notice"
TED_URL = os.environ.get("AIKO_TED_URL", "https://api.ted.europa.eu/v3/notices/search")
FTS_URL = os.environ.get("AIKO_FTS_URL", "https://www.find-tender.service.gov.uk/api/1.0/ocdsReleasePackages")
CA_URL = os.environ.get("AIKO_CA_URL", "https://canadabuys.canada.ca/opendata/pub/openTenderNotice-ouvertAvisAppelOffres.csv")
SOURCES = ("eu-ted", "uk-fts", "ca-canadabuys")
ECHELLE_ATTENTE = float(os.environ.get("AIKO_BACKOFF_SCALE", "1"))
UA = "PublicTendersMonitor/1.0 (Apify Actor)"
LICENCE = {"EU-TED": "Source: TED, © European Union — reused under the Commission reuse policy; fields normalised",
           "UK-FTS": "Contains public sector information licensed under the Open Government Licence v3.0",
           "CA-CANADABUYS": "Contains information licensed under the Open Government Licence - Canada"}
MAGASIN_SUIVI = "aiko-tenders-seen"


async def _requete(client: httpx.AsyncClient, methode: str, url: str, **kw: Any) -> Optional[Dict[str, Any]]:
    for essai in range(4):
        try:
            r = await client.request(methode, url, timeout=60, headers={"User-Agent": UA, "Accept": "application/json"}, **kw)
            if r.status_code == 200:
                return r.json()
            if r.status_code not in (429, 500, 502, 503, 504):
                Actor.log.warning(f"{url.split('/')[2]} a refusé la requête ({r.status_code}) : {r.text[:200]}")
                return None
        except (httpx.HTTPError, ValueError) as e:
            Actor.log.warning(f"réseau ({type(e).__name__}), nouvel essai")
        await asyncio.sleep((2 ** (essai + 1) + random.random()) * ECHELLE_ATTENTE)
    return None


async def lire_ted(client, mots, cpv, pays, depuis, ouverts, plafond) -> List[Dict[str, Any]]:
    q = requete_ted(mots, cpv, pays, depuis, ouverts)
    Actor.log.info(f"TED : {q}")
    out: List[Dict[str, Any]] = []
    for page in range(1, 151):
        rep = await _requete(client, "POST", TED_URL, json={"query": q, "fields": CHAMPS_TED, "limit": 100, "page": page,
                                                            "paginationMode": "PAGE_NUMBER"})
        if not rep:
            break
        notices = rep.get("notices") or []
        out += notices
        if not notices or len(out) >= plafond or len(out) >= int(rep.get("totalNoticeCount") or 0):
            break
        await asyncio.sleep(0.3 * ECHELLE_ATTENTE)
    return out


async def lire_fts(client, depuis: date, ouverts: bool, max_pages: int = 60) -> List[Dict[str, Any]]:
    params = {"limit": 100, "updatedFrom": depuis.strftime("%Y-%m-%dT00:00:00")}
    if ouverts:
        params["stages"] = "tender"
    url, par_ocid = FTS_URL, {}
    for _ in range(max_pages):
        rep = await _requete(client, "GET", url, params=params)
        if not rep:
            break
        for r in rep.get("releases") or []:
            precedent = par_ocid.get(r.get("ocid"))
            if not precedent or (r.get("date") or "") >= (precedent.get("date") or ""):
                par_ocid[r.get("ocid")] = r
        suivant = (rep.get("links") or {}).get("next")
        if not suivant or not rep.get("releases"):
            break
        url, params = suivant, None
        await asyncio.sleep(0.3 * ECHELLE_ATTENTE)
    return list(par_ocid.values())


async def lire_canada(client: httpx.AsyncClient) -> List[Dict[str, Any]]:
    """Fichier CSV officiel des avis fédéraux ouverts (environ 1 000 lignes, quelques Mo), relu en entier à chaque fois."""
    for essai in range(4):
        try:
            r = await client.get(CA_URL, timeout=120, headers={"User-Agent": UA})
            if r.status_code == 200:
                return list(csv.DictReader(io.StringIO(r.content.decode("utf-8-sig", errors="replace"))))
            if r.status_code not in (429, 500, 502, 503, 504):
                Actor.log.warning(f"CanadaBuys a refusé la requête ({r.status_code})")
                return []
        except httpx.HTTPError as e:
            Actor.log.warning(f"réseau ({type(e).__name__}), nouvel essai")
        await asyncio.sleep((2 ** (essai + 1) + random.random()) * ECHELLE_ATTENTE)
    return []


async def main() -> None:
    async with Actor:
        e = await Actor.get_input() or {}
        mots = [m.strip() for m in (e.get("keywords") or []) if isinstance(m, str) and m.strip()][:20]
        cpv = [c for c in (e.get("cpvCodes") or []) if isinstance(c, str) and c.strip()][:30]
        pays = [p.strip().upper() for p in (e.get("countries") or []) if isinstance(p, str) and p.strip()]
        sources = [s for s in (e.get("sources") or list(SOURCES)) if s in SOURCES]
        jours = max(1, min(int(e.get("publishedWithinDays", 7) or 7), 90))
        ouverts = bool(e.get("openOnly", True))
        valeur_min = float(e["minValue"]) if e.get("minValue") not in (None, "") else None
        plafond = max(1, min(int(e.get("maxResults", 500) or 500), 10000))
        nouveaux = bool(e.get("onlyNew", False))
        profil = (e.get("companyProfile") or "").strip()[:2000] if isinstance(e.get("companyProfile"), str) else ""
        note_min = max(0, min(int(e.get("minRelevance", 0) or 0), 100))
        if not sources:
            await Actor.fail(status_message="Choisissez au moins une source : eu-ted, uk-fts, ca-canadabuys.")
            return
        mauvais = [p for p in pays if len(p) != 2 or not p.isalpha()]
        if mauvais:
            await Actor.fail(status_message=f"Codes pays à 2 lettres attendus (ex. FR, DE, GB) : {', '.join(mauvais)}")
            return
        aujourd_hui = datetime.now(timezone.utc).date()
        depuis = aujourd_hui - timedelta(days=jours)

        vus: set = set()
        suivi_cle = ""
        if nouveaux:
            empreinte = json.dumps([sorted(mots), sorted(cpv), sorted(pays), sorted(sources), ouverts, valeur_min], sort_keys=True)
            suivi_cle = "seen-" + hashlib.sha256((e.get("monitorName") or empreinte).encode()).hexdigest()[:16]
            magasin = await Actor.open_key_value_store(name=MAGASIN_SUIVI)
            vus = set(await magasin.get_value(suivi_cle) or [])

        avis: List[Dict[str, Any]] = []
        async with httpx.AsyncClient(follow_redirects=True) as client:
            if "eu-ted" in sources:
                for n in await lire_ted(client, mots, cpv, [p for p in pays if p not in ("GB", "UK")] if pays else [], depuis, ouverts, plafond * 2):
                    a = normaliser_ted(n, aujourd_hui)
                    if a and garder(a, [], cpv, valeur_min, ouverts, aujourd_hui):   # mots-clés déjà filtrés par TED
                        avis.append(a)
            if "uk-fts" in sources and (not pays or "GB" in pays or "UK" in pays):
                for r in await lire_fts(client, depuis, ouverts):
                    a = normaliser_fts(r, aujourd_hui)
                    if a and garder(a, mots, cpv, valeur_min, ouverts, aujourd_hui):
                        avis.append(a)

            if "ca-canadabuys" in sources and (not pays or "CA" in pays):
                for l in await lire_canada(client):
                    a = normaliser_canada(l, aujourd_hui)
                    if not a or (a.get("published_at") and a["published_at"] < depuis.isoformat()):
                        continue
                    if garder(a, mots, cpv, valeur_min, ouverts, aujourd_hui):
                        avis.append(a)

        if profil:
            noter_pertinence(avis, profil)
            avis = [a for a in avis if a["relevance_score"] >= note_min]
            avis.sort(key=lambda a: (a["relevance_score"], a.get("published_at") or ""), reverse=True)
        else:
            avis.sort(key=lambda a: (a.get("published_at") or ""), reverse=True)
        livres, nouveaux_vus = 0, []
        for a in avis:
            if livres >= plafond:
                break
            cle = cle_suivi(a)
            if cle in vus:
                continue
            reste = Actor.get_charging_manager().calculate_max_event_charge_count_within_limit(EVENEMENT)
            if reste is not None and reste <= 0:
                Actor.log.info("Budget du client atteint : arrêt.")
                break
            a["licence"] = LICENCE[a["source"]]
            res = await Actor.push_data(a, charged_event_name=EVENEMENT)   # 1 avis livré = 1 événement facturé
            livres += 1
            nouveaux_vus.append(cle)
            if res is not None and res.event_charge_limit_reached:
                Actor.log.info("Budget du client atteint : arrêt.")
                break
        if nouveaux:
            magasin = await Actor.open_key_value_store(name=MAGASIN_SUIVI)
            await magasin.set_value(suivi_cle, (list(vus) + nouveaux_vus)[-50000:])
        await Actor.set_status_message(f"{livres} avis livrés ({len(avis)} trouvés, {len(avis) - livres} déjà vus ou au-delà du plafond).")


if __name__ == "__main__":
    asyncio.run(main())
