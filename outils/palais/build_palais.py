# Assemble et exécute la construction du palais d'Aiko (Blender en module Python).
# Usage : python3 build_palais.py apercu <dossier>            → images de contrôle (Cycles), sans cuisson
#         python3 build_palais.py cuire <res> <spp> <dossier>  → cuisson (cartes de lumière + textures cuites de la rue) et export glTF + plan
import sys, os
MODE = sys.argv[1] if len(sys.argv) > 1 else 'apercu'
V = open('/home/claude/villa/build_villa.py', encoding='utf-8').read().split('\n')
def lignes(a, b): return '\n'.join(V[a - 1:b])
tete = '''import bpy, bmesh, sys, os, json, math
import numpy as np
MODE = %r
RES = int(sys.argv[2]) if MODE == 'cuire' and len(sys.argv) > 2 else 512
SPP = int(sys.argv[3]) if MODE == 'cuire' and len(sys.argv) > 3 else 8
OUT = sys.argv[4] if MODE == 'cuire' and len(sys.argv) > 4 else (sys.argv[2] if len(sys.argv) > 2 else '/tmp/palais_apercu')
os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
''' % MODE
mat_box = lignes(13, 92)                                          # matières d'origine, box(), rond(), meuble()
aide = open('/home/claude/palais/palais_aide.py', encoding='utf-8').read()
corps = open('/home/claude/palais/palais_corps.py', encoding='utf-8').read()
# --- annexe bien-être déplacée au sud-est du parc (x 20 → 29, y -56,2 → -31,2), habillée des textures du palais ---
i0 = next(i for i, l in enumerate(V) if l.startswith('# ---------- ANNEXE')) + 1; i1 = next(i for i, l in enumerate(V) if l.startswith('# ---------- QUARTIER'))
annexe = lignes(i0, i1)
annexe = annexe.replace("BOXES.append({'n': 'piscine-int', 'x0': BX0, 'x1': BX1, 'y0': BY0, 'y1': BY1, 'z0': -BD, 'z1': -0.12, 'eau': True})",
                        "BOXES.append({'n': 'piscine-int', 'x0': BX0 + ODX, 'x1': BX1 + ODX, 'y0': BY0 + ODY, 'y1': BY1 + ODY, 'z0': -BD, 'z1': -0.12, 'eau': True}); EAUX.append({'x0': BX0 + ODX, 'x1': BX1 + ODX, 'y0': BY0 + ODY, 'y1': BY1 + ODY, 'z': -0.12})")
annexe = '''ODX, ODY = 13.0, -40.2; HY = 4.5
_box0 = box
_MAP_ANN = {'dalle': 't-dallage', 'bassin': 't-mosaique', 'pierre': 't-gravier', 'mur': 't-ocre', 'beton': 't-enduit'}
def box(name, x0, x1, y0, y1, z0, z1, mat, grp, solide=True, bev=0.0):
    return _box0(name, x0 + ODX, x1 + ODX, y0 + ODY, y1 + ODY, z0, z1, _MAP_ANN.get(mat, mat), grp, solide, bev)
''' + annexe + '''
mur('a-mur-o-m', 'y', AX0, AX0 + T, -HY, HY, ouv=[(2.6, 3.6, 0.0, 2.2)])          # ancien mur de la maison : la porte de l'annexe
box = _box0
for (i_, x_, y_, rg) in (('fitness', 12.2, -3.5, (1, 0)), ('studio', 12.2, 4.0, (1, 0)), ('bassin', 8.0, -10.2, (1, 0))):
    action(i_, x_ + ODX, y_ + ODY, 0, rg, **({'clip': 'etirement'} if i_ == 'fitness' else {}))
for i, (x, y, e) in enumerate([(12.2, 7.6, 60), (12.2, 4.0, 150), (12.2, -3.5, 170), (10.3, -7.2, 70), (13.0, -7.2, 35), (15.0, -7.2, 35), (11.5, -10.0, 160), (12.0, -15.0, 160), (7.9, 5.0, 60), (7.9, -4.0, 60)]):
    lumiere('annexe-%d' % i, x + ODX, y + ODY, AH - 0.08, e, 1.6)
'''
annexe = annexe.replace('T = 0.2', 'T = 0.2')
# l'annexe s'écrivait avec T = 0,2 (épaisseur de ses murs) : on la lui rend le temps de sa construction
annexe = annexe.replace("ODX, ODY = 13.0, -40.2; HY = 4.5", "ODX, ODY = 13.0, -40.2; HY = 4.5; _T_PAL = T; T = 0.2") + "\nT = _T_PAL\n"
# --- la rue (gardée), allongée ; maisons voisines repoussées hors du parc ---
j0 = i1 + 1; j1 = next(i for i, l in enumerate(V) if l.startswith('# ---------- mobilier cuit'))
rue = lignes(j0, j1)
rue = rue.replace('RX0, RX1 = -32.0, 32.0', 'RX0, RX1 = -52.0, 52.0')
rue = rue.replace("for n, x0, x1 in (('q-voisin-o', -32.0, -20.5), ('q-voisin-e', 20.5, 32.0)):", "for n, x0, x1 in (('q-voisin-o', -46.0, -34.0), ('q-voisin-e', 34.0, 46.0)):")
rue = rue.replace("box('q-sol-voisins-o', -32.0, -G, -G, G, -0.2, -0.02, 'herbe', 'rue', False); box('q-sol-voisins-e', G, 32.0, -G, G, -0.2, -0.02, 'herbe', 'rue', False)",
                  "box('q-sol-voisins-o', -52.0, -30.0, -58.0, 17.2, -0.2, -0.02, 'herbe', 'rue', False); box('q-sol-voisins-e', 30.0, 52.0, -58.0, 17.2, -0.2, -0.02, 'herbe', 'rue', False)")
assert "-46.0, -34.0" in rue and "-52.0, -30.0" in rue
# voitures garées : la Car Concept (Khronos, Darmstadt Graphics Group, CC BY 4.0) remplace les voitures-boîtes ; plaque neutre (logo retiré)
_v = "voiture('q-voiture-0', -12.0, 21.5, 'carro-r'); voiture('q-voiture-1', 12.5, 21.5, 'carro-g')"
assert _v in rue
rue = rue.replace(_v, "meuble('voiture-0', 'CarConcept.glb', -12.0, 21.5, 0.0, math.pi / 2, 4.4, 2.0, 1.31); meuble('voiture-1', 'CarConcept.glb', 12.5, 21.5, 0.0, math.pi / 2, 4.4, 2.0, 1.31)")
lum = '\n'.join(l for l in V if l.startswith('sun = ') or l.startswith('so.rotation_euler') or l.startswith('w = bpy.data.worlds'))
fin = open('/home/claude/palais/palais_fin.py', encoding='utf-8').read()
src = '\n'.join([tete, mat_box, aide, corps, annexe, rue, 'VITRES = VITRES_P + Q_VITRES', lum, fin])
open('/tmp/palais_complet.py', 'w', encoding='utf-8').write(src)
exec(compile(src, '/tmp/palais_complet.py', 'exec'))
