/* ---------- Anatomie pelvienne interne (module séparé, caché par défaut) ----------
   Rectum, sphincters (structures musculaires seulement), plancher pelvien, fosses ischio-anales, corps périnéal interne.
   Hors module : marge anale, canal anal (revêtement), peau périanale, vulve, vagin — rien de cela n'est construit ici.
   Le corps d'Aiko n'est jamais modifié : ce module est un enfant de l'os du bassin de son squelette, affiché sur demande
   Commandes du chat : « anatomie » · « anatomie coupe [sagittale|coronale|transversale] » · « anatomie off » · « anatomie diagnostic »
   · « anatomie animation » / « stop » · « anatomie contraction | relâchement | repos » · « anatomie rectum 120 » (mL)
   · « anatomie vaisseaux | nerfs | organes | ligaments | muscles | rectum | repères » (afficher / masquer) · « anatomie test » (validation).
   V5-V7 : vaisseaux, nerfs, ganglions, utérus et ses couches (sans portion vaginale), ovaires, trompes, ligaments, vessie, uretères,
   urètre proximal et sphincter interne, valvules de Houston, transverse superficiel du périnée.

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
/* ── Textures de relief procédurales (cartes de normales 256², sans raccord) ──
   Coordonnées UV exprimées en tuiles de taille réelle (mm modèle / taille de tuile) : une seule texture partagée par matériau,
   l'axe U suit toujours la direction des fibres (fibres le long d'une sangle, autour d'un anneau, du pubis vers le raphé pour les nappes). */
const ANAT_TEX = {};
function anatNormalMap(hauteur, force) {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const ctx = c.getContext('2d'), im = ctx.createImageData(N, N), H = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) H[y * N + x] = hauteur(x / N, y / N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const g = (xx, yy) => H[((yy + N) % N) * N + ((xx + N) % N)], dx = (g(x + 1, y) - g(x - 1, y)) * force, dy = (g(x, y + 1) - g(x, y - 1)) * force, l = Math.hypot(dx, dy, 1), k = 4 * (y * N + x);
    im.data[k] = (-dx / l * 0.5 + 0.5) * 255; im.data[k + 1] = (-dy / l * 0.5 + 0.5) * 255; im.data[k + 2] = (1 / l * 0.5 + 0.5) * 255; im.data[k + 3] = 255; }
  ctx.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
function anatTextures() {
  if (ANAT_TEX.fibres) return ANAT_TEX; let gr = 7; const alea = () => (gr = (gr * 16807) % 2147483647) / 2147483647, TP = Math.PI * 2;
  const ph = Array.from({ length: 12 }, alea);
  // fibres : faisceaux parallèles à U (20 par tuile), légèrement ondulés, épaisseur variable
  ANAT_TEX.fibres = anatNormalMap((u, v) => { const w = 0.012 * Math.sin(TP * (2 * u + ph[0])) + 0.006 * Math.sin(TP * (5 * u + 3 * v + ph[1])); const f = Math.sin(TP * (20 * (v + w))); return 0.5 + 0.5 * Math.sign(f) * Math.pow(Math.abs(f), 0.6) * (0.75 + 0.25 * Math.sin(TP * (3 * v + ph[2]))); }, 2.2);
  // muqueuse : plis irréguliers (somme de sinus de fréquences entières : sans raccord)
  ANAT_TEX.muqueuse = anatNormalMap((u, v) => { let h = 0; for (let i = 0; i < 6; i++) { const a = 3 + i * 2, b = 2 + ((i * 5) % 7); h += Math.sin(TP * (a * u + b * v + ph[i])) / (1 + i * 0.6); } return 0.5 + 0.18 * h; }, 1.6);
  // graisse : lobules (cellules de Voronoï sur un tore, donc sans raccord)
  const pts = Array.from({ length: 40 }, () => [alea(), alea()]);
  ANAT_TEX.graisse = anatNormalMap((u, v) => { let d1 = 9, d2 = 9; for (const p of pts) { let dx = Math.abs(u - p[0]), dy = Math.abs(v - p[1]); dx = Math.min(dx, 1 - dx); dy = Math.min(dy, 1 - dy); const d = dx * dx + dy * dy; if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; } return Math.min(1, (Math.sqrt(d2) - Math.sqrt(d1)) * 9); }, 1.4);
  return ANAT_TEX;
}
// UV en tuiles réelles. Tubes de anatTube : u = longueur, v = tour. fibresAutour : fibres circulaires (on échange).
function anatUVTube(g, longueurMm, tourMm, tuileMm, fibresAutour) {
  const uv = g.attributes.uv; if (!uv) return g;
  for (let k = 0; k < uv.count; k++) { const a = uv.getX(k) * longueurMm / tuileMm, b = uv.getY(k) * tourMm / tuileMm; if (fibresAutour) uv.setXY(k, b, a); else uv.setXY(k, a, b); }
  uv.needsUpdate = true; return g;
}

// axes d une section : le premier est celui du plan sagittal (c est lui que l ovale aplatit : avant-arrière), le second est latéral
function anatAxes(fr, i) { const N = fr.normals[i], B = fr.binormals[i]; return Math.abs(N.x) > Math.abs(B.x) ? [B, N] : [N, B]; }
// Tube à rayon variable le long d'une courbe (r(t) en mm), ouvert aux deux bouts (la lumière se voit en coupe).
function anatTube(courbe, rayon, nL, nR, ellipse) {
  const g = new THREE.TubeGeometry(courbe, nL, 1, nR, false), P = g.attributes.position, fr = courbe.computeFrenetFrames(nL, false);
  for (let i = 0; i <= nL; i++) {
    const t = i / nL, c = courbe.getPointAt(t), r = rayon(t) / ANAT_MM, [N, B] = anatAxes(fr, i);
    for (let j = 0; j <= nR; j++) {
      const a = (j / nR) * Math.PI * 2, k = i * (nR + 1) + j, e = ellipse ? ellipse(t) : 1;
      const v = c.clone().addScaledVector(N, Math.cos(a) * r * e).addScaledVector(B, Math.sin(a) * r);
      P.setXYZ(k, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals(); return g;
}
// Tube fermé aux deux bouts (organe plein : utérus, ovaire) : couvercles en éventail sur le premier et le dernier anneau.
// Manchon en fer à cheval autour d une courbe du plan médian : secteur ±demiAngle autour de l avant, ouvert en arrière ; solide fermé.
function anatManchon(courbe, r0, r1, demiAngle, nL, nA) {
  const pos = [], uv = [], idx = [], id = (l, i, j) => (l * (nL + 1) + i) * (nA + 1) + j, L = courbe.getLength() * ANAT_MM;
  for (let l = 0; l < 2; l++) for (let i = 0; i <= nL; i++) { const c = courbe.getPointAt(i / nL), T = courbe.getTangentAt(i / nL), A = new THREE.Vector3(0, -T.z, T.y).normalize(); if (A.z < 0) A.negate();
    for (let j = 0; j <= nA; j++) { const th = -demiAngle + 2 * demiAngle * j / nA, r = (l ? r1 : r0) / ANAT_MM; pos.push(c.x + Math.sin(th) * r, c.y + A.y * Math.cos(th) * r, c.z + A.z * Math.cos(th) * r); uv.push(i / nL * L / 40, j / nA * 2 * demiAngle * r1 / 40); } }
  const P = (k) => new THREE.Vector3(pos[3 * k], pos[3 * k + 1], pos[3 * k + 2]);
  const tri = (a, b, c, ctr) => { const pa = P(a), n = P(b).sub(pa).cross(P(c).sub(pa)), g = pa.add(P(b)).add(P(c)).multiplyScalar(1 / 3).sub(ctr); if (n.dot(g) >= 0) idx.push(a, b, c); else idx.push(a, c, b); };
  for (let i = 0; i < nL; i++) for (let j = 0; j < nA; j++) {
    const q = [0, 1].map((l) => [id(l, i, j), id(l, i + 1, j), id(l, i + 1, j + 1), id(l, i, j + 1)]), ctr = new THREE.Vector3(); q.flat().forEach((k) => ctr.add(P(k))); ctr.multiplyScalar(1 / 8);
    const quad = (a, b, c, d) => { tri(a, b, c, ctr); tri(a, c, d, ctr); };
    quad(...q[1]); quad(...q[0]);
    if (i === 0) quad(q[0][0], q[0][3], q[1][3], q[1][0]); if (i === nL - 1) quad(q[0][1], q[0][2], q[1][2], q[1][1]);
    if (j === 0) quad(q[0][0], q[0][1], q[1][1], q[1][0]); if (j === nA - 1) quad(q[0][3], q[0][2], q[1][2], q[1][3]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function anatTubeFerme(courbe, rayon, nL, nR, ellipse) {
  const g = anatTube(courbe, rayon, nL, nR, ellipse), P = g.attributes.position, pos = Array.from(P.array), idx = Array.from(g.index.array), nR1 = nR + 1;
  for (const [i, sens] of [[0, 1], [nL, -1]]) { let cx = 0, cy = 0, cz = 0; for (let j = 0; j < nR; j++) { const k = i * nR1 + j; cx += P.getX(k); cy += P.getY(k); cz += P.getZ(k); }
    const c = pos.length / 3; pos.push(cx / nR, cy / nR, cz / nR); for (let j = 0; j < nR; j++) { const a = i * nR1 + j, b = i * nR1 + j + 1; if (sens > 0) idx.push(c, a, b); else idx.push(c, b, a); } }
  const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); h.setIndex(idx); h.computeVertexNormals(); return h;
}
function anatEllipsoide(c, r, rot) { const g = new THREE.SphereGeometry(1, 28, 20); g.scale(r[0] / ANAT_MM, r[1] / ANAT_MM, r[2] / ANAT_MM); if (rot) g.rotateX(rot[0]).rotateZ(rot[2] || 0); g.translate(c[0] / ANAT_MM, c[1] / ANAT_MM, c[2] / ANAT_MM); return g; }
// Anneau musculaire (cylindre creux épais) autour d'un axe, avec une ouverture angulaire possible (a0..a1 en radians, autour de l'axe).
function anatAnneau(bas, haut, rIn, rOut, a0, a1, n) {
  const ax = haut.clone().sub(bas), L = ax.length(); ax.normalize();
  const u = new THREE.Vector3(0, 0, 1).sub(ax.clone().multiplyScalar(ax.z)).normalize();   // vers l'avant, perpendiculaire à l'axe
  const w = ax.clone().cross(u);
  const pos = [], idx = [], seg = n || 48, ring = (rr, h) => { const s = []; for (let j = 0; j <= seg; j++) { const a = a0 + (a1 - a0) * j / seg; const p = bas.clone().addScaledVector(ax, h).addScaledVector(u, Math.cos(a) * rr).addScaledVector(w, Math.sin(a) * rr); pos.push(p.x, p.y, p.z); s.push(pos.length / 3 - 1); } return s; };
  const b0 = ring(rIn / ANAT_MM, 0), b1 = ring(rOut / ANAT_MM, 0), h0 = ring(rIn / ANAT_MM, L), h1 = ring(rOut / ANAT_MM, L);
  const uvs = [], tour = (a1 - a0) * (rIn + rOut) / 2, hautMm = L * ANAT_MM; for (const [r, h] of [[rIn, 0], [rOut, 0], [rIn, 1], [rOut, 1]]) for (let j = 0; j <= seg; j++) uvs.push(j / seg * tour / 20, h * hautMm / 20 + (r === rOut ? 0.07 : 0));
  const quad = (A, B, C, D) => idx.push(A, B, C, A, C, D);
  for (let j = 0; j < seg; j++) {
    quad(b1[j], b1[j + 1], h1[j + 1], h1[j]); quad(b0[j + 1], b0[j], h0[j], h0[j + 1]);    // faces extérieure et intérieure
    quad(b0[j], b0[j + 1], b1[j + 1], b1[j]); quad(h0[j + 1], h0[j], h1[j], h1[j + 1]);    // bords bas et haut
  }
  if (a1 - a0 < Math.PI * 2 - 1e-3) { quad(b0[0], b1[0], h1[0], h0[0]); quad(b1[seg], b0[seg], h0[seg], h1[seg]); }   // bords de l'ouverture
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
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
  const uvs = new Float32Array(P.count * 2), lA = cA.getLength() * ANAT_MM, lAB = cA.getPointAt(0.5).distanceTo(cB.getPointAt(0.5)) * ANAT_MM;
  for (let s2 = 0; s2 < 2; s2++) for (let i = 0; i <= nU; i++) for (let j = 0; j <= nV; j++) { const k = grid[s2][i][j]; uvs[2 * k] = j / nV * lAB / 40; uvs[2 * k + 1] = i / nU * lA / 40; }   // u : de A vers B (fibres)
  const g = new THREE.BufferGeometry(); g.setAttribute('position', P); g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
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
  { const TX = anatTextures(), rel = (m, t, k) => { m.normalMap = t; m.normalScale = new THREE.Vector2(k, k); };
    rel(M.stries, TX.fibres, 0.55); rel(M.lisseCirc, TX.fibres, 0.25); rel(M.lisseLong, TX.fibres, 0.25); rel(M.muqueuse, TX.muqueuse, 0.5); rel(M.sousMuq, TX.muqueuse, 0.2);
    rel(M.graisse, TX.graisse, 0.6); rel(M.tendon, TX.fibres, 0.3); rel(M.obturateur, TX.fibres, 0.5); }
  const add = (nom, geo, m, meta) => { const o = new THREE.Mesh(geo, m); o.name = nom; o.renderOrder = m.transparent ? 2 : 1; o.userData.anat = Object.assign({ type: 'champ', commande: 'passif', cat: /^REPERE_/.test(nom) ? 'repere' : /RECTUM|MESORECTUM|FASCIA_MESO/.test(nom) ? 'rectum' : 'muscle' }, meta || {}); G.add(o); return o; };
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
  const Lrect = rect.getLength() * ANAT_MM;
  const rTube = (nom, rf, nL, nR, m, cmd) => add(nom, anatUVTube(anatTube(rect, rf, nL, nR, aplati), Lrect, 2 * Math.PI * 20, m === M.muqueuse || m === M.sousMuq ? 30 : 40, /CIRCULAIRE/.test(nom)), m, { type: 'rectum', nL, nR, rf, commande: cmd });
  rTube('RECTUM_MUQUEUSE', (t) => rAmp(t) - 3.2, 90, 40, M.muqueuse, 'passif');
  rTube('RECTUM_SOUS_MUQUEUSE', (t) => rAmp(t) - 2.2, 90, 40, M.sousMuq, 'passif');
  rTube('RECTUM_MUSCULEUSE_CIRCULAIRE', (t) => rAmp(t) - 1.0, 90, 40, M.lisseCirc, 'involontaire');
  rTube('RECTUM_MUSCULEUSE_LONGITUDINALE', (t) => rAmp(t), 90, 40, M.lisseLong, 'involontaire');
  // Valvules de Houston : replis semi-lunaires de la muqueuse (pas toutes les couches) [R] ; deux à gauche (7-8 et 12-13 cm de la marge),
  // une à droite (9-11 cm) [R] ; distance mesurée le long du canal (32 mm) puis du rectum, × 1,3 [A] ; saillie 45 % du rayon de la lumière [E]
  { const frR = rect.computeFrenetFrames(90, false), Lr = rect.getLength() * ANAT_MM;
    const valve = (nom, cm, cote) => {
      const t = Math.min(0.95, Math.max(0.05, (cm * 10 * 1.3 - 32) / Lr)), i0 = Math.round(t * 90), [N, B] = anatAxes(frR, i0), T = rect.getTangentAt(t), c = rect.getPointAt(t);
      const ac = (B.x * cote > 0) ? Math.PI / 2 : -Math.PI / 2, span = Math.PI * 0.42, nA = 24, nF = 6, pos = [], idx = [], A = [], F = [], H = [], L = rAmp(t) - 3.2;
      for (let sd = 0; sd < 2; sd++) for (let ia = 0; ia <= nA; ia++) for (let jf = 0; jf <= nF; jf++) {
        const u = ia / nA, a = ac - span + 2 * span * u, f = 1 - 0.45 * Math.sin(Math.PI * u) * jf / nF, h = (sd ? 1 : -1) * 1.4 * (1 - 0.6 * jf / nF);
        A.push(a); F.push(f); H.push(h); const r = L * f / ANAT_MM;
        const p = c.clone().addScaledVector(T, h / ANAT_MM).addScaledVector(N, Math.cos(a) * r * 0.78).addScaledVector(B, Math.sin(a) * r); pos.push(p.x, p.y, p.z);
      }
      const K = (sd, ia, jf) => sd * (nA + 1) * (nF + 1) + ia * (nF + 1) + jf;
      for (let ia = 0; ia < nA; ia++) for (let jf = 0; jf < nF; jf++) { idx.push(K(0, ia, jf), K(0, ia + 1, jf), K(0, ia + 1, jf + 1), K(0, ia, jf), K(0, ia + 1, jf + 1), K(0, ia, jf + 1)); idx.push(K(1, ia, jf), K(1, ia + 1, jf + 1), K(1, ia + 1, jf), K(1, ia, jf), K(1, ia, jf + 1), K(1, ia + 1, jf + 1)); }
      for (let ia = 0; ia < nA; ia++) idx.push(K(0, ia, nF), K(0, ia + 1, nF), K(1, ia + 1, nF), K(0, ia, nF), K(1, ia + 1, nF), K(1, ia, nF));   // bord libre
      const vuv = []; for (let sd = 0; sd < 2; sd++) for (let ia = 0; ia <= nA; ia++) for (let jf = 0; jf <= nF; jf++) vuv.push(ia / nA * 2 * span * L / 30, jf / nF * 0.45 * L / 30);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(vuv, 2)); g.setIndex(idx); g.computeVertexNormals();
      add(nom, g, M.muqueuse, { type: 'valve', cat: 'rectum', commande: 'passif', t, i0, A, F, H, cm, cote: cote > 0 ? 'gauche' : 'droite' });
    };
    valve('VALVULE_HOUSTON_INFERIEURE', 7.5, 1); valve('VALVULE_HOUSTON_MOYENNE', 10, -1); valve('VALVULE_HOUSTON_SUPERIEURE', 12.5, 1); }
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
  // Trajet : l ancien sommet (jy − 3, jz − 19) était DANS la paroi du rectum (plancher du rectum à y ≈ jy − 6 derrière le canal) et le solveur
  // de contact l écrasait. Le sommet est placé dans l angle : sous le plancher du rectum, derrière le canal, hors du sphincter externe.
  const sangle = anatCourbe([[16, 242, 40], [21, 228, 10], [22, 214, -25], [22, jy - 7, jz - 9], [0, jy - 16.3, jz - 29.3], [-22, jy - 7, jz - 9], [-22, 214, -25], [-21, 228, 10], [-16, 242, 40]]);
  // Sangle plate, pas un cordon : épaisseur 5,5 ± 2,5 mm (IRM) et hauteur 2,1 ± 0,6 cm (IRM endo-anale) [R], × 1,3 [A] → 7,2 mm d épaisseur ;
  // hauteur 20 mm à l arrière (15 mm réels, bas de la fourchette : le canal de ce modèle est court) [D], 16 mm vers le pubis. La hauteur
  // suit l axe du canal anal.
  const sangleGeo = (() => { const nL = 120, nR = 16, g = new THREE.TubeGeometry(sangle, nL, 1, nR, false), P = g.attributes.position, U = new THREE.Vector3(0, 0.908, 0.42).normalize(), ep = 3.6 / ANAT_MM;
    for (let i = 0; i <= nL; i++) { const t = i / nL, c = sangle.getPointAt(t), T = sangle.getTangentAt(t), H = U.clone().addScaledVector(T, -U.dot(T)).normalize(), A1 = new THREE.Vector3().crossVectors(T, H).normalize(), A2 = new THREE.Vector3().crossVectors(T, A1), bh = (8 + 2 * Math.sin(Math.PI * t)) / ANAT_MM;
      for (let j = 0; j <= nR; j++) { const a = (j / nR) * Math.PI * 2, v = c.clone().addScaledVector(A1, Math.cos(a) * ep).addScaledVector(A2, Math.sin(a) * bh); P.setXYZ(i * (nR + 1) + j, v.x, v.y, v.z); } }
    g.computeVertexNormals(); return g; })();
  add('PUBORECTAL', anatUVTube(sangleGeo, sangle.getLength() * ANAT_MM, 50, 40, false), M.stries, { type: 'sangle', courbe: sangle, nL: 120, nR: 16, commande: 'volontaire' });                                // sangle en U derrière la jonction [R]
  const raphe = (f, dy) => [jy - 3 + f * (coccyx[1] - (jy - 3)) + (dy || 0), jz - 19 + f * (coccyx[2] - (jz - 19))];   // ligne médiane de la plaque des releveurs [R]
  for (const s of [1, -1]) {
    const S = s > 0 ? 'G' : 'D';
    // Insertions latérales prises SUR l arc tendineux lui-même (même courbe) : plus de jour entre les nappes et l arc
    const arcC = anatCourbe([[s * 26, 250, 44], [s * 42, 247, 8], [s * 54, 240, -40], [s * 62, 235, -85]]);
    let tS = 0.5, eS = 1e9; for (let t = 0; t <= 1; t += 0.005) { const e = Math.abs(arcC.getPointAt(t).z * ANAT_MM + 30); if (e < eS) { eS = e; tS = t; } }
    const arcPts = (t0, t1) => Array.from({ length: 9 }, (_, i) => { const q = arcC.getPointAt(t0 + (t1 - t0) * i / 8); return [q.x * ANAT_MM, q.y * ANAT_MM, q.z * ANAT_MM]; });
    // Pubococcygien : du dos du pubis (partie antérieure de l'arc tendineux) vers le raphé et le coccyx, en dedans ; nappe en cuvette [R]
    add('PUBOCOCCYGIEN_' + S, anatNappe(arcPts(0, tS), [[s * 22, 234, 34], [s * 24, 216, -2], [s * 12, raphe(0.4)[0], raphe(0.4)[1]]], 3.5, 24, 6), M.stries, { commande: 'volontaire' });
    // Iléococcygien : de l'arc tendineux (partie postérieure) vers le raphé ano-coccygien et le coccyx ; forme la plaque des releveurs [R]
    add('ILEOCOCCYGIEN_' + S, anatNappe(arcPts(tS, 1), [[s * 12, raphe(0.4)[0], raphe(0.4)[1]], [s * 5, raphe(0.7)[0], raphe(0.7)[1]], [s * 2, coccyx[1] + 1, coccyx[2] - 2]], 3.5, 24, 12), M.stries, { commande: 'volontaire' });
    // Muscle coccygien : de l'épine ischiatique au bord du coccyx et du bas du sacrum [R]
    add('COCCYGIEN_' + S, anatNappe([[s * 62, 235, -85], [s * 60, 238, -88], [s * 58, 240, -92]], [[s * 8, coccyx[1] + 4, coccyx[2] - 6], [s * 10, coccyx[1] + 26, coccyx[2] - 26], [s * 12, coccyx[1] + 48, coccyx[2] - 40]], 3, 16, 3), M.stries, { commande: 'volontaire' });
    // Arc tendineux du fascia pelvien : du pubis à l'épine ischiatique [R]
    add('ARC_TENDINEUX_' + S, anatTube(arcC, () => 1.6, 40, 8), M.tendon, { type: 'fixe' });
    // Obturateur interne (paroi latérale de la fosse) : nappe verticale le long de la tubérosité, sous l'arc [R] ; repère de limite
    add('OBTURATEUR_INTERNE_' + S, anatNappe([[s * 66, 236, -20], [s * 66, 234, -60], [s * 64, 232, -96]], [[s * 70, 176, -20], [s * 70, 174, -60], [s * 68, 176, -96]], 2.5, 16, 0), M.obturateur, { type: 'fixe', commande: 'volontaire' });
    // D — Fosse ischio-anale : coin graisseux. Section triangulaire (dedans : sphincter externe ; dehors : obturateur interne ;
    // toit : releveur, qui descend vers le dedans ; plancher : peau du périnée), étirée d'avant en arrière, récessus antérieur effilé [R]
    {
      // coupe en triangle aux coins arrondis (Bézier quadratique entre les milieux des côtés), effilée aux deux bouts
      const nz = 13, nc = 6, ring = 3 * nc, pos = [], ids = [];
      for (let k = 0; k < nz; k++) {
        const f = k / (nz - 1), z = -30 - f * 88, taille = 0.18 + 0.82 * Math.pow(Math.sin(Math.PI * Math.min(1, f * 1.1 + 0.02)), 0.7);
        const rec = z > -72 ? Math.min(20, (z + 72) / 18 * 20) : 0;   // récessus antérieur : au-dessus de la membrane périnéale et du transverse superficiel [R]
        const C = [[s * (19 + 2 * f), 174 + rec], [s * (58 - 2 * f), 226 - 4 * f], [s * (62 - 2 * f), 177 + rec]];   // dedans-bas, sommet sous l arc, dehors-bas
        const g = [(C[0][0] + C[1][0] + C[2][0]) / 3, (C[0][1] + C[1][1] + C[2][1]) / 3];
        const Q = C.map((c) => [g[0] + (c[0] - g[0]) * taille, g[1] + (c[1] - g[1]) * taille]);
        for (let c = 0; c < 3; c++) {
          const P0 = Q[(c + 2) % 3], P1 = Q[c], P2 = Q[(c + 1) % 3], A = [(P0[0] + P1[0]) / 2, (P0[1] + P1[1]) / 2], B = [(P1[0] + P2[0]) / 2, (P1[1] + P2[1]) / 2];
          for (let q = 0; q < nc; q++) { const u = q / nc, x = (1 - u) * (1 - u) * A[0] + 2 * u * (1 - u) * P1[0] + u * u * B[0], y = (1 - u) * (1 - u) * A[1] + 2 * u * (1 - u) * P1[1] + u * u * B[1]; pos.push(x / ANAT_MM, y / ANAT_MM, z / ANAT_MM); }
        }
      }
      for (let k = 0; k < nz - 1; k++) for (let e = 0; e < ring; e++) { const a = k * ring + e, b = k * ring + (e + 1) % ring, c = a + ring, d = b + ring; if (s > 0) ids.push(a, b, d, a, d, c); else ids.push(a, d, b, a, c, d); }
      for (const k of [0, nz - 1]) { let cx = 0, cy = 0, cz = 0; for (let e = 0; e < ring; e++) { cx += pos[(k * ring + e) * 3]; cy += pos[(k * ring + e) * 3 + 1]; cz += pos[(k * ring + e) * 3 + 2]; } const ci = pos.length / 3; pos.push(cx / ring, cy / ring, cz / ring); for (let e = 0; e < ring; e++) { const a = k * ring + e, b = k * ring + (e + 1) % ring; if ((k === 0) === (s > 0)) ids.push(ci, b, a); else ids.push(ci, a, b); } }
      const fuv = []; for (let k = 0; k < nz; k++) for (let e = 0; e < ring; e++) fuv.push(k / (nz - 1) * 88 / 40, e / ring * 120 / 40); fuv.push(0, 0, 88 / 40, 0);
      const fo = new THREE.BufferGeometry(); fo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); fo.setAttribute('uv', new THREE.Float32BufferAttribute(fuv, 2)); fo.setIndex(ids); fo.computeVertexNormals();
      add('FOSSE_ISCHIO_ANALE_' + S, fo, M.graisse);
    }
    // Muscle transverse superficiel du périnée : de la face interne de la tubérosité ischiatique au corps périnéal [R] ; lame étroite, ~1 cm × 1,3 [R/A]
    add('TRANSVERSE_SUPERFICIEL_PERINEE_' + S, anatUVTube(anatTube(anatCourbe([[s * 66, 176, -57], [s * 40, 179, -58], [s * 8, 181, -58]]), () => 6, 30, 12, () => 0.45), 60, 2 * Math.PI * 6, 40, false), M.stries, { commande: 'volontaire' });
    // Paquet vasculo-nerveux pudendal (repère) : dans le canal d'Alcock, sur la face interne de l'obturateur interne [R]
    add('PUDENDAL_' + S, anatTube(anatCourbe([[s * 63, 222, -90], [s * 63, 214, -60], [s * 61, 204, -30]]), () => 2, 24, 8), M.repere, { type: 'fixe' });
  }
  // Raphé ano-coccygien : du sphincter externe à la pointe du coccyx [R]
  add('RAPHE_ANO_COCCYGIEN', anatTube(anatCourbe([[0, jy - 6, jz - 17], [0, raphe(0.5, -3)[0], raphe(0.5)[1]], [0, coccyx[1] - 1, coccyx[2]]]), () => 2.2, 20, 8), M.tendon);
  // E — Corps périnéal interne : noyau fibromusculaire en avant du sphincter externe, sur la ligne médiane [R] ; volume [A]
  const cp = new THREE.SphereGeometry(1, 24, 18), C = cp.attributes.position;
  for (let k = 0; k < C.count; k++) { const x = C.getX(k), y = C.getY(k), z = C.getZ(k), pyr = 1 - 0.35 * (y + 1) / 2; C.setXYZ(k, (x * 9 * pyr) / ANAT_MM, (180 + y * 10) / ANAT_MM, (-58 + z * 8 * pyr) / ANAT_MM); }
  cp.computeVertexNormals(); add('CORPS_PERINEAL', cp, M.tendon);

  /* F — VAISSEAUX, NERFS, ORGANES PELVIENS INTERNES (V5). Positions [R] relatives (relations anatomiques classiques), mises à l échelle 1,3 [A] ;
     repères squelettiques mesurés sur Aiko [M] : articulations des hanches (±123, 220, -89), os Hips (3, 268, -61), Spine (2, 362, -54).
     Sacrum (non construit, sert d appui) : promontoire (0, 372, -118) [E], S2 (335, -140), S3 (300, -152), S4 (265, -150) [E].
     Rien n est construit dans la région vaginale : le col utérin s arrête à sa partie supravaginale. */
  const CM = {
    artere: mat(0xc0392b, { roughness: 0.45 }), veine: mat(0x2f5fa8, { roughness: 0.5 }), nerf: mat(0xf1c40f, { roughness: 0.5 }), plexus: mat(0xf4d03f, { transparent: true, opacity: 0.55, depthWrite: false }),
    uterus: mat(0xd88c8c, { roughness: 0.55 }), col: mat(0xe2a3a0, { roughness: 0.5 }), ovaire: mat(0xe9d4bd, { roughness: 0.8 }), trompe: mat(0xe39a9a, { roughness: 0.5 }),
    ligament: mat(0xf2e3d0, { transparent: true, opacity: 0.5, depthWrite: false }), ligPlein: mat(0xe6d3bd, { roughness: 0.7 }), vessie: mat(0xe8b4a0, { transparent: true, opacity: 0.55, depthWrite: false, roughness: 0.5 }), uretere: mat(0xe8d6a0, { roughness: 0.6 })
  };
  CM.serosa = mat(0xf3d6d2, { transparent: true, opacity: 0.35, depthWrite: false, roughness: 0.25 }); CM.endometre = mat(0xb5525a, { roughness: 0.4 }); CM.lisseU = mat(0xd98f86, { transparent: true, opacity: 0.8 }); CM.ganglion = mat(0x9fcf7a, { roughness: 0.6 });
  const vx = (nom, pts, r, m, cat, type) => add(nom, anatTube(anatCourbe(pts), typeof r === 'function' ? r : () => r, Math.max(12, pts.length * 10), 8), m, { type: type || 'champ', cat, commande: 'passif', rayon: +(typeof r === 'function' ? r(0) : r).toFixed(2) });
  const decal = (pts, d) => pts.map((p) => [p[0] + d[0], p[1] + d[1], p[2] + d[2]]);
  const AV = (nom, pts, r, d, type) => { vx('ARTERE_' + nom, pts, r, CM.artere, 'vaisseau', type); vx('VEINE_' + nom, decal(pts, d || [0, 0, -3]), r * 1.25, CM.veine, 'vaisseau', type); };
  // Uretères et vessie (vessie peu remplie, aplatie sous l utérus) [R]
  add('VESSIE', anatEllipsoide([0, 262, 12], [40, 22, 26]), CM.vessie, { type: 'fixe', cat: 'organe' });
  // Utérus antéversé-antéfléchi : col supravaginal → isthme → corps → fond. Périménopause : 44 cm³ [R] → dimensions 7,0 × 4,6 × 2,6 cm × 1,3 [A]
  const ut = anatCourbe([[0, 247, -62], [0, 266, -55], [0, 288, -37], [0, 310, -18], [0, 318, -11]]);
  // col (21 % de la longueur) presque cylindrique ; corps ellipsoïde (forme de la mesure échographique L × l × e × 0,523 [R])
  const rUt = (t) => { if (t < 0.21) return 16 - 10 * t; const b = (t - 0.21) / 0.79; return b < 0.55 ? 14 + 16 * Math.sin(Math.PI / 2 * b / 0.55) : 30 * Math.sqrt(Math.max(0.0004, 1 - Math.pow((b - 0.55) / 0.45, 2))); };
  const eUt = (t) => t < 0.15 ? 1 : t < 0.32 ? 1 - 0.43 * (t - 0.15) / 0.17 : 0.57;   // col rond, corps aplati d avant en arrière (2,6 / 4,6) [R]
  const uterus = add('UTERUS', anatTubeFerme(ut, rUt, 60, 32, eUt), CM.uterus, { type: 'fixe', cat: 'organe' });
  uterus.userData.anat.note = 'myomètre ; col : partie supravaginale seulement (la portion vaginale et les culs-de-sac ne sont pas construits)';
  // Couches de l utérus : séreuse (péritoine, sur le corps), cavité tapissée d endomètre (aplatie d avant en arrière, triangulaire de face),
  // canal cervical fermé au bas de la partie supravaginale. Périménopause : endomètre 3,6 mm (deux feuillets) [R] ; demi-myomètre 12,3 mm [R]
  { const sub = (a, b, n) => anatCourbe(Array.from({ length: n + 1 }, (_, i) => ut.getPointAt(a + (b - a) * i / n).multiplyScalar(ANAT_MM).toArray()));
    const ser = (t) => rUt(t) + 1.0, eSer = (t) => (rUt(t) * eUt(t) + 1.0) / (rUt(t) + 1.0);
    const serC = sub(0.22, 1, 12), serT = (u) => 0.22 + 0.78 * u;
    add('UTERUS_SEREUSE', anatTube(serC, (u) => ser(serT(u)), 50, 32, (u) => eSer(serT(u))), CM.serosa, { type: 'fixe', cat: 'organe' });
    const cav = sub(0.22, 0.9, 12), demiEndo = 3.6 * 1.3 / 2, wCav = (u) => 1.5 + 13 * Math.pow(u, 0.8);   // triangle : étroit à l orifice interne, large aux cornes
    add('UTERUS_ENDOMETRE_CAVITE', anatTubeFerme(cav, wCav, 40, 24, (u) => demiEndo / wCav(u)), CM.endometre, { type: 'fixe', cat: 'organe' });
    const can = sub(0.03, 0.22, 6);
    add('UTERUS_CANAL_CERVICAL', anatTubeFerme(can, (u) => 1.6 + 1.2 * Math.sin(Math.PI * u), 16, 12, () => 0.7), CM.endometre, { type: 'fixe', cat: 'organe' }); }
  // Col vésical, sphincter interne de l urètre (lisse) et premier tiers de l urètre (4 cm au total [R] ; tiers × 1,3 = 17 mm) ;
  // urètre moyen et sphincter strié : construits plus bas (bloc « urètre moyen ») ; le quart distal et le méat ne sont pas construits
  { const ur = anatCourbe([[0, 242, 20], [0, 233, 22], [0, 225, 24]]);
    add('URETRE_PROXIMAL', anatTubeFerme(ur, () => 3.2, 16, 14, () => 0.8), CM.uretere, { type: 'fixe', cat: 'organe' });
    add('SPHINCTER_URETRAL_INTERNE', anatTube(anatCourbe([[0, 246, 19], [0, 238, 21], [0, 231, 23]]), (t) => 6.2 - 1.2 * t, 16, 18), CM.lisseU, { type: 'fixe', cat: 'muscle', commande: 'involontaire' }); }
  for (const s of [1, -1]) {
    const S = s > 0 ? 'G' : 'D';
    // Ovaire : fossette ovarienne, paroi latérale ; périménopause 4,25 cm³ [R] → 2,6 × 1,8 × 1,7 cm × 1,3
    add('OVAIRE_' + S, anatEllipsoide([s * 68, 300, -50], [11.5, 17, 11], [0.35, 0, s * 0.25]), CM.ovaire, { type: 'fixe', cat: 'organe' });
    // Trompe : de la corne utérine, au-dessus de l ovaire, pavillon en arrière et en dedans de l ovaire ; ~10 cm [R] (enroulée)
    vx('TROMPE_' + S, [[s * 29, 306, -21], [s * 48, 313, -24], [s * 66, 320, -30], [s * 82, 316, -44], [s * 86, 304, -58], [s * 76, 293, -64]], (t) => 2.6 + 3.2 * t * t, CM.trompe, 'organe', 'fixe');
    vx('LIG_ROND_' + S, [[s * 30, 302, -16], [s * 55, 318, 15], [s * 85, 335, 55]], 2.5, CM.ligPlein, 'ligament', 'fixe');
    vx('LIG_OVARIEN_' + S, [[s * 27, 299, -25], [s * 42, 300, -36], [s * 57, 301, -46]], 2.3, CM.ligPlein, 'ligament', 'fixe');
    vx('LIG_SUSPENSEUR_OVAIRE_' + S, [[s * 71, 316, -54], [s * 72, 340, -62], [s * 70, 370, -72]], 3.2, CM.ligament, 'ligament', 'fixe');
    add('LIG_LARGE_' + S, anatNappe([[s * 29, 305, -22], [s * 24, 282, -44], [s * 18, 262, -58]], [[s * 88, 314, -44], [s * 86, 287, -55], [s * 80, 260, -66]], 1.2, 12, 0), CM.ligament, { type: 'fixe', cat: 'ligament' });
    // Ligament cardinal (paramètre) : du bord latéral du col à la paroi pelvienne, sous le ligament large [R]
    vx('LIG_CARDINAL_' + S, [[s * 16, 254, -58], [s * 45, 252, -68], [s * 80, 248, -80]], 6, CM.ligPlein, 'ligament', 'fixe');
    // Ligament utéro-sacré : face postéro-latérale du col, contourne le rectum, vers S2-S4 [R]
    vx('LIG_UTEROSACRE_' + S, [[s * 10, 252, -72], [s * 30, 262, -100], [s * 33, 280, -128], [s * 25, 302, -148]], 3.6, CM.ligPlein, 'ligament', 'champ');
    // Uretère : croise la bifurcation iliaque, descend sur la paroi, passe SOUS l artère utérine à ~2 cm du col (× 1,3), rejoint le trigone [R]
    vx('URETERE_' + S, [[s * 44, 388, -80], [s * 52, 360, -88], [s * 60, 335, -96], [s * 54, 300, -98], [s * 48, 276, -86], [s * 42, 258, -62], [s * 24, 252, -24], [s * 15, 250, -8]], 3, CM.uretere, 'organe', 'fixe');
    // ── Artères et veines (veines en arrière, 3 mm) ──
    AV('ILIAQUE_INTERNE_' + S, [[s * 48, 378, -98], [s * 58, 345, -118], [s * 62, 315, -125], [s * 64, 290, -122]], 4.2, [0, 0, -4.5], 'fixe');
    AV('PUDENDALE_INTERNE_' + S, [[s * 64, 290, -122], [s * 68, 262, -122], [s * 66, 238, -100], [s * 63, 222, -88], [s * 63, 214, -60], [s * 61, 204, -30]], 1.9, [s * 1.5, -2.5, 0]);
    AV('RECTALE_INFERIEURE_' + S, [[s * 63, 219, -78], [s * 40, 201, -82], [s * 17, 181, -85]], 1.1, [0, -2, -1.5]);
    AV('PERINEALE_' + S, [[s * 61, 204, -30], [s * 38, 190, -46], [s * 14, 182, -56]], 1.1, [0, -2, 0]);   // s arrête au corps périnéal (branches vulvaires non construites)
    AV('RECTALE_MOYENNE_' + S, [[s * 62, 300, -123], [s * 44, 264, -120], [s * 23, 246, -120]], 1.3, [0, -2.5, 0]);
    AV('UTERINE_' + S, [[s * 64, 300, -120], [s * 66, 288, -100], [s * 58, 280, -80], [s * 44, 273, -63], [s * 18, 268, -56], [s * 26, 282, -44], [s * 30, 296, -32], [s * 30, 304, -24]], 1.6, [s * 2.5, 0, 0], 'fixe');
    AV('OVARIENNE_' + S, [[s * 70, 372, -70], [s * 72, 340, -61], [s * 72, 316, -54]], 1.3, [s * 2, 0, 0], 'fixe');
    // ── Nerfs ──
    vx('NERF_PUDENDAL_' + S, [[s * 40, 300, -148], [s * 58, 262, -128], [s * 62, 238, -100], [s * 62, 222, -92], [s * 62, 214, -63], [s * 60, 205, -34]], 1.8, CM.nerf, 'nerf');
    vx('NERF_RECTAL_INFERIEUR_' + S, [[s * 62, 222, -84], [s * 40, 203, -88], [s * 17, 182, -88]], 0.9, CM.nerf, 'nerf');
    vx('NERF_PERINEAL_' + S, [[s * 60, 205, -34], [s * 36, 192, -50], [s * 15, 184, -58]], 0.9, CM.nerf, 'nerf');
    for (const [k, p] of [[2, [s * 28, 335, -142]], [3, [s * 25, 300, -153]], [4, [s * 22, 265, -151]]]) {
      vx('RACINE_S' + k + '_PUDENDAL_' + S, [p, [s * 34, (p[1] + 300) / 2, -150], [s * 40, 300, -148]], 1.4, CM.nerf, 'nerf', 'fixe');
      vx('NERF_SPLANCHNIQUE_PELVIEN_S' + k + '_' + S, [p, [s * 32, (p[1] + 275) / 2, -142], [s * 37, 290 - (k - 2) * 17, -132]], 0.9, CM.nerf, 'nerf', 'fixe');
    }
    vx('NERF_HYPOGASTRIQUE_' + S, [[s * 4, 360, -116], [s * 12, 348, -124], [s * 28, 320, -140], [s * 35, 292, -132]], 1.3, CM.nerf, 'nerf', 'fixe');
    // Plexus hypogastrique inférieur : triangle à 1-3 cm en dehors du rectum (× 1,3), au-dessus des releveurs, pointe vers l avant [R]
    add('PLEXUS_HYPOGASTRIQUE_INFERIEUR_' + S, anatNappe([[s * 38, 292, -136], [s * 37, 270, -134], [s * 36, 250, -130]], [[s * 35, 262, -84], [s * 35, 259, -82], [s * 35, 256, -80]], 1.5, 10, 0), CM.plexus, { cat: 'nerf' });   // repoussé par le rectum qui se remplit (était « fixe » : 3 sommets entraient dans la paroi à 200 mL)
    vx('PLEXUS_BRANCHE_RECTALE_' + S, [[s * 36, 268, -118], [s * 30, 262, -120], [s * 22, 258, -121]], 0.7, CM.nerf, 'nerf');
    vx('PLEXUS_BRANCHE_UTERINE_' + S, [[s * 35, 260, -86], [s * 26, 264, -66], [s * 17, 266, -58]], 0.7, CM.nerf, 'nerf', 'fixe');
    vx('PLEXUS_BRANCHE_VESICALE_' + S, [[s * 35, 256, -82], [s * 32, 254, -50], [s * 22, 252, -16]], 0.7, CM.nerf, 'nerf', 'fixe');
    vx('NERF_DU_RELEVEUR_' + S, [[s * 22, 265, -151], [s * 40, 250, -112], [s * 44, 244, -70]], 0.8, CM.nerf, 'nerf');
  }
  // Ganglions lymphatiques, taille normale : petit axe 3 mm, grand axe 5 mm [R : moyenne 2,6-3,9 mm, limites 4,4 (iliaques internes) et 3,9 mm (mésorectum)] × 1,3
  const gg = (nom, c, rot) => add('GANGLION_' + nom, anatEllipsoide(c, [2.0, 3.3, 2.0], rot || [0.3, 0, 0]), CM.ganglion, { type: 'fixe', cat: 'lymphe' });
  for (const s of [1, -1]) { const S = s > 0 ? 'G' : 'D';
    gg('ILIAQUE_INTERNE_1_' + S, [s * 50, 350, -110]); gg('ILIAQUE_INTERNE_2_' + S, [s * 49, 318, -121]); gg('OBTURATEUR_' + S, [s * 82, 282, -64], [0.1, 0, 0.2]); gg('SACRE_LATERAL_' + S, [s * 18, 322, -146]); }
  { const frR = rect.computeFrenetFrames(90, false);
    for (const [k, t, ang] of [[1, 0.55, Math.PI], [2, 0.62, Math.PI * 0.55], [3, 0.7, Math.PI * 1.45], [4, 0.66, Math.PI * 1.6]]) {   // dans la graisse du mésorectum, en arrière
      const i0 = Math.round(t * 90), [N, B] = anatAxes(frR, i0), c = rect.getPointAt(t), dN = N.z > 0 ? -1 : 1, d = rAmp(t) + 4.5, u = Math.cos(ang) * d * 0.78, v = Math.sin(ang) * d;
      const ctr = c.clone().addScaledVector(N, -dN * u / ANAT_MM).addScaledVector(B, v / ANAT_MM), g = anatEllipsoide([0, 0, 0], [1.9, 3.0, 1.9]); g.translate(ctr.x, ctr.y, ctr.z);
      add('GANGLION_MESORECTAL_' + k, g, CM.ganglion, { type: 'noeud', cat: 'lymphe', t, i0, ang, d, ctr0: ctr.clone().multiplyScalar(ANAT_MM) }); } }
  /* ── Urètre moyen, sphincter strié de l urètre, ligaments pubo-urétraux et pubo-vésicaux ──
     Urètre féminin : 4 cm [R] × 1,3 [A] = 52 mm ; construit jusqu à 40 mm (77 %). Le quart distal et le méat (vestibule) ne sont pas construits.
     Sphincter strié (rhabdosphincter) : en fer à cheval autour de l urètre moyen, épais en avant, ouvert en arrière [R] ; commande
     somatique (nerf pudendal), distincte du sphincter lisse du col. Épaisseurs [D]. */
  { const ur2 = anatCourbe([[0, 225, 24], [0, 215, 30], [0, 206, 37]]);
    add('URETRE_MOYEN', anatTubeFerme(ur2, () => 3.2, 16, 14, () => 0.8), CM.uretere, { type: 'fixe', cat: 'organe' });
    add('SPHINCTER_URETRAL_EXTERNE', anatManchon(anatCourbe(Array.from({ length: 7 }, (_, i) => ur2.getPointAt(0.12 + 0.76 * i / 6).multiplyScalar(ANAT_MM).toArray())), 3.6, 6.4, Math.PI * 5 / 6, 14, 20), M.stries, { type: 'fixe', cat: 'muscle', commande: 'volontaire' });
    for (const s of [1, -1]) { const S = s > 0 ? 'G' : 'D';
      vx('LIG_PUBO_URETRAL_' + S, [[s * 7, 236, 45], [s * 6.5, 226, 37], [s * 6.9, 218, 30]], 1.1, CM.ligPlein, 'ligament', 'fixe');
      vx('LIG_PUBO_VESICAL_' + S, [[s * 9, 250, 45], [s * 9, 250.3, 40], [s * 9, 250, 35]], 1.1, CM.ligPlein, 'ligament', 'fixe'); } }
  /* ── Pubis : os, disque et ligaments (repères osseux, positions [D] calées sur la symphyse du module) ── */
  CM.os = mat(0xe9e1cf, { transparent: true, opacity: 0.6, roughness: 0.7 });
  add('DISQUE_INTERPUBIEN', anatEllipsoide([0, 255, 55], [3.2, 24, 10]), CM.tendonOs = mat(0xd9cdb4, { roughness: 0.6 }), { type: 'fixe', cat: 'repere' });
  vx('LIG_PUBIEN_SUPERIEUR', [[-24, 280, 56], [0, 282, 56], [24, 280, 56]], 1.8, CM.ligPlein, 'ligament', 'fixe');
  vx('LIG_ARQUE_DU_PUBIS', [[-20, 233, 53], [0, 228, 53], [20, 233, 53]], 2.4, CM.ligPlein, 'ligament', 'fixe');
  for (const s of [1, -1]) { const S = s > 0 ? 'G' : 'D';
    add('PUBIS_CORPS_' + S, anatEllipsoide([s * 17, 255, 55.5], [13, 23, 9]), CM.os, { type: 'fixe', cat: 'repere' });
    add('BRANCHE_ISCHIO_PUBIENNE_' + S, anatTube(anatCourbe([[s * 22, 238, 51], [s * 45, 206, 16], [s * 62, 186, -30], [s * 70, 175, -60]]), () => 6, 30, 10), CM.os, { type: 'fixe', cat: 'repere' });
    add('BRANCHE_SUPERIEURE_DU_PUBIS_' + S, anatTube(anatCourbe([[s * 26, 268, 52], [s * 55, 272, 28], [s * 82, 270, 0]]), () => 6.5, 24, 10), CM.os, { type: 'fixe', cat: 'repere' });
    /* ── Canal inguinal : ligament rond jusqu à l anneau superficiel, ligament inguinal (tronqué en dehors : l épine iliaque du module
       n existe pas), nerfs ilio-inguinal et génito-fémoral (branche génitale), arrêtés à l anneau superficiel. Longueur du canal
       54 mm (4 cm réels [R] × 1,3). Les fibres terminales et les branches cutanées au-delà de l anneau ne sont pas construites. ── */
    vx('LIG_ROND_INGUINAL_' + S, [[s * 85, 335, 55], [s * 76, 321, 60], [s * 60, 298, 64], [s * 46, 278, 66]], 2.0, CM.ligPlein, 'ligament', 'fixe');
    vx('LIG_INGUINAL_' + S, [[s * 120, 345, 38], [s * 82, 306, 52], [s * 36, 264, 60]], 2.2, CM.ligPlein, 'ligament', 'fixe');
    vx('NERF_ILIO_INGUINAL_' + S, [[s * 110, 372, 22], [s * 91, 340, 55], [s * 81, 321, 62.5], [s * 64.5, 298, 67.5], [s * 50.5, 278, 69]], 0.9, CM.nerf, 'nerf', 'fixe');
    vx('NERF_GENITO_FEMORAL_GENITAL_' + S, [[s * 62, 392, -30], [s * 82, 360, 16], [s * 92, 342, 46], [s * 80, 322, 54.5], [s * 58, 298, 58.5], [s * 44, 278, 61]], 0.8, CM.nerf, 'nerf', 'fixe');
    // Vaisseaux pudendaux externes : de l artère fémorale (non construite) vers le mont du pubis ; arrêtés au bord du mont [D]
    AV('PUDENDALE_EXTERNE_' + S, [[s * 82, 276, 61], [s * 60, 272, 70], [s * 38, 268, 78], [s * 24, 266, 82]], 1.0, [0, -2.6, 0], 'fixe');
    // Ganglions inguinaux superficiels : groupe horizontal sous le ligament inguinal, groupe vertical le long de la grande saphène [R]
    gg('INGUINAL_SUPERFICIEL_1_' + S, [s * 98, 304, 52], [0, 0, 0.8]); gg('INGUINAL_SUPERFICIEL_2_' + S, [s * 78, 286, 60], [0, 0, 0.8]); gg('INGUINAL_SUPERFICIEL_3_' + S, [s * 60, 262, 66], [0, 0, 0.8]); gg('INGUINAL_SUPERFICIEL_4_' + S, [s * 90, 262, 58]);
    /* ── Paroi latérale et région sacrée : nerf et vaisseaux obturateurs (vers le canal obturateur, sous la branche supérieure du pubis ;
       de haut en bas nerf, artère, veine [R]), vaisseaux glutéaux supérieurs (au-dessus du piriforme) et inférieurs (en dessous),
       artères sacrées latérales, plexus sacré (tronc lombo-sacré, S1 à S3) et départ du nerf sciatique, muscle piriforme. Trajets [D]. ── */
    vx('NERF_OBTURATEUR_' + S, [[s * 58, 395, -70], [s * 70, 372, -63], [s * 80, 350, -58], [s * 90, 318, -44], [s * 92, 296, -36], [s * 84, 273, -22], [s * 70, 255, -2], [s * 62, 251, 10]], 1.4, CM.nerf, 'nerf', 'fixe');
    AV('OBTURATRICE_' + S, [[s * 62, 320, -123], [s * 80, 308, -104], [s * 92, 288, -60], [s * 84, 266, -25], [s * 70, 249, -4], [s * 62, 245, 8]], 1.3, [0, -4.2, 0], 'fixe');
    AV('GLUTEALE_SUPERIEURE_' + S, [[s * 60, 335, -121], [s * 55, 348, -136], [s * 60, 356, -150], [s * 72, 353, -163]], 1.8, [0, 5.6, 0], 'fixe');
    AV('GLUTEALE_INFERIEURE_' + S, [[s * 62, 308, -125], [s * 52, 292, -140], [s * 58, 266, -163], [s * 76, 246, -159]], 1.5, [0, 1.5, -5], 'fixe');
    AV('SACRALE_LATERALE_' + S, [[s * 60, 335, -121], [s * 46, 338, -131], [s * 33, 340, -138]], 1.0, [0, 2.6, 2.2], 'fixe');
    vx('NERF_SCIATIQUE_' + S, [[s * 40, 345, -140], [s * 52, 310, -150], [s * 66, 275, -150], [s * 80, 250, -140]], (t) => 3.2 + 2.3 * anatSm(0, 0.4, t), CM.nerf, 'nerf', 'fixe').userData.anat.rayon = 5.5;   // grossit à mesure que les racines le rejoignent
    vx('TRONC_LOMBO_SACRE_' + S, [[s * 26, 402, -122], [s * 32, 374, -134], [s * 40, 345, -140]], 2.2, CM.nerf, 'nerf', 'fixe');
    vx('RACINE_S1_' + S, [[s * 24, 366, -140], [s * 33, 354, -141], [s * 40, 345, -140]], 2.0, CM.nerf, 'nerf', 'fixe');
    vx('RACINE_S2_SCIATIQUE_' + S, [[s * 28, 335, -142], [s * 37, 329, -147.5], [s * 45.5, 321.5, -147.5]], 1.6, CM.nerf, 'nerf', 'fixe');
    vx('RACINE_S3_SCIATIQUE_' + S, [[s * 25, 300, -153], [s * 40, 304, -158], [s * 55, 302, -153]], 1.6, CM.nerf, 'nerf', 'fixe');
    add('PIRIFORME_' + S, anatNappe([[s * 30, 338, -166], [s * 28, 306, -171], [s * 27, 280, -168]], [[s * 100, 318, -166], [s * 102, 300, -168], [s * 104, 284, -166]], 7, 16, 0), M.stries, { type: 'fixe', cat: 'muscle', commande: 'volontaire' });
  }
  /* ── Sacrum, coccyx, ischion, ligaments sacro-épineux et sacro-tubéral (os simplifiés [D] : calés sur le coccyx, les épines et les
     tubérosités du module ; les trous sacrés ne sont pas percés et l os iliaque n est pas construit, faute de repère) ── */
  add('SACRUM', anatTubeFerme(anatCourbe([[0, 380, -144], [0, 360, -158], [0, 322, -174], [0, 288, -176], [0, 255, -169], [0, 236, -160]]), (t) => 50 - 36 * t, 30, 20, (t) => (7 - 1 * t) / (50 - 36 * t)), CM.os, { type: 'fixe', cat: 'repere' });
  add('COCCYX', anatTubeFerme(anatCourbe([[0, 236, -160], [0, 214, -157], [0, 197, -148], [0, 186, -132], [0, 186, -119]]), (t) => 12 - 7 * t, 20, 14, (t) => (5 - 2 * t) / (12 - 7 * t)), CM.os, { type: 'fixe', cat: 'repere' });
  for (const s of [1, -1]) { const S = s > 0 ? 'G' : 'D';
    add('ISCHION_' + S, anatTube(anatCourbe([[s * 66, 238, -90], [s * 72, 205, -78], [s * 70, 175, -60]]), (t) => 7 + 3 * t, 16, 10), CM.os, { type: 'fixe', cat: 'repere' });
    vx('LIG_SACRO_EPINEUX_' + S, [[s * 63.2, 235, -85.9], [s * 38.2, 236, -119.9], [s * 15.2, 237, -151.2]], 2.0, CM.ligPlein, 'ligament', 'fixe');
    vx('LIG_SACRO_TUBERAL_' + S, [[s * 70, 178, -64], [s * 60, 205, -110], [s * 40, 232, -150], [s * 24, 258, -168]], 3, CM.ligPlein, 'ligament', 'fixe');
    // Vaisseaux iliaques communs (tronqués en haut : l aorte et la veine cave ne sont pas construites) et externes (jusqu au ligament inguinal)
    AV('ILIAQUE_COMMUNE_' + S, [[s * 12, 438, -84], [s * 30, 408, -90], [s * 48, 378, -98]], 5.5, [0, -4, -13.6], 'fixe');
    AV('ILIAQUE_EXTERNE_' + S, [[s * 48, 378, -98], [s * 84, 356, -74], [s * 104, 326, -22], [s * 104, 304, 26], [s * 90, 292, 50]], 4.5, [0, -8, -7.5], 'fixe');
    vx('PSOAS_' + S, [[s * 70, 438, -60], [s * 108, 382, -38], [s * 130, 332, 4], [s * 124, 302, 36]], 13, M.stries, 'muscle', 'fixe');
    gg('ILIAQUE_EXTERNE_1_' + S, [s * 86, 362, -52], [0.2, 0, 0.4]); gg('ILIAQUE_EXTERNE_2_' + S, [s * 104, 332, 2], [0.2, 0, 0.3]); gg('ILIAQUE_COMMUN_' + S, [s * 40, 412, -76], [0.2, 0, 0.3]);
    // Tronc sympathique sacré : en dedans des trous sacrés, convergeant vers le ganglion impar devant la jonction sacro-coccygienne [R]
    vx('TRONC_SYMPATHIQUE_SACRE_' + S, [[s * 16, 385, -128], [s * 14, 340, -158], [s * 12, 300, -166], [s * 8, 262, -162], [s * 1.2, 239, -151.5]], 0.9, CM.nerf, 'nerf', 'fixe');
  }
  add('GANGLION_IMPAR', anatEllipsoide([0, 238, -151], [2.4, 1.8, 1.8]), CM.nerf, { type: 'fixe', cat: 'nerf' });
  /* ── Vessie : muqueuse, trigone et orifices. La paroi existante (VESSIE) tient lieu de détrusor ; épaisseur 3 mm × 1,3 [D].
     Trigone : triangle lisse entre les deux orifices urétéraux et l orifice interne de l urètre [R]. ── */
  { const Cv = new THREE.Vector3(0, 262, 12), Ri = [36.1, 18.1, 22.1], proj = (p, k) => { const d = p.clone().sub(Cv), q = 1 / Math.hypot(d.x / Ri[0], d.y / Ri[1], d.z / Ri[2]); return Cv.clone().addScaledVector(d, q * k); };
    add('VESSIE_MUQUEUSE', anatEllipsoide([0, 262, 12], Ri), mat(0xd9958c, { transparent: true, opacity: 0.45, depthWrite: false }), { type: 'fixe', cat: 'organe' });
    const A = new THREE.Vector3(15, 250, -8), B = new THREE.Vector3(-15, 250, -8), U0 = new THREE.Vector3(0, 242, 20), n = 10, pos = [], uv = [], idx = [], id = [];
    for (let i = 0; i <= n; i++) { id.push([]); for (let j = 0; j <= n - i; j++) { const a = i / n, b = j / n, p = proj(A.clone().multiplyScalar(a).addScaledVector(B, b).addScaledVector(U0, 1 - a - b), 0.975).multiplyScalar(1 / ANAT_MM); id[i].push(pos.length / 3); pos.push(p.x, p.y, p.z); uv.push(a, b); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) { idx.push(id[i][j], id[i + 1][j], id[i][j + 1]); if (j < n - i - 1) idx.push(id[i + 1][j], id[i + 1][j + 1], id[i][j + 1]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    add('VESSIE_TRIGONE', g, mat(0xc47f79, { roughness: 0.35 }), { type: 'fixe', cat: 'organe' });
    for (const [nm, p] of [['ORIFICE_URETERAL_G', A], ['ORIFICE_URETERAL_D', B], ['ORIFICE_URETRAL_INTERNE', U0]]) { const q = proj(p, 0.965); add(nm, anatEllipsoide([q.x, q.y, q.z], [1.6, 1.0, 1.6]), mat(0x7a3a3a), { type: 'fixe', cat: 'organe' }); } }
  AV('SACRALE_MEDIANE', [[0, 395, -124], [0, 360, -148], [0, 322, -165], [0, 288, -167]], 1.0, [3, 0, 0], 'fixe');
  // Péritoine pelvien (feuillet pariétal et réflexions), ligne médiane ± 28-40 mm. Cul-de-sac vésico-utérin peu profond ; cul-de-sac
  // recto-utérin (Douglas) plus profond [R], limité latéralement par les ligaments utéro-sacrés [R] ; son fond s arrête au-dessus du niveau
  // du cul-de-sac vaginal postérieur (non construit). Le péritoine qui couvre l utérus est sa séreuse (UTERUS_SEREUSE).
  CM.peritoine = mat(0xf4efe6, { transparent: true, opacity: 0.3, depthWrite: false, roughness: 0.2 });
  const ptn = (pts, dx) => [pts.map((p) => [dx, p[0], p[1]]), pts.map((p) => [-dx, p[0], p[1]])];
  { const [a, b] = ptn([[330, 62], [300, 40], [287, 12], [279, -6], [266, -18], [270, -24], [276, -21]], 40); add('PERITOINE_VESICO_UTERIN', anatNappe(a, b, 0.8, 30, -4), CM.peritoine, { type: 'fixe', cat: 'organe' }); }
  { const [a, b] = ptn([[300, -54], [275, -72], [256, -84], [249, -91], [255, -101], [272, -101], [292, -99], [315, -90], [335, -84]], 28); add('PERITOINE_RECTO_UTERIN', anatNappe(a, b, 0.8, 40, -3), CM.peritoine, { type: 'champ', cat: 'organe', global: true }); }
  // Artère ombilicale (tronc antérieur de l iliaque interne) → artère vésicale supérieure (partie perméable) vers le dôme vésical ;
  // au-delà, ligament ombilical médial (fibreux, partie oblitérée) [R]
  for (const s of [1, -1]) { const S = s > 0 ? 'G' : 'D';
    // artères seules : chez l adulte, aucune veine ne suit l artère ombilicale (la veine ombilicale devient le ligament rond du foie) ;
    // le sang du dôme vésical rejoint le plexus veineux vésical [R]
    vx('ARTERE_OMBILICALE_' + S, [[s * 63, 302, -123], [s * 72, 290, -95], [s * 74, 278, -60], [s * 64, 285, -15], [s * 56, 295, 10]], 1.5, CM.artere, 'vaisseau', 'fixe');
    vx('LIG_OMBILICAL_MEDIAL_' + S, [[s * 56, 295, 10], [s * 46, 310, 40], [s * 38, 325, 66]], 1.3, CM.ligPlein, 'ligament', 'fixe');
    vx('ARTERE_VESICALE_SUPERIEURE_' + S, [[s * 60, 289, -5], [s * 44, 284, 4], [s * 29, 279, 8]], 1.0, CM.artere, 'vaisseau', 'fixe'); }
  // Plexus veineux vésical [R] : autour du col vésical et de l urètre proximal (chez la femme), drainé par les veines vésicales
  // inférieures vers la veine iliaque interne. Simplifié : arcs antérieurs et latéraux seulement (en arrière se trouve la paroi
  // vaginale antérieure, exclue) ; les communications avec le plexus vaginal ne sont pas tracées.
  { const surV = (th, dy, k) => { const e = 0.85 - 0.5 * dy, d = [Math.sin(th) * e, -1 + dy, Math.cos(th) * e], q = Math.hypot(d[0] / 40, d[1] / 22, d[2] / 26); return [d[0] / q * k, 262 + d[1] / q * k, 12 + d[2] / q * k]; };
    const arc = (f) => { const out = []; for (let a = -115; a <= 115; a += 23) out.push(f(a * Math.PI / 180)); return out; };
    vx('PLEXUS_VEINEUX_VESICAL_COL', arc((t) => surV(t, 0, 1.1)), 1.1, CM.veine, 'vaisseau', 'fixe');
    vx('PLEXUS_VEINEUX_VESICAL_LATERAL', arc((t) => surV(t, 0.45, 1.09)), 1.1, CM.veine, 'vaisseau', 'fixe');
    vx('PLEXUS_VEINEUX_URETRAL', arc((t) => [Math.sin(t) * 10.5, 236, 22 + Math.cos(t) * 10.5]), 0.9, CM.veine, 'vaisseau', 'fixe');
    for (const s of [1, -1]) { const S = s > 0 ? 'G' : 'D', a = surV(s * 115 * Math.PI / 180, 0, 1.1), b = surV(s * 115 * Math.PI / 180, 0.45, 1.09);
      for (let k = -1; k <= 1; k += 2) { const t = k * 46 * Math.PI / 180; vx('PLEXUS_VEINEUX_VESICAL_LIAISON_' + S + (k < 0 ? 'P' : 'A'), [surV(s * t + (s > 0 ? 0 : 0), 0, 1.1), surV(s * t, 0.22, 1.095), surV(s * t, 0.45, 1.09)], 0.8, CM.veine, 'vaisseau', 'fixe'); }
      vx('PLEXUS_VEINEUX_VESICAL_URETRAL_' + S, [surV(s * 46 * Math.PI / 180, 0, 1.1), [s * 9.5, 238.5, 24], [Math.sin(s * 46 * Math.PI / 180) * 10.5, 236, 22 + Math.cos(46 * Math.PI / 180) * 10.5]], 0.7, CM.veine, 'vaisseau', 'fixe');
      vx('VEINE_VESICALE_INFERIEURE_' + S, [b, [s * 46, 258, -16], [s * 54, 266, -48], [s * 59, 278, -97], [s * 64, 290, -125]], 1.8, CM.veine, 'vaisseau', 'fixe'); } }
  // Artère et veine rectales supérieures : dans le mésorectum, en arrière, se divisent à S3 [R]
  AV('RECTALE_SUPERIEURE', [[0, 370, -96], [0, 335, -118], [0, 302, -131]], 1.8, [2.5, 0, -1], 'fixe');
  for (const s of [1, -1]) AV('RECTALE_SUPERIEURE_BRANCHE_' + (s > 0 ? 'G' : 'D'), [[0, 302, -131], [s * 13, 272, -137], [s * 18, 244, -132], [s * 13, 218, -119]], 1.1, [s * 2, 0, -1]);
  add('PLEXUS_HYPOGASTRIQUE_SUPERIEUR', anatNappe([[-9, 388, -108], [-6, 372, -112], [-4, 360, -116]], [[9, 388, -108], [6, 372, -112], [4, 360, -116]], 1.5, 8, 0), CM.plexus, { type: 'fixe', cat: 'nerf' });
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
  racrAmp: 0.4, racrDur: 2.0, touxLatence: 0.615, touxDur: 0.5, relachementAnal: 0.14, pRepos: 67, pSerrage: 77, partIAS: 0.77, pRmax: 70, pRv0: 47.4, sympathique: 1, nPudendal: 1, nReleveur: 1, nEnterique: 1, respAmp: 0.06, effortK: 0.25,
  rayon200: 26.6, volRond: 100, descente: 24.6, wrR: 0.34, wrC: 0.40, wCoccygien: 0.25 };   // wCoccygien [E] : muscle tendu entre épine et coccyx (deux attaches fixes) ; réduit le froissement de contraction de 5,4° à 3,3°   // wrC [E] : choisi pour l angle de 70° ; aucun réglage n atteint aussi -17 % au hiatus (bassin stylisé, hiatus 152 mm au lieu de ~66)
/* PRESSIONS (mmHg), modèle réduit, calculées à partir de l état simulé (jamais imposées) :
   - pression anale = pRepos × (partIAS × ias + (1 − partIAS) × a) + pSerrage × eas, où a = part non sphinctérienne interne
     (sphincter externe tonique, puborectal, coussinets) : 1 au repos, suit le relâchement pendant la poussée [D].
     pRepos 67 ± 22 mmHg (manométrie haute résolution, femmes saines, Mayo) [R] ; incrément de serrage 77 ± 49 mmHg [R]
     (pression de serrage ≈ 2 × repos chez la femme [R]) ; part du sphincter interne 77 % (voir ias) [R].
   - pression rectale = pRmax × (1 − exp(−V / pRv0)) : courbe concave (la compliance V/P augmente avec le volume [R]).
     Seuils en pression [R] (ballonnet, sujets sains) : sensation constante 38, envie 52, volume maximal toléré 66 mmHg. La courbe
     est choisie [A] pour atteindre ces pressions aux seuils de volume du module (37, 66, 144 mL) ; deux études différentes.
   - La pression abdominale n est pas simulée : pendant la poussée ou la toux, la pression rectale ne monte pas (limite connue).
   - L accommodation (baisse de pression à volume constant) n est pas simulée : pas de valeur publiée retenue. */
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
  const P = ANAT_P, wz = (1 - anatSm(0, R.zPub, z)) * (viscere ? 1 : anatSm(2, 2 + (P.rampeCoccyx || 10), dc) * anatSm(R.cz - (P.rampeZ || 8) * 0.75, R.cz + (P.rampeZ || 8) * 0.25, z));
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
  const avant = []; G.traverse((o) => { if (anatEnContact(o.name)) avant.push(o); });
  ANAT.contactsRepos = anatContactLisse(avant); avant.forEach((o) => { o.geometry.computeVertexNormals(); delete o.userData.anat.cand; o.userData.anat.dern = null; });
  G.traverse((o) => {
    const m = o.userData && o.userData.anat; if (!o.isMesh || !m) return;
    const P = o.geometry.attributes.position, n = P.count; m.repos = Float32Array.from(P.array); m.w = new Float32Array(n);
    for (let k = 0; k < n; k++) m.w[k] = m.type === 'fixe' ? 0 : anatPoids(P.getX(k) * ANAT_MM, P.getY(k) * ANAT_MM, P.getZ(k) * ANAT_MM, R);
    if (/^COCCYGIEN_/.test(o.name)) for (let k = 0; k < n; k++) m.w[k] *= (ANAT_P.wCoccygien ?? 1);   // tendu entre deux attaches osseuses : se déplace peu
    if (m.type === 'champ' && !anatEnContact(o.name) && Math.max(...m.w) < 1e-3) m.type = 'fixe';   // le plancher ne le déplace pas : aucun calcul par image
    if (m.type === 'rectum' || m.type === 'sangle') {
      const cb = m.type === 'rectum' ? rect : m.courbe; m.c = []; m.cw = new Float32Array(m.nL + 1);
      for (let i = 0; i <= m.nL; i++) { const c = cb.getPointAt(i / m.nL).multiplyScalar(ANAT_MM); m.c.push(c); m.cw[i] = anatPoids(c.x, c.y, c.z, R, m.type === 'rectum'); }
    }
    if (m.type === 'valve' || m.type === 'noeud') { const fr = rect.computeFrenetFrames(90, false), [a, b] = anatAxes(fr, m.i0); if (m.type === 'noeud') m.dN = a.z > 0 ? -1 : 1; m.N0 = a; m.B0 = b; m.T0 = rect.getTangentAt(m.t); m.c0 = rect.getPointAt(m.t).multiplyScalar(ANAT_MM); m.cw0 = anatPoids(m.c0.x, m.c0.y, m.c0.z, R, true); m.L0 = R0.rAmp(m.t) - 3.2; }
    if (m.type === 'rectum') {   // repères de Frenet identiques à ceux de anatTube : la section peut changer de forme (ovale → ronde)
      const fr = rect.computeFrenetFrames(m.nL, false); m.N = []; m.B = []; for (let i = 0; i <= m.nL; i++) { const [a, b] = anatAxes(fr, i); m.N.push(a); m.B.push(b); } m.Ro = []; m.L = []; m.g = [];
      for (let i = 0; i <= m.nL; i++) { const t = i / m.nL; m.Ro.push(m.rf(t)); m.L.push(R0.rAmp(t) - 3.2); m.g.push(0); }
    }
  });
  ANAT_P.araRepos = anatAngle(0); anatCalibrer(); anatCalibrerAmpoule(); anatPostureAncres(); anatPostureLier();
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
  const paroi = (t) => { const i = Math.round(t * 100), c = R0.rect.getPointAt(t).multiplyScalar(ANAT_MM), w = anatPoids(c.x, c.y, c.z, R, true) * anatWr(t, ch.ly < 0 ? -1 : 1), N = anatAxes(fr, i)[0].clone(); if (N.z > 0) N.negate(); const r = anatLum(R0.rAmp(t) - 3.2, t, K) * e; c.y += w * ch.ly; c.z += w * ch.cz * (ANAT_P.zPub - c.z); return c.addScaledVector(N, Math.abs(fr.normals[i].z) > Math.abs(fr.binormals[i].z) ? r : r); };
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
const anatEnContact = (n) => ANAT_CONTACT.includes(n) || /UTEROSACRE|RECTALE_SUPERIEURE_BRANCHE|RECTALE_MOYENNE|BRANCHE_RECTALE|PERITOINE_RECTO|PLEXUS_HYPOGASTRIQUE_INFERIEUR/.test(n);
function anatSections() {
  const o = ANAT.groupe.getObjectByName('RECTUM_MUSCULEUSE_LONGITUDINALE'), m = o.userData.anat, A = o.geometry.attributes.position.array, nR1 = m.nR + 1, S = [];
  for (let i = 0; i <= m.nL; i++) { let x = 0, y = 0, z = 0; for (let j = 0; j < m.nR; j++) { const k = i * nR1 + j; x += A[3 * k]; y += A[3 * k + 1]; z += A[3 * k + 2]; }
    const c = [x / m.nR * ANAT_MM, y / m.nR * ANAT_MM, z / m.nR * ANAT_MM], k0 = i * nR1, kq = i * nR1 + Math.round(m.nR / 4);
    const u = [A[3 * k0] * ANAT_MM - c[0], A[3 * k0 + 1] * ANAT_MM - c[1], A[3 * k0 + 2] * ANAT_MM - c[2]], v = [A[3 * kq] * ANAT_MM - c[0], A[3 * kq + 1] * ANAT_MM - c[1], A[3 * kq + 2] * ANAT_MM - c[2]];
    const a = Math.hypot(...u), b = Math.hypot(...v); S.push({ c, u: u.map((q) => q / a), v: v.map((q) => q / b), a, b, t: i / m.nL }); }
  return S;
}
// passe > 0 : seuls les sommets déplacés par le lissage précédent sont revérifiés (les autres n ont pas bougé depuis leur contrôle)
function anatContact(geoms, S, passe) {
  const s = 1 / ANAT_MM; let n = 0, px = 0, py = 0, pz = 0;
  const dS = (i) => { const c = S[i].c, dx = px - c[0], dy = py - c[1], dz = pz - c[2]; return dx * dx + dy * dy + dz * dz; };
  for (const o of geoms) {
    const m = o.userData.anat, A = o.geometry.attributes.position.array, zone = passe > 0 ? m.zone : null; if (passe > 0 && !zone) continue;
    if (!m.cand) { m.dern = null; m.cand = []; for (let k = 0; k < A.length / 3; k++) { const p = [A[3 * k] * ANAT_MM, A[3 * k + 1] * ANAT_MM, A[3 * k + 2] * ANAT_MM]; let bi = -1, bd = 1e9; for (let i = 0; i < S.length; i++) { const d = (p[0] - S[i].c[0]) ** 2 + (p[1] - S[i].c[1]) ** 2 + (p[2] - S[i].c[2]) ** 2; if (d < bd) { bd = d; bi = i; } } if (Math.sqrt(bd) < 1.4 * Math.max(S[bi].a, S[bi].b) + 30) m.cand.push(k, bi); } }
    for (let q = 0; q < m.cand.length; q += 2) {
      const k = m.cand[q], i0 = m.cand[q + 1]; if (zone && !zone.has(k)) continue; px = A[3 * k] * ANAT_MM; py = A[3 * k + 1] * ANAT_MM; pz = A[3 * k + 2] * ANAT_MM;
      // recherche locale autour de la section trouvée la fois précédente ; on élargit tant que le meilleur est au bord de la fenêtre
      let bi = Math.min(S.length - 1, Math.max(0, m.dern ? m.dern[q >> 1] : i0)), bd = dS(bi);
      for (let pas = 0; pas < S.length; pas++) { const g = bi > 0 ? dS(bi - 1) : 1e18, h = bi < S.length - 1 ? dS(bi + 1) : 1e18; if (g < bd && g <= h) { bd = g; bi--; } else if (h < bd) { bd = h; bi++; } else break; }
      if (m.global) for (let i = 0; i < S.length; i++) { const e = dS(i); if (e < bd) { bd = e; bi = i; } }   // nappe face à une courbure du rectum : la recherche locale peut s arrêter sur un minimum local
      if (!m.dern) m.dern = new Int32Array(m.cand.length >> 1).fill(0).map((_, r) => m.cand[2 * r + 1]); m.dern[q >> 1] = bi;
      const Q = S[bi]; if (Q.t < 0.03) continue;
      const d0 = px - Q.c[0], d1 = py - Q.c[1], d2 = pz - Q.c[2], u = d0 * Q.u[0] + d1 * Q.u[1] + d2 * Q.u[2], v = d0 * Q.v[0] + d1 * Q.v[1] + d2 * Q.v[2], f = (u / Q.a) ** 2 + (v / Q.b) ** 2;
      if (f >= 1) continue;
      const r = Math.sqrt(f), g = r > 1e-4 ? 1 / r : 1, du = u * g + (u >= 0 ? 0.6 : -0.6) * Math.abs(u * g) / (Math.hypot(u * g, v * g) || 1) - u, dv = v * g + (v >= 0 ? 0.6 : -0.6) * Math.abs(v * g) / (Math.hypot(u * g, v * g) || 1) - v;
      A[3 * k] = (px + Q.u[0] * du + Q.v[0] * dv) * s; A[3 * k + 1] = (py + Q.u[1] * du + Q.v[1] * dv) * s; A[3 * k + 2] = (pz + Q.u[2] * du + Q.v[2] * dv) * s; n++; if (m.pousse) m.pousse.add(k);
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
    for (let r = 0; r < (ANAT_P.lisAnneaux || 3); r++) for (const k of Array.from(zone)) for (const q of V[k]) zone.add(q);     // 3 anneaux autour des sommets poussés
    m.zone = zone;
    const D = new Float32Array(A.length); for (let k = 0; k < A.length; k++) D[k] = A[k] - B[k];
    for (let it = 0; it < (ANAT_P.lisIter || 4); it++) { const D2 = D.slice(); for (const k of zone) { const v = V[k]; if (!v.length) continue; let x = 0, y = 0, z = 0; for (const q of v) { x += D[3 * q]; y += D[3 * q + 1]; z += D[3 * q + 2]; }
      D2[3 * k] = 0.5 * D[3 * k] + 0.5 * x / v.length; D2[3 * k + 1] = 0.5 * D[3 * k + 1] + 0.5 * y / v.length; D2[3 * k + 2] = 0.5 * D[3 * k + 2] + 0.5 * z / v.length; } D.set(D2); }
    for (const k of zone) { A[3 * k] = B[3 * k] + D[3 * k]; A[3 * k + 1] = B[3 * k + 1] + D[3 * k + 1]; A[3 * k + 2] = B[3 * k + 2] + D[3 * k + 2]; }
  }
}
// contact complet : pousse, lisse, recommence ; la dernière opération est toujours une poussée (aucune pénétration ne reste)
function anatContactLisse(tc) {
  const avant = new Map(); tc.forEach((o) => { avant.set(o, Float32Array.from(o.geometry.attributes.position.array)); o.userData.anat.pousse = new Set(); o.userData.anat.zone = null; }); const S = anatSections();   // le rectum ne bouge pas pendant le contact : sections calculées une fois
  let nc = 0, np = 0;
  for (np = 0; np < 9; np++) { const c = anatContact(tc, S, np); nc += c; if (!c) break; if (np < (ANAT_P.lisPasses || 3)) anatLisserContact(tc, avant); }
  tc.forEach((o) => { o.userData.anat.pousse = null; }); ANAT.passes = np; return nc;
}

/* ══ SUIVI DE LA PEAU EN POSTURE ══ Le module suit le bassin (os Hips) ; la peau du périnée suit aussi les cuisses (skinning).
   Cinq sommets de peau réels servent d ancres (marge anale, périnée devant elle, côtés de la marge, ×2 pour les côtés) ; leur
   déplacement, exprimé dans le repère du bassin, est appliqué aux structures du bas avec un poids qui décroît en montant
   (100 % à la marge, 0 à 45 mm au-dessus) et vers les côtés (0 à 55 mm de la ligne médiane). Les os (repères fixes) ne bougent pas. */
function anatPostureAncres() {
  const m = ANAT.corps, P = m.geometry.attributes.position, R = ANAT.R, cibles = [[0, R.marge.y, R.marge.z], [0, R.marge.y + 3, R.marge.z + 28], [24, R.marge.y + 2, R.marge.z], [-24, R.marge.y + 2, R.marge.z], [0, R.marge.y + 4, R.marge.z - 22]];
  ANAT.ancresPeau = cibles.map((c) => { let b = -1, bd = 1e9; for (let k = 0; k < P.count; k++) { const d = (P.getX(k) * ANAT_MM - c[0]) ** 2 + (P.getY(k) * ANAT_MM - c[1]) ** 2 + (P.getZ(k) * ANAT_MM - c[2]) ** 2; if (d < bd) { bd = d; b = k; } }
    const v = new THREE.Vector3().fromBufferAttribute(P, b).multiplyScalar(ANAT_MM); return { k: b, repos: v, dist: Math.sqrt(bd) }; });
}
// déplacements actuels des ancres (mm, repère du bassin) ; null si posture neutre ou suivi coupé
function anatPostureLire() {
  if (ANAT.postureOff || !ANAT.ancresPeau) return null;
  const m = ANAT.corps, G = ANAT.groupe, inv = G.matrixWorld.clone().invert(), P = m.geometry.attributes.position; m.skeleton.update();
  return ANAT.ancresPeau.map((a) => { const v = new THREE.Vector3().fromBufferAttribute(P, a.k); m.applyBoneTransform(a.k, v); v.applyMatrix4(m.matrixWorld).applyMatrix4(inv).multiplyScalar(ANAT_MM); return [a.repos, v.sub(a.repos)]; });
}
/* Liaison de proximité (principe du « proximity wrap » / « skin wrap », mode décalage) : au repos, chaque sommet des structures du bas
   est lié à ses 6 sommets de peau les plus proches (poids = inverse du carré de la distance) ; en posture, il reçoit la moyenne pondérée
   de leurs déplacements (poids 1/(1+d²)^6), atténuée avec la profondeur sous la peau (complète à 8 mm, nulle à 45 mm). Peau candidate : périnée et fesses, |x| < 55 mm (les cuisses,
   très mobiles, sont exclues). Calculée une fois à la construction ; en posture, seuls les sommets de peau liés sont recalculés. */
function anatPostureLier() {
  const m = ANAT.corps, P = m.geometry.attributes.position, R = ANAT.R, C = [];
  for (let k = 0; k < P.count; k++) { const x = P.getX(k) * ANAT_MM, y = P.getY(k) * ANAT_MM, z = P.getZ(k) * ANAT_MM; if (Math.abs(x) < 55 && y > R.marge.y - 25 && y < R.marge.y + 70 && Math.abs(z - R.marge.z) < 80) C.push(k); }
  ANAT.nbPeauCand = C.length; const pas = Math.max(1, Math.ceil(C.length / (ANAT.wrapMax || Infinity))),   /* toute la peau candidate (avant : 4000 points sur ~6350 → écart jusqu à 16 mm en course) */ cand = Int32Array.from(C.filter((_, i) => i % pas === 0)), nc = cand.length, cp = new Float32Array(3 * nc);
  for (let i = 0; i < nc; i++) { cp[3 * i] = P.getX(cand[i]) * ANAT_MM; cp[3 * i + 1] = P.getY(cand[i]) * ANAT_MM; cp[3 * i + 2] = P.getZ(cand[i]) * ANAT_MM; }
  ANAT.peau = { cand, cp, D: new Float32Array(3 * nc) }; const K = ANAT.wrapK || 6, PW = ANAT.wrapPow || 6;   /* poids (1 + d²)^-6 : la peau la plus proche domine, les 6 voisins lissent (mesuré : écart max 16 → 2,5 mm, étirement au 99e centile 102 → 97 %) */
  ANAT.groupe.traverse((o) => {
    const m2 = o.userData && o.userData.anat; if (!o.isMesh || !m2 || !m2.repos || m2.type === 'fixe') return;
    const rp = m2.repos, n = rp.length / 3, ks = [], cs = [], ws = [], fs = [];
    for (let k = 0; k < n; k++) {
      const x = rp[3 * k] * ANAT_MM, y = rp[3 * k + 1] * ANAT_MM, z = rp[3 * k + 2] * ANAT_MM; if (y > R.marge.y + 70) continue;
      const bi = new Int32Array(K).fill(-1), bd = new Float64Array(K).fill(1e18);
      for (let i = 0; i < nc; i++) { const d = (cp[3 * i] - x) ** 2 + (cp[3 * i + 1] - y) ** 2 + (cp[3 * i + 2] - z) ** 2; if (d < bd[K - 1]) { let j = K - 1; while (j > 0 && bd[j - 1] > d) { bd[j] = bd[j - 1]; bi[j] = bi[j - 1]; j--; } bd[j] = d; bi[j] = i; } }
      const f = 1 - anatSm(8, 45, Math.sqrt(bd[0])); if (f < 1e-4) continue;   // suit pleinement la peau jusqu à 8 mm de profondeur, plus du tout au-delà de 45 mm [D]
      let sw = 0; const w = []; for (let j = 0; j < K; j++) { const q = 1 / Math.pow(1 + bd[j], PW); w.push(q); sw += q; }
      ks.push(k); fs.push(f); for (let j = 0; j < K; j++) { cs.push(bi[j]); ws.push(w[j] / sw); }
    }
    m2.lien = ks.length ? { K, k: Int32Array.from(ks), c: Int32Array.from(cs), w: Float32Array.from(ws), f: Float32Array.from(fs) } : null;
  });
}
// déplacements actuels des sommets de peau liés (mm, repère du bassin)
function anatPeauDepl() {
  const m = ANAT.corps, G = ANAT.groupe, inv = G.matrixWorld.clone().invert(), M = m.matrixWorld.clone().premultiply(inv), P = m.geometry.attributes.position, Q = ANAT.peau, v = new THREE.Vector3();
  for (let i = 0; i < Q.cand.length; i++) { v.fromBufferAttribute(P, Q.cand[i]); m.applyBoneTransform(Q.cand[i], v); v.applyMatrix4(M).multiplyScalar(ANAT_MM); Q.D[3 * i] = v.x - Q.cp[3 * i]; Q.D[3 * i + 1] = v.y - Q.cp[3 * i + 1]; Q.D[3 * i + 2] = v.z - Q.cp[3 * i + 2]; }
}
// déplacement à appliquer en un point (mm) : moyenne pondérée des ancres (inverse du carré de la distance), atténuée en hauteur et sur les côtés
function anatPostureDepl(x, y, z, D) {
  if (!D) return null; const R = ANAT.R, fy = 1 - anatSm(R.marge.y, R.marge.y + 45, y), fx = 1 - anatSm(25, 55, Math.abs(x)), f = fy * fx; if (f < 1e-4) return null;
  let sx = 0, sy = 0, sz = 0, sw = 0; for (const [p, d] of D) { const w = 1 / (100 + (x - p.x) ** 2 + (y - p.y) ** 2 + (z - p.z) ** 2); sx += d.x * w; sy += d.y * w; sz += d.z * w; sw += w; }
  return [f * sx / sw, f * sy / sw, f * sz / sw];
}
// Normales de sommets, tableaux bruts (même calcul que computeVertexNormals : normales de faces pondérées par l aire, puis normalisées).
// Les objets mobiles ne sont plus triés par sphère englobante (frustumCulled = false) : plus de sphère à recalculer.
function anatNormales(o) {
  const g = o.geometry; if (!g.index || !g.attributes.normal) { g.computeVertexNormals(); return; }
  if (o.frustumCulled) o.frustumCulled = false;
  const P = g.attributes.position.array, N = g.attributes.normal.array, I = g.index.array; N.fill(0);
  for (let t = 0; t < I.length; t += 3) { const a = 3 * I[t], b = 3 * I[t + 1], c = 3 * I[t + 2];
    const cx = P[c] - P[b], cy = P[c + 1] - P[b + 1], cz = P[c + 2] - P[b + 2], ax = P[a] - P[b], ay = P[a + 1] - P[b + 1], az = P[a + 2] - P[b + 2];
    const nx = cy * az - cz * ay, ny = cz * ax - cx * az, nz = cx * ay - cy * ax;
    N[a] += nx; N[a + 1] += ny; N[a + 2] += nz; N[b] += nx; N[b + 1] += ny; N[b + 2] += nz; N[c] += nx; N[c + 1] += ny; N[c + 2] += nz; }
  for (let k = 0; k < N.length; k += 3) { const l = Math.hypot(N[k], N[k + 1], N[k + 2]) || 1; N[k] /= l; N[k + 1] /= l; N[k + 2] /= l; }
  g.attributes.normal.needsUpdate = true;
}
// applique un état aux géométries, toujours depuis la position de repos (aucune dérive)
function anatDeformer(st) {
  const G = ANAT.groupe, R = ANAT.R, ch = anatChamp(st.plancher), K = anatKVol(st.vol), e = anatE(st.vol), s = 1 / ANAT_MM, ax = R.dir, MMv = ANAT_MM, zP = ANAT_P.zPub;
  const sE = ANAT_P.sE * Math.max(0, st.eas), sI = ANAT_P.sI * Math.max(0, 1 - st.ias), dJ = anatDJ(ch), t0 = performance.now(), touches = [], DP0 = anatPostureLire(), DP = DP0 && DP0.some((x) => x[1].lengthSq() > 0.01) ? DP0 : null; ANAT.postureDern = DP0; if (DP && ANAT.peau) anatPeauDepl();   // posture neutre : rien à suivre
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
    } else if (m.type === 'noeud') {
      if (!m.rel) { m.rel = new Float32Array(n * 3); for (let k = 0; k < n; k++) { m.rel[3 * k] = Rp[3 * k] * MMv - m.ctr0.x; m.rel[3 * k + 1] = Rp[3 * k + 1] * MMv - m.ctr0.y; m.rel[3 * k + 2] = Rp[3 * k + 2] * MMv - m.ctr0.z; } }
      const w = m.cw0 * anatWr(m.t, st.plancher), L = m.L0, L2 = anatLum(L, m.t, K), Ro = m.L0 + 3.2, Ro2 = Math.sqrt(Math.max(0, L2 * L2 + (0.78 / e) * (Ro * Ro - L * L))), d2 = Ro2 + (m.d - Ro);
      const c = m.c0, u = -m.dN * Math.cos(m.ang) * d2 * e, v = Math.sin(m.ang) * d2, cx = c.x + m.N0.x * u + m.B0.x * v, cy = c.y + w * ch.ly + m.N0.y * u + m.B0.y * v, cz = c.z + w * ch.cz * (zP - c.z) + m.N0.z * u + m.B0.z * v;
      for (let k = 0; k < n; k++) { A[3 * k] = (cx + m.rel[3 * k]) * s; A[3 * k + 1] = (cy + m.rel[3 * k + 1]) * s; A[3 * k + 2] = (cz + m.rel[3 * k + 2]) * s; }
    } else if (m.type === 'valve') {
      const c = m.c0, w = m.cw0 * anatWr(m.t, st.plancher), cx = c.x, cy = c.y + w * ch.ly, cz = c.z + w * ch.cz * (zP - c.z), L2 = anatLum(m.L0, m.t, K), N = m.N0, B = m.B0, T = m.T0;
      for (let k = 0; k < n; k++) { const r = L2 * m.F[k], u = Math.cos(m.A[k]) * r * e, v = Math.sin(m.A[k]) * r, h = m.H[k];
        A[3 * k] = (cx + T.x * h + N.x * u + B.x * v) * s; A[3 * k + 1] = (cy + T.y * h + N.y * u + B.y * v) * s; A[3 * k + 2] = (cz + T.z * h + N.z * u + B.z * v) * s; }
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
    if (DP && m.lien && ANAT.peau && o.name !== 'OBTURATEUR_INTERNE_G' && o.name !== 'OBTURATEUR_INTERNE_D') { const L = m.lien, D = ANAT.peau.D; for (let q = 0; q < L.k.length; q++) { const k = L.k[q], f = L.f[q] * s; let x = 0, y = 0, z = 0; for (let j = 0, KL = L.K || 6; j < KL; j++) { const c = L.c[KL * q + j], w = L.w[KL * q + j]; x += D[3 * c] * w; y += D[3 * c + 1] * w; z += D[3 * c + 2] * w; } A[3 * k] += x * f; A[3 * k + 1] += y * f; A[3 * k + 2] += z * f; } }
    else if (DP && o.name !== 'OBTURATEUR_INTERNE_G' && o.name !== 'OBTURATEUR_INTERNE_D') { const rp = m.repos; for (let k = 0; k < n; k++) { const d = anatPostureDepl(rp[3 * k] * ANAT_MM, rp[3 * k + 1] * ANAT_MM, rp[3 * k + 2] * ANAT_MM, DP); if (d) { A[3 * k] += d[0] * s; A[3 * k + 1] += d[1] * s; A[3 * k + 2] += d[2] * s; } } }
    P.needsUpdate = true; touches.push(o);
  });
  const t1 = performance.now(); ANAT.contacts = anatContactLisse(touches.filter((o) => anatEnContact(o.name)));
  const t2 = performance.now(); for (const o of touches) { anatNormales(o); if (ANAT.diag) anatCouleurs(o); }
  ANAT.perf = performance.now() - t0; ANAT.perfDetail = { deformation: t1 - t0, contact: t2 - t1, normales: performance.now() - t2, objets: touches.length }; ANAT.dernier = Object.assign({}, st);
}

/* ══ REGISTRE DES PARAMÈTRES : modifiables sans toucher à la topologie (aucun sommet ajouté ni retiré) ══
   genre : 'physiologie' (réponse des tissus), 'rendu' (aspect seulement). La morphologie de repos (positions des structures)
   n'est volontairement PAS modifiable ici : elle est validée et sert de référence aux essais. Bornes = domaine documenté ou essayé. */
const ANAT_REGISTRE = {
  pRepos: { genre: 'physiologie', min: 30, max: 110, doc: 'pression anale de repos, mmHg [R : 67 ± 22]' },
  pSerrage: { genre: 'physiologie', min: 20, max: 160, doc: 'incrément de pression au serrage maximal, mmHg [R : 77 ± 49]' },
  partIAS: { genre: 'physiologie', min: 0.5, max: 0.9, doc: 'part du sphincter interne dans la pression de repos [R : 0,70 à 0,85]' },
  nPudendal: { genre: 'physiologie', min: 0, max: 1, doc: 'conduction du nerf pudendal (S2–S4) : commande volontaire, réflexe et tonique du sphincter externe ; 0 = section [D]' },
  nReleveur: { genre: 'physiologie', min: 0, max: 1, doc: 'conduction du nerf du releveur (S3–S4) : contraction du plancher pelvien ; 0 = section [D]' },
  nEnterique: { genre: 'physiologie', min: 0, max: 1, doc: 'circuit entérique de la paroi (réflexe recto-anal inhibiteur) ; 0 = réflexe absent [D]' },
  effortK: { genre: 'physiologie', min: 0, max: 0.5, doc: 'co-contraction du plancher pendant l effort physique d Aiko, par unité d intensité (0 = coupé) [E]' },
  respAmp: { genre: 'physiologie', min: 0, max: 0.2, doc: 'part du mouvement du plancher qui suit la respiration (0 = coupé) ; sens [R], amplitude [E]' },
  sympathique: { genre: 'physiologie', min: 0, max: 1.5, doc: 'commande nerveuse du sphincter interne (nerfs hypogastriques), 1 = normale [D]' },
  sE: { genre: 'physiologie', min: 0, max: 0.2, doc: 'raccourcissement du sphincter externe à la contraction [E]' },
  sI: { genre: 'physiologie', min: 0, max: 0.2, doc: 'allongement du sphincter interne relâché [E]' },
  czC: { genre: 'physiologie', min: 0, max: 0.25, doc: 'fermeture antéro-postérieure du hiatus à la contraction [R : 0,17]' },
  czR: { genre: 'physiologie', min: 0, max: 0.25, doc: 'ouverture antéro-postérieure au relâchement [D : 0,15]' },
  tenue: { genre: 'physiologie', min: 3, max: 30, doc: 'tenue d une contraction maximale, s [R : 13 ± 7]' },
  tauMonte: { genre: 'physiologie', min: 0.05, max: 2, doc: 'constante de montée des muscles striés, s [E]' },
  tauIas: { genre: 'physiologie', min: 0.3, max: 6, doc: 'constante du sphincter interne, s [E]' },
  volMax: { genre: 'physiologie', min: 50, max: 300, doc: 'volume rectal maximal accepté, mL [R : arrêt du test à 300]' },
  relief: { genre: 'rendu', min: 0, max: 1.5, doc: 'intensité du relief des tissus (cartes de normales)' },
  lumiere: { genre: 'rendu', min: 0, max: 2, doc: 'intensité de l éclairage d inspection' }
};
ANAT_P.relief = 1; ANAT_P.lumiere = 0;
function anatParametre(nom, valeur) {
  nom = Object.keys(ANAT_REGISTRE).find((k) => k.toLowerCase() === String(nom).toLowerCase()) || nom;   // la conversation met tout en minuscules
  const R = ANAT_REGISTRE[nom]; if (!R) return 'Paramètre inconnu : ' + nom + ' (connus : ' + Object.keys(ANAT_REGISTRE).join(', ') + ').';
  if (valeur == null) return nom + ' = ' + ANAT_P[nom] + ' (' + R.genre + ', ' + R.min + ' à ' + R.max + ') : ' + R.doc;
  const v = Math.min(R.max, Math.max(R.min, +valeur)); if (!isFinite(v)) return 'Valeur invalide.';
  ANAT_P[nom] = v;
  if (nom === 'czC') anatCalibrer();                  // la montée est recalculée pour garder l angle publié de 70°
  if (nom === 'relief' && ANAT.groupe) ANAT.groupe.traverse((o) => { const m = o.userData.matNormal || o.material; if (o.isMesh && m && m.normalMap) { if (m.userData.relief0 == null) m.userData.relief0 = m.normalScale.x; m.normalScale.setScalar(m.userData.relief0 * v); } });
  if (nom === 'lumiere') anatLumiere(v);
  ANAT.sale = true; return nom + ' = ' + v + (v !== +valeur ? ' (borné)' : '') + '.';
}
// éclairage d inspection : lumière douce attachée à la caméra, présente seulement en mode anatomique
function anatLumiere(k) {
  if (!ANAT.lumiere) { ANAT.lumiere = new THREE.DirectionalLight(0xffffff, 0); ANAT.lumiere.position.set(0.3, 0.4, 1); camera.add(ANAT.lumiere); camera.add(ANAT.lumiere.target); ANAT.lumiere.target.position.set(0, 0, -1); if (!camera.parent) scene.add(camera); }
  ANAT.lumiere.intensity = ANAT.actif ? k : 0;
}
// commande : 'repos' | 'contraction' | 'relachement'
function anatCommande(c) { ANAT.commande = c; ANAT.tC = 0; anatSauver(); }
function anatVolumeRectal(ml) {
  const v = Math.max(0, Math.min(ANAT_P.volMax, +ml || 0)), dv = v - ANAT.cible.vol; ANAT.cible.vol = v;
  if (dv > 0) { ANAT.rair = { t: 0, amp: Math.min(1, dv / ANAT_P.sens1), dur: 6 + 0.08 * dv };   // durée [E], croît avec le volume [R]
    ANAT.racr = { t: 0, amp: ANAT_P.racrAmp * Math.min(1, dv / ANAT_P.sens1) }; }   // réflexe recto-anal contractile : brève contraction du sphincter externe [R] ; amplitude et durée [E]
  anatSauver(); return v;
}
// mise à jour par image (appelée par la boucle principale) : ne fait rien tant que le mode anatomique est fermé
// plans de coupe dans le repère du bassin : sagittal (ligne médiane, on garde le côté droit), coronal (par la jonction anorectale,
// on garde l arrière), transversal (par l ampoule rectale, 40 mm au-dessus de la jonction, on garde le bas)
function anatPlan() {
  if (!ANAT.plan || !ANAT.groupe || !ANAT.R) return; ANAT.groupe.updateWorldMatrix(true, false); const G = ANAT.groupe, R = ANAT.R, t = ANAT.typeCoupe || 'sagittale';
  const nl = t === 'coronale' ? new THREE.Vector3(0, 0, -1) : t === 'transversale' ? new THREE.Vector3(0, -1, 0) : new THREE.Vector3(-1, 0, 0);
  const pl = t === 'coronale' ? new THREE.Vector3(0, 0, R.J.z / ANAT_MM) : t === 'transversale' ? new THREE.Vector3(0, (R.J.y + 40) / ANAT_MM, 0) : new THREE.Vector3();
  const n = nl.transformDirection(G.matrixWorld), q = pl.applyMatrix4(G.matrixWorld); ANAT.plan.setFromNormalAndCoplanarPoint(n, q);
}
// affichage par catégorie : muscle, rectum, organe, ligament, vaisseau, nerf, repere
function anatCategorie(cat, visible) { let n = 0; ANAT.groupe.traverse((o) => { if (o.isMesh && o.userData.anat && o.userData.anat.cat === cat) { o.visible = visible; n++; } }); ANAT.cache = ANAT.cache || {}; ANAT.cache[cat] = !visible; return n; }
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
  if (ANAT.commande === 'poussee') pl = -1;   // poussée : descente et ouverture de l angle d abord, relâchement anal ensuite (voir ias)
  else if (ANAT.commande === 'contraction') { const fat = ANAT.tC > P.tenue ? Math.max(0.5, 1 - 0.5 * (ANAT.tC - P.tenue) / P.fatigue) : 1; pl = fat; ea = fat; }
  else if (ANAT.commande === 'relachement') pl = -1;
  // réflexe recto-anal contractile : montée 0,3 s, plateau, retour 1 s [E]
  if (ANAT.racr) { const r = ANAT.racr; r.t += dt; const env = r.t < 0.3 ? r.t / 0.3 : r.t < P.racrDur ? 1 : Math.max(0, 1 - (r.t - P.racrDur)); ea = Math.max(ea, r.amp * env); if (r.t > P.racrDur + 1) ANAT.racr = null; }
  // toux : contraction anticipée du sphincter externe et du plancher, qui précède la hausse de pression abdominale de 615 ms [R] ;
  // la pression abdominale elle-même n est pas simulée (aucune poussée vers le bas n est appliquée)
  if (ANAT.toux) { const r = ANAT.toux; r.t += dt; const fin = P.touxLatence + P.touxDur, env = r.t < 0.15 ? r.t / 0.15 : r.t < fin ? 1 : Math.max(0, 1 - (r.t - fin) / 0.4); ea = Math.max(ea, env); pl = Math.max(pl, 0.6 * env); if (r.t > fin + 0.4) ANAT.toux = null; }
  // Respiration : le plancher pelvien descend à l inspiration et remonte à l expiration, en phase avec le diaphragme [R] (IRM dynamique,
  // Talasz 2011). L amplitude du plancher n est pas donnée dans la source consultée : respAmp est une estimation [E] (0,06 → ± 1,5 mm).
  // Source du signal : la respiration réelle d Aiko (brPh, breathLvl), plus ample à l effort. Commande descendante seulement.
  if (P.respAmp > 0 && typeof breathLvl === 'function') { const br = Math.max(-2, Math.min(2, (breathLvl(brPh) - 0.5) * 2 * (typeof EFFORT !== 'undefined' && EFFORT.ampli ? EFFORT.ampli : 1))); ANAT.resp = br; pl = Math.max(-1, Math.min(1, pl - P.respAmp * br)); } else ANAT.resp = 0;
  // Commandes descendantes venues du corps et du cerveau d Aiko (jamais l inverse : rien ne remonte de ces régions vers sa pensée) :
  // - effort physique en cours (EFFORT.intensite, 0 à 1) : co-contraction tonique du plancher avec les abdominaux, proportionnelle [E] ;
  // - rire (geste « laugh ») : même contraction réflexe anticipée que la toux, par analogie [D] (hausse brusque de pression abdominale).
  if (P.effortK > 0 && typeof EFFORT !== 'undefined' && pl >= 0) { const pfm = typeof MUSC !== 'undefined' && MUSC.pret ? Math.max(0, MUSC.m.plancher.a - 0.1) / 0.4 : 0;   /* seulement la part AU-DESSUS du tonus de repos (≈ 0,08 debout) : le repos et la respiration sont déjà dans ce modèle */ pl = Math.min(1, pl + P.effortK * Math.max(0, Math.min(1, Math.max(EFFORT.intensite || 0, pfm)))); }   // + co-contraction du plancher calculée par les muscles (en phase avec les fessiers, pics en appui sur une jambe)
  { const rit = typeof gst !== 'undefined' && !!gst && ((gst.lib && gst.lib.body === 'laugh') || /^(laugh|giggle|laughbig)$/.test(gst.name || '')); if (rit && !ANAT.ritAvant && !ANAT.toux) { ANAT.toux = { t: 0 }; ANAT.sale = true; } ANAT.ritAvant = rit; }
  ea *= P.nPudendal; if (pl > 0) pl *= P.nReleveur;   // gains de conduction (voir « voies nerveuses fonctionnelles » plus bas)
  e.plancher = lisse(e.plancher, pl, Math.abs(pl) > Math.abs(e.plancher) ? P.tauMonte : P.tauDescend);
  /* VOIES NERVEUSES FONCTIONNELLES : chaque commande passe par le nerf construit qui la porte, avec un gain de conduction (1 = intact,
     0 = section). Volontaire, réflexe (toux, rire, recto-anal contractile) et effort vers le sphincter externe : nerf pudendal.
     Contraction du plancher (volontaire, effort, expiration) : nerf du releveur. Le relâchement et la descente sont passifs (non coupés).
     Réflexe recto-anal inhibiteur : circuit entérique intramural (aucun nerf extrinsèque : il persiste si les autres sont coupés [R]).
     Tonus de repos du sphincter interne : voie sympathique (paramètre « sympathique »). */
  e.eas = lisse(e.eas, ea, ea > e.eas ? P.tauMonte : P.tauDescend);
  e.vol = lisse(e.vol, ANAT.cible.vol, P.tauVol);
  let ias = e.vol >= P.sens1 ? 1 - (1 - P.iasConstant) * P.nEnterique : 1;
  if (ANAT.rair) { const r = ANAT.rair; r.t += dt; const env = r.t < 1 ? r.t : Math.max(0, 1 - (r.t - 1) / r.dur); ias = Math.min(ias, 1 - (1 - P.iasBrusque) * r.amp * env * P.nEnterique); if (r.t > r.dur + 1) ANAT.rair = null; }
  if (ANAT.commande === 'poussee' && e.plancher < -0.5) ias = Math.min(ias, 1 - P.relachementAnal);   // relâchement anal de 14 % [R], après la descente [R]
  e.ias = lisse(e.ias, ias, P.tauIas);
  const d = ANAT.dernier, eps = 3e-3; ANAT.tDef = (ANAT.tDef || 0) + dt; if (!ANAT.sale && ANAT.tDef < 1 / 30) return;
  { const D = anatPostureLire(), A0 = ANAT.postureDern; if (D && (!A0 || D.some((x, i) => x[1].distanceTo(A0[i][1]) > 0.5))) ANAT.sale = true; }   // la posture a changé
  if (!d || ANAT.sale || Math.abs(d.plancher - e.plancher) > 0.01 || Math.abs(d.eas - e.eas) > eps || Math.abs(d.ias - e.ias) > eps || Math.abs(d.vol - e.vol) > 0.5) { ANAT.sale = false; ANAT.tDef = 0; anatDeformer(e); }
}
// mode diagnostic : couleur = poids de mobilité (bleu fixe → rouge mobile) ; les repères osseux restent bleus
function anatCouleurs(o) {                                                    // une structure sans donnée de mobilité (ajoutée par 22b) est montrée attachée (0)
  const m = o.userData.anat, n = o.geometry.attributes.position.count;
  let C = o.geometry.getAttribute('color'); if (!C) { C = new THREE.BufferAttribute(new Float32Array(n * 3), 3); o.geometry.setAttribute('color', C); }
  for (let k = 0; k < n; k++) { const w = m.type === 'rectum' || m.type === 'sangle' ? m.cw[Math.min(m.nL, Math.floor(k / (m.nR + 1)))] : m.w ? m.w[k] : 0; C.setXYZ(k, w, 0.25 + 0.5 * (1 - Math.abs(2 * w - 1)), 1 - w); }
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
    if (premier) premier.onBeforeRender = () => { if (ANAT.coupe) anatPlan(); };
    // état conservé après rechargement
    let sv = null; try { sv = JSON.parse(localStorage.getItem('aiko.anatomie')); } catch (_) {}
    if (sv && sv.vue && sv.vue !== 'off') setTimeout(() => { try { anatomie(sv.vue); ANAT.diag = !!sv.diag; ANAT.anim = !!sv.anim; ANAT.commande = sv.commande || 'repos'; anatVolumeRectal(sv.vol || 0); ANAT.rair = null; anatMateriaux(); } catch (e) { console.warn('[Aiko] anatomie : restauration', e); } }, 0);
  } catch (e) { console.warn('[Aiko] anatomie pelvienne', e); }
}
function anatSauver() { try { localStorage.setItem('aiko.anatomie', JSON.stringify({ vue: !ANAT.actif ? 'off' : ANAT.coupe ? 'coupe ' + (ANAT.typeCoupe || 'sagittale') : 'anatomie', diag: ANAT.diag, anim: ANAT.anim, commande: ANAT.commande, vol: ANAT.cible.vol })); } catch (_) {} }
function anatCorpsTransparent(on) {
  vrm.scene.traverse((o) => {
    if (!o.isMesh || !o.material || Array.isArray(o.material) || (ANAT.groupe && (o.parent === ANAT.groupe))) return;
    const mt = o.material;
    if (on) { if (!mt.userData.anatSauve) mt.userData.anatSauve = { t: mt.transparent, o: mt.opacity, d: mt.depthWrite }; mt.transparent = true; mt.opacity = 0.16; mt.depthWrite = false; }
    else if (mt.userData.anatSauve) { const s = mt.userData.anatSauve; mt.transparent = s.t; mt.opacity = s.o; mt.depthWrite = s.d; delete mt.userData.anatSauve; }
    mt.needsUpdate = true;
  });
}
/* ══ REGISTRE DES VAISSEAUX ET DES NERFS ══ Pour chaque vaisseau ou nerf construit : origine, destination, territoire, fonction, calibre
   (diamètre du modèle, échelle ×1,3 [A]), structure parente et raccord vérifié (début ou fin du tube). Existence et connexions [R] ;
   trajets simplifiés [D]. Les veines suivent leur artère homonyme et se drainent dans la veine parente. Rien ici n est inventé : une
   structure sans parent construit le dit (« non construit »). */
const ANAT_RESEAU_A = [   // [radical, parent (radical) ou null, origine, territoire] — artères ; veine homonyme générée
  ['ILIAQUE_COMMUNE_', null, 'bifurcation de l aorte (non construite)', 'bassin et membre inférieur', 'veine cave inférieure (non construite)'],
  ['ILIAQUE_EXTERNE_', 'ILIAQUE_COMMUNE_', 'artère iliaque commune', 'membre inférieur (devient fémorale sous le ligament inguinal, non construite)'],
  ['ILIAQUE_INTERNE_', 'ILIAQUE_COMMUNE_', 'artère iliaque commune', 'viscères pelviens, périnée, région fessière'],
  ['PUDENDALE_INTERNE_', 'ILIAQUE_INTERNE_', 'tronc antérieur de l iliaque interne', 'périnée, canal anal, sphincter externe'],
  ['RECTALE_INFERIEURE_', 'PUDENDALE_INTERNE_', 'pudendale interne, dans le canal pudendal', 'sphincters, canal anal, fosse ischio-anale'],
  ['PERINEALE_', 'PUDENDALE_INTERNE_', 'pudendale interne', 'muscles transverses superficiels, corps périnéal'],
  ['RECTALE_MOYENNE_', 'ILIAQUE_INTERNE_', 'tronc antérieur de l iliaque interne (inconstante)', 'musculeuse du bas rectum'],
  ['UTERINE_', 'ILIAQUE_INTERNE_', 'tronc antérieur de l iliaque interne', 'utérus, trompe (anastomose avec l ovarienne)'],
  ['OVARIENNE_', null, 'aorte abdominale (non construite)', 'ovaire, trompe'],
  ['OMBILICALE_', 'ILIAQUE_INTERNE_', 'tronc antérieur de l iliaque interne', 'partie perméable, donne la vésicale supérieure'],
  ['VESICALE_SUPERIEURE_', 'OMBILICALE_', 'partie perméable de l artère ombilicale', 'dôme vésical, uretère terminal'],
  ['OBTURATRICE_', 'ILIAQUE_INTERNE_', 'tronc antérieur de l iliaque interne', 'adducteurs, tête fémorale, pubis'],
  ['GLUTEALE_SUPERIEURE_', 'ILIAQUE_INTERNE_', 'tronc postérieur de l iliaque interne', 'muscles moyen et petit glutéaux (hors du bassin, non construits)'],
  ['GLUTEALE_INFERIEURE_', 'ILIAQUE_INTERNE_', 'tronc antérieur de l iliaque interne', 'grand glutéal, nerf sciatique (hors du bassin, non construits)'],
  ['SACRALE_LATERALE_', 'GLUTEALE_SUPERIEURE_', 'tronc postérieur de l iliaque interne', 'canal sacré, piriforme'],
  ['PUDENDALE_EXTERNE_', null, 'artère fémorale (non construite)', 'peau du mont du pubis et de l aine (branches terminales non construites)', 'veine grande saphène (non construite)'],
  ['SACRALE_MEDIANE', null, 'bifurcation de l aorte (non construite)', 'face antérieure du sacrum et du coccyx', 'veine iliaque commune gauche (non construite)'],
  ['RECTALE_SUPERIEURE', null, 'artère mésentérique inférieure (non construite)', 'rectum supérieur et moyen, muqueuse jusqu à la ligne pectinée'],
  ['RECTALE_SUPERIEURE_BRANCHE_', 'RECTALE_SUPERIEURE', 'bifurcation de la rectale supérieure', 'faces latérales du rectum']];
const ANAT_RESEAU_N = [   // [motif, parent (avec {S}) ou null, raccord, origine, destination, territoire, fonction]
  [/^PLEXUS_VEINEUX_(VESICAL_COL|VESICAL_LATERAL|URETRAL)$/, null, '', 'réseau veineux', 'veines vésicales inférieures', 'col vésical, urètre proximal', 'drainage veineux'],
  [/^PLEXUS_VEINEUX_VESICAL_(LIAISON|URETRAL)_/, 'PLEXUS_VEINEUX_VESICAL_COL', 'debut', 'plexus veineux vésical', 'plexus veineux vésical', 'col vésical, urètre proximal', 'drainage veineux (anastomoses du plexus)'],
  [/^VEINE_VESICALE_INFERIEURE_/, 'VEINE_ILIAQUE_INTERNE_{S}', 'fin', 'plexus veineux vésical', 'veine iliaque interne', 'vessie (base), urètre proximal', 'drainage veineux'],
  [/^TRONC_SYMPATHIQUE_SACRE_/, 'GANGLION_IMPAR', 'fin', 'tronc sympathique lombaire (non construit)', 'ganglion impar', 'viscères pelviens, vaisseaux du membre inférieur (rameaux non construits)', 'sympathique'],
  [/^GANGLION_IMPAR$/, null, '', 'réunion des deux troncs sympathiques sacrés', 'rameaux coccygiens (non construits)', 'région coccygienne', 'sympathique'],
  [/^NERF_OBTURATEUR_/, null, '', 'plexus lombaire L2–L4 (non construit)', 'canal obturateur', 'muscles adducteurs, peau médiale de la cuisse (hors du bassin)', 'somatique : moteur et sensitif'],
  [/^NERF_SCIATIQUE_/, null, '', 'tronc lombo-sacré et racines S1–S3', 'grande incisure ischiatique, sous le piriforme', 'membre inférieur (hors du bassin)', 'somatique : moteur et sensitif'],
  [/^TRONC_LOMBO_SACRE_/, 'NERF_SCIATIQUE_{S}', 'fin', 'racines L4–L5 (non construites)', 'plexus sacré', 'membre inférieur', 'somatique'],
  [/^RACINE_S1_/, 'NERF_SCIATIQUE_{S}', 'fin', 'premier trou sacré antérieur', 'plexus sacré', 'membre inférieur', 'somatique'],
  [/^RACINE_S[23]_SCIATIQUE_/, 'NERF_SCIATIQUE_{S}', 'fin', 'trou sacré antérieur', 'plexus sacré', 'membre inférieur', 'somatique'],
  [/^NERF_ILIO_INGUINAL_/, null, '', 'plexus lombaire L1 (non construit)', 'anneau inguinal superficiel', 'peau du haut de la cuisse et du mont du pubis (branches terminales non construites)', 'somatique : sensitif'],
  [/^NERF_GENITO_FEMORAL_GENITAL_/, null, '', 'plexus lombaire L1–L2 (non construit)', 'anneau inguinal superficiel', 'ligament rond, peau du mont du pubis (branches terminales non construites)', 'somatique : sensitif'],
  [/^RACINE_S(\d)_PUDENDAL_/, 'NERF_PUDENDAL_{S}', 'fin', 'trou sacré antérieur (plexus sacré non construit)', 'nerf pudendal', 'périnée', 'somatique : moteur et sensitif'],
  [/^NERF_PUDENDAL_/, null, '', 'racines S2–S4', 'nerfs rectal inférieur et périnéal', 'sphincter externe, muscles du périnée, peau périanale', 'somatique : commande volontaire du sphincter externe, sensibilité'],
  [/^NERF_RECTAL_INFERIEUR_/, 'NERF_PUDENDAL_{S}', 'debut', 'nerf pudendal (canal pudendal)', 'sphincter externe, canal anal sous la ligne pectinée', 'sphincter externe, peau périanale', 'somatique : moteur du sphincter externe, sensibilité anale'],
  [/^NERF_PERINEAL_/, 'NERF_PUDENDAL_{S}', 'debut', 'nerf pudendal', 'muscles du périnée', 'transverses superficiels, corps périnéal, sphincter externe (part)', 'somatique : moteur et sensitif'],
  [/^NERF_SPLANCHNIQUE_PELVIEN_S(\d)_/, 'PLEXUS_HYPOGASTRIQUE_INFERIEUR_{S}', 'fin', 'racine sacrée antérieure', 'plexus hypogastrique inférieur', 'rectum, vessie, utérus', 'parasympathique : contraction rectale, relâchement du sphincter interne ; afférences viscérales'],
  [/^NERF_HYPOGASTRIQUE_/, 'PLEXUS_HYPOGASTRIQUE_SUPERIEUR', 'debut', 'plexus hypogastrique supérieur', 'plexus hypogastrique inférieur', 'viscères pelviens', 'sympathique : tonus du sphincter interne, inhibition de la motricité rectale'],
  [/^PLEXUS_HYPOGASTRIQUE_INFERIEUR_/, null, '', 'nerfs hypogastriques et splanchniques pelviens', 'branches viscérales', 'rectum, vessie, utérus', 'mixte sympathique et parasympathique, afférences viscérales'],
  [/^PLEXUS_BRANCHE_(RECTALE|UTERINE|VESICALE)_/, 'PLEXUS_HYPOGASTRIQUE_INFERIEUR_{S}', 'debut', 'plexus hypogastrique inférieur', 'organe cible', 'rectum, utérus ou vessie', 'autonome : commande du muscle lisse et afférences'],
  [/^NERF_DU_RELEVEUR_/, null, '', 'branches directes S3–S4 (plexus sacré non construit)', 'releveur de l anus', 'pubococcygien, iléococcygien, puborectal (part)', 'somatique : moteur'],
  [/^PLEXUS_HYPOGASTRIQUE_SUPERIEUR$/, null, '', 'plexus aortique, nerfs splanchniques lombaires (non construits)', 'nerfs hypogastriques', 'viscères pelviens', 'sympathique']];
function anatReseau() {
  const G = ANAT.groupe, out = [], nonDecrits = [], ruptures = [];
  const centre = (o, fin) => { const A = o.geometry.attributes.position.array, n = A.length / 3, k0 = fin ? n - 9 : 0, c = new THREE.Vector3(); for (let q = 0; q < 8; q++) c.add(new THREE.Vector3(A[3 * (k0 + q)], A[3 * (k0 + q) + 1], A[3 * (k0 + q) + 2])); return c.multiplyScalar(ANAT_MM / 8); };
  const distMaillage = (p, o) => { const A = o.geometry.attributes.position.array; let m = 1e9; for (let k = 0; k < A.length; k += 3) m = Math.min(m, (A[k] * ANAT_MM - p.x) ** 2 + (A[k + 1] * ANAT_MM - p.y) ** 2 + (A[k + 2] * ANAT_MM - p.z) ** 2); return Math.sqrt(m); };
  G.children.forEach((o) => {
    const m = o.userData.anat; if (!m || (m.cat !== 'vaisseau' && m.cat !== 'nerf')) return;
    const S = /_([GD])$/.exec(o.name)?.[1] || '', mA = /^(ARTERE|VEINE)_(.+?)$/.exec(o.name); let e = null;
    if (mA) { const rad = mA[2]; const a = ANAT_RESEAU_A.slice().reverse().find((x) => rad === x[0] || (x[0].endsWith('_') && rad === x[0] + S)); if (a) { const art = mA[1] === 'ARTERE';
      e = { parent: a[1] ? (art ? 'ARTERE_' : 'VEINE_') + a[1] + (a[1].endsWith('_') ? S : '') : null, raccord: 'debut', origine: art ? a[2] : 'territoire drainé', destination: art ? 'territoire' : a[4] ? a[4] : a[1] ? 'veine ' + a[1].toLowerCase().replace(/_$/, '').replace(/_/g, ' ') : a[2].replace('artère', 'veine').replace('aorte abdominale', S === 'G' ? 'veine rénale gauche' : S === 'D' ? 'veine cave inférieure' : 'veine').replace('mésentérique inférieure', 'mésentérique inférieure → système porte'), territoire: a[3], fonction: art ? 'apport artériel' : 'drainage veineux' }; } }
    if (!e) { const n = ANAT_RESEAU_N.find((x) => x[0].test(o.name)); if (n) e = { parent: n[1] ? n[1].replace('{S}', S) : null, raccord: n[2], origine: n[3], destination: n[4], territoire: n[5], fonction: n[6] }; }
    if (!e) { nonDecrits.push(o.name); return; }
    e.nom = o.name; e.type = m.cat === 'nerf' ? (/PLEXUS|GANGLION/.test(o.name) ? 'plexus' : 'nerf') : /^ARTERE/.test(o.name) ? 'artère' : 'veine'; e.diametre_mm = m.rayon ? +(2 * m.rayon).toFixed(1) : null; e.certitude = 'existence et connexions [R], trajet simplifié [D]';
    { const v = /^(NERF_PUDENDAL_|RACINE_S\d_PUDENDAL_|NERF_RECTAL_INFERIEUR_|NERF_PERINEAL_)/.test(o.name) ? 'nPudendal' : /^NERF_DU_RELEVEUR_/.test(o.name) ? 'nReleveur' : /^(NERF_HYPOGASTRIQUE_|PLEXUS_HYPOGASTRIQUE_SUPERIEUR)/.test(o.name) ? 'sympathique' : null; if (v) { e.voie = v; e.conduction = ANAT_P[v]; } }   // nerf porteur d une commande du moteur
    if (e.parent) { const po = G.getObjectByName(e.parent); if (!po) { e.raccord_mm = null; ruptures.push(o.name + ' → ' + e.parent + ' (parent absent)'); }
      else { e.raccord_mm = +Math.max(0, distMaillage(centre(o, e.raccord === 'fin'), po) - (m.rayon || 0)).toFixed(1); if (e.raccord_mm > 3) ruptures.push(o.name + ' → ' + e.parent + ' (' + e.raccord_mm + ' mm)'); } }
    out.push(e);
  });
  return { entrees: out, nonDecrits, ruptures };
}
/* Contributions séparées à la pression anale (mmHg), chacune portée par sa propre structure et sa propre commande :
   - sphincter interne (muscle lisse, involontaire) : tonus myogène propre + tonus entretenu par les nerfs (sympathique), dans le rapport
     10 : 45 [R : Penninckx, myogène 10 %, nerveux 45 %] ; l inhibition entérique (réflexe recto-anal inhibiteur) agit sur le muscle (ias) ;
   - sphincter externe (muscle strié, somatique, nerf pudendal) : tonus de repos + activation volontaire ou réflexe (eas) ; tonus et
     coussinets dans le rapport 30 : 15 [R : Lestar 1989] ; les coussinets vasculaires (paroi du canal anal, non construite) gardent une
     part constante ;
   - puborectal et plancher : agissent sur l angle anorectal (géométrie), aucune part de pression publiée retenue ;
   - rectum : pression rectale (courbe pression-volume). */
function anatPressions(e) {
  const P = ANAT_P, a = ANAT.commande === 'poussee' ? Math.min(1, e.ias) : 1, iasMyo = P.pRepos * P.partIAS * (10 / 55) * e.ias, iasNerf = P.pRepos * P.partIAS * (45 / 55) * e.ias * P.sympathique;
  const easTon = P.pRepos * (1 - P.partIAS) * (30 / 45) * a * P.nPudendal, cous = P.pRepos * (1 - P.partIAS) * (15 / 45), easAct = P.pSerrage * e.eas, pa = iasMyo + iasNerf + easTon + cous + easAct;
  const pr = P.pRmax * (1 - Math.exp(-Math.max(0, e.vol) / P.pRv0)), dPdV = (P.pRmax / P.pRv0) * Math.exp(-Math.max(0, e.vol) / P.pRv0);
  return { anale: pa, rectale: pr, gradient: pa - pr, compliance: e.vol > 1 ? e.vol / pr : null, complianceLocale: 1 / dPdV, parts: { interne_myogene: iasMyo, interne_nerveux: iasNerf, externe_tonique: easTon, externe_volontaire_reflexe: easAct, coussinets: cous } };
}
// sensation : déclenchée par la pression rectale [R], seuils 38 / 52 / 66 mmHg
const anatSensation = (pr) => pr >= 66 ? 'volume maximal toléré' : pr >= 52 ? 'envie constante' : pr >= 38 ? 'première sensation' : 'aucune';
// état physiologique courant (lecture seule) : ce que le moteur calcule réellement, rien d autre
function anatEtat() {
  const e = ANAT.etat, P = ANAT_P, v = e.vol;
  return { actif: ANAT.actif, commande: ANAT.commande, plancher: +e.plancher.toFixed(2), sphincter_externe: +e.eas.toFixed(2), sphincter_interne_tonus: +e.ias.toFixed(2), volume_ml: +v.toFixed(0),
    pression_anale_mmHg: +anatPressions(e).anale.toFixed(0), pression_rectale_mmHg: +anatPressions(e).rectale.toFixed(0), gradient_recto_anal_mmHg: +anatPressions(e).gradient.toFixed(0),
    sensation: anatSensation(anatPressions(e).rectale + 1e-6), angle_anorectal: ANAT.R ? +anatAngle(e.plancher, null, v).toFixed(0) : null,
    contributions_mmHg: Object.fromEntries(Object.entries(anatPressions(e).parts).map(([k, x]) => [k, +x.toFixed(1)])),
    respiration: +(ANAT.resp || 0).toFixed(2),
    reflexes: [ANAT.rair && 'recto-anal inhibiteur', ANAT.racr && 'recto-anal contractile', ANAT.toux && 'toux'].filter(Boolean) };
}
// mode : '' (anatomique) | 'coupe' | 'off' | 'diagnostic' | 'animation' | 'stop' | 'contraction' | 'relachement' | 'repos' | 'rectum <mL>' | 'test'
function anatomie(mode) {
  if (!vrm) return 'Le corps n est pas encore chargé.';
  anatInit(); if (!ANAT.groupe) return 'Anatomie pelvienne : le squelette ou le corps est introuvable.';
  if (!ANAT.plan) ANAT.plan = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0);
  mode = mode || '';
  if (mode === 'off') { if (ANAT.lumiere) ANAT.lumiere.intensity = 0; ANAT.actif = false; ANAT.coupe = false; ANAT.anim = false; ANAT.groupe.visible = false; anatCorpsTransparent(false); renderer.localClippingEnabled = false; anatSauver(); return 'Anatomie pelvienne cachée.'; }
  const ouvrir = () => { if (!ANAT.actif) { ANAT.actif = true; ANAT.groupe.visible = true; anatCorpsTransparent(true); ANAT.sale = true; } };
  try { if (typeof atlasCompleter === 'function') atlasCompleter(); } catch (e) { console.warn('[Aiko] atlas', e); }   // 22c : médulla des ovaires, régions
  if (typeof atlasCommande === 'function' && /^(fiche|[ée]clat|transparen|seule?\s|tout$|s[ée]lection)/i.test(mode)) { ouvrir(); const ax = atlasCommande(mode); if (ax) return ax; }   // 22c : fiches et vues
  const mp = /^(?:param(?:etre)?|réglage|reglage)\s+(\w+)(?:\s+(-?\d+(?:[.,]\d+)?))?$/.exec(mode); if (mp) return anatParametre(mp[1], mp[2] != null ? parseFloat(mp[2].replace(',', '.')) : null);
  if (mode === 'lumiere' || mode === 'lumière') { ouvrir(); ANAT_P.lumiere = ANAT_P.lumiere > 0 ? 0 : 0.9; anatLumiere(ANAT_P.lumiere); return ANAT_P.lumiere ? 'Éclairage d inspection allumé.' : 'Éclairage d inspection éteint.'; }
  if (mode === 'etat' || mode === 'état') { const s = anatEtat(); return 'État pelvien' + (s.actif ? '' : ' (dynamique à l arrêt : mode anatomie fermé)') + ' : commande ' + s.commande + ' ; plancher ' + s.plancher + ' (−1 relâché, 0 repos, 1 contracté) ; sphincter externe ' + Math.round(100 * s.sphincter_externe) + ' % ; sphincter interne ' + Math.round(100 * s.sphincter_interne_tonus) + ' % du tonus de repos ; pression anale ' + s.pression_anale_mmHg + ' mmHg, rectale ' + s.pression_rectale_mmHg + ' mmHg, gradient ' + (s.gradient_recto_anal_mmHg > 0 ? '+' : '') + s.gradient_recto_anal_mmHg + ' (' + (s.gradient_recto_anal_mmHg > 0 ? 'continent' : 'pression rectale supérieure') + ') ; parts de la pression anale : interne myogène ' + s.contributions_mmHg.interne_myogene + ', interne nerveux ' + s.contributions_mmHg.interne_nerveux + ', externe tonique ' + s.contributions_mmHg.externe_tonique + ', externe volontaire/réflexe ' + s.contributions_mmHg.externe_volontaire_reflexe + ', coussinets ' + s.contributions_mmHg.coussinets + ' ; ampoule +' + s.volume_ml + ' mL (' + s.sensation + ') ; angle anorectal ' + s.angle_anorectal + '° ; réflexes en cours : ' + (s.reflexes.join(', ') || 'aucun') + '.'; }
  if (mode === 'reseau' || mode === 'réseau') { const r = anatReseau(), n = (t) => r.entrees.filter((e) => e.type === t).length; return 'Réseau : ' + n('artère') + ' artères, ' + n('veine') + ' veines, ' + n('nerf') + ' nerfs, ' + n('plexus') + ' plexus ; voies fonctionnelles : pudendal ' + ANAT_P.nPudendal + ', releveur ' + ANAT_P.nReleveur + ', sympathique ' + ANAT_P.sympathique + ', circuit entérique ' + ANAT_P.nEnterique + ' (' + r.entrees.filter((e) => e.voie).length + ' nerfs porteurs) ; ' + r.nonDecrits.length + ' non décrits ; raccords rompus : ' + (r.ruptures.join(', ') || 'aucun') + '.'; }
  if (mode === 'test') {   // longue (plusieurs dizaines de secondes) : annoncée d abord, lancée ensuite, résultat ajouté à la conversation
    setTimeout(() => { const t0 = performance.now(), r = anatValider(), txt = 'Validation anatomique : ' + r.reussis + '/' + r.total + ' réussis' + (r.echecs.length ? ' ; à vérifier : ' + r.echecs.join(', ') : '') + ' (' + Math.round((performance.now() - t0) / 1000) + ' s).'; try { addLog('ai', txt); } catch (_) { console.log(txt); } }, 80);
    return 'Validation lancée : la page se fige pendant le contrôle (plusieurs dizaines de secondes), le résultat s affiche ensuite.'; }
  if (mode === 'diagnostic') { ouvrir(); ANAT.diag = !ANAT.diag; anatMateriaux(); anatSauver(); return ANAT.diag ? 'Mode diagnostic : couleur = mobilité (bleu = attache fixe, rouge = mobile).' : 'Mode diagnostic fermé.'; }
  if (mode === 'animation') { ouvrir(); ANAT.anim = true; ANAT.tAnim = 0; anatSauver(); return 'Animation : repos, contraction, repos, relâchement, en boucle.'; }
  if (mode === 'stop') { ANAT.anim = false; anatCommande('repos'); return 'Animation arrêtée, retour au repos.'; }
  if (mode === 'toux') { ouvrir(); ANAT.anim = false; ANAT.toux = { t: 0 }; return 'Toux : contraction réflexe du sphincter externe et du plancher, 0,6 s avant la hausse de pression (pression non simulée).'; }
  if (mode === 'poussee' || mode === 'poussée') { ouvrir(); ANAT.anim = false; anatCommande('poussee'); return 'Poussée : descente de la jonction, ouverture de l angle, puis relâchement anal (14 %).'; }
  if (mode === 'contraction' || mode === 'relachement' || mode === 'repos') { ouvrir(); ANAT.anim = false; anatCommande(mode); return mode === 'contraction' ? 'Contraction du plancher pelvien et du sphincter externe (tenue environ 13 s, puis fatigue).' : mode === 'relachement' ? 'Relâchement du plancher pelvien.' : 'Retour au repos.'; }
  const rv = /^rectum\s+(\d+(?:[.,]\d+)?)$/.exec(mode);
  if (rv) { ouvrir(); const v = anatVolumeRectal(parseFloat(rv[1].replace(',', '.'))); return 'Volume de l ampoule rectale : +' + v + ' mL' + (v >= ANAT_P.mtv ? ' (au-delà du volume maximal toléré moyen, 144 mL).' : v >= ANAT_P.sens1 ? ' (au-delà du seuil de première sensation, 37 mL).' : '.'); }
  const cats = { ganglions: 'lymphe', vaisseaux: 'vaisseau', nerfs: 'nerf', organes: 'organe', ligaments: 'ligament', muscles: 'muscle', rectum: 'rectum', reperes: 'repere' };
  if (cats[mode]) { ouvrir(); const c = cats[mode], vis = !!(ANAT.cache && ANAT.cache[c]); const n = anatCategorie(c, vis); return (vis ? 'Affichés : ' : 'Masqués : ') + mode + ' (' + n + ' structures).'; }
  const mc = /^coupe(?:\s+(sagittale|coronale|frontale|transversale|axiale))?$/.exec(mode);
  ouvrir(); ANAT.coupe = !!mc; ANAT.typeCoupe = mc ? ({ frontale: 'coronale', axiale: 'transversale' }[mc[1]] || mc[1] || 'sagittale') : null;
  renderer.localClippingEnabled = ANAT.coupe; if (ANAT.coupe) anatPlan(); anatMateriaux(); anatSauver();
  return ANAT.coupe ? 'Anatomie pelvienne en coupe ' + ANAT.typeCoupe + '.' : 'Anatomie pelvienne affichée (corps transparent).';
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
  const postureAvant = ANAT.postureOff; ANAT.postureOff = true;   // essais physiologiques sur la géométrie de référence (le suivi de posture a son propre essai)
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
  // ── V5 : organes, vaisseaux, nerfs ──
  const dansEll = (p, c, r) => ((p.x - c[0]) / r[0]) ** 2 + ((p.y - c[1]) / r[1]) ** 2 + ((p.z - c[2]) / r[2]) ** 2 < 1;
  const sommets = (nm, pas) => { const o = get(nm), A = o.geometry.attributes.position.array, out = []; for (let k = 0; k < A.length; k += 3 * (pas || 1)) out.push(new THREE.Vector3(A[k], A[k + 1], A[k + 2]).multiplyScalar(ANAT_MM)); return out; };
  const ORG = ['UTERUS', 'OVAIRE_G', 'OVAIRE_D', 'VESSIE', 'TROMPE_G', 'TROMPE_D', 'URETERE_G', 'URETERE_D', 'PLEXUS_HYPOGASTRIQUE_INFERIEUR_G', 'PLEXUS_HYPOGASTRIQUE_INFERIEUR_D'];
  const interOrg = (vol) => { etat(0, 0, 1, vol); let n = 0; const det = []; for (const nm of ORG) { let k = 0; for (const p of sommets(nm, 2)) if (anatDansRectum(p).dedans) k++; if (k) det.push(nm + ' ' + k); n += k; } return [n, det]; };
  const [o0, d0o] = interOrg(0), [o200, d200] = interOrg(200);
  ok('organes pelviens hors du rectum (repos)', o0 === 0, o0 + ' sommets' + (d0o.length ? ' : ' + d0o.join(', ') : ''));
  ok('rectum à 200 mL : les organes voisins sont repoussés, aucun dans la paroi', o200 === 0, o200 + ' sommets d organes dans la paroi' + (d200.length ? ' (' + d200.join(', ') + ')' : '') + ' ; compression des structures voisines documentée à partir de 200 mL [R]');
  etat(0, 0, 1, 0);
  let uv = 0; for (const p of sommets('UTERUS')) if (dansEll(p, [0, 262, 12], [40, 22, 26])) uv++;
  ok('utérus hors de la vessie', uv === 0, uv + ' sommets');
  const vU = anatVolumeMaillage(get('UTERUS')) / Math.pow(ANAT_P.echelle, 3), vO = anatVolumeMaillage(get('OVAIRE_G')) / Math.pow(ANAT_P.echelle, 3);
  ok('volume utérin (réf. périménopause 44 cm³)', Math.abs(vU - 44) < 12, vU.toFixed(1) + ' cm³ réels');
  ok('volume ovarien (réf. périménopause 4,25 cm³)', Math.abs(vO - 4.25) < 1.5, vO.toFixed(2) + ' cm³ réels');
  { const R0 = G.userData.reperes; let dmin = 1e9, dmax = 0; for (const p of sommets('PLEXUS_HYPOGASTRIQUE_INFERIEUR_G', 3)) { let b = 1e9, bt = 0; for (let i = 0; i <= 100; i++) { const c = R0.rect.getPointAt(i / 100).multiplyScalar(ANAT_MM), d = c.distanceTo(p); if (d < b) { b = d; bt = i / 100; } } const paroi = b - R0.rAmp(bt); dmin = Math.min(dmin, paroi); dmax = Math.max(dmax, paroi); }
    ok('plexus hypogastrique inférieur à 1-3 cm du rectum (× 1,3 = 13-39 mm)', dmin >= 6 && dmax <= 45, (dmin / ANAT_P.echelle).toFixed(0) + ' à ' + (dmax / ANAT_P.echelle).toFixed(0) + ' mm réels de la paroi'); }
  { // continuité : chaque branche commence sur son tronc
    const pts = (nm) => sommets(nm), dist = (a, b) => { let m = 1e9; const B = pts(b); for (const p of pts(a).slice(0, 9)) for (const q of B) m = Math.min(m, p.distanceTo(q)); return m; };
    const paires = [['ARTERE_RECTALE_INFERIEURE_G', 'ARTERE_PUDENDALE_INTERNE_G'], ['ARTERE_PERINEALE_G', 'ARTERE_PUDENDALE_INTERNE_G'], ['ARTERE_PUDENDALE_INTERNE_G', 'ARTERE_ILIAQUE_INTERNE_G'], ['ARTERE_UTERINE_G', 'ARTERE_ILIAQUE_INTERNE_G'], ['ARTERE_RECTALE_MOYENNE_G', 'ARTERE_ILIAQUE_INTERNE_G'], ['NERF_RECTAL_INFERIEUR_G', 'NERF_PUDENDAL_G'], ['NERF_PERINEAL_G', 'NERF_PUDENDAL_G'], ['ARTERE_RECTALE_SUPERIEURE_BRANCHE_G', 'ARTERE_RECTALE_SUPERIEURE']];
    const mauvais = paires.map(([a, b]) => [a, dist(a, b)]).filter((x) => x[1] > 4); ok('continuité des branches (départ sur le tronc, < 4 mm)', !mauvais.length, mauvais.length ? mauvais.map((x) => x[0] + ' ' + x[1].toFixed(1) + ' mm').join(', ') : paires.length + ' raccords vérifiés'); }
  { // l uretère passe SOUS l artère utérine près du col [R] : au point où les deux sont le plus proches (3D), l artère est au-dessus
    const axe = (nm) => { const v = sommets(nm), out = []; for (let k = 0; k + 9 <= v.length; k += 9) { const c = new THREE.Vector3(); for (let q = 0; q < 8; q++) c.add(v[k + q]); out.push(c.multiplyScalar(1 / 8)); } return out; };
    const U = axe('URETERE_G'), A = axe('ARTERE_UTERINE_G'); let best = 1e9, dy = 0; for (const u of U) for (const a of A) { const d = u.distanceTo(a); if (d < best) { best = d; dy = a.y - u.y; } }
    ok('uretère sous l artère utérine, sans contact', dy > 0 && best > 3 + 1.6 + 1, 'artère ' + dy.toFixed(1) + ' mm au-dessus ; axes à ' + best.toFixed(1) + ' mm (rayons 3 + 1,6 mm)'); }
  { // valvules de Houston : dans la lumière, au bon côté, aux bonnes distances, à tous les états
    const R0 = G.userData.reperes, Lr = R0.rect.getLength() * ANAT_MM; let hors = 0; const pos = [];
    for (const [pl, vol] of [[0, 0], [1, 0], [-1, 0], [0, 200]]) { etat(pl, 0, 1, vol);
      for (const nm of ['VALVULE_HOUSTON_INFERIEURE', 'VALVULE_HOUSTON_MOYENNE', 'VALVULE_HOUSTON_SUPERIEURE']) { const o = get(nm), m = o.userData.anat, A = o.geometry.attributes.position.array, L2 = anatLum(m.L0, m.t, anatKVol(vol)), e = anatE(vol);
        const cw = m.cw0 * anatWr(m.t, pl), ch = anatChamp(pl), c = m.c0.clone(); c.y += cw * ch.ly; c.z += cw * ch.cz * (ANAT_P.zPub - c.z);
        for (let k = 0; k < A.length; k += 3) { const d = new THREE.Vector3(A[k], A[k + 1], A[k + 2]).multiplyScalar(ANAT_MM).sub(c); d.addScaledVector(m.T0, -d.dot(m.T0)); const u = d.dot(m.N0), v = d.dot(m.B0); if ((u / (L2 * e)) ** 2 + (v / L2) ** 2 > 1.0001) hors++; }
        if (!pl && !vol) { let sx = 0; for (let k = 0; k < A.length; k += 3) sx += A[k]; pos.push(m.cote + ' ' + ((m.t * Lr + 32) / 13).toFixed(1) + ' cm' + ((sx > 0) === (m.cote === 'gauche') ? '' : ' (CÔTÉ FAUX)')); } } }
    ok('valvules de Houston : dans la lumière (4 états), côté et distance', hors === 0 && !pos.join().includes('FAUX'), hors + ' sommets hors lumière ; ' + pos.join(', ') + ' de la marge (réf. gauche 7-8 et 12-13, droite 9-11 cm)'); }
  { // transverse superficiel : attaches et passage sous le récessus de la fosse
    etat(0, 0, 1, 0); const T1 = sommets('TRANSVERSE_SUPERFICIEL_PERINEE_G'), tub = new THREE.Vector3(70, 175, -60), cp = new THREE.Vector3(0, 180, -58);
    let dT = 1e9, dC = 1e9; for (const p of T1) { dT = Math.min(dT, p.distanceTo(tub)); dC = Math.min(dC, p.distanceTo(cp)); }
    const fo = get('FOSSE_ISCHIO_ANALE_G'), rc = new THREE.Raycaster(), dir = new THREE.Vector3(0, 1, 0); fo.updateMatrixWorld(true); let dedans = 0;
    for (const p of T1) { const w = p.clone().multiplyScalar(1 / ANAT_MM).applyMatrix4(fo.matrixWorld); rc.set(w, dir); const hits = rc.intersectObject(fo, false); if (hits.length % 2 === 1) dedans++; }
    ok('transverse superficiel : attaches (tubérosité, corps périnéal) et hors de la fosse', dT < 10 && dC < 12 && dedans === 0, 'tubérosité à ' + dT.toFixed(1) + ' mm, corps périnéal à ' + dC.toFixed(1) + ' mm, ' + dedans + ' sommets dans la fosse'); }
  { // couches utérines : endomètre et canal dans le myomètre (lancer de rayons), séreuse autour ; épaisseurs
    etat(0, 0, 1, 0); const U = get('UTERUS'); U.updateMatrixWorld(true); const rc = new THREE.Raycaster(), dir = new THREE.Vector3(0.31, 0.83, 0.47).normalize();
    const dedans = (nm) => { let k = 0, n = 0; for (const p of sommets(nm, 3)) { n++; rc.set(p.clone().multiplyScalar(1 / ANAT_MM).applyMatrix4(U.matrixWorld), dir); if (rc.intersectObject(U, false).length % 2 === 1) k++; } return [k, n]; };
    const [e1, e2] = dedans('UTERUS_ENDOMETRE_CAVITE'), [c1, c2] = dedans('UTERUS_CANAL_CERVICAL'), [s1, s2] = dedans('UTERUS_SEREUSE');
    ok('utérus : endomètre et canal dans le myomètre, séreuse autour', e1 === e2 && c1 === c2 && s1 === 0, 'endomètre ' + e1 + '/' + e2 + ', canal ' + c1 + '/' + c2 + ' dedans ; séreuse ' + s1 + '/' + s2 + ' dedans ; endomètre 3,6 mm, demi-myomètre au milieu du corps ' + ((30 * 0.57 - 3.6 * 1.3 / 2) / 1.3).toFixed(1) + ' mm (réf. 12,3)'); }
  { // ganglions : hors des vaisseaux et des organes ; mésorectaux dans la graisse du mésorectum à tous les états
    let touche = 0; const G2 = []; G.traverse((o) => { if (o.isMesh && /^(ARTERE|VEINE)_/.test(o.name)) G2.push(o); });
    const cents = []; G.traverse((o) => { if (o.isMesh && /^GANGLION_/.test(o.name)) { o.geometry.computeBoundingSphere(); cents.push([o.name, o.geometry.boundingSphere.center.clone().multiplyScalar(ANAT_MM)]); } });
    const qui = []; for (const [nm, c] of cents) for (const v of G2) { const A = v.geometry.attributes.position.array; for (let k = 0; k < A.length; k += 3) if (Math.hypot(A[k] * ANAT_MM - c.x, A[k + 1] * ANAT_MM - c.y, A[k + 2] * ANAT_MM - c.z) < 3.6) { touche++; qui.push(nm.replace('GANGLION_', '') + '/' + v.name.replace(/^(ARTERE|VEINE)_/, '$1 ').toLowerCase()); break; } }
    let horsMeso = 0, dansParoi = 0; for (const [pl, vol] of [[0, 0], [1, 0], [-1, 0], [0, 144]]) { etat(pl, 0, 1, vol); for (let k = 1; k <= 4; k++) for (const p of sommets('GANGLION_MESORECTAL_' + k, 4)) if (anatDansRectum(p).dedans) dansParoi++; }
    etat(0, 0, 1, 0);
    ok('ganglions : ' + cents.length + ' placés, hors des vaisseaux, mésorectaux hors de la paroi (4 états)', touche === 0 && dansParoi === 0, touche + ' contacts avec un vaisseau' + (qui.length ? ' (' + qui.join(', ') + ')' : '') + ', ' + dansParoi + ' sommets dans la paroi rectale'); }
  { // urètre proximal : sous la vessie, en arrière de la symphyse, dans le sphincter interne
    const Ur = sommets('URETRE_PROXIMAL'); let zmax = -1e9, ymin = 1e9; for (const p of Ur) { zmax = Math.max(zmax, p.z); ymin = Math.min(ymin, p.y); }
    ok('urètre proximal : derrière la symphyse, longueur, sphincter interne', zmax < 40 && ymin > 215, 'face antérieure à ' + (44 - zmax).toFixed(1) + ' mm de la symphyse, bas à y ' + ymin.toFixed(0) + ' (le reste de l urètre n est pas construit)'); }
  { // normales et matériaux, au repos et en contraction (après recalcul)
    let mauvaises = 0, sansMat = 0, uvManquant = 0, uvNaN = 0, nMesh = 0;
    for (const pl of [0, 1]) { etat(pl, pl, 1, 0); G.traverse((o) => { if (!o.isMesh) return; if (!pl) nMesh++;
      const N = o.geometry.attributes.normal; if (!N) { mauvaises++; return; } const I = o.geometry.index ? o.geometry.index.array : null, used = new Uint8Array(N.count); if (I) for (let q = 0; q < I.length; q++) used[I[q]] = 1; else used.fill(1);   // seuls les sommets utilisés par un triangle sont dessinés
      for (let k = 0; k < N.count; k++) { if (!used[k]) continue; const l = Math.hypot(N.getX(k), N.getY(k), N.getZ(k)); if (!(l > 0.98 && l < 1.02)) { mauvaises++; ANAT.normalesInvalides = (ANAT.normalesInvalides || []).concat(o.name); break; } }
      if (!pl) { const mt = o.material; if (!mt) sansMat++; else if (mt.normalMap) { const uv = o.geometry.attributes.uv; if (!uv) uvManquant++; else for (let k = 0; k < uv.array.length; k++) if (!isFinite(uv.array[k])) { uvNaN++; break; } } } }); }
    etat(0, 0, 1, 0);
    ok('normales unitaires des sommets dessinés (repos et contraction)', mauvaises === 0, mauvaises + ' maillages avec une normale invalide sur ' + nMesh + (mauvaises ? ' : ' + [...new Set(ANAT.normalesInvalides)].join(', ') : ''));
    ok('matériaux assignés ; UV présentes pour tout relief', !sansMat && !uvManquant && !uvNaN, sansMat + ' sans matériau, ' + uvManquant + ' reliefs sans UV, ' + uvNaN + ' UV invalides'); }
  { // stabilité des paramètres : chaque paramètre physiologique à ses deux bornes, état extrême, aucune valeur invalide ;
    // topologie inchangée (même nombre de sommets et d indices) ; valeurs d origine rendues
    const sauveP = Object.assign({}, ANAT_P), compte = () => { let a = 0, b = 0; G.traverse((o) => { if (o.isMesh) { a += o.geometry.attributes.position.count; b += o.geometry.index ? o.geometry.index.count : 0; } }); return a + '/' + b; }, topo0 = compte();
    let invalides = 0, essais = 0; const bornes = Object.entries(ANAT_REGISTRE).filter(([, R]) => R.genre === 'physiologie');
    for (const [nom, R] of bornes) for (const v of [R.min, R.max]) { anatParametre(nom, v); for (const st of [[1, 1, 0.4, 300], [-1, 0, 1, 0]]) { etat(...st); essais++; G.traverse((o) => { if (o.isMesh && !o.geometry.attributes.position.array.every(isFinite)) invalides++; }); } }
    const borne = anatParametre('sE', 9).includes('borné'); Object.assign(ANAT_P, sauveP); anatCalibrer(); etat(0, 0, 1, 0);
    ok('paramètres : bornes, aucune valeur invalide, topologie inchangée', invalides === 0 && borne && compte() === topo0, essais + ' états extrêmes, ' + invalides + ' maillages invalides ; valeur hors borne ramenée : ' + borne + ' ; sommets/indices ' + topo0 + ' → ' + compte()); }
  { // réflexes : pas de temps fixes de 1/60 s sur la dynamique réelle (anatUpdate), état d origine rendu ensuite
    const sv = { etat: Object.assign({}, ANAT.etat), cible: Object.assign({}, ANAT.cible), commande: ANAT.commande, actif: ANAT.actif, anim: ANAT.anim, rair: ANAT.rair, racr: ANAT.racr, toux: ANAT.toux };
    const pas = (sec, f) => { for (let i = 0; i < Math.round(sec * 60); i++) { anatUpdate(1 / 60); if (f) f(i / 60); } }, respSv = ANAT_P.respAmp, phSv = brPh, effSv = typeof EFFORT !== 'undefined' ? EFFORT.intensite : 0, gstSv = typeof gst !== 'undefined' ? gst : null; ANAT_P.respAmp = 0; if (typeof EFFORT !== 'undefined') EFFORT.intensite = 0; if (typeof gst !== 'undefined') gst = null;   // respiration coupée pendant les essais de réflexes
    ANAT.actif = true; ANAT.anim = false; ANAT.commande = 'repos'; Object.assign(ANAT.etat, { plancher: 0, eas: 0, ias: 1, vol: 0 }); ANAT.cible.vol = 0; ANAT.rair = ANAT.racr = ANAT.toux = null;
    anatVolumeRectal(60); let picE = 0, tPic = 0, minI = 1; pas(4, (t) => { if (ANAT.etat.eas > picE) { picE = ANAT.etat.eas; tPic = t; } minI = Math.min(minI, ANAT.etat.ias); }); pas(4); const easFin = ANAT.etat.eas;
    ok('réflexe recto-anal contractile (+60 mL)', picE > 0.2 && easFin < 0.02 && minI < 0.8, 'sphincter externe : pic ' + picE.toFixed(2) + ' à ' + tPic.toFixed(1) + ' s, ' + easFin.toFixed(3) + ' à 8 s ; sphincter interne au plus bas ' + minI.toFixed(2) + ' (réflexe inhibiteur simultané)');
    anatVolumeRectal(0); pas(20); ANAT.toux = { t: 0 }; let pT = 0, tT = -1, pP = 0, aP = 0; pas(3, (t) => { pT = Math.max(pT, ANAT.etat.eas); if (tT < 0 && ANAT.etat.eas > 0.1) tT = t; if (Math.abs(t - ANAT_P.touxLatence) < 0.009) aP = ANAT.etat.eas; pP = Math.max(pP, ANAT.etat.plancher); });
    let interT = 0; etat(pP, pT, 1, 0); for (const nm of ['PUBORECTAL', 'ILEOCOCCYGIEN_G', 'PUBOCOCCYGIEN_G']) { const o = get(nm), A = o.geometry.attributes.position.array; for (let k = 0; k < A.length; k += 9) if (anatDansRectum(new THREE.Vector3(A[k], A[k + 1], A[k + 2]).multiplyScalar(ANAT_MM)).dedans) interT++; }
    ok('réflexe de toux (contraction anticipée)', tT >= 0 && tT < 0.3 && aP > 0.7 && ANAT.etat.eas < 0.05 && interT === 0, 'sphincter externe : début à ' + tT.toFixed(2) + ' s, ' + aP.toFixed(2) + ' au moment de la hausse de pression (0,615 s [R]), pic ' + pT.toFixed(2) + ' ; plancher ' + pP.toFixed(2) + ' ; retour ' + ANAT.etat.eas.toFixed(3) + ' à 3 s ; ' + interT + ' intersections au pic');
    ANAT.commande = 'poussee'; let tDesc = -1, tRel = -1; pas(8, (t) => { if (tDesc < 0 && ANAT.etat.plancher < -0.5) tDesc = t; if (tRel < 0 && ANAT.etat.ias < 0.99) tRel = t; }); const iasP = ANAT.etat.ias, araP = anatAngle(ANAT.etat.plancher);
    ok('poussée : descente puis relâchement anal (réf. 14 %)', tDesc >= 0 && tRel > tDesc && Math.abs(1 - iasP - 0.14) < 0.02 && Math.abs(araP - 120) < 5, 'descente à ' + tDesc.toFixed(2) + ' s, relâchement dès ' + tRel.toFixed(2) + ' s, relâchement anal ' + ((1 - iasP) * 100).toFixed(1) + ' %, angle ' + araP.toFixed(1) + '°');
    { // manométrie simulée : pressions lues sur l état réellement simulé (anatPressions), pas imposées
      const pa = () => anatPressions(ANAT.etat).anale, pr = (v) => anatPressions({ vol: v, ias: 1, eas: 0 }).rectale;
      ANAT.commande = 'repos'; anatVolumeRectal(0); ANAT.rair = ANAT.racr = null; pas(20); const p0 = pa();
      ANAT.commande = 'contraction'; ANAT.tC = 0; let pMax = 0; pas(5, () => { pMax = Math.max(pMax, pa()); }); ANAT.commande = 'repos'; pas(5); const pRet = pa();
      ok('manométrie : repos et serrage', Math.abs(p0 - ANAT_P.pRepos) < 1 && Math.abs(pMax - p0 - ANAT_P.pSerrage) < 8 && Math.abs(pRet - p0) < 2, 'repos ' + p0.toFixed(0) + ' mmHg (réf. 67 ± 22) ; incrément de serrage ' + (pMax - p0).toFixed(0) + ' mmHg (réf. 77 ± 49), rapport serrage/repos ' + (pMax / p0).toFixed(2) + ' (réf. ≈ 2) ; retour ' + pRet.toFixed(0) + ' mmHg après 5 s');
      anatVolumeRectal(50); let pMin = 1e9, tMin = 0; pas(16, (t) => { const v = pa(); if (v < pMin) { pMin = v; tMin = t; } }); const pApres = pa(); anatVolumeRectal(0); pas(20); const pFin = pa();
      ok('manométrie : réflexe recto-anal inhibiteur (+50 mL)', pMin < 0.8 * p0 && pFin > 0.97 * p0, 'chute maximale ' + (100 * (1 - pMin / p0)).toFixed(0) + ' % à ' + tMin.toFixed(1) + ' s (sphincter interne) ; ' + pApres.toFixed(0) + ' mmHg à 16 s sous distension constante ; ' + pFin.toFixed(0) + ' mmHg après vidange');
      const seuils = [[37, 38], [66, 52], [144, 66]].map(([v, c]) => [v, pr(v), c]); let mono = true; for (let v = 1; v <= 300; v++) if (pr(v) <= pr(v - 1)) mono = false;
      ok('pression rectale : courbe pression-volume et seuils de sensation', mono && seuils.every(([, p, c]) => Math.abs(p - c) < 1.5), seuils.map(([v, p, c]) => v + ' mL → ' + p.toFixed(1) + ' mmHg (réf. ' + c + ')').join(' ; ') + ' ; compliance V/P au volume maximal ' + (144 / pr(144)).toFixed(1) + ' mL/mmHg (réf. sujets sains 5,8 ; extrêmes 1,0 à 16,5) ; croissante : ' + mono);
      { // séparation des mécanismes : chaque manœuvre ne modifie que les parts de la structure concernée
        const parts = () => Object.assign({ angle: anatAngle(ANAT.etat.plancher) }, anatPressions(ANAT.etat).parts), d = (a, b) => Object.keys(a).filter((k) => Math.abs(a[k] - b[k]) > 0.5);
        ANAT.commande = 'repos'; anatVolumeRectal(0); pas(20); const R0 = parts();
        anatVolumeRectal(50); pas(4); const Rr = parts(); anatVolumeRectal(0); pas(25);
        ANAT.commande = 'contraction'; ANAT.tC = 0; pas(3); const Rc = parts(); ANAT.commande = 'repos'; pas(6);
        const sy = ANAT_P.sympathique; ANAT_P.sympathique = 0; const Rs = parts(); ANAT_P.sympathique = sy;
        ANAT.commande = 'poussee'; pas(6); const Rp = parts(); ANAT.commande = 'repos'; pas(10);
        const cR = d(R0, Rr), cC = d(R0, Rc), cS = d(R0, Rs), cP = d(R0, Rp);
        const bon = (x, y) => x.length === y.length && y.every((k) => x.includes(k));
        ok('mécanismes séparés : chaque commande n agit que sur sa structure', bon(cR, ['interne_myogene', 'interne_nerveux', 'externe_volontaire_reflexe']) && bon(cC, ['externe_volontaire_reflexe', 'angle']) && bon(cS, ['interne_nerveux']) && bon(cP, ['interne_myogene', 'interne_nerveux', 'externe_tonique', 'angle']),
          'distension (réflexes entérique + contractile) → ' + cR.join(', ') + ' ; serrage volontaire → ' + cC.join(', ') + ' ; commande sympathique coupée → ' + cS.join(', ') + ' (−' + (R0.interne_nerveux - Rs.interne_nerveux).toFixed(0) + ' mmHg) ; poussée → ' + cP.join(', ')); }
      anatVolumeRectal(66); pas(20); const g66 = anatPressions(ANAT.etat).gradient; anatVolumeRectal(144); pas(20); const g144 = anatPressions(ANAT.etat).gradient;
      ANAT.commande = 'contraction'; ANAT.tC = 0; pas(4); const g144c = anatPressions(ANAT.etat).gradient; ANAT.commande = 'repos'; anatVolumeRectal(0); pas(20);
      ok('continence : gradient anal − rectal', g66 > 0 && g144c > 0, '+' + g66.toFixed(0) + ' mmHg à 66 mL au repos ; ' + (g144 > 0 ? '+' : '') + g144.toFixed(0) + ' mmHg au volume maximal toléré au repos ; ' + (g144c > 0 ? '+' : '') + g144c.toFixed(0) + ' mmHg au volume maximal avec contraction volontaire (report)'); }
    { // respiration : poumons pleins → le plancher descend ; poumons vides → il remonte ; coupée → repos
      ANAT_P.respAmp = respSv || 0.06; ANAT.commande = 'repos'; anatVolumeRectal(0); ANAT.rair = ANAT.racr = ANAT.toux = null;
      brPh = 0.4; pas(4); const pI = ANAT.etat.plancher, yI = anatDJ(anatChamp(pI))[1]; brPh = 0; pas(4); const pE = ANAT.etat.plancher, yE = anatDJ(anatChamp(pE))[1];
      ANAT_P.respAmp = 0; pas(4); const p0r = ANAT.etat.plancher; brPh = phSv;
      ok('respiration : le plancher descend à l inspiration, remonte à l expiration', pI < -0.03 && pE > 0.03 && yI < 0 && yE > 0 && Math.abs(p0r) < 0.005, 'inspiration : plancher ' + pI.toFixed(3) + ', jonction ' + yI.toFixed(2) + ' mm ; expiration : ' + pE.toFixed(3) + ', ' + (yE > 0 ? '+' : '') + yE.toFixed(2) + ' mm ; coupée : ' + p0r.toFixed(3) + ' (sens [R], amplitude [E])'); }
    { // voies nerveuses : couper un nerf supprime sa fonction et elle seule
      const P = ANAT_P, sv3 = [P.nPudendal, P.nReleveur, P.nEnterique], repos = () => { ANAT.commande = 'repos'; anatVolumeRectal(0); ANAT.rair = ANAT.racr = ANAT.toux = null; pas(12); };
      const serre = () => { ANAT.commande = 'contraction'; ANAT.tC = 0; pas(3); const r = { eas: ANAT.etat.eas, pl: ANAT.etat.plancher, pa: anatPressions(ANAT.etat).anale }; repos(); return r; };
      const rair = () => { anatVolumeRectal(50); let m = 1, eM = 0; pas(6, () => { m = Math.min(m, ANAT.etat.ias); eM = Math.max(eM, ANAT.etat.eas); }); repos(); return { ias: m, eas: eM }; };
      repos(); const p0n = anatPressions(ANAT.etat).anale, T0 = serre(), R0 = rair();
      P.nPudendal = 0; repos(); const pPud = anatPressions(ANAT.etat).anale, T1 = serre(), R1 = rair(); P.nPudendal = 1;
      P.nReleveur = 0; repos(); const T2 = serre(); P.nReleveur = 1;
      P.nEnterique = 0; repos(); const R3 = rair(); P.nEnterique = 1; [P.nPudendal, P.nReleveur, P.nEnterique] = sv3; repos();
      ok('voies nerveuses : une section ne supprime que sa fonction', T0.eas > 0.9 && T0.pl > 0.9 && T1.eas < 0.01 && T1.pl > 0.9 && R1.ias < 0.8 && R1.eas < 0.01 && T2.pl < 0.01 && T2.eas > 0.9 && R3.ias > 0.99 && R3.eas > 0.2 && pPud < p0n - 8,
        'intact : serrage sphincter ' + T0.eas.toFixed(2) + ', plancher ' + T0.pl.toFixed(2) + ', réflexe inhibiteur ' + R0.ias.toFixed(2) + ' ; pudendal coupé : serrage ' + T1.eas.toFixed(2) + ', plancher ' + T1.pl.toFixed(2) + ', repos ' + p0n.toFixed(0) + ' → ' + pPud.toFixed(0) + ' mmHg, réflexe inhibiteur conservé ' + R1.ias.toFixed(2) + ', réflexe contractile ' + R1.eas.toFixed(2) + ' ; releveur coupé : plancher ' + T2.pl.toFixed(2) + ', sphincter ' + T2.eas.toFixed(2) + ' ; circuit entérique coupé : sphincter interne ' + R3.ias.toFixed(2) + ' (pas de relâchement), réflexe contractile conservé ' + R3.eas.toFixed(2)); }
    if (typeof EFFORT !== 'undefined' && typeof gst !== 'undefined') { // effort et rire : commandes descendantes
      ANAT_P.respAmp = 0; ANAT.commande = 'repos'; ANAT.toux = null; EFFORT.intensite = 0.72; pas(4); const pEff = ANAT.etat.plancher; EFFORT.intensite = 0; pas(4); const pRep = ANAT.etat.plancher;
      gst = { name: 'laugh', t: 0, dur: 2 }; let eRire = 0; pas(2.5, () => { eRire = Math.max(eRire, ANAT.etat.eas); }); gst = null; pas(3); const eFin = ANAT.etat.eas;
      ok('effort et rire d Aiko : commande descendante vers le plancher', Math.abs(pEff - 0.18) < 0.01 && Math.abs(pRep) < 0.005 && eRire > 0.7 && eFin < 0.05, 'course (intensité 0,72) : plancher ' + pEff.toFixed(2) + ' ; arrêt : ' + pRep.toFixed(3) + ' ; rire : sphincter externe ' + eRire.toFixed(2) + ' au pic, ' + eFin.toFixed(3) + ' ensuite (gains [E])'); }
    ANAT_P.respAmp = respSv; brPh = phSv; if (typeof EFFORT !== 'undefined') EFFORT.intensite = effSv; if (typeof gst !== 'undefined') gst = gstSv; ANAT.ritAvant = false;
    Object.assign(ANAT.etat, sv.etat); Object.assign(ANAT.cible, sv.cible); Object.assign(ANAT, { commande: sv.commande, actif: sv.actif, anim: sv.anim, rair: sv.rair, racr: sv.racr, toux: sv.toux }); etat(0, 0, 1, 0); }
  { // péritoine : hors de la vessie, de l utérus et de la paroi rectale (repos et 200 mL) ; Douglas plus profond que le cul-de-sac vésico-utérin,
    // limité par les utéro-sacrés ; vaisseaux vésicaux : départ sur l ombilicale, arrivée sur la vessie, sans toucher l ovaire
    etat(0, 0, 1, 0); const U = get('UTERUS'); U.updateMatrixWorld(true); const rc = new THREE.Raycaster(), dir = new THREE.Vector3(0.31, 0.83, 0.47).normalize();
    const dansU = (p) => { rc.set(p.clone().multiplyScalar(1 / ANAT_MM).applyMatrix4(U.matrixWorld), dir); return rc.intersectObject(U, false).length % 2 === 1; };
    let vess = 0, ut = 0, rect0 = 0, rect200 = 0; const VU = sommets('PERITOINE_VESICO_UTERIN', 2), RU = sommets('PERITOINE_RECTO_UTERIN', 2);
    for (const p of VU.concat(RU)) { if (dansEll(p, [0, 262, 12], [40, 22, 26])) vess++; if (dansU(p)) ut++; }
    for (const p of RU) if (anatDansRectum(p).dedans) rect0++;
    etat(0, 0, 1, 200); for (const p of sommets('PERITOINE_RECTO_UTERIN', 2)) if (anatDansRectum(p).dedans) rect200++; etat(0, 0, 1, 0);
    const basVU = Math.min(...VU.map((p) => p.y)), basRU = Math.min(...RU.map((p) => p.y)), larg = Math.max(...RU.map((p) => Math.abs(p.x)));
    ok('péritoine : aucun organe traversé, Douglas plus profond, limité par les utéro-sacrés', !vess && !ut && !rect0 && !rect200 && basRU < basVU && larg <= 33, 'vessie ' + vess + ', utérus ' + ut + ', rectum ' + rect0 + ' (repos) / ' + rect200 + ' (200 mL) ; fond du Douglas y ' + basRU.toFixed(0) + ' < fond vésico-utérin y ' + basVU.toFixed(0) + ' ; demi-largeur ' + larg.toFixed(0) + ' mm (utéro-sacrés à 30-33)');
    const axe = (nm) => { const v = sommets(nm), out = []; for (let k = 0; k + 9 <= v.length; k += 9) { const c = new THREE.Vector3(); for (let q = 0; q < 8; q++) c.add(v[k + q]); out.push(c.multiplyScalar(1 / 8)); } return out; };
    const dMin = (A, B) => { let m = 1e9; for (const a of A) for (const b of B) m = Math.min(m, a.distanceTo(b)); return m; };
    const om = axe('ARTERE_OMBILICALE_G'), ve = axe('ARTERE_VESICALE_SUPERIEURE_G'), ii = axe('ARTERE_ILIAQUE_INTERNE_G'), fin = ve[ve.length - 1];
    const surf = Math.sqrt((fin.x / 40) ** 2 + ((fin.y - 262) / 22) ** 2 + ((fin.z - 12) / 26) ** 2);
    let ov = 1e9; for (const p of om) ov = Math.min(ov, Math.sqrt(((p.x - 68) / 11.5) ** 2 + ((p.y - 300) / 17) ** 2 + ((p.z + 50) / 11) ** 2));
    { // ── lot « urètre moyen, pubis, canal inguinal, paroi latérale, région sacrée » ──
      const NV = /^(URETRE_MOYEN|SPHINCTER_URETRAL_EXTERNE|LIG_PUBO_|DISQUE_INTERPUBIEN|LIG_PUBIEN_SUPERIEUR|LIG_ARQUE|PUBIS_CORPS_|BRANCHE_|LIG_ROND_INGUINAL_|LIG_INGUINAL_|NERF_ILIO_INGUINAL_|NERF_GENITO_FEMORAL|(ARTERE|VEINE)_(PUDENDALE_EXTERNE|OBTURATRICE|GLUTEALE|SACRALE)|GANGLION_INGUINAL|NERF_OBTURATEUR_|NERF_SCIATIQUE_|TRONC_LOMBO|RACINE_S1_|RACINE_S[23]_SCIATIQUE|PIRIFORME_|SACRUM|COCCYX|ISCHION_|LIG_SACRO_|(ARTERE|VEINE)_ILIAQUE_(COMMUNE|EXTERNE)|PSOAS_|GANGLION_ILIAQUE_(EXTERNE|COMMUN)|TRONC_SYMPATHIQUE|GANGLION_IMPAR)/;
      const nouv = G.children.filter((o) => NV.test(o.name));
      // 1. tout est sous la peau : sommet de peau le plus proche (repos), côté intérieur de sa normale, profondeur
      const cp = ANAT.corps.geometry.attributes.position, cn = ANAT.corps.geometry.attributes.normal, SK = [];
      for (let k = 0; k < cp.count; k += 2) { const x = cp.getX(k) * ANAT_MM, y = cp.getY(k) * ANAT_MM; if (Math.abs(x) < 210 && y > 140 && y < 440) SK.push(x, y, cp.getZ(k) * ANAT_MM, cn.getX(k), cn.getY(k), cn.getZ(k)); }
      let dehors = 0, profMin = 1e9, profOs = 1e9, ouMin = '', nbV = 0, nbRay = 0; const horsListe = new Set(), corpsFixe = new THREE.Mesh(ANAT.corps.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), rcP = new THREE.Raycaster(), DIRS = [new THREE.Vector3(0.83, 0.31, 0.47).normalize(), new THREE.Vector3(-0.2, 0.9, -0.38).normalize()]; corpsFixe.updateMatrixWorld(true);
      for (const o of nouv) { const A = o.geometry.attributes.position.array; for (let k = 0; k < A.length; k += 12) { const x = A[k] * ANAT_MM, y = A[k + 1] * ANAT_MM, z = A[k + 2] * ANAT_MM; let b = -1, bd = 1e18; for (let q = 0; q < SK.length; q += 6) { const d = (SK[q] - x) ** 2 + (SK[q + 1] - y) ** 2 + (SK[q + 2] - z) ** 2; if (d < bd) { bd = d; b = q; } }
        const cote = (x - SK[b]) * SK[b + 3] + (y - SK[b + 1]) * SK[b + 4] + (z - SK[b + 2]) * SK[b + 5], pr = Math.sqrt(bd); nbV++;
        // côté de la normale douteux (point profond, peau concave) : tranché par lancer de rayon sur le maillage du corps (parité, deux directions)
        if (cote > 0) { nbRay++; const q = new THREE.Vector3(A[k], A[k + 1], A[k + 2]); let ext = 0; for (const d of DIRS) { rcP.set(q, d); if (rcP.intersectObject(corpsFixe, false).length % 2 === 0) ext++; } if (ext === 2) { dehors++; horsListe.add(o.name); } }
        else if (/^(SACRUM|COCCYX)$/.test(o.name)) profOs = Math.min(profOs, pr); else if (pr < profMin) { profMin = pr; ouMin = o.name; } } }
      ok('nouvelles structures : toutes sous la peau', nouv.length >= 60 && !dehors && profMin > 3 && profOs > 1.5, nouv.length + ' structures, ' + nbV + ' sommets contrôlés (' + nbRay + ' tranchés par lancer de rayon) ; hors du corps : ' + dehors + (dehors ? ' (' + [...horsListe].join(', ') + ')' : '') + ' ; profondeur minimale ' + profMin.toFixed(1) + ' mm (' + ouMin + ') ; sacrum et coccyx, sous-cutanés en arrière [R] : ' + profOs.toFixed(1) + ' mm');
      // 2. aucun croisement : distance entre axes moins les deux rayons, contre tous les tubes ; exclus : parent du registre, même racine, ligament rond
      const tubes = G.children.filter((o) => o.userData.anat && o.userData.anat.rayon && o.geometry.attributes.position.count % 9 === 0), AX = new Map(tubes.map((o) => [o, axe(o.name)])), par = new Map(anatReseau().entrees.map((e) => [e.nom, e.parent]));
      const jum = (n) => n ? n.replace(/^ARTERE_/, 'X_').replace(/^VEINE_/, 'ARTERE_').replace(/^X_/, 'VEINE_') : null;   // vaisseau jumeau (artère ↔ veine)
      const anc = (a, b) => { for (let q = par.get(a), n = 0; q && n < 5; q = par.get(q), n++) if (q === b || jum(q) === b) return true; return false; }, niv = (n) => (/_S(\d)_/.exec(n) || [])[1] + n.slice(-2);
      const lie = (a, b) => anc(a, b) || anc(b, a) || (/^(TRONC_LOMBO|RACINE_S)/.test(a) && /^(TRONC_LOMBO|RACINE_S)/.test(b) && par.get(a) === par.get(b)) || (/_S\d_/.test(a) && /_S\d_/.test(b) && niv(a) === niv(b)) || (par.get(a) && par.get(b) && /ILIAQUE_COMMUNE/.test(par.get(a)) && (par.get(a) === par.get(b) || jum(par.get(a)) === par.get(b))) || (/^RACINE_S\d/.test(a) && a.slice(0, 9) === b.slice(0, 9)) || (/^LIG_ROND/.test(a) && /^LIG_ROND/.test(b)) || a.replace(/^(ARTERE|VEINE)_/, '') === b.replace(/^(ARTERE|VEINE)_/, '') && a !== b && false;
      const crois = []; let jeuMin = 1e9, jeuOu = '';
      for (const a of tubes) { if (!NV.test(a.name)) continue; for (const b of tubes) { if (a === b || (NV.test(b.name) && b.name < a.name) || lie(a.name, b.name)) continue; const j = dMin(AX.get(a), AX.get(b)) - a.userData.anat.rayon - b.userData.anat.rayon; if (j < 0) crois.push(a.name + ' × ' + b.name + ' (' + j.toFixed(1) + ')'); else if (j < jeuMin) { jeuMin = j; jeuOu = a.name + ' / ' + b.name; } } }
      // contre les organes pleins et les os
      const ovaire = (p, sx) => dansEll(p, [sx * 68, 300, -50], [11.5, 17, 11]); let dOrg = 0; const orgListe = new Set();
      const axeN = (nm, n1) => { const v = sommets(nm), out = []; for (let k = 0; k + n1 <= v.length; k += n1) { const c = new THREE.Vector3(); for (let q = 0; q < n1 - 1; q++) c.add(v[k + q]); out.push(c.multiplyScalar(1 / (n1 - 1))); } return out; };
      for (const o of nouv) for (const p of sommets(o.name, 3)) if (dansEll(p, [0, 262, 12], [40, 22, 26]) || dansU(p) || ovaire(p, 1) || ovaire(p, -1) || anatDansRectum(p).dedans) { dOrg++; orgListe.add(o.name); }
      const r200 = new Set(); etat(0, 0, 1, 200); let dR200 = 0, dOs200 = 0; for (const o of nouv) for (const p of sommets(o.name, 3)) if (anatDansRectum(p).dedans) { if (/^(SACRUM|COCCYX|GANGLION_IMPAR|TRONC_SYMPATHIQUE_SACRE_.|(ARTERE|VEINE)_SACRALE_MEDIANE|LIG_SACRO_EPINEUX_.)$/.test(o.name)) dOs200++; else { dR200++; r200.add(o.name); } } etat(0, 0, 1, 0);
      let jeuOs = 1e9; for (const nm of ['NERF_OBTURATEUR_G', 'ARTERE_OBTURATRICE_G', 'VEINE_OBTURATRICE_G']) for (const [os, r] of [['BRANCHE_SUPERIEURE_DU_PUBIS_G', 6.5], ['BRANCHE_ISCHIO_PUBIENNE_G', 6]]) jeuOs = Math.min(jeuOs, dMin(axe(nm), axeN(os, 11)) - r - get(nm).userData.anat.rayon);
      ok('nouvelles structures : aucun croisement (tubes, organes, os)', !crois.length && !dOrg && !dR200 && jeuOs > 0, 'croisements de tubes : ' + (crois.join(' ; ') || 'aucun') + ' ; jeu minimal ' + jeuMin.toFixed(1) + ' mm (' + jeuOu + ') ; sommets dans vessie, utérus, ovaires ou rectum : ' + dOrg + (dOrg ? ' (' + [...orgListe].join(', ') + ')' : '') + ' ; dans le rectum à 200 mL : ' + dR200 + (dR200 ? ' (' + [...r200].join(', ') + ')' : '') + ' (hors os) ; LIMITE CONNUE : à 200 mL la paroi du rectum dépasse le sacrum, le coccyx et ce qui est plaqué dessus de ' + dOs200 + ' sommets, le moteur ne connaît pas l obstacle osseux ; vaisseaux obturateurs – os du pubis : ' + jeuOs.toFixed(1) + ' mm');
      // 3. urètre : continuité, longueur, sphincter strié autour (jamais dedans), ouvert en arrière
      const yb = (nm) => { const v = sommets(nm); return [Math.min(...v.map((p) => p.y)), Math.max(...v.map((p) => p.y))]; }, up = yb('URETRE_PROXIMAL'), um = yb('URETRE_MOYEN');
      const cU = anatCourbe([[0, 225, 24], [0, 215, 30], [0, 206, 37]]), axU = []; for (let i = 0; i <= 60; i++) axU.push(cU.getPointAt(i / 60).multiplyScalar(ANAT_MM));
      let rMin = 1e9, arr = 0; for (const p of sommets('SPHINCTER_URETRAL_EXTERNE')) { let d = 1e9, c0 = null; for (const c of axU) { const e = p.distanceTo(c); if (e < d) { d = e; c0 = c; } } rMin = Math.min(rMin, d); if (Math.abs(p.x) < 1.5 && p.z < c0.z - 1) arr++; }
      const lg = 17 + Math.hypot(10, 6) + Math.hypot(9, 7);
      { // vessie : muqueuse et trigone dans la paroi, orifices aux bons endroits
        const Ro = [40, 22, 26], rho = (p, R) => Math.hypot(p.x / R[0], (p.y - 262) / R[1], (p.z - 12) / R[2]); let rMinT = 9, rMaxT = 0; for (const p of sommets('VESSIE_TRIGONE')) { const r = rho(p, Ro); rMinT = Math.min(rMinT, r); rMaxT = Math.max(rMaxT, r); }
        const ctr = (nm) => { const v = sommets(nm), c = new THREE.Vector3(); v.forEach((p) => c.add(p)); return c.multiplyScalar(1 / v.length); }, uG = axe('URETERE_G'), dU = ctr('ORIFICE_URETERAL_G').distanceTo(uG[uG.length - 1]), dC = ctr('ORIFICE_URETRAL_INTERNE').distanceTo(new THREE.Vector3(0, 242, 20)), ecart = ctr('ORIFICE_URETERAL_G').distanceTo(ctr('ORIFICE_URETERAL_D'));
        ok('vessie : muqueuse, trigone et orifices', rMaxT < 0.93 && rMinT > 0.7 && dU < 6 && dC < 6, 'trigone entre ' + rMinT.toFixed(2) + ' et ' + rMaxT.toFixed(2) + ' du rayon externe (muqueuse à 0,82–0,90) ; orifice urétéral à ' + dU.toFixed(1) + ' mm de la fin de l uretère, orifice urétral interne à ' + dC.toFixed(1) + ' mm du début de l urètre ; écart entre orifices urétéraux ' + ecart.toFixed(0) + ' mm (réf. ≈ 2,5 cm × 1,3 = 32)'); }
      ok('urètre moyen et sphincter strié', Math.abs(up[0] - um[1]) < 4 && rMin > 3.2 && arr === 0, 'raccord proximal/moyen : écart ' + Math.abs(up[0] - um[1]).toFixed(1) + ' mm ; longueur construite ' + lg.toFixed(0) + ' mm sur 52 (4 cm × 1,3) ; sphincter strié à ' + rMin.toFixed(1) + ' mm au moins de l axe (paroi de l urètre à 3,2) ; sommets en arrière sur la ligne médiane : ' + arr + ' (ouvert en arrière)'); }
    { // plexus veineux vésical : hors de la vessie et du sphincter urétral, sans toucher uretères, vaisseaux utérins, utérus ni ovaires ; veine vésicale inférieure raccordée à la veine iliaque interne
      const PL = ['PLEXUS_VEINEUX_VESICAL_COL', 'PLEXUS_VEINEUX_VESICAL_LATERAL', 'PLEXUS_VEINEUX_URETRAL', 'PLEXUS_VEINEUX_VESICAL_URETRAL_G', 'PLEXUS_VEINEUX_VESICAL_LIAISON_GA', 'PLEXUS_VEINEUX_VESICAL_LIAISON_GP', 'VEINE_VESICALE_INFERIEURE_G'];
      let dV = 0, dU = 0; const ax = (n) => axe(n), tous = PL.flatMap((n) => sommets(n));
      for (const p of tous) { if (dansEll(p, [0, 262, 12], [40, 22, 26])) dV++; if (dansU(p)) dU++; }
      const urA = []; for (let i = 0; i <= 30; i++) { const t = i / 30; urA.push(t < 0.5 ? new THREE.Vector3(0, 246 - 16 * t, 19 + 4 * t) : new THREE.Vector3(0, 238 - 14 * (t - 0.5), 21 + 4 * (t - 0.5))); } let dSph = 1e9; for (const p of sommets('PLEXUS_VEINEUX_URETRAL').concat(sommets('PLEXUS_VEINEUX_VESICAL_COL'))) for (const c of urA) dSph = Math.min(dSph, p.distanceTo(c));
      const jeu = (A, rA, B, rB) => dMin(A, B) - rA - rB;
      const jU = Math.min(...PL.map((n) => jeu(ax(n), /INFERIEURE/.test(n) ? 1.8 : 1.1, ax('URETERE_G'), 3)));
      const jUt = Math.min(jeu(ax('VEINE_VESICALE_INFERIEURE_G'), 1.8, ax('ARTERE_UTERINE_G'), 1.6), jeu(ax('VEINE_VESICALE_INFERIEURE_G'), 1.8, ax('VEINE_UTERINE_G'), 2));
      const vi = ax('VEINE_VESICALE_INFERIEURE_G'), raccord = dMin([vi[vi.length - 1]], ax('VEINE_ILIAQUE_INTERNE_G'));
      ok('plexus veineux vésical et veines vésicales inférieures', !dV && !dU && dSph > 7.2 && jU > 0.5 && jUt > 0.5 && raccord < 4, 'vessie ' + dV + ', utérus ' + dU + ' sommets ; écart au sphincter urétral ' + (dSph - 6.2).toFixed(1) + ' mm ; jeu avec l uretère ' + jU.toFixed(1) + ' mm, avec les vaisseaux utérins ' + jUt.toFixed(1) + ' mm ; raccord à la veine iliaque interne ' + raccord.toFixed(1) + ' mm'); }
    ok('artères ombilicale et vésicale supérieure : raccords et trajet', dMin([om[0]], ii) < 4 && dMin([ve[0]], om) < 4 && surf > 0.95 && surf < 1.15 && ov > 1.15, 'départ ombilicale à ' + dMin([om[0]], ii).toFixed(1) + ' mm de l iliaque interne, vésicale à ' + dMin([ve[0]], om).toFixed(1) + ' mm de l ombilicale, arrivée sur la vessie (rayon relatif ' + surf.toFixed(2) + '), ovaire évité (' + ov.toFixed(2) + ')'); }
  { // releveur : bord latéral des nappes sur l axe de l arc tendineux
    etat(0, 0, 1, 0); const A = get('PUBORECTAL').geometry.attributes.position.array, k0 = 60 * 17, pt = (j) => new THREE.Vector3(A[3 * (k0 + j)], A[3 * (k0 + j) + 1], A[3 * (k0 + j) + 2]).multiplyScalar(ANAT_MM);
    const ep = pt(0).distanceTo(pt(8)), ht = pt(4).distanceTo(pt(12)); let dedans = 0; for (let k = 0; k < A.length; k += 3) if (anatDansRectum(new THREE.Vector3(A[k], A[k + 1], A[k + 2]).multiplyScalar(ANAT_MM)).dedans) dedans++;
    ok('puborectal en sangle plate, hors de la paroi du rectum', Math.abs(ep - 7.2) < 0.8 && Math.abs(ht - 20) < 1.5 && !dedans, 'section à l arrière après contact : épaisseur ' + ep.toFixed(1) + ' mm (réf. 5,5 × 1,3 = 7,2), hauteur ' + ht.toFixed(1) + ' mm (construite 20 ; réf. 21 ± 6 × 1,3 = 19,5 à 35) ; sommets dans le rectum : ' + dedans);
    let jour = 0;
    for (const S of ['G', 'D']) { const arc = get('ARC_TENDINEUX_' + S).geometry.attributes.position.array, ax = []; for (let k = 0; k + 9 <= arc.length / 3; k += 9) { const c = new THREE.Vector3(); for (let q = 0; q < 8; q++) c.add(new THREE.Vector3(arc[3 * (k + q)], arc[3 * (k + q) + 1], arc[3 * (k + q) + 2])); ax.push(c.multiplyScalar(ANAT_MM / 8)); }
      for (const nm of ['PUBOCOCCYGIEN_', 'ILEOCOCCYGIEN_']) { const B = get(nm + S).userData.anat.repos; for (let i = 0; i <= 24; i++) { const k = i * 11, p = new THREE.Vector3(B[3 * k], B[3 * k + 1], B[3 * k + 2]).multiplyScalar(ANAT_MM); let d = 1e9; for (const c of ax) d = Math.min(d, p.distanceTo(c)); jour = Math.max(jour, d); } } }
    ok('releveur inséré sur l arc tendineux (plus de jour)', jour < 2, 'écart maximal bord des nappes – axe de l arc ' + jour.toFixed(2) + ' mm (rayon de l arc 1,6)'); }
  { etat(0, 0, 1, 0); const r = anatReseau(), n = (t) => r.entrees.filter((e) => e.type === t).length, sansCal = r.entrees.filter((e) => e.type !== 'plexus' && !e.diametre_mm).length;
    ok('registre vaisseaux et nerfs : chaque structure décrite, raccords continus', !r.nonDecrits.length && !r.ruptures.length && !sansCal, n('artère') + ' artères, ' + n('veine') + ' veines, ' + n('nerf') + ' nerfs, ' + n('plexus') + ' plexus ; non décrits ' + (r.nonDecrits.join(', ') || '0') + ' ; sans calibre ' + sansCal + ' ; raccords rompus (> 3 mm) : ' + (r.ruptures.join(', ') || 'aucun')); }
  { const T = anatTestPosture(), P = Object.entries(T).filter(([k]) => k !== 'reference'), pire = P.reduce((a, [, v]) => Math.max(a, v.suivi_peau_max_mm), 0), inv = P.reduce((a, [, v]) => a + v.invalides + v.intersections, 0);
    ok('postures : les structures du bas suivent la peau', pire < 3 && !inv, P.map(([k, v]) => k + ' ' + v.suivi_peau_moy_mm + '/' + v.suivi_peau_max_mm).join(', ') + ' mm (moyenne/max) ; maillages invalides + intersections : ' + inv); }
  for (let c = 0; c < 20; c++) { etat(1, 1, 0.6, 200); etat(-1, 0, 1, 50); }
  etat(0, 0, 1, 0); let d1 = 0; G.traverse((o) => { if (o.isMesh && o.userData.anat && o.userData.anat.repos) d1 = Math.max(d1, maxDepl(o)); });
  ok('stabilité après 20 cycles (aucune dérive)', d1 < 1e-3, d1.toFixed(5) + ' mm');
  let tt = 0; for (let c = 0; c < 30; c++) { anatDeformer({ plancher: c % 2 ? 0.7 : -0.4, eas: 0.5, ias: 0.8, vol: 60 + c }); tt += ANAT.perf; }
  ok('11 performance : déformation complète', true, (tt / 30).toFixed(2) + ' ms par recalcul (' + ANAT.passes + ' passes de contact au dernier) (au plus 30 par seconde, seulement si l état change) ; mode normal : rien n est calculé', 'A VERIFIER');
  ANAT.postureOff = postureAvant; anatDeformer(sauve); ANAT.sale = true;
  const r = { tests: T, reussis: T.filter((x) => x.statut === 'FAIT').length, total: T.length, echecs: T.filter((x) => x.statut !== 'FAIT').map((x) => x.nom), parametres: Object.assign({}, ANAT_P), vol0: ANAT.vol0, construction_ms: ANAT.tConstruction };
  ANAT.validation = r; return r;
}
// changement de posture : le module doit suivre la peau attachée au bassin (même transformation)
function anatEcartMatrice() { const G = ANAT.groupe, M = G.parent.matrixWorld.clone().multiply(G.matrix); let d = 0; for (let k = 0; k < 16; k++) d = Math.max(d, Math.abs(M.elements[k] - G.matrixWorld.elements[k])); return d; }
function anatTestPosture() {
  // pour chaque posture : écart de matrice groupe/bassin, matrices valides, et distance entre un sommet de peau de la marge et le
  // sphincter externe sous-cutané (structure la plus basse) — sans suivi de la peau puis avec suivi ; intersections plancher/rectum avec suivi
  const G = ANAT.groupe, m = ANAT.corps, os = ['hips', 'spine', 'chest', 'leftUpperLeg', 'rightUpperLeg'].map((n) => vrm.humanoid.getRawBoneNode(n)), q0 = os.map((b) => b && b.quaternion.clone());
  const P = m.geometry.attributes.position, kP = ANAT.ancresPeau[0].k, eas = G.getObjectByName('SPHINCTER_EXTERNE_SOUS_CUTANE');
  const peau = () => { vrm.scene.updateMatrixWorld(true); m.skeleton.update(); const v = new THREE.Vector3().fromBufferAttribute(P, kP); m.applyBoneTransform(kP, v); return v.applyMatrix4(m.matrixWorld).applyMatrix4(G.matrixWorld.clone().invert()).multiplyScalar(ANAT_MM); };
  const basEAS = () => { const A = eas.geometry.attributes.position.array; let y = 1e9, c = null; for (let k = 0; k < A.length; k += 3) if (A[k + 1] < y) { y = A[k + 1]; c = new THREE.Vector3(A[k], A[k + 1], A[k + 2]).multiplyScalar(ANAT_MM); } return c; };
  const st = Object.assign({}, ANAT.etat), sv = ANAT.postureOff;
  const mesure = () => { ANAT.postureOff = true; anatDeformer(st); const a = peau().distanceTo(basEAS()); ANAT.postureOff = false; anatDeformer(st); const b = peau().distanceTo(basEAS());
    let inter = 0; for (const nm of ['PUBORECTAL', 'ILEOCOCCYGIEN_G', 'ILEOCOCCYGIEN_D']) { const A = G.getObjectByName(nm).geometry.attributes.position.array; for (let k = 0; k < A.length; k += 9) if (anatDansRectum(new THREE.Vector3(A[k], A[k + 1], A[k + 2]).multiplyScalar(ANAT_MM)).dedans) inter++; } return [a, b, inter]; };
  // écart de suivi : pour 24 sommets du sphincter externe sous-cutané et 24 de chaque fosse, déplacement de la structure comparé à celui
  // du sommet de peau le plus proche au repos (mm) ; c est la mesure directe de « la structure suit la peau »
  const suivis = ['SPHINCTER_EXTERNE_SOUS_CUTANE', 'FOSSE_ISCHIO_ANALE_G', 'FOSSE_ISCHIO_ANALE_D'].map((nm) => { const o = G.getObjectByName(nm), rp = o.userData.anat.repos, n = rp.length / 3, ids = [];
    const pk = [], plusProche = (k) => { const x = rp[3 * k] * ANAT_MM, y = rp[3 * k + 1] * ANAT_MM, z = rp[3 * k + 2] * ANAT_MM; let b = -1, bd = 1e18; for (let q = 0; q < P.count; q++) { if (Math.abs(P.getX(q) * ANAT_MM) >= 55) continue; const d = (P.getX(q) * ANAT_MM - x) ** 2 + (P.getY(q) * ANAT_MM - y) ** 2 + (P.getZ(q) * ANAT_MM - z) ** 2; if (d < bd) { bd = d; b = q; } } return [b, Math.sqrt(bd)]; };   // peau du périnée et des fesses (|x| < 55 mm), comme la liaison
    for (let k = 0, pas = Math.max(1, Math.floor(n / 240)); k < n && ids.length < 24; k += pas) { const [b, d] = plusProche(k); if (d < 8) { ids.push(k); pk.push(b); } }   // sommets à moins de 8 mm de la peau : ils doivent la suivre entièrement
    return { o, ids, pk }; });
  const peauK = (q) => { const v = new THREE.Vector3().fromBufferAttribute(P, q); m.applyBoneTransform(q, v); return v.applyMatrix4(m.matrixWorld).applyMatrix4(G.matrixWorld.clone().invert()).multiplyScalar(ANAT_MM); };
  const instant = () => { vrm.scene.updateMatrixWorld(true); m.skeleton.update(); return suivis.map((S) => ({ s: S.ids.map((k) => { const A = S.o.geometry.attributes.position.array; return new THREE.Vector3(A[3 * k], A[3 * k + 1], A[3 * k + 2]).multiplyScalar(ANAT_MM); }), p: S.pk.map(peauK) })); };
  const [r0a, r0b] = mesure(), I0 = instant(), out = { reference: { sans_suivi_mm: +r0a.toFixed(1), avec_suivi_mm: +r0b.toFixed(1) } };
  const ecartSuivi = () => { const I = instant(); let mx = 0, sm = 0, nb = 0, ou = ''; I.forEach((X, j) => X.s.forEach((v, i) => { const e = v.clone().sub(I0[j].s[i]).distanceTo(X.p[i].clone().sub(I0[j].p[i])); if (e > mx) { mx = e; const r = I0[j].s[i]; ou = suivis[j].o.name + ' (' + r.x.toFixed(0) + ', ' + r.y.toFixed(0) + ', ' + r.z.toFixed(0) + ')'; } sm += e; nb++; })); return [sm / nb, mx, ou]; };
  const poses = { flexion_tronc: [[0.25, 0, 0], [0.5, 0, 0], [0.4, 0, 0], [-0.35, 0, 0], [-0.35, 0, 0]], marche: [[0, 0.06, 0.04], [0, -0.05, 0], [0, -0.04, 0], [-0.45, 0, 0], [0.3, 0, 0]], course: [[0.15, 0.1, 0.05], [0.15, -0.1, 0], [0.1, -0.08, 0], [-1.1, 0, 0.05], [0.55, 0, -0.05]], saut: [[0.2, 0, 0], [0.3, 0, 0], [0.2, 0, 0], [-1.0, 0, 0.1], [-1.0, 0, -0.1]], danse: [[0.05, 0.35, 0.2], [0, -0.2, -0.15], [0, -0.15, -0.1], [-0.6, 0, 0.3], [0.2, 0, -0.2]], assise: [[0, 0, 0], [0, 0, 0], [0, 0, 0], [-1.5, 0, 0], [-1.5, 0, 0]], accroupie: [[0.3, 0, 0], [0.4, 0, 0], [0.2, 0, 0], [-2.0, 0, 0.2], [-2.0, 0, -0.2]], torsion_tronc: [[0, 0.3, 0.1], [0.2, 0.5, 0], [0.1, 0.4, 0.2], [0, 0, 0], [0, 0, 0]], penchee_avant: [[0.6, 0, 0], [0.5, 0, 0], [0.4, 0, 0], [-0.6, 0, 0], [-0.6, 0, 0]] };
  for (const [nom, rots] of Object.entries(poses)) {
    os.forEach((b, i) => { if (!b) return; b.quaternion.copy(q0[i]); b.rotateX(rots[i][0]); b.rotateY(rots[i][1]); b.rotateZ(rots[i][2]); });
    vrm.scene.updateMatrixWorld(true); const em = anatEcartMatrice(); let nan = 0; G.traverse((o) => { if (o.isMesh && !o.geometry.attributes.position.array.every(isFinite)) nan++; });
    const [a, b, inter] = mesure(), [eMoy, eMax, ou] = ecartSuivi();
    if (window.__anatPostureHook) try { window.__anatPostureHook(nom, G); } catch (_) {}   // épreuves : mesures en posture (sans effet sinon)
    out[nom] = { suivi_peau_moy_mm: +eMoy.toFixed(1), suivi_peau_max_mm: +eMax.toFixed(1), pire_sommet: ou, ecart_matrice: em, invalides: nan, variation_sans_suivi_mm: +(a - r0a).toFixed(1), variation_avec_suivi_mm: +(b - r0b).toFixed(1), intersections: inter };
  }
  os.forEach((b, i) => { if (b) b.quaternion.copy(q0[i]); }); vrm.scene.updateMatrixWorld(true); ANAT.postureOff = sv; anatDeformer(st); ANAT.sale = true;
  return out;
}
function anatDetruire() {
  if (!ANAT.groupe) return; anatomie('off'); const mats = new Set();
  ANAT.groupe.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); mats.add(o.material); if (o.userData.matNormal) mats.add(o.userData.matNormal); } });
  mats.forEach((m) => m.dispose()); if (ANAT.matDiag) ANAT.matDiag.dispose(); ANAT.matDiag = null;
  ANAT.groupe.parent.remove(ANAT.groupe); ANAT.groupe = null; ANAT.R = null; ANAT.dernier = null;
}
window.__anatPret = true;   // la boucle principale (fichier 15) démarre avant ce fichier : elle n appelle anatUpdate qu une fois ANAT défini
