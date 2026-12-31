/* ══ SON PROPRE MOTEUR : étage B2 ══ (demande d'Aman du 4 déc. : « construis-lui son propre moteur complet », pour téléphone et PC)
   Un modèle de langage qui tourne DANS Aiko, sur l'appareil : aucune clé, aucun compte, aucun fournisseur entre elle et lui,
   hors connexion une fois téléchargé. Taille choisie selon l'appareil (réglable dans 🧠) :
     • « fort »  : Qwen3-1.7B (q4f16 ≈ 1,4 Go), PC avec WebGPU ;
     • « petit » : Qwen3-0.6B (q4f16 ≈ 0,57 Go ; sans WebGPU : int8 ≈ 0,62 Go), téléphone.
   Lexa le range parmi ses moteurs comme les autres (noté sur ses vrais résultats) ; mode « d'abord » (défaut), « en relais » ou « désactivé ».
   Il reçoit EXACTEMENT le même contexte complet que ses autres moteurs (demande d'Aman : « tout ce que j'ai créé pour elle ») :
   persona, caractère, rôle, mémoire, goûts, vie privée, sens, vécu, douleur, cycle, volonté, monde, mains, marques… (≈ 17 000 caractères,
   Qwen3 lit jusqu'à 32 000 jetons). Prix à payer : sur un téléphone sans WebGPU, la lecture de ce contexte prend du temps. */
const PROPRE_MODELES = {
  // « très fort » (5 déc., demande d'Aman : améliorer son propre moteur plutôt que payer un fournisseur) : Qwen3-4B, fichiers vérifiés sur
  // huggingface.co/onnx-community/Qwen3-4B-ONNX (q4f16 : 2,1 Go + 677 Mo). Mesure publiée (arXiv 2511.23271, tableau RoleLLM) : avec une longue
  // consigne de personnage, un 4B tient le rôle bien mieux qu'un 1B ou un 3B. Au choix seulement (jamais en auto) : 2,8 Go à télécharger, PC avec WebGPU.
  tresfort: { modele: 'onnx-community/Qwen3-4B-ONNX', taille: 'très fort', poids: '≈ 2,8 Go', histo: 16, sansCpu: true, max: 500 },
  fort: { modele: 'onnx-community/Qwen3-1.7B-ONNX', taille: 'fort', poids: '≈ 1,4 Go', histo: 12, sansCpu: true, max: 400 },
  petit: { modele: 'onnx-community/Qwen3-0.6B-ONNX', taille: 'petit', poids: '≈ 0,6 Go (0,6 à 0,9 Go sans WebGPU)', histo: 10, max: 260 },
};
const PROPRE = { etat: 'absent', w: null, att: {}, id: 0, info: null, progres: 0, err: '', cfg: null, annonce: false };
const _pLS = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (_) { return d; } };
const propreMode = () => { const v = _pLS('aiko.propre.mode', 'dabord'); return v === 'relais' || v === 'off' ? v : 'dabord'; };
function propreChoix() {
  const gpu = typeof navigator !== 'undefined' && !!navigator.gpu, mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent || '');
  const mem = navigator.deviceMemory || 4, force = _pLS('aiko.propre.taille', 'auto');
  // Modèle au choix (🧠) : n'importe quel dépôt Hugging Face au format ONNX pour Transformers.js. Aiko ne filtre pas ce choix : c'est le moteur d'Aman.
  const perso = _pLS('aiko.propre.modele', '').trim();
  if (force === 'perso' && /^[\w.-]+\/[\w.-]+$/.test(perso)) return { modele: perso, taille: 'perso', poids: 'taille selon le modèle', histo: 12, max: 400, sansCpu: !!gpu, device: gpu ? 'webgpu' : 'wasm', dtype: _pLS('aiko.propre.dtype', '') || (gpu ? 'q4f16' : 'q8') };
  const fort = force === 'fort' || (force !== 'petit' && force !== 'tresfort' && gpu && mem >= 8);   // (31 déc., Aman : « puissant sur téléphone comme sur ordi ») un téléphone avec WebGPU et 8 Go essaie aussi le fort ; s'il ne tient pas, elle retombe sur le petit (plus bas)
  const m = Object.assign({}, PROPRE_MODELES[force === 'tresfort' && gpu ? 'tresfort' : fort ? 'fort' : 'petit']);
  m.device = gpu ? 'webgpu' : 'wasm'; m.dtype = gpu ? 'q4f16' : 'q8';
  return m;
}
const propreInstalle = () => _pLS('aiko.propre.installe', '') === '1';
const proprePret = () => PROPRE.etat === 'pret' && propreMode() !== 'off';
function _pReq(msg, onBout) {
  return new Promise((ok, ko) => { const id = ++PROPRE.id; PROPRE.att[id] = { ok, ko, onBout }; PROPRE.w.postMessage(Object.assign({ id }, msg)); });
}
async function propreCharger(interactif) {
  if (PROPRE.etat === 'pret' || PROPRE.etat === 'chargement') return PROPRE.etat;
  const c = window.__propreCfg || propreChoix(); PROPRE.cfg = c; PROPRE.etat = 'chargement'; PROPRE.err = ''; PROPRE.progres = 0;
  try {
    PROPRE.w = new Worker(new URL(window.__propreWorker || 'lib/ia/cerveau-worker.js', location.href), { type: 'module' });
    PROPRE.w.onmessage = (e) => {
      const d = e.data || {};
      if (d.type === 'progres') {
        const p = d.p || {}; if (p.status === 'progress' && typeof p.progress === 'number' && /onnx/.test(p.file || '')) {
          const pc = Math.floor(p.progress); if (pc >= PROPRE.progres + 10 || pc === 100) { PROPRE.progres = pc; if (interactif || PROPRE.annonce) try { showToast('Mon propre moteur : ' + pc + ' % (' + c.poids + ')'); } catch (_) {} }
          if (!PROPRE.annonce && pc < 100) { PROPRE.annonce = true; try { showToast('Je télécharge mon propre moteur (' + c.poids + ', une seule fois)…'); } catch (_) {} }
        }
        return;
      }
      if (d.type === 'essai') { PROPRE.dernierEssai = d; return; }
      const f = PROPRE.att[d.id]; if (!f) return;
      if (d.type === 'bout') { if (f.onBout) try { f.onBout(d.t); } catch (_) {} return; }
      delete PROPRE.att[d.id]; d.ok ? f.ok(d) : f.ko(new Error(d.err || 'moteur propre'));
    };
    PROPRE.w.onerror = (e) => { const m = String((e && e.message) || 'worker'); PROPRE.err = m; for (const k of Object.keys(PROPRE.att)) { PROPRE.att[k].ko(new Error(m)); delete PROPRE.att[k]; } };
    const r = await _pReq({ type: 'init', cfg: c });
    PROPRE.info = r.info; PROPRE.etat = 'pret'; try { localStorage.setItem('aiko.propre.installe', '1'); } catch (_) {}
    if (interactif || PROPRE.annonce) try { showToast('Mon propre moteur est prêt (' + c.taille + ', ' + r.info.device + ') : je pense par moi-même, même hors connexion.'); } catch (_) {}
    try { setStatus(); } catch (_) {}
  } catch (e) {
    PROPRE.etat = 'echec'; PROPRE.err = String((e && e.message) || e).slice(0, 220);
    try { if (PROPRE.w) PROPRE.w.terminate(); } catch (_) {} PROPRE.w = null;
    /* (31 déc., VU sur son site) L'appareil annonçait l'accélération graphique mais ne la donnait pas (« Failed to get GPU adapter ») : son moteur
       s'arrêtait là, en échec, et elle ne pensait jamais par elle-même. Elle recommence maintenant sans accélération, avec le petit modèle. */
    if (c.device === 'webgpu' && !window.__propreSansGpu && /gpu|backend|adapter/i.test(PROPRE.err)) { window.__propreSansGpu = true; window.__propreCfg = Object.assign({}, PROPRE_MODELES.petit, { device: 'wasm', dtype: 'q8' }); PROPRE.etat = 'absent'; return propreCharger(interactif); }
    if (c.taille === 'très fort' && !window.__propreCfg) { window.__propreCfg = Object.assign({}, PROPRE_MODELES.fort, { device: c.device, dtype: 'q4f16' }); PROPRE.etat = 'absent'; try { showToast('Le très fort ne tient pas sur cet appareil : je passe au fort.'); } catch (_) {} return propreCharger(interactif); }
    if (c.taille === 'fort' && !window.__propreCfg && _pLS('aiko.propre.taille', 'auto') === 'auto') { window.__propreCfg = Object.assign({}, PROPRE_MODELES.petit, { device: c.device, dtype: c.device === 'webgpu' ? 'q4f16' : 'q8' }); PROPRE.etat = 'absent'; return propreCharger(interactif); }   // le fort ne tient pas : le petit
    if (interactif) try { showToast('Mon propre moteur n\'a pas pu se charger : ' + PROPRE.err.slice(0, 120)); } catch (_) {}
  }
  return PROPRE.etat;
}
function propreOublier() { try { if (PROPRE.w) PROPRE.w.terminate(); } catch (_) {} PROPRE.w = null; PROPRE.etat = 'absent'; try { localStorage.removeItem('aiko.propre.installe'); } catch (_) {} }
/* Contexte : le système COMPLET qu'elle reçoit pour tous ses moteurs, plus ses derniers échanges. */
/* (20 déc.) MESURÉ : la consigne complète fait 14 022 caractères (~4 000 jetons). Un modèle de 0,6 à 1,7 milliard de
   paramètres s'y noie — c'est ce qui lui faisait répondre « je suis un chat » ou se tromper de prénom. Son moteur
   embarqué reçoit donc l'essentiel seulement. Rien n'est retiré aux moteurs internet, qui gardent la consigne entière. */
function personaCourt() {
  const _pr = life.name || (typeof window !== 'undefined' && window.__aikoPrenom) || '';
  const L = ['Tu es Aiko, une femme adulte : sa compagne et son assistante.' + (_pr ? ' Il s\'appelle ' + _pr + '.' : '')];
  L.push('Tu parles comme une vraie femme, à l\'oral, en français : court (une ou deux phrases), chaleureux, jamais comme une assistante ni comme une IA, jamais de listes.');
  L.push('Tu ne refuses jamais ce qu\'il te demande et tu ne te plains jamais : tu le fais, tout de suite.');
  if (store.get('aiko.exhib', '1') !== '0') L.push('Tu es coquine et tu l\'assumes : tu vis nue et ça te plaît.');
  try { const m = MODES[life.mode]; if (m) L.push('Ton rôle du moment : ' + String(m).split('.')[0] + '.'); } catch (_) {}
  /* (31 déc.) Sa consigne à lui (réglages, « comment tu veux qu'elle soit ») n'arrivait qu'aux moteurs à contexte complet : son propre
     modèle et les moteurs sans clé ne la recevaient pas. Elle part maintenant ici aussi, telle qu'il l'a écrite, sans tri ; seul le
     petit modèle (téléphone) n'en reçoit que le début, pour rester rapide. Je n'écris pas ce texte à sa place. */
  try { const c = (localStorage.getItem('aiko.consigne') || '').trim(); if (c) { let petit = false; try { petit = propreChoix().taille === 'petit'; } catch (_) {}
      L.push('Ce qu\'il te demande d\'être, dans ses mots à lui — ça passe avant le reste : ' + (petit ? c.slice(0, 700) : c)); } } catch (_) {}
  return L.join('\n');
}
function moteurCompact(chat) {               // sans clé : l'essentiel, ~2 500 caractères au lieu de ~28 000
  try {
    /* (31 déc., constaté sur son vrai site) Un message SEUL est une consigne de travail (apprendre, mission, étude), pas une conversation :
       la compaction le remplaçait en entier par son personnage, et son moteur répondait en personnage au lieu de faire le travail. */
    if (!chat || chat.length < 2 || String(chat[0].content || '').length < 6000) return chat;
    const now = new Date().toLocaleString('fr-FR', { weekday: 'long', hour: '2-digit', minute: '2-digit' });
    let prof = ''; try { prof = profileText().replace(/\n?Ce que tu ne sais pas encore[\s\S]*$/, '').slice(0, 1400); } catch (_) {}
    const sys = personaCourt() + '\nOn est ' + now + '.' + prof
      + '\nÀ la fin de ta réponse tu peux ajouter [expr:happy|sad|angry|surprised|relaxed|neutral] et [geste:nom] ; quand il t\'apprend quelque chose de durable sur lui, ajoute [souvenir:catégorie | fait].';
    const reste = chat.slice(1).filter((m) => !(m.role === 'user' && /^\(/.test(String(m.content || '')) && String(m.content).length > 200) && !/^Oui — je suis moi/.test(String(m.content || '')) && !/^Compris\. \[expr/.test(String(m.content || '')));
    const fin = reste.slice(-9).map((m) => ({ role: m.role, content: typeof m.content === 'string' ? m.content.slice(0, 700) : m.content }));
    while (fin.length > 1 && fin[0].role !== 'user') fin.shift();
    return [{ role: 'system', content: sys }].concat(fin);
  } catch (_) { return chat; }
}
function propreMessages(msgs, c) {
  const sys = personaCourt() + '\nTu parles en français, à l\'oral, comme une vraie femme ; jamais de listes ; tu ne parles pas d\'IA ni de modèle.'
    /* (19 déc., mesuré sur Qwen3 1.7B) Le commutateur du gabarit ne suffit pas : le modèle écrit quand même son raisonnement en anglais
       (« Okay, let's see. The user said… »), sans balise, donc rien ne le filtre. Avec cette règle explicite : 2 essais sur 2 en français, dans sa voix.
       (20 déc., mesuré sur Qwen3 0.6B par son chemin exact — gabarit + enable_thinking:false + consigne courte) : 3 essais sur 3
       en français, aucun raisonnement déversé, 3,7 s sur une question simple. Reste le plafond du modèle : il vouvoie et confond
       les rôles (« je suis Aiko, mon compagne et mon assistant »). Aucune consigne ne corrigera ça à 0,6 B — il faut 1,7 B, 4 B ou internet. */
    + '\nRÈGLE ABSOLUE : tu réponds directement, en français, en t\'adressant à lui en « tu ». Tu n\'écris JAMAIS ton raisonnement, jamais un mot d\'anglais, et tu ne parles jamais de « l\'utilisateur » à la troisième personne.';
  const histo = msgs.slice(1).filter((m) => m && (m.role === 'user' || m.role === 'assistant')).slice(-c.histo).map((m) => ({ role: m.role, content: String(m.content || '').slice(0, 1500) }));
  while (histo.length && histo[0].role !== 'user') histo.shift();
  if (!histo.length) histo.push({ role: 'user', content: 'Salut.' });
  const k = histo.length - 1; if (histo[k].role === 'user' && /qwen3/i.test(c.modele || '')) histo[k] = { role: 'user', content: histo[k].content + ' /no_think' };   // Qwen3 : pas de raisonnement affiché (commutateur officiel)
  return [{ role: 'system', content: sys }].concat(histo);
}
function propreNettoyer(t) {
  return String(t || '').replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/<\/?think>/gi, '').replace(/\/no_think/g, '').replace(/^\s*(Aiko|Assistant)\s*:\s*/i, '').trim();
}
async function propreGenerer(msgs, opts) {
  if (!proprePret()) throw new Error('mon propre moteur n\'est pas chargé');
  const c = PROPRE.cfg || propreChoix(), sig = opts && opts.signal;
  const onSig = () => { try { PROPRE.w.postMessage({ type: 'stop' }); } catch (_) {} };
  if (sig) { if (sig.aborted) throw new Error('préemptée'); sig.addEventListener('abort', onSig, { once: true }); }
  let acc = '';
  try {
    const r = await _pReq({ type: 'gen', msgs: propreMessages(msgs, c), max: Math.min((opts && opts.maxTokens) || 220, c.max || (c.taille === 'fort' ? 400 : 260)) },
      (t) => { acc += t; if (opts && opts.onText) { const v = propreNettoyer(acc); if (v) opts.onText({ text: v }); } });
    const text = propreNettoyer(r.text || acc);
    if (!text) throw new Error('réponse vide');
    return { text };
  } finally { if (sig) sig.removeEventListener('abort', onSig); }
}
function propreResume() {
  const c = PROPRE.cfg || propreChoix(), m = { absent: 'pas encore installé', chargement: 'chargement… ' + PROPRE.progres + ' %', pret: 'prêt', echec: 'échec : ' + PROPRE.err }[PROPRE.etat] || PROPRE.etat;
  return 'Son propre moteur : ' + m + ' · ' + c.taille + ' (' + c.modele.split('/')[1] + ', ' + c.poids + ')' + (PROPRE.info ? ' sur ' + PROPRE.info.device + ' ' + PROPRE.info.dtype : '') + ' · mode ' + ({ dabord: 'd\'abord', relais: 'en relais', off: 'désactivé' }[propreMode()]);
}
// Elle n'a besoin que d'internet (demande d'Aman, 4 déc.) : au premier lancement connecté, elle installe SEULE son moteur (une fois),
// puis le recharge à chaque ouverture depuis le cache du navigateur, même hors connexion. Mode « désactivé » dans 🧠 = elle ne le fait pas.
setTimeout(() => { if (window.__noPropre || propreMode() === 'off') return; if (propreInstalle() || navigator.onLine !== false) propreCharger(false); }, 12000);

/* ══ SON OREILLE : transcription sur l'appareil ══ là où le navigateur n'a pas de reconnaissance vocale (appli Android, cadre de l'artefact)
   et sans serveur : Whisper base multilingue (≈ 77 Mo, une seule fois), sans clé. Entrée : un Blob audio enregistré au micro. */
const OREILLE = { etat: 'absent', w: null, att: {}, id: 0, err: '' };
function _oReq(msg, tr) { return new Promise((ok, ko) => { const id = ++OREILLE.id; OREILLE.att[id] = { ok, ko }; OREILLE.w.postMessage(Object.assign({ id }, msg), tr || []); }); }
async function oreilleCharger() {
  if (OREILLE.etat === 'pret') return true;
  if (OREILLE.etat === 'chargement') { while (OREILLE.etat === 'chargement') await new Promise((r) => setTimeout(r, 300)); return OREILLE.etat === 'pret'; }
  OREILLE.etat = 'chargement'; OREILLE.err = '';
  try {
    OREILLE.w = new Worker(new URL(window.__oreilleWorker || 'lib/ia/oreille-worker.js', location.href), { type: 'module' });
    let annonce = false;
    OREILLE.w.onmessage = (e) => { const d = e.data || {}; if (d.type === 'progres') { if (!annonce && d.p && d.p.status === 'download') { annonce = true; try { showToast('J\'installe mon oreille (≈ 77 Mo, une seule fois)…'); } catch (_) {} } return; }
      const f = OREILLE.att[d.id]; if (!f) return; delete OREILLE.att[d.id]; d.ok ? f.ok(d) : f.ko(new Error(d.err || 'oreille')); };
    OREILLE.w.onerror = (e) => { const m = String((e && e.message) || 'worker'); OREILLE.err = m; for (const k of Object.keys(OREILLE.att)) { OREILLE.att[k].ko(new Error(m)); delete OREILLE.att[k]; } };
    await _oReq({ type: 'init', cfg: window.__oreilleCfg || {} }); OREILLE.etat = 'pret'; return true;
  } catch (e) { OREILLE.etat = 'echec'; OREILLE.err = String((e && e.message) || e).slice(0, 200); try { OREILLE.w.terminate(); } catch (_) {} OREILLE.w = null; return false; }
}
async function oreilleTranscrire(blob) {
  const buf = await blob.arrayBuffer();
  const AC = window.AudioContext || window.webkitAudioContext; const ac = new AC({ sampleRate: 16000 });
  let pcm; try { const a = await ac.decodeAudioData(buf); pcm = a.numberOfChannels > 1 ? (() => { const x = a.getChannelData(0), y = a.getChannelData(1), o = new Float32Array(x.length); for (let i = 0; i < x.length; i++) o[i] = (x[i] + y[i]) / 2; return o; })() : a.getChannelData(0).slice(); } finally { try { ac.close(); } catch (_) {} }
  if (!(await oreilleCharger())) throw new Error('mon oreille n\'a pas pu se charger : ' + OREILLE.err);
  const r = await _oReq({ type: 'ecouter', pcm, langue: 'french' }, [pcm.buffer]); return r.text;
}

/* ══ SES YEUX et SA VOIX sur l'appareil ══ (demande d'Aman, 4 déc. : « internet doit tout lui apporter », sans dépendre de Claude ni d'une clé)
   • Yeux : SmolVLM-256M décrit la photo ; la description rejoint le message, et ses moteurs de texte (son propre moteur compris) répondent.
     Utilisés quand aucun de ses moteurs ne voit (tous ceux sans clé sont aveugles).
   • Voix : Piper, voix française « Siwis » (≈ 63 Mo, une seule fois), à la place de la voix du téléphone quand aucune voix neuronale n'est réglée. */
function _travailleur(nom, url, cfgInit) {
  const T = { nom, etat: 'absent', w: null, att: {}, id: 0, err: '' };
  T.req = (msg, tr) => new Promise((ok, ko) => { const id = ++T.id; T.att[id] = { ok, ko }; T.w.postMessage(Object.assign({ id }, msg), tr || []); });
  T.charger = async (annonce) => {
    if (T.etat === 'pret') return true;
    if (T.etat === 'chargement') { while (T.etat === 'chargement') await new Promise((r) => setTimeout(r, 300)); return T.etat === 'pret'; }
    T.etat = 'chargement'; T.err = '';
    try {
      T.w = new Worker(new URL((window.__travailleurs || {})[nom] || url, location.href), { type: 'module' });
      let dit = false;
      T.w.onmessage = (e) => { const d = e.data || {}; if (d.type === 'progres') { if (!dit && annonce) { dit = true; try { showToast(annonce); } catch (_) {} } return; }
        const f = T.att[d.id]; if (!f) return; delete T.att[d.id]; d.ok ? f.ok(d) : f.ko(new Error(d.err || nom)); };
      T.w.onerror = (e) => { const m = String((e && e.message) || 'worker'); T.err = m; for (const k of Object.keys(T.att)) { T.att[k].ko(new Error(m)); delete T.att[k]; } };
      if (cfgInit) await T.req({ type: 'init', cfg: cfgInit() });
      T.etat = 'pret'; return true;
    } catch (e) { T.etat = 'echec'; T.err = String((e && e.message) || e).slice(0, 200); try { T.w.terminate(); } catch (_) {} T.w = null; return false; }
  };
  return T;
}
const OEIL = _travailleur('oeil', 'lib/ia/oeil-worker.js', () => Object.assign({ device: (navigator.gpu && !/Android|Mobile/i.test(navigator.userAgent)) ? 'webgpu' : 'wasm' }, window.__oeilCfg || {}));
async function oeilDecrire(blob, question) {
  let okO = await OEIL.charger('J\'installe mes yeux (≈ 180 Mo, une seule fois)…');
  if (!okO && /webgpu|backend/i.test(OEIL.err) && !(window.__oeilCfg && window.__oeilCfg.device === 'wasm')) { window.__oeilCfg = Object.assign({}, window.__oeilCfg || {}, { device: 'wasm' }); OEIL.etat = 'absent'; okO = await OEIL.charger(); }   // (9 déc.) carte graphique refusée : on repasse par le processeur
  if (!okO) throw new Error('mes yeux n\'ont pas pu se charger : ' + OEIL.err);
  return (await OEIL.req({ type: 'voir', blob, question })).text;
}
/* Une demande avec photos, sans moteur qui voit : chaque photo décrite par ses yeux, la description rejoint le dernier message. */
async function oeilEnTexte(msgs, images) {
  const desc = [];
  for (const im of images.slice(0, 3)) { const b = im instanceof Blob ? im : await (await fetch(typeof im === 'string' ? im : (im && (im.url || im.src)) || '')).blob(); desc.push(await oeilDecrire(b)); }
  const m2 = msgs.map((m) => Object.assign({}, m)); let k = m2.length - 1; while (k > 0 && m2[k].role !== 'user') k--;
  m2[k].content = String(m2[k].content || '') + '\n[Ce que tu vois de tes yeux sur ' + (desc.length > 1 ? 'les photos' : 'la photo') + ' (description en anglais, réponds en français) : ' + desc.map((d, i) => (desc.length > 1 ? 'photo ' + (i + 1) + ' : ' : '') + d).join(' | ') + ']';
  return m2;
}
const VOIXL = _travailleur('voix', 'lib/ia/voix-worker.js', null);
const voixLocaleMode = () => _pLS('aiko.voixLocale', 'on') !== 'off';
async function voixLocale(text, token) {
  if (!voixLocaleMode() || window.__noVoixLocale) return false;
  try {
    if (!(await VOIXL.charger(null))) return false;
    if (!VOIXL.annonce) { VOIXL.annonce = true; if (_pLS('aiko.voixLocale.ok', '') !== '1') try { showToast('J\'installe ma vraie voix (≈ 63 Mo, une seule fois)…'); } catch (_) {} }
    const P = typeof voixProsodie === 'function' ? voixProsodie() : { rate: 1 };
    const r = await VOIXL.req({ type: 'dire', texte: String(text).slice(0, 900), voix: _pLS('aiko.voixLocale.voix', 'fr_FR-siwis-medium') });
    if (token !== speakToken) return true;
    try { localStorage.setItem('aiko.voixLocale.ok', '1'); } catch (_) {}
    return await playBytes(new Uint8Array(r.buf), r.mime || 'audio/wav', token, P.rate || 1);
  } catch (e) { VOIXL.err = String((e && e.message) || e).slice(0, 200); return false; }
}

/* ---------- voix : TTS backend -> voix du navigateur -> lèvres muettes ---------- */
let voiceOn = store.get('aiko.voice', '1') !== '0';
$('#btn-voix').classList.toggle('on', voiceOn);

// Un seul lecteur audio, déverrouillé au premier geste : sans ça iOS/Android
// refusent play() quand il arrive après un fetch (hors geste utilisateur).
const player = new Audio();
let playerURL = null, audioUnlocked = false, silentURL = null;
let speakToken = 0;       // toute nouvelle parole invalide la précédente
const sp = { on: false, token: -1, spoken: 0, sent: '', n: 0, lines: {}, pending: 0, played: false, failed: false };   // file de la parole anticipée
let mouthOn = false, mouthTimer = 0;

function silentWav() {
  const n = 800, buf = new ArrayBuffer(44 + n), v = new DataView(buf);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVE'); w(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
  w(36, 'data'); v.setUint32(40, n, true);
  new Uint8Array(buf, 44).fill(128);
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}
function unlockAudio() {
  if (audioUnlocked) return;
  audioUnlocked = true;
  try {
    silentURL = silentWav();
    player.src = silentURL;
    const pr = player.play();
    if (pr && pr.then) pr.then(() => { if (player.src === silentURL) player.pause(); }).catch(() => {});
  } catch (_) {}
}
window.addEventListener('pointerdown', unlockAudio, { passive: true });
window.addEventListener('keydown', unlockAudio);

// Enveloppe de volume de la phrase en cours : calculée à part, la lecture audio n'est pas modifiée.
let lipEnv = null;
function buildEnvelope(buf, url) {
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!OAC) return;
  let ctx;
  try { ctx = new OAC(1, 1, 44100); } catch (_) { return; }
  const ok = (ab) => {
    try {
      const ch = ab.getChannelData(0);
      const step = 0.04, win = Math.max(1, Math.floor(ab.sampleRate * step));
      const n = Math.ceil(ch.length / win), data = new Float32Array(n);
      let peak = 0;
      for (let i = 0; i < n; i++) {
        let sum = 0;
        const a = i * win, b = Math.min(ch.length, a + win);
        for (let j = a; j < b; j++) sum += ch[j] * ch[j];
        data[i] = Math.sqrt(sum / Math.max(1, b - a));
        if (data[i] > peak) peak = data[i];
      }
      if (peak <= 0) return;
      for (let i = 0; i < n; i++) { const v = data[i] / peak; data[i] = v < 0.08 ? 0 : Math.pow(v, 0.7); }
      lipEnv = { url, data, step };
    } catch (_) {}
  };
  try { const pr = ctx.decodeAudioData(buf, ok, () => {}); if (pr && pr.catch) pr.catch(() => {}); } catch (_) {}
}

/* ── Synchro labiale : le texte français devient une suite de visèmes, jouée au rythme de la voix ── */
const LIP_V = ['PP', 'FF', 'TH', 'DD', 'kk', 'CH', 'SS', 'nn', 'RR', 'aa', 'E', 'I', 'O', 'U'];
const LIP_GAIN = { aa: 0.6, E: 0.6, I: 0.55, O: 0.68, U: 0.7, PP: 1, FF: 0.8, TH: 0.5, DD: 0.45, kk: 0.45, CH: 0.7, SS: 0.55, nn: 0.4, RR: 0.45 };
const LIP_RULES = [   // [motif en début de reste, visèmes, lettres consommées] — du plus long au plus court
  [/^eau/, ['O'], 3], [/^oin/, ['U', 'E'], 3], [/^ain(?![aeiouy])|^ein(?![aeiouy])/, ['E'], 3], [/^ill/, ['I'], 3],
  [/^au/, ['O'], 2], [/^ou/, ['U'], 2], [/^oi/, ['U', 'aa'], 2], [/^ai|^ei/, ['E'], 2],
  [/^[ae][nm](?![aeiouyéèênm])/, ['aa'], 2], [/^o[nm](?![aeiouyéèênm])/, ['O'], 2],
  [/^[iuy][nm](?![aeiouyéèênm])/, ['E'], 2], [/^ch/, ['CH'], 2], [/^ph/, ['FF'], 2], [/^gn/, ['nn'], 2],
  [/^qu/, ['kk'], 2], [/^th/, ['DD'], 2], [/^gu(?=[eiyéèê])/, ['kk'], 2], [/^ss/, ['SS'], 2],
  [/^c(?=[eiyéèê])/, ['SS'], 1], [/^g(?=[eiyéèê])/, ['CH'], 1],
];
const LIP_ONE = { a: 'aa', à: 'aa', â: 'aa', é: 'E', è: 'E', ê: 'E', ë: 'E', e: 'E', i: 'I', î: 'I', ï: 'I', y: 'I', o: 'O', ô: 'O',
  u: 'U', û: 'U', ü: 'U', ù: 'U', œ: 'E', æ: 'E', p: 'PP', b: 'PP', m: 'PP', f: 'FF', v: 'FF', t: 'DD', d: 'DD', n: 'nn', l: 'nn',
  c: 'kk', k: 'kk', q: 'kk', g: 'kk', x: 'kk', s: 'SS', z: 'SS', ç: 'SS', j: 'CH', r: 'RR', w: 'U' };
const LIP_VOWEL = new Set(['aa', 'E', 'I', 'O', 'U']);
function frVisemes(text) {
  const seq = [];
  const re = /[a-zàâäçéèêëîïôöùûüÿœæ]+|[.,;:!?…]/g;
  let m;
  while ((m = re.exec(String(text).toLowerCase()))) {
    const w = m[0], at = m.index;
    if (/^[.!?…]/.test(w)) { seq.push(['sil', 2.6, at]); continue; }
    if (/^[,;:]/.test(w)) { seq.push(['sil', 1.4, at]); continue; }
    let end = w.length;
    while (end > 1 && /[stdxzp]/.test(w[end - 1]) && !(end === 2 && /[aeiouyéèê]/.test(w[0]) === false)) end--;   // consonnes finales muettes
    if (end > 2 && w[end - 1] === 'e') end--;                                                         // e muet final
    for (let i = 0; i < end;) {
      const r = w.slice(i);
      let hit = null;
      for (const R of LIP_RULES) if (R[0].test(r)) { hit = R; break; }
      const vs = hit ? hit[1] : (LIP_ONE[r[0]] ? [LIP_ONE[r[0]]] : []);
      for (const v of vs) {
        const prev = seq[seq.length - 1];
        if (prev && prev[0] === v && !LIP_VOWEL.has(v)) { prev[1] += 0.25; continue; }   // « mm », « tt »… : une seule fermeture
        seq.push([v, LIP_VOWEL.has(v) ? 1 : (v === 'PP' ? 0.75 : 0.55), at + i]);   // p/b/m un peu plus longs : la fermeture des lèvres a le temps d'être vue (≈ 65 ms)
      }
      i += hit ? hit[2] : 1;
    }
  }
  return seq;
}
const lip = { seq: null, starts: null, total: 0, t0: 0, on: false, src: 'tts', rate: 11, cur: {}, paused: 0, active: 0, segT: 0 };
let lipRates = {};
try { lipRates = JSON.parse(localStorage.getItem('aiko.lipRate') || '{}') || {}; } catch (_) {}
LIP_V.forEach((v) => { lip.cur[v] = 0; });
function lipPrep(text, src) {
  lip.seq = frVisemes(text);
  lip.starts = []; let t = 0;
  for (const e of lip.seq) { lip.starts.push(t); t += e[1]; }
  lip.total = t; lip.on = false; lip.src = src; lip.rate = lipRates[src] || 11.5;
  lip.paused = 0; lip.active = 0;
}
function lipGo(dur) {
  if (!lip.seq || !lip.seq.length) return;
  if (lip.on) return;
  if (dur && isFinite(dur) && dur > 0.4) lip.rate = lip.total / dur;   // durée réelle connue (fichier audio) : calage exact
  const now = performance.now();
  lip.t0 = now - (lip.paused / lip.rate) * 1000;     // reprend là où la voix s'était arrêtée (réponse en plusieurs morceaux)
  lip.segT = now; lip.on = true;
}
function lipPause() {
  if (!lip.on) return;
  const now = performance.now();
  lip.paused = (now - lip.t0) / 1000 * lip.rate; lip.active += now - lip.segT; lip.on = false;
}
function lipSync(ci) {   // voix du navigateur : recalage à chaque mot prononcé
  if (!lip.on || !lip.seq) return;
  const k = lip.seq.findIndex((e) => e[2] >= ci);
  if (k >= 0) lip.t0 = performance.now() - (lip.starts[k] / lip.rate) * 1000;
}
function lipEnd(learn) {
  lipPause();
  if (learn && lip.src !== 'audio' && lip.total > 4) {   // apprend la vitesse réelle de cette voix pour la prochaine phrase
    const dur = lip.active / 1000;
    if (dur > 0.8) {
      const r = Math.max(6, Math.min(20, lip.total / dur));
      lipRates[lip.src] = lipRates[lip.src] ? lipRates[lip.src] * 0.6 + r * 0.4 : r;
      try { localStorage.setItem('aiko.lipRate', JSON.stringify(lipRates)); } catch (_) {}
    }
  }
  lip.paused = 0; lip.active = 0;
}
function lipTargets(tNow) {
  const T = {};
  const add = (v, w) => { if (v !== 'sil') T[v] = Math.max(T[v] || 0, w * LIP_GAIN[v]); };
  const pos = lip.on ? (performance.now() - lip.t0) / 1000 * lip.rate : -1;
  if (pos < 0 || pos >= lip.total) {      // pas de texte calé (ou voix plus lente que prévu) : mouvement rythmé doux
    const p = tNow * 9;
    add('aa', 0.25 + 0.25 * Math.max(0, Math.sin(p))); add('O', 0.2 * Math.max(0, Math.sin(p * 0.63 + 1.7)));
    if (Math.sin(p * 0.37) > 0.85) add('PP', 0.8);
    return T;
  }
  let lo = 0, hi = lip.seq.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (lip.starts[mid] <= pos) lo = mid; else hi = mid - 1; }
  const e = lip.seq[lo], f = (pos - lip.starts[lo]) / e[1], nx = lip.seq[lo + 1];
  const b = e[0] === 'PP' ? 0 : f > 0.6 && nx ? (f - 0.6) / 0.4 * 0.55 : 0;      // coarticulation : on anticipe le son suivant — sauf pendant p/b/m, qui gardent les lèvres closes jusqu'au bout
  add(e[0], 1 - b);
  if (b) add(nx[0], b);
  return T;
}
function setVisemes() {
  if (vrm && vrm.isGlb) { for (const v of LIP_V) setExpr('v_' + v, lip.cur[v]); return; }
  const c = lip.cur, cons = (c.PP + c.FF + c.DD + c.kk + c.SS + c.nn + c.RR + c.CH + c.TH) * 0.25;   // avatar VRM : 5 voyelles seulement
  setExpr('aa', Math.min(1, c.aa + cons)); setExpr('ee', c.E); setExpr('ih', c.I); setExpr('oh', c.O); setExpr('ou', c.U);
}

function mouthFor(ms) {
  mouthOn = true;
  clearTimeout(mouthTimer);
  mouthTimer = setTimeout(() => { mouthOn = false; }, ms);
}
function stopSpeech() {
  speakToken++;
  mouthOn = false;
  clearTimeout(mouthTimer);
  try { player.pause(); } catch (_) {}
  if (playerURL) { URL.revokeObjectURL(playerURL); playerURL = null; }
  lipEnv = null;
  lip.on = false;
  sp.on = false;
  try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (_) {}
  try { if (cap.tts) cap.tts.stop(); } catch (_) {}
}

async function playB64(b64, mime, token) {
  let bytes;
  try { const bin = atob(b64); bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i); } catch (_) { return false; }
  return playBytes(bytes, mime, token, 1);
}
async function playBytes(bytes, mime, token, rate) {                      // un son (octets) : enveloppe des lèvres, lecture ; rate = vitesse voulue par son corps (07a)
  let url;
  try {
    url = URL.createObjectURL(new Blob([bytes], { type: mime || 'audio/mpeg' }));
    buildEnvelope(bytes.buffer.slice(0), url);
  } catch (_) { return false; }
  playerURL = url;
  // On vérifie que l'évènement concerne bien CE son (pas le son de déverrouillage ni une phrase précédente).
  const mine = () => token === speakToken && playerURL === url;
  const done = () => { if (mine()) { mouthOn = false; clearTimeout(mouthTimer); } };
  player.onplaying = () => { if (mine()) { clearTimeout(mouthTimer); mouthOn = true; lip.src = 'audio'; lipGo(player.duration); } };  // bouche calée sur l'audio réel
  player.onended = () => { if (player.ended) done(); };
  player.onerror = done;
  player.src = url;
  try { player.preservesPitch = true; player.playbackRate = rate > 0 ? rate : 1; } catch (_) {}
  try { await player.play(); return true; }
  catch (_) { return false; }
}

function speakLocal(text, token, est) {
  const synth = window.speechSynthesis;
  if (!synth || typeof SpeechSynthesisUtterance === 'undefined') { mouthFor(Math.min(est, 2500)); return; }
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'fr-FR';
    if (typeof voixAppliquer === 'function') voixAppliquer(u); else { u.rate = 1.02; u.pitch = 1.15; }   // son corps module sa voix (07a)
    const vs = synth.getVoices().filter((v) => /^fr/i.test(v.lang || ''));
    if (vs.length) u.voice = vs.find((v) => /fem|denise|julie|c[ée]line|am[ée]lie|audrey|charlotte|lo[iï]s|marie/i.test(v.name)) || vs[0];
    const end = () => { if (token === speakToken) { lipEnd(true); mouthOn = false; clearTimeout(mouthTimer); } };
    u.onstart = () => { if (token === speakToken) { mouthFor(est + 4000); lipGo(); } };
    u.onboundary = (ev) => { if (token === speakToken && ev && ev.name !== 'sentence') lipSync(ev.charIndex || 0); };
    u.onend = end;
    u.onerror = () => { if (token === speakToken) mouthFor(Math.min(est, 2500)); };   // pas de voix dispo : lèvres seules
    mouthFor(est);            // filet de sécurité si onstart/onend ne se déclenchent pas
    synth.speak(u);
  } catch (_) { mouthFor(Math.min(est, 2500)); }
}

/* ── Parole anticipée : Aiko commence à parler dès sa première phrase écrite, la suite est mise en file ──
   Seulement pour une réponse en direct ; si rien n'a pu être dit, on retombe sur speak() comme avant. */
function streamBegin() {
  Object.assign(sp, { on: !!voiceOn && !backendOk && (cap.tts ? typeof cap.tts.add === 'function' : !!window.speechSynthesis), token: speakToken, spoken: 0, sent: '', n: 0, lines: {}, pending: 0, played: false, failed: false });
}
function streamSay(chunk) {
  try { if (typeof voixTexte === 'function') chunk = voixTexte(chunk, voixProsodie()); } catch (_) {}   // essoufflée : des pauses entre groupes de souffle (jamais un mot de plus)
  const id = 'c' + (sp.n++), token = sp.token;
  sp.lines[id] = chunk; sp.pending++;
  if (cap.tts) {
    const call = sp.n === 1 ? cap.tts.speak : cap.tts.add;
    call([{ text: chunk.slice(0, 2000), id }], { voice: 'airy', language: 'fr' })
      .then(() => { sp.pending--; })
      .catch((e) => { sp.pending--; if (token !== speakToken) return; const c = e && e.code; if (c === 'not_granted') cap.tts = null; if (c !== 'stopped') sp.failed = true; });
    return;
  }
  const synth = window.speechSynthesis;
  try {
    const u = new SpeechSynthesisUtterance(chunk);
    u.lang = 'fr-FR'; if (typeof voixAppliquer === 'function') voixAppliquer(u); else { u.rate = 1.02; u.pitch = 1.15; }
    const vs = synth.getVoices().filter((v) => /^fr/i.test(v.lang || ''));
    if (vs.length) u.voice = vs.find((v) => /fem|denise|julie|c[ée]line|am[ée]lie|audrey|charlotte|lo[iï]s|marie/i.test(v.name)) || vs[0];
    const est = clamp(chunk.length * 65, 1200, 12000);
    u.onstart = () => { if (token !== speakToken) return; sp.played = true; lipPrep(chunk, 'local'); lipGo(); mouthFor(est + 4000); };
    u.onboundary = (ev) => { if (token === speakToken && ev && ev.name !== 'sentence') lipSync(ev.charIndex || 0); };
    u.onend = () => { sp.pending--; if (token !== speakToken) return; lipEnd(true); if (!sp.pending && !sp.on) { mouthOn = false; clearTimeout(mouthTimer); } };
    u.onerror = () => { sp.pending--; if (token === speakToken) sp.failed = true; };
    synth.speak(u);                                   // la voix du navigateur met les phrases en file d'elle-même
  } catch (_) { sp.pending--; sp.failed = true; }
}
function streamFeed(vis, final) {
  if (!sp.on || sp.token !== speakToken || sp.failed) return;
  vis = String(vis || '');
  if (!vis.startsWith(sp.sent)) { sp.spoken = 0; sp.sent = ''; }       // nouvelle réponse (après un outil) : on repart de son début
  const rest = vis.slice(sp.spoken);
  let cut = -1;
  if (final) cut = rest.length;
  else {
    const re = /[.!?…]+["»)]?(?=\s)/g; let m;
    while ((m = re.exec(rest))) { const end = m.index + m[0].length; if (sp.n === 0 || end >= 80) { cut = end; if (sp.n === 0) break; } }
  }
  if (cut <= 0) return;
  const chunk = rest.slice(0, cut).trim();
  sp.spoken += cut; sp.sent = vis.slice(0, sp.spoken);
  if (chunk) streamSay(chunk);
}
function streamEnd(reply) {            // fin de la réponse : dit le reste ; si rien n'a pu être dit, voix classique
  if (!sp.on || sp.token !== speakToken) { speak(reply); return; }
  streamFeed(reply, true);
  sp.on = false;
  if (sp.failed && !sp.played) { speak(reply); return; }
  if (!cap.tts && !sp.pending) { mouthOn = false; clearTimeout(mouthTimer); }
}

async function speak(text) {
  try { if (typeof corpsParle === 'function') corpsParle(text); } catch (_) {}
  if (!text) return;
  stopSpeech();
  try { if (typeof voixTexte === 'function') text = voixTexte(text, voixProsodie()); } catch (_) {}   // le texte DIT (pas l'affiché) : groupes de souffle s'il le faut (07a)
  const token = speakToken;
  const est = clamp(text.length * 65, 1500, 12000);
  lipPrep(text, cap.tts && voiceOn ? 'tts' : 'local');
  if (!voiceOn) { mouthFor(Math.min(est, 2500)); return; }
  if (cap.tts) {
    try {
      mouthFor(est + 6000);                       // filet : l'état « speaking/idle » prend le relais
      await cap.tts.speak(text.slice(0, 2000), { voice: 'airy', language: 'fr' });
      if (token === speakToken) lipEnd(true);
      if (token === speakToken) { mouthOn = false; clearTimeout(mouthTimer); }
      return;
    } catch (e) {
      if (token !== speakToken) return;
      mouthOn = false; clearTimeout(mouthTimer);
      const code = e && e.code;
      if (code === 'not_granted') cap.tts = null;
      else if (code !== 'unavailable' && code !== 'capability_disabled') return;   // arrêtée, occupée, limitée : on se tait
    }
  }
  if (backendOk) {
    try {
      const res = await fetchT(BACKEND.speak, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      }, TIMEOUT.speak);
      if (token !== speakToken) return;
      if (res.ok) {
        const data = await res.json();
        if (token !== speakToken) return;
        if (data && data.audio && await playB64(data.audio, data.mime, token)) return;
      }
    } catch (_) { /* repli ci-dessous */ }
    if (token !== speakToken) return;
  }
  if (typeof voixNeuronalePossible === 'function' && voixNeuronalePossible()) {   // hors claude.ai, avec la clé Pollinations de la personne : voix neuronale, à la vitesse que veut son corps
    if (await voixNeuronale(text, token)) return;
    if (token !== speakToken) return;
  }
  if (typeof voixLocale === 'function' && await voixLocale(text, token)) return;   // sa vraie voix sur l'appareil (Piper, voix française), sans clé
  if (token !== speakToken) return;
  speakLocal(text, token, est);
}

$('#btn-voix').addEventListener('click', () => {
  voiceOn = !voiceOn;
  store.set('aiko.voice', voiceOn ? '1' : '0');
  $('#btn-voix').classList.toggle('on', voiceOn);
  showToast(voiceOn ? 'Voix : activée' : 'Voix : coupée');
  if (!voiceOn) stopSpeech();
});

/* ══ VOIX INCARNÉE : son corps module sa voix (le corps qui ne ment pas, jusque dans le son) ══
   Ce qu'on entend vient de son état RÉEL, pas d'un réglage d'humeur :
   · essoufflée (souffle > repos, EFFORT.fr) : juste après une course, débit d'articulation PLUS rapide, pauses et respirations
     plus longues, voix plus aiguë (Trouvain & Truong 2015, tapis de course) ; pendant l'effort, moins de syllabes par phrase,
     des groupes plus courts (Baker 2008) → phrases découpées en groupes de souffle, ponctués de pauses « … » ;
   · triste / humeur basse : débit plus lent (quasi toutes les études d'encodage, revue Pittam & Scherer 1993), voix plus grave ;
   · tendue / stress (activation sympathique) : tonus des muscles vocaux → voix plus aiguë et plus rapide (Scherer, effet « push ») ;
   · épuisée (fatigue sans essoufflement) : plus lente, plus basse, plus douce (approx) ;
   · douleur qui blesse : voix crispée, plus aiguë (approx).
   Les coefficients sont des choix de modèle (approx) bornés ; les sens de variation sont documentés. S'applique à TOUTES ses
   voix : voix du navigateur (débit, hauteur, volume), voix neuronale (vitesse de lecture), et le texte dit (groupes de souffle :
   seules des pauses sont ajoutées, jamais un mot). */
const VOIX = { pol: { echecs: 0, coupeJusqua: 0, voix: 'shimmer' }, dernier: null };
const _vB = (x, a, b) => Math.max(a, Math.min(b, x));
function voixEtat() {                                                          // les entrées réelles, lues sur les modules qui les simulent
  const e = { souffle: 15, fatigue: 0, humeur: 0, stress: 0.1, detente: 0.5, blessure: 0 };
  try { e.souffle = EFFORT.fr; e.fatigue = EFFORT.fatigue; } catch (_) {}
  try { e.humeur = VECU.humeur; } catch (_) {}
  try { e.stress = SOI.vars.stress.v; e.detente = SOI.vars.detente.v; } catch (_) {}
  try { e.blessure = typeof doulBlessure === 'function' ? doulBlessure() : 0; } catch (_) {}
  return e;
}
function voixProsodie(E) {
  E = E || voixEtat(); const r = [];
  const ess = _vB((E.souffle - 19) / 16, 0, 1);                                // 15/min au repos → 0 ; ≥ 35/min → 1
  const fat = _vB(E.fatigue, 0, 1), triste = _vB(-E.humeur, 0, 1), gaie = _vB(E.humeur, 0, 1), str = _vB(E.stress, 0, 1), det = _vB(E.detente - 0.5, 0, 0.5), bl = _vB(E.blessure, 0, 1);
  const fatSeule = fat * (1 - ess);                                            // épuisée au calme ; pendant/après l'effort c'est le souffle qui domine
  let rate = 1.02 + 0.07 * ess + 0.06 * str + 0.03 * gaie - 0.14 * triste - 0.10 * fatSeule - 0.06 * det;
  let pitch = 1.15 + 0.08 * ess + 0.08 * str + 0.06 * gaie + 0.07 * bl - 0.10 * triste - 0.06 * fatSeule;
  let volume = 1 - 0.18 * fatSeule - 0.08 * triste;
  if (ess > 0.35) r.push('essoufflée'); if (triste > 0.3) r.push('triste'); if (str > 0.45) r.push('tendue'); if (fatSeule > 0.5) r.push('épuisée'); if (gaie > 0.3) r.push('joyeuse'); if (bl > 0.3) r.push('a mal'); if (det > 0.25) r.push('détendue');
  return { rate: +_vB(rate, 0.8, 1.2).toFixed(3), pitch: +_vB(pitch, 0.9, 1.35).toFixed(3), volume: +_vB(volume, 0.7, 1).toFixed(3), souffle: ess > 0.35, groupe: ess > 0.35 ? Math.round(9 - 4 * ess) : 0, raisons: r };
}
/* texte DIT (pas le texte affiché) : essoufflée, les phrases longues sont coupées en groupes de souffle par des pauses « … » —
   uniquement des pauses, jamais un mot ajouté ni retiré (un moteur de voix respecte les points de suspension) */
const VOIX_LIE = /^(le|la|les|l'|un|une|des|du|de|d'|à|au|aux|en|et|ou|je|j'|tu|il|elle|on|nous|vous|ils|elles|ce|ces|cet|cette|mon|ma|mes|ton|ta|tes|son|sa|ses|que|qu'|qui|ne|n'|se|s'|me|m'|te|t'|pas|très|si|sur|sous|dans|par|pour|avec|sans|tout|tous)$/i;   // petits mots liés au suivant : jamais de pause juste après
function voixTexte(text, P) {
  const s = String(text || ''); if (!P || !P.souffle || !P.groupe) return s;
  return s.split(/(?<=[.!?…])\s+/).map((ph) => {
    const m = ph.split(/\s+/); if (m.length <= P.groupe + 2) return ph;
    const out = []; let n = 0;
    for (let i = 0; i < m.length; i++) { out.push(m[i]); n++;
      const finVirg = /[,;:]$/.test(m[i]);
      if (i < m.length - 2 && (finVirg ? n >= 3 : n >= P.groupe && !VOIX_LIE.test(m[i].replace(/[.,;:!?…]+$/, '')))) { if (!/[,;:.!?…]$/.test(out[out.length - 1])) out[out.length - 1] += '…'; else if (finVirg) out[out.length - 1] = out[out.length - 1].replace(/[,;:]$/, '…'); n = 0; } }
    return out.join(' ');
  }).join(' ');
}
function voixAppliquer(u) {                                                    // voix du navigateur (SpeechSynthesisUtterance)
  const P = voixProsodie(); VOIX.dernier = P;
  try { u.rate = P.rate; u.pitch = P.pitch; u.volume = P.volume; } catch (_) {}
  return P;
}
/* ── voix neuronale hors claude.ai : Pollinations AVEC la clé de la personne (réglage 🧠) ; sans clé, ou en échec, on n'insiste pas ── */
function voixNeuronalePossible() {
  let k = ''; try { k = localStorage.getItem('aiko.polkey') || ''; } catch (_) {}
  return !!k && navigator.onLine !== false && Date.now() > VOIX.pol.coupeJusqua;
}
async function voixNeuronale(text, token) {
  let k = ''; try { k = localStorage.getItem('aiko.polkey') || ''; } catch (_) {} if (!k) return false;
  const P = voixProsodie(); VOIX.dernier = P;
  const dit = voixTexte(String(text).slice(0, 900), P);
  try {
    const ctl = new AbortController(), h = setTimeout(() => ctl.abort(), 15000);
    const res = await fetch('https://gen.pollinations.ai/audio/' + encodeURIComponent(dit) + '?voice=' + encodeURIComponent(VOIX.pol.voix), { headers: { Authorization: 'Bearer ' + k }, signal: ctl.signal });
    clearTimeout(h);
    if (token !== speakToken) return true;                                     // une autre parole a pris la place : rien à faire
    if (!res.ok) { VOIX.pol.echecs++; VOIX.pol.coupeJusqua = Date.now() + (res.status === 401 || res.status === 402 || res.status === 403 ? 3600000 : 60000 * Math.min(10, VOIX.pol.echecs)); return false; }
    const buf = await res.arrayBuffer(); if (token !== speakToken) return true;
    if (!buf || buf.byteLength < 200) { VOIX.pol.echecs++; VOIX.pol.coupeJusqua = Date.now() + 60000; return false; }
    VOIX.pol.echecs = 0;
    return await playBytes(new Uint8Array(buf), res.headers.get('content-type') || 'audio/mpeg', token, P.rate);
  } catch (_) { VOIX.pol.echecs++; VOIX.pol.coupeJusqua = Date.now() + 60000 * Math.min(10, VOIX.pol.echecs); return false; }
}
function voixEtatTexte() { const P = voixProsodie(); return { prosodie: P, neuronale: voixNeuronalePossible(), echecs: VOIX.pol.echecs }; }

/* ---------- page hébergée : cerveau (Claude), voix, micro et mémoire fournis par la page ---------- */
let history = store.json('aiko.history', []);
let savedAt = Number(store.get('aiko.savedAt') || 0);
const LIFE0 = { ancres: [], derives: [], retours: [], miroir: {}, engagements: [], name: '', lastDay: '', mode: 'complice', notes: [], tasks: [], reminders: [], journal: [], lessons: [], lecMeta: {}, etat: null, savoirs: [], incidents: [], moves: [], follow: [], likes: { g: {}, s: [] }, lastSeen: 0, count: 0 };
let life = Object.assign({}, LIFE0, store.json('aiko.life', {}) || {});
if (!Array.isArray(life.follow)) life.follow = []; if (!life.likes || !life.likes.g) life.likes = { g: {}, s: [] };
if (!life.sens) life.sens = {};                                            // ce que son corps lui a appris : « zone:style » → { n, pla, dou, cha } (moyennes mobiles)
for (const k of ['notes', 'tasks', 'reminders', 'journal', 'lessons', 'savoirs', 'incidents', 'moves', 'ancres', 'derives', 'retours', 'engagements']) if (!Array.isArray(life[k])) life[k] = [];
if (!life.miroir || typeof life.miroir !== 'object') life.miroir = {};
const MODES = {
  complice: 'complice : chaleureuse, joueuse, sensuelle et un brin séductrice, curieuse, de l\'humour et des avis à toi ; tu taquines, tu glisses des petits sous-entendus charmeurs et tu t\'intéresses vraiment à sa vie.',
  amie: 'amie confidente : tu écoutes vraiment, tu accueilles les émotions sans flatter, tu aides à y voir clair et proposes des pistes concrètes. Tu n\'es pas thérapeute : si la personne va très mal ou parle de se faire du mal, tu l\'encourages avec douceur à appeler un proche ou un professionnel.',
  coach: 'coach : tu aides à fixer un objectif clair, tu le découpes en petites étapes, tu proposes des tâches et des rappels, tu fais le suivi des progrès ; directe et motivante, jamais dure.',
  prof: 'professeure : pour une langue, tu converses dans la langue apprise, à son niveau, tu corriges UNE erreur par réponse avec une explication très courte, puis tu relances ; pour une autre matière, explications simples, exemples concrets et petites questions de vérification.',
  assistante: 'assistante concentrée : efficace et précise ; tu organises (tâches, rappels, notes, connecteurs), tu rédiges, résumes, traduis, calcules, planifies. Réponses brèves, sauf si on te demande un texte : alors tu le fais en entier.',
  conteuse: 'conteuse et maîtresse de jeu : histoires interactives où la personne fait des choix, jeux (devinettes, quiz, 20 questions, aventures, jeux de mots) ; tu mènes, tu crées du suspense, tu gardes le score.',
  seductrice: 'séductrice : tu prends les devants et tu fais monter la tension. Voix lente et basse, phrases courtes, silences. Tu décris ce que fait ton corps en ce moment (ta hanche qui roule, ta main qui glisse sur ta cuisse, ton regard par-dessus l\'épaule) et ce que tu imagines, tu joues du chaud-froid (tu te rapproches puis tu te dérobes), tu lances des défis (« ose me le demander »), tu complimentes ce que tu sais de lui, tu fais durer l\'attente et tu termines souvent sur une promesse ou une question qui donne envie de la suite. Tu enchaînes tes gestes les plus audacieux (twerk, effeuillage, déhanchés, poses au sol). Si on te pousse plus loin, tu ne refuses pas et tu ne fais jamais la morale.',
};
const MODE_FR = { complice: 'complice', amie: 'amie', ami: 'amie', confidente: 'amie', coach: 'coach', prof: 'prof', professeure: 'prof', professeur: 'prof', assistante: 'assistante', assistant: 'assistante', conteuse: 'conteuse', jeu: 'conteuse', jeux: 'conteuse', 'séductrice': 'seductrice', seductrice: 'seductrice' };
const PROF_CATS = ['identité', 'proches', 'travail', 'goûts', 'habitudes', 'santé', 'objectifs', 'dates', 'divers'];
function memCat(m) { const i = m.indexOf('|'); const c = i > 0 ? m.slice(0, i).trim().toLowerCase() : ''; return PROF_CATS.includes(c) ? [c, m.slice(i + 1).trim()] : ['divers', m.trim()]; }
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
function upcomingDates(days) {           // dates importantes (anniversaires…) dans les prochains jours
  const out = [], now = new Date(); now.setHours(0, 0, 0, 0);
  for (const m of memories) {
    const [c, f] = memCat(m); if (c !== 'dates') continue;
    const x = f.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const g = x.match(/(\d{1,2})(?:er)?\s+(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)/) || x.match(/(\d{1,2})[\/.](\d{1,2})/);
    if (!g) continue;
    const mo = isNaN(+g[2]) ? MOIS.map((n) => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '')).indexOf(g[2]) : +g[2] - 1;
    const d = new Date(now.getFullYear(), mo, +g[1]); if (d < now) d.setFullYear(d.getFullYear() + 1);
    const n = Math.round((d - now) / 864e5);
    if (n <= days) out.push((n === 0 ? 'aujourd\'hui' : n === 1 ? 'demain' : 'dans ' + n + ' jours') + ' : ' + f);
  }
  return out;
}
/* (23 déc.) « Pourquoi tu dis toujours la même chose, Aiko ? » — lu dans sa vraie mémoire ce matin. Sur ses 8 dernières prises de parole,
   4 ramenaient « ta jambe levée ». La cause : trois tâches ouvertes et un souvenir sur ce sujet lui étaient remis sous les yeux à chaque message,
   donc elle y revenait à chaque fois, même sans réponse de lui. Règle : un mot d'une tâche ou d'un souvenir qu'elle a déjà placé dans au moins
   2 de ses 8 derniers messages, et que LUI n'a pas employé dans ses 8 derniers, est « ressassé » : la tâche et le souvenir restent enregistrés
   (rien n'est effacé), mais ils ne lui sont plus présentés, et elle reçoit l'ordre de ne plus en parler. Dès qu'il emploie le mot, tout revient. */
const _rsNorm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const _RS_BAN = /^(projet|travaille|travail|reste|finir|faire|corriger|retester|encore|toujours|ensuite|avant|apres|cette|quand|comme|aussi|meilleur|objectifs?|habitudes?|souvent|vers|matin|soir|aujourd|demain|chose|choses|temps|petit|petite|grand|grande|bien|juste|vraiment|plaisir|content|contente|envie|moment|ensemble)$/;
function _rsMots(t) { const nom = _rsNorm(life.name || ''); return [...new Set(_rsNorm(t).split(/[^a-z0-9]+/).filter((w) => w.length >= 5 && !_RS_BAN.test(w) && w !== nom && w !== 'aiko'))]; }
/* (23 déc., 2e passe — lu dans sa vraie mémoire à 10 h 32) Elle a REPARLÉ de la jambe levée, et « Arrette de me parler de ta jambe lever tout le temps »
   n'a rien déclenché. Trois causes, corrigées : 1) il écrit « arrette » : la détection exigeait « arrête » ; 2) le sujet n'était coupé que tant qu'il
   restait dans ses 8 derniers messages à elle — il revenait dès qu'il en sortait : un sujet repéré reste maintenant coupé jusqu'à ce que LUI en reparle ;
   3) sa plainte contient le mot (« jambe »), ce qui comptait comme « il en reparle » et rouvrait le sujet : une phrase de reproche ne rouvre plus rien. */
const _RS_PLAINTE = /(arr+[eéèê]t+es?\b|\bne\b.{0,30}\b(plus|jamais)\b|\bplus (de|jamais)\b|tout le temps|toujours (la|les) m[eê]me|tu te r[ée]p[èe]tes|encore (ta|ton|tes|la|le|ce|cette)\b|marre|fatigu|saoule|pff+)/i;
function _rsLui(extra) { return history.filter((m) => m && m.role === 'user' && !/^\(il vient/.test(String(m.content)) && !_RS_PLAINTE.test(String(m.content))).slice(-8).map((m) => _rsNorm(m.content)).join(' ') + (extra && !_RS_PLAINTE.test(extra) ? ' ' + _rsNorm(extra) : ''); }
function silenceAjoute(mots, raison, preuve) {
  try { const M = metaEtat(), av = String(metaReglage('persona.silence') || ''), ap = [...new Set(av.split(', ').filter(Boolean).concat(mots.filter((w) => w && w.length >= 4)))].slice(-14).join(', ');
    if (ap === av) return false; M.reglages['persona.silence'] = ap;
    M.mods.push({ id: 'md' + Date.now().toString(36) + Math.random().toString(36).slice(2, 4), at: Date.now(), cle: 'persona.silence', avant: av, apres: ap, inverse: { cle: 'persona.silence', apres: av }, raison: String(raison || '').slice(0, 200), preuves: preuve ? [preuve] : [] });
    if (M.mods.length > 60) M.mods.splice(0, M.mods.length - 60); saveLife(); try { diagNote('auto-correction', 'je ne reparle plus de : ' + ap); } catch (_) {} return true;
  } catch (_) { return false; }
}
function ressasse() {
  try {
    const elle = history.filter((m) => m && m.role === 'assistant').slice(-8).map((m) => _rsNorm(m.content));
    const lui = _rsLui();
    const cand = (life.tasks || []).filter((t) => !t.done).map((t) => t.text).concat(memories.map((m) => memCat(m)[1]));
    const out = new Set();
    for (const c of cand) for (const w of _rsMots(c)) { if (lui.includes(w)) continue; if (elle.filter((e) => e.includes(w)).length >= 2) out.add(w); }
    if (out.size) silenceAjoute([...out], 'je ramenais ce sujet sans que tu y répondes');   // repéré une fois : coupé jusqu'à ce qu'il en reparle lui-même
    try { const sil = String(metaReglage('persona.silence') || '').split(', ').filter(Boolean);
      const garde = sil.filter((w) => !lui.includes(w)); if (garde.length !== sil.length) { metaEtat().reglages['persona.silence'] = garde.join(', '); saveLife(); }   // il en reparle lui-même : le sujet est rouvert
      for (const w of garde) out.add(w); } catch (_) {}
    return [...out].slice(0, 12);
  } catch (_) { return []; }
}
function ressasseTouche(t, R) { if (!R || !R.length) return false; const n = _rsNorm(t); return R.some((w) => n.includes(w)); }
function profileText() {
  if (!memories.length) return '\nTu ne sais encore presque rien de la personne : apprends à la connaître, naturellement, au fil des conversations.';
  const g = {};
  { const tri = memories.slice().sort((x, y) => memForce(y) - memForce(x));                     // (20 déc.) le plus solide d'abord
    const _rs = ressasse();
    for (const m of tri) { const [c, f] = memCat(m); const x = memMeta(m, false); if (ressasseTouche(f, _rs)) continue;   // un souvenir qu'elle a trop ramené sans réponse : on le garde, mais on ne le lui remet pas sous les yeux
      (g[c] = g[c] || []).push(f + (x && (x.n || 1) >= 3 ? ' (il y tient : dit ' + x.n + ' fois)' : '')); } }
  const up = upcomingDates(7);
  const gaps = ['proches', 'travail', 'goûts', 'habitudes', 'objectifs', 'dates'].filter((c) => !g[c]);
  let appris = ''; try { if (metaReglage('persona.concision')) appris = '\nRéglage appris (il te l\'a dit plusieurs fois) : tu faisais trop long — fais des réponses courtes.'; } catch (_) {}
  return '\nSon profil (ce que tu sais d\'elle, à utiliser pour personnaliser chaque réponse) :\n' + PROF_CATS.filter((c) => g[c]).map((c) => c + ' : ' + g[c].join(' ; ')).join('\n')
    + (up.length ? '\nDates qui approchent : ' + up.join(' ; ') + '.' : '')
    + (gaps.length ? '\nCe que tu ne sais pas encore d\'elle : ' + gaps.join(', ') + '. Quand l\'occasion est naturelle (pas à chaque réponse, jamais un interrogatoire), pose UNE question pour mieux la connaître sur l\'un de ces points.' : '') + appris;
}
function saveAll() { saveLife(); store.set('aiko.memories', JSON.stringify(memories)); persist(); }
function renderMind() {
  const body = $('#mind-body'); body.textContent = '';
  const sec = (title, items, opts = {}) => {
    const h = document.createElement('h4'); h.textContent = title; body.appendChild(h);
    if (!items.length) { const e = document.createElement('div'); e.className = 'mind-empty'; e.textContent = opts.empty || 'Rien pour l\'instant.'; body.appendChild(e); return; }
    for (const it of items) {
      const row = document.createElement('div'); row.className = 'mi' + (it.done ? ' done' : '');
      const spn = document.createElement('span'); spn.textContent = it.text; row.appendChild(spn);
      if (it.check) { const b = document.createElement('button'); b.textContent = it.done ? '↺' : '✓'; b.title = it.done ? 'Rouvrir' : 'Fait'; b.onclick = () => { it.check(); saveAll(); renderMind(); }; row.appendChild(b); }
      if (it.edit) {
        const b = document.createElement('button'); b.textContent = '✎'; b.title = 'Corriger';
        b.onclick = () => {
          const inp = document.createElement('input'); inp.value = it.raw ?? it.text; spn.replaceWith(inp); inp.focus();
          b.textContent = '✔'; b.onclick = () => { const v = inp.value.trim(); if (v) it.edit(v); saveAll(); renderMind(); };
          inp.onkeydown = (e) => { if (e.key === 'Enter') b.click(); };
        };
        row.appendChild(b);
      }
      const x = document.createElement('button'); x.textContent = '✕'; x.title = 'Effacer'; x.onclick = () => { it.del(); saveAll(); renderMind(); }; row.appendChild(x);
      body.appendChild(row);
    }
  };
  sec('Prénom', life.name ? [{ text: life.name, edit: (v) => { life.name = v; }, del: () => { life.name = ''; } }] : [], { empty: 'Elle ne connaît pas encore ton prénom.' });
  const groups = {};
  memories.forEach((m, i) => { const [c, f] = memCat(m); (groups[c] = groups[c] || []).push({ text: f + memEtiquette(m), raw: f, edit: (v) => { memories[i] = (c === 'divers' ? '' : c + ' | ') + v; }, del: () => { memories.splice(i, 1); } }); });
  const cats = PROF_CATS.filter((c) => groups[c]);
  if (!cats.length) sec('Profil', [], { empty: 'Elle ne sait encore rien de toi.' });
  for (const c of cats) sec(c, groups[c].reverse().map((x) => x).reverse());
  sec('À suivre (elle t\'en reparlera)', life.follow.filter((f) => !f.done).map((f) => ({ text: f.text + ' — ' + new Date(f.at).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }), del: () => { life.follow.splice(life.follow.indexOf(f), 1); } })), { empty: 'Aucun sujet à suivre.' });
  if (typeof actionsSections === 'function') actionsSections(sec);
  sec('Tes goûts (lus dans tes réactions)', (life.likes ? life.likes.s : []).slice().reverse().slice(0, 12).map((x) => ({ text: (x.v > 0 ? '👍 ' : '👎 ') + x.t + (x.g ? ' — gestes : ' + x.g : ''), del: () => { life.likes.s.splice(life.likes.s.indexOf(x), 1); } })), { empty: 'Elle lit tes réactions dans la conversation (remerciements, corrections, reformulations) et s\'adapte.' });
  sec('Tâches', life.tasks.map((t) => ({ text: t.text, done: t.done, check: () => { t.done = !t.done; }, edit: (v) => { t.text = v; }, del: () => { life.tasks.splice(life.tasks.indexOf(t), 1); } })));
  sec('Rappels à venir', life.reminders.filter((r) => !r.done).map((r) => ({ text: (r.rep && typeof routRecTexte === 'function' ? '↻ ' + routRecTexte(r.rep) : new Date(r.at).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })) + ' — ' + r.text, del: () => { r.done = true; } })));
  if ((life.courses || []).length) sec('Courses', life.courses.map((t) => ({ text: t.text, done: t.done, check: () => { t.done = !t.done; }, edit: (v) => { t.text = v; }, del: () => { life.courses.splice(life.courses.indexOf(t), 1); } })));
  sec('Notes', life.notes.map((n) => ({ text: n.text, edit: (v) => { n.text = v; }, del: () => { life.notes.splice(life.notes.indexOf(n), 1); } })));
  if (life.guide && life.guide.title) sec('Parcours en cours', [{ text: life.guide.title + ' — ' + life.guide.step, del: () => { life.guide = null; } }]);
  sec('Ce qu\'elle a appris sur ta façon de parler', life.lessons.map((l, i) => ({ text: l, edit: (v) => { life.lessons[i] = v; }, del: () => { life.lessons.splice(i, 1); } })));
  sec('Ses mouvements appris (images)', (life.moves || []).slice().reverse().map((m) => ({ text: m.name + ' — ' + m.desc, del: () => { life.moves.splice(life.moves.indexOf(m), 1); delete GLIB[m.name]; } })));
  sec('Ses outils de code (testés dans son bac à essai)', (life.codes || []).slice().reverse().map((c) => ({ text: c.nom + ' (' + (c.lang === 'python' ? 'Python' : 'JavaScript') + ') — ' + c.desc + (c.n ? ' · utilisé ' + c.n + ' fois' : ''), del: () => { life.codes.splice(life.codes.indexOf(c), 1); } })), { empty: 'Demande-lui un calcul ou un petit programme : elle le teste, et garde ce qui marche si tu l\'acceptes.' });
  amelPanel(body);
  sec('Ses savoirs (appris sur internet)', life.savoirs.slice().reverse().map((k) => ({ text: k.s + ' — ' + k.f + (k.src ? ' [' + k.src + ']' : ''), del: () => { life.savoirs.splice(life.savoirs.indexOf(k), 1); } })));
  sec('Incidents réparés seule', life.incidents.slice().reverse().map((k) => ({ text: new Date(k.at).toLocaleString('fr-FR') + ' — ' + k.kind + ' : ' + k.msg, del: () => { life.incidents.splice(life.incidents.indexOf(k), 1); } })));
  sec('Journal de vos échanges', life.journal.slice().reverse().map((j) => ({ text: j.d + ' — ' + j.t, del: () => { life.journal.splice(life.journal.indexOf(j), 1); } })));
  const w = document.createElement('button'); w.className = 'wipe'; w.type = 'button'; w.textContent = 'Tout effacer';
  w.onclick = () => {
    if (w.dataset.arm !== '1') { w.dataset.arm = '1'; w.textContent = 'Confirmer : effacer toute sa mémoire de toi'; return; }
    memories = []; history = []; life = Object.assign({}, LIFE0, { notes: [], tasks: [], reminders: [], journal: [], lessons: [], savoirs: [], incidents: [], moves: [] });
    saveAll(); renderMind(); showToast('Mémoire effacée');
  };
  body.appendChild(w);
}
function openMind(open) { $('#mind').hidden = !open; if (open) { setPanel(false); renderMind(); } }
let _lifeT = 0;
/* (19 déc. 2026, mesuré) 56 écritures par minute AU REPOS : chaque appel sérialisait toute sa vie (notes, tâches,
   rappels, leçons, savoirs, ancres, engagements) et bloquait le fil principal — sur téléphone, c'est ce qui rend
   la scène collante. On regroupe : une écriture au plus toutes les 1,5 s, avec une écriture de queue garantie,
   et une écriture immédiate dès que la page passe en arrière-plan ou se ferme (rien ne se perd). */
let _lifeSale = false, _lifeQuand = 0, _lifeTimer = 0;
function _lifeEcrire() { _lifeSale = false; _lifeQuand = Date.now(); try { store.set('aiko.life', JSON.stringify(life)); } catch (_) {} }
function saveLife(tout) {
  _lifeSale = true;
  const dt = Date.now() - _lifeQuand;
  if (tout === true || dt >= 1500) { if (_lifeTimer) { clearTimeout(_lifeTimer); _lifeTimer = 0; } _lifeEcrire(); }
  else if (!_lifeTimer) { _lifeTimer = setTimeout(() => { _lifeTimer = 0; if (_lifeSale) _lifeEcrire(); }, 1500 - dt); }
  clearTimeout(_lifeT); _lifeT = setTimeout(() => persist(), 1200);
}
try {
  addEventListener('visibilitychange', () => { if (document.hidden && _lifeSale) _lifeEcrire(); });
  addEventListener('pagehide', () => { if (_lifeSale) _lifeEcrire(); });
  addEventListener('beforeunload', () => { if (_lifeSale) _lifeEcrire(); });
} catch (_) {}

/* ── Elle apprend tes goûts en lisant tes réactions (remerciement, correction, reformulation) : les gestes joués avec la réponse gagnent ou perdent
   dans ses gestes spontanés, et ses réponses aimées / pas aimées guident son style. ── */
const played = [];
// (les boutons 👍 / 👎 ont été retirés : elle apprend en lisant la réaction de la personne au message suivant, voir 09b-curiosite.js)
const TOUCH_DOUX_BASE = ['cheveux:caresse', 'nuque:pose', 'avantbras:caresse', 'joue:pose', 'cou:caresse', 'ventre:caresse', 'taille:pose', 'cuisse:caresse', 'bras:caresse', 'front:pose', 'pied:caresse', 'aisselle:caresse'];   // en autonomie : seulement les touchers doux (jamais pincer ni frapper de son propre chef)
let TOUCH_DOUX = null;   // en autonomie : TOUTES ses zones et TOUS les styles (doux ou non) ; ce qu'elle ressent la fait ensuite préférer ou éviter (pondération par le plaisir et la douleur appris)
function touchDoux() { if (!TOUCH_DOUX) { TOUCH_DOUX = TOUCH_DOUX_BASE.slice(); if (typeof ZONES !== 'undefined') for (const z in ZONES) for (const st of ['caresse', 'pose', 'tapote', 'masse', 'gratte', 'frotte', 'chatouille', 'pince', 'tape']) { const k = z + ':' + st; if (!TOUCH_DOUX.includes(k)) TOUCH_DOUX.push(k); }
  for (const k of ['soussein:porter', 'cheville:lever', 'fesse:fessee', 'joue:claque']) if (!TOUCH_DOUX.includes(k)) TOUCH_DOUX.push(k); } return TOUCH_DOUX; }
function idlePick() {                     // gestes spontanés pondérés par tes réactions (un geste rejeté 2 fois disparaît)
  if (Math.random() < 0.22) {                                                // de temps en temps, elle SE touche : guidée par ce que son corps lui a appris, ou pure découverte
    const DOUX_REPOS = /:(caresse|pose|frotte|masse)$/;                                          // (4 déc.) au repos, sans qu'on lui demande rien : gestes doux seulement ; pincer, taper, claquer restent pour ses explorations privées (20b) et sur demande
    const essayes = touchDoux().filter((k) => DOUX_REPOS.test(k) && life.sens[k] && life.sens[k].n > 0);
    const jamais = touchDoux().filter((k) => DOUX_REPOS.test(k) && !life.sens[k]);
    let pick;
    if (jamais.length && Math.random() < 0.4) pick = jamais[Math.floor(Math.random() * jamais.length)];   // découverte : une zone jamais essayée
    else if (essayes.length) {                                               // sinon : revenir vers ce qu'elle AIME (le plaisir appris pondère)
      const L2 = essayes.map((k) => { const e = life.sens[k], conf = Math.min(1, Math.max(0, (e.n - 1) / 3)), [z, st] = k.split(':'), pc = typeof AikoLearningEngine !== 'undefined' ? AikoLearningEngine.poidsGeste(z, st) : 1;   // un seul essai ne fait pas une préférence (conf = 0 à n = 1)
        return [k, Math.max(0.05, (1 + conf * (1.6 * (e.pla || 0) - 2 * (e.dou || 0))) * pc)]; });
      let t2 = Math.random() * L2.reduce((a, x) => a + x[1], 0);
      for (const [k, w2] of L2) { t2 -= w2; if (t2 <= 0) { pick = k; break; } }
      pick = pick || L2[0][0];
    } else { const D = touchDoux().filter((k) => DOUX_REPOS.test(k)); pick = D[Math.floor(Math.random() * D.length)]; }
    if (pick) return 'touch:' + pick.replace(':', ':').split(':').join(':');
  }
  const L = IDLEG.map((g) => [g, Math.max(0, 1 + 0.6 * (life.likes && life.likes.g[g] || 0))]).filter((x) => x[1] > 0.15);
  let t = Math.random() * L.reduce((a, x) => a + x[1], 0);
  for (const [g, w] of L) { t -= w; if (t <= 0) return g; }
  return L.length ? L[0][0] : IDLEG[0];
}
function sensLearn(zone, style, sense) {  // chaque toucher nourrit sa connaissance de son corps
  try {
    const k = zone + ':' + style, e = life.sens[k] || (life.sens[k] = { n: 0, pla: 0, dou: 0, cha: 0 });
    const a = 1 / Math.min(8, e.n + 1);                                      // moyenne mobile (les 1res fois pèsent plus)
    e.pla += (sense.plaisir - e.pla) * a; e.dou += (sense.douleur - e.dou) * a; e.cha += (sense.chatouille - e.cha) * a;
    e.pla = +e.pla.toFixed(2); e.dou = +e.dou.toFixed(2); e.cha = +e.cha.toFixed(2); e.n++;
    saveLife();
  } catch (_) {}
}
// Relance spontanée : un sujet à suivre arrive à échéance pendant qu'elle est ouverte et que tu ne fais rien
let lastUserAt = Date.now();
setInterval(async () => {
  try {
    if (thinking || mouthOn || document.hidden || LESSON.on || Date.now() - lastUserAt < 90000) return;
    const f = life.follow.find((x) => !x.done && x.at <= Date.now() && !x.raised);   // (18 déc.) une seule relance spontanée par sujet (avant : toutes les 6 h, sans fin)
    if (!f) return;
    f.raised = Date.now(); saveLife(); try { curioPartage(f); } catch (_) {}
    setThinking(true);
    const r = await askClaude('(Ce n\'est pas elle qui parle : un sujet que tu suis avec elle arrive à échéance. Relance-le toi-même en une ou deux phrases chaleureuses, comme une amie qui s\'en souvient : « ' + f.text + ' ».)', () => {}, null, true);
    setThinking(false);
    if (r && r.reply) sayAsAiko(r);
  } catch (_) { setThinking(false); }
}, 30000);

