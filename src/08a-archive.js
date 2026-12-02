/* ======================= MÉMOIRE SANS PLAFOND =======================
   Deux niveaux, comme les agents à mémoire longue (MemGPT) : sa mémoire de travail garde ses plafonds (ce qu'elle relit
   à chaque réponse ne gonfle pas), et TOUT ce qui en sort part dans son archive au lieu d'être effacé (IndexedDB, sans
   limite pratique). Les souvenirs archivés pertinents lui reviennent d'eux-mêmes : score = pertinence (mots partagés,
   pondérés par leur rareté) + récence + importance (comme Generative Agents), sans appel à un modèle. */
const ARCH = { db: null, items: [], cles: new Set(), df: new Map(), pret: false, attente: [], persistance: null, erreur: '' };
const ARCH_IMP = { souvenir: 1.0, note: 0.9, lecon: 0.9, journal: 0.8, savoir: 0.7, tache: 0.6, gout: 0.6, conversation: 0.5, etude: 0.5, mission: 0.5, mouvement: 0.5, suivi: 0.5, rappel: 0.4, reaction: 0.4, vecu: 0.3 };
const ARCH_NOM = { souvenir: 'souvenir', note: 'note', lecon: 'leçon', journal: 'journal', savoir: 'savoir', tache: 'tâche', gout: 'goût', conversation: 'conversation', etude: 'étude', mission: 'mission', mouvement: 'mouvement', suivi: 'suivi', rappel: 'rappel', reaction: 'réaction', vecu: 'vécu' };
function archTexte(k, x) {
  if (x == null) return '';
  if (typeof x === 'string') return x;
  switch (k) {
    case 'savoir': return (x.s || '') + ' : ' + (x.f || '') + (x.src ? ' (source : ' + x.src + ')' : '');
    case 'conversation': return (x.role === 'user' ? ((typeof life !== 'undefined' && life.name) || 'Lui') : 'Aiko') + ' : ' + String(x.content || '').slice(0, 800);
    case 'journal': return (x.d ? x.d + ' : ' : '') + (x.t || '');
    case 'gout': return (x.objet || '') + ' (' + (x.cat || '') + ', ' + (x.v >= 0 ? 'aimé' : 'pas aimé') + ' ' + Math.abs(+x.v || 0).toFixed(2) + ')' + (x.raisons && x.raisons.length ? ' — ' + x.raisons.map((r) => r.t).join(' ; ') : '');
    case 'reaction': return (x.v > 0 ? 'Elle a aimé : ' : 'Elle n\'a pas aimé : ') + '« ' + (x.t || '') + ' »' + (x.g ? ' [gestes : ' + x.g + ']' : '');
    case 'mouvement': return 'Mouvement appris « ' + (x.name || '') + ' »' + (x.desc ? ' : ' + x.desc : '');
    case 'mission': return 'Mission « ' + (x.goal || '') + ' » (' + (x.status || '') + ')';
    case 'vecu': return (x.quoi || '') + ' (' + (x.cat || '') + ', ressenti ' + (+x.obs || 0).toFixed(2) + ')';
    case 'suivi': case 'rappel': case 'tache': return String(x.text || '') + (x.at && k !== 'tache' ? ' (' + archDate(x.at) + ')' : '') + (x.done ? ' — fait' : '');
    case 'etude': return (x.q || x.t || '') + (x.r ? ' → ' + x.r : '') + (x.ok === false ? ' (sans réponse)' : '');
    default: return String(x.text || x.t || x.q || JSON.stringify(x)).slice(0, 1200);
  }
}
function _archIndexer(it) { it.j = new Set(_jetons(it.t)); for (const w of it.j) ARCH.df.set(w, (ARCH.df.get(w) || 0) + 1); ARCH.cles.add(it.k + '|' + it.t); }
function archOuvrir() {
  return new Promise((ok) => {
    try {
      const r = indexedDB.open('aiko-archive', 1);
      r.onupgradeneeded = () => { const db = r.result; if (!db.objectStoreNames.contains('m')) db.createObjectStore('m', { keyPath: 'id', autoIncrement: true }).createIndex('k', 'k'); };
      r.onsuccess = () => ok(r.result); r.onerror = () => { ARCH.erreur = 'IndexedDB indisponible'; ok(null); }; r.onblocked = () => ok(null);
    } catch (_) { ARCH.erreur = 'IndexedDB indisponible'; ok(null); }
  });
}
// Journal d'écriture anticipée : un lot est noté dans localStorage AVANT d'être écrit, et effacé quand IndexedDB confirme ;
// une page fermée en pleine écriture est rejouée au chargement suivant (rien de ce qui a quitté sa mémoire de travail n'est perdu).
const ARCH_JA = 'aiko.archAttente';
function _jaLire() { try { return JSON.parse(localStorage.getItem(ARCH_JA)) || {}; } catch (_) { return {}; } }
function _jaEcrire(o) { try { if (Object.keys(o).length) localStorage.setItem(ARCH_JA, JSON.stringify(o)); else localStorage.removeItem(ARCH_JA); } catch (_) {} }
async function archCharger() {
  const t0 = performance.now();
  ARCH.db = await archOuvrir();
  if (ARCH.db) await new Promise((ok) => { try { const q = ARCH.db.transaction('m').objectStore('m').getAll(); q.onsuccess = () => { for (const it of q.result || []) { _archIndexer(it); ARCH.items.push(it); } ok(); }; q.onerror = () => ok(); } catch (_) { ok(); } });
  ARCH.pret = true;
  const ja = _jaLire(), rejeu = []; for (const lot of Object.values(ja)) for (const it of lot) if (it && it.k && it.t && !ARCH.cles.has(it.k + '|' + it.t)) { _archIndexer(it); ARCH.items.push(it); rejeu.push(it); }
  ARCH.rejoues = rejeu.length;
  if (ARCH.db) {   // journal rejoué dans IndexedDB (les éléments archivés avant ce chargement y sont déjà indexés en mémoire)
    const aEcrire = rejeu.slice(); for (const a of ARCH.attente.splice(0)) for (const b of a.bruts) aEcrire.push(b);
    _jaEcrire({}); if (aEcrire.length) archEcrire(aEcrire);      // archEcrire les renote dans le journal avant de les écrire
  }
  ARCH.msCharge = Math.round(performance.now() - t0);
  try { if (navigator.storage && navigator.storage.persisted) ARCH.persistance = await navigator.storage.persisted(); } catch (_) {}
}
function archEcrire(list) {
  if (!list.length) return;
  const lotId = Date.now().toString(36) + Math.random().toString(36).slice(2, 6), bruts = list.map(({ j, ...brut }) => brut);
  if (!ARCH.db && ARCH.pret || JSON.stringify(bruts).length < 300000) { const ja = _jaLire(); ja[lotId] = bruts; _jaEcrire(ja); }     // noté AVANT toute écriture (survit à une fermeture de page) ; un lot énorme ne remplit pas le stockage local dont sa vie a besoin
  if (!ARCH.pret) { ARCH.attente.push({ lotId, bruts }); return; }
  if (!ARCH.db) return;                                              // sans IndexedDB : le journal local sert d'archive de secours
  try { const tx = ARCH.db.transaction('m', 'readwrite'), s = tx.objectStore('m'); ARCH.enCours = (ARCH.enCours || 0) + 1; for (const b of bruts) s.add(b);
    tx.oncomplete = () => { ARCH.enCours--; ARCH.ecrits = (ARCH.ecrits || 0) + list.length; const ja = _jaLire(); delete ja[lotId]; _jaEcrire(ja); }; tx.onerror = (e) => { ARCH.erreur = 'écriture refusée : ' + String((e && e.target && e.target.error && e.target.error.name) || 'erreur'); }; tx.onabort = () => { ARCH.enCours--; ARCH.perdus = (ARCH.perdus || 0) + list.length; if (!ARCH.erreur) ARCH.erreur = 'écriture interrompue'; }; } catch (e) { ARCH.erreur = String(e && e.message || e).slice(0, 80); }
  if (ARCH.persistance === null || ARCH.persistance === false) {   // stockage persistant demandé au premier archivage (pas au chargement), une fois
    ARCH.persistance = 'demande';
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().then((v) => { ARCH.persistance = v; }, () => { ARCH.persistance = false; }); } catch (_) {}
  }
}
// Archive des éléments (rien n'est jamais perdu ; un même élément n'est archivé qu'une fois)
function archiver(k, items) {
  const neufs = [];
  for (const x of items || []) {
    const t = archTexte(k, x).trim(); if (!t || ARCH.cles.has(k + '|' + t)) continue;
    const o = x && typeof x === 'object' ? x : null, at0 = o && (o.at || o.maj || o.quand);   // une chaîne a une MÉTHODE .at (String.prototype.at) : elle devenait la « date » du souvenir (récence NaN, « Invalid Date », écriture IndexedDB impossible — vu)
    const it = { k, t, at: typeof at0 === 'number' && isFinite(at0) ? at0 : Date.now(), d: o || undefined };
    _archIndexer(it); ARCH.items.push(it); neufs.push(it);
  }
  if (neufs.length) archEcrire(neufs);
  return neufs.length;
}
// Remplace un « tableau.slice(-n) » : garde les n derniers, archive ce qui sort
function archDiff(k, avant, apres) { try { const s = new Set(apres); archiver(k, (avant || []).filter((x) => !s.has(x))); } catch (_) {} return apres; }   // archive ce qu'un filtre a retiré
function garder(arr, n, k) { if (!Array.isArray(arr) || arr.length <= n) return arr; try { archiver(k, arr.slice(0, arr.length - n)); } catch (_) {} return arr.slice(-n); }
// Rappel : les souvenirs archivés les plus pertinents pour la question (pertinence d'abord, puis importance et récence)
function archRappel(q, n, sorte) {
  const Q = new Set(_jetons(q)); if (!Q.size || !ARCH.items.length) return [];
  const N = ARCH.items.length, now = Date.now(), res = [];
  for (const it of ARCH.items) {
    if (sorte && it.k !== sorte) continue;
    let rel = 0, comm = 0; for (const w of it.j) if (Q.has(w)) { rel += Math.log(1 + N / (ARCH.df.get(w) || 1)); comm++; }
    if (!comm) continue;
    rel /= Math.sqrt(Math.max(4, it.j.size));                                  // un long texte ne gagne pas juste parce qu'il est long
    const rec = Math.pow(0.5, Math.max(0, now - (it.at || now)) / (30 * 864e5));   // demi-vie de 30 jours
    res.push([it, rel + 0.25 * (ARCH_IMP[it.k] || 0.5) + 0.15 * rec, rel]);
  }
  if (!res.length) return [];
  const top = Math.max(...res.map((x) => x[2]));
  return res.filter((x) => x[2] >= 0.35 * top && x[2] > 0.2).sort((a, b) => b[1] - a[1]).slice(0, n || 5).map((x) => x[0]);
}
const archDate = (at) => { try { return new Date(at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }); } catch (_) { return ''; } };
function archPhrase(q) {
  const r = archRappel(q, 5); if (!r.length) return '';
  return 'Souvenirs plus anciens qui te reviennent (ton archive : rien de ce que tu as vécu ou appris n\'est effacé ; utilise-les seulement s\'ils servent ici, sans les réciter) :\n- '
    + r.map((it) => '[' + archDate(it.at) + ', ' + (ARCH_NOM[it.k] || it.k) + '] ' + it.t.slice(0, 320)).join('\n- ');
}
function archEtatTexte() {
  const par = {}; for (const it of ARCH.items) par[it.k] = (par[it.k] || 0) + 1;
  const det = Object.entries(par).sort((a, b) => b[1] - a[1]).map(([k, v]) => v + ' ' + (ARCH_NOM[k] || k) + (v > 1 && !/s$/.test(ARCH_NOM[k] || k) ? 's' : '')).join(', ');
  return 'Ma mémoire n\'a plus de plafond : ' + (ARCH.items.length ? ARCH.items.length + ' éléments archivés (' + det + ')' : 'rien d\'archivé pour l\'instant, tout tient encore dans ma mémoire de travail')
    + '. ' + (ARCH.db ? (ARCH.persistance === true ? 'Archive protégée contre l\'effacement automatique du navigateur.' : 'Archive enregistrée dans ce navigateur.') : 'Attention : ' + (ARCH.erreur || 'archive indisponible ici') + ', je garde mon archive dans le stockage local de secours, limité à quelques mégaoctets.')
    + (ARCH.erreur && ARCH.db ? ' (' + ARCH.erreur + ')' : '');
}
function archChercherTexte(q) {
  const r = archRappel(q, 8); if (!r.length) return 'Je ne retrouve rien là-dessus dans mon archive.';
  return 'Dans mon archive :\n' + r.map((it) => '• ' + archDate(it.at) + ' (' + (ARCH_NOM[it.k] || it.k) + ') — ' + it.t.slice(0, 220)).join('\n');
}
try { archCharger(); } catch (_) {}
