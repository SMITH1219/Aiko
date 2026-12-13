"""Sonde : les pages carrières Workday se lisent-elles depuis GitHub Actions ? Trois lectures publiques, puis arrêt."""
import json
import httpx

SITES = [("nvidia", "wd5", "NVIDIAExternalCareerSite"), ("salesforce", "wd12", "External_Career_Site"), ("workday", "wd5", "Workday")]
for locataire, serveur, site in SITES:
    url = f"https://{locataire}.{serveur}.myworkdayjobs.com/wday/cxs/{locataire}/{site}/jobs"
    try:
        r = httpx.post(url, json={"appliedFacets": {}, "limit": 20, "offset": 0, "searchText": ""}, timeout=30,
                       headers={"Accept": "application/json", "User-Agent": "CareerSiteJobsFeed/1.0 (Apify Actor)"})
        d = r.json() if "json" in r.headers.get("content-type", "") else {}
        offres = d.get("jobPostings") or []
        print(json.dumps({"site": locataire, "http": r.status_code, "total": d.get("total"), "lues": len(offres),
                          "champs": sorted(offres[0]) if offres else [], "exemple": (offres[0] if offres else None)}, ensure_ascii=False))
    except Exception as e:
        print(json.dumps({"site": locataire, "erreur": type(e).__name__}))
