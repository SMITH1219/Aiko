# -*- coding: utf-8 -*-
"""Fabrique le film complet de la vidéo n° 1 (affaire de Socorro, 1964) pour HyperFrames.
Un plan par paragraphe du récit, calé sur la durée réelle de la voix (temps.json). Dessins originaux, en code.
Usage : python3 build.py   (écrit index.html à côté ; rendu : npx hyperframes render --fps 24)"""
import json, os
ICI = os.path.dirname(os.path.abspath(__file__))
T = json.load(open(os.path.join(ICI, "..", "temps.json"), encoding="utf-8"))
P, TOTAL = T["parties"], T["total"]
W, H = 2200, 1240

# ---------- briques de dessin ----------
def ciel(kind):
    return f'<rect width="{W}" height="{H}" fill="url(#g{kind})"/>'
def etoiles(p, n=26, seed=3):
    import random; r = random.Random(seed); s = "".join(f'<circle cx="{r.randint(20, W-20)}" cy="{r.randint(20, 560)}" r="{r.choice([1.2, 1.5, 1.8, 2.2])}"/>' for _ in range(n))
    return f'<g id="{p}st" fill="#dbe9ff" opacity=".9">{s}</g>'
def desert(p, kind="Dusk", sol=True):
    nuit = kind == "Night"; c1, c2, c3 = ("#1a1626", "#0f0c14", "#07060a") if nuit else ("#3b2a3a", "#241a22", "#120d12")
    s = ciel(kind) + etoiles(p, 34 if nuit else 14)
    s += f'<g id="{p}far"><path d="M-100 760 L160 640 L320 700 L540 590 L800 700 L1030 620 L1300 720 L1550 610 L1800 700 L2300 630 V{H} H-100Z" fill="{c1}"/></g>'
    s += f'<g id="{p}hill"><path d="M-100 860 C140 770 320 830 560 780 S1000 720 1220 800 S1700 740 2300 820 V{H} H-100Z" fill="{c2}"/></g>'
    if sol:
        s += f'<g id="{p}gr"><path d="M-100 960 C300 920 800 950 1200 930 S1800 950 2300 930 V{H} H-100Z" fill="{c3}"/><g fill="{c3}"><path d="M200 950 l10 -70 l8 30 l10 -52 l10 92z"/><path d="M1780 940 l12 -84 l9 38 l11 -60 l12 106z"/><path d="M1020 946 l8 -46 l8 20 l8 -34 l8 60z"/><path d="M620 952 l7 -40 l7 16 l7 -30 l7 54z"/></g></g>'
    return s
def voiture(p, i="car", x=300, y=905, s=1, phare=True):
    ph = f'<path d="M286 52 L640 20 L640 96Z" fill="#ffe9a8" opacity=".16"/>' if phare else ""
    return (f'<g id="{p}{i}" transform="translate({x} {y}) scale({s})"><path d="M0 60 L18 22 Q26 6 46 6 L170 6 Q196 6 214 26 L262 34 Q286 38 286 60 L286 78 L0 78Z" fill="#06080c"/>'
            f'<rect x="92" y="-6" width="44" height="12" rx="4" fill="#0a0d12"/><circle id="{p}{i}g" cx="114" cy="-2" r="7" fill="#ff3b30"/><circle cx="62" cy="80" r="24" fill="#020304"/><circle cx="226" cy="80" r="24" fill="#020304"/>{ph}</g>')
def ovni(p, i="o", x=1100, y=700, s=1, pieds=2, marque=True, flamme=False):
    pp = {2: [(-70, 40), (70, 40)], 4: [(-95, 30), (-40, 50), (40, 50), (95, 30)], 0: []}[pieds]
    legs = "".join(f'<path d="M{a} {b} L{a*1.25:.0f} 150" stroke="#9aa3ad" stroke-width="7" stroke-linecap="round"/><ellipse cx="{a*1.25:.0f}" cy="152" rx="16" ry="5" fill="#7b838c"/>' for a, b in pp)
    m = '<g stroke="#b3261e" stroke-width="5" fill="none"><path d="M-14 12 L0 -14 L14 12"/><path d="M-18 20 H18"/></g>' if marque else ""
    f = (f'<g id="{p}{i}f" opacity="0"><ellipse cx="0" cy="170" rx="46" ry="120" fill="url(#gFeu)"/><ellipse cx="0" cy="120" rx="16" ry="44" fill="#cfeaff"/></g>') if flamme else ""
    return (f'<g id="{p}{i}" transform="translate({x} {y}) scale({s})">{f}{legs}<ellipse cx="0" cy="0" rx="170" ry="100" fill="url(#gOeuf)"/>'
            f'<ellipse cx="-50" cy="-42" rx="70" ry="22" fill="#fff" opacity=".35"/>{m}</g>')
def perso(x, y, h=60, c="#e9eef2"):
    return f'<g transform="translate({x} {y})"><circle cx="0" cy="{-h}" r="{h*.17:.0f}" fill="{c}"/><rect x="{-h*.2:.0f}" y="{-h*.8:.0f}" width="{h*.4:.0f}" height="{h*.8:.0f}" rx="{h*.12:.0f}" fill="{c}"/></g>'
def cabane(p, x, y, s=1):
    return f'<g id="{p}sh" transform="translate({x} {y}) scale({s})"><rect x="-60" y="-80" width="120" height="80" fill="#0b090c"/><path d="M-72 -80 L0 -118 L72 -80Z" fill="#08070a"/><rect x="-14" y="-52" width="28" height="52" fill="#050406"/></g>'
def scene(p, inner, dx=-140, dy=-80):
    return f'<svg id="{p}cam" width="{W}" height="{H}" viewBox="0 0 {W} {H}" style="left:{dx}px;top:{dy}px">{inner}</svg><div class="vignette"></div>'
def sol_dessus(p):
    return (f'<rect width="{W}" height="{H}" fill="#6b4a2f"/><g opacity=".5" stroke="#4a3220" stroke-width="3" fill="none"><path d="M0 300 C500 260 900 340 1400 290 S2000 320 2200 280"/><path d="M0 820 C600 780 1000 870 1500 810 S2000 850 2200 800"/><path d="M0 560 C400 600 1100 520 1600 580 S2000 560 2200 590"/></g>'
            f'<g fill="#553a24" opacity=".8"><circle cx="300" cy="220" r="26"/><circle cx="1900" cy="300" r="34"/><circle cx="420" cy="980" r="30"/><circle cx="1750" cy="1020" r="22"/><circle cx="1100" cy="160" r="18"/></g>')
MARQUES = [(830, 470), (1400, 440), (790, 800), (1450, 830)]
def marques(p):
    return "".join(f'<ellipse id="{p}k{i}" cx="{x}" cy="{y}" rx="52" ry="24" fill="#2a1a10" transform="rotate({a} {x} {y})"/>' for i, ((x, y), a) in enumerate(zip(MARQUES, (-18, 22, 12, -24))))
def carton(p, i, txt, x=150, y=None, bas=190, cls="carton"):
    pos = f"left:{x}px;bottom:{bas}px" if y is None else f"left:{x}px;top:{y}px"
    return f'<div id="{p}{i}" class="{cls}" style="{pos}">{txt}</div>'
def fond(c="#0b1017"):
    return f'<div class="fd" style="background:{c}"></div>'

# ---------- les plans : chaque fonction rend (html, [animations]) ; t = secondes depuis le début du plan ----------
# animation = (sélecteur, "to"|"ft", props_départ|None, props_arrivée, durée, t, ease)
def A(sel, to, d, t, ease="power2.out", frm=None): return (sel, frm, to, d, t, ease)
def cam(d, a=1.0, b=1.1, x=0, y=0, o="50% 55%"): return ("cam", f"scale:{a},x:0,y:0", f"scale:{b},x:{x},y:{y},transformOrigin:'{o}'", d, 0, "none")
def app(i, t, d=.8, y=14): return (i, f"opacity:0,y:{y}", "opacity:1,y:0", d, t, "power2.out")
def dis(i, t, d=.6): return (i, None, "opacity:0", d, t, "power1.in")

def p_ouverture(p, d):
    h = scene(p, desert(p) + f'<ellipse id="{p}halo" cx="1500" cy="700" rx="420" ry="220" fill="url(#gLueur)" opacity="0"/>'
              f'<g id="{p}fl" opacity="0"><ellipse cx="0" cy="-90" rx="16" ry="150" fill="#ffb86b" opacity=".35"/><ellipse cx="0" cy="0" rx="62" ry="62" fill="url(#gFeu)"/><ellipse cx="0" cy="0" rx="14" ry="20" fill="#fff"/></g>' + voiture(p))
    h += carton(p, "c", "SOCORRO, NEW MEXICO<br>APRIL 24, 1964 &nbsp;·&nbsp; 5:50 PM")
    a = [cam(d, 1, 1.12, -70, -30, "65% 55%"), ("far", "x:0", "x:26", d, 0, "none"), ("gr", "x:0", "x:-70", d, 0, "none"),
         ("car", "x:300,y:905", "x:470,y:905", 9, 0, "power1.out"), ("carg", "opacity:1", "opacity:.15,repeat:40,yoyo:true", .45, 0, "sine.inOut"),
         app("c", .9), dis("c", 7.5), ("fl", "x:1620,y:-60,scale:.7,opacity:0", "x:1480,y:120,scale:.9,opacity:1", 1.2, 8.2, "power1.in"),
         A("fl", "x:1500,y:690,scale:1.25", 6.2, 9.4, "power1.in"), A("halo", "opacity:.9", 2.2, 13.6, "power2.in"), A("fl", "opacity:0", .6, 15.6),
         A("halo", "opacity:.35", 2.4, 16.0, "sine.inOut"), A("car", "x:900", 3.6, 15.4, "power2.in")]
    return h, a

def p_traces(p, d, titre="AIR FORCE &nbsp;·&nbsp; FBI<br>BURN MARKS AND IMPRESSIONS", fumee=False, trapeze=False):
    inner = sol_dessus(p) + f'<ellipse cx="1120" cy="640" rx="330" ry="250" fill="url(#gBrule)"/>' + marques(p)
    if trapeze:
        pts = " ".join(f"{x},{y}" for x, y in (MARQUES[0], MARQUES[1], MARQUES[3], MARQUES[2]))
        inner += f'<polygon id="{p}tz" points="{pts}" fill="none" stroke="#ffe9a8" stroke-width="4" stroke-dasharray="14 12" opacity="0"/><g id="{p}ft" opacity="0"><path d="M790 930 H1450" stroke="#fff" stroke-width="3"/><text x="1120" y="985" text-anchor="middle" class="svgm">BURNED BRUSH · ABOUT 10 FT ACROSS</text></g>'
    if fumee:
        inner += "".join(f'<circle id="{p}s{i}" cx="{x}" cy="{y}" r="{r}" fill="#d9d2c7" opacity="0"/>' for i, (x, y, r) in enumerate([(980, 600, 46), (1180, 700, 58), (1280, 560, 40)]))
    inner += f'<rect width="{W}" height="{H}" fill="#000" opacity=".5"/><ellipse id="{p}bm" cx="1100" cy="620" rx="520" ry="400" fill="url(#gTorche)"/>'
    inner += "".join(f'<g id="{p}r{i}" opacity="0" stroke="#39e6d6" stroke-width="4" fill="none"><circle cx="{x}" cy="{y}" r="74"/><path d="M{x-96} {y} h34 M{x+62} {y} h34 M{x} {y-96} v34 M{x} {y+62} v34"/></g>' for i, (x, y) in enumerate(MARQUES))
    h = scene(p, inner) + f'<div id="{p}fx" class="fd" style="background:#fff;opacity:0"></div>' + carton(p, "c", titre)
    a = [cam(d, 1.16, 1.0, 0, 0, "50% 50%"), ("bm", "x:-300,y:-80", "x:380,y:140", d * .55, 0, "sine.inOut"), A("bm", "x:60,y:20", d * .4, d * .58, "sine.inOut"), app("c", .8), dis("c", min(6.5, d - 1.5))]
    t0 = d * .45
    for i in range(4):
        a += [(f"r{i}", "opacity:0,scale:.6", f"opacity:1,scale:1,transformOrigin:'{MARQUES[i][0]}px {MARQUES[i][1]}px'", .3, t0 + i * (d * .11), "back.out(2)")]
    a += [("fx", "opacity:0", "opacity:.8", .06, t0 - .3, "none"), A("fx", "opacity:0", .45, t0 - .24)]
    if trapeze: a += [A("tz", "opacity:.9", .9, d * .5), A("ft", "opacity:1", .8, d * .74)]
    if fumee:
        for i in range(3): a += [(f"s{i}", "opacity:0,y:0,scale:.6", "opacity:.32,y:-150,scale:1.9,transformOrigin:'50% 50%',repeat:3,repeatDelay:.2", d / 4.2, i * .9, "sine.out")]
    return h, a

def p_dossier(p, d, titre="PROJECT BLUE BOOK", sous="CASE FILE · SOCORRO, N.M.", tampon="UNKNOWN", note=None, t_tampon=None, lignes=9):
    li = "".join(f'<div class="ligne" style="width:{w}%"></div>' for w in [92, 78, 88, 64, 90, 72, 84, 58, 80, 70, 86][:lignes])
    h = fond("#101820") + f'<div id="{p}d2" class="dossier" style="left:140px;top:110px;background:#d8ccb2"><h2>F.B.I.</h2>{li}</div>'
    h += f'<div id="{p}d1" class="dossier" style="left:540px;top:50px"><h2>{titre}</h2><div class="m2">{sous}</div>{li}<div id="{p}tp" class="tampon" style="left:120px;top:560px">{tampon}</div></div>'
    if note: h += f'<div id="{p}n" class="note" style="left:1370px;top:360px">{note}</div>'
    tt = t_tampon if t_tampon is not None else d * .8
    a = [("d1", "y:900,rotation:9", "y:0,rotation:3", 1.1, .1, "power3.out"), ("d2", "x:-900,rotation:-14", "x:0,rotation:-5", 1.0, min(4, d * .3), "power3.out"),
         A("d1", "scale:1.05", max(1, d - 1.4), 1.3, "none"), ("tp", "opacity:0,scale:2.4", "opacity:.92,scale:1", .22, tt, "power4.in")]
    if note: a += [app("n", min(d * .45, tt + 1.0))]
    return h, a

def p_titre(p, d, gros, petit, kind="Night", obj=False):
    inner = desert(p, kind) + (ovni(p, "o", 1560, 300, .32, 0, False) if obj else "")
    h = scene(p, inner) + f'<div id="{p}g" class="gros">{gros}</div><div id="{p}pt" class="petit">{petit}</div>'
    a = [cam(d, 1.1, 1.0, 0, 0, "50% 60%"), ("st", "opacity:.4", "opacity:1,repeat:5,yoyo:true", d / 6, 0, "sine.inOut"), ("g", "opacity:0,scale:1.1", "opacity:1,scale:1", 1.4, min(1.6, d * .2), "power2.out"), app("pt", min(3.0, d * .5))]
    if obj: a += [("o", "x:1560,y:300,opacity:.9", "x:1900,y:120,opacity:0", d * .8, .4, "power1.in")]
    return h, a

def p_fiche(p, d):
    h = scene(p, desert(p) + '<path d="M-100 990 H2300" stroke="#3a2c2c" stroke-width="10" stroke-dasharray="70 50"/>' + voiture(p, "car", 200, 905, 1.25))
    h += f'<div id="{p}f" class="fiche" style="right:150px;top:170px"><div class="ft">SOCORRO POLICE DEPARTMENT</div><div class="fn">LONNIE ZAMORA</div><div class="fl">SERGEANT</div><div class="fl">AGE &nbsp;31</div><div class="fl">ON PATROL &nbsp;·&nbsp; ALONE</div></div>'
    a = [cam(d, 1.0, 1.08, -40, -10), ("gr", "x:0", "x:-260", d, 0, "none"), ("hill", "x:0", "x:-110", d, 0, "none"), ("far", "x:0", "x:-40", d, 0, "none"),
         ("carg", "opacity:1", "opacity:.15,repeat:30,yoyo:true", .45, 0, "sine.inOut"), ("f", "opacity:0,x:60", "opacity:1,x:0", 1.0, 1.0, "power2.out"),
         ("car", "x:200,y:905", "x:330,y:905", d, 0, "sine.inOut")]
    return h, a

def p_flamme_sw(p, d):
    inner = desert(p) + cabane(p, 1500, 880, 1.1) + f'<ellipse id="{p}halo" cx="1500" cy="640" rx="500" ry="300" fill="url(#gLueur)" opacity="0"/><g id="{p}fl" transform="translate(1500 500)" opacity="0"><ellipse cx="0" cy="0" rx="80" ry="80" fill="url(#gFeu)"/></g>' + voiture(p, "car", 260, 905)
    h = scene(p, inner) + carton(p, "c", "TO THE SOUTHWEST<br>A DYNAMITE SHACK", 1180, None, 300)
    a = [cam(d, 1.0, 1.14, -150, -50, "70% 60%"), A("fl", "opacity:1", .5, .8), ("fl", "scale:.8", "scale:1.2,transformOrigin:'50% 50%',repeat:9,yoyo:true", .5, .8, "sine.inOut"), A("halo", "opacity:.8", 1.5, 1.0),
         app("c", 4.0), A("fl", "opacity:0", 1.0, d * .62), A("halo", "opacity:.2", 1.5, d * .62), ("car", "x:260,y:905", "x:760,y:905", d * .45, d * .5, "power2.in"),
         ("carg", "opacity:1", "opacity:.15,repeat:30,yoyo:true", .45, 0, "sine.inOut")]
    return h, a

def p_crete(p, d):
    inner = ciel("Dusk") + etoiles(p, 12) + f'<g id="{p}far"><path d="M-100 700 L300 600 L700 680 L1100 590 L1600 690 L2300 610 V{H} H-100Z" fill="#3b2a3a"/></g>'
    inner += f'<g id="{p}rav"><path d="M700 900 C1000 860 1300 980 1700 900 S2100 860 2300 880 V{H} H700Z" fill="#1a1318"/>' + ovni(p, "o", 1620, 850, .3, 2, False) + f'<ellipse id="{p}gl" cx="1620" cy="840" rx="150" ry="70" fill="url(#gBlanc)" opacity="0"/></g>'
    inner += f'<g id="{p}cr"><path d="M-100 {H} L-100 900 C200 760 520 700 820 800 C960 850 1000 1000 1100 {H}Z" fill="#0d0a0e"/></g>' + voiture(p, "car", 60, 800, .9)
    h = scene(p, inner) + carton(p, "c", "FIRST THOUGHT:<br>AN OVERTURNED WHITE CAR", 1050, None, 260)
    a = [cam(d, 1.0, 1.22, -260, -90, "74% 68%"), ("car", "x:60,y:800,rotation:-14", "x:520,y:690,rotation:-6", d * .45, 0, "power1.out"), ("carg", "opacity:1", "opacity:.15,repeat:26,yoyo:true", .45, 0, "sine.inOut"),
         A("gl", "opacity:.9", 1.2, d * .42), ("gl", "scale:1", "scale:1.25,transformOrigin:'50% 50%',repeat:5,yoyo:true", .8, d * .42, "sine.inOut"), app("c", d * .66)]
    return h, a

def p_distance(p, d):
    inner = ciel("Dusk") + f'<path d="M-100 900 C400 860 900 900 1300 880 S1900 900 2300 880 V{H} H-100Z" fill="#120d12"/>' + voiture(p, "car", 150, 822, .8, False) + ovni(p, "o", 1820, 820, .34, 2, False)
    inner += (f'<g id="{p}m1" opacity="0"><path d="M300 620 H1820 M300 600 v40 M1820 600 v40" stroke="#ffe9a8" stroke-width="5" fill="none"/><text x="1060" y="590" text-anchor="middle" class="svgt">150 – 200 YARDS</text><text x="1060" y="670" text-anchor="middle" class="svgm">ONE SOURCE</text></g>'
              f'<g id="{p}m2" opacity="0"><path d="M300 430 H1560 M300 410 v40 M1560 410 v40" stroke="#39e6d6" stroke-width="5" fill="none"/><text x="930" y="400" text-anchor="middle" class="svgt" style="fill:#39e6d6">ABOUT 800 FEET</text><text x="930" y="480" text-anchor="middle" class="svgm">ANOTHER SOURCE</text></g>')
    h = scene(p, inner) + f'<div id="{p}g" class="gros" style="top:110px;font-size:64px">HOW FAR AWAY WAS IT?</div>' + carton(p, "c", "OPEN DESERT &nbsp;·&nbsp; LATE IN THE DAY", 150, None, 110)
    a = [cam(d, 1.06, 1.0), app("g", .3), ("m1", "opacity:0,scaleX:.2", "opacity:1,scaleX:1,transformOrigin:'300px 620px'", 1.0, d * .28, "power2.out"), ("m2", "opacity:0,scaleX:.2", "opacity:1,scaleX:1,transformOrigin:'300px 430px'", 1.0, d * .42, "power2.out"), app("c", d * .58)]
    return h, a

def p_objet(p, d, figures=True, txt="WHITISH &nbsp;·&nbsp; LIKE ALUMINUM &nbsp;·&nbsp; OVAL", gros_plan=False):
    inner = desert(p) + f'<ellipse cx="1150" cy="930" rx="420" ry="40" fill="#000" opacity=".35"/>' + ovni(p, "o", 1150, 770, 1.0, 2, False)
    if figures: inner += f'<g id="{p}fg" opacity="0">{perso(820, 925, 62)}<g id="{p}f2">{perso(905, 925, 58)}</g></g>'
    h = scene(p, inner) + carton(p, "c", txt)
    a = [cam(d, 1.25 if gros_plan else 1.0, 1.42 if gros_plan else 1.16, 40 if gros_plan else -30, -40, "48% 72%" if gros_plan else "55% 65%"), ("far", "x:0", "x:30", d, 0, "none"), app("c", 1.6)]
    if figures: a += [A("fg", "opacity:1", .8, 0.2 if gros_plan else d * .5), ("f2", "y:0", "y:-16", .18, (d * .7 if gros_plan else d * .86), "power2.out"), A("f2", "y:0", .25, (d * .7 if gros_plan else d * .86) + .2, "bounce.out")]
    return h, a

def p_liste(p, d, titre, items, coul="#101820"):
    """items : (texte, classe) ; classes : ok, non, q, barre, n"""
    li = "".join(f'<div id="{p}i{i}" class="li {c}">{t}</div>' for i, (t, c) in enumerate(items))
    h = fond(coul) + f'<div id="{p}bg" class="trame"></div><div id="{p}h" class="lt">{titre}</div><div class="lis">{li}</div>'
    a = [("bg", "x:0,y:0", "x:-120,y:-60", d, 0, "none"), app("h", .2)]
    pas = max(.9, (d - 2.0) / max(1, len(items)))
    for i in range(len(items)): a += [(f"i{i}", "opacity:0,x:-50", "opacity:1,x:0", .6, .9 + i * pas, "power2.out")]
    return h, a

def p_radio(p, d, l1, l2, ballon=False):
    barres = "".join(f'<rect id="{p}b{i}" x="{300 + i*27}" y="500" width="14" height="80" rx="6" fill="#39e6d6"/>' for i in range(48))
    b = f'<g id="{p}bl" opacity="0" transform="translate(1500 760)"><ellipse cx="0" cy="-90" rx="80" ry="96" fill="none" stroke="#ffb347" stroke-width="7"/><path d="M-14 4 L14 4 L8 34 L-8 34Z" fill="#ffb347"/><path d="M0 34 v70" stroke="#ffb347" stroke-width="4"/></g>' if ballon else ""
    h = fond("#07111c") + f'<svg width="1920" height="1080" viewBox="0 0 1920 1080" id="{p}cam"><circle cx="960" cy="540" r="430" fill="none" stroke="#12314a" stroke-width="3"/><circle id="{p}rg" cx="960" cy="540" r="300" fill="none" stroke="#1d4a6e" stroke-width="3"/>{barres}{b}</svg>'
    h += f'<div class="rtop">SOCORRO POLICE &nbsp;·&nbsp; RADIO</div><div id="{p}l1" class="rl1">{l1}</div><div id="{p}l2" class="rl2">{l2}</div>'
    a = [("rg", "scale:.6,opacity:.9", "scale:1.5,opacity:0,transformOrigin:'960px 540px',repeat:5", d / 6, 0, "power1.out"), app("l1", .7), app("l2", min(d * .5, 4.2))]
    import random; r = random.Random(len(l1))
    for i in range(48): a += [(f"b{i}", "scaleY:.2", f"scaleY:{r.uniform(.6, 2.6):.2f},transformOrigin:'50% 50%',repeat:{int(d/0.5)},yoyo:true", r.uniform(.22, .5), 0, "sine.inOut")]
    if ballon: a += [("bl", "opacity:0,y:820", "opacity:1,y:760", 1.2, d * .5, "power2.out"), A("bl", "y:730", max(1, d * .4), d * .5 + 1.2, "sine.inOut")]
    return h, a

def p_depart_feu(p, d, d_fuite):
    inner = desert(p) + f'<ellipse id="{p}lu" cx="1150" cy="930" rx="520" ry="120" fill="url(#gLueur)" opacity="0"/>' + ovni(p, "o", 1150, 770, 1.0, 2, True, True) + voiture(p, "car", 120, 940, 1.0, False) + f'<g id="{p}ru">{perso(520, 1010, 96, "#0a0a0e")}</g>'
    inner += "".join(f'<text id="{p}t{i}" x="{700 + i*150}" y="{560 - i*30}" class="svgt" opacity="0" style="fill:#ffe9a8">THUMP</text>' for i in range(3))
    h = scene(p, inner) + carton(p, "c", "BLUE AND ORANGE FLAME<br>NO SMOKE, BY HIS ACCOUNT")
    tf = d * .42
    a = [cam(d + d_fuite, 1.0, 1.18, -20, -60, "58% 70%")]
    for i in range(3): a += [(f"t{i}", "opacity:0,scale:1.6", "opacity:1,scale:1,transformOrigin:'50% 50%'", .18, d * .2 + i * .55, "power3.in"), dis(f"t{i}", d * .2 + i * .55 + .5, .3)]
    a += [A("of", "opacity:1", .4, tf), ("of", "scaleY:.8", "scaleY:1.25,transformOrigin:'50% 0%',repeat:40,yoyo:true", .13, tf, "sine.inOut"), A("lu", "opacity:.95", .6, tf),
          ("o", "x:1150", "x:1156,repeat:60,yoyo:true", .07, tf, "none"), app("c", tf + 1.2), ("ru", "x:0", "x:-700", d_fuite + 1.2, d - .6, "power2.in")]
    return h, a

def p_insigne(p, d):
    c1 = '<svg width="360" height="300" viewBox="-180 -150 360 300"><g stroke="#b3261e" stroke-width="14" fill="none" stroke-linecap="round"><path d="M-90 100 L0 -110 L90 100"/><path d="M-50 -20 H50 M-66 30 H66 M-82 80 H82"/></g></svg>'
    c2 = '<svg width="360" height="300" viewBox="-180 -150 360 300"><g stroke="#b3261e" stroke-width="14" fill="none" stroke-linecap="round"><path d="M-100 0 A100 100 0 0 1 100 0"/><path d="M-110 60 H110"/></g></svg>'
    h = fond("#101820") + f'<div id="{p}h" class="lt">THE RED MARKING</div><div id="{p}a" class="carte" style="left:230px;top:300px">{c1}<div class="cl">ONE REVIEW OF THE FILE</div><div class="cs">inverted V, three bars</div></div>'
    h += f'<div id="{p}b" class="carte" style="left:1090px;top:300px">{c2}<div class="cl">EARLY UFO PUBLICATIONS</div><div class="cs">a different symbol</div></div><div id="{p}q" class="gros" style="top:430px;font-size:150px;color:#ffb347">?</div><div id="{p}n" class="petit" style="top:930px">NOBODY HAS SETTLED WHICH IS RIGHT</div>'
    a = [app("h", .2), ("a", "opacity:0,rotation:-8,y:80", "opacity:1,rotation:-2,y:0", .9, d * .34, "power3.out"), ("b", "opacity:0,rotation:8,y:80", "opacity:1,rotation:2,y:0", .9, d * .58, "power3.out"),
         ("q", "opacity:0,scale:.4", "opacity:1,scale:1", .5, d * .76, "back.out(2)"), app("n", d * .82), A("a", "scale:1.04", d * .5, d * .4, "none"), A("b", "scale:1.04", d * .4, d * .62, "none")]
    return h, a

def p_envol(p, d):
    inner = desert(p) + cabane(p, 1500, 925, 1.0) + f'<ellipse id="{p}lu" cx="900" cy="930" rx="420" ry="100" fill="url(#gLueur)" opacity=".8"/>' + ovni(p, "o", 900, 780, .7, 2, True, True)
    inner += f'<g id="{p}m" opacity="0"><path d="M1600 925 v-88 M1585 925 h30 M1585 837 h30" stroke="#ffe9a8" stroke-width="4"/><text x="1630" y="895" class="svgm">8 FT</text><text x="1450" y="760" class="svgm" style="fill:#39e6d6">CLEARS IT BY ABOUT 3 FT</text></g>'
    h = scene(p, inner) + carton(p, "c", "IT ROSE ABOUT 20 FEET, HE SAID")
    a = [cam(d, 1.0, 1.1, -60, -20, "60% 60%"), A("of", "opacity:1", .2, 0), ("of", "scaleY:.8", "scaleY:1.25,transformOrigin:'50% 0%',repeat:60,yoyo:true", .13, 0, "sine.inOut"),
         ("o", "x:900,y:780", "x:900,y:560", d * .3, .3, "power1.inOut"), app("c", .8), A("lu", "opacity:.2", d * .3, .3), A("o", "x:1500,y:700", d * .28, d * .36, "power1.inOut"), A("m", "opacity:1", .6, d * .5),
         A("o", "x:2500,y:560,scale:.4", d * .22, d * .68, "power2.in"), A("of", "opacity:0", .6, d * .86)]
    return h, a

def p_arrivee(p, d):
    inner = desert(p, "Night") + voiture(p, "car", 1300, 905, 1.0, False) + f'<g id="{p}c2">' + voiture(p, "v2", 0, 0, 1.1) + '</g>' + perso(1240, 985, 92, "#0a0a0e")
    h = scene(p, inner) + carton(p, "c", "STATE POLICE<br>SGT. SAM CHAVEZ ARRIVES")
    a = [cam(d, 1.0, 1.1, -40, -20), ("c2", "x:-500,y:915", "x:620,y:915", d * .45, .2, "power2.out"), ("v2g", "opacity:1", "opacity:.15,repeat:40,yoyo:true", .4, 0, "sine.inOut"),
         ("carg", "opacity:1", "opacity:.15,repeat:40,yoyo:true", .47, 0, "sine.inOut"), app("c", 1.2), ("st", "opacity:.5", "opacity:1,repeat:5,yoyo:true", d / 6, 0, "sine.inOut")]
    return h, a

def p_pieds(p, d):
    def c(n): return f'<svg width="560" height="420" viewBox="-280 -160 560 420"><defs></defs>{ovni(p, "x" + str(n), 0, 0, 1, n, False)}</svg>'
    h = fond("#101820") + f'<div id="{p}h" class="lt">ONE DETAIL DOES NOT MATCH</div><div id="{p}a" class="carte l" style="left:170px;top:260px">{c(2)}<div class="cl">TWO LEGS</div><div class="cs">Zamora\'s description, as quoted</div></div>'
    h += f'<div id="{p}b" class="carte l" style="left:1010px;top:260px">{c(4)}<div class="cl">FOUR LEGS</div><div class="cs">another account &nbsp;·&nbsp; fits the four marks</div></div>'
    a = [app("h", .2), ("a", "opacity:0,y:90", "opacity:1,y:0", .9, d * .22, "power3.out"), ("b", "opacity:0,y:90", "opacity:1,y:0", .9, d * .4, "power3.out"), A("a", "scale:1.03", d * .6, d * .3, "none"), A("b", "scale:1.03", d * .5, d * .45, "none")]
    return h, a

def p_enqueteurs(p, d):
    def carte(i, org, nom, role, x): return f'<div id="{p}{i}" class="fiche" style="left:{x}px;top:270px;width:700px"><div class="ft">{org}</div><div class="fn" style="font-size:54px">{nom}</div><div class="fl">{role}</div></div>'
    h = fond("#0d141c") + f'<div id="{p}bg" class="trame"></div><div id="{p}h" class="lt">THAT EVENING, AROUND SEVEN</div>' + carte("a", "U.S. ARMY &nbsp;·&nbsp; WHITE SANDS", "CAPT. RICHARD HOLDER", "REPORTED: NO EVIDENCE OF FRAUD", 170) + carte("b", "FEDERAL BUREAU OF INVESTIGATION", "AGENT ARTHUR BYRNES", "TOOK THE STATEMENT THAT NIGHT", 1050)
    h += f'<div id="{p}q" class="citation" style="top:690px">“NOT GIVEN TO FANTASY”<span>FBI MEMO, ON ZAMORA</span></div>'
    a = [("bg", "x:0,y:0", "x:-140,y:-70", d, 0, "none"), app("h", .2), ("a", "opacity:0,x:-80", "opacity:1,x:0", .8, d * .16, "power2.out"), ("b", "opacity:0,x:80", "opacity:1,x:0", .8, d * .3, "power2.out"), ("q", "opacity:0,scale:1.15", "opacity:1,scale:1", .7, d * .78, "power2.out")]
    return h, a

def p_frise(p, d, jalons, titre):
    n = len(jalons); xs = [320 + i * (1240 / max(1, n - 1)) for i in range(n)]
    pts = "".join(f'<g id="{p}j{i}" opacity="0"><circle cx="{x:.0f}" cy="540" r="18" fill="#ffb347"/><text x="{x:.0f}" y="480" text-anchor="middle" class="svgt">{a}</text><text x="{x:.0f}" y="620" text-anchor="middle" class="svgm">{b}</text><text x="{x:.0f}" y="668" text-anchor="middle" class="svgm">{c}</text></g>' for i, (x, (a, b, c)) in enumerate(zip(xs, jalons)))
    h = fond("#0d141c") + f'<div id="{p}h" class="lt">{titre}</div><svg id="{p}cam" width="1920" height="1080" viewBox="0 0 1920 1080"><path id="{p}ln" d="M200 540 H1720" stroke="#39e6d6" stroke-width="5"/>{pts}</svg>'
    a = [app("h", .2), ("ln", "scaleX:0", "scaleX:1,transformOrigin:'200px 540px'", d * .8, .3, "none"), ("cam", "scale:1", "scale:1.05,transformOrigin:'50% 50%'", d, 0, "none")]
    for i in range(n): a += [(f"j{i}", "opacity:0,y:20", "opacity:1,y:0", .6, .6 + i * (d * .72 / n), "power2.out")]
    return h, a

def p_carte(p, d):
    nm = '<path d="M620 160 H1300 V900 H800 V930 H620Z" fill="#12314a" stroke="#39e6d6" stroke-width="4"/>'
    pts = f'<g><circle cx="900" cy="560" r="14" fill="#ffb347"/><text x="930" y="548" class="svgt">SOCORRO</text></g><g id="{p}ws"><rect x="960" y="640" width="150" height="190" fill="none" stroke="#ffe9a8" stroke-width="4" stroke-dasharray="12 10"/><text x="1130" y="740" class="svgm">WHITE SANDS</text><text x="1130" y="786" class="svgm">MISSILE RANGE</text></g><text x="640" y="220" class="svgm" opacity=".7">NEW MEXICO (SCHEMATIC)</text>'
    h = fond("#07111c") + f'<svg id="{p}cam" width="1920" height="1080" viewBox="0 0 1920 1080">{nm}{pts}<circle id="{p}pg" cx="900" cy="560" r="30" fill="none" stroke="#ffb347" stroke-width="4"/></svg><div id="{p}q" class="citation" style="top:900px;font-size:50px">NO TESTS IN THE AREA<span>WHITE SANDS MISSILE RANGE</span></div>'
    a = [("cam", "scale:1.25", "scale:1.0,transformOrigin:'47% 55%'", d, 0, "power1.out"), ("pg", "scale:1,opacity:1", "scale:4,opacity:0,transformOrigin:'900px 560px',repeat:4", d / 5, 0, "power1.out"), app("q", d * .3)]
    return h, a

def p_quatre(p, d):
    noms = ["A TEST VEHICLE", "A HOAX", "A TOWN PROMOTION", "A MISTAKE OF THE EYE"]
    cs = "".join(f'<div id="{p}c{i}" class="carte q4" style="left:{130 + i*425}px;top:340px"><div class="num">{i+1}</div><div class="cl">{n}</div></div>' for i, n in enumerate(noms))
    h = fond("#101820") + f'<div id="{p}h" class="lt">SO WHAT COULD IT HAVE BEEN?</div>{cs}<div id="{p}n" class="petit" style="top:900px">EACH ONE EXPLAINS SOMETHING &nbsp;·&nbsp; EACH ONE HAS A PROBLEM</div>'
    a = [app("h", .1)] + [(f"c{i}", "opacity:0,y:120,rotation:6", "opacity:1,y:0,rotation:0", .6, d * .22 + i * .45, "back.out(1.4)") for i in range(4)] + [app("n", d * .62)]
    return h, a

def p_module(p, d):
    lm = (f'<g id="{p}lm" transform="translate(1100 500)"><g id="{p}lf" opacity=".95"><ellipse cx="0" cy="190" rx="40" ry="110" fill="url(#gFeu)"/></g><path d="M-90 40 L-150 130 M90 40 L150 130 M-30 60 L-50 130 M30 60 L50 130" stroke="#9aa3ad" stroke-width="8" stroke-linecap="round"/>'
          f'<rect x="-100" y="-40" width="200" height="100" rx="14" fill="#c9ced3"/><path d="M-60 -40 L-36 -100 H36 L60 -40Z" fill="#aab1b8"/><circle cx="0" cy="-70" r="16" fill="#12314a"/><rect x="-100" y="0" width="200" height="16" fill="#8d959d"/></g>')
    h = scene(p, desert(p) + f'<ellipse id="{p}lu" cx="1100" cy="940" rx="400" ry="90" fill="url(#gLueur)" opacity=".3"/>' + lm + perso(700, 985, 80) + perso(770, 985, 76))
    h += f'<div id="{p}h" class="etq">1 &nbsp;·&nbsp; A TEST VEHICLE</div>' + carton(p, "c", "EXPLAINS: THE FLAME, THE LEGS,<br>MEN IN WHITE COVERALLS", 150, None, 300) + f'<div id="{p}pb" class="pb">THE PROBLEM: WHITE SANDS DENIED ANY TEST.<br>NO DOCUMENT HAS SURFACED TO CONFIRM ONE.</div>'
    a = [cam(d, 1.0, 1.12, -30, -30), app("h", .2), ("lm", "x:1100,y:300", "x:1100,y:760", d * .5, .2, "power1.out"), ("lf", "scaleY:.8", "scaleY:1.3,transformOrigin:'50% 0%',repeat:80,yoyo:true", .12, 0, "sine.inOut"),
         A("lu", "opacity:.95", d * .4, d * .1), app("c", d * .5), dis("c", d * .68), A("lf", "opacity:0", .6, d * .56), ("pb", "opacity:0,y:30", "opacity:1,y:0", .8, d * .72, "power2.out")]
    return h, a

def p_ballon(p, d, cite=True, court=False):
    ecole = '<g fill="#0d0a10"><rect x="250" y="760" width="520" height="180"/><path d="M230 760 L510 650 L790 760Z"/><rect x="470" y="600" width="80" height="80"/></g><g fill="#ffe9a8" opacity=".5"><rect x="300" y="800" width="40" height="60"/><rect x="400" y="800" width="40" height="60"/><rect x="580" y="800" width="40" height="60"/><rect x="680" y="800" width="40" height="60"/></g>'
    bl = f'<g id="{p}bl" transform="translate(1300 600)"><ellipse cx="0" cy="-120" rx="120" ry="150" fill="#f1e7d0" opacity=".92"/><ellipse id="{p}bg2" cx="0" cy="-70" rx="70" ry="80" fill="url(#gLueur)"/><path d="M-22 30 L22 30 L14 70 L-14 70Z" fill="#6b4a2f"/><rect x="-5" y="2" width="10" height="30" fill="#fff"/><ellipse id="{p}fm" cx="0" cy="-6" rx="8" ry="16" fill="#ffb347"/></g>'
    h = scene(p, desert(p, "Night") + ecole + bl) + (f'<div id="{p}h" class="etq">2 &nbsp;·&nbsp; A HOAX</div>' if not court else "")
    if cite: h += f'<div id="{p}q" class="citation" style="top:760px;font-size:56px">“A CANDLE IN A BALLOON. NOT SOPHISTICATED.”<span>STIRLING COLGATE, PRESIDENT OF NEW MEXICO TECH</span></div>' + carton(p, "c", "NEW MEXICO TECH &nbsp;·&nbsp; SOCORRO", 150, 250)
    else: h += f'<div id="{p}g" class="gros" style="top:300px;font-size:130px;left:-380px">BALLOON</div><div id="{p}pt" class="petit" style="top:480px;left:-380px">THE SAME WORD ZAMORA USED ON THE RADIO</div>'
    a = [cam(d, 1.0, 1.1, -30, -20), ("bl", "x:1300,y:760", f"x:{1380 if not court else 1340},y:{420 if not court else 560}", d, 0, "sine.out"), ("fm", "scaleY:.8", "scaleY:1.3,transformOrigin:'50% 100%',repeat:120,yoyo:true", .15, 0, "sine.inOut"),
         ("bg2", "opacity:.6", "opacity:1,repeat:40,yoyo:true", .4, 0, "sine.inOut")]
    if cite: a += [app("h", .2), app("c", d * .2), dis("c", d * .6), ("q", "opacity:0,scale:1.1", "opacity:1,scale:1", .8, d * .66, "power2.out")]
    else: a += [("g", "opacity:0,scale:1.3", "opacity:1,scale:1", .4, .1, "power3.out"), app("pt", 1.0)]
    return h, a

def p_bilan(p, d, etq, ok, non):
    h = fond("#101820") + f'<div id="{p}bg" class="trame"></div><div id="{p}h" class="etq">{etq}</div><div id="{p}a" class="col" style="left:150px"><div class="ch v">WHAT IT EXPLAINS</div>{"".join(f"<div class=cli>{x}</div>" for x in ok)}</div><div id="{p}b" class="col" style="left:1000px"><div class="ch r">ITS LIMIT</div>{"".join(f"<div class=cli>{x}</div>" for x in non)}</div>'
    a = [("bg", "x:0,y:0", "x:-120,y:-60", d, 0, "none"), app("h", .2), ("a", "opacity:0,x:-60", "opacity:1,x:0", .8, .5, "power2.out"), ("b", "opacity:0,x:60", "opacity:1,x:0", .8, d * .32, "power2.out"), A("b", "scale:1.03", d * .5, d * .4, "none")]
    return h, a

def p_ville(p, d):
    pan = '<g transform="translate(700 720)"><rect x="-16" y="0" width="14" height="230" fill="#0b090c"/><rect x="300" y="0" width="14" height="230" fill="#0b090c"/><rect x="-60" y="-150" width="420" height="170" rx="10" fill="#e9dfc8"/><text x="150" y="-80" text-anchor="middle" style="font:700 44px Georgia;fill:#141414">WELCOME TO</text><text x="150" y="-20" text-anchor="middle" style="font:700 58px Georgia;fill:#b3261e">SOCORRO</text></g>'
    che = f'<g id="{p}ch" opacity="0"><path d="M1200 980 C1400 940 1600 990 1900 950" stroke="#c9b48a" stroke-width="16" fill="none" stroke-dasharray="40 16"/><path d="M1300 900 H1800 M1300 880 v40 M1800 880 v40" stroke="#39e6d6" stroke-width="4"/><text x="1550" y="870" text-anchor="middle" class="svgm" style="fill:#39e6d6">ABOUT A QUARTER MILE FROM THE REAL SITE</text></g>'
    h = scene(p, desert(p) + pan + che) + f'<div id="{p}h" class="etq">3 &nbsp;·&nbsp; A TOWN PROMOTION</div>' + carton(p, "c", "PHILIP KLASS: A TOURISM PLAN", 150, 250) + f'<div id="{p}y" class="pb">1964: THE SIGHTING &nbsp;→&nbsp; 1966: THE PROPOSAL TO DEVELOP THE SITE</div>'
    a = [cam(d, 1.0, 1.1, -80, -20), app("h", .2), app("c", d * .14), dis("c", d * .46), ("y", "opacity:0,y:30", "opacity:1,y:0", .8, d * .5, "power2.out"), A("ch", "opacity:1", 1.0, d * .78)]
    return h, a

def p_canopus(p, d):
    inner = desert(p, "Night") + f'<g id="{p}cn" transform="translate(1500 700)"><circle r="60" fill="url(#gBlanc)"/><circle r="9" fill="#fff"/><path d="M-90 0 H90 M0 -90 V90" stroke="#fff" stroke-width="2" opacity=".6"/></g><text x="1580" y="690" class="svgt">CANOPUS</text>'
    h = scene(p, inner) + f'<div id="{p}h" class="etq">4 &nbsp;·&nbsp; A MISTAKE OF THE EYE</div>' + carton(p, "c", "STEUART CAMPBELL: A MIRAGE OF A STAR,<br>LOW IN THE SOUTHWEST", 150, 250) + f'<div id="{p}pb" class="pb">IT DOES NOT EXPLAIN SMOLDERING BRUSH,<br>OR HOLES IN THE GROUND.</div>'
    a = [cam(d, 1.0, 1.2, -200, -60, "70% 60%"), app("h", .2), app("c", d * .2), ("cn", "scale:.8,opacity:.7", "scale:1.3,opacity:1,transformOrigin:'50% 50%',repeat:30,yoyo:true", .3, 0, "sine.inOut"), ("pb", "opacity:0,y:30", "opacity:1,y:0", .8, d * .66, "power2.out")]
    return h, a

def p_fin(p, d):
    inner = desert(p, "Night") + f'<ellipse cx="1100" cy="1010" rx="560" ry="90" fill="#000" opacity=".4"/>' + "".join(f'<ellipse id="{p}k{i}" cx="{x}" cy="{y}" rx="46" ry="14" fill="#ffb347" opacity="0"/>' for i, (x, y) in enumerate([(860, 990), (1340, 985), (800, 1050), (1400, 1048)]))
    h = scene(p, inner) + f'<div id="{p}w0" class="mot" style="left:240px;top:200px">A ROAR.</div><div id="{p}w1" class="mot" style="left:240px;top:320px">A FLAME.</div><div id="{p}w2" class="mot" style="left:240px;top:440px">FOUR MARKS IN THE GROUND.</div><div id="{p}g" class="gros" style="top:420px">WHAT DO YOU THINK HE SAW?</div>'
    tq = d - 4.6
    a = [cam(d, 1.14, 1.0, 0, 0, "50% 70%"), ("st", "opacity:.4", "opacity:1,repeat:5,yoyo:true", d / 6, 0, "sine.inOut")]
    for i, t in enumerate([d * .36, d * .46, d * .54]): a += [app(f"w{i}", t), dis(f"w{i}", tq - .8)]
    for i in range(4): a += [(f"k{i}", "opacity:0", "opacity:.85", .8, d * .54 + i * .25, "power2.out")]
    a += [("g", "opacity:0,scale:1.12", "opacity:1,scale:1", 1.4, tq, "power2.out")]
    return h, a

# ---------- le déroulé : quels paragraphes vont dans quel plan ----------
D = lambda i, j=None: None
PLANS = [
 ([0], p_ouverture, {}),
 ([1], p_traces, {}),
 ([2], p_dossier, dict(note="“PUZZLING”<span>HEAD OF PROJECT BLUE BOOK · CIA PUBLICATION · 1966</span>")),
 ([3], p_titre, dict(gros="LONNIE ZAMORA", petit="THE SOCORRO CASE &nbsp;·&nbsp; 1964")),
 ([4], p_fiche, {}),
 ([5], p_flamme_sw, {}),
 ([6], p_crete, {}),
 ([7], p_distance, {}),
 ([8], p_objet, {}),
 ([9], p_objet, dict(txt="“SMALL ADULTS OR LARGE KIDS”<br>SEEN FOR ABOUT TWO SECONDS", gros_plan=True)),
 ([10], p_liste, dict(titre="WHAT THE RECORD SAYS", items=[("“ALIENS”", "barre"), ("FACES", "barre"), ("TWO FIGURES", "ok"), ("AT A DISTANCE", "ok"), ("FOR A MOMENT", "ok")])),
 ([11], p_radio, dict(l1="POSSIBLE ACCIDENT", l2="REQUESTING SGT. SAM CHAVEZ, STATE POLICE")),
 ([12, 13], "feu", {}),
 ([14], p_insigne, {}),
 ([15], p_envol, {}),
 ([16], p_radio, dict(l1="“LOOK OUT YOUR WINDOW”", l2="IT LOOKED LIKE A BALLOON, HE SAID", ballon=True)),
 ([17], p_arrivee, {}),
 ([18], p_traces, dict(titre="STILL SMOLDERING<br>FOUR IMPRESSIONS IN THE SOIL", fumee=True, trapeze=True)),
 ([19], p_liste, dict(titre="WHAT WAS NOT FOUND", items=[("BLAST CRATER &nbsp;—&nbsp; NONE", "non"), ("EXPLOSIVE RESIDUE &nbsp;—&nbsp; NONE", "non"), ("SOURCE: AN ARMY EXPLOSIVES EXPERT", "n")])),
 ([20], p_pieds, {}),
 ([21], p_enqueteurs, {}),
 ([22], p_liste, dict(titre="BE PRECISE", items=[("A REPORT WAS MADE", "ok"), ("INVESTIGATORS CAME", "ok"), ("WHAT MADE THE MARKS", "q")])),
 ([23], p_frise, dict(titre="PROJECT BLUE BOOK", jalons=[("APRIL 24", "THE SIGHTING", ""), ("APRIL 28", "DR. J. ALLEN HYNEK", "ARRIVES"), ("AUGUST 1964", "GEIGER COUNTERS", "NOTHING ABNORMAL")])),
 ([24], p_carte, {}),
 ([25], p_quatre, {}),
 ([26], p_module, {}),
 ([27], p_ballon, {}),
 ([28], p_ballon, dict(cite=False, court=True)),
 ([29], p_bilan, dict(etq="2 &nbsp;·&nbsp; A HOAX", ok=["WHY SO LITTLE WAS LEFT BEHIND"], non=["NO STUDENT EVER CAME FORWARD", "A ROAR", "BURNED BRUSH"])),
 ([30], p_ville, {}),
 ([31], p_canopus, {}),
 ([32], p_dossier, dict(note="“PUZZLING”<span>HECTOR QUINTANILLA · CHIEF OF BLUE BOOK</span>", t_tampon=4.2)),
 ([33], p_titre, dict(gros="LONNIE ZAMORA", petit="DIED IN SOCORRO &nbsp;·&nbsp; NOVEMBER 2, 2009 &nbsp;·&nbsp; AGE 76", kind="Dusk")),
 ([34], p_titre, dict(gros="A FILE THAT NEVER CLOSED", petit="NO PROOF OF IT &nbsp;·&nbsp; NO CONFIRMED EXPLANATION", obj=True)),
 ([35, 36], p_fin, {}),
]

CSS = """
:root{--papier:#e9dfc8;--encre:#141414;--rouge:#b3261e;--ambre:#ffb347;--cyan:#39e6d6}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1920px;height:1080px;overflow:hidden;background:#000;font-family:Georgia,'Times New Roman',serif}
#root{position:relative;width:1920px;height:1080px;overflow:hidden;background:#000}
.plan{position:absolute;inset:0;overflow:hidden;opacity:0}
.plan svg{position:absolute;left:0;top:0}
.fd{position:absolute;inset:0}
.trame{position:absolute;left:-200px;top:-200px;width:2400px;height:1500px;background-image:linear-gradient(rgba(57,230,214,.06) 2px,transparent 2px),linear-gradient(90deg,rgba(57,230,214,.06) 2px,transparent 2px);background-size:80px 80px}
.vignette{position:absolute;inset:0;background:radial-gradient(ellipse at center,rgba(0,0,0,0) 48%,rgba(0,0,0,.6) 100%);pointer-events:none}
.carton{position:absolute;color:#f3ead6;letter-spacing:.14em;font:600 32px/1.35 'Courier New',monospace;opacity:0;text-shadow:0 2px 10px #000,0 0 3px #000;z-index:5}
.chap{position:absolute;left:150px;top:70px;color:#ffb347;letter-spacing:.2em;font:700 28px/1 'Courier New',monospace;opacity:0;z-index:6;text-shadow:0 2px 8px #000}
.gros{position:absolute;left:0;right:0;top:400px;text-align:center;color:#f3ead6;font:700 96px/1.1 Georgia,serif;letter-spacing:.06em;opacity:0;text-shadow:0 4px 24px #000;z-index:5}
.petit{position:absolute;left:0;right:0;top:560px;text-align:center;color:#d8cdb4;font:600 32px/1.3 'Courier New',monospace;letter-spacing:.18em;opacity:0;text-shadow:0 2px 10px #000;z-index:5}
.svgt{font:700 40px Georgia,serif;fill:#f3ead6;letter-spacing:2px}
.svgm{font:600 28px 'Courier New',monospace;fill:#d8cdb4;letter-spacing:3px}
.dossier{position:absolute;width:760px;height:980px;background:var(--papier);box-shadow:0 30px 80px rgba(0,0,0,.6);padding:70px;color:var(--encre);font:400 30px/1.55 'Courier New',monospace}
.dossier h2{font:700 36px/1.2 'Courier New',monospace;letter-spacing:.08em;border-bottom:3px solid var(--encre);padding-bottom:14px;margin-bottom:20px}
.m2{font:700 24px/1.3 'Courier New',monospace;letter-spacing:.1em;margin-bottom:22px}
.ligne{height:14px;background:#2a2a2a;opacity:.5;margin:16px 0;border-radius:2px}
.tampon{position:absolute;border:9px solid var(--rouge);color:var(--rouge);font:800 96px/1 'Courier New',monospace;letter-spacing:.1em;padding:16px 34px;transform:rotate(-9deg);opacity:0}
.note{position:absolute;color:#f3ead6;font:700 58px/1.1 Georgia,serif;opacity:0;width:480px}
.note span,.citation span{display:block;font:600 24px/1.4 'Courier New',monospace;letter-spacing:.14em;color:#ffb347;margin-top:16px}
.citation{position:absolute;left:0;right:0;text-align:center;color:#f3ead6;font:700 64px/1.15 Georgia,serif;opacity:0;padding:0 140px;text-shadow:0 3px 18px #000;z-index:5}
.fiche{position:absolute;width:620px;background:var(--papier);color:var(--encre);padding:40px 46px;box-shadow:0 24px 60px rgba(0,0,0,.6);opacity:0;z-index:5}
.ft{font:700 22px/1.2 'Courier New',monospace;letter-spacing:.14em;border-bottom:3px solid var(--encre);padding-bottom:12px;margin-bottom:18px}
.fn{font:700 62px/1.05 Georgia,serif;margin-bottom:16px}
.fl{font:600 28px/1.6 'Courier New',monospace;letter-spacing:.1em}
.lt{position:absolute;left:150px;top:150px;color:#ffb347;font:700 54px/1.1 Georgia,serif;letter-spacing:.08em;opacity:0}
.lis{position:absolute;left:150px;top:290px;right:150px}
.li{color:#f3ead6;font:700 66px/1.15 Georgia,serif;margin-bottom:34px;opacity:0;padding-left:110px;position:relative}
.li::before{position:absolute;left:0;top:0;font:700 66px/1.15 Georgia,serif}
.li.ok::before{content:"✓";color:#39e6d6}.li.non::before{content:"✗";color:#ff6b5e}.li.q::before{content:"?";color:#ffb347}
.li.barre{text-decoration:line-through;text-decoration-color:#ff6b5e;text-decoration-thickness:8px;color:#8f8a80}.li.barre::before{content:"✗";color:#ff6b5e;text-decoration:none}
.li.n{font:600 30px/1.3 'Courier New',monospace;letter-spacing:.14em;color:#d8cdb4;padding-left:0}
.rtop{position:absolute;left:0;right:0;top:110px;text-align:center;color:#39e6d6;font:700 30px/1 'Courier New',monospace;letter-spacing:.3em}
.rl1{position:absolute;left:0;right:0;top:230px;text-align:center;color:#f3ead6;font:700 84px/1.1 Georgia,serif;opacity:0}
.rl2{position:absolute;left:0;right:0;top:800px;text-align:center;color:#ffe9a8;font:600 40px/1.3 'Courier New',monospace;letter-spacing:.14em;opacity:0}
.carte{position:absolute;width:600px;background:var(--papier);padding:36px;box-shadow:0 24px 60px rgba(0,0,0,.6);text-align:center;opacity:0}
.carte svg{position:static}
.carte.l{width:740px;background:#16222e;border:3px solid #24465f}
.carte.q4{width:390px;height:330px;background:#16222e;border:3px solid #24465f}
.carte.l .cl,.carte.q4 .cl{color:#f3ead6}.carte.l .cs{color:#d8cdb4}
.num{font:700 150px/1 Georgia,serif;color:#ffb347}
.cl{font:700 34px/1.25 'Courier New',monospace;letter-spacing:.1em;color:var(--encre);margin-top:14px}
.cs{font:400 30px/1.3 Georgia,serif;font-style:italic;color:#3a3a3a;margin-top:8px}
.etq{position:absolute;left:150px;top:140px;color:#141414;background:#ffb347;font:700 34px/1 'Courier New',monospace;letter-spacing:.14em;padding:16px 24px;opacity:0;z-index:6}
.pb{position:absolute;left:150px;right:150px;bottom:130px;color:#f3ead6;background:rgba(10,14,20,.82);border-left:10px solid #ff6b5e;font:700 44px/1.3 Georgia,serif;padding:26px 34px;opacity:0;z-index:6}
.col{position:absolute;top:290px;width:770px;opacity:0}
.ch{font:700 32px/1 'Courier New',monospace;letter-spacing:.16em;padding-bottom:16px;margin-bottom:26px;border-bottom:4px solid}
.ch.v{color:#39e6d6}.ch.r{color:#ff6b5e}
.cli{color:#f3ead6;font:700 54px/1.2 Georgia,serif;margin-bottom:26px}
.mot{position:absolute;color:#f3ead6;font:700 84px/1 Georgia,serif;letter-spacing:.06em;opacity:0;text-shadow:0 4px 20px #000;z-index:5}
"""
DEFS = """<svg width="0" height="0" style="position:absolute"><defs>
<linearGradient id="gDusk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050b16"/><stop offset=".5" stop-color="#16314e"/><stop offset=".78" stop-color="#8a4f3c"/><stop offset="1" stop-color="#e09a55"/></linearGradient>
<linearGradient id="gNight" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#02040a"/><stop offset=".6" stop-color="#0a1626"/><stop offset="1" stop-color="#1c2a3e"/></linearGradient>
<radialGradient id="gFeu" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffffff"/><stop offset=".18" stop-color="#9fd8ff"/><stop offset=".45" stop-color="#ff9a3c" stop-opacity=".9"/><stop offset="1" stop-color="#ff7a1a" stop-opacity="0"/></radialGradient>
<radialGradient id="gLueur" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffb347" stop-opacity=".75"/><stop offset="1" stop-color="#ffb347" stop-opacity="0"/></radialGradient>
<radialGradient id="gBlanc" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffffff" stop-opacity=".9"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>
<radialGradient id="gTorche" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff3cf" stop-opacity=".6"/><stop offset="1" stop-color="#fff3cf" stop-opacity="0"/></radialGradient>
<radialGradient id="gBrule" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#0b0704"/><stop offset=".6" stop-color="#2a1a10" stop-opacity=".85"/><stop offset="1" stop-color="#2a1a10" stop-opacity="0"/></radialGradient>
<linearGradient id="gOeuf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f6f8"/><stop offset=".6" stop-color="#c3c9cf"/><stop offset="1" stop-color="#7d858d"/></linearGradient>
</defs></svg>"""

def construire():
    html, js, chapitres, fondu = [], [], [], .5
    bornes = []
    for k, (idx, f, kw) in enumerate(PLANS):
        deb = 0 if k == 0 else P[idx[0]]["debut"] - .35
        bornes.append(deb)
    bornes.append(TOTAL)
    vu = None
    for k, (idx, f, kw) in enumerate(PLANS):
        p = f"p{k}_"; deb, fin = bornes[k], bornes[k + 1]; d = fin - deb + (fondu if k < len(PLANS) - 1 else 0)
        if f == "feu": h, a = p_depart_feu(p, P[idx[0]]["duree"] + .6, d - P[idx[0]]["duree"] - .6)
        else: h, a = f(p, d, **kw)
        ch = P[idx[0]]["chapitre"]
        if ch != vu:
            vu = ch; chapitres.append((deb, ch)); h += f'<div id="{p}chap" class="chap">{len(chapitres)} &nbsp;·&nbsp; {ch.upper()}</div>'
            a += [("chap", "opacity:0,x:-30", "opacity:1,x:0", .8, .5, "power2.out"), (("chap", None, "opacity:0", .6, min(5.5, d - 1.2), "power1.in"))]
        html.append(f'<div id="{p}x" class="plan clip" data-start="{deb:.2f}" data-duration="{d:.2f}" data-track-index="{k % 2}">{h}</div>')
        js.append(f'tl.to("#{p}x",{{opacity:1,duration:{fondu if k else 1.0}}},{deb:.2f});')
        if k < len(PLANS) - 1: js.append(f'tl.to("#{p}x",{{opacity:0,duration:{fondu}}},{deb + d - fondu:.2f});')
        else: js.append(f'tl.to("#{p}x",{{opacity:0,duration:1.2}},{TOTAL - 1.3:.2f});')
        vus = set()
        for sel, frm, to, dur, t, ease in a:
            s = f"#{p}{sel}"; dur = max(.05, dur); t = max(0, min(t, d - .1))
            if frm is None: js.append(f'tl.to("{s}",{{{to},duration:{dur:.2f},ease:"{ease}"}},{deb + t:.2f});')
            else:
                cles = tuple(sorted(x.split(":")[0] for x in frm.split(",")))
                if (s, cles) not in vus and not any(v[0] == s for v in vus): js.append(f'gsap.set("{s}",{{{frm}}});')
                vus.add((s, cles))
                js.append(f'tl.fromTo("{s}",{{{frm}}},{{{to},duration:{dur:.2f},ease:"{ease}",immediateRender:false}},{deb + t:.2f});')
    doc = (f'<!doctype html>\n<html lang="en"><head><meta charset="UTF-8"/><meta name="viewport" content="width=1920, height=1080"/><script src="node_modules/gsap/dist/gsap.min.js"></script><style>{CSS}</style></head>\n<body>{DEFS}\n'
           f'<div id="root" data-composition-id="main" data-start="0" data-duration="{TOTAL:.2f}" data-width="1920" data-height="1080" data-fps="24">\n' + "\n".join(html) +
           f'\n<audio id="voix" class="clip" data-start="0" data-duration="{TOTAL:.2f}" data-track-index="4" src="voix.wav"></audio>\n</div>\n<script>\nconst tl = gsap.timeline({{ paused: true }});\n' + "\n".join(js) +
           '\nwindow.__timelines = window.__timelines || {}; window.__timelines["main"] = tl; tl.seek(0);\n</script>\n</body></html>\n')
    open(os.path.join(ICI, "index.html"), "w", encoding="utf-8").write(doc)
    def hms(t): return f"{int(t // 60)}:{int(t % 60):02d}"
    open(os.path.join(ICI, "chapitres.txt"), "w", encoding="utf-8").write("\n".join(f"{hms(t)} {c}" for t, c in chapitres) + "\n")
    # sous-titres
    def st(t): return f"{int(t // 3600):02d}:{int(t % 3600 // 60):02d}:{int(t % 60):02d},{int(t * 1000 % 1000):03d}"
    import re; n = 0; srt = []
    for q in P:
        ph = re.split(r"(?<=[.!?])\s+", q["texte"].replace("quote, ", "")); tot = sum(len(x) for x in ph); t = q["debut"]
        for x in ph:
            du = q["duree"] * len(x) / tot; n += 1; srt.append(f"{n}\n{st(t)} --> {st(t + du - .05)}\n{x}\n"); t += du
    open(os.path.join(ICI, "sous-titres.srt"), "w", encoding="utf-8").write("\n".join(srt))
    print(len(PLANS), "plans,", len(js), "animations,", len(doc) // 1024, "Ko ; chapitres :", chapitres)

if __name__ == "__main__":
    construire()
