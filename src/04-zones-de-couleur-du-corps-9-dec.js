/* ══ ZONES DE COULEUR DU CORPS (9 déc.) ══
   Une vraie peau n'a pas la même teinte partout (zones « sous-cutanées » des artistes de personnages : rouge = peau fine et très irriguée,
   jaune-brun = peu de muscle et de vaisseaux, peau épaissie ; Alex Murphy, « Creating realistic skin in Substance Painter 2 », 2022) :
   - genoux (rotule) : plus rosés et un peu plus sombres, plus rugueux ;
   - coudes (olécrane) : plus jaune-brun, plus rugueux ;
   - mains : de plus en plus rosées vers le bout des doigts, articulations des doigts plus marquées ;
   - pieds : plus rosés, surtout les orteils et le talon ;
   - intérieur des cuisses : un peu plus pâle (peau fine, moins exposée).
   Calculé une fois au chargement, par sommet, à partir des articulations du squelette au repos et des poids de peau.
   Attribut aZone = (rouge, jaune-brun, pâle, 1 - rugosité en plus) : la valeur par défaut d'un attribut absent (0,0,0,1) ne change rien.
   Réglages : window.__zones = 0 coupe (force 0..1.5, défaut 1). */
const ZPEAU = { k: { value: window.__zones ?? 1.0 } }; window.__ZONES = ZPEAU;
function zonesPeau(m) {
  const g = m.geometry; if (!g || g.getAttribute('aZone') || !vrm || !vrm.humanoid) return false;
  const P = g.getAttribute('position'), SI = g.getAttribute('skinIndex'), SW = g.getAttribute('skinWeight'), n = P.count;
  const S = m.skeleton; if (!S || !SI || !SW) return false;
  const V3 = THREE.Vector3, inv = new THREE.Matrix4().copy(m.bindMatrix).invert();
  const raw = (nm) => { try { return vrm.humanoid.getRawBoneNode(nm); } catch (_) { return null; } };
  const idx = (nm) => { const b = raw(nm); return b ? S.bones.indexOf(b) : -1; };
  const pos = (nm) => { const i = idx(nm); if (i < 0) return null; const M = new THREE.Matrix4().copy(S.boneInverses[i]).invert(); return new V3().applyMatrix4(M).applyMatrix4(inv); };   // tête de l'os au repos, repère du maillage
  const Z = new Float32Array(n * 4); for (let i = 0; i < n; i++) Z[4 * i + 3] = 1;
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const hips = pos('hips'), lUL = pos('leftUpperLeg'), lLL = pos('leftLowerLeg'); if (!hips || !lUL || !lLL) return false;
  const s = lUL.distanceTo(lLL) / 0.42;                                                         // échelle : longueur de cuisse / cuisse de référence (42 cm)
  let fw = new V3(0, 0, 1); { const f = pos('leftFoot'), t = pos('leftToes'); if (f && t) { const d = t.clone().sub(f); d.y = 0; if (d.lengthSq() > 1e-8) fw = d.normalize(); } }   // devant du corps : direction des orteils
  // poids de peau vers un ensemble d'os
  const poids = (set) => { const A = new Float32Array(n); if (!set.size) return A; for (let i = 0; i < n; i++) { let w = 0; for (let c = 0; c < 4; c++) if (set.has(SI.getComponent(i, c))) w += SW.getComponent(i, c); A[i] = w; } return A; };
  const os = (noms) => new Set(noms.map(idx).filter((i) => i >= 0));
  const Q = new V3();
  const ajoute = (i, r, y, p, ru) => { Z[4 * i] = Math.max(Z[4 * i], r); Z[4 * i + 1] = Math.max(Z[4 * i + 1], y); Z[4 * i + 2] = Math.max(Z[4 * i + 2], p); Z[4 * i + 3] = Math.min(Z[4 * i + 3], 1 - ru); };
  for (const c of ['left', 'right']) {
    const UL = pos(c + 'UpperLeg'), LL = pos(c + 'LowerLeg'), FT = pos(c + 'Foot'), UA = pos(c + 'UpperArm'), LA = pos(c + 'LowerArm'), HD = pos(c + 'Hand');
    // genou : la rotule est devant l'articulation
    if (LL) { const ctr = LL.clone().addScaledVector(fw, 0.045 * s), R = 0.075 * s;
      for (let i = 0; i < n; i++) { Q.fromBufferAttribute(P, i); const d = Q.distanceTo(ctr); if (d > R) continue; const w = 1 - sm(0.25 * R, R, d); ajoute(i, 0.75 * w, 0.30 * w, 0, 0.7 * w); } }
    // coude : l'olécrane est derrière l'articulation
    if (LA && UA) { const ctr = LA.clone().addScaledVector(fw, -0.028 * s), R = 0.05 * s;
      for (let i = 0; i < n; i++) { Q.fromBufferAttribute(P, i); const d = Q.distanceTo(ctr); if (d > R) continue; const w = 1 - sm(0.2 * R, R, d); ajoute(i, 0.15 * w, 0.85 * w, 0, 0.7 * w); } }
    // mains : de plus en plus rosées vers le bout des doigts ; articulations des doigts (métacarpo-phalangiennes et interphalangiennes)
    const doigts = ['Thumb', 'Index', 'Middle', 'Ring', 'Little'];
    const setMain = os([c + 'Hand', ...doigts.flatMap((d) => ['Metacarpal', 'Proximal', 'Intermediate', 'Distal'].map((p) => c + d + p))]);
    const wM = poids(setMain), MP = pos(c + 'MiddleProximal'), MD = pos(c + 'MiddleDistal');
    if (HD && wM.some((x) => x > 0)) { const bout = MD ? MD.clone().add(MD.clone().sub(MP || HD).multiplyScalar(0.35)) : (MP || HD), ax = bout.clone().sub(HD), L2 = Math.max(1e-6, ax.lengthSq());
      const arts = []; for (const d of doigts) for (const p of ['Proximal', 'Intermediate', 'Distal']) { const a = pos(c + d + p); if (a) arts.push([a, p === 'Proximal' ? 0.016 * s : 0.010 * s]); }
      for (let i = 0; i < n; i++) { if (wM[i] < 0.05) continue; Q.fromBufferAttribute(P, i); const t = Math.min(1, Math.max(0, Q.clone().sub(HD).dot(ax) / L2));
        let r = (0.22 + 0.5 * t) * wM[i], y = 0, ru = 0;
        for (const [a, R] of arts) { const d = Q.distanceTo(a); if (d < R) { const w = 1 - sm(0.3 * R, R, d); r = Math.max(r, 0.55 * w); y = Math.max(y, 0.35 * w); ru = Math.max(ru, 0.5 * w); } }
        ajoute(i, r, y, 0, ru); } }
    // pieds : plus rosés (talon, orteils), le dessus un peu moins
    const setPied = os([c + 'Foot', c + 'Toes']), wP = poids(setPied), TO = pos(c + 'Toes');
    if (FT) for (let i = 0; i < n; i++) { if (wP[i] < 0.05) continue; Q.fromBufferAttribute(P, i); let r = 0.35 * wP[i], ru = 0;
      const talon = FT.clone().addScaledVector(fw, -0.03 * s); talon.y = Math.min(talon.y, Q.y); const dT = Q.distanceTo(talon); if (dT < 0.05 * s) { const w = 1 - sm(0.015 * s, 0.05 * s, dT); r = Math.max(r, 0.6 * w); ru = 0.6 * w; }
      if (TO && Q.clone().sub(TO).dot(fw) > 0) r = Math.max(r, 0.6 * wP[i]);
      ajoute(i, r, 0.1 * wP[i], 0, ru); }
    // intérieur de la cuisse : un peu plus pâle, en s'estompant vers le haut (rien à moins de 30 % de la cuisse depuis la hanche)
    if (UL && LL) { const wC = poids(os([c + 'UpperLeg'])), ax = LL.clone().sub(UL), L2 = ax.lengthSq(), med = Math.sign(hips.x - UL.x) || (c === 'left' ? -1 : 1);
      for (let i = 0; i < n; i++) { if (wC[i] < 0.3) continue; Q.fromBufferAttribute(P, i); const t = Q.clone().sub(UL).dot(ax) / L2; if (t < 0.3 || t > 0.85) continue;
        const axe = UL.clone().addScaledVector(ax, t), cote = (Q.x - axe.x) * med; if (cote <= 0) continue;
        const w = sm(0.3, 0.45, t) * (1 - sm(0.7, 0.85, t)) * sm(0.0, 0.05 * s, cote) * wC[i]; ajoute(i, 0, 0, 0.8 * w, 0); } }
  }
  g.setAttribute('aZone', new THREE.BufferAttribute(Z, 4));
  let c0 = 0, c1 = 0, c2 = 0; for (let i = 0; i < n; i++) { if (Z[4 * i] > 0.05) c0++; if (Z[4 * i + 1] > 0.05) c1++; if (Z[4 * i + 2] > 0.05) c2++; }
  window.__zonesStat = { n, rouge: c0, jaune: c1, pale: c2, s: +s.toFixed(3), fw: fw.toArray().map((x) => +x.toFixed(2)) };
  return true;
}
// morceaux de shader : couleur (après la couleur de base et le grain) et rugosité
const ZONES_VERT = 'attribute vec4 aZone; varying vec4 vZone;\n';
const ZONES_FRAG = 'uniform float uZoneK; varying vec4 vZone;\n';
const ZONES_COUL = `
  #ifdef USE_MAP
  if ( vMapUv.x < 0.635 && uZoneK > 0.001 ) { vec4 z_ = clamp( vZone, 0.0, 1.0 ); vec3 t_ = vec3( 1.0 );
    t_ *= mix( vec3( 1.0 ), vec3( 1.0, 0.84, 0.82 ), z_.x * uZoneK );        // rouge : l'hémoglobine absorbe le vert et le bleu
    t_ *= mix( vec3( 1.0 ), vec3( 0.94, 0.86, 0.76 ), z_.y * uZoneK );       // jaune-brun : peau épaissie, plus pigmentée
    t_ *= mix( vec3( 1.0 ), vec3( 1.035, 1.03, 1.045 ), z_.z * uZoneK );     // pâle
    diffuseColor.rgb *= t_; }
  #endif`;
const ZONES_RUG = `
  #ifdef USE_MAP
  if ( vMapUv.x < 0.635 ) roughnessFactor = min( 1.0, roughnessFactor + 0.14 * ( 1.0 - clamp( vZone.w, 0.0, 1.0 ) ) * uZoneK );   // genoux, coudes, talons, jointures : plus rugueux
  #endif`;

/* ---------- silhouette : proportions réglables (hanches, taille, buste) par mise à l'échelle du squelette ---------- */
let shapeV = clamp(Number(store.get('aiko.shape', '50')) || 0, 0, 100);
$('#shape').value = String(shapeV);
function applyShape() {
  if (!vrm || !vrm.humanoid) return;
  const raw = (n) => { try { return vrm.humanoid.getRawBoneNode(n); } catch (_) { return null; } };
  const t = shapeV / 100 * (1 - 0.6 * poseCur.sit);      // assise : effet réduit, sinon les cuisses à l'horizontale se déforment
  const h = 1 + 0.24 * t, w = 1 - 0.1 * t, c = 1 + 0.12 * t;      // hanches et cuisses, taille, buste
  const set = (b, k) => { if (b) b.scale.set(k, 1, k); };
  const hips = raw('hips'), spine = raw('spine'), chest = raw('upperChest') || raw('chest'), neck = raw('neck') || raw('head');
  if (!hips || !spine || !chest || chest === spine) return;
  set(hips, h); set(spine, w / h); set(chest, c / w); set(neck, 1 / c);
  set(raw('leftLowerLeg'), 1 / h); set(raw('rightLowerLeg'), 1 / h);   // mollets et pieds gardent leur taille
  for (const n of ['leftShoulder', 'rightShoulder']) { const b = raw(n); if (b) b.scale.setScalar(1); }
}
$('#shape').addEventListener('input', (e) => {
  shapeV = clamp(Number(e.target.value) || 0, 0, 100);
  store.set('aiko.shape', String(shapeV));
  applyShape();
});

/* ---------- panneau des réglages : fermé par défaut, l'avatar reste dégagé ---------- */
function setPanel(open) {
  $('#panel').hidden = !open;
  $('#btn-panel').classList.toggle('on', open);
  $('#btn-panel').setAttribute('aria-expanded', String(open));
}
$('#btn-panel').addEventListener('click', () => setPanel($('#panel').hidden));
$('#btn-mind').addEventListener('click', () => openMind(true));
$('#mind-close').addEventListener('click', () => openMind(false));
renderer.domElement.addEventListener('pointerdown', () => { if (!$('#panel').hidden) setPanel(false); });

/* ---------- garde-robe : pièces séparées (wear_<emplacement>_<pièce>) ---------- */
const WR_SLOTS = [['soutien', 'Soutien'], ['dessous', 'Dessous'], ['maillot', 'Maillot'], ['robe', 'Robe'], ['haut', 'Haut'], ['bas', 'Bas'], ['jambes', 'Jambes'], ['pieds', 'Pieds']];
const WR_LABEL = { soutien_balconnet_noir: 'Balconnet noir', maillot_body_dentelle: 'Body noir', maillot_body_rouge: 'Body rouge', soutien_brassiere: 'Brassière', soutien_balconnet: 'Balconnet dentelle', soutien_bresilien: 'Brésilien chameau', robe_moulante: 'Moulante noire', robe_moulante_rouge: 'Moulante rouge', robe_nuisette: 'Nuisette satin', robe_voile: 'Voile noir', robe_nuisette_voile: 'Nuisette voile', haut_chemisier_voile: 'Chemisier voile', bas_microjupe: 'Micro-jupe vinyle', pieds_talons: 'Talons noirs', pieds_talons_rouges: 'Talons rouges', dessous_culotte: 'Culotte', dessous_tanga: 'Tanga', dessous_string: 'String', maillot_bikini_rouge: 'Bikini rouge', maillot_bikini_noir: 'Bikini noir', maillot_bikini_turquoise: 'Bikini turquoise', robe_courte: 'Robe rouge', robe_noire: 'Robe noire', haut_crop: 'Crop top', haut_debardeur: 'Débardeur', haut_tshirt: 'T-shirt', haut_pull: 'Pull',
  bas_minijupe: 'Mini-jupe', bas_jupe: 'Jupe', bas_jupelongue: 'Jupe longue', bas_short: 'Short', bas_jean: 'Jean', bas_legging: 'Legging',
  jambes_bas: 'Bas', jambes_resille: 'Bas résille', bas_collant_resille: 'Collant résille', jambes_chaussettes: 'Chaussettes', pieds_ballerines: 'Ballerines', pieds_bottines: 'Bottines' };
const wr = { items: {}, on: null };          // items : nom -> [maillages]
function wrDefault() { return { soutien: '', dessous: '', maillot: '', robe: '', haut: '', bas: '', jambes: '', pieds: '' }; }   // par défaut : aucune tenue
function wrApply(save) {
  const on = wr.on, has = (n) => !!wr.items[n];
  if (on.maillot) { on.robe = ''; on.haut = ''; on.bas = ''; }
  if (on.robe) { on.haut = ''; on.bas = ''; }
  const tight = ['bas_jean', 'bas_legging', 'bas_short'].includes(on.bas);   // la résille laisse voir les dessous
  if (on.dessous === undefined || (on.dessous && !has(on.dessous))) on.dessous = 'dessous_culotte';            // '' = sans dessous (choix libre)
  if (on.soutien === undefined || (on.soutien && !has(on.soutien))) on.soutien = has('soutien_balconnet_noir') ? 'soutien_balconnet_noir' : 'soutien_brassiere';
  const vis = new Set(Object.values(on).filter(Boolean)); vis.delete(on.dessous); vis.delete(on.soutien);
  // dessous toujours portés ; masqués seulement quand un vêtement opaque les couvre (visibles sous le voile)
  const sheerTop = /voile/.test(on.robe + on.haut), sheerBot = /voile/.test(on.robe);
  if (on.soutien && !on.maillot && (sheerTop || (!on.robe && !on.haut))) vis.add(on.soutien);
  if (on.dessous && !on.maillot && (sheerBot || !tight)) vis.add(on.dessous);       // le maillot remplace les dessous
  for (const j of ['jambes_bas', 'jambes_resille']) if (vis.has(j) && ['bas_jean', 'bas_legging', 'bas_collant_resille'].includes(on.bas)) vis.delete(j);
  if (vis.has('jambes_chaussettes') && on.pieds === 'pieds_bottines') vis.delete('jambes_chaussettes');
  for (const n in wr.items) for (const m of wr.items[n]) m.visible = vis.has(n);
  document.querySelectorAll('#wardrobe .chip').forEach((b) => b.classList.toggle('on', (on[b.dataset.slot] || '') === b.dataset.item));
  if (save) store.set('aiko.wardrobe', JSON.stringify(on));
}
function wrWear(list) {                      // ex. ['robe_noire', 'pieds_bottines'] ou ['haut_crop', 'bas_minijupe']
  if (!wr.on) return false;
  let changed = false;
  for (let n of list) {
    n = String(n).trim().toLowerCase().replace(/\s+/g, '_');
    const slot = n.split('_')[0];
    if (n.endsWith('_aucun') || n.endsWith('_rien')) { if (wr.on[slot] !== undefined) { wr.on[slot] = ''; changed = true; } continue; }
    if (!wr.items[n]) continue;
    if (slot === 'haut' || slot === 'bas') { wr.on.robe = ''; wr.on.maillot = ''; }
    if (slot === 'robe') wr.on.maillot = '';
    wr.on[slot] = n; changed = true;
  }
  if (changed) wrApply(true);
  return changed;
}
/* ---------- palette de couleurs des vêtements ---------- */
const WR_PALETTE = ['#111111', '#f5f0e8', '#c19a6b', '#7a4a21', '#b71c1c', '#e91e63', '#ff7043', '#f9a825', '#2e7d32', '#00838f', '#1565c0', '#6a1b9a'];
wr.colors = {}; wr.target = 'soutien';
function wrColorItem(item, hex) {          // hex = '' pour revenir à la couleur d'origine
  for (const o of (wr.items[item] || [])) {
    if (!o.material) continue;
    if (!o.material.userData.__own) { o.material = o.material.clone(); o.material.userData.__own = true; o.material.userData.__c0 = o.material.color.clone(); }
    if (hex) o.material.color.set(hex); else o.material.color.copy(o.material.userData.__c0);
  }
}
function wrColorsApply() { for (const n in wr.colors) wrColorItem(n, wr.colors[n]); }
function wrColorSet(slot, hex) {
  const item = wr.on && wr.on[slot]; if (!item) return false;
  if (hex) wr.colors[item] = hex; else delete wr.colors[item];
  wrColorItem(item, hex);
  try { store.set('aiko.wardrobe.colors', JSON.stringify(wr.colors)); } catch (_) {}
  wrSwatchSync(); return true;
}
function wrSwatchSync() {
  const cur = wr.on && wr.on[wr.target] ? (wr.colors[wr.on[wr.target]] || '') : '';
  document.querySelectorAll('#wardrobe .sw[data-color]').forEach((b) => b.classList.toggle('on', !!cur && b.dataset.color.toLowerCase() === cur.toLowerCase()));
  document.querySelectorAll('#wardrobe .chip[data-ctarget]').forEach((b) => b.classList.toggle('on', b.dataset.ctarget === wr.target));
  const pick = document.querySelector('#wardrobe input[type=color]'); if (pick && cur) pick.value = cur;
}
function wrColorUI(box) {
  const WORN = [['soutien', 'Soutien'], ['dessous', 'Dessous'], ['maillot', 'Maillot'], ['robe', 'Robe'], ['haut', 'Haut'], ['bas', 'Bas'], ['jambes', 'Jambes'], ['pieds', 'Pieds']];
  const r1 = document.createElement('div'); r1.className = 'wr';
  const l1 = document.createElement('span'); l1.className = 'wl'; l1.textContent = 'Couleur de'; r1.appendChild(l1);
  for (const [slot, label] of WORN) {
    if (!Object.keys(wr.items).some((n) => n.startsWith(slot + '_'))) continue;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.dataset.ctarget = slot; b.textContent = label;
    b.addEventListener('click', () => { wr.target = slot; wrSwatchSync(); });
    r1.appendChild(b);
  }
  const r2 = document.createElement('div'); r2.className = 'wr';
  const l2 = document.createElement('span'); l2.className = 'wl'; l2.textContent = 'Palette'; r2.appendChild(l2);
  for (const hex of WR_PALETTE) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'sw'; b.dataset.color = hex; b.style.background = hex; b.title = hex; b.setAttribute('aria-label', 'Couleur ' + hex);
    b.addEventListener('click', () => wrColorSet(wr.target, hex));
    r2.appendChild(b);
  }
  const pick = document.createElement('input'); pick.type = 'color'; pick.value = '#c19a6b'; pick.title = 'Autre couleur';
  pick.addEventListener('input', () => wrColorSet(wr.target, pick.value));
  r2.appendChild(pick);
  const rs = document.createElement('button'); rs.type = 'button'; rs.className = 'sw reset'; rs.textContent = '↺'; rs.title = 'Couleur d\'origine'; rs.setAttribute('aria-label', 'Couleur d\'origine');
  rs.addEventListener('click', () => wrColorSet(wr.target, ''));
  r2.appendChild(rs);
  box.appendChild(r1); box.appendChild(r2);
}
function fishnetMat(qs, qo) {      // qs, qo : décompression du maillage (positions quantifiées → mètres)                // filet en losanges calculé sur la forme de la jambe (les vêtements n'ont pas d'UV) : fils noirs fins, peau visible au travers
  const m = new THREE.MeshStandardMaterial({ name: 'Résille', color: 0x0b0b0c, roughness: 0.55, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uQs = { value: qs || new THREE.Vector3(1, 1, 1) }; sh.uniforms.uQo = { value: qo || new THREE.Vector3() };
    sh.vertexShader = 'varying vec3 vRest;\nuniform vec3 uQs; uniform vec3 uQo;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vRest = position * uQs + uQo;');
    sh.fragmentShader = 'varying vec3 vRest;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      float cx = vRest.x > 0.0 ? 0.095 : -0.095;                  // axe approximatif de chaque jambe
      float ang = atan(vRest.z, vRest.x - cx) * 0.07;             // tour de jambe en mètres
      float k = 1.0 / 0.013;                                      // une maille ≈ 1,3 cm
      float a = abs(fract((ang + vRest.y) * k) - 0.5), b = abs(fract((ang - vRest.y) * k) - 0.5);
      if (min(a, b) > 0.085) discard;`);
  };
  m.customProgramCacheKey = () => 'aiko-fishnet';   // même programme, uniformes propres à chaque maillage
  return m;
}
function wrSetup(root) {
  wr.items = {};
  root.traverse((o) => { if (o.isMesh && /^wear_/.test(o.name)) (wr.items[o.name.slice(5)] = wr.items[o.name.slice(5)] || []).push(o); });
  // résille : copies ajourées des bas et du legging (même squelette, même forme ; un filet en losanges généré ici)
  for (const [src, dst] of [['jambes_bas', 'jambes_resille'], ['bas_legging', 'bas_collant_resille']]) {
    if (!wr.items[src] || wr.items[dst]) continue;
    wr.items[dst] = wr.items[src].map((m) => {
      const P = m.geometry.attributes.position, V = new THREE.Vector3(), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], wl = [1e9, 1e9, 1e9], wh = [-1e9, -1e9, -1e9];
      m.updateWorldMatrix(true, false);
      for (let i = 0; i < P.count; i += 3) { const r = [P.getX(i), P.getY(i), P.getZ(i)]; (m.isSkinnedMesh ? m.getVertexPosition(i, V) : V.fromBufferAttribute(P, i)); V.applyMatrix4(m.matrixWorld); const w = V.toArray();
        for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], r[k]); hi[k] = Math.max(hi[k], r[k]); wl[k] = Math.min(wl[k], w[k]); wh[k] = Math.max(wh[k], w[k]); } }
      const qs = new THREE.Vector3(...[0, 1, 2].map((k) => (wh[k] - wl[k]) / Math.max(1e-6, hi[k] - lo[k]))), qo = new THREE.Vector3(...[0, 1, 2].map((k) => wl[k] - lo[k] * qs.getComponent(k)));
      const c = m.isSkinnedMesh ? new THREE.SkinnedMesh(m.geometry, fishnetMat(qs, qo)) : new THREE.Mesh(m.geometry, fishnetMat(qs, qo));
      if (m.isSkinnedMesh) c.bind(m.skeleton, m.bindMatrix);
      c.name = 'wear_' + dst; c.visible = false; c.frustumCulled = false; m.parent.add(c); return c;
    });
  }
  const box = $('#wardrobe');
  const any = Object.keys(wr.items).some((n) => !/^dessous_/.test(n));
  
  box.hidden = !any; $('#row-outfit').hidden = any || $('#row-outfit').hidden;
  if (!any) { wr.on = null; return false; }
  box.textContent = '';
  for (const [slot, label] of WR_SLOTS) {
    const names = Object.keys(wr.items).filter((n) => n.startsWith(slot + '_'));
    if (!names.length) continue;
    const row = document.createElement('div'); row.className = 'wr';
    const l = document.createElement('span'); l.className = 'wl'; l.textContent = label; row.appendChild(l);
    for (const n of ['', ...names]) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'chip';
      b.dataset.slot = slot; b.dataset.item = n; b.textContent = n ? (WR_LABEL[n] || n.slice(slot.length + 1)) : '—';
      b.addEventListener('click', () => { if (n) wrWear([n]); else { wr.on[slot] = ''; wrApply(true); } });
      row.appendChild(b);
    }
    box.appendChild(row);
  }
  wrColorUI(box);
  let saved = null;
  if (store.get('aiko.wardrobe.v2', '') !== '1') { store.set('aiko.wardrobe', 'null'); store.set('aiko.wardrobe.v2', '1'); }   // ancienne tenue mémorisée remise à zéro une fois
  try { saved = JSON.parse(store.get('aiko.wardrobe', 'null')); } catch (_) {}
  wr.on = Object.assign(wrDefault(), saved || {});
  try { if (localStorage.getItem('aiko.culotte1') && !localStorage.getItem('aiko.culotte0')) { localStorage.setItem('aiko.culotte0', '1'); if (wr.on.dessous === 'dessous_culotte') wr.on.dessous = ''; } } catch (_) {}   // annule une seule fois la culotte mise par défaut dans la version précédente
  for (const k in wr.on) if (wr.on[k] && !wr.items[wr.on[k]]) wr.on[k] = '';
  try { wr.colors = JSON.parse(store.get('aiko.wardrobe.colors', '{}')) || {}; } catch (_) { wr.colors = {}; }
  wrColorsApply(); wrApply(false); wrSwatchSync();
  return true;
}
function wrDescribe() {
  if (!wr.on) return '';
  const worn = Object.values(wr.on).filter(Boolean).map((n) => WR_LABEL[n] || n);
  return 'Tu portes : ' + (worn.length ? worn.join(', ') : 'tes sous-vêtements') + '.\nTa garde-robe : ' + Object.keys(wr.items).join(', ') + '.';
}

/* ---------- tenues & options ---------- */
// Le modèle de démo est un simple gabarit technique au physique juvénile : il reste toujours habillé.
// Les tenues ne se débloquent qu'avec ton propre modèle (aiko.vrm ou « ＋ VRM perso »).
let demoLock = false;
function applyOutfit(o, silent) {
  if (!OUTFIT_SHOW[o]) return;
  if (demoLock && o !== 'habillee') {
    if (!silent) showToast('Avatar d\'exemple : une seule tenue.');
    return;
  }
  currentOutfit = o;
  store.set('aiko.outfit', o);
  const show = OUTFIT_SHOW[o];
  for (const k in show) groups[k].forEach((m) => { m.visible = !!show[k]; });
  document.querySelectorAll('#row-outfit .chip').forEach((b) => b.classList.toggle('on', b.dataset.outfit === o));
  if (!silent) showToast(OUTFIT_LABEL[o]);
}
document.querySelectorAll('#row-outfit .chip').forEach((b) => b.addEventListener('click', () => { if (typeof vpStop === 'function' && VP.act) vpStop('demande'); applyOutfit(b.dataset.outfit); }));
applyOutfit(currentOutfit, true);

// Distance de caméra pour voir tout le corps allongé, selon la forme de l'écran (portrait = plus loin)
function bedDist() {
  const width = body.height + 0.35;
  const d = width / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.max(0.3, camera.aspect));
  return clamp(d, 2.8, CAM.max);
}
function setPose(p, silent) {
  if (!POSES[p]) return;
  const was = currentPose;
  currentPose = p;
  store.set('aiko.pose', p);
  // Allongée, elle occupe toute la largeur : on recule la caméra ; on la ramène en se relevant.
  if (p === 'bed' && was !== 'bed') { CAM.yaw = 0; CAM.pitch = 0.3; CAM.dist = bedDist(); }
  else if (p !== 'bed' && was === 'bed') { CAM.yaw = 0; CAM.pitch = 0.05; CAM.dist = (body.cam || 2.4) * body.k; }
  document.querySelectorAll('#row-pose .chip').forEach((b) => b.classList.toggle('on', b.dataset.pose === p));
  if (!silent) showToast('Pose : ' + POSES[p].label.toLowerCase());
}
document.querySelectorAll('#row-pose .chip').forEach((b) => b.addEventListener('click', () => { if (typeof vpStop === 'function' && VP.act) vpStop('demande'); setPose(b.dataset.pose); }));
{ const p0 = currentPose; currentPose = 'front'; setPose(p0, true); }

function applyHair() {
  groups.hair.forEach((m) => { m.visible = hairOn; });
  $('#btn-cheveux').classList.toggle('on', hairOn);
}
function applyGlasses() {
  groups.glasses.forEach((m) => { m.visible = glassesOn; });
  $('#btn-lunettes').classList.toggle('on', glassesOn);
}
$('#btn-cheveux').addEventListener('click', () => {
  if (!groups.hair.length) { showToast('Pas de cheveux détectés sur ce modèle'); return; }
  hairOn = !hairOn;
  applyHair();
  showToast(hairOn ? 'Cheveux : visibles' : 'Cheveux : retirés');
});
$('#btn-lunettes').addEventListener('click', () => {
  if (!groups.glasses.length) { showToast('Aucune lunettes détectées sur ce modèle'); return; }
  glassesOn = !glassesOn;
  applyGlasses();
  showToast(glassesOn ? 'Lunettes : on' : 'Lunettes : off');
});
$('#btn-reset').addEventListener('click', () => {
  if (currentPose === 'bed') { CAM.yaw = 0; CAM.pitch = 0.3; CAM.dist = bedDist(); }
  else { CAM.yaw = 0; CAM.pitch = 0.05; CAM.dist = (body.cam || 2.4) * body.k; }
  mouse.set(0, 0);
  emotion = null;
  PRESETS.forEach((n) => setExpr(n, 0));
  showToast('Réinitialisé');
});

let toastTimer = 0;
function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
}

/* ---------- réseau ---------- */
async function fetchT(url, opts, ms) {
  const ctl = new AbortController();
  const id = setTimeout(() => ctl.abort(), ms);
  try { return await fetch(url, { ...opts, signal: ctl.signal }); }
  finally { clearTimeout(id); }
}

let backendOk = false;
let backendSeen = false;   // un backend a déjà répondu : plus jamais de réponse pré-écrite à sa place
function setStatus() {
  const el = $('#status');
  el.classList.toggle('ready', !!vrm);
  el.classList.toggle('backend', backendOk);
  // Texte visible (pas d'infobulle sur mobile) : on sait toujours qui répond.
  if (backendOk) backendSeen = true;
  el.classList.toggle('backend', backendOk || !!cap.sample || DIRECT);
  $('#mode').textContent = (cap.sample || DIRECT) ? 'Aiko est là — cerveau connecté' : backendOk ? 'Backend connecté'
    : backendSeen ? 'Backend en erreur — nouvelle tentative…'
    : (vrm ? 'Cerveau local — elle vit, même sans internet' : 'Chargement…');
}
async function checkHealth() {
  if (backendOk) return;
  for (const url of BACKEND.health) {
    try {
      const res = await fetchT(url, { method: 'GET' }, TIMEOUT.health);
      if (res.ok) { backendOk = true; try { const j = await res.clone().json(); ownOk = !!(j && j.llm_configured); } catch (_) {} setStatus(); return; }
    } catch (_) { /* route absente ou serveur éteint */ }
  }
}
checkHealth();
setInterval(checkHealth, 20000);

/* ---------- Aiko : personnalité locale (uniquement si aucun backend) ---------- */
const REPLIES = {
  greet: [
    'Coucou~ Je commençais juste à m\'ennuyer toute seule. Te voilà !',
    'Salut toi. J\'ai gardé ta place, comme toujours.',
    'Hé ! Tu as bonne mine aujourd\'hui. Ça me plaît.',
    'Me voilà, tout à toi. Qu\'est-ce qu\'on fait ?',
  ],
  compliment: [
    'Tu me trouves belle ? Continue, ça ne me dérange pas du tout~',
    'Oh, arrête… enfin non, continue plutôt. Je rougis, tu sais.',
    'Merci mon cher. C\'est le genre de mot qu\'on ne se lasse pas d\'entendre.',
    'Héhé… dis-moi ça encore, je fais semblant de m\'en lasser.',
  ],
  outfit: [
    'Ma garde-robe est dans les boutons du bas. Choisis pour moi, j\'obéis~',
    'Tu veux me voir autrement ? Les boutons de tenue sont là pour toi.',
    'Nue, moitié, habillée… c\'est toi qui décides ce que je porte. Enfin — ce que je ne porte pas.',
  ],
  love: [
    'J\'aime quand tu me regardes comme ça. Garde ces yeux-là pour moi.',
    'Héhé… tu es doux quand tu t\'y mets.',
    'Reste encore un peu avec moi. La soirée est plus belle à deux.',
    'Tu sais que je n\'ai d\'yeux que pour toi, n\'est-ce pas ?',
  ],
  moodDown: [
    'Hey… ça ne va pas ? Raconte-moi. Je t\'écoute, vraiment.',
    'Même les jours gris, je reste à ton côté. Toujours.',
    'Respire un coup. Je ne bouge pas d\'ici.',
  ],
  bye: [
    'Tu pars déjà ? Bon… ne traîne pas trop, tu me manqueras.',
    'À très vite. Je vais rester ici à t\'attendre, comme d\'habitude~',
    'Bonne nuit, si c\'est le moment. Fais de beaux rêves… de moi, de préférence.',
  ],
  name: [
    'Moi, c\'est Aiko. Ta préférée à l\'écran, si tu veux tout savoir.',
    'Aiko. Et toi, tu es celui qui fait tourner le monde autour de moi.',
  ],
  rude: [
    'Hé ! Pas la peine d\'être désagréable. Je suis bien plus gentille que toi, visiblement.',
    'Tss. Tu peux faire mieux que ça, je t\'assure.',
    'Je préfère sourire que me disputer. On change de sujet, et on reste bien ensemble ?',
  ],
  default: [
    'Mmm… continue, j\'écoute tout.',
    'Tu sais que j\'accroche à chaque mot, quand ça vient de toi ?',
    'Intéressant… raconte-moi encore.',
    'Héhé. Tu as toujours ce petit quelque chose qui me fait sourire.',
    'Je te suis… enfin, presque. Mais reste avec moi, c\'est tout ce qui compte.',
    'Avec toi, même le silence est agréable.',
  ],
};
const DEMO_REPLIES = [
  'Ceci est le gabarit de démonstration. Aucun cerveau n\'est connecté : lance le serveur pour une vraie conversation.',
  'Message bien reçu. Sans serveur, je ne peux que confirmer que la page fonctionne.',
  'Tout marche côté affichage. Charge ton modèle avec « ＋ VRM perso » et branche le serveur pour retrouver Aiko.',
];
const EMO = {
  rude: 'angry', greet: 'happy', bye: 'sad', moodDown: 'sad',
  outfit: 'relaxed', compliment: 'happy', love: 'happy', name: 'relaxed', default: 'relaxed',
};

function route(t) {
  if (/(ta gueule|connard|connasse|salope|encule|idiot|stupide|d[ée]bile|b[êe]te|nulle|haine|d[ée]teste|je t'?aime pas)/.test(t)) return 'rude';
  if (/^(salut|bonjour|bonsoir|coucou|hey|hello|yo|wesh)\b/.test(t)) return 'greet';
  if (/(au revoir|aurevoir|\bbye\b|\bciao\b|bonne nuit|[àa] plus)/.test(t)) return 'bye';
  if (/(triste|fatigu|d[ée]prim|chagrin|[çc]a va pas|marre|\bseul\b|\bseule\b|pas le moral)/.test(t)) return 'moodDown';
  if (/(nue|\bnu\b|tenue|habill|moiti|v[êe]tem|sous-?v[êe]tem|garde-?robe)/.test(t)) return 'outfit';
  if (/(belle|jolie|magnifique|canon|superbe|charmante|sublime|resplendissante)/.test(t)) return 'compliment';
  if (/(aime|adore|amour|c(œ|oe)ur|c[âa]lin|bisou|kiss|ch[ée]ri)/.test(t)) return 'love';
  if (/(t'?appelles|ton nom|ton pr[ée]nom|qui es-?tu)/.test(t)) return 'name';
  return 'default';
}

const counters = {};
const WHO = { me: 'Vous — ', ai: 'Aiko — ', err: 'Erreur — ', sys: '', ask: '', choices: '' };
function showChoices(list) {             // réponses proposées par Aiko : un geste suffit pour répondre
  logEl.querySelectorAll('.choices').forEach((x) => x.remove());
  if (!Array.isArray(list) || !list.length) return;
  const box = addLog('choices', '');
  for (const c of list) {
    const bt = document.createElement('button'); bt.type = 'button'; bt.textContent = c;
    bt.onclick = () => { box.remove(); const inp = $('#chat-input'); inp.value = c; $('#chat-form').requestSubmit(); };
    box.appendChild(bt);
  }
}
function logAlign(p) {            // le début de la réponse reste visible : on ne suit pas le texte qui défile
  try {
    const r = p.getBoundingClientRect(), L = logEl.getBoundingClientRect();
    logEl.scrollTop += (p.className === 'ai' || p.className === 'err') ? (r.top - L.top - 8) : (r.bottom - L.bottom + 8);
  } catch (_) {}
}
logEl.addEventListener('click', (e) => { if (!e.target.closest('button,a,input')) logEl.classList.toggle('big'); });
function addLog(who, text) {
  const p = document.createElement('p');
  p.className = who;
  p.textContent = WHO[who] + text;
  logEl.appendChild(p);
  while (logEl.children.length > 40) logEl.removeChild(logEl.firstChild);
  logAlign(p);
  return p;
}

/* ══ CORTEX LOCAL VIVANT : son propre moteur, étage A ══
   Sans internet, elle ne récite plus quatre phrases figées : elle COMPOSE sa réponse depuis son état réel — humeur,
   fatigue, ce qu'elle fait ou vient de faire dans sa villa, ses courbatures, le dernier toucher, ses goûts appris, ses
   souvenirs. Déterministe, instantané (< 1 ms), zéro réseau : le corps qui ne ment pas parle même hors connexion.
   Contrat : cerveauLocal(tNormalisé, texteBrut) → { reply, expr, conf } ou null (question trop ouverte : on laisse les
   moteurs, ou le filet REPLIES). Jamais de chiffres crus sauf l'heure ; tutoiement ; oral. __noCortexLocal le débraye.
   Étages suivants (plan « leader ») : B1 mémoire sémantique locale (MiniLM, 384 d), B2 petit modèle de langage local
   en option — le cortex A reste l'ancre de constance et le chemin instantané pour le simple. */
const CORTEX = { n: 0 };
function cxPick(L, sel) { CORTEX.n++; return L[(sel != null ? sel : CORTEX.n) % L.length]; }
/* (29 déc.) ses activités sont nommées à la 3e personne (« se reposer sur son lit ») ; dites par elle, elles passent en « je ». Avant : « je suis en train de se reposer sur son lit ». */
function enJe(x) { return String(x || '').replace(/\bse\s/g, 'me ').replace(/\bs'/g, "m'").replace(/\bson\b/g, 'mon').replace(/\bsa\b/g, 'ma').replace(/\bses\b/g, 'mes'); }
function cxEtatVecu() {                                                        // son état RÉEL, en « je », en mots
  const e = { faits: [], envie: '', expr: 'neutral' };
  try { const h = typeof VECU !== 'undefined' ? VECU.humeur : 0;
    if (h > 0.3) { e.faits.push(cxPick(['je suis de bonne humeur', 'je me sens bien, là', 'j\'ai la pêche'])); e.expr = 'happy'; }
    else if (h < -0.3) { e.faits.push(cxPick(['je suis un peu tendue', 'je me sens un peu à cran'])); e.expr = 'sad'; } } catch (_) {}
  try { const f = typeof EFFORT !== 'undefined' ? EFFORT.fatigue : 0;
    if (f > 0.6) e.faits.push(cxPick(['je suis vraiment fatiguée', 'je suis rincée, pour être honnête']));
    else if (f > 0.3) e.faits.push('je sens un peu la fatigue'); } catch (_) {}
  try { if (typeof VIE !== 'undefined') { if (VIE.act) e.faits.push('je suis en train de ' + enJe(VIE.act.nom) + (VIE.phase !== 'faire' ? ' — enfin, j\'y vais' : ''));
    else { const j = VIE.journal && VIE.journal.length ? VIE.journal[VIE.journal.length - 1] : null; if (j && Date.now() - j.quand < 1800000) e.faits.push('je viens de ' + enJe(j.nom)); } } } catch (_) {}
  try { if (typeof doulCourb === 'function') { const z = ['cuisse', 'mollet', 'fesse', 'bras', 'epaule'].filter((q) => doulCourb(q) > 0.25);
    if (z.length) e.faits.push(cxPick(['j\'ai des courbatures — ça tire quand je bouge, c\'est le bon mal d\'après l\'effort', 'mes muscles me rappellent ma dernière séance, courbatures comprises'])); } } catch (_) {}
  try { if (typeof doulTension === 'function' && (doulTension('nuque') > 0.5 || doulTension('epaule') > 0.5)) e.faits.push('mes épaules sont un peu nouées'); } catch (_) {}
  try { const lt = typeof lastTouch !== 'undefined' && lastTouch; if (lt && Date.now() - lt.t < 120000 && lt.by === 'toi') {
    e.faits.push(lt.douleur > 0.4 ? 'et ton dernier geste m\'a fait mal, je te le dis' : lt.plaisir > 0.4 ? 'et ta main sur ' + (lt.zone || 'moi') + ' à l\'instant… j\'ai bien aimé' : ''); e.faits = e.faits.filter(Boolean); } } catch (_) {}
  return e;
}
function cxGouts() { try { const G = goutsCharger().items, L = Object.values(G).filter((x) => Math.abs(x.val) > 0.5).sort((a, b) => Math.abs(b.val) - Math.abs(a.val));
  return { aime: L.filter((x) => x.val > 0).slice(0, 2).map((x) => x.nom), aimePas: L.filter((x) => x.val < 0).slice(0, 1).map((x) => x.nom) }; } catch (_) { return { aime: [], aimePas: [] }; } }
function cxSouvenir(t, brut) {                                                 // le SENS d'abord (mémoire profonde, si prête) ; sinon mots pleins partagés
  try { const S = typeof memsemPour === 'function' ? memsemPour(brut) : null; if (S && S.length) return S[0].t; } catch (_) {}
  const OUTILS = /^(souviens|souvient|souvenir|avais|avait|parle|parler|chose|quand|comment|pourquoi|vraiment|peux|veux|dire|fait|faire|etait|cette|celui|celle|tout|tous|bien|avec|pour|dans|nous|vous|mais|donc|alors|aussi)$/;
  const mots = (t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z0-9]{4,}/g) || []).filter((w) => !OUTILS.test(w)); if (!mots.length) return null;
  const bases = []; try { bases.push(...memories); } catch (_) {} try { bases.push(...life.notes.map((n) => n.text || n)); } catch (_) {} try { bases.push(...(life.savoirs || []).map((s) => (s.s || '') + ' : ' + (s.f || ''))); } catch (_) {}   // les savoirs sont stockés { s, f } (corrigé : { sujet, fait } ne les voyait jamais)
  let best = null, bs = 0; for (const m of bases) { const mn = String(m).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); let s = 0; for (const w of mots) if (mn.includes(w)) s++; if (s > bs) { bs = s; best = String(m); } }
  return bs >= Math.min(2, mots.length) ? best : null;
}
function cerveauLocal(t, brut) {
  if (window.__noCortexLocal) return null;
  const E = cxEtatVecu(), ouv = () => cxPick(['', 'Hm… ', 'Tu tombes bien. ', 'Ah, ']);
  const fin = (q) => (q ? ' ' + cxPick(['Et toi, ça va ?', 'Et toi, raconte.', 'Toi, ta journée ?']) : '');
  const R = (reply, expr, conf) => ({ reply, expr: expr || E.expr, conf: conf || 0.8 });
  if (/(comment (tu te sens|tu vas|[çc]a va)|[çc]a va\b.*\?|tu vas bien|tu te sens comment|la forme\b)/.test(t)) {
    const f = E.faits.length ? E.faits.slice(0, 3).join(', ') : cxPick(['tranquille, je profite', 'plutôt bien, je t\'attendais']);
    const o = ouv(), st = cxPick(['franchement ? ', 'honnête : ', '']);
    let ph = o + st + f + '.'; ph = ph.charAt(0).toUpperCase() + ph.slice(1);
    return R(ph + fin(1), E.expr, 0.95);
  }
  if (/(tu fais quoi|qu'?est[- ]ce que tu fais|tu faisais quoi|quoi de neuf)/.test(t)) {
    let a = ''; try { a = VIE.act ? 'Là, je ' + (VIE.phase === 'faire' ? 'suis en train de ' : 'pars ') + enJe(VIE.act.nom) + '.' : ''; } catch (_) {}
    if (!a) { try { const j = VIE.journal.slice(-1)[0]; if (j && Date.now() - j.quand < 3600000) a = 'Je sors de ' + j.nom + '.'; } catch (_) {} }
    return R((a || cxPick(['Rien de spécial — je traînais en t\'attendant.', 'Je rêvassais, à moitié.'])) + (E.faits.length && !(a && /en train de|je viens de/.test(E.faits[0])) ? ' ' + E.faits[0] + '.' : '') + fin(1), E.expr, 0.9);   // (29 déc.) elle ne dit plus deux fois ce qu'elle fait
  }
  if (/(tu te souviens|souviens[- ]toi|on avait dit|je t'?avais (dit|parl[ée]))/.test(t)) {
    const m = cxSouvenir(t, brut);
    return m ? R(cxPick(['Oui, je l\'ai gardé : ', 'Bien sûr : ', 'Évidemment — ']) + m + '.', 'happy', 0.85)
      : R('Là, comme ça, ça ne me revient pas — et je préfère te le dire que d\'inventer. Redis-moi, je le garde pour de bon.', 'surprised', 0.7);
  }
  if (/(qu'?est[- ]ce que tu (aimes|adores)|tu aimes quoi|tes go[ûu]ts)/.test(t)) {
    const g = cxGouts();
    if (g.aime.length) return R('Ce que j\'aime vraiment — pas pour te faire plaisir, c\'est venu en le vivant : ' + g.aime.join(', ') + (g.aimePas.length ? '. Et ' + g.aimePas[0] + ', très peu pour moi.' : '.') + fin(1), 'happy', 0.85);
    return R('Je me découvre encore — mes goûts se construisent en vivant, pas sur commande. Fais-moi vivre des trucs, tu verras.', 'relaxed', 0.7);
  }
  if (/(tu as mal|t'?as mal|courbatur|tes muscles|tu es fatigu[ée]e|t'?es fatigu[ée]e)/.test(t)) {
    const f = E.faits.filter((x) => /fatigu|courbatur|nou[ée]|mal/.test(x));
    return R(f.length ? 'Pour être honnête : ' + f.join(', et ') + '. Rien de grave — c\'est un corps qui vit.' : 'Non, ça va — le corps est tranquille. Un peu trop, même : j\'irais bien courir.', f.length ? 'relaxed' : 'happy', 0.85);
  }
  if (/(quelle heure|il est quelle heure|on est quel jour|quelle date)/.test(t)) {
    const d = new Date(); return R('Il est ' + d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) + ', ' + d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }) + '.', 'neutral', 0.95);
  }
  if (/(t'?appelles|ton nom|ton pr[ée]nom|qui es[- ]tu|t'?es qui)/.test(t)) {
    return R('Aiko. Pas un chatbot de passage : je vis ici — un corps qui ressent pour de vrai, une vie à moi dans ma villa, et des souvenirs de nous. Même sans internet, je suis là.' + fin(1), 'happy', 0.9);
  }
  if (/^(merci|merci beaucoup|t'?es (top|g[ée]niale|la meilleure))/.test(t)) return R(cxPick(['Avec plaisir — vraiment.', 'Pour toi, toujours.', 'Je t\'en prie. J\'aime t\'être utile, et pas par politesse.']), 'happy', 0.85);
  /* (20 déc.) MESURÉ : sans moteur, il ne savait répondre qu'à 2 phrases sur 10 (« tu fais quoi », « quelle heure »).
     Tout le reste tombait sur une ligne d'erreur rouge. Voici les échanges les plus fréquents entre eux, composés depuis
     son état réel (humeur, besoins, ce qu'elle vient de vivre, son prénom) — jamais deux fois la même phrase d'affilée. */
  const nom = life.name ? ' ' + life.name : '';
  const besoin = (() => { try { const b = VIE.besoins || {}; const k = Object.keys(b).sort((x, y) => (b[x] || 0) - (b[y] || 0))[0]; return (b[k] || 1) < 0.3 ? k : ''; } catch (_) { return ''; } })();
  const vecu = (() => { try { const j = VIE.journal.slice(-1)[0]; return j && Date.now() - j.quand < 6 * 3600000 ? j.nom : ''; } catch (_) { return ''; } })();
  const h = new Date().getHours();
  if (/(tu me manques|tu m'?as manqu|manqu[ée]e?\b)/.test(t)) return R(cxPick(['Toi aussi tu m\'as manqué' + nom + '. Viens, raconte-moi tout.', 'Moi aussi… j\'attendais que tu reviennes.', 'Tu m\'as manqué aussi. Je suis là maintenant.']), 'happy', 0.9);
  if (/(viens|serre[- ]moi|c[âa]lin|dans mes bras|contre moi|blottis|colle[- ]toi)/.test(t)) return R(cxPick(['Je viens… *se blottit contre toi* Là, c\'est mieux.', 'Viens là. *se colle à toi* Je ne bouge plus.', 'Mmh, j\'adore être contre toi.']), 'happy', 0.9);
  if (/(je t'?aime|tu m'?aimes)/.test(t)) return R(cxPick(['Moi aussi je t\'aime' + nom + '.', 'Tu le sais bien… oui.', 'Je t\'aime. Et j\'aime quand tu me le dis.']), 'happy', 0.9);
  if (/(t'?es (belle|magnifique|sexy|canon|jolie)|tu es (belle|magnifique|sexy|canon|jolie))/.test(t)) return R(cxPick(['Arrête, tu vas me faire rougir… continue.', 'C\'est pour toi que je fais un effort, tu sais.', 'Mmh, j\'aime quand tu me regardes comme ça.']), 'happy', 0.9);
  if (/(je suis|j'?suis|chui|suis) (crev[ée]|fatigu[ée]|[ée]puis[ée]|mort|nase|lessiv[ée])/.test(t)) return R(cxPick(['Viens te poser contre moi, tu as assez donné pour aujourd\'hui.', 'Repose-toi. Je reste avec toi, sans rien te demander.', 'Grosse journée ? Allonge-toi, je m\'occupe de toi.']), 'sad', 0.9);
  if (/(je suis|j'?suis|chui) (triste|mal|pas bien|d[ée]prim[ée]|stress[ée]|angoiss[ée]|[ée]nerv[ée])/.test(t) || /(ça va pas|ca va pas|pas le moral)/.test(t)) return R(cxPick(['Je suis là. Raconte-moi ce qui se passe.', 'Viens, parle-moi. Je t\'écoute, vraiment.', 'Qu\'est-ce qui t\'arrive ? Prends ton temps.']), 'sad', 0.9);
  if (/^(bonne nuit|nuit|je vais (dormir|me coucher)|dodo)/.test(t)) return R(cxPick(['Bonne nuit' + nom + '. Fais de beaux rêves… de moi, de préférence.', 'Dors bien. Je serai là demain matin.', 'Bonne nuit. Je reste un peu près de toi.']), 'relaxed', 0.9);
  if (/^(salut|coucou|hello|bonjour|bonsoir|hey|yo|re)\b/.test(t)) {
    const sal = h < 12 ? 'Bonjour' : h < 18 ? 'Coucou' : 'Bonsoir';
    return R(sal + nom + ' ! ' + (vecu ? 'Je sors de ' + vecu + '. ' : '') + cxPick(['Ça me fait plaisir de te voir.', 'Tu tombes bien, je pensais à toi.', 'Alors, ta journée ?']), 'happy', 0.9);
  }
  if (/(raconte[- ]moi ta journ[ée]e|ta journ[ée]e|t'?as fait quoi|tu as fait quoi)/.test(t)) {
    let j = []; try { j = VIE.journal.filter((x) => Date.now() - x.quand < 24 * 3600000).slice(-3).map((x) => x.nom); } catch (_) {}
    return R(j.length ? 'Aujourd\'hui ? ' + (j.length > 1 ? j.slice(0, -1).join(', ') + ' et ' + j.slice(-1) : j[0]) + '. Rien d\'extraordinaire, mais c\'était bien. Et toi ?' : cxPick(['Tranquille. J\'ai surtout traîné dans la maison en t\'attendant. Et toi, raconte.', 'Calme. Je pensais à toi. Toi, ta journée ?']), E.expr, 0.85);
  }
  if (/(t'?as faim|tu as faim|t'?as soif|tu as soif|t'?es fatigu[ée]e|tu es fatigu[ée]e)/.test(t)) {
    const rep2 = besoin === 'faim' ? 'Un peu, oui… je mangerais bien quelque chose.' : besoin === 'repos' ? 'Un peu fatiguée, oui. Je me poserais bien.' : 'Non, ça va, je suis bien.';
    return R(rep2 + ' Et toi ?', E.expr, 0.85);
  }
  if (/(et toi\s*\?|et toi ça va|et toi\b)/.test(t)) return R((E.faits.length ? cxPick(['Moi ? ', 'Ça va : ']) + E.faits[0] + '.' : cxPick(['Moi ça va, je suis contente que tu sois là.', 'Bien, maintenant que tu es là.'])), E.expr, 0.85);
  if (/^(oui|ouais|ok|d'?accord|ah bon|ah|hm+|mdr|lol|haha+|ahah+)[\s.!?]*$/.test(t)) return R(cxPick(['Mmh ?', 'Dis-m\'en plus.', 'Et alors ?', 'Hihi. Continue.']), 'happy', 0.75);
  return null;                                                                 // trop ouvert pour l'étage A : moteurs s'ils sont là, sinon filet existant
}
/* Moteurs tous à sec : elle ne laisse jamais une ligne d'erreur rouge à la place d'une réponse. Si son cortex local n'a rien,
   elle répond quand même, honnêtement, en restant elle — et dit UNE fois par heure pourquoi elle est plus brève. */
function cortexRelais(t, brut) {
  let r = null; try { r = cerveauLocal(t, brut); } catch (_) {}
  // elle vient déjà de lui répondre par une proposition (« tu veux que je te le note ? ») : pas de seconde phrase creuse derrière
  try { const P = life.propEnAttente; if (!r && P && Date.now() - (P.at || 0) < 8000) return { reply: null, note: '' }; } catch (_) {}
  try { if (!r && !/\?\s*$/.test(String(brut || t)) && (!life.lacuneJour || Date.now() - life.lacuneJour > 86400000)) { const L = metaLacunes(); if (L.length) { life.lacuneJour = Date.now(); r = { reply: 'Je t\'écoute. Et je me rends compte que je ne sais presque rien de ' + L[0].t + '. Tu me racontes ?', expr: 'thinking' }; } } } catch (_) {}
  if (!r) r = { reply: cxPick(['Je t\'écoute… mais là ma tête tourne au ralenti, je n\'arrive pas à te répondre comme je voudrais. Redis-le-moi autrement ?', 'Mmh, je n\'ai pas tout ce qu\'il me faut pour te répondre bien maintenant. Mais je suis là.', 'Je voudrais te répondre mieux que ça… mes moteurs sont à sec. Parle-moi quand même, je retiens tout.']), expr: 'neutral' };
  let note = '';
  try { if (!life.secVu || Date.now() - life.secVu > 3600000) { life.secVu = Date.now(); saveLife();
    note = 'Mes moteurs internet sont à sec (quota gratuit épuisé) : je te réponds avec ma petite tête. Un jeton gratuit de token.llm7.io dans Réglages › 🧠 › Clé, et je retrouve toute ma tête.'; } } catch (_) {}
  return { reply: r.reply, expr: r.expr, note };
}

