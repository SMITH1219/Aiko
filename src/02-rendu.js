/* ---------- rendu ---------- */
// Appareil modeste (tactile ou peu de cœurs) : on allège le rendu.
const LOW = (window.matchMedia && matchMedia('(pointer: coarse)').matches) || (navigator.hardwareConcurrency || 8) <= 4;

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (e) {
  loaderMsg.textContent = "WebGL n'est pas disponible sur cet appareil.";
  throw e;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, LOW ? 1.5 : 2));
/* Peau allégée sur les GPU à 256 vecteurs d'uniformes par sommet (≈ 43 % des téléphones Android, d'après web3dsurvey) : moins d'appuis
   simultanés et de marques gardées, même rendu. Filet : si un programme de rendu ne se compile pas sur l'appareil, on note l'erreur
   (visible dans « tes moteurs » et la console), on bascule en peau allégée et on recharge UNE fois. Cause probable du « toute blanche ». */
const GPU_LIM = (() => { try { const gl = renderer.getContext(); return { vu: gl.getParameter(gl.MAX_VERTEX_UNIFORM_VECTORS), fu: gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS), vary: gl.getParameter(gl.MAX_VARYING_VECTORS) }; } catch (_) { return { vu: 256, fu: 224, vary: 15 }; } })();
const PEAU_LEGERE = GPU_LIM.vu < 512 || (() => { try { return localStorage.getItem('aiko.peauLegere') === '1'; } catch (_) { return false; } })();
try { renderer.debug.onShaderError = (gl, program, vs, fs) => {
  let log = ''; try { log = (gl.getProgramInfoLog(program) || '') + ' ' + (gl.getShaderInfoLog(vs) || '') + ' ' + (gl.getShaderInfoLog(fs) || ''); } catch (_) {}
  window.__shaderErr = String(log).trim().slice(0, 400) || 'programme de rendu refusé'; console.error('Aiko — shader refusé par cet appareil :', window.__shaderErr, GPU_LIM);
  try { if (localStorage.getItem('aiko.peauLegere') !== '1') { localStorage.setItem('aiko.peauLegere', '1'); if (!sessionStorage.getItem('aiko.recharge')) { sessionStorage.setItem('aiko.recharge', '1'); setTimeout(() => location.reload(), 600); } } } catch (_) {}
}; } catch (_) {}
{ // perte du contexte WebGL (mémoire GPU saturée sur mobile) : on le signale, on laisse three.js le récupérer, sinon on recharge une fois
  const cv = renderer.domElement; let lostT = 0;
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); try { showToast('Affichage interrompu, je le relance…'); } catch (_) {}
    clearTimeout(lostT); lostT = setTimeout(() => { let n = 0; try { n = Number(sessionStorage.getItem('aiko.ctxreload') || 0); } catch (_) {} if (n < 2) { try { sessionStorage.setItem('aiko.ctxreload', String(n + 1)); } catch (_) {} location.reload(); } }, 5000); }, false);
  cv.addEventListener('webglcontextrestored', () => { clearTimeout(lostT); try { showToast('Affichage rétabli'); } catch (_) {} }, false);
  window.__ctxLose = () => { const x = renderer.getContext().getExtension('WEBGL_lose_context'); if (x) { x.loseContext(); setTimeout(() => x.restoreContext(), 1500); } };
}
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = LOW ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 30);
const hemi = new THREE.HemisphereLight(0xfff2e6, window.__gnd ?? 0x9c9a9e, 1.15); window.__hemi = hemi;   // sol gris neutre et clair : les creux (sous les fesses, genoux) ne virent plus au rouge sombre
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xffffff, 1.7);
sun.position.set(1.6, 3.2, 2.6);
sun.castShadow = true;
sun.shadow.mapSize.set(LOW ? 1024 : 2048, LOW ? 1024 : 2048);
sun.shadow.camera.near = 0.5;
sun.shadow.camera.far = 9;
sun.shadow.camera.left = -1.3; sun.shadow.camera.right = 1.3;
sun.shadow.camera.top = 1.6; sun.shadow.camera.bottom = -1.3;
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.025;   // évite l'« acné d'ombre » (fines rayures sur la peau)
scene.add(sun);
// Lumières de contour douces (repris de la version « All-in-One ») : détachent la silhouette du fond
const rimA = new THREE.DirectionalLight(0x7fd8ff, 0), rimB = new THREE.DirectionalLight(0xff6f9a, 0);
rimA.position.set(-2.2, 1.6, -2.4); rimB.position.set(2.2, 1.4, -2.2);
scene.add(rimA, rimB);

const camFill = new THREE.DirectionalLight(0xfff1e8, window.__fill ?? 0.45); scene.add(camFill, camFill.target); window.__camFill = camFill; window.__scene = scene;   // flash doux qui suit la caméra (0,75 aplatissait le modelé et surexposait les épaules ; mesuré)
const rim = new THREE.DirectionalLight(0xffe2d0, 0.55); window.__rim = rim;   // contour pêche doux (l'orange-rouge donnait des fesses rouges vues de dos)
rim.position.set(-2.5, 1.4, -2.2);
scene.add(rim);

const ground = new THREE.Mesh(new THREE.CircleGeometry(1.8, 48), new THREE.ShadowMaterial({ opacity: 0.28 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// Le modèle vit dans un « rig » : c'est lui qu'on tourne ou qu'on couche pour les poses.
const rig = new THREE.Group();
rig.rotation.order = 'YXZ';
scene.add(rig);
const propMat = new THREE.MeshStandardMaterial({ color: 0x2c221a, roughness: 0.92 });
const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1, 28), propMat);
const bedMesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), propMat);
[stool, bedMesh].forEach((m) => { m.visible = false; m.castShadow = true; m.receiveShadow = true; scene.add(m); });
const BED_H = 0.3;

// Cible du regard : attachée à la caméra, donc elle te regarde quel que soit l'angle.
const lookAtTarget = new THREE.Object3D();
camera.add(lookAtTarget);
scene.add(camera);

/* ---------- orbite / pointeur ---------- */
const target = new THREE.Vector3(0, 1.18, 0);
const WORLD = { x: 0, z: 0 };       // où elle se trouve réellement dans la pièce (déplacement réel des mouvements : elle avance vraiment, ses pieds ne glissent plus)
const camFollow = { x: 0, z: 0 };   // suivi doux du corps quand elle se déplace
const CAM = { yaw: 0, pitch: 0.05, dist: 2.4, pitchMin: -1.25, pitchMax: 1.45, min: 0.3, max: 12, px: 0, py: 0, frame: 0 };   // px/py : décalage (pan) ; frame : cadrage choisi au double-tap
const mouse = new THREE.Vector2(0, 0);
let stageRect = { left: 0, top: 0, width: 1, height: 1 };

const CAMS = { yaw: null, pitch: 0, dist: 0, px: 0, py: 0, t: performance.now(), ty: null };   // caméra affichée (lissée)
/* ÉLAN (inertie, comme enableDamping d'OrbitControls) : pendant le glissé, l'image suit le doigt SANS retard ; au lâcher, la rotation garde
   sa vitesse et ralentit en douceur (même décroissance qu'OrbitControls : facteur 0,05 par image à 60 i/s, soit ~3,1 par seconde).
   Doigt arrêté avant de lâcher (plus de 80 ms) : aucun élan, l'image ne dérive pas. */
const CAMV = { yaw: 0, pitch: 0, t: 0, on: false, k: 3.1, max: 6 };
/* CONTACT AVEC SA PEAU (« bras à ressort » des caméras de jeu, appliqué à son corps) : on interroge le corps de collision exact (surfSigned,
   même outil que le toucher). Si la caméra entre dans sa peau, elle recule le long du bras jusqu'à 3 cm de la peau ; le plan de coupe
   avant passe alors de 10 cm à 1 cm (recette des moteurs : sinon la peau est découpée avant même d'être touchée). La même règle partout. */
const CAM_COL = { actif: false, d: 0, marge: 0.03, sol: 0.05 };
const CAM_OS = ['head', 'neck', 'upperChest', 'chest', 'spine', 'hips', 'leftUpperArm', 'rightUpperArm', 'leftLowerArm', 'rightLowerArm', 'leftHand', 'rightHand', 'leftUpperLeg', 'rightUpperLeg', 'leftLowerLeg', 'rightLowerLeg', 'leftFoot', 'rightFoot'];   // assez pour savoir si la caméra est près d'elle
const _cc = { o: new THREE.Vector3(), d: new THREE.Vector3(), p: new THREE.Vector3(), b: new THREE.Box3(), v: new THREE.Vector3(), r: {} };
function camSnap(keys) { if (CAMS.yaw === null) return; for (const n of keys) CAMS[n] = CAM[n]; }
function _camDehors(p) { const s = surfSigned(p, 0, _cc.r, 0.4); return s === null || s >= CAM_COL.marge; }
function camCorps(tx, ty, tz) {
  let near = 0.1; CAM_COL.actif = false;
  const libre = window.__noCamCorps || typeof SURF === 'undefined' || !SURF.ok || !vrm || !vrm.humanoid;
  CAM.min = libre ? 0.3 : 0.04;                                        // sans corps de collision : l'ancienne limite fixe
  if (!libre) {
    _cc.b.makeEmpty(); const H = vrm.humanoid;
    for (const n of CAM_OS) { let o = null; try { o = H.getNormalizedBoneNode(n); } catch (_) {} if (o) _cc.b.expandByPoint(o.getWorldPosition(_cc.v)); }
    if (!_cc.b.isEmpty() && _cc.b.distanceToPoint(camera.position) < 0.35) {   // près d'elle seulement (la chair dépasse les os de ~25 cm au plus)
      near = 0.01; surfUpdate();
      const s0 = surfSigned(camera.position, 0, _cc.r, 0.4);
      if (s0 !== null && s0 >= CAM_COL.marge && s0 < CAM_COL.marge + 0.01) { CAM_COL.actif = true; CAM_COL.d = CAMS.dist; }   // posée contre la peau (bande de 1 cm) : le zoom avant reste bloqué
      if (s0 !== null && s0 < CAM_COL.marge) {
        _cc.o.set(tx, ty, tz); _cc.d.copy(camera.position).sub(_cc.o); const D = _cc.d.length();
        if (D > 1e-4) {
          _cc.d.multiplyScalar(1 / D); let lo = D, hi = D, ok = false;
          while (hi < D + 0.9) { hi += 0.02; _cc.p.copy(_cc.o).addScaledVector(_cc.d, hi); if (_camDehors(_cc.p)) { ok = true; break; } lo = hi; }
          if (ok) {
            for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2; _cc.p.copy(_cc.o).addScaledVector(_cc.d, m); if (_camDehors(_cc.p)) hi = m; else lo = m; }
            camera.position.copy(_cc.o).addScaledVector(_cc.d, hi); CAMS.dist = hi; CAM_COL.actif = true; CAM_COL.d = hi;
          }
        }
      }
    }
  }
  if (camera.near !== near) { camera.near = near; camera.updateProjectionMatrix(); }
}
function updateCamera() {
  const now = performance.now(), dt = Math.min(0.1, (now - CAMS.t) / 1000); CAMS.t = now;
  if (CAMS.yaw === null) Object.assign(CAMS, { yaw: CAM.yaw, pitch: CAM.pitch, dist: CAM.dist, px: CAM.px, py: CAM.py });
  if (CAMV.on) {                                                       // élan après le lâcher
    if (pointers.size) CAMV.on = false;
    else {
      CAM.yaw += CAMV.yaw * dt; const p = CAM.pitch + CAMV.pitch * dt; CAM.pitch = clamp(p, CAM.pitchMin, CAM.pitchMax); if (p !== CAM.pitch) CAMV.pitch = 0;
      const f = Math.exp(-dt * CAMV.k); CAMV.yaw *= f; CAMV.pitch *= f; if (Math.abs(CAMV.yaw) + Math.abs(CAMV.pitch) < 0.02) CAMV.on = false;
      camSnap(['yaw', 'pitch']);
    }
  }
  const k = 1 - Math.exp(-dt * (CAM.slow ? 2.4 : 9));                // rejoint la cible en ~0,3 s (plus lentement quand la caméra auto cadre)
  for (const n of ['yaw', 'pitch', 'dist', 'px', 'py']) CAMS[n] += (CAM[n] - CAMS[n]) * k;
  CAMS.ty = CAMS.ty === null ? target.y : CAMS.ty + (target.y - CAMS.ty) * (1 - Math.exp(-dt * 3));   // le suivi vertical est encore plus doux
  const C = CAMS;
  const rx = Math.cos(C.yaw), rz = -Math.sin(C.yaw);      // vecteur « droite » de l'écran
  const tx = target.x + C.px * rx, ty = C.ty + C.py, tz = target.z + C.px * rz;
  if (!window.__noCamSol) {                                // le sol (toujours à y = 0 sous ses pieds) : la caméra ne descend pas dessous
    const pm = Math.asin(clamp((CAM_COL.sol - ty) / Math.max(0.05, C.dist), -1, 1));
    if (C.pitch < pm) { C.pitch = Math.min(pm, CAM.pitchMax); if (CAM.pitch < C.pitch) CAM.pitch = C.pitch; CAMV.pitch = 0; }
  }
  const cp = Math.cos(C.pitch), sp = Math.sin(C.pitch);
  camera.position.set(tx + C.dist * cp * Math.sin(C.yaw), ty + C.dist * sp, tz + C.dist * cp * Math.cos(C.yaw));
  camCorps(tx, ty, tz);
  if (typeof mondeCamera === 'function') mondeCamera(tx, ty, tz, dt);      // dans sa maison : la caméra passe devant les murs au lieu de rester derrière
  if (!window.__noCamSol && camera.position.y < CAM_COL.sol) camera.position.y = CAM_COL.sol;
  camera.lookAt(tx, ty, tz);
  // Lumière d'appoint qui suit la caméra (comme le flash doux d'un photographe) : sous tous les angles, plus de zones
  // plongées dans l'ombre ni de taches rougeâtres dans la pénombre de la peau.
  camFill.position.set(camera.position.x + (camera.position.y - ty) * 0, camera.position.y + 0.9, camera.position.z);
  camFill.target.position.set(tx, ty, tz); camFill.target.updateMatrixWorld();
}

const pointers = new Map();
let pinchD0 = 0, pinchDist0 = 0, pinchC0 = null, camPanZ = 0;
const TAP = { x: 0, y: 0, t: 0, ok: false, fin: 0 };                     // double-tap : deux VRAIS tapotements (moins de 10 px, moins de 300 ms chacun)
/* Profondeur du point saisi : le rayon du doigt touche sa peau (corps de collision) ; sinon le plan du pivot. Ce point reste sous le doigt. */
const _cz = { rc: new THREE.Raycaster(), v: new THREE.Vector2(), f: new THREE.Vector3() };
function camProfondeur(cx, cy) {
  let z = CAMS.yaw === null ? CAM.dist : CAMS.dist;
  try {
    if (typeof SURF !== 'undefined' && SURF.ok && SURF.bvh) {
      surfUpdate(); _cz.v.set(((cx - stageRect.left) / stageRect.width) * 2 - 1, -(((cy - stageRect.top) / stageRect.height) * 2 - 1)); _cz.rc.setFromCamera(_cz.v, camera);
      const h = SURF.bvh.raycastFirst(_cz.rc.ray, THREE.DoubleSide); if (h) { camera.getWorldDirection(_cz.f); const zz = h.point.clone().sub(camera.position).dot(_cz.f); if (zz > 0.01) z = zz; }
    }
  } catch (_) {}
  return z;
}
function camEchelle() { return 2 * Math.tan(camera.fov * Math.PI / 360) / Math.max(1, stageRect.height); }   // mètres par pixel à 1 m de distance

stage.addEventListener('pointerdown', (e) => {
  try { stage.setPointerCapture(e.pointerId); } catch (_) {}
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  stage.classList.add('dragging');
  CAMV.on = false; CAMV.yaw = CAMV.pitch = 0; CAMV.t = e.timeStamp; camPanZ = 0;
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinchD0 = Math.hypot(a.x - b.x, a.y - b.y);
    pinchDist0 = CAM.dist; pinchC0 = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; camPanZ = camProfondeur(pinchC0.x, pinchC0.y);
  }
  if (pointers.size === 1) Object.assign(TAP, { x: e.clientX, y: e.clientY, t: e.timeStamp, ok: true }); else TAP.ok = false;
});
const FRAMES = [{ py: -0.38, dist: 3.9 }, { py: 0, dist: 2.2 }, { py: 0.27, dist: 0.95 }];   // corps entier, buste, visage
function cycleFrame() { CAM.frame = (CAM.frame + 1) % FRAMES.length; if (typeof camFit === 'function') { const kd = ['corps', 'buste', 'visage'][CAM.frame]; if (camFit(kd)) { AUTOCAM.fit = kd; camBtnSync(); return; } } const f = FRAMES[CAM.frame]; CAM.py = f.py * (body.k || 1); CAM.px = 0; CAM.dist = f.dist * (body.k || 1); }
/* Zoom vers le point visé (comme dans les jeux) : ce qui est sous le curseur ou entre les doigts reste en place pendant qu'on zoome.
   Calcul exact : la caméra avance le long de son axe ; pour qu'un point à l'écart (ox, oy) pixels reste au même endroit, le pivot glisse de
   ox × (2·tan(fov/2) / hauteur) × (d0 − d1) — vrai quelle que soit la profondeur du point (l'ancien facteur fixe 0,0012 le faisait glisser). */
function camZoomVers(d1, cx, cy) {
  if (CAM_COL.actif) { CAM.dist = Math.max(CAM.dist, CAM_COL.d); d1 = Math.max(d1, CAM_COL.d); }   // contre sa peau : on n'avance plus
  const d0 = CAM.dist; d1 = clamp(d1, CAM.min, CAM.max); if (d1 === d0) return;
  const ox = cx - (stageRect.left + stageRect.width / 2), oy = cy - (stageRect.top + stageRect.height / 2), kk = camEchelle() * (d0 - d1);
  const cpv = Math.max(0.3, Math.cos(CAMS.yaw === null ? CAM.pitch : CAMS.pitch));
  CAM.dist = d1; CAM.px = clamp(CAM.px + ox * kk, -2, 2); CAM.py = clamp(CAM.py - oy * kk / cpv, -1.4, 1.0); }
/* Déplacement : le point saisi reste sous le doigt (pixels × mètres par pixel à sa profondeur). */
function camPan(dx, dy, z) {
  const kk = camEchelle() * (z || (CAMS.yaw === null ? CAM.dist : CAMS.dist)), cpv = Math.max(0.3, Math.cos(CAMS.yaw === null ? CAM.pitch : CAMS.pitch));
  CAM.px = clamp(CAM.px - dx * kk, -2, 2); CAM.py = clamp(CAM.py + dy * kk / cpv, -1.4, 1.0); }

stage.addEventListener('pointermove', (e) => {
  mouse.x = clamp(((e.clientX - stageRect.left) / stageRect.width) * 2 - 1, -1, 1);
  mouse.y = clamp(-(((e.clientY - stageRect.top) / stageRect.height) * 2 - 1), -1, 1);
  const p = pointers.get(e.pointerId);
  if (!p) return;
  const dx = e.clientX - p.x, dy = e.clientY - p.y;
  p.x = e.clientX; p.y = e.clientY;
  if (TAP.ok && Math.hypot(e.clientX - TAP.x, e.clientY - TAP.y) > 10) TAP.ok = false;
  if (pointers.size === 1 && (e.shiftKey || (e.buttons & 2))) {           // ordinateur : clic droit ou Maj + glisser = déplacer
    if (!camPanZ) camPanZ = camProfondeur(e.clientX - dx, e.clientY - dy);
    camPan(dx, dy, camPanZ); camSnap(['px', 'py']);
  } else if (pointers.size === 1) {
    const dyaw = -dx * 0.005, p0 = CAM.pitch;
    CAM.yaw += dyaw;
    CAM.pitch = clamp(CAM.pitch + dy * 0.004, CAM.pitchMin, CAM.pitchMax);
    const t = (e.timeStamp - CAMV.t) / 1000; CAMV.t = e.timeStamp;       // vitesse du doigt (lissée sur ~40 ms) pour l'élan
    if (t > 0 && t < 0.1) { const a = Math.min(1, t / 0.04); CAMV.yaw += (dyaw / t - CAMV.yaw) * a; CAMV.pitch += ((CAM.pitch - p0) / t - CAMV.pitch) * a; }
    else if (t >= 0.1) { CAMV.yaw = CAMV.pitch = 0; }
    camSnap(['yaw', 'pitch']);
  } else if (pointers.size === 2 && pinchD0 > 0) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    const c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    camZoomVers(pinchDist0 * pinchD0 / Math.max(40, d), c.x, c.y);      // on zoome là où sont les doigts
    // deux doigts qui glissent ensemble : déplacer l'image
    if (pinchC0) camPan(c.x - pinchC0.x, c.y - pinchC0.y, Math.max(0.02, camPanZ - (pinchDist0 - CAM.dist)));   // la caméra a avancé de (d0 − d) : le point saisi est d'autant plus près
    pinchC0 = c;
    camSnap(['dist', 'px', 'py']);
  }
});

function endPointer(e) {
  const seul = pointers.size === 1;
  pointers.delete(e.pointerId);
  pinchD0 = 0; pinchC0 = null; camPanZ = 0;
  if (!pointers.size) stage.classList.remove('dragging');
  if (seul && e.type === 'pointerup') {
    const v = Math.hypot(CAMV.yaw, CAMV.pitch);
    if (e.timeStamp - CAMV.t < 80 && v > 0.3) { const s = Math.min(1, CAMV.max / v); CAMV.yaw *= s; CAMV.pitch *= s; CAMV.on = true; } else { CAMV.yaw = CAMV.pitch = 0; }
    if (TAP.ok && e.timeStamp - TAP.t < 300) { if (TAP.fin && e.timeStamp - TAP.fin < 350) { TAP.fin = 0; cycleFrame(); } else TAP.fin = e.timeStamp; }   // double-tap : corps entier → buste → visage
    TAP.ok = false;
  }
}
stage.addEventListener('pointerup', endPointer);
stage.addEventListener('contextmenu', (e) => e.preventDefault());
stage.addEventListener('pointercancel', endPointer);
/* Molette : même zoom quelle que soit l'unité envoyée (pixels, lignes de ~16 px, pages), le pincement du pavé tactile (Ctrl + molette,
   petits écarts) compte davantage, et un seul évènement ne peut pas faire plus qu'un cran et demi (une rafale ne fait pas sauter la caméra). */
stage.addEventListener('wheel', (e) => {
  e.preventDefault();
  let dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? Math.max(1, stageRect.height) : 1);
  if (e.ctrlKey) dy *= 6;
  camZoomVers(CAM.dist * Math.exp(clamp(dy, -160, 160) * 0.0012), e.clientX, e.clientY);   // la molette zoome vers le curseur
}, { passive: false });

function resize() {
  const w = stage.clientWidth || 1, h = stage.clientHeight || 1;
  renderer.setSize(w, h);
  try { reliefTaille(); } catch (_) {}
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  stageRect = stage.getBoundingClientRect();
}
{ let rq = 0; new ResizeObserver(() => { if (!rq) rq = requestAnimationFrame(() => { rq = 0; resize(); }); }).observe(stage); }
resize();
/* Le texte d'Aiko ne couvre jamais son corps : la scène se resserre au-dessus du texte et des boutons (paliers de 40 px : pas de saccade). */
{
  const ctl = document.querySelector('.controls'), main = document.querySelector('main');
  const fit = () => {
    const panel = document.getElementById('panel');
    const parts = [...ctl.children].filter((c) => c !== panel && !c.hidden && c.offsetHeight);   // le panneau tenues s'ouvre par-dessus
    const h = parts.reduce((a, c) => a + c.offsetHeight + 8, 0) + 20;
    main.style.setProperty('--ctl', Math.ceil(h / 40) * 40 + 'px');
  };
  let fq = 0; const fitL = () => { if (!fq) fq = requestAnimationFrame(() => { fq = 0; fit(); }); };   // hors de la boucle d'observation : pas d'erreur ResizeObserver
  new ResizeObserver(fitL).observe(ctl);
  new MutationObserver(fitL).observe(ctl, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden'] });
  fit();
}
