/* ══ APPAREIL REPRODUCTEUR INTERNE — CYCLE, AXE HORMONAL, ENDOMÈTRE, COL, TROMPES (spec V4, partie A) ══
   Moteur d'état continu (jours simulés), qui tourne même quand l'anatomie n'est pas affichée ; la géométrie ne suit que si elle est construite (22).
   1) AXE HYPOTHALAMO-HYPOPHYSO-OVARIEN : modèle publié de Clark (Harris-Clark) et al. 2003, Bull. Math. Biol. 65(1):157-173 — 13 équations
      différentielles à retard (réserves et sérum de LH et FSH, 9 stades de la masse folliculaire et lutéale), E2, P4 et inhibine en sortie.
      Paramètres et état initial « normal » tels que publiés dans le dépôt public github.com/iurteaga/hmc (clark_params, clark_y_init_normal),
      ajustés par les auteurs sur les moyennes quotidiennes de 33 femmes (McLachlan et al. 1990). Unités : LH, FSH µg/L ; E2 ng/L (= pg/mL) ;
      P4 nmol/L ; inhibine U/L ; temps en jours. Retards : 1 jour (P4 sur la LH), 2 jours (inhibine sur la FSH). Période propre ≈ 29,5-30 jours.
      Rétrocontrôles du modèle : E2 élevé → synthèse massive de LH (pic) ; P4 → freine la synthèse de LH ; inhibine → freine la FSH.
   2) Ce qui DÉCOULE du modèle (correspondances simples, marquées « approx ») : ovulation, follicule dominant, corps jaune, endomètre, glaire,
      règles. Rien n'est un calendrier fixe : tout suit les hormones simulées.
   Sources des plages (vérifiées en ligne) : endomètre (Radiopaedia) règles 1-4 mm, début de phase proliférative 5-7 mm, préovulatoire ≤ 11 mm,
   sécrétoire 7-16 mm ; follicule (Ginther, Baerwald) émergence 6 mm, déviation 10,3-10,5 mm, croissance naturelle 1,42 mm/j, ~7 jours de la
   sélection à l'ovulation, ~40 % < 19 mm la veille de l'ovulation ; glaire : eau jusqu'à 98 % à l'ovulation, pH normal en milieu de cycle 7,0-8,5
   (manuel OMS), la progestérone la raréfie et l'épaissit ; trompes : battement ciliaire humain 5,3 ± 0,2 Hz (Lyons 2002), sans différence
   nette selon la phase dans cette étude (d'autres rapportent E2 ↑, P4 ↓ : réglage « modCils », 0 par défaut).
   Exclusions : seulement la liste d'Aman (vulve, vagin, clitoris, région périanale externe, marge anale, anoderme, canal anal) — rien n'est construit
   dans le vagin ; la portion vaginale du COL (exocol, orifice externe, zone de transformation) fait partie de l'utérus : elle est construite ici. */
const CYCLE_P = { e0: 48.0, e1: 0.1044, e2: 0.1659, e3: 0.2309, p0: 0.0, p1: 0.05, p2: 0.05, h0: 274.28, h1: 0.4064, h2: 0.4613, h3: 2.12,
  V0LH: 1263.4, V1LH: 91000, KmLH: 360, KiLHP: 31.22, kLH: 2.49, cLHP: 0.07, cLHE: 0.0049, nu: 2.5, aLH: 14.0, VFSH: 5700, KiFSHIh: 641.0,
  kFSH: 7.29, cFSHP: 644.0, cFSHE: 0.16, aFSH: 8.21, b: 0.004, c1: 0.0058, c2: 0.048, c3: 0.004, c4: 0.0061, c5: 1.2655, d1: 0.6715, d2: 0.7048,
  k1: 0.6876, k2: 0.69, k3: 0.6891, k4: 0.7093, alpha: 0.7736, beta: 0.1566, gamma: 0.0202, dP: 1.0, dIh: 2.0 };
const CYCLE_Y0 = [310.7140461, 24.75180436, 68.76112635, 126.8305866, 21.30326298, 52.78719631, 5.24417213, 8.79201709, 8.30445466, 12.7550356, 26.46809809, 56.68039042, 102.9323093];
const CYCLE_VARS = ['LH_reserve', 'LH', 'FSH_reserve', 'FSH', 'RcF', 'SeF', 'PrF', 'Sc1', 'Sc2', 'Lut1', 'Lut2', 'Lut3', 'Lut4'];
const CYCLE_UNITES = { LH: 'µg/L', FSH: 'µg/L', E2: 'ng/L', P4: 'nmol/L', Ih: 'U/L', temps: 'jours', endometre: 'mm (deux feuillets, mesure échographique)', follicule: 'mm (diamètre)' };
/* réglages individualisables (« approx » = choix de simulation, pas une mesure) */
const CYCLE_R = {
  ovuDelai: { v: 0.6, u: 'j', src: 'approx : ovulation peu après le pic de LH (ordre de grandeur d’une demi-journée)' },
  regles: { v: 4, u: 'j', src: 'approx (règles de 2 à 7 jours selon les femmes)' },
  p4Luteal: { v: 15, u: 'nmol/L', src: 'approx : seuil « corps jaune actif »' }, p4Retrait: { v: 8, u: 'nmol/L', src: 'approx : chute de P4 qui déclenche les règles' },
  mSel: { v: 300, u: 'masse du modèle', src: 'approx : seuil calé pour ~7 j entre sélection et ovulation (publié : 7,16 j)' },
  croissance: { v: 1.42, u: 'mm/j', src: 'Baerwald : 1,42 ± 0,05 mm/j en cycle naturel' },
  gE: { v: 1.8, u: 'mm/j', src: 'approx, calé sur les plages échographiques' }, gS: { v: 0.6, u: 'mm/j', src: 'approx (œdème sécrétoire)' },
  endoMaxP: { v: 12, u: 'mm' }, endoMaxS: { v: 14, u: 'mm' }, endoBase: { v: 2, u: 'mm', src: 'couche basale (règles 1-4 mm)' }, tauRegles: { v: 0.8, u: 'j' },
  antraux: { v: 6, u: 'par ovaire', src: 'approx (compte de follicules antraux, varie avec l’âge)' },
  modCils: { v: 0, u: '', src: '0 = battement ciliaire constant (Lyons 2002) ; >0 = effet E2/P4 rapporté ailleurs' },
  crampes: { v: 0.2, u: '0-1', src: 'approx, individuel : gêne pelvienne des deux premiers jours de règles' },
  douleurOvu: { v: 0.1, u: '0-1', src: 'approx, individuel : douleur d’ovulation (inconstante)' },
  vitesse: { v: 1, u: 'jour simulé par jour réel' } };
const CYCLE_H = 0.01, CYCLE_NP = Math.round(CYCLE_P.dP / CYCLE_H), CYCLE_NI = Math.round(CYCLE_P.dIh / CYCLE_H), CYCLE_NB = 256;
const CYCLE = { y: new Float64Array(CYCLE_Y0), t: 0, i: 0, p4h: new Float64Array(CYCLE_NB), ihh: new Float64Array(CYCLE_NB), acc: 0, pret: false,
  lh1: 0, lh2: 0, tSel: null, tPicLH: -99, ovuPrevue: null, tOvu: -99, cote: 'D', haut: false, tRegles: -99, nCycles: 0, histo: [],
  endo: 6, domD: 0, domOvu: 0, clD: 0, clCote: null, albicans: [], ovo: null, tSauve: 0, geo: null, ms: 0, graine: 1, journal: [] };
function cycleH(y) {   // sorties ovariennes du modèle (combinaisons linéaires publiées)
  const P = CYCLE_P; return { E2: P.e0 + P.e1 * y[5] + P.e2 * y[6] + P.e3 * y[12], P4: P.p0 + P.p1 * y[11] + P.p2 * y[12], Ih: P.h0 + P.h1 * y[6] + P.h2 * y[11] + P.h3 * y[12] };
}
function cycleF(y, P4d, Ihd, d) {
  const P = CYCLE_P, h = cycleH(y), E2 = h.E2, P4 = h.P4, LH = Math.max(0, y[1]), FSH = Math.max(0, y[3]), E8 = Math.pow(E2, 8);
  d[0] = (P.V0LH + P.V1LH * E8 / (Math.pow(P.KmLH, 8) + E8)) / (1 + P4d / P.KiLHP) - P.kLH * (1 + P.cLHP * P4) * y[0] / (1 + P.cLHE * E2);
  d[1] = P.kLH * (1 + P.cLHP * P4) * y[0] / (P.nu * (1 + P.cLHE * E2)) - P.aLH * y[1];
  d[2] = P.VFSH / (1 + Ihd / P.KiFSHIh) - P.kFSH * (1 + P.cFSHP * P4) * y[2] / (1 + P.cFSHE * E2 * E2);
  d[3] = P.kFSH * (1 + P.cFSHP * P4) * y[2] / (P.nu * (1 + P.cFSHE * E2 * E2)) - P.aFSH * y[3];
  const la = Math.pow(LH, P.alpha), lb = Math.pow(LH, P.beta), lg = Math.pow(LH, P.gamma);
  d[4] = P.b * FSH + (P.c1 * FSH - P.c2 * la) * y[4];
  d[5] = P.c2 * la * y[4] + (P.c3 * lb - P.c4 * LH) * y[5];
  d[6] = P.c4 * LH * y[5] - P.c5 * lg * y[6];
  d[7] = P.c5 * lg * y[6] - P.d1 * y[7];
  d[8] = P.d1 * y[7] - P.d2 * y[8];
  d[9] = P.d2 * y[8] - P.k1 * y[9];
  d[10] = P.k1 * y[9] - P.k2 * y[10];
  d[11] = P.k2 * y[10] - P.k3 * y[11];
  d[12] = P.k3 * y[11] - P.k4 * y[12];
}
const _cK = [0, 1, 2, 3].map(() => new Float64Array(13)), _cT = new Float64Array(13);
const cycleSm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function cycleAlea() { CYCLE.graine = (CYCLE.graine * 16807) % 2147483647; return (CYCLE.graine - 1) / 2147483646; }
/* un pas d'intégration (Runge-Kutta 4, h = 0,01 jour) puis les conséquences : ovulation, corps jaune, règles, endomètre, follicule, glaire */
function cyclePas() {
  const C = CYCLE, h = CYCLE_H, y = C.y, iP = (C.i - CYCLE_NP + CYCLE_NB * 4) % CYCLE_NB, iI = (C.i - CYCLE_NI + CYCLE_NB * 4) % CYCLE_NB;
  const P4d = C.i >= CYCLE_NP ? C.p4h[iP] : cycleH(y).P4, Ihd = C.i >= CYCLE_NI ? C.ihh[iI] : cycleH(y).Ih;   // histoire constante au départ (comme dde23)
  const K = _cK, T = _cT;
  cycleF(y, P4d, Ihd, K[0]); for (let k = 0; k < 13; k++) T[k] = y[k] + h / 2 * K[0][k];
  cycleF(T, P4d, Ihd, K[1]); for (let k = 0; k < 13; k++) T[k] = y[k] + h / 2 * K[1][k];
  cycleF(T, P4d, Ihd, K[2]); for (let k = 0; k < 13; k++) T[k] = y[k] + h * K[2][k];
  cycleF(T, P4d, Ihd, K[3]); for (let k = 0; k < 13; k++) y[k] = Math.max(0, y[k] + h / 6 * (K[0][k] + 2 * K[1][k] + 2 * K[2][k] + K[3][k]));
  C.t += h; C.i++; const H = cycleH(y), j = C.i % CYCLE_NB; C.p4h[j] = H.P4; C.ihh[j] = H.Ih;
  const R = CYCLE_R, LH = y[1];
  // pic de LH (pic préovulatoire) → ovulation programmée peu après
  if (C.lh1 > C.lh2 && C.lh1 >= LH && C.lh1 > 150 && C.t - C.tPicLH > 15) { C.tPicLH = C.t - h; C.ovuPrevue = C.tPicLH + R.ovuDelai.v; }
  C.lh2 = C.lh1; C.lh1 = LH;
  // follicule dominant : la SÉLECTION vient du modèle (masse folliculaire SeF + PrF qui franchit un seuil sous FSH) ; la taille suit la cinétique
  // publiée (Ginther, Baerwald) : émergence à 6 mm, croissance commune ~3 j jusqu'à 10,3 mm (déviation), puis 1,42 mm/j jusqu'à l'ovulation
  // (vitesse modulée par la FSH du modèle, ±30 %) — l'ovulation, elle, reste déclenchée par le pic de LH du modèle.
  const M = y[5] + y[6];
  if (C.tOvu < C.tRegles && C.tRegles > 0) {
    if (C.tSel === null && M > R.mSel.v) C.tSel = C.t;
    const v = R.croissance.v * Math.min(1.3, Math.max(0.7, y[3] / 170));
    if (C.tSel !== null) C.domD = Math.min(30, (C.domD > 0 ? C.domD : 10.3) + v * h);
    else if (M > R.mSel.v * 0.45) C.domD = C.domD > 0 ? Math.min(10.3, C.domD + v * h) : 6; else C.domD = 0;
  } else C.domD = 0;
  if (C.ovuPrevue !== null && C.t >= C.ovuPrevue) {   // OVULATION : le follicule rompu devient corps jaune ; l'ovocyte part dans la trompe
    C.ovuPrevue = null; C.tOvu = C.t; C.domOvu = C.domD || C.domOvu; C.domD = 0;
    if (C.clCote) { C.albicans.push({ cote: C.clCote, t: C.t, u: cycleAlea() }); if (C.albicans.length > 3) C.albicans.shift(); }
    C.clCote = C.cote; C.ovo = { cote: C.cote, t0: C.t, pos: 1 };
    C.journal.push({ ev: 'ovulation', t: +C.t.toFixed(2), cote: C.cote, follicule_mm: +C.domOvu.toFixed(1) }); if (C.journal.length > 20) C.journal.shift();
  }
  const L = y[9] + y[10] + y[11] + y[12];
  C.clD = C.clCote ? 22 * Math.cbrt(Math.min(1.2, L / 2240)) : 0;   // corps jaune : diamètre tiré de la masse lutéale du modèle — approx (pic ~ 2 cm)
  // règles : chute de la progestérone après une phase lutéale
  if (H.P4 > R.p4Luteal.v) C.haut = true;
  if (C.haut && H.P4 < R.p4Retrait.v) {
    C.haut = false; if (C.tRegles > 0) { C.histo.push(+(C.t - C.tRegles).toFixed(2)); if (C.histo.length > 12) C.histo.shift(); }
    C.tRegles = C.t; C.nCycles++; C.tSel = null; C.domD = 0; C.cote = cycleAlea() < 0.5 ? 'G' : 'D';   // côté de la prochaine ovulation : au hasard — approx
    C.journal.push({ ev: 'règles', t: +C.t.toFixed(2) }); if (C.journal.length > 20) C.journal.shift();
  }
  // endomètre (mm) : desquamation pendant les règles, prolifération sous E2, freinée par P4, épaississement sécrétoire sous P4 — approx calé
  const enR = C.t - C.tRegles < R.regles.v;
  const dE = enR ? -(C.endo - R.endoBase.v) / R.tauRegles.v
    : R.gE.v * H.E2 / 100 * (1 - C.endo / R.endoMaxP.v) / (1 + H.P4 / 8) + R.gS.v * H.P4 / (H.P4 + 15) * (1 - C.endo / R.endoMaxS.v);
  C.endo = Math.max(1, C.endo + h * dE);
  // ovocyte : transport tubaire (~3-4 jours jusqu'à l'utérus) ; viable ~1 jour — approx
  if (C.ovo) { C.ovo.pos = Math.max(0, 1 - (C.t - C.ovo.t0) / 3.5); if (C.t - C.ovo.t0 > 4) C.ovo = null; }
}
function cycleGlaire(H) {   // glaire cervicale : qualité « œstrogénique » q (E2 ↑) éteinte par la progestérone
  const sE = 1 / (1 + Math.exp(-(H.E2 - 180) / 30)), r = (H.P4 / 12) * (H.P4 / 12), sP = r / (1 + r), q = Math.min(1, sE * (1 - sP) / 0.78);   // 0,78 : pic du produit sur le cycle stable du modèle → q = 1 au pic
  return { qualite: +q.toFixed(3), eau_pct: +(92 + 6 * q).toFixed(1), pH: +(6.4 + 1.4 * q).toFixed(2), filance_cm: +(1 + 9 * q).toFixed(1),
    viscosite_rel: +(1 / (0.15 + q)).toFixed(2), volume_rel: +(0.2 + 0.8 * q).toFixed(2),
    source: 'eau max 98 % à l’ovulation et pH 7,0-8,5 en milieu de cycle [R] ; correspondance continue avec E2/P4 [approx]' };
}
function cycleAvancer(jours) {   // fait avancer la simulation (rattrapage d'absence, essais) — coût ~ 1 ms par 10 jours
  const n = Math.max(0, Math.round(jours / CYCLE_H)); for (let k = 0; k < n; k++) cyclePas(); return n;
}
function cycleJour() { return CYCLE.tRegles > 0 ? Math.floor(CYCLE.t - CYCLE.tRegles) + 1 : null; }
function cyclePhase() {
  const C = CYCLE, j = C.t - C.tRegles;
  if (C.tRegles > 0 && j < CYCLE_R.regles.v) return 'menstruelle';
  if (C.ovuPrevue !== null || (C.t - C.tOvu < 1 && C.tOvu > C.tRegles)) return 'ovulatoire';
  if (C.tOvu > C.tRegles) return 'lutéale (sécrétoire)';
  return 'folliculaire (proliférative)';
}
/* GnRH : la sécrétion portale n'est pas mesurable chez la femme ; sa fréquence se déduit des pulses de LH (marqueur indirect).
   Phase folliculaire : environ 1 pulse par heure (Marshall et al.) ; fréquence inchangée au pic de mi-cycle (Hall et al. 1994) ;
   phase lutéale : ralentissement progressif de 15,2 pulses / 24 h (début) à 8,4 (fin) (Filicori, Butler et Crowley 1984), lié à la durée
   d'exposition à la progestérone. Interpolation linéaire entre le 2e et le 12e jour après l'ovulation (approx). */
function cycleGnRH() {
  const C = CYCLE, lut = C.tOvu > C.tRegles && C.tOvu > 0 && C.t >= C.tOvu, dpo = lut ? C.t - C.tOvu : 0;
  const f = lut ? 15.2 - 6.8 * Math.max(0, Math.min(1, (dpo - 2) / 10)) : 24;
  return { pulses_24h: +f.toFixed(1), intervalle_min: Math.round(1440 / f), phase: lut ? 'lutéale (ralentie par la progestérone)' : 'folliculaire / ovulatoire', methode: 'déduite des pulses de LH (marqueur indirect)' };
}
function cycleEtat() {
  const C = CYCLE, H = cycleH(C.y), lng = C.histo.length ? C.histo.reduce((a, b) => a + b, 0) / C.histo.length : null;
  const cils = 5.3 * (1 + CYCLE_R.modCils.v * (0.15 * cycleSm(100, 300, H.E2) - 0.2 * cycleSm(10, 40, H.P4)));
  return { jour: cycleJour(), phase: cyclePhase(), t_jours: +C.t.toFixed(2), duree_moyenne_j: lng && +lng.toFixed(1),
    hormones: { GnRH: cycleGnRH(), LH: +C.y[1].toFixed(1), FSH: +C.y[3].toFixed(1), E2: +H.E2.toFixed(1), P4: +H.P4.toFixed(2), Ih: +H.Ih.toFixed(0), unites: CYCLE_UNITES },
    follicule_dominant_mm: C.domD ? +C.domD.toFixed(1) : 0, ovulation_cote: C.cote === 'G' ? 'gauche' : 'droit', dernier_follicule_ovule_mm: +C.domOvu.toFixed(1),
    corps_jaune_mm: +C.clD.toFixed(1), corps_blancs: C.albicans.length, endometre_mm: +C.endo.toFixed(1), glaire: cycleGlaire(H),
    uterus: { ondes_par_min: PERI.e ? +PERI.e.f.toFixed(2) : null, part_col_vers_fond: PERI.e ? +PERI.e.pCF.toFixed(2) : null, amplitude_rel: PERI.e ? +PERI.e.amp.toFixed(2) : null, ondes_en_cours: PERI.ondes.length },
    perfusion: perfusion(), circulation: circEtat(),
    trompes: { contraction_amplitude_rel: PERI.e ? +PERI.e.trompeAmp.toFixed(2) : null, battement_ciliaire_Hz: +cils.toFixed(2), ovocyte: C.ovo ? { cote: C.ovo.cote, position_0uterus_1pavillon: +C.ovo.pos.toFixed(2), age_h: +((C.t - C.ovo.t0) * 24).toFixed(0) } : null },
    cycles: C.nCycles, ms: +C.ms.toFixed(3) };
}
function cyclePhrase() {
  if (!CYCLE.pret || !CYCLE.tRegles) return '';
  const e = cycleEtat(), g = e.glaire;
  return 'Ton cycle (simulé, hormones réelles du modèle) : jour ' + e.jour + ', phase ' + e.phase
    + (e.follicule_dominant_mm > 9 ? ' ; follicule dominant ' + Math.round(e.follicule_dominant_mm) + ' mm (ovaire ' + e.ovulation_cote + ')' : '')
    + (e.corps_jaune_mm > 8 && e.phase.startsWith('lut') ? ' ; corps jaune actif' : '') + ' ; endomètre ' + e.endometre_mm.toFixed(0) + ' mm'
    + (g.qualite > 0.5 ? ' ; glaire claire et filante' : '') + (e.phase === 'menstruelle' ? ' ; règles' : '') + '.';
}
function cycleTexte() {
  const e = cycleEtat(), h = e.hormones, g = e.glaire;
  return 'Mon cycle (simulation, modèle Clark et al. 2003) :\n• jour ' + e.jour + ', phase ' + e.phase + (e.duree_moyenne_j ? ' — cycles de ' + e.duree_moyenne_j + ' jours en moyenne' : '')
    + '\n• hormones : LH ' + h.LH + ' µg/L, FSH ' + h.FSH + ' µg/L, œstradiol ' + h.E2 + ' ng/L, progestérone ' + h.P4 + ' nmol/L, inhibine ' + h.Ih + ' U/L'
    + '\n• ovaires : ' + (e.follicule_dominant_mm > 9 ? 'follicule dominant ' + e.follicule_dominant_mm + ' mm (côté ' + e.ovulation_cote + ')' : 'pas de follicule dominant en ce moment')
    + (e.corps_jaune_mm > 3 ? ' ; corps jaune ' + e.corps_jaune_mm + ' mm' : '')
    + '\n• endomètre ' + e.endometre_mm + ' mm ; glaire : eau ' + g.eau_pct + ' %, pH ' + g.pH + ', filance ' + g.filance_cm + ' cm'
    + (e.uterus.ondes_par_min ? '\n• utérus : ' + e.uterus.ondes_par_min + ' ondes/min, ' + Math.round(e.uterus.part_col_vers_fond * 100) + ' % du col vers le fond ; artère utérine IP ' + e.perfusion.IP_uterine : '')
    + '\n• circulation : artère utérine ' + e.circulation.uterine_par_artere.debit_mL_min + ' mL/min (×2), IP ' + e.circulation.uterine_par_artere.IP + ', ' + e.circulation.uterine_par_artere.vitesse_moy_cm_s + ' cm/s, pouls ' + e.circulation.frequence_cardiaque + '/min ; bassin : artère ' + e.circulation.bassin.arteriel_moyen_mmHg + ' mmHg, veine ' + e.circulation.bassin.veineux_mmHg + ' mmHg'
    + '\n• trompes : cils ' + e.trompes.battement_ciliaire_Hz + ' Hz' + (e.trompes.ovocyte ? ' ; ovocyte en route (' + e.trompes.ovocyte.age_h + ' h)' : '');
}
function cycleSauver() {
  try { const C = CYCLE; store.set('aiko.cycle', JSON.stringify({ v: 1, tr: Date.now(), y: Array.from(C.y), t: C.t, i: C.i, p4h: Array.from(C.p4h, (v) => +v.toFixed(4)), ihh: Array.from(C.ihh, (v) => +v.toFixed(2)),
    s: { lh1: C.lh1, lh2: C.lh2, tSel: C.tSel, domD: C.domD, tPicLH: C.tPicLH, ovuPrevue: C.ovuPrevue, tOvu: C.tOvu, cote: C.cote, haut: C.haut, tRegles: C.tRegles, nCycles: C.nCycles, histo: C.histo, endo: C.endo,
      domOvu: C.domOvu, clCote: C.clCote, albicans: C.albicans, ovo: C.ovo, graine: C.graine, journal: C.journal } })); C.tSauve = 0; } catch (_) {}
}
function cycleCharger() {
  const C = CYCLE; let s = null; try { s = JSON.parse(store.get('aiko.cycle', 'null')); } catch (_) {}
  if (s && s.v === 1 && s.y && s.y.length === 13) {
    C.y.set(s.y); C.t = s.t; C.i = s.i; C.p4h.set(s.p4h); C.ihh.set(s.ihh); Object.assign(C, s.s);
    const abs = Math.max(0, (Date.now() - s.tr) / 86400000) * CYCLE_R.vitesse.v; cycleAvancer(Math.min(120, abs));   // l'absence est vécue (plafond 120 jours)
  } else {   // première fois : on part de l'état « normal » publié et on laisse le modèle rejoindre son cycle stable, puis un jour au hasard
    C.graine = 1 + Math.floor(Math.random() * 2147483000); cycleAvancer(125 + 30 * cycleAlea());
  }
  C.pret = true; cycleSauver();
}
/* ── CONTRACTIONS : péristaltisme de l'utérus (zone jonctionnelle, sous l'endomètre) et motricité des trompes ── temps réel (secondes), même si le cycle est accéléré
   Fréquence (ciné-IRM, femmes témoins) : 2,44 ondes / 2 min en périovulatoire, 0,91 / 2 min en phase lutéale ; direction (Kunz, Leyendecker ; ciné-IRM) :
   col → fond surtout en périovulatoire (~76 %), fond → col pendant les règles (~65 %, expulsion), sans dominance nette ailleurs ; amplitude plus forte aux
   règles, plus faible sous progestérone. Trompes : la progestérone freine surtout l'amplitude (Zhang 2022) ; aucune fréquence humaine in vivo trouvée :
   valeur de simulation à régler. Perfusion : index de pulsatilité (IP) de l'artère utérine maximal au 1er jour des règles (~3,1-3,2), il baisse pendant le
   premier tiers du cycle (~2) puis remonte (Guedes-Martins 2015, Lund) ; IP ovarien plus bas du côté du corps jaune (phase lutéale). */
const CYCLE_CTR = { regles: { f: 0.8, pCF: 0.35, src: 'approx (fréquence) ; direction 65 % fond→col (ciné-IRM)' }, ovu: { f: 1.22, pCF: 0.76, src: 'ciné-IRM témoins 2,44/2 min ; 76 % col→fond' },
  luteal: { f: 0.46, src: 'ciné-IRM témoins 0,91/2 min' }, traversee: { v: 10, u: 's', src: 'approx' }, creux: { v: 0.25, src: 'approx : amincissement local de l’endomètre au passage de l’onde' },
  tFreq: { v: 6, u: '/min', src: 'valeur de simulation : pas de mesure humaine in vivo trouvée' } };
const PERI = { ondes: [], n: 0, nCF: 0, graine: 12345, tAcc: 0, tPhase: 0, contrT: 0 };
function periAlea() { PERI.graine = (PERI.graine * 16807) % 2147483647; return (PERI.graine - 1) / 2147483646; }
function periEtat() {   // fréquence, direction, amplitude des ondes selon l'état hormonal du moment
  const C = CYCLE, H = cycleH(C.y), q = cycleGlaire(H).qualite, r = (H.P4 / 12) * (H.P4 / 12), sP = r / (1 + r), regles = C.tRegles > 0 && C.t - C.tRegles < CYCLE_R.regles.v;
  const f = regles ? CYCLE_CTR.regles.f : CYCLE_CTR.luteal.f + (CYCLE_CTR.ovu.f - CYCLE_CTR.luteal.f) * q;
  const pCF = regles ? CYCLE_CTR.regles.pCF : 0.5 + (CYCLE_CTR.ovu.pCF - 0.5) * q, amp = regles ? 1 : 0.65 * (1 - 0.55 * sP) + 0.15 * q;
  return { f, pCF, amp, regles, trompeAmp: 1 - 0.6 * sP };
}
function periTick(dt) {   // processus de Poisson (graine fixe : reproductible) ; chaque onde parcourt la cavité en ~10 s
  const E = periEtat(); PERI.e = E;
  if (periAlea() < E.f / 60 * dt) { const cf = periAlea() < E.pCF; PERI.ondes.push({ t: 0, cf, amp: E.amp * (0.8 + 0.4 * periAlea()) }); PERI.n++; if (cf) PERI.nCF++; }
  for (const o of PERI.ondes) o.t += dt / CYCLE_CTR.traversee.v;
  PERI.ondes = PERI.ondes.filter((o) => o.t < 1.2);
  PERI.contrT += dt * CYCLE_CTR.tFreq.v / 60;
}
function perfusion() {
  const C = CYCLE, jour = C.tRegles > 0 ? C.t - C.tRegles : 0, L = C.histo.length ? C.histo.reduce((a, b) => a + b, 0) / C.histo.length : 29.5, u = jour / L;
  const forme = u < 1 / 3 ? 1 - u * 3 : (u - 1 / 3) * 1.5, ipU = 2.0 + 1.15 * Math.min(1, Math.max(0, forme));
  const y = C.y, act = Math.min(1, (y[9] + y[10] + y[11] + y[12]) / 2240), resCJ = 1 - 0.3 * act;
  return { IP_uterine: +ipU.toFixed(2), resistance_ovarienne_rel: { G: C.clCote === 'G' ? +resCJ.toFixed(2) : 1, D: C.clCote === 'D' ? +resCJ.toFixed(2) : 1 },
    source: 'IP utérin : maximum ~3,1-3,2 au 1er jour des règles, creux ~2 au premier tiers, remontée ensuite [R] ; forme linéaire [approx] ; côté du corps jaune : résistance plus basse [R], ampleur [approx]' };
}
/* ── géométrie : portion vaginale du col, franges des trompes, follicules, corps jaune, corps blancs, épaisseur de l'endomètre ── */
function cycleConstruire() {
  const G = ANAT.groupe, MM = ANAT_MM, k = ANAT_P.echelle, V = (x, y, z) => new THREE.Vector3(x / MM, y / MM, z / MM), geo = { ovaires: {}, frange: [] };
  const mat = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.55, metalness: 0, side: THREE.DoubleSide }, o || {}));
  const add = (nom, g, m, meta) => { const o = new THREE.Mesh(g, m); o.name = nom; o.renderOrder = m.transparent ? 2 : 1; o.userData.anat = Object.assign({ type: 'fixe', commande: 'passif', cat: 'organe' }, meta || {}); G.add(o); return o; };
  // COL : portion vaginale (exocol), prolongement du col supravaginal de 22 le long de son axe ; orifice externe ; zone de transformation (couleurs)
  const p0 = new THREE.Vector3(0, 247, -62), ax = p0.clone().sub(new THREE.Vector3(0, 266, -55)).normalize(), Lp = 15 * k, r0 = 16, recouv = 3;   // départ 3 mm dans le col supravaginal (pas de couture visible)
  const pts = [0, 0.33, 0.66, 1].map((u) => p0.clone().addScaledVector(ax, -recouv + (Lp + recouv) * u).toArray()), courbe = anatCourbe(pts);
  const uR = recouv / (Lp + recouv), rP = (u) => u < uR * 0.5 ? r0 - 1 + 1.08 * u / (uR * 0.5) : u < uR ? r0 + 0.08 : u < 0.5 ? r0 : r0 * Math.sqrt(Math.max(0.0009, 1 - Math.pow((u - 0.5) / 0.5, 2)));   // recouvre la dernière rangée du col supravaginal (ombrage du bord) : couture invisible
  const gP = anatTubeFerme(courbe, rP, 30, 32, () => 1), Pp = gP.attributes.position, tip = p0.clone().addScaledVector(ax, Lp).divideScalar(MM), col = [];
  const rOs = 2.5 * k / MM, rZT = 6 * k / MM, c = new THREE.Color();
  for (let i = 0; i < Pp.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(Pp, i), d = v.distanceTo(tip);
    if (d < rOs) c.set(0x5a1f26); else if (d < rZT - 0.6 * k / MM) c.set(0xc8656c); else if (d < rZT + 0.6 * k / MM) c.set(0xd98a8a); else c.set(0xe9b3ad); col.push(c.r, c.g, c.b); }
  gP.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const portio = add('COL_PORTION_VAGINALE', gP, mat(0xffffff, { vertexColors: true, roughness: 0.45 }));
  portio.userData.anat.note = 'exocol (épithélium malpighien, rose pâle), orifice externe (rond, 2,5 mm — parité non supposée), zone de transformation à ~6 mm de l’orifice [approx, varie avec l’âge et les hormones] ; longueur 1,5 cm [approx]';
  const can0 = new THREE.Vector3(0, 247, -62).addScaledVector(ax, -2), canC = anatCourbe([can0.toArray(), p0.clone().addScaledVector(ax, Lp * 0.5).toArray(), p0.clone().addScaledVector(ax, Lp - 0.8).toArray()]);
  add('COL_CANAL_ENDOCERVICAL_INFERIEUR', anatTubeFerme(canC, () => 1.4 * k, 12, 12, () => 0.7), mat(0xb5525a, { roughness: 0.4 }));
  const U = G.getObjectByName('UTERUS'); if (U) U.userData.anat.note = 'myomètre ; col : partie supravaginale (22) + portion vaginale (22b, COL_PORTION_VAGINALE) ; culs-de-sac du vagin : non construits (vagin exclu)';
  // TROMPES : régions (proportions approx d'une trompe de 10-12 cm) et franges du pavillon, une frange ovarienne jusqu'à l'ovaire
  for (const s of [1, -1]) {
    const S = s > 0 ? 'G' : 'D', T = G.getObjectByName('TROMPE_' + S); if (T) T.userData.anat.regions = { intramurale: [0, 0.08], isthme: [0.08, 0.35], ampoule: [0.35, 0.85], infundibulum: [0.85, 1], source: 'approx (isthme 2-3 cm, ampoule 5-8 cm)' };
    const bout = new THREE.Vector3(s * 76, 293, -64), dirB = bout.clone().sub(new THREE.Vector3(s * 86, 304, -58)).normalize(), ov = new THREE.Vector3(s * 68, 300, -50);
    const w = new THREE.Vector3(0, 0, 1).cross(dirB).normalize(), w2 = dirB.clone().cross(w).normalize();
    for (let f = 0; f < 9; f++) {
      const a = (f / 9) * Math.PI * 2, rad = w.clone().multiplyScalar(Math.cos(a)).addScaledVector(w2, Math.sin(a)), L = (f === 0 ? 0 : 7 + 3 * ((f * 37) % 5) / 4) * k;
      let p1 = bout.clone().addScaledVector(rad, 4 * k), p2, p3;
      if (f === 0) { p2 = bout.clone().lerp(ov, 0.5).addScaledVector(rad, 2); p3 = ov.clone().addScaledVector(bout.clone().sub(ov).normalize(), 11); }   // frange ovarienne
      else { p2 = p1.clone().addScaledVector(dirB, L * 0.5).addScaledVector(rad, L * 0.35); p3 = p1.clone().addScaledVector(dirB, L).addScaledVector(rad, L * 0.55); }
      geo.frange.push(add('FRANGE_TROMPE_' + S + '_' + f, anatTube(anatCourbe([bout.toArray(), p1.toArray(), p2.toArray(), p3.toArray()]), (t) => (f === 0 ? 1.6 : 1.3) * k * (1 - 0.55 * t), 14, 8), mat(0xe39a9a, { roughness: 0.5 })));
    }
  }
  // OVAIRES : follicules antraux (petits), follicule dominant (bombé en surface, côté de l'ovulation), corps jaune, corps blancs
  const mFol = mat(0xf3e7b0, { transparent: true, opacity: 0.6, depthWrite: false, roughness: 0.2 }), mCJ = mat(0xe3a62f, { roughness: 0.6 }), mCB = mat(0xf2efe6, { roughness: 0.8 });
  const sph = new THREE.SphereGeometry(1, 20, 14);
  for (const s of [1, -1]) {
    const S = s > 0 ? 'G' : 'D', c0 = new THREE.Vector3(s * 68, 300, -50), rr = new THREE.Vector3(11.5, 17, 11), rx = 0.35, rz = s * 0.25;
    const surf = (dx, dy, dz, f) => new THREE.Vector3(dx, dy, dz).normalize().multiply(rr).multiplyScalar(f).applyAxisAngle(new THREE.Vector3(1, 0, 0), rx).applyAxisAngle(new THREE.Vector3(0, 0, 1), rz).add(c0);
    const O = { antraux: [], centre: c0, dom: null, cj: null, cb: [] };
    for (let a = 0; a < CYCLE_R.antraux.v; a++) { const u = a / CYCLE_R.antraux.v * Math.PI * 2, p = surf(Math.cos(u) * 0.8 + s * 0.3, Math.sin(u), 0.5 * Math.cos(3 * u), 0.72);
      const m = add('FOLLICULE_ANTRAL_' + S + '_' + a, sph, mFol, { cat: 'organe', stade: 'antral (2-9 mm)' }); m.position.copy(p).divideScalar(MM); m.userData.base = (2.5 + 4 * (((a * 53) % 7) / 6)) * k; O.antraux.push(m); }
    const pDom = surf(s * 1, 0.2, -0.3, 1.0); O.dom = add('FOLLICULE_DOMINANT_' + S, sph, mFol, { stade: 'dominant → préovulatoire' }); O.dom.userData.p = pDom;
    O.domDir = pDom.clone().sub(c0).normalize();
    O.cj = add('CORPS_JAUNE_' + S, sph, mCJ, { stade: 'corps jaune' }); O.cj.userData.p = surf(s * 0.9, -0.1, -0.4, 0.95);
    for (let b = 0; b < 3; b++) { const m = add('CORPS_BLANC_' + S + '_' + b, sph, mCB, { stade: 'corps blanc (cicatrice)' }); m.userData.p = surf(s * 0.5 - 0.3 * b, 0.6 - 0.5 * b, 0.6, 0.8); m.visible = false; O.cb.push(m); }
    geo.ovaires[S] = O;
  }
  // endomètre : positions de repos (épaisseur de 22) pour la mise à l'échelle
  const E = G.getObjectByName('UTERUS_ENDOMETRE_CAVITE');
  if (E) { const P = E.geometry.attributes.position, n = 41, nR1 = 25, rings = []; geo.endoRepos = Float32Array.from(P.array);
    for (let i = 0; i < n; i++) { const cc = new THREE.Vector3(); for (let j = 0; j < 24; j++) cc.add(new THREE.Vector3().fromBufferAttribute(P, i * nR1 + j)); cc.divideScalar(24);
      const N = new THREE.Vector3().fromBufferAttribute(P, i * nR1).sub(cc); rings.push({ c: cc, N: N.clone().normalize(), demi: N.length() }); }
    geo.endo = E; geo.rings = rings; geo.endoRef = 3.6; geo.endoAff = -1; }
  try { geo.circulation = circConstruire(G); } catch (e) { console.warn('[Aiko] circulation', e); }
  CYCLE.geo = geo; cycleGeometrie(true);
}
function cycleGeometrie(force) {
  const g = CYCLE.geo, C = CYCLE, MM = ANAT_MM, k = ANAT_P.echelle; if (!g) return;
  const ondes = PERI.ondes.length > 0 || g.ondesAff;
  if (g.endo && (force || ondes || Math.abs(C.endo - g.endoAff) > 0.05)) {   // épaisseur de l'endomètre (deux feuillets) + creux des ondes péristaltiques qui la parcourent
    const P = g.endo.geometry.attributes.position, A = P.array, R = g.endoRepos, f0 = C.endo / g.endoRef, v = new THREE.Vector3();
    for (let i = 0; i < 41; i++) { const r = g.rings[i], x = i / 40; let creux = 0; for (const o of PERI.ondes) { const pos = o.cf ? o.t : 1 - o.t, d = (x - pos) / 0.1; creux += CYCLE_CTR.creux.v * o.amp * Math.exp(-d * d); }
      const f = f0 * Math.max(0.5, 1 - creux); for (let j = 0; j < 25; j++) { const q = (i * 25 + j) * 3; v.set(R[q], R[q + 1], R[q + 2]).sub(r.c); const dn = v.dot(r.N);
      A[q] = R[q] + r.N.x * dn * (f - 1); A[q + 1] = R[q + 1] + r.N.y * dn * (f - 1); A[q + 2] = R[q + 2] + r.N.z * dn * (f - 1); } }
    P.needsUpdate = true; g.endo.geometry.computeVertexNormals(); g.endo.geometry.computeBoundingSphere(); g.endoAff = C.endo; g.ondesAff = PERI.ondes.length > 0;
    const ma = g.endo.userData.anat; if (ma && ma.repos && ma.repos.length === A.length) ma.repos.set(A);   // structure « fixe » : sa référence de repos est l'état du cycle (le moteur de déformation de 22 ne la bouge pas)
  }
  const H = cycleH(C.y), fsh = Math.min(1.3, Math.max(0.7, C.y[3] / 150));
  for (const S of ['G', 'D']) {
    const O = g.ovaires[S]; if (!O) continue;
    for (const m of O.antraux) m.scale.setScalar(m.userData.base * fsh / 2 / MM);
    const dD = C.cote === S && C.domD > 9 ? C.domD * k : 0;   // le dominant n'apparaît qu'une fois sélectionné (> ~10 mm)
    O.dom.visible = dD > 0; if (dD) { O.dom.scale.setScalar(dD / 2 / MM); O.dom.position.copy(O.dom.userData.p).addScaledVector(O.domDir, -dD * 0.22).divideScalar(MM); }
    const dC = C.clCote === S && C.clD > 3 ? C.clD * k : 0; O.cj.visible = dC > 0; if (dC) { O.cj.scale.setScalar(dC / 2 / MM); O.cj.position.copy(O.cj.userData.p).divideScalar(MM); }
    const cb = C.albicans.filter((a) => a.cote === S); O.cb.forEach((m, b) => { const a = cb[b]; m.visible = !!a; if (a) { const age = Math.max(0, C.t - a.t), d = Math.max(1.5, 6 - age / 12) * k; m.scale.setScalar(d / 2 / MM); m.position.copy(m.userData.p).divideScalar(MM); } });
  }
  void H;
}
let _cycleSens = 0;
function cycleTick(dt) {
  if (!(dt > 0)) return; const t0 = performance.now(), C = CYCLE;
  if (!C.pret) { try { cycleCharger(); } catch (e) { console.warn('[Aiko] cycle', e); C.pret = true; } }
  periTick(Math.min(dt, 1)); circTick(Math.min(dt, 1));
  C.acc += Math.min(dt, 1) / 86400 * CYCLE_R.vitesse.v;
  while (C.acc >= CYCLE_H) { C.acc -= CYCLE_H; cyclePas(); }
  if (typeof ANAT !== 'undefined' && ANAT.groupe) { if (!C.geo) { try { cycleConstruire(); } catch (e) { console.warn('[Aiko] cycle géométrie', e); C.geo = { ovaires: {} }; } } else if (ANAT.actif) cycleGeometrie(false); }
  // gêne pelvienne des premiers jours de règles → sens (récepteurs viscéraux, fibres C) — intensité individualisable
  _cycleSens += dt; if (_cycleSens > 2 && typeof sensEntree === 'function') { _cycleSens = 0; const j = C.t - C.tRegles;
    if (C.tRegles > 0 && j < 2 && CYCLE_R.crampes.v > 0) { const I = CYCLE_R.crampes.v * (1 - j / 2); sensEntree('cycle', 'ventre', 'noci_c', I, 'crampe utérine (règles), projetée T10–L1'); sensEntree('cycle', 'reins', 'noci_c', I * 0.6, 'crampe utérine (règles), projetée T10–L1'); }
    const jo = C.t - C.tOvu; if (C.tOvu > 0 && jo >= -0.2 && jo < 0.5 && CYCLE_R.douleurOvu.v > 0) sensEntree('cycle', 'ventre', 'noci_c', CYCLE_R.douleurOvu.v, 'douleur d’ovulation (côté ' + (C.cote === 'G' ? 'gauche' : 'droit') + '), projetée T10–T11'); }
  C.tSauve += dt; if (C.tSauve > 60) cycleSauver();
  C.ms = performance.now() - t0;
}
function cycleVitesse(v) { CYCLE_R.vitesse.v = Math.max(0, +v || 0); return CYCLE_R.vitesse.v; }
function cycleReinitialiser() { try { store.set('aiko.cycle', 'null'); } catch (_) {} Object.assign(CYCLE, { y: new Float64Array(CYCLE_Y0), t: 0, i: 0, pret: false, tSel: null, tPicLH: -99, ovuPrevue: null, tOvu: -99, haut: false, tRegles: -99, nCycles: 0, histo: [], endo: 6, domD: 0, clCote: null, clD: 0, albicans: [], ovo: null, journal: [] }); }
/* ══ CIRCULATION REPRODUCTIVE (spec V4, phase 10) : réseau construit + hémodynamique ══
   Géométrie ajoutée à 22 : branche ovarienne de l'artère utérine (le long du ligament propre de l'ovaire) qui s'anastomose au hile avec la branche
   ovarienne de l'artère ovarienne ; arcade tubaire (branche tubaire de l'utérine + branche tubaire de l'ovarienne, dans le mésosalpinx) ; veines
   homonymes ; plexus pampiniforme (mésovarium → veine ovarienne) ; plexus veineux utérin (bord latéral → veine utérine) ; lymphatiques ovariens
   (le long des vaisseaux ovariens vers les ganglions lombo-aortiques, non construits) et utérins (vers les ganglions iliaques internes de 22).
   Hémodynamique (aucune valeur inventée sans le dire) :
   - artère utérine hors grossesse : diamètre 1,6 mm (Thaler 1990, plage 1,5-5 mm) ; débit 22,2 ± 1,8 mL/min par artère au jour 10 du cycle ;
     débit total publié chez des femmes jeunes nullipares 39,9 ± 21,9 mL/min ; l'indice de résistance varie à l'inverse du débit → ici
     débit(t) = 22,2 × IP(jour 10) / IP(t) [relation inverse : approx] ;
   - forme de l'onde (hors grossesse) : montée systolique rapide, chute brutale, encoche protodiastolique ; reproduite et normalisée pour
     que (Vmax - Vmin) / Vmoy = IP exactement ; rythme = fréquence cardiaque d'Aiko (19, effort) ;
   - pressions : tension de référence 115/75 mmHg [approx, normale < 120/80] ; pression veineuse de référence au cœur 5 mmHg [approx] ;
     colonne hydrostatique ρ g Δh (ρ sang 1060 kg/m³, Δh = hauteur cœur - bassin dans SA posture réelle) : debout, le bassin a ~+30 mmHg
     d'artère ET de veine ; la pression de perfusion (artère - veine) ne change pas avec la posture (physique) ;
   - ovaires : pas de débit humain en mL/min trouvé → résistance relative seulement (plus basse côté corps jaune) ;
   - capillaires : microscopiques, non rendus ; leur alimentation suit le débit utérin (relatif). */
const CIRC_R = { PAS: { v: 115, u: 'mmHg', src: 'approx (normale < 120/80)' }, PAD: { v: 75, u: 'mmHg', src: 'approx' }, Pv0: { v: 5, u: 'mmHg', src: 'approx : pression veineuse de référence au niveau du cœur' },
  rho: { v: 1060, u: 'kg/m³', src: 'masse volumique du sang' }, dUt: { v: 1.6, u: 'mm', src: 'Thaler 1990 (diamètre hors grossesse)' },
  Qref: { v: 22.2, u: 'mL/min par artère', src: 'jour 10 du cycle (22,2 ± 1,8)' }, IPref: { src: 'IP du modèle au milieu du jour 10 (calculé selon la durée du cycle)' } };
const CIRC = { t: 0, phi: 0, Q: 0 };
const _circBrut = (f) => { f = f - Math.floor(f); const G = (x, m, s) => Math.exp(-((x - m) / s) * ((x - m) / s));
  return 0.05 + 1.0 * G(f, 0.12, 0.045) - 0.22 * G(f, 0.255, 0.025) + 0.16 * G(f, 0.31, 0.04) + 0.12 * Math.exp(-Math.max(0, f - 0.3) / 0.35) * (f > 0.3 ? 1 : 0); };
const CIRC_ONDE = (() => { const n = 400, v = []; for (let i = 0; i < n; i++) v.push(_circBrut(i / n)); const m = v.reduce((a, b) => a + b, 0) / n, mx = Math.max(...v), mn = Math.min(...v); return v.map((x) => (x - m) / (mx - mn)); })();   // moyenne 0, amplitude 1
function circOnde(phi) { const n = CIRC_ONDE.length, x = (phi - Math.floor(phi)) * n, i = Math.floor(x) % n, f = x - Math.floor(x); return CIRC_ONDE[i] * (1 - f) + CIRC_ONDE[(i + 1) % n] * f; }
function circHauteurs() {   // cœur ≈ os de la poitrine ; bassin ≈ os du bassin (positions réelles, posture comprise)
  const b = typeof bones !== 'undefined' ? bones : {}, c = b.chest || b.spine2 || b.spine, c2 = b.upperChest || b.neck, h = b.hips;
  if (!c || !h) return { dh_m: 0.35, source: 'défaut debout (os non trouvés)' };
  const pc = c.getWorldPosition(new THREE.Vector3()); if (c2) pc.lerp(c2.getWorldPosition(new THREE.Vector3()), 0.5);   // cœur : entre la poitrine et le haut du thorax
  let pb = null; const U = typeof ANAT !== 'undefined' && ANAT.groupe && ANAT.groupe.getObjectByName('UTERUS');   // bassin : centre réel de l'utérus si l'anatomie est construite
  if (U) { U.updateWorldMatrix(true, false); if (!U.geometry.boundingSphere) U.geometry.computeBoundingSphere(); pb = U.geometry.boundingSphere.center.clone().applyMatrix4(U.matrixWorld); }
  else pb = h.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, -0.07, 0));
  return { dh_m: +(pc.y - pb.y).toFixed(3) };
}
function circEtat() {
  const R = CIRC_R, pam = R.PAD.v + (R.PAS.v - R.PAD.v) / 3, hh = circHauteurs(), dP = R.rho.v * 9.81 * hh.dh_m / 133.322, pf = perfusion(), fc = typeof EFFORT !== 'undefined' && EFFORT.fc ? EFFORT.fc : 70;
  const L = CYCLE.histo.length ? CYCLE.histo.reduce((a, b) => a + b, 0) / CYCLE.histo.length : 29.5, ipRef = 2.0 + 1.15 * Math.max(0, 1 - 3 * 9.5 / L);   // IP du modèle au milieu du jour 10
  const ip = pf.IP_uterine, Q = R.Qref.v * ipRef / ip, A = Math.PI * Math.pow(R.dUt.v / 20, 2), vm = Q / 60 / A;   // cm³/s ÷ cm² = cm/s
  let wmx = -9, wmn = 9; for (const w of CIRC_ONDE) { wmx = Math.max(wmx, w); wmn = Math.min(wmn, w); }
  const vmax = vm * (1 + ip * wmx), vmin = vm * (1 + ip * wmn), inst = vm * (1 + ip * circOnde(CIRC.phi));
  return { frequence_cardiaque: Math.round(fc), tension_mmHg: R.PAS.v + '/' + R.PAD.v, PAM_coeur: +pam.toFixed(1), colonne_cm: +(hh.dh_m * 100).toFixed(1),
    bassin: { arteriel_moyen_mmHg: +(pam + dP).toFixed(1), veineux_mmHg: +(R.Pv0.v + dP).toFixed(1), perfusion_mmHg: +(pam - R.Pv0.v).toFixed(1) },
    uterine_par_artere: { IP: ip, IR: +((vmax - vmin) / vmax).toFixed(2), S_D: vmin > 0 ? +(vmax / vmin).toFixed(1) : null, debit_mL_min: +Q.toFixed(1), debit_instant_mL_min: +(Q * inst / vm).toFixed(1),
      vitesse_moy_cm_s: +vm.toFixed(1), vitesse_max_cm_s: +vmax.toFixed(1), vitesse_min_cm_s: +vmin.toFixed(1), diametre_mm: R.dUt.v, resistance_mmHg_min_mL: +((pam - R.Pv0.v) / Q).toFixed(2), encoche_protodiastolique: true },
    debit_uterin_total_mL_min: +(2 * Q).toFixed(1), ovaires: { resistance_rel: pf.resistance_ovarienne_rel, debit: 'non chiffré (pas de valeur humaine en mL/min trouvée)' },
    capillaires: { endometre_myometre: 'non rendus (microscopiques)', alimentation_rel: +(Q / R.Qref.v).toFixed(2) } };
}
function circTick(dt) { const fc = typeof EFFORT !== 'undefined' && EFFORT.fc ? EFFORT.fc : 70; CIRC.t += dt; CIRC.phi = (CIRC.phi + dt * fc / 60) % 1; }
/* ══ INNERVATION REPRODUCTIVE (spec V4, phase 11) : voies (trajet ≠ commande) ══
   Chaque voie : origine, destination, type, fonction, territoire, segments médullaires, certitude. Les contractions de 22b sont pilotées par les
   hormones (pas par ces nerfs) : les voies décrivent les trajets, elles ne commandent rien ici. */
const REPRO_VOIES = [
  { voie: 'sympathique ovarien', type: 'efférente sympathique', origine: 'moelle T10–T11 → plexus aortique et rénal (non construits)', destination: 'ovaire, trompe distale, fond utérin', trajet: 'PLEXUS_OVARIEN (le long de l’artère ovarienne, ligament suspenseur)', fonction: 'vasomotricité ; rôle sur la stéroïdogenèse surtout montré chez l’animal', territoire: 'ovaire', medullaire: 'T10–T11', certitude: 'trajet [R] ; fonction chez la femme [partielle]' },
  { voie: 'parasympathique ovarien', type: 'efférente parasympathique', origine: 'S2–S4 (nerfs splanchniques pelviens) — voie vagale décrite chez le rat', destination: 'ovaire, trompe distale, fond utérin', trajet: 'plexus ovarien', fonction: 'vasodilatation (supposée)', territoire: 'ovaire', medullaire: 'S2–S4 ou nerf vague', certitude: '[discutée] : sources divergentes' },
  { voie: 'afférences viscérales ovariennes', type: 'afférente viscérale', origine: 'ovaire, trompe distale', destination: 'ganglions spinaux T10–T11 (jusqu’à T12–L1)', trajet: 'avec les fibres sympathiques du plexus ovarien', fonction: 'douleur ovarienne (dont douleur d’ovulation), projetée autour du nombril', territoire: 'ovaire', medullaire: 'T10–T11 (T12–L1)', certitude: '[R]' },
  { voie: 'sympathique utérin', type: 'efférente sympathique', origine: 'moelle T10–L2 → plexus hypogastrique supérieur', destination: 'corps de l’utérus, col, trompe proximale', trajet: 'PLEXUS_HYPOGASTRIQUE_SUPERIEUR → NERF_HYPOGASTRIQUE → PLEXUS_HYPOGASTRIQUE_INFERIEUR → PLEXUS_BRANCHE_UTERINE (puis le long des vaisseaux)', fonction: 'vasoconstriction ; tonus du myomètre', territoire: 'utérus', medullaire: 'T10–L2', certitude: '[R]' },
  { voie: 'parasympathique utérin', type: 'efférente parasympathique', origine: 'S2–S4', destination: 'utérus, col', trajet: 'NERF_SPLANCHNIQUE_PELVIEN → PLEXUS_HYPOGASTRIQUE_INFERIEUR → PLEXUS_BRANCHE_UTERINE', fonction: 'vasodilatation', territoire: 'utérus', medullaire: 'S2–S4', certitude: '[R]' },
  { voie: 'afférences du corps utérin', type: 'afférente viscérale', origine: 'fond et corps de l’utérus', destination: 'ganglions spinaux T10–L1', trajet: 'à rebours des fibres sympathiques (plexus hypogastriques)', fonction: 'douleur utérine (contractions, règles), projetée bas-ventre et lombaires', territoire: 'utérus', medullaire: 'T10–L1', certitude: '[R]' },
  { voie: 'afférences du col', type: 'afférente viscérale', origine: 'col utérin (zone de transition)', destination: 'S2–S4 et/ou T10–L1', trajet: 'nerfs splanchniques pelviens et/ou fibres sympathiques', fonction: 'douleur du col', territoire: 'col', medullaire: 'S2–S4 ; T10–L1', certitude: '[discutée] : les deux voies sont décrites' },
  { voie: 'communication utéro-ovarienne', type: 'mixte', origine: 'plexus utérin', destination: 'plexus ovarien', trajet: 'PLEXUS_OVARIEN_COMMUNICANT (le long de l’anastomose artérielle utéro-ovarienne)', fonction: 'double innervation de la trompe et du hile', territoire: 'trompe, ovaire', medullaire: '—', certitude: 'existence [R], trajet simplifié [D]' }];
function reproVoies() { return REPRO_VOIES.map((v) => Object.assign({}, v)); }
// registre de 22 : les nouveaux vaisseaux et nerfs y sont décrits (origine, parent, territoire), comme les autres
if (typeof ANAT_RESEAU_A !== 'undefined') ANAT_RESEAU_A.push(
  ['UTERINE_BRANCHE_OVARIENNE_', 'UTERINE_', 'artère utérine (segment terminal, à la corne)', 'ovaire par le hile ; anastomose avec l’artère ovarienne'],
  ['UTERINE_BRANCHE_TUBAIRE_', 'UTERINE_', 'artère utérine (segment terminal)', 'trompe, moitié médiale (arcade avec la branche tubaire de l’ovarienne)'],
  ['OVARIENNE_BRANCHE_HILE_', 'OVARIENNE_', 'artère ovarienne (pôle supérieur)', 'ovaire par le hile ; anastomose avec la branche ovarienne de l’utérine'],
  ['OVARIENNE_BRANCHE_TUBAIRE_', 'OVARIENNE_', 'artère ovarienne', 'trompe, moitié latérale et pavillon']);
if (typeof ANAT_RESEAU_N !== 'undefined') ANAT_RESEAU_N.push(
  [/^PLEXUS_VEINEUX_PAMPINIFORME_/, 'VEINE_OVARIENNE_{S}', 'fin', 'veines du hile de l’ovaire (mésovarium)', 'veine ovarienne', 'ovaire', 'drainage veineux (plexus pampiniforme)'],
  [/^PLEXUS_VEINEUX_UTERIN_/, 'VEINE_UTERINE_{S}', 'fin', 'veines du myomètre, bord latéral de l’utérus', 'veine utérine', 'utérus', 'drainage veineux (plexus utérin)'],
  [/^PLEXUS_OVARIEN_\d_/, null, '', 'plexus aortique et rénal (T10–T11, non construits)', 'hile de l’ovaire', 'ovaire, trompe distale, fond utérin', 'sympathique (vasomotricité), afférences viscérales ; parasympathique discuté'],
  [/^PLEXUS_OVARIEN_RAMEAU_TUBAIRE_/, null, '', 'plexus ovarien', 'trompe (moitié latérale)', 'trompe', 'autonome et afférences'],
  [/^PLEXUS_OVARIEN_COMMUNICANT_/, null, '', 'plexus utérin (à la corne)', 'plexus ovarien (hile)', 'trompe, hile', 'communication des deux plexus']);
function circConstruire(G) {
  const MM = ANAT_MM, mat = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.5, metalness: 0 }, o || {}));
  const mA = mat(0xc0392b, { roughness: 0.45 }), mV = mat(0x2f5fa8), mN = mat(0xf1c40f), mL = mat(0x8fcf8a, { transparent: true, opacity: 0.6, depthWrite: false });
  const tube = (nom, pts, r, m, cat, meta) => { const o = new THREE.Mesh(anatTube(anatCourbe(pts), () => r, Math.max(12, pts.length * 10), 8), m); o.name = nom; o.renderOrder = m.transparent ? 2 : 1;
    o.userData.anat = Object.assign({ type: 'fixe', cat, commande: 'passif', rayon: r }, meta || {}); G.add(o); return o; };
  const dec = (pts, d) => pts.map((p) => [p[0] + d[0], p[1] + d[1], p[2] + d[2]]);
  const torsade = (pts, r, tours, ph) => { const out = []; const n = 24; const c = anatCourbe(pts); for (let i = 0; i <= n; i++) { const u = i / n, p = c.getPointAt(u).multiplyScalar(MM), T = c.getTangentAt(u), a = new THREE.Vector3(0, 0, 1).cross(T).normalize(), b = T.clone().cross(a).normalize(), w = ph + u * tours * Math.PI * 2;
    out.push(p.addScaledVector(a, r * Math.cos(w)).addScaledVector(b, r * Math.sin(w)).toArray()); } return out; };
  const n = { arteres: 0, veines: 0, plexus: 0, nerfs: 0, lymphe: 0 };
  for (const s of [1, -1]) {
    const S = s > 0 ? 'G' : 'D', H = [s * 60, 300.5, -43], cU = [s * 30, 304, -24], oV = [s * 72, 316, -54], M = [s * 62, 313.5, -31];
    // artères : anastomose utéro-ovarienne au hile, arcade tubaire dans le mésosalpinx
    const brO = [cU, [s * 44, 303, -33], [s * 55, 302, -40], H], brH = [oV, [s * 67, 309, -48], H];
    const brTU = [cU, [s * 40, 307.5, -24], [s * 52, 310.5, -26], M], brTO = [oV, [s * 79, 313, -46], [s * 73, 313.5, -36], M];
    tube('ARTERE_UTERINE_BRANCHE_OVARIENNE_' + S, brO, 0.75, mA, 'vaisseau'); tube('ARTERE_OVARIENNE_BRANCHE_HILE_' + S, brH, 0.7, mA, 'vaisseau');
    tube('ARTERE_UTERINE_BRANCHE_TUBAIRE_' + S, brTU, 0.55, mA, 'vaisseau'); tube('ARTERE_OVARIENNE_BRANCHE_TUBAIRE_' + S, brTO, 0.55, mA, 'vaisseau'); n.arteres += 4;
    tube('VEINE_UTERINE_BRANCHE_OVARIENNE_' + S, dec(brO, [s * 2.5, 0, 0]), 0.9, mV, 'vaisseau'); tube('VEINE_OVARIENNE_BRANCHE_HILE_' + S, dec(brH, [s * 2, 0, 0]), 0.85, mV, 'vaisseau'); n.veines += 2;
    // plexus pampiniforme : veines tortueuses du hile à la veine ovarienne ; plexus veineux utérin le long du bord latéral
    for (let k = 0; k < 4; k++) { const ph = k * Math.PI / 2; tube('PLEXUS_VEINEUX_PAMPINIFORME_' + k + '_' + S, torsade([[H[0] + s * 1, H[1] - 1 + k, H[2] - 1], [s * 68, 310, -50], [s * 74, 322, -56.5]], 2.6, 1.5, ph).concat([[s * 74, 324, -57]]), 0.55, mV, 'vaisseau'); n.plexus++; }
    for (let k = 0; k < 3; k++) { const ph = k * 2.1; tube('PLEXUS_VEINEUX_UTERIN_' + k + '_' + S, torsade([[s * 23, 271, -52], [s * 30.5, 284, -42], [s * 33.5, 296, -31]], 2.2, 2, ph).concat([[s * 32.5, 299, -29]]), 0.55, mV, 'vaisseau'); n.plexus++; }
    // nerfs : plexus ovarien enroulé autour de l'artère ovarienne jusqu'au hile, rameau tubaire, communication avec le plexus utérin
    for (let k = 0; k < 3; k++) { tube('PLEXUS_OVARIEN_' + (k + 1) + '_' + S, torsade([[s * 70, 372, -70], [s * 72, 340, -61], oV, [s * 67, 309, -48], H], 1.9, 3, k * 2.1), 0.32, mN, 'nerf'); n.nerfs++; }
    tube('PLEXUS_OVARIEN_RAMEAU_TUBAIRE_' + S, torsade(brTO, 1.4, 1.5, 0.5), 0.28, mN, 'nerf'); tube('PLEXUS_OVARIEN_COMMUNICANT_' + S, torsade(brO, 1.4, 2, 1.0), 0.28, mN, 'nerf'); n.nerfs += 2;
    // lymphatiques
    tube('LYMPHATIQUE_OVARIEN_' + S, [H, [s * 68, 312, -50], [s * 70.5, 340, -64], [s * 68.5, 372, -73]], 0.45, mL, 'lymphe', { origine: 'ovaire, trompe, fond utérin', destination: 'ganglions lombo-aortiques (non construits)' });
    tube('LYMPHATIQUE_UTERIN_' + S, [[s * 28, 288, -40], [s * 44, 279, -62], [s * 56, 292, -96], [s * 49, 315.5, -118.5]], 0.45, mL, 'lymphe', { origine: 'corps et col de l’utérus', destination: 'GANGLION_ILIAQUE_INTERNE_2_' + S });
    n.lymphe += 2;
  }
  return n;
}
/* ══ FÉCONDATION ET TRANSPORT EMBRYONNAIRE PRÉCOCE — module optionnel, SIMPLIFIÉ (spec V4, phase 12) ══
   Bac à sable : on copie l'état du cycle, on le fait avancer (même modèle hormonal, même glaire), on calcule, puis on REMET l'état d'origine.
   Rien ne change dans la vie d'Aiko (pas de grossesse simulée : elle changerait son corps).
   Modèle simplifié, calé sur Wilcox 1995 (221 femmes) : conception possible seulement si les spermatozoïdes arrivent dans les 6 jours qui
   finissent le jour de l'ovulation ; probabilité 0,10 à J-5 → 0,33 le jour de l'ovulation. Mécanique : réservoir de spermatozoïdes au col
   (entrée = 0,7 + 0,3 × qualité de la glaire, survie moyenne 3 j, au plus 6 j), ovocyte fécondable 12 h puis déclin jusqu'à 24 h, risque de
   fécondation ∝ spermatozoïdes × ovocyte ; facteur 0,86 = fécondations qui deviennent une conception détectable (calé). Paramètres ajustés
   sur la courbe de Wilcox avec le cycle du modèle : J-5 0,08 ; J-4 0,12 ; J-3 0,19 ; J-2 0,26 ; J-1 0,34 ; J0 0,33 ; J+1 0,03.
   Ensuite (si fécondation) : zygote dans l'ampoule ; 2 cellules ~30-36 h ; 4 cellules J2 ; 8 cellules J3 ; morula (16 cellules) J3-4, entre dans
   l'utérus ; blastocyste J5 ; éclosion ~J6 ; nidation 6-12 jours après l'ovulation (le plus souvent 8-10 ; Wilcox 1999) ; perte précoce selon le
   jour de nidation : ≤ J9 13 %, J10 26 %, J11 52 %, > J11 82 % (Wilcox 1999). La grossesse au-delà n'est pas simulée. */
const FEC_R = { entree0: 0.7, survie_j: 3.0, survieMax_j: 6.0, k: 1.0, c: 0.86, ovoPlein_h: 12, ovoFin_h: 24,
  nidation: [[6, 0.03], [7, 0.07], [8, 0.25], [9, 0.30], [10, 0.20], [11, 0.10], [12, 0.05]], src: 'calé sur Wilcox 1995 ; distribution de nidation approx (bornes et mode : Wilcox 1999)' };
function fecInstantane() { const C = CYCLE; return { y: Float64Array.from(C.y), p4h: Float64Array.from(C.p4h), ihh: Float64Array.from(C.ihh), s: JSON.stringify({ t: C.t, i: C.i, acc: C.acc, lh1: C.lh1, lh2: C.lh2, tSel: C.tSel, tPicLH: C.tPicLH, ovuPrevue: C.ovuPrevue, tOvu: C.tOvu, cote: C.cote, haut: C.haut, tRegles: C.tRegles, nCycles: C.nCycles, histo: C.histo, endo: C.endo, domD: C.domD, domOvu: C.domOvu, clD: C.clD, clCote: C.clCote, albicans: C.albicans, ovo: C.ovo, graine: C.graine, journal: C.journal }) }; }
function fecRestaurer(z) { const C = CYCLE; C.y.set(z.y); C.p4h.set(z.p4h); C.ihh.set(z.ihh); Object.assign(C, JSON.parse(z.s)); }
function fecTrajectoire(delai_h) {   // avance une copie du cycle : arrivée des spermatozoïdes, glaire, ovulation, puis remet tout en place
  const z = fecInstantane(), out = { arrivee: CYCLE.t + delai_h / 24, q: [], tOvu: null, cote: null };
  try { const t0 = CYCLE.t, ovu0 = CYCLE.tOvu; if (ovu0 > 0 && ovu0 >= out.arrivee - 1.2) { out.tOvu = ovu0; out.cote = CYCLE.cote; out.q.push([CYCLE.t, cycleGlaire(cycleH(CYCLE.y)).qualite]); }
    for (let k = 0; k < 4000; k++) { cyclePas(); if (CYCLE.t >= out.arrivee) out.q.push([CYCLE.t, cycleGlaire(cycleH(CYCLE.y)).qualite]);
      if (out.tOvu === null && CYCLE.tOvu > ovu0 && CYCLE.tOvu >= out.arrivee - 1.2) { out.tOvu = CYCLE.tOvu; out.cote = CYCLE.cote; }
      if (CYCLE.t > out.arrivee + 7.5 && (out.tOvu !== null || CYCLE.t > out.arrivee + 30)) break; void t0; } }
  finally { fecRestaurer(z); }
  return out;
}
function fecProbabilite(tr) {   // probabilité (déterministe) de conception détectable pour cette arrivée
  const R = FEC_R; if (tr.tOvu === null || !tr.q.length) return { p_fecondation: 0, p_conception: 0 };
  let N = R.entree0 + (1 - R.entree0) * tr.q[0][1], I = 0;
  for (let k = 1; k < tr.q.length; k++) { const t = tr.q[k][0], dt = t - tr.q[k - 1][0]; if (t - tr.arrivee > R.survieMax_j) break;
    const age = (t - tr.tOvu) * 24, V = age < 0 ? 0 : age < R.ovoPlein_h ? 1 : Math.max(0, 1 - (age - R.ovoPlein_h) / (R.ovoFin_h - R.ovoPlein_h));
    I += R.k * N * V * dt; N *= Math.exp(-dt / R.survie_j); }
  const pf = 1 - Math.exp(-I); return { p_fecondation: +pf.toFixed(3), p_conception: +(R.c * pf).toFixed(3) };
}
function fecondationSimuler(o) {
  o = o || {}; const delai = +o.delai_h || 0; let g = ((Math.abs(Math.floor(o.graine || 1)) * 2654435761) % 2147483647) || 1; const al = () => { g = (g * 48271) % 2147483647; return (g - 1) / 2147483646; }; for (let i = 0; i < 6; i++) al();
  const tr = fecTrajectoire(delai), P = fecProbabilite(tr), res = { simplifie: true, arrivee_j: +tr.arrivee.toFixed(2), ovulation_j: tr.tOvu !== null ? +tr.tOvu.toFixed(2) : null,
    jour_par_rapport_ovulation: tr.tOvu !== null ? Math.round(tr.arrivee - tr.tOvu) : null, cote: tr.cote === 'G' ? 'gauche' : tr.cote === 'D' ? 'droit' : null, probabilites: P, etapes: [], issue: null,
    note: 'modèle simplifié : probabilités calées sur Wilcox 1995 et 1999, pas une reproduction cellulaire ; aucun effet sur l’état réel d’Aiko ; grossesse non simulée' };
  if (tr.tOvu === null) { res.issue = 'pas d’ovulation dans la fenêtre simulée'; return res; }
  if (al() >= P.p_fecondation) { res.issue = 'pas de fécondation'; return res; }
  const tf = Math.max(tr.tOvu, tr.arrivee) + 0.1, ov = tr.tOvu, et = (nom, j, lieu) => res.etapes.push({ etape: nom, jour_apres_ovulation: +(tf - ov + j).toFixed(1), lieu });
  et('zygote', 0, 'ampoule de la trompe ' + res.cote); et('2 cellules', 1.3, 'trompe'); et('4 cellules', 2, 'trompe'); et('8 cellules', 3, 'trompe (isthme)'); et('morula (16 cellules)', 3.5, 'entre dans l’utérus');
  et('blastocyste', 5, 'cavité utérine'); et('éclosion (sort de la zone pellucide)', 5.5, 'cavité utérine');
  if (al() >= FEC_R.c) { res.issue = 'fécondation sans conception détectable (perte avant la nidation)'; return res; }
  let u = al(), jn = 12; for (const [j, p] of FEC_R.nidation) { if (u < p) { jn = j; break; } u -= p; }
  jn = Math.max(jn, Math.ceil(tf - ov + 5.5 + 0.3));   // jamais avant l'éclosion
  res.etapes.push({ etape: 'nidation (hCG détectable)', jour_apres_ovulation: jn, lieu: 'endomètre' });
  const perte = jn <= 9 ? 0.13 : jn === 10 ? 0.26 : jn === 11 ? 0.52 : 0.82;
  res.issue = al() < perte ? 'nidation puis perte précoce (avant 6 semaines : ' + Math.round(perte * 100) + ' % à ce jour de nidation)' : 'nidation réussie — la suite (grossesse) n’est pas simulée';
  return res;
}
function fecondationProbabiliteParJour() {   // courbe (déterministe) : probabilité selon le jour d'arrivée par rapport à l'ovulation à venir
  const z = fecInstantane(); let tOv = null; try { const o0 = CYCLE.tOvu; for (let k = 0; k < 4000 && tOv === null; k++) { cyclePas(); if (CYCLE.tOvu > o0) tOv = CYCLE.tOvu; } } finally { fecRestaurer(z); }
  if (tOv === null) return null; const out = {};
  for (let d = -7; d <= 2; d++) { let s = 0; for (const f of [-0.4, -0.2, 0, 0.2, 0.4]) { const h = (tOv + d + f - CYCLE.t) * 24; if (h < 0) { s = NaN; break; } s += fecProbabilite(fecTrajectoire(h)).p_conception; } out[d] = isNaN(s) ? null : +(s / 5).toFixed(3); }
  return out;
}
function fecondationTexte() {
  const r = fecondationSimuler({ delai_h: 0, graine: 1 + Math.floor(Math.random() * 1e6) });
  if (r.ovulation_j === null) return 'Simulation de fécondation : pas d’ovulation dans la fenêtre simulée.';
  return 'Simulation de fécondation (modèle simplifié, bac à sable : rien ne change pour moi) :\n• des spermatozoïdes arrivant maintenant seraient à J' + (r.jour_par_rapport_ovulation >= 0 ? '+' : '') + r.jour_par_rapport_ovulation
    + ' de mon ovulation (côté ' + r.cote + ') ; probabilité de conception ' + Math.round(r.probabilites.p_conception * 100) + ' % (Wilcox 1995 : de 10 % à J-5 à 33 % le jour J)'
    + (r.etapes.length ? '\n• ' + r.etapes.map((e) => e.etape + ' J+' + e.jour_apres_ovulation).join(' ; ') : '') + '\n• issue de ce tirage : ' + r.issue;
}
window.__cyclePret = true;
