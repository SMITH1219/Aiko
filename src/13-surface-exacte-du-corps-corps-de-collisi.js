/* ══ SURFACE EXACTE DU CORPS (corps de collision) ══
   Recette des jeux : les contacts ne se testent pas sur le maillage affiché (57 000 sommets) mais sur un corps de collision léger, qui suit
   le même squelette avec les mêmes poids. Ici : la peau sculptée d'Aiko allégée à 14 000 triangles (écart moyen 0,1 mm avec la vraie peau),
   remise en pose à chaque image, et interrogée par la bibliothèque libre three-mesh-bvh : pour n'importe quel point de l'espace, on obtient
   le point de peau le plus proche, sa normale, et si le point est dehors ou dedans. Même outil pour son corps, un objet ou un meuble. */
const SURF = { ok: false, loading: null, nv: 0, rest: null, pos: null, nor: null, idx: null, ji: null, jw: null, bones: null, inv: null, part: null, geo: null, bvh: null, dirty: true, M: null, ms: 0, xb: { l: false, r: false } };
const _sf = { m: new THREE.Matrix4(), a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), p: new THREE.Vector3(), q: new THREE.Vector3(), n: new THREE.Vector3(), bc: new THREE.Vector3(), t: new THREE.Vector3(), box: new THREE.Vector3(), fn: new THREE.Vector3(), e2: new THREE.Vector3(), pr: new THREE.Vector3() };
function surfSetup() {
  if (SURF.loading || !SKIN.mesh) return SURF.loading;
  SURF.loading = fetch('./proxy.json').then((r) => (r.ok ? r.json() : null)).then((d) => {
    if (!d) return;
    const f32 = (b) => new Float32Array(_u8(b)), mesh = SKIN.mesh, sk = mesh.skeleton;
    SURF.nv = d.nv; SURF.rest = f32(d.p); SURF.pos = new Float32Array(d.nv * 3); SURF.nor = new Float32Array(d.nv * 3);
    SURF.bones = d.bones.map((nm) => sk.bones.findIndex((b) => b.name === nm));             // os du squelette affiché, par leur nom
    // La peau affichée est stockée compressée (coordonnées réduites, l'échelle étant reportée dans le squelette). On met notre corps de collision
    // dans ce même repère : la position de repos de chaque articulation est connue dans les deux (en mètres ici, compressée dans le squelette),
    // ce qui donne l'échelle et le décalage exacts, axe par axe.
    { const mi = new THREE.Matrix4(), q = new THREE.Vector3(), A = [[0, 0, 0, 0, 0], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]]; let n = 0;
      d.bones.forEach((nm, k) => { const bi = SURF.bones[k]; if (bi < 0) return; q.setFromMatrixPosition(mi.copy(sk.boneInverses[bi]).invert()); const m = d.jp[k], Q = [q.x, q.y, q.z]; n++;
        for (let c = 0; c < 3; c++) { A[c][0] += m[c]; A[c][1] += Q[c]; A[c][2] += m[c] * m[c]; A[c][3] += m[c] * Q[c]; } });
      for (let c = 0; c < 3; c++) { const [sm, sq, smm, smq] = A[c], den = n * smm - sm * sm, a = den > 1e-9 ? (n * smq - sm * sq) / den : 1, b0 = (sq - a * sm) / n;
        for (let v = 0; v < d.nv; v++) SURF.rest[v * 3 + c] = a * SURF.rest[v * 3 + c] + b0; SURF['k' + c] = [a, b0]; } }
    SURF.idx = d.nv < 65536 ? new Uint16Array(_u8(d.i)) : new Uint32Array(_u8(d.i));
    // Chaque sommet du corps de collision est accroché au sommet de la vraie peau le plus proche : il en prend la position exacte, les poids exacts
    // (mêmes os, mêmes influences que la peau affichée) et les déformations (fessier, correctifs). Aux sommets, les deux surfaces coïncident donc.
    { const g = mesh.geometry, hp = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, cell = 0.012 * Math.abs(SURF.k1[0]), grid = new Map(), key = (x, y, z) => x * 73856093 ^ y * 19349663 ^ z * 83492791;
      const hv = new THREE.Vector3();
      for (let i = 0; i < hp.count; i++) { hv.fromBufferAttribute(hp, i); const k = key(Math.floor(hv.x / cell), Math.floor(hv.y / cell), Math.floor(hv.z / cell)); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(i); }
      SURF.src = new Int32Array(d.nv).fill(-1); SURF.ji = new Uint8Array(d.nv * 4); SURF.jw = new Float32Array(d.nv * 4); let far = 0;
      for (let v = 0; v < d.nv; v++) {
        const x = SURF.rest[v * 3], y = SURF.rest[v * 3 + 1], z = SURF.rest[v * 3 + 2], cx = Math.floor(x / cell), cy = Math.floor(y / cell), cz = Math.floor(z / cell); let bd = Infinity, bi = -1;
        for (let R = 1; R <= 3 && bi < 0; R++)                             // maillage clairseme (mollets : sommets de peau a ~2 cm) : la recherche s'elargit
          for (let dx = -R; dx <= R; dx++) for (let dy = -R; dy <= R; dy++) for (let dz = -R; dz <= R; dz++) { if (R > 1 && Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) < R) continue;
            const a = grid.get(key(cx + dx, cy + dy, cz + dz)); if (!a) continue;
            for (const i of a) { hv.fromBufferAttribute(hp, i); const q = (hv.x - x) ** 2 + (hv.y - y) ** 2 + (hv.z - z) ** 2; if (q < bd) { bd = q; bi = i; } } }
        if (bi < 0) { far++; continue; }
        SURF.src[v] = bi; hv.fromBufferAttribute(hp, bi); SURF.rest[v * 3] = hv.x; SURF.rest[v * 3 + 1] = hv.y; SURF.rest[v * 3 + 2] = hv.z;
        let sum = 0; for (let k = 0; k < 4; k++) { SURF.ji[v * 4 + k] = si.getComponent(bi, k); SURF.jw[v * 4 + k] = sw.getComponent(bi, k); sum += SURF.jw[v * 4 + k]; }
        if (sum > 0) for (let k = 0; k < 4; k++) SURF.jw[v * 4 + k] /= sum;
      }
      SURF.far = far; SURF.morph = g.morphAttributes.position || null; SURF.morphRel = g.morphTargetsRelative;
      if (far) console.warn('surface du corps :', far, 'sommets sans correspondance');
      d.bones = sk.bones.map((b) => b.name); SURF.bones = sk.bones.map((_, i) => i); }
    SURF.M = new Float32Array(sk.bones.length * 16);
    // partie du corps de chaque triangle : 1 = bras gauche (bras, avant-bras, main), 2 = bras droit, 0 = le reste (une main ne se « touche » pas elle-même)
    // ══ BLOC TÊTE : Body_corps s'arrête au cou — le visage affiché vient du mesh « Body » (son propre squelette, ses propres poids, ses morphs d'expression).
    //    Sans lui, AUCUNE zone du visage n'existait pour la main (vu : « joue » se posait sur l'épaule, le menton, le haut du dos…).
    if (d.tete) {
      let hm = null; vrm.scene.traverse((o) => { if (o.isSkinnedMesh && o.name === d.tete.mesh) hm = o; });
      if (hm) {
        const t = d.tete, n0 = SURF.nv, hv = t.nv;
        const hrest = f32(t.p), hidx = new Uint32Array(_u8(t.i)), hji = new Uint8Array(_u8(t.ji)), hjw = f32(t.jw), hsrc = new Uint32Array(_u8(t.src));
        const rest2 = new Float32Array((n0 + hv) * 3); rest2.set(SURF.rest); rest2.set(hrest, n0 * 3); SURF.rest = rest2;
        SURF.pos = new Float32Array((n0 + hv) * 3); SURF.nor = new Float32Array((n0 + hv) * 3);
        const merged = new Uint32Array(SURF.idx.length + hidx.length); merged.set(SURF.idx);
        for (let i = 0; i < hidx.length; i++) merged[SURF.idx.length + i] = hidx[i] + n0;
        SURF.idx = merged;
        const ji2 = new Uint8Array((n0 + hv) * 4); ji2.set(SURF.ji); ji2.set(hji, n0 * 4); SURF.ji = ji2;
        const jw2 = new Float32Array((n0 + hv) * 4); jw2.set(SURF.jw); jw2.set(hjw, n0 * 4); SURF.jw = jw2;
        SURF.h = { n0, nv: hv, mesh: hm, src: hsrc, bones: t.bones.map((nm) => hm.skeleton.bones.findIndex((b) => b.name === nm)), M: new Float32Array(hm.skeleton.bones.length * 16), pre: new THREE.Matrix4() };
        SURF.nv = n0 + hv;
      } else console.warn('surface du corps : mesh de tête introuvable', d.tete.mesh);
    }
    // ORIENTATION des triangles : chacun prend le sens que lui donnent les normales du maillage d'ORIGINE (celles de l'artiste) — le sens d'enroulement
    // du proxy n'était pas cohérent dans le bloc tête (vu : un triangle du front « regardait » vers l'intérieur → fausse pénétration de 3 cm, paume repoussée)
    { const bn = SKIN.mesh.geometry.attributes.normal, H2 = SURF.h, hn = H2 && H2.mesh.geometry.attributes.normal, I = SURF.idx, R0 = SURF.rest, nvb = H2 ? H2.n0 : SURF.nv;
      const e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), fn = new THREE.Vector3(), vn = new THREE.Vector3(); let flips = 0, fh = 0;
      const nrm = (v) => { if (v < nvb) { const i = SURF.src[v]; return i >= 0 && bn ? vn.set(bn.getX(i), bn.getY(i), bn.getZ(i)) : null; } const i = H2.src[v - nvb]; return hn ? vn.set(hn.getX(i), hn.getY(i), hn.getZ(i)) : null; };
      const acc = new THREE.Vector3();
      for (let t = 0; t < I.length / 3; t++) {
        const a = I[t * 3], b2 = I[t * 3 + 1], c = I[t * 3 + 2];
        e1.set(R0[b2 * 3] - R0[a * 3], R0[b2 * 3 + 1] - R0[a * 3 + 1], R0[b2 * 3 + 2] - R0[a * 3 + 2]);
        e2.set(R0[c * 3] - R0[a * 3], R0[c * 3 + 1] - R0[a * 3 + 1], R0[c * 3 + 2] - R0[a * 3 + 2]); fn.crossVectors(e1, e2);
        acc.set(0, 0, 0); for (const v of [a, b2, c]) { const n = nrm(v); if (n) acc.add(n); }
        if (!window.__noFlip && acc.lengthSq() > 1e-8 && fn.dot(acc) < 0) { I[t * 3 + 1] = c; I[t * 3 + 2] = b2; flips++; if (a >= nvb) fh++; } }
      SURF.flips = [flips, fh]; if (flips) console.info('surface du corps : triangles réorientés', flips, '(dont tête', fh + ')'); }
    const partOf = (nm) => (/^Left(Arm|ForeArm|Hand)/.test(nm) ? 1 : /^Right(Arm|ForeArm|Hand)/.test(nm) ? 2 : 0), vp = new Uint8Array(SURF.nv);
    for (let v = 0; v < (SURF.h ? SURF.h.n0 : SURF.nv); v++) { let bw = -1, bi = 0; for (let k = 0; k < 4; k++) if (SURF.jw[v * 4 + k] > bw) { bw = SURF.jw[v * 4 + k]; bi = SURF.ji[v * 4 + k]; } vp[v] = partOf(d.bones[bi]); }
    SURF.part = new Uint8Array(SURF.idx.length / 3);
    for (let t = 0; t < SURF.part.length; t++) { const a = vp[SURF.idx[t * 3]], b = vp[SURF.idx[t * 3 + 1]], c = vp[SURF.idx[t * 3 + 2]]; SURF.part[t] = a === b || a === c ? a : b === c ? b : a; }
    { // bord du trou laissé par un bras exclu (bit 1 : bras gauche, bit 2 : bras droit) — près de ce bord, le dedans/dehors n'a plus de sens
      const vpart = [new Uint8Array(SURF.nv), new Uint8Array(SURF.nv)]; for (let t = 0; t < SURF.part.length; t++) { const p = SURF.part[t]; if (p) for (let j = 0; j < 3; j++) vpart[p - 1][SURF.idx[t * 3 + j]] = 1; }
      SURF.bord = new Uint8Array(SURF.part.length);
      for (let t = 0; t < SURF.part.length; t++) for (const p of [1, 2]) if (SURF.part[t] !== p) for (let j = 0; j < 3; j++) if (vpart[p - 1][SURF.idx[t * 3 + j]]) { SURF.bord[t] |= p; break; } }
    const _tbIds = new Map(); SURF.tb = new Int16Array(SURF.part.length); for (let t = 0; t < SURF.tb.length; t++) { const v = SURF.idx[t * 3]; let bw = -1, bi = 0; for (let k = 0; k < 4; k++) if (SURF.jw[v * 4 + k] > bw) { bw = SURF.jw[v * 4 + k]; bi = SURF.ji[v * 4 + k]; } const nm = v >= (SURF.h ? SURF.h.n0 : SURF.nv) ? (d.tete.bones[bi] || '') : (d.bones[bi] || ''); let id = _tbIds.get(nm); if (id === undefined) _tbIds.set(nm, id = _tbIds.size); SURF.tb[t] = id; }   /* os dominant de chaque triangle, identifié par son NOM (les deux maillages, corps et tête, ont leur propre numérotation) */
    SURF.geo = new THREE.BufferGeometry(); SURF.geo.setAttribute('position', new THREE.BufferAttribute(SURF.pos, 3)); SURF.geo.setIndex(new THREE.BufferAttribute(SURF.idx, 1));
    SURF.pos.set(SURF.rest);
    SURF.bvh = new MeshBVH(SURF.geo, { indirect: true });                                    // « indirect » : l'ordre de nos triangles n'est pas modifié (les parties du corps restent alignées)
    SURF.names = d.bones;                                                     // pour diagnostiquer : à quel os appartient un triangle
    SURF.ok = SURF.bones.every((i) => i >= 0);
    if (!SURF.ok) console.warn('surface du corps : os introuvables', d.bones.filter((_, k) => SURF.bones[k] < 0));
  }).catch((e) => console.warn('surface du corps', e));
  return SURF.loading;
}
/* remet le corps de collision dans la pose affichée (une fois par image, seulement si on en a besoin) */
const _MF = new WeakMap();
function _morphF32(a) { let f = _MF.get(a); if (f) return f; f = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { f[i * 3] = a.getX(i); f[i * 3 + 1] = a.getY(i); f[i * 3 + 2] = a.getZ(i); } _MF.set(a, f); return f; }
function surfUpdate() {
  if (!SURF.ok || !SURF.dirty) return SURF.ok;
  const t0 = performance.now(), sk = SKIN.mesh.skeleton, M = SURF.M, nb = SURF.bones.length;
  rig.updateMatrixWorld(true);
  // La VRAIE formule du GPU : monde = matrixWorld · bindMatrixInverse · Σ(w·os) · bindMatrix · p
  // (sans bindMatrix ni matrixWorld, le corps de collision vivait dans un autre espace : décalé et plus petit que la peau affichée — vu à l'image)
  if (!SURF.pre) SURF.pre = new THREE.Matrix4(); SURF.pre.multiplyMatrices(SKIN.mesh.matrixWorld, SKIN.mesh.bindMatrixInverse);
  for (let k = 0; k < nb; k++) { _sf.m.multiplyMatrices(sk.bones[SURF.bones[k]].matrixWorld, sk.boneInverses[SURF.bones[k]]); _sf.m.premultiply(SURF.pre).multiply(SKIN.mesh.bindMatrix); _sf.m.toArray(M, k * 16); }
  { const hp = SKIN.mesh.geometry.attributes.position;                       // la peau a été retouchée depuis (aréoles, sculpture au chargement…) : on reprend ses positions
    if (hp.version !== SURF.ver) { SURF.ver = hp.version; for (let v = 0; v < SURF.nv; v++) { const i = SURF.src[v]; if (i >= 0 && i < hp.count) { SURF.rest[v * 3] = hp.getX(i); SURF.rest[v * 3 + 1] = hp.getY(i); SURF.rest[v * 3 + 2] = hp.getZ(i); } } } }
  const R = SURF.rest, P = SURF.pos, ji = SURF.ji, jw = SURF.jw, nv = SURF.nv, src = SURF.src, MT = SURF.morph, inf = SKIN.mesh.morphTargetInfluences, act = [];
  if (MT && inf && SURF.morphRel) for (let k = 0; k < MT.length; k++) if (Math.abs(inf[k]) > 1e-4) act.push([_morphF32(MT[k]), inf[k], 3]);   // décodée UNE fois (formes entrelacées et compressées : l'accès brut serait faux), puis tableau simple — l'accesseur getX par sommet coûtait l'essentiel du temps
  const H = SURF.h, n0 = H ? H.n0 : nv;
  if (H) {                                                                   // matrices de la TÊTE : même formule GPU, mais avec le mesh « Body » (son squelette, son bind, ses matrices)
    const hm = H.mesh, hsk = hm.skeleton, MH = H.M;
    H.pre.multiplyMatrices(hm.matrixWorld, hm.bindMatrixInverse);
    for (let k = 0; k < H.bones.length; k++) { const bi = H.bones[k]; if (bi < 0) continue; _sf.m.multiplyMatrices(hsk.bones[bi].matrixWorld, hsk.boneInverses[bi]); _sf.m.premultiply(H.pre).multiply(hm.bindMatrix); _sf.m.toArray(MH, bi * 16); }
  }
  const hMT = H && H.mesh.geometry.morphAttributes.position, hInf = H && H.mesh.morphTargetInfluences, hAct = [];
  if (hMT && hInf && H.mesh.geometry.morphTargetsRelative) for (let k = 0; k < hMT.length; k++) if (Math.abs(hInf[k]) > 1e-4) hAct.push([_morphF32(hMT[k]), hInf[k], 3]);
  for (let v = 0; v < nv; v++) {
    const tete = v >= n0, MM = tete ? H.M : M;
    let x = R[v * 3], y = R[v * 3 + 1], z = R[v * 3 + 2], px = 0, py = 0, pz = 0;
    if (tete) { const i = H.src[v - n0]; for (let q = 0; q < hAct.length; q++) { const A = hAct[q][0], w = hAct[q][1], o = i * hAct[q][2]; x += A[o] * w; y += A[o + 1] * w; z += A[o + 2] * w; } }
    else { const i = src[v]; if (i >= 0) for (let q = 0; q < act.length; q++) { const A = act[q][0], w = act[q][1], o = i * act[q][2]; x += A[o] * w; y += A[o + 1] * w; z += A[o + 2] * w; } }
    for (let k = 0; k < 4; k++) {
      const w = jw[v * 4 + k]; if (w === 0) continue; const o = ji[v * 4 + k] * 16;
      px += w * (MM[o] * x + MM[o + 4] * y + MM[o + 8] * z + MM[o + 12]); py += w * (MM[o + 1] * x + MM[o + 5] * y + MM[o + 9] * z + MM[o + 13]); pz += w * (MM[o + 2] * x + MM[o + 6] * y + MM[o + 10] * z + MM[o + 14]);
    }
    P[v * 3] = px; P[v * 3 + 1] = py; P[v * 3 + 2] = pz;
  }
  // normales lisses (pour que la main glisse sans à-coup d'un triangle à l'autre)
  const N = SURF.nor, I = SURF.idx; N.fill(0);
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
    const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    N[a] += nx; N[a + 1] += ny; N[a + 2] += nz; N[b] += nx; N[b + 1] += ny; N[b + 2] += nz; N[c] += nx; N[c + 1] += ny; N[c + 2] += nz;
  }
  SURF.geo.attributes.position.needsUpdate = true;
  SURF.bvh.refit();
  SURF.dirty = false; SURF.ms = performance.now() - t0; if (typeof PERF !== 'undefined') { PERF.cur.surf += SURF.ms; PERF.cur.nsurf++; }
  return true;
}
/* point de peau le plus proche de p (monde). excl : 1 ou 2 pour ignorer le bras gauche ou droit (la main qui touche).
   Remplit out.point, out.normal ; renvoie la distance signée (négative si p est sous la peau), ou null si rien à moins de maxDist. */
function surfClosest(p, excl, out, maxDist = Infinity, pref = null) {
  if (!SURF.ok) return null;
  let best = maxDist * maxDist, bt = -1; const part = SURF.part;
  SURF.bvh.shapecast({
    boundsTraverseOrder: (box) => _sf.box.copy(p).clamp(box.min, box.max).distanceToSquared(p),
    intersectsBounds: (box, isLeaf, score) => score < best,
    intersectsTriangle: (tri, ti) => {
      const oi = ti;                                                                         // three-mesh-bvh 0.9.18 : en « indirect », shapecast livre DÉJÀ l'indice d'origine (vérifié par force brute — le re-résoudre le corrompait : verrous posés sur des triangles de la tête pour un sein)
      if (excl && (excl === 3 ? (part[oi] === 1 || part[oi] === 2) : part[oi] === excl)) return false;   // 3 : ignorer les DEUX bras (geste où l'autre main tient la zone : la plante tenue par la main droite)
      tri.closestPointToPoint(p, _sf.t); const d = _sf.t.distanceToSquared(p);
      if (d < best) {
        if (pref) {                                                                          // garde de FACE : seule la peau dont la normale regarde VERS L'EXTÉRIEUR de la zone compte (indice d'auteur : la direction du décalage de la zone) — un témoin-point rasait les joues et rejetait la bonne face, vu
          _sf.fn.subVectors(tri.b, tri.a).cross(_sf.e2.subVectors(tri.c, tri.a));
          if (_sf.fn.dot(pref) <= 0) return false;
        }
        best = d; bt = oi; _sf.q.copy(_sf.t);
      }
      return false;
    },
  });
  if (bt < 0) return pref ? surfClosest(p, excl, out, maxDist, null) : null;                 // rien du bon côté (paume déjà enfoncée…) : on reprend sans la garde
  const I = SURF.idx, P = SURF.pos, N = SURF.nor, a = I[bt * 3], b = I[bt * 3 + 1], c = I[bt * 3 + 2];
  _sf.a.fromArray(P, a * 3); _sf.b.fromArray(P, b * 3); _sf.c.fromArray(P, c * 3);
  THREE.Triangle.getBarycoord(_sf.q, _sf.a, _sf.b, _sf.c, _sf.bc);
  _sf.n.set(0, 0, 0).addScaledVector(_sf.a.fromArray(N, a * 3).normalize(), _sf.bc.x).addScaledVector(_sf.b.fromArray(N, b * 3).normalize(), _sf.bc.y).addScaledVector(_sf.c.fromArray(N, c * 3).normalize(), _sf.bc.z).normalize();
  const d = Math.sqrt(best), inside = _sf.p.copy(p).sub(_sf.q).dot(_sf.n) < 0;
  if (out) { (out.point || (out.point = new THREE.Vector3())).copy(_sf.q); (out.normal || (out.normal = new THREE.Vector3())).copy(_sf.n); out.tri = bt; (out.bary || (out.bary = new THREE.Vector3())).copy(_sf.bc); }
  return inside ? -d : d;
}
/* Distance signée ROBUSTE (Bærentzen & Aanæs 2005, « pseudo-normale ») : le signe se lit sur la normale de l'élément le plus proche —
   la FACE si le point le plus proche est à l'intérieur du triangle, la somme des deux faces si c'est une ARÊTE, la normale du SOMMET sinon.
   La normale lissée (interpolée) ment près des arêtes vives et des bords (flanc du torse, pli sous le sein) : vu, pouce à 5 cm À CÔTÉ de
   la taille compté « 52 mm dedans », et deux points à 9 mm l'un de l'autre donnés l'un à +20 mm, l'autre à −17 mm. */
const _sgn = { o: {}, a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), n: new THREE.Vector3(), m: new THREE.Vector3(), E: null };
function _sgnFace(t, out) {
  const I = SURF.idx, P = SURF.pos, a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3;
  _sgn.a.set(P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]); _sgn.b.set(P[c] - P[a], P[c + 1] - P[a + 1], P[c + 2] - P[a + 2]);
  return out.crossVectors(_sgn.a, _sgn.b).normalize();
}
function surfSigned(p, excl, out, maxd) {
  const o = out || _sgn.o, d = surfClosest(p, excl, o, maxd); if (d === null || o.tri == null || o.tri < 0) return d;
  const I = SURF.idx, t = o.tri, w = o.bary, e = 1e-3, z = (w.x < e) + (w.y < e) + (w.z < e), N = _sgn.n;
  if (z === 0) _sgnFace(t, N);                                                // dans la face : sa normale
  else if (z === 1) {                                                         // sur une arête : les deux faces qui la partagent
    if (!_sgn.E) { _sgn.E = new Map(); const nv = SURF.nv + 1; for (let k = 0; k < I.length / 3; k++) for (let j = 0; j < 3; j++) { const u = I[k * 3 + j], v = I[k * 3 + (j + 1) % 3], key = Math.min(u, v) * nv + Math.max(u, v); const L = _sgn.E.get(key); if (L) L.push(k); else _sgn.E.set(key, [k]); } }
    const ia = I[t * 3], ib = I[t * 3 + 1], ic = I[t * 3 + 2], [u, v] = w.x < e ? [ib, ic] : w.y < e ? [ia, ic] : [ia, ib], L = _sgn.E.get(Math.min(u, v) * (SURF.nv + 1) + Math.max(u, v));
    N.set(0, 0, 0); if (L) for (const k of L) N.add(_sgnFace(k, _sgn.m)); else _sgnFace(t, N); N.normalize();
  } else { const v = w.x >= 1 - e ? I[t * 3] : w.y >= 1 - e ? I[t * 3 + 1] : I[t * 3 + 2]; N.fromArray(SURF.nor, v * 3).normalize(); }   // sur un sommet : sa normale (somme des faces)
  const s = (p.x - o.point.x) * N.x + (p.y - o.point.y) * N.y + (p.z - o.point.z) * N.z;
  // au bord du trou d'un bras exclu (épaule, aisselle, flanc), un point « dedans » à plus de 8 mm est presque toujours dans SON PROPRE bras,
  // que la surface ne voit pas : vu, pouce à 5 cm à côté de la taille, contre le bras, compté « 51 mm dedans ». Compté dehors.
  if (s < 0 && excl && SURF.bord && !window.__noBord && (SURF.bord[t] & (excl === 3 ? 3 : excl)) && Math.abs(d) > 0.008) return Math.abs(d);
  return s < 0 ? -Math.abs(d) : Math.abs(d);
}
window.__surfSigned = surfSigned;
function surfTriBone(ti) {                                                    // l'os dominant du triangle (diagnostic)
  if (ti == null || ti < 0 || !SURF.names) return '?';
  const v = SURF.idx[ti * 3]; let bw = -1, bi = 0;
  for (let k = 0; k < 4; k++) if (SURF.jw[v * 4 + k] > bw) { bw = SURF.jw[v * 4 + k]; bi = SURF.ji[v * 4 + k]; }
  return SURF.names[bi];
}
/* Ancre de contact VERROUILLÉE (recette des jeux : on choisit le point de peau une fois, puis il SUIT la chair ;
   le rechoisir à chaque image fait sauter la main d'un pan de peau à l'autre — vu : paume qui se retourne en pleine caresse). */
const SLOCK = { l: null, r: null };
function lockPoint(L, out) {
  const I = SURF.idx, P = SURF.pos, N = SURF.nor, a = I[L.tri * 3], b = I[L.tri * 3 + 1], c = I[L.tri * 3 + 2], w = L.b;
  (out.point || (out.point = new THREE.Vector3())).set(
    P[a * 3] * w.x + P[b * 3] * w.y + P[c * 3] * w.z,
    P[a * 3 + 1] * w.x + P[b * 3 + 1] * w.y + P[c * 3 + 1] * w.z,
    P[a * 3 + 2] * w.x + P[b * 3 + 2] * w.y + P[c * 3 + 2] * w.z);
  (out.normal || (out.normal = new THREE.Vector3())).set(
    N[a * 3] * w.x + N[b * 3] * w.y + N[c * 3] * w.z,
    N[a * 3 + 1] * w.x + N[b * 3 + 1] * w.y + N[c * 3 + 1] * w.z,
    N[a * 3 + 2] * w.x + N[b * 3 + 2] * w.y + N[c * 3 + 2] * w.z).normalize();
  out.tri = L.tri;
}

/* ══ MAIN POSÉE SUR UNE SURFACE (recette des jeux : cible d'IK au point de contact, main orientée selon la normale) ══
   La paume vient se poser exactement sur la peau, tournée vers elle, et y reste pendant que la main se déplace (caresse) : elle suit le relief. */
const TOUCHW = { l: 0, r: 0 }, SURFREQ = { l: null, r: null };                         // poids du toucher en cours, par main (les autres corrections de bras se taisent alors)
const SUPPORT = { l: 0, r: 0 };
/* Creux sous SA main : quand Aiko se touche, la chair cede sous sa paume (ou le bout de son doigt), un bourrelet se forme autour,
   et la main s'enfonce d'autant (sinon elle flotterait au-dessus du creux). Meme modele de force que ton toucher ; profondeur
   ponderee par la souplesse de la zone : a force egale, l'enfoncement suit l'inverse de la raideur (graisse du sein ~1,9 kPa ;
   tissus mous des membres in vivo 10-89 kPa, ~40 % plus souples chez les femmes). Zones osseuses (visage, genou, coude, mains, pieds) : rien. */
const SOUPLE = { poitrine: 1, soussein: 1, ventre: 0.6, pubis: 0.45, fesse: 0.5, cuisseint: 0.5, cuisse: 0.4, taille: 0.4, hanche: 0.35, reins: 0.3, bras: 0.3, mollet: 0.25, aisselle: 0.2, avantbras: 0.15, dos: 0.15, joue: 0.15, epaule: 0.12, cou: 0.12, nuque: 0.1 };
const CREUXM = { l: { d: 0, R: 0, maj: false }, r: { d: 0, R: 0, maj: false } };
/* CONTACT RÉEL de chaque main, mesuré à chaque image après la pose des doigts : ce qu'elle ressent et apprend en se touchant vient de LÀ,
   pas de l'intention du geste (avant : une force fixe dès le début du geste, même main pas encore arrivée — elle apprenait sur une sensation inventée).
   paume : 0..1 (paume — ou bout du doigt pour un geste du bout du doigt — sur la peau) ; doigts : pulpes posées (0..5) ; c : contact global 0..1. */
const CONTACT = { l: { paume: 0, doigts: 0, c: 0, prof: 0 }, r: { paume: 0, doigts: 0, c: 0, prof: 0 } };
function creuxEn(p) {                                                       // de combien la peau AFFICHEE est enfoncee en p par ses mains (m, > 0 : plus bas) — meme formule que le shader
  const T = window.__TOUCH; if (!T) return 0; let s = 0;
  for (let i = 1; i < T.uTn.value.length; i++) { const R = T.uTn.value[i].w; if (R <= 1e-4) continue; const c = T.uTc.value[i], n = T.uTn.value[i];
    const dx = p.x - c.x, dy = p.y - c.y, dz = p.z - c.z, al = dx * n.x + dy * n.y + dz * n.z;
    const rx = dx - n.x * al, ry = dy - n.y * al, rz = dz - n.z * al, r = Math.sqrt(rx * rx + ry * ry + rz * rz) / R; if (r > 2.2) continue;
    s += c.w * Math.exp(-r * r * 2.2) - c.w * 0.26 * Math.max(0, r - 0.75) * Math.exp(-(((r - 1.25) / 0.45) ** 2)); }
  return s;
}
window.__creuxEn = creuxEn;
function creuxMain(hk, key, sty, tip, w, o, dt) {
  const T = window.__TOUCH, c = CREUXM[hk], slot = hk === 'l' ? 1 : 2; if (!T || !T.uTc.value[slot]) return;
  const St = (typeof TOUCH_STYLES !== 'undefined' && TOUCH_STYLES[sty]) || {}, F = St.force ?? 0.2, pin = sty === 'pince';
  const soft = window.__noCreuxMain || St.impact ? 0 : (SOUPLE[key] || 0);                   // la claque : c'est l'onde dans la chair (IMPACT), pas un appui
  const vise = o ? soft * Math.min(pin ? 0.008 : 0.022, 0.004 + F * (pin ? 0.030 : 0.020)) * Math.max(0, Math.min(1, w)) : 0;   // profondeur visee (m) ; une pince serre, elle ne creuse pas : 8 mm au plus (8 déc. : 22 mm creusaient le téton)
  const rayon = pin ? 0.018 : tip ? 0.016 : 0.034;                                          // pince / bout du doigt / paume
  const k = Math.min(1, (dt || 0.016) * (vise > c.d ? 11 : 7)); c.d += (vise - c.d) * k; c.R += (rayon - c.R) * k;   // cede vite, revient un peu plus lentement
  if (o) c.maj = true;
  if (c.d < 0.0002) { if (vise < 0.0002) c.d = 0; T.uTn.value[slot].w = 0; return; }   // trop faible pour se voir (en montee : on garde la valeur, elle grandit)
  if (o) { T.uTc.value[slot].set(o.point.x, o.point.y, o.point.z, c.d); T.uTn.value[slot].set(o.normal.x, o.normal.y, o.normal.z, c.R); }
  else T.uTc.value[slot].w = c.d;
}
/* PRISE (saisir, malaxer) : la chair cède sous CHAQUE doigt et sous le pouce, pas seulement sous la paume. Même modèle que creuxMain
   (profondeur = souplesse de la zone × force, creux gaussien + bourrelet de chair chassée calculé en volume, shader 04) ; les bourrelets
   des doigts voisins (pulpes à ~18-20 mm d'écart, rayon 12-14 mm) se rejoignent : la chair ressort ENTRE les doigts, comme une vraie prise.
   Méthode : contact par doigt (recette des mains procédurales des jeux, chaque doigt se referme jusqu'à la surface) + déformation géométrique
   de la peau au contact (« implicit skinning », Vaillant et al. 2013). Appuis 3-7 (main gauche) et 8-12 (main droite), pouce → auriculaire. */
const PRISE_DOIGTS = ['Thumb', 'Index', 'Middle', 'Ring', 'Little'], PRISE_R = [0.014, 0.012, 0.0125, 0.012, 0.0105], PRISE_POIDS = [1.0, 0.95, 1.0, 0.85, 0.65];   // largeur de pulpe ; part de la force (le petit doigt serre moins)
// Mesuré (3 déc.) : avec un creux sous la seule pulpe, l'articulation du bout (sphère de 6 mm) butait sur la peau intacte et la pulpe restait
// 5-17 mm au-dessus de son creux — un creux sans doigt dedans. La chair cède donc sous les DEUX points de la dernière phalange.
const CREUXD = { l: Array.from({ length: 10 }, () => ({ d: 0, R: 0 })), r: Array.from({ length: 10 }, () => ({ d: 0, R: 0 })) };
const _cd = { o: {}, pts: [{ p: new THREE.Vector3(), r: 0 }, { p: new THREE.Vector3(), r: 0 }, { p: new THREE.Vector3(), r: 0 }, { p: new THREE.Vector3(), r: 0 }], n: new THREE.Vector3(), f: new THREE.Vector3() };
function creuxDoigts(b, hk, key, sty, w, dt) {
  const T = window.__TOUCH; if (!T || T.uTc.value.length < 13) return;   // peau allégée (13) : pulpes seulement, articulations calculées sans creux
  const St = (typeof TOUCH_STYLES !== 'undefined' && TOUCH_STYLES[sty]) || {}, actif = !!St.grip && w > 0.02 && !window.__noCreuxDoigts, mesure = w > 0.02 && sty != null;
  const set = b && b.hand && b.hand[hk], hand = hk === 'l' ? b && b.lHand : b && b.rHand, excl = SURF.xb && SURF.xb[hk] ? 3 : (hk === 'l' ? 1 : 2);
  const soft = actif ? (SOUPLE[key] || 0) : 0, F = St.force ?? 0.6;
  const rythme = St.knead ? 0.5 + 0.5 * Math.sin(2 * Math.PI * St.knead * performance.now() / 1000) : 1;   // malaxer : la prise se resserre et se relâche
  const ok = mesure && set && hand && rawPalmFrame(b, hk, _cd.f, _cd.n); let nd = 0, prof = 0;
  for (let i = 0; i < 5; i++) {
    let n = 0; if (ok && set[PRISE_DOIGTS[i]]) n = fingerPoints(set, PRISE_DOIGTS[i], hand, _cd.n, _cd.pts);
    for (let j = 0; j < 2; j++) {                                              // j = 0 : la pulpe ; j = 1 : l'articulation du bout
      const c = CREUXD[hk][i + 5 * j], slot = j === 0 ? (hk === 'l' ? 3 : 8) + i : (hk === 'l' ? 13 : 18) + i; let o = null;
      if (n >= 2) {
        const q = _cd.pts[n - 1 - j], d = surfSigned(q.p, excl, _cd.o, 0.04);   // point de contact et normale : sur la peau AU REPOS
        if (d !== null && d + creuxEn(q.p) < q.r + 0.005) { o = _cd.o; if (j === 0) nd++; }          // contact JUGÉ sur la peau telle qu'elle s'affiche (creux compris) : un doigt qui ne
      }                                                                         // l'atteint pas ne creuse rien (vu : pouce à 13 mm au-dessus d'un creux de 18 mm)
      const vise = o && actif ? soft * Math.min(0.020, 0.004 + F * 0.024) * PRISE_POIDS[i] * (j ? 0.85 : 1) * (0.35 + 0.65 * rythme) * Math.min(1, w) : 0;
      const R = PRISE_R[i] * (j ? 0.9 : 1), k = Math.min(1, (dt || 0.016) * (vise > c.d ? 9 : 6)); c.d += (vise - c.d) * k; c.R += (R - c.R) * k;
      if (!T.uTc.value[slot]) continue;
      if (c.d < 0.0002) { if (vise < 0.0002) c.d = 0; T.uTn.value[slot].w = 0; continue; }
      if (o) { T.uTc.value[slot].set(o.point.x, o.point.y, o.point.z, c.d); T.uTn.value[slot].set(o.normal.x, o.normal.y, o.normal.z, c.R); }
      else T.uTc.value[slot].w = c.d;
      if (j === 0) prof = Math.max(prof, c.d);
    }
  }
  const C = CONTACT[hk]; C.doigts = nd; C.prof = prof;
  C.c = C.tip ? C.paume : Math.min(1, 0.6 * C.paume + 0.4 * Math.min(1, nd / 4));   // la paume porte l'essentiel ; des doigts seuls (prise par le bout) comptent aussi
}
/* MARQUES : posées à l'instant du choc à l'endroit exact de la paume et de chaque doigt, attachées à l'os de la peau frappée (elles suivent son corps),
   puis : blanchiment ~1,5 s (le sang chassé), rougeur qui monte en ~10 s, puis s'efface — d'autant plus lentement que le coup était fort
   (claque légère : ~20 min ; forte : plus d'une heure ; doc : quelques heures sans lésion). Le contour des doigts reste plus longtemps que le centre. */
const MARQ = window.__MARQ = { segs: [], v: new THREE.Vector3(), w: new THREE.Vector3() };
function marqueClaque(b, hk, F) {
  if (window.__noMarque || !(F > 0.05)) return;
  const hand = hk === 'l' ? b.lHand : b.rHand, set = b.hand && b.hand[hk]; if (!hand || !set) return;
  const P = new THREE.Vector3(), N = new THREE.Vector3(); if (!palmPoint(b, hk, hand, P, N)) return;
  const o = {}; if (surfClosest(P, hk === 'l' ? 1 : 2, o, 0.05) === null) return;
  const nom = surfTriBone(o.tri), tete = SURF.h && SURF.idx[o.tri * 3] >= SURF.h.n0;   // visage : il a SON squelette (mesh « Body ») — l'os homonyme du corps ne le suit pas
  const sk = tete ? SURF.h.mesh.skeleton : SKIN.mesh && SKIN.mesh.skeleton; const os = sk && sk.getBoneByName(nom); if (!os) return;
  os.updateWorldMatrix(true, false); const loc = (p) => os.worldToLocal(p.clone());
  const t0 = performance.now() / 1000, add = (a, c, r, k) => { MARQ.segs.push({ os, a: loc(a), b: loc(c), r, F: F * k, t0, z: (typeof lastTouch !== 'undefined' && lastTouch && Date.now() - lastTouch.t < 4000) ? lastTouch.zone : '' }); };
  add(o.point, o.point, 0.034, 1);                                         // la paume
  const pts = [0, 1, 2, 3].map(() => ({ p: new THREE.Vector3(), r: 0 }));
  for (const f of ['Index', 'Middle', 'Ring', 'Little']) { if (!set[f]) continue; const n = fingerPoints(set, f, hand, N, pts); if (n < 2) continue;
    const o1 = {}, o2 = {}; if (surfClosest(pts[0].p, hk === 'l' ? 1 : 2, o1, 0.03) === null || surfClosest(pts[n - 1].p, hk === 'l' ? 1 : 2, o2, 0.03) === null) continue;   // un doigt qui ne touchait pas ne marque pas
    add(o1.point, o2.point, f === 'Little' ? 0.0075 : 0.0088, 0.9); }
  while (MARQ.segs.length > MARQ_N) MARQ.segs.shift();   // 16 segments : 3 claques entières
}
/* Marque laissée par TA main (claque au doigt ou à la souris) : on ne connaît que le point frappé, donc on dessine une main d'adulte à plat
   (paume + 4 doigts), doigts orientés vers le haut de l'écran projeté sur la peau, comme une main qui arrive de face. Même cycle que ses propres
   claques (blanchiment, rougeur qui monte, effacement lent) et attachée à l'os : elle suit son corps (recette des jeux : marque en repère d'os). */
function marqueMainAuPoint(P, N, F) {
  if (window.__noMarque || !(F > 0.05) || !P || !N) return;
  const o = {}; if (surfClosest(P, 0, o, 0.05) === null) return;
  const nom = surfTriBone(o.tri), tete = SURF.h && SURF.idx[o.tri * 3] >= SURF.h.n0;
  const sk = tete ? SURF.h.mesh.skeleton : SKIN.mesh && SKIN.mesh.skeleton; const os = sk && sk.getBoneByName(nom); if (!os) return;
  os.updateWorldMatrix(true, false); const loc = (p) => os.worldToLocal(p.clone());
  const n = o.normal.clone().normalize(), up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion); up.addScaledVector(n, -up.dot(n));
  if (up.lengthSq() < 1e-6) up.set(0, 1, 0).addScaledVector(n, -n.y); up.normalize(); const side = new THREE.Vector3().crossVectors(n, up).normalize();
  const t0 = performance.now() / 1000, add = (a, c, r, k) => { MARQ.segs.push({ os, a: loc(a), b: loc(c), r, F: F * k, t0, z: (typeof lastTouch !== 'undefined' && lastTouch && Date.now() - lastTouch.t < 4000) ? lastTouch.zone : '' }); };
  const c0 = o.point.clone();
  add(c0, c0, 0.034, 1);                                                    // paume (même taille que ses claques)
  const doigts = [[-0.027, 0.074, 0.0075], [-0.009, 0.090, 0.0088], [0.009, 0.086, 0.0088], [0.026, 0.074, 0.0085]];   // auriculaire → index : décalage latéral, longueur (m), demi-largeur
  for (const [dx, L, r] of doigts) { const a = c0.clone().addScaledVector(up, 0.035).addScaledVector(side, dx), b = a.clone().addScaledVector(up, L - 0.035);
    const o2 = {}; if (surfClosest(b, 0, o2, 0.04) === null) continue; add(a, o2.point, r, 0.9); }
  while (MARQ.segs.length > MARQ_N) MARQ.segs.shift();
}
/* (8 déc.) Marques d'INSTRUMENT (cravache, martinet, paddle, badine) : un coup d'objet long et sans arête laisse une zébrure (welt) ;
   à la cravache, les petits vaisseaux cèdent aux BORDS de la tige : deux traits rouges parallèles et un centre plus pâle (« rails ») ;
   le martinet laisse plusieurs traits fins dispersés, le paddle une large plage. Rougeur en quelques secondes, gonflement en ~5 min,
   puis effacement en 15 à 30 min (plus long pour un coup fort : même cycle que les claques ci-dessus). Attachées à l'os : elles suivent son corps. */
function marqueSegmentPeau(P1, P2, r, F, pale) { MARQ.essais = (MARQ.essais || 0) + 1; MARQ.dbg = [P1.toArray().map((x) => +x.toFixed(3)), SURF.ok, (() => { const o = {}; const d = surfClosest(P1, 0, o, 1); return [d, o.point && o.point.toArray().map((x) => +x.toFixed(3))]; })()];
  const o1 = {}, o2 = {}; if (surfClosest(P1, 0, o1, 0.15) === null || surfClosest(P2, 0, o2, 0.15) === null) return false;   // mesuré : le bout de l instrument arrive à quelques cm de la peau, 5 cm ne suffisaient pas (0 marque sur 9)
  const nom = surfTriBone(o1.tri), tete = SURF.h && SURF.idx[o1.tri * 3] >= SURF.h.n0, sk = tete ? SURF.h.mesh.skeleton : SKIN.mesh && SKIN.mesh.skeleton, os = sk && sk.getBoneByName(nom); if (!os) return false;
  MARQ.ok = (MARQ.ok || 0) + 1; os.updateWorldMatrix(true, false); MARQ.segs.push({ os, a: os.worldToLocal(o1.point.clone()), b: os.worldToLocal(o2.point.clone()), r, F, t0: performance.now() / 1000, pale: !!pale, z: '' });
  while (MARQ.segs.length > MARQ_N) MARQ.segs.shift(); return true;
}
function marqueInstrument(forme, tip, axe, F) {   // tip : point d'impact (monde) ; axe : direction de la tige / des lanières (monde, unitaire)
  if (window.__noMarque || !(F > 0.05)) return; const T = THREE, n = axe.clone().normalize(), c = tip.clone();
  try { SURF.dirty = true; surfUpdate(); } catch (_) {}   // (8 déc.) la surface DOIT être celle de la pose affichée
  if (/cravache|badine|canne|baguette/.test(forme)) {   // la tige ne touche la peau que là où la peau est à moins de ~2,5 cm de la ligne (la chair s'écrase au coup) : on suit cette ligne pas à pas
    const oc = {}; if (surfClosest(c, 0, oc, 0.15) === null) return; const m = oc.point.clone(), nt = n.clone().addScaledVector(oc.normal, -n.dot(oc.normal)).normalize();   // la tige couchée sur la peau au point frappé
    const o = {}, bout = (sg) => { let last = null; for (let k = 1; k <= 9; k++) { const q = m.clone().addScaledVector(nt, sg * 0.01 * k); const d = surfClosest(q, 0, o, 0.022); if (d === null) break; last = o.point.clone(); } return last; };
    const e1 = bout(-1) || m.clone().addScaledVector(nt, -0.03), e2 = bout(1) || m.clone().addScaledVector(nt, 0.03);
    // zébrure (welt) : ligne rouge en relief d'environ la largeur de la tige (~1 cm). Rougeur calculée par SOMMET (choix mesuré du shader) : les deux « rails » de 2 mm
    // d'une vraie cravache sont plus fins que l'écart entre sommets de son maillage — on dessine donc UNE zébrure de 1,2 cm, en deux morceaux pour épouser la courbe.
    const Fw = Math.min(1, F * 1.6); marqueSegmentPeau(e1, m, 0.011, Fw, false); marqueSegmentPeau(m, e2, 0.011, Fw, false); }
  else if (/martinet|chat9|fouet/.test(forme)) { const k = 3 + Math.floor(Math.random() * 2);
    for (let i = 0; i < k; i++) { const d = n.clone().applyAxisAngle(new T.Vector3(0, 1, 0), (Math.random() - 0.5) * 0.8).applyAxisAngle(new T.Vector3(1, 0, 0), (Math.random() - 0.5) * 0.5).normalize();
      const o = c.clone().addScaledVector(new T.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5), 0.03); marqueSegmentPeau(o.clone().addScaledVector(d, -0.05 - Math.random() * 0.05), o.clone().addScaledVector(d, 0.03), 0.004, F * (0.6 + 0.4 * Math.random()), false); } }
  else marqueSegmentPeau(c.clone().addScaledVector(n, -0.06), c.clone().addScaledVector(n, 0.04), 0.032, F, false);   // paddle, main d'objet large
}
/* (8 déc.) Les marques sont rangées dans l'espace de REPOS de la peau (le même que les sommets avant squelette, vRest dans le shader) : mesuré, en espace monde elles
   s'affichaient ~3 cm plus bas que le point frappé (les déformations du shader ne sont pas celles du calcul sur processeur). En repos, la marque colle à la peau quoi qu'il arrive. */
function marqueRepos(Pw) { if (!SURF || !SURF.ok || !SURF.rest) return null; const o = {}; if (surfClosest(Pw, 0, o, 0.05) === null || !o.bary) return null;
  const I = SURF.idx, R0 = SURF.rest, t = o.tri, w = [o.bary.x, o.bary.y, o.bary.z], r = new THREE.Vector3(); for (let k = 0; k < 3; k++) { const v = I[t * 3 + k]; r.x += w[k] * R0[v * 3]; r.y += w[k] * R0[v * 3 + 1]; r.z += w[k] * R0[v * 3 + 2]; } return r; }
function marquesTick() {
  const U = MARQ_U, now = performance.now() / 1000; let i = 0;
  const ka = SURF && SURF.k1 ? Math.abs(SURF.k1[0]) : 0; let frais = false;
  for (const s of MARQ.segs) if (!s.ra && ka) { if (!frais) { SURF.dirty = true; surfUpdate(); frais = true; } s.os.updateWorldMatrix(true, false); s.ra = marqueRepos(s.a.clone().applyMatrix4(s.os.matrixWorld)) || 0; s.rb = marqueRepos(s.b.clone().applyMatrix4(s.os.matrixWorld)) || 0; }
  for (const s of MARQ.segs) {
    const age = now - s.t0, tau = 1200 + 3600 * Math.max(0, s.F - 0.3);  // s : légère ~20 min, forte > 1 h
    const rouge = s.pale ? 0 : s.F * (1 - Math.exp(-age / 3.5)) * Math.exp(-age / tau), blanc = s.pale ? s.F * 0.55 * Math.exp(-age / 900) : age < 2.5 ? s.F * 0.8 * (1 - age / 2.5) : 0;   // centre pâle des « rails » de cravache : reste pâle un moment
    if (!s.ra || !s.rb) continue;                                            // hors de la peau (ou surface pas prête) : pas dessinée
    U.A.value[i].set(s.ra.x, s.ra.y, s.ra.z, s.r * ka); U.B.value[i].set(s.rb.x, s.rb.y, s.rb.z, blanc > rouge ? -blanc : rouge); i++; }
  MARQ.segs = MARQ.segs.filter((s) => (now - s.t0) < 6 * (1200 + 3600 * Math.max(0, s.F - 0.3)));
  for (; i < MARQ_N; i++) U.B.value[i].w = 0;
  U.N.value = MARQ.segs.length;
}
const IMPACT = { q: [] };                                                              // chocs à injecter dans la chair cette image : { motif d'os, impulsion locale (m/s) }                                                        // la main PORTE la chair (sein) : 0..1 — le jig remonte et s'amortit sous la paume
const PALM = { along: 0.075, out: 0.012, gap: 0.002 };  // centre de la paume : à 7,5 cm du poignet vers les doigts, 1,2 cm côté paume ; 2 mm d'air
const _hs = { P3b: new THREE.Vector3(), r2: new THREE.Quaternion(), q2: new THREE.Quaternion(), q3: new THREE.Quaternion(), pq2: new THREE.Quaternion(), P2: new THREE.Vector3(), P3: new THREE.Vector3(), q: new THREE.Quaternion(), pq: new THREE.Quaternion(), r: new THREE.Quaternion(), H: new THREE.Vector3(), P: new THREE.Vector3(), N: new THREE.Vector3(), T: new THREE.Vector3(), o: {}, fr: {}, I: new THREE.Quaternion() };
/* ══ LIRE dans l'espace AFFICHÉ, ÉCRIRE sur le rig normalisé ══
   Le vrai squelette (celui que l'écran montre) porte une échelle (1,12 aux hanches) : le rig normalisé — où s'écrivent les poses —
   et lui divergent de 1 à 3 cm en position. Tout ce qui POSE la main lit donc les positions du vrai squelette,
   via un écart (vrai − normalisé) par articulation, capturé une fois par image (bug vu : paume « parfaite » à 2 cm de la vraie peau). */
const _RAWN = new Map(), _NRD = new Map(), _nrT = new THREE.Vector3();
function rawOf(n) {
  if (!n || !SKIN.mesh) return n;
  let r = _RAWN.get(n); if (r !== undefined) return r || n;
  const nm = n.name.replace('Normalized_', '');
  r = SKIN.mesh.skeleton.bones.find((o) => o.name === nm) || null;
  _RAWN.set(n, r); return r || n;
}
function _nrdCap(n) { const r = rawOf(n); let d = _NRD.get(n); if (!d) { d = new THREE.Vector3(); _NRD.set(n, d); } if (r === n) { d.set(0, 0, 0); return; } r.getWorldPosition(d).sub(n.getWorldPosition(_nrT)); }
function surfDeltas(b) {                                  // en début de passe (après vrm.update) : les écarts de l'image en cours
  for (const hk of ['l', 'r']) {
    const hand = hk === 'l' ? b.lHand : b.rHand, set = b.hand && b.hand[hk]; if (!hand || !set) continue;
    _nrdCap(hand);
    for (const f of ['Thumb', 'Index', 'Middle', 'Ring', 'Little']) { const ch = set[f]; if (ch) for (const j of ch) _nrdCap(j); }
  }
}
function wpos(n, out) { n.getWorldPosition(out); const d = _NRD.get(n); if (d) out.add(d); return out; }
function surfPropagate(b) {                               // recopie rig → squelette affiché (+ contraintes de torsion de l'avant-bras), puis écarts à jour
  try { vrm.humanoid.update(); if (vrm.nodeConstraintManager) vrm.nodeConstraintManager.update(); } catch (_) {}
  surfDeltas(b);
}
/* Le repère de la paume, bâti UNIQUEMENT sur les positions affichées (les rotations du vrai squelette ont un repos
   non trivial : ses quaternions ne se comparent pas à ceux du rig). Prouvé par sonde : un doigt qui se plie part vers +n. */
const _rf = { h: new THREE.Vector3(), m: new THREE.Vector3(), i: new THREE.Vector3(), l: new THREE.Vector3(), t: new THREE.Vector3() };
function rawPalmFrame(b, hk, F, N2) {
  const set = b.hand && b.hand[hk], hand = hk === 'l' ? b.lHand : b.rHand;
  if (!set || !set.Middle || !set.Index || !set.Little || !set.Middle[0]) return false;
  wpos(hand, _rf.h); wpos(set.Middle[0], _rf.m); wpos(set.Index[0], _rf.i); wpos(set.Little[0], _rf.l);
  F.copy(_rf.m).sub(_rf.h).normalize();
  _rf.t.copy(_rf.i).sub(_rf.l); _rf.t.addScaledVector(F, -_rf.t.dot(F)).normalize();
  N2.crossVectors(F, _rf.t).normalize(); if (hk === 'l') N2.negate();
  return true;
}
function tipPoint(b, hk, hand, P, N) {                 // bout de l'index (la pulpe du doigt est du côté de la paume)
  const set = b.hand && b.hand[hk], ch = set && set.Index; if (!ch || !ch.length) return false;
  if (!rawPalmFrame(b, hk, _hs.T, N)) return false;                                      // N = paume, dans l'espace affiché
  const HR = body.handRig && body.handRig[hk], e = HR && HR.Index && HR.Index[2];
  if (e && HR.pad >= 0 && !window.__noPad) { rigMats(e); rigVert(e, HR.pad, P); return true; }   // la VRAIE pulpe (sommet de la peau), pas un point sur l'axe
  const last = ch[ch.length - 1], prev = ch.length > 1 ? ch[ch.length - 2] : hand;
  wpos(last, _hs.P2); wpos(prev, _hs.P3);
  P.copy(_hs.P2).sub(_hs.P3).normalize().multiplyScalar(0.021).add(_hs.P2);
  return true;
}
function palmPoint(b, hk, hand, P, N) {                // centre de la paume et direction de la paume, dans le monde
  if (!rawPalmFrame(b, hk, _hs.P3, N)) return false;                                     // _hs.P3 = direction des doigts, N = paume, espace affiché
  wpos(hand, _hs.H);
  P.copy(_hs.P3).multiplyScalar(PALM.along).add(_hs.H).addScaledVector(N, PALM.out);
  return true;
}
function surfAimWrist(b, hk, hand, zo, tg0) {           // où viser le POIGNET (rig) pour que la PAUME AFFICHÉE tombe pile sur la zone (recette des jeux : le décalage paume-poignet est dans la cible d'IK, pas rattrapé après)
  surfDeltas(b);
  if (!rawPalmFrame(b, hk, _hs.P3, _hs.N)) { tg0.copy(zo.point).addScaledVector(zo.normal, 0.045); return tg0; }
  // le décalage paume→poignet est pris dans la POSE FINALE PRÉVUE (paume face à la peau, doigts couchés sur elle),
  // pas dans la pose du moment — sinon la cible danse à chaque image (vu : oscillation entraînée)
  _hs.T.copy(_hs.P3).addScaledVector(zo.normal, -_hs.P3.dot(zo.normal));                 // direction des doigts, couchée sur le plan de la peau
  if (_hs.T.lengthSq() < 1e-4) _hs.T.set(0, -1, 0).addScaledVector(zo.normal, zo.normal.y);
  _hs.T.normalize();
  tg0.copy(zo.point).addScaledVector(zo.normal, PALM.gap + PALM.out).addScaledVector(_hs.T, -PALM.along);
  const d = _NRD.get(hand); if (d) tg0.sub(d);          // l'IK pilote le rig : on retranche l'écart rig→affiché
  return tg0;
}
