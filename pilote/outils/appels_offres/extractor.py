"""Logique pure de l'outil « Public Tenders Monitor » (EU TED + UK Find a Tender), sans réseau.

Sources officielles vérifiées le 11 déc. 2026 :
- TED Search API v3 (accès anonyme ; réutilisation permise avec mention de la source et des modifications) :
  POST https://api.ted.europa.eu/v3/notices/search, requête « expert » ; champs multilingues (title-proc, buyer-name).
- UK Find a Tender, API OCDS (sans authentification, Open Government Licence) :
  GET https://www.find-tender.service.gov.uk/api/1.0/ocdsReleasePackages ; pagination par links.next.
Aucune donnée personnelle n'est gardée : pas de noms de contacts, d'e-mails ni de téléphones (niveau organisation seulement).
"""
from __future__ import annotations

import html
import math
import re
import unicodedata
from datetime import date, datetime
from typing import Any, Dict, Iterable, List, Optional

ISO2_ISO3 = {
    "AT": "AUT", "BE": "BEL", "BG": "BGR", "HR": "HRV", "CY": "CYP", "CZ": "CZE", "DK": "DNK", "EE": "EST", "FI": "FIN",
    "FR": "FRA", "DE": "DEU", "GR": "GRC", "EL": "GRC", "HU": "HUN", "IE": "IRL", "IT": "ITA", "LV": "LVA", "LT": "LTU",
    "LU": "LUX", "MT": "MLT", "NL": "NLD", "PL": "POL", "PT": "PRT", "RO": "ROU", "SK": "SVK", "SI": "SVN", "ES": "ESP",
    "SE": "SWE", "NO": "NOR", "IS": "ISL", "LI": "LIE", "CH": "CHE", "GB": "GBR", "UK": "GBR", "MK": "MKD", "RS": "SRB",
    "ME": "MNE", "AL": "ALB", "BA": "BIH", "TR": "TUR", "UA": "UKR", "MD": "MDA", "GE": "GEO",
}
ISO3_ISO2 = {v: k for k, v in ISO2_ISO3.items() if k not in ("EL", "UK")}
LANGUE_PREFEREE = ("eng", "fra", "deu", "ita", "spa")
TYPES_OUVERTS = ("cn-standard", "cn-social", "cn-desg", "pin-cfc-standard", "pin-cfc-social")


def cpv8(code: str) -> Optional[str]:
    c = re.sub(r"\D", "", code or "")[:8]
    return c.ljust(8, "0") if len(c) >= 2 else None


def prefixe_cpv(code: str) -> str:
    """72000000 → « 72 » ; 72260000 → « 7226 » (la hiérarchie CPV se lit par préfixe)."""
    return (cpv8(code) or "").rstrip("0") or ""


def _guillemets(mot: str) -> str:
    return '"' + mot.replace('"', " ").replace("\\", " ").strip() + '"'


def requete_ted(mots: List[str], cpv: List[str], pays2: List[str], depuis: date, ouverts_seulement: bool = True) -> str:
    parties = [f"publication-date>={depuis.strftime('%Y%m%d')}"]
    if ouverts_seulement:
        parties.append("notice-type IN (" + " ".join(TYPES_OUVERTS) + ")")
    mots = [m for m in (x.strip() for x in mots) if m]
    if mots:
        parties.append("FT~(" + " OR ".join(_guillemets(m) for m in mots[:20]) + ")")
    codes = [c for c in (cpv8(x) for x in cpv) if c]
    if codes:
        parties.append("classification-cpv IN (" + " ".join(codes[:30]) + ")")
    pays = [ISO2_ISO3[p.upper()] for p in pays2 if p.upper() in ISO2_ISO3]
    if pays:
        parties.append("organisation-country-buyer IN (" + " ".join(sorted(set(pays))) + ")")
    return " AND ".join(parties)


CHAMPS_TED = ["publication-number", "notice-type", "title-proc", "buyer-name", "organisation-country-buyer",
              "place-of-performance-country-lot", "classification-cpv", "contract-nature", "procedure-type",
              "estimated-value-proc", "estimated-value-cur-lot", "publication-date", "deadline-receipt-tender-date-lot"]


def _multilingue(v: Any) -> tuple:
    """{'fra': 'x'} ou {'fra': ['x']} → (texte, langue), en préférant l'anglais puis les grandes langues."""
    if not isinstance(v, dict) or not v:
        return ("", "")
    for lg in (*LANGUE_PREFEREE, *v.keys()):
        if lg in v:
            t = v[lg]
            t = t[0] if isinstance(t, list) and t else t
            if isinstance(t, str) and t.strip():
                return (t.strip(), lg)
    return ("", "")


def _date(s: Any) -> Optional[str]:
    if not isinstance(s, str) or len(s) < 10:
        return None
    return s[:10] if re.match(r"\d{4}-\d{2}-\d{2}", s[:10]) else None


def _premier(v: Any) -> Any:
    return v[0] if isinstance(v, list) and v else (v if not isinstance(v, list) else None)


def _uniques(v: Any) -> List[str]:
    return list(dict.fromkeys(x for x in (v if isinstance(v, list) else [v] if v else []) if isinstance(x, str) and x))


def jours_restants(echeance: Optional[str], aujourd_hui: Optional[date] = None) -> Optional[int]:
    if not echeance:
        return None
    try:
        return (datetime.strptime(echeance, "%Y-%m-%d").date() - (aujourd_hui or date.today())).days
    except ValueError:
        return None


def normaliser_ted(n: Dict[str, Any], aujourd_hui: Optional[date] = None) -> Optional[Dict[str, Any]]:
    num = n.get("publication-number")
    if not num:
        return None
    titre, langue = _multilingue(n.get("title-proc"))
    acheteur, _ = _multilingue(n.get("buyer-name"))
    echeances = sorted(d for d in (_date(x) for x in _uniques(n.get("deadline-receipt-tender-date-lot"))) if d)
    try:
        valeur = float(n["estimated-value-proc"]) if n.get("estimated-value-proc") not in (None, "") else None
    except (TypeError, ValueError):
        valeur = None
    pays_acheteur = [ISO3_ISO2.get(p, p) for p in _uniques(n.get("organisation-country-buyer"))]
    lien = (((n.get("links") or {}).get("html") or {}).get("ENG")) or f"https://ted.europa.eu/en/notice/-/detail/{num}"
    return {
        "source": "EU-TED", "notice_id": num, "title": titre, "title_language": langue, "buyer_name": acheteur,
        "buyer_country": pays_acheteur[0] if pays_acheteur else None, "buyer_countries": pays_acheteur,   # achats groupés : plusieurs pays
        "performance_countries": [ISO3_ISO2.get(p, p) for p in _uniques(n.get("place-of-performance-country-lot"))],
        "cpv_codes": _uniques(n.get("classification-cpv")), "contract_type": _premier(n.get("contract-nature")),
        "procedure_type": n.get("procedure-type"), "notice_type": n.get("notice-type"),
        "estimated_value": valeur, "currency": _premier(n.get("estimated-value-cur-lot")) if valeur is not None else None,
        "published_at": _date(n.get("publication-date")), "deadline_at": echeances[0] if echeances else None,
        "days_to_deadline": jours_restants(echeances[0] if echeances else None, aujourd_hui), "url": lien,
    }


def normaliser_fts(r: Dict[str, Any], aujourd_hui: Optional[date] = None) -> Optional[Dict[str, Any]]:
    t = r.get("tender") or {}
    ocid = r.get("ocid")
    if not ocid or not t:
        return None
    acheteur = next((p for p in r.get("parties") or [] if "buyer" in (p.get("roles") or [])), {}) or {}
    cpv = []
    if (t.get("classification") or {}).get("scheme") == "CPV":
        cpv.append(t["classification"].get("id"))
    for it in t.get("items") or []:
        for c in it.get("additionalClassifications") or []:
            if c.get("scheme") == "CPV":
                cpv.append(c.get("id"))
    valeur = (t.get("value") or {}).get("amount")
    echeance = _date((t.get("tenderPeriod") or {}).get("endDate"))
    return {
        "source": "UK-FTS", "notice_id": r.get("id") or ocid, "title": (t.get("title") or "").strip(), "title_language": "eng",
        "buyer_name": acheteur.get("name") or "", "buyer_country": "GB", "buyer_countries": ["GB"],
        "performance_countries": ["GB"], "cpv_codes": _uniques(cpv), "contract_type": t.get("mainProcurementCategory"),
        "procedure_type": t.get("procurementMethod"), "notice_type": ",".join(r.get("tag") or []),
        "estimated_value": float(valeur) if isinstance(valeur, (int, float)) else None,
        "currency": (t.get("value") or {}).get("currency") if isinstance(valeur, (int, float)) else None,
        "published_at": _date(r.get("date")), "deadline_at": echeance,
        "days_to_deadline": jours_restants(echeance, aujourd_hui),
        "url": f"https://www.find-tender.service.gov.uk/Notice/{r.get('id')}" if r.get("id") else "",
        "description": sans_contacts(t.get("description") or r.get("description") or "")[:2000],
    }


def normaliser_canada(l: Dict[str, Any], aujourd_hui: Optional[date] = None) -> Optional[Dict[str, Any]]:
    """Une ligne du fichier ouvert CanadaBuys (avis fédéraux ouverts). Les colonnes de contact (nom, e-mail, téléphone)
    ne sont JAMAIS lues : seules les données au niveau organisation sont gardées."""
    ref = (l.get("referenceNumber-numeroReference") or "").strip()
    if not ref:
        return None
    titre = (l.get("title-titre-eng") or "").strip() or (l.get("title-titre-fra") or "").strip()
    langue = "eng" if (l.get("title-titre-eng") or "").strip() else "fra"
    echeance = _date(l.get("tenderClosingDate-appelOffresDateCloture"))
    desc = html.unescape(l.get("tenderDescription-descriptionAppelOffres-eng") or l.get("tenderDescription-descriptionAppelOffres-fra") or "")
    desc = re.sub(r"<[^>]+>", " ", desc)
    desc = re.sub(r"\s+", " ", desc).strip()
    unspsc = [c.strip("* ").strip() for c in re.split(r"[\n,]", l.get("unspsc") or "") if c.strip("* ").strip()]
    return {
        "source": "CA-CANADABUYS", "notice_id": ref + "-" + (l.get("amendmentNumber-numeroModification") or "000").strip(),
        "title": titre, "title_language": langue,
        "buyer_name": (l.get("contractingEntityName-nomEntitContractante-eng") or "").strip(),
        "buyer_country": "CA", "buyer_countries": ["CA"], "performance_countries": ["CA"],
        "cpv_codes": [], "unspsc_codes": unspsc,
        "contract_type": (l.get("procurementCategory-categorieApprovisionnement") or "").strip("* ").strip() or None,
        "procedure_type": (l.get("procurementMethod-methodeApprovisionnement-eng") or "").strip() or None,
        "notice_type": (l.get("noticeType-avisType-eng") or "").strip() or None,
        "estimated_value": None, "currency": None,
        "published_at": _date(l.get("publicationDate-datePublication")), "deadline_at": echeance,
        "days_to_deadline": jours_restants(echeance, aujourd_hui),
        "url": (l.get("noticeURL-URLavis-eng") or "").strip() or "https://canadabuys.canada.ca/en/tender-opportunities",
        "description": sans_contacts(desc)[:2000],
    }


EMAIL_RE = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")
TEL_RE = re.compile(r"(?<!\w)(?:\+|00)?\d[\d ().-]{7,}\d")


def sans_contacts(texte: str) -> str:
    """Retire e-mails et numéros de téléphone d'un texte libre (données personnelles possibles)."""
    return TEL_RE.sub("[phone removed]", EMAIL_RE.sub("[email removed]", texte or ""))


def garder(avis: Dict[str, Any], mots: List[str], cpv: List[str], valeur_min: Optional[float], ouverts_seulement: bool,
           aujourd_hui: Optional[date] = None) -> bool:
    """Filtres appliqués localement (indispensables pour l'API britannique, qui n'offre pas de recherche par mot-clé)."""
    if mots:
        texte = (avis.get("title", "") + " " + avis.get("description", "") + " " + avis.get("buyer_name", "")).lower()
        if not any(m.lower().strip() in texte for m in mots if m.strip()):
            return False
    if cpv:
        prefixes = [p for p in (prefixe_cpv(c) for c in cpv) if p]
        if prefixes and not any(c.startswith(p) for c in avis.get("cpv_codes") or [] for p in prefixes):
            return False
    if valeur_min is not None and (avis.get("estimated_value") is None or avis["estimated_value"] < valeur_min):
        return False
    if ouverts_seulement and avis.get("days_to_deadline") is not None and avis["days_to_deadline"] < 0:
        return False
    return True


def cle_suivi(avis: Dict[str, Any]) -> str:
    return f"{avis['source']}:{avis['notice_id']}"


# --- Pertinence : note 0-100 d'un avis par rapport au profil de l'entreprise (sans IA payante, reproductible) ---
MOTS_VIDES = set("""a an and are as at be by for from in into is it of on or the to with we our you your us
le la les un une des de du et ou en au aux pour par sur avec dans nous notre vos votre est sont
der die das ein eine und oder fur mit von zu im in den dem des wir unser
services service supply supplies provision contract contracts tender tenders works work""".split())


def _tokens(texte: str) -> List[str]:
    t = unicodedata.normalize("NFKD", (texte or "").lower())
    t = "".join(c for c in t if not unicodedata.combining(c))
    out = []
    for m in re.findall(r"[a-z0-9]{3,}", t):
        if m in MOTS_VIDES:
            continue
        if len(m) > 4 and m.endswith("s"):
            m = m[:-1]
        out.append(m)
    return out


def termes_profil(profil: str, limite: int = 40) -> List[str]:
    vus, out = set(), []
    for m in _tokens(profil):
        if m not in vus:
            vus.add(m)
            out.append(m)
    return out[:limite]


def noter_pertinence(avis_liste: List[Dict[str, Any]], profil: str) -> None:
    """Ajoute relevance_score (0-100) et matched_terms à chaque avis.
    Chaque terme du profil pèse selon sa rareté dans le lot (un mot présent partout compte peu) ; trouvé dans le titre
    il compte entier, dans la description à moitié. La note = part du poids du profil retrouvée, plafonnée à 100 ;
    elle se compare d'un lancement à l'autre car elle ne dépend que du profil et de l'avis."""
    termes = termes_profil(profil)
    if not termes or not avis_liste:
        return
    docs = []
    for a in avis_liste:
        titre = set(_tokens(a.get("title", "")))
        corps = set(_tokens(a.get("description", "") + " " + a.get("buyer_name", "")))
        docs.append((titre, corps))
    n = len(docs)
    poids = {}
    for t in termes:
        df = sum(1 for ti, co in docs if t in ti or t in co)
        poids[t] = math.log(1 + (n + 1) / (df + 1))
    # référence : les 5 termes les plus lourds du profil (un avis n'a pas à contenir tout le profil pour être pertinent)
    reference = sum(sorted(poids.values(), reverse=True)[:5]) or 1.0
    for a, (ti, co) in zip(avis_liste, docs):
        total, trouves = 0.0, []
        for t in termes:
            if t in ti:
                total += poids[t]
                trouves.append(t)
            elif t in co:
                total += poids[t] * 0.5
                trouves.append(t)
        a["relevance_score"] = int(round(min(100.0, 100.0 * total / reference)))
        a["matched_terms"] = trouves
