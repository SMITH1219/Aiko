"""Ouverture test Blue Beam. usage : ouv.py apercu | rendu"""
import sys, os, math, json, subprocess, cv2, numpy as np, cairocffi as C, soundfile as sf
D = "/tmp/studio/f9"; W, H, FPS = 1080, 1920, 24; cv2.setNumThreads(1); sys.path.insert(0, "/tmp/studio/f8/logo"); import logo as LG_
def dou(u): u = min(1, max(0, u)); return u * u * (3 - 2 * u)
L = [l.strip().split("|") for l in open(D + "/s/texte.txt") if l.strip()]; t = 1.75; V = {}
for n, p, _, tx in L: d = sf.info(f"{D}/s/voix/{n}.wav").duration; V[n] = (t, t + d); t += d + float(p)
GEN = t; TOTAL = GEN
def pol(c, f, s, g=False, i=False): c.select_font_face(f, C.FONT_SLANT_ITALIC if i else C.FONT_SLANT_NORMAL, C.FONT_WEIGHT_BOLD if g else C.FONT_WEIGHT_NORMAL); c.set_font_size(s)
def lar(c, m, e=0): return sum(c.text_extents(q)[4] + e for q in m) - e
def ecr(c, m, x, y, e=0): 
    for q in m: c.move_to(x, y); c.show_text(q); x += c.text_extents(q)[4] + e
def cen(c, m, x, y, e=0): ecr(c, m, x - lar(c, m, e) / 2, y, e)
def papier(w, h, teinte, seed):
    r = np.random.default_rng(seed); n = cv2.resize(r.normal(0, 1, (h // 160 + 2, w // 160 + 2)).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC) * 3.2 + cv2.GaussianBlur(r.normal(0, 1, (h, w)).astype(np.float32), (0, 0), 1.2) * 6; f = np.zeros((h, w, 3), np.float32) + teinte; f += n[..., None]
    y, x = np.mgrid[0:h, 0:w]; b = np.minimum(np.minimum(x, w - x), np.minimum(y, h - y)); return f * (.86 + .14 * np.clip(b / 220, 0, 1))[..., None]
def surf(w, h): s = C.ImageSurface(C.FORMAT_ARGB32, w, h); return s, C.Context(s)
def encre(p, s, h, w, k=.93):
    a = np.frombuffer(s.get_data(), np.uint8).reshape(h, w, 4).astype(np.float32) / 255; r = np.random.default_rng(2); us = np.clip(1 - .20 * cv2.GaussianBlur(r.normal(0, 1, (h, w)).astype(np.float32), (0, 0), 1.1) * 2, .55, 1)[..., None]; al = cv2.GaussianBlur(a, (0, 0), .7); return (p * (1 - al[..., 3:] * k * us) + al[..., :3] * 255 * k * us).clip(0, 255).astype(np.uint8)
MARQ = {}
def faux(c, x, y, w, n, h=26, r=None):
    for i in range(n): c.rectangle(x, y + i * h, w * (1 if (i + 1) % 7 else r.uniform(.3, .8)), h * .36); c.fill()
def journal():
    w, h = 2200, 2900; s, c = surf(w, h); r = np.random.default_rng(3); K = (.09, .085, .08); c.set_source_rgb(*K)
    pol(c, "Liberation Serif", 330, True); cen(c, "CONTACT", w / 2, 360, 10); pol(c, "Liberation Serif", 92, True); cen(c, "THE PHOENIX PROJECT", w / 2, 490, 8); c.rectangle(110, 530, w - 220, 6); c.fill(); pol(c, "Liberation Serif", 50, True); ecr(c, "VOLUME 5, NUMBER 12", 120, 598, 1); cen(c, "NEWS REVIEW   $2.00", w / 2 + 40, 598, 1); m = "JUNE 14, 1994"; x = w - 120 - lar(c, m, 1); ecr(c, m, x, 598, 1); MARQ["date"] = (x - 12, 552, lar(c, m, 1) + 24, 60); c.rectangle(110, 625, w - 220, 6); c.fill()
    pol(c, "Liberation Serif", 236, True, True); cen(c, "Project Blue Beam", w / 2, 880); MARQ["titre"] = (w / 2 - lar(c, "Project Blue Beam") / 2 - 20, 690, lar(c, "Project Blue Beam") + 40, 250)
    pol(c, "Liberation Serif", 118, True); cen(c, "“Rapture’s” Movie Madness", w / 2, 1050); cen(c, "For New World Order Religion", w / 2, 1185); l_ = lar(c, "For New World Order Religion"); MARQ["nwo"] = (w / 2 - l_ / 2 + lar(c, "For "), 1085, l_ - lar(c, "For ") + 20, 128)
    c.set_source_rgba(*K, .55)
    for k in range(3): faux(c, 120 + k * 670, 1270, 620, 58, 27, r)
    return encre(papier(w, h, (196, 214, 222), 5), s, h, w)
def encart():
    w, h = 2200, 1500; s, c = surf(w, h); r = np.random.default_rng(6); K = (.09, .085, .08); c.set_source_rgba(*K, .5); faux(c, 90, 60, 960, 6, 34, r); faux(c, 1150, 60, 960, 6, 34, r); faux(c, 90, 1180, 960, 9, 34, r); faux(c, 1150, 1180, 960, 9, 34, r)
    c.set_source_rgb(*K); c.set_line_width(7); c.rectangle(170, 330, w - 340, 780); c.stroke(); c.set_line_width(2); c.rectangle(186, 346, w - 372, 748); c.stroke(); pol(c, "Liberation Serif", 96, i=True); T = ["CONTACT is a vehicle for", "Commander Gyeorgos Ceres Hatonn’s", "most recent writings on", "important current affairs…"]
    for i, m in enumerate(T): cen(c, m, w / 2, 510 + i * 160)
    MARQ["hat"] = (w / 2 - lar(c, T[1]) / 2 - 18, 585, lar(c, T[1]) + 36, 112); return encre(papier(w, h, (196, 214, 222), 9), s, h, w)
def etude():
    w, h = 2200, 2850; s, c = surf(w, h); K = (.08, .08, .09); c.set_source_rgb(*K); F = "Liberation Serif"; x = 270; pol(c, F, 92, True); ecr(c, "5.6  Airborne Holographic Projector", x, 400); MARQ["nom"] = (x + 145, 318, lar(c, "Airborne Holographic Projector") + 50, 112)
    y = 560; pol(c, F, 66, True); ecr(c, "Brief Description", x, y); pol(c, F, 62); y += 125
    T = ["The holographic projector displays a three-dimensional visual image in", "a desired location, removed from the display generator. The projector", "can be used for psychological operations and strategic perception", "management. It is also useful for optical deception and cloaking,", "providing a momentary distraction when engaging an unsophisticated", "adversary."]
    for i, m in enumerate(T):
        z = (w - 2 * x) / lar(c, m) if i < 5 else 1; c.save(); c.translate(x, y); c.scale(min(z, 1.12), 1); c.move_to(0, 0); c.show_text(m); q = "psychological operations"
        if q in m: a = lar(c, m[:m.index(q)]) * min(z, 1.12); MARQ["psy"] = (x + a - 12, y - 58, lar(c, q) * min(z, 1.12) + 24, 80)
        if i == 0: a = lar(c, m[:m.index("displays")]) * min(z, 1.12); MARQ["img"] = (x + a - 10, y - 58, w - 2 * x - a + 20, 80)
        if i == 1: MARQ["img2"] = (x - 10, y - 58, lar(c, "a desired location,") * min(z, 1.12) + 16, 80)
        c.restore(); y += 108
    y += 60; pol(c, F, 66, True); ecr(c, "Capabilities", x, y); pol(c, F, 62)
    for m in ["Precision projection of 3-D visual images into a selected area", "Supports PSYOP and strategic deception management", "Provides deception and cloaking against optical sensors"]: y += 112; ecr(c, "•", x + 40, y); ecr(c, m, x + 110, y)
    y += 180; pol(c, F, 66, True); ecr(c, "Enabling Technologies", x, y); pol(c, F, 62)
    for m in ["4.1.4, Image Processing (holographic displays)", "10.1, Lasers", "10.2, Optics", "10.3, Power Systems"]: y += 108; ecr(c, "•", x + 40, y); ecr(c, m, x + 110, y)
    pol(c, F, 68); cen(c, "115", w / 2, 2690); MARQ["page"] = (w / 2 - 95, 2618, 190, 100); return encre(papier(w, h, (222, 228, 230), 12), s, h, w)
J, E, U = journal(), encart(), etude()
BU = cv2.GaussianBlur(np.random.default_rng(8).normal(0, 1, (H, W)).astype(np.float32), (0, 0), 60, sigmaY=2); BU = np.clip(20 + BU / BU.std() * 4, 0, 60)[..., None] * np.float32([.62, .80, 1.0])
YY, XX = np.mgrid[0:H, 0:W].astype(np.float32)
def marque(a, k, u, col=(70, 225, 255)):
    if u <= 0: return a
    x, y, w, h = [int(v) for v in MARQ[k]]; w2 = int(w * u); a = a.copy(); r = a[y:y + h, x:x + w2].astype(np.float32); r *= np.float32(col) / 255; a[y:y + h, x:x + w2] = r; return a
def page(img, cle, q, dur, z0, z1, x0, y0, x1, y1, rot, inc=.16, ms=()):
    """page posée sur un bureau : caméra en perspective, lampe, flou de profondeur, surligneur"""
    for k, a, b in ms: img = marque(img, k, dou((q - a) / b))
    h, w = img.shape[:2]; u = q / dur; e = u * .55 + dou(u) * .45; z = z0 * (z1 / z0) ** e; cx, cy = x0 + (x1 - x0) * e, y0 + (y1 - y0) * e; rr = math.radians(rot * (1 - .35 * e)); ca, sa = math.cos(rr), math.sin(rr); s = W / w * z
    A = np.float32([[s * ca, -s * sa, 0], [s * sa, s * ca, 0], [0, 0, 1]]); A[0, 2] = W / 2 - (A[0, 0] * cx * w + A[0, 1] * cy * h); A[1, 2] = H / 2 - (A[1, 0] * cx * w + A[1, 1] * cy * h); i = inc * (1 - .35 * e)
    src = np.float32([[0, 0], [W, 0], [W, H], [0, H]]); dst = np.float32([[W * i, H * i * .45], [W * (1 - i), H * i * .45], [W * (1 + i * .55), H * 1.02], [-W * i * .55, H * 1.02]]); M = cv2.getPerspectiveTransform(src, dst) @ A
    f = cv2.warpPerspective(img, M, (W, H), flags=cv2.INTER_AREA if s < .8 else cv2.INTER_LINEAR).astype(np.float32); m = cv2.warpPerspective(np.full((h, w), 255, np.uint8), M, (W, H)); om = cv2.GaussianBlur(cv2.warpPerspective(np.full((h, w), 255, np.uint8), np.float32([[1, 0, 16], [0, 1, 26], [0, 0, 1]]) @ M, (W // 1, H // 1)), (0, 0), 26); m = (m.astype(np.float32) / 255)[..., None]
    b = BU * (1 - .75 * om.astype(np.float32)[..., None] / 255); f = f * m + b * (1 - m)
    fl = cv2.GaussianBlur(f, (0, 0), 7); d = np.clip((np.abs(YY - H * .45) / H - .24) * 3.0, 0, 1)[..., None]; f = f * (1 - d) + fl * d
    lx = W * (.40 + .16 * u); l = np.exp(-(((XX - lx) / (W * .95)) ** 2 + ((YY - H * .45) / (H * .42)) ** 2)); return f * (.10 + .92 * l)[..., None] * np.float32([.86, .97, 1.06])
def ciel(p, k):
    k = max(0, k); f = f"{D}/rv/{p}/{int(k):04d}.jpg"
    while not os.path.exists(f) and k > 0: k -= 1; f = f"{D}/rv/{p}/{int(k):04d}.jpg"
    return cv2.resize(cv2.imread(f), (W, H), interpolation=cv2.INTER_CUBIC).astype(np.float32)
ET = np.random.default_rng(11); EP = np.c_[ET.uniform(-1, 1, 2600), ET.uniform(-1, 1, 2600), ET.uniform(.05, 1, 2600), ET.uniform(.2, 1, 2600)]
PL = [(0, 0, 3.2), (-.16, .05, 2.5), (.10, -.10, 2.4), (.15, .09, 2.2), (-.09, -.10, 2.1), (.27, -.04, 2.3), (-.24, -.05, 1.8)]
def etoiles(q, dur):
    f = np.zeros((H, W, 3), np.float32); u = q / dur; r = np.zeros_like(f)
    for x, y, z, l in EP:
        z2 = (z - u * .16) % 1 + .04; X, Y = W / 2 + x / z2 * W * .32, H / 2 + y / z2 * W * .32
        if 2 < X < W - 3 and 2 < Y < H - 3: r[int(Y), int(X)] += np.float32([255, 235, 215]) * l * min(1, .5 / z2)
    f += cv2.GaussianBlur(r, (0, 0), .9) * 2.6; z = 1 + .55 * u; g = np.zeros_like(f)
    for x, y, a in PL: cv2.circle(g, (int(W / 2 + x * 1250 * z), int(H * .40 + y * 1150 * z)), int(a * 2.2 * z), (255, 238, 215), -1, cv2.LINE_AA)
    s = cv2.resize(cv2.GaussianBlur(cv2.resize(g, (W // 4, H // 4), interpolation=cv2.INTER_AREA), (0, 0), 5), (W, H)); n = cv2.resize(cv2.GaussianBlur(cv2.resize(g, (W // 8, H // 8), interpolation=cv2.INTER_AREA), (0, 0), 16), (W, H)); f += g + s * 2.6 + n * np.float32([1, .62, .40]) * 7 + np.float32([20, 9, 6]); return f
def pose(f, s): b = np.frombuffer(s.get_data(), np.uint8).reshape(H, W, 4).astype(np.float32); return f * (1 - b[..., 3:] / 255) + b[..., :3]
def texte(f, L_, mention=None):
    s, c = surf(W, H)
    for m, x, y, ta, a, fo, e, col in L_:
        if a <= 0: continue
        pol(c, fo, ta, fo == "Inter"); X = x - lar(c, m, e) / 2; c.set_source_rgba(0, 0, 0, .55 * a); ecr(c, m, X + 2, y + 3, e); c.set_source_rgba(*col, a); ecr(c, m, X, y, e)
    if mention: pol(c, "Inter", 21); c.set_source_rgba(0, 0, 0, .42); c.set_font_size(27); lm = lar(c, mention, 3); c.rectangle(W / 2 - lm / 2 - 14, 262, lm + 28, 42); c.fill(); c.set_source_rgba(1, 1, 1, .8); ecr(c, mention, W / 2 - lm / 2, 293, 3)
    return pose(f, s)
BL, AM = (.96, .95, .92), (1, .80, .32); v = lambda n: V[n][0]
e_ = lambda n: V[n][1]
def part(n, a, b, *N): return [(m, a + (b - a) * k / len(N), a + (b - a) * (k + 1) / len(N)) for k, m in enumerate(N)]
CUT = part(0, 0, v("o1") - .1, "froid", "visage0") + part(0, v("o1") - .1, v("o2") - .2, "jour", "jour2", "jour3") + part(0, v("o2") - .2, v("o3") - .2, "rue", "haut", "visage") + part(0, v("o3") - .2, v("o4") - .15, "encart", "encart2", "etoiles") + [("jour5", v("o4") - .15, v("o4") + 1.55), ("eteint", v("o4") + 1.55, v("o5") - .40), ("noir", v("o5") - .40, v("o5") - .05)] + [("etude0", v("o5") - .05, v("o5") + 3.55), ("etude1", v("o5") + 3.55, v("o6") - .1), ("etude2", v("o6") - .1, v("o6") + 2.6), ("rue2", v("o6") + 2.6, v("o6") + 3.7), ("etude3", v("o6") + 3.7, v("o7") - .25)] + part(0, v("o7") - .25, GEN, "jour4", "vol", "haut2")
COIN = cv2.resize(LG_.mark(1200, False)[240:960, 60:1140], (174, 116), interpolation=cv2.INTER_AREA).astype(np.float32); G = [cv2.GaussianBlur(np.random.default_rng(i).normal(0, 1, (H, W)).astype(np.float32), (0, 0), .8)[..., None] * 9 for i in range(6)]
RE, RD = "RECONSTRUCTION", "REDRAWN FROM THE ORIGINAL"
CAP = []
for n_, p_, _, tx in L:
    x_, sr = sf.read(f"{D}/s/voix/{n_}.wav"); e = np.convolve(np.abs(x_), np.ones(int(.03 * sr)) / int(.03 * sr), "same"); on = np.where(e > .012)[0]; t0, t1 = on[0] / sr, on[-1] / sr; mots = tx.split(); po = [len(m.strip(".,:?")) + 1.6 + (7 if m[-1] in ".?" else 4.5 if m[-1] in ",:" else 0) + (7 if m == "1994." else 0) for m in mots]; po[-1] -= 6; cu = np.r_[0, np.cumsum(po)] / sum(po) * (t1 - t0) + t0 + V[n_][0]; g = []
    for i, m in enumerate(mots):
        g.append(i)
        if m[-1] in ".,?:" or len(g) == 3 or sum(len(mots[j]) + 1 for j in g) > 13: CAP.append([(mots[j], cu[j], cu[j + 1]) for j in g]); g = []
    if g: CAP.append([(mots[j], cu[j], cu[j + 1]) for j in g])
def legende(f, tt):
    for i, g in enumerate(CAP):
        if g[0][1] - .04 <= tt < min(g[-1][2] + .2, CAP[i + 1][0][1] if i + 1 < len(CAP) else 1e9):
            s, c = surf(W, H); T = [m.upper().strip(".,:") for m, _, _ in g]; ta = 92; pol(c, "Inter", ta, True); w = lambda: sum(c.text_extents(m)[4] for m in T) + 28 * (len(T) - 1)
            while w() > 900: ta -= 4; pol(c, "Inter", ta, True)
            X, Y = W / 2 - w() / 2, 1390; c.set_line_join(C.LINE_JOIN_ROUND)
            for m, (_, a, z) in zip(T, g): c.move_to(X, Y); c.text_path(m); c.set_source_rgba(0, 0, 0, .95); c.set_line_width(20); c.stroke_preserve(); c.set_source_rgb(*((1, .80, .16) if a - .03 <= tt < z else (1, 1, 1))); c.fill(); X += c.text_extents(m)[4] + 28
            return pose(f, s)
    return f
def image(tt):
    n, a, b = [c for c in CUT if c[1] <= tt][-1]; q, dur = tt - a, b - a
    CI = {"froid": ("haut", 24, 22), "visage0": ("rue", 72, 24), "rue": ("rue", 40, 30), "haut": ("haut", 30, 24), "visage": ("visage", 28, 24), "eteint": ("eteint", 22, 24), "rue2": ("rue", 96, 24), "vol": ("vol", 20, 24), "haut2": ("haut", 40, 20)}
    if n in CI: p, k0, vi = CI[n]; f = texte(ciel(p, k0 + q * vi), [], RE)
    if n == "noir": f = np.zeros((H, W, 3), np.float32)
    if n == "jour": f = texte(page(J, n, q, dur, 2.5, 2.25, .845, .30, .80, .315, -3.5, .10, [("date", .30, .55)]), [], RD)
    if n == "jour2": f = texte(page(J, n, q, dur, 1.10, 1.18, .5, .345, .5, .36, 2.2, .13, [("date", -2, 1), ("titre", .25, .65)]), [], RD)
    if n == "jour3": f = texte(page(J, n, q, dur, 1.35, 1.5, .52, .43, .53, .44, -2.2, .09, [("titre", -2, 1), ("nwo", .35, .7)]), [], RD)
    if n == "encart": f = texte(page(E, n, q, dur, 1.28, 1.36, .5, .56, .5, .55, -2.4, .13), [], RD)
    if n == "encart2": f = texte(page(E, n, q, dur, 1.42, 1.52, .49, .50, .51, .50, 1.8, .08, [("hat", .15, .7)]), [], RD)
    if n == "etoiles": f = texte(etoiles(q, dur), [("“PLEIADES SECTOR FLIGHT COMMAND”", W / 2, 1090, 44, dou((q - .05) / .3), "Inter", 3, BL), ("Hatonn introducing himself, Phoenix Journal 3", W / 2, 1150, 30, dou((q - .3) / .3), "Inter", 1, AM)])
    if n == "etude0": f = page(U, n, q, dur, 1.18, 1.32, .5, .29, .5, .26, 2.6, .15, [("nom", 1.7, .7)]); f = texte(f, [("U.S. AIR FORCE STUDY, 1996", W / 2, 420, 46, dou((q - .9) / .4), "Inter", 3, BL)], RD)
    if n == "etude1": f = texte(page(U, n, q, dur, 2.6, 3.6, .5, .945, .5, .955, -2, .08, [("page", .45, .5)]), [], RD)
    if n == "etude2": f = texte(page(U, n, q, dur, 1.22, 1.30, .5, .30, .5, .30, -1.6, .10, [("nom", -2, 1), ("img", .15, .8), ("img2", .9, .4)]), [], RD)
    if n == "etude3": f = texte(page(U, n, q, dur, 1.9, 2.7, .50, .335, .46, .345, 1.4, .08, [("img", -2, 1), ("img2", -2, 1), ("psy", max(.2, dur - 1.75), .9)]), [], RD)
    if n == "jour5": f = texte(page(J, n, q, dur, 1.2, 1.3, .5, .36, .5, .36, -3, .12, [("date", -2, 1), ("titre", -2, 1)]), [], RD)
    if n == "jour4": f = texte(page(J, n, q, dur, 1.02, 1.08, .5, .44, .5, .43, 3, .15, [("date", -2, 1), ("titre", -2, 1), ("nwo", -2, 1)]), [], RD)
    if n == "gen":
        f = np.zeros((H, W, 3), np.float32) + np.float32([34, 26, 13]) * np.clip(1.15 - np.sqrt(((XX - W / 2) / 1150) ** 2 + ((YY - H / 2) / 760) ** 2), .05, 1)[..., None]; an = -.95 + max(0, q - .5) * 1.5; s, c = surf(W, H); rad = 1500 * dou(q / 2.2); c.set_line_width(2)
        for R_ in range(260, 1300, 210): c.new_path(); c.arc(W / 2, 430, R_, 0, 7); c.set_source_rgba(.47, .92, .59, .16 * dou((rad - R_) / 200)); c.stroke()
        for i in range(60): x_ = i / 60; c.move_to(W / 2, 430); c.arc(W / 2, 430, 1300, an - 1.1 * (x_ + 1 / 60), an - 1.1 * x_); c.close_path(); c.set_source_rgba(.47, .92, .59, .09 * (1 - x_) ** 2 * dou(q / 1.2)); c.fill()
        f = pose(f, s); m = LG_.mark(700, False, a0=an, ouv=max(.02, dou((q - .1) / .7)), pt=dou((q - 1.3) / .3)); e2 = 1 + .05 * q / dur; m = cv2.resize(m, None, fx=e2, fy=e2); hh = m.shape[0]; x0, y0 = (W - hh) // 2, 400 - hh // 2; al = m[..., 3:].astype(np.float32) / 255 * dou(q / .35); f[y0:y0 + hh, x0:x0 + hh] = f[y0:y0 + hh, x0:x0 + hh] * (1 - al) + m[..., :3] * dou(q / .35)
        f = texte(f, [("MYSTERY CHANNEL", W / 2, 690, 40, dou((q - .9) / .4), "Inter", 16, (.70, .95, .78)), ("THE SKY SCREEN", W / 2, 860, 124, dou((q - 1.7) / .5), "EB Garamond", 16, BL)]) * (1 - dou((q - dur + .5) / .5))
    if n not in ("gen", "noir") and tt > .5: al = COIN[..., 3:] / 255 * .6; al = COIN[..., 3:] / 255 * .85; f[132:248, 453:627] = f[132:248, 453:627] * (1 - al) + COIN[..., :3] * .85
    if n not in ("gen", "froid", "noir", "eteint") and q < .09: f = f + 46 * (1 - q / .09)
    f = f + G[int(tt * 24) % 6] * (.55 if n not in ("etoiles",) else .3); f = legende(f, tt); return (f * min(1, tt / .25)).clip(0, 255).astype(np.uint8)
json.dump(dict(total=TOTAL, V=V, CUT=CUT), open(D + "/s/temps.json", "w"))
if sys.argv[1] == "apercu":
    I = [cv2.resize(image(a + (b - a) * u), (288, 512), interpolation=cv2.INTER_AREA) for _, a, b in CUT for u in ((.85,) if len(sys.argv) < 3 else (.3, .9))]
    while len(I) % 11: I.append(I[0] * 0)
    cv2.imwrite(D + "/s/ap.jpg", np.vstack([np.hstack(I[i:i + 11]) for i in range(0, len(I), 11)])); print(TOTAL)
else:
    a, b = int(float(sys.argv[2]) * FPS), min(int(TOTAL * FPS), int(float(sys.argv[3]) * FPS)); ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "fast", "-crf", "17", "-maxrate", "20M", "-bufsize", "40M", "-threads", "1", "-pix_fmt", "yuv420p", sys.argv[4]], stdin=subprocess.PIPE)
    for k in range(a, b): ff.stdin.write(image(k / FPS).tobytes())
    ff.stdin.close(); ff.wait(); print("FAIT")
