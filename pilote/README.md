# Aiko Data — Apify Actors

Data tools built on official and public sources, published on the Apify Store by [aiko-data](https://apify.com/aiko-data).
Company-level data only, no personal data.

| Actor | What it does | Price |
|---|---|---|
| [Career Site Jobs Feed](https://apify.com/aiko-data/career-site-jobs-feed) | Every open job from the companies you choose, straight from their careers pages (Greenhouse, Lever, Ashby, SmartRecruiters, Personio, Recruitee). Filters, salaries, daily new-jobs feed. | $5 / 1,000 jobs |
| [Hiring Signals by Company](https://apify.com/aiko-data/hiring-signals-by-company) | One row per company: open jobs, hiring velocity, departments, countries, remote share, published salaries, new and closed jobs since the last check. | $0.02 / company |
| [Public Tenders Monitor](https://apify.com/aiko-data/public-tenders-monitor) | Public tenders from EU TED, UK Find a Tender and CanadaBuys, scored against your company profile. | $5 / 1,000 notices |

## Quick start (Python)

```python
from apify_client import ApifyClient

client = ApifyClient("YOUR_APIFY_TOKEN")
run = client.actor("aiko-data/hiring-signals-by-company").call(
    run_input={"companies": ["stripe.com", "notion.so", "bunq.com"]}
)
for row in client.dataset(run["defaultDatasetId"]).iterate_items():
    print(row["company_input"], row["open_jobs"], row["jobs_posted_last_30_days"])
```

Input accepts a company website, a careers-page URL, or an explicit board such as `lever:palantir`.
Companies without a supported careers page are skipped and not charged.

## How it is maintained

This folder holds the autopilot that builds, tests, deploys and monitors the Actors every day
(`.github/workflows/pilote.yml`). Each Actor is tested on real API responses before every release
and trial-run on Apify before going public.
