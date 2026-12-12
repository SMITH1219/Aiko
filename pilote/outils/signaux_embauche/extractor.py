"""Career Site Jobs Feed (et Hiring Signals by Company) — logique pure (sans réseau) : lecture des API publiques Greenhouse, Lever et Ashby,
normalisation des offres, et rapport « signal » par entreprise (volume, vélocité, départements, pays, télétravail,
salaires publiés, nouvelles offres et offres fermées depuis le dernier passage).

Aucune donnée personnelle : ni recruteur, ni contact, ni e-mail ; seulement des données d'entreprise.
"""
from __future__ import annotations

import re
from collections import Counter
from datetime import date, datetime, timezone
from typing import Any, Dict, Iterable, List, Optional, Tuple

ATS = ("greenhouse", "lever", "ashby", "smartrecruiters", "personio", "recruitee", "rippling", "breezy", "pinpoint", "teamtailor", "bamboohr")

URL_API = {
    "greenhouse": "https://boards-api.greenhouse.io/v1/boards/{slug}/departments",
    "lever": "https://api.lever.co/v0/postings/{slug}?mode=json",
    "ashby": "https://api.ashbyhq.com/posting-api/job-board/{slug}?includeCompensation=true",
    "smartrecruiters": "https://api.smartrecruiters.com/v1/companies/{slug}/postings?limit=100&offset={offset}",
    "personio": "https://{slug}.jobs.personio.de/xml",
    "recruitee": "https://{slug}.recruitee.com/api/offers/",
    "rippling": "https://api.rippling.com/platform/api/ats/v1/board/{slug}/jobs",
    "breezy": "https://{slug}.breezy.hr/json",
    "pinpoint": "https://{slug}.pinpointhq.com/postings.json",
    "teamtailor": "https://{slug}.teamtailor.com/jobs.rss",
    "bamboohr": "https://{slug}.bamboohr.com/careers/list",
}
MAX_OFFRES_SMARTRECRUITERS = 10000   # 100 pages de 100 au plus par entreprise

_MOTIFS = [
    ("greenhouse", re.compile(r"(?:boards|job-boards)(?:\.eu)?\.greenhouse\.io/(?:embed/job_board\?for=)?([A-Za-z0-9_-]+)", re.I)),
    ("lever", re.compile(r"jobs\.(?:eu\.)?lever\.co/([A-Za-z0-9_.-]+)", re.I)),
    ("ashby", re.compile(r"jobs\.ashbyhq\.com/([A-Za-z0-9_.%-]+)", re.I)),
    ("smartrecruiters", re.compile(r"(?:jobs|careers)\.smartrecruiters\.com/([A-Za-z0-9_.-]+)", re.I)),
    ("personio", re.compile(r"([A-Za-z0-9-]+)\.jobs\.personio\.(?:de|com)", re.I)),
    ("recruitee", re.compile(r"([A-Za-z0-9-]+)\.recruitee\.com", re.I)),
    ("rippling", re.compile(r"ats\.rippling\.com/([A-Za-z0-9_-]+)", re.I)),
    ("breezy", re.compile(r"([A-Za-z0-9-]+)\.breezy\.hr", re.I)),
    ("teamtailor", re.compile(r"([A-Za-z0-9-]+)\.teamtailor\.com", re.I)),
    ("pinpoint", re.compile(r"([A-Za-z0-9-]+)\.pinpointhq\.com", re.I)),
    ("bamboohr", re.compile(r"([A-Za-z0-9-]+)\.bamboohr\.com", re.I)),
]
MAX_DETAILS_BAMBOOHR = 100   # fiches détaillées lues par entreprise (date de publication, salaire, pays)
_SLUG = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_.-]{0,99}$")
_REMOTE = re.compile(r"\b(remote|télétravail|teletravail|anywhere|home[- ]?based|distributed)\b", re.I)


def lire_entree(valeur: str) -> List[Tuple[str, str]]:
    """« stripe » → les 3 ATS à essayer ; « lever:palantir » ou une URL de page carrières → un seul couple (ats, slug)."""
    v = (valeur or "").strip()
    if not v:
        return []
    for ats, motif in _MOTIFS:
        m = motif.search(v)
        if m:
            return [(ats, m.group(1))]
    dom = domaine(v)
    if dom:   # « stripe.com » ou « https://www.bunq.com/careers » : le nom de domaine sert de slug probable
        tige = dom.split(".")[-2] if dom.count(".") >= 1 else dom
        variantes = [tige]
        for pre in ("get", "try", "join", "use"):
            if tige.startswith(pre) and len(tige) > len(pre) + 2:
                variantes.append(tige[len(pre):])
        for suf in ("hq", "app", "inc", "labs", "group"):
            if tige.endswith(suf) and len(tige) > len(suf) + 2:
                variantes.append(tige[: -len(suf)])
        return [(a, v) for v in dict.fromkeys(variantes) if _SLUG.match(v) for a in ATS]
    if ":" in v and not v.lower().startswith("http"):
        ats, _, slug = v.partition(":")
        ats, slug = ats.strip().lower(), slug.strip()
        return [(ats, slug)] if ats in ATS and _SLUG.match(slug) else []
    slug = v.lower().replace(" ", "")
    return [(a, slug) for a in ATS] if _SLUG.match(slug) else []


_DOMAINE = re.compile(r"^(?:https?://)?(?:www\.)?((?:[a-z0-9-]+\.)+[a-z]{2,})(?:[/:?#].*)?$", re.I)


def domaine(v: str) -> Optional[str]:
    """Nom de domaine d'une entrée « site web » (pas une page carrières reconnue), sinon None."""
    m = _DOMAINE.match((v or "").strip())
    return m.group(1).lower() if m else None


def liens_ats(html: str) -> List[Tuple[str, str]]:
    """Pages carrières Greenhouse, Lever, Ashby, SmartRecruiters, Personio ou Recruitee citées dans une page web,
    de la plus citée à la moins citée."""
    vus: Counter = Counter()
    for ats, motif in _MOTIFS:
        for m in motif.finditer(html or ""):
            slug = m.group(1)
            if slug.lower() in ("embed", "v1", "api", "www", "jobs", "careers", "o"):
                continue
            vus[(ats, slug)] += 1
    return [k for k, _ in vus.most_common(5)]


def _jour(texte: Any) -> Optional[str]:
    if texte in (None, ""):
        return None
    if isinstance(texte, str) and re.fullmatch(r"\d{4}-\d{2}-\d{2}", texte.strip()):
        return texte.strip()   # date seule : gardée telle quelle (pas de décalage de fuseau)
    try:
        if isinstance(texte, (int, float)) or (isinstance(texte, str) and texte.isdigit()):
            return datetime.fromtimestamp(int(texte) / 1000, tz=timezone.utc).date().isoformat()
        t = str(texte).strip().replace(" UTC", "+00:00").replace("Z", "+00:00")
        return datetime.fromisoformat(t).astimezone(timezone.utc).date().isoformat()
    except (ValueError, OverflowError, OSError):
        return None


def normaliser_greenhouse(rep: Dict[str, Any]) -> List[Dict[str, Any]]:
    """Endpoint /departments : chaque offre est rattachée au département le plus précis (feuille), sans doublon."""
    deps = rep.get("departments") or []
    par_id: Dict[Any, Dict[str, Any]] = {}
    # feuilles d'abord : une offre listée aussi dans un département parent garde le nom le plus précis
    for de in sorted(deps, key=lambda d: 0 if not d.get("child_ids") else 1):
        for j in de.get("jobs") or []:
            if j.get("id") in par_id:
                continue
            lieu = ((j.get("location") or {}).get("name") or "").strip()
            par_id[j.get("id")] = {
                "id": str(j.get("id")), "title": (j.get("title") or "").strip(), "department": de.get("name") or None,
                "location": lieu or None, "country": None, "remote": bool(_REMOTE.search(lieu)),   # Greenhouse ne donne pas de pays structuré
                "published_at": _jour(j.get("first_published") or j.get("updated_at")), "url": j.get("absolute_url"),
                "salary_min": None, "salary_max": None, "salary_currency": None,
            }
    return [o for o in par_id.values() if o["title"]]


def normaliser_lever(rep: Any) -> List[Dict[str, Any]]:
    out = []
    for j in rep if isinstance(rep, list) else []:
        cat = j.get("categories") or {}
        lieu = (cat.get("location") or "").strip()
        sal = j.get("salaryRange") or {}
        out.append({
            "id": str(j.get("id")), "title": (j.get("text") or "").strip(), "department": cat.get("department") or cat.get("team") or None,
            "location": lieu or None, "country": code_pays(j.get("country")),
            "remote": (j.get("workplaceType") or "").lower() == "remote" or bool(_REMOTE.search(lieu)),
            "published_at": _jour(j.get("createdAt")), "url": j.get("hostedUrl"),
            "salary_min": sal.get("min"), "salary_max": sal.get("max"), "salary_currency": sal.get("currency"),
        })
    return [o for o in out if o["title"]]


_PAYS = {"united states": "US", "united states of america": "US", "usa": "US", "united kingdom": "GB", "uk": "GB",
         "england": "GB", "germany": "DE", "deutschland": "DE", "france": "FR", "switzerland": "CH", "schweiz": "CH",
         "suisse": "CH", "netherlands": "NL", "the netherlands": "NL", "spain": "ES", "italy": "IT", "ireland": "IE",
         "canada": "CA", "australia": "AU", "india": "IN", "singapore": "SG", "japan": "JP", "china": "CN",
         "brazil": "BR", "mexico": "MX", "poland": "PL", "portugal": "PT", "sweden": "SE", "denmark": "DK",
         "norway": "NO", "finland": "FI", "austria": "AT", "belgium": "BE", "israel": "IL", "south korea": "KR",
         "korea": "KR", "united arab emirates": "AE", "uae": "AE", "czech republic": "CZ", "czechia": "CZ",
         "romania": "RO", "greece": "GR", "turkey": "TR", "türkiye": "TR", "argentina": "AR", "colombia": "CO",
         "chile": "CL", "new zealand": "NZ", "south africa": "ZA", "philippines": "PH", "indonesia": "ID",
         "vietnam": "VN", "thailand": "TH", "malaysia": "MY", "hong kong": "HK", "taiwan": "TW", "luxembourg": "LU",
         "estonia": "EE", "lithuania": "LT", "latvia": "LV", "hungary": "HU", "ukraine": "UA", "serbia": "RS",
         "croatia": "HR", "bulgaria": "BG", "slovakia": "SK", "slovenia": "SI", "egypt": "EG", "nigeria": "NG",
         "kenya": "KE", "saudi arabia": "SA", "qatar": "QA", "pakistan": "PK", "bangladesh": "BD"}


def code_pays(valeur: Optional[str]) -> Optional[str]:
    """Code ISO à 2 lettres ; un nom de pays connu est converti, un nom inconnu est gardé tel quel."""
    if not valeur:
        return None
    v = valeur.strip()
    if len(v) == 2 and v.isalpha():
        return v.upper()
    return _PAYS.get(v.lower(), v)


def normaliser_ashby(rep: Dict[str, Any]) -> List[Dict[str, Any]]:
    out = []
    for j in rep.get("jobs") or []:
        if j.get("isListed") is False:
            continue
        lieu = (j.get("location") or "").strip()
        adr = ((j.get("address") or {}).get("postalAddress") or {})
        smin = smax = devise = None
        for c in ((j.get("compensation") or {}).get("summaryComponents") or []):
            if c.get("compensationType") == "Salary":
                smin, smax, devise = c.get("minValue"), c.get("maxValue"), c.get("currencyCode")
                break
        out.append({
            "id": str(j.get("id")), "title": (j.get("title") or "").strip(), "department": j.get("department") or j.get("team") or None,
            "location": lieu or None, "country": code_pays(adr.get("addressCountry")),
            "remote": bool(j.get("isRemote")) or (j.get("workplaceType") or "").lower() == "remote",
            "published_at": _jour(j.get("publishedAt")), "url": j.get("jobUrl"),
            "salary_min": smin, "salary_max": smax, "salary_currency": devise,
        })
    return [o for o in out if o["title"]]


def normaliser_smartrecruiters(rep: Dict[str, Any]) -> List[Dict[str, Any]]:
    """rep = {"content": [...]} (pages déjà réunies). Le champ « creator » (recruteur) n'est jamais lu."""
    out = []
    for j in rep.get("content") or []:
        loc = j.get("location") or {}
        pays = (loc.get("country") or "").upper() or None
        lieu = loc.get("fullLocation") or ", ".join(x for x in (loc.get("city"), loc.get("region")) if x) or None
        dep = (j.get("department") or {}).get("label") or (j.get("function") or {}).get("label") or None
        ident = (j.get("company") or {}).get("identifier") or ""
        out.append({
            "id": str(j.get("id")), "title": (j.get("name") or "").strip(), "department": dep,
            "location": lieu, "country": pays, "remote": bool(loc.get("remote")),
            "published_at": _jour(j.get("releasedDate")),
            "url": f"https://jobs.smartrecruiters.com/{ident}/{j.get('id')}" if ident else None,
            "salary_min": None, "salary_max": None, "salary_currency": None,
        })
    return [o for o in out if o["title"]]


def personio_depuis_xml(texte: str) -> Dict[str, Any]:
    """Flux XML public des pages carrières Personio → {"positions": [...]} (descriptions non lues)."""
    import xml.etree.ElementTree as ET
    racine = ET.fromstring(texte)
    postes = []
    for p in racine.findall("position"):
        autres = [o.text.strip() for o in p.findall("additionalOffices/office") if o.text and o.text.strip()]
        postes.append({c: (p.findtext(c) or "").strip() for c in ("id", "name", "office", "department", "createdAt",
                                                                   "subcompany", "occupationCategory")} | {"additionalOffices": autres})
    return {"positions": postes}


def normaliser_personio(rep: Dict[str, Any], slug: str = "") -> List[Dict[str, Any]]:
    out = []
    for j in rep.get("positions") or []:
        lieu = j.get("office") or None
        out.append({
            "id": str(j.get("id")), "title": j.get("name") or "", "department": j.get("department") or None,
            "location": lieu, "country": None, "remote": bool(lieu and _REMOTE.search(lieu)),
            "published_at": _jour(j.get("createdAt")),
            "url": f"https://{slug}.jobs.personio.de/job/{j.get('id')}" if slug else None,
            "salary_min": None, "salary_max": None, "salary_currency": None,
        })
    return [o for o in out if o["title"]]


def normaliser_recruitee(rep: Dict[str, Any]) -> List[Dict[str, Any]]:
    """L'adresse de la boîte de candidature (mailbox_email) n'est jamais lue."""
    out = []
    for j in rep.get("offers") or []:
        if j.get("status") not in (None, "published"):
            continue
        sal = j.get("salary") or {}
        out.append({
            "id": str(j.get("id")), "title": (j.get("title") or "").strip(), "department": j.get("department") or None,
            "location": j.get("location") or j.get("city") or None, "country": (j.get("country_code") or "").upper() or None,
            "remote": bool(j.get("remote")), "published_at": _jour(j.get("published_at") or j.get("created_at")),
            "url": j.get("careers_url"), "salary_min": sal.get("min"), "salary_max": sal.get("max"),
            "salary_currency": sal.get("currency"),
        })
    return [o for o in out if o["title"]]


def teamtailor_depuis_rss(texte: str) -> Dict[str, Any]:
    """Flux RSS public des pages carrières Teamtailor → {"items": [...]} (descriptions non lues)."""
    import xml.etree.ElementTree as ET
    from email.utils import parsedate_to_datetime
    ns = "{https://teamtailor.com/locations}"
    items = []
    for it in ET.fromstring(texte).findall("channel/item"):
        lieux = it.findall(f"{ns}locations/{ns}location")
        premier = lieux[0] if lieux else None
        try:
            jour = parsedate_to_datetime(it.findtext("pubDate") or "").astimezone(timezone.utc).date().isoformat()
        except (TypeError, ValueError):
            jour = None
        items.append({"id": it.findtext("guid") or it.findtext("link"), "title": (it.findtext("title") or "").strip(),
                      "url": it.findtext("link"), "published_at": jour, "remote": (it.findtext("remoteStatus") or "").lower(),
                      "department": (it.findtext(f"{ns}department") or "").strip() or None,
                      "city": (premier.findtext(f"{ns}city") or "").strip() if premier is not None else "",
                      "country": (premier.findtext(f"{ns}country") or "").strip() if premier is not None else ""})
    return {"items": items}


def normaliser_teamtailor(rep: Dict[str, Any]) -> List[Dict[str, Any]]:
    out = []
    for j in rep.get("items") or []:
        out.append({"id": str(j.get("id")), "title": j.get("title") or "", "department": j.get("department"),
                    "location": j.get("city") or None, "country": code_pays(j.get("country")),
                    "remote": j.get("remote") in ("fully", "remote"), "published_at": j.get("published_at"), "url": j.get("url"),
                    "salary_min": None, "salary_max": None, "salary_currency": None})
    return [o for o in out if o["title"]]


def normaliser_rippling(rep: Any) -> List[Dict[str, Any]]:
    """Rippling ne publie ni date ni salaire dans la liste ; plusieurs lieux = plusieurs lignes du même uuid, réunies ici."""
    par_id: Dict[str, Dict[str, Any]] = {}
    for j in rep if isinstance(rep, list) else []:
        lieu = ((j.get("workLocation") or {}).get("label") or "").strip() or None
        o = par_id.get(str(j.get("uuid")))
        if o:
            if lieu and lieu not in (o["location"] or ""):
                o["location"] = f"{o['location']}; {lieu}" if o["location"] else lieu
            continue
        par_id[str(j.get("uuid"))] = {
            "id": str(j.get("uuid")), "title": (j.get("name") or "").strip(), "department": (j.get("department") or {}).get("label") or None,
            "location": lieu, "country": None, "remote": bool(lieu and _REMOTE.search(lieu)), "published_at": None,
            "url": j.get("url"), "salary_min": None, "salary_max": None, "salary_currency": None}
    return [o for o in par_id.values() if o["title"]]


def normaliser_breezy(rep: Any) -> List[Dict[str, Any]]:
    out = []
    for j in rep if isinstance(rep, list) else []:
        loc = j.get("location") or {}
        out.append({
            "id": str(j.get("id")), "title": (j.get("name") or "").strip(), "department": j.get("department") or None,
            "location": loc.get("name") or None, "country": code_pays((loc.get("country") or {}).get("id")),
            "remote": bool(loc.get("is_remote")), "published_at": _jour(j.get("published_date")), "url": j.get("url"),
            "salary_min": None, "salary_max": None, "salary_currency": None})
    return [o for o in out if o["title"]]


def normaliser_pinpoint(rep: Dict[str, Any]) -> List[Dict[str, Any]]:
    out = []
    for j in rep.get("data") or []:
        loc = j.get("location") or {}
        visible = bool(j.get("compensation_visible"))
        out.append({
            "id": str(j.get("id")), "title": (j.get("title") or "").strip(),
            "department": ((j.get("job") or {}).get("department") or {}).get("name") or None,
            "location": loc.get("name") or loc.get("city") or None, "country": None,
            "remote": (j.get("workplace_type") or "").lower() == "remote", "published_at": None, "url": j.get("url"),
            "salary_min": j.get("compensation_minimum") if visible else None,
            "salary_max": j.get("compensation_maximum") if visible else None,
            "salary_currency": j.get("compensation_currency") if visible else None})
    return [o for o in out if o["title"]]


_MONTANT = re.compile(r"([$€£]|CHF|USD|EUR|GBP|CAD|AUD)?\s*([0-9][0-9,.\s]*)\s*([kK])?")
_DEVISE = {"$": "USD", "€": "EUR", "£": "GBP"}


def salaire_texte(texte: Optional[str]) -> Tuple[Optional[float], Optional[float], Optional[str]]:
    """« $220K - $240K » → (220000, 240000, "USD") ; salaire horaire/mensuel ou texte illisible → (None, None, None)."""
    if not texte or not isinstance(texte, str):
        return None, None, None
    if re.search(r"\b(hour|hr|day|week|month|heure|jour|semaine|mois)\b", texte, re.I):
        return None, None, None   # salaire horaire ou mensuel : on ne le mélange pas aux salaires annuels
    vals, devise = [], None
    for sym, nombre, k in _MONTANT.findall(texte):
        n = nombre.replace(",", "").replace(" ", "").rstrip(".")
        if not n or not re.match(r"^[0-9]+(\.[0-9]+)?$", n):
            continue
        v = float(n) * (1000 if k else 1)
        if v < 1:
            continue
        vals.append(v)
        devise = devise or _DEVISE.get(sym, sym or None)
    if not vals:
        return None, None, None
    return min(vals), max(vals), devise


def normaliser_bamboohr(rep: Dict[str, Any], slug: str = "") -> List[Dict[str, Any]]:
    """Liste publique /careers/list, complétée par la fiche /careers/{id}/detail quand elle a été lue (clé « _detail »)."""
    out = []
    for j in rep.get("result") or []:
        d = j.get("_detail") or {}
        loc = d.get("location") or j.get("location") or {}
        ats_loc = d.get("atsLocation") or j.get("atsLocation") or {}
        lieu = ", ".join(x for x in (loc.get("city") or ats_loc.get("city"), loc.get("state") or ats_loc.get("state")) if x) or None
        mini, maxi, dev = salaire_texte(d.get("compensation"))
        remote = j.get("isRemote") is True
        jid = str(j.get("id"))
        out.append({
            "id": jid, "title": (j.get("jobOpeningName") or "").strip(), "department": j.get("departmentLabel") or None,
            "location": lieu, "country": code_pays(loc.get("addressCountry") or ats_loc.get("country")),
            "remote": bool(remote or (lieu and _REMOTE.search(lieu))), "published_at": _jour(d.get("datePosted")),
            "url": d.get("jobOpeningShareUrl") or (f"https://{slug}.bamboohr.com/careers/{jid}" if slug else None),
            "salary_min": mini, "salary_max": maxi, "salary_currency": dev})
    return [o for o in out if o["title"]]


NORMALISER = {"teamtailor": normaliser_teamtailor, "rippling": normaliser_rippling, "breezy": normaliser_breezy, "pinpoint": normaliser_pinpoint,
              "greenhouse": normaliser_greenhouse, "lever": normaliser_lever, "ashby": normaliser_ashby,
              "smartrecruiters": normaliser_smartrecruiters, "personio": normaliser_personio, "recruitee": normaliser_recruitee,
              "bamboohr": normaliser_bamboohr}


def _top(compteur: Counter, n: int = 10) -> List[Dict[str, Any]]:
    return [{"name": k, "open_jobs": v} for k, v in compteur.most_common(n) if k]


def rapport(entree: str, ats: str, slug: str, offres: List[Dict[str, Any]], vus_avant: Optional[Iterable[str]],
            aujourd_hui: date, max_titres: int = 25, total_annonce: Optional[int] = None) -> Dict[str, Any]:
    """Une ligne « signal » par entreprise. vus_avant=None : premier passage (pas de delta calculable).
    total_annonce : nombre d'offres annoncé par l'ATS quand toutes n'ont pas pu être lues (très grandes entreprises) ;
    les répartitions portent alors sur l'échantillon lu et le delta n'est pas calculé (il serait faux)."""
    ids = {o["id"] for o in offres}
    tronque = bool(total_annonce and total_annonce > len(offres))
    premier = vus_avant is None
    avant = set(vus_avant or [])
    sans_delta = premier or tronque
    nouvelles = [o for o in offres if o["id"] not in avant] if not sans_delta else []
    fermees = len(avant - ids) if not sans_delta else None

    def depuis(jours: int) -> int:
        return sum(1 for o in offres if o["published_at"] and (aujourd_hui - date.fromisoformat(o["published_at"])).days <= jours)

    salaires = [o for o in offres if o["salary_min"] or o["salary_max"]]
    devises = Counter(o["salary_currency"] for o in salaires if o["salary_currency"])
    devise = devises.most_common(1)[0][0] if devises else None
    mins = [o["salary_min"] for o in salaires if o["salary_min"] and o["salary_currency"] == devise]
    maxs = [o["salary_max"] for o in salaires if o["salary_max"] and o["salary_currency"] == devise]
    n = len(offres)
    recentes = sorted(offres, key=lambda o: o["published_at"] or "", reverse=True)
    return {
        "company_input": entree, "ats": ats, "board": slug,
        "board_url": {"greenhouse": f"https://boards.greenhouse.io/{slug}", "lever": f"https://jobs.lever.co/{slug}",
                      "ashby": f"https://jobs.ashbyhq.com/{slug}",
                      "smartrecruiters": f"https://jobs.smartrecruiters.com/{slug}",
                      "personio": f"https://{slug}.jobs.personio.de", "recruitee": f"https://{slug}.recruitee.com",
                      "rippling": f"https://ats.rippling.com/{slug}/jobs", "breezy": f"https://{slug}.breezy.hr",
                      "pinpoint": f"https://{slug}.pinpointhq.com",
                      "teamtailor": f"https://{slug}.teamtailor.com",
                      "bamboohr": f"https://{slug}.bamboohr.com/careers"}[ats],
        "checked_at": aujourd_hui.isoformat(), "first_check": premier,
        "open_jobs": max(n, total_annonce or 0), "jobs_analyzed": n,
        "new_jobs_since_last_check": None if sans_delta else len(nouvelles),
        "closed_jobs_since_last_check": fermees,
        "jobs_posted_last_7_days": depuis(7), "jobs_posted_last_30_days": depuis(30), "jobs_posted_last_90_days": depuis(90),
        "remote_share": round(sum(1 for o in offres if o["remote"]) / n, 3) if n else 0.0,
        "top_departments": _top(Counter(o["department"] for o in offres)),
        "top_countries": _top(Counter(o["country"] for o in offres)),
        "top_locations": _top(Counter(o["location"] for o in offres)),
        "jobs_with_published_salary": len(salaires),
        "salary_currency": devise,
        "salary_min_median": sorted(mins)[len(mins) // 2] if mins else None,
        "salary_max_median": sorted(maxs)[len(maxs) // 2] if maxs else None,
        "new_job_titles": [o["title"] for o in nouvelles[:max_titres]],
        "latest_job_titles": [o["title"] for o in recentes[:max_titres]],
        "latest_jobs": [{k: o[k] for k in ("title", "department", "location", "published_at", "url")} for o in recentes[:max_titres]],
    }


def filtrer_offres(offres: List[Dict[str, Any]], mots: List[str], pays: List[str], jours: Optional[int], teletravail: bool,
                   aujourd_hui: date) -> List[Dict[str, Any]]:
    """Mots-clés (titre ou département, insensible à la casse), pays (codes à 2 lettres ou noms tels que publiés),
    ancienneté maximale en jours, télétravail seulement."""
    mots_b = [m.lower() for m in mots]
    pays_b = {(code_pays(p) or "").upper() for p in pays}
    out = []
    for o in offres:
        texte = f"{o['title']} {o.get('department') or ''}".lower()
        if mots_b and not any(m in texte for m in mots_b):
            continue
        if pays_b and (code_pays(o.get("country")) or "").upper() not in pays_b:
            continue
        if jours and (not o["published_at"] or (aujourd_hui - date.fromisoformat(o["published_at"])).days > jours):
            continue
        if teletravail and not o["remote"]:
            continue
        out.append(o)
    return out


def ligne_offre(entree: str, ats: str, slug: str, o: Dict[str, Any]) -> Dict[str, Any]:
    """Une ligne par offre, prête pour un tableur, un CRM ou un agent IA. Aucune donnée personnelle."""
    return {"company_input": entree, "ats": ats, "board": slug, "job_id": o["id"], "title": o["title"],
            "department": o.get("department"), "location": o.get("location"), "country": o.get("country"),
            "remote": o["remote"], "published_at": o["published_at"], "url": o.get("url"),
            "salary_min": o.get("salary_min"), "salary_max": o.get("salary_max"), "salary_currency": o.get("salary_currency")}
