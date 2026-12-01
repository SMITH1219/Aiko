/* ================= LE MONDE D'AIKO — étape 1 : l'appartement =================
   Module À PART : il ne modifie rien d'Aiko (corps, gestes, toucher, voix, caméra, cerveau). Il ajoute un décor autour d'elle.
   Principe (« origine flottante », comme dans les jeux à grand monde) : Aiko reste toujours près du centre de la scène — c'est ce que
   fait déjà la page (après un déplacement, « la pièce se recentre sur elle »). Ici, c'est le MONDE qui glisse en sens inverse :
   sa position réelle dans l'appartement = MONDE.base (au repos) + WORLD (déplacement du mouvement en cours).
   Règles reprises des jeux faits avec Claude (game-creator) : état du monde lisible en JSON (mondeEtat), simulation séparée du dessin
   (la liste MONDE.objets suffit aux tests), bouton pour tout couper (retour au décor d'origine). */
const MONDE = { on: store.get('aiko.monde', '1') !== '0', group: null, base: { x: 0, z: 0 }, objets: [],
  piece: { x0: -2.6, x1: 2.6, z0: -2.4, z1: 3.0, h: 3.0 } };
function mondeTex(w, h, draw, rx, ry) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx || 1, ry || 1); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/* LA PIÈCE : une chambre complète modélisée par un artiste, éclairage déjà « cuit » dans ses textures (ombres douces, coins sombres) :
   « Minimalistic Modern Bedroom » de dylanheyes (Sketchfab), licence CC BY 4.0. Si le fichier manque, le décor simple de secours prend le relais. */
// Les LIEUX : la chambre (publiée) et la villa (notre propre modèle, en cours — choisie pour l'instant seulement par window.__lieu = 'villa')
const MONDE_LIEUX = {
  chambre: { f: 'chambre.json', s: 0.85, x: 0, z: -2.0, ry: 0, solAuto: true },   // échelle réelle (lit ≈ 1,8 m de large) ; Aiko debout sur le tapis, au pied du lit
  villa: { f: 'villa.json', plan: 'villa-plan.json', s: 1, x: 0, z: 0, ry: 0, solAuto: false, far: 140 },
};
MONDE.lieu = MONDE_LIEUX[window.__lieu] ? window.__lieu : 'villa';   // sa maison ; la chambre seule reste le repli si la villa ne se charge pas
const MONDE_CH = Object.assign({}, MONDE_LIEUX[MONDE.lieu]);
if (window.__mF) MONDE_CH.f = window.__mF; if (window.__mS != null) MONDE_CH.s = window.__mS; if (window.__mZ != null) MONDE_CH.z = window.__mZ; if (window.__mSol === 0) MONDE_CH.solAuto = false;
/* Ce que la cuisson ne contient pas, lu dans le PLAN de la villa (JSON écrit par le script Blender) : ciel, eau de la piscine, vitres, vrais meubles.
   Repère du plan : celui de Blender (x est, y nord, z haut) ; dans la page : (x, z, −y). */
async function mondePlan(o, plan) {
  const G = MONDE.group; MONDE.plan = plan; try { stool.material.visible = false; bedMesh.material.visible = false; } catch (_) {}   // tabouret et lit d'origine : remplacés par les vrais meubles de la maison
  try { navBuild(plan); } catch (e) { console.warn('navigation', e); }
  const cielMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, toneMapped: false, uniforms: {},
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 vD; void main(){ float h = clamp(vD.y, -0.2, 1.0); vec3 hor = vec3(0.80, 0.88, 0.95), zen = vec3(0.24, 0.50, 0.86), sol = vec3(0.62, 0.66, 0.62); vec3 c = h > 0.0 ? mix(hor, zen, pow(h, 0.55)) : mix(hor, sol, clamp(-h * 6.0, 0.0, 1.0)); gl_FragColor = vec4(c, 1.0); }' });
  const ciel = new THREE.Mesh(new THREE.SphereGeometry(120, 32, 16), cielMat); ciel.name = 'ciel'; ciel.renderOrder = -10; ciel.frustumCulled = false; ciel.onBeforeRender = (r, sc, cam) => { ciel.position.set(cam.position.x - G.position.x, 0, cam.position.z - G.position.z); ciel.updateMatrixWorld(); }; G.add(ciel);   // le ciel suit la caméra : jamais coupé, où qu'elle aille
  for (const e of [plan.eau].concat(plan.eaux || []).filter(Boolean)) { const m = new THREE.Mesh(new THREE.PlaneGeometry(e.x1 - e.x0, e.y1 - e.y0), new THREE.MeshPhysicalMaterial({ color: 0x35b6c8, transparent: true, opacity: 0.6, roughness: 0.06, metalness: 0, envMapIntensity: 1.2, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set((e.x0 + e.x1) / 2, e.z, -(e.y0 + e.y1) / 2); m.name = 'eau'; m.renderOrder = 2; G.add(m); if (!MONDE.eau) MONDE.eau = m; }
  const mv = new THREE.MeshPhysicalMaterial({ color: 0xd4e6ea, transparent: true, opacity: 0.14, roughness: 0.04, metalness: 0, envMapIntensity: 1.5, side: THREE.DoubleSide, depthWrite: false });
  for (const v of plan.vitres || []) { const m = new THREE.Mesh(new THREE.PlaneGeometry(v.x1 - v.x0, v.z1 - v.z0), mv); m.position.set((v.x0 + v.x1) / 2, (v.z0 + v.z1) / 2, -v.y); m.name = 'vitre'; m.renderOrder = 3; G.add(m); }
  { const cr = document.getElementById('credit'); if (cr && !/Wayfair/.test(cr.textContent)) cr.append(' · Villa : modèle original. Meubles 3D : Wayfair (CC BY 4.0 / CC0) et Darmstadt Graphics Group d\'après Poly Haven (CC BY 4.0), bibliothèque glTF Khronos.'); }
  MONDE.objets = (plan.boites || []).filter((b) => !/^(a-|q-|mur|e-mur|poteau|e-poteau|dalle|toit|haie|terrasse|sol-)/.test(b.n)).map((b) => ({ id: b.n, type: b.meuble ? 'meuble' : b.eau ? 'eau' : 'objet', x: +((b.x0 + b.x1) / 2).toFixed(2), z: +(-(b.y0 + b.y1) / 2).toFixed(2), w: +(b.x1 - b.x0).toFixed(2), d: +(b.y1 - b.y0).toFixed(2), h: b.z1, y0: b.z0, etage: b.z0 >= 3 ? 1 : 0 }));
  for (const m of plan.meubles || []) {
    try { const j = await (await fetch('./monde/' + m.f.replace(/\.glb$/, '.json'))).json(); const g = await gltfLoader.parseAsync(mondeB64(j.b64), ''); const q = g.scene; const bb = new THREE.Box3().setFromObject(q), sz = bb.getSize(new THREE.Vector3());
      const k = m.larg ? m.larg / Math.max(sz.x, sz.z, 1e-3) : m.haut ? m.haut / Math.max(sz.y, 1e-3) : 1; q.scale.multiplyScalar(k); q.rotation.y = m.ry || 0; q.updateMatrixWorld(true);
      bb.setFromObject(q); const c = bb.getCenter(new THREE.Vector3()); q.position.x += m.x - c.x; q.position.z += m.z - c.z; q.position.y += m.y - bb.min.y;
      q.traverse((n) => { if (n.isMesh) { n.castShadow = false; n.receiveShadow = false; if (n.material && n.material.transmission) { n.material.transmission = 0; n.material.needsUpdate = true; } } });
      q.name = 'meuble-' + m.id; G.add(q); MONDE.charges.push(m.id);
    } catch (e) { console.warn('monde : meuble absent', m.f, e && e.message); }
  }
}
function mondeB64(b64) { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; }
function mondeBuild() {
  if (MONDE.group) return;
  const G = MONDE.group = new THREE.Group(); G.name = 'monde';
  G.position.set(-MONDE.base.x, 0, -MONDE.base.z); G.visible = MONDE.on; scene.add(G);
  // même emballage que son corps (model.json) : le fichier 3D voyage en JSON, seul format accepté partout où la page est hébergée
  fetch('./monde/' + MONDE_CH.f).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then((j) => gltfLoader.parseAsync(mondeB64(j.b64), '')).then((g) => {
    const o = g.scene, C = MONDE_CH; o.scale.setScalar(C.s); o.rotation.y = C.ry; o.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(o); o.position.set(C.x, -bb.min.y + (window.__mY ?? 0), C.z); o.name = 'chambre';
    o.traverse((n) => { if (n.isMesh) { n.castShadow = false; n.receiveShadow = false; const m = n.material; if (m && /^cuit/.test(m.name) && m.map) { n.material = new THREE.MeshBasicMaterial({ map: m.map, toneMapped: false }); n.material.name = m.name; } else if (m) { m.envMapIntensity = 0.15; if (m.emissiveMap) { m.emissiveIntensity = window.__mE ?? 1; } } } });
    // le SOL est mesuré, pas supposé : rayon lancé vers le bas là où elle se tient ; la surface horizontale la plus basse touchée est mise à zéro
    { o.updateMatrixWorld(true); if (C.solAuto) { const rc = new THREE.Raycaster(new THREE.Vector3(0, 50, 0), new THREE.Vector3(0, -1, 0)); const hs = rc.intersectObject(o, true).filter((h) => h.face && Math.abs(h.face.normal.clone().transformDirection(h.object.matrixWorld).y) > 0.9 && h.object.name !== 'Bedroom_Carpet_0');
      if (hs.length) { const sol = Math.min(...hs.map((h) => h.point.y)); o.position.y -= sol; MONDE.sol = +sol.toFixed(3); } } else { o.position.y = 0; MONDE.sol = 0; } }
    o.updateMatrixWorld(true); bb.setFromObject(o); MONDE.boite = { min: bb.min.toArray().map((v) => +v.toFixed(2)), max: bb.max.toArray().map((v) => +v.toFixed(2)) };
    G.add(o); MONDE.chambre = o; MONDE.charges = ['chambre'];
    if (C.far) { camera.far = C.far; camera.updateProjectionMatrix(); }
    if (C.plan) return fetch('./monde/' + C.plan).then((r) => r.json()).then((pl) => mondePlan(o, pl)).then(() => { MONDE.pret = true; });
    MONDE.pret = true;
    const cr = document.getElementById('credit'); if (MONDE.lieu === 'chambre' && cr && !/dylanheyes/.test(cr.textContent)) cr.append(' · Chambre 3D : « Minimalistic Modern Bedroom » par dylanheyes (Sketchfab), CC BY 4.0.');
  }).catch((e) => { console.warn('monde : lieu absent', MONDE.lieu, e && e.message);
    if (MONDE.lieu === 'villa' && !MONDE._repli) { MONDE._repli = true; MONDE.lieu = 'chambre'; for (const k in MONDE_CH) delete MONDE_CH[k]; Object.assign(MONDE_CH, MONDE_LIEUX.chambre); scene.remove(MONDE.group); MONDE.group = null; mondeBuild(); return; }
    try { mondeSecours(); } catch (e2) { console.warn('monde', e2); } });
}
function mondeSecours() {
  const G = MONDE.group, P = MONDE.piece;
  let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const mat = (color, rough, extra) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: rough ?? 0.85, metalness: 0 }, extra || {}));
  // objet posé : boîte (w × h × d) centrée en (x, z), posée à la hauteur y0 ; inscrit dans la liste lue par les tests et, plus tard, par la navigation
  const box = (id, type, x, z, w, h, d, m, y0, solide) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, (y0 || 0) + h / 2, z); o.name = id; G.add(o);
    if (solide !== false) MONDE.objets.push({ id, type, x, z, w, d, h: (y0 || 0) + h }); return o; };
  // --- sol : parquet (lames de 12 cm, teintes légèrement différentes, joints)
  const parquet = mondeTex(512, 512, (c, w, h) => {
    for (let i = 0; i < 8; i++) { let y = -rnd() * 300; while (y < h) { const L = 180 + rnd() * 220, v = 0.86 + rnd() * 0.2;
      c.fillStyle = 'rgb(' + Math.round(168 * v) + ',' + Math.round(124 * v) + ',' + Math.round(84 * v) + ')'; c.fillRect(i * 64, y, 64, L);
      c.strokeStyle = 'rgba(60,38,20,.55)'; c.lineWidth = 1.5; c.strokeRect(i * 64 + 0.5, y + 0.5, 63, L - 1);
      for (let k = 0; k < 14; k++) { c.strokeStyle = 'rgba(70,45,25,' + (0.04 + rnd() * 0.07) + ')'; c.lineWidth = 1; const gx = i * 64 + 4 + rnd() * 56; c.beginPath(); c.moveTo(gx, y + 2); c.lineTo(gx + (rnd() - 0.5) * 5, y + L - 2); c.stroke(); }
      y += L; } }
  }, (P.x1 - P.x0) / 0.96, (P.z1 - P.z0) / 0.96);
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(P.x1 - P.x0, P.z1 - P.z0), mat(0xffffff, 0.62, { map: parquet }));
  sol.rotation.x = -Math.PI / 2; sol.position.set((P.x0 + P.x1) / 2, -0.003, (P.z0 + P.z1) / 2); sol.name = 'sol'; G.add(sol);   // 3 mm sous le zéro : l'ombre d'Aiko (disque existant) reste au-dessus, sans scintillement
  // --- murs : une seule face, tournée vers l'intérieur → vus de dehors ils disparaissent (la caméra peut reculer ou tourner sans être bouchée)
  const mMur = mat(0xb9ae9e, 0.95), mPlinthe = mat(0xf6f3ee, 0.6);
  const mur = (x, z, w, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, P.h), mMur); m.position.set(x, P.h / 2, z); m.rotation.y = ry; G.add(m);
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.09), mPlinthe); pl.position.set(x, 0.045, z); pl.rotation.y = ry; pl.translateZ(0.004); G.add(pl); };
  const cx = (P.x0 + P.x1) / 2, cz = (P.z0 + P.z1) / 2;
  mur(cx, P.z0, P.x1 - P.x0, 0); mur(cx, P.z1, P.x1 - P.x0, Math.PI); mur(P.x0, cz, P.z1 - P.z0, Math.PI / 2); mur(P.x1, cz, P.z1 - P.z0, -Math.PI / 2);
  // --- fenêtre (mur du fond) : ciel du matin + cadre ; pas de vraie lumière ajoutée (l'éclairage de sa peau ne change pas)
  const ciel = mondeTex(64, 128, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#8fc3ee'); g.addColorStop(0.7, '#d9ecf8'); g.addColorStop(1, '#f4ead8'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  const vitre = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.25), new THREE.MeshBasicMaterial({ map: ciel, toneMapped: false })); vitre.position.set(0.9, 1.5, P.z0 + 0.006); G.add(vitre);
  const mCadre = mat(0xf6f3ee, 0.5);
  for (const [w, h, x, y] of [[1.42, 0.06, 0.9, 2.155], [1.42, 0.06, 0.9, 0.845], [0.06, 1.37, 0.22, 1.5], [0.06, 1.37, 1.58, 1.5], [0.04, 1.25, 0.9, 1.5]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), mCadre); b.position.set(x, y, P.z0 + 0.03); G.add(b); }
  // --- tapis sous ses pieds
  const tapis = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.6), mat(0x8c5a4a, 1, { map: mondeTex(128, 128, (c, w, h) => { c.fillStyle = '#b98a78'; c.fillRect(0, 0, w, h); c.strokeStyle = '#f1e2cf'; c.lineWidth = 5; c.strokeRect(9, 9, w - 18, h - 18); c.lineWidth = 2; c.strokeRect(20, 20, w - 40, h - 40); }) }));
  tapis.rotation.x = -Math.PI / 2; tapis.position.set(0, -0.0015, 0.2); G.add(tapis);
  // --- canapé provisoire (boîtes) : visible seulement tant que le vrai modèle n'est pas chargé, ou s'il manque
  const mSofa = mat(0x5c7a8a, 0.95); const prov = MONDE.prov = new THREE.Group(); G.add(prov);
  { const o = box('canape', 'assise', -1.45, -1.95, 1.9, 0.42, 0.85, mSofa); prov.add(o); const d = box('canape-dossier', 'meuble', -1.45, -2.28, 1.9, 0.48, 0.18, mSofa, 0.42, false); prov.add(d); }
  // --- table basse
  const mBois = mat(0x7a5236, 0.55);
  box('table-basse', 'table', -1.45, -0.95, 0.95, 0.05, 0.5, mBois, 0.33);
  for (const [dx, dz] of [[-0.42, -0.2], [0.42, -0.2], [-0.42, 0.2], [0.42, 0.2]]) box('tb-pied', 'meuble', -1.45 + dx, -0.95 + dz, 0.04, 0.33, 0.04, mBois, 0, false);
  // --- lampadaire (mur de droite)
  const mInox = mat(0xd9dde0, 0.35, { metalness: 0.6 });
  const pied = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.5, 8), mat(0x2b2b2b, 0.4, { metalness: 0.7 })); pied.position.set(2.32, 0.75, 0.05); G.add(pied);
  const socle = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.02, 20), mat(0x2b2b2b, 0.4, { metalness: 0.7 })); socle.position.set(2.32, 0.01, 0.05); G.add(socle);
  const abat = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.2, 0.26, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffd9a0, emissiveIntensity: 0.55, roughness: 1, side: THREE.DoubleSide })); abat.position.set(2.32, 1.6, 0.05); G.add(abat);
  MONDE.objets.push({ id: 'lampadaire', type: 'deco', x: 2.32, z: 0.05, w: 0.3, d: 0.3, h: 1.75 });
  // --- tableau (mur de gauche)
  const toile = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.6), new THREE.MeshStandardMaterial({ roughness: 0.9, map: mondeTex(128, 96, (c, w, h) => { c.fillStyle = '#efe6d8'; c.fillRect(0, 0, w, h); for (const [col, x, y, r] of [['#d98e6a', 42, 52, 30], ['#5c7a8a', 84, 40, 24], ['#e3c16f', 70, 66, 14]]) { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, 6.3); c.fill(); } }) }));
  toile.position.set(P.x0 + 0.02, 1.55, -0.5); toile.rotation.y = Math.PI / 2; G.add(toile);
  G.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.matrixAutoUpdate = false; o.updateMatrix(); } });   // décor fixe : aucune ombre recalculée, aucun coût par image
  { const att = () => { if (typeof vrm !== 'undefined' && vrm) mondeModeles(); else setTimeout(att, 400); }; att(); }   // les meubles attendent qu'Aiko soit là : son chargement passe d'abord
}
/* VRAIS MODÈLES 3D (bibliothèque d'exemples glTF du groupe Khronos, modèles photoréalistes de Wayfair et Poly Haven, licences CC0 / CC BY 4.0) :
   chargés APRÈS Aiko, un par un ; chacun est mis à l'échelle réelle, posé au sol et inscrit dans la liste des objets. Un fichier manquant
   n'empêche rien : le décor reste utilisable. */
const MONDE_MODELES = [
  { id: 'canape', type: 'assise', f: 'GlamVelvetSofa.glb', x: -1.45, z: -1.85, ry: Math.PI / 2, larg: 2.1, remplace: true },
  { id: 'fauteuil', type: 'assise', f: 'SheenChair.glb', x: 1.55, z: -1.25, ry: -0.75, haut: 0.95 },
  { id: 'plante', type: 'deco', f: 'DiffuseTransmissionPlant.glb', x: 2.1, z: -2.0, ry: 0.4, haut: 1.25 },
];
async function mondeModeles() {
  MONDE.charges = MONDE.charges || [];
  for (const m of MONDE_MODELES) {
    try {
      const g = await gltfLoader.loadAsync('./monde/' + m.f); const o = g.scene;
      const bb = new THREE.Box3().setFromObject(o), sz = bb.getSize(new THREE.Vector3());
      const k = m.larg ? m.larg / Math.max(sz.x, sz.z, 1e-3) : m.haut ? m.haut / Math.max(sz.y, 1e-3) : 1; o.scale.multiplyScalar(k); o.rotation.y = m.ry || 0; o.updateMatrixWorld(true);
      bb.setFromObject(o); const c = bb.getCenter(new THREE.Vector3()); o.position.x += m.x - c.x; o.position.z += m.z - c.z; o.position.y -= bb.min.y;   // centré sur sa place, posé au sol
      o.traverse((n) => { if (n.isMesh) { n.castShadow = false; n.receiveShadow = false; if (n.material && n.material.transmission) { n.material.transmission = 0; n.material.needsUpdate = true; } } });   // pas de passe de transparence : elle redessinerait toute la scène à chaque image
      o.name = 'modele-' + m.id; MONDE.group.add(o); bb.setFromObject(o); bb.getSize(sz);
      if (m.remplace && MONDE.prov) MONDE.prov.visible = false;
      const old = MONDE.objets.findIndex((q) => q.id === m.id); const rec = { id: m.id, type: m.type, x: m.x, z: m.z, w: +sz.x.toFixed(2), d: +sz.z.toFixed(2), h: +sz.y.toFixed(2), modele: m.f };
      if (old >= 0) MONDE.objets[old] = rec; else MONDE.objets.push(rec);
      MONDE.charges.push(m.id);
    } catch (e) { console.warn('monde : modèle absent', m.f, e && e.message); }
  }
  MONDE.pret = true;
  const cr = document.getElementById('credit'); if (cr && MONDE.charges.length && !/Wayfair/.test(cr.textContent)) cr.append(' · Meubles 3D : Wayfair (CC BY 4.0 / CC0) et Darmstadt Graphics Group d\'après Poly Haven (CC BY 4.0), bibliothèque glTF Khronos.');
}
// appelé par la boucle à l'instant où « la pièce se recentre sur elle » : sa position réelle avance, le monde recule d'autant
function mondeRecentre(dx, dz) { MONDE.base.x += dx; MONDE.base.z += dz; if (MONDE.group) { MONDE.group.position.set(-MONDE.base.x, -(MONDE.base.y || 0), -MONDE.base.z); } }
function mondeSet(on) { MONDE.on = !!on; store.set('aiko.monde', MONDE.on ? '1' : '0'); if (MONDE.on) mondeBuild(); if (MONDE.group) MONDE.group.visible = MONDE.on;
  const bt = document.getElementById('btn-monde'); if (bt) bt.classList.toggle('on', MONDE.on); }
// ÉTAT DU MONDE EN TEXTE (lu par les tests, et plus tard par Aiko pour décider) : où elle est, dans quoi elle se trouve, ce qui l'entoure
function mondeEtat() {
  const P = MONDE.piece, x = MONDE.base.x + WORLD.x, z = MONDE.base.z + WORLD.z, r = 0.22;      // r : demi-largeur de son corps au sol
  const dans = (o) => Math.abs(x - o.x) < o.w / 2 + r && Math.abs(z - o.z) < o.d / 2 + r;
  return { on: MONDE.on, etape: 1, piece: { ...P }, aiko: { x: +x.toFixed(3), z: +z.toFixed(3), pose: currentPose,
      dansLaPiece: x > P.x0 + r && x < P.x1 - r && z > P.z0 + r && z < P.z1 - r, heurte: MONDE.objets.filter(dans).map((o) => o.id) },
    vie: (typeof VIE !== 'undefined' && NAV.pret) ? { autonome: VIE.on, activite: VIE.act ? VIE.act.nom : null, phase: VIE.phase, besoins: Object.fromEntries(Object.entries(VIE.besoins).map(([k, v]) => [k, +v.toFixed(2)])), competences: VIE.comp, journal: VIE.journal.slice(-5).map((j) => j.nom), etage: NAV.etage } : null,
    objets: MONDE.objets.map((o) => ({ ...o, dist: +Math.hypot(o.x - x, o.z - z).toFixed(2) })) };
}
(function () {
  const row = document.querySelector('[data-tab="reglages"]');
  if (row && !document.getElementById('btn-monde')) { const bt = document.createElement('button'); bt.className = 'chip' + (MONDE.on ? ' on' : ''); bt.type = 'button'; bt.id = 'btn-monde'; bt.textContent = 'Monde';
    bt.onclick = () => { mondeSet(!MONDE.on); showToast(MONDE.on ? 'Monde : son appartement' : 'Monde : décor d\'origine'); }; row.insertBefore(bt, row.firstChild); }
  if (MONDE.on) { try { mondeBuild(); } catch (e) { console.warn('monde', e); MONDE.on = false; } }
})();

/* CAMÉRA DANS LA MAISON (le « bras à ressort » des jeux à la troisième personne) : un rayon part d'Aiko vers la caméra ; s'il touche un mur,
   un plafond ou un meuble cuit, la caméra avance juste devant l'obstacle. Elle se rapproche tout de suite, et recule en douceur. */
const _mcR = new THREE.Raycaster(), _mcO = new THREE.Vector3(), _mcD = new THREE.Vector3();
function mondeCamera(tx, ty, tz, dt) {
  if (!MONDE.on || MONDE.lieu !== 'villa' || !MONDE.chambre || window.__noCamMur) { MONDE.camK = 1; return; }
  _mcO.set(tx, ty, tz); _mcD.copy(camera.position).sub(_mcO); const D = _mcD.length(); if (D < 0.4) return; _mcD.multiplyScalar(1 / D);
  _mcR.set(_mcO, _mcD); _mcR.near = 1.2;   /* un obstacle tout près d'elle (rampe, meuble) ne colle pas la caméra contre son corps */ _mcR.far = D + 0.3; const hs = _mcR.intersectObject(MONDE.chambre, true);
  const lim = hs.length ? Math.max(1.0, hs[0].distance - 0.28) : D, veut = Math.min(1, lim / D), k0 = MONDE.camK == null ? 1 : MONDE.camK;
  MONDE.camK = veut < k0 ? veut : k0 + (veut - k0) * (1 - Math.exp(-(dt || 0.016) * 4));
  if (MONDE.camK < 0.999) camera.position.copy(_mcO).addScaledVector(_mcD, D * MONDE.camK);
}
