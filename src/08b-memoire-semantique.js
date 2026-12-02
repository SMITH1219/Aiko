/* ══ MÉMOIRE PROFONDE : son moteur, étage B1 — se souvenir par le SENS ══
   Le rappel de l'archive (08a) compare des MOTS : « quand est-ce que je pars au Portugal ? » ne retrouvait pas « voyage à
   Lisbonne en mars ». Ici un petit réseau neuronal (multilingual-e5-small : 12 couches, vecteurs de 384 dimensions, conçu
   pour la recherche multilingue, français compris) encode chaque souvenir en un vecteur de sens ; la question aussi ; on
   compare par cosinus. Puis FUSION avec le rappel lexical (Reciprocal Rank Fusion, k = 60 — Cormack 2009) : les deux se
   complètent (noms propres exacts d'un côté, sens de l'autre).
   Architecture : calcul dans un Worker (l'avatar reste fluide), bibliothèque et moteur WASM hébergés avec elle (lib/ia,
   aucun CDN), modèle officiel Xenova téléchargé UNE fois puis gardé par le navigateur → ensuite hors connexion.
   Vecteurs gardés dans IndexedDB (jamais recalculés). Sûreté : au premier chargement, AUTO-DIAGNOSTIC sur des phrases de
   contrôle ; si le sens n'est pas compris, la mémoire profonde reste éteinte (on ne remplace pas un rappel qui marche
   par un rappel faux). Tout échec → retour silencieux au rappel lexical, sans erreur visible.
   Réglages : localStorage aiko.memsem = '0' l'éteint ; « active / éteins ta mémoire profonde » en conversation. */
const MEMSEM = { etat: 'eteint', w: null, n: 0, att: {}, vec: new Map(), meta: new Map(), db: null, derniers: null, encodeur: null, diag: null, plancher: 0.75, err: '', tSync: 0, enCours: false, appels: 0, annonce: false };
const MEMSEM_MODELE = 'Xenova/multilingual-e5-small';
const _msHash = (s) => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return 'v' + (h >>> 0).toString(36) + s.length; };
/* ── encodage : Worker réel, ou encodeur injecté (tests) ── */
function _msReq(m) { return new Promise((ok, ko) => { const id = ++MEMSEM.n; MEMSEM.att[id] = (d) => (d.ok ? ok(d) : ko(new Error(d.err))); MEMSEM.w.postMessage(Object.assign({ id }, m)); }); }
async function memsemEncoder(textes) {
  MEMSEM.appels++;
  if (MEMSEM.encodeur) return MEMSEM.encodeur(textes);
  const r = await _msReq({ type: 'encoder', textes }), D = r.dims[1], out = [];
  for (let i = 0; i < r.dims[0]; i++) out.push(r.data.slice(i * D, (i + 1) * D));
  return out;
}
const _msDot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
/* ── persistance IndexedDB : vecteurs par empreinte du texte ── */
function _msDb() {
  if (MEMSEM.db) return Promise.resolve(MEMSEM.db);
  return new Promise((ok) => { try { const r = indexedDB.open('aiko-memsem', 1); r.onupgradeneeded = () => r.result.createObjectStore('v');
    r.onsuccess = () => { MEMSEM.db = r.result; ok(MEMSEM.db); }; r.onerror = () => ok(null); } catch (_) { ok(null); } });
}
async function _msCharger() { const db = await _msDb(); if (!db) return; await new Promise((ok) => { try { const st = db.transaction('v').objectStore('v'), rq = st.openCursor();
  rq.onsuccess = () => { const c = rq.result; if (!c) return ok(); if (c.value && c.value.m === MEMSEM_MODELE) MEMSEM.vec.set(c.key, c.value.v); c.continue(); }; rq.onerror = () => ok(); } catch (_) { ok(); } }); }
async function _msEcrire(paires) { const db = await _msDb(); if (!db) return; try { const tx = db.transaction('v', 'readwrite'), st = tx.objectStore('v'); for (const [k, v] of paires) st.put({ m: MEMSEM_MODELE, v }, k); } catch (_) {} }
/* ── ce qu'elle peut se rappeler : toutes ses sources ── */
function memsemSources() {
  const L = [], add = (t, k, at) => { t = String(t || '').trim(); if (t.length < 6) return; L.push({ cle: _msHash(t), t: t.slice(0, 600), k, at: at || 0 }); };
  try { for (const m of memories) add(m, 'souvenir'); } catch (_) {}
  try { for (const n of life.notes) add(n.text || n, 'note', n.at); } catch (_) {}
  try { for (const s of life.savoirs) add((s.s || '') + ' — ' + (s.f || ''), 'savoir', s.at); } catch (_) {}
  try { for (const f of life.follow) add(f.text, 'suivi', f.at); } catch (_) {}
  try { for (const it of ARCH.items) add(it.t, 'archive:' + it.k, it.at); } catch (_) {}
  const vus = new Set(); return L.filter((x) => (vus.has(x.cle) ? false : vus.add(x.cle)));
}
/* ── auto-diagnostic : le modèle comprend-il le SENS ? (calibre aussi le plancher de pertinence) ── */
const MEMSEM_CONTROLE = { q: 'query: quand est-ce que je pars au Portugal ?', bon: 'passage: Il prépare un voyage à Lisbonne en mars avec son frère',
  autres: ['passage: Son plat préféré est le curry vert', 'passage: Rappeler le dentiste jeudi matin', 'passage: Il déteste se lever tôt le dimanche', 'passage: La batterie de son vélo électrique est faible'] };
async function memsemDiagnostic() {
  const C = MEMSEM_CONTROLE, V = await memsemEncoder([C.q, C.bon, ...C.autres]), bon = _msDot(V[0], V[1]), aut = V.slice(2).map((v) => _msDot(V[0], v)), pire = Math.max(...aut);
  const marge = bon - pire, ok = bon > pire && marge >= 0.02 && V[0].length >= 64;
  MEMSEM.diag = { bon: +bon.toFixed(3), pire_autre: +pire.toFixed(3), marge: +marge.toFixed(3), dims: V[0].length, ok };
  MEMSEM.plancher = pire + 0.25 * marge;                                        // en dessous : du bruit (calibré sur CE modèle, sur CET appareil)
  return ok;
}
/* ── démarrage : Worker + modèle, une fois ── */
async function memsemDemarrer(force) {
  if (MEMSEM.etat === 'chargement' || MEMSEM.etat === 'pret') return MEMSEM.etat;
  let off = false; try { off = localStorage.getItem('aiko.memsem') === '0'; } catch (_) {}
  if (off && !force) { MEMSEM.etat = 'eteint'; return MEMSEM.etat; }
  MEMSEM.etat = 'chargement'; MEMSEM.err = '';
  try {
    if (!MEMSEM.encodeur) {
      MEMSEM.w = new Worker(new URL('lib/ia/memoire-worker.js', location.href), { type: 'module' });
      MEMSEM.w.onmessage = (e) => { const d = e.data || {}; if (d.type === 'progres') { MEMSEM.progres = d.p; if (!MEMSEM.annonce && d.p && d.p.status === 'download') { MEMSEM.annonce = true; try { showToast('Je télécharge ma mémoire profonde (≈ 135 Mo, une seule fois)…'); } catch (_) {} } return; }
        const f = MEMSEM.att[d.id]; if (f) { delete MEMSEM.att[d.id]; f(d); } };
      MEMSEM.w.onerror = (e) => { MEMSEM.err = String(e.message || 'worker'); for (const k of Object.keys(MEMSEM.att)) { MEMSEM.att[k]({ ok: false, err: MEMSEM.err }); delete MEMSEM.att[k]; } };
      await _msReq({ type: 'init', cfg: window.__memsemCfg || { modele: MEMSEM_MODELE } });
    }
    if (!(await memsemDiagnostic())) { MEMSEM.etat = 'refuse'; MEMSEM.err = 'diagnostic : le sens n\'est pas compris'; return MEMSEM.etat; }
    await _msCharger(); MEMSEM.etat = 'pret';
    if (MEMSEM.annonce) { try { showToast('Ma mémoire profonde est prête : je me souviens par le sens, même hors connexion.'); } catch (_) {} }
    memsemSync();
  } catch (e) { MEMSEM.etat = 'echec'; MEMSEM.err = String((e && e.message) || e).slice(0, 200); try { if (MEMSEM.w) MEMSEM.w.terminate(); } catch (_) {} MEMSEM.w = null; }
  return MEMSEM.etat;
}
/* ── synchronisation : encode ce qui manque, par lots, quand elle n'est pas occupée ── */
function memsemSync(max) { if (MEMSEM.etat !== 'pret') return Promise.resolve(0); if (MEMSEM.syncP) return MEMSEM.syncP; MEMSEM.syncP = _msSync(max).finally(() => { MEMSEM.syncP = null; }); return MEMSEM.syncP; }   // un second appel attend la synchronisation en cours
async function _msSync(max) {
  MEMSEM.enCours = true; let n = 0;
  try { const S = memsemSources(); for (const s of S) MEMSEM.meta.set(s.cle, s);
    const manque = S.filter((s) => !MEMSEM.vec.has(s.cle)).slice(0, max || 64);
    for (let i = 0; i < manque.length; i += 16) { const lot = manque.slice(i, i + 16), V = await memsemEncoder(lot.map((s) => 'passage: ' + s.t)), paires = [];
      lot.forEach((s, j) => { MEMSEM.vec.set(s.cle, V[j]); paires.push([s.cle, V[j]]); }); await _msEcrire(paires); n += lot.length; }
  } catch (e) { MEMSEM.err = String((e && e.message) || e).slice(0, 200); }
  MEMSEM.enCours = false; return n;
}
function memsemTick(dt) {
  MEMSEM.tSync -= dt; if (MEMSEM.tSync > 0) return; MEMSEM.tSync = 20;
  if (MEMSEM.etat === 'eteint' && !MEMSEM.encodeur && performance.now() > 45000) {   // démarrage autonome, après l'installation de la page, sans gêner l'arrivée
    let sd = false; try { sd = !!(navigator.connection && navigator.connection.saveData); } catch (_) {}
    if (!sd) memsemDemarrer();
  } else if (MEMSEM.etat === 'echec' && navigator.onLine !== false && (MEMSEM.essais = (MEMSEM.essais || 0) + 1) % 15 === 0 && MEMSEM.essais <= 90) { MEMSEM.etat = 'eteint'; }   // nouvel essai toutes les ~5 min, au plus 6 fois par session
  let occupe = false; try { occupe = thinking || mouthOn; } catch (_) {}
  if (MEMSEM.etat === 'pret' && !occupe) memsemSync(32);
}
/* ── recherche par le sens ── */
async function memsemChercher(q, n) {
  if (MEMSEM.etat !== 'pret' || !q) return [];
  const [vq] = await memsemEncoder(['query: ' + String(q).slice(0, 400)]), res = [];
  for (const [cle, v] of MEMSEM.vec) { const m = MEMSEM.meta.get(cle); if (!m) continue; const s = _msDot(vq, v); if (s >= MEMSEM.plancher) res.push({ t: m.t, k: m.k, at: m.at, s: +s.toFixed(3) }); }
  return res.sort((a, b) => b.s - a.s).slice(0, n || 6);
}
/* préparé AVANT la réponse (la construction du contexte est synchrone) : au plus ~0,6 s, sinon on s'en passe */
async function memsemPreparer(q) {
  MEMSEM.derniers = null; if (MEMSEM.etat !== 'pret') return null;
  if (!MEMSEM.meta.size) { for (const s of memsemSources()) MEMSEM.meta.set(s.cle, s); }
  const r = await Promise.race([memsemChercher(q, 8).catch(() => null), new Promise((ok) => setTimeout(() => ok(null), 600))]);
  if (r) MEMSEM.derniers = { q: String(q), res: r, t: Date.now() };
  return r;
}
function memsemPour(q) { const D = MEMSEM.derniers; return D && D.q === String(q) && Date.now() - D.t < 60000 ? D.res : null; }
/* fusion sens + mots (RRF) pour sa pensée ; repli exact sur l'ancien rappel si la mémoire profonde n'a rien */
function memsemPhrase(q) {
  const sem = (memsemPour(q) || []).filter((x) => /^archive:|^savoir$|^suivi$/.test(x.k));   // la mémoire de travail est déjà dans le contexte : on n'apporte que ce qui en est sorti
  let lex = []; try { lex = archRappel(q, 8) || []; } catch (_) {}
  if (!sem.length) { try { return archPhrase(q); } catch (_) { return ''; } }
  const sc = new Map(), info = new Map(), K = 60;
  sem.forEach((x, i) => { sc.set(x.t, (sc.get(x.t) || 0) + 1 / (K + i + 1)); info.set(x.t, { at: x.at, k: x.k.replace(/^archive:/, '') }); });
  lex.forEach((it, i) => { sc.set(it.t, (sc.get(it.t) || 0) + 1 / (K + i + 1)); if (!info.has(it.t)) info.set(it.t, { at: it.at, k: it.k }); });
  const top = [...sc.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  return 'Souvenirs qui te reviennent (par le sens et par les mots ; ton archive n\'oublie rien ; utilise-les seulement s\'ils servent ici, sans les réciter) :\n- '
    + top.map(([t]) => { const m = info.get(t) || {}; return '[' + (m.at ? archDate(m.at) + ', ' : '') + (ARCH_NOM[m.k] || m.k || 'souvenir') + '] ' + t.slice(0, 320); }).join('\n- ');
}
function memsemCommande(t) {                                                    // pas de \b devant « é » en JavaScript : (?:^|\s) à la place
  if (/(?:^|\s)(active|allume|lance)\s.*m[ée]moire profonde/.test(t)) { try { localStorage.removeItem('aiko.memsem'); } catch (_) {} if (MEMSEM.etat !== 'pret') { MEMSEM.etat = 'eteint'; memsemDemarrer(true); } return 'Ma mémoire profonde s\'active : je télécharge ce qu\'il faut une seule fois, puis je me souviens par le sens, même hors connexion.'; }
  if (/(?:^|\s)([ée]teins|d[ée]sactive|coupe)\s.*m[ée]moire profonde/.test(t)) { try { localStorage.setItem('aiko.memsem', '0'); } catch (_) {} try { if (MEMSEM.w) MEMSEM.w.terminate(); } catch (_) {} MEMSEM.w = null; MEMSEM.etat = 'eteint'; return 'D\'accord, j\'éteins ma mémoire profonde. Je garde ma mémoire habituelle.'; }
  return '';
}
function memsemEtat() { return { etat: MEMSEM.etat, vecteurs: MEMSEM.vec.size, sources: memsemSources().length, diag: MEMSEM.diag, plancher: +MEMSEM.plancher.toFixed(3), err: MEMSEM.err, progres: MEMSEM.progres || null }; }
