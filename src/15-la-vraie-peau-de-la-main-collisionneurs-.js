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

/* ═══════════════ TON TOUCHER : la personne touche Aiko (doigt sur l'écran, ou souris) ═══════════════
   Le bouton ✋ change de mode : arrêt → ✋ toucher → 🤏 pincer → arrêt. En mode toucher, glisser SUR son corps la touche
   (glisser à côté fait toujours tourner la caméra). Chaque image : le point de peau sous le doigt (lancer de rayon sur le
   corps de collision exact), la VRAIE vitesse du doigt sur la peau (cm/s), la force (pression de l'écran si l'appareil la
   donne, sinon l'appui qui dure) → le même calcul de ressenti que pour ses propres gestes (fibres CT, loi de Stevens,
   chatouilles), avec adaptation sensorielle (un toucher qui dure ou qui se répète fait moins d'effet), puis ses réactions :
   visage, frisson, rire et retrait, sursaut, tête qui vient au-devant de la caresse, regard. Elle retient ce qu'elle aime
   venant de TOI (life.sens « toi>zone:style ») et peut le dire.
   Les surfaces du bassin sont classées comme territoires corporels génériques ou anatomiques ; aucune région n'est rejetée par une exclusion de catégorie. La précision dépend des repères 3D réellement disponibles. */
const TLIVE = { temp: 31, selfOn: false, mode: 0, act: null, last: null, glance: 0, react: { pla: 0, cha: 0, dou: 0, fri: 0 }, flinch: null, face: null, side: 0, head: 0, spoken: 0, hab: {} };
const _tl = { ray: new THREE.Ray(), v: new THREE.Vector3(), n: new THREE.Vector3(), m3: new THREE.Matrix3(), ndc: new THREE.Vector2(), rc: new THREE.Raycaster() };
const TL_MODES = ['', '✋', '🤏'];
/* repères anatomiques du visage et de la tête (repère de la tête : x vers sa droite, y haut, z avant ; m) — la zone touchée = le repère le plus proche (côtés en miroir) */
const HEAD_MARKS = [['front', [0.0, 0.075, 0.105]], ['front', [0.035, 0.07, 0.095]], ['tempe', [0.058, 0.045, 0.05]], ['oeil', [0.03, 0.025, 0.1]], ['nez', [0.0, 0.0, 0.125]], ['nez', [0.0, 0.03, 0.115]],
  ['joue', [0.05, -0.005, 0.07]], ['joue', [0.045, -0.025, 0.08]], ['levres', [0.0, -0.028, 0.115]], ['levres', [0.015, -0.03, 0.11]], ['menton', [0.0, -0.055, 0.1]], ['menton', [0.0, -0.075, 0.065]],
  ['machoire', [0.055, -0.04, 0.03]], ['machoire', [0.04, -0.055, 0.06]], ['oreille', [0.085, 0.035, 0.0]], ['cou', [0.0, -0.09, 0.045]], ['cou', [0.04, -0.09, 0.02]],
  ['nuque', [0.0, -0.06, -0.08]], ['nuque', [0.035, -0.08, -0.06]], ['cheveux', [0.0, 0.08, -0.09]], ['cheveux', [0.06, 0.06, -0.05]], ['crane', [0.0, 0.13, 0.0]], ['crane', [0.0, 0.11, 0.06]]];
/* le point de peau sous le doigt (coordonnées écran) : { point, normal, tri } ou null */
function tlPick(cx, cy) {
  if (!SURF.ok || !vrm) return null;
  const r = renderer.domElement.getBoundingClientRect();
  _tl.ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  camera.updateMatrixWorld(); _tl.rc.setFromCamera(_tl.ndc, camera);
  SURF.dirty = true; surfUpdate();
  const h = SURF.bvh.raycastFirst(_tl.rc.ray, THREE.DoubleSide, 0, 20); if (!h) return null;
  const o = {}; if (surfClosest(h.point, 0, o, 0.02) === null) return null;   // le triangle (indice d'origine, vérifié pour la recherche de proximité) et sa normale extérieure
  return { point: o.point.clone(), normal: o.normal.clone(), tri: o.tri };
}
/* quelle zone ? os du triangle, puis position et orientation de la peau dans le repère du corps */
function tlZone(hit) {
  const b = bones; if (!b || !b.hips || !b.head) return null;
  bfFrame(b); bfAnchors(b);
  const bone = surfTriBone(hit.tri) || '', p = hit.point, n = hit.normal;
  const rel = _tl.v.copy(p).sub(_bf.anc.hips), lx = rel.dot(_bf.X), ly = rel.dot(_bf.Y), nz = n.dot(_bf.Z), nx = n.dot(_bf.X), ny = n.dot(_bf.Y);
  const side = lx >= 0 ? 1 : -1, inward = -nx * side;                  // inward > 0 : la peau regarde vers la ligne médiane (face interne)
  const nearest = (anchors) => {                                        // la zone d'auteur la plus proche (les deux côtés), parmi celles de ces ancres
    let best = null, bd = 1e9;
    for (const zn in ZONES) { const Z = ZONES[zn]; if (!anchors.includes(Z[0])) continue; const hz = Z[0] === 'head';
      for (const s of (Z[1][0] ? [1, -1] : [1])) {
        const q = new THREE.Vector3().copy(_bf.anc[Z[0]]).addScaledVector(hz ? _bf.hX : _bf.X, Z[1][0] * s).addScaledVector(hz ? _bf.hY : _bf.Y, Z[1][1]).addScaledVector(hz ? _bf.hZ : _bf.Z, Z[1][2]);
        const d = q.distanceTo(p); if (d < bd) { bd = d; best = zn; } } }
    return best; };
  if (/Head|Orbicularis/.test(bone)) {
    const hr = _tl.n.copy(p).sub(_bf.anc.head), hx = hr.dot(_bf.hX), hy = hr.dot(_bf.hY), hz = hr.dot(_bf.hZ); let best = null, bd = 1e9;
    for (const [zn, m] of HEAD_MARKS) for (const sx of (m[0] ? [1, -1] : [1])) { const d = (hx - m[0] * sx) ** 2 + (hy - m[1]) ** 2 + (hz - m[2]) ** 2; if (d < bd) { bd = d; best = zn; } }
    return best || 'peau'; }
  if (/Neck/.test(bone)) return nz > 0.15 ? 'cou' : 'nuque';
  if (/Shoulder$/.test(bone)) return 'epaule';
  if (/Spine2/.test(bone)) {
    const ush = _tl.n.copy(p).sub(_bf.anc.sh).dot(_bf.Y);                 // bas du cou (pondéré au buste) : au-dessus de la ligne des épaules, près de l'axe
    if (ush > -0.02 && Math.abs(lx) < 0.075) return nz < 0 ? 'nuque' : 'cou';
    if (nz < -0.35) return 'dos'; const z = nearest(['sh']); return z === 'bras' ? 'epaule' : (z || 'peau'); }
  if (/Spine1?$/.test(bone)) { if (nz < -0.35) return ly > 0.2 ? 'dos' : 'reins'; if (Math.abs(nx) > 0.65) return 'taille'; return 'ventre'; }
  if (/Hips/.test(bone) && ly > 0.07) { if (nz < -0.35) return 'reins'; if (Math.abs(nx) > 0.6) return 'taille'; return 'ventre'; }
  if (/Hips/.test(bone) && ly > 0.01 && ly <= 0.07 && nz > 0.1 && Math.abs(lx) < 0.09) return 'bas_ventre';   // haut du bassin : c'est la taille (vu : la taille lue comme « hanche »)
  if (/Hips/.test(bone)) {
    // Les points médians du bassin sont des territoires corporels valides, pas des zones interdites.
    // La classification reste clinique/générique : le modèle ne prétend pas identifier chaque structure sous-jacente.
    if (nz < -0.2) return Math.abs(lx) < 0.022 && ly < -0.07 ? 'region_perianale_externe' : 'fesse';
    if (Math.abs(lx) < 0.045 && ly < -0.06) return 'perinee';
    if (Math.abs(nx) > 0.6) return 'hanche';
    if (Math.abs(lx) < 0.06 && ly < -0.005) return 'pubis';                            // mont du pubis (entre la zone de la liste, plus bas, et le ventre) : avant, lu « aine » ou « ventre »
    return ly < -0.01 ? 'aine' : 'ventre'; }
  if (/UpLeg/.test(bone)) { if (inward > 0.45) return 'cuisseint'; return 'cuisse'; }
  if (/(Left|Right)Leg$/.test(bone)) { const kb = side > 0 ? b.rLowLeg : b.lLowLeg; return kb && rawOf(kb).getWorldPosition(new THREE.Vector3()).distanceTo(p) < 0.075 ? 'genou' : 'mollet'; }
  if (/Foot|Toe/.test(bone)) { const sn = side > 0 && FOOTLOC.r ? _bf.soleN : _tl.n.set(0, -1, 0); return n.dot(sn) > 0.45 ? 'plante' : 'pied'; }
  if (/ForeArm/.test(bone)) { const hb = side > 0 ? b.rHand : b.lHand; return hb && hb.getWorldPosition(new THREE.Vector3()).distanceTo(p) < 0.06 ? 'poignet' : 'avantbras'; }
  if (/(^|[^e])Arm$/.test(bone) && !/ForeArm/.test(bone)) { const ab = side > 0 ? b.rArm : b.lArm; const near = ab && ab.getWorldPosition(new THREE.Vector3()).distanceTo(p) < 0.1; return near && (inward > 0.25 || ny < -0.45) ? 'aisselle' : 'bras'; }
  if (/Hand/.test(bone)) return 'main';
  // Tout point de peau non classé reste perceptible sous le territoire générique « peau ».
  return 'peau';
}
/* THERMORÉCEPTION : densité des points de froid/chaud (visage et lèvres très denses, tronc moyen, extrémités moins) ; la peau est à ~33 °C.
   Une main froide fait frissonner (et sursauter au premier contact), une main chaude détend ; on s'y habitue en quelques secondes (adaptation thermique). */
const THERMO = { levres: 1, joue: 0.95, front: 0.9, nez: 0.85, oeil: 0.9, tempe: 0.85, menton: 0.8, machoire: 0.8, oreille: 0.75, cou: 0.85, nuque: 0.8, poitrine: 0.85, soussein: 0.85, ventre: 0.9, pubis: 0.85, taille: 0.8, reins: 0.75, dos: 0.7, aisselle: 0.8, cuisseint: 0.8, aine: 0.8 };
function tlTemp(zone, held) {
  const th = THERMO[zone] ?? 0.6, d = TLIVE.temp - 33, ad = Math.exp(-held / 4);   // ad : adaptation (1 au contact → ~0 après une dizaine de secondes)
  return { fri: d < -4 ? th * Math.min(1, -d / 15) * ad : 0, pla: d > 1 ? th * 0.3 * Math.min(1, d / 5) * ad : 0, choc: d < -9 && held < 0.15 ? th * Math.min(1, -d / 18) : 0 };
}
/* adaptation sensorielle (récepteurs à adaptation rapide : Meissner, Pacini) : un toucher qui dure ou se répète s'émousse ; la douleur, elle, ne s'émousse pas */
function tlHabit(zone, dt, on) {
  const h = TLIVE.hab[zone] || 0;
  TLIVE.hab[zone] = on ? Math.min(1, h + dt * 0.07) : Math.max(0, h - dt * 0.05);
  for (const z in TLIVE.hab) if (z !== zone) TLIVE.hab[z] = Math.max(0, TLIVE.hab[z] - dt * 0.05);
  return TLIVE.hab[zone];
}
function tlModeSet(m) {
  TLIVE.mode = m; const bt = document.getElementById('btn-hand');
  if (bt) { bt.textContent = m ? TL_MODES[m] : '✋'; bt.classList.toggle('on', !!m); bt.setAttribute('aria-pressed', m ? 'true' : 'false'); bt.title = m === 1 ? 'Mode toucher : glisse sur son corps' : m === 2 ? 'Mode pincer : appuie longtemps pour pincer plus fort' : 'Toucher Aiko'; }
  stage.classList.toggle('hand', !!m);
  if (m) showToast(m === 1 ? 'Glisse ton doigt sur elle' : 'Appuie pour pincer');
}
{ const bt = document.getElementById('btn-hand'); if (bt) bt.addEventListener('click', () => tlModeSet((TLIVE.mode + 1) % 3)); }
// les gestes du doigt : en PHASE DE CAPTURE, avant la caméra — si le doigt est sur elle, la caméra ne bouge pas
stage.addEventListener('pointerdown', (e) => {
  if (!TLIVE.mode || TLIVE.act || e.button === 2 || e.shiftKey) return;
  const h = tlPick(e.clientX, e.clientY); if (!h) return;
  const zone = tlZone(h); if (!zone) return;
  e.stopPropagation(); try { stage.setPointerCapture(e.pointerId); } catch (_) {}
  const now = performance.now();
  TLIVE.act = { id: e.pointerId, t0: now, tl: now, p: h.point.clone(), p0: h.point.clone(), n: h.normal.clone(), zone, cx0: e.clientX, cy0: e.clientY, te0: e.timeStamp, travel: 0, v: 0, vpk: 0, still: 0, pr: e.pressure, pt: e.pointerType, pinch: TLIVE.mode === 2, sum: { pla: 0, cha: 0, dou: 0, fri: 0, k: 0 }, pk: { pla: 0, cha: 0, dou: 0, fri: 0 }, style: TLIVE.mode === 2 ? 'pince' : 'pose', bone: surfTriBone(h.tri) };
  TLIVE.glance = 0.8;
}, { capture: true });
/* ZOOM DE CONTACT (4 déc.) : de loin (vue corps entier, caméra à 4,5 m), un doigt qui s'enfonce de 6 mm fait 1 pixel : on ne voyait RIEN du toucher,
   ni le creux, ni la chair qui se referme, ni la marque. Dès que le doigt se pose en mode toucher, la caméra s'approche en ~0,3 s vers le point touché
   (le point reste sous le doigt), à distance intime ; après le lâcher, elle revient à sa vue d'avant si on n'a pas zoomé soi-même entre-temps.
   Réglage : « zoom au toucher oui / non » (aiko.zoomToucher). */
const TL_ZOOM = { on: (() => { try { return localStorage.getItem('aiko.zoomToucher') !== '0'; } catch (_) { return true; } })(), dist: 1.05, avant: null, pose: 0, retour: 0 };
function tlZoomEntrer(cx, cy) {
  if (!TL_ZOOM.on || typeof camZoomVers !== 'function') return;
  clearTimeout(TL_ZOOM.retour);
  if (TL_ZOOM.avant === null && CAM.dist > TL_ZOOM.dist + 0.3) { TL_ZOOM.avant = { dist: CAM.dist, px: CAM.px, py: CAM.py }; if (typeof AUTOCAM !== 'undefined') { AUTOCAM.hold = true; AUTOCAM.saved = null; } }
  if (TL_ZOOM.avant) { camZoomVers(TL_ZOOM.dist, cx, cy); TL_ZOOM.pose = CAM.dist; }
}
const _tz = { v: null };
function tlZoomSuivre(A) {                                                // pendant l'approche : le point touché reste SOUS le doigt (boucle fermée sur la projection réelle)
  if (TL_ZOOM.avant === null || !A.p || typeof camPan !== 'function') return;
  const cx = A.cx ?? A.cx0, cy = A.cy ?? A.cy0; if (cx === undefined) return;
  const v = _tz.v || (_tz.v = new THREE.Vector3()); v.copy(A.p).project(camera);
  const sx = stageRect.left + (v.x + 1) / 2 * stageRect.width, sy = stageRect.top + (1 - v.y) / 2 * stageRect.height;
  const dx = cx - sx, dy = cy - sy; if (Math.abs(dx) + Math.abs(dy) < 1.5) return;
  camPan(dx * 0.5, dy * 0.5, CAMS.dist); camSnap(['px', 'py']); TL_ZOOM.pose = CAM.dist;
}
function tlZoomSortir() {
  if (TL_ZOOM.avant === null) return;
  clearTimeout(TL_ZOOM.retour);
  TL_ZOOM.retour = setTimeout(() => {
    const A = TL_ZOOM.avant; TL_ZOOM.avant = null; if (!A || TLIVE.act) return;
    if (Math.abs(CAM.dist - TL_ZOOM.pose) > 0.08) return;                // l'utilisateur a zoomé lui-même pendant le contact : on respecte sa vue
    CAM.dist = A.dist; CAM.px = A.px; CAM.py = A.py; if (typeof camSnap === 'function') camSnap(['dist', 'px', 'py']);
  }, 1400);
}
stage.addEventListener('pointermove', (e) => {
  const A = TLIVE.act; if (!A || e.pointerId !== A.id) return;
  e.stopPropagation();
  A.cx = e.clientX; A.cy = e.clientY; A.pr = e.pressure; A.mv = true;          // le calcul se fait UNE fois par image (touchLiveUpdate) : un écran tactile envoie 60-120 événements/s
}, { capture: true });
function tlMove(A) {
  A.mv = false;
  const h = tlPick(A.cx, A.cy); if (!h) return;                         // le doigt glisse hors du corps : on garde le dernier point
  const now = performance.now(), dts = Math.max(1e-3, (now - A.tl) / 1000), d = h.point.distanceTo(A.p);
  if (d > 0.04) { A.p.copy(h.point); A.n.copy(h.normal); A.tl = now; const z0 = tlZone(h); if (z0) A.zone = z0; return; }   // SAUT d'une surface à l'autre (bord du corps, bras le long du flanc) : pas une vitesse — on repart de ce point (vu : pic à 176 cm/s)
  const vi = d / dts * 100; A.v += (vi - A.v) * Math.min(1, dts * 10);
  if (window.__tlLog) window.__tlLog.push([+(d * 1000).toFixed(1), +(dts * 1000).toFixed(0), +vi.toFixed(1), +A.v.toFixed(1), A.cx, A.cy]); A.vpk = Math.max(A.vpk, vi); A.travel += d;
  A.p.copy(h.point); A.n.copy(h.normal); A.tl = now; A.bone = surfTriBone(h.tri);
  const z = tlZone(h); if (z) A.zone = z;
}
function tlEnd(e) {
  const A = TLIVE.act; if (!A || (e && e.pointerId !== A.id)) return;
  if (e) e.stopPropagation();
  if (A.mv) tlMove(A);
  const dur = ((e && e.timeStamp > 0 && A.te0 > 0 ? e.timeStamp - A.te0 : performance.now() - A.t0)) / 1000;   // durée RÉELLE du geste (horodatage des événements) : une image lente ne transforme plus une claque en appui
  let style = A.style;
  if (!A.pinch && A.travel < 0.012 && dur < 0.28) style = TL_CLAQUE_ZONES[A.zone] && TLIVE.mode !== 2 ? TL_CLAQUE_ZONES[A.zone] : 'tapote';   // tap bref : sur la fesse ou la joue c'est une claque (4 déc. : « la fessée ne marche pas » — au doigt, un tap restait une simple tape douce), ailleurs une petite tape
  if (style === 'fessee' || style === 'claque') { if (!(A.vpk > 70)) A.vpk = Math.max(A.vpk, 60 + 150 * Math.max(0, 0.28 - dur) / 0.28); }   // force d'un tap : plus il est sec, plus il frappe (≈ 60 à 210 cm/s)
  else if (!A.pinch && A.vpk > 70 && dur < 0.35) style = A.zone === 'fesse' ? 'fessee' : A.zone === 'joue' ? 'claque' : 'tape';   // geste vif et bref : une tape
  if (style === 'tapote' || /fessee|claque|tape/.test(style)) {                                      // événement instantané : ressenti et choc tout de suite
    const F = /fessee|claque|tape/.test(style) ? Math.min(1, 0.35 + A.vpk / 220) : 0.25;
    const s = touchSense(A.zone, style, F);
    tlFeel(s, A, 1, true);
    if (/fessee|claque|tape/.test(style)) {
      TLIVE.flinch = { t: 0, amp: Math.min(1.2, 0.35 + s.douleur + F * 0.4) * (typeof doulSursaut === 'function' ? doulSursaut(A.zone) : 1) };
      const lx = A.p.clone().sub(_bf.anc.hips).dot(_bf.X), pat = A.zone === 'fesse' ? (lx >= 0 ? /^RightButtock/ : /^LeftButtock/) : /poitrine|soussein/.test(A.zone) ? (lx >= 0 ? /^RightBreast/ : /^LeftBreast/) : null;
      if (pat) IMPACT.q.push({ pat, v: A.n.clone().negate().multiplyScalar(0.9 * F) }); try { marqueMainAuPoint(A.p, A.n, F); } catch (_) {} }
    A.sum = { pla: s.plaisir, cha: s.chatouille, dou: s.douleur, fri: s.frisson, k: 1 }; A.pk = { pla: s.plaisir, cha: s.chatouille, dou: s.douleur, fri: s.frisson };
  } else if (!A.pinch) style = A.travel > 0.03 ? (A.v > 18 ? 'frotte' : 'caresse') : 'pose';
  A.style = style;
  tlLearn(A);
  TLIVE.last = A; TLIVE.act = null;
  tlZoomSortir();
}
stage.addEventListener('pointerup', tlEnd, { capture: true });
stage.addEventListener('pointercancel', tlEnd, { capture: true });
/* ce qu'elle ressent à cet instant → cibles de réaction (adaptation appliquée) */
function tlFeel(s, A, k, instant) {
  const R = TLIVE.react, ha = 1 - 0.6 * (TLIVE.hab[A.zone] || 0);
  const t = { pla: s.plaisir * ha, cha: s.chatouille * ha, dou: s.douleur, fri: s.frisson * ha };
  for (const c in t) { R[c] = instant ? Math.max(R[c], t[c]) : R[c] + (t[c] - R[c]) * k; A.pk[c] = Math.max(A.pk[c], t[c]); }
  if (!instant) { A.sum.pla += t.pla; A.sum.cha += t.cha; A.sum.dou += t.dou; A.sum.fri += t.fri; A.sum.k++; }
  TLIVE.side = A.p.clone().sub(_bf.anc.head || _bf.anc.sh).dot(_bf.X) >= 0 ? 1 : -1;
  TLIVE.head = /joue|cou|oreille|nuque|tempe|cheveux|machoire|epaule/.test(A.zone) ? 1 : 0;
  try { if (typeof sensToucher === 'function') sensToucher('toi', A.zone, s, A.p); } catch (_) {}   // A.p : point de contact (mamelon, aréole ou reste du sein)
  lastTouch = { zone: A.zone, style: A.style, by: 'toi', t: Date.now(), plaisir: +t.pla.toFixed(2), douleur: +t.dou.toFixed(2), chatouille: +t.cha.toFixed(2), frisson: +t.fri.toFixed(2), force: s.force, vitesse_cm_s: s.vitesse_cm_s };
}
/* SON propre toucher, en continu : la vraie vitesse de sa main sur sa peau, l'habituation, et la même couche de réactions que pour le tien */
function tlSelfFeel(zone, style, F, v, dt, side) {
  const s = touchSense(zone, style, F, v), ha = 1 - 0.6 * tlHabit(zone, dt, true), R = TLIVE.react, k = Math.min(1, dt * 6);
  try { if (typeof sensToucher === 'function') sensToucher('elle', zone, s); } catch (_) {}
  const t = { pla: s.plaisir * ha, cha: s.chatouille * ha, dou: s.douleur, fri: s.frisson * ha };
  for (const c in t) R[c] += (t[c] - R[c]) * k;
  TLIVE.selfOn = true; TLIVE.side = side; TLIVE.head = /joue|cou|oreille|nuque|tempe|cheveux|machoire/.test(zone) ? 1 : 0;
  return t;
}
/* Creux de contact : la chair s'enfonce sous le doigt ou la paume et forme un bourrelet autour.
   Profondeur d'apres la force : un doigt qui appuie franchement sur un sein s'enfonce de l'ordre du centimetre ;
   la pince, elle, pince plus profond sur une petite surface. Tout passe par deux points envoyes au shader de peau. */
const TL_CLAQUE_ZONES = { fesse: 'fessee', joue: 'claque' };
const CREUX = [{ d: 0, R: 0 }];
const TL_MOU = { poitrine: 1, soussein: 0.9, fesse: 1, ventre: 0.9, cuisse: 0.8, hanche: 0.7, bras: 0.5, mollet: 0.5, cou: 0.4, joue: 0.5, taille: 0.7, dos: 0.4, reins: 0.5, epaule: 0.35, levres: 0.5, pubis: 0.6, aine: 0.6, aisselle: 0.6, pied: 0.2, main: 0.2, avantbras: 0.3, poignet: 0.15, genou: 0.1, tibia: 0.08, coude: 0.1, front: 0.06, crane: 0.05, tempe: 0.08, nez: 0.15, menton: 0.12, machoire: 0.12, oreille: 0.3, oeil: 0.2, nuque: 0.3, cheveux: 0.05 };
function tlMollesse(zone) { return TL_MOU[zone] ?? 0.4; }                                       // 0 = os sous la peau, 1 = chair molle (sein, fesse)
function tlCreux(A, F, dt) {
  const T = window.__TOUCH;
  if (!T) return;
  try { tlSaisie(A, F, dt); } catch (_) {}
  // (4 déc.) mesuré : un creux de 6 mm étalé sur 34 mm de rayon (pente ~10°) était INVISIBLE à l'écran. Ton doigt a la taille d'un doigt (rayon
  // de pulpe ≈ 14 mm), et il s'enfonce selon ce qu'il y a dessous : chair molle jusqu'à 22 mm (sein, fesse, ventre, cuisse), os presque rien.
  const mou = A ? tlMollesse(A.zone) : 0;
  const vise = (A && A.p && A.n ? 1 - 0.55 * mou : 1) * (A && A.p && A.n ? Math.min(0.004 + 0.020 * mou, 0.003 + F * (A.pinch ? 0.030 : 0.024) * (0.3 + 0.7 * mou)) : 0);   // profondeur visee (m)
  const rayon = A && A.pinch ? 0.014 : 0.026;   // (8 déc., Aman : « une sorte de point qui se déforme ») : appui plus large, et sur la chair molle c'est la SAISIE (tlSaisie) qui fait le travail                                                   // pulpe du doigt et chair entraînée autour ; pince : plus serré
  const c = CREUX[0], k = Math.min(1, dt * (vise > c.d ? 11 : 7));                              // s'enfonce vite, revient un peu plus lentement
  c.d += (vise - c.d) * k; c.R += (rayon - c.R) * k;
  if (c.d < 0.0002) { T.uTn.value[0].w = 0; return; }
  if (A && A.p && A.n) { T.uTc.value[0].set(A.p.x, A.p.y, A.p.z, c.d); T.uTn.value[0].set(A.n.x, A.n.y, A.n.z, c.R); }
  else T.uTc.value[0].w = c.d;
}
/* (8 déc.) TA main qui malaxe, tire, pince : la chair COLLE au doigt et le suit (saisie élastique de Kelvin régularisée, 04 emplacement 1),
   au lieu d'un simple point enfoncé. Au-delà de ce que la peau peut suivre, le doigt glisse (le point d'accroche se déplace).
   La pince soulève la peau vers toi. Au lâcher, la chair revient en oscillant (ressort amorti ~3 Hz, comme le rebond mesuré d'un sein). */
const SAISIE = { on: false, rel: new THREE.Vector3(), D: new THREE.Vector3(), V: new THREE.Vector3(), c: new THREE.Vector3(), mou: 0, act: null };
function tlSaisie(A, F, dt) {
  const T = window.__TOUCH; if (!T || !T.uKgD || typeof _bf === 'undefined' || !_bf.anc || !_bf.anc.hips) return; const S = SAISIE, H = _bf.anc.hips;
  const tenu = A && A.p && A.n && !/fessee|claque|tape|tapote/.test(A.style || '') && tlMollesse(A.zone) >= 0.5;
  if (tenu) {
    if (S.act !== A) { S.act = A; S.rel.copy(A.p).sub(H); S.D.set(0, 0, 0); S.V.set(0, 0, 0); S.mou = tlMollesse(A.zone); S.R = null;
      try { const o = {}; if (SURF.ok && SURF.rest && surfClosest(A.p, 0, o, 0.05) !== null) { const I = SURF.idx, R0 = SURF.rest, t = o.tri, w = o.bary; S.R = new THREE.Vector3(); for (let k = 0; k < 3; k++) { const v = I[t * 3 + k]; S.R.x += R0[v * 3] * w.getComponent(k); S.R.y += R0[v * 3 + 1] * w.getComponent(k); S.R.z += R0[v * 3 + 2] * w.getComponent(k); } } } catch (_) { S.R = null; } }   // point de repos (pose de liaison) : la zone saisie est fixée sur SA chair, jamais sur ce qui passe à côté (vu : son visage déformé quand elle s'est penchée)   // accroche : là où le doigt s'est posé
    const anc = S.c.copy(S.rel).add(H), max = 0.015 + 0.035 * S.mou;   // jusqu'à ~5 cm sur un sein, une fesse (mesuré : 7 cm avec ce rayon repliait la peau en un pli net)
    const want = A.p.clone().sub(anc); if (A.pinch) want.addScaledVector(A.n, (0.012 + 0.03 * S.mou) * Math.min(1, F + 0.3));   // pincer = soulever la peau
    if (want.length() > max) { const ex = want.length() - max; want.setLength(max); S.rel.addScaledVector(A.p.clone().sub(anc).normalize(), ex); }   // la peau ne suit plus : le doigt glisse
    S.D.lerp(want, Math.min(1, dt * 14)); S.V.set(0, 0, 0); S.on = true;
  } else if (S.on) {   // lâché : retour élastique amorti
    S.act = null; const k = 355, c = 7; S.V.addScaledVector(S.D, -k * dt).multiplyScalar(Math.max(0, 1 - c * dt)); S.D.addScaledVector(S.V, dt);
    if (S.D.length() < 0.0004 && S.V.length() < 0.01) { S.on = false; T.uKgD.value[1].w = 0; return; } }
  if (!S.on) return; const anc = S.c.copy(S.rel).add(H);
  T.uKgC.value[1].set(anc.x, anc.y, anc.z, A && A.pinch ? 0.035 : 0.05); T.uKgD.value[1].set(S.D.x, S.D.y, S.D.z, 2); if (S.R) T.uKgM.value[1].set(S.R.x, S.R.y, S.R.z, 0.14 + 0.12 * S.mou); else T.uKgM.value[1].set(0, 0, 0, -(0.14 + 0.12 * S.mou));
}
/* chaque image : ressenti continu pendant que le doigt est posé, réactions du corps, regard */
function touchLiveUpdate(dt, b) {
  const A = TLIVE.act, R = TLIVE.react;
  if (A) {
    if (!A.zoomFait && (performance.now() - A.t0) > 250 && A.travel < 0.03) { A.zoomFait = true; tlZoomEntrer(A.cx ?? A.cx0, A.cy ?? A.cy0); }   // appui tenu : on s'approche ; un tap ou une claque garde ta vue
    tlZoomSuivre(A);
    if (A.mv) tlMove(A);
    const held = (performance.now() - A.t0) / 1000;
    if (A.v < 1.5) A.still += dt; else A.still = 0;
    if (performance.now() - A.tl > 90) A.v *= Math.exp(-dt * 8);                 // le doigt ne bouge plus (aucun événement depuis 90 ms) : la vitesse retombe — PAS pendant qu'il glisse (vu : 4 cm/s lus 2,4)
    const prOk = A.pt !== 'mouse' && A.pr > 0 && A.pr !== 0.5 && A.pr !== 1;      // vraie pression mesurée par l'écran (stylet, écrans sensibles)
    let F, style;
    if (A.pinch) { F = Math.min(0.95, 0.3 + held * 0.26); style = 'pince'; }           // pincer : plus on reste, plus c'est fort
    else { F = prOk ? 0.05 + A.pr * 0.75 : Math.min(0.6, 0.14 + Math.max(0, A.still - 0.25) * 0.35); style = A.v > 18 ? 'frotte' : A.v > 0.8 ? 'caresse' : 'pose'; }   // souris / écran sans pression : rester appuyé = appuyer plus fort (0,14 → 0,6 en 1,5 s)
    A.style = style; A.F = F;
    const s = touchSense(A.zone, style, F, A.v);
    const tp = tlTemp(A.zone, held); s.frisson = Math.min(1, s.frisson + tp.fri); s.plaisir = Math.min(1, s.plaisir + tp.pla);   // température de ta main
    if (tp.choc > 0.2 && !A.cold) { A.cold = 1; TLIVE.flinch = { t: 0, amp: 0.25 + 0.4 * tp.choc }; }   // main glacée : petit sursaut au contact
    tlHabit(A.zone, dt, true);
    tlFeel(s, A, Math.min(1, dt * 8), false);
    if (s.douleur > 0.2 && !A.hurt) { A.hurt = 1; TLIVE.flinch = { t: 0, amp: Math.min(1, 0.25 + s.douleur) * (typeof doulSursaut === 'function' ? doulSursaut(A.zone) : 1) }; }   // ça fait mal : sursaut, une fois
    if (/poitrine|soussein|fesse/.test(A.zone) && (style === 'pose' || A.pinch) && F > 0.15) {   // la chair cède sous l'appui (le jig recule, puis revient quand on lâche)
      const lx = A.p.clone().sub(_bf.anc.hips).dot(_bf.X), pat = A.zone === 'fesse' ? (lx >= 0 ? /^RightButtock/ : /^LeftButtock/) : (lx >= 0 ? /^RightBreast/ : /^LeftBreast/);
      IMPACT.q.push({ pat, v: A.n.clone().negate().multiplyScalar(F * dt * 1.6) }); }
    tlCreux(A, F, dt);                                   // creux local sous le doigt + bourrelet autour
  } else if (!TLIVE.selfOn) { tlHabit('', dt, false); for (const c in R) R[c] *= Math.exp(-dt * 1.6); }
  if (!A) tlCreux(null, 0, dt);                          // plus de main : le creux se referme en douceur
  TLIVE.selfOn = false;   // remis à vrai à chaque image où SA main la touche
  // ── réactions du corps (additives, par-dessus sa pose ou son geste en cours)
  const t = performance.now() / 1000, sd = TLIVE.side;
  if (b.chest && R.cha > 0.03) { b.chest.rotation.z += Math.sin(t * 13) * 0.03 * R.cha; b.chest.rotation.y += -sd * 0.14 * R.cha; if (b.spine) b.spine.rotation.x += 0.06 * R.cha; }   // chatouilles : rire qui secoue le buste, retrait du côté touché, buste qui s'enroule
  for (const [sb, sg] of [[b.lSh, 1], [b.rSh, -1]]) if (sb) sb.rotation.z += sg * (0.07 * R.cha + 0.04 * R.fri + Math.sin(t * 21) * 0.012 * R.fri);   // épaules qui remontent (chatouille, frisson qui parcourt)
  if (b.head && TLIVE.head && R.pla > 0.05) { b.head.rotation.z += sd * 0.09 * R.pla; b.head.rotation.x += 0.03 * R.pla; }   // discret : sinon le visage venait se placer sous le doigt (vu)   // elle vient au-devant de la caresse (joue, cou)
  if (b.chest && R.pla > 0.05) b.chest.rotation.x -= 0.04 * R.pla;                // le buste s'ouvre, se détend
  if (TLIVE.flinch) { const f = TLIVE.flinch; f.t += dt; const e = Math.exp(-f.t * 7) * Math.sin(f.t * 24) * f.amp;   // sursaut amorti
    if (b.chest) b.chest.rotation.x += -0.5 * e; if (b.head) b.head.rotation.x += -0.3 * e; if (b.rSh) b.rSh.rotation.z -= 0.25 * e; if (b.lSh) b.lSh.rotation.z += 0.25 * e;
    if (f.t > 1.2) TLIVE.flinch = null; }
  // ── visage
  const dj = typeof doulVisage === 'function' ? doulVisage(A ? A.zone : null, 'toi') : null;   // la douleur jugée (19f) : un mal qui fait du bien détend le visage, un mal qui blesse le crispe
  let fc = R.dou > 0.25 ? ['angry', Math.min(1, 0.3 + R.dou)] : R.cha > 0.3 ? ['happy', Math.min(1, 0.4 + R.cha)] : R.pla > 0.25 ? ['relaxed', Math.min(1, 0.35 + R.pla)] : null;
  if (dj && dj.I > 0.2) fc = dj.classe === 'bien' ? ['relaxed', Math.min(1, 0.35 + 0.6 * dj.I)] : ['angry', Math.min(1, 0.3 + dj.I * (dj.classe === 'blesse' ? 1 : 0.6))];
  if (TLIVE.face && (!fc || fc[0] !== TLIVE.face)) { setExpr(TLIVE.face, 0); TLIVE.face = null; }
  if (fc) { TLIVE.face = fc[0]; setExpr(fc[0], fc[1]); }
  // ── regard : un coup d'œil à l'endroit touché, puis vers toi
  if (TLIVE.glance > 0 && A) { TLIVE.glance -= dt; lookAtTarget.position.copy(camera.worldToLocal(A.p.clone())); }
}
/* retenir et, parfois, le dire */
function tlLearn(A) {
  if (!A.sum.k) return;
  const avg = { plaisir: A.sum.pla / A.sum.k, douleur: Math.max(A.pk.dou, A.sum.dou / A.sum.k), chatouille: A.sum.cha / A.sum.k, frisson: A.sum.fri / A.sum.k };
  if (typeof sensLearn === 'function') sensLearn('toi>' + A.zone, A.style, avg);
  lastTouch = { zone: A.zone, style: A.style, by: 'toi', t: Date.now(), plaisir: +A.pk.pla.toFixed(2), douleur: +A.pk.dou.toFixed(2), chatouille: +A.pk.cha.toFixed(2), frisson: +A.pk.fri.toFixed(2) };
  const dr = typeof doulRessenti === 'function' ? doulRessenti(A.zone, 'toi') : '';
  const peak = Math.max(A.pk.pla, A.pk.cha, A.pk.dou, dr ? 0.3 : 0);
  try { lastUserAt = Date.now(); } catch (_) {}
  if (peak < 0.2 || window.__tlMute || Date.now() - TLIVE.spoken < 6000 || thinking || mouthOn) return;   // réagit à voix haute dès qu'elle ressent quelque chose de net (au plus une phrase toutes les 6 s, et jamais en parlant)
  TLIVE.spoken = Date.now();
  const q = [['plaisir', A.pk.pla], ['douleur', A.pk.dou], ['chatouilles', A.pk.cha], ['frisson', A.pk.fri]].filter((x) => x[1] > 0.25).map((x) => x[0] + ' ' + Math.round(x[1] * 10) + '/10' + (x[0] === 'douleur' && dr ? ' (' + dr + ')' : '')).join(', ') + (dr && A.pk.dou <= 0.25 ? (A.pk.pla > 0.25 || A.pk.cha > 0.25 || A.pk.fri > 0.25 ? ', ' : '') + 'douleur dans le muscle (' + dr + ')' : '');
  (async () => { try { setThinking(true);
    const r = await askClaude('(Ce n\'est pas elle qui parle : elle vient de TE toucher — ' + A.style + ' sur ' + (ZONE_LABEL[A.zone] || A.zone) + ' ; tu as ressenti : ' + q + '. Réagis en UNE phrase courte, à l\'oral, avec ton vrai ressenti — un rire, un soupir, une protestation ou une demande — sans répéter les chiffres.)', () => {}, null, true);
    setThinking(false); if (r && r.reply) sayAsAiko(r); } catch (_) { setThinking(false); } })();
}
const ZONE_LABEL = { cuisseint: 'l\'intérieur de ta cuisse', aine: 'ton aine', pubis: 'ton pubis', perinee: 'ton périnée', soussein: 'le dessous de ton sein', avantbras: 'ton avant-bras', plante: 'la plante de ton pied', dos: 'ton dos', mollet: 'ton mollet' };

document.querySelectorAll('[data-handtemp]').forEach((c) => c.addEventListener('click', () => {   // température de ta main (le ressenti au contact en dépend)
  TLIVE.temp = +c.dataset.handtemp; document.querySelectorAll('[data-handtemp]').forEach((x) => x.classList.toggle('on', x === c)); }));

