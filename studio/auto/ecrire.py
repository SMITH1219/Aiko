# -*- coding: utf-8 -*-
"""Écriture automatique d'un sujet par le cerveau d'Aiko : le texte (une phrase par ligne) puis le plan d'images.
Le cerveau ne reçoit que la fiche de faits sourcés et n'a le droit d'utiliser qu'eux. Chaque sortie est contrôlée par du
code ; en cas d'échec, l'erreur lui est renvoyée et il recommence (3 essais). Rien n'est accepté sans contrôle.
Usage : python3 ecrire.py <numéro du sujet dans faits.json> <dossier de sortie>   (AIKO_LLM_KEY/URL/MODEL si définis, sinon moteur gratuit)"""
import json, os, re, sys, urllib.request, urllib.error
ICI = os.path.dirname(os.path.abspath(__file__)); TAB = os.path.join(ICI, "..", "video-01", "tableau"); sys.path.insert(0, TAB)
import icones as IC
DESSINS = sorted(set(IC.ICONES) - {"svg", "fleche", "doodle", "bonhomme", "oeuf", "voiture", "casque", "colline", "croix"} | {"policier", "homme", "inconnus", "ovni", "ovni_feu", "taxi", "voiture_police", "non", "question"})
SCENES = sorted(IC.SCENES)
def cerveau():
    """Essaie dans l'ordre : GitHub Models (gratuit, jeton intégré du flux), la clé AIKO_LLM_KEY si elle existe, puis le moteur gratuit sans clé."""
    import time
    cle = os.environ.get("AIKO_LLM_KEY", "").strip(); url = os.environ.get("AIKO_LLM_URL", "").rstrip("/"); modele = os.environ.get("AIKO_LLM_MODEL", "").strip()
    jeton = os.environ.get("GITHUB_TOKEN", "").strip(); essais = []
    if jeton:
        ids = []
        try:   # catalogue des modèles réellement offerts aujourd'hui
            rq = urllib.request.Request("https://models.github.ai/catalog/models", headers={"Authorization": f"Bearer {jeton}", "Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "aiko-studio"})
            ids = [x.get("id") for x in json.loads(urllib.request.urlopen(rq, timeout=60).read().decode())]
            print("catalogue GitHub Models :", len(ids), "modèles ;", ", ".join(i for i in ids if i)[:900])
        except Exception as e: print("catalogue GitHub Models illisible :", type(e).__name__, str(e)[:200])
        voulus = [i for pref in ("gpt-4.1", "gpt-4o", "gpt-5", "mistral-large", "llama") for i in ids if i and pref in i.lower() and "mini" not in i.lower() and "nano" not in i.lower()][:3] or ["openai/gpt-4o", "openai/gpt-4o-mini"]
        essais += [("https://models.github.ai/inference", m, jeton) for m in voulus]
    if cle: essais += [(url or "https://openrouter.ai/api/v1", modele or "mistralai/mistral-small-3.2-24b-instruct", cle)]
    essais += [("https://api.llm7.io/v1", "gpt-oss:20b", "")]
    def demander(messages):
        errs = []
        for tour in range(2):
            for u, m, c in essais:
                try:
                    h = {"Content-Type": "application/json", "Accept": "application/vnd.github+json" if "github" in u else "application/json", "User-Agent": "aiko-studio"}
                    if "github" in u: h["X-GitHub-Api-Version"] = "2022-11-28"; h.update({"Authorization": f"Bearer {c}"} if c else {})
                    corps = json.dumps({"model": m, "messages": messages, "temperature": 0.3, "max_tokens": 3000, "stream": False}).encode()
                    with urllib.request.urlopen(urllib.request.Request(f"{u}/chat/completions", corps, h), timeout=180) as r:
                        brut = r.read().decode("utf-8", "replace")
                    try: t = (json.loads(brut)["choices"][0]["message"].get("content") or "").strip()
                    except Exception: errs.append(f"{m}: réponse illisible {brut[:200]!r}"); continue
                    if t: return t, m
                    errs.append(f"{m}: réponse vide")
                except urllib.error.HTTPError as e: errs.append(f"{m}: HTTP {e.code} {e.read()[:160].decode('utf-8', 'replace')}")
                except Exception as e: errs.append(f"{m}: {type(e).__name__} {str(e)[:100]}")
            time.sleep(20)
        raise RuntimeError("aucun cerveau disponible | " + " | ".join(errs))
    return demander
INTERDIT = re.compile(r"welcome back|hey guys|subscribe|in today'?s video|scientists (are )?baffled|defies explanation|shouldn'?t be possible", re.I)
def lignes(t): return [l.strip(" -•\t") for l in re.sub(r"^```\w*|```$", "", t.strip(), flags=re.M).split("\n") if l.strip(" -•\t")]
def controle_texte(L, faits):
    e = []; mots = sum(len(l.split()) for l in L); ref = " ".join(faits).lower()
    if not 14 <= len(L) <= 24: e.append(f"{len(L)} lines: write between 14 and 24 lines")
    if not 175 <= mots <= 235: e.append(f"{mots} words: write between 180 and 230 words in total")
    if INTERDIT.search(" ".join(L)): e.append("remove greetings, calls to subscribe and sensational stock phrases")
    for n in sorted(set(re.findall(r"\d[\d,.:]*\d|\d", " ".join(L)))):
        if n.strip(".,:").replace(",", "") not in ref.replace(",", "").replace("\u202f", "").replace(" ", ""): e.append(f'the number "{n}" is not in the fact sheet: remove it or use the exact figure from the facts')
    noms = set(re.findall(r"(?<![.!?]\s)(?<!^)\b[A-Z][a-z]{3,}\b", "\n".join(L), flags=re.M)) - {"Force", "Then", "They", "That", "This", "Skeptics", "According", "American", "Unknown", "Unexplained", "Lieutenant", "Major", "Captain", "Colonel", "Commander", "Sergeant", "Then", "Skeptic", "Minutes", "Later", "Half", "About", "Another", "After", "Before"}
    for nm in sorted(noms):
        if nm.lower() not in ref: e.append(f'the name "{nm}" is not in the fact sheet: remove it')
    if not re.search(r"skeptic|explanation|explain|argued|according", " ".join(L), re.I): e.append("give the skeptical explanation and say who says what")
    return e
def controle_plan(P, L):
    e = []
    if len(P) != len(L): return [f"{len(P)} plan lines for {len(L)} sentences: write exactly one plan line per sentence, in order"]
    for i, l in enumerate(P, 1):
        us = [u.strip() for u in l.lstrip("#").split(";") if u.strip()]
        if not 1 <= len(us) <= 3: e.append(f"line {i}: use 1 to 3 units")
        for u in us:
            u = u.lstrip(">").strip(); typ, _, arg = u.partition(":"); typ, arg = typ.strip(), arg.strip()
            if typ == "S":
                if arg.partition(":")[0].strip() not in SCENES: e.append(f'line {i}: unknown scene "{arg.partition(":")[0]}"')
            elif typ == "M":
                if arg not in ("choc", "pense", "hausse"): e.append(f"line {i}: M must be choc, pense or hausse")
            elif typ in ("T", "X"):
                if not arg or len(arg) > (12 if typ == "T" else 26): e.append(f"line {i}: {typ} text missing or too long")
            elif typ not in DESSINS: e.append(f'line {i}: unknown drawing "{typ}"')
            elif len(arg) > 26: e.append(f"line {i}: label longer than 26 characters")
    return e[:12]
def main(num, sortie):
    F = json.load(open(os.path.join(TAB, "faits.json"), encoding="utf-8")); faits = [f["fait"] for f in F if f["sujet"] == num]
    fiche = os.path.join(ICI, "fiches", f"{num}.json")
    if os.path.exists(fiche): faits = json.load(open(fiche, encoding="utf-8"))   # fiche en anglais : le contrôle des noms et des chiffres est alors exact
    assert faits, "aucun fait pour ce sujet"; dem = cerveau(); journal = []
    regles = ("You write one segment of a YouTube list video about real, documented cases. Use ONLY the facts in the fact sheet (it is in French; write in English). "
              "Never add a detail, number or name that is not in the facts. Rules: 180 to 230 words; one sentence (or two very short ones) per line; 14 to 24 lines; no blank lines, no numbering. "
              "Line 1 is the date and the place, nothing else. Tell it in order, in the present tense, with short sentences. Say who reports each claim (he said, according to the report). "
              "Give the skeptical explanation fairly, then end on the official status of the case. No greeting, no question to the audience, no call to subscribe. Write numbers as digits.")
    msgs = [{"role": "system", "content": regles}, {"role": "user", "content": "FACT SHEET:\n- " + "\n- ".join(faits) + "\n\nWrite the segment now. Output only the lines."}]
    L = None
    for k in range(3):
        t, modele = dem(msgs); cand = lignes(t); err = controle_texte(cand, faits); journal.append({"etape": "texte", "essai": k + 1, "modele": modele, "erreurs": err})
        if not err: L = cand; break
        msgs += [{"role": "assistant", "content": t}, {"role": "user", "content": "Fix these problems and output the full corrected segment only:\n- " + "\n- ".join(err)}]
    res = {"sujet": num, "journal": journal, "texte_accepte": bool(L), "plan_accepte": False}
    if L:
        syntaxe = ("For each sentence, choose what appears on screen. Output exactly one line per sentence, same order, nothing else. A line has 1 to 3 units separated by ' ; '. "
                   "A unit is drawing:keyword (keyword in lowercase, at most 26 characters, optional), or T:WORD (one big word, at most 12 characters, for dates and shocks), or X:keyword (a highlighted keyword alone), "
                   "or M:choc / M:pense / M:hausse (the mascot reacts; use it about once every 4 lines), or S:scene:keyword (a wide composed scene; at most 2 in the segment). "
                   "Put > before a unit to draw an arrow from the previous one. Put # at the start of a line to start a fresh page (do it every 3 or 4 lines). Line 1 must be: T:<year> ; epingle:<place>. "
                   f"Allowed drawings: {', '.join(DESSINS)}. Allowed scenes: {', '.join(SCENES)}. "
                   "Example lines:\nT:1976 ; epingle:tehran, iran\ntelephone:four phone calls ; orbe:a bright light\n#avion_chasse:f-4 phantom ; horloge:1:30 am\nradar:27 nautical miles ; M:choc")
        msgs = [{"role": "system", "content": syntaxe}, {"role": "user", "content": "SENTENCES:\n" + "\n".join(f"{i+1}. {l}" for i, l in enumerate(L)) + "\n\nOutput the plan lines only."}]
        for k in range(3):
            t, modele = dem(msgs); P = [re.sub(r"^\d+[.)]\s*", "", l) for l in lignes(t)]; err = controle_plan(P, L); journal.append({"etape": "plan", "essai": k + 1, "modele": modele, "erreurs": err})
            if not err:
                res["plan_accepte"] = True; open(os.path.join(sortie, f"{num}-auto.plan"), "w", encoding="utf-8").write("TITRE: auto\n" + "\n".join(P) + "\n"); break
            msgs += [{"role": "assistant", "content": t}, {"role": "user", "content": "Fix these problems and output all the plan lines again:\n- " + "\n- ".join(err)}]
        open(os.path.join(sortie, f"{num}-auto.txt"), "w", encoding="utf-8").write("\n".join(L) + "\n")
    json.dump(res, open(os.path.join(sortie, f"{num}-journal.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1); print(json.dumps(res, ensure_ascii=False)[:1500])
if __name__ == "__main__":
    os.makedirs(sys.argv[2], exist_ok=True); main(sys.argv[1], sys.argv[2])
