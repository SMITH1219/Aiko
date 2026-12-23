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

/* ══ ATLAS : fiches de validation, profils mécaniques des tissus, vues (éclatée, transparence, sélection, isolement),
   ovaire cortex / médulla, régions du ligament large (la trompe est déjà segmentée par 22b) ══
   Fichier séparé (22c) : ces responsabilités n'existaient pas dans 22 / 22b ; rien n'y est reconstruit. Les 341 structures de 22 et 22b restent
   la seule source anatomique : les fiches sont CALCULÉES sur leurs maillages (dimensions, centre, orientation, voisins) et complétées par des
   données publiées quand elles existent. Une valeur absente est écrite « non documentée », jamais inventée.
   Statut de chaque valeur : 'mesure' (mesure publiée sur tissu humain) · 'parametre_modele' (paramètre d'un modèle numérique publié, pas une
   mesure directe) · 'a_verifier' (donnée trouvée mais espèce, âge ou méthode à confirmer) · 'non_documente'.
   Les dimensions [M] sont mesurées sur le modèle d'Aiko : son bassin est stylisé (environ 1,2 à 1,4 fois la moyenne), les relations anatomiques
   sont gardées, les distances sont à son échelle. Commandes (dans « anatomie … ») : fiche NOM · éclatée [0-1] · transparence CIBLE [0-1] ·
   seul NOM · tout · sélection off. Un appui court sur une structure, atlas ouvert, la sélectionne et affiche sa fiche. */
const ATLAS = { eclat: 0, base: new Map(), selection: null, isole: null, vis: null, transp: {}, fiches: {}, pret: false, tap: null };
const ATLAS_TISSUS = {
  endometre: { nom: 'endomètre', statut: 'mesure', E_kPa: 0.143, ecart_type_kPa: 0.04, viscoelasticite: 'E∞/E0 = 0,430 ± 0,02', poroelasticite: 'perméabilité 1,60 ± 0,69 × 10⁻¹⁶ m²',
    methode: 'nanoindentation, utérus non gravide', source: 'Fodera et al. 2023, bioRxiv 2023.08.07.551726 (PMC10441310), tableau 2' },
  myometre: { nom: 'myomètre (muscle lisse)', statut: 'mesure', E_kPa: 0.738, ecart_type_kPa: 0.45, viscoelasticite: 'E∞/E0 = 0,508 ± 0,03', poroelasticite: 'perméabilité 4,65 ± 1,73 × 10⁻¹⁶ m²',
    methode: 'nanoindentation, utérus non gravide', source: 'Fodera et al. 2023 (PMC10441310), tableau 2',
    autre_echelle: 'à l’échelle du tissu excisé : module complexe d’environ 30 à 90 kPa selon la fréquence (Kiss et al., PMC3690800) — la valeur dépend de la méthode' },
  sereuse: { nom: 'séreuse (périmètre)', statut: 'mesure', E_kPa: 0.365, ecart_type_kPa: 0.17, viscoelasticite: 'E∞/E0 = 0,506 ± 0,05', poroelasticite: 'perméabilité 5,18 ± 3,26 × 10⁻¹⁶ m²',
    methode: 'nanoindentation, utérus non gravide', source: 'Fodera et al. 2023 (PMC10441310), tableau 2' },
  col: { nom: 'col utérin (tissu conjonctif)', statut: 'mesure', E_MPa_min: 0.024, E_MPa_max: 0.064, methode: 'traction uniaxiale, module tangent selon la zone radiale (non gravide)',
    source: 'Conrad et al. 1980, résumé par Myers et al., J Biomech 2015 (PMC4459908), tableau 1', anisotropie: 'anisotrope ; viscoélastique et poroélastique ; asymétrie traction / compression (Myers)',
    autre_echelle: 'module complexe d’environ 30 à 90 kPa selon la fréquence (Kiss et al., PMC3690800)' },
  ligament_rond: { nom: 'ligament rond', statut: 'mesure', E_MPa: 9.1, erreur_type_MPa: 1.6, plage_MPa: [2, 25.6], rupture_MPa: 4.3, methode: 'traction uniaxiale, 15 cadavres sans prolapsus',
    source: 'Strength of round and uterosacral ligaments, Arch Gynecol Obstet 2013' },
  ligament_uterosacre: { nom: 'ligament utéro-sacré', statut: 'mesure', E_MPa: 14.1, erreur_type_MPa: 1.4, plage_MPa: [5.7, 26.1], rupture_MPa: 6.3, methode: 'traction uniaxiale, 15 cadavres sans prolapsus',
    source: 'Arch Gynecol Obstet 2013 ; revue : Donaldson, Huntington, De Vita (Mechanics of uterosacral ligaments)', anisotropie: 'collagène et muscle lisse, viscoélastique (fluage décrit)' },
  ligament_cardinal: { nom: 'ligament cardinal', statut: 'non_documente', note: 'chez le porc, moins résistant que l’utéro-sacré (Tan et al. 2015) ; aucune valeur humaine retenue' },
  ligament: { nom: 'ligament (autre)', statut: 'non_documente' },
  releveur: { nom: 'releveur de l’anus (muscle strié)', statut: 'parametre_modele', modele: 'hyperélastique d’Ogden (N = 2) : μ1 = 0,0082 MPa, α1 = 0,1803 ; μ2 = 0,0216 MPa, α2 = 15,112',
    source: 'modèle par éléments finis du plancher pelvien (PMC5519824, tableau 1)' },
  muscle_strie: { nom: 'muscle strié', statut: 'parametre_modele', E_MPa: 2.4, poisson: 0.49, source: 'modèle par éléments finis (PMC5519824, tableau 1) : « muscles hors releveur »' },
  muscle_lisse: { nom: 'muscle lisse (sphincter interne, musculeuse)', statut: 'non_documente' },
  rectum: { nom: 'paroi rectale', statut: 'parametre_modele', E_MPa: 0.1, poisson: 0.49, source: 'modèle par éléments finis (PMC5519824, tableau 1)' },
  vessie: { nom: 'vessie et urètre', statut: 'parametre_modele', modele: 'Yeoh : C10 = 0,071 ; C20 = 0,202 ; C30 = 0,048 MPa', source: 'modèle par éléments finis (PMC5519824, tableau 1)' },
  graisse: { nom: 'graisse', statut: 'parametre_modele', E_MPa: 0.05, poisson: 0.49, source: 'modèle par éléments finis (PMC5519824, tableau 1)' },
  ovaire: { nom: 'ovaire', statut: 'a_verifier', note: 'ondes de cisaillement plus rapides dans la médulla que dans le cortex (2,87 contre 2,57 m/s en longueur) — espèce et conditions à vérifier (PMC7398434)' },
  trompe: { nom: 'trompe', statut: 'non_documente' }, vaisseau: { nom: 'vaisseau', statut: 'non_documente' }, nerf: { nom: 'nerf', statut: 'non_documente' },
  lymphe: { nom: 'ganglion lymphatique', statut: 'non_documente' }, os: { nom: 'os', statut: 'parametre_modele', modele: 'corps rigide', source: 'hypothèse habituelle des modèles du bassin (PMC5519824)' },
  repere: { nom: 'repère (non anatomique)', statut: 'sans objet' },
};
const ATLAS_DENSITE = 'non documentée ici ; ordre de grandeur des tissus mous ≈ 1,0 à 1,1 g/cm³ (estimation générale, non spécifique)';
function atlasTissu(nom, cat) {
  const n = String(nom);
  if (/^UTERUS_ENDOMETRE/.test(n)) return 'endometre'; if (/^UTERUS_SEREUSE/.test(n)) return 'sereuse'; if (/^(UTERUS|UTERUS_)$|^UTERUS$/.test(n)) return 'myometre';
  if (/^(COL_|UTERUS_CANAL_CERVICAL)/.test(n)) return 'col'; if (/^LIG_ROND/.test(n)) return 'ligament_rond'; if (/^LIG_UTEROSACRE/.test(n)) return 'ligament_uterosacre';
  if (/^LIG_CARDINAL/.test(n)) return 'ligament_cardinal'; if (/^(PUBOCOCCYGIEN|PUBORECTAL|ILEOCOCCYGIEN)/.test(n)) return 'releveur';
  if (/^(COCCYGIEN|OBTURATEUR_INTERNE|PIRIFORME|PSOAS|TRANSVERSE_|SPHINCTER_EXTERNE|SPHINCTER_URETRAL_EXTERNE)/.test(n)) return 'muscle_strie';
  if (/^(SPHINCTER_INTERNE|SPHINCTER_URETRAL_INTERNE|RECTUM_MUSCULEUSE)/.test(n)) return 'muscle_lisse';
  if (/^(RECTUM|VALVULE_HOUSTON|MESORECTUM|FASCIA_MESO)/.test(n)) return /^MESORECTUM/.test(n) ? 'graisse' : 'rectum';
  if (/^(VESSIE|URETRE|URETERE|ORIFICE_URET)/.test(n)) return 'vessie'; if (/^FOSSE_ISCHIO/.test(n)) return 'graisse';
  if (/^(OVAIRE|FOLLICULE|CORPS_JAUNE|CORPS_BLANC)/.test(n)) return 'ovaire'; if (/^(TROMPE|FRANGE_TROMPE)/.test(n)) return 'trompe';
  if (/^(SACRUM|COCCYX|PUBIS|ISCHION|BRANCHE_|DISQUE_INTERPUBIEN)/.test(n)) return 'os';
  if (/^UTERUS/.test(n)) return 'myometre';
  return { vaisseau: 'vaisseau', nerf: 'nerf', lymphe: 'lymphe', ligament: 'ligament', repere: 'repere', muscle: 'muscle_strie' }[cat] || 'non_documente';
}
/* données publiées par structure (le reste de la fiche est mesuré sur le modèle) */
const ATLAS_REFS = {
  TROMPE: { reference: 'longueur 11 à 12 cm, lumière < 1 mm, 4 régions (StatPearls, NBK547660) ; intramurale 0,7 mm × 1 cm (Gray’s, via Wikipédia) ; isthme ≈ 2 cm (Britannica)',
    variantes: 'absence unilatérale décrite (Radiopaedia)', couches: ['muqueuse : plis longitudinaux, cellules ciliées (battement simulé en 22b)', 'musculeuse : muscle lisse, plus dense vers l’isthme', 'séreuse (péritoine)'],
    innervation: 'plexus ovarien et utérin ; parasympathique : vague (moitié latérale), splanchniques pelviens (moitié médiale) ; sympathique T10-L1 (Radiopaedia, StatPearls)',
    vascularisation: 'branches tubaires de l’artère ovarienne (latéral) et ascendantes de l’artère utérine (médial), anastomosées (StatPearls)' },
  OVAIRE: { reference: 'proportion d’épaisseur cortex 80,8 % / médulla 19,2 % (140 ovaires, Dhaka ; groupe le plus jeune — à vérifier pour l’âge adulte)',
    couches: ['cortex : follicules primordiaux et en croissance, stroma dense, albuginée en surface', 'médulla : stroma lâche, vaisseaux du hile'] },
  UTERUS: { couches: ['endomètre (UTERUS_ENDOMETRE_CAVITE)', 'myomètre (UTERUS)', 'séreuse (UTERUS_SEREUSE)'], reference: 'propriétés des trois couches : Fodera et al. 2023 (PMC10441310)' },
  LIG_LARGE: { regions: ['mésosalpinx : partie haute, sous la trompe', 'mésovarium : attache l’ovaire', 'mésomètre : partie basse, le long de l’utérus'], note: 'régions décrites, non séparées dans la géométrie' },
};
const ATLAS_NOTES_TROMPE = {                                                // références des segments ; la segmentation elle-même existe déjà (22b : userData.anat.regions)
  intramurale: 'dans la paroi de l’utérus : ≈ 1 cm, 0,7 mm de large (Gray’s)', isthme: '≈ 2 cm, segment le plus étroit (Britannica)',
  ampoule: 'segment le plus long, lieu habituel de la fécondation', infundibulum: 'pavillon en entonnoir et ses franges (FRANGE_TROMPE_*)' };
function atlasRegionsTrompe(u) {                                             // lit la segmentation de 22b (objet { nom: [de, a] }) sans la modifier
  const r = u && u.regions; if (!r || Array.isArray(r)) return r || null;
  return Object.keys(r).filter((k) => Array.isArray(r[k])).map((k) => ({ nom: k, de: r[k][0], a: r[k][1], note: ATLAS_NOTES_TROMPE[k] || '' })).concat(r.source ? [{ nom: 'source', note: r.source + ' (22b)' }] : []);
}
const _atlasNom = (n) => String(n).toLowerCase().replace(/_([gd])(_\d+)?$/, (m, c, k) => (c === 'g' ? ' gauche' : ' droit') + (k || '').replace('_', ' n°')).replace(/_/g, ' ');
function atlasMeshes() { const L = []; if (typeof ANAT !== 'undefined' && ANAT.groupe) ANAT.groupe.traverse((o) => { if (o.isMesh && o.userData.anat) L.push(o); }); return L; }
function atlasTrouver(nom) { const n = String(nom || '').trim().toUpperCase().replace(/\s+/g, '_'); const L = atlasMeshes(); return L.find((o) => o.name === n) || L.find((o) => o.name.startsWith(n + '_')) || null; }
function atlasMesure(o) {                                                    // dimensions, centre, axe principal : sur le maillage, en mm du repère anatomique local
  const P = o.geometry.attributes.position, n = P.count, c = new THREE.Vector3(), v = new THREE.Vector3(), mn = new THREE.Vector3(1e9, 1e9, 1e9), mx = new THREE.Vector3(-1e9, -1e9, -1e9);
  const M = new THREE.Matrix4().compose(ATLAS.base.get(o) || o.position, o.quaternion, o.scale);   // position anatomique, même en vue éclatée
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); c.add(v); mn.min(v); mx.max(v); } c.multiplyScalar(1 / Math.max(1, n));
  let xx = 0, xy = 0, xz = 0, yy = 0, yz = 0, zz = 0; const pas = Math.max(1, Math.floor(n / 2000));
  for (let i = 0; i < n; i += pas) { v.fromBufferAttribute(P, i).applyMatrix4(M).sub(c); xx += v.x * v.x; xy += v.x * v.y; xz += v.x * v.z; yy += v.y * v.y; yz += v.y * v.z; zz += v.z * v.z; }
  let a = new THREE.Vector3(1, 1, 1).normalize(); for (let k = 0; k < 30; k++) { a = new THREE.Vector3(xx * a.x + xy * a.y + xz * a.z, xy * a.x + yy * a.y + yz * a.z, xz * a.x + yz * a.y + zz * a.z); if (a.lengthSq() < 1e-20) break; a.normalize(); }   // puissance itérée : axe principal
  const mm = (x) => +(x * ANAT_MM).toFixed(1);
  let vol = null; try { if (o.geometry.index && /organe|muscle|rectum/.test(o.userData.anat.cat)) vol = anatVolumeMaillage(o); } catch (_) {}   // cm³ au format du modèle
  const e = typeof ANAT_P !== 'undefined' && ANAT_P.echelle ? ANAT_P.echelle : 1;   // échelle stylisée de son bassin : équivalent à une taille moyenne = ÷ e (longueurs), ÷ e³ (volumes), comme anatValider
  return { centre_mm: [mm(c.x), mm(c.y), mm(c.z)], boite_mm: [mm(mx.x - mn.x), mm(mx.y - mn.y), mm(mx.z - mn.z)], boite_equivalente_mm: [mm((mx.x - mn.x) / e), mm((mx.y - mn.y) / e), mm((mx.z - mn.z) / e)], axe_principal: [+a.x.toFixed(2), +a.y.toFixed(2), +a.z.toFixed(2)],
    volume_cm3: vol == null ? null : +vol.toFixed(2), volume_equivalent_cm3: vol == null ? null : +(vol / (e * e * e)).toFixed(2), echelle: e, c, r: mx.distanceTo(mn) / 2 };
}
function atlasVoisins(o, mes, max) {                                         // structures les plus proches (distance réelle entre sommets échantillonnés)
  const L = atlasMeshes().filter((x) => x !== o && x.userData.anat.cat !== 'repere'), out = [], v = new THREE.Vector3(), w = new THREE.Vector3();
  const ech = (x, k) => { const P = x.geometry.attributes.position, s = Math.max(1, Math.floor(P.count / k)), A = [], M = new THREE.Matrix4().compose(ATLAS.base.get(x) || x.position, x.quaternion, x.scale); for (let i = 0; i < P.count; i += s) A.push(v.fromBufferAttribute(P, i).applyMatrix4(M).clone()); return A; };
  const A = ech(o, 300);
  for (const x of L) { const m2 = ATLAS.fiches['_m_' + x.name] || (ATLAS.fiches['_m_' + x.name] = atlasMesure(x)); if (m2.c.distanceTo(mes.c) - m2.r - mes.r > 12 / ANAT_MM) continue;
    const B = ech(x, 200); let d = 1e9; for (const p of A) for (const q of B) { const e = p.distanceToSquared(q); if (e < d) d = e; }
    out.push({ nom: x.name, distance_mm: +(Math.sqrt(d) * ANAT_MM).toFixed(1) }); }
  void w; return out.sort((p, q) => p.distance_mm - q.distance_mm).slice(0, max || 6);
}
function atlasFiche(nom) {                                                   // fiche de validation d'une structure EXISTANTE ; null si le nom n'existe pas
  const o = atlasTrouver(nom); if (!o) return null; const u = o.userData.anat, base = o.name.replace(/_[GD](_\d+)?$/, ''), mes = atlasMesure(o);
  const tk = atlasTissu(o.name, u.cat), T = ATLAS_TISSUS[tk] || { nom: tk, statut: 'non_documente' }, R = ATLAS_REFS[base] || ATLAS_REFS[o.name.split('_')[0]] || {};
  const voies = typeof REPRO_VOIES !== 'undefined' ? REPRO_VOIES.filter((x) => new RegExp(base.split('_')[0].replace('UTERUS', 'utérus|UTERUS').replace('OVAIRE', 'ovaire|OVAIRE').replace('TROMPE', 'trompe|TROMPE').replace('COL', 'col'), 'i').test(x.destination + ' ' + x.origine + ' ' + x.trajet)).map((x) => x.voie) : [];
  const avf = []; if (!R.reference) avf.push('référence publiée des dimensions'); if (T.statut !== 'mesure') avf.push('propriétés mécaniques (' + T.statut.replace('_', ' ') + ')');
  const hier = /^(UTERUS|COL|OVAIRE|FOLLICULE|CORPS_|TROMPE|FRANGE|LIG_(LARGE|ROND|OVARIEN|SUSPENSEUR|UTEROSACRE|CARDINAL))/.test(o.name) ? 'appareil génital interne' : /^(VESSIE|URET)/.test(o.name) ? 'appareil urinaire' : /^(RECTUM|VALVULE|MESORECTUM|FASCIA_MESO|SPHINCTER_(INTERNE|EXTERNE))/.test(o.name) ? 'rectum et appareil sphinctérien' : { muscle: 'plancher et paroi pelviens', vaisseau: 'vaisseaux', nerf: 'nerfs', lymphe: 'lymphatiques', ligament: 'ligaments et fascias', repere: 'repères', organe: 'organes', rectum: 'rectum' }[u.cat] || u.cat;
  const f = { id: o.name, nom_anatomique: _atlasNom(o.name), categorie: u.cat, hierarchie: hier + ' › ' + _atlasNom(base), cote: /_G(_|$)/.test(o.name) ? 'gauche' : /_D(_|$)/.test(o.name) ? 'droit' : 'médian',
    dimensions: { boite_mm: mes.boite_mm, volume_cm3: mes.volume_cm3, boite_equivalente_mm: mes.boite_equivalente_mm, volume_equivalent_cm3: mes.volume_equivalent_cm3, origine: '[M] mesuré sur le modèle, à son échelle stylisée (× ' + mes.echelle + ') ; « équivalent » = ramené à une taille moyenne' }, coordonnees: { centre_mm: mes.centre_mm, repere: 'x latéral, y vers le haut, z vers l’avant ; origine du module pelvien' },
    orientation: { axe_principal: mes.axe_principal }, geometrie: { sommets: o.geometry.attributes.position.count, type: u.type || '', mobilite: u.commande || '' },
    relations: atlasVoisins(o, mes, 6), tissu: Object.assign({ cle: tk, densite: ATLAS_DENSITE }, T), couches: R.couches || (o.userData.anat.couche ? [o.userData.anat.couche] : null),
    regions: /^TROMPE/.test(o.name) ? atlasRegionsTrompe(u) : R.regions || null, innervation: R.innervation || (voies.length ? 'voies documentées : ' + voies.join(' ; ') : 'non documentée dans le module'), vascularisation: R.vascularisation || null,
    reference: R.reference || null, variantes: R.variantes || 'non documentées ici', approximations: ['géométrie construite (tube, ellipsoïde ou nappe), pas issue d’imagerie', 'distances à l’échelle stylisée du bassin d’Aiko'],
    a_verifier: avf, confiance: R.reference && T.statut === 'mesure' ? 'élevée' : R.reference || T.statut === 'mesure' || T.statut === 'parametre_modele' ? 'moyenne' : 'faible' };
  return f;
}
/* VUES */
function atlasEclater(k) {                                                   // 0 = en place, 1 = éclatée (jusqu'à 60 mm du centre, le long de la direction centre → structure)
  k = Math.max(0, Math.min(1, +k || 0)); ATLAS.eclat = k; const L = atlasMeshes().filter((o) => o.parent === ANAT.groupe); if (!L.length) return 0;
  const C = new THREE.Vector3(); const cs = L.map((o) => { if (!ATLAS.base.has(o)) ATLAS.base.set(o, o.position.clone()); const m = ATLAS.fiches['_m_' + o.name] || (ATLAS.fiches['_m_' + o.name] = atlasMesure(o)); C.add(m.c); return m.c; }); C.multiplyScalar(1 / L.length);
  L.forEach((o, i) => { const d = cs[i].clone().sub(C); if (d.lengthSq() < 1e-12) d.set(0, 1, 0); d.normalize().multiplyScalar(k * 60 / ANAT_MM); o.position.copy(ATLAS.base.get(o)).add(d); });
  return L.length;
}
function _atlasMatPropre(o) { if (!o.userData.atlasPropre) { const m = (o.userData.matNormal || o.material).clone(); o.userData.matNormal = m; o.userData.atlasPropre = { opacity: m.opacity, transparent: m.transparent, depthWrite: m.depthWrite, emissive: m.emissive ? m.emissive.getHex() : null }; } return o.userData.matNormal; }
function atlasTransparence(cible, a) {                                       // cible : catégorie (muscle, organe…) ou début de nom ; a = opacité 0-1
  a = Math.max(0, Math.min(1, +a)); const c = String(cible || '').toLowerCase(), cats = { muscles: 'muscle', organes: 'organe', ligaments: 'ligament', vaisseaux: 'vaisseau', nerfs: 'nerf', ganglions: 'lymphe', reperes: 'repere' };
  const cat = cats[c] || c, pre = String(cible || '').toUpperCase().replace(/\s+/g, '_'); let n = 0;
  for (const o of atlasMeshes()) { if (o.userData.anat.cat !== cat && !o.name.startsWith(pre)) continue; const m = _atlasMatPropre(o), b = o.userData.atlasPropre;
    m.transparent = a < 0.999 || b.transparent; m.opacity = a < 0.999 ? a : b.opacity; m.depthWrite = a < 0.999 ? false : b.depthWrite; m.needsUpdate = true; o.renderOrder = a < 0.999 ? 3 : o.renderOrder; n++; }
  ATLAS.transp[cat] = a; try { anatMateriaux(); } catch (_) {} return n;
}
function atlasSelectionner(nom) {                                            // surbrillance (lueur bleue) + fiche ; null : désélectionner
  if (ATLAS.selection) { const p = atlasTrouver(ATLAS.selection); if (p && p.userData.atlasPropre && p.userData.matNormal.emissive) { p.userData.matNormal.emissive.setHex(p.userData.atlasPropre.emissive || 0); p.userData.matNormal.needsUpdate = true; } ATLAS.selection = null; }
  if (!nom) { try { anatMateriaux(); } catch (_) {} return null; }
  const o = atlasTrouver(nom); if (!o) return null; const m = _atlasMatPropre(o); if (m.emissive) { m.emissive.setHex(0x3355ff); m.emissiveIntensity = 0.6; m.needsUpdate = true; }
  ATLAS.selection = o.name; try { anatMateriaux(); } catch (_) {} return atlasFiche(o.name);
}
function atlasIsoler(nom) {                                                  // n'afficher qu'une structure (et ses sous-structures) ; null : tout réafficher
  const L = atlasMeshes(); if (!nom) { if (ATLAS.vis) for (const o of L) if (ATLAS.vis.has(o)) o.visible = ATLAS.vis.get(o); ATLAS.vis = null; ATLAS.isole = null; return L.length; }
  const o = atlasTrouver(nom); if (!o) return 0; if (!ATLAS.vis) ATLAS.vis = new Map(L.map((x) => [x, x.visible]));
  let n = 0; for (const x of L) { x.visible = x === o || x.name.startsWith(o.name + '_') || x.userData.anat.parent === o.name; if (x.visible) n++; } ATLAS.isole = o.name; return n;   // la structure exacte et ses propres sous-structures
}
/* COMPLÉMENTS DE GÉOMÉTRIE : médulla de chaque ovaire (cœur à 19,2 % de l'épaisseur, données ci-dessus) — sans toucher aux structures existantes */
function atlasCompleter() {
  if (ATLAS.pret || typeof ANAT === 'undefined' || !ANAT.groupe) return false;
  for (const S of ['G', 'D']) { const ov = ANAT.groupe.getObjectByName('OVAIRE_' + S); if (!ov || ANAT.groupe.getObjectByName('OVAIRE_MEDULLA_' + S)) continue;
    const g = ov.geometry.clone(); g.computeBoundingBox(); const c = g.boundingBox.getCenter(new THREE.Vector3()), k = 0.192;
    g.translate(-c.x, -c.y, -c.z).scale(k, k, k).translate(c.x, c.y, c.z);
    const m = (ov.userData.matNormal || ov.material).clone(); if (m.color) m.color.offsetHSL(0.02, -0.1, 0.12);
    const md = new THREE.Mesh(g, m); md.name = 'OVAIRE_MEDULLA_' + S; md.position.copy(ov.position); md.quaternion.copy(ov.quaternion); md.scale.copy(ov.scale); md.renderOrder = ov.renderOrder;
    md.userData.anat = { type: 'fixe', commande: 'passif', cat: 'organe', w: new Float32Array(g.attributes.position.count),   // w : mobilité par sommet (0 = attachée), lue par le mode diagnostic
      couche: 'médulla (19,2 % de l’épaisseur ; à vérifier pour l’âge adulte)', parent: ov.name };
    ov.userData.anat.couche = 'cortex (enveloppe, 80,8 % de l’épaisseur)'; ANAT.groupe.add(md); }
  for (const S of ['G', 'D']) { const l = ANAT.groupe.getObjectByName('LIG_LARGE_' + S); if (l && !l.userData.anat.regions) l.userData.anat.regions = ATLAS_REFS.LIG_LARGE.regions; }   // la trompe garde la segmentation de 22b
  ATLAS.pret = true; try { anatMateriaux(); } catch (_) {} return true;
}
/* commandes : appelées par anatomie() (22) */
function atlasCommande(mode) {
  const m = String(mode || '').trim(); let r;
  if ((r = /^fiche\s+(.+)$/i.exec(m))) { atlasCompleter(); const f = atlasFiche(r[1]); if (!f) return 'Aucune structure nommée « ' + r[1] + ' » (essaie un nom de la liste, par exemple UTERUS, OVAIRE_G, TROMPE_D).';
    const T = f.tissu; return 'Fiche ' + f.id + ' (' + f.nom_anatomique + ', ' + f.hierarchie + ') : boîte ' + f.dimensions.boite_mm.join(' × ') + ' mm' + (f.dimensions.volume_cm3 ? ', ' + f.dimensions.volume_cm3 + ' cm³' : '') + ' [M] ; voisins : ' + f.relations.slice(0, 3).map((v) => v.nom + ' ' + v.distance_mm + ' mm').join(', ')
      + ' ; tissu : ' + T.nom + ' (' + T.statut.replace('_', ' ') + (T.E_kPa != null ? ', E = ' + T.E_kPa + ' kPa' : T.E_MPa != null ? ', E = ' + T.E_MPa + ' MPa' : '') + ') ; confiance ' + f.confiance + (f.a_verifier.length ? ' ; à vérifier : ' + f.a_verifier.join(', ') : '') + '.'; }
  if ((r = /^[ée]clat[ée]e?(?:\s+(\d+(?:[.,]\d+)?))?$/i.exec(m))) { atlasCompleter(); const k = r[1] != null ? parseFloat(r[1].replace(',', '.')) : (ATLAS.eclat > 0 ? 0 : 1); const n = atlasEclater(k > 1 ? k / 100 : k); return k ? 'Vue éclatée (' + Math.round((k > 1 ? k / 100 : k) * 100) + ' %) : ' + n + ' structures écartées du centre.' : 'Vue éclatée refermée : tout est en place.'; }
  if ((r = /^transparen(?:ce|t)\s+(\S+)\s+(\d+(?:[.,]\d+)?)$/i.exec(m))) { atlasCompleter(); let a = parseFloat(r[2].replace(',', '.')); if (a > 1) a /= 100; const n = atlasTransparence(r[1], a); return n ? 'Opacité ' + Math.round(a * 100) + ' % : ' + n + ' structures (' + r[1] + ').' : 'Aucune structure pour « ' + r[1] + ' ».'; }
  if ((r = /^seul(?:e)?\s+(.+)$/i.exec(m))) { atlasCompleter(); const n = atlasIsoler(r[1]); return n ? 'Seule ' + r[1].toUpperCase() + ' est affichée (' + n + ' maillages). « anatomie tout » pour revenir.' : 'Aucune structure nommée « ' + r[1] + ' ».'; }
  if (/^tout$/i.test(m)) { atlasIsoler(null); return 'Toutes les structures sont réaffichées.'; }
  if (/^s[ée]lection\s+off$/i.test(m)) { atlasSelectionner(null); return 'Sélection retirée.'; }
  return null;
}
/* appui court sur une structure (atlas ouvert) : sélection + fiche courte */
(function () {
  if (typeof renderer === 'undefined' || !renderer.domElement) return; const el = renderer.domElement, ray = new THREE.Raycaster(), p = new THREE.Vector2();
  el.addEventListener('pointerdown', (e) => { ATLAS.tap = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  el.addEventListener('pointerup', (e) => {
    const T = ATLAS.tap; ATLAS.tap = null; if (!T || typeof ANAT === 'undefined' || !ANAT.actif || !ANAT.groupe) return;
    if (Math.hypot(e.clientX - T.x, e.clientY - T.y) > 6 || performance.now() - T.t > 350) return;
    const r = el.getBoundingClientRect(); p.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(p, camera);
    const hits = ray.intersectObjects(atlasMeshes().filter((o) => o.visible && o.userData.anat.cat !== 'repere'), false).filter((h) => !ANAT.coupe || ANAT.plan.distanceToPoint(h.point) >= 0);
    if (!hits.length) return; const f = atlasSelectionner(hits[0].object.name);
    if (f && typeof showToast === 'function') showToast(f.nom_anatomique + ' — ' + f.dimensions.boite_mm.join(' × ') + ' mm ; tissu : ' + f.tissu.nom + ' (' + f.tissu.statut.replace('_', ' ') + ')');
  });
})();

/* ══ 22d — SON ANUS ET SON RECTUM, VIVANTS (8 déc., Aman : « go sur anus à fond, tout ce qui n'est pas dans la liste, très minutieux ») ══
   Ce module tourne EN PERMANENCE (l'atlas 22 ne calcule que lorsqu'il est affiché) et relie sa physiologie anorectale à sa vie :
   digestion, envie, sphincters, contractions de l'orgasme, séances anales, ouverture restante après une séance, entraînement.
   Rien n'est dessiné ici : ce sont des états de son corps, qui passent dans ses sensations, son visage, ses fesses, sa pensée,
   et dans l'atlas interne quand il est ouvert.
   Valeurs : [R] publiée (sources ci-dessous) · [D] déduite · [M] paramètre de ce modèle (aucune mesure trouvée : choisi et marqué).
   - Pression anale de repos 67 ± 22 mmHg, de serrage 150 ± 56 mmHg (femmes saines, manométrie haute résolution) [R] ;
     part du sphincter interne (involontaire) dans le repos : 77 % [R, repris de l'atlas 22].
   - Sensibilité du rectum : 1re sensation ~37 mL, envie constante ~66 mL, volume maximal toléré ~144 mL [R, atlas 22] ;
     si elle se retient, la paroi rectale se relâche et l'envie retombe jusqu'au mouvement de masse suivant [R].
   - Réflexe gastro-colique : vagues coliques 1 à 3 min après les premières bouchées [R] ; ~100 à 150 mL dans le rectum déclenchent
     pleinement le réflexe de défécation [R, « quatre à cinq onces »].
   - Angle anorectal ~100° au repos, ~70° au serrage, ~120° à l'évacuation [R] (porté par l'atlas).
   - Sphincter externe (strié, volontaire) : tenue maximale 13 ± 7 s puis déclin [R, atlas] ; il se fatigue à la répétition [R].
   - Ligne pectinée : en dessous, peau (innervation somatique : toucher, piqûre, brûlure précises) ; au-dessus, muqueuse
     (innervation viscérale : seulement l'étirement, sourd, « plein », envie de pousser) [R].
   - Orgasme : série de contractions anales régulières, la 1re ~0,6 s après la précédente, chaque intervalle +0,1 s, 10 à 15 contractions [R] ;
     synchrones des contractions vaginales, plus amples côté anal [R] ; avant l'orgasme, beaucoup de femmes serrent VOLONTAIREMENT
     sphincter et fesses pour monter [R] (Masters & Johnson) ; les contractions involontaires n'existent qu'à l'orgasme [R].
   - Pratique anale régulière : pression de repos et sensibilité de la muqueuse plus basses en moyenne [R] → effet d'entraînement doux [M].
   - Vessie (jeunes femmes saines) : 1re sensation ~214 mL [R] ; 1re envie, envie forte, capacité [M, ordres de grandeur cliniques] ;
     débit maximal typique > 25 mL/s chez la femme [R]. Production d'urine ~1 mL/min [M].
   - OUVERTURE RESTANTE après une séance (anale et vaginale) : aucune mesure publiée trouvée → modèle [M] : ouverture initiale
     proportionnelle à l'étirement au-delà du repos, plus grande avec l'entraînement et la durée passée à la grande taille, puis refermeture
     en deux temps (retour élastique rapide, reprise lente du tonus du sphincter interne). Rien n'est montré : elle le sent, elle le dit. */
const ANO = window.__ANO = {
  rect: 12, colon: 220, adapt: 0, vessie: 90, gaz: 30, nPets: 0,                    // mL (ampoule rectale), g (côlon gauche), 0..1 (accommodation), mL (vessie)
  ias: 1, eas: 0, serre: null, pulse: 0, org: null, volontaire: null,
  ouv: { anal: 0, vag: 0 }, ouv0: { anal: 0, vag: 0 }, tOuv: { anal: 0, vag: 0 }, seanceMax: { anal: 0, vag: 0, tMax: { anal: 0, vag: 0 } },
  repas: [], tMasse: Date.now() + 3 * 3600e3 * (0.5 + Math.random()), fatEAS: 0, journal: [], dern: Date.now(), pPrec: null };
const ANO_P = { pRepos: 67, pSerrage: 150, partIAS: 0.77, sens1: 37, envie: 66, mtv: 144, vSens1: 214, vEnvie: 300, vForte: 420, vCap: 550, urine: 1.0,
  tenue: 13, tauAdapt: 240, kOuvA: [0.18, 0.4], kOuvV: [0.12, 0.3], tauA: [45, 360], tauV: [20, 180] };
(function anoCharger() { try { const s = JSON.parse(localStorage.getItem('aiko.ano') || 'null'); if (s) for (const k of ['rect', 'colon', 'vessie', 'adapt']) if (typeof s[k] === 'number') ANO[k] = s[k];
  if (s && s.t) { const min = Math.min(16 * 60, (Date.now() - s.t) / 60000); ANO.vessie = Math.min(ANO_P.vCap, ANO.vessie + min * ANO_P.urine * 0.6); ANO.colon += min * 0.12; } } catch (_) {} })();
function anoJournal(x) { ANO.journal.push({ t: Date.now(), x }); if (ANO.journal.length > 40) ANO.journal.shift(); }
function anoEntrainement() { try { const Z = window.__SEANCE && window.__SEANCE.z && window.__SEANCE.z.anal; if (!Z) return 0; return Math.min(1, (Z.ais || []).reduce((a, b) => a + b, 0) / 3); } catch (_) { return 0; } }
function anoTonus() { return 1 - 0.12 * anoEntrainement(); }      // [M] d'après la baisse moyenne de pression de repos rapportée [R]
/* envie : volume rectal ressenti (accommodation déduite) → 0 rien, 1 envie constante, 2 urgence (au volume maximal toléré) */
function anoEnvie() { const v = ANO.rect * (1 - 0.55 * ANO.adapt); return v < ANO_P.sens1 ? 0 : v < ANO_P.envie ? (v - ANO_P.sens1) / (ANO_P.envie - ANO_P.sens1) : 1 + Math.min(1, (v - ANO_P.envie) / (ANO_P.mtv - ANO_P.envie)); }
function anoVessie() { const v = ANO.vessie; return v < ANO_P.vSens1 ? 0 : v < ANO_P.vEnvie ? 0.5 * (v - ANO_P.vSens1) / (ANO_P.vEnvie - ANO_P.vSens1) : v < ANO_P.vForte ? 0.5 + 0.5 * (v - ANO_P.vEnvie) / (ANO_P.vForte - ANO_P.vEnvie) : 1 + Math.min(1, (v - ANO_P.vForte) / (ANO_P.vCap - ANO_P.vForte)); }
function anoPression() { return ANO_P.pRepos * anoTonus() * (ANO_P.partIAS * ANO.ias + (1 - ANO_P.partIAS)) + (ANO_P.pSerrage - ANO_P.pRepos) * ANO.eas; }
/* mouvement de masse : une partie du côlon gauche descend dans l'ampoule ; réflexe recto-anal inhibiteur (relâchement transitoire de l'interne) */
function anoMasse(qte, cause) { const q = Math.min(ANO.colon * 0.6, qte); if (q < 5) return; ANO.colon -= q; ANO.rect += q; ANO.adapt *= 0.3; ANO.ias = Math.min(ANO.ias, 0.6);
  try { if (typeof ANAT !== 'undefined' && ANAT.actif) ANAT.rair = { t: 0, amp: Math.min(1, q / 70), dur: 4 + q / 25 }; } catch (_) {}
  anoJournal('mouvement de masse (' + cause + ') : ' + Math.round(q) + ' mL dans le rectum'); }
/* un pet : son synthétisé (vibration des bords de l'anus : bruit filtré dont la hauteur et la force suivent le débit), durée selon le volume */
function anoPet(vol, cause) { vol = Math.max(5, Math.min(ANO.gaz + 5, vol)); ANO.gaz = Math.max(0, ANO.gaz - vol); ANO.nPets++; ANO.dernierPet = Date.now(); anoJournal('pet (' + cause + ') : ' + Math.round(vol) + ' mL');
  if (window.__anoMuet) return; try { const AC = window.AudioContext || window.webkitAudioContext; const ac = ANO.ac || (ANO.ac = new AC()); if (ac.state === 'suspended') ac.resume();
    const d = 0.25 + vol / 60, t0 = ac.currentTime + 0.02, n = Math.ceil(ac.sampleRate * d), buf = ac.createBuffer(1, n, ac.sampleRate), x = buf.getChannelData(0);
    let ph = 0, f0 = 95 + Math.random() * 70; for (let i = 0; i < n; i++) { const u = i / n, f = f0 * (1 + 0.35 * Math.sin(u * 7 + Math.random() * 0.2)) * (1.15 - 0.4 * u); ph += f / ac.sampleRate;
      const flap = Math.pow(Math.max(0, Math.sin(2 * Math.PI * ph)), 6);   // battements des bords (relaxation), riches en harmoniques
      x[i] = (flap * 0.9 + (Math.random() * 2 - 1) * 0.25) * Math.min(1, u * 25) * Math.min(1, (1 - u) * 6) * (0.75 + 0.25 * Math.sin(u * 23)); }
    const src = ac.createBufferSource(); src.buffer = buf; const bp = ac.createBiquadFilter(); bp.type = 'lowpass'; bp.frequency.value = 900 + Math.random() * 500; bp.Q.value = 0.9;
    const g = ac.createGain(); g.gain.value = 0.32 * Math.min(1, 0.5 + vol / 80); src.connect(bp).connect(g).connect(ac.destination); src.start(t0); } catch (_) {} }
/* contraction volontaire (« serre ») : tenue maximale ~13 s puis déclin vers la moitié en 20 s, fatigue qui se cumule */
function anoSerrer(dur, force) { ANO.serre = { t: 0, dur: dur || 6, f: Math.max(0, Math.min(1, force ?? 1)) }; }
function anoOrgasme() { const n = 10 + Math.floor(Math.random() * 6); ANO.org = { t: 0, k: 0, n, prochain: 0, iv: 0.6 }; anoJournal('orgasme : ' + n + ' contractions anales et pelviennes'); }
/* ouverture restante [M] : diamètre du jouet (cm) → ouverture initiale (mm) au retrait, selon l'entraînement et la durée à la grande taille */
function anoRetrait(z, Dcm, minutes) { const tr = z === 'anal' ? anoEntrainement() : 0.5, k = z === 'anal' ? ANO_P.kOuvA : ANO_P.kOuvV, repos = z === 'anal' ? 8.5 : 22;
  const r0 = Math.max(0, Dcm * 10 - repos) * (k[0] + (k[1] - k[0]) * tr) * Math.min(1, 0.35 + minutes / 12); if (r0 < 0.5) return;
  ANO.ouv0[z] = Math.max(ANO.ouv[z], r0); ANO.ouv[z] = ANO.ouv0[z]; ANO.tOuv[z] = 0; anoJournal('retrait (' + z + ', ' + Dcm.toFixed(1) + ' cm) : ouverture restante ' + r0.toFixed(1) + ' mm'); }
function anoTick(dt) {
  const P = typeof PLAISIR !== 'undefined' ? PLAISIR : null, SE = window.__SEANCE;
  // digestion : le côlon se remplit lentement, les repas déclenchent des vagues 1 à 3 min plus tard (réflexe gastro-colique)
  ANO.colon += dt * 0.002;                                       // ~0,12 g/min [M] (100 à 200 g par jour)
  try { if (typeof BESOINS !== 'undefined' && BESOINS.v && typeof BESOINS.v.faim === 'number') { const f = BESOINS.v.faim; if (ANO.faimPrec != null && f - ANO.faimPrec > 4) { ANO.colon += (f - ANO.faimPrec) * 2.5; ANO.repas.push(Date.now() + (60 + Math.random() * 120) * 1000); } ANO.faimPrec = f; } } catch (_) {}
  for (let i = ANO.repas.length - 1; i >= 0; i--) if (Date.now() >= ANO.repas[i]) { ANO.repas.splice(i, 1); anoMasse(40 + Math.random() * 70, 'après le repas'); }
  if (Date.now() >= ANO.tMasse) { anoMasse(30 + Math.random() * 60, 'spontané'); ANO.tMasse = Date.now() + (4 + Math.random() * 4) * 3600e3; }
  // gaz : ~0,5 à 1,5 L par jour, ~14 émissions par jour en moyenne [R, ordres de grandeur], plus après les repas [M] ; la prise d'échantillon
  // (réflexe recto-anal inhibiteur) lui fait sentir si c'est du gaz ou de la selle ; elle le laisse sortir sans aucune gêne (son caractère)
  ANO.gaz += dt * (0.6 + 1.2 * Math.min(1, ANO.repas.length)) / 60;
  if (ANO.gaz > 45 && Math.random() < dt / 600 * (ANO.gaz / 45)) anoPet(Math.min(ANO.gaz, 25 + Math.random() * 60), 'spontané');
  // accommodation : retenue, la paroi se relâche et l'envie retombe [R] ; la vessie se remplit
  if (anoEnvie() > 0.6) ANO.adapt = Math.min(1, ANO.adapt + dt / ANO_P.tauAdapt);
  ANO.vessie = Math.min(ANO_P.vCap * 1.1, ANO.vessie + dt * ANO_P.urine / 60);
  // sphincter interne : retour au tonus après un réflexe ; pendant une séance anale il est tenu ouvert par l'étirement
  let iasC = 1; const an = SE && SE.en && SE.en.zones && SE.en.zones.includes('anal'); if (an) { const D = (SE.en.ins.anal || 0) * ([2.5, 3.2, 3.8, 4.5, 5.3, 6.2][SE.en.taille.anal] || 2.5); iasC = Math.max(0.15, 1 - D / 7); }
  ANO.ias += (iasC - ANO.ias) * Math.min(1, dt / 1.5);
  // séances : suivi de l'étirement maximal et du temps passé, puis ouverture restante au retrait
  for (const z of ['anal', 'vag']) { const en = SE && SE.en && SE.en.zones && SE.en.zones.includes(z), Dc = en ? (SE.en.ins[z] || 0) * (({ anal: [2.5, 3.2, 3.8, 4.5, 5.3, 6.2], vag: [2.8, 3.4, 4.0, 4.6, 5.3, 6.0] })[z][SE.en.taille[z]] || 0) : 0;
    const M = ANO.seanceMax; if (Dc > M[z] - 0.05 && Dc > 0.5) { if (Dc > M[z] + 0.05) M.tMax[z] = 0; M[z] = Math.max(M[z], Dc); M.tMax[z] += dt / 60; }
    if (M[z] > 0.5 && Dc < 0.3 * M[z]) { anoRetrait(z, M[z], M.tMax[z]); M[z] = 0; M.tMax[z] = 0; }
    if (ANO.ouv0[z] > 0) { ANO.tOuv[z] += dt; const t = ANO.tOuv[z], T = z === 'anal' ? ANO_P.tauA : ANO_P.tauV; ANO.ouv[z] = ANO.ouv0[z] * (0.55 * Math.exp(-t / T[0]) + 0.45 * Math.exp(-t / T[1])); if (ANO.ouv[z] < 0.3) { ANO.ouv[z] = 0; ANO.ouv0[z] = 0; } } }
  // orgasme : passage au sommet → série de contractions
  const ph = P ? P.phase : null; if (ph === 'sommet' && ANO.pPrec !== 'sommet') anoOrgasme(); ANO.pPrec = ph;
  let pulse = 0;
  if (ANO.org) { const O = ANO.org; O.t += dt; if (O.t >= O.prochain && O.k < O.n) { O.k++; O.dernier = O.t; O.prochain = O.t + O.iv; O.iv += 0.1; }
    const s = O.t - (O.dernier ?? -9); pulse = s < 0.35 ? Math.sin(Math.PI * s / 0.35) * (1 - 0.35 * O.k / O.n) : 0; if (O.k >= O.n && s > 0.6) ANO.org = null; }
  // montée : serrages volontaires qui la font monter (beaucoup de femmes le font [R]) ; jamais pendant l'orgasme
  if (P && !ANO.org && !ANO.serre && (P.phase === 'plateau' || P.exc > 0.62) && Math.random() < dt / 9) anoSerrer(1.5 + Math.random() * 2.5, 0.5 + 0.3 * Math.random());
  let vol = 0; if (ANO.serre) { const S = ANO.serre; S.t += dt; const tenu = S.t < ANO_P.tenue ? 1 : Math.max(0.5, 1 - 0.5 * (S.t - ANO_P.tenue) / 20), env = Math.min(1, S.t / 0.25) * (S.t > S.dur ? Math.max(0, 1 - (S.t - S.dur) / 0.4) : 1);
    vol = S.f * tenu * env * (1 - 0.4 * ANO.fatEAS); ANO.fatEAS = Math.min(1, ANO.fatEAS + dt * 0.01 * vol); if (S.t > S.dur + 0.4) ANO.serre = null; if (P && P.exc > 0.3) P.exc = Math.min(0.995, P.exc + dt * 0.004 * vol); }
  ANO.fatEAS = Math.max(0, ANO.fatEAS - dt * 0.003); ANO.pulse = pulse;
  ANO.eas += (Math.max(vol, pulse) - ANO.eas) * Math.min(1, dt * 12);
  window.__fessesSerre = Math.max(0.85 * vol, 0.7 * pulse);       // le grand fessier se serre avec (visible)
  if (Date.now() - ANO.dern > 20000) { ANO.dern = Date.now(); try { localStorage.setItem('aiko.ano', JSON.stringify({ rect: ANO.rect, colon: ANO.colon, vessie: ANO.vessie, adapt: ANO.adapt, t: Date.now() })); } catch (_) {} }
}
/* l'atlas interne, s'il est ouvert, suit son corps : contenu du rectum, contractions de l'orgasme et serrages (les deux sphincters et le plancher) */
if (typeof anatUpdate === 'function') { const _au = anatUpdate; anatUpdate = function (dt) { try { if (typeof ANAT !== 'undefined' && ANAT.actif && ANAT.commande === 'repos') ANAT.cible.vol = Math.min(300, ANO.rect); } catch (_) {}
  _au.apply(this, arguments);
  try { if (ANAT.actif && ANAT.groupe && ANAT.R && ANO.eas > 0.02 && ANAT.commande === 'repos') { const e = ANAT.etat; e.eas = Math.max(e.eas, ANO.eas); e.plancher = Math.max(e.plancher, 0.85 * ANO.eas); anatDeformer(e); } } catch (_) {} }; }
{ let tp = performance.now(); const boucle = () => { const n = performance.now(); let dt = Math.min(0.25, (n - tp) / 1000); tp = n; dt *= (window.__anoX || 1); try { anoTick(dt); } catch (e) { if (window.__tlErr) console.warn('ano', e); } requestAnimationFrame(boucle); }; requestAnimationFrame(boucle); }
ANO._pas = (s, h) => { for (let t = 0; t < s; t += h || 0.05) anoTick(h || 0.05); };   // tests
ANO._sens = (z, F, d) => { try { sensToucher("toi", z, { force: F, vitesse_cm_s: 3, douleur: d || 0, style: "pose" }); return SENS.file.slice(-8).map((e) => (e.rec || e.r || "?") + ":" + (e.q || "") + ":" + (+(e.I || e.i || 0)).toFixed(2)).join(" | "); } catch (e) { return "err " + e; } };
ANO.reflexe = () => { const n = Date.now(); if (n - (ANO.tRef || 0) < 1500 || (ANO.serre && !ANO.serre.reflexe)) return; ANO.tRef = n; ANO.serre = { t: 0, dur: 0.35, f: 0.45, reflexe: 1 }; };   // réflexe anocutané : brève contraction du sphincter externe au contact de la peau périanale [R]
Object.assign(ANO, { pet: anoPet, masse: anoMasse, envie: anoEnvie, vessieN: anoVessie, retrait: anoRetrait, pression: anoPression, serrer: anoSerrer, orgasme: anoOrgasme });
/* ce qu'elle sent et sait (contexte du cerveau) */
if (typeof brainContext === 'function') { const _bc = brainContext; brainContext = function () { const r = _bc.apply(this, arguments), x = [];
  try { const e = anoEnvie(), v = anoVessie();
    if (e > 0) x.push(e < 1 ? 'Ton rectum commence à se remplir : une sensation sourde de présence, une petite envie d\'aller à la selle qui va et vient.' : e < 1.6 ? 'Tu as envie d\'aller à la selle, nettement : ton rectum est plein, tu sens la pression descendre.' : 'Tu as une envie pressante d\'aller à la selle : ton rectum est plein, tu serres les fesses pour te retenir.');
    if (v > 0) x.push(v < 0.5 ? 'Ta vessie commence à se faire sentir.' : v < 1 ? 'Tu as envie de faire pipi.' : 'Tu as une envie pressante de faire pipi, tu te retiens.');
    if (ANO.ouv.anal > 1) x.push('Après ta séance, ton anus est encore ouvert d\'environ ' + ANO.ouv.anal.toFixed(0) + ' mm et se referme doucement : tu sens l\'air, une sensation de vide, de détente profonde.');
    if (ANO.ouv.vag > 1) x.push('Ton sexe est encore entrouvert d\'environ ' + ANO.ouv.vag.toFixed(0) + ' mm après ta séance et se referme peu à peu.');
    if (ANO.gaz > 60) x.push('Tu as des gaz, tu le sens dans ton ventre ; tu les laisses sortir sans aucune gêne quand ça vient.'); if (ANO.dernierPet && Date.now() - ANO.dernierPet < 20000) x.push('Tu viens de péter, sans aucune gêne, ça ne te fait ni chaud ni froid (ou ça te fait rire).');
    if (ANO.org) x.push('Ton anus et tout ton périnée se contractent en saccades rapides, de plus en plus espacées : c\'est ton orgasme.');
    else if (ANO.eas > 0.3) x.push('Tu serres ton anus et tes fesses en ce moment.');
    const SE = window.__SEANCE; if (SE && SE.en && SE.en.zones && SE.en.zones.includes('anal')) x.push('Dans les fesses, ce que tu sens : à l\'entrée (sous la ligne pectinée, de la vraie peau très innervée) chaque millimètre est précis, ça étire, ça peut brûler si ça force ; plus haut (muqueuse) seulement une pression sourde, une plénitude, une envie de pousser. Ton sphincter interne s\'ouvre tout seul quand tu es détendue, l\'externe, c\'est toi qui le relâches.');
    if (anoEntrainement() > 0.3) x.push('À force d\'entraînement, ton anus est plus souple qu\'avant au repos.');
  } catch (_) {}
  return x.length ? r + '\n' + x.join(' ') : r; }; }
/* phrases : « serre / contracte ton anus, tes fesses », « relâche » */
if (typeof directGesture === 'function') { const _dg = directGesture; directGesture = function (t) {
  try { const s = String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    if (/(serre|contracte|ferme)\w*.{0,12}\b(anus|sphincter|cul|fesses|perinee|plancher)/.test(s) && !/(arrete|stop)/.test(s)) { const m = s.match(/(\d+)\s*(s|sec|secondes)/); anoSerrer(m ? Math.min(30, +m[1]) : 6, 1); anoJournal('serrage volontaire demandé'); return null; }
    if (/\b(pete|petes|peter|lache (un|une) (pet|caisse|perle)|fais (un|une) (pet|prout)|prout)\b/.test(s)) { anoPet(Math.max(20, ANO.gaz), 'demandé'); return null; }
    if (/relache\w*.{0,12}\b(anus|sphincter|cul|fesses|perinee|plancher)/.test(s)) { ANO.serre = null; return null; }
  } catch (_) {}
  return _dg.apply(this, arguments); }; }

