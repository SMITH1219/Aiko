# Villa d'Aiko — modèle ORIGINAL (aucun fichier tiers) : architecture construite par code dans Blender, éclairage cuit (Cycles) dans des textures.
# Usage : python3 build_villa.py <taille_texture> <echantillons> <dossier_sortie>
# Repère Blender : x = est, y = nord, z = haut (mètres). Le salon est centré sur l'origine ; la façade vitrée et la piscine sont au sud (y < 0).
import bpy, bmesh, sys, os, json, math
import numpy as np
RES = int(sys.argv[1]) if len(sys.argv) > 1 else 512
SPP = int(sys.argv[2]) if len(sys.argv) > 2 else 8
OUT = sys.argv[3] if len(sys.argv) > 3 else '/tmp/villa_out'
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene

# ---------- matières procédurales (coordonnées « objet » = mètres : un carreau fait la même taille partout) ----------
def mat_base(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord'); return m, nt, b, tc
def m_plain(name, col, rough=0.8, noise=0.0):
    m, nt, b, tc = mat_base(name); b.inputs['Roughness'].default_value = rough
    if noise:
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 3.0; n.inputs['Detail'].default_value = 6
        mx = nt.nodes.new('ShaderNodeMixRGB'); mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = noise; mx.inputs[1].default_value = (*col, 1)
        nt.links.new(tc.outputs['Object'], n.inputs['Vector']); nt.links.new(n.outputs['Fac'], mx.inputs[2]); nt.links.new(mx.outputs[0], b.inputs['Base Color'])
    else: b.inputs['Base Color'].default_value = (*col, 1)
    return m
def m_brick(name, c1, c2, mortar, w, h, msize=0.004, rough=0.6, rot=0.0):
    m, nt, b, tc = mat_base(name); b.inputs['Roughness'].default_value = rough
    br = nt.nodes.new('ShaderNodeTexBrick'); br.inputs['Color1'].default_value = (*c1, 1); br.inputs['Color2'].default_value = (*c2, 1); br.inputs['Mortar'].default_value = (*mortar, 1)
    br.inputs['Scale'].default_value = 1.0; br.inputs['Mortar Size'].default_value = msize; br.inputs['Brick Width'].default_value = w; br.inputs['Row Height'].default_value = h; br.offset = 0.5
    mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value = (0, 0, rot)
    nt.links.new(tc.outputs['Object'], mp.inputs['Vector']); nt.links.new(mp.outputs[0], br.inputs['Vector']); nt.links.new(br.outputs['Color'], b.inputs['Base Color'])
    return m
M = {
    'mur': m_plain('mur', (0.86, 0.84, 0.80), 0.9, 0.06),
    'plafond': m_plain('plafond', (0.9, 0.9, 0.88), 0.95),
    'beton': m_plain('beton', (0.55, 0.55, 0.54), 0.85, 0.15),
    'parquet': m_brick('parquet', (0.40, 0.29, 0.19), (0.48, 0.36, 0.24), (0.18, 0.13, 0.09), 1.4, 0.14, 0.003, 0.45),
    'dalle': m_brick('dalle', (0.70, 0.68, 0.64), (0.76, 0.74, 0.70), (0.45, 0.44, 0.42), 0.9, 0.9, 0.006, 0.7),
    'bassin': m_brick('bassin', (0.10, 0.52, 0.62), (0.14, 0.60, 0.70), (0.75, 0.85, 0.88), 0.12, 0.12, 0.006, 0.3),
    'bois': m_plain('bois', (0.30, 0.18, 0.10), 0.5, 0.25),
    'noir': m_plain('noir', (0.05, 0.05, 0.055), 0.5),
    'pierre': m_plain('pierre', (0.80, 0.80, 0.78), 0.35, 0.08),
    'haie': m_plain('haie', (0.05, 0.16, 0.05), 0.95, 0.5),
    'herbe': m_plain('herbe', (0.10, 0.30, 0.06), 0.95, 0.6),
    'lin': m_plain('lin', (0.88, 0.86, 0.82), 0.95, 0.05),
    'gris': m_plain('gris', (0.32, 0.34, 0.36), 0.9, 0.08),
    'terra': m_plain('terra', (0.62, 0.30, 0.20), 0.9, 0.05),
    'bleu': m_plain('bleu', (0.20, 0.32, 0.42), 0.9, 0.05),
    'tapis': m_plain('tapis', (0.72, 0.66, 0.56), 1.0, 0.12),
    'yoga': m_plain('yoga', (0.42, 0.24, 0.50), 0.8),
    'metal': m_plain('metal', (0.55, 0.56, 0.58), 0.35),
    'chene': m_plain('chene', (0.58, 0.42, 0.26), 0.5, 0.18),
    'sport': m_plain('sport', (0.12, 0.12, 0.13), 0.9, 0.1),
}
# Matières « vraies » : deux échelles de bruit mêlées (grain fin + grandes taches), comme une surface usée ; briques et planches posées sur les murs verticaux
def m_grain(name, c1, c2, fin=60.0, large=1.2, rough=0.85, c3=None):
    m, nt, b, tc = mat_base(name); b.inputs['Roughness'].default_value = rough
    n1 = nt.nodes.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = fin; n1.inputs['Detail'].default_value = 8
    n2 = nt.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = large; n2.inputs['Detail'].default_value = 4
    r1 = nt.nodes.new('ShaderNodeValToRGB'); r1.color_ramp.elements[0].position = 0.35; r1.color_ramp.elements[1].position = 0.65
    mx = nt.nodes.new('ShaderNodeMixRGB'); mx.inputs[1].default_value = (*c1, 1); mx.inputs[2].default_value = (*c2, 1)
    m2 = nt.nodes.new('ShaderNodeMixRGB'); m2.blend_type = 'MULTIPLY'; m2.inputs[0].default_value = 0.55
    r2 = nt.nodes.new('ShaderNodeValToRGB'); r2.color_ramp.elements[0].position = 0.3; r2.color_ramp.elements[0].color = (*(c3 or (0.62, 0.62, 0.62)), 1); r2.color_ramp.elements[1].position = 0.7; r2.color_ramp.elements[1].color = (1, 1, 1, 1)
    for n in (n1, n2): nt.links.new(tc.outputs['Object'], n.inputs['Vector'])
    nt.links.new(n1.outputs['Fac'], r1.inputs['Fac']); nt.links.new(r1.outputs['Color'], mx.inputs[0]); nt.links.new(n2.outputs['Fac'], r2.inputs['Fac'])
    nt.links.new(mx.outputs[0], m2.inputs[1]); nt.links.new(r2.outputs['Color'], m2.inputs[2]); nt.links.new(m2.outputs[0], b.inputs['Base Color'])
    return m
def m_mural(name, c1, c2, mortar, w, h, axe, msize=0.012, rough=0.8):   # briques / planches sur un mur vertical : axe 'y' = mur face à la rue, 'x' = mur de côté
    m = m_brick(name, c1, c2, mortar, w, h, msize, rough); nt = m.node_tree; mp = [n for n in nt.nodes if n.type == 'MAPPING'][0]
    mp.inputs['Rotation'].default_value = (math.radians(90), 0, 0) if axe == 'y' else (math.radians(90), 0, math.radians(90))
    br = [n for n in nt.nodes if n.type == 'TEX_BRICK'][0]; br.inputs['Bias'].default_value = 0.0; br.offset_frequency = 2
    return m
BOXES = []   # tout ce qui est solide, pour la navigation et les collisions côté page
def box(name, x0, x1, y0, y1, z0, z1, mat, grp, solide=True, bev=0.0):
    me = bpy.data.meshes.new(name); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co.x = x0 + (v.co.x + 0.5) * (x1 - x0); v.co.y = y0 + (v.co.y + 0.5) * (y1 - y0); v.co.z = z0 + (v.co.z + 0.5) * (z1 - z0)
    if bev: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=min(bev, 0.45 * min(x1 - x0, y1 - y0, z1 - z0)), segments=3, affect='EDGES', profile=0.5)
    bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); S.collection.objects.link(o); me.materials.append(M[mat]); o['grp'] = grp
    if bev:
        for p in me.polygons: p.use_smooth = True
    if solide: BOXES.append({'n': name, 'x0': x0, 'x1': x1, 'y0': y0, 'y1': y1, 'z0': z0, 'z1': z1})
    return o
def rond(name, x, y, z0, z1, r, mat, grp, sphere=False, seg=20):
    me = bpy.data.meshes.new(name); bm = bmesh.new()
    if sphere: bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=r); zc = z0 + r
    else: bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=z1 - z0); zc = (z0 + z1) / 2
    for v in bm.verts: v.co.x += x; v.co.y += y; v.co.z += zc
    for f in bm.faces: f.smooth = sphere or len(f.verts) == 4
    bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); S.collection.objects.link(o); me.materials.append(M[mat]); o['grp'] = grp; return o
MEUBLES = []   # vrais modèles 3D ajoutés par la page (hors cuisson) ; ici, une simple boîte d'ombre à leur place pour que le sol garde leur ombre
def meuble(idm, f, x, y, z, ry, w, d, h, **k):
    MEUBLES.append(dict(id=idm, f=f, x=x, y=z, z=-y, ry=ry, **k)); BOXES.append({'n': idm, 'x0': x - w / 2, 'x1': x + w / 2, 'y0': y - d / 2, 'y1': y + d / 2, 'z0': z, 'z1': z + h, 'meuble': True})
    box('ombre-' + idm, x - w / 2, x + w / 2, y - d / 2, y + d / 2, z + 0.12, z + h * 0.8, 'mur', 'ombre', False)
HX, HY = 7.0, 4.5; T = 0.2; H0 = 3.0; Z1 = 3.2; H1 = 6.0
# ---------- rez-de-chaussée ----------
box('sol-rdc', -HX, HX, -HY, HY, -0.2, 0.0, 'parquet', 'g0')
box('mur-nord-a', -HX, 4.5, HY - T, HY, 0, H0, 'mur', 'g0'); box('mur-nord-b', 5.5, HX, HY - T, HY, 0, H0, 'mur', 'g0'); box('mur-nord-linteau', 4.5, 5.5, HY - T, HY, 2.2, H0, 'mur', 'g0')   # porte d'entrée 1 m
box('mur-ouest', -HX, -HX + T, -HY, HY - T, 0, H0, 'mur', 'g0'); box('mur-est-a', HX - T, HX, -HY, 2.6, 0, H0, 'mur', 'g0'); box('mur-est-b', HX - T, HX, 3.6, HY - T, 0, H0, 'mur', 'g0'); box('mur-est-linteau', HX - T, HX, 2.6, 3.6, 2.2, H0, 'mur', 'g0', False)   # porte vers l'annexe (1,0 × 2,2 m)
for i, x in enumerate([-HX + T, -3.5, 0.0, 3.5, HX - T]):                                       # poteaux de la façade vitrée (les vitres sont ajoutées dans la page)
    box('poteau-%d' % i, x - 0.08, x + 0.08, -HY, -HY + 0.16, 0, H0, 'noir', 'g0')
box('cuisine-plan', -6.6, -1.0, 3.7, 4.3, 0, 0.9, 'bois', 'g0'); box('cuisine-plateau', -6.62, -0.98, 3.66, 4.3, 0.9, 0.94, 'pierre', 'g0', False)
box('cuisine-haut', -6.6, -1.0, 3.95, 4.3, 1.5, 2.2, 'bois', 'g0', False)
box('ilot', -5.0, -2.6, 1.6, 2.5, 0, 0.9, 'bois', 'g0'); box('ilot-plateau', -5.05, -2.55, 1.55, 2.55, 0.9, 0.94, 'pierre', 'g0', False)
box('frigo', -0.95, -0.25, 3.6, 4.3, 0, 2.0, 'noir', 'g0')
box('meuble-tv', -6.75, -6.35, -3.2, -0.4, 0, 0.45, 'bois', 'g0'); box('tv', -6.78, -6.73, -2.7, -0.9, 0.75, 1.75, 'noir', 'g0', False)
NS = 18; RISE = Z1 / NS; RUN = 0.28                                                             # escalier droit le long du mur est : 18 marches de 17,8 cm
for i in range(NS): box('marche-%02d' % i, 5.6, HX - T, -3.04 + i * RUN, -3.04 + (i + 1) * RUN, max(0, (i + 1) * RISE - 0.06) if i else 0, (i + 1) * RISE, 'bois', 'g0', False)
BOXES.append({'n': 'escalier', 'x0': 5.6, 'x1': HX - T, 'y0': -3.04, 'y1': -3.04 + NS * RUN, 'z0': 0, 'z1': Z1, 'rampe': [NS, RISE, RUN]})
box('escalier-limon', 5.54, 5.6, -3.04, -3.04 + NS * RUN, 0, 0.0001, 'noir', 'g0', False)
# ---------- dalle de l'étage (trémie d'escalier x 5,6..6,8 ; y -3,5..2,0) ----------
box('dalle-a', -HX, 5.6, -HY, HY, H0, Z1, 'plafond', 'g1'); box('dalle-b', 5.6, HX - T, 2.0, HY, H0, Z1, 'plafond', 'g1'); box('dalle-c', 5.6, HX - T, -HY, -3.5, H0, Z1, 'plafond', 'g1'); box('dalle-d', HX - T, HX, -HY, HY, H0, Z1, 'plafond', 'g1')
box('parquet-etage-a', -HX + T, 5.6, -HY + T, HY - T, Z1, Z1 + 0.015, 'parquet', 'g1', False); box('parquet-etage-b', 5.6, HX - T, 2.0, HY - T, Z1, Z1 + 0.015, 'parquet', 'g1', False)
box('balcon', -HX, HX, -HY - 1.6, -HY, H0, Z1, 'dalle', 'g1')
# ---------- étage : chambre (ouest), salle de sport (est), palier ----------
box('e-mur-nord', -HX, HX, HY - T, HY, Z1, H1, 'mur', 'g1'); box('e-mur-ouest', -HX, -HX + T, -HY, HY - T, Z1, H1, 'mur', 'g1'); box('e-mur-est', HX - T, HX, -HY, HY - T, Z1, H1, 'mur', 'g1')
box('e-cloison-a', -0.07, 0.07, 0.6, HY - T, Z1, H1, 'mur', 'g1'); box('e-cloison-b', -0.07, 0.07, -HY + 0.16, -0.4, Z1, H1, 'mur', 'g1'); box('e-cloison-linteau', -0.07, 0.07, -0.4, 0.6, Z1 + 2.2, H1, 'mur', 'g1', False)
for i, x in enumerate([-HX + T, -3.5, 0.0, 3.5, HX - T]): box('e-poteau-%d' % i, x - 0.08, x + 0.08, -HY, -HY + 0.16, Z1, H1, 'noir', 'g1')
box('garde-corps-tremie', 5.5, 5.56, -3.5, 2.0, Z1, Z1 + 1.0, 'noir', 'g1'); box('garde-corps-tremie-s', 5.5, HX - T, -3.56, -3.5, Z1, Z1 + 1.0, 'noir', 'g1')
box('tapis-sport', 0.6, 5.0, -3.6, 3.6, Z1 + 0.015, Z1 + 0.03, 'sport', 'g1', False)
box('toit', -HX - 0.6, HX + 0.6, -HY - 1.8, HY + 0.6, H1, H1 + 0.25, 'beton', 'g1')
# ---------- extérieur : terrasse, piscine, haies ----------
PX0, PX1, PY0, PY1, PD = -4.0, 4.0, -10.5, -6.5, 1.5
box('terrasse-n', -9, 7, PY1, -HY, -0.2, 0, 'dalle', 'ext'); box('terrasse-s', -9, 7, -12, PY0, -0.2, 0, 'dalle', 'ext'); box('terrasse-o', -9, PX0, PY0, PY1, -0.2, 0, 'dalle', 'ext'); box('terrasse-e', PX1, 7, PY0, PY1, -0.2, 0, 'dalle', 'ext')
box('bassin-fond', PX0 - 0.2, PX1 + 0.2, PY0 - 0.2, PY1 + 0.2, -PD - 0.2, -PD, 'bassin', 'ext', False)
box('bassin-n', PX0 - 0.2, PX1 + 0.2, PY1, PY1 + 0.2, -PD, -0.2, 'bassin', 'ext', False); box('bassin-s', PX0 - 0.2, PX1 + 0.2, PY0 - 0.2, PY0, -PD, -0.2, 'bassin', 'ext', False)
box('bassin-o', PX0 - 0.2, PX0, PY0, PY1, -PD, -0.2, 'bassin', 'ext', False); box('bassin-e', PX1, PX1 + 0.2, PY0, PY1, -PD, -0.2, 'bassin', 'ext', False)
BOXES.append({'n': 'piscine', 'x0': PX0, 'x1': PX1, 'y0': PY0, 'y1': PY1, 'z0': -PD, 'z1': -0.12, 'eau': True})
box('allee', 4.4, 5.6, HY, 14, -0.2, -0.02, 'dalle', 'ext', False)
G = 18.0
box('pelouse', -G, G, -G, G, -0.3, -0.06, 'herbe', 'pel', False)
box('haie-n-o', -G, -2.0, G - 0.8, G, -0.05, 2.2, 'haie', 'ext'); box('haie-n-e', 2.0, G, G - 0.8, G, -0.05, 2.2, 'haie', 'ext')   # portail de 4 m sur la rue
for n, a in (('haie-s', (-G, G, -G, -G + 0.8)), ('haie-o', (-G, -G + 0.8, -G, G)), ('haie-e', (G - 0.8, G, -G, G))): box(n, *a, -0.05, 2.2, 'haie', 'ext')



# ---------- ANNEXE BIEN-ÊTRE (résidence V4, gros œuvre) : de plain-pied, attenante au mur est. x 7 → 16, y -16 → 9. ----------
# Du nord au sud : local technique, studio de musique, patio à ciel ouvert, fitness, vestiaire / sauna / hammam, piscine intérieure. Galerie de liaison côté ouest.
AX0, AX1, AY0, AY1, AH, GX = 7.0, 16.0, -16.0, 9.0, 3.2, 8.6          # GX : cloison entre la galerie (x 7,2 → 8,6) et les pièces
def mur(n, axe, c0, c1, a0, a1, ouv=(), z0=0.0, z1=None, mat='mur', grp='ann'):
    """Mur le long de l'axe 'x' ou 'y', d'épaisseur c0→c1 sur l'autre axe, avec ouvertures (b0, b1, bas, haut)."""
    z1 = AH if z1 is None else z1; cur = a0; k = 0
    def b(nm, u0, u1, w0, w1, sol=True):
        if u1 - u0 < 0.01 or w1 - w0 < 0.01: return
        if axe == 'y': box(nm, c0, c1, u0, u1, w0, w1, mat, grp, sol)
        else: box(nm, u0, u1, c0, c1, w0, w1, mat, grp, sol)
    for (b0, b1, zb, zh) in sorted(ouv):
        b('%s-%d' % (n, k), cur, b0, z0, z1); b('%s-%d-lin' % (n, k), b0, b1, zh, z1, False); b('%s-%d-all' % (n, k), b0, b1, z0, zb); cur = b1; k += 1
    b('%s-%d' % (n, k), cur, a1, z0, z1)
PORTE = lambda u: (u, u + 1.0, 0.0, 2.2)
BX0, BX1, BY0, BY1, BD = 9.0, 15.0, -14.5, -11.5, 1.4                 # bassin intérieur 6 × 3 m, profondeur 1,4 m
# dalle (trouée par le bassin) et patio
box('a-sol-n', AX0, AX1, BY1, AY1, -0.2, 0.0, 'dalle', 'ann'); box('a-sol-s', AX0, AX1, AY0, BY0, -0.2, 0.0, 'dalle', 'ann'); box('a-sol-o', AX0, BX0, BY0, BY1, -0.2, 0.0, 'dalle', 'ann'); box('a-sol-e', BX1, AX1, BY0, BY1, -0.2, 0.0, 'dalle', 'ann')
box('a-bassin-fond', BX0 - 0.2, BX1 + 0.2, BY0 - 0.2, BY1 + 0.2, -BD - 0.2, -BD, 'bassin', 'ann', False)
box('a-bassin-n', BX0 - 0.2, BX1 + 0.2, BY1, BY1 + 0.2, -BD, -0.2, 'bassin', 'ann', False); box('a-bassin-s', BX0 - 0.2, BX1 + 0.2, BY0 - 0.2, BY0, -BD, -0.2, 'bassin', 'ann', False)
box('a-bassin-o', BX0 - 0.2, BX0, BY0, BY1, -BD, -0.2, 'bassin', 'ann', False); box('a-bassin-e', BX1, BX1 + 0.2, BY0, BY1, -BD, -0.2, 'bassin', 'ann', False)
BOXES.append({'n': 'piscine-int', 'x0': BX0, 'x1': BX1, 'y0': BY0, 'y1': BY1, 'z0': -BD, 'z1': -0.12, 'eau': True})
box('a-patio-gravier', GX + 0.1, AX1 - T, -0.9, 1.5, 0.0, 0.02, 'pierre', 'ann', False)
# murs extérieurs (le mur ouest est celui de la maison entre y -4,5 et 4,5)
mur('a-mur-o-s', 'y', AX0, AX0 + T, AY0, -HY, ouv=[(-15.0, -12.0, 0.0, 2.6), (-8.5, -7.5, 0.0, 2.2)])            # baie de la piscine + porte vers la terrasse
mur('a-mur-o-n', 'y', AX0, AX0 + T, HY, AY1, ouv=[(5.5, 8.0, 0.9, 2.4)])
mur('a-mur-e', 'y', AX1 - T, AX1, AY0, AY1, ouv=[(-15.0, -11.0, 0.9, 2.6), (-5.0, -2.0, 1.6, 2.6), (-0.6, 1.2, 0.0, 2.6)])   # piscine (allège 0,9), fitness (fenêtre haute), patio ouvert sur le jardin est
mur('a-mur-s', 'x', AY0, AY0 + T, AX0, AX1, ouv=[(9.0, 15.0, 1.6, 2.6)])                                             # bandeau haut : lumière sans vue directe
mur('a-mur-n', 'x', AY1 - T, AY1, AX0, AX1, ouv=[(12.0, 13.0, 0.0, 2.2)])                                            # porte de service du local technique
# cloison galerie / pièces (la galerie s'arrête à la piscine, y -8,5)
mur('a-galerie', 'y', GX, GX + 0.1, -8.5, AY1 - T, ouv=[PORTE(-7.7), PORTE(-4.0), (-0.6, 1.2, 0.0, 2.6), PORTE(3.5), PORTE(7.2)])
# cloisons est-ouest
mur('a-cl-tech', 'x', 6.4, 6.5, GX + 0.1, AX1 - T)
mur('a-cl-studio', 'x', 1.5, 1.6, GX + 0.1, AX1 - T, ouv=[(10.5, 14.5, 0.9, 2.4)])                                   # le studio regarde le patio
mur('a-cl-patio', 'x', -1.0, -0.9, GX + 0.1, AX1 - T, ouv=[(10.5, 14.5, 0.9, 2.4)])                                  # le fitness aussi
mur('a-cl-fitness', 'x', -6.0, -5.9, GX + 0.1, AX1 - T)
mur('a-cl-piscine', 'x', -8.5, -8.4, AX0 + T, AX1 - T, ouv=[(7.3, 8.5, 0.0, 2.2), (9.5, 10.5, 0.0, 2.2), (12.5, 13.3, 0.0, 2.0), (14.6, 15.4, 0.0, 2.0)])   # galerie, vestiaire, sauna, hammam
mur('a-cl-sauna-o', 'y', 12.0, 12.1, -8.4, -6.0); mur('a-cl-hammam-o', 'y', 14.0, 14.1, -8.4, -6.0)
# toit plat (le patio reste à ciel ouvert)
box('a-toit-n', AX0, AX1 + 0.5, 1.5, AY1 + 0.5, AH, AH + 0.25, 'beton', 'ann', False); box('a-toit-s', AX0, AX1 + 0.5, AY0 - 0.5, -0.9, AH, AH + 0.25, 'beton', 'ann', False); box('a-toit-g', AX0, GX + 0.1, -0.9, 1.5, AH, AH + 0.25, 'beton', 'ann', False)

# ---------- QUARTIER TÉMOIN : la rue devant la villa et trois lieux où Aiko peut aller (restaurant, bar, magasin) ----------
# Repère : la rue longe le nord de la parcelle. Trottoir sud y 18 → 20,5 ; chaussée 20,5 → 27,5 (deux voies) ; trottoir nord 27,5 → 30 ; commerces y 30 → 40.
RX0, RX1 = -32.0, 32.0
M.update({
    'asphalte': m_grain('asphalte', (0.030, 0.030, 0.034), (0.070, 0.070, 0.074), 90.0, 0.5, 0.92, (0.72, 0.72, 0.72)),
    'trottoir': m_brick('trottoir', (0.40, 0.39, 0.37), (0.47, 0.46, 0.44), (0.24, 0.23, 0.22), 0.6, 0.6, 0.008, 0.85),
    'marque': m_grain('marque', (0.80, 0.80, 0.76), (0.90, 0.90, 0.86), 40.0, 0.8, 0.6, (0.8, 0.8, 0.8)),
    'facade-a': m_mural('facade-a', (0.42, 0.17, 0.11), (0.55, 0.26, 0.16), (0.72, 0.69, 0.63), 0.44, 0.075, 'y'),
    'facade-a-x': m_mural('facade-a-x', (0.42, 0.17, 0.11), (0.55, 0.26, 0.16), (0.72, 0.69, 0.63), 0.44, 0.075, 'x'),
    'facade-b': m_mural('facade-b', (0.075, 0.08, 0.09), (0.11, 0.115, 0.13), (0.03, 0.03, 0.035), 3.0, 0.16, 'y', 0.006, 0.6),
    'facade-b-x': m_mural('facade-b-x', (0.075, 0.08, 0.09), (0.11, 0.115, 0.13), (0.03, 0.03, 0.035), 3.0, 0.16, 'x', 0.006, 0.6),
    'facade-c': m_grain('facade-c', (0.84, 0.83, 0.80), (0.90, 0.89, 0.86), 30.0, 0.7, 0.9, (0.86, 0.86, 0.86)),
    'facade-c-x': m_grain('facade-c-x', (0.84, 0.83, 0.80), (0.90, 0.89, 0.86), 30.0, 0.7, 0.9, (0.86, 0.86, 0.86)),
    'auvent-r': m_plain('auvent-r', (0.55, 0.10, 0.10), 0.8, 0.1), 'auvent-b': m_plain('auvent-b', (0.10, 0.16, 0.32), 0.8, 0.1), 'auvent-v': m_plain('auvent-v', (0.10, 0.36, 0.20), 0.8, 0.1),
    'tronc': m_grain('tronc', (0.13, 0.085, 0.05), (0.24, 0.16, 0.10), 25.0, 3.0, 0.9),
    'feuille': m_grain('feuille', (0.045, 0.20, 0.045), (0.16, 0.40, 0.09), 7.0, 1.6, 0.9, (0.5, 0.5, 0.5)),
    'lampadaire': m_plain('lampadaire', (0.08, 0.08, 0.09), 0.5),
    'enseigne': m_plain('enseigne', (0.93, 0.90, 0.82), 0.6, 0.04), 'cadre': m_plain('cadre', (0.06, 0.06, 0.065), 0.4),
    'terre': m_grain('terre', (0.10, 0.07, 0.045), (0.17, 0.12, 0.08), 40.0, 2.0, 0.95),
    'carro-r': m_plain('carro-r', (0.50, 0.04, 0.04), 0.25), 'carro-g': m_plain('carro-g', (0.62, 0.63, 0.65), 0.25), 'pneu': m_plain('pneu', (0.02, 0.02, 0.02), 0.9), 'vitre-auto': m_plain('vitre-auto', (0.03, 0.05, 0.07), 0.08),
})
M['herbe'] = m_grain('herbe', (0.06, 0.24, 0.04), (0.16, 0.40, 0.08), 45.0, 0.35, 0.95, (0.55, 0.55, 0.55))
M['haie'] = m_grain('haie', (0.03, 0.13, 0.03), (0.09, 0.26, 0.06), 28.0, 1.2, 0.95, (0.5, 0.5, 0.5))
Q_VITRES = []
box('q-trottoir-s', RX0, RX1, 18.0, 20.5, -0.2, 0.0, 'trottoir', 'rue', False)
box('q-chaussee', RX0, RX1, 20.5, 27.5, -0.2, -0.004, 'asphalte', 'rue', False)
box('q-trottoir-n', RX0, RX1, 27.5, 30.0, -0.2, 0.0, 'trottoir', 'rue', False)
box('q-parvis', RX0, RX1, 30.0, 42.0, -0.2, 0.0, 'trottoir', 'rue', False)
x = RX0 + 1.0
while x < RX1 - 2.5: box('q-ligne-%d' % int(x * 10), x, x + 2.5, 23.92, 24.08, -0.004, 0.003, 'marque', 'rue', False); x += 6.0
for i in range(5): box('q-passage-%d' % i, -1.6 + i * 0.8 - 0.25, -1.6 + i * 0.8 + 0.25, 20.9, 27.1, -0.004, 0.003, 'marque', 'rue', False)   # passage piéton en face du portail
def commerce(n, x0, x1, fac, auv, porte):
    """Local de plain-pied, 10 m de profondeur, 4,2 m de haut ; vitrine et porte de 1,6 m côté rue ; intérieur accessible (comptoir au fond)."""
    y0, y1, h, t = 30.0, 40.0, 4.2, 0.25
    box(n + '-sol', x0, x1, y0, y1, 0.0, 0.02, 'parquet', 'com', False)
    box(n + '-mur-n', x0, x1, y1 - t, y1, 0.0, h, fac, 'com'); box(n + '-mur-o', x0, x0 + t, y0, y1, 0.0, h, fac + '-x', 'com'); box(n + '-mur-e', x1 - t, x1, y0, y1, 0.0, h, fac + '-x', 'com')
    cur = x0; seg = sorted([(porte - 0.8, porte + 0.8, 0.0, 2.4)] + [(a, b, 0.9, 2.8) for (a, b) in ((x0 + 1.0, porte - 1.6), (porte + 1.6, x1 - 1.0)) if b - a > 1.0])
    for k, (a, b, zb, zh) in enumerate(seg):
        if a - cur > 0.01: box('%s-fac-%d' % (n, k), cur, a, y0, y0 + t, 0.0, h, fac, 'com')
        box('%s-lin-%d' % (n, k), a, b, y0, y0 + t, zh, h, fac, 'com', False)
        if zb > 0.2: box('%s-all-%d' % (n, k), a, b, y0, y0 + t, 0.0, zb, fac, 'com')
        if zb > 0.2:                                                                                  # vitrine : vitre (posée par la page), cadre sombre, appui en pierre
            Q_VITRES.append({'x0': a, 'x1': b, 'z0': zb, 'z1': zh, 'y': y0 + t / 2})
            for (c0, c1) in ((a, a + 0.06), (b - 0.06, b), ((a + b) / 2 - 0.03, (a + b) / 2 + 0.03)): box('%s-cad-%d-%d' % (n, k, int(c0 * 100)), c0, c1, y0 - 0.02, y0 + t + 0.02, zb, zh, 'cadre', 'com', False)
            box('%s-app-%d' % (n, k), a - 0.05, b + 0.05, y0 - 0.06, y0 + t + 0.02, zb - 0.06, zb, 'pierre', 'com', False)
        else:                                                                                         # porte : encadrement, seuil, battant ouvert vers l'intérieur
            for (c0, c1) in ((a - 0.07, a), (b, b + 0.07)): box('%s-por-%d-%d' % (n, k, int(c0 * 100)), c0, c1, y0 - 0.03, y0 + t + 0.03, 0.0, zh + 0.07, 'cadre', 'com', False)
            box('%s-por-%d-h' % (n, k), a - 0.07, b + 0.07, y0 - 0.03, y0 + t + 0.03, zh, zh + 0.07, 'cadre', 'com', False); box('%s-seuil-%d' % (n, k), a, b, y0 - 0.1, y0 + t, 0.0, 0.025, 'pierre', 'com', False)
            box('%s-battant-%d' % (n, k), a + 0.0, a + 0.05, y0 + t, y0 + t + 0.78, 0.03, zh - 0.02, 'bois', 'com', False, 0.004)
        cur = b
    box(n + '-fac-fin', cur, x1, y0, y0 + t, 0.0, h, fac, 'com')
    box(n + '-toit', x0 - 0.2, x1 + 0.2, y0 - 0.2, y1 + 0.2, h, h + 0.3, 'beton', 'com', False)
    box(n + '-auvent', x0 + 0.5, x1 - 0.5, y0 - 1.4, y0, 2.95, 3.1, auv, 'com', False)
    box(n + '-enseigne', porte - 2.4, porte + 2.4, y0 - 0.07, y0, 3.35, 3.95, 'enseigne', 'com', False, 0.02); box(n + '-enseigne-b', porte - 2.5, porte + 2.5, y0 - 0.05, y0, 3.28, 4.02, auv, 'com', False)
    box(n + '-plinthe', x0, x1, y0 - 0.03, y0, 0.0, 0.22, 'pierre', 'com', False); box(n + '-corniche', x0 - 0.1, x1 + 0.1, y0 - 0.12, y0 + 0.1, h - 0.18, h, 'pierre', 'com', False)
    for kx in (x0 + 0.6, x1 - 0.6): box('%s-bac-%d' % (n, int(kx * 10)), kx - 0.35, kx + 0.35, y0 - 0.95, y0 - 0.25, 0.0, 0.5, 'beton', 'com', True, 0.03); box('%s-bac-t-%d' % (n, int(kx * 10)), kx - 0.3, kx + 0.3, y0 - 0.9, y0 - 0.3, 0.46, 0.52, 'terre', 'com', False); rond('%s-buis-%d' % (n, int(kx * 10)), kx, y0 - 0.6, 0.45, 0, 0.38, 'haie', 'com', True, 16)
    box(n + '-comptoir', x0 + 1.5, x1 - 1.5, y1 - 2.6, y1 - 1.9, 0.02, 1.0, 'bois', 'com')
    L = bpy.data.lights.new(n + '-lum', 'AREA'); L.energy = 260; L.size = 3.0; L.color = (1.0, 0.9, 0.78); lo = bpy.data.objects.new(L.name, L); lo.location = ((x0 + x1) / 2, 35.0, h - 0.1); S.collection.objects.link(lo)
commerce('q-restaurant', -24.0, -10.0, 'facade-a', 'auvent-r', -17.0)
commerce('q-bar', -7.0, 5.0, 'facade-b', 'auvent-b', -1.0)
commerce('q-magasin', 8.0, 22.0, 'facade-c', 'auvent-v', 15.0)
for i in range(4): box('q-rest-table-%d' % i, -22.5 + i * 3.2, -21.3 + i * 3.2, 32.2, 33.4, 0.02, 0.78, 'bois', 'com')            # tables du restaurant
for i in range(5): box('q-bar-tabouret-%d' % i, -5.2 + i * 2.0, -4.8 + i * 2.0, 36.4, 36.8, 0.02, 0.78, 'noir', 'com')             # tabourets du bar
for i in range(3): box('q-mag-rayon-%d' % i, 10.0 + i * 3.6, 10.8 + i * 3.6, 31.6, 36.0, 0.02, 1.8, 'beton', 'com')                # rayons du magasin
for i, x in enumerate((-28.0, -8.5, 6.5, 26.0)):                                                                                  # arbres et lampadaires sur le trottoir nord
    BOXES.append({'n': 'q-tronc-%d' % i, 'x0': x - 0.14, 'x1': x + 0.14, 'y0': 28.28, 'y1': 28.56, 'z0': 0.0, 'z1': 2.8}); rond('q-tronc-%d' % i, x, 28.42, 0.0, 2.9, 0.14, 'tronc', 'rue', False, 12)
    box('q-pied-%d' % i, x - 0.6, x + 0.6, 27.82, 29.02, 0.0, 0.012, 'terre', 'rue', False)
    for k, (dx, dy, dz, r) in enumerate(((0, 0, 2.5, 1.25), (0.85, 0.2, 2.9, 0.95), (-0.8, -0.3, 2.8, 1.0), (0.2, 0.8, 3.1, 0.9), (-0.3, -0.85, 3.2, 0.85), (0.1, 0.1, 3.9, 0.95), (0.9, -0.6, 3.6, 0.7), (-0.9, 0.6, 3.7, 0.7))):
        rond('q-houppier-%d-%d' % (i, k), x + dx, 28.42 + dy, dz, 0, r, 'feuille', 'rue', True, 14)
for i, x in enumerate((-18.0, 0.0, 18.0)): box('q-lampadaire-%d' % i, x - 0.07, x + 0.07, 19.0, 19.14, 0.0, 4.5, 'lampadaire', 'rue'); box('q-lampe-%d' % i, x - 0.25, x + 0.25, 19.0, 20.2, 4.4, 4.5, 'lampadaire', 'rue', False)
for i, x in enumerate((-13.5, 11.0)):                                                                                              # bancs du trottoir nord (assise à 0,45 m)
    box('q-banc-%d' % i, x - 0.8, x + 0.8, 28.9, 29.35, 0.40, 0.46, 'chene', 'rue', False, 0.01); box('q-banc-dos-%d' % i, x - 0.8, x + 0.8, 29.31, 29.36, 0.46, 0.86, 'chene', 'rue', False, 0.01)
    for kx in (x - 0.7, x + 0.7): box('q-banc-p-%d-%d' % (i, int(kx * 10)), kx - 0.03, kx + 0.03, 28.92, 29.34, 0.0, 0.40, 'noir', 'rue', False)
    BOXES.append({'n': 'q-banc-%d' % i, 'x0': x - 0.8, 'x1': x + 0.8, 'y0': 28.9, 'y1': 29.36, 'z0': 0.0, 'z1': 0.86})
for i, x in enumerate((-9.6, 7.4)): BOXES.append({'n': 'q-poubelle-%d' % i, 'x0': x - 0.2, 'x1': x + 0.2, 'y0': 28.2, 'y1': 28.6, 'z0': 0.0, 'z1': 0.9}); rond('q-poubelle-%d' % i, x, 28.4, 0.0, 0.9, 0.2, 'gris', 'rue', False, 14)
def voiture(n, x, y, car):                                                                                                          # garée le long du trottoir sud, 4,3 × 1,8 × 1,42 m
    def fuseau(o, zlim, cx, k0, k1, ky=1.0):                                                          # resserre le haut d'une boîte (pare-brise et lunette inclinés, flancs rentrants)
        for v in o.data.vertices:
            if v.co.z > zlim: v.co.x = cx + (v.co.x - cx) * (k1 if v.co.x > cx else k0); v.co.y = y + (v.co.y - y) * ky
    o = box(n + '-caisse', x - 2.15, x + 2.15, y - 0.9, y + 0.9, 0.22, 0.80, car, 'rue', False, 0.09); fuseau(o, 0.6, x, 0.97, 0.94, 0.96)
    box(n + '-bas', x - 2.1, x + 2.1, y - 0.88, y + 0.88, 0.16, 0.26, 'noir', 'rue', False, 0.03)
    g = box(n + '-vitres', x - 1.45, x + 1.05, y - 0.82, y + 0.82, 0.78, 1.36, 'vitre-auto', 'rue', False, 0.05); fuseau(g, 1.1, x - 0.2, 0.62, 0.72, 0.86)
    t = box(n + '-toit', x - 0.92, x + 0.58, y - 0.72, y + 0.72, 1.35, 1.42, car, 'rue', False, 0.03)
    for (px, k) in ((x - 0.25, 0.05),): box(n + '-montant', px - k, px + k, y - 0.78, y + 0.78, 0.80, 1.37, car, 'rue', False)
    for (lx, m) in ((x + 2.13, 'enseigne'), (x - 2.13, 'carro-r')):
        for ly in (y - 0.62, y + 0.62): box('%s-feu-%d-%d' % (n, int(lx * 10), int(ly * 10)), lx - 0.03, lx + 0.03, ly - 0.2, ly + 0.2, 0.55, 0.68, m, 'rue', False, 0.01)
    for (wx, wy) in ((x - 1.35, y - 0.84), (x + 1.35, y - 0.84), (x - 1.35, y + 0.84), (x + 1.35, y + 0.84)):
        o = rond('%s-roue-%d-%d' % (n, int(wx * 10), int(wy * 10)), 0, 0, -0.11, 0.11, 0.33, 'pneu', 'rue', False, 20); o.rotation_euler = (math.radians(90), 0, 0); o.location = (wx, wy, 0.33)
        j = rond('%s-jante-%d-%d' % (n, int(wx * 10), int(wy * 10)), 0, 0, -0.118, 0.118, 0.2, 'metal', 'rue', False, 14); j.rotation_euler = (math.radians(90), 0, 0); j.location = (wx, wy, 0.33)
    BOXES.append({'n': n, 'x0': x - 2.15, 'x1': x + 2.15, 'y0': y - 0.9, 'y1': y + 0.9, 'z0': 0.0, 'z1': 1.42})
voiture('q-voiture-0', -12.0, 21.5, 'carro-r'); voiture('q-voiture-1', 12.5, 21.5, 'carro-g')
for n, x0, x1 in (('q-voisin-o', -32.0, -20.5), ('q-voisin-e', 20.5, 32.0)): box(n, x0, x1, -8.0, 6.0, -0.05, 6.4, 'mur', 'rue'); box(n + '-toit', x0 - 0.3, x1 + 0.3, -8.3, 6.3, 6.4, 6.7, 'beton', 'rue', False)   # maisons voisines (extérieur seulement)
box('q-sol-voisins-o', -32.0, -G, -G, G, -0.2, -0.02, 'herbe', 'rue', False); box('q-sol-voisins-e', G, 32.0, -G, G, -0.2, -0.02, 'herbe', 'rue', False)
# ---------- mobilier cuit avec la maison (formes simples aux arêtes adoucies : la lumière cuite fait le reste) ----------
def chaise(n, x, y, z, rot, grp, mat='chene'):
    c, s_ = math.cos(rot), math.sin(rot)
    box(n + '-assise', x - 0.22, x + 0.22, y - 0.22, y + 0.22, z + 0.43, z + 0.47, mat, grp, False, 0.01)
    bx, by = x - 0.2 * s_, y + 0.2 * c
    box(n + '-dossier', bx - (0.22 if abs(c) > 0.5 else 0.02), bx + (0.22 if abs(c) > 0.5 else 0.02), by - (0.02 if abs(c) > 0.5 else 0.22), by + (0.02 if abs(c) > 0.5 else 0.22), z + 0.47, z + 0.9, mat, grp, False, 0.01)
    for dx, dy in ((-0.19, -0.19), (0.19, -0.19), (-0.19, 0.19), (0.19, 0.19)): box(n + '-pied', x + dx - 0.02, x + dx + 0.02, y + dy - 0.02, y + dy + 0.02, z, z + 0.43, 'noir', grp, False)
# salon
box('tapis-salon', -5.9, -1.9, -3.4, -0.2, 0.0, 0.012, 'tapis', 'g0', False)
box('table-basse', -5.3, -4.5, -2.4, -1.2, 0.30, 0.36, 'chene', 'g0', True, 0.012); box('table-basse-socle', -5.2, -4.6, -2.3, -1.3, 0.0, 0.30, 'noir', 'g0', False)
meuble('canape', 'GlamVelvetSofa.glb', -3.2, -1.8, 0.0, 0.0, 1.0, 2.2, 0.8, larg=2.2, face='-x')
meuble('fauteuil', 'SheenChair.glb', -4.9, -3.75, 0.0, 0.0, 0.8, 0.8, 0.9, haut=0.95, face='+y')
meuble('plante', 'DiffuseTransmissionPlant.glb', 2.7, -3.7, 0.0, 0.0, 0.6, 0.6, 1.3, haut=1.4)
# salle à manger + tabourets de l'îlot
box('table-manger', 0.5, 2.9, 1.1, 2.1, 0.72, 0.76, 'chene', 'g0', True, 0.01)
for dx, dy in ((0.6, 1.2), (2.8, 1.2), (0.6, 2.0), (2.8, 2.0)): box('tm-pied', dx - 0.03, dx + 0.03, dy - 0.03, dy + 0.03, 0, 0.72, 'noir', 'g0', False)
for i, cx in enumerate((1.0, 1.7, 2.4)): chaise('chaise-s%d' % i, cx, 0.75, 0, math.pi, 'g0'); chaise('chaise-n%d' % i, cx, 2.45, 0, 0.0, 'g0')
for i, cx in enumerate((-4.5, -3.8, -3.1)): rond('tabouret-%d' % i, cx, 1.25, 0.66, 0.70, 0.17, 'chene', 'g0'); rond('tabouret-pied-%d' % i, cx, 1.25, 0.0, 0.66, 0.02, 'noir', 'g0'); rond('tabouret-base-%d' % i, cx, 1.25, 0.0, 0.015, 0.16, 'noir', 'g0')
# chambre (étage, ouest) : lit, chevets, armoire, tapis
ZB = Z1 + 0.015
box('lit', -6.7, -4.55, -1.0, 0.9, ZB, ZB + 0.28, 'chene', 'g1', True, 0.015); box('lit-tete', -6.78, -6.68, -1.15, 1.05, ZB, ZB + 1.05, 'gris', 'g1', False, 0.03)
box('lit-matelas', -6.66, -4.6, -0.95, 0.85, ZB + 0.28, ZB + 0.5, 'lin', 'g1', False, 0.05); box('lit-couette', -6.0, -4.58, -0.97, 0.87, ZB + 0.47, ZB + 0.56, 'bleu', 'g1', False, 0.04)
box('oreiller-1', -6.6, -6.15, -0.85, -0.15, ZB + 0.5, ZB + 0.62, 'lin', 'g1', False, 0.05); box('oreiller-2', -6.6, -6.15, 0.05, 0.75, ZB + 0.5, ZB + 0.62, 'lin', 'g1', False, 0.05)
box('chevet-1', -6.75, -6.3, -1.6, -1.15, ZB, ZB + 0.45, 'chene', 'g1', True, 0.01); box('chevet-2', -6.75, -6.3, 1.05, 1.5, ZB, ZB + 0.45, 'chene', 'g1', True, 0.01)
rond('lampe-1', -6.52, -1.37, ZB + 0.45, ZB + 0.62, 0.035, 'noir', 'g1'); rond('abat-1', -6.52, -1.37, ZB + 0.62, ZB + 0.8, 0.11, 'lin', 'g1'); rond('lampe-2', -6.52, 1.27, ZB + 0.45, ZB + 0.62, 0.035, 'noir', 'g1'); rond('abat-2', -6.52, 1.27, ZB + 0.62, ZB + 0.8, 0.11, 'lin', 'g1')
box('armoire', -6.6, -2.6, 3.7, 4.28, ZB, ZB + 2.3, 'chene', 'g1', True, 0.008)
for i in range(1, 4): box('armoire-joint-%d' % i, -6.6 + i * 1.0 - 0.004, -6.6 + i * 1.0 + 0.004, 3.695, 3.7, ZB + 0.05, ZB + 2.25, 'noir', 'g1', False)
box('tapis-chambre', -5.0, -2.6, -1.5, 1.4, ZB, ZB + 0.012, 'tapis', 'g1', False)
# salle de sport (étage, est) : tapis de course, banc, râtelier d'haltères, tapis de yoga, ballon
box('course-base', 1.2, 2.0, 1.6, 3.4, ZB, ZB + 0.16, 'noir', 'g1', True, 0.02); box('course-bande', 1.27, 1.93, 1.75, 3.25, ZB + 0.16, ZB + 0.175, 'gris', 'g1', False)
for dx in (1.22, 1.98): box('course-montant', dx - 0.025, dx + 0.025, 3.28, 3.33, ZB + 0.16, ZB + 1.25, 'metal', 'g1', False); box('course-barre', dx - 0.02, dx + 0.02, 2.75, 3.33, ZB + 0.95, ZB + 0.99, 'metal', 'g1', False)
box('course-console', 1.25, 1.95, 3.22, 3.36, ZB + 1.2, ZB + 1.45, 'noir', 'g1', False, 0.02)
box('banc', 3.2, 3.55, 1.4, 2.6, ZB + 0.38, ZB + 0.46, 'noir', 'g1', True, 0.02); box('banc-pied-a', 3.3, 3.45, 1.5, 1.6, ZB, ZB + 0.38, 'metal', 'g1', False); box('banc-pied-b', 3.3, 3.45, 2.4, 2.5, ZB, ZB + 0.38, 'metal', 'g1', False)
box('ratelier', 2.4, 4.8, 3.95, 4.28, ZB, ZB + 0.04, 'metal', 'g1', False); BOXES.append({'n': 'ratelier', 'x0': 2.4, 'x1': 4.8, 'y0': 3.95, 'y1': 4.28, 'z0': ZB, 'z1': ZB + 1.1}); box('ratelier-h1', 2.4, 4.8, 3.95, 4.28, ZB + 0.45, ZB + 0.49, 'metal', 'g1', False); box('ratelier-h2', 2.4, 4.8, 3.95, 4.28, ZB + 0.9, ZB + 0.94, 'metal', 'g1', False)
for dx in (2.42, 4.78): box('ratelier-m', dx - 0.02, dx + 0.02, 3.95, 4.28, ZB, ZB + 0.94, 'metal', 'g1', False)
for et, zz in enumerate((ZB + 0.49, ZB + 0.94)):
    for i in range(6):
        cx = 2.65 + i * 0.38; r = 0.05 + 0.012 * i if et == 0 else 0.045 + 0.008 * i
        for dy in (4.0, 4.2): o = rond('haltere-%d-%d' % (et, i), cx, dy, zz, zz + 2 * r, r, 'noir', 'g1', True, 12)
        box('haltere-barre-%d-%d' % (et, i), cx - 0.012, cx + 0.012, 4.0, 4.2, zz + r - 0.012, zz + r + 0.012, 'metal', 'g1', False)
box('yoga', 3.0, 3.65, -2.9, -1.1, ZB + 0.015, ZB + 0.023, 'yoga', 'g1', False); rond('ballon', 1.5, -2.6, ZB + 0.015, 0, 0.32, 'terra', 'g1', True, 24)
box('miroir-cadre', 6.72, 6.8, -3.0, 1.5, ZB + 0.3, ZB + 2.2, 'noir', 'g1', False)
# terrasse : deux bains de soleil, parasol
for i, yy in enumerate((-8.0, -9.0)):
    box('bain-%d' % i, -7.6, -5.8, yy - 0.33, yy + 0.33, 0.22, 0.30, 'lin', 'ext', True, 0.03); box('bain-dossier-%d' % i, -7.9, -7.55, yy - 0.33, yy + 0.33, 0.25, 0.62, 'lin', 'ext', False, 0.03)
    for dx in (-7.5, -5.9): box('bain-pied', dx - 0.03, dx + 0.03, yy - 0.3, yy + 0.3, 0, 0.22, 'chene', 'ext', False)
rond('parasol-mat', -6.9, -8.5, 0, 2.3, 0.025, 'chene', 'ext'); rond('parasol-toile', -6.9, -8.5, 2.25, 2.33, 1.5, 'lin', 'ext', False, 28); rond('parasol-pied', -6.9, -8.5, 0, 0.06, 0.25, 'gris', 'ext')
VITRES = [{'x0': x0, 'x1': x1, 'z0': z0, 'z1': z1, 'y': -HY + 0.08} for (x0, x1) in ((-HX + T, -3.5), (-3.5, 0.0), (3.5, HX - T)) for (z0, z1) in ((0, H0), (Z1, H1))] + [{'x0': 0.0, 'x1': 3.5, 'z0': Z1, 'z1': H1, 'y': -HY + 0.08}]
VITRES += [{'x0': -HX, 'x1': HX, 'z0': Z1, 'z1': Z1 + 1.05, 'y': -HY - 1.58}]
VITRES += Q_VITRES   # garde-corps vitré du balcon
# ---------- lumière : soleil de fin de matinée venant du sud-ouest (entre par la façade vitrée), ciel, quelques appliques chaudes ----------
sun = bpy.data.lights.new('soleil', 'SUN'); sun.energy = 4.5; sun.color = (1.0, 0.95, 0.86); sun.angle = math.radians(3); so = bpy.data.objects.new('soleil', sun); S.collection.objects.link(so)
so.rotation_euler = (math.radians(52), 0, math.radians(-155))
w = bpy.data.worlds.new('ciel'); S.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (0.78, 0.86, 1.0, 1); bg.inputs[1].default_value = 0.55
for i, (x, y, z) in enumerate([(-3.5, 0, 2.9), (2.0, 0, 2.9), (-3.5, 0, 5.9), (3.0, 0, 5.9)]):
    L = bpy.data.lights.new('plafonnier-%d' % i, 'AREA'); L.energy = 170; L.size = 2.2; L.color = (1.0, 0.93, 0.84); lo = bpy.data.objects.new(L.name, L); lo.location = (x, y, z); S.collection.objects.link(lo)

for i, (x, y, e) in enumerate([(12.2, 7.6, 60), (12.2, 4.0, 150), (12.2, -3.5, 170), (10.3, -7.2, 70), (13.0, -7.2, 35), (15.0, -7.2, 35), (11.5, -10.0, 160), (12.0, -15.0, 160), (7.9, 5.0, 60), (7.9, -4.0, 60)]):   # annexe : technique, studio, fitness, vestiaire, sauna, hammam, piscine ×2, galerie ×2
    L = bpy.data.lights.new('annexe-%d' % i, 'AREA'); L.energy = e; L.size = 1.6; L.color = (1.0, 0.9, 0.78); lo = bpy.data.objects.new(L.name, L); lo.location = (x, y, AH - 0.08); S.collection.objects.link(lo)

# ---------- un objet par groupe, dépliage, cuisson ----------
S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = SPP; S.cycles.max_bounces = 4; S.cycles.diffuse_bounces = 3
try: S.cycles.use_denoising = True
except Exception: pass
S.render.bake.margin = 6; S.render.bake.use_selected_to_active = False
def tonemap(a):   # courbe filmique (approximation ACES de Narkowicz) + gamma sRGB : les zones au soleil ne brûlent pas
    a = a * 0.72; a = (a * (2.51 * a + 0.03)) / (a * (2.43 * a + 0.59) + 0.14); a = np.clip(a, 0, 1)
    return np.where(a <= 0.0031308, a * 12.92, 1.055 * np.power(a, 1 / 2.4) - 0.055)
from PIL import Image
done = []
for grp in ('g0', 'g1', 'ext', 'pel', 'ann', 'rue', 'com'):
    objs = [o for o in S.collection.objects if o.type == 'MESH' and o.get('grp') == grp]
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); J = bpy.context.view_layer.objects.active; J.name = 'villa-' + grp
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.002); bpy.ops.object.mode_set(mode='OBJECT')
    img = bpy.data.images.new('cuit-' + grp, RES, RES, alpha=False, float_buffer=True)
    for sl in J.material_slots:
        nt = sl.material.node_tree; n = nt.nodes.get('CUIT') or nt.nodes.new('ShaderNodeTexImage'); n.name = 'CUIT'; n.image = img; nt.nodes.active = n
    bpy.ops.object.select_all(action='DESELECT'); J.select_set(True); bpy.context.view_layer.objects.active = J
    bpy.ops.object.bake(type='COMBINED')
    px = np.array(img.pixels[:], dtype=np.float32).reshape(RES, RES, 4)[::-1, :, :3]
    Image.fromarray((tonemap(px) * 255 + 0.5).astype(np.uint8)).save(os.path.join(OUT, 'cuit-%s.jpg' % grp), quality=88)
    done.append(J); print('CUIT', grp, len(J.data.polygons), flush=True)
# ---------- export : une matière par groupe = la texture cuite (affichée telle quelle dans la page, sans recalcul de lumière) ----------
for J in done:
    grp = J.name.split('-')[1]; im = bpy.data.images.load(os.path.join(OUT, 'cuit-%s.jpg' % grp))
    m = bpy.data.materials.new('cuit-' + grp); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; t = nt.nodes.new('ShaderNodeTexImage'); t.image = im
    nt.links.new(t.outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = 1.0
    J.data.materials.clear(); J.data.materials.append(m)
bpy.ops.object.select_all(action='DESELECT')
for J in done: J.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'villa.glb'), export_format='GLB', use_selection=True, export_yup=True, export_apply=True, export_image_format='JPEG')
json.dump({'meubles': MEUBLES, 'vitres': VITRES, 'eau': {'x0': PX0, 'x1': PX1, 'y0': PY0, 'y1': PY1, 'z': -0.12}, 'boites': BOXES, 'unite': 'm', 'repere': 'blender (x est, y nord, z haut) ; dans la page : x, y=z, z=-y'}, open(os.path.join(OUT, 'villa-plan.json'), 'w'))
print('FIN', os.path.getsize(os.path.join(OUT, 'villa.glb')), flush=True)
