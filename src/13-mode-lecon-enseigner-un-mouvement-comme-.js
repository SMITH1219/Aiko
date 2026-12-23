/* ══ MODE LEÇON : enseigner un mouvement comme une vraie prof ══
   1) démonstration complète de face ; 2) découpage en étapes, chacune au ralenti de face puis de profil, avec ses consignes ;
   3) enchaînement « avec moi » en miroir au ralenti ; 4) à vitesse réelle, répété. Pause, étape suivante, vitesse, arrêt. */
const LESSON = { on: false, paused: false, skip: false, mul: 1, inner: false, id: 0, label: '', view: 0, fwd: null };
const _lq = new THREE.Quaternion(), _lv = new THREE.Vector3();
function bodyYaw() {                                   // orientation réelle du corps, déduite de la position des deux hanches
  if (!bones.lUpLeg || !bones.rUpLeg) return 0;
  bones.lUpLeg.getWorldPosition(_lv); const x1 = _lv.x, z1 = _lv.z; bones.rUpLeg.getWorldPosition(_lv);
  const sx = x1 - _lv.x, sz = z1 - _lv.z;               // vecteur droite → gauche
  const y = Math.atan2(-sz, sx);                         // avant = côté perpendiculaire
  if (LESSON.fwd === null) LESSON.fwd = y;               // au repos elle est de face : c'est la référence
  const d = y - LESSON.fwd; return Math.atan2(Math.sin(d), Math.cos(d));
}
function lessonCamFollow(k, acc) {                     // comme une prof face à sa classe : son corps se recale doucement vers toi,
  if (!vrm) return;                                      // les tours et les pas restent visibles ; la caméra garde l'angle choisi
  const S = vrm.scene.rotation.y, body = bodyYaw() - S;
  if (acc.m == null) acc.m = body;
  let d = Math.atan2(Math.sin(body - acc.m), Math.cos(body - acc.m)); acc.m += d * 0.035;      // orientation moyenne lissée (~2-3 s)
  let e = Math.atan2(Math.sin(-acc.m - S), Math.cos(-acc.m - S)); vrm.scene.rotation.y = S + e * 0.08;
  d = Math.atan2(Math.sin(LESSON.view - CAM.yaw), Math.cos(LESSON.view - CAM.yaw)); CAM.yaw += d * 0.25;
}
const _sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function lessonUI(show) {
  let el = document.getElementById('lesson');
  const lg = document.getElementById('log'); if (lg) lg.style.visibility = show ? 'hidden' : '';
  if (!show) { if (el) el.remove(); return; }
  if (el) return el;
  el = document.createElement('div'); el.id = 'lesson';
  el.style.cssText = 'position:fixed;left:8px;right:8px;top:66px;z-index:30;pointer-events:auto;background:rgba(16,13,10,.78);border:1px solid #3a3029;border-radius:14px;padding:7px 10px;color:#f4efe8;font:13px/1.3 system-ui,sans-serif;backdrop-filter:blur(8px)';
  el.innerHTML = '<div id="lesson-title" style="font-weight:700;font-size:13px;color:#f0a070;margin-bottom:4px"></div><div id="lesson-cap"></div><div id="lesson-bar" style="height:3px;background:#3a3029;border-radius:2px;margin:6px 0"><div id="lesson-prog" style="height:3px;width:0;background:#d5560f;border-radius:2px"></div></div><div style="display:flex;gap:6px;justify-content:space-between"></div>';
  const row = el.lastChild;
  const mk = (id, label, fn) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.id = id; b.textContent = label; b.onclick = fn; b.style.cssText = 'flex:1;padding:6px 0;min-height:32px;font-size:13px'; row.appendChild(b); return b; };
  mk('lesson-pause', '⏸', () => { LESSON.paused = !LESSON.paused; $('#lesson-pause').textContent = LESSON.paused ? '▶' : '⏸'; if (gst && gst.win) gst.tscale = LESSON.paused ? 0 : gst.base * LESSON.mul; });
  mk('lesson-next', '⏭', () => { LESSON.skip = true; });
  mk('lesson-speed', '×1', () => { LESSON.mul = LESSON.mul >= 1.5 ? 0.5 : LESSON.mul + 0.25; $('#lesson-speed').textContent = '×' + LESSON.mul; if (gst && gst.win && !LESSON.paused) gst.tscale = gst.base * LESSON.mul; });
  mk('lesson-view', '↻ vue', () => { LESSON.view = LESSON.view < 0.5 ? 1.5708 : LESSON.view < 2 ? 3.1416 : 0; LESSON.userView = true; });
  mk('lesson-stop', '✕', () => lessonStop());
  document.body.appendChild(el); return el;
}
function lessonCap(title, text, prog) {
  const el = lessonUI(true); el.querySelector('#lesson-title').textContent = title; el.querySelector('#lesson-cap').textContent = text;
  if (prog != null) el.querySelector('#lesson-prog').style.width = Math.round(prog * 100) + '%';
}
function lessonStop() {
  LESSON.on = false; LESSON.id++;
  if (gst && gst.win) { gst.win = null; gst.dur = gst.t + 0.6; }
  lessonUI(false); CAM.yaw = 0; LESSON.acc = null; if (vrm) vrm.scene.rotation.y = 0;
}
function lessonSource(q) {
  const clean = ' ' + _nrm(q).replace(/[-_]+/g, ' ') + ' ';
  let cq = clean;
  for (let r = 0; r < 3; r++) cq = cq.replace(/ (apprends|apprendre|enseigne|montre|donne|donner|veux|voudrais|aimerais|peux|tu|je|j|un|une|le|la|les|du|des|de|d|a|au|stp|svp|s il te plait|comment|on|fait|faire|realise|cours|lecon|tuto|moi|me|m|pour|danser|mouvement|pas|la|ca|ce|cette) /g, ' ');
  cq = cq.replace(/\s+/g, ' ').trim();
  /* (20 déc.) Vu en lançant de vrais cours : elle annonçait « On apprend donne yoga », « sport pompes » — le titre était
     le reste brut de la phrase. Le titre est maintenant le VRAI nom du mouvement qu'elle va montrer (celui de sa
     bibliothèque), et la phrase tapée ne sert plus qu'à le trouver. */
  const _nom = (h) => { /* le champ « fr » est une liste de mots-clés (« squat squats flexion ») : le nom, c'est le premier */
    const f = String((h && h.fr) || '').trim().split(/\s+/)[0] || ''; if (!f) return cq || q;
    return ({ etirement: 'étirement', echauffement: 'échauffement', equilibre: 'équilibre' })[f] || f; };
  const _nomG = (k) => { try { for (const fr in GLIB_FR) if (GLIB_FR[fr] === k && fr.length > 2) return fr; } catch (_) {} return String(k).replace(/[-_]+/g, ' '); };
  let d = cq ? directGesture('fais ' + cq + ' ') : null;
  if (d && typeof d === 'string' && d.startsWith('mv:')) { const h = libFind(d.slice(3)); if (h) return { kind: 'clip', hit: h, label: _nom(h) }; d = null; }
  if (d) { const k = GLIB[d] ? d : (GLIB_FR[d] && GLIB[GLIB_FR[d]]) ? GLIB_FR[d] : null; if (k && GLIB[k].dur >= 2) return { kind: 'glib', name: k, label: _nomG(k) }; }
  const h = libFind(cq || q); if (h) return { kind: 'clip', hit: h, label: _nom(h) };
  return null;
}
async function lessonGst(src, mirror) {
  if (src.kind === 'glib') return { name: src.name, t: 0, dur: 1e9, lib: GLIB[src.name], age: 0 };
  const c = await libClip(src.hit.id);
  return { name: 'lib:' + src.hit.id, en: src.hit.en || '', t: 0, dur: 1e9, clip: c, speed: 1, mirror: !!mirror, reps: 1, age: 0 };
}
async function lessonPlan(label, en, k, D) {
  const steps = Array.from({ length: k }, (_, i) => i === 0 ? 'Début du mouvement : place tes pieds comme moi, genoux souples, et compte avec moi 1, 2, 3, 4.'
    : i === k - 1 ? 'Fin du mouvement : termine bien la position, garde l\'équilibre, puis relâche.' : 'Partie ' + (i + 1) + ' : regarde mes pieds puis mes hanches, et suis le rythme 1, 2, 3, 4.');
  const plan = { intro: 'On apprend « ' + label + ' ». Je te le montre en entier, puis on le décompose en ' + k + ' étapes au ralenti, et on le fait ensemble.', etapes: steps, conseils: 'Respire, reste détendue, et refais-le plusieurs fois : la fluidité vient avec la répétition.' };
  const SM = (cap.sample || ownOk || DIRECT || brainNet) ? brainSample : null; if (!SM) return plan;
  const prompt = 'Tu es une professeure experte (danse, sport, yoga, arts martiaux). Tu enseignes le mouvement « ' + label + ' »' + (en ? ' (description technique de la capture : ' + en + ')' : '') + ', d\'une durée de ' + D.toFixed(1) + ' s, découpé en ' + k + ' parties égales que l\'élève voit au ralenti. '
    + 'Réponds uniquement en JSON strict : {"intro": "1 à 2 phrases d\'introduction", "etapes": [exactement ' + k + ' chaînes, une par partie : position des pieds, poids du corps, hanches, bras, regard, comptes, et l\'erreur fréquente à éviter, en 2 phrases maximum], "conseils": "1 à 2 phrases"}. Français, tutoiement, ton chaleureux de prof.';
  plan.ready = (async () => { try {
    const r = await Promise.race([SM([{ role: 'user', content: prompt }], { onText: () => {}, maxTokens: 900 }), _sleep(90000).then(() => null)]);
    const m = r && String(r.text || '').match(/\{[\s\S]*\}/); if (!m) return plan;
    const j = JSON.parse(m[0]);
    if (j && Array.isArray(j.etapes) && j.etapes.length) {
      plan.intro = String(j.intro || plan.intro).slice(0, 400); plan.conseils = String(j.conseils || plan.conseils).slice(0, 400);
      plan.etapes = steps.map((x, i) => String(j.etapes[i] || x).slice(0, 320)); plan.precise = true;
    }
  } catch (_) {} })();
  return plan;   // la leçon démarre tout de suite ; les consignes précises remplacent les génériques dès qu'elles arrivent
}
async function lessonPhase(id, src, win, reps, base, mirror, yaw, title, text, prog, sayIt) {
  if (!LESSON.on || LESSON.id !== id) return false;
  lessonCap(title, text, prog); if (sayIt) speak(sayIt);
  if (yaw != null && !LESSON.userView) LESSON.view = yaw;
  const g = await lessonGst(src, mirror); if (!LESSON.on || LESSON.id !== id) return false;
  Object.assign(g, { win: [win[0], win[1]], winRep: reps, base, t: win[0], tscale: LESSON.paused ? 0 : base * LESSON.mul });
  gQueue.length = 0; gst = g; LESSON.skip = false;
  const acc = LESSON.acc || (LESSON.acc = {});
  while (LESSON.on && LESSON.id === id && gst === g && !g.done && !LESSON.skip) { lessonCamFollow(0.1, acc); await _sleep(80); }
  LESSON.skip = false;
  return LESSON.on && LESSON.id === id;
}
function teach(q) {
  const src = lessonSource(String(q || ''));
  if (!src) return false;
  if (LESSON.on && LESSON.label === src.label) return true;
  lessonStop(); LESSON.fwd = null; bodyYaw(); LESSON.view = 0; LESSON.userView = false;
  LESSON.on = true; LESSON.paused = false; LESSON.mul = 1; LESSON.label = src.label; const id = ++LESSON.id;
  (async () => {
    try {
      let D = src.kind === 'glib' ? GLIB[src.name].dur : 0;
      if (src.kind === 'clip') { const c = await libClip(src.hit.id); D = Math.min(24, c.n / c.fps); }
      const k = Math.max(2, Math.min(6, Math.round(D / 2.2)));
      CAM.py = -0.2 * body.k; CAM.dist = 4.5 * body.k; CAM.yaw = 0; CAM.pitch = 0.05;
      lessonCap('Leçon : ' + src.label, 'Je prépare la leçon…', 0);
      addLog('ai', 'Leçon « ' + src.label + ' » : je te montre en entier, puis étape par étape au ralenti, puis on le fait ensemble. Les boutons en haut te permettent de faire pause, passer, changer la vitesse ou la vue.');
      const plan = await lessonPlan(src.label, src.kind === 'clip' ? src.hit.en : '', k, D);
      const seg = (i) => [D * i / k, D * (i + 1) / k];
      const total = 2 + k + 2; let n = 0;
      const P = (...a) => lessonPhase(id, src, ...a);
      if (!await P([0, D], 1, 1, false, 0, 'Démonstration complète', plan.intro, n++ / total, plan.intro)) return;
      for (let i = 0; i < k; i++) {
        const tt = 'Étape ' + (i + 1) + ' / ' + k;
        if (!await P(seg(i), 2, 0.45, false, 0, tt + ' — de face, au ralenti', plan.etapes[i], n / total, plan.etapes[i])) return;
        if (!await P(seg(i), 1, 0.45, false, 1.5708, tt + ' — de profil', plan.etapes[i], (n + 0.6) / total)) return;
        n++;
      }
      if (!await P([0, D], 2, 0.6, true, 0, 'Ensemble, au ralenti', 'À toi, avec moi : je suis en miroir, fais comme si tu te regardais dans une glace. On compte ensemble.', n++ / total, 'À toi, avec moi, en miroir et au ralenti.')) return;
      if (!await P([0, D], 3, 1, true, 0, 'À vitesse réelle', 'Maintenant à vitesse réelle, trois fois. ' + plan.conseils, n++ / total, 'Maintenant à vitesse réelle. ' + plan.conseils)) return;
      /* (20 déc.) SUIVI DE PROGRESSION — demandé avec les cours, jamais construit. Une leçon menée jusqu'au bout est
         comptée : combien de fois, quand pour la dernière fois. Elle le dit en finissant, et « ma progression » le liste. */
      let _fois = 1;
      try { if (!Array.isArray(life.cours)) life.cours = [];
        let c = life.cours.find((x) => x.nom === src.label);
        if (!c) { c = { nom: src.label, fois: 0, premier: Date.now(), dernier: 0 }; life.cours.push(c); if (life.cours.length > 60) life.cours.shift(); }
        c.fois++; c.dernier = Date.now(); _fois = c.fois; saveLife(); } catch (_) {}
      const _bravo = _fois === 1 ? 'Bravo, ta première leçon « ' + src.label + ' » est terminée !' : 'Bravo ! C\'est la ' + _fois + 'e fois qu\'on fait la leçon « ' + src.label + ' » ensemble.';
      lessonCap('Leçon terminée', _bravo + ' Dis « encore » pour recommencer, ou demande une autre leçon.', 1);
      speak(_bravo + ' Tu veux la refaire, ou passer à un autre mouvement ?');
      await _sleep(6000); if (LESSON.id === id) lessonStop();
    } catch (e) { console.warn('leçon', e); lessonStop(); }
  })();
  return true;
}
function libFind(q) {
  if (!LIB) return null;
  const qt = _nrm(q).split(/[\s\-]+/).filter((w) => w.length > 1 && !LIB_STOP.has(w)); if (!qt.length) return null;
  let best = null, bs = 0;
  for (const c of LIB) {
    let s = 0, hit = 0;
    for (const w of qt) {
      if (c.t.has(w)) { s += 2 * LIB_IDF(w); hit++; continue; }
      if (w.length >= 4) for (const t of c.t) if (t.length >= 4 && (t.startsWith(w.slice(0, 5)) || w.startsWith(t.slice(0, 5)))) { s += 1.2 * LIB_IDF(t); hit++; break; }
    }
    if (!hit) continue;
    s = s * (hit / qt.length) - 0.01 * c.en.length;       // couvrir toute la demande, préférer les descriptions précises
    const segs = c.en.split(/,|;|\band\b|\bthen\b/).filter((x) => x.trim()).length; if (segs > 1) s /= 1 + 0.45 * (segs - 1);   // un clip « fourre-tout » (5 activités) ne doit pas gagner sur un clip dédié
    if (s > bs) { bs = s; best = c; }
  }
  return bs >= 2 ? best : null;
}
const LIBB = {};
async function libClip(id) {
  if (LIBC[id]) return LIBC[id];
  const e = LIB && LIB.find((x) => x.id === id); if (!e) throw new Error('clip ' + id);
  const pk3 = String(e.pk).padStart(3, '0'), bf = './lib/b/' + String(Math.floor(e.pk / 10)).padStart(2, '0') + '.json';   // gros paquet de 100 mouvements (version autonome, moins de fichiers)
  if (LIBB[bf] === undefined) LIBB[bf] = fetch(bf).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const bundle = await LIBB[bf];
  let shard = bundle && bundle[pk3];
  if (!shard) {
    const pf = './lib/p/' + pk3 + '.json';            // paquet de 10 mouvements, gardé en cache
    LIBP[pf] = LIBP[pf] || fetch(pf).then((r) => { if (!r.ok) throw new Error('paquet ' + pf); return r.json(); });
    shard = await LIBP[pf];
  }
  const c = shard[id];
  const dec = (k, sc) => (c[k] ? Array.from(new Int16Array(_u8(c[k])), (v) => v / sc) : null);
  if (c.q3) return (LIBC[id] = { fps: c.fps, n: c.n, loop: false, bones: c.bones, q: clipDecodeQ3(c.q3, c.n, c.bones.length), dy: dec('dy', 10000), dx: dec('dx', 1000), dz: dec('dz', 1000), ct: c.ct ? new Uint8Array(_u8(c.ct)) : null, rd: c.rd || null, fu: c.fu || null, d: c.d, _sm: 1 });   // mouvement préparé : déjà nettoyé et filtré à la source
  const q = new Int16Array(_u8(c.q)), f = new Float32Array(q.length); for (let i = 0; i < q.length; i++) f[i] = q[i] / 32767;
  return (LIBC[id] = clipSmooth({ fps: c.fps, n: c.n, loop: false, bones: c.bones, q: f, dy: dec('dy', 10000), dx: dec('dx', 1000), dz: dec('dz', 1000), d: c.d }));
}
const LIB_ALIAS = [['leve les bras', 'stretch'], ['leve tes bras', 'stretch'], ['bras en l\'air', 'stretch'], ['mains en l\'air', 'stretch'], ['twerk a quatre pattes', 'twerk4'], ['twerk quatre pattes', 'twerk4'], ['twerk au sol', 'twerk4'], ['twerk', 'twerk'], ['danse orientale', 'belly'], ['danse du ventre', 'belly'], ['orientale', 'belly'], ['shimmy', 'shimmy'], ['grand ecart facial', 'splitside'], ['ecart facial', 'splitside'], ['grand ecart', 'split'],
  ['karate', 'kiba'], ['kiba', 'kiba'], ['mae geri', 'maegeri'], ['coup de pied karate', 'maegeri'], ['a genoux', 'agenoux'], ['genoux', 'agenoux'], ['accroupi', 'accroupie'], ['hip hop', 'hiphop'], ['hiphop', 'hiphop'], ['indienne', 'danseindienne'], ['bollywood', 'danseindienne'],
  ['pompes', 'pompes'], ['push up', 'pompes'], ['pushup', 'pompes'], ['gainage', 'planche'], ['planche', 'planche'], ['marche militaire', 'mv:marching'], ['marcher', 'mv:walk'], ['marche', 'mv:walk'], ['squats', 'mv:alternating squats'], ['squat', 'mv:alternating squats'], ['flexions', 'mv:alternating squats'], ['valse', 'slowdance'], ['cha cha', 'mv:salsa dance'], ['bachata', 'mv:salsa dance'], ['jumping jack', 'mv:alternating jumping jacks'], ['kung fu', 'mv:kick punch'], ['arts martiaux', 'mv:kick punch'], ['combat', 'mv:boxing'], ['taekwondo', 'mv:kick'], ['capoeira', 'mv:cartwheel']];
let libLast = null;
function libPlay(q, opt = {}) {                          // joue n'importe quel mouvement de la bibliothèque ; opt : speed, mirror, reps (mode prof)
  if (typeof q === 'string') {                         // raccourcis : postures porteuses et clips déjà chargés
    const n = ' ' + _nrm(q).replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim() + ' ';   // « grand-ecart » = « grand écart »
    for (const [k, v] of LIB_ALIAS) if (n.includes(' ' + k + ' ') || n.includes(' ' + k)) { if (typeof v === 'string' && !v.startsWith('mv:')) { playGesture(v); return { id: v, en: v }; } q = v.slice(3); break; }
  }
  const hit = typeof q === 'object' && q ? q : libFind(q); if (!hit) return null;
  if (LESSON.on && !LESSON.inner) return null;
  libLast = { hit, opt };
  libClip(hit.id).then((c) => {
    const sp = Math.max(0.2, Math.min(2, opt.speed || 1)), reps = Math.max(1, Math.min(6, opt.reps || 1));
    gQueue.length = 0;
    gst = { name: 'lib:' + hit.id, en: hit.en || '', t: 0, dur: (c.n / c.fps) * reps / sp + 0.6, clip: c, speed: sp, mirror: !!opt.mirror, reps };
  }).catch((e) => console.warn('lib', e));
  return hit;
}
const _cq1 = new THREE.Quaternion(), _cq2 = new THREE.Quaternion(), _rmq = new THREE.Quaternion(), _rmv = new THREE.Vector3(), _rms = new THREE.Vector3();
const _mir = (n) => (n.startsWith('left') ? 'right' + n.slice(4) : n.startsWith('right') ? 'left' + n.slice(5) : n);
const _ci = [0, 0, 0, 0];
function applyClip(g, w, b) {
  const c = g.clip, nb = c.bones.length, sp = g.speed || 1, reps = g.reps || 1;
  if (c.ct && c._prep !== vrm) clipPrep(c);                              // appuis adaptés à son corps (une fois par mouvement)
  else if (!c.ct && c.rd && c._rt !== vrm) clipRetarget(c);               // anciens mouvements nommés : au moins la bonne pose des jambes et des pieds
  let fr = (g.ph != null ? g.ph : g.t * sp) * c.fps;                      // g.ph : temps propre du mouvement quand sa cadence varie (marche dirigée : plus lente quand elle va moins vite)
  if (reps > 1 && !c.loop) fr = Math.min(fr, c.n * reps - 1) % c.n;      // mode prof : le mouvement est répété
  if (!c.loop) fr = Math.min(fr, c.n - 1);
  const I = crIdx(c, fr, _ci), W = crWeights(fr - Math.floor(fr));        // interpolation lisse entre les images enregistrées
  g._fr = c.loop ? fr % c.n : fr;
  const m = g.mirror ? -1 : 1;                                            // miroir : face à l'élève, gauche et droite inversées
  for (let j = 0; j < nb; j++) {
    const bone = b[CLIP_BONES[g.mirror ? _mir(c.bones[j]) : c.bones[j]]]; if (!bone) continue;
    crQuat(c.q, nb, j, I, W, m, _cq1);
    bone.quaternion.slerp(_cq1, w);
  }
  if (b.hips) {
    b.hips.position.y += crScalar(c.dy, I, W) * body.hipsY * w;
    if (c.ct) { b.hips.position.x += ((body.hipsX || 0) - b.hips.position.x) * w; b.hips.position.z += ((body.hipsZ || 0) - b.hips.position.z) * w; }   // le balancement de repos (poids d'une jambe sur l'autre) ne continue pas sous le mouvement : il ferait glisser les pieds
    if (c.dx) {                                                           // déplacement réel du corps (comme dans les jeux récents : c'est le mouvement qui fait avancer le personnage)
      const rs = c.rs || 1, X = crScalar(c.dx, I, W) * body.hipsY * m * rs, Z = crScalar(c.dz, I, W) * body.hipsY * rs;
      if (g._pf === undefined || fr < g._pf) { g._px = X; g._pz = Z; }      // début du mouvement ou reprise d'une répétition : pas de saut
      const pr = b.hips.parent; pr.getWorldQuaternion(_rmq); pr.getWorldScale(_rms);
      _rmv.set((X - g._px) * _rms.x, 0, (Z - g._pz) * _rms.z).applyQuaternion(_rmq);
      WORLD.x += _rmv.x * w; WORLD.z += _rmv.z * w; g._px = X; g._pz = Z; g._pf = fr;
      rig.position.x += _rmv.x * w; rig.position.z += _rmv.z * w;          // tout de suite (sinon le corps a une image de retard sur ses jambes, et les pieds glissent à chaque changement de vitesse)
    }
  }  if (g.nav && typeof navAvance === 'function') navAvance(g, w);          // marche dans son monde : c'est la navigation qui la déplace et l'oriente
}
function playGesture(name) {
  try { played.push({ n: String(name || ''), at: Date.now() }); if (played.length > 40) played.shift(); } catch (_) {}
  if (LESSON.on && !LESSON.inner && !String(name || '').startsWith('prof:')) return false;   // une leçon en cours n'est pas interrompue par un geste spontané
  name = String(name || '').trim().toLowerCase();
  { const sp = name.replace(/[-_]+/g, ' '); if (!(name in POSTURES) && !GLIB[name] && !CLIPS[name] && !GLIB_FR[name] && !GEST_FR[name] && !POSTURE_FR[name]) { const a = LIB_ALIAS.find((x) => x[0] === _nrm(sp)); if (a && typeof a[1] === 'string' && !a[1].startsWith('mv:')) name = a[1]; else if (GLIB_FR[sp] || GEST_FR[sp] || POSTURE_FR[sp] || GLIB[sp]) name = sp; } }
  if (!GLIB[name] && !name.startsWith('touch:')) { const tp = touchParse(name); if (tp) name = tp[0]; }
  if (name.startsWith('touch:') && !GLIB[name]) { const [, z, st, h, fo] = name.split(':'); const d = touchDef(z, st, h, fo); if (d) GLIB[name] = d; }
  name = POSTURE_FR[name] || name;
  if (name in POSTURES) {                                   // posture porteuse : elle la prend, la tient quelques secondes, puis se relève
    if (gst && gst.t < gst.dur - 0.5) gst.dur = gst.t + 0.5;            // le geste en cours se termine en douceur : jamais deux mouvements du corps entier superposés
    freePose = POSTURES[name]; postureT = name === 'debout' ? 0 : 5.0;
    if (name === 'debout') freePose = null;
    return true;
  }
  const cn = CLIPS[name] ? name : CLIPS[CLIP_FR[name]] ? CLIP_FR[name] : null;
  if (cn) { freePose = null; const c = CLIPS[cn]; gst = { name: cn, t: 0, dur: c.loop ? 6 : c.n / c.fps + 0.6, clip: c }; return true; }
  name = GLIB_FR[name] || GEST_FR[name] || name;
  if (GLIB[name]) { const L = GLIB[name]; if (L.ground || L.root || (L.fk && /UpLeg|LowLeg|hips/.test(JSON.stringify(L.fk)))) freePose = null; gst = { name, t: 0, dur: L.dur, lib: L }; return true; }
  if (name.startsWith('prof:')) { teach(name.slice(5)); return true; }   // vraie leçon : démonstration, étapes, pratique   // mode prof : ralenti, en miroir, répété
  if (name.startsWith('mv:')) return !!libPlay(name.slice(3));
  if (!GEST[name]) return !!libPlay(name);              // tout autre mouvement : la bibliothèque complète
  if (name === 'shift') shiftDir = -shiftDir;
  gst = { name, t: 0, dur: GEST[name] };
  return true;
}
const gQueue = [];                                  // plusieurs gestes dans une réponse : joués l'un après l'autre
function playGestures(list) {
  try { if (typeof corpsGeste === 'function') [].concat(list || []).forEach((g) => corpsGeste(typeof g === 'string' ? g : (g && g.name))); } catch (_) {}
  const a = String(list || '').split(',').map((x) => x.trim()).filter(Boolean).slice(0, 3);
  gQueue.length = 0; a.forEach((g, i) => { if (i === 0) playGesture(g); else gQueue.push(g); });
}
window.aiko = Object.assign(window.aiko || {}, {     // pour le développement futur : jouer, ajouter, lister des gestes
  gesture: (n) => playGesture(n),
  direct: (t) => directGesture(String(t || '').toLowerCase()),
  teach: (q) => teach(q),
  lesson: () => ({ yaw: +bodyYaw().toFixed(2), cam: +CAM.yaw.toFixed(2), view: LESSON.view, on: LESSON.on, title: (document.getElementById('lesson-title') || {}).textContent || '', cap: (document.getElementById('lesson-cap') || {}).textContent || '' }),
  move: (q, opt) => { const h = libPlay(q, opt || {}); return h ? { id: h.id, description: h.en } : null; },   // n'importe quel mouvement (FR ou EN)
  teachMove: (q, opt) => { const h = libPlay(q, Object.assign({ speed: 0.6, mirror: true, reps: 3 }, opt || {}));   // (s'appelait aussi « teach » et écrasait la vraie leçon)
 return h ? { id: h.id, description: h.en } : null; },
  find: (q, k = 8) => { if (!LIB) return []; const r = []; const qt = String(q || ''); const best = libFind(qt); if (best) r.push({ id: best.id, description: best.en }); return r.slice(0, k); },
  library: () => (LIB ? LIB.length : 0),
  defineGesture: (n, def) => { if (n && def && def.dur) { GLIB[String(n).toLowerCase()] = def; return true; } return false; },
  gestures: () => [...Object.keys(GLIB), ...Object.keys(GEST), ...Object.keys(CLIPS), ...Object.keys(POSTURES).filter((p) => p !== 'debout')],
  defineHand: (n, shape) => { if (n && shape) { HAND[String(n).toLowerCase()] = shape; return true; } return false; },
  hands: () => Object.keys(HAND),
  jigState: () => ({ gain: jigGainMul, off: jig.map((j) => j.off.length()) }),   // debug : dosage et amplitude du rebond
  poseState: () => ({ spineX: bones.spine ? bones.spine.rotation.x : 0, chestX: bones.chest ? bones.chest.rotation.x : 0, hipsX: bones.hips ? bones.hips.position.x : 0, lung: breathLvl(brPh) }),   // debug : respiration/dérive
  faceState: () => ({ blinkT, micro: microName, microW, blinks: window.__blinks || 0 }),   // debug : clignement et micro-expressions
  postures: () => Object.keys(POSTURES),
  posture: (n) => { const k = String(n || '').toLowerCase(); if (!(k in POSTURES)) return false; freePose = POSTURES[k]; return true; },
  poseState2: () => ({ freeW, posture: freePose, hipY: bones.hips ? bones.hips.position.y : 0,
    kneeL: bones.lLowLeg ? bones.lLowLeg.rotation.x : 0, kneeR: bones.rLowLeg ? bones.rLowLeg.rotation.x : 0,
    footLY: bones.lFoot ? bones.lFoot.getWorldPosition(new THREE.Vector3()).y : 0,
    rigY: rig.position.y, anchLY: body.anchL ? body.anchL.y : null,
    toeLY: bones.lToes ? bones.lToes.getWorldPosition(new THREE.Vector3()).y : 0 }),   // debug : posture porteuse
});
// accès debug live pour l'outillage de test (gestes, NaN) — sans effet sur le produit
Object.defineProperties(window.__t = window.__t || {}, {
  gst: { get: () => gst, configurable: true },
  vrm: { get: () => vrm, configurable: true },
  jig: { get: () => jig, configurable: true },
  romHits: { get: () => romHits, configurable: true },
  bones: { get: () => bones, configurable: true },
  FL: { get: () => FL, configurable: true },
  CAM: { get: () => CAM, configurable: true },
});
/* Cinématique inverse à deux os (épaule → coude → poignet), dans l'espace du monde */
const _ik = { s: new THREE.Vector3(), e: new THREE.Vector3(), h: new THREE.Vector3(), t: new THREE.Vector3(), n: new THREE.Vector3(), m: new THREE.Vector3(),
  E: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Quaternion(), p: new THREE.Quaternion(), I: new THREE.Quaternion() };
function ikRotate(bone, from, to, w) {
  _ik.q.setFromUnitVectors(from.normalize(), to.normalize());
  if (w < 1) _ik.q.copy(_ik.I.clone().slerp(_ik.q, w));                   // (avant : slerpQuaternions(I, q, w) écrivait dans q en le remettant à zéro — l'IK partielle ne faisait rien, puis tout d'un coup à w = 1)
  bone.getWorldQuaternion(_ik.w); bone.parent.getWorldQuaternion(_ik.p);
  bone.quaternion.copy(_ik.p.invert().multiply(_ik.q.multiply(_ik.w)));
  bone.updateWorldMatrix(false, true);
}
function armIK(up, lo, hand, tgt, pole, w) {
  if (!up || !lo || !hand || w <= 0.001) return;
  up.getWorldPosition(_ik.s); lo.getWorldPosition(_ik.e); hand.getWorldPosition(_ik.h);
  const a = _ik.s.distanceTo(_ik.e), b = _ik.e.distanceTo(_ik.h);
  _ik.n.copy(tgt).sub(_ik.s); let dl = _ik.n.length(); const dmin = 0.52 * Math.min(a, b);
  // Cible à moins de ~12 cm de l'épaule (une main ne peut pas y être) : la direction épaule→cible n'a plus de sens et changeait d'une image à l'autre —
  // le bras entier basculait (mesuré : avant-bras retourné de 180° en une image pendant « mains sur les hanches »). On la ramène en douceur vers la direction actuelle du bras.
  if (dl < dmin) { const t = dl / dmin; _ik.a.copy(_ik.e).sub(_ik.s).normalize(); _ik.n.multiplyScalar(t / dmin).addScaledVector(_ik.a, 1 - t); if (_ik.n.lengthSq() < 1e-8) _ik.n.copy(_ik.a); dl = dmin; }
  const d = Math.max(0.05, Math.min(dl, a + b - 0.002)); _ik.n.normalize();
  const x = (a * a - b * b + d * d) / (2 * d), hh = Math.sqrt(Math.max(0, a * a - x * x));
  _ik.m.copy(pole).addScaledVector(_ik.n, -pole.dot(_ik.n)); { const pl = pole.length() || 1, lm = _ik.m.length() / pl;
    if (lm < 0.35) { _ik.a.copy(_ik.e).sub(_ik.s); _ik.a.addScaledVector(_ik.n, -_ik.a.dot(_ik.n)); const la = _ik.a.length();   // repère du coude presque aligné avec le bras : on s'appuie sur la position actuelle du coude
      if (la > 1e-4) _ik.m.addScaledVector(_ik.a, (0.35 - lm) * pl / la); } }
  if (_ik.m.lengthSq() < 1e-10) _ik.m.set(0, -1, 0).addScaledVector(_ik.n, _ik.n.y); _ik.m.normalize();
  _ik.E.copy(_ik.s).addScaledVector(_ik.n, x).addScaledVector(_ik.m, hh);
  ikRotate(up, _ik.a.copy(_ik.e).sub(_ik.s), _ik.b.copy(_ik.E).sub(_ik.s), w);
  lo.getWorldPosition(_ik.e); hand.getWorldPosition(_ik.h);
  _ik.t.copy(_ik.s).addScaledVector(_ik.n, d);
  ikRotate(lo, _ik.a.copy(_ik.h).sub(_ik.e), _ik.b.copy(_ik.t).sub(_ik.e), w);
}
/* ══ MOUVEMENTS PRÉPARÉS (la méthode des jeux récents) ══
   Hors ligne (mocap/tools/prep.py), chaque mouvement capturé est nettoyé et annoté une fois pour toutes : pour chaque image on sait
   quel pied est réellement posé (appui) et si le corps est en l'air. Ici, au chargement, on adapte ces appuis au corps d'Aiko
   (ses jambes n'ont pas les proportions de la personne capturée) :
   1. l'échelle du déplacement est recalculée pour que ses pieds posés restent immobiles ;
   2. chaque appui devient un point fixe au sol : on calcule, image par image, de combien déplacer le pied pour qu'il y reste
      (et on raccorde en douceur pendant que le pied est en l'air) ;
   3. les vrais temps de vol (sauts, course) sont conservés : elle décolle vraiment au lieu d'être recollée au sol à chaque image.
   À l'affichage, il ne reste qu'à appliquer ces corrections aux jambes (IK) : aucun calcul d'appui « à la volée », donc aucun clignotement. */

/* rotations compactes : la plus grande composante du quaternion est retirée (retrouvée par le calcul), les 3 autres tiennent sur 15 bits */
function clipDecodeQ3(b64, n, nb) {
  const v = new Uint16Array(_u8(b64)), q = new Float32Array(n * nb * 4), K = 0.7072 / 16383;
  for (let i = 0, o = 0; i < n * nb; i++, o += 4) {
    const a = v[i * 3], b = v[i * 3 + 1], c = v[i * 3 + 2], big = (a >> 15) | ((b >> 15) << 1);
    const r0 = ((a & 32767) - 16384) * K, r1 = ((b & 32767) - 16384) * K, r2 = ((c & 32767) - 16384) * K;
    q[o + big] = Math.sqrt(Math.max(0, 1 - r0 * r0 - r1 * r1 - r2 * r2));
    q[o + (big + 1) % 4] = r0; q[o + (big + 2) % 4] = r1; q[o + (big + 3) % 4] = r2;
  }
  for (let j = 0; j < nb; j++) for (let i = 1; i < n; i++) {                 // même « signe » d'une image à l'autre : l'interpolation reste lisse
    const m = (i * nb + j) * 4, p = m - nb * 4;
    if (q[m] * q[p] + q[m + 1] * q[p + 1] + q[m + 2] * q[p + 2] + q[m + 3] * q[p + 3] < 0) { q[m] = -q[m]; q[m + 1] = -q[m + 1]; q[m + 2] = -q[m + 2]; q[m + 3] = -q[m + 3]; }
  }
  return q;
}

/* interpolation lisse entre les images (Catmull-Rom) : la vitesse ne change plus brusquement à chaque image enregistrée */
const _crw = [0, 0, 0, 0];
function crWeights(f) { const f2 = f * f, f3 = f2 * f; _crw[0] = -0.5 * f + f2 - 0.5 * f3; _crw[1] = 1 - 2.5 * f2 + 1.5 * f3; _crw[2] = 0.5 * f + 2 * f2 - 1.5 * f3; _crw[3] = -0.5 * f2 + 0.5 * f3; return _crw; }
function crIdx(c, fr, out) {                                                 // les 4 images autour de l'instant demandé
  const n = c.n; let i1 = Math.floor(fr);
  if (c.loop) { i1 = ((i1 % n) + n) % n; out[0] = (i1 + n - 1) % n; out[1] = i1; out[2] = (i1 + 1) % n; out[3] = (i1 + 2) % n; }
  else { i1 = Math.max(0, Math.min(n - 1, i1)); out[0] = Math.max(0, i1 - 1); out[1] = i1; out[2] = Math.min(n - 1, i1 + 1); out[3] = Math.min(n - 1, i1 + 2); }
  return out;
}
function crScalar(a, I, W) { return a[I[0]] * W[0] + a[I[1]] * W[1] + a[I[2]] * W[2] + a[I[3]] * W[3]; }
function crQuat(q, nb, j, I, W, m, out) {                                    // m : miroir (−1) ou non (1)
  const p1 = (I[1] * nb + j) * 4; let x = 0, y = 0, z = 0, w = 0;
  for (let k = 0; k < 4; k++) {
    const p = (I[k] * nb + j) * 4;
    const s = (q[p] * q[p1] + q[p + 1] * q[p1 + 1] + q[p + 2] * q[p1 + 2] + q[p + 3] * q[p1 + 3] < 0 ? -1 : 1) * W[k];
    x += q[p] * s; y += q[p + 1] * s; z += q[p + 2] * s; w += q[p + 3] * s;
  }
  const l = 1 / (Math.sqrt(x * x + y * y + z * z + w * w) || 1);
  return out.set(x * l, m * y * l, m * z * l, w * l);
}

/* Adaptation au squelette d'Aiko : la personne capturée et Aiko n'ont pas la même pose de repos (jambes du squelette de capture écartées
   de 20°, pieds moins inclinés…). Pour chaque membre, on calcule la rotation qui amène l'os d'Aiko sur l'os capturé au repos, et on
   l'applique à toutes les images : ses jambes, ses pieds et ses bras pointent alors exactement où pointaient ceux de la personne. */
const CLIP_NEXT = { leftUpperArm: 'leftLowerArm', leftLowerArm: 'leftHand', rightUpperArm: 'rightLowerArm', rightLowerArm: 'rightHand',
  leftUpperLeg: 'leftLowerLeg', leftLowerLeg: 'leftFoot', rightUpperLeg: 'rightLowerLeg', rightLowerLeg: 'rightFoot' };   // pieds, mains, buste : leur repos (à plat, droit) correspond déjà
function clipRetarget(c) {
  if (!c.rd || c._rt === vrm || !bones.hips) return;
  if (!c.q0) c.q0 = Float32Array.from(c.q);                                 // rotations d'origine (pour un autre avatar plus tard)
  c._rt = vrm;
  const b = bones, n = c.n, nb = c.bones.length, pr = b.hips.parent, at = new Map(), par = [], C = [], Ci = [];
  c.bones.forEach((nm, j) => {
    const o = b[CLIP_BONES[nm]]; let pi = -1, cq = null;
    if (o) { let p = o.parent; while (p && p !== pr) { if (at.has(p)) { pi = at.get(p); break; } p = p.parent; } at.set(o, j); }
    const ch = o && CLIP_NEXT[nm] && b[CLIP_BONES[CLIP_NEXT[nm]]], d = c.rd[j];
    if (ch && d) {
      const v = new THREE.Vector3(); let p = ch; while (p && p !== o) { v.add(p.position); p = p.parent; }      // direction de l'os d'Aiko au repos
      if (p === o && v.lengthSq() > 1e-8) cq = new THREE.Quaternion().setFromUnitVectors(v.normalize(), new THREE.Vector3(d[0], d[1], d[2]).normalize());
    }
    const fs = nm === 'leftFoot' ? 0 : nm === 'rightFoot' ? 1 : -1;
    if (o && fs >= 0 && d) {                                                // pied : semelle à plat quand celle de la personne l'était
      const th = new THREE.Vector3(fs ? 0.342 : -0.342, 0.94, 0).normalize(), m = c.fu && c.fu[fs];
      const u = m ? new THREE.Vector3(m[0], m[1], m[2]).normalize() : th.clone(); if (u.angleTo(th) > 0.44) u.copy(th);   // calage mesuré, sauf s'il est aberrant (> 25° du calage théorique)
      const f = new THREE.Vector3(d[0], d[1], d[2]); f.addScaledVector(u, -f.dot(u)).normalize();                        // avant du pied, dans le plan de la semelle
      cq = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(u, f), u, f));
    }
    par.push(pi); C.push(cq); Ci.push(cq ? cq.clone().invert() : null);
  });
  const q = c.q, q0 = c.q0, t = new THREE.Quaternion(), noToe = !c.ct, toe = c.bones.map((nm) => /Toes$/.test(nm));
  for (let i = 0; i < n; i++) for (let j = 0; j < nb; j++) {
    const m = (i * nb + j) * 4, cp = par[j] >= 0 ? Ci[par[j]] : null, cj = C[j];
    t.set(q0[m], q0[m + 1], q0[m + 2], q0[m + 3]);
    if (cp) t.premultiply(cp);
    if (cj) t.multiply(cj);
    if (noToe && toe[j]) t.set(0, 0, 0, 1);                                 // orteils capturés inexploitables : neutres
    q[m] = t.x; q[m + 1] = t.y; q[m + 2] = t.z; q[m + 3] = t.w;
  }
  for (let j = 0; j < nb; j++) for (let i = 1; i < n; i++) {                 // signes continus pour l'interpolation
    const m = (i * nb + j) * 4, p = m - nb * 4;
    if (q[m] * q[p] + q[m + 1] * q[p + 1] + q[m + 2] * q[p + 2] + q[m + 3] * q[p + 3] < 0) { q[m] = -q[m]; q[m + 1] = -q[m + 1]; q[m + 2] = -q[m + 2]; q[m + 3] = -q[m + 3]; }
  }
}
const TOE_R = 0.009;        // de l'articulation des orteils à la semelle (mesuré sur la peau)
const CLIP_RAD = { hips: 0.16, spine: 0.1, chest: 0.135, head: 0.105, leftUpperLeg: 0.13, rightUpperLeg: 0.13, leftLowerLeg: 0.075, rightLowerLeg: 0.075, leftToes: TOE_R, rightToes: TOE_R, leftHand: 0.035, rightHand: 0.035 };
const _kq2 = new THREE.Quaternion(), _kq = new THREE.Quaternion(), _kv = new THREE.Vector3(), _ks = new THREE.Vector3();
function clipPrep(c) {
  if (!c.ct || c._prep === vrm || !bones.hips) return c;
  c._prep = vrm;
  try {
    clipRetarget(c);
    const b = bones, n = c.n, nb = c.bones.length, H = body.hipsY, pr = b.hips.parent;
    pr.getWorldScale(_ks); const sc = _ks.y || 1, fy = body.anchL ? body.anchL.y : 0.07;
    // --- squelette d'Aiko au repos : décalage de chaque os par rapport à son parent (os intermédiaires sans rotation compris)
    const at = new Map(), J = [];
    c.bones.forEach((nm, j) => {
      const o = b[CLIP_BONES[nm]]; if (!o) { J.push(null); return; }
      const off = o.position.clone(); let p = o.parent, pi = -1;
      while (p && p !== pr) { if (at.has(p)) { pi = at.get(p); break; } off.add(p.position); p = p.parent; }
      at.set(o, j); J.push({ pi, off: off.multiplyScalar(sc), r: nm === 'leftFoot' || nm === 'rightFoot' ? fy : CLIP_RAD[nm] });
    });
    const ix = (nm) => c.bones.indexOf(nm), jH = ix('hips');
    const S2 = [['left', 0], ['right', 1]].map(([s, k]) => ({ k, up: ix(s + 'UpperLeg'), ft: ix(s + 'Foot'), to: ix(s + 'Toes'), end: body.toeEnd ? body.toeEnd[k ? 'R' : 'L'] : null }));
    if (jH < 0 || S2.some((s) => s.up < 0 || s.ft < 0 || s.to < 0 || !J[s.up] || !J[s.ft] || !J[s.to])) return c;
    const nm0 = c.bones;
    const toeJ = c.bones.map((nm) => nm === 'leftToes' || nm === 'rightToes');   // les orteils capturés sont inexploitables (relevés de 30° debout) : on les recalcule
    const Wq = c.bones.map(() => new THREE.Quaternion()), P = c.bones.map(() => new THREE.Vector3());
    // par image et par côté : hanche, cheville, base des orteils (relatifs au bassin en horizontal) ; et le point le plus bas du corps
    const hip = [new Float32Array(n * 3), new Float32Array(n * 3)], ank = [new Float32Array(n * 3), new Float32Array(n * 3)], ball = [new Float32Array(n * 3), new Float32Array(n * 3)], low = new Float32Array(n), pit = [new Float32Array(n), new Float32Array(n)], cl = [new Float32Array(n), new Float32Array(n)], sup = [new Float32Array(n), new Float32Array(n)], fq = [new Float32Array(n * 4), new Float32Array(n * 4)];
    const hx = (body.hipsX || 0) * sc, hz = (body.hipsZ || 0) * sc;
    for (let i = 0; i < n; i++) {
      let lo = Infinity;
      for (let j = 0; j < nb; j++) {
        const d = J[j]; if (!d) continue; const m = (i * nb + j) * 4;
        if (toeJ[j]) { _kv.set(0, 0, 1).applyQuaternion(Wq[d.pi]); const a = Math.asin(Math.max(-1, Math.min(1, -_kv.y))), sk = nm0[j] === 'leftToes' ? 0 : 1;   // inclinaison du pied : + = talon levé
          _kv.set(0, 1, 0).applyQuaternion(Wq[d.pi]); const su = Math.max(0, Math.min(1, _kv.y / 0.3)); sup[sk][i] = su;                       // semelle vers le bas ? (à genoux, le dessus du pied est au sol : les orteils ne se plient pas)
          Wq[d.pi].toArray(fq[sk], i * 4);
          pit[sk][i] = a; const tb = Math.max(0, Math.min(1.05, a)) * su; _kq.set(-Math.sin(tb / 2), 0, 0, Math.cos(tb / 2)); }                                  // orteils pliés pour rester à plat (jusqu'à 60°)
        else _kq.set(c.q[m], c.q[m + 1], c.q[m + 2], c.q[m + 3]);
        if (d.pi < 0) { Wq[j].copy(_kq); P[j].set(hx, H * (1 + c.dy[i]) * sc, hz); }
        else { Wq[j].copy(Wq[d.pi]).multiply(_kq); P[j].copy(d.off).applyQuaternion(Wq[d.pi]).add(P[d.pi]); }
        if (d.r !== undefined && P[j].y - d.r < lo) lo = P[j].y - d.r;
      }
      for (const s of S2) {
        hip[s.k].set([P[s.up].x, P[s.up].y, P[s.up].z], i * 3); ank[s.k].set([P[s.ft].x, P[s.ft].y, P[s.ft].z], i * 3); ball[s.k].set([P[s.to].x, P[s.to].y, P[s.to].z], i * 3);
        let cz = Math.min(P[s.to].y - TOE_R, P[s.ft].y - fy);                    // (le bout des orteils est calculé orteils pliés : il ne « porte » que sur les pointes)
        if (s.end) { _kv.copy(s.end).applyQuaternion(Wq[s.to]).add(P[s.to]); if (_kv.y - 0.012 < lo) lo = _kv.y - 0.012; cz = Math.min(cz, _kv.y - 0.012); }
        cl[s.k][i] = cz;                                                     // point le plus bas du pied (talon, avant-pied ou bout des orteils)
      }
      low[i] = lo;
    }
    { const t = Float32Array.from(low);                                      // un défaut de capture d'une seule image (un membre qui « saute ») ne doit pas faire sauter tout le corps
      for (let i = 1; i < n - 1; i++) { const a = t[i - 1], b = t[i], d = t[i + 1]; low[i] = Math.max(Math.min(a, b), Math.min(Math.max(a, b), d)); } }
    const ct = c.ct, on = (i, k) => (ct[i] >> k) & 1, air = (i) => (ct[i] >> 2) & 1;
    // --- 1. échelle du déplacement : celle qui laisse ses pieds posés immobiles (moindres carrés sur toutes les images d'appui)
    let num = 0, den = 0;
    for (let i = 1; i < n; i++) {
      const rx = (c.dx[i] - c.dx[i - 1]) * H * sc, rz = (c.dz[i] - c.dz[i - 1]) * H * sc;
      for (const s of S2) if (on(i, s.k) && on(i - 1, s.k)) {
        const B = ball[s.k], ex = B[i * 3] - B[i * 3 - 3], ez = B[i * 3 + 2] - B[i * 3 - 1];
        num -= rx * ex + rz * ez; den += rx * rx + rz * rz;
      }
    }
    const rs = den > 0.02 ? Math.max(0.75, Math.min(1.3, num / den)) : 1;
    c.rs = rs;
    const RX = (i) => c.dx[i] * H * sc * rs, RZ = (i) => c.dz[i] * H * sc * rs;
    // --- 3. hauteur : posée au sol quand elle est en appui, trajectoire de vol conservée quand elle est en l'air
    const gy = new Float32Array(n); let anyAir = false;
    for (let i = 0; i < n; i++) gy[i] = -low[i];
    for (let i = 0; i < n; i++) if (air(i)) {
      let e = i; while (e < n && air(e)) e++;
      const a = i - 1, g0 = a >= 0 ? gy[a] : (e < n ? gy[e] : 0), g1 = e < n ? gy[e] : g0;
      for (let k = i; k < e; k++) { const f = (k - a) / (e - a); gy[k] = Math.max(g0 + (g1 - g0) * f, -low[k]); }   // la ligne de sol va du décollage à l'atterrissage ; rien ne passe jamais dessous
      anyAir = true; i = e - 1;
    }
    c.gy = gy; c.anyAir = anyAir;
    // --- orteils : ils se plient juste ce qu'il faut pour que leur bout reste posé au sol quand le talon se lève (déroulé du pas, pointes) ;
    //     dès que le pied est assez haut, ils sont droits. C'est de la géométrie, pas une estimation : ni orteils en l'air au sol, ni orteils dans le sol.
    const need = new Float32Array(n);
    for (const s of S2) {
      const B = ball[s.k], tmp = new Float32Array(n), Lt = s.end ? Math.max(0.03, s.end.length()) : 0.066;
      for (let i = 0; i < n; i++) {
        const h = Math.max(0, B[i * 3 + 1] + gy[i] - TOE_R), pt = pit[s.k][i];
        tmp[i] = Math.max(0, Math.min(1.05, pt - Math.asin(Math.min(1, h / Lt)))) * sup[s.k][i];
      }
      for (let i = 0; i < n; i++) {                                           // lissage léger (3 images) : pas d'à-coup dans les orteils
        const a = Math.max(tmp[i], (tmp[Math.max(0, i - 1)] + 2 * tmp[i] + tmp[Math.min(n - 1, i + 1)]) / 4), m = (i * nb + s.to) * 4;
        c.q[m] = -Math.sin(a / 2); c.q[m + 1] = 0; c.q[m + 2] = 0; c.q[m + 3] = Math.cos(a / 2);
        if (s.end) {                                                          // contrôle : avec cette pliure, le bout des orteils est-il au-dessus du sol ?
          _kq.fromArray(fq[s.k], i * 4).multiply(_kq2.set(c.q[m], 0, 0, c.q[m + 3]));
          const ey = _kv.copy(s.end).applyQuaternion(_kq).y + B[i * 3 + 1] + gy[i] - 0.012;
          if (-ey > need[i]) need[i] = -ey;
        }
      }
    }
    for (let i = 0; i < n; i++) {                                             // sinon tout le corps monte d'autant (médiane sur 3 images : pas de saut sur un défaut isolé)
      const a = need[Math.max(0, i - 1)], b = need[i], d = need[Math.min(n - 1, i + 1)];
      gy[i] += Math.max(Math.min(a, b), Math.min(Math.max(a, b), d));
    }
    // --- 2. appuis : un point fixe au sol par appui, puis la correction image par image (horizontale ET verticale : le pied posé touche vraiment le sol)
    const fo = new Float32Array(n * 6), KB = Math.max(4, Math.round(0.27 * c.fps)); let pins = 0, maxOff = 0, clampN = 0;
    const Lleg = J[S2[0].ft].off.length() + J[c.bones.indexOf('leftLowerLeg')].off.length(), Lr = Lleg * 0.992;
    const ease = (t) => t * t * (3 - 2 * t);
    for (const s of S2) {
      const B = ball[s.k], col = s.k * 3, runs = [];
      const bx = (i) => B[i * 3] + RX(i), bz = (i) => B[i * 3 + 2] + RZ(i);
      for (let i = 0; i < n; i++) if (on(i, s.k)) {
        let e = i; while (e < n && on(e, s.k)) e++;
        let sw = 0, px = 0, pz = 0;                                          // point d'appui : là où le pied est le plus immobile
        for (let k = i; k < e; k++) {
          const k0 = Math.max(i, k - 1), k1 = Math.min(e - 1, k + 1), v = Math.hypot(bx(k1) - bx(k0), bz(k1) - bz(k0)) * c.fps / Math.max(1, k1 - k0);
          const w = 1 / (v * v + 0.01); sw += w; px += bx(k) * w; pz += bz(k) * w;
        }
        px /= sw; pz /= sw; pins++;
        for (let k = i; k < e; k++) {
          let ox = px - bx(k), oz = pz - bz(k); const o = Math.hypot(ox, oz); if (o > 0.15) { ox *= 0.15 / o; oz *= 0.15 / o; }   // garde-fou : jamais plus de 15 cm
          fo[k * 6 + col] = ox; fo[k * 6 + col + 2] = oz;
          fo[k * 6 + col + 1] = -Math.min(0.08, Math.max(0, cl[s.k][k] + gy[k]));                                                // le pied descend jusqu'au sol
        }
        runs.push([i, e]); i = e - 1;
      }
      // raccords : entre deux appuis, la correction passe en douceur de l'une à l'autre (ou revient à zéro si le pied reste longtemps en l'air)
      const blend = (a, e, A0, A1) => {                                      // images a..e-1 hors appui ; valeurs aux bords
        const len = e - a; if (len <= 0) return;
        for (let k = a; k < e; k++) for (let d = 0; d < 3; d++) {
          let v;
          if (len <= 2 * KB) v = A0[d] + (A1[d] - A0[d]) * ease((k - a + 1) / (len + 1));
          else v = A0[d] * ease(Math.max(0, 1 - (k - a + 1) / KB)) + A1[d] * ease(Math.max(0, 1 - (e - k) / KB));
          fo[k * 6 + col + d] = d === 1 ? Math.max(v, -Math.max(0, cl[s.k][k] + gy[k])) : v;                                     // jamais sous le sol
        }
      };
      const at3 = (k) => [fo[k * 6 + col], fo[k * 6 + col + 1], fo[k * 6 + col + 2]];
      let prevE = 0, pv = [0, 0, 0];
      for (const [a, e] of runs) { blend(prevE, a, pv, at3(a)); prevE = e; pv = at3(e - 1); }
      blend(prevE, n, pv, [0, 0, 0]);
    }
    // --- bassin : quand un pied posé demande une jambe plus longue qu'elle ne l'est, c'est le bassin qui se rapproche (comme un vrai corps), en douceur
    const po = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      let dx = 0, dy = 0, dz = 0;
      for (let it = 0; it < 6; it++) for (const s of S2) {
        const A = ank[s.k], Hp = hip[s.k], col = s.k * 3;
        const nx = A[i * 3] - Hp[i * 3], ny = A[i * 3 + 1] - Hp[i * 3 + 1], nz = A[i * 3 + 2] - Hp[i * 3 + 2], dn = Math.hypot(nx, ny, nz);
        const tx = nx + fo[i * 6 + col] - dx, ty = ny + fo[i * 6 + col + 1] - dy, tz = nz + fo[i * 6 + col + 2] - dz, d = Math.hypot(tx, ty, tz), lim = Math.max(Lr, Math.min(dn, Lleg));
        if (d > lim) { const k = (d - lim) / d * 0.6; dx += tx * k; dy += ty * k; dz += tz * k; if (it === 0) clampN++; }
      }
      po[i * 3] = dx; po[i * 3 + 1] = dy; po[i * 3 + 2] = dz;
    }
    for (let pass = 0; pass < 2; pass++) {                                    // lissage dans le temps : le bassin ne tressaute pas
      const t = Float32Array.from(po);
      for (let i = 0; i < n; i++) for (let d = 0; d < 3; d++) {
        const g = (k) => t[Math.max(0, Math.min(n - 1, k)) * 3 + d];
        po[i * 3 + d] = (g(i - 2) + 4 * g(i - 1) + 6 * g(i) + 4 * g(i + 1) + g(i + 2)) / 16;
      }
    }
    for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) for (let d = 0; d < 3; d++) {     // les pieds gardent leur place : le bassin bouge, pas eux
      fo[i * 6 + k * 3 + d] -= po[i * 3 + d];
      const o = Math.abs(fo[i * 6 + k * 3 + d]); if (o > maxOff) maxOff = o;
    }
    if (window.__clipDbg) c._dbg = { ball, ank, hip, RX: Float32Array.from({ length: n }, (_, i) => RX(i)), RZ: Float32Array.from({ length: n }, (_, i) => RZ(i)), gy };
    c.fo = fo; c.po = po; c.st = { rs: +rs.toFixed(3), pins, maxOff: +maxOff.toFixed(3), clampN };
  } catch (e) { console.warn('préparation du mouvement', e); c.fo = null; }
  return c;
}
/* à l'affichage : le bassin prend son décalage, puis chaque pied suit sa correction (jambe par IK, orientation du pied gardée) */
const _cfq = new THREE.Quaternion(), _cfo = new THREE.Vector3(), _cfs = new THREE.Vector3();
function clipPelvis(g, w, b) {                                               // à appeler juste après applyClip
  const c = g.clip, po = c.po; if (!po || g._fr === undefined || window.__noClipFeet) return;
  const fr = Math.max(0, Math.min(c.n - 1, g._fr)), i0 = Math.floor(fr), f = fr - i0, i1 = Math.min(i0 + 1, c.n - 1), m = g.mirror ? -1 : 1;
  b.hips.parent.getWorldScale(_cfs);
  const L = (d) => po[i0 * 3 + d] + (po[i1 * 3 + d] - po[i0 * 3 + d]) * f;
  b.hips.position.x += L(0) * m * w / _cfs.x; b.hips.position.y += L(1) * w / _cfs.y; b.hips.position.z += L(2) * w / _cfs.z;
}
function clipFeet(g, w, b) {
  const c = g.clip, fo = c.fo; if (!fo || w < 0.01 || g._fr === undefined || window.__noClipFeet) return;
  rig.updateMatrixWorld(true);
  const fr = Math.max(0, Math.min(c.n - 1, g._fr)), i0 = Math.floor(fr), f = fr - i0, i1 = Math.min(i0 + 1, c.n - 1), m = g.mirror ? -1 : 1;
  b.hips.parent.getWorldQuaternion(_cfq);
  for (const S of ['L', 'R']) {
    const col = ((S === 'L') !== !!g.mirror) ? 0 : 3, L = (d) => fo[i0 * 6 + col + d] + (fo[i1 * 6 + col + d] - fo[i0 * 6 + col + d]) * f;
    const ox = L(0) * m, oy = L(1), oz = L(2);
    if (ox * ox + oy * oy + oz * oz < 1e-8) continue;
    const up = S === 'L' ? b.lUpLeg : b.rUpLeg, lo = S === 'L' ? b.lLowLeg : b.rLowLeg, ft = S === 'L' ? b.lFoot : b.rFoot; if (!up || !lo || !ft) continue;
    _cfo.set(ox, oy, oz).applyQuaternion(_cfq);
    ft.getWorldPosition(_fl.f); ft.getWorldQuaternion(_fl.q);
    up.getWorldPosition(_fl.h); lo.getWorldPosition(_fl.k);
    _fl.ax.copy(_fl.f).sub(_fl.h).normalize();
    _fl.pole.copy(_fl.k).sub(_fl.h); _fl.pole.addScaledVector(_fl.ax, -_fl.pole.dot(_fl.ax));    // le genou garde sa direction
    if (_fl.pole.lengthSq() < 1e-6) _fl.pole.set(0, 0, 1).applyQuaternion(rig.quaternion);
    _fl.t.copy(_fl.f).addScaledVector(_cfo, w);
    { // portée douce : tout près de l'extension complète, la jambe s'allonge de moins en moins vite (pas de genou qui « claque » tendu)
      const L2 = _fl.h.distanceTo(_fl.k) + _fl.k.distanceTo(_fl.f), d = _fl.t.distanceTo(_fl.h), d0 = _fl.f.distanceTo(_fl.h), da = Math.max(0.99 * L2, Math.min(d0, 0.999 * L2));
      if (d > da) { const room = Math.max(1e-4, 0.9995 * L2 - da), d2 = da + room * (1 - Math.exp(-(d - da) / room)); _fl.t.sub(_fl.h).multiplyScalar(d2 / d).add(_fl.h); } }
    armIK(up, lo, ft, _fl.t, _fl.pole.normalize(), 1);
    ft.parent.getWorldQuaternion(_fl.pq); ft.quaternion.copy(_fl.pq.invert().multiply(_fl.q));
  }
}
/* en l'air à cet instant ? (null : ancien mouvement sans annotation) ; et la hauteur de vol à appliquer */
function clipAir(g) { const c = g.clip; if (!c.ct || !c.gy || g._fr === undefined) return null; return ((c.ct[Math.max(0, Math.min(c.n - 1, Math.round(g._fr)))] >> 2) & 1) === 1; }
function clipGy(g) { const c = g.clip, fr = Math.max(0, Math.min(c.n - 1, g._fr)), i0 = Math.floor(fr), i1 = Math.min(i0 + 1, c.n - 1); return c.gy[i0] + (c.gy[i1] - c.gy[i0]) * (fr - i0); }

/* ---------- Contact peau : les mains et avant-bras se posent SUR le corps, sans jamais y entrer ---------- */
const SKIN = { mesh: null, idx: null, n0: null, bi: null, P: [], N: [], ok: false };
const _sk = { v: new THREE.Vector3(), m: new THREE.Matrix4(), a: new THREE.Vector3(), p: new THREE.Vector3(), d: new THREE.Vector3(), push: new THREE.Vector3(), pole: new THREE.Vector3(), t: new THREE.Vector3(), e: new THREE.Vector3(), s: new THREE.Vector3() };
function skinSetup(root) {
  let mesh = null; root.traverse((o) => { if (o.isSkinnedMesh && o.name === 'Body_corps') mesh = o; });
  if (!mesh) return;
  mesh.updateMatrixWorld(true); mesh.skeleton.update();
  const g = mesh.geometry, pos = g.attributes.position, nor = g.attributes.normal, si = g.attributes.skinIndex, sw = g.attributes.skinWeight;
  const bones = mesh.skeleton.bones, bad = /Arm|Hand|Head|Neck|Jaw|Eye|Foot|Toe/;
  let ymin = Infinity, ymax = -Infinity; const W = [];
  for (let i = 0; i < pos.count; i++) { mesh.getVertexPosition(i, _sk.v).applyMatrix4(mesh.matrixWorld); W.push(_sk.v.y); ymin = Math.min(ymin, _sk.v.y); ymax = Math.max(ymax, _sk.v.y); }
  const H = ymax - ymin, lo = ymin + 0.38 * H, hi = ymin + 0.82 * H, vox = new Set(), idx = [], bi = [];
  for (let i = 0; i < pos.count; i++) {
    if (W[i] < lo || W[i] > hi) continue;
    let bw = 0, bb = 0; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; bb = si.getComponent(i, k); } }
    if (bad.test(bones[bb].name)) continue;
    mesh.getVertexPosition(i, _sk.v).applyMatrix4(mesh.matrixWorld);
    const key = Math.round(_sk.v.x / 0.03) + ',' + Math.round(_sk.v.y / 0.03) + ',' + Math.round(_sk.v.z / 0.03);
    if (vox.has(key)) continue; vox.add(key); idx.push(i); bi.push(bb);
  }
  SKIN.mesh = mesh; SKIN.idx = idx; SKIN.bi = bi; SKIN.n0 = idx.map((i) => new THREE.Vector3(nor.getX(i), nor.getY(i), nor.getZ(i)));
  SKIN.P = idx.map(() => new THREE.Vector3()); SKIN.N = idx.map(() => new THREE.Vector3()); SKIN.ok = true;
}
function skinUpdate() {
  const M = SKIN.mesh, bm = M.skeleton.boneMatrices;
  for (let k = 0; k < SKIN.idx.length; k++) {
    M.getVertexPosition(SKIN.idx[k], SKIN.P[k]).applyMatrix4(M.matrixWorld);
    _sk.m.fromArray(bm, SKIN.bi[k] * 16).premultiply(M.matrixWorld);
    SKIN.N[k].copy(SKIN.n0[k]).transformDirection(_sk.m);
  }
}
function skinPush(p, margin, out) {                   // vecteur qui ramène le point p juste au-dessus de la peau (0 si dehors)
  let best = -1, bd = 0.0144;                          // on ne regarde que la peau à moins de 12 cm
  for (let k = 0; k < SKIN.P.length; k++) { const d = SKIN.P[k].distanceToSquared(p); if (d < bd) { bd = d; best = k; } }
  out.set(0, 0, 0); if (best < 0) return 0;
  const n = SKIN.N[best], depth = margin - _sk.d.copy(p).sub(SKIN.P[best]).dot(n);
  if (depth > 0) out.copy(n).multiplyScalar(depth);
  return depth;
}
const _hc = { S: new THREE.Vector3(), H: new THREE.Vector3(), E: new THREE.Vector3(), D: new THREE.Vector3(), P: new THREE.Vector3(), Q: new THREE.Vector3(), o: new THREE.Vector3(), pole: new THREE.Vector3(), T: new THREE.Vector3() };
function handInside(P, D) {                            // la main (poignet, paume, doigts) est-elle sous la peau ?
  if (skinPush(P, 0.012, _hc.o) > 0.0005) return true;
  if (skinPush(_hc.Q.copy(P).addScaledVector(D, 0.07), 0.016, _hc.o) > 0.0005) return true;
  return skinPush(_hc.Q.copy(P).addScaledVector(D, 0.12), 0.008, _hc.o) > 0.0005;
}
/* La main ne s'enfonce pas dans la peau : elle est repoussée juste ce qu'il faut, perpendiculairement à la surface, et en douceur dans le temps.
   (Avant : la main « reculait » d'un coup le long de l'avant-bras dès qu'elle frôlait le corps — jusqu'à 90 cm de saut en une image pendant une
   simple marche, chaque fois que la main passait près de la hanche.) */
const _hcSt = new WeakMap();
function handContact(up, lo, hand) {
  if (!SKIN.ok || !up || !lo || !hand) return;
  let st = _hcSt.get(hand); if (!st) { st = new THREE.Vector3(); _hcSt.set(hand, st); }
  up.getWorldPosition(_hc.S); lo.getWorldPosition(_hc.E); hand.getWorldPosition(_hc.H);
  _hc.D.copy(_hc.H).sub(_hc.E).normalize();
  let dmax = 0; _hc.P.set(0, 0, 0);                        // poignet, paume, doigts : on garde l'enfoncement le plus profond
  for (const [off, mg] of [[0, 0.012], [0.07, 0.016], [0.12, 0.008]]) { const d = skinPush(_hc.Q.copy(_hc.H).addScaledVector(_hc.D, off), mg, _hc.o); if (d > dmax) { dmax = d; _hc.P.copy(_hc.o); } }
  if (dmax > 0.12) _hc.P.multiplyScalar(0.12 / dmax);      // jamais plus de 12 cm
  const dtk = Math.min(0.1, Math.max(0.004, _simDt)), step = 1.4 * dtk;          // la correction arrive et repart progressivement (1,4 m/s au plus)
  _hc.T.copy(_hc.P).sub(st); const l = _hc.T.length(); if (l > step) _hc.T.multiplyScalar(step / l); st.add(_hc.T);
  if (st.lengthSq() < 1e-7) return;
  _hc.T.copy(_hc.H).add(st);
  _hc.pole.copy(_hc.E).sub(_hc.S);                         // coude dans le même sens qu'avant
  armIK(up, lo, hand, _hc.T, _hc.pole, 1);
}
/* Repère du corps (côté droit, haut, avant) et points d'ancrage, recalculés à chaque image */
const _bf = { X: new THREE.Vector3(), Y: new THREE.Vector3(), Z: new THREE.Vector3(), l: new THREE.Vector3(), r: new THREE.Vector3(), anc: {}, tg2: new THREE.Vector3(), tg: new THREE.Vector3(), pl: new THREE.Vector3(), tmp: new THREE.Vector3() };
['head', 'sh', 'hips', 'avbL', 'poigL', 'mainL', 'chvD', 'plD', 'dosD', 'cuD', 'cdL', 'mlD'].forEach((k) => { _bf.anc[k] = new THREE.Vector3(); }); _bf.soleN = new THREE.Vector3(0, -1, 0); _bf.cuN = new THREE.Vector3(-1, 0, 0); _bf.mlN = new THREE.Vector3(0, 0, -1);
_bf.zo = {}; _bf.hx = new THREE.Vector3(); _bf.hz = new THREE.Vector3(); _bf.up = new THREE.Vector3(); _bf.sc = new THREE.Vector3();
const _bl1 = new THREE.Vector3(), _bl2 = new THREE.Vector3();
function libKey(keys, t, side, osc, gt, blend) {
  let k = 0; while (k + 1 < keys.length && keys[k + 1][0] <= t) k++;
  const A = keys[k], B = keys[k + 1] || A;
  let f = B === A ? 0 : (t - A[0]) / (B[0] - A[0]); f = Math.max(0, Math.min(1, f)); f = f * f * (3 - 2 * f);
  if (B !== A && A[1] !== B[1] && A[1] !== 'fl' && B[1] !== 'fl') {          // changement d'ancre (épaule → hanche, table → bouche) : on fond TOUJOURS les deux points.
    // Avant, sans l'option « blend », le décalage de B était appliqué à l'ancre de A puis la cible sautait d'un coup sur l'ancre de B :
    // la main visait un point collé à l'épaule, puis se téléportait (mesuré : avant-bras retourné de 178° en une image à 1,62 s dans « mains sur les hanches »).
    const pt = (K, v) => v.copy(_bf.anc[K[1]] || _bf.anc.sh).addScaledVector(_bf.X, K[2][0] * side).addScaledVector(_bf.Y, K[2][1]).addScaledVector(_bf.Z, K[2][2]);
    pt(A, _bl1); pt(B, _bl2); _bf.tg.lerpVectors(_bl1, _bl2, f);
    if (osc) _bf.tg.addScaledVector([_bf.X, _bf.Y, _bf.Z][osc[0]], osc[1] * Math.sin(gt * osc[2]));
    return _bf.tg;
  }
  const o = [0, 1, 2].map((i) => A[2][i] + (B[2][i] - A[2][i]) * f);
  if (osc) o[osc[0]] += osc[1] * Math.sin(gt * osc[2]);
  if (A[1] === 'fl') {                 // ancre « sol » : sous les épaules, au niveau du sol, repère horizontal (mains à plat même corps incliné ou allongé)
    _bf.hx.copy(_bf.X).setY(0).normalize(); _bf.hz.set(-_bf.hx.z, 0, _bf.hx.x);
    if (_bf.hz.x * Math.sin(rig.rotation.y) + _bf.hz.z * Math.cos(rig.rotation.y) < 0) _bf.hz.negate();   // « devant » = sens où elle regarde, même corps retourné
    return _bf.tg.copy(_bf.anc.sh).setY(0.065).addScaledVector(_bf.hx, o[0] * side).addScaledVector(_bf.hz, o[2]).add(_bf.up.set(0, o[1], 0));
  }
  const P = _bf.anc[A[1]] || _bf.anc.sh;
  if (A[1] === 'head' && _bf.hX) return _bf.tg.copy(P).addScaledVector(_bf.hX, o[0] * side).addScaledVector(_bf.hY, o[1]).addScaledVector(_bf.hZ, o[2]);
  return _bf.tg.copy(P).addScaledVector(_bf.X, o[0] * side).addScaledVector(_bf.Y, o[1]).addScaledVector(_bf.Z, o[2]);
}
function keyLerp(keys, t) {          // valeur interpolée (douce) entre images-clés [t, valeur]
  let k = 0; while (k + 1 < keys.length && keys[k + 1][0] <= t) k++;
  const A = keys[k], B = keys[k + 1] || A;
  let f = B === A ? 0 : Math.max(0, Math.min(1, (t - A[0]) / (B[0] - A[0]))); f = f * f * (3 - 2 * f);
  return [A[1], B[1], f];
}

/* ---------- Pieds verrouillés : un pied en appui reste planté au sol (fini les glissades), la jambe s'adapte par IK ---------- */
const FL = { L: { on: false, w: 0, p: new THREE.Vector3() }, R: { on: false, w: 0, p: new THREE.Vector3() }, prev: { L: new THREE.Vector3(), R: new THREE.Vector3() }, ok: false };
const _fl = { f: new THREE.Vector3(), h: new THREE.Vector3(), k: new THREE.Vector3(), t: new THREE.Vector3(), pole: new THREE.Vector3(), ax: new THREE.Vector3(), q: new THREE.Quaternion(), pq: new THREE.Quaternion() };
function footLock(b, dt, w) {
  if (window.__noFootLock || !b.lFoot || !b.rFoot || !b.lUpLeg || !b.rUpLeg) return;
  rig.updateMatrixWorld(true);
  b.lFoot.getWorldPosition(_fl.f); const yl = _fl.f.y; b.rFoot.getWorldPosition(_fl.f); const fy = Math.min(yl, _fl.f.y);   // hauteur du pied le plus bas = le sol
  for (const S of ['L', 'R']) {
    const up = S === 'L' ? b.lUpLeg : b.rUpLeg, lo = S === 'L' ? b.lLowLeg : b.rLowLeg, ft = S === 'L' ? b.lFoot : b.rFoot, st = FL[S];
    ft.getWorldPosition(_fl.f);
    const v = FL.ok ? Math.hypot(_fl.f.x - FL.prev[S].x, _fl.f.z - FL.prev[S].z) / Math.max(dt, 1e-3) : 9;
    FL.prev[S].copy(_fl.f);
    const low = _fl.f.y < fy + (st.on ? 0.045 : 0.02);                                            // hystérésis : pas de clignotement poser/lever
    if (!st.on && low && v < 0.45) { st.on = true; st.p.copy(_fl.f); }                           // le pied se pose : on le plante ici
    if (st.on && (!low || Math.hypot(_fl.f.x - st.p.x, _fl.f.z - st.p.z) > 0.16)) st.on = false;  // il se lève (ou l'appui change vraiment) : on le libère
    st.w += ((st.on ? 1 : 0) - st.w) * Math.min(1, dt * (st.on ? 14 : 8));
    const k = st.w * w; if (k < 0.01) continue;
    ft.getWorldQuaternion(_fl.q);                                                                  // l'orientation du pied est gardée
    up.getWorldPosition(_fl.h); lo.getWorldPosition(_fl.k);
    _fl.ax.copy(_fl.f).sub(_fl.h).normalize();
    _fl.pole.copy(_fl.k).sub(_fl.h); _fl.pole.addScaledVector(_fl.ax, -_fl.pole.dot(_fl.ax));    // le genou garde sa direction
    if (_fl.pole.lengthSq() < 1e-6) _fl.pole.set(0, 0, 1).applyQuaternion(rig.quaternion);
    _fl.t.set(st.p.x, _fl.f.y, st.p.z);
    armIK(up, lo, ft, _fl.t, _fl.pole.normalize(), k);
    ft.parent.getWorldQuaternion(_fl.pq); ft.quaternion.slerp(_fl.pq.invert().multiply(_fl.q), k);
  }
  FL.ok = true;
}
function clipGlisse(g, b) { const F = g && g.clip && clipFlight(g.clip, b); return !!(F && F.glisse); }
function footLockReset() { FL.L.on = FL.R.on = false; FL.L.w = FL.R.w = 0; FL.ok = false; }
/* ---------- Transitions : un nouveau geste part de la pose réelle du corps, jamais d'à-coup ---------- */
const XF = { snap: null, rigY: 0, hp: new THREE.Vector3(), t: 1, dur: 0.45, last: null, list: null };
const _xq = new THREE.Quaternion();
function xfadeCapture(b) {
  if (!XF.list) XF.list = [...new Set(Object.values(b).filter((o) => o && o.isObject3D))];
  if (!XF.snap) { XF.snap = XF.list.map(() => new THREE.Quaternion()); XF.lq = XF.list.map(() => new THREE.Quaternion()); XF.lhp = new THREE.Vector3(); }
  XF.list.forEach((o, i) => XF.lq[i].copy(o.quaternion)); XF.lrY = rig.position.y; if (b.hips) XF.lhp.copy(b.hips.position);   // dernière pose affichée
  XF.cap = true;
}
function xfadeStart() { if (!XF.cap) return; XF.lq.forEach((q, i) => XF.snap[i].copy(q)); XF.rigY = XF.lrY; XF.hp.copy(XF.lhp); XF.t = 0; }
function xfadeApply(b, dt) {
  if (XF.t >= 1 || !XF.snap || window.__noXfade) return;
  XF.t = Math.min(1, XF.t + dt / XF.dur);
  const f = XF.t * XF.t * (3 - 2 * XF.t);
  XF.list.forEach((o, i) => { _xq.copy(XF.snap[i]).slerp(o.quaternion, f); o.quaternion.copy(_xq); });
  rig.position.y = XF.rigY + (rig.position.y - XF.rigY) * f;
  if (b.hips) b.hips.position.lerpVectors(XF.hp, b.hips.position, f);
}
const _gv = new THREE.Vector3();
const AIRBORNE = /saut|jump|leap|\bhop\b|flip|roue|cartwheel|tournant|salto|acrobat/i;   // mouvements où les pieds quittent vraiment le sol
/* (18 déc.) APPUI PORTEUR pendant un geste debout. Avant : le corps était posé sur son point le plus bas, recalculé à chaque image sans mémoire — quand le pied
   qui redescend passait sous le pied d'appui, tout le corps sautait (mesuré sur l'arbre : +2,4 cm en deux images à 7,5 s, puis −1,1 cm).
   Maintenant, quand le pied le plus bas était encore en l'air moins de 0,7 s plus tôt (il vient de se poser), le corps ne peut plus monter à plus de 5 cm/s : le pied qui se pose
   plie son genou pour s'arrêter au sol (IK de jambe, comme dans les jeux) au lieu de soulever le corps, et le poids passe en douceur. Tout autre cas : comportement d'avant, inchangé.
   window.__noAppui = true rétablit l'ancien calcul. */
const GA = { sup: null, e: 0, air: { L: 0, R: 0 }, rig: null, last: 0, P: null };
function groundGeste(b, w, noHands, noRLeg, dt) {
  const FP = body.footPts && !window.__oldFeet ? body.footPts : null;
  if (!FP || noRLeg || window.__noAppui || !(w > 0.98) || !b.lUpLeg || !b.rUpLeg) { GA.sup = null; GA.rig = null; GA.e = 0; return groundBody(b, w, false, noHands, noRLeg); }
  const m = groundMin(b, noHands, false);
  if (!isFinite(m)) { GA.sup = null; GA.rig = null; GA.e = 0; return; }
  const yL = plusBasFin(FP.mesh, FP.NB, footSets(FP, 'L'), 0.008), yR = plusBasFin(FP.mesh, FP.NB, footSets(FP, 'R'), 0.008);
  const lo = Math.min(yL, yR), k = yL <= yR ? 'L' : 'R', now = performance.now();
  if (!(m >= lo - 0.001) || now - GA.last > 250) { GA.sup = null; GA.rig = null; GA.e = 0; }   // un autre point du corps porte (genou, main, bassin), ou première image du geste : rien à gérer
  GA.last = now;
  if (yL - lo > 0.015) GA.air.L = now; if (yR - lo > 0.015) GA.air.R = now;   // ce pied est en l'air (plus de 1,5 cm au-dessus de l'autre)
  GA.sup = k;
  const Y = rig.position.y - lo * w, vmax = (window.__appuiV ?? 0.05) * (dt || 0.016);
  let e = 0, Yc = Y;
  if (GA.rig !== null && (now - GA.air[k] < 700 || GA.e > 0.0005) && Y > GA.rig + vmax) { Yc = GA.rig + vmax; e = Y - Yc; if (e > 0.06) { e = 0; Yc = Y; } }   // au-delà de 6 cm (vrai saut, chute) : ancien comportement
  GA.e = e; GA.rig = Yc;
  rig.position.y = Yc; rig.updateMatrixWorld(true);
  if (e > 0.0005) {                                                // le pied qui se pose est sous le sol de e : son genou plie d'autant
    const up = k === 'L' ? b.lUpLeg : b.rUpLeg, low = k === 'L' ? b.lLowLeg : b.rLowLeg, ft = k === 'L' ? b.lFoot : b.rFoot;
    if (up && low && ft) {
      if (!GA.P) GA.P = { a: new THREE.Vector3(), k: new THREE.Vector3(), h: new THREE.Vector3(), p: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Quaternion() };
      const P = GA.P; up.getWorldPosition(P.a); low.getWorldPosition(P.k); ft.getWorldPosition(P.h); ft.getWorldQuaternion(P.q);
      P.p.copy(P.k).sub(P.a.clone().lerp(P.h, 0.5)); if (P.p.lengthSq() < 1e-6) P.p.set(0, 0, 1); P.p.normalize();   // le genou continue de pointer là où il pointe
      P.h.y += e;
      armIK(up, low, ft, P.h, P.p, 1);
      ft.parent.getWorldQuaternion(P.w); ft.quaternion.copy(P.w.invert().multiply(P.q)); ft.updateWorldMatrix(false, true);   // le pied garde son orientation
    }
  }
}
function groundBody(b, w, upOnly, noHands, noRLeg) {
  const m = groundMin(b, noHands, noRLeg);
  if (isFinite(m) && (!upOnly || m < -0.003)) { rig.position.y -= m * w; rig.updateMatrixWorld(true); }   // upOnly : simple garde-fou (rien ne passe sous le sol), sans recoller au sol
}
const _fsq = new THREE.Quaternion(), _fsq2 = new THREE.Quaternion(), _fsd = new THREE.Vector3();
function footSets(FP, k) {                                                // pied debout : la semelle ; pied retourne (a quatre pattes, a genoux) : le dessus ; entre les deux : les deux
  if (!FP[k + 'T'] || !FP.raw || !FP.raw[k] || !FP.q0 || !FP.q0[k]) return [FP[k]];
  FP.raw[k].getWorldQuaternion(_fsq).multiply(_fsq2.copy(FP.q0[k]).invert());
  _fsd.set(0, -1, 0).applyQuaternion(_fsq);
  return _fsd.y < -0.5 ? [FP[k]] : _fsd.y > 0.5 ? [FP[k + 'T']] : [FP[k], FP[k + 'T']];
}
/* Main au sol : les captures n'ont pas de poignet, la main reste dans l'axe de l'avant-bras. En appui sur les mains (roue, pompes),
   ou allongee (main sur la tranche, paume en l'air), les doigts plongeaient dans le sol (mesure : majeur -110 mm en roue, pouce -72 mm
   en pompes, auriculaire -26 mm en abdos). Methode unique, la vraie peau des doigts decide : a chaque pas, le point des doigts le plus bas.
   - si c'est le pouce : le pouce seul se souleve (la paume reste a plat) ;
   - sinon : parmi les mouvements du poignet (flexion-extension -80/+90°, inclinaison ±23°, rotation de l'avant-bras ±70°), celui qui releve
     le mieux ce point par radian, de l'angle exact necessaire (rotation de Rodrigues), dans la limite de son amplitude restante. */
const _hpl = { w: new THREE.Vector3(), m: new THREE.Vector3(), t: new THREE.Vector3(), i: new THREE.Vector3(), l: new THREE.Vector3(), f: new THREE.Vector3(), r: new THREE.Vector3(), d: new THREE.Vector3(), a: new THREE.Vector3(), v: new THREE.Vector3(), c: new THREE.Vector3(), lowP: new THREE.Vector3(), q: new THREE.Quaternion(), wq: new THREE.Quaternion(), pq: new THREE.Quaternion() };
function _hplRot(bone, axis, ang) {                                       // tourne un os normalise autour d'un axe du MONDE
  bone.getWorldQuaternion(_hpl.wq); bone.parent.getWorldQuaternion(_hpl.pq);
  _hpl.q.setFromAxisAngle(axis, ang).multiply(_hpl.wq);
  bone.quaternion.copy(_hpl.pq.invert().multiply(_hpl.q));
}
function _hplAngle(v, a, y0, lim) {                                       // plus petit angle t in [0, lim] qui amene le point (poignet + v) a 0,8 mm au-dessus du sol
  const av = a.dot(v), c1 = v.y - a.y * av, s1 = a.z * v.x - a.x * v.z, k0 = a.y * av, yt = 0.0008;
  const y = (t) => y0 + c1 * Math.cos(t) + s1 * Math.sin(t) + k0;
  for (let k = 1; k <= 16; k++) { const t = k / 16 * lim; if (y(t) >= yt) { let lo = (k - 1) / 16 * lim, hi = t; for (let it = 0; it < 10; it++) { const mid = (lo + hi) / 2; if (y(mid) >= yt) hi = mid; else lo = mid; } return hi; } }
  return lim;                                                             // pas atteignable : tout ce qui reste
}
function handPlant(b) {
  if (window.__noHandPlant || !vrm || !b.lHand || !b.rHand) return false;
  if (b.lHand.getWorldPosition(_hpl.w).y > 0.25 && b.rHand.getWorldPosition(_hpl.w).y > 0.25) return false;   // cas courant : mains loin du sol, cout nul
  const H = vrm.humanoid, FG = body.fingerPts; if (!FG) return false;
  let did = false;
  try { H.update(); } catch (_) {}
  rig.updateMatrixWorld(true);
  for (const S of ['L', 'R']) {
    const hand = S === 'L' ? b.lHand : b.rHand, p = S === 'L' ? 'left' : 'right';
    const rh = H.getRawBoneNode(p + 'Hand'), mp = H.getRawBoneNode(p + 'MiddleProximal'), ip = H.getRawBoneNode(p + 'IndexProximal'), lp = H.getRawBoneNode(p + 'LittleProximal');
    if (!rh || !mp || !ip || !lp) continue;                              // positions sur les os BRUTS : la peau les suit (silhouette comprise)
    const W = rh.getWorldPosition(_hpl.w).clone(); if (W.y > 0.25) continue;
    let lowI = -1;
    const bas = () => { try { H.update(); } catch (_) {} rh.updateWorldMatrix(false, true);   // plus bas sommet REEL des doigts (grille puis voisinage fin) ; seule la main est remise a jour
      const A = FG[S]; if (_pbY.length < A.length) _pbY = new Float32Array(A.length * 2);
      let c0 = Infinity; for (let k = 0; k < A.length; k++) { const y = FG.mesh.getVertexPosition(A[k], _hpl.t).applyMatrix4(FG.mesh.matrixWorld).y; _pbY[k] = y; if (y < c0) c0 = y; }
      let lo = Infinity, li = -1;
      for (let k = 0; k < A.length; k++) { if (_pbY[k] > c0 + 0.01) continue; if (_pbY[k] < lo) { lo = _pbY[k]; li = A[k]; }   // tous les points grossiers a moins d'1 cm du plus bas : plusieurs doigts au contact
        const nb = FG.NB.get(A[k]); if (nb) for (const j of nb) { const y = FG.mesh.getVertexPosition(j, _hpl.t).applyMatrix4(FG.mesh.matrixWorld).y; if (y < lo) { lo = y; li = j; } } }
      lowI = li; if (li >= 0) FG.mesh.getVertexPosition(li, _hpl.lowP).applyMatrix4(FG.mesh.matrixWorld);
      return lo; };
    if (bas() >= -0.0005) continue;                                      // aucun doigt ne traverse le sol : rien
    did = true;
    // axes anatomiques du poignet, pris une fois sur la pose de depart
    mp.getWorldPosition(_hpl.m); ip.getWorldPosition(_hpl.i); lp.getWorldPosition(_hpl.l);
    const f = _hpl.f.copy(_hpl.m).sub(W).normalize().clone(), r = _hpl.r.copy(_hpl.i).sub(_hpl.l);
    const d = (S === 'L' ? new THREE.Vector3().crossVectors(r, f) : new THREE.Vector3().crossVectors(f, r));   // dos de la main. Verifie sur la pose de repos VRM (paumes vers le sol, pouces devant) :
    // gauche : doigts +X, index devant (+Z) -> Z x X = +Y ; droite : doigts -X -> (-X) x Z = +Y. Dans les deux cas, vers le haut = dos.
    d.addScaledVector(f, -d.dot(f)); if (d.lengthSq() < 1e-8) continue; d.normalize();
    const axes = [[new THREE.Vector3().crossVectors(f, d).normalize(), -1.4, Math.PI / 2, 1.0],   // flexion (-) / extension (+, vers le dos de la main)
                  [d, -0.4, 0.4, 0.5],                                                             // inclinaison radiale / cubitale
                  [f, -1.2, 1.2, 0.4]];                                                            // rotation de l'avant-bras (pronation / supination)
    const used = [0, 0, 0];
    const tm = H.getNormalizedBoneNode(p + 'ThumbMetacarpal') || H.getNormalizedBoneNode(p + 'ThumbProximal'), rtm = H.getRawBoneNode(p + 'ThumbMetacarpal') || H.getRawBoneNode(p + 'ThumbProximal');
    let tt = 0;
    for (let it = 0; it < 10; it++) {
      const lo = it ? bas() : bas(); if (lo >= -0.0005) break;
      if (FG.pouce.has(lowI) && tm && rtm && tt < 0.8) {                  // le pouce touche : lui seul se souleve
        const A0 = rtm.getWorldPosition(_hpl.m), v = _hpl.v.copy(_hpl.lowP).sub(A0), Rv = v.length(); if (Rv < 1e-3) break;
        const axT = new THREE.Vector3(0, 1, 0).cross(v).normalize(); if (!isFinite(axT.x)) break;
        const add = Math.min(0.8 - tt, _hplAngle(v, axT, A0.y, 0.8 - tt) + 0.01); if (add <= 1e-3) break;
        _hplRot(tm, axT, add); tt += add; continue;
      }
      const v = _hpl.v.copy(_hpl.lowP).sub(W);
      let best = null;
      for (let j = 0; j < 3; j++) { const [ax, mn, mx, wgt] = axes[j];
        const rate = _hpl.c.crossVectors(ax, v).y, sg = rate >= 0 ? 1 : -1, rest = sg > 0 ? mx - used[j] : used[j] - mn;   // remontee par radian, amplitude restante
        if (rest < 1e-3 || Math.abs(rate) < 1e-4) continue;
        const sc = Math.abs(rate) * wgt; if (!best || sc > best.sc) best = { j, sg, rest, sc }; }
      if (!best) break;
      const ax = axes[best.j][0], axs = ax.clone().multiplyScalar(best.sg);
      const t = Math.min(best.rest, _hplAngle(v, axs, W.y, best.rest) + 0.005);
      _hplRot(hand, axs, t); used[best.j] += best.sg * t;
    }
    if (window.__hpLog) window.__hpLog.push([S, 'flex-ext', +(used[0] * 57.3).toFixed(1), 'incl', +(used[1] * 57.3).toFixed(1), 'rot', +(used[2] * 57.3).toFixed(1), 'pouce', +(tt * 57.3).toFixed(1), 'reste', +(bas() * 1000).toFixed(1)]);
  }
  if (did) { try { H.update(); } catch (_) {} for (const n of ['leftHand', 'rightHand']) { const r = H.getRawBoneNode(n); if (r) r.updateWorldMatrix(false, true); } }   // os BRUTS des mains (la peau les suit)
  return did;
}
/* Apres le poignet : seule la main a bouge. Si sa paume traverse le sol, le corps remonte d'autant (pas de re-ancrage complet). */
function palmLift(b, w) {
  const HP = body.handPts; if (!HP || !w) return;
  let lo = Infinity;
  for (const k of ['L', 'R']) { const h = k === 'L' ? b.lHand : b.rHand; if (!h || h.getWorldPosition(_gv).y > 0.30) continue;
    lo = Math.min(lo, plusBasFin(HP.mesh, HP.NB, [HP[k]], 0.008)); }
  if (lo < -0.0005) { rig.position.y -= lo * w; rig.updateMatrixWorld(true); }
}
/* Plus bas sommet reel : points grossiers, puis TOUS les vrais sommets autour de chaque point grossier assez bas (a moins de `marge`
   du plus bas) — plusieurs contacts (deux doigts, deux talons) : le vrai minimum peut etre sous un autre point que le plus bas grossier. */
let _pbY = new Float32Array(1024);
function plusBasFin(Mx, NB, sets, marge) {
  let n = 0; for (const S of sets) n += S.length; if (_pbY.length < n) _pbY = new Float32Array(n * 2);
  let k = 0, bv = Infinity; for (const S of sets) for (const i of S) { const v = Mx.getVertexPosition(i, _gv).applyMatrix4(Mx.matrixWorld).y; _pbY[k++] = v; if (v < bv) bv = v; }
  if (!NB) return bv;
  let best = bv; k = 0;
  for (const S of sets) for (const i of S) { if (_pbY[k++] > bv + marge) continue;
    const nb = NB.get(i); if (nb) for (const j of nb) { const v = Mx.getVertexPosition(j, _gv).applyMatrix4(Mx.matrixWorld).y; if (v < best) best = v; } }
  return best;
}
let GM_DOIGTS = false;                                                    // vrai seulement pour le re-ancrage APRES la main au sol : les doigts deviennent des appuis
function groundMin(b, noHands, noRLeg) {   // noHands : gestes de TOUCHER — la main qui va vers le corps n'est pas un appui (vu : elle soulevait tout le corps, bassin 0,20↔0,76 m, boucle)          // le point le plus bas du corps (pieds, genoux, bassin, buste, tête) se pose exactement sur le sol
  rig.updateMatrixWorld(true);
  const fy = body.anchL ? body.anchL.y : 0.07;
  const C = [[b.lFoot, fy], [b.rFoot, fy], [b.lToes, 0.009], [b.rToes, 0.009], [b.lLowLeg, 0.075], [b.rLowLeg, 0.075], [b.lUpLeg, 0.13], [b.rUpLeg, 0.13], [b.hips, 0.16], [b.chest, 0.135], [b.head, 0.105], [b.spine, 0.1]]   // rayons : volume réel du corps (fesses, poitrine) autour de l'os;
  if (groundBody.v !== vrm) { groundBody.v = vrm; groundBody.te = null; }
  if (!groundBody.te) groundBody.te = [vrm.scene.getObjectByName('LeftToe_End'), vrm.scene.getObjectByName('RightToe_End')];
  for (const e of groundBody.te) if (e) C.push([e, 0.012]);
  const FP0 = body.footPts && !window.__oldFeet ? body.footPts : null, HP = FP0 && body.handPts && !noHands && !window.__oldHands ? body.handPts : null;
  const lowH = HP ? ['L', 'R'].filter((k) => { const h = k === 'L' ? b.lHand : b.rHand; return h && h.getWorldPosition(_gv).y < 0.30; }) : [];   // main basse : sa vraie peau (paume) au lieu d'une sphere autour de l'os
  if (!noHands) for (const h of [b.lHand, b.rHand]) if (h && !lowH.includes(h === b.lHand ? 'L' : 'R')) C.push([h, 0.035]);
  if (noRLeg) for (let i = C.length - 1; i >= 0; i--) if (/^(Normalized_)?Right(Foot|Toe|ToeBase|Toe_End|Leg|LowerLeg)/.test(C[i][0] && C[i][0].name || '') || C[i][0] === b.rFoot || C[i][0] === b.rToes || C[i][0] === b.rLowLeg) C.splice(i, 1);   // jambe droite POSÉE ensuite par IK (demi-tailleur) : elle n'est pas un appui   // mains : en appui (roue, équilibre, pompes), elles se posent sur le sol au lieu de passer dessous   // bout des orteils : sur la pointe des pieds, il ne s'enfonce plus dans le sol
  const FP = body.footPts && !window.__oldFeet ? body.footPts : null;
  if (FP) for (let i = C.length - 1; i >= 0; i--) { const o = C[i][0]; if (o && (o === b.lFoot || o === b.rFoot || o === b.lToes || o === b.rToes || /Toe_End/.test(o.name || ''))) C.splice(i, 1); }   // pieds : la vraie peau remplace les points estimes
  const BP = FP && body.bodyPts && !window.__oldBody ? body.bodyPts : null;
  if (BP) for (let i = C.length - 1; i >= 0; i--) { const o = C[i][0]; if (o && (o === b.lLowLeg || o === b.rLowLeg || o === b.lUpLeg || o === b.rUpLeg || o === b.hips || o === b.chest || o === b.spine)) C.splice(i, 1); }   // reste du corps : idem (la tete garde sa sphere : elle n'est pas dans ce maillage)
  let m = Infinity, mo = null; for (const [o, r] of C) if (o) { const v = o.getWorldPosition(_gv).y - r; if (v < m) { m = v; mo = o.name; } }
  if (FP) {                                                   // vraie peau des pieds : os bruts mis a jour d'abord (la peau les suit, pas le rig normalise)
    try { vrm.humanoid.update(); } catch (_) {}
    rig.updateMatrixWorld(true);
    const M = FP.mesh;
    const fin = (Mx, NB, sets, nom, marge = 0.008) => { const v = plusBasFin(Mx, NB, sets, marge); if (v < m) { m = v; mo = nom; } };
    for (const k of noRLeg ? ['L'] : ['L', 'R']) fin(M, FP.NB, footSets(FP, k), 'peau ' + k);
    for (const k of lowH) fin(HP.mesh, HP.NB, [HP[k]], 'paume ' + k);
    if (GM_DOIGTS && body.fingerPts) for (const k of lowH) fin(body.fingerPts.mesh, body.fingerPts.NB, [body.fingerPts[k]], 'doigts ' + k);   // apres le poignet : le corps ne peut plus redescendre a travers les doigts
    if (BP) {                                                             // un groupe n'est examine que s'il PEUT etre plus bas que le minimum courant
      const cand = [], grossier = [];
      for (const g of BP.groups) { if (noRLeg && g.name === 'rightLowerLeg') continue; const lb = g.bone.getWorldPosition(_gv).y - g.R; if (lb < m) cand.push([lb, g]); }
      cand.sort((x, y) => x[0] - y[0]);
      let mc = m;
      for (const [lb, g] of cand) { if (lb >= mc + 0.015) break;           // 1) points grossiers seulement
        let bi = -1, bv = Infinity; for (const i of g.pts) { const v = BP.mesh.getVertexPosition(i, _gv).applyMatrix4(BP.mesh.matrixWorld).y; if (v < bv) { bv = v; bi = i; } }
        grossier.push([bv, bi, g]); if (bv < mc) mc = bv; }
      for (const [bv, bi, g] of grossier) { if (bv >= m + 0.015) continue; // 2) affinage seulement la ou le vrai minimum peut se trouver (grille 3 cm : ecart < 1,5 cm)
        let v0 = bv; const nb = BP.NB.get(bi); if (nb) for (const j of nb) { const v = BP.mesh.getVertexPosition(j, _gv).applyMatrix4(BP.mesh.matrixWorld).y; if (v < v0) v0 = v; }
        if (v0 < m) { m = v0; mo = 'peau ' + g.name; } }
    }
  }
  if (window.__gbLog) window.__gbLog.push([mo, +m.toFixed(3), +rig.position.y.toFixed(3), b.rUpLeg.rotation.toArray().slice(0,3).map((x) => +x.toFixed(2)), +b.rLowLeg.rotation.x.toFixed(2), +b.hips.rotation.x.toFixed(2), +b.hips.position.y.toFixed(3)]);
  return m;
}
/* Phases de vol des anciens clips (sans donnees d'appui). Un vol, c'est une CHUTE LIBRE : le bassin de la capture accelere vers le bas
   a environ -g, pendant au moins 0,1 s et au plus 0,6 s (un vol humain ne dure pas plus), et les pieds quittent vraiment le sol de la capture.
   (Un critere geometrique seul - pieds plus hauts que le sol - est trompe par le sol de la capture qui derive de plusieurs cm :
   mesure le 28/11, Aiko flottait de 1 a 26 cm en danse, tai-chi, sport.) Mesure sur les clips : course -11/-9/-9/-6 m/s2 sur 4 images,
   trot -9..-12 sur 5, sport (sauts) -9..-13 sur 8 ; tai-chi, etirement, marches : jamais.
   En vol, h = hauteur du point le plus bas au-dessus de la ligne decollage -> atterrissage. */
function clipFlight(c, b) {
  if (c._flv === vrm && c._fl) return c._fl;
  c._flv = vrm; c._fl = null;
  try {
    const list = [...new Set(Object.values(b).filter((o) => o && o.isObject3D))];
    const sq = list.map((o) => o.quaternion.clone()), sp = list.map((o) => o.position.clone()), ry = rig.position.clone();
    const n = c.n, L = new Float32Array(n), g = { clip: c, t: 0, speed: 1 }, lp = c.loop !== false;
    const FP = body.footPts, M = FP && FP.mesh, V = new THREE.Vector3(), inv = new THREE.Matrix4();
    const Hk = { L: new Float32Array(n), R: new Float32Array(n) }, Zk = { L: new Float32Array(n), R: new Float32Array(n) };
    const Yh = new Float32Array(n), rh = vrm.humanoid.getRawBoneNode('hips') || b.hips;   // hauteur reelle du bassin (dy est en fraction de la hauteur de repos, x1,05)
    for (let i = 0; i < n; i++) {
      list.forEach((o, k) => { o.quaternion.copy(sq[k]); o.position.copy(sp[k]); });
      if (b.hips) b.hips.position.set(body.hipsX || 0, body.hipsY, body.hipsZ || 0);
      rig.position.set(ry.x, 0, ry.z);
      g.t = i / c.fps; applyClip(g, 1, b); rig.updateMatrixWorld(true);
      L[i] = groundMin(b);                                               // (met aussi a jour les os bruts : la peau est a jour)
      Yh[i] = rh.getWorldPosition(V).y;
      if (FP) {
        inv.copy(rig.matrixWorld).invert();
        const hz = b.hips.getWorldPosition(V).applyMatrix4(inv).z;
        for (const k of ['L', 'R']) { let lo = 1e9, z = 0;
          for (const j of FP[k]) { M.getVertexPosition(j, V).applyMatrix4(M.matrixWorld); if (V.y < lo) { lo = V.y; z = V.applyMatrix4(inv).z - hz; } }
          Hk[k][i] = lo; Zk[k][i] = z; }
      }
    }
    list.forEach((o, k) => { o.quaternion.copy(sq[k]); o.position.copy(sp[k]); }); rig.position.copy(ry); rig.updateMatrixWorld(true);
    const ix = (i) => (lp ? (i + n) % n : Math.max(0, Math.min(n - 1, i)));
    const air = new Array(n).fill(false), h = new Float32Array(n);
    if (FP && n >= 5) {
      const G = 9.81, acc = Array.from({ length: n }, (_, i) => (Yh[ix(i - 1)] - 2 * Yh[i] + Yh[ix(i + 1)]) * c.fps * c.fps);
      const cand = acc.map((x) => x < -0.5 * G);
      if (!cand.every(Boolean)) {
        let s0 = 0; if (lp) while (cand[s0]) s0++;                       // on part d'une image en appui (series qui passent la couture)
        for (let k = 0; k < n;) {
          const i = (s0 + k) % n; if (!cand[i]) { k++; continue; }
          const r = []; while (k < n && cand[(s0 + k) % n]) { r.push((s0 + k) % n); k++; }
          const T = r.length / c.fps, m = r.reduce((s, j) => s + acc[j], 0) / r.length;
          if (r.length < 3 || T > 0.6 || m < -1.5 * G || m > -0.6 * G) continue;      // trop court, trop long, ou pas une chute libre
          if (!lp && (r[0] === 0 || r[r.length - 1] === n - 1)) continue;
          const ia = ix(r[0] - 1), ie = ix(r[r.length - 1] + 1), hh = r.map((j, q) => Math.max(0, L[j] - (L[ia] + (L[ie] - L[ia]) * (q + 1) / (r.length + 1))));
          if (Math.max(...hh) < 0.005) continue;                          // les pieds ne quittent pas le sol (descente rapide accroupie) : pas un vol
          r.forEach((j, q) => { air[j] = true; h[j] = hh[q]; });
        }
      }
    }
    // Bassin lisse (comme le lissage du bassin + tolerance de pied des jeux) : l'ancrage exact image par image fait sauter le bassin
    // de quelques mm a chaque fois que le point le plus bas passe du talon aux orteils (mesure : plateaux et bosses de 4-9 mm en marchant,
    // qui secouent la poitrine). On lisse la hauteur du bassin dans un tube : le pied peut flotter de 2,5 mm au plus, s'enfoncer de 1 mm au plus.
    const e = new Float32Array(n);
    if (FP) {
      const H = Array.from({ length: n }, (_, i) => Yh[i] - (L[i] - h[i])), S = H.slice(), T = new Array(n);   // hauteur du bassin au-dessus du sol, ancrage exact
      const at = (i) => S[lp ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
      for (let it = 0; it < 3000; it++) {
        for (let i = 0; i < n; i++) T[i] = (at(i - 1) + 2 * S[i] + at(i + 1)) / 4;
        for (let i = 0; i < n; i++) S[i] = Math.min(H[i] + 0.0025, Math.max(H[i] - 0.001, T[i]));
      }
      for (let i = 0; i < n; i++) e[i] = S[i] - H[i];                   // ecart du point le plus bas au sol (+ = flotte)
    }
    // locomotion SUR PLACE (marche, course...) : le pied d'appui recule sous le bassin comme sur un tapis roulant. Le verrouillage du pied
    // ne doit pas le planter (mesure : il le retenait jusqu'a 16 cm puis le relachait, la jambe tiree de 12 mm, a-coups du bassin).
    // Critere : vitesse avant-arriere mediane du pied le plus bas, SIGNEE (marches/course : -0,8 a -3,5 m/s ; danses : -0,1 a +0,7 m/s).
    const vz = [];
    if (FP) for (let i = 0; i < n - (lp ? 0 : 1); i++) { const i1 = ix(i + 1); if (air[i] || air[i1]) continue;
      const k0 = Hk.L[i] <= Hk.R[i] ? 'L' : 'R', k1 = Hk.L[i1] <= Hk.R[i1] ? 'L' : 'R'; if (k0 !== k1) continue;
      vz.push((Zk[k0][i1] - Zk[k0][i]) * c.fps); }
    vz.sort((x, y) => x - y);
    const vAppui = vz.length ? vz[vz.length >> 1] : 0, glisse = vAppui < -0.3;
    c._fl = { h, air, L, Hk, Zk, Yh, e, glisse, vAppui, part: air.filter(Boolean).length / n };
  } catch (e) { console.warn('vol', e); c._fl = null; }
  return c._fl;
}
function groundClip(g, b, w, k = 1) {                                   // ancrage qui respecte les phases de vol du clip
  // w : poids de l'ancrage (assise/allongee = 0). k : poids du geste. Pendant les fondus d'entree et de sortie, la pose affichee
  // est un melange : elle doit quand meme toucher le sol (mesure : -25 a -30 mm, ou +48 a +56 mm en hip-hop, quand l'ancrage suivait k).
  const F = clipFlight(g.clip, b), n = g.clip.n;
  let hv = 0;
  if (F && g._fr !== undefined) { const lp = g.clip.loop !== false, f = lp ? g._fr : Math.max(0, Math.min(n - 1, g._fr)), i0 = Math.floor(f) % n, i1 = lp ? (i0 + 1) % n : Math.min(n - 1, i0 + 1), t = f - Math.floor(f);
    hv = (F.h[i0] + (F.h[i1] - F.h[i0]) * t + (window.__noBassinLisse ? 0 : F.e[i0] + (F.e[i1] - F.e[i0]) * t)) * k; }
  const m = groundMin(b);
  if (!isFinite(m)) return;
  rig.position.y -= (m - hv) * w;                                       // en appui hv = 0 : exactement l'ancrage habituel
  rig.updateMatrixWorld(true);
}
/* Rythme lombo-pelvien : une personne debout qui se penche en avant ne plie pas que le dos — le bassin bascule aussi, et la part du bassin
   grandit avec l'amplitude (rapport lombaire/bassin 2,51 entre 0 et 30° de flexion du tronc, 1,34 entre 90 et 120° ; Tafazzol et al. 2014,
   même ordre chez Esola 1996). Les gestes dessinés à la main (« penche »…) mettaient toute la flexion dans la colonne, bassin immobile.
   On transfère la part du bassin : hanches basculées vers l'avant, colonne d'autant moins pliée (le buste garde EXACTEMENT son inclinaison),
   cuisses contre-tournées du même angle (les jambes ne bougent pas : mêmes axes dans le squelette normalisé). Seulement pour les gestes
   debout qui ne pilotent ni bassin ni jambes ; les mouvements capturés sur de vraies personnes ont déjà leur propre rythme.
   DÉSACTIVÉ PAR DÉFAUT (window.__lombo = 1 pour l'essayer) : l'os du bassin porte l'élargissement des hanches (échelle 1,12 × 1 × 1,12) ;
   dès qu'il bascule autour de l'axe gauche-droite, cette échelle inégale CISAILLE les jambes de la peau (mesuré à 20° : pied qui avance de
   3 à 4 cm, corps remonté de 2,5 cm) alors que le squelette, lui, ne bouge pas. Le même cisaillement existe déjà dans les gestes qui basculent
   le bassin (penchée au sol, twerk). Le corriger demande de déplacer l'élargissement des hanches de l'os vers la forme du corps : à valider avant. */
const LOMBO = { d: 0 }, _lpV = { a: new THREE.Vector3(), b: new THREE.Vector3(), t: new THREE.Vector3(), u: new THREE.Vector3(), x: new THREE.Vector3(1, 0, 0) }, _lpQ = { q: new THREE.Quaternion(), i: new THREE.Quaternion() };   // dernière bascule du bassin ajoutée (rad), pour les épreuves
function lomboPelvien(def, gt, w, b) {
  if (!window.__lombo || window.__nolombo || !def.fk || def.legs || def.ground || !b.hips || !b.spine || !(w > 0)) return 0;
  if (poseCur.sit > 0.05 || poseCur.lie > 0.05 || (typeof freeW !== 'undefined' && freeW > 0.05)) return 0;
  const [A, B, f] = keyLerp(def.fk, gt), ax = (k) => { const a = A[k] ? A[k][0] : 0, c = B[k] ? B[k][0] : 0; return (a + (c - a) * f) * w; };
  const sp = ax('spine'), ch = ax('chest'), th = Math.max(0, sp) + Math.max(0, ch);   // flexion du tronc demandée par le geste (rad)
  if (th < 0.03) return 0;
  const deg = th * 57.2958, ratio = 2.51 + (1.34 - 2.51) * Math.max(0, Math.min(1, (deg - 15) / 90)), d = th / (1 + ratio);   // part du bassin
  // bascule EXACTE autour des têtes fémorales : bassin tourné dans son propre repère, cuisses et colonne contre-tournées (orientation inchangée
  // dans le monde), puis le bassin est replacé pour que le milieu des hanches ne bouge pas — les jambes et les pieds restent où ils étaient,
  // les fesses reculent et le buste garde son inclinaison, comme une vraie charnière de hanche
  const hp = b.hips.parent; if (!b.lUpLeg || !b.rUpLeg || !hp) return 0;
  b.hips.updateMatrixWorld(true); const m1 = _lpV.a.copy(b.lUpLeg.getWorldPosition(_lpV.t)).add(b.rUpLeg.getWorldPosition(_lpV.u)).multiplyScalar(0.5);
  _lpQ.q.setFromAxisAngle(_lpV.x, d); _lpQ.i.copy(_lpQ.q).invert();
  b.hips.quaternion.multiply(_lpQ.q); b.spine.quaternion.premultiply(_lpQ.i); b.lUpLeg.quaternion.premultiply(_lpQ.i); b.rUpLeg.quaternion.premultiply(_lpQ.i);
  b.hips.updateMatrixWorld(true); const m2 = _lpV.b.copy(b.lUpLeg.getWorldPosition(_lpV.t)).add(b.rUpLeg.getWorldPosition(_lpV.u)).multiplyScalar(0.5);
  b.hips.position.add(hp.worldToLocal(m1.clone()).sub(hp.worldToLocal(m2.clone())));
  return d;
}
function applyFk(def, gt, w, b) {      // corps entier : jambes, bassin, buste, et le corps qui tourne ou se baisse
  if (def.fk) {
    const [A, B, f] = keyLerp(def.fk, gt);
    for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) {
      const bone = b[k]; if (!bone) continue;
      const a = A[k] || [0, 0, 0], c = B[k] || [0, 0, 0];
      bone.rotation.x += (a[0] + (c[0] - a[0]) * f) * w; bone.rotation.y += (a[1] + (c[1] - a[1]) * f) * w; bone.rotation.z += (a[2] + (c[2] - a[2]) * f) * w;
    }
  }
  if (def.oscFk && b[def.oscFk[0]]) b[def.oscFk[0]].rotation[['x', 'y', 'z'][def.oscFk[1]]] += def.oscFk[2] * Math.sin(gt * def.oscFk[3]) * w;
  if (def.flinch && gt > def.flinch.t) {                                     // SURSAUT : secousse amortie au moment où ça fait mal (recul du buste, tête, épaule qui remonte)
    const u = gt - def.flinch.t, e = Math.exp(-u * 7) * Math.sin(u * 24) * def.flinch.amp * w;
    if (b.chest) b.chest.rotation.x += -0.5 * e;
    if (b.neck) b.neck.rotation.x += -0.35 * e;
    if (b.head) b.head.rotation.x += 0.3 * e;
    if (b.hips) b.hips.rotation.x += -0.12 * e;
  }
  if (def.iso) for (const [k, ax, amp, fr, ph] of def.iso) if (b[k]) b[k].rotation[['x', 'y', 'z'][ax]] += amp * Math.sin(gt * fr + (ph || 0)) * w;   // isolations (cercles de hanches, shimmy, rebonds…)
  if (def.oscRoot) rig.position.y += def.oscRoot[0] * Math.sin(gt * def.oscRoot[1]) * w;
  if (def.root) {
    const [A, B, f] = keyLerp(def.root, gt);
    const yaw = A[0] + (B[0] - A[0]) * f, dy = A[1] + (B[1] - A[1]) * f;
    const env = def.root[def.root.length - 1][1][0] > 3 ? 1 : w;       // un tour complet : pas d'atténuation, il finit face à toi
    rig.rotation.y += yaw * env; rig.position.y += dy * w;
    if (def.step) {                    // petits pas pendant qu'elle tourne (step 2 : marche sur place)
      const big = def.step === 2, ph = Math.sin(gt * (big ? 6 : 9)), up = Math.max(0, ph), dn = Math.max(0, -ph), a = big ? 2.0 : 1;
      if (b.lUpLeg) b.lUpLeg.rotation.x += -0.22 * a * up * w + (big ? 0.12 * dn * w : 0); if (b.lLowLeg) b.lLowLeg.rotation.x += 0.45 * a * up * w;
      if (b.rUpLeg) b.rUpLeg.rotation.x += -0.22 * a * dn * w + (big ? 0.12 * up * w : 0); if (b.rLowLeg) b.rLowLeg.rotation.x += 0.45 * a * dn * w;
      if (big && b.chest) b.chest.rotation.y += 0.09 * ph * w;
    }
  }
}
/* Volume du corps (tronc + tête, sans les bras) mesuré une fois sur le maillage : par tranches de 2 cm et 24 directions,
   la distance de la peau à l'axe du corps. Une main qui viserait l'intérieur est repoussée juste sur la peau. */
let bodyMap = null;
function buildBodyMap(b) {
  bodyMap = null;
  if (!vrm || !vrm.isGlb || !b.rArm || !b.lArm || !b.hips) return;
  rig.updateMatrixWorld(true);
  const r = b.rArm.getWorldPosition(new THREE.Vector3()), l = b.lArm.getWorldPosition(new THREE.Vector3()), O = b.hips.getWorldPosition(new THREE.Vector3());
  const X = r.clone().sub(l).normalize(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3().crossVectors(Y, X).normalize();
  const H0 = -0.22, DH = 0.02, NS = 100, NB = 24, pts = [];
  vrm.scene.traverse((o) => {
    if (!o.isSkinnedMesh || !/^Body/.test(o.name)) return;
    const P = o.geometry.attributes.position, SI = o.geometry.attributes.skinIndex, SW = o.geometry.attributes.skinWeight, bones = o.skeleton.bones;
    const armB = bones.map((bb) => /Arm|Hand/.test(bb.name));
    const v = new THREE.Vector3();
    for (let i = 0; i < P.count; i += 2) {
      let aw = 0; for (let k = 0; k < 4; k++) if (armB[SI.getComponent(i, k)]) aw += SW.getComponent(i, k);
      if (aw > 0.25) continue;
      v.fromBufferAttribute(P, i); if (o.applyBoneTransform) o.applyBoneTransform(i, v); v.applyMatrix4(o.matrixWorld).sub(O);   // position réelle, squelette compris
      const hy = v.dot(Y), s = Math.floor((hy - H0) / DH); if (s < 0 || s >= NS) continue;
      pts.push([s, v.dot(X), v.dot(Z)]);
    }
  });
  if (pts.length < 500) return;
  const cx = new Float32Array(NS), cz = new Float32Array(NS), cn = new Float32Array(NS);
  for (const [s, x, z] of pts) { cx[s] += x; cz[s] += z; cn[s]++; }
  for (let s = 0; s < NS; s++) if (cn[s]) { cx[s] /= cn[s]; cz[s] /= cn[s]; }
  const R = new Float32Array(NS * NB);
  for (const [s, x, z] of pts) {
    const dx = x - cx[s], dz = z - cz[s], a = Math.floor(((Math.atan2(dz, dx) + Math.PI) / (2 * Math.PI)) * NB) % NB;
    R[s * NB + a] = Math.max(R[s * NB + a], Math.hypot(dx, dz));
  }
  for (let s = 0; s < NS; s++) for (let a = 0; a < NB; a++) if (!R[s * NB + a] && cn[s]) R[s * NB + a] = Math.max(R[s * NB + (a + 1) % NB], R[s * NB + (a + NB - 1) % NB]);
  bodyMap = { H0, DH, NS, NB, cx, cz, cn, R };
}
const _po = new THREE.Vector3();
function pushOut(tg, rad) {               // repousse une cible de main hors du corps (repère : bassin + axes du corps)
  const M = bodyMap; if (!M || rad < 0) return tg;
  _po.copy(tg).sub(_bf.anc.hips);
  const hy = _po.dot(_bf.Y), sf = (hy - M.H0) / M.DH, s = Math.floor(sf);
  if (s < 0 || s >= M.NS - 1 || !M.cn[s]) return tg;
  const x = _po.dot(_bf.X) - M.cx[s], z = _po.dot(_bf.Z) - M.cz[s], d = Math.hypot(x, z);
  const af = ((Math.atan2(z, x) + Math.PI) / (2 * Math.PI)) * M.NB, a0 = Math.floor(af) % M.NB, a1 = (a0 + 1) % M.NB, fa = af - Math.floor(af);
  const rAt = (ss) => M.R[ss * M.NB + a0] * (1 - fa) + M.R[ss * M.NB + a1] * fa;
  const rb = rAt(s) * (1 - (sf - s)) + rAt(Math.min(M.NS - 1, s + 1)) * (sf - s);
  if (!rb || d >= rb + rad) return tg;
  const k = d > 1e-4 ? (rb + rad) / d : 0;
  const nx = d > 1e-4 ? x * k : rb + rad, nz = d > 1e-4 ? z * k : 0;
  return tg.copy(_bf.anc.hips).addScaledVector(_bf.Y, hy).addScaledVector(_bf.X, nx + M.cx[s]).addScaledVector(_bf.Z, nz + M.cz[s]);
}


/* ================= OBJETS : elle les prend sur une petite table, les tient dans la main, les utilise, les repose ================= */
const PROPS = {
  verre:     { lift: 0.02, fwd: 0.0 },  tasse: { lift: 0.035, fwd: 0.0 },   // relevés dans la main (14f) : index et pouce passaient AU-DESSUS du bord (mesuré : pulpes à 13-28 mm du verre et de la tasse)  bouteille: { lift: 0.03, fwd: 0.0 },
  telephone: { face: 1, lift: 0.03, fwd: 0.0 },  livre: { face: 1, lift: 0.04, fwd: 0.0 },
  fleur:     { lift: 0.0, fwd: 0.0 },  stylo: { lift: 0.03, fwd: 0.0 },  miroir: { face: 1, lift: 0.07, fwd: 0.0 },
  glace:     { lift: 0.0, fwd: 0.0 },  pomme: { lift: 0.0, fwd: 0.0 },          // aliments : voir « BOUCHE » (lécher, croquer, mâcher)
};
function buildProp(name) {
  const g = new THREE.Group(), M = (c, r = 0.5, m = 0, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: r, metalness: m }, o));
  const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; };
  if (name === 'verre') { add(new THREE.CylinderGeometry(0.036, 0.029, 0.12, 24, 1, true), M(0xcfe6f2, 0.05, 0, { transparent: true, opacity: 0.35, side: THREE.DoubleSide })); add(new THREE.CylinderGeometry(0.033, 0.027, 0.07, 24), M(0xb5303a, 0.2, 0, { transparent: true, opacity: 0.85 }), 0, -0.02, 0); add(new THREE.CylinderGeometry(0.029, 0.029, 0.006, 24), M(0xcfe6f2, 0.05, 0, { transparent: true, opacity: 0.5 }), 0, -0.06, 0); }
  else if (name === 'tasse') { add(new THREE.CylinderGeometry(0.04, 0.034, 0.08, 24), M(0xf4efe8, 0.35)); add(new THREE.CylinderGeometry(0.034, 0.034, 0.004, 24), M(0x4a2a18, 0.3), 0, 0.037, 0); const h = add(new THREE.TorusGeometry(0.022, 0.006, 8, 16, Math.PI), M(0xf4efe8, 0.35), 0.043, 0, 0); h.rotation.z = -Math.PI / 2; }
  else if (name === 'bouteille') { add(new THREE.CylinderGeometry(0.034, 0.034, 0.17, 24), M(0xcfe9f5, 0.08, 0, { transparent: true, opacity: 0.6 })); add(new THREE.CylinderGeometry(0.013, 0.034, 0.05, 24), M(0xcfe9f5, 0.08, 0, { transparent: true, opacity: 0.6 }), 0, 0.105, 0); add(new THREE.CylinderGeometry(0.015, 0.015, 0.02, 16), M(0x2a6fb0, 0.4), 0, 0.14, 0); }
  else if (name === 'telephone') { add(new THREE.BoxGeometry(0.072, 0.15, 0.009), M(0x1b1b20, 0.25, 0.4)); add(new THREE.PlaneGeometry(0.064, 0.138), M(0x6fa8ff, 0.3, 0, { emissive: 0x3b6cc0, emissiveIntensity: 0.9 }), 0, 0, 0.0051); }
  else if (name === 'livre') { add(new THREE.BoxGeometry(0.15, 0.21, 0.026), M(0x7a1f2b, 0.6)); add(new THREE.BoxGeometry(0.142, 0.2, 0.022), M(0xf1e8d2, 0.9), 0.003, 0, 0); }
  else if (name === 'fleur') { add(new THREE.CylinderGeometry(0.004, 0.004, 0.26, 8), M(0x3b7a3a, 0.7), 0, 0.02, 0); const hd = add(new THREE.IcosahedronGeometry(0.03, 1), M(0xe0457b, 0.5), 0, 0.17, 0); hd.scale.set(1, 0.7, 1); add(new THREE.SphereGeometry(0.011, 10, 10), M(0xf2c14e, 0.6), 0, 0.185, 0); }
  else if (name === 'stylo') { add(new THREE.CylinderGeometry(0.006, 0.006, 0.14, 10), M(0x1b3a6b, 0.3, 0.3)); add(new THREE.ConeGeometry(0.006, 0.02, 10), M(0xc9c9c9, 0.3, 0.8), 0, -0.08, 0); }
  else if (name === 'miroir') { add(new THREE.CylinderGeometry(0.055, 0.055, 0.008, 28), M(0xd9b46a, 0.3, 0.8), 0, 0.09, 0).rotation.x = Math.PI / 2; add(new THREE.CircleGeometry(0.05, 28), M(0xcfe0ea, 0.05, 1), 0, 0.09, 0.0045); add(new THREE.CylinderGeometry(0.009, 0.009, 0.1, 10), M(0xd9b46a, 0.3, 0.8), 0, 0.0, 0); }
  else if (name === 'glace') {          // cornet (pointe en bas, tenu par le milieu) + boule : la boule rapetisse à chaque coup de langue
    const c = add(new THREE.ConeGeometry(0.024, 0.11, 24, 1, true), M(0xd9a35b, 0.85, 0, { side: THREE.DoubleSide })); c.rotation.x = Math.PI;
    add(new THREE.SphereGeometry(0.0235, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), M(0xf3a6bb, 0.55), 0, 0.053, 0);
    const b = add(new THREE.SphereGeometry(0.03, 28, 20), M(0xf3a6bb, 0.5), 0, 0.075, 0); b.name = 'boule';
  }
  else if (name === 'pomme') {          // pomme : chaque bouchée CREUSE vraiment sa surface (chair claire), voir propBite
    const geo = new THREE.SphereGeometry(0.034, 72, 50), n = geo.attributes.position.count, col = new Float32Array(n * 3), red = new THREE.Color(0xb5202a);
    for (let i = 0; i < n; i++) { const y = geo.attributes.position.getY(i) / 0.034, k = 0.85 + 0.15 * Math.sin(i * 12.9898) * (1 - Math.abs(y)); col[i * 3] = red.r * k + 0.1 * Math.max(0, y); col[i * 3 + 1] = red.g * k + 0.18 * Math.max(0, y - 0.6); col[i * 3 + 2] = red.b * k; }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const a = add(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32 })); a.name = 'chair'; a.scale.set(1, 0.93, 1);
    add(new THREE.CylinderGeometry(0.0012, 0.0016, 0.016, 6), M(0x4a3020, 0.8), 0.002, 0.036, 0).rotation.z = -0.25;
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  return g;
}
const PROPS_ST = { mesh: null, name: '', table: null, held: false, vis: 0, hand: 'r' }; let _pgP = null;
const _pv = { a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), X: new THREE.Vector3(), Z: new THREE.Vector3(), m: new THREE.Matrix4(), q: new THREE.Quaternion() };
function propTable() {
  if (PROPS_ST.table) return PROPS_ST.table;
  const t = new THREE.Group(), wood = new THREE.MeshStandardMaterial({ color: 0x5a4030, roughness: 0.7 });
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.025, 32), wood); top.name = 'top';
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 1, 12), wood); leg.name = 'leg';
  const sup = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.016, 0.06, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0xcfe6f2, roughness: 0.08, transparent: true, opacity: 0.4, side: THREE.DoubleSide })); sup.name = 'support'; sup.position.y = 0.0425; sup.visible = false;   // porte-cornet (pour la glace) : reste sur la table
  t.add(top, leg, sup); t.visible = false; scene.add(t); PROPS_ST.table = t; return t;
}
function handFrame(b, hk) {                          // repère de la main dans son propre repère : f = vers les doigts, t = vers le pouce, n = paume
  const set = b.hand && b.hand[hk]; if (!set || !set.Middle || !set.Index || !set.Little || !set.Middle[0]) return null;
  const f = set.Middle[0].position.clone().normalize(), t = set.Index[0].position.clone().sub(set.Little[0].position); t.addScaledVector(f, -t.dot(f)).normalize();
  const n = new THREE.Vector3().crossVectors(f, t).normalize(); if (hk === 'l') n.negate();
  return { f, t, n };
}
function propUpdate(lib, gt, b) {
  const S = PROPS_ST, spec = lib && lib.prop;
  if (!spec) { if (S.vis > 0 && S.mesh) { S.vis = Math.max(0, S.vis - 0.08); if (S.vis === 0) { if (S.mesh.parent) S.mesh.parent.remove(S.mesh); S.held = false; S.table.visible = false; } else S.table.scale.setScalar(S.vis); } return; }
  const T = propTable(), hk = spec.h || 'r', side = hk === 'r' ? 1 : -1, def = PROPS[spec.n]; if (!def) return;
  if (S.name !== spec.n || !S.mesh) { if (S.mesh && S.mesh.parent) S.mesh.parent.remove(S.mesh); S.mesh = buildProp(spec.n); S.name = spec.n; S.held = false; }
  S.vis = Math.min(1, S.vis + 0.1); T.visible = true; T.scale.setScalar(S.vis); S.hand = hk;
  { const sup = T.getObjectByName('support'); if (sup) sup.visible = spec.n === 'glace'; }
  // la table : devant elle, du côté de la main qui prend, à hauteur de hanche
  b.hips.getWorldPosition(_pv.a); _pv.Z.copy(_bf.Z).setY(0).normalize(); _pv.X.copy(_bf.X).setY(0).normalize();
  const k = body.k || 1, tx = _pv.a.x + _pv.Z.x * 0.36 * k + _pv.X.x * 0.2 * k * side, tz = _pv.a.z + _pv.Z.z * 0.36 * k + _pv.X.z * 0.2 * k * side, ty = _pv.a.y - 0.07 * k;
  T.position.set(tx, ty, tz); T.getObjectByName('leg').scale.y = Math.max(0.1, ty); T.getObjectByName('leg').position.y = -ty / 2 - 0.0125;
  const held = gt >= spec.on && gt < spec.off, hand = hk === 'r' ? b.rHand : b.lHand;
  if (held) {                                                      // dans la main : suit la paume, orienté par rapport à son corps (verre droit puis incliné vers la bouche, téléphone face à elle…)
    if (S.mesh.parent !== scene) { if (S.mesh.parent) S.mesh.parent.remove(S.mesh); scene.add(S.mesh); S.mesh.scale.setScalar(1); }
    const set = b.hand && b.hand[hk], mid = set && set.Middle && set.Middle[0];
    _pv.a.set(0, 0, 0); if (mid) _pv.a.copy(mid.position).multiplyScalar(0.5); hand.localToWorld(_pv.a);                // milieu de la paume
    const tl = spec.tilt || [[0, 0]]; let ti = 0; { let i = 0; while (i + 1 < tl.length && tl[i + 1][0] <= gt) i++; const A = tl[i], B2 = tl[i + 1] || A; let f = B2 === A ? 0 : Math.max(0, Math.min(1, (gt - A[0]) / (B2[0] - A[0]))); f = f * f * (3 - 2 * f); ti = A[1] + (B2[1] - A[1]) * f; }
    _pv.X.copy(_bf.X).setY(0).normalize(); _pv.Z.copy(_bf.Z).setY(0).normalize();
    const yaw = Math.atan2(_pv.Z.x, _pv.Z.z);
    _pv.q.setFromEuler(new THREE.Euler(-ti, yaw + (def.face ? Math.PI : 0), 0, 'YXZ'));        // inclinaison autour de l'axe des épaules, cap = celui du corps
    _pv.q.setFromEuler(new THREE.Euler(0, 0, 0)); { const qy = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw + (def.face ? Math.PI : 0)), qx = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -ti * (def.face ? -1 : 1)); _pv.q.copy(qy).multiply(qx); }
    S.mesh.quaternion.copy(_pv.q);
    _pv.b.set(0, 1, 0).applyQuaternion(_pv.q); S.mesh.position.copy(_pv.a).addScaledVector(_pv.b, def.lift || 0.0).addScaledVector(_pv.Z, def.fwd || 0).addScaledVector(_pv.X, (def.side || 0) * side);
    S.held = true;
  } else if (S.mesh.parent !== scene || S.held) {                      // posé sur la table
    if (S.mesh.parent) S.mesh.parent.remove(S.mesh); S.mesh.scale.setScalar(1); S.mesh.quaternion.identity(); scene.add(S.mesh); S.held = false;
  }
  if (!held) { S.mesh.quaternion.identity(); S.mesh.position.set(tx, ty + 0.0125 + (PROPS_H[spec.n] || 0.06), tz); }
}
/* PRISE RÉELLE : la forme principale de chaque objet (distance signée exacte, repère local) et son demi-épaisseur dans la direction de la paume.
   L'objet est posé CONTRE la paume affichée, puis chaque doigt et le pouce se referment jusqu'au contact de sa vraie surface (même solveur que sur la peau). */
const _sdfBox = (p, hx, hy, hz) => { const qx = Math.abs(p.x) - hx, qy = Math.abs(p.y) - hy, qz = Math.abs(p.z) - hz; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0); };
const PROP_SDF = {
  verre: (p) => Math.max(Math.hypot(p.x, p.z) - (0.0325 + (p.y / 0.12) * 0.007), Math.abs(p.y) - 0.06),
  tasse: (p) => Math.max(Math.hypot(p.x, p.z) - (0.037 + (p.y / 0.08) * 0.006), Math.abs(p.y) - 0.04),
  bouteille: (p) => Math.max(Math.hypot(p.x, p.z) - 0.034, Math.abs(p.y) - 0.085),
  telephone: (p) => _sdfBox(p, 0.036, 0.075, 0.0045), livre: (p) => _sdfBox(p, 0.075, 0.105, 0.013),
  glace: (p) => Math.max(Math.hypot(p.x, p.z) - (0.003 + (p.y + 0.055) / 0.11 * 0.021), Math.abs(p.y) - 0.055),   // le cornet (c'est lui qu'elle tient)
  pomme: (p) => Math.hypot(p.x, p.y / 0.93, p.z) - 0.034,
  // objets fins (14f) : tige de la fleur, corps du stylo, manche du miroir — tenus par le bout des doigts (pince pouce-index)
  fleur: (p) => Math.max(Math.hypot(p.x, p.z) - 0.004, Math.abs(p.y - 0.02) - 0.13),
  stylo: (p) => Math.max(Math.hypot(p.x, p.z) - 0.006, Math.abs(p.y) - 0.08),
  miroir: (p) => Math.min(Math.max(Math.hypot(p.x, p.z) - 0.009, Math.abs(p.y) - 0.05), Math.max(Math.hypot(p.x, p.y - 0.09) - 0.055, Math.abs(p.z) - 0.004)) };
const PROP_PINCE = { fleur: 1, stylo: 1, miroir: 1 };   // tenus en pince : l'axe de l'objet passe entre la pulpe du pouce et celle de l'index
const PROP_SHIFT = { telephone: 0.05, livre: 0.04 }, PROP_LONG = { telephone: 1 };
const PROP_R = { verre: 0.032, tasse: 0.036, bouteille: 0.034, telephone: 0.0045, livre: 0.013, glace: 0.0135, pomme: 0.034, fleur: 0.004, stylo: 0.006, miroir: 0.009 };
/* 14f : avec la main OUVERTE (doigts dépliés : la pose la plus sûre), aucune articulation ni pulpe ne doit être dans l'objet ; sinon l'objet est
   écarté de la paume d'autant, le long de la normale de la paume (3 cm au plus). Les doigts se referment ensuite sur sa surface. */
function propDegager(b, hk, hand, S, f, n, inv) {
  const set = b.hand && b.hand[hk]; if (!set) return 0; const sg = hk === 'r' ? -1 : 1, fd = new THREE.Vector3(), nn = new THREE.Vector3(); if (!rawPalmFrame(b, hk, fd, nn)) return 0;
  const pts = _pgP || (_pgP = [0, 1, 2, 3].map(() => ({ p: new THREE.Vector3(), r: 0 }))), tmp = new THREE.Vector3(), sauve = [];
  for (const fg of ['Index', 'Middle', 'Ring', 'Little', 'Thumb']) { if (!set[fg]) continue; for (const j of set[fg]) sauve.push([j, j.quaternion.clone()]); if (fg === 'Thumb') { set.Thumb[0].rotation.set(0.55, 0, 0); set.Thumb[0].updateWorldMatrix(false, true); } else fingerSetCurl(set, fg, sg, -0.15, false); }
  let pen = 0;
  for (const fg of ['Index', 'Middle', 'Ring', 'Little', 'Thumb']) { if (!set[fg]) continue; const k = fingerPoints(set, fg, hand, nn, pts); for (let i = 0; i < k; i++) { const d = f(tmp.copy(pts[i].p).applyMatrix4(inv)) - pts[i].r - 0.001; if (d < -pen) pen = -d; } }
  for (const [j, q] of sauve) j.quaternion.copy(q); for (const fg of ['Index', 'Middle', 'Ring', 'Little', 'Thumb']) if (set[fg] && set[fg][0]) set[fg][0].updateWorldMatrix(false, true);
  if (pen > 0.0005) { pen = Math.min(0.03, pen); S.mesh.position.addScaledVector(n, pen); S.mesh.updateMatrixWorld(true); inv.copy(S.mesh.matrixWorld).invert(); }
  S.degage = +(pen * 1000).toFixed(1); return pen;
}
function propGrasp(b, dt) {                         // passe différée (après la physique) : sur la main AFFICHÉE
  const S = PROPS_ST; if (!S.held || !S.mesh || !PROP_SDF[S.name] || window.__noGrasp) return false;
  const hk = S.hand, hand = hk === 'l' ? b.lHand : b.rHand; surfPropagate(b);
  const P = new THREE.Vector3(), N = new THREE.Vector3(); if (!palmPoint(b, hk, hand, P, N)) return false;
  const def = PROPS[S.name] || {};
  if (PROP_PINCE[S.name]) {                         // PINCE (14f) : l'objet se place entre la pulpe du pouce et celle de l'index, dans l'axe de la pince, puis les doigts se referment sur sa vraie forme
    const set = b.hand && b.hand[hk]; if (!set || !set.Index || !set.Thumb) return false;
    const fd = new THREE.Vector3(), nn = new THREE.Vector3(); rawPalmFrame(b, hk, fd, nn);
    const pts = _pgP || (_pgP = [0, 1, 2, 3].map(() => ({ p: new THREE.Vector3(), r: 0 })));
    const ni = fingerPoints(set, 'Index', hand, nn, pts), pi = pts[ni - 1].p.clone(); const nt = fingerPoints(set, 'Thumb', hand, nn, pts), pt = pts[nt - 1].p.clone();
    const mid = pi.clone().add(pt).multiplyScalar(0.5), ecart = pi.distanceTo(pt);
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(S.mesh.quaternion);   // orientation voulue (tilt du geste) gardée, seule la position suit la pince
    const ax = up.clone().addScaledVector(fd, -up.dot(fd)); if (ax.lengthSq() < 1e-4) ax.copy(nn); ax.normalize();   // l'axe de l'objet en travers de la pince (pas le long des doigts)
    S.mesh.position.copy(mid).addScaledVector(up, (def.lift || 0) * 0.5);
    S.mesh.updateMatrixWorld(true); const inv1 = S.mesh.matrixWorld.clone().invert(), f1 = PROP_SDF[S.name], tmp1 = new THREE.Vector3();
    fingersToSurface(b, hk, 1, dt, (p) => f1(tmp1.copy(p).applyMatrix4(inv1)));
    PROPS_ST.pince = { ecart: +(ecart * 1000).toFixed(1) };
    return true; }
  if (def.face) {                                   // objet PLAT (téléphone, livre) : orienté PAR LA MAIN — dos contre la paume, longueur en travers de la paume (les doigts enveloppent un bord, le pouce l'autre), écran tourné vers elle
    const fd = new THREE.Vector3(), nn = new THREE.Vector3(); rawPalmFrame(b, hk, fd, nn);
    const tt = new THREE.Vector3().crossVectors(nn, fd).normalize(); if (tt.y < 0) tt.negate();   // en travers de la paume, vers le haut
    const ax = (PROP_LONG[S.name] ? fd.clone() : tt.clone());   // téléphone : dans la LONGUEUR de la main (doigts à plat derrière, pouce sur le côté — la prise pour regarder l'écran) ; livre : en travers (dos dans la paume)
    const zz = nn.clone(), yy = ax.addScaledVector(zz, -ax.dot(zz)).normalize(), xx = new THREE.Vector3().crossVectors(yy, zz);
    S.mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(xx, yy, zz));
    S.mesh.position.copy(P).addScaledVector(nn, PROP_R[S.name] + 0.004).addScaledVector(fd, window.__propSh ?? PROP_SHIFT[S.name] ?? 0);   // décalé vers les doigts : le bord passe sous la 2e phalange, les doigts s'enroulent autour (centré : les doigts se refermaient dans le vide au-delà du bord, vu)
    S.mesh.updateMatrixWorld(true); const inv0 = S.mesh.matrixWorld.clone().invert(), f0 = PROP_SDF[S.name], tmp0 = new THREE.Vector3();
    propDegager(b, hk, hand, S, f0, nn, inv0);
    fingersToSurface(b, hk, 1, dt, (p) => f0(tmp0.copy(p).applyMatrix4(inv0)));
    return true; }
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(S.mesh.quaternion);
  const n2 = N.clone().addScaledVector(up, -N.dot(up)); if (n2.lengthSq() < 1e-4) return false; n2.normalize();   // la paume regarde l'axe de l'objet
  S.mesh.position.copy(P).addScaledVector(n2, PROP_R[S.name] + 0.006).addScaledVector(up, (def.lift || 0) * 0.5);
  S.mesh.updateMatrixWorld(true); const inv = S.mesh.matrixWorld.clone().invert(), f = PROP_SDF[S.name], tmp = new THREE.Vector3();
  propDegager(b, hk, hand, S, f, n2, inv);                                      // 14f : l'objet s'écarte de la paume jusqu'à ce qu'aucune articulation ne soit DANS l'objet (mesuré : pouce 25 mm dans la bouteille)
  fingersToSurface(b, hk, 1, dt, (p) => f(tmp.copy(p).applyMatrix4(inv)));
  return true;
}
const PROPS_H = { verre: 0.06, tasse: 0.04, bouteille: 0.085, telephone: 0.005, livre: 0.013, fleur: 0.004, stylo: 0.006, miroir: 0.05, glace: 0.085, pomme: 0.0316 };
/* Gestes avec objet : même format que les autres gestes (images-clés), plus `prop` : {n, h, on, off} = quand l'objet est dans la main. */
(function () {
  const T = (x, y, z) => ['hips', [x, y, z]], rest = ['sh', [0.2, -0.4, 0.05]];
  const lean = (a) => ({ spine: [a, 0, 0], chest: [a * 0.4, 0, 0] });
  const take = (n, hand, shape, use, dur) => {                      // prendre sur la table → utiliser → reposer → revenir
    const table = [0.2, 0.0, 0.34], above = [0.2, 0.11, 0.33], r = [[0, ...rest], [0.9, 'hips', above], [1.3, 'hips', table], [1.6, 'hips', table]];
    for (const u of use) r.push([...u.slice(0, 1), ...u.slice(1)]);
    const e = use[use.length - 1][0]; r.push([e + 0.8, 'hips', above], [e + 1.15, 'hips', table], [e + 1.5, 'hips', above], [e + 2.2, ...rest]);
    return { n, hand, shape, r, e };
  };
  const mk = (name, n, hand, shape, use, extra) => {
    const t = take(n, hand, shape, use), hk = hand, side = hand === 'r' ? 'r' : 'l', e = t.e;
    const def = Object.assign({ dur: e + 2.6, blend: true, prop: { n, h: hk, on: 1.45, off: e + 1.3, tilt: (extra && extra.tilt) || [[0, 0]] }, [side]: t.r, [side + 'Pole']: [1, -0.8, 0.1] }, extra || {});
    def[side + 'Hand'] = [[0, 'open'], [1.0, 'open'], [1.5, shape], [e + 1.2, shape], [e + 1.5, 'open']];
    def.fk = [[0, {}], [0.9, lean(0.22)], [1.7, lean(0.05)], [e + 0.6, lean(0.04)], [e + 1.2, lean(0.22)], [e + 2.4, {}]];
    GLIB[name] = def;
  };
  mk('boire',     'verre',     'r', 'asl-c',      [[2.4, 'head', [0.03, 0.0, 0.14]], [3.6, 'head', [0.03, 0.02, 0.15]], [4.2, 'head', [0.03, 0.0, 0.14]]], { head: [-0.1, 0, 0.0], face: ['relaxed', 0.5], tilt: [[0, 0], [2.2, 0], [3.0, 0.9], [3.8, 0.9], [4.3, 0]] });
  mk('cafe',      'tasse',     'r', 'asl-c',      [[2.4, 'head', [0.03, 0.0, 0.14]], [3.8, 'head', [0.03, 0.02, 0.15]], [4.4, 'head', [0.03, 0.0, 0.14]]], { head: [-0.06, 0, 0], face: ['relaxed', 0.6], tilt: [[0, 0], [2.2, 0], [3.0, 0.5], [4.0, 0.5], [4.5, 0]] });
  mk('eau',       'bouteille', 'r', 'asl-c',      [[2.4, 'head', [0.03, 0.0, 0.15]], [3.8, 'head', [0.03, 0.03, 0.16]], [4.4, 'head', [0.03, 0.0, 0.15]]], { head: [-0.2, 0, 0], tilt: [[0, 0], [2.2, 0], [3.0, 1.2], [4.0, 1.2], [4.5, 0]] });
  mk('telephone', 'telephone', 'r', 'asl-flat-o', [[2.4, 'head', [0.0, -0.1, 0.3]], [5.4, 'head', [0.0, -0.1, 0.3]]], { head: [0.2, 0, 0.0], tilt: [[0, 0], [2.0, 0.3]] });
  mk('lire',      'livre',     'l', 'asl-bent-b', [[2.5, 'head', [0.0, -0.2, 0.28]], [6.0, 'head', [0.0, -0.2, 0.28]]], { head: [0.22, 0, 0], face: ['relaxed', 0.4], tilt: [[0, 0], [2.0, 0.35]] });
  mk('fleur',     'fleur',     'r', 'pince',      [[2.4, 'head', [0.02, -0.15, 0.2]], [3.9, 'head', [0.02, -0.15, 0.2]]], { head: [0.12, 0, 0.1], face: ['happy', 0.6], tilt: [[0, 0], [2.0, 0.5]] });
  mk('ecrire',    'stylo',     'r', 'pince',      [[2.4, 'hips', [0.12, 0.08, 0.32]], [3.0, 'hips', [0.16, 0.08, 0.31]], [3.6, 'hips', [0.12, 0.08, 0.33]], [4.2, 'hips', [0.17, 0.08, 0.31]], [5.0, 'hips', [0.13, 0.08, 0.33]]], { head: [0.3, 0, 0], tilt: [[0, 0.5]] });
  mk('maquillage','miroir',    'l', 'asl-c',      [[2.4, 'head', [-0.02, -0.12, 0.24]], [5.5, 'head', [-0.02, -0.12, 0.24]]], { head: [0.0, 0.0, 0.0], tilt: [[0, 0], [2.0, 0.15]] });
  Object.assign(GLIB_FR, { 'boit': 'boire', 'bois': 'boire', 'verre': 'boire', 'cafe': 'cafe', 'café': 'cafe', 'the': 'cafe', 'thé': 'cafe', 'bouteille': 'eau', 'telephone': 'telephone', 'téléphone': 'telephone', 'portable': 'telephone', 'lis': 'lire', 'lit': 'lire', 'livre': 'lire', 'lecture': 'lire', 'sent-une-fleur': 'fleur', 'fleur': 'fleur', 'ecris': 'ecrire', 'écris': 'ecrire', 'ecrit': 'ecrire', 'carnet': 'ecrire', 'miroir': 'maquillage', 'maquille': 'maquillage' });
})();

/* ================= TOUCHER : ses mains se posent sur son propre corps (n'importe quelle zone), caresse, tapote, tient ================= */
const SOLE_K = { hips: [-0.15, 0, 0], spine: [0.6, 0, 0], chest: [0.4, 0, 0], neck: [-0.3, 0, 0], lUpLeg: [-1.55, 0, 0], lLowLeg: [0.05, 0, 0], rUpLeg: [-1.3, 0, 0.5], rLowLeg: [2.0, 0, 0] };   // assise au sol, jambe gauche devant ; la jambe droite est ensuite POSÉE par IK (def.legPlace) : cheville sur la cuisse gauche, genou vers l'extérieur
const FOOTLOC = { r: null };
// Assise : le signe de l'écartement était INVERSÉ (mesuré : genou gauche à x −0,02 pour une hanche à +0,13, pied à −0,17 — les jambes se croisaient
// et passaient l'une dans l'autre ; genou relevé du mollet sur la ligne médiane). Jambes maintenant parallèles, un peu ouvertes, chacune de son côté.
const SEAT_KNEE = { hips: [-0.15, 0, 0], spine: [0.55, 0, 0.1], chest: [0.35, 0, 0.12], neck: [-0.25, 0, 0], lUpLeg: [-1.55, 0, 0.15], lLowLeg: [0.05, 0, 0], rUpLeg: [-2.05, 0, -0.2], rLowLeg: [2.2, 0, 0] };   // assise, genou droit relevé, pied à plat
const SEAT_K = { hips: [-0.15, 0, 0], spine: [0.45, 0, 0.08], chest: [0.3, 0, 0.12], neck: [-0.25, 0, 0], lUpLeg: [-1.55, 0, 0.15], lLowLeg: [0.05, 0, 0], rUpLeg: [-1.55, 0, -0.15], rLowLeg: [0.05, 0, 0] };   // assise au sol, jambes devant un peu ouvertes   // axes locaux du pied (orteils, plante), mesurés une fois debout
const ZONES = {   // [ancre, [x droite, y haut, z avant] pour la main droite, plan de la caresse [axeA, axeB], pôle du coude]
  joue: ['head', [0.05, 0.0, 0.055], [1, 2], [0.6, -1, 0], { fdir: [0.15, 1, 0.1] }], menton: ['head', [0.0, -0.05, 0.10], [0, 2], [0.6, -1, 0.2]], levres: ['head', [0.0, -0.028, 0.115], [0, 1], [0.5, -1, 0.1]],
  // cou : l'extérieur est latéral-avant (la direction du décalage, surtout vers le bas, menait sous la clavicule)
  cou: ['head', [0.04, -0.10, 0.02], [1, 2], [0.8, -1, -0.2], { out: [1, 0.15, 0.55] }], nuque: ['head', [0.02, -0.07, -0.12], [0, 1], [0.8, -1, -0.5]], cheveux: ['head', [0.055, 0.10, -0.01], [1, 2], [1, 0.1, -0.2]],
  // épaule : massée par la main OPPOSÉE, qui croise devant le buste (une main n'atteint pas sa propre épaule sans enfoncer le pouce dedans : −40/−60 mm, mesuré)
  epaule: ['sh', [-0.12, 0.03, 0.05], [0, 2], [0.4, -0.6, 1], { hand: 'r' }], soussein: ['sh', [-0.10, -0.245, 0.175], [0, 2], [1, -1, 0.2], { fdir: [0.15, 0.25, 1] }],
  poitrine: ['sh', [-0.11, -0.178, 0.275], [0, 1], [1, -0.8, 0]], ventre: ['hips', [0.03, 0.15, 0.13], [0, 1], [1, -0.6, 0]], bas_ventre: ['hips', [0.03, 0.055, 0.13], [0, 1], [1, -0.5, 0]],
  taille: ['hips', [0.15, 0.10, 0.0], [1, 2], [1, -0.2, -0.6]], hanche: ['hips', [0.175, 0.0, 0.02], [1, 2], [1, -0.2, -0.6]], fesse: ['hips', [0.155, -0.05, -0.19], [0, 1], [1, -0.3, -1], { lean: 0.4 }],
  cuisse: ['hips', [0.22, -0.20, 0.09], [1, 2], [1, -0.5, 0], { lean: 0.9 }], cheville: ['chvD', [0.03, 0.03, -0.01], [0, 1], [1, -0.6, -0.6], { hand: 'r', grip: 1 }],
  // pied (dessus) : Meissner + Pacini très denses, top-3 des zones chatouilleuses (gargalesis) — accroupie comme pour la cheville
  pied: ['chvD', [0.04, -0.08, 0.03], [0, 2], [1, -0.6, -0.6], { hand: 'r', crouch: 1, tip: 1, out: [1, 0.3, 0.3] }],   // cou-de-pied externe, accroupie, BOUT DES DOIGTS : en squat profond le mollet frôle le cou-de-pied — pas la place d'une paume (vérifié : elle remontait sur le mollet) ; un humain y passe les doigts ; out = direction d'extérieur d'auteur (la règle « loin des hanches » pointerait vers le bas)
  // plante du pied : assise au sol, pied droit ramené sur la cuisse gauche, plante tournée vers le haut — la pose que prend un humain pour masser ou chatouiller sa plante
  plante: ['plD', [0, 0, 0], [0, 2], [1, -0.6, -0.3], { hand: 'l', sole: 1 }],
  cuisseint: ['cuD', [0, 0, 0], [1, 2], [1, -0.6, -0.2], { hand: 'r', seat: 1 }],
  mollet: ['mlD', [0, 0, 0], [1, 2], [1, -0.6, -0.2], { hand: 'r', seat: 'genou' }],   // assise, genou droit relevé, la main sur le mollet
  coude: ['cdL', [0, 0.02, -0.01], [0, 1], [1, -0.8, 0.3], { hand: 'r' }],             // coude gauche, bras présenté comme pour l'avant-bras
  dos: ['hips', [0.08, 0.24, -0.135], [0, 1], [1, -0.4, -1]],                          // milieu du dos : la main passe derrière, plus haut que les reins
  pubis: ['hips', [0.0, window.__pubY ?? -0.005, 0.115], [0, 1], [1, -0.5, 0.15], { out: [0, -0.15, 1] }],   // mont du pubis : paume centrée vers y repos ≈ 0,33 (mesuré), AU-DESSUS de la zone de la liste (qui s'arrête à 0,30-0,32)
  aine: ['hips', [0.105, -0.07, 0.1], [0, 1], [1, -0.3, 0.2], { out: [0.35, -0.45, 1] }],   // pli de l'aine (entre la cuisse et le ventre, sur le côté)   // intérieur de la cuisse : assise au sol, jambes un peu ouvertes, main droite à mi-cuisse   // la plante regarde vers la GAUCHE : c'est la main gauche qui la touche, la droite tient le pied
  // aisselle : nerf intercostobrachial, peau fine, zone chatouilleuse n°1 — la main droite croise vers l'aisselle GAUCHE, le bras gauche se lève (main derrière la tête) pour l'exposer
  // aisselle et fesse recalées sur CE corps (sculpté plus fort que celui pour lequel les décalages avaient été écrits) : les anciens points
  // tombaient 4,4 et 7,9 cm DEDANS, la peau « la plus proche » sautait (sillon fessier, face interne du bras) — main à −33/−40 mm (mesuré, 29/11)
  aisselle: ['sh', [-0.25, -0.095, 0.03], [1, 2], [0.6, -1, 0.3], { hand: 'r', raise: 1 }],
  genou: ['hips', [0.11, -0.40, 0.13], [0, 1], [1, -0.5, 0], { lean: 1.8 }],
  bras: ['sh', [-0.2, -0.2, 0.13], [1, 2], [1, -0.8, 0.2]],
  // zones fines du visage : contact du BOUT DE L'INDEX (tip), pas de la paume
  // œil, nez : coude levé vers l'avant (pôle relevé) — coude en bas, la main remontait de sous la poitrine et la paume se posait DEDANS (−30 mm, mesuré)
  oeil: ['head', [0.028, 0.025, 0.105], [0, 1], [1, -0.4, 0.6], { tip: 1 }], nez: ['head', [0.0, -0.002, 0.125], [0, 1], [1, -0.4, 0.6], { tip: 1 }],
  // mâchoire recalée sur CE visage (profil sondé : le bord de la mâchoire est à 1 cm sous l'os de la tête, pas 4,5 — l'ancien point flottait sous le menton,
  // l'index touchait la gorge et la main restait sur le haut de la poitrine) ; coude levé vers l'avant (l'avant-bras ne remonte plus le long des seins)
  oreille: ['head', [0.085, 0.038, -0.001], [0, 1], [0.8, -1, -0.2], { tip: 1 }], machoire: ['head', [0.05, -0.012, 0.065], [1, 2], [1, -0.4, 0.6], { tip: 1 }],
  front: ['head', [0.01, 0.075, 0.105], [0, 1], [0.6, -1, 0]], tempe: ['head', [0.055, 0.045, 0.05], [0, 1], [0.8, -1, -0.1]],
  crane: ['head', [0.01, 0.12, 0.01], [0, 2], [1, -0.6, -0.3]],
  reins: ['hips', [0.06, 0.13, -0.145], [0, 1], [1, -0.4, -1]],                       // bas du dos : la main passe derrière
  // l'autre bras (ancres mobiles : la cible bouge avec le bras gauche) — toujours touché par la main droite
  avantbras: ['avbL', [0, 0.025, 0], [0, 2], [1, -0.8, 0.3], { hand: 'r' }], poignet: ['poigL', [0, 0.025, 0], [0, 1], [1, -0.8, 0.2], { hand: 'r' }],
  main: ['mainL', [0, 0.02, 0], [0, 2], [1, -0.8, 0.2], { hand: 'r' }],
};
const TOUCH_STYLES = { caresse: { shape: 'main-detendue', r: 0.025, fr: 1.5, force: 0.08 }, tapote: { shape: 'main-detendue', r: 0.012, fr: 11, force: 0.25 }, pose: { shape: 'main-detendue', r: 0, fr: 0, force: 0.15 }, masse: { shape: 'asl-bent-5', r: 0.018, fr: 5, force: 0.55 },
  gratte: { shape: 'asl-bent-5', r: 0.015, fr: 13, force: 0.35 }, frotte: { shape: 'main-detendue', r: 0.02, fr: 6.5, force: 0.45 }, chatouille: { shape: 'asl-bent-5', r: 0.013, fr: 16, force: 0.12 },
  pince: { shape: 'pinch', r: 0, fr: 0, force: 0.7 }, saisir: { shape: 'tasse', r: 0, fr: 0, force: 0.6, grip: 1 }, malaxer: { shape: 'tasse', r: 0, fr: 0, force: 0.65, grip: 1, knead: 0.8 }, porter: { shape: 'main-detendue', r: 0, fr: 0, force: 0.3 }, lever: { shape: 'tasse', r: 0, fr: 0, force: 0.25 }, fessee: { shape: 'main-detendue', r: 0, fr: 0, force: 0.85, impact: 1 }, claque: { shape: 'main-detendue', r: 0, fr: 0, force: 0.8, impact: 1 }, tape: { shape: 'main-detendue', r: 0, fr: 0, force: 0.45, impact: 1 } };    // force : 0,08 = effleurement, 0,55 = massage appuyé, 1 = coup. claque/fessée/gifle/coup : actions d'impact, à part (vitesse + choc)
/* Sensibilité du corps, zone par zone, d'après les mesures publiées : acuité tactile (discrimination de deux points : lèvres 2-4 mm,
   doigts 2-8 mm, paume 8-12 mm, front ~15 mm, avant-bras ~35 mm, dos ~39 mm, mollet ~45 mm — le visage et les mains sentent tout,
   le dos presque rien) ; plaisir (cartes des zones érogènes, ~800 à 700 personnes interrogées : poitrine en tête hors organes, puis lèvres,
   nuque/cou, oreilles, intérieur des cuisses, fesses, bas du dos ; pareil chez hommes et femmes) ; chatouilles (plante des pieds, flancs/côtes,
   aisselles, ventre, creux du genou, paumes) ; douleur (yeux et lèvres très innervés, oreille et cheveux sensibles à la traction, dos peu).
   Chaque canal va de 0 à 1. Utilisé pour choisir la réaction (visage, voix, sursaut) et bientôt l'événement envoyé au cerveau. */
const SENSI = {
  levres: { tact: 1.0, pla: 0.85, cha: 0.1, dou: 0.9 }, oeil: { tact: 0.9, pla: 0.05, cha: 0.1, dou: 1.0 }, nez: { tact: 0.7, pla: 0.1, cha: 0.2, dou: 0.6 },
  oreille: { tact: 0.6, pla: 0.75, cha: 0.35, dou: 0.8 }, joue: { tact: 0.7, pla: 0.5, cha: 0.15, dou: 0.4 }, menton: { tact: 0.6, pla: 0.3, cha: 0.1, dou: 0.3 },
  front: { tact: 0.55, pla: 0.2, cha: 0.1, dou: 0.4 }, tempe: { tact: 0.55, pla: 0.35, cha: 0.1, dou: 0.5 }, crane: { tact: 0.35, pla: 0.55, cha: 0.05, dou: 0.5 },
  cheveux: { tact: 0.3, pla: 0.6, cha: 0.05, dou: 0.9 }, cou: { tact: 0.6, pla: 0.85, cha: 0.55, dou: 0.6 }, nuque: { tact: 0.55, pla: 0.8, cha: 0.5, dou: 0.5 },
  epaule: { tact: 0.35, pla: 0.45, cha: 0.15, dou: 0.3 }, poitrine: { tact: 0.45, pla: 0.95, cha: 0.2, dou: 0.75 }, soussein: { tact: 0.45, pla: 0.95, cha: 0.2, dou: 0.75 }, ventre: { tact: 0.4, pla: 0.5, cha: 0.7, dou: 0.5 }, bas_ventre: { tact: 0.4, pla: 0.45, cha: 0.55, dou: 0.5 }, 
  taille: { tact: 0.35, pla: 0.55, cha: 0.95, dou: 0.4 }, hanche: { tact: 0.35, pla: 0.6, cha: 0.5, dou: 0.35 }, fesse: { tact: 0.3, pla: 0.8, cha: 0.2, dou: 0.5 },
  reins: { tact: 0.25, pla: 0.65, cha: 0.3, dou: 0.3 }, cuisse: { tact: 0.3, pla: 0.8, cha: 0.5, dou: 0.4 }, genou: { tact: 0.3, pla: 0.2, cha: 0.6, dou: 0.5 },
  bras: { tact: 0.35, pla: 0.45, cha: 0.3, dou: 0.3 }, avantbras: { tact: 0.35, pla: 0.45, cha: 0.35, dou: 0.3 }, poignet: { tact: 0.6, pla: 0.4, cha: 0.4, dou: 0.4 },
  main: { tact: 0.9, pla: 0.4, cha: 0.5, dou: 0.5 }, pied: { tact: 0.7, pla: 0.5, cha: 1.0, dou: 0.6 }, plante: { tact: 0.75, pla: 0.5, cha: 1.0, dou: 0.6 }, coude: { tact: 0.2, pla: 0.2, cha: 0.3, dou: 0.45 }, dos: { tact: 0.25, pla: 0.55, cha: 0.3, dou: 0.3 }, mollet: { tact: 0.3, pla: 0.35, cha: 0.35, dou: 0.35 },
  cuisseint: { tact: 0.45, pla: 0.85, cha: 0.55, dou: 0.45 }, aine: { tact: 0.45, pla: 0.8, cha: 0.6, dou: 0.45 }, pubis: { tact: 0.5, pla: 0.75, cha: 0.3, dou: 0.5 }, perinee: { tact: 0.55, pla: 0.7, cha: 0.3, dou: 0.55 },   /* pubis : coussin graisseux sur l'os, très innervé (approx, voisin de l'aine) */ aisselle: { tact: 0.4, pla: 0.4, cha: 0.95, dou: 0.4 },   /* intérieur des cuisses, aine : parmi les zones les plus citées dans les cartes de plaisir (Turnbull 2014, Nummenmaa 2016) ; peau fine, chatouilleuse */
};
/* Ce que ça lui fait, comme chez un humain : chaque canal dépend de la zone, de la manière, de la FORCE et de la VITESSE.
   - plaisir : maximal pour un effleurement LENT (1-10 cm/s, pic ~3 cm/s — fibres CT de la peau), sur une zone qui s'y prête ; trop fort ou trop vite = plus rien
   - douleur : au-delà du seuil de la zone, elle monte en puissance de la force (loi de Stevens) : pincer un peu = rien, pincer fort = mal, très fort = très mal
   - chatouille : contact léger, rapide, irrégulier, sur une zone chatouilleuse
   - frisson : caresse lente sur nuque/cou/oreille/bras → chair de poule, petit tremblement d'épaules */
function touchSense(zone, style, force, vReal) {   // vReal : vitesse RÉELLE du doigt sur la peau (cm/s), quand on la mesure (ton toucher) — sinon celle du style
  const S = SENSI[zone] || { tact: 0.3, pla: 0.3, cha: 0.2, dou: 0.4 }, St = TOUCH_STYLES[style] || {}, F = force ?? St.force ?? 0.2;
  const v = vReal != null ? vReal : (St.r || 0) * (St.fr || 0) * 100;                                       // vitesse de la main sur la peau, en cm/s
  const lent = Math.exp(-Math.pow(Math.log((v + 0.5) / 3.5), 2) / 1.6);             // cloche centrée sur ~3,5 cm/s (0 à l'arrêt complet comme à grande vitesse)
  const plaisir = S.pla * Math.max(style === 'pose' ? 0.25 : 0, lent) * Math.max(0, 1 - Math.pow(F / 0.6, 2));
  const seuil = 0.45 - 0.25 * S.dou;                                                // zone fragile = seuil bas
  const douleur = F > seuil ? S.dou * Math.min(1, Math.pow((F - seuil) / (1 - seuil), 1.6)) : 0;
  const chatouille = St.impact ? 0 : S.cha * (v > 8 ? 1 : v / 8) * Math.max(0, 1 - F / 0.4);   // un choc ne chatouille pas (la vitesse d'une claque n'est pas celle d'un effleurement)        // PAS de facteur d'acuité : la recherche a écarté la finesse de peau comme explication du chatouillement (les zones les plus chatouilleuses — aisselle, plante — ne sont pas les plus fines) ; c'est la carte S.cha qui porte tout
  const frisson = plaisir > 0.45 && /nuque|cou|oreille|bras|avantbras|crane|cheveux|reins/.test(zone) ? Math.min(1, plaisir + 0.2) : 0;
  return { plaisir: +plaisir.toFixed(2), douleur: +douleur.toFixed(2), chatouille: +chatouille.toFixed(2), frisson: +frisson.toFixed(2), force: F, vitesse_cm_s: +v.toFixed(1), S, style };
}
let lastTouch = null;                                   // dernier ressenti (pour le cerveau, la voix, les tests)
function touchFeel(zone, style) {                 // réaction au toucher : la zone et la manière décident du visage (le corps et la voix suivront)
  const S = SENSI[zone] || { tact: 0.3, pla: 0.3, cha: 0.2, dou: 0.4 };
  if (zone === 'oeil') return { face: ['relaxed', 1.0], feel: 'delicat', S };                                            // paupière : œil qui se ferme
  if (style === 'chatouille' || ((style === 'tapote' || style === 'gratte') && S.cha > 0.65)) return { face: ['happy', 0.95], feel: 'chatouille', S };
  if ((style === 'caresse' || style === 'masse' || style === 'frotte') && S.pla > 0.7) return { face: ['relaxed', 0.9], feel: 'plaisir', S };
  if (style === 'gratte') return { face: ['neutral', 0.4], feel: 'soulagement', S };
  return { face: ['relaxed', 0.6], feel: 'neutre', S };
}
const ZONE_FR = { pubis: 'pubis', 'mont du pubis': 'pubis', bas_ventre: 'bas_ventre', 'bas ventre': 'bas_ventre', 'bas-ventre': 'bas_ventre', oeil: 'oeil', yeux: 'oeil', paupiere: 'oeil', 'paupière': 'oeil', nez: 'nez', narine: 'nez', oreille: 'oreille', oreilles: 'oreille', front: 'front', tempe: 'tempe', tempes: 'tempe', crane: 'crane', 'crâne': 'crane', 'tête': 'crane', tete: 'crane', machoire: 'machoire', 'mâchoire': 'machoire', reins: 'reins', dos: 'reins', 'avant-bras': 'avantbras', avantbras: 'avantbras', 'sous-sein': 'soussein', soussein: 'soussein', poignet: 'poignet', main: 'main', joue: 'joue', joues: 'joue', menton: 'menton', levres: 'levres', 'lèvres': 'levres', bouche: 'levres', cou: 'cou', nuque: 'nuque', cheveux: 'cheveux', epaule: 'epaule', 'épaule': 'epaule', epaules: 'epaule', poitrine: 'poitrine', seins: 'poitrine', ventre: 'ventre', taille: 'taille', hanche: 'hanche', hanches: 'hanche', fesse: 'fesse', fesses: 'fesse', croupe: 'fesse', cuisse: 'cuisse', cuisses: 'cuisse', genou: 'genou', cheville: 'cheville', chevilles: 'cheville', pied: 'cheville', bras: 'bras' };
const TOUCH_VERB = { fesse: 'fessee', fessee: 'fessee', 'fessée': 'fessee', claque: 'claque', gifle: 'claque', tape: 'tape', caresse: 'caresse', caresses: 'caresse', touche: 'pose', pose: 'pose', tapote: 'tapote', frotte: 'frotte', frottetoi: 'frotte', masse: 'masse', effleure: 'caresse', serre: 'saisir', serres: 'saisir', presse: 'saisir', saisis: 'saisir', saisir: 'saisir', attrape: 'saisir', attrapes: 'saisir', empoigne: 'saisir', agrippe: 'saisir', tiens: 'saisir', malaxe: 'malaxer', malaxes: 'malaxer', malaxer: 'malaxer', petris: 'malaxer', 'pétris': 'malaxer', palpe: 'malaxer', gratte: 'gratte', grattes: 'gratte', chatouille: 'chatouille', chatouilles: 'chatouille' };
function legPlaceApply(def, gt, w, b) {   // appelé AVANT le calcul des ancres : sinon la plante était lue sur la pose d'avant l'IK (normale à l'envers, vu)
  if (def.legPlace && b.rUpLeg && b.rLowLeg && b.rFoot && b.lUpLeg && b.lLowLeg) {   // DEMI-TAILLEUR : la cheville droite se POSE sur la cuisse gauche (IK, recette « poser un pied » des jeux), genou ouvert vers l'extérieur
    const lw = Math.max(0, Math.min(1, (gt - 0.4) / 0.9, (def.dur - 0.5 - gt) / 0.9)) * w;
    if (lw > 0.005) {
      const A = b.lUpLeg.getWorldPosition(new THREE.Vector3()), K = b.lLowLeg.getWorldPosition(new THREE.Vector3());
      const T = A.lerp(K, 0.55).addScaledVector(_bf.Y, window.__lpY ?? 0.11).addScaledVector(_bf.X, window.__lpX ?? 0.0);   // sur le dessus de la cuisse gauche
      const pole = new THREE.Vector3().addScaledVector(_bf.X, 1).addScaledVector(_bf.Y, -0.3).addScaledVector(_bf.Z, 0.35).normalize();   // genou vers SA droite, un peu bas et devant
      b.rFoot.getWorldQuaternion(_ik.w); const keepF = _ik.w.clone();
      armIK(b.rUpLeg, b.rLowLeg, b.rFoot, T, pole, lw);
      b.rFoot.parent.getWorldQuaternion(_ik.w); b.rFoot.quaternion.copy(_ik.w.invert().multiply(keepF)); b.rFoot.updateWorldMatrix(false, false);
      if (FOOTLOC.r) {                                                         // orientation : orteils vers l'avant, plante vers le haut et vers SA gauche (là où arrive la main gauche)
        const fq = b.rFoot.getWorldQuaternion(new THREE.Quaternion()), t1 = FOOTLOC.r.t.clone().applyQuaternion(fq), s1 = FOOTLOC.r.s.clone().applyQuaternion(fq);
        const su = window.__lpS ?? 0.65, s2 = new THREE.Vector3().addScaledVector(_bf.X, -Math.sqrt(1 - su * su)).addScaledVector(_bf.Y, su).normalize();
        const t2 = _bf.Z.clone().addScaledVector(s2, -_bf.Z.dot(s2)).normalize();
        s1.addScaledVector(t1, -s1.dot(t1)).normalize();
        const m = new THREE.Matrix4(), q1 = new THREE.Quaternion().setFromRotationMatrix(m.makeBasis(t1, s1, t1.clone().cross(s1))), q2 = new THREE.Quaternion().setFromRotationMatrix(m.makeBasis(t2, s2, t2.clone().cross(s2)));
        const R = new THREE.Quaternion().slerp(q2.multiply(q1.invert()), lw);
        const nq = R.multiply(fq); b.rFoot.parent.getWorldQuaternion(_ik.w); b.rFoot.quaternion.copy(_ik.w.invert().multiply(nq)); b.rFoot.updateWorldMatrix(false, false);
      }
    }
  }
}
function touchDef(zone, style, hand, force) {
  const Z = ZONES[zone], St = TOUCH_STYLES[style] || TOUCH_STYLES.caresse; if (!Z) return null;
  const opt = Z[4] || {}, feel = touchFeel(zone, style), sense = touchSense(zone, style, force != null ? +force : undefined);
  if ((TOUCH_STYLES[style] || {}).impact && sense.douleur > 0.3) feel.face = ['angry', Math.min(1, 0.3 + sense.douleur)];   // impact : visage au moment du choc ; sinon, le visage suit le ressenti CONTINU (tlSelfFeel)
  else feel.face = null;
  const deux = hand === 'lr';                                                          // les DEUX mains, chacune sur son côté (porter sa poitrine…)
  const hk = deux ? 'r' : (opt.hand || hand || (Z[1][0] < 0 ? 'l' : 'r')), side = hk === 'r' ? 1 : -1, o = Z[1].slice(); if (Z[1][0] < 0 && (hk === 'l' || deux)) o[0] = -o[0];
  const shape = opt.tip ? 'point' : St.shape;                                          // zone fine : index tendu, contact du bout du doigt
  const dur = 5.5, def = { dur, blend: true, touch: true, touchTip: !!opt.tip, touchZone: zone, touchStyle: style, touchOut: o.slice(0, 3), touchAnchor: Z[0], touchGlide: !!St.r, touchHand: deux ? 'lr' : hk, touchFdir: opt.fdir || null, touchExt: opt.out || null, feel: feel.feel, sensi: feel.S,
    head: [0.03, 0, (zone === 'joue' ? 0.12 : 0.02) * side], face: feel.face, sense };
  for (const h2 of (deux ? ['l', 'r'] : [hk])) {
    def[h2] = [[0, 'sh', [0.2, -0.4, 0.05]], [0.9, Z[0], o], [dur - 1.3, Z[0], o], [dur, 'sh', [0.2, -0.4, 0.05]]];
    /* 14f — APPROCHE PAR L'EXTÉRIEUR : la ligne droite du repos (à côté de la hanche) à la zone traversait le corps sur la plupart des zones
       (audit du 4 déc., 576 gestes : 174 passages à plus de 8 mm dans la chair, jusqu'à 12 cm — nuque, tempe, aisselle, reins, coude). La main
       passe maintenant par un point à 14 cm de la zone, VERS L'EXTÉRIEUR (direction « out » de la zone, sinon celle de son décalage par rapport à
       l'ancre, relevée de 4 cm), à l'aller et au retour : elle arrive et repart par le dehors, comme un vrai bras. */
    if (!window.__noDehors) { const ou = opt.out ? opt.out.slice() : [o[0], o[1], o[2]]; if (opt.out && Z[1][0] < 0 && (hk === 'l' || deux)) ou[0] = -ou[0]; const L = Math.hypot(ou[0], ou[1], ou[2]) || 1;
      const ap = [o[0] + ou[0] / L * 0.14, o[1] + ou[1] / L * 0.14 + 0.04, o[2] + ou[2] / L * 0.14];
      def[h2] = [[0, 'sh', [0.2, -0.4, 0.05]], [0.6, Z[0], ap], [0.95, Z[0], o], [dur - 1.3, Z[0], o], [dur - 1.0, Z[0], ap], [dur, 'sh', [0.2, -0.4, 0.05]]]; }
    // Vers le visage, le cou ou l'épaule, la ligne droite depuis la hanche traversait sa propre poitrine (mesuré : cible jusqu'à 15 cm sous la peau, puis sauts de 10 cm
    // quand elle était ramenée « au plus près »). La main passe donc par un point DEVANT la poitrine, à l'aller comme au retour, comme un vrai bras.
    if (/levre|bouche|epaule/.test(zone) && !window.__noDevant) {   // zones où le gain est mesuré (le front se dégradait : doigts à −8 mm)
      const pv = window.__pv || [0.16, -0.22, 0.36]; def[h2] = [[0, 'sh', [0.2, -0.4, 0.05]], [0.42, 'sh', pv], [0.95, Z[0], o], [dur - 1.3, Z[0], o], [dur - 0.62, 'sh', pv], [dur, 'sh', [0.2, -0.4, 0.05]]]; }
    def[h2 + 'Pole'] = Z[3]; def[h2 + 'Hand'] = [[0, 'open'], [0.7, shape], [dur - 1.2, 'open']];
  }
  if (/^(avbL|poigL|mainL|cdL)$/.test(Z[0])) def.l = [[0, 'sh', [0.2, -0.4, 0.05]], [0.8, 'hips', [-0.14, 0.26, 0.30]], [dur - 1.2, 'hips', [-0.14, 0.26, 0.30]], [dur, 'sh', [0.2, -0.4, 0.05]]];   // le bras gauche se présente devant le buste, décollé du ventre
  if (Z[0] === 'cdL') {                                                      // COUDE : avant-bras levé, main vers le menton, coude PORTÉ EN AVANT de la poitrine — présenté comme l'avant-bras
    // (le long du buste), la main droite devait traverser les seins pour l'atteindre : doigts à −40/−60 mm, mesuré
    def.l = [[0, 'sh', [0.2, -0.4, 0.05]], [0.8, 'sh', [-0.04, 0.12, 0.33]], [dur - 1.2, 'sh', [-0.04, 0.12, 0.33]], [dur, 'sh', [0.2, -0.4, 0.05]]]; def.lPole = [1, -1, 0.35]; }
  def.touchForce = force != null ? +force : (St.force ?? 0.2);              // la force CHOISIE (elle dose son geste) : c'est elle que le contact transmet
  lastTouch = { zone, style, t: Date.now(), ...sense };
  if (sense.douleur > 0.15) def.flinch = { t: 0.95, amp: Math.min(1, 0.25 + sense.douleur) };   // plus ça fait mal, plus le sursaut est fort
  if (St.impact) {                                                           // IMPACT (fessée, claque) : la main part en arrière, frappe VITE, repart — et la chair encaisse le choc
    def.dur = 3.4;
    for (const h2 of (deux ? ['l', 'r'] : [hk])) {
      const lift = o.slice(); lift[1] += 0.16; lift[0] += 0.10;              // armé : main levée en retrait au-dessus de la zone
      { const L = Math.hypot(o[0], o[1], o[2]) || 1;
        if (Z[0] !== 'head') for (let i = 0; i < 3; i++) lift[i] += o[i] / L * 0.12;
        else for (let i = 0; i < 3; i++) lift[i] = o[i] + o[i] / L * (window.__liftT ?? 0.16) + (i === 1 ? 0.04 : 0); }   // visage : armée DE CÔTÉ, hors du crâne (16 cm au-dessus, la paume entrait de 4 cm dans la tête, mesuré)   // + 12 cm VERS L'EXTÉRIEUR de la peau : un vrai élan (avant, sur la cuisse l'élan longeait l'os : paume qui descendait à 0,6 m/s, mesuré)
      const pv = window.__pv || [0.16, -0.22, 0.36];                          // point DEVANT la poitrine (même passage que pour la bouche) : l'élan vers le visage traversait le buste (paume à −3,6 cm dans le corps, mesuré)
      def[h2] = Z[0] === 'head' ? [[0, 'sh', [0.2, -0.4, 0.05]], [0.3, 'sh', pv], [0.55, Z[0], lift], [0.82, Z[0], o], [1.15, Z[0], lift], [1.5, 'sh', pv], [def.dur, 'sh', [0.2, -0.4, 0.05]]]   // visage : l'élan d'origine (mesuré ~6,8 m/s)
        : [[0, 'sh', [0.2, -0.4, 0.05]], [0.5, Z[0], lift], [0.7, Z[0], lift], [0.82, Z[0], o], [1.15, Z[0], lift], [def.dur, 'sh', [0.2, -0.4, 0.05]]];   // armé, tenu un instant, puis la frappe d'un coup (0,12 s)
      def[h2 + 'Hand'] = [[0, 'open'], [0.4, 'main-detendue'], [def.dur - 1.0, 'open']];
    }
    /* LA FRAPPE EST GUIDÉE PAR LA PEAU, pas par des points fixes : de l'élan au choc, la paume est tenue face à la zone, à une distance qui
       fond d'un coup (18 cm → 0 en 0,12 s), le long de la normale de la peau — trajectoire droite, aucune traversée, arrivée au bon endroit.
       (Mesuré avant : les points d'animation visaient le poignet, la paume entrait de 3-4 cm dans la tête pendant l'élan, puis le solveur de
       contact, enclenché tard, la ramenait d'un saut de 15-20 cm — vitesse lue 12 m/s, choc faux.) */
    def.touchWin = [window.__tw0 ?? 0.5, 1.05];
    { const fk = Math.max(0.5, Math.min(1.5, force != null ? +force / (St.force || 0.8) : 1)), Dn = 0.14 + 0.08 * fk, Tn = 0.09 - 0.03 * fk;   // plus elle veut frapper fort, plus l'élan est ample et la frappe brève
      def.standoff = [[0.5, Dn], [0.80 - Tn, Dn], [0.80, 0], [0.97, 0], [1.05, 0.10]];   // force du style : 22 cm en 0,06 s, en accélérant (≈ 7 m/s d'arrivée, profil u²)
      def.vFrappe = 2 * Dn / Tn; }
    def.impactAt = 0.82; def.impactForce = St.force * (force != null ? +force / St.force : 1);
    def.flinch = { t: 0.86, amp: Math.min(1.3, 0.45 + sense.douleur + St.force * 0.4) };
  }
  if (St.r) def.circ = [Z[2][0], Z[2][1], St.r * (opt.tip ? 0.7 : 1), St.fr];
  if (opt.raise && !deux) {                                                  // AISSELLE : le bras du côté touché se LÈVE (main derrière la tête) pour exposer le creux, comme un humain
    const oh = hk === 'r' ? 'l' : 'r';
    def[oh] = [[0, 'sh', [0.2, -0.4, 0.05]], [0.9, 'head', [0.17, 0.16, -0.03]], [dur - 1.2, 'head', [0.17, 0.16, -0.03]], [dur, 'sh', [0.2, -0.4, 0.05]]];
    def[oh + 'Pole'] = [1, 0.6, -0.4]; def[oh + 'Hand'] = [[0, 'open'], [0.8, 'main-detendue']];
  }
  if (sense.chatouille > 0.55 && !St.impact) { def.flinch = def.flinch || { t: 1.15, amp: Math.min(0.8, 0.25 + sense.chatouille * 0.4) }; }   // gargalesis (aisselle, pied) : torsion-rire + retrait réflexe — réflexe protecteur (Harvard/Darwin)
  if (opt.seat) {                                                            // ASSISE AU SOL, jambes devant un peu ouvertes, buste penché : la main va naturellement sur l'intérieur de la cuisse
    const k = window.__seatK || (opt.seat === 'genou' ? SEAT_KNEE : SEAT_K);
    def.dur = 6.5; def.fk = [[0, {}], [1.3, k], [def.dur - 1.3, k], [def.dur, {}]]; def.ground = 1;
    def[hk] = [[0, 'sh', [0.2, -0.4, 0.05]], [1.5, Z[0], o], [def.dur - 1.3, Z[0], o], [def.dur, 'sh', [0.2, -0.4, 0.05]]];
    const oh = hk === 'l' ? 'r' : 'l'; def[oh] = [[0, 'sh', [0.2, -0.4, 0.05]], [1.3, 'hips', [0.2, -0.08, -0.12]], [def.dur - 1.3, 'hips', [0.2, -0.08, -0.12]], [def.dur, 'sh', [0.2, -0.4, 0.05]]];   // l'autre main en appui derrière, au sol
    def.touchWin = [1.3, def.dur - 0.85];
  }
  if (opt.sole) {                                                            // ASSISE AU SOL, pied ramené (pose réglable par window.__soleK pendant les essais)
    const k = window.__soleK || SOLE_K;
    def.dur = 7.0; def.fk = [[0, {}], [1.3, k], [def.dur - 1.3, k], [def.dur, {}]]; def.ground = 1;
    def[hk] = [[0, 'sh', [0.2, -0.4, 0.05]], [1.5, Z[0], o], [def.dur - 1.3, Z[0], o], [def.dur, 'sh', [0.2, -0.4, 0.05]]];
    def.legPlace = 1;
    const oh = hk === 'l' ? 'r' : 'l'; def[oh] = [[0, 'sh', [0.2, -0.4, 0.05]], [1.3, 'dosD', [0, 0.05, 0]], [def.dur - 1.3, 'dosD', [0, 0.05, 0]], [def.dur, 'sh', [0.2, -0.4, 0.05]]]; def.touchXB = 1;   // l'autre main tient la cheville (comme un humain qui se masse la plante)
    def.touchWin = [1.2, def.dur - 0.85];
  }
  if ((opt.grip || opt.crouch) && Z[0] === 'chvD') {                                         // ATTRAPER SA CHEVILLE : penchée profonde (vérifié : la jambe levée reste hors de portée du bras — 0,77 m au mieux pour 0,47 m de bras ; l'humain se penche aussi)
    const k = { spine: [opt.crouch ? 1.05 : 0.9, 0, 0.1], chest: [opt.crouch ? 0.8 : 0.55, 0, opt.crouch ? 0.18 : 0.05], hips: [0.6, 0, 0],   // pied : buste plus enroulé et penché vers la droite (mesuré : bras tendu à 99,7 % de sa longueur, la pulpe dérivait de 10 mm)
    lUpLeg: [-1.95, 0, 0], rUpLeg: [-1.95, 0, 0], lLowLeg: [2.25, 0, 0], rLowLeg: [2.25, 0, 0], neck: [-0.55, 0, 0] };   // ACCROUPIE penchée : c'est comme ça qu'on attrape sa cheville (le bassin descend aux talons, l'épaule arrive à portée)
    def.dur = 7.0; def.fk = [[0, {}], [1.1, k], [def.dur - 1.3, k], [def.dur, {}]]; def.ground = 1;
    def[hk] = [[0, 'sh', [0.2, -0.4, 0.05]], [1.3, Z[0], o], [def.dur - 1.3, Z[0], o], [def.dur, 'sh', [0.2, -0.4, 0.05]]];
    def[hk + 'Hand'] = [[0, 'open'], [1.2, opt.grip ? 'tasse' : shape], [def.dur - 1.2, 'open']];   // saisir = tasse ; toucher/caresser le pied = la forme du style
    def.l = [[0, 'sh', [0.2, -0.4, 0.05]], [1.1, 'hips', [0.16, -0.28, 0.28]], [def.dur - 1.3, 'hips', [0.16, -0.28, 0.28]], [def.dur, 'sh', [0.2, -0.4, 0.05]]];   // la main libre s'appuie sur le genou (équilibre naturel)
    def.touchWin = [1.0, def.dur - 0.85];
    if (style === 'lever') {                                                 // « attraper sa jambe et la LEVER d'une main » : elle saisit accroupie, se redresse, la MAIN porte la cheville devant — la JAMBE SUIT la main (chaîne fermée, jambe esclave)
      def.dur = 10.0;
      const kup = { spine: [-0.12, 0, 0.06], chest: [-0.06, 0, 0], hips: [-0.05, 0, 0], lUpLeg: [-0.05, 0, 0], neck: [0.08, 0, 0] };   // debout, buste léger en arrière (contre-poids)
      def.fk = [[0, {}], [1.1, k], [3.0, k], [4.6, kup], [def.dur - 1.5, kup], [def.dur, {}]];
      def[hk] = [[0, 'sh', [0.2, -0.4, 0.05]], [1.3, Z[0], o], [3.0, Z[0], o], [4.6, 'hips', [0.14, -0.18, 0.42]], [def.dur - 1.5, 'hips', [0.14, -0.18, 0.42]], [def.dur, 'sh', [0.2, -0.4, 0.05]]];
      def[hk + 'Hand'] = [[0, 'open'], [1.2, 'tasse'], [def.dur - 1.2, 'open']];
      def.touchWin = [1.0, 3.2];                                             // le toucher actif ne sert qu'à FERMER la prise ; ensuite l'offset conservé garantit le contact (sinon le différé tirait la main vers la jambe-esclave : personne ne menait, vu)
      def.legFollow = { a: 3.0, hk };                                        // dès la saisie faite, la jambe droite est ESCLAVE de la main
    }
  } else if (opt.lean) {                                                     // zone basse (genou…) : elle se penche pour l'atteindre, comme un humain
    const L = opt.lean, k = { spine: [L * 0.5, 0, 0], chest: [L * 0.35, 0, 0], hips: [L * 0.35, 0, 0], lUpLeg: [-L * 0.55, 0, 0], rUpLeg: [-L * 0.55, 0, 0], lLowLeg: [L * 0.35, 0, 0], rLowLeg: [L * 0.35, 0, 0], neck: [-L * 0.3, 0, 0] };
    if (opt.spread) { k.rUpLeg[2] += opt.spread; k.lUpLeg[2] -= opt.spread; }   // jambes écartées : les cuisses pleines se touchent, la main n'entre pas sinon (vu : paume bloquée à 12 cm, doigts dans la cuisse)
    def.fk = [[0, {}], [0.9, k], [dur - 1.3, k], [dur, {}]]; def.ground = 1;
  }
  return def;
}
function touchPlay(zone, style, hand, force) {
  const d = touchDef(zone, style, hand, force); if (!d) return false;
  const name = 'touch:' + zone + ':' + style + (hand ? ':' + hand : ''); GLIB[name] = d; return playGesture(name);
}
const ZONE_FR2 = { sein: 'poitrine', nichon: 'poitrine', nichons: 'poitrine', teton: 'poitrine', tetons: 'poitrine', mamelon: 'poitrine', mamelons: 'poitrine', visage: 'joue', figure: 'joue', cul: 'fesse', derriere: 'fesse', posterieur: 'fesse', fessier: 'fesse', fessiers: 'fesse', mollet: 'mollet', mollets: 'mollet', aisselle: 'aisselle', aisselles: 'aisselle', aine: 'aine', coude: 'coude', coudes: 'coude', pieds: 'cheville', genoux: 'genou', 'plante du pied': 'plante', 'plante des pieds': 'plante', 'interieur de la cuisse': 'cuisseint', 'interieur des cuisses': 'cuisseint', 'entre les cuisses': 'cuisseint', 'bas du dos': 'reins', 'haut du dos': 'dos', 'sous le sein': 'soussein', 'sous les seins': 'soussein' };
const TOUCH_VERB2 = { fesser: 'fessee', fessees: 'fessee', claques: 'claque', claquer: 'claque', gifles: 'claque', gifler: 'claque', frappe: 'claque', frappes: 'claque', frapper: 'claque', tapes: 'tape', taper: 'tape', pince: 'pince', pinces: 'pince', pincer: 'pince', caresser: 'caresse', touches: 'pose', toucher: 'pose', masses: 'masse', masser: 'masse', frottes: 'frotte', frotter: 'frotte', tapotes: 'tapote', tapoter: 'tapote', palper: 'malaxer', petrir: 'malaxer', effleures: 'caresse', chatouiller: 'chatouille', gratter: 'gratte' };
const TOUCH_DET = /^(ta|la|les|sa|ses|tes|ma|mes|une|un|le|mon|ton|son|de|du|des|sur|chaque|l|d)$/;
function touchParse(t) {                                   // « caresse-toi le ventre », « touche ta joue », « mets-toi une claque », « une fessée », « caresse ta fesse » (fesse = zone, pas le verbe)
  const n = ' ' + _nrm(t).replace(/[^a-z0-9']+/g, ' ').replace(/'/g, ' ').replace(/\s+/g, ' ').trim() + ' ', mots = n.trim().split(' '); let verb = null, zone = null, zl = 0;
  const a = (k) => n.includes(' ' + k + ' ') || n.includes(' ' + k + 'toi ');
  for (const T of [TOUCH_VERB, TOUCH_VERB2]) { if (verb) break; for (const k in T) { if (k === 'fesse') continue; const kn = _nrm(k); if (a(kn)) { verb = T[k]; break; } } }
  if (!verb) { const i = mots.indexOf('fesse'); if (i >= 0 && !(i > 0 && TOUCH_DET.test(mots[i - 1]))) verb = 'fessee'; else if (mots.indexOf('fessetoi') >= 0) verb = 'fessee'; }   // « fesse-toi », « fesse la » ; « ta fesse » est une zone
  if (!verb) return null;
  for (const T of [ZONE_FR, ZONE_FR2]) for (const k in T) { const kn = _nrm(k).replace(/-/g, ' '); if (kn.length <= zl) continue; if (kn === 'fesse' && verb === 'fessee' && !/ (ta|la|sa|une|chaque|ma|sur la) fesse /.test(n)) continue; if (kn === 'main' && / (ta|la|sa|une) main | (deux|les|tes) mains /.test(n) && !/ (sur|dans) (ta|la|sa) main /.test(n)) continue; if (n.includes(' ' + kn + ' ')) { zone = T[k]; zl = kn.length; } }
  if (!zone && / (toi|te|t) |toi /.test(n)) zone = verb === 'fessee' || verb === 'tape' ? 'fesse' : verb === 'claque' ? (/ gifl/.test(n) ? 'joue' : 'fesse') : null;   // une fessée, une claque sans lieu : la fesse ; une gifle : la joue
  return zone ? ['touch:' + zone + ':' + verb] : null;
}

/* ================= CAMÉRA INTELLIGENTE : cadre selon ce qu'elle fait (danse = plan large qui tourne, objets/mains = buste, parole = buste) ================= */
const AUTOCAM = { lastMode: 0, on: store.get('aiko.autocam', '0') === '1', saved: null, lastUser: 0, mode: '', hold: false, fit: '', t0: 0 };
/* Caméra auto : COUPÉE par défaut (elle bougeait toute seule à chaque parole, danse ou bouchée) ; le bouton « Auto » ou « Caméra auto » la rallume.
   Allumée, elle cadre sans se balancer (les oscillations lentes ont été retirées). Le cadrage « corps entier » au chargement reste. */
function autoCamUpdate(dt) {
  if (vrm && !AUTOCAM.t0) AUTOCAM.t0 = performance.now();
  if (AUTOCAM.t0 > 0 && performance.now() - AUTOCAM.t0 > 800 && !AUTOCAM.hold && !window.__noautocam) { AUTOCAM.t0 = -1; camFit('corps'); }   // au chargement : elle entière dans l'écran, à la bonne distance
  if (window.__noautocam) return;                                            // épreuves : la caméra reste où le test l'a mise
  const A = AUTOCAM, now = performance.now();
  if (!A.on || LESSON.on || currentPose === 'bed' || document.hidden || !vrm || (typeof PILOTE !== 'undefined' && PILOTE.on)) { CAM.slow = false; return; }   // on la dirige : la caméra de jeu reste derrière elle
  if (A.hold || now - A.lastUser < 9000) { CAM.slow = false; return; }    // dès que l'utilisateur a pris la caméra, elle reste à lui (jusqu'au bouton « Auto »)
  const g = gst, k = body.k || 1;
  let mode = '';
  if (g && g.clip && !/saut|jump/i.test(g.name)) mode = 'danse';
  else if (g && g.lib && ((g.lib.eat && g.lib.eat.kind !== 'contact') || (g.lib.faceSeq && !g.lib.prop))) mode = 'bouche';   // elle mange, lèche, tire la langue : gros plan sur le visage
  else if (g && g.lib && g.lib.prop) mode = 'objet';
  else if (g && g.lib && (g.lib.l || g.lib.r) && !g.lib.legs) mode = 'mains';
  else if (g && g.lib && (g.lib.legs || g.lib.ground)) mode = 'danse';
  else if (mouthOn) mode = 'parole';
  if (mode && !A.saved) A.saved = { yaw: CAM.yaw, dist: CAM.dist, py: CAM.py, px: CAM.px, pitch: CAM.pitch };
  if (!mode) { if (A.saved && now - A.lastMode > 2500) { Object.assign(CAM, A.saved); A.saved = null; A.mode = ''; CAM.slow = true; } return; }
  A.lastMode = now; A.mode = mode; CAM.slow = true;
  const sw = A.saved ? A.saved.yaw : 0;
  if (mode === 'danse') { CAM.dist = 3.6 * k; CAM.py = -0.3 * k; CAM.px = 0; CAM.pitch = 0.06; CAM.yaw = sw; }
  else if (mode === 'objet') { CAM.dist = 1.9 * k; CAM.py = -0.02 * k; CAM.px = 0.08 * k; CAM.pitch = 0.04; CAM.yaw = sw + 0.35; }
  else if (mode === 'bouche') { let hy = 0.6 * k; try { hy = vrm.humanoid.getNormalizedBoneNode('head').getWorldPosition(_po).y - target.y; } catch (_) {} CAM.dist = 1.05 * k; CAM.py = hy - 0.07 * k; CAM.px = 0; CAM.pitch = 0.03; CAM.yaw = sw + 0.5; }
  else if (mode === 'mains') { CAM.dist = 2.0 * k; CAM.py = 0.02 * k; CAM.px = 0; CAM.pitch = 0.04; CAM.yaw = sw; }
  else { CAM.dist = 2.2 * k; CAM.py = 0.1 * k; CAM.px = 0; CAM.pitch = 0.04; CAM.yaw = sw; }
}
['pointerdown', 'wheel'].forEach((ev) => stage.addEventListener(ev, () => { AUTOCAM.lastUser = performance.now(); AUTOCAM.hold = true; AUTOCAM.saved = null; CAM.slow = false; camBtnSync(); }, { passive: true }));
/* CADRAGE MESURÉ (recette des caméras de jeu « frame the bounds ») : on lit la boîte de ses os à l'image courante (debout, assise, allongée, en danse),
   puis on calcule la distance qui la fait tenir ENTIÈRE dans l'écran, en hauteur ET en largeur (téléphone en portrait compris) — ni coupée, ni filmée de loin. */
const _cfB = new THREE.Box3(), _cfV = new THREE.Vector3(), _cfC = new THREE.Vector3();
/* (19 déc. 2026) Sa marge haute valait 0,06 × k ≈ 7,4 cm alors que son PROPRE commentaire disait « le sommet du crâne
   est ~15 cm au-dessus de l'os ». Mesuré sur le maillage : os le plus haut 1,739 m, sommet réel (crâne + cheveux)
   1,869 m → 13 cm. On ne devine plus : on mesure une fois (134 ms) et on garde. Marche quelles que soient ses
   proportions, sa coiffure et ses talons, même s'il les change plus tard. */
let _craneDy = null;
function craneDy() {
  if (_craneDy != null) return _craneDy;
  try {
    const H = vrm && vrm.humanoid; if (!H) return 0.13 * (body.k || 1);
    let osY = -9; const v = new THREE.Vector3();
    for (const n of Object.keys(H.humanBones || {})) { let o = null; try { o = H.getNormalizedBoneNode(n); } catch (_) {} if (o) { o.getWorldPosition(v); if (v.y > osY) osY = v.y; } }
    const b = new THREE.Box3().setFromObject(vrm.scene), dy = b.max.y - osY;
    if (dy > 0.02 && dy < 0.6) _craneDy = dy;
  } catch (_) {}
  return _craneDy == null ? 0.13 * (body.k || 1) : _craneDy;
}
const CF_BONES = { corps: null, buste: ['head', 'neck', 'upperChest', 'chest', 'spine', 'hips', 'leftShoulder', 'rightShoulder', 'leftUpperArm', 'rightUpperArm'], visage: ['head'] };
function camFit(kind) {
  if (!vrm || !vrm.humanoid) return false;
  const H = vrm.humanoid, k = body.k || 1; _cfB.makeEmpty();
  const names = CF_BONES[kind] || Object.keys(H.humanBones || {});
  for (const n of names) { let o = null; try { o = H.getNormalizedBoneNode(n); } catch (_) {} if (o) _cfB.expandByPoint(o.getWorldPosition(_cfV)); }
  if (_cfB.isEmpty()) return false;
  if (kind === 'visage') { _cfB.min.addScalar(-0.1 * k); _cfB.max.addScalar(0.1 * k); _cfB.min.y -= 0.02 * k; _cfB.max.y += 0.06 * k; }
  else if (kind === 'buste') { _cfB.min.addScalar(-0.1 * k); _cfB.max.addScalar(0.1 * k); _cfB.max.y += craneDy(); }
  else { _cfB.min.addScalar(-0.09 * k); _cfB.max.addScalar(0.09 * k); _cfB.max.y += craneDy(); _cfB.min.y -= 0.02 * k; }   // le sommet du crâne, mesuré sur le maillage et non deviné
  const rx = Math.cos(CAM.yaw), rz = -Math.sin(CAM.yaw), fx = Math.sin(CAM.yaw), fz = Math.cos(CAM.yaw);
  let w0 = 1e9, w1 = -1e9, d0 = 1e9, d1 = -1e9;
  for (let i = 0; i < 8; i++) { const x = i & 1 ? _cfB.max.x : _cfB.min.x, z = i & 2 ? _cfB.max.z : _cfB.min.z; const u = x * rx + z * rz, v = x * fx + z * fz; w0 = Math.min(w0, u); w1 = Math.max(w1, u); d0 = Math.min(d0, v); d1 = Math.max(d1, v); }
  _cfB.getCenter(_cfC);
  const tv = Math.tan(camera.fov * Math.PI / 360), asp = Math.max(0.2, camera.aspect || 1);
  let hf = 0; try { const hd = document.querySelector('header'), sh = stage.clientHeight || 1; hf = clamp((hd ? hd.offsetHeight : 0) / sh, 0, 0.25); } catch (_) {}   // le titre recouvre le haut de la scène : on cadre dans la partie libre
  const dist = Math.max((_cfB.max.y - _cfB.min.y) / 2 / (tv * (1 - hf)), (w1 - w0) / 2 / (tv * asp)) * 1.04 + (d1 - d0) / 4;
  CAM.dist = clamp(dist, CAM.min, CAM.max); CAM.pitch = kind === 'corps' ? 0.06 : 0.03;
  CAM.py = _cfC.y - target.y + hf * (CAM.dist - (d1 - d0) / 4) * tv; CAM.px = (w0 + w1) / 2 - (target.x * rx + target.z * rz); CAM.slow = false;
  return true;
}
/* Boutons de caméra posés sur la scène : Corps / Buste / Visage / Auto (la caméra intelligente reprend la main) */
function camBtnSync() { const c = document.getElementById('camctl'); if (!c) return; for (const b of c.children) b.classList.toggle('on', b.dataset.k === 'auto' ? (AUTOCAM.on && !AUTOCAM.hold) : b.dataset.k === AUTOCAM.fit); }
(function () {
  const main = document.querySelector('main'); if (!main || document.getElementById('camctl')) return;
  const st = document.createElement('style'); st.textContent = (store.get('aiko.cambtn', '0') === '1' ? '' : '#camctl{display:none!important}') + '#camctl{position:absolute;right:8px;top:calc(64px + env(safe-area-inset-top));z-index:6;display:flex;flex-direction:column;gap:6px}#camctl .chip{min-height:30px;padding:4px 10px;font-size:12px;background:rgba(20,15,11,.55);backdrop-filter:blur(4px)}';
  document.head.appendChild(st);
  const c = document.createElement('div'); c.id = 'camctl'; c.setAttribute('role', 'group'); c.setAttribute('aria-label', 'Caméra');
  for (const [k, lab] of [['corps', 'Corps'], ['buste', 'Buste'], ['visage', 'Visage'], ['auto', 'Auto']]) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.dataset.k = k; b.textContent = lab;
    b.onclick = () => {
      if (k === 'auto') { AUTOCAM.hold = false; AUTOCAM.saved = null; AUTOCAM.fit = ''; if (!AUTOCAM.on) { AUTOCAM.on = true; store.set('aiko.autocam', '1'); const ba = document.getElementById('btn-autocam'); if (ba) ba.classList.add('on'); } camFit('corps'); }
      else { AUTOCAM.hold = true; AUTOCAM.saved = null; AUTOCAM.fit = k; CAM.frame = ['corps', 'buste', 'visage'].indexOf(k); camFit(k); }
      camBtnSync();
    };
    c.appendChild(b);
  }
  main.appendChild(c); camBtnSync();
})();
(function () { const row = document.querySelector('[data-tab="reglages"]'); if (!row) return; const bt = document.createElement('button'); bt.className = 'chip' + (AUTOCAM.on ? ' on' : ''); bt.type = 'button'; bt.id = 'btn-autocam'; bt.textContent = 'Caméra auto';
  bt.onclick = () => { AUTOCAM.on = !AUTOCAM.on; bt.classList.toggle('on', AUTOCAM.on); store.set('aiko.autocam', AUTOCAM.on ? '1' : '0'); if (!AUTOCAM.on && AUTOCAM.saved) { Object.assign(CAM, AUTOCAM.saved); AUTOCAM.saved = null; } }; row.insertBefore(bt, row.firstChild); })();

/* Avant-bras et mains ne traversent jamais le tronc (poitrine comprise) : quelle que soit la source du mouvement (mocap, gestes, IK),
   on teste le long de l'avant-bras, et si un point est dans le volume du corps, le poignet est ramené de la profondeur correspondante. */
const _ak = { S: new THREE.Vector3(), E: new THREE.Vector3(), H: new THREE.Vector3(), P: new THREE.Vector3(), d: new THREE.Vector3(), best: new THREE.Vector3(), T: new THREE.Vector3(), pole: new THREE.Vector3() };
const _kd = { r: new THREE.Vector3(), l: new THREE.Vector3(), t: 0, h0: new THREE.Vector3(), d: new THREE.Vector3(), qu: new THREE.Quaternion(), ql: new THREE.Quaternion() };
let _simDt = 0.016;
function armKeepOut(b) {
  if (!bodyMap || !b.rArm || !b.lArm || !b.hips) return;
  rig.updateMatrixWorld(true);
  const dtk = Math.min(0.1, Math.max(0.004, _simDt));
  const kk = 1 - Math.exp(-dtk * 14);                           // la correction est lissée dans le temps : plus d'à-coups quand la surface du corps change de côté
  b.rArm.getWorldPosition(_bf.r); b.lArm.getWorldPosition(_bf.l);
  _bf.X.copy(_bf.r).sub(_bf.l).normalize();
  b.hips.getWorldQuaternion(_ik.w); _bf.Y.set(0, 1, 0).applyQuaternion(_ik.w);
  _bf.Y.addScaledVector(_bf.X, -_bf.Y.dot(_bf.X)).normalize();
  _bf.Z.crossVectors(_bf.Y, _bf.X).normalize();
  b.hips.getWorldPosition(_bf.anc.hips);
  for (const [up, lo, hand, ds, hk] of [[b.rArm, b.rLowArm, b.rHand, _kd.r, 'r'], [b.lArm, b.lLowArm, b.lHand, _kd.l, 'l']]) {
    if (!up || !lo || !hand || TOUCHW[hk] > 0.5) continue;                 // main posée volontairement sur la peau : on ne la repousse pas
    _kd.qu.copy(up.quaternion); _kd.ql.copy(lo.quaternion);
    hand.getWorldPosition(_kd.h0);
    up.getWorldPosition(_ak.S); lo.getWorldPosition(_ak.E); _ak.pole.copy(_ak.E).sub(_ak.S);
    const pole0 = _ak.pole.clone();
    for (let it = 0; it < 3; it++) {
      up.getWorldPosition(_ak.S); lo.getWorldPosition(_ak.E); hand.getWorldPosition(_ak.H);
      let mx = 0, mt = 1;
      for (const t of [0.4, 0.7, 1.0, 1.25]) {                   // milieu de l'avant-bras, poignet, paume
        _ak.P.copy(_ak.E).lerp(_ak.H, t); _ak.d.copy(_ak.P);
        pushOut(_ak.d, 0.022); _ak.d.sub(_ak.P);
        const l = _ak.d.length(); if (l > mx) { mx = l; mt = t; _ak.best.copy(_ak.d); }
      }
      if (mx < 0.003) break;
      _ak.T.copy(_ak.H).addScaledVector(_ak.best, 1 / Math.min(1, mt));
      _ak.pole.copy(_ak.E).sub(_ak.S);
      armIK(up, lo, hand, _ak.T, _ak.pole, 1);
    }
    hand.getWorldPosition(_ak.H); _kd.d.copy(_ak.H).sub(_kd.h0);      // correction brute de cette image
    const loc = new THREE.Vector3(_kd.d.dot(_bf.X), _kd.d.dot(_bf.Y), _kd.d.dot(_bf.Z));   // dans le repère du corps
    if (loc.length() > 0.2) loc.setLength(0.2);
    { const st = loc.sub(ds), l = st.length(), mx = 1.2 * dtk; if (l > mx) st.multiplyScalar(mx / l); ds.addScaledVector(st, Math.max(kk, l > mx ? 1 : kk)); }   // lissée ET bornée en vitesse (1,2 m/s) : la surface du corps peut changer de côté d'une image à l'autre, pas la main
    if (ds.length() < 0.0012) { up.quaternion.copy(_kd.qu); lo.quaternion.copy(_kd.ql); up.updateWorldMatrix(false, true); continue; }
    up.quaternion.copy(_kd.qu); lo.quaternion.copy(_kd.ql); up.updateWorldMatrix(false, true);
    _ak.T.copy(_kd.h0).addScaledVector(_bf.X, ds.x).addScaledVector(_bf.Y, ds.y).addScaledVector(_bf.Z, ds.z);
    armIK(up, lo, hand, _ak.T, pole0, 1);
  }
}
/* Repère du corps (X : vers SA droite, Y : haut, Z : avant) et ancres des zones — utilisables HORS des gestes (toucher par la personne) */
function bfFrame(b) {
  b.rArm.getWorldPosition(_bf.r); b.lArm.getWorldPosition(_bf.l);
  _bf.X.copy(_bf.r).sub(_bf.l).normalize();                              // vers SA droite
  b.hips.getWorldQuaternion(_ik.w); _bf.Y.set(0, 1, 0).applyQuaternion(_ik.w);
  _bf.Y.addScaledVector(_bf.X, -_bf.Y.dot(_bf.X)).normalize();
  _bf.Z.crossVectors(_bf.Y, _bf.X).normalize();                          // vers l'avant (son regard)
}
function bfAnchors(b) {
  b.head.getWorldPosition(_bf.anc.head); _bf.anc.sh.copy(_bf.r).add(_bf.l).multiplyScalar(0.5); b.hips.getWorldPosition(_bf.anc.hips);
  { b.head.getWorldQuaternion(_ik.w);                                     // repère de la TÊTE : les zones du visage (joue, nez, oreille…) suivent la tête quand elle tourne ou penche
    (_bf.hX || (_bf.hX = new THREE.Vector3())).set(-1, 0, 0).applyQuaternion(_ik.w);
    (_bf.hY || (_bf.hY = new THREE.Vector3())).set(0, 1, 0).applyQuaternion(_ik.w);
    (_bf.hZ || (_bf.hZ = new THREE.Vector3())).set(0, 0, 1).applyQuaternion(_ik.w); }
  if (b.rFoot) rawOf(b.rFoot).getWorldPosition(_bf.anc.chvD);                 // cheville droite (pour l'attraper)
  if (b.rFoot && b.rToes && b.rLowLeg) {                                      // PLANTE du pied droit : point et normale tirés de l'ORIENTATION RÉELLE de l'os du pied (vecteurs locaux mesurés une fois debout — sans supposer ses axes)
    const kn = rawOf(b.rLowLeg).getWorldPosition(_bf.tmp), to = rawOf(b.rToes).getWorldPosition(_bf.anc.plD);
    const fq = b.rFoot.getWorldQuaternion(_bf.fq || (_bf.fq = new THREE.Quaternion()));
    if (!FOOTLOC.r && kn.y - _bf.anc.chvD.y > 0.97 * kn.distanceTo(_bf.anc.chvD)) {   // debout, tibia vertical : la plante regarde le sol (-Y)
      const td = new THREE.Vector3().copy(to).sub(_bf.anc.chvD).normalize(), sd = new THREE.Vector3(0, -1, 0).addScaledVector(td, td.y).normalize(), iq = fq.clone().invert();
      FOOTLOC.r = { t: td.applyQuaternion(iq), s: sd.applyQuaternion(iq) }; }
    if (FOOTLOC.r) _bf.soleN.copy(FOOTLOC.r.s).applyQuaternion(fq);
    else { const fd = _bf.sc.copy(to).sub(_bf.anc.chvD).normalize(), sh = kn.sub(_bf.anc.chvD).negate().normalize(); _bf.soleN.copy(sh).addScaledVector(fd, -sh.dot(fd)).normalize(); }
    _bf.anc.plD.lerp(_bf.anc.chvD, 0.5); _bf.anc.dosD.copy(_bf.anc.plD).addScaledVector(_bf.soleN, -0.03); _bf.anc.plD.addScaledVector(_bf.soleN, 0.045); }   // plD : milieu de la voûte, sous le pied ; dosD : le dessus du pied (où l'autre main le tient)
  if (b.rUpLeg && b.rLowLeg && b.lUpLeg && b.lLowLeg) {                       // INTÉRIEUR DE LA CUISSE droite, à mi-hauteur : point et direction tirés des deux os de cuisse (la face interne regarde l'autre cuisse)
    const rh = rawOf(b.rUpLeg).getWorldPosition(new THREE.Vector3()), rk = rawOf(b.rLowLeg).getWorldPosition(new THREE.Vector3());
    const lm = rawOf(b.lUpLeg).getWorldPosition(new THREE.Vector3()).lerp(rawOf(b.lLowLeg).getWorldPosition(new THREE.Vector3()), 0.55);
    _bf.anc.cuD.copy(rh).lerp(rk, 0.55); const ax = rk.sub(rh).normalize();
    _bf.cuN.copy(lm).sub(_bf.anc.cuD); _bf.cuN.addScaledVector(ax, -_bf.cuN.dot(ax)).normalize();
    _bf.anc.cuD.addScaledVector(_bf.cuN, 0.075); }
  if (b.rLowLeg && b.rFoot && b.rUpLeg) {                                     // MOLLET droit : mi-mollet, face arrière-externe (direction tirée des os : vers la cuisse quand le genou est plié, + vers l'extérieur)
    const kn = rawOf(b.rLowLeg).getWorldPosition(new THREE.Vector3()), an = rawOf(b.rFoot).getWorldPosition(new THREE.Vector3()), hp = rawOf(b.rUpLeg).getWorldPosition(new THREE.Vector3());
    _bf.anc.mlD.copy(kn).lerp(an, 0.35); const ax = an.sub(kn).normalize();
    _bf.mlN.copy(hp).sub(_bf.anc.mlD); _bf.mlN.addScaledVector(ax, -_bf.mlN.dot(ax)).normalize();
    const lat = _bf.X.clone().addScaledVector(ax, -_bf.X.dot(ax)).normalize(); _bf.mlN.addScaledVector(lat, 0.8).normalize();
    _bf.anc.mlD.addScaledVector(_bf.mlN, 0.055); }
  if (b.lLowArm && b.lHand) { rawOf(b.lLowArm).getWorldPosition(_bf.anc.poigL); _bf.anc.cdL.copy(_bf.anc.poigL); rawOf(b.lHand).getWorldPosition(_bf.anc.mainL);   // cdL : le coude gauche (articulation)      // ancres sur le bras gauche lui-même, dans l'espace AFFICHÉ (le rig diverge de 1-3 cm : paume enfoncée, vu)
    _bf.anc.avbL.copy(_bf.anc.poigL).lerp(_bf.anc.mainL, 0.55); _bf.anc.poigL.copy(_bf.anc.mainL);
    const M0 = b.hand && b.hand.l && b.hand.l.Middle && b.hand.l.Middle[0]; if (M0) rawOf(M0).getWorldPosition(_bf.anc.mainL); }
}
function applyLib(def, gt, w, b) {
  if (!b.rArm || !b.lArm || !b.head || !b.hips) return;
  rig.updateMatrixWorld(true);
  bfFrame(b);
  legPlaceApply(def, gt, w, b);
  if ((def.legPlace || def.legs || def.ground) && !window.__noHU) try { vrm.humanoid.update(); } catch (_) {}                                // les ancres de membre (plante, mollet, cheville…) se lisent sur le squelette AFFICHÉ : on lui recopie d'abord la pose de cette image (jambe posée par l'IK comprise) — sinon la plante était lue 32 cm SOUS le sol, avant que la jambe soit placée
  bfAnchors(b);
  for (const [hk, side, up, lo, hand, pk] of [['r', 1, b.rArm, b.rLowArm, b.rHand, 'rPole'], ['l', -1, b.lArm, b.lLowArm, b.lHand, 'lPole']]) {
    const keys = def[hk]; if (!keys) continue;
    const tg0 = libKey(keys, gt, side, def.osc || null, gt, def.blend).clone();
    if (def.eat && def.prop && def.prop.h === hk) eatAdjust(def, gt, tg0);   // aliment : correction mesurée à l'image précédente (l'aliment arrive AU CONTACT de la bouche, au millimètre)
    if (def.circ) {                                             // circumduction : circ [axe A, axe B, rayon (m), fréquence]
      const ax = [_bf.X, _bf.Y, _bf.Z], cc = def.circ, sd = (cc[0] === 0 ? side : 1), sd2 = (cc[1] === 0 ? side : 1);
      tg0.addScaledVector(ax[cc[0]], cc[2] * Math.sin(gt * cc[3]) * sd).addScaledVector(ax[cc[1]], cc[2] * Math.cos(gt * cc[3]) * sd2);
    }
    const W0 = def.touchWin ? def.touchWin[0] : 0.45, W1 = def.touchWin ? def.touchWin[1] : def.dur - 0.85, Wr = def.touchWin ? 0.1 : 0.45;
    const tsw = def.touch && (!def.touchHand || def.touchHand === hk || def.touchHand === 'lr') && SURF.ok && !window.__noSurfHand ? Math.max(0, Math.min(1, (gt - W0) / Wr)) * Math.max(0, Math.min(1, (W1 - gt) / Wr)) : 0;   // seul la main TOUCHEUSE a le pipeline de contact (le bras qui se présente n'essaie pas de se toucher lui-même)   // toucher : la paume se pose sur la peau à l'arrivée, la quitte au départ
    let tgREF = null, zref = null;
    if (tsw > 0.01) {                                                          // UNE SEULE cible pour le bras : le vrai point de peau de la zone (pas une approximation que la paume devrait rattraper ensuite)
      surfUpdate(); const zo = _bf.zo[hk] || (_bf.zo[hk] = { point: new THREE.Vector3(), normal: new THREE.Vector3() });
      const zkey = def.touchZone || def.name || 'touch', ZL = SLOCK[hk];
      // zref : le point de zone PUR (ancre d'auteur + décalage), indépendant du temps du geste — PAS la clé de bras en cours de fondu
      // (vu : pendant l'approche, la clé passait devant le sein, le verrou s'y posait, et la « joue » restait sur le sein)
      const to = def.touchOut, hz = def.touchAnchor === 'head' && _bf.hX;
      zref = new THREE.Vector3().copy(_bf.anc[def.touchAnchor] || _bf.anc.sh);
      if (def.touchAnchor === 'plD') zref.addScaledVector(_bf.soleN, 0.01);
      else if (def.touchAnchor === 'cuD') zref.addScaledVector(_bf.cuN, 0.01);
      else if (def.touchAnchor === 'mlD') zref.addScaledVector(_bf.mlN, 0.01);
      else if (to) zref.addScaledVector(hz ? _bf.hX : _bf.X, to[0] * side).addScaledVector(hz ? _bf.hY : _bf.Y, to[1]).addScaledVector(hz ? _bf.hZ : _bf.Z, to[2]);
      if (window.__zsDbg && def._zsT0 !== def) { def._zsT0 = def;                   // diagnostic : où tombe le point de zone d'auteur (dedans ? quelle peau ?)
        const zq = {}, ex = def.touchXB ? 3 : (hk === 'l' ? 1 : 2), dz = surfSigned(zref, ex, zq, 0.25), a = _bf.anc[def.touchAnchor] || _bf.anc.sh;
        window.__zsDbg.push({ hk, zone: def.touchZone, auteur_mm: dz == null ? null : Math.round(dz * 1000), zref: zref.toArray(), anc: a.toArray(), side, X: (hz ? _bf.hX : _bf.X).toArray(), Y: (hz ? _bf.hY : _bf.Y).toArray(), Z: (hz ? _bf.hZ : _bf.Z).toArray() }); }
      let found;
      const glide = def.touchGlide;                                           // caresse/frottement : l'ancre GLISSE sur la peau (jamais de verrou — il tuerait le mouvement)
      if (!glide && ZL && ZL.key === zkey && ZL.ref && ZL.ref.distanceTo(zref) < 0.14) { lockPoint(ZL, zo); found = true; }   // l'ancre est posée ET toujours près de la référence : le bras vise LE MÊME point de peau qu'elle
      else {
        const seed = _bf.tg2.copy(zref);
        if (glide && def.circ) {
          const cc = def.circ, amp = Math.max(0, Math.min(1, (tsw - 0.55) * 2.8));   // on POSE d'abord, on caresse ensuite (le raccord d'arrivée retournait la paume, vu)
          if (/^(avbL|poigL|mainL|cdL)$/.test(def.touchAnchor)) {                // membre fin : la caresse LONGE l'avant-bras (un cercle en ferait le tour : paume qui tournoie, vu)
            _bf.pl.copy(_bf.anc.poigL).sub(_bf.anc.avbL).normalize();
            seed.addScaledVector(_bf.pl, cc[2] * 1.3 * (Math.sin(gt * cc[3]) - 0.55) * amp);   // course décalée vers le coude : au bout de course elle montait sur la MAIN (ancre perpendiculaire, vu)
          } else { const ax = [_bf.X, _bf.Y, _bf.Z], sd = (cc[0] === 0 ? side : 1), sd2 = (cc[1] === 0 ? side : 1);
            seed.addScaledVector(ax[cc[0]], cc[2] * Math.sin(gt * cc[3]) * sd * amp).addScaledVector(ax[cc[1]], cc[2] * Math.cos(gt * cc[3]) * sd2 * amp); } }
        if (def.touchAnchor === 'plD') tgREF = _bf.soleN.clone();
        else if (def.touchAnchor === 'cuD') tgREF = _bf.cuN.clone();
        else if (def.touchAnchor === 'mlD') tgREF = _bf.mlN.clone();
        else if (def.touchExt) tgREF = new THREE.Vector3().addScaledVector(_bf.X, def.touchExt[0] * side).addScaledVector(_bf.Y, def.touchExt[1]).addScaledVector(_bf.Z, def.touchExt[2]).normalize();   // direction d'extérieur d'AUTEUR (dessus du pied : vers le haut)
        else if (/^(avbL|poigL|mainL|chvD|cdL)$/.test(def.touchAnchor)) tgREF = new THREE.Vector3().copy(zref).sub(_bf.anc.hips).normalize();   // ancre MOBILE (membre qui bouge) : l'extérieur = loin du tronc, pas un axe du corps figé (vu : caresse posée sur la face interne de l'avant-bras)
        else tgREF = to ? new THREE.Vector3().addScaledVector(hz ? _bf.hX : _bf.X, to[0] * side).addScaledVector(hz ? _bf.hY : _bf.Y, to[1]).addScaledVector(hz ? _bf.hZ : _bf.Z, to[2]).normalize() : null;
        found = surfClosest(seed, def.touchXB ? 3 : (hk === 'l' ? 1 : 2), zo, 0.18, tgREF) !== null;   // requête depuis le point de zone PUR (+ le cercle de la caresse), 18 cm au plus
      }
      if (found) {                                                             // la cible d'IK intègre le décalage paume-poignet ; elle s'impose au rythme du toucher (l'approche garde sa courbe)
        const mw = Math.max(0, Math.min(1, (gt - 0.45) / 0.45));
        if (def.touchTip) tg0.lerp(_bf.tg2.copy(zo.point).addScaledVector(zo.normal, 0.14), mw);
        else { surfAimWrist(b, hk, hand, zo, _bf.tg2); tg0.lerp(_bf.tg2, mw); }
      }
    }
    const tg = pushOut(tg0, def.noPush || tsw > 0.5 || (def.eat && EAT.w > 0.05) ? -1 : 0.032);
    if (window.__eatDbg) (window.__tgDbg = window.__tgDbg || {})[hk] = tg.clone();
    const pp = def[pk] || [1, -0.7, -0.3];
    _bf.pl.set(0, 0, 0).addScaledVector(_bf.X, pp[0] * side).addScaledVector(_bf.Y, pp[1]).addScaledVector(_bf.Z, pp[2]);
    { // rythme scapulo-huméral : au-delà de ~35° d'élévation, l'omoplate pivote et l'épaule monte (≈ 1/3 du mouvement), comme chez un humain
      const shb = hk === 'r' ? b.rSh : b.lSh;
      if (shb) { up.getWorldPosition(_bf.tmp); const dv = _bf.sc.copy(tg).sub(_bf.tmp); const el = Math.acos(Math.max(-1, Math.min(1, -dv.normalize().dot(_bf.Y))));   // 0 bras le long du corps, π bras à la verticale
        const lift = Math.min(0.22, Math.max(0, el - 1.2) * (window.__shk ?? 0.12)) * w; shb.rotation.z += (hk === 'r' ? -1 : 1) * lift; shb.updateMatrixWorld(true); }
    }
    { // La main ne passe pas à travers sa propre épaule : en chemin (hors contact), une cible à moins de 19 cm de l'articulation est écartée vers l'avant.
      // Mesuré : en allant aux lèvres, la cible frôlait l'épaule à 12 cm, coude replié à fond, et le bras basculait de 130° d'une image à l'autre.
      up.getWorldPosition(_bf.tmp); const rv = _bf.sc.copy(tg).sub(_bf.tmp), dl = rv.length(), rmin = 0.19;
      if (def.touch && dl < rmin && tsw < 0.999) { const k = (1 - dl / rmin) * (1 - tsw);   // seulement quand elle va se toucher (pas pour les pompes, mains au sol près des épaules : mesuré, le corps s'enfonçait de 61 mm)
        rv.multiplyScalar((1 - k) / Math.max(dl, 1e-4)).addScaledVector(_bf.Z, 0.9 * k).addScaledVector(_bf.X, -0.25 * side * k).addScaledVector(_bf.Y, -0.2 * k).normalize();
        tg.copy(_bf.tmp).addScaledVector(rv, dl + (rmin - dl) * (1 - tsw)); } }
    armIK(up, lo, hand, tg, _bf.pl, w);
    let tw = def[hk + 'Twist']; const wr = def[hk + 'Wrist'];
    if (Array.isArray(tw)) { const [ta, tb, tf] = keyLerp(tw, gt); tw = ta + (tb - ta) * tf; }
    if (hand && (tw || wr)) {            // rotation du poignet (twist) et pliage (wrist : [tourner, plier, incliner])
      const W = window['__w' + hk] || wr || [0, 0, 0];
      // pronation/supination = rotation de l'avant-bras (radius autour du cubitus) : ~65 % sur l'avant-bras, le reste sur la main
      const clp = (v, a, c) => Math.max(a, Math.min(c, v));
      const twAll = clp((tw || 0) * (window.__twm ? 1 : side) * (window.__tws ?? 1) + W[0] * side, -1.6, 1.6);
      const dev = clp(W[1] * side, -0.5, 0.5), fl = clp(W[2], -1.35, 1.2);   // déviation radiale/cubitale, flexion/extension
      const fa = twAll * 0.65 * w;
      if (lo && fa) lo.rotateX(fa);
      hand.rotation.set(twAll * 0.35 * w, dev * w, fl * w);
    }
    if (SURF.xb) SURF.xb[hk] = tsw > 0 && !!def.touchXB;
    if (typeof STANDOFF !== 'undefined') { let so = 0; const K = def.standoff; if (K && tsw > 0) { so = K[K.length - 1][1]; for (let i = 0; i < K.length - 1; i++) if (gt <= K[i + 1][0]) { const a = K[i], c = K[i + 1], u = Math.max(0, Math.min(1, (gt - a[0]) / (c[0] - a[0]))); so = a[1] + (c[1] - a[1]) * u * u; break; } if (gt < K[0][0]) so = K[0][1]; } STANDOFF[hk] = so; STANDOFF[hk + 'F'] = !!(K && tsw > 0); }   // u² : la paume accélère jusqu'au choc
    if (tsw > 0) { SURFREQ[hk] = { up, lo, hand, w: tsw * tsw * (3 - 2 * tsw) * w, pole: _bf.pl.clone(), tip: def.touchTip, key: def.touchZone || def.name || 'touch', tg: (def.eat && def.eat.kind === 'pinceT' && def.eat.h === hk && EAT.pT && EAT.w > 0.01) ? EAT.pT.clone() : (def.tetonLive && typeof TETON !== 'undefined' && TETON.mesh && TETON.tips) ? (() => { const M = TETON.mesh, v = M.getVertexPosition(TETON.tips[hk === 'l' ? 0 : 1], new THREE.Vector3()).applyMatrix4(M.matrixWorld); return v; })() : (_bf.zo[hk] && _bf.zo[hk].point.clone()) || tg0.clone(), pref: tgREF, ref: zref, glide: def.touchGlide, sty: def.touchStyle, fdir: def.touchFdir ? new THREE.Vector3().addScaledVector(_bf.X, def.touchFdir[0] * side).addScaledVector(_bf.Y, def.touchFdir[1]).addScaledVector(_bf.Z, def.touchFdir[2]).normalize() : null }; TOUCHW[hk] = tsw;
      if (tsw > 0.9 && def.touchZone && !TOUCH_STYLES[def.touchStyle]?.impact && _bf.zo[hk] && typeof tlSelfFeel === 'function') {   // ressenti CONTINU : vitesse réelle du point de contact sur la peau
        const zp = _bf.zo[hk].point, kp = '_zp' + hk, kv = '_v' + hk, dts = Math.max(1e-3, _simDt || 0.016);
        const vi = def[kp] ? Math.min(60, zp.distanceTo(def[kp]) / dts * 100) : 0; (def[kp] || (def[kp] = new THREE.Vector3())).copy(zp);
        def[kv] = (def[kv] || 0) + (vi - (def[kv] || 0)) * Math.min(1, dts * 6);
        const cc = (typeof CONTACT !== 'undefined' && !window.__feelIntent) ? CONTACT[hk].c : 1;   // ce que sa main TOUCHE VRAIMENT (14a, mesuré à l'image précédente)
        if (cc > 0.05) tlSelfFeel(def.touchZone, def.touchStyle, (def.touchForce ?? (TOUCH_STYLES[def.touchStyle] || {}).force ?? 0.2) * cc, def[kv], dts, side); }
      else if (tsw < 0.5) def['_zp' + hk] = null;
      if (tsw < 0.1) def._felt = 0;
      if (tsw > 0.9 && !def._felt) { def._felt = 1; lastTouch = { zone: def.touchZone, style: def.touchStyle, t: Date.now(), ...def.sense }; if (typeof sensLearn === 'function') sensLearn(def.touchZone, def.touchStyle, def.sense); }   // le ressenti naît quand le toucher S'ACCOMPLIT (à chaque fois, pas à la création du geste)
      if (def.impactAt && typeof CONTACT !== 'undefined') def['_hs' + hk] = CONTACT[hk].vArr || 0;   // vitesse d'arrivée de sa main, mesurée sur la main AFFICHÉE (15)
      if (def.impactAt && gt < def.impactAt - 0.3) { def['imp' + hk] = 0; def._claque = null; }   // nouveau passage du geste (les defs sont en cache) : réarmer le choc
      /* LE CHOC A LIEU QUAND LA PAUME TOUCHE VRAIMENT (contact mesuré par la pose sur la peau, 14a), pas à une heure fixe : une main qui manque
         ne fait rien ressentir ni bouger ; une main qui arrive fait ressentir un choc proportionné à sa vitesse réelle. */
      if (def.impactAt && !def['imp' + hk] && gt >= def.impactAt - 0.1) {
        const pk = typeof CONTACT !== 'undefined' ? CONTACT[hk].peau : 0, pc = pk == null ? 0 : Math.max(0, Math.min(1, (0.025 - pk) / 0.015)), vh = def['_hs' + hk] || 0;   // paume à ≤ 1 cm de la peau = touchée
        if (pc > 0.3 || gt > def.impactAt + 0.25) { def['imp' + hk] = 1;
          if (pc > 0.3 && def.touchZone && !window.__noClaqueSens) {
            const fk_ = performance.now() < (window.__fortUntil || 0) ? 1.45 : 1, F = Math.min(fk_ > 1 ? 1.3 : 1, (def.impactForce || 0.8) * fk_ * Math.min(1, vh / 1.0));   // (8 déc., audit) « fessée forte » / « gifle-toi fort » : coup plus fort (avant : identique au normal)   // la force qu'elle a donnée au geste — si la main arrive vraiment en frappant (≥ 1 m/s mesuré) ; une main qui arrive doucement ne fait qu'un contact
            def._claque = { v: +vh.toFixed(2), contact: +pc.toFixed(2), F: +F.toFixed(2), t: +gt.toFixed(2) };
            if (typeof tlSelfFeel === 'function') tlSelfFeel(def.touchZone, def.touchStyle, F, vh * 100, 0.15, side);   // ses sens → douleur/plaisir → ce qu'elle en apprend
            if (typeof MARQ !== 'undefined') (MARQ.att || (MARQ.att = {}))[hk] = F;   // la marque de sa main, posée après la pose finale de la main (15)
            const pat = /fesse/.test(def.touchZone) ? (hk === 'l' ? /^LeftButtock/ : /^RightButtock/) : /poitrine|soussein/.test(def.touchZone) ? (hk === 'l' ? /^LeftBreast/ : /^RightBreast/) : null;
            if (pat && _bf.zo[hk]) { const dir = _bf.zo[hk].normal.clone().negate(); IMPACT.q.push({ pat, v: dir.multiplyScalar(0.9 * F) }); } }   // l'onde dans la chair : à la force RÉELLE du choc
          else def._claque = { rate: 1, v: +vh.toFixed(2), contact: +pc.toFixed(2) }; } }
      if (!window.__nosup && /soussein|poitrine/.test(def.touchZone || '') && /porter|pose|masse/.test(def.touchStyle || '')) SUPPORT[hk] = tsw * (TOUCH_STYLES[def.touchStyle] ? Math.min(1, TOUCH_STYLES[def.touchStyle].force * 2.4) : 0.5); }   // tg : le point VISÉ (la zone), pas « la peau la plus proche »   // demande gardée : posée APRÈS la physique des chairs (la peau bouge encore : poitrine, tête…)
  }
  if (def.legFollow && gt > def.legFollow.a && b.rUpLeg && b.rLowLeg && b.rFoot) {     // CHAÎNE FERMÉE : la cheville tenue SUIT la main qui la porte
    const LF = def.legFollow, hand2 = LF.hk === 'l' ? b.lHand : b.rHand;
    const lw = Math.min(1, (gt - LF.a) / 0.7) * w;
    _bf.tg2.copy(hand2.getWorldPosition(_bf.pl)); _bf.tg2.y -= 0.03;          // la prise : cheville ~3 cm sous le centre de la main (offset ANATOMIQUE fixe — le capturer était piégé : main rig et main affichée divergent de 60 cm en accroupi profond, vu)
    // IK ANALYTIQUE sagittale (l'IK par quaternions se faisait broyer par les limites articulaires : flexion encodée en lacet+roulis, vu)
    const H = b.rUpLeg.getWorldPosition(_bf.pl), v = _bf.tg2.sub(H);
    if (!def._legL) { const g2 = b.rLowLeg.getWorldPosition(new THREE.Vector3()); def._legL = [H.distanceTo(g2), g2.distanceTo(b.rFoot.getWorldPosition(new THREE.Vector3()))]; }
    const L1 = def._legL[0], L2 = def._legL[1];
    const vf = v.dot(_bf.Z), vu = v.dot(_bf.Y), vl = v.dot(_bf.X);
    const d2d = Math.max(0.15, Math.min(Math.hypot(vf, vu), L1 + L2 - 0.01));
    const phi = Math.atan2(vf, -vu);                                          // élévation depuis la verticale basse
    const kneeIn = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + L2 * L2 - d2d * d2d) / (2 * L1 * L2))));
    const alpha = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d2d * d2d - L2 * L2) / (2 * L1 * d2d))));
    const hipX = -(phi + alpha), kneeX = Math.PI - kneeIn;                    // conventions sondées : cuisse avant = x négatif, genou plie = x positif
    b.rUpLeg.rotation.x += (hipX - b.rUpLeg.rotation.x) * lw;
    b.rUpLeg.rotation.z += (Math.atan2(vl, d2d) * 0.8 - b.rUpLeg.rotation.z) * lw;
    b.rLowLeg.rotation.x += (kneeX - b.rLowLeg.rotation.x) * lw;
    b.rFoot.rotation.x += (0.45 - b.rFoot.rotation.x) * lw;                   // pied détendu, pointe un peu tombante
  }
}


// Fessier actif pendant certains gestes (twerk) : chaque fesse rebondit de haut en bas avec la bascule du bassin,
// en léger décalage gauche/droite pour qu'elles se rencontrent. def.butt = [rebond, fréquence, décalage, phase].
const _bb = {}, _bbS = {}; let WING = 1.5;   // amplitude du battement des fesses (part de la forme « écartées »)
const _gm = { m: null, o: -1, c: -1, t: -1 };
/* Les formes « écartées / serrées » avaient des bords francs : poussée au-delà de 1 (twerk, flexion profonde), la limite entre peau qui bouge et peau fixe
   devenait une arête verticale sur chaque fesse (mesuré : visible dès que la forme est seule en cause, contact et correctifs coupés). Lissage du CHAMP DE
   DÉPLACEMENT (moyenne des voisins, sommets soudés aux coutures) : la forme au repos est inchangée (poids 0), aucune taille ne change ; seul le passage
   devient progressif. GLU_LISSE.n passes, sillon compris (le garder figé laissait une marche au bord de la bande de contact, vérifié en rendu). */
const GLU_LISSE = { n: 24, fait: false };
function gluteLisser(m) {
  const n = window.__gmlisse ?? GLU_LISSE.n, dic = m.morphTargetDictionary || {}; if (GLU_LISSE.fait || !(n > 0) || !('glute_open' in dic)) return; GLU_LISSE.fait = true;
  const io = dic.glute_open, ic = 'glute_close' in dic ? dic.glute_close : -1;
  const g = m.geometry, P = g.attributes.position, I = g.index, C = g.attributes.aPack, N = P.count; if (!I) return;
  const key = new Map(), rep = new Int32Array(N); for (let i = 0; i < N; i++) { const k = P.getX(i).toFixed(5) + ',' + P.getY(i).toFixed(5) + ',' + P.getZ(i).toFixed(5); let r = key.get(k); if (r === undefined) key.set(k, r = i); rep[i] = r; }
  const nb = new Map(), A = I.array; const lie = (a, b) => { a = rep[a]; b = rep[b]; if (a === b) return; let L = nb.get(a); if (!L) nb.set(a, L = new Set()); L.add(b); };
  for (let t = 0; t < A.length; t += 3) for (let k = 0; k < 3; k++) { lie(A[t + k], A[t + (k + 1) % 3]); lie(A[t + (k + 1) % 3], A[t + k]); }
  for (const idx of [io, ic]) { if (idx < 0) continue; const M = g.morphAttributes.position[idx]; if (!M) continue;
    let D = new Float32Array(N * 3); for (let i = 0; i < N; i++) { D[3 * i] = M.getX(i); D[3 * i + 1] = M.getY(i); D[3 * i + 2] = M.getZ(i); }
    const act = []; for (const [r, L] of nb) { let z = Math.abs(D[3 * r]) + Math.abs(D[3 * r + 1]) + Math.abs(D[3 * r + 2]); for (const j of L) z += Math.abs(D[3 * j]) + Math.abs(D[3 * j + 1]) + Math.abs(D[3 * j + 2]); if (z > 1e-6) act.push(r); }   // zone de la forme et son bord
    for (let d = 0, f = act; d < Math.ceil(n / 2); d++) { const vu = new Set(act), nf = []; for (const r of f) for (const j of nb.get(r) || []) if (!vu.has(j)) { vu.add(j); nf.push(j); act.push(j); } f = nf; }   // la zone s'élargit autant que le lissage peut s'étaler
    const fixe = (r) => (window.__gmfixe ?? 0) && C && Math.abs(C.getW(r)) > 0.6;
    for (let it = 0; it < n; it++) { const E = D.slice();
      for (const r of act) { if (fixe(r)) continue; const L = nb.get(r); let sx = 0, sy = 0, sz = 0; for (const j of L) { sx += D[3 * j]; sy += D[3 * j + 1]; sz += D[3 * j + 2]; } const k = 1 / L.size;
        E[3 * r] = 0.5 * D[3 * r] + 0.5 * sx * k; E[3 * r + 1] = 0.5 * D[3 * r + 1] + 0.5 * sy * k; E[3 * r + 2] = 0.5 * D[3 * r + 2] + 0.5 * sz * k; }
      D = E; }
    // bas et milieu du sillon : la forme ne doit pas écarter la ligne du pli sous y 0,26 (le cœur profond, protégé, ne la suit pas et resterait en aileron ; en vrai aussi, seul le haut bâille, le bas reste fermé)
    for (let i = 0; i < N; i++) { const r = rep[i], y = P.getY(r), ax = Math.abs(P.getX(r));
      const gy = Math.min(1, Math.max(0, (y - 0.16) / 0.10)), gx = Math.min(1, Math.max(0, (ax - 0.05) / 0.05));   // bords DOUX en y et en x (un bord dur à |x| = 0,07 laissait une marche verticale)
      const fb = P.getZ(r) < -0.02 ? gy + (1 - gy) * gx : 1;
      M.setXYZ(i, D[3 * r] * fb, D[3 * r + 1] * fb, D[3 * r + 2] * fb); }
    M.needsUpdate = true; }
  // CORRECTIF DE POSE « pli du bas » (PSD, pratique standard) : en flexion profonde le skinning écrase le bas du pli qui saille en bourrelet
  // (mesuré : présent même avec toute la chair et les formes coupées). Cette forme le replie vers l'avant du corps (14 mm au plus, comparé en rendu : 8 laissait du bourrelet, 16 reste sans distorsion), en fondu
  // sur ~5 cm, nulle exactement dans les zones de la liste (zoneListeJS) : rien n'y est modelé, la chair alentour se range, c'est tout.
  try {
    const A = window.__plibasA ?? 0.014, D2 = new Float32Array(N * 3);
    key.forEach((r) => { const x = P.getX(r), y = P.getY(r), z = P.getZ(r);
      if (Math.abs(x) > 0.11 || y < 0.04 || y > 0.26 || z > -0.03 || z < -0.30) return;
      const gy = Math.exp(-(((y - 0.13) / 0.055) ** 2)), gx = Math.exp(-((x / 0.055) ** 2)), zl = typeof zoneListeJS === 'function' ? zoneListeJS(x, y, z) : 0;
      const k = gy * gx * (1 - zl); if (k < 0.02) return;
      D2[3 * r + 2] = A * k; D2[3 * r + 1] = -0.25 * A * k; });
    const MT = new THREE.BufferAttribute(new Float32Array(N * 3), 3);
    for (let i = 0; i < N; i++) { const r = rep[i]; MT.setXYZ(i, D2[3 * r], D2[3 * r + 1], D2[3 * r + 2]); }
    g.morphAttributes.position.push(MT);
    if (g.morphAttributes.normal) g.morphAttributes.normal.push(new THREE.BufferAttribute(new Float32Array(N * 3), 3));   // la géométrie a des normales de morph : chaque forme doit avoir la sienne (nulle ici)
    const dic2 = m.morphTargetDictionary, inf = m.morphTargetInfluences;
    dic2.pli_bas = g.morphAttributes.position.length - 1; inf.push(0); _gm.t = dic2.pli_bas;
  } catch (e) { console.warn('correctif pli du bas', e); }
  try { g.dispose(); } catch (_) {}   // texture des formes déjà envoyée à la carte graphique : elle sera refaite avec les déplacements lissés
}
function gluteMorph(open, close) {          // formes sculptées « fesses écartées / serrées »
  if (_gm.m === null) { _gm.m = false; vrm.scene.traverse((o) => { if (o.isMesh && o.morphTargetDictionary && 'glute_open' in o.morphTargetDictionary) { _gm.m = o; _gm.o = o.morphTargetDictionary.glute_open; _gm.c = o.morphTargetDictionary.glute_close; } }); if (_gm.m) try { gluteLisser(_gm.m); } catch (e) { console.warn('lissage forme fessier', e); } }
  if (!_gm.m) return; const k = window.__gmorph ?? 1; open *= k; close *= k; _gm.m.morphTargetInfluences[_gm.o] = open; if (_gm.c >= 0) _gm.m.morphTargetInfluences[_gm.c] = close;
}
/* Écart naturel des fesses selon la posture. Le skinning SERRE le sillon quand la hanche fléchit (parois écrasées l'une contre l'autre, mesuré),
   alors qu'en vrai la flexion étire le grand fessier et les fesses s'écartent. La forme « écartées » compense, d'autant plus que la flexion est profonde,
   et un plafond empêche qu'une posture ou une danse ouvre le sillon jusqu'au fond (profondeur maxi du sillon : 62,6 ± 10,4 mm, Turk J Surg 2025). */
const GLU = { b: 0.2, cap0: 0.55, cap1: 1.9, sculpt: 1.0 };   // au-delà de 1 (amplitude sculptée) la forme se déforme en arêtes : mesuré, plafond strict
const _gss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/* Ouverture en V calculée dans le shader (19c), en mètres par côté : complète la forme sculptée plafonnée à 1, là où le skinning écrase le sillon (flexion profonde).
   Plafond : 15 mm par côté, soit 30 mm d'écart en plus entre les parois — au plus la moitié de la profondeur moyenne maxi du sillon (62,6 mm) : le fond ne se découvre jamais. */
// Réactivé plus ample à la demande d'Aman (écart jugé trop discret) maintenant que l'ombre peinte du sillon est retirée (c'est elle qui faisait la bande sombre).
// Plafond 20 mm par côté : 40 mm d'écart en plus, sous la profondeur moyenne maxi du sillon (62,6 mm). Réglables : window.__ouvk, __ouvaile, __ouvmax.
const OUV = { k: 0.016, f0: 0.40, max: 0.020, aile: 0.008 };
function ouvBase(fx) { return (window.__ouvk ?? OUV.k) * _gss(OUV.f0, 1, fx); }
function ouvPose(v) { if (typeof MORPHO !== 'undefined') MORPHO.ouv = Math.min(window.__ouvmax ?? OUV.max, Math.max(0, v)); }
function gluteBase(fx, fa) { return 0.35 * fx + (window.__gb ?? GLU.b) * _gss(0.55, 1, fx) + 0.25 * fa; }
function gluteMax(fx) { return Math.min(window.__gsculpt ?? GLU.sculpt, (window.__gcap0 ?? GLU.cap0) + (window.__gcap1 ?? GLU.cap1) * fx); }
function buttBounce() {
  if (!vrm) return;
  let fx = 0, fa = 0; for (const j of jig) if (j.butt) { fx = Math.max(fx, j.mf || 0); fa = Math.max(fa, j.ma || 0); }     // cuisses fléchies : les fesses s'ouvrent d'elles-mêmes
  if (_gm.m && _gm.t >= 0) _gm.m.morphTargetInfluences[_gm.t] = _gss(0.45, 0.95, fx) * (window.__plibas ?? 1);   // flexion profonde : le pli du bas se range (correctif de pose)
  const base = Math.min(gluteBase(fx, fa), gluteMax(fx));
  const d = gst && gst.lib && gst.lib.butt; if (!d) { gluteMorph(base, 0); ouvPose(ouvBase(fx)); return; }
  const t = gst.t, e = Math.max(0, Math.min(1, t / 0.6, (gst.dur - t) / 0.6)), w = e * e * (3 - 2 * e);
  const [up, fr, alt, ph, clap] = d;
  const th = t * fr + (ph || 0), sk = th + 0.45 * Math.sin(th);          // onde asymétrique : la fesse monte d'un coup sec et retombe plus lentement (poids de la chair)
  const acc = 0.8 + 0.2 * Math.sin(th / 4);                              // accents : un temps fort tous les quatre battements, pas un métronome
  for (const [n, sg] of [['LeftButtock', 1], ['RightButtock', -1]]) {
    const bo = _bb[n] || (_bb[n] = vrm.scene.getObjectByName(n)); if (!bo) continue;
    const a = (up * Math.sin(sk) + sg * alt * Math.sin(sk + 1.2)) * acc;
    const c = Math.pow(Math.max(0, Math.sin(th + 2.4)), 4);              // claquement : les deux fesses se rejoignent d'un coup sec…
    const rb = Math.pow(Math.max(0, Math.sin(th + 2.4 - 0.9)), 2);       // …puis rebondissent en s'écartant (l'onde repart vers l'extérieur)
    bo.rotateX(-a * w); const wing = Math.sin(th + 2.4), op = Math.max(0, -wing), cl = Math.pow(Math.max(0, wing), 3);   // battement d'ailes : ouverture ample, fermeture sèche l'une contre l'autre
    bo.rotateZ(-sg * (clap || 0) * 0.3 * rb * acc * w);
    // choc du claquement : au moment du contact, une impulsion part dans la chair — le ressort la fait onduler puis s'éteindre tout seul,
    // comme une vraie onde de choc (c'est ce qui manquait pour que le « clap » ne soit pas qu'une rotation)
    const st = _bbS[n] || (_bbS[n] = { was: 0 });
    if (c > 0.85 && st.was <= 0.85 && clap) { const j = jig.find((x) => x.bone === bo); if (j) { j.vel.x += -sg * 0.22 * acc * w; j.vel.y += 0.10 * acc * w; } }
    st.was = c;
    if (sg > 0) { const wing = Math.sin(th + 2.4); const cl_ = Math.pow(Math.max(0, wing), 3) * acc * w; gluteMorph(Math.min(gluteMax(fx), (base + WING * Math.max(0, -wing)) * acc * w + base * (1 - w)), cl_); ouvPose((ouvBase(fx) + (window.__ouvaile ?? OUV.aile) * Math.max(0, -wing) * acc * w) * (1 - 0.85 * Math.min(1, cl_))); }   // serré : l'ouverture se referme presque (le ressort la fait claquer)   // battement d'ailes : ouverture ample, fermeture sèche
    bo.scale.x *= 1 - 0.05 * c * w; bo.scale.y *= 1 + 0.03 * c * w;      // au contact, la chair se comprime légèrement puis reprend sa forme
  }
}

/* ── Limites articulaires humaines : quel que soit le geste, une articulation ne peut pas vriller au-delà du possible ──
   Rotation de l'os décomposée par rapport au repos en « torsion » (autour de l'axe de l'os) et « bascule » (le reste) ;
   chacune est bornée. Une cuisse ou un tibia ne peut plus faire un tour sur lui-même. */
const ROM = { LeftUpLeg: [0.75, 2.6], RightUpLeg: [0.75, 2.6], LeftLeg: [0.4, 2.7], RightLeg: [0.4, 2.7], LeftFoot: [0.5, 1.3], RightFoot: [0.5, 1.3] };
const romB = []; let romHits = 0;
const _rq = new THREE.Quaternion(), _rt = new THREE.Quaternion(), _rs = new THREE.Quaternion(), _rv = new THREE.Vector3();
function romSetup(root) {
  romB.length = 0;
  for (const n in ROM) {
    const bo = root.getObjectByName(n); if (!bo) continue;
    const ch = bo.children.filter((x) => x.isBone).sort((a, c) => c.position.length() - a.position.length())[0];   // l'os qui prolonge le membre (pas la fesse, rattachée à 0)
    if (!ch || ch.position.length() < 1e-4) continue;
    romB.push({ foot: /Foot$/.test(n), prev: null, bo, rest: bo.quaternion.clone(), restInv: bo.quaternion.clone().invert(), axis: ch.position.clone().normalize(), tw: ROM[n][0], sw: ROM[n][1] });
  }
}
function romApply(dt) {
  if (window.__norom) return;
  for (const r of romB) {
    if (!r.foot) continue;                                                // bornes d'angles retirées : elles faussaient les flexions profondes (squat, à genoux)
    _rq.copy(r.restInv).multiply(r.bo.quaternion);                     // rotation depuis le repos
    if (_rq.w < 0) _rq.set(-_rq.x, -_rq.y, -_rq.z, -_rq.w);            // chemin le plus court
    const d = _rq.x * r.axis.x + _rq.y * r.axis.y + _rq.z * r.axis.z;
    _rt.set(r.axis.x * d, r.axis.y * d, r.axis.z * d, _rq.w);
    if (_rt.lengthSq() < 1e-9) _rt.identity(); else _rt.normalize();
    _rs.copy(_rq).multiply(_rt.clone().invert());                         // bascule = rotation sans la torsion
    let hit = false;
    let ta = 2 * Math.acos(Math.min(1, Math.abs(_rt.w)));
    if (ta > r.tw) { const k = r.tw / ta; _rt.copy(new THREE.Quaternion().slerp(_rt, k)); hit = true; }
    if (_rs.w < 0) _rs.set(-_rs.x, -_rs.y, -_rs.z, -_rs.w);
    const sa = 2 * Math.acos(Math.min(1, _rs.w));
    if (sa > r.sw) { _rs.copy(new THREE.Quaternion().slerp(_rs, r.sw / sa)); hit = true; }
    if (r.foot) {                                                         // un pied ne pivote pas instantanément (défauts de capture lissés)
      if (r.prev && dt > 0) { const a = r.prev.angleTo(r.bo.quaternion), mx = 12 * Math.min(dt, 0.1); if (a > mx) { r.bo.quaternion.copy(r.prev).rotateTowards(r.bo.quaternion, mx); romHits++; } }
      (r.prev || (r.prev = new THREE.Quaternion())).copy(r.bo.quaternion);
    }
  }
}
/* ── Mouvement secondaire : poitrine et fessier suivent l'inertie du corps (ressort amorti), sans jamais exagérer ── */
// Sein : ressort amorti regle sur les DEUX conditions mesurees (Scurr, bonnet D, sans soutien, par rapport au buste) :
// course 15,2 +/- 4,2 cm, marche 4,2 +/- 1,0 cm. L'ancien ressort (raideur 125 = 1,8 Hz, amortissement 0,25) etait en resonance avec
// la cadence de marche (1,8 pas/s) : 9,8 cm en marchant. Frequence propre mesuree sur un sein (lache puis libre) : 5 Hz pour 317 g,
// amortissement 0,20 ; un sein plus lourd oscille plus lentement. Balayage 1,8 a 5 Hz : 3,5 Hz (raideur 484) donne le meilleur accord
// avec les deux mesures a la fois -> marche 4,7 cm, course 13,2 cm, 62 % de vertical, aucune butee.
const JIG_DEF = [   // os, raideur, amortissement, limite (m), gain
  ['LeftBreast', 484, 8.8, 0.140, 2.6], ['RightBreast', 484, 8.8, 0.140, 2.6],   // 3,5 Hz, amortissement 0,20 (valeur mesuree)
  ['LeftButtock', 165, 7.2, 0.070, 2.1], ['RightButtock', 165, 7.2, 0.070, 2.1],   // chair plus souple : l'onde se propage et s'amortit, au lieu d'un petit tremblement sec
];
const jig = [];
const _jw = new THREE.Vector3(), _jv = new THREE.Vector3(), _ja = new THREE.Vector3(), _jq = new THREE.Quaternion(), _jd = new THREE.Vector3(), _jn = new THREE.Vector3(), _jr = new THREE.Quaternion();
function jigSetup(root) {
  jig.length = 0;
  for (const [n, k, c, lim, g] of JIG_DEF) {
    const bone = root.getObjectByName(n);
    if (!bone || !bone.parent) continue;
    const child = bone.children.find((x) => x.isBone);
    const len = child ? Math.max(0.05, child.position.length()) : 0.1;
    jig.push({ bone, rest: bone.quaternion.clone(), len, k, c, lim, g, prev: null, pv: new THREE.Vector3(), off: new THREE.Vector3(), vel: new THREE.Vector3(),
      dir: new THREE.Vector3(0, 1, 0).applyQuaternion(bone.quaternion).normalize(),
      sag: /Breast/.test(n) ? 0.05 : 0.022, g0: null, sagOff: new THREE.Vector3(), butt: /Buttock/.test(n), S: /^Left/.test(n) ? 'L' : 'R', sg: /^Left/.test(n) ? 1 : -1, mf: 0, ma: 0 });
  }
}
const _js2 = new THREE.Vector3();
function jigUpdate(dt) {
  if (!jig.length || dt <= 0) return;
  let spdSum = 0, spdN = 0;
  for (const j of jig) {
    j.bone.quaternion.copy(j.rest);
    j.bone.updateWorldMatrix(true, false);
    j.bone.getWorldPosition(_jw);
    if (!j.prev) { j.prev = _jw.clone(); continue; }
    _jv.copy(_jw).sub(j.prev).divideScalar(dt);           // vitesse du point d'attache
    _ja.copy(_jv).sub(j.pv).divideScalar(dt);             // accélération
    j.prev.copy(_jw); j.pv.copy(_jv);
    spdSum += _jv.length(); spdN++;                        // énergie du mouvement, mesurée sur le corps lui-même
    if (_ja.length() > 60) _ja.setLength(60);             // téléportation (changement de pose brutal) : on ignore le choc
    j.bone.parent.getWorldQuaternion(_jq).invert();
    // Gravité selon la posture : poitrine et fesses « tombent » vers le bas réel (penchée, à quatre pattes, allongée, bras levés)
    _jn.set(0, -1, 0).applyQuaternion(_jq);
    if (!j.g0) j.g0 = _jn.clone();                         // première image : debout, forme de référence
    _jn.sub(j.g0); _jn.addScaledVector(j.dir, -_jn.dot(j.dir));
    j.sagOff.lerp(_jn.multiplyScalar(j.sag * 0.5), Math.min(1, dt * 6));
    for (let qi = IMPACT.q.length - 1; qi >= 0; qi--) { const im = IMPACT.q[qi];
      if (im.pat.test(j.bone.name)) { j.vel.add(_js2.copy(im.v).applyQuaternion(_jq)); IMPACT.q.splice(qi, 1); } }   // le choc entre dans la chair (impulsion locale)
    let sup = 0;                                                             // la main qui PORTE : chair soulevée, rebond amorti (mesuré : un sein soutenu remonte de ~1 cm et ne ballotte plus)
    if (/Breast/.test(j.bone.name)) { sup = SUPPORT[j.bone.name.startsWith('Left') ? 'l' : 'r'] || 0;
      if (sup > 0.02) { _js2.set(0, 1, 0).applyQuaternion(_jq); j.sagOff.multiplyScalar(1 - 0.75 * sup).addScaledVector(_js2, 0.008 * sup); } }
      { const L = window.__seinLift, lf = L ? (L[j.bone.name.startsWith('Left') ? 'l' : 'r'] || 0) : 0; if (!j.lfv) j.lfv = new THREE.Vector3(); const LD = L && L.dir && L.dir[j.bone.name.startsWith('Left') ? 'l' : 'r']; if (LD && lf > 0) _js2.copy(LD).multiplyScalar(0.12 * lf); else _js2.set(0, 1, 0).applyQuaternion(_jq).multiplyScalar(0.12 * lf);   /* (8 déc.) direction voulue (vers sa bouche), même repère que l'offset */ _jn.set(0, 0, 1).applyQuaternion(_jq); _js2.addScaledVector(_jn, 0.03 * Math.min(1, lf)); j.lfv.lerp(_js2, Math.min(1, dt * 4)); j.sagOff.add(j.lfv); }   // cible (non cumulée) : retirée après la pose de l'os   // (8 déc., 14m) elle SOULÈVE volontairement son sein vers sa bouche : la main monte, le sein suit (même ressort)   // ~1,2 cm au bout du sein (bras de levier : l'offset est un angle au pivot)
    _ja.applyQuaternion(_jq).multiplyScalar(-j.g * jigGainMul);   // l'inertie tire dans le sens opposé, dosée selon l'énergie du mouvement
    const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;
    for (let i = 0; i < n; i++) {                         // intégration semi-implicite, stable
      _jw.copy(j.off).sub(j.sagOff);
      const ton = j.butt && typeof MUSC !== 'undefined' && MUSC.pret ? MUSC.ton[j.S] || 0 : 0;   // muscle fessier contracté : la chair au-dessus est plus ferme (raideur et amortissement)
      const st = _jw.length() / j.lim, kk = j.k * (1 + 9 * Math.max(0, st - 0.55) ** 2) * (1 + 1.5 * ton);   // la chair se raidit quand elle s'etire (collagene) : plus de butee seche
      j.vel.addScaledVector(_ja, h).addScaledVector(_jw, -kk * h).addScaledVector(j.vel, -j.c * (1 + 2.5 * sup + 1.8 * Math.max(0, st - 0.8) + 0.8 * ton) * h);
      j.off.addScaledVector(j.vel, h);
    }
    _jw.copy(j.off).sub(j.sagOff); if (_jw.length() > j.lim) { j.off.copy(j.sagOff).add(_jw.setLength(j.lim)); j.vel.multiplyScalar(0.5); }
    _jd.copy(j.dir).multiplyScalar(j.len).add(j.off).normalize();
    _jr.setFromUnitVectors(j.dir, _jd);
    j.bone.quaternion.premultiply(_jr); if (j.lfv) j.sagOff.sub(j.lfv);
    { const EE = window.__seinEtire, e = EE ? EE[j.bone.name.startsWith('Left') ? 'l' : 'r'] || 0 : 0; if (!j.s0) j.s0 = j.bone.scale.clone(); if (e > 0 || j.eE) { j.eE = (j.eE || 0) + (e - (j.eE || 0)) * Math.min(1, dt * 5); if (j.eE < 1e-3 && e === 0) { j.eE = 0; j.bone.scale.copy(j.s0); } else j.bone.scale.set(j.s0.x * (1 - 0.06 * j.eE), j.s0.y * (1 + 0.25 * j.eE), j.s0.z * (1 - 0.06 * j.eE)); } }   // (8 déc.) tissu étiré quand elle tire son téton : s'allonge et s'affine (volume ~conservé), revient au repos
    // Muscle fessier : quand la cuisse fléchit (accroupie, penchée, à quatre pattes), il s'étire — la fesse s'aplatit un peu, s'élargit,
    // et le sillon s'ouvre naturellement ; jambe tendue, elle retrouve son galbe. Transition douce, jamais brusque.
    if (j.butt) {
      const w = (typeof CORR !== 'undefined' && CORR.w && CORR.w[j.S]) || null, G = window.__gm ?? 1;
      j.mf += ((w ? w.f : 0) - j.mf) * Math.min(1, dt * 8); j.ma += ((w ? w.a : 0) - j.ma) * Math.min(1, dt * 8);
      const f = j.mf * G, a = j.ma * G;
      j.bone.scale.set(1 + 0.05 * f, 1 - 0.09 * f, 1 + 0.05 * f);
      j.bone.rotateZ(j.sg * (0.15 * f + 0.06 * a));
      { const FS = window.__fessesSerre || 0; if (FS > 0.01) { j.bone.scale.x *= 1 - 0.035 * FS; j.bone.scale.y *= 1 + 0.04 * FS; j.bone.scale.z *= 1 + 0.02 * FS; j.bone.rotateZ(-j.sg * 0.06 * FS); } }   // (8 déc.) grand fessier contracté (serrage, orgasme : 22d) : la fesse se raffermit, s'arrondit, se resserre vers le sillon
    }
  }
  // au repos, rebond discret ; en plein mouvement vif (danse, course), plus présent — doux dans les deux cas
  if (spdN) { const avg = spdSum / spdN; jigGainMul += (Math.min(1.6, 0.72 + avg * 0.7) - jigGainMul) * Math.min(1, dt * 3); }
}
/* Garde-fou de vitesse des bras pendant un geste : un bras humain ne tourne pas à plus de ~700°/s, une main à ~1200°/s.
   Quand le calcul du bras change brutalement de solution d'une image à l'autre (mesuré : jusqu'à 178° en une image à l'approche des lèvres ou de l'épaule),
   le bras rejoint la nouvelle position à vitesse humaine au lieu de s'y téléporter. Au contact (mouvement lent), ce garde-fou ne fait rien. */
const _arl = { prev: {}, on: false, q: new THREE.Quaternion() };
/* FRAPPE (claque, fessée, tape) : un bras qui frappe va bien plus vite qu'un bras qui se pose. Mesures publiées : coup de poing, épaule jusqu'à
   ~1070 °/s (18,7 rad/s) et coude 651 ± 357 °/s ; lancer, extension du coude ~1530-1630 °/s (27-28 rad/s) ; poignet isolé jusqu'à 50 rad/s.
   À 12,6 rad/s, sa main n'atteignait jamais la joue (7-15 cm au moment du choc, mesuré) ; à ces valeurs, paume sur la joue à ~6 m/s. */
const ARL_FRAPPE = { rArm: 18.7, lArm: 18.7, rLowArm: 24, lLowArm: 24, rHand: 30, lHand: 30 };
function armRateLimit(b, dt, frappe) {
  if (window.__noArmLimit) { _arl.on = false; return false; }
  let mod = false; const lim = frappe ? ARL_FRAPPE : { rArm: 12.6, lArm: 12.6, rLowArm: 12.6, lLowArm: 12.6, rHand: 21, lHand: 21 }, h = Math.min(0.05, Math.max(dt || 0, 1 / 240));
  for (const k in lim) { const bn = b[k]; if (!bn) continue; const p = _arl.prev[k] || (_arl.prev[k] = new THREE.Quaternion());
    if (_arl.on) { const mx = lim[k] * h; if (p.angleTo(bn.quaternion) > mx) { _arl.q.copy(bn.quaternion); bn.quaternion.copy(p).rotateTowards(_arl.q, mx); mod = true; } }
    p.copy(bn.quaternion); }
  _arl.on = true; return mod;
}
function armRateReset() { _arl.on = false; }

