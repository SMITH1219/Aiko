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
  fort: { modele: 'onnx-community/Qwen3-1.7B-ONNX', taille: 'fort', poids: '≈ 1,4 Go', histo: 12 },
  petit: { modele: 'onnx-community/Qwen3-0.6B-ONNX', taille: 'petit', poids: '≈ 0,6 Go (0,6 à 0,9 Go sans WebGPU)', histo: 10 },
};
const PROPRE = { etat: 'absent', w: null, att: {}, id: 0, info: null, progres: 0, err: '', cfg: null, annonce: false };
const _pLS = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (_) { return d; } };
const propreMode = () => { const v = _pLS('aiko.propre.mode', 'dabord'); return v === 'relais' || v === 'off' ? v : 'dabord'; };
function propreChoix() {
  const gpu = typeof navigator !== 'undefined' && !!navigator.gpu, mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent || '');
  const mem = navigator.deviceMemory || 4, force = _pLS('aiko.propre.taille', 'auto');
  const fort = force === 'fort' || (force !== 'petit' && gpu && !mobile && mem >= 8);
  const m = Object.assign({}, PROPRE_MODELES[fort ? 'fort' : 'petit']);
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
  const k = histo.length - 1; if (histo[k].role === 'user') histo[k] = { role: 'user', content: histo[k].content + ' /no_think' };   // Qwen3 : pas de raisonnement affiché (commutateur officiel)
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
    const r = await _pReq({ type: 'gen', msgs: propreMessages(msgs, c), max: Math.min((opts && opts.maxTokens) || 220, c.taille === 'fort' ? 400 : 260) },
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
// Installé une fois : il se recharge tout seul à chaque ouverture (depuis le cache du navigateur, sans retélécharger).
setTimeout(() => { if (propreInstalle() && propreMode() !== 'off' && !window.__noPropre) propreCharger(false); }, 8000);
