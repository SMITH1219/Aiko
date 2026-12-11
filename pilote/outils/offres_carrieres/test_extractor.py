import json
from datetime import date
from pathlib import Path
from src.extractor import filtrer_offres, ligne_offre, lire_entree, normaliser_ashby, normaliser_lever, normaliser_recruitee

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
