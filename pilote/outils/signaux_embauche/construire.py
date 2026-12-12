"""Construit l'outil « Hiring Signals by Company » avec la fabrique d'Aiko (rien n'est publié ici)."""
from __future__ import annotations

import json
import shutil
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI.parent.parent))
from fabrique import AikoAutonomousFactory  # noqa: E402

SLUG = "hiring-signals-by-company"
PRIX_1000 = 20.0          # $ pour 1 000 rapports d'entreprise (0,02 $ par entreprise analysée)
CHAMPS = {"company_input": "string", "ats": "string", "board": "string", "checked_at": "string", "first_check": "boolean",
          "open_jobs": "integer", "jobs_analyzed": "integer", "new_jobs_since_last_check": "integer", "closed_jobs_since_last_check": "integer",
          "jobs_posted_last_7_days": "integer", "jobs_posted_last_30_days": "integer", "jobs_posted_last_90_days": "integer",
          "remote_share": "number", "top_departments": "array", "top_countries": "array", "top_locations": "array",
          "jobs_with_published_salary": "integer", "salary_currency": "string", "salary_min_median": "number",
          "salary_max_median": "number", "new_job_titles": "array", "latest_job_titles": "array", "latest_jobs": "array"}

README = """# Hiring Signals by Company — Greenhouse, Lever, Ashby, SmartRecruiters, Personio & Recruitee

**One row per company, not thousands of job rows.** Give a list of companies and get, for each one, a clean hiring signal:
how many jobs are open, how fast they are posting, in which departments and countries, how much of it is remote,
the salary ranges they publish, and **what changed since your last check** (new jobs, closed jobs).

Built for **sales teams, investors, recruiters and market analysts** who use hiring as a buying or growth signal:
a company opening 30 sales roles in Germany this month is expanding there.

## Use cases
- **Sales prospecting**: find companies hiring sales, support or engineering in your target country (buying intent).
- **Investors and analysts**: track hiring velocity of a portfolio or a watchlist week by week.
- **Recruiting agencies**: spot companies scaling a department before they call an agency.
- **AI agents (MCP)**: one compact row per company, cheap to read in an agent context.

## Example output (one company)
```json
{"company_input": "recruitee:bunq", "ats": "recruitee", "board": "bunq", "open_jobs": 21,
 "jobs_posted_last_30_days": 13, "new_jobs_since_last_check": 2, "closed_jobs_since_last_check": 1,
 "remote_share": 0.0, "top_departments": [{"name": "Support & Operations", "open_jobs": 8}],
 "top_countries": [{"name": "NL", "open_jobs": 11}], "latest_job_titles": ["Finance AI & Automation Analyst"]}
```

## What you get per company
`open_jobs, jobs_analyzed, jobs_posted_last_7_days / 30 / 90, new_jobs_since_last_check, closed_jobs_since_last_check, remote_share,
top_departments, top_countries, top_locations, jobs_with_published_salary, salary_currency, salary_min_median,
salary_max_median, new_job_titles, latest_job_titles, latest_jobs (title, department, location, date, link)`

## Input
One company per line: a careers-page slug (`stripe`), an explicit board (`greenhouse:stripe`, `lever:palantir`,
`ashby:openai`, `smartrecruiters:BoschGroup`, `personio:acme`, `recruitee:bunq`), the URL of the company's careers page on one of
these ten platforms, or simply the company's website (`bunq.com`): the Actor looks for its careers page. Personio and Recruitee cover many European small and mid-sized companies.
Schedule it daily or weekly with **Track changes** on to get a monitoring feed.

## Pricing
$0.02 per company report ($20 per 1,000 companies). Companies without a careers page on one of the ten platforms are
skipped and **not charged**. Set a maximum cost per run in Apify Console; the Actor stops before exceeding it.

## FAQ
**How do I find a company's slug?** Paste the URL of its careers page; the Actor detects the platform.
**What if a company uses another ATS (Workday, Taleo…)?** It is skipped and not charged.
**How often should I run it?** Daily or weekly with Track changes on; each run reports what changed since the last one.

## Data and privacy
Data comes from the **public job-board APIs** that Greenhouse, Lever, Ashby, SmartRecruiters, Personio, Recruitee, Teamtailor, Rippling, Breezy, Pinpoint and BambooHR provide for careers pages.
Company-level data only: no recruiter names, no contacts, no e-mails. Countries are reported only when the job board
provides them (Lever, Ashby, SmartRecruiters and Recruitee); Greenhouse locations are given as published.
"""


def construire(travail: str, base: str = ":memory:"):
    f = AikoAutonomousFactory(workspace_dir=travail, db_path=base)
    d = f.scaffold_apify_actor(
        SLUG, "Hiring Signals by Company — Greenhouse, Lever & Ashby",
        "One row per company: open jobs, hiring velocity, departments, countries, remote share, published salaries and new or closed jobs since your last check, from Greenhouse, Lever, Ashby and SmartRecruiters careers pages.",
        "B2B hiring signals", PRIX_1000,
        (ICI / "extractor.py").read_text(encoding="utf-8"), (ICI / "test_extractor.py").read_text(encoding="utf-8"),
        event_name="company-report", memory_mbytes=512, dataset_fields=CHAMPS,
        main_code=(ICI / "main.py").read_text(encoding="utf-8"),
        input_schema=json.loads((ICI / "input_schema.json").read_text(encoding="utf-8")),
        requirements="apify>=4.3,<5\nhttpx>=0.27\n", readme=README, dataset_required=["ats", "board", "open_jobs"],
        link_field="board_url")
    shutil.copytree(ICI / "fixtures", d / "tests" / "fixtures", dirs_exist_ok=True)
    return f, d


if __name__ == "__main__":
    print(construire(sys.argv[1])[1])
