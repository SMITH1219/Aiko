#!/usr/bin/env python3
"""Vignette 1280x720 d'une vidéo, tirée des mêmes dessins que le film.
usage : python3 vignette.py <dossier de la vidéo>
lit <dossier>/vignette.txt : ligne 1 = dessin (ou S:scène), ligne 2 = grand texte (3 mots au plus), ligne 3 = petit texte sur fond jaune
écrit <dossier>/sortie/vignette.png"""
import sys, os, re, html
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import icones as I, cairosvg
V = sys.argv[1]; L = [l.strip() for l in open(os.path.join(V, "vignette.txt"), encoding="utf-8") if l.strip()]
nom, grand, petit = L[0], L[1].upper(), (L[2] if len(L) > 2 else "")
if len(grand.split()) > 3: sys.exit("ARRÊT : le grand texte dépasse 3 mots (illisible en petit sur un téléphone)")
d = I.SCENES[nom[2:]]() if nom.startswith("S:") else I.ICONES[nom]()
m = re.match(r'<svg width="([\d.]+)" height="([\d.]+)"', d); w0, h0 = float(m.group(1)), float(m.group(2))
h = 560; w = w0 * h / h0
if w > 620: w = 620; h = h0 * w / w0
d = d.replace(m.group(0), f'<svg x="{330 - w/2:.0f}" y="{360 - h/2:.0f}" width="{w:.0f}" height="{h:.0f}"', 1)
mots = grand.split(); t = max(80, min(190, int(590 / (0.74 * max(len(x) for x in mots))))); y0 = 360 - (len(mots) - 1) * t * 0.52 - (40 if petit else 0)
txt = "".join(f'<text x="950" y="{y0 + i * t * 1.04 + t * 0.35:.0f}" text-anchor="middle" style="font:900 {t}px DejaVu Sans,Arial,sans-serif;fill:#111">{html.escape(x)}</text>' for i, x in enumerate(mots))
if petit:
    yp = y0 + len(mots) * t * 1.04 + 10; lp = len(petit) * 31 + 60
    txt += f'<rect x="{950 - lp/2:.0f}" y="{yp - 52:.0f}" width="{lp}" height="76" rx="10" fill="#ffd84d" stroke="#111" stroke-width="6"/><text x="950" y="{yp:.0f}" text-anchor="middle" style="font:800 50px DejaVu Sans,Arial,sans-serif;fill:#111">{html.escape(petit)}</text>'
s = f'<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720"><rect width="1280" height="720" fill="#fff"/><rect x="8" y="8" width="1264" height="704" fill="none" stroke="#111" stroke-width="16"/>{d}{txt}</svg>'
os.makedirs(os.path.join(V, "sortie"), exist_ok=True); o = os.path.join(V, "sortie", "vignette.png")
cairosvg.svg2png(bytestring=s.encode(), write_to=o); print("FAIT :", o)
