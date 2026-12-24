#!/usr/bin/env python3
"""Vignette 1280x720 d'une vidéo, tirée des mêmes dessins que le film.
usage : python3 vignette.py <dossier de la vidéo>
lit <dossier>/vignette.txt : ligne 1 = dessin (ou S:scène), ligne 2 = grand texte (3 mots au plus ; le dernier mot est mis en rouge),
ligne 3 = petit texte, ligne 4 (facultative) = couleur du fond.
Recette : fond de couleur vive, un seul dessin très grand, la mascotte choquée, trois mots lisibles sur un téléphone, une flèche rouge.
écrit <dossier>/sortie/vignette.png"""
import sys, os, re, html
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import icones as I, cairosvg
V = sys.argv[1]; L = [l.strip() for l in open(os.path.join(V, "vignette.txt"), encoding="utf-8") if l.strip()]
nom, grand, petit, fond = L[0], L[1].upper(), (L[2] if len(L) > 2 else ""), (L[3] if len(L) > 3 else "#ffd84d")
mots = grand.split()
if len(mots) > 3: sys.exit("ARRÊT : le grand texte dépasse 3 mots (illisible en petit sur un téléphone)")
def pose(d, cx, cy, hmax, wmax):
    m = re.match(r'<svg width="([\d.]+)" height="([\d.]+)"', d); w0, h0 = float(m.group(1)), float(m.group(2)); h = hmax; w = w0 * h / h0
    if w > wmax: w = wmax; h = h0 * w / w0
    return d.replace(m.group(0), f'<svg x="{cx - w/2:.0f}" y="{cy - h/2:.0f}" width="{w:.0f}" height="{h:.0f}"', 1)
d = I.SCENES[nom[2:]]() if nom.startswith("S:") else I.ICONES[nom]()
des = f'<ellipse cx="350" cy="350" rx="300" ry="300" fill="#fff" stroke="#111" stroke-width="12"/>' + pose(d, 350, 340, 430, 470) + pose(I.doodle("choc"), 560, 590, 230, 260)
NUIT = len(L) > 4 and L[4] == "nuit"   # formule 2 : scène de nuit, silhouette à contre-jour, voitures de police, foule de visages
if NUIT:
    fond = "#0b0e2a"; vp = I.voiture(True)
    des = ('<defs><radialGradient id="g" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff6c8"/><stop offset=".45" stop-color="#ffd84d" stop-opacity=".75"/><stop offset="1" stop-color="#ffd84d" stop-opacity="0"/></radialGradient>'
           '<radialGradient id="r" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ff3b3b" stop-opacity=".8"/><stop offset="1" stop-color="#ff3b3b" stop-opacity="0"/></radialGradient>'
           '<radialGradient id="b" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#3b7bff" stop-opacity=".8"/><stop offset="1" stop-color="#3b7bff" stop-opacity="0"/></radialGradient></defs>'
           '<rect x="0" y="470" width="1280" height="250" fill="#1b1f3d"/>'
           '<ellipse cx="330" cy="300" rx="330" ry="330" fill="url(#g)"/>'
           '<ellipse cx="90" cy="470" rx="170" ry="120" fill="url(#r)"/><ellipse cx="540" cy="470" rx="170" ry="120" fill="url(#b)"/>'
           + pose(d, 330, 290, 520, 420) + pose(vp, 105, 500, 120, 230) + pose(vp, 540, 500, 105, 200)
           + pose(I.doodle("choc"), 100, 625, 170, 190) + pose(I.doodle("choc"), 255, 642, 145, 165) + pose(I.doodle("choc"), 405, 628, 165, 185) + pose(I.doodle("choc"), 552, 644, 140, 160))
F = "DejaVu Sans,Arial,sans-serif"; t = max(84, min(170, int(560 / (0.74 * max(len(x) for x in mots))))); pas = t * 1.12
y0 = 360 - (len(mots) * pas + (90 if petit else 0)) / 2 + t * 0.82; txt = ""
for i, x in enumerate(mots):
    y = y0 + i * pas; dernier = i == len(mots) - 1; lw = len(x) * t * 0.74 + 36
    if dernier: txt += f'<rect x="{960 - lw/2:.0f}" y="{y - t*0.84:.0f}" width="{lw:.0f}" height="{t*1.06:.0f}" rx="12" fill="#e53935" stroke="#111" stroke-width="10" transform="rotate(-2 960 {y:.0f})"/>'
    txt += f'<text x="960" y="{y:.0f}" text-anchor="middle" style="font:900 {t}px {F};fill:{"#fff" if dernier else ("#ffd84d" if NUIT else "#111")}" {"transform=" + chr(34) + f"rotate(-2 960 {y:.0f})" + chr(34) if dernier else ""}>{html.escape(x)}</text>'
if petit:
    yp = y0 + (len(mots) - 1) * pas + 100; lp = len(petit) * 29 + 60
    txt += f'<rect x="{960 - lp/2:.0f}" y="{yp - 50:.0f}" width="{lp}" height="72" rx="36" fill="{"#fff" if NUIT else "#111"}"/><text x="960" y="{yp:.0f}" text-anchor="middle" style="font:800 46px {F};fill:{"#111" if NUIT else "#fff"}">{html.escape(petit)}</text>'
fl = '<path d="M700 150 Q640 90 560 130" stroke="#e53935" stroke-width="18" fill="none" stroke-linecap="round"/><path d="M560 130 l44 -34 M560 130 l52 22" stroke="#e53935" stroke-width="18" fill="none" stroke-linecap="round"/>'
if NUIT: fl = ""
s = f'<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720"><rect width="1280" height="720" fill="{fond}"/>{des}{fl}{txt}<rect x="6" y="6" width="1268" height="708" fill="none" stroke="{"#ffd84d" if NUIT else "#111"}" stroke-width="12"/></svg>'
os.makedirs(os.path.join(V, "sortie"), exist_ok=True); o = os.path.join(V, "sortie", "vignette.png")
cairosvg.svg2png(bytestring=s.encode(), write_to=o); print("FAIT :", o)
