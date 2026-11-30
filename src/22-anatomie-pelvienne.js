/* ---------- Anatomie pelvienne interne (module séparé, caché par défaut) ----------
   Rectum, sphincters (structures musculaires seulement), plancher pelvien, fosses ischio-anales, corps périnéal interne.
   Hors module : marge anale, canal anal (revêtement), peau périanale, vulve, vagin — rien de cela n'est construit ici.
   Le corps d'Aiko n'est jamais modifié : ce module est un enfant de l'os du bassin de son squelette, affiché sur demande
   (« anatomie pelvienne » dans le chat ; « anatomie coupe » pour une coupe sagittale ; « anatomie off » pour le cacher).

   Repères (mm, repère du modèle : x latéral, y vers le haut, z vers l'avant) — origine de chaque valeur :
   [M] mesure sur le corps d'Aiko · [R] référence anatomique · [A] paramètre artistique (corps stylisé : bassin 456 mm
   de large, environ 1,2 à 1,4 fois la moyenne ; les relations anatomiques sont gardées, les distances mises à son échelle).
   - Marge anale (repère seulement, non construite) : (0, 163, -92) [M] fin du périnée plat, début du sillon.
   - Canal : axe vers le haut et l'avant, 25° de la verticale ; longueur 32 mm [R] environ 3 cm.
   - Jonction anorectale J = marge + 32 mm le long de l'axe [R].
   - Pointe du coccyx : 25 mm en arrière de J et un peu au-dessus [R] « 2-3 cm en avant de la pointe du coccyx ».
   - Angle anorectal au repos : environ 95° [R] maintenu par le puborectal.
   - Rectum : 130 mm [R] 12-15 cm, suit la concavité du sacrum, ampoule dilatée en bas [R].
   - Sphincter interne : diamètre intérieur 8,5 mm, extérieur 20 mm (femme plus âgée) [R] ; il épaissit avec l'âge [R].
   - Sphincter externe : épaisseur 4 mm [R] ; trois parties ; à l'avant, absent ou mince dans sa partie haute [R].
   - Symphyse pubienne (centre) : (0, 255, 55) [M/A] 37 mm derrière le sommet du pubis.
   - Tubérosités ischiatiques : x ±70 [R×A] 11 cm × 1,3 ; épines ischiatiques : x ±62, plus hautes et plus en arrière [R×A]. */
const ANAT = { groupe: null, actif: false, coupe: false, corpsMat: null };
const ANAT_MM = 1650 / 1.9788;                       // mm par unité du modèle
function anatV(x, y, z) { return new THREE.Vector3(x / ANAT_MM, y / ANAT_MM, z / ANAT_MM); }
function anatCourbe(pts) { return new THREE.CatmullRomCurve3(pts.map((p) => anatV(p[0], p[1], p[2])), false, 'centripetal'); }
// Tube à rayon variable le long d'une courbe (r(t) en mm), ouvert aux deux bouts (la lumière se voit en coupe).
function anatTube(courbe, rayon, nL, nR, ellipse) {
  const g = new THREE.TubeGeometry(courbe, nL, 1, nR, false), P = g.attributes.position, fr = courbe.computeFrenetFrames(nL, false);
  for (let i = 0; i <= nL; i++) {
    const t = i / nL, c = courbe.getPointAt(t), r = rayon(t) / ANAT_MM, N = fr.normals[i], B = fr.binormals[i];
    for (let j = 0; j <= nR; j++) {
      const a = (j / nR) * Math.PI * 2, k = i * (nR + 1) + j, e = ellipse ? ellipse(t) : 1;
      const v = c.clone().addScaledVector(N, Math.cos(a) * r * e).addScaledVector(B, Math.sin(a) * r);
      P.setXYZ(k, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals(); return g;
}
// Anneau musculaire (cylindre creux épais) autour d'un axe, avec une ouverture angulaire possible (a0..a1 en radians, autour de l'axe).
function anatAnneau(bas, haut, rIn, rOut, a0, a1, n) {
  const ax = haut.clone().sub(bas), L = ax.length(); ax.normalize();
  const u = new THREE.Vector3(0, 0, 1).sub(ax.clone().multiplyScalar(ax.z)).normalize();   // vers l'avant, perpendiculaire à l'axe
  const w = ax.clone().cross(u);
  const pos = [], idx = [], seg = n || 48, ring = (rr, h) => { const s = []; for (let j = 0; j <= seg; j++) { const a = a0 + (a1 - a0) * j / seg; const p = bas.clone().addScaledVector(ax, h).addScaledVector(u, Math.cos(a) * rr).addScaledVector(w, Math.sin(a) * rr); pos.push(p.x, p.y, p.z); s.push(pos.length / 3 - 1); } return s; };
  const b0 = ring(rIn / ANAT_MM, 0), b1 = ring(rOut / ANAT_MM, 0), h0 = ring(rIn / ANAT_MM, L), h1 = ring(rOut / ANAT_MM, L);
  const quad = (A, B, C, D) => idx.push(A, B, C, A, C, D);
  for (let j = 0; j < seg; j++) {
    quad(b1[j], b1[j + 1], h1[j + 1], h1[j]); quad(b0[j + 1], b0[j], h0[j], h0[j + 1]);    // faces extérieure et intérieure
    quad(b0[j], b0[j + 1], b1[j + 1], b1[j]); quad(h0[j + 1], h0[j], h1[j], h1[j + 1]);    // bords bas et haut
  }
  if (a1 - a0 < Math.PI * 2 - 1e-3) { quad(b0[0], b1[0], h1[0], h0[0]); quad(b1[seg], b0[seg], h0[seg], h1[seg]); }   // bords de l'ouverture
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// Nappe musculaire épaisse entre deux bords (listes de points en mm), épaisseur e mm le long de la normale.
function anatNappe(bordA, bordB, e, nU) {
  const cA = anatCourbe(bordA), cB = anatCourbe(bordB), nV = 6, pos = [], idx = [], grid = [];
  for (let s = 0; s < 2; s++) { const g = []; for (let i = 0; i <= nU; i++) { const a = cA.getPointAt(i / nU), b = cB.getPointAt(i / nU), row = []; for (let j = 0; j <= nV; j++) { const p = a.clone().lerp(b, j / nV); pos.push(p.x, p.y, p.z); row.push(pos.length / 3 - 1); } g.push(row); } grid.push(g); }
  const P = new THREE.Float32BufferAttribute(pos, 3), tmp = new THREE.BufferGeometry(); tmp.setAttribute('position', P);
  for (let i = 0; i < nU; i++) for (let j = 0; j < nV; j++) { const g = grid[0], a = g[i][j], b = g[i + 1][j], c = g[i + 1][j + 1], d = g[i][j + 1]; idx.push(a, b, c, a, c, d); }
  tmp.setIndex(idx.slice()); tmp.computeVertexNormals();                                        // normales de la face 1, pour décaler la face 2
  const N = tmp.attributes.normal;
  for (let i = 0; i <= nU; i++) for (let j = 0; j <= nV; j++) { const k0 = grid[0][i][j], k1 = grid[1][i][j]; P.setXYZ(k1, P.getX(k0) - N.getX(k0) * e / ANAT_MM, P.getY(k0) - N.getY(k0) * e / ANAT_MM, P.getZ(k0) - N.getZ(k0) * e / ANAT_MM); }
  for (let i = 0; i < nU; i++) for (let j = 0; j < nV; j++) { const g = grid[1], a = g[i][j], b = g[i + 1][j], c = g[i + 1][j + 1], d = g[i][j + 1]; idx.push(a, c, b, a, d, c); }
  const bord = (k0, k1, k2, k3) => idx.push(k0, k1, k2, k0, k2, k3);
  for (let i = 0; i < nU; i++) { bord(grid[0][i][0], grid[1][i][0], grid[1][i + 1][0], grid[0][i + 1][0]); bord(grid[0][i + 1][nV], grid[1][i + 1][nV], grid[1][i][nV], grid[0][i][nV]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', P); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function anatConstruire() {
  const G = new THREE.Group(); G.name = 'AIKO_ANATOMIE_PELVIENNE';
  const mat = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.6, metalness: 0, side: THREE.DoubleSide }, o || {}));
  const M = {
    muqueuse: mat(0xc9787a, { roughness: 0.35 }), sousMuq: mat(0xe3b3a6), lisseCirc: mat(0xd98f86), lisseLong: mat(0xcf7f79),
    stries: mat(0xa8362f, { roughness: 0.55 }), graisse: mat(0xe8c766, { transparent: true, opacity: 0.45, depthWrite: false, roughness: 0.8 }),
    fascia: mat(0xf2ece4, { transparent: true, opacity: 0.35, depthWrite: false }), tendon: mat(0xe9e2d0), repere: mat(0x3a7bd5, { roughness: 0.4 })
  };
  const add = (nom, geo, m) => { const o = new THREE.Mesh(geo, m); o.name = nom; o.renderOrder = m.transparent ? 2 : 1; G.add(o); return o; };
  // Repères
  const marge = anatV(0, 163, -92), dirCanal = new THREE.Vector3(0, Math.cos(25 * Math.PI / 180), Math.sin(25 * Math.PI / 180));
  const J = marge.clone().addScaledVector(dirCanal, 32 / ANAT_MM);                                  // jonction anorectale
  const jmm = J.clone().multiplyScalar(ANAT_MM);
  const coccyx = [0, jmm.y + 6, jmm.z - 25], symph = [0, 255, 55];
  const RP = (nom, p, r) => { const s = add('REPERE_' + nom, new THREE.SphereGeometry((r || 3.5) / ANAT_MM, 16, 12), M.repere); s.position.copy(anatV(p[0], p[1], p[2])); };
  RP('SYMPHYSE', symph, 5); RP('COCCYX', coccyx, 4); RP('TUBEROSITE_G', [70, 175, -60]); RP('TUBEROSITE_D', [-70, 175, -60]); RP('EPINE_G', [62, 235, -85]); RP('EPINE_D', [-62, 235, -85]);
  // A — Rectum : de la jonction vers le haut et l'arrière (angle anorectal ~95°), le long du sacrum, puis vers l'avant à S3.
  const rect = anatCourbe([[0, jmm.y, jmm.z], [0, jmm.y + 16, jmm.z - 24], [0, 242, -118], [0, 276, -124], [0, 306, -110], [0, 330, -92]]);
  const rAmp = (t) => 15 + 11 * Math.exp(-Math.pow((t - 0.32) / 0.2, 2)) - 2 * t;                // ampoule dilatée dans le tiers bas [R]
  const aplati = (t) => 0.78;                                                                    // au repos, parois rapprochées : section ovale [R]
  add('RECTUM_MUQUEUSE', anatTube(rect, (t) => rAmp(t) - 3.2, 90, 40, aplati), M.muqueuse);
  add('RECTUM_SOUS_MUQUEUSE', anatTube(rect, (t) => rAmp(t) - 2.2, 90, 40, aplati), M.sousMuq);
  add('RECTUM_MUSCULEUSE_CIRCULAIRE', anatTube(rect, (t) => rAmp(t) - 1.0, 90, 40, aplati), M.lisseCirc);
  add('RECTUM_MUSCULEUSE_LONGITUDINALE', anatTube(rect, (t) => rAmp(t), 90, 40, aplati), M.lisseLong);
  // Mésorectum : manchon graisseux en arrière et sur les côtés du rectum, enveloppé du fascia [R]
  add('MESORECTUM', anatTube(rect, (t) => rAmp(t) + 9 * Math.min(1, t * 4) * (1 - Math.max(0, (t - 0.85) * 6)), 60, 32, aplati), M.graisse);
  add('FASCIA_MESORECTAL', anatTube(rect, (t) => rAmp(t) + 10 * Math.min(1, t * 4) * (1 - Math.max(0, (t - 0.85) * 6)), 60, 32, aplati), M.fascia);
  // B — Complexe sphinctérien (muscles seuls ; aucun revêtement du canal) : autour de l'axe du canal, de J vers la marge.
  const bas = marge.clone(), haut = J.clone();
  const lerpH = (f) => bas.clone().lerp(haut, f);
  add('SPHINCTER_INTERNE', anatAnneau(lerpH(0.30), lerpH(1.0), 4.3, 10.2, 0, Math.PI * 2), M.lisseCirc);   // épaississement de la circulaire, 2/3 hauts [R]
  add('PLAN_INTERSPHINCTERIEN_LONGITUDINAL', anatAnneau(lerpH(0.15), lerpH(1.0), 10.2, 11.4, 0, Math.PI * 2), M.lisseLong);   // fibres longitudinales [R]
  add('SPHINCTER_EXTERNE_PROFOND', anatAnneau(lerpH(0.70), lerpH(1.0), 11.4, 15.4, Math.PI * 0.30, Math.PI * 1.70), M.stries);   // ouvert à l'avant en haut (femme) [R]
  add('SPHINCTER_EXTERNE_SUPERFICIEL', anatAnneau(lerpH(0.32), lerpH(0.70), 11.4, 15.6, 0, Math.PI * 2), M.stries);
  add('SPHINCTER_EXTERNE_SOUS_CUTANE', anatAnneau(lerpH(0.0), lerpH(0.32), 6.5, 11.0, 0, Math.PI * 2), M.stries);   // sous le sphincter interne [R]
  // C — Plancher pelvien
  const jy = jmm.y, jz = jmm.z;
  const sangle = anatCourbe([[16, 242, 40], [20, 228, 10], [20, 214, -25], [16, jy + 2, jz - 8], [0, jy - 2, jz - 16], [-16, jy + 2, jz - 8], [-20, 214, -25], [-20, 228, 10], [-16, 242, 40]]);
  add('PUBORECTAL', anatTube(sangle, () => 6, 120, 16), M.stries);                                // sangle en U derrière la jonction [R]
  for (const s of [1, -1]) {
    const S = s > 0 ? 'G' : 'D';
    // Pubococcygien : du pubis (arc tendineux, partie antérieure) vers le coccyx et le raphé, en dedans de l'arc [R]
    add('PUBOCOCCYGIEN_' + S, anatNappe([[s * 26, 250, 44], [s * 40, 246, 10], [s * 50, 240, -30]], [[s * 22, 236, 36], [s * 24, 220, 0], [s * 10, jy + 10, jz - 34]], 3.5, 24), M.stries);
    // Iléococcygien : de l'arc tendineux (partie postérieure) vers le raphé ano-coccygien et le coccyx [R]
    add('ILEOCOCCYGIEN_' + S, anatNappe([[s * 50, 240, -30], [s * 58, 238, -62], [s * 60, 236, -84]], [[s * 10, jy + 10, jz - 34], [s * 5, jy + 9, jz - 30], [s * 2, coccyx[1] + 2, coccyx[2] - 2]], 3.5, 24), M.stries);
    // Muscle coccygien : de l'épine ischiatique au bord du coccyx et du bas du sacrum [R]
    add('COCCYGIEN_' + S, anatNappe([[s * 62, 235, -85], [s * 60, 238, -88], [s * 58, 240, -92]], [[s * 8, coccyx[1] + 2, coccyx[2] - 4], [s * 10, coccyx[1] + 22, coccyx[2] - 10], [s * 12, coccyx[1] + 42, coccyx[2] - 16]], 3, 16), M.stries);
    // Arc tendineux du fascia pelvien : du pubis à l'épine ischiatique [R]
    add('ARC_TENDINEUX_' + S, anatTube(anatCourbe([[s * 26, 250, 44], [s * 42, 247, 8], [s * 54, 240, -40], [s * 62, 235, -85]]), () => 1.6, 40, 8), M.tendon);
    // D — Fosse ischio-anale : coin graisseux entre le sphincter externe (dedans), la tubérosité (dehors) et le releveur (dessus) [R]
    const fo = new THREE.SphereGeometry(1, 28, 20), F = fo.attributes.position;
    for (let k = 0; k < F.count; k++) { let x = F.getX(k), y = F.getY(k), z = F.getZ(k); const yy = y > 0 ? y * (1 - 0.55 * Math.abs(x)) : y; F.setXYZ(k, (s * 42 + x * 22) / ANAT_MM, (190 + yy * 26) / ANAT_MM, (-74 + z * 34) / ANAT_MM); }
    fo.computeVertexNormals(); add('FOSSE_ISCHIO_ANALE_' + S, fo, M.graisse);
  }
  // Raphé ano-coccygien : du sphincter externe à la pointe du coccyx [R]
  add('RAPHE_ANO_COCCYGIEN', anatTube(anatCourbe([[0, jy - 6, jz - 14], [0, (jy + coccyx[1]) / 2, (jz + coccyx[2]) / 2 - 4], [0, coccyx[1], coccyx[2]]]), () => 2.2, 20, 8), M.tendon);
  // E — Corps périnéal interne : noyau fibromusculaire en avant du sphincter externe, sur la ligne médiane [R] ; volume [A]
  const cp = new THREE.SphereGeometry(1, 24, 18), C = cp.attributes.position;
  for (let k = 0; k < C.count; k++) { const x = C.getX(k), y = C.getY(k), z = C.getZ(k), pyr = 1 - 0.35 * (y + 1) / 2; C.setXYZ(k, (x * 9 * pyr) / ANAT_MM, (180 + y * 10) / ANAT_MM, (-58 + z * 8 * pyr) / ANAT_MM); }
  cp.computeVertexNormals(); add('CORPS_PERINEAL', cp, M.tendon);
  G.userData.reperes = { marge: marge.clone(), J: J.clone(), coccyx, symph };
  return G;
}
// Intégration dans Aiko : le groupe est un enfant de l'os du bassin (hips) de SON squelette, créé au chargement du corps.
// Matrice locale fixe L = inverse de liaison de hips × matrice de liaison du corps (mode « attached » : la peau suit
// hips.matrixWorld × boneInverse × bindMatrix) ; le groupe suit donc le bassin exactement comme la peau qui y est attachée.
// Caché par défaut : afficher / cacher ne change que .visible, rien n'est déchargé.
function anatInit() {
  try {
    if (ANAT.groupe || !vrm) return;
    let m = null; vrm.scene.traverse((o) => { if (o.isSkinnedMesh && o.name === 'Body_corps') m = o; });
    const hb = vrm.humanoid.getRawBoneNode('hips'); if (!m || !hb) return;
    const i = m.skeleton.bones.indexOf(hb); if (i < 0) return;
    const G = anatConstruire();
    G.matrixAutoUpdate = false; G.matrix.copy(m.skeleton.boneInverses[i]).multiply(m.bindMatrix);
    G.visible = false; hb.add(G); G.updateMatrixWorld(true);
    ANAT.groupe = G; ANAT.os = hb.name; ANAT.corps = m;
    // plan de coupe sagittale : recalé sur la ligne médiane du bassin à chaque image où le groupe est dessiné
    const premier = G.children.find((o) => o.isMesh);
    if (premier) premier.onBeforeRender = () => { if (ANAT.coupe && ANAT.plan) { const n = new THREE.Vector3(-1, 0, 0).transformDirection(G.matrixWorld), q = new THREE.Vector3().setFromMatrixPosition(G.matrixWorld); ANAT.plan.setFromNormalAndCoplanarPoint(n, q); } };
  } catch (e) { console.warn('[Aiko] anatomie pelvienne', e); }
}
function anatCorpsTransparent(on) {
  vrm.scene.traverse((o) => {
    if (!o.isMesh || !o.material || Array.isArray(o.material) || (ANAT.groupe && o.parent === ANAT.groupe)) return;
    const mt = o.material;
    if (on) { if (!mt.userData.anatSauve) mt.userData.anatSauve = { t: mt.transparent, o: mt.opacity, d: mt.depthWrite }; mt.transparent = true; mt.opacity = 0.16; mt.depthWrite = false; }
    else if (mt.userData.anatSauve) { const s = mt.userData.anatSauve; mt.transparent = s.t; mt.opacity = s.o; mt.depthWrite = s.d; delete mt.userData.anatSauve; }
    mt.needsUpdate = true;
  });
}
function anatomie(mode) {
  if (!vrm) return 'Le corps n est pas encore chargé.';
  anatInit(); if (!ANAT.groupe) return 'Anatomie pelvienne : le squelette ou le corps est introuvable.';
  if (!ANAT.plan) ANAT.plan = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0);
  if (mode === 'off') { ANAT.actif = false; ANAT.coupe = false; ANAT.groupe.visible = false; anatCorpsTransparent(false); renderer.localClippingEnabled = false; return 'Anatomie pelvienne cachée.'; }
  ANAT.actif = true; ANAT.groupe.visible = true; anatCorpsTransparent(true);
  ANAT.coupe = mode === 'coupe'; renderer.localClippingEnabled = ANAT.coupe;
  ANAT.groupe.traverse((o) => { if (o.isMesh) { o.material.clippingPlanes = ANAT.coupe ? [ANAT.plan] : null; o.material.needsUpdate = true; } });
  return ANAT.coupe ? 'Anatomie pelvienne en coupe sagittale (on voit l intérieur depuis le côté gauche).' : 'Anatomie pelvienne affichée (corps transparent).';
}
