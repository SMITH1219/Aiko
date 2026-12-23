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
  villa: { f: 'villa.json', plan: 'villa-plan.json', s: 1, x: 0, z: 0, ry: 0, solAuto: false, far: 220 },
};
MONDE.lieu = MONDE_LIEUX[window.__lieu] ? window.__lieu : 'villa';   // sa maison ; la chambre seule reste le repli si la villa ne se charge pas
const MONDE_CH = Object.assign({}, MONDE_LIEUX[MONDE.lieu]);
if (window.__mF) MONDE_CH.f = window.__mF; if (window.__mS != null) MONDE_CH.s = window.__mS; if (window.__mZ != null) MONDE_CH.z = window.__mZ; if (window.__mSol === 0) MONDE_CH.solAuto = false;
/* Ce que la cuisson ne contient pas, lu dans le PLAN de la villa (JSON écrit par le script Blender) : ciel, eau de la piscine, vitres, vrais meubles.
   Repère du plan : celui de Blender (x est, y nord, z haut) ; dans la page : (x, z, −y). */
async function mondePlan(o, plan) {
  const G = MONDE.group; MONDE.plan = plan; try { stool.material.visible = false; bedMesh.material.visible = false; } catch (_) {}   // tabouret et lit d'origine : remplacés par les vrais meubles de la maison
  try { navBuild(plan); } catch (e) { console.warn('navigation', e); }
  if (plan.depart && !MONDE._depart) { MONDE._depart = true; const dep = () => { try { navDeplace(plan.depart.x, plan.depart.z); } catch (_) {} }; if (typeof apresCorps === 'function') apresCorps(dep); else dep(); }   // jamais au milieu de la préparation de son corps   // elle commence dans le hall (le point d'origine du plan peut être près d'un mur)
  const cielMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, toneMapped: false, uniforms: {},
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 vD; void main(){ float h = clamp(vD.y, -0.2, 1.0); vec3 hor = vec3(0.80, 0.88, 0.95), zen = vec3(0.24, 0.50, 0.86), sol = vec3(0.62, 0.66, 0.62); vec3 c = h > 0.0 ? mix(hor, zen, pow(h, 0.55)) : mix(hor, sol, clamp(-h * 6.0, 0.0, 1.0)); gl_FragColor = vec4(c, 1.0); }' });
  const ciel = new THREE.Mesh(new THREE.SphereGeometry(120, 32, 16), cielMat); ciel.name = 'ciel'; ciel.renderOrder = -10; ciel.frustumCulled = false; ciel.onBeforeRender = (r, sc, cam) => { ciel.position.set(cam.position.x - G.position.x, 0, cam.position.z - G.position.z); ciel.updateMatrixWorld(); }; G.add(ciel);   // le ciel suit la caméra : jamais coupé, où qu'elle aille
  for (const e of [plan.eau].concat(plan.eaux || []).filter(Boolean)) { const m = new THREE.Mesh(e.r ? new THREE.CircleGeometry(e.r, 48) : new THREE.PlaneGeometry(e.x1 - e.x0, e.y1 - e.y0), new THREE.MeshPhysicalMaterial({ color: 0x35b6c8, transparent: true, opacity: 0.6, roughness: 0.06, metalness: 0, envMapIntensity: 1.2, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; if (e.r) m.position.set(e.cx, e.z, -e.cy); else m.position.set((e.x0 + e.x1) / 2, e.z, -(e.y0 + e.y1) / 2); m.name = 'eau'; m.renderOrder = 2; G.add(m); if (!MONDE.eau) MONDE.eau = m; }
  const mv = new THREE.MeshPhysicalMaterial({ color: 0xd4e6ea, transparent: true, opacity: 0.14, roughness: 0.04, metalness: 0, envMapIntensity: 1.5, side: THREE.DoubleSide, depthWrite: false });
  for (const v of plan.vitres || []) { const ax = v.axe === 'x', m = new THREE.Mesh(new THREE.PlaneGeometry(ax ? v.y1 - v.y0 : v.x1 - v.x0, v.z1 - v.z0), mv); if (ax) { m.rotation.y = Math.PI / 2; m.position.set(v.x, (v.z0 + v.z1) / 2, -(v.y0 + v.y1) / 2); } else m.position.set((v.x0 + v.x1) / 2, (v.z0 + v.z1) / 2, -v.y); m.name = 'vitre'; m.renderOrder = 3; G.add(m); }
  { const cr = document.getElementById('credit'); if (cr && !/Wayfair/.test(cr.textContent)) cr.append(' · Palais : modèle original (textures générées par code ; piano à queue, bibliothèques et lits modélisés par code). Voitures : « Car Concept », Darmstadt Graphics Group, CC BY 4.0 (bibliothèque glTF Khronos ; plaque neutre). Meubles 3D de la bibliothèque glTF Khronos : Wayfair (canapé de velours, fauteuils damassés, pouf de soie, lampe Tiffany, photophores, plat d\'olives ; CC BY 4.0, chaise CC0), Darmstadt Graphics Group (canapé de cuir, plantes ; CC BY 4.0), vase de fleurs (CC0).'); }
  MONDE.objets = (plan.boites || []).filter((b) => !/^(a-|q-|mur|e-mur|poteau|e-poteau|dalle|toit|haie|terrasse|sol-|pelouse|p-(mur|cl|sol|dalle|toit|corniche|col|harpe|bandeau|soubass|balconnet|ferro|caisson|plafond|pilastre|arc|archiv|loggia|perron|terrasse|plage|margelle|bassin|allee|cloture|pilier|grille|haie|buis|massif|canal|parterre|entabl|tympan|rampant|galerie|porte|seuil|pile|chaise|tm-|tabouret|bar-tab|palmier|cypres|transat)|escalier|ratelier|haltere)/.test(b.n) && b.x0 != null).map((b) => ({ id: b.n, type: b.meuble ? 'meuble' : b.eau ? 'eau' : 'objet', x: +((b.x0 + b.x1) / 2).toFixed(2), z: +(-(b.y0 + b.y1) / 2).toFixed(2), w: +(b.x1 - b.x0).toFixed(2), d: +(b.y1 - b.y0).toFixed(2), h: b.z1, y0: b.z0, etage: b.z0 >= 3 ? 1 : 0 }));
  // chaque fichier n'est téléchargé et lu qu'UNE fois, tous en même temps ; chaque meuble en est une copie (géométrie partagée) : 13 bibliothèques = 1 fichier lu
  const _fich = new Map(), charger = (f) => { if (!_fich.has(f)) _fich.set(f, fetch('./monde/' + f.replace(/\.glb$/, '.json')).then((r) => r.json()).then((j) => gltfLoader.parseAsync(mondeB64(j.b64), ''))); return _fich.get(f); };
  for (const m of plan.meubles || []) charger(m.f).catch(() => {});
  for (const m of plan.meubles || []) {
    try { const g = await charger(m.f); const q = g.scene.clone(true); const bb = new THREE.Box3().setFromObject(q), sz = bb.getSize(new THREE.Vector3());
      const k = m.larg ? m.larg / Math.max(sz.x, sz.z, 1e-3) : m.haut ? m.haut / Math.max(sz.y, 1e-3) : 1; q.scale.multiplyScalar(k); q.rotation.y = m.ry || 0; q.updateMatrixWorld(true);
      bb.setFromObject(q); const c = bb.getCenter(new THREE.Vector3()); q.position.x += m.x - c.x; q.position.z += m.z - c.z; q.position.y += m.y - bb.min.y;
      q.traverse((n) => { if (n.isMesh) { mondeUvFix(n); n.castShadow = false; n.receiveShadow = false; if (n.material && n.material.transmission) { n.material.transmission = 0; n.material.transparent = true; n.material.opacity = Math.min(n.material.opacity, 0.32); n.material.depthWrite = false; n.renderOrder = 4; n.material.needsUpdate = true; } } });
      q.name = 'meuble-' + m.id; G.add(q); MONDE.charges.push(m.id);
    } catch (e) { console.warn('monde : meuble absent', m.f, e && e.message); }
  }
}
/* MATIÈRES « TEXTURE RÉPÉTÉE + CARTE DE LUMIÈRE » (recette des jeux : la couleur vient d'une petite texture qui se répète, nette de près ;
   la lumière vient d'une carte cuite à part, en basse résolution). La lumière est encodée dans la carte (L = 8 · v²) et arrive par le canal émissif du glTF.
   Les lampes de la scène (faites pour Aiko) n'éclairent pas ces surfaces : seule leur lumière cuite compte ; l'environnement ne donne que les reflets
   (marbre poli, dorures), atténués là où la pièce est sombre. Même courbe de tons que l'ancienne cuisson : le monde garde son rendu. */
const REFLET = { marbre: 0.55, damier: 0.6, 'marbre-noir': 0.6, 'marbre-plein': 0.5, or: 0.9, parquet: 0.3, acajou: 0.3, mosaique: 0.5, metal: 0.8, noir: 0.5, fer: 0.4, cuir: 0.3, soie: 0.35 };
const _lmCache = new Map();
function mondeMatLumiere(m) {
  if (_lmCache.has(m)) return _lmCache.get(m);
  const base = m.name.slice(2).split('|')[0], lm = m.emissiveMap;
  const q = new THREE.MeshStandardMaterial({ map: m.map || null, color: m.map ? 0xffffff : m.color, roughness: m.roughness, metalness: 0 }); q.name = m.name; q.toneMapped = false;
  if (q.map) { try { q.map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); } catch (_) {} }
  if (lm) { lm.colorSpace = THREE.NoColorSpace; q.lightMap = lm; q.lightMapIntensity = 8 * Math.PI; }
  q.envMapIntensity = REFLET[base] ?? 0.1;
  if (/palme|haie2|lin2/.test(base)) q.side = THREE.DoubleSide;
  q.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvec3 aikoTon(vec3 a){ a *= 0.72; return clamp((a * (2.51 * a + 0.03)) / (a * (2.43 * a + 0.59) + 0.14), 0.0, 1.0); }')
      .replace('#include <lights_fragment_begin>', ['vec3 geometryPosition = - vViewPosition;', 'vec3 geometryNormal = normal;', 'vec3 geometryViewDir = ( isOrthographic ) ? vec3( 0, 0, 1 ) : normalize( vViewPosition );',
        'vec3 geometryClearcoatNormal = vec3( 0.0 );', '#if defined( RE_IndirectDiffuse )', 'vec3 iblIrradiance = vec3( 0.0 ); vec3 irradiance = vec3( 0.0 );', '#endif',
        '#if defined( RE_IndirectSpecular )', 'vec3 radiance = vec3( 0.0 ); vec3 clearcoatRadiance = vec3( 0.0 );', '#endif'].join('\n'))
      .replace('#include <lights_fragment_maps>', THREE.ShaderChunk.lights_fragment_maps
        .replace('vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapIntensity;', 'vec3 lightMapIrradiance = lightMapTexel.rgb * lightMapTexel.rgb * lightMapIntensity;')
        .replace('iblIrradiance += getIBLIrradiance( geometryNormal );', '') + '\n#if defined( USE_LIGHTMAP ) && defined( RE_IndirectSpecular )\nradiance *= clamp( dot( lightMapIrradiance, vec3( 0.2126, 0.7152, 0.0722 ) ) * 0.12, 0.03, 1.0 );\n#endif')
      .replace('#include <colorspace_fragment>', 'gl_FragColor.rgb = aikoTon( gl_FragColor.rgb );\n#include <colorspace_fragment>');
  };
  q.customProgramCacheKey = () => 'aiko-lumiere-cuite';
  _lmCache.set(m, q); return q;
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
    o.traverse((n) => { if (n.isMesh) { mondeUvFix(n); n.castShadow = false; n.receiveShadow = false; const m = n.material; if (m && /^T:/.test(m.name)) { n.material = mondeMatLumiere(m); } else if (m && /^cuit/.test(m.name) && m.map) { n.material = new THREE.MeshBasicMaterial({ map: m.map, toneMapped: false }); n.material.name = m.name; } else if (m) { m.envMapIntensity = 0.15; if (m.emissiveMap) { m.emissiveIntensity = window.__mE ?? 1; } } } });
    // le SOL est mesuré, pas supposé : rayon lancé vers le bas là où elle se tient ; la surface horizontale la plus basse touchée est mise à zéro
    { o.updateMatrixWorld(true); if (C.solAuto) { const rc = new THREE.Raycaster(new THREE.Vector3(0, 50, 0), new THREE.Vector3(0, -1, 0)); const hs = rc.intersectObject(o, true).filter((h) => h.face && Math.abs(h.face.normal.clone().transformDirection(h.object.matrixWorld).y) > 0.9 && h.object.name !== 'Bedroom_Carpet_0');
      if (hs.length) { const sol = Math.min(...hs.map((h) => h.point.y)); o.position.y -= sol; MONDE.sol = +sol.toFixed(3); } } else { o.position.y = 0; MONDE.sol = 0; } }
    o.updateMatrixWorld(true); bb.setFromObject(o); MONDE.boite = { min: bb.min.toArray().map((v) => +v.toFixed(2)), max: bb.max.toArray().map((v) => +v.toFixed(2)) };
    G.add(o); MONDE.chambre = o; MONDE.charges = ['chambre'];
    MONDE.bvhs = []; o.updateMatrixWorld(true); o.traverse((n) => { if (n.isMesh && n.geometry && n.geometry.index && n.material && n.material.name !== 'vitre') { try { n.geometry.boundsTree = new MeshBVH(n.geometry); MONDE.bvhs.push(n); } catch (_) {} } });   // arbre de volumes : le rayon de la caméra ne teste plus chaque triangle du palais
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
  G.traverse((o) => { if (o.isMesh) { mondeUvFix(o); o.castShadow = false; o.receiveShadow = false; o.matrixAutoUpdate = false; o.updateMatrix(); } });   // décor fixe : aucune ombre recalculée, aucun coût par image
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
      o.traverse((n) => { if (n.isMesh) { mondeUvFix(n); n.castShadow = false; n.receiveShadow = false; if (n.material && n.material.transmission) { n.material.transmission = 0; n.material.needsUpdate = true; } } });   // pas de passe de transparence : elle redessinerait toute la scène à chaque image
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
const _mcM = new THREE.Matrix4(), _mcRay = new THREE.Ray(), _mcP = new THREE.Vector3();
function mondeCamera(tx, ty, tz, dt) {
  if (!MONDE.on || MONDE.lieu !== 'villa' || !MONDE.chambre || window.__noCamMur) { MONDE.camK = 1; return; }
  _mcO.set(tx, ty, tz); _mcD.copy(camera.position).sub(_mcO); const D = _mcD.length(); if (D < 0.4) return; _mcD.multiplyScalar(1 / D);
  let hit = Infinity;
  if (MONDE.bvhs && MONDE.bvhs.length) {                       // un rayon par image, à travers l'arbre de volumes de chaque morceau du monde
    _mcR.set(_mcO, _mcD);
    for (const m of MONDE.bvhs) { m.updateWorldMatrix(true, false); _mcM.copy(m.matrixWorld).invert(); _mcRay.copy(_mcR.ray).applyMatrix4(_mcM);
      const h = m.geometry.boundsTree.raycastFirst(_mcRay, THREE.DoubleSide); if (!h) continue; _mcP.copy(h.point).applyMatrix4(m.matrixWorld); const d = _mcP.distanceTo(_mcO); if (d > 1.2 && d < hit) hit = d; }
  } else { _mcR.set(_mcO, _mcD); _mcR.near = 1.2; _mcR.far = D + 0.3; const hs = _mcR.intersectObject(MONDE.chambre, true); if (hs.length) hit = hs[0].distance; }
  const lim = hit < D + 0.3 ? Math.max(1.0, hit - 0.28) : D, veut = Math.min(1, lim / D), k0 = MONDE.camK == null ? 1 : MONDE.camK;   // un obstacle tout près d'elle (rampe, meuble) ne colle pas la caméra contre son corps
  MONDE.camK = veut < k0 ? veut : k0 + (veut - k0) * (1 - Math.exp(-(dt || 0.016) * 4));
  if (MONDE.camK < 0.999) camera.position.copy(_mcO).addScaledVector(_mcD, D * MONDE.camK);
}

/* ================= NAVIGATION : Aiko marche seule dans son monde =================
   Recette classique des jeux (grille + A*, puis chemin « tendu » : on supprime les détours inutiles tant que la ligne droite est libre) :
   - le PLAN de la villa (JSON écrit par le script Blender) donne chaque mur, meuble, vitre et le bassin → une grille de 10 cm par étage,
     où chaque obstacle est épaissi de la demi-largeur de son corps ;
   - les deux étages sont reliés par l'escalier (une seule arête : pied ↔ sommet) ;
   - elle marche avec SA marche existante (mouvement sur place) : c'est ici qu'on la déplace, à la vitesse exacte de sa foulée, pour que
     ses pieds ne glissent pas ; sa direction passe par NAV.yaw (ajouté à l'orientation de sa pose).
   Repère : celui de la page (x, z au sol ; y = hauteur). Sa position réelle = MONDE.base + WORLD. */
const NAV = { yaw: 0, pret: false, pas: 0.1, r: 0.27, x0: -53.5, z0: -47.5, n: 1070, grilles: [], lien: null, liens: [], hEtage: 3.215, vitesse: 1.3, cible: null, etage: 0 };   // 107 m de côté : le parc du palais, la rue et ses commerces
const _navI = (x, z) => { const i = Math.floor((x - NAV.x0) / NAV.pas), j = Math.floor((z - NAV.z0) / NAV.pas); return (i < 0 || j < 0 || i >= NAV.n || j >= NAV.n) ? -1 : j * NAV.n + i; };
const _navX = (k) => NAV.x0 + ((k % NAV.n) + 0.5) * NAV.pas, _navZ = (k) => NAV.z0 + (Math.floor(k / NAV.n) + 0.5) * NAV.pas;
function navBuild(plan) {
  const n = NAV.n, H = NAV.hEtage = plan.hEtage != null ? plan.hEtage : 3.215;
  const B = (plan.boites || []).map((b) => ({ n: b.n, x0: b.x0, x1: b.x1, z0: -b.y1, z1: -b.y0, y0: b.z0, y1: b.z1, eau: b.eau, rampe: b.rampe, pied: b.pied, rond: b.rond ? { x: b.cx, z: -b.cy, r: b.r } : null }));
  for (const v of plan.vitres || []) B.push(v.axe === 'x' ? { n: 'vitre', x0: v.x - 0.03, x1: v.x + 0.03, z0: -v.y1, z1: -v.y0, y0: v.z0, y1: v.z1 } : { n: 'vitre', x0: v.x0, x1: v.x1, z0: -v.y - 0.03, z1: -v.y + 0.03, y0: v.z0, y1: v.z1 });
  const escs = B.filter((b) => b.rampe); NAV.boites = B;
  const fill = (g, b, v, r) => { const i0 = Math.max(0, Math.floor((b.x0 - r - NAV.x0) / NAV.pas)), i1 = Math.min(n - 1, Math.floor((b.x1 + r - NAV.x0) / NAV.pas)), j0 = Math.max(0, Math.floor((b.z0 - r - NAV.z0) / NAV.pas)), j1 = Math.min(n - 1, Math.floor((b.z1 + r - NAV.z0) / NAV.pas));
    const R = b.rond ? b.rond.r + r : 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { if (R && Math.hypot(NAV.x0 + (i + 0.5) * NAV.pas - b.rond.x, NAV.z0 + (j + 0.5) * NAV.pas - b.rond.z) > R) continue; g[j * n + i] = v; } };   // obstacles ronds (fontaines) : un disque, pas leur carré
  // rez-de-chaussée et jardins : tout est libre sauf les obstacles qui montent au-dessus de 8 cm et commencent sous 1,8 m (et l'eau)
  const g0 = new Uint8Array(n * n).fill(1);
  for (const b of B) if (b.y1 > 0.08 && b.y0 < 1.8 || b.eau) fill(g0, b, 0, NAV.r);
  // étage : seuls les planchers sont praticables (lus dans le plan ; sinon l'ancienne villa), moins les trémies d'escalier et ce qui s'y dresse
  const g1 = new Uint8Array(n * n);
  if (plan.sols1) for (const [x0, x1, y0, y1] of plan.sols1) fill(g1, { x0: x0 - 0.32, x1: x1 + 0.32, z0: -y1 - 0.32, z1: -y0 + 0.32 }, 1, 0);   // planchers jointifs, élargis de l'épaisseur d'un mur (les seuils de porte deviennent praticables) (les portes entre deux planchers restent passantes) ; les murs, garde-corps et vides sont des obstacles épaissis
  else if (escs.length) fill(g1, { x0: -6.8 + NAV.r, x1: 6.8 - NAV.r, z0: -4.3 + NAV.r, z1: 4.3 - NAV.r }, 1, 0);
  for (const e of escs) fill(g1, { x0: e.x0 - 0.1, x1: e.x1, z0: e.z0 - (e.pied === 'n' ? 0.06 : 0), z1: e.z1 + (e.pied === 'n' ? 0 : 0.06) }, 0, NAV.r);
  for (const b of B) if (b.y1 > H + 0.08 && b.y0 < H + 1.8 && b.y0 >= H - 0.4) fill(g1, b, 0, NAV.r);
  // chaque escalier : couloir libre du pied (rez-de-chaussée) et du sommet (étage) ; au rez-de-chaussée on n'y entre que par le pied
  NAV.liens = escs.map((e) => { const xm = (e.x0 + e.x1) / 2, nord = e.pied === 'n';   // 'n' : le pied est au nord (z petit dans la page) et l'escalier monte vers le sud
    const pied = { x: xm, z: nord ? e.z0 - 0.45 : e.z1 + 0.45 }, haut = { x: xm, z: nord ? e.z1 + 0.35 : e.z0 - 0.35 }, zBas = nord ? e.z0 : e.z1, zHaut = nord ? e.z1 : e.z0;
    fill(g0, { x0: xm - 0.05, x1: xm + 0.05, z0: Math.min(zBas, pied.z), z1: Math.max(zBas, pied.z) }, 1, 0); fill(g1, { x0: xm - 0.05, x1: xm + 0.05, z0: Math.min(zHaut, haut.z), z1: Math.max(zHaut, haut.z) }, 1, 0);
    return { a: _navI(pied.x, pied.z), b: _navI(haut.x, haut.z), pied, haut, zBas, zHaut, xm, long: Math.abs(zHaut - zBas) }; });
  NAV.lien = NAV.liens[0] || null;
  // ses activités : positions lues dans le plan (le reste — pose, mouvement, durée — reste défini ici)
  if (plan.actions) for (const a of VILLA_ACTIONS) { const p = plan.actions[a.id]; if (p) { a.x = p.x; a.z = p.z; a.f = p.f; a.yaw = p.yaw; if (p.dh != null) a.dh = p.dh; } }
  NAV.grilles = [g0, g1]; NAV.pret = true;
}
function navLibre(f, x, z) { const k = _navI(x, z); return k >= 0 && NAV.grilles[f] && NAV.grilles[f][k] === 1; }
function navProche(f, x, z, rmax) {          // case libre la plus proche d'un point (pour « va au canapé » : on s'arrête devant, pas dedans)
  if (navLibre(f, x, z)) return { x, z }; let best = null, bd = 1e9; const R = Math.ceil((rmax || 2.5) / NAV.pas), i0 = Math.floor((x - NAV.x0) / NAV.pas), j0 = Math.floor((z - NAV.z0) / NAV.pas), g = NAV.grilles[f];
  for (let dj = -R; dj <= R; dj++) for (let di = -R; di <= R; di++) { const i = i0 + di, j = j0 + dj; if (i < 0 || j < 0 || i >= NAV.n || j >= NAV.n || !g[j * NAV.n + i]) continue; const d = di * di + dj * dj; if (d < bd) { bd = d; best = j * NAV.n + i; } }
  return best == null ? null : { x: _navX(best), z: _navZ(best) };
}
function navVue(f, ax, az, bx, bz) {          // la ligne droite est-elle libre ? (échantillonnée tous les 5 cm)
  const d = Math.hypot(bx - ax, bz - az), m = Math.max(1, Math.ceil(d / 0.05)); for (let s = 0; s <= m; s++) { const t = s / m; if (!navLibre(f, ax + (bx - ax) * t, az + (bz - az) * t)) return false; } return true;
}
function navChemin(f0, x0, z0, f1, x1, z1) {   // A* sur les deux étages ; renvoie [{x, z, f, esc?}] ou null
  const n = NAV.n, N = n * n, s = _navI(x0, z0) + f0 * N, t = _navI(x1, z1) + f1 * N; if (s < 0 || t < 0) return null;
  const g = new Float32Array(2 * N).fill(1e9), from = new Int32Array(2 * N).fill(-1), clos = new Uint8Array(2 * N);
  const hx = (k) => { const f = k >= N ? 1 : 0, q = k - f * N, dx = _navX(q) - x1, dz = _navZ(q) - z1; return Math.hypot(dx, dz) + (f !== f1 ? 6 : 0); };
  const heap = [], push = (k, p) => { heap.push([p, k]); let i = heap.length - 1; while (i > 0) { const q = (i - 1) >> 1; if (heap[q][0] <= heap[i][0]) break; [heap[q], heap[i]] = [heap[i], heap[q]]; i = q; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const a = 2 * i + 1, b = a + 1; let m = i; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (b < heap.length && heap[b][0] < heap[m][0]) m = b; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top[1]; };
  g[s] = 0; push(s, hx(s)); let it = 0;
  while (heap.length && it++ < 400000) {
    const k = pop(); if (clos[k]) continue; clos[k] = 1; if (k === t) break;
    const f = k >= N ? 1 : 0, q = k - f * N, i = q % n, j = (q - i) / n, G = NAV.grilles[f];
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= n || b >= n) continue; const q2 = b * n + a; if (!G[q2]) continue;
      if (di && dj && (!G[j * n + a] || !G[b * n + i])) continue;                    // pas de passage en diagonale entre deux coins
      const k2 = q2 + f * N, c = g[k] + (di && dj ? 1.4142 : 1) * NAV.pas; if (c < g[k2]) { g[k2] = c; from[k2] = k; push(k2, c + hx(k2)); } }
    for (const L of NAV.liens) { const o = f === 0 && q === L.a ? L.b + N : f === 1 && q === L.b ? L.a : -1; if (o >= 0) { const c = g[k] + L.long + 0.8; if (c < g[o]) { g[o] = c; from[o] = k; push(o, c + hx(o)); } } }
  }
  if (from[t] < 0 && t !== s) return null;
  const brut = []; for (let k = t; k >= 0; k = from[k]) { const f = k >= N ? 1 : 0, q = k - f * N; brut.push({ x: _navX(q), z: _navZ(q), f }); if (k === s) break; } brut.reverse();
  // chemin tendu, étage par étage (le passage par l'escalier reste un segment à part)
  const out = [brut[0]]; let a = 0;
  while (a < brut.length - 1) { let b = a + 1;
    if (brut[b].f !== brut[a].f) { const q = brut[b]; let li = 0, bd = 1e9; NAV.liens.forEach((L, k) => { const P = q.f ? L.haut : L.pied, d = Math.hypot(P.x - q.x, P.z - q.z); if (d < bd) { bd = d; li = k; } }); out.push(Object.assign({ esc: true, l: li }, q)); a = b; continue; }
    while (b + 1 < brut.length && brut[b + 1].f === brut[a].f && navVue(brut[a].f, brut[a].x, brut[a].z, brut[b + 1].x, brut[b + 1].z)) b++;
    out.push(brut[b]); a = b; }
  return out;
}
function navPos() { return { x: MONDE.base.x + WORLD.x, z: MONDE.base.z + WORLD.z, f: NAV.etage }; }
// hauteur du sol sous elle : étage, ou pente de l'escalier quand elle est dedans
function navHauteur(p, seg) { const L = seg && seg.esc ? NAV.liens[seg.l || 0] : null; if (L) { const t = clamp((p.z - L.zBas) / ((L.zHaut - L.zBas) || 1), 0, 1); return t * NAV.hEtage; } return NAV.etage ? NAV.hEtage : 0; }
/* Va à un point du monde. Renvoie la longueur du chemin (m), ou null s'il n'y en a pas. */
function navGo(x, z, f) {
  if (!NAV.pret || !CLIPS.marche) return null; f = f ? 1 : 0;
  const p = navPos(), dep = navProche(p.f, p.x, p.z, 1.5), arr = navProche(f, x, z, 3); if (!dep || !arr) return null;
  const ch = navChemin(p.f, dep.x, dep.z, f, arr.x, arr.z); if (!ch) return null;
  let long = 0; for (let i = 1; i < ch.length; i++) long += ch[i].esc ? NAV.liens[ch[i].l || 0].long : Math.hypot(ch[i].x - ch[i - 1].x, ch[i].z - ch[i - 1].z);
  if (long < 0.12) return 0;
  if (currentPose !== 'front') { try { setPose('front'); } catch (_) {} }
  freePose = null; NAV.cible = { ch, i: 1, long, fin: false };
  gst = { name: 'marche', t: 0, dur: 1e6, clip: CLIPS.marche, nav: true };
  return +long.toFixed(2);
}
function navVers(id) { const o = (MONDE.objets || []).find((q) => q.id === id); if (!o) return null; const f = o.etage ? 1 : 0;
  const d = navGo(o.x, o.z, f); if (d !== null) return d;
  for (const r of [5, 7, 10]) { const n = navProche(f, o.x, o.z, r); if (n) { const d2 = navGo(n.x, n.z, f); if (d2 !== null) return d2; } }   // (19 déc.) un grand objet (la piscine) n'a aucun sol praticable à moins de 3 m de son centre : on vise son bord
  return null; }
function navDeplace(x, z) { const p = navPos(), mx = x - p.x, mz = z - p.z; WORLD.x += mx; WORLD.z += mz; rig.position.x += mx; rig.position.z += mz; }   // la pose l'amène sur le meuble, sans marcher dedans
function navStop() { if (gst && gst.nav) gst.dur = Math.min(gst.dur, gst.t + 0.6); NAV.cible = null; }
/* Appelé à chaque image par l'application du mouvement de marche (w = enveloppe douce d'entrée et de sortie). */
function navAvance(g, w) {
  if (g.pilote) { if (typeof piloteAvance === 'function') piloteAvance(g, w); return; }   // on la dirige (joystick, clavier) : c'est le pilote qui la déplace
  const C = NAV.cible, dt = Math.min(0.1, Math.max(0, g.t - (g._nt == null ? g.t : g._nt))); g._nt = g.t; if (!C || !dt) return;
  const p = navPos(); let wp = C.ch[C.i], seg = wp;
  let dx = wp.x - p.x, dz = wp.z - p.z, d = Math.hypot(dx, dz);
  while (d < 0.12 && C.i < C.ch.length - 1) { if (wp.esc) NAV.etage = wp.f; C.i++; wp = C.ch[C.i]; seg = wp; dx = wp.x - p.x; dz = wp.z - p.z; d = Math.hypot(dx, dz); }
  if (wp.esc && d < 0.12) NAV.etage = wp.f;
  let reste = d; for (let i = C.i + 1; i < C.ch.length; i++) reste += Math.hypot(C.ch[i].x - C.ch[i - 1].x, C.ch[i].z - C.ch[i - 1].z);
  if (!C.fin && reste < NAV.vitesse * 0.32) { C.fin = true; g.dur = g.t + 0.6; }                      // elle ralentit et s'arrête SUR le point, sans le dépasser
  if (d > 1e-4) {
    const veut = Math.atan2(dx, dz) - poseCur.turn; let e = veut - NAV.yaw; e = Math.atan2(Math.sin(e), Math.cos(e));
    NAV.yaw += clamp(e, -4.5 * dt, 4.5 * dt);                                                        // elle tourne à 260°/s au plus, comme une personne
    const al = Math.max(0, Math.cos(e)), v = NAV.vitesse * w * al * dt, k = Math.min(1, v / d);        // elle n'avance que dans la direction où elle regarde
    const mx = dx * k, mz = dz * k; WORLD.x += mx; WORLD.z += mz; rig.position.x += mx; rig.position.z += mz;
    // cadence des pas = vitesse réelle / vitesse propre de la marche (1,6 m/s mesurée) : le pied d'appui reste où il est posé (avant : 0,6 m/s de glissement)
    const nat = (typeof PILOTE !== 'undefined' && PILOTE.nat && PILOTE.nat[g.name]) || 1.6;
    g.ph = (g.ph != null ? g.ph : 0) + dt * clamp(NAV.vitesse * w * al / nat, 0.3, 1.15);
  }
  const h = navHauteur(navPos(), seg); MONDE.base.y = h;
  if (g.t >= g.dur - 0.02) NAV.cible = null;
}

/* ================= SA VIE DANS LA MAISON : utiliser les meubles, décider seule =================
   Chaque ACTION dit où se placer (point exact, souvent SUR le meuble), dans quelle direction regarder, quoi faire (pose ou mouvement existant)
   et combien de temps. Déroulé : aller (chemin) → entrer (dernier pas, tout droit) → se tourner → faire → se relever.
   Elle choisit seule selon ses BESOINS (ils montent avec le temps, l'action faite les soulage), et chaque activité pratiquée fait monter
   une COMPÉTENCE, gardée sur l'appareil : c'est le début de son évolution par son monde. */
const VILLA_ACTIONS = [
  { id: 'dormir', nom: 'se reposer sur son lit', besoin: 'repos', x: -5.63, z: 0.05, f: 1, yaw: 0, pose: 'bed', dh: 0.26, duree: [35, 70] },
  { id: 'canape', nom: 'se détendre sur le canapé', besoin: 'detente', x: -3.3, z: 1.8, f: 0, yaw: -Math.PI / 2, pose: 'sit', duree: [25, 50] },
  { id: 'courir', nom: 'courir sur le tapis de course', besoin: 'forme', x: 1.6, z: -2.45, f: 1, yaw: Math.PI, clip: 'course', dh: 0.175, duree: [18, 30] },
  { id: 'banc', nom: 'souffler sur le banc de la salle de sport', besoin: 'detente', x: 3.375, z: -2.0, f: 1, yaw: -Math.PI / 2, pose: 'sit', duree: [12, 25] },
  { id: 'yoga', nom: 'faire ses étirements sur le tapis de yoga', besoin: 'forme', x: 3.325, z: 2.0, f: 1, yaw: -Math.PI / 2, clip: 'etirement', duree: [15, 25] },
  { id: 'taichi', nom: 'faire du tai-chi sur la terrasse', besoin: 'forme', x: 6.0, z: 6.5, f: 0, yaw: 0, clip: 'taichi', duree: [18, 30] },
  { id: 'bronzer', nom: 'bronzer au bord de la piscine', besoin: 'repos', x: -6.7, z: 8.0, f: 0, yaw: 0, pose: 'bed', dh: 0.0, duree: [30, 60] },
  { id: 'manger', nom: 's\'asseoir à table', besoin: 'faim', x: 1.7, z: -0.75, f: 0, yaw: Math.PI, pose: 'sit', duree: [20, 35] },
  { id: 'cuisine', nom: 'aller voir dans le frigo', besoin: 'faim', x: -0.6, z: -2.95, f: 0, yaw: Math.PI, duree: [6, 10] },
  { id: 'restaurant', nom: 'aller au restaurant de la rue', besoin: 'faim', x: -17.0, z: -34.6, f: 0, yaw: Math.PI, duree: [14, 24] },                // quartier : la rue devant la villa (locaux encore peu meublés)
  { id: 'bar', nom: 'aller au bar de la rue', besoin: 'detente', x: -1.0, z: -35.6, f: 0, yaw: Math.PI, duree: [12, 22] },
  { id: 'magasin', nom: 'faire un tour au magasin de la rue', besoin: 'detente', x: 15.8, z: -34.0, f: 0, yaw: Math.PI, duree: [10, 18] },
  { id: 'fitness', nom: 's\'étirer dans la salle de fitness de l\'annexe', besoin: 'forme', x: 12.2, z: 3.5, f: 0, yaw: Math.PI / 2, clip: 'etirement', duree: [15, 25] },       // annexe bien-être (gros œuvre : pièces encore vides)
  { id: 'studio', nom: 'aller dans son studio de musique', besoin: 'detente', x: 12.2, z: -4.0, f: 0, yaw: Math.PI / 2, duree: [10, 18] },
  { id: 'bassin', nom: 'regarder l\'eau de la piscine intérieure', besoin: 'detente', x: 8.0, z: 10.2, f: 0, yaw: Math.PI / 2, duree: [10, 18] },
  { id: 'jardin', nom: 'regarder le jardin depuis la terrasse', besoin: 'detente', x: 1.8, z: 5.6, f: 0, yaw: 0, duree: [10, 20] },
];
const VIE = { on: store.get('aiko.vie', '1') !== '0', act: null, phase: '', t: 0, attente: 12, besoins: { repos: 0.2, detente: 0.4, forme: 0.5, faim: 0.3 }, journal: [], comp: {} };
try { Object.assign(VIE.comp, JSON.parse(store.get('aiko.vie.comp', '{}'))); } catch (_) {}
function vieFaire(id) { const a = VILLA_ACTIONS.find((q) => q.id === id); if (!a || !NAV.pret) return false; if (VIE.act) vieFin(true); if (VIE.glisse) { VIE.attendu = id; return true; }   // encore sur un meuble : elle se relève d'abord, puis elle y va
  const L = navGo(a.x, a.z, a.f); if (L == null) return false; VIE.act = a; VIE.phase = 'aller'; VIE.t = 0; VIE.bord = null; return true; }   // déjà sur place (L = 0) : « aller » se termine tout de suite et fixe le bord
function vieFin(coupe) {
  const a = VIE.act; if (!a) return; try { if (typeof vpFinVilla === 'function') vpFinVilla(a, coupe); } catch (_) {} if (gst && (gst.nav || gst.vie)) gst.dur = Math.min(gst.dur, gst.t + 0.5); NAV.cible = null;
  if (a.pose && currentPose === a.pose) { try { setPose('front'); } catch (_) {} }
  if (!coupe && VIE.phase === 'faire') { try { goutsActivite(a, VIE.besoins[a.besoin]); } catch (_) {}   // elle se fait un avis sur ce qu elle vient de vivre
    VIE.comp[a.id] = (VIE.comp[a.id] || 0) + 1; try { store.set('aiko.vie.comp', JSON.stringify(VIE.comp)); } catch (_) {}
    VIE.besoins[a.besoin] = Math.max(0, VIE.besoins[a.besoin] - 0.7); VIE.journal.push({ quand: Date.now(), id: a.id, nom: a.nom }); if (VIE.journal.length > 20) VIE.journal.shift(); }
  VIE.act = null; VIE.phase = ''; VIE.t = 0; VIE.attente = 8 + Math.random() * 18; if (!VIE.glisse) NAV.dh = 0; VIE.bord = null;
}
function vieTick(dt) {
  if (!NAV.pret || !MONDE.on) return;
  if (typeof besoinsTick === 'function') besoinsTick(dt);   // ses besoins façon Sims (20d) : jauges qui baissent, activités qui les remontent
  else for (const k in VIE.besoins) VIE.besoins[k] = Math.min(1, VIE.besoins[k] + dt * (k === 'faim' ? 0.0016 : k === 'repos' ? 0.0011 : 0.0021));
  if (VIE.glisse) {                                                                              // s'asseoir / s'allonger : elle part du BORD du meuble et la pose l'y amène (et l'en ramène) — elle ne marche jamais dedans
    const G = VIE.glisse, w = Math.max(poseCur.sit, poseCur.lie), q = clamp((w - 0.25) / 0.65, 0, 1), k = q * q * (3 - 2 * q); navDeplace(G.bx + (G.x - G.bx) * k, G.bz + (G.z - G.bz) * k);
    if (!VIE.act && w < 0.02) { VIE.glisse = null; NAV.dh = 0; if (VIE.attendu) { const id = VIE.attendu; VIE.attendu = null; vieFaire(id); } }
  }
  const h = (MONDE.base.y || 0) + (NAV.dh || 0) * (VIE.act && !VIE.act.pose ? 1 : poseCur.lie); if (MONDE.group) MONDE.group.position.y += (-h - MONDE.group.position.y) * Math.min(1, dt * 6);
  const a = VIE.act;
  if (!a) {
    if (!VIE.on || window.__nogest || gst || mouthOn || thinking || (typeof LESSON !== 'undefined' && LESSON.on) || currentPose !== 'front') { VIE.attente = Math.max(VIE.attente, 4); return; }
    VIE.attente -= dt; if (VIE.attente > 0) return;
    if (typeof vpGere === 'function' && vpGere()) { VIE.attente = 2; return; }   // sa décision (20b) choisit ; sinon le choix simple ci-dessous
    if (typeof besoinsChoix === 'function') { const q = besoinsChoix(); if (q && !vieFaire(q.id)) VIE.attente = 6; return; }   // choix à la Sims (20d)
    let best = null, bs = -1; for (const q of VILLA_ACTIONS) { const s = VIE.besoins[q.besoin] + Math.random() * 0.35 - (VIE.journal.length && VIE.journal[VIE.journal.length - 1].id === q.id ? 0.6 : 0) + (typeof vieHeure === 'function' ? vieHeure(q) : 0); if (s > bs) { bs = s; best = q; } }
    if (best && !vieFaire(best.id)) VIE.attente = 6; return;
  }
  VIE.t += dt; const marche = gst && gst.nav;
  if (VIE.phase === 'aller') { if (!marche && VIE.t > 0.3) { const p = navPos(); VIE.bord = { x: p.x, z: p.z };
      if (a.pose || Math.hypot(a.x - p.x, a.z - p.z) < 0.06) { VIE.phase = 'tourner'; VIE.t = 0; }       // meuble où l'on s'assoit ou s'allonge : elle reste au bord et se tourne
      else { NAV.cible = { ch: [{ x: p.x, z: p.z, f: a.f }, { x: a.x, z: a.z, f: a.f }], i: 1, long: 1, fin: false }; gst = { name: 'marche', t: 0, dur: 1e6, clip: CLIPS.marche, nav: true }; VIE.phase = 'entrer'; VIE.t = 0; } } }   // tapis de course : elle monte dessus en marchant
  else if (VIE.phase === 'entrer') { if (!VIE.bord) VIE.bord = navPos(); const p = navPos(), D = Math.hypot(a.x - VIE.bord.x, a.z - VIE.bord.z) || 1; NAV.dh = (a.dh || 0) * clamp(1 - Math.hypot(a.x - p.x, a.z - p.z) / D, 0, 1);   // la hauteur monte avec ses pas, sans saut
    if ((!marche && VIE.t > 0.3) || VIE.t > 6) { VIE.phase = 'tourner'; VIE.t = 0; } }
  else if (VIE.phase === 'tourner') { if (!a.pose) { const p = navPos(), k = Math.min(1, dt * 5); if (Math.hypot(a.x - p.x, a.z - p.z) > 0.002) navDeplace(p.x + (a.x - p.x) * k, p.z + (a.z - p.z) * k); }   // la marche s'arrête jusqu'à 6 cm du point : elle finit de s'y placer en se tournant (mesuré : 5,9 cm d'écart au fitness)
    let e = (a.yaw - poseCur.turn) - NAV.yaw; e = Math.atan2(Math.sin(e), Math.cos(e)); NAV.yaw += clamp(e, -3.5 * dt, 3.5 * dt);
    const placee = a.pose || (() => { const p = navPos(); return Math.hypot(a.x - p.x, a.z - p.z) < 0.005; })();   // déjà tournée ne suffit pas : elle doit aussi être sur le point
    if ((Math.abs(e) < 0.03 && placee) || VIE.t > 2.5) { NAV.yaw = a.yaw - poseCur.turn; NAV.dh = a.dh || 0; VIE.phase = 'faire'; VIE.t = 0; VIE.dure = a.duree[0] + Math.random() * (a.duree[1] - a.duree[0]);
      if (a.pose) { const p = navPos(); VIE.glisse = { bx: p.x, bz: p.z, x: a.x, z: a.z }; try { setPose(a.pose); } catch (_) {} } else if (a.clip && CLIPS[a.clip]) { gst = { name: a.clip, t: 0, dur: VIE.dure, clip: CLIPS[a.clip], vie: true }; } } }
  else if (VIE.phase === 'faire') {
    if (a.pose && currentPose !== a.pose && VIE.t > 1) { vieFin(true); return; }                 // l'utilisateur a changé sa pose : elle obéit, l'activité s'arrête
    if (VIE.t >= VIE.dure) { VIE.phase = 'sortir'; VIE.t = 0; if (a.pose) { try { setPose('front'); } catch (_) {} } VIE.phase = 'sortir'; VIE._ok = true; } }
  else if (VIE.phase === 'sortir') {
    if (a.pose) { if (Math.max(poseCur.sit, poseCur.lie) < 0.02 || VIE.t > 6) { VIE.phase = 'faire'; vieFin(false); } }                      // relevée et revenue au bord
    else if (VIE.t > 0.8) { const p = navPos(), b = VIE.bord;
      if (b && Math.hypot(b.x - p.x, b.z - p.z) > 0.06) { NAV.cible = { ch: [{ x: p.x, z: p.z, f: a.f }, { x: b.x, z: b.z, f: a.f }], i: 1, long: 1, fin: false }; gst = { name: 'marche', t: 0, dur: 1e6, clip: CLIPS.marche, nav: true }; VIE.phase = 'retour'; VIE.t = 0; }
      else { VIE.phase = 'faire'; vieFin(false); } } }
  else if (VIE.phase === 'retour') { const p = navPos(), b = VIE.bord || p, D = Math.hypot(a.x - b.x, a.z - b.z) || 1; NAV.dh = (a.dh || 0) * clamp(Math.hypot(b.x - p.x, b.z - p.z) / D, 0, 1);   // elle redescend en marchant
    if ((!marche && VIE.t > 0.3) || VIE.t > 6) { NAV.dh = 0; VIE.phase = 'faire'; vieFin(false); } }
}
(function () {
  const row = document.querySelector('[data-tab="reglages"]'); if (!row || document.getElementById('btn-vie')) return;
  const bt = document.createElement('button'); bt.className = 'chip' + (VIE.on ? ' on' : ''); bt.type = 'button'; bt.id = 'btn-vie'; bt.textContent = 'Vie autonome';
  bt.onclick = () => { VIE.on = !VIE.on; store.set('aiko.vie', VIE.on ? '1' : '0'); bt.classList.toggle('on', VIE.on); if (!VIE.on && VIE.act) vieFin(true); showToast(VIE.on ? 'Elle vit sa vie dans la maison' : 'Elle reste où elle est'); };
  const ref = document.getElementById('btn-monde'); row.insertBefore(bt, ref ? ref.nextSibling : row.firstChild);
})();

/* ---------- physiologie de l'effort : cœur, souffle, fatigue, récupération, endurance ----------
   Ce que fait son corps (marcher, courir, s'allonger, dormir) fait monter ou redescendre son cœur et son souffle,
   la fatigue s'accumule à l'effort et se récupère au repos, et l'entraînement répété améliore son endurance.
   Repères publiés (le reste est un réglage de simulation, pas un modèle clinique) :
   - fréquence cardiaque maximale ≈ 208 − 0,7 × âge (Tanaka, Monahan & Seals, J Am Coll Cardiol 2001) ;
   - fréquence cible = repos + intensité × (max − repos) : réserve cardiaque (Karvonen 1957) ;
   - montée à l'effort ≈ exponentielle simple pour un effort modéré (Trounson et al., Physiol Rep 2017) ;
   - récupération exponentielle, constante de temps 55 à 83 s chez l'adulte selon l'intensité (Baraldi et al., Pediatr Res 1991) ;
   - sujets entraînés : cœur plus lent au repos et réponse plus rapide (même revue, Trounson 2017).
   RÉGLAGES (hypothèses) : âge 25 ans, cœur de repos 62/min, souffle de repos 15/min (= le rythme qu'elle avait déjà), vitesse de fatigue. */
const EFFORT = { age: 25, fc: 62, fr: 15, fatigue: 0, chaleur: 0, intensite: 0.07, pic: 0, minutes: 0, force: null, souffle: 0, ampli: 1, tSauve: 0 };
try { const s = JSON.parse(store.get('aiko.effort', '{}')); if (s.minutes > 0) EFFORT.minutes = s.minutes; if (s.fatigue > 0) EFFORT.fatigue = Math.min(1, s.fatigue); } catch (_) {}
const EFFORT_ACT = { restaurant: 0.05, bar: 0.05, magasin: 0.09, fitness: 0.24, studio: 0.07, bassin: 0.07, courir: 0.72, yoga: 0.22, taichi: 0.25, jardin: 0.15, cuisine: 0.12, banc: 0.1, manger: 0.05, canape: 0.03, bronzer: 0, dormir: 0 };
const EFFORT_CLIP = [[/course|sprint/, 0.72], [/trot/, 0.55], [/saut|pompes|roue|squat/, 0.6], [/dans/, 0.5], [/marche/, 0.28], [/taichi|yoga|etire/, 0.24]];
function effortEndurance() { return 1 - Math.exp(-EFFORT.minutes / 120); }                    // 0 (jamais entraînée) → 1 ; ~63 % après 2 h d'effort cumulé
function effortRepos() { return 62 - 8 * effortEndurance(); }                                 // cœur de repos : 62 → 54/min avec l'entraînement
function effortMax() { return 208 - 0.7 * EFFORT.age; }
function effortIntensite() {                                                                  // part de la réserve cardiaque demandée par ce qu'elle fait, 0..1
  if (EFFORT.force != null) return EFFORT.force;
  const v = typeof VIE !== 'undefined' && VIE.act && VIE.phase === 'faire' ? EFFORT_ACT[VIE.act.id] : null;
  if (v != null) return v;
  if (typeof gst !== 'undefined' && gst) { const n = String(gst.name || ''); for (const [re, i] of EFFORT_CLIP) if (re.test(n)) return i; return gst.nav ? 0.28 : 0.12; }
  return 0.07 - 0.04 * poseCur.sit - 0.07 * poseCur.lie;                                      // debout 0,07 ; assise 0,03 ; allongée 0
}
function effortTick(dt) {
  if (!(dt > 0)) return; dt = Math.min(dt, 0.5);
  const E = EFFORT, I = Math.max(0, Math.min(1, effortIntensite())), e = effortEndurance(); E.intensite = I;
  const dort = typeof VIE !== 'undefined' && VIE.act && VIE.phase === 'faire' && VIE.act.id === 'dormir';
  const ao = typeof AikoAutonomicController !== 'undefined' ? AikoAutonomicController.decalage() : { fc: 0, fr: 0 };   // système autonome (19e) : l'émotion décale le cœur visé, l'effort reste l'effort
  const cible = effortRepos() + I * (effortMax() - effortRepos()) - (dort ? 6 : 0) + ao.fc;
  if (cible > E.fc) E.pic = Math.max(E.pic, I); else E.pic += (I - E.pic) * Math.min(1, dt / 120);
  const tau = cible > E.fc ? 30 - 8 * e : 55 + 35 * E.pic;                                    // montée 30 s (22 s entraînée) ; récupération 55 à 90 s selon l'effort fourni
  E.fc += (cible - E.fc) * (1 - Math.exp(-dt / tau));
  const frC = 15 + 30 * Math.pow(Math.max(0, I - 0.07) / 0.93, 1.2) - (dort ? 3 : 0) + ao.fr;       // debout au repos = 15/min, exactement son rythme d'avant
  E.fr += (frC - E.fr) * (1 - Math.exp(-dt / (frC > E.fr ? 35 : 50)));
  E.chaleur += (I - E.chaleur) * (1 - Math.exp(-dt / 120));
  if (I > 0.35) { E.fatigue = Math.min(1, E.fatigue + (I - 0.35) * 0.004 * (1 - 0.4 * e) * dt); E.minutes += dt / 60; }
  else E.fatigue = Math.max(0, E.fatigue - 0.0004 * (1 - I) * (dort ? 3 : 1 + poseCur.lie) * dt);
  E.souffle = (E.fr - 15) / 60;                                                               // en cycles/s, s'ajoute au rythme de respiration existant (0 au repos)
  E.ampli = 1 + 0.9 * Math.max(0, Math.min(1, (E.fr - 15) / 30));                             // souffle plus ample à l'effort (1 au repos : rien ne change)
  if (typeof VIE !== 'undefined') {                                                           // son corps pèse sur sa vie : fatiguée, elle a besoin de repos, et s'arrête avant l'épuisement
    VIE.besoins.repos = Math.max(VIE.besoins.repos, E.fatigue);
    if (VIE.on && VIE.act && VIE.phase === 'faire' && I > 0.4 && E.fatigue > 0.9) vieFin(false);
  }
  E.tSauve += dt; if (E.tSauve > 20) { E.tSauve = 0; try { store.set('aiko.effort', JSON.stringify({ minutes: +E.minutes.toFixed(2), fatigue: +E.fatigue.toFixed(3) })); } catch (_) {} }
}
function effortEtat() {
  const E = EFFORT;
  return { coeur: Math.round(E.fc), souffle: Math.round(E.fr), fatigue: +E.fatigue.toFixed(3), intensite: +E.intensite.toFixed(2), chaleur: +E.chaleur.toFixed(2),
    endurance: +effortEndurance().toFixed(3), minutesEffort: +E.minutes.toFixed(1), coeurRepos: +effortRepos().toFixed(1), coeurMax: +effortMax().toFixed(1) };
}
function effortPhrase() {                                                                     // ce qu'elle sait de son corps à l'instant, pour sa pensée
  const s = effortEtat(), bouts = ['cœur ' + s.coeur + ' battements/min', 'souffle ' + s.souffle + '/min'];
  if (s.souffle >= 28) bouts.push('tu es essoufflée'); else if (s.coeur > s.coeurRepos + 25) bouts.push('ton cœur bat encore vite');
  if (s.fatigue > 0.7) bouts.push('tu es très fatiguée'); else if (s.fatigue > 0.35) bouts.push('tu sens la fatigue'); else bouts.push('tu es reposée');
  if (s.chaleur > 0.45) bouts.push('tu as chaud');
  let ou = '';
  if (typeof VIE !== 'undefined' && typeof MONDE !== 'undefined' && MONDE.on && typeof NAV !== 'undefined' && NAV.pret) {
    const j = VIE.journal.length ? VIE.journal[VIE.journal.length - 1] : null;
    ou = VIE.act ? ' Tu es dans ta villa, en train de : ' + VIE.act.nom + (VIE.phase !== 'faire' ? ' (tu y vas)' : '') + '.' : j && Date.now() - j.quand < 600000 ? ' Tu es dans ta villa ; tu viens de : ' + j.nom + '.' : ' Tu es dans ta villa.';
  }
  return 'Ton corps en ce moment (calculé selon ce que tu viens de faire) : ' + bouts.join(', ') + ' ; endurance ' + Math.round(s.endurance * 100) + ' % (' + s.minutesEffort + ' min d\'effort cumulé).' + ou + ' N\'en parle que si c\'est naturel ou si on te le demande.';
}

