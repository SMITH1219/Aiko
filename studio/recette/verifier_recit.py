# -*- coding: utf-8 -*-
"""Vérificateur de récit — la boucle de contrôle de la recette « récit vrai ».
Mesure un script (texte anglais) contre les règles tirées des vidéos modèles et dit ce qui échoue.
Usage : python3 verifier_recit.py script.txt [--minutes 22] [--faits faits.json]
Le script peut contenir des lignes de chapitre « ## Titre ». faits.json : [{"fait": "...", "sources": ["url", ...]}]"""
import re, sys, json
PRUDENCE = r"according to|reported(?:ly)?|witness(?:es)?|said (?:that|he|she|they|it)|described|later (?:said|wrote|told)|claimed|believed|testimon|account|the record|records? show|in (?:his|her|their) (?:own )?words|no (?:\w+ ){0,3}was (?:found|recovered)|did not find|cannot be (?:confirmed|verified)|is not known|unclear|disagree"
DOUTE = r"hoax|skeptic|sceptic|explanation|explain(?:s|ed)?|prank|mistak|misidentif|natural|ordinary|conventional|meteor|owl|balloon|aircraft|test|theory|possib|limit|problem with|does not explain|harder to|not impossible"
RACOLAGE = r"welcome back|hey guys|what'?s up|in today'?s video|before we (?:start|begin)|smash that|hit the (?:like|bell)|don'?t forget to subscribe|make sure to subscribe|like and subscribe"
INVENTE = r"scientists (?:are )?baffled|shouldn'?t be possible|defies explanation|what they found was impossible|experts can'?t explain|the truth they don'?t want"
def mots(t): return re.findall(r"[A-Za-z0-9'’\-]+", t)
def mesurer(texte, minutes=None, faits=None):
    lignes = texte.split("\n"); chap = [l[2:].strip() for l in lignes if l.startswith("## ")]
    corps = "\n".join(l for l in lignes if not l.startswith("## ")); M = mots(corps); n = len(M)
    phrases = [p for p in re.split(r"(?<=[.!?])\s+", corps.strip()) if p]
    def debut(k): return " ".join(M[:k])
    r = {"mots": n, "chapitres": len(chap), "phrases": len(phrases), "mots_par_phrase": round(n / max(1, len(phrases)), 1)}
    if minutes: r["debit_mots_min"] = round(n / minutes)
    r["prudence_pour_1000"] = round(1000 * len(re.findall(PRUDENCE, corps, re.I)) / max(1, n), 1)
    r["doute_pour_1000"] = round(1000 * len(re.findall(DOUTE, corps, re.I)) / max(1, n), 1)
    r["annee_dans_300_premiers_mots"] = bool(re.search(r"\b(1[5-9]\d\d|20[0-2]\d)\b", debut(300)))
    r["racolage_au_debut"] = re.findall(RACOLAGE, debut(160), re.I)
    r["racolage_total"] = len(re.findall(RACOLAGE, corps, re.I))
    r["formules_inventees"] = re.findall(INVENTE, corps, re.I)
    r["phrases_courtes_pct"] = round(100 * sum(len(mots(p)) <= 8 for p in phrases) / max(1, len(phrases)))
    dernier_quart = " ".join(M[int(n * 0.6):]); r["doute_dans_les_40_derniers_pct"] = len(re.findall(DOUTE, dernier_quart, re.I))
    if faits is not None:
        r["faits"] = len(faits); r["faits_sans_source"] = [f["fait"][:60] for f in faits if not f.get("sources")]
        r["faits_a_une_seule_source"] = sum(len(f.get("sources", [])) == 1 for f in faits)
    return r
REGLES = [  # (clé, test, message) — seuils calés sur les deux récits modèles, voir RECETTE.md
    ("debit_mots_min", lambda v: v is None or 135 <= v <= 170, "débit hors de 135–170 mots/min (modèles : 141 et 163)"),
    ("mots_par_phrase", lambda v: v <= 20, "phrases trop longues (plus de 20 mots en moyenne)"),
    ("phrases_courtes_pct", lambda v: v >= 12, "pas assez de phrases courtes (moins de 12 % à 8 mots ou moins)"),
    ("prudence_pour_1000", lambda v: v >= 8, "pas assez de marques de prudence : qui dit quoi, ce qui n'a pas été trouvé (moins de 8 pour 1 000 mots)"),
    ("doute_pour_1000", lambda v: v >= 6, "le doute et les explications ordinaires manquent (moins de 6 pour 1 000 mots)"),
    ("annee_dans_300_premiers_mots", lambda v: v, "aucune année dans les 300 premiers mots"),
    ("racolage_au_debut", lambda v: not v, "formule d'accueil ou appel à s'abonner dans l'ouverture"),
    ("formules_inventees", lambda v: not v, "formule sensationnelle sans source"),
    ("faits_sans_source", lambda v: v is None or not v, "fait sans source"),
]
if __name__ == "__main__":
    a = sys.argv[1:]; minutes = float(a[a.index("--minutes") + 1]) if "--minutes" in a else None
    faits = json.load(open(a[a.index("--faits") + 1], encoding="utf-8")) if "--faits" in a else None
    r = mesurer(open(a[0], encoding="utf-8").read(), minutes, faits)
    echecs = [msg + f" [{k} = {r.get(k)}]" for k, t, msg in REGLES if not t(r.get(k))]
    print(json.dumps(r, ensure_ascii=False, indent=1)); print("\nÉCHECS :" if echecs else "\nTOUT PASSE"); [print(" -", e) for e in echecs]
    sys.exit(1 if echecs else 0)
