/* ── Selfies cohérents (chantier 5) : « le corps qui ne ment pas » ──
   Un selfie d'Aiko n'est pas une image inventée : c'est une vraie photo de son corps 3D, là où elle est, avec sa tenue, son expression
   et son état du moment. Elle lève le bras (geste « selfie »), l'objectif est placé dans sa main levée et vise son visage,
   comme la caméra frontale d'un téléphone (champ ~62°, format portrait 3:4). Identité toujours constante : c'est le même corps.
   La légende vient de son état réel (activité, effort, humeur, tenue, heure), jamais d'une invention. */
const SELFIE = { enCours: false, dernier: null, fov: 55, regard: null };
const _sfV = { tete: null, main: null, epG: null, epD: null, oeilG: null, oeilD: null };
function _sfVec() { if (!_sfV.tete) for (const k in _sfV) _sfV[k] = new THREE.Vector3(); return _sfV; }
function selfieTenue() {
  try {
    const on = wr && wr.on; if (!on) return '';
    const nom = (id) => String(id || '').split('_').slice(1).join(' ').replace(/\bcrop\b/, 'crop top');
    if (on.maillot) return 'mon maillot ' + nom(on.maillot);
    if (on.robe) return 'ma robe ' + nom(on.robe);
    const p = []; if (on.haut) p.push('mon ' + nom(on.haut)); if (on.bas) p.push('mon ' + nom(on.bas));
    return p.join(' et ');
  } catch (_) { return ''; }
}
function selfieLegende() {
  const h = new Date().getHours(), bits = [];
  try { const fr = typeof EFFORT !== 'undefined' ? EFFORT.fr || 0 : 0; if (fr > 24) bits.push('encore essoufflée'); } catch (_) {}
  try { if (typeof VIE !== 'undefined' && VIE.act) bits.push('en pleine séance : ' + VIE.act.nom); else { const j = typeof VIE !== 'undefined' && VIE.journal && VIE.journal.length ? VIE.journal[VIE.journal.length - 1] : null; if (j && Date.now() - j.quand < 1800000) bits.push('je sors de : ' + j.nom); } } catch (_) {}
  try { const f = typeof EFFORT !== 'undefined' ? EFFORT.fatigue || 0 : 0; if (f > 0.6) bits.push('un peu crevée'); } catch (_) {}
  try { const m = typeof VECU !== 'undefined' ? VECU.humeur || 0 : 0; if (m > 0.3) bits.push('de bonne humeur'); else if (m < -0.3) bits.push('pas au top'); } catch (_) {}
  try { if (typeof currentPose !== 'undefined' && currentPose === 'bed') bits.push('au lit'); } catch (_) {}
  const t = selfieTenue();
  const salut = h < 5 ? 'Toujours debout à cette heure' : h < 11 ? 'Selfie du matin' : h < 18 ? 'Coucou' : 'Selfie du soir';
  return salut + (bits.length ? ', ' + bits.join(', ') : '') + (t ? '. Avec ' + t : '') + '.';
}
/* Place l'objectif : dans la main droite levée si elle est devant son visage, sinon à bout de bras devant elle. */
function selfieCadrage() {
  const V = _sfVec();
  if (!bones.head || !bones.lArm || !bones.rArm) return null;
  bones.head.getWorldPosition(V.tete); bones.lArm.getWorldPosition(V.epG); bones.rArm.getWorldPosition(V.epD);
  const haut = new THREE.Vector3(0, 1, 0), droite = V.epD.clone().sub(V.epG); droite.y = 0;
  if (droite.lengthSq() < 1e-6) return null; droite.normalize();
  const avant = new THREE.Vector3().crossVectors(haut, droite).normalize();   // son « devant » (perpendiculaire aux épaules)
  const k = typeof body !== 'undefined' && body.k ? body.k : 1;
  let visage = null;                                                     // le milieu des yeux (l'os « head » est à la base du crâne)
  try { const g = vrm.humanoid.getNormalizedBoneNode('leftEye'), d = vrm.humanoid.getNormalizedBoneNode('rightEye'); if (g && d) visage = g.getWorldPosition(V.oeilG).add(d.getWorldPosition(V.oeilD)).multiplyScalar(0.5); } catch (_) {}
  if (!visage) visage = V.tete.clone().addScaledVector(haut, 0.07 * k);
  const vise = visage.clone().addScaledVector(haut, -0.035 * k);       // un peu sous les yeux : visage et haut des épaules
  let pos = null, source = 'bras tendu';
  if (bones.rHand) {                                                     // sa main levée tient le « téléphone » : seulement si elle est à hauteur d'yeux, devant elle
    bones.rHand.getWorldPosition(V.main);
    const d = V.main.clone().sub(visage), dist = d.length() / k, devant = d.dot(avant) / k, hauteur = d.y / k;
    if (dist > 0.3 && dist < 0.9 && devant > 0.2 && hauteur > -0.02) { pos = V.main.clone(); source = 'main'; }
  }
  if (!pos) pos = visage.clone().addScaledVector(avant, 0.55 * k).addScaledVector(haut, 0.13 * k).addScaledVector(droite, 0.09 * k);   // à bout de bras, un peu au-dessus, côté main droite
  return { pos, vise, source, avant, visage };
}
/* Rendu dans le canevas principal avec une caméra à part, recadré en portrait 3:4, puis l'image suivante redessine la vue normale. */
function selfieCapturer(cadre) {
  const cw = renderer.domElement.width, ch = renderer.domElement.height;
  const cam = new THREE.PerspectiveCamera(SELFIE.fov, cw / ch, 0.03, 60);
  cam.position.copy(cadre.pos); cam.up.set(0, 1, 0); cam.lookAt(cadre.vise); cam.updateMatrixWorld();
  const lod = typeof SEIN_LOD !== 'undefined' && SEIN_LOD.mesh && SEIN_LOD.fin ? SEIN_LOD.mesh.geometry : null;
  if (lod) SEIN_LOD.mesh.geometry = SEIN_LOD.fin;                 // de près : le maillage fin, toujours
  try {
    renderer.render(scene, cam);
    const w = Math.min(cw, Math.round(ch * 3 / 4)), hh = Math.min(ch, Math.round(cw * 4 / 3)), sx = Math.round((cw - w) / 2), sy = Math.round((ch - hh) / 2);
    const k = Math.min(1, 1024 / hh), cv = document.createElement('canvas'); cv.width = Math.round(w * k); cv.height = Math.round(hh * k);
    const cx = cv.getContext('2d'); cx.fillStyle = '#18101a'; cx.fillRect(0, 0, cv.width, cv.height);   // fond si la scène est transparente
    cx.drawImage(renderer.domElement, sx, sy, w, hh, 0, 0, cv.width, cv.height);
    return cv;
  } finally { if (lod) SEIN_LOD.mesh.geometry = lod; }
}
/* Prend le selfie. o.legende : texte imposé ; o.silencieux : ne pas l'afficher (test, notification). Renvoie { url, legende, cadre }. */
async function aikoSelfie(o) {
  if (SELFIE.enCours || !vrm || !renderer || !bones.head) return null;
  SELFIE.enCours = true;
  try {
    try { setEmotion('happy'); } catch (_) {}
    try { if (!(window.__nogest)) playGestures('selfie'); } catch (_) {}
    await new Promise((r) => setTimeout(r, (o && o.attente) || 1300));          // le bras est levé, la pose tenue
    let cadre = selfieCadrage(); if (!cadre) return null;
    const ancien = vrm.lookAt ? vrm.lookAt.target : null;                        // elle regarde l'objectif, pas l'écran
    if (vrm.lookAt) { if (!SELFIE.regard) SELFIE.regard = new THREE.Object3D(); SELFIE.regard.position.copy(cadre.pos); if (!SELFIE.regard.parent) scene.add(SELFIE.regard); SELFIE.regard.updateMatrixWorld(); vrm.lookAt.target = SELFIE.regard; }
    let cv;
    try {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))));
      cadre = selfieCadrage() || cadre; cv = selfieCapturer(cadre);
    } finally { if (vrm.lookAt) vrm.lookAt.target = ancien; }
    const url = cv.toDataURL('image/jpeg', 0.88);
    const legende = (o && o.legende) || selfieLegende();
    SELFIE.dernier = { url, legende, quand: Date.now(), source: cadre.source, w: cv.width, h: cv.height };
    if (!(o && o.silencieux)) {
      const ligne = addLog('ai', legende);
      const im = document.createElement('img'); im.className = 'shot'; im.alt = 'Selfie d\'Aiko'; im.src = url; im.style.cssText = 'display:block;max-width:220px;border-radius:12px;margin-top:6px';
      const a = document.createElement('a'); a.href = url; a.download = 'aiko-selfie-' + new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-') + '.jpg'; a.appendChild(im);
      a.addEventListener('click', (ev) => selfieEnregistrer(ev, url, a.download));   // dans claude.ai : un lien simple ne télécharge rien
      if (ligne) ligne.appendChild(a);
    }
    return SELFIE.dernier;
  } catch (e) { console.warn('selfie', e); return null; } finally { SELFIE.enCours = false; }
}
/* Enregistrer la photo : lien classique hors de claude.ai ; dans claude.ai, la capacité « downloads » (confirmation de la personne). */
async function selfieEnregistrer(ev, url, nom) {
  if (!(window.claude && typeof window.claude.use === 'function')) return;           // GitHub Pages, appli : le lien suffit
  ev.preventDefault();
  try {
    const dl = await window.claude.use('downloads');
    if (!dl) { try { showToast('Enregistrement impossible ici : appui long sur la photo pour la garder'); } catch (_) {} return; }
    const bin = atob(url.split(',', 2)[1]), oct = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) oct[i] = bin.charCodeAt(i);
    await dl.save({ filename: nom, data: oct });
  } catch (e) { if (!e || e.code !== 'declined') { try { showToast('Selfie non enregistré'); } catch (_) {} } }
}
const SELFIE_RE = /(selfie|une photo de toi|photo de toi|prends.toi en photo|montre.moi (a quoi tu ressembles|comment tu es|ta tenue))/;
function selfieCommande(t0) {
  const t = String(t0 || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  if (!SELFIE_RE.test(t) || /\bgeste\b|\bdanse\b/.test(t)) return false;
  return /(envoie|fais|prends|montre|tu peux|je veux|un selfie|une photo|photo de toi)/.test(t);
}
