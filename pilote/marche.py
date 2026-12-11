"""
Étude de marché de l'Apify Store pour la fabrique d'Aiko (11 déc. 2026).

Télécharge TOUT le catalogue public de l'Apify Store (API publique, sans clé : GET https://api.apify.com/v2/store,
1 000 outils par page) avec, pour chaque outil, ses prix et ses statistiques d'usage (utilisateurs sur 7, 30, 90 jours,
nombre de lancements, avis). Puis mesure, niche par niche (mot-clé du titre : « tiktok », « zillow », « linkedin »…) :
- la demande : utilisateurs actifs sur 30 jours, additionnés ;
- l'offre : nombre d'outils, et nombre d'outils qui ont vraiment des utilisateurs ;
- la concentration : part du leader ;
- la faiblesse des leaders : peu ou pas d'avis, note basse ;
- le prix du marché : prix médian pour 1 000 résultats des outils utilisés ;
- la tendance : utilisateurs 7 jours ramenés à 30 jours, comparés aux 30 jours.

Limite : l'API ne donne pas le chiffre d'affaires des outils. Le « revenu possible » calculé ici est une ESTIMATION
(utilisateurs × lancements moyens × résultats moyens × prix), à prendre comme ordre de grandeur, pas comme une preuve.
"""
from __future__ import annotations

import collections
import concurrent.futures as cf
import json
import re
import statistics
import time
import urllib.request
from pathlib import Path
from typing import Any, Dict, Iterable, List, Optional

API = "https://api.apify.com/v2/store"
GARDER = ("id", "name", "username", "title", "categories", "currentPricingInfo", "stats", "isVerified", "notice", "url")

MOTS_VIDES = set("""
a an and the of for to in on with by from your you any all into via api scraper scrapers scraping scrape extractor extract
extraction crawler crawl data tool tools actor actors bot automation automated automate free fast cheap best pro advanced
search searches results result page pages info information details detail list lists lead leads export exporter download
downloader monitor monitoring tracker tracking finder find get no without plus new v2 v3 ai mcp llm agent agents full
url urls profile profiles post posts videos video comments comment reviews review product products data-extractor
email emails contact contacts phone phones company companies business businesses public official unofficial easy simple
de la le les des du et en pour web website websites site sites online real time realtime bulk batch multi all-in-one
signals analysis analyzer analytics report reports generator index link links script cookies cookie scanner clean auditor
schema rounds breakdown package planner change changes account accounts hot fresh overview detector stack form forms
json audit checker check tracker tool smart pro plus premium lite enterprise grade cheap fast
""".split())


# ------------------------------------------------------------------ téléchargement
def telecharger_store(chemin: str, par_page: int = 1000, fils: int = 4) -> int:
    """Télécharge tout le catalogue (≈137 000 outils le 11 déc. 2026) dans un fichier JSONL. Retourne le nombre d'outils."""
    def page(offset: int) -> List[dict]:
        erreur: Optional[Exception] = None
        for essai in range(4):
            try:
                with urllib.request.urlopen(f"{API}?limit={par_page}&offset={offset}", timeout=90) as r:
                    return json.load(r)["data"]["items"]
            except Exception as e:   # réseau instable : on réessaie
                erreur = e
                time.sleep(2 + 3 * essai)
        raise RuntimeError(f"page {offset} : {erreur}")

    with urllib.request.urlopen(f"{API}?limit=1", timeout=60) as r:
        total = json.load(r)["data"]["total"]
    vus = {}
    with cf.ThreadPoolExecutor(fils) as ex:
        for items in ex.map(page, range(0, total + par_page, par_page)):
            for i in items:
                vus[i["id"]] = {k: i.get(k) for k in GARDER}
    Path(chemin).parent.mkdir(parents=True, exist_ok=True)
    with open(chemin, "w", encoding="utf-8") as f:
        for a in vus.values():
            f.write(json.dumps(a, ensure_ascii=False) + "\n")
    return len(vus)


def charger(chemin: str) -> List[dict]:
    with open(chemin, encoding="utf-8") as f:
        return [json.loads(l) for l in f if l.strip()]


# ------------------------------------------------------------------ mesures par outil
def stats(a: dict) -> Dict[str, Any]:
    s = a.get("stats") or {}
    return {k: s.get(k) or 0 for k in ("totalUsers", "totalRuns", "totalUsers7Days", "totalUsers30Days", "totalUsers90Days",
                                        "actorReviewRating", "actorReviewCount")}


def prix_pour_1000(a: dict) -> Optional[float]:
    """Prix de l'événement principal pour 1 000 (tarif sans abonnement). None si gratuit ou illisible."""
    p = a.get("currentPricingInfo") or {}
    if p.get("pricingModel") != "PAY_PER_EVENT":
        return None
    evs = (p.get("pricingPerEvent") or {}).get("actorChargeEvents") or {}
    principal = next((e for e in evs.values() if e.get("isPrimaryEvent")), None) or evs.get("apify-default-dataset-item")
    if not principal:
        autres = [e for n, e in evs.items() if n != "apify-actor-start" and not e.get("isOneTimeEvent")]
        principal = autres[0] if len(autres) == 1 else None
    if not principal:
        return None
    if principal.get("eventPriceUsd") is not None:
        return round(float(principal["eventPriceUsd"]) * 1000, 4)
    paliers = principal.get("eventTieredPricingUsd") or {}
    for palier in ("FREE", "BRONZE", "SILVER", "GOLD"):
        if palier in paliers and paliers[palier].get("tieredEventPriceUsd") is not None:
            return round(float(paliers[palier]["tieredEventPriceUsd"]) * 1000, 4)
    return None


def mots(titre: str) -> List[str]:
    t = re.sub(r"[^a-z0-9.+-]+", " ", (titre or "").lower())
    out = []
    for m in t.split():
        m = m.strip(".-+")
        if len(m) >= 3 and m not in MOTS_VIDES and not m.isdigit():
            out.append(m)
    return list(dict.fromkeys(out))


# ------------------------------------------------------------------ vue d'ensemble
def vue_ensemble(acteurs: List[dict]) -> Dict[str, Any]:
    u30 = [stats(a)["totalUsers30Days"] for a in acteurs]
    tri = sorted(u30, reverse=True)
    total = sum(u30) or 1
    return {
        "outils": len(acteurs),
        "avec_au_moins": {str(s): sum(x >= s for x in u30) for s in (1, 10, 100, 1000, 10000)},
        "utilisateurs_30j_additionnes": sum(u30),
        "part_des_100_premiers": round(sum(tri[:100]) / total * 100, 1),
        "part_des_1000_premiers": round(sum(tri[:1000]) / total * 100, 1),
        "payants": sum(1 for a in acteurs if (a.get("currentPricingInfo") or {}).get("pricingModel") == "PAY_PER_EVENT"),
    }


def par_categorie(acteurs: List[dict]) -> List[Dict[str, Any]]:
    g: Dict[str, List[dict]] = collections.defaultdict(list)
    for a in acteurs:
        for c in a.get("categories") or []:
            g[c].append(a)
    lignes = []
    for c, L in g.items():
        u = sorted((stats(a)["totalUsers30Days"] for a in L), reverse=True)
        actifs = sum(x >= 10 for x in u)
        prix = [p for a in L if stats(a)["totalUsers30Days"] >= 10 and (p := prix_pour_1000(a))]
        lignes.append({"categorie": c, "outils": len(L), "outils_actifs_10+": actifs, "utilisateurs_30j": sum(u),
                       "part_leader_pct": round(u[0] / (sum(u) or 1) * 100, 1),
                       "utilisateurs_par_outil_actif": round(sum(u) / max(1, actifs), 1),
                       "prix_median_1000": round(statistics.median(prix), 2) if prix else None})
    return sorted(lignes, key=lambda x: -x["utilisateurs_30j"])


# ------------------------------------------------------------------ niches et opportunités
def ratio_global_7j_30j(acteurs: List[dict]) -> float:
    """Utilisateurs 7 j × 30/7 divisés par utilisateurs 30 j, sur tout le Store : sert de référence (≈ 1,9), car des
    utilisateurs uniques sur 7 jours ne s'additionnent pas simplement en 30 jours."""
    u7 = sum(stats(a)["totalUsers7Days"] for a in acteurs)
    u30 = sum(stats(a)["totalUsers30Days"] for a in acteurs) or 1
    return u7 * 30 / 7 / u30


def niches(acteurs: List[dict], demande_min: int = 300) -> List[Dict[str, Any]]:
    """Une niche = un mot-clé de titre. Score = demande par outil actif × prix médian × faiblesse des leaders × tendance.
    Tendance : 1,0 = comme la moyenne du Store ; au-dessus = la niche accélère, en dessous = elle ralentit."""
    ref = ratio_global_7j_30j(acteurs)
    g: Dict[str, List[dict]] = collections.defaultdict(list)
    for a in acteurs:
        for m in mots(a.get("title") or a.get("name") or ""):
            g[m].append(a)
    lignes = []
    for m, L in g.items():
        S = [stats(a) for a in L]
        demande = sum(s["totalUsers30Days"] for s in S)
        if demande < demande_min:
            continue
        actifs = [(a, s) for a, s in zip(L, S) if s["totalUsers30Days"] >= 10]
        actifs.sort(key=lambda x: -x[1]["totalUsers30Days"])
        top = actifs[:5]
        faibles = sum(1 for _, s in top if s["actorReviewCount"] < 3 or (s["actorReviewRating"] and s["actorReviewRating"] < 4))
        prix = [p for a, _ in actifs if (p := prix_pour_1000(a))]
        pmed = statistics.median(prix) if prix else 0.0
        u7 = sum(s["totalUsers7Days"] for s in S)
        tendance = round((u7 * 30 / 7) / demande / ref, 2) if demande else 0
        par_actif = demande / max(1, len(actifs))
        part_leader = top[0][1]["totalUsers30Days"] / demande if top else 1
        score = par_actif * max(pmed, 0.5) * (0.5 + faibles / 10) * (1.2 - part_leader) * min(tendance, 1.5)
        lignes.append({
            "niche": m, "utilisateurs_30j": demande, "outils": len(L), "outils_actifs_10+": len(actifs),
            "utilisateurs_par_outil_actif": round(par_actif, 1), "part_leader_pct": round(part_leader * 100, 1),
            "leaders_faibles_sur_5": faibles, "prix_median_1000": round(pmed, 2), "tendance_7j_vs_30j": tendance,
            "score": round(score, 1),
            "leaders": [{"outil": f'{a["username"]}/{a["name"]}', "u30": s["totalUsers30Days"], "avis": s["actorReviewCount"],
                         "note": s["actorReviewRating"], "prix_1000": prix_pour_1000(a)} for a, s in top[:3]],
        })
    return sorted(lignes, key=lambda x: -x["score"])


def revenu_estime(u30: int, lancements_par_util_mois: float, resultats_par_lancement: float, prix_1000: float) -> float:
    """ESTIMATION du revenu net mensuel d'un outil (80 % après commission Apify). Hypothèses à fournir explicitement."""
    return round(u30 * lancements_par_util_mois * resultats_par_lancement * prix_1000 / 1000 * 0.8, 2)


if __name__ == "__main__":
    import sys
    chemin = sys.argv[1] if len(sys.argv) > 1 else "apify_store.jsonl"
    if not Path(chemin).exists():
        print("téléchargé :", telecharger_store(chemin), "outils")
    A = charger(chemin)
    print(json.dumps(vue_ensemble(A), indent=1, ensure_ascii=False))
    for c in par_categorie(A)[:15]:
        print(c)
    for n in niches(A)[:25]:
        print(n["score"], n["niche"], n["utilisateurs_30j"], n["outils_actifs_10+"], n["prix_median_1000"], n["tendance_7j_vs_30j"])
