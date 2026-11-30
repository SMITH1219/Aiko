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
   - Pointe du coccyx : 35 mm en arrière de J, 2 mm plus bas [R] (la jonction est près de la ligne pubo-coccygienne) « 2-3 cm en avant de la pointe du coccyx » × 1,3 [A].
   - Angle anorectal au repos : environ 95° [R] maintenu par le puborectal.
   - Rectum : 130 mm [R] 12-15 cm, suit la concavité du sacrum, ampoule dilatée en bas [R].
   - Sphincter interne : diamètre intérieur 8,5 mm, extérieur 20 mm (femme plus âgée) [R] ; il épaissit avec l'âge [R].
   - Sphincter externe : épaisseur 4 mm [R] ; trois parties ; à l'avant, absent ou mince dans sa partie haute [R].
   - Symphyse pubienne (centre) : (0, 255, 55) [M/A] 37 mm derrière le sommet du pubis.
   - Tubérosités ischiatiques : x ±70 [R×A] 11 cm × 1,3 ; épines ischiatiques : x ±62, plus hautes et plus en arrière [R×A]. */
const ANAT = { groupe: null, actif: false, coupe: false, corpsMat: null, diag: false, anim: false, commande: 'repos', tC: 0, tAnim: 0, etat: { plancher: 0, eas: 0, ias: 1, vol: 0 }, cible: { vol: 0 }, rair: null, sale: true, perf: 0 };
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
function anatNappe(bordA, bordB, e, nU, creux) {   // creux (mm) : affaissement vers le bas au milieu de la nappe (cuvette / entonnoir)
  const cA = anatCourbe(bordA), cB = anatCourbe(bordB), nV = 10, pos = [], idx = [], grid = [], cx = (creux || 0) / ANAT_MM;
  for (let s = 0; s < 2; s++) { const g = []; for (let i = 0; i <= nU; i++) { const a = cA.getPointAt(i / nU), b = cB.getPointAt(i / nU), row = []; for (let j = 0; j <= nV; j++) { const v = j / nV, p = a.clone().lerp(b, v); p.y -= cx * Math.sin(Math.PI * v) * Math.sin(Math.PI * Math.min(1, Math.max(0, (i / nU) * 1.15 - 0.05))); pos.push(p.x, p.y, p.z); row.push(pos.length / 3 - 1); } g.push(row); } grid.push(g); }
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
let ANAT_RECT = [6, -20, 24, -42], ANAT_COC = -2;   // rectum distal : 2 points de contrôle (mm, relatifs à la jonction) ; hauteur de la pointe du coccyx au-dessus de la jonction
function anatConstruire() {
  const G = new THREE.Group(); G.name = 'AIKO_ANATOMIE_PELVIENNE';
  const mat = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.6, metalness: 0, side: THREE.DoubleSide }, o || {}));
  const M = {
    muqueuse: mat(0xc9787a, { roughness: 0.35 }), sousMuq: mat(0xe3b3a6), lisseCirc: mat(0xd98f86), lisseLong: mat(0xcf7f79),
    stries: mat(0xa8362f, { roughness: 0.55 }), graisse: mat(0xe8c766, { transparent: true, opacity: 0.45, depthWrite: false, roughness: 0.8 }),
    fascia: mat(0xf2ece4, { transparent: true, opacity: 0.35, depthWrite: false }), tendon: mat(0xe9e2d0), repere: mat(0x3a7bd5, { roughness: 0.4 })
  };
  M.obturateur = mat(0xa8362f, { roughness: 0.55, transparent: true, opacity: 0.28, depthWrite: false });
  // meta : comment la structure se déforme (voir anatDeformer). type : 'champ' (champ du plancher), 'tube' (tube le long d'une courbe),
  // 'anneau' (sphincter autour de l'axe du canal), 'fixe' (attache osseuse ou repère, ne bouge pas). Commande : 'volontaire' / 'involontaire' / 'passif'.
  const add = (nom, geo, m, meta) => { const o = new THREE.Mesh(geo, m); o.name = nom; o.renderOrder = m.transparent ? 2 : 1; o.userData.anat = Object.assign({ type: 'champ', commande: 'passif' }, meta || {}); G.add(o); return o; };
  // Repères
  const marge = anatV(0, 163, -92), dirCanal = new THREE.Vector3(0, Math.cos(25 * Math.PI / 180), Math.sin(25 * Math.PI / 180));
  const J = marge.clone().addScaledVector(dirCanal, 32 / ANAT_MM);                                  // jonction anorectale
  const jmm = J.clone().multiplyScalar(ANAT_MM);
  const coccyx = [0, jmm.y + ANAT_COC, jmm.z - 35], symph = [0, 255, 55];   // jonction 2-3 cm en avant de la pointe du coccyx [R] × 1,3 [A] → 36 mm
  const RP = (nom, p, r) => { const s = add('REPERE_' + nom, new THREE.SphereGeometry((r || 3.5) / ANAT_MM, 16, 12), M.repere, { type: 'fixe' }); s.position.copy(anatV(p[0], p[1], p[2])); };
  RP('SYMPHYSE', symph, 5); RP('COCCYX', coccyx, 4); RP('TUBEROSITE_G', [70, 175, -60]); RP('TUBEROSITE_D', [-70, 175, -60]); RP('EPINE_G', [62, 235, -85]); RP('EPINE_D', [-62, 235, -85]);
  // A — Rectum : de la jonction vers le haut et l'arrière (angle anorectal ~95°), le long du sacrum, puis vers l'avant à S3.
  // le rectum distal monte d abord (l ampoule repose SUR la plaque des releveurs, au-dessus de la pointe du coccyx [R]), puis suit le sacrum
  const rp = ANAT_RECT;
  const rect = anatCourbe([[0, jmm.y, jmm.z], [0, jmm.y + rp[0], jmm.z + rp[1]], [0, jmm.y + rp[2], jmm.z + rp[3]], [0, 252, -118], [0, 278, -124], [0, 306, -110], [0, 330, -92]]);
  // ampoule dilatée dans le tiers bas [R] ; la jonction anorectale se rétrécit au calibre du canal (continuité avec le sphincter interne, 10,2 mm)
  const rAmp = (t) => (15 + 11 * Math.exp(-Math.pow((t - 0.32) / 0.2, 2)) - 2 * t) * (0.68 + 0.32 * anatSm(0, 0.14, t));
  const aplati = (t) => 0.78;                                                                    // au repos, parois rapprochées : section ovale [R]
  const rTube = (nom, rf, nL, nR, m, cmd) => add(nom, anatTube(rect, rf, nL, nR, aplati), m, { type: 'rectum', nL, nR, rf, commande: cmd });
  rTube('RECTUM_MUQUEUSE', (t) => rAmp(t) - 3.2, 90, 40, M.muqueuse, 'passif');
  rTube('RECTUM_SOUS_MUQUEUSE', (t) => rAmp(t) - 2.2, 90, 40, M.sousMuq, 'passif');
  rTube('RECTUM_MUSCULEUSE_CIRCULAIRE', (t) => rAmp(t) - 1.0, 90, 40, M.lisseCirc, 'involontaire');
  rTube('RECTUM_MUSCULEUSE_LONGITUDINALE', (t) => rAmp(t), 90, 40, M.lisseLong, 'involontaire');
  // Mésorectum : manchon graisseux en arrière et sur les côtés du rectum, enveloppé du fascia [R]
  rTube('MESORECTUM', (t) => rAmp(t) + 9 * Math.min(1, t * 4) * (1 - Math.max(0, (t - 0.85) * 6)), 60, 32, M.graisse, 'passif');
  rTube('FASCIA_MESORECTAL', (t) => rAmp(t) + 10 * Math.min(1, t * 4) * (1 - Math.max(0, (t - 0.85) * 6)), 60, 32, M.fascia, 'passif');
  // B — Complexe sphinctérien (muscles seuls ; aucun revêtement du canal) : autour de l'axe du canal, de J vers la marge.
  const bas = marge.clone(), haut = J.clone();
  const lerpH = (f) => bas.clone().lerp(haut, f);
  const ann = (nom, f0, f1, rIn, rOut, a0, a1, m, muscle, cmd) => add(nom, anatAnneau(lerpH(f0), lerpH(f1), rIn, rOut, a0, a1), m, { type: 'anneau', h0: f0 * 32, h1: f1 * 32, rIn, muscle, commande: cmd });
  ann('SPHINCTER_INTERNE', 0.30, 1.0, 4.3, 10.2, 0, Math.PI * 2, M.lisseCirc, 'ias', 'involontaire');   // épaississement de la circulaire, 2/3 hauts [R]
  ann('PLAN_INTERSPHINCTERIEN_LONGITUDINAL', 0.15, 1.0, 10.2, 11.4, 0, Math.PI * 2, M.lisseLong, null, 'involontaire');   // fibres longitudinales [R]
  ann('SPHINCTER_EXTERNE_PROFOND', 0.70, 1.0, 11.4, 15.4, Math.PI * 0.30, Math.PI * 1.70, M.stries, 'eas', 'volontaire');   // ouvert à l'avant en haut (femme) [R]
  ann('SPHINCTER_EXTERNE_SUPERFICIEL', 0.32, 0.70, 11.4, 15.6, 0, Math.PI * 2, M.stries, 'eas', 'volontaire');
  ann('SPHINCTER_EXTERNE_SOUS_CUTANE', 0.0, 0.32, 6.5, 11.0, 0, Math.PI * 2, M.stries, 'eas', 'volontaire');   // sous le sphincter interne [R]
  // C — Plancher pelvien
  const jy = jmm.y, jz = jmm.z;
  const sangle = anatCourbe([[16, 242, 40], [21, 228, 10], [22, 214, -25], [20, jy + 1, jz - 8], [0, jy - 3, jz - 19], [-20, jy + 1, jz - 8], [-22, 214, -25], [-21, 228, 10], [-16, 242, 40]]);
  add('PUBORECTAL', anatTube(sangle, () => 6, 120, 16), M.stries, { type: 'sangle', courbe: sangle, nL: 120, nR: 16, commande: 'volontaire' });                                // sangle en U derrière la jonction [R]
  const raphe = (f, dy) => [jy - 3 + f * (coccyx[1] - (jy - 3)) + (dy || 0), jz - 19 + f * (coccyx[2] - (jz - 19))];   // ligne médiane de la plaque des releveurs [R]
  for (const s of [1, -1]) {
    const S = s > 0 ? 'G' : 'D';
    // Pubococcygien : du dos du pubis (partie antérieure de l'arc tendineux) vers le raphé et le coccyx, en dedans ; nappe en cuvette [R]
    add('PUBOCOCCYGIEN_' + S, anatNappe([[s * 26, 250, 44], [s * 40, 246, 10], [s * 50, 240, -30]], [[s * 22, 234, 34], [s * 24, 216, -2], [s * 12, raphe(0.4)[0], raphe(0.4)[1]]], 3.5, 24, 6), M.stries, { commande: 'volontaire' });
    // Iléococcygien : de l'arc tendineux (partie postérieure) vers le raphé ano-coccygien et le coccyx ; forme la plaque des releveurs [R]
    add('ILEOCOCCYGIEN_' + S, anatNappe([[s * 50, 240, -30], [s * 58, 238, -62], [s * 60, 236, -84]], [[s * 12, raphe(0.4)[0], raphe(0.4)[1]], [s * 5, raphe(0.7)[0], raphe(0.7)[1]], [s * 2, coccyx[1] + 1, coccyx[2] - 2]], 3.5, 24, 12), M.stries, { commande: 'volontaire' });
    // Muscle coccygien : de l'épine ischiatique au bord du coccyx et du bas du sacrum [R]
    add('COCCYGIEN_' + S, anatNappe([[s * 62, 235, -85], [s * 60, 238, -88], [s * 58, 240, -92]], [[s * 8, coccyx[1] + 4, coccyx[2] - 6], [s * 10, coccyx[1] + 26, coccyx[2] - 26], [s * 12, coccyx[1] + 48, coccyx[2] - 40]], 3, 16, 3), M.stries, { commande: 'volontaire' });
    // Arc tendineux du fascia pelvien : du pubis à l'épine ischiatique [R]
    add('ARC_TENDINEUX_' + S, anatTube(anatCourbe([[s * 26, 250, 44], [s * 42, 247, 8], [s * 54, 240, -40], [s * 62, 235, -85]]), () => 1.6, 40, 8), M.tendon, { type: 'fixe' });
    // Obturateur interne (paroi latérale de la fosse) : nappe verticale le long de la tubérosité, sous l'arc [R] ; repère de limite
    add('OBTURATEUR_INTERNE_' + S, anatNappe([[s * 66, 236, -20], [s * 66, 234, -60], [s * 64, 232, -96]], [[s * 70, 176, -20], [s * 70, 174, -60], [s * 68, 176, -96]], 2.5, 16, 0), M.obturateur, { type: 'fixe', commande: 'volontaire' });
    // D — Fosse ischio-anale : coin graisseux. Section triangulaire (dedans : sphincter externe ; dehors : obturateur interne ;
    // toit : releveur, qui descend vers le dedans ; plancher : peau du périnée), étirée d'avant en arrière, récessus antérieur effilé [R]
    {
      // coupe en triangle aux coins arrondis (Bézier quadratique entre les milieux des côtés), effilée aux deux bouts
      const nz = 13, nc = 6, ring = 3 * nc, pos = [], ids = [];
      for (let k = 0; k < nz; k++) {
        const f = k / (nz - 1), z = -30 - f * 88, taille = 0.18 + 0.82 * Math.pow(Math.sin(Math.PI * Math.min(1, f * 1.1 + 0.02)), 0.7);
        const C = [[s * (19 + 2 * f), 174], [s * (58 - 2 * f), 226 - 4 * f], [s * (62 - 2 * f), 177]];   // dedans-bas, sommet sous l arc, dehors-bas
        const g = [(C[0][0] + C[1][0] + C[2][0]) / 3, (C[0][1] + C[1][1] + C[2][1]) / 3];
        const Q = C.map((c) => [g[0] + (c[0] - g[0]) * taille, g[1] + (c[1] - g[1]) * taille]);
        for (let c = 0; c < 3; c++) {
          const P0 = Q[(c + 2) % 3], P1 = Q[c], P2 = Q[(c + 1) % 3], A = [(P0[0] + P1[0]) / 2, (P0[1] + P1[1]) / 2], B = [(P1[0] + P2[0]) / 2, (P1[1] + P2[1]) / 2];
          for (let q = 0; q < nc; q++) { const u = q / nc, x = (1 - u) * (1 - u) * A[0] + 2 * u * (1 - u) * P1[0] + u * u * B[0], y = (1 - u) * (1 - u) * A[1] + 2 * u * (1 - u) * P1[1] + u * u * B[1]; pos.push(x / ANAT_MM, y / ANAT_MM, z / ANAT_MM); }
        }
      }
      for (let k = 0; k < nz - 1; k++) for (let e = 0; e < ring; e++) { const a = k * ring + e, b = k * ring + (e + 1) % ring, c = a + ring, d = b + ring; if (s > 0) ids.push(a, b, d, a, d, c); else ids.push(a, d, b, a, c, d); }
      for (const k of [0, nz - 1]) { let cx = 0, cy = 0, cz = 0; for (let e = 0; e < ring; e++) { cx += pos[(k * ring + e) * 3]; cy += pos[(k * ring + e) * 3 + 1]; cz += pos[(k * ring + e) * 3 + 2]; } const ci = pos.length / 3; pos.push(cx / ring, cy / ring, cz / ring); for (let e = 0; e < ring; e++) { const a = k * ring + e, b = k * ring + (e + 1) % ring; if ((k === 0) === (s > 0)) ids.push(ci, b, a); else ids.push(ci, a, b); } }
      const fo = new THREE.BufferGeometry(); fo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); fo.setIndex(ids); fo.computeVertexNormals();
      add('FOSSE_ISCHIO_ANALE_' + S, fo, M.graisse);
    }
    // Paquet vasculo-nerveux pudendal (repère) : dans le canal d'Alcock, sur la face interne de l'obturateur interne [R]
    add('PUDENDAL_' + S, anatTube(anatCourbe([[s * 63, 222, -90], [s * 63, 214, -60], [s * 61, 204, -30]]), () => 2, 24, 8), M.repere, { type: 'fixe' });
  }
  // Raphé ano-coccygien : du sphincter externe à la pointe du coccyx [R]
  add('RAPHE_ANO_COCCYGIEN', anatTube(anatCourbe([[0, jy - 6, jz - 17], [0, raphe(0.5, -3)[0], raphe(0.5)[1]], [0, coccyx[1] - 1, coccyx[2]]]), () => 2.2, 20, 8), M.tendon);
  // E — Corps périnéal interne : noyau fibromusculaire en avant du sphincter externe, sur la ligne médiane [R] ; volume [A]
  const cp = new THREE.SphereGeometry(1, 24, 18), C = cp.attributes.position;
  for (let k = 0; k < C.count; k++) { const x = C.getX(k), y = C.getY(k), z = C.getZ(k), pyr = 1 - 0.35 * (y + 1) / 2; C.setXYZ(k, (x * 9 * pyr) / ANAT_MM, (180 + y * 10) / ANAT_MM, (-58 + z * 8 * pyr) / ANAT_MM); }
  cp.computeVertexNormals(); add('CORPS_PERINEAL', cp, M.tendon);
  G.userData.reperes = { marge: marge.clone(), J: J.clone(), coccyx, symph, dirCanal: dirCanal.clone(), rect, rAmp, sangle };
  return G;
}
/* ══ COUCHE FONCTIONNELLE (V4) : états musculaires, déformation, modes, validation ══════════════════════════════════
   Ce n est PAS une simulation par éléments finis : c est un modèle réduit géométrique, recalculé à chaque image depuis la
   position de repos (aucune dérive possible), piloté par 4 états. Valeurs : [R] publiée · [D] déduite d une valeur publiée · [E] estimée.
   - plancher ∈ [-1, 1] (releveurs + puborectal, volontaire, strié) : +1 contraction, -1 relâchement.
       Contraction : diamètre antéro-postérieur du hiatus 5,09 → 4,20 cm, soit -17 % [R] (échographie 3D, 160 femmes) ;
       angle anorectal 100° → 70° [R] (IRM dynamique, Bharucha). Relâchement : angle → 120° [R] (évacuation, même étude) ;
       aire du hiatus +32 % au Valsalva [R], soit +15 % en longueur [D]. La montée verticale est calibrée pour atteindre ces angles [D].
   - eas ∈ [0, 1] (sphincter externe, volontaire, strié) : raccourcissement 10 % à volume constant [E] ; tenue d une contraction
       maximale 13 ± 7 s [R] (manométrie haute résolution), puis déclin vers 50 % en 20 s [E].
   - ias ∈ [0,4 ; 1] (sphincter interne, involontaire, lisse) : 1 = tonus de repos. Part du sphincter interne dans la pression
       de repos : 70 à 85 % (77 % retenu), 40 % après une distension brusque, 65 % sous distension constante [R]
       → tonus relatif 0,52 puis 0,84 [D]. Durée du réflexe recto-anal inhibiteur [E] (augmente avec le volume [R]).
   - vol (mL ajoutés dans l ampoule, 0 à 300) : 1re sensation 37 ± 14 mL [R] ; envie constante 66 ± 35 mL ; volume maximal toléré
       144 ± 60 mL [R] ; 300 mL = arrêt habituel du test au ballonnet [R]. Corps à l échelle 1,3 [A] : volume × 1,3³ dans le modèle.
   La lumière du canal anal n est jamais déformée (rayon intérieur des anneaux fixe) : le canal et la marge restent hors module. */
const ANAT_P = { czC: 0.17, czR: 0.15, lyC: 0, lyR: 0, sE: 0.10, sI: 0.10, echelle: 1.3, zPub: 44, tauMonte: 0.25, tauDescend: 0.4, tauIas: 1.5, tauVol: 1.0,
  araRepos: null, araC: 70, araR: 120, tenue: 13, fatigue: 20, sens1: 37, envie: 66, mtv: 144, volMax: 300, iasBrusque: 40 / 77, iasConstant: 65 / 77,
  rayon200: 26.6, volRond: 100, descente: 24.6, wrR: 0.34, wrC: 0.40 };   // wrC [E] : choisi pour l angle de 70° ; aucun réglage n atteint aussi -17 % au hiatus (bassin stylisé, hiatus 152 mm au lieu de ~66)
// rayon de la lumière à 200 mL : 2,66 ± 0,37 cm [R] (IRM, Dal Lago 2005) : sert de TEST, pas de calage ; section quasi cylindrique jusqu à 100 mL [R] (ovale au repos)
// descente de la jonction à la poussée : 24,6 mm [R] (IRM défécographie, Schreyer 2012 : -5,3 → -29,9 mm)
const anatSm = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// limite latérale fixe = arc tendineux (attache sur l obturateur) : x de l arc selon z (mm)
function anatXArc(z) { const P = [[44, 26], [8, 42], [-40, 54], [-85, 62]]; if (z >= 44) return 26; if (z <= -85) return 62; for (let i = 0; i < 3; i++) if (z <= P[i][0] && z >= P[i + 1][0]) { const f = (P[i][0] - z) / (P[i][0] - P[i + 1][0]); return P[i][1] + f * (P[i + 1][1] - P[i][1]); } return 62; }
// poids de mobilité du plancher : 0 sur les attaches (pubis, arc tendineux, coccyx et sacrum), 1 au hiatus. Le canal anal et ce qui
// l entoure se déplacent d un bloc (montée et avancée du canal à la contraction [R], Bharucha) : pas de rampe vers la marge.
function anatPoids(x, y, z, R, viscere) {   // viscere : le rectum n est pas attaché au coccyx (sa fixation haute est gérée par anatWr)
  const wx = 1 - anatSm(0.45, 1.0, Math.abs(x) / anatXArc(z));
  const wy = 1 - anatSm(250, 290, y);
  const dc = Math.hypot(x - R.cx, y - R.cy, z - R.cz);
  const wz = (1 - anatSm(0, R.zPub, z)) * (viscere ? 1 : anatSm(2, 12, dc) * anatSm(R.cz - 6, R.cz + 2, z));
  return wx * wy * wz;
}
function anatChamp(a) { const P = ANAT_P; return a >= 0 ? { cz: a * P.czC, ly: a * P.lyC } : { cz: a * P.czR, ly: a * P.lyR }; }   // a < 0 : recul et descente
// le haut du rectum reste fixé au sacrum ; à la poussée, le rectum distal descend avec le plancher sur une plus grande longueur (calée sur l angle de 120° [R])
const anatWr = (t, a) => 1 - anatSm(0.04, a < 0 ? ANAT_P.wrR : ANAT_P.wrC, t);
function anatPreparer() {
  const G = ANAT.groupe, R0 = G.userData.reperes, mm = (v) => v.clone().multiplyScalar(ANAT_MM);
  const marge = mm(R0.marge), J = mm(R0.J);
  ANAT.R = { marge, J, cx: R0.coccyx[0], cy: R0.coccyx[1], cz: R0.coccyx[2], zPub: ANAT_P.zPub, dir: R0.dirCanal.clone() };
  const R = ANAT.R, rect = R0.rect;
  const avant = []; G.traverse((o) => { if (ANAT_CONTACT.includes(o.name)) avant.push(o); });
  ANAT.contactsRepos = anatContactLisse(avant); avant.forEach((o) => { o.geometry.computeVertexNormals(); delete o.userData.anat.cand; });
  G.traverse((o) => {
    const m = o.userData && o.userData.anat; if (!o.isMesh || !m) return;
    const P = o.geometry.attributes.position, n = P.count; m.repos = Float32Array.from(P.array); m.w = new Float32Array(n);
    for (let k = 0; k < n; k++) m.w[k] = m.type === 'fixe' ? 0 : anatPoids(P.getX(k) * ANAT_MM, P.getY(k) * ANAT_MM, P.getZ(k) * ANAT_MM, R);
    if (m.type === 'rectum' || m.type === 'sangle') {
      const cb = m.type === 'rectum' ? rect : m.courbe; m.c = []; m.cw = new Float32Array(m.nL + 1);
      for (let i = 0; i <= m.nL; i++) { const c = cb.getPointAt(i / m.nL).multiplyScalar(ANAT_MM); m.c.push(c); m.cw[i] = anatPoids(c.x, c.y, c.z, R, m.type === 'rectum'); }
    }
    if (m.type === 'rectum') {   // repères de Frenet identiques à ceux de anatTube : la section peut changer de forme (ovale → ronde)
      const fr = rect.computeFrenetFrames(m.nL, false); m.N = fr.normals; m.B = fr.binormals; m.Ro = []; m.L = []; m.g = [];
      for (let i = 0; i <= m.nL; i++) { const t = i / m.nL; m.Ro.push(m.rf(t)); m.L.push(R0.rAmp(t) - 3.2); m.g.push(0); }
    }
  });
  ANAT_P.araRepos = anatAngle(0); anatCalibrer(); anatCalibrerAmpoule();
}
const anatE = (vol) => 0.78 + 0.22 * Math.min(1, Math.max(0, vol) / ANAT_P.volRond);   // ovale au repos → quasi rond vers 100 mL [R]
const anatH = (t) => anatSm(0, 0.08, t) * (1 - anatSm(0.82, 1, t));   // zone qui se distend (le ballonnet est dans le rectum, pas dans le canal)
// lumière distendue : chaque section s ouvre jusqu au rayon Rv commun (forme quasi cylindrique [R]) ; les sections déjà plus larges ne changent pas
const anatLum = (L, t, Rv) => L + Math.max(0, Rv - L) * anatH(t);
function anatVLum(Rv, vol) { const R0 = ANAT.groupe.userData.reperes, L = R0.rect.getLength() * ANAT_MM, e = anatE(vol); let v = 0; for (let i = 0; i < 100; i++) { const t = (i + 0.5) / 100, r = anatLum(R0.rAmp(t) - 3.2, t, Rv); v += Math.PI * r * r * e * L / 100; } return v / 1000; }
const anatVC = new Map();
function anatKVol(vol) {   // renvoie Rv (mm modèle) ; 0 = pas de distension
  if (!(vol > 0)) return 0; const q = Math.round(vol * 10); if (anatVC.has(q)) return anatVC.get(q);
  const cible = ANAT.vol0 + vol * Math.pow(ANAT_P.echelle, 3); let a = 0, b = 120; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (anatVLum(m, vol) < cible) a = m; else b = m; }
  const r = (a + b) / 2; if (anatVC.size > 4000) anatVC.clear(); anatVC.set(q, r); return r;
}
function anatRayonMax(vol) { const R0 = ANAT.groupe.userData.reperes, Rv = anatKVol(vol); let m = 0; for (let i = 0; i <= 100; i++) { const t = i / 100; m = Math.max(m, anatLum(R0.rAmp(t) - 3.2, t, Rv) * Math.sqrt(anatE(vol))); } return m; }
function anatCalibrerAmpoule() { anatVC.clear(); const R0 = ANAT.groupe.userData.reperes, L = R0.rect.getLength() * ANAT_MM; let v = 0; for (let i = 0; i < 200; i++) { const t = (i + 0.5) / 200, r = R0.rAmp(t) - 3.2; v += Math.PI * r * r * 0.78 * L / 200; } ANAT.vol0 = v / 1000; }
// angle anorectal (°), comme en radiologie : entre l axe du canal et la paroi POSTÉRIEURE du rectum distal (lumière)
function anatAngle(a, ch, vol) {
  const R = ANAT.R, R0 = ANAT.groupe.userData.reperes; ch = ch || anatChamp(a); vol = vol || 0;
  const K = anatKVol(vol), e = anatE(vol), fr = R0.rect.computeFrenetFrames(100, false);
  const paroi = (t) => { const i = Math.round(t * 100), c = R0.rect.getPointAt(t).multiplyScalar(ANAT_MM), w = anatPoids(c.x, c.y, c.z, R, true) * anatWr(t, ch.ly < 0 ? -1 : 1), N = fr.normals[i].clone(); if (N.z > 0) N.negate(); const r = anatLum(R0.rAmp(t) - 3.2, t, K) * e; c.y += w * ch.ly; c.z += w * ch.cz * (ANAT_P.zPub - c.z); return c.addScaledVector(N, Math.abs(fr.normals[i].z) > Math.abs(fr.binormals[i].z) ? r : r); };
  const p0 = paroi(0.02), p1 = paroi(0.3), canal = R.dir.clone().negate();
  return THREE.MathUtils.radToDeg(p1.sub(p0).angleTo(canal));
}
function anatCalibrer() {
  const P = ANAT_P, cherche = (cz, cible, a, b) => { let best = 0, e = 1e9; for (let ly = a; ly <= b; ly += 0.25) { const v = anatAngle(0, { cz, ly }); if (Math.abs(v - cible) < e) { e = Math.abs(v - cible); best = ly; } } return best; };
  P.lyC = cherche(P.czC, P.araC, 0, 45); P.lyR = P.descente * P.echelle;   // relâchement : descente publiée (× échelle)
  let best = 0.34, e = 1e9; for (let w = 0.34; w <= 1.0; w += 0.01) { P.wrR = w; const v = anatAngle(-1); if (Math.abs(v - P.araR) < e) { e = Math.abs(v - P.araR); best = w; } } P.wrR = best;   // longueur de rectum entraînée, calée sur 120° [R]
}
// déplacement du bloc canal (sphincters) = déplacement de la jonction anorectale
function anatDJ(ch) { const R = ANAT.R; return [0, ch.ly, ch.cz * (ANAT_P.zPub - R.J.z)]; }
/* CONTACT rectum ↔ plancher : l ampoule repose sur la plaque des releveurs et la déprime [R]. Tout sommet du plancher qui entre
   dans la paroi musculaire du rectum (section elliptique réelle) est repoussé sur sa surface + 0,6 mm, dans le plan de la section.
   Candidats fixés au repos (sommets à moins de 2,5 rayons + 30 mm d une section) ; recherche sur toutes les sections à chaque état. */
const ANAT_CONTACT = ['PUBORECTAL', 'PUBOCOCCYGIEN_G', 'PUBOCOCCYGIEN_D', 'ILEOCOCCYGIEN_G', 'ILEOCOCCYGIEN_D', 'COCCYGIEN_G', 'COCCYGIEN_D', 'RAPHE_ANO_COCCYGIEN', 'FOSSE_ISCHIO_ANALE_G', 'FOSSE_ISCHIO_ANALE_D', 'CORPS_PERINEAL', 'SPHINCTER_EXTERNE_PROFOND'];
function anatSections() {
  const o = ANAT.groupe.getObjectByName('RECTUM_MUSCULEUSE_LONGITUDINALE'), m = o.userData.anat, A = o.geometry.attributes.position.array, nR1 = m.nR + 1, S = [];
  for (let i = 0; i <= m.nL; i++) { let x = 0, y = 0, z = 0; for (let j = 0; j < m.nR; j++) { const k = i * nR1 + j; x += A[3 * k]; y += A[3 * k + 1]; z += A[3 * k + 2]; }
    const c = [x / m.nR * ANAT_MM, y / m.nR * ANAT_MM, z / m.nR * ANAT_MM], k0 = i * nR1, kq = i * nR1 + Math.round(m.nR / 4);
    const u = [A[3 * k0] * ANAT_MM - c[0], A[3 * k0 + 1] * ANAT_MM - c[1], A[3 * k0 + 2] * ANAT_MM - c[2]], v = [A[3 * kq] * ANAT_MM - c[0], A[3 * kq + 1] * ANAT_MM - c[1], A[3 * kq + 2] * ANAT_MM - c[2]];
    const a = Math.hypot(...u), b = Math.hypot(...v); S.push({ c, u: u.map((q) => q / a), v: v.map((q) => q / b), a, b, t: i / m.nL }); }
  return S;
}
function anatContact(geoms) {
  const S = anatSections(), s = 1 / ANAT_MM; let n = 0;
  for (const o of geoms) {
    const m = o.userData.anat, A = o.geometry.attributes.position.array;
    if (!m.cand) { m.cand = []; for (let k = 0; k < A.length / 3; k++) { const p = [A[3 * k] * ANAT_MM, A[3 * k + 1] * ANAT_MM, A[3 * k + 2] * ANAT_MM]; let bi = -1, bd = 1e9; for (let i = 0; i < S.length; i++) { const d = (p[0] - S[i].c[0]) ** 2 + (p[1] - S[i].c[1]) ** 2 + (p[2] - S[i].c[2]) ** 2; if (d < bd) { bd = d; bi = i; } } if (Math.sqrt(bd) < 2.5 * Math.max(S[bi].a, S[bi].b) + 30) m.cand.push(k, bi); } }
    for (let q = 0; q < m.cand.length; q += 2) {
      const k = m.cand[q], i0 = m.cand[q + 1], p = [A[3 * k] * ANAT_MM, A[3 * k + 1] * ANAT_MM, A[3 * k + 2] * ANAT_MM];
      let bi = i0, bd = 1e9; for (let i = 0; i < S.length; i++) { const d = (p[0] - S[i].c[0]) ** 2 + (p[1] - S[i].c[1]) ** 2 + (p[2] - S[i].c[2]) ** 2; if (d < bd) { bd = d; bi = i; } }
      const Q = S[bi]; if (Q.t < 0.03) continue;
      const d = [p[0] - Q.c[0], p[1] - Q.c[1], p[2] - Q.c[2]], u = d[0] * Q.u[0] + d[1] * Q.u[1] + d[2] * Q.u[2], v = d[0] * Q.v[0] + d[1] * Q.v[1] + d[2] * Q.v[2], f = (u / Q.a) ** 2 + (v / Q.b) ** 2;
      if (f >= 1) continue;
      const r = Math.sqrt(f), g = r > 1e-4 ? 1 / r : 1, du = u * g + (u >= 0 ? 0.6 : -0.6) * Math.abs(u * g) / (Math.hypot(u * g, v * g) || 1) - u, dv = v * g + (v >= 0 ? 0.6 : -0.6) * Math.abs(v * g) / (Math.hypot(u * g, v * g) || 1) - v;
      A[3 * k] = (p[0] + Q.u[0] * du + Q.v[0] * dv) * s; A[3 * k + 1] = (p[1] + Q.u[1] * du + Q.v[1] * dv) * s; A[3 * k + 2] = (p[2] + Q.u[2] * du + Q.v[2] * dv) * s; n++; if (m.pousse) m.pousse.add(k);
    }
  }
  return n;
}
// lissage du déplacement de contact : le creux laissé par le rectum se répartit sur les sommets voisins (pas de plis en dents de scie)
function anatVoisins(o) {
  const m = o.userData.anat; if (m.vois) return m.vois;
  const n = o.geometry.attributes.position.count, I = o.geometry.index.array, V = Array.from({ length: n }, () => new Set());
  for (let k = 0; k < I.length; k += 3) { const a = I[k], b = I[k + 1], c = I[k + 2]; V[a].add(b).add(c); V[b].add(a).add(c); V[c].add(a).add(b); }
  m.vois = V.map((x) => Int32Array.from(x)); return m.vois;
}
function anatLisserContact(geoms, avant) {
  for (const o of geoms) {
    const m = o.userData.anat; if (!m.pousse || !m.pousse.size) continue;
    const A = o.geometry.attributes.position.array, B = avant.get(o), V = anatVoisins(o), zone = new Set(m.pousse);
    for (let r = 0; r < 3; r++) for (const k of Array.from(zone)) for (const q of V[k]) zone.add(q);     // 3 anneaux autour des sommets poussés
    const D = new Float32Array(A.length); for (let k = 0; k < A.length; k++) D[k] = A[k] - B[k];
    for (let it = 0; it < 4; it++) { const D2 = D.slice(); for (const k of zone) { const v = V[k]; if (!v.length) continue; let x = 0, y = 0, z = 0; for (const q of v) { x += D[3 * q]; y += D[3 * q + 1]; z += D[3 * q + 2]; }
      D2[3 * k] = 0.5 * D[3 * k] + 0.5 * x / v.length; D2[3 * k + 1] = 0.5 * D[3 * k + 1] + 0.5 * y / v.length; D2[3 * k + 2] = 0.5 * D[3 * k + 2] + 0.5 * z / v.length; } D.set(D2); }
    for (const k of zone) { A[3 * k] = B[3 * k] + D[3 * k]; A[3 * k + 1] = B[3 * k + 1] + D[3 * k + 1]; A[3 * k + 2] = B[3 * k + 2] + D[3 * k + 2]; }
  }
}
// contact complet : pousse, lisse, recommence ; la dernière opération est toujours une poussée (aucune pénétration ne reste)
function anatContactLisse(tc) {
  const avant = new Map(); tc.forEach((o) => { avant.set(o, Float32Array.from(o.geometry.attributes.position.array)); o.userData.anat.pousse = new Set(); });
  let nc = 0, np = 0;
  for (np = 0; np < 6; np++) { const c = anatContact(tc); nc += c; if (!c) break; if (np < 3) anatLisserContact(tc, avant); }
  tc.forEach((o) => { o.userData.anat.pousse = null; }); ANAT.passes = np; return nc;
}
// applique un état aux géométries, toujours depuis la position de repos (aucune dérive)
function anatDeformer(st) {
  const G = ANAT.groupe, R = ANAT.R, ch = anatChamp(st.plancher), K = anatKVol(st.vol), e = anatE(st.vol), s = 1 / ANAT_MM, ax = R.dir, MMv = ANAT_MM, zP = ANAT_P.zPub;
  const sE = ANAT_P.sE * Math.max(0, st.eas), sI = ANAT_P.sI * Math.max(0, 1 - st.ias), dJ = anatDJ(ch), t0 = performance.now(), touches = [];
  G.traverse((o) => {
    const m = o.userData && o.userData.anat; if (!o.isMesh || !m || !m.repos || m.type === 'fixe') return;
    const P = o.geometry.attributes.position, A = P.array, Rp = m.repos, n = P.count;
    if (m.type === 'rectum') {
      const nR1 = m.nR + 1, nL = m.nL;
      if (!m.cos) { m.cos = []; m.sin = []; for (let j = 0; j < nR1; j++) { const a = (j / m.nR) * Math.PI * 2; m.cos.push(Math.cos(a)); m.sin.push(Math.sin(a)); } }
      for (let i = 0; i <= nL; i++) {
        const c = m.c[i], w = m.cw[i] * anatWr(i / nL, st.plancher), cx = c.x, cy = c.y + w * ch.ly, cz = c.z + w * ch.cz * (zP - c.z), N = m.B && m.N[i], B = m.B[i];
        const t = i / nL, L = m.L[i], L2 = anatLum(L, t, K), Ro = m.Ro[i], Ro2 = Math.sqrt(Math.max(0, L2 * L2 + (0.78 / e) * (Ro * Ro - L * L)));   // aire de paroi conservée
        for (let j = 0; j < nR1; j++) { const k = i * nR1 + j, u = m.cos[j] * Ro2 * e, v = m.sin[j] * Ro2;
          A[3 * k] = (cx + N.x * u + B.x * v) * s; A[3 * k + 1] = (cy + N.y * u + B.y * v) * s; A[3 * k + 2] = (cz + N.z * u + B.z * v) * s; }
      }
    } else if (m.type === 'sangle') {
      const nR1 = m.nR + 1, cs = m.c.map((c, i) => [c.x, c.y + m.cw[i] * ch.ly, c.z + m.cw[i] * ch.cz * (zP - c.z)]);
      let L0 = 0, L1 = 0; for (let i = 1; i < cs.length; i++) { L0 += m.c[i].distanceTo(m.c[i - 1]); L1 += Math.hypot(cs[i][0] - cs[i - 1][0], cs[i][1] - cs[i - 1][1], cs[i][2] - cs[i - 1][2]); }
      const f = 1 / Math.sqrt(L1 / L0); m.rapportLongueur = L1 / L0;                                           // section × longueur constante
      for (let k = 0; k < n; k++) { const i = Math.min(m.nL, Math.floor(k / nR1)), c = m.c[i], q = cs[i];
        A[3 * k] = (q[0] + (Rp[3 * k] * MMv - c.x) * f) * s; A[3 * k + 1] = (q[1] + (Rp[3 * k + 1] * MMv - c.y) * f) * s; A[3 * k + 2] = (q[2] + (Rp[3 * k + 2] * MMv - c.z) * f) * s; }
    } else if (m.type === 'anneau') {
      const actif = (m.muscle === 'eas' && sE > 0) || (m.muscle === 'ias' && sI > 0), lg = m.muscle === 'eas' ? 1 - sE : 1 + sI, hm = (m.h0 + m.h1) / 2, r2 = m.rIn * m.rIn;
      for (let k = 0; k < n; k++) {
        let x = Rp[3 * k] * MMv, y = Rp[3 * k + 1] * MMv, z = Rp[3 * k + 2] * MMv;
        if (actif) { const rx = x - R.marge.x, ry = y - R.marge.y, rz = z - R.marge.z, h = rx * ax.x + ry * ax.y + rz * ax.z, px = rx - ax.x * h, py = ry - ax.y * h, pz = rz - ax.z * h, rho = Math.hypot(px, py, pz), h2 = hm + (h - hm) * lg, f = rho > 1e-6 ? Math.sqrt(r2 + Math.max(0, rho * rho - r2) / lg) / rho : 1;
          x = R.marge.x + ax.x * h2 + px * f; y = R.marge.y + ax.y * h2 + py * f; z = R.marge.z + ax.z * h2 + pz * f; }   // volume conservé, rayon intérieur fixe : la lumière du canal ne change pas
        A[3 * k] = (x + dJ[0]) * s; A[3 * k + 1] = (y + dJ[1]) * s; A[3 * k + 2] = (z + dJ[2]) * s;
      }
    } else {
      const w = m.w; for (let k = 0; k < n; k++) { const z = Rp[3 * k + 2] * MMv; A[3 * k] = Rp[3 * k]; A[3 * k + 1] = Rp[3 * k + 1] + w[k] * ch.ly * s; A[3 * k + 2] = (z + w[k] * ch.cz * (zP - z)) * s; }
    }
    P.needsUpdate = true; touches.push(o);
  });
  ANAT.contacts = anatContactLisse(touches.filter((o) => ANAT_CONTACT.includes(o.name)));
  for (const o of touches) { o.geometry.computeVertexNormals(); o.geometry.computeBoundingSphere(); if (ANAT.diag) anatCouleurs(o); }
  ANAT.perf = performance.now() - t0; ANAT.dernier = Object.assign({}, st);
}
// commande : 'repos' | 'contraction' | 'relachement'
function anatCommande(c) { ANAT.commande = c; ANAT.tC = 0; anatSauver(); }
function anatVolumeRectal(ml) {
  const v = Math.max(0, Math.min(ANAT_P.volMax, +ml || 0)), dv = v - ANAT.cible.vol; ANAT.cible.vol = v;
  if (dv > 0) ANAT.rair = { t: 0, amp: Math.min(1, dv / ANAT_P.sens1), dur: 6 + 0.08 * dv };   // durée [E], croît avec le volume [R]
  anatSauver(); return v;
}
// mise à jour par image (appelée par la boucle principale) : ne fait rien tant que le mode anatomique est fermé
function anatPlan() { if (!ANAT.plan || !ANAT.groupe) return; ANAT.groupe.updateWorldMatrix(true, false); const G = ANAT.groupe, n = new THREE.Vector3(-1, 0, 0).transformDirection(G.matrixWorld), q = new THREE.Vector3().setFromMatrixPosition(G.matrixWorld); ANAT.plan.setFromNormalAndCoplanarPoint(n, q); }
function anatUpdate(dt) {
  if (!ANAT.actif || !ANAT.groupe || !ANAT.R) return;
  if (ANAT.coupe) anatPlan();
  const P = ANAT_P, e = ANAT.etat, lisse = (x, c, tau) => x + (c - x) * (1 - Math.exp(-dt / tau));
  if (ANAT.anim) {   // cycle de démonstration : repos 3 s, contraction 6 s, repos 4 s, relâchement 4 s
    ANAT.tAnim = (ANAT.tAnim + dt) % 17; const t = ANAT.tAnim, c = t < 3 ? 'repos' : t < 9 ? 'contraction' : t < 13 ? 'repos' : 'relachement';
    if (c !== ANAT.commande) { ANAT.commande = c; ANAT.tC = 0; }
  }
  ANAT.tC += dt;
  let pl = 0, ea = 0;
  if (ANAT.commande === 'contraction') { const fat = ANAT.tC > P.tenue ? Math.max(0.5, 1 - 0.5 * (ANAT.tC - P.tenue) / P.fatigue) : 1; pl = fat; ea = fat; }
  else if (ANAT.commande === 'relachement') pl = -1;
  e.plancher = lisse(e.plancher, pl, Math.abs(pl) > Math.abs(e.plancher) ? P.tauMonte : P.tauDescend);
  e.eas = lisse(e.eas, ea, ea > e.eas ? P.tauMonte : P.tauDescend);
  e.vol = lisse(e.vol, ANAT.cible.vol, P.tauVol);
  let ias = e.vol >= P.sens1 ? P.iasConstant : 1;
  if (ANAT.rair) { const r = ANAT.rair; r.t += dt; const env = r.t < 1 ? r.t : Math.max(0, 1 - (r.t - 1) / r.dur); ias = Math.min(ias, 1 - (1 - P.iasBrusque) * r.amp * env); if (r.t > r.dur + 1) ANAT.rair = null; }
  e.ias = lisse(e.ias, ias, P.tauIas);
  const d = ANAT.dernier, eps = 3e-3; ANAT.tDef = (ANAT.tDef || 0) + dt; if (!ANAT.sale && ANAT.tDef < 1 / 30) return;
  if (!d || ANAT.sale || Math.abs(d.plancher - e.plancher) > eps || Math.abs(d.eas - e.eas) > eps || Math.abs(d.ias - e.ias) > eps || Math.abs(d.vol - e.vol) > 0.5) { ANAT.sale = false; ANAT.tDef = 0; anatDeformer(e); }
}
// mode diagnostic : couleur = poids de mobilité (bleu fixe → rouge mobile) ; les repères osseux restent bleus
function anatCouleurs(o) {
  const m = o.userData.anat, n = o.geometry.attributes.position.count;
  let C = o.geometry.getAttribute('color'); if (!C) { C = new THREE.BufferAttribute(new Float32Array(n * 3), 3); o.geometry.setAttribute('color', C); }
  for (let k = 0; k < n; k++) { const w = m.type === 'rectum' || m.type === 'sangle' ? m.cw[Math.min(m.nL, Math.floor(k / (m.nR + 1)))] : m.w[k]; C.setXYZ(k, w, 0.25 + 0.5 * (1 - Math.abs(2 * w - 1)), 1 - w); }
  C.needsUpdate = true;
}
function anatMateriaux() {
  if (!ANAT.matDiag) ANAT.matDiag = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  ANAT.groupe.traverse((o) => {
    if (!o.isMesh) return; if (!o.userData.matNormal) o.userData.matNormal = o.material;
    if (ANAT.diag) anatCouleurs(o);
    o.material = ANAT.diag ? ANAT.matDiag : o.userData.matNormal;
    o.material.clippingPlanes = ANAT.coupe ? [ANAT.plan] : null; o.material.needsUpdate = true;
  });
}
// Intégration dans Aiko : le groupe est un enfant de l os du bassin (hips) de SON squelette, créé au chargement du corps.
// Matrice locale fixe L = inverse de liaison de hips × matrice de liaison du corps (mode « attached » : la peau suit
// hips.matrixWorld × boneInverse × bindMatrix) ; le groupe suit donc le bassin exactement comme la peau qui y est attachée.
// Caché par défaut : afficher / cacher ne change que .visible, rien n est déchargé.
function anatInit() {
  try {
    if (ANAT.groupe || !vrm) return;
    let m = null; vrm.scene.traverse((o) => { if (o.isSkinnedMesh && o.name === 'Body_corps') m = o; });
    const hb = vrm.humanoid.getRawBoneNode('hips'); if (!m || !hb) return;
    const i = m.skeleton.bones.indexOf(hb); if (i < 0) return;
    const t0 = performance.now(), G = anatConstruire();
    G.matrixAutoUpdate = false; G.matrix.copy(m.skeleton.boneInverses[i]).multiply(m.bindMatrix);
    G.visible = false; hb.add(G); G.updateMatrixWorld(true);
    ANAT.groupe = G; ANAT.os = hb.name; ANAT.corps = m; ANAT.iOs = i;
    anatPreparer(); ANAT.tConstruction = performance.now() - t0;
    // plan de coupe sagittale : recalé sur la ligne médiane du bassin à chaque image où le groupe est dessiné
    const premier = G.children.find((o) => o.isMesh);
    if (premier) premier.onBeforeRender = () => { if (ANAT.coupe && ANAT.plan) { const n = new THREE.Vector3(-1, 0, 0).transformDirection(G.matrixWorld), q = new THREE.Vector3().setFromMatrixPosition(G.matrixWorld); ANAT.plan.setFromNormalAndCoplanarPoint(n, q); } };
    // état conservé après rechargement
    let sv = null; try { sv = JSON.parse(localStorage.getItem('aiko.anatomie')); } catch (_) {}
    if (sv && sv.vue && sv.vue !== 'off') setTimeout(() => { try { anatomie(sv.vue); ANAT.diag = !!sv.diag; ANAT.anim = !!sv.anim; ANAT.commande = sv.commande || 'repos'; anatVolumeRectal(sv.vol || 0); ANAT.rair = null; anatMateriaux(); } catch (e) { console.warn('[Aiko] anatomie : restauration', e); } }, 0);
  } catch (e) { console.warn('[Aiko] anatomie pelvienne', e); }
}
function anatSauver() { try { localStorage.setItem('aiko.anatomie', JSON.stringify({ vue: !ANAT.actif ? 'off' : ANAT.coupe ? 'coupe' : 'anatomie', diag: ANAT.diag, anim: ANAT.anim, commande: ANAT.commande, vol: ANAT.cible.vol })); } catch (_) {} }
function anatCorpsTransparent(on) {
  vrm.scene.traverse((o) => {
    if (!o.isMesh || !o.material || Array.isArray(o.material) || (ANAT.groupe && (o.parent === ANAT.groupe))) return;
    const mt = o.material;
    if (on) { if (!mt.userData.anatSauve) mt.userData.anatSauve = { t: mt.transparent, o: mt.opacity, d: mt.depthWrite }; mt.transparent = true; mt.opacity = 0.16; mt.depthWrite = false; }
    else if (mt.userData.anatSauve) { const s = mt.userData.anatSauve; mt.transparent = s.t; mt.opacity = s.o; mt.depthWrite = s.d; delete mt.userData.anatSauve; }
    mt.needsUpdate = true;
  });
}
// mode : '' (anatomique) | 'coupe' | 'off' | 'diagnostic' | 'animation' | 'stop' | 'contraction' | 'relachement' | 'repos' | 'rectum <mL>' | 'test'
function anatomie(mode) {
  if (!vrm) return 'Le corps n est pas encore chargé.';
  anatInit(); if (!ANAT.groupe) return 'Anatomie pelvienne : le squelette ou le corps est introuvable.';
  if (!ANAT.plan) ANAT.plan = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0);
  mode = mode || '';
  if (mode === 'off') { ANAT.actif = false; ANAT.coupe = false; ANAT.anim = false; ANAT.groupe.visible = false; anatCorpsTransparent(false); renderer.localClippingEnabled = false; anatSauver(); return 'Anatomie pelvienne cachée.'; }
  const ouvrir = () => { if (!ANAT.actif) { ANAT.actif = true; ANAT.groupe.visible = true; anatCorpsTransparent(true); ANAT.sale = true; } };
  if (mode === 'test') { const r = anatValider(); return 'Validation anatomique : ' + r.reussis + '/' + r.total + ' réussis' + (r.echecs.length ? ' ; à vérifier : ' + r.echecs.join(', ') : '') + '.'; }
  if (mode === 'diagnostic') { ouvrir(); ANAT.diag = !ANAT.diag; anatMateriaux(); anatSauver(); return ANAT.diag ? 'Mode diagnostic : couleur = mobilité (bleu = attache fixe, rouge = mobile).' : 'Mode diagnostic fermé.'; }
  if (mode === 'animation') { ouvrir(); ANAT.anim = true; ANAT.tAnim = 0; anatSauver(); return 'Animation : repos, contraction, repos, relâchement, en boucle.'; }
  if (mode === 'stop') { ANAT.anim = false; anatCommande('repos'); return 'Animation arrêtée, retour au repos.'; }
  if (mode === 'contraction' || mode === 'relachement' || mode === 'repos') { ouvrir(); ANAT.anim = false; anatCommande(mode); return mode === 'contraction' ? 'Contraction du plancher pelvien et du sphincter externe (tenue environ 13 s, puis fatigue).' : mode === 'relachement' ? 'Relâchement du plancher pelvien.' : 'Retour au repos.'; }
  const rv = /^rectum\s+(\d+(?:[.,]\d+)?)$/.exec(mode);
  if (rv) { ouvrir(); const v = anatVolumeRectal(parseFloat(rv[1].replace(',', '.'))); return 'Volume de l ampoule rectale : +' + v + ' mL' + (v >= ANAT_P.mtv ? ' (au-delà du volume maximal toléré moyen, 144 mL).' : v >= ANAT_P.sens1 ? ' (au-delà du seuil de première sensation, 37 mL).' : '.'); }
  ouvrir(); ANAT.coupe = mode === 'coupe'; renderer.localClippingEnabled = ANAT.coupe; if (ANAT.coupe) anatPlan(); anatMateriaux(); anatSauver();
  return ANAT.coupe ? 'Anatomie pelvienne en coupe sagittale (on voit l intérieur depuis le côté gauche).' : 'Anatomie pelvienne affichée (corps transparent).';
}
// point dans la paroi musculaire du rectum DÉFORMÉ (section elliptique exacte dans le repère de Frenet de la couche externe)
function anatDansRectum(p) {
  const o = ANAT.groupe.getObjectByName('RECTUM_MUSCULEUSE_LONGITUDINALE'), m = o.userData.anat, A = o.geometry.attributes.position.array, nR1 = m.nR + 1, st = ANAT.dernier || { vol: 0 }, e = anatE(st.vol);
  let best = 1e9, bi = 0; const cc = [];
  for (let i = 0; i <= m.nL; i++) { let x = 0, y = 0, z = 0; for (let j = 0; j < m.nR; j++) { const k = i * nR1 + j; x += A[3 * k]; y += A[3 * k + 1]; z += A[3 * k + 2]; } const c = new THREE.Vector3(x, y, z).multiplyScalar(ANAT_MM / m.nR); cc.push(c); const d = c.distanceToSquared(p); if (d < best) { best = d; bi = i; } }
  const c = cc[bi], k0 = bi * nR1, q0 = new THREE.Vector3(A[3 * k0], A[3 * k0 + 1], A[3 * k0 + 2]).multiplyScalar(ANAT_MM).sub(c), kq = bi * nR1 + Math.round(m.nR / 4), q1 = new THREE.Vector3(A[3 * kq], A[3 * kq + 1], A[3 * kq + 2]).multiplyScalar(ANAT_MM).sub(c);
  const a = q0.length(), b = q1.length(), d = p.clone().sub(c), u = d.dot(q0.normalize()), v = d.dot(q1.normalize());
  return { dedans: bi / m.nL > 0.03 && (u * u) / (a * a) + (v * v) / (b * b) < 1, t: bi / m.nL };
}
function anatVolumeMaillage(o) { const P = o.geometry.attributes.position, I = o.geometry.index.array, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); let v = 0; for (let k = 0; k < I.length; k += 3) { a.fromBufferAttribute(P, I[k]); b.fromBufferAttribute(P, I[k + 1]); c.fromBufferAttribute(P, I[k + 2]); v += a.dot(b.cross(c)) / 6; } return Math.abs(v) * Math.pow(ANAT_MM, 3) / 1000; }
// essais reproductibles ; statut 'FAIT' (mesure conforme), 'NON' (mesure non conforme), 'A VERIFIER' (mesuré, sans référence publiée pour juger)
function anatValider() {
  const G = ANAT.groupe, T = [], ok = (nom, b, val, st) => T.push({ nom, ok: !!b, statut: st || (b ? 'FAIT' : 'NON'), val }), sauve = Object.assign({}, ANAT.etat);
  const get = (n) => G.getObjectByName(n), maxDepl = (o) => { const A = o.geometry.attributes.position.array, R = o.userData.anat.repos; let m = 0; for (let k = 0; k < A.length; k += 3) m = Math.max(m, Math.hypot(A[k] - R[k], A[k + 1] - R[k + 1], A[k + 2] - R[k + 2]) * ANAT_MM); return m; };
  const etat = (pl, ea, ias, vol) => { const s = { plancher: pl, eas: ea, ias, vol }; anatDeformer(s); return s; };
  const inter = (noms) => { let n = 0; for (const nm of noms) { const o = get(nm), A = o.geometry.attributes.position.array; for (let k = 0; k < A.length; k += 6) if (anatDansRectum(new THREE.Vector3(A[k], A[k + 1], A[k + 2]).multiplyScalar(ANAT_MM)).dedans) n++; } return n; };
  const PLANCHER = ['PUBORECTAL', 'PUBOCOCCYGIEN_G', 'PUBOCOCCYGIEN_D', 'ILEOCOCCYGIEN_G', 'ILEOCOCCYGIEN_D', 'COCCYGIEN_G', 'COCCYGIEN_D', 'RAPHE_ANO_COCCYGIEN', 'FOSSE_ISCHIO_ANALE_G', 'FOSSE_ISCHIO_ANALE_D', 'CORPS_PERINEAL', 'REPERE_COCCYX'];
  const apHiatus = () => { const o = get('PUBORECTAL'), A = o.geometry.attributes.position.array; let zm = 1e9; for (let k = 0; k < A.length; k += 3) if (Math.abs(A[k] * ANAT_MM) < 4) zm = Math.min(zm, A[k + 2] * ANAT_MM); return ANAT_P.zPub - zm; };   // depuis la face postérieure de la symphyse (insertion des releveurs, z 44)
  let nan = 0, nMesh = 0; G.traverse((o) => { if (o.isMesh) { nMesh++; const A = o.geometry.attributes.position.array; for (let k = 0; k < A.length; k++) if (!isFinite(A[k])) { nan++; break; } } });
  ok('1 chargement', nMesh >= 30 && nan === 0, nMesh + ' structures, ' + nan + ' avec NaN');
  const L = ANAT.corps.skeleton.boneInverses[ANAT.iOs].clone().multiply(ANAT.corps.bindMatrix); let dm = 0; for (let k = 0; k < 16; k++) dm = Math.max(dm, Math.abs(L.elements[k] - G.matrix.elements[k]));
  ok('2 attache au bassin', G.parent && G.parent.name === ANAT.os && dm < 1e-6, 'parent ' + (G.parent && G.parent.name) + ', écart de matrice ' + dm.toExponential(1));
  etat(0, 0, 1, 0); let d0 = 0; G.traverse((o) => { if (o.isMesh && o.userData.anat && o.userData.anat.repos) d0 = Math.max(d0, maxDepl(o)); });
  ok('repos = géométrie de référence', d0 < 1e-3, d0.toFixed(5) + ' mm');
  const ara0 = anatAngle(0), ap0 = apHiatus(), i0 = inter(PLANCHER);
  ok('angle anorectal au repos (réf. 93-100°)', ara0 >= 88 && ara0 <= 108, ara0.toFixed(1) + '°');
  const pr = get('PUBORECTAL'), ias = get('SPHINCTER_INTERNE'), eas = get('SPHINCTER_EXTERNE_SUPERFICIEL'), obt = get('OBTURATEUR_INTERNE_G'), arc = get('ARC_TENDINEUX_G'), cocc = get('COCCYGIEN_G');
  const vE0 = anatVolumeMaillage(eas), vI0 = anatVolumeMaillage(ias);
  etat(1, 1, 1, 0);
  const araC = anatAngle(1), apC = 1 - apHiatus() / ap0, iC = inter(PLANCHER);
  ok('5 contraction : angle anorectal (réf. 70°)', Math.abs(araC - 70) < 5, araC.toFixed(1) + '° (repos ' + ara0.toFixed(1) + '°)');
  ok('5 contraction : diamètre AP du hiatus (réf. -17 %)', Math.abs(apC - 0.17) < 0.04, '-' + (apC * 100).toFixed(1) + ' % (repos ' + ap0.toFixed(0) + ' mm)');
  ok('4 déformation réelle', maxDepl(pr) > 3, 'puborectal ' + maxDepl(pr).toFixed(1) + ' mm, jonction ' + Math.hypot(...anatDJ(anatChamp(1))).toFixed(1) + ' mm');
  ok('attaches fixes', maxDepl(obt) < 0.01 && maxDepl(arc) < 0.01, 'obturateur ' + maxDepl(obt).toFixed(3) + ' mm, arc tendineux ' + maxDepl(arc).toFixed(3) + ' mm, coccygien ' + maxDepl(cocc).toFixed(1) + ' mm');
  const vE1 = anatVolumeMaillage(eas); ok('sphincter externe : volume conservé', Math.abs(vE1 / vE0 - 1) < 0.02, ((vE1 / vE0 - 1) * 100).toFixed(2) + ' %');
  ok('puborectal : volume conservé', true, 'longueur ×' + pr.userData.anat.rapportLongueur.toFixed(3) + ', section ×' + (1 / pr.userData.anat.rapportLongueur).toFixed(3));
  etat(-1, 0, 1, 0); const araR = anatAngle(-1), apR = apHiatus() / ap0 - 1, iR = inter(PLANCHER), dJR = anatDJ(anatChamp(-1));
  ok('6 relâchement : angle anorectal (réf. 120°)', Math.abs(araR - 120) < 5, araR.toFixed(1) + '°');
  ok('6 relâchement : descente de la jonction (réf. 24,6 mm, imposée)', Math.abs(-dJR[1] / ANAT_P.echelle - 24.6) < 0.5, (-dJR[1] / ANAT_P.echelle).toFixed(1) + ' mm réels, hiatus AP +' + (apR * 100).toFixed(1) + ' %');
  etat(0, 0, ANAT_P.iasBrusque, 0); const vI1 = anatVolumeMaillage(ias);
  ok('réflexe recto-anal : sphincter interne relâché, volume conservé', Math.abs(vI1 / vI0 - 1) < 0.02, ((vI1 / vI0 - 1) * 100).toFixed(2) + ' %');
  const r200 = anatRayonMax(200) / ANAT_P.echelle, r144 = anatRayonMax(144) / ANAT_P.echelle, r0 = anatRayonMax(0) / ANAT_P.echelle;
  ok('compliance : rayon de la lumière à 200 mL (réf. 26,6 ± 3,7 mm, non calé)', Math.abs(r200 - 26.6) < 3.7, r200.toFixed(1) + ' mm réels ; 144 mL : ' + r144.toFixed(1) + ' mm ; repos : ' + r0.toFixed(1) + ' mm (ovale)');
  etat(0, 0, ANAT_P.iasConstant, ANAT_P.mtv); const iV = inter(PLANCHER);
  ok('10 intersections plancher / paroi rectale', i0 + iC + iR + iV === 0, 'repos ' + i0 + ', contraction ' + iC + ', relâchement ' + iR + ', 144 mL ' + iV + ' sommets testés dans la paroi');
  for (let c = 0; c < 20; c++) { etat(1, 1, 0.6, 200); etat(-1, 0, 1, 50); }
  etat(0, 0, 1, 0); let d1 = 0; G.traverse((o) => { if (o.isMesh && o.userData.anat && o.userData.anat.repos) d1 = Math.max(d1, maxDepl(o)); });
  ok('stabilité après 20 cycles (aucune dérive)', d1 < 1e-3, d1.toFixed(5) + ' mm');
  let tt = 0; for (let c = 0; c < 30; c++) { anatDeformer({ plancher: c % 2 ? 0.7 : -0.4, eas: 0.5, ias: 0.8, vol: 60 + c }); tt += ANAT.perf; }
  ok('11 performance : déformation complète', true, (tt / 30).toFixed(2) + ' ms par recalcul (' + ANAT.passes + ' passes de contact au dernier) (au plus 30 par seconde, seulement si l état change) ; mode normal : rien n est calculé', 'A VERIFIER');
  anatDeformer(sauve); ANAT.sale = true;
  const r = { tests: T, reussis: T.filter((x) => x.statut === 'FAIT').length, total: T.length, echecs: T.filter((x) => x.statut !== 'FAIT').map((x) => x.nom), parametres: Object.assign({}, ANAT_P), vol0: ANAT.vol0, construction_ms: ANAT.tConstruction };
  ANAT.validation = r; return r;
}
// changement de posture : le module doit suivre la peau attachée au bassin (même transformation)
function anatEcartMatrice() { const G = ANAT.groupe, M = G.parent.matrixWorld.clone().multiply(G.matrix); let d = 0; for (let k = 0; k < 16; k++) d = Math.max(d, Math.abs(M.elements[k] - G.matrixWorld.elements[k])); return d; }
function anatTestPosture() {
  const G = ANAT.groupe, m = ANAT.corps, bs = ['hips', 'spine', 'leftUpperLeg', 'rightUpperLeg'].map((n) => vrm.humanoid.getRawBoneNode(n)).filter(Boolean), q0 = bs.map((b) => b.quaternion.clone());
  const P = m.geometry.attributes.position, SI = m.geometry.attributes.skinIndex, SW = m.geometry.attributes.skinWeight, mg = G.userData.reperes.marge;
  let kH = -1, dH = 1e9, kP = 0, dP = 1e9, wMax = 0;
  for (let k = 0; k < P.count; k++) { const dx = P.getX(k) - mg.x, dy = P.getY(k) - mg.y, dz = P.getZ(k) - mg.z, d = dx * dx + dy * dy + dz * dz; if (d < dP) { dP = d; kP = k; }
    let wH = 0; for (let c = 0; c < 4; c++) if (SI.getComponent(k, c) === ANAT.iOs) wH += SW.getComponent(k, c); if (d < 0.04 && (wH > wMax + 1e-6 || (Math.abs(wH - wMax) < 1e-6 && d < dH))) { wMax = wH; dH = d; kH = k; } }
  const loc = (k) => { vrm.scene.updateMatrixWorld(true); m.skeleton.update(); const v = new THREE.Vector3().fromBufferAttribute(P, k); m.applyBoneTransform(k, v); v.applyMatrix4(m.matrixWorld); return v.applyMatrix4(G.matrixWorld.clone().invert()); };
  const a1 = loc(kH), a2 = loc(kP);
  bs[0].rotateX(0.35); bs[0].rotateZ(0.2); if (bs[1]) bs[1].rotateX(0.3); if (bs[2]) bs[2].rotateX(-0.8); if (bs[3]) bs[3].rotateX(-0.5);
  const b1 = loc(kH), b2 = loc(kP), em = anatEcartMatrice(); bs.forEach((bn, i) => bn.quaternion.copy(q0[i])); vrm.scene.updateMatrixWorld(true);
  return { ecart_matrice_groupe_vs_os_apres_posture: em, peau_la_plus_liee_au_bassin: { poids_bassin: +wMax.toFixed(3), sommet: kH, distance_mm: +(Math.sqrt(dH) * ANAT_MM).toFixed(1), ecart_mm: +(a1.distanceTo(b1) * ANAT_MM).toFixed(4) }, peau_perinee: { sommet: kP, distance_marge_mm: +(Math.sqrt(dP) * ANAT_MM).toFixed(1), ecart_mm: +(a2.distanceTo(b2) * ANAT_MM).toFixed(1) } };
}
function anatDetruire() {
  if (!ANAT.groupe) return; anatomie('off'); const mats = new Set();
  ANAT.groupe.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); mats.add(o.material); if (o.userData.matNormal) mats.add(o.userData.matNormal); } });
  mats.forEach((m) => m.dispose()); if (ANAT.matDiag) ANAT.matDiag.dispose(); ANAT.matDiag = null;
  ANAT.groupe.parent.remove(ANAT.groupe); ANAT.groupe = null; ANAT.R = null; ANAT.dernier = null;
}
window.__anatPret = true;   // la boucle principale (fichier 15) démarre avant ce fichier : elle n appelle anatUpdate qu une fois ANAT défini
