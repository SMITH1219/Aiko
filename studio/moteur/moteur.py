# -*- coding: utf-8 -*-
"""Moteur automatique du format tableau blanc.
Entrées : items/N-nom.txt (une phrase par ligne), items/N-nom.plan (une ligne par phrase : ce qu'on montre),
          un dossier de voix <voix>/N/sNN.wav (une par phrase).
Sorties : index.html (film HyperFrames), voix.wav (voix + bruitages + musique), temps.json, chapitres.txt, sous-titres.srt.
Aucune position n'est écrite à la main : le moteur range les éléments sur une grille, donc rien ne se chevauche.
Syntaxe d'une ligne de plan : unités séparées par « ; ».
  icone:mot clé   dessin de la bibliothèque + mot-clé surligné dessous (mot-clé facultatif)
  T:TEXTE         grand texte        X:mot clé   mot-clé seul        M:humeur   le personnage réagit (choc, pense, hausse)
  > devant une unité : flèche depuis l'unité précédente.   # en début de ligne : nouvelle page.
Usage : python3 moteur.py <dossier de la vidéo> [dossier des voix]"""
import glob, json, os, re, sys, numpy as np, soundfile as sf
import icones as IC
ICI = os.path.abspath(sys.argv[1]); VOIX = sys.argv[2] if len(sys.argv) > 2 else os.path.join(ICI, "voix")   # ICI = dossier de la vidéo
TITRES = {}
ALIAS = {"policier": lambda: IC.bonhomme(True), "policier_peur": lambda: IC.bonhomme(True, "haut", "peur"), "homme": lambda: IC.bonhomme(False), "homme_peur": lambda: IC.bonhomme(False, "haut", "peur"),
         "inconnus": lambda: IC.bonhomme(False, "bas", "rien", "?"), "ovni": lambda: IC.oeuf(), "ovni_feu": lambda: IC.oeuf(True, True).replace('height="320" viewBox="-210.0 -160.0 420 320"', 'height="470" viewBox="-210 -150 420 470"'), "taxi": lambda: IC.voiture(False, True), "voiture_police": lambda: IC.voiture(True),
         "question": None, "non": lambda: IC.croix()}
SR, GAP = 24000, .22
# ---------- lecture des sujets, des plans et des voix ----------
SUJ = []
for f in sorted(glob.glob(os.path.join(ICI, "items", "*.txt"))):
    num = os.path.basename(f).split("-")[0]; ph = [l.strip() for l in open(f, encoding="utf-8") if l.strip()]
    pl = [l.rstrip("\n") for l in open(f[:-4] + ".plan", encoding="utf-8") if l.strip()]
    titre = pl[0][6:].strip() if pl[0].startswith("TITRE:") else os.path.basename(f)[2:-4]; pl = pl[1:] if pl[0].startswith("TITRE:") else pl
    assert len(pl) == len(ph), f"{f} : {len(ph)} phrases mais {len(pl)} lignes de plan"
    SUJ.append((num, titre, ph, pl))
INTRO = 2.6  # signature d'ouverture : la mascotte, trois notes, une phrase ; assez courte pour ne rien coûter sur les 30 premières secondes
sons, t, PH = [np.zeros(int(SR * INTRO), dtype=np.float32)], INTRO, []
for k, (num, titre, ph, pl) in enumerate(SUJ):
    if k: sons.append(np.zeros(int(SR * .5), dtype=np.float32)); t += .5
    for i, (texte, plan) in enumerate(zip(ph, pl)):
        s, _ = sf.read(f"{VOIX}/{num}/s{i:02d}.wav", dtype="float32"); PH.append(dict(sujet=k, i=i, debut=t, duree=len(s) / SR, texte=texte, plan=plan))
        t += len(s) / SR + GAP; sons += [s, np.zeros(int(SR * GAP), dtype=np.float32)]
sons.append(np.zeros(int(SR * 1.5), dtype=np.float32)); audio = np.concatenate(sons); TOTAL = len(audio) / SR
FOND = TIT = None
for p in PH:
    m = re.match(r"@(\w+)\s+", p["plan"]); p["chg"] = bool(m)
    if p["i"] == 0: FOND = TIT = None
    if m: FOND = None if m.group(1) == "blanc" else m.group(1); p["plan"] = p["plan"][m.end():]
    m2 = re.match(r"=([^=]*)=\s+", p["plan"])
    if m2: TIT = None if m2.group(1).strip() in ("", "-") else m2.group(1).strip(); p["plan"] = p["plan"][m2.end():]; p["chg"] = True
    p["titre"] = TIT
    assert FOND is None or FOND in IC.FONDS, f"décor inconnu : {FOND}"
    p["fond"] = FOND

# ---------- mise en page automatique ----------
COLS, RANGS = [340, 880, 1420], [410, 770]
def unite(u):
    u = u.strip(); fl = u.startswith(">"); u = u[1:].strip() if fl else u
    typ, _, arg = u.partition(":"); typ, arg = typ.strip(), arg.strip()
    return dict(fl=fl, typ=typ, arg=arg)
pages, cour = [], None
for p in PH:
    us = [unite(u) for u in p["plan"].lstrip("#").split(";") if u.strip()]
    grille = [u for u in us if u["typ"] != "M"]
    dec = bool(p["fond"]) and p["fond"] != "dossier"; pd_ = lambda u: 3 if u["typ"] == "S" else (0 if dec and u["typ"] in ("X", "T") else 1); poids = sum(pd_(u) for u in grille)
    if cour is None or p["plan"].startswith("#") or p["chg"] or p["i"] == 0 or cour["poids"] + poids > (3 if p["fond"] and p["fond"] != "dossier" else 6):   # 3 dessins au plus sur un décor : au-delà, les personnages deviennent trop petits
        cour = dict(sujet=p["sujet"], debut=p["debut"] - .06 if pages else INTRO - .25, el=[], masc=[], poids=0, fond=p["fond"], titre=p["titre"]); pages.append(cour)
    n = max(1, len(us))
    for j, u in enumerate(us):
        u["t"] = p["debut"] + p["duree"] * .85 * j / n
        if u["typ"] == "M": cour["masc"].append(u)
        else: u["case"] = len(cour["el"]); cour["el"].append(u); cour["poids"] += pd_(u)
for a, b in zip(pages, pages[1:] + [None]): a["fin"] = b["debut"] if b else TOTAL
PLACES = {1: [(960, 560, 1.5)], 2: [(600, 560, 1.3), (1320, 560, 1.3)], 3: [(380, 560, 1.15), (920, 560, 1.15), (1460, 560, 1.15)],
          4: [(600, 400, 1), (1320, 400, 1), (600, 770, 1), (1320, 770, 1)]}
for pg in pages:  # la place de chaque élément dépend du nombre final d'éléments de la page : jamais de page à moitié vide
    sc = [u for u in pg["el"] if u["typ"] == "S"]; au = [u for u in pg["el"] if u["typ"] != "S"]
    if pg.get("fond") and pg["fond"] != "dossier":
        de = [u for u in pg["el"] if u["typ"] not in ("X", "T")]; S1 = [u for u in de if u["typ"] == "S"][:1]; de = [u for u in de if u not in S1]
        for u in pg["el"]:
            if u["typ"] == "X": u["pos"] = (960, 960, 1)
            if u["typ"] == "T": u["pos"] = (960, 190, 1)
        for u in S1: u["pos"] = (960, 500, 1.3)
        n_ = len(de); xs = {1: [960], 2: [500, 1340], 3: [320, 910, 1500]}.get(n_) or [250 + j * (1290 / max(1, n_ - 1)) for j in range(n_)]
        k_ = {1: 2.2, 2: 1.9, 3: 1.5}.get(n_, 1.2); avp = any(u["typ"] in IC.PERSOS for u in de)  # à côté d'un personnage, un objet est plus petit que lui et posé sur le même sol
        for j, u in enumerate(de):
            obj = avp and not S1 and u["typ"] not in IC.PERSOS and u["typ"] not in ("ovni", "orbe", "fantome", "nonne")
            kp_ = {1: 2.2, 2: 2.0, 3: 1.8}.get(n_, 1.45) if (avp and u["typ"] in IC.PERSOS) else k_   # les personnages sont les plus grands de l'image
            u["pos"] = (int(xs[j]), 880 if S1 else 640 + (int(125 * ({1: 2.2, 2: 2.0, 3: 1.8}.get(n_, 1.45) - k_ * .72)) if obj else 0), .8 if S1 else (k_ * .72 if obj else kp_))
        continue
    if sc:
        seul = not au
        for j, u in enumerate(sc): u["pos"] = (900, 575 if seul else 425 + 370 * j, 1.04 if seul else 1.0)
        bas = {1: [900], 2: [520, 1280], 3: [340, 880, 1420]}.get(len(au), [340, 880, 1420])
        for j, u in enumerate(au): u["pos"] = (bas[j % 3], 880, 1.0 if u["typ"] in ("T", "X") else .92)  # les mots seuls restent lisibles sur un téléphone
    else:
        n_ = len(au); pl_ = PLACES.get(n_) or [(COLS[c % 3], RANGS[c // 3], 1) for c in range(6)]
        for j, u in enumerate(au): u["pos"] = pl_[j]

def dessin(u):
    if u["typ"] == "T": return f'<div class="gros" style="font-size:{min(130, 640 // max(4, len(u["arg"])))}px">{u["arg"]}</div>', ""
    if u["typ"] == "X": return f'<div class="mot seul" style="font-size:{min(56, 800 // max(1, len(u["arg"])))}px">{u["arg"]}</div>', ""
    if u["typ"] == "question": return '<div class="gros" style="font-size:170px;line-height:1">?</div>', u["arg"]
    if u["typ"] == "S":
        nom, _, lab = u["arg"].partition(":"); d = IC.SCENES[nom.strip()](); hs = min(480, int(1600 * 360 / float(re.match(r'<svg width="([\d.]+)"', d).group(1))))
        return d.replace("<svg ", f'<svg style="height:{hs}px" ', 1), lab.strip()
    f = IC.PERSOS.get(u["typ"]) if FP and u["typ"] in IC.PERSOS else (ALIAS.get(u["typ"]) or getattr(IC, u["typ"], None) or IC.PERSOS.get(u["typ"]))
    assert f, f'dessin inconnu : {u["typ"]}'
    return f(), u["arg"]
ANIM = {"radar": ('.bal', '{rotation:0}', '{rotation:360,svgOrigin:"0 0",duration:2.4,repeat:8,ease:"none"}'), "phare": ('.fais', '{opacity:.1}', '{opacity:.7,duration:.6,repeat:20,yoyo:true}'),
        "horloge": ('.aig', '{rotation:0}', '{rotation:360,svgOrigin:"0 0",duration:1.6,ease:"power1.inOut"}'), "fusees": ('.fz', '{y:"-=0"}', '{y:"+=26",duration:5,ease:"none"}'),
        "flamme": ('svg', '{scaleY:.92}', '{scaleY:1.08,transformOrigin:"50% 100%",duration:.14,repeat:60,yoyo:true}'), "ovni_feu": ('.feu', '{opacity:1,scaleY:.8}', '{scaleY:1.2,transformOrigin:"50% 0%",duration:.12,repeat:70,yoyo:true}'),
        "buisson": ('.fum', '{y:20,opacity:0}', '{y:-30,opacity:1,duration:.9,repeat:8}')}
GLISSE = {"avion_chasse": -260, "avion_ligne": -260, "voiture_police": -200, "taxi": -200, "missile": -220, "navire": -120}
html, js, SONS, n = [], [], [], 0
FP = None  # décor de la page en cours
for k, pg in enumerate(pages):
    num, titre = SUJ[pg["sujet"]][0], SUJ[pg["sujet"]][1]; corps = []; FP = pg.get("fond"); caps = []
    for u in pg["el"]:
        n += 1; i = f"e{n}"; x, y, ech = u["pos"]; h, label = dessin(u)
        lab = f'<div class="mot" style="font-size:{min(40, (1900 if u["typ"] == "S" else 900) // max(1, len(label)))}px">{label}</div>' if label else ""
        scene = FP and FP != "dossier"
        if scene and u["typ"] == "X":
            caps.append((u["t"], u["arg"])); SONS.append((u["t"], "pop")); continue
        if scene and label: caps.append((u["t"] + .35, label))
        dedans = f'<div class="des{" sc" if u["typ"] == "S" else ""}">{h}</div>'
        if FP == "dossier" and u["typ"] not in ("X", "T"): dedans = f'<div class="pola" style="transform:rotate({(-3, 2, -2, 3)[n % 4]}deg)">{dedans}' + (f'<div class="leg">{label}</div>' if label else "") + '</div>'
        elif not scene: dedans += lab
        if scene or FP == "dossier": label = ""
        corps.append(f'<div id="{i}" class="el{" tp" if FP and u["typ"] == "T" else ""}{" ps" if scene and u["typ"] in IC.PERSOS else ""}" data-t="{u["t"]:.2f}" style="left:{x}px;top:{y}px">{dedans}</div>')
        estp = scene and u["typ"] in IC.PERSOS; dx = GLISSE.get(u["typ"], 0) or ((-260 if x < 960 else 260) if estp else 0); rp = int((pg["fin"] - u["t"]) / 1.1) + 1
        if estp:
            t_ = u["t"]; js.append(f'tl.fromTo("#{i} .des>svg",{{y:0}},{{y:-20,duration:.11,repeat:5,yoyo:true,ease:"power1.out",immediateRender:false}},{t_:.2f});tl.fromTo("#{i} .des>svg",{{rotation:-1.2}},{{rotation:1.2,transformOrigin:"50% 100%",duration:1.1,repeat:{rp},yoyo:true,ease:"sine.inOut",immediateRender:false}},{t_+.75:.2f});')
            # la tête se penche, les yeux clignent, la bouche parle à l'arrivée, le bras qui montre ou les bras levés s'agitent
            js.append(f'tl.fromTo("#{i} .tt",{{rotation:-4}},{{rotation:4,svgOrigin:"0 -44",duration:1.7,repeat:{int((pg["fin"] - t_) / 1.7) + 1},yoyo:true,ease:"sine.inOut",immediateRender:false}},{t_+.8:.2f});tl.fromTo("#{i} .bo",{{scaleY:.45}},{{scaleY:1.3,transformOrigin:"50% 50%",duration:.12,repeat:11,yoyo:true,ease:"none",immediateRender:false}},{t_+.8:.2f});tl.set("#{i} .bo",{{scaleY:1}},{t_+2.4:.2f});')
            js.append("".join(f'tl.to("#{i} .pp",{{scaleY:1,duration:.06}},{tb:.2f});tl.to("#{i} .pp",{{scaleY:0,duration:.08}},{tb+.1:.2f});' for tb in [t_ + 1.5 + q_ * 2.9 + (len(js) % 3) * .35 for q_ in range(int(max(0, pg["fin"] - t_ - 1.7) / 2.9) + 1)] if tb < pg["fin"] - .2))
            vite = u["typ"].endswith(("_peur", "_choc")); js.append(f'tl.fromTo("#{i} .bD.ag",{{rotation:{6 if vite else 10}}},{{rotation:{-6 if vite else -12},svgOrigin:"44 -8",duration:{.1 if vite else .32},repeat:{19 if vite else 5},yoyo:true,ease:"sine.inOut",immediateRender:false}},{t_+.8:.2f});tl.set("#{i} .bD.ag",{{rotation:0}},{t_+2.9:.2f});tl.fromTo("#{i} .bG.ag",{{rotation:-6}},{{rotation:6,svgOrigin:"-44 -8",duration:.1,repeat:19,yoyo:true,ease:"sine.inOut",immediateRender:false}},{t_+.8:.2f});tl.set("#{i} .bG.ag",{{rotation:0}},{t_+2.9:.2f});')
        if estp and u["typ"].endswith(("_peur", "_choc")): js.append(f'tl.fromTo("#{i} .des",{{x:-6}},{{x:6,duration:.06,repeat:23,yoyo:true,ease:"none",immediateRender:false}},{u["t"]+.8:.2f});tl.set("#{i} .des",{{x:0}},{u["t"]+2.3:.2f});')
        if u["typ"] in ("ovni", "orbe", "fantome"): js.append(f'tl.fromTo("#{i} .des>svg",{{x:-28}},{{x:28,duration:1.7,repeat:{rp},yoyo:true,ease:"sine.inOut",immediateRender:false}},{u["t"]+.4:.2f});')
        js.append(f'gsap.set("#{i}",{{xPercent:-50,yPercent:-50,scale:{ech*(.5 if u["typ"] in ("T","X") else .92):.2f},x:{dx}}});tl.to("#{i}",{{opacity:1,scale:{ech},x:0,duration:{.55 if dx else .3},ease:"{"power2.out" if dx else "back.out(2.2)"}"}},{u["t"]:.2f});')
        js.append(f'tl.fromTo("#{i} .des",{{y:-5}},{{y:5,duration:1.3,repeat:{int((pg["fin"]-u["t"])/1.3)+1},yoyo:true,ease:"sine.inOut",immediateRender:false}},{u["t"]+.35:.2f});')
        if label: js.append(f'tl.fromTo("#{i} > .mot",{{y:22,opacity:0}},{{y:0,opacity:1,duration:.28,ease:"back.out(2)",immediateRender:true}},{u["t"]+.42:.2f});')
        if u["typ"] in ANIM:
            sel, a, b = ANIM[u["typ"]]; js.append(f'tl.fromTo("#{i} {sel}",{a},{b[:-1]},immediateRender:false}},{u["t"]+.2:.2f});')
        if u["typ"] == "T": js.append(f'tl.fromTo("#{i}",{{rotation:-3}},{{rotation:3,duration:.07,repeat:9,yoyo:true,immediateRender:false}},{u["t"]+.3:.2f});tl.set("#{i}",{{rotation:0}},{u["t"]+1.1:.2f});')
        prec = pg["el"][u["case"] - 1]["pos"] if u["case"] else None
        if u["fl"] and prec and prec[1] == y and u["typ"] != "S":
            n += 1; f2 = f"e{n}"; corps.append(f'<div id="{f2}" class="el fl" style="left:{(prec[0]+x)//2}px;top:{y-20}px">{IC.fleche(max(70, (x-prec[0])-440), 0, -24)}</div>')
            js.append(f'gsap.set("#{f2}",{{xPercent:-50,yPercent:-50,scaleX:.2}});tl.to("#{f2}",{{opacity:1,scaleX:1,duration:.25,ease:"power2.out"}},{u["t"]-.1:.2f});')
        SONS.append((u["t"], "thump" if u["typ"] == "T" else "pop"))
    for j, u in enumerate(pg["masc"]):
        n += 1; i = f"e{n}"; corps.append(f'<div id="{i}" class="el{" mk" if FP else ""}" style="left:{1760 if FP else 1765}px;top:{915 if FP else 925}px">{IC.doodle(u["arg"] or "choc")}</div>')
        fin = pg["masc"][j + 1]["t"] if j + 1 < len(pg["masc"]) else None
        js.append(f'gsap.set("#{i}",{{xPercent:-50,yPercent:-50,scale:.6}});tl.to("#{i}",{{opacity:1,scale:1.15,duration:.3,ease:"back.out(2.2)"}},{u["t"]:.2f});' + (f'tl.set("#{i}",{{opacity:0}},{fin:.2f});' if fin else "") + f'tl.to("#{i}",{{y:-38,duration:.15,yoyo:true,repeat:1,ease:"power1.out"}},{u["t"]+.3:.2f});' + (f'tl.fromTo("#{i}",{{rotation:-7}},{{rotation:7,duration:.06,repeat:7,yoyo:true,immediateRender:false}},{u["t"]+.62:.2f});tl.set("#{i}",{{rotation:0}},{u["t"]+1.12:.2f});' if (u["arg"] or "choc") == "choc" else ""))
        SONS.append((u["t"], "pop"))
    capd = ""
    for j, (tc, txt) in enumerate(sorted(caps)):
        fc = sorted(caps)[j + 1][0] if j + 1 < len(caps) else None
        capd += f'<div id="c{k}_{j}" class="cap">{txt}</div>'
        js.append(f'gsap.set("#c{k}_{j}",{{xPercent:-50,y:30,opacity:0}});tl.to("#c{k}_{j}",{{y:0,opacity:1,duration:.22,ease:"back.out(2)"}},{tc:.2f});' + (f'tl.set("#c{k}_{j}",{{opacity:0}},{fc:.2f});' if fc else ""))
    bg = f'<div class="bg" id="bg{k}">{IC.FONDS[FP]()}</div>' if FP else ""
    if FP: js.append(f'tl.fromTo("#bg{k}",{{scale:1.07}},{{scale:1,duration:{max(.5, pg["fin"]-pg["debut"]):.2f},ease:"none",immediateRender:false}},{pg["debut"]:.2f});')
    html.append(f'<div id="pg{k}" class="page clip{" pf" if FP else ""}{" pd" if FP == "dossier" else ""}" data-start="{pg["debut"]:.2f}" data-duration="{pg["fin"]-pg["debut"]:.2f}" data-track-index="{k%2}">{bg}<div class="titre{" libre" if pg.get("titre") else ""}">{"" if pg.get("titre") else f"<b>{num}</b>"}{pg.get("titre") or titre}</div><div class="cam" id="cam{k}">{"".join(corps)}</div>{capd}</div>')
    js.append(f'tl.fromTo("#cam{k}",{{scale:1}},{{scale:1.03,duration:{max(.5, pg["fin"]-pg["debut"]):.2f},ease:"none",transformOrigin:"50% 30%",immediateRender:false}},{pg["debut"]:.2f});' + (f'tl.fromTo("#cam{k}",{{x:90}},{{x:0,duration:.3,ease:"power3.out",immediateRender:false}},{pg["debut"]:.2f});' if k else ""))
    js.append(f'tl.set("#pg{k}",{{opacity:1}},{pg["debut"]:.2f});' + (f'tl.set("#pg{k}",{{opacity:0}},{pg["fin"]:.2f});' if k < len(pages) - 1 else f'tl.to("#pg{k}",{{opacity:0,duration:.4}},{TOTAL-.5:.2f});'))
TRACE = "\ndocument.querySelectorAll('.el[data-t]').forEach(function(el){\n  var t=+el.dataset.t, top=el.querySelector('.des>svg'); if(!top) return;\n  var subs=Array.prototype.filter.call(top.children,function(c){return c.tagName.toLowerCase()==='svg'});\n  var groupes=[{g:top,propre:true}].concat(subs.map(function(g){return {g:g,propre:false}}));\n  groupes.forEach(function(o,gi){\n    var t0=t+(gi?0.12+gi*0.2:0), geo=o.g.querySelectorAll('path,line,circle,rect,ellipse,polyline,polygon');\n    if(gi) tl.fromTo(o.g,{opacity:0},{opacity:1,duration:.12,immediateRender:true},t0);\n    Array.prototype.forEach.call(geo,function(e){\n      if(o.propre && subs.length && e.closest('svg')!==top) return;\n      if(!o.propre && e.closest('svg')!==o.g) return;\n      var st=getComputedStyle(e), L=0;\n      if(st.fill!=='none' && st.fill!=='rgba(0, 0, 0, 0)') tl.fromTo(e,{fillOpacity:0},{fillOpacity:(parseFloat(st.fillOpacity)||1),duration:.22,immediateRender:true},t0+.34);\n      if(st.stroke==='none'||e.hasAttribute('stroke-dasharray')||st.strokeDasharray!=='none') return;\n      try{L=e.getTotalLength()}catch(x){return}\n      if(!L) return;\n      e.style.strokeDasharray=L+' '+L;\n      tl.fromTo(e,{strokeDashoffset:L},{strokeDashoffset:0,duration:Math.min(.6,.25+L/1400),ease:'power1.inOut',immediateRender:true},t0);\n    });\n  });\n});\n"
CSS = """@font-face{font-family:Kalam;font-weight:700;src:url(node_modules/@fontsource/kalam/files/kalam-latin-700-normal.woff2) format("woff2")}.des>svg,.masc svg{filter:url(#main)}.mot{transform:rotate(-1.2deg)}*{margin:0;padding:0;box-sizing:border-box}html,body{width:1920px;height:1080px;overflow:hidden;background:#fcfaf3;font-family:'Kalam','Trebuchet MS',Verdana,sans-serif}
#root{position:relative;width:1920px;height:1080px;overflow:hidden;background:#fcfaf3}.page{position:absolute;inset:0;opacity:0;overflow:hidden}.cam{position:absolute;inset:0}.bg{position:absolute;inset:0}.bg>svg{width:1920px;height:1080px;display:block}
.pf .titre{left:36px;right:auto;top:28px;background:#ffd84d;border:6px solid #111;border-radius:18px;padding:4px 28px 4px 10px;font-size:44px}.pf .titre b{width:60px;height:60px;line-height:60px}.pf .titre.libre{padding:4px 28px}
.cap{position:absolute;left:960px;bottom:46px;background:rgba(11,16,32,.9);color:#fff;font:700 58px 'Kalam','Trebuchet MS',sans-serif;padding:8px 44px;border-radius:20px;opacity:0;white-space:nowrap;border:5px solid #ffd84d}
.tp .gros{color:#ff4b4b;border:12px solid #ff4b4b;border-radius:18px;padding:0 36px;transform:rotate(-5deg);background:rgba(255,255,255,.92)}
.mk{background:#fff;border:7px solid #111;border-radius:50%;padding:10px;width:200px;height:200px;justify-content:center}.mk svg{height:150px;width:auto}
.pola{background:#f4ead0;padding:18px 18px 12px;box-shadow:0 12px 0 rgba(0,0,0,.4);display:flex;flex-direction:column;align-items:center}.pola .des{background:#fff;padding:8px 16px}
.leg{font:700 30px 'DejaVu Sans Mono','Courier New',monospace;color:#222;margin-top:10px;white-space:nowrap}
.pd .mot.seul{background:#fffbe6;color:#222;font-family:'DejaVu Sans Mono','Courier New',monospace;border-radius:2px;box-shadow:0 10px 0 rgba(0,0,0,.4)}.pd .titre{color:#111}
.el{position:absolute;opacity:0;display:flex;flex-direction:column;align-items:center;gap:14px}.des{height:250px;display:flex;align-items:center;justify-content:center}.des>svg{height:250px;width:auto}.des.sc{height:auto}.des.sc>svg{height:340px;width:auto}
.titre{position:absolute;left:0;right:0;top:34px;text-align:center;font:700 54px 'Kalam','Trebuchet MS',Verdana,sans-serif;color:#111}
.titre b{display:inline-block;background:#111;color:#fff;border-radius:50%;width:74px;height:74px;line-height:74px;margin-right:18px}
.mot{background:#ffd84d;color:#111;font:700 40px 'Kalam','Trebuchet MS',Verdana,sans-serif;padding:7px 20px;border-radius:10px;white-space:nowrap}.mot.seul{font-size:56px;padding:12px 28px}
.gros{font:700 130px 'Kalam','Trebuchet MS',Verdana,sans-serif;white-space:nowrap;letter-spacing:3px;color:#111}"""
STYLE = open(os.path.join(ICI, "style.txt")).read().strip() if os.path.exists(os.path.join(ICI, "style.txt")) else ""
if STYLE == "documentaire":
    CSS += """
html,body,#root{background:#07090d}.des>svg,.masc svg{filter:none}.mot{transform:none}
.bg>svg{filter:saturate(.62) brightness(.8) contrast(1.12)}
.page::after{content:"";position:absolute;inset:0;background:radial-gradient(ellipse at 50% 46%,rgba(0,0,0,0) 42%,rgba(0,0,0,.78) 100%);pointer-events:none;z-index:3}
.page::before{content:"";position:absolute;left:0;right:0;top:0;height:84px;background:#000;z-index:6;box-shadow:0 996px 0 #000}
#root::after{content:"";position:absolute;inset:0;z-index:9;pointer-events:none;opacity:.13;background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='300' height='300'><filter id='g'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' seed='7'/><feColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 .9 0'/></filter><rect width='300' height='300' filter='url(%23g)'/></svg>")}
.ps .des>svg{filter:brightness(0) drop-shadow(0 0 3px rgba(255,214,140,.95)) drop-shadow(0 0 26px rgba(255,186,90,.5))}
.pf .el:not(.ps):not(.tp) .des>svg{filter:grayscale(.55) contrast(1.05) drop-shadow(0 0 2px rgba(255,214,140,.7)) drop-shadow(0 12px 26px rgba(0,0,0,.7))}
.pf .titre,.pf .titre.libre{left:72px;right:auto;top:108px;z-index:7;background:none;border:0;border-left:6px solid #d8b25a;border-radius:0;color:#e9e3d2;font:700 38px 'DejaVu Serif',Georgia,serif;letter-spacing:6px;text-transform:uppercase;padding:2px 0 2px 22px;text-shadow:0 2px 10px #000}
.pf .titre b{display:none}
.cap{bottom:122px;z-index:7;background:none;border:0;border-bottom:3px solid #d8b25a;border-radius:0;color:#f3efe4;font:500 58px 'DejaVu Serif',Georgia,serif;letter-spacing:1px;padding:6px 18px;text-shadow:0 2px 14px #000,0 0 4px #000}
.tp .gros{color:#f3efe4;border:0;background:none;transform:none;font:700 118px 'DejaVu Serif',Georgia,serif;letter-spacing:12px;text-shadow:0 4px 34px #000;padding:0}
.mk{display:none}
.pd .titre{color:#e9e3d2;font:700 30px 'DejaVu Serif',Georgia,serif;letter-spacing:6px;text-transform:uppercase;text-align:left;left:72px;top:108px;z-index:7}
.pola{background:#e6dcc0;box-shadow:0 18px 40px rgba(0,0,0,.75)}.pola .des>svg{filter:grayscale(1) contrast(1.15)}.pola .des{background:#f4f0e4}
.pd .gros{color:#f3efe4;font:700 110px 'DejaVu Serif',Georgia,serif;letter-spacing:12px}
#intro{background:#07090d !important}#introsol,#intromasc{display:none}
#introtxt.mot{background:none;border:0 !important;border-top:3px solid #d8b25a !important;border-bottom:3px solid #d8b25a !important;border-radius:0;color:#e9e3d2;font:700 58px 'DejaVu Serif',Georgia,serif !important;letter-spacing:14px;text-transform:uppercase;padding:22px 30px !important}"""
doc = (f'<!doctype html><html lang="en"><head><meta charset="UTF-8"/><meta name="viewport" content="width=1920, height=1080"/><script src="node_modules/gsap/dist/gsap.min.js"></script><style>{CSS}</style></head><body><svg width="0" height="0" style="position:absolute"><filter id="main" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence id="tb" type="fractalNoise" baseFrequency="0.02" numOctaves="2" seed="1" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="6" xChannelSelector="R" yChannelSelector="G"/></filter></svg>'
       f'<div id="root" data-composition-id="main" data-start="0" data-duration="{TOTAL:.2f}" data-width="1920" data-height="1080" data-fps="24">' + "\n".join(html) +
       f'<div id="intro" class="clip" data-start="0" data-duration="{INTRO:.2f}" data-track-index="3" style="position:absolute;inset:0;background:#fcfaf3;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px"><svg id="introsol" width="760" height="760" viewBox="-380 -380 760 760" style="position:absolute;left:580px;top:70px"><circle r="250" fill="#ffd84d"/><path d="M0 -250 L26 -330 L-26 -330Z" fill="#ffd84d" transform="rotate(0)"/><path d="M0 -250 L26 -330 L-26 -330Z" fill="#ffd84d" transform="rotate(30)"/><path d="M0 -250 L26 -330 L-26 -330Z" fill="#ffd84d" transform="rotate(60)"/><path d="M0 -250 L26 -330 L-26 -330Z" fill="#ffd84d" transform="rotate(90)"/><path d="M0 -250 L26 -330 L-26 -330Z" fill="#ffd84d" transform="rotate(120)"/><path d="M0 -250 L26 -330 L-26 -330Z" fill="#ffd84d" transform="rotate(150)"/><path d="M0 -250 L26 -330 L-26 -330Z" fill="#ffd84d" transform="rotate(180)"/><path d="M0 -250 L26 -330 L-26 -330Z" fill="#ffd84d" transform="rotate(210)"/><path d="M0 -250 L26 -330 L-26 -330Z" fill="#ffd84d" transform="rotate(240)"/><path d="M0 -250 L26 -330 L-26 -330Z" fill="#ffd84d" transform="rotate(270)"/><path d="M0 -250 L26 -330 L-26 -330Z" fill="#ffd84d" transform="rotate(300)"/><path d="M0 -250 L26 -330 L-26 -330Z" fill="#ffd84d" transform="rotate(330)"/></svg><div id="intromasc" class="masc" style="height:470px;position:relative;margin-top:-60px">{IC.doodle("joie").replace("<svg ", '<svg style="height:470px;width:auto" ', 1)}</div><div id="introtxt" class="mot" style="font-size:86px;padding:14px 44px;position:relative;border:6px solid #111">strange cases, explained.</div></div>' + f'<audio id="voix" class="clip" data-start="0" data-duration="{TOTAL:.2f}" data-track-index="4" src="voix.wav"></audio></div><script>const tl=gsap.timeline({{paused:true}});\n' + "\n".join(js) +
       '\n' + "".join(f'tl.set("#tb",{{attr:{{seed:{1 + i % 4}}}}},{i / 3:.2f});' for i in range(int(TOTAL * 3))) + '\ngsap.config({nullTargetWarn:false});gsap.set(".pp",{scaleY:0,transformOrigin:"50% 0%"});gsap.set("#introsol",{scale:.1,transformOrigin:"50% 50%"});tl.to("#introsol",{scale:1,duration:.4,ease:"back.out(1.8)"},.05);tl.to("#introsol",{rotation:40,duration:2.4,ease:"none"},.1);gsap.set("#intromasc",{scale:.2,rotation:-20});gsap.set("#introtxt",{scale:.4,opacity:0});tl.to("#intromasc",{scale:1,rotation:0,duration:.45,ease:"back.out(2.4)"},.15);tl.to("#introtxt",{scale:1,opacity:1,duration:.3,ease:"back.out(2)"},.75);tl.to("#intromasc",{y:-24,duration:.18,yoyo:true,repeat:1},1.25);tl.to("#intro",{opacity:0,duration:.25},' + f'{INTRO - .3:.2f}' + ');'+'\n' + TRACE + '\nwindow.__timelines=window.__timelines||{};window.__timelines["main"]=tl;tl.seek(0);</script></body></html>')
open(os.path.join(ICI, "index.html"), "w", encoding="utf-8").write(doc)

# ---------- le son : voix + bruitages + musique d'origine (synthèse, aucun échantillon repris) ----------
rng = np.random.default_rng(7); N = len(audio); piste = np.zeros(N + SR * 2, dtype=np.float32)
def pose(tt, x, v=1.0):
    i = int(tt * SR); piste[i:i + len(x)] += (x * v).astype(np.float32)[:len(piste) - i]
def env(m, d): return np.exp(-np.arange(m) / (SR * d))
def pop():
    m = int(SR * .07); f = np.linspace(700, 1500, m); return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(m, .018)
def coup(f0=62, d=.09, long=.35):
    m = int(SR * long); f = f0 * (1 + 1.5 * env(m, .02)); return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(m, d)
COUP = coup()
# Bruitages : jamais deux fois le même, et pas à chaque dessin. Un « pop » seulement s'il n'y a rien eu depuis 3,5 s ; hauteur, timbre et force tirés au sort.
def pop_v(k):
    m = int(SR * (.05 + .03 * rng.random())); f0 = 520 * 2 ** (rng.integers(-3, 6) / 12); f = np.linspace(f0, f0 * (1.6 + .6 * rng.random()), m)
    x = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(m, .012 + .01 * rng.random())
    if k % 3 == 2: x = x * .6 + rng.standard_normal(m) * env(m, .006) * .25   # une fois sur trois : un frottement de crayon
    return x
dern, NBR = -9.0, 0
for tt, typ in sorted(SONS):
    if typ != "pop": pose(tt, coup(52 + 20 * rng.random(), .07 + .04 * rng.random()), .30 + .1 * rng.random()); dern = tt; NBR += 1
    elif tt - dern >= 3.5: pose(tt, pop_v(NBR), .05 + .03 * rng.random()); dern = tt; NBR += 1
def note(f, d=.32):
    m = int(SR * d); tps = np.arange(m) / SR; return (np.sin(2 * np.pi * f * tps) + .4 * np.sin(2 * np.pi * 2 * f * tps) + .15 * np.sin(2 * np.pi * 3 * f * tps)) * env(m, .11) * np.minimum(1, tps / .008)
for k, f in enumerate((392.0, 493.88, 587.33)): pose(.15 + k * .2, note(f), .32)
pose(.78, note(783.99, .7), .30); pose(.78, COUP, .5)
# Musique : une ambiance par sujet (tonalité, tempo, motif), qui évolue à l'intérieur du sujet, avec un silence entre deux sujets. Pas de batterie en continu.
def hz(n): return 440.0 * 2 ** (n / 12)
AMB = [  # (tempo, accords en demi-tons depuis la4, motif d'arpège, pulsation douce ?)
    (84, [(-12, -9, -5), (-16, -12, -9), (-21, -17, -14), (-14, -10, -7)], (0, 1, 2, 1), False),      # la mineur
    (66, [(-19, -16, -12), (-23, -19, -16), (-16, -12, -9), (-21, -17, -14)], (2, 1, 0, None), False),  # ré mineur, lent
    (90, [(-17, -14, -10), (-21, -17, -14), (-14, -10, -7), (-19, -15, -12)], (0, 2, 1, 2), True),     # mi mineur, plus vif
    (72, [(-21, -18, -14), (-13, -9, -6), (-18, -14, -11), (-23, -19, -16)], (0, None, 1, 2), False),  # do mineur
    (78, [(-14, -11, -7), (-18, -14, -11), (-23, -19, -16), (-16, -12, -9)], (2, 0, 1, None), True),   # sol mineur
    (60, [(-10, -7, -3), (-14, -10, -7), (-19, -15, -12), (-12, -8, -5)], (0, None, 2, None), False)]  # si mineur, très calme
mus = np.zeros_like(piste); bornes = sorted({p["sujet"]: p["debut"] for p in reversed(PH)}.values()) + [TOTAL]; bornes[0] = INTRO
for si in range(len(bornes) - 1):
    a, z = bornes[si] + (0 if si == 0 else 1.2), bornes[si + 1] - 2.8   # 4 s de calme entre deux sujets
    if z - a < 8: continue
    bpm, acc, motif, pulse = AMB[si % len(AMB)]; bt = 60 / bpm; seg = np.zeros(int((z - a) * SR) + SR, dtype=np.float32); K0 = coup(50, .1, .35)
    for mes in range(int((z - a) / (bt * 4)) + 1):
        i = int(mes * bt * 4 * SR); m = int(SR * bt * 4); tps = np.arange(m) / SR; e = np.minimum(1, tps / .9) * np.minimum(1, (m / SR - tps) / 1.0)
        ch = acc[mes % 4]; x = sum(np.sin(2 * np.pi * hz(n) * tps) + .25 * np.sin(2 * np.pi * hz(n) * 2.003 * tps) for n in ch) * e / 3
        q = min(m, len(seg) - i); seg[i:i + q] += x[:q] * .20
        respire = mes % 8 >= 6   # deux mesures sur huit : la nappe seule
        if mes >= 2 and not respire:
            for b in range(4):
                k = motif[(b + mes // 4) % 4]
                if k is None or rng.random() < .2: continue
                nt = note(hz(ch[k] + 12), .5); ii = i + int(b * bt * SR); q = min(len(nt), len(seg) - ii)
                if q > 0: seg[ii:ii + q] += nt[:q] * (.07 + .03 * rng.random())
        if pulse and mes >= 4 and not respire:
            for b in (0, 2):
                ii = i + int(b * bt * SR); q = min(len(K0), len(seg) - ii)
                if q > 0: seg[ii:ii + q] += K0[:q] * .22
    L = int((z - a) * SR); seg = seg[:L]; f_ = np.ones(L); q = int(SR * 2.5); f_[:q] = np.linspace(0, 1, q); f_[-q:] = np.linspace(1, 0, q)
    i0 = int(a * SR); mus[i0:i0 + L] += (seg * f_).astype(np.float32)[:len(mus) - i0]
# Niveau : la musique 24 dB sous la voix, mesurée, pas au jugé.
parle = np.abs(audio) > .02; rv = float(np.sqrt(np.mean(audio[parle] ** 2))) if parle.any() else .1; joue = np.abs(mus[:N]) > 1e-4; rm = float(np.sqrt(np.mean(mus[:N][joue] ** 2))) if joue.any() else 1
gm = rv * 10 ** (-24 / 20) / rm
mixe = audio + piste[:N] + mus[:N] * gm; mixe = mixe / max(1.0, np.abs(mixe).max() / .97)
json.dump({"bruitages_joues": NBR, "bruitages_demandes": len(SONS), "musique_sous_voix_dB": -24, "ambiances": [(round(bornes[k], 1), AMB[k % len(AMB)][0]) for k in range(len(bornes) - 1)]}, open(os.path.join(ICI, "son.json"), "w"))
sf.write(os.path.join(ICI, "voix.wav"), mixe.astype(np.float32), SR)

# ---------- fichiers d'accompagnement ----------
def hms(x): return f"{int(x // 60)}:{int(x % 60):02d}"
deb = {}
for p in PH: deb.setdefault(p["sujet"], p["debut"])
open(os.path.join(ICI, "chapitres.txt"), "w", encoding="utf-8").write("\n".join(f"{hms(0 if s == 0 else d)} {SUJ[s][1]}" for s, d in deb.items()) + "\n")
def st(x): return f"{int(x // 3600):02d}:{int(x % 3600 // 60):02d}:{int(x % 60):02d},{int(x * 1000 % 1000):03d}"
open(os.path.join(ICI, "sous-titres.srt"), "w", encoding="utf-8").write("\n".join(f"{i+1}\n{st(p['debut'])} --> {st(p['debut'] + p['duree'])}\n{p['texte']}\n" for i, p in enumerate(PH)))
json.dump({"total": round(TOTAL, 2), "phrases": [{k: (round(v, 2) if isinstance(v, float) else v) for k, v in p.items()} for p in PH]}, open(os.path.join(ICI, "temps.json"), "w"), ensure_ascii=False, indent=1)
print(f"{TOTAL:.1f} s ({hms(TOTAL)}), {len(SUJ)} sujets, {len(PH)} phrases, {len(pages)} pages, {len(SONS)} éléments, un toutes les {TOTAL/len(SONS):.1f} s")
