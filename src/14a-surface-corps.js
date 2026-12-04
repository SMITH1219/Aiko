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
  const vise = o ? soft * Math.min(0.022, 0.004 + F * (pin ? 0.030 : 0.020)) * Math.max(0, Math.min(1, w)) : 0;   // profondeur visee (m)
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
const MARQ = { segs: [], v: new THREE.Vector3(), w: new THREE.Vector3() };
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
function marquesTick() {
  const U = MARQ_U, now = performance.now() / 1000; let i = 0;
  for (const s of MARQ.segs) {
    const age = now - s.t0, tau = 1200 + 3600 * Math.max(0, s.F - 0.3);  // s : légère ~20 min, forte > 1 h
    const rouge = s.F * (1 - Math.exp(-age / 3.5)) * Math.exp(-age / tau), blanc = age < 2.5 ? s.F * 0.8 * (1 - age / 2.5) : 0;
    s.os.updateWorldMatrix(true, false);
    MARQ.v.copy(s.a).applyMatrix4(s.os.matrixWorld); MARQ.w.copy(s.b).applyMatrix4(s.os.matrixWorld);
    U.A.value[i].set(MARQ.v.x, MARQ.v.y, MARQ.v.z, s.r); U.B.value[i].set(MARQ.w.x, MARQ.w.y, MARQ.w.z, blanc > rouge ? -blanc : rouge); i++; }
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
/* ══ LA VRAIE PEAU DE LA MAIN (collisionneurs par os, cf. rigidHandProxy) ══
   Position affichée de ses sommets, même formule que la carte graphique (os mélangés, poids compris). Pour tester un repli de doigt
   sans attendre l'image suivante, on recopie le rig normalisé vers les os affichés de CE doigt seulement (formule de three-vrm). */
const _RT = performance.now.bind(performance);                               // horloge réelle (les tests remplacent performance.now par une horloge virtuelle)
function _prof(k, t0) { const P = window.__prof; if (P) P[k] = (P[k] || 0) + _RT() - t0; }
const _hr = { pre: new THREE.Matrix4(), M: {}, p: new THREE.Vector3(), c: new THREE.Vector3(), q: new THREE.Quaternion(), o: {}, d: new Float32Array(256), n: new Float32Array(768) };
function rigMats(e) {
  const HR = body.handRig, m = HR.mesh, sk = m.skeleton;
  _hr.pre.multiplyMatrices(m.matrixWorld, m.bindMatrixInverse);
  for (const bi of e.bones) { const M = _hr.M[bi] || (_hr.M[bi] = new THREE.Matrix4()); M.multiplyMatrices(sk.bones[bi].matrixWorld, sk.boneInverses[bi]).premultiply(_hr.pre); }
}
function rigVert(e, k, out) {
  const v = e.v, x = v[k * 3], y = v[k * 3 + 1], z = v[k * 3 + 2]; let px = 0, py = 0, pz = 0;
  for (let q = 0; q < 4; q++) { const w = e.jw[k * 4 + q]; if (!w) continue; const M = _hr.M[e.ji[k * 4 + q]].elements;
    px += w * (M[0] * x + M[4] * y + M[8] * z + M[12]); py += w * (M[1] * x + M[5] * y + M[9] * z + M[13]); pz += w * (M[2] * x + M[6] * y + M[10] * z + M[14]); }
  return out.set(px, py, pz);
}
const _rcK = new Int16Array(256);
function rigClear(e, DST, need) {                                            // vrai si toute la peau portée par cet os reste à plus de `need` de la surface
  let mats = false;
  for (const g of e.cl) {
    _hr.c.copy(g.c).applyMatrix4(e.raw.matrixWorld);
    const dc = DST(_hr.c, 0.06, _hr.o); if (dc === null || dc - g.R > need + 0.003) continue;   // la grappe entière est loin : inutile de voir ses sommets (+3 mm : le bourrelet du creux)
    if (dc + g.R < need) return false;                                        // toute dedans (la distance ne varie pas plus vite que la position)
    if (!mats) { rigMats(e); mats = true; }
    const md = Math.abs(dc) + g.R + 0.025, n = _hr.o.normal, nx = n.x, ny = n.y, nz = n.z, cx = _hr.c.x, cy = _hr.c.y, cz = _hr.c.z;   // recherche bornée : aucun sommet n'est plus loin (creux compris, ≤ 22 mm)
    let nk = 0, far = -1, fp = -1e9;
    for (const k of g.k) {
      rigVert(e, k, _hr.p); const pr = (_hr.p.x - cx) * nx + (_hr.p.y - cy) * ny + (_hr.p.z - cz) * nz;
      if (dc + pr > need + 0.0035) { _rcK[nk++] = k; if (pr > fp) { fp = pr; far = k; } continue; }   // côté du doigt tourné à l'opposé de CETTE peau : distance ≈ dc + (v−c)·n (marge 3,5 mm : courbure ≤ 1,3 mm, bourrelet du creux ≤ 2 mm)
      const d = DST(_hr.p, md); if (d !== null && d < need) return false;
    }
    if (far >= 0) {                                                          // ... sauf si une AUTRE peau vient de l'autre côté (doigt en étau : pouce entre le flanc et le bras, vu à −21 mm)
      const d = DST(rigVert(e, far, _hr.p), md); if (d !== null && d < need) return false;
      if (d !== null && d < need + 0.008) for (let i = 0; i < nk; i++) { const k = _rcK[i]; if (k === far) continue; const d2 = DST(rigVert(e, k, _hr.p), md); if (d2 !== null && d2 < need) return false; }
    }
  }
  return true;
}
const _hbName = new Map();
function rawSyncChain(ch) {                                                  // rig normalisé → os affichés, pour UN doigt (VRMHumanoidRig.update)
  const NR = vrm.humanoid._normalizedHumanBones, PW = NR && NR._parentWorldRotations, BR = NR && NR._boneRotations; if (!PW || !BR || !ch || !ch.length) return false;
  if (!_hbName.size) for (const S of ['left', 'right']) for (const f of ['Thumb', 'Index', 'Middle', 'Ring', 'Little']) for (const j of ['Metacarpal', 'Proximal', 'Intermediate', 'Distal']) { const nd = vrm.humanoid.getNormalizedBoneNode(S + f + j); if (nd) _hbName.set(nd, S + f + j); }
  let r0 = null;
  for (const n of ch) { const name = _hbName.get(n), raw = name && vrm.humanoid.getRawBoneNode(name); if (!raw || !PW[name] || !BR[name]) continue;
    _hr.q.copy(PW[name]).invert(); raw.quaternion.copy(n.quaternion).multiply(PW[name]).premultiply(_hr.q).multiply(BR[name]); if (!r0) r0 = raw; }
  if (r0) r0.updateWorldMatrix(false, true);
  return !!r0;
}
/* plus grand t libre dans [lo, hi] (lo libre, hi bloqué), à eps près — en partant de la valeur de l'image précédente : d'une image à l'autre
   le contact bouge peu, deux essais suffisent alors au lieu d'une dichotomie complète (même précision). */
function maxFree(free, lo, hi, eps, prev) {
  if (prev !== undefined && prev > lo && prev < hi) {
    if (free(prev)) { const p2 = Math.min(hi, prev + eps); if (p2 >= hi || !free(p2)) return prev; lo = p2; } else hi = prev;
  }
  while (hi - lo > eps) { const m = (lo + hi) / 2; if (free(m)) lo = m; else hi = m; }
  return lo;
}
function rigFingerFree(hk, f, ch, DST, need) {                               // le doigt (tel que posé sur le rig) ne traverse pas la surface
  const es = body.handRig && body.handRig[hk] && body.handRig[hk][f]; if (!es || !rawSyncChain(ch)) return null;
  for (let i = es.length - 1; i >= 0; i--) if (!rigClear(es[i], DST, need)) return false;   // le bout d'abord : c'est lui qui touche le plus souvent
  return true;
}
/* Normale de la ZONE sous la paume (et non d'un seul point) : la peau est échantillonnée sur l'empreinte de la paume
   (talon à 5,5 cm du centre, base des doigts à 2 cm, bords à 2,5 cm). Mesuré : la normale d'un point unique s'écartait
   de 6 à 14° de celle de la peau sous la paume — le talon s'enfonçait de 15 à 26 mm sur le ventre et sous le sein. */
const _pa = { s: new THREE.Vector3(), o: {}, A: [-0.055, -0.03, 0, 0.02], B: [-0.025, 0, 0.025] };
function palmAreaNormal(o, f2, t2, excl, out) {
  out.copy(o.normal); let c = 1;
  for (const a of _pa.A) for (const bb of _pa.B) {
    _pa.s.copy(o.point).addScaledVector(f2, a).addScaledVector(t2, bb);
    if (surfClosest(_pa.s, excl, _pa.o, 0.05) !== null && _pa.o.normal.dot(o.normal) > 0.3) { out.add(_pa.o.normal); c++; }   // une peau qui fait face ailleurs (autre partie du corps) ne compte pas
  }
  return out.normalize();
}
/* La main ne traverse pas (recette des corps rigides en simulation : projection des contacts, « position based dynamics », Müller et al. 2007) :
   les VRAIS sommets de la main (paume, talon, éminences, dos) sont mesurés ; chacun sous la peau affichée (creux compris) pousse la main
   le long de la normale, en translation ET en rotation autour de son centre — sur un galbe, la paume s'incline pour s'y poser au lieu
   de s'y enfoncer. Résolu sur la pose RÉELLE (après l'IK), revérifié, au plus 3 fois. Mesuré avant : talon de la paume à −15/−26 mm
   (ventre, sous le sein), dos de la main à −30 mm dans le cou (joue). */
const _pr = { c: new THREE.Vector3(), t: new THREE.Vector3(), th: new THREE.Vector3(), r: new THREE.Vector3(), x: new THREE.Vector3(), u: new THREE.Vector3(), q: new THREE.Quaternion(), q2: new THREE.Quaternion(), W: new THREE.Vector3(), piv: new THREE.Vector3(), pn: new THREE.Vector3(), P: new Float32Array(1200), D: new Float32Array(400), N: new Float32Array(1200) };
function handNoPen(b, hk, up, lo, hand, pole, excl, w, need, tip) {
  const HR = body.handRig && body.handRig[hk]; if (!HR || !HR.Hand) return;
  // bout du doigt (oeil, nez, oreille, mâchoire, pied) : l'index touche, le reste de la main ne doit traverser NI la peau NI la poitrine
  // (vu : main entière dans le sein pendant que l'index touche la mâchoire) — la main pivote autour du bout de l'index, qui reste posé
  // paume posée : les quatre doigts comptent aussi, mesurés DÉPLIÉS (leur pose la plus sûre) — s'ils traversent même dépliés, aucun repli ne
  // les sortira (vu : bouts des doigts à −25 mm dans le flanc, dos de la main) : c'est la main qui doit se soulever ou pivoter. Le contrôleur des
  // doigts les replie ensuite jusqu'au contact.
  // Le pouce aussi, mesuré LEVÉ (la pose où son contrôleur l'écarte le plus du corps).
  const set = b.hand && b.hand[hk], F5 = ['Index', 'Middle', 'Ring', 'Little', 'Thumb'], keepF = !tip && set && F5.every((f) => set[f] && set[f].length);
  // en bout de doigt, l'index compte aussi (sauf sa pulpe, le pivot) : sinon il se couchait sur la peau en s'y enfonçant de 4 à 7 mm (mâchoire, nez)
  const es = tip ? [HR.Hand, ...HR.Index, ...HR.Middle, ...HR.Ring, ...HR.Little, ...HR.Thumb] : keepF ? [HR.Hand, ...HR.Index, ...HR.Middle, ...HR.Ring, ...HR.Little, ...HR.Thumb] : [HR.Hand];
  const FQ = _pr.FQ || (_pr.FQ = []); let nq = 0;
  if (keepF) { const sg = hk === 'r' ? -1 : 1; for (const f of F5) { for (const j of set[f]) { (FQ[nq] || (FQ[nq] = new THREE.Quaternion())).copy(j.quaternion); nq++; }
    if (f === 'Thumb') { const t0 = set.Thumb[0]; t0.rotation.x = 0.55; t0.rotation.z = 0; t0.rotation.y = 0; t0.updateWorldMatrix(false, true); }   // = freeT(0,55) du contrôleur du pouce
    else fingerSetCurl(set, f, sg, -0.15, false); } }
  let tot = 0; for (const e of es) tot += e.n;
  if (_pr.D.length < tot) { _pr.P = new Float32Array(tot * 3); _pr.N = new Float32Array(tot * 3); _pr.D = new Float32Array(tot); }
  const P = _pr.P, D = _pr.D, NN = _pr.N, B = _pr.B || (_pr.B = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()]);
  let best = -1e9, cur = true;                                                     // on garde la MEILLEURE pose mesurée (une passe peut empirer : contacts en étau, menton/cou)
  for (let pass = 0; pass < 3; pass++) {
    surfPropagate(b); _pr.c.set(0, 0, 0); let worst = 1, o = 0, budget = 150;   // au plus 150 mesures par passe : main enfoncée profond (cou, mollet), le coût explosait (×3)
    if (tip && pass === 0 && !tipPoint(b, hk, hand, _pr.piv, _pr.pn)) return;
    for (const e of es) {
      rigMats(e); const M = e.mem || (e.mem = { P: new Float32Array(e.n * 3), D: new Float32Array(e.n).fill(-1), N: new Float32Array(e.n * 3), T: new Int32Array(e.n), it: 0 });   // mémoire d'une mesure à l'autre (même main)
      M.it++;                                                                   // une mesure n'est réutilisée que quelques passes (≈ 3 images) : la marge de 5 mm couvre ce que la chair bouge en si peu de temps, pas plus
      const doigt = e !== HR.Hand, loin = _pr.loin || (_pr.loin = new Uint8Array(512)); loin.fill(0, 0, e.n);
      if (doigt) for (const g of e.cl) {                                          // doigt : grappe entière loin de la peau → aucun de ses sommets à mesurer
        _hr.c.copy(g.c).applyMatrix4(e.raw.matrixWorld); const dc = surfSigned(_hr.c, excl, _hr.o, 0.06);
        if (dc === null || dc - g.R > need + 0.003) for (const k of g.k) loin[k] = 1; }
      for (let k = 0; k < e.n; k++, o++) {
        rigVert(e, k, _hr.p); P[o * 3] = _hr.p.x; P[o * 3 + 1] = _hr.p.y; P[o * 3 + 2] = _hr.p.z; _pr.c.add(_hr.p);
        if (loin[k] || (doigt && (k & 1)) || (tip && pass >= 0 && _hr.p.distanceToSquared(_pr.piv) < 0.000064)) { D[o] = 1; continue; }   // (bout de doigt : la pulpe, à moins de 8 mm du pivot, est LE contact voulu)                // doigts : un sommet sur deux suffit ici (le contrôleur des doigts fait le travail fin ensuite)
        // un point qui était loin de la peau et a peu bougé l'est encore (la distance ne change pas plus vite que la position ; +5 mm : la chair bouge aussi) — le dos de la main, surtout
        const mv = Math.hypot(_hr.p.x - M.P[k * 3], _hr.p.y - M.P[k * 3 + 1], _hr.p.z - M.P[k * 3 + 2]), frais = M.it - M.T[k] <= 8;
        if (frais && M.D[k] - mv - 0.005 > need + 0.003) { D[o] = 1; continue; }
        if (frais && M.D[k] > -0.9 && M.D[k] + mv + 0.005 < need - 0.002) {                // ... et un point qui était bien DEDANS et a peu bougé l'est encore : borne (distance ≤ ancienne + déplacement), sans nouvelle mesure
          D[o] = M.D[k] + mv + 0.005; NN[o * 3] = M.N[k * 3]; NN[o * 3 + 1] = M.N[k * 3 + 1]; NN[o * 3 + 2] = M.N[k * 3 + 2]; if (D[o] < worst) worst = D[o]; continue; }
        if (budget-- <= 0) { D[o] = 1; continue; }                                // budget épuisé : le reste attendra la passe suivante (la paume, mesurée d'abord, reste prioritaire)
        M.P[k * 3] = _hr.p.x; M.P[k * 3 + 1] = _hr.p.y; M.P[k * 3 + 2] = _hr.p.z; M.T[k] = M.it;
        const d = surfSigned(_hr.p, excl, _hr.o, 0.035); if (d === null) { D[o] = 1; M.D[k] = 0.035; continue; }   // recherche bornée (3,5 cm) : bien plus rapide ; un point plus profond est tiré dehors par ses voisins
        D[o] = d + creuxEn(_hr.p); M.D[k] = D[o]; NN[o * 3] = M.N[k * 3] = _hr.o.normal.x; NN[o * 3 + 1] = M.N[k * 3 + 1] = _hr.o.normal.y; NN[o * 3 + 2] = M.N[k * 3 + 2] = _hr.o.normal.z; if (D[o] < worst) worst = D[o];
      }
    }
    if (window.__pclDbg) window.__pclDbg.push([hk, pass, +(worst * 1000).toFixed(1)]);
    if (worst > best) { best = worst; B[0].copy(up.quaternion); B[1].copy(lo.quaternion); B[2].copy(hand.quaternion); cur = true; } else cur = false;
    if (worst >= need - 0.0005 || pass === 2 || (pass === 1 && best < -0.025)) break;   // toujours à plus de 25 mm dedans après une passe : la cible elle-même est injouable (trajet du geste) — on garde le mieux trouvé
    if (tip) _pr.c.copy(_pr.piv); else _pr.c.multiplyScalar(1 / tot);
    let J = 1e-4;
    for (let k = 0; k < tot; k++) J += (P[k * 3] - _pr.c.x) ** 2 + (P[k * 3 + 1] - _pr.c.y) ** 2 + (P[k * 3 + 2] - _pr.c.z) ** 2;
    J /= tot; _pr.t.set(0, 0, 0); _pr.th.set(0, 0, 0);
    for (let it = 0; it < 8; it++) for (let k = 0; k < tot; k++) {                 // Gauss-Seidel sur les contacts (linéarisés : d' ≈ d + u·n)
      if (D[k] >= 1) continue;
      _pr.r.set(P[k * 3] - _pr.c.x, P[k * 3 + 1] - _pr.c.y, P[k * 3 + 2] - _pr.c.z); _pr.x.set(NN[k * 3], NN[k * 3 + 1], NN[k * 3 + 2]);
      _pr.u.crossVectors(_pr.th, _pr.r).add(_pr.t); const C = need - (D[k] + _pr.u.dot(_pr.x)); if (C <= 0) continue;
      _pr.u.crossVectors(_pr.r, _pr.x); const rot = _pr.u.lengthSq() / J, lam = C / ((tip ? 0 : 1) + rot + 1e-6);   // bout du doigt : rotation seule (le pivot ne bouge pas)
      if (!tip) _pr.t.addScaledVector(_pr.x, lam); _pr.th.addScaledVector(_pr.u, lam / J);
    }
    { const a = _pr.th.length(), am = tip ? 0.7 : 0.5; if (a > am) _pr.th.multiplyScalar(am / a); const l = _pr.t.length(); if (l > 0.06) _pr.t.multiplyScalar(0.06 / l); }
    _pr.th.multiplyScalar(w); _pr.t.multiplyScalar(w);
    { const a = _pr.th.length(); if (a > 1e-6) _pr.q.setFromAxisAngle(_pr.u.copy(_pr.th).multiplyScalar(1 / a), a); else _pr.q.identity(); }
    hand.getWorldQuaternion(_pr.q2); _pr.q2.premultiply(_pr.q);                     // nouvelle orientation (monde) : rotation de contact appliquée
    wpos(hand, _pr.W).sub(_pr.c).applyQuaternion(_pr.q).add(_pr.c).add(_pr.t);     // nouveau poignet (affiché) : tourné autour du centre de la main (ou du bout du doigt), puis poussé
    { const d = _NRD.get(hand); if (d) _pr.W.sub(d); }                             // l'IK pilote le rig
    armIK(up, lo, hand, _pr.W, pole, 1);
    hand.parent.getWorldQuaternion(_hs.pq); hand.quaternion.copy(_hs.pq.invert().multiply(_pr.q2)); hand.updateWorldMatrix(false, false);
  }
  if (!cur) { up.quaternion.copy(B[0]); lo.quaternion.copy(B[1]); hand.quaternion.copy(B[2]); up.updateWorldMatrix(false, true); }
  if (keepF) { nq = 0; for (const f of F5) { for (const j of set[f]) j.quaternion.copy(FQ[nq++]); set[f][0].updateWorldMatrix(false, true); } }   // la forme de main du geste revient (le contrôleur des doigts repart d'elle)
  if (!cur || keepF) surfPropagate(b);
}
/* ══ MAIN POSÉE : UN SEUL MAÎTRE, UN BUT CONSTANT (recette des jeux à contact : Uncharted, TLOU) ══
   Pendant le toucher, CE système possède le poignet. Le but ne dépend JAMAIS de la pose du moment :
   il est bâti sur (1) l'ancre de peau verrouillée, (2) la direction de doigts GELÉE au verrouillage,
   (3) le décalage contact→poignet mesuré UNE FOIS (anatomie de la main, constante dans son repère).
   La passe de chaque image réapplique le même but → stable par construction (fini, les buts qui dansent). */
const HGOAL = { l: null, r: null };
const STANDOFF = { l: 0, r: 0 };   // FRAPPE : distance (m) à laquelle la paume se tient AU-DESSUS de la peau visée, le long de sa normale ; élan = grande, frappe = 0
const _hg = { na: new THREE.Vector3(), f1: new THREE.Vector3(), t1: new THREE.Vector3(), n1: new THREE.Vector3(), f2: new THREE.Vector3(), t2: new THREE.Vector3(), n2: new THREE.Vector3(), m: new THREE.Matrix4(), q1: new THREE.Quaternion(), q2: new THREE.Quaternion(), R: new THREE.Quaternion(), W: new THREE.Vector3() };
function handOnSurface(b, hk, up, lo, hand, w, pole, tip, tg, key, pref, ref, glide, fdir, sty) {
  if (!SURF.ok || w < 0.02 || window.__noSurfHand || !hand) return;
  const ptFn = tip ? tipPoint : palmPoint, gap0 = tip ? 0.001 : PALM.gap, gap = gap0 - (CREUXM[hk] ? CREUXM[hk].d : 0) + (STANDOFF[hk] || 0);   // la main s'enfonce de la profondeur du creux ; en frappe, elle se tient d'abord à distance
  surfUpdate(); surfDeltas(b); const excl = SURF.xb && SURF.xb[hk] ? 3 : (hk === 'l' ? 1 : 2);
  const G = HGOAL[hk] && HGOAL[hk].key === key ? HGOAL[hk] : (HGOAL[hk] = { key, f: new THREE.Vector3(), of: null, frozen: false });
  // 1. L'ANCRE : le point de peau de la zone visée, verrouillé dès que le contact est bon
  let L = SLOCK[hk]; if (L && (glide || L.key !== key || w < 0.3)) L = SLOCK[hk] = null;   // en glisse : jamais de verrou, l'ancre suit la graine qui caresse
  if (L) lockPoint(L, _hs.o);
  else { ptFn(b, hk, hand, _hs.P, _hs.N); if (surfClosest(tg || _hs.P, excl, _hs.o, 0.45, pref || null) === null) return; }   // garde de face : la direction d'extérieur de la zone (indice d'auteur)
  if (glide) {                                                                            // caresse : l'ancre re-choisie à chaque image est LISSÉE — sans filtre, la poursuite d'une cible mobile saccade (pics à 300 cm/s, vu)
    if (!G.op) G.op = _hs.o.point.clone();
    else { const kk = 1 - Math.exp(-(window.__dt || 0.016) * 9);
      G.op.lerp(_hs.o.point, kk);
      if (surfClosest(G.op, excl, _hs.o, 0.12, null) !== null) G.op.copy(_hs.o.point);   // lissée PUIS re-projetée sur la peau (la moyenne brute coupe à travers le bras, vu) ; la normale vient de la re-projection, jamais d'une moyenne (elle traînait à 40°, vu)
      else _hs.o.point.copy(G.op); }
  }
  // 2. LE BUT — repère voulu de la main : paume face à la peau, doigts couchés sur elle
  if (!rawPalmFrame(b, hk, _hg.f1, _hg.n1)) return; _hg.t1.crossVectors(_hg.n1, _hg.f1).normalize();
  if (!G.of) {                                                               // décalage contact→poignet dans le repère de la main : constante anatomique, mesurée une fois par geste
    ptFn(b, hk, hand, _hs.P, _hs.N); wpos(hand, _hs.H); _hs.T.copy(_hs.P).sub(_hs.H);
    G.of = _hs.T.dot(_hg.f1); G.ot = _hs.T.dot(_hg.t1); G.on = _hs.T.dot(_hg.n1);
  }
  _hg.n2.copy(_hs.o.normal).negate();                                        // paume voulue : vers la peau
  if (fdir) { G.f.copy(fdir); G.fd = true; }                                 // direction de doigts VOULUE par la zone (porter : vers l'avant, sous la masse)
  else { G.fd = false; if (!G.frozen) G.f.copy(_hg.f1); }                    // sinon : celle de l'approche, GELÉE au verrouillage
  const plan = () => { _hg.f2.copy(G.f).addScaledVector(_hg.n2, -G.f.dot(_hg.n2));
    if (_hg.f2.lengthSq() < 1e-4) _hg.f2.copy(_hg.t1).addScaledVector(_hg.n2, -_hg.t1.dot(_hg.n2));
    _hg.f2.normalize(); _hg.t2.crossVectors(_hg.n2, _hg.f2).normalize(); };
  plan();
  if (!tip && body.handRig && !window.__noPalmArea) { const t0 = _RT(); palmAreaNormal(_hs.o, _hg.f2, _hg.t2, excl, _hg.na); _hg.n2.copy(_hg.na).negate(); plan(); _prof('aire', t0); }   // paume à plat sur la ZONE qu'elle couvre
  // 3. ORIENTATION : la rotation-monde qui amène (f1,t1,n1) sur (f2,t2,n2), dosée par w
  _hg.m.makeBasis(_hg.f1, _hg.t1, _hg.n1); _hg.q1.setFromRotationMatrix(_hg.m);
  _hg.m.makeBasis(_hg.f2, _hg.t2, _hg.n2); _hg.q2.setFromRotationMatrix(_hg.m);
  _hg.R.copy(_hg.q1).invert().premultiply(_hg.q2);                           // R = q2 · q1⁻¹ (delta-monde)
  _hg.R.copy(_hs.I.clone().slerp(_hg.R, w));
  hand.getWorldQuaternion(_hs.q); _hg.R.multiply(_hs.q);
  hand.parent.getWorldQuaternion(_hs.pq); hand.quaternion.copy(_hs.pq.invert().multiply(_hg.R)); hand.updateWorldMatrix(false, false);
  // 4. POSITION : le poignet (affiché) doit être là pour que le contact tombe sur l'ancre — cible constante, IK dosée par w
  _hg.W.copy(_hs.o.point).addScaledVector(_hg.n2, -gap)
    .addScaledVector(_hg.f2, -G.of).addScaledVector(_hg.t2, -G.ot).addScaledVector(_hg.n2, -G.on);
  { const d = _NRD.get(hand); if (d) _hg.W.sub(d); }                         // l'IK pilote le rig : on retranche l'écart rig→affiché
  hand.getWorldQuaternion(_hs.q); const keep = _hs.q.clone();
  armIK(up, lo, hand, _hg.W, pole, w);
  hand.parent.getWorldQuaternion(_hs.pq); hand.quaternion.copy(_hs.pq.invert().multiply(keep));
  // 4 bis. RETOUCHE EN BOUCLE FERMÉE (recette des jeux : une passe de finition SUR LE RÉSULTAT AFFICHÉ) :
  // on recopie vers le vrai squelette, on MESURE où la paume est vraiment, et on corrige le but de l'écart constaté.
  // C'est elle qui absorbe tout ce que le modèle de but ne sait pas prévoir (torsions d'avant-bras, décalages d'échelle).
  for (let it = 0; it < 2; it++) {
    surfPropagate(b); ptFn(b, hk, hand, _hs.P, _hs.N);
    _hs.T.copy(_hs.o.point).addScaledVector(_hg.n2, -gap).sub(_hs.P);                     // écart RÉEL paume → point voulu
    { const o2 = _hs.o2 || (_hs.o2 = {}); const dpen = surfClosest(_hs.P, excl, o2, 0.2); // garde-fou : AUCUNE autre peau traversée (vu : la caresse de l'avant-bras enfonçait la main dans le ventre dessous)
      if (dpen !== null && dpen < gap0 && o2.point.distanceTo(_hs.o.point) > 0.03 && SURF.tb && SURF.tb[o2.tri] !== SURF.tb[_hs.o.tri]) { /* une AUTRE partie du corps (os différent) : sur un même os rigide (crâne), le galbe de la zone n'est pas une pénétration (vu : front repoussé de 15 mm) */ _hs.T.addScaledVector(o2.normal, gap - dpen); if (window.__guardLog) window.__guardLog.push([+(dpen*1000).toFixed(1), surfTriBone(o2.tri), o2.point.toArray().map((x) => +x.toFixed(3)), o2.normal.toArray().map((x) => +x.toFixed(2)), _hs.P.toArray().map((x) => +x.toFixed(3)), _hs.o.point.toArray().map((x) => +x.toFixed(3)), o2.tri]); } }
    if (_hs.T.lengthSq() < 1e-6) break;
    { const l = _hs.T.length(), mx = STANDOFF[hk + 'F'] ? 0.15 : 0.08; if (l > mx) _hs.T.multiplyScalar(mx / l); }   // frappe : la main peut parcourir plus par image (une claque va à 5-8 m/s)
    hand.getWorldQuaternion(_hs.q); const keep2 = _hs.q.clone();
    hand.getWorldPosition(_hs.H); _hs.H.addScaledVector(_hs.T, w);                        // le rig et l'affiché bougent du même vecteur : pas d'écart à retrancher
    armIK(up, lo, hand, _hs.H, pole, 1);
    hand.parent.getWorldQuaternion(_hs.pq); hand.quaternion.copy(_hs.pq.invert().multiply(keep2));
  }
  { const t0 = _RT(); if (!window.__noPalmClear) handNoPen(b, hk, up, lo, hand, pole, excl, w, window.__need ?? 0.0015, tip); _prof('handNoPen', t0); }   // marge visée de 1,5 mm : le solveur travaille sur des mesures vieilles de quelques images (mémoire, budget) et laissait un résidu de 1 à 3 mm selon le tirage (poitrine posée : −0,4 à −3 mm) — aucun vrai sommet de la main sous la peau affichée
  // 5. VERROU : il se pose quand le contact est bon, gèle la direction des doigts, et lâche si l'ancre devient injouable
  surfPropagate(b); ptFn(b, hk, hand, _hs.P, _hs.N);
  const dd = _hs.P.distanceTo(_hs.o.point), al = Math.acos(Math.max(-1, Math.min(1, -_hs.N.dot(_hs.o.normal)))), Lk = SLOCK[hk];
  if (!Lk) { if (key && !glide && w > 0.6 && dd < 0.035 && al < 0.6 && _hs.o.tri >= 0 && _hs.o.bary && (!ref || _hs.o.point.distanceTo(ref) < 0.10)) { SLOCK[hk] = { key, tri: _hs.o.tri, b: _hs.o.bary.clone(), ref: ref && ref.clone(), bad: 0 }; G.frozen = true; if (window.__lockLog) { const chk = {}; lockPoint(SLOCK[hk], chk); window.__lockLog.push({ t: +((window.__t.gst && window.__t.gst.t) || 0).toFixed(2), hk, key, tri: _hs.o.tri, o: _hs.o.point.toArray().map((x) => +x.toFixed(3)), relu: chk.point.toArray().map((x) => +x.toFixed(3)), ecart: +chk.point.distanceTo(_hs.o.point).toFixed(3) }); } } }
  else if (dd > 0.06 || al > 1.1 || (ref && _hs.o.point.distanceTo(ref) > 0.16)) { Lk.bad = (Lk.bad || 0) + (window.__dt || 0.016); if (Lk.bad > 0.35) { SLOCK[hk] = null; G.frozen = false; if (window.__lockLog) window.__lockLog.push({ t: +((window.__t.gst && window.__t.gst.t) || 0).toFixed(2), hk, rel: 1, dd: +dd.toFixed(3), al: +(al * 57.3).toFixed(0), rd: ref ? +_hs.o.point.distanceTo(ref).toFixed(3) : null, refv: ref && ref.toArray().map((x) => +x.toFixed(3)), ov: _hs.o.point.toArray().map((x) => +x.toFixed(3)) }); } }
  else Lk.bad = 0;
  if (window.__hsdbg) window.__hsdbg.push({ hk, rd: ref ? +_hs.o.point.distanceTo(ref).toFixed(3) : null, ref: ref && ref.toArray().map((x) => +x.toFixed(3)), tg: tg && tg.toArray().map((x) => +x.toFixed(3)), P: _hs.P.toArray().map((x) => +x.toFixed(3)), o: _hs.o.point.toArray().map((x) => +x.toFixed(3)), W: _hg.W.toArray().map((x) => +x.toFixed(3)), dd: +dd.toFixed(3), al: +(al * 57.3).toFixed(0), w: +w.toFixed(2), os: surfTriBone(_hs.o.tri), lk: !!SLOCK[hk], fz: G.frozen });
  if (window.__palmDbg) { window.__palmDbg[hk] = al; hand.getWorldQuaternion(_hs.q); window.__palmDbg[hk + 'q'] = _hs.q.toArray(); }
  creuxMain(hk, key, sty, tip, w, _hs.o, window.__dt || 0.016);   // la chair cede sous la main, a l'endroit exact du contact
  { const dsk = surfClosest(_hs.P, excl, _hs.o3 || (_hs.o3 = {}), 0.06);   // paume (ou bout du doigt) → la PEAU la plus proche : mesuré, la distance au point d'ancrage sous-estimait le contact sur les galbes (joue 0,16 avec la paume posée)
    CONTACT[hk].paume = dsk === null ? 0 : Math.max(0, Math.min(1, (0.02 - dsk) / 0.015)); }   // ≤ 5 mm : posée ; 2 cm : plus rien   // ≤ 1 cm : posée ; 3 cm : plus rien
  CONTACT[hk].tip = !!tip;
}
/* mesure (tests et diagnostics) : où en est la main par rapport à la peau */
const _tipP = new THREE.Vector3();
function surfPalm(b, hk) {
  const hand = hk === 'l' ? b.lHand : b.rHand, set = b.hand && b.hand[hk]; if (!SURF.ok || !hand || !set) return null;
  SURF.dirty = true; surfUpdate(); surfDeltas(b); const excl = SURF.xb && SURF.xb[hk] ? 3 : (hk === 'l' ? 1 : 2), P = new THREE.Vector3(), N = new THREE.Vector3(), o = {};
  if (!palmPoint(b, hk, hand, P, N)) return null;
  const d = surfClosest(P, excl, o, 0.5); if (d === null) return null;
  let dz = null, angz = null;                                                // distance ET angle par rapport à la CIBLE DU TOUCHER : l'ancre verrouillée (la vérité du contact) sinon le point de zone
  { const oz = {}; let ok = false;
    if (SLOCK[hk] && SLOCK[hk].tri >= 0) { lockPoint(SLOCK[hk], oz); ok = true; }
    else if (window.__lastTg && window.__lastTg[hk]) ok = surfClosest(window.__lastTg[hk], excl, oz, 0.6) !== null;
    if (ok) { dz = P.distanceTo(oz.point) * (d < 0 ? -1 : 1); angz = Math.acos(Math.max(-1, Math.min(1, -N.dot(oz.normal)))); } }
  const tips = {}; const pn = new THREE.Vector3(), pf = new THREE.Vector3();
  rawPalmFrame(b, hk, pf, pn);                                                           // paume dans l'espace affiché
  for (const f of ['Thumb', 'Index', 'Middle', 'Ring', 'Little']) { const c = set[f]; if (c && c.length) {
    const t = wpos(c[c.length - 1], new THREE.Vector3()), pv = wpos(c.length > 1 ? c[c.length - 2] : hand, new THREE.Vector3());
    t.add(pv.sub(t).normalize().multiplyScalar(-0.021)).addScaledVector(pn, 0.004);   // la PULPE du bout du doigt (côté paume), comme le contrôleur
    tips[f] = surfClosest(t, excl, null, 0.5);
    if (f === 'Index') { _tipP.copy(t); } } }
  // mesure du BOUT DE L'INDEX (zones fines : le contact se fait à la pulpe, pas à la paume) : distance à la peau et à la cible verrouillée
  let tipDz = null; { const oz = {}; let ok = false;
    if (SLOCK[hk] && SLOCK[hk].tri >= 0) { lockPoint(SLOCK[hk], oz); ok = true; }
    else if (window.__lastTg && window.__lastTg[hk]) ok = surfClosest(window.__lastTg[hk], excl, oz, 0.6) !== null;
    if (ok) tipDz = _tipP.distanceTo(oz.point); }
  return { tipD: tips.Index, tipDz, d, dz, angz, angle: Math.acos(Math.max(-1, Math.min(1, -N.dot(o.normal)))), tips, p: P.toArray() };
}

/* ══ DOIGTS QUI ÉPOUSENT LA FORME (recette standard en réalité virtuelle : chaque doigt se referme JUSQU'AU CONTACT, jamais au travers) ══
   Pour chaque doigt, on cherche par dichotomie le repli le plus grand qui laisse ses phalanges et sa pulpe AU-DESSUS de la peau (1 mm d'air),
   puis le bout du doigt vient se poser. Le repli évolue en douceur dans le temps (pas de doigts qui claquent), et chaque doigt est indépendant :
   sur une surface bombée, les doigts courts se replient plus, exactement comme une vraie main épouse un galbe. */
const FCONF = { r: {}, l: {} };                                              // repli lissé par doigt (persistant d'une image à l'autre)
const _fc = { p: new THREE.Vector3(), t: new THREE.Vector3(), n: new THREE.Vector3(), o: {}, q: new THREE.Quaternion() };
const FING_CURL_W = [1.0, 0.85, 0.55];                                       // répartition du repli : la base plie le plus, le bout accompagne
function fingerPoints(set, f, hand, palmN, out) {                            // points à tester : 2e et 3e articulations + pulpe du bout
  const ch = set[f]; let n = 0;
  for (let i = 1; i < ch.length; i++) { wpos(ch[i], out[n].p); out[n].r = 0.0062; n++; }
  const last = ch[ch.length - 1], prev = ch.length > 1 ? ch[ch.length - 2] : hand;
  wpos(last, _fc.p); wpos(prev, _fc.t);
  out[n].p.copy(_fc.p).sub(_fc.t).normalize().multiplyScalar(0.021).add(_fc.p).addScaledVector(palmN, 0.004);   // pulpe : côté paume
  out[n].r = 0.002; n++;                                                     // la pulpe s'écrase : elle peut venir à 2 mm
  return n;
}
function fingerSetCurl(set, f, sg, t, isThumb) {                             // pose le repli t (-0,5..1) sur le doigt ; t négatif = doigt qui se cambre en arrière (dos de la main sur une pente qui monte)
  const ch = set[f];
  for (let i = 0; i < ch.length; i++) {
    if (isThumb) { const c = Math.max(0, t) * [0.5, 0.8, 0.9][i]; ch[i].rotation.x = -c * 0.8; ch[i].rotation.z = sg * c * 0.5; }   // sonde : −x = flexion vers la paume (les 2 mains, n·0,99), z·sg = adduction
    else ch[i].rotation.z = sg * (t >= 0 ? t * FING_CURL_W[i] * FING_ROM[i] : t * 2 * FING_HYP[i]);
  }
  ch[0].updateWorldMatrix(true, true);
}
const _fpts = [{ p: new THREE.Vector3(), r: 0 }, { p: new THREE.Vector3(), r: 0 }, { p: new THREE.Vector3(), r: 0 }, { p: new THREE.Vector3(), r: 0 }];
function fingersToSurface(b, hk, w, dt, dfn) { const t0 = _RT(); try { return _fingersToSurface(b, hk, w, dt, dfn); } finally { _prof(dfn ? 'doigtsObjet' : 'doigts', t0); } }
function _fingersToSurface(b, hk, w, dt, dfn) {   // dfn(p) : distance signée à une AUTRE surface (objet tenu) — sinon la peau
  if (!SURF.ok || window.__noFingers || w < 0.02) return;
  const set = b.hand && b.hand[hk], hand = hk === 'l' ? b.lHand : b.rHand; if (!set || !hand) return;
  if (!dfn) surfUpdate(); surfPropagate(b);                                   // le bras vient d'être corrigé : relire l'espace affiché avant de replier les doigts
  const excl = hk === 'l' ? 1 : 2, sg = hk === 'r' ? -1 : 1, st = FCONF[hk], gap = 0.001, k = Math.min(1, (dt || 0.016) * 9);   // sg : sens du VRAI repli (sonde : +z gauche / −z droite plient vers la paume, amp 63 mm, n·0,98 — l'ancien signe pliait les doigts À L'ENVERS)
  hand.updateWorldMatrix(true, false); if (!rawPalmFrame(b, hk, _fc.t, _fc.n)) return;    // _fc.n = paume dans l'espace affiché
  const F4 = ['Index', 'Middle', 'Ring', 'Little'], DST = dfn || ((p, md = 0.12, o = null) => { const d = surfSigned(p, excl, o, md); return d === null ? null : d + creuxEn(p); });   // la peau telle qu'elle s'affiche (creusee sous la paume)
  const RIG = !dfn && body.handRig && !window.__noFingerRig, NEED = 0.0005;     // sur la peau : la VRAIE peau du doigt (bout compris) reste à 0,5 mm de la peau affichée
  const freeF = (f, t) => {
    fingerSetCurl(set, f, sg, t, false);
    if (RIG) { const r = rigFingerFree(hk, f, set[f], DST, NEED); if (r !== null) return r; }
    const n = fingerPoints(set, f, hand, _fc.n, _fpts);
    for (let i = 0; i < n; i++) { const d = DST(_fpts[i].p); if (d !== null && d < _fpts[i].r + gap) return false; }
    return true;
  };
  // 1. repli COMMUN des quatre doigts (une main épouse d'un seul mouvement), borné à une cambrure discrète (-0,15)
  const freeAll = (t) => { for (const f of F4) if (!freeF(f, t)) return false; return true; };   // au premier doigt bloqué, le repli commun est trop grand (les suivants seront reposés plus bas)
  let g; const _t1 = _RT();
  if (!freeAll(-0.15)) g = -0.15;
  else if (freeAll(0.85)) g = dfn ? 0.85 : 0.3;                            // objet tenu : rien ne bloque → la main se referme (sur la peau : main détendue)
  else g = maxFree(freeAll, -0.15, 0.85, 0.0625, st._gr);
  st._gr = g; _prof('d_groupe', _t1);
  const gc = st._g ?? 0.25; st._g = g < gc ? g : gc + (g - gc) * k;   // (objet aussi, 14f : un doigt qui bute se déplie tout de suite — vu : −16 mm dans le verre pendant qu'il s'incline)   // sur la peau : le repli commun redescend tout de suite quand un doigt bute (sinon la fenêtre de chaque doigt reste trop haute : petit doigt à −19 mm dans le dos, vu)
  // 2. petit ajustement PAR doigt autour du groupe : chacun vient au contact de son côté du galbe
  const _t2 = _RT();
  for (const f of F4) {
    const lo0 = Math.max(-0.15, st._g - 0.08), hi0 = Math.min(1, st._g + 0.3);
    let target;
    if (!freeF(f, lo0)) target = lo0;
    else if (freeF(f, hi0)) target = dfn ? hi0 : Math.min(hi0, st._g + 0.12);   // objet : le doigt libre enveloppe le bord
    else target = maxFree((t) => freeF(f, t), lo0, hi0, 0.012, st[f + 'r']);
    st[f + 'r'] = target;
    if (window.__fdbg) window.__fdbg[hk + f] = [+st._g.toFixed(2), +lo0.toFixed(2), +hi0.toFixed(2), +target.toFixed(2), freeF(f, lo0), freeF(f, hi0)];
    const cur = st[f] ?? st._g, next = target < cur ? target : cur + (target - cur) * k; st[f] = next;   // sur la peau : le doigt BLOQUÉ se déplie tout de suite (la chair le repousse) ; il ne se replie qu'en douceur — un lissage symétrique le laissait 5-6 images DANS la peau quand la main glisse vers un relief (vu : −20 mm)
    // 2 bis. le BOUT vient se poser : si une phalange intermédiaire touche déjà (pli, galbe concave), seules les deux dernières phalanges
    // se fléchissent encore jusqu'au contact de la pulpe — comme une vraie main (vu : majeur sous le sein, pulpe à 6-7 mm)
    const ch2 = set[f]; let dx = 0;
    if (ch2 && ch2.length >= 3 && !window.__noDistal) {
      const tryD = (e) => { fingerSetCurl(set, f, sg, target, false); ch2[1].rotation.z += sg * e; ch2[2].rotation.z += sg * e * 0.8; ch2[0].updateWorldMatrix(true, true);
        if (RIG) { const r = rigFingerFree(hk, f, ch2, DST, NEED); if (r !== null) return r; }
        const n = fingerPoints(set, f, hand, _fc.n, _fpts); for (let i = 0; i < n; i++) { const d = DST(_fpts[i].p); if (d !== null && d < _fpts[i].r + gap) return false; } return true; };
      if (tryD(0)) { if (tryD(0.7)) dx = 0.7; else dx = maxFree(tryD, 0, 0.7, 0.044, st[f + 'Dr']); } st[f + 'Dr'] = dx; }
    const cd = st[f + 'D'] ?? 0, nd = dx < cd ? dx : cd + (dx - cd) * k; st[f + 'D'] = nd;
    fingerSetCurl(set, f, sg, (1 - w) * cur + next * w, false);
    if (ch2 && ch2.length >= 3 && nd > 1e-3) { ch2[1].rotation.z += sg * nd * w; ch2[2].rotation.z += sg * nd * 0.8 * w; ch2[0].updateWorldMatrix(true, true); }
  }
  _prof('d_doigts', _t2); const _t3 = _RT();
  { const ch = set.Thumb;                                                    // 3. pouce : il se soulève juste assez pour sortir du corps, puis se repose
    if (ch && ch.length) {
      const freeT = (t, zz = 0, yy = 0) => {
        ch[0].rotation.x = t; ch[0].rotation.z = sg * zz; ch[0].rotation.y = sg * yy;   // yy : rotation propre de la base (opposition vraie : l'ongle se tourne)   // zz : OPPOSITION (le pouce vient envelopper un galbe qui fuit) for (let i = 1; i < ch.length; i++) { ch[i].rotation.z = sg * 0.15; ch[i].rotation.x = -0.28; }   // phalanges du pouce légèrement fléchies (pouce détendu, pas en baguette)
        ch[0].updateWorldMatrix(true, true);
        if (RIG) { const r = rigFingerFree(hk, 'Thumb', ch, DST, NEED); if (r !== null) return r; }
        const n = fingerPoints(set, 'Thumb', hand, _fc.n, _fpts);
        for (let i = 0; i < n; i++) { const oo = window.__tdbg ? {} : null; const d = dfn ? dfn(_fpts[i].p) : surfClosest(_fpts[i].p, excl, oo, 0.12); if (d !== null && d < _fpts[i].r + gap) { if (window.__tdbg) window.__tdbg.push([+t.toFixed(2), i, +(d * 1000).toFixed(1), surfTriBone(oo.tri), oo.tri]); return false; } }
        return true;
      };
      let target;                                                            // x grand = pouce levé hors du corps ; x petit (négatif) = posé ; on cherche le PLUS POSÉ qui reste libre
      const GG = HGOAL[hk];
      if (dfn) {                                                             // OBJET TENU : recherche en 2D (flexion × opposition) de la pose LIBRE dont la pulpe est la plus près de la surface — le pouce vient en face, comme une vraie pince digitale
        let best = null, bd = 1e9;
        const ev = (x, zz, yy) => { if (!freeT(x, zz, yy)) return; const n = fingerPoints(set, 'Thumb', hand, _fc.n, _fpts), d = dfn(_fpts[n - 1].p); if (d !== null && d < bd) { bd = d; best = [x, zz, yy]; } };
        if ((st.ThumbN = (st.ThumbN || 0) + 1) % 4 === 1 || !st.ThumbB) {         // recherche grossière (1 image sur 4), puis affinage autour du meilleur
          for (let x = 0.4; x >= -0.81; x -= 0.4) for (let zz = 0; zz <= 1.21; zz += 0.4) for (let yy = -0.6; yy <= 0.61; yy += 0.3) ev(x, zz, yy);
        } else best = st.ThumbB, bd = 1e9, ev(best[0], best[1], best[2]);
        if (best) for (const s2 of [0.15, 0.07]) { const c = best.slice(); for (const [i, dv] of [[0, s2], [0, -s2], [1, s2], [1, -s2], [2, s2], [2, -s2]]) { const q = c.slice(); q[i] += dv; ev(q[0], q[1], q[2]); } }
        st.ThumbB = best;
        if (best) { target = best[0]; st.ThumbZt = best[1]; st.ThumbYt = best[2]; } else { target = 0.55; st.ThumbZt = 0; st.ThumbYt = 0; } }
      else if (GG && GG.fd) target = -0.45;                                       // porter : le pouce s'aligne sous la masse avec les doigts (la recherche butait au sillon central, vu : pouce droit levé)
      else if (!freeT(0.55)) target = 0.55;
      else if (freeT(-0.85)) {                                               // posé à fond et toujours en l'air : la surface FUIT sous le pouce (galbe) → il s'oppose jusqu'au contact
        target = -0.6; let lo2 = 0, hi2 = 0.9;
        if (!freeT(-0.6, 0.9)) { for (let it = 0; it < 6; it++) { const m = (lo2 + hi2) / 2; if (freeT(-0.6, m)) lo2 = m; else hi2 = m; } st.ThumbZt = lo2; } else st.ThumbZt = 0.9; }
      else { target = -maxFree((x) => freeT(-x), -0.55, 0.85, 0.022, st.ThumbR !== undefined ? -st.ThumbR : undefined); st.ThumbR = target; }   // le PLUS POSÉ qui reste libre (x petit) : même recherche, axe retourné
      if (!dfn && target !== -0.6) st.ThumbZt = 0;
      const cur = st.ThumbX ?? 0, next = target > cur ? target : cur + (target - cur) * k; st.ThumbX = next;   // pouce bloqué : il se lève tout de suite, se repose en douceur
      const cz = st.ThumbZ ?? 0, nz = cz + ((st.ThumbZt || 0) - cz) * k; st.ThumbZ = nz;
      const cy = st.ThumbY ?? 0, ny = cy + ((dfn ? st.ThumbYt || 0 : 0) - cy) * k; st.ThumbY = ny;
      freeT((1 - w) * cur + next * w, nz * w, ny * w);
      if (dfn && w > 0.99 && !freeT((1 - w) * cur + next * w, nz * w, ny * w)) { st.ThumbZ = st.ThumbZt || 0; st.ThumbY = st.ThumbYt || 0; st.ThumbX = target; freeT(target, st.ThumbZ, st.ThumbY); }   // objet : la pose LISSÉE traversait l'objet (vu : pouce à −19 mm dans la bouteille) → la pose libre trouvée, tout de suite
      if (dfn && ch.length >= 3 && !window.__noThumbD) {                    // PRISE : les deux phalanges du pouce se fléchissent jusqu'à ce que la pulpe touche (mesuré : sans ça, pouce 6-12 mm au-dessus de la chair)
        const bx1 = ch[1].rotation.x, bx2 = ch[2].rotation.x; let be = 0, bd = 1e9;
        for (let e = 0; e <= 0.81; e += 0.1) { ch[1].rotation.x = bx1 - e; ch[2].rotation.x = bx2 - e * 0.8; ch[0].updateWorldMatrix(true, true);
          const n = fingerPoints(set, 'Thumb', hand, _fc.n, _fpts); let ok = true; for (let i = 0; i < n; i++) { const d = dfn(_fpts[i].p); if (d !== null && d < _fpts[i].r + gap) { ok = false; break; } }
          if (!ok) break; const d = dfn(_fpts[n - 1].p); if (d !== null && d < bd) { bd = d; be = e; } }
        const ce = st.ThumbE ?? 0; st.ThumbE = ce + (be - ce) * k;
        ch[1].rotation.x = bx1 - st.ThumbE * w; ch[2].rotation.x = bx2 - st.ThumbE * 0.8 * w; ch[0].updateWorldMatrix(true, true); }
      else st.ThumbE = 0;
    } }
  _prof('d_pouce', _t3);
}
