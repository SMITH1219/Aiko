from src.extractor import (analyser, concurrent_depuis_texte, entite, lire_openai, lire_perplexity, masquer, normaliser, resume)

# Formes de réponse tirées de la documentation officielle (11 déc. 2026)
OPENAI = {
    "id": "resp_1", "object": "response", "status": "completed", "model": "gpt-6.2-sol",
    "output": [
        {"type": "web_search_call", "id": "ws_1", "status": "completed", "action": {"type": "search", "query": "best note apps"}},
        {"type": "message", "id": "msg_1", "role": "assistant", "content": [{
            "type": "output_text",
            "text": "Top picks: Obsidian is great for solo work. Notion is the best for teams. Some prefer notion's wiki over Evernote.",
            "annotations": [
                {"type": "url_citation", "start_index": 0, "end_index": 10, "url": "https://www.notion.com/product", "title": "Notion"},
                {"type": "url_citation", "start_index": 11, "end_index": 20, "url": "https://zapier.com/blog/best-note-taking-apps/", "title": "Zapier"},
                {"type": "url_citation", "start_index": 21, "end_index": 30, "url": "https://www.notion.com/product#teams", "title": "Notion"},
            ]}]},
    ],
}
PERPLEXITY = {
    "id": "a_1", "object": "response", "status": "completed", "model": "perplexity/sonar",
    "output": [
        {"type": "search_results", "queries": ["note taking app teams"], "results": [
            {"id": 1, "url": "https://obsidian.md/", "title": "Obsidian", "snippet": "", "date": "2026-11-02", "last_updated": "2026-11-02", "source": "web"},
            {"id": 2, "url": "https://blog.evernote.com/x", "title": "Evernote blog", "snippet": "", "date": None, "last_updated": None, "source": "web"}]},
        {"type": "message", "role": "assistant", "content": [{"type": "output_text", "text": "Evernote and Obsidian [web:1] are popular.", "annotations": [], "logprobs": []}]},
    ],
    "usage": {"input_tokens": 10, "output_tokens": 20},
}
ENT = [entite("Notion", ["Notion AI"], ["notion.com"], est_marque=True),
       concurrent_depuis_texte("Obsidian | obsidian.md"), concurrent_depuis_texte("Evernote | evernote.com")]


def test_lecture_openai():
    texte, cites, meta = lire_openai(OPENAI)
    assert texte.startswith("Top picks") and meta["status"] == "completed" and meta["web_searches"] == 1
    assert [c["url"] for c in cites] == ["https://www.notion.com/product", "https://zapier.com/blog/best-note-taking-apps/"]   # doublon retiré


def test_lecture_perplexity():
    texte, cites, meta = lire_perplexity(PERPLEXITY)
    assert texte == "Evernote and Obsidian [web:1] are popular." and meta["web_searches"] == 1
    assert [c["url"] for c in cites] == ["https://obsidian.md/", "https://blog.evernote.com/x"]


def test_analyse_marque_citee_position_et_sources():
    texte, cites, _ = lire_openai(OPENAI)
    r = analyser(texte, cites, ENT)
    assert r["brand_mentioned"] and r["brand_mention_count"] == 2   # « Notion » et « notion's »
    assert r["brands_in_order"] == ["Obsidian", "Notion", "Evernote"] and r["brand_position"] == 2
    assert r["competitors_mentioned"] == ["Obsidian", "Evernote"]
    assert r["brand_domain_cited"] and r["cited_domains"] == ["notion.com", "zapier.com"]


def test_analyse_marque_absente_et_sous_domaine_concurrent():
    texte, cites, _ = lire_perplexity(PERPLEXITY)
    r = analyser(texte, cites, ENT)
    assert not r["brand_mentioned"] and r["brand_position"] is None and r["brand_mention_count"] == 0
    assert r["competitor_domains_cited"] == ["Obsidian", "Evernote"]   # blog.evernote.com compte pour evernote.com


def test_pas_de_faux_positif_dans_un_mot():
    r = analyser("Notional value and notionally speaking", [], ENT)
    assert not r["brand_mentioned"]


def test_accents_tirets_et_alias():
    ent = [entite("Café Lumière", [], [], est_marque=True)]
    assert analyser("j'aime le cafe-lumiere de Genève", [], ent)["brand_mentioned"]
    assert normaliser("Ça’s") == "ca's"


def test_concurrent_mal_forme():
    assert concurrent_depuis_texte("  |  ") is None
    c = concurrent_depuis_texte("Acme Corp | ACME | acme.com | https://www.acme.ch/fr")
    assert c["name"] == "Acme Corp" and c["domains"] == ["acme.com", "acme.ch"]


def test_reponses_vides_ou_bizarres():
    assert lire_openai({})[0] == "" and lire_perplexity({"output": [{"type": "message", "content": None}]})[0] == ""
    assert lire_openai({"output": [{"type": "message", "content": [{"type": "output_text", "text": None, "annotations": None}]}]})[0] == ""


def test_synthese():
    t1, c1, _ = lire_openai(OPENAI)
    t2, c2, _ = lire_perplexity(PERPLEXITY)
    lignes = [{"engine": "openai", **analyser(t1, c1, ENT)}, {"engine": "perplexity", **analyser(t2, c2, ENT)},
              {"engine": "openai", "error": "x"}]
    s = resume(lignes, "Notion")
    assert s["engines"]["openai"]["brand_mention_rate_pct"] == 100.0 and s["engines"]["openai"]["brand_avg_position"] == 2.0
    assert s["engines"]["perplexity"]["brand_mention_rate_pct"] == 0.0 and s["engines"]["openai"]["answers"] == 1


def test_cles_masquees():
    assert "sk-" not in masquer("Incorrect API key provided: sk-proj-abcdefghijklmnop") and "pplx-" not in masquer("pplx-1234567890abcdef")


def test_cout_api():
    from src.extractor import cout_api
    t = {"openai_web_search_call": 0.01, "openai_models": {"gpt-6-luna": [0.10, 0.50]}, "openai_unknown_model": [10.0, 50.0], "perplexity_fallback_answer": 0.02}
    rep = {"output": [{"type": "web_search_call"}, {"type": "message"}], "usage": {"input_tokens": 10000, "output_tokens": 1000}}
    assert abs(cout_api("openai", "gpt-6-luna", rep, t) - (0.001 + 0.0005 + 0.01)) < 1e-12
    assert abs(cout_api("openai", "inconnu", rep, t) - (0.1 + 0.05 + 0.01)) < 1e-12   # modèle inconnu : prix prudent
    assert abs(cout_api("perplexity", "fast", {"usage": {"cost": {"total_cost": 0.003, "input_cost": 0.001, "output_cost": 0.001, "tool_calls_cost": 0.0025}}}, t) - 0.0045) < 1e-12
    assert cout_api("perplexity", "fast", {}, t) == 0.02 and cout_api("openai", "gpt-6-luna", {"usage": {"input_tokens": "x"}}, t) == 0.0
