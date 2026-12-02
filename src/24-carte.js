/* ================= SA CARTE : mini-carte (radar) et grande carte, comme dans les jeux en monde ouvert =================
   Recette des jeux (GTA et autres mondes ouverts) :
   - la carte est une VUE DE DESSUS du vrai monde : une image prise une fois par étage avec une caméra orthographique (toits et étage du dessus
     coupés par un plan de coupe), sur laquelle on redessine nettement les murs et obstacles d'après le plan (ceux que la coupe fait disparaître) ;
   - mini-carte ronde quand on la dirige : centrée sur elle, tournée comme la caméra (le haut = ce qu'on voit devant), sa flèche, le nord, les lieux, le trajet ;
   - grande carte (toucher la mini-carte, ou le demander dans le chat : « montre la carte ») : glisser pour se déplacer, pincer ou molette pour zoomer, rez-de-chaussée / étage ;
     toucher un lieu ou un point libre = elle y va seule (comme poser un point de passage). */
const CARTE = { img: [null, null], grp: null, px: (typeof LOW !== 'undefined' && LOW) ? 1024 : 1536, ouverte: false, etage: 0, vue: null, dest: null, rayon: 13, t: 0, ui: false, ptr: new Map(), geste: null };
const CARTE_LIEUX = { restaurant: ['🍽️', 'Restaurant'], bar: ['🍸', 'Bar'], magasin: ['🛍️', 'Magasin'], dormir: ['🛏️', 'Lit'], canape: ['🛋️', 'Canapé'], courir: ['🏃', 'Tapis de course'],
  banc: ['🏋️', 'Salle de sport'], yoga: ['🧘', 'Yoga'], taichi: ['☯️', 'Tai-chi'], bronzer: ['☀️', 'Transat'], manger: ['🍴', 'Table'], cuisine: ['🧊', 'Cuisine'],
  fitness: ['💪', 'Fitness'], studio: ['🎵', 'Studio'], bassin: ['🌊', 'Piscine intérieure'], jardin: ['🌿', 'Jardin'] };
const CARTE_MUR = /^(mur|e-mur|a-mur|a-galerie|a-cl|poteau|e-poteau|haie|garde|q-.*-(mur|fac|all)|q-voisin|vitre|p-(mur|cl|arcade|pile|cloture|pilier|haie|buis|massif|terrasse-balus|loggia-balus|galerie-balus))/;
function carteBornes() { const W = NAV.n * NAV.pas; return { x0: NAV.x0, z0: NAV.z0, W, k: CARTE.px / W }; }   // k : pixels de l'image par mètre
/* Vue de dessus du monde, une image par étage (rendue une fois ; refaite si le monde est reconstruit). */
function carteCapture() {
  if (!MONDE.group || !NAV.pret || typeof renderer === 'undefined') return false;
  const B = carteBornes(), R = renderer, px = CARTE.px, bx = MONDE.base.x, bz = MONDE.base.z, gy = MONDE.group.position.y;
  const rt = new THREE.WebGLRenderTarget(px, px); rt.texture.colorSpace = THREE.SRGBColorSpace;
  const cam = new THREE.OrthographicCamera(-B.W / 2, B.W / 2, B.W / 2, -B.W / 2, 0.1, 200), cx = B.x0 + B.W / 2 - bx, cz = B.z0 + B.W / 2 - bz;
  cam.up.set(0, 0, -1); cam.position.set(cx, 90 + gy, cz); cam.lookAt(cx, gy, cz); cam.updateMatrixWorld(true);   // le haut de l'image = le nord (-z), la droite = l'est
  const cache = []; for (const o of scene.children) if (o !== MONDE.group && !o.isLight && o.visible) { o.visible = false; cache.push(o); }
  if (typeof FAUNE !== 'undefined' && FAUNE.group && FAUNE.group.visible) { FAUNE.group.visible = false; cache.push(FAUNE.group); }   // ni voitures ni animaux sur la photo de la carte   // elle, son ombre, les aides : rien que le monde
  const sv = { clip: R.clippingPlanes, cc: R.getClearColor(new THREE.Color()), ca: R.getClearAlpha(), fog: scene.fog, bg: scene.background, vis: MONDE.group.visible, rt: R.getRenderTarget(), auto: R.autoClear };
  const buf = new Uint8Array(px * px * 4), coupes = [[new THREE.Plane(new THREE.Vector3(0, -1, 0), 2.2 + gy)], [new THREE.Plane(new THREE.Vector3(0, -1, 0), NAV.hEtage + 2.2 + gy), new THREE.Plane(new THREE.Vector3(0, 1, 0), -(NAV.hEtage - 0.3 + gy))]];
  try {
    scene.fog = null; scene.background = null; MONDE.group.visible = true; R.autoClear = true; R.setClearColor(0x000000, 0);
    for (let f = 0; f < 2; f++) {
      R.clippingPlanes = coupes[f]; R.setRenderTarget(rt); R.clear(); R.render(scene, cam); R.readRenderTargetPixels(rt, 0, 0, px, px, buf);
      const cv = document.createElement('canvas'); cv.width = cv.height = px; const c = cv.getContext('2d'), id = c.createImageData(px, px);
      for (let y = 0; y < px; y++) id.data.set(buf.subarray((px - 1 - y) * px * 4, (px - y) * px * 4), y * px * 4);   // WebGL lit de bas en haut
      const fond = document.createElement('canvas'); fond.width = fond.height = px; const g = fond.getContext('2d');
      g.fillStyle = '#16120f'; g.fillRect(0, 0, px, px);
      if (f === 1 && CARTE.img[0]) { g.globalAlpha = 0.35; g.drawImage(CARTE.img[0], 0, 0); g.globalAlpha = 1; }   // l'étage posé sur le rez-de-chaussée assombri
      c.putImageData(id, 0, 0); g.drawImage(cv, 0, 0); carteMurs(g, f, B); CARTE.img[f] = fond;
    }
  } finally {
    R.setRenderTarget(sv.rt); R.clippingPlanes = sv.clip; R.setClearColor(sv.cc, sv.ca); R.autoClear = sv.auto; scene.fog = sv.fog; scene.background = sv.bg; MONDE.group.visible = sv.vis;
    for (const o of cache) o.visible = true; rt.dispose();
  }
  CARTE.grp = MONDE.group; return true;
}
/* Murs, haies, vitres et grands meubles redessinés d'après le plan (la coupe les fait disparaître de la photo). */
function carteMurs(g, f, B) {
  const H = NAV.hEtage, box = (b) => [(b.x0 - B.x0) * B.k, (b.z0 - B.z0) * B.k, (b.x1 - b.x0) * B.k, (b.z1 - b.z0) * B.k];
  for (const b of NAV.boites || []) {
    const [x, y, w, h] = box(b);
    if (b.eau && !f) { g.fillStyle = 'rgba(64,150,205,.88)'; g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(220,240,250,.8)'; g.lineWidth = 1.5; g.strokeRect(x, y, w, h); continue; }   // l'eau des piscines (transparente vue d'en haut)
    const ici = f ? (b.y0 >= 3.0 && b.y0 < H + 1.8 && b.y1 > H + 0.08) : (b.y1 > 0.08 && b.y0 < 1.8); if (!ici || b.eau || b.rampe) continue;
    if (b.n === 'vitre') { g.fillStyle = 'rgba(150,205,235,.9)'; g.fillRect(x, y, Math.max(w, 2), Math.max(h, 2)); continue; }
    if (CARTE_MUR.test(b.n)) { const W2 = Math.max(w, 2.5), H2 = Math.max(h, 2.5); g.fillStyle = /^(haie|p-haie|p-buis|p-massif)/.test(b.n) ? '#2e4a23' : '#2b2520'; g.fillRect(x, y, W2, H2);   // murs sombres, liseré clair : lisibles sur un sol clair comme sur l'herbe
      g.strokeStyle = 'rgba(255,240,225,.45)'; g.lineWidth = 1; g.strokeRect(x - 0.5, y - 0.5, W2 + 1, H2 + 1); }
    else if (b.y1 > (f ? H : 0) + 2.15) { g.fillStyle = 'rgba(120,98,78,.85)'; g.fillRect(x, y, w, h); }   // grand meuble coupé (armoire…) : on montre sa place
  }
  for (const L of NAV.liens || []) { g.strokeStyle = 'rgba(255,233,214,.75)'; g.lineWidth = 1.5; const x0 = (L.xm - 0.55 - B.x0) * B.k, x1 = (L.xm + 0.55 - B.x0) * B.k;   // l'escalier : ses marches
    for (let z = Math.min(L.zHaut, L.zBas); z <= Math.max(L.zHaut, L.zBas) + 1e-3; z += 0.28) { const y = (z - B.z0) * B.k; g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); } }
}
function carteEtage() { return (MONDE.base.y || 0) > NAV.hEtage / 2 ? 1 : 0; }
function carteFleche(c, x, y, a, r, coul) {   // sa flèche : pointe dans la direction a (angle écran, 0 = haut)
  c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(0, -r); c.lineTo(r * 0.72, r * 0.8); c.lineTo(0, r * 0.38); c.lineTo(-r * 0.72, r * 0.8); c.closePath();
  c.fillStyle = coul || '#ff7a2f'; c.strokeStyle = '#fff'; c.lineWidth = 2; c.fill(); c.stroke(); c.restore();
}
function carteTrajet() { const C = NAV.cible, g = gst; if (!C || !g || !g.nav || g.pilote) return null; const p = navPos(); return [{ x: p.x, z: p.z, f: p.f }].concat(C.ch.slice(C.i)); }
/* ---------- mini-carte ---------- */
function carteMini() {
  const cv = document.getElementById('carte-mini'); if (!cv || cv.hidden) return; const f = carteEtage(), img = CARTE.img[f]; if (!img) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1), D = cv.clientWidth || 112, P = Math.round(D * dpr); if (cv.width !== P) { cv.width = cv.height = P; }
  const c = cv.getContext('2d'), B = carteBornes(), p = navPos(), yaw = CAMS.yaw == null ? CAM.yaw : CAMS.yaw, s = (P / 2) / CARTE.rayon, cy = Math.cos(yaw), sy = Math.sin(yaw);
  const ecr = (x, z) => { const dx = (x - p.x) * s, dz = (z - p.z) * s; return [P / 2 + dx * cy - dz * sy, P / 2 + dx * sy + dz * cy]; };   // tournée comme la caméra : devant = en haut
  c.save(); c.clearRect(0, 0, P, P); c.beginPath(); c.arc(P / 2, P / 2, P / 2 - 1, 0, Math.PI * 2); c.clip(); c.fillStyle = '#16120f'; c.fillRect(0, 0, P, P);
  c.save(); c.translate(P / 2, P / 2); c.rotate(yaw); c.scale(s / B.k, s / B.k); c.translate(-(p.x - B.x0) * B.k, -(p.z - B.z0) * B.k); c.drawImage(img, 0, 0); c.restore();
  const tr = carteTrajet(); if (tr) { c.strokeStyle = '#ffb347'; c.lineWidth = 3 * dpr; c.lineJoin = 'round'; c.beginPath(); tr.forEach((q, i) => { const [x, y] = ecr(q.x, q.z); if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.stroke(); }
  c.font = (13 * dpr) + 'px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const a of VILLA_ACTIONS) { const L = CARTE_LIEUX[a.id]; if (!L) continue; const [x, y] = ecr(a.x, a.z), d = Math.hypot(x - P / 2, y - P / 2); if (d > P / 2 - 8 * dpr) continue; c.globalAlpha = a.f === f ? 1 : 0.4; c.fillText(L[0], x, y); }
  c.globalAlpha = 1; const H = NAV.yaw + poseCur.turn; carteFleche(c, P / 2, P / 2, Math.atan2(Math.sin(H), Math.cos(H)) * -1 + Math.PI + yaw, 8 * dpr);
  { const [nx, ny] = [P / 2 + Math.sin(yaw) * (P / 2 - 9 * dpr), P / 2 - Math.cos(yaw) * (P / 2 - 9 * dpr)]; c.font = 'bold ' + (11 * dpr) + 'px system-ui'; c.fillStyle = '#fff'; c.strokeStyle = 'rgba(0,0,0,.7)'; c.lineWidth = 3; c.strokeText('N', nx, ny); c.fillText('N', nx, ny); }
  c.restore(); c.strokeStyle = 'rgba(244,239,232,.55)'; c.lineWidth = 2 * dpr; c.beginPath(); c.arc(P / 2, P / 2, P / 2 - dpr, 0, Math.PI * 2); c.stroke();
}
/* ---------- grande carte ---------- */
function carteOuvrir() {
  if (!NAV.pret) return false; if (!CARTE.img[0] || CARTE.grp !== MONDE.group) carteCapture(); carteUI(); const o = document.getElementById('carte'); if (!o) return false;
  const p = navPos(); CARTE.etage = carteEtage(); CARTE.vue = { x: p.x, z: p.z, s: Math.max(6, Math.min(40, (o.clientWidth || 360) / 28)) }; CARTE.ouverte = true; o.hidden = false; carteGrande(); return true;
}
function carteFermer() { const o = document.getElementById('carte'); if (o) o.hidden = true; CARTE.ouverte = false; CARTE.ptr.clear(); CARTE.geste = null; }
function carteVersEcran(x, z, V, W, H) { return [W / 2 + (x - V.x) * V.s, H / 2 + (z - V.z) * V.s]; }
function carteGrande() {
  const o = document.getElementById('carte'); if (!o || o.hidden) return; const cv = document.getElementById('carte-cv'), dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = cv.clientWidth || 360, H = cv.clientHeight || 600; if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const c = cv.getContext('2d'), B = carteBornes(), V = CARTE.vue, f = CARTE.etage, img = CARTE.img[f]; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = '#16120f'; c.fillRect(0, 0, W, H);
  if (img) { c.save(); c.translate(W / 2, H / 2); c.scale(V.s / B.k, V.s / B.k); c.translate(-(V.x - B.x0) * B.k, -(V.z - B.z0) * B.k); c.imageSmoothingEnabled = V.s / B.k < 2; c.drawImage(img, 0, 0); c.restore(); }
  const e = (x, z) => carteVersEcran(x, z, V, W, H), tr = carteTrajet();
  if (tr) { c.strokeStyle = '#ffb347'; c.lineWidth = 4; c.lineJoin = 'round'; c.beginPath(); tr.forEach((q, i) => { const [x, y] = e(q.x, q.z); if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.stroke(); }
  if (CARTE.dest && CARTE.dest.f === f) { const [x, y] = e(CARTE.dest.x, CARTE.dest.z); c.fillStyle = '#ffb347'; c.beginPath(); c.arc(x, y, 7, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke(); }
  c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const a of VILLA_ACTIONS) { const L = CARTE_LIEUX[a.id]; if (!L || a.f !== f) continue; const [x, y] = e(a.x, a.z); if (x < -40 || y < -40 || x > W + 40 || y > H + 40) continue;
    c.fillStyle = 'rgba(16,13,10,.78)'; c.beginPath(); c.arc(x, y, 15, 0, Math.PI * 2); c.fill(); c.strokeStyle = 'rgba(244,239,232,.7)'; c.lineWidth = 1.5; c.stroke();
    c.font = '16px system-ui'; c.fillStyle = '#fff'; c.fillText(L[0], x, y + 1);
    if (V.s >= 9) { c.font = '600 11px system-ui'; const tw = c.measureText(L[1]).width + 10; c.fillStyle = 'rgba(16,13,10,.78)'; c.fillRect(x - tw / 2, y + 18, tw, 16); c.fillStyle = '#ffe9d6'; c.fillText(L[1], x, y + 26.5); } }
  const p = navPos(); if (carteEtage() === f) { const [x, y] = e(p.x, p.z), Hh = NAV.yaw + poseCur.turn; carteFleche(c, x, y, Math.PI - Math.atan2(Math.sin(Hh), Math.cos(Hh)), 11); }   // nord en haut : sa direction (sin H, cos H) → angle écran
  c.font = 'bold 13px system-ui'; c.fillStyle = '#fff'; c.fillText('N ↑', W - 26, 18);
  const lb = document.getElementById('carte-etage'); if (lb) lb.textContent = f ? 'Étage' : 'Rez-de-chaussée';
}
/* Toucher la grande carte : un lieu → elle y va faire ce qu'on y fait ; un point libre → elle y marche ; ailleurs → elle ne peut pas y aller. */
function carteToucher(sx, sy) {
  const cv = document.getElementById('carte-cv'), W = cv.clientWidth || 360, H = cv.clientHeight || 600, V = CARTE.vue, f = CARTE.etage;
  let best = null, bd = 24; for (const a of VILLA_ACTIONS) { if (!CARTE_LIEUX[a.id] || a.f !== f) continue; const [x, y] = carteVersEcran(a.x, a.z, V, W, H), d = Math.hypot(x - sx, y - sy); if (d < bd) { bd = d; best = a; } }
  const x = V.x + (sx - W / 2) / V.s, z = V.z + (sy - H / 2) / V.s;
  return carteAller(best ? { id: best.id } : { x, z, f });
}
function carteAller(q) {
  if (typeof PILOTE !== 'undefined' && PILOTE.on) { if (PILOTE.esc) { showToast('Un instant : elle finit l\'escalier'); return false; } piloteSortir(); }
  if (q.id) { const a = VILLA_ACTIONS.find((v) => v.id === q.id); if (!a || !vieFaire(q.id)) { showToast('Elle ne trouve pas de chemin'); return false; }
    CARTE.dest = { x: a.x, z: a.z, f: a.f, id: a.id }; showToast('Elle y va : ' + CARTE_LIEUX[a.id][1].toLowerCase()); carteFermer(); return true; }
  const pr = navProche(q.f, q.x, q.z, 0.6); if (!pr) { showToast('Elle ne peut pas aller là'); return false; }
  if (VIE.act) vieFin(true); const L = navGo(pr.x, pr.z, q.f); if (L == null) { showToast('Elle ne trouve pas de chemin'); return false; }
  CARTE.dest = { x: pr.x, z: pr.z, f: q.f }; VIE.attente = Math.max(VIE.attente, 20); showToast('Elle y va'); carteFermer(); return true;
}
function carteUI() {
  const main = document.querySelector('main'); if (!main) return;
  if (!CARTE.ui) {
    CARTE.ui = true; const st = document.createElement('style'); st.textContent =
      '#carte-mini{position:absolute;right:12px;top:calc(104px + env(safe-area-inset-top));z-index:6;width:112px;height:112px;border-radius:50%;cursor:pointer;touch-action:manipulation;box-shadow:0 2px 12px rgba(0,0,0,.6)}' +
      '#carte{position:absolute;inset:0;z-index:12;background:#100d0a;display:flex;flex-direction:column}#carte[hidden]{display:none}' +
      '#carte-cv{flex:1;width:100%;min-height:0;touch-action:none;cursor:crosshair}' +
      '#carte .barre{display:flex;gap:6px;align-items:center;padding:calc(10px + env(safe-area-inset-top)) 10px 8px}#carte .barre b{flex:1;font-size:16px}' +
      '#carte .barre button,#carte .bas button{min-height:38px;padding:6px 12px;border-radius:999px;border:1px solid #453a31;background:rgba(28,22,17,.9);color:#f4efe8;font-size:14px;cursor:pointer}' +
      '#carte .bas{display:flex;gap:6px;justify-content:center;align-items:center;padding:8px 10px calc(10px + env(safe-area-inset-bottom));font-size:12px;color:#b3a294;flex-wrap:wrap}';
    document.head.appendChild(st);
    const mini = document.createElement('canvas'); mini.id = 'carte-mini'; mini.hidden = true; mini.setAttribute('aria-label', 'Mini-carte : toucher pour ouvrir la carte'); mini.onclick = () => carteOuvrir();
    const o = document.createElement('div'); o.id = 'carte'; o.hidden = true; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Carte de son monde');
    o.innerHTML = '<div class="barre"><b>Son monde</b><button type="button" id="carte-etage">Rez-de-chaussée</button><button type="button" id="carte-elle" aria-label="Centrer sur elle">◎</button><button type="button" id="carte-x" aria-label="Fermer la carte">✕</button></div>' +
      '<canvas id="carte-cv"></canvas><div class="bas"><button type="button" id="carte-moins" aria-label="Dézoomer">－</button><span>Touche un lieu ou un endroit : elle y va.</span><button type="button" id="carte-plus" aria-label="Zoomer">＋</button></div>';
    main.appendChild(mini); main.appendChild(o);
    const zoom = (k, sx, sy) => { const V = CARTE.vue, cv = document.getElementById('carte-cv'), W = cv.clientWidth, H = cv.clientHeight; const s1 = clamp(V.s * k, 3, 80);
      if (sx != null) { const x = V.x + (sx - W / 2) / V.s, z = V.z + (sy - H / 2) / V.s; V.x = x - (sx - W / 2) / s1; V.z = z - (sy - H / 2) / s1; } V.s = s1; carteGrande(); };   // zoom vers le point visé
    o.querySelector('#carte-x').onclick = carteFermer; o.querySelector('#carte-plus').onclick = () => zoom(1.5); o.querySelector('#carte-moins').onclick = () => zoom(1 / 1.5);
    o.querySelector('#carte-etage').onclick = () => { CARTE.etage = CARTE.etage ? 0 : 1; carteGrande(); };
    o.querySelector('#carte-elle').onclick = () => { const p = navPos(); CARTE.vue.x = p.x; CARTE.vue.z = p.z; CARTE.etage = carteEtage(); carteGrande(); };
    const cv = o.querySelector('#carte-cv'), P = CARTE.ptr;
    cv.addEventListener('pointerdown', (e) => { try { cv.setPointerCapture(e.pointerId); } catch (_) {} P.set(e.pointerId, { x: e.offsetX, y: e.offsetY, x0: e.offsetX, y0: e.offsetY, t: performance.now() });
      if (P.size === 2) { const [a, b] = [...P.values()]; CARTE.geste = { d: Math.hypot(a.x - b.x, a.y - b.y), s: CARTE.vue.s }; } });
    cv.addEventListener('pointermove', (e) => { const q = P.get(e.pointerId); if (!q) return; const dx = e.offsetX - q.x, dy = e.offsetY - q.y; q.x = e.offsetX; q.y = e.offsetY;
      if (P.size === 1) { CARTE.vue.x -= dx / CARTE.vue.s; CARTE.vue.z -= dy / CARTE.vue.s; carteGrande(); }
      else if (P.size === 2 && CARTE.geste) { const [a, b] = [...P.values()], d = Math.hypot(a.x - b.x, a.y - b.y); zoom(CARTE.geste.s * d / Math.max(20, CARTE.geste.d) / CARTE.vue.s, (a.x + b.x) / 2, (a.y + b.y) / 2); } });
    const fin = (e) => { const q = P.get(e.pointerId); if (!q) return; P.delete(e.pointerId); if (P.size < 2) CARTE.geste = null;
      if (e.type === 'pointerup' && !P.size && Math.hypot(e.offsetX - q.x0, e.offsetY - q.y0) < 8 && performance.now() - q.t < 500) carteToucher(e.offsetX, e.offsetY); };   // un vrai toucher, pas un glissé
    cv.addEventListener('pointerup', fin); cv.addEventListener('pointercancel', fin);
    cv.addEventListener('wheel', (e) => { e.preventDefault(); zoom(Math.exp(-e.deltaY * 0.0015), e.offsetX, e.offsetY); }, { passive: false });
  }
  const dispo = !!(MONDE.on && MONDE.lieu === 'villa' && NAV.pret && vrm), pil = typeof PILOTE !== 'undefined' && PILOTE.on;
  const mini = document.getElementById('carte-mini'); mini.hidden = !dispo || !pil || CARTE.ouverte;
}
function carteTick(dt) {
  CARTE.t -= dt; if (CARTE.t <= 0) { CARTE.t = 0.25; carteUI(); }
  if (CARTE.dest) { const D = CARTE.dest; if (gst && gst.nav && !gst.pilote) D.vu = true; else if (D.vu || (D.t = (D.t || 0) + dt) > 3) CARTE.dest = null; }   // le point de passage s'efface à l'arrivée
  const pil = typeof PILOTE !== 'undefined' && PILOTE.on;
  if ((pil || CARTE.ouverte) && NAV.pret && (!CARTE.img[0] || CARTE.grp !== MONDE.group) && (CARTE._essai || 0) < performance.now()) { CARTE._essai = performance.now() + 5000; try { carteCapture(); } catch (e) { console.warn('carte', e); } }
  if (pil) carteMini(); if (CARTE.ouverte) carteGrande();
}
(function () {   // Échap ferme la carte (avant le pilote, qui la laisserait sinon)
  window.addEventListener('keydown', (e) => { if (e.code === 'Escape' && CARTE.ouverte) { carteFermer(); e.stopImmediatePropagation(); e.preventDefault(); } }, true);
})();
/* Dans le chat, sans bouton de plus : « montre la carte », « je te dirige », « je te rends la main ». Le message part quand même à son cerveau (elle répond). */
function carteOrdre(texte) {
  const n = ' ' + _nrm(String(texte || '')).replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ') + ' ';
  if (/ (carte|map) /.test(n) && !/ carte (bancaire|bleue|de credit|de visite|postale|sim|graphique|memoire|mere|vitale|d identite|grise) /.test(n) && (/ (ouvre|montre|affiche|voir|vois|regarde|regarder|ou est|ou es|ta|sa) /.test(n) || n.trim().split(' ').length <= 2)) return carteOuvrir();
  if (typeof PILOTE !== 'undefined') {
    if (/ (je (te )?(rends|laisse|lache|libere)|rends? (la|toi la) main|reprends ta (vie|liberte)|arrete le (mode jeu|controle)) /.test(n) && PILOTE.on) { piloteSortir(); return true; }
    if (/ (je (te |vais te )?(dirige|controle|pilote)|prends? le controle|je prends la main|mode (jeu|gta|manette)) /.test(n) && !PILOTE.on) return piloteEntrer();
  }
  return false;
}
