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
