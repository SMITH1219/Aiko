"""Montage documentaire long : plusieurs plans par phrase, engin 3D incrusté, schémas, vraies archives.
usage : film.py apercu [cle,cle...] | film.py rendu <debut_s> <fin_s> <sortie> | film.py temps"""
import sys, os, json, subprocess, math, cv2, numpy as np, cairocffi as C, zlib
D = os.path.dirname(os.path.abspath(__file__)); W, H, FPS = 1920, 1080, 24; cv2.setNumThreads(1)
import soundfile as sf
P = [l.strip().split("|") for l in open(D + "/texte.txt") if l.strip()]; CAM = json.load(open(D + "/camera.json")); TX = json.load(open(D + "/titres.json"))
t = 0.35; S = []; LG = []
for n, p, im, txt in P:
    d = sf.info(f"{D}/voix/{n}.wav").duration; LG.append(dict(n=n, voix=t, deb=t - .22, txt=txt, im=im.split(","), d=d)); t += d + float(p)
LG[0]["deb"] = 0; TOTAL = t + .3
for a, b in zip(LG, LG[1:] + [None]):
    a["fin"] = b["deb"] if b else TOTAL; k = len(a["im"]); pt = CAM.get(a["n"], {}).get("coupes") or [i / k for i in range(k)]
    c = [a["deb"] + (a["fin"] - a["deb"]) * q for q in pt] + [a["fin"]]
    for i, im in enumerate(a["im"]): S.append(dict(n=a["n"], cle=a["n"] + (f".{i}" if i else ""), img=im, deb=c[i], fin=c[i + 1], l0=a["deb"], l1=a["fin"]))
GX, GY = np.meshgrid(np.linspace(0, W - 1, W // 4).astype(np.float32), np.linspace(0, H - 1, H // 4).astype(np.float32))
YY, XX = np.mgrid[0:H, 0:W].astype(np.float32); ray = np.sqrt(((XX - W/2) / (W * .62)) ** 2 + ((YY - H/2) / (H * .74)) ** 2)
VIG8 = (np.clip(1.06 - .62 * ray ** 2.3, .12, 1) * 255).clip(0, 255).astype(np.uint8)[..., None].repeat(3, 2)
rng = np.random.default_rng(5); GP = []
for _ in range(8):
    g = cv2.GaussianBlur(rng.normal(0, 1, (H, W)).astype(np.float32), (0, 0), .85); g *= 4.2 / g.std(); GP.append((cv2.merge([g.clip(0, 255).astype(np.uint8)] * 3), cv2.merge([(-g).clip(0, 255).astype(np.uint8)] * 3)))
def bruit(s, seed):
    from scipy.ndimage import gaussian_filter
    r = np.random.default_rng(seed); o = np.zeros((H // 4, W // 4), np.float32)
    for k, a in ((s, 1.), (s / 2, .5), (s / 4, .25)): b = gaussian_filter(r.normal(0, 1, o.shape).astype(np.float32), k, mode="wrap"); o += a * b / b.std()
    o = (o - o.min()) / (o.max() - o.min()); return np.hstack([np.clip((o - .42) * 2.6, 0, 1)] * 2)
BR = bruit(46, 8); x = np.arange(256) / 255.
def courbe(a, b): return (np.clip(np.interp(x, a, b), 0, 1) * 255).astype(np.uint8)
LUT = np.dstack([courbe([0, .25, .6, 1], [.035, .235, .585, .90]), courbe([0, .25, .6, 1], [.018, .205, .585, .925]), courbe([0, .25, .6, 1], [.012, .195, .60, .95])])
def grade(f, sat=.62): g = cv2.cvtColor(cv2.cvtColor(f, cv2.COLOR_BGR2GRAY), cv2.COLOR_GRAY2BGR); return cv2.LUT(cv2.addWeighted(f, sat, g, 1 - sat, 0), LUT)
def dou(u): u = min(1, max(0, u)); return u * u * (3 - 2 * u)
CACHE = {}
def garde(k, f, n=14):
    if k not in CACHE:
        if len(CACHE) > n: CACHE.pop(next(iter(CACHE)))
        CACHE[k] = f()
    return CACHE[k]
def charge(n):
    def f():
        pf = f"{D}/prof/{n}.png"; im = cv2.imread(f"{D}/net/{n}.png"); return im, (cv2.resize(cv2.imread(pf, 0), (im.shape[1] // 4, im.shape[0] // 4), interpolation=cv2.INTER_AREA).astype(np.float32) / 255 if os.path.exists(pf) else np.full((im.shape[0] // 4, im.shape[1] // 4), .45, np.float32))
    return garde(n, f)
def masque(n, sh):
    def f():
        m = cv2.imread(f'{D}/masque/{n}.png', 0); return np.zeros(sh[:2], np.float32) if m is None else cv2.resize(m, (sh[1], sh[0])).astype(np.float32) / 255
    return garde('m' + n, f)
def cam_auto(s):
    r = np.random.default_rng(zlib.crc32(s["cle"].encode())); g = r.choice([-1, 1]); z = (1.05, 1.05 + .022 * min(7, s["fin"] - s["deb"]) + .02); z = z if r.random() < .68 else z[::-1]
    c = dict(dx=float(g * r.uniform(60, 105)), dy=float(r.uniform(-18, 18)), z=z, brume=0); c.update(CAM.get("img:" + s["img"], {})); c.update(CAM.get(s["cle"], {})); return c
# ---- l'engin, image par image
def seq(nom, k):
    def f(): return cv2.imread(f"{D}/eng/{nom}/{int(k):04d}.png", -1)
    return garde((nom, int(k)), f)
def bbox(a): m = a[..., 3] > 8; y = np.where(m.any(1))[0]; q = np.where(m.any(0))[0]; return q[0], q[-1] + 1, y[0], y[-1] + 1
def chauffe(a, k):
    """métal chauffé au rouge : k=1 rouge vif, 0 acier"""
    if k <= .01: return a
    l = cv2.cvtColor(a[..., :3], cv2.COLOR_BGR2GRAY).astype(np.float32) / 255; yy = np.linspace(0, 1, a.shape[0], dtype=np.float32)[:, None]; h = np.clip(.42 + l * 1.15 + .16 * yy, 0, 1.25)
    h2 = np.clip(l * 1.0 + .30 + .12 * yy, 0, 1.2); r = np.dstack([.03 + h2 ** 4 * .30, .035 + h2 ** 3 * .42, np.clip(.50 + h2 * .55, 0, 1)]) * 255; o = a.copy(); o[..., :3] = (a[..., :3] * (1 - k) + r * k).clip(0, 255).astype(np.uint8); return o
def colle(f, a, X, Y, larg_, occl=None, ang=0., teinte=(1, 1, 1), brume=0., flou=.7, halo=None, fond=(150, 150, 146)):
    """a : image BGRA détourée ; X,Y : centre ; larg_ : largeur voulue ; occl : masque (H,W) de ce qui passe devant"""
    h, w = a.shape[:2]; e = larg_ / w; M = cv2.getRotationMatrix2D((w / 2, h / 2), ang, e); M[0, 2] += X - w / 2; M[1, 2] += Y - h / 2
    p = a.astype(np.float32); p[..., :3] *= p[..., 3:] / 255
    if e < .6: s_ = .42 / e; p = cv2.GaussianBlur(p, (0, 0), s_)
    b = cv2.warpAffine(p, M, (W, H), flags=cv2.INTER_LINEAR)
    if flou: b = cv2.GaussianBlur(b, (0, 0), flou)
    al = b[..., 3:] / 255; c = b[..., :3] * np.array(teinte, np.float32); c = c * (1 - brume) + np.array(fond, np.float32) * al * brume
    if occl is not None: al = al * (1 - occl[..., None]); c = c * (1 - occl[..., None])
    o = f.astype(np.float32) * (1 - al) + c
    if halo:
        col, force, ray_ = halo; q = cv2.resize(b[..., 3], (W // 8, H // 8), interpolation=cv2.INTER_AREA) / 255; q = cv2.GaussianBlur(q, (0, 0), ray_ / 8) * .7 + cv2.GaussianBlur(q, (0, 0), ray_ / 2.4) * .8; q = cv2.resize(q, (W, H))[..., None] * force / 255
        if occl is not None: q = q * (1 - .75 * occl[..., None])
        o = o + q * np.array(col, np.float32) * (1 - o / 300).clip(.1, 1)
    return o.clip(0, 255).astype(np.uint8)
def ombre(f, X, Y, rx, ry, force, occl=None):
    r = np.sqrt(((GX - X) / rx) ** 2 + ((GY - Y) / ry) ** 2); m = np.clip(1.25 - r, 0, 1) ** 1.3 * force; m = cv2.resize(cv2.GaussianBlur(m, (0, 0), 5), (W, H))
    if occl is not None: m = m * (1 - occl)
    return (f * (1 - m[..., None])).astype(np.uint8)
VOL = json.load(open(D + "/engin.json"))
def plan(s, tt):
    v = VOL.get(s["img"]); c = cam_auto(s); im, dp = charge(v["fond"] if v else c.get("img", s["img"])); dur = max(.1, s["fin"] - s["deb"]); q = tt - s["deb"]; u = q / dur; e = u * .8 + dou(u) * .2 - .5
    if v: c.update(v.get("cam", {}))
    ih, iw = im.shape[:2]; z = c["z"][0] + (c["z"][1] - c["z"][0]) * (e + .5); k = min(iw / W, ih / H) / z; cx, cy = iw / 2 + c.get("cx", 0) * iw, ih / 2 + c.get("cy", 0) * ih; ec = iw / 2240
    tr = tt * 1.7; bx, by = (1.6 * math.sin(tr * .9) + 1.0 * math.sin(tr * 2.3)) * ec, 1.3 * math.sin(tr * 1.1 + 1) * ec
    if c.get("secousse"): a_ = c["secousse"] * (v["force"](q) if v and callable(v.get("force")) else 1); bx += a_ * math.sin(tt * 61) ; by += a_ * math.sin(tt * 47 + 1)
    dx, dy = c["dx"] * ec, c.get("dy", 0) * ec
    sx = (GX - W/2) * k + cx + dx * e * .45 + bx; sy = (GY - H/2) * k + cy + dy * e * .45 + by
    d = cv2.remap(dp, sx / 4, sy / 4, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE) - .45; push = (z - 1) * .10
    sx = sx + dx * e * d - (sx - cx) * d * push; sy = sy + dy * e * d - (sy - cy) * d * push
    mx, my = cv2.resize(sx, (W, H), interpolation=cv2.INTER_LINEAR), cv2.resize(sy, (W, H), interpolation=cv2.INTER_LINEAR)
    # resize décale d'un demi-pixel de grille : corrigé
    f = cv2.remap(im, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
    if c.get("lum"): f = cv2.convertScaleAbs(f, alpha=c["lum"])
    if v and v.get("effet"):
        def ecran(px, py, de=0.): return W/2 + (px * iw - cx - dx * e * (.45 + de) - bx) / k, H/2 + (py * ih - cy - dy * e * (.45 + de) - by) / k
        f = EFFETS[v["effet"]](f, v, q, dur, ecran, iw / k / W, np.maximum(cv2.resize(d + .45, (W, H)), 2 * cv2.remap(masque(v['fond'], im.shape), mx, my, cv2.INTER_LINEAR)) if v.get('devant') else cv2.resize(d + .45, (W, H)))
    f = grade(f, c.get("sat", v.get("sat", .8) if v else .62))
    br = c.get("brume", 0)
    if br:
        o = int(tt * 7) % (W // 4); m = BR[:, o:o + W // 4] * (np.clip(.62 - d, 0, 1) ** 1.2) * br; m = cv2.resize(m, (W, H))[..., None]; f = (f * (1 - m) + np.array([168, 162, 152], np.float32) * m).astype(np.uint8)
    return f
# ---- effets : l'engin dans les décors
ROUGE = ((16, 44, 255), 300, 90)
def occl_(v, dep, k="devant"): 
    th = v.get(k); return None if th is None else np.clip((dep - th) / .05, 0, 1).astype(np.float32)
def pose_e(f, v, q, dur, E, ek, dep, rouge=0., img=None, dX=0., dY=0., halo=None, ang=0., ombre_=1.):
    a = img if img is not None else garde("pose!", lambda: (lambda A: A[slice(*bbox(A)[2:]), slice(*bbox(A)[:2])])(cv2.imread(D + "/eng/pose/0000.png", -1)))
    X, Y = E(v["x"], v["y"], v.get("z", 0)); L = v["l"] * W * ek; oc = occl_(v, dep); X += dX * W; Y += dY * H
    if ombre_ and v.get("sol"): f = ombre(f, X, Y + L * .125, L * .46, L * .055, .9 * ombre_, oc); f = ombre(f, X, Y + L * .12, L * .20, L * .022, .9 * ombre_, oc)
    if rouge > 0:
        a = chauffe(a, rouge); halo = (ROUGE[0], ROUGE[1] * rouge * 1.5, L * .25)
    return colle(f, a, X, Y, L, oc, ang, v.get("teinte", (1, 1, 1)), v.get("voile", .06), v.get("flou", .8), halo, v.get("fogc", (150, 150, 146)))
def f_ciel(f, v, q, dur, E, ek, dep):
    u = q / dur
    for (x0, y0, x1, y1, l0, l1, ph) in v["objets"]:
        w = u if not v.get("fuite") else u ** 2.2; vv = dict(v, x=x0 + (x1 - x0) * w, y=y0 + (y1 - y0) * w, l=l0 + (l1 - l0) * w); f = pose_e(f, vv, q, dur, E, ek, dep, .92 + .08 * math.sin(q * 5 + ph), ang=2.2 * math.sin(q * 1.3 + ph))
    return f
def f_pose(f, v, q, dur, E, ek, dep): return pose_e(f, v, q, dur, E, ek, dep, v.get("rouge", 0) * (1 - .0 * q), halo=v.get("halo") and (tuple(v["halo"][0]), v["halo"][1], v["halo"][2]))
def f_atterrit(f, v, q, dur, E, ek, dep):
    u = dou(q / (dur * .72)); return pose_e(f, v, q, dur, E, ek, dep, 1., dY=-.42 * (1 - u) ** 1.5, ang=2.5 * math.sin(q * 1.6) * (1 - u), ombre_=u ** 2)
def f_rouge(f, v, q, dur, E, ek, dep): return pose_e(f, v, q, dur, E, ek, dep, 1 - dou((q - .5) / (dur - 1.4)))
def f_seq(f, v, q, dur, E, ek, dep):
    N = v["n"]; k = min(N[1] - 1, N[0] + max(0, q - v.get("att", 0)) * v.get("ips", 24)); i = int(k); a = seq(v["seq"], i); r = k - i
    if r > .02 and i + 1 < N[1]: a = cv2.addWeighted(a, 1 - r, seq(v["seq"], i + 1), r, 0)
    X, Y = E(v["x"], v["y"], v.get("z", 0)); L = v["l"] * W * ek; oc = occl_(v, dep); u = q / dur
    if v.get("sol"): f = ombre(f, X, Y + L * .115 * v.get("ks", 1), L * .30, L * .05, .8 * (1 - min(1, u * 1.5)), oc)
    h = v.get("halo"); h = h and (tuple(h[0]), h[1] * (dou((q - .5) / 1.2) if v["seq"] == "porte" else 1), h[2]); mo = v.get("monte", 0) * max(0, u) ** 2.4
    return colle(f, a, X, Y - mo * H, L * (1 - .35 * mo), oc, 0, v.get("teinte", (1, 1, 1)), v.get("voile", .04) + .25 * mo, v.get("flou", .7), h)
def f_plein(f, v, q, dur, E, ek, dep):
    a = garde(v["seq"] + "!", lambda: cv2.imread(D + "/eng/" + v["seq"] + "/0000.png", -1)); u = q / dur; g = cv2.GaussianBlur(f, (0, 0), 14); g = cv2.convertScaleAbs(g, alpha=.75); z = 1.04 + .10 * u; o = colle(g, a, W/2 + 40 * (u - .5), H/2 + v.get("dy", 0) * H, W * z, None, flou=.5)
    if v.get("flash"):
        k = dou((q - .25) / .22) * (1 - .55 * dou((q - .7) / 1.2)); X, Y = W * v["fx"], H * v["fy"]; r = np.sqrt(((GX - X) / 1.25) ** 2 + (GY - Y) ** 2); m = np.clip(np.exp(-r / (120 + 900 * k)) * 2.1 * k, 0, 1.3); m = cv2.resize(m, (W, H))[..., None]; o = (o + m * np.array([150, 215, 255], np.float32) * 1.15).clip(0, 255).astype(np.uint8)
    return o
EFFETS = dict(ciel=f_ciel, pose=f_pose, atterrit=f_atterrit, rouge=f_rouge, seq=f_seq, plein=f_plein)
# ---- carte (Natural Earth, domaine public)
def anneaux(g):
    if g["type"] == "Polygon": return g["coordinates"]
    if g["type"] == "MultiPolygon": return [r for p in g["coordinates"] for r in p]
    return [g["coordinates"]] if g["type"] == "LineString" else g["coordinates"] if g["type"] == "MultiLineString" else []
LAT0, LON0 = 49.69, -95.32; WIN = (49.895, -97.138); CO = {}
def merc(lon, lat): return math.radians(lon), math.log(math.tan(math.pi/4 + math.radians(lat)/2))
def couche(k):
    if k in CO: return CO[k]
    o = []
    for f in json.load(open(f"{D}/../pilote/ne_50m_{k}.geojson"))["features"]:
        if not f.get("geometry"): continue
        for r in anneaux(f["geometry"]):
            q = [merc(a[0], max(-80, min(84, a[1]))) for a in r]; xs = [a[0] for a in q]; ys = [a[1] for a in q]
            if max(xs) < math.radians(-150) or min(xs) > math.radians(-45) or max(ys) < .35: continue
            o.append(q)
    CO[k] = o; return o
def police(c, nom, taille, gras=False, it=False): c.select_font_face(nom, C.FONT_SLANT_ITALIC if it else C.FONT_SLANT_NORMAL, C.FONT_WEIGHT_BOLD if gras else C.FONT_WEIGHT_NORMAL); c.set_font_size(taille)
def esp(c, s, X, Y, e, a=1, col=(.95, .93, .88)):
    c.set_source_rgba(*col, a)
    for ch in s: c.move_to(X, Y); c.show_text(ch); X += c.text_extents(ch)[4] + e
    return X
def larg(c, s, e): return sum(c.text_extents(ch)[4] + e for ch in s) - e
def surf(): b = np.zeros((H, W, 4), np.uint8); return b, C.Context(C.ImageSurface.create_for_data(memoryview(b.reshape(-1)), C.FORMAT_ARGB32, W, H, W * 4))
def carte(s, tt):
    tt = tt - s["deb"]; u = dou((tt - .1) / (s["fin"] - s["deb"] - .8)); e = math.exp(math.log(1500) + (math.log(23000) - math.log(1500)) * u); mx, my = merc(LON0 - 1.0 * (1 - u) * 4 - .35, LAT0 + 3.2 * (1 - u) ** 1.4 + .35)
    b, c = surf(); c.set_source_rgb(.07, .10, .125); c.paint(); tf = lambda q: (W/2 + (q[0] - mx) * e, H/2 - (q[1] - my) * e)
    def trace(k, fill, line, lw):
        for q in couche(k):
            pts = [tf(a) for a in q]
            if max(p[0] for p in pts) < -50 or min(p[0] for p in pts) > W + 50 or max(p[1] for p in pts) < -50 or min(p[1] for p in pts) > H + 50: continue
            c.move_to(*pts[0]); [c.line_to(*p) for p in pts[1:]]
            if fill: c.close_path(); c.set_source_rgb(*fill); c.fill_preserve()
            c.set_source_rgba(*line); c.set_line_width(lw); c.stroke()
    trace("admin_0_countries", (.235, .26, .245), (.78, .76, .66, .9), 2.2); trace("admin_1_states_provinces_lines", None, (.8, .78, .68, .5), 1.6); trace("lakes", (.085, .125, .155), (.55, .62, .62, .5), 1)
    a1 = dou((tt - 1.6) / .8)
    if a1 > 0:
        A = tf(merc(WIN[1], WIN[0])); X, Y = tf(merc(LON0, LAT0)); c.set_source_rgba(.95, .9, .78, a1 * .85); c.arc(*A, 7, 0, 7); c.fill(); police(c, "Inter", 36); esp(c, "Winnipeg", A[0] + 18, A[1] - 22, 2, a1 * .85); a2 = dou((tt - 2.0) / 1.5)
        c.set_source_rgba(.86, .66, .33, .9); c.set_line_width(4); c.move_to(*A); c.curve_to(A[0] + (X - A[0]) * .35 * a2, A[1] + 8, A[0] + (X - A[0]) * .7 * a2, A[1] + (Y - A[1]) * a2 * .8, A[0] + (X - A[0]) * a2, A[1] + (Y - A[1]) * a2); c.stroke(); a3 = dou((tt - 3.1) / .6)
        if a3 > 0:
            for q in (0, .5): r = ((tt * .55 + q) % 1); c.set_source_rgba(.9, .3, .2, (1 - r) * .8 * a3); c.set_line_width(3); c.arc(X, Y, 10 + r * 62, 0, 7); c.stroke()
            c.set_source_rgba(.92, .33, .22, a3); c.arc(X, Y, 9, 0, 7); c.fill(); police(c, "Inter", 46, True); esp(c, "FALCON LAKE", X + 34, Y - 18, 5, a3); police(c, "Inter", 27); esp(c, "Manitoba, Canada", X + 36, Y + 24, 1.5, a3 * .8)
    return b[..., :3].copy()
# ---- schémas : torses dessinés, taches irrégulières contre grille
PAPIER = None
def papier():
    global PAPIER
    if PAPIER is None:
        r = np.random.default_rng(2); g = cv2.GaussianBlur(r.normal(0, 1, (H, W)).astype(np.float32), (0, 0), 1.2); g /= g.std(); h = cv2.resize(BR[:, :W // 4], (W, H)); l = 1 - .5 * np.clip(ray - .15, 0, 1) ** 1.4; PAPIER = ((np.array([24, 29, 31], np.float32) + 9 * h[..., None] + 1.1 * g[..., None]) * l[..., None] * 1.25).clip(0, 255).astype(np.uint8)
    return PAPIER.copy()
def torse(c, X, Y, e, a):
    c.save(); c.translate(X, Y); c.scale(e, e); c.set_line_width(3.2); c.set_line_join(C.LINE_JOIN_ROUND); c.set_line_cap(C.LINE_CAP_ROUND)
    def corps():
        c.move_to(-46, -330); c.curve_to(-48, -285, -70, -268, -150, -246); c.curve_to(-232, -224, -262, -170, -268, -80); c.line_to(-292, 150)
        c.move_to(46, -330); c.curve_to(48, -285, 70, -268, 150, -246); c.curve_to(232, -224, 262, -170, 268, -80); c.line_to(292, 150)
        c.move_to(-196, -70); c.curve_to(-188, 40, -172, 120, -176, 290); c.move_to(196, -70); c.curve_to(188, 40, 172, 120, 176, 290)
    c.set_source_rgba(.86, .82, .72, .10 * a); c.move_to(-46, -330); c.curve_to(-48, -285, -70, -268, -150, -246); c.curve_to(-205, -230, -200, -140, -196, -70); c.curve_to(-188, 40, -172, 120, -176, 290); c.line_to(176, 290); c.curve_to(172, 120, 188, 40, 196, -70); c.curve_to(200, -140, 205, -230, 150, -246); c.curve_to(70, -268, 48, -285, 46, -330); c.close_path(); c.fill()
    corps(); c.set_source_rgba(.90, .86, .76, .85 * a); c.stroke(); c.set_line_width(2); c.set_source_rgba(.90, .86, .76, .38 * a)
    c.move_to(-120, -238); c.curve_to(-70, -222, -40, -222, -14, -214); c.move_to(120, -238); c.curve_to(70, -222, 40, -222, 14, -214); c.move_to(-150, -78); c.curve_to(-110, -42, -50, -44, -8, -62); c.move_to(150, -78); c.curve_to(110, -42, 50, -44, 8, -62); c.move_to(0, -200); c.line_to(0, 150); c.move_to(-88, 60); c.curve_to(-70, 20, -30, -10, 0, -12); c.curve_to(30, -10, 70, 20, 88, 60); c.stroke(); c.arc(0, 196, 6, 0, 7); c.stroke(); c.restore()
def grille_(c, X, Y, e, u):
    n = 0
    for i in range(6):
        for j in range(6):
            a = dou(u * 36 / 9 - n / 9); n += 1
            if a > 0: c.set_source_rgba(.80, .25, .16, .92 * a); c.arc(X + (j - 2.5) * 36 * e, Y + (38 + (i - 2.5) * 36) * e, 9.5 * e * (.6 + .4 * a), 0, 7); c.fill()
def taches(c, X, Y, e, u):
    r = np.random.default_rng(11); L = [(-70, -20, 24), (34, -48, 30), (96, 20, 20), (-28, 58, 34), (58, 92, 26), (-92, 104, 18), (8, 138, 20), (-6, 4, 13)]
    for i, (dx, dy, R) in enumerate(L):
        a = dou(u * 3.2 - i * .28)
        if a <= 0: r.random(24); continue
        ph = r.random(24); pts = [(X + (dx + R * (.72 + .5 * ph[k]) * math.cos(k * math.pi / 6)) * e, Y + (dy + R * (.62 + .5 * ph[k + 12]) * math.sin(k * math.pi / 6)) * e) for k in range(12)]
        m = [((pts[k][0] + pts[(k + 1) % 12][0]) / 2, (pts[k][1] + pts[(k + 1) % 12][1]) / 2) for k in range(12)]; c.move_to(*m[-1])
        for k in range(12): p, q = pts[k], m[k]; z = c.get_current_point(); c.curve_to(z[0] + (p[0] - z[0]) * .67, z[1] + (p[1] - z[1]) * .67, q[0] + (p[0] - q[0]) * .67, q[1] + (p[1] - q[1]) * .67, *q)
        c.close_path(); c.set_source_rgba(.78, .27, .17, .80 * a); c.fill_preserve(); c.set_source_rgba(.55, .14, .09, .6 * a); c.set_line_width(2.5 * e); c.stroke()
def centre(c, s, X, Y, e=2, a=1, col=(.95, .93, .88)): esp(c, s, X - larg(c, s, e) / 2, Y, e, a, col)
OR = (.88, .69, .38)
def schema(s, tt):
    q = tt - s["deb"]; dur = s["fin"] - s["deb"]; f = papier(); b, c = surf(); k = s["img"][7:]; zo = 1 + .035 * q / dur; c.translate(W/2, H/2); c.scale(zo, zo); c.translate(-W/2, -H/2)
    if k == "g": torse(c, W/2, 545, 1.2, dou(q / .6)); grille_(c, W/2, 545, 1.2, (q - .7) / 1.6 if s["n"] == "k2" else 2)
    if k == "m": torse(c, W/2, 545, 1.2, dou(q / .6)); taches(c, W/2, 545, 1.2, (q - 3.4) / 1.8 if s["n"] == "k5" else 2) if q > 3.4 or s["n"] != "k5" else None; police(c, "Inter", 34, True); centre(c, "MAY 1967", W/2, 985, 5, dou((q - 1.2) / .5), OR)
    if k == "2":
        for X, T, d, fn in ((620, "MAY 1967", .1, taches), (1300, "JANUARY 1968", .8, grille_)):
            a = dou((q - d) / .6); torse(c, X, 520, 1.05, a); fn(c, X, 520, 1.05, max(0, (q - d - .1) / .8)); police(c, "Inter", 38, True); centre(c, T, X, 905, 5, a, OR); police(c, "Inter", 28); centre(c, "irregular blotches" if fn is taches else "an even grid", X, 953, 1.5, a, (.86, .83, .76))
        c.set_source_rgba(.9, .87, .78, .3 * dou(q)); c.set_line_width(2); c.move_to(960, 240); c.line_to(960, 930); c.stroke()
    if k == "t":
        MO = ["MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC", "JAN"]; x0, x1, y = 260, 1660, 560; pas = (x1 - x0) / 8; u = dou((q - .3) / (dur * .62)); c.set_line_width(3); c.set_source_rgba(.9, .87, .78, .35); c.move_to(x0, y); c.line_to(x1, y); c.stroke(); c.set_source_rgba(.82, .27, .17, 1); c.set_line_width(7); c.move_to(x0, y); c.line_to(x0 + (x1 - x0) * u, y); c.stroke()
        for i, m in enumerate(MO):
            on = u * 8 >= i - .02; c.set_source_rgba(*((.88, .34, .22) if on else (.6, .58, .52)), 1); c.new_path(); c.arc(x0 + i * pas, y, 10 if on else 6, 0, 7); c.fill(); police(c, "Inter", 27, on); centre(c, m, x0 + i * pas, y + 62, 2, 1 if on else .5)
        police(c, "Inter", 40, True); centre(c, "THE BURNS", x0 + 40, y - 74, 3, dou(q / .5)); police(c, "Inter", 28); centre(c, "May 20, 1967", x0 + 40, y - 34, 1, dou(q / .5), OR); a = dou((u - .97) / .03); police(c, "Inter", 40, True); centre(c, "THE PHOTOGRAPH", x1 - 60, y - 74, 3, a); police(c, "Inter", 28); centre(c, "January 17, 1968", x1 - 60, y - 34, 1, a, OR)
        police(c, "EB Garamond", 92, it=True); centre(c, "eight months", W/2, y + 230, 0, dou((q - dur * .62) / .6))
    if k == "p":   # tirage photo posé sur une table : dessin, pas la vraie photo
        c.translate(W/2, H/2 + 10); c.rotate(-.045 + .02 * q / dur); c.set_source_rgba(0, 0, 0, .35); [(c.rectangle(-330 - j, -400 + 12 - j, 660 + 2 * j, 820 + 2 * j), c.fill()) for j in (18, 10, 4)]; c.set_source_rgb(.80, .77, .69); c.rectangle(-330, -400, 660, 820); c.fill(); c.set_source_rgb(.17, .165, .155); c.rectangle(-300, -370, 600, 760); c.fill(); c.rectangle(-300, -370, 600, 760); c.clip(); a = dou((q - .1) / .5); torse(c, 0, 40, 1.12, a); grille_(c, 0, 40, 1.12, (q - 2.2) / 1.4 if s["n"] == "a5" else 2)
    if k == "c":   # pièce : dessin libre, sans copier la vraie
        lu = dou((q - 2.4) / 1.0); X, Y, R = W/2, H/2 + 6, 300; g = C.RadialGradient(X, Y, R * .6, X, Y, R * 2.1); g.add_color_stop_rgba(0, .35, .95, .55, .42 * lu); g.add_color_stop_rgba(1, .35, .95, .55, 0); c.set_source(g); c.paint(); g = C.LinearGradient(X - R, Y - R, X + R, Y + R)
        for p_, v_ in ((0, .86), (.35, .58), (.6, .74), (1, .34)): g.add_color_stop_rgb(p_, v_ * (1 - .62 * lu), v_ * (1 - .45 * lu), v_ * .98 * (1 - .55 * lu))
        c.new_path(); c.arc(X, Y, R, 0, 7); c.set_source(g); c.fill(); c.set_line_width(7); c.set_source_rgba(.95, .95, .92, .5); c.new_path(); c.arc(X, Y, R - 6, 0, 7); c.stroke(); c.set_line_width(3)
        for i in range(120): a_ = i * math.pi / 60; c.set_source_rgba(.1, .1, .1, .5); c.move_to(X + (R - 12) * math.cos(a_), Y + (R - 12) * math.sin(a_)); c.line_to(X + (R - 3) * math.cos(a_), Y + (R - 3) * math.sin(a_)); c.stroke()
        enc = (.12 * (1 - lu) + .45 * lu, .12 * (1 - lu) + 1. * lu, .12 * (1 - lu) + .62 * lu)
        for i in range(-6, 7):
            x_ = X + i * 40; h_ = 60 + (i * 37 % 50); c.set_source_rgba(*enc, .55); c.new_path(); c.move_to(x_, Y + 60 - h_); c.line_to(x_ - 20, Y + 150); c.line_to(x_ + 20, Y + 150); c.close_path(); c.fill()
        c.set_source_rgba(*enc, .95); c.save(); c.translate(X, Y - 70); c.scale(1, .24); c.new_path(); c.arc(0, 0, 165, 0, 7); c.restore(); c.fill(); c.save(); c.translate(X, Y - 88); c.scale(1, .75); c.new_path(); c.arc(0, 0, 62, math.pi, 0); c.restore(); c.fill()
        c.set_source_rgba(*enc, .16 + .2 * lu); c.new_path(); c.move_to(X - 60, Y - 40); c.line_to(X + 60, Y - 40); c.line_to(X + 130, Y + 150); c.line_to(X - 130, Y + 150); c.close_path(); c.fill()
    if k == "n":   # une de journal dessinée, sans titre inventé
        c.translate(W/2, H/2 + 30); c.rotate(.03 - .012 * q / dur); c.set_source_rgba(0, 0, 0, .4); c.rectangle(-508, -418, 1040, 900); c.fill(); c.set_source_rgb(.79, .76, .67); c.rectangle(-520, -430, 1040, 900); c.fill(); c.set_source_rgba(.13, .12, .11, .9); police(c, SER, 58, True); w = larg(c, "JANUARY 17, 1968", 6); esp(c, "JANUARY 17, 1968", -w / 2, -352, 6, 1, (.13, .12, .11)); c.set_source_rgba(.13, .12, .11, .8); c.rectangle(-480, -326, 960, 4); c.fill(); c.rectangle(-480, -316, 960, 1.5); c.fill(); r_ = np.random.default_rng(4)
        for col in (0, 3):
            for i in range(31): c.set_source_rgba(.13, .12, .11, .42); c.rectangle(-480 + col * 246, -286 + i * 23, 212 * (1 if i % 7 != 6 else r_.uniform(.3, .8)), 8); c.fill()
        c.save(); c.rectangle(-234, -286, 460, 560); c.set_source_rgb(.19, .18, .17); c.fill_preserve(); c.clip(); torse(c, -4, 20, .86, 1); grille_(c, -4, 20, .86, 2); c.restore()
        for i in range(6): c.set_source_rgba(.13, .12, .11, .42); c.rectangle(-234, 300 + i * 23, 460 * (.6 if i == 5 else 1), 8); c.fill()
    return pose(f, b)
# ---- textes à l'écran
def pose(f, b, a=1.):
    al = b[..., 3]; y = np.where(al.any(1))[0]
    if len(y) == 0: return f
    y0, y1 = y[0], y[-1] + 1; m = al[y0:y1, :, None].astype(np.float32) / 255 * a; f[y0:y1] = (f[y0:y1] * (1 - m) + b[y0:y1, :, :3].astype(np.float32) * a).clip(0, 255).astype(np.uint8); return f
SER = "EB Garamond"
def textes(f, s, tt):
    q = tt - s["l0"]
    for T in TX.get(s["n"], []):
        fin = min(T.get("a", 99), s["l1"] - s["l0"]); a = dou((q - T["de"]) / .45) * dou((fin - .05 - q) / T.get("s", .3)); k = T["type"]
        if a <= .01: continue
        b, c = surf()
        if k == "bas": w = dou((q - T["de"]) / .55); X, Y = 110, H - 170; c.set_source_rgba(.86, .66, .33, 1); c.rectangle(X, Y - 46, 5, 92 * w); c.fill(); police(c, "Inter", 40, True); esp(c, T["l1"], X + 28, Y - 10, 2.2); police(c, "Inter", 28); esp(c, T["l2"], X + 29, Y + 34, 1.1, .86, (.88, .86, .8))
        if k == "chap": police(c, "Inter", 27, True); w = larg(c, T["l1"], 9); esp(c, T["l1"], 110, H - 226, 9, 1, OR); police(c, SER, 84); c.set_source_rgba(.96, .94, .89, 1); c.move_to(106, H - 140); c.show_text(T["l2"])
        if k == "cit":
            c.set_source_rgba(0, 0, 0, .55); c.paint(); police(c, SER, T.get("t", 74), it=True); y = 500 - 52 * (len(T["lignes"]) - 1)
            for i, l in enumerate(T["lignes"]): ai = dou((q - T["de"] - i * .7) / .7); w = c.text_extents(l)[4]; c.set_source_rgba(.96, .94, .89, ai); c.move_to((W - w) / 2, y); c.show_text(l); y += 100
            ai = dou((q - T["de"] - .7 - .4 * len(T["lignes"])) / .7); police(c, "Inter", 27); c.set_source_rgba(.86, .66, .33, ai); c.rectangle(W/2 - 40, y - 30, 80, 3); c.fill(); centre(c, T["src"], W/2, y + 38, 2, ai, (.85, .82, .75))
        if k == "titre": e = 26 + 7 * dou(q / 4); police(c, SER, 150, True); w = larg(c, T["l1"], e); esp(c, T["l1"], (W - w) / 2, H/2 + 30, e); police(c, "Inter", 28); centre(c, T["l2"], W/2, H/2 + 108, 9, 1, (.97, .86, .62))
        if k == "mot": police(c, "Inter", 54, True); w = dou((q - T["de"]) / .4); esp(c, T["l1"], 120 + 26 * (1 - w), H - 330 + T["i"] * 74, 4)
        if k == "rep": police(c, "Inter", 32, True); c.set_source_rgba(*OR, 1); c.rectangle(110, H - 236, 60 * dou((q - T["de"]) / .5), 4); c.fill(); police(c, "Inter", 58, True); esp(c, T["l1"], 108, H - 160, 3)
        if k in ("bas", "mot", "chap", "rep"): o = np.zeros((H, W, 4), np.uint8); o[..., 3] = cv2.GaussianBlur(cv2.dilate(b[..., 3], np.ones((5, 5))), (0, 0), 12); f = pose(f, o, a * .85)
        f = pose(f, b, a)
    return f
def mention(m):
    b, c = surf(); police(c, "Inter", 21); w = larg(c, m, 3); esp(c, m, W - 90 - w, 108, 3, .72); o = np.zeros_like(b); o[..., 3] = cv2.GaussianBlur(b[..., 3], (0, 0), 6); return o, b
MEN = {k: mention(k) for k in ("RECONSTRUCTION", "DRAWING", "REAL PHOTOGRAPH  ·  NASA")}
def brut(s, tt): return carte(s, tt) if s["img"] == "carte" else schema(s, tt) if s["img"].startswith("schema") else plan(s, tt)
def image(tt):
    i = max(k for k, s in enumerate(S) if s["deb"] <= tt + 1e-6); s = S[i]; c = CAM.get(s["cle"], {}); f = brut(s, tt); fo = c.get("fondu", .28 if s["img"] not in ("carte",) else 0)
    if i and CAM.get(s["cle"], {}).get("sec"): fo = 0
    if fo and tt - s["deb"] < fo and i and not c.get("noir"): p = S[i - 1]; a = dou((tt - s["deb"]) / fo); f = cv2.addWeighted(f, a, brut(p, tt), 1 - a, 0)
    f = cv2.multiply(f, VIG8, scale=1 / 255.)
    if s["n"] not in ("t1", "o7") and s["img"] != "carte": m = MEN["DRAWING" if s["img"].startswith("schema") else "REAL PHOTOGRAPH  ·  NASA" if s["img"].startswith("avro") else "RECONSTRUCTION"]; f = pose(pose(f, m[0], .6), m[1])
    f = textes(f, s, tt); j = int(tt * FPS) % len(GP); f = cv2.subtract(cv2.add(f, GP[j][0]), GP[j][1]); v = min(1, .25 + tt / .4) * dou((TOTAL - tt) / 1.6); n = S[i + 1] if i + 1 < len(S) else None
    if n and CAM.get(n["cle"], {}).get("noir"): v *= dou((n["deb"] - tt) / .5)
    if c.get("noir"): v *= dou((tt - s["deb"]) / .55)
    if v < 1: f = cv2.convertScaleAbs(f, alpha=v)
    f[:56] = 0; f[H - 56:] = 0; return f
if __name__ == "__main__":
    json.dump(dict(total=TOTAL, plans=[{k: s[k] for k in ("n", "cle", "img", "deb", "fin")} for s in S], lignes=[{k: s[k] for k in ("n", "voix", "deb", "fin")} for s in LG]), open(D + "/temps.json", "w")); m = sys.argv[1]
    if m == "apercu":
        os.makedirs(D + "/apercu", exist_ok=True); V = sys.argv[2].split(",") if len(sys.argv) > 2 else None
        for s in S:
            if V and s["cle"] not in V and s["img"] not in V and s["n"] not in V: continue
            for j, u in enumerate((.12, .5, .88) if V else (.6,)):
                try: cv2.imwrite(f"{D}/apercu/{s['cle']}_{j}.jpg", cv2.resize(image(s["deb"] + (s["fin"] - s["deb"]) * u), (640, 360), interpolation=cv2.INTER_AREA))
                except Exception as e: print(s["cle"], s["img"], repr(e)[:150])
    if m == "rendu":
        a, b = int(float(sys.argv[2]) * FPS), min(int(TOTAL * FPS), int(float(sys.argv[3]) * FPS)); ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-maxrate", "14M", "-bufsize", "28M", "-threads", "1", "-pix_fmt", "yuv420p", sys.argv[4]], stdin=subprocess.PIPE)
        for k in range(a, b): ff.stdin.write(image(k / FPS).tobytes())
        ff.stdin.close(); ff.wait(); print("FAIT", sys.argv[4])
    print("total", round(TOTAL, 1), len(S), "plans")
