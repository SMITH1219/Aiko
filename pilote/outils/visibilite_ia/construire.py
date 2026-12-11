"""Construit l'outil « AI Visibility Tracker » avec la fabrique d'Aiko (rien n'est publié ici).

Usage : python3 construire.py <dossier_de_travail> [<base_sqlite>]
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

ICI = Path(__file__).resolve().parent
sys.path.insert(0, str(ICI.parent.parent))   # serveur/ : fabrique.py et marche.py
from fabrique import AikoAutonomousFactory  # noqa: E402

SLUG = "ai-visibility-tracker"
PRIX_1000 = {"openai-answer": 50.0, "openai-premium-answer": 90.0, "perplexity-answer": 25.0, "own-key-answer": 5.0}   # $ pour 1 000 réponses
CHAMPS = {"engine": "string", "model": "string", "run_index": "integer", "key_source": "string", "answer": "string",
          "truncated": "boolean", "brand_mentioned": "boolean", "brand_mention_count": "integer", "brand_position": "integer",
          "brands_in_order": "array", "competitors_mentioned": "array", "brand_domain_cited": "boolean",
          "competitor_domains_cited": "array", "cited_domains": "array", "citations": "array", "charged_event": "string",
          "answered_at": "string"}

README = """# AI Visibility Tracker — ChatGPT-style (OpenAI) & Perplexity brand monitoring

Find out whether AI assistants recommend **your brand** — and which competitors they recommend instead.

For each question your customers ask (for example *"best CRM for small agencies"*), this Actor asks the
**official OpenAI API (with live web search)** and the **official Perplexity Agent API (with live web search)**, then reports:

- whether your brand is mentioned, how many times, and at which position versus competitors;
- which competitors are mentioned;
- which sources (URLs and domains) the AI cited, and whether your own website is one of them;
- a summary per engine (mention rate, average position, share of voice, top cited domains) in the `SUMMARY` record.

## Why official APIs
No browser automation of chat apps: runs are stable and do not break when a chat UI changes.
Note: answers come from the API models with web search, which can differ from the consumer ChatGPT app.

## Pricing (pay per answer, failed answers are free)
| Event | Price |
|---|---|
| OpenAI answer, standard model `gpt-6-luna` (our API key) | $0.05 |
| OpenAI answer, premium model `gpt-6.2-sol` (our API key) | $0.09 |
| Perplexity answer (our API key) | $0.025 |
| Answer with your own API key (you pay the provider directly) | $0.005 |

Set a maximum cost per run in Apify Console; the Actor stops before exceeding it.

## Input
- `brand`, `brandAliases`, `brandDomains`
- `competitors` — one per line: `Name | alias | domain.com`
- `prompts` — the questions to ask
- `engines` — `openai`, `perplexity`
- `repetitions` — ask each question 1–5 times (AI answers vary)
- `country` — optional 2-letter code to localize OpenAI web search
- `maxAnswers`, `maxConcurrency`
- `openaiModel`, `perplexityModel` — with our keys: OpenAI `gpt-6-luna` (default) or `gpt-6.2-sol` (premium), Perplexity preset `fast` (successor of Sonar)
- `openaiApiKey`, `perplexityApiKey` — optional, stored encrypted by Apify

## Output (one row per answer)
`prompt, engine, model, run_index, answer, brand_mentioned, brand_mention_count, brand_position, brands_in_order,
competitors_mentioned, brand_domain_cited, competitor_domains_cited, cited_domains, citations, truncated, charged_event`

If you display these answers to your own users, show the cited sources as visible, clickable links
(required by OpenAI for web search results).

## For the developer (not shown to users)
Secret environment variables: `OPENAI_API_KEY`, `PERPLEXITY_API_KEY`. Optional: `AIKO_DAILY_PLATFORM_ANSWER_CAP`
(default 2000 answers/day with our keys), `AIKO_MAX_OUTPUT_TOKENS` (default 1500), `AIKO_MAX_COST_RATIO` (default 0.6:
if the real API cost of the day exceeds 60 % of what we earn, our keys pause until the next day).
Without configured event prices, the Actor refuses to use our keys. Use prepaid API credits with auto-reload OFF:
the provider then refuses calls when the balance is empty, which is the hard spending limit.
"""


def construire(travail: str, base: str = ":memory:") -> tuple:
    f = AikoAutonomousFactory(workspace_dir=travail, db_path=base)
    d = f.scaffold_apify_actor(
        SLUG, "AI Visibility Tracker (OpenAI & Perplexity)",
        "Check if ChatGPT-style AI (OpenAI API) and Perplexity mention your brand, at which position, against which competitors, with which sources.",
        "AI search visibility (GEO)", PRIX_1000["openai-answer"],
        (ICI / "extractor.py").read_text(encoding="utf-8"), (ICI / "test_extractor.py").read_text(encoding="utf-8"),
        event_name="openai-answer", memory_mbytes=256, dataset_fields=CHAMPS,
        main_code=(ICI / "main.py").read_text(encoding="utf-8"),
        input_schema=json.loads((ICI / "input_schema.json").read_text(encoding="utf-8")),
        requirements="apify>=4.3,<5\nhttpx>=0.27\n", readme=README,
        extra_events={k: v for k, v in PRIX_1000.items() if k != "openai-answer"},
        dataset_required=["prompt", "engine"], link_field="prompt",
        output_extra={"summary": {"type": "string", "title": "Summary per engine",
                                  "template": "{{links.apiDefaultKeyValueStoreUrl}}/records/SUMMARY"}})
    return f, d


if __name__ == "__main__":
    f, d = construire(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else ":memory:")
    print(d)
