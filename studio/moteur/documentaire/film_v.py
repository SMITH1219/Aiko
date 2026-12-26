"""Short vertical 1080x1920 : réutilise film.py (plans 2,5D + engin 3D), sous-titres mot à mot. usage : film_v.py <dossier> apercu | rendu sortie"""
import sys, os, json, re, math, subprocess, cv2, numpy as np, cairocffi as C
D = os.path.abspath(sys.argv[1]); s = open("/tmp/studio/f7/film.py").read().split('if __name__ == "__main__"')[0]
s = s.replace("c.get(\"fondu\", .28", "c.get(\"fondu\", .07"); s = s.replace("W, H, FPS = 1920, 1080, 24", "W, H, FPS = 1080, 1920, 30").replace('D = os.path.dirname(os.path.abspath(__file__))', f'D = "{D}"').replace("f[:56] = 0; f[H - 56:] = 0; return f", "return f").replace('esp(c, m, W - 90 - w, 108, 3, .72)', 'esp(c, m, (W - w) / 2, 236, 3, .8)').replace('police(c, "Inter", 21); w = larg(c, m, 3)', 'police(c, "Inter", 31, True); w = larg(c, m, 3)').replace("t = 0.35; S = []", "t = 0.05; S = []").replace("v = min(1, .25 + tt / .4) * dou((TOTAL - tt) / 1.6)", "v = 1")
B = "cx"
json.dump({}, open(D + "/titres.json", "w"))
CA = {"img:a01": dict(cx=-.05), "img:f05": dict(cx=-.16, sat=.45), "img:n09": dict(cx=.185, sat=.35), "img:f06": dict(cx=.05), "img:s15": dict(cx=.045, z=[1.1, 1.25]), "img:n11": dict(cx=-.02, sat=.35, lum=1.25), "img:e04": dict(cx=-.03), "img:h01": dict(cx=.085, sat=.7, brume=.2, z=[1.05, 1.2]), "img:s05": dict(cx=.075, z=[1.0, 1.12]), "img:g03": dict(cx=-.062, sat=.4, z=[1.0, 1.12], brume=.2),
"img:avro1v": dict(sat=.95, dx=14, dy=0, z=[1.0, 1.10]), "img:avro2v": dict(sat=.95, dx=14, dy=0, z=[1.0, 1.10]), "img:avro3v": dict(sat=.9, dx=10, dy=0, z=[1.0, 1.16], cy=.05), "a": dict(z=[1.0, 1.0] if D.endswith("B") else [1.3, 1.5]), "h.1": {}}
if D.endswith("B"): CA["a"] = dict(z=[1.12, 1.0]); CA["g"] = dict(z=[1.15, 1.25]); CA["h"] = dict(z=[1.0, 1.12])
json.dump(CA, open(D + "/camera.json", "w"))
E = json.load(open("/tmp/studio/f7/engin.json")); E["v_homme"].update(l=.215, y=.535, cam=dict(dx=70, cy=.045, brume=.28, **({} if D.endswith("A") else dict(z=[1.3, 1.45])))); E["v_vol"].update(x=.475, l=.21, monte=.42, cam=dict(z=[1.08, 1.02], dy=30, cx=-.025, secousse=1.2)); json.dump(E, open(D + "/engin.json", "w"))
exec(compile(s, "film", "exec"))
import numpy as np
def schema(s, tt):
    q = tt - s["deb"]; dur = s["fin"] - s["deb"]; f = papier(); b, c = surf(); k = s["img"][7:]; zo = 1 + .05 * q / dur; c.translate(W/2, H/2); c.scale(zo, zo); c.translate(-W/2, -H/2); Y = 760
    if k == "p":
        c.translate(W/2, Y); c.rotate(-.05 + .02 * q / dur); c.scale(1.12, 1.12); c.set_source_rgba(0, 0, 0, .3); [(c.rectangle(-330 - j, -388 - j, 660 + 2 * j, 820 + 2 * j), c.fill()) for j in (18, 10, 4)]; c.set_source_rgb(.80, .77, .69); c.rectangle(-330, -400, 660, 820); c.fill(); c.set_source_rgb(.17, .165, .155); c.rectangle(-300, -370, 600, 760); c.fill_preserve(); c.clip(); torse(c, 0, 40, 1.12, 1); grille_(c, 0, 40, 1.12, (q - .25) / 1.1)
    if k == "n":
        c.translate(W/2 + 10, Y + 20); c.rotate(.035 - .012 * q / dur); c.scale(.90, .90); c.set_source_rgba(0, 0, 0, .4); c.rectangle(-490, -478, 1000, 1060); c.fill(); c.set_source_rgb(.79, .76, .67); c.rectangle(-500, -490, 1000, 1060); c.fill(); K = (.13, .12, .11); police(c, SER, 74, True); w = larg(c, "JANUARY 17, 1968", 4); a = dou((q - .5) / .5); c.set_source_rgba(.86, .25, .15, .85 * a); c.set_line_width(9); c.save(); c.translate(0, -418); c.scale(1, .16); c.new_path(); c.arc(0, 0, w / 2 + 52, 0, 7); c.restore(); c.stroke(); esp(c, "JANUARY 17, 1968", -w / 2, -394, 4, 1, K); c.set_source_rgba(*K, .8); c.rectangle(-460, -330, 920, 4); c.fill()
        for i in range(33):
            for x_ in (-460, 260): c.set_source_rgba(*K, .42); c.rectangle(x_, -296 + i * 25, 200 * (1 if i % 7 != 6 else .55), 9); c.fill()
        c.save(); c.rectangle(-234, -296, 468, 600); c.set_source_rgb(.19, .18, .17); c.fill_preserve(); c.clip(); torse(c, 0, 20, .9, 1); grille_(c, 0, 20, .9, 2); c.restore()
        for i in range(9): c.set_source_rgba(*K, .42); c.rectangle(-234, 330 + i * 25, 468 * (.6 if i == 8 else 1), 9); c.fill()
    if k == "t":
        MO = ["MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC", "JAN"]; y0, y1, x = 330, 1130, 330; pas = (y1 - y0) / 8; u = dou((q - .5) / (dur * .62)); c.set_line_width(4); c.set_source_rgba(.9, .87, .78, .3); c.move_to(x, y0); c.line_to(x, y1); c.stroke(); c.set_source_rgb(.86, .28, .17); c.set_line_width(10); c.move_to(x, y0); c.line_to(x, y0 + (y1 - y0) * u); c.stroke()
        for i, m in enumerate(MO): on = u * 8 >= i - .02; c.new_path(); c.arc(x, y0 + i * pas, 14 if on else 8, 0, 7); c.set_source_rgb(*((.90, .34, .22) if on else (.5, .49, .44))); c.fill(); police(c, "Inter", 34, on); esp(c, m, x - 140, y0 + i * pas + 12, 2, 1 if on else .45)
        police(c, "Inter", 54, True); esp(c, "THE BURNS", x + 60, y0 + 8, 2); police(c, "Inter", 34); esp(c, "May 20, 1967", x + 62, y0 + 56, 1, 1, OR); a = dou((u - .95) / .05); police(c, "Inter", 54, True); esp(c, "THE PHOTO", x + 60, y1 + 8, 2, a); police(c, "Inter", 34); esp(c, "January 17, 1968", x + 62, y1 + 56, 1, a, OR); police(c, SER, 150, True); esp(c, str(int(u * 8 + .02)), x + 170, 770, 0, 1); police(c, SER, 64, it=True); esp(c, "months", x + 270, 766, 0, 1)
    if k == "m": torse(c, W/2, Y, 1.5, 1); taches(c, W/2, Y, 1.5, (q - 3.2) / 1.6) if q > 3.2 else None; police(c, "Inter", 46, True); centre(c, "MAY 1967", W/2, 1262, 6, dou((q - .8) / .4), OR)
    if k == "2":
        for X, T, fn in ((285, "MAY 1967", taches), (795, "JAN 1968", grille_)): torse(c, X, Y, .80, 1); fn(c, X, Y, .80, 2); police(c, "Inter", 44, True); centre(c, T, X, 1080, 3, 1, OR)
    return pose(f, b)
# sous-titres : groupes de 1 à 3 mots, minutés sur la parole réelle (silences retirés)
CAP = []
for l in LG:
    x_, sr = sf.read(f"{D}/voix/{l['n']}.wav"); e = np.convolve(np.abs(x_), np.ones(int(.03 * sr)) / int(.03 * sr), "same"); on = np.where(e > .012)[0]; t0, t1 = on[0] / sr, on[-1] / sr; mots = l["txt"].split(); po = [len(re.sub(r"\W", "", m)) + 1.6 + (3.2 if m == "1967," else 0) + (7 if m[-1] in ".?" else 4.5 if m[-1] in ",:" else 0) for m in mots]; po[-1] -= 6; cu = np.r_[0, np.cumsum(po)] / sum(po) * (t1 - t0) + t0 + l["voix"]; g = []
    for i, m in enumerate(mots):
        g.append(i); fin = m[-1] in ".,?:"
        if fin or len(g) == 3 or sum(len(mots[j]) + 1 for j in g) > 13: CAP.append([(mots[j], cu[j], cu[j + 1]) for j in g]); g = []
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
MEN = {k: mention(k) for k in ("RECONSTRUCTION", "DRAWING", "REAL PHOTOGRAPH  ·  NASA")}
VO = image
def finale(tt):
    f = legende(VO(tt), tt); q = tt - (TOTAL - 2.6)
    a = dou((tt - LG[-1]["deb"] - .5) / .4)
    if a > 0:
        b, c = surf(); police(c, "Inter", 36, True); w = larg(c, "FULL CASE ON THIS CHANNEL", 3) + 56; c.set_source_rgba(1, .78, .16, a); c.rectangle(W/2 - w / 2, 318, w, 66); c.fill(); centre(c, "FULL CASE ON THIS CHANNEL", W/2, 364, 3, a, (.08, .07, .05)); police(c, SER, 104, True); centre(c, "Burned by a UFO?", W/2, 480, 0, a); o = np.zeros_like(b); o[..., 3] = cv2.resize(cv2.GaussianBlur(cv2.resize(cv2.dilate(b[..., 3], np.ones((9, 9))), (270, 480)), (0, 0), 7), (W, H)); f = pose(pose(f, o, .9), b)
    return f
if __name__ == "__main__":
    json.dump(dict(total=TOTAL, plans=[{k: s[k] for k in ("n", "cle", "img", "deb", "fin")} for s in S], lignes=[{k: s[k] for k in ("n", "voix", "deb", "fin")} for s in LG]), open(D + "/temps.json", "w"))
    if sys.argv[2] == "apercu":
        I = [cv2.resize(finale(s["deb"] + (s["fin"] - s["deb"]) * u), (270, 480), interpolation=cv2.INTER_AREA) for s in S for u in ((.15, .8) if len(S) < 30 else (.6,))]
        while len(I) % 9: I.append(I[0] * 0)
        cv2.imwrite(D + ".jpg", np.vstack([np.hstack(I[i:i + 9]) for i in range(0, len(I), 9)])); print(TOTAL, len(S))
    else:
        ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-maxrate", "16M", "-bufsize", "32M", "-pix_fmt", "yuv420p", D + "/muet.mp4"], stdin=subprocess.PIPE)
        for k in range(int(TOTAL * FPS)): ff.stdin.write(finale(k / FPS).tobytes())
        ff.stdin.close(); ff.wait(); print("FAIT", D)
