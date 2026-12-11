"""Construit l'outil « Public Tenders Monitor » avec la fabrique d'Aiko (rien n'est publié ici)."""
from __future__ import annotations

import json
import shutil
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI.parent.parent))
from fabrique import AikoAutonomousFactory  # noqa: E402

SLUG = "public-tenders-monitor"
PRIX_1000 = 5.0
CHAMPS = {"source": "string", "notice_id": "string", "title": "string", "title_language": "string", "buyer_name": "string",
          "buyer_country": "string", "buyer_countries": "array", "performance_countries": "array", "cpv_codes": "array", "unspsc_codes": "array", "contract_type": "string",
          "procedure_type": "string", "notice_type": "string", "estimated_value": "number", "currency": "string",
          "published_at": "string", "deadline_at": "string", "days_to_deadline": "integer", "description": "string",
          "relevance_score": "integer", "matched_terms": "array", "licence": "string"}

README = """# Public Tenders Monitor — EU (TED) + UK (Find a Tender) + Canada (CanadaBuys)

One Actor to find and monitor **public procurement opportunities in Europe, the UK and Canada**, from the **official sources**:
- **EU — TED (Tenders Electronic Daily)**, the official EU journal for public tenders (all EU countries and more);
- **UK — Find a Tender**, the official UK service for high-value public contracts;
- **Canada — CanadaBuys**, the official source for Government of Canada (federal) tender notices.

Filter by **keywords (any language), CPV codes (EU/UK; Canada uses UNSPSC, so match it with keywords), buyer country, minimum value and open deadline**, and get clean,
flat rows ready for a spreadsheet, a CRM or an AI agent.

## Relevance score against your company profile
Describe what you sell in a few lines: every notice gets a **0-100 relevance score** with the matched terms, results are
sorted best first, and you can set a minimum score. You only pay for the notices delivered.

## Monitoring mode
Turn on **Only new notices** and schedule the Actor daily: each run returns only the notices you have not received yet.

## Output (one row per notice)
`source, notice_id, title, title_language, buyer_name, buyer_country, buyer_countries (joint procurement), performance_countries, cpv_codes, unspsc_codes, contract_type,
procedure_type, notice_type, estimated_value, currency, published_at, deadline_at, days_to_deadline, url, description, relevance_score, matched_terms, licence`

Organisation-level data only: no contact names, e-mails or phone numbers.

## Pricing
$5 per 1,000 notices delivered. Set a maximum cost per run in Apify Console; the Actor stops before exceeding it.

## Sources and licences
TED data © European Union, reused under the Commission reuse policy (source indicated, fields normalised).
UK data contains public sector information licensed under the Open Government Licence v3.0.
Canadian data contains information licensed under the Open Government Licence - Canada.
"""


def construire(travail: str, base: str = ":memory:"):
    f = AikoAutonomousFactory(workspace_dir=travail, db_path=base)
    d = f.scaffold_apify_actor(
        SLUG, "Public Tenders Monitor — EU TED + UK + Canada",
        "Find and monitor public tenders from the official EU (TED), UK (Find a Tender) and Canada (CanadaBuys) sources: keywords, CPV, country, value, open deadlines, only-new mode.",
        "Public procurement (B2B)", PRIX_1000,
        (ICI / "extractor.py").read_text(encoding="utf-8"), (ICI / "test_extractor.py").read_text(encoding="utf-8"),
        event_name="tender-notice", memory_mbytes=512, dataset_fields=CHAMPS,
        main_code=(ICI / "main.py").read_text(encoding="utf-8"),
        input_schema=json.loads((ICI / "input_schema.json").read_text(encoding="utf-8")),
        requirements="apify>=4.3,<5\nhttpx>=0.27\n", readme=README, dataset_required=["source", "notice_id"], link_field="url")
    shutil.copytree(ICI / "fixtures", d / "tests" / "fixtures", dirs_exist_ok=True)
    return f, d


if __name__ == "__main__":
    print(construire(sys.argv[1])[1])
