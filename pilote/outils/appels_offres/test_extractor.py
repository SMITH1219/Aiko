import json
from datetime import date
from pathlib import Path
from src.extractor import (cpv8, garder, normaliser_fts, normaliser_ted, prefixe_cpv, requete_ted, sans_contacts)

ICI = Path(__file__).parent
TED = json.loads((ICI / "fixtures" / "ted.json").read_text(encoding="utf-8"))   # vraie réponse de l'API TED (11 déc. 2026)
FTS = json.loads((ICI / "fixtures" / "fts.json").read_text(encoding="utf-8"))   # vraie réponse de l'API Find a Tender (contacts retirés)
J = date(2026, 12, 11)


def test_requete_ted():
    q = requete_ted(["software", 'a"b'], ["72", "48000000"], ["FR", "de", "XX"], date(2026, 12, 1))
    assert q.startswith("publication-date>=20261201 AND notice-type IN (")
    assert 'FT~("software" OR "a b")' in q and "classification-cpv IN (72000000 48000000)" in q
    assert "organisation-country-buyer IN (DEU FRA)" in q


def test_cpv():
    assert cpv8("72") == "72000000" and cpv8("7226-0000") == "72260000" and cpv8("x") is None
    assert prefixe_cpv("72000000") == "72" and prefixe_cpv("72260000") == "7226"


def test_ted_reel():
    lignes = [normaliser_ted(n, J) for n in TED["notices"]]
    assert all(l and l["source"] == "EU-TED" and l["notice_id"] and l["title"] and l["url"].startswith("https://ted.europa.eu/") for l in lignes)
    a = next(l for l in lignes if l["notice_id"] == "831871-2026")
    assert a["buyer_country"] == "RO" and a["buyer_countries"] == ["RO"] and a["performance_countries"] == ["RO"] and a["cpv_codes"] == ["72230000"]
    assert a["estimated_value"] == 786776.86 and a["currency"] == "RON" and a["deadline_at"] == "2026-12-16" and a["days_to_deadline"] == 5
    assert a["contract_type"] == "services" and a["title_language"] == "ron"


def test_fts_reel_sans_donnees_personnelles():
    lignes = [normaliser_fts(r, J) for r in FTS["releases"]]
    assert all(l and l["source"] == "UK-FTS" and l["title"] and l["buyer_country"] == "GB" for l in lignes)
    a = lignes[0]
    assert a["buyer_name"] == "Fife Council" and "45331100" in a["cpv_codes"] and "45333000" in a["cpv_codes"]
    assert a["estimated_value"] == 14000000 and a["currency"] == "GBP" and a["deadline_at"] == "2027-01-22"
    assert "contact" not in json.dumps(lignes).lower() or "@" not in json.dumps(lignes)


def test_filtres():
    a = {"title": "Cloud software licences", "description": "", "buyer_name": "X", "cpv_codes": ["48000000"],
         "estimated_value": 50000.0, "days_to_deadline": 10}
    assert garder(a, ["software"], [], None, True) and not garder(a, ["roads"], [], None, True)
    assert garder(a, [], ["48"], None, True) and not garder(a, [], ["72000000"], None, True)
    assert not garder(a, [], [], 100000, True) and garder(a, [], [], 10000, True)
    assert not garder({**a, "days_to_deadline": -1}, [], [], None, True) and garder({**a, "days_to_deadline": -1}, [], [], None, False)
    assert not garder({**a, "estimated_value": None}, [], [], 1, True)


def test_contacts_retires():
    t = sans_contacts("Contact Jane at jane.doe@council.gov.uk or +44 1592 583 311 / 01592 583311.")
    assert "@" not in t and "583" not in t


def test_canada_reel_sans_donnees_personnelles():
    import pathlib
    from src.extractor import normaliser_canada
    lignes_brutes = json.loads((pathlib.Path(__file__).parent / "fixtures" / "canada.json").read_text(encoding="utf-8"))
    lignes = [normaliser_canada(l, J) for l in lignes_brutes]
    assert all(l and l["source"] == "CA-CANADABUYS" and l["title"] and l["buyer_country"] == "CA" and l["url"] for l in lignes)
    a = lignes[0]
    assert a["buyer_name"] == "Defence Construction Canada - Atlantic Region" and a["deadline_at"] == "2029-03-31"
    assert a["published_at"] == "2026-01-23" and a["notice_id"] == "MX-443841357513-000"
    texte = json.dumps(lignes)
    assert "@" not in texte and "Champagne" not in texte   # colonnes de contact jamais lues
    sale = dict(lignes_brutes[0], **{"tenderDescription-descriptionAppelOffres-eng": "<p>Send to a.b@x.gc.ca &amp; call 613-555-0199</p>"})
    d = normaliser_canada(sale, J)["description"]
    assert "@" not in d and "555" not in d and "<p>" not in d and "&amp;" not in d


def test_pertinence():
    from src.extractor import noter_pertinence
    lot = [{"title": "Cloud ERP software implementation", "description": "data migration and training", "buyer_name": "City"},
           {"title": "Road resurfacing works", "description": "asphalt", "buyer_name": "County"},
           {"title": "Cybersecurity audit", "description": "penetration testing of ERP", "buyer_name": "Ministry"},
           {"title": "Logiciel ERP en nuage", "description": "", "buyer_name": "Ville"}]
    noter_pertinence(lot, "Cloud ERP software, data migration, cybersecurity audits")
    s = [a["relevance_score"] for a in lot]
    assert s[0] > s[2] > s[1] and s[1] == 0 and s[0] >= 70, s
    assert "erp" in lot[0]["matched_terms"] and lot[1]["matched_terms"] == []
    assert all(0 <= x <= 100 for x in s)
