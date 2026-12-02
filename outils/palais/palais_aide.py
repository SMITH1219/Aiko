# ---------- PALAIS : aides de construction (textures répétées, formes classiques) ----------
# Chargé par build_palais.py après les matières et box()/rond() d'origine.
from mathutils import Vector, noise
TEXD = '/home/claude/palais/tex'
TS = {}                                    # matière répétée -> taille réelle d'une tuile de texture (m)
def tm(cle, img, ts, rough=0.7, ior_spec=0.5):
    m = bpy.data.materials.new('T:' + cle); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    im = bpy.data.images.load(os.path.join(TEXD, img + '.jpg'), check_existing=True)
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; t.name = 'ALB'; uv = nt.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'UVMap'
    nt.links.new(uv.outputs[0], t.inputs[0]); nt.links.new(t.outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = rough
    try: b.inputs['Specular IOR Level'].default_value = ior_spec
    except Exception: pass
    M['t-' + cle] = m; TS[m.name] = ts; return m
for cle, img, ts, r in (('marbre', 'marbre-creme', 2.4, 0.18), ('damier', 'marbre-damier', 2.4, 0.15), ('marbre-noir', 'marbre-noir', 2.4, 0.2), ('marbre-plein', 'marbre-plein', 1.6, 0.2),
                        ('enduit', 'enduit-blanc', 2.5, 0.9), ('creme', 'enduit-creme', 2.5, 0.85), ('plafond', 'plafond', 2.5, 0.9), ('ocre', 'enduit-ocre', 2.5, 0.9),
                        ('tuiles', 'tuiles', 1.0, 0.75), ('trav', 'travertin', 1.6, 0.6), ('dallage', 'dallage', 1.2, 0.7), ('parquet', 'parquet', 1.0, 0.35),
                        ('acajou', 'acajou', 1.2, 0.35), ('chene2', 'chene', 1.2, 0.45), ('damas-b', 'damas-bordeaux', 0.6, 0.8), ('damas-o', 'damas-or', 0.6, 0.7), ('damas-v', 'damas-vert', 0.6, 0.8),
                        ('velours', 'velours-rouge', 0.8, 0.9), ('velours-b', 'velours-bleu', 0.8, 0.9), ('cuir', 'cuir', 0.8, 0.5), ('lin2', 'lin-blanc', 0.8, 0.95), ('soie', 'soie-or', 0.8, 0.5),
                        ('gazon', 'gazon', 2.0, 0.95), ('gravier', 'gravier', 1.2, 0.95), ('mosaique', 'mosaique', 0.5, 0.3), ('or', 'dorure', 0.5, 0.25), ('fer', 'fer', 0.5, 0.5),
                        ('haie2', 'haie', 1.2, 0.95), ('palme', 'palme', 1.0, 0.8), ('stipe', 'stipe', 0.8, 0.9),
                        ('metal', 'metal', 1.0, 0.3), ('noir', 'laque-noire', 1.0, 0.25), ('yoga', 'yoga', 1.0, 0.8), ('gris', 'caoutchouc', 1.0, 0.85)):
    tm(cle, img, ts, r)

def uv_metres(o):
    """UV0 en mètres / taille de tuile, plaquées face par face (murs : u horizontal, v vertical ; sols : x, y ; pentes : u le long de l'égout)."""
    me = o.data; mw = o.matrix_world; R = mw.to_3x3()
    if 'UVMap' not in me.uv_layers: me.uv_layers.new(name='UVMap')
    uvl = me.uv_layers['UVMap'].data
    for p in me.polygons:
        mat = o.material_slots[p.material_index].material if len(o.material_slots) else None
        ts = TS.get(mat.name, 1.0) if mat else 1.0
        n = (R @ p.normal).normalized()
        if abs(n.z) > 0.98: t = Vector((1, 0, 0)); b = Vector((0, 1 if n.z > 0 else -1, 0))
        else: t = Vector((-n.y, n.x, 0)).normalized(); b = n.cross(t).normalized()
        for li in p.loop_indices:
            w = mw @ me.vertices[me.loops[li].vertex_index].co; uvl[li].uv = (w.dot(t) / ts, w.dot(b) / ts)

def _obj(name, bm, mat, grp, lisse=False):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); S.collection.objects.link(o)
    me.materials.append(M[mat]); o['grp'] = grp
    if lisse:
        for p in me.polygons: p.use_smooth = True
    return o

def tour(name, x, y, z0, prof, mat, grp, seg=24, lisse=True, ech=(1.0, 1.0), bouts=True):
    """Solide de révolution : prof = [(rayon, z)] de bas en haut (z relatif à z0). ech : aplatissement (x, y) pour les ovales."""
    bm = bmesh.new(); anneaux = []
    for (r, z) in prof:
        if r <= 1e-4: anneaux.append([bm.verts.new((x, y, z0 + z))]); continue
        anneaux.append([bm.verts.new((x + r * ech[0] * math.cos(2 * math.pi * k / seg), y + r * ech[1] * math.sin(2 * math.pi * k / seg), z0 + z)) for k in range(seg)])
    for a, b in zip(anneaux, anneaux[1:]):
        if len(a) == 1 and len(b) == 1: continue
        if len(a) == 1: [bm.faces.new((a[0], b[k], b[(k + 1) % seg])) for k in range(seg)]; continue
        if len(b) == 1: [bm.faces.new((a[k], a[(k + 1) % seg], b[0])) for k in range(seg)]; continue
        for k in range(seg): bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
    if bouts and len(anneaux[0]) > 1: bm.faces.new(list(reversed(anneaux[0])))
    if bouts and len(anneaux[-1]) > 1: bm.faces.new(anneaux[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    return _obj(name, bm, mat, grp, lisse)

def prisme(name, pts, axe, c0, c1, mat, grp, solide=False):
    """Polygone (u, z) extrudé dans l'épaisseur c0 → c1. axe 'y' : u = y, épaisseur en x ; axe 'x' : u = x, épaisseur en y."""
    bm = bmesh.new(); P = lambda u, z, c: (c, u, z) if axe == 'y' else (u, c, z)
    A = [bm.verts.new(P(u, z, c0)) for (u, z) in pts]; B = [bm.verts.new(P(u, z, c1)) for (u, z) in pts]; n = len(pts)
    bm.faces.new(A); bm.faces.new(list(reversed(B)))
    for k in range(n): bm.faces.new((A[k], B[k], B[(k + 1) % n], A[(k + 1) % n]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if solide:
        us = [u for u, _ in pts]; zs = [z for _, z in pts]
        if axe == 'y': BOXES.append({'n': name, 'x0': min(c0, c1), 'x1': max(c0, c1), 'y0': min(us), 'y1': max(us), 'z0': min(zs), 'z1': max(zs)})
        else: BOXES.append({'n': name, 'x0': min(us), 'x1': max(us), 'y0': min(c0, c1), 'y1': max(c0, c1), 'z0': min(zs), 'z1': max(zs)})
    return _obj(name, bm, mat, grp)

def arc_pts(uc, zs, r, a0=0.0, a1=math.pi, n=16): return [(uc + r * math.cos(a0 + (a1 - a0) * k / n), zs + r * math.sin(a0 + (a1 - a0) * k / n)) for k in range(n + 1)]

def murA(n, axe, c0, c1, a0, a1, ouv=(), z0=0.0, z1=3.0, mat='t-enduit', grp='p-ext', moulure='t-trav'):
    """Mur avec ouvertures (b0, b1, bas, naissance, 'arc' | 'rect') : piédroits, allège, linteau droit ou arc plein cintre avec archivolte et clé."""
    cur = a0; k = 0
    def b(nm, u0, u1, w0, w1, sol=True):
        if u1 - u0 < 0.01 or w1 - w0 < 0.01: return
        if axe == 'y': box(nm, c0, c1, u0, u1, w0, w1, mat, grp, sol)
        else: box(nm, u0, u1, c0, c1, w0, w1, mat, grp, sol)
    for o in sorted(ouv):
        b0, b1, zb, zs = o[:4]; kind = o[4] if len(o) > 4 else 'rect'
        b('%s-%d' % (n, k), cur, b0, z0, z1); b('%s-%d-all' % (n, k), b0, b1, z0, zb)
        if kind == 'arc':
            r = (b1 - b0) / 2; uc = (b0 + b1) / 2; zt = min(z1, zs + r + 0.35)
            prisme('%s-%d-ecoincon' % (n, k), [(b0, zt), (b1, zt)] + arc_pts(uc, zs, r), axe, c0, c1, mat, grp)
            if zt < z1 - 0.01: b('%s-%d-lin' % (n, k), b0, b1, zt, z1, False)
            if moulure:                                                                   # archivolte en pierre et clé de voûte, des deux côtés
                e = 0.05
                for cc, cd in ((c0 - e, c0 + 0.02), (c1 - 0.02, c1 + e)):
                    prisme('%s-%d-archiv%d' % (n, k, int(cc * 100)), arc_pts(uc, zs, r + 0.16) + arc_pts(uc, zs, r, math.pi, 0), axe, cc, cd, moulure, grp)
                ub0, ub1 = uc - 0.12, uc + 0.12
                if axe == 'y': box('%s-%d-cle' % (n, k), c0 - 0.08, c1 + 0.08, ub0, ub1, zs + r - 0.05, zs + r + 0.3, moulure, grp, False)
                else: box('%s-%d-cle' % (n, k), ub0, ub1, c0 - 0.08, c1 + 0.08, zs + r - 0.05, zs + r + 0.3, moulure, grp, False)
        else:
            b('%s-%d-lin' % (n, k), b0, b1, zs, z1, False)
            if moulure and zs < z1 - 0.2:                                                  # chambranle et corniche de fenêtre
                for (u0, u1, w0, w1) in ((b0 - 0.12, b0, zb, zs + 0.12), (b1, b1 + 0.12, zb, zs + 0.12), (b0 - 0.12, b1 + 0.12, zs, zs + 0.12), (b0 - 0.2, b1 + 0.2, zs + 0.12, zs + 0.2)):
                    if axe == 'y': box('%s-%d-ch%d' % (n, k, int(w0 * 100 + u0 * 10)), c0 - 0.04, c1 + 0.04, u0, u1, w0, w1, moulure, grp, False)
                    else: box('%s-%d-ch%d' % (n, k, int(w0 * 100 + u0 * 10)), u0, u1, c0 - 0.04, c1 + 0.04, w0, w1, moulure, grp, False)
        cur = b1; k += 1
    b('%s-%d' % (n, k), cur, a1, z0, z1)

def colonne(name, x, y, z0, h, r, grp, mat='t-trav', chap='t-trav', solide=True):
    """Colonne ionique simplifiée : socle, base moulurée, fût galbé (entasis), chapiteau, tailloir."""
    box(name + '-socle', x - r * 1.45, x + r * 1.45, y - r * 1.45, y + r * 1.45, z0, z0 + 0.18, mat, grp, False, 0.01)
    tour(name + '-base', x, y, z0 + 0.18, [(r * 1.35, 0), (r * 1.35, 0.06), (r * 1.2, 0.1), (r * 1.25, 0.14), (r * 1.08, 0.2), (r * 1.08, 0.24)], mat, grp, 24)
    hf = h - 0.24 - 0.18 - 0.42; prof = [(r * (1.0 - 0.14 * max(0, (t - 0.33) / 0.67) ** 1.2), 0.24 + hf * t) for t in [i / 8 for i in range(9)]]
    tour(name + '-fut', x, y, z0 + 0.18, [(r * 1.08, 0.24)] + prof, mat, grp, 24)
    zc = z0 + 0.18 + 0.24 + hf; rt = r * 0.86
    tour(name + '-chap', x, y, zc, [(rt, 0), (rt * 1.12, 0.05), (rt * 1.08, 0.08), (r * 1.25, 0.2), (r * 1.3, 0.24)], chap, grp, 24)
    box(name + '-volutes', x - r * 1.55, x + r * 1.55, y - r * 1.05, y + r * 1.05, zc + 0.2, zc + 0.32, chap, grp, False, 0.06)     # coussinet des volutes
    box(name + '-tailloir', x - r * 1.45, x + r * 1.45, y - r * 1.45, y + r * 1.45, zc + 0.32, zc + 0.42, chap, grp, False, 0.015)
    if solide: BOXES.append({'n': name, 'x0': x - r * 1.45, 'x1': x + r * 1.45, 'y0': y - r * 1.45, 'y1': y + r * 1.45, 'z0': z0, 'z1': z0 + h})

BALUSTRE = [(0.07, 0.0), (0.07, 0.05), (0.05, 0.07), (0.055, 0.1), (0.085, 0.27), (0.08, 0.33), (0.04, 0.47), (0.035, 0.5), (0.055, 0.53), (0.055, 0.56)]
def balustrade(name, x0, y0, x1, y1, z, grp, h=1.0, mat='t-trav', pas=0.17, solide=True, pente=0.0):
    """Balustrade droite (ou rampante : pente = dénivelé total) : socle, balustres tournés, main courante."""
    L = math.hypot(x1 - x0, y1 - y0); ux, uy = (x1 - x0) / L, (y1 - y0) / L; nx, ny = -uy, ux; w = 0.13
    bm = bmesh.new(); seg = 6
    def prism_ligne(za0, za1, zb0, zb1, ww):   # bande le long du segment : hauteur za au début, zb à la fin
        c = [(x0 + nx * ww, y0 + ny * ww), (x1 + nx * ww, y1 + ny * ww), (x1 - nx * ww, y1 - ny * ww), (x0 - nx * ww, y0 - ny * ww)]
        bot = [bm.verts.new((c[0][0], c[0][1], za0)), bm.verts.new((c[1][0], c[1][1], zb0)), bm.verts.new((c[2][0], c[2][1], zb0)), bm.verts.new((c[3][0], c[3][1], za0))]
        top = [bm.verts.new((c[0][0], c[0][1], za1)), bm.verts.new((c[1][0], c[1][1], zb1)), bm.verts.new((c[2][0], c[2][1], zb1)), bm.verts.new((c[3][0], c[3][1], za1))]
        bm.faces.new(list(reversed(bot))); bm.faces.new(top)
        for k in range(4): bm.faces.new((bot[k], bot[(k + 1) % 4], top[(k + 1) % 4], top[k]))
    hs, hr = 0.14, 0.12; hb = h - hs - hr
    prism_ligne(z, z + hs, z + pente, z + pente + hs, w); prism_ligne(z + h - hr, z + h, z + pente + h - hr, z + pente + h, w * 1.15)
    nb = max(1, int(L / pas));
    for i in range(nb):
        t = (i + 0.5) / nb; cx, cy = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t; zb = z + hs + pente * t; k = hb / 0.56
        rings = [[bm.verts.new((cx + r * math.cos(2 * math.pi * j / seg), cy + r * math.sin(2 * math.pi * j / seg), zb + zz * k)) for j in range(seg)] for (r, zz) in BALUSTRE]
        for a, b in zip(rings, rings[1:]):
            for j in range(seg): bm.faces.new((a[j], a[(j + 1) % seg], b[(j + 1) % seg], b[j]))
    o = _obj(name, bm, mat, grp, True)
    if solide:
        BOXES.append({'n': name, 'x0': min(x0, x1) - w * abs(nx) - 0.01, 'x1': max(x0, x1) + w * abs(nx) + 0.01, 'y0': min(y0, y1) - w * abs(ny) - 0.01, 'y1': max(y0, y1) + w * abs(ny) + 0.01, 'z0': z, 'z1': z + h + pente})
    return o

def toit(name, x0, x1, y0, y1, z, pente, grp, deb=0.7, mat='t-tuiles', croupe_n=True, croupe_s=True, epais=0.18):
    """Toit en tuiles, faîtage dans le sens de la plus grande longueur ; extrémités en croupe ou en pignon (pour un fronton)."""
    X0, X1, Y0, Y1 = x0 - deb, x1 + deb, y0 - deb, y1 + deb; w, d = X1 - X0, Y1 - Y0; t = math.tan(math.radians(pente))
    bm = bmesh.new(); V = lambda a, b, c: bm.verts.new((a, b, c))
    if d >= w:                                   # faîtage nord-sud
        h = w / 2 * t; xm = (X0 + X1) / 2; ys = Y0 + (w / 2 if croupe_s else 0); yn = Y1 - (w / 2 if croupe_n else 0)
        a, b_, c, e = V(X0, Y0, z), V(X1, Y0, z), V(X1, Y1, z), V(X0, Y1, z); r0, r1 = V(xm, ys, z + h), V(xm, yn, z + h)
        bm.faces.new((a, b_, r0) if croupe_s else (a, b_, r0)); bm.faces.new((b_, c, r1, r0)); bm.faces.new((c, e, r1)); bm.faces.new((e, a, r0, r1))
    else:                                        # faîtage est-ouest
        h = d / 2 * t; ym = (Y0 + Y1) / 2; xw, xe = X0 + d / 2, X1 - d / 2
        a, b_, c, e = V(X0, Y0, z), V(X1, Y0, z), V(X1, Y1, z), V(X0, Y1, z); r0, r1 = V(xw, ym, z + h), V(xe, ym, z + h)
        bm.faces.new((a, b_, r1, r0)); bm.faces.new((b_, c, r1)); bm.faces.new((c, e, r0, r1)); bm.faces.new((e, a, r0))
    sous = [V(X0, Y0, z - epais), V(X1, Y0, z - epais), V(X1, Y1, z - epais), V(X0, Y1, z - epais)]
    bm.faces.new(list(reversed(sous)))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    o = _obj(name, bm, mat, grp)
    box(name + '-rive', X0, X1, Y0, Y0 + 0.04, z - epais, z + 0.02, 't-trav', grp, False); box(name + '-rive2', X0, X1, Y1 - 0.04, Y1, z - epais, z + 0.02, 't-trav', grp, False)
    box(name + '-rive3', X0, X0 + 0.04, Y0, Y1, z - epais, z + 0.02, 't-trav', grp, False); box(name + '-rive4', X1 - 0.04, X1, Y0, Y1, z - epais, z + 0.02, 't-trav', grp, False)
    return h

def corniche(name, x0, x1, y0, y1, z, grp, mat='t-trav', modillons=True, cotes='nsew'):
    """Entablement classique autour d'un volume : architrave, frise, corniche saillante avec modillons."""
    for i, (dz0, dz1, s) in enumerate(((0.0, 0.18, 0.05), (0.18, 0.42, 0.02), (0.42, 0.5, 0.18), (0.5, 0.62, 0.42))):
        if 'n' in cotes: box('%s-n%d' % (name, i), x0 - s, x1 + s, y1 - 0.05, y1 + s, z + dz0, z + dz1, mat, grp, False)
        if 's' in cotes: box('%s-s%d' % (name, i), x0 - s, x1 + s, y0 - s, y0 + 0.05, z + dz0, z + dz1, mat, grp, False)
        if 'w' in cotes: box('%s-w%d' % (name, i), x0 - s, x0 + 0.05, y0 - s, y1 + s, z + dz0, z + dz1, mat, grp, False)
        if 'e' in cotes: box('%s-e%d' % (name, i), x1 - 0.05, x1 + s, y0 - s, y1 + s, z + dz0, z + dz1, mat, grp, False)
    if modillons:
        bm = bmesh.new()
        def cube(a0, a1, b0, b1, c0, c1):
            v = [bm.verts.new(p) for p in ((a0, b0, c0), (a1, b0, c0), (a1, b1, c0), (a0, b1, c0), (a0, b0, c1), (a1, b0, c1), (a1, b1, c1), (a0, b1, c1))]
            for f in ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)): bm.faces.new([v[i] for i in f])
        zz0, zz1 = z + 0.42, z + 0.5
        for sd in cotes:
            if sd in 'ns':
                yy = y1 if sd == 'n' else y0; sg = 1 if sd == 'n' else -1; xx = x0 + 0.3
                while xx < x1 - 0.2: cube(xx - 0.05, xx + 0.05, min(yy, yy + sg * 0.17), max(yy, yy + sg * 0.17), zz0 - 0.1, zz0); xx += 0.55
            else:
                xx = x1 if sd == 'e' else x0; sg = 1 if sd == 'e' else -1; yy = y0 + 0.3
                while yy < y1 - 0.2: cube(min(xx, xx + sg * 0.17), max(xx, xx + sg * 0.17), yy - 0.05, yy + 0.05, zz0 - 0.1, zz0); yy += 0.55
        _obj(name + '-modillons', bm, mat, grp)

def bosse(o, amp, freq=1.2, seed=0.0):
    """Déforme un volume (haies, feuillages) avec un bruit : plus de boîte lisse."""
    me = o.data
    for v in me.vertices:
        p = v.co * freq + Vector((seed, seed * 0.7, seed * 1.3)); d = noise.noise(p) * 0.65 + noise.noise(p * 2.7) * 0.35
        v.co += v.normal * amp * d
def haie(name, x0, x1, y0, y1, z0, z1, grp, mat='t-haie2', taille=0.25, solide=True):
    """Haie taillée : découpée en tronçons de 3 m au plus, chacun légèrement bosselé (une haie lisse et droite fait « boîte verte »)."""
    L = max(x1 - x0, y1 - y0); nseg = max(1, int(math.ceil(L / 3.0))); along_x = (x1 - x0) >= (y1 - y0)
    for k in range(nseg):
        a0 = (x0 if along_x else y0) + (L * k / nseg); a1 = (x0 if along_x else y0) + (L * (k + 1) / nseg)
        bx0, bx1, by0, by1 = (a0, a1, y0, y1) if along_x else (x0, x1, a0, a1)
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
        for v in bm.verts: v.co.x = bx0 + (v.co.x + 0.5) * (bx1 - bx0); v.co.y = by0 + (v.co.y + 0.5) * (by1 - by0); v.co.z = z0 + (v.co.z + 0.5) * (z1 - z0)
        bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(0.05, 0.2 * min(bx1 - bx0, by1 - by0, z1 - z0)), segments=1, affect='EDGES')   # arêtes vives de buis taillé (0.15 faisait coussin)
        bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=3, use_grid_fill=True)
        o = _obj('%s-%d' % (name, k), bm, mat, grp, True); o.data.update(); bosse(o, 0.025, 7.0, hash(name) % 97 + k * 3.1)
    if solide: BOXES.append({'n': name, 'x0': x0, 'x1': x1, 'y0': y0, 'y1': y1, 'z0': z0, 'z1': z1})
def cypres(name, x, y, h, r, grp):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=14, v_segments=12, radius=1.0)
    for v in bm.verts: zz = v.co.z; v.co.x *= r * (1 - 0.3 * max(0, zz)); v.co.y *= r * (1 - 0.3 * max(0, zz)); v.co.z = (zz + 1) / 2 * h + 0.3
    o = _obj(name, bm, 't-haie2', grp, True); o.data.update(); bosse(o, 0.12, 2.5, x * 3 + y)
    tour(name + '-pied', x, y, 0, [(0.12, 0), (0.1, 0.4)], 't-stipe', grp, 8)
    o.location = (x, y, 0); BOXES.append({'n': name, 'x0': x - r * 0.8, 'x1': x + r * 0.8, 'y0': y - r * 0.8, 'y1': y + r * 0.8, 'z0': 0, 'z1': h})
def palmier(name, x, y, h, grp, seed=0):
    """Palmier : stipe légèrement courbé (anneaux), couronne de palmes à folioles."""
    rnd = np.random.default_rng(seed); dx, dy = rnd.normal(0, 0.5), rnd.normal(0, 0.5); seg = 10; bm = bmesh.new(); anneaux = []
    for i in range(13):
        t = i / 12; cx = x + dx * t * t; cy = y + dy * t * t; r = 0.24 - 0.08 * t + (0.08 if i == 0 else 0)
        anneaux.append([bm.verts.new((cx + r * math.cos(2 * math.pi * k / seg), cy + r * math.sin(2 * math.pi * k / seg), t * h)) for k in range(seg)])
    for a, b in zip(anneaux, anneaux[1:]):
        for k in range(seg): bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
    _obj(name + '-stipe', bm, 't-stipe', grp, True)
    tx, ty, tz = x + dx, y + dy, h; bm = bmesh.new()
    for f in range(16):
        az = 2 * math.pi * f / 16 + rnd.normal(0, 0.12); el = (0.55 if f % 2 else 0.25) + rnd.normal(0, 0.1); L = 2.6 + rnd.normal(0, 0.3)
        pts = []
        for i in range(10):
            s = i / 9; d_ = L * s; zz = tz + math.sin(el) * d_ - 1.6 * s * s * L * 0.35
            pts.append((tx + math.cos(az) * math.cos(el) * d_, ty + math.sin(az) * math.cos(el) * d_, zz))
        for i in range(9):                                                    # folioles en V de part et d'autre du rachis
            (ax, ay, az_), (bx, by, bz) = pts[i], pts[i + 1]; lw = 0.55 * math.sin(math.pi * (i + 1) / 10)
            for sg in (-1, 1):
                ox, oy = -math.sin(az) * sg * lw, math.cos(az) * sg * lw
                v = [bm.verts.new((ax, ay, az_)), bm.verts.new((bx, by, bz)), bm.verts.new((bx + ox, by + oy, bz - lw * 0.45)), bm.verts.new((ax + ox, ay + oy, az_ - lw * 0.45))]
                bm.faces.new(v)
    _obj(name + '-palmes', bm, 't-palme', grp)
    BOXES.append({'n': name, 'x0': x - 0.3, 'x1': x + 0.3, 'y0': y - 0.3, 'y1': y + 0.3, 'z0': 0, 'z1': h})

def fontaine(name, x, y, R, grp, z0=0.0, vasques=2, eau_z=0.38):
    """Fontaine à l'italienne : bassin rond à margelle, piédestal et vasques superposées."""
    tour(name + '-bassin', x, y, z0, [(R + 0.2, 0), (R + 0.2, 0.42), (R + 0.32, 0.45), (R + 0.32, 0.55), (R - 0.05, 0.55), (R - 0.05, 0.08), (0.0, 0.08)], 't-trav', grp, 48, False)
    tour(name + '-fond', x, y, z0 + 0.081, [(R - 0.06, 0), (0, 0)], 't-mosaique', grp, 48, False)
    tour(name + '-pied', x, y, z0, [(0.45, 0.08), (0.38, 0.2), (0.24, 0.35), (0.2, 0.9), (0.28, 0.95), (0.0, 0.97)], 't-trav', grp, 24)
    zz = z0 + 0.95
    for k in range(vasques):
        rv = (R * 0.55) * (0.62 ** k)
        tour('%s-vasque%d' % (name, k), x, y, zz, [(0.12, 0), (rv * 0.5, 0.08), (rv, 0.22), (rv + 0.05, 0.26), (rv - 0.04, 0.26), (0.08, 0.14)], 't-trav', grp, 32)
        tour('%s-eau%d' % (name, k), x, y, zz + 0.2, [(rv - 0.05, 0), (0, 0)], 't-mosaique', grp, 32, False)
        tour('%s-col%d' % (name, k), x, y, zz + 0.14, [(0.1, 0), (0.07, 0.4), (0.12, 0.48), (0.0, 0.5)], 't-trav', grp, 16); zz += 0.62
    tour(name + '-pomme', x, y, zz - 0.1, [(0.0, 0), (0.09, 0.06), (0.11, 0.14), (0.05, 0.24), (0.0, 0.32)], 't-trav', grp, 16)
    EAUX.append({'cx': x, 'cy': y, 'r': R - 0.06, 'z': z0 + eau_z}); BOXES.append({'n': name, 'cx': x, 'cy': y, 'r': R + 0.32, 'x0': x - R - 0.32, 'x1': x + R + 0.32, 'y0': y - R - 0.32, 'y1': y + R + 0.32, 'z0': z0, 'z1': z0 + 0.6, 'rond': True})

def lustre(name, x, y, ztop, grp, r=0.9, etages=2, chaine=1.2, lum=None, pas=0.6):
    """Lustre à pampilles : chaîne, fût, bras en couronne, bougies, perles de cristal ; une lumière pour la cuisson."""
    tour(name + '-chaine', x, y, ztop - chaine, [(0.02, 0), (0.02, chaine)], 't-or', grp, 6)
    z = ztop - chaine; tour(name + '-fut', x, y, z - pas * etages - 0.2, [(0.0, 0), (0.08, 0.05), (0.05, 0.3), (0.12, 0.5), (0.04, 0.8), (0.06, pas * etages + 0.2)], 't-or', grp, 16)
    for e in range(etages):
        rr = r * (1 - 0.35 * e); ze = z - pas * etages + pas * e
        tour('%s-couronne%d' % (name, e), x, y, ze, [(rr, 0), (rr + 0.03, 0.03), (rr, 0.06), (rr - 0.03, 0.03), (rr, 0)], 't-or', grp, 32, bouts=False)
        for k in range(6): a_ = 2 * math.pi * k / 6; bx_, by_ = x + rr * 0.5 * math.cos(a_), y + rr * 0.5 * math.sin(a_); box('%s-bras%d-%d' % (name, e, k), min(x, x + rr * math.cos(a_)) - 0.012, max(x, x + rr * math.cos(a_)) + 0.012, min(y, y + rr * math.sin(a_)) - 0.012, max(y, y + rr * math.sin(a_)) + 0.012, ze + 0.02, ze + 0.045, 't-or', grp, False)
        nb = int(8 + 4 * (1 - e))
        for k in range(nb):
            a = 2 * math.pi * k / nb; bx, by = x + rr * math.cos(a), y + rr * math.sin(a)
            tour('%s-bob%d-%d' % (name, e, k), bx, by, ze + 0.03, [(0.035, 0), (0.03, 0.04), (0.012, 0.05), (0.012, 0.16), (0.0, 0.17)], 't-lin2', grp, 8)
            rond('%s-cri%d-%d' % (name, e, k), bx, by, ze - 0.16, 0, 0.03, 't-marbre-plein', grp, True, 8)
    if lum:
        L = bpy.data.lights.new(name + '-lum', 'POINT'); L.energy = lum; L.shadow_soft_size = r * 0.8; L.color = (1.0, 0.86, 0.66); lo = bpy.data.objects.new(L.name, L); lo.location = (x, y, z - pas * etages + 0.15); S.collection.objects.link(lo)

def lumiere(name, x, y, z, e, taille=2.0, coul=(1.0, 0.9, 0.78), kind='AREA'):
    L = bpy.data.lights.new(name, kind); L.energy = e; L.color = coul
    if kind == 'AREA': L.size = taille
    else: L.shadow_soft_size = taille
    lo = bpy.data.objects.new(name, L); lo.location = (x, y, z); S.collection.objects.link(lo); return lo

def escalier(name, x0, x1, ypied, n, rise, run, z0, grp, mat='t-marbre', rampe_cote=None):
    """Volée droite qui monte vers le sud (y décroissant) depuis ypied ; marches à nez arrondi, limons, balustrade rampante côté vide."""
    for i in range(n):
        ya, yb = ypied - (i + 1) * run, ypied - i * run; zt = z0 + (i + 1) * rise
        box('%s-m%02d' % (name, i), x0, x1, ya, yb, max(z0, zt - 0.22), zt, mat, grp, False)
        box('%s-nez%02d' % (name, i), x0, x1, yb - 0.03, yb + 0.025, zt - 0.04, zt, mat, grp, False, 0.015)
    L = n * run; H = n * rise
    BOXES.append({'n': name, 'x0': x0, 'x1': x1, 'y0': ypied - L, 'y1': ypied, 'z0': z0, 'z1': z0 + H, 'rampe': [n, rise, run], 'pied': 'n'})
    if rampe_cote is not None:
        xr = x1 + 0.07 if rampe_cote == 'e' else x0 - 0.07
        balustrade(name + '-rampe', xr, ypied, xr, ypied - L, z0 + rise * 0.6, grp, 1.0, 't-marbre-plein', 0.19, False, H)
        prisme(name + '-limon', [(ypied, z0), (ypied - L, z0 + H - 0.2), (ypied - L, z0 + H + 0.1), (ypied, z0 + 0.3)], 'y', xr - 0.09, xr + 0.09, 't-marbre-plein', grp)
    return L, H

def tapis(name, x0, x1, y0, y1, z, grp, fond='t-velours', bord='t-soie'):
    box(name, x0, x1, y0, y1, z, z + 0.012, bord, grp, False); box(name + '-c', x0 + 0.25, x1 - 0.25, y0 + 0.25, y1 - 0.25, z + 0.012, z + 0.016, fond, grp, False)
    box(name + '-m', (x0 + x1) / 2 - min(0.9, (x1 - x0) / 4), (x0 + x1) / 2 + min(0.9, (x1 - x0) / 4), (y0 + y1) / 2 - min(0.6, (y1 - y0) / 4), (y0 + y1) / 2 + min(0.6, (y1 - y0) / 4), z + 0.016, z + 0.019, bord, grp, False)

def tableau(name, axe, c, u0, u1, z0, z1, grp, sens=1, cadre='t-or', toile='t-damas-v'):
    """Tableau encadré accroché au mur (axe du mur, position c du nu du mur, sens = côté de la pièce)."""
    e = 0.05 * sens
    if axe == 'y':
        box(name, min(c, c + e), max(c, c + e), u0, u1, z0, z1, cadre, grp, False, 0.01); box(name + '-t', min(c, c + e * 1.2), max(c, c + e * 1.2), u0 + 0.08, u1 - 0.08, z0 + 0.08, z1 - 0.08, toile, grp, False)
    else:
        box(name, u0, u1, min(c, c + e), max(c, c + e), z0, z1, cadre, grp, False, 0.01); box(name + '-t', u0 + 0.08, u1 - 0.08, min(c, c + e * 1.2), max(c, c + e * 1.2), z0 + 0.08, z1 - 0.08, toile, grp, False)
EAUX = []; ACTIONS = {}; SOLS1 = []; VITRES_P = []
def action(i, x, y, f, regard, **k):
    """Point d'une activité d'Aiko (repère Blender) : regard = direction (dx, dy) où elle se tourne. Converti au repère de la page."""
    dx, dy = regard; ACTIONS[i] = dict(x=round(x, 3), z=round(-y, 3), f=f, yaw=round(math.atan2(dx, -dy), 4), **k)
