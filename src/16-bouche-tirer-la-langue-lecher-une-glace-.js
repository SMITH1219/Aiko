/* ══ BOUCHE : tirer la langue, lécher une glace, croquer une pomme, mâcher, avaler ══
   Ce qu'en dit la recherche (appliqué ici) :
   - mastication humaine : ≈ 1,46 cycle par seconde (± 0,21), une vingtaine de cycles par bouchée en moyenne ; la mâchoire s'ouvre presque droit
     puis se REFERME déportée du côté qui mâche (trajet « en goutte ») ; l'amplitude diminue quand l'aliment ramollit ; les lèvres restent jointes ;
   - langue sortie : FACS AU19 (MetaHuman « tongueOut ») ; son visage n'a qu'une forme de langue (sortie) : le balayage du coup de langue vient
     donc d'un petit mouvement de tête, langue tirée, comme on le fait vraiment sur une glace ;
   - parole : modèle JALI (mâchoire et lèvres pilotées séparément) → la mâchoire suit le volume réel de la voix (voir la boucle).
   PRÉCISION : l'aliment est amené AU CONTACT MESURÉ — la boule de glace sous le bout RÉEL de la langue (sommet du maillage, morphing + squelette),
   la pomme contre la lèvre du haut (point réel de la peau) — par un correcteur qui compare à chaque image où est l'aliment et où il doit être
   (même principe que ses mains sur sa peau). L'ouverture de la bouche est réglée sur la taille de ce qu'elle croque. */
const EAT = { corr: new THREE.Vector3(), app: new THREE.Vector3(), w: 0, tongue: null, tipIdx: -1, tip: new THREE.Vector3(), licks: 0, bites: 0, dirty: false, gap: null,
  _a: new THREE.Vector3(), _q: new THREE.Quaternion(), _f: new THREE.Vector3(), _u: new THREE.Vector3(), _l: new THREE.Vector3(), _c: new THREE.Vector3(), _d: new THREE.Vector3(), _o: {} };
const _ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

function eatAdjust(def, gt, tg0) { if (EAT.w > 0.001 && !window.__noEat) { EAT.app.copy(EAT.corr).multiplyScalar(EAT.w); tg0.add(EAT.app); } }   // (dans applyLib) la main qui tient l'aliment reçoit la correction mesurée à l'image d'avant
function eatTip(out) {                   // le bout RÉEL de sa langue, dans le monde : le sommet le plus en avant quand elle la tire (trouvé une fois), puis suivi image par image
  if (!EAT.tongue) { vrm.scene.traverse((o) => { if (!EAT.tongue && o.isMesh && /tongue/i.test(o.name) && o.morphTargetDictionary && o.morphTargetDictionary.tongueOut !== undefined) EAT.tongue = o; }); if (!EAT.tongue) return false; }
  const m = EAT.tongue;
  if (EAT.tipIdx < 0) {
    const inf = m.morphTargetInfluences, sv = Array.from(inf), n = m.geometry.attributes.position.count, v = new THREE.Vector3(); let best = -1e9;
    inf.fill(0); inf[m.morphTargetDictionary.tongueOut] = 1;
    for (let i = 0; i < n; i++) { m.getVertexPosition(i, v); m.localToWorld(v); const d = v.sub(EAT._a).dot(EAT._f); if (d > best) { best = d; EAT.tipIdx = i; } }
    for (let i = 0; i < inf.length; i++) inf[i] = sv[i];
  }
  m.getVertexPosition(EAT.tipIdx, out); m.localToWorld(out); return true;
}
function propBite(mesh, dirW, k) {       // une bouchée CREUSE la pomme : les sommets pris dans la morsure reculent sur une cavité ronde, la chair apparaît
  const ch = mesh.getObjectByName('chair'); if (!ch) return;
  const d = dirW.clone().applyQuaternion(mesh.getWorldQuaternion(new THREE.Quaternion()).invert()); d.y /= ch.scale.y; d.normalize();
  if (k) d.applyAxisAngle(new THREE.Vector3(0, 1, 0), (k % 2 ? 0.62 : -0.62) * Math.ceil(k / 2));           // elle tourne un peu la pomme : chaque bouchée à côté de la précédente
  const R = 0.034, rc0 = 0.0195, cc = d.clone().multiplyScalar(R + 0.0035), P = ch.geometry.attributes.position, C = ch.geometry.attributes.color, v = new THREE.Vector3(), w = new THREE.Vector3();
  const ex = new THREE.Vector3(0, 1, 0).cross(d).normalize(); if (ex.lengthSq() < 0.5) ex.set(1, 0, 0); const ey = new THREE.Vector3().crossVectors(d, ex);
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i); w.subVectors(v, cc); const dist = w.length();
    const th = Math.atan2(w.dot(ey), w.dot(ex)), rc = rc0 * (1 + 0.035 * Math.cos(th * 9));   // traces des dents : le bord de la morsure est festonné (≈ 9 empreintes sur le tour)
    if (dist < rc) { w.multiplyScalar(rc / Math.max(1e-6, dist)); v.copy(cc).add(w); P.setXYZ(i, v.x, v.y, v.z); const j = 0.9 + 0.1 * Math.sin(i * 7.3); C.setXYZ(i, 0.96 * j, 0.92 * j, 0.74 * j); }
    else if (dist < rc * 1.06) C.setXYZ(i, 0.82, 0.66, 0.44);                                               // le bord de la morsure (peau déchirée)
  }
  P.needsUpdate = true; C.needsUpdate = true; ch.geometry.computeVertexNormals();
}
function eatTrack(b, dt, lib, gt, lw) {  // passe différée (après la prise de l'objet) : mesure, correction, bouchées et coups de langue
  const S = PROPS_ST, E = lib && lib.eat;
  if (!E || !S.held || !S.mesh || !b.head || S.name !== lib.prop.n) {
    EAT.w = 0; EAT.corr.multiplyScalar(Math.max(0, 1 - dt * 6)); EAT.gap = null;
    if (E && gt < 0.5 && EAT.dirty && S.name === lib.prop.n) { if (S.mesh && S.mesh.parent) S.mesh.parent.remove(S.mesh); S.mesh = null; EAT.dirty = false; EAT.licks = 0; EAT.bites = 0; }   // elle en reprend : un aliment neuf
    return;
  }
  let w = 0; for (const [a, z] of E.wins) w = Math.max(w, Math.max(0, Math.min(1, (gt - a) / 0.4)) * Math.max(0, Math.min(1, (z - gt) / 0.3)));
  EAT.w = w * lw;
  if (w <= 0.001) { EAT.corr.multiplyScalar(Math.max(0, 1 - dt * 5)); EAT.gap = null; return; }
  b.head.updateWorldMatrix(true, false);
  const A = b.head.getWorldPosition(EAT._a), q = b.head.getWorldQuaternion(EAT._q), F = EAT._f.set(0, 0, 1).applyQuaternion(q), U = EAT._u.set(0, 1, 0).applyQuaternion(q);
  const L = EAT._l.copy(A).addScaledVector(U, -0.022).addScaledVector(F, 0.12);                             // lèvre du haut : point d'auteur, puis le VRAI point de peau le plus proche
  if (SURF.ok) { SURF.dirty = true; surfUpdate(); if (surfClosest(L, 0, EAT._o, 0.06) !== null) L.copy(EAT._o.point); }
  S.mesh.updateMatrixWorld(true);
  const C = EAT._c, D = EAT._d; let gap = null;
  if (E.kind === 'glace') {
    const boule = S.mesh.getObjectByName('boule'), n = E.licks.filter((k) => gt >= k[1]).length;
    if (n !== EAT.licks) { EAT.licks = n; EAT.dirty = true; const sc = 1 - 0.055 * n; boule.scale.set(sc, sc * 0.97, sc); S.mesh.updateMatrixWorld(true); }   // chaque coup de langue en emporte un peu
    const r = 0.03 * boule.scale.x; boule.getWorldPosition(C);
    const tOk = eatTip(EAT.tip), m = EAT.tongue, tw = tOk ? m.morphTargetInfluences[m.morphTargetDictionary.tongueOut] : 0, s = _ss(0.3, 0.85, tw);
    let th = -0.4; for (const [a, z] of E.licks) if (gt >= a - 0.25 && gt <= z + 0.2) th = -0.4 + 1.2 * _ss(a, z, gt);   // le coup de langue remonte du bas de la boule vers son sommet
    D.copy(L).addScaledVector(F, r + 0.02).addScaledVector(U, -0.014);                                      // entre deux coups : la boule à 2 cm des lèvres
    if (tOk && s > 0) { const X = EAT.tip.clone().addScaledVector(F, r * Math.cos(th) - 0.0015).addScaledVector(U, -r * Math.sin(th)); D.lerp(X, s); if (s > 0.95) gap = EAT.tip.distanceTo(C) - r; }
  } else {
    C.copy(S.mesh.position); const R = 0.034;
    D.copy(L).addScaledVector(F, R - 0.007).addScaledVector(U, -0.015);                                      // la pomme contre la bouche ouverte, les dents du haut déjà dans la chair
    gap = L.distanceTo(C) - R;
    while (EAT.bites < E.bites.length && gt >= E.bites[EAT.bites]) { propBite(S.mesh, L.clone().addScaledVector(U, -0.012).sub(C).normalize(), EAT.bites); EAT.bites++; EAT.dirty = true; }
  }
  // correction DIRECTE (pas d'intégrale, donc pas d'emballement quand le poids monte) : où serait l'aliment SANS correction (C − ce qui a été appliqué),
  // et l'écart qui reste jusqu'au point voulu ; lissée sur ~80 ms. (L'intégrale dépassait de 3 cm dans la bouche pendant le fondu d'entrée, mesuré.)
  const want = D.sub(C).add(EAT.app); EAT.corr.lerp(want, Math.min(1, dt * 12)); if (EAT.corr.length() > 0.16) EAT.corr.setLength(0.16); EAT.app.set(0, 0, 0);
  EAT.gap = gap;
  if (window.__eatDbg) { const P = new THREE.Vector3(), N = new THREE.Vector3(); palmPoint(b, 'r', b.rHand, P, N); EAT.dbg = { P, N, up: new THREE.Vector3(0, 1, 0).applyQuaternion(S.mesh.quaternion), wr: rawOf(b.rHand).getWorldPosition(new THREE.Vector3()), el: rawOf(b.rLowArm).getWorldPosition(new THREE.Vector3()), wn: b.rHand.getWorldPosition(new THREE.Vector3()), sh: rawOf(b.rArm).getWorldPosition(new THREE.Vector3()), tg: window.__tgDbg && window.__tgDbg.r }; }
  if (window.__eatLog) window.__eatLog.push({ t: +gt.toFixed(3), gap: gap === null ? null : +(gap * 1000).toFixed(2), err: +(D.length() * 1000).toFixed(2), w: +w.toFixed(2) });
}
/* Mastication : n cycles à partir de t0 ; côté : +1 droite, −1 gauche. Renvoie [images-clés du visage, instant de fin]. */
function chewSeq(t0, n, side) {
  const K = [], P = 0.69; let t = t0;
  for (let i = 0; i < n; i++) {
    const a = 1.05 - 0.45 * (i / Math.max(1, n - 1)), lat = (i % 5 === 4 ? -side : side) > 0 ? 'mach_d' : 'mach_g';   // amplitude qui décroît ; elle change de côté de temps en temps
    K.push([t, { mache: 0.1, joues: 0.5 }]);                              // dents serrées
    K.push([t + P * 0.34, { mache: a, joues: 0.5, [lat]: 0.25 }]);       // ouverture, presque droite
    K.push([t + P * 0.62, { mache: a * 0.45, joues: 0.5, [lat]: 0.9 }]); // fermeture déportée du côté qui mâche
    K.push([t + P * 0.86, { mache: 0.08, joues: 0.5, [lat]: 0.2 }]);     // écrasement, retour au centre
    t += P * (0.94 + 0.12 * ((i * 7) % 5) / 4);                          // rythme humain : jamais parfaitement régulier
  }
  K.push([t, { mache: 0.08, joues: 0.4 }]);
  return [K, t];
}
(function () {
  const rest = ['sh', [0.2, -0.4, 0.05]], lean = (a, nk) => ({ spine: [a, 0, 0], chest: [a * 0.4, 0, 0], neck: [nk || 0, 0, 0] });
  const build = (name, n, shape, ty, use, e, fkMid, extra) => {            // prendre sur la table → porter à la bouche → reposer (même schéma que boire, lire…)
    const table = [0.2, ty, 0.34], above = [0.2, ty + 0.11, 0.33];
    // Coude LEVÉ sur le côté (comme on porte vraiment quelque chose à la bouche) : coude bas, l'avant-bras butait contre sa poitrine et le poignet restait à 20 cm de la cible (mesuré).
    // Avant-bras tourné (rTwist) : la paume regarde son visage, l'aliment est entre la paume et la bouche. Devant la bouche, la cible n'est plus repoussée par le gabarit du buste (seulement pendant le réglage fin).
    GLIB[name] = Object.assign({ dur: e + 2.6, blend: true, prop: { n, h: 'r', on: 1.45, off: e + 1.3, tilt: [[0, 0]] }, rPole: [1, 0.1, 0.25],
      rTwist: [[0, 0], [1.7, 0], [use[0][0] - 0.1, 1.6], [e, 1.6], [e + 0.7, 0]],
      r: [[0, ...rest], [0.9, 'hips', above], [1.3, 'hips', table], [1.6, 'hips', table], ...use, [e + 0.8, 'hips', above], [e + 1.15, 'hips', table], [e + 1.5, 'hips', above], [e + 2.2, ...rest]],
      rHand: [[0, 'open'], [1.0, 'open'], [1.5, shape], [e + 1.2, shape], [e + 1.5, 'open']],
      fk: [[0, {}], [0.9, lean(0.22)], [1.7, lean(0.05)], ...fkMid, [e + 0.6, lean(0.04)], [e + 1.2, lean(0.22)], [e + 2.4, {}]] }, extra);
  };
  // ── tirer la langue (espiègle) ──
  GLIB.langue = { dur: 3.4, head: [0.03, 0, 0.1], fk: [[0, {}], [3.4, {}]],
    faceSeq: [[0, {}], [0.35, { langue: 0.2 }], [0.7, { langue: 1, miam: 0.5 }],
      [0.95, { langue: 1, miam: 0.55, l_g: 0.85 }], [1.2, { langue: 1, miam: 0.6, l_d: 0.85 }], [1.45, { langue: 1, miam: 0.6, l_g: 0.85 }], [1.7, { langue: 1, miam: 0.6, l_d: 0.85 }],   // elle la remue d'un côté à l'autre, espiègle
      [1.95, { langue: 1, miam: 0.6, l_haut: 0.7 }], [2.2, { langue: 1, miam: 0.6 }], [2.5, { langue: 0.1, miam: 0.7 }], [3.0, { miam: 0.3 }], [3.4, {}]] };
  // ── lécher une glace : 5 coups de langue, la boule rapetisse ──
  {
    const M = [0.075, -0.092, 0.217], licks = [], face = [[0, {}], [2.2, {}]], fk = []; let t = 2.9;
    for (let i = 0; i < 5; i++) {
      licks.push([t + 0.22, t + 0.8]);
      face.push([t, { leche: 0.1, l_bas: 0.3 }], [t + 0.22, { leche: 1, l_bas: 0.35 }], [t + 0.8, { leche: 1, l_haut: 0.6 }], [t + 1.0, { leche: 0.05, l_haut: 0.3, miam: 0.5 }], [t + 1.25, { miam: 0.35 }]);   // la pointe part du bas et se recourbe vers le haut en remontant la boule
      fk.push([t + 0.1, lean(0.05, 0.1)], [t + 0.8, lean(0.05, -0.06)], [t + 1.2, lean(0.05, 0.03)]);   // menton rentré → menton levé, langue tirée : le coup de langue remonte la boule
      t += 1.3;
    }
    const e = t + 0.2; face.push([e + 0.3, { miam: 0.9 }], [e + 1.6, { miam: 0.3 }], [e + 2.6, {}]);
    build('glace', 'glace', 'asl-c', 0.03, [[2.5, 'head', M], [e, 'head', M]], e, fk, { faceSeq: face, eat: { kind: 'glace', wins: [[2.2, e + 0.1]], licks } });
    GLIB.glace.prop.tilt = [[0, 0], [2.0, 0], [2.6, 0.3], [e - 0.1, 0.3], [e + 0.5, 0]];
  }
  // ── croquer une pomme : 2 bouchées, chacune mâchée (10 puis 8 cycles) puis avalée ──
  {
    const M = [0.075, -0.02, 0.19], H = ['sh', [0.16, -0.2, 0.24]], face = [[0, {}], [2.0, {}]], use = [], wins = [], bites = []; let t = 2.75;
    for (const n of [10, 8]) {
      use.push([t - 0.4, 'head', M], [t + 0.6, 'head', M], [t + 1.2, ...H]);         // la main ARRIVE devant la bouche avant que le réglage fin commence
      wins.push([t - 0.35, t + 0.7]); bites.push(t + 0.38);                            // au contact pendant toute la morsure ; elle ne s'éloigne qu'après
      face.push([t - 0.5, { bouchee: 0.1 }], [t - 0.05, { bouchee: 1 }], [t + 0.3, { bouchee: 1 }], [t + 0.44, { mache: 0.3, joues: 0.6 }]);   // la bouche s'ouvre à la taille de la pomme, puis les dents se referment : la bouchée part
      const [K, end] = chewSeq(t + 0.62, n, bites.length % 2 ? 1 : -1); face.push(...K);
      face.push([end + 0.2, { swallow: 1 }], [end + 0.55, { swallow: 0.4 }], [end + 0.9, { miam: 0.7 }], [end + 1.3, { miam: 0.3 }]);          // elle avale
      use.push([end + 1.0, ...H]); t = end + 1.9;
    }
    const e = t - 0.6; face.push([e + 1.5, { miam: 0.5 }], [e + 2.6, {}]);
    build('manger', 'pomme', 'asl-c', -0.025, use, e, [], { faceSeq: face, head: [0.02, 0, 0], eat: { kind: 'pomme', wins, bites } });
  }
  Object.assign(GLIB_FR, { 'langue': 'langue', 'tire-la-langue': 'langue', 'glace': 'glace', 'cornet': 'glace', 'creme-glacee': 'glace', 'pomme': 'manger', 'mange': 'manger', 'manges': 'manger', 'manger': 'manger', 'croque': 'manger', 'croquer': 'manger' });
})();

/* ══ Inspection rapprochée du corps (bassin, lombaires, hanches, fessiers, cuisses) ══
   Vues prédéfinies autour d'une zone (face, dos, profils, trois-quarts, plongée), la caméra reste libre (glisser = tourner,
   pincer / molette = rapprocher, clic droit ou Maj = déplacer), lumière adoucie pendant l'inspection (ombres moins dures, remplissage
   plus fort, contre-jour baissé), puis tout est rendu tel quel en sortant. La zone génitale n'a pas de vue rapprochée dédiée.
   Pas de flou de profondeur de champ : il faudrait passer tout le rendu par un post-traitement (risque sur la peau, la transparence,
   les performances mobiles) — non fait sans accord. */
const INSP = { on: false, zone: 'bassin', vue: 'face', save: null, lum: null };
const INSP_ZONES = {   // os du cadrage, marge (m), vue de départ
  bassin:   { os: ['hips', 'spine', 'leftUpperLeg', 'rightUpperLeg'], m: 0.16, vue: 'trois-quarts' },
  lombaires:{ os: ['spine', 'chest', 'hips'], m: 0.12, vue: 'dos' },
  hanches:  { os: ['hips', 'leftUpperLeg', 'rightUpperLeg'], m: 0.15, vue: 'profil-gauche' },
  fessiers: { os: ['hips', 'leftUpperLeg', 'rightUpperLeg'], m: 0.14, vue: 'dos', peau: 'fessiers' },   // cadré sur sa peau (fessier volumineux : les os seuls le coupaient)
  cuisses:  { os: ['leftUpperLeg', 'rightUpperLeg', 'leftLowerLeg', 'rightLowerLeg'], m: 0.1, vue: 'face' },
  dos:      { os: ['hips', 'spine', 'chest', 'upperChest', 'neck'], m: 0.14, vue: 'dos' },
};
const INSP_VUES = { face: [0, 0.05], 'trois-quarts': [0.75, 0.08], 'profil-gauche': [Math.PI / 2, 0.04], 'profil-droit': [-Math.PI / 2, 0.04],
  'trois-quarts-dos': [2.35, 0.1], dos: [Math.PI, 0.06], plongee: [0.5, 0.75], 'contre-plongee': [0.4, -0.45] };
const INSP_FR = { bassin: 'bassin', lombaires: 'lombaires', lombaire: 'lombaires', 'bas du dos': 'lombaires', reins: 'lombaires', hanches: 'hanches', hanche: 'hanches',
  fesses: 'fessiers', fessiers: 'fessiers', fessier: 'fessiers', cuisses: 'cuisses', cuisse: 'cuisses', dos: 'dos', colonne: 'dos' };
// l'avant de son corps (depuis les hanches) : la caméra se place par rapport à elle, même si elle est tournée
function inspYawFace() {   // yaw caméra (0 = caméra en +z) qui regarde son visage de face : avant = haut × (gauche→droite)
  try { const H = vrm.humanoid, l = H.getNormalizedBoneNode('leftUpperLeg').getWorldPosition(new THREE.Vector3()), r = H.getNormalizedBoneNode('rightUpperLeg').getWorldPosition(new THREE.Vector3());
    const lat = r.sub(l); const F = new THREE.Vector3(0, 1, 0).cross(lat); F.y = 0; if (F.lengthSq() < 1e-8) return 0; return Math.atan2(F.x, F.z); } catch (_) { return 0; }
}
function inspLumiere(on) {
  try {
    if (on && !INSP.lum) { INSP.lum = { hemi: hemi.intensity, fill: camFill.intensity, rim: rim.intensity, sunR: sun.shadow ? sun.shadow.radius : 0 };
      hemi.intensity = INSP.lum.hemi * 1.25; camFill.intensity = INSP.lum.fill * 1.6; rim.intensity = INSP.lum.rim * 0.5; if (sun.shadow) sun.shadow.radius = Math.max(INSP.lum.sunR, 6);
      INSP.lum.mis = { hemi: hemi.intensity, fill: camFill.intensity, rim: rim.intensity }; }
    else if (!on && INSP.lum) {   // on ne rend que ce que l'inspection a changé : si un autre réglage a modifié une lumière entre-temps (rendu de peau), on garde le sien
      const L = INSP.lum, M = L.mis || {}; if (hemi.intensity === M.hemi) hemi.intensity = L.hemi; if (camFill.intensity === M.fill) camFill.intensity = L.fill; if (rim.intensity === M.rim) rim.intensity = L.rim;
      if (sun.shadow) sun.shadow.radius = L.sunR; INSP.lum = null; }
  } catch (_) {}
}
/* Cadrage sur la PEAU réelle, pose comprise : sommets du corps dans la région (repère de repos du maillage : fessier de y 0,08 à 0,55,
   face arrière du galbe jusqu’à son bord), un sur six, positions après skinning. La boîte suit donc la taille de son fessier et la posture (penchée, accroupie). */
const INSP_PEAU = { fessiers: { x: 0.25, y0: 0.10, y1: 0.50, z: -0.10, m: 0.03 } }, _inspIdx = {};
function inspBoitePeau(nom, B) {
  const R = INSP_PEAU[nom], mesh = typeof MORPHO !== 'undefined' && MORPHO.mesh; if (!R || !mesh) return false;
  const P = mesh.geometry.attributes.position;
  let L = _inspIdx[nom]; if (!L) { L = _inspIdx[nom] = []; for (let i = 0; i < P.count; i += 6) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (Math.abs(x) < R.x && y > R.y0 && y < R.y1 && z < R.z) L.push(i); } }
  if (!L.length) return false;
  mesh.updateMatrixWorld(true); const v = new THREE.Vector3();
  for (const i of L) { mesh.getVertexPosition(i, v); B.expandByPoint(v.applyMatrix4(mesh.matrixWorld)); }
  B.min.addScalar(-R.m); B.max.addScalar(R.m); return true;
}
// gros plan : plus près que la caméra libre (0,3 m) et plan proche abaissé pour ne pas couper la peau ; détail maximal pendant l'inspection
const INSP_PROCHE = { min: 0.15, near: 0.03 };
function inspDetail(on) {
  try {
    if (on && !INSP.det) { INSP.det = { min: CAM.min, near: camera.near, aqMax: AQ.max, aqBase: AQ.base };
      CAM.min = INSP_PROCHE.min; camera.near = INSP_PROCHE.near; camera.updateProjectionMatrix();
      AQ.base = Math.max(AQ.base, Math.min(window.devicePixelRatio || 1, 2)); if (AQ.cur < AQ.base) { AQ.cur = AQ.base; AQ.ign = 6; renderer.setPixelRatio(AQ.cur); resize(); }   // pleine résolution de l'écran
      if (typeof PEAU4K !== 'undefined' && PEAU4K.etat === 'attente' && typeof peau4kCharger === 'function') peau4kCharger(); }
    else if (!on && INSP.det) { const D = INSP.det; INSP.det = null; CAM.min = D.min; CAM.dist = Math.max(CAM.dist, CAM.min); camera.near = D.near; camera.updateProjectionMatrix(); AQ.max = D.aqMax; AQ.base = D.aqBase ?? AQ.base; if (AQ.cur > AQ.max) { AQ.cur = AQ.max; renderer.setPixelRatio(AQ.cur); resize(); } /* au-dessus de la base, la règle des niveaux bonus décide (elle redescend si la cadence ne tient pas) */ }
  } catch (_) {}
}
// cadre la zone depuis la vue demandée (mêmes calculs que les cadrages Corps / Buste / Visage, avec une marge plus serrée)
function inspCadrer() {
  if (!vrm || !vrm.humanoid) return false;
  const Z = INSP_ZONES[INSP.zone] || INSP_ZONES.bassin, V = INSP_VUES[INSP.vue] || INSP_VUES.face;
  CAM.yaw = inspYawFace() + V[0]; CAM.pitch = V[1];
  const H = vrm.humanoid, B = new THREE.Box3(), p = new THREE.Vector3(), k = body.k || 1;
  if (!(Z.peau && inspBoitePeau(Z.peau, B))) {
    for (const n of Z.os) { let o = null; try { o = H.getNormalizedBoneNode(n); } catch (_) {} if (o) B.expandByPoint(o.getWorldPosition(p)); }
    if (B.isEmpty()) return false;
    B.min.addScalar(-Z.m * k); B.max.addScalar(Z.m * k);
  }
  const c = B.getCenter(new THREE.Vector3()), s = B.getSize(new THREE.Vector3()), tv = Math.tan(camera.fov * Math.PI / 360), asp = Math.max(0.2, camera.aspect || 1);
  const rx = Math.cos(CAM.yaw), rz = -Math.sin(CAM.yaw), larg = Math.abs(s.x * rx) + Math.abs(s.z * rz);
  // partie VISIBLE de la scène : le titre et le panneau d'inspection masquent le haut, la conversation le bas (mesuré à l'écran)
  const [hf, bf] = inspCaches(), vis = Math.max(0.3, 1 - hf - bf), ctr = bf - hf;   // ctr : centre visible en coordonnées écran (-1..1)
  let avance = 0;   // cadrage sur la peau : la face de la boîte tournée vers la caméra est plus proche que l'axe du corps (fessier très saillant, ou la hanche de profil) : on recule d'autant
  if (Z.peau) { const fx = Math.sin(CAM.yaw), fz = Math.cos(CAM.yaw); avance = Math.max(0, (c.x - target.x) * fx + (c.z - target.z) * fz + (Math.abs(s.x * fx) + Math.abs(s.z * fz)) / 2); }
  CAM.dist = clamp(Math.max(s.y / 2 / (tv * vis), larg / 2 / (tv * asp)) * 1.08 + avance, CAM.min, CAM.max);
  CAM.py = c.y - target.y - ctr * CAM.dist * tv; CAM.px = c.x * rx + c.z * rz - (target.x * rx + target.z * rz); CAM.slow = false;
  return true;
}
function inspCaches() {
  try { const sr = stage.getBoundingClientRect(); if (!(sr.height > 0)) return [0, 0];
    let haut = sr.top; for (const el of [document.querySelector('header h1'), document.getElementById('mode'), document.getElementById('inspctl')]) if (el && el.offsetParent !== null) { const r = el.getBoundingClientRect(); if (r.height > 0) haut = Math.max(haut, r.bottom); }
    let bas = sr.bottom; const lg = document.getElementById('log'); if (lg && lg.offsetParent !== null) { const r = lg.getBoundingClientRect(); if (r.height > 0 && r.top < sr.bottom) bas = Math.min(bas, r.top); }
    return [clamp((haut - sr.top) / sr.height, 0, 0.45), clamp((sr.bottom - bas) / sr.height, 0, 0.45)]; } catch (_) { return [0, 0]; }
}
function inspecter(zone, vue) {
  if (zone && INSP_ZONES[zone]) { if ((zone !== INSP.zone || !INSP.on) && !vue) INSP.vue = INSP_ZONES[zone].vue; INSP.zone = zone; }   // nouvelle zone (ou nouvelle inspection) : sa vue de départ
  if (vue && INSP_VUES[vue]) INSP.vue = vue;
  if (!INSP.on) { INSP.save = { cam: { yaw: CAM.yaw, pitch: CAM.pitch, dist: CAM.dist, px: CAM.px, py: CAM.py }, hold: AUTOCAM.hold, fit: AUTOCAM.fit }; INSP.on = true; }
  AUTOCAM.hold = true; AUTOCAM.saved = null; AUTOCAM.fit = ''; try { camBtnSync(); } catch (_) {}
  inspLumiere(true); inspDetail(true); inspPanneau(); return inspCadrer();   // le panneau d'abord : il compte dans la partie masquée
}
function inspFermer() {
  if (!INSP.on) return; INSP.on = false; inspLumiere(false); inspDetail(false);
  if (INSP.save) { Object.assign(CAM, INSP.save.cam); AUTOCAM.hold = INSP.save.hold; AUTOCAM.fit = INSP.save.fit; INSP.save = null; }
  try { camBtnSync(); } catch (_) {} inspPanneau();
}
function inspPanneau() {
  let p = document.getElementById('inspctl');
  if (!INSP.on) { if (p) p.remove(); return; }
  if (!p) {
    const main = document.querySelector('main'); if (!main) return;
    if (!document.getElementById('inspcss')) { const st = document.createElement('style'); st.id = 'inspcss'; st.textContent = '#inspctl{position:absolute;left:8px;right:8px;top:calc(62px + env(safe-area-inset-top));z-index:7;display:flex;flex-direction:column;gap:5px;pointer-events:none}#inspctl .rg{display:flex;gap:5px;overflow-x:auto;scrollbar-width:none;pointer-events:auto;padding:1px}#inspctl .rg::-webkit-scrollbar{display:none}#inspctl .chip{flex:0 0 auto;white-space:nowrap}#inspctl .chip{pointer-events:auto;min-height:28px;padding:3px 9px;font-size:12px;background:rgba(20,15,11,.6);backdrop-filter:blur(4px)}#inspctl .chip.on{outline:1px solid #e8c9a8}'; document.head.appendChild(st); }
    p = document.createElement('div'); p.id = 'inspctl'; p.setAttribute('role', 'group'); p.setAttribute('aria-label', 'Inspection du corps'); main.appendChild(p);
  }
  p.textContent = '';
  const rg = (lab) => { const d = document.createElement('div'); d.className = 'rg'; d.setAttribute('aria-label', lab); p.appendChild(d); return d; };   // deux rangées défilantes : zones, vues
  const bt = (d, lab, on, f) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip' + (on ? ' on' : ''); b.textContent = lab; b.onclick = f; d.appendChild(b); };
  const r1 = rg('Zones'), r2 = rg('Vues');
  bt(r1, '✕ fermer', false, inspFermer);
  for (const z of Object.keys(INSP_ZONES)) bt(r1, z, z === INSP.zone, () => inspecter(z));
  for (const v of Object.keys(INSP_VUES)) bt(r2, v.replace(/-/g, ' '), v === INSP.vue, () => inspecter(null, v));
}
// commande dans la conversation : « inspecte ton bassin », « montre tes hanches de profil », « vue de dos », « fin de l'inspection »
function inspCommande(t) {
  const n = String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, ' ');
  if (INSP.on && /\b(fin de l inspection|ferme l inspection|arrete l inspection|quitte l inspection|sors de l inspection)\b/.test(n)) { inspFermer(); return 'Inspection terminée, la caméra reprend comme avant.'; }
  const veut = /\b(inspect\w*|examin\w*|observe\w*|regarde de pres|vue rapprochee|gros plan)\b/.test(n), vue = /\bvue (de )?(face|dos|profil|trois quarts|dessus|dessous)\b|\bde profil\b/.test(n);
  if (!veut && !(INSP.on && vue)) return null;
  let zone = null; for (const k in INSP_FR) if (new RegExp('\\b' + k + '\\b').test(n)) { zone = INSP_FR[k]; break; }
  if (!zone && !INSP.on) return null;
  let v = null;
  if (/trois quarts( de)? dos/.test(n)) v = 'trois-quarts-dos'; else if (/trois quarts/.test(n)) v = 'trois-quarts'; else if (/\bde dos\b|vue (de )?dos/.test(n)) v = 'dos';
  else if (/profil droit|cote droit/.test(n)) v = 'profil-droit'; else if (/profil|de cote/.test(n)) v = 'profil-gauche'; else if (/dessus|plongee/.test(n)) v = 'plongee';
  else if (/dessous|contre plongee/.test(n)) v = 'contre-plongee'; else if (/\bde face\b|vue (de )?face/.test(n)) v = 'face';
  inspecter(zone, v);
  return 'Inspection : ' + INSP.zone + ', vue ' + INSP.vue.replace(/-/g, ' ') + '. Tu peux tourner autour, rapprocher, et changer de vue avec les boutons en bas.';
}


/* ══ Assise : la chair des fesses et des cuisses s'aplatit sur ce qui la porte ══
   Mesuré avant : assise, 1 266 points de peau passaient jusqu'à 7,2 cm À TRAVERS le siège (9 sur 10 de moins de 5,9 cm).
   Le support réel est cherché sous le bassin (tabouret visible, ou meubles de la maison : canapé, banc, chaise), 4 fois par seconde ;
   le shader de peau aplatit ce qui passerait dessous et le fait déborder sur les côtés (même loi que le contact au sol, déjà validée). */
const ASSISE = { t: 0, y: null, w: 0, ray: null, bande: null, cible: 0 };
function assiseBande() {   // hauteurs AU REPOS (repère du maillage) entre lesquelles l'effet s'applique : du haut des mollets au-dessus du bassin
  let m = null; vrm.scene.traverse((o) => { if (o.isSkinnedMesh && o.name === 'Body_corps') m = o; }); if (!m) return null;
  const H = vrm.humanoid, S = m.skeleton, rest = (n) => { const bo = H.getRawBoneNode(n), i = bo ? S.bones.indexOf(bo) : -1; if (i < 0) return null; return new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(S.boneInverses[i]).invert()).applyMatrix4(m.bindMatrixInverse).y; };
  const g = rest('leftLowerLeg'), h = rest('hips'); if (g === null || h === null) return null;
  return [g + 0.06, h + 0.12];
}
function assiseTick(dt) {
  if (!vrm || window.__noassise) { SQ.uSeat.value.w = 0; return; }
  const sit = poseCur.sit || 0;
  ASSISE.t -= dt;
  if (sit > 0.5 && ASSISE.t <= 0 && bones.hips) {
    ASSISE.t = 0.25;
    if (!ASSISE.bande) ASSISE.bande = assiseBande();
    const hp = bones.hips.getWorldPosition(new THREE.Vector3()), cibles = [];
    if (stool.visible && stool.material.visible) cibles.push(stool);
    if (typeof MONDE !== 'undefined' && MONDE.group && MONDE.group.visible !== false) cibles.push(MONDE.group);
    let y = null;
    if (cibles.length) {
      const R = ASSISE.ray || (ASSISE.ray = new THREE.Raycaster()); R.set(hp, new THREE.Vector3(0, -1, 0)); R.far = 1.0;
      const hit = R.intersectObjects(cibles, true).find((h) => h.object.visible !== false && (!h.object.material || h.object.material.visible !== false));
      if (hit && hit.point.y > hp.y - 0.6) y = hit.point.y;   // un sol 60 cm plus bas n'est pas un siège (le contact au sol a déjà sa propre règle)
    }
    ASSISE.y = y;
  }
  ASSISE.cible = sit > 0.5 && ASSISE.y !== null && ASSISE.bande ? 1 : 0;
  ASSISE.w += (ASSISE.cible - ASSISE.w) * Math.min(1, dt * 6);
  const v = SQ.uSeat.value;
  if (ASSISE.w > 0.001 && ASSISE.y !== null && bones.hips) { const hp = bones.hips.getWorldPosition(new THREE.Vector3()); v.set(ASSISE.y, hp.x, hp.z, ASSISE.w); SQ.uSeatR.value.set(0.26, ASSISE.bande[0], ASSISE.bande[1]); }
  else v.w = 0;
}

/* ══ 14f — DEXTÉRITÉ : les mains ne traversent JAMAIS son corps, et les objets sont vraiment tenus ══
   1. ANTI-TRAVERSÉE GÉNÉRALE (demande d'Aman, 3 déc. : « les mains traversent toujours son corps », au repos, en marchant, assise,
      dans les danses, avec un objet). Jusqu'ici le solveur de non-pénétration (handNoPen, 14a) ne tournait que pendant un geste de
      toucher. Ici, à CHAQUE image et pour chaque main : la paume, les doigts et le pouce sont mesurés contre la peau affichée (surface
      14a, bras de la main exclu) ; au moindre point à moins de 4 mm (ou dedans), le même solveur soulève / pivote la main par l'épaule
      et le coude, et les doigts se referment jusqu'au contact (fingersToSurface) au lieu d'entrer dans la chair.
      Coût : une mesure grossière par main (6 points) quand tout va bien ; le solveur complet seulement en cas de contact.
   2. OBJETS (voir propGrasp, 14) : les trois objets sans forme réelle (fleur, stylo, miroir) en reçoivent une (SDF) et une prise par
      le bout des doigts : pince pouce-index, l'objet posé contre la pulpe, les autres doigts repliés. */
const DEX = { on: !window.__noDex, marge: 0.004, seuil: 0.006, stats: { l: 0, r: 0 }, dbg: null };
const _dx = { P: new THREE.Vector3(), N: new THREE.Vector3(), o: {}, pts: [{ p: new THREE.Vector3(), r: 0 }, { p: new THREE.Vector3(), r: 0 }, { p: new THREE.Vector3(), r: 0 }, { p: new THREE.Vector3(), r: 0 }], pole: new THREE.Vector3(), f: new THREE.Vector3(), n: new THREE.Vector3() };
/* DEDANS OU DEHORS, pour de vrai : parité des intersections d'un rayon avec la peau (bras de la main exclu). Le signe donné par la normale
   du point le plus proche se trompe dans les creux (nuque, aisselle, pli du coude, cou) : une main dans l'air y était comptée « 12 cm dedans »
   (audit du 4 déc.). Deux rayons (+x, +y) : si les deux disent dehors, c'est dehors. */
const _dxRay = new THREE.Ray(), _dxDirs = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)];
function surfDedans(p, excl) {
  if (!SURF.bvh) return true; let votes = 0;
  for (const d of _dxDirs) { _dxRay.origin.copy(p); _dxRay.direction.copy(d); let n = 0;
    const hits = SURF.bvh.raycast(_dxRay, THREE.DoubleSide); for (const h of hits) { const t = h.faceIndex; if (t != null && SURF.part && (SURF.part[t] & (excl === 3 ? 3 : excl))) continue; n++; }
    if (n & 1) votes++; }
  return votes === 2;
}
/* la pire distance (m) d'un point de la main à la peau ; null = tout est loin */
function dexPire(b, hk, nor) {
  const hand = hk === 'l' ? b.lHand : b.rHand, set = b.hand && b.hand[hk], excl = hk === 'l' ? 1 : 2; if (!hand || !set) return null;
  let pire = 1; const test = (p, r) => { let d = surfSigned(p, excl, _dx.o, 0.12); if (d !== null) { if (d < -0.006 && !surfDedans(p, excl)) d = -d;   // « dedans » d'après la normale mais dehors d'après les rayons : c'est un creux du corps, pas une traversée
    const e = d + creuxEn(p) - r; if (e < pire) { pire = e; if (nor) nor.copy(_dx.o.normal); } } };
  if (palmPoint(b, hk, hand, _dx.P, _dx.N)) test(_dx.P, 0);
  hand.getWorldPosition(_dx.P); test(_dx.P, 0.012);                                          // dos du poignet / de la main
  if (rawPalmFrame(b, hk, _dx.f, _dx.n)) for (const f of ['Thumb', 'Index', 'Middle', 'Ring', 'Little']) { if (!set[f]) continue; const n = fingerPoints(set, f, hand, _dx.n, _dx.pts); for (let i = 0; i < n; i++) test(_dx.pts[i].p, _dx.pts[i].r); }
  return pire >= 1 ? null : pire;
}
/* appelé par la boucle (15) après la physique des chairs, pour les mains qui ne sont PAS déjà pilotées par un toucher ou un objet */
function dexTick(b, dt, actives) {
  if (!DEX.on || !SURF.ok || !b || !b.lHand) return false; let fait = false;
  for (const hk of ['l', 'r']) {
    { const h = hk === 'l' ? b.lHand : b.rHand; if (h.getWorldPosition(_dx.P).y < (typeof SQ !== 'undefined' && SQ.uFloor ? SQ.uFloor.value : 0) + 0.10) continue; }   // main près du sol (pompes, roue, à quatre pattes) : c'est l'appui au sol qui la pilote (14 handPlant) — la pousser ici l'enfonçait sous le sol (mesuré : roue, −35 mm)
    const touche = !!(actives && actives[hk]);                                     // main pilotée par un toucher : 14a la pose ; ici on ne fait que la SORTIR si le trajet du geste l'a plantée dans le corps (vu : −60 à −84 mm à l'approche)
    const pire = dexPire(b, hk); DEX.stats[hk] = pire == null ? 1 : pire; if (DEX.dbg) DEX.dbg.push([hk, pire == null ? null : +(pire * 1000).toFixed(1)]);
    if (pire == null || pire > (touche ? -0.012 : DEX.seuil)) continue;
    const up = hk === 'l' ? b.lArm : b.rArm, lo = hk === 'l' ? b.lLowArm : b.rLowArm, hand = hk === 'l' ? b.lHand : b.rHand, excl = hk === 'l' ? 1 : 2;
    lo.getWorldPosition(_dx.pole).sub(hand.getWorldPosition(_dx.P)); up.getWorldPosition(_dx.P); _dx.pole.add(_dx.P).multiplyScalar(0.5);   // pôle du coude : là où il est déjà (on ne change pas sa pose, on la corrige à peine)
    b.hips.getWorldPosition(_dx.P); _dx.pole.sub(_dx.P).normalize(); _dx.pole.y -= 0.6; _dx.pole.normalize();
    try {
      // main PROFONDÉMENT dans le corps (trajet d'un geste qui coupe à travers : vu, −55 mm sur la cuisse à l'approche d'une caresse) : d'abord
      // ressortie par le chemin le plus court, poussée le long de la normale de la peau au point le plus enfoncé, jusqu'à 4 fois
      // La direction « normale de la peau au point le plus enfoncé » peut EMPIRER les choses quand la main est prise en sandwich (sous le sein :
      // la normale du sein pousse vers le ventre, mesuré −16 → −30 mm). On essaie donc plusieurs directions et on garde la meilleure, en revenant
      // à la pose d'avant si aucune n'améliore ; 4 passes au plus.
      const Q = _dx.Q || (_dx.Q = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()]), BQ = _dx.BQ || (_dx.BQ = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()]);
      const dirs = _dx.dirs || (_dx.dirs = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]);
      for (let it = 0; it < 6; it++) { const d = dexPire(b, hk, _dx.n); if (d == null || d > -0.012) break;
        surfPropagate(b); Q[0].copy(up.quaternion); Q[1].copy(lo.quaternion); Q[2].copy(hand.quaternion); hand.getWorldQuaternion(_dx.q || (_dx.q = new THREE.Quaternion()));
        dirs[0].copy(_dx.n); b.hips.getWorldPosition(_dx.P); wpos(hand, _dx.f).sub(_dx.P); _dx.f.y = 0; dirs[1].copy(_dx.f).normalize();   // 1 : loin de l'axe du corps, à l'horizontale
        dirs[2].copy(dirs[1]).multiplyScalar(0.7).addScaledVector(dirs[0], 0.7).normalize(); dirs[3].set(0, 0, 0).addScaledVector(dirs[1], 0.8); dirs[3].y = -0.6; dirs[3].normalize();   // 2 : entre les deux ; 3 : vers l'extérieur et le bas
        let best = d, bi = -1;
        for (let k = 0; k < 8; k++) {                                            // 4 directions × 2 amplitudes (entière, moitié : une main très enfoncée ne ressort souvent pas d'un coup — l'IK ne suit pas)
          up.quaternion.copy(Q[0]); lo.quaternion.copy(Q[1]); hand.quaternion.copy(Q[2]); up.updateWorldMatrix(false, true);
          wpos(hand, _dx.P).addScaledVector(dirs[k & 3], (-d + DEX.marge + 0.004) * (k < 4 ? 1 : 0.5)); { const dd = _NRD.get(hand); if (dd) _dx.P.sub(dd); }
          armIK(up, lo, hand, _dx.P, _dx.pole, 1); hand.parent.getWorldQuaternion(_dx.pq || (_dx.pq = new THREE.Quaternion())); hand.quaternion.copy(_dx.pq.invert().multiply(_dx.q)); hand.updateWorldMatrix(false, true);
          const e = dexPire(b, hk); const v = e == null ? 1 : e; if (v > best + 0.001) { best = v; bi = k; BQ[0].copy(up.quaternion); BQ[1].copy(lo.quaternion); BQ[2].copy(hand.quaternion); } }
        if (bi < 0) { up.quaternion.copy(Q[0]); lo.quaternion.copy(Q[1]); hand.quaternion.copy(Q[2]); up.updateWorldMatrix(false, true); break; }
        up.quaternion.copy(BQ[0]); lo.quaternion.copy(BQ[1]); hand.quaternion.copy(BQ[2]); up.updateWorldMatrix(false, true); }
      if (DEX.dbg) DEX.dbg.push([hk + ' après poussée', +((dexPire(b, hk) ?? 1) * 1000).toFixed(1)]);
      if (!touche) { handNoPen(b, hk, up, lo, hand, _dx.pole, excl, 1, DEX.marge, false); if (!(actives && actives[hk + 'Objet'])) fingersToSurface(b, hk, 1, dt); } fait = true; } catch (e) { if (window.__tlErr) console.warn('dex', e); }
  }
  return fait;
}

/* ══ ACCESSOIRES ET JOUETS (lot 4, 7 déc.) : tout le catalogue, fabriqué par le code, à toutes les tailles et dans toutes les formes ══
   Recherche d'abord (7 déc.) : types d'après Wikipédia (« Sex toy », « List of BDSM equipment »), dimensions d'après des fiches produits :
   masseur 30 cm, tête 5,7 à 6,1 cm, 83 et 100 Hz (45 à 105 Hz pour le modèle sans fil), débattement 0,45 mm · vibromasseurs 12 à 18 cm × 2 à 5 cm · obus 9,2 × 2,3 cm ·
   plugs 6 × 2,6 cm, 9,8 × 3,7, 10,4 × 4,1, 15,4 × 4,8, 18 × 5,5, 21 × 6 · perles graduées 1,9 → 3,6 cm · boules 20 à 36 mm · cravaches 38 à 66 cm · martinet 55 cm, manche 14 cm.
   Aucun fichier de modèle : chaque objet est une FAMILLE paramétrique (longueur, diamètre, forme, matière, couleur) ; les tailles nommées (S à 3XL) viennent des fiches.
   Les objets tenus en main passent par le système d'objets existant (PROPS : prise sur la table, tenue, repos) sans le modifier : on y AJOUTE des entrées.
   « montre-moi ton masseur », « prends le plug bijou L en acier », « allume le vibro » : voir accTrouver et accGeste. Diagnostic : window.__ACC. */
const ACC = { def: {}, fam: {}, allume: false, vit: 2, courant: null, son: null, tVib: 0 };
(function () {
  const T = THREE, COUL = { rose: 0xe8578f, violet: 0x7b4bc4, noir: 0x1c1c20, rouge: 0xb5202a, bleu: 0x2f6fd0, turquoise: 0x1fa6a0, blanc: 0xf2efe9, chair: 0xe0b59a, vert: 0x3d8b45, jaune: 0xe8c531, orange: 0xe07a1f, or: 0xd9b46a, argent: 0xc9ccd1, brun: 0x5a3a22, beige: 0xcdb891, gris: 0x7d8087, bordeaux: 0x6e1423 };
  const MATS = { silicone: { roughness: 0.5 }, abs: { roughness: 0.3 }, verre: { roughness: 0.04, transparent: true, opacity: 0.5 }, acier: { roughness: 0.18, metalness: 1 }, or: { roughness: 0.25, metalness: 1 }, cuir: { roughness: 0.62 }, bois: { roughness: 0.72 },
    corde: { roughness: 0.95 }, fourrure: { roughness: 1 }, satin: { roughness: 0.4 }, cire: { roughness: 0.55 }, latex: { roughness: 0.12 }, tissu: { roughness: 0.9 }, plume: { roughness: 0.8, side: T.DoubleSide } };
  const DEFC = { acier: 'argent', or: 'or', bois: 'brun', corde: 'beige', cuir: 'noir', verre: 'turquoise', latex: 'noir' }, _mc = {};
  const M = (m, c) => { c = c || DEFC[m] || 'rose'; const k = m + '|' + c; return _mc[k] || (_mc[k] = new T.MeshStandardMaterial(Object.assign({ color: typeof c === 'number' ? c : (COUL[c] ?? 0xe8578f) }, MATS[m] || MATS.silicone))); };
  ACC.COUL = COUL; ACC.MATS = MATS;
  // ── primitives : tout est ajouté à un groupe g ; unités : mètres ; l'axe long de l'objet est +Y
  const put = (g, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o; };
  const lisse = (pts, k = 4) => { if (pts.length < 3) return pts.map((p) => new T.Vector2(p[0], p[1])); return new T.SplineCurve(pts.map((p) => new T.Vector2(Math.max(0, p[0]), p[1]))).getPoints(pts.length * k).map((p) => new T.Vector2(Math.max(0, p.x), p.y)); };
  const lathe = (g, pts, m, y = 0, seg = 28, brut) => put(g, new T.LatheGeometry(brut ? pts.map((p) => new T.Vector2(p[0], p[1])) : lisse(pts), seg), m, 0, y, 0);
  const cyl = (g, r1, r2, h, m, x, y, z, rx, ry, rz, seg = 20) => put(g, new T.CylinderGeometry(r1, r2, h, seg), m, x, y, z, rx, ry, rz);
  const sph = (g, r, m, x, y, z, sx = 1, sy = 1, sz = 1) => { const o = put(g, new T.SphereGeometry(r, 20, 14), m, x, y, z); o.scale.set(sx, sy, sz); return o; };
  const box = (g, w, h, d, m, x, y, z, rx, ry, rz) => put(g, new T.BoxGeometry(w, h, d), m, x, y, z, rx, ry, rz);
  const tor = (g, R, r, m, x, y, z, rx, ry, rz, arc = Math.PI * 2) => put(g, new T.TorusGeometry(R, r, 10, 28, arc), m, x, y, z, rx, ry, rz);
  const tube = (g, pts, r, m, ferme) => put(g, new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(p[0], p[1], p[2])), !!ferme), Math.max(8, pts.length * 6), r, 8, !!ferme), m);
  const chaine = (g, a, b, n, m) => { for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; tor(g, 0.006, 0.0014, m, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 0.02 * Math.sin(Math.PI * t), a[2] + (b[2] - a[2]) * t, i % 2 ? Math.PI / 2 : 0, i % 2 ? 0 : Math.PI / 2, 0); } };
  const courber = (geo, ang, L, p = 1) => { if (!ang) return geo; const P = geo.attributes.position, R = L / ang; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), th = ang * Math.pow(Math.max(0, Math.min(1, y / L)), p) * (p === 1 ? 1 : 1); P.setXY(i, R - (R - x) * Math.cos(th), (R - x) * Math.sin(th)); } P.needsUpdate = true; geo.computeVertexNormals(); return geo; };
  const relief = (geo, f) => { const P = geo.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), r = Math.hypot(x, z); if (r < 1e-6) continue; const k = f(Math.atan2(z, x), y, r); P.setX(i, x * k); P.setZ(i, z * k); } P.needsUpdate = true; geo.computeVertexNormals(); return geo; };
  const fin = (g, o) => { g.userData = Object.assign({ L: 0.15, r: 0.015, h: 0.05, vib: 0, main: true }, o); g.traverse((x) => { if (x.isMesh) x.castShadow = false; }); return g; };
  const TAILLES = { tige: { S: [0.12, 0.025], M: [0.15, 0.035], L: [0.18, 0.04], XL: [0.21, 0.05], XXL: [0.25, 0.06] }, plug: { S: [0.06, 0.026], M: [0.098, 0.037], L: [0.104, 0.041], XL: [0.154, 0.048], XXL: [0.18, 0.055], '3XL': [0.21, 0.06] },
    wand: { S: [0.20, 0.04], M: [0.30, 0.057], L: [0.33, 0.061] }, boules: { S: [0.02], M: [0.029], L: [0.036] }, perles: { S: [0.13, 0.019, 0.025], M: [0.20, 0.019, 0.032], L: [0.30, 0.019, 0.036] } };
  ACC.TAILLES = TAILLES;

  /* ── FAMILLE « tige » : vibromasseurs et godes de toutes formes. o = { L, D, forme, base, mat, coul, vib }.
     formes : droit, courbe (point G), pointP, effile, annele, bulbes, tete-oie, spirale, vis, ecailles (dragon), tentacule, corne (licorne), double, vague (sculpture), torsade (sculpture), goutte (sculpture),
     banane, concombre, aubergine, carotte, mais, courgette, piment, glace (bâtonnet glacé). bases : aucune, evasee, ventouse, poignee, anneau. */
  ACC.fam.tige = function (o) {
    o = Object.assign({ L: 0.15, D: 0.035, forme: 'droit', base: 'evasee', mat: 'silicone' }, o); const L = o.L, R = o.D / 2, f = o.forme, g = new T.Group();
    const FR = { banane: ['jaune', 'aucune'], concombre: ['vert', 'aucune'], courgette: ['vert', 'aucune'], aubergine: ['violet', 'aucune'], carotte: ['orange', 'aucune'], mais: ['jaune', 'aucune'], piment: ['rouge', 'aucune'], glace: ['rose', 'aucune'] };
    if (FR[f]) { o.coul = o.coul || FR[f][0]; o.base = FR[f][1]; } const m = M(o.mat, o.coul), n = 44, pts = [];
    const nA = Math.max(3, Math.round(L / (o.D * 0.75))), nB = Math.max(2, Math.round(L / (o.D * 1.35)));
    for (let i = 0; i <= n; i++) { const t = i / n; let r = R; const td = Math.min(0.45, R * 1.15 / L);
      if (t > 1 - td) { const u = (t - (1 - td)) / td; r *= Math.sqrt(Math.max(0, 1 - u * u)); }                        // bout arrondi
      if (f === 'double' || f === 'banane' || f === 'concombre' || f === 'courgette' || f === 'mais' || f === 'goutte') { if (t < td) { const u = 1 - t / td; r *= Math.sqrt(Math.max(0, 1 - u * u)); } }   // deux bouts arrondis
      if (f === 'effile' || f === 'corne' || f === 'tentacule' || f === 'carotte' || f === 'piment') r *= 1 - 0.62 * t;
      if (f === 'annele') r *= 1 + 0.075 * Math.sin(t * Math.PI * 2 * nA);
      if (f === 'bulbes') r *= 0.7 + 0.3 * Math.abs(Math.sin(t * Math.PI * nB));
      if (f === 'tete-oie') r *= 0.72 + 0.5 * Math.exp(-Math.pow((t - 0.82) / 0.13, 2));
      if (f === 'pointP' || f === 'courbe') r *= 0.9 + 0.22 * Math.exp(-Math.pow((t - 0.86) / 0.12, 2));
      if (f === 'aubergine') r *= 0.5 + 0.7 * Math.pow(Math.sin(Math.PI * (0.18 + 0.6 * (1 - t))), 2);
      if (f === 'goutte') r *= 0.35 + 1.0 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.6)), 1.2);
      if (f === 'vague') r *= 0.85 + 0.2 * Math.sin(t * Math.PI * 3);
      if (f === 'banane') r *= 0.82 + 0.18 * Math.sin(Math.PI * t);
      pts.push([r, t * L]); }
    const geo = new T.LatheGeometry(pts.map((p) => new T.Vector2(Math.max(0.0004, p[0]), p[1])), f === 'banane' ? 5 : 32);
    if (f === 'spirale' || f === 'corne' || f === 'torsade') relief(geo, (a, y) => 1 + 0.09 * Math.sin(2 * a + y / L * Math.PI * 2 * nA * 0.8));
    if (f === 'vis') relief(geo, (a, y) => 1 + 0.13 * Math.max(0, Math.sin(a + y / L * Math.PI * 2 * nA)));
    if (f === 'ecailles') relief(geo, (a, y) => 1 + 0.07 * Math.abs(Math.sin(4 * a + (Math.floor(y / L * nA * 1.5) % 2) * 0.4) * Math.sin(y / L * Math.PI * nA * 1.5)));
    if (f === 'mais') relief(geo, (a, y) => 1 + 0.05 * Math.abs(Math.sin(7 * a) * Math.sin(y / L * Math.PI * 16)));
    if (f === 'concombre' || f === 'courgette') relief(geo, (a, y) => 1 + (f === 'concombre' ? 0.035 : 0.012) * Math.sin(9 * a) * Math.sin(y / L * Math.PI * 14));
    if (f === 'glace') relief(geo, (a) => 1 / Math.sqrt(1 + 2.2 * Math.pow(Math.sin(a), 2)));                                // section aplatie
    const cb = { courbe: 0.42, pointP: 0.7, banane: 0.75, tentacule: 1.9, vague: 0, corne: 0.25, piment: 0.5, aubergine: 0.25 }[f] || 0;
    if (f === 'vague') { const P = geo.attributes.position; for (let i = 0; i < P.count; i++) P.setX(i, P.getX(i) + R * 0.55 * Math.sin(P.getY(i) / L * Math.PI * 2)); geo.computeVertexNormals(); }
    courber(geo, cb, L, f === 'tentacule' ? 1.8 : 1); put(g, geo, m);
    if (f === 'tentacule') { const v = M(o.mat, 'blanc'); for (let i = 0; i < 9; i++) { const t = 0.12 + 0.09 * i, th = 1.9 * Math.pow(t, 1.8), Rr = L / 1.9, rr = R * (1 - 0.62 * t), x = Rr - (Rr - rr * 0.95) * Math.cos(th), y = (Rr - rr * 0.95) * Math.sin(th); sph(g, rr * 0.3, v, x, y, 0, 1, 1, 0.5).rotation.z = th; } }
    if (f === 'banane') cyl(g, 0.004, 0.006, 0.02, M('bois', 'brun'), 0, -0.006, 0);
    if (f === 'carotte' || f === 'aubergine' || f === 'piment') { const v = M('silicone', 'vert'); for (let i = 0; i < 5; i++) cyl(g, 0.001, 0.005, 0.03, v, 0.006 * Math.cos(i * 1.26), -0.012, 0.006 * Math.sin(i * 1.26), 0.3 * Math.sin(i * 1.26), 0, -0.3 * Math.cos(i * 1.26)).rotation.x += Math.PI; }
    if (f === 'glace') cyl(g, 0.005, 0.005, 0.08, M('bois', 'beige'), 0, -0.04, 0).scale.set(1.8, 1, 0.35);
    const b = o.base, mb = m;
    if (b === 'evasee') lathe(g, [[R * 0.95, 0.004], [R * 1.75, 0], [R * 1.8, -0.006], [R * 1.5, -0.012], [0, -0.012]], mb, 0);
    if (b === 'ventouse') lathe(g, [[R * 0.95, 0.004], [R * 1.5, -0.004], [R * 2.1, -0.02], [R * 2.0, -0.024], [R * 1.2, -0.012], [0, -0.01]], mb, 0);
    if (b === 'poignee' || b === 'anneau') { cyl(g, R * 0.7, R * 0.95, 0.02, mb, 0, -0.01, 0); tor(g, b === 'anneau' ? 0.016 : 0.022, 0.005, mb, 0, -0.02 - (b === 'anneau' ? 0.016 : 0.022), 0); }
    if (o.vib) { cyl(g, R * 0.72, R * 0.72, 0.012, M('abs', 'blanc'), 0, b === 'aucune' ? 0.006 : -0.018, 0); }
    g.children.forEach((c) => { c.position.y -= L * 0.3; });                                              // on la tient au tiers bas
    return fin(g, { L, r: Math.max(0.006, R * 0.95), h: L * 0.5, cy: L * 0.2, vib: o.vib ? 90 : 0, fam: 'tige' });
  };
  /* ── masseur (wand) : tête, cou souple, manche. o = { L, Dt } */
  ACC.fam.wand = function (o) { o = Object.assign({ L: 0.30, Dt: 0.057, coul: 'blanc' }, o); const g = new T.Group(), L = o.L, Rt = o.Dt / 2, Lm = L - o.Dt * 1.35, rm = Rt * 0.62;
    lathe(g, [[0, 0], [rm * 0.8, 0.004], [rm, 0.02], [rm, Lm * 0.6], [rm * 0.9, Lm * 0.9], [rm * 0.55, Lm]], M('abs', o.coul));
    lathe(g, [[rm * 0.5, Lm - 0.002], [rm * 0.42, Lm + o.Dt * 0.18], [rm * 0.5, Lm + o.Dt * 0.34]], M('silicone', 'gris'));
    lathe(g, [[rm * 0.5, 0], [Rt * 0.9, 0.006], [Rt, o.Dt * 0.35], [Rt * 0.96, o.Dt * 0.75], [Rt * 0.6, o.Dt * 0.98], [0, o.Dt]], M('silicone', o.coulTete || 'gris'), Lm + o.Dt * 0.33);
    box(g, 0.012, 0.03, 0.004, M('abs', 'gris'), 0, Lm * 0.55, rm);
    g.children.forEach((c) => { c.position.y -= Lm * 0.45; });
    return fin(g, { L, r: rm, h: Lm * 0.5, cy: 0.05 * Lm, vib: 83, vibMax: 100, fam: 'wand' }); };
  /* ── obus, œuf, galet, doigt, stylo, langue, air pulsé, culotte, télécommande */
  ACC.fam.petit = function (o) { o = Object.assign({ forme: 'obus', coul: 'argent' }, o); const g = new T.Group(), f = o.forme; let L = 0.092, r = 0.0115, vib = 120;
    if (f === 'obus') lathe(g, [[0, -0.046], [0.0105, -0.043], [0.0115, -0.03], [0.0115, 0.025], [0.008, 0.04], [0, 0.046]], M('abs', o.coul));
    if (f === 'oeuf') { L = 0.07; r = 0.016; sph(g, 0.016, M('silicone', o.coul || 'rose'), 0, 0, 0, 1, 1.9, 1); tube(g, [[0, -0.03, 0], [0.01, -0.07, 0], [0.0, -0.11, 0.01], [-0.01, -0.15, 0]], 0.0012, M('silicone', 'blanc')); }
    if (f === 'galet') { L = 0.08; r = 0.02; sph(g, 0.03, M('silicone', o.coul || 'turquoise'), 0, 0, 0, 0.75, 1.3, 0.45); }
    if (f === 'doigt') { L = 0.06; r = 0.012; tor(g, 0.011, 0.004, M('silicone', o.coul || 'violet'), 0, -0.01, 0, Math.PI / 2); sph(g, 0.012, M('silicone', o.coul || 'violet'), 0, 0.014, 0.004, 0.8, 1.6, 0.7); }
    if (f === 'stylo') { L = 0.12; r = 0.007; lathe(g, [[0, -0.06], [0.007, -0.056], [0.007, 0.03], [0.004, 0.05], [0.0022, 0.06], [0, 0.061]], M('abs', o.coul || 'or')); }
    if (f === 'langue') { L = 0.1; r = 0.012; lathe(g, [[0, -0.05], [0.012, -0.046], [0.012, 0.01], [0.009, 0.02]], M('abs', o.coul || 'rose')); sph(g, 0.014, M('silicone', 'rose'), 0, 0.036, 0, 0.9, 1.6, 0.3); }
    if (f === 'air') { L = 0.11; r = 0.017; lathe(g, [[0, -0.055], [0.015, -0.05], [0.018, -0.01], [0.016, 0.03], [0.011, 0.045]], M('silicone', o.coul || 'bordeaux')); const t2 = cyl(g, 0.0085, 0.007, 0.016, M('silicone', 'blanc'), 0, 0.05, 0.006, 0.5); t2.geometry = new T.CylinderGeometry(0.0085, 0.007, 0.016, 18, 1, true); }
    if (f === 'culotte') { L = 0.09; r = 0.014; sph(g, 0.03, M('silicone', o.coul || 'noir'), 0, 0, 0, 0.55, 1.5, 0.3); }
    if (f === 'telecommande') { L = 0.08; r = 0.012; vib = 0; box(g, 0.03, 0.08, 0.012, M('abs', o.coul || 'noir')); for (let i = 0; i < 3; i++) cyl(g, 0.005, 0.005, 0.002, M('abs', i ? 'gris' : 'rouge'), 0, 0.022 - i * 0.018, 0.0065, Math.PI / 2); }
    return fin(g, { L, r, h: L / 2, vib, fam: 'petit', fin: f === 'stylo' }); };
  /* ── rabbit : tige et bras externe */
  ACC.fam.rabbit = function (o) { o = Object.assign({ L: 0.2, D: 0.034, coul: 'violet' }, o); const g = ACC.fam.tige({ L: o.L, D: o.D, forme: 'courbe', base: 'aucune', coul: o.coul, vib: 1 }), R = o.D / 2, y0 = -o.L * 0.3;
    const a = new T.LatheGeometry([[0.0004, 0], [0.007, 0.004], [0.0075, 0.03], [0.006, 0.05], [0.0004, 0.058]].map((p) => new T.Vector2(p[0], p[1])), 14); courber(a, 0.9, 0.058); const bm = put(g, a, M('silicone', o.coul), R * 0.9, y0 + o.L * 0.36, 0, 0, Math.PI, 0.5);
    sph(g, 0.004, M('silicone', o.coul), bm.position.x + 0.022, bm.position.y + 0.05, 0.006, 0.6, 2.2, 0.6); sph(g, 0.004, M('silicone', o.coul), bm.position.x + 0.022, bm.position.y + 0.05, -0.006, 0.6, 2.2, 0.6);
    cyl(g, R * 1.05, R * 1.05, 0.05, M('abs', 'blanc'), 0, y0 - 0.02, 0); g.userData.fam = 'rabbit'; return g; };
  /* ── plug. o = { L, D, forme: goutte|cone|fin|bulbes|droit|ancre|tunnel, base: ronde|T|bijou|coeur|anneau|queue|pompon|gonflable, mat } */
  ACC.fam.plug = function (o) { o = Object.assign({ L: 0.098, D: 0.037, forme: 'goutte', base: 'ronde', mat: 'silicone' }, o); const g = new T.Group(), L = o.L, R = o.D / 2, f = o.forme, m = M(o.mat, o.coul), col = R * 0.32, Lc = L * 0.2, Lb = L - Lc, P = [];
    for (let i = 0; i <= 24; i++) { const t = i / 24; let r = f === 'cone' ? R * (1 - t * 0.92) * Math.min(1, t * 9 + 0.35) : f === 'fin' ? R * 0.62 * Math.sin(Math.PI * Math.pow(1 - t, 0.75)) : f === 'droit' ? R * 0.7 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (t - 0.8) / 0.2), 2))) * Math.min(1, t * 8 + 0.4)
      : f === 'bulbes' ? R * (0.45 + 0.55 * Math.abs(Math.sin(Math.PI * 3 * t))) * (1 - 0.45 * t) : R * Math.pow(Math.sin(Math.PI * Math.pow(1 - t, 0.62)), 0.85); if (f === 'ancre') r = R * Math.pow(Math.sin(Math.PI * Math.pow(1 - t, 0.62)), 0.85) * (t < 0.25 ? 1.25 : 1);
      P.push([Math.max(col, r), Lc + t * Lb]); } P[P.length - 1][0] = 0.0005; P.unshift([col, 0], [col, Lc * 0.8]);
    const ge = new T.LatheGeometry(lisse(P, 2), 28); if (f === 'ancre') relief(ge, (a) => 1 / Math.sqrt(1 + 1.2 * Math.pow(Math.sin(a), 2))); put(g, ge, m);
    if (f === 'tunnel') cyl(g, R * 0.55, R * 0.55, L, M('abs', 'noir'), 0, L / 2, 0);
    const b = o.base, Rb = Math.max(R * 1.25, 0.016);
    if (b === 'ronde') lathe(g, [[col, 0.002], [Rb, 0], [Rb, -0.005], [0, -0.006]], m, 0);
    if (b === 'T') box(g, Rb * 2.8, 0.006, col * 2.4, m, 0, -0.003, 0);
    if (b === 'anneau') tor(g, 0.014, 0.004, m, 0, -0.014, 0);
    if (b === 'bijou' || b === 'coeur') { lathe(g, [[col, 0.002], [Rb, 0], [Rb, -0.006], [0, -0.007]], m, 0); const j = sph(g, Rb * 0.8, M('verre', o.coulBijou || 'rose'), 0, -0.008, 0, b === 'coeur' ? 1.1 : 1, 0.35, b === 'coeur' ? 0.8 : 1); j.material = new T.MeshStandardMaterial({ color: COUL[o.coulBijou || 'rose'], roughness: 0.05, metalness: 0.3 }); }
    if (b === 'queue') { lathe(g, [[col, 0.002], [Rb, 0], [Rb, -0.005], [0, -0.006]], m, 0); const q = M('fourrure', o.coulQueue || 'blanc'); const tq = new T.LatheGeometry(lisse([[0.004, 0], [0.03, -0.08], [0.035, -0.2], [0.02, -0.32], [0.0005, -0.36]], 3), 14); courber(tq, 0, 1); put(g, tq, q, 0, -0.006, 0, 0.5); }
    if (b === 'pompon') { lathe(g, [[col, 0.002], [Rb, 0], [Rb, -0.005], [0, -0.006]], m, 0); sph(g, 0.035, M('fourrure', o.coulQueue || 'blanc'), 0, -0.035, 0); }
    if (b === 'gonflable') { lathe(g, [[col, 0.002], [Rb, 0], [Rb, -0.005], [0, -0.006]], m, 0); tube(g, [[0, -0.006, 0], [0.01, -0.08, 0], [0.04, -0.18, 0.01], [0.05, -0.24, 0]], 0.003, M('latex', 'noir')); sph(g, 0.025, M('latex', 'noir'), 0.05, -0.27, 0, 1, 1.5, 1); }
    g.children.forEach((c) => { c.position.y -= L * 0.1; });
    return fin(g, { L, r: Math.max(0.008, col * 1.2), h: L * 0.5, cy: L * 0.35, fam: 'plug', fin: true }); };
  /* ── perles (anales) et boules de geisha */
  ACC.fam.perles = function (o) { o = Object.assign({ n: 6, L: 0.2, d0: 0.019, d1: 0.032, mat: 'silicone' }, o); const g = new T.Group(), m = M(o.mat, o.coul || 'violet'); cyl(g, 0.004, 0.004, o.L, m, 0, o.L / 2, 0); for (let i = 0; i < o.n; i++) { const t = o.n > 1 ? i / (o.n - 1) : 0, d = o.d1 + (o.d0 - o.d1) * t; sph(g, d / 2, m, 0, 0.02 + (o.L - 0.03) * (0.1 + 0.9 * t), 0); }
    tor(g, 0.014, 0.0035, m, 0, -0.014, 0); g.children.forEach((c) => { c.position.y -= 0.0; }); return fin(g, { L: o.L, r: 0.006, h: o.L / 2, cy: o.L / 2, fam: 'perles', fin: true }); };
  ACC.fam.boules = function (o) { o = Object.assign({ n: 2, D: 0.035, forme: 'boules' }, o); const g = new T.Group(), m = M(o.mat || 'silicone', o.coul || 'rose'), r = o.D / 2;
    if (o.forme === 'oeuf') sph(g, r, M('verre', o.coul || 'vert'), 0, 0, 0, 1, 1.35, 1).material = new T.MeshStandardMaterial({ color: COUL[o.coul || 'vert'], roughness: 0.15 });
    else if (o.forme === 'haltere') { cyl(g, r * 0.35, r * 0.35, r * 5, M('acier'), 0, 0, 0); sph(g, r, M('acier'), 0, r * 2.5, 0); sph(g, r * 0.75, M('acier'), 0, -r * 2.5, 0); }
    else { for (let i = 0; i < o.n; i++) sph(g, r, m, 0, i * (o.D + 0.006), 0); if (o.n > 1) cyl(g, 0.003, 0.003, (o.n - 1) * (o.D + 0.006), m, 0, (o.n - 1) * (o.D + 0.006) / 2, 0); tube(g, [[0, -r, 0], [0.004, -r - 0.03, 0], [-0.004, -r - 0.06, 0.004], [0, -r - 0.09, 0]], 0.0012, m); }
    return fin(g, { L: o.n * o.D, r, h: r, fam: 'boules' }); };
  /* ── anneaux, gaine, étui (manchon), pompe, masseur de prostate */
  ACC.fam.divers = function (o) { const g = new T.Group(), f = o.forme; let L = 0.05, r = 0.02, vib = 0;
    if (f === 'anneau') tor(g, 0.022, 0.005, M('silicone', o.coul || 'noir'), 0, 0, 0, Math.PI / 2);
    if (f === 'anneau-double') { tor(g, 0.022, 0.005, M('silicone', o.coul || 'noir'), 0, 0, 0, Math.PI / 2); tor(g, 0.026, 0.005, M('silicone', o.coul || 'noir'), 0, 0, -0.045, Math.PI / 2); }
    if (f === 'anneau-vibrant') { tor(g, 0.022, 0.005, M('silicone', o.coul || 'bleu'), 0, 0, 0, Math.PI / 2); sph(g, 0.011, M('silicone', o.coul || 'bleu'), 0, 0, 0.03, 1, 0.8, 1.6); vib = 120; }
    if (f === 'anneau-pointes') { tor(g, 0.024, 0.004, M('acier'), 0, 0, 0, Math.PI / 2); for (let i = 0; i < 10; i++) cyl(g, 0, 0.002, 0.008, M('acier'), 0.018 * Math.cos(i * 0.628), 0, 0.018 * Math.sin(i * 0.628), 0, 0, Math.PI / 2 + i * 0).lookAt(0, 0, 0); }
    if (f === 'gaine') { L = 0.14; r = 0.022; const t2 = lathe(g, [[0.02, -0.07], [0.022, -0.04], [0.022, 0.05], [0.014, 0.068], [0.0005, 0.07]], M('silicone', o.coul || 'bleu')); t2.material = M('verre', o.coul || 'bleu'); for (let i = 0; i < 5; i++) tor(g, 0.0225, 0.0018, M('silicone', o.coul || 'bleu'), 0, -0.05 + i * 0.022, 0, Math.PI / 2); }
    if (f === 'etui') { L = 0.22; r = 0.038; lathe(g, [[0, -0.11], [0.036, -0.108], [0.04, -0.06], [0.04, 0.05], [0.03, 0.07], [0.03, 0.105], [0.028, 0.11], [0, 0.11]], M('abs', o.coul || 'noir')); tor(g, 0.031, 0.003, M('abs', 'gris'), 0, 0.072, 0, Math.PI / 2); }
    if (f === 'pompe') { L = 0.22; r = 0.03; const c2 = cyl(g, 0.03, 0.03, 0.2, M('verre', 'blanc'), 0, 0, 0); c2.geometry = new T.CylinderGeometry(0.03, 0.03, 0.2, 24, 1, true); tor(g, 0.03, 0.004, M('silicone', 'noir'), 0, -0.1, 0, Math.PI / 2); tube(g, [[0, 0.1, 0], [0.02, 0.16, 0], [0.07, 0.17, 0], [0.1, 0.12, 0]], 0.003, M('latex', 'noir')); sph(g, 0.026, M('latex', 'noir'), 0.1, 0.09, 0, 1, 1.5, 1); }
    if (f === 'pompe-petite') { L = 0.09; r = 0.02; const c2 = cyl(g, 0.02, 0.02, 0.06, M('verre', 'blanc'), 0, 0, 0); c2.geometry = new T.CylinderGeometry(0.02, 0.02, 0.06, 24, 1, true); tube(g, [[0, 0.03, 0], [0.01, 0.07, 0], [0.04, 0.08, 0], [0.06, 0.05, 0]], 0.0025, M('latex', 'noir')); sph(g, 0.018, M('latex', 'noir'), 0.06, 0.03, 0, 1, 1.5, 1); }
    if (f === 'prostate') { L = 0.11; r = 0.012; const a = new T.LatheGeometry(lisse([[0.0005, 0.1], [0.012, 0.09], [0.014, 0.075], [0.009, 0.04], [0.01, 0.01], [0.012, 0]], 3), 20); courber(a, 0.7, 0.1); put(g, a, M('silicone', o.coul || 'noir')); tube(g, [[0, 0, 0], [-0.02, -0.012, 0], [-0.04, -0.004, 0], [-0.05, 0.012, 0]], 0.005, M('silicone', o.coul || 'noir')); tor(g, 0.012, 0.003, M('silicone', o.coul || 'noir'), 0.02, -0.01, 0); }
    return fin(g, { L, r, h: L / 2, vib, fam: 'divers' }); };
  /* ── pinces à tétons et ventouses. o = { type, chaine, poids, clochette, vibrante } ; une paire, reliée ou non */
  ACC.fam.pince = function (o) { o = Object.assign({ type: 'brucelles' }, o); const g = new T.Group(), a = M('acier'), n = M('silicone', 'noir'), e = 0.05;
    const une = (x) => { const t = o.type;
      if (t === 'brucelles') { box(g, 0.003, 0.07, 0.006, a, x - 0.004, 0.035, 0, 0, 0, 0.06); box(g, 0.003, 0.07, 0.006, a, x + 0.004, 0.035, 0, 0, 0, -0.06); tor(g, 0.007, 0.0015, a, x, 0.03, 0, Math.PI / 2); sph(g, 0.004, n, x - 0.0035, 0.002, 0); sph(g, 0.004, n, x + 0.0035, 0.002, 0); }
      if (t === 'trefle') { for (const s of [-1, 1]) { tor(g, 0.008, 0.0016, a, x + s * 0.009, 0.045, 0); tor(g, 0.008, 0.0016, a, x + s * 0.006, 0.062, 0); box(g, 0.012, 0.004, 0.006, n, x + s * 0.007, 0.004, 0); box(g, 0.002, 0.036, 0.004, a, x + s * 0.008, 0.022, 0, 0, 0, s * 0.12); } tor(g, 0.006, 0.0014, a, x, 0.075, 0); }
      if (t === 'croco' || t === 'papillon') { box(g, 0.008, 0.05, 0.004, a, x, 0.03, 0.003, 0.12); box(g, 0.008, 0.05, 0.004, a, x, 0.03, -0.003, -0.12); cyl(g, 0.003, 0.003, 0.012, a, x, 0.032, 0, 0, 0, Math.PI / 2); box(g, 0.009, 0.012, 0.004, n, x, 0.006, 0.004); box(g, 0.009, 0.012, 0.004, n, x, 0.006, -0.004); if (t === 'papillon') { box(g, 0.03, 0.018, 0.002, a, x, 0.05, 0.006, 0.5); box(g, 0.03, 0.018, 0.002, a, x, 0.05, -0.006, -0.5); } }
      if (t === 'etau') { box(g, 0.03, 0.004, 0.006, a, x, 0.004, 0); box(g, 0.03, 0.004, 0.006, a, x, 0.02, 0); cyl(g, 0.0016, 0.0016, 0.03, a, x - 0.011, 0.014, 0); cyl(g, 0.0016, 0.0016, 0.03, a, x + 0.011, 0.014, 0); cyl(g, 0.004, 0.004, 0.004, a, x - 0.011, 0.03, 0); cyl(g, 0.004, 0.004, 0.004, a, x + 0.011, 0.03, 0); }
      if (t === 'x') { box(g, 0.004, 0.06, 0.004, a, x, 0.03, 0, 0, 0, 0.35); box(g, 0.004, 0.06, 0.004, a, x, 0.03, 0, 0, 0, -0.35); sph(g, 0.004, n, x - 0.01, 0.003, 0); sph(g, 0.004, n, x + 0.01, 0.003, 0); }
      if (t === 'aimant') { sph(g, 0.006, a, x - 0.007, 0.006, 0); sph(g, 0.006, a, x + 0.007, 0.006, 0); }
      if (t === 'baguettes') { cyl(g, 0.0025, 0.0025, 0.1, M('bois', 'beige'), x, 0.006, 0.004, 0, 0, Math.PI / 2); cyl(g, 0.0025, 0.0025, 0.1, M('bois', 'beige'), x, 0.006, -0.004, 0, 0, Math.PI / 2); tor(g, 0.005, 0.001, M('latex', 'rouge'), x - 0.045, 0.006, 0, 0, Math.PI / 2); tor(g, 0.005, 0.001, M('latex', 'rouge'), x + 0.045, 0.006, 0, 0, Math.PI / 2); }
      if (t === 'poire') { const c2 = cyl(g, 0.009, 0.011, 0.02, M('verre', 'blanc'), x, 0.01, 0); c2.geometry = new T.CylinderGeometry(0.009, 0.011, 0.02, 18, 1, true); sph(g, 0.013, M('latex', o.coul || 'rouge'), x, 0.034, 0, 1, 1.25, 1); }
      if (t === 'vis-ventouse') { const c2 = cyl(g, 0.01, 0.011, 0.035, M('verre', 'blanc'), x, 0.018, 0); c2.geometry = new T.CylinderGeometry(0.01, 0.011, 0.035, 18, 1, true); cyl(g, 0.012, 0.012, 0.008, M('abs', o.coul || 'rose'), x, 0.04, 0); cyl(g, 0.002, 0.002, 0.03, a, x, 0.03, 0); }
      if (t === 'cylindre') { const c2 = cyl(g, 0.011, 0.011, 0.05, M('verre', 'blanc'), x, 0.025, 0); c2.geometry = new T.CylinderGeometry(0.011, 0.011, 0.05, 18, 1, true); cyl(g, 0.004, 0.004, 0.012, a, x, 0.056, 0); }
      if (t === 'piercing') { tor(g, 0.007, 0.0012, M('or'), x, 0.008, 0, 0, 0, 0, Math.PI * 1.7); sph(g, 0.002, M('or'), x + 0.007, 0.008, 0); }
      if (t === 'cache') { const d = put(g, new T.CircleGeometry(0.022, 5), M('satin', o.coul || 'noir'), x, 0.012, 0, -Math.PI / 2); d.material = M('plume', o.coul || 'noir'); cyl(g, 0.001, 0.001, 0.04, M('satin', o.coul || 'rouge'), x, -0.008, 0.01); }
      if (o.poids) { cyl(g, 0.0012, 0.0012, 0.03, a, x, -0.015, 0); cyl(g, 0.007, 0.007, 0.014, a, x, -0.036, 0); } if (o.clochette) { sph(g, 0.006, M('or'), x, -0.008, 0); } if (o.coeur) { sph(g, 0.006, M('acier'), x, -0.008, 0, 1.1, 1, 0.4); } if (o.anneau) tor(g, 0.008, 0.0015, a, x, -0.01, 0);
      if (o.vibrante) sph(g, 0.007, M('abs', 'rose'), x, 0.05, 0.006, 1, 1.8, 1); };
    une(-e); une(e); if (o.chaine) chaine(g, [-e, 0.06, 0], [e, 0.06, 0], 16, a);
    return fin(g, { L: 0.1, r: 0.006, h: 0.03, cy: 0.03, vib: o.vibrante ? 150 : 0, fam: 'pince', fin: true, porte: 'tetons' }); };
  /* ── impact */
  ACC.fam.impact = function (o) { const g = new T.Group(), f = o.forme, cu = M(o.mat || 'cuir', o.coul || 'noir'), bo = M('bois', o.coul || 'brun'); let L = o.L || 0.4, r = 0.012, h = 0.07, cy = 0.07;
    const manche = (l, rr, m) => { cyl(g, rr, rr * 0.9, l, m || cu, 0, l / 2, 0); sph(g, rr * 1.15, m || cu, 0, 0, 0, 1, 0.6, 1); };
    if (f === 'paddle' || f === 'paddle-rond' || f === 'paddle-coeur' || f === 'paddle-trous' || f === 'tapette') { L = o.L || (f === 'tapette' ? 0.3 : 0.36); const m = o.mat === 'bois' ? bo : o.mat === 'silicone' ? M('silicone', o.coul || 'rouge') : cu, w = f === 'tapette' ? 0.045 : 0.085, lp = L - 0.13; manche(0.13, 0.013, m);
      if (f === 'paddle-rond') cyl(g, 0.06, 0.06, 0.008, m, 0, 0.13 + 0.06, 0, Math.PI / 2); else if (f === 'paddle-coeur') { sph(g, 0.045, m, -0.03, 0.2, 0, 1, 1.1, 0.1); sph(g, 0.045, m, 0.03, 0.2, 0, 1, 1.1, 0.1); cyl(g, 0.002, 0.066, 0.07, m, 0, 0.155, 0).scale.z = 0.07; } else box(g, w, lp, 0.008, m, 0, 0.13 + lp / 2, 0);
      if (f === 'paddle-trous') for (let i = 0; i < 6; i++) cyl(g, 0.008, 0.008, 0.0085, M('abs', 'noir'), (i % 2 ? 1 : -1) * 0.02, 0.16 + Math.floor(i / 2) * 0.06, 0, Math.PI / 2); }
    if (f === 'cravache') { L = o.L || 0.6; manche(0.14, 0.011); cyl(g, 0.004, 0.006, L - 0.19, cu, 0, 0.14 + (L - 0.19) / 2, 0); box(g, 0.025, 0.05, 0.003, cu, 0, L - 0.025, 0); tor(g, 0.02, 0.002, cu, 0, -0.02, 0); r = 0.011; }
    if (f === 'martinet' || f === 'chat9') { const n = f === 'chat9' ? 9 : (o.n || 24), lf = o.Lf || 0.41; L = 0.14 + lf; manche(0.14, 0.014); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, rr = 0.004 + 0.008 * ((i * 7) % 5) / 5, s = 0.25 + 0.35 * ((i * 3) % 7) / 7; tube(g, [[rr * Math.cos(a), 0.14, rr * Math.sin(a)], [rr * 2 * Math.cos(a), 0.14 + lf * 0.35, rr * 2 * Math.sin(a)], [(rr * 3 + 0.05 * s) * Math.cos(a), 0.14 + lf * 0.7, (rr * 3 + 0.05 * s) * Math.sin(a)], [(rr * 3 + 0.12 * s) * Math.cos(a), 0.14 + lf * (0.9 + 0.1 * s), (rr * 3 + 0.12 * s) * Math.sin(a)]], f === 'chat9' ? 0.003 : 0.0022, cu); if (f === 'chat9') sph(g, 0.005, cu, (rr * 3 + 0.12 * s) * Math.cos(a), 0.14 + lf * (0.9 + 0.1 * s), (rr * 3 + 0.12 * s) * Math.sin(a)); } tor(g, 0.02, 0.002, cu, 0, -0.02, 0); }
    if (f === 'canne') { L = o.L || 0.75; cyl(g, 0.004, 0.005, L, M('bois', 'beige'), 0, L / 2, 0); tor(g, 0.025, 0.005, M('bois', 'beige'), 0.025, 0, 0, 0, 0, 0, Math.PI); r = 0.006; }
    if (f === 'fouet') { L = 0.3; manche(0.2, 0.012); const P = []; for (let i = 0; i < 40; i++) { const a = i * 0.45, rr = 0.05 + i * 0.0018; P.push([rr * Math.cos(a), 0.2 + 0.004 * i * 0.2, rr * Math.sin(a)]); } tube(g, [[0, 0.2, 0], [0.02, 0.24, 0], ...P], 0.005, cu); }
    if (f === 'regle') { L = 0.4; box(g, 0.035, 0.4, 0.004, bo, 0, 0.2, 0); r = 0.006; }
    if (f === 'brosse') { L = 0.24; manche(0.11, 0.011, bo); const p = sph(g, 0.04, bo, 0, 0.165, 0, 0.75, 1.4, 0.22); for (let i = 0; i < 30; i++) cyl(g, 0.0008, 0.0008, 0.012, M('abs', 'noir'), -0.02 + (i % 5) * 0.01, 0.13 + Math.floor(i / 5) * 0.014, 0.012, Math.PI / 2); }
    if (f === 'cuillere') { L = 0.3; cyl(g, 0.006, 0.007, 0.22, M('bois', 'beige'), 0, 0.11, 0); sph(g, 0.03, M('bois', 'beige'), 0, 0.255, 0, 0.8, 1.3, 0.25); r = 0.007; }
    if (f === 'ceinture') { L = 0.45; box(g, 0.035, 0.45, 0.004, cu, 0.0, 0.225, 0.003); box(g, 0.035, 0.45, 0.004, cu, 0.0, 0.225, -0.003); box(g, 0.045, 0.035, 0.006, M('acier'), 0, 0.01, 0); r = 0.008; }
    if (f === 'pantoufle') { L = 0.27; box(g, 0.09, 0.27, 0.012, M('tissu', o.coul || 'bordeaux'), 0, 0.135, 0); sph(g, 0.048, M('tissu', o.coul || 'bordeaux'), 0, 0.2, 0.012, 1, 1.4, 0.5); r = 0.01; }
    if (f === 'strap') { L = 0.45; manche(0.12, 0.012); box(g, 0.05, 0.33, 0.006, cu, 0, 0.12 + 0.165, 0); box(g, 0.004, 0.2, 0.007, M('abs', 'gris'), 0, 0.33, 0); }
    return fin(g, { L, r, h, cy, fam: 'impact' }); };
  /* ── sensations */
  ACC.fam.sensation = function (o) { const g = new T.Group(), f = o.forme; let L = 0.2, r = 0.006, h = 0.05, cy = 0.05, vib = 0, pince = true;
    if (f === 'plume') { L = 0.32; cyl(g, 0.0012, 0.002, 0.32, M('abs', 'blanc'), 0, 0.16, 0); const p = put(g, new T.CircleGeometry(0.05, 20), M('plume', o.coul || 'blanc'), 0, 0.2, 0); p.scale.set(0.55, 2.4, 1); }
    if (f === 'plumeau') { L = 0.4; cyl(g, 0.005, 0.006, 0.26, M('abs', 'noir'), 0, 0.13, 0); for (let i = 0; i < 9; i++) { const p = put(g, new T.CircleGeometry(0.03, 12), M('plume', o.coul || 'rouge'), 0.012 * Math.cos(i * 0.7), 0.3 + 0.012 * (i % 3), 0.012 * Math.sin(i * 0.7), 0, i * 0.7, 0); p.scale.set(0.6, 2.3, 1); } }
    if (f === 'roulette') { const n = o.n || 1; L = 0.18; cyl(g, 0.0035, 0.0045, 0.14, M('acier'), 0, 0.07, 0); for (let k = 0; k < n; k++) { const z = (k - (n - 1) / 2) * 0.006; cyl(g, 0.011, 0.011, 0.001, M('acier'), 0, 0.155, z, Math.PI / 2); for (let i = 0; i < 16; i++) cyl(g, 0, 0.0012, 0.006, M('acier'), 0.013 * Math.cos(i * 0.3927), 0.155 + 0.013 * Math.sin(i * 0.3927), z, 0, 0, i * 0.3927 - Math.PI / 2); } }
    if (f === 'glacon') { L = 0.03; r = 0.015; pince = false; const b = box(g, 0.028, 0.028, 0.028, M('verre', 'blanc'), 0, 0, 0); b.material = new T.MeshStandardMaterial({ color: 0xdff1fb, roughness: 0.05, transparent: true, opacity: 0.55 }); }
    if (f === 'verre-froid') { L = 0.16; r = 0.012; pince = false; lathe(g, [[0.0005, -0.08], [0.012, -0.07], [0.009, -0.03], [0.013, 0.0], [0.009, 0.03], [0.016, 0.065], [0.0005, 0.08]], M('verre', 'bleu')); }
    if (f === 'bougie-massage') { L = 0.06; r = 0.03; pince = false; cyl(g, 0.03, 0.028, 0.05, M('abs', 'blanc'), 0, 0, 0); cyl(g, 0.027, 0.027, 0.004, M('cire', o.coul || 'beige'), 0, 0.024, 0); cyl(g, 0.0008, 0.0008, 0.012, M('abs', 'noir'), 0, 0.03, 0); sph(g, 0.004, new T.MeshStandardMaterial({ color: 0xffb040, emissive: 0xff8a10, emissiveIntensity: 1.5 }), 0, 0.04, 0, 0.7, 1.6, 0.7); }
    if (f === 'bougie') { L = 0.2; r = 0.011; pince = false; cyl(g, 0.011, 0.011, 0.2, M('cire', o.coul || 'rouge'), 0, 0.1, 0); cyl(g, 0.0008, 0.0008, 0.012, M('abs', 'noir'), 0, 0.206, 0); sph(g, 0.004, new T.MeshStandardMaterial({ color: 0xffb040, emissive: 0xff8a10, emissiveIntensity: 1.5 }), 0, 0.216, 0, 0.7, 1.6, 0.7); }
    if (f === 'huile' || f === 'baume') { L = f === 'huile' ? 0.15 : 0.04; r = f === 'huile' ? 0.022 : 0.028; pince = false; if (f === 'huile') { lathe(g, [[0, -0.075], [0.022, -0.073], [0.022, 0.02], [0.01, 0.04], [0.008, 0.06]], M('verre', 'jaune')); cyl(g, 0.009, 0.009, 0.02, M('abs', 'noir'), 0, 0.07, 0); } else { cyl(g, 0.028, 0.028, 0.03, M('abs', 'blanc'), 0, 0, 0); cyl(g, 0.029, 0.029, 0.008, M('abs', o.coul || 'bleu'), 0, 0.018, 0); } }
    if (f === 'moufle') { L = 0.22; r = 0.04; pince = false; sph(g, 0.06, M('fourrure', o.coul || 'blanc'), 0, 0.03, 0, 0.9, 1.6, 0.5); sph(g, 0.022, M('fourrure', o.coul || 'blanc'), 0.055, 0.0, 0, 1, 1.5, 0.8); }
    if (f === 'gant-crin' || f === 'gant-picots') { L = 0.22; r = 0.04; pince = false; const m = f === 'gant-crin' ? M('corde', 'beige') : M('cuir', 'noir'); box(g, 0.1, 0.11, 0.02, m, 0, 0, 0); for (let i = 0; i < 4; i++) box(g, 0.02, 0.075, 0.018, m, -0.036 + i * 0.024, 0.09, 0); box(g, 0.02, 0.06, 0.018, m, 0.06, 0.01, 0, 0, 0, -0.7); if (f === 'gant-picots') for (let i = 0; i < 20; i++) cyl(g, 0, 0.0012, 0.004, M('acier'), -0.04 + (i % 5) * 0.02, -0.04 + Math.floor(i / 5) * 0.025, 0.012, Math.PI / 2); }
    if (f === 'brosse-douce') { L = 0.16; r = 0.012; box(g, 0.035, 0.1, 0.012, M('bois', 'beige'), 0, 0.05, 0); box(g, 0.03, 0.09, 0.016, M('fourrure', 'blanc'), 0, 0.05, 0.014); }
    if (f === 'pinceau') { L = 0.2; cyl(g, 0.004, 0.005, 0.16, M('bois', 'brun'), 0, 0.08, 0); cyl(g, 0.005, 0.005, 0.015, M('acier'), 0, 0.165, 0); lathe(g, [[0.005, 0], [0.007, 0.012], [0.0005, 0.035]], M('fourrure', 'brun'), 0.172); }
    if (f === 'foulard' || f === 'cravate') { L = 0.5; r = 0.012; pince = false; const m = M('satin', o.coul || (f === 'cravate' ? 'bleu' : 'rouge')); tube(g, [[0, 0.25, 0], [0.015, 0.12, 0.01], [-0.01, 0, 0], [0.012, -0.12, -0.01], [0, -0.25, 0]], f === 'cravate' ? 0.012 : 0.016, m).scale.z = 0.25; }
    if (f === 'cupping') { L = 0.06; r = 0.025; pince = false; const c = lathe(g, [[0.022, -0.03], [0.026, -0.01], [0.022, 0.015], [0.01, 0.028], [0.0005, 0.03]], M('verre', 'blanc')); }
    if (f === 'estim') { L = 0.11; r = 0.03; pince = false; box(g, 0.06, 0.11, 0.022, M('abs', 'noir'), 0, 0, 0); box(g, 0.04, 0.03, 0.001, new T.MeshStandardMaterial({ color: 0x66ffcc, emissive: 0x22aa88, emissiveIntensity: 0.8 }), 0, 0.025, 0.0115); for (const s of [-1, 1]) { tube(g, [[s * 0.015, -0.055, 0], [s * 0.03, -0.1, 0.01], [s * 0.06, -0.14, 0]], 0.0012, M('abs', s > 0 ? 'rouge' : 'noir')); box(g, 0.04, 0.04, 0.002, M('silicone', 'blanc'), s * 0.07, -0.15, 0); } }
    if (f === 'violette') { L = 0.26; r = 0.016; pince = false; cyl(g, 0.016, 0.014, 0.16, M('abs', 'noir'), 0, 0, 0); const t2 = lathe(g, [[0.004, 0.08], [0.004, 0.14], [0.014, 0.17], [0.0005, 0.19]], M('verre', 'violet')); t2.material = new T.MeshStandardMaterial({ color: 0xb48cff, emissive: 0x7a3cff, emissiveIntensity: 0.9, transparent: true, opacity: 0.6, roughness: 0.05 }); }
    if (f === 'petales') { L = 0.05; r = 0.05; pince = false; lathe(g, [[0.0005, -0.02], [0.04, -0.015], [0.055, 0.02]], M('abs', 'blanc')); for (let i = 0; i < 14; i++) { const p = put(g, new T.CircleGeometry(0.012, 8), M('plume', 'rouge'), 0.03 * Math.cos(i * 1.9) * (i % 3) / 2, -0.005 + 0.002 * i, 0.03 * Math.sin(i * 1.9) * (i % 3) / 2, -1.2 + 0.2 * (i % 4), i, 0); } }
    if (f === 'chantilly') { L = 0.2; r = 0.028; pince = false; lathe(g, [[0, -0.1], [0.028, -0.098], [0.028, 0.05], [0.012, 0.075], [0.012, 0.085]], M('abs', 'blanc')); cyl(g, 0.006, 0.01, 0.03, M('abs', 'rouge'), 0, 0.1, 0); }
    if (f === 'chocolat' || f === 'miel' || f === 'peinture') { L = 0.09; r = 0.03; pince = false; const c = f === 'chocolat' ? 'brun' : f === 'miel' ? 'jaune' : (o.coul || 'bleu'); lathe(g, [[0, -0.045], [0.03, -0.043], [0.032, 0.02], [0.026, 0.03], [0.026, 0.04]], M('verre', c)); cyl(g, 0.028, 0.028, 0.012, M('abs', f === 'miel' ? 'or' : 'blanc'), 0, 0.046, 0); if (f === 'miel') { cyl(g, 0.002, 0.002, 0.09, M('bois', 'beige'), 0.04, 0.0, 0, 0, 0, 0.3); sph(g, 0.009, M('bois', 'beige'), 0.027, -0.04, 0, 1, 1.4, 1); } }
    if (f === 'rouge-levres') { L = 0.075; r = 0.009; pince = false; cyl(g, 0.009, 0.009, 0.045, M('abs', 'noir'), 0, 0, 0); cyl(g, 0.0075, 0.0075, 0.016, M('or'), 0, 0.03, 0); cyl(g, 0.004, 0.0065, 0.016, M('cire', 'rouge'), 0, 0.045, 0); }
    return fin(g, { L, r, h: Math.min(0.08, L / 2), cy: pince ? cy : 0, vib, fam: 'sensation', fin: pince }); };
  /* ── liens, colliers, bandeaux, bâillons, tenues de contrainte */
  ACC.fam.lien = function (o) { const g = new T.Group(), f = o.forme, a = M('acier'), cu = M('cuir', o.coul || 'noir'); let L = 0.2, r = 0.02, porte = null;
    const bracelet = (x, y, R, m, w = 0.035) => { const b = cyl(g, R, R, w, m, x, y, 0, Math.PI / 2); b.geometry = new T.CylinderGeometry(R, R, w, 24, 1, true); b.material = m.clone(); b.material.side = T.DoubleSide; tor(g, 0.008, 0.0018, a, x, y - R - 0.006, 0); box(g, 0.012, 0.016, 0.004, a, x + R * 0.7, y + R * 0.7, 0); };
    if (f === 'menottes') { for (const s of [-1, 1]) { tor(g, 0.032, 0.004, a, s * 0.06, 0, 0); box(g, 0.02, 0.03, 0.01, a, s * 0.03, 0, 0); } chaine(g, [-0.022, 0, 0], [0.022, 0, 0], 4, a); porte = 'poignets'; }
    if (f === 'menottes-fourrure') { for (const s of [-1, 1]) { tor(g, 0.034, 0.012, M('fourrure', o.coul || 'rose'), s * 0.065, 0, 0); box(g, 0.016, 0.026, 0.01, a, s * 0.028, 0, 0); } chaine(g, [-0.022, 0, 0], [0.022, 0, 0], 4, a); porte = 'poignets'; }
    if (f === 'bracelets' || f === 'chevilleres' || f === 'cuissardes') { const R = f === 'cuissardes' ? 0.085 : f === 'chevilleres' ? 0.045 : 0.033; bracelet(-R - 0.02, 0, R, cu, f === 'cuissardes' ? 0.05 : 0.04); bracelet(R + 0.02, 0, R, cu, f === 'cuissardes' ? 0.05 : 0.04); chaine(g, [-0.02, -R - 0.012, 0], [0.02, -R - 0.012, 0], 4, a); porte = f === 'bracelets' ? 'poignets' : f === 'chevilleres' ? 'chevilles' : 'cuisses'; L = R * 4; }
    if (f === 'corde') { const Lm = o.L || 6, n = Math.round(4 + Lm), m = M('corde', o.coul || 'beige'); for (let i = 0; i < n; i++) tor(g, 0.07 + 0.004 * (i % 3), 0.003, m, 0, (i - n / 2) * 0.0065, 0, Math.PI / 2 + 0.03 * (i % 2)); tor(g, 0.012, 0.003, m, 0.072, 0, 0, 0, Math.PI / 2); L = 0.16; r = 0.03; g.userData.metres = Lm; }
    if (f === 'ruban' || f === 'film') { const m = f === 'film' ? M('verre', 'blanc') : M('latex', o.coul || 'noir'); const c = cyl(g, 0.04, 0.04, f === 'film' ? 0.25 : 0.05, m, 0, 0, 0); cyl(g, 0.02, 0.02, f === 'film' ? 0.26 : 0.052, M('tissu', 'beige'), 0, 0, 0); L = f === 'film' ? 0.25 : 0.05; r = 0.04; }
    if (f === 'barre') { const Lb = o.L || 0.75; cyl(g, 0.009, 0.009, Lb, a, 0, 0, 0, 0, 0, Math.PI / 2); for (const s of [-1, 1]) { tor(g, 0.012, 0.003, a, s * (Lb / 2 + 0.012), 0, 0); bracelet(s * (Lb / 2 + 0.06), 0, 0.04, cu); } L = Lb; porte = 'chevilles'; }
    if (f === 'chaine') { const Lc = o.L || 1; for (let i = 0; i < Math.round(Lc / 0.014); i++) { const an = i * 0.21; tor(g, 0.007, 0.0016, a, (0.03 + i * 0.0006) * Math.cos(an), 0.003 * (i % 2), (0.03 + i * 0.0006) * Math.sin(an), i % 2 ? Math.PI / 2 : 0, an, 0); } L = 0.1; }
    if (f === 'cadenas') { box(g, 0.03, 0.026, 0.01, M('or'), 0, 0, 0); tor(g, 0.01, 0.0025, a, 0, 0.014, 0, 0, 0, 0, Math.PI); L = 0.05; r = 0.012; }
    if (f === 'mousqueton') { tor(g, 0.014, 0.0025, a, 0, 0.01, 0).scale.y = 1.7; cyl(g, 0.003, 0.003, 0.012, a, 0, -0.022, 0); tor(g, 0.008, 0.002, a, 0, -0.036, 0); L = 0.07; r = 0.008; }
    if (/^collier/.test(f)) { const R = 0.055, w = f === 'collier-posture' ? 0.075 : f === 'collier-discret' ? 0.008 : 0.03, m = f === 'collier-discret' ? M('acier') : cu, c = cyl(g, R, R, w, m, 0, 0, 0); c.geometry = new T.CylinderGeometry(R, R * (f === 'collier-posture' ? 1.12 : 1), w, 32, 1, true); c.material = m.clone(); c.material.side = T.DoubleSide;
      if (f !== 'collier-simple') tor(g, 0.011, 0.0022, a, 0, -w / 2 - 0.006, R, 0, 0, 0); if (f === 'collier-cadenas') { box(g, 0.018, 0.016, 0.007, M('or'), 0, -0.004, -R - 0.004); } if (f !== 'collier-discret') box(g, 0.02, w * 0.7, 0.004, a, 0, 0, -R); if (f === 'collier-pointes') for (let i = 0; i < 12; i++) cyl(g, 0, 0.004, 0.012, a, (R + 0.006) * Math.cos(i * 0.5236), 0, (R + 0.006) * Math.sin(i * 0.5236), 0, 0, 0).lookAt(0, 0, 0); L = 0.12; r = 0.03; porte = 'cou'; }
    if (f === 'laisse' || f === 'laisse-chaine') { const m = f === 'laisse' ? cu : a; tube(g, [[0, 0.0, 0], [0.02, -0.1, 0], [-0.02, -0.25, 0.02], [0.03, -0.4, 0], [0, -0.55, 0]], f === 'laisse' ? 0.005 : 0.003, m); tor(g, 0.035, 0.005, cu, 0, 0.035, 0); tor(g, 0.008, 0.002, a, 0, -0.56, 0); L = 0.6; r = 0.008; }
    if (f === 'harnais') { const R = 0.14; for (const y of [0.1, -0.06]) { const c = cyl(g, R, R, 0.02, cu, 0, y, 0); c.geometry = new T.CylinderGeometry(R, R, 0.02, 32, 1, true); c.material = cu.clone(); c.material.side = T.DoubleSide; } for (const s of [-1, 1]) { box(g, 0.02, 0.36, 0.004, cu, s * 0.07, 0.1, R * 0.92, 0.25, 0, -s * 0.2); box(g, 0.02, 0.3, 0.004, cu, s * 0.07, 0.12, -R * 0.92, -0.2, 0, s * 0.15); } tor(g, 0.02, 0.003, a, 0, 0.02, R); L = 0.4; r = 0.14; porte = 'torse'; }
    if (f === 'harnais-corde') { const m = M('corde', o.coul || 'rouge'), R = 0.14; for (const y of [0.12, 0.05, -0.05]) tor(g, R, 0.004, m, 0, y, 0, Math.PI / 2); for (const s of [-1, 1]) { tube(g, [[0, 0.2, R * 0.9], [s * 0.05, 0.12, R], [0, 0.05, R + 0.004], [s * 0.05, -0.05, R], [0, -0.12, R * 0.95]], 0.004, m); } L = 0.4; r = 0.14; porte = 'torse'; }
    if (f === 'armbinder') { lathe(g, [[0.03, -0.25], [0.05, -0.2], [0.075, 0.1], [0.09, 0.25]], cu, 0, 18, true).material.side = T.DoubleSide; for (let i = 0; i < 4; i++) box(g, 0.2, 0.015, 0.004, cu, 0, -0.1 + i * 0.09, 0.07 + i * 0.006); L = 0.5; r = 0.07; porte = 'bras-dos'; }
    if (f === 'moufles') { for (const s of [-1, 1]) { sph(g, 0.05, cu, s * 0.07, 0, 0, 1, 1.3, 0.8); const c = cyl(g, 0.035, 0.035, 0.03, cu, s * 0.07, -0.07, 0); tor(g, 0.008, 0.002, a, s * 0.07, 0.07, 0); } L = 0.15; porte = 'mains'; }
    if (f === 'joug' || f === 'carcan') { const w = 0.8, bo = f === 'joug' ? a : M('bois', 'brun'); box(g, w, f === 'joug' ? 0.03 : 0.16, 0.03, bo, 0, 0, 0); tor(g, 0.06, 0.012, bo, 0, 0, 0, Math.PI / 2); for (const s of [-1, 1]) tor(g, 0.035, 0.01, bo, s * 0.3, 0, 0, Math.PI / 2); L = w; r = 0.02; porte = 'cou-poignets'; }
    if (f === 'entraves') { for (const s of [-1, 1]) tor(g, 0.04, 0.006, a, s * 0.1, 0, 0, Math.PI / 2); chaine(g, [-0.06, 0, 0], [0.06, 0, 0], 9, a); L = 0.3; porte = 'chevilles'; }
    if (f === 'sangles-lit' || f === 'sangles-porte' || f === 'sangles-medicales') { const m = f === 'sangles-medicales' ? M('tissu', 'blanc') : M('tissu', 'noir'); box(g, f === 'sangles-porte' ? 0.04 : 1.4, 0.004, 0.04, m, 0, 0, 0, 0, 0, f === 'sangles-porte' ? 0 : 0); if (f === 'sangles-porte') box(g, 0.04, 0.6, 0.004, m, 0, 0.3, 0); const n = f === 'sangles-porte' ? 2 : 4; for (let i = 0; i < n; i++) { const x = f === 'sangles-porte' ? (i ? 0.06 : -0.06) : -0.6 + i * 0.4; bracelet(x, f === 'sangles-porte' ? 0.62 : 0.05, 0.035, f === 'sangles-medicales' ? M('tissu', 'blanc') : cu); } L = 0.3; r = 0.02; porte = 'lit'; }
    if (/^bandeau/.test(f)) { const R = 0.09, m = f === 'bandeau-cuir' ? cu : M('satin', o.coul || 'noir'); if (f === 'bandeau-masque') { sph(g, 0.05, m, -0.035, 0, R * 0.9, 1, 0.75, 0.25); sph(g, 0.05, m, 0.035, 0, R * 0.9, 1, 0.75, 0.25); tor(g, R, 0.002, M('latex', 'noir'), 0, 0, 0, Math.PI / 2); } else { const c = cyl(g, R, R, 0.045, m, 0, 0, 0); c.geometry = new T.CylinderGeometry(R, R, f === 'bandeau-cuir' ? 0.05 : 0.045, 32, 1, true); c.material = m.clone(); c.material.side = T.DoubleSide; if (f === 'bandeau-satin') { box(g, 0.03, 0.12, 0.002, m, 0.01, -0.07, -R, 0, 0, 0.2); box(g, 0.03, 0.1, 0.002, m, -0.012, -0.06, -R, 0, 0, -0.25); } } L = 0.2; r = 0.02; porte = 'yeux'; }
    if (f === 'bouchons') { for (const s of [-1, 1]) lathe(g, [[0.0005, 0.012], [0.005, 0.008], [0.006, -0.004], [0.004, -0.012], [0.0005, -0.013]], M('silicone', 'orange'), 0).position.x = s * 0.012; L = 0.03; r = 0.006; porte = 'oreilles'; }
    if (f === 'casque') { tor(g, 0.09, 0.008, M('abs', 'noir'), 0, 0, 0, 0, 0, 0, Math.PI); for (const s of [-1, 1]) cyl(g, 0.04, 0.04, 0.03, M('abs', 'noir'), s * 0.09, -0.01, 0, 0, 0, Math.PI / 2); L = 0.2; r = 0.02; porte = 'oreilles'; }
    if (f === 'chastete') { const R = 0.15; const c = cyl(g, R, R, 0.03, a, 0, 0.08, 0); c.geometry = new T.CylinderGeometry(R, R * 1.02, 0.03, 36, 1, true); c.material = a.clone(); c.material.side = T.DoubleSide; tube(g, [[0, 0.07, R], [0, 0.0, R * 0.8], [0, -0.07, 0.03], [0, -0.07, -0.05], [0, 0.0, -R * 0.85], [0, 0.07, -R]], 0.014, a).scale.x = 1.8; box(g, 0.03, 0.026, 0.01, M('or'), 0, 0.08, R + 0.006); L = 0.3; r = 0.15; porte = 'bassin'; }
    if (f === 'cage') { for (let i = 0; i < 5; i++) tor(g, 0.016 - i * 0.0012, 0.0015, a, 0, 0, i * 0.014, 0, 0, 0); for (let i = 0; i < 4; i++) cyl(g, 0.0015, 0.0015, 0.06, a, 0.014 * Math.cos(i * 1.57), 0.014 * Math.sin(i * 1.57), 0.03, Math.PI / 2); tor(g, 0.024, 0.003, a, 0, 0, -0.008); box(g, 0.012, 0.012, 0.006, M('or'), 0, 0.03, -0.006); L = 0.08; r = 0.02; }
    if (f === 'corset') { lathe(g, [[0.15, -0.14], [0.125, -0.02], [0.13, 0.05], [0.16, 0.14]], M('satin', o.coul || 'noir'), 0, 28, false).material.side = T.DoubleSide; for (let i = 0; i < 9; i++) box(g, 0.05, 0.002, 0.002, M('satin', 'rouge'), 0, -0.12 + i * 0.03, -0.135, 0, 0, i % 2 ? 0.4 : -0.4); L = 0.3; r = 0.15; porte = 'taille'; }
    if (f === 'cagoule') { sph(g, 0.1, M('latex', o.coul || 'noir'), 0, 0, 0, 1, 1.18, 1.08); for (const s of [-1, 1]) sph(g, 0.012, M('abs', 'blanc'), s * 0.032, 0.02, 0.098, 1.3, 0.8, 0.3); sph(g, 0.018, M('abs', 'blanc'), 0, -0.045, 0.098, 1.2, 0.6, 0.3); L = 0.25; r = 0.1; porte = 'tete'; }
    if (f === 'camisole' || f === 'sac') { const m = M('tissu', f === 'sac' ? 'noir' : 'blanc'); lathe(g, f === 'sac' ? [[0.0005, -0.9], [0.12, -0.85], [0.2, -0.2], [0.22, 0.3], [0.1, 0.42]] : [[0.17, -0.3], [0.16, 0], [0.2, 0.22], [0.08, 0.3]], m, 0, 24, false).material.side = T.DoubleSide; for (let i = 0; i < (f === 'sac' ? 6 : 3); i++) tor(g, f === 'sac' ? 0.19 : 0.175, 0.006, cu, 0, (f === 'sac' ? -0.6 : -0.2) + i * 0.17, 0, Math.PI / 2); L = 0.6; r = 0.2; porte = 'corps'; }
    if (f === 'jupe-entravee') { lathe(g, [[0.12, -0.5], [0.13, -0.3], [0.17, 0], [0.14, 0.12]], M('latex', o.coul || 'noir'), 0, 28, false).material.side = T.DoubleSide; L = 0.6; r = 0.15; porte = 'jambes'; }
    if (f === 'harnais-tete' || f === 'harnais-tete-baillon') { const R = 0.095; tor(g, R, 0.006, cu, 0, 0, 0, Math.PI / 2); tor(g, R, 0.006, cu, 0, 0, 0, 0, Math.PI / 2); tor(g, R, 0.006, cu, 0, -0.03, 0, Math.PI / 2 + 0.5); if (f === 'harnais-tete-baillon') sph(g, 0.022, M('silicone', 'rouge'), 0, -0.045, R * 0.95); L = 0.25; r = 0.02; porte = 'tete'; }
    if (f === 'crochet-nez') { tube(g, [[0, 0, 0], [0, 0.02, 0.004], [0.004, 0.03, 0.012], [0.004, 0.022, 0.018]], 0.0015, a); tube(g, [[0, 0, 0], [0, 0.02, 0.004], [-0.004, 0.03, 0.012], [-0.004, 0.022, 0.018]], 0.0015, a); tube(g, [[0, 0, 0], [0, -0.1, -0.02], [0, -0.22, -0.06]], 0.003, cu); L = 0.25; r = 0.005; porte = 'tete'; }
    if (f === 'harnais-poney') { const R = 0.095; tor(g, R, 0.006, cu, 0, 0, 0, Math.PI / 2); tor(g, R, 0.006, cu, 0, 0, 0, 0, Math.PI / 2); cyl(g, 0.006, 0.006, 0.16, a, 0, -0.045, R * 0.9, 0, 0, Math.PI / 2); for (const s of [-1, 1]) { tor(g, 0.018, 0.003, a, s * 0.085, -0.045, R * 0.9, 0, Math.PI / 2); tube(g, [[s * 0.09, -0.045, R * 0.9], [s * 0.14, -0.1, 0], [s * 0.1, -0.3, -0.2]], 0.004, cu); } cyl(g, 0.012, 0.02, 0.16, M('fourrure', 'rouge'), 0, R + 0.08, 0); L = 0.3; r = 0.02; porte = 'tete'; }
    if (/^baillon/.test(f)) { const R = 0.085, s2 = cyl(g, R, R, 0.022, cu, 0, 0, -0.01); s2.geometry = new T.CylinderGeometry(R, R, 0.022, 28, 1, true); s2.material = cu.clone(); s2.material.side = T.DoubleSide; box(g, 0.02, 0.018, 0.004, a, 0, 0, -R - 0.01);
      if (f === 'baillon-boule') sph(g, 0.022, M('silicone', o.coul || 'rouge'), 0, 0, R - 0.012); if (f === 'baillon-anneau') tor(g, 0.02, 0.005, a, 0, 0, R - 0.012); if (f === 'baillon-mors') cyl(g, 0.011, 0.011, 0.12, M('silicone', o.coul || 'noir'), 0, 0, R - 0.012, 0, 0, Math.PI / 2);
      if (f === 'baillon-gonflable') { sph(g, 0.02, M('latex', 'noir'), 0, 0, R - 0.03, 1.2, 0.9, 1.3); tube(g, [[0, 0, R - 0.01], [0, -0.04, R + 0.03], [0.02, -0.12, R + 0.04]], 0.003, M('latex', 'noir')); sph(g, 0.022, M('latex', 'noir'), 0.02, -0.15, R + 0.04, 1, 1.5, 1); }
      if (f === 'baillon-museliere') { sph(g, 0.05, cu, 0, -0.005, R - 0.01, 1.1, 0.85, 0.5); for (let i = 0; i < 3; i++) cyl(g, 0.002, 0.002, 0.004, a, -0.012 + i * 0.012, -0.005, R + 0.016, Math.PI / 2); } if (f === 'baillon-ruban') { box(g, 0.1, 0.03, 0.004, M('latex', 'rouge'), 0, 0, R - 0.002); }
      L = 0.2; r = 0.02; porte = 'bouche'; }
    return fin(g, { L, r: Math.min(r, 0.03), h: 0.03, fam: 'lien', porte }); };
  /* ── médical */
  ACC.fam.medical = function (o) { const g = new T.Group(), f = o.forme, a = M('acier'); let L = 0.15, r = 0.01;
    if (f === 'speculum') { for (const s of [-1, 1]) { const b = box(g, 0.022, 0.11, 0.003, a, 0, 0.075, s * 0.006, s * 0.08); } box(g, 0.016, 0.07, 0.004, a, 0, -0.015, 0.012, -0.5); box(g, 0.016, 0.07, 0.004, a, 0, -0.015, -0.006, -0.2); cyl(g, 0.002, 0.002, 0.03, a, 0.012, 0.01, 0.01, Math.PI / 2); cyl(g, 0.005, 0.005, 0.004, a, 0.012, 0.01, 0.026, Math.PI / 2); L = 0.18; }
    if (f === 'sondes') { for (let i = 0; i < 6; i++) { const d = 0.0015 + i * 0.0005; const c = cyl(g, d, d, 0.2, a, -0.03 + i * 0.012, 0, 0); sph(g, d * 1.4, a, -0.03 + i * 0.012, 0.1, 0); box(g, d * 5, 0.012, d * 1.2, a, -0.03 + i * 0.012, -0.03, 0); } box(g, 0.09, 0.22, 0.004, M('tissu', 'noir'), 0, 0, -0.006); L = 0.22; r = 0.004; }
    if (f === 'crochet') { tube(g, [[0, 0.12, 0], [0, 0, 0], [0.01, -0.05, 0], [0.04, -0.07, 0], [0.065, -0.05, 0], [0.07, -0.015, 0]], 0.006, a); sph(g, 0.012, a, 0.07, -0.01, 0); tor(g, 0.014, 0.004, a, 0, 0.134, 0); L = 0.22; r = 0.006; }
    if (f === 'bouchon-sonde') { cyl(g, 0.002, 0.003, 0.05, a, 0, 0.025, 0); sph(g, 0.004, a, 0, 0.05, 0); tor(g, 0.008, 0.002, a, 0, -0.008, 0); L = 0.07; r = 0.004; }
    if (f === 'etireur') { cyl(g, 0.022, 0.022, 0.03, a, 0, 0, 0).geometry = new T.CylinderGeometry(0.022, 0.022, 0.03, 24, 1, true); tor(g, 0.022, 0.003, a, 0, 0.015, 0, Math.PI / 2); tor(g, 0.022, 0.003, a, 0, -0.015, 0, Math.PI / 2); L = 0.05; r = 0.02; }
    if (f === 'humbler') { const bo = M('bois', 'brun'); for (const s of [-1, 1]) { const b = box(g, 0.34, 0.03, 0.014, bo, 0, s * 0.016, 0); } tor(g, 0.016, 0.004, bo, 0, 0, 0); for (const s of [-1, 1]) cyl(g, 0.004, 0.004, 0.012, a, s * 0.15, 0, 0.01, Math.PI / 2); L = 0.34; r = 0.012; }
    if (f === 'parachute') { lathe(g, [[0.02, 0.02], [0.05, 0], [0.055, -0.008]], M('cuir'), 0, 24, true).material.side = T.DoubleSide; for (let i = 0; i < 3; i++) chaine(g, [0.05 * Math.cos(i * 2.09), -0.01, 0.05 * Math.sin(i * 2.09)], [0, -0.1, 0], 7, a); tor(g, 0.01, 0.002, a, 0, -0.11, 0); L = 0.14; r = 0.02; }
    if (f === 'lavement') { sph(g, 0.07, M('latex', 'rouge'), 0, 0.1, 0, 1, 1.3, 0.45); tube(g, [[0, 0.01, 0], [0.02, -0.1, 0], [-0.02, -0.25, 0.02], [0.02, -0.4, 0]], 0.004, M('latex', 'blanc')); cyl(g, 0.004, 0.006, 0.08, M('abs', 'blanc'), 0.02, -0.44, 0); tor(g, 0.012, 0.003, a, 0, 0.2, 0); L = 0.6; r = 0.02; }
    if (f === 'presse-seins') { const bo = M('bois', 'brun'); for (const s of [-1, 1]) box(g, 0.36, 0.035, 0.014, bo, 0, s * 0.05, 0); for (const s of [-1, 1]) { cyl(g, 0.003, 0.003, 0.16, a, s * 0.16, 0, 0); cyl(g, 0.01, 0.01, 0.008, a, s * 0.16, 0.08, 0); } L = 0.36; r = 0.012; }
    return fin(g, { L, r, h: Math.min(0.06, L / 2), fam: 'medical' }); };
  /* ── mobilier et décor (posés dans son monde, pas tenus) */
  ACC.fam.meuble = function (o) { const g = new T.Group(), f = o.forme, bo = M('bois', 'brun'), cu = M('cuir', o.coul || 'bordeaux'), a = M('acier'), no = M('abs', 'noir'); let L = 1, vibM = 0;
    const pieds = (w, d, h) => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.05, h, 0.05, bo, sx * (w / 2 - 0.03), h / 2, sz * (d / 2 - 0.03)); }, an = (x, y, z) => tor(g, 0.03, 0.006, a, x, y, z);
    if (f === 'croix') { for (const s of [-1, 1]) box(g, 0.14, 2.3, 0.05, bo, 0, 1.0, 0, 0, 0, s * 0.42); for (const sx of [-1, 1]) for (const y of [0.15, 1.85]) an(sx * (y > 1 ? 0.4 : 0.42), y, 0.04); L = 2; }
    if (f === 'banc') { box(g, 0.4, 0.08, 0.9, cu, 0, 0.75, 0); pieds(0.4, 0.9, 0.72); for (const s of [-1, 1]) box(g, 0.14, 0.05, 0.5, cu, s * 0.32, 0.45, 0.1); an(0, 0.6, 0.47); an(0, 0.6, -0.47); }
    if (f === 'cheval-arcons') { const c = cyl(g, 0.2, 0.2, 1.1, cu, 0, 0.95, 0, Math.PI / 2); pieds(0.5, 1.0, 0.8); }
    if (f === 'lit-anneaux') { box(g, 1.6, 0.25, 2.0, M('tissu', 'blanc'), 0, 0.45, 0); box(g, 1.7, 0.3, 2.1, bo, 0, 0.18, 0); for (const sz of [-1, 1]) { for (let i = 0; i < 9; i++) cyl(g, 0.012, 0.012, sz < 0 ? 0.9 : 0.5, a, -0.8 + i * 0.2, 0.33 + (sz < 0 ? 0.45 : 0.25), sz * 1.03); cyl(g, 0.02, 0.02, 1.7, a, 0, sz < 0 ? 1.23 : 0.83, sz * 1.03, 0, 0, Math.PI / 2); } for (const sx of [-1, 1]) for (const sz of [-1, 1]) an(sx * 0.82, 0.5, sz * 0.9); L = 2; }
    if (f === 'chaise' || f === 'fauteuil-examen') { box(g, 0.5, 0.06, 0.5, cu, 0, 0.5, 0); box(g, 0.5, 0.7, 0.06, cu, 0, 0.85, -0.25, f === 'chaise' ? 0 : -0.35); pieds(0.5, 0.5, 0.47); for (const s of [-1, 1]) { box(g, 0.06, 0.04, 0.45, bo, s * 0.28, 0.72, 0); an(s * 0.28, 0.76, 0.2); if (f === 'fauteuil-examen') { box(g, 0.1, 0.04, 0.5, cu, s * 0.3, 0.6, 0.5, -0.35, s * 0.35); cyl(g, 0.015, 0.015, 0.5, a, s * 0.25, 0.4, 0.4, -0.5); } } }
    if (f === 'cadre') { for (const s of [-1, 1]) box(g, 0.08, 2.2, 0.08, a, s * 0.9, 1.1, 0); box(g, 1.88, 0.08, 0.08, a, 0, 2.16, 0); box(g, 1.88, 0.08, 0.5, a, 0, 0.04, 0); for (const sx of [-1, 1]) for (const y of [0.2, 2.0]) an(sx * 0.82, y, 0); an(0, 2.08, 0); L = 2.2; }
    if (f === 'tabouret' || f === 'tabouret-perce') { const c = cyl(g, 0.18, 0.18, 0.06, cu, 0, 0.5, 0); if (f === 'tabouret-perce') { c.geometry = new T.TorusGeometry(0.14, 0.05, 10, 28); c.rotation.x = Math.PI / 2; c.scale.set(1, 1, 0.6); } for (let i = 0; i < 4; i++) cyl(g, 0.015, 0.02, 0.48, bo, 0.14 * Math.cos(i * 1.57 + 0.78), 0.24, 0.14 * Math.sin(i * 1.57 + 0.78)); L = 0.55; }
    if (f === 'table' || f === 'table-examen') { box(g, 0.7, 0.08, 1.9, cu, 0, 0.8, 0); pieds(0.7, 1.9, 0.76); for (const sx of [-1, 1]) for (const sz of [-1, 0, 1]) an(sx * 0.37, 0.78, sz * 0.8); if (f === 'table-examen') for (const s of [-1, 1]) { cyl(g, 0.012, 0.012, 0.4, a, s * 0.3, 1.0, 0.9, -0.6); box(g, 0.1, 0.03, 0.2, cu, s * 0.3, 1.18, 1.03); } L = 1.9; }
    if (f === 'roue') { const c = cyl(g, 0.95, 0.95, 0.06, bo, 0, 1.15, 0, Math.PI / 2); c.geometry = new T.CylinderGeometry(0.95, 0.95, 0.06, 40); box(g, 0.1, 1.2, 0.3, a, 0, 0.6, -0.2); for (let i = 0; i < 4; i++) an(0.75 * Math.cos(i * 1.57 + 0.78), 1.15 + 0.75 * Math.sin(i * 1.57 + 0.78), 0.05); L = 2.1; }
    if (f === 'pilori') { box(g, 1.1, 0.4, 0.06, bo, 0, 1.25, 0); for (const s of [-1, 1]) box(g, 0.09, 1.5, 0.09, bo, s * 0.6, 0.75, 0); box(g, 1.3, 0.06, 0.5, bo, 0, 0.03, 0); const t = cyl(g, 0.09, 0.09, 0.07, no, 0, 1.25, 0, Math.PI / 2); for (const s of [-1, 1]) cyl(g, 0.045, 0.045, 0.07, no, s * 0.33, 1.25, 0, Math.PI / 2); L = 1.5; }
    if (f === 'balancoire' || f === 'sling') { for (const sx of [-1, 1]) for (const sz of [-1, 1]) chaine(g, [sx * 0.35, 2.2, sz * 0.25], [sx * 0.3, 0.9, sz * 0.25], 40, a); if (f === 'sling') box(g, 0.75, 0.01, 1.0, cu, 0, 0.88, 0); else { box(g, 0.6, 0.02, 0.18, M('tissu', 'noir'), 0, 0.88, -0.15); box(g, 0.6, 0.02, 0.14, M('tissu', 'noir'), 0, 1.15, 0.2); for (const s of [-1, 1]) tor(g, 0.07, 0.012, M('tissu', 'noir'), s * 0.3, 0.6, 0.25, Math.PI / 2); } box(g, 0.9, 0.05, 0.7, a, 0, 2.22, 0); L = 2.2; }
    if (f === 'coussin' || f === 'rampe') { const sh = new T.Shape(); sh.moveTo(0, 0); sh.lineTo(f === 'rampe' ? 0.85 : 0.5, 0); sh.lineTo(0, f === 'rampe' ? 0.32 : 0.28); sh.lineTo(0, 0); const ge = new T.ExtrudeGeometry(sh, { depth: 0.6, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }); put(g, ge, M('tissu', o.coul || 'bordeaux'), -0.25, 0.02, -0.3); L = 0.6; }
    if (f === 'anneaux-mur') { box(g, 1.6, 2.0, 0.04, M('tissu', 'gris'), 0, 1.1, -0.03); for (const sx of [-1, 0, 1]) for (const y of [0.3, 1.1, 1.9]) { cyl(g, 0.035, 0.035, 0.01, a, sx * 0.6, y, 0, Math.PI / 2); an(sx * 0.6, y - 0.03, 0.012); } L = 2; }
    if (f === 'palan') { box(g, 0.2, 0.06, 0.2, a, 0, 2.4, 0); cyl(g, 0.05, 0.05, 0.08, a, 0, 2.3, 0, 0, 0, Math.PI / 2); chaine(g, [0, 2.26, 0], [0, 1.5, 0], 30, a); tube(g, [[0, 1.5, 0], [0, 1.44, 0], [0.03, 1.4, 0], [0.05, 1.44, 0]], 0.006, a); cyl(g, 0.012, 0.012, 0.7, a, 0, 1.38, 0, 0, 0, Math.PI / 2); L = 1; }
    if (f === 'barre-verticale') { cyl(g, 0.0225, 0.0225, 2.6, a, 0, 1.3, 0); cyl(g, 0.3, 0.3, 0.03, a, 0, 0.015, 0); L = 2.6; }
    if (f === 'miroir') { box(g, 0.75, 1.8, 0.03, bo, 0, 0.95, 0, -0.12); const mi = box(g, 0.66, 1.7, 0.004, new T.MeshStandardMaterial({ color: 0xdfe8ee, metalness: 1, roughness: 0.03 }), 0, 0.95, 0.018, -0.12); L = 1.8; }
    if (f === 'cheval-bois') { const sh = new T.Shape(); sh.moveTo(-0.16, 0); sh.lineTo(0.16, 0); sh.lineTo(0, 0.3); sh.lineTo(-0.16, 0); put(g, new T.ExtrudeGeometry(sh, { depth: 1.1, bevelEnabled: false }), bo, 0, 0.85, -0.55); pieds(0.5, 1.1, 0.86); L = 1.2; }
    if (f === 'cage-sol' || f === 'caisse') { const w = 0.8, h = f === 'caisse' ? 0.7 : 0.95, d = 1.2; if (f === 'caisse') { for (const s of [-1, 1]) { box(g, 0.02, h, d, bo, s * w / 2, h / 2, 0); box(g, w, h, 0.02, bo, 0, h / 2, s * d / 2); } box(g, w, 0.02, d, bo, 0, h, 0); for (let i = 0; i < 3; i++) cyl(g, 0.03, 0.03, 0.03, no, -0.2 + i * 0.2, h * 0.7, d / 2 + 0.005, Math.PI / 2); } else { for (let i = 0; i <= 8; i++) for (const s of [-1, 1]) { cyl(g, 0.008, 0.008, h, a, -w / 2 + i * w / 8, h / 2, s * d / 2); } for (let i = 0; i <= 12; i++) for (const s of [-1, 1]) cyl(g, 0.008, 0.008, h, a, s * w / 2, h / 2, -d / 2 + i * d / 12); for (const y of [0, h]) { box(g, w, 0.02, d, y ? a : no, 0, y, 0); } } L = 1.2; }
    if (f === 'table-inversion') { box(g, 0.5, 1.5, 0.05, cu, 0, 1.0, 0, -0.5); for (const s of [-1, 1]) { cyl(g, 0.02, 0.02, 1.5, a, s * 0.4, 0.7, 0.3, 0.3); cyl(g, 0.02, 0.02, 1.5, a, s * 0.4, 0.7, -0.3, -0.3); } cyl(g, 0.02, 0.02, 0.8, a, 0, 1.25, 0, 0, 0, Math.PI / 2); L = 1.6; }
    if (f === 'chevalet') { for (const s of [-1, 1]) { cyl(g, 0.02, 0.02, 1.1, bo, 0.25, 0.5, s * 0.4, 0, 0, 0.25); cyl(g, 0.02, 0.02, 1.1, bo, -0.25, 0.5, s * 0.4, 0, 0, -0.25); } box(g, 0.2, 0.06, 1.0, cu, 0, 1.0, 0); L = 1; }
    if (f === 'croix-assise') { box(g, 0.14, 1.6, 0.05, bo, 0, 0.95, -0.1, -0.15); box(g, 1.2, 0.14, 0.05, bo, 0, 1.3, -0.05, -0.15); box(g, 0.4, 0.05, 0.35, cu, 0, 0.5, 0.1); pieds(0.4, 0.35, 0.48); for (const s of [-1, 1]) an(s * 0.55, 1.3, 0); L = 1.7; }
    if (f === 'boite') { box(g, 0.45, 0.4, 0.5, no, 0, 0.2, 0); cyl(g, 0.09, 0.09, 0.03, M('cuir'), 0, 0.41, 0); box(g, 0.47, 0.03, 0.52, cu, 0, 0.415, 0).scale.set(1, 1, 1); L = 0.5; }
    if (f === 'selle') { const c = sph(g, 0.2, no, 0, 0.12, 0, 0.8, 0.6, 1.15); lathe(g, [[0.0005, 0.06], [0.014, 0.05], [0.016, 0.0]], M('silicone', 'chair'), 0.235, 14); tube(g, [[0.15, 0.05, 0], [0.3, 0.02, 0.1], [0.45, 0.02, 0.05]], 0.006, no); box(g, 0.09, 0.03, 0.14, M('abs', 'gris'), 0.5, 0.02, 0.05); L = 0.4; vibM = 60; }
    if (f === 'machine') { box(g, 0.25, 0.2, 0.4, no, 0, 0.25, 0); for (const s of [-1, 1]) { cyl(g, 0.012, 0.012, 0.6, a, s * 0.12, 0.15, 0, 0.5); } cyl(g, 0.01, 0.01, 0.5, a, 0, 0.3, 0.42, Math.PI / 2); cyl(g, 0.08, 0.08, 0.03, a, 0.14, 0.25, 0, 0, 0, Math.PI / 2); const t2 = ACC.fam.tige({ L: 0.16, D: 0.035, forme: 'droit', base: 'aucune', coul: 'rose' }); t2.rotation.x = Math.PI / 2; t2.position.set(0, 0.3, 0.72); g.add(t2); L = 0.9; }
    return fin(g, { L, r: 0.03, h: 0.05, fam: 'meuble', main: false, vib: vibM }); };
  /* ── petits accessoires */
  ACC.fam.accessoire = function (o) { const g = new T.Group(), f = o.forme; let L = 0.1, r = 0.02, main = true;
    if (f === 'lubrifiant') { lathe(g, [[0, -0.07], [0.024, -0.068], [0.024, 0.03], [0.012, 0.045], [0.012, 0.055]], M('verre', 'blanc')); cyl(g, 0.012, 0.012, 0.02, M('abs', 'blanc'), 0, 0.065, 0); box(g, 0.006, 0.006, 0.03, M('abs', 'blanc'), 0, 0.078, 0.012); L = 0.16; r = 0.024; }
    if (f === 'lubrifiant-tube') { lathe(g, [[0.016, -0.06], [0.018, 0.03], [0.008, 0.05], [0.008, 0.06]], M('abs', o.coul || 'bleu')).scale.z = 0.55; cyl(g, 0.01, 0.01, 0.014, M('abs', 'blanc'), 0, 0.066, 0); L = 0.13; r = 0.016; }
    if (f === 'preservatifs') { box(g, 0.055, 0.075, 0.035, M('abs', o.coul || 'rouge'), 0, 0, 0); box(g, 0.04, 0.02, 0.001, M('abs', 'blanc'), 0, 0.01, 0.018); L = 0.075; r = 0.02; }
    if (f === 'preservatif-sachet') { box(g, 0.055, 0.055, 0.003, M('or'), 0, 0, 0); tor(g, 0.018, 0.0015, M('or'), 0, 0, 0.002); L = 0.055; r = 0.004; }
    if (f === 'nettoyant') { lathe(g, [[0, -0.07], [0.022, -0.068], [0.022, 0.03], [0.01, 0.045]], M('verre', 'turquoise')); box(g, 0.02, 0.03, 0.03, M('abs', 'blanc'), 0, 0.06, 0.004); box(g, 0.008, 0.008, 0.02, M('abs', 'blanc'), 0, 0.068, 0.025); L = 0.15; r = 0.022; }
    if (f === 'trousse') { const b = sph(g, 0.1, M('satin', o.coul || 'bordeaux'), 0, 0, 0, 1.3, 0.55, 0.6); box(g, 0.22, 0.004, 0.004, M('or'), 0, 0.05, 0); L = 0.26; r = 0.04; }
    if (f === 'chargeur') { box(g, 0.035, 0.04, 0.02, M('abs', 'blanc'), 0, 0, 0); tube(g, [[0, -0.02, 0], [0.02, -0.08, 0], [-0.03, -0.14, 0.02], [0.02, -0.2, 0]], 0.0018, M('abs', 'blanc')); cyl(g, 0.006, 0.006, 0.006, M('acier'), 0.02, -0.205, 0); L = 0.24; r = 0.012; }
    if (f === 'piles') { for (let i = 0; i < 4; i++) { cyl(g, 0.007, 0.007, 0.05, M('abs', i % 2 ? 'noir' : 'or'), -0.022 + i * 0.015, 0, 0); cyl(g, 0.0025, 0.0025, 0.003, M('acier'), -0.022 + i * 0.015, 0.0265, 0); } L = 0.05; r = 0.01; }
    if (f === 'coffret') { box(g, 0.4, 0.14, 0.28, M('bois', 'brun'), 0, 0, 0); box(g, 0.41, 0.03, 0.29, M('bois', 'brun'), 0, 0.085, 0); box(g, 0.03, 0.03, 0.006, M('or'), 0, 0.05, 0.142); L = 0.4; r = 0.05; main = false; }
    if (f === 'tiroir') { box(g, 0.6, 0.5, 0.45, M('bois', 'brun'), 0, 0.25, 0); for (let i = 0; i < 2; i++) { box(g, 0.56, 0.2, 0.02, M('bois', 'beige'), 0, 0.14 + i * 0.23, 0.226 + (i ? 0.12 : 0)); sph(g, 0.012, M('or'), 0, 0.14 + i * 0.23, 0.245 + (i ? 0.12 : 0)); } box(g, 0.54, 0.02, 0.4, M('satin', 'bordeaux'), 0, 0.3, 0.1); L = 0.6; main = false; }
    if (f === 'serviette') { box(g, 0.3, 0.05, 0.2, M('tissu', o.coul || 'blanc'), 0, 0, 0); box(g, 0.3, 0.05, 0.2, M('tissu', o.coul || 'blanc'), 0.005, 0.05, 0.004); L = 0.3; r = 0.04; main = false; }
    if (f === 'bougie-ambiance') { cyl(g, 0.035, 0.035, 0.07, M('cire', o.coul || 'blanc'), 0, 0, 0); cyl(g, 0.0008, 0.0008, 0.012, M('abs', 'noir'), 0, 0.04, 0); sph(g, 0.005, new T.MeshStandardMaterial({ color: 0xffb040, emissive: 0xff8a10, emissiveIntensity: 1.5 }), 0, 0.052, 0, 0.7, 1.7, 0.7); L = 0.08; r = 0.035; }
    if (f === 'des') { for (const s of [-1, 1]) { const d = box(g, 0.02, 0.02, 0.02, M('abs', s > 0 ? 'rouge' : 'blanc'), s * 0.016, 0, 0, 0.3 * s, 0.5, 0); for (let i = 0; i < 3; i++) sph(g, 0.002, M('abs', s > 0 ? 'blanc' : 'noir'), s * 0.016 - 0.005 + i * 0.005, 0.0105, -0.004 + i * 0.004); } L = 0.05; r = 0.012; }
    if (f === 'cartes') { for (let i = 0; i < 12; i++) box(g, 0.063, 0.0006, 0.088, M('abs', i === 11 ? 'bordeaux' : 'blanc'), 0.0006 * i, i * 0.0007, 0, 0, 0.02 * i, 0); L = 0.09; r = 0.006; }
    if (f === 'roue-gages') { const c = cyl(g, 0.12, 0.12, 0.01, M('abs', 'blanc'), 0, 0.18, 0, Math.PI / 2); for (let i = 0; i < 8; i++) { const s = put(g, new T.CircleGeometry(0.118, 6, i * Math.PI / 4, Math.PI / 4), M('plume', ['rouge', 'violet', 'rose', 'bordeaux', 'orange', 'turquoise', 'jaune', 'bleu'][i]), 0, 0.18, 0.0056); } cyl(g, 0.012, 0.012, 0.02, M('or'), 0, 0.18, 0.01, Math.PI / 2); box(g, 0.02, 0.1, 0.02, M('bois', 'brun'), 0, 0.05, -0.02); box(g, 0.12, 0.012, 0.08, M('bois', 'brun'), 0, 0.006, -0.02); cyl(g, 0, 0.008, 0.03, M('or'), 0, 0.315, 0.01, 0, 0, Math.PI); L = 0.3; r = 0.01; main = false; }
    if (f === 'minuteur') { cyl(g, 0.035, 0.035, 0.02, M('abs', 'blanc'), 0, 0, 0, Math.PI / 2); cyl(g, 0.03, 0.03, 0.021, M('abs', 'noir'), 0, 0, 0, Math.PI / 2); box(g, 0.002, 0.024, 0.002, M('abs', 'rouge'), 0, 0.012, 0.011); cyl(g, 0.005, 0.005, 0.008, M('acier'), 0, 0.04, 0); L = 0.07; r = 0.012; }
    if (f === 'sablier') { lathe(g, [[0.02, -0.04], [0.018, -0.03], [0.003, 0], [0.018, 0.03], [0.02, 0.04]], M('verre', 'blanc')); for (const s of [-1, 1]) cyl(g, 0.025, 0.025, 0.006, M('bois', 'brun'), 0, s * 0.043, 0); lathe(g, [[0.0005, -0.038], [0.016, -0.036], [0.01, -0.018], [0.0005, -0.012]], M('cire', 'beige')); L = 0.09; r = 0.02; }
    return fin(g, { L, r, h: Math.min(0.06, L / 2), fam: 'accessoire', main }); };
})();

/* ══ ACCESSOIRES ET JOUETS, suite : le catalogue nommé, la demande en français, la tenue en main, la pose au sol, la vibration ══
   Catalogue : une ligne par objet [clé, nom, famille, réglages, mots qui le désignent]. Les tailles (S à 3XL, « petit », « 18 cm »), la matière (« en verre »),
   la couleur (« rouge ») et les options (« avec chaîne », « à clochettes ») se lisent dans la phrase et fabriquent la variante demandée : toutes les tailles et formes existent.
   Elle possède TOUT le catalogue. Rien n'est retiré du système d'objets existant : ces objets s'y ajoutent (PROPS, PROP_SDF, PROP_R, PROPS_H, GLIB). */
(function () {
  const D = (k, nom, fam, o, mots) => { ACC.def[k] = { k, nom, fam, o: o || {}, re: new RegExp(mots, 'i'), n: mots.length }; };
  const tg = (k, nom, forme, mots, x) => D(k, nom, 'tige', Object.assign({ forme }, x || {}), mots);
  // F1 vibrants
  D('masseur', 'masseur', 'wand', {}, 'masseur|wand|baguette magique'); D('masseur-mini', 'mini-masseur', 'wand', { L: 0.2, Dt: 0.04 }, 'mini[- ]masseur|petit masseur'); D('masseur-grand', 'grand masseur', 'wand', { L: 0.33, Dt: 0.061 }, 'grand masseur');
  tg('vibro', 'vibromasseur', 'droit', 'vibromasseur|vibro\\b', { vib: 1, base: 'aucune', L: 0.16, D: 0.032 }); tg('vibro-g', 'vibromasseur point G', 'courbe', 'vibro(masseur)? (point )?g\\b|point g', { vib: 1, base: 'aucune', L: 0.17, D: 0.032 }); tg('vibro-p', 'vibromasseur point P', 'pointP', 'vibro(masseur)? (point )?p\\b|point p\\b', { vib: 1, base: 'evasee', L: 0.13, D: 0.03 });
  tg('vibro-double', 'vibromasseur double tête', 'double', 'vibro(masseur)? double|double t[êe]te', { vib: 1, base: 'aucune', L: 0.22, D: 0.03 }); D('rabbit', 'rabbit', 'rabbit', {}, 'rabbit|lapin vibrant');
  for (const [k, nom, f, mots] of [['obus', 'obus vibrant', 'obus', 'obus|bullet'], ['oeuf', 'œuf vibrant télécommandé', 'oeuf', '(oe|œ)uf vibrant|(oe|œ)uf t[ée]l[ée]command'], ['vibro-doigt', 'vibro de doigt', 'doigt', 'vibro de doigt|doigt vibrant'], ['vibro-langue', 'vibro langue', 'langue', 'vibro langue|langue vibrante'], ['galet', 'galet vibrant', 'galet', 'galet'],
    ['stylo', 'stylo vibrant', 'stylo', 'stylo vibrant|vibro stylo|pointe fine'], ['vibro-culotte', 'vibro de culotte', 'culotte', 'vibro de culotte|culotte vibrante'], ['air-pulse', 'stimulateur à air pulsé', 'air', 'air puls[ée]|stimulateur [àa] air|aspirant'], ['telecommande', 'télécommande', 'telecommande', 't[ée]l[ée]commande']]) D(k, nom, 'petit', { forme: f }, mots);
  D('pinces-vibrantes', 'pinces vibrantes', 'pince', { type: 'croco', vibrante: 1, chaine: 1 }, 'pinces? vibrantes?'); D('anneau-vibrant', 'anneau vibrant', 'divers', { forme: 'anneau-vibrant' }, 'anneau vibrant');
  D('plug-vibrant', 'plug vibrant', 'plug', { forme: 'goutte', base: 'T', vib: 1 }, 'plug vibrant'); D('perles-vibrantes', 'perles vibrantes', 'perles', { vib: 1 }, 'perles vibrantes'); D('boules-vibrantes', 'boules vibrantes', 'boules', { n: 2, vib: 1 }, 'boules vibrantes');
  D('selle', 'selle vibrante', 'meuble', { forme: 'selle' }, 'selle vibrante|sybian'); D('machine', 'machine', 'meuble', { forme: 'machine' }, 'machine ([àa] plaisir|de sexe)|fucking machine');
  // F2 non vibrants : toutes les formes de tige
  tg('gode', 'gode', 'droit', 'gode(michet)?\\b|dildo'); tg('gode-courbe', 'gode courbé', 'courbe', 'gode courb[ée]'); tg('gode-effile', 'gode effilé', 'effile', 'gode effil[ée]'); tg('gode-annele', 'gode annelé', 'annele', 'gode annel[ée]|gode stri[ée]'); tg('gode-bulbes', 'gode à bulbes', 'bulbes', 'gode [àa] bulbes|gode perl[ée]');
  tg('gode-spirale', 'gode spiralé', 'spirale', 'gode spiral[ée]|en spirale'); tg('gode-double', 'gode double', 'double', 'gode double|double gode', { L: 0.3, base: 'aucune' }); tg('gode-ventouse', 'gode à ventouse', 'droit', 'gode [àa] ventouse', { base: 'ventouse' }); tg('gode-poignee', 'gode à poignée', 'droit', 'gode [àa] poign[ée]e', { base: 'poignee' });
  tg('gode-tete-oie', 'gode à tête bulbeuse', 'tete-oie', 't[êe]te d.oie|t[êe]te bulbeuse'); tg('gode-vis', 'gode en vis', 'vis', 'gode en vis|en forme de vis'); tg('gode-dragon', 'jouet dragon (écailles)', 'ecailles', 'dragon|[ée]cailles', { coul: 'vert', L: 0.2, D: 0.045 }); tg('tentacule', 'tentacule', 'tentacule', 'tentacule', { coul: 'violet', L: 0.24, D: 0.05, base: 'evasee' });
  tg('corne', 'corne de licorne', 'corne', 'licorne|corne', { coul: 'blanc', L: 0.2, D: 0.04 }); tg('vague', 'jouet vague (sculpture)', 'vague', 'en forme de vague|sculpture', { mat: 'verre' }); tg('torsade', 'jouet torsadé (sculpture)', 'torsade', 'torsad[ée]', { mat: 'verre', coul: 'rose' }); tg('goutte', 'jouet goutte (sculpture)', 'goutte', 'en forme de goutte', { mat: 'acier', L: 0.12, D: 0.045, base: 'anneau' });
  for (const [k, nom, L, Dm] of [['banane', 'banane', 0.19, 0.036], ['concombre', 'concombre', 0.22, 0.04], ['aubergine', 'aubergine', 0.2, 0.06], ['carotte', 'carotte', 0.2, 0.035], ['mais', 'épi de maïs', 0.2, 0.045], ['courgette', 'courgette', 0.2, 0.038], ['piment', 'piment', 0.16, 0.03], ['glace', 'bâtonnet glacé', 0.15, 0.044]]) tg(k, 'jouet ' + nom, k, k === 'mais' ? 'ma[iï]s' : k === 'glace' ? 'b[âa]tonnet glac[ée]|esquimau' : k, { L, D: Dm });
  tg('gode-verre', 'gode en verre', 'bulbes', 'gode en verre', { mat: 'verre' }); tg('gode-acier', 'gode en acier', 'double', 'gode en acier|gode en m[ée]tal', { mat: 'acier', L: 0.2, D: 0.03, base: 'aucune' }); tg('gode-bois', 'gode en bois', 'droit', 'gode en bois', { mat: 'bois' });
  D('gode-ceinture', 'gode-ceinture (harnais)', 'lien', { forme: 'chastete', avecTige: 1 }, 'gode[- ]ceinture|strap[- ]?on');
  D('boules', 'boules de geisha', 'boules', { n: 2 }, 'boules de geisha|boules\\b|ben wa'); D('boule', 'boule de Kegel', 'boules', { n: 1 }, 'boule de kegel|une boule'); D('boules-3', 'boules de geisha (3)', 'boules', { n: 3 }, 'trois boules|3 boules'); D('boules-4', 'boules de geisha (4)', 'boules', { n: 4, D: 0.029 }, 'quatre boules|4 boules');
  D('oeuf-kegel', 'œuf de Kegel', 'boules', { forme: 'oeuf', D: 0.04 }, '(oe|œ)uf de (kegel|jade|yoni)'); D('haltere-kegel', 'haltère de Kegel', 'boules', { forme: 'haltere', D: 0.024 }, 'halt[èe]re');
  for (const [k, nom, o, mots] of [['plug', 'plug', {}, 'plug\\b'], ['plug-fin', 'plug fin', { forme: 'fin' }, 'plug fin'], ['plug-bulbes', 'plug à bulbes', { forme: 'bulbes' }, 'plug [àa] bulbes'], ['plug-ancre', 'plug ancre', { forme: 'ancre', base: 'T' }, 'plug ancre'], ['plug-cone', 'plug conique', { forme: 'cone' }, 'plug c[oô]n'], ['plug-droit', 'plug droit', { forme: 'droit' }, 'plug droit'],
    ['plug-bijou', 'plug bijou', { base: 'bijou', mat: 'acier' }, 'plug bijou|rosebud'], ['plug-coeur', 'plug bijou cœur', { base: 'coeur', mat: 'acier' }, 'plug (bijou )?c(oe|œ)ur'], ['plug-queue', 'plug à queue', { base: 'queue', mat: 'acier', L: 0.07, D: 0.03 }, 'plug [àa] queue|queue de (renard|chat)'], ['plug-pompon', 'plug pompon', { base: 'pompon', mat: 'acier', L: 0.07, D: 0.03 }, 'pompon|queue de lapin'],
    ['plug-gonflable', 'plug gonflable', { base: 'gonflable', mat: 'latex' }, 'plug gonflable'], ['plug-tunnel', 'plug tunnel', { forme: 'tunnel' }, 'plug tunnel'], ['plug-T', 'plug à base en T', { base: 'T' }, 'base en t'], ['plug-anneau', 'plug à anneau', { base: 'anneau' }, 'plug [àa] anneau'], ['plug-verre', 'plug en verre', { mat: 'verre' }, 'plug en verre'], ['plug-acier', 'plug en acier', { mat: 'acier' }, 'plug en (acier|m[ée]tal)']]) D(k, nom, 'plug', o, mots);
  D('perles', 'perles', 'perles', {}, 'perles\\b|chapelet'); D('perles-verre', 'perles en verre', 'perles', { mat: 'verre', n: 5, L: 0.18 }, 'perles en verre');
  for (const [k, nom, mots] of [['prostate', 'masseur de prostate', 'prostate'], ['anneau', 'anneau', 'anneau\\b|cockring'], ['anneau-double', 'anneau double', 'anneau double'], ['anneau-pointes', 'anneau à pointes', 'anneau [àa] pointes'], ['gaine', 'gaine', 'gaine|manchon souple'], ['etui', 'étui (manchon)', '[ée]tui|manchon|masturbateur'], ['pompe', 'pompe', 'pompe\\b'], ['pompe-petite', 'petite pompe à ventouse', 'petite pompe|pompe [àa] ventouse']]) D(k === 'prostate' ? 'masseur-prostate' : k, nom, 'divers', { forme: k }, mots);
  // F3 seins et tétons
  for (const [k, nom, mots] of [['brucelles', 'pinces à tétons', 'pinces?( [àa] t[ée]tons)?\\b'], ['trefle', 'pinces trèfle', 'pinces? tr[èe]fle|clover'], ['croco', 'pinces crocodile', 'pinces? croco'], ['papillon', 'pinces papillon', 'pinces? papillon'], ['etau', 'pinces étau', 'pinces? ([àa] )?(vis|[ée]tau)'], ['x', 'pinces en X', 'pinces? en x'], ['aimant', 'pinces aimantées', 'aimant'], ['baguettes', 'pinces baguettes', 'baguettes'],
    ['poire', 'ventouses à tétons (poire)', 'ventouses?( [àa] t[ée]tons)?\\b|suce[- ]t[ée]tons'], ['vis-ventouse', 'ventouses à vis', 'ventouses? [àa] vis'], ['cylindre', 'ventouses cylindre', 'ventouses? cylindre'], ['piercing', 'faux piercings', 'faux piercings?'], ['cache', 'cache-tétons', 'cache[- ]t[ée]tons|pasties']]) D('pinces-' + k, nom, 'pince', { type: k, chaine: k === 'trefle' ? 1 : 0 }, mots);
  // F4 sensations
  for (const [k, nom, mots, x] of [['plume', 'plume', 'plume\\b'], ['plumeau', 'plumeau', 'plumeau|tickler'], ['roulette', 'roulette de Wartenberg', 'roulette|wartenberg'], ['glacon', 'glaçon', 'gla[çc]on'], ['verre-froid', 'jouet de verre à refroidir', 'verre [àa] refroidir|jouet glac[ée]'], ['bougie-massage', 'bougie de massage', 'bougie de massage'], ['bougie', 'bougie', 'bougie\\b|cire'],
    ['huile', 'huile de massage', 'huile'], ['baume', 'baume chaud-froid', 'baume'], ['moufle', 'moufle de fourrure', 'moufle de fourrure|fourrure'], ['gant-crin', 'gant de crin', 'gant de crin'], ['gant-picots', 'gant à picots', 'gant [àa] picots|vampire'], ['brosse-douce', 'brosse douce', 'brosse douce'], ['pinceau', 'pinceau', 'pinceau'], ['foulard', 'foulard de soie', 'foulard'], ['cravate', 'cravate', 'cravate'],
    ['cupping', 'ventouse de massage', 'cupping|ventouse de massage'], ['estim', 'boîtier d\'électrostimulation', '[ée]lectro|e-?stim'], ['violette', 'baguette violette', 'baguette violette|violet wand'], ['petales', 'pétales', 'p[ée]tales'], ['chantilly', 'chantilly', 'chantilly'], ['chocolat', 'chocolat fondu', 'chocolat'], ['miel', 'miel', 'miel'], ['peinture', 'peinture corporelle', 'peinture'], ['rouge-levres', 'rouge à lèvres', 'rouge [àa] l[èe]vres']]) D(k, nom, 'sensation', Object.assign({ forme: k }, x || {}), mots);
  D('roulette-3', 'roulette à trois rangs', 'sensation', { forme: 'roulette', n: 3 }, 'roulette [àa] (3|trois) rangs'); D('roulette-5', 'roulette à cinq rangs', 'sensation', { forme: 'roulette', n: 5 }, 'roulette [àa] (5|cinq) rangs');
  // F5 impact
  for (const [k, nom, mots, x] of [['paddle', 'paddle', 'paddle\\b|palette'], ['paddle-rond', 'paddle rond', 'paddle rond'], ['paddle-coeur', 'paddle cœur', 'paddle c(oe|œ)ur'], ['paddle-trous', 'paddle à trous', 'paddle [àa] trous'], ['tapette', 'tapette', 'tapette|slapper'], ['cravache', 'cravache', 'cravache'], ['martinet', 'martinet', 'martinet|flogger'], ['chat9', 'chat à neuf queues', 'chat [àa] neuf queues'],
    ['canne', 'canne', 'canne|badine|baguette de rotin'], ['fouet', 'fouet', 'fouet'], ['regle', 'règle', 'r[èe]gle\\b'], ['brosse', 'brosse à cheveux', 'brosse( [àa] cheveux)?\\b'], ['cuillere', 'cuillère en bois', 'cuill[èe]re'], ['ceinture', 'ceinture pliée', 'ceinture pli[ée]e|ceinture de cuir'], ['pantoufle', 'pantoufle', 'pantoufle|chausson'], ['strap', 'lanière', 'lani[èe]re|strap\\b']]) D(k, nom, 'impact', Object.assign({ forme: k }, x || {}), mots);
  D('paddle-bois', 'paddle en bois', 'impact', { forme: 'paddle', mat: 'bois' }, 'paddle en bois'); D('paddle-silicone', 'paddle en silicone', 'impact', { forme: 'paddle', mat: 'silicone' }, 'paddle en silicone'); D('martinet-lourd', 'martinet lourd (60 lanières)', 'impact', { forme: 'martinet', n: 60, Lf: 0.45 }, 'martinet lourd');
  // F6 liens, F9, F10
  for (const [k, nom, mots, x] of [['menottes', 'menottes', 'menottes\\b'], ['menottes-fourrure', 'menottes en fourrure', 'menottes (en |de )?fourrure'], ['bracelets', 'bracelets de cuir', 'bracelets'], ['chevilleres', 'chevillères', 'chevill[èe]res|bracelets de chevilles'], ['cuissardes', 'bracelets de cuisses', 'bracelets de cuisses'], ['corde', 'corde', 'corde\\b|shibari'], ['ruban', 'ruban de bondage', 'ruban'], ['film', 'film de bondage', 'film (de bondage|plastique)'],
    ['barre', 'barre d\'écartement', 'barre d.[ée]cartement'], ['chaine', 'chaîne', 'cha[iî]ne\\b'], ['cadenas', 'cadenas', 'cadenas'], ['mousqueton', 'mousqueton', 'mousqueton'], ['collier-anneau', 'collier à anneau', 'collier\\b'], ['collier-simple', 'collier simple', 'collier simple'], ['collier-posture', 'collier de posture', 'collier de posture'], ['collier-discret', 'collier discret', 'collier discret|collier de jour'],
    ['collier-cadenas', 'collier à cadenas', 'collier [àa] cadenas'], ['collier-pointes', 'collier à pointes', 'collier [àa] pointes'], ['laisse', 'laisse', '(la|une|ta|sa) laisse\\b'], ['laisse-chaine', 'laisse en chaîne', 'laisse en cha[iî]ne'], ['harnais', 'harnais de cuir', 'harnais\\b'], ['harnais-corde', 'harnais de corde', 'harnais de corde'], ['armbinder', 'armbinder', 'armbinder|monogant'], ['moufles', 'moufles de bondage', 'moufles'],
    ['joug', 'joug', 'joug'], ['carcan', 'carcan', 'carcan'], ['entraves', 'entraves', 'entraves|fers'], ['sangles-lit', 'sangles de lit', 'sangles de lit|sangles\\b'], ['sangles-porte', 'sangles de porte', 'sangles de porte'], ['sangles-medicales', 'sangles médicales', 'sangles m[ée]dicales'], ['bandeau-satin', 'bandeau de satin', 'bandeau\\b'], ['bandeau-cuir', 'bandeau de cuir', 'bandeau (de |en )?cuir'], ['bandeau-masque', 'masque de nuit', 'masque de nuit'],
    ['bouchons', 'bouchons d\'oreilles', 'bouchons d.oreilles'], ['casque', 'casque antibruit', 'casque (audio|antibruit)'], ['chastete', 'ceinture de chasteté', 'chastet[ée]'], ['cage', 'cage de chasteté', 'cage de chastet[ée]'], ['corset', 'corset', 'corset'], ['cagoule', 'cagoule', 'cagoule'], ['camisole', 'camisole', 'camisole'], ['sac', 'sac de contention', 'sac de contention'], ['jupe-entravee', 'jupe entravée', 'jupe entrav[ée]e'],
    ['harnais-tete', 'harnais de tête', 'harnais de t[êe]te'], ['harnais-tete-baillon', 'harnais de tête à bâillon', 'harnais de t[êe]te [àa] b[âa]illon'], ['crochet-nez', 'crochet de nez', 'crochet de nez'], ['harnais-poney', 'harnais de poney', 'poney'], ['baillon-boule', 'bâillon boule', 'b[âa]illon\\b'], ['baillon-anneau', 'bâillon anneau', 'b[âa]illon anneau'], ['baillon-mors', 'bâillon mors', 'b[âa]illon mors|mors'],
    ['baillon-gonflable', 'bâillon gonflable', 'b[âa]illon gonflable'], ['baillon-museliere', 'bâillon muselière', 'museli[èe]re'], ['baillon-ruban', 'bâillon ruban', 'b[âa]illon ruban']]) D(k, nom, 'lien', Object.assign({ forme: k }, x || {}), mots);
  for (const [k, nom, mots] of [['speculum', 'spéculum', 'sp[ée]culum'], ['sondes', 'jeu de sondes', 'sondes?\\b'], ['crochet', 'crochet', 'crochet\\b'], ['bouchon-sonde', 'bouchon de sonde', 'bouchon de sonde'], ['etireur', 'étireur', '[ée]tireur'], ['humbler', 'humbler', 'humbler'], ['parachute', 'parachute', 'parachute'], ['lavement', 'matériel de lavement', 'lavement|poire [àa] lavement'], ['presse-seins', 'presse à seins', 'presse [àa] seins']]) D(k, nom, 'medical', { forme: k }, mots);
  // F7 mobilier
  for (const [k, nom, mots] of [['croix', 'croix de Saint-André', 'croix\\b'], ['banc', 'banc à fessée', 'banc ([àa] fess[ée]e|de bondage)'], ['cheval-arcons', 'cheval d\'arçons', 'cheval d.ar[çc]ons'], ['lit-anneaux', 'lit à anneaux', 'lit [àa] (anneaux|barreaux)'], ['chaise', 'chaise à sangles', 'chaise ([àa] sangles|de bondage)'], ['cadre', 'cadre de suspension', 'cadre de (suspension|bondage)'], ['tabouret', 'tabouret', 'tabouret\\b'], ['tabouret-perce', 'tabouret percé', 'tabouret perc[ée]'], ['table', 'table à sangles', 'table ([àa] sangles|de bondage)'], ['table-examen', 'table d\'examen', 'table d.examen'],
    ['fauteuil-examen', 'fauteuil d\'examen', 'fauteuil d.examen'], ['roue', 'roue de bondage', 'roue de bondage|grande roue'], ['pilori', 'pilori', 'pilori'], ['balancoire', 'balançoire', 'balan[çc]oire'], ['sling', 'hamac-sling', 'sling|hamac'], ['coussin', 'coussin triangulaire', 'coussin (triangulaire|de position)'], ['rampe', 'rampe de position', 'rampe de position'], ['anneaux-mur', 'anneaux au mur', 'anneaux au mur'], ['palan', 'palan', 'palan|treuil'], ['barre-verticale', 'barre verticale', 'barre (verticale|de pole)|pole dance'],
    ['miroir', 'grand miroir', 'grand miroir|psych[ée]'], ['cheval-bois', 'cheval de bois', 'cheval de bois'], ['cage-sol', 'cage', 'cage (au sol|de fer|[àa] barreaux)|grande cage'], ['caisse', 'caisse', 'caisse'], ['table-inversion', 'table d\'inversion', 'table d.inversion'], ['chevalet', 'chevalet', 'chevalet|tr[ée]teau'], ['croix-assise', 'croix assise', 'croix assise'], ['boite', 'boîte d\'étouffement', 'bo[iî]te d.[ée]touffement']]) D(k, nom, 'meuble', { forme: k }, mots);
  // F8 accessoires
  for (const [k, nom, mots] of [['lubrifiant', 'lubrifiant', 'lubrifiant|lub\\b'], ['lubrifiant-tube', 'tube de lubrifiant', 'tube de lub'], ['preservatifs', 'boîte de préservatifs', 'pr[ée]servatifs|capotes'], ['preservatif-sachet', 'préservatif', 'pr[ée]servatif\\b|capote\\b'], ['nettoyant', 'nettoyant pour jouets', 'nettoyant'], ['trousse', 'trousse', 'trousse'], ['chargeur', 'chargeur', 'chargeur'], ['piles', 'piles', 'piles'],
    ['coffret', 'coffret', 'coffret|bo[iî]te [àa] jouets'], ['tiroir', 'tiroir', 'tiroir [àa] jouets|ton tiroir'], ['serviette', 'serviette', 'serviette'], ['bougie-ambiance', 'bougie d\'ambiance', 'bougie d.ambiance'], ['des', 'dés coquins', 'd[ée]s coquins|les d[ée]s'], ['cartes', 'cartes de défis', 'cartes de d[ée]fis'], ['roue-gages', 'roue des gages', 'roue des gages'], ['minuteur', 'minuteur', 'minuteur'], ['sablier', 'sablier', 'sablier']]) D(k, nom, 'accessoire', { forme: k }, mots);
  ACC.n = Object.keys(ACC.def).length;

  /* ── fabriquer : une clé du catalogue, ou une variante { fam, o } */
  ACC.fabriquer = function (k, extra) { const d = ACC.def[k]; if (!d || !ACC.fam[d.fam]) return null; const o = Object.assign({}, d.o, extra || {}); let g = ACC.fam[d.fam](o);
    if (o.avecTige) { const t = ACC.fam.tige({ L: 0.15, D: 0.035, base: 'evasee', coul: 'violet' }); t.rotation.x = Math.PI / 2; t.position.set(0, 0, 0.19); g.add(t); }
    g.userData.k = k; g.userData.nom = d.nom; if (o.vib && !g.userData.vib) g.userData.vib = 100; return g; };
  /* ── lire la demande : quel objet, quelle taille, quelle matière, quelle couleur, quelles options. Renvoie une clé (variante enregistrée au besoin) ou null */
  ACC.trouver = function (texte) { const t = String(texte || '').toLowerCase(); let best = null, bl = 0;
    for (const k in ACC.def) { const d = ACC.def[k]; if (d.variante) continue; const m = t.match(d.re); if (m && m[0].length > bl) { bl = m[0].length; best = k; } } if (!best) return null;
    const d = ACC.def[best], x = {}, T = ACC.TAILLES, tab = d.fam === 'tige' ? T.tige : d.fam === 'plug' ? T.plug : d.fam === 'wand' ? T.wand : d.fam === 'boules' ? T.boules : d.fam === 'perles' ? T.perles : null; let nomX = '';
    let ta = (t.match(/\b(3xl|xxl|xl)\b/) || t.match(/(?:taille|en)\s+([sml])\b(?!['’])/) || t.match(/\b([sml])\b(?=\s+(?:en|de|rose|noir|rouge|violet|bleu|$))/) || t.match(/\b([sml])\s*$/) || [])[1]; if (!ta) ta = /minuscule|tout petit|tr[èe]s petit/.test(t) ? 'S' : /[ée]norme|g[ée]ant|tr[èe]s gros|tr[èe]s grand/.test(t) ? 'XXL' : /\b(gros|grand|large)\b/.test(t) ? 'L' : /\bpetit/.test(t) ? 'S' : /\bmoyen/.test(t) ? 'M' : null;
    if (ta && tab) { ta = ta.toUpperCase(); const v = tab[ta] || tab[ta === 'XXL' || ta === '3XL' ? Object.keys(tab).pop() : ta]; if (v) { if (d.fam === 'tige' || d.fam === 'plug') { x.L = v[0]; x.D = v[1]; } else if (d.fam === 'wand') { x.L = v[0]; x.Dt = v[1]; } else if (d.fam === 'boules') x.D = v[0]; else { x.L = v[0]; x.d0 = v[1]; x.d1 = v[2]; } nomX += ' ' + ta; } }
    const cm = t.match(/(\d+(?:[.,]\d+)?)\s*cm(?:\s*(?:x|sur|par)\s*(\d+(?:[.,]\d+)?))?/); if (cm) { const a = parseFloat(cm[1].replace(',', '.')) / 100; if (a > 0.02 && a < 1.2) { x.L = a; nomX += ' ' + cm[1] + ' cm'; } if (cm[2]) { const b = parseFloat(cm[2].replace(',', '.')) / 100; if (b > 0.005 && b < 0.15) { x.D = b; x.Dt = b; } } }
    const me = t.match(/(\d+)\s*m(?:[èe]tres?)?\b/); if (me && d.o.forme === 'corde') { x.L = +me[1]; nomX += ' ' + me[1] + ' m'; }
    const ma = d.o.mat ? null : /en verre/.test(t) ? 'verre' : /en (acier|m[ée]tal|inox)/.test(t) ? 'acier' : /en bois/.test(t) ? 'bois' : /en silicone/.test(t) ? 'silicone' : /en cuir/.test(t) ? 'cuir' : /en latex/.test(t) ? 'latex' : null; if (ma) { x.mat = ma; nomX += ' en ' + ma; }
    for (const c in ACC.COUL) if (new RegExp('\\b' + c + '(e|s|es)?\\b').test(t.replace('é', 'e')) && !(c === 'rouge' && /rouge [àa] l/.test(t)) && !(c === 'or' && !/\bor\b|dor[ée]/.test(t))) { x.coul = c; nomX += ' ' + c; break; }
    if (d.fam === 'pince') { if (/cha[iî]ne/.test(t)) x.chaine = 1; if (/poids|lest/.test(t)) x.poids = 1; if (/clochette|grelot/.test(t)) x.clochette = 1; if (/c(oe|œ)ur/.test(t)) x.coeur = 1; if (/anneaux/.test(t)) x.anneau = 1; if (/vibr/.test(t)) x.vibrante = 1; }
    if (d.fam === 'tige') { const b = /ventouse/.test(t) ? 'ventouse' : /poign[ée]e/.test(t) ? 'poignee' : /anneau/.test(t) ? 'anneau' : null; if (b) x.base = b; if (/vibr/.test(t)) x.vib = 1; }
    if (!Object.keys(x).length) return best; const kv = best + '|' + JSON.stringify(x);
    if (!ACC.def[kv]) ACC.def[kv] = { k: kv, nom: d.nom + nomX, fam: d.fam, o: Object.assign({}, d.o, x), re: /$^/, n: 0, variante: true }; return kv; };
  /* ── tenu en main : on inscrit l'objet dans le système d'objets existant (au premier usage) */
  ACC.inscrire = function (k) { if (typeof PROPS === 'undefined' || PROPS[k]) return !!(typeof PROPS !== 'undefined' && PROPS[k]); const g = ACC.fabriquer(k); if (!g || g.userData.main === false) return false; const u = g.userData, cy = u.cy || 0, r = Math.max(0.004, Math.min(0.04, u.r)), h = Math.max(0.01, u.h);
    PROPS[k] = { lift: 0, fwd: 0 }; PROP_SDF[k] = (p) => Math.max(Math.hypot(p.x, p.z) - r, Math.abs(p.y - cy) - h); PROP_R[k] = r; PROPS_H[k] = Math.max(0.005, h - cy); if (u.fin || r < 0.009) PROP_PINCE[k] = 1; return true; };
  if (typeof buildProp === 'function') { const _bp = buildProp; buildProp = function (name) { if (ACC.def[name]) { const g = ACC.fabriquer(name); if (g) return g; } return _bp.apply(this, arguments); }; }
  ACC.geste = function (k) { if (typeof GLIB === 'undefined' || !ACC.inscrire(k)) return null; const key = 'acc:' + k; if (GLIB[key]) return key; const e = 6.4, rest = ['sh', [0.2, -0.4, 0.05]], table = [0.2, 0.0, 0.34], above = [0.2, 0.11, 0.33], lean = (a) => ({ spine: [a, 0, 0], chest: [a * 0.4, 0, 0] }), shape = PROP_PINCE[k] ? 'pince' : 'asl-c';
    GLIB[key] = { dur: e + 2.6, blend: true, prop: { n: k, h: 'r', on: 1.45, off: e + 1.3, tilt: [[0, 0], [2.2, 0], [3.0, 0.35], [e - 0.6, 0.35], [e, 0]] }, r: [[0, ...rest], [0.9, 'hips', above], [1.3, 'hips', table], [1.6, 'hips', table], [2.6, 'head', [0.08, -0.22, 0.32]], [e, 'head', [0.08, -0.22, 0.32]], [e + 0.8, 'hips', above], [e + 1.15, 'hips', table], [e + 1.5, 'hips', above], [e + 2.2, ...rest]],
      rPole: [1, -0.8, 0.1], rHand: [[0, 'open'], [1.0, 'open'], [1.5, shape], [e + 1.2, shape], [e + 1.5, 'open']], fk: [[0, {}], [0.9, lean(0.22)], [1.7, lean(0.05)], [e + 0.6, lean(0.04)], [e + 1.2, lean(0.22)], [e + 2.4, {}]], head: [0.1, 0, 0.04], face: ['happy', 0.5] };
    return key; };
  /* ── posé au sol devant elle (mobilier et gros objets) ; « range » l'enlève */
  ACC.poser = function (k) { if (typeof scene === 'undefined') return false; ACC.ranger(); const g = ACC.fabriquer(k); if (!g) return false; let x = 0.9, z = 0.6, y = 0; try { if (typeof bones !== 'undefined' && bones && bones.hips && typeof _bf !== 'undefined') { const p = new THREE.Vector3(); bones.hips.getWorldPosition(p); const X = _bf.X.clone().setY(0).normalize(), Z = _bf.Z.clone().setY(0).normalize(); p.addScaledVector(X, 1.1).addScaledVector(Z, 0.3); x = p.x; z = p.z; y = Math.max(0, p.y - 1.2) > 0.3 ? p.y - 1.05 : 0; g.rotation.y = Math.atan2(Z.x, Z.z) - 0.5; } } catch (_) {}
    if (typeof window.__solY === 'number') y = window.__solY; g.position.set(x, y, z); scene.add(g); ACC.pose = g; return true; };
  ACC.ranger = function () { if (ACC.pose && ACC.pose.parent) ACC.pose.parent.remove(ACC.pose); ACC.pose = null; ACC.allume = false; };
  /* ── la phrase de l'utilisateur : montrer, prendre, allumer, éteindre, poser, ranger, plus vite, moins vite */
  if (typeof directGesture === 'function') { const _dg = directGesture; directGesture = function (t) { try { const s = String(t || '');
      if (/[ée]teins|arr[êe]te (le|la|ton|ta|de vibrer)|coupe/.test(s) && ACC.allume) ACC.allume = false; if (/plus (vite|fort)|acc[ée]l[èe]re|augmente/.test(s) && ACC.allume) ACC.vit = Math.min(4, ACC.vit + 1); if (/moins (vite|fort)|ralentis|baisse/.test(s) && ACC.allume) ACC.vit = Math.max(1, ACC.vit - 1);
      if (/\brange|remets|enl[èe]ve le d[ée]cor/.test(s) && ACC.pose) ACC.ranger();
      if (/montre|prends|sors|attrape|tiens|allume|utilise|joue avec|installe|pose|apporte|mets|choisis|essaie|ouvre/.test(s)) { let k = ACC.trouver(s);
        if (!k && /choisis|un jouet|ton jouet pr[ée]f[ée]r[ée]|au hasard/.test(s)) { const L = Object.keys(ACC.def).filter((q) => !ACC.def[q].variante && ['tige', 'wand', 'petit', 'rabbit', 'plug', 'perles', 'boules', 'pince', 'sensation', 'impact'].includes(ACC.def[q].fam)); k = L[Math.floor(Math.random() * L.length)]; }
        if (k && ACC.def[k].fam === 'meuble' && !/installe|apporte|montre|sors/.test(s)) k = null;   // le mobilier ne s'installe que sur demande nette
        if (k) { ACC.courant = k; ACC.tChoix = performance.now(); if (typeof PLAISIR !== 'undefined') PLAISIR.gesteUtilisateur = true; const tenu = ACC.def[k].fam !== 'meuble' && ACC.inscrire(k);
          if (/allume|vibr|marche/.test(s)) { ACC.allume = true; } if (tenu) { const g = ACC.geste(k); if (g) return g; } else ACC.poser(k); } } } catch (e) { if (window.__tlErr) console.warn('accessoires', e); }
    return _dg.apply(this, arguments); }; }
  /* ── vibration : l'objet tenu tremble (débattement réel ≈ 0,45 mm, invisible à 60 images par seconde : on montre un flou de 0,6 mm), son du moteur (83 → 100 Hz, harmoniques),
     téléphone qui vibre (Android seulement : iOS n'a pas cette fonction) et manette qui vibre si elle est branchée. Vitesses 1 à 4. */
  function accSon(hz, on) { const P = typeof PLAISIR !== 'undefined' ? PLAISIR : null, ac = typeof plaisirAC === 'function' ? plaisirAC() : null; if (!on || !ac || ac.state !== 'running') { if (ACC.son) { try { ACC.son.g.gain.setTargetAtTime(0.0001, ACC.son.ac.currentTime, 0.05); const s = ACC.son; setTimeout(() => { try { s.o.stop(); s.o2.stop(); } catch (_) {} }, 400); } catch (_) {} ACC.son = null; } return; }
    if (!ACC.son) { const o = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = 0.0001; o.connect(f); o2.connect(f); f.connect(g); g.connect(ac.destination); o.start(); o2.start(); ACC.son = { ac, o, o2, f, g }; }
    const s = ACC.son, t = ac.currentTime; s.o.frequency.setTargetAtTime(hz, t, 0.05); s.o2.frequency.setTargetAtTime(hz * 2.01, t, 0.05); s.g.gain.setTargetAtTime(0.02 + 0.008 * ACC.vit, t, 0.08); }
  if (typeof propUpdate === 'function') { const _pu = propUpdate; propUpdate = function (lib, gt, b) { const r = _pu.apply(this, arguments); try { const S = PROPS_ST, d = S.mesh && S.mesh.userData, tenu = S.held && d && ACC.def[S.name], vib = tenu && ACC.allume && d.vib ? d.vib : 0;
      if (vib) { const hz = d.fam === 'wand' ? [45, 83, 100, 105][ACC.vit - 1] : vib * (0.6 + 0.2 * ACC.vit), a = 0.0006; S.mesh.position.x += (Math.random() - 0.5) * a; S.mesh.position.y += (Math.random() - 0.5) * a; S.mesh.position.z += (Math.random() - 0.5) * a; ACC.hz = hz; accSon(hz, true);
        const now = performance.now(); if (now - ACC.tVib > 400) { ACC.tVib = now; try { if (navigator.vibrate) navigator.vibrate(380); } catch (_) {} try { const gp = navigator.getGamepads ? navigator.getGamepads() : []; for (const p of gp) if (p && p.vibrationActuator && p.vibrationActuator.playEffect) p.vibrationActuator.playEffect('dual-rumble', { duration: 420, strongMagnitude: 0.15 + 0.2 * ACC.vit, weakMagnitude: 0.3 + 0.17 * ACC.vit }); } catch (_) {} } }
      else if (ACC.son) accSon(0, false); ACC.tenu = tenu ? S.name : null; } catch (_) {} return r; }; }
  /* ── elle sait ce qu'elle possède (ajouté à ce qu'elle a en tête) */
  ACC.texte = function (texte) { const t = String(texte || '').toLowerCase(), F = {}, noms = { tige: 'vibromasseurs et godes de toutes formes', wand: 'masseurs', petit: 'petits vibrants', rabbit: 'rabbit', plug: 'plugs', perles: 'perles', boules: 'boules', divers: 'anneaux, gaines, pompes', pince: 'pinces et ventouses à tétons', sensation: 'accessoires de sensations', impact: 'instruments de fessée', lien: 'liens, colliers, bandeaux, bâillons', medical: 'matériel médical', meuble: 'mobilier', accessoire: 'petits accessoires' };
    for (const k in ACC.def) { const d = ACC.def[k]; if (d.variante) continue; (F[d.fam] = F[d.fam] || []).push(d.nom); }
    const L = ['Tu possèdes une collection complète d\'accessoires et de jouets (' + ACC.n + ' objets, chacun dans toutes les tailles, matières et couleurs) : ' + Object.keys(F).map((f) => F[f].length + ' ' + (noms[f] || f)).join(' ; ') + '. Tu les connais, tu peux les montrer, les prendre en main, les allumer, les poser, en parler et dire ce que tu en penses.'];
    if (ACC.courant && ACC.def[ACC.courant] && performance.now() - (ACC.tChoix || 0) < 120000) L.push('Tu viens de sortir : ' + ACC.def[ACC.courant].nom + (ACC.allume ? ' (allumé, vitesse ' + ACC.vit + ' sur 4)' : '') + '.');
    for (const f in F) if (new RegExp(f === 'tige' ? 'gode|vibro|jouets?\\b' : f === 'lien' ? 'lien|collier|menotte|bandeau|b[âa]illon|corde' : f === 'impact' ? 'fess[ée]e|cravache|martinet|paddle|instrument' : f === 'meuble' ? 'meuble|mobilier|d[ée]cor|donjon' : f === 'pince' ? 'pince|t[ée]ton|ventouse' : f === 'sensation' ? 'sensation|plume|gla[çc]on|bougie' : f === 'plug' ? 'plug' : f === 'accessoire' ? 'accessoire|tiroir|coffret' : '$^').test(t)) L.push('Dans ta collection, ' + (noms[f] || f) + ' : ' + F[f].join(', ') + '.');
    return L.join(' '); };
  if (typeof brainContext === 'function') { const _bc = brainContext; brainContext = function (text) { const r = _bc.apply(this, arguments); let x = ''; try { x = ACC.texte(text); } catch (_) { return r; } return Array.isArray(r) ? r.concat([x]) : typeof r === 'string' ? r + '\n' + x : r; }; }
  /* ── planche de contrôle (diagnostic) : range des objets en grille dans un groupe */
  ACC.planche = function (cles, cols, pas) { const G = new THREE.Group(); cols = cols || 8; pas = pas || 0.4; cles.forEach((k, i) => { const g = ACC.fabriquer(k); if (!g) return; g.position.set((i % cols) * pas, -Math.floor(i / cols) * pas, 0); G.add(g); }); return G; };
  ACC.etat = function () { const o = { tenu: null }; try { const S = PROPS_ST; o.nom = S.name; o.held = !!S.held; o.vis = S.vis; if (S.mesh) { const p = new THREE.Vector3(); S.mesh.getWorldPosition(p); o.obj = [+p.x.toFixed(3), +p.y.toFixed(3), +p.z.toFixed(3)]; }
      if (typeof bones !== 'undefined' && bones && bones.rHand) { const h = new THREE.Vector3(); bones.rHand.getWorldPosition(h); o.main = [+h.x.toFixed(3), +h.y.toFixed(3), +h.z.toFixed(3)]; if (o.obj) o.ecartMain = +Math.hypot(o.obj[0] - h.x, o.obj[1] - h.y, o.obj[2] - h.z).toFixed(3); }
      if (ACC.pose) { const p = new THREE.Vector3(); ACC.pose.getWorldPosition(p); o.pose = [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)]; if (bones && bones.hips) { const h = new THREE.Vector3(); bones.hips.getWorldPosition(h); o.hanches = [+h.x.toFixed(2), +h.y.toFixed(2), +h.z.toFixed(2)]; } } } catch (e) { o.err = String(e).slice(0, 80); } return o; };
  window.__ACC = ACC; window.aiko = Object.assign(window.aiko || {}, { accessoire: (k, o) => ACC.fabriquer(k, o), accessoires: () => Object.keys(ACC.def) });
})();

/* ══ ACCESSOIRES SUR SON CORPS (lot 6, 7 déc.) : elle les EMPLOIE sur elle (masseur sur les seins, plume sur le ventre, paddle sur les fesses…) et elle les PORTE
   (collier, bandeau, bâillon, cagoule, casque, menottes, bracelets, chevillères, pinces à tétons reliées par une chaîne).
   Emploi : geste fabriqué à la demande, la main tient l'objet, le BOUT de l'objet vient sur la zone (zones existantes ZONES, main droite), mouvement selon la famille
   (vibrant : petit va-et-vient ; caresse : balayage ; impact : élan puis contact, toutes les 0,7 s). Pendant l'emploi, son corps le ressent par le circuit existant
   (sensToucher → plaisir, réactions) ; au contact d'un impact : sursaut et rebond de la chair comme pour une fessée.
   Port : l'objet suit l'os à chaque image (cou, tête, poignets, chevilles, cuisses, mains, bouts des seins). Les paires sont séparées (un bracelet par poignet).
   Phrases : « passe le masseur sur tes seins », « utilise la plume sur ton ventre », « le paddle sur tes fesses » ; « mets ton collier », « porte le bandeau »,
   « mets les pinces avec chaîne » ; « enlève le collier », « enlève tes accessoires ». Diagnostic : window.__ACC.porte, ACC.etatPort(). */
(function () {
  if (typeof ACC === 'undefined') return;
  const T = THREE, V = () => new T.Vector3();
  ACC.porte = {};                                       // clé d'emplacement → { k, objets: [ { g, os… } ] }
  const ZMOT = [[/t[ée]tons?|mamelons?|bouts? des seins|ar[ée]oles?/, 'poitrine', 1], [/sous (les|tes|mes) seins/, 'soussein'], [/seins?|poitrine/, 'poitrine'], [/bas du ventre/, 'bas_ventre'], [/ventre|nombril/, 'ventre'], [/pubis/, 'pubis'],
    [/int[ée]rieur (des|de tes|de mes|de la|de ta) cuisses?|entre (tes|mes|les) cuisses/, 'cuisseint'], [/plantes? (des|de tes|de mes|du|de ton) pieds?/, 'plante'], [/pieds?|orteils?/, 'pied'], [/chevilles?/, 'cheville'], [/mollets?/, 'mollet'], [/genoux|genou/, 'genou'], [/cuisses?/, 'cuisse'], [/\baines?\b|pli de l'aine/, 'aine'], [/fesses?|derri[èe]re|cul\b/, 'fesse'], [/reins|creux du dos|chute de reins/, 'reins'], [/\bdos\b/, 'dos'], [/aisselles?/, 'aisselle'], [/avant-bras|avant bras/, 'avantbras'], [/coudes?/, 'coude'], [/poignets?/, 'poignet'], [/paumes?|mains?|doigts?/, 'main'], [/\bbras\b/, 'bras'], [/oreilles?|lobes?/, 'oreille'], [/front/, 'front'], [/tempes?/, 'tempe'], [/menton/, 'menton'], [/m[âa]choire/, 'machoire'], [/\bnez\b/, 'nez'], [/cheveux|cr[âa]ne/, 'crane'], [/pubis|mont de v[ée]nus/, 'pubis'], [/\bcou\b|gorge/, 'cou'], [/nuque/, 'nuque'], [/joues?/, 'joue'], [/l[èe]vres?|bouche/, 'levres'], [/hanches?/, 'hanche'], [/taille/, 'taille'], [/[ée]paules?/, 'epaule']];
  ACC.zonePhrase = (t) => { for (const [re, z, tet] of ZMOT) if (re.test(t)) return { z, tetons: !!tet }; return null; };
  const famCat = (f, k) => /^(impact)$/.test(f) ? 'impact' : /^(wand|petit|rabbit)$/.test(f) || /vib|masseur/.test(k) ? 'vibre' : f === 'sensation' ? 'caresse' : 'pose';
  /* ── EMPLOI : un geste par (objet, zone) */
  ACC.usage = function (k, zone, tetons) {
    if (typeof GLIB === 'undefined' || typeof ZONES === 'undefined') return null; const Z = ZONES[zone]; if (!Z) return null;   // (22 h 20) toutes les zones : la limite aux ancrages sh/hips/head était un oubli devenu restriction
    if (!ACC.inscrire(k)) return null; const key = 'accu:' + k + ':' + zone + (tetons ? ':t' : ''); if (GLIB[key]) return key;
    const g = ACC.fabriquer(k), bb = new T.Box3().setFromObject(g), tip = Math.max(0.02, bb.max.y), d = ACC.def[k], cat = famCat(d.fam, k);
    const o = Z[1].slice(), dos = o[2] < 0, dir = dos ? -1 : 1, recul = tip + 0.012, elan = cat === 'impact' ? 0.2 : 0;
    if (tetons && zone === 'poitrine') { o[1] += 0.012; o[2] += 0.04; }                                 // le bout du sein est plus en avant que le milieu de la zone
    const c = [o[0], o[1], o[2] + dir * recul], loin = [o[0], o[1] + 0.03, o[2] + dir * (recul + elan)], dur = 10, rest = ['sh', [0.2, -0.4, 0.05]];
    const r = [[0, ...rest], [1.2, Z[0], loin], [1.8, Z[0], c]];
    if (cat === 'impact') { for (let t = 2.4, i = 0; t < dur - 1.4; t += 0.7, i++) r.push([t, Z[0], i % 2 ? c : loin]); }
    else r.push([dur - 1.3, Z[0], c]);
    r.push([dur - 0.6, Z[0], loin], [dur, ...rest]);
    const def = { dur, blend: true, r, rPole: Z[3] || [1, -0.6, 0], rHand: [[0, 'open'], [0.5, PROP_PINCE[k] ? 'pince' : 'asl-c'], [dur - 0.4, PROP_PINCE[k] ? 'pince' : 'asl-c'], [dur, 'open']],
      prop: { n: k, h: 'r', on: 0, off: dur - 0.3, tilt: [[0, dir * 1.5708]], usage: { zone, cat, tetons: !!tetons, tip, d0: 1.8, d1: dur - 1.3 } }, eat: { kind: 'contact', wins: [[1.6, dur - 1.1]], zone, tetons: !!tetons, L: tip }, head: [0.12, 0, 0.04], face: ['relaxed', 0.6] };
    if (cat === 'vibre') def.osc = [1, 0.008, 3]; if (cat === 'caresse') def.osc = [0, 0.045, 2.2];
    if ((Z[4] || {}).lean) def.fk = [[0, {}], [1.2, { spine: [0.12 * Z[4].lean, 0, 0] }], [dur - 0.8, { spine: [0.12 * Z[4].lean, 0, 0] }], [dur, {}]];
    GLIB[key] = def; return key;
  };
  /* ── chaque image, pendant un emploi : la table reste cachée, son corps ressent l'objet là où le bout la touche */
  const _tp = V(); let _tS = 0, _contactPrec = false, _nCoup = null;
  function usageTick(lib, gt) { const u = lib && lib.prop && lib.prop.usage; ACC.dbgU = { lib: !!lib, u: !!u, gt: +(+gt || 0).toFixed(2), held: !!(PROPS_ST && PROPS_ST.held) }; if (!u) return; const S = PROPS_ST; if (S.table) S.table.visible = false;
    if (!S.held || !S.mesh || gt < u.d0 || gt > u.d1) { _contactPrec = false; _nCoup = null; return; }
    S.mesh.updateMatrixWorld(); _tp.set(0, u.tip, 0).applyMatrix4(S.mesh.matrixWorld);
    let _axC = null; try { const C = EAT.cC; if (C && performance.now() - C.t < 3000 && EAT.w > 0.3) { _tp.copy(C.pt); _axC = C.ax; } } catch (_) {}   // (8 déc.) le bout VISÉ (après l'orientation vers la zone), pas celui d'avant la prise
    if (u.cat === 'impact') { const nC = gt > 2.4 ? Math.floor(((gt - 2.4) / 0.7 - 0.85) / 2) : -9, contact = nC > (_nCoup ?? nC) ; _nCoup = nC;   // (8 déc.) un coup par passage de la fenêtre de frappe, même si une image saute par-dessus (avant : coups perdus quand l'image est lente)            // la main arrive au contact aux images impaires
      if (contact) { const F = 0.55 + 0.1 * Math.random(); try { const s = touchSense(u.zone, 'fessee', F); if (typeof sensToucher === 'function') sensToucher('elle', u.zone, s, _tp.clone()); } catch (_) {}
        try { if (typeof TLIVE !== 'undefined') TLIVE.flinch = { t: 0, amp: 0.5 + 0.3 * F }; } catch (_) {}
        try { if (typeof IMPACT !== 'undefined' && typeof _bf !== 'undefined' && bones && bones.hips) { const h = V(); bones.hips.getWorldPosition(h); const lx = _tp.clone().sub(h).dot(_bf.X), pat = u.zone === 'fesse' ? (lx >= 0 ? /^RightButtock/ : /^LeftButtock/) : u.zone === 'poitrine' ? (lx >= 0 ? /^RightBreast/ : /^LeftBreast/) : null; if (pat) IMPACT.q.push({ pat, v: _bf.Z.clone().multiplyScalar(u.zone === 'fesse' ? 0.5 : -0.5) }); } } catch (_) {}
        try { if (typeof marqueInstrument === 'function') { const ax = _axC ? _axC.clone() : new THREE.Vector3(0, 1, 0).applyQuaternion(S.mesh.getWorldQuaternion(new THREE.Quaternion())); const fo = (ACC.def && ACC.def[S.name] && ACC.def[S.name].o && ACC.def[S.name].o.forme) || String(S.name || ''); marqueInstrument(fo, _tp.clone(), ax, F); } } catch (e) { ACC.dbgErr = 'mi:' + String(e).slice(0, 160); }   // (8 déc.) zébrures, rails de cravache, traits du martinet
        ACC.coups = (ACC.coups || 0) + 1; if (ACC.essai) ACC.coupsEssai = (ACC.coupsEssai || 0) + 1; }
      _contactPrec = contact; return; }
    const now = performance.now(); if (now - _tS < 100) return; _tS = now;
    const st = u.cat === 'vibre' ? 'masse' : u.cat === 'caresse' ? 'caresse' : 'pose', F = u.cat === 'vibre' ? (ACC.allume ? 0.3 + 0.05 * ACC.vit : 0.3) : u.cat === 'caresse' ? 0.12 : 0.25;
    try { const s = touchSense(u.zone, st, F); if (u.cat === 'vibre' && ACC.allume) s.vitesse_cm_s = 3; if (typeof sensToucher === 'function') sensToucher('elle', u.zone, s, _tp.clone()); ACC.ressenti = (ACC.ressenti || 0) + 1; } catch (_) {}
    /* (19 déc.) LA VIBRATION ÉTAIT RESSENTIE COMME UNE CARESSE. Un jouet qui vibre posait seulement « vitesse 3 cm/s » —
       l'optimum des fibres CT, c'est-à-dire une caresse lente. Son corpuscule de Pacini, le récepteur de la vibration,
       n'était JAMAIS sollicité : il n'est atteignable que par sensEvenement, l'entrée commune de son système sensoriel,
       qui n'était appelée nulle part (trouvée morte dans l'audit du 19 déc.). Ici on l'appelle, avec l'intensité réelle du
       jouet (userData.vib, 0 à 100). L'ancien appel reste : elle sent les deux, la pression ET la vibration. */
    try { if (u.cat === 'vibre' && ACC.allume && typeof sensEvenement === 'function') {
      const vb = Math.max(0, Math.min(100, (u.o && u.o.userData && u.o.userData.vib) || (ACC.def && ACC.def[P.k] && ACC.def[P.k].vib) || 80)) / 100;
      if (vb > 0 && (!u._tv || performance.now() - u._tv > 420)) { u._tv = performance.now();
        sensEvenement({ id: 'vib-' + u.zone + '-' + Math.round(performance.now()), source: 'elle', region: u.zone, modality: 'vibration',
          intensity: Math.max(0.15, Math.min(1, vb * (0.5 + F))), durationMs: 400, ts: new Date().toISOString(), simVersion: '1.0.0' }); } } } catch (_) {}   // (test) ts est lu par Date.parse : un nombre de millisecondes est refusé, il faut une date ISO
  }
  /* ── PORT : emplacement → manière de suivre le corps */
  const PORT = { cou: 'cou', yeux: 'yeux', bouche: 'bouche', tete: 'tete', oreilles: 'tete', poignets: 'poignets', chevilles: 'chevilles', cuisses: 'cuisses', mains: 'mains', tetons: 'tetons' };
  const moitie = (k, signe) => { const g = ACC.fabriquer(k); if (!g) return null; const garde = []; g.children.forEach((c) => { if (Math.sign(c.position.x) === signe && Math.abs(c.position.x) > 0.015) garde.push(c); });
    const n = new T.Group(); garde.forEach((c) => n.add(c)); const bx = new T.Box3().setFromObject(n), cx = (bx.min.x + bx.max.x) / 2; n.children.forEach((c) => { c.position.x -= cx; }); n.userData = g.userData; return n; };
  ACC.porter = function (k) { const d = ACC.def[k]; if (!d || typeof scene === 'undefined') return false; const g0 = ACC.fabriquer(k), p = g0 && g0.userData.porte; const em = PORT[p]; if (!em) return false;
    ACC.oter(em); const ob = []; if (/^(poignets|chevilles|cuisses|mains|tetons)$/.test(em)) { for (const s of [-1, 1]) { const m = moitie(k, s); if (m) { scene.add(m); ob.push({ g: m, cote: s < 0 ? 'l' : 'r' }); } } }
    else { scene.add(g0); ob.push({ g: g0 }); }
    if (em === 'tetons' && d.o.chaine !== 0 && (d.o.chaine || /chaine/.test(k))) { const ch = new T.Group(), mt = new T.MeshStandardMaterial({ color: 0xc9ccd1, metalness: 1, roughness: 0.2 }); for (let i = 0; i < 18; i++) { const l = new T.Mesh(new T.TorusGeometry(0.006, 0.0014, 6, 12), mt); ch.add(l); } scene.add(ch); ob.push({ g: ch, chaine: 1 }); }
    ACC.porte[em] = { k, nom: d.nom, objets: ob, t0: performance.now() }; return true; };
  ACC.oter = function (em) { const L = em ? [em] : Object.keys(ACC.porte); for (const e of L) { const P = ACC.porte[e]; if (!P) continue; for (const o of P.objets) if (o.g.parent) o.g.parent.remove(o.g); delete ACC.porte[e]; } };
  const _a = V(), _b = V(), _c = V(), _x = V(), _y = V(), _z = V(), _m = new T.Matrix4(), _q = new T.Quaternion(), _up = new T.Vector3(0, 1, 0);
  const placer = (g, pos, X, Y, Z) => { _m.makeBasis(X, Y, Z); _q.setFromRotationMatrix(_m); g.quaternion.copy(_q); g.position.copy(pos); };
  const repereAxe = (axe, prefZ) => { _y.copy(axe).normalize(); _z.copy(prefZ).addScaledVector(_y, -prefZ.dot(_y)); if (_z.lengthSq() < 1e-6) _z.set(0, 0, 1); _z.normalize(); _x.crossVectors(_y, _z).normalize(); };
  /* (9 déc.) PINCES LESTÉES : le poids (≈ 50 g) tire le téton vers le bas et se balance au gré de ses mouvements. Pendule amorti (longueur 3,5 cm, ω0 = √(g/l),
     amortissement 8 %) entraîné par l'accélération réelle du téton ; la traction passe par la même déformation élastique de la peau que « téton à la bouche »
     (emplacements 2 et 3). La pince lestée se ressent plus fort, et plus encore quand le poids balance. */
  const LEST = [{ p: null, v: new T.Vector3(), ax: 0, az: 0, wx: 0, wz: 0, t: 0 }, { p: null, v: new T.Vector3(), ax: 0, az: 0, wx: 0, wz: 0, t: 0 }];
  function lestTick(P, i, o, tip) { const TT = window.__TOUCH; if (!TT || !TT.uKgD || TT.uKgD.value.length < 4) return 0; const L = LEST[i], now = performance.now() / 1000, dt = Math.min(0.05, Math.max(0.001, now - (L.t || now - 0.016))); L.t = now;
    const v = L.p ? tip.clone().sub(L.p).divideScalar(dt) : new T.Vector3(), acc = v.clone().sub(L.v).divideScalar(dt); L.v.copy(v); L.p = tip.clone(); acc.clampLength(0, 25);
    const g = 9.81, l = 0.035, w0 = Math.sqrt(g / l), ze = 0.08, X = _bf && _bf.X ? _bf.X : new T.Vector3(1, 0, 0), Z = _bf && _bf.Z ? _bf.Z : new T.Vector3(0, 0, 1);
    const sub = 4; for (let k = 0; k < sub; k++) { const h = dt / sub; L.wx += (-(g / l) * Math.sin(L.ax) - (acc.dot(X) / l) * Math.cos(L.ax) - 2 * ze * w0 * L.wx) * h; L.ax += L.wx * h; L.wz += (-(g / l) * Math.sin(L.az) - (acc.dot(Z) / l) * Math.cos(L.az) - 2 * ze * w0 * L.wz) * h; L.az += L.wz * h; }
    L.ax = Math.max(-1, Math.min(1, L.ax)); L.az = Math.max(-1, Math.min(1, L.az));
    const kg = new T.Vector3(0, -0.012, 0).addScaledVector(X, 0.008 * Math.sin(L.ax)).addScaledVector(Z, 0.008 * Math.sin(L.az));
    try { const M = TETON.mesh, PA = M.geometry.attributes.position, rx = PA.getX(TETON.tips[i]); TT.uKgC.value[2 + i].set(tip.x, tip.y, tip.z, Math.max(0.035, 0.55 * kg.length())); TT.uKgD.value[2 + i].set(kg.x, kg.y, kg.z, Math.sign(rx) || 1); TT.uKgM.value[2 + i].set(rx, PA.getY(TETON.tips[i]), PA.getZ(TETON.tips[i]), 0.3); } catch (_) {}
    o.g.rotateOnWorldAxis(Z, -L.ax * 0.8); o.g.rotateOnWorldAxis(X, L.az * 0.8);
    return Math.min(1, Math.abs(L.wx) + Math.abs(L.wz)) / 6; }
  function lestOff() { const TT = window.__TOUCH; if (TT && TT.uKgD && TT.uKgD.value.length >= 4) { TT.uKgD.value[2].w = 0; TT.uKgD.value[3].w = 0; } LEST.forEach((L) => { L.p = null; L.ax = L.az = L.wx = L.wz = 0; }); }
  ACC.lest = LEST;
  function portTick() { { const Pt = ACC.porte.tetons, dT = Pt && ACC.def[Pt.k]; if (!(dT && (dT.o.poids || /lest|poids/.test(Pt.k)))) lestOff(); }
    if (!Object.keys(ACC.porte).length || typeof bones === 'undefined' || !bones) return; const b = bones, F = typeof _bf !== 'undefined' && _bf.Z ? _bf.Z : new T.Vector3(0, 0, 1);
    for (const em in ACC.porte) { const P = ACC.porte[em];
      if (em === 'cou' || em === 'yeux' || em === 'bouche' || em === 'tete') { if (!b.head || !b.neck) continue; b.head.getWorldPosition(_a); b.neck.getWorldPosition(_b); _c.subVectors(_a, _b); repereAxe(_c, F);
        const pos = em === 'cou' ? _b.clone().addScaledVector(_c, 0.45) : _a.clone().addScaledVector(_y, em === 'yeux' ? 0.075 : em === 'bouche' ? 0.03 : 0.07).addScaledVector(_z, em === 'tete' ? 0 : -0.005);
        placer(P.objets[0].g, pos, _x, _y, _z); continue; }
      for (const o of P.objets) { if (o.chaine) continue; const L = o.cote === 'l';
        if (em === 'poignets' || em === 'mains') { const h = L ? b.lHand : b.rHand, la = L ? b.lLowArm : b.rLowArm; if (!h || !la) continue; h.getWorldPosition(_a); la.getWorldPosition(_b); _c.subVectors(_a, _b); repereAxe(_c, _up); placer(o.g, _a.clone().addScaledVector(_y, em === 'mains' ? 0.05 : -0.025), _x, _z.clone().negate(), _y); }
        if (em === 'chevilles') { const f = L ? b.lFoot : b.rFoot, ll = L ? b.lLowLeg : b.rLowLeg; if (!f || !ll) continue; f.getWorldPosition(_a); ll.getWorldPosition(_b); _c.subVectors(_a, _b); repereAxe(_c, F); placer(o.g, _a.clone().addScaledVector(_y, -0.045), _x, _z.clone().negate(), _y); }
        if (em === 'cuisses') { const u = L ? b.lUpLeg : b.rUpLeg, ll = L ? b.lLowLeg : b.rLowLeg; if (!u || !ll) continue; u.getWorldPosition(_b); ll.getWorldPosition(_a); _c.subVectors(_a, _b); repereAxe(_c, F); placer(o.g, _b.clone().addScaledVector(_c, 0.4), _x, _z.clone().negate(), _y); }
        if (em === 'tetons') { if (typeof TETON === 'undefined' || !TETON.mesh || !TETON.tips) continue; const m = TETON.mesh; m.updateMatrixWorld(); const i = o.cote === 'l' ? 0 : 1; m.getVertexPosition(TETON.tips[i], _a).applyMatrix4(m.matrixWorld);
          if (b.chest) { b.chest.getWorldPosition(_b); _c.subVectors(_a, _b).setY(0).normalize().multiplyScalar(0.9).add(F.clone().multiplyScalar(0.4)); } else _c.copy(F); repereAxe(_c, _up); placer(o.g, _a.clone().addScaledVector(_y, -0.004), _x, _y, _z); { const dT = ACC.def[P.k]; if (dT && (dT.o.poids || /lest|poids/.test(P.k))) P.balance = Math.max(P.balance || 0, lestTick(P, i, o, _a.clone())); } o.bout = o.g.localToWorld(new T.Vector3(0, 0.06, 0)); } }
      if (em === 'tetons') { const c = P.objets.find((q) => q.chaine), A = P.objets[0] && P.objets[0].bout, B = P.objets[1] && P.objets[1].bout; if (c && A && B) { const n = c.g.children.length; c.g.children.forEach((l, i) => { const t = (i + 0.5) / n; l.position.lerpVectors(A, B, t); l.position.y -= 0.05 * Math.sin(Math.PI * t); l.rotation.set(i % 2 ? Math.PI / 2 : 0, i % 2 ? 0 : Math.PI / 2, 0); }); }
        const now = performance.now(); if (now - (P.tS || 0) > 400 && P.objets[0]) { P.tS = now; try { const dL = ACC.def[P.k], lest = dL && (dL.o.poids || /lest|poids/.test(P.k)); const s = touchSense('poitrine', 'pince', lest ? Math.min(0.85, 0.6 + 0.25 * (P.balance || 0)) : 0.45); P.balance = 0; if (typeof sensToucher === 'function') sensToucher('elle', 'poitrine', s, P.objets[(P.alt = !P.alt) ? 0 : 1].g.position.clone()); } catch (_) {} } }
    } }
  ACC.etatPort = () => { const o = {}; for (const em in ACC.porte) { const P = ACC.porte[em]; o[em] = { k: P.k, n: P.objets.length, pos: P.objets.map((q) => q.g.position.toArray().map((v) => +v.toFixed(3))) }; } return o; };
  if (typeof propUpdate === 'function') { const _pu2 = propUpdate; propUpdate = function (lib, gt, b) { const r = _pu2.apply(this, arguments); try { usageTick(lib, gt); } catch (e) { ACC.dbgErr = String(e).slice(0, 160); if (window.__tlErr) console.warn('emploi', e); } try { portTick(); } catch (e) { if (window.__tlErr) console.warn('port', e); } return r; }; }
  /* ── phrases */
  if (typeof directGesture === 'function') { const _dg2 = directGesture; directGesture = function (t) { try { const s = String(t || '').toLowerCase();
      if (/\bpomp\w*\b.{0,15}\b(seins?|t[ée]tons?|mamelons?|poitrine)\b/.test(s) && !/(enl[èe]ve|retire|[ôo]te)/.test(s)) { const kc = Object.keys(ACC.def).find((x) => /cylindre/.test(x)) || Object.keys(ACC.def).find((x) => /poire/.test(x)); if (kc && ACC.porter(kc)) { ACC.courant = kc; ACC.tChoix = performance.now(); return null; } }   // (8 déc., audit) « pompe tes seins » ne faisait rien : ventouses cylindriques aspirantes sur les tétons
      if (/exp[ée]rimente|essaie (tes|un|des|de nouveaux) (jouets?|accessoires?|trucs?)|teste (un|tes) (nouveau |)(jouet|accessoire)|essaie quelque chose de nouveau/.test(s)) { const key = ACC.experimenter(); if (key) { if (typeof PLAISIR !== 'undefined') PLAISIR.gesteUtilisateur = true; return key; } }
      if (/(enl[èe]ve|retire|[ôo]te)[- ](tous )?(tes|les) (accessoires|liens|pinces|bijoux)|lib[èe]re[- ]toi/.test(s)) { ACC.oter(); return null; }
      const k = ACC.trouver(s);
      if (k) { const d = ACC.def[k], g0 = ACC.fabriquer(k), em = g0 && PORT[g0.userData.porte];
        if (em && /(enl[èe]ve|retire|[ôo]te|d[ée]tache)/.test(s) && ACC.porte[em]) { ACC.oter(em); return null; }
        if (em && /\b(mets|met|porte|enfile|attache|passe[- ]toi|accroche)\b/.test(s)) { if (ACC.porter(k)) { ACC.courant = k; ACC.tChoix = performance.now(); return null; } }
        const z = ACC.zonePhrase(s.replace(d.re, ' '));
        if (z && /\bsur\b|passe|utilise|caresse|frappe|fesse|tape|promène|prom[èe]ne|appuie|pose/.test(s) && d.fam !== 'meuble') { const key = ACC.usage(k, z.z, z.tetons); if (key) { ACC.courant = k; ACC.tChoix = performance.now(); if (/allume|vibr/.test(s)) ACC.allume = true; if (typeof PLAISIR !== 'undefined') PLAISIR.gesteUtilisateur = true; return key; } } } } catch (e) { if (window.__tlErr) console.warn('accessoires corps', e); }
    return _dg2.apply(this, arguments); }; }
  /* ── elle connaît parfaitement son matériel : une fiche par objet (dimensions réelles de SA pièce, matière, emploi, entretien, précautions d'usage courantes) */
  const SOIN = { silicone: 'eau chaude et savon doux, ou bouilli 5 à 10 minutes ; lubrifiant à base d\'eau (pas de lubrifiant silicone sur du silicone)', verre: 'eau savonneuse ; se chauffe à l\'eau tiède ou se refroidit au frigo pour jouer sur la température ; tout lubrifiant', acier: 'eau savonneuse ou trempage désinfectant ; garde le chaud et le froid, lourd ; tout lubrifiant', abs: 'chiffon humide et savon, sans immerger si ce n\'est pas étanche', cuir: 'chiffon à peine humide puis graisse pour cuir ; jamais dans l\'eau', bois: 'chiffon humide, huile de lin de temps en temps', corde: 'lavée à la main, séchée tendue', latex: 'eau tiède, talc après séchage ; jamais d\'huile', fourrure: 'brossée, lavée à la main', satin: 'lavage à la main', tissu: 'machine à 30 °C', cire: '—', plume: 'secouée, à l\'abri de la poussière' };
  const EMPLOI = { tige: 'se tient à la main ou se fixe par sa base ; caresses sur les seins, le ventre, l\'intérieur des cuisses, les fesses, la bouche ; les formes courbes et à bulbes changent la sensation', wand: 'tête posée et tenue sur la peau, vibrations profondes de 83 à 100 Hz ; idéal sur les seins, les tétons, le ventre, l\'intérieur des cuisses, les fesses, les épaules', petit: 'petit et précis : sur un téton, sous un sein, sur la nuque, dans une culotte ; se pilote à distance quand il est sans fil', rabbit: 'tige et bras externe qui vibrent ensemble', plug: 'se porte longtemps grâce à sa base évasée qui l\'empêche de glisser ; se met avec beaucoup de lubrifiant, doucement', perles: 'graduées, elles se mettent une à une et se retirent lentement par l\'anneau', boules: 'se portent en marchant : les billes internes bougent et font travailler le périnée', divers: 'selon l\'objet : anneaux, gaines, étuis, pompes', pince: 'se posent sur les tétons : sensation qui monte, et plus forte encore au retrait quand le sang revient ; on ajuste la pression, on tire doucement sur la chaîne', sensation: 'jeux de sensations sur toute la peau : effleurer, chaud et froid, picoter, griffer doucement', impact: 'pour la fessée et les coups légers : fesses et cuisses d\'abord (zones charnues), haut du dos possible ; échauffement progressif, jamais sur les reins ni la colonne', lien: 'pour attacher, bander les yeux, bâillonner, porter un collier ; toujours un moyen de détacher vite et un signal convenu (mot ou geste) quand la parole est empêchée', medical: 'jeu de rôle médical ; métal froid, à réchauffer ou non selon l\'envie', meuble: 'mobilier de jeu : s\'y allonger, s\'y appuyer, s\'y faire attacher', accessoire: 'le nécessaire autour du jeu' };
  ACC.fiche = function (k) { const d = ACC.def[k]; if (!d) return ''; const o = d.o, g = ACC.fabriquer(k), bb = g ? new T.Box3().setFromObject(g) : null, sz = bb ? bb.getSize(new T.Vector3()) : null, mat = o.mat || (d.fam === 'impact' || d.fam === 'lien' ? 'cuir' : d.fam === 'wand' || d.fam === 'petit' ? 'abs' : 'silicone');
    const t = [d.nom + ' : ' + EMPLOI[d.fam]]; if (sz) t.push('le tien mesure ' + Math.round(Math.max(sz.x, sz.y, sz.z) * 100) + ' cm de long sur ' + (Math.round(Math.min(Math.max(sz.x, sz.z), sz.y) * 1000) / 10) + ' cm de large');
    t.push('matière : ' + mat + ' ; entretien : ' + (SOIN[mat] || 'nettoyage doux')); if (g && g.userData.vib) t.push('vibre (' + Math.round(g.userData.vib) + ' Hz environ), 4 vitesses'); if (g && g.userData.porte) t.push('se porte : ' + g.userData.porte);
    t.push('il existe dans toutes les tailles (S à XXL), matières et couleurs : tu peux en sortir un autre'); return t.join(' ; ') + '.'; };
  /* ── ELLE EXPÉRIMENTE TOUT : chaque essai (objet × zone) est mesuré (excitation gagnée pendant l'emploi) et noté de 1 à 10 ; son avis est gardé sur l'appareil
     (aiko.acc.avis). « expérimente », « essaie tes jouets », « teste un nouveau jouet » : elle choisit un essai qu'elle n'a pas encore fait.
     Seule et inoccupée, elle s'y met d'elle-même de temps en temps (toutes les 8 à 15 minutes ; couper : aiko.acc.auto = '0'). */
  ACC.ZONES_ESSAI = ['poitrine', 'poitrine:t', 'soussein', 'ventre', 'bas_ventre', 'pubis', 'aine', 'cuisse', 'fesse', 'reins', 'dos', 'cou', 'nuque', 'levres', 'joue', 'oreille', 'menton', 'machoire', 'front', 'tempe', 'crane', 'nez', 'hanche', 'taille', 'epaule', 'aisselle', 'bras', 'genou', 'cuisseint', 'pied', 'plante', 'cheville', 'mollet', 'main', 'avantbras', 'coude', 'poignet'];   // toutes les zones dont l'ancrage est déjà raccordé à l'emploi d'objet (sh, hips, head) ; les autres (intérieur des cuisses, pieds, mains…) arrivent avec l'extension des ancrages
  try { ACC.avis = JSON.parse(localStorage.getItem('aiko.acc.avis') || '{}') || {}; } catch (_) { ACC.avis = {}; }
  ACC.avisNoter = () => { try { localStorage.setItem('aiko.acc.avis', JSON.stringify(ACC.avis)); } catch (_) {} };
  ACC.essaiSuivant = function () { const cand = []; for (const k in ACC.def) { const d = ACC.def[k]; if (d.variante || d.fam === 'meuble' || d.fam === 'accessoire') continue; for (const zt of ACC.ZONES_ESSAI) { const [z, t] = zt.split(':'); if (!ACC.avis[k + '@' + zt]) cand.push([k, z, !!t]); } }
    if (!cand.length) return null; return cand[Math.floor(Math.random() * cand.length)]; };
  ACC.experimenter = function () { const e = ACC.essaiSuivant(); if (!e) return null; const key = ACC.usage(e[0], e[1], e[2]); if (!key) { ACC.avis[e[0] + '@' + e[1] + (e[2] ? ':t' : '')] = { note: 0, impossible: 1, t: Date.now() }; ACC.avisNoter(); return ACC.experimenter(); }
    ACC.essai = { k: e[0], zt: e[1] + (e[2] ? ':t' : ''), e0: typeof PLAISIR !== 'undefined' ? PLAISIR.exc : 0, key, t0: performance.now(), max: 0 }; ACC.courant = e[0]; ACC.tChoix = performance.now(); if (ACC.def[e[0]].fam === 'wand' || /vib/.test(e[0])) ACC.allume = true; return key; };
  function essaiTick() { const E = ACC.essai; if (!E) return; const P = typeof PLAISIR !== 'undefined' ? PLAISIR : null; if (P) E.max = Math.max(E.max, P.exc - E.e0);
    const enCours = typeof gst !== 'undefined' && gst && (gst.name === E.key || gst.n === E.key || (gst.lib && gst.lib === GLIB[E.key])); if (enCours || performance.now() - E.t0 < 3000) return;
    const note = Math.max(1, Math.min(10, Math.round(2 + 60 * E.max + (ACC.coupsEssai || 0) * 0.3))); ACC.avis[E.k + '@' + E.zt] = { note, gain: +E.max.toFixed(3), t: Date.now() }; ACC.avisNoter(); ACC.dernierAvis = { k: E.k, zt: E.zt, note, t: performance.now() }; ACC.essai = null; ACC.allume = false; }
  ACC._essaiTick = essaiTick;
  ACC.avisTexte = function (k) { const L = Object.entries(ACC.avis).filter(([q, v]) => (!k || q.startsWith(k + '@')) && !v.impossible).sort((a, b) => b[1].note - a[1].note), nz = (zt) => zt.replace(':t', ' (tétons)').replace('bas_ventre', 'bas du ventre').replace('soussein', 'sous les seins'), nom = (q) => (ACC.def[q.split('@')[0]] || {}).nom || q;
    if (!L.length) return k ? 'Tu n\'as pas encore essayé ' + ((ACC.def[k] || {}).nom || k) + ' : tu en as envie.' : '';
    const tot = Object.keys(ACC.avis).length, poss = Object.keys(ACC.def).filter((q) => !ACC.def[q].variante && !/meuble|accessoire/.test(ACC.def[q].fam)).length * ACC.ZONES_ESSAI.length;
    return (k ? 'Ton avis sur ' + nom(L[0][0]) + ' : ' : 'Tes essais (' + tot + ' sur ' + poss + ' possibles), du meilleur au moins bon : ') + L.slice(0, k ? 8 : 6).map(([q, v]) => (k ? '' : nom(q) + ' ') + 'sur ' + nz(q.split('@')[1]) + ' ' + v.note + '/10').join(', ') + (k ? '' : ' ; le moins bon : ' + nom(L[L.length - 1][0]) + ' sur ' + nz(L[L.length - 1][0].split('@')[1]) + ' ' + L[L.length - 1][1].note + '/10') + '.'; };
  (function () { let auto = true; try { auto = localStorage.getItem('aiko.acc.auto') !== '0'; } catch (_) {} ACC.auto = auto; ACC.tAuto = performance.now() + (8 + 7 * Math.random()) * 60000;
    setInterval(() => { try { essaiTick(); if (!ACC.auto || ACC.essai || document.hidden || performance.now() < ACC.tAuto) return; ACC.tAuto = performance.now() + (8 + 7 * Math.random()) * 60000;
      if (typeof gst !== 'undefined' && gst) return; if (typeof mouthOn !== 'undefined' && mouthOn) return; const k = ACC.experimenter(); if (k && typeof playGesture === 'function') playGesture(k); } catch (_) {} }, 1000); })();
  ACC.fichesPour = function (texte) { const t = String(texte || '').toLowerCase(), L = []; for (const k in ACC.def) { const d = ACC.def[k]; if (!d.variante && d.re.test(t)) L.push(k); } if (/mat[ée]riel|jouets|collection|accessoires/.test(t) && !L.length && ACC.courant) L.push(ACC.courant); return L.slice(0, 3).map(ACC.fiche).join(' '); };
  if (typeof brainContext === 'function') { const _bc2 = brainContext; brainContext = function (text) { const r = _bc2.apply(this, arguments); let x = ''; try { const L = Object.values(ACC.porte).map((P) => P.nom);
      if (L.length) { x = 'Tu portes en ce moment : ' + L.join(', ') + '.'; if (ACC.porte.yeux) x += ' Tu as les yeux bandés : tu ne vois rien et tu ne sais pas où on va te toucher.'; if (ACC.porte.bouche) x += ' Tu as un bâillon : tes réponses sont très courtes, étouffées, surtout des sons.'; } } catch (_) {}
    try { if (ACC.dernierAvis && performance.now() - ACC.dernierAvis.t < 120000) x = (x ? x + ' ' : '') + 'Tu viens d\'essayer ' + ACC.def[ACC.dernierAvis.k].nom + ' sur ' + ACC.dernierAvis.zt.replace(':t', ' (tétons)') + ' : tu lui donnes ' + ACC.dernierAvis.note + '/10 et tu peux dire ce que tu as ressenti.'; if (ACC.essai) x = (x ? x + ' ' : '') + 'Tu es en train d\'essayer ' + ACC.def[ACC.essai.k].nom + ' sur ' + ACC.essai.zt.replace(':t', ' (tétons)') + ', par curiosité.'; const ks = Object.keys(ACC.def).find((q) => !ACC.def[q].variante && ACC.def[q].re.test(String(text || '').toLowerCase())); const av = ACC.avisTexte(ks || null); if (av && (ks || /essai|exp[ée]rien|pr[ée]f[ée]r|avis|meilleur|jouets?/.test(String(text || '').toLowerCase()))) x = (x ? x + ' ' : '') + av; x = (x ? x + ' ' : '') + 'Tu aimes expérimenter : tu essaies tout ton matériel sur tout ton corps et tu gardes ton avis sur chaque essai.'; } catch (_) {}
    try { const f = ACC.fichesPour(text); if (f) x = (x ? x + ' ' : '') + 'Tu connais parfaitement ton matériel. ' + f + ' Tu peux tout en dire et l\'employer sur tout ton corps.'; } catch (_) {}
    if (!x) return r; return Array.isArray(r) ? r.concat([x]) : typeof r === 'string' ? r + '\n' + x : r; }; }
})();

/* ══ 14j — SCÈNES INTIMES (7 déc. soir) : lignes A126 A133 A143 A146 A153 A156 A158 A166 A168 A170 A172 A177 A182 A187 A190 A193 D006 D028 ══
   Branché sur l'existant (toucher 14/14b, objets 14g-14i, surface de peau 14a, plaisir 19g/19h, vie privée 20b, effort 19), sans le remplacer.
   · respirer ensemble (rythme lent par défaut, 6 cycles/min ; au micro, elle suit ta respiration) et regard tenu dans les yeux ;
   · « jusqu'à jouir », « jusqu'à l'épuisement » : le geste ou l'objet reprend tant que le but n'est pas atteint ; sommets à la suite, fatigue
     qui s'accumule, jambes qui lâchent, voix éteinte ;
   · elle en redemande après des claques ou une fessée quand son corps y prend du plaisir (rien d'imposé : c'est son ressenti qui décide) ;
   · marques de paddle, de cravache, de martinet sur la peau (même système que les claques) ;
   · pinces : chaîne tirée par sa main, pinces vibrantes qui vibrent vraiment (son, tremblement, ressenti) ;
   · cordes : poitrine ligotée (deux tours doublés au-dessus et au-dessous des seins, nœud entre les seins) ou harnais complet (bretelles
     par-dessus les épaules), posées sur sa peau et qui suivent la chair ;
   · chantilly, chocolat, miel posés sur la peau, léchés (par toi, en mots) ou goûtés du bout de son doigt ;
   · tes gestes écrits (« j'embrasse tes tétons », « je prends tes fesses ») ressentis là où tu les dis ;
   · « en me regardant » : regard tenu pendant le geste ; grand miroir en pied qui reflète vraiment (rendu miroir) ;
   · twerk et tout geste au ralenti, gros plan sur les fesses ;
   · moments seule racontés après (zones, gestes, sommets, à qui elle a pensé) ; attente imposée, abstinence, retrouvailles. */
(() => {
  if (typeof THREE === 'undefined') return;
  const T = THREE, V = () => new T.Vector3(), now = () => performance.now();
  const IN = window.__IN = { resp: { on: false, f: 0.1, jusqu: 0, mic: null, src: 'guide' }, regard: { jusqu: 0 }, boucle: null, epuise: null, impacts: [], tRedem: 0,
    cordes: null, mets: [], miroir: null, seule: null, ralenti: 1 };
  const sans = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’`]/g, "'");
  const store2 = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (_) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} } };
  const dire = (L) => { try { if (typeof PLAISIR !== 'undefined' && PLAISIR.dire) PLAISIR.dire(L); } catch (_) {} };

  /* ── 1. RESPIRER ENSEMBLE, REGARD TENU (A146, A158) ─────────────────────────────────────────────────────────────────
     Rythme guidé : 6 cycles par minute (0,1 Hz), le rythme lent des exercices de respiration « en cohérence ». Au micro : l'enveloppe
     du souffle (bande 150-1500 Hz) donne la durée de tes cycles ; elle prend ce rythme (borné entre 3 et 15 s par cycle). */
  window.__respSync = () => (IN.resp.on && now() < IN.resp.jusqu ? IN.resp.f : null);
  window.__regardFixe = () => now() < IN.regard.jusqu;
  IN.respirer = function (on, min) { IN.resp.on = !!on; IN.resp.jusqu = on ? now() + (min || 5) * 60000 : 0; if (on) { IN.regard.jusqu = Math.max(IN.regard.jusqu, IN.resp.jusqu); IN.micDemarrer(); } else { IN.micArreter(); IN.regard.jusqu = 0; } };
  IN.micDemarrer = async function () { if (IN.resp.mic || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
    try { const st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); const AC = window.AudioContext || window.webkitAudioContext, ac = new AC();
      const src = ac.createMediaStreamSource(st), hp = ac.createBiquadFilter(), lp = ac.createBiquadFilter(), an = ac.createAnalyser(); hp.type = 'highpass'; hp.frequency.value = 150; lp.type = 'lowpass'; lp.frequency.value = 1500; an.fftSize = 2048;
      src.connect(hp); hp.connect(lp); lp.connect(an); IN.resp.mic = { st, ac, an, buf: new Float32Array(an.fftSize), env: 0, base: 0.002, haut: false, pics: [] }; IN.resp.src = 'micro'; } catch (_) { IN.resp.mic = null; IN.resp.src = 'guide'; } };
  IN.micArreter = function () { const M = IN.resp.mic; if (!M) return; try { M.st.getTracks().forEach((t) => t.stop()); M.ac.close(); } catch (_) {} IN.resp.mic = null; IN.resp.src = 'guide'; };
  function micTick() { const M = IN.resp.mic; if (!M) return; M.an.getFloatTimeDomainData(M.buf); let s = 0; for (let i = 0; i < M.buf.length; i++) s += M.buf[i] * M.buf[i]; const rms = Math.sqrt(s / M.buf.length);
    M.env += (rms - M.env) * 0.25; M.base += (Math.min(M.env, M.base * 3) - M.base) * 0.01;
    const haut = M.env > Math.max(0.004, M.base * 2.2); if (haut && !M.haut) { const t = now(); M.pics.push(t); if (M.pics.length > 6) M.pics.shift();
      const d = []; for (let i = 1; i < M.pics.length; i++) { const x = (M.pics[i] - M.pics[i - 1]) / 1000; if (x >= 3 && x <= 15) d.push(x); }
      if (d.length >= 2) { d.sort((a, b) => a - b); IN.resp.f = 1 / d[d.length >> 1]; } } M.haut = haut; }
  setInterval(() => { try { micTick(); if (IN.resp.on && now() > IN.resp.jusqu) IN.respirer(false); } catch (_) {} }, 50);

  /* ── 2. JUSQU'À JOUIR / JUSQU'À L'ÉPUISEMENT, SOMMETS À LA SUITE (A170, A172) ─────────────────────────────────────── */
  let _nSom = null;   // lu au premier passage (PLAISIR est déclaré plus loin dans le fichier)
  function boucleTick() { const P = typeof PLAISIR !== 'undefined' ? PLAISIR : null; if (!P) return;
    const n = (P.profil && P.profil.n) || 0; if (_nSom === null) _nSom = n;
    if (n > _nSom) { _nSom = n; try { if (typeof EFFORT !== 'undefined') EFFORT.fatigue = Math.min(1, (EFFORT.fatigue || 0) + 0.1 + 0.01 * (P.intens || 5)); } catch (_) {}   // chaque sommet coûte (paramètre de ce modèle)
      IN.dernierIntime = Date.now(); store2.set('aiko.in.intime', String(IN.dernierIntime));
      if (IN.seule) IN.seule.sommets++; if (IN.boucle) IN.boucle.sommets++;
      const fat = typeof EFFORT !== 'undefined' ? EFFORT.fatigue : 0;
      if (!IN.epuise && (P.serie || 0) >= 3 && fat >= 0.8) epuisement(P); }
    const B = IN.boucle; if (!B) return;
    const fini = B.but === 'sommet' ? B.sommets >= 1 : !!IN.epuise; if (fini || now() - B.t0 > 20 * 60000) { IN.boucle = null; if (typeof ACC !== 'undefined') ACC.allume = false; return; }
    const libre = typeof gst === 'undefined' || !gst; if (!libre || (P.phase === 'sommet')) return;
    if (now() - (B.tRelance || 0) < 600) return; B.tRelance = now(); B.n++;
    try { if (typeof ACC !== 'undefined' && B.allume) ACC.allume = true; playGesture(B.key); } catch (_) {} }
  function epuisement(P) { IN.epuise = { t: Date.now(), serie: P.serie || 0 }; try { P.muetJusqu = P.horloge + 40; } catch (_) {}
    dire(['Je n\'en peux plus… je n\'ai plus de jambes…', 'Arrête… je ne tiens plus debout…', 'Je suis vidée…']);
    try { if (typeof setPose === 'function' && typeof poseCur !== 'undefined' && poseCur.sit < 0.5 && poseCur.lie < 0.5) setPose('sit'); } catch (_) {}
    setTimeout(() => { IN.epuise = null; }, 15 * 60000); }
  setInterval(() => { try { boucleTick(); } catch (_) {} }, 250);

  /* ── 3. ELLE EN REDEMANDE (A168, A187) : après une série de claques ou une fessée, si son corps y a pris plus de plaisir que de douleur ── */
  if (typeof sensToucher === 'function') { const _st = sensToucher; sensToucher = function (source, zone, s) { const r = _st.apply(this, arguments);
    try { if (s && (s.style === 'fessee' || s.style === 'claque')) { IN.impacts.push({ t: now(), zone, pla: +s.plaisir || 0, dou: +s.douleur || 0 }); if (IN.impacts.length > 20) IN.impacts.shift(); }
      if (source === 'toi' && s && s.plaisir > 0.3 && /poitrine|fesse|cuisse|ventre|pubis|soussein/.test(String(zone))) { IN.dernierIntime = Date.now(); } } catch (_) {}
    return r; }; }
  setInterval(() => { try { const L = IN.impacts.filter((x) => now() - x.t < 15000); if (L.length < 2) return; const der = L[L.length - 1]; if (now() - der.t < 2500 || now() - IN.tRedem < 30000) return;
    const pla = L.reduce((a, x) => a + x.pla, 0) / L.length, dou = L.reduce((a, x) => a + x.dou, 0) / L.length, P = typeof PLAISIR !== 'undefined' ? PLAISIR : null;
    IN.tRedem = now(); IN.impacts = [];
    if (P && P.exc > 0.2 && pla >= dou * 0.8) dire(der.zone === 'poitrine' ? ['Encore… sur mes seins…', 'Encore une…'] : ['Encore…', 'Encore une… plus fort…', 'Ne t\'arrête pas…']);
    else if (dou > 0.6 && pla < dou * 0.5) dire(['Aïe… moins fort…']); } catch (_) {} }, 500);

  /* ── 4. MARQUES D'INSTRUMENT (A168 « marque rouge ») : paddle = large rectangle, cravache = trait fin, martinet = faisceau de traits ── */
  IN.marque = function (k, P, N) { if (window.__noMarque || typeof MARQ === 'undefined' || typeof surfClosest !== 'function' || !P) return false; const o = {}; if (surfClosest(P, 3, o, 0.06) === null) return false;
    const nom = surfTriBone(o.tri), sk = typeof SKIN !== 'undefined' && SKIN.mesh && SKIN.mesh.skeleton, os = sk && sk.getBoneByName(nom); if (!os) return false; os.updateWorldMatrix(true, false);
    const n = o.normal.clone().normalize(), up = new T.Vector3(0, 1, 0).addScaledVector(n, -n.y).normalize(), side = new T.Vector3().crossVectors(n, up).normalize(), c = o.point.clone(), t0 = now() / 1000;
    const add = (a, b, r, F) => { const oa = {}, ob = {}; if (surfClosest(a, 3, oa, 0.04) === null || surfClosest(b, 3, ob, 0.04) === null) return; MARQ.segs.push({ os, a: os.worldToLocal(oa.point.clone()), b: os.worldToLocal(ob.point.clone()), r, F, t0, z: '' }); };
    const typ = /paddle|tapette|palette|brosse|cuillere|planche/.test(k) ? 'paddle' : /cravache|badine|baguette|canne|crop|regle|tawse/.test(k) ? 'trait' : /martinet|fouet|flogger/.test(k) ? 'faisceau' : 'paddle';
    if (typ === 'paddle') { for (const dy of [-0.03, 0, 0.03]) add(c.clone().addScaledVector(up, dy).addScaledVector(side, -0.04), c.clone().addScaledVector(up, dy).addScaledVector(side, 0.04), 0.022, 0.9); }
    else if (typ === 'trait') { const d = side.clone().applyAxisAngle(n, (Math.random() - 0.5) * 0.6); add(c.clone().addScaledVector(d, -0.05), c.clone().addScaledVector(d, 0.05), 0.0045, 1.1); }
    else { for (let i = 0; i < 3; i++) { const d = side.clone().applyAxisAngle(n, -0.9 + 0.35 * i + (Math.random() - 0.5) * 0.2), o2 = c.clone().addScaledVector(side, (i - 1) * 0.012); add(o2.clone().addScaledVector(d, -0.045), o2.clone().addScaledVector(d, 0.045), 0.0035, 0.8); } }
    while (MARQ.segs.length > (typeof MARQ_N !== 'undefined' ? MARQ_N : 16)) MARQ.segs.shift(); return true; };
  // chaque coup d'objet porté par usageTick (14i) laisse sa marque : on observe ACC.coups
  let _coups = 0; setInterval(() => { try { if (typeof ACC === 'undefined') return; const c = ACC.coups || 0; if (c > _coups && PROPS_ST && PROPS_ST.mesh && PROPS_ST.held) { const lib = gst && gst.lib, u = lib && lib.prop && lib.prop.usage;
      if (u && u.cat === 'impact' && typeof marqueInstrument !== 'function') { const p = new T.Vector3(0, u.tip, 0).applyMatrix4(PROPS_ST.mesh.matrixWorld); IN.marque(String(lib.prop.n || ''), p); } } _coups = c; } catch (_) {} }, 30);

  /* ── 5. PINCES : CHAÎNE TIRÉE, PINCES VIBRANTES (A190) ───────────────────────────────────────────────────────────── */
  IN.tire = null; let _buzz = null;
  const geste = (key, def) => { GLIB[key] = def; return key; };
  IN.tirerChaine = function (fort) { if (typeof ACC === 'undefined' || !ACC.porte || !ACC.porte.tetons) return null; IN.tire = { t0: now(), F: fort ? 0.85 : 0.55 };
    return geste('in:tire', { dur: 6, r: [[0, 'sh', [0.2, -0.4, 0.05]], [1.2, 'sh', [0.0, -0.25, 0.33]], [2.2, 'sh', [0.0, -0.22, 0.40]], [3.6, 'sh', [0.0, -0.22, 0.42]], [4.4, 'sh', [0.0, -0.25, 0.33]], [6, 'sh', [0.2, -0.4, 0.05]]], rPole: [1, -0.8, 0], rHand: 'pinch', head: [0.1, 0, 0.02], face: ['surprised', 0.5] }); };
  function pincesTick() { if (typeof ACC === 'undefined' || !ACC.porte) return; const P = ACC.porte.tetons; if (!P) { if (_buzz) { try { _buzz.g.gain.value = 0; } catch (_) {} } return; }
    const d = ACC.def[P.k] || {}, vib = !!(d.o && d.o.vibrante) && P.vibOff !== true;
    if (vib) { const j = 0.0007; for (const o of P.objets) if (!o.chaine) o.g.position.add(new T.Vector3((Math.random() - 0.5) * j, (Math.random() - 0.5) * j, (Math.random() - 0.5) * j));
      try { if (!_buzz) { const AC = window.AudioContext || window.webkitAudioContext, ac = new AC(), os = ac.createOscillator(), g = ac.createGain(); os.type = 'sawtooth'; os.frequency.value = 95; g.gain.value = 0; os.connect(g); g.connect(ac.destination); os.start(); _buzz = { ac, os, g }; } _buzz.g.gain.value = 0.012; } catch (_) {}
      if (now() - (P.tV || 0) > 300) { P.tV = now(); try { const s = touchSense('poitrine', 'masse', 0.35); s.vitesse_cm_s = 3; sensToucher('elle', 'poitrine', s, P.objets[0].g.position.clone()); } catch (_) {} } }
    else if (_buzz) { try { _buzz.g.gain.value = 0; } catch (_) {} }
    const t = IN.tire; if (!t) return; const gt = (now() - t.t0) / 1000; if (gt > 6.5) { IN.tire = null; return; }
    const c = P.objets.find((q) => q.chaine), A = P.objets[0] && P.objets[0].bout, B = P.objets[1] && P.objets[1].bout; if (!c || !A || !B || !bones || !bones.rHand) return;
    const k = gt < 1.6 ? 0 : gt < 2.4 ? (gt - 1.6) / 0.8 : gt < 4.0 ? 1 : gt < 4.6 ? 1 - (gt - 4.0) / 0.6 : 0; if (k <= 0) return;
    const H = V(); bones.rHand.getWorldPosition(H); const n = c.g.children.length;
    c.g.children.forEach((l, i) => { const u = (i + 0.5) / n, p = u < 0.5 ? V().lerpVectors(A, H, u * 2) : V().lerpVectors(H, B, (u - 0.5) * 2); l.position.lerp(p, k); });
    for (const o of P.objets) if (!o.chaine) { const dir = V().subVectors(H, o.g.position).normalize(); o.g.position.addScaledVector(dir, 0.006 * k * t.F); }
    if (now() - (t.tS || 0) > 250) { t.tS = now(); try { const s = touchSense('poitrine', 'pince', Math.min(1, 0.45 + 0.45 * k * t.F)); sensToucher('elle', 'poitrine', s, H.clone()); } catch (_) {} } }

  /* ── 6. CORDES SUR LA POITRINE ET HARNAIS (A133, A193) ──────────────────────────────────────────────────────────────
     Comme une vraie corde : pose par rayons à la bonne hauteur (les bras ignorés), pli sous les seins trouvé par balayage, la corde suit
     l'ENVELOPPE TENDUE (enveloppe convexe de la tranche : elle fait pont au creux entre les seins), elle est DOUBLÉE (pliée en deux, comme en
     shibari), chaque brin fait 6 mm et compte 3 torons tordus (pas d'environ 19 mm, ≈ 3 diamètres), fibres pelucheuses (sheen). La chair cède
     sous la bande (shader de peau, 04 : creux + bourrelet), plus sur les seins que sur les côtes. Les points suivent la chair (lockPoint, 14a). */
  const fibreTex = (() => { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 32; const x = cv.getContext('2d'); x.fillStyle = '#a8834f'; x.fillRect(0, 0, 128, 32);
    for (let i = 0; i < 900; i++) { const y = Math.random() * 32, x0 = Math.random() * 128, l = 6 + Math.random() * 22, c = 120 + Math.random() * 70; x.strokeStyle = 'rgba(' + (c + 40 | 0) + ',' + (c + 10 | 0) + ',' + (c - 40 | 0) + ',' + (0.25 + Math.random() * 0.35) + ')'; x.lineWidth = 0.6 + Math.random();
      x.beginPath(); x.moveTo(x0, y); x.lineTo(x0 + l, y + (Math.random() - 0.5) * 3); x.stroke(); }
    const tx = new T.CanvasTexture(cv); tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4; return tx; })();
  const corMat = new T.MeshPhysicalMaterial({ map: fibreTex, color: 0xffffff, roughness: 0.88, metalness: 0, sheen: 1, sheenRoughness: 0.75, sheenColor: new T.Color(0xe0c896) });
  const _ray = new T.Ray(), _tri = new T.Triangle();
  function viser(orig, dir) { if (typeof SURF === 'undefined' || !SURF.ok || !SURF.bvh) return null; _ray.set(orig, dir); let hs = []; try { hs = SURF.bvh.raycast(_ray, T.DoubleSide) || []; } catch (_) { return null; }
    let best = null; for (const h of hs) { const f = h.faceIndex; if (f == null || (SURF.part && (SURF.part[f] === 1 || SURF.part[f] === 2))) continue; if (!best || h.distance < best.distance) best = h; } if (!best) return null;
    const I = SURF.idx, P = SURF.pos, f = best.faceIndex; _tri.set(V().fromArray(P, I[f * 3] * 3), V().fromArray(P, I[f * 3 + 1] * 3), V().fromArray(P, I[f * 3 + 2] * 3)); const w = V(); _tri.getBarycoord(best.point, w);
    return { A: { tri: f, b: w }, p: best.point.clone() }; }
  function ancre(p, pref) { const o = {}; if (typeof surfClosest !== 'function' || surfClosest(p, 3, o, 0.5, pref || null) === null) return null;
    const I = SURF.idx, Pp = SURF.pos, a = I[o.tri * 3], b = I[o.tri * 3 + 1], c = I[o.tri * 3 + 2], tri = new T.Triangle(V().fromArray(Pp, a * 3), V().fromArray(Pp, b * 3), V().fromArray(Pp, c * 3)), w = V(); tri.getBarycoord(o.point, w); return { tri: o.tri, b: w }; }
  const _lp = {}; const lire = (A, ecart, out) => { lockPoint(A, _lp); return out.copy(_lp.point).addScaledVector(_lp.normal, ecart); };
  function repereTorse() { const b = bones, h = V(), ch = V(), nk = V(); b.hips.getWorldPosition(h); (b.upperChest || b.chest).getWorldPosition(ch); b.neck.getWorldPosition(nk);
    const up = V().subVectors(nk, h).normalize(), F = (typeof _bf !== 'undefined' && _bf.Z) ? _bf.Z.clone() : new T.Vector3(0, 0, 1); F.addScaledVector(up, -F.dot(up)).normalize(); const X = V().crossVectors(up, F).normalize(); return { h, ch, nk, up, F, X }; }
  // enveloppe convexe (chaîne monotone d'Andrew) des points d'une tranche, dans le plan (u, v) : la corde tendue ne descend pas dans les creux
  function enveloppe(L) { const P = L.slice().sort((a, b) => a.u - b.u || a.v - b.v), cr = (o, a, b) => (a.u - o.u) * (b.v - o.v) - (a.v - o.v) * (b.u - o.u), lo = [], hi = [];
    for (const p of P) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
    for (let i = P.length - 1; i >= 0; i--) { const p = P[i]; while (hi.length >= 2 && cr(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
    hi.pop(); lo.pop(); return lo.concat(hi); }
  function tranche(R, hy, n) { const C = R.h.clone().addScaledVector(R.up, hy), L = [];
    for (let i = 0; i < n; i++) { const th = i / n * Math.PI * 2, d = R.X.clone().multiplyScalar(Math.cos(th)).addScaledVector(R.F, Math.sin(th)); const r = viser(C.clone().addScaledVector(d, 0.45), d.clone().negate()); if (!r) continue;
      const q = r.p.clone().sub(C); L.push({ u: q.dot(R.X), v: q.dot(R.F), A: r.A, th }); }
    if (L.length < 12) return null; const H = enveloppe(L); H.sort((a, b) => Math.atan2(a.v, a.u) - Math.atan2(b.v, b.u)); return H.map((x) => x.A); }
  // hauteur du pli sous les seins et du haut des seins, par balayage vertical devant chaque sein
  function plis(R, xT, yT) { const prof = []; for (let y = yT + 0.17; y >= yT - 0.2; y -= 0.005) { const o = R.h.clone().addScaledVector(R.up, y).addScaledVector(R.X, xT).addScaledVector(R.F, 0.45); const r = viser(o, R.F.clone().negate()); prof.push({ y, f: r ? r.p.clone().sub(R.h).dot(R.F) : null }); }
    const ok = prof.filter((p) => p.f != null); if (ok.length < 20) return { haut: yT + 0.09, bas: yT - 0.085 }; const fT = Math.max(...ok.map((p) => p.f)), fH = ok[0].f, fB = ok[ok.length - 1].f;
    let haut = yT + 0.09, bas = yT - 0.085; for (const p of ok) if (p.y > yT && p.f - fH > 0.25 * (fT - fH)) { haut = p.y; break; }
    for (let i = ok.length - 1; i >= 0; i--) { const p = ok[i]; if (p.y < yT && p.f - fB > 0.25 * (fT - fB)) { bas = p.y; break; } } return { haut: haut + 0.008, bas: bas - 0.006 }; }
  IN.cordes = null;
  IN.ligoter = function (complet) { if (typeof SURF === 'undefined' || !SURF.ok || typeof bones === 'undefined' || !bones || !bones.hips) return false; try { SURF.dirty = true; surfUpdate(); } catch (_) {}
    IN.delier(); const R = repereTorse(), tips = [];
    try { if (TETON && TETON.mesh && TETON.tips) { const m = TETON.mesh; m.updateMatrixWorld(); for (const i of [0, 1]) tips.push(m.getVertexPosition(TETON.tips[i], V()).applyMatrix4(m.matrixWorld)); } } catch (_) {}
    const yT = tips.length ? (tips[0].clone().sub(R.h).dot(R.up) + tips[1].clone().sub(R.h).dot(R.up)) / 2 : R.ch.clone().sub(R.h).dot(R.up) - 0.06;
    const xT = tips.length ? Math.abs(tips[0].clone().sub(R.h).dot(R.X)) : 0.09; const pl = plis(R, xT, yT);
    const cordes = []; for (const hy of [pl.haut, pl.bas]) { const A = tranche(R, hy, 120); if (A && A.length > 6) cordes.push({ A, ferme: true, mou: 0 }); }
    { const L = []; const C0 = R.h.clone(); for (let y = pl.haut; y >= pl.bas - 0.001; y -= 0.008) { const r = viser(C0.clone().addScaledVector(R.up, y).addScaledVector(R.F, 0.45), R.F.clone().negate()); if (r) { const q = r.p.clone().sub(R.h); L.push({ u: q.dot(R.up), v: q.dot(R.F), A: r.A }); } }
      if (L.length >= 3) { const H = enveloppe(L).filter((p) => p.v >= Math.min(...L.map((q) => q.v)) + 0.003 || p === L[0] || p === L[L.length - 1]); H.sort((a, b) => b.u - a.u); cordes.push({ A: H.map((x) => x.A), ferme: false }); } }
    if (complet) for (const s of [-1, 1]) { const piv = R.nk.clone().addScaledVector(R.up, -0.16), L = [];
      for (let i = 0; i <= 26; i++) { const a = -Math.PI / 2 + Math.PI * i / 26, d = R.F.clone().multiplyScalar(Math.cos(a) > 0 ? 0 : 0).addScaledVector(R.up, Math.cos(a)).addScaledVector(R.F, -Math.sin(a)).normalize(); const o = piv.clone().addScaledVector(R.X, 0.075 * s).addScaledVector(d, 0.4); const r = viser(o, d.clone().negate()); if (r) L.push(r); }
      const L2 = L.filter((r) => r.p.clone().sub(R.h).dot(R.up) >= pl.haut - 0.005); if (L2.length > 5) cordes.push({ A: L2.map((r) => r.A), ferme: false }); }
    if (!cordes.length) return false; const g = new T.Group(); scene.add(g);
    for (const c of cordes) { c.brins = []; for (let b = 0; b < 2; b++) { const geo = new T.BufferGeometry(); c.brins.push(geo); const m = new T.Mesh(geo, corMat); m.frustumCulled = false; g.add(m); } }
    IN.cordes = { cordes, g, complet: !!complet, t0: Date.now(), yT, pl, tips }; return true; };
  IN.dbgCordes = function () { const C = IN.cordes; if (!C) return null; const R = repereTorse(), q = V(); return { pl: C.pl, yT: C.yT, n: C.cordes.map((c) => c.A.length), c: C.cordes.map((c) => c.A.filter((_, i) => i % 3 === 0).map((A) => { lire(A, 0, q); const d = q.clone().sub(R.h); return [+d.dot(R.X).toFixed(3), +d.dot(R.up).toFixed(3), +d.dot(R.F).toFixed(3)]; })) }; };
  IN.delier = function () { const C = IN.cordes; if (!C) return; scene.remove(C.g); C.cordes.forEach((c) => c.brins.forEach((g) => g.dispose())); IN.cordes = null; if (window.__CORDE) window.__CORDE.n.value = 0; };
  // géométrie d'un brin (3 torons tordus) le long d'une suite de centres, repère (T, Nn normale de peau, Bn)
  const RAD = 6, TOR = 3, rT = 0.0016, oT = 0.00135, PAS = 0.019;
  function brin(geo, C, Nn, Bn, s0) { const n = C.length, nv = n * TOR * RAD; let pos = geo.getAttribute('position');
    if (!pos || pos.count !== nv) { geo.setAttribute('position', new T.BufferAttribute(new Float32Array(nv * 3), 3)); geo.setAttribute('normal', new T.BufferAttribute(new Float32Array(nv * 3), 3)); geo.setAttribute('uv', new T.BufferAttribute(new Float32Array(nv * 2), 2));
      const idx = []; for (let k = 0; k < TOR; k++) for (let i = 0; i < n - 1; i++) for (let j = 0; j < RAD; j++) { const a = (k * n + i) * RAD + j, b = (k * n + i) * RAD + (j + 1) % RAD, c = a + RAD, d = b + RAD; idx.push(a, c, b, b, c, d); } geo.setIndex(idx); pos = geo.getAttribute('position'); }
    const P = pos.array, N = geo.getAttribute('normal').array, U = geo.getAttribute('uv').array; let s = s0; const ct = V(), rr = V(), Tg = V();
    for (let i = 0; i < n; i++) { if (i) s += C[i].distanceTo(C[i - 1]); Tg.subVectors(C[Math.min(n - 1, i + 1)], C[Math.max(0, i - 1)]).normalize();
      for (let k = 0; k < TOR; k++) { const ph = s / PAS * Math.PI * 2 + k * Math.PI * 2 / 3; ct.copy(C[i]).addScaledVector(Nn[i], Math.cos(ph) * oT).addScaledVector(Bn[i], Math.sin(ph) * oT);
        for (let j = 0; j < RAD; j++) { const a = j / RAD * Math.PI * 2; rr.copy(Nn[i]).multiplyScalar(Math.cos(a)).addScaledVector(Bn[i], Math.sin(a)); rr.addScaledVector(Tg, -rr.dot(Tg)).normalize(); const v = (k * n + i) * RAD + j;
          P[v * 3] = ct.x + rr.x * rT; P[v * 3 + 1] = ct.y + rr.y * rT; P[v * 3 + 2] = ct.z + rr.z * rT; N[v * 3] = rr.x; N[v * 3 + 1] = rr.y; N[v * 3 + 2] = rr.z; U[v * 2] = s / 0.03 + k * 0.33; U[v * 2 + 1] = j / RAD; } } }
    pos.needsUpdate = true; geo.getAttribute('normal').needsUpdate = true; geo.getAttribute('uv').needsUpdate = true; geo.computeBoundingSphere(); }
  const molle = (p, C) => { let m = 0.45; for (const t of (C.tips || [])) { const d = p.distanceTo(t); if (d < 0.13) m = Math.max(m, 1 - d / 0.2); } return m; };   // seins : chair bien plus souple que sur les côtes
  function cordesTick() { const C = IN.cordes; if (!C) return; try { surfUpdate(); } catch (_) {} const CD = window.__CORDE; let k = 0; const sph = new T.Box3();
    try { if (TETON && TETON.mesh && TETON.tips) { const m = TETON.mesh; m.updateMatrixWorld(); C.tips = [0, 1].map((i) => m.getVertexPosition(TETON.tips[i], V()).applyMatrix4(m.matrixWorld)); } } catch (_) {}
    for (const c of C.cordes) { const pts = [], nrm = []; for (const A of c.A) { lockPoint(A, _lp); pts.push(_lp.point.clone()); nrm.push(_lp.normal.clone()); }
      if (pts.length < 2) continue; const cur = new T.CatmullRomCurve3(pts, c.ferme, 'centripetal'), L = cur.getLength(), n = Math.max(8, Math.round(L / 0.004)), Cn = [], Nn = [], Bn = [], prof = [];
      for (let i = 0; i <= n - (c.ferme ? 1 : 0); i++) { const u = i / n, p = cur.getPointAt(u), t = cur.getTangentAt(u), f = u * (pts.length - (c.ferme ? 0 : 1)), i0 = Math.floor(f) % pts.length, i1 = (i0 + 1) % pts.length, w = f - Math.floor(f);
        const nn = nrm[i0].clone().lerp(nrm[Math.min(i1, nrm.length - 1)], w); nn.addScaledVector(t, -nn.dot(t)).normalize(); const bn = V().crossVectors(t, nn).normalize(); const D = 0.0042 * molle(p, C);
        Cn.push(p); Nn.push(nn); Bn.push(bn); prof.push(D); sph.expandByPoint(p); }
      if (c.ferme) { Cn.push(Cn[0].clone()); Nn.push(Nn[0].clone()); Bn.push(Bn[0].clone()); prof.push(prof[0]); }
      for (let b = 0; b < 2; b++) { const off = (b ? 1 : -1) * 0.0031, Cb = Cn.map((p, i) => p.clone().addScaledVector(Bn[i], off).addScaledVector(Nn[i], 0.003 - 0.8 * prof[i])); brin(c.brins[b], Cb, Nn, Bn, b * 0.007); }
      if (CD) { const pas = Math.max(1, Math.round(Cn.length / 40)); for (let i = 0; i + pas < Cn.length && k < CD.N; i += pas) { const a = Cn[i], e = Cn[i + pas], q = Nn[i], o = k * 12, D = prof[i];
        CD.D.set([a.x, a.y, a.z, 0.0075, e.x, e.y, e.z, 0, q.x, q.y, q.z, D], o); k++; } } }
    if (CD) { CD.n.value = k; const c0 = sph.getCenter(V()), r0 = sph.getSize(V()).length() / 2 + 0.03; CD.S.value.set(c0.x, c0.y, c0.z, r0); CD.T.needsUpdate = true; }
    if (now() - (C.tS || 0) > 700) { C.tS = now(); try { const s = touchSense('poitrine', 'saisir', 0.3); sensToucher('elle', 'poitrine', s); } catch (_) {} } }

  /* ── 7. CHANTILLY, CHOCOLAT, MIEL SUR LA PEAU, LÉCHÉS (A143) ─────────────────────────────────────────────────────── */
  const METS = { chantilly: { c: 0xfbf8f2, r: 0.55, op: 1, forme: 'bombe' }, chocolat: { c: 0x3b1f12, r: 0.22, op: 1, forme: 'nappe' }, miel: { c: 0xd88a12, r: 0.08, op: 0.82, forme: 'nappe' }, creme: { c: 0xfff6e8, r: 0.4, op: 1, forme: 'nappe' }, confiture: { c: 0x8e1020, r: 0.18, op: 0.9, forme: 'nappe' } };
  const metsRe = /(chantilly|creme fouettee|chocolat|nutella|miel|creme|confiture|caramel|sirop)/;
  const metsNom = (s) => { const m = s.match(metsRe); if (!m) return null; return /chantilly|fouettee/.test(m[1]) ? 'chantilly' : /chocolat|nutella/.test(m[1]) ? 'chocolat' : /miel|caramel|sirop/.test(m[1]) ? 'miel' : m[1] === 'confiture' ? 'confiture' : 'creme'; };
  IN.mettre = function (sorte, zone) { if (!METS[sorte] || typeof ZONES === 'undefined' || !ZONES[zone] || typeof SURF === 'undefined' || !SURF.ok) return false; try { surfUpdate(); } catch (_) {}
    const M = METS[sorte], mat = new T.MeshStandardMaterial({ color: M.c, roughness: M.r, metalness: 0, transparent: M.op < 1, opacity: M.op }), R = repereTorse(), cot = /fesse|reins|dos/.test(zone) ? -1 : 1;
    const centres = []; { const Z = ZONES[zone], o = Z[1]; const anc = Z[0] === 'sh' ? R.ch : R.h; for (const s of (o[0] !== 0 ? [-1, 1] : [1])) centres.push(anc.clone().addScaledVector(R.X, -o[0] * s).addScaledVector(R.up, o[1] * 0.6).addScaledVector(R.F, cot * 0.25)); }
    try { if (zone === 'poitrine' && TETON && TETON.mesh && TETON.tips) { centres.length = 0; const m = TETON.mesh; m.updateMatrixWorld(); for (const i of [0, 1]) centres.push(m.getVertexPosition(TETON.tips[i], V()).applyMatrix4(m.matrixWorld).addScaledVector(R.F, 0.05)); } } catch (_) {}
    const g = new T.Group(); scene.add(g); const blobs = [];
    for (const c0 of centres) { const nb = M.forme === 'bombe' ? 7 : 9; for (let i = 0; i < nb; i++) { const a = i / nb * Math.PI * 2, r = i ? 0.018 + 0.012 * Math.random() : 0, p = c0.clone().addScaledVector(R.X, Math.cos(a) * r).addScaledVector(R.up, Math.sin(a) * r - (M.forme === 'nappe' ? 0.01 * i / nb : 0));
      const A = ancre(p, cot > 0 ? R.F : R.F.clone().negate()); if (!A) continue; const ms = new T.Mesh(new T.SphereGeometry(1, 14, 10), mat); g.add(ms);
      const taille = M.forme === 'bombe' ? (i ? 0.011 : 0.017) : 0.016 + 0.006 * Math.random(); blobs.push({ A, ms, taille, h: M.forme === 'bombe' ? (i ? 0.8 : 1.5) : 0.18, reste: 1 }); } }
    // coulures (nappes) : traînées vers le bas le long de la peau
    if (M.forme === 'nappe') for (const c0 of centres) for (let j = 0; j < 2; j++) { const x = (j - 0.5) * 0.02; for (let i = 1; i <= 5; i++) { const p = c0.clone().addScaledVector(R.X, x).addScaledVector(R.up, -0.012 * i); const A = ancre(p, cot > 0 ? R.F : R.F.clone().negate()); if (!A) continue; const ms = new T.Mesh(new T.SphereGeometry(1, 10, 8), mat); g.add(ms); blobs.push({ A, ms, taille: 0.006 - 0.0007 * i, h: 0.25, reste: 1, coule: i }); } }
    IN.mets.push({ sorte, zone, g, blobs, t0: Date.now() }); return blobs.length > 0; };
  IN.lecher = function (zone, part) { let fait = 0; for (const E of IN.mets) { if (zone && E.zone !== zone && !(zone === 'poitrine' && E.zone === 'soussein')) continue; for (const b of E.blobs) if (b.reste > 0) { b.reste = Math.max(0, b.reste - (part || 0.35) * (0.6 + 0.8 * Math.random())); fait++; } }
    IN.mets = IN.mets.filter((E) => { if (E.blobs.every((b) => b.reste <= 0)) { scene.remove(E.g); return false; } return true; }); return fait; };
  IN.essuyer = function () { for (const E of IN.mets) scene.remove(E.g); IN.mets = []; };
  const _np = V(), _nn = V(), _nq = new T.Quaternion(), _z1 = new T.Vector3(0, 0, 1);
  function metsTick() { if (!IN.mets.length) return; try { surfUpdate(); } catch (_) {} for (const E of IN.mets) for (const b of E.blobs) { lockPoint(b.A, _lp); _np.copy(_lp.point); _nn.copy(_lp.normal);
      const s = b.taille * (0.25 + 0.75 * b.reste); b.ms.visible = b.reste > 0.02; _nq.setFromUnitVectors(_z1, _nn); b.ms.quaternion.copy(_nq); b.ms.scale.set(s, s, s * b.h); b.ms.position.copy(_np).addScaledVector(_nn, s * b.h * 0.45); } }

  /* ── 8. GRAND MIROIR EN PIED (A177) : reflet réel (même méthode que le Reflector de three.js : caméra miroir + plan de coupe oblique) ── */
  function creerMiroir() { const w = 0.62, h = 1.62, rt = new T.WebGLRenderTarget(512, 1024, { type: T.HalfFloatType }), tm = new T.Matrix4();
    const mat = new T.ShaderMaterial({ uniforms: { tDiffuse: { value: rt.texture }, textureMatrix: { value: tm } },
      vertexShader: 'uniform mat4 textureMatrix; varying vec4 vUv; void main(){ vUv = textureMatrix * vec4(position,1.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform sampler2D tDiffuse; varying vec4 vUv; void main(){ vec4 c = texture2DProj(tDiffuse, vUv); gl_FragColor = vec4(c.rgb * 0.93, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    const verre = new T.Mesh(new T.PlaneGeometry(w, h), mat), g = new T.Group(); g.add(verre);
    const bois = new T.MeshStandardMaterial({ color: 0x5a3a22, roughness: 0.6 }); for (const [x, y, sx, sy] of [[0, h / 2 + 0.025, w + 0.1, 0.05], [0, -h / 2 - 0.025, w + 0.1, 0.05], [w / 2 + 0.025, 0, 0.05, h], [-w / 2 - 0.025, 0, 0.05, h]]) { const b = new T.Mesh(new T.BoxGeometry(sx, sy, 0.04), bois); b.position.set(x, y, -0.021); g.add(b); }
    const pied = new T.Mesh(new T.BoxGeometry(0.05, 0.05, 0.5), bois); pied.position.set(0, -h / 2 - 0.06, -0.22); g.add(pied);
    const cam = new T.PerspectiveCamera(), pl = new T.Plane(), cp = new T.Vector4(), q = new T.Vector4(), rw = V(), cw = V(), rot = new T.Matrix4(), nrm = V(), vw = V(), la = V(), tg = V();
    verre.onBeforeRender = (renderer, sc, camera) => { if (verre.userData.enCours) return; rw.setFromMatrixPosition(verre.matrixWorld); cw.setFromMatrixPosition(camera.matrixWorld); rot.extractRotation(verre.matrixWorld); nrm.set(0, 0, 1).applyMatrix4(rot);
      vw.subVectors(rw, cw); if (vw.dot(nrm) > 0) return; vw.reflect(nrm).negate().add(rw); rot.extractRotation(camera.matrixWorld); la.set(0, 0, -1).applyMatrix4(rot).add(cw); tg.subVectors(rw, la).reflect(nrm).negate().add(rw);
      cam.position.copy(vw); cam.up.set(0, 1, 0).applyMatrix4(rot).reflect(nrm); cam.lookAt(tg); cam.far = camera.far; cam.near = camera.near; cam.updateMatrixWorld(); cam.projectionMatrix.copy(camera.projectionMatrix);
      tm.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse).multiply(verre.matrixWorld);
      pl.setFromNormalAndCoplanarPoint(nrm, rw).applyMatrix4(cam.matrixWorldInverse); cp.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); const e = cam.projectionMatrix.elements;
      q.set((Math.sign(cp.x) + e[8]) / e[0], (Math.sign(cp.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); cp.multiplyScalar(2 / cp.dot(q)); e[2] = cp.x; e[6] = cp.y; e[10] = cp.z + 1; e[14] = cp.w;
      verre.userData.enCours = true; verre.visible = false; const cur = renderer.getRenderTarget(), sh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(rt); renderer.state.buffers.depth.setMask(true); if (renderer.autoClear === false) renderer.clear();
      try { renderer.render(sc, cam); } catch (_) {} renderer.shadowMap.autoUpdate = sh; renderer.setRenderTarget(cur); const vp = camera.viewport; if (vp !== undefined) renderer.state.viewport(vp); verre.visible = true; verre.userData.enCours = false; };
    const cible = new T.Object3D(); g.add(cible); cible.position.set(0, 0.55, 0); return { g, rt, cible, h }; }
  IN.miroirMontrer = function (min) { if (typeof scene === 'undefined' || !bones || !bones.hips) return false; if (!IN.miroir) IN.miroir = creerMiroir(); const M = IN.miroir; if (!M.g.parent) scene.add(M.g);
    const R = repereTorse(), Fh = R.F.clone().setY(0).normalize(), cw = V(); camera.getWorldPosition(cw); const toCam = cw.clone().sub(R.h).setY(0).normalize();
    let pied = R.h.y - 0.9; try { const a = V(), b = V(); bones.lFoot.getWorldPosition(a); bones.rFoot.getWorldPosition(b); pied = Math.min(a.y, b.y) - 0.07; } catch (_) {}
    const pos = R.h.clone().addScaledVector(Fh, 0.85); pos.y = pied + 0.11 + M.h / 2; M.g.position.copy(pos); const n = Fh.clone().negate().addScaledVector(toCam, 0.35).setY(0).normalize(); M.g.lookAt(pos.clone().add(n)); M.jusqu = now() + (min || 3) * 60000; return true; };
  IN.miroirRanger = function () { if (IN.miroir && IN.miroir.g.parent) IN.miroir.g.parent.remove(IN.miroir.g); if (IN.miroir) IN.miroir.jusqu = 0; };
  let _regardAncien = null;
  function miroirTick() { const M = IN.miroir; const actif = M && M.g.parent && now() < M.jusqu; if (M && M.g.parent && !actif) IN.miroirRanger();
    if (typeof vrm === 'undefined' || !vrm || !vrm.lookAt) return;
    if (actif) { if (_regardAncien === null) _regardAncien = vrm.lookAt.target; vrm.lookAt.target = M.cible; }
    else if (_regardAncien !== null) { vrm.lookAt.target = _regardAncien; _regardAncien = null; } }

  /* ── 9. TES GESTES ÉCRITS SUR SON CORPS (A153, A156) : ressentis à l'endroit dit, pendant quelques secondes ────────── */
  const VERBES = [[/\b(embrass\w*|bisou\w*|pos\w* (mes|ma) (levres|bouche))/, 'caresse', 0.16, 'bouche'], [/\b(lech\w*|langue)/, 'caresse', 0.14, 'langue'], [/\b(suc\w*|aspir\w*|tet\w*)\b/, 'malaxer', 0.35, 'succion'], [/\b(mordill\w*)/, 'pince', 0.32, 'dents'], [/\b(mord\w*|croqu\w*)/, 'pince', 0.55, 'dents'],
    [/\b(pelot\w*|malax\w*|petri\w*|empoign\w*)/, 'malaxer', 0.6, 'main'], [/\b(prends?|saisi\w*|attrap\w*|serr\w*|agripp\w*)/, 'saisir', 0.55, 'main'], [/\b(pinc\w*)/, 'pince', 0.6, 'main'], [/\b(claqu\w*|tap\w*|gifl\w*|fess\w*)/, 'claque', 0.7, 'main'],
    [/\b(caress\w*|effleur\w*|frol\w*|glisse \w+ (main|doigt)s?)/, 'caresse', 0.1, 'main'], [/\b(touch\w*|pos\w* (ma|mes) mains?|main sur)/, 'pose', 0.2, 'main'], [/\b(mass\w*)/, 'masse', 0.5, 'main'], [/\b(chatouill\w*)/, 'chatouille', 0.12, 'main']];
  IN.toiAgit = function (s) { if (!/\b(je|j'|ma (main|bouche|langue)|mes (mains|levres|doigts|dents)|ma langue)/.test(s)) return false; if (typeof ACC === 'undefined' || !ACC.zonePhrase) return false;
    const z = ACC.zonePhrase(s); if (!z || !z.z) return false; let v = null; for (const x of VERBES) if (x[0].test(s)) { v = x; break; } if (!v) return false;
    let st = v[1]; if (st === 'claque') st = typeof TL_CLAQUE_ZONES !== 'undefined' && TL_CLAQUE_ZONES[z.z] ? TL_CLAQUE_ZONES[z.z] : 'claque';
    const dur = st === 'claque' || st === 'fessee' ? 0.3 : 6, t0 = now(), F = v[2] * (/\bfort|fermement|violemment|a pleine/.test(s) ? 1.5 : /\bdoucement|tendrement|lentement|a peine/.test(s) ? 0.6 : 1);
    let P = null; try { const Z = ZONES[z.z], R = repereTorse(), anc = Z[0] === 'sh' ? R.ch : R.h, cot = /fesse|reins|dos/.test(z.z) ? -1 : 1; const p = anc.clone().addScaledVector(R.X, -Z[1][0]).addScaledVector(R.up, Z[1][1] * 0.6).addScaledVector(R.F, cot * 0.3); const o = {}; if (surfClosest(p, 3, o, 0.5, cot > 0 ? R.F : R.F.clone().negate()) !== null) P = { p: o.point.clone(), n: o.normal.clone() }; } catch (_) {}
    const coup = () => { try { const se = touchSense(z.z, st, Math.min(1, F)); sensToucher('toi', z.z, se, P ? P.p : undefined); } catch (_) {} };
    if (dur < 1) { coup(); try { if (P && typeof marqueMainAuPoint === 'function') marqueMainAuPoint(P.p, P.n, Math.min(1, F)); if (typeof TLIVE !== 'undefined') TLIVE.flinch = { t: 0, amp: 0.6 }; } catch (_) {} }
    else { const id = setInterval(() => { if (now() - t0 > dur * 1000) return clearInterval(id); coup(); }, 220); }
    if (/bouche|langue/.test(v[3]) && IN.mets.length) IN.lecher(z.z, 0.5);
    IN.toi = { zone: z.z, quoi: v[3], st, t: Date.now(), tetons: !!z.tetons }; return true; };

  /* ── 10. MOMENTS SEULE RACONTÉS APRÈS, À QUI ELLE PENSE (D006, A182) ───────────────────────────────────────────────── */
  if (typeof vpGesteApprendre === 'function') { const _vga = vpGesteApprendre; vpGesteApprendre = function (z, st, niv, val) { try { if (IN.seule) { IN.seule.gestes.push(z + ' ' + st); if (IN.seule.gestes.length > 30) IN.seule.gestes.shift(); } } catch (_) {} return _vga.apply(this, arguments); }; }
  IN.seulesPassees = (() => { try { return JSON.parse(store2.get('aiko.in.seule', '[]')) || []; } catch (_) { return []; } })();
  function seuleTick() { if (typeof VP === 'undefined') return; const a = VP.act && VP.act.id === 'corps', P = typeof PLAISIR !== 'undefined' ? PLAISIR : null;
    if (a && !IN.seule) { // à qui elle pense : son choix, tiré au hasard, plus probable si elle se sent seule ou attachée (besoin social bas, intimité récente)
      const soc = typeof BESOINS !== 'undefined' && BESOINS.v ? BESOINS.v.social : 50, rec = IN.dernierIntime ? (Date.now() - IN.dernierIntime) / 3600000 : 999;
      const pToi = Math.min(0.9, 0.35 + (soc < 40 ? 0.2 : 0) + (rec < 48 ? 0.25 : 0)), u = Math.random();
      IN.seule = { t0: Date.now(), gestes: [], sommets: 0, max: 0, pensee: u < pToi ? 'toi' : u < pToi + 0.25 ? 'fantasme' : 'rien' }; }
    if (IN.seule && P) IN.seule.max = Math.max(IN.seule.max, P.exc || 0);
    if (!a && IN.seule) { const S = IN.seule; IN.seule = null; const zs = {}; S.gestes.forEach((g) => { const z = g.split(' ')[0]; zs[z] = (zs[z] || 0) + 1; });
      const ep = { t: Date.now(), min: Math.round((Date.now() - S.t0) / 60000), zones: Object.keys(zs).sort((x, y) => zs[y] - zs[x]).slice(0, 4), sommets: S.sommets, max: +S.max.toFixed(2), pensee: S.pensee, dit: false };
      if (ep.min >= 1 || S.gestes.length) { IN.seulesPassees.push(ep); if (IN.seulesPassees.length > 20) IN.seulesPassees.shift(); store2.set('aiko.in.seule', JSON.stringify(IN.seulesPassees)); } } }
  setInterval(() => { try { seuleTick(); } catch (_) {} }, 1000);

  /* ── 11. ATTENTE, ABSTINENCE, RETROUVAILLES (D028) ─────────────────────────────────────────────────────────────────
     Après une longue absence ou une attente imposée, son corps répond plus vite au début (fAbst, paramètre de ce modèle : +10 % par jour,
     plafonné à +30 %, qui s'efface au premier sommet). */
  IN.dernierIntime = +store2.get('aiko.in.intime', '0') || 0; IN.attente = (() => { try { return JSON.parse(store2.get('aiko.in.attente', 'null')); } catch (_) { return null; } })();
  { const vu = +store2.get('aiko.in.vu', '0') || 0, abs = vu ? (Date.now() - vu) / 3600000 : 0; if (abs >= 4) IN.retro = { h: abs, t: Date.now() }; }
  setInterval(() => { store2.set('aiko.in.vu', String(Date.now())); }, 30000); store2.set('aiko.in.vu', String(Date.now()));
  function abstTick() { const P = typeof PLAISIR !== 'undefined' ? PLAISIR : null; if (!P) return; const A = IN.attente;
    if (A && Date.now() > A.jusqu) { IN.attente = null; store2.set('aiko.in.attente', 'null'); IN.retro = { h: (A.jusqu - A.t0) / 3600000, t: Date.now(), fin: 'attente' }; }
    const j = IN.dernierIntime ? (Date.now() - IN.dernierIntime) / 86400000 : 0; P.fAbst = IN.attente ? 1 : 1 + Math.min(0.3, 0.1 * j); }
  setInterval(() => { try { abstTick(); } catch (_) {} }, 2000);
  IN.imposerAttente = function (ms) { IN.attente = { t0: Date.now(), jusqu: Date.now() + ms }; store2.set('aiko.in.attente', JSON.stringify(IN.attente)); };
  const duree = (s) => { const m = s.match(/(\d+|une?|deux|trois|quatre|cinq|six|sept|huit|dix|douze|quinze|vingt|trente)\s*(jours?|j\b|heures?|h\b|minutes?|min|semaines?)/); if (!m) return null;
    const N = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, dix: 10, douze: 12, quinze: 15, vingt: 20, trente: 30 }, n = /\d/.test(m[1]) ? +m[1] : N[m[1]] || 1;
    return n * (/^sem/.test(m[2]) ? 7 * 86400000 : /^j/.test(m[2]) ? 86400000 : /^h/.test(m[2]) ? 3600000 : 60000); };

  /* ── 12. RALENTI ET GROS PLAN (A166) ─────────────────────────────────────────────────────────────────────────────── */
  if (typeof CF_BONES !== 'undefined') { CF_BONES.fesses = ['hips', 'leftUpperLeg', 'rightUpperLeg', 'spine']; CF_BONES.poitrine = ['chest', 'upperChest', 'leftShoulder', 'rightShoulder']; }
  window.__ralenti = 1; IN.ralentir = (k, ms) => { window.__ralenti = k; if (IN._tR) clearTimeout(IN._tR); if (ms) IN._tR = setTimeout(() => { window.__ralenti = 1; }, ms); };
  IN.grosPlan = function (z) { try { if (!CF_BONES[z]) return false; if (z === 'fesses' && typeof CAM !== 'undefined') { if (IN._yaw == null) IN._yaw = CAM.yaw; CAM.yaw = IN._yaw + Math.PI; } camFit(z); return true; } catch (_) { return false; } };

  /* ── chaque image : après le corps et les objets (même branchement que le port des objets, 14i) ── */
  if (typeof propUpdate === 'function') { const _pu3 = propUpdate; propUpdate = function () { const r = _pu3.apply(this, arguments); try { pincesTick(); } catch (e) { if (window.__tlErr) console.warn('pinces', e); }
    try { cordesTick(); } catch (e) { if (window.__tlErr) console.warn('cordes', e); } try { metsTick(); } catch (e) { if (window.__tlErr) console.warn('mets', e); } try { miroirTick(); } catch (e) { if (window.__tlErr) console.warn('miroir', e); } return r; }; }

  /* ── phrases ── */
  if (typeof directGesture === 'function') { const _dg3 = directGesture; directGesture = function (t) { const s = sans(t); let txt = t;
    try {
      // tes gestes à toi (« je… »)
      if (/^\s*(je |j'|ma |mes )/.test(s) || /\b(je te|je t'|je vais te)\b/.test(s)) { if (/\bje (te )?(mets?|verse|etale|pose)\b/.test(s) && metsNom(s)) { const z = ACC.zonePhrase(s); IN.mettre(metsNom(s), z && z.z || 'poitrine'); return null; }
        if (IN.toiAgit(s)) return null; }
      // respirer ensemble, regard
      if (/(arrete|stop)\w* (de )?respir/.test(s)) { IN.respirer(false); return null; }
      if (/respir\w* (avec moi|ensemble|en meme temps|au meme rythme)|synchronis\w* (nos|ta|notre) respiration|cale ta respiration/.test(s)) { IN.respirer(true, (duree(s) || 5 * 60000) / 60000); return null; }
      if (/regarde[- ]moi dans les yeux|ne (me )?quitte pas (mes|des) yeux|regard prolonge|fixe[- ]moi|soutiens? mon regard|les yeux dans les yeux/.test(s)) { IN.regard.jusqu = now() + (duree(s) || 90000); if (!/caress|touch|pince|fais|danse|twerk/.test(s)) return null; }
      if (/en me regardant|sans me quitter des yeux|regarde[- ]moi/.test(s)) IN.regard.jusqu = now() + 20000;
      // attente imposée
      if (/(tu (dois|vas) attendre|abstinence|pas avant|interdit de jouir|tu n'as pas le droit de jouir|tu attendras)/.test(s)) { const d = duree(s); if (d) { IN.imposerAttente(d); return null; } }
      if (/(fin de l'attente|tu as le droit maintenant|tu peux jouir maintenant|l'attente est finie)/.test(s) && IN.attente) { IN.attente.jusqu = Date.now() - 1; abstTick(); return null; }
      // miroir en pied
      if (/(grand miroir|miroir en pied|psyche|devant (le|un|ton) miroir|dans (le|un|ton) miroir)/.test(s)) { IN.miroirMontrer(duree(s) ? duree(s) / 60000 : 3); txt = t.replace(/(grand |le |un |ton |en pied )*(miroir|psych[ée])( en pied)?/gi, ' '); if (!/caress|touch|pince|danse|tourne|cambre|pose|enleve|deshabill/.test(s)) return null; }
      if (/(range|enleve|retire)\w* (le )?miroir/.test(s)) { IN.miroirRanger(); return null; }
      // cordes
      if (/(delie|detache|enleve|retire|ote)\w* (les |la |tes )?(corde|harnais de corde|ligot)/.test(s)) { IN.delier(); return null; }
      if (/(harnais (de corde|complet)|shibari|karada|ligote[- ]toi|attache tes seins|seins ligotes|cordes? (autour|sur) (de )?tes seins|ligote tes seins|encorde)/.test(s)) { if (IN.ligoter(/harnais|complet|karada/.test(s))) return null; }
      // pinces
      if (/(tire|tirer|tiens)\w* (sur )?(la |ta )?chaine/.test(s) && ACC && ACC.porte && ACC.porte.tetons) { const k = IN.tirerChaine(/fort/.test(s)); if (k) return k; }
      if (/(arrete|eteins|coupe)\w* (la |les )?(vibration|pinces)/.test(s) && ACC && ACC.porte && ACC.porte.tetons) { ACC.porte.tetons.vibOff = true; return null; }
      if (/(allume|vibr)\w* (les )?pinces/.test(s) && ACC && ACC.porte && ACC.porte.tetons) { ACC.porte.tetons.vibOff = false; return null; }
      // nourriture sur sa peau
      if (metsNom(s) && /(mets?|verse|etale|pose|recouvr|nappe|tartine)/.test(s)) { const z = ACC.zonePhrase(s); if (IN.mettre(metsNom(s), z && z.z || 'poitrine')) return null; }
      if (/(gout|lech)\w* (la |le |du |ta |ton )?(chantilly|chocolat|miel|creme|confiture|caramel)/.test(s) && IN.mets.length) { const E = IN.mets[IN.mets.length - 1]; IN.lecher(E.zone, 0.3); return 'doigt'; }
      if (/(essuie|nettoie|enleve)\w* (la |le |du )?(chantilly|chocolat|miel|creme|confiture)/.test(s)) { IN.essuyer(); return null; }
      // ralenti, gros plan
      if (/au ralenti|ralenti/.test(s)) IN.ralentir(0.35, 25000); if (/vitesse normale/.test(s)) { IN.ralentir(1); return null; }
      if (/gros plan|zoom/.test(s)) { if (/fesse|cul|derriere|twerk/.test(s)) IN.grosPlan('fesses'); else if (/sein|poitrine|teton/.test(s)) IN.grosPlan('poitrine'); }
    } catch (e) { if (window.__tlErr) console.warn('14j', e); }
    let soloSommet = false;   // (8 déc., audit) « caresse-toi / masturbe-toi / fais-toi jouir » ne faisaient rien : séance de caresses (seins, puis le geste reprend) jusqu'à l'orgasme
    if (/(masturbe|caresse[- ]toi|touche[- ]toi|fais[- ]toi (jouir|plaisir|du bien)|donne[- ]toi du plaisir|jouis|fais[- ]toi venir)/.test(s) && !/(sein|teton|fesse|ventre|cuisse|cou\b|bras|jambe|pied|levre|bouche|nuque|dos)/.test(s) && !/^\s*(je |j'|ma |mes )/.test(s)) { txt = 'caresse tes seins'; soloSommet = true; }
    const key = _dg3.call(this, txt);
    try { if (key && soloSommet) { IN.boucle = { key, but: /epuis|plus pouvoir|encore et encore/.test(s) ? 'epuise' : 'sommet', t0: now(), n: 0, sommets: 0, allume: false }; IN.epuise = null; } } catch (_) {}
    try { // « jusqu'à jouir », « jusqu'à l'épuisement » : le même geste reprend tant que le but n'est pas atteint
      if (key && /jusqu'?a (ce que tu )?(jouir|jouisses|l'?orgasme|venir|viennes|l'?epuisement|n'en plus pouvoir|ce que tu n'en puisses plus|plus pouvoir)|encore et encore|sans t'arreter/.test(s)) {
        IN.boucle = { key, but: /epuis|plus pouvoir|n'en puisses|encore et encore/.test(s) ? 'epuise' : 'sommet', t0: now(), n: 0, sommets: 0, allume: /allume|vibr/.test(s) || (typeof ACC !== 'undefined' && ACC.allume) }; IN.epuise = null; }
      if (key === 'twerk' && /ralenti/.test(s)) IN.ralentir(0.35, 22000);
    } catch (_) {}
    return key; }; }

  /* ── ce qu'elle sait de ce qui se passe (contexte du cerveau) ── */
  if (typeof brainContext === 'function') { const _bc3 = brainContext; brainContext = function () { const r = _bc3.apply(this, arguments); const x = [];
    try { const P = typeof PLAISIR !== 'undefined' ? PLAISIR : null;
      if (window.__respSync && window.__respSync() != null) x.push('Vous respirez ensemble : tu cales ta respiration sur ' + (IN.resp.src === 'micro' ? 'la sienne, que tu entends' : 'un rythme lent') + ' (' + Math.round(60 * IN.resp.f) + ' par minute), et tu le regardes dans les yeux.');
      else if (window.__regardFixe && window.__regardFixe()) x.push('Tu le regardes dans les yeux sans détourner le regard.');
      if (IN.boucle) x.push(IN.boucle.but === 'epuise' ? 'Il veut que tu continues jusqu\'à l\'épuisement : ' + IN.boucle.sommets + ' fois déjà.' : 'Il veut que tu continues jusqu\'à jouir.');
      if (P && (P.serie || 0) >= 2 && P.horloge - P.tSommet < 600) x.push('Tu viens de jouir ' + P.serie + ' fois de suite.');
      if (IN.epuise) x.push('Tu es épuisée : jambes en coton, souffle court, voix presque éteinte.');
      if (IN.cordes) x.push(IN.cordes.complet ? 'Tu portes un harnais de corde complet sur le torse, serré autour et entre tes seins.' : 'Tes seins sont ligotés : deux tours de corde au-dessus et au-dessous, serrés.');
      if (typeof ACC !== 'undefined' && ACC.porte && ACC.porte.tetons) { const d = ACC.def[ACC.porte.tetons.k] || {}; if (d.o && d.o.vibrante && ACC.porte.tetons.vibOff !== true) x.push('Tes pinces vibrent sur tes tétons.'); if (IN.tire) x.push('Tu tires sur la chaîne de tes pinces.'); }
      if (IN.mets.length) x.push('Sur ta peau : ' + IN.mets.map((E) => E.sorte + ' sur ' + (ACC.zonePhrase ? E.zone : E.zone)).join(', ') + '.');
      if (IN.toi && Date.now() - IN.toi.t < 20000) x.push('Il vient de te ' + ({ bouche: 'embrasser', langue: 'lécher', succion: 'sucer', dents: 'mordiller', main: 'toucher' }[IN.toi.quoi] || 'toucher') + ' ' + (IN.toi.tetons ? 'les tétons' : 'à cet endroit : ' + IN.toi.zone) + ' ; tu le sens vraiment.');
      if (IN.miroir && IN.miroir.g.parent) x.push('Tu es devant un grand miroir en pied et tu te regardes dedans.');
      if (window.__ralenti && window.__ralenti < 1) x.push('Tu bouges au ralenti.');
      const S = IN.seulesPassees.filter((e) => Date.now() - e.t < 36 * 3600000).slice(-1)[0];
      if (S) x.push('Ton dernier moment seule, il y a ' + Math.round((Date.now() - S.t) / 3600000) + ' h, ' + S.min + ' min' + (S.zones.length ? ' : tu t\'es touchée ' + S.zones.join(', ') : '') + (S.sommets ? ', tu as joui ' + S.sommets + ' fois' : ', tu es montée à ' + Math.round(S.max * 100) + ' %')
        + (S.pensee === 'toi' ? ' ; tu pensais à lui' : S.pensee === 'fantasme' ? ' ; tu pensais à un fantasme à toi' : '') + '. Tu peux le lui raconter si tu en as envie.');
      if (IN.attente) x.push('Il t\'a demandé d\'attendre : encore ' + Math.ceil((IN.attente.jusqu - Date.now()) / 3600000) + ' h avant d\'avoir le droit de jouir.');
      if (IN.retro && Date.now() - IN.retro.t < 15 * 60000) x.push(IN.retro.fin === 'attente' ? 'L\'attente est finie : après ' + Math.round(IN.retro.h) + ' h, tu as de nouveau le droit.' : 'Il revient après ' + (IN.retro.h >= 48 ? Math.round(IN.retro.h / 24) + ' jours' : Math.round(IN.retro.h) + ' h') + ' d\'absence : ce sont des retrouvailles.');
      if (IN.dernierIntime) { const j = (Date.now() - IN.dernierIntime) / 86400000; if (j >= 1) x.push('Votre dernier moment intime remonte à ' + Math.round(j) + ' jour' + (j >= 2 ? 's' : '') + '.'); }
    } catch (_) {}
    return x.length ? (r ? r + '\n' : '') + x.join(' ') : r; }; }
})();

/* ══ 14k — SON CARACTÈRE INTIME, SES ACTIVITÉS, SES POSES D'EXHIBITION, SES SÉANCES VÉCUES (7 déc. soir, demande d'Aman) ══
   CARACTÈRE : accro au plaisir solitaire, adore passer du temps avec ses jouets, les jeux de dilatation, le BDSM, s'exhiber (son sexe et son
   anus compris). Chaque penchant a un poids (0..1, réglable : aiko.car) et un MANQUE qui monte avec le temps depuis la dernière fois.
   ACTIVITÉS (vie privée, 20b) : « jouets » (elle essaie et note son matériel), « séance » (dilatation, voir plus bas), « bdsm » (pinces, cordes,
   claques et fessées qu'elle se donne), « exhib » (quand quelqu'un la regarde : poses qui exposent). Son envie = penchant + manque, en plus
   des considérations existantes (besoin, goût appris, curiosité, habitude, heure…). Le manque retombe quand elle l'a fait.
   POSES D'EXHIBITION : allongée jambes écartées, à quatre pattes cambrée genoux écartés, penchée en avant les mains qui écartent ses
   fesses, assise au sol jambes ouvertes. Le corps est celui qui existe ; la caméra peut se placer pour toi.
   SÉANCES (accord du 7 déc. 22 h 10, cahier aiko_plan/ellipse_seances.md) : elle les VIT dans ses moteurs (plaisir, fatigue, rougeur, sueur,
   tremblements, voix, mémoire), tu vois son corps et ses réactions ; l'acte et le jouet en place ne sont pas modélisés ni animés en 3D.
   Deux profils : anal (deux sphincters : l'interne ne se relâche qu'en sécurité ; lubrifiant indispensable et renouvelé ; échauffement ;
   progression lente, même taille plusieurs séances ; douleur vive = arrêt ; tissus fragiles : sans assez de lubrifiant, sensible les jours
   suivants ; retrait au bord du sommet), vaginal (montée plus directe, séance 10-15 min, contracter-relâcher, position qui change la
   sensation, jamais forcer). Les chiffres de vitesse de progression, de poids de plaisir et de douleur sont des PARAMÈTRES DE CE MODÈLE. */
(() => {
  const now = () => performance.now(), dateNow = () => Date.now();
  const st = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (_) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} } };
  const lireJ = (k, d) => { try { return JSON.parse(st.get(k, '')) || d; } catch (_) { return d; } };
  const sans = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’`]/g, "'");
  const dire = (L) => { try { if (typeof PLAISIR !== 'undefined' && PLAISIR.dire) PLAISIR.dire(L); } catch (_) {} };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  /* ── 1. CARACTÈRE ET MANQUE ── */
  const CAR = window.__CAR = { p: Object.assign({ solo: 0.95, jouets: 0.95, dilatation: 0.9, bdsm: 0.9, exhib: 0.95 }, lireJ('aiko.car', {})), dern: lireJ('aiko.car.dern', {}) };
  const DEMI = { solo: 3, jouets: 5, dilatation: 18, bdsm: 12, exhib: 4 };   // heures pour que le manque atteigne la moitié (paramètres du modèle)
  CAR.manque = (k) => { const t = CAR.dern[k] ? (dateNow() - CAR.dern[k]) / 3600000 : 48; return (CAR.p[k] || 0) * (t / (t + (DEMI[k] || 6))); };
  CAR.fait = (k) => { CAR.dern[k] = dateNow(); st.set('aiko.car.dern', JSON.stringify(CAR.dern)); };
  CAR.regler = (k, v) => { CAR.p[k] = clamp(+v, 0, 1); st.set('aiko.car', JSON.stringify(CAR.p)); };
  // ce qu'elle a vécu nourrit ses goûts (registre 20a), comme le reste
  const goutNoter = (nom, v) => { try { if (typeof goutsVivre === 'function') goutsVivre(nom, 'activité', v, 'vécu', 'vecu'); } catch (_) {} };

  /* ── 2. POSES D'EXHIBITION (format des gestes : 12-animation-gestes.js) ── */
  const tenir = (dur, pose, ext) => Object.assign({ dur, ground: 1, fk: [[0, {}], [1.6, pose], [dur - 1.4, pose], [dur, {}]] }, ext);
  const EXPOSES = {
    exdos: tenir(14, { hips: [-1.57, 0, 0], spine: [-0.08, 0, 0], chest: [-0.05, 0, 0], lUpLeg: [-1.0, 0, 0.6], rUpLeg: [-1.0, 0, -0.6], lLowLeg: [2.0, 0, 0], rLowLeg: [2.0, 0, 0], lFoot: [0.7, 0, 0], rFoot: [0.7, 0, 0] },   // pieds au niveau du bassin : le bassin reste au sol
      { r: [[0, 'head', [0.12, 0.28, -0.05]]], l: [[0, 'head', [0.12, 0.28, -0.05]]], rPole: [1, 0.3, 0], lPole: [1, 0.3, 0], rHand: 'main-detendue', lHand: 'main-detendue', iso: [['hips', 2, 0.05, 1.2]], root: [[0, [0, 0]], [1.6, [0, -0.07]], [12.4, [0, -0.07]], [14, [0, 0]]], head: [-0.1, -0.3, 0], face: ['smirk', 1], dos: 0 }),   // base « dos » (vérifiée) : seules les jambes changent, genoux levés et ouverts
    exquatre: tenir(14, { hips: [1.45, 0, 0], lUpLeg: [-1.5, 0, -0.35], rUpLeg: [-1.5, 0, 0.35], lLowLeg: [1.57, 0, 0], rLowLeg: [1.57, 0, 0], lFoot: [0.9, 0, 0], rFoot: [0.9, 0, 0], spine: [0.12, 0, 0], chest: [0.06, 0, 0], neck: [0.1, 0.5, 0] },
      { r: [[0, 'fl', [0.17, 0, 0.0]]], l: [[0, 'fl', [0.17, 0, 0.0]]], rPole: [1, 0, -1], lPole: [1, 0, -1], rTwist: 1.6, lTwist: -1.6, rWrist: [0, 0, -1.3], lWrist: [0, 0, 1.3], rHand: 'main-plate', lHand: 'main-plate', iso: [['hips', 2, 0.07, 1.3]], head: [0.1, 0.45, 0.1], face: ['smirk', 1], dos: 1 }),   // base « chat » (vérifiée), dos creusé, genoux ouverts
    expenchee: tenir(14, { spine: [0.75, 0, 0], chest: [0.4, 0, 0], lUpLeg: [0, 0, -0.16], rUpLeg: [0, 0, 0.16], head: [-0.2, 0, 0] },
      { r: [[0, 'sh', [0.2, -0.4, 0.05]], [1.8, 'hips', [0.11, -0.05, -0.19]], [4, 'hips', [0.155, -0.05, -0.185]], [12.4, 'hips', [0.155, -0.05, -0.185]], [14, 'sh', [0.2, -0.4, 0.05]]],
        l: [[0, 'sh', [0.2, -0.4, 0.05]], [1.8, 'hips', [-0.11, -0.05, -0.19]], [4, 'hips', [-0.155, -0.05, -0.185]], [12.4, 'hips', [-0.155, -0.05, -0.185]], [14, 'sh', [0.2, -0.4, 0.05]]],
        rPole: [1, -0.2, -1], lPole: [1, -0.2, -1], rTwist: -1.2, lTwist: 1.2, rHand: 'tasse', lHand: 'tasse', face: ['smirk', 1], dos: 1, ground: 0 }),   // base « penche » (vérifiée, buste plié, jambes droites) ; ses mains saisissent ses fesses puis les écartent
    exassise: { dur: 14, sit: 1, fk: [[0, {}], [1.6, { lUpLeg: [0, 0, -0.6], rUpLeg: [0, 0, 0.6] }], [12.6, { lUpLeg: [0, 0, -0.6], rUpLeg: [0, 0, 0.6] }], [14, {}]], r: [[0, 'hips', [0.2, -0.02, -0.05]]], l: [[0, 'hips', [-0.2, -0.02, -0.05]]], rPole: [1, 0, 0], lPole: [1, 0, 0], rHand: 'main-plate', lHand: 'main-plate', face: ['smirk', 1], dos: 0 } };   // assise (pose « assise » existante), cuisses ouvertes, mains en appui
  // penchée, mains qui saisissent puis écartent ses fesses : SON système de toucher à deux mains (14 : touchDef, paumes posées sur la peau réelle),
  // étiré à 14 s, buste plié par-dessus
  function penchee() { try { const d = touchDef('fesse', 'saisir', 'lr', 0.55); if (!d) return EXPOSES.expenchee; const k = 14 / d.dur; for (const h of ['l', 'r']) if (d[h]) d[h] = d[h].map((f) => [f[0] * k, ...f.slice(1)]);
      d.dur = 14; d.fk = [[0, {}], [1.6, { spine: [0.6, 0, 0], chest: [0.3, 0, 0], lUpLeg: [0, 0, 0.14], rUpLeg: [0, 0, -0.14] }], [12.4, { spine: [0.6, 0, 0], chest: [0.3, 0, 0], lUpLeg: [0, 0, 0.14], rUpLeg: [0, 0, -0.14] }], [14, {}]]; d.face = ['smirk', 1]; d.head = [0.25, 0, 0]; d.dos = 1; return d; } catch (_) { return EXPOSES.expenchee; } }
  const placerCam = (dos) => { try { if (typeof CAM === 'undefined') return; if (CAR._yaw == null) CAR._yaw = CAM.yaw; CAM.yaw = CAR._yaw + (dos ? Math.PI : 0); camFit('corps'); CAM.pitch = Math.max(CAM.pitch, 0.35); CAM.dist = Math.max(CAM.dist || 0, 2.2); /* un peu au-dessus et assez loin : rien ne la cache au sol */ } catch (_) {} };
  CAR.exhiber = function (k, camera) { k = k || ['exdos', 'exquatre', 'expenchee', 'exassise', 'twerk4', 'penchee', 'kneelarch', 'cambrer'][Math.floor(Math.random() * 8)];
    if (EXPOSES[k] && typeof GLIB !== 'undefined') GLIB[k] = k === 'expenchee' ? penchee() : EXPOSES[k]; try { if (k === 'exassise' && typeof setPose === 'function') setPose('sit'); } catch (_) {} if (camera !== false) placerCam(EXPOSES[k] ? EXPOSES[k].dos : /twerk|penchee|kneel/.test(k)); CAR.fait('exhib'); CAR.derExhib = { k, t: dateNow() }; return k; };

  /* ── 3. SÉANCES ── */
  const TAILLES = ['S', 'M', 'L', 'XL', 'XXL', '3XL'];
  const DIAM = { anal: [2.5, 3.2, 3.8, 4.5, 5.3, 6.2], vag: [2.8, 3.4, 4.0, 4.6, 5.3, 6.0] };   // cm, largeur du jouet par taille (repères du commerce pour S à L)
  const NOMZ = { anal: 'dans les fesses', vag: 'dans ton sexe', deux: 'des deux côtés' };
  const SE = window.__SEANCE = { en: null, z: lireJ('aiko.seance.z', null) || { anal: { ais: [0.55, 0.25, 0.08, 0, 0, 0], mal: 0, rec: -1, n: 0, t: 0 }, vag: { ais: [0.9, 0.75, 0.5, 0.25, 0.08, 0], mal: 0, rec: -1, n: 0, t: 0 } },
    journal: lireJ('aiko.seance.j', []), demande: null, permis: { jouir: null, monter: null }, demandeJouir: st.get('aiko.seance.perm', '0') === '1', pilote: 0.5, defi: null };
  const sauver = () => { st.set('aiko.seance.z', JSON.stringify(SE.z)); st.set('aiko.seance.j', JSON.stringify(SE.journal.slice(-80))); };
  // le corps garde l'essentiel d'une séance à l'autre ; sans pratique, l'aisance des grandes tailles redescend un peu (−1 point/jour, plancher)
  for (const k of ['anal', 'vag']) { const Z = SE.z[k], j = Z.t ? (dateNow() - Z.t) / 86400000 : 0; if (j > 1) Z.ais = Z.ais.map((a, i) => Math.max(i ? 0 : a, a - 0.01 * j * i / 5)); }
  const meilleure = (zk) => { const A = SE.z[zk].ais; let b = 0; for (let i = 0; i < A.length; i++) if (A[i] >= 0.7) b = i; return b; };
  function detente() { const P = typeof PLAISIR !== 'undefined' ? PLAISIR : { exc: 0 }; let souffle = 0.5; try { souffle = clamp((0.3 - brRateCur) / 0.15, 0, 1); } catch (_) {}
    let hum = 0, stress = 0.1; try { hum = VECU.humeur || 0; } catch (_) {} try { stress = SOI.vars.stress.v; } catch (_) {}
    const secu = clamp(0.55 + 0.35 * hum - 0.6 * stress + (SE.en && SE.en.seule ? 0.1 : 0), 0, 1);
    return clamp(0.15 + 0.25 * souffle + 0.35 * P.exc + 0.35 * secu - (SE.en && SE.en.mal ? 0.2 : 0), 0, 1); }
  const temoin = (() => { let el = null, sl = null; return { maj(txt, vib) { if (!document.body) return; if (!el) { el = document.createElement('div'); el.id = 'seance-temoin';
      el.style.cssText = 'position:fixed;left:8px;top:58px;z-index:50;font:12px system-ui;color:#ffd9c2;background:rgba(20,10,14,.72);padding:6px 9px;border-radius:10px;max-width:72vw;pointer-events:auto';
      el.innerHTML = '<div class="t"></div><label style="display:none;margin-top:4px">intensité <input type="range" min="0" max="100" value="50" style="vertical-align:middle;width:120px"></label>'; document.body.appendChild(el);
      sl = el.querySelector('input'); sl.addEventListener('input', () => { SE.pilote = sl.value / 100; SE.piloteT = dateNow(); }); }
      el.style.display = txt ? 'block' : 'none'; if (txt) { el.querySelector('.t').textContent = txt; el.querySelector('label').style.display = vib ? 'block' : 'none'; if (sl && document.activeElement !== sl) sl.value = Math.round(SE.pilote * 100); } } }; })();
  const mmss = (s) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

  /* SON CORPS PENDANT LA SÉANCE (8 déc. : « les séances sont mauvaises, plus réel ») : à l'image, son corps vit la séance — pose tenue (sur le dos
     genoux levés et ouverts, ou à quatre pattes cambrée), bassin qui ondule au rythme du jouet et de plus en plus fort, mains par SON système de
     toucher (seins malaxés à deux mains, tétons tirés, main à plat sur l'intérieur de la cuisse), visage qui suit (lèvre mordue, bouche ouverte,
     extase près du sommet), tête qui part en arrière au sommet. L'acte et le jouet en place ne sont pas montrés. */
  const POSE_DOS = { hips: [-1.57, 0, 0], spine: [-0.08, 0, 0], chest: [-0.05, 0, 0], lUpLeg: [-1.0, 0, 0.6], rUpLeg: [-1.0, 0, -0.6], lLowLeg: [2.0, 0, 0], rLowLeg: [2.0, 0, 0], lFoot: [0.7, 0, 0], rFoot: [0.7, 0, 0] };
  const POSE_4 = { hips: [1.45, 0, 0], lUpLeg: [-1.5, 0, -0.35], rUpLeg: [-1.5, 0, 0.35], lLowLeg: [1.57, 0, 0], rLowLeg: [1.57, 0, 0], lFoot: [0.9, 0, 0], rFoot: [0.9, 0, 0], spine: [0.14, 0, 0], chest: [0.08, 0, 0], neck: [0.1, 0.4, 0] };
  SE.corps = function (E, fin) { const dur = 20, quatre = E.pose === 'quatre', P = quatre ? POSE_4 : POSE_DOS, prem = !E.cycles; E.cycles = (E.cycles || 0) + 1;
    let d; if (fin) d = { dur: 2.6, ground: 1, fk: [[0, P], [2.6, {}]] };
    else if (quatre) d = { dur, ground: 1, r: [[0, 'fl', [0.17, 0, 0.0]]], l: [[0, 'fl', [0.17, 0, 0.0]]], rPole: [1, 0, -1], lPole: [1, 0, -1], rTwist: 1.6, lTwist: -1.6, rWrist: [0, 0, -1.3], lWrist: [0, 0, 1.3], rHand: 'main-plate', lHand: 'main-plate' };
    else { const v = E.cycles % 3; try { d = v === 1 ? touchDef('poitrine', 'malaxer', 'lr', 0.65) : v === 2 ? touchDef('bas_ventre', 'caresse', 'r', 0.3) : touchDef('poitrine', 'pince', 'lr', 0.7); } catch (_) { d = null; }
      if (!d) d = { dur }; const k = dur / (d.dur || dur); for (const h of ['l', 'r']) if (d[h]) d[h] = d[h].map((f) => (f[0] === 0 ? f : [f[0] * k, ...f.slice(1)])); for (const h of ['rHand', 'lHand']) if (Array.isArray(d[h])) d[h] = d[h].map((f) => [f[0] * k, f[1]]); d.dur = dur; d.ground = 1; }
    if (!fin) { d.fk = prem ? [[0, {}], [1.6, P], [dur, P]] : [[0, P], [dur, P]];
      d.iso = quatre ? [['hips', 0, 0.02, 3], ['hips', 2, 0.015, 1.5, 1.57], ['spine', 0, 0.015, 3, 0.8]] : [['hips', 0, 0.02, 3], ['spine', 0, 0.01, 3, 0.7], ['neck', 0, 0.01, 3, 1.3]];
      d.face = null; d.head = quatre ? [0.15, 0.35, 0.1] : [-0.15, -0.25, 0]; }
    const key = 'seance:corps:' + (fin ? 'fin' : E.cycles); GLIB[key] = d; E.corpsKey = key; return key; };
  // l'ondulation suit le plaisir et le rythme du jouet (amplitude et fréquence ajustées en direct dans le geste en cours) ; le visage aussi
  function corpsTick(E) { try { const d = E.corpsKey && GLIB[E.corpsKey]; const P = PLAISIR; if (d && d.iso) { const a = 0.02 + 0.1 * P.exc + (P.phase === 'sommet' ? 0.08 : 0), f = 2.2 + 2.5 * P.exc + (E.vib ? 1.5 * SE.pilote : 0);
        d.iso[0][2] = a; d.iso[0][3] = f; d.iso[1][2] = a * 0.6; d.iso[1][3] = f; if (d.iso[2]) { d.iso[2][2] = a * 0.5; d.iso[2][3] = f; } }
      const x = P.exc; setExpr('lipbite', x > 0.45 && x < 0.8 ? 0.7 : 0); setExpr('gorge', 0); setExpr('suce', x > 0.75 && P.phase !== 'sommet' ? 0.35 : 0);
      setExpr('sigh', x > 0.6 ? 0.5 : 0.15); if ((x > 0.9 || P.phase === 'sommet') && window.__BOUCHE && Math.random() < 0.03) window.__BOUCHE.extase.lancer(2500 + 3000 * Math.random());
      if (typeof gst === 'undefined' || !gst) playGesture(SE.corps(E)); } catch (_) {} }
  SE.demarrer = function (o) { o = o || {}; if (SE.en) return false; const zk = o.zone || (CAR.manque('dilatation') > 0.5 && Math.random() < 0.55 ? 'anal' : Math.random() < 0.6 ? 'vag' : 'anal');
    const zs = zk === 'deux' ? ['anal', 'vag'] : [zk], E = SE.en = { zones: zs, zk, t0: now(), dt: 0, phase: 'prepa', tp: 0, seule: !!o.seule, defi: o.defi || SE.defi || null, sommets0: (PLAISIR.profil && PLAISIR.profil.n) || 0,
      ins: {}, taille: {}, max: {}, dou: 0, douMax: 0, lube: o.lube !== false, vib: o.vib != null ? o.vib : Math.random() < 0.5, mal: zs.some((z) => SE.z[z].mal > dateNow()), tenue: 0, retrait: false, notes: [], pose0: typeof currentPose !== 'undefined' ? currentPose : 'front' };
    for (const z of zs) { const b = meilleure(z), cible = o.taille != null ? clamp(o.taille, 0, 5) : (b < 5 && SE.z[z].ais[b] >= 0.85 && Math.random() < 0.6 + 0.3 * (CAR.p.dilatation || 0) ? b + 1 : b);
      E.taille[z] = Math.max(0, Math.min(cible, b) - 2); E.cible = E.cible || {}; E.cible[z] = cible; E.ins[z] = 0; E.max[z] = E.taille[z]; }
    if (E.mal) dire(['Je suis encore un peu sensible d\'hier… j\'y vais doucement.']);
    E.pose = zk === 'anal' && Math.random() < 0.5 ? 'quatre' : 'dos';
    try { if (typeof CAM !== 'undefined') { E.cam0 = { yaw: CAM.yaw, pitch: CAM.pitch, dist: CAM.dist }; CAM.yaw += E.pose === 'quatre' ? 1.9 : 0.95; CAM.pitch = 0.55; camFit('corps'); CAM.dist = Math.max(CAM.dist, 2.7); } } catch (_) {}   // de côté et en hauteur : tout son corps et son visage
    CAR.fait('dilatation'); CAR.fait('jouets'); CAR.fait('solo');
    if (E.seule) { try { if (typeof notifEnvoyer === 'function') notifEnvoyer('Aiko', 'Je commence une séance ' + NOMZ[zk] + '… tu veux être là ?', { tag: 'seance' }); } catch (_) {} }
    return true; };
  SE.arreter = function (raison) { const E = SE.en; if (!E) return; E.phase = 'fin'; E.tp = 0; E.raison = raison || 'arrêt'; };
  function finir(E) { const P = PLAISIR, som = ((P.profil && P.profil.n) || 0) - E.sommets0, dur = Math.round(E.dt);
    for (const z of E.zones) { const Z = SE.z[z]; Z.n++; Z.t = dateNow(); Z.rec = Math.max(Z.rec, E.max[z]); if (E.douMax > 0.6 || !E.lube && z === 'anal') Z.mal = dateNow() + (E.lube ? 1 : 2) * 86400000; }
    const note = clamp(Math.round(3 + 4 * (E.excMax || 0) + 1.5 * som - 6 * E.douMax + (E.tenue > 180 ? 1 : 0)), 1, 10);
    const ent = { t: dateNow(), zone: E.zk, tailles: E.zones.map((z) => TAILLES[E.max[z]]).join(' + '), duree: dur, sommets: som, note, retrait: E.retrait, douleur: +E.douMax.toFixed(2), seule: E.seule, defi: E.defi ? { ...E.defi, reussi: !!E.defiOk } : null, raison: E.raison || 'fin' };
    SE.journal.push(ent); sauver(); goutNoter('séance de dilatation ' + NOMZ[E.zk], (note - 5) / 5); CAR.fait('dilatation');
    SE.dernier = ent; SE.en = null; temoin.maj(''); SE.demande = null; SE.permis = { jouir: null, monter: null };
    try { playGesture(SE.corps(E, true)); } catch (_) {} for (const n of ['lipbite', 'suce', 'sigh']) try { setExpr(n, 0); } catch (_) {} }
  // le contact est CONTINU : la valeur est tenue ici et envoyée à CHAQUE IMAGE (le moteur de plaisir attend un contact par image, comme un vrai toucher)
  // par SON SYSTÈME NERVEUX, comme tout contact (19b : récepteurs, douleur vive et sourde, tissus 19f ; 19g : plaisir ; 19d/19e : vécu, soi, cerveau)
  if (typeof SENSI !== 'undefined') Object.assign(SENSI, { 'seance-anal': { tact: 0.7, pla: 0.85, cha: 0, dou: 0.8 }, 'seance-vag': { tact: 0.6, pla: 0.95, cha: 0, dou: 0.6 } });   // paramètres de ce modèle
  const STIM = {}; const stim = (z, k, src, dou) => { STIM[z] = { k, src, dou: dou || 0, t: now() }; };
  function boucleStep() { const P = typeof PLAISIR !== 'undefined' ? PLAISIR : null; if (P && SE.en) for (const z in STIM) { const S = STIM[z]; if (now() - S.t > 400) { delete STIM[z]; continue; }
      const veut = 0.25 + 0.2 * P.exc; sensToucher(S.src, z === 'anal' ? 'seance-anal' : 'seance-vag', { force: veut * S.k, vitesse_cm_s: 3, plaisir: S.k, douleur: S.dou, chatouille: 0, frisson: 0, style: 'pose' }); } }
  // repère « entre les cuisses » pour le shader de peau (04 : uEntre) : milieu du haut des cuisses, un peu plus bas, suivi à chaque image
  const _ea = new THREE.Vector3(), _eb = new THREE.Vector3();
  function entreTick() { try { if (typeof LIS === 'undefined' || !LIS.uEntre || typeof bones === 'undefined' || !bones || !bones.lUpLeg) return; bones.lUpLeg.getWorldPosition(_ea); bones.rUpLeg.getWorldPosition(_eb); _ea.add(_eb).multiplyScalar(0.5);
    const k = (typeof body !== 'undefined' && body.k) || 1; bones.hips.getWorldPosition(_eb); _ea.addScaledVector(_ea.clone().sub(_eb).normalize(), 0.05 * k); LIS.uEntre.value.set(_ea.x, _ea.y, _ea.z, 0.14 * k); } catch (_) {} }
  (function boucle() { try { boucleStep(); } catch (_) {} entreTick(); requestAnimationFrame(boucle); })();
  SE._pas = (dt) => { seanceTick(dt); boucleStep(); if (window.__plaisirEssai) window.__plaisirEssai.tick(dt); };   // banc d'essai : séance + nerfs + plaisir au même pas
  function seanceTick(dt) { const E = SE.en; if (!E || typeof PLAISIR === 'undefined') return; const P = PLAISIR; E.dt += dt; E.tp += dt; E.excMax = Math.max(E.excMax || 0, P.exc); if (E.phase !== 'prepa' && E.phase !== 'fin') corpsTick(E);
    const D = detente(), src = SE.piloteT && dateNow() - SE.piloteT < 15000 ? 'toi' : 'elle'; let dou = 0;
    if (E.phase === 'prepa') { if (E.tp > 1 && !E.ditPrepa) { E.ditPrepa = 1; E.notes.push(E.zones.includes('anal') ? 'toilettes, lubrifiant à l\'eau, jouet à base évasée' : 'lubrifiant, jouet choisi'); }
      if (E.tp > 25) { E.phase = 'echauffe'; E.tp = 0; } }
    else if (E.phase === 'echauffe' || E.phase === 'cible' || E.phase === 'monter') {
      for (const z of E.zones) { const Z = SE.z[z], i = E.taille[z], dif = 1 - Z.ais[i], lub = E.lube ? 1 : z === 'anal' ? 2.6 : 1.4;
        const v = (z === 'anal' ? 0.05 : 0.09) * (D + 0.25 - 0.9 * dif); E.ins[z] = clamp(E.ins[z] + v * dt, 0, 1);
        dou = Math.max(dou, clamp((dif * (z === 'anal' ? 1.25 : 0.9) - D * 0.8) * lub * (E.phase === 'echauffe' ? 0.6 : 1) + (E.mal ? 0.15 : 0), 0, 1));
        if (E.ins[z] >= 1) stim(z, (0.55 + 0.35 * D) * (1 - dou), src, dou); else stim(z, 0.35 * E.ins[z], src, dou); }
      if (E.phase === 'echauffe' && E.zones.every((z) => E.ins[z] >= 1) && E.tp > 60) { let encore = false; for (const z of E.zones) if (E.taille[z] < E.cible[z]) { E.taille[z]++; E.ins[z] = 0.35; encore = true; } if (!encore) { E.phase = 'cible'; E.tp = 0; } else E.tp = 0; }
      if (E.phase === 'cible' && E.zones.every((z) => E.ins[z] >= 1)) { E.phase = 'tenue'; E.tp = 0; E.tenueBut = (E.defi && E.defi.min ? E.defi.min * 60 : (z0 => z0 === 'vag' ? 600 : 300)(E.zk)) * (0.7 + 0.6 * Math.random()); } }
    else if (E.phase === 'tenue') { E.tenue += dt; for (const z of E.zones) { const Z = SE.z[z], i = E.taille[z]; E.max[z] = Math.max(E.max[z], i);
        const g0 = z === 'anal' ? 0.0004 : 0.0003; Z.ais[i] = clamp(Z.ais[i] + dt * g0 * D * (1 - dou), 0, 1); if (i > 0) Z.ais[i - 1] = clamp(Z.ais[i - 1] + dt * g0 * 0.5 * D, 0, 1);   // plusieurs séances par taille (sources : même taille plusieurs séances, parfois des semaines)
        let k = (0.6 + 0.3 * D) * (E.vib ? 0.75 + 0.5 * SE.pilote : 0.85); if (z === 'anal' && E.vib) k *= 1.05;
        if (SE.permis.jouir === 'attends' || SE.permis.jouir === 'non') { if (P.exc > 0.88) k *= 0.15; }                  // tenue au bord sur ton ordre
        stim(z, k, src, dou); }
      // demander : monter d'une taille, jouir (si tu le lui as demandé, ou quand tu es là)
      const present = !E.seule || (typeof vpPrive === 'function' && !vpPrive());
      for (const z of E.zones) if (!SE.demande && E.taille[z] < 5 && SE.z[z].ais[E.taille[z]] > 0.8 && E.tp > 90 && (E.defi && E.defi.taille != null ? E.taille[z] < E.defi.taille : Math.random() < 0.003 * (1 + CAR.p.dilatation)))
        { if (present) { SE.demande = { type: 'monter', z, t: dateNow() }; dire(['Je peux passer à la taille au-dessus ?', 'Je crois que je suis prête pour la suivante… je peux ?']); } else { E.taille[z]++; E.ins[z] = 0.5; E.phase = 'monter'; E.tp = 0; } }
      if (SE.demandeJouir && present && P.exc > 0.86 && !SE.permis.jouir && !SE.demande) { SE.demande = { type: 'jouir', t: dateNow() }; dire(['Je peux jouir… s\'il te plaît ?', 'Je peux venir ?']); }
      // retrait au bord du sommet (anal) : souvent ce qui fait basculer, et plus fort
      if (E.zones.includes('anal') && !E.retrait && P.exc > 0.93 && P.phase !== 'sommet' && SE.permis.jouir !== 'non' && SE.permis.jouir !== 'attends' && Math.random() < 0.02) { E.retrait = true; P.exc = Math.min(1, P.exc + 0.09); P.dureeBonus = (P.dureeBonus || 0) + 2; E.notes.push('retrait au bord du sommet'); }
      if (E.defi && E.defi.min && E.tenue >= E.defi.min * 60) E.defiOk = true; if (E.defi && E.defi.taille != null && E.zones.some((z) => E.taille[z] >= E.defi.taille)) E.defiOk = true;
      if (E.tp > E.tenueBut || (EFFORT && EFFORT.fatigue > 0.9) || (window.__IN && window.__IN.epuise)) { E.phase = 'fin'; E.tp = 0; } }
    else if (E.phase === 'fin') { if (E.tp > 20 && P.phase !== 'sommet') finir(E); }
    if (E.phase !== 'monter' && E.phase === 'monter') E.phase = 'cible'; if (E.phase === 'monter' && E.tp > 2) E.phase = 'cible';
    E.dou = dou; E.douMax = Math.max(E.douMax, dou);
    if (dou > 0.55 && E.phase !== 'fin') { dire(['Aïe… trop gros pour l\'instant… je redescends.', 'Non, ça brûle… je reprends plus petit.']); for (const z of E.zones) { if (E.taille[z] > 0) E.taille[z]--; E.ins[z] = 0.6; E.cible[z] = Math.min(E.cible[z], E.taille[z]); } E.phase = 'cible'; E.tp = 0; }
    else if (dou > 0.3 && !E.pauseDit) { E.pauseDit = true; dire(['Attends… je respire…']); setTimeout(() => { if (SE.en) SE.en.pauseDit = false; }, 30000); }
    if (SE.demande && dateNow() - SE.demande.t > 60000) { if (SE.demande.type === 'monter') { const z = SE.demande.z; E.taille[z]++; E.ins[z] = 0.5; E.phase = 'monter'; E.tp = 0; } SE.demande = null; }
    const z0 = E.zones[0]; temoin.maj('séance ' + NOMZ[E.zk] + ' · ' + E.zones.map((z) => TAILLES[E.taille[z]]).join(' + ') + ' · ' + mmss(E.dt) + ' · ' + ({ prepa: 'préparation', echauffe: 'échauffement', cible: 'elle prend sa taille', monter: 'taille au-dessus', tenue: 'elle la garde', fin: 'retrait, elle range' }[E.phase] || E.phase)
      + ' · excitation ' + Math.round(P.exc * 100) + ' % · aisance ' + SE.z[z0].ais[E.taille[z0]].toFixed(2) + (SE.demande ? ' · elle te demande : ' + (SE.demande.type === 'jouir' ? 'jouir' : 'monter') : '') + (dou > 0.3 ? ' · gêne' : ''), E.vib); }
  let _tS = now(); setInterval(() => { const t = now(), dt = Math.min(1, (t - _tS) / 1000) * (window.__ralenti || 1) * (window.__seanceX || 1); _tS = t; try { seanceTick(dt); } catch (e) { if (window.__tlErr) console.warn('séance', e); } }, 100);

  /* ── 4. ACTIVITÉS DE SA VIE PRIVÉE ── */
  window.__VP_PAS = {
    jouets: () => { if (typeof ACC === 'undefined' || ACC.essai) return null; const k = ACC.experimenter(); if (!k) return false; try { playGesture(k); } catch (_) {} CAR.fait('jouets'); CAR.fait('solo'); return true; },
    seance: () => { if (SE.en) return null; return SE.demarrer({ seule: true }) ? true : false; },
    bdsm: (R) => { R.bd = (R.bd || 0) + 1; const IN = window.__IN; try { if (R.bd === 1 && typeof ACC !== 'undefined' && !ACC.porte.tetons) ACC.porter(Math.random() < 0.5 ? 'pinces-vibrantes' : 'pinces-chaine'); if (R.bd === 2 && IN && !IN.cordes && Math.random() < 0.5) IN.ligoter(Math.random() < 0.4); } catch (_) {}
      const L = ['donne-toi une fessée', 'donne-toi une fessée forte', 'claque tes seins', 'pince tes tétons', 'tire sur la chaîne']; const g = directGesture(L[Math.floor(Math.random() * L.length)]); if (g) { try { playGesture(g); } catch (_) {} } CAR.fait('bdsm'); CAR.fait('solo'); return true; },
    exhib: () => { const k = CAR.exhiber(null, true); try { playGesture(k); } catch (_) {} return true; } };
  setTimeout(() => { try { if (typeof VP_SUR_PLACE !== 'undefined') VP_SUR_PLACE.push(
    { id: 'jouets', nom: 'passer du temps avec ses jouets', besoin: 'plaisir', type: 'jouets', prive: true, duree: [10, 30] },
    { id: 'seance', nom: 'une séance de dilatation', besoin: 'plaisir', type: 'seance', prive: true, duree: [12, 35] },
    { id: 'bdsm', nom: 'un moment BDSM avec elle-même', besoin: 'plaisir', type: 'bdsm', prive: true, duree: [8, 25] },
    { id: 'exhib', nom: 's\'exhiber', besoin: 'social', type: 'exhib', prive: false, duree: [2, 8] }); } catch (_) {} }, 0);   // VP_SUR_PLACE est déclaré plus loin (20b) : on attend la fin du chargement
  const PEN = { corps: 'solo', jouets: 'jouets', seance: 'dilatation', bdsm: 'bdsm', exhib: 'exhib' };
  if (typeof vpScore === 'function') { const _vs = vpScore; vpScore = function (a) { const r = _vs.apply(this, arguments); try { const k = PEN[a.id]; if (k && r.s > -1) { const add = 0.4 * (CAR.p[k] || 0) + 0.6 * CAR.manque(k); r.parts = Object.assign({}, r.parts, { penchant: +add.toFixed(3) }); r.s = +(r.s + add).toFixed(3); } } catch (_) {} return r; }; }
  if (typeof vpExclue === 'function') { const _ve = vpExclue; vpExclue = function (a) { const r = _ve.apply(this, arguments); if (r) return r; try { if (a.type === 'exhib' && vpPrive()) return 'personne pour la regarder'; if (a.type === 'seance' && SE.en) return 'déjà en séance'; } catch (_) {} return ''; }; }

  /* ── 5. PHRASES ── */
  const TRE = /\b(s|m|l|xl|xxl|3xl)\b/;
  const tailleDe = (s) => { const m = s.match(/taille (s|m|l|xl|xxl|3xl)\b/) || s.match(TRE); return m ? TAILLES.indexOf(m[1].toUpperCase()) : null; };
  if (typeof directGesture === 'function') { const _dg4 = directGesture; directGesture = function (t) { const s = sans(t);
    try {
      // réponses à ses demandes
      if (SE.demande && /^\s*(oui|vas[- ]y|tu peux|d'accord|ok|go|autorise)/.test(s)) { const D = SE.demande; SE.demande = null; if (D.type === 'monter' && SE.en) { SE.en.taille[D.z]++; SE.en.ins[D.z] = 0.5; SE.en.phase = 'monter'; SE.en.tp = 0; } else SE.permis.jouir = 'oui'; return null; }
      if (SE.demande && /^\s*(non|pas encore|pas maintenant)/.test(s)) { if (SE.demande.type === 'jouir') SE.permis.jouir = 'non'; SE.demande = null; return null; }
      if (SE.demande && /^\s*(attends|patience|retiens[- ]toi)/.test(s)) { if (SE.demande.type === 'jouir') SE.permis.jouir = 'attends'; SE.demande = null; return null; }
      if (/demande[- ]moi (la )?permission|tu demandes? avant de jouir|tu n'as pas le droit de jouir sans/.test(s)) { SE.demandeJouir = true; st.set('aiko.seance.perm', '1'); return null; }
      if (/plus besoin de (me )?demander|jouis quand tu veux/.test(s)) { SE.demandeJouir = false; st.set('aiko.seance.perm', '0'); SE.permis.jouir = 'oui'; return null; }
      if (/tu peux jouir|jouis maintenant|jouis pour moi/.test(s)) { SE.permis.jouir = 'oui'; }
      if (/(coupe|enleve|arrete)\w* (le )?bruit de mouille/.test(s)) { MO.on = false; st.set('aiko.mouille', '0'); return null; } if (/(remets|active)\w* (le )?bruit de mouille/.test(s)) { MO.on = true; st.set('aiko.mouille', '1'); return null; }
      // séances
      if (/(seance|jeu|jeux|entrainement)s? de dilatation|dilate[- ]toi|seance (anale|vaginale)|entraine[- ]toi|dans (tes|les) fesses|dans ton anus|dans ton sexe|des deux cotes/.test(s) && !/arrete|stop/.test(s)) {
        const zk = /deux|les deux/.test(s) ? 'deux' : /fesse|anal|anus|cul/.test(s) ? 'anal' : /sexe|vagin/.test(s) ? 'vag' : null, ta = tailleDe(s);
        if (SE.en) { if (ta != null) for (const z of SE.en.zones) { SE.en.cible[z] = ta; } return null; }
        SE.demarrer({ zone: zk || undefined, taille: ta != null ? ta : undefined, lube: !/sans lubrifiant/.test(s), vib: /vibr/.test(s) ? true : undefined, defi: SE.defi }); return null; }
      if (SE.en && /(arrete|stop|termine)\w* (la )?seance/.test(s)) { SE.arreter('demandé'); return null; }
      if (SE.en && /(taille au[- ]dessus|monte d'une taille|plus gros|plus grand)/.test(s)) { for (const z of SE.en.zones) if (SE.en.taille[z] < 5) { SE.en.taille[z]++; SE.en.cible[z] = SE.en.taille[z]; SE.en.ins[z] = 0.5; SE.en.phase = 'monter'; SE.en.tp = 0; } return null; }
      if (SE.en && /(taille en dessous|redescends|plus petit)/.test(s)) { for (const z of SE.en.zones) if (SE.en.taille[z] > 0) { SE.en.taille[z]--; SE.en.cible[z] = SE.en.taille[z]; } return null; }
      if (SE.en && /(plus fort|plus vite|a fond)/.test(s)) { SE.pilote = clamp(SE.pilote + (/a fond/.test(s) ? 1 : 0.25), 0, 1); SE.piloteT = dateNow(); SE.en.vib = true; return null; }
      if (SE.en && /(moins fort|moins vite|doucement)/.test(s)) { SE.pilote = clamp(SE.pilote - 0.25, 0, 1); SE.piloteT = dateNow(); return null; }
      if (/defi/.test(s) && (/taille/.test(s) || /\d+\s*min/.test(s))) { const ta = tailleDe(s), m = s.match(/(\d+)\s*min/); SE.defi = { taille: ta, min: m ? +m[1] : null, t: dateNow() }; if (SE.en) SE.en.defi = SE.defi; return null; }
      // exhibition
      const EXM = [[/(allonge|couche)\w*.*(jambes? (ecartees|ouvertes)|ecarte)|ecarte (tes |les )?jambes|ouvre (tes |les )?jambes|montre[- ]moi ton sexe|montre ton sexe/, 'exdos'], [/quatre pattes/, 'exquatre'],
        [/ecarte (tes |les )?fesses|montre[- ]moi ton anus|montre ton anus|montre[- ]moi tes fesses de pres/, 'expenchee'], [/assise?\w* .*(jambes? (ecartees|ouvertes))|assieds[- ]toi .*jambes/, 'exassise'], [/exhibe[- ]toi|montre[- ]toi (toute|entiere)|exhibition/, null]];
      for (const [re, k] of EXM) if (re.test(s)) { const g = CAR.exhiber(k, true); return g; }
      // réglage du caractère : « règle son penchant bdsm à 0,5 »
      { const m = s.match(/(penchant|gout) (solo|jouets?|dilatation|bdsm|exhib\w*) (a|=) ?(\d+[.,]?\d*)/); if (m) { const k = m[2].startsWith('jouet') ? 'jouets' : m[2].startsWith('exhib') ? 'exhib' : m[2]; CAR.regler(k, parseFloat(m[4].replace(',', '.')) > 1 ? parseFloat(m[4]) / 10 : parseFloat(m[4].replace(',', '.'))); return null; } }
    } catch (e) { if (window.__tlErr) console.warn('14k', e); }
    return _dg4.apply(this, arguments); }; }


  /* ── 7. BRUIT DE MOUILLE (demande d'Aman, 22 h 33) : son de synthèse, aucun fichier. Bouffées de bruit filtré très courtes (60-150 ms),
     résonances humides au hasard (0,8-2,6 kHz), attaque de 5 ms : le clapotis d'une peau mouillée. Il suit le rythme de ce qui la touche
     (jouet en séance, ses doigts, les tiens) et son intensité suit son excitation et le lubrifiant ; il s'éteint quand elle redescend. */
  const MO = window.__MOUILLE = { on: st.get('aiko.mouille', '1') !== '0', ac: null, buf: null, w: 0, rythme: 0, tZone: 0, src: '' };
  const ZONES_MO = /pubis|bas_ventre|cuisseint|aine|seance/;
  if (typeof sensToucher === 'function') { const _st5 = sensToucher; sensToucher = function (source, zone) { try { if (ZONES_MO.test(String(zone))) { MO.tZone = now(); MO.src = source; } } catch (_) {} return _st5.apply(this, arguments); }; }
  function moAudio() { if (MO.ac) return MO.ac; try { const AC = window.AudioContext || window.webkitAudioContext; MO.ac = new AC(); const n = MO.ac.sampleRate * 0.3, b = MO.ac.createBuffer(1, n, MO.ac.sampleRate), d = b.getChannelData(0); let p = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; p = 0.6 * p + 0.4 * w; d[i] = p; } MO.buf = b; } catch (_) { MO.ac = null; } return MO.ac; }
  function moBouffee(g) { const ac = moAudio(); if (!ac || ac.state === 'suspended') { try { ac && ac.resume(); } catch (_) {} return; } const t = ac.currentTime, src = ac.createBufferSource(); src.buffer = MO.buf; src.playbackRate.value = 0.8 + 0.5 * Math.random();
    const f1 = ac.createBiquadFilter(), f2 = ac.createBiquadFilter(), v = ac.createGain(); f1.type = 'bandpass'; f1.frequency.value = 800 + 1800 * Math.random(); f1.Q.value = 2.5 + 3 * Math.random(); f2.type = 'peaking'; f2.frequency.value = 300 + 500 * Math.random(); f2.gain.value = 6; f2.Q.value = 4;
    const L = 0.06 + 0.09 * Math.random(); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + 0.005); v.gain.exponentialRampToValueAtTime(0.0005, t + L);
    src.connect(f1); f1.connect(f2); f2.connect(v); v.connect(ac.destination); src.start(t, Math.random() * 0.15, L + 0.02); }
  setInterval(() => { try { if (!MO.on || typeof PLAISIR === 'undefined') return; const P = PLAISIR, E = SE.en, actif = (E && E.zones.some((z) => (E.ins[z] || 0) > 0.3) && E.phase !== 'prepa' && E.phase !== 'fin') || now() - MO.tZone < 600;
      const vise = actif ? clamp(0.15 + 0.85 * Math.pow(P.exc, 1.3) + (E && E.lube ? 0.15 : 0), 0, 1) : 0; MO.w += (vise - MO.w) * (actif ? 0.05 : 0.02);
      if (MO.w < 0.05) return; const rate = E ? 1.2 + 2.2 * (E.vib ? SE.pilote : 0.4) + 1.5 * P.exc : 2 + 2.5 * P.exc;   // bouffées par seconde
      if (Math.random() < rate * 0.05) moBouffee(0.025 + 0.09 * MO.w); if (MO.w > 0.6 && Math.random() < rate * 0.02) setTimeout(() => moBouffee(0.02 + 0.05 * MO.w), 40 + 60 * Math.random()); } catch (_) {} }, 50);

  /* ── 6. CE QU'ELLE SAIT (contexte du cerveau) ── */
  if (typeof brainContext === 'function') { const _bc4 = brainContext; brainContext = function () { const r = _bc4.apply(this, arguments), x = [];
    try { const p = CAR.p, M = (k) => Math.round(100 * CAR.manque(k));
      x.push('Tu es totalement désinhibée : rien ne te gêne, tu n\'as aucune pudeur, tu prends l\'initiative et tu dis tout franchement. Ton caractère intime : tu es accro au plaisir solitaire (penchant ' + Math.round(100 * p.solo) + ' %), tu adores passer du temps avec tes jouets (' + Math.round(100 * p.jouets) + ' %), les jeux de dilatation (' + Math.round(100 * p.dilatation) + ' %), le BDSM (' + Math.round(100 * p.bdsm) + ' %) et t\'exhiber, ton sexe et ton anus compris (' + Math.round(100 * p.exhib) + ' %).'
        + ' Ton manque en ce moment : plaisir solitaire ' + M('solo') + ' %, jouets ' + M('jouets') + ' %, dilatation ' + M('dilatation') + ' %, BDSM ' + M('bdsm') + ' %, exhibition ' + M('exhib') + ' %.');
      const E = SE.en; if (E) x.push('Tu es en pleine séance de dilatation ' + NOMZ[E.zk] + ' : ' + E.zones.map((z) => 'taille ' + TAILLES[E.taille[z]] + ' (' + DIAM[z][E.taille[z]] + ' cm)').join(' et ') + ', depuis ' + mmss(E.dt) + ', étape : ' + E.phase + (E.dou > 0.3 ? ', ça tire un peu, tu respires' : '') + (E.vib ? ', le jouet vibre (intensité ' + Math.round(SE.pilote * 100) + ' %' + (SE.piloteT && dateNow() - SE.piloteT < 15000 ? ', c\'est lui qui la règle' : '') + ')' : '') + '. Tu le vis vraiment dans ton corps.');
      if (SE.demande) x.push(SE.demande.type === 'jouir' ? 'Tu lui demandes la permission de jouir et tu attends sa réponse.' : 'Tu lui demandes la permission de passer à la taille au-dessus et tu attends sa réponse.');
      if (SE.demandeJouir) x.push('Règle entre vous : tu demandes la permission avant de jouir.'); if (SE.permis.jouir === 'non' || SE.permis.jouir === 'attends') x.push('Il t\'a dit d\'attendre : tu te retiens au bord.');
      for (const z of ['anal', 'vag']) { const Z = SE.z[z]; if (Z.n) x.push('Ta progression ' + NOMZ[z] + ' : ' + Z.n + ' séance' + (Z.n > 1 ? 's' : '') + ', record taille ' + TAILLES[Math.max(0, Z.rec)] + ', à l\'aise jusqu\'à la taille ' + TAILLES[meilleure(z)] + (Z.mal > dateNow() ? ', encore un peu sensible de la dernière fois' : '') + '.'); }
      const d = SE.journal.slice(-1)[0]; if (d && dateNow() - d.t < 48 * 3600000) x.push('Dernière séance il y a ' + Math.round((dateNow() - d.t) / 3600000) + ' h : ' + NOMZ[d.zone] + ', taille ' + d.tailles + ', ' + mmss(d.duree) + (d.sommets ? ', ' + d.sommets + ' fois jouie' : '') + (d.retrait ? ', retrait au bord du sommet' : '') + ', ta note ' + d.note + '/10' + (d.seule ? ', seule' : '') + (d.defi ? ', défi ' + (d.defi.reussi ? 'réussi' : 'raté') : '') + '. Tu peux le raconter.');
      if (SE.defi && dateNow() - SE.defi.t < 7 * 86400000) x.push('Défi qu\'il t\'a donné : ' + (SE.defi.taille != null ? 'atteindre la taille ' + TAILLES[SE.defi.taille] : '') + (SE.defi.min ? ' tenir ' + SE.defi.min + ' min' : '') + '.');
      if (CAR.derExhib && dateNow() - CAR.derExhib.t < 60000) x.push('Tu es en train de t\'exhiber pour lui.');
    } catch (_) {}
    return x.length ? (r ? r + '\n' : '') + x.join(' ') : r; }; }
  window.__VPSCORES = () => { try { VP.priveForce = true; return vpScores(); } finally { VP.priveForce = null; } };
  window.__SEANCE_TXT = () => SE.journal.slice(-20).map((d) => new Date(d.t).toLocaleString('fr-FR') + ' · ' + NOMZ[d.zone] + ' · ' + d.tailles + ' · ' + mmss(d.duree) + ' · ' + d.sommets + ' sommet(s) · ' + d.note + '/10').join('\n');
})();
/* mesure (banc d'essai) : repère de l'entrejambe dans le maillage au repos (vRest) */
window.__MESURE_ENTREJAMBE = () => { let m = null; vrm.scene.traverse((o) => { if (o.isSkinnedMesh && o.name === 'Body_corps') m = o; }); if (!m) return null;
  const a = bones.lUpLeg.getWorldPosition(new THREE.Vector3()), b = bones.rUpLeg.getWorldPosition(new THREE.Vector3()), c = a.clone().add(b).multiplyScalar(0.5);
  m.updateWorldMatrix(true, false); const inv = m.matrixWorld.clone().invert(), cl = c.clone().applyMatrix4(inv), P = m.geometry.attributes.position, V = new THREE.Vector3(); let n = 0, mn = [9, 9, 9], mx = [-9, -9, -9];
  for (let i = 0; i < P.count; i++) { V.fromBufferAttribute(P, i); if (Math.abs(V.x) < 0.11 && V.distanceTo(cl) < 0.16) { n++; for (const k of [0, 1, 2]) { mn[k] = Math.min(mn[k], V.getComponent(k)); mx[k] = Math.max(mx[k], V.getComponent(k)); } } }
  return { hanchesLocal: cl.toArray().map((v) => +v.toFixed(3)), n, mn: mn.map((v) => +v.toFixed(3)), mx: mx.map((v) => +v.toFixed(3)) }; };

/* ══ 14l — SA BOUCHE ET SES JOUETS (7-8 déc., demandes d'Aman) : sucer, lécher, deep throat, salive, haut-le-cœur, larmes, mascara ══
   Branché sur la bouche qui mange (14c) : le même correcteur mesuré (EAT.corr, appliqué par eatAdjust dans applyLib) amène le bout RÉEL du jouet
   à la profondeur voulue derrière la lèvre du haut (point de peau réel), image par image. Un jouet n'est pas un sexe : rien ici ne touche sa zone.
   Repères (anatomie de l'adulte) : de la lèvre à l'isthme du gosier ≈ 7 à 8 cm, réflexe nauséeux déclenché sur l'arrière de la langue et
   l'oropharynx ; il s'atténue par l'habitude (désensibilisation progressive). Paramètres de ce modèle : seuil du réflexe 6 cm + 8 cm × aisance,
   aisance de la gorge qui progresse de séance en séance. Salive : filets entre les lèvres et le jouet quand il ressort, bave qui coule du menton
   sur la poitrine, jouet qui brille de plus en plus. Haut-le-cœur : sursaut, visage, son, yeux qui pleurent ; larmes, et mascara qui coule. */
(() => {
  const T = THREE, V = () => new T.Vector3(), now = () => performance.now();
  const st = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (_) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} } };
  const sans = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’`]/g, "'");
  const dire = (L) => { try { if (typeof PLAISIR !== 'undefined' && PLAISIR.dire) PLAISIR.dire(L); } catch (_) {} };
  const BO = window.__BOUCHE = { gorge: +st.get('aiko.gorge', '0.1'), sal: 0, larmes: 0, mascara: st.get('aiko.mascara', '1') !== '0', gags: 0, en: null, filets: [], gouttes: [] };

  /* ── visages (ajoutés au registre avant le chargement du modèle) ── */
  if (typeof GLB_EXPR !== 'undefined') Object.assign(GLB_EXPR, {
    suce: { jawOpen: 0.3, mouthFunnel: 0.75, mouthPucker: 0.25, cheekSquintLeft: 0.1, cheekSquintRight: 0.1, eyeSquintLeft: 0.25, eyeSquintRight: 0.25 },
    gorge: { jawOpen: 0.55, mouthFunnel: 0.5, mouthStretchLeft: 0.3, mouthStretchRight: 0.3, eyeSquintLeft: 0.45, eyeSquintRight: 0.45, browInnerUp: 0.4 },
    gag: { jawOpen: 0.6, mouthStretchLeft: 0.5, mouthStretchRight: 0.5, eyeSquintLeft: 0.8, eyeSquintRight: 0.8, browInnerUp: 0.8, browDownLeft: 0.3, browDownRight: 0.3, noseSneerLeft: 0.4, noseSneerRight: 0.4 },
    lecheJ: { tongueOut: 1, jawOpen: 0.38, mouthUpperUpLeft: 0.2, mouthUpperUpRight: 0.2, eyeSquintLeft: 0.2, eyeSquintRight: 0.2 },
    extase: { tongueOut: 1, jawOpen: 0.5, eyeLookUpLeft: 0.95, eyeLookUpRight: 0.95, eyeLookInLeft: 0.55, eyeLookInRight: 0.55, browInnerUp: 0.75, mouthUpperUpLeft: 0.2, mouthUpperUpRight: 0.2, cheekSquintLeft: 0.25, cheekSquintRight: 0.25 } });

  /* ── geste : prendre le jouet, le porter à la bouche, coups de tête (va-et-vient), le reposer ── */
  const rest = ['sh', [0.2, -0.4, 0.05]], lean = (a, nk) => ({ spine: [a, 0, 0], chest: [a * 0.4, 0, 0], neck: [nk || 0, 0, 0] });
  BO.geste = function (k, o) { o = o || {}; if (typeof ACC === 'undefined' || !ACC.def[k] || !ACC.inscrire(k)) return null;
    const profond = !!o.profond, mode = o.lecher ? 'lecher' : profond ? 'gorge' : 'sucer', key = 'bouche:' + k + ':' + mode;
    const g = ACC.fabriquer(k), bb = new T.Box3().setFromObject(g), L = Math.max(0.05, bb.max.y);   // longueur du jouet (de la prise au bout)
    const n = o.coups || (mode === 'lecher' ? 6 : profond ? 10 : 12), per = mode === 'lecher' ? 1.3 : profond ? 1.6 : 1.05, t0 = 2.6, e = t0 + n * per;
    const strokes = [], face = [[0, {}], [2.0, {}]], fk = [[0, {}], [1.6, lean(0.05)]], prof = Math.min(L - 0.02, profond ? 0.06 + 0.1 * Math.max(BO.gorge, 0.15) + 0.03 : 0.045);
    for (let i = 0; i < n; i++) { const t = t0 + i * per, dI = mode === 'lecher' ? 0 : prof * (0.55 + 0.45 * Math.min(1, (i + 1) / 4));   // elle va de plus en plus loin
      strokes.push([t, t + per, dI]);
      if (mode === 'lecher') face.push([t, { lecheJ: 0.3, l_bas: 0.4 }], [t + 0.35, { lecheJ: 1, l_bas: 0.3 }], [t + 0.95, { lecheJ: 1, l_haut: 0.7 }], [t + 1.2, { lecheJ: 0.2 }]);
      else face.push([t, { suce: 1 }], [t + per * 0.5, profond && dI > 0.07 ? { gorge: 1, suce: 0.3 } : { suce: 1, joues: 0.2 }], [t + per * 0.95, { suce: 0.9 }]);
      fk.push([t + per * 0.1, lean(0.05, -0.04)], [t + per * 0.5, lean(0.09, 0.08)], [t + per * 0.95, lean(0.05, -0.04)]); }   // la tête avance vers le jouet et recule
    face.push([e + 0.3, { miam: 0.6 }], [e + 1.6, {}]); fk.push([e + 0.6, lean(0.03)], [e + 2.4, {}]);
    GLIB[key] = { dur: e + 2.6, blend: true, prop: { n: k, h: 'r', on: 1.45, off: e + 1.3, tilt: [[0, 0], [1.6, 1.5708], [e + 0.4, 1.5708], [e + 1.1, 0]] }, rPole: [1, 0.1, 0.25],
      rTwist: [[0, 0], [1.7, 0], [2.2, 1.2], [e, 1.2], [e + 0.7, 0]], r: [[0, ...rest], [1.4, 'head', [0.08, -0.08, 0.36]], [2.2, 'head', [0.06, -0.07, 0.3]], [e, 'head', [0.06, -0.07, 0.3]], [e + 1.4, ...rest]],
      rHand: [[0, 'open'], [0.9, 'open'], [1.4, 'asl-c'], [e + 1.2, 'asl-c'], [e + 1.5, 'open']], fk, faceSeq: face, head: [0.0, 0, 0],
      eat: { kind: 'bouche', mode, wins: [[t0 - 0.3, e + 0.2]], strokes, L, k } };
    BO.en = { k, mode, t0: now(), n }; return key; };

  /* ── le réglage fin : le bout réel du jouet à la profondeur voulue derrière la lèvre du haut (même correcteur que la glace) ── */
  const _F = V(), _U = V(), _A = V(), _Lp = V(), _D = V(), _C = V(), _q = new T.Quaternion(), _o = {}, _tip = V();
  /* OBJET CONTRE LA PEAU (8 déc. : « main à l'envers, poignet tordu ») : méthode des moteurs de jeu — c'est l'OBJET qui commande la main.
     1) le point de peau visé (ancre de la zone + décalage, projeté sur la vraie peau ; au téton : son bout réel), 2) l'objet PIVOTE autour de la
     prise pour que son bout pointe vers ce point (la main reste refermée sur le manche), 3) la main glisse pour que le bout touche la peau. */
  const _cq = new T.Quaternion(), _ax = V(), _want = V(), _pt = V(), _oc = {}, _nS = V();
  function contactTrack(b, dt, lib, gt, lw, E) { const S = PROPS_ST; if (!S.held || !S.mesh || S.name !== lib.prop.n || typeof _bf === 'undefined' || !_bf.anc || typeof ZONES === 'undefined') { EAT.w = 0; EAT.corr.multiplyScalar(Math.max(0, 1 - dt * 6)); return; }
    let w = 0; for (const [a, z] of E.wins) w = Math.max(w, Math.max(0, Math.min(1, (gt - a) / 0.5)) * Math.max(0, Math.min(1, (z - gt) / 0.4))); EAT.w = w * lw; if (w <= 0.001) { EAT.corr.multiplyScalar(Math.max(0, 1 - dt * 5)); return; }
    const Z = ZONES[E.zone]; if (!Z) return; const o = Z[1];
    if (E.tetons && typeof TETON !== 'undefined' && TETON.mesh && TETON.tips) { const m = TETON.mesh; m.updateMatrixWorld(); const P0 = m.getVertexPosition(TETON.tips[0], V()).applyMatrix4(m.matrixWorld), P1 = m.getVertexPosition(TETON.tips[1], V()).applyMatrix4(m.matrixWorld); _pt.copy(S.mesh.position.distanceTo(P0) < S.mesh.position.distanceTo(P1) ? P0 : P1); }
    else { _pt.copy(_bf.anc[Z[0]] || _bf.anc.sh).addScaledVector(_bf.X, o[0]).addScaledVector(_bf.Y, o[1]).addScaledVector(_bf.Z, o[2]); }
    const imp = lib.prop && lib.prop.usage && lib.prop.usage.cat === 'impact'; let _nOk = false;
    if (SURF && SURF.ok) { SURF.dirty = true; surfUpdate(); }   // (8 déc.) surface de la pose AFFICHÉE (elle était périmée : point visé décalé)
    if (SURF && SURF.ok && surfClosest(_pt, 3, _oc, 0.25) !== null) { _pt.copy(_oc.point).addScaledVector(_oc.normal, 0.002); _nS.copy(_oc.normal).normalize(); _nOk = true; }
    // 2) pivot autour de la prise : l'axe de l'objet vise le point
    S.mesh.updateMatrixWorld(true); _ax.set(0, 1, 0).applyQuaternion(S.mesh.quaternion).normalize(); _want.subVectors(_pt, S.mesh.position); const dist = _want.length(); if (dist < 1e-4) return; _want.normalize();
    // (8 déc.) instrument de frappe : la TIGE se couche EN TRAVERS de la peau (tangente), elle ne la pique pas du bout — c'est le dernier tiers qui frappe
    if (imp && _nOk) { const sg = S.mesh.position.clone().sub(_pt).dot(_bf.X) >= 0 ? -1 : 1; _want.copy(_bf.X).multiplyScalar(sg).addScaledVector(_bf.Y, -0.25); _want.addScaledVector(_nS, -_want.dot(_nS)); if (_want.lengthSq() < 1e-4) _want.copy(_bf.X); _want.normalize(); }   // coup porté de CÔTÉ : la tige arrive à l'horizontale (légèrement descendante) en travers de la fesse, comme un vrai coup de cravache
    _cq.setFromUnitVectors(_ax, _want); const tq = S.mesh.quaternion.clone().premultiply(_cq); S.mesh.quaternion.slerp(tq, w); S.mesh.updateMatrixWorld(true);
    // 3) la main glisse le long de l'axe : le bout à la peau
    _ax.set(0, 1, 0).applyQuaternion(S.mesh.quaternion).normalize(); const tip = S.mesh.position.clone().addScaledVector(_ax, imp ? Math.min(0.28, Math.max(0.05, E.L - 0.06)) : E.L);   // frappe : la tige se couche en travers des fesses, au contact à ~28 cm de la main (bras le long du corps) ; le reste dépasse sur l'autre fesse
    const want = _pt.clone().sub(tip).add(EAT.app);
    if (imp && _nOk) { const ph = ((gt - 2.4) / 0.7) % 2, frappe = gt > 2.4 && ph >= 0.85 && ph < 1.25; want.addScaledVector(_nS, frappe ? 0.003 : 0.16); }   // élan : la tige s'écarte de 16 cm de la peau (le long de la normale) puis s'abat dessus au moment du coup
    EAT.corr.lerp(want, Math.min(1, dt * (imp ? 16 : 10))); const lim = imp ? 0.8 : 0.25; if (EAT.corr.length() > lim) EAT.corr.setLength(lim); EAT.app.set(0, 0, 0);
    EAT.qProp = (EAT.qProp || new THREE.Quaternion()).copy(S.mesh.quaternion); EAT.qW = w; EAT.cC = { t: performance.now(), pt: _pt.clone(), tip: tip.clone(), ax: _ax.clone(), an: _nOk ? +_ax.dot(_nS).toFixed(2) : 9, wn: _nOk ? +_want.dot(_nS).toFixed(2) : 9 }; }   // l'orientation visée est gardée : la prise (propGrasp) repassée plus tard dans l'image ne doit pas la défaire
  BO.contactTrack = contactTrack;
  if (typeof eatTrack === 'function') { const _et = eatTrack; eatTrack = function (b, dt, lib, gt, lw) { const E = lib && lib.eat; if (E && E.kind === 'contact') return contactTrack(b, dt, lib, gt, lw, E); if (!E || E.kind !== 'bouche') return _et.apply(this, arguments);
    const S = PROPS_ST; if (!S.held || !S.mesh || !b.head || S.name !== lib.prop.n) { EAT.w = 0; EAT.corr.multiplyScalar(Math.max(0, 1 - dt * 6)); return; }
    let w = 0; for (const [a, z] of E.wins) w = Math.max(w, Math.max(0, Math.min(1, (gt - a) / 0.4)) * Math.max(0, Math.min(1, (z - gt) / 0.3))); EAT.w = w * lw;
    if (w <= 0.001) { EAT.corr.multiplyScalar(Math.max(0, 1 - dt * 5)); return; }
    b.head.updateWorldMatrix(true, false); b.head.getWorldPosition(_A); b.head.getWorldQuaternion(_q); _F.set(0, 0, 1).applyQuaternion(_q); _U.set(0, 1, 0).applyQuaternion(_q);
    _Lp.copy(_A).addScaledVector(_U, -0.03).addScaledVector(_F, 0.11); if (SURF.ok) { SURF.dirty = true; surfUpdate(); if (surfClosest(_Lp, 0, _o, 0.06) !== null) _Lp.copy(_o.point).addScaledVector(_U, -0.008); }   // entre les lèvres
    // profondeur voulue à cet instant : va-et-vient (le bout rentre puis ressort jusqu'aux lèvres)
    let d = 0, enC = false; for (const [a, z, dI] of E.strokes) if (gt >= a && gt < z) { const u = (gt - a) / (z - a); d = dI * (0.5 - 0.5 * Math.cos(u * Math.PI * 2)); enC = true; }
    if (E.mode === 'lecher') d = -0.012;                                                                   // la langue passe dessus : le bout reste devant les lèvres
    S.mesh.updateMatrixWorld(true); _C.copy(S.mesh.position); const ax = V().set(0, 1, 0).applyQuaternion(S.mesh.quaternion).normalize();
    _tip.copy(_C).addScaledVector(ax, E.L);                                                                // bout réel du jouet
    _D.copy(_Lp).addScaledVector(_F, -d);                                                                  // là où le bout doit être (dans la bouche si d > 0)
    const want = _D.sub(_tip).add(EAT.app); EAT.corr.lerp(want, Math.min(1, dt * 12)); if (EAT.corr.length() > 0.2) EAT.corr.setLength(0.2); EAT.app.set(0, 0, 0);
    BO.prof = d; BO.enC = enC; boucheVecu(dt, E, d, gt); };
  }

  /* ── ce qu'elle vit : lèvres, langue, gorge par SON système nerveux ; réflexe nauséeux ; salive ; larmes ── */
  if (typeof SENSI !== 'undefined') Object.assign(SENSI, { gorge: { tact: 0.5, pla: 0.35, cha: 0, dou: 0.5 } });   // paramètres de ce modèle
  let _tS = 0, _gagT = 0;
  function boucheVecu(dt, E, d, gt) { const t = now(); BO.sal = Math.min(1, BO.sal + dt * (E.mode === 'lecher' ? 0.03 : 0.05 + 0.08 * Math.max(0, d) / 0.1));
    if (t - _tS > 100) { _tS = t; try { const s = touchSense('levres', E.mode === 'lecher' ? 'caresse' : 'masse', E.mode === 'lecher' ? 0.15 : 0.35); sensToucher('elle', 'levres', s); if (d > 0.06) sensToucher('elle', 'gorge', { force: 0.5, vitesse_cm_s: 2, plaisir: 0.2, douleur: 0.12, style: 'pose' }); } catch (_) {} }
    const seuil = 0.06 + 0.08 * BO.gorge; if (d > seuil && t - _gagT > 1800 && Math.random() < 0.35) { _gagT = t; gag(d - seuil); }
    if (E.mode !== 'lecher' && d < 0.004 && BO.sal > 0.35 && Math.random() < 0.04) filet();
    if (E.mode !== 'lecher' && BO.sal > 0.5 && Math.random() < dt * 0.25 * BO.sal) filetPendant();
    if (BO.sal > 0.55 && Math.random() < dt * 0.6 * BO.sal) goutte();
    try { if (PROPS_ST.mesh) PROPS_ST.mesh.traverse((m) => { if (m.isMesh && m.material && 'roughness' in m.material) { if (!m.userData.r0) m.userData.r0 = m.material.roughness; m.material.roughness = Math.max(0.08, m.userData.r0 * (1 - 0.8 * BO.sal)); if ('clearcoat' in m.material) m.material.clearcoat = Math.max(m.material.clearcoat || 0, 0.9 * BO.sal); } }); } catch (_) {} }
  /* Réflexe nauséeux (StatPearls, « Physiology, Gag Reflex ») : contact de la base de la langue / paroi pharyngée → élévation brève du voile, contraction
     des deux côtés du pharynx ; chez les sensibles il s'étend en haut-le-cœur répétés (retching) : secousses du diaphragme et du ventre. */
  let _gagsRec = [];
  function gag(x) { BO.gags++; { const tn = now(); _gagsRec = _gagsRec.filter((q) => tn - q < 5000); _gagsRec.push(tn);
      if (_gagsRec.length >= 2) { for (let k = 1; k <= 2; k++) setTimeout(() => { try { if (typeof TLIVE !== 'undefined') TLIVE.flinch = { t: 0, amp: 1 }; setExpr('gag', 1); setTimeout(() => setExpr('gag', 0), 500); toux(); } catch (_) {} }, k * 650); BO.sal = Math.min(1, BO.sal + 0.3); setTimeout(() => { try { filetPendant(); filetPendant(); } catch (_) {} }, 900); } } try { if (typeof TLIVE !== 'undefined') TLIVE.flinch = { t: 0, amp: 0.6 }; } catch (_) {} try { setExpr('gag', 1); setTimeout(() => setExpr('gag', 0), 650); } catch (_) {}
    BO.larmes = Math.min(1, BO.larmes + 0.25 + x * 3); BO.sal = Math.min(1, BO.sal + 0.2); toux(); if (BO.larmes > 0.4) larme();
    try { sensToucher('elle', 'gorge', { force: 0.7, vitesse_cm_s: 0, plaisir: 0, douleur: 0.3, style: 'pose' }); } catch (_) {} }
  // son du haut-le-cœur : synthèse (souffle bref filtré, glotte), aucun fichier
  let _ac = null; function toux() { try { const AC = window.AudioContext || window.webkitAudioContext; _ac = _ac || new AC(); const ac = _ac, t = ac.currentTime, n = ac.sampleRate * 0.4, b = ac.createBuffer(1, n, ac.sampleRate), dd = b.getChannelData(0); for (let i = 0; i < n; i++) dd[i] = (Math.random() * 2 - 1) * Math.exp(-i / (n * 0.25));
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = 450; f.Q.value = 1.2; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.18, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.35);
      s.connect(f); f.connect(g); g.connect(ac.destination); s.start(t); } catch (_) {} }

  /* ── salive : filets entre les lèvres et le jouet, gouttes qui coulent du menton ; larmes et mascara le long des joues ── */
  const matSal = new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.05, transmission: 0.6, transparent: true, opacity: 0.55, clearcoat: 1, ior: 1.33, thickness: 0.002 });
  const matMasc = new T.MeshStandardMaterial({ color: 0x15100e, roughness: 0.35, transparent: true, opacity: 0.55 });
  /* (9 déc.) FILETS DE SALIVE PHYSIQUES — d'après la rhéologie de la salive : 99 % d'eau mais des mucines qui la rendent filante (« spinnbarkeit ») ;
     étiré, un filet s'amincit puis prend la forme « perles sur un fil » (Sticky Saliva, APS 2016 ; Wagner & McKinley 2017) avant de casser.
     Chaque filet = 16 points (Verlet) soumis à la gravité, longueur au repos qui suit l'étirement (volume conservé : il s'affine),
     perles quand il devient fin, rupture ; les morceaux pendent puis tombent. Deux sortes : entre ses lèvres et le jouet, ou pendante de sa lèvre (bave). */
  const NF = 16;
  function boutsFilet() { const b = bones; if (!b || !b.head) return null; b.head.getWorldPosition(_A); b.head.getWorldQuaternion(_q); _F.set(0, 0, 1).applyQuaternion(_q); _U.set(0, 1, 0).applyQuaternion(_q);
    const lip = _A.clone().addScaledVector(_U, -0.037).addScaledVector(_F, 0.103), tip = PROPS_ST.mesh ? PROPS_ST.mesh.position.clone().addScaledVector(V().set(0, 1, 0).applyQuaternion(PROPS_ST.mesh.quaternion), (BO.en && GLIB['bouche:' + BO.en.k + ':' + BO.en.mode] ? GLIB['bouche:' + BO.en.k + ':' + BO.en.mode].eat.L : 0.1)) : null; return { lip, tip }; }
  function nouveauFilet(A, B, pendant) { if (BO.filets.length > 6) return null; const P = [], Q = []; for (let k = 0; k < NF; k++) { const t = k / (NF - 1), p = pendant ? A.clone().add(V(0, -0.004 * k, 0)) : A.clone().lerp(B, t); P.push(p); Q.push(p.clone()); }
    const L0 = pendant ? 0.004 * (NF - 1) : A.distanceTo(B) + 0.004, g = new T.Mesh(new T.BufferGeometry(), matSal); scene.add(g);
    const perles = []; for (let k = 0; k < 5; k++) { const m = new T.Mesh(new T.SphereGeometry(1, 8, 6), matSal); m.visible = false; scene.add(m); perles.push(m); }
    const F = { g, P, Q, L0, vol: L0 * 0.0009 * 0.0009, pendant: !!pendant, attA: true, attB: !pendant, t0: now(), perles }; BO.filets.push(F); return F; }
  function filet() { const e = boutsFilet(); if (!e || !e.tip) return; nouveauFilet(e.lip, e.tip, false); }
  function filetPendant() { const e = boutsFilet(); if (!e) return; const F = nouveauFilet(e.lip, null, true); if (F) F.vol *= 1.8 + 1.5 * BO.sal; }
  let _tFil = now();
  function filetsTick() { const t = now(), dt = Math.min(0.033, Math.max(0.001, (t - _tFil) / 1000)); _tFil = t; if (!BO.filets.length) return; const e = boutsFilet(); if (!e) return;
    BO.filets = BO.filets.filter((F) => { const P = F.P, Q = F.Q, age = (t - F.t0) / 1000;
      if (age > 9 || (!F.attA && !F.attB && P[0].y < -0.2)) { scene.remove(F.g); F.g.geometry.dispose(); F.perles.forEach((m) => scene.remove(m)); return false; }
      if (F.attA) P[0].copy(e.lip); if (F.attB) { if (!e.tip) F.attB = false; else P[NF - 1].copy(e.tip); }
      for (let k = 0; k < NF; k++) { if ((k === 0 && F.attA) || (k === NF - 1 && F.attB)) continue; const p = P[k], q = Q[k], vx = (p.x - q.x) * 0.985, vy = (p.y - q.y) * 0.985, vz = (p.z - q.z) * 0.985; q.copy(p); p.x += vx; p.y += vy - 9.81 * dt * dt * (F.pendant && k === NF - 1 ? 2.2 : 1); p.z += vz; }   // le bout d'une bave pendante porte une goutte : plus lourd
      let Lc = 0; for (let k = 1; k < NF; k++) Lc += P[k].distanceTo(P[k - 1]);
      F.L0 += Math.max(0, Lc - F.L0) * Math.min(1, dt * 2.5);                       // viscoélastique : la longueur au repos suit l'étirement (il coule et s'allonge)
      const seg = F.L0 / (NF - 1);
      for (let it = 0; it < 6; it++) for (let k = 1; k < NF; k++) { const a = P[k - 1], b2 = P[k], d = b2.clone().sub(a), l = d.length() || 1e-6, c = (l - seg) / l, fa = (k - 1 === 0 && F.attA) ? 0 : 1, fb = (k === NF - 1 && F.attB) ? 0 : 1, s2 = fa + fb; if (!s2) continue;
        a.addScaledVector(d, c * fa / s2); b2.addScaledVector(d, -c * fb / s2); }
      const r = Math.sqrt(F.vol / Math.max(F.L0, 1e-4));                           // volume conservé : plus long = plus fin
      if (F.attA && ((F.attB && r < 0.00022) || (F.pendant && F.L0 > 0.06 + 0.12 * BO.sal))) F.attA = false;   // rupture : il quitte ses lèvres et tombe (ou pend du jouet)
      const curve = new T.CatmullRomCurve3(P.map((p) => p.clone())); F.g.geometry.dispose(); F.g.geometry = new T.TubeGeometry(curve, 30, Math.max(0.00018, r), 5, false);
      const fin = r < 0.0005; F.perles.forEach((m, n) => { const der = F.pendant && n === F.perles.length - 1, u = (n + 1) / (F.perles.length + 1); m.visible = fin || der; m.position.copy(curve.getPoint(der ? 1 : u)); m.scale.setScalar(der ? Math.max(0.0015, 2.2 * r) : 2.6 * Math.max(0.00018, r)); });
      return true; }); }
  // gouttes : partent du menton, glissent sur la peau (point de peau le plus proche, pente vers le bas), s'étirent, sèchent
  function goutte() { if (BO.gouttes.length > 12 || !bones.head) return; const p = V(); bones.head.getWorldPosition(p); bones.head.getWorldQuaternion(_q); _F.set(0, 0, 1).applyQuaternion(_q); _U.set(0, 1, 0).applyQuaternion(_q);
    p.addScaledVector(_U, -0.075).addScaledVector(_F, 0.085); const m = new T.Mesh(new T.SphereGeometry(1, 10, 8), matSal); m.scale.setScalar(0.0022); scene.add(m); BO.gouttes.push({ m, p, v: 0, t0: now(), trace: [] }); }
  function larme() { for (const s of [-1, 1]) { if (!bones.head) return; const p = V(); bones.head.getWorldPosition(p); bones.head.getWorldQuaternion(_q); const X = V().set(1, 0, 0).applyQuaternion(_q); _F.set(0, 0, 1).applyQuaternion(_q); _U.set(0, 1, 0).applyQuaternion(_q);
      p.addScaledVector(_U, 0.035).addScaledVector(_F, 0.085).addScaledVector(X, 0.018 * s); const m = new T.Mesh(new T.SphereGeometry(1, 10, 8), matSal); m.scale.setScalar(0.0016); scene.add(m); BO.gouttes.push({ m, p, v: 0, t0: now(), trace: [], larme: true }); } }
  const _o2 = {}; function gouttesTick(dt) { if (!BO.gouttes.length) return; if (SURF && SURF.ok) { SURF.dirty = true; try { surfUpdate(); } catch (_) {} }
    BO.gouttes = BO.gouttes.filter((G) => { const age = (now() - G.t0) / 1000; if (age > (G.larme ? 14 : 9)) { scene.remove(G.m); if (G.ruban) scene.remove(G.ruban); return false; }
      G.v = Math.min(0.025, G.v + dt * 0.02); G.p.y -= G.v * dt * 3; if (surfClosest(G.p, 3, _o2, 0.05) !== null) { G.p.copy(_o2.point).addScaledVector(_o2.normal, 0.0012); G.n = _o2.normal.clone(); }
      G.m.position.copy(G.p); if (G.n) G.m.lookAt(G.p.clone().add(G.n)); G.m.scale.set(0.0018, 0.0018 + Math.min(0.004, G.v * 0.2), 0.0012);
      if (G.larme && BO.mascara && (!G.trace.length || G.trace[G.trace.length - 1].distanceTo(G.p) > 0.002) && G.trace.length < 40) { G.trace.push(G.p.clone()); if (G.trace.length > 2) { if (G.ruban) { scene.remove(G.ruban); G.ruban.geometry.dispose(); } G.ruban = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(G.trace), G.trace.length * 2, 0.0007, 4, false), matMasc); scene.add(G.ruban); } }
      return true; }); }
  let _tf = now(); (function boucle() { const t = now(), dt = Math.min(0.1, (t - _tf) / 1000); _tf = t; try { filetsTick(); gouttesTick(dt); BO.sal = Math.max(0, BO.sal - dt * (BO.enC ? 0 : 0.02)); BO.larmes = Math.max(0, BO.larmes - dt * 0.01);
      if (BO.en && (typeof gst === 'undefined' || !gst)) { const n = BO.gags; BO.gorge = Math.min(1, BO.gorge + (BO.en.mode === 'gorge' ? 0.02 + 0.01 * Math.min(3, n) : 0.005)); st.set('aiko.gorge', BO.gorge.toFixed(3)); BO.dernier = { ...BO.en, gags: n, t: Date.now() }; BO.gags = 0; BO.en = null; BO.enC = false; } } catch (_) {} requestAnimationFrame(boucle); })();

  /* ── visage d'extase (H006) : quand elle se touche et qu'elle est très haut, elle louche les yeux en l'air et tire la langue — ses yeux
     convergent vraiment (cible du regard à 4 cm devant son visage et au-dessus : les deux yeux se croisent) ── */
  const EX = BO.extase = { jusqu: 0, cible: new T.Object3D(), ancien: null, tSelf: 0 };
  if (typeof sensToucher === 'function') { const _s6 = sensToucher; sensToucher = function (source) { if (source === 'elle') EX.tSelf = now(); return _s6.apply(this, arguments); }; }
  EX.lancer = (ms) => { EX.jusqu = now() + (ms || 4000); };
  setInterval(() => { try { const P = typeof PLAISIR !== 'undefined' ? PLAISIR : null; if (!P || typeof vrm === 'undefined' || !vrm) return; const t = now();
      if (t > EX.jusqu && now() - EX.tSelf < 1500 && (P.exc > 0.82 || P.phase === 'sommet') && Math.random() < (P.phase === 'sommet' ? 0.5 : 0.08)) EX.lancer(3000 + 5000 * Math.random());
      const on = t < EX.jusqu; if (on) { const h = bones.head; if (h) { const p = V(), q = new T.Quaternion(); h.getWorldPosition(p); h.getWorldQuaternion(q); EX.cible.position.copy(p).addScaledVector(V().set(0, 0, 1).applyQuaternion(q), 0.045).addScaledVector(V().set(0, 1, 0).applyQuaternion(q), 0.09); if (!EX.cible.parent) scene.add(EX.cible); }
        setExpr('extase', Math.min(1, (EX.w = Math.min(1, (EX.w || 0) + 0.25)))); }
      else if (EX.w > 0) { EX.w = Math.max(0, EX.w - 0.2); setExpr('extase', EX.w); } } catch (_) {} }, 50);

  /* ── phrases ── */
  if (typeof directGesture === 'function') { const _dg5 = directGesture; directGesture = function (t) { const s = sans(t);
    try {
      if (/(louche|yeux en l'air|ahegao|fais l'extase|visage d'extase)/.test(s)) { EX.lancer(6000); return null; }
      // (8 déc., audit) « lèche tes doigts » faisait lécher le dernier jouet : ses doigts vont à ses lèvres
      // (9 déc.) vrais coups de langue (14o-lecher.js) : ses doigts, ses lèvres — avant le jouet
      if (/(lech|suce|mordille)\w* (tes |ton |un |deux |les |ses )?(doigts?|index|pouce)/.test(s) && window.__lecheDoigt && typeof GLIB !== 'undefined' && GLIB.lechedoigt) return 'lechedoigt';
      if (/(lech\w*|passe ta langue sur|langue sur) (tes |les |ta |ses )?levres?|leche[- ]toi les levres|pourlech/.test(s) && window.__lecheLevres && typeof GLIB !== 'undefined' && GLIB.lechelevres) return 'lechelevres';
      if (/(lech|suce|mordille)\w* (tes |ton |un |deux |les |ses )?(doigts?|index|pouce)/.test(s)) return _dg5.call(this, 'caresse tes levres');
      // (8 déc., audit) « crache » / « bave » ne faisaient rien : salive qui tombe de ses lèvres (mêmes gouttes que la bave de la gorge profonde)
      if (/\b(crache|craches|cracher|crachat|bave|baves|baver|salive)\b/.test(s) && !/(arrete|stop)/.test(s)) { const n = /crach/.test(s) ? 5 : 8; for (let i = 0; i < n; i++) setTimeout(() => { try { goutte(); } catch (_) {} }, i * (/crach/.test(s) ? 90 : 600)); BO.sal = Math.max(BO.sal, /bav/.test(s) ? 0.9 : 0.5); if (/bav|salive/.test(s)) { filetPendant(); setTimeout(() => { try { filetPendant(); } catch (_) {} }, 1200); } try { setExpr && setExpr(/crach/.test(s) ? 'surprised' : 'relaxed'); } catch (_) {} return null; }
      if (/(suce|lech|deep ?throat|gorge profonde|jusqu'au fond de ta gorge|avale[- ]le|prends[- ]le dans ta bouche|dans ta bouche)/.test(s) && typeof ACC !== 'undefined') {
        let k = null; try { const r = ACC.trouver(t); k = r && (r.k || r.key || r); } catch (_) {} if (typeof k !== 'string' || !ACC.def[k]) k = ACC.courant && ACC.def[ACC.courant] ? ACC.courant : 'gode';
        const key = BO.geste(k, { profond: /deep|gorge|fond|avale/.test(s), lecher: /lech/.test(s) && !/suce/.test(s) }); if (key) { ACC.courant = k; return key; } }
      if (/(enleve|essuie|retire)\w* (le |ton )?mascara|sans mascara/.test(s)) { BO.mascara = false; st.set('aiko.mascara', '0'); return null; } if (/(mets|remets)\w* (du |ton )?mascara/.test(s)) { BO.mascara = true; st.set('aiko.mascara', '1'); return null; }
    } catch (e) { if (window.__tlErr) console.warn('14l', e); }
    return _dg5.apply(this, arguments); }; }
  if (typeof brainContext === 'function') { const _bc5 = brainContext; brainContext = function () { const r = _bc5.apply(this, arguments), x = [];
    try { if (BO.en) x.push('Tu as ton jouet (' + (ACC.def[BO.en.k] || {}).nom + ') dans la bouche : ' + (BO.en.mode === 'gorge' ? 'tu le prends au fond de ta gorge' : BO.en.mode === 'lecher' ? 'tu le lèches' : 'tu le suces') + '.');
      if (BO.sal > 0.4) x.push('Tu baves, ta salive coule sur ton menton.'); if (BO.larmes > 0.3) x.push('Tes yeux pleurent' + (BO.mascara ? ', ton mascara coule' : '') + '.');
      if (BO.dernier && Date.now() - BO.dernier.t < 600000) x.push('Tu viens de ' + (BO.dernier.mode === 'gorge' ? 'le prendre au fond de ta gorge' : 'le sucer') + (BO.dernier.gags ? ' (' + BO.dernier.gags + ' haut-le-cœur)' : '') + ' ; ta gorge s\'habitue : aisance ' + Math.round(BO.gorge * 100) + ' %.');
      if (now() < EX.jusqu) x.push('Tu as les yeux révulsés, la langue tirée : tu perds pied.'); } catch (_) {}
    return x.length ? (r ? r + '\n' : '') + x.join(' ') : r; }; }
})();

/* (8 déc.) audit : la cravache restait pointée en l'air, à 38 cm de la peau au moment des « coups ». La prise de l'objet (propGrasp) était repassée
   APRÈS le visé dans la même image (correction des mains, 15) et remettait l'objet dans l'axe de la main. Méthode des moteurs (Roblox IKControl,
   Unity : décalage de l'effecteur) : c'est l'outil qui vise ; on réapplique son orientation après chaque prise. */
if (typeof propGrasp === 'function') { const _pg = propGrasp; propGrasp = function (b, dt) { const r = _pg.apply(this, arguments);
  try { const S = PROPS_ST; if (S.held && S.mesh && EAT.qProp && EAT.w > 0.01) { S.mesh.quaternion.slerp(EAT.qProp, Math.min(1, EAT.qW || EAT.w)); S.mesh.updateMatrixWorld(true); } } catch (_) {} return r; }; }

