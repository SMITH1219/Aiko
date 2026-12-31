/* ══ CUISSES RÉALISTES (espace du corps, comme les fesses) ══
   Mesuré avant : bord intérieur de cuisse VERTICAL (13 mm du milieu sur 220 mm de haut) — une « jambe-tronc ».
   Réfs : la masse des adducteurs est très large en haut puis se rétrécit vite en descendant (atlas de surface d'Édimbourg) ;
   le triangle fémoral porte plus de graisse (contour doux) ; le vaste médial fait un galbe en goutte au-dessus du genou, côté
   interne ; les contours féminins zigzaguent (jamais de lignes droites). Ici : (1) le bord interne s'ouvre en fuseau sous les
   adducteurs → l'arc entre les jambes monte en s'affinant ; (2) galbe du vaste médial ; (3) léger creux au-dessus de ce galbe
   (le couloir du sartorius). Largeur et longueur maximales inchangées ; région périanale et zone exclue jamais touchées. */

/* ══ VENTRE FÉMININ (espace du corps) ══
   Mesuré avant : canal médian de 25 à 45 mm entre les colonnes des grands droits au-dessus du nombril, ondulations
   horizontales de 10-15 mm (intersections tendineuses saillantes, type culturiste), et bas-ventre en creux (le milieu
   recule de 92 à 68 mm du pubis au mi-ventre) avec le haut qui ressort. Sur un ventre féminin doux : sillon de la ligne
   blanche discret (quelques mm, surtout au-dessus du nombril), pas de tablette visible, et une légère convexité du bas-
   ventre. AUTO-CALIBRÉ : les profils sont mesurés sur le maillage réel, la correction est un champ (x, y) analytique,
   donc applicable à l'identique aux vêtements. Nombril et seins jamais touchés. */
const VENTRE = { fait: false, mm: 1650 / 1.9788 };
function ventreSetup() {
  if (VENTRE.fait || window.__noVentre) return; let m = null; vrm.scene.traverse((o) => { if (o.isSkinnedMesh && o.name === 'Body_corps') m = o; }); if (!m) return;
  const U = VENTRE.mm, P = m.geometry.attributes.position, n = P.count;
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // 1. profils mesurés : milieu (|x| < 10 mm) et bande latérale (18-55 mm), z avant max par tranche de 4 mm
  const y0 = 300 / U, pas = 4 / U;
  // 0. le pli sous les seins (mesuré) : le ventre s'arrête là. Avant, le champ montait jusqu'à 668 mm, 50 mm DANS le sillon entre les
  //    seins : la bande latérale y touchait la face interne des seins et le sternum était « remonté » de 38 mm → un panneau à bords
  //    verticaux entre les seins. Seins = la zone à 60-140 mm du milieu dépasse le milieu de plus de 35 mm.
  let yPli = 671 / U;
  { const pas8 = 8 / U, a = 540 / U, k8 = Math.round((720 / U - a) / pas8), M = new Float32Array(k8).fill(-9), Sn = new Float32Array(k8).fill(-9);
    for (let i = 0; i < n; i++) { const y = P.getY(i), z = P.getZ(i); if (y < a || y >= 720 / U || z < 0.03) continue; const j = Math.floor((y - a) / pas8), ax = Math.abs(P.getX(i));
      if (ax < 0.012) { if (z > M[j]) M[j] = z; } else if (ax > 0.06 && ax < 0.14) { if (z > Sn[j]) Sn[j] = z; } }
    let mPrec = -9; for (let j = 0; j < k8; j++) { if (M[j] > -8) mPrec = M[j]; if (Sn[j] > -8 && mPrec > -8 && Sn[j] - mPrec > 35 / U) { yPli = Math.min(yPli, a + j * pas8); break; } } }
  VENTRE.yPli_mm = Math.round(yPli * U);
  const y1 = Math.min(690 / U, yPli), nb = Math.max(4, Math.round((y1 - y0) / pas));   // profils mesurés SOUS les seins seulement
  const zm = new Float32Array(nb).fill(-9), zb = new Float32Array(nb).fill(-9);
  for (let i = 0; i < n; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (y < y0 || y >= y1 || z < 0.03) continue;
    const j = Math.floor((y - y0) / pas), ax = Math.abs(x);
    if (ax < 0.010) { if (z > zm[j]) zm[j] = z; } else if (ax > 0.018 && ax < 0.055) { if (z > zb[j]) zb[j] = z; } }
  const combler = (A) => { for (let j = 0; j < nb; j++) if (A[j] < -8) { let a = j - 1, b = j + 1; while (a >= 0 && A[a] < -8) a--; while (b < nb && A[b] < -8) b++;
    A[j] = a >= 0 && b < nb ? A[a] + (A[b] - A[a]) * (j - a) / (b - a) : a >= 0 ? A[a] : b < nb ? A[b] : 0; } };
  combler(zm); combler(zb);
  const lisser = (A, sig) => { const S = new Float32Array(nb), r = Math.ceil(3 * sig); for (let j = 0; j < nb; j++) { let w = 0, v = 0;
    for (let k = -r; k <= r; k++) { const q = j + k; if (q < 0 || q >= nb) continue; const g = Math.exp(-k * k / (2 * sig * sig)); w += g; v += g * A[q]; } S[j] = v / w; } return S; };
  const Sb = lisser(zb, 5), Smed = lisser(zm, 3);                                  // tablette : σ 20 mm ; milieu : σ 12 mm
  const iy = (A, y) => { const t = (y - y0) / pas, j = Math.max(0, Math.min(nb - 2, Math.floor(t))), f = Math.min(1, Math.max(0, t - j)); return A[j] + (A[j + 1] - A[j]) * f; };
  // 2. le champ (x, y, z) → Δz, identique pour le corps et les vêtements
  const yN0 = 505 / U;                                                             // le canal n'existe qu'au-dessus de ~505 mm (mesuré) ; nombril plus bas : jamais touché
  const champ = (x, y, z) => {
    if (y < 310 / U || y > yPli || z < 0.035) return 0; const ax = Math.abs(x);
    if (ax > 0.095) return 0;
    const hb = 1 - sm(Math.min(630 / U, yPli - 25 / U), Math.min(668 / U, yPli - 3 / U), y), bb = sm(310 / U, 330 / U, y);   // fondus : s'éteint JUSTE sous le pli des seins (jamais entre eux), au-dessus du pubis
    let dz = 0;
    if (y > yN0) { // UNE surface cible lisse pour tout le devant : canal, tablette et milieu convergent vers T(y) − sillon(x)
      const T = iy(Sb, y), cible = T - (3 / U) * (1 - sm(0.004, 0.022, ax)), raw = (cible - z) * sm(yN0, 560 / U, y);
      const depth = T - z, dA = (12 + 46 * (1 - sm(0.010, 0.044, ax))) / U;      // le fond du canal (profond PRÈS du milieu) doit remonter ; les parois latérales profondes, jamais
      const wf = 1 - sm(dA, dA + 22 / U, depth);
      if (raw > 0) dz += Math.min(38 / U, raw) * 0.9 * wf * (1 - sm(0.055, 0.09, ax));
      else if (ax > 0.010 && ax < 0.055) dz += Math.max(-8 / U, raw) * 0.7 * wf;   // raboter une crête : seulement dans la bande de la tablette
    }
    { // bas-ventre : légère convexité féminine (pic ~5,5 mm vers 385 mm), le creux « ventre aspiré » disparaît
      const u = (y - 320 / U) / ((468 - 320) / U);
      if (u > 0 && u < 1) dz += (5.5 / U) * Math.sin(Math.PI * u) * (1 - sm(0.045, 0.085, ax));
    }
    return dz * hb * bb;
  };
  // 3. application au corps
  const idx = m.geometry.index, tri = idx ? idx.count / 3 : n / 3;
  const orig = new Float32Array(n * 3); for (let i = 0; i < n; i++) { orig[3 * i] = P.getX(i); orig[3 * i + 1] = P.getY(i); orig[3 * i + 2] = P.getZ(i); }
  const W = new Float32Array(n); let maxDep = 0;
  for (let i = 0; i < n; i++) { const dz = champ(orig[3 * i], orig[3 * i + 1], orig[3 * i + 2]); if (!dz) continue;
    W[i] = Math.min(1, Math.abs(dz) * U / 10); P.setZ(i, orig[3 * i + 2] + dz); if (Math.abs(dz) > maxDep) maxDep = Math.abs(dz); }
  let inv = 0;
  for (let t = 0; t < tri; t++) { const a = idx ? idx.getX(3 * t) : 3 * t, c = idx ? idx.getX(3 * t + 1) : 3 * t + 1, d = idx ? idx.getX(3 * t + 2) : 3 * t + 2; if (!(W[a] || W[c] || W[d])) continue;
    const nr = (A, g) => { const ux = A(c, 0) - A(a, 0), uy = A(c, 1) - A(a, 1), uz = A(c, 2) - A(a, 2), vx = A(d, 0) - A(a, 0), vy = A(d, 1) - A(a, 1), vz = A(d, 2) - A(a, 2); g[0] = uy * vz - uz * vy; g[1] = uz * vx - ux * vz; g[2] = ux * vy - uy * vx; };
    const g0 = [0, 0, 0], g1 = [0, 0, 0]; nr((i, k) => orig[3 * i + k], g0); nr((i, k) => (k === 0 ? P.getX(i) : k === 1 ? P.getY(i) : P.getZ(i)), g1);
    if (g0[0] * g1[0] + g0[1] * g1[1] + g0[2] * g1[2] < 0) inv++; }
  P.needsUpdate = true; m.geometry.computeBoundingSphere(); try { resculptNormals(m, W); } catch (e) { console.warn('ventre : normales', e); }
  // 4. les vêtements suivent (même mécanique contrôlée que fesses et cuisses)
  const S = m.skeleton, vetements = [], vus = new Set();
  vrm.scene.traverse((o) => { if (!o.isSkinnedMesh || o === m || /^head_|^bordsMeches$/.test(o.name) || vus.has(o.geometry)) return; vus.add(o.geometry);
    const Sg = o.skeleton, mat = (nom) => { const kb = S.bones.findIndex((x) => x.name === nom), kg = Sg.bones.findIndex((x) => x.name === nom); return kb < 0 || kg < 0 ? null : new THREE.Matrix4().copy(S.boneInverses[kb]).invert().multiply(Sg.boneInverses[kg]); };
    const M = mat('Hips'), M2 = mat('Spine') || mat('LeftUpLeg'); if (!M) return;
    if (M2) { let e = 0; for (let q = 0; q < 16; q++) e = Math.max(e, Math.abs(M.elements[q] - M2.elements[q])); if (e > 1e-4) return; }
    const Mi = M.clone().invert(), A = o.geometry.attributes.position, wv = new Float32Array(A.count), v3 = new THREE.Vector3(); let k = 0, hors = false; const nouv = new Float32Array(A.count * 3);
    for (let i = 0; i < A.count; i++) { v3.set(A.getX(i), A.getY(i), A.getZ(i)).applyMatrix4(M); const dz = champ(v3.x, v3.y, v3.z); nouv[3 * i] = A.getX(i); nouv[3 * i + 1] = A.getY(i); nouv[3 * i + 2] = A.getZ(i);
      if (dz) { v3.z += dz + (dz > 0 ? (0.7 / U) * Math.min(1, dz * U / 10) : 0); v3.applyMatrix4(Mi); nouv[3 * i] = v3.x; nouv[3 * i + 1] = v3.y; nouv[3 * i + 2] = v3.z; wv[i] = Math.min(1, Math.abs(dz) * U / 10); k++; if (A.normalized && (Math.abs(v3.x) > 0.9995 || Math.abs(v3.y) > 0.9995 || Math.abs(v3.z) > 0.9995)) hors = true; } }   // + 0,7 mm d'aisance : un tissu ne se moule pas dans le creux comblé
    if (!k) return; const B = hors ? new THREE.BufferAttribute(new Float32Array(A.count * 3), 3) : A;
    for (let i = 0; i < A.count; i++) B.setXYZ(i, nouv[3 * i], nouv[3 * i + 1], nouv[3 * i + 2]); if (hors) o.geometry.setAttribute('position', B);
    B.needsUpdate = true; o.geometry.computeBoundingSphere(); try { resculptNormals(o, wv); } catch (_) {} vetements.push(o.name + ' (' + k + (hors ? ', Float32' : '') + ')'); });
  window.__ventre = { deplacement_max_mm: +(maxDep * U).toFixed(1), sommets_bouges: W.reduce((a, w) => a + (w > 0), 0), triangles_retournes: inv, vetements };
  VENTRE.fait = true;
}


/* ══ NIVEAU DE DÉTAIL DES SEINS (vitesse) ══
   L'affinage ajoute ~15 300 sommets Float32 : nécessaire de près (mamelon, aréole), coûteux de loin (mesuré : le rendu
   processeur ralentit au point de faire rater les tests de latence). Les sommets d'origine gardent leurs numéros à
   l'affinage, et toutes les sculptures (fesses, cuisses, ventre…) les déplacent aussi : le niveau « normal » = les n0
   premiers sommets du maillage fin + l'index d'avant l'affinage. Échange avec hystérésis selon la distance caméra-buste ;
   l'inspection rapproche la caméra, donc le fin revient tout seul pour les gros plans. __noSeinLod le désactive. */
function seinLodConstruire() {
  if (SEIN_LOD.gros || !SEIN_LOD.index0) return;
  let m = null; vrm.scene.traverse((o) => { if (o.isSkinnedMesh && o.name === 'Body_corps') m = o; }); if (!m) return;
  const g = m.geometry, n0 = SEIN_LOD.n0, G = new THREE.BufferGeometry();
  for (const k of Object.keys(g.attributes)) { const a = g.attributes[k]; G.setAttribute(k, new THREE.BufferAttribute(a.array.slice(0, n0 * a.itemSize), a.itemSize, a.normalized)); }
  for (const k of Object.keys(g.morphAttributes)) G.morphAttributes[k] = g.morphAttributes[k].map((a) => { const b = new THREE.BufferAttribute(a.array.slice(0, n0 * a.itemSize), a.itemSize, a.normalized); return b; });
  G.morphTargetsRelative = g.morphTargetsRelative;
  G.setIndex(new THREE.BufferAttribute(SEIN_LOD.index0, 1));
  G.boundingBox = g.boundingBox ? g.boundingBox.clone() : null; G.boundingSphere = g.boundingSphere ? g.boundingSphere.clone() : null;
  SEIN_LOD.fin = g; SEIN_LOD.gros = G; SEIN_LOD.mesh = m;
}
const _lodV = typeof THREE !== 'undefined' ? new THREE.Vector3() : null;
function seinLodTick(dt) {
  SEIN_LOD.t -= dt; if (SEIN_LOD.t > 0) return; SEIN_LOD.t = 0.25;
  if (window.__noSeinLod) { if (SEIN_LOD.mesh && SEIN_LOD.actif !== 'fin') { SEIN_LOD.mesh.geometry = SEIN_LOD.fin; SEIN_LOD.actif = 'fin'; } return; }
  if (!SEIN_LOD.gros) { try { seinLodConstruire(); } catch (e) { window.__noSeinLod = 1; console.warn('lod seins', e); } if (!SEIN_LOD.gros) return; }
  const m = SEIN_LOD.mesh; if (!m || !bones.chest) return;
  bones.chest.getWorldPosition(_lodV); const d = camera.position.distanceTo(_lodV) / (body.k || 1);
  const visee = window.__seinLodForce || (d > 2.3 ? 'gros' : d < 1.9 ? 'fin' : SEIN_LOD.actif);   // hystérésis : pas de clignotement à la frontière
  if (visee !== SEIN_LOD.actif) { m.geometry = visee === 'gros' ? SEIN_LOD.gros : SEIN_LOD.fin; SEIN_LOD.actif = visee; }
  window.__seinLodEtat = { actif: SEIN_LOD.actif, distance: +d.toFixed(2), sommets: m.geometry.attributes.position.count };
}

const CUISSES = { fait: false, mm: 1650 / 1.9788 };
function cuissesSetup() {
  if (CUISSES.fait || window.__noCuisses) return; let m = null; vrm.scene.traverse((o) => { if (o.isSkinnedMesh && o.name === 'Body_corps') m = o; }); if (!m) return;
  const S = m.skeleton, bI = (re) => S.bones.findIndex((b) => re.test(b.name)), bp = (i) => new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(S.boneInverses[i]).invert());
  const iL = bI(/^LeftUpLeg$/), iR = bI(/^RightUpLeg$/), iK = bI(/^LeftLeg$/); if (iL < 0 || iR < 0 || iK < 0) return;
  const jL = bp(iL), jR = bp(iR), yGen = bp(iK).y, cx = (jL.x + jR.x) / 2, U = CUISSES.mm;
  const MA = new THREE.Vector3(0 / U, 163 / U, -92 / U);                        // marge anale (zone exclue par la personne) : jamais touchée
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const yF0 = 168 / U, yF1 = 34 / U, dMax = 8.5 / U;                            // fuseau : de sous les adducteurs au haut de l'arc existant
  const yVM0 = yGen + 24 / U, yVM1 = yGen + 118 / U, yVM = yGen + 64 / U;       // goutte du vaste médial : centrée ~64 mm au-dessus du genou
  const champ = (x, y, z, out) => {
    out[0] = x; out[1] = y; out[2] = z; const ax = Math.abs(x - cx), sg = x >= cx ? 1 : -1;
    if (ax < 0.012 || ax > 0.205 || y > yF0 + 0.02 || y < yGen - 0.01) return 0;
    const wp = sm(0.036, 0.118, Math.hypot(x - MA.x, y - MA.y, z - MA.z));      // garde périanale stricte : RIEN ne bouge à moins de 36 mm de la marge
    let w = 0;
    { // 1. ouverture en fuseau du bord interne : int 13 mm → ~22 mm vers le bas, fondu aux deux bouts
      const ty = sm(yF1, 70 / U, y) * (1 - sm(96 / U, yF0, y));               // fuseau plein vers 70-96 mm, fondu COMPLET aux deux bouts (une coupure nette retournait des triangles : vu)
      const tx = 1 - sm(0.016, 0.075, ax);                                      // seulement la paroi interne
      const fz = 0.25 + 0.75 * sm(-0.055, 0.0, z);                             // le pont périnéal, derrière, ne s'ouvre pas (anatomie) — et ses plis ne se retournent plus
      const d = dMax * ty * tx * wp * fz; if (d > 0) { out[0] = x + sg * d; w = Math.max(w, d / dMax); }
    }
    { // 2. vaste médial : goutte interne-avant au-dessus du genou (bombé ~4,5 mm), et 3. léger creux au-dessus (couloir du sartorius)
      const intY = 0.016 + (0.086 - 0.016) * sm(yF1, yGen, y);                  // bord interne approx à cette hauteur (mesuré : 13 → 86 mm)
      const lx = (ax - intY) / 0.06, fz = sm(-0.02, 0.05, z - 0.0);             // bande interne de 60 mm, moitié avant
      if (lx > -0.1 && lx < 1.4) {
        const g = Math.exp(-((y - yVM) * (y - yVM)) / (2 * Math.pow(26 / U, 2))) * Math.exp(-(lx - 0.45) * (lx - 0.45) / (2 * 0.38 * 0.38)) * fz;
        const creux = Math.exp(-((y - (yVM1 + 14 / U)) * (y - (yVM1 + 14 / U))) / (2 * Math.pow(30 / U, 2))) * Math.exp(-(lx - 0.5) * (lx - 0.5) / (2 * 0.45 * 0.45)) * fz;
        const d = (4.5 / U) * g * (y > yVM0 && y < yVM1 ? 1 : sm(yGen, yVM0, y) * (1 - sm(yVM1, yVM1 + 30 / U, y))) - (1.1 / U) * creux;
        if (d !== 0) { out[0] = x - sg * d * 0.8; out[2] = z + Math.abs(d) * (d > 0 ? 0.45 : -0.45); w = Math.max(w, Math.abs(d) / (4.5 / U)); }
      }
    }
    return w;
  };
  const P = m.geometry.attributes.position, n = P.count, idx = m.geometry.index, tri = idx ? idx.count / 3 : n / 3;
  const orig = new Float32Array(n * 3); for (let i = 0; i < n; i++) { orig[3 * i] = P.getX(i); orig[3 * i + 1] = P.getY(i); orig[3 * i + 2] = P.getZ(i); }
  const o3 = [0, 0, 0], W = new Float32Array(n); let maxDep = 0, periBouge = 0; const invOu = [];
  for (let i = 0; i < n; i++) { W[i] = champ(orig[3 * i], orig[3 * i + 1], orig[3 * i + 2], o3);
    const dd = Math.hypot(o3[0] - orig[3 * i], o3[1] - orig[3 * i + 1], o3[2] - orig[3 * i + 2]); if (dd > maxDep) maxDep = dd;
    if (dd > 0 && Math.hypot(orig[3 * i] - MA.x, orig[3 * i + 1] - MA.y, orig[3 * i + 2] - MA.z) < 0.033) periBouge++;
    if (W[i] > 0) P.setXYZ(i, o3[0], o3[1], o3[2]); }
  let inv = 0;
  for (let t = 0; t < tri; t++) { const a = idx ? idx.getX(3 * t) : 3 * t, c = idx ? idx.getX(3 * t + 1) : 3 * t + 1, d = idx ? idx.getX(3 * t + 2) : 3 * t + 2; if (!(W[a] || W[c] || W[d])) continue;
    const nr = (A, g) => { const ux = A(c, 0) - A(a, 0), uy = A(c, 1) - A(a, 1), uz = A(c, 2) - A(a, 2), vx = A(d, 0) - A(a, 0), vy = A(d, 1) - A(a, 1), vz = A(d, 2) - A(a, 2); g[0] = uy * vz - uz * vy; g[1] = uz * vx - ux * vz; g[2] = ux * vy - uy * vx; };
    const g0 = [0, 0, 0], g1 = [0, 0, 0]; nr((i, k) => orig[3 * i + k], g0); nr((i, k) => (k === 0 ? P.getX(i) : k === 1 ? P.getY(i) : P.getZ(i)), g1);
    if (g0[0] * g1[0] + g0[1] * g1[1] + g0[2] * g1[2] < 0) { inv++; if (invOu.length < 12) invOu.push([+(orig[3 * a] * U).toFixed(0), +(orig[3 * a + 1] * U).toFixed(0), +(orig[3 * a + 2] * U).toFixed(0)]); } }
  P.needsUpdate = true; m.geometry.computeBoundingSphere(); try { resculptNormals(m, W); } catch (e) { console.warn('cuisses : normales', e); }
  // les vêtements suivent, chacun dans SON repère compressé (même mécanique contrôlée que pour les fesses)
  const vetements = [], vus = new Set();
  vrm.scene.traverse((o) => { if (!o.isSkinnedMesh || o === m || /^head_|^bordsMeches$/.test(o.name) || vus.has(o.geometry)) return; vus.add(o.geometry);
    const Sg = o.skeleton, mat = (nom) => { const kb = S.bones.findIndex((x) => x.name === nom), kg = Sg.bones.findIndex((x) => x.name === nom); return kb < 0 || kg < 0 ? null : new THREE.Matrix4().copy(S.boneInverses[kb]).invert().multiply(Sg.boneInverses[kg]); };
    const M = mat('Hips'), M2 = mat('Spine') || mat('LeftUpLeg'); if (!M) return;
    if (M2) { let e = 0; for (let q = 0; q < 16; q++) e = Math.max(e, Math.abs(M.elements[q] - M2.elements[q])); if (e > 1e-4) return; }
    const Mi = M.clone().invert(), A = o.geometry.attributes.position, wv = new Float32Array(A.count), v3 = new THREE.Vector3(); let k = 0, hors = false; const nouv = new Float32Array(A.count * 3);
    for (let i = 0; i < A.count; i++) { v3.set(A.getX(i), A.getY(i), A.getZ(i)).applyMatrix4(M); const w = champ(v3.x, v3.y, v3.z, o3); nouv[3 * i] = A.getX(i); nouv[3 * i + 1] = A.getY(i); nouv[3 * i + 2] = A.getZ(i);
      if (w > 0) { v3.set(o3[0], o3[1], o3[2]).applyMatrix4(Mi); nouv[3 * i] = v3.x; nouv[3 * i + 1] = v3.y; nouv[3 * i + 2] = v3.z; wv[i] = w; k++; if (A.normalized && (Math.abs(v3.x) > 0.9995 || Math.abs(v3.y) > 0.9995 || Math.abs(v3.z) > 0.9995)) hors = true; } }
    if (!k) return; const B = hors ? new THREE.BufferAttribute(new Float32Array(A.count * 3), 3) : A;
    for (let i = 0; i < A.count; i++) B.setXYZ(i, nouv[3 * i], nouv[3 * i + 1], nouv[3 * i + 2]); if (hors) o.geometry.setAttribute('position', B);
    B.needsUpdate = true; o.geometry.computeBoundingSphere(); try { resculptNormals(o, wv); } catch (_) {} vetements.push(o.name + ' (' + k + ')'); });
  const mmv = (x) => +(x * U).toFixed(1);
  window.__cuisses = { inv_ou: invOu, deplacement_max_mm: mmv(maxDep), sommets_bouges: W.reduce((a, w) => a + (w > 0), 0), sommets_perianaux_deplaces: periBouge, triangles_retournes: inv, vetements };
  CUISSES.fait = true;
}

const FESSE_BR = { fait: false, mm: 1650 / 1.9788, symY: 255, marge: [0, 163, -92] };
function fesseBresilienneSetup() {
  if (FESSE_BR.fait || window.__noFesseBr) return; let m = null; vrm.scene.traverse((o) => { if (o.isSkinnedMesh && o.name === 'Body_corps') m = o; }); if (!m) return;
  const S = m.skeleton, bI = (re) => S.bones.findIndex((b) => re.test(b.name)), bp = (i) => new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(S.boneInverses[i]).invert());
  const iL = bI(/^LeftUpLeg$/), iR = bI(/^RightUpLeg$/), iH = bI(/^Hips$/); if (iL < 0 || iR < 0 || iH < 0) return;
  const jL = bp(iL), jR = bp(iR), hip = bp(iH), U = FESSE_BR.mm, cx = (jL.x + jR.x) / 2, zRef = (jL.z + jR.z) / 2 - 0.010, yRamp = 0.2099 - 0.06, yBot = yRamp - 0.09, yTop = hip.y + 0.17;   // yRamp ≈ pli sous-fessier (tubérosité ischiatique − 50 mm) : la fesse ENTIÈRE monte, l'étirement est pris sous le pli, à l'arrière de la cuisse
  const ySym = FESSE_BR.symY / U, MA = new THREE.Vector3(FESSE_BR.marge[0] / U, FESSE_BR.marge[1] / U, FESSE_BR.marge[2] / U), P = m.geometry.attributes.position, n = P.count;
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const idx = m.geometry.index, tri = idx ? idx.count / 3 : n / 3;
  const profil = (A) => {                                                    // surface EXACTE : intersection des triangles avec des plans horizontaux tous les 2 mm (le maillage est trop lâche ici pour se fier aux sommets)
    const pas = 0.0024, y0 = 0.15, k = Math.round((0.42 - y0) / pas), Z = [new Float32Array(k).fill(9), new Float32Array(k).fill(9)], q = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let t = 0; t < tri; t++) { for (let c = 0; c < 3; c++) { const v = idx ? idx.getX(3 * t + c) : 3 * t + c; q[c][0] = A.getX(v); q[c][1] = A.getY(v); q[c][2] = A.getZ(v); }
      if (Math.max(q[0][2], q[1][2], q[2][2]) > zRef - 0.03) continue; const lo = Math.min(q[0][1], q[1][1], q[2][1]), hi = Math.max(q[0][1], q[1][1], q[2][1]);
      for (let j = Math.max(0, Math.ceil((lo - y0) / pas)); j <= Math.min(k - 1, Math.floor((hi - y0) / pas)); j++) { const y = y0 + j * pas;
        for (let a = 0; a < 3; a++) { const B = q[(a + 1) % 3], Aa = q[a]; if ((Aa[1] - y) * (B[1] - y) > 0 || Aa[1] === B[1]) continue; const u = (y - Aa[1]) / (B[1] - Aa[1]), x = Aa[0] + u * (B[0] - Aa[0]) - cx, z = Aa[2] + u * (B[2] - Aa[2]);
          if (Math.abs(x) < 0.04 || Math.abs(x) > 0.16) continue; const c = x > 0 ? 0 : 1; if (z < Z[c][j]) Z[c][j] = z; } } }
    return Z.map((Zc) => { let jb = -1; for (let j = 1; j < k - 1; j++) if (Zc[j] < 9 && (jb < 0 || Zc[j] < Zc[jb])) jb = j; if (jb < 1) return { y: 0, z: 9, Z: Zc, y0, pas };
      const a = Zc[jb - 1], c = Zc[jb + 1], b0 = Zc[jb], den = a - 2 * b0 + c, off = den > 1e-9 ? 0.5 * (a - c) / den : 0;
      return { y: y0 + (jb + Math.max(-1, Math.min(1, off))) * pas, z: b0 - 0.25 * (a - c) * off, Z: Zc, y0, pas }; }); };
  const av = profil(P), ya = (av[0].y + av[1].y) / 2, D = Math.min(0.05, ySym - ya); if (!(D > 0.002)) { FESSE_BR.fait = true; window.__fesseBr = { rien: 'sommet déjà au niveau du pubis', av }; return; }
  const OS = [[[0, 380, -144], 50], [[0, 360, -158], 45], [[0, 322, -174], 36], [[0, 288, -176], 28], [[0, 255, -169], 20], [[0, 236, -160], 14], [[0, 214, -157], 10], [[0, 197, -148], 8], [[0, 186, -132], 6], [[0, 186, -119], 5]].map(([p, r]) => [p.map((v) => v / U), r / U]);   // sacrum puis coccyx (22 : même courbe, rayon de l'os)
  const osDist = (x, y, z) => { let d = 9; for (let i = 0; i + 1 < OS.length; i++) { const [a, ra] = OS[i], [c, rc] = OS[i + 1], ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], L2 = ux * ux + uy * uy + uz * uz;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (y - a[1]) * uy + (z - a[2]) * uz) / L2)), px = a[0] + t * ux, py = a[1] + t * uy, pz = a[2] + t * uz; d = Math.min(d, Math.hypot(x - px, y - py, z - pz) - (ra + t * (rc - ra))); } return d; };   // distance à la surface de l'os
  const poids = (x, y, z) => { const ax = Math.abs(x - cx); if (z > zRef || y < yBot || y > yTop || ax > 0.21) return 0;
    const wz = sm(0, 0.07, zRef - z), wy = sm(yBot - 0.02, yBot + 0.03, y) * (1 - sm(yTop - 0.10, yTop, y)), wx = 1 - sm(0.15, 0.21, ax);
    const dm = Math.hypot(x - MA.x, y - MA.y, z - MA.z), wp = sm(0.035, 0.132, dm), wo = sm(0.012, 0.07, osDist(x - cx, y, z));   // peau du sillon et du sacrum/coccyx : attachée à l'os, elle ne suit pas la levée (sinon le coccyx ressortait de la peau : vu)
    return wz * wy * wx * wp * wo; };   // le sillon suit les fesses (sinon un pli se forme au bas du sillon) ; seule la région périanale est fixe
  let fPl = 0.5;                                                             // au-dessus du sommet : la fesse est TRANSLATÉE (b = 1) jusqu'à ya + fPl·(yTop − ya), puis la montée s'atténue jusqu'aux lombaires
  const b = (y) => (y < ya ? sm(yBot, yRamp, y) : 1 - sm(ya + fPl * (yTop - ya), yTop, y)), yn = ya + D;
  const champ = (x, y, z, kap, out) => { const w = poids(x, y, z); if (w <= 0) { out[0] = x; out[1] = y; out[2] = z; return 0; } const y2 = y + D * b(y) * w;
    let q = 0; if (kap > 0) { const u = (y2 - yBot) / (yn - yBot); q = u > 0 && u < 1 ? 4 * u * (1 - u) : 0; }
    else if (kap < 0) { const u = (y2 - yn) / (yTop - yn); q = u > 0 && u < 1 ? Math.pow(Math.sin(Math.PI * u), 2) * (1 - u) : 0; }
    out[0] = x; out[1] = y2; out[2] = z + kap * q * w * Math.max(0, zRef - z); return w; };
  const O = [cx, ySym, zRef];
  const volume = (A) => { let v = 0; for (let t = 0; t < tri; t++) { const a = idx ? idx.getX(3 * t) : 3 * t, c = idx ? idx.getX(3 * t + 1) : 3 * t + 1, d = idx ? idx.getX(3 * t + 2) : 3 * t + 2;
    const ax = A[3 * a] - O[0], ay = A[3 * a + 1] - O[1], az = A[3 * a + 2] - O[2], bx = A[3 * c] - O[0], by = A[3 * c + 1] - O[1], bz = A[3 * c + 2] - O[2], cx2 = A[3 * d] - O[0], cy = A[3 * d + 1] - O[1], cz = A[3 * d + 2] - O[2];
    v += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx2) + az * (bx * cy - by * cx2); } return v / 6; };
  const orig = new Float32Array(n * 3); for (let i = 0; i < n; i++) { orig[3 * i] = P.getX(i); orig[3 * i + 1] = P.getY(i); orig[3 * i + 2] = P.getZ(i); }
  const tmp = new Float32Array(n * 3), o3 = [0, 0, 0], W = new Float32Array(n);
  const appliquer = (kap) => { for (let i = 0; i < n; i++) { W[i] = champ(orig[3 * i], orig[3 * i + 1], orig[3 * i + 2], kap, o3); tmp[3 * i] = o3[0]; tmp[3 * i + 1] = o3[1]; tmp[3 * i + 2] = o3[2]; } return volume(tmp); };
  fPl = 0.5; const kap = 0, V0 = volume(orig), Va = appliquer(0), V1 = Va;   // levée pure : la fesse est translatée, sans volume ajouté ni retiré ailleurs (essayé : rendre ailleurs le creux du pli crée une bosse fausse)   // reste éventuel (normalement nul)
  let maxDep = 0, perianal = 0, inv = 0; for (let i = 0; i < n; i++) { const dd = Math.hypot(tmp[3 * i] - orig[3 * i], tmp[3 * i + 1] - orig[3 * i + 1], tmp[3 * i + 2] - orig[3 * i + 2]); if (dd > maxDep) maxDep = dd;
    if (Math.hypot(orig[3 * i] - MA.x, orig[3 * i + 1] - MA.y, orig[3 * i + 2] - MA.z) < 0.035 && dd > 0) perianal++; }
  for (let t = 0; t < tri; t++) { const a = idx ? idx.getX(3 * t) : 3 * t, c = idx ? idx.getX(3 * t + 1) : 3 * t + 1, d = idx ? idx.getX(3 * t + 2) : 3 * t + 2; if (!(W[a] || W[c] || W[d])) continue;
    const nrm = (A) => { const ux = A[3 * c] - A[3 * a], uy = A[3 * c + 1] - A[3 * a + 1], uz = A[3 * c + 2] - A[3 * a + 2], vx = A[3 * d] - A[3 * a], vy = A[3 * d + 1] - A[3 * a + 1], vz = A[3 * d + 2] - A[3 * a + 2]; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; };
    const n0 = nrm(orig), n1 = nrm(tmp); if (n0[0] * n1[0] + n0[1] * n1[1] + n0[2] * n1[2] < 0) inv++; }
  for (let i = 0; i < n; i++) if (W[i] > 0) P.setXYZ(i, tmp[3 * i], tmp[3 * i + 1], tmp[3 * i + 2]);
  P.needsUpdate = true; m.geometry.computeBoundingSphere(); try { resculptNormals(m, W); } catch (e) { console.warn('fesses : normales', e); }
  const ap = profil(P), vetements = []; const vus = new Set();
  const ignores = [];
  vrm.scene.traverse((o) => { if (!o.isSkinnedMesh || o === m || /^head_|^bordsMeches$/.test(o.name) || vus.has(o.geometry)) return; vus.add(o.geometry);
    // chaque vêtement a SON repère compressé (coordonnées ramenées à ±1 sur sa propre boîte, l'échelle étant dans les matrices de son squelette) :
    // passage exact vers le repère du corps par un os commun, M = (Binv corps)⁻¹ · Binv vêtement ; contrôlé sur un second os
    const Sg = o.skeleton, mat = (nom) => { const kb = S.bones.findIndex((x) => x.name === nom), kg = Sg.bones.findIndex((x) => x.name === nom); return kb < 0 || kg < 0 ? null : new THREE.Matrix4().copy(S.boneInverses[kb]).invert().multiply(Sg.boneInverses[kg]); };
    const M = mat('Hips'), M2 = mat('Spine') || mat('LeftUpLeg'); if (!M) { ignores.push(o.name + ' (pas d’os commun)'); return; }
    if (M2) { let e = 0; for (let q = 0; q < 16; q++) e = Math.max(e, Math.abs(M.elements[q] - M2.elements[q])); if (e > 1e-4) { ignores.push(o.name + ' (repère incohérent ' + e.toExponential(1) + ')'); return; } }
    const Mi = M.clone().invert(), A = o.geometry.attributes.position, wv = new Float32Array(A.count), nouv = new Float32Array(A.count * 3), v3 = new THREE.Vector3(); let k = 0, hors = false;
    for (let i = 0; i < A.count; i++) { v3.set(A.getX(i), A.getY(i), A.getZ(i)).applyMatrix4(M); const w = champ(v3.x, v3.y, v3.z, kap, o3); nouv[3 * i] = A.getX(i); nouv[3 * i + 1] = A.getY(i); nouv[3 * i + 2] = A.getZ(i);
      if (w > 0) { v3.set(o3[0], o3[1], o3[2]).applyMatrix4(Mi); nouv[3 * i] = v3.x; nouv[3 * i + 1] = v3.y; nouv[3 * i + 2] = v3.z; wv[i] = w; k++; if (A.normalized && (Math.abs(v3.x) > 0.9995 || Math.abs(v3.y) > 0.9995 || Math.abs(v3.z) > 0.9995)) hors = true; } }
    if (!k) return; const B = hors ? new THREE.BufferAttribute(new Float32Array(A.count * 3), 3) : A;   // hors de ±1 : passage sans perte en Float32 (mêmes valeurs)
    for (let i = 0; i < A.count; i++) B.setXYZ(i, nouv[3 * i], nouv[3 * i + 1], nouv[3 * i + 2]); if (hors) o.geometry.setAttribute('position', B);
    B.needsUpdate = true; o.geometry.computeBoundingSphere(); try { resculptNormals(o, wv); } catch (_) {} vetements.push(o.name + ' (' + k + (hors ? ', Float32' : '') + ')'); });
  const largeur = (A, y) => { let lo = 9, hi = -9; for (let t = 0; t < tri; t++) { const v = [0, 1, 2].map((c) => (idx ? idx.getX(3 * t + c) : 3 * t + c)); for (let a = 0; a < 3; a++) { const p0 = v[a], p1 = v[(a + 1) % 3], y0 = A.getY(p0), y1 = A.getY(p1); if ((y0 - y) * (y1 - y) > 0 || y0 === y1) continue; const u = (y - y0) / (y1 - y0), z = A.getZ(p0) + u * (A.getZ(p1) - A.getZ(p0)); if (z > zRef - 0.05) continue; const x = A.getX(p0) + u * (A.getX(p1) - A.getX(p0)); lo = Math.min(lo, x); hi = Math.max(hi, x); } } return hi - lo; };
  const larAv = (() => { const T = new THREE.BufferAttribute(orig, 3); return largeur(T, ya); })(), larAp = largeur(P, yn);
  const mmv = (x) => +(x * U).toFixed(1), cm3 = (v) => +(v * U * U * U / 1000).toFixed(1);
  window.__fesseBr = { profil_avant: av.map((a) => Array.from(a.Z).map((z) => mmv(z))), profil_apres: ap.map((a) => Array.from(a.Z).map((z) => mmv(z))), profil_y0_mm: mmv(av[0].y0), profil_pas_mm: mmv(av[0].pas), ecart_volume_sans_compensation_cm3: cm3(Va - V0), unite_mm: +U.toFixed(1), symphyse_mm: FESSE_BR.symY, sommet_avant_mm: av.map((a) => mmv(a.y)), sommet_apres_mm: ap.map((a) => mmv(a.y)), montee_mm: mmv(D),
    projection_avant_mm: av.map((a) => mmv(zRef - a.z)), projection_apres_mm: ap.map((a) => mmv(zRef - a.z)), largeur_au_sommet_avant_mm: mmv(larAv), largeur_au_sommet_apres_mm: mmv(larAp), kappa: kap, plateau_translation: fPl, volume_avant_cm3: cm3(V0), ecart_volume_cm3: cm3(V1 - V0), ecart_volume_pourcent: +((V1 - V0) / V0 * 100).toFixed(4),
    deplacement_max_mm: mmv(maxDep), sommets_perianaux_deplaces: perianal, triangles_retournes: inv, sommets_bouges: W.reduce((a, w) => a + (w > 0), 0), vetements, vetements_ignores: ignores };
  FESSE_BR.fait = true;
}
/* Plan du milieu du sillon, recalculé à CHAQUE image depuis l'os du bassin (contact des deux parois, 04 ; ouverture, 19c).
   Installé à chaque lancement, HORS de la chaîne mise en cache : rejouée depuis le cache (04b), l'étape « sillon » restaure ses données
   mais ne réinstallait pas ce calcul → plan figé à « désactivé » (w = 99), contact coupé dès le 2e lancement (mesuré). Le décalage du vrai milieu
   (LIS.oMid, mesuré par cleftSetup) fait partie des données mémorisées. */
function sillonPlanSetup() {
  let m = null; vrm.scene.traverse((o) => { if (o.isSkinnedMesh && o.name === 'Body_corps' && o.geometry.attributes.aPack) m = o; });
  if (!m || !bones.hips || m.userData.__planMid) return false;
  m.userData.__planMid = true;
  const hp = bones.hips, inv = new THREE.Matrix4(), q = new THREE.Quaternion(), p0 = new THREE.Vector3(), n0 = new THREE.Vector3(), avant = m.onBeforeRender;
  m.onBeforeRender = function (...a) { try { avant.apply(this, a); } catch (_) {}
    try { const oC = (LIS.oMid && LIS.oMid.decalage) || 0; hp.getWorldPosition(p0); hp.getWorldQuaternion(q); n0.set(1, 0, 0).applyQuaternion(q); inv.copy(m.matrixWorld).invert(); p0.applyMatrix4(inv); n0.transformDirection(inv); LIS.uMid.value.set(n0.x, n0.y, n0.z, n0.dot(p0) + (window.__nooMid ? 0 : oC)); } catch (_) {} };
  return true;
}
function cleftSetup() {
  try {
    let m = null; vrm.scene.traverse((o) => { if (o.isSkinnedMesh && o.name === 'Body_corps') m = o; });
    if (!m || m.geometry.attributes.aCleft || !bones.hips || !bones.lToes) return;
    const H = bones.hips.getWorldPosition(new THREE.Vector3()), f = bones.lToes.getWorldPosition(new THREE.Vector3()).sub(bones.lFoot.getWorldPosition(new THREE.Vector3()));
    f.y = 0; f.normalize(); const side = new THREE.Vector3(0, 1, 0).cross(f).normalize();
    const P = m.geometry.attributes.position, A = new Float32Array(P.count), V = new THREE.Vector3();
    m.updateWorldMatrix(true, false);
    const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    for (let i = 0; i < P.count; i++) {
      m.getVertexPosition(i, V); V.applyMatrix4(m.matrixWorld).sub(H);
      const lat = Math.abs(V.dot(side)), back = -V.dot(f), y = V.y;
      A[i] = (0.55 * (1 - sm(0.01, 0.05, lat)) + 0.45 * (1 - sm(0.004, 0.018, lat))) * sm(-0.03, 0.03, back) * sm(-0.27, -0.17, y) * (1 - sm(0.03, 0.1, y));
    }
    m.geometry.setAttribute('aCleft', new THREE.BufferAttribute(A, 1));
    // Contact au milieu : faces internes des fesses (côté = signe de x au repos, poids fondu sur les bords) ; à chaque image, plan du milieu
    // du bassin (os du bassin) ramené dans le repère du maillage. Une fesse qui passerait de l'autre côté s'arrête contre ce plan.
    { const Cn = new Float32Array(P.count);
      for (let i = 0; i < P.count; i++) { m.getVertexPosition(i, V); V.applyMatrix4(m.matrixWorld).sub(H); const lat = Math.abs(V.dot(side)), back = -V.dot(f), y = V.y;
        Cn[i] = Math.sign(P.getX(i) || 1) * (1 - sm(0.035, 0.065, lat)) * sm(-0.02, 0.02, back) * sm(-0.30, -0.20, y) * (1 - sm(0.02, 0.08, y)); }
      packSet(m.geometry, 3, Cn);
      const hp = bones.hips, inv = new THREE.Matrix4(), q = new THREE.Quaternion(), p0 = new THREE.Vector3(), n0 = new THREE.Vector3();
      // Le plan passe par le VRAI milieu du corps : l'os du bassin est décalé de quelques mm (mesuré : la paroi gauche « traversait » de 5 à 15 mm debout,
      // la droite jamais → le contact aplatissait sans cesse la paroi gauche). Décalage moyen des sommets de la ligne médiane (x de repos ≈ 0), mesuré une fois.
      let oC = 0;
      try { m.updateMatrixWorld(true); hp.getWorldPosition(p0); hp.getWorldQuaternion(q); n0.set(1, 0, 0).applyQuaternion(q); inv.copy(m.matrixWorld).invert(); p0.applyMatrix4(inv); n0.transformDirection(inv);
        let sm_ = 0, nm_ = 0; const L = new THREE.Vector3(), Wv = new THREE.Vector3();
        for (let i = 0; i < P.count; i++) if (Math.abs(P.getX(i)) < 0.0015 && P.getZ(i) < -0.08 && P.getY(i) > 0.05 && P.getY(i) < 0.45) { m.getVertexPosition(i, Wv); L.copy(Wv); sm_ += n0.dot(L) - n0.dot(p0); nm_++; }
        if (nm_ > 5) oC = sm_ / nm_; LIS.oMid = { decalage: +oC.toFixed(5), n: nm_ }; } catch (_) {}
      // le calcul du plan à chaque image n'est PAS installé ici : cette étape est rejouée depuis le cache du corps (04b), qui ne restaure que des données ; voir sillonPlanSetup()
    }
    // Bassin, fesses, entrejambe : la texture d'origine se raccorde mal sur la ligne du milieu (coupure d'éclairage, rouge) ;
    // la peau y prend une couleur continue, fondue sur les bords de la zone.
    const U = new Float32Array(P.count);
    for (let i = 0; i < P.count; i++) {
      m.getVertexPosition(i, V); V.applyMatrix4(m.matrixWorld).sub(H);
      const lat = Math.abs(V.dot(side)), y = V.y;
      { const F = window.__uniF ?? 0;   // fondu élargi : plus de rectangle clair visible sur la hanche
        U[i] = F ? (1 - sm(0.10, 0.32, lat)) * sm(-0.44, -0.24, y) * (1 - sm(0.02, 0.24, y)) : (1 - sm(0.13, 0.2, lat)) * sm(-0.36, -0.26, y) * (1 - sm(0.06, 0.16, y)); }
      { const bk = -V.dot(f), ub = (1 - sm(0.20, 0.30, lat)) * sm(-0.40, -0.28, y) * (1 - sm(0.06, 0.16, y)) * sm(0.0, 0.06, bk) * (window.__uniB ?? 1); if (ub > U[i]) U[i] = ub; }   // fesses : teinte continue jusque sous le pli (plus de plaques rouges de la texture d'origine)
    }
    m.geometry.setAttribute('aUni', new THREE.BufferAttribute(U, 1));
    { const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', m.geometry.attributes.position); if (m.geometry.index) g2.setIndex(m.geometry.index); g2.computeVertexNormals(); const Nn = g2.attributes.normal.array, ix = g2.index ? g2.index.array : null; if (ix) { const nv = Nn.length / 3, S = new Float32Array(Nn.length); for (let it = 0; it < (window.__ngIt ?? 30); it++) { S.set(Nn); for (let t = 0; t < ix.length; t += 3) { const a = ix[t] * 3, b = ix[t + 1] * 3, c = ix[t + 2] * 3; for (let k = 0; k < 3; k++) { const sm = Nn[a + k] + Nn[b + k] + Nn[c + k]; S[a + k] += sm; S[b + k] += sm; S[c + k] += sm; } } for (let v = 0; v < nv; v++) { const x = S[3 * v], y = S[3 * v + 1], z = S[3 * v + 2], l = Math.hypot(x, y, z) || 1; Nn[3 * v] = x / l; Nn[3 * v + 1] = y / l; Nn[3 * v + 2] = z / l; } } } m.geometry.setAttribute('aNg', g2.attributes.normal); }   // lissée sur le voisinage : ne suit pas les petites facettes   // normale géométrique lisse (les normales du modèle sont redressées par endroits)
    try {   // moyenne de la peau sur sa texture (zone sûre : pixels clairs uniquement)
      const img = m.material.map && m.material.map.image;
      if (img && img.width) {
        const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d'); g.drawImage(img, 0, 0, 64, 64);
        const d = g.getImageData(0, 0, 64, 64).data; let r = 0, gg = 0, b = 0, n = 0;
        for (let i = 0; i < d.length; i += 4) { const l = d[i] + d[i + 1] + d[i + 2]; if (l > 300 && d[i] - d[i + 2] < 90) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++; } }
        if (n > 50) {
          SKIN_AVG.value.setRGB(r / n / 255, gg / n / 255, b / n / 255, THREE.SRGBColorSpace).multiply(new THREE.Color(SKIN_TONE));
          const ds = MONS.DESAT.value, lu = SKIN_AVG.value.r * 0.2126 + SKIN_AVG.value.g * 0.7152 + SKIN_AVG.value.b * 0.0722;   // meme correction que la texture : sinon les fesses (teinte unie) restent orange
          SKIN_AVG.value.setRGB(SKIN_AVG.value.r * (1 - ds) + lu * ds, SKIN_AVG.value.g * (1 - ds) + lu * ds, SKIN_AVG.value.b * (1 - ds) + lu * ds);
        }
      }
    } catch (_) {}
  } catch (e) { console.warn('sillon', e); }
}
const AREO_WR = { value: window.__awr ?? 1 }; window.__AWR = AREO_WR;
const SSS_ON = { value: window.__noSSS ? 0 : 1 }; window.__SSS = SSS_ON;
const ZCC = { value: new THREE.Vector2(window.__zccF ?? 0.4, window.__zccV ?? 1.0) };   // film gras par zone : x = fesses (plus mates), y = tête (le visage garde son réglage)
/* Courbure de la peau par sommet (pose de repos) : |Δnormale| / |Δposition| moyen sur les arêtes, en 1/m, ramené à 0-1
   (rayon ≥ 25 cm → 0 ; rayon ≤ 2 cm → 1). Sert à la diffusion pré-intégrée : la lumière passe plus loin là où la peau est très courbée. */
function skinCurv(g) {
  if (g.getAttribute('aCurv')) return;
  const P = g.getAttribute('position'), N = g.getAttribute('normal'), I = g.index, n = P.count; if (!N || !I) { g.setAttribute('aCurv', new THREE.BufferAttribute(new Float32Array(n), 1)); return; }
  const sum = new Float32Array(n), cnt = new Float32Array(n), ix = I.array;
  const edge = (a, b) => { const dx = P.getX(a) - P.getX(b), dy = P.getY(a) - P.getY(b), dz = P.getZ(a) - P.getZ(b), L = Math.hypot(dx, dy, dz); if (L < 1e-5) return;
    const nx = N.getX(a) - N.getX(b), ny = N.getY(a) - N.getY(b), nz = N.getZ(a) - N.getZ(b); const c = Math.hypot(nx, ny, nz) / L; sum[a] += c; cnt[a]++; sum[b] += c; cnt[b]++; };
  for (let t = 0; t < ix.length; t += 3) { edge(ix[t], ix[t + 1]); edge(ix[t + 1], ix[t + 2]); edge(ix[t + 2], ix[t]); }
  const A = new Float32Array(n); for (let v = 0; v < n; v++) { const c = cnt[v] ? sum[v] / cnt[v] : 0; A[v] = Math.min(1, Math.max(0, (c - 4) / 46)); }
  // un lissage (moyenne des voisins) : la courbure d'un maillage est bruitée d'un sommet à l'autre
  const B = new Float32Array(n), C = new Float32Array(n); for (let t = 0; t < ix.length; t += 3) for (let j = 0; j < 3; j++) { const a = ix[t + j], b = ix[t + (j + 1) % 3]; B[a] += A[b]; C[a]++; B[b] += A[a]; C[b]++; }
  for (let v = 0; v < n; v++) A[v] = C[v] ? (A[v] + B[v] / C[v]) * 0.5 : A[v];
  g.setAttribute('aCurv', new THREE.BufferAttribute(A, 1)); window.__curvStat = window.__curvStat || []; let m = 0; for (const x of A) m += x; window.__curvStat.push([n, +(m / n).toFixed(3)]);
}
function skinUpgrade() {
  if (!vrm || !vrm.isGlb || window.__noskin || SKIN_WRAP === THREE.ShaderChunk.lights_physical_pars_fragment) return;
  if (!poreTex) poreTex = makePores();
  // ESSAI réalisme (copie de test) : relief du VRAI grain de peau (personnage CC0 « Vitruvian », CharMorph) à la place du grain calculé ; même pavage que le détail de couleur de la texture
  if (!window.__noGrain && !poreTex.userData.grain) { poreTex.userData.grain = true; const grainPose = (img) => { poreTex.dispose(); poreTex.image = img; const r = window.__grainRep ?? 21.33; poreTex.repeat.set(r, r); poreTex.needsUpdate = true; };   // dispose : la taille change (256 -> 1024), la texture doit être recréée côté carte graphique
    // 7 déc. — grain HD : 1024² (16 fois plus de points que l'ancien 256²), homogène et sans direction (l'ancien, tiré d'un avant-bras, répétait des paquets de stries tous les 8 à 12 cm) :
    // réseau polygonal de sillons fins + pores ronds aux croisements, visibles en gros plan ; même énergie que l'ancien à distance. Si le fichier HD manque, l'ancien grain sert de repli.
    new THREE.ImageLoader().load(window.__grainHD === false ? './peau_grain.png' : './peau_grain_hd.png', grainPose, undefined, () => { new THREE.ImageLoader().load('./peau_grain.png', grainPose, undefined, () => {}); }); }
  const made = new Map();                   // le visage et le corps partagent la même peau
  vrm.scene.traverse((o) => {
    if (!o.isMesh || !o.material || Array.isArray(o.material) || o.material.name !== 'Peau' || o.material.userData.skin) return;
    const old = o.material;
    try { skinCurv(o.geometry); } catch (e) { console.warn('courbure', e); }
    if (o.geometry.attributes.position.count === 62437 && !window.__norelief) { PEAU_R.uRelief.value = window.__relief ?? 0.9; try { o.updateWorldMatrix(true, false); PEAU_R.uRk.value = o.getWorldScale(new THREE.Vector3()).y; } catch (_) {} }   // corps d'origine d'Aiko : relief anatomique (repères relevés sur CE maillage)
    if (o.geometry.attributes.position.count === 62437 && typeof MORPHO !== 'undefined') { try { MORPHO.mesh = o; if (!o.geometry.attributes.aMorph) o.geometry.setAttribute('aMorph', new THREE.BufferAttribute(new Float32Array(62437).fill(1), 1)); MORPHO.on = true; } catch (_) {} }   // morphodynamique (19c) : corps d'origine seulement
    else if (!o.geometry.attributes.aMorph) o.geometry.setAttribute('aMorph', new THREE.BufferAttribute(new Float32Array(o.geometry.attributes.position.count), 1));   // autres maillages de peau (même matériau) : jamais déformés
    if (made.has(old)) { o.material = made.get(old); return; }
    const m = new THREE.MeshPhysicalMaterial({
      name: 'Peau', map: old.map, color: old.color.clone().multiply(new THREE.Color(SKIN_TONE)), roughness: window.__rough ?? 0.52, metalness: 0,
      normalMap: poreTex, normalScale: new THREE.Vector2(window.__pore ?? 0.6, window.__pore ?? 0.6), roughnessMap: window.__noRoughMap ? null : roughTex,
      sheen: window.__sheen ?? 0.06, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xffffff), specularIntensity: window.__spec ?? 0.42,
      clearcoat: window.__cc ?? (AV29 ? 0.10 : 0.02), clearcoatRoughness: window.__ccr ?? 0.32,
      clearcoatNormalMap: (window.__ccn ?? 0.6) > 0 ? poreTex : null, clearcoatNormalScale: new THREE.Vector2(window.__ccn ?? 0.8, window.__ccn ?? 0.8),   // ce film est cassé par les pores, comme sur une vraie peau                 // film hydraté (sébum, crème) : reflets doux et larges comme sur la référence d'Aiko, pas plastique
      envMapIntensity: window.__envSkin ?? 0.32, side: old.side,   // moins de lumière d'ambiance uniforme : la forme se lit par la lumière principale (avant 0,75 : corps aplati, épaules surexposées)
    });
    m.userData.skin = true;
    // ESSAI réalisme (copie de test) : relief moyen tiré des plis peints dans la texture (phalanges, nombril, orteils, creux) — ils réagissent maintenant à la lumière
    if (!window.__noMeso && (window.__meso ?? 0.0) > 0) { if (!window.__MESO) { const d = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); d.needsUpdate = true; window.__MESO = { t: { value: d }, k: { value: window.__meso ?? 0.0 } };
        new THREE.TextureLoader().load('./peau_meso.webp', (t) => { t.flipY = old.map.flipY; t.wrapS = old.map.wrapS; t.wrapT = old.map.wrapT; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; window.__MESO.t.value = t; }, undefined, () => {}); }
      const prevM = m.onBeforeCompile;
      queueMicrotask(() => { const prev2 = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { prev2(sh, r); sh.uniforms.uMeso = window.__MESO.t; sh.uniforms.uMesoK = window.__MESO.k;
        sh.fragmentShader = 'uniform sampler2D uMeso; uniform float uMesoK;\n' + sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  { float hM_ = texture2D( uMeso, vMapUv ).r; vec2 dH_ = vec2( dFdx( hM_ ), dFdy( hM_ ) ) * uMesoK * 0.012;
    vec3 sX_ = dFdx( -vViewPosition ), sY_ = dFdy( -vViewPosition ); vec3 r1_ = cross( sY_, normal ), r2_ = cross( normal, sX_ ); float det_ = dot( sX_, r1_ ) * faceDirection;
    vec3 g_ = sign( det_ ) * ( dH_.x * r1_ + dH_.y * r2_ ); normal = normalize( abs( det_ ) * normal - g_ ); }`); }; m.needsUpdate = true; }); }
    // ESSAI réalisme (copie de test) : occlusion ambiante du corps calculée par lancer de rayons (aisselles, entrejambe, entre les doigts...) — n'assombrit que la lumière d'ambiance
    // 7 déc. — carte de CAVITÉ (creux des pores et des sillons, rangée dans la couche alpha du grain) : les creux renvoient moins de reflet et un peu moins de lumière,
    // comme sur une vraie peau (sans elle le reflet glisse sur les pores comme sur du plastique). window.__cav = 0 la coupe ; sans grain chargé, alpha = 1 : aucun effet.
    if (!window.__noCav) { if (!window.__CAV) window.__CAV = { value: window.__cav ?? 0.6 };
      queueMicrotask(() => { const prevC = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { if (prevC) prevC(sh, r); sh.uniforms.uCavK = window.__CAV;
        sh.fragmentShader = 'uniform float uCavK;\n' + sh.fragmentShader.replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
  #ifdef USE_NORMALMAP
  { float cav_ = mix( 1.0, texture2D( normalMap, vNormalMapUv ).a, uCavK ); material.specularColor *= cav_; material.specularF90 *= cav_; material.diffuseColor *= mix( 1.0, cav_, 0.45 );
    #ifdef USE_CLEARCOAT
    material.clearcoat *= cav_;
    #endif
  }
  #endif`); }; const k0 = m.customProgramCacheKey ? m.customProgramCacheKey() : ''; m.customProgramCacheKey = () => k0 + '|cav'; m.needsUpdate = true; }); }
    // 7 déc. — trois techniques de studio, toutes coupables (window.__ms / __mb / __pig / __ten = 0) :
    //  • MICRO-OMBRAGE (Naughty Dog, Uncharted 4) : l'occlusion des plis et des pores devient une ombre douce qui suit la direction de la lumière (visible à la limite lumière/ombre) ;
    //  • OCCLUSION À REBONDS (Jimenez 2016) : dans les creux la lumière rebondit sur la peau voisine → l'ombre d'ambiance est chaude, pas grise ; + un soupçon de pigment dans les plis ;
    //  • TENSION : peau étirée plus lisse et plus brillante, peau comprimée plus mate et aux pores plus marqués (mesurée par pixel : position animée / position de repos).
    if (!window.__noStudio) { if (!window.__STU) window.__STU = { ms: { value: window.__ms ?? 0.8 }, mb: { value: window.__mb ?? 1.0 }, pig: { value: window.__pigPli ?? 0.5 }, ten: { value: window.__ten ?? 0.0 }, dbg: { value: 0 } };
      queueMicrotask(() => { const prevS = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { if (prevS) prevS(sh, r); const U = window.__STU; const H8 = (window.__HD8 = window.__HD8 || { tex: { value: null }, win: { value: new THREE.Vector4(0.130, 0.225, 1 / 0.500, 1 / 0.420) }, k: { value: 0 } }); sh.uniforms.uHd8 = H8.tex; sh.uniforms.uHd8Win = H8.win; sh.uniforms.uHd8K = H8.k; const TR = (window.__TRI = window.__TRI || { k: { value: window.__triK ?? 1 }, s: { value: window.__triS ?? 8.31 }, y: { value: window.__triY ?? -1 }, tok: { value: window.__tokK ?? 1 }, win: { value: new THREE.Vector4(0.095, 0.195, 1 / 0.575, 1 / 0.470) } }); TR.et = TR.et || { value: window.__etirK ?? 1 }; TR.rouge = TR.rouge || { value: 0 }; sh.uniforms.uRouge = TR.rouge; TR.rougeH = TR.rougeH || { value: 1 }; sh.uniforms.uRougeH = TR.rougeH; TR.sueur = TR.sueur || { value: 0 }; sh.uniforms.uSueur = TR.sueur; TR.tete = TR.tete || { value: new THREE.Vector4(0, 0, 0, 0) }; sh.uniforms.uTeteP = TR.tete; sh.uniforms.uEtirK = TR.et; sh.uniforms.uTriWin = TR.win; sh.uniforms.uTriK = TR.k; sh.uniforms.uTriS = TR.s; sh.uniforms.uTriY = TR.y; sh.uniforms.uTokK = TR.tok; sh.uniforms.uMsK = U.ms; sh.uniforms.uMbK = U.mb; sh.uniforms.uPigK = U.pig; sh.uniforms.uTenK = U.ten; sh.uniforms.uStuDbg = U.dbg;
        sh.vertexShader = 'varying float vTenS; varying vec3 vTrA; varying vec3 vTrB; varying vec3 vTrN; varying vec3 vTrP;\n' + sh.vertexShader.replace('#include <skinnormal_vertex>', `#include <skinnormal_vertex>
  { // projection 3D du grain : repère de la pose de repos transporté vers l'écran (la texture ne glisse pas quand elle bouge)
  #ifdef USE_SKINNING
  mat3 trM_ = mat3( modelViewMatrix * skinMatrix );
  #else
  mat3 trM_ = mat3( modelViewMatrix );
  #endif
  vTrA = trM_[0]; vTrB = trM_[1]; vTrN = normal; vTrP = position; }
  #ifdef USE_SKINNING
  vTenS = pow( abs( determinant( mat3( modelViewMatrix * skinMatrix ) ) ), 0.3333 );
  #else
  vTenS = pow( abs( determinant( mat3( modelViewMatrix ) ) ), 0.3333 );
  #endif`);
        let f = 'uniform float uMsK; uniform float uMbK; uniform float uPigK; uniform float uTenK; uniform float uStuDbg; varying float vTenS; float aoG_ = 1.0; float tenG_ = 0.0;\n' + sh.fragmentShader;
        f = f.replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
  { float aoB_ = 1.0;
    #ifdef USE_AOMAP
    aoB_ = texture2D( aoMap, vAoMapUv ).r;
    #endif
    float cvS_ = 1.0;
    #ifdef USE_NORMALMAP
    cvS_ = texture2D( normalMap, vNormalMapUv ).a;
    #endif
    vec3 dPx_ = dFdx( vViewPosition ), dPy_ = dFdy( vViewPosition ), dRx_ = dFdx( vRest ), dRy_ = dFdy( vRest );
    float t_ = sqrt( ( dot( dPx_, dPx_ ) + dot( dPy_, dPy_ ) ) / max( 1e-12, dot( dRx_, dRx_ ) + dot( dRy_, dRy_ ) ) ) / max( 1e-6, vTenS );
    tenG_ = clamp( ( t_ - 1.0 ) * 6.0, -1.0, 1.0 ) * uTenK;   // +1 : étirée de 17 % ou plus ; -1 : comprimée de 17 % ou plus
    float st_ = max( tenG_, 0.0 ), co_ = max( -tenG_, 0.0 );
    material.roughness = clamp( material.roughness * ( 1.0 - 0.22 * st_ + 0.28 * co_ ), 0.04, 1.0 );
    aoG_ = aoB_;   // l'occlusion des PLIS seulement : avec la cavité des pores, le micro-ombrage faisait des points noirs sous lumière rasante (aspect de poils) — rejeté
    material.diffuseColor *= mix( vec3( 1.0 ), vec3( 0.90, 0.80, 0.76 ), uPigK * smoothstep( 0.0, 0.6, 1.0 - aoB_ ) );
  }`);
        f = f.replace('irrW *= directLight.color;', '{ float ms_ = clamp( abs( ndlB ) + 2.0 * aoG_ * aoG_ - 1.0, 0.0, 1.0 ); irrW *= directLight.color * mix( vec3( 1.0 ), vec3( pow( ms_, 0.55 ), pow( ms_, 0.95 ), pow( ms_, 1.10 ) ), uMsK ); }');   // ombre des plis chaude : le rouge passe sous le bord (comme la pénombre des ombres portées)
        f = f.replace('geometryNormal, material ) * hz_ *', 'geometryNormal, material ) * mix( 1.0, clamp( abs( dot( geometryNormal, directLight.direction ) ) + 2.0 * aoG_ * aoG_ - 1.0, 0.0, 1.0 ), uMsK ) * hz_ *');   // et le reflet direct s'éteint dans les plis (plus de trait blanc au fond d'un creux)
        f = f.replace('#include <aomap_fragment>', THREE.ShaderChunk.aomap_fragment.replace('reflectedLight.indirectDiffuse *= ambientOcclusion;', `{ vec3 al_ = clamp( material.diffuseColor, 0.0, 1.0 ); vec3 a_ = 2.0404 * al_ - 0.3324, b_ = -4.7951 * al_ + 0.6417, c_ = 2.7552 * al_ + 0.6903;
    vec3 mbo_ = max( vec3( ambientOcclusion ), ( ( ambientOcclusion * a_ + b_ ) * ambientOcclusion + c_ ) * ambientOcclusion ); reflectedLight.indirectDiffuse *= mix( vec3( ambientOcclusion ), mbo_, uMbK ); }`));
        // 7 déc. — calque 8K : sur la fenêtre de texture qui couvre seins, ventre, pubis, entrejambe et fesses, la peau est lue dans une image à la densité 8192² (2 fois plus fine que la 4K),
        // fondue sur ses bords ; ailleurs, et tant que le calque n'est pas chargé (uHd8K = 0), la 4K sert comme avant.
        // 7 déc. — grain projeté dans l'espace 3D du corps (pose de repos, trois plans fondus) au lieu du dépliage UV, sur la même fenêtre que le calque 8K (seins, ventre, pubis, fesses) :
        // le dépliage y est étiré ~2 fois, ce qui allongeait pores et sillons (aspect « duvet » autour du nombril). uTriK = 0 rend l'ancien comportement. Le visage garde son grain d'origine.
        // + anti-scintillement (Toksvig) : là où le grain devient plus fin que le pixel, sa dispersion passe dans la rugosité au lieu de scintiller (uTokK = 0 pour couper).
        f = 'uniform float uRouge; uniform float uRougeH; uniform float uSueur; uniform vec4 uTeteP; uniform float uEtirK; float gEb_ = 0.0; uniform vec4 uTriWin; uniform float uTriK; uniform float uTriS; uniform float uTriY; uniform float uTokK; varying vec3 vTrA; varying vec3 vTrB; varying vec3 vTrN; varying vec3 vTrP; float gGA_ = 1.0; float gLen_ = 1.0; float gTw_ = 0.0; vec3 gDV_ = vec3( 0.0 );\n' + f;
        f = f.replace('nDet_ = normalize( tbn * mapN ) - normal; normal = normalize( tbn * mapN );', `{ vec3 nUv_ = normalize( tbn * mapN ); vec4 g0_ = texture2D( normalMap, vNormalMapUv );
          vec2 hu_ = ( vMapUv - uTriWin.xy ) * uTriWin.zw; vec2 hb_ = smoothstep( vec2( 0.0 ), vec2( 0.03 ), hu_ ) * smoothstep( vec2( 0.0 ), vec2( 0.03 ), 1.0 - hu_ ); float tw_ = hb_.x * hb_.y * uTriK;
          vec3 pn_ = normalize( vTrN ); vec3 bw_ = pow( abs( pn_ ), vec3( 10.0 ) ); bw_ /= ( bw_.x + bw_.y + bw_.z ); vec3 pp_ = vTrP * uTriS;
          vec4 gx_ = texture2D( normalMap, pp_.zy ), gy_ = texture2D( normalMap, pp_.xz + 0.37 ), gz_ = texture2D( normalMap, pp_.xy + 0.71 );
          vec3 tx_ = gx_.xyz * 2.0 - 1.0, ty_ = gy_.xyz * 2.0 - 1.0, tz_ = gz_.xyz * 2.0 - 1.0;
          vec3 dR_ = bw_.x * vec3( 0.0, tx_.y * uTriY, tx_.x ) + bw_.y * vec3( ty_.x, 0.0, ty_.y * uTriY ) + bw_.z * vec3( tz_.x, tz_.y * uTriY, 0.0 ); dR_ -= pn_ * dot( dR_, pn_ );
          vec3 ra_ = normalize( vTrA ), rb_ = normalize( vTrB - ra_ * dot( vTrB, ra_ ) ), rc_ = cross( ra_, rb_ ); gDV_ = ra_ * dR_.x + rb_ * dR_.y + rc_ * dR_.z; gTw_ = tw_;
          vec3 nMix_ = normalize( mix( nUv_, normalize( normal + gDV_ * normalScale.x ), tw_ ) ); nDet_ = nMix_ - normal; normal = nMix_;
          gGA_ = mix( g0_.a, bw_.x * gx_.a + bw_.y * gy_.a + bw_.z * gz_.a, tw_ ); gLen_ = mix( length( g0_.xyz * 2.0 - 1.0 ), bw_.x * length( tx_ ) + bw_.y * length( ty_ ) + bw_.z * length( tz_ ), tw_ ); }`);
        f = f.split('texture2D( normalMap, vNormalMapUv ).a').join('gGA_');
        f = f.replace('#include <clearcoat_normal_fragment_maps>', `#include <clearcoat_normal_fragment_maps>
        #ifdef USE_CLEARCOAT_NORMALMAP
          clearcoatNormal = normalize( mix( clearcoatNormal, normalize( nonPerturbedNormal + gDV_ * clearcoatNormalScale.x ), gTw_ ) );
        #endif`);
        f = f.replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        // rougeur d'excitation (lot 1) : la peau du haut du buste, du cou et du visage rosit avec l'excitation (uRouge 0..1, piloté par 19g-plaisir) ; 0 = rien.
        // Appliquée ici, sur la couleur diffuse finale du matériau (au même endroit que le creux des pores) : appliquée à la lecture de la texture, elle ne se voyait pas (2 points sur 255).
        // (7 déc., lot 1) la rougeur MONTE : d'abord le haut du ventre sous les seins, puis les seins, le haut de la poitrine, le cou, enfin le visage.
        // uRougeH 0..1 règle jusqu'où elle est montée ; la hauteur se mesure LE LONG DU CORPS, en mètres sous le centre de la tête (uTeteP = axe bassin → tête et position
        // de la tête, envoyés à chaque image par 19h) : ainsi la tête, qui est un autre maillage, rosit bien en dernier, debout comme allongée.
        // Mesuré sur elle : menton 0,11 m, base du cou 0,18, clavicules 0,25, mamelons 0,39, sous les seins 0,45, haut du ventre 0,48 à 0,60.
        // Les bras (au repos : écartés du tronc, x > 0,21, et pas en avant comme les seins) ne rosissent plus. uRougeH = 1 si rien ne le pilote : tout rosit, comme avant.
        { float tT_ = uTeteP.w - dot( uTeteP.xyz, vWpT_ );
          float fr_ = 0.44 - 0.59 * pow( clamp( uRougeH, 0.0, 1.0 ), 1.25 );
          float rb_ = smoothstep( 0.46, 0.54, vTrP.y ) * ( 1.0 - smoothstep( 0.97, 1.05, vTrP.y ) ) * mix( 0.6, 1.0, smoothstep( 0.585, 0.78, vTrP.y ) );
          float bras_ = max( smoothstep( 0.21, 0.27, abs( vTrP.x ) ) * ( 1.0 - smoothstep( 0.06, 0.14, vTrP.z ) ), smoothstep( 0.33, 0.39, abs( vTrP.x ) ) );   // 2e terme : avant-bras et mains, quelle que soit leur avancée au repos (vu : le poignet rosissait)
          float rz_ = rb_ * ( 1.0 - bras_ ) * smoothstep( fr_ - 0.04, fr_ + 0.03, tT_ ) * smoothstep( -0.25, 0.25, normalize( vTrN ).z );
          material.diffuseColor *= mix( vec3( 1.0 ), vec3( 1.0, 0.86, 0.84 ), clamp( uRouge, 0.0, 1.0 ) * rz_ ); }
        { float tv_ = max( 0.0, ( 1.0 - gLen_ ) / max( gLen_, 0.05 ) - 0.012 ) * uTokK; material.roughness = min( 1.0, pow( pow( material.roughness, 4.0 ) + tv_, 0.25 ) );
        #ifdef USE_CLEARCOAT
          material.clearcoatRoughness = min( 1.0, pow( pow( material.clearcoatRoughness, 4.0 ) + tv_, 0.25 ) );
        #endif
        }
        // sueur (lot 3, 7 déc.) : uSueur 0..1, piloté par 19g-plaisir (chaleur de l'effort, plaisir). Tronc, cou et visage : la peau devient luisante (rugosité abaissée, par plaques
        // de 2 cm) et, quand il y en a assez, de fines gouttes perlent (points de 1 à 2 mm presque lisses). 0 = rien n'est calculé, l'image est celle d'avant.
        if ( uSueur > 0.001 ) { float sb_ = smoothstep( 0.42, 0.56, vTrP.y ), sg_ = vn3( vTrP * 38.0 ), sn_ = vn3( vTrP * 260.0 );
          float film_ = clamp( uSueur, 0.0, 1.0 ) * sb_ * ( 0.55 + 0.45 * sg_ );
          float gout_ = smoothstep( 0.86 - 0.14 * uSueur, 0.95, sn_ ) * sb_ * smoothstep( 0.25, 0.7, uSueur ) * smoothstep( 0.3, 0.6, sg_ );
          material.roughness = mix( material.roughness, material.roughness * 0.55, film_ );
          material.roughness = mix( material.roughness, 0.10, gout_ ); }`);
        f = 'uniform sampler2D uHd8;\nuniform vec4 uHd8Win;\nuniform float uHd8K;\n' + f.replace('#include <map_fragment>', THREE.ShaderChunk.map_fragment.replace('texture2D( map, vMapUv );', `texture2D( map, vMapUv, -0.5 );
        // anti-étirement : là où le dépliage de la texture est écrasé (mesuré : 5 à 9 % de la surface de l'entrejambe et du pubis, plus de 4 fois ; 1,5 à 2 % à plat complet), le grain de couleur
        // devenait des traînées. On mesure l'étirement par pixel (texture par rapport à la surface réelle) et on lit la peau d'autant plus lissée ; le grain 3D, lui, reste net. uEtirK = 0 pour couper.
        float eb_ = 0.0; { vec3 sPx_ = dFdx( vViewPosition ), sPy_ = dFdy( vViewPosition ); vec2 sUx_ = dFdx( vMapUv ), sUy_ = dFdy( vMapUv );
          float g11_ = dot( sPx_, sPx_ ), g12_ = dot( sPx_, sPy_ ), g22_ = dot( sPy_, sPy_ ), gd_ = max( g11_ * g22_ - g12_ * g12_, 1e-24 );
          vec2 c1_ = ( sUx_ * g22_ - sUy_ * g12_ ) / gd_, c2_ = ( sUy_ * g11_ - sUx_ * g12_ ) / gd_;
          float s11_ = c1_.x * sUx_.x + c2_.x * sUy_.x, s12_ = c1_.x * sUx_.y + c2_.x * sUy_.y, s22_ = c1_.y * sUx_.y + c2_.y * sUy_.y;
          float trS_ = s11_ + s22_, l1_ = trS_ * 0.5 + sqrt( max( trS_ * trS_ * 0.25 - max( s11_ * s22_ - s12_ * s12_, 0.0 ), 0.0 ) ), l2_ = max( trS_ - l1_, l1_ * 1e-6 );
          eb_ = clamp( 0.5 * log2( l1_ / l2_ ) - 1.3, 0.0, 5.0 ) * uEtirK; gEb_ = eb_; }
        sampledDiffuseColor = texture2D( map, vMapUv, -0.5 + eb_ );
        { vec2 hu_ = ( vMapUv - uHd8Win.xy ) * uHd8Win.zw; vec2 hb_ = smoothstep( vec2( 0.0 ), vec2( 0.012 ), hu_ ) * smoothstep( vec2( 0.0 ), vec2( 0.012 ), 1.0 - hu_ );
          vec3 h8_ = texture2D( uHd8, clamp( hu_, 0.0, 1.0 ), -0.5 + eb_ ).rgb; sampledDiffuseColor.rgb = mix( sampledDiffuseColor.rgb, h8_, hb_.x * hb_.y * uHd8K ); }

`));   // HD : la texture de peau est lue un demi-niveau plus fin (plus nette à distance moyenne), le filtrage anisotrope ×16 évite le scintillement
        f = f.replace('#include <opaque_fragment>', `if ( uStuDbg > 0.5 ) outgoingLight = uStuDbg > 1.5 ? vec3( aoG_ ) : vec3( 0.5 + 0.5 * max( tenG_, 0.0 ), 0.5 - 0.5 * abs( tenG_ ), 0.5 + 0.5 * max( -tenG_, 0.0 ) );
  #include <opaque_fragment>`);
        sh.fragmentShader = f; }; const k1 = m.customProgramCacheKey ? m.customProgramCacheKey() : ''; m.customProgramCacheKey = () => k1 + '|stu'; m.needsUpdate = true; }); }
    if (!window.__noAO) new THREE.TextureLoader().load('./peau_ao.webp', (t) => { t.flipY = old.map.flipY; t.wrapS = old.map.wrapS; t.wrapT = old.map.wrapT; m.aoMap = t; m.aoMapIntensity = window.__ao ?? 1.0; m.needsUpdate = true; }, undefined, () => {});
    m.onBeforeCompile = (sh) => { sh.uniforms.uMkA = MARQ_U.A; sh.uniforms.uMkB = MARQ_U.B; sh.uniforms.uMkN = MARQ_U.N; sh.vertexShader = MARQ_VERT + 'varying vec3 vMk;\n' + sh.vertexShader; sh.fragmentShader = MARQ_GLSL + sh.fragmentShader.replace('#include <lights_fragment_begin>', MARQ_APPLY + '#include <lights_fragment_begin>'); sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', SKIN_WRAP); sh.fragmentShader = sh.fragmentShader; sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>', '#ifdef USE_CLEARCOAT\n { float zf_ = smoothstep(-0.08, -0.14, vRest.z) * smoothstep(-0.18, -0.10, vRest.y) * (1.0 - smoothstep(0.10, 0.17, vRest.y)); material.roughness = min(1.0, material.roughness * (1.0 + 0.2 * zf_)); }\n material.clearcoat *= 1.0 - 0.75 * nipZ_; material.clearcoat *= 1.0 - 0.85 * fesZ_; material.clearcoat *= 1.0 - clamp(vCleft, 0.0, 1.0) * FESR; material.specularColor *= 1.0 - 0.6 * clamp(vCleft, 0.0, 1.0) * FESR; material.specularColor *= 1.0 - 0.40 * fesZ_;\n { float wt_ = clamp(max(vWet, vCar * 0.8), 0.0, 1.0) * WET; material.clearcoat = max(material.clearcoat, 0.9 * wt_); material.clearcoatRoughness = mix(material.clearcoatRoughness, 0.035, wt_); }\n material.clearcoat *= mix(1.0, ZCC.x, smoothstep(-0.08, -0.14, vRest.z) * smoothstep(-0.18, -0.10, vRest.y) * (1.0 - smoothstep(0.10, 0.17, vRest.y))) * mix(1.0, ZCC.y, smoothstep(0.64, 0.70, vRest.y));\n #endif\n#include <lights_fragment_begin>'); sh.uniforms.ZCC = ZCC;
      sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>', 'fesW_ = uFesWrap * smoothstep( -0.03, -0.10, vRest.z ) * ( 1.0 - smoothstep( 0.17, 0.30, abs( vRest.x ) ) ) * smoothstep( -0.10, 0.06, vRest.y ) * ( 1.0 - smoothstep( 0.44, 0.56, vRest.y ) );\n{ float zc_ = ( 1.0 - smoothstep( 0.07, 0.10, abs( vRest.x ) ) ) * ( 1.0 - smoothstep( 0.30, 0.34, vRest.y ) ) * step( 0.12, vRest.y ); if ( length( vNg ) > 0.5 ) { vec3 vd_ = normalize( vViewPosition ), ng_ = normalize( vNg ) * faceDirection, r_ = reflect( -vd_, normal ); hz_ = saturate( 1.0 + uHzK * dot( r_, ng_ ) ); hz_ = mix( 1.0, hz_ * hz_, zc_ ); float dn_ = dot( ng_, normalize( ( viewMatrix * vec4( 0.0, -1.0, 0.0, 0.0 ) ).xyz ) ); hz_ *= mix( 1.0, uSoK, zc_ * smoothstep( 0.15, 0.65, dn_ ) ); ngG_ = ng_; zcG_ = zc_; } if ( zc_ > 0.0 ) { vec3 dnx_ = dFdx( normal ), dny_ = dFdy( normal ); float va_ = dot( dnx_, dnx_ ) + dot( dny_, dny_ ); float a2_ = material.roughness * material.roughness + zc_ * min( uSaaK * va_, 0.6 ); material.roughness = min( sqrt( a2_ ), 1.0 ); } }\n#include <lights_fragment_begin>');   // zc_ : limité à l'entrejambe et la vulve (bande du milieu, sous le bassin)
      // Ombres portées sur la peau : adoucies (la peau diffuse la lumière, une ombre n'y est jamais noire ni découpée)
      { const lf = THREE.ShaderChunk.lights_fragment_begin, re = /getShadow\( directionalShadowMap\[ i \][^;]*?vDirectionalShadowCoord\[ i \] \)/;
        if (re.test(lf)) { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>', lf.replace(re, (x) => { const tap = (ox, oy) => x.replace('vDirectionalShadowCoord[ i ] )', '( vDirectionalShadowCoord[ i ] + vec4( ' + ox + ' * uShB, ' + oy + ' * uShB, 0.0, 0.0 ) ) )');   // 5 lectures décalées : bord d'ombre fondu au lieu de crénelé
          return 'mix( 1.0, ( ' + x + ' + ' + tap('1.0', '0.6') + ' + ' + tap('-0.6', '1.0') + ' + ' + tap('-1.0', '-0.6') + ' + ' + tap('0.6', '-1.0') + ' ) * 0.2, uShK * ( 1.0 - smoothstep( 0.3, 0.58, vMons.z ) ) )'; })); window.__shK = 1;
          sh.fragmentShader = sh.fragmentShader.replace(/directLight\.color \*= (\( directLight\.visible && receiveShadow \) \? mix\( 1\.0,[\s\S]*?vDirectionalShadowCoord[\s\S]*?: 1\.0);/g, (x, e) => 'directLight.color *= skinShadow( ' + e + ' );');
          sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'vec3 skinShadow( float s ) { s = mix( s, 1.0, uEntreK * ( 1.0 - smoothstep( uEntre.w * 0.45, uEntre.w, distance( vWpT_, uEntre.xyz ) ) ) );   /* entre les cuisses : aucune ombre portée (extension de la demande du 3 déc.) */ s = mix( s, 1.0, uFesOmb * smoothstep( -0.03, -0.10, vRest.z ) * ( 1.0 - smoothstep( 0.17, 0.30, abs( vRest.x ) ) ) * smoothstep( -0.10, 0.06, vRest.y ) * ( 1.0 - smoothstep( 0.44, 0.56, vRest.y ) ) );   // fesses : aucune ombre portée (demande d\'Aman)\n  return uSSS > 0.5 ? vec3( pow( s, 0.6 ), pow( s, 1.0 ), pow( s, 1.12 ) ) : vec3( s ); }   // pénombre : la lumière rouge passe sous le bord de l\'ombre (Penner)\nvoid main() {'); } }
      squashPatch(sh); if (typeof morphoPatch === 'function') morphoPatch(sh); };
    m.customProgramCacheKey = () => 'aiko-skin-sq';
    made.set(old, m); o.material = m;
    /* (8 déc.) GRAIN SCANNÉ sur le CORPS : relief réel de la peau (sillons en réseau polygonal + creux), scan photographique CC0 « Human Skin 001 » de 3dtextures.me
       (aussi utilisé par Pixar pour ses peaux RenderMan). Remplace le grain CALCULÉ sur tout le corps ; le visage (colonne droite de la texture, u > 0,635) garde le sien.
       Couche alpha = cavité tirée de la carte de hauteur du scan (creux des sillons). Réglages : window.__grScan = 0 coupe ; __grScanRep = tuiles par tuile de grain (1,6 → ~7,5 cm, comparé à 1,2 et 2,25 en gros plan) ; __grScanK = force du relief. */
    if (window.__grScan !== 0 && !m.userData.grs) { m.userData.grs = true; const GRS = window.__GRS = window.__GRS || { t: { value: new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1) }, k: { value: 0 }, r: { value: window.__grScanRep ?? 1.6 }, s: { value: window.__grScanK ?? 4.0 } };
      GRS.t.value.needsUpdate = true;
      if (!GRS.t2) { const px = (a) => { const d = new THREE.DataTexture(new Uint8Array(a), 1, 1); d.needsUpdate = true; return d; };
        GRS.t2 = { value: px([128, 128, 255, 255]) }; GRS.k2 = { value: 0 }; GRS.c = { value: px([128, 128, 0, 255]) }; GRS.kc = { value: 0 }; GRS.mc = { value: px([128, 128, 128, 255]) }; GRS.km = { value: 0 };
        const charge = (f, cle, k, kv) => new THREE.TextureLoader().load(f, (t) => { t.flipY = poreTex.flipY; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; t.needsUpdate = true; GRS[cle].value = t; GRS[k].value = kv; }, undefined, () => {});
        charge('./peau_grain_scan2.png', 't2', 'k2', window.__grPli ?? 1); charge('./peau_detail_coul.png', 'c', 'kc', window.__grCoul ?? 1);
        // (8 déc.) marbrures réelles à l'échelle du cm (rougeurs, zones plus pâles, petites taches), relevées sur la texture photo CC0 du personnage « Vitruvian Project »
        // (dos, ±5 %), rendues raccordables ; lues à deux échelles décalées pour que le motif ne se répète pas (tuile ~20 cm). window.__grMacro = 0 coupe.
        // ESSAI non retenu (comparé en gros plan : pas de gain visible, peau un peu plus plate) : coupé par défaut, window.__grMacro = 1 pour l'essayer.
        if (window.__grMacro) charge('./peau_macro_coul.png', 'mc', 'km', window.__grMacro); }
      new THREE.TextureLoader().load('./peau_grain_scan.png', (t) => { t.flipY = poreTex.flipY; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; GRS.t.value = t; GRS.k.value = 1; }, undefined, () => {});
      setTimeout(() => { const pG = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { if (pG) pG(sh, r); sh.uniforms.uGrS = GRS.t; sh.uniforms.uGrSK = GRS.k; sh.uniforms.uGrSR = GRS.r; sh.uniforms.uGrSS = GRS.s; sh.uniforms.uGrS2 = GRS.t2; sh.uniforms.uGrS2K = GRS.k2; sh.uniforms.uGrC = GRS.c; sh.uniforms.uGrCK = GRS.kc; sh.uniforms.uGrM = GRS.mc; sh.uniforms.uGrMK = GRS.km;
          let f = sh.fragmentShader; if (f.indexOf('texture2D( normalMap, ') < 0) return;
          f = f.split('texture2D( normalMap, ').join('grN_( ');
          // 2e scan (« Human Skin 002 », plus plissé) dans les PLIS (là où l'occlusion des plis est forte : sous les fesses, aines, aisselles, plis des articulations) ;
          // couleur : micro-variations réelles de teinte des deux scans (rapport à leur moyenne locale, ±7 %), comme une carte d'albédo de détail (Ubisoft, Patry 2020).
          const fn = 'uniform sampler2D uGrS; uniform sampler2D uGrS2; uniform sampler2D uGrC; uniform float uGrSK; uniform float uGrSR; uniform float uGrSS; uniform float uGrS2K; uniform float uGrCK; uniform sampler2D uGrM; uniform float uGrMK;\nfloat grPli_() {\n#ifdef USE_AOMAP\n return smoothstep( 0.92, 0.70, texture2D( aoMap, vAoMapUv ).r ) * uGrS2K;\n#else\n return 0.0;\n#endif\n}\nfloat grCorps_() {\n#ifdef USE_MAP\n return ( 1.0 - step( 0.635, vMapUv.x ) ) * uGrSK;\n#else\n return 0.0;\n#endif\n}\nvec4 grN_( vec2 uv ) { vec4 a = texture2D( normalMap, uv ); float bd_ = grCorps_(); if ( bd_ < 0.001 ) return a; vec4 b = texture2D( uGrS, uv * uGrSR ); float pl_ = grPli_(); if ( pl_ > 0.001 ) b = mix( b, texture2D( uGrS2, uv * uGrSR ), pl_ ); b.xy = ( b.xy - 0.5 ) * uGrSS + 0.5; return mix( a, b, bd_ ); }\n';
          const i = f.indexOf('void main()'); f = f.slice(0, i) + fn + f.slice(i);
          f = f.replace('#include <color_fragment>', `#include <color_fragment>
  #ifdef USE_NORMALMAP
  { float bdC_ = grCorps_() * uGrCK; if ( bdC_ > 0.001 ) { vec2 dc_ = texture2D( uGrC, vNormalMapUv * uGrSR ).rg * 2.0; float rt_ = mix( dc_.r, dc_.g, grPli_() ); diffuseColor.rgb *= mix( 1.0, rt_, bdC_ ); }
    float bdM_ = grCorps_() * uGrMK; if ( bdM_ > 0.001 ) { vec3 m1_ = texture2D( uGrM, vNormalMapUv * 0.64 ).rgb * 2.0, m2_ = texture2D( uGrM, vNormalMapUv * 0.467 + vec2( 0.31, 0.57 ) ).rgb * 2.0; diffuseColor.rgb *= mix( vec3( 1.0 ), sqrt( m1_ * m2_ ), bdM_ ); } }
  #endif`);
          sh.fragmentShader = f; };
        const kG = m.customProgramCacheKey ? m.customProgramCacheKey() : ''; m.customProgramCacheKey = () => kG + '|grs'; m.needsUpdate = true; }, 0); }
    // (9 déc.) zones de couleur du corps : genoux, coudes, mains, pieds, intérieur des cuisses (04c-peau-zones.js). window.__zones = 0 coupe.
    if (window.__zones !== 0 && !m.userData.zon && typeof zonesPeau === 'function') { m.userData.zon = true; setTimeout(() => { try { let cz = null; vrm.scene.traverse((q) => { if (q.isSkinnedMesh && q.material === m && q.geometry.attributes.position.count === 62437) cz = q; }); if (!cz || !zonesPeau(cz)) return; } catch (e) { console.warn('zones', e); return; }
        const pZ = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { if (pZ) pZ(sh, r); if (sh.fragmentShader.indexOf('#include <roughnessmap_fragment>') < 0) return; sh.uniforms.uZoneK = ZPEAU.k;
          sh.vertexShader = ZONES_VERT + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vZone = aZone;');
          sh.fragmentShader = ZONES_FRAG + sh.fragmentShader.replace('#include <roughnessmap_fragment>', ZONES_COUL + '\n#include <roughnessmap_fragment>' + ZONES_RUG); };
        const kZ = m.customProgramCacheKey ? m.customProgramCacheKey() : ''; m.customProgramCacheKey = () => kZ + '|zon'; m.needsUpdate = true; }, 0); }
  });
}
// Couleur de la tenue : on reteint le tissu sombre de la texture, la chemise claire et la peau ne bougent pas.
let tintV = store.get('aiko.tint', '#16161a');
const tintSrc = new WeakMap();
function applyTint() {
  const row = $('#row-tint');
  const meshes = [];
  if (vrm && vrm.isGlb) vrm.scene.traverse((o) => { if (o.isMesh && /look|outfit|cloth/i.test(o.name) && o.material && o.material.map) meshes.push(o); });
  row.hidden = !meshes.length;
  $('#row-outfit').hidden = !!meshes.length;
  row.querySelectorAll('.chip').forEach((b) => b.classList.toggle('on', b.dataset.tint === tintV));
  for (const o of meshes) {
    const mat = o.material;
    let src = tintSrc.get(mat);
    if (!src) { src = { map: mat.map }; tintSrc.set(mat, src); }
    if (!tintV) { if (mat.map !== src.map) { mat.map.dispose(); mat.map = src.map; mat.needsUpdate = true; } continue; }
    try {
      const img = src.map.image, w = img.width, h = img.height;
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const cx = cv.getContext('2d', { willReadFrequently: true });
      cx.drawImage(img, 0, 0, w, h);
      const id = cx.getImageData(0, 0, w, h), d = id.data;
      const c = new THREE.Color(tintV).convertLinearToSRGB();
      const tr = c.r * 255, tg = c.g * 255, tb = c.b * 255, tl = Math.max(40, 0.3 * tr + 0.59 * tg + 0.11 * tb);
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i], g = d[i + 1], b = d[i + 2];
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = 0.3 * r + 0.59 * g + 0.11 * b;
        if (mx - mn > 38 || l > 150) continue;                  // peau, chemise blanche, boutons clairs : intacts
        const k = Math.min(1, (150 - l) / 30);                  // fondu doux vers les zones claires
        const f = (l / 62) * (62 / tl);                         // garde les plis et les ombres du tissu
        d[i] = r + (Math.min(255, tr * f) - r) * k; d[i + 1] = g + (Math.min(255, tg * f) - g) * k; d[i + 2] = b + (Math.min(255, tb * f) - b) * k;
      }
      cx.putImageData(id, 0, 0);
      const tex = new THREE.CanvasTexture(cv);
      tex.flipY = src.map.flipY; tex.colorSpace = src.map.colorSpace; tex.wrapS = src.map.wrapS; tex.wrapT = src.map.wrapT;
      tex.anisotropy = src.map.anisotropy; tex.channel = src.map.channel;
      if (mat.map !== src.map) mat.map.dispose();
      mat.map = tex; mat.needsUpdate = true;
    } catch (e) { console.warn('[Aiko] teinte', e); }
  }
}
document.querySelectorAll('#row-tint .chip').forEach((b) => b.addEventListener('click', () => {
  tintV = b.dataset.tint; store.set('aiko.tint', tintV); applyTint();
}));

let vrm = null;
let bones = {};
/* Points de contact des pieds pris sur la VRAIE peau, au repos, chacun rattache a l'os qui le porte (pied ou orteils).
   L'ancrage au sol utilisait des points estimes (cheville - 7 cm, orteils - 9 mm, bout des orteils - 12 mm) :
   mesure le 28/11, la peau passait jusqu'a 2 cm sous le sol en marchant, 3,3 cm au trot, et flottait a d'autres moments.
   On garde toute la surface du pied sous la cheville (semelle, talon, dessus du pied pour quand elle est a genoux),
   decimee sur une grille de 1,6 cm : environ deux cents sommets par pied (mesure : ~0,3 ms par image). */
/* Recherche en deux temps du point le plus bas : points grossiers (une case = un sommet), puis TOUS les vrais sommets autour du plus bas
   d'entre eux. Mesure : pied retourne a quatre pattes, la grille seule laissait passer la peau 4,9 mm sous le sol. */
function voisinsFins(P, region, coarse, r) {
  const h = new Map(), key = (x, y, z) => x + ',' + y + ',' + z, W = new THREE.Vector3(), cs = r;
  for (const i of region) { W.fromBufferAttribute(P, i); const k = key(Math.floor(W.x / cs), Math.floor(W.y / cs), Math.floor(W.z / cs)); let a = h.get(k); if (!a) h.set(k, (a = [])); a.push(i); }
  const NB = new Map(), V = new THREE.Vector3();
  for (const c of coarse) { if (NB.has(c)) continue; V.fromBufferAttribute(P, c); const cx = Math.floor(V.x / cs), cy = Math.floor(V.y / cs), cz = Math.floor(V.z / cs), out = [];
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) { const a = h.get(key(cx + dx, cy + dy, cz + dz)); if (a) for (const j of a) if (j !== c && W.fromBufferAttribute(P, j).distanceToSquared(V) <= r * r) out.push(j); }
    NB.set(c, Int32Array.from(out)); }
  return NB;
}
function footPoints() {
  const cand = [];
  vrm.scene.traverse((o) => { if (o.isSkinnedMesh && !/^wear_/.test(o.name)) cand.push(o); });
  const corps = cand.find((o) => o.name === 'Body_corps') || cand.sort((a, b) => b.geometry.attributes.position.count - a.geometry.attributes.position.count)[0] || null;   // le corps, jamais un vetement
  if (!corps || !bones.lFoot) return null;
  // indices des sommets (et non des points rattaches a un os) : la silhouette change l'echelle des os BRUTS, que la peau suit
  // et pas les os normalises ; des points rigides sur les os normalises s'ecartaient de la peau (6 mm debout, mesure).
  try { vrm.humanoid.update(); } catch (_) {}
  rig.updateMatrixWorld(true); corps.updateWorldMatrix(true, false);
  const P = corps.geometry.attributes.position, W = new THREE.Vector3();
  const H = bones.hips.getWorldPosition(new THREE.Vector3());
  const fL = bones.lFoot.getWorldPosition(new THREE.Vector3()), fR = bones.rFoot.getWorldPosition(new THREE.Vector3());
  const hAnk = Math.min(fL.y, fR.y), grid = { L: new Map(), R: new Map() }, top = { L: new Map(), R: new Map() }, region = [];
  for (let i = 0; i < P.count; i++) {
    corps.getVertexPosition(i, W); W.applyMatrix4(corps.matrixWorld);
    if (W.y > hAnk) continue;                                            // sous la cheville : semelle, talon, dessus du pied
    const k = (W.x - H.x) * (fL.x - H.x) > 0 ? 'L' : 'R';
    if (W.distanceTo(k === 'L' ? fL : fR) > 0.32) continue;
    region.push(i);
    const key = Math.round(W.x / 0.016) + ',' + Math.round(W.y / 0.016) + ',' + Math.round(W.z / 0.016);
    const prev = grid[k].get(key); if (prev && prev[1] <= W.y) continue;   // une case de 1,6 cm = son sommet le plus bas (erreur < 1 mm sur la courbe du talon, cout divise par deux)
    grid[k].set(key, [i, W.y]);
    const pt = top[k].get(key); if (!pt || pt[1] < W.y) top[k].set(key, [i, W.y]);   // et son sommet le plus haut : le dessus du pied, quand le pied est retourne
  }
  const rawF = { L: vrm.humanoid.getRawBoneNode('leftFoot'), R: vrm.humanoid.getRawBoneNode('rightFoot') };
  const out = { mesh: corps, L: [...grid.L.values()].map((x) => x[0]), R: [...grid.R.values()].map((x) => x[0]),
    LT: [...top.L.values()].map((x) => x[0]), RT: [...top.R.values()].map((x) => x[0]),
    raw: rawF, q0: { L: rawF.L ? rawF.L.getWorldQuaternion(new THREE.Quaternion()) : null, R: rawF.R ? rawF.R.getWorldQuaternion(new THREE.Quaternion()) : null } };
  out.NB = voisinsFins(P, region, [...out.L, ...out.R, ...out.LT, ...out.RT], 0.02);
  return out;
}
/* Reste du corps (bassin, ventre, buste, cuisses, genoux et tibias, bras) : vrais sommets de peau par os, a la place des spheres estimees
   (mesure : genou flechi a quatre pattes -20 mm, bas-ventre a plat ventre -8 mm avec les spheres). Chaque groupe garde une borne
   prudente (distance max a son os + marge) : il n'est examine que s'il PEUT etre plus bas que le minimum courant (debout : jamais). */
function bodyPoints() {
  let corps = null; vrm.scene.traverse((o) => { if (o.isSkinnedMesh && o.name === 'Body_corps') corps = o; });
  if (!corps || !corps.skeleton) return null;
  const H = vrm.humanoid, bonesS = corps.skeleton.bones, tgt = new Map();
  for (const n of ['hips', 'spine', 'chest', 'upperChest', 'neck', 'head', 'leftUpperLeg', 'rightUpperLeg', 'leftLowerLeg', 'rightLowerLeg', 'leftShoulder', 'rightShoulder', 'leftUpperArm', 'rightUpperArm', 'leftLowerArm', 'rightLowerArm']) {
    const bn = H.getRawBoneNode(n), i = bn ? bonesS.indexOf(bn) : -1; if (i >= 0) tgt.set(i, { bone: bn, name: n }); }
  for (const nm of ['LeftBreast', 'RightBreast', 'LeftButtock', 'RightButtock']) { const bn = vrm.scene.getObjectByName(nm), i = bn ? bonesS.indexOf(bn) : -1; if (i >= 0) tgt.set(i, { bone: bn, name: nm }); }
  try { H.update(); } catch (_) {}
  rig.updateMatrixWorld(true); corps.updateWorldMatrix(true, false);
  const P = corps.geometry.attributes.position, SI = corps.geometry.attributes.skinIndex, SW = corps.geometry.attributes.skinWeight, W = new THREE.Vector3(), B = new THREE.Vector3();
  const G = new Map(), region = [];
  for (let i = 0; i < P.count; i++) {
    let bw = 0, bj = -1; for (let k = 0; k < 4; k++) { const w = SW.getComponent(i, k); if (w > bw) { bw = w; bj = SI.getComponent(i, k); } }
    const t = tgt.get(bj); if (!t) continue;
    region.push(i);
    let g = G.get(bj); if (!g) G.set(bj, (g = { bone: t.bone, name: t.name, cells: new Map(), R: 0 }));
    W.fromBufferAttribute(P, i); const key = Math.round(W.x / 0.03) + ',' + Math.round(W.y / 0.03) + ',' + Math.round(W.z / 0.03);
    if (!g.cells.has(key)) g.cells.set(key, i);
    corps.getVertexPosition(i, W).applyMatrix4(corps.matrixWorld); g.R = Math.max(g.R, W.distanceTo(t.bone.getWorldPosition(B)));
  }
  const groups = [...G.values()].map((g) => ({ bone: g.bone, name: g.name, pts: [...g.cells.values()], R: g.R * 1.3 + 0.03 }));   // marge : la peau suit aussi les os voisins quand une articulation plie
  const out = { mesh: corps, groups };
  out.NB = voisinsFins(P, region, groups.flatMap((g) => g.pts), 0.035);
  return out;
}
/* Doigts : vrais sommets (pour verifier qu'aucun doigt ne traverse le sol apres le poignet d'appui). */
function fingerSkinPoints() {
  let corps = null; vrm.scene.traverse((o) => { if (o.isSkinnedMesh && o.name === 'Body_corps') corps = o; });
  if (!corps || !corps.skeleton) return null;
  const H = vrm.humanoid, bonesS = corps.skeleton.bones, side = new Map(), pouceB = new Set();
  for (const S of ['left', 'right']) for (const f of ['Thumb', 'Index', 'Middle', 'Ring', 'Little']) for (const j of ['Metacarpal', 'Proximal', 'Intermediate', 'Distal']) {
    const bn = H.getRawBoneNode(S + f + j), i = bn ? bonesS.indexOf(bn) : -1; if (i >= 0) { side.set(i, S === 'left' ? 'L' : 'R'); if (f === 'Thumb') pouceB.add(i); } }
  const pouce = new Set();
  const P = corps.geometry.attributes.position, SI = corps.geometry.attributes.skinIndex, SW = corps.geometry.attributes.skinWeight, W = new THREE.Vector3(), grid = { L: new Map(), R: new Map() }, region = [];
  for (let i = 0; i < P.count; i++) {
    let bw = 0, bj = -1; for (let k = 0; k < 4; k++) { const w = SW.getComponent(i, k); if (w > bw) { bw = w; bj = SI.getComponent(i, k); } }
    const s = side.get(bj); if (!s) continue;
    region.push(i); W.fromBufferAttribute(P, i); if (pouceB.has(bj)) pouce.add(i);
    const key = Math.round(W.x / 0.012) + ',' + Math.round(W.y / 0.012) + ',' + Math.round(W.z / 0.012);
    if (!grid[s].has(key)) grid[s].set(key, i);
  }
  const out = { mesh: corps, L: [...grid.L.values()], R: [...grid.R.values()], pouce };
  out.NB = voisinsFins(P, region, [...out.L, ...out.R], 0.016);
  return out;
}
/* Paume : vrais sommets de la peau portes par l'os de la main (paume, dos, poignet ; pas les doigts). Quand la main sert d'appui
   (roue, pompes, a quatre pattes), c'est elle qui touche le sol ; une sphere de 3,5 cm autour de l'os laissait les doigts
   traverser le sol (mesure : -110 mm en roue, -72 mm en pompes) et la paume flotter. Une case de 1 cm = un sommet. */
function handPoints() {
  const corps = (() => { let c = null; vrm.scene.traverse((o) => { if (o.isSkinnedMesh && o.name === 'Body_corps') c = o; }); return c; })();
  if (!corps || !corps.skeleton) return null;
  const hb = { L: vrm.humanoid.getRawBoneNode('leftHand'), R: vrm.humanoid.getRawBoneNode('rightHand') }; if (!hb.L || !hb.R) return null;
  const bi = { L: corps.skeleton.bones.indexOf(hb.L), R: corps.skeleton.bones.indexOf(hb.R) }; if (bi.L < 0 || bi.R < 0) return null;
  try { vrm.humanoid.update(); } catch (_) {}
  rig.updateMatrixWorld(true); corps.updateWorldMatrix(true, false);
  const P = corps.geometry.attributes.position, SI = corps.geometry.attributes.skinIndex, SW = corps.geometry.attributes.skinWeight, W = new THREE.Vector3(), grid = { L: new Map(), R: new Map() }, region = [];
  for (let i = 0; i < P.count; i++) {
    let bw = 0, bj = -1; for (let k = 0; k < 4; k++) { const w = SW.getComponent(i, k); if (w > bw) { bw = w; bj = SI.getComponent(i, k); } }
    const s = bj === bi.L ? 'L' : bj === bi.R ? 'R' : null; if (!s) continue;
    W.fromBufferAttribute(P, i); region.push(i);
    const key = Math.round(W.x / 0.01) + ',' + Math.round(W.y / 0.01) + ',' + Math.round(W.z / 0.01);
    if (!grid[s].has(key)) grid[s].set(key, i);
  }
  const out = { mesh: corps, L: [...grid.L.values()], R: [...grid.R.values()] };
  out.NB = voisinsFins(P, region, [...out.L, ...out.R], 0.015);
  return out;
}
/* Main en COLLISIONNEURS par os (recette des jeux et de la VR : un collisionneur par phalange, collé à son os et ajusté au maillage — Meta
   Interaction SDK, « bone proxy colliders ») : ici de VRAIS sommets de la peau, regroupés par l'os qui les porte, et recalculés avec la même
   formule que la carte graphique (mélange des os, poids compris) — un mélange rigide par os se trompait de 4 à 6 mm aux articulations pliées
   (mesuré). Un essai de repli se teste en quelques multiplications, sans re-skinner tout le maillage. Mesuré : bout des doigts 28-29 mm
   au-delà de la dernière articulation, rayon 7-11 mm — l'ancien modèle (pulpe à 21 mm, rayon 2 mm) ne voyait pas le vrai bout du doigt. */
function rigidHandProxy() {
  let corps = null; vrm.scene.traverse((o) => { if (o.isSkinnedMesh && o.name === 'Body_corps') corps = o; });
  if (!corps || !corps.skeleton) return null;
  try { vrm.humanoid.update(); } catch (_) {}
  rig.updateMatrixWorld(true); corps.updateWorldMatrix(true, false);
  const H = vrm.humanoid, BS = corps.skeleton.bones, ent = new Map(), out = { l: {}, r: {}, mesh: corps };
  const J = { Thumb: ['Metacarpal', 'Proximal', 'Distal'], Index: ['Proximal', 'Intermediate', 'Distal'], Middle: ['Proximal', 'Intermediate', 'Distal'], Ring: ['Proximal', 'Intermediate', 'Distal'], Little: ['Proximal', 'Intermediate', 'Distal'] };
  for (const [S, hk] of [['left', 'l'], ['right', 'r']]) {
    const add = (name, vox) => { const raw = H.getRawBoneNode(name), i = raw ? BS.indexOf(raw) : -1; if (i < 0) return null;
      const e = { name, raw, bone: i, vox, cells: new Map() }; ent.set(i, e); return e; };
    for (const f in J) out[hk][f] = J[f].map((j) => add(S + f + j, 0.0065)).filter(Boolean);
    out[hk].Hand = add(S + 'Hand', 0.014);          // toute la main (paume ET dos : le dos peut buter, vu — main sous le menton, dos dans le cou)
  }
  const P = corps.geometry.attributes.position, SI = corps.geometry.attributes.skinIndex, SW = corps.geometry.attributes.skinWeight, W = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    let bw = 0, bj = -1; for (let k = 0; k < 4; k++) { const w = SW.getComponent(i, k); if (w > bw) { bw = w; bj = SI.getComponent(i, k); } }
    const e = ent.get(bj); if (!e) continue;
    corps.getVertexPosition(i, W).applyMatrix4(corps.matrixWorld);
    const key = Math.round(W.x / e.vox) + ',' + Math.round(W.y / e.vox) + ',' + Math.round(W.z / e.vox);
    if (!e.cells.has(key)) { const q = W.clone(); q.i = i; e.cells.set(key, q); }
  }
  // PULPE réelle de l'index (bout du doigt, côté paume) : le sommet de la dernière phalange le plus côté paume parmi ceux du dernier quart
  // de sa longueur. Le contact « bout du doigt » visait un point à 21 mm de l'articulation, sur l'axe ; le vrai bout est à 28-29 mm et la
  // pulpe 6-7 mm côté paume (mesuré) : l'index s'enfonçait de 5 à 7 mm dans la mâchoire, le nez, l'oreille.
  for (const hk of ['l', 'r']) {
    const e = out[hk].Index && out[hk].Index[2], h = out[hk].Hand; if (!e || !h) continue;
    const hp = h.raw.getWorldPosition(new THREE.Vector3()), nm = (n) => H.getRawBoneNode((hk === 'l' ? 'left' : 'right') + n).getWorldPosition(new THREE.Vector3());
    const F = nm('MiddleProximal').sub(hp).normalize(), T = nm('IndexProximal').sub(nm('LittleProximal')); T.addScaledVector(F, -T.dot(F)).normalize();
    const N = new THREE.Vector3().crossVectors(F, T).normalize(); if (hk === 'l') N.negate();
    const j = e.raw.getWorldPosition(new THREE.Vector3()), pts = [...e.cells.values()];
    const ax = pts.reduce((m, p) => (p.distanceTo(j) > m.distanceTo(j) ? p : m), j).clone().sub(j), L = ax.length(); ax.normalize();
    let best = -1e9, bk = -1; pts.forEach((p, k) => { const v = p.clone().sub(j), al = v.dot(ax); if (al < 0.7 * L) return; const sc = v.dot(N); if (sc > best) { best = sc; bk = k; } });
    out[hk].pad = bk;                                                     // indice dans la liste des sommets de la dernière phalange de l'index
  }
  const B = corps.bindMatrix;
  for (const e of ent.values()) {
    const pts = [...e.cells.values()], n = pts.length; e.n = n; e.idx = Int32Array.from(pts, (p) => p.i);
    e.v = new Float32Array(n * 3); e.ji = new Uint16Array(n * 4); e.jw = new Float32Array(n * 4);
    pts.forEach((p, k) => { W.fromBufferAttribute(P, p.i).applyMatrix4(B); e.v[k * 3] = W.x; e.v[k * 3 + 1] = W.y; e.v[k * 3 + 2] = W.z;
      for (let q = 0; q < 4; q++) { e.ji[k * 4 + q] = SI.getComponent(p.i, q); e.jw[k * 4 + q] = SW.getComponent(p.i, q); } });
    e.bones = [...new Set([...e.ji].filter((bi, q) => e.jw[q] > 0))];
    // deux grappes le long de la phalange (moitié proche, moitié lointaine), chacune dans sa sphère : une seule distance suffit
    // le plus souvent à savoir qu'une grappe entière est loin de la peau (ou toute dedans)
    const inv = new THREE.Matrix4().copy(e.raw.matrixWorld).invert(), all = pts.map((p, k) => k);
    const ctr0 = pts.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / Math.max(1, n));
    const far = pts.reduce((m, p) => (p.distanceTo(ctr0) > m.distanceTo(ctr0) ? p : m), ctr0), ax = far.clone().sub(ctr0).normalize();
    const parts = e.name.endsWith('Hand') ? [all] : [all.filter((k) => pts[k].clone().sub(ctr0).dot(ax) < 0), all.filter((k) => pts[k].clone().sub(ctr0).dot(ax) >= 0)].filter((a) => a.length);
    e.cl = parts.map((ks) => { const c = ks.reduce((a, k) => a.add(pts[k]), new THREE.Vector3()).multiplyScalar(1 / ks.length);
      const R = ks.reduce((m, k) => Math.max(m, pts[k].distanceTo(c)), 0) + 0.005;   // + marge : le mélange aux articulations écarte un peu la peau du repère de l'os
      return { c: c.applyMatrix4(inv), R, k: Int16Array.from(ks) }; });
    delete e.cells;
  }
  return out;
}
const groups = { top: [], bottom: [], full: [], shoes: [], hair: [], glasses: [] };
const OUTFIT_SHOW = {
  nue:      { top: 0, bottom: 0, full: 0, shoes: 0 },
  moitie:   { top: 0, bottom: 1, full: 0, shoes: 1 },
  habillee: { top: 1, bottom: 1, full: 1, shoes: 1 },
};
const OUTFIT_LABEL = { nue: 'Tenue : nue', moitie: 'Tenue : moitié', habillee: 'Tenue : habillée' };
let hairOn = true, glassesOn = false;
let currentOutfit = store.get('aiko.outfit', 'nue');   // (31 déc.) sans réglage enregistré (nouvelle adresse, nouvel appareil) : pas d'habit, comme il l'a décidé
if (!OUTFIT_SHOW[currentOutfit]) currentOutfit = 'nue';
let greeted = false;

// Poses : turn = rotation du corps, sit = assise (0..1), lie = allongée (0..1)
const POSES = {
  front: { label: 'Debout',   turn: 0,    sit: 0, lie: 0 },
  sit:   { label: 'Assise',   turn: 0,    sit: 1, lie: 0 },
  side:  { label: 'De côté',  turn: 0.85, sit: 0, lie: 0 },
  bed:   { label: 'Allongée', turn: 0,    sit: 0, lie: 1 },
};
let currentPose = store.get('aiko.pose', 'front');
if (!POSES[currentPose]) currentPose = 'front';
const poseCur = { turn: 0, sit: 0, lie: 0 };
// Mesures du modèle chargé (pour asseoir/coucher n'importe quel VRM à la bonne hauteur)
const body = { upper: 0.4, lower: 0.4, foot: 0.08, height: 1.5, hipsY: 0, legDir: -1 };

// Classe un mesh d'après son nom + le nom de ses matériaux (convention VRoid : Tops_01_CLOTH, etc.)
function categorize(o) {
  const mats = Array.isArray(o.material) ? o.material : [o.material];
  const matNames = mats.map((m) => (m && m.name) || '').join(' ').toLowerCase();
  const s = (o.name || '').toLowerCase() + ' ' + matNames;
  if (/glass|megane/.test(s)) return 'glasses';
  if (/hair/.test(s)) return 'hair';
  if (/skin/.test(matNames)) return 'other';               // la peau n'est jamais masquée
  if (/shoe|boot|sock|sneaker|sandal|heel|loafer/.test(s)) return 'shoes';
  if (/onepiece|one_piece|dress|robe|gown|kimono|jumpsuit/.test(s)) return 'full';   // pièce unique haut+bas
  if (/bottom|pants|trouser|skirt|shorts|panties|underwear|leggings|tights|briefs/.test(s)) return 'bottom';
  if (/top|shirt|blouse|jacket|blazer|coat|suit|sweater|hoodie|vest|cardigan|uniform|brassiere|bra\b/.test(s)) return 'top';
  return 'other';
}

function disposeCurrent() {
  if (!vrm) return;
  rig.remove(vrm.scene);
  VRMUtils.deepDispose(vrm.scene);
  vrm = null;
  bones = {};
}

/* Préparation du corps découpée en étapes (mesuré : ~3 s de calcul d'un seul bloc sur ordinateur, ~10-13 s de page figée sur téléphone).
   Entre deux étapes, le navigateur reprend la main : on peut écrire, lire, l'entendre. La boucle d'animation attend que le corps soit
   prêt (CORPS.prep) : rien ne bouge ni ne s'affiche sur un corps à moitié préparé, comme avant. Même ordre, mêmes calculs. */
const CORPS = { prep: false, etapes: [], t: 0, total: 0 };
const _corpsPause = () => new Promise((r) => { if (window.scheduler && typeof window.scheduler.yield === 'function') window.scheduler.yield().then(r, r); else setTimeout(r, 0); });
async function corpsEtape(nom, f) {
  const t = performance.now();
  try { return await f(); } finally { CORPS.etapes.push([nom, Math.round(performance.now() - t)]); try { loaderMsg.textContent = window.__sans3d ? '' : 'Préparation de son corps…'; } catch (_) {} await _corpsPause(); }
}
/* Ce qui déplace Aiko dans le monde (placement dans le hall quand la villa arrive…) attend la fin de la préparation de son corps :
   certaines étapes (sillon, plan du milieu) lisent des positions dans le monde ; un déplacement au milieu les fausserait.
   Mesuré : la villa la plaçait à 1,2 m pendant la préparation dès qu'elle tardait un peu (téléphone lent) → sillon calculé décalé. */
function apresCorps(f) { if (!CORPS.prep) { f(); return; } (CORPS.apres = CORPS.apres || []).push(f); }
function onLoaded(gltf, label, isDemo) {
  CORPS.prep = true; CORPS.etapes = []; CORPS.t = performance.now();
  onLoadedCorps(gltf, label, isDemo).catch((e) => { console.error(e); loaderFail('La préparation de son corps a échoué. Réessaie.'); })
    .finally(() => { CORPS.prep = false; CORPS.total = Math.round(performance.now() - CORPS.t); const l = CORPS.apres || []; CORPS.apres = []; for (const f of l) { try { f(); } catch (e) { console.warn('après le corps', e); } } });
}
async function onLoadedCorps(gltf, label, isDemo) {
  let next = gltf.userData && gltf.userData.vrm;
  if (!next) { try { next = makeGlbAvatar(gltf); } catch (e) { console.error(e); next = null; } }
  if (!next) { loaderFail('Ce fichier n\'est ni un VRM ni un avatar GLB compatible (squelette Mixamo / Avaturn).'); return; }
  disposeCurrent();
  for (const k in groups) groups[k] = [];

  // Optimisations three-vrm : sommets inutilisés supprimés, squelettes fusionnés.
  // Protégées : un échec ici ne doit pas empêcher l'affichage.
  if (!next.isGlb) {
    try { VRMUtils.removeUnnecessaryVertices(gltf.scene); } catch (e) { console.warn('[Aiko] removeUnnecessaryVertices', e); }
    try { if (VRMUtils.combineSkeletons) VRMUtils.combineSkeletons(gltf.scene); } catch (e) { console.warn('[Aiko] combineSkeletons', e); }
  }

  vrm = next;
  if (!vrm.isGlb) VRMUtils.rotateVRM0(vrm);
  setRealistic(!!vrm.isGlb);
  vrm.scene.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.frustumCulled = false;
      const c = /^wear_/.test(o.name) ? 'other' : categorize(o);
      if (c !== 'other') groups[c].push(o);
    }
  });
  if (vrm.lookAt) vrm.lookAt.target = lookAtTarget;
  rig.position.set(0, 0, 0); WORLD.x = WORLD.z = 0;
  rig.rotation.set(0, 0, 0);
  rig.add(vrm.scene);

  // Os mis en cache une fois (plus de recherche à chaque image)
  const bn = (n) => { try { return vrm.humanoid ? vrm.humanoid.getNormalizedBoneNode(n) : null; } catch (_) { return null; } };
  bones = {
    hips: bn('hips'), spine: bn('spine'), chest: bn('chest'), uChest: bn('upperChest'), neck: bn('neck'), head: bn('head'), lSh: bn('leftShoulder'), rSh: bn('rightShoulder'),
    lArm: bn('leftUpperArm'), rArm: bn('rightUpperArm'), lLowArm: bn('leftLowerArm'), rLowArm: bn('rightLowerArm'), lHand: bn('leftHand'), rHand: bn('rightHand'),
    lFoot: bn('leftFoot'), rFoot: bn('rightFoot'), lToes: bn('leftToes'), rToes: bn('rightToes'),
    lUpLeg: bn('leftUpperLeg'), rUpLeg: bn('rightUpperLeg'), lLowLeg: bn('leftLowerLeg'), rLowLeg: bn('rightLowerLeg'),
  };
  // Doigts : légèrement repliés, comme une main détendue (sinon main raide de mannequin)
  bones.fingers = [];
  for (const [side, sg] of [['left', -1], ['right', 1]]) {
    ['Index', 'Middle', 'Ring', 'Little'].forEach((f, i) => {
      [['Proximal', 0.16], ['Intermediate', 0.3], ['Distal', 0.14]].forEach(([seg, a]) => { const n = bn(side + f + seg); if (n) bones.fingers.push([n, sg * a * (1 + i * 0.22)]); });   // main au repos : doigts souples, légèrement plus pliés vers l'auriculaire
    });
  }
  jigSetup(vrm.scene);
  try { skinSetup(vrm.scene); surfSetup(); } catch (e) { console.warn('contact', e); }
  await _corpsPause();
  // Doigts individuels (pour les formes de main : index pointé, pouce levé, V, poing…)
  bones.hand = { r: {}, l: {} };
  for (const [side, k] of [['right', 'r'], ['left', 'l']]) {
    for (const f of ['Index', 'Middle', 'Ring', 'Little']) bones.hand[k][f] = ['Proximal', 'Intermediate', 'Distal'].map((sg) => bn(side + f + sg)).filter(Boolean);
    bones.hand[k].Thumb = ['ThumbMetacarpal', 'ThumbProximal', 'ThumbDistal'].map((sg) => bn(side + sg)).filter(Boolean);
  }
  // Mesures prises debout, avant toute pose
  rig.updateMatrixWorld(true);
  try { buildBodyMap(bones); } catch (e) { bodyMap = null; }
  const wp = (n) => { const b = bn(n); return b ? b.getWorldPosition(new THREE.Vector3()) : null; };
  const pU = wp('leftUpperLeg'), pL = wp('leftLowerLeg'), pF = wp('leftFoot'), pH = wp('head');
  if (pU && pL && pF) { body.upper = pU.distanceTo(pL); body.lower = pL.distanceTo(pF); body.foot = Math.max(0.02, pF.y); }
  if (pH) body.height = pH.y + 0.16;
  body.hipsY = bones.hips ? bones.hips.position.y : 0; body.hipsX = bones.hips ? bones.hips.position.x : 0; body.hipsZ = bones.hips ? bones.hips.position.z : 0;
  { const te = (n, t) => { const e = vrm.scene.getObjectByName(n), p = wp(t); return e && p ? e.getWorldPosition(new THREE.Vector3()).sub(p) : null; };
    const L = te('LeftToe_End', 'leftToes'), R = te('RightToe_End', 'rightToes'); body.toeEnd = L && R ? { L, R } : null; }   // bout des orteils, par rapport à leur base
  body.anchL = wp('leftFoot'); body.anchR = wp('rightFoot');   // position des pieds au sol, au repos : cibles pour l'IK jambes (postures porteuses)
  try { body.footPts = footPoints(); } catch (e) { body.footPts = null; console.warn('pieds', e); }
  try { body.handPts = handPoints(); } catch (e) { body.handPts = null; console.warn('paumes', e); }
  await _corpsPause();
  try { body.bodyPts = bodyPoints(); } catch (e) { body.bodyPts = null; console.warn('corps', e); }
  await _corpsPause();
  try { body.fingerPts = fingerSkinPoints(); } catch (e) { body.fingerPts = null; console.warn('doigts', e); }
  try { body.handRig = rigidHandProxy(); } catch (e) { body.handRig = null; console.warn('main rigide', e); }
  body.legDir = (vrm.meta && vrm.meta.metaVersion === '0') ? 1 : -1;   // VRM 0.x regarde dans l'autre sens
  const seat = body.lower + body.foot - 0.07;
  stool.scale.set(1, seat, 1);
  stool.position.set(0, seat / 2, -0.04);
  bedMesh.scale.set(body.height + 0.5, BED_H, 0.95);
  bedMesh.position.set(0, BED_H / 2, 0);
  poseCur.turn = POSES[currentPose].turn; poseCur.sit = POSES[currentPose].sit; poseCur.lie = POSES[currentPose].lie;
  body.k = clamp(body.height / 1.45, 0.8, 1.6);          // cadrage proportionnel à la taille du modèle
  body.cam = vrm.isGlb ? 2.55 : 2.4;                       // avatar réaliste : cadrage plus proche, comme une conversation
  CAM.dist = currentPose === 'bed' ? bedDist() : 3.9 * body.k; CAM.py = currentPose === 'bed' ? 0 : -0.38 * body.k; CAM.frame = 0;   // corps entier au démarrage

  CORPS.etapes.push(['modèle, squelette et repères', Math.round(performance.now() - CORPS.t)]); await _corpsPause();
  await corpsEtape('peau', () => { applyShape(); setRealistic(!!vrm.isGlb); applyTint(); });
  await corpsEtape('vêtements', () => { if (wrSetup(vrm.scene)) $('#row-tint').hidden = true; });
  await corpsEtape('correctifs', () => { try { correctivesSetup(); } catch (_) {} try { romSetup(vrm.scene); } catch (_) {} });
  // étapes lourdes : rejouées d'un bloc depuis le cache du corps calculé quand rien n'a changé (04b), calculées sinon
  CORPS.cache = await corpsChaine([
    ['pubis', () => monsSetup()],
    ['poitrine', () => areolaSetup()],
    ['fesses', () => { try { fesseBresilienneSetup(); } catch (e) { console.warn('fesses', e); } }],
    ['cuisses', () => { try { cuissesSetup(); } catch (e) { console.warn('cuisses', e); } }],
    ['ventre', () => { try { ventreSetup(); } catch (e) { console.warn('ventre', e); } }],
    ['sillon', () => cleftSetup()],
  ], _corpsPause);
  await corpsEtape('plan du milieu', () => { try { sillonPlanSetup(); } catch (e) { console.warn('plan du milieu', e); } });   // à chaque lancement, cache ou pas
  await corpsEtape('cuir chevelu et sourcils', () => { scalpSetup(); browSetup(); });
  await corpsEtape('formes du fessier', () => { try { if (typeof gluteLisser === 'function' && typeof MORPHO !== 'undefined' && MORPHO.mesh) gluteLisser(MORPHO.mesh); } catch (e) { console.warn('lissage forme fessier', e); } });   // formes « écartées / serrées » adoucies + correctif de pose (14)
  if (typeof anatInit === 'function') { if (window.requestIdleCallback) requestIdleCallback(() => anatInit(), { timeout: 6000 }); else setTimeout(anatInit, 1500); }   // anatomie pelvienne interne : construite au premier moment libre après le corps (≈ 0,3 s de calcul), cachée par défaut
  glassesOn = false;
  demoLock = !!isDemo;
  document.querySelectorAll('#row-outfit .chip').forEach((b) => b.classList.toggle('off', demoLock && b.dataset.outfit !== 'habillee'));
  if (demoLock) {      // tout réafficher, sans toucher à la tenue mémorisée pour ton vrai modèle
    ['top', 'bottom', 'full', 'shoes'].forEach((k) => groups[k].forEach((m) => { m.visible = true; }));
    document.querySelectorAll('#row-outfit .chip').forEach((b) => b.classList.toggle('on', b.dataset.outfit === 'habillee'));
  } else applyOutfit(currentOutfit, true);
  applyHair();
  applyGlasses();
  $('#btn-lunettes').classList.toggle('off', !groups.glasses.length);
  $('#btn-cheveux').classList.toggle('off', !groups.hair.length);
  $('#credit').textContent = isDemo ? 'Avatar construit avec MakeHuman/MPFB (CC0) · « ＋ VRM perso » pour charger le tien (.vrm ou .glb)' : '';
  { const t = performance.now();   // shaders compilés en parallèle AVANT la première image (KHR_parallel_shader_compile) : plus de gel quand elle apparaît
    try { if (renderer.compileAsync) await Promise.race([renderer.compileAsync(scene, camera), new Promise((r) => setTimeout(r, 8000))]); } catch (e) { console.warn('shaders', e); }
    CORPS.etapes.push(['shaders', Math.round(performance.now() - t)]); }
  { const t = performance.now();   // la peau 4K AVANT qu'elle apparaisse : avant, elle se montrait avec la peau 2K (plus hâlée) puis devenait claire quelques secondes après (vu par Aman, 4 déc.)
    try { if (typeof peau4kPossible === 'function' && peau4kPossible() && PEAU4K.etat === 'attente') { peau4kCharger(); await new Promise((r) => { const t0 = Date.now(), f = () => (PEAU4K.etat !== 'charge' || Date.now() - t0 > 9000) ? r() : setTimeout(f, 100); f(); }); } } catch (_) {}
    CORPS.etapes.push(['peau 4K', Math.round(performance.now() - t)]); }
  try { if (typeof reliefDemarrage === 'function') reliefDemarrage(); } catch (_) {}   // relief forcé « on » : chargé tout de suite ; en « auto », il attend que l'affichage soit mesuré fluide (reliefSiFluide, 15)
  loaderEl.classList.add('hidden');
  setStatus();
  if (!greeted) {
    greeted = true;
    if (!cap.sample) addLog('ai', 'Je suis là.');
  }
  if (modelLoaded) modelLoaded();
  try { if (navigator.serviceWorker) navigator.serviceWorker.ready.then((r) => { if (r.active) r.active.postMessage({ aiko: 'precache' }); }); } catch (_) {}   // le corps est chargé : le service worker le garde (sans le retélécharger)
  const noClothes = !(groups.top.length + groups.bottom.length + groups.full.length);
  if (noClothes) showToast('Aucun vêtement séparé détecté : les tenues seront sans effet');
  else showToast(label || 'Glisse pour tourner · pince ou molette pour zoomer');
  console.log('[Aiko] modèle chargé', Object.fromEntries(Object.entries(groups).map(([k, v]) => [k, v.length])));
}

function loaderFail(msg) {
  loaderMsg.textContent = msg;
  loaderRetry.hidden = false;
}

function loadURL(url, isDemo, onFail) {
  gltfLoader.load(
    url,
    (g) => onLoaded(g, null, isDemo),
    (ev) => { if (ev.total) loaderMsg.textContent = 'Chargement du modèle 3D… ' + Math.round((ev.loaded / ev.total) * 100) + '%'; },
    (err) => { console.error(err); onFail(); }
  );
}

function loadDefault() {
  loaderEl.classList.remove('hidden');
  loaderRetry.hidden = true;
  loaderMsg.textContent = 'Chargement du modèle 3D…';
  // Page hébergée : le gabarit est livré à côté de la page, encodé dans model.json.
  const demo = async () => {
    try {
      const res = await fetch(new URLSearchParams(location.search).get('model') === 'preview' ? './model.preview.json' : './model.json');   // ?model=preview : aperçu d'un corps reconstruit sur son serveur
      if (!res.ok) throw new Error('HTTP ' + res.status);
      loaderMsg.textContent = 'Préparation du modèle 3D…';
      const b64 = (await res.json()).b64; let bytes;
      if (typeof Uint8Array.fromBase64 === 'function') bytes = Uint8Array.fromBase64(b64);   // décodeur natif du navigateur : bien plus rapide que la boucle
      else { const bin = atob(b64); bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i); }
      gltfLoader.parse(bytes.buffer, '', (g) => onLoaded(g, null, true),
        (err) => { console.error(err); loaderFail('Impossible de lire le modèle.'); });
    } catch (e) { console.error(e); loaderFail('Échec du chargement du modèle. Réessaie.'); }
  };
  if (LOCAL_VRM_URL) loadURL(LOCAL_VRM_URL, false, demo);
  else demo();
}

function loadVRMFile(f) {
  loaderEl.classList.remove('hidden');
  loaderRetry.hidden = true;
  loaderMsg.textContent = 'Lecture de « ' + f.name + ' »…';
  f.arrayBuffer()
    .then((buf) => gltfLoader.parse(buf, '', (g) => onLoaded(g, 'Modèle chargé : ' + f.name, false),
      (err) => { console.error(err); loaderFail('Impossible de lire ce fichier VRM.'); }))
    .catch(() => loaderFail('Impossible de lire ce fichier.'));
}

loaderRetry.addEventListener('click', loadDefault);
$('#file-vrm').addEventListener('change', (e) => {
  const f = e.target.files && e.target.files[0];
  e.target.value = '';
  if (f) loadVRMFile(f);
});
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', (e) => {
  e.preventDefault();
  const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
  if (f && /\.(vrm|glb)$/i.test(f.name)) loadVRMFile(f);
});

/* ── Cache du corps calculé : le remodelage n'est plus refait à chaque lancement ──
   Mesuré : ~2,3 s de calcul (pubis, poitrine, fesses, cuisses, ventre, sillon) à chaque démarrage, ~9 s sur un téléphone moyen.
   Chaque étape est mémorisée dans IndexedDB : ce qu'elle a changé (attributs de géométrie, index, formes, sur tous les maillages),
   l'état complet des objets du corps (AREO, MONS, TETON, SEIN_LOD, FESSE_BR, CUISSES, VENTRE) et les window.__* qu'elle a posés.
   Garde-fous :
   - clé = signature du code du corps (03-04, injectée au build) + étape + empreinte de TOUT ce qui entre (géométrie de tous les maillages,
     état des objets du corps, réglages window.__) : un changement de code, de modèle ou de réglage → recalcul ;
   - une étape qui touche un matériau, remplace une géométrie, ou laisse un état non copiable n'est JAMAIS mise en cache (refus noté) ;
   - tout est vérifié avant d'appliquer (tailles, présence) ; en cas de doute : calcul normal.
   Ce qui a été modifié sur place est réécrit sur place (les systèmes qui tiennent une référence la gardent), comme le calcul l'aurait fait.
   Désactivable : localStorage 'aiko.corpsCache' = '0'. */
const CORPS_CACHE = { sig: '0c77ceb9ac26', db: null, ouvert: null, hits: 0, calculs: 0, ecrits: 0, refus: {}, erreurs: [] };
function _ccObjets() { return { AREO, CUISSES, FESSE_BR, LIS, MONS, SEIN_LOD, TETON, VENTRE }; }   // tous les objets globaux que la chaîne écrit (relevé dans le code)
function _ccActif() { try { return localStorage.getItem('aiko.corpsCache') !== '0' && typeof indexedDB !== 'undefined'; } catch (_) { return false; } }
const _CC_T = [['isVector2', 'Vector2'], ['isVector3', 'Vector3'], ['isVector4', 'Vector4'], ['isQuaternion', 'Quaternion'], ['isColor', 'Color'], ['isMatrix3', 'Matrix3'], ['isMatrix4', 'Matrix4']];
/* Registre des fonctions connues (chemin dans les objets du corps, relevé AVANT tout calcul) : une fonction remplacée par une autre
   (ex. TETON.prof ← TETON.v3.prof) est rejouée par son chemin ; une fonction inconnue rend l'étape non mémorisable. */
function _ccRegistre() {
  if (CORPS_CACHE.reg) return CORPS_CACHE.reg;
  const fn = new Map(), chemin = new Map(), vu = new Set();
  const marche = (o, p, d) => { if (!o || (typeof o !== 'object' && typeof o !== 'function') || d > 5) return;
    if (typeof o === 'function') { const q = fn.get(o); if (!q || p.length > q.length || (p.length === q.length && p < q)) fn.set(o, p); chemin.set(p, o); return; }   // chemin canonique : le plus long
    if (vu.has(o)) return; vu.add(o);
    if (o.isObject3D || o.isBufferGeometry || o.isMaterial || o.isTexture || ArrayBuffer.isView(o)) return;
    for (const k of Object.keys(o)) marche(o[k], p + '.' + k, d + 1); };
  const ob = _ccObjets(); for (const k of Object.keys(ob)) marche(ob[k], k, 0);
  return (CORPS_CACHE.reg = { fn, chemin });
}
function _ccGel(v, d) {
  d = d || 0; if (d > 8) throw new Error('état trop profond');
  if (v === null || v === undefined || typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') return v;
  if (typeof v === 'function') { const p = _ccRegistre().fn.get(v); if (p) return { __fnref: p }; throw new Error('fonction inconnue dans l\'état'); }
  if (v.isMesh) { const i = _ccMaillages().indexOf(v); if (i >= 0) return { __maillage: i, nom: v.name }; }
  if (ArrayBuffer.isView(v)) return v.slice();
  for (const [p, t] of _CC_T) if (v[p]) return { __t: t, a: v.toArray() };
  if (v.isObject3D || v.isBufferGeometry || v.isMaterial || v.isTexture || v.isBufferAttribute || v.isInterleavedBufferAttribute) throw new Error('objet 3D dans l\'état');
  if (Array.isArray(v)) return v.map((x) => _ccGel(x, d + 1));
  const pr = Object.getPrototypeOf(v); if (pr !== Object.prototype && pr !== null) throw new Error('objet de classe dans l\'état');
  const o = {}; for (const k of Object.keys(v)) o[k] = _ccGel(v[k], d + 1); return o;
}
function _ccDegel(s, ancien) {
  if (s === null || s === undefined || typeof s !== 'object') return s;
  if (s.__fnref) { const f = _ccRegistre().chemin.get(s.__fnref); if (!f) throw new Error('fonction introuvable : ' + s.__fnref); return f; }
  if (s.__maillage !== undefined) { const m = _ccMaillages()[s.__maillage]; if (!m || m.name !== s.nom) throw new Error('maillage introuvable : ' + s.nom); return m; }
  if (s.__t) { if (ancien && ancien['is' + s.__t]) { ancien.fromArray(s.a); return ancien; } return new THREE[s.__t]().fromArray(s.a); }
  if (ArrayBuffer.isView(s)) { if (ancien && ancien.constructor === s.constructor && ancien.length === s.length) { ancien.set(s); return ancien; } return s; }
  if (Array.isArray(s)) { const a = Array.isArray(ancien) ? ancien : []; const r = s.map((x, i) => _ccDegel(x, a[i])); if (Array.isArray(ancien)) { ancien.length = 0; for (const x of r) ancien.push(x); return ancien; } return r; }
  const o = ancien && typeof ancien === 'object' && !Array.isArray(ancien) ? ancien : {};
  for (const k of Object.keys(o)) if (!(k in s) && typeof o[k] !== 'function') delete o[k];
  for (const k of Object.keys(s)) o[k] = _ccDegel(s[k], o[k]);
  return o;
}
/* Empreinte 2 × 32 bits (FNV-1a, deux graines) — rapide sur des millions de valeurs. */
function _ccHash() {
  let a = 0x811c9dc5, b = 0x01000193 ^ 0x5bd1e995;
  const mot = (x) => { a = Math.imul(a ^ x, 16777619) >>> 0; b = Math.imul(b ^ x, 2246822519) >>> 0; };
  const api = {
    nb: (x) => { const f = new Float64Array([x]), u = new Uint32Array(f.buffer); mot(u[0]); mot(u[1]); return api; },
    txt: (s) => { s = String(s); for (let i = 0; i < s.length; i++) mot(s.charCodeAt(i)); mot(0xffff); return api; },
    tab: (t) => { if (!t) { mot(7); return api; } mot(t.length); const u = t.BYTES_PER_ELEMENT === 4 ? new Uint32Array(t.buffer, t.byteOffset, t.length) : t; for (let i = 0; i < u.length; i++) mot(u[i] | 0); return api; },
    fin: () => a.toString(36) + '.' + b.toString(36),
  };
  return api;
}
function _ccHashGel(h, g) {
  if (g === null || g === undefined) return h.txt('∅');
  if (typeof g === 'number') return h.nb(g); if (typeof g !== 'object') return h.txt(typeof g + ':' + g);
  if (ArrayBuffer.isView(g)) return h.tab(g);
  if (Array.isArray(g)) { h.txt('[' + g.length); for (const x of g) _ccHashGel(h, x); return h; }
  for (const k of Object.keys(g).sort()) { h.txt(k); _ccHashGel(h, g[k]); } return h;
}
function _ccMaillages() { const l = []; if (vrm) vrm.scene.traverse((o) => { if (o.isMesh && o.geometry) l.push(o); }); return l; }
function _ccWinPrim() { const o = {}; for (const k of Object.keys(window)) if (k.startsWith('__') && k !== '__T' && k !== '__t') { const v = window[k]; if (v === null || ['number', 'string', 'boolean'].includes(typeof v)) o[k] = v; } return o; }
function _ccEntree(nom) {
  const h = _ccHash().txt(CORPS_CACHE.sig).txt(nom);
  for (const m of _ccMaillages()) { const g = m.geometry; h.txt(m.name); for (const k of Object.keys(g.attributes).sort()) { h.txt(k).nb(g.attributes[k].count); } h.tab(g.attributes.position && g.attributes.position.array); h.tab(g.attributes.normal && g.attributes.normal.array); h.nb(g.index ? g.index.count : -1); h.nb(Object.keys(g.morphAttributes).length); }
  const ob = _ccObjets(); for (const k of Object.keys(ob).sort()) { h.txt(k); _ccHashGel(h, _ccGel(ob[k])); }
  const w = _ccWinPrim(); for (const k of Object.keys(w).sort()) h.txt(k).txt(String(w[k]));
  return h.fin();
}
function _ccVer(a) { return a.isInterleavedBufferAttribute ? 'i' + a.data.version : a.version; }   // entrelacé : la version est celle du tampon partagé
function _ccReleve() {   // état « avant » : références et versions (three incrémente .version à chaque needsUpdate)
  return _ccMaillages().map((m) => {
    const g = m.geometry, at = {}, mo = {};
    for (const k of Object.keys(g.attributes)) at[k] = [g.attributes[k], _ccVer(g.attributes[k])];
    for (const k of Object.keys(g.morphAttributes)) mo[k] = g.morphAttributes[k].map((x) => [x, _ccVer(x)]);
    const mats = (Array.isArray(m.material) ? m.material : [m.material]).map((x) => x && [x, x.version, x.onBeforeCompile, x.customProgramCacheKey]);
    return { m, g, at, mo, ix: g.index ? [g.index, g.index.version] : null, mats, ud: Object.keys(m.userData).map((k) => [k, m.userData[k]]), rap: [m.onBeforeRender, m.onAfterRender, m.onBeforeShadow, m.onAfterShadow] };
  });
}
function _ccAttr(a, avant) {
  if (a.isInterleavedBufferAttribute) {                                      // relu composante par composante (les accesseurs gèrent le décalage et la normalisation)
    if (!avant || avant[0] !== a) throw new Error('attribut entrelacé remplacé');
    const n = a.count, s = a.itemSize, v = new Float64Array(n * s), get = [a.getX, a.getY, a.getZ, a.getW];
    for (let i = 0; i < n; i++) for (let c = 0; c < s; c++) v[i * s + c] = get[c].call(a, i);
    return { mode: 'entrelace', arr: v, it: s, no: a.normalized };
  }
  return { mode: avant && avant[0] === a ? 'surplace' : 'nouveau', arr: a.array.slice(), it: a.itemSize, no: a.normalized };
}
/* Ce que l'étape a changé, pour la rejouer. Lève une erreur si ce n'est pas rejouable fidèlement. */
function _ccCapture(rel, winAvant, retour) {
  const maillages = [];
  rel.forEach((r, i) => {
    const m = r.m, g = m.geometry;
    if (g !== r.g) throw new Error('géométrie remplacée (' + m.name + ')');
    if ([m.onBeforeRender, m.onAfterRender, m.onBeforeShadow, m.onAfterShadow].some((f, j) => f !== r.rap[j])) throw new Error('calcul de rendu installé (' + m.name + ') : à faire hors de la chaîne');   // le cache ne rejoue que des données (ex. plan du milieu du sillon)
    const mats = (Array.isArray(m.material) ? m.material : [m.material]).map((x) => x && [x, x.version, x.onBeforeCompile, x.customProgramCacheKey]);
    if (mats.length !== r.mats.length || mats.some((x, j) => x && (x[0] !== r.mats[j][0] || x[1] !== r.mats[j][1] || x[2] !== r.mats[j][2] || x[3] !== r.mats[j][3]))) throw new Error('matériau touché (' + m.name + ')');
    const ch = {};
    for (const k of Object.keys(g.attributes)) { const a = g.attributes[k], av = r.at[k]; if (!av || av[0] !== a || av[1] !== _ccVer(a)) ch[k] = _ccAttr(a, av); }
    const sup = Object.keys(r.at).filter((k) => !g.attributes[k]);
    let ix = null; if (g.index && (!r.ix || r.ix[0] !== g.index || r.ix[1] !== _ccVer(g.index))) ix = _ccAttr(g.index, r.ix);
    if (!g.index && r.ix) throw new Error('index retiré');
    const mk = Object.keys(g.morphAttributes), mchg = mk.length !== Object.keys(r.mo).length || mk.some((k) => !r.mo[k] || r.mo[k].length !== g.morphAttributes[k].length || g.morphAttributes[k].some((x, j) => r.mo[k][j][0] !== x || r.mo[k][j][1] !== _ccVer(x)));
    let morph = null; if (mchg) { morph = { rel: g.morphTargetsRelative }; for (const k of mk) morph[k] = g.morphAttributes[k].map((x, j) => _ccAttr(x, r.mo[k] && r.mo[k][j])); }
    const ud = {}; for (const k of Object.keys(m.userData)) { const av = r.ud.find((x) => x[0] === k); if (!av || av[1] !== m.userData[k]) ud[k] = _ccGel(m.userData[k]); }
    if (Object.keys(ch).length || sup.length || ix || morph || Object.keys(ud).length)
      maillages.push({ i, nom: m.name, n: rel.length, ch, sup, ix, morph, ud, groups: g.groups.map((x) => ({ ...x })), dr: { start: g.drawRange.start, count: g.drawRange.count } });
  });
  const win = {}; for (const k of Object.keys(window)) if (k.startsWith('__') && k !== '__T' && k !== '__t' && (!(k in winAvant) || winAvant[k] !== window[k])) win[k] = _ccGel(window[k]);
  const ob = _ccObjets(), obj = {}; for (const k of Object.keys(ob)) obj[k] = _ccGel(ob[k]);
  return { maillages, win, obj, retour: retour === undefined ? null : _ccGel(retour) };
}
function _ccRejoue(d) {
  const l = _ccMaillages();
  for (const c of d.maillages) {              // tout vérifier d'abord : rien n'est appliqué si un seul point cloche
    const m = l[c.i]; if (!m || m.name !== c.nom || l.length !== c.n) throw new Error('maillage absent ou déplacé : ' + c.nom);
    const g = m.geometry;
    for (const k of Object.keys(c.ch)) { const x = c.ch[k], a = g.attributes[k];
      if (x.mode === 'surplace' && (!a || a.isInterleavedBufferAttribute || a.array.length !== x.arr.length)) throw new Error('attribut ' + k + ' incompatible');
      if (x.mode === 'entrelace' && (!a || !a.isInterleavedBufferAttribute || a.count * a.itemSize !== x.arr.length)) throw new Error('attribut entrelacé ' + k + ' incompatible'); }
    if (c.ix && c.ix.mode === 'surplace' && (!g.index || g.index.array.length !== c.ix.arr.length)) throw new Error('index incompatible');
  }
  const _verif = (g) => { if (!g || typeof g !== 'object') return; if (g.__fnref && !_ccRegistre().chemin.get(g.__fnref)) throw new Error('fonction introuvable : ' + g.__fnref); if (g.__maillage !== undefined) { const m = l[g.__maillage]; if (!m || m.name !== g.nom) throw new Error('maillage introuvable : ' + g.nom); } if (!ArrayBuffer.isView(g)) for (const k of Object.keys(g)) _verif(g[k]); };
  _verif(d.obj); _verif(d.win);
  const pose = (a, x) => {
    if (x.mode === 'entrelace' && a) { const n = a.count, s = a.itemSize, set = [a.setX, a.setY, a.setZ, a.setW]; for (let i = 0; i < n; i++) for (let c = 0; c < s; c++) set[c].call(a, i, x.arr[i * s + c]); a.data.needsUpdate = true; return a; }
    if (x.mode === 'surplace' && a) { a.array.set(x.arr); a.needsUpdate = true; return a; }
    return new THREE.BufferAttribute(x.arr, x.it, x.no); };
  for (const c of d.maillages) {
    const m = l[c.i], g = m.geometry;
    for (const k of c.sup) g.deleteAttribute(k);
    for (const k of Object.keys(c.ch)) { const a = pose(g.attributes[k], c.ch[k]); if (g.attributes[k] !== a) g.setAttribute(k, a); }
    if (c.ix) { const a = pose(g.index, c.ix); if (g.index !== a) g.setIndex(a); }
    if (c.morph) { const mo = {}; for (const k of Object.keys(c.morph)) if (k !== 'rel') mo[k] = c.morph[k].map((x, j) => pose(g.morphAttributes[k] && g.morphAttributes[k][j], x)); g.morphAttributes = mo; g.morphTargetsRelative = c.morph.rel; }
    for (const k of Object.keys(c.ud)) m.userData[k] = _ccDegel(c.ud[k], m.userData[k]);
    g.clearGroups(); for (const x of c.groups) g.addGroup(x.start, x.count, x.materialIndex); g.setDrawRange(c.dr.start, c.dr.count);
    g.computeBoundingSphere(); g.computeBoundingBox();
  }
  for (const k of Object.keys(d.win)) window[k] = _ccDegel(d.win[k], window[k]);
  const ob = _ccObjets(); for (const k of Object.keys(d.obj)) _ccDegel(d.obj[k], ob[k]);
  return d.retour;
}
function _ccDb() {
  if (CORPS_CACHE.ouvert) return CORPS_CACHE.ouvert;
  CORPS_CACHE.ouvert = new Promise((ok) => {
    try { const r = indexedDB.open('aiko-corps', 1); r.onupgradeneeded = () => r.result.createObjectStore('etapes'); r.onsuccess = () => { CORPS_CACHE.db = r.result; ok(r.result); }; r.onerror = () => ok(null); r.onblocked = () => ok(null); } catch (_) { ok(null); }
  });
  return CORPS_CACHE.ouvert;
}
function _ccLire(db, cle) { return new Promise((ok) => { try { const q = db.transaction('etapes').objectStore('etapes').get(cle); q.onsuccess = () => ok(q.result || null); q.onerror = () => ok(null); } catch (_) { ok(null); } }); }
/* Écrit, et fait le ménage dans la même transaction : jamais plus de 2 corps mémorisés (le plus récent d'abord), rien d'une ancienne version du code. */
function _ccEcrire(db, cle, v) { return new Promise((ok) => { try { const t = db.transaction('etapes', 'readwrite'), st = t.objectStore('etapes'), garde = [];
    const cur = st.openCursor();
    cur.onsuccess = () => { const c = cur.result; if (c) { const x = c.value || {}; if (c.key !== cle) { if (x.sig !== CORPS_CACHE.sig) c.delete(); else garde.push([c.key, x.quand || 0]); } c.continue(); }
      else { garde.sort((a, b) => b[1] - a[1]); for (const [k] of garde.slice(1)) st.delete(k); st.put(v, cle); } }; t.oncomplete = () => ok(true); t.onerror = () => ok(false); t.onabort = () => ok(false); } catch (_) { ok(false); } }); }
/* Chaîne d'étapes [[nom, f], …] : UNE empreinte d'entrée, UNE lecture. Rejouée d'un bloc si elle est connue (avec des pauses entre les
   étapes), sinon calculée étape par étape et mémorisée seulement si TOUTES sont rejouables fidèlement. */
async function corpsChaine(etapes, pause) {
  const fait = (nom, t) => { try { CORPS.etapes.push([nom, Math.round(performance.now() - t)]); } catch (_) {} };
  if (!_ccActif() || !vrm) { for (const [nom, f] of etapes) { const t = performance.now(); try { await f(); } finally { fait(nom, t); } if (pause) await pause(); } return 'sans cache'; }
  _ccRegistre();
  let db = null, cle = null; const t0 = performance.now();
  try { db = await _ccDb(); cle = 'chaine|' + etapes.map((e) => e[0]).join(',') + '|' + _ccEntree('chaine'); } catch (e) { CORPS_CACHE.erreurs.push('empreinte : ' + e.message); }
  CORPS_CACHE.tEmpreinte = Math.round(performance.now() - t0);
  if (db && cle) {
    const t1 = performance.now(), v = await _ccLire(db, cle); CORPS_CACHE.tLecture = Math.round(performance.now() - t1);
    if (v && v.sig === CORPS_CACHE.sig && v.d && v.d.length === etapes.length) {
      try { _ccRegistre(); v.d.forEach((d) => { if (d.obj) JSON.stringify(Object.keys(d.obj)); }); } catch (_) {}
      let i = 0;
      try { for (; i < etapes.length; i++) { const t = performance.now(); _ccRejoue(v.d[i]); fait(etapes[i][0] + ' (rejeu)', t); CORPS_CACHE.hits++; if (pause) await pause(); } return 'rejoué'; }
      catch (e) { CORPS_CACHE.erreurs.push(etapes[i][0] + ' (rejeu) : ' + e.message); if (i > 0) throw e; }   // avant toute application : calcul normal ; après : on ne mélange pas
    }
  }
  const caps = []; let refus = null;
  for (const [nom, f] of etapes) {
    const rel = refus ? null : _ccReleve(), win = {}; if (!refus) for (const k of Object.keys(window)) if (k.startsWith('__')) win[k] = window[k];
    const t = performance.now(); let r; try { r = await f(); } finally { fait(nom, t); } CORPS_CACHE.calculs++;
    if (!refus && db && cle) { try { caps.push(_ccCapture(rel, win, r)); } catch (e) { refus = nom + ' : ' + e.message; CORPS_CACHE.refus[nom] = e.message; } }
    if (pause) await pause();
  }
  if (!refus && db && cle) _ccEcrire(db, cle, { sig: CORPS_CACHE.sig, d: caps, quand: Date.now() }).then((ok) => { if (ok) CORPS_CACHE.ecrits++; });
  return refus ? 'calculé (non mémorisé : ' + refus + ')' : 'calculé et mémorisé';
}
/* Rejoue l'étape depuis le cache si possible, sinon la calcule (et la mémorise si elle est rejouable fidèlement). */
async function corpsMemo(nom, f) {
  if (!_ccActif() || !vrm) return f();
  _ccRegistre();                                                                    // relevé des fonctions avant le premier calcul
  let cle = null, db = null;
  try { db = await _ccDb(); cle = nom + '|' + _ccEntree(nom); } catch (e) { CORPS_CACHE.erreurs.push(nom + ' : ' + e.message); return f(); }
  if (db) {
    const v = await _ccLire(db, cle);
    if (v && v.sig === CORPS_CACHE.sig) { try { const r = _ccRejoue(v.d); CORPS_CACHE.hits++; return r; } catch (e) { CORPS_CACHE.erreurs.push(nom + ' (rejeu) : ' + e.message); } }
  }
  const rel = _ccReleve(), win = {}; for (const k of Object.keys(window)) if (k.startsWith('__')) win[k] = window[k];
  const r = await f(); CORPS_CACHE.calculs++;
  if (db) { try { const d = _ccCapture(rel, win, r); _ccEcrire(db, cle, { sig: CORPS_CACHE.sig, nom, d, quand: Date.now() }).then((ok) => { if (ok) CORPS_CACHE.ecrits++; }); } catch (e) { CORPS_CACHE.refus[nom] = e.message; } }
  return r;
}
/* Vider le cache (nouveau modèle, doute) : les étapes seront recalculées au prochain lancement. */
async function corpsCacheVider() { const db = await _ccDb(); if (!db) return false; return new Promise((ok) => { const t = db.transaction('etapes', 'readwrite'); t.objectStore('etapes').clear(); t.oncomplete = () => ok(true); t.onerror = () => ok(false); }); }

