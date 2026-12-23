# -*- coding: utf-8 -*-
"""Format « tableau blanc » copié des chaînes qui marchent (liste, fond blanc, bonshommes au trait, mot-clé surligné,
un élément nouveau toutes les 2 à 4 secondes, ni introduction ni appel à s'abonner). Dessins originaux, en code.
Usage : python3 build.py <dossier des voix sNN.wav>  -> index.html, voix.wav, temps.json"""
import json, os, sys, numpy as np, soundfile as sf
ICI = os.path.dirname(os.path.abspath(__file__)); VOIX = sys.argv[1] if len(sys.argv) > 1 else "/tmp/studio/v2"
PH = [l.strip() for l in open(os.path.join(ICI, "item1.txt"), encoding="utf-8") if l.strip()]
SR, GAP = 24000, .22
sons, T0, DU, t = [np.zeros(int(SR * .25), dtype=np.float32)], [], [], .25
for i in range(len(PH)):
    s, _ = sf.read(f"{VOIX}/s{i:02d}.wav", dtype="float32"); T0.append(t); DU.append(len(s) / SR); t += len(s) / SR + GAP
    sons += [s, np.zeros(int(SR * GAP), dtype=np.float32)]
sons.append(np.zeros(int(SR * 1.2), dtype=np.float32)); audio = np.concatenate(sons); TOTAL = len(audio) / SR
SONS = []
json.dump({"total": round(TOTAL, 2), "phrases": [{"debut": round(a, 2), "duree": round(b, 2), "texte": c} for a, b, c in zip(T0, DU, PH)]}, open(os.path.join(ICI, "temps.json"), "w"), ensure_ascii=False, indent=1)

K = 'stroke="#111" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" fill="none"'
def svg(w, h, inner): return f'<svg width="{w}" height="{h}" viewBox="{-w/2} {-h/2} {w} {h}" overflow="visible">{inner}</svg>'
def bonhomme(casquette=False, bras="bas", visage="neutre", lettre=""):
    b = {"bas": "M0 -30 L-36 14 M0 -30 L36 14", "haut": "M0 -30 L-40 -74 M0 -30 L40 -74", "pointe": "M0 -30 L-36 14 M0 -30 L52 -44"}[bras]
    v = {"neutre": '<path d="M-9 -66 h18" stroke="#111" stroke-width="5" stroke-linecap="round"/>', "peur": '<ellipse cx="0" cy="-64" rx="7" ry="9" fill="#111"/>', "rien": ""}[visage]
    y = '' if visage == "rien" else '<circle cx="-9" cy="-82" r="4" fill="#111"/><circle cx="9" cy="-82" r="4" fill="#111"/>'
    c = '<path d="M-30 -100 h60 M-24 -100 q24 -34 48 0" stroke="#111" stroke-width="8" fill="#2f6fdd" stroke-linejoin="round"/>' if casquette else ""
    l = f'<text x="0" y="-70" text-anchor="middle" style="font:800 30px Arial;fill:#111">{lettre}</text>' if lettre else ""
    return svg(160, 230, f'<g {K}><circle cx="0" cy="-76" r="26" fill="#fff"/><path d="M0 -50 V40 M0 40 L-28 96 M0 40 L28 96"/><path d="{b}"/></g>{y}{v}{c}{l}')
def voiture(police=True, lignes=False):
    g = '<rect x="-16" y="-74" width="32" height="16" rx="6" fill="#e53935" stroke="#111" stroke-width="6"/>' if police else ""
    li = '<path d="M-190 -30 h-70 M-180 0 h-90 M-190 30 h-70" stroke="#111" stroke-width="7" stroke-linecap="round"/>' if lignes else ""
    f = "#fff" if police else "#ffd84d"
    return svg(360, 200, f'{li}<path d="M-140 30 V-6 Q-136 -20 -110 -22 L-70 -60 H50 L96 -22 Q140 -18 140 6 V30Z" {K.replace("fill=\"none\"", f"fill=\"{f}\"")}/><path d="M-56 -22 L-36 -48 H36 L62 -22Z" fill="#cfe8ff" stroke="#111" stroke-width="6"/>{g}<circle cx="-84" cy="34" r="26" fill="#111"/><circle cx="84" cy="34" r="26" fill="#111"/><circle cx="-84" cy="34" r="9" fill="#fff"/><circle cx="84" cy="34" r="9" fill="#fff"/>')
def flamme(): return svg(160, 240, '<path d="M0 -110 C60 -40 78 10 50 66 C36 96 -36 96 -50 66 C-78 10 -30 -20 0 -110Z" fill="#ff9a3c" stroke="#111" stroke-width="8" stroke-linejoin="round"/><path d="M0 -20 C26 10 32 36 20 58 C12 72 -12 72 -20 58 C-32 36 -14 14 0 -20Z" fill="#6ec1ff"/>')
def cabane(): return svg(240, 240, f'<g {K}><rect x="-80" y="-30" width="160" height="120" fill="#e9dcc3"/><path d="M-100 -30 L0 -100 L100 -30Z" fill="#b98a5a"/></g><text x="0" y="52" text-anchor="middle" style="font:900 52px Arial;fill:#e53935">TNT</text>')
def colline(): return svg(1500, 300, f'<path d="M-740 100 C-500 -90 -260 -110 -40 20 C120 110 300 120 740 90" {K}/>')
def oeuf(marque=True, feu=False):
    f = '<g class="feu" opacity="0"><path d="M0 110 C50 170 40 240 0 300 C-40 240 -50 170 0 110Z" fill="#ff9a3c" stroke="#111" stroke-width="7"/><path d="M0 140 C20 180 16 210 0 240 C-16 210 -20 180 0 140Z" fill="#6ec1ff"/></g>' if feu else ""
    m = '<g stroke="#e53935" stroke-width="7" fill="none" stroke-linecap="round"><path d="M-16 14 L0 -16 L16 14 M-20 24 H20"/></g>' if marque else ""
    return svg(420, 320, f'{f}<path d="M-70 60 L-96 128 M70 60 L96 128" {K}/><ellipse cx="0" cy="0" rx="170" ry="100" fill="#f1f4f7" stroke="#111" stroke-width="8"/><path d="M-110 -40 q50 -40 120 -34" stroke="#fff" stroke-width="12" fill="none" stroke-linecap="round"/>{m}')
def petit(): return svg(90, 150, f'<g {K}><circle cx="0" cy="-44" r="18" fill="#fff"/><rect x="-18" y="-24" width="36" height="58" rx="12" fill="#fff"/><path d="M-10 34 V62 M10 34 V62"/></g>')
def etincelle(): return svg(160, 160, '<path d="M0 -70 L14 -14 L70 0 L14 14 L0 70 L-14 14 L-70 0 L-14 -14Z" fill="#ffd84d" stroke="#111" stroke-width="7" stroke-linejoin="round"/>')
def bulle(): return svg(420, 300, f'<g {K}><ellipse cx="0" cy="-10" rx="190" ry="110" fill="#fff"/><circle cx="-150" cy="112" r="16" fill="#fff"/><circle cx="-184" cy="140" r="9" fill="#fff"/></g><g transform="rotate(180) translate(0 16) scale(.62)"><path d="M-140 30 V-6 Q-136 -20 -110 -22 L-70 -60 H50 L96 -22 Q140 -18 140 6 V30Z" fill="#fff" stroke="#111" stroke-width="10" stroke-linejoin="round"/><circle cx="-84" cy="34" r="26" fill="#111"/><circle cx="84" cy="34" r="26" fill="#111"/></g>')
def buisson(): return svg(300, 320, f'<g class="fum" stroke="#9aa0a6" stroke-width="9" fill="none" stroke-linecap="round"><path d="M-40 -40 q-30 -30 0 -60 q30 -30 0 -60"/><path d="M40 -30 q30 -30 0 -60 q-30 -30 0 -60"/></g><path d="M-110 80 C-150 20 -90 -30 -50 -6 C-40 -60 40 -60 50 -6 C96 -30 150 20 110 80Z" fill="#5b4636" stroke="#111" stroke-width="8" stroke-linejoin="round"/><path d="M-130 84 H130" {K}/>')
def marques(): return svg(420, 320, '<polygon points="-140,-80 130,-100 160,90 -170,70" fill="none" stroke="#111" stroke-width="5" stroke-dasharray="14 12"/>' + "".join(f'<ellipse cx="{x}" cy="{y}" rx="34" ry="16" fill="#111" transform="rotate({a} {x} {y})"/>' for x, y, a in [(-140, -80, -15), (130, -100, 20), (160, 90, 10), (-170, 70, -22)]))
def dossier(): return svg(320, 260, f'<path d="M-140 -90 H-40 L-16 -60 H140 V100 H-140Z" fill="#f3d98b" stroke="#111" stroke-width="8" stroke-linejoin="round"/><path d="M-100 -10 H100 M-100 30 H60" stroke="#111" stroke-width="6" stroke-linecap="round" opacity=".5"/>')
def fusee(): return svg(200, 300, f'<g {K}><path d="M0 -130 C50 -70 50 20 40 70 H-40 C-50 20 -50 -70 0 -130Z" fill="#fff"/><path d="M-40 30 L-80 90 H-40 M40 30 L80 90 H40" fill="#e53935"/><circle cx="0" cy="-40" r="18" fill="#cfe8ff"/></g>')
def ballon(): return svg(240, 340, f'<g {K}><ellipse cx="0" cy="-60" rx="96" ry="110" fill="#fff5d6"/><path d="M-30 46 L-16 96 H16 L30 46"/><rect x="-7" y="-20" width="14" height="60" fill="#fff"/></g><path d="M0 -62 C14 -44 12 -30 0 -22 C-12 -30 -14 -44 0 -62Z" fill="#ff9a3c" stroke="#111" stroke-width="5"/>')
def epingle(): return svg(200, 260, f'<path d="M0 110 C-90 -10 -80 -110 0 -110 C80 -110 90 -10 0 110Z" fill="#e53935" stroke="#111" stroke-width="8" stroke-linejoin="round"/><circle cx="0" cy="-36" r="28" fill="#fff" stroke="#111" stroke-width="8"/>')
def horloge(): return svg(220, 220, f'<circle cx="0" cy="0" r="96" fill="#fff" stroke="#111" stroke-width="9"/><path class="aig" d="M0 0 V-62" {K}/><path d="M0 0 L44 26" {K}/>')
def fleche(dx=260, dy=0, courbe=-60, c="#111"):
    import math; a = math.degrees(math.atan2(dy - courbe * 0, dx)); w, h = abs(dx) + 120, abs(dy) + abs(courbe) + 120
    return svg(w, h, f'<path d="M{-dx/2} {-dy/2} Q0 {courbe} {dx/2} {dy/2}" stroke="{c}" stroke-width="9" fill="none" stroke-linecap="round"/><g transform="translate({dx/2} {dy/2}) rotate({math.degrees(math.atan2(dy/2 - courbe, dx/2))})"><path d="M-30 -22 L4 0 L-30 22" stroke="{c}" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>')
def croix(): return svg(260, 260, '<path d="M-100 -100 L100 100 M100 -100 L-100 100" stroke="#e53935" stroke-width="26" stroke-linecap="round"/>')
def doodle(humeur="choc"):
    o = {"choc": '<ellipse cx="0" cy="22" rx="12" ry="16" fill="#111"/><path d="M60 -50 q14 20 0 30 q-14 -10 0 -30" fill="#6ec1ff" stroke="#111" stroke-width="4"/>', "pense": '<path d="M-14 24 h28" stroke="#111" stroke-width="6" stroke-linecap="round"/>', "hausse": '<path d="M-14 26 q14 -10 28 0" stroke="#111" stroke-width="6" fill="none" stroke-linecap="round"/>'}[humeur]
    br = {"choc": "M-56 0 L-84 -40 M56 0 L84 -40", "pense": "M-56 10 L-80 40 M56 0 L30 -70", "hausse": "M-56 0 L-100 -20 M56 0 L100 -20"}[humeur]
    return svg(240, 220, f'<g {K}><path d="{br}"/><path d="M-22 56 V92 M22 56 V92"/><circle cx="0" cy="0" r="60" fill="#fff"/></g><circle cx="-20" cy="-12" r="7" fill="#111"/><circle cx="20" cy="-12" r="7" fill="#111"/>{o}')
def mot(txt, cls="mot"): return f'<div class="{cls}">{txt}</div>'
def gros(txt, c="#e53935", px=150): return f'<div class="gros" style="color:{c};font-size:{px}px">{txt}</div>'
def tampon(txt): return f'<div class="tampon">{txt}</div>'

# ---------- le déroulé : pages = groupes de phrases ; élément = (phrase, part de la phrase, html, x, y, échelle, options) ----------
E = lambda p, f, h, x, y, s=1, **o: (p, f, h, x, y, s, o)
PAGES = [
 ([0, 1], [E(0, 0, epingle(), 520, 470, 1.5), E(0, .45, mot("socorro, new mexico"), 520, 720), E(1, 0, horloge(), 1330, 450, 1.5, tourne=True), E(1, .3, mot("april 24, 1964"), 1330, 700), E(1, .75, mot("5:50 pm", "mot gris"), 1330, 800)]),
 ([2, 3], [E(2, 0, voiture(True), 480, 620, 1.5, vers=(140, 0)), E(2, .2, mot("sgt. lonnie zamora"), 480, 830), E(2, .5, voiture(False, True), 1400, 620, 1.3, vers=(180, 0)), E(2, .72, mot("speeding", "mot gris"), 1400, 800),
           E(3, .1, gros("ROAR"), 960, 300, 1, secoue=True, son="roar"), E(3, .45, doodle("choc"), 1740, 880, 1.3)]),
 ([4, 5, 6], [E(4, 0, bonhomme(True, "pointe"), 380, 640, 1.5), E(4, .25, flamme(), 1380, 250, 1.2, vers=(0, 150)), E(4, .6, mot("a flame in the sky"), 1020, 300, 1),
              E(5, .15, cabane(), 1380, 720, 1.3), E(5, .45, mot("dynamite shack"), 1380, 930), E(5, .75, gros("?", "#111", 170), 1640, 640),
              E(6, .1, fleche(520, 0, -90), 880, 600), E(6, .5, mot("drops the chase"), 880, 440)]),
 ([7, 8, 9, 10, 11], [E(7, 0, colline(), 760, 800), E(7, .1, voiture(True), 360, 610, 1.1, vers=(60, -20)), E(7, .5, etincelle(), 1420, 760, 1.2, id="etin", pulse=True),
              E(8, .25, bulle(), 760, 300, 1.1, id="bul"), E(9, .05, oeuf(), 1420, 640, 1.5, cache=["etin"]), E(9, .55, mot("oval"), 1420, 400), E(10, .3, mot("like aluminum"), 1420, 900),
              E(11, .3, petit(), 1010, 790, 1.4), E(11, .42, petit(), 1120, 800, 1.3), E(11, .62, mot("two figures · white coveralls"), 760, 960), E(11, .85, doodle("pense"), 1740, 880, 1.3)]),
 ([12, 13, 14], [E(12, 0, oeuf(True, True), 1250, 600, 1.4, id="ov"), E(12, 0, cabane(), 1740, 800, .9), E(12, .05, bonhomme(True, "bas"), 300, 720, 1.4, vers=(260, 0)),
              E(13, .1, gros("THUMP", "#111", 90), 700, 300, 1, id="t1", son="thump"), E(13, .25, gros("THUMP", "#111", 90), 840, 400, 1, id="t2", son="thump"), E(13, .5, gros("ROAR"), 760, 560, 1, secoue=True, id="rr", son="roar"), E(13, .78, None, 0, 0, 1, feu="ov"),
              E(14, .05, None, 0, 0, 1, envol="ov", cache=["t1", "t2", "rr"]), E(14, .5, mot("clears it by ≈ 3 ft"), 1480, 960), E(14, .72, mot("gone"), 760, 620), E(14, .8, doodle("choc"), 1740, 880, 1.3)]),
 ([15, 16, 17], [E(15, .1, bonhomme(True, "bas"), 380, 600, 1.5), E(15, .5, mot("state police · sgt. chavez"), 380, 850), E(16, .05, buisson(), 980, 640, 1.4, fume=True), E(16, .5, mot("still smoldering"), 980, 890),
              E(17, .3, marques(), 1540, 600, 1.3), E(17, .65, mot("four impressions"), 1540, 860), E(17, .9, doodle("choc"), 1740, 880, 1.3)]),
 ([18, 19, 20, 21], [E(18, 0, bonhomme(False, "bas", "neutre"), 330, 520, 1.4), E(18, .2, mot("army captain"), 330, 760), E(18, .55, bonhomme(False, "bas", "neutre"), 700, 520, 1.4), E(18, .65, mot("fbi agent"), 700, 760),
              E(19, .2, dossier(), 1420, 380, 1.3), E(19, .5, mot("air force · project blue book"), 1420, 590), E(20, .3, fusee(), 1150, 840, 1.0, id="fus"), E(20, .7, gros("?", "#111", 150), 1330, 800),
              E(21, .4, croix(), 1150, 840, 1.2), E(21, .6, mot("white sands: no tests"), 1640, 940)]),
 ([22, 23, 24], [E(22, .1, gros("hoax?", "#111", 120), 400, 280), E(22, .5, ballon(), 400, 600, 1.3, vers=(0, -40)), E(22, .7, mot("“a candle in a balloon”"), 430, 900),
              E(23, .2, bonhomme(False, "bas", "rien", "?"), 880, 620, 1.2), E(23, .3, bonhomme(False, "bas", "rien", "?"), 1040, 620, 1.2), E(23, .4, bonhomme(False, "bas", "rien", "?"), 1200, 620, 1.2), E(23, .6, mot("no student came forward"), 1040, 880),
              E(24, .15, dossier(), 1620, 420, 1.5), E(24, .82, tampon("UNKNOWN"), 1620, 440, 1, son="tampon"), E(24, .95, doodle("hausse"), 1740, 880, 1.3)]),
]
CSS = """*{margin:0;padding:0;box-sizing:border-box}html,body{width:1920px;height:1080px;overflow:hidden;background:#fff;font-family:'Trebuchet MS',Verdana,Arial,sans-serif}
#root{position:relative;width:1920px;height:1080px;overflow:hidden;background:#fff}
.page{position:absolute;inset:0;opacity:0}.el{position:absolute;opacity:0}
.titre{position:absolute;left:0;right:0;top:34px;text-align:center;font:800 54px 'Trebuchet MS',Verdana,sans-serif;color:#111}
.titre b{display:inline-block;background:#111;color:#fff;border-radius:50%;width:74px;height:74px;line-height:74px;margin-right:18px}
.mot{background:#ffd84d;color:#111;font:800 46px 'Trebuchet MS',Verdana,sans-serif;padding:8px 22px;border-radius:10px;white-space:nowrap}
.mot.gris{background:#eceff1}.gros{font:900 150px 'Trebuchet MS',Verdana,sans-serif;white-space:nowrap;letter-spacing:4px}
.tampon{border:12px solid #e53935;color:#e53935;font:900 84px 'Courier New',monospace;padding:10px 30px;letter-spacing:6px;white-space:nowrap;background:rgba(255,255,255,.6)}"""
html, js, n = [], [], 0
for k, (phs, els) in enumerate(PAGES):
    deb = 0 if k == 0 else T0[phs[0]] - .08; fin = TOTAL if k == len(PAGES) - 1 else T0[PAGES[k + 1][0][0]] - .08
    ids, corps = {}, []
    for p, f, h, x, y, s, o in els:
        ta = T0[p] + f * DU[p]
        if h is None:
            cible = ids[o.get("feu") or o.get("envol")]
            for c in o.get("cache", []): js.append(f'tl.to("#{ids[c]}",{{opacity:0,duration:.15}},{ta:.2f});')
            if "feu" in o:
                js.append(f'tl.to("#{cible} .feu",{{opacity:1,duration:.15}},{ta:.2f});tl.fromTo("#{cible} .feu",{{scaleY:.8}},{{scaleY:1.2,transformOrigin:"50% 0%",duration:.1,repeat:60,yoyo:true,immediateRender:false}},{ta:.2f});tl.fromTo("#{cible}",{{x:0}},{{x:8,duration:.06,repeat:20,yoyo:true,immediateRender:false}},{ta:.2f});')
            else:
                d = DU[p]; js.append(f'tl.to("#{cible}",{{y:-330,duration:{d*.3:.2f},ease:"power1.inOut"}},{ta:.2f});tl.to("#{cible}",{{x:460,y:-350,duration:{d*.3:.2f},ease:"power1.inOut"}},{ta+d*.32:.2f});tl.to("#{cible}",{{x:1400,y:-700,scale:{s*.3:.2f},duration:{d*.28:.2f},ease:"power2.in"}},{ta+d*.64:.2f});')
            continue
        n += 1; i = f"e{n}"; ids[o.get("id", i)] = i; SONS.append((ta, o.get("son", "pop")))
        corps.append(f'<div id="{i}" class="el" style="left:{x}px;top:{y}px">{h}</div>')
        js.append(f'gsap.set("#{i}",{{xPercent:-50,yPercent:-50,scale:{s*.5:.2f}}});tl.to("#{i}",{{opacity:1,scale:{s},duration:.3,ease:"back.out(2.2)"}},{ta:.2f});')
        if "vers" in o: js.append(f'tl.to("#{i}",{{x:{o["vers"][0]},y:{o["vers"][1]},duration:{max(1.2, DU[p]*1.1):.2f},ease:"power1.out"}},{ta+.1:.2f});')
        if o.get("secoue"): js.append(f'tl.fromTo("#{i}",{{rotation:-4}},{{rotation:4,duration:.07,repeat:13,yoyo:true,immediateRender:false}},{ta+.3:.2f});')
        if o.get("pulse"): js.append(f'tl.fromTo("#{i}",{{rotation:0}},{{rotation:40,duration:.5,repeat:5,yoyo:true,immediateRender:false}},{ta+.3:.2f});')
        if o.get("tourne"): js.append(f'tl.fromTo("#{i} .aig",{{rotation:0}},{{rotation:360,svgOrigin:"0 0",duration:1.4,ease:"power1.inOut",immediateRender:false}},{ta+.2:.2f});')
        if o.get("fume"): js.append(f'tl.fromTo("#{i} .fum",{{y:20,opacity:0}},{{y:-30,opacity:1,duration:.9,repeat:5,immediateRender:false}},{ta+.2:.2f});')
        for c in o.get("cache", []): js.append(f'tl.to("#{ids[c]}",{{opacity:0,duration:.15}},{ta:.2f});')
    html.append(f'<div id="pg{k}" class="page clip" data-start="{deb:.2f}" data-duration="{fin-deb:.2f}" data-track-index="{k%2}"><div class="titre"><b>1</b>the socorro landing · 1964</div>{"".join(corps)}</div>')
    js.append(f'tl.set("#pg{k}",{{opacity:1}},{deb:.2f});' + (f'tl.set("#pg{k}",{{opacity:0}},{fin:.2f});' if k < len(PAGES) - 1 else ""))
doc = (f'<!doctype html><html lang="en"><head><meta charset="UTF-8"/><meta name="viewport" content="width=1920, height=1080"/><script src="node_modules/gsap/dist/gsap.min.js"></script><style>{CSS}</style></head><body>'
       f'<div id="root" data-composition-id="main" data-start="0" data-duration="{TOTAL:.2f}" data-width="1920" data-height="1080" data-fps="24">' + "\n".join(html) +
       f'<audio id="voix" class="clip" data-start="0" data-duration="{TOTAL:.2f}" data-track-index="4" src="voix.wav"></audio></div><script>const tl=gsap.timeline({{paused:true}});\n' + "\n".join(js) +
       '\nwindow.__timelines=window.__timelines||{};window.__timelines["main"]=tl;tl.seek(0);</script></body></html>')

# ---------- le son : voix + bruitages + musique d'origine (synthèse, aucun échantillon repris) ----------
rng = np.random.default_rng(7); N = len(audio); piste = np.zeros(N + SR * 2, dtype=np.float32)
def pose(t, x, v=1.0):
    i = int(t * SR); piste[i:i + len(x)] += (x * v).astype(np.float32)
def env(n, d): return np.exp(-np.arange(n) / (SR * d))
def pop():
    n = int(SR * .07); f = np.linspace(700, 1500, n); return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, .018)
def coup(f0=62, d=.09, long=.35):
    n = int(SR * long); f = f0 * (1 + 1.5 * env(n, .02)); return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, d)
def bruit(long, grave=.985):
    x = rng.standard_normal(int(SR * long)); y = np.zeros_like(x); a = 0.0
    for i in range(len(x)): a = grave * a + (1 - grave) * x[i]; y[i] = a
    return y / (np.abs(y).max() + 1e-9)
ROAR = bruit(1.0) * np.hanning(int(SR * 1.0))
for tt, typ in SONS:
    if typ == "pop": pose(tt, pop(), .10)
    elif typ == "thump": pose(tt, coup(), .55)
    elif typ == "roar": pose(tt, ROAR, .5); pose(tt, coup(48, .2, .8), .35)
    elif typ == "tampon": pose(tt, coup(80, .05, .25), .7); pose(tt, bruit(.05, .5) * env(int(SR * .05), .01), .25)
# musique : 84 battements par minute, grosse caisse feutrée, charleston discret, nappe de quatre accords
bpm = 84; bt = 60 / bpm; accords = [(220.0, 261.63, 329.63), (174.61, 220.0, 261.63), (130.81, 164.81, 196.0), (196.0, 246.94, 293.66)]
mus = np.zeros_like(piste); nb = int(TOTAL / bt) + 2
chl = bruit(.04, .2) * env(int(SR * .04), .008)
for b in range(nb):
    i = int(b * bt * SR)
    if b % 2 == 0: k = coup(52, .12, .4); mus[i:i + len(k)] += k[:len(mus) - i] * .5
    j = int((b + .5) * bt * SR)
    if j + len(chl) < len(mus): mus[j:j + len(chl)] += chl * .10
    if b % 4 == 0:
        n = int(SR * bt * 4); tps = np.arange(n) / SR; e = np.minimum(1, tps / .6) * np.minimum(1, (n / SR - tps) / .8)
        x = sum(np.sin(2 * np.pi * f * tps) + .3 * np.sin(2 * np.pi * 2 * f * tps) for f in accords[(b // 4) % 4]) * e / 3
        m = min(n, len(mus) - i); mus[i:i + m] += x[:m] * .22
fin_m = np.ones_like(mus); q = int(SR * 1.5); fin_m[N - q:N] = np.linspace(1, 0, q); fin_m[N:] = 0
mixe = audio + piste[:N] + (mus * fin_m)[:N] * .16
mixe = mixe / max(1.0, np.abs(mixe).max() / .97)
sf.write(os.path.join(ICI, "voix.wav"), mixe.astype(np.float32), SR)
open(os.path.join(ICI, "index.html"), "w", encoding="utf-8").write(doc)
print(f"{TOTAL:.1f} s, {len(PH)} phrases, {len(SONS)} éléments, soit un élément toutes les {TOTAL/len(SONS):.1f} s")
