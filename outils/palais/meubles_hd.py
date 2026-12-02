# Meubles détaillés du palais (modèles originaux, construits par code dans Blender, exportés en glTF) :
# piano à queue (dimensions d'un piano de 211 cm : 211 × 148 cm, dessus des touches à 71,5 cm), bibliothèques garnies de livres,
# lits (tête capitonnée, matelas, couette drapée, oreillers).
# Repère du modèle : Blender, l'avant regarde -Y (= +Z glTF, l'avant d'un modèle glTF), le sol est z = 0.
# Usage : python3 meubles_hd.py <dossier de sortie>
import bpy, bmesh, math, random, sys, os, json
from mathutils import Vector, Matrix
OUT = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].endswith('.py') else '/home/claude/palais/meubles'
os.makedirs(OUT, exist_ok=True)
BBOX = {}

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def mat(nom, col, rough=0.5, metal=0.0, coat=0.0, sheen=0.0, vcol=False):
    m = bpy.data.materials.get(nom)
    if m: return m
    m = bpy.data.materials.new(nom); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (col[0], col[1], col[2], 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if coat: b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = 0.04
    if sheen: b.inputs['Sheen Weight'].default_value = sheen; b.inputs['Sheen Roughness'].default_value = 0.35
    if vcol:
        n = nt.nodes.new('ShaderNodeVertexColor'); n.layer_name = 'Col'; nt.links.new(n.outputs['Color'], b.inputs['Base Color'])
    return m

def _obj(nom, bm, m, lisse=False):
    me = bpy.data.meshes.new(nom); bm.normal_update(); bm.to_mesh(me); bm.free()
    if len(me.color_attributes):                     # couleurs par sommet (livres) : attribut actif ET de rendu, sinon l'export glTF écrit un COLOR_0 tout blanc
        me.color_attributes.active_color = me.color_attributes[0]; me.color_attributes.render_color_index = 0
    o = bpy.data.objects.new(nom, me); bpy.context.scene.collection.objects.link(o); me.materials.append(m)
    if lisse:
        for p in me.polygons: p.use_smooth = True
    return o

def boite(nom, x0, x1, y0, y1, z0, z1, m, bev=0.0, seg=2):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co = Vector((x0 + (v.co.x + 0.5) * (x1 - x0), y0 + (v.co.y + 0.5) * (y1 - y0), z0 + (v.co.z + 0.5) * (z1 - z0)))
    if bev > 0: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bev, 0.45 * min(x1 - x0, y1 - y0, z1 - z0)), segments=seg, affect='EDGES', profile=0.5)
    return _obj(nom, bm, m, bev > 0)

def tour(nom, x, y, z0, prof, m, seg=24, a0=0.0):
    """Révolution d'un profil [(rayon, hauteur)] autour de l'axe vertical en (x, y)."""
    bm = bmesh.new(); rings = []
    for (r, h) in prof:
        ring = [bm.verts.new((x + r * math.cos(a0 + 2 * math.pi * k / seg), y + r * math.sin(a0 + 2 * math.pi * k / seg), z0 + h)) for k in range(seg)]; rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        for k in range(seg): bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
    if prof[0][0] > 1e-4: bm.faces.new(list(reversed(rings[0])))
    if prof[-1][0] > 1e-4: bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return _obj(nom, bm, m, seg > 6)

def prisme(nom, pts, z0, z1, m):
    """Contour 2D (x, y) extrudé de z0 à z1."""
    bm = bmesh.new(); bas = [bm.verts.new((x, y, z0)) for x, y in pts]; f = bm.faces.new(bas)
    r = bmesh.ops.extrude_face_region(bm, geom=[f]); vs = [e for e in r['geom'] if isinstance(e, bmesh.types.BMVert)]
    for v in vs: v.co.z = z1
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return _obj(nom, bm, m)

def tige(nom, p0, p1, r, m, seg=10):
    p0, p1 = Vector(p0), Vector(p1); d = p1 - p0; L = d.length
    o = tour(nom, 0, 0, 0, [(r, 0), (r, L)], m, seg)
    o.matrix_world = Matrix.Translation(p0) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4(); return o

def catmull(P, n=6, ferme=False):
    out = []; N = len(P)
    rng = range(N) if ferme else range(N - 1)
    for i in rng:
        p0 = Vector(P[(i - 1) % N] if (ferme or i > 0) else P[i]); p1 = Vector(P[i]); p2 = Vector(P[(i + 1) % N]); p3 = Vector(P[(i + 2) % N] if (ferme or i + 2 < N) else P[i + 1])
        for k in range(n):
            t = k / n; t2, t3 = t * t, t * t * t
            out.append(tuple(0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3)))
    if not ferme: out.append(tuple(P[-1]))
    return out

def decale(pts, d):
    """Décale une polyligne fermée de d vers l'intérieur (contour donné dans le sens horaire vu de dessus → normale à droite)."""
    out = []; N = len(pts)
    for i in range(N):
        a, b, c = Vector(pts[i - 1]), Vector(pts[i]), Vector(pts[(i + 1) % N])
        t1 = (b - a).normalized(); t2 = (c - b).normalized(); n1 = Vector((t1.y, -t1.x)); n2 = Vector((t2.y, -t2.x)); n = (n1 + n2); n = n.normalized() if n.length > 1e-6 else n1
        k = 1.0 / max(0.3, n.dot(n1)); out.append(tuple(b + n * d * k))
    return out

def finir(nom, exporter=True):
    """Fusionne par matière, exporte le .glb, note la boîte englobante (repère du modèle)."""
    objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    groupes = {}                                             # une seule pièce par matière (peu d'appels de dessin) ; seuls les livres portent des couleurs par sommet
    for o in objs: groupes.setdefault(o.data.materials[0].name, []).append(o)
    finaux = []
    for mn, os_ in groupes.items():
        bpy.ops.object.select_all(action='DESELECT')
        for o in os_: o.select_set(True)
        bpy.context.view_layer.objects.active = os_[0]
        if len(os_) > 1: bpy.ops.object.join()
        q = bpy.context.view_layer.objects.active; q.name = nom + '-' + mn; finaux.append(q)
    vs = [v.co for q in finaux for v in q.data.vertices]
    xs = [v.x for v in vs]; ys = [v.y for v in vs]; zs = [v.z for v in vs]
    BBOX[nom] = dict(x=[round(min(xs), 4), round(max(xs), 4)], y=[round(min(ys), 4), round(max(ys), 4)], z=[round(min(zs), 4), round(max(zs), 4)], v=len(vs), pieces=len(finaux))
    if exporter:
        bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, nom + '.glb'), export_format='GLB', use_selection=False, export_apply=True, export_yup=True, export_vertex_color='ACTIVE')
    print('modèle', nom, BBOX[nom])

# ======================= PIANO À QUEUE (piano de concert de salon, 211 × 148 cm) =======================
def piano():
    reset()
    laque = mat('laque-noire', (0.008, 0.008, 0.009), 0.5, 0)   # ébène satiné (finition courante des pianos) : le vernis miroir renvoyait l'éclairage d'ambiance en grande tache claire
    blanc = mat('touche-blanche', (0.92, 0.90, 0.84), 0.28); noir = mat('touche-noire', (0.012, 0.012, 0.012), 0.32)
    laiton = mat('laiton', (0.86, 0.64, 0.32), 0.28, 1.0); cadre = mat('cadre-or', (0.80, 0.60, 0.28), 0.42, 0.85)
    acier = mat('cordes-acier', (0.82, 0.82, 0.84), 0.25, 1.0); cuivre = mat('cordes-cuivre', (0.82, 0.48, 0.26), 0.3, 1.0)
    feutre = mat('feutre-rouge', (0.42, 0.04, 0.05), 0.95); bois = mat('table-epicea', (0.78, 0.62, 0.40), 0.55); cuir = mat('cuir-noir', (0.03, 0.025, 0.022), 0.5, sheen=0.3)
    P = [(-0.74, -0.90), (-0.74, 0.70), (-0.72, 0.88), (-0.64, 0.99), (-0.50, 1.05), (-0.33, 1.055), (-0.18, 1.02), (-0.06, 0.93), (0.05, 0.80), (0.16, 0.62),
         (0.26, 0.42), (0.36, 0.22), (0.47, 0.05), (0.60, -0.10), (0.70, -0.28), (0.74, -0.46), (0.74, -0.90)]
    ext = catmull(P, 5)                                   # bas gauche → queue → éclisse courbe (côté aigus) → bas droite
    ferme = ext + [(0.0, -0.90)]                          # fermé par l'avant (y = -0.90), sens horaire vu de dessus
    intr = decale(ferme, 0.045)
    # caisse : fond, éclisse (paroi extérieure + intérieure + dessus), sans boolean
    prisme('fond', ferme, 0.62, 0.65, laque)
    bm = bmesh.new(); N = len(ferme); zb, zh = 0.62, 0.99
    oe = [(bm.verts.new((x, y, zb)), bm.verts.new((x, y, zh))) for x, y in ferme]; oi = [(bm.verts.new((x, y, 0.65)), bm.verts.new((x, y, zh))) for x, y in intr]
    for i in range(N):
        j = (i + 1) % N
        if ferme[i][1] < -0.899 and ferme[j][1] < -0.899: continue     # l'avant reste ouvert (clavier)
        bm.faces.new((oe[i][0], oe[j][0], oe[j][1], oe[i][1])); bm.faces.new((oi[j][0], oi[i][0], oi[i][1], oi[j][1])); bm.faces.new((oe[i][1], oe[j][1], oi[j][1], oi[i][1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); _obj('eclisse', bm, laque)
    # table d'harmonie (bois clair au bord), cadre en fonte doré, cordes, étouffoirs
    prisme('table', intr, 0.65, 0.84, bois)
    inner2 = decale(intr, 0.05); prisme('cadre', [(x, max(y, -0.66)) for x, y in inner2], 0.84, 0.875, cadre)
    def ymax(x, pts):
        best = None
        for (ax, ay), (bx, by) in zip(pts, pts[1:] + pts[:1]):
            if (ax - x) * (bx - x) <= 0 and abs(bx - ax) > 1e-6:
                y = ay + (by - ay) * (x - ax) / (bx - ax); best = y if best is None else max(best, y)
        return best
    bm = bmesh.new(); bm2 = bmesh.new(); x = -0.60
    while x < 0.60:
        ye = ymax(x, inner2)
        if ye:
            ye -= 0.04; y0 = -0.60; w = 0.0014 if x > -0.25 else 0.0024
            tgt = bm if x > -0.25 else bm2
            vs = [tgt.verts.new(p) for p in ((x - w, y0, 0.883), (x + w, y0, 0.883), (x + w, ye, 0.883), (x - w, ye, 0.883))]; tgt.faces.new(vs)
        x += 0.0068
    _obj('cordes', bm, acier); _obj('cordes-basses', bm2, cuivre)
    boite('sommier', -0.66, 0.66, -0.80, -0.62, 0.84, 0.895, mat('sommier', (0.30, 0.16, 0.08), 0.5))
    for k in range(60):
        xx = -0.62 + k * (1.24 / 59); tour('cheville%d' % k, xx, -0.70 + 0.04 * (k % 2), 0.895, [(0.004, 0), (0.004, 0.035)], acier, 6)
    boite('etouffoirs', -0.25, 0.60, -0.58, -0.52, 0.885, 0.915, mat('feutre-noir', (0.02, 0.02, 0.02), 0.95), 0.004)
    # clavier : 52 blanches, 36 noires (de La 0 à Do 8)
    boite('lit-clavier', -0.74, 0.74, -1.075, -0.86, 0.62, 0.695, laque, 0.006)
    boite('feutre-clavier', -0.61, 0.61, -0.905, -0.895, 0.695, 0.705, feutre)
    pas_ = 1.22 / 52; noms = 'ABCDEFG'
    for i in range(52):
        x0 = -0.61 + i * pas_; boite('b%d' % i, x0 + 0.0006, x0 + pas_ - 0.0006, -1.055, -0.905, 0.695, 0.715, blanc, 0.0012, 1)
        if noms[i % 7] in 'ACDFG' and i < 51:
            xc = x0 + pas_; boite('n%d' % i, xc - 0.0068, xc + 0.0068, -1.0, -0.905, 0.715, 0.727, noir, 0.002, 1)
    for s in (-1, 1): boite('joue%d' % s, min(s * 0.61, s * 0.745), max(s * 0.61, s * 0.745), -1.075, -0.86, 0.62, 0.765, laque, 0.012)
    boite('cylindre', -0.61, 0.61, -0.905, -0.86, 0.70, 0.80, laque, 0.01)                    # pupitre-cylindre (couvercle de clavier ouvert)
    boite('nom', -0.61, 0.61, -0.92, -0.905, 0.73, 0.78, laque, 0.004)
    boite('rebord-avant', -0.74, 0.74, -0.90, -0.86, 0.765, 0.99, laque, 0.006)
    # pupitre à partitions, incliné vers l'arrière
    d = boite('pupitre', -0.39, 0.39, -0.006, 0.006, 0.0, 0.27, laque, 0.004); d.matrix_world = Matrix.Translation((0, -0.74, 0.99)) @ Matrix.Rotation(math.radians(-16), 4, 'X')
    boite('pupitre-rebord', -0.39, 0.39, -0.77, -0.73, 0.99, 1.01, laque, 0.004)
    # couvercle ouvert (charnière côté grave), béquille
    yC = -0.55; lid = []
    for i in range(len(ferme) - 1):
        (ax, ay), (bx, by) = ferme[i], ferme[i + 1]
        if ay >= yC: lid.append((ax, ay))
        if (ay - yC) * (by - yC) < 0: t = (yC - ay) / (by - ay); lid.append((ax + t * (bx - ax), yC))
    a = -0.62; piv = Vector((-0.745, 0, 0.99)); R = Matrix.Translation(piv) @ Matrix.Rotation(a, 4, 'Y') @ Matrix.Translation(-piv)
    cv = prisme('couvercle', lid, 0.99, 1.012, laque); cv.matrix_world = R
    for k, yy in enumerate((-0.35, 0.10, 0.55)): tour('charniere%d' % k, -0.745, yy, 0.985, [(0.008, 0), (0.008, 0.035)], laiton, 8)
    p0 = Vector((0.44, 0.10, 0.99)); p1 = R @ Vector((0.42, 0.10, 0.99)); tige('bequille', p0, p1, 0.009, laque)
    # pieds (carrés effilés, sabots de laiton à roulettes), lyre et pédales
    for i, (lx, ly) in enumerate(((-0.64, -0.80), (0.64, -0.80), (-0.12, 0.80))):
        tour('pied%d' % i, lx, ly, 0.06, [(0.042, 0), (0.046, 0.06), (0.05, 0.40), (0.066, 0.47), (0.07, 0.56)], laque, 4, math.pi / 4)
        tour('sabot%d' % i, lx, ly, 0.0, [(0.0, 0), (0.035, 0.0), (0.04, 0.03), (0.045, 0.06), (0.0, 0.06)], laiton, 16)
    for s in (-1, 1): boite('lyre%d' % s, s * 0.10 - 0.016, s * 0.10 + 0.016, -0.64, -0.61, 0.12, 0.62, laque, 0.006)
    boite('lyre-boite', -0.17, 0.17, -0.67, -0.58, 0.05, 0.13, laque, 0.01)
    for k, px in enumerate((-0.07, 0.0, 0.07)): boite('pedale%d' % k, px - 0.014, px + 0.014, -0.76, -0.66, 0.075, 0.09, laiton, 0.005)
    # banquette (cadre laqué, assise de cuir capitonnée)
    boite('banc-cadre', -0.38, 0.38, -1.55, -1.21, 0.43, 0.48, laque, 0.01)
    boite('banc-assise', -0.375, 0.375, -1.545, -1.215, 0.48, 0.53, cuir, 0.02, 3)
    for sx in (-1, 1):
        for sy in (-1.52, -1.24): tour('banc-pied%d%d' % (sx, int(sy * 100)), sx * 0.35, sy, 0.0, [(0.018, 0), (0.024, 0.30), (0.026, 0.43)], laque, 4, math.pi / 4)
    finir('piano-queue')

# ======================= BIBLIOTHÈQUE GARNIE =======================
PAL = [(0.36, 0.05, 0.05), (0.06, 0.20, 0.10), (0.06, 0.09, 0.24), (0.32, 0.18, 0.08), (0.55, 0.40, 0.24), (0.04, 0.035, 0.03), (0.78, 0.72, 0.58), (0.45, 0.10, 0.06), (0.14, 0.12, 0.30)]
def bibliotheque(nom, W, H, seed, D=0.40):
    reset(); rnd = random.Random(seed)
    bois = mat('acajou', (0.24, 0.09, 0.04), 0.42, coat=0.4); fond = mat('acajou-fond', (0.16, 0.06, 0.03), 0.6); dore = mat('dorure', (0.83, 0.62, 0.28), 0.32, 1.0)
    livres = mat('livres', (1, 1, 1), 0.55, vcol=True); porcel = mat('porcelaine', (0.92, 0.92, 0.95), 0.18, coat=0.6)
    y0, y1 = -D / 2, D / 2
    boite('socle', -W / 2 + 0.01, W / 2 - 0.01, y0 + 0.02, y1, 0.0, 0.10, bois, 0.008)
    for s in (-1, 1): boite('flanc%d' % s, min(s * W / 2, s * (W / 2 - 0.04)), max(s * W / 2, s * (W / 2 - 0.04)), y0, y1, 0.0, H - 0.12, bois, 0.004)
    boite('dos', -W / 2 + 0.02, W / 2 - 0.02, y1 - 0.02, y1, 0.10, H - 0.12, fond)
    for k, (dz0, dz1, o) in enumerate(((H - 0.12, H - 0.085, 0.02), (H - 0.085, H - 0.04, 0.04), (H - 0.04, H, 0.055))): boite('corniche%d' % k, -W / 2 - o, W / 2 + o, y0 - o, y1, dz0, dz1, bois, 0.006)
    boite('frise', -W / 2 + 0.05, W / 2 - 0.05, y0 - 0.025, y0 - 0.02, H - 0.11, H - 0.095, dore)
    for s in (-1, 1):
        xa = s * (W / 2 - 0.02); boite('pilastre%d' % s, xa - 0.025, xa + 0.025, y0 - 0.018, y0, 0.10, H - 0.12, bois, 0.004)
        boite('chapiteau%d' % s, xa - 0.032, xa + 0.032, y0 - 0.024, y0, H - 0.16, H - 0.125, dore, 0.003)
    n = max(4, round((H - 0.22) / 0.37)); s_ = (H - 0.22) / n; zs = [0.10 + k * s_ for k in range(n + 1)]
    for k in range(1, n): boite('tablette%d' % k, -W / 2 + 0.04, W / 2 - 0.04, y0 + 0.01, y1 - 0.02, zs[k] - 0.0125, zs[k] + 0.0125, bois, 0.003); boite('chant%d' % k, -W / 2 + 0.04, W / 2 - 0.04, y0 + 0.005, y0 + 0.012, zs[k] - 0.016, zs[k] + 0.016, bois, 0.003)
    bm = bmesh.new(); col = bm.loops.layers.color.new('Col'); bmd = bmesh.new()
    def livre(xa, xb, ya, yb, za, zb, c):
        vs = [bm.verts.new((x, y, z)) for z in (za, zb) for y in (ya, yb) for x in (xa, xb)]
        F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
        for i, f in enumerate(F):
            fa = bm.faces.new([vs[j] for j in f]); cc = c if i != 3 else tuple(min(1, 0.85 + 0.1 * v) for v in (0.95, 0.92, 0.85))   # le dos des pages (côté mur) est crème
            for l in fa.loops: l[col] = (cc[0], cc[1], cc[2], 1.0)
    def bande(xa, xb, y, za, zb):
        vs = [bmd.verts.new(p) for p in ((xa, y, za), (xb, y, za), (xb, y, zb), (xa, y, zb))]; bmd.faces.new(vs)
    for k in range(n):
        zb0 = zs[k] + (0.0125 if k else 0.0); hk = zs[k + 1] - 0.0125 - zb0 - 0.015; x = -W / 2 + 0.045; xmax = W / 2 - 0.045
        while x < xmax - 0.02:
            r = rnd.random()
            if r < 0.07 and xmax - x > 0.18:                                        # objet : vase de porcelaine
                h = min(hk - 0.02, rnd.uniform(0.12, 0.2)); cx = x + 0.07
                tour('vase%d_%d' % (k, int(x * 1000)), cx, 0.0, zb0, [(0.0, 0), (0.035, 0), (0.05, h * 0.3), (0.045, h * 0.6), (0.02, h * 0.85), (0.028, h), (0.0, h)], porcel, 16); x += 0.15; continue
            if r < 0.17 and xmax - x > 0.3:                                         # pile de livres couchés
                L = rnd.uniform(0.2, 0.27); z = zb0; c0 = rnd.choice(PAL)
                for j in range(rnd.randint(3, 6)):
                    e = rnd.uniform(0.025, 0.045); dd = rnd.uniform(0.15, 0.2); dx = rnd.uniform(-0.01, 0.01); c = tuple(v * rnd.uniform(0.75, 1.2) for v in rnd.choice(PAL))
                    if z + e > zb0 + hk: break
                    livre(x + dx, x + dx + L, y0 + 0.03, y0 + 0.03 + dd, z, z + e, c); z += e
                x += L + 0.03; continue
            groupe = rnd.randint(4, 14); c0 = rnd.choice(PAL); serie = rnd.random() < 0.5; hs = rnd.uniform(0.18, 0.29)
            for j in range(groupe):
                th = rnd.uniform(0.022, 0.05) if not serie else rnd.uniform(0.03, 0.036)
                if x + th > xmax: break
                h = min(hk - 0.005, hs * (1 if serie else rnd.uniform(0.85, 1.12))); dd = min(D - 0.07, rnd.uniform(0.15, 0.23)); yf = y0 + 0.02 + rnd.uniform(0, 0.015)
                c = tuple(min(1, v * rnd.uniform(0.8, 1.15)) for v in (c0 if serie else rnd.choice(PAL)))
                livre(x, x + th, yf, yf + dd, zb0, zb0 + h, c)
                if serie or rnd.random() < 0.5:
                    for zz in (0.1, 0.84): bande(x + 0.002, x + th - 0.002, yf - 0.0012, zb0 + h * zz, zb0 + h * zz + 0.007)
                x += th + 0.0015
            x += rnd.uniform(0.0, 0.04)
    _obj('livres', bm, livres); _obj('dorures-livres', bmd, dore)
    finir(nom)

# ======================= LIT (tête capitonnée, matelas, couette drapée, oreillers) =======================
def lit(nom, Wm=1.8, Lm=2.0, zm=0.50, tete=1.45, velours=(0.42, 0.05, 0.08), bois_c=(0.24, 0.09, 0.04), accent=(0.80, 0.62, 0.30)):
    reset(); rnd = random.Random(7)
    vel = mat('velours-tete', velours, 0.6, sheen=1.0); lin = mat('lin-blanc', (0.90, 0.88, 0.84), 0.85, sheen=0.4); soie = mat('couette-soie', (0.86, 0.82, 0.74), 0.5, sheen=0.6)
    bois = mat('bois-lit', bois_c, 0.4, coat=0.5); dore = mat('dorure-lit', accent, 0.3, 1.0); coussin = mat('coussin', velours, 0.55, sheen=1.0)
    W, L = Wm + 0.12, Lm + 0.06; zs0, zs1 = 0.12, zm - 0.20
    boite('sommier', -W / 2, W / 2, -L / 2, L / 2, zs0, zs1, vel, 0.03, 3)
    for sx in (-1, 1):
        for sy in (-1, 1): tour('pied%d%d' % (sx, sy), sx * (W / 2 - 0.08), sy * (L / 2 - 0.08), 0.0, [(0.03, 0), (0.035, 0.02), (0.028, 0.08), (0.04, 0.12)], dore, 16)
    boite('matelas', -Wm / 2, Wm / 2, -L / 2 + 0.02, L / 2 - 0.02, zs1, zm, lin, 0.05, 4)
    # couette : une grille posée sur le matelas, qui tombe sur les côtés et au pied en s'arrondissant (rayon 6 cm)
    rb = 0.06; chute = 0.26; ytete = L / 2 - 0.62; top = zm + 0.045
    def plie(s):   # s : distance au-delà du bord du matelas → (avancée horizontale, descente)
        if s <= 0: return s, 0.0
        q = math.pi / 2 * rb
        if s <= q: a = s / rb; return rb * math.sin(a), rb * (1 - math.cos(a))
        return rb, rb + (s - q)
    nu, nv = 48, 52; bm = bmesh.new(); G = []
    for i in range(nu + 1):
        row = []
        for j in range(nv + 1):
            u = -Wm / 2 - chute - 0.06 + (Wm + 2 * chute + 0.12) * i / nu; v = -L / 2 - chute - 0.06 + (ytete - (-L / 2 - chute - 0.06)) * j / nv
            sx = abs(u) - Wm / 2 - 0.01; sy = (-L / 2 + 0.01) - v
            hx, dzx = plie(sx); hy, dzy = plie(sy)
            x = math.copysign(min(abs(u), Wm / 2 + 0.01 + hx), u) if sx > 0 else u; y = (-L / 2 + 0.01 - hy) if sy > 0 else v
            z = top - max(dzx, dzy) - 0.3 * min(dzx, dzy) * (dzx > 0 and dzy > 0)
            n = math.sin(u * 7.1 + v * 3.3) * 0.006 + math.sin(u * 2.3 - v * 9.7) * 0.004 + rnd.uniform(-0.0015, 0.0015)
            if z < top - 0.01: z = max(z, zs0 + 0.06); n *= 2.5
            row.append(bm.verts.new((x + (n if sx > 0 else 0), y + (n if sy > 0 else 0), z + (n if sx <= 0 and sy <= 0 else 0))))
        G.append(row)
    for i in range(nu):
        for j in range(nv): bm.faces.new((G[i][j], G[i + 1][j], G[i + 1][j + 1], G[i][j + 1]))
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.03); _obj('couette', bm, soie, True)
    tr = tour('revers', 0, 0, 0, [(0.05, 0), (0.05, Wm + 0.06)], soie, 16); tr.matrix_world = Matrix.Translation((-Wm / 2 - 0.03, ytete + 0.02, top - 0.01)) @ Matrix.Rotation(math.pi / 2, 4, 'Y')
    boite('drap-revers', -Wm / 2 - 0.02, Wm / 2 + 0.02, ytete + 0.02, ytete + 0.2, top - 0.035, top - 0.02, lin, 0.01)
    # oreillers : bombés au centre, fins sur les bords
    def oreiller(nm, w, d, e, mt):
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0); bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=8, use_grid_fill=True)
        for vv in bm.verts:
            px, py = vv.co.x * 2, vv.co.y * 2; f = max(0.0, (1 - abs(px) ** 4)) ** 0.5 * max(0.0, (1 - abs(py) ** 4)) ** 0.5
            vv.co = Vector((vv.co.x * w, vv.co.y * d, vv.co.z * e * (0.15 + 0.85 * f)))
        return _obj(nm, bm, mt, True)
    for k, sx in enumerate((-Wm / 4, Wm / 4)):
        o = oreiller('oreiller%d' % k, 0.72, 0.48, 0.17, lin); o.matrix_world = Matrix.Translation((sx, L / 2 - 0.36, zm + 0.06)) @ Matrix.Rotation(math.radians(-8), 4, 'X')
        o = oreiller('euro%d' % k, 0.66, 0.66, 0.24, lin); o.matrix_world = Matrix.Translation((sx, L / 2 - 0.12, zm + 0.36)) @ Matrix.Rotation(math.radians(72), 4, 'X')
    o = oreiller('coussin', 0.5, 0.32, 0.14, coussin); o.matrix_world = Matrix.Translation((0, L / 2 - 0.42, zm + 0.2)) @ Matrix.Rotation(math.radians(65), 4, 'X')
    # tête de lit capitonnée : boutons en losange, rembourrage bombé entre eux, cadre de bois sculpté et doré
    Wt = W + 0.12; z0t = zs0; z1t = tete; nu, nv = 70, 46; bm = bmesh.new(); G = []
    pts = []; ex, ez = 0.17, 0.14
    for r_ in range(-1, int((z1t - z0t - 0.35) / ez) + 2):
        for c_ in range(-1, int(Wt / ex) + 2): pts.append((-Wt / 2 + 0.08 + c_ * ex + (ex / 2 if r_ % 2 else 0), z0t + 0.42 + r_ * ez))
    pts = [p for p in pts if -Wt / 2 + 0.06 < p[0] < Wt / 2 - 0.06 and z0t + 0.38 < p[1] < z1t - 0.06]
    for i in range(nu + 1):
        row = []
        for j in range(nv + 1):
            x = -Wt / 2 + 0.03 + (Wt - 0.06) * i / nu; z = z0t + 0.32 + (z1t - 0.04 - z0t - 0.32) * j / nv
            dmin = min(math.hypot(x - a, (z - b) * 1.2) for a, b in pts) if pts else 1
            bord = min(x + Wt / 2 - 0.03, Wt / 2 - 0.03 - x, z - z0t - 0.32, z1t - 0.04 - z)
            gon = 0.045 * min(1.0, dmin / 0.075) ** 0.6 * min(1.0, max(0.0, bord) / 0.05)
            row.append(bm.verts.new((x, L / 2 + 0.06 - gon, z)))
        G.append(row)
    for i in range(nu):
        for j in range(nv): bm.faces.new((G[i][j], G[i][j + 1], G[i + 1][j + 1], G[i + 1][j]))
    _obj('capiton', bm, vel, True)
    for k, (a, b) in enumerate(pts):
        bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=8, v_segments=6, radius=0.014)
        for vv in bm.verts: vv.co = Vector((vv.co.x + a, vv.co.y * 0.6 + L / 2 + 0.06 - 0.045, vv.co.z + b))
        _obj('bouton%d' % k, bm, vel, True)
    boite('tete-dos', -Wt / 2, Wt / 2, L / 2 + 0.06, L / 2 + 0.12, z0t, z1t, bois, 0.01)
    for (xa, xb, za, zb) in ((-Wt / 2 - 0.04, -Wt / 2 + 0.03, z0t - 0.12, z1t + 0.06), (Wt / 2 - 0.03, Wt / 2 + 0.04, z0t - 0.12, z1t + 0.06), (-Wt / 2 - 0.04, Wt / 2 + 0.04, z1t - 0.04, z1t + 0.08)):
        boite('cadre-tete-%d' % int(xa * 100), xa, xb, L / 2 + 0.02, L / 2 + 0.13, max(0.0, za), zb, bois, 0.012)
    boite('filet-or', -Wt / 2 + 0.03, Wt / 2 - 0.03, L / 2 + 0.015, L / 2 + 0.025, z1t - 0.05, z1t - 0.035, dore)
    tour('fronton', 0, L / 2 + 0.075, z1t + 0.08, [(0.0, 0), (0.06, 0), (0.05, 0.05), (0.02, 0.09), (0.0, 0.1)], dore, 12)
    finir(nom)

if __name__ == '__main__':
    quoi = os.environ.get('QUOI', 'tout')
    if quoi in ('tout', 'piano'): piano()
    if quoi in ('tout', 'biblio'):
        bibliotheque('biblio-12a', 1.2, 2.6, 11); bibliotheque('biblio-12b', 1.2, 2.6, 23); bibliotheque('biblio-16a', 1.6, 3.0, 31); bibliotheque('biblio-16b', 1.6, 3.0, 47)
    if quoi in ('tout', 'lit'):
        lit('lit-suite', 1.8, 2.0, 0.50, 1.55, (0.42, 0.05, 0.08)); lit('lit-amis', 1.6, 1.95, 0.50, 1.30, (0.07, 0.12, 0.30))
    json.dump(BBOX, open(os.path.join(OUT, 'boites.json'), 'w'), indent=1)
