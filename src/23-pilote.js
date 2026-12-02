/* ================= LA DIRIGER : contrôle à la troisième personne, comme un personnage de jeu (GTA) =================
   Recette des jeux à la troisième personne (GTA, Unity « ThirdPersonController », Unreal « Character Movement ») :
   - l'entrée (joystick à l'écran, ZQSD / WASD, flèches) est RELATIVE À LA CAMÉRA : « haut » = s'éloigner de la caméra ;
   - elle se tourne vers cette direction (vitesse de rotation limitée) et avance là où elle regarde, jamais en crabe ;
   - elle accélère et freine en douceur ; la cadence de ses jambes suit sa vitesse (mesuré : sans ça, le pied d'appui glisse de 0,6 m/s) ;
   - collisions : la même grille que sa navigation (murs, meubles, vitres, eau, bord du monde) ; contre un obstacle elle glisse le long ;
   - escalier : poussée dans son sens au pied ou en haut, elle le monte ou le descend (et le finit si on lâche au milieu) ;
   - la caméra revient doucement derrière elle quand on la fait avancer (pas quand on tourne soi-même la caméra, ni en pas de côté) ;
   - on lui rend la main (🎮, Échap, ou une minute sans commande) : sa vie autonome reprend. Rien de ce qu'elle fait seule n'est retiré. */
const PILOTE = { on: false, fin: false, cle: {}, joy: { x: 0, y: 0, id: null }, court: false, test: null,
  cap: 0, vise: 0, vc: 0, inactif: 0, esc: null, bloque: 0, capBloque: null, sauve: null, uiT: 0,
  marche: 1.45, course: 3.4, escalier: 1.1, nat: { marche: 1.6, course: 3.8 }, repos: 60 };   // nat : vitesse propre de chaque mouvement (pied d'appui mesuré au sol : 1,57-1,62 et 3,78-3,83 m/s)
const _pAng = (a) => Math.atan2(Math.sin(a), Math.cos(a));
function piloteEntree() {
  const K = PILOTE.cle, J = PILOTE.joy, T = PILOTE.test;
  let x = T ? T.x : (K.d ? 1 : 0) - (K.g ? 1 : 0) + J.x, y = T ? T.y : (K.h ? 1 : 0) - (K.b ? 1 : 0) + J.y;
  let m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; m = 1; }
  if (m < 0.15) return { x: 0, y: 0, m: 0, court: false };
  const k = (m - 0.15) / 0.85 / m; x *= k; y *= k; m = Math.min(1, m * k);                     // zone morte du joystick, puis réponse progressive
  return { x, y, m, court: T ? !!T.court : PILOTE.court || !!K.court };
}
function piloteEntrer() {
  if (PILOTE.on || !NAV.pret || !MONDE.on) return false;
  Object.assign(PILOTE, { on: true, fin: false, inactif: 0, vc: 0, esc: null, bloque: 0, capBloque: null });
  PILOTE.sauve = { dist: CAM.dist, pitch: CAM.pitch, py: CAM.py, px: CAM.px };
  const k = body.k || 1; CAM.dist = 4.0 * k; CAM.pitch = 0.22; CAM.py = -0.42 * k; CAM.px = 0; CAM.slow = false; AUTOCAM.saved = null;   // vue de jeu : elle entière, un peu de haut
  CAM.yaw += _pAng(NAV.yaw + poseCur.turn + Math.PI - CAM.yaw);                                    // la caméra passe derrière elle
  piloteUI(true);
  const tactile = (navigator.maxTouchPoints || 0) > 0 || (window.matchMedia && matchMedia('(pointer: coarse)').matches);
  showToast(tactile ? 'Tu la diriges : joystick à gauche, 🏃 pour courir' : 'Tu la diriges : ZQSD ou flèches, Maj pour courir, Échap pour la laisser');
  return true;
}
function piloteSortir(auto) {
  if (!PILOTE.on) return;
  if (PILOTE.esc) { PILOTE.fin = true; return; }                                                  // dans l'escalier : elle le finit d'abord
  PILOTE.on = false; PILOTE.fin = false; PILOTE.cle = {}; PILOTE.joy.x = PILOTE.joy.y = 0; PILOTE.test = null;
  if (gst && gst.pilote && gst.dur > 1e5) gst.dur = gst.t + 0.6;
  if (PILOTE.sauve) { Object.assign(CAM, PILOTE.sauve); PILOTE.sauve = null; }
  if (typeof VIE !== 'undefined') VIE.attente = Math.min(VIE.attente, 4 + Math.random() * 6);   // sa vie reprend dans quelques secondes
  piloteUI(true);
  showToast(typeof VIE !== 'undefined' && VIE.on ? (auto ? 'Sans commande, elle reprend sa vie' : 'Elle reprend sa vie') : 'Tu lui rends la main');
}
/* Ce qu'elle faisait seule s'arrête PROPREMENT avant qu'elle obéisse : elle se relève du canapé, descend du tapis de course… */
function piloteQuitteVie() {
  const a = VIE.act; if (!a) return;
  if (VIE.phase === 'aller' || (VIE.phase === 'tourner' && a.pose)) vieFin(true);                // encore sur le sol libre : on arrête là
  else if (VIE.phase === 'faire') VIE.t = Math.max(VIE.t, VIE.dure || 0);                         // elle termine son geste et ressort par le bord
  else if (VIE.phase === 'entrer' || VIE.phase === 'tourner') { NAV.cible = null; VIE.phase = 'faire'; VIE.t = 0; VIE.dure = 0; }
}
function piloteSurMarches(L, z) { return !!L && z > Math.min(L.zBas, L.zHaut) + 0.02 && z < Math.max(L.zBas, L.zHaut) - 0.02; }   // entre la première et la dernière marche
function piloteClip(nom, old) {
  const c = CLIPS[nom]; if (!c) return;
  let ph = 0; if (old && old.pilote && old.ph != null) { const co = old.clip, u = ((old.ph * co.fps / co.n) % 1 + 1) % 1; ph = u * c.n / c.fps; }   // marche ↔ course : même moment du pas
  const lance = old && old.pilote && old.dur > 1e5;                                               // déjà en mouvement : pas de retour à la pose de repos entre les deux
  freePose = null; gst = { name: nom, t: lance ? 0.5 : 0, dur: 1e6, clip: c, nav: true, pilote: true, ph };
}
function piloteTick(dt) {
  if (PILOTE.uiT -= dt, PILOTE.uiT <= 0) piloteUI();
  if (!PILOTE.on) return;
  if (!NAV.pret || !MONDE.on) { PILOTE.esc = null; piloteSortir(); return; }
  if (typeof VIE !== 'undefined') VIE.attente = Math.max(VIE.attente, 4);                         // sa vie autonome attend qu'on lui rende la main
  let E = piloteEntree(); const g = gst, L = PILOTE.esc ? NAV.liens[PILOTE.esc.l || 0] : null;
  if (PILOTE.esc && L) { const S = PILOTE.esc, z = navPos().z;                                    // lâchée (ou rendue) sur les marches : elle les finit jusqu'en haut ou en bas
    if (E.m && !PILOTE.fin) S.auto = false; else if (S.auto || piloteSurMarches(L, z)) { S.auto = true; E = { x: 0, y: 0, m: 1, court: false, auto: S.sens }; } }
  if (!E.m) { PILOTE.inactif += dt; PILOTE.bloque = 0; PILOTE.capBloque = null; if (g && g.pilote && g.dur > 1e5) g.dur = g.t + 0.6;
    if ((PILOTE.fin && !PILOTE.esc) || (PILOTE.inactif > PILOTE.repos && !PILOTE.esc)) { PILOTE.esc = null; piloteSortir(true); } return; }
  if (PILOTE.fin && !PILOTE.esc) { piloteSortir(); return; }
  PILOTE.inactif = 0;
  if (typeof LESSON !== 'undefined' && LESSON.on) return;
  if (VIE.act) { piloteQuitteVie(); return; }
  if (VIE.glisse) return;                                                                          // elle se relève encore du meuble
  if (currentPose !== 'front') { try { setPose('front'); } catch (_) {} return; }
  if (poseCur.sit > 0.05 || poseCur.lie > 0.05) return;
  if (NAV.cible && g && g.nav && !g.pilote) NAV.cible = null;                                      // un trajet qu'elle faisait seule : on reprend la main
  if (E.auto) PILOTE.cap = E.auto < 0 ? Math.PI : 0;
  else { const yaw = CAMS.yaw == null ? CAM.yaw : CAMS.yaw, dx = Math.cos(yaw) * E.x - Math.sin(yaw) * E.y, dz = -Math.sin(yaw) * E.x - Math.cos(yaw) * E.y; PILOTE.cap = Math.atan2(dx, dz); }   // repère de la caméra affichée
  if (PILOTE.esc && L && !E.auto && Math.abs(Math.cos(PILOTE.cap)) < 0.3) { const z = navPos().z;                 // poussée de côté sur les marches : elle s'arrête (elle ne marche pas sur place)
    if (piloteSurMarches(L, z)) { if (g && g.pilote && g.dur > 1e5) g.dur = g.t + 0.6; return; } }
  if (PILOTE.capBloque != null) { if (Math.abs(_pAng(PILOTE.cap - PILOTE.capBloque)) < 0.4) { if (g && g.pilote && g.dur > 1e5) g.dur = g.t + 0.6; return; } PILOTE.capBloque = null; }   // face au mur : elle attend qu'on change de direction
  const court = E.court && E.m > 0.6 && !PILOTE.esc, nom = court && CLIPS.course ? 'course' : 'marche';
  PILOTE.vise = E.m * (PILOTE.esc ? PILOTE.escalier : court ? PILOTE.course : PILOTE.marche);
  if (!g || !g.pilote || g.dur < 1e5 || g.name !== nom) piloteClip(nom, g);
  if (PILOTE.bloque > 0.35) { PILOTE.capBloque = PILOTE.cap; PILOTE.bloque = 0; if (gst && gst.pilote) gst.dur = gst.t + 0.6; }
  // la caméra revient derrière elle quand on la fait avancer
  if (gst && gst.pilote && PILOTE.vc > 0.15 && !E.auto && !stage.classList.contains('dragging') && performance.now() - AUTOCAM.lastUser > 1200) {
    const av = Math.max(0, E.y / E.m); CAM.yaw += _pAng(NAV.yaw + poseCur.turn + Math.PI - CAM.yaw) * Math.min(1, dt * 1.8 * av * av * Math.min(1, PILOTE.vc / 1.2));
  }
}
/* Appelé par la marche à chaque image (à la place du suivi de chemin) : rotation, vitesse, cadence, collisions, escalier. */
function piloteAvance(g, w) {
  const dt = Math.min(0.1, Math.max(0, g.t - (g._nt == null ? g.t : g._nt))); g._nt = g.t; if (!dt) return;
  const P = PILOTE, arret = g.dur < 1e5 || !P.on, S = P.esc, L = S ? NAV.liens[S.l || 0] : null;
  if (S && !arret) { const a = Math.cos(P.cap); if (a > 0.3) S.sens = 1; else if (a < -0.3) S.sens = -1; }        // dans l'escalier : on peut faire demi-tour
  const cap = S ? (S.sens < 0 ? Math.PI : 0) : P.cap;
  let e = _pAng(cap - poseCur.turn - NAV.yaw); const tr = g.name === 'course' ? 3.6 : 5.0;         // 290°/s en marchant, 205°/s en courant
  if (!arret) { NAV.yaw += clamp(e, -tr * dt, tr * dt); e = _pAng(cap - poseCur.turn - NAV.yaw); }
  let vise = arret ? 0 : P.vise * Math.max(0, Math.cos(e));
  if (S && !arret) { const a = Math.cos(P.cap); if (Math.abs(a) < 0.3 && !(P.fin || !P.on)) vise = 0; }   // poussée de côté au milieu des marches : elle s'arrête
  P.vc += (vise - P.vc) * Math.min(1, dt * (vise > P.vc ? 3.5 : 5));                               // accélère en ~0,3 s, freine en ~0,2 s
  const v = P.vc * w;
  g.ph = (g.ph || 0) + dt * clamp(v / (P.nat[g.name] || 1.6), 0.45, 1.15);                        // la cadence suit la vitesse : le pied d'appui reste où il est posé
  const H = NAV.yaw + poseCur.turn, p = navPos(); let mx = Math.sin(H) * v * dt, mz = Math.cos(H) * v * dt;
  if (S && L) {                                                                                     // dans l'escalier : sur l'axe, la hauteur suit la pente
    const z = p.z + mz, x = p.x + (L.xm - p.x) * Math.min(1, dt * 6); navDeplace(x, z);
    const up = Math.sign(L.zHaut - L.zBas) || -1; MONDE.base.y = clamp((z - L.zBas) / (L.zHaut - L.zBas), 0, 1) * NAV.hEtage;
    const cote = !arret && Math.abs(Math.cos(P.cap)) < 0.3;                                          // poussée de côté avant la première marche : elle sort de l'escalier
    if ((S.sens === -up && (z - L.pied.z) * S.sens >= -0.02) || ((z - L.zBas) * -up > 0.02 && cote)) { NAV.etage = 0; MONDE.base.y = 0; P.esc = null; }
    else if ((S.sens === up && (z - L.haut.z) * S.sens >= -0.02) || ((z - L.zHaut) * up > 0.02 && cote)) { NAV.etage = 1; MONDE.base.y = NAV.hEtage; P.esc = null; }
    return;
  }
  const f = NAV.etage, ici = navLibre(f, p.x, p.z);
  if (ici && (mx || mz) && !navLibre(f, p.x + mx, p.z + mz)) {                                     // obstacle : elle glisse le long (on garde l'axe libre)
    const ax = navLibre(f, p.x + mx, p.z) ? Math.abs(mx) : -1, az = navLibre(f, p.x, p.z + mz) ? Math.abs(mz) : -1;
    if (ax < 0 && az < 0) mx = mz = 0; else if (ax >= az) mz = 0; else mx = 0;
  }
  P.bloque = !arret && P.vise > 0.2 && Math.abs(e) < 0.5 && Math.hypot(mx, mz) < 0.3 * Math.max(v, 0.3) * dt ? P.bloque + dt : 0;
  if (mx || mz) navDeplace(p.x + mx, p.z + mz);
  MONDE.base.y = f ? NAV.hEtage : 0;
  if (!arret) { const q = navPos(), c = Math.cos(P.cap);                                            // au pied ou en haut d'un escalier, poussée dans son sens : elle le prend
    NAV.liens.forEach((L, l) => { if (P.esc || Math.abs(q.x - L.xm) >= 0.45) return; const up = Math.sign(L.zHaut - L.zBas) || -1, dp = Math.abs(L.pied.z - L.zBas);
      if (f === 0 && (q.z - L.zBas) * -up > -0.05 && (q.z - L.zBas) * -up < dp + 0.5 && c * up > 0.6) P.esc = { sens: up, f0: 0, l };
      else if (f === 1 && (q.z - L.zHaut) * up > -0.05 && (q.z - L.zHaut) * up < 0.85 && c * up < -0.6) P.esc = { sens: -up, f0: 1, l }; }); }
}
/* ---------- À l'écran : 🎮 pour prendre la main, joystick (téléphone) et 🏃 courir ---------- */
function piloteUI(force) {
  PILOTE.uiT = 0.25; const main = document.querySelector('main'); if (!main) return;
  let bt = document.getElementById('btn-pilote');
  if (!bt) {
    const st = document.createElement('style'); st.textContent =
      '#btn-pilote{position:absolute;right:12px;z-index:7;width:52px;height:52px;border-radius:50%;border:1px solid #453a31;background:rgba(16,13,10,.86);color:#f4efe8;font-size:24px;line-height:1;cursor:pointer;touch-action:manipulation;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}' +
      '#btn-pilote.on{background:#d5560f;border-color:#d5560f}' +
      '#pilote-run{position:absolute;right:8px;z-index:7;width:64px;height:64px;border-radius:50%;border:1px solid #453a31;background:rgba(16,13,10,.66);color:#f4efe8;font-size:28px;line-height:1;cursor:pointer;touch-action:none;user-select:none;-webkit-user-select:none}' +
      '#pilote-run.on{background:rgba(213,86,15,.88);border-color:#d5560f}' +
      '#pilote-joy{position:absolute;left:14px;z-index:7;width:136px;height:136px;border-radius:50%;border:2px solid rgba(244,239,232,.30);background:rgba(16,13,10,.32);touch-action:none;user-select:none;-webkit-user-select:none}' +
      '#pilote-joy i{position:absolute;left:50%;top:50%;width:60px;height:60px;margin:-30px 0 0 -30px;border-radius:50%;background:rgba(244,239,232,.55);box-shadow:0 2px 10px rgba(0,0,0,.55);transition:transform .12s}' +
      '#pilote-joy.actif i{transition:none}';
    document.head.appendChild(st);
    bt = document.createElement('button'); bt.id = 'btn-pilote'; bt.type = 'button'; bt.textContent = '🎮'; bt.title = 'La diriger'; bt.setAttribute('aria-label', 'La diriger comme un personnage de jeu'); bt.hidden = true;
    bt.onclick = () => { if (PILOTE.on) piloteSortir(); else piloteEntrer(); bt.blur(); };   // le clavier reste aux touches de déplacement
    const run = document.createElement('button'); run.id = 'pilote-run'; run.type = 'button'; run.textContent = '🏃'; run.title = 'Courir'; run.setAttribute('aria-label', 'Courir'); run.hidden = true;
    run.addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); PILOTE.court = !PILOTE.court; run.classList.toggle('on', PILOTE.court); });
    const joy = document.createElement('div'); joy.id = 'pilote-joy'; joy.hidden = true; joy.setAttribute('aria-label', 'Joystick : la faire marcher'); const kn = document.createElement('i'); joy.appendChild(kn);
    const J = PILOTE.joy, maj = (ev) => { const r = joy.getBoundingClientRect(), R = r.width * 0.36; let dx = ev.clientX - (r.left + r.width / 2), dy = ev.clientY - (r.top + r.height / 2); const d = Math.hypot(dx, dy); if (d > R) { dx *= R / d; dy *= R / d; }
      kn.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)'; J.x = dx / R; J.y = -dy / R; };
    const fin = (ev) => { if (ev.pointerId !== J.id) return; J.id = null; J.x = J.y = 0; kn.style.transform = ''; joy.classList.remove('actif'); };
    joy.addEventListener('pointerdown', (ev) => { ev.preventDefault(); ev.stopPropagation(); try { joy.setPointerCapture(ev.pointerId); } catch (_) {} J.id = ev.pointerId; joy.classList.add('actif'); maj(ev); });
    joy.addEventListener('pointermove', (ev) => { if (ev.pointerId === J.id) maj(ev); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) joy.addEventListener(n, fin);
    main.appendChild(joy); main.appendChild(run); main.appendChild(bt);
  }
  const run = document.getElementById('pilote-run'), joy = document.getElementById('pilote-joy'), ctl = document.querySelector('.controls'), pan = document.getElementById('panel'), inp = document.getElementById('chat-input');
  const dispo = !!(MONDE.on && MONDE.lieu === 'villa' && NAV.pret && vrm);
  bt.hidden = !dispo && !PILOTE.on; bt.classList.toggle('on', PILOTE.on);
  const cache = !PILOTE.on || (pan && !pan.hidden) || (inp && document.activeElement === inp);
  const tactile = (navigator.maxTouchPoints || 0) > 0 || (window.matchMedia && matchMedia('(pointer: coarse)').matches) || window.__joy;
  joy.hidden = cache || !tactile; run.hidden = cache; run.classList.toggle('on', PILOTE.court);
  const b = (ctl ? ctl.offsetHeight : 80) + 10; bt.style.bottom = b + 'px'; run.style.bottom = (b + 64) + 'px'; joy.style.bottom = b + 'px';
  if (joy.hidden && PILOTE.joy.id == null) { PILOTE.joy.x = PILOTE.joy.y = 0; }
}
(function () {
  const PK = { KeyW: 'h', ArrowUp: 'h', KeyS: 'b', ArrowDown: 'b', KeyA: 'g', ArrowLeft: 'g', KeyD: 'd', ArrowRight: 'd', ShiftLeft: 'court', ShiftRight: 'court' };   // codes physiques : ZQSD en AZERTY = WASD en QWERTY
  const saisie = (t) => t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
  window.addEventListener('keydown', (e) => { if (!PILOTE.on || saisie(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Escape') { if (typeof CARTE !== 'undefined' && CARTE.ouverte) return; piloteSortir(); return; } /* carte ouverte : Échap ferme la carte, pas le pilote */ const k = PK[e.code]; if (!k) return; PILOTE.cle[k] = true; e.preventDefault(); });
  window.addEventListener('keyup', (e) => { const k = PK[e.code]; if (k) PILOTE.cle[k] = false; });
  window.addEventListener('blur', () => { PILOTE.cle = {}; });
})();
