/* ══ ELLE SE LAISSE COUPER LA PAROLE EN APPEL (31 déc., point 4 : les comportements de Nora) ══
   Avant : en appel vidéo, tant qu'elle parlait, le micro était coupé — il devait attendre la fin de sa phrase. Nora, elle, se laisse
   interrompre. Méthode reprise de ce qui se fait (docs LiveKit, Pipecat, micdrop.dev, fish.audio ; code ouvert adewaskar/jarvis vad.ts) :
   - pendant qu'elle parle, un micro à annulation d'écho (getUserMedia echoCancellation) mesure le niveau sonore ;
   - le seuil suit le bruit de la pièce (plancher qui monte lentement, descend vite) : 2,6 fois le plancher, et 2,4 fois plus haut
     pendant qu'elle parle, pour que le reste de sa propre voix ne la coupe pas ;
   - 110 ms de voix : elle BAISSE sa voix (il veut peut-être parler) ; s'il se tait avant 600 ms, c'était un « mm », un « ouais » :
     elle remonte et continue ; 600 ms de voix continue : elle SE TAIT et l'écoute reprend tout de suite ;
   - son cerveau et ses outils savent qu'elle vient d'être coupée : elle ne reprend pas sa phrase.
   Le micro n'est ouvert que pendant qu'elle parle et refermé avant que l'écoute reprenne (deux micros en même temps gênent la
   reconnaissance vocale sur téléphone). Aucun son n'est envoyé nulle part. Interrupteur : localStorage aiko.coupe = '0'. */
const COUPE = { on: (() => { try { return localStorage.getItem('aiko.coupe') !== '0'; } catch (_) { return true; } })(),
  st: null, ac: null, an: null, buf: null, ouvre: false, refus: 0, plancher: 0.006, debut: 0, calme: 0, baisse: false, vol: 1, n: 0, baisses: 0, mm: 0, rms: 0, der: 0, err: '' };
/* le jugement, séparé du micro pour pouvoir être essayé : rend 'baisse', 'remonte', 'coupe' ou '' */
function coupeJuge(rms, parle, now) {
  COUPE.rms = rms; COUPE.plancher += (rms - COUPE.plancher) * (rms < COUPE.plancher ? 0.02 : 0.0008);
  if (!parle) { COUPE.debut = 0; COUPE.calme = 0; if (COUPE.baisse) { COUPE.baisse = false; return 'remonte'; } return ''; }
  const seuil = Math.max(0.012, COUPE.plancher * 2.6) * 2.4;
  if (rms > seuil) { COUPE.calme = 0; if (!COUPE.debut) COUPE.debut = now; const d = now - COUPE.debut;
    if (d >= 600) { COUPE.debut = 0; COUPE.baisse = false; COUPE.n++; COUPE.der = now; return 'coupe'; }
    if (d >= 110 && !COUPE.baisse) { COUPE.baisse = true; COUPE.baisses++; return 'baisse'; } return ''; }
  if (rms < seuil * 0.6) { if (!COUPE.calme) COUPE.calme = now; if (now - COUPE.calme >= 250) { COUPE.debut = 0; if (COUPE.baisse) { COUPE.baisse = false; COUPE.mm++; return 'remonte'; } } }
  return '';
}
async function coupeOuvrir() {
  if (COUPE.st || COUPE.ouvre || Date.now() - COUPE.refus < 60000) return false; COUPE.ouvre = true;
  try { const st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    const AC = window.AudioContext || window.webkitAudioContext; COUPE.ac = COUPE.ac || new AC(); try { await COUPE.ac.resume(); } catch (_) {}
    const src = COUPE.ac.createMediaStreamSource(st), an = COUPE.ac.createAnalyser(); an.fftSize = 1024; src.connect(an);
    COUPE.st = st; COUPE.src = src; COUPE.an = an; COUPE.buf = new Float32Array(an.fftSize); COUPE.err = ''; return true;
  } catch (e) { COUPE.err = String((e && e.name) || e); COUPE.refus = Date.now(); return false; } finally { COUPE.ouvre = false; }
}
function coupeFermer() { try { COUPE.src && COUPE.src.disconnect(); } catch (_) {} try { COUPE.st && COUPE.st.getTracks().forEach((t) => t.stop()); } catch (_) {} COUPE.st = null; COUPE.src = null; COUPE.an = null; COUPE.debut = 0; COUPE.calme = 0; }
function coupeNiveau() { if (!COUPE.an) return 0; COUPE.an.getFloatTimeDomainData(COUPE.buf); let s = 0; for (let i = 0; i < COUPE.buf.length; i++) s += COUPE.buf[i] * COUPE.buf[i]; return Math.sqrt(s / COUPE.buf.length); }
function coupeVoix(bas) { try { if (bas) { if (player.volume > 0.3) COUPE.vol = player.volume; player.volume = 0.25; } else player.volume = COUPE.vol || 1; } catch (_) {} }
function coupeTic() {
  try {
    if (COUPE.essaiMic) return;                                             // banc d'essai seulement : le micro est tenu ouvert à la main
    const actif = COUPE.on && VISIO.on && VISIO.mode === 'mains-libres' && navigator.mediaDevices && navigator.mediaDevices.getUserMedia;
    if (!actif || !mouthOn) { if (COUPE.st) coupeFermer(); if (COUPE.baisse) { COUPE.baisse = false; coupeVoix(false); } return; }
    if (!COUPE.st) { coupeOuvrir(); return; }
    const a = coupeJuge(coupeNiveau(), true, performance.now());
    if (a === 'baisse') coupeVoix(true);
    else if (a === 'remonte') coupeVoix(false);
    else if (a === 'coupe') { coupeVoix(false); window.__coupeDer = Date.now(); try { stopSpeech(); } catch (_) {} coupeFermer(); try { visioEtat('Je t\'écoute…'); } catch (_) {} try { VISIO.relance = Date.now() - 450; } catch (_) {} }
  } catch (_) {}
}
try { setInterval(coupeTic, 50); } catch (_) {}
{ const _bmC = brainMessages;
  brainMessages = function (text) { const m = _bmC(text); try { if (VISIO.on && window.__coupeDer && Date.now() - window.__coupeDer < 20000 && m && m[0]) m[0] = Object.assign({}, m[0], { content: m[0].content + '\n\nIl vient de te couper la parole pendant que tu parlais : ne reprends pas ta phrase, ne t\'en plains pas, réponds à ce qu\'il dit maintenant.' }); } catch (_) {} return m; }; }
{ const _rlQ = reflexeLocal; reflexeLocal = function (t) {
    try { const n = String(t || '').trim().toLowerCase().replace(/\s*[?.!]+$/, '');
      if (/^(je peux te couper|tu te laisses couper|est[- ]ce que je peux te couper( la parole)?|ton [ée]coute en appel)$/.test(n))
        return COUPE.on ? 'Oui, en appel vidéo mains libres : si tu parles pendant que je parle, je baisse la voix tout de suite, et si tu continues plus d\'une demi-seconde, je me tais et je t\'écoute. Un simple « mm » ne me coupe pas.'
          + ' Depuis l\'ouverture de la page : coupée ' + COUPE.n + ' fois, voix baissée ' + COUPE.baisses + ' fois, dont ' + COUPE.mm + ' simple' + (COUPE.mm > 1 ? 's' : '') + ' acquiescement' + (COUPE.mm > 1 ? 's' : '') + '.' + (COUPE.err ? ' Dernier refus du micro : ' + COUPE.err + '.' : '')
          : 'C\'est coupé dans mes réglages (aiko.coupe).'; } catch (_) {}
    return _rlQ.apply(this, arguments);
  }; }
window.__coupe = { COUPE, juge: coupeJuge, ouvrir: coupeOuvrir, fermer: coupeFermer, niveau: coupeNiveau,
  essai(seq) { const s = { plancher: COUPE.plancher, debut: COUPE.debut, calme: COUPE.calme, baisse: COUPE.baisse, n: COUPE.n, baisses: COUPE.baisses, mm: COUPE.mm, der: COUPE.der }; COUPE.plancher = 0.006; COUPE.debut = 0; COUPE.calme = 0; COUPE.baisse = false;
    const out = []; let t = 1000; for (const [rms, ms, parle] of seq) { for (let k = 0; k < ms; k += 50) { const a = coupeJuge(rms, parle !== false, t); if (a) out.push(a + '@' + (t - 1000)); t += 50; } } Object.assign(COUPE, s); return out; } };

/* (1er janv. 2027) le plafond de son sourire se règle dans la conversation, sans bouton */
{ const _rlS2 = reflexeLocal; reflexeLocal = function (t) {
    try { const n = String(t || '').trim().toLowerCase().replace(/\s*[?.!]+$/, '');
      if (/^(sourire d'avant|ton sourire d'avant|remets ton sourire d'avant|grand sourire)$/.test(n)) { SOURIRE_PLAFOND.v = 1; try { localStorage.setItem('aiko.sourireMax', '1'); } catch (_) {} return 'C\'est remis : mon sourire n\'a plus de plafond, comme avant. « sourire doux » pour revenir au sourire retenu.'; }
      if (/^(sourire doux|ton sourire doux|sourire retenu)$/.test(n)) { SOURIRE_PLAFOND.v = 0.5; try { localStorage.setItem('aiko.sourireMax', '0.5'); } catch (_) {} return 'Sourire retenu : il ne dépasse plus la moitié de sa course, pour ne plus tirer mes lèvres en V. « sourire d\'avant » pour l\'enlever.'; } } catch (_) {}
    return _rlS2.apply(this, arguments);
  }; }

/* (1er janv. 2027, point 5) « teste ton moteur » : elle mesure SON PROPRE modèle de langage sur CET appareil et donne les chiffres —
   quel modèle, sur carte graphique (WebGPU) ou sur processeur, le délai avant le premier mot, la vitesse, et deux vraies réponses.
   C'est la seule façon de savoir ce que vaut son modèle fort sur le téléphone d'Aman : aucun banc d'essai ne le remplace. */
const MOTEUR_ESSAI = { enCours: false };
async function moteurEssai() {
  if (MOTEUR_ESSAI.enCours) return; MOTEUR_ESSAI.enCours = true;
  const dit = (t) => { try { addLog('ai', t); } catch (_) {} };
  try {
    let carte = 'pas de WebGPU'; try { if (navigator.gpu) { const a = await navigator.gpu.requestAdapter(); carte = a ? 'WebGPU disponible' + (a.info && (a.info.vendor || a.info.architecture) ? ' (' + [a.info.vendor, a.info.architecture].filter(Boolean).join(' ') + ')' : '') : 'WebGPU présent mais sans carte utilisable'; } } catch (_) { carte = 'WebGPU en erreur'; }
    const memo = navigator.deviceMemory ? navigator.deviceMemory + ' Go annoncés' : 'mémoire non annoncée';
    if (!proprePret()) { dit('Je charge mon moteur avant de le mesurer (' + propreChoix().poids + '). Appareil : ' + carte + ', ' + memo + '.'); try { propreCharger(true); } catch (_) {}
      const t0 = Date.now(); while (!proprePret() && Date.now() - t0 < 900000) { await new Promise((r) => setTimeout(r, 1500)); if (PROPRE.etat === 'erreur' || PROPRE.etat === 'echec') break; }
      if (!proprePret()) { dit('Mon moteur ne s\'est pas chargé sur cet appareil' + (PROPRE.err ? ' : ' + String(PROPRE.err).slice(0, 160) : '') + '. Appareil : ' + carte + ', ' + memo + '.'); return; } }
    const c = PROPRE.cfg || propreChoix(), R = [];
    for (const q of ['Dis-moi bonjour en une phrase.', 'Je suis fatigué ce soir et j\'ai envie de parler un peu. Réponds-moi en deux phrases.']) {
      const t0 = performance.now(); let t1 = 0, txt = '';
      try { const r = await propreGenerer([{ role: 'system', content: personaCourt() }, { role: 'user', content: q }], { maxTokens: 70, onText: (x) => { if (!t1) t1 = performance.now(); txt = x.text; } }); txt = r.text || txt; } catch (e) { txt = '(échec : ' + String((e && e.message) || e).slice(0, 80) + ')'; }
      const fin = performance.now(), mots = txt.split(/\s+/).filter(Boolean).length; R.push({ q, txt: txt.slice(0, 220), premier: t1 ? (t1 - t0) / 1000 : 0, total: (fin - t0) / 1000, vit: t1 && fin > t1 ? mots / ((fin - t1) / 1000) : 0 }); }
    const f = (x) => x.toFixed(1).replace('.', ',');
    const ligne = 'Mesure de mon moteur — ' + c.taille + ' (' + String(c.modele).split('/').pop() + '), sur ' + (c.device === 'webgpu' ? 'carte graphique' : 'processeur') + ' ' + (c.dtype || '') + '. Appareil : ' + carte + ', ' + memo + '. '
      + R.map((r, i) => 'Essai ' + (i + 1) + ' : premier mot en ' + f(r.premier) + ' s, ' + f(r.vit) + ' mots par seconde, ' + f(r.total) + ' s en tout → « ' + r.txt + ' »').join(' ');
    try { localStorage.setItem('aiko.propre.mesure', JSON.stringify({ at: Date.now(), ligne })); } catch (_) {}
    dit(ligne);
  } catch (e) { dit('La mesure n\'a pas abouti : ' + String((e && e.message) || e).slice(0, 140) + '.'); }
  finally { MOTEUR_ESSAI.enCours = false; }
}
{ const _rlM = reflexeLocal; reflexeLocal = function (t) {
    try { const n = String(t || '').trim().toLowerCase().replace(/\s*[?.!]+$/, '');
      if (/^(?:ton moteur|moteur) fort sur (?:le )?processeur$/.test(n)) { if (MOTEUR_ESSAI.enCours) return 'Une mesure est en cours : attends qu\'elle finisse.';   // pour juger ses réponses là où il n'y a pas de carte graphique : lent, mais c'est bien le modèle fort qui parle
        try { localStorage.setItem('aiko.propre.taille', 'fort'); propreOublier(); window.__propreSansGpu = true; window.__propreCfg = Object.assign({}, PROPRE_MODELES.fort, { device: 'wasm', dtype: 'q8' }); } catch (_) {}
        moteurEssai(); return 'Je charge mon moteur fort sur le processeur, sans carte graphique (≈ 1,7 Go). Ce sera lent : c\'est pour juger ses réponses, pas sa vitesse. Je te donne la ligne à la fin.'; }
      const mt = n.match(/^(?:ton moteur|prends ton moteur|passe (?:au|sur le|sur ton) moteur|moteur) (petit|fort|tr[èe]s fort|auto)$/);
      if (mt) { if (MOTEUR_ESSAI.enCours) return 'Une mesure est en cours : attends qu\'elle finisse.'; const v = /tr/.test(mt[1]) ? 'tresfort' : mt[1];
        try { localStorage.setItem('aiko.propre.taille', v); window.__propreCfg = null; window.__propreSansGpu = false; propreOublier(); } catch (_) {}
        moteurEssai(); return 'Je passe sur mon moteur ' + mt[1] + ' : je le charge (' + propreChoix().poids + '), puis je le mesure sur cet appareil et je te donne la ligne. S\'il ne tient pas ici, je te le dis.'; }
      if (/^(teste|mesure|essaie) ton (propre )?(moteur|mod[èe]le|cerveau de langage)$/.test(n)) { if (MOTEUR_ESSAI.enCours) return 'La mesure est en cours.'; moteurEssai(); return 'Je mesure mon propre moteur sur cet appareil : le modèle, la carte graphique ou non, le temps avant le premier mot, la vitesse, et deux vraies réponses. Je te donne la ligne dès que c\'est fini.'; } } catch (_) {}
    return _rlM.apply(this, arguments);
  }; }
