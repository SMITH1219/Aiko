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
