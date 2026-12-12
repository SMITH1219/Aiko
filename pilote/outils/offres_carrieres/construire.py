"""Construit l'outil « Career Site Jobs Feed » avec la fabrique d'Aiko (rien n'est publié ici)."""
from __future__ import annotations

import json
import shutil
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI.parent.parent))
from fabrique import AikoAutonomousFactory  # noqa: E402

SLUG = "career-site-jobs-feed"
PRIX_1000 = 5.0          # $ pour 1 000 offres livrées
CHAMPS = {"company_input": "string", "ats": "string", "board": "string", "job_id": "string", "title": "string",
          "department": "string", "location": "string", "country": "string", "remote": "boolean",
          "published_at": "string", "salary_min": "number", "salary_max": "number", "salary_currency": "string"}

README = """# Career Site Jobs Feed — jobs straight from company careers pages

**Get every open job from the companies you care about, straight from their own careers pages.** Paste company
websites, get one clean row per job: title, department, location, country, remote, posting date, link and published
salary. Eleven careers platforms covered: Greenhouse, Lever, Ashby, SmartRecruiters, Personio, Recruitee, Teamtailor, Rippling, Breezy, Pinpoint and BambooHR.

## Use cases
- **Job boards and aggregators**: a fresh feed of first-party jobs, without the reposts of big job sites.
- **Recruiting agencies**: watch target companies and get only the new openings each morning.
- **Sales teams**: find companies hiring for the roles your product serves.
- **AI agents (MCP)**: search jobs at specific companies in one call.

## Example output (one job)
```json
{"company_input": "notion.so", "ats": "ashby", "board": "notion", "job_id": "8fb1615c-…",
 "title": "Software Engineer, Infrastructure", "department": "Engineering", "location": "San Francisco",
 "country": "US", "remote": false, "published_at": "2026-12-05", "url": "https://jobs.ashbyhq.com/notion/…",
 "salary_min": 180000, "salary_max": 240000, "salary_currency": "USD"}
```

## Input
- **Companies**: a website (`notion.so`), a careers-page URL, a slug (`stripe`) or an explicit board (`lever:palantir`).
  The Actor finds the careers page itself.
- **Filters**: keywords in title or department, countries (2-letter codes), posted within N days, remote only.
- **Only new jobs**: schedule it daily and receive only the openings you have not seen yet.

## Pricing
$5 per 1,000 jobs delivered ($0.005 per job). Companies without a careers page on the ten platforms are skipped and
not charged. Set a maximum cost per run in Apify Console; the Actor stops before exceeding it.

## FAQ
**Where does the data come from?** The public job-board APIs that these platforms provide for careers pages: no
browser, no proxy, first-party data.
**What about Workday, Taleo or iCIMS?** Not covered yet; those companies are skipped and not charged.
**Is there personal data?** No: no recruiter names, contacts or e-mails, only job and company data.
"""


def construire(travail: str, base: str = ":memory:"):
    f = AikoAutonomousFactory(workspace_dir=travail, db_path=base)
    d = f.scaffold_apify_actor(
        SLUG, "Career Site Jobs Feed — 11 ATS platforms",
        "Every open job from the companies you choose, straight from their careers pages (Greenhouse, Lever, Ashby, SmartRecruiters, Personio, Recruitee): filters, salaries, only-new feed.",
        "Jobs data", PRIX_1000,
        (ICI / "extractor.py").read_text(encoding="utf-8"), (ICI / "test_extractor.py").read_text(encoding="utf-8"),
        event_name="job-listing", memory_mbytes=512, dataset_fields=CHAMPS,
        main_code=(ICI / "main.py").read_text(encoding="utf-8"),
        input_schema=json.loads((ICI / "input_schema.json").read_text(encoding="utf-8")),
        requirements="apify>=4.3,<5\nhttpx>=0.27\n", readme=README, dataset_required=["ats", "board", "job_id", "title"],
        link_field="url")
    shutil.copytree(ICI / "fixtures", d / "tests" / "fixtures", dirs_exist_ok=True)
    return f, d


if __name__ == "__main__":
    print(construire(sys.argv[1])[1])
