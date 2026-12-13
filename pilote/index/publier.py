"""Met l'index en ligne dans un magasin Apify lisible par son seul identifiant (« anyone with ID can read »), et le relit.
L'identifiant est un secret : il n'est ni affiché ni écrit dans le dépôt (public), le pilote le donne à l'outil.

    python3 publier.py telecharger --dossier DOSSIER      # index en ligne -> dossier (APIFY_TOKEN) ; rien s'il n'existe pas
    python3 publier.py publier --dossier DOSSIER          # dossier -> en ligne (APIFY_TOKEN), puis vérification sans clé

Mise à jour sans coupure : les fichiers d'offres portent le nom de leur génération, le manifeste est écrit en dernier,
et la génération précédente reste en ligne jusqu'à la suivante (un client en cours de lecture n'est pas interrompu).
Le jeton n'est jamais affiché.
"""
from __future__ import annotations

import argparse
import calendar
import gzip
import json
import os
import sys
import time
from pathlib import Path
from typing import Any, Dict, Optional

import httpx

API = os.environ.get("AIKO_APIFY_API_BASE", "https://api.apify.com/v2").rstrip("/")
MAGASIN = "jobs-index"
COMPTE = os.environ.get("AIKO_COMPTE_APIFY", "aiko-data")
ACCES = "ANYONE_WITH_ID_CAN_READ"


def url_par_nom(compte: str = COMPTE, magasin: str = MAGASIN) -> str:
    return f"{API}/key-value-stores/{compte}~{magasin}/records"


def _essais(fonction, fois: int = 4):
    for essai in range(fois):
        try:
            r = fonction()
            if r.status_code in (429, 500, 502, 503, 504) and essai < fois - 1:
                time.sleep(2 ** essai)
                continue
            return r
        except httpx.HTTPError:
            if essai == fois - 1:
                raise
            time.sleep(2 ** essai)
    raise RuntimeError("inatteignable")


def telecharger(dossier: Path, jeton: str = "", base: Optional[str] = None) -> Optional[Dict[str, Any]]:
    """Copie l'index en ligne dans le dossier (manifeste, état des sites, fichiers d'offres). None s'il n'existe pas."""
    base = base or url_par_nom()
    h = {"Authorization": f"Bearer {jeton}"} if jeton else {}
    dossier.mkdir(parents=True, exist_ok=True)
    with httpx.Client(timeout=120, follow_redirects=True, headers=h) as c:
        r = _essais(lambda: c.get(f"{base}/manifeste"))
        if r.status_code != 200:
            return None
        manifeste = r.json()
        for nom in [f["nom"] for f in manifeste.get("fichiers", [])] + ["sites.json.gz"]:
            f = _essais(lambda: c.get(f"{base}/{nom}"))
            if f.status_code != 200:
                return None
            (dossier / nom).write_bytes(f.content)
        (dossier / "manifeste.json").write_text(json.dumps(manifeste, ensure_ascii=False), encoding="utf-8")
        return manifeste


def publier(dossier: Path, jeton: str) -> Dict[str, Any]:
    manifeste = json.loads((dossier / "manifeste.json").read_text(encoding="utf-8"))
    generation = "g" + manifeste["collecte"].replace("-", "").replace(":", "")[:13]      # g20261213T0340
    h = {"Authorization": f"Bearer {jeton}"}
    with httpx.Client(timeout=300, follow_redirects=True) as c:
        moi = _essais(lambda: c.get(f"{API}/users/me", headers=h)).raise_for_status().json()["data"]["username"]
        magasin = _essais(lambda: c.post(f"{API}/key-value-stores", params={"name": MAGASIN}, headers=h)).raise_for_status().json()["data"]
        ident = magasin["id"]
        if magasin.get("generalAccess") != ACCES:
            _essais(lambda: c.put(f"{API}/key-value-stores/{ident}", headers=h, json={"generalAccess": ACCES})).raise_for_status()
        ancien = _essais(lambda: c.get(f"{API}/key-value-stores/{ident}/records/manifeste", headers=h))
        gardes = {f["nom"] for f in ancien.json().get("fichiers", [])} if ancien.status_code == 200 else set()

        def ecrire(cle: str, contenu: bytes, type_mime: str) -> None:
            _essais(lambda: c.put(f"{API}/key-value-stores/{ident}/records/{cle}", headers={**h, "Content-Type": type_mime},
                                  content=contenu)).raise_for_status()
        for f in manifeste["fichiers"]:
            cle = f"{generation}-{f['nom']}"
            ecrire(cle, (dossier / f["nom"]).read_bytes(), "application/octet-stream")
            f["nom"] = cle
        ecrire("sites.json.gz", (dossier / "sites.json.gz").read_bytes(), "application/octet-stream")
        ecrire("manifeste", json.dumps(manifeste, ensure_ascii=False).encode("utf-8"), "application/json; charset=utf-8")
        gardes |= {f["nom"] for f in manifeste["fichiers"]} | {"manifeste", "sites.json.gz"}
        supprimes, depuis = 0, None
        while True:                                    # ménage : générations plus anciennes que la précédente
            p = {"limit": 1000, **({"exclusiveStartKey": depuis} if depuis else {})}
            page = _essais(lambda: c.get(f"{API}/key-value-stores/{ident}/keys", params=p, headers=h)).raise_for_status().json()["data"]
            for k in page.get("items", []):
                if k["key"] not in gardes:
                    _essais(lambda: c.delete(f"{API}/key-value-stores/{ident}/records/{k['key']}", headers=h))
                    supprimes += 1
            depuis = page.get("nextExclusiveStartKey")
            if not page.get("isTruncated") or not depuis:
                break
    # vérification en conditions réelles : relire sans clé, comme le fera l'outil chez un client
    base = f"{API}/key-value-stores/{ident}/records"
    with httpx.Client(timeout=120, follow_redirects=True) as c:
        m = _essais(lambda: c.get(f"{base}/manifeste"))
        if m.status_code != 200 or m.json().get("collecte") != manifeste["collecte"]:
            raise SystemExit(f"Index publié mais illisible sans clé (HTTP {m.status_code}) : accès public du magasin à vérifier.")
        premier = manifeste["fichiers"][0]
        f = _essais(lambda: c.get(f"{base}/{premier['nom']}"))
        lignes = gzip.decompress(f.content).decode("utf-8").rstrip("\n").split("\n") if f.status_code == 200 else []
        if len(lignes) != premier["offres"] or "t" not in json.loads(lignes[0]):
            raise SystemExit(f"Premier fichier illisible sans clé (HTTP {f.status_code}, {len(lignes)} lignes).")
    return {"compte": moi, "magasin": MAGASIN, "generation": generation, "offres": manifeste["offres"],
            "fichiers": len(manifeste["fichiers"]), "anciens_fichiers_supprimes": supprimes, "lecture_sans_cle": "ok"}


def main() -> int:
    p = argparse.ArgumentParser()
    p.add_argument("action", choices=["telecharger", "publier"])
    p.add_argument("--dossier", required=True)
    a = p.parse_args()
    if a.action == "telecharger":
        m = telecharger(Path(a.dossier), os.environ.get("APIFY_TOKEN", ""))
        age = None
        if m and m.get("collecte"):
            age = round((time.time() - calendar.timegm(time.strptime(m["collecte"], "%Y-%m-%dT%H:%M:%SZ"))) / 3600, 1)
        print(json.dumps({"index_en_ligne": bool(m), "offres": (m or {}).get("offres"), "collecte": (m or {}).get("collecte"), "age_h": age}))
        if os.environ.get("GITHUB_OUTPUT"):
            with open(os.environ["GITHUB_OUTPUT"], "a", encoding="utf-8") as g:
                g.write(f"frais={'oui' if age is not None and age < 20 else 'non'}\n")
        return 0
    jeton = os.environ.get("APIFY_TOKEN", "")
    if not jeton:
        print(json.dumps({"erreur": "Secret APIFY_TOKEN absent"}))
        return 1
    try:
        print(json.dumps(publier(Path(a.dossier), jeton), ensure_ascii=False))
    except httpx.HTTPStatusError as e:
        print(json.dumps({"erreur": f"HTTP {e.response.status_code} sur {e.request.method} {e.request.url.path}"}))
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
