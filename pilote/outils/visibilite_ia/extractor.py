"""Logique pure (sans réseau) de l'outil « AI Visibility Tracker » : lecture des réponses des API officielles
(OpenAI Responses + outil web_search, Perplexity Agent API + outil web_search) et détection des marques citées.

Formats suivis (vérifiés dans la documentation officielle le 11 déc. 2026) :
- OpenAI : `output` contient un élément `web_search_call` puis un élément `message` dont le contenu `output_text`
  porte le texte et des annotations `url_citation` (url, title, start_index, end_index).
- Perplexity Agent API : `output` contient des éléments `search_results` (queries, results[{id,url,title,snippet,date}])
  et un élément `message` avec un contenu `output_text`. Les sources font foi dans `search_results`.
"""
from __future__ import annotations

import re
import unicodedata
from typing import Any, Dict, List, Optional, Tuple
from urllib.parse import urlparse


# ------------------------------------------------------------------ texte
def normaliser(texte: str) -> str:
    """Minuscules, sans accents, apostrophes typographiques unifiées : « Café » et « cafe » se retrouvent."""
    t = unicodedata.normalize("NFKD", texte or "")
    t = "".join(c for c in t if not unicodedata.combining(c))
    return t.replace("’", "'").replace("‘", "'").lower()


def domaine(url: str) -> str:
    try:
        h = (urlparse(url).hostname or "").lower()
    except ValueError:
        return ""
    return h[4:] if h.startswith("www.") else h


def _domaine_propre(d: str) -> str:
    d = (d or "").strip().lower()
    if "://" in d:
        d = domaine(d)
    d = d.split("/")[0]
    return d[4:] if d.startswith("www.") else d


# ------------------------------------------------------------------ entités (marque + concurrents)
def entite(nom: str, alias: Optional[List[str]] = None, domaines: Optional[List[str]] = None, est_marque: bool = False) -> Dict[str, Any]:
    noms = [n for n in dict.fromkeys([nom, *(alias or [])]) if n and n.strip()]
    return {"name": nom.strip(), "patterns": [_motif(n) for n in noms], "domains": [d for d in (_domaine_propre(x) for x in (domaines or [])) if d],
            "is_brand": est_marque}


def _motif(nom: str) -> "re.Pattern[str]":
    n = re.escape(normaliser(nom.strip()))
    n = n.replace(r"\ ", r"[\s\-]+")   # « Acme Corp » trouve aussi « Acme-Corp »
    return re.compile(r"(?<![a-z0-9])" + n + r"(?![a-z0-9])")


def concurrent_depuis_texte(ligne: str) -> Optional[Dict[str, Any]]:
    """« Nom | alias | domaine.ch » → entité. Un morceau qui contient un point sans espace est pris pour un domaine."""
    morceaux = [m.strip() for m in (ligne or "").split("|") if m.strip()]
    if not morceaux:
        return None
    nom, reste = morceaux[0], morceaux[1:]
    doms = [m for m in reste if "." in m and " " not in m]
    alias = [m for m in reste if m not in doms]
    return entite(nom, alias, doms)


# ------------------------------------------------------------------ lecture des réponses des API
def lire_openai(rep: Dict[str, Any]) -> Tuple[str, List[Dict[str, str]], Dict[str, Any]]:
    textes: List[str] = []
    citations: List[Dict[str, str]] = []
    recherches = 0
    for item in rep.get("output") or []:
        t = item.get("type")
        if t == "web_search_call":
            recherches += 1
            for s in ((item.get("action") or {}).get("sources") or []):
                if isinstance(s, dict) and s.get("url"):
                    citations.append({"url": s["url"], "title": s.get("title") or ""})
        elif t == "message":
            for c in item.get("content") or []:
                if c.get("type") == "output_text":
                    textes.append(c.get("text") or "")
                    for a in c.get("annotations") or []:
                        if a.get("type") == "url_citation" and a.get("url"):
                            citations.append({"url": a["url"], "title": a.get("title") or ""})
    meta = {"status": rep.get("status"), "model": rep.get("model"), "web_searches": recherches,
            "incomplete_reason": (rep.get("incomplete_details") or {}).get("reason")}
    return "\n".join(textes).strip(), _dedoublonner(citations), meta


def lire_perplexity(rep: Dict[str, Any]) -> Tuple[str, List[Dict[str, str]], Dict[str, Any]]:
    textes: List[str] = []
    citations: List[Dict[str, str]] = []
    recherches = 0
    for item in rep.get("output") or []:
        t = item.get("type")
        if t == "search_results":
            recherches += 1
            for r in item.get("results") or []:
                if isinstance(r, dict) and r.get("url"):
                    citations.append({"url": r["url"], "title": r.get("title") or ""})
        elif t == "message":
            for c in item.get("content") or []:
                if c.get("type") == "output_text":
                    textes.append(c.get("text") or "")
                    for a in c.get("annotations") or []:
                        if a.get("url"):
                            citations.append({"url": a["url"], "title": a.get("title") or ""})
    meta = {"status": rep.get("status"), "model": rep.get("model"), "web_searches": recherches,
            "incomplete_reason": (rep.get("incomplete_details") or {}).get("reason") if isinstance(rep.get("incomplete_details"), dict) else None}
    return "\n".join(textes).strip(), _dedoublonner(citations), meta


def _dedoublonner(citations: List[Dict[str, str]]) -> List[Dict[str, str]]:
    vus, out = set(), []
    for c in citations:
        cle = c["url"].split("#")[0].rstrip("/")
        if cle not in vus:
            vus.add(cle)
            out.append({"url": c["url"], "title": c.get("title", "")})
    return out


# ------------------------------------------------------------------ analyse d'une réponse
def analyser(texte: str, citations: List[Dict[str, str]], entites: List[Dict[str, Any]]) -> Dict[str, Any]:
    norm = normaliser(texte)
    doms_cites = list(dict.fromkeys(d for d in (domaine(c["url"]) for c in citations) if d))
    premieres: List[Tuple[int, str]] = []
    compte: Dict[str, int] = {}
    for e in entites:
        positions = sorted({m.start() for p in e["patterns"] for m in p.finditer(norm)})
        compte[e["name"]] = len(positions)
        if positions:
            premieres.append((positions[0], e["name"]))
    ordre = [n for _, n in sorted(premieres)]
    marque = next((e for e in entites if e["is_brand"]), None)

    def cite(e: Dict[str, Any]) -> bool:
        return any(d == x or d.endswith("." + x) for d in doms_cites for x in e["domains"])

    res = {
        "brand_mentioned": bool(marque and compte.get(marque["name"])),
        "brand_mention_count": compte.get(marque["name"], 0) if marque else 0,
        "brand_position": (ordre.index(marque["name"]) + 1) if marque and marque["name"] in ordre else None,
        "brands_in_order": ordre,
        "competitors_mentioned": [n for n in ordre if not marque or n != marque["name"]],
        "brand_domain_cited": bool(marque and cite(marque)),
        "competitor_domains_cited": [e["name"] for e in entites if not e["is_brand"] and cite(e)],
        "cited_domains": doms_cites,
    }
    return res


def resume(lignes: List[Dict[str, Any]], marque: str) -> Dict[str, Any]:
    """Synthèse par moteur : taux de citation de la marque, position moyenne, part de voix, domaines les plus cités."""
    par_moteur: Dict[str, Dict[str, Any]] = {}
    for l in lignes:
        if l.get("error"):
            continue
        m = par_moteur.setdefault(l["engine"], {"answers": 0, "brand_mentions": 0, "positions": [], "voix": {}, "domaines": {}})
        m["answers"] += 1
        if l.get("brand_mentioned"):
            m["brand_mentions"] += 1
        if l.get("brand_position"):
            m["positions"].append(l["brand_position"])
        for n in l.get("brands_in_order") or []:
            m["voix"][n] = m["voix"].get(n, 0) + 1
        for d in l.get("cited_domains") or []:
            m["domaines"][d] = m["domaines"].get(d, 0) + 1
    out = {"brand": marque, "engines": {}}
    for nom, m in par_moteur.items():
        total_voix = sum(m["voix"].values()) or 1
        out["engines"][nom] = {
            "answers": m["answers"],
            "brand_mention_rate_pct": round(m["brand_mentions"] / m["answers"] * 100, 1) if m["answers"] else 0.0,
            "brand_avg_position": round(sum(m["positions"]) / len(m["positions"]), 2) if m["positions"] else None,
            "share_of_voice_pct": {k: round(v / total_voix * 100, 1) for k, v in sorted(m["voix"].items(), key=lambda x: -x[1])},
            "top_cited_domains": [d for d, _ in sorted(m["domaines"].items(), key=lambda x: -x[1])[:10]],
        }
    return out


SECRET_RE = re.compile(r"(sk-[A-Za-z0-9_\-]{8,}|pplx-[A-Za-z0-9_\-]{8,}|Bearer\s+\S+)")


def masquer(texte: str) -> str:
    """Retire toute clé d'API d'un message d'erreur avant de l'écrire dans les journaux ou les résultats."""
    return SECRET_RE.sub("***", texte or "")


def cout_api(moteur: str, modele: str, rep: Dict[str, Any], table: Dict[str, Any]) -> float:
    """Coût réel estimé d'un appel, en $, à partir de l'usage renvoyé par le fournisseur (prudent : arrondi vers le haut)."""
    usage = rep.get("usage") or {}
    if moteur == "perplexity":
        c = usage.get("cost") or {}
        try:
            total = float(c.get("total_cost") or 0)
            somme = sum(float(c.get(k) or 0) for k in ("input_cost", "output_cost", "tool_calls_cost", "cache_read_cost"))
            v = max(total, somme)
        except (TypeError, ValueError):
            v = 0.0
        return v if v > 0 else float(table.get("perplexity_fallback_answer", 0.02))
    prix_in, prix_out = (table.get("openai_models") or {}).get(modele) or table.get("openai_unknown_model", [10.0, 50.0])
    try:
        t_in, t_out = float(usage.get("input_tokens") or 0), float(usage.get("output_tokens") or 0)
    except (TypeError, ValueError):
        t_in, t_out = 0.0, 0.0
    recherches = sum(1 for i in rep.get("output") or [] if i.get("type") == "web_search_call")
    return t_in / 1e6 * prix_in + t_out / 1e6 * prix_out + recherches * float(table.get("openai_web_search_call", 0.01))
