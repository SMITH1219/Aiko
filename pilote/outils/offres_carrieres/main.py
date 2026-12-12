"""Career Site Jobs Feed — point d'entrée Apify (SDK Python 4.3, pay-per-event).

Une ligne par offre d'emploi, lue directement sur les pages carrières des entreprises (Greenhouse, Lever, Ashby,
SmartRecruiters, Personio, Recruitee) par leurs API publiques : filtres mots-clés, pays, ancienneté, télétravail,
et mode « nouvelles offres seulement ». Aucune donnée personnelle.
"""
from __future__ import annotations

import asyncio
import hashlib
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
        if not entreprises:
            await Actor.fail(status_message="Ajoutez au moins une entreprise (site web, slug ou URL de sa page carrières).")
            return
        magasin = await Actor.open_key_value_store(name=MAGASIN_SUIVI) if nouveaux else None
        aujourd_hui = datetime.now(timezone.utc).date()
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
                offres = filtrer_offres(offres, mots, pays, jours, teletravail, aujourd_hui)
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
                    res = await Actor.push_data(ligne_offre(entree, ats, slug, o), charged_event_name=EVENEMENT)   # 1 offre livrée = 1 événement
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
        await Actor.set_status_message(f"{livres} offres livrées ({trouves} correspondantes), {len(introuvables)} entreprises introuvables.")


if __name__ == "__main__":
    asyncio.run(main())
