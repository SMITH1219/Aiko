import json
from datetime import date
from pathlib import Path
from src.extractor import normaliser_teamtailor, teamtailor_depuis_rss, normaliser_rippling, normaliser_breezy, normaliser_pinpoint, filtrer_offres, ligne_offre, lire_entree, normaliser_ashby, normaliser_lever, normaliser_recruitee

ICI = Path(__file__).parent
AB = json.loads((ICI / "fixtures" / "ashby_openai.json").read_text(encoding="utf-8"))
LV = json.loads((ICI / "fixtures" / "lever_palantir.json").read_text(encoding="utf-8"))
RC = json.loads((ICI / "fixtures" / "recruitee_bunq.json").read_text(encoding="utf-8"))
J = date(2026, 12, 11)


def test_entrees():
    assert lire_entree("lever:palantir") == [("lever", "palantir")]
    assert ("greenhouse", "datadog") in lire_entree("datadoghq.com")


def test_filtres_reels():
    o = normaliser_ashby(AB)
    eng = filtrer_offres(o, ["engineer"], [], None, False, J)
    assert eng and all("engineer" in (x["title"] + (x["department"] or "")).lower() for x in eng)
    us = filtrer_offres(o, [], ["US"], None, False, J)
    assert us and all(x["country"] == "US" for x in us) and filtrer_offres(o, [], ["United States"], None, False, J) == us
    recents = filtrer_offres(o, [], [], 7, False, J)
    assert all((J - date.fromisoformat(x["published_at"])).days <= 7 for x in recents)
    assert all(x["remote"] for x in filtrer_offres(o, [], [], None, True, J))
    gb = filtrer_offres(normaliser_lever(LV), [], ["gb"], None, False, J)
    assert gb and all(x["country"] == "GB" for x in gb)


def test_ligne_sans_donnee_personnelle():
    o = normaliser_recruitee(RC)
    lignes = [ligne_offre("bunq.com", "recruitee", "bunq", x) for x in o]
    assert lignes and all(l["job_id"] and l["title"] and l["url"] for l in lignes)
    assert "@" not in json.dumps(lignes)


def test_rippling_breezy_pinpoint_reels():
    lire = lambda n: json.loads((ICI / "fixtures" / n).read_text(encoding="utf-8"))
    r = normaliser_rippling(lire("rippling_rippling.json"))
    assert r and len({x["id"] for x in r}) == len(r) and all(x["title"] and x["url"].startswith("https://ats.rippling.com/") for x in r)
    b = normaliser_breezy(lire("breezy_breezy.json"))
    assert b and b[0]["country"] == "US" and b[0]["published_at"]
    p = normaliser_pinpoint(lire("pinpoint_workwithus.json"))
    assert p and p[0]["title"] and p[0]["remote"] is True and p[0]["department"]


def test_teamtailor_reel():
    o = normaliser_teamtailor(teamtailor_depuis_rss((ICI / "fixtures" / "teamtailor_career.xml").read_text(encoding="utf-8")))
    assert len(o) == 17 and all(x["title"] and x["url"].startswith("https://career.teamtailor.com/jobs/") and x["published_at"] for x in o)
    assert any(x["country"] and len(x["country"]) == 2 for x in o) and any(x["department"] for x in o)


BB = json.loads((ICI / "fixtures" / "bamboohr_nycballet.json").read_text(encoding="utf-8"))   # vraie réponse BambooHR (12 déc. 2026, liste + fiches, sans descriptions)
BC = json.loads((ICI / "fixtures" / "bamboohr_canopy.json").read_text(encoding="utf-8"))


def test_bamboohr_reel():
    from src.extractor import normaliser_bamboohr, salaire_texte
    o = normaliser_bamboohr(BB, "nycballet")
    assert len(o) == 5 and all(x["title"] and x["published_at"] and x["country"] == "US" for x in o)
    cto = [x for x in o if x["title"].startswith("Chief Technology")][0]
    assert (cto["salary_min"], cto["salary_max"], cto["salary_currency"]) == (220000, 240000, "USD")
    assert cto["url"] == "https://nycballet.bamboohr.com/careers/160" and cto["location"] == "New York, New York"
    assert all(x["salary_min"] is None for x in o if "Intern" in x["title"])   # 19 $ de l'heure : pas mélangé aux salaires annuels
    assert salaire_texte("$55K - $65K Annually") == (55000, 65000, "USD") and salaire_texte(None) == (None, None, None)
    c = normaliser_bamboohr(BC, "canopy")
    assert len(c) == 3 and all(x["country"] == "Jamaica" and x["salary_min"] is None for x in c)
    assert lire_entree("https://nycballet.bamboohr.com/careers/160") == [("bamboohr", "nycballet")]
