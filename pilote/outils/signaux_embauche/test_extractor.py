import json
from datetime import date
from pathlib import Path
from src.extractor import normaliser_teamtailor, teamtailor_depuis_rss, normaliser_rippling, normaliser_breezy, normaliser_pinpoint, domaine, liens_ats, lire_entree, normaliser_ashby, normaliser_greenhouse, normaliser_lever, normaliser_smartrecruiters, normaliser_personio, normaliser_recruitee, personio_depuis_xml, rapport

ICI = Path(__file__).parent
GH = json.loads((ICI / "fixtures" / "greenhouse_stripe.json").read_text(encoding="utf-8"))   # vraie réponse Greenhouse (11 déc. 2026, réduite)
LV = json.loads((ICI / "fixtures" / "lever_palantir.json").read_text(encoding="utf-8"))       # vraie réponse Lever (réduite)
AB = json.loads((ICI / "fixtures" / "ashby_openai.json").read_text(encoding="utf-8"))         # vraie réponse Ashby (réduite)
SR = json.loads((ICI / "fixtures" / "smartrecruiters_bosch.json").read_text(encoding="utf-8"))  # vraie réponse SmartRecruiters (réduite)
J = date(2026, 12, 11)


def test_lire_entree():
    assert lire_entree("Stripe") == [(a, "stripe") for a in ("greenhouse", "lever", "ashby", "smartrecruiters", "personio", "recruitee", "rippling", "breezy", "pinpoint", "teamtailor", "bamboohr")]
    assert lire_entree("https://personio.jobs.personio.de/job/2919711") == [("personio", "personio")]
    assert lire_entree("https://bunq.recruitee.com/o/x") == [("recruitee", "bunq")]
    assert lire_entree("https://jobs.smartrecruiters.com/BoschGroup/744000166712189") == [("smartrecruiters", "BoschGroup")]
    assert lire_entree("lever:palantir") == [("lever", "palantir")]
    assert lire_entree("https://jobs.ashbyhq.com/openai") == [("ashby", "openai")]
    assert lire_entree("https://boards.greenhouse.io/stripe/jobs/123") == [("greenhouse", "stripe")]
    assert lire_entree("https://job-boards.eu.greenhouse.io/acme") == [("greenhouse", "acme")]
    assert lire_entree("https://jobs.eu.lever.co/acme") == [("lever", "acme")]
    assert lire_entree("") == [] and lire_entree("bad:stripe") == [] and lire_entree("a b/c?d") == []


def test_greenhouse_reel_sans_doublon():
    o = normaliser_greenhouse(GH)
    assert o and len({x["id"] for x in o}) == len(o)
    assert all(x["title"] and x["url"] and x["published_at"] for x in o)


def test_lever_reel():
    o = normaliser_lever(LV)
    assert len(o) == len(LV) and all(x["title"] and x["url"].startswith("https://jobs.lever.co/palantir/") for x in o)
    assert any(x["country"] for x in o) and all(len(x["published_at"]) == 10 for x in o)


def test_ashby_reel_salaires():
    o = normaliser_ashby(AB)
    assert o and all(x["url"].startswith("https://jobs.ashbyhq.com/openai/") for x in o)
    s = [x for x in o if x["salary_min"]]
    assert s and s[0]["salary_currency"] == "USD" and s[0]["salary_max"] >= s[0]["salary_min"]


def test_rapport_premier_passage_puis_delta():
    o = normaliser_ashby(AB)
    r1 = rapport("openai", "ashby", "openai", o, None, J)
    assert r1["first_check"] and r1["new_jobs_since_last_check"] is None and r1["closed_jobs_since_last_check"] is None
    assert r1["open_jobs"] == len(o) and r1["top_departments"] and r1["salary_currency"] == "USD"
    assert 0 <= r1["remote_share"] <= 1 and r1["jobs_posted_last_7_days"] <= r1["jobs_posted_last_30_days"] <= r1["jobs_posted_last_90_days"]
    avant = [x["id"] for x in o[:30]] + ["ferme-1", "ferme-2"]
    r2 = rapport("openai", "ashby", "openai", o, avant, J)
    assert r2["new_jobs_since_last_check"] == len(o) - 30 and r2["closed_jobs_since_last_check"] == 2
    assert len(r2["new_job_titles"]) == min(len(o) - 30, 25)


def test_aucune_donnee_personnelle():
    lignes = json.dumps([rapport("x", a, "x", f, None, J) for a, f in
                         (("greenhouse", normaliser_greenhouse(GH)), ("lever", normaliser_lever(LV)), ("ashby", normaliser_ashby(AB)),
                          ("smartrecruiters", normaliser_smartrecruiters(SR)))])
    assert "@" not in lignes and "creator" not in lignes and "hiringmanager" not in lignes.lower() and "email" not in lignes.lower()


def test_smartrecruiters_reel():
    o = normaliser_smartrecruiters(SR)
    assert len(o) == len(SR["content"]) and all(x["url"].startswith("https://jobs.smartrecruiters.com/BoschGroup/") for x in o)
    assert all(x["country"] and x["country"].isupper() and len(x["country"]) == 2 for x in o)
    r = rapport("bosch", "smartrecruiters", "BoschGroup", o, None, J)
    assert r["top_countries"] and r["top_departments"] and r["open_jobs"] == len(o)


def test_tres_grande_entreprise_tronquee():
    o = normaliser_smartrecruiters(SR)
    r = rapport("bosch", "smartrecruiters", "BoschGroup", o, [x["id"] for x in o[:5]], J, total_annonce=5074)
    assert r["open_jobs"] == 5074 and r["jobs_analyzed"] == len(o)
    assert r["new_jobs_since_last_check"] is None and r["closed_jobs_since_last_check"] is None   # delta faux évité


def test_personio_reel():
    rep = personio_depuis_xml((ICI / "fixtures" / "personio_personio.xml").read_text(encoding="utf-8"))
    o = normaliser_personio(rep, "personio")
    assert len(o) == 30 and all(x["title"] and x["url"].startswith("https://personio.jobs.personio.de/job/") and x["published_at"] for x in o)
    assert rapport("personio", "personio", "personio", o, None, J)["top_departments"]


def test_recruitee_reel_sans_boite_mail():
    rep = json.loads((ICI / "fixtures" / "recruitee_bunq.json").read_text(encoding="utf-8"))
    o = normaliser_recruitee(rep)
    assert o and all(x["country"] == x["country"].upper() and x["published_at"] for x in o)
    assert "@" not in json.dumps(rapport("bunq", "recruitee", "bunq", o, None, J))


def test_site_web_et_liens():
    assert domaine("stripe.com") == "stripe.com" and domaine("https://www.bunq.com/careers") == "bunq.com"
    assert domaine("stripe") is None and domaine("lever:palantir") is None
    assert lire_entree("https://www.bunq.com/careers")[0] == ("greenhouse", "bunq")
    assert ("greenhouse", "datadog") in lire_entree("https://www.datadoghq.com")
    html = '<a href="https://bunq.recruitee.com/o/x">a</a> <a href="https://bunq.recruitee.com/o/y">b</a> boards.greenhouse.io/embed/job_board?for=acme'
    assert liens_ats(html)[0] == ("recruitee", "bunq") and ("greenhouse", "acme") in liens_ats(html)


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
