/* ══ 22e — SES BESOINS NATURELS, DEVANT TOI, SANS AUCUNE GÊNE (H008, 8 déc.) ══
   Elle va à la selle et fait pipi devant toi quand l'envie vient (22d : rectum, vessie) ou quand tu le lui demandes. Elle s'en fiche : aucune pudeur.
   Déroulé réel de la défécation (StatPearls, IRM dynamique) : distension du rectum → réflexe (relâchement du sphincter interne) → elle s'accroupit
   (accroupie, moins d'effort et plus rapide qu'assise [R]) → poussée : souffle retenu, abdominaux, l'angle anorectal s'ouvre (~120° [R]),
   le plancher descend, le sphincter externe se relâche → passage (~15 à 25 s par expulsion [R]) → soulagement. Une selle de type 4 (Bristol :
   lisse, en boudin) apparaît au sol sous elle. Pipi : relâchement, bruit d'écoulement (débit maximal typique > 25 mL/s chez la femme [R],
   moyen ~15 mL/s [M]), vessie vidée. Rien n'est montré entre ses fesses ni entre ses cuisses (ligne 1) : on voit son corps, son visage, le sol. */
const BN = window.__BN = { en: null, objets: [], n: { selle: 0, pipi: 0 }, tAuto: 0 };
if (typeof GLB_EXPR !== 'undefined') Object.assign(GLB_EXPR, {
  pousse: { browDownLeft: 0.55, browDownRight: 0.55, eyeSquintLeft: 0.6, eyeSquintRight: 0.6, mouthPressLeft: 0.7, mouthPressRight: 0.7, noseSneerLeft: 0.2, noseSneerRight: 0.2 },
  soulage: { eyeBlinkLeft: 0.55, eyeBlinkRight: 0.55, mouthSmileLeft: 0.3, mouthSmileRight: 0.3, browInnerUp: 0.25 } });
function bnSol() { try { const t = [bones.lToes, bones.rToes, bones.lFoot, bones.rFoot].filter(Boolean).map((b) => b.getWorldPosition(new THREE.Vector3()).y); if (t.length) return Math.min(...t) - 0.025; } catch (_) {} return typeof SQ !== 'undefined' && SQ.uFloor ? SQ.uFloor.value : 0; }   // le sol réel sous ses pieds (mesuré : le repère du sol restait à 0, 12 cm sous le carrelage)
function bnSon(genre, dur) {   // plop au sol, ou écoulement (bruit filtré qui varie)
  try { const ac = (typeof plaisirAC === 'function' && plaisirAC()) || null; if (!ac || ac.state !== 'running') return; const sr = ac.sampleRate, n = Math.floor(sr * (genre === 'plop' ? 0.35 : dur)), b = ac.createBuffer(1, n, sr), x = b.getChannelData(0);
    if (genre === 'plop') { for (let i = 0; i < n; i++) { const t = i / sr; x[i] = (Math.sin(2 * Math.PI * (180 - 200 * t) * t) * 0.8 + (Math.random() * 2 - 1) * 0.35) * Math.exp(-t * 18); } }
    else { let lp = 0; for (let i = 0; i < n; i++) { const t = i / sr, a = Math.min(1, t / 0.4) * Math.min(1, (dur - t) / 0.8) * (0.8 + 0.2 * Math.sin(t * 3.1) + 0.08 * Math.sin(t * 17)); lp += ((Math.random() * 2 - 1) - lp) * 0.6; x[i] = (Math.random() * 2 - 1 - lp) * a; } }
    const s = ac.createBufferSource(); s.buffer = b; const f = ac.createBiquadFilter(); f.type = genre === 'plop' ? 'lowpass' : 'bandpass'; f.frequency.value = genre === 'plop' ? 900 : 4200; f.Q.value = genre === 'plop' ? 0.7 : 0.6;
    const g = ac.createGain(); g.gain.value = genre === 'plop' ? 0.35 : 0.1; s.connect(f).connect(g).connect(ac.destination); s.start(); } catch (_) {} }
/* une selle (type 4 de Bristol) : boudin lisse et légèrement bosselé, 1,2 à 1,6 cm de rayon, souvent courbé ; couleur et brillance d'une selle normale */
function bnSelle(vol) {
  const T = THREE, L = Math.min(0.2, 0.07 + vol / 900), r = 0.012 + Math.random() * 0.004, pts = [], cb = (Math.random() * 2 - 1) * 0.9;
  for (let i = 0; i <= 8; i++) { const u = i / 8; pts.push(new T.Vector3(Math.sin(u * cb * 2) * L * 0.35, 0, u * L)); }
  const g = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 48, r, 14, false), P = g.attributes.position, N = g.attributes.normal, ph = Math.random() * 9;
  for (let i = 0; i < P.count; i++) { const j = Math.floor(i / 15) / 48, bout = Math.min(1, Math.min(j, 1 - j) * 9), k = (0.82 + 0.18 * bout) * (1 + 0.06 * Math.sin(j * 31 + ph) + 0.03 * Math.sin(i * 1.7));
    const c = new T.Vector3().fromBufferAttribute(P, i), n = new T.Vector3().fromBufferAttribute(N, i); c.addScaledVector(n, r * (k - 1)); P.setXYZ(i, c.x, c.y, c.z); }
  g.computeVertexNormals();
  const tons = [0x5a3a1f, 0x6b4527, 0x4e3118], m = new T.MeshStandardMaterial({ color: tons[Math.floor(Math.random() * 3)], roughness: 0.42, metalness: 0 });
  const o = new T.Mesh(g, m); const cap = (p) => { const s = new T.Mesh(new T.SphereGeometry(r * 0.85, 12, 10), m); s.position.copy(p); o.add(s); }; cap(pts[0]); cap(pts[pts.length - 1]);
  return o;
}
function bnLacher(vol) {
  try { if (typeof scene === 'undefined' || !bones || !bones.hips) return; const o = bnSelle(vol), h = bones.hips.getWorldPosition(new THREE.Vector3());
    const q = bones.hips.getWorldQuaternion(new THREE.Quaternion()), arr = new THREE.Vector3(0, -0.09, -0.07).applyQuaternion(q); o.position.copy(h).add(arr); o.rotation.set(Math.PI / 2 * 0.9, Math.random() * Math.PI * 2, 0);
    o.userData = { v: 0, t: 0, posee: false }; scene.add(o); BN.objets.push(o); } catch (_) {} }
function bnTickObjets(dt) {
  const sol = bnSol();
  for (let i = BN.objets.length - 1; i >= 0; i--) { const o = BN.objets[i], U = o.userData; U.t += dt;
    if (!U.posee) { U.v += 9.81 * dt; o.position.y -= U.v * dt; o.rotation.x += (0 - o.rotation.x) * Math.min(1, dt * 4); if (o.position.y <= sol + 0.012) { o.position.y = sol + 0.012; U.posee = true; o.rotation.x = 0; o.scale.set(1.05, 0.88, 1); bnSon('plop'); } }
    if (U.t > 150) { o.traverse((x) => { if (x.material) x.material.transparent = true; }); const a = Math.max(0, 1 - (U.t - 150) / 3); o.traverse((x) => { if (x.material) x.material.opacity = a; }); if (a <= 0) { scene.remove(o); BN.objets.splice(i, 1); } } } }
function bnDemarrer(quoi, cause) {
  if (BN.en) return false; const A = window.__ANO; if (!A) return false;
  const selle = quoi === 'selle', vol = selle ? Math.max(25, A.rect) : Math.max(60, A.vessie);
  const nb = selle ? Math.max(1, Math.min(3, Math.round(vol / 70))) : 1, dur = selle ? 2 + nb * 11 + 4 : 2 + vol / 15 + 3;
  BN.en = { quoi, t: 0, dur, vol, nb, k: 0, cause, phase: 'installe' }; BN.n[selle ? 'selle' : 'pipi']++;
  try { freePose = POSTURES.accroupie; postureT = dur + 1.5; } catch (_) {}
  try { if (typeof anoJournal === 'function') anoJournal((selle ? 'selle' : 'pipi') + ' devant toi (' + cause + ')'); } catch (_) {}
  return true;
}
function bnTick(dt) {
  bnTickObjets(dt); const A = window.__ANO; if (!A) return;
  // de lui-même : quand l'envie devient pressante, elle y va, où qu'elle soit, devant toi
  if (!BN.en && Date.now() - BN.tAuto > 10 * 60000 && (A.envie() > 1.55 || A.vessieN() > 1.15) && !(window.__SEANCE && window.__SEANCE.en)) { BN.tAuto = Date.now(); bnDemarrer(A.envie() > 1.55 ? 'selle' : 'pipi', 'envie pressante'); }
  const E = BN.en; if (!E) return; E.t += dt; const t = E.t;
  if (E.quoi === 'selle') {
    const t0 = 2, cyc = 11, i = Math.floor((t - t0) / cyc), u = (t - t0) - i * cyc;
    if (t < t0) { E.phase = 'installe'; }
    else if (i < E.nb) { const pousse = u < 7; E.phase = pousse ? 'pousse' : 'souffle';
      setExpr('pousse', pousse ? Math.min(0.9, u / 1.2) * (u > 6 ? (7 - u) : 1) : 0); window.__brTientBN = pousse && u > 0.6 && u < 6.2;
      A.eas = 0; A.ias = Math.min(A.ias, pousse ? 0.5 : 0.8);
      try { if (typeof ANAT !== 'undefined' && ANAT.actif) { const c = pousse ? 'poussee' : 'repos'; if (ANAT.commande !== c) anatCommande(c); } } catch (_) {}
      if (pousse && u > 4.2 && E.k === i) { E.k++; const part = E.vol / E.nb; A.rect = Math.max(4, A.rect - part); A.adapt = 0; bnLacher(part); } }
    else { E.phase = 'soulagee'; setExpr('pousse', 0); window.__brTientBN = false; setExpr('soulage', Math.min(0.8, (t - (t0 + E.nb * cyc)) * 0.6)); }
  } else {
    const t0 = 2, fin = 2 + E.vol / 15; E.phase = t < t0 ? 'installe' : t < fin ? 'pipi' : 'soulagee';
    if (t >= t0 && !E.son) { E.son = true; bnSon('pipi', E.vol / 15); }
    if (E.phase === 'pipi') A.vessie = Math.max(15, A.vessie - 15 * dt); else if (E.phase === 'soulagee') setExpr('soulage', Math.min(0.7, (t - fin) * 0.6));
  }
  if (t >= E.dur) { setExpr('pousse', 0); setExpr('soulage', 0); window.__brTientBN = false; try { if (typeof ANAT !== 'undefined' && ANAT.actif && ANAT.commande === 'poussee') anatCommande('repos'); } catch (_) {}
    try { if (typeof BESOINS !== 'undefined' && BESOINS.v && typeof BESOINS.v.confort === 'number') BESOINS.v.confort = Math.min(100, BESOINS.v.confort + 8); } catch (_) {}
    BN.dernier = { quoi: E.quoi, t: Date.now() }; BN.en = null; }
}
{ let tp = performance.now(); const boucle = () => { const n = performance.now(), dt = Math.min(0.25, (n - tp) / 1000) * (window.__bnX || 1); tp = n; try { bnTick(dt); } catch (e) { if (window.__tlErr) console.warn('besoins naturels', e); } requestAnimationFrame(boucle); }; requestAnimationFrame(boucle); }
BN.demarrer = bnDemarrer; BN._pas = (s, h) => { for (let x = 0; x < s; x += h || 0.1) bnTick(h || 0.1); };
if (typeof brainContext === 'function') { const _bc = brainContext; brainContext = function () { const r = _bc.apply(this, arguments); let x = '';
  try { const E = BN.en; if (E) x = E.quoi === 'selle' ? { installe: 'Tu t\'accroupis devant lui pour aller à la selle, sans aucune gêne.', pousse: 'Tu pousses, souffle retenu, le visage crispé par l\'effort.', souffle: 'Tu reprends ton souffle entre deux poussées.', soulagee: 'Tu as fini, tu te sens soulagée et légère.' }[E.phase] || '' : { installe: 'Tu t\'accroupis devant lui pour faire pipi, sans aucune gêne.', pipi: 'Tu fais pipi devant lui, détendue, ça fait du bien.', soulagee: 'Tu as fini ton pipi, soulagée.' }[E.phase] || '';
    else if (BN.dernier && Date.now() - BN.dernier.t < 60000) x = BN.dernier.quoi === 'selle' ? 'Tu viens d\'aller à la selle devant lui, ça ne t\'a fait ni chaud ni froid.' : 'Tu viens de faire pipi devant lui, sans gêne.';
    if (x) x += ' Tu n\'as aucune pudeur là-dessus : tu en parles franchement si ça vient.'; } catch (_) {}
  return x ? r + '\n' + x : r; }; }
if (typeof directGesture === 'function') { const _dg = directGesture; directGesture = function (t) {
  try { const s = String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    if (/\b(fais|fait|va faire|vas faire|faire|chie|chier)\b.{0,20}\b(caca|la grosse commission|tes besoins|chier|a la selle)\b|\bchie\b|\bva a la selle\b/.test(s)) { bnDemarrer('selle', 'demandé'); return null; }
    if (/\b(fais|fait|va faire|vas faire|faire)\b.{0,20}\b(pipi|la petite commission)\b|\bpisse\b/.test(s)) { bnDemarrer('pipi', 'demandé'); return null; }
  } catch (_) {}
  return _dg.apply(this, arguments); }; }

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

/* ══ 23b — TES VRAIS JOUETS, BRANCHÉS SUR SON CORPS (8 déc., demande d'Aman) ══
   Norme ouverte Buttplug.io (licence BSD, client JavaScript v3.2.2 fourni avec la page : lib/bp/buttplug.mjs) qui parle à Intiface Central
   (appli gratuite : Android, iPhone, ordinateur), laquelle pilote en Bluetooth la plupart des jouets connectés du commerce.
   Ce que fait ton jouet, en mode « elle » : il suit SON corps, image par image —
   - repos : rien ; montée : de plus en plus fort avec son excitation ; plateau : fort, au rythme de son souffle ;
   - quand elle retient son souffle juste avant de jouir : il se coupe (la retenue, pour toi aussi) ;
   - à l'orgasme : il pulse exactement sur ses contractions (22d : 0,6 s puis chaque intervalle +0,1 s) ; retombée : il s'éteint doucement ;
   - chaque gémissement (19i) donne une petite poussée.
   Mode « toi » : c'est toi qui règles. Sécurité : intensité maximale réglable (60 % par défaut), arrêt immédiat au bouton, quand la page
   passe en arrière-plan, et si la connexion tombe. Rien ne part sur Internet : la page parle seulement à Intiface sur ton appareil. */
const JR = window.__JR = { client: null, devs: [], etat: 'déconnecté', mode: 'elle', max: 0.6, manuel: 0.3, val: 0, envoye: -1, tEnv: 0, url: 'ws://127.0.0.1:12345', journal: [] };
try { const s = JSON.parse(localStorage.getItem('aiko.jouets') || '{}'); if (s.url) JR.url = s.url; if (s.max) JR.max = s.max; if (s.mode) JR.mode = s.mode; } catch (_) {}
function jrSauver() { try { localStorage.setItem('aiko.jouets', JSON.stringify({ url: JR.url, max: JR.max, mode: JR.mode })); } catch (_) {} }
function jrNote(x) { JR.journal.push(new Date().toLocaleTimeString() + ' ' + x); if (JR.journal.length > 20) JR.journal.shift(); jrUI(); }
async function jrConnecter() {
  if (JR.client && JR.client.connected) return true; JR.etat = 'connexion…'; jrUI();
  try { const B = await import('./lib/bp/buttplug.mjs'); const c = new B.ButtplugClient('Aiko'); JR.client = c;
    c.addListener('deviceadded', (d) => { if (!JR.devs.includes(d)) JR.devs.push(d); jrNote('jouet trouvé : ' + d.name); });
    c.addListener('deviceremoved', (d) => { JR.devs = JR.devs.filter((x) => x !== d); jrNote('jouet retiré : ' + d.name); });
    c.addListener('disconnect', () => { JR.etat = 'déconnecté'; JR.devs = []; jrNote('connexion perdue'); });
    await c.connect(new B.ButtplugBrowserWebsocketClientConnector(JR.url)); JR.etat = 'connecté'; jrNote('connecté à Intiface');
    for (const d of c.devices || []) if (!JR.devs.includes(d)) JR.devs.push(d);
    await c.startScanning(); setTimeout(() => { try { c.stopScanning(); } catch (_) {} }, 15000); return true;
  } catch (e) { JR.etat = 'échec : Intiface Central est-il ouvert, serveur démarré ?'; jrNote('échec de connexion (' + (e && e.message ? e.message : e) + ')'); return false; }
}
async function jrStop() { JR.val = 0; JR.envoye = 0; try { if (JR.client && JR.client.connected) await JR.client.stopAllDevices(); } catch (_) {} jrUI(); }
/* la cible, 0..1, d'après son corps */
function jrCible() {
  if (JR.mode === 'toi') return JR.manuel; if (typeof PLAISIR === 'undefined' || !PLAISIR.on) return 0;
  const P = PLAISIR, e = P.exc, ph = P.phase, A = window.__ANO, V = window.__VXP; let x = 0;
  if (V && V.tient) return 0;                                                                   // elle retient son souffle : tout s'arrête
  if (ph === 'sommet') x = A && A.org ? 0.35 + 0.65 * Math.max(0, A.pulse) : 0.95;
  else if (ph === 'retombee') x = Math.max(0, 0.5 * (1 - (P.tPhase || 0) / 12));
  else if (ph === 'plateau') x = 0.6 + 0.35 * Math.max(0, (e - 0.8) / 0.2);
  else if (e > 0.15) x = 0.08 + 0.55 * (e - 0.15) / 0.65;
  if (ph !== 'sommet' && typeof brPh !== 'undefined' && isFinite(brPh)) x *= 0.85 + 0.15 * Math.sin(2 * Math.PI * brPh);   // au rythme de son souffle
  if (V && V.enCours && ph !== 'sommet') x += 0.1;                                             // chaque gémissement pousse un peu
  return Math.max(0, Math.min(1, x));
}
function jrTick() {
  if (!JR.client || !JR.client.connected || !JR.devs.length) return; if (document.hidden) { if (JR.envoye !== 0) jrStop(); return; }
  JR.val = jrCible() * JR.max; const n = performance.now();
  if (Math.abs(JR.val - JR.envoye) > 0.03 || n - JR.tEnv > 1000) { JR.envoye = JR.val; JR.tEnv = n; for (const d of JR.devs) { try { if (d.vibrateAttributes && d.vibrateAttributes.length) d.vibrate(JR.val); else if (d.oscillateAttributes && d.oscillateAttributes.length) d.oscillate(JR.val); } catch (_) {} } }
  if (JR.ui && JR.ui.barre) JR.ui.barre.style.width = Math.round(JR.val * 100) + '%';
}
setInterval(jrTick, 100);
document.addEventListener('visibilitychange', () => { if (document.hidden) jrStop(); });
/* panneau */
function jrUI() {
  if (!JR.ui) return; const U = JR.ui; U.etat.textContent = JR.etat + (JR.devs.length ? ' · ' + JR.devs.map((d) => d.name).join(', ') : '');
  U.mode.textContent = JR.mode === 'elle' ? 'Mode : il suit son corps' : 'Mode : c\'est toi qui règles'; U.man.style.display = JR.mode === 'toi' ? '' : 'none'; U.j.textContent = JR.journal.slice(-4).join('\n');
}
(function jrPanneau() { try {
  const h = document.getElementById('btn-hand'); if (!h || !h.parentNode) return; const bt = document.createElement('button'); bt.type = 'button'; bt.id = 'btn-jouets'; bt.title = 'Tes vrais jouets'; bt.textContent = '🔌'; bt.className = h.className; h.parentNode.insertBefore(bt, h.nextSibling);
  const p = document.createElement('div'); p.style.cssText = 'position:fixed;left:12px;right:12px;bottom:120px;max-width:420px;margin:auto;background:rgba(20,16,18,.94);color:#f3e9ea;border-radius:14px;padding:14px;font:14px system-ui;z-index:60;display:none;box-shadow:0 8px 30px rgba(0,0,0,.5)';
  p.innerHTML = '<b>Tes vrais jouets</b><div style="opacity:.8;margin:4px 0 8px">Ouvre Intiface Central, démarre son serveur, puis connecte.</div>'
    + '<div style="display:flex;gap:6px"><input id="jr-url" style="flex:1;background:#2a2224;color:#fff;border:1px solid #554;border-radius:8px;padding:6px"><button id="jr-co">Connecter</button><button id="jr-stop" style="background:#a22;color:#fff">STOP</button></div>'
    + '<div id="jr-etat" style="margin:8px 0;opacity:.9"></div><div style="height:8px;background:#333;border-radius:4px;overflow:hidden"><div id="jr-barre" style="height:100%;width:0;background:#e0607a"></div></div>'
    + '<div style="margin-top:8px">Intensité max <input id="jr-max" type="range" min="0.1" max="1" step="0.05"></div><button id="jr-mode" style="margin-top:6px"></button>'
    + '<div id="jr-man" style="margin-top:6px">Ton réglage <input id="jr-manv" type="range" min="0" max="1" step="0.02"></div><pre id="jr-j" style="white-space:pre-wrap;opacity:.6;font-size:11px;margin:8px 0 0"></pre>';
  document.body.appendChild(p); const $ = (i) => p.querySelector('#' + i);
  JR.ui = { etat: $('jr-etat'), barre: $('jr-barre'), mode: $('jr-mode'), man: $('jr-man'), j: $('jr-j') };
  $('jr-url').value = JR.url; $('jr-max').value = JR.max; $('jr-manv').value = JR.manuel;
  $('jr-url').onchange = (e) => { JR.url = e.target.value.trim() || JR.url; jrSauver(); }; $('jr-max').oninput = (e) => { JR.max = +e.target.value; jrSauver(); };
  $('jr-manv').oninput = (e) => { JR.manuel = +e.target.value; }; $('jr-co').onclick = () => jrConnecter(); $('jr-stop').onclick = () => { JR.mode = 'toi'; JR.manuel = 0; $('jr-manv').value = 0; jrStop(); jrUI(); };
  $('jr-mode').onclick = () => { JR.mode = JR.mode === 'elle' ? 'toi' : 'elle'; jrSauver(); jrUI(); };
  bt.onclick = () => { p.style.display = p.style.display === 'none' ? '' : 'none'; jrUI(); }; jrUI();
} catch (_) {} })();
/* elle sait que ton jouet est branché sur elle */
if (typeof brainContext === 'function') { const _bc = brainContext; brainContext = function () { const r = _bc.apply(this, arguments);
  try { if (JR.client && JR.client.connected && JR.devs.length) return r + '\n' + (JR.mode === 'elle' ? 'Son vrai jouet (' + JR.devs.map((d) => d.name).join(', ') + ') est branché sur ton corps : il vibre au rythme de ton plaisir, de ton souffle, de tes gémissements, il se coupe quand tu retiens ton souffle et pulse sur tes contractions quand tu jouis. Tu le sais, tu en joues, tu peux le taquiner avec.' : 'Il a branché son vrai jouet et c\'est lui qui le règle en ce moment (' + Math.round(JR.val * 100) + ' %).'); } catch (_) {}
  return r; }; }
if (typeof directGesture === 'function') { const _dg = directGesture; directGesture = function (t) { try { const s = String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  if (/(connecte|branche)\w*.{0,15}\b(mon|mes) (jouet|jouets|vibro|toy)/.test(s)) { jrConnecter(); return null; }
  if (/(arrete|coupe|stop)\w*.{0,12}\b(mon|mes|le) (jouet|jouets|vibro|toy)/.test(s)) { jrStop(); return null; } } catch (_) {} return _dg.apply(this, arguments); }; }

/* (8 déc., audit) « fessée forte », « gifle-toi fort », « claque tes seins plus fort » : le coup demandé fort frappe plus fort (le geste reste le même, la force du choc monte) */
if (typeof directGesture === 'function') { const _dgF = directGesture; directGesture = function (t) {
  try { const sL = String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');   // (9 déc.) vrais coups de langue (14o-lecher.js), vus en premier
    if (window.__lecheDoigt && typeof GLIB !== 'undefined' && GLIB.lechedoigt && /(lech|suce|mordille)\w* (tes |ton |un |deux |les |ses )?(doigts?|index|pouce)/.test(sL)) return 'lechedoigt';
    if (window.__lecheLevres && typeof GLIB !== 'undefined' && GLIB.lechelevres && /(lech\w*|passe ta langue sur|langue sur) (tes |les |ta |ses )?levres?|leche[- ]toi les levres|pourlech/.test(sL)) return 'lechelevres'; } catch (_) {}
  const k = _dgF.apply(this, arguments);
  try { const s = String(t || '').toLowerCase(); if (k && typeof k === 'string' && /fessee|claque|joue|gifle/.test(k) && /\b(fort|forte|plus fort|tres fort|violemment|bien fort|sans retenue|de toutes tes forces)\b/.test(s)) window.__fortUntil = performance.now() + 9000; } catch (_) {}
  return k; }; }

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

</script>
</body>
</html>
