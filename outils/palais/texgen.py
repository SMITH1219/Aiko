# Textures répétables (sans couture) pour le palais d'Aiko : tout est périodique (bruit filtré par FFT, motifs à période entière).
import numpy as np, sys, os
from PIL import Image
N = 1024; rng = np.random.default_rng(7); OUT = '/home/claude/palais/tex'
yy, xx = np.mgrid[0:N, 0:N] / N                                     # coordonnées 0..1 (une tuile)
def bruit(f0, f1=None, seed=0, p=1.0, ax=1.0, ang=0.0):
    """Bruit périodique : spectre aléatoire limité aux fréquences f0..f1 (en cycles par tuile), pente 1/f^p, normalisé 0..1.
       ax < 1 : bruit étiré (veines, fil du bois) dans la direction ang (radians)."""
    r = np.random.default_rng(seed); fx = np.fft.fftfreq(N) * N; fy = fx[:, None]; FX, FY = fx[None, :] + 0 * fy, fy + 0 * fx[None, :]
    ca, sa = np.cos(ang), np.sin(ang); f = np.hypot((FX * ca + FY * sa) * ax, -FX * sa + FY * ca)
    f1 = f1 or N / 2; A = np.where((f >= f0) & (f <= f1), 1.0 / np.maximum(f, 1) ** p, 0)
    z = np.fft.ifft2(A * np.exp(2j * np.pi * r.random((N, N)))).real; z -= z.min(); return z / max(z.max(), 1e-9)
def ombre(h, k=3.0, L=(-0.6, -0.8)):                                  # relief cuit dans la couleur : lumière douce venant d'en haut à gauche
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * N / 2; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * N / 2
    return np.clip(1 + k * (gx * L[0] + gy * L[1]) / N * 8, 0.55, 1.35)
def mix(a, b, t): t = t[..., None] if np.ndim(t) == 2 else t; return a * (1 - t) + b * t
def rgb(c): return np.array(c, dtype=np.float64)[None, None, :] / 255
def save(nom, img, q=90):
    img = np.clip(img, 0, 1); Image.fromarray((img * 255 + 0.5).astype(np.uint8)).save(os.path.join(OUT, nom + '.jpg'), quality=q); print(nom)
def joints(nx, ny, larg, decal=False):                                # grille de joints (0 = joint, 1 = carreau), nx × ny carreaux par tuile
    u = xx * nx; v = yy * ny
    if decal: u = u + 0.5 * (np.floor(v) % 2)
    du = np.minimum(u % 1, 1 - u % 1) / nx; dv = np.minimum(v % 1, 1 - v % 1) / ny
    return np.clip(np.minimum(du, dv) / larg, 0, 1), np.floor(u) % nx, np.floor(v) % ny
def marbre(base, veine, seed, force=1.0, ang=0.6):
    """Veines = lignes de niveau d'un bruit étiré dans une direction (comme le Carrare), plus fines veines secondaires et voile."""
    n1 = bruit(1, 40, seed, 1.7, 0.25, ang); n2 = bruit(2, 80, seed + 1, 1.5, 0.3, ang + 0.5); nuage = bruit(1, 30, seed + 3, 1.6)
    epa = 0.010 + 0.018 * bruit(1, 6, seed + 4, 1.4)
    ve = np.clip(1 - np.abs(n1 - 0.5) / epa, 0, 1) ** 1.3 + np.clip(1 - np.abs(n1 - 0.30) / (epa * 0.6), 0, 1) * 0.7
    ve2 = np.clip(1 - np.abs(n2 - 0.5) / 0.006, 0, 1) * 0.6 * (bruit(1, 6, seed + 6, 1.3) > 0.4)
    halo = np.clip(1 - np.abs(n1 - 0.5) / (epa * 6), 0, 1) * 0.22
    c = rgb(base) * (0.93 + 0.1 * nuage[..., None]); return mix(c, rgb(veine), np.clip((ve + ve2 + halo) * force, 0, 1))
# --- marbres (dalles 60 cm : 2 × 2 dalles par tuile de 1,2 m) ---
j, ix, iy = joints(2, 2, 0.0025)
m1 = marbre((236, 228, 214), (150, 140, 128), 1); m2 = marbre((30, 28, 30), (205, 200, 190), 5, 0.8)
save('marbre-creme', m1 * (0.75 + 0.25 * j[..., None]))
dam = ((ix + iy) % 2)[..., None]
save('marbre-damier', (m1 * (1 - dam) + m2 * dam) * (0.7 + 0.3 * j[..., None]))
save('marbre-noir', m2 * (0.8 + 0.2 * j[..., None]))
save('marbre-plein', marbre((240, 233, 220), (160, 150, 138), 11))             # plans de travail, colonnes intérieures, cheminées
# --- enduits (2 m) ---
for nom, c, s in (('enduit-blanc', (238, 232, 220), 21), ('enduit-creme', (236, 222, 196), 22), ('plafond', (244, 241, 234), 23), ('enduit-ocre', (214, 170, 120), 24)):
    n = bruit(4, 200, s, 1.1); g = bruit(60, 500, s + 1, 0.6); t = bruit(1, 6, s + 2, 1.5)
    save(nom, rgb(c) * (0.94 + 0.05 * n[..., None] + 0.03 * g[..., None] - 0.04 * t[..., None]) * ombre(g * 0.5 + n * 0.2, 0.3)[..., None])   # enduit lissé (un relief fort faisait « crépi »)
# --- tuiles canal (1 m : 5 rangs de 20 cm, 6 tuiles de 16,7 cm) ---
u = xx * 6 + 0.5 * (np.floor(yy * 5) % 2); v = yy * 5; fu = u % 1; fv = v % 1
bosse = np.sin(fu * np.pi) ** 0.6; recouvre = np.clip((1 - fv) / 0.18, 0, 1)
h = bosse * 0.8 + (1 - recouvre) * 0.5
teinte = bruit(5, 40, 31, 1.0); tid = (np.floor(u) * 7 + np.floor(v) * 13) % 5
base = mix(rgb((176, 78, 44)), rgb((150, 62, 38)), (tid / 4)) * (0.9 + 0.18 * teinte[..., None])
save('tuiles', base * ombre(h, 2.2)[..., None] * (0.72 + 0.28 * (0.4 + 0.6 * bosse))[..., None] * (0.75 + 0.25 * recouvre)[..., None])
# --- travertin (pierre de taille, colonnes, balustres : 1,5 m) ---
pores = (bruit(60, 400, 41, 0.5) > 0.80).astype(float) * (bruit(2, 20, 44) > 0.4); strates = bruit(1, 120, 42, 1.3, 0.08, 0.0)
trav = rgb((224, 210, 186)) * (0.95 + 0.05 * strates[..., None]) * (0.93 + 0.09 * bruit(3, 100, 43, 1.2)[..., None]) * (1 - 0.22 * pores[..., None])
save('travertin', trav)
j2, a, b = joints(2, 3, 0.004, True)
save('dallage', trav * (0.92 + 0.08 * ((a * 3 + b * 5) % 3 / 2))[..., None] * (0.62 + 0.38 * j2[..., None]))   # terrasses : dalles de travertin 60 × 40
# --- parquet point de Hongrie (chevrons à 45° : 1 m = 2 colonnes de 50 cm, lames de 70 × 10 cm) ---
C = 0.5; P = 1 / 7; col = np.floor(xx / C); sg = np.where(col % 2 == 0, 1.0, -1.0); uu = xx - col * C
k = np.floor((yy + sg * uu) / P); fk = ((yy + sg * uu) / P) % 1
lid = ((col * 7 + k * 13) % 9)
fibre = np.where(sg[...] > 0, bruit(2, 300, 51, 1.1, 0.05, np.pi / 4), bruit(2, 300, 52, 1.1, 0.05, -np.pi / 4))
bois = mix(rgb((120, 76, 42)), rgb((160, 110, 64)), lid[..., None] / 8) * (0.88 + 0.12 * fibre[..., None])
jl = np.clip(np.minimum(fk, 1 - fk) * P * 0.707 / 0.0018, 0, 1); jc = np.clip(np.minimum(uu, C - uu) / 0.0018, 0, 1)
save('parquet', bois * (0.68 + 0.32 * np.minimum(jl, jc))[..., None])
# --- bois foncé (acajou : portes, meubles, rampes ; 1 m) ---
g = bruit(1, 6, 61, 1.5); fib = bruit(2, 300, 62, 1.1, 0.04, 0.0); fib = np.clip((fib - 0.2) * 1.6, 0, 1) ** 1.4
save('acajou', mix(rgb((74, 34, 20)), rgb((112, 54, 30)), fib * 0.7 + g * 0.3))
save('chene', mix(rgb((150, 110, 70)), rgb((190, 146, 98)), fib * 0.7 + g * 0.3))
# --- damas (tenture du bureau et de la suite ; 0,6 m) : motif en losange symétrique ---
cx, cy = (xx * 2) % 1 - 0.5, (yy * 2) % 1 - 0.5; r = np.hypot(cx, cy * 0.8); ang = np.arctan2(cy, cx)
motif = (np.sin(r * 30 - np.cos(ang * 4) * 3) > 0.55) & (r < 0.42) | ((np.abs(cx) + np.abs(cy) > 0.47) & (np.abs(cx) + np.abs(cy) < 0.5))
for nom, a_, b_ in (('damas-bordeaux', (96, 18, 28), (128, 34, 40)), ('damas-or', (178, 142, 86), (206, 172, 110)), ('damas-vert', (24, 58, 44), (40, 84, 62))):
    save(nom, mix(rgb(a_), rgb(b_), motif.astype(float)) * (0.95 + 0.07 * bruit(40, 300, 71, 0.5)[..., None]))
# --- velours, cuir, tissu clair ---
for nom, c in (('velours-rouge', (120, 18, 26)), ('velours-bleu', (24, 34, 78)), ('cuir', (70, 34, 22)), ('lin-blanc', (232, 226, 214)), ('soie-or', (196, 160, 98))):
    save(nom, rgb(c) * (0.85 + 0.2 * bruit(30, 400, hash(nom) % 997, 0.7)[..., None]))
# --- gazon (2 m), gravier (1 m), mosaïque de piscine (0,5 m) ---
brin = bruit(100, 500, 81, 0.3); touffe = bruit(2, 30, 82, 1.3)
save('gazon', mix(rgb((46, 88, 30)), rgb((92, 140, 52)), np.clip(brin * 0.6 + touffe * 0.6 - 0.1, 0, 1)) * ombre(brin * 0.6, 1.5)[..., None])
cail = bruit(60, 200, 91, 0.4); save('gravier', mix(rgb((178, 168, 150)), rgb((226, 218, 202)), cail) * ombre(cail, 3)[..., None] * (0.9 + 0.1 * bruit(2, 20, 92)[..., None]))
j3, a, b = joints(20, 20, 0.0012); tid = ((a.astype(np.int64) * 73856093) ^ (b.astype(np.int64) * 19349663)) % 4
save('mosaique', mix(rgb((40, 140, 170)), rgb((80, 186, 206)), tid[..., None] / 3) * (0.8 + 0.2 * j3[..., None]))
# --- métaux, pierre sombre, haie ---
save('dorure', rgb((214, 170, 82)) * (0.9 + 0.14 * bruit(8, 200, 101, 0.8)[..., None]))
save('fer', rgb((26, 26, 28)) * (0.9 + 0.2 * bruit(20, 300, 102, 0.7)[..., None]))
def feuillage(seed, couches=4, dens=2600, L=0.022, l=0.011):
    """Buis taillé : petites feuilles elliptiques orientées au hasard, en couches (les plus hautes plus claires), creux sombres entre elles. Périodique."""
    from scipy.spatial import cKDTree
    r = np.random.default_rng(seed); P = np.stack([xx.ravel(), yy.ravel()], 1); img = np.zeros((N * N, 3)) + rgb((10, 26, 10))[0, 0]
    for c in range(couches):
        S = r.random((dens, 2)); a = r.random(dens) * np.pi; tint = r.random(dens); lum = 0.55 + 0.25 * c / max(1, couches - 1) + 0.2 * r.random(dens)
        d, i = cKDTree(S, boxsize=1.0).query(P); D = P - S[i]; D -= np.round(D)        # écart périodique au centre de la feuille la plus proche
        u = (D[:, 0] * np.cos(a[i]) + D[:, 1] * np.sin(a[i])) / (L / 1.2); v = (-D[:, 0] * np.sin(a[i]) + D[:, 1] * np.cos(a[i])) / (l / 1.2)
        e = u * u + v * v; m = e < 1
        tt = tint[i][:, None]; col = (rgb((30, 70, 24))[0, 0][None] * (1 - tt) + rgb((88, 132, 48))[0, 0][None] * tt) * (lum[i] * (1 - 0.3 * e) * (1 + 0.25 * (-D[:, 1] / (l / 1.2)).clip(-1, 1)))[:, None]
        nerv = np.clip(1 - np.abs(v) / 0.12, 0, 1) * 0.12 * (np.abs(u) < 0.85)       # nervure centrale un peu plus claire
        col *= (1 + nerv)[:, None]; img[m] = col[m]
    return img.reshape(N, N, 3)
save('haie', feuillage(111))
save('palme', mix(rgb((40, 88, 32)), rgb((96, 140, 56)), bruit(2, 60, 121, 1.0)))
ec = np.sin(yy * 2 * np.pi * 12) * 0.5 + 0.5; save('stipe', mix(rgb((96, 78, 60)), rgb((140, 118, 92)), ec * 0.7 + bruit(4, 80, 131)[..., None][..., 0] * 0.3) * ombre(ec * 0.3, 2)[..., None])
# --- compléments : métal brossé, laque noire, caoutchouc ---
br = bruit(2, 400, 141, 0.9, 0.03, 0.0); save('metal', rgb((150, 152, 156)) * (0.85 + 0.25 * br[..., None]))
save('laque-noire', rgb((14, 14, 16)) * (0.95 + 0.1 * bruit(4, 60, 142)[..., None]))
save('yoga', rgb((106, 60, 128)) * (0.92 + 0.12 * bruit(60, 400, 143, 0.5)[..., None]))
save('caoutchouc', rgb((60, 62, 66)) * (0.9 + 0.15 * bruit(60, 400, 144, 0.5)[..., None]))
