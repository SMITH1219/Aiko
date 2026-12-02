/* ══ Inspection rapprochée du corps (bassin, lombaires, hanches, fessiers, cuisses) ══
   Vues prédéfinies autour d'une zone (face, dos, profils, trois-quarts, plongée), la caméra reste libre (glisser = tourner,
   pincer / molette = rapprocher, clic droit ou Maj = déplacer), lumière adoucie pendant l'inspection (ombres moins dures, remplissage
   plus fort, contre-jour baissé), puis tout est rendu tel quel en sortant. La zone génitale n'a pas de vue rapprochée dédiée.
   Pas de flou de profondeur de champ : il faudrait passer tout le rendu par un post-traitement (risque sur la peau, la transparence,
   les performances mobiles) — non fait sans accord. */
const INSP = { on: false, zone: 'bassin', vue: 'face', save: null, lum: null };
const INSP_ZONES = {   // os du cadrage, marge (m), vue de départ
  bassin:   { os: ['hips', 'spine', 'leftUpperLeg', 'rightUpperLeg'], m: 0.16, vue: 'trois-quarts' },
  lombaires:{ os: ['spine', 'chest', 'hips'], m: 0.12, vue: 'dos' },
  hanches:  { os: ['hips', 'leftUpperLeg', 'rightUpperLeg'], m: 0.15, vue: 'profil-gauche' },
  fessiers: { os: ['hips', 'leftUpperLeg', 'rightUpperLeg'], m: 0.14, vue: 'dos', peau: 'fessiers' },   // cadré sur sa peau (fessier volumineux : les os seuls le coupaient)
  cuisses:  { os: ['leftUpperLeg', 'rightUpperLeg', 'leftLowerLeg', 'rightLowerLeg'], m: 0.1, vue: 'face' },
  dos:      { os: ['hips', 'spine', 'chest', 'upperChest', 'neck'], m: 0.14, vue: 'dos' },
};
const INSP_VUES = { face: [0, 0.05], 'trois-quarts': [0.75, 0.08], 'profil-gauche': [Math.PI / 2, 0.04], 'profil-droit': [-Math.PI / 2, 0.04],
  'trois-quarts-dos': [2.35, 0.1], dos: [Math.PI, 0.06], plongee: [0.5, 0.75], 'contre-plongee': [0.4, -0.45] };
const INSP_FR = { bassin: 'bassin', lombaires: 'lombaires', lombaire: 'lombaires', 'bas du dos': 'lombaires', reins: 'lombaires', hanches: 'hanches', hanche: 'hanches',
  fesses: 'fessiers', fessiers: 'fessiers', fessier: 'fessiers', cuisses: 'cuisses', cuisse: 'cuisses', dos: 'dos', colonne: 'dos' };
// l'avant de son corps (depuis les hanches) : la caméra se place par rapport à elle, même si elle est tournée
function inspYawFace() {   // yaw caméra (0 = caméra en +z) qui regarde son visage de face : avant = haut × (gauche→droite)
  try { const H = vrm.humanoid, l = H.getNormalizedBoneNode('leftUpperLeg').getWorldPosition(new THREE.Vector3()), r = H.getNormalizedBoneNode('rightUpperLeg').getWorldPosition(new THREE.Vector3());
    const lat = r.sub(l); const F = new THREE.Vector3(0, 1, 0).cross(lat); F.y = 0; if (F.lengthSq() < 1e-8) return 0; return Math.atan2(F.x, F.z); } catch (_) { return 0; }
}
function inspLumiere(on) {
  try {
    if (on && !INSP.lum) { INSP.lum = { hemi: hemi.intensity, fill: camFill.intensity, rim: rim.intensity, sunR: sun.shadow ? sun.shadow.radius : 0 };
      hemi.intensity = INSP.lum.hemi * 1.25; camFill.intensity = INSP.lum.fill * 1.6; rim.intensity = INSP.lum.rim * 0.5; if (sun.shadow) sun.shadow.radius = Math.max(INSP.lum.sunR, 6);
      INSP.lum.mis = { hemi: hemi.intensity, fill: camFill.intensity, rim: rim.intensity }; }
    else if (!on && INSP.lum) {   // on ne rend que ce que l'inspection a changé : si un autre réglage a modifié une lumière entre-temps (rendu de peau), on garde le sien
      const L = INSP.lum, M = L.mis || {}; if (hemi.intensity === M.hemi) hemi.intensity = L.hemi; if (camFill.intensity === M.fill) camFill.intensity = L.fill; if (rim.intensity === M.rim) rim.intensity = L.rim;
      if (sun.shadow) sun.shadow.radius = L.sunR; INSP.lum = null; }
  } catch (_) {}
}
/* Cadrage sur la PEAU réelle, pose comprise : sommets du corps dans la région (repère de repos du maillage : fessier de y 0,08 à 0,55,
   face arrière du galbe jusqu’à son bord), un sur six, positions après skinning. La boîte suit donc la taille de son fessier et la posture (penchée, accroupie). */
const INSP_PEAU = { fessiers: { x: 0.25, y0: 0.10, y1: 0.50, z: -0.10, m: 0.03 } }, _inspIdx = {};
function inspBoitePeau(nom, B) {
  const R = INSP_PEAU[nom], mesh = typeof MORPHO !== 'undefined' && MORPHO.mesh; if (!R || !mesh) return false;
  const P = mesh.geometry.attributes.position;
  let L = _inspIdx[nom]; if (!L) { L = _inspIdx[nom] = []; for (let i = 0; i < P.count; i += 6) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (Math.abs(x) < R.x && y > R.y0 && y < R.y1 && z < R.z) L.push(i); } }
  if (!L.length) return false;
  mesh.updateMatrixWorld(true); const v = new THREE.Vector3();
  for (const i of L) { mesh.getVertexPosition(i, v); B.expandByPoint(v.applyMatrix4(mesh.matrixWorld)); }
  B.min.addScalar(-R.m); B.max.addScalar(R.m); return true;
}
// gros plan : plus près que la caméra libre (0,3 m) et plan proche abaissé pour ne pas couper la peau ; détail maximal pendant l'inspection
const INSP_PROCHE = { min: 0.15, near: 0.03 };
function inspDetail(on) {
  try {
    if (on && !INSP.det) { INSP.det = { min: CAM.min, near: camera.near, aqMax: AQ.max };
      CAM.min = INSP_PROCHE.min; camera.near = INSP_PROCHE.near; camera.updateProjectionMatrix();
      AQ.max = Math.max(AQ.max, Math.min(window.devicePixelRatio || 1, 2)); if (AQ.cur !== AQ.max) { AQ.cur = AQ.max; renderer.setPixelRatio(AQ.cur); resize(); }   // pleine résolution de l'écran
      if (typeof PEAU4K !== 'undefined' && PEAU4K.etat === 'attente' && typeof peau4kCharger === 'function') peau4kCharger(); }
    else if (!on && INSP.det) { const D = INSP.det; INSP.det = null; CAM.min = D.min; CAM.dist = Math.max(CAM.dist, CAM.min); camera.near = D.near; camera.updateProjectionMatrix(); AQ.max = D.aqMax; if (AQ.cur > AQ.max) { AQ.cur = AQ.max; renderer.setPixelRatio(AQ.cur); resize(); } }
  } catch (_) {}
}
// cadre la zone depuis la vue demandée (mêmes calculs que les cadrages Corps / Buste / Visage, avec une marge plus serrée)
function inspCadrer() {
  if (!vrm || !vrm.humanoid) return false;
  const Z = INSP_ZONES[INSP.zone] || INSP_ZONES.bassin, V = INSP_VUES[INSP.vue] || INSP_VUES.face;
  CAM.yaw = inspYawFace() + V[0]; CAM.pitch = V[1];
  const H = vrm.humanoid, B = new THREE.Box3(), p = new THREE.Vector3(), k = body.k || 1;
  if (!(Z.peau && inspBoitePeau(Z.peau, B))) {
    for (const n of Z.os) { let o = null; try { o = H.getNormalizedBoneNode(n); } catch (_) {} if (o) B.expandByPoint(o.getWorldPosition(p)); }
    if (B.isEmpty()) return false;
    B.min.addScalar(-Z.m * k); B.max.addScalar(Z.m * k);
  }
  const c = B.getCenter(new THREE.Vector3()), s = B.getSize(new THREE.Vector3()), tv = Math.tan(camera.fov * Math.PI / 360), asp = Math.max(0.2, camera.aspect || 1);
  const rx = Math.cos(CAM.yaw), rz = -Math.sin(CAM.yaw), larg = Math.abs(s.x * rx) + Math.abs(s.z * rz);
  // partie VISIBLE de la scène : le titre et le panneau d'inspection masquent le haut, la conversation le bas (mesuré à l'écran)
  const [hf, bf] = inspCaches(), vis = Math.max(0.3, 1 - hf - bf), ctr = bf - hf;   // ctr : centre visible en coordonnées écran (-1..1)
  let avance = 0;   // cadrage sur la peau : la face de la boîte tournée vers la caméra est plus proche que l'axe du corps (fessier très saillant, ou la hanche de profil) : on recule d'autant
  if (Z.peau) { const fx = Math.sin(CAM.yaw), fz = Math.cos(CAM.yaw); avance = Math.max(0, (c.x - target.x) * fx + (c.z - target.z) * fz + (Math.abs(s.x * fx) + Math.abs(s.z * fz)) / 2); }
  CAM.dist = clamp(Math.max(s.y / 2 / (tv * vis), larg / 2 / (tv * asp)) * 1.08 + avance, CAM.min, CAM.max);
  CAM.py = c.y - target.y - ctr * CAM.dist * tv; CAM.px = c.x * rx + c.z * rz - (target.x * rx + target.z * rz); CAM.slow = false;
  return true;
}
function inspCaches() {
  try { const sr = stage.getBoundingClientRect(); if (!(sr.height > 0)) return [0, 0];
    let haut = sr.top; for (const el of [document.querySelector('header h1'), document.getElementById('mode'), document.getElementById('inspctl')]) if (el && el.offsetParent !== null) { const r = el.getBoundingClientRect(); if (r.height > 0) haut = Math.max(haut, r.bottom); }
    let bas = sr.bottom; const lg = document.getElementById('log'); if (lg && lg.offsetParent !== null) { const r = lg.getBoundingClientRect(); if (r.height > 0 && r.top < sr.bottom) bas = Math.min(bas, r.top); }
    return [clamp((haut - sr.top) / sr.height, 0, 0.45), clamp((sr.bottom - bas) / sr.height, 0, 0.45)]; } catch (_) { return [0, 0]; }
}
function inspecter(zone, vue) {
  if (zone && INSP_ZONES[zone]) { if ((zone !== INSP.zone || !INSP.on) && !vue) INSP.vue = INSP_ZONES[zone].vue; INSP.zone = zone; }   // nouvelle zone (ou nouvelle inspection) : sa vue de départ
  if (vue && INSP_VUES[vue]) INSP.vue = vue;
  if (!INSP.on) { INSP.save = { cam: { yaw: CAM.yaw, pitch: CAM.pitch, dist: CAM.dist, px: CAM.px, py: CAM.py }, hold: AUTOCAM.hold, fit: AUTOCAM.fit }; INSP.on = true; }
  AUTOCAM.hold = true; AUTOCAM.saved = null; AUTOCAM.fit = ''; try { camBtnSync(); } catch (_) {}
  inspLumiere(true); inspDetail(true); inspPanneau(); return inspCadrer();   // le panneau d'abord : il compte dans la partie masquée
}
function inspFermer() {
  if (!INSP.on) return; INSP.on = false; inspLumiere(false); inspDetail(false);
  if (INSP.save) { Object.assign(CAM, INSP.save.cam); AUTOCAM.hold = INSP.save.hold; AUTOCAM.fit = INSP.save.fit; INSP.save = null; }
  try { camBtnSync(); } catch (_) {} inspPanneau();
}
function inspPanneau() {
  let p = document.getElementById('inspctl');
  if (!INSP.on) { if (p) p.remove(); return; }
  if (!p) {
    const main = document.querySelector('main'); if (!main) return;
    if (!document.getElementById('inspcss')) { const st = document.createElement('style'); st.id = 'inspcss'; st.textContent = '#inspctl{position:absolute;left:8px;right:8px;top:calc(62px + env(safe-area-inset-top));z-index:7;display:flex;flex-direction:column;gap:5px;pointer-events:none}#inspctl .rg{display:flex;gap:5px;overflow-x:auto;scrollbar-width:none;pointer-events:auto;padding:1px}#inspctl .rg::-webkit-scrollbar{display:none}#inspctl .chip{flex:0 0 auto;white-space:nowrap}#inspctl .chip{pointer-events:auto;min-height:28px;padding:3px 9px;font-size:12px;background:rgba(20,15,11,.6);backdrop-filter:blur(4px)}#inspctl .chip.on{outline:1px solid #e8c9a8}'; document.head.appendChild(st); }
    p = document.createElement('div'); p.id = 'inspctl'; p.setAttribute('role', 'group'); p.setAttribute('aria-label', 'Inspection du corps'); main.appendChild(p);
  }
  p.textContent = '';
  const rg = (lab) => { const d = document.createElement('div'); d.className = 'rg'; d.setAttribute('aria-label', lab); p.appendChild(d); return d; };   // deux rangées défilantes : zones, vues
  const bt = (d, lab, on, f) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip' + (on ? ' on' : ''); b.textContent = lab; b.onclick = f; d.appendChild(b); };
  const r1 = rg('Zones'), r2 = rg('Vues');
  bt(r1, '✕ fermer', false, inspFermer);
  for (const z of Object.keys(INSP_ZONES)) bt(r1, z, z === INSP.zone, () => inspecter(z));
  for (const v of Object.keys(INSP_VUES)) bt(r2, v.replace(/-/g, ' '), v === INSP.vue, () => inspecter(null, v));
}
// commande dans la conversation : « inspecte ton bassin », « montre tes hanches de profil », « vue de dos », « fin de l'inspection »
function inspCommande(t) {
  const n = String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’']/g, ' ');
  if (INSP.on && /\b(fin de l inspection|ferme l inspection|arrete l inspection|quitte l inspection|sors de l inspection)\b/.test(n)) { inspFermer(); return 'Inspection terminée, la caméra reprend comme avant.'; }
  const veut = /\b(inspect\w*|examin\w*|observe\w*|regarde de pres|vue rapprochee|gros plan)\b/.test(n), vue = /\bvue (de )?(face|dos|profil|trois quarts|dessus|dessous)\b|\bde profil\b/.test(n);
  if (!veut && !(INSP.on && vue)) return null;
  let zone = null; for (const k in INSP_FR) if (new RegExp('\\b' + k + '\\b').test(n)) { zone = INSP_FR[k]; break; }
  if (!zone && !INSP.on) return null;
  let v = null;
  if (/trois quarts( de)? dos/.test(n)) v = 'trois-quarts-dos'; else if (/trois quarts/.test(n)) v = 'trois-quarts'; else if (/\bde dos\b|vue (de )?dos/.test(n)) v = 'dos';
  else if (/profil droit|cote droit/.test(n)) v = 'profil-droit'; else if (/profil|de cote/.test(n)) v = 'profil-gauche'; else if (/dessus|plongee/.test(n)) v = 'plongee';
  else if (/dessous|contre plongee/.test(n)) v = 'contre-plongee'; else if (/\bde face\b|vue (de )?face/.test(n)) v = 'face';
  inspecter(zone, v);
  return 'Inspection : ' + INSP.zone + ', vue ' + INSP.vue.replace(/-/g, ' ') + '. Tu peux tourner autour, rapprocher, et changer de vue avec les boutons en bas.';
}

