#!/usr/bin/env python3
"""Contrôle de toutes les pages AVANT le rendu (1 à 2 min au lieu de 18 min de rendu pour découvrir un défaut).
usage : python3 controle_pages.py <dossier de la vidéo>
Photographie la fin de chaque page avec HyperFrames, lit la boîte de chaque élément, et signale :
 BLOQUANT : deux éléments qui se chevauchent, un élément qui sort de l'image, un élément sur le titre
 À VOIR   : un texte trop petit pour un téléphone
Code de sortie 1 s'il y a un défaut bloquant. Écrit <dossier>/sortie/controle-pages.jpg (planche) et controle-pages.txt."""
import sys, os, re, json, subprocess, shutil
V = os.path.abspath(sys.argv[1]); h = open(os.path.join(V, "index.html"), encoding="utf-8").read()
st = [float(x) for x in re.findall(r'class="page clip[^"]*" data-start="([\d.]+)"', h)]; tot = float(re.search(r'data-composition-id="main" data-start="0" data-duration="([\d.]+)"', h).group(1))
fins = [t - .25 for t in st[1:]] + [tot - .9]
tmp = os.path.join(V, ".controle"); shutil.rmtree(tmp, ignore_errors=True); os.makedirs(tmp)
blo, voir = [], []
PF = set(re.findall(r'<div id="pg(\d+)" class="page clip pf', h))  # pages à décor : le décor est le premier bloc, le titre le deuxième
FL = set(re.findall(r'<div id="(e\d+)" class="el fl"', h))  # les flèches relient deux dessins : elles ont le droit de les frôler
for lot in range(0, len(fins), 16):
    ts = fins[lot:lot + 16]; ej = os.path.join(tmp, f"el{lot}.json")
    r = subprocess.run(["npx", "--yes", "hyperframes@0.10.64", "snapshot", "--at", ",".join(f"{t:.2f}" for t in ts), "--no-end", "--elements", ej, "-o", os.path.join(tmp, f"s{lot}")], cwd=V, stdin=subprocess.DEVNULL, capture_output=True, text=True)
    if r.returncode or not os.path.exists(ej): sys.exit("ARRÊT : la capture des pages a échoué\n" + (r.stderr or r.stdout)[-600:])
    for fr in json.load(open(ej))["frames"]:
        gr, titre = {}, None
        for e in fr["elements"]:
            m = re.match(r"#(e\d+)\b", e["selector"]); b = e["box"]
            if m:
                g = gr.setdefault(m.group(1), [1, 1, 0, 0, ""]); g[0] = min(g[0], b[0]); g[1] = min(g[1], b[1]); g[2] = max(g[2], b[2]); g[3] = max(g[3], b[3]); g[4] = g[4] or (e.get("label") or "")
                if e["kind"] == "text" and e["tag"] == "div" and (b[3] - b[1]) * 1080 < 36: voir.append(f'{fr["time"]:7.2f} s  texte petit ({(b[3]-b[1])*1080:.0f} px de haut) : « {e.get("label")} »')
            else:
                mt = re.match(r"#pg(\d+) > div:nth-of-type\((\d)\)$", e["selector"])
                if mt and int(mt.group(2)) == (2 if mt.group(1) in PF else 1): titre = b
        ids = list(gr)
        for i, a in enumerate(ids):
            A = gr[a]
            if A[0] < -.002 or A[1] < -.002 or A[2] > 1.002 or A[3] > 1.002: blo.append(f'{fr["time"]:7.2f} s  sort de l\'image : « {A[4]} »')
            if titre and min(A[3], titre[3]) - max(A[1], titre[1]) > .006 and min(A[2], titre[2]) - max(A[0], titre[0]) > .006: blo.append(f'{fr["time"]:7.2f} s  sur le titre : « {A[4]} »')
            for c in ids[i + 1:]:
                B = gr[c]; lx = min(A[2], B[2]) - max(A[0], B[0]); ly = min(A[3], B[3]) - max(A[1], B[1])
                if lx > (.05 if (a in FL or c in FL) else .006) and ly > .008: blo.append(f'{fr["time"]:7.2f} s  chevauchement ({lx*1920:.0f} × {ly*1080:.0f} px) : « {A[4]} » et « {B[4]} »')
os.makedirs(os.path.join(V, "sortie"), exist_ok=True)
try:
    from PIL import Image
    fs = sorted((f for d in os.listdir(tmp) if d.startswith("s") for f in [os.path.join(tmp, d, x) for x in os.listdir(os.path.join(tmp, d)) if x.startswith("frame-")]), key=lambda p: float(re.search(r"at-([\d.]+)s", p).group(1)))
    c = Image.new("RGB", (6 * 320, ((len(fs) + 5) // 6) * 180), "white")
    for k, f in enumerate(fs): c.paste(Image.open(f).convert("RGB").resize((320, 180)), ((k % 6) * 320, (k // 6) * 180))
    c.save(os.path.join(V, "sortie", "controle-pages.jpg"), quality=80)
except Exception as e: print("  (planche non écrite :", e, ")")
shutil.rmtree(tmp, ignore_errors=True)
txt = f"{len(fins)} pages contrôlées\nBLOQUANT : {len(blo)}\n" + "\n".join(blo) + f"\nÀ VOIR : {len(voir)}\n" + "\n".join(voir) + "\n"
open(os.path.join(V, "sortie", "controle-pages.txt"), "w", encoding="utf-8").write(txt); print(txt)
sys.exit(1 if blo else 0)
