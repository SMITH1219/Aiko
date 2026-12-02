# ---------- LE PALAIS (style néo-méditerranéen, dans l'esprit du manoir de Scarface) ----------
# Repère Blender : x est, y nord, z haut. La rue est au nord (y > 18). Le hall est au centre, la piscine et les jardins au sud.
PC = 26; H0, HE, T = 4.6, 8.6, 0.3   # PC : pente du toit central ; niveau de l'étage (dessus du plancher), haut des murs, épaisseur des murs
ZE = H0                               # sol de l'étage
XC0, XC1 = -8.0, 8.0                  # corps central
YH0, YH1 = -12.0, 1.0                 # hall (double hauteur)
YS0 = -22.0                           # salon (rez-de-chaussée) et bureau (étage) : y -22 → -12
YL0 = -25.0                           # loggia : y -25 → -22
XW0, XE1, YA0, YA1 = -24.0, 24.0, -20.0, -1.0     # ailes ouest (x -24 → -8) et est (8 → 24), y -20 → -1
YP1 = 4.2                             # portique d'entrée : y 1 → 4,2

# --- sols ---
box('p-sol-hall', XC0, XC1, YH0, YH1, -0.2, 0.0, 't-damier', 'p-rdc')
box('p-sol-salon', XC0, XC1, YS0, YH0, -0.2, 0.0, 't-marbre', 'p-rdc')
box('p-sol-ouest', XW0, XC0, YA0, YA1, -0.2, 0.0, 't-marbre', 'p-rdc'); box('p-sol-est', XC1, XE1, YA0, YA1, -0.2, 0.0, 't-parquet', 'p-rdc')
box('p-sol-loggia', XC0, XC1, YL0, YS0, -0.2, 0.0, 't-dallage', 'p-ext')
box('p-sol-portique', -6.0, 6.0, YH1, YP1, -0.2, 0.02, 't-marbre', 'p-ext')
for i in range(3): box('p-perron-%d' % i, -5.0 + i * 0.3, 5.0 - i * 0.3, YP1 + 0.9 - i * 0.3, YP1 + 1.2 - i * 0.3, -0.2, 0.02 - 0.0 * i, 't-trav', 'p-ext', False)

# --- murs extérieurs du corps central (rez-de-chaussée + étage d'un seul tenant) ---
ARC = lambda u, w=1.6, zb=0.55, zs=3.1: (u - w / 2, u + w / 2, zb, zs, 'arc')
REC = lambda u, w=1.3, zb=H0 + 0.5, zh=H0 + 2.9: (u - w / 2, u + w / 2, zb, zh, 'rect')
# façade nord du hall : grande porte cintrée au centre, deux baies cintrées, fenêtres hautes (le hall est sur deux niveaux)
murA('p-mur-hall-n', 'x', YH1 - T, YH1, XC0, XC1, [(-1.4, 1.4, 0.0, 3.3, 'arc'), ARC(-5.0), ARC(5.0)], 0.0, H0, 't-enduit', 'p-ext')
murA('p-mur-hall-n2', 'x', YH1 - T, YH1, XC0, XC1, [(-2.2, 2.2, H0 + 0.4, H0 + 1.4, 'arc'), REC(-5.0), REC(5.0)], H0, HE, 't-enduit', 'p-ext')
# murs latéraux du corps central (contre les ailes : portes ; en avant des ailes : baies)
for sx, x0, x1, nm in ((-1, XC0, XC0 + T, 'o'), (1, XC1 - T, XC1, 'e')):
    murA('p-mur-c%s-rdc' % nm, 'y', x0, x1, YS0, YH1, [(-6.4, -4.6, 0.0, 2.9, 'arc'), (-17.0, -15.4, 0.0, 2.6, 'rect'), ARC(-0.0, 1.4)], 0.0, H0, 't-creme', 'p-rdc')
    murA('p-mur-c%s-et' % nm, 'y', x0, x1, YS0, YH1, [(-11.5, -10.3, H0, H0 + 2.6, 'rect'), REC(-0.0, 1.2)], H0, HE, 't-creme', 'p-etage', None)
# façade sud (salon / bureau) donnant sur la loggia : trois grandes baies cintrées et portes-fenêtres à l'étage vers la terrasse de la loggia
murA('p-mur-sud', 'x', YS0, YS0 + T, XC0, XC1, [ARC(-4.6, 2.2, 0.0, 3.0), ARC(0.0, 2.4, 0.0, 3.0), ARC(4.6, 2.2, 0.0, 3.0)], 0.0, H0, 't-enduit', 'p-ext')
murA('p-mur-sud2', 'x', YS0, YS0 + T, XC0, XC1, [(-5.4, -3.8, H0, H0 + 2.8, 'rect'), (-0.9, 0.9, H0, H0 + 2.8, 'rect'), (3.8, 5.4, H0, H0 + 2.8, 'rect')], H0, HE, 't-enduit', 'p-ext')
# cloison hall / salon : arcade sous la galerie (le hall s'ouvre sur le salon et, au-delà, sur la piscine)
murA('p-arcade-hall', 'x', YH0, YH0 + 0.5, XC0 + T, XC1 - T, [ARC(-4.0, 2.6, 0.0, 2.6), ARC(0.0, 3.0, 0.0, 2.6), ARC(4.0, 2.6, 0.0, 2.6)], 0.0, H0 - 0.2, 't-creme', 'p-rdc')
# bureau : mur nord sur la galerie, porte double au centre et deux grandes baies vitrées sur le hall
murA('p-mur-bureau-n', 'x', YH0 - 0.25, YH0, XC0 + T, XC1 - T, [(-1.0, 1.0, ZE, ZE + 2.7, 'rect'), (-5.6, -2.4, ZE + 0.9, ZE + 2.2, 'arc'), (2.4, 5.6, ZE + 0.9, ZE + 2.2, 'arc')], ZE, HE, 't-damas-b', 'p-etage', 't-acajou')
VITRES_P.append({'x0': -5.6, 'x1': -2.4, 'z0': ZE + 0.9, 'z1': ZE + 2.2, 'y': YH0 - 0.12}); VITRES_P.append({'x0': 2.4, 'x1': 5.6, 'z0': ZE + 0.9, 'z1': ZE + 2.2, 'y': YH0 - 0.12})
# planchers de l'étage : galerie (y -12 → -9,4), bureau, ailes ; le hall reste ouvert sur deux niveaux
YG1 = -9.4
box('p-dalle-galerie', XC0, XC1, YH0 - 0.012, YG1, ZE - 0.25, ZE - 0.012, 't-plafond', 'p-etage'); box('p-sol-galerie', XC0 + T, XC1 - T, YH0, YG1, ZE - 0.01, ZE + 0.0, 't-marbre', 'p-etage', False)
box('p-dalle-bureau', XC0, XC1, YS0, YH0 - 0.012, ZE - 0.25, ZE - 0.012, 't-plafond', 'p-etage'); box('p-plafond-bureau', XC0, XC1, YS0, YH0, HE, HE + 0.3, 't-plafond', 'p-etage'); box('p-sol-bureau', XC0 + T, XC1 - T, YS0 + T, YH0, ZE - 0.01, ZE + 0.0, 't-parquet', 'p-etage', False)
for nm, x0, x1 in (('o', XW0, XC0), ('e', XC1, XE1)):
    box('p-dalle-' + nm, x0, x1, YA0, YA1, ZE - 0.25, ZE - 0.012, 't-plafond', 'p-etage'); box('p-sol-et-' + nm, x0 + T, x1 - T, YA0 + T, YA1 - T, ZE - 0.01, ZE, 't-parquet', 'p-etage', False)
SOLS1 += [(XC0 + T, XC1 - T, YH0, YG1), (XC0 + T, XC1 - T, YS0 + T, YH0), (XW0 + T, XC0, YA0 + T, YA1 - T), (XC1, XE1 - T, YA0 + T, YA1 - T), (XC0 + 0.5, XC1 - 0.5, YL0 + 0.3, YS0)]
balustrade('p-galerie-balus', XC0 + 1.95, YG1 - 0.15, XC1 - 1.95, YG1 - 0.15, ZE, 'p-etage', 1.0, 't-marbre-plein')
for x in (-3.5, 3.5): colonne('p-col-galerie-%d' % int(x), x, YG1 - 0.3, 0.0, ZE - 0.45, 0.24, 'p-rdc', 't-marbre-plein', 't-or')
box('p-galerie-nez', XC0 + 1.8, XC1 - 1.8, YG1 - 0.05, YG1 + 0.22, ZE - 0.45, ZE + 0.02, 't-marbre-plein', 'p-etage', False, 0.02)
# l'escalier d'honneur : deux volées le long des murs du hall, du nord vers la galerie (27 marches de 17 cm)
NS, RISE, RUN = 27, ZE / 27, 0.29
for nm, x0, x1, cote in (('o', XC0 + T, XC0 + 1.95, 'e'), ('e', XC1 - 1.95, XC1 - T, 'o')):
    escalier('escalier-' + nm, x0, x1, YG1 + NS * RUN, NS, RISE, RUN, 0.0, 'p-rdc', 't-marbre', cote)
# plafond du hall (caissons) et lustre
box('p-plafond-hall', XC0, XC1, YH0, YH1, HE, HE + 0.3, 't-plafond', 'p-ext')
for i in range(1, 8): box('p-caisson-x%d' % i, XC0 + i * 2.0 - 0.09, XC0 + i * 2.0 + 0.09, YH0, YH1, HE - 0.32, HE, 't-plafond', 'p-rdc', False)
for i in range(1, 7): yy = YH0 + i * 13.0 / 7; box('p-caisson-y%d' % i, XC0, XC1, yy - 0.09, yy + 0.09, HE - 0.32, HE, 't-plafond', 'p-rdc', False)
lustre('p-lustre-hall', 0.0, -4.5, HE - 0.3, 'p-rdc', 1.15, 3, 1.6, 3500)
fontaine('p-fontaine-hall', 0.0, -4.5, 1.5, 'p-rdc', 0.0, 1, 0.36)
# pilastres du hall
for x in (XC0 + T, XC1 - T):
    for y in (YH1 - 0.9,):
        box('p-pilastre-%d-%d' % (int(x), int(y * 10)), x - 0.22, x + 0.22, y - 0.32, y + 0.32, 0.0, HE - 0.75, 't-marbre-plein', 'p-rdc', False, 0.01)

# --- ailes ---
for nm, x0, x1, sg in (('o', XW0, XC0, -1), ('e', XC1, XE1, 1)):
    xe = x0 if sg < 0 else x1                                   # mur pignon (extérieur)
    murA('p-mur-%s-n' % nm, 'x', YA1 - T, YA1, x0, x1, [ARC((x0 + x1) / 2 + d) for d in (-5.0, 0.0, 5.0)], 0.0, H0, 't-enduit', 'p-ext')
    murA('p-mur-%s-n2' % nm, 'x', YA1 - T, YA1, x0, x1, [REC((x0 + x1) / 2 + d) for d in (-5.0, 0.0, 5.0)], H0, HE, 't-enduit', 'p-ext')
    murA('p-mur-%s-s' % nm, 'x', YA0, YA0 + T, x0, x1, [ARC((x0 + x1) / 2 + d, 1.8, 0.0, 3.0) for d in (-5.0, 0.0, 5.0)], 0.0, H0, 't-enduit', 'p-ext')
    murA('p-mur-%s-s2' % nm, 'x', YA0, YA0 + T, x0, x1, [REC((x0 + x1) / 2 + d) for d in (-5.0, 0.0, 5.0)], H0, HE, 't-enduit', 'p-ext')
    cx0, cx1 = (xe, xe + T) if sg < 0 else (xe - T, xe)
    murA('p-mur-%s-p' % nm, 'y', cx0, cx1, YA0, YA1, [ARC(-15.5), ARC(-10.5), ARC(-5.5)], 0.0, H0, 't-enduit', 'p-ext')
    murA('p-mur-%s-p2' % nm, 'y', cx0, cx1, YA0, YA1, [REC(-15.5), REC(-10.5), REC(-5.5)], H0, HE, 't-enduit', 'p-ext')
    # cloisons : rez-de-chaussée (pièce nord / pièce sud) et étage
    murA('p-cl-%s-rdc' % nm, 'x', -9.6, -9.4, x0, x1, [((x0 + x1) / 2 - 1.6, (x0 + x1) / 2 + 1.6, 0.0, 3.2, 'arc')], 0.0, H0 - 0.25, 't-creme', 'p-rdc', None)
    murA('p-cl-%s-et' % nm, 'x', -9.6, -9.4, x0, x1, [((x0 + x1) / 2 - 1.2, (x0 + x1) / 2 + 1.2, ZE, ZE + 2.6, 'rect')], ZE, HE, 't-creme', 'p-etage', None)
    box('p-plafond-%s' % nm, x0, x1, YA0, YA1, HE, HE + 0.25, 't-plafond', 'p-etage')
    corniche('p-corniche-%s' % nm, x0, x1, YA0, YA1, HE - 0.08, 'p-ext', 't-trav', True, 'nsew'.replace('e' if sg < 0 else 'w', ''))
    toit('p-toit-' + nm, x0, x1, YA0, YA1, HE + 0.55, 20, 'p-ext', 0.7)
    box('p-bandeau-%s-n' % nm, x0 - 0.04, x1 + 0.04, YA1 - 0.02, YA1 + 0.08, H0 - 0.25, H0 + 0.0, 't-trav', 'p-ext', False); box('p-bandeau-%s-s' % nm, x0 - 0.04, x1 + 0.04, YA0 - 0.08, YA0 + 0.02, H0 - 0.25, H0, 't-trav', 'p-ext', False)
    box('p-soubass-%s-n' % nm, x0 - 0.04, x1 + 0.04, YA1 - 0.02, YA1 + 0.06, 0.0, 0.45, 't-trav', 'p-ext', False); box('p-soubass-%s-s' % nm, x0 - 0.04, x1 + 0.04, YA0 - 0.06, YA0 + 0.02, 0.0, 0.45, 't-trav', 'p-ext', False)
    # chaînes d'angle : pierres en harpe, alternativement longues et courtes sur chaque face
    for (cx, cy) in ((x0, YA1), (x1, YA1), (x0, YA0), (x1, YA0)):
        if (sg < 0 and cx == x1) or (sg > 0 and cx == x0): continue
        sx = -1 if cx == x1 else 1; sy = -1 if cy == YA1 else 1
        for i in range(14):
            a_, b2 = (0.55, 0.3) if i % 2 else (0.3, 0.55); z_ = 0.45 + i * 0.58
            xa, xb = sorted((cx - sx * 0.06, cx + sx * a_)); box('p-harpe-%s-%d-%d-%dx' % (nm, int(cx), int(cy), i), xa, xb, min(cy - sy * 0.06, cy), max(cy - sy * 0.06, cy), z_, z_ + 0.5, 't-trav', 'p-ext', False)
            ya, yb = sorted((cy - sy * 0.06, cy + sy * b2)); box('p-harpe-%s-%d-%d-%dy' % (nm, int(cx), int(cy), i), min(cx - sx * 0.06, cx), max(cx - sx * 0.06, cx), ya, yb, z_, z_ + 0.5, 't-trav', 'p-ext', False)
# corps central : corniche, fronton sur le portique, toit
corniche('p-corniche-c', XC0, XC1, YS0, YH1, HE - 0.08, 'p-ext', 't-trav', True, 'ns')
for sx in (XC0, XC1): box('p-corniche-c-cote%d' % sx, sx - 0.42, sx + 0.42, YA1, YH1, HE - 0.08, HE + 0.54, 't-trav', 'p-ext', False)
hr = toit('p-toit-c', XC0, XC1, YS0, YP1 - 0.7, HE + 0.55, PC, 'p-ext', 0.7, croupe_n=False, croupe_s=True)
# fronton (tympan triangulaire et corniches rampantes) au-dessus du portique
zt = HE + 0.55; Yf = YP1 + 0.0
prisme('p-tympan', [(XC0, zt - 0.05), (XC1, zt - 0.05), (0.0, zt + 8.0 * math.tan(math.radians(PC)) - 0.1)], 'x', Yf - 0.25, Yf + 0.02, 't-enduit', 'p-ext')
for sg in (-1, 1):
    prisme('p-rampant%d' % sg, [(sg * (XC1 + 0.75), zt - 0.1), (0.0, zt + 8.75 * math.tan(math.radians(PC)) - 0.1), (0.0, zt + 8.75 * math.tan(math.radians(PC)) + 0.25), (sg * (XC1 + 0.75), zt + 0.25)], 'x', Yf - 0.05, Yf + 0.3, 't-trav', 'p-ext')
box('p-entabl-portique', XC0, XC1, YP1 - 0.6, YP1 + 0.3, HE - 0.38, HE + 0.55, 't-trav', 'p-ext', False)
box('p-plafond-portique', XC0, XC1, YH1, YP1 - 0.6, HE - 0.38, HE - 0.28, 't-plafond', 'p-ext', False)
for i, x in enumerate((-4.8, -1.6, 1.6, 4.8)): colonne('p-col-portique-%d' % i, x, YP1 - 0.15, 0.02, HE - 0.4, 0.34, 'p-ext')
for x in (XC0 + 0.2, XC1 - 0.2): box('p-pilastre-portique-%d' % x, x - 0.3, x + 0.3, YH1, YH1 + 0.15, 0.0, HE - 0.4, 't-trav', 'p-ext', False)
# loggia au sud : arcade sur colonnes, terrasse au-dessus (bureau) avec balustrade
for i, x in enumerate((-4.8, -1.6, 1.6, 4.8)): colonne('p-col-loggia-%d' % i, x, YL0 + 0.35, 0.0, 2.7, 0.26, 'p-ext')
for sg in (-1, 1): box('p-pile-loggia-%d' % sg, min(sg * 8.0, sg * 7.4), max(sg * 8.0, sg * 7.4), YL0, YS0, 0.0, H0 - 0.25, 't-enduit', 'p-ext')
for i, (a, b_) in enumerate(((-7.4, -4.8), (-4.8, -1.6), (-1.6, 1.6), (1.6, 4.8), (4.8, 7.4))):
    r = (b_ - a) / 2; prisme('p-arc-loggia-%d' % i, [(a, H0 - 0.25), (b_, H0 - 0.25)] + arc_pts((a + b_) / 2, 2.7, r), 'x', YL0, YL0 + 0.7, 't-enduit', 'p-ext')
    prisme('p-archiv-loggia-%d' % i, arc_pts((a + b_) / 2, 2.7, r + 0.14) + arc_pts((a + b_) / 2, 2.7, r, math.pi, 0), 'x', YL0 - 0.04, YL0 + 0.02, 't-trav', 'p-ext')
box('p-loggia-dalle', XC0, XC1, YL0, YS0, H0 - 0.25, H0 - 0.012, 't-plafond', 'p-ext'); box('p-loggia-sol-haut', XC0 + 0.3, XC1 - 0.3, YL0 + 0.3, YS0, H0 - 0.01, H0 + 0.0, 't-dallage', 'p-ext', False)
box('p-loggia-bandeau', XC0 - 0.05, XC1 + 0.05, YL0 - 0.08, YL0 + 0.7, H0 - 0.3, H0 - 0.1, 't-trav', 'p-ext', False)
balustrade('p-loggia-balus-s', XC0 + 0.2, YL0 + 0.15, XC1 - 0.2, YL0 + 0.15, H0, 'p-ext'); balustrade('p-loggia-balus-o', XC0 + 0.15, YL0 + 0.2, XC0 + 0.15, YS0, H0, 'p-ext'); balustrade('p-loggia-balus-e', XC1 - 0.15, YL0 + 0.2, XC1 - 0.15, YS0, H0, 'p-ext')
# fenêtres : vitres (posées par la page) et balconnets en fer forgé à l'étage
def vitre_x(y, u0, u1, z0, z1): VITRES_P.append({'x0': u0, 'x1': u1, 'z0': z0, 'z1': z1, 'y': y})
def vitre_y(x, u0, u1, z0, z1): VITRES_P.append({'axe': 'x', 'y0': u0, 'y1': u1, 'z0': z0, 'z1': z1, 'x': x})
for (y, us) in ((YH1 - 0.15, (-5.0, 5.0)), (YA1 - 0.15, (-21.0, -16.0, -11.0, 11.0, 16.0, 21.0)), (YA0 + 0.15, (-21.0, -16.0, -11.0, 11.0, 16.0, 21.0))):
    for u in us:
        w = 1.6 if y > YA0 + 1 else 1.8
        if y > YA0 + 1 or abs(u) not in (16.0,): vitre_x(y, u - w / 2, u + w / 2, 0.55 if y > YA0 + 1 else 0.0, 3.1 if y > YA0 + 1 else 3.0)   # au sud, la baie centrale de chaque aile est une porte ouverte sur la terrasse
        vitre_x(y, u - 0.65, u + 0.65, H0 + 0.5, H0 + 2.9)
        sgy = 1 if y > YA0 + 1 else -1; yb = y + sgy * 0.15
        box('p-balconnet-%d-%d' % (int(u), int(y)), u - 0.85, u + 0.85, min(yb, yb + sgy * 0.45), max(yb, yb + sgy * 0.45), H0 + 0.35, H0 + 0.47, 't-trav', 'p-ext', False, 0.01)
        for k in range(12): xx = u - 0.78 + k * 1.56 / 11; box('p-ferronnerie-%d-%d-%d' % (int(u), int(y), k), xx - 0.012, xx + 0.012, min(yb + sgy * 0.4, yb + sgy * 0.42), max(yb + sgy * 0.4, yb + sgy * 0.42), H0 + 0.47, H0 + 1.4, 't-fer', 'p-ext', False)
        box('p-ferro-main-%d-%d' % (int(u), int(y)), u - 0.82, u + 0.82, min(yb + sgy * 0.38, yb + sgy * 0.44), max(yb + sgy * 0.38, yb + sgy * 0.44), H0 + 1.38, H0 + 1.44, 't-fer', 'p-ext', False)
for x in (XW0 + 0.15, XE1 - 0.15):
    for u in (-15.5, -10.5, -5.5): vitre_y(x, u - 0.8, u + 0.8, 0.55, 3.1); vitre_y(x, u - 0.65, u + 0.65, H0 + 0.5, H0 + 2.9)
# les trois baies du salon sur la loggia sont des portes-fenêtres ouvertes : pas de vitre (on passe)
for (a, b_) in ((-5.4, -3.8), (-0.9, 0.9), (3.8, 5.4)): vitre_x(YS0 + 0.15, a, b_, H0, H0 + 2.8)
vitre_x(YH1 - 0.15, -2.2, 2.2, H0 + 0.4, H0 + 1.4)
# porte d'entrée : deux vantaux d'acajou à caissons, ouverts vers l'intérieur
for sg in (-1, 1):
    x0 = sg * 1.4; box('p-porte-%d' % sg, min(x0, x0 - sg * 0.08), max(x0, x0 - sg * 0.08), YH1 - T - 1.35, YH1 - T, 0.0, 3.3, 't-acajou', 'p-rdc', False, 0.01)
box('p-seuil', -1.4, 1.4, YH1 - T, YH1 + 0.05, 0.0, 0.02, 't-marbre-noir', 'p-rdc', False)
# bandeau d'étage, soubassement et chaînes d'angle du corps central
for (y0, y1) in ((YH1 - 0.02, YH1 + 0.08), (YS0 - 0.08, YS0 + 0.02)): box('p-bandeau-c%d' % int(y0), XC0 - 0.04, XC1 + 0.04, y0, y1, H0 - 0.25, H0, 't-trav', 'p-ext', False); box('p-soubass-c%d' % int(y0), XC0 - 0.04, XC1 + 0.04, y0, y1, 0.0, 0.45, 't-trav', 'p-ext', False)

# Orientation des meubles : ry = rotation three.js ; le modèle glTF regarde +Z page, donc il regarde (sin ry, -cos ry) dans le repère Blender (x, y).
# --- intérieurs : murs intérieurs habillés, plafonds, lustres, mobilier ---
# salon (rez-de-chaussée, sous le bureau) : cheminée, canapé (modèle 3D), fauteuils damassés, table basse en marbre, tapis
tapis('p-tapis-salon', -4.4, 0.8, -20.6, -15.0, 0.0, 'p-rdc', 't-velours', 't-soie')
box('p-cheminee', XC0 + T, XC0 + T + 0.55, -19.2, -16.6, 0.0, 1.35, 't-marbre-plein', 'p-rdc', True, 0.02); box('p-cheminee-foyer', XC0 + T + 0.5, XC0 + T + 0.56, -18.5, -17.3, 0.12, 0.95, 'fer' if 'fer' in M else 't-fer', 'p-rdc', False)
box('p-cheminee-tablette', XC0 + T, XC0 + T + 0.68, -19.4, -16.4, 1.35, 1.45, 't-marbre-plein', 'p-rdc', False, 0.02); tableau('p-tableau-salon', 'y', XC0 + T, -19.0, -16.8, 1.9, 3.5, 'p-rdc', 1)
meuble('canape', 'GlamVelvetSofa.glb', 0.4, -17.8, 0.0, -math.pi / 2, 1.0, 2.2, 0.8, larg=2.2, face='-x')
meuble('fauteuil', 'ChairDamaskPurplegold.glb', -2.8, -15.6, 0.0, math.pi * 0.15, 0.75, 0.75, 1.0, haut=1.0, face='+y')
meuble('fauteuil2', 'ChairDamaskPurplegold.glb', -2.8, -20.0, 0.0, math.pi * 0.85, 0.75, 0.75, 1.0, haut=1.0, face='-y')
box('p-table-basse', -2.4, -1.0, -18.6, -17.0, 0.36, 0.42, 't-marbre-plein', 'p-rdc', True, 0.02); box('p-table-basse-pied', -2.2, -1.2, -18.4, -17.2, 0.0, 0.36, 't-or', 'p-rdc', False, 0.01)
meuble('vase-salon', 'GlassVaseFlowers.glb', -1.7, -17.8, 0.42, 0.0, 0.3, 0.3, 0.5, haut=0.45)
meuble('plante', 'DiffuseTransmissionPlant.glb', 6.8, -13.0, 0.0, 0.0, 0.6, 0.6, 1.3, haut=1.4)
action('canape', 0.3, -17.8, 0, (-1, 0), pose='sit')
lumiere('p-lum-salon', 0.0, -17.0, H0 - 0.4, 260, 3.5)
lustre('p-lustre-salon', 0.0, -17.0, H0 - 0.25, 'p-rdc', 0.7, 2, 0.5, 600)
# salle à manger (aile ouest, nord) : grande table d'acajou, 10 chaises, chandeliers ; cuisine (aile ouest, sud)
XO = (XW0 + XC0) / 2
box('p-table-manger', XO - 2.6, XO + 2.6, -5.9, -4.7, 0.74, 0.79, 't-acajou', 'p-rdc', True, 0.02)
for dx in (-2.4, 2.4):
    for dy in (-5.75, -4.85): tour('p-tm-pied-%d-%d' % (int(dx * 10), int(dy * 10)), XO + dx, dy, 0.0, [(0.06, 0), (0.05, 0.1), (0.08, 0.35), (0.04, 0.6), (0.05, 0.74)], 't-acajou', 'p-rdc', 12)
def chaise_lux(n, x, y, rot, grp):
    c, s_ = math.cos(rot), math.sin(rot)
    box(n + '-assise', x - 0.25, x + 0.25, y - 0.25, y + 0.25, 0.44, 0.52, 't-velours', grp, False, 0.03)
    bx, by = x - 0.24 * s_, y + 0.24 * c; along = abs(c) > 0.5
    box(n + '-dossier', bx - (0.25 if along else 0.03), bx + (0.25 if along else 0.03), by - (0.03 if along else 0.25), by + (0.03 if along else 0.25), 0.52, 1.15, 't-velours', grp, False, 0.03)
    box(n + '-cadre', bx - (0.27 if along else 0.04), bx + (0.27 if along else 0.04), by - (0.04 if along else 0.27), by + (0.04 if along else 0.27), 1.1, 1.18, 't-or', grp, False, 0.02)
    for dx, dy in ((-0.21, -0.21), (0.21, -0.21), (-0.21, 0.21), (0.21, 0.21)): box(n + '-pied%d%d' % (dx > 0, dy > 0), x + dx - 0.025, x + dx + 0.025, y + dy - 0.025, y + dy + 0.025, 0.0, 0.44, 't-acajou', grp, False)
for i, dx in enumerate((-1.95, -0.65, 0.65, 1.95)):
    chaise_lux('p-chaise-s%d' % i, XO + dx, -6.35, math.pi, 'p-rdc'); chaise_lux('p-chaise-n%d' % i, XO + dx, -4.25, 0.0, 'p-rdc')
chaise_lux('p-chaise-bo', XO - 3.05, -5.3, math.pi / 2, 'p-rdc'); chaise_lux('p-chaise-be', XO + 3.05, -5.3, -math.pi / 2, 'p-rdc')
action('manger', XO + 0.65, -6.35, 0, (0, 1), pose='sit')
meuble('bougeoir1', 'GlassHurricaneCandleHolder.glb', XO - 1.3, -5.3, 0.79, 0.0, 0.2, 0.2, 0.35, haut=0.32); meuble('bougeoir2', 'GlassHurricaneCandleHolder.glb', XO + 1.3, -5.3, 0.79, 0.0, 0.2, 0.2, 0.35, haut=0.32)
meuble('vase-table', 'GlassVaseFlowers.glb', XO, -5.3, 0.79, 0.0, 0.3, 0.3, 0.5, haut=0.42)
tapis('p-tapis-manger', XO - 3.8, XO + 3.8, -7.6, -3.0, 0.0, 'p-rdc', 't-velours-b', 't-soie')
lustre('p-lustre-manger', XO, -5.3, H0 - 0.25, 'p-rdc', 0.8, 2, 0.5, 700)
box('p-buffet', XW0 + T, XW0 + T + 0.55, -7.5, -3.0, 0.0, 0.95, 't-acajou', 'p-rdc', True, 0.02); tableau('p-tableau-manger', 'y', XW0 + T, -7.0, -3.5, 1.5, 3.3, 'p-rdc', 1, 't-or', 't-damas-o')
# cuisine : plans de marbre en L, îlot, réfrigérateur, hotte
box('p-cuisine-plan-s', XW0 + T, XC0 - 2.0, YA0 + T, YA0 + T + 0.65, 0.0, 0.88, 't-acajou', 'p-rdc', True, 0.01); box('p-cuisine-plateau-s', XW0 + T, XC0 - 2.0, YA0 + T, YA0 + T + 0.68, 0.88, 0.94, 't-marbre-plein', 'p-rdc', False, 0.01)
box('p-cuisine-plan-o', XW0 + T, XW0 + T + 0.65, YA0 + T + 0.65, -13.0, 0.0, 0.88, 't-acajou', 'p-rdc', True, 0.01); box('p-cuisine-plateau-o', XW0 + T, XW0 + T + 0.68, YA0 + T + 0.65, -13.0, 0.88, 0.94, 't-marbre-plein', 'p-rdc', False, 0.01)
box('p-cuisine-haut-s', XW0 + T, XC0 - 2.0, YA0 + T, YA0 + T + 0.38, 1.6, 2.4, 't-acajou', 'p-rdc', False, 0.01)
box('p-ilot', XO - 2.0, XO + 1.0, -16.6, -15.4, 0.0, 0.9, 't-acajou', 'p-rdc', True, 0.02); box('p-ilot-plateau', XO - 2.1, XO + 1.1, -16.7, -15.3, 0.9, 0.96, 't-marbre-plein', 'p-rdc', False, 0.02)
meuble('olives', 'IridescentDishWithOlives.glb', XO - 0.5, -16.0, 0.96, 0.0, 0.3, 0.3, 0.1, haut=0.08)
box('p-frigo', XC0 - 1.9, XC0 - 0.6, YA0 + T, YA0 + T + 0.75, 0.0, 2.2, 't-fer', 'p-rdc', True, 0.02); box('p-frigo-poignee', XC0 - 1.3, XC0 - 1.26, YA0 + T + 0.75, YA0 + T + 0.8, 0.8, 1.6, 't-or', 'p-rdc', False)
action('cuisine', XC0 - 1.25, YA0 + T + 1.45, 0, (0, -1))
for i, cx in enumerate((XO - 1.5, XO - 0.5, XO + 0.5)): tour('p-tabouret-%d' % i, cx, -14.9, 0.0, [(0.18, 0), (0.03, 0.02), (0.03, 0.66), (0.2, 0.68), (0.2, 0.75), (0.0, 0.76)], 't-or', 'p-rdc', 16)
lumiere('p-lum-cuisine', XO, -15.0, H0 - 0.4, 300, 4.0); lumiere('p-lum-manger', XO, -5.0, H0 - 0.4, 180, 4.0)
# aile est, rez-de-chaussée : salon de musique et bar (nord), salle de sport (sud)
XEc = (XC1 + XE1) / 2
box('p-bar', XE1 - T - 0.7, XE1 - T, -8.6, -2.4, 0.0, 1.1, 't-acajou', 'p-rdc', True, 0.02); box('p-bar-plateau', XE1 - T - 0.8, XE1 - T, -8.7, -2.3, 1.1, 1.16, 't-marbre-noir', 'p-rdc', False, 0.02)
box('p-bar-etag', XE1 - T - 0.3, XE1 - T, -8.0, -3.0, 1.5, 2.6, 't-acajou', 'p-rdc', False, 0.01)
for i in range(3): tour('p-bar-tab-%d' % i, XE1 - T - 1.25, -7.6 + i * 1.6, 0.0, [(0.18, 0), (0.03, 0.02), (0.03, 0.72), (0.2, 0.74), (0.2, 0.8), (0.0, 0.81)], 't-or', 'p-rdc', 16)
meuble('piano', 'piano-queue.glb', XEc - 1.571, -5.059, 0.0, math.pi, 1.55, 2.61, 1.87)   # piano à queue détaillé (211 × 148 cm), clavier au nord, banquette comprise
meuble('pouf', 'SpecularSilkPouf.glb', XEc + 0.6, -5.0, 0.0, 0.0, 0.6, 0.6, 0.45, haut=0.42)
meuble('fauteuil-cuir', 'SheenChair.glb', XEc + 1.8, -3.4, 0.0, -0.6, 0.8, 0.8, 0.9, haut=0.95, face='+y')
tapis('p-tapis-musique', XEc - 3.4, XEc + 2.8, -8.2, -2.4, 0.0, 'p-rdc', 't-velours-b', 't-soie')
lustre('p-lustre-musique', XEc, -5.2, H0 - 0.25, 'p-rdc', 0.7, 2, 0.5, 600); lumiere('p-lum-musique', XEc, -5.0, H0 - 0.4, 160, 4.0)
# salle de sport : tapis de course, banc, haltères, tapis de yoga, miroir
XS = XEc; ZB = 0.0
box('course-base', XS - 2.4, XS - 1.6, -17.4, -15.6, ZB, ZB + 0.16, 'noir', 'p-rdc', True, 0.02); box('course-bande', XS - 2.33, XS - 1.67, -17.25, -15.75, ZB + 0.16, ZB + 0.175, 'gris', 'p-rdc', False)
for dx in (XS - 2.38, XS - 1.62): box('course-montant-%d' % int(dx * 10), dx - 0.025, dx + 0.025, -15.72, -15.67, ZB + 0.16, ZB + 1.25, 'metal', 'p-rdc', False); box('course-barre-%d' % int(dx * 10), dx - 0.02, dx + 0.02, -16.25, -15.67, ZB + 0.95, ZB + 0.99, 'metal', 'p-rdc', False)
box('course-console', XS - 2.35, XS - 1.65, -15.78, -15.64, ZB + 1.2, ZB + 1.45, 'noir', 'p-rdc', False, 0.02)
action('courir', XS - 2.0, -16.45, 0, (0, 1), clip='course', dh=0.175)
box('banc', XS + 0.2, XS + 0.55, -17.6, -16.4, ZB + 0.38, ZB + 0.46, 'noir', 'p-rdc', True, 0.02); box('banc-pied-a', XS + 0.3, XS + 0.45, -17.5, -17.4, ZB, ZB + 0.38, 'metal', 'p-rdc', False); box('banc-pied-b', XS + 0.3, XS + 0.45, -16.6, -16.5, ZB, ZB + 0.38, 'metal', 'p-rdc', False)
action('banc', XS + 0.375, -17.0, 0, (-1, 0), pose='sit')
box('yoga', XS + 2.2, XS + 2.85, -18.6, -16.8, ZB + 0.0, ZB + 0.008, 'yoga', 'p-rdc', False)
action('yoga', XS + 2.525, -17.7, 0, (-1, 0), clip='etirement')
box('ratelier', XS - 1.2, XS + 1.2, YA0 + T, YA0 + T + 0.33, ZB, ZB + 0.04, 'metal', 'p-rdc', False); BOXES.append({'n': 'ratelier', 'x0': XS - 1.2, 'x1': XS + 1.2, 'y0': YA0 + T, 'y1': YA0 + T + 0.33, 'z0': ZB, 'z1': ZB + 1.1})
for et, zz in enumerate((0.49, 0.94)):
    box('ratelier-h%d' % et, XS - 1.2, XS + 1.2, YA0 + T, YA0 + T + 0.33, zz - 0.04, zz, 'metal', 'p-rdc', False)
    for i in range(6):
        cx = XS - 0.95 + i * 0.38; r = 0.05 + 0.012 * i if et == 0 else 0.045 + 0.008 * i
        for dy in (0.05, 0.25): rond('haltere-%d-%d-%d' % (et, i, int(dy * 100)), cx, YA0 + T + dy, zz, zz + 2 * r, r, 'noir', 'p-rdc', True, 12)
box('miroir-sport', XE1 - T - 0.05, XE1 - T, -19.0, -12.0, 0.3, 2.4, 'metal', 'p-rdc', False)
lumiere('p-lum-sport', XS, -16.0, H0 - 0.4, 260, 4.0)
# étage, aile ouest : suite (chambre au nord, dressing et salle de bain au sud)
ZB = ZE
meuble('lit', 'lit-suite.glb', XO - 0.113, -5.0, ZB, math.pi / 2, 2.274, 2.12, 1.73)   # lit capitonné détaillé (tête à l'ouest), entre les colonnes du lit à baldaquin
for k, (x, y) in enumerate(((XO - 1.15, -6.6), (XO - 1.15, -3.4))):
    for sg in (-1, 1): tour('lit-colonne-%d-%d' % (k, sg), x + (0.0 if sg < 0 else 2.2), y + (0.25 if y < -5 else -0.25), ZB, [(0.07, 0), (0.06, 0.1), (0.045, 0.3), (0.04, 2.3), (0.06, 2.4), (0.0, 2.42)], 't-acajou', 'p-etage', 10)
box('lit-ciel', XO - 1.2, XO + 1.1, -6.45, -3.55, ZB + 2.3, ZB + 2.42, 't-acajou', 'p-etage', False, 0.02)
action('dormir', XO - 0.03, -5.0, 1, (0, -1), pose='bed', dh=0.26)
for k, y in enumerate((-6.75, -3.25)): box('chevet-%d' % k, XO - 1.2, XO - 0.7, y - 0.25, y + 0.25, ZB, ZB + 0.55, 't-acajou', 'p-etage', True, 0.01)
meuble('lampe-chevet', 'StainedGlassLamp.glb', XO - 0.95, -6.75, ZB + 0.55, 0.0, 0.3, 0.3, 0.6, haut=0.55)
tapis('p-tapis-chambre', XO - 0.6, XO + 2.6, -7.2, -2.8, ZB, 'p-etage', 't-velours', 't-soie')
box('armoire', XW0 + T, XW0 + T + 0.62, -8.8, -2.2, ZB, ZB + 2.6, 't-acajou', 'p-etage', True, 0.01)
lustre('p-lustre-chambre', XO + 0.6, -5.0, HE - 0.3, 'p-etage', 0.7, 2, 0.3, 500, pas=0.35); lumiere('p-lum-chambre', XO, -5.0, HE - 0.4, 200, 4.0)
tableau('p-tableau-chambre', 'x', YA1 - T, XO - 3.0, XO - 0.4, ZB + 1.3, ZB + 2.9, 'p-etage', -1, 't-or', 't-damas-o')
box('p-baignoire', XW0 + T + 0.3, XW0 + T + 2.1, -19.2, -18.2, ZB, ZB + 0.6, 't-marbre-plein', 'p-etage', True, 0.08)
box('p-vasques', XO + 2.0, XO + 4.4, YA0 + T, YA0 + T + 0.55, ZB, ZB + 0.9, 't-marbre-plein', 'p-etage', True, 0.02); box('p-miroir-sdb', XO + 2.0, XO + 4.4, YA0 + T, YA0 + T + 0.03, ZB + 1.1, ZB + 2.4, 'metal', 'p-etage', False)
box('p-dressing', XO - 3.0, XO + 0.5, -10.3, -9.6, ZB, ZB + 2.5, 't-acajou', 'p-etage', True, 0.01)
lumiere('p-lum-sdb', XO, -16.0, HE - 0.4, 200, 4.0)
# étage, aile est : chambre d'amis (nord) et bibliothèque (sud)
meuble('lit-amis', 'lit-amis.glb', XEc, -4.988, ZB, math.pi, 1.92, 2.224, 1.48)   # lit capitonné bleu (tête au sud)
for k in range(5): meuble('biblio-%d' % k, 'biblio-12%s.glb' % 'ab'[k % 2], XE1 - T - 0.2325, -18.9 + k * 1.4, ZB, -math.pi / 2, 0.455, 1.31, 2.6)   # bibliothèques garnies (modèle détaillé)
meuble('fauteuil-biblio', 'ChairDamaskPurplegold.glb', XEc, -15.5, ZB, -math.pi / 2, 0.75, 0.75, 1.0, haut=1.0)
lumiere('p-lum-amis', XEc, -5.0, HE - 0.4, 180, 4.0); lumiere('p-lum-biblio', XEc, -15.5, HE - 0.4, 180, 4.0)
# bureau (étage, au-dessus du salon, il domine le hall) : grand bureau d'acajou, fauteuil, canapé chesterfield, lampe Tiffany, bibliothèques
tapis('p-tapis-bureau', -3.6, 3.6, -20.4, -13.6, ZE, 'p-etage', 't-velours', 't-soie')
box('p-bureau-meuble', -1.6, 1.6, -18.6, -17.6, ZE, ZE + 0.78, 't-acajou', 'p-etage', True, 0.02); box('p-bureau-plateau', -1.7, 1.7, -18.7, -17.5, ZE + 0.78, ZE + 0.82, 't-cuir', 'p-etage', False, 0.01)
meuble('lampe-bureau', 'StainedGlassLamp.glb', 1.1, -18.3, ZE + 0.82, 0.0, 0.35, 0.35, 0.6, haut=0.6)
chaise_lux('p-fauteuil-bureau', 0.0, -19.4, math.pi, 'p-etage')
meuble('canape-bureau', 'SheenWoodLeatherSofa.glb', 0.0, -13.2, ZE, 0.0, 2.2, 1.0, 0.8, larg=2.2)
for k in range(4):
    for sg in (-1, 1): meuble('biblio-b%d%d' % (k, sg), 'biblio-16%s.glb' % 'ab'[(k + (sg > 0)) % 2], sg * 7.4675, -20.2 + k * 1.9, ZE, -sg * math.pi / 2, 0.455, 1.71, 3.0)
lustre('p-lustre-bureau', 0.0, -17.0, HE - 0.3, 'p-etage', 0.8, 2, 0.3, 700, pas=0.35); lumiere('p-lum-bureau', 0.0, -16.5, HE - 0.4, 220, 4.0)
lumiere('p-lum-galerie', 0.0, -10.7, HE - 0.4, 200, 3.0)
for (x, y) in ((-6.0, -10.7), (6.0, -10.7)): meuble('plante-galerie%d' % int(x), 'ScatterPlant.glb', x, y, ZE, 0.0, 0.6, 0.6, 1.2, haut=1.1)

# --- jardins : cour d'honneur, terrasses, piscine, jardin d'eau ---
def sans_trous(x0, x1, y0, y1, trous):
    """Découpe un rectangle en bandes qui évitent les trous (piscine, canal) : la pelouse ne recouvre plus l'eau."""
    xs = sorted({x0, x1} | {v for t in trous for v in (t[0], t[1]) if x0 < v < x1}); ys = sorted({y0, y1} | {v for t in trous for v in (t[2], t[3]) if y0 < v < y1}); out = []
    for a, b in zip(xs, xs[1:]):
        for c_, d in zip(ys, ys[1:]):
            if not any(t[0] <= a and b <= t[1] and t[2] <= c_ and d <= t[3] for t in trous): out.append((a, b, c_, d))
    return out
for k, (a, b, c_, d) in enumerate(sans_trous(-30.0, 30.0, -58.0, 17.2, [(-11.35, 11.35, -39.35, -32.65), (-0.8, 0.8, -51.0, -43.0)])): box('pelouse-%d' % k, a, b, c_, d, -0.3, -0.03, 't-gazon', 'jardin', False)
# cour d'honneur : allée de gravier en anneau autour de la fontaine, jusqu'au portail
FCX, FCY = 0.0, 10.8
bm = bmesh.new(); seg = 64
for (ri, ro, nm, mat, zz) in ((2.6, 5.8, 'p-allee-anneau', 't-gravier', -0.01),):
    a = [bm.verts.new((FCX + ri * math.cos(2 * math.pi * k / seg), FCY + ri * math.sin(2 * math.pi * k / seg), zz)) for k in range(seg)]
    b = [bm.verts.new((FCX + ro * math.cos(2 * math.pi * k / seg), FCY + ro * math.sin(2 * math.pi * k / seg), zz)) for k in range(seg)]
    for k in range(seg): bm.faces.new((a[k], b[k], b[(k + 1) % seg], a[(k + 1) % seg]))
    _obj(nm, bm, mat, 'jardin')
box('p-allee-portail', -3.0, 3.0, 15.0, 17.6, -0.03, -0.01, 't-gravier', 'jardin', False); box('p-allee-perron', -4.0, 4.0, YP1 + 1.2, 6.0, -0.03, -0.01, 't-gravier', 'jardin', False)
tour('p-pelouse-fontaine', FCX, FCY, -0.012, [(2.6, 0), (0, 0)], 't-gazon', 'jardin', 48, False)
fontaine('p-fontaine-cour', FCX, FCY, 2.0, 'jardin')
for k, (x, y) in enumerate(((-8.0, 6.5), (8.0, 6.5), (-8.0, 13.5), (8.0, 13.5), (-13.0, 10.0), (13.0, 10.0), (-20.0, 6.0), (20.0, 6.0), (-24.0, 12.0), (24.0, 12.0))): palmier('p-palmier-c%d' % k, x, y, 7.5 + (k % 3) * 1.2, 'jardin', k)
for k, x in enumerate((-26, -20, -14, 14, 20, 26)): haie('p-massif-%d' % k, x - 1.8, x + 1.8, 15.2, 16.4, -0.03, 0.9, 'jardin')
# mur de clôture sur la rue, piliers et grille du portail
for (x0, x1) in ((-30.0, -3.0), (3.0, 30.0)):
    box('p-cloture-%d' % int(x0), x0, x1, 17.2, 17.6, -0.05, 2.0, 't-enduit', 'jardin'); box('p-cloture-chaperon-%d' % int(x0), x0 - 0.05, x1 + 0.05, 17.12, 17.68, 2.0, 2.12, 't-tuiles', 'jardin', False)
for x in (-3.4, 3.0):
    box('p-pilier-%d' % int(x * 10), x, x + 0.4, 17.0, 17.8, -0.05, 2.8, 't-trav', 'jardin', True, 0.02); box('p-pilier-chap-%d' % int(x * 10), x - 0.08, x + 0.48, 16.92, 17.88, 2.8, 2.95, 't-trav', 'jardin', False, 0.02)
    tour('p-pilier-vase-%d' % int(x * 10), x + 0.2, 17.4, 2.95, [(0.12, 0), (0.18, 0.1), (0.24, 0.3), (0.2, 0.42), (0.26, 0.48), (0.0, 0.5)], 't-trav', 'jardin', 16)
for sg in (-1, 1):                                                   # grille ouverte vers l'intérieur (deux vantaux de 3 m)
    bx = sg * 3.0; ang = sg * 0.0
    for k in range(16): yy = 17.4 - 0.15 - k * 2.8 / 16; box('p-grille-%d-%d' % (sg, k), bx - sg * 0.1 - 0.015, bx - sg * 0.1 + 0.015, yy - 0.015, yy + 0.015, 0.05, 2.4 + 0.25 * math.sin(math.pi * k / 15), 't-fer', 'jardin', False)
    for zz in (0.15, 1.2, 2.2): box('p-grille-tr-%d-%d' % (sg, int(zz * 10)), bx - sg * 0.1 - 0.02, bx - sg * 0.1 + 0.02, 17.4 - 2.95, 17.25, zz, zz + 0.05, 't-fer', 'jardin', False)
# clôtures latérales et du fond : haies taillées
haie('p-haie-o', -30.0, -29.2, -58.0, 17.2, -0.03, 2.4, 'jardin', taille=0.5); haie('p-haie-e', 29.2, 30.0, -58.0, 17.2, -0.03, 2.4, 'jardin', taille=0.5); haie('p-haie-s', -30.0, 30.0, -58.0, -57.2, -0.03, 2.4, 'jardin', taille=0.5)
# terrasse sud (dallage de travertin), balustrade avec passage central
box('p-terrasse', -24.5, 24.5, -31.0, YA0, -0.05, 0.0, 't-dallage', 'jardin', False); box('p-terrasse-loggia', XC0, XC1, YL0, YA0, -0.05, 0.0, 't-dallage', 'jardin', False)
balustrade('p-terrasse-balus-o', -24.3, -30.85, -2.0, -30.85, 0.0, 'jardin'); balustrade('p-terrasse-balus-e', 2.0, -30.85, 24.3, -30.85, 0.0, 'jardin')
for x in (-24.3, -2.0, 2.0, 24.3): box('p-terrasse-de-%d' % int(x * 10), x - 0.22, x + 0.22, -31.07, -30.63, 0.0, 1.15, 't-trav', 'jardin', True, 0.02); tour('p-terrasse-vase-%d' % int(x * 10), x, -30.85, 1.15, [(0.1, 0), (0.16, 0.08), (0.24, 0.3), (0.18, 0.42), (0.24, 0.48), (0.0, 0.5)], 't-trav', 'jardin', 16)
action('jardin', 0.0, -30.0, 0, (0, -1))
action('taichi', -20.0, -45.0, 0, (0, -1), clip='taichi')
# piscine : bassin de 22 × 6 m en mosaïque, margelle de travertin, plage en dallage
PX0, PX1, PY0, PY1, PD = -11.0, 11.0, -39.0, -33.0, 1.6
box('p-plage-n', -14.0, 14.0, PY1, -31.0, -0.05, 0.0, 't-dallage', 'jardin', False); box('p-plage-s', -14.0, 14.0, -42.0, PY0, -0.05, 0.0, 't-dallage', 'jardin', False)
box('p-plage-o', -14.0, PX0, PY0, PY1, -0.05, 0.0, 't-dallage', 'jardin', False); box('p-plage-e', PX1, 14.0, PY0, PY1, -0.05, 0.0, 't-dallage', 'jardin', False)
box('p-bassin-fond', PX0, PX1, PY0, PY1, -PD - 0.2, -PD, 't-mosaique', 'jardin', False)
for (a, b_, c, d) in ((PX0, PX1, PY1 - 0.01, PY1), (PX0, PX1, PY0, PY0 + 0.01), (PX0, PX0 + 0.01, PY0, PY1), (PX1 - 0.01, PX1, PY0, PY1)): box('p-bassin-paroi-%d-%d' % (int(a), int(c)), a, b_, c, d, -PD, -0.12, 't-mosaique', 'jardin', False)
for (a, b_, c, d) in ((PX0 - 0.35, PX1 + 0.35, PY1, PY1 + 0.35), (PX0 - 0.35, PX1 + 0.35, PY0 - 0.35, PY0), (PX0 - 0.35, PX0, PY0, PY1), (PX1, PX1 + 0.35, PY0, PY1)): box('p-margelle-%d-%d' % (int(a), int(c)), a, b_, c, d, -0.02, 0.04, 't-trav', 'jardin', False, 0.02)
BOXES.append({'n': 'piscine', 'x0': PX0, 'x1': PX1, 'y0': PY0, 'y1': PY1, 'z0': -PD, 'z1': -0.12, 'eau': True}); EAUX.append({'x0': PX0, 'x1': PX1, 'y0': PY0, 'y1': PY1, 'z': -0.12})
for i, x in enumerate((-9.0, -6.0, 6.0, 9.0)):                      # bains de soleil (plage nord) et serviette pour bronzer
    box('p-transat-%d' % i, x - 0.33, x + 0.33, -32.55, -31.0, 0.22, 0.3, 't-lin2', 'jardin', True, 0.03); box('p-transat-dos-%d' % i, x - 0.33, x + 0.33, -31.35, -31.05, 0.25, 0.7, 't-lin2', 'jardin', False, 0.03)
box('p-serviette', -12.9, -11.1, -41.3, -40.6, 0.0, 0.01, 't-velours-b', 'jardin', False)
action('bronzer', -12.0, -40.95, 0, (0, -1), pose='bed', dh=0.0)
for k, (x, y) in enumerate(((-13.0, -32.0), (13.0, -32.0), (-13.0, -41.0), (13.0, -41.0), (-16.5, -36.5), (16.5, -36.5))): palmier('p-palmier-p%d' % k, x, y, 8.0 + (k % 2) * 1.5, 'jardin', 20 + k)
for (x, y) in ((-14.0, -36.0), (14.0, -36.0)): rond('p-parasol-mat-%d' % int(x), x, y, 0, 2.4, 0.03, 't-chene2', 'jardin'); tour('p-parasol-toile-%d' % int(x), x, y, 2.1, [(1.6, 0), (0.0, 0.45)], 't-lin2', 'jardin', 24, False)
# jardin d'eau persan : canal entre deux rangées de cyprès, parterres de buis, fontaine au fond
box('p-allee-canal-o', -2.4, -0.8, -53.0, -42.0, -0.04, -0.005, 't-gravier', 'jardin', False); box('p-allee-canal-e', 0.8, 2.4, -53.0, -42.0, -0.04, -0.005, 't-gravier', 'jardin', False)
box('p-canal-fond', -0.6, 0.6, -51.0, -43.0, -0.45, -0.35, 't-mosaique', 'jardin', False)
for (a, b_, c, d) in ((-0.8, -0.6, -51.0, -43.0), (0.6, 0.8, -51.0, -43.0), (-0.8, 0.8, -43.2, -43.0), (-0.8, 0.8, -51.0, -50.8)): box('p-canal-bord-%d-%d' % (int(a * 10), int(c)), a, b_, c, d, -0.45, 0.08, 't-trav', 'jardin', False, 0.01)
BOXES.append({'n': 'canal', 'x0': -0.8, 'x1': 0.8, 'y0': -51.0, 'y1': -43.0, 'z0': -0.4, 'z1': 0.08, 'eau': True}); EAUX.append({'x0': -0.6, 'x1': 0.6, 'y0': -51.0, 'y1': -43.0, 'z': -0.08})
fontaine('p-fontaine-fond', 0.0, -52.6, 1.3, 'jardin', 0.0, 1)
for y in (-44.0, -47.0, -50.0, -53.0):
    for x in (-3.4, 3.4): cypres('p-cypres-%d-%d' % (int(x), int(-y)), x, y, 5.5, 0.55, 'jardin')
for sg in (-1, 1):
    for (y0, y1) in ((-46.0, -43.0), (-50.5, -47.5)):
        x0, x1 = sorted((sg * 5.0, sg * 12.0)); haie('p-buis-%d-%d' % (sg, int(-y0)), x0, x1, y0, y1, -0.03, 0.55, 'jardin', taille=0.3)
        box('p-parterre-%d-%d' % (sg, int(-y0)), x0 + 0.3, x1 - 0.3, y0 + 0.3, y1 - 0.3, 0.5, 0.52, 't-gazon', 'jardin', False)
