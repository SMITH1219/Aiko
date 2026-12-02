# Peau 4K d'Aiko, version 2 : la texture actuelle (peau4k.webp, visage d'après les photos compris) enrichie de variations de couleur
# placées dans l'ESPACE 3D du corps (position cuite par texel : outils/peau_bake_pos.py) — même taille réelle partout, quel que soit l'étirement des UV.
# Ajouts (couleur seulement, aucune forme ne change) : marbrures de la peau (cm et mm), rougeurs aux articulations, mains et pieds,
# veines bleutées très légères (seins, intérieur des bras et des cuisses, dessus des pieds), taches de rousseur fines au soleil (épaules, haut du dos,
# décolleté), quelques grains de beauté. Le visage (déjà fait d'après les photos) n'est pas retouché.
# Usage : python3 outils/peau4k_v2.py <pos.npy> <nrm.npy> <peau4k.webp source> <sortie.webp>
import numpy as np, sys
from PIL import Image
POS, NRM, SRC, OUT = sys.argv[1:5]
# taches de rousseur, grains de beauté et marbrure sont aussi calculés au pixel par le rendu (04-peau-corps : uFreck, uMole, uMot) : ici ils sont éteints
# ou atténués pour ne pas les doubler. Gardé : rougeurs régionales, veines de la texture, nettoyage des aréoles.
TACHES, GRAINS, MARBRE = 0.0, 0.0, 0.4
P = np.load(POS, mmap_mode='r'); NR = np.load(NRM, mmap_mode='r'); H, W = P.shape[:2]; ok = np.asarray(P[..., 0]) > -999
src = np.asarray(Image.open(SRC).convert('RGB')).astype(np.float32) / 255
lin = np.where(src <= 0.04045, src / 12.92, ((src + 0.055) / 1.055) ** 2.4)
IDX = np.nonzero(ok.ravel())[0]
# aréoles : la texture d'origine en porte une version floue (orangée, plus large, avec un trait sombre au-dessus du mamelon) ;
# l'aréole est désormais peinte au pixel par le rendu (nette, même taille). Ici on remet de la peau propre à sa place, à la couleur de l'anneau voisin.
for tip in (np.array([-0.1083746, -0.2978532, 1.3615127]), np.array([0.10729099, -0.2978926, 1.3605338])):
    zone = np.zeros(ok.shape, bool); r0, c0 = None, None
    Pz = np.asarray(P[1050:1450, 1150:1950]); d = np.linalg.norm(Pz - tip, axis=-1); d[~ok[1050:1450, 1150:1950]] = 9
    anneau = (d > 0.050) & (d < 0.062); ref = lin[1050:1450, 1150:1950][anneau].mean(0)
    w = 1 - np.clip((d - 0.040) / 0.012, 0, 1); w = w * w * (3 - 2 * w)
    sous = lin[1050:1450, 1150:1950]; L0 = sous.mean(-1, keepdims=True); Lr = ref.mean()
    propre = ref * (1 + 0.15 * (L0 / max(Lr, 1e-4) - 1) * 0)        # couleur de l'anneau (la marbrure est ajoutée ensuite)
    lin[1050:1450, 1150:1950] = sous * (1 - w[..., None]) + propre * w[..., None]
    print('aréole nettoyée', tip, (w > 0.5).sum(), 'texels, couleur', (ref * 255).astype(int))

def bruit(p, graine):                                    # bruit de valeur 3D (réseau haché, interpolation douce), 0..1
    out = np.empty(len(p)); B = 2_000_000
    for s in range(0, len(p), B):
        q = p[s:s + B]; i = np.floor(q).astype(np.int64); f = q - i; f = f * f * (3 - 2 * f)
        def h(dx, dy, dz):
            a = (i[:, 0] + dx) * 73856093 ^ (i[:, 1] + dy) * 19349663 ^ (i[:, 2] + dz) * 83492791 ^ graine * 2654435761
            a = (a ^ (a >> 13)) * 1274126177; a = a ^ (a >> 16); return (a & 0xFFFFFF) / float(0xFFFFFF)
        c = [h(dx, dy, dz) for dz in (0, 1) for dy in (0, 1) for dx in (0, 1)]
        x0 = c[0] + (c[1] - c[0]) * f[:, 0]; x1 = c[2] + (c[3] - c[2]) * f[:, 0]; x2 = c[4] + (c[5] - c[4]) * f[:, 0]; x3 = c[6] + (c[7] - c[6]) * f[:, 0]
        y0 = x0 + (x1 - x0) * f[:, 1]; y1 = x2 + (x3 - x2) * f[:, 1]; out[s:s + B] = y0 + (y1 - y0) * f[:, 2]
    return out
def fbm(p, echelle, octaves, graine, gain=0.5):
    t = np.zeros(len(p)); a = 1.0; s = 0.0
    for o in range(octaves): t += a * bruit(p / (echelle / 2 ** o), graine + 17 * o); s += a; a *= gain
    return t / s
def ss(a, b, v): t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def gauss(c, r): return np.exp(-np.sum((Q - np.array(c)) ** 2, 1) / (2 * r * r))

# articulations et doigts : la peau rougit là où elle est très courbée (courbure lue sur les normales cuites)
Nimg = np.array(NR, dtype=np.float32); Nimg[~ok] = 0
cv = np.zeros(ok.shape, np.float32)
cv[1:-1, 1:-1] = (np.linalg.norm(Nimg[1:-1, 2:] - Nimg[1:-1, :-2], axis=-1) + np.linalg.norm(Nimg[2:, 1:-1] - Nimg[:-2, 1:-1], axis=-1))
tex = np.full(ok.shape, 1.0, np.float32); dx_ = np.linalg.norm(P[:, 1:] - P[:, :-1], axis=-1); tex[:, :-1] = np.where(ok[:, 1:] & ok[:, :-1] & (dx_ < 0.01), dx_, 1.0)
COURB = (cv / np.maximum(tex * 2, 1e-4)).reshape(-1)[IDX]; del Nimg, cv, tex, dx_          # rad/m
out = lin.reshape(-1, 3).copy()
for s0 in range(0, len(IDX), 1_500_000):
 idx = IDX[s0:s0 + 1_500_000]; Q = np.asarray(P.reshape(-1, 3)[idx], dtype=np.float64); Nq = np.asarray(NR.reshape(-1, 3)[idx]); courb = COURB[s0:s0 + 1_500_000]
 x, y, z = Q[:, 0], Q[:, 1], Q[:, 2]
 visage = ss(1.50, 1.56, z) * ss(-0.02, -0.06, y + 0.0 * x) + ss(1.62, 1.66, z)   # tête et visage : intouchés (visage d'après les photos)
 corps = np.clip(1 - visage, 0, 1)
 mains = ss(0.36, 0.42, np.abs(x)); pieds = ss(0.10, 0.05, z)
 # --- champs ---
 marbre = fbm(Q, 0.09, 4, 1)                     # grandes marbrures (quelques cm)
 fin = fbm(Q, 0.006, 3, 2)                       # grain de couleur (mm)
 mel = fbm(Q, 0.16, 3, 3)                        # pigmentation lente
 rouge = 0.55 * ss(0.45, 0.75, fbm(Q, 0.035, 3, 4))
 genoux = sum(gauss((s * 0.10, -0.06, 0.50), 0.045) for s in (-1, 1))
 fesse_bas = ss(0.06, 0.14, y) * gauss((0, 0.14, 0.82), 0.09)
 pli_sein = sum(gauss((s * 0.11, -0.22, 1.235), 0.035) for s in (-1, 1))
 rouge += 0.55 * genoux + 0.35 * mains + 0.45 * pieds + 0.25 * fesse_bas + 0.25 * pli_sein
 rouge += 0.4 * ss(60, 160, courb) * (mains + pieds + genoux)
 # veines : réseau fin (bruit « en crête »), très peu contrasté, seulement là où la peau est fine
 crete = 1 - np.abs(fbm(Q, 0.05, 3, 5, 0.45) * 2 - 1)
 zone_v = 0.8 * sum(ss(0.10, 0.0, np.sqrt(np.sum((Q - [s * 0.11, -0.25, 1.36]) ** 2, 1)) - 0.035) for s in (-1, 1)) \
        + 0.5 * mains * ss(0.0, 0.5, -Nq[:, 2] * 0 + 1) + 0.6 * pieds * ss(0.0, 0.6, Nq[:, 2]) \
        + 0.45 * ss(0.62, 0.78, z) * ss(0.06, 0.02, np.abs(x)) * 0
 veine = ss(0.955, 0.99, crete) * np.clip(zone_v, 0, 1)
 # taches de rousseur fines au soleil : épaules, haut du dos, décolleté
 soleil = ss(1.28, 1.42, z) * ss(1.58, 1.52, z) * (0.6 + 0.4 * ss(0.0, 0.12, y))
 tache = ss(0.80, 0.90, bruit(Q / 0.0016, 6)) * ss(0.45, 0.7, fbm(Q, 0.05, 2, 7)) * soleil
 # grains de beauté : quelques-uns, petits (1,5–3 mm), brun chaud
 rng = np.random.default_rng(11); gb = np.zeros(len(Q))
 for c, r in (((0.16, 0.10, 1.33), 0.0013), ((-0.05, 0.12, 1.18), 0.0011), ((0.21, -0.12, 1.39), 0.0010), ((-0.19, 0.02, 1.05), 0.0012), ((0.07, 0.16, 0.96), 0.0010),
              ((-0.13, -0.10, 0.70), 0.0011), ((0.28, 0.05, 1.30), 0.0009), ((-0.02, -0.21, 1.17), 0.0008)):
     c2 = np.array(c)                  # centre (sur ou près de la peau)
     gb = np.maximum(gb, ss(r * 1.25, r * 0.7, np.sqrt(np.sum((Q - c2) ** 2, 1))))
 # --- application (espace linéaire) ---
 c = lin.reshape(-1, 3)[idx].copy()
 L = 1 + corps * MARBRE * (0.055 * (marbre - 0.5) * 2 + 0.035 * (fin - 0.5) * 2)
 c *= L[:, None]
 h = np.clip(rouge, 0, 1.2) * corps
 c[:, 0] *= 1 + 0.03 * h; c[:, 1] *= 1 - 0.15 * h; c[:, 2] *= 1 - 0.11 * h
 m = (mel - 0.5) * 2 * corps; c *= (1 - 0.04 * m[:, None] * np.array([0.8, 1.0, 1.3]))
 v = veine * corps; c *= (1 - v[:, None] * np.array([0.10, 0.05, -0.02]))
 t = tache * corps * TACHES; c *= (1 - t[:, None] * np.array([0.10, 0.16, 0.22]))
 g = gb * corps * GRAINS; c = c * (1 - g[:, None]) + g[:, None] * np.array([0.10, 0.055, 0.035])
 out[idx] = np.clip(c, 0, 1)
srgb = np.where(out <= 0.0031308, out * 12.92, 1.055 * np.power(out, 1 / 2.4) - 0.055).reshape(H, W, 3)
Image.fromarray((np.clip(srgb, 0, 1) * 255 + 0.5).astype(np.uint8)).save(OUT, quality=92, method=6)
print('peau v2 écrite', OUT)
