"""008 : réutilise le moteur de montage (base.py) + plans animés (cassette 3D, télévision vivante, effet bande vidéo) + schémas."""
import os, sys, json, math, subprocess, cv2, numpy as np
D = os.path.dirname(os.path.abspath(__file__)); _s = open(D + "/base.py").read().split('if __name__ == "__main__"')[0].replace('s["n"] not in ("t1", "o7")', 's["n"] not in ("t1", "j6")').replace("police(c, SER, 150, True); w = larg", "police(c, SER, 150 if len(T['l1']) < 13 else 108, True); w = larg")
exec(compile(_s, "base", "exec"))
TV = json.load(open(D + "/tv.json")) if os.path.exists(D + "/tv.json") else {}
_plan = plan; HM = {}
def neige(tt, w, h, contenu=0.):
    """écran cathodique : neige, lignes, barre qui défile"""
    r = np.random.default_rng(int(tt * 24) * 7 + 3); n = r.integers(0, 255, (h // 3, w // 4), np.uint8); n = cv2.resize(n, (w, h), interpolation=cv2.INTER_LINEAR); n = cv2.convertScaleAbs(n, alpha=.80, beta=26)
    y = np.arange(h); b = (.80 + .20 * np.sin(y * math.pi * 2 / 5.0)) * (.82 + .30 * np.exp(-(((y / h - (tt * .37) % 1.3 + .15) / .09) ** 2))); n = (n * b[:, None]).clip(0, 255).astype(np.uint8); return cv2.merge([cv2.convertScaleAbs(n, alpha=1.08), n, cv2.convertScaleAbs(n, alpha=.86)])
def scene_tv(tt, w, h, im):
    """image douteuse de cassette : bandes de désynchronisation, couleurs qui bavent, jamais une vraie scène"""
    a, _ = charge(im); a = cv2.resize(a, (w, h), interpolation=cv2.INTER_AREA); return vhs(a, tt, 1.6)
def vhs(f, tt, k=1.):
    h, w = f.shape[:2]; r = np.random.default_rng(int(tt * 24)); s = max(1, int(w * .0035 * k)); b, g, rr = cv2.split(f); rr = cv2.blur(np.roll(rr, s, 1), (s * 4 + 1, 1)); b = cv2.blur(np.roll(b, -s, 1), (s * 4 + 1, 1)); f = cv2.merge([b, g, rr])
    y = np.arange(h, dtype=np.float32); d = (np.sin(y * .021 + tt * 9) * .0011 + np.sin(y * .33 + tt * 31) * .0004) * w * k; q = ((tt * .23) % 1.4 - .2) * h; d += np.exp(-((y - q) / (.022 * h)) ** 2) * w * .02 * k * math.sin(tt * 40); bas = y > h * .955; d[bas] += (r.random(int(bas.sum())) - .3) * w * .05 * k
    mx = (np.arange(w, dtype=np.float32)[None] + d[:, None]).astype(np.float32); my = np.repeat(y[:, None], w, 1); f = cv2.remap(f, mx, my, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    n = cv2.resize(r.integers(0, 40, (h // 2, w // 3), np.uint8), (w, h)); f = cv2.add(cv2.convertScaleAbs(f, alpha=.92, beta=4), cv2.merge([n] * 3)); li = (.90 + .10 * np.sin(y * math.pi / 2)); f = (f * li[:, None, None]).astype(np.uint8)
    if r.random() < .5:
        yy = int(r.integers(0, h)); f[yy:yy + max(2, h // 300), int(r.integers(0, w // 2)):] = 215
    return f
def plan(s, tt):
    im = s["img"]
    if im.startswith("v_k7"):
        nm = "large" if im == "v_k7" else "pres"; k = int(tt * 12) * 2 % 30; a = garde((nm, k), lambda: cv2.imread(f"{D}/eng/{nm}/{k:04d}.jpg"), 40); u = (tt - s["deb"]) / (s["fin"] - s["deb"]); C_ = CAM.get(s["cle"], {}); z = C_.get("z", [1.02, 1.12] if nm == "large" else [1.16, 1.04]); z = z[0] + (z[1] - z[0]) * u; px, py = C_.get("p", [.5, .5]); r = C_.get("r", 1.2) * (u - .5)
        ah, aw = a.shape[:2]; q_ = W / aw * z; mx_, my_ = W / 2 / q_, H / 2 / q_; cx = min(max(px * aw, mx_ + 9), aw - mx_ - 9) if mx_ * 2 + 18 < aw else aw / 2; cy = min(max(py * ah, my_ + 9), ah - my_ - 9) if my_ * 2 + 18 < ah else ah / 2
        M = cv2.getRotationMatrix2D((cx, cy), r, q_); M[:, 2] += [W / 2 - cx, H / 2 - cy]; return cv2.convertScaleAbs(grade(cv2.warpAffine(a, M, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT), .9), alpha=1.18)
    if im == "v_mag":
        k = min(35, int((tt - s["deb"]) * 11)); a = garde(("mag", k), lambda: cv2.imread(f"{D}/eng/mag/{k:04d}.jpg"), 40); u = (tt - s["deb"]) / (s["fin"] - s["deb"]); z = 1.02 + .09 * u; M = cv2.getRotationMatrix2D((a.shape[1] * .5, a.shape[0] * .5), 0, W / a.shape[1] * z); M[:, 2] += [W / 2 - a.shape[1] / 2, H / 2 - a.shape[0] / 2]
        return cv2.convertScaleAbs(grade(cv2.warpAffine(a, M, (W, H), flags=cv2.INTER_CUBIC), .9), alpha=1.35)
    if im == "v_mur":
        pl = garde(("pl", "mur"), lambda: cv2.imread(f"{D}/plq_mur/0020.jpg")); ih, iw = pl.shape[:2]; dr = tt - s["deb"]; u = dr / (s["fin"] - s["deb"])
        def pm():
            m = cv2.morphologyEx((pl.min(2) > 178).astype(np.uint8), cv2.MORPH_OPEN, np.ones((9, 9))); n, lb, st, _ = cv2.connectedComponentsWithStats(m); K = [j for j in range(1, n) if st[j][4] > 6000]; mm = cv2.GaussianBlur((np.isin(lb, K) * 255).astype(np.uint8), (0, 0), 1.3); return mm, [st[j][:4] for j in K]
        mm, K = garde(("ms", "mur"), pm); e = np.zeros_like(pl); SC = ["i04", "i05", "i60", "i33", "i16", "i24", "i55"]
        for j, (x0, y0, w0, h0) in enumerate(K):
            q = dr - .10 * ((j * 7) % 11); on = q > 0; tour = (int(max(0, q) / 1.7) + j) % 3; e[y0:y0 + h0, x0:x0 + w0] = (neige(tt + j * 3.1, w0, h0) if tour != 1 else cv2.convertScaleAbs(vhs(garde(("mi", j), lambda: cv2.resize(cv2.imread(f"{D}/net/{SC[j % 7]}.png"), (w0, h0), interpolation=cv2.INTER_AREA), 60), tt + j, 1.6), alpha=1.25)) if on else 6
        g = float(cv2.mean(e, (mm > 128).astype(np.uint8))[0]) / 255; M_ = mm[..., None].astype(np.float32) / 255; f = pl * (.30 + .95 * g) * (1 - M_) + e * M_; z = 1.10 - .08 * u; k = 1 / z * iw / W; A = np.float32([[1 / k, 0, W / 2 - iw * .5 / k], [0, 1 / k, H / 2 - ih * .5 / k]]); f = cv2.warpAffine(f.clip(0, 255).astype(np.uint8), A, (W, H), flags=cv2.INTER_LINEAR); f = grade(f, .85); P = cv2.resize(cv2.GaussianBlur(cv2.resize(f, (W // 8, H // 8), interpolation=cv2.INTER_AREA), (0, 0), 14), (W, H)); return cv2.addWeighted(f, 1., P, .35, 0)
    if im.startswith("v_tv"):
        t = TV[im]; C_ = {**t, **CAM.get(s["cle"], {})}; dr = tt - s["deb"]; pl = garde(("pl", t["fond"]), lambda: cv2.imread(f"{D}/plq_{t['fond']}/0020.jpg")); ih, iw = pl.shape[:2]; u = dr / (s["fin"] - s["deb"]); z = C_["z"][0] + (C_["z"][1] - C_["z"][0]) * u
        def prep_():
            m = (pl.min(2) > 178).astype(np.uint8); n, lb, st, _ = cv2.connectedComponentsWithStats(m); j = 1 + int(np.argmax(st[1:, 4])); m = (lb == j).astype(np.uint8) * 255; m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((25, 25))); m = cv2.GaussianBlur(cv2.dilate(m, np.ones((3, 3))), (0, 0), 1.6); return m, st[j][:4]
        m, (x0, y0, w0, h0) = garde(("ms", t["fond"]), prep_); w, h = 640, 480
        e = neige(tt, w, h) if not C_.get("scene") else scene_tv(tt, w, h, C_["scene"])
        if C_.get("coupe") and (dr % C_["coupe"]) < .16: e = neige(tt, w, h)
        rs = max(0, 1 - dr / .22) if C_.get("allume") else 0
        g = float(e.mean()) / 255; k = min(iw / W, ih / H) / z; cx = np.clip(C_["cx"] * iw, W / 2 * k, iw - W / 2 * k); cy = np.clip(C_["cy"] * ih, H / 2 * k, ih - H / 2 * k); A = np.float32([[1 / k, 0, W / 2 - cx / k], [0, 1 / k, H / 2 - cy / k]])
        f = cv2.warpAffine(pl, A, (W, H), flags=cv2.INTER_AREA if k > 1 else cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT); Mm = cv2.warpAffine(m, A, (W, H))[..., None].astype(np.float32) / 255
        bmb = np.sqrt(((np.arange(w) - w / 2) / (w * .60)) ** 2 + ((np.arange(h)[:, None] - h / 2) / (h * .60)) ** 2); e = (e * np.clip(1.15 - .50 * bmb ** 2, 0, 1.12)[..., None] * (1 - rs) + 255 * rs * .7).clip(0, 255).astype(np.uint8)
        B_ = A @ np.float32([[w0 / w, 0, x0], [0, h0 / h, y0], [0, 0, 1]]); E = cv2.warpAffine(e, B_, (W, H), flags=cv2.INTER_LINEAR)
        fl = .62 + .75 * g + .05 * math.sin(tt * 47) + .04 * math.sin(tt * 23.3); f = grade(cv2.convertScaleAbs(f, alpha=min(1.25, fl)), .85); f = f * (1 - Mm) + cv2.convertScaleAbs(E, alpha=1.10) * Mm
        P = cv2.resize((E * Mm).astype(np.uint8), (W // 8, H // 8), interpolation=cv2.INTER_AREA); P = cv2.GaussianBlur(P, (0, 0), 18); P = cv2.resize(P, (W, H)); return (f + P * .55 * (1 - f / 330)).clip(0, 255).astype(np.uint8)
    f = _plan(s, tt)
    if CAM.get(s["cle"], {}).get("vhs") or CAM.get("img:" + im, {}).get("vhs"): f = vhs(f, tt)
    return f
VIO = (.40, .20, .56)
def genie(c, X, Y, e, col, bras=True, a=1.):
    """silhouette générique dessinée : turban à plume, bras croisés, corps qui devient fumée"""
    k = tuple(v * .42 for v in col); m = tuple(v * .72 for v in col); c.save(); c.translate(X, Y); c.scale(e, e); c.set_line_cap(C.LINE_CAP_ROUND); c.set_line_join(C.LINE_JOIN_ROUND); c.new_path()
    c.move_to(-50, 0); c.curve_to(-58, 70, -74, 96, -34, 138); c.curve_to(2, 172, 58, 168, 34, 204); c.curve_to(22, 224, -16, 218, -20, 200); c.curve_to(-24, 244, 60, 250, 74, 200); c.curve_to(86, 154, 38, 140, 48, 96); c.curve_to(56, 64, 54, 30, 50, 0); c.close_path(); c.set_source_rgba(*m, a); c.fill()
    c.move_to(-16, -112); c.curve_to(-30, -98, -74, -98, -88, -72); c.curve_to(-96, -50, -78, -20, -54, 8); c.line_to(54, 8); c.curve_to(78, -20, 96, -50, 88, -72); c.curve_to(74, -98, 30, -98, 16, -112); c.close_path(); c.set_source_rgba(*col, a); c.fill()
    c.rectangle(-15, -132, 30, 30); c.fill(); c.save(); c.translate(0, -148); c.scale(.84, 1); c.new_path(); c.arc(0, 0, 32, 0, 7); c.restore(); c.fill()
    c.move_to(-34, -158); c.curve_to(-52, -196, -20, -214, 0, -214); c.curve_to(20, -214, 52, -196, 34, -158); c.curve_to(14, -170, -14, -170, -34, -158); c.close_path(); c.set_source_rgba(*m, a); c.fill(); c.set_source_rgba(*k, a); c.set_line_width(3)
    for d in (-20, 0, 20): c.move_to(d * 1.1, -164); c.curve_to(d * 1.3, -186, d * .5, -204, 0, -213); c.stroke()
    c.move_to(0, -206); c.curve_to(-8, -232, 6, -246, 18, -250); c.curve_to(20, -232, 14, -216, 0, -206); c.set_source_rgba(*col, a); c.fill(); c.new_path(); c.arc(0, -196, 6, 0, 7); c.set_source_rgba(*k, a); c.fill()
    if bras:
        for w, q in ((40, k), (32, col)): c.set_line_width(w); c.set_source_rgba(*q, a); c.move_to(80, -66); c.line_to(86, -22); c.line_to(-34, -30); c.stroke()
        for w, q in ((40, k), (32, col)): c.set_line_width(w); c.set_source_rgba(*q, a); c.move_to(-80, -66); c.line_to(-86, -12); c.line_to(36, -34); c.stroke()
        c.set_line_width(11); c.set_source_rgba(*k, a); c.move_to(16, -48); c.line_to(22, -14); c.stroke()
    c.restore()
def enfant(c, X, Y, e, col, a=1.):
    c.save(); c.translate(X, Y); c.scale(e, e); c.set_source_rgba(*col, a); c.new_path(); c.arc(0, -92, 28, 0, 7); c.fill(); c.move_to(-14, -66); c.curve_to(-50, -58, -52, -20, -46, 60); c.line_to(-30, 60); c.line_to(-26, 200); c.line_to(26, 200); c.line_to(30, 60); c.line_to(46, 60); c.curve_to(52, -20, 50, -58, 14, -66); c.close_path(); c.fill(); c.restore()
def jaquette(c, X, Y, w, h, rot, col, a=1.):
    c.save(); c.translate(X, Y); c.rotate(rot)
    for j in (22, 12, 5): c.set_source_rgba(0, 0, 0, .22 * a); c.rectangle(-w / 2 - j + 8, -h / 2 - j + 14, w + 2 * j, h + 2 * j); c.fill()
    g = C.LinearGradient(0, -h / 2, 0, h / 2); g.add_color_stop_rgba(0, *[v * 1.25 for v in col], a); g.add_color_stop_rgba(1, *[v * .45 for v in col], a); c.set_source(g); c.rectangle(-w / 2, -h / 2, w, h); c.fill(); c.set_source_rgba(1, 1, 1, .10 * a); c.rectangle(-w / 2, -h / 2, 9, h); c.fill()
def carte_(c, X, Y, rot, num, titre, l2, a, icone):
    if a <= 0: return
    c.save(); c.translate(X, Y - 40 * (1 - a)); c.rotate(rot); c.set_source_rgba(0, 0, 0, .4 * a); c.rectangle(-206, -256, 430, 540); c.fill(); c.set_source_rgba(.80, .77, .68, a); c.rectangle(-214, -268, 428, 536); c.fill(); c.set_source_rgba(.17, .16, .15, a); c.rectangle(-190, -244, 380, 330); c.fill(); c.save(); c.rectangle(-190, -244, 380, 330); c.clip(); icone(c, a); c.restore(); c.new_path(); c.arc(0, -262, 11, 0, 7); c.set_source_rgba(.78, .22, .15, a); c.fill(); police(c, "Inter", 24, True); centre(c, num, 0, 128, 4, a, (.62, .20, .13)); police(c, "Inter", 36, True); centre(c, titre, 0, 178, 1, a, (.12, .11, .10)); police(c, "Inter", 23); centre(c, l2, 0, 220, .5, a, (.30, .28, .25)); c.restore()
def ic1(c, a): genie(c, 0, -60, .74, OR, True, a)
def ic2(c, a): c.save(); jaquette(c, 0, -78, 178, 270, .05, VIO, a); genie(c, 0, 8, .52, (.93, .86, .70), True, a); c.restore(); c.restore()
def ic3(c, a):
    c.set_source_rgba(.05, .05, .055, a); c.rectangle(-150, -164, 300, 168); c.fill(); c.set_source_rgba(.55, .52, .45, a)
    for x in (-68, 68): c.new_path(); c.arc(x, -84, 34, 0, 7); c.fill()
    c.set_source_rgba(.72, .66, .52, a); c.rectangle(-30, -122, 60, 76); c.fill()
def bonhomme(c, x, y, e, col, a): c.set_source_rgba(*col, a); c.new_path(); c.arc(x, y - 15 * e, 7.5 * e, 0, 7); c.fill(); c.new_path(); c.arc(x, y + 8 * e, 13 * e, math.pi, 0); c.line_to(x + 13 * e, y + 15 * e); c.line_to(x - 13 * e, y + 15 * e); c.close_path(); c.fill()
def schema(s, tt):
    q = tt - s["deb"]; dur = s["fin"] - s["deb"]; f = papier(); b, c = surf(); k = s["img"][7:]; zo = 1 + .04 * q / dur; c.translate(W/2, H/2); c.scale(zo, zo); c.translate(-W/2, -H/2); G = (.55, .53, .47); V = (.90, .34, .22)
    if k == "gen":
        sys.path.insert(0, D + "/logo") if D + "/logo" not in sys.path else None; import logo as LG_
        r = np.arange(H)[:, None], np.arange(W)[None]; f = garde("fgen", lambda: np.dstack([np.clip(v * (1.15 - np.sqrt(((np.arange(W)[None] - W / 2) / 1150) ** 2 + ((np.arange(H)[:, None] - H / 2) / 760) ** 2)), 2, 255) for v in (38, 29, 15)]).astype(np.uint8)).copy(); b, c = surf(); rad = 1500 * dou(q / 2.4); an = -.95 + max(0, q - .6) * 1.5
        c.set_line_width(2)
        for R_ in range(260, 1300, 210): c.new_path(); c.arc(W/2, 430, R_, 0, 7); c.set_source_rgba(.47, .92, .59, .16 * dou((rad - R_) / 200)); c.stroke()
        for i in range(60): x_ = i / 60; c.move_to(W/2, 430); c.arc(W/2, 430, 1300, an - 1.1 * (x_ + 1 / 60), an - 1.1 * x_); c.close_path(); c.set_source_rgba(.47, .92, .59, .09 * (1 - x_) ** 2 * dou(q / 1.2)); c.fill()
        f = pose(f, b); L = 700; m = LG_.mark(L, False, a0=an, ouv=max(.02, dou((q - .15) / .8)), pt=dou((q - 1.5) / .3) * (.75 + .25 * math.sin(q * 5))); e2 = 1 + .05 * q / dur; m = cv2.resize(m, None, fx=e2, fy=e2, interpolation=cv2.INTER_LINEAR); hh = m.shape[0]; x0, y0 = (W - hh) // 2, 400 - hh // 2; al = (m[..., 3:].astype(np.float32) / 255); aa = dou(q / .35); rg = f[y0:y0 + hh, x0:x0 + hh]; rg[:] = (rg * (1 - al * aa) + m[..., :3] * aa).clip(0, 255).astype(np.uint8)
        b, c = surf(); a1 = dou((q - 1.7) / .5); police(c, "Inter", 40, True); centre(c, "MYSTERY CHANNEL", W/2, 690, 16 + 3 * q / dur, a1, (.70, .95, .78)); a2 = dou((q - 3.0) / .6); police(c, SER, 124, True); centre(c, "THE MISSING MOVIE", W/2, 860, 14 + 4 * q / dur, a2, (.96, .94, .89)); c.set_source_rgba(.86, .66, .33, a2); c.rectangle(W/2 - 60 * a2, 915, 120 * a2, 3); c.fill(); f = pose(f, b); return cv2.convertScaleAbs(f, alpha=1 - dou((q - dur + .5) / .5))
    if k == "cov":
        a = dou(q / .5); jaquette(c, W/2, 540, 470, 700, -.03 + .02 * q / dur, (.30, .30, .34), a); police(c, "Inter", 104, True); centre(c, "SINBAD", 0, -210, 6, dou((q - .9) / .4), (.95, .90, .78)); genie(c, 0, 118, 1.0, (.62, .60, .58), True, dou((q - 1.6) / .5)); c.restore(); police(c, "Inter", 28); esp(c, "As Don describes it", 1260, 560, 1, dou((q - 2.) / .5), OR)
    if k == "cov2":
        a = dou(q / .5); jaquette(c, W/2, 540, 470, 700, .03 - .02 * q / dur, VIO, a); genie(c, -78, 60, 1.12, (.95, .84, .58), True, dou((q - .6) / .5)); enfant(c, 104, 96, 1.12, (.86, .80, .90), dou((q - 1.2) / .5)); c.restore(); police(c, "Inter", 28); esp(c, "As one witness describes it", 1260, 560, 1, dou((q - 1.6) / .5), OR)
    if k == "kaz":
        a = dou(q / .5); jaquette(c, W/2, 540, 470, 700, -.02, VIO, a); genie(c, 0, 60, 1.24, (.95, .84, .58), True, dou((q - .8) / .5)); c.restore(); police(c, "Inter", 40, True); esp(c, "PURPLE COVER", 1260, 470, 2, dou((q - 1.8) / .4)); esp(c, "FOLDED ARMS", 1260, 540, 2, dou((q - 4.2) / .4)); police(c, "Inter", 28); esp(c, "a real film, 1996", 1262, 610, 1, dou((q - .5) / .5), OR)
    if k == "deux":
        for X, T, S_, d, ic in ((560, "DON", "crossed arms", 2.0, 0), (1360, "THE WOMAN IN CANADA", "a purple cover", 4.2, 1)):
            a = dou((q - d) / .5); police(c, "Inter", 38, True); centre(c, T, X, 250, 4, dou((q - .3) / .5), OR); police(c, SER, 74, it=True); centre(c, S_, X, 820, 0, a)
            if ic: jaquette(c, X, 520, 260, 390, .03, VIO, a); c.restore()
            else: genie(c, X, 530, .92, (.90, .84, .70), True, a)
        a = dou((q - 5.2) / .5); police(c, "Inter", 34, True); centre(c, "BOTH ARE ON THE COVER OF THE REAL FILM", W/2, 960, 4, a, V)
    if k in ("s1", "s2", "s3"):
        n = int(k[1]); fin_ = s["n"] == "e7"; c.set_source_rgba(.72, .20, .14, .85); c.set_line_width(4); P = ((420, "THE COSTUME", "on television, 1994", -.03, ic1), (960, "THE REAL MOVIE", "Kazaam, 1996", .02, ic2), (1500, "THE CASSETTE", "a comedy with a preview", -.015, ic3))
        for i, (X, T, S_, r, ic) in enumerate(P):
            if i < n: carte_(c, X, 540, r, f"SUSPECT {i + 1}", T, S_, 1 if (i < n - 1 or fin_) else dou((q - .15) / .5), ic)
        if n > 1: u = 1 if not fin_ else 1; c.set_source_rgba(.80, .22, .15, .95); c.set_line_width(4); c.move_to(420, 278); [c.curve_to(x0 + 180, 330, x1 - 180, 330, x1, 278) for x0, x1 in ((420, 960), (960, 1500))[:n - 1]]; c.stroke()
    if k == "q":
        a = dou(q / .4); c.set_source_rgba(.88, .86, .80, a); c.rectangle(330, 470, 1260, 130); c.fill(); T = "do you remember that sinbad movie?"; n = int(max(0, q - .5) * 17); police(c, "Inter", 54); c.set_source_rgba(.12, .12, .13, a); c.move_to(372, 554); c.show_text(T[:n] + ("|" if int(tt * 3) % 2 else "")); police(c, "Inter", 28); esp(c, "Question posted online, 2009", 332, 660, 1.5, a, OR)
    if k in ("55", "66", "10", "foule"):
        N = {"55": 55, "66": 66, "10": 1, "foule": 0}[k]
        if k == "10":
            for i in range(10): bonhomme(c, 350 + i * 135, 500, 3.6, V if i == 6 and q > 5.6 else G, dou((q - .1 * i) / .3))
            police(c, "Inter", 46, True); centre(c, "ONE IN TEN OF THEM TRULY “REMEMBERED” THE IMAGES", W/2, 760, 1, dou((q - 5.8) / .4))
        elif k == "foule":
            r = np.random.default_rng(3); O_ = r.permutation(30 * 15); u = q / dur * 1.25
            for i in range(30 * 15): x_, y_ = 120 + (i % 30) * 58, 165 + (i // 30) * 54; on = O_[i] < 450 * min(1, u) ** 1.8 * (.72 if s["n"] != "f9" else .12); bonhomme(c, x_, y_, 1.25, V if on else G, .95 if on else .38)
        else:
            r = np.random.default_rng(8 if k == "55" else 9); O_ = r.permutation(100); u = min(1, max(0, (q - .25) / 1.3))
            for i in range(100): on = O_[i] < N * u; bonhomme(c, 190 + (i % 10) * 82, 190 + (i // 10) * 80, 1.75, V if on else G, 1 if on else .42)
            police(c, SER, 330, True); esp(c, f"{int(N * u)}%", 1110, 600, 0); police(c, "Inter", 38); esp(c, "said they saw the film", 1122, 690, 1); police(c, "Inter", 27); esp(c, "Crombag, Wagenaar & van Koppen, 1996", 1124, 742, .6, .8, OR)
    return pose(f, b)
_image = image
def coin():
    sys.path.insert(0, D + "/logo"); import logo as LG_; m = LG_.mark(1200, False)[240:960, 60:1140]; return cv2.resize(m, (138, 92), interpolation=cv2.INTER_AREA)
COIN = coin()
def image(tt):
    f = _image(tt); s = S[max(k for k, s in enumerate(S) if s["deb"] <= tt + 1e-6)]
    if s["n"] == "t1" or tt < .6: return f
    a = COIN[..., 3:].astype(np.float32) / 255 * .6; r = f[74:166, 58:196]; r[:] = (r * (1 - a) + COIN[..., :3] * .6).clip(0, 255).astype(np.uint8); return f
if __name__ == "__main__":
    json.dump(dict(total=TOTAL, plans=[{k: s[k] for k in ("n", "cle", "img", "deb", "fin")} for s in S], lignes=[{k: s[k] for k in ("n", "voix", "deb", "fin")} for s in LG]), open(D + "/temps.json", "w")); m = sys.argv[1]
    if m == "apercu":
        os.makedirs(D + "/apercu", exist_ok=True); V_ = sys.argv[2].split(",") if len(sys.argv) > 2 else None
        for s in S:
            if V_ and s["cle"] not in V_ and s["img"] not in V_ and s["n"] not in V_: continue
            for j, u in enumerate((.3, .92) if V_ else (.7,)):
                try: cv2.imwrite(f"{D}/apercu/{s['cle']}_{j}.jpg", cv2.resize(image(s["deb"] + (s["fin"] - s["deb"]) * u), (640, 360), interpolation=cv2.INTER_AREA))
                except Exception as e: print(s["cle"], s["img"], repr(e)[:160])
    if m == "rendu":
        a, b = int(float(sys.argv[2]) * FPS), min(int(TOTAL * FPS), int(float(sys.argv[3]) * FPS)); ff = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-maxrate", "14M", "-bufsize", "28M", "-threads", "1", "-pix_fmt", "yuv420p", sys.argv[4]], stdin=subprocess.PIPE)
        for k in range(a, b): ff.stdin.write(image(k / FPS).tobytes())
        ff.stdin.close(); ff.wait(); print("FAIT", sys.argv[4])
    print("total", round(TOTAL, 1), len(S), "plans")
