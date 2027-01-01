/* ── 30 déc. : ELLE SE FILME EN PRÉSENTATRICE — un vrai fichier vidéo, avec SA voix et des sous-titres ─────────────────
   « Enregistre une vidéo : le texte » : elle fabrique sa voix elle-même (sa voix locale Piper, servie depuis lib/ia/voix, sans internet),
     la joue en bougeant les lèvres dessus, et filme ce qui est à l'écran. Sous-titres incrustés, phrase par phrase.
   « Enregistre une vidéo » (sans texte) : elle demande un fichier son (mp3, wav, m4a) et se filme dessus.
   « … sans sous-titres » dans la demande : pas de sous-titres.
   « Enregistre un podcast : le texte » : le son seul, dans un fichier.
   À la fin : un fichier vertical 720 × 1280 (image + son) à enregistrer sur l'appareil. Dans claude.ai l'enregistrement passe par
   la capacité « downloads » (une confirmation s'affiche) ; ailleurs, un lien de téléchargement ordinaire.
   Ce qui est filmé est exactement ce qu'on voit : le cadrage se règle avant. « Arrête l'enregistrement » coupe et rend ce qui est filmé.
   Rien n'est envoyé nulle part. Arrêt de la fonction : localStorage aiko.film = '0'. */
try { window.__travailleurs = Object.assign({ voix: 'lib/ia/voix-locale-worker.js' }, window.__travailleurs || {}); } catch (_) {}
const FILM = { on: false, ok: (() => { try { return localStorage.getItem('aiko.film') !== '0'; } catch (_) { return true; } })(), texte: '', rec: null, fin: null };
const FILM_Q = /^\s*(enregistre|filme|tourne)[- ]?(toi|une vid[ée]o|la vid[ée]o|ta vid[ée]o)\b([^:]*)(?::\s*([\s\S]+))?$/i;
const POD_Q = /^\s*(enregistre|fais|fabrique)[- ]?(un|le|ton) podcast\b[^:]*:\s*([\s\S]+)$/i;
const FILM_STOP = /^\s*(arr[êe]te|stop|coupe)\b.*\b(enregistrement|film|vid[ée]o|tournage)\b/i;
function filmMime() {
  const c = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  try { for (const m of c) if (window.MediaRecorder && MediaRecorder.isTypeSupported(m)) return m; } catch (_) {}
  return '';
}
/* sa voix en fichier : le texte est découpé en phrases (900 caractères au plus par appel), chaque phrase est dite par sa voix locale,
   les morceaux sont recollés en un seul WAV avec un court silence entre eux. Rend aussi l'heure de début et de fin de chaque phrase. */
function voixPhrases(texte) {
  const brut = String(texte || '').replace(/\s+/g, ' ').trim(); if (!brut) return [];
  const ph = brut.match(/[^.!?…]+[.!?…]+["»)]*|[^.!?…]+$/g) || [brut], out = [];
  for (let x of ph) { x = x.trim(); while (x.length > 600) { let k = x.lastIndexOf(',', 600); if (k < 200) k = x.lastIndexOf(' ', 600); if (k < 1) k = 600; out.push(x.slice(0, k + 1).trim()); x = x.slice(k + 1).trim(); } if (x) out.push(x); }
  return out;
}
function wavLire(buf) {                    // { taux, canaux, bits, donnees(Uint8Array) } d'un WAV PCM
  const v = new DataView(buf); if (v.getUint32(0, false) !== 0x52494646) throw new Error('pas un WAV');
  let p = 12, f = null, d = null;
  while (p + 8 <= v.byteLength) { const id = v.getUint32(p, false), n = v.getUint32(p + 4, true);
    if (id === 0x666d7420) f = { canaux: v.getUint16(p + 10, true), taux: v.getUint32(p + 12, true), bits: v.getUint16(p + 22, true) };
    if (id === 0x64617461) { d = new Uint8Array(buf, p + 8, Math.min(n, v.byteLength - p - 8)); break; }
    p += 8 + n + (n & 1); }
  if (!f || !d) throw new Error('WAV illisible'); return Object.assign(f, { donnees: d });
}
function wavEcrire(f, morceaux) {
  let n = 0; for (const m of morceaux) n += m.length; const out = new Uint8Array(44 + n), v = new DataView(out.buffer), W = (o, t) => { for (let i = 0; i < t.length; i++) out[o + i] = t.charCodeAt(i); };
  W(0, 'RIFF'); v.setUint32(4, 36 + n, true); W(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, f.canaux, true); v.setUint32(24, f.taux, true);
  v.setUint32(28, f.taux * f.canaux * f.bits / 8, true); v.setUint16(32, f.canaux * f.bits / 8, true); v.setUint16(34, f.bits, true); W(36, 'data'); v.setUint32(40, n, true);
  let o = 44; for (const m of morceaux) { out.set(m, o); o += m.length; } return out;
}
async function voixFichier(texte, suivi) {  // un texte, ou une liste de blocs → { octets (WAV), duree, phrases: [{ t0, t1, texte }], blocs: [{ t0, t1 }] }
  const blocsTxt = (Array.isArray(texte) ? texte : [texte]).map((b) => voixPhrases(b)), total = blocsTxt.reduce((a, b) => a + b.length, 0); if (!total) throw new Error('pas de texte');
  if (!(await VOIXL.charger(null))) throw new Error('ma voix locale ne démarre pas' + (VOIXL.err ? ' (' + VOIXL.err + ')' : ''));
  const voix = _pLS('aiko.voixLocale.voix', 'fr_FR-siwis-medium'); let f = null, t = 0, fait = 0; const mor = [], lignes = [], blocs = [];
  const silence = (sec) => { const sil = new Uint8Array(Math.round(sec * f.taux) * f.canaux * f.bits / 8); mor.push(sil); t += sil.length / (f.taux * f.canaux * f.bits / 8); };
  for (let b = 0; b < blocsTxt.length; b++) {
    const t0 = t, ph = blocsTxt[b];
    for (let i = 0; i < ph.length; i++) {
      if (suivi) try { suivi(fait, total); } catch (_) {}
      const r = await VOIXL.req({ type: 'dire', texte: ph[i], voix }); const w = wavLire(r.buf); fait++;
      if (!f) f = { canaux: w.canaux, taux: w.taux, bits: w.bits };
      const d = w.donnees.length / (f.taux * f.canaux * f.bits / 8);
      mor.push(w.donnees.slice()); lignes.push({ t0: t, t1: t + d, texte: ph[i] }); t += d;
      if (i < ph.length - 1) silence(0.28);
    }
    blocs.push({ t0, t1: t });
    if (b < blocsTxt.length - 1 && f) silence(0.5);                      // un demi-souffle entre deux plans
  }
  return { octets: wavEcrire(f, mor), duree: t, phrases: lignes, blocs };
}
/* sous-titres : chaque phrase est coupée en groupes courts (5 mots environ), répartis sur sa durée selon leur longueur */
function filmLegendes(phrases) {
  const out = [];
  for (const p of phrases) { const mots = p.texte.split(/\s+/).filter(Boolean), gr = []; let c = [];
    for (const m of mots) { c.push(m); if (c.length >= 5 || (/[,;:]$/.test(m) && c.length >= 3)) { gr.push(c.join(' ')); c = []; } }
    if (c.length) { if (c.length < 2 && gr.length) gr[gr.length - 1] += ' ' + c.join(' '); else gr.push(c.join(' ')); }
    const tot = gr.reduce((a, g) => a + g.length + 2, 0) || 1; let t = p.t0;
    for (const g of gr) { const d = (p.t1 - p.t0) * (g.length + 2) / tot; out.push({ t0: t, t1: t + d, texte: g }); t += d; } }
  return out;
}
function filmLegendeDessine(g, W, H, texte, bas) {
  if (!texte) return; const taille = 46; g.font = '800 ' + taille + 'px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const mots = texte.split(' '), lignes = []; let l = '';
  for (const m of mots) { const e = l ? l + ' ' + m : m; if (g.measureText(e).width > W - 110 && l) { lignes.push(l); l = m; } else l = e; } if (l) lignes.push(l);
  const y0 = H * (bas ? 0.9 : H > W ? 0.70 : 0.84) - (lignes.length - 1) * taille * (bas ? 1.24 : 0.62);   // présentatrice : sous la bouche, le texte monte vers le haut s'il fait plusieurs lignes
  lignes.forEach((x, i) => { const y = y0 + i * taille * 1.24; g.lineWidth = 10; g.strokeStyle = 'rgba(0,0,0,0.88)'; g.strokeText(x, W / 2, y); g.fillStyle = '#ffffff'; g.fillText(x, W / 2, y); });
}
async function filmEnregistrer(blob, nom, lien) {       // dans claude.ai : la capacité « downloads » ; ailleurs le lien suffit
  if (!(window.claude && typeof window.claude.use === 'function')) return false;
  try { const dl = await window.claude.use('downloads'); if (!dl) { try { showToast('Enregistrement impossible dans cette vue'); } catch (_) {} return true; }
    await dl.save({ filename: nom, data: blob }); if (lien) lien.textContent = 'Enregistré ✓ (appuie pour l\'enregistrer encore)'; }
  catch (e) { const c = e && e.code; try { showToast(c === 'declined' ? 'Enregistrement annulé' : c === 'too_large' ? 'Fichier trop lourd pour cet appareil' : c === 'rate_limited' ? 'Une demande est déjà ouverte : réessaie dans un instant' : 'Le fichier n\'a pas pu être enregistré'); } catch (_) {} }
  return true;
}
function filmLien(p, blob, nom, libelle) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nom; a.textContent = libelle; a.style.textDecoration = 'underline'; a.style.cursor = 'pointer';
  if (window.claude && typeof window.claude.use === 'function') a.addEventListener('click', (e) => { e.preventDefault(); filmEnregistrer(blob, nom, a); });
  p.appendChild(a); return a;
}
function filmNom(prefixe, ext) { const d = new Date(), z = (n) => String(n).padStart(2, '0'); return prefixe + '-' + d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()) + '-' + z(d.getHours()) + '-' + z(d.getMinutes()) + '.' + ext; }
/* « Enregistre une vidéo : texte » : sa voix, puis le tournage */
async function filmAvecSaVoix(texte, legendes, plus) {
  const note = addLog('sys', '↻ je prépare ma voix…');
  let v; try { v = await voixFichier(texte, (i, n) => { note.textContent = '↻ je prépare ma voix… phrase ' + (i + 1) + ' sur ' + n; }); }
  catch (e) { note.textContent = '✗ ma voix locale n\'a pas démarré'; filmDit('Je n\'ai pas réussi à fabriquer ma voix ici (' + String((e && e.message) || e).slice(0, 110) + '). Donne-moi le fichier son et je me filme dessus.'); filmChoisir(texte, legendes); return; }
  note.textContent = '✓ ma voix est prête : ' + Math.round(v.duree) + ' secondes';
  await filmTourner({ octets: v.octets, type: 'audio/wav' }, Object.assign({ texte, legendes: legendes ? filmLegendes(v.phrases) : null }, plus || {}));
}
/* « Enregistre un podcast : texte » : le son seul. Les fichiers .wav et .mp3 ne peuvent pas être enregistrés depuis claude.ai : le son est mis dans un fichier .webm ou .mp4 */
async function podcastFaire(texte) {
  const note = addLog('sys', '↻ je prépare ma voix…');
  let v; try { v = await voixFichier(texte, (i, n) => { note.textContent = '↻ je dis le texte… phrase ' + (i + 1) + ' sur ' + n; }); }
  catch (e) { note.textContent = '✗ ma voix locale n\'a pas démarré'; filmDit('Je n\'ai pas réussi à fabriquer ma voix ici (' + String((e && e.message) || e).slice(0, 110) + ').'); return; }
  const ici = window.claude && typeof window.claude.use === 'function';
  if (!ici) { note.textContent = '✓ podcast prêt'; const p = addLog('ai', 'Le podcast est prêt : ' + Math.round(v.duree) + ' secondes. '); filmLien(p, new Blob([v.octets], { type: 'audio/wav' }), filmNom('aiko-podcast', 'wav'), 'Télécharger le son'); try { window.__podDernier = { secondes: v.duree, octets: v.octets.length }; } catch (_) {} return; }
  const mime = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find((m) => { try { return MediaRecorder.isTypeSupported(m); } catch (_) { return false; } });
  if (!mime) { note.textContent = '✗'; filmDit('Cet appareil ne sait pas mettre le son dans un fichier que je peux te rendre.'); return; }
  note.textContent = '↻ je mets le son dans un fichier… (' + Math.round(v.duree) + ' secondes, en silence)';
  const AC = window.AudioContext || window.webkitAudioContext, ac = new AC(), son = await ac.decodeAudioData(v.octets.buffer.slice(0));
  const sortie = ac.createMediaStreamDestination(), src = ac.createBufferSource(); src.buffer = son; src.connect(sortie);
  const mor = [], rec = new MediaRecorder(sortie.stream, { mimeType: mime, audioBitsPerSecond: 128000 }); rec.ondataavailable = (e) => { if (e.data && e.data.size) mor.push(e.data); };
  const fini = new Promise((ok) => { rec.onstop = ok; }); rec.start(1000); try { await ac.resume(); } catch (_) {} src.start();
  await new Promise((ok) => { src.onended = ok; setTimeout(ok, (son.duration + 3) * 1000); }); await new Promise((r) => setTimeout(r, 300)); try { rec.stop(); } catch (_) {} await fini; try { ac.close(); } catch (_) {}
  const ext = /mp4/.test(mime) ? 'mp4' : 'webm', blob = new Blob(mor, { type: mime.split(';')[0] }); note.textContent = '✓ podcast prêt';
  try { window.__podDernier = { secondes: v.duree, octets: blob.size, blob }; } catch (_) {}
  const p = addLog('ai', 'Le podcast est prêt : ' + Math.round(v.duree) + ' secondes, ' + (blob.size / 1048576).toFixed(1) + ' Mo. '); filmLien(p, blob, filmNom('aiko-podcast', ext), 'Enregistrer le son');
}
/* « Enregistre un documentaire : [host] texte… [vo: carte.jpg] texte… [host] texte… »
   [host] = on la voit parler ; [vo] = sa voix sur une image (archive, carte, photo) avec un zoom lent. Les images sont choisies dans la
   galerie juste après (par leur nom, sinon dans l'ordre du texte). Format large 1280 × 720 ; « vertical » avant les deux-points pour 720 × 1280. */
const DOC_Q = /^\s*(enregistre|fais|fabrique|tourne)[- ]?(moi )?(un|le|mon|ce) (documentaire|film|reportage)\b([^:]*):\s*([\s\S]+)$/i;
function docDecoupe(corps) {
  const out = [], re = /\[\s*(host|vo|pr[ée]sentatrice|voix off)\s*(?::\s*([^\]]*))?\]/gi; let m, dernier = 0, mode = 'host', nom = '';
  const pousse = (txt) => { txt = String(txt || '').replace(/\s+/g, ' ').trim(); if (txt) out.push({ mode, nom, texte: txt, img: null }); };
  while ((m = re.exec(corps))) { pousse(corps.slice(dernier, m.index)); mode = /^(vo|voix)/i.test(m[1]) ? 'vo' : 'host'; nom = (m[2] || '').trim(); dernier = re.lastIndex; }
  pousse(corps.slice(dernier)); return out;
}
function docImages(segs, large, legendes) {
  let inp = document.getElementById('film-images');
  if (!inp) { inp = document.createElement('input'); inp.type = 'file'; inp.id = 'film-images'; inp.accept = 'image/*'; inp.multiple = true; inp.style.display = 'none'; document.body.appendChild(inp); }
  inp.onchange = async () => {
    const F = Array.from(inp.files || []); inp.value = ''; const dispo = [];
    for (const f of F) { try { const im = new Image(); im.src = URL.createObjectURL(f); await im.decode(); dispo.push({ nom: f.name.toLowerCase().replace(/\.[a-z0-9]+$/, ''), im, pris: false }); } catch (_) {} }
    const cle = (x) => String(x || '').toLowerCase().replace(/\.[a-z0-9]+$/, '').trim();
    for (const s of segs) if (s.mode === 'vo' && s.nom) { const d = dispo.find((x) => !x.pris && (x.nom === cle(s.nom) || x.nom.includes(cle(s.nom)))); if (d) { d.pris = true; s.img = d.im; } }
    for (const s of segs) if (s.mode === 'vo' && !s.img) { const d = dispo.find((x) => !x.pris); if (d) { d.pris = true; s.img = d.im; } }
    docTourner(segs, large, legendes).catch((e) => { console.warn('film', e); filmDit('Le documentaire n\'a pas abouti : ' + String((e && e.message) || e).slice(0, 120) + '.'); FILM.on = false; });
  };
  try { inp.click(); } catch (_) {}
}
async function docTourner(segs, large, legendes, presente) {
  const sans = segs.filter((s) => s.mode === 'vo' && !s.img).length;
  if (sans) filmDit(sans + ' plan' + (sans > 1 ? 's' : '') + ' en voix off n\'' + (sans > 1 ? 'ont' : 'a') + ' pas d\'image : on me verra à la place.');
  const note = addLog('sys', '↻ je prépare ma voix…');
  let v; try { v = await voixFichier(segs.map((s) => s.texte), (i, n) => { note.textContent = '↻ je prépare ma voix… phrase ' + (i + 1) + ' sur ' + n; }); }
  catch (e) { note.textContent = '✗ ma voix locale n\'a pas démarré'; filmDit('Je n\'ai pas réussi à fabriquer ma voix ici (' + String((e && e.message) || e).slice(0, 110) + ').'); return; }
  note.textContent = '✓ ma voix est prête : ' + Math.round(v.duree) + ' secondes, ' + segs.length + ' plans';
  const plan = v.blocs.map((b, i) => ({ t0: b.t0, t1: b.t1, mode: segs[i].mode, img: segs[i].img }));
  try { window.__docPlan = plan.map((x) => ({ t0: +x.t0.toFixed(2), t1: +x.t1.toFixed(2), mode: x.mode, img: !!x.img })); } catch (_) {}
  await filmTourner({ octets: v.octets, type: 'audio/wav' }, { texte: segs.map((s) => s.texte).join(' '), legendes: legendes ? filmLegendes(v.phrases) : null, plan, large, presente: !!(presente || FILM.docPres) });
}
function filmChoisir(texte, legendes) {              // ouvre le choix du fichier son (dans le geste de l'envoi du message)
  FILM.texte = texte || ''; FILM.legendes = legendes !== false;
  let inp = document.getElementById('film-son');
  if (!inp) { inp = document.createElement('input'); inp.type = 'file'; inp.id = 'film-son'; inp.accept = 'audio/*,.mp3,.wav,.m4a,.ogg'; inp.style.display = 'none'; document.body.appendChild(inp);
    inp.addEventListener('change', () => { const f = inp.files && inp.files[0]; inp.value = ''; if (f) f.arrayBuffer().then((b) => filmTourner({ octets: new Uint8Array(b), type: f.type || 'audio/mpeg' }, { texte: FILM.texte, legendes: FILM.legendes && FILM.texte ? 'auto' : null })).catch((e) => { console.warn('film', e); filmDit('Je n\'ai pas réussi à me filmer : ' + String((e && e.message) || e).slice(0, 120) + '.'); FILM.on = false; }); }); }
  try { inp.click(); } catch (_) {}
}
/* LA PRÉSENTATRICE. Pendant un tournage « en présentatrice », la caméra de l'écran devient une caméra de portrait : devant son visage,
   à hauteur d'yeux, plan serré (tête et cou : elle n'a pas de vêtement, rien d'autre n'entre dans l'image), objectif de 30°. Son « devant »
   est pris sur ses épaules ; la visée suit ses yeux avec douceur (la tête bouge dans le cadre, le cadre ne tremble pas). Comme c'est la
   vraie caméra de la page qui bouge, sa tête et son regard la suivent comme d'habitude : elle regarde l'objectif. */
function filmPresMaj() {
  const P = FILM.pres; if (!P || !FILM.on) return false; const c = selfieCadrage(); if (!c) return P.ok; const k = typeof body !== 'undefined' && body.k ? body.k : 1;
  const vise = c.visage.clone(); vise.y += (P.dy == null ? -0.02 : P.dy) * k;
  const bande = P.large ? Math.min(1, (camera.aspect || 1) * 9 / 16) : 1;   // en large, seule une bande 16:9 au milieu de l'écran est gardée : la caméra recule d'autant, pour que le visage y tienne en entier
  const pos = vise.clone().addScaledVector(c.avant, (P.dist || 0.45) * k / bande * (P.large ? 1.15 : 1));   // gros plan : du haut du front au bas du menton
  if (!P.ok) { P.vise.copy(vise); P.pos.copy(pos); P.ok = true; } else { P.vise.lerp(vise, 0.06); P.pos.lerp(pos, 0.06); }
  /* tête droite et regard dans l'objectif : à 55 cm, une tête penchée de 15° se voit comme un visage filmé d'en haut (vu sur les images
     d'essai). L'inclinaison réelle de sa tête est mesurée à chaque image et ramenée à l'horizontale par le réglage de tête déjà prévu
     pour la visio (window.__vt) ; ses hochements et ses gestes restent, autour de cette position droite. Ses yeux visent l'objectif. */
  try { if (!P.qh) { P.qh = new THREE.Quaternion(); P.vf = new THREE.Vector3(); P.tp = 0; P.vtAvant = window.__vt; }
    P.vf.set(0, 0, 1).applyQuaternion(bones.head.getWorldQuaternion(P.qh)); P.fy = P.vf.y;
    { const err = P.vf.y - 0.02;                                            // mise en place AVANT la première image, puis réglage figé : aucun balancement pendant le film
      if (!P.pret) { if (!P.amorce) { P.amorce = true; P.tp = 1.5 * err; } else P.tp += err * 0.15; P.bons = Math.abs(err) < 0.03 ? (P.bons || 0) + 1 : 0; if (P.bons >= 6) P.pret = true; }
      P.tp = Math.max(-0.7, Math.min(0.4, P.tp)); window.__vt = { p: P.tp, y: 0, r: 0 }; }
    if (vrm.lookAt) { if (!P.regard) { P.regard = new THREE.Object3D(); scene.add(P.regard); P.regAvant = vrm.lookAt.target; } P.regard.position.copy(P.pos); if (vrm.lookAt.target !== P.regard) vrm.lookAt.target = P.regard; } } catch (_) {}
  P.m.lookAt(P.pos, P.vise, camera.up); P.q.setFromRotationMatrix(P.m);
  camera.position.copy(P.pos); camera.quaternion.copy(P.q); if (camera.fov !== 30) { camera.fov = 30; camera.updateProjectionMatrix(); } camera.updateMatrixWorld(true);
  return true;
}
{ const _ucF = updateCamera; updateCamera = function () { const r = _ucF.apply(this, arguments); try { filmPresMaj(); } catch (e) { try { window.__filmPresErr = String((e && e.stack) || e).slice(0, 300); } catch (_) {} } return r; }; }
function filmDit(t) { try { addLog('ai', t); } catch (_) {} }
async function filmTourner(fichier, opt) {
  if (FILM.on) return; opt = opt || {}; const texteDit = opt.texte || '';
  const mime = filmMime();
  if (!mime || !renderer || !renderer.domElement.captureStream) { filmDit('Cet appareil ne sait pas enregistrer une vidéo depuis ma page.'); return; }
  const octets = fichier.octets;
  const AC = window.AudioContext || window.webkitAudioContext; const ac = new AC();
  let son; try { son = await ac.decodeAudioData(octets.buffer.slice(0)); } catch (_) { try { ac.close(); } catch (_) {} filmDit('Je n\'arrive pas à lire ce fichier son. Essaie un mp3 ou un wav.'); return; }
  if (son.duration > 600) { try { ac.close(); } catch (_) {} filmDit('Ce son dure plus de dix minutes : c\'est trop long pour être filmé d\'une traite ici. Coupe-le en parties.'); return; }
  let legendes = opt.legendes; if (legendes === 'auto') legendes = filmLegendes([{ t0: 0.15, t1: Math.max(0.5, son.duration - 0.15), texte: texteDit.replace(/\s+/g, ' ').trim() }]);
  let tSon = -1;                                                              // l'instant où la voix démarre (horloge de la page)
  FILM.on = true;
  /* l'image : chaque rendu à l'écran est recopié sur une toile 720 × 1280 au fond opaque (ma toile 3D est transparente) */
  const large = !!opt.large, W = large ? 1280 : 720, H = large ? 720 : 1280, plan = opt.plan || null, toile = document.createElement('canvas'); toile.width = W; toile.height = H; const g = toile.getContext('2d');
  let fond = '#101216'; try { for (const el of [renderer.domElement.parentElement, document.body, document.documentElement]) { const c = el && getComputedStyle(el).backgroundColor; if (c && !/rgba\(0, 0, 0, 0\)|transparent/.test(c)) { fond = c; break; } } } catch (_) {}
  const couvre = (img, iw, ih, k) => { const r = W / H; let cw = iw, chh = iw / r; if (chh > ih) { chh = ih; cw = ih * r; } cw /= k; chh /= k; g.drawImage(img, (iw - cw) / 2, (ih - chh) / 2, cw, chh, 0, 0, W, H); };
  const copie = () => { const s = renderer.domElement, sw = s.width, sh = s.height; if (!sw || !sh) return;
    const t = tSon >= 0 ? (performance.now() - tSon) / 1000 : -1;
    /* le plan en cours : l'image change une demi-seconde APRÈS la voix (le son du plan suivant arrive avant l'image, comme au montage) */
    let P = null; if (plan && t >= 0) P = plan.find((x, i) => t >= x.t0 + (i ? 0.5 : 0) && t < x.t1 + 0.5 + (i === plan.length - 1 ? 9 : 0)) || null;
    g.fillStyle = fond; g.fillRect(0, 0, W, H);
    try {
      if (P && P.img) couvre(P.img, P.img.width, P.img.height, 1 + 0.08 * Math.min(1, Math.max(0, (t - P.t0) / Math.max(0.5, P.t1 - P.t0))));   // image d'archive : zoom lent
      else if (!large) couvre(s, sw, sh, 1);
      else if (FILM.pres && FILM.pres.large) couvre(s, sw, sh, 1);        // présentatrice en large : l'image remplit tout le 16:9 (la caméra a reculé pour ça), plus de bandes floues
      else { g.save(); try { g.filter = 'blur(28px) brightness(0.55)'; } catch (_) {} couvre(s, sw, sh, 1); g.restore(); const hh = H, ww = hh * sw / sh; g.drawImage(s, 0, 0, sw, sh, (W - ww) / 2, 0, ww, hh); }   // format large : son cadre entier au centre, le même plan flouté derrière
    } catch (_) {}
    if (legendes && t >= 0) { const L = legendes.find((x) => t >= x.t0 && t < x.t1); if (L) try { filmLegendeDessine(g, W, H, L.texte, !!FILM.pres); } catch (_) {} } };
  /* (1er janv. 2027) LA PRÉSENTATRICE : sa version « chaîne » (voir filmPresMaj plus bas). Sans « en présentatrice », rien ne change. */
  FILM.pres = opt.presente ? { pos: new THREE.Vector3(), vise: new THREE.Vector3(), q: new THREE.Quaternion(), ok: false, fov0: camera.fov, m: new THREE.Matrix4(), large: !!opt.large } : null;
  const presFin = () => { const P = FILM.pres; FILM.pres = null; if (P) { try { camera.fov = P.fov0; camera.updateProjectionMatrix(); } catch (_) {} try { if (P.qh) window.__vt = P.vtAvant || null; } catch (_) {} try { if (P.regard) { if (vrm.lookAt && vrm.lookAt.target === P.regard) vrm.lookAt.target = P.regAvant; scene.remove(P.regard); } } catch (_) {} } };
  const rendu = renderer.render; renderer.render = function () { const r = rendu.apply(this, arguments); try { if (FILM.on && renderer.getRenderTarget() === null) copie(); } catch (_) {} return r; };
  try { window.__filmPres = FILM.pres; } catch (_) {}
  /* le son : joué pour être entendu ET envoyé dans la vidéo ; son lecteur habituel tourne en muet pour caler les lèvres */
  const sortie = ac.createMediaStreamDestination(), src = ac.createBufferSource(); src.buffer = son; src.connect(sortie); src.connect(ac.destination);
  const flux = toile.captureStream(30); for (const p of sortie.stream.getAudioTracks()) flux.addTrack(p);
  const morceaux = [], rec = new MediaRecorder(flux, { mimeType: mime, videoBitsPerSecond: 4500000, audioBitsPerSecond: 128000 }); FILM.rec = rec;
  rec.ondataavailable = (e) => { if (e.data && e.data.size) morceaux.push(e.data); };
  const fini = new Promise((ok) => { rec.onstop = ok; });
  let arrete = false; const arret = () => { if (arrete) return; arrete = true; try { src.stop(); } catch (_) {} try { rec.state !== 'inactive' && rec.stop(); } catch (_) {} };
  FILM.fin = arret;
  const muet = player.muted;
  try {
    try { stopSpeech(); } catch (_) {}
    const jeton = speakToken; player.muted = true;
    if (texteDit) { try { lipPrep(texteDit, 'audio'); } catch (_) {} }
    filmDit('Je me filme : ' + Math.round(son.duration) + ' secondes. Ne touche pas l\'écran, ce que tu vois est ce qui est filmé.');
    if (FILM.pres) { const t0 = performance.now(); while (FILM.pres && !FILM.pres.pret && performance.now() - t0 < (window.__presAttente || 7000)) await new Promise((r) => setTimeout(r, 100)); if (FILM.pres) FILM.pres.pret = true; }           // présentatrice : le temps que la caméra et sa tête se placent, avant la première image
    rec.start(1000); await new Promise((r) => setTimeout(r, 350));          // un tiers de seconde d'image avant la voix
    try { await ac.resume(); } catch (_) {}
    src.start(); tSon = performance.now(); try { playBytes(octets, fichier.type || 'audio/mpeg', jeton, 1); } catch (_) {}
    const debut = performance.now();
    await new Promise((ok) => { src.onended = ok; const t = setInterval(() => { if (arrete || performance.now() - debut > (son.duration + 3) * 1000) { clearInterval(t); ok(); } }, 250); });
    await new Promise((r) => setTimeout(r, 450));                           // et un peu d'image après le dernier mot
    arret(); await fini;
  } finally {
    renderer.render = rendu; presFin(); player.muted = muet; FILM.on = false; FILM.rec = null; FILM.fin = null;
    try { stopSpeech(); } catch (_) {} try { ac.close(); } catch (_) {}
  }
  const ext = /mp4/.test(mime) ? 'mp4' : 'webm', blob = new Blob(morceaux, { type: mime.split(';')[0] });
  if (!blob.size) { filmDit('L\'enregistrement est vide : cet appareil a refusé de filmer ma page.'); return; }
  const nom = filmNom('aiko-video', ext);
  try { window.__filmDernier = { blob, nom, mime, secondes: son.duration, legendes: legendes ? legendes.length : 0 }; } catch (_) {}
  const p = addLog('ai', 'C\'est filmé : ' + Math.round(son.duration) + ' secondes, ' + (blob.size / 1048576).toFixed(1) + ' Mo. ');
  filmLien(p, blob, nom, 'Enregistrer la vidéo');
}
{ const _rl6 = reflexeLocal; reflexeLocal = function (t) {
    try {
      const s = String(t || '');
      if (FILM.ok && FILM.on && FILM_STOP.test(s)) { try { FILM.fin && FILM.fin(); } catch (_) {} return 'Je coupe.'; }
      const doc = FILM.ok && !FILM.on && s.match(DOC_Q);
      if (doc) { FILM.docPres = /pr[ée]sentatrice|face cam[ée]ra/i.test(doc[5] || ''); const segs = docDecoupe(doc[6]), large = !/vertical/i.test(doc[5] || ''), leg = !/sans (les )?sous[- ]?titres?/i.test(doc[5] || '');
        if (segs.length) { const nvo = segs.filter((x) => x.mode === 'vo').length;
          if (nvo) { docImages(segs, large, leg); return 'Choisis les ' + nvo + ' image' + (nvo > 1 ? 's' : '') + ' de tes plans en voix off, dans l\'ordre du texte. Je prépare ensuite ma voix et je tourne les ' + segs.length + ' plans d\'une traite.'; }
          docTourner(segs, large, leg, /pr[ée]sentatrice|face cam[ée]ra/i.test(doc[5] || '')).catch((e) => { console.warn('film', e); filmDit('Le documentaire n\'a pas abouti : ' + String((e && e.message) || e).slice(0, 120) + '.'); FILM.on = false; });
          return 'Je prépare ma voix, puis je tourne les ' + segs.length + ' plans. Ne touche pas l\'écran pendant le tournage.'; } }
      const pod = FILM.ok && !FILM.on && s.match(POD_Q);
      if (pod) { podcastFaire(pod[3].trim()).catch((e) => { console.warn('film', e); filmDit('Le podcast n\'a pas abouti : ' + String((e && e.message) || e).slice(0, 120) + '.'); }); return 'Je prépare le podcast avec ma voix.'; }
      const pr = FILM.ok && !FILM.on && s.match(/^\s*pr[ée]sente(?:[- ]toi)?\b([^:]{0,40}):\s*([\s\S]+)$/i);
      if (pr) { const lg = /\b(en large|horizontal|paysage|16.?9)\b/i.test(pr[1] || ''), leg = !/sans (les )?sous[- ]?titres?/i.test(pr[1] || '');
        filmAvecSaVoix(pr[2].trim(), leg, { presente: true, large: lg }).catch((e) => { console.warn('film', e); filmDit('Je n\'ai pas réussi à me filmer : ' + String((e && e.message) || e).slice(0, 120) + '.'); FILM.on = false; });
        return 'Je prépare ma voix, puis je me filme en présentatrice : plan serré sur mon visage, face à l\'objectif' + (lg ? ', en large' : ', en vertical') + '. Ne touche pas l\'écran pendant le tournage.'; }
      const m = FILM.ok && !FILM.on && s.match(FILM_Q);
      if (m) { const texte = (m[4] || '').trim(), leg = !/sans (les )?sous[- ]?titres?/i.test(m[3] || '');
        const pres = /pr[ée]sentatrice|face cam[ée]ra/i.test(m[3] || ''), lg = /\b(en large|horizontal|paysage|16.?9)\b/i.test(m[3] || '');
        if (texte) { filmAvecSaVoix(texte, leg, { presente: pres, large: lg }).catch((e) => { console.warn('film', e); filmDit('Je n\'ai pas réussi à me filmer : ' + String((e && e.message) || e).slice(0, 120) + '.'); FILM.on = false; }); return pres ? 'Je prépare ma voix, puis je me filme en présentatrice : plan serré sur mon visage, face à l\'objectif' + (lg ? ', en large' : ', en vertical') + '. Ne touche pas l\'écran pendant le tournage.' : 'Je prépare ma voix, puis je me filme. Ne touche pas l\'écran pendant le tournage : ce que tu vois est ce qui est filmé.'; }
        filmChoisir('', leg); return 'Choisis le fichier son de la voix (mp3, wav, m4a). Je me filme dès que je l\'ai, en bougeant les lèvres dessus.'; }
    } catch (e) { console.warn('film', e); }
    return _rl6(t);
  }; }
