# -*- coding: utf-8 -*-
"""Une commande pour fabriquer une vidéo : python3 studio/moteur/fabriquer.py studio/videos/NNN-nom [--extrait 20]
Le dossier de la vidéo doit contenir items/N-nom.txt, items/N-nom.plan et faits.json. Tout le reste est calculé :
contrôles (récit, plans, sources) -> voix -> mise en page, son, chapitres, sous-titres -> rendu -> description.
La commande s'arrête au premier contrôle qui échoue : rien n'est fabriqué à partir d'un texte ou d'un plan fautif."""
import glob, json, os, re, shutil, subprocess, sys, urllib.request
MOT = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, MOT)
V = os.path.abspath(sys.argv[1]); EXTRAIT = sys.argv[sys.argv.index("--extrait") + 1] if "--extrait" in sys.argv else None
MODELES = os.environ.get("KOKORO_DIR", os.path.expanduser("~/.cache/kokoro")); BASE = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/"
def etape(n, t): print(f"\n== {n}. {t}", flush=True)
def arret(m): print("ARRÊT :", m); sys.exit(1)

etape(1, "contrôles")
import ecrire as E
items = sorted(glob.glob(os.path.join(V, "items", "*.txt"))); assert items, "aucun sujet dans items/"
faits = json.load(open(os.path.join(V, "faits.json"), encoding="utf-8")); sans = [f["fait"][:60] for f in faits if not f.get("sources")]
if sans: arret(f"faits sans source : {sans}")
texte = ""
for f in items:
    L = [l.strip() for l in open(f, encoding="utf-8") if l.strip()]; P = [l.rstrip("\n") for l in open(f[:-4] + ".plan", encoding="utf-8") if l.strip()]
    P = P[1:] if P and P[0].startswith("TITRE:") else P; err = E.controle_plan(P, L)
    if err: arret(f"{os.path.basename(f)} : {err}")
    num = os.path.basename(f).split("-")[0]
    if not any(str(x.get("sujet")) == num for x in faits): arret(f"aucun fait sourcé pour le sujet {num}")
    texte += "## " + os.path.basename(f) + "\n" + "\n".join(L) + "\n\n"
open(os.path.join(V, "script_complet.txt"), "w", encoding="utf-8").write(texte)
r = subprocess.run([sys.executable, os.path.join(MOT, "..", "recette", "verifier_recit.py"), os.path.join(V, "script_complet.txt"), "--faits", os.path.join(V, "faits.json")], capture_output=True, text=True)
print(r.stdout.strip().splitlines()[-1] if r.returncode == 0 else r.stdout[-900:])
if r.returncode: arret("le récit ne passe pas le contrôle de la recette")

etape(2, "voix (Kokoro, licence Apache 2.0)")
os.makedirs(MODELES, exist_ok=True)
for nom in ("kokoro-v1.0.int8.onnx", "voices-v1.0.bin"):
    if not os.path.exists(os.path.join(MODELES, nom)): print("téléchargement de", nom); urllib.request.urlretrieve(BASE + nom, os.path.join(MODELES, nom))
code = f'''
import sys, os, glob, soundfile as sf
from kokoro_onnx import Kokoro
m = int(sys.argv[1]); k = Kokoro({os.path.join(MODELES, "kokoro-v1.0.int8.onnx")!r}, {os.path.join(MODELES, "voices-v1.0.bin")!r}); n = 0
for f in sorted(glob.glob(os.path.join({V!r}, "items", "*.txt"))):
    num = os.path.basename(f).split("-")[0]; os.makedirs(os.path.join({V!r}, "voix", num), exist_ok=True)
    for i, t in enumerate(l.strip() for l in open(f, encoding="utf-8") if l.strip()):
        n += 1; o = os.path.join({V!r}, "voix", num, f"s{{i:02d}}.wav"); marque = o + ".txt"
        if n % 2 != m or (os.path.exists(o) and os.path.exists(marque) and open(marque, encoding="utf-8").read() == t): continue
        s, sr = k.create(t, voice="am_michael", speed=1.05, lang="en-us"); sf.write(o, s, sr); open(marque, "w", encoding="utf-8").write(t)
'''
ps = [subprocess.Popen([sys.executable, "-c", code, str(m)]) for m in (0, 1)]
if any(p.wait() for p in ps): arret("la voix a échoué")

etape(3, "mise en page, son, chapitres, sous-titres")
if subprocess.run([sys.executable, os.path.join(MOT, "moteur.py"), V]).returncode: arret("le moteur a échoué")

etape(4, "rendu (HyperFrames)")
for f in ("package.json", "hyperframes.json"): shutil.copy(os.path.join(MOT, f), V)
if not os.path.exists(os.path.join(V, "node_modules", "gsap")): subprocess.run(["npm", "install", "--silent", "gsap@3"], cwd=V, check=True)
if not os.path.exists(os.path.join(V, "node_modules", "@fontsource", "kalam")): subprocess.run(["npm", "install", "--silent", "@fontsource/kalam@5"], cwd=V, check=True)  # police manuscrite, licence OFL
sortie = os.path.join(V, "sortie", ("extrait" if EXTRAIT else os.path.basename(V)) + ".mp4"); os.makedirs(os.path.dirname(sortie), exist_ok=True)
if "--sans-controle" not in sys.argv:
    etape("3b", "contrôle de toutes les pages avant le rendu (chevauchements, sorties d'image, titre)")
    if subprocess.run([sys.executable, os.path.join(MOT, "controle_pages.py"), V]).returncode: arret("une page a un défaut : rendu non lancé (détail dans sortie/controle-pages.txt)")
    etape("4 suite", "rendu")
cmd = ["npx", "--yes", "hyperframes@0.10.64", "render", "-f", "24", "-o", sortie] + (["--end", EXTRAIT] if EXTRAIT else [])
_ancien = os.path.getmtime(sortie) if os.path.exists(sortie) else 0
for essai in (1, 2):  # un rendu peut tomber sans raison durable : on garde le journal et on réessaie une fois
    with open(os.path.join(V, "sortie", "rendu.log"), "a") as j: rc = subprocess.run(cmd, cwd=V, stdin=subprocess.DEVNULL, stdout=j, stderr=j, start_new_session=True, env={**os.environ, "HYPERFRAMES_RENDER_DETACHED": "1"}).returncode  # sinon le rendu s'arrête si le lanceur se ferme
    if rc == 0 and os.path.exists(sortie) and os.path.getmtime(sortie) > _ancien: break
    print(f"  rendu tombé (essai {essai}), journal : sortie/rendu.log", flush=True)
else: arret("le rendu a échoué deux fois")

etape("4b", "niveau sonore ramené à -14 LUFS (la vidéo sortait à -21, trop faible à côté des autres)")
_t = sortie[:-4] + ".tmp.mp4"
if subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", sortie, "-c:v", "copy", "-af", "loudnorm=I=-14:TP=-1.5:LRA=11,alimiter=limit=0.79:level=false:attack=2:release=40", "-ar", "48000", "-c:a", "aac", "-b:a", "192k", _t], stdin=subprocess.DEVNULL).returncode == 0: os.replace(_t, sortie)
else: print("  (niveau sonore non corrigé)")
if os.path.exists(os.path.join(V, "vignette.txt")) and not EXTRAIT:
    etape("4c", "vignette"); subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), "vignette.py"), V])
etape(5, "description avec sources")
titres = {}
for f in items:
    P = open(f[:-4] + ".plan", encoding="utf-8").readline(); titres[os.path.basename(f).split("-")[0]] = P[6:].strip() if P.startswith("TITRE:") else os.path.basename(f)[2:-4]
src = {}
for x in faits:
    for u in x["sources"]:
        if u not in src.setdefault(str(x["sujet"]), []): src[str(x["sujet"])].append(u)
d = "Chapters\n" + open(os.path.join(V, "chapitres.txt"), encoding="utf-8").read() + "\nSources\n" + "".join(f"\n{titres.get(k, k)}\n" + "\n".join(v) + "\n" for k, v in sorted(src.items()))
d += "\nHow this video is made: research, script and illustrations are original to this channel. The narration uses a synthetic voice.\n"
open(os.path.join(V, "description.txt"), "w", encoding="utf-8").write(d)
print("\nFAIT :", sortie)
