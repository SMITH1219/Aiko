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
  const fort = force === 'fort' || (force !== 'petit' && force !== 'tresfort' && gpu && !mobile && mem >= 8);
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
    if (c.taille === 'très fort' && !window.__propreCfg) { window.__propreCfg = Object.assign({}, PROPRE_MODELES.fort, { device: c.device, dtype: 'q4f16' }); PROPRE.etat = 'absent'; try { showToast('Le très fort ne tient pas sur cet appareil : je passe au fort.'); } catch (_) {} return propreCharger(interactif); }
    if (c.taille === 'fort' && !window.__propreCfg && _pLS('aiko.propre.taille', 'auto') === 'auto') { window.__propreCfg = Object.assign({}, PROPRE_MODELES.petit, { device: c.device, dtype: c.device === 'webgpu' ? 'q4f16' : 'q8' }); PROPRE.etat = 'absent'; return propreCharger(interactif); }   // le fort ne tient pas : le petit
    if (interactif) try { showToast('Mon propre moteur n\'a pas pu se charger : ' + PROPRE.err.slice(0, 120)); } catch (_) {}
  }
  return PROPRE.etat;
}
function propreOublier() { try { if (PROPRE.w) PROPRE.w.terminate(); } catch (_) {} PROPRE.w = null; PROPRE.etat = 'absent'; try { localStorage.removeItem('aiko.propre.installe'); } catch (_) {} }
/* Contexte : le système COMPLET qu'elle reçoit pour tous ses moteurs, plus ses derniers échanges. */
function propreMessages(msgs, c) {
  const sys = String((msgs[0] && msgs[0].content) || '') + '\nTu parles en français, à l\'oral, comme une vraie femme ; jamais de listes ; tu ne parles pas d\'IA ni de modèle.';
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
  if (!(await OEIL.charger('J\'installe mes yeux (≈ 180 Mo, une seule fois)…'))) throw new Error('mes yeux n\'ont pas pu se charger : ' + OEIL.err);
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
