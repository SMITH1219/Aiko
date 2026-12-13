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
CHAMPS = {"company": "string", "company_input": "string", "ats": "string", "board": "string", "job_id": "string", "title": "string",
          "department": "string", "location": "string", "country": "string", "remote": "boolean",
          "published_at": "string", "salary_min": "number", "salary_max": "number", "salary_currency": "string",
          "description": "string", "description_html": "string"}

README = """# Career Site Jobs API — Greenhouse, Lever, Ashby and 8 more ATS, searchable and refreshed daily

**Search 600,000+ open jobs taken straight from 20,000+ company careers pages, refreshed every day.** Type a job
title, pick countries, and get one clean row per job: company, title, department, location, country, remote, posting
date, link, published salary and the full job description. No company list needed. $5 per 1,000 jobs, nothing else to pay.

- **What it does**: searches a daily index of tens of thousands of company careers pages on 11 platforms (Greenhouse,
  Lever, Ashby, SmartRecruiters, Personio, Recruitee, Teamtailor, Rippling, Breezy, Pinpoint, BambooHR), or reads the
  careers pages of the companies you list, live.
- **What you get**: first-party jobs, without the reposts and expired ads of job sites. Most recent first, with the
  full job description (plain text and HTML) read live from the employer's careers page.
- **What it costs**: $0.005 per job delivered. A run that finds nothing costs nothing.

## Use cases
- **Job boards and aggregators**: a fresh daily feed of first-party jobs with full descriptions and direct apply links
  for a niche (remote, a country, a profession). Schedule it daily with "Only new jobs" to add each job once.
- **Recruiting agencies**: every new opening for the roles you place, each morning.
- **Sales teams**: find companies hiring for the roles your product serves (hiring = budget).
- **AI agents (MCP)**: search jobs by title, country or company in one call.

## Example output (one job)
```json
{"company": "Notion", "ats": "ashby", "board": "notion", "job_id": "8fb1615c-…",
 "title": "Software Engineer, Infrastructure", "department": "Engineering", "location": "San Francisco",
 "country": "US", "remote": false, "published_at": "2026-12-05", "url": "https://jobs.ashbyhq.com/notion/…",
 "salary_min": 180000, "salary_max": 240000, "salary_currency": "USD",
 "description": "About the role\\nYou will build and run the systems that…", "description_html": "<h3>About the role</h3><p>…"}
```

## Input
- **Keywords**: words or phrases in the job title or department (`software engineer`, `account executive`).
- **Filters**: exclude keywords, countries (2-letter codes), locations (`Berlin`), posted within N days, remote only,
  published salary only, minimum salary, company names, careers platform, maximum jobs per company.
- **Companies (optional)**: leave empty to search the whole index. Or list websites (`notion.so`), careers-page URLs,
  slugs (`stripe`) or boards (`lever:palantir`) to read those careers pages live.
- **Include the full job description**: adds `description` (plain text) and `description_html` to every job, at no extra cost.
- **Only new jobs**: schedule it daily and receive only the openings you have not received yet.
- **Maximum jobs**: the most recent matching jobs are delivered first, up to this number.

## Pricing
$5 per 1,000 jobs delivered ($0.005 per job). Companies without a careers page on the supported platforms are skipped
and not charged. Set a maximum cost per run in Apify Console; the Actor stops before exceeding it.

## FAQ
**Where does the data come from?** The public job-board APIs that these platforms provide for careers pages: no
browser, no proxy, first-party data. The index is rebuilt every day.
**How fresh is the index?** It is collected once a day; the run status shows the collection date. For real-time data on
specific companies, list them in Companies.
**What about Workday, Taleo or iCIMS?** Not covered yet.
**Is there personal data?** No: no recruiter names, contacts or e-mails, only job and company data.
**Credits**: board directory from the StoreSignal ATS job boards directory (CC BY 4.0),
https://github.com/storesignalhq/ats-job-boards
"""


def construire(travail: str, base: str = ":memory:"):
    f = AikoAutonomousFactory(workspace_dir=travail, db_path=base)
    d = f.scaffold_apify_actor(
        SLUG, "Career Site Jobs API: Greenhouse, Lever, Ashby & 8 more ATS",
        "Search open jobs from tens of thousands of company careers pages, refreshed daily (Greenhouse, Lever, Ashby, SmartRecruiters, Personio, BambooHR and more): keywords, countries, salaries, only-new feed.",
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
