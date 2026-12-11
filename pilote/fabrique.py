"""
Fabrique autonome d'Aiko — micro-outils B2B vendus sur l'Apify Store (paiement à l'événement).

Base : le script d'Aman (11 déc. 2026). Peaufiné et vérifié le 11 déc. 2026 contre la documentation officielle d'Apify :
- SDK Python Apify 4.3 : on facture avec `Actor.push_data(item, charged_event_name=...)`, qui renvoie un `ChargeResult` ;
  quand `event_charge_limit_reached` est vrai, le budget de l'utilisateur est épuisé : on s'arrête.
- Le modèle « pay per event » se règle dans la console Apify (pas dans actor.json).
- Partage : le développeur touche 80 % des événements facturés, puis paie l'usage de la plateforme
  (profit = 0,8 × revenu − coûts plateforme).
- 1 unité de calcul (CU) = 1 Go de mémoire pendant 1 heure ; 0,20 $/CU sur les offres Free et Starter
  (0,16 $ Scale, 0,13 $ Business), tarifs de décembre 2026.

Corrigé par rapport à la version d'origine :
1. `db_path=":memory:"` cassait tout (chaque `sqlite3.connect` ouvrait une base vide) : une seule connexion gardée.
2. Le banc d'essai mesurait une fonction sans rapport (`lambda: "..." in sample_html`) : il mesure maintenant le VRAI
   extracteur de l'outil, et le coût compte aussi le temps de téléchargement des pages et le démarrage du conteneur
   (sur Apify on paie la mémoire tant que l'outil tourne, attente réseau comprise).
3. `self_heal` disait « re-valide immédiatement » sans le faire : il relance pytest, et revient au code d'avant si ça échoue.
4. `deploy_to_apify(dry_run=True)` marquait l'outil « DEPLOYED » sans rien envoyer : plus maintenant.
5. La part de croissance d'Aiko (30 %) n'était jamais inscrite au registre : elle l'est, et on peut la dépenser (avec contrôle).
6. Facturation : nom d'événement explicite, arrêt quand le budget de l'utilisateur est atteint, URLs dédoublonnées,
   ligne d'erreur (non facturée) pour une URL en échec.
7. Ajouts : exécution locale RÉELLE de l'outil (SDK Apify en mode test pay-per-event) pour voir les données et les
   événements facturés avant de publier ; README généré ; option `respectRobotsTxt` (désactivée par défaut).
"""
from __future__ import annotations

import sys as _sys

import importlib.util
import json
import os
import shutil
import sqlite3
import subprocess
import sys
import time
import tracemalloc
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional

_sys.path.insert(0, str(Path(__file__).resolve().parent))   # pour importer marche.py à côté
PLATFORM_SHARE = 0.80           # part développeur des événements facturés (Apify garde 20 %)
CU_PRICE_USD = 0.20             # $/CU, offres Free et Starter (déc. 2026)
STATUTS = ("BUILT", "VERIFIED", "DEGRADED", "DEPLOYED", "ARCHIVED")


def _maintenant() -> str:
    return datetime.now(timezone.utc).isoformat()


class AikoAutonomousFactory:
    def __init__(self, workspace_dir: str = "./aiko_actors", db_path: str = "./aiko_factory.db",
                 reinvest_ratio: float = 0.30, cu_price_usd: float = CU_PRICE_USD):
        if not 0.0 <= reinvest_ratio <= 1.0:
            raise ValueError("reinvest_ratio doit être entre 0 et 1")
        self.workspace = Path(workspace_dir)
        self.workspace.mkdir(parents=True, exist_ok=True)
        self.reinvest_ratio = reinvest_ratio
        self.cu_price_usd = cu_price_usd
        self.conn = sqlite3.connect(db_path, check_same_thread=False)   # une seule connexion : marche aussi avec ":memory:"
        self.conn.execute("PRAGMA foreign_keys = ON")
        self._init_db()

    # ------------------------------------------------------------------ base
    def _init_db(self) -> None:
        with self.conn:
            self.conn.executescript("""
                CREATE TABLE IF NOT EXISTS actors (
                    slug TEXT PRIMARY KEY, title TEXT NOT NULL, vertical TEXT NOT NULL,
                    status TEXT NOT NULL, event_name TEXT NOT NULL DEFAULT 'result-extracted',
                    price_per_1k_events_usd REAL NOT NULL, est_cost_per_1k_usd REAL NOT NULL DEFAULT 0,
                    net_margin_pct REAL NOT NULL DEFAULT 0, avg_latency_ms REAL DEFAULT 0, peak_ram_mb REAL DEFAULT 0,
                    heal_attempts INTEGER DEFAULT 0, updated_at TEXT NOT NULL);
                CREATE TABLE IF NOT EXISTS finance_ledger (
                    id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT NOT NULL,
                    tx_type TEXT NOT NULL CHECK (tx_type IN ('PAYOUT_NET','USER_RESERVE','AIKO_GROWTH','AIKO_REINVEST')),
                    amount_usd REAL NOT NULL, memo TEXT, created_at TEXT NOT NULL);
            """)
            cols = {r[1] for r in self.conn.execute("PRAGMA table_info(actors)")}
            if "events_json" not in cols:   # bases créées avant le 11 déc. 2026 : on ajoute la colonne sans rien perdre
                self.conn.execute("ALTER TABLE actors ADD COLUMN events_json TEXT")

    def _set_status(self, slug: str, status: str) -> None:
        assert status in STATUTS, status
        with self.conn:
            self.conn.execute("UPDATE actors SET status = ?, updated_at = ? WHERE slug = ?", (status, _maintenant(), slug))

    def actor(self, slug: str) -> Optional[Dict[str, Any]]:
        cur = self.conn.execute("SELECT * FROM actors WHERE slug = ?", (slug,))
        row = cur.fetchone()
        return dict(zip([c[0] for c in cur.description], row)) if row else None

    # ------------------------------------------------------- 1. construction
    def scaffold_apify_actor(self, slug: str, title: str, description: str, vertical: str,
                             price_per_1k_events_usd: float, extractor_logic_code: str, unit_test_code: str,
                             event_name: str = "result-extracted", memory_mbytes: int = 256,
                             dataset_fields: Optional[Dict[str, str]] = None, *,
                             main_code: Optional[str] = None, input_schema: Optional[Dict[str, Any]] = None,
                             requirements: Optional[str] = None, readme: Optional[str] = None,
                             extra_events: Optional[Dict[str, float]] = None,
                             dataset_required: Optional[List[str]] = None, link_field: str = "url",
                             output_extra: Optional[Dict[str, Any]] = None) -> Path:
        """Paquet Apify complet, compatible agents IA (MCP).
        Par défaut : extracteur HTTP léger (entrée « urls »). Avec main_code / input_schema / requirements / readme,
        la fabrique emballe un outil sur mesure. extra_events : autres événements facturés {nom: prix pour 1 000}."""
        if not slug.replace("-", "").isalnum() or slug != slug.lower():
            raise ValueError("slug : minuscules, chiffres et tirets seulement")
        if price_per_1k_events_usd <= 0:
            raise ValueError("prix invalide")
        d = self.workspace / slug
        for sous in (".actor", "src", "tests"):
            (d / sous).mkdir(parents=True, exist_ok=True)

        actor_json = {   # format officiel : la tarification pay-per-event se règle dans la console Apify
            "actorSpecification": 1, "name": slug, "title": title, "description": description,
            "version": "1.0", "buildTag": "latest", "input": "./input_schema.json", "dockerfile": "../Dockerfile",
            "readme": "../README.md", "output": "./output_schema.json", "storages": {"dataset": "./dataset_schema.json"},
            "defaultMemoryMbytes": memory_mbytes, "minMemoryMbytes": 128, "maxMemoryMbytes": 1024,
        }
        (d / ".actor" / "actor.json").write_text(json.dumps(actor_json, indent=2, ensure_ascii=False), encoding="utf-8")

        input_schema = input_schema or {
            "title": f"{title} — entrée", "type": "object", "schemaVersion": 1,
            "properties": {
                "urls": {"title": "URLs", "type": "array", "editor": "stringList", "prefill": ["https://example.com"],
                         "description": "URLs publiques à traiter (les doublons sont ignorés)."},
                "maxConcurrency": {"title": "Concurrence maximale", "type": "integer", "default": 5, "minimum": 1, "maximum": 20,
                                   "description": "Nombre de requêtes simultanées."},
                "respectRobotsTxt": {"title": "Respecter robots.txt", "type": "boolean", "default": False,
                                     "description": "Ignore les URLs interdites par le robots.txt du site."},
            },
            "required": ["urls"],
        }
        (d / ".actor" / "input_schema.json").write_text(json.dumps(input_schema, indent=2, ensure_ascii=False), encoding="utf-8")

        # Schéma des résultats : tableau lisible dans l'onglet Output, et description des champs pour les agents IA (MCP)
        champs = {link_field: "string", **(dataset_fields or {}), "error": "string"}
        jtype = {"string": ["string", "null"], "array": ["array", "null"], "integer": ["integer", "null"], "number": ["number", "null"],
                 "boolean": ["boolean", "null"], "object": ["object", "null"]}
        dataset_schema = {
            "actorSpecification": 1,
            "fields": {"type": "object", "required": dataset_required if dataset_required is not None else [link_field],
                       "properties": {k: {"type": jtype.get(t, ["string", "null"])} for k, t in champs.items()}},
            "views": {"overview": {"title": "Résultats", "transformation": {"fields": list(champs)},
                                   "display": {"component": "table", "properties": {link_field: {"label": "URL", "format": "link"}} if link_field == "url" else {}}}},
        }
        (d / ".actor" / "dataset_schema.json").write_text(json.dumps(dataset_schema, indent=2, ensure_ascii=False), encoding="utf-8")
        output_schema = {"actorOutputSchemaVersion": 1, "title": f"{title} — sortie",
                         "properties": {"results": {"type": "string", "title": "Résultats",
                                                    "template": "{{links.apiDefaultDatasetUrl}}/items?view=overview"},
                                        **(output_extra or {})}}
        (d / ".actor" / "output_schema.json").write_text(json.dumps(output_schema, indent=2, ensure_ascii=False), encoding="utf-8")

        (d / "Dockerfile").write_text(
            "FROM apify/actor-python:3.12\nCOPY requirements.txt ./\nRUN pip install --no-cache-dir -r requirements.txt\n"
            "COPY . ./\nCMD [\"python3\", \"-m\", \"src\"]\n", encoding="utf-8")
        (d / "requirements.txt").write_text(requirements or "apify>=4.3,<5\nhttpx>=0.27\n", encoding="utf-8")
        (d / "src" / "__init__.py").write_text("", encoding="utf-8")
        (d / "src" / "extractor.py").write_text(extractor_logic_code, encoding="utf-8")
        (d / "src" / "main.py").write_text(main_code if main_code is not None else _MAIN_PY.replace("__EVENT__", event_name), encoding="utf-8")
        (d / "src" / "__main__.py").write_text("import asyncio\n\nfrom .main import main\n\nasyncio.run(main())\n", encoding="utf-8")   # convention Apify : python -m src
        (d / "tests" / "__init__.py").unlink(missing_ok=True)   # un seul paquet Python (src) : sinon « apify run » ne sait pas lequel lancer
        (d / "tests" / "test_extractor.py").write_text(unit_test_code, encoding="utf-8")
        (d / "README.md").write_text(readme if readme is not None else
            f"# {title}\n\n{description}\n\n## Prix\n{price_per_1k_events_usd:.2f} $ pour 1 000 résultats "
            f"(événement « {event_name} »). Une URL en échec ne coûte rien.\n\n## Entrée\n- `urls` : liste d'URLs publiques\n"
            "- `maxConcurrency` : requêtes simultanées (1 à 20)\n- `respectRobotsTxt` : ignorer les pages interdites par robots.txt\n",
            encoding="utf-8")

        with self.conn:
            self.conn.execute("""
                INSERT INTO actors (slug, title, vertical, status, event_name, price_per_1k_events_usd, events_json, updated_at)
                VALUES (?, ?, ?, 'BUILT', ?, ?, ?, ?)
                ON CONFLICT(slug) DO UPDATE SET status='BUILT', title=excluded.title, vertical=excluded.vertical,
                  event_name=excluded.event_name, price_per_1k_events_usd=excluded.price_per_1k_events_usd,
                  events_json=excluded.events_json, updated_at=excluded.updated_at""",
                (slug, title, vertical, event_name, price_per_1k_events_usd, json.dumps(extra_events or {}), _maintenant()))
        return d

    # ------------------------------------------------ 2. qualité et marge
    def run_tests(self, slug: str, timeout: int = 60) -> subprocess.CompletedProcess:
        d = self.workspace / slug
        env = dict(os.environ, PYTHONPATH=str(d.resolve()), PYTHONIOENCODING="utf-8", PYTHONUTF8="1")   # Windows : jamais cp1252
        return subprocess.run([sys.executable, "-m", "pytest", "-q", "-p", "no:cacheprovider", "tests"], cwd=str(d), env=env,
                              capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=timeout)

    def _load_extractor(self, slug: str) -> Callable[[str, str], Dict[str, Any]]:
        path = self.workspace / slug / "src" / "extractor.py"
        spec = importlib.util.spec_from_file_location(f"aiko_extractor_{slug.replace('-', '_')}_{time.time_ns()}", path)
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        return mod.parse_html_payload

    def verify_and_audit_roi(self, slug: str, sample_url: str, sample_html: str, iterations: int = 300,
                             avg_fetch_s: float = 0.8, concurrency: int = 5, events_per_run: int = 100,
                             startup_s: float = 5.0, min_margin_pct: float = 70.0, max_parse_ms: float = 500.0,
                             bench_fn: Optional[Callable[[], Any]] = None, api_cost_per_event_usd: float = 0.0) -> Dict[str, Any]:
        """pytest, puis banc d'essai du VRAI extracteur, puis marge nette par 1 000 événements.

        Coût Apify d'un événement ≈ mémoire (Go) × durée (h) × prix du CU, avec durée = analyse + téléchargement / concurrence
        + démarrage du conteneur réparti sur les événements d'un lancement.
        """
        a = self.actor(slug)
        if not a:
            return {"verified": False, "error": "outil introuvable"}
        proc = self.run_tests(slug)
        if proc.returncode != 0:
            self._set_status(slug, "DEGRADED")
            return {"verified": False, "stage": "PYTEST", "logs": (proc.stdout + proc.stderr)[-4000:]}

        if bench_fn is None:
            parse = self._load_extractor(slug)
            bench_fn = lambda: parse(sample_url, sample_html)
        tracemalloc.start()
        t0 = time.perf_counter()
        for _ in range(iterations):
            bench_fn()
        parse_s = (time.perf_counter() - t0) / iterations
        _, peak = tracemalloc.get_traced_memory()
        tracemalloc.stop()

        mem_gb = json.loads((self.workspace / slug / ".actor" / "actor.json").read_text(encoding="utf-8"))["defaultMemoryMbytes"] / 1024
        sec_par_evt = parse_s + avg_fetch_s / max(1, concurrency) + startup_s / max(1, events_per_run)
        cout_1k = round(1000 * sec_par_evt / 3600 * mem_gb * self.cu_price_usd + 1000 * api_cost_per_event_usd, 5)
        prix_1k = a["price_per_1k_events_usd"]
        net_1k = PLATFORM_SHARE * prix_1k - cout_1k
        marge = round(net_1k / prix_1k * 100, 2)
        verified = marge >= min_margin_pct and parse_s * 1000 < max_parse_ms
        with self.conn:
            self.conn.execute("""UPDATE actors SET status=?, est_cost_per_1k_usd=?, net_margin_pct=?, avg_latency_ms=?, peak_ram_mb=?, updated_at=?
                                 WHERE slug=?""", ("VERIFIED" if verified else "DEGRADED", cout_1k, marge, round(parse_s * 1000, 3),
                                                   round(peak / 2**20, 3), _maintenant(), slug))
        return {"slug": slug, "verified": verified, "status": "VERIFIED" if verified else "DEGRADED",
                "parse_ms": round(parse_s * 1000, 3), "peak_ram_mb": round(peak / 2**20, 3), "seconds_per_event": round(sec_par_evt, 4),
                "est_cost_1k_usd": cout_1k, "net_after_apify_1k_usd": round(net_1k, 4), "net_margin_pct": marge,
                "hypotheses": {"avg_fetch_s": avg_fetch_s, "concurrency": concurrency, "events_per_run": events_per_run,
                               "startup_s": startup_s, "cu_price_usd": self.cu_price_usd, "memory_gb": mem_gb,
                               "api_cost_per_event_usd": api_cost_per_event_usd}}

    # --------------------------------------- 2 bis. essai réel en local
    def run_local(self, slug: str, urls: Optional[List[str]], max_charge_usd: Optional[float] = None, extra_input: Optional[Dict[str, Any]] = None, timeout: int = 120,
                  extra_env: Optional[Dict[str, str]] = None, keep_named_stores: bool = False) -> Dict[str, Any]:
        """Lance VRAIMENT l'outil en local (SDK Apify, mode test pay-per-event) : données produites + événements facturés."""
        d = (self.workspace / slug).resolve()
        st = d / "storage"
        if st.exists() and not keep_named_stores:
            shutil.rmtree(st)
        elif st.exists():   # garde les magasins nommés (comme sur Apify, ils survivent d'un lancement à l'autre)
            for p in (st / "datasets", st / "request_queues", st / "key_value_stores" / "default"):
                if p.exists():
                    shutil.rmtree(p)
        (st / "key_value_stores" / "default").mkdir(parents=True)
        (st / "key_value_stores" / "default" / "INPUT.json").write_text(json.dumps({**({"urls": urls, "maxConcurrency": 5} if urls is not None else {}), **(extra_input or {})}), encoding="utf-8")
        env = dict(os.environ, APIFY_LOCAL_STORAGE_DIR=str(st), CRAWLEE_STORAGE_DIR=str(st), ACTOR_TEST_PAY_PER_EVENT="true",
                   ACTOR_USE_CHARGING_LOG_DATASET="true", PYTHONPATH=str(d))
        a = self.actor(slug)   # même tarif que dans la console Apify : seul l'événement déclaré est facturé
        env["APIFY_ACTOR_PRICING_INFO"] = json.dumps({"pricingModel": "PAY_PER_EVENT", "apifyMarginPercentage": round(1 - PLATFORM_SHARE, 2), "createdAt": _maintenant(), "startedAt": _maintenant(), "pricingPerEvent": {"actorChargeEvents": {
            a["event_name"]: {"eventTitle": "Résultat livré", "eventPriceUsd": a["price_per_1k_events_usd"] / 1000},
            # sur Apify, un événement non déclaré coûte 0 ; en local le SDK le compterait 1 $ : on le déclare à 0 comme sur la plateforme
            **{n: {"eventTitle": n, "eventPriceUsd": p / 1000} for n, p in json.loads(a.get("events_json") or "{}").items()},
            "apify-default-dataset-item": {"eventTitle": "Ligne non facturée", "eventPriceUsd": 0}}}})
        env["APIFY_CHARGED_ACTOR_EVENT_COUNTS"] = json.dumps({a["event_name"]: 0, **{n: 0 for n in json.loads(a.get("events_json") or "{}")}})
        if max_charge_usd is not None:
            env["ACTOR_MAX_TOTAL_CHARGE_USD"] = str(max_charge_usd)
        env.update(extra_env or {})
        proc = subprocess.run([sys.executable, "-m", "src"], cwd=str(d), env=env, capture_output=True, text=True, timeout=timeout)

        def lire(nom: str) -> List[dict]:
            p = st / "datasets" / nom
            return [json.loads(f.read_text(encoding="utf-8")) for f in sorted(p.glob("*.json")) if f.name != "__metadata__.json"] if p.exists() else []
        return {"returncode": proc.returncode, "items": lire("default"), "charges": lire("charging-log") or lire("charging_log"),
                "log": (proc.stdout + proc.stderr)[-3000:]}

    def validate_with_cli(self, slug: str) -> Dict[str, Any]:
        """Vérifie les schémas avec l'outil officiel d'Apify (apify validate-schema)."""
        if not shutil.which("apify"):
            return {"valid": None, "error": "apify-cli absent (npm i -g apify-cli)"}
        p = subprocess.run(["apify", "validate-schema"], cwd=str(self.workspace / slug), capture_output=True, text=True, timeout=120,
                           env=dict(os.environ, APIFY_CLI_DISABLE_TELEMETRY="1"))
        return {"valid": p.returncode == 0, "log": (p.stdout + p.stderr)[-2000:]}

    # ------------------------------------------- 0. étude de marché AVANT de construire
    def study_market(self, catalogue_jsonl: str, refresh: bool = False, demande_min: int = 500) -> List[Dict[str, Any]]:
        """Télécharge (ou relit) tout l'Apify Store et renvoie les niches qui passent les critères stricts :
        ≥ demande_min utilisateurs/30 j, leader < 60 %, ≥ 3 leaders faibles sur 5 (peu d'avis ou note < 4),
        tendance ≥ moyenne du Store, leader qui n'est pas un outil officiel d'Apify."""
        import marche
        if refresh or not Path(catalogue_jsonl).exists():
            marche.telecharger_store(catalogue_jsonl)
        N = marche.niches(marche.charger(catalogue_jsonl), demande_min=demande_min)
        return [n for n in N if n["part_leader_pct"] < 60 and n["leaders_faibles_sur_5"] >= 3 and n["tendance_7j_vs_30j"] >= 1.0
                and n["leaders"] and not n["leaders"][0]["outil"].startswith("apify/")]

    # ------------------------------------------------------ 3. publication
    def deploy_to_apify(self, slug: str, dry_run: bool = True) -> Dict[str, Any]:
        """Ancienne voie manuelle (apify-cli). La voie automatique complète est pilote.py."""
        a = self.actor(slug)
        if not a or a["status"] != "VERIFIED":
            return {"deployed": False, "reason": "publication bloquée : l'outil n'est pas VERIFIED"}
        v = self.validate_with_cli(slug)
        if v["valid"] is False:
            return {"deployed": False, "reason": "schémas refusés par apify validate-schema", "log": v["log"]}
        d = self.workspace / slug
        if dry_run:   # rien n'est envoyé : le statut ne change pas
            return {"deployed": False, "mode": "DRY_RUN", "would_push": str(d), "status": a["status"]}
        if not shutil.which("apify"):
            return {"deployed": False, "mode": "LIVE", "error": "apify-cli absent (npm i -g apify-cli, puis apify login)"}
        proc = subprocess.run(["apify", "push"], cwd=str(d), capture_output=True, text=True, timeout=300)
        if proc.returncode == 0:
            self._set_status(slug, "DEPLOYED")
            return {"deployed": True, "mode": "LIVE", "logs": proc.stdout[-2000:],
                    "next": "Préférer pilote.py : il envoie par l'API, règle prix et fiche, essaie 48 h puis publie seul."}
        return {"deployed": False, "mode": "LIVE", "error": proc.stderr[-2000:]}

    # ---------------------------------------------------- 4. auto-réparation
    def self_heal(self, slug: str, llm_repair_callback: Callable[[str, str], Dict[str, str]], error_trace: str,
                  max_attempts: int = 3) -> Dict[str, Any]:
        """Le LLM propose un correctif de l'extracteur. Les tests existants sont VERROUILLÉS : le LLM ne peut pas les
        modifier ni les supprimer (sinon il pourrait les affaiblir pour « passer »). Il peut seulement AJOUTER des tests,
        dans un fichier à part. Le correctif n'est gardé que si tous les tests passent, anciens compris ; sinon retour
        exact à l'état d'avant (code et tests)."""
        a = self.actor(slug)
        if not a:
            return {"healed": False, "error": "outil introuvable"}
        if a["heal_attempts"] >= max_attempts:
            return {"healed": False, "error": f"{max_attempts} tentatives déjà faites : intervention humaine nécessaire"}
        d = self.workspace / slug
        ext = d / "src" / "extractor.py"
        tests_avant = {f: f.read_bytes() for f in (d / "tests").glob("*.py")}
        code_avant = ext.read_text(encoding="utf-8")
        patch = llm_repair_callback(code_avant, error_trace)
        if not isinstance(patch, dict) or not isinstance(patch.get("extractor_code"), str) or not patch["extractor_code"].strip():
            return {"healed": False, "error": "correctif illisible"}
        ext.write_text(patch["extractor_code"], encoding="utf-8")
        ajout = None
        if patch.get("test_code"):
            ajout = d / "tests" / f"test_ajout_reparation_{a['heal_attempts'] + 1}.py"
            ajout.write_text(patch["test_code"], encoding="utf-8")
        with self.conn:
            self.conn.execute("UPDATE actors SET heal_attempts = heal_attempts + 1, updated_at = ? WHERE slug = ?", (_maintenant(), slug))
        proc = self.run_tests(slug)
        intacts = all(f.exists() and f.read_bytes() == b for f, b in tests_avant.items())
        if proc.returncode != 0 or not intacts:
            ext.write_text(code_avant, encoding="utf-8")
            for f, b in tests_avant.items():
                f.write_bytes(b)
            if ajout and ajout.exists():
                ajout.unlink()
            self._set_status(slug, "DEGRADED")
            raison = "tests anciens modifiés" if not intacts else "tests en échec"
            return {"healed": False, "rolled_back": True, "reason": raison, "logs": (proc.stdout + proc.stderr)[-3000:]}
        self._set_status(slug, "BUILT")   # à re-vérifier (marge) avant toute publication
        return {"healed": True, "status": "BUILT", "tests_ajoutes": ajout.name if ajout else None, "next": "relancer verify_and_audit_roi"}

    # ------------------------------------------------ 5. répartition financière
    def record_payout(self, slug: str, net_usd: float) -> Dict[str, float]:
        if net_usd <= 0:
            raise ValueError("montant invalide")
        part_user = round(net_usd * (1.0 - self.reinvest_ratio), 2)
        part_aiko = round(net_usd - part_user, 2)
        now = _maintenant()
        with self.conn:
            self.conn.executemany("INSERT INTO finance_ledger (slug, tx_type, amount_usd, memo, created_at) VALUES (?, ?, ?, ?, ?)", [
                (slug, "PAYOUT_NET", net_usd, "Virement net reçu d'Apify", now),
                (slug, "USER_RESERVE", part_user, f"Part utilisateur ({round((1 - self.reinvest_ratio) * 100)} %)", now),
                (slug, "AIKO_GROWTH", part_aiko, f"Budget croissance Aiko ({round(self.reinvest_ratio * 100)} %)", now)])
        return {"user_locked_usd": part_user, "aiko_growth_pool_usd": part_aiko}

    def get_growth_budget(self) -> float:
        g = self.conn.execute("SELECT COALESCE(SUM(amount_usd),0) FROM finance_ledger WHERE tx_type='AIKO_GROWTH'").fetchone()[0]
        s = self.conn.execute("SELECT COALESCE(SUM(amount_usd),0) FROM finance_ledger WHERE tx_type='AIKO_REINVEST'").fetchone()[0]
        return round(max(0.0, g - s), 2)

    def spend_growth(self, amount_usd: float, memo: str, slug: str = "aiko") -> Dict[str, Any]:
        """Dépense du budget croissance : refusée si elle dépasse le solde (jamais sur la part utilisateur)."""
        if amount_usd <= 0:
            raise ValueError("montant invalide")
        solde = self.get_growth_budget()
        if amount_usd > solde:
            return {"ok": False, "error": f"budget insuffisant : {solde} $ disponibles"}
        with self.conn:
            self.conn.execute("INSERT INTO finance_ledger (slug, tx_type, amount_usd, memo, created_at) VALUES (?, 'AIKO_REINVEST', ?, ?, ?)",
                              (slug, amount_usd, memo, _maintenant()))
        return {"ok": True, "remaining_usd": self.get_growth_budget()}

    def user_reserve(self) -> float:
        return round(self.conn.execute("SELECT COALESCE(SUM(amount_usd),0) FROM finance_ledger WHERE tx_type='USER_RESERVE'").fetchone()[0], 2)


# Exemple livré avec la fabrique : extracteur de contacts B2B (bibliothèque standard seulement)
EXEMPLE_CHAMPS = {"title": "string", "description": "string", "organization": "string", "emails": "array", "phones": "array",
                  "socials": "array", "email_count": "integer"}

EXEMPLE_EXTRACTEUR = r'''import html as _html
import json
import re
from typing import Any, Dict, List
from urllib.parse import urlparse

EMAIL_RE = re.compile(r"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*\.[a-zA-Z]{2,24}")
TITLE_RE = re.compile(r"<title[^>]*>(.*?)</title>", re.I | re.S)
DESC_RE = re.compile(r"<meta[^>]+name=[\"']description[\"'][^>]*content=[\"']([^\"']*)", re.I)
DESC_RE2 = re.compile(r"<meta[^>]+content=[\"']([^\"']*)[\"'][^>]*name=[\"']description[\"']", re.I)
TEL_RE = re.compile(r"href=[\"']tel:([^\"']+)", re.I)
HREF_RE = re.compile(r"href=[\"']([^\"']+)", re.I)
JSONLD_RE = re.compile(r"<script[^>]+application/ld\+json[^>]*>(.*?)</script>", re.I | re.S)
SCRIPT_STYLE_RE = re.compile(r"<(script|style)[^>]*>.*?</\1>", re.I | re.S)
TAG_RE = re.compile(r"<[^>]+>")
FAUX = (".png", ".jpg", ".jpeg", ".gif", ".webp", ".svg", ".css", ".js")
FAUX_DOMAINES = ("example.com", "example.org", "domain.com", "email.com", "sentry.io", "wixpress.com")
RESEAUX = ("linkedin.com", "facebook.com", "instagram.com", "x.com", "twitter.com", "youtube.com", "tiktok.com")


def _hote(lien: str) -> str:
    try:
        return (urlparse(lien).hostname or "").lower()
    except ValueError:
        return ""


def _email_ok(e: str) -> bool:
    e = e.lower()
    return not e.endswith(FAUX) and not e.split("@")[1].endswith(FAUX_DOMAINES) and "@2x" not in e and "@3x" not in e


def _jsonld(page: str) -> List[Dict[str, Any]]:
    out: List[Dict[str, Any]] = []
    for bloc in JSONLD_RE.findall(page):
        try:
            data = json.loads(bloc.strip())
        except ValueError:
            continue
        pile = data if isinstance(data, list) else [data]
        while pile:
            x = pile.pop()
            if isinstance(x, dict):
                out.append(x)
                pile.extend(v for v in x.values() if isinstance(v, (dict, list)))
            elif isinstance(x, list):
                pile.extend(x)
    return out


def parse_html_payload(url: str, html: str) -> Dict[str, Any]:
    page = html or ""
    m = TITLE_RE.search(page)
    d = DESC_RE.search(page) or DESC_RE2.search(page)
    texte = _html.unescape(TAG_RE.sub(" ", SCRIPT_STYLE_RE.sub(" ", page)))
    liens = [_html.unescape(h) for h in HREF_RE.findall(page)]
    emails = {e.lower() for e in EMAIL_RE.findall(texte)}
    emails |= {h[7:].split("?")[0].strip().lower() for h in liens if h.lower().startswith("mailto:")}
    phones = {re.sub(r"[^\d+]", "", t) for t in TEL_RE.findall(page)}
    org = ""
    for o in _jsonld(page):
        t = o.get("@type", "")
        t = " ".join(t) if isinstance(t, list) else str(t)
        if isinstance(o.get("email"), str):
            emails.add(o["email"].replace("mailto:", "").strip().lower())
        if isinstance(o.get("telephone"), str):
            phones.add(re.sub(r"[^\d+]", "", o["telephone"]))
        if not org and isinstance(o.get("name"), str) and any(k in t for k in ("Organization", "LocalBusiness", "Corporation")):
            org = o["name"].strip()
    socials = sorted({h.split("?")[0].split("#")[0].rstrip("/") for h in liens
                      if any(_hote(h) == r or _hote(h).endswith("." + r) for r in RESEAUX)})
    emails = sorted(e for e in emails if EMAIL_RE.fullmatch(e) and _email_ok(e))
    titre = _html.unescape(re.sub(r"\s+", " ", m.group(1))).strip() if m else ""
    return {"url": url, "title": titre, "description": _html.unescape(d.group(1)).strip() if d else "",
            "organization": org, "emails": emails,
            "phones": sorted(p for p in phones if len(re.sub(r"\D", "", p)) >= 8), "socials": socials,
            "email_count": len(emails)}
'''

EXEMPLE_TESTS = r'''from src.extractor import parse_html_payload

PAGE = """<html><head><title> Acme  SA </title><meta name="description" content="Fiduciaire &agrave; Lausanne">
<script type="application/ld+json">{"@context":"https://schema.org","@type":"LocalBusiness","name":"Acme SA",
"email":"mailto:contact@acme.ch","telephone":"+41 21 555 12 34"}</script>
<style>.logo{background:url(logo@2x.png)}</style></head>
<body>info@acme.ch et INFO@acme.ch <img src="icon@2x.png"> test@example.com
<a href="mailto:rh@acme.ch?subject=CV">RH</a> <a href="tel:+41 21 555 00 00">Tel</a>
<a href="https://www.linkedin.com/company/acme/">in</a> vente&#64;acme.ch</body></html>"""


def test_contacts_complets():
    r = parse_html_payload("https://acme.ch", PAGE)
    assert r["title"] == "Acme SA" and r["description"] == "Fiduciaire à Lausanne" and r["organization"] == "Acme SA"
    assert r["emails"] == ["contact@acme.ch", "info@acme.ch", "rh@acme.ch", "vente@acme.ch"]
    assert r["phones"] == ["+41215550000", "+41215551234"]
    assert r["socials"] == ["https://www.linkedin.com/company/acme"]
    assert r["email_count"] == 4


def test_page_vide_ou_json_ld_casse():
    r = parse_html_payload("https://vide.ch", "")
    assert r["title"] == "" and r["emails"] == [] and r["phones"] == []
    r = parse_html_payload("https://x.ch", '<script type="application/ld+json">{casse</script>')
    assert r["organization"] == "" and r["emails"] == []
'''


# Point d'entrée de l'outil sur Apify (SDK Python 4.3, pay-per-event)
_MAIN_PY = '''import asyncio
from urllib.parse import urlparse
from urllib.robotparser import RobotFileParser

import httpx
from apify import Actor

from .extractor import parse_html_payload

EVENT = "__EVENT__"
UA = "AikoDataBot/1.0"


async def autorise_par_robots(client, url, cache):
    base = "{0.scheme}://{0.netloc}".format(urlparse(url))
    if base not in cache:
        rp = RobotFileParser()
        try:
            r = await client.get(base + "/robots.txt", headers={"User-Agent": UA})
            rp.parse(r.text.splitlines() if r.status_code == 200 else [])
        except Exception:
            rp.parse([])
        cache[base] = rp
    return cache[base].can_fetch(UA, url)


async def main() -> None:
    async with Actor:
        actor_input = await Actor.get_input() or {}
        urls = list(dict.fromkeys(u.strip() for u in actor_input.get("urls", []) if isinstance(u, str) and u.strip().startswith(("http://", "https://"))))
        if not urls:
            await Actor.fail(status_message="Aucune URL valide dans l'entrée « urls ».")
            return
        concurrency = max(1, min(int(actor_input.get("maxConcurrency", 5)), 20))
        robots = bool(actor_input.get("respectRobotsTxt", False))
        sem, robots_cache, stop, verrou = asyncio.Semaphore(concurrency), {}, asyncio.Event(), asyncio.Lock()

        async with httpx.AsyncClient(timeout=12.0, follow_redirects=True, headers={"User-Agent": UA}) as client:
            async def traiter(url: str) -> None:
                if stop.is_set():
                    return
                async with sem:
                    if stop.is_set():
                        return
                    try:
                        if robots and not await autorise_par_robots(client, url, robots_cache):
                            await Actor.push_data({"url": url, "error": "interdit par robots.txt"})   # non facturé
                            return
                        resp = await client.get(url)
                        resp.raise_for_status()
                        item = parse_html_payload(url, resp.text)
                        async with verrou:   # un envoi à la fois : jamais de résultat au-delà du budget de l'utilisateur
                            if stop.is_set():
                                return
                            res = await Actor.push_data(item, charged_event_name=EVENT)   # 1 résultat livré = 1 événement facturé
                            if res.event_charge_limit_reached:
                                Actor.log.info("Budget de l'utilisateur atteint : arrêt.")
                                stop.set()
                    except Exception as err:
                        Actor.log.warning(f"Échec sur {url} : {err}")
                        await Actor.push_data({"url": url, "error": str(err)[:300]})   # non facturé

            await asyncio.gather(*(traiter(u) for u in urls))


if __name__ == "__main__":
    asyncio.run(main())
'''


if __name__ == "__main__":
    import http.server
    import tempfile
    import threading

    factory = AikoAutonomousFactory(workspace_dir=tempfile.mkdtemp(prefix="aiko_actors_"), db_path=":memory:")
    EXTRACTEUR, TESTS = EXEMPLE_EXTRACTEUR, EXEMPLE_TESTS
    slug = "b2b-contact-metadata-extractor"
    print("[1]", factory.scaffold_apify_actor(slug, "B2B Contact & Metadata Extractor (Fast HTTP)",
                                              "Extrait titre, description, e-mails, téléphones, réseaux sociaux et données JSON-LD publiés sur une liste d'URLs.",
                                              "B2B Lead Enrichment", 2.00, EXTRACTEUR, TESTS, dataset_fields=EXEMPLE_CHAMPS))
    print("[2]", json.dumps(factory.verify_and_audit_roi(slug, "https://t.ch", "<html><head><title>T</title></head><body>sales@entreprise.ch</body></html>"), indent=2, ensure_ascii=False))
    print("[3]", factory.deploy_to_apify(slug, dry_run=True))
    print("[4]", factory.record_payout(slug, 250.0), "croissance :", factory.get_growth_budget(), "$, réserve :", factory.user_reserve(), "$")
