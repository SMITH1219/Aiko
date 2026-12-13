"""Pays d'une offre déduit du texte de son lieu, pour les plateformes qui ne publient pas le pays
(Greenhouse, Personio, Rippling, Pinpoint). Ordre : nom de pays, État américain ou province canadienne, code ISO,
puis grande ville (référentiel GeoNames, la plus peuplée de ce nom). Rend None dans le doute.
"""
from __future__ import annotations

import re
import unicodedata
from functools import lru_cache
from typing import Dict, Optional

import geonamescache
import pycountry

ETATS_US = {"AL": "alabama", "AK": "alaska", "AZ": "arizona", "AR": "arkansas", "CA": "california", "CO": "colorado",
            "CT": "connecticut", "DE": "delaware", "FL": "florida", "GA": "georgia", "HI": "hawaii", "ID": "idaho",
            "IL": "illinois", "IN": "indiana", "IA": "iowa", "KS": "kansas", "KY": "kentucky", "LA": "louisiana",
            "ME": "maine", "MD": "maryland", "MA": "massachusetts", "MI": "michigan", "MN": "minnesota",
            "MS": "mississippi", "MO": "missouri", "MT": "montana", "NE": "nebraska", "NV": "nevada",
            "NH": "new hampshire", "NJ": "new jersey", "NM": "new mexico", "NY": "new york", "NC": "north carolina",
            "ND": "north dakota", "OH": "ohio", "OK": "oklahoma", "OR": "oregon", "PA": "pennsylvania",
            "RI": "rhode island", "SC": "south carolina", "SD": "south dakota", "TN": "tennessee", "TX": "texas",
            "UT": "utah", "VT": "vermont", "VA": "virginia", "WA": "washington", "WV": "west virginia",
            "WI": "wisconsin", "WY": "wyoming", "DC": "district of columbia"}
PROVINCES_CA = {"ON": "ontario", "QC": "quebec", "BC": "british columbia", "AB": "alberta", "MB": "manitoba",
                "SK": "saskatchewan", "NS": "nova scotia", "NB": "new brunswick"}
ALIAS = {"usa": "US", "u.s.": "US", "u.s.a.": "US", "us": "US", "united states": "US", "america": "US", "uk": "GB",
         "u.k.": "GB", "england": "GB", "scotland": "GB", "wales": "GB", "northern ireland": "GB", "great britain": "GB",
         "deutschland": "DE", "schweiz": "CH", "suisse": "CH", "österreich": "AT", "espana": "ES", "españa": "ES",
         "italia": "IT", "nederland": "NL", "the netherlands": "NL", "holland": "NL", "belgique": "BE", "belgië": "BE",
         "polska": "PL", "brasil": "BR", "méxico": "MX", "uae": "AE", "south korea": "KR", "korea": "KR",
         "russia": "RU", "turkey": "TR", "türkiye": "TR", "czech republic": "CZ", "vietnam": "VN", "taiwan": "TW",
         "hong kong": "HK", "hong kong sar": "HK", "sverige": "SE", "danmark": "DK", "norge": "NO", "suomi": "FI",
         "republic of ireland": "IE", "geneve": "CH", "genf": "CH", "wien": "AT", "zurich": "CH"}
# mots qui ne sont pas des lieux, ou noms trop ambigus pour décider seuls
IGNORES = {"remote", "home", "hybrid", "anywhere", "global", "worldwide", "emea", "apac", "latam", "europe", "asia",
           "americas", "north america", "office", "onsite", "on-site", "field", "various", "multiple", "nationwide",
           "headquarters", "hq", "store", "corporate", "georgia", "mobile", "university", "union", "central", "regional",
           "enterprise", "independence", "newcastle", "south", "north", "east", "west", "of", "flexible", "virtual", "telework"}
POP_MIN_VILLE = 50000
POP_MIN_AUTRE_NOM = 300000
_SUFFIXES = re.compile(r"\s+(office|hq|headquarters|store|campus|area|city centre|city center|metropolitan area|metro area)$")
_CODE_POSTAL = re.compile(r"\b\d{4,5}\b")
_COUPE = re.compile(r"\s*[,/()|•·]\s*|\s+[-–—]\s+|\s*;\s*")


def _plat(t: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFKD", t) if not unicodedata.combining(c)).lower().strip()


@lru_cache(maxsize=1)
def _referentiel() -> Dict[str, Dict[str, str]]:
    pays: Dict[str, str] = {}
    for c in pycountry.countries:
        for nom in (c.name, getattr(c, "common_name", None), getattr(c, "official_name", None)):
            if nom:
                pays[_plat(nom)] = c.alpha_2
    for nom, code in ALIAS.items():
        pays[_plat(nom)] = code
    for nom in ETATS_US.values():
        if nom != "georgia":                       # la Géorgie est aussi un pays : indécidable sans autre indice
            pays.setdefault(nom, "US")
    for nom in PROVINCES_CA.values():
        pays.setdefault(nom, "CA")
    villes: Dict[str, tuple] = {}

    def noter(nom: str, pop: int, code: str) -> None:
        n = _plat(nom)
        if len(n) >= 3 and n not in IGNORES and n not in pays and (n not in villes or villes[n][0] < pop):
            villes[n] = (pop, code)
    for v in geonamescache.GeonamesCache().get_cities().values():
        pop = int(v.get("population") or 0)
        if pop >= POP_MIN_VILLE:
            noter(v["name"], pop, v["countrycode"])
    principaux = dict(villes)
    for v in geonamescache.GeonamesCache().get_cities().values():       # autres noms (München, Köln…) des grandes villes
        pop = int(v.get("population") or 0)
        if pop >= POP_MIN_AUTRE_NOM:
            for autre in v.get("alternatenames") or []:
                if autre and autre.isascii() is False or (autre and autre[0].isupper()):
                    if _plat(autre) not in principaux:
                        noter(autre, pop, v["countrycode"])
    return {"pays": pays, "villes": {k: c for k, (_, c) in villes.items()},
            "iso": {c.alpha_2 for c in pycountry.countries}}


def pays_depuis_lieu(lieu: Optional[str]) -> Optional[str]:
    if not lieu or not isinstance(lieu, str):
        return None
    ref = _referentiel()
    premier = lieu.split(";")[0].strip()
    brut = [m.strip() for m in _COUPE.split(premier) if m and m.strip()]
    # « CH-Bronschhofen », « DE-Berlin » : code pays collé devant la ville
    m = re.match(r"^([A-Z]{2})[-_]\S", premier)
    if m and m.group(1) in ref["iso"]:
        return m.group(1)
    morceaux = []
    for b in brut:
        b = re.sub(r"^(remote|home|hybrid)\s+(in\s+)?", "", b, flags=re.I)
        b = _SUFFIXES.sub("", _plat(_CODE_POSTAL.sub("", b))).strip()
        if b:
            morceaux.append(b)
    for mo in reversed(morceaux):                              # 1. nom de pays, État ou province en toutes lettres
        if mo == "georgia":                                    # État américain ou pays : la ville tranche
            if any(ref["villes"].get(x) == "US" for x in morceaux):
                return "US"
            return "GE" if len(morceaux) > 1 else None
        if mo in ref["pays"]:
            return ref["pays"][mo]
    fin = re.search(r"\s([A-Z]{2,3})$", brut[-1]) if brut else None      # « Olathe KS », « London UK », « Remote US »
    if fin:
        code = fin.group(1)
        if code in ETATS_US or code in ("US", "USA"):
            return "US"
        if code == "UK":
            return "GB"
    if len(brut) >= 2 and re.fullmatch(r"[A-Z]{2}", brut[-1]):  # 2. « Boston, MA », « Toronto, ON », « Zürich, CH »
        code = brut[-1]
        if code in ETATS_US:
            return "US"
        if code in PROVINCES_CA:
            return "CA"
        if code in ref["iso"]:
            return code
    for mo in morceaux:                                        # 3. grande ville
        if mo in ref["villes"]:
            return ref["villes"][mo]
    return None
