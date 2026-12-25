"""Montage documentaire : caméra en profondeur (2,5D), étalonnage, grain, brume, titres, carte animée, son.
usage : monter.py <dossier> [t1,t2,...]   (avec des temps : écrit seulement ces images dans apercu/)"""
import sys, os, json, subprocess, math, cv2, numpy as np, cairocffi as C
D = sys.argv[1]; W, H, FPS = 1920, 1080, 24; cv2.setNumThreads(2)
import soundfile as sf
P = [l.strip().split("|") for l in open(D + "/texte.txt") if l.strip()]; CAM = json.load(open(D + "/camera.json"))
t = 0.8; S = []
for n, p, txt in P:
    d = sf.info(f"{D}/voix/{n}.wav").duration; S.append(dict(n=n, voix=t, deb=t - .25, txt=txt)); t += d + float(p)
S[0]["deb"] = 0; TOTAL = t + .4
for a, b in zip(S, S[1:] + [None]): a["fin"] = b["deb"] if b else TOTAL
YY, XX = np.mgrid[0:H, 0:W].astype(np.float32)
ray = np.sqrt(((XX - W/2) / (W * .62)) ** 2 + ((YY - H/2) / (H * .74)) ** 2); VIG = np.clip(1.06 - .62 * ray ** 2.3, .12, 1)[..., None].astype(np.float32); VIG8 = (VIG * 255).clip(0, 255).astype(np.uint8).repeat(3, 2)
rng = np.random.default_rng(5); GR = []
for _ in range(10):
    g = cv2.GaussianBlur(rng.normal(0, 1, (H, W)).astype(np.float32), (0, 0), .85); g *= 5.2 / g.std(); GR.append(g)
GP = [(cv2.merge([g.clip(0, 255).astype(np.uint8)] * 3), cv2.merge([(-g).clip(0, 255).astype(np.uint8)] * 3)) for g in GR]
def bruit(s, seed):
    from scipy.ndimage import gaussian_filter
    r = np.random.default_rng(seed); o = np.zeros((H // 4, W // 4), np.float32)
    for k, a in ((s, 1.), (s / 2, .5), (s / 4, .25)): b = gaussian_filter(r.normal(0, 1, o.shape).astype(np.float32), k, mode="wrap"); o += a * b / b.std()
    o = (o - o.min()) / (o.max() - o.min()); o = cv2.resize(np.clip((o - .42) * 2.6, 0, 1), (W, H)); return np.hstack([o, o])
BR = bruit(46, 8)
x = np.arange(256) / 255.
def courbe(a, b): return (np.clip(np.interp(x, a, b), 0, 1) * 255).astype(np.uint8)
LUT = np.dstack([courbe([0, .25, .6, 1], [.035, .235, .585, .90]), courbe([0, .25, .6, 1], [.018, .205, .585, .925]), courbe([0, .25, .6, 1], [.012, .195, .60, .95])])  # B, V, R : ombres froides, hautes lumières chaudes
def grade(f, sat=.62):
    g = cv2.cvtColor(cv2.cvtColor(f, cv2.COLOR_BGR2GRAY), cv2.COLOR_GRAY2BGR); return cv2.LUT(cv2.addWeighted(f, sat, g, 1 - sat, 0), LUT)
def dou(u): u = min(1, max(0, u)); return u * u * (3 - 2 * u)
CACHE = {}
def charge(n):
    if n not in CACHE:
        if len(CACHE) > 2: CACHE.pop(next(iter(CACHE)))
        CACHE[n] = (cv2.imread(f"{D}/net/{n}.png"), cv2.imread(f"{D}/prof/{n}.png", 0).astype(np.float32) / 255)
    return CACHE[n]
def plan(s, tt):
    c = CAM[s["n"]]; im, dp = charge(c.get("img", s["n"])); u = (tt - s["deb"]) / max(.1, s["fin"] - s["deb"]); e = u * .8 + dou(u) * .2 - .5
    ih, iw = im.shape[:2]; z = c["z"][0] + (c["z"][1] - c["z"][0]) * (e + .5); k = iw / W / z
    cx, cy = iw / 2 + c.get("cx", 0) * iw, ih / 2 + c.get("cy", 0) * ih
    tr = tt * 1.7; bx, by = 1.6 * math.sin(tr * .9) + 1.0 * math.sin(tr * 2.3), 1.3 * math.sin(tr * 1.1 + 1)
    sx = (XX - W/2) * k + cx + c["dx"] * e * .45 + bx; sy = (YY - H/2) * k + cy + c.get("dy", 0) * e * .45 + by
    d = cv2.remap(dp, sx, sy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE) - .45
    push = (z - 1) * .10 * c.get("rel", 1)
    sx += c["dx"] * e * d - (sx - cx) * d * push; sy += c.get("dy", 0) * e * d - (sy - cy) * d * push
    f = cv2.remap(im, sx, sy, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
    if c.get("lum"): f = cv2.convertScaleAbs(f, alpha=c["lum"])
    f = grade(f, c.get("sat", .62))
    if c.get("brume"):
        o = int(tt * 26) % W; m = BR[:, o:o + W] * (np.clip(.62 - d, 0, 1) ** 1.2) * c["brume"]; m = cv2.merge([m] * 3)
        f = (f * (1 - m) + np.array([168, 162, 152], np.float32) * m).astype(np.uint8)
    if c.get("pulse"):
        for (px, py, r) in c["pulse"]:
            py = py + .10 * (e + .5); X = W/2 + ((px * iw - cx) / k); Y = H/2 + ((py * ih - cy) / k); a = .85 + .15 * math.sin(tt * 5 + px * 40)
            R = ((XX[::2, ::2] - X) / 1.7) ** 2 + (YY[::2, ::2] - Y) ** 2; h1 = np.exp(-R / (2 * (r * 2.6) ** 2)) * .55 * a; h2 = np.exp(-R / (2 * r * r)) * a; h3 = np.exp(-(R / (r * .62) ** 2) ** 2) * a
            q = cv2.merge([cv2.resize(z_, (W, H)) for z_ in (h1 * .10 + h2 * .10 + h3 * .62, h1 * .16 + h2 * .24 + h3 * .80, h1 * .95 + h2 * .95 + h3 * 1.0)])
            al = np.clip(cv2.resize(h1 * .8 + h2 * .8 + h3, (W, H)), 0, 1)[..., None]; f = (f * (1 - al * .75) + q * 255 * .92).clip(0, 255).astype(np.uint8)
    return f
# ---- carte (Natural Earth, domaine public)
GEO = {k: json.load(open(f"{D}/ne_50m_{k}.geojson"))["features"] for k in ("admin_0_countries", "admin_1_states_provinces_lines", "lakes")} if os.path.exists(D + "/ne_50m_lakes.geojson") else None
LAT0, LON0 = 49.69, -95.32; WIN = (49.895, -97.138)
def anneaux(g):
    if g["type"] in ("Polygon",): return g["coordinates"]
    if g["type"] == "MultiPolygon": return [r for p in g["coordinates"] for r in p]
    if g["type"] == "LineString": return [g["coordinates"]]
    return g["coordinates"] if g["type"] == "MultiLineString" else []
def merc(lon, lat): return math.radians(lon), math.log(math.tan(math.pi/4 + math.radians(lat)/2))
def couche(k):
    o = []
    for f in GEO[k]:
        if not f.get("geometry"): continue
        for r in anneaux(f["geometry"]):
            q = [merc(a[0], max(-80, min(84, a[1]))) for a in r]; xs = [a[0] for a in q]; ys = [a[1] for a in q]
            if max(xs) < math.radians(-150) or min(xs) > math.radians(-45) or max(ys) < .35: continue
            o.append((q, f["properties"]))
    return o
CO = {k: couche(k) for k in GEO} if GEO else {}
def police(c, nom, taille, gras=False, it=False): c.select_font_face(nom, C.FONT_SLANT_ITALIC if it else C.FONT_SLANT_NORMAL, C.FONT_WEIGHT_BOLD if gras else C.FONT_WEIGHT_NORMAL); c.set_font_size(taille)
def esp(c, s, X, Y, e, a=1, col=(.95, .93, .88)):
    c.set_source_rgba(*col, a)
    for ch in s: c.move_to(X, Y); c.show_text(ch); X += c.text_extents(ch)[4] + e
    return X
def larg(c, s, e): return sum(c.text_extents(ch)[4] + e for ch in s) - e
def surf(): b = np.zeros((H, W, 4), np.uint8); q = C.ImageSurface.create_for_data(memoryview(b.reshape(-1)), C.FORMAT_ARGB32, W, H, W * 4); return b, C.Context(q)
def carte(s, tt):
    u = dou((tt - .2) / (s["fin"] - 1.2)); e = math.exp(math.log(1500) + (math.log(23000) - math.log(1500)) * u); mx, my = merc(LON0 - 1.0 * (1 - u) * 4 - .35, LAT0 + 3.2 * (1 - u) ** 1.4 + .35)
    b, c = surf(); c.set_source_rgb(.07, .10, .125); c.paint(); tf = lambda q: (W/2 + (q[0] - mx) * e, H/2 - (q[1] - my) * e)
    def trace(k, fill, line, lw, filt=None):
        for q, pr in CO[k]:
            if filt and not filt(pr): continue
            pts = [tf(a) for a in q]
            if max(p[0] for p in pts) < -50 or min(p[0] for p in pts) > W + 50 or max(p[1] for p in pts) < -50 or min(p[1] for p in pts) > H + 50: continue
            c.move_to(*pts[0]); [c.line_to(*p) for p in pts[1:]]
            if fill: c.close_path(); c.set_source_rgb(*fill); c.fill_preserve()
            c.set_source_rgba(*line); c.set_line_width(lw); c.stroke()
    trace("admin_0_countries", (.235, .26, .245), (.78, .76, .66, .9), 2.2); trace("admin_1_states_provinces_lines", None, (.8, .78, .68, .5), 1.6); trace("lakes", (.085, .125, .155), (.55, .62, .62, .5), 1)
    def lieu(lon, lat, nom, a, ec=.0, dy=-22, dx=18, ta=36):
        X, Y = tf(merc(lon, lat)); c.set_source_rgba(.95, .9, .78, a); c.arc(X, Y, 7, 0, 7); c.fill(); police(c, "Inter", ta); esp(c, nom, X + dx, Y + dy, 2, a)
    a1 = dou((tt - 2.4) / 1.0)
    if a1 > 0:
        lieu(WIN[1], WIN[0], "Winnipeg", a1 * .85); X, Y = tf(merc(LON0, LAT0)); A = tf(merc(WIN[1], WIN[0])); a2 = dou((tt - 3.0) / 1.6)
        c.set_source_rgba(.86, .66, .33, .9); c.set_line_width(4); c.move_to(*A); c.curve_to(A[0] + (X - A[0]) * .35 * a2, A[1] + 8, A[0] + (X - A[0]) * .7 * a2, A[1] + (Y - A[1]) * a2 * .8, A[0] + (X - A[0]) * a2, A[1] + (Y - A[1]) * a2); c.stroke()
        a3 = dou((tt - 4.4) / .7)
        if a3 > 0:
            for q in (0, .5):
                r = ((tt * .55 + q) % 1); c.set_source_rgba(.9, .3, .2, (1 - r) * .8 * a3); c.set_line_width(3); c.arc(X, Y, 10 + r * 62, 0, 7); c.stroke()
            c.set_source_rgba(.92, .33, .22, a3); c.arc(X, Y, 9, 0, 7); c.fill(); police(c, "Inter", 46, True); esp(c, "FALCON LAKE", X + 34, Y - 18, 5, a3); police(c, "Inter", 27); esp(c, "Manitoba, Canada", X + 36, Y + 24, 1.5, a3 * .8)
    f = b[..., :3].copy(); o = int(tt * 18) % W; m = cv2.merge([BR[:, o:o + W] * .10] * 3); return (f * (1 - m) + 70 * m).astype(np.uint8)
# ---- textes
def pose(f, b, a=1.):
    al = b[..., 3]; y = np.where(al.any(1))[0]
    if len(y) == 0: return f
    y0, y1 = y[0], y[-1] + 1; m = al[y0:y1, :, None].astype(np.float32) / 255 * a; f[y0:y1] = (f[y0:y1] * (1 - m) + b[y0:y1, :, :3].astype(np.float32) * a).astype(np.uint8); return f
SER = "Playfair Display" if os.system("fc-list | grep -qi 'playfair'") == 0 else "EB Garamond" if os.system("fc-list | grep -qi garamond") == 0 else "Liberation Serif"
TX = json.load(open(D + "/titres.json"))
def fondu(tt, a, b, e=.45, s=.4): return dou((tt - a) / e) * dou((b - tt) / s)
def textes(f, s, tt):
    q = tt - s["deb"]
    for T in TX.get(s["n"], []):
        fin = min(T.get("a", 99), s["fin"] - s["deb"]); a = fondu(q, T["de"], fin - .05, s=.3 if s["n"] != "s17" else 1.2)
        if a <= .01: continue
        b, c = surf(); k = T["type"]
        if k == "bas":
            w = dou((q - T["de"]) / .55); X, Y = 110, H - 170; c.set_source_rgba(.86, .66, .33, 1); c.rectangle(X, Y - 46, 5, 92 * w); c.fill(); police(c, "Inter", 40, True); esp(c, T["l1"], X + 28, Y - 10, 2.2); police(c, "Inter", 28); esp(c, T["l2"], X + 29, Y + 34, 1.1, .86, (.88, .86, .8))
        if k == "cit":
            c.set_source_rgba(0, 0, 0, .52); c.paint(); police(c, SER, 74, it=True); y = 430
            mots = T["lignes"]
            for i, l in enumerate(mots):
                ai = dou((q - T["de"] - i * .75) / .7); w = c.text_extents(l)[4]; c.set_source_rgba(.96, .94, .89, ai); c.move_to((W - w) / 2, y); c.show_text(l); y += 104
            ai = dou((q - T["de"] - 2.0) / .7); police(c, "Inter", 27); w = larg(c, T["src"], 2); c.set_source_rgba(.86, .66, .33, ai); c.rectangle(W/2 - 40, y - 34, 80, 3); c.fill(); esp(c, T["src"], (W - w) / 2, y + 34, 2, ai, (.85, .82, .75))
        if k == "titre":
            e = 26 + 7 * dou(q / 4); police(c, SER, 118, True); w = larg(c, T["l1"], e); c.push_group(); esp(c, T["l1"], (W - w) / 2, H/2 + 20, e); c.pop_group_to_source(); c.paint(); police(c, "Inter", 28); w = larg(c, T["l2"], 9); esp(c, T["l2"], (W - w) / 2, H/2 + 96, 9, 1, (.97, .86, .62))
        if k == "mot":
            police(c, "Inter", 54, True); X = 120; Y = H - 330 + T["i"] * 74; w = dou((q - T["de"]) / .4); esp(c, T["l1"], X + 26 * (1 - w), Y, 4)
        if k in ("bas", "mot"):
            o = np.zeros((H, W, 4), np.uint8); o[..., 3] = cv2.GaussianBlur(b[..., 3], (0, 0), 9); f = pose(f, o, a * .8)
        f = pose(f, b, a)
    return f
b0, c0 = surf(); police(c0, "Inter", 21); w0 = larg(c0, "RECONSTRUCTION", 3); esp(c0, "RECONSTRUCTION", W - 90 - w0, 108, 3, .7)
def image(tt):
    i = max(k for k, s in enumerate(S) if s["deb"] <= tt + 1e-6); s = S[i]; c = CAM.get(s["n"], {})
    f = carte(s, tt) if s["n"] == "s01" else plan(s, tt)
    fo = c.get("fondu", 0)
    if fo and tt - s["deb"] < fo and i:
        p = S[i - 1]; g = carte(p, tt) if p["n"] == "s01" else plan(p, tt); a = dou((tt - s["deb"]) / fo); f = cv2.addWeighted(f, a, g, 1 - a, 0)
    f = cv2.multiply(f, VIG8, scale=1 / 255.)
    if s["n"] not in ("s01", "s16", "s17", "s08"): f = pose(f, b0)
    f = textes(f, s, tt); j = int(tt * FPS) % len(GP); f = cv2.subtract(cv2.add(f, GP[j][0]), GP[j][1])
    v = min(1, tt / .8) * dou((TOTAL - tt) / 1.3)
    if s["n"] == "s08": v *= dou((tt - s["deb"]) / .5)
    n = S[i + 1] if i + 1 < len(S) else None
    if n and CAM.get(n["n"], {}).get("noir"): v *= dou((n["deb"] - tt) / .45)
    if c.get("noir"): v *= dou((tt - s["deb"]) / .55)
    if v < 1: f = cv2.convertScaleAbs(f, alpha=v)
    f[:56] = 0; f[H - 56:] = 0; return f
if __name__ == "__main__":
    json.dump(dict(total=TOTAL, plans=[{k: s[k] for k in ("n", "voix", "deb", "fin")} for s in S]), open(D + "/temps.json", "w"))
    if len(sys.argv) > 2:
        os.makedirs(D + "/apercu", exist_ok=True)
        L = [((s["deb"] + s["fin"]) / 2 + .5) for s in S] if sys.argv[2] == "tous" else [float(v) for v in sys.argv[2].split(",")]
        for k, v in enumerate(L): cv2.imwrite(f"{D}/apercu/{k:02d}.jpg", cv2.resize(image(min(v, TOTAL - .05)), (640, 360), interpolation=cv2.INTER_AREA))
        print("total", round(TOTAL, 1)); sys.exit()
    ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", D + "/muet.mp4"], stdin=subprocess.PIPE)
    for k in range(int(TOTAL * FPS)): ff.stdin.write(image(k / FPS).tobytes())
    ff.stdin.close(); ff.wait(); print("FAIT", D + "/muet.mp4")
