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
def schema(s, tt):
    q = tt - s["deb"]; dur = s["fin"] - s["deb"]; f = papier(); b, c = surf(); k = s["img"][7:]; zo = 1 + .05 * q / dur; c.translate(W/2, H/2); c.scale(zo, zo); c.translate(-W/2, -H/2); G = (.55, .53, .47); V = (.90, .34, .22)
    if k == "cov": jaquette(c, W/2, 780, 600, 890, -.03 + .02 * q / dur, VIO, 1); police(c, "Inter", 118, True); centre(c, "SINBAD", 0, -280, 6, dou((q - .15) / .25), (.95, .90, .78)); genie(c, 0, 120, 1.35, (.95, .84, .58), True, dou((q - .35) / .3)); c.restore()
    if k == "55":
        O_ = np.random.default_rng(8).permutation(100); u = min(1, max(0, (q - .1) / .9)); police(c, SER, 300, True); centre(c, f"{int(55 * u)}%", W/2, 540, 0)
        for i in range(100): on = O_[i] < 55 * u; bonhomme(c, 150 + (i % 10) * 86, 640 + (i // 10) * 66, 1.55, V if on else G, 1 if on else .42)
    return pose(f, b)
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
            p = 1 + .07 * (1 - dou((tt - g[0][1] + .04) / .12)); X = W/2 - w() / 2; Y = 1400; c.translate(W/2, Y); c.scale(p, p); c.translate(-W/2, -Y); c.set_line_join(C.LINE_JOIN_ROUND)
            for m, (_, a, z) in zip(T, g): c.move_to(X, Y); c.text_path(m); c.set_source_rgba(0, 0, 0, .95); c.set_line_width(18); c.stroke_preserve(); c.set_source_rgb(*((1, .80, .16) if a - .03 <= tt < z else (1, 1, 1))); c.fill(); X += c.text_extents(m)[4] + 28
            o = np.zeros_like(b); o[..., 3] = cv2.resize(cv2.GaussianBlur(cv2.resize(b[..., 3], (270, 480)), (0, 0), 6), (W, H)); return pose(pose(f, o, .5), b)
    return f
VO = image
def finale(tt):
    f = VO(tt); a = COIN[..., 3:].astype(np.float32) / 255 * .8; r = f[70:182, 456:624]; r[:] = (r * (1 - a) + COIN[..., :3] * .8).clip(0, 255).astype(np.uint8); f = legende(f, tt); a = dou((tt - LG[-1]["deb"] - .5) / .4)
    if a > 0: b, c = surf(); police(c, "Inter", 36, True); w = larg(c, "FULL CASE ON THIS CHANNEL", 3) + 56; c.set_source_rgba(1, .78, .16, a); c.rectangle(W/2 - w / 2, 318, w, 66); c.fill(); centre(c, "FULL CASE ON THIS CHANNEL", W/2, 364, 3, a, (.08, .07, .05)); police(c, SER, 100, True); centre(c, "The Missing Movie", W/2, 480, 0, a); o = np.zeros_like(b); o[..., 3] = cv2.resize(cv2.GaussianBlur(cv2.resize(cv2.dilate(b[..., 3], np.ones((9, 9))), (270, 480)), (0, 0), 7), (W, H)); f = pose(pose(f, o, .9), b)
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
