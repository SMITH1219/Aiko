"""Collecte quotidienne de l'index des offres d'emploi (lancée par GitHub Actions, gratuite, sans clé).

Lit les pages carrières de tous les sites de l'annuaire StoreSignal (CC BY 4.0) que l'outil « Career Site Jobs Feed »
sait lire, et écrit l'index : des fichiers JSONL compressés + un manifeste. L'outil Apify cherche ensuite dedans, ce qui
évite au client de fournir une liste d'entreprises.

    python3 collecter.py --sortie DOSSIER [--precedent DOSSIER] [--echantillon N]

Sécurités : un site en panne aujourd'hui garde ses offres de la veille (2 jours au plus) ; si le total chute de plus de
40 % par rapport à l'index précédent, rien n'est écrit (code 2) et l'index d'hier reste en ligne.
"""
from __future__ import annotations

import argparse
import asyncio
import csv
import gzip
import io
import json
import os
import random
import sys
import time
from collections import Counter
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional, Tuple

os.environ.setdefault("AIKO_BACKOFF_SCALE", "0.2")
ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI.parent))

import httpx  # noqa: E402
from outils.offres_carrieres import extractor as E  # noqa: E402
from outils.offres_carrieres import main as M  # noqa: E402
from index.pays import pays_depuis_lieu  # noqa: E402

ANNUAIRE = "https://raw.githubusercontent.com/storesignalhq/ats-job-boards/main/boards.csv"
CREDIT = "Board directory: StoreSignal ATS job boards directory (CC BY 4.0), https://github.com/storesignalhq/ats-job-boards"
OFFRES_PAR_FICHIER = 40000
JOURS_REPRISE = 2            # un site illisible garde ses offres précédentes pendant 2 jours au plus
CHUTE_MAX = 0.6              # en dessous de 60 % du total précédent : on ne publie pas
MEME_HOTE = {"greenhouse": 10, "lever": 6, "ashby": 8, "smartrecruiters": 6, "rippling": 6, "pinpoint": 6,
             # mesuré le 13 déc. 2026 depuis GitHub : lues trop vite, ces trois plateformes refusent (Personio 7 958 × 429,
             # Recruitee 2 063 × 429, Teamtailor 894 × 403) ; le second passage lent rattrape le reste
             "personio": 4, "recruitee": 6, "teamtailor": 4}
PAR_ATS_DEFAUT = 16          # ATS à un sous-domaine par entreprise (BambooHR, Personio, Recruitee, Teamtailor, Breezy)
DELAI_SITE_S = 150
CLES = (("a", "ats"), ("s", "board"), ("c", "company"), ("i", "id"), ("t", "title"), ("d", "department"), ("l", "location"),
        ("p", "country"), ("r", "remote"), ("j", "published_at"), ("u", "url"), ("n", "salary_min"), ("x", "salary_max"),
        ("v", "salary_currency"))


def _nombre(v: Any) -> Optional[float]:
    try:
        n = float(v) if v not in (None, "") else None
    except (TypeError, ValueError):
        return None
    return int(n) if n is not None and n == int(n) else n


def ligne_index(ats: str, slug: str, societe: str, o: Dict[str, Any]) -> Dict[str, Any]:
    """Une offre au format court de l'index (clés d'une lettre, champs vides omis)."""
    plein = {"ats": ats, "board": slug, "company": societe or slug, "id": str(o["id"]), "title": o["title"],
             "department": o.get("department"), "location": o.get("location"),
             "country": E.code_pays(o.get("country")) if o.get("country") else pays_depuis_lieu(o.get("location")),
             "remote": 1 if o.get("remote") else 0, "published_at": o.get("published_at"), "url": o.get("url"),
             "salary_min": _nombre(o.get("salary_min")), "salary_max": _nombre(o.get("salary_max")),
             "salary_currency": o.get("salary_currency")}
    return {c: plein[long] for c, long in CLES if plein[long] not in (None, "")}


def lire_annuaire(texte: str) -> List[Dict[str, str]]:
    vus, sites = set(), []
    for r in csv.DictReader(io.StringIO(texte)):
        ats, slug = (r.get("ats") or "").strip(), (r.get("slug") or "").strip()
        if ats in E.ATS and slug and (ats, slug) not in vus:
            vus.add((ats, slug))
            annonce = (r.get("open_jobs") or "0").strip()
            sites.append({"ats": ats, "slug": slug, "societe": (r.get("company_name") or "").strip(),
                          "annonce": int(annonce) if annonce.isdigit() else 0})
    return sites


def lire_precedent(dossier: Optional[Path]) -> Tuple[Dict[str, Any], Dict[str, Any]]:
    """(manifeste, état par site) de l'index précédent ; vides s'il n'y en a pas."""
    if not dossier or not (dossier / "manifeste.json").exists():
        return {}, {}
    try:
        manifeste = json.loads((dossier / "manifeste.json").read_text(encoding="utf-8"))
        sites = json.loads(gzip.decompress((dossier / "sites.json.gz").read_bytes()))
        return manifeste, sites
    except Exception:
        return {}, {}


def lignes_precedentes(dossier: Path, manifeste: Dict[str, Any], a_reprendre: set) -> Dict[str, List[str]]:
    """Les lignes brutes de l'index précédent pour les sites à reprendre (clé « ats:slug »)."""
    out: Dict[str, List[str]] = {}
    if not a_reprendre:
        return out
    for f in manifeste.get("fichiers", []):
        chemin = dossier / f["nom"]
        if not chemin.exists():
            continue
        with gzip.open(chemin, "rt", encoding="utf-8") as h:
            for ligne in h:
                try:
                    o = json.loads(ligne)
                except ValueError:
                    continue
                cle = f"{o.get('a')}:{o.get('s')}"
                if cle in a_reprendre:
                    out.setdefault(cle, []).append(ligne.rstrip("\n"))
    return out


async def collecter(sites: List[Dict[str, str]], budget_s: float, journal=print, avant: Optional[Dict[str, Any]] = None,
                    budget_2e_s: float = 0) -> Tuple[Dict[str, List[str]], Dict[str, str], Dict[str, Dict[str, int]]]:
    """Lit chaque site. Rend (lignes par site lu, statut par site : « ok », « vide » ou « echec », codes HTTP par plateforme).
    Second passage, lent (2 sites à la fois par plateforme), pour les sites en échec et pour ceux qui répondent « vide »
    alors qu'ils avaient des offres la veille ou en annoncent dans l'annuaire : certaines plateformes refusent
    (403/429) une partie des lectures quand elles arrivent trop vite."""
    lignes: Dict[str, List[str]] = {}
    statut: Dict[str, str] = {}
    http: Dict[str, Counter] = {a: Counter() for a in E.ATS}
    debut = time.time()
    fait = 0

    async def compter(reponse: httpx.Response) -> None:
        hote = reponse.request.url.host or ""
        for a in E.ATS:
            if a in hote:
                http[a][str(reponse.status_code)] += 1
                break

    async def un(client: httpx.AsyncClient, s: Dict[str, str], sems: Dict[str, asyncio.Semaphore], limite: float, pause: float) -> None:
        nonlocal fait
        ats, slug = s["ats"], s["slug"]
        cle = f"{ats}:{slug}"
        async with sems[ats]:
            if time.time() - debut > limite:
                statut.setdefault(cle, "echec")        # hors budget : repris de la veille
                return
            try:
                data = await asyncio.wait_for(M._lire(client, ats, slug), timeout=DELAI_SITE_S)
                if data is None:
                    statut[cle] = "vide"
                else:
                    offres = E.NORMALISER[ats](data, slug) if ats in ("personio", "bamboohr") else E.NORMALISER[ats](data)
                    lignes[cle] = [json.dumps(ligne_index(ats, slug, s["societe"], o), ensure_ascii=False, separators=(",", ":"))
                                   for o in offres if o.get("id") not in (None, "") and o.get("title")]
                    statut[cle] = "ok" if lignes[cle] else "vide"
            except Exception:
                statut[cle] = "echec"
            if pause:
                await asyncio.sleep(pause)
        fait += 1
        if fait % 2000 == 0:
            journal(f"{fait} lectures, {sum(len(v) for v in lignes.values())} offres, {time.time() - debut:.0f} s")

    limites = httpx.Limits(max_connections=120, max_keepalive_connections=60)
    async with httpx.AsyncClient(timeout=30, follow_redirects=True, limits=limites, event_hooks={"response": [compter]}) as client:
        sems = {a: asyncio.Semaphore(MEME_HOTE.get(a, PAR_ATS_DEFAUT)) for a in E.ATS}
        await asyncio.gather(*(un(client, s, sems, budget_s, 0) for s in sites))
        if budget_2e_s:
            avant = avant or {}
            douteux = [s for s in sites if statut.get(f"{s['ats']}:{s['slug']}") == "echec"
                       or (statut.get(f"{s['ats']}:{s['slug']}") == "vide"
                           and ((avant.get(f"{s['ats']}:{s['slug']}") or {}).get("n") or s.get("annonce")))]
            journal(f"second passage : {len(douteux)} sites à relire lentement")
            lents = {a: asyncio.Semaphore(2) for a in E.ATS}
            await asyncio.gather(*(un(client, s, lents, budget_s + budget_2e_s, 0.25) for s in douteux))
    return lignes, statut, {a: dict(v) for a, v in http.items() if v}


def ecrire(sortie: Path, lignes: Dict[str, List[str]], etat_sites: Dict[str, Any], stats: Dict[str, Any]) -> Dict[str, Any]:
    sortie.mkdir(parents=True, exist_ok=True)
    for vieux in sortie.glob("offres-*.jsonl.gz"):
        vieux.unlink()
    fichiers, tampon, par_ats = [], [], Counter()

    def vider() -> None:
        if not tampon:
            return
        nom = f"offres-{len(fichiers):03d}.jsonl.gz"
        brut = gzip.compress(("\n".join(tampon) + "\n").encode("utf-8"), 6, mtime=0)
        (sortie / nom).write_bytes(brut)
        fichiers.append({"nom": nom, "offres": len(tampon), "octets": len(brut)})
        tampon.clear()

    for cle in sorted(lignes):
        par_ats[cle.split(":", 1)[0]] += len(lignes[cle])
        tampon.extend(lignes[cle])
        if len(tampon) >= OFFRES_PAR_FICHIER:
            vider()
    vider()
    manifeste = {"version": 1, "collecte": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
                 "offres": sum(f["offres"] for f in fichiers), "par_ats": dict(sorted(par_ats.items())), **stats,
                 "fichiers": fichiers, "cles": {c: long for c, long in CLES}, "source": CREDIT}
    (sortie / "sites.json.gz").write_bytes(gzip.compress(json.dumps(etat_sites, separators=(",", ":")).encode("utf-8"), 6, mtime=0))
    (sortie / "manifeste.json").write_text(json.dumps(manifeste, ensure_ascii=False, indent=1), encoding="utf-8")
    (sortie / "README.md").write_text(
        "# Job index (built daily)\n\nData file of the Apify Actor \"Career Site Jobs Feed\". Open jobs read from public "
        f"company careers pages.\n\n{CREDIT}\n", encoding="utf-8")
    return manifeste


def assembler(sites: List[Dict[str, str]], lignes: Dict[str, List[str]], statut: Dict[str, str], precedent: Optional[Path],
              manifeste_prec: Dict[str, Any], etat_prec: Dict[str, Any], aujourd_hui: date) -> Tuple[Dict[str, List[str]], Dict[str, Any], Dict[str, Any]]:
    """Ajoute aux sites lus les offres de la veille des sites en échec (2 jours au plus). Rend (lignes, état, stats)."""
    a_reprendre = set()
    for s in sites:
        cle = f"{s['ats']}:{s['slug']}"
        avant = etat_prec.get(cle)
        if statut.get(cle) == "echec" and avant and avant.get("n"):
            try:
                age = (aujourd_hui - date.fromisoformat(avant["vu"])).days
            except (KeyError, ValueError):
                continue
            if age <= JOURS_REPRISE:
                a_reprendre.add(cle)
    repris = lignes_precedentes(precedent, manifeste_prec, a_reprendre) if precedent else {}
    etat: Dict[str, Any] = {}
    for cle, l in lignes.items():
        if l:
            etat[cle] = {"vu": aujourd_hui.isoformat(), "n": len(l)}
    for cle, l in repris.items():
        lignes[cle] = l
        etat[cle] = {"vu": etat_prec[cle]["vu"], "n": len(l)}
    c = Counter(statut.values())
    stats = {"sites": len(sites), "sites_lus": c["ok"], "sites_sans_offre": c["vide"], "sites_en_echec": c["echec"],
             "sites_repris_de_la_veille": len(repris)}
    return lignes, etat, stats


def main(argv: Optional[Iterable[str]] = None) -> int:
    p = argparse.ArgumentParser()
    p.add_argument("--sortie", required=True)
    p.add_argument("--precedent")
    p.add_argument("--annuaire", default=os.environ.get("AIKO_ANNUAIRE", ANNUAIRE))
    p.add_argument("--echantillon", type=int, default=0)
    p.add_argument("--budget-min", type=float, default=35)
    p.add_argument("--budget-2e-min", type=float, default=25)
    a = p.parse_args(list(argv) if argv is not None else None)
    precedent = Path(a.precedent) if a.precedent else None
    if a.annuaire.startswith("http"):
        texte = httpx.get(a.annuaire, timeout=60, follow_redirects=True).raise_for_status().text
    else:
        texte = Path(a.annuaire).read_text(encoding="utf-8")
    sites = lire_annuaire(texte)
    if a.echantillon:
        random.seed(1)
        sites = random.sample(sites, min(a.echantillon, len(sites)))
    random.shuffle(sites)                  # mélange les plateformes : charge étalée, budget équitable
    print(f"{len(sites)} sites à lire")
    manifeste_prec, etat_prec = lire_precedent(precedent)
    debut = time.time()
    lignes, statut, http = asyncio.run(collecter(sites, a.budget_min * 60, avant=etat_prec, budget_2e_s=a.budget_2e_min * 60))
    lignes, etat, stats = assembler(sites, lignes, statut, precedent, manifeste_prec, etat_prec, datetime.now(timezone.utc).date())
    total = sum(len(v) for v in lignes.values())
    stats["duree_s"] = round(time.time() - debut)
    stats["http_par_plateforme"] = http
    par = {}
    for s in sites:
        par.setdefault(s["ats"], Counter())[statut.get(f"{s['ats']}:{s['slug']}", "echec")] += 1
    stats["sites_par_plateforme"] = {k: dict(v) for k, v in sorted(par.items())}
    avant = int(manifeste_prec.get("offres") or 0)
    if not a.echantillon and avant and total < CHUTE_MAX * avant:
        print(json.dumps({"erreur": "chute anormale, index précédent conservé", "offres": total, "avant": avant, **stats}))
        return 2
    if total == 0:
        print(json.dumps({"erreur": "aucune offre lue", **stats}))
        return 2
    m = ecrire(Path(a.sortie), lignes, etat, stats)
    print(json.dumps({k: m[k] for k in m if k not in ("fichiers", "cles")}, ensure_ascii=False))
    print(f"{len(m['fichiers'])} fichiers, {sum(f['octets'] for f in m['fichiers']) / 1e6:.1f} Mo compressés")
    return 0


if __name__ == "__main__":
    sys.exit(main())
