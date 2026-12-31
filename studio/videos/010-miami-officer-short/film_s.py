"""Short vertical de la 008 : moteur de la 008 en 1080x1920. usage : film_s.py apercu | rendu"""
import sys, os, json, re, math, subprocess, cv2, numpy as np
D = os.path.dirname(os.path.abspath(__file__)); F8 = "/tmp/studio/f8"
CA = {"a": {}, "b": dict(cx=0), "i05": {}}; CA = json.load(open(D + "/cam_s.json")) if os.path.exists(D + "/cam_s.json") else {}
json.dump(CA, open(D + "/camera.json", "w")); json.dump({}, open(D + "/titres.json", "w"))
b_ = open(F8 + "/base.py").read()
def R(s, a, b, n=1):
    assert a in s, a; return s.replace(a, b)
b_ = R(b_, "W, H, FPS = 1920, 1080, 24", "W, H, FPS = 1080, 1920, 30"); b_ = R(b_, "f[:56] = 0; f[H - 56:] = 0; return f", "return f"); b_ = R(b_, "t = 0.35; S = []", "t = 0.05; S = []"); b_ = R(b_, 'c.get("fondu", .28', 'c.get("fondu", .07'); b_ = R(b_, "v = min(1, .25 + tt / .4) * dou((TOTAL - tt) / 1.6)", "v = 1")
b_ = R(b_, 'esp(c, m, W - 90 - w, 108, 3, .72)', 'esp(c, m, (W - w) / 2, 228, 3, .8)'); b_ = R(b_, 'police(c, "Inter", 21); w = larg(c, m, 3)', 'police(c, "Inter", 31, True); w = larg(c, m, 3)')
f_ = open(F8 + "/film.py").read().split("_image = image")[0].replace('open(D + "/base.py").read()', "b_").replace('D = os.path.dirname(os.path.abspath(__file__)); ', "")
f_ = R(f_, "q_ = W / aw * z", "q_ = max(W / aw, H / ah) * z"); f_ = R(f_, "0, W / a.shape[1] * z)", "0, max(W / a.shape[1], H / a.shape[0]) * z)"); f_ = R(f_, "k = 1 / z * iw / W;", "k = 1 / z * min(iw / W, ih / H);")
exec(compile(f_, "film", "exec"))
MEN["DRAWING"] = mention("SOURCES IN THE DESCRIPTION")
def boite(c, x, y, w, h, a, col): c.set_source_rgba(*col, .13 * a); c.rectangle(x, y, w, h); c.fill(); c.set_source_rgba(*col, a); c.rectangle(x, y, 10, h); c.fill()
def schema(s, tt):
    q = tt - s["deb"]; dur = s["fin"] - s["deb"]; f = papier(); b, c = surf(); k = s["img"][7:]; zo = 1 + .04 * q / dur; c.translate(W/2, H/2); c.scale(zo, zo); c.translate(-W/2, -H/2); OR_ = (1, .78, .16); R_ = (.95, .36, .24); V_ = (.45, .86, .62); B_ = (.95, .93, .88)
    if k == "actes":
        for Y, T, L1, L2, col, d in ((420, "HIS STORY", "small fire", "2 people held", R_, 0), (850, "THE REPORTS", "fireworks, fights", "4 teens arrested", V_, .5)):
            a = dou((q - d) / .25); boite(c, 90, Y, 900, 350, a, col); police(c, "Inter", 44, True); esp(c, T, 150, Y + 78, 5, a, col); police(c, SER, 100, True); esp(c, L1, 148, Y + 190, 0, a, B_); esp(c, L2, 148, Y + 300, 0, a, B_)
    if k == "vues":
        n = int(523000 * dou(q / 1.1)); police(c, SER, 250, True); centre(c, f"{n:,}", W/2, 760, 0); police(c, "Inter", 46, True); centre(c, "VIEWS ON ONE VIDEO OF IT", W/2, 860, 3, dou((q - .4) / .3), OR_); police(c, "Inter", 40); centre(c, "posted December 15, 2026", W/2, 930, 1, dou((q - .7) / .3), B_)
    if k == "date":
        X = 210; y0, y1, y2 = 400, 760, 1110; u = dou((q - .3) / 1.6); c.set_source_rgba(*B_, .5); c.set_line_width(6); c.move_to(X, y0); c.line_to(X, y0 + (y2 - y0) * u); c.stroke()
        for Y, T, S_, col, d in ((y0, "JAN 1, 2024", "the night at the mall", V_, .1), (y1, "18 MONTHS", "no older copy found by us", (.62, .60, .55), 1.3), (y2, "JULY 10, 2025", "the text, on a horror channel", R_, 2.3)):
            a = dou((q - d) / .3); c.new_path(); c.arc(X, Y, 20 if Y != y1 else 11, 0, 7); c.set_source_rgba(*col, a); c.fill(); police(c, SER, 92, True); esp(c, T, X + 62, Y + 26, 0, a, B_ if Y != y1 else col); police(c, "Inter", 40); esp(c, S_, X + 66, Y + 90, .5, a, col)
    return pose(f, b)
_pl = plan
def plan(s, tt):
    if s["img"] == "v_cam":   # vue portee a la poitrine : image du mall, balancement de marche
        s2 = dict(s, img="mall"); f = _pl(s2, tt); q = tt - s["deb"]; M = cv2.getRotationMatrix2D((W/2, H/2), 1.6 * math.sin(q * 3.1), 1.13); M[0, 2] += 22 * math.sin(q * 5.2); M[1, 2] += 16 * abs(math.sin(q * 5.2)); f = cv2.warpAffine(f, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT); return vhs(f, tt, .7)
    if s["img"] == "ombre":   # « images manquantes » : la silhouette saute d'une position a l'autre
        q = tt - s["deb"]; pas = (s["fin"] - s["deb"]) / 5; n = min(4, int(q / pas)); f = _pl(dict(s, img=f"om{n}"), s["deb"] + n * pas); return vhs(f, tt, 2.4) if n and q - n * pas < .10 else f
    if s["img"] == "duo2":   # le collegue reapparait
        q = (tt - s["deb"]) / (s["fin"] - s["deb"]); a = dou((q - .30) / .30); return cv2.addWeighted(_pl(dict(s, img="flic1"), tt), 1 - a, _pl(dict(s, img="duo"), tt), a, 0)
    if s["img"] == "flicz":   # « pas un seul » : il est de nouveau seul, d'un coup
        q = tt - s["deb"]; f = _pl(dict(s, img="flic1"), tt); return vhs(f, tt, 2.4) if q < .10 else f
    if s["img"] == "geantf":   # rejoint exactement la premiere image : la boucle ne se voit pas
        s0 = S[0]; u = (tt - s["deb"]) / (s["fin"] - s["deb"]); return _pl(s0, s0["deb"] + (1 - dou(u)) * (s0["fin"] - s0["deb"]) * .9)
    if s["img"] == "duo":   # le collegue s'efface
        q = (tt - s["deb"]) / (s["fin"] - s["deb"]); a = dou((q - .35) / .35); g = _pl(dict(s, img="flic1"), tt); f = _pl(s, tt); return cv2.addWeighted(f, 1 - a, g, a, 0)
    return _pl(s, tt)
_pl2 = plan
BD_ = (1 - .66 * np.exp(-((np.arange(420) - 165) / 95.) ** 2))[:, None, None].astype(np.float32)
def plan(s, tt):
    f = _pl2(s, tt)
    if not s["img"].startswith("schema"): f = f.copy(); f[:420] = (f[:420] * BD_).astype(np.uint8)
    return f
COIN = None
def logo_():
    sys.path.insert(0, D + "/logo"); import logo as LG_; m = LG_.mark(1200, False)[240:960, 60:1140]; return cv2.resize(m, (168, 112), interpolation=cv2.INTER_AREA)
COIN = logo_(); CAP = []
for l in LG:
    x_, sr = sf.read(f"{D}/voix/{l['n']}.wav"); e = np.convolve(np.abs(x_), np.ones(int(.03 * sr)) / int(.03 * sr), "same"); on = np.where(e > .012)[0]; t0, t1 = on[0] / sr, on[-1] / sr; mots = l["txt"].split(); po = [len(re.sub(r"\W", "", m)) + 1.6 + (7 if m[-1] in ".?" else 4.5 if m[-1] in ",:" else 0) for m in mots]; po[-1] -= 6; cu = np.r_[0, np.cumsum(po)] / sum(po) * (t1 - t0) + t0 + l["voix"]; g = []
    for i, m in enumerate(mots):
        g.append(i)
        if m[-1] in ".,?:" or len(g) == 3 or sum(len(mots[j]) + 1 for j in g) > 13: CAP.append([(mots[j], cu[j], cu[j + 1]) for j in g]); g = []
    if g: CAP.append([(mots[j], cu[j], cu[j + 1]) for j in g])
def legende(f, tt):
    for i, g in enumerate(CAP):
        fin = min(g[-1][2] + .25, CAP[i + 1][0][1] if i + 1 < len(CAP) else 1e9)
        if g[0][1] - .04 <= tt < fin:
            b, c = surf(); T = [m.upper().strip(".,:") for m, _, _ in g]; ta = 92; police(c, "Inter", ta, True); w = lambda: sum(c.text_extents(m)[4] for m in T) + 28 * (len(T) - 1)
            while w() > 900: ta -= 4; police(c, "Inter", ta, True)
            p = 1 + .07 * (1 - dou((tt - g[0][1] + .04) / .12)); X = W/2 - w() / 2; Y = 1420; c.translate(W/2, Y); c.scale(p, p); c.translate(-W/2, -Y); c.set_line_join(C.LINE_JOIN_ROUND)
            for m, (_, a, z) in zip(T, g): c.move_to(X, Y); c.text_path(m); c.set_source_rgba(0, 0, 0, .95); c.set_line_width(18); c.stroke_preserve(); c.set_source_rgb(*((1, .80, .16) if a - .03 <= tt < z else (1, 1, 1))); c.fill(); X += c.text_extents(m)[4] + 28
            o = np.zeros_like(b); o[..., 3] = cv2.resize(cv2.GaussianBlur(cv2.resize(b[..., 3], (270, 480)), (0, 0), 6), (W, H)); return pose(pose(f, o, .5), b)
    return f
_pose0 = pose
VO = image
OMB_ = (1 - .62 * np.clip(1 - np.abs(np.arange(330) - 150) / 170., 0, 1) ** .8)[:, None, None].astype(np.float32)
def finale(tt):
    f = VO(tt); a = COIN[..., 3:].astype(np.float32) / 255 * .8; r = f[70:182, 456:624]; r[:] = (r * (1 - a) + COIN[..., :3] * .8).clip(0, 255).astype(np.uint8); f = legende(f, tt); K_ = next(l for l in LG if l["n"] == "k"); a = dou((tt - K_["deb"] - .5) / .3) * (1 - dou((tt - K_["fin"] + .2) / .2))
    if a > 0:
        b, c = surf(); police(c, "Inter", 40, True); w = larg(c, "TELL US WHAT YOU SEE", 3) + 60; c.set_source_rgba(1, .78, .16, a); c.rectangle(W/2 - w / 2, 330, w, 74); c.fill(); centre(c, "TELL US WHAT YOU SEE", W/2, 381, 3, a, (.08, .07, .05)); f = pose(f, b)
    return f
json.dump(dict(total=TOTAL, plans=[{k: s[k] for k in ("n", "cle", "img", "deb", "fin")} for s in S], lignes=[{k: s[k] for k in ("n", "voix", "deb", "fin")} for s in LG]), open(D + "/temps.json", "w"))
if sys.argv[1] == "apercu":
    I = [cv2.resize(finale(s["deb"] + (s["fin"] - s["deb"]) * u), (324, 576), interpolation=cv2.INTER_AREA) for s in S if len(sys.argv) < 3 or s["cle"] in sys.argv[2].split(",") for u in (.3, .85)]
    while len(I) % 8: I.append(I[0] * 0)
    cv2.imwrite(D + "/ap.jpg", np.vstack([np.hstack(I[i:i + 8]) for i in range(0, len(I), 8)])); print(TOTAL, len(S))
else:
    ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-maxrate", "16M", "-bufsize", "32M", "-pix_fmt", "yuv420p", D + "/muet.mp4"], stdin=subprocess.PIPE)
    for k in range(int(TOTAL * FPS)): ff.stdin.write(finale(k / FPS).tobytes())
    ff.stdin.close(); ff.wait(); print("FAIT")
