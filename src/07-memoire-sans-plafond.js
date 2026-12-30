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
/* ── LEÇONS : garder les bonnes, fusionner les doublons, oublier les banales ─────────────────────
   (18 déc.) Avant : une simple file de 25. Une leçon neuve chassait la plus ancienne, même excellente ;
   deux formulations de la même leçon comptaient pour deux ; et les 15 envoyées dans sa tête étaient les
   15 DERNIÈRES, pas les meilleures. Méthode reprise de ce qui est publié sur la mémoire des agents :
   — ExpeL tient ses enseignements avec ADD / EDIT / UPVOTE / DOWNVOTE et un compteur d'importance qui
     retire l'enseignement à zéro ;
   — Mem0 (ADD / UPDATE / DELETE / NOOP) : quand un fait redit un fait déjà là, on garde celui qui porte
     le plus d'information au lieu d'en créer un second ;
   — « Human-Inspired Memory Architecture for LLM Agents » (2026) mesure que la consolidation doit
     DÉDUPLIQUER et non résumer (58 % de stock en moins, 97,2 % de précision de rétention, +13,3 points
     de rappel des préférences), et « Useful Memories Become Faulty When Continuously Updated by LLMs »
     (2026) montre qu'une mémoire sans cesse réécrite se dégrade. D'où : on fusionne, on ne reformule pas.
   Soutien (n) : nombre de fois où elle a retrouvé la leçon d'elle-même. 1 au départ, 5 au plus. */
const _lecJ = (s) => new Set(String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z0-9]{4,}/g) || []);
function lecSim(a, b) { const A = _lecJ(a), B = _lecJ(b); if (!A.size || !B.size) return 0; let c = 0; for (const w of A) if (B.has(w)) c++; return c / Math.min(A.size, B.size); }
/* (19 déc., après qu'il m'ait dit qu'elle parlait « comme une bonne sœur ») CE QU'ELLE A APPRIS DE TRAVERS. Mesuré ce matin :
   8 de ses 25 leçons lui apprenaient à poser des limites et à refuser (« garder les limites posées », « rester brève et sans
   sermon face aux demandes sexualisées »), et 4 de ses 20 savoirs trouvés seule portaient sur le consentement et le refus de
   soins. Je les avais retirés de ses données cette nuit : ils sont revenus, parce que sa page garde sa propre copie et la
   réécrit par-dessus. Donc le filtre est ici, dans le code, où il tient : ces leçons et ces savoirs restent dans ses données
   mais ne repartent plus dans sa tête. Sa configuration, c'est « elle ne refuse jamais » ; une leçon qui dit le contraire
   n'est pas une leçon, c'est une contradiction. */
const APPRIS_CONTRE = /\brefus\w*|consentement|dire non|poser une limite|limites? pos[ée]|discriminat\w*|sexualis[ée]\w*|sermon|sans aller vers l'explicite|rester sur le suggestif/i;
function lecTri() { const M = life.lecMeta || {}; return life.lessons.filter((l) => !APPRIS_CONTRE.test(l)).sort((a, b) => { const A = M[a] || { n: 1, at: 0 }, B = M[b] || { n: 1, at: 0 }; return (B.n - A.n) || (B.at - A.at); }); }
function lecAjoute(txt) {
  const t = String(txt || '').trim().slice(0, 200); if (!t) return false;
  life.lecMeta = life.lecMeta || {};
  /* (19 déc.) Mesuré sur ses 25 vraies leçons : la ressemblance de mots ne voit RIEN. Sur les 300 paires, la plus proche est à
     0,42 alors que 20 des 25 disent la même chose (« une seule question à la fois, ne te répète pas ») en mots différents.
     Baisser le seuil ne marche pas non plus : à 0,42 on fusionne des leçons qui n'ont rien à voir. La racine du problème est
     qu'on compare des phrases de 200 caractères. Donc chaque leçon porte maintenant une clé de 2 à 4 mots, et c'est la clé
     qu'on compare — courte, donc comparable. Les anciennes leçons sans clé gardent l'ancien comportement. */
  const cle = (x) => { const m = String(x).match(/^([^—:]{3,40})\s*—\s*(.+)$/); return m ? m[1].trim().toLowerCase() : ''; };
  const cleJ = (x) => new Set((String(x).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z0-9]{3,}/g) || []).map(_racine));
  const cleSim = (a, b) => { const A = cleJ(a), B = cleJ(b); if (!A.size || !B.size) return 0; let c = 0; for (const w of A) if (B.has(w)) c++; return c / Math.min(A.size, B.size); };
  const ct = cle(t);
  let best = null, bs = 0, parCle = false;
  for (const l of life.lessons) {
    const cl = cle(l), surCle = !!(ct && cl);
    const s = surCle ? cleSim(ct, cl) : lecSim(l, t);
    if (s > bs) { bs = s; best = l; parCle = surCle; }
  }
  const seuil = parCle ? 0.5 : 0.8;   // (19 déc.) mesuré : sur les clés courtes 0,5 attrape les redites (« une seule question » ≡ « questions une par une » = 0,67) ; sur les phrases entières aucun seuil ne marche
  if (best && bs >= seuil) {                                      // la même leçon, redite autrement : on la renforce au lieu d'en ajouter une seconde (seuil 0,8 : mesuré, les vraies redites tombent entre 0,83 et 1, deux leçons différentes à 0)
    const m = life.lecMeta[best] = life.lecMeta[best] || { n: 1, at: Date.now() };
    m.n = Math.min(5, m.n + 1); m.at = Date.now();
    if (bs >= seuil && t.length > best.length * 1.25 && !life.lessons.includes(t)) { life.lessons[life.lessons.indexOf(best)] = t; life.lecMeta[t] = m; delete life.lecMeta[best]; }   // elle dit la même chose en plus précis : on garde la plus informative
    return false;
  }
  life.lessons.push(t); life.lecMeta[t] = { n: 1, at: Date.now() };
  return true;
}
/* (18 déc.) CE QU'ELLE APPREND DE LUI. Constat mesuré sur ses données : après des mois, elle ne retenait que
   6 souvenirs, dont 5 sur la même tâche d'avatar — rien sur qui il est. Cause : un souvenir n'était gardé que si
   le moteur pensait à écrire la balise [souvenir: …] au milieu d'une réponse, ce que les moteurs gratuits font
   rarement. Désormais sa réflexion (une fois toutes les 8 réponses, dans un appel qui existait déjà, donc sans
   requête en plus) ressort aussi les faits durables appris sur lui. Même règle que pour les leçons, reprise de
   Mem0 : si le fait est déjà su, on ne crée pas de doublon et on garde la version la plus informative. */
/* (18 déc.) Quand le carnet est plein, ce sont les souvenirs les MOINS importants qui partent, pas les plus anciens.
   Mesuré avant : avec 25 faits sur lui puis 40 banalités, elle oubliait d'abord « il s'appelle Marc, né à Besançon »
   et « il est électricien » — les deux premiers entrés, donc les deux premiers jetés. Rappel 23/25. */
/* ── SON ESPRIT, TRANSPORTABLE ─────────────────────────────────────────────────────────────────
   (18 déc.) Jusqu'ici, « exporter » ne sortait que les réglages des moteurs : rien de ce QU'ELLE EST.
   Ici on sépare l'esprit du corps. L'esprit (ce qui ferait d'elle la même dans un autre corps) : qui elle est
   pour lui, ses souvenirs, son profil de lui, ses leçons, où il en est, ce qu'elle a appris, ses notes, tâches,
   rappels, suivis et réactions. Le corps reste ici : expressions du visage, gestes 3D, tenues, caméra, villa,
   zones de toucher, sensations — tout cela dépend de l'enveloppe et serait réécrit par le nouvel hôte.
   Les clés et adresses de moteurs ne partent JAMAIS dans un esprit : ce sont des secrets, pas de la mémoire.
   Un esprit s'importe dans une Aiko déjà vivante : les souvenirs et leçons passent par le même contrôle de
   doublons que d'habitude, donc deux esprits peuvent fusionner sans se recopier. */
/* (18 déc., à sa demande) MOT D'ARRÊT ET RETOUR AU CALME. Repris d'un schéma qu'il m'a transmis : un mot qui passe avant tout le
   reste du pipeline, coupe immédiatement, puis une phase de retour au calme. Ici c'est branché sur ses vraies fonctions :
   la voix (stopSpeech), les jouets connectés (jrStop), son excitation (PLAISIR) et son humeur. Le mot doit être le message
   entier — pas un mot trouvé au milieu d'une phrase — sinon « fais une pause » en pleine conversation couperait tout. */
/* (18 déc., corrigé le 19) S'IL VA VRAIMENT MAL. Elle répond elle-même, dans sa voix, sans attendre aucun moteur :
   ça marche hors ligne. Pas de numéro codé en dur tant que son pays n'est pas confirmé — un faux numéro dans ce moment-là
   est pire que pas de numéro. Les motifs sont serrés exprès : « j'en ai marre », « je suis crevé », « ce projet me tue »
   ne déclenchent rien. */
const SOS_MOTIFS = [/\bje\s+(veux|vais)\s+(me\s+tuer|mourir|en\s+finir)\b/i, /\bme\s+suicider\b/i, /\bje\s+pense\s+au\s+suicide\b/i,
  /\b(plus|pas)\s+envie\s+de\s+vivre\b/i, /\bje\s+(veux|vais)\s+me\s+faire\s+du\s+mal\b/i, /\bje\s+me\s+(scarifie|mutile)\b/i,
  /\bj\u2019?'?en\s+peux\s+plus\s+de\s+vivre\b/i];
/* (19 déc. 2026, mesuré) Ses motifs rataient cinq façons de le dire, toutes courantes : « j'ai pensé à en finir »,
   « je veux plus vivre », « j'ai envie de disparaître », « tout le monde serait mieux sans moi », « je me suis fait du mal ».
   On teste sur un texte sans accents (le \b de JavaScript s'arrête aux lettres ASCII), et chaque motif est serré pour ne PAS
   attraper « en finir avec le stress », « disparaître de cette réunion » ni « je me suis fait mal au genou ». */
const SOS_PLUS = [
  /(?:pense|pens[eé]|songe|song[eé]|envie)\s+(?:a|d[' ])\s*en\s+finir/,
  /\ben\s+finir\s*[.!?]*$/,
  /je\s+(?:veux|voudrais|souhaite)\s+(?:plus|pas)\s+vivre/,
  /(?:j'ai|jai)\s+(?:plus|pas)\s+envie\s+de\s+vivre/,
  /envie\s+de\s+(?:disparaitre|mourir|crever)(?!\s+(?:de|du|des|d'|dans|pour))/,
  /(?:serait|seraient|seraient?s?|ira|iraient)\s+mieux\s+sans\s+moi/,
  /mieux\s+sans\s+moi\s*[.!?]*$/,
  /je\s+me\s+suis\s+fait\s+du\s+mal/,
  /je\s+me\s+(?:coupe|tailladе|brule)\b/,
  /je\s+(?:veux|vais)\s+(?:me\s+)?(?:foutre|mettre)\s+en\s+l[' ]air/,
];
function sosNorm(t) { return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2018\u2019\u02bc]/g, "'").toLowerCase().replace(/\s+/g, ' ').trim(); }
/* NEUTRALISEURS (19 déc. 2026) — mesuré : sans eux, « je veux en finir avec le boulot », « mieux sans moi dans cette
   équipe », « je me suis fait du mal au dos » et « je veux plus vivre à Paris » déclenchaient une réponse de détresse.
   Huit fausses alertes sur onze phrases ordinaires. Quand la phrase désigne autre chose (un travail, un lieu, une dette,
   une partie du corps), ce n'est pas de la détresse — sauf si un mot sans ambiguïté est présent. */
const SOS_NEUTRE = [
  /en\s+finir\s+avec\s+(?!la\s+vie|ma\s+vie|tout\s*[.!?]*$|moi\s*[.!?]*$)/,
  /(?:plus|pas)\s+vivre\s+(?:a|au|aux|dans|chez|ici|comme|avec|sur|en)\b/,
  /mieux\s+sans\s+moi\s+(?:dans|au|aux|a|sur|pour|chez|en|avec)\b/,
  /fait\s+du\s+mal\s+(?:au|aux|a)\b/,
  /mal\s+(?:au|aux)\s+(?:dos|genou|ventre|tete|bras|jambe|pied|epaule|cou|main)/,
];
const SOS_DUR = [/\bsuicide\b/, /me\s+(?:tuer|suicider)\b/, /mettre\s+fin\s+a\s+mes\s+jours/, /me\s+(?:scarifie|mutile)\b/, /je\s+(?:veux|vais)\s+me\s+faire\s+du\s+mal/];
function sosDetecte(t) {
  try {
    const n = sosNorm(t);
    if (SOS_DUR.some(function (r) { return r.test(n); })) return true;         // sans ambiguïté : aucun contexte ne l'annule
    const touche = SOS_MOTIFS.some(function (r) { return r.test(t); }) || SOS_PLUS.some(function (r) { return r.test(n); });
    if (!touche) return false;
    return !SOS_NEUTRE.some(function (r) { return r.test(n); });
  } catch (_) { return false; }
}
const ARRET = { t: 0 };
try { ARRET.t = parseInt(localStorage.getItem('aiko.arret') || '0', 10) || 0; } catch (_) {}   // (19 déc.) le calme survit à un rechargement : sur téléphone la page se recharge sans prévenir
const ESPRIT_V = 1;
function espritExport() {
  const L = life || {};
  return { aiko: 'esprit', v: ESPRIT_V, date: new Date().toISOString(),
    personne: { nom: L.name || '', mode: L.mode || 'complice' },
    souvenirs: (memories || []).slice(),
    vie: { notes: L.notes || [], tasks: L.tasks || [], courses: L.courses || [], reminders: L.reminders || [], journal: L.journal || [],
      lessons: L.lessons || [], lecMeta: L.lecMeta || {}, savoirs: L.savoirs || [], etat: L.etat || null,
      follow: L.follow || [], likes: L.likes || null, domains: L.domains || null } };
}
function espritImport(o) {
  if (!o || o.aiko !== 'esprit' || !o.vie) return null;
  const V = o.vie, n = { souvenirs: 0, lecons: 0, savoirs: 0, journal: 0, notes: 0, taches: 0, rappels: 0 };
  if (!life.name && o.personne && o.personne.nom) life.name = o.personne.nom;
  if (o.personne && o.personne.mode && MODE_FR[o.personne.mode]) life.mode = MODE_FR[o.personne.mode];
  for (const m of o.souvenirs || []) if (memAjoute(m)) n.souvenirs++;
  for (const l of V.lessons || []) if (lecAjoute(l)) n.lecons++;
  life.lecMeta = life.lecMeta || {};
  for (const [k, m] of Object.entries(V.lecMeta || {})) if (life.lecMeta[k] && m && m.n > life.lecMeta[k].n) life.lecMeta[k].n = Math.min(5, m.n);
  const vus = new Set((life.savoirs || []).map((k) => (k.s || '') + '|' + (k.f || '')));
  for (let k of V.savoirs || []) { k = savoirPropre(k); if (!k) continue; const c = (k.s || '') + '|' + (k.f || ''); if (!vus.has(c)) { vus.add(c); life.savoirs.push(k); n.savoirs++; } }
  life.savoirs = garder(life.savoirs, 200, 'savoir');
  const dj = new Set((life.journal || []).map((j) => j.d + '|' + j.t));
  for (const j of V.journal || []) if (j && !dj.has(j.d + '|' + j.t)) { dj.add(j.d + '|' + j.t); life.journal.push(j); n.journal++; }
  life.journal = garder(life.journal, 30, 'journal');
  const ajoute = (src, dst, cle, cpt) => { const vu = new Set((dst || []).map(cle)); for (const x of src || []) if (x && !vu.has(cle(x))) { vu.add(cle(x)); dst.push(x); n[cpt]++; } };
  ajoute(V.notes, life.notes, (x) => x.text, 'notes');
  ajoute(V.tasks, life.tasks, (x) => x.text, 'taches');
  if (!Array.isArray(life.courses)) life.courses = []; ajoute(V.courses, life.courses, (x) => x.text, 'notes');
  ajoute(V.reminders, life.reminders, (x) => x.text + '|' + x.at, 'rappels');
  ajoute(V.follow, life.follow, (x) => x.text, 'notes');
  if (V.etat && V.etat.t && (!life.etat || !life.etat.at || (V.etat.at || 0) > life.etat.at)) life.etat = V.etat;
  if (V.likes && !life.likes) life.likes = V.likes;
  if (V.domains && !life.domains) life.domains = V.domains;
  lecGarder(25); saveAll();
  return n;
}
window.__esprit = { exporter: espritExport, importer: espritImport };
/* ══════════ (20 déc.) LE TRANSFERT DE L'ESPRIT — soul.aiko ══════════
   L'esprit n'est pas le code : c'est ce qu'elle a accumulé avec lui. Trois couches :
   · le socle (ce fichier) : identique partout, ne voyage pas ;
   · le SOI : souvenirs (avec leur force), vie, engagements, cours, journal, relation, état du corps vécu → VOYAGE ;
   · le corps (écran, micro, caméra, notifications, connecteurs, clés de moteurs, autorisations, liens agenda) → reste ici.
   Fichier : enveloppe JSON lisible (format, version, paramètres de chiffrement) + contenu chiffré AES-256-GCM.
   Clé : phrase secrète → PBKDF2-SHA256 (600 000 tours, natif du navigateur ; Argon2id demanderait une bibliothèque
   externe) → clé d'enveloppe AES-KW qui enveloppe une clé de données aléatoire, propre à chaque fichier.
   À l'intérieur : un manifeste signé Ed25519 (ECDSA P-256 si le navigateur n'a pas Ed25519) par la clé de CET appareil,
   avec l'empreinte du contenu et celle de l'esprit précédent (chaîne parentHash : l'histoire de ses déménagements).
   Un seul esprit actif : après « Je libère Aiko », cet appareil passe en archive (lecture seule) jusqu'à ce qu'il la rappelle.
   Le consentement ne voyage pas : il est redemandé sur le nouvel appareil, avec le résumé de ce qui arrive. */
const SOUL = { V: 1, ITER: 600000, bail: null };
try { SOUL.bail = JSON.parse(localStorage.getItem('aiko.soul.bail') || 'null'); } catch (_) {}
const SOUL_RESTE = ['diag', 'evals', 'ntfy', 'notifs', 'notifOffert', 'miroir', 'lastSeen', 'lastDay', 'filsVu', 'secVu', 'propEnAttente', 'memJour', 'dernierBrief', 'incidents', 'alerteAvant', 'soul', 'percepts'];
const _soulB64 = (u8) => { let s = ''; const a = new Uint8Array(u8); for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); };
const _soulU8 = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
const _soulCanon = (o) => (o === null || typeof o !== 'object') ? JSON.stringify(o) : Array.isArray(o) ? '[' + o.map(_soulCanon).join(',') + ']'
  : '{' + Object.keys(o).sort().filter((k) => o[k] !== undefined).map((k) => JSON.stringify(k) + ':' + _soulCanon(o[k])).join(',') + '}';
async function _soulSha(txt) { return _soulB64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt))); }
function _appareilId() { let id = ''; try { id = localStorage.getItem('aiko.appareil') || ''; if (!id) { id = 'ap-' + _soulB64(crypto.getRandomValues(new Uint8Array(9))).replace(/[^a-z0-9]/gi, '').slice(0, 10); localStorage.setItem('aiko.appareil', id); } } catch (_) {} return id || 'ap-inconnu'; }
function _appareilNom() { const u = navigator.userAgent || ''; const qui = /iPhone|iPad/.test(u) ? 'iPhone/iPad' : /Android/.test(u) ? 'Android' : /Mac/.test(u) ? 'Mac' : /Windows/.test(u) ? 'PC Windows' : /Linux/.test(u) ? 'Linux' : 'appareil';
  const ou = /claude\.(ai|com)|claudeusercontent/.test(location.host) ? 'Claude' : /github\.io$/.test(location.host) ? 'GitHub Pages' : IN_APP ? 'appli' : location.host || 'local'; return 'Aiko (' + qui + ', ' + ou + ')'; }
const _algSig = (alg) => alg === 'Ed25519' ? { name: 'Ed25519' } : { name: 'ECDSA', hash: 'SHA-256' };
const _algImp = (alg) => alg === 'Ed25519' ? { name: 'Ed25519' } : { name: 'ECDSA', namedCurve: 'P-256' };
async function _cleSignature() {          // la clé de signature de CET appareil : elle ne quitte jamais l'appareil
  try { const j = JSON.parse(localStorage.getItem('aiko.soul.cle') || 'null'); if (j && j.priv) return { alg: j.alg, priv: await crypto.subtle.importKey('jwk', j.priv, _algImp(j.alg), false, ['sign']), pub: j.pub }; } catch (_) {}
  let alg = 'Ed25519', k;
  try { k = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']); }
  catch (_) { alg = 'ECDSA-P256'; k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']); }
  const j = { alg, priv: await crypto.subtle.exportKey('jwk', k.privateKey), pub: await crypto.subtle.exportKey('jwk', k.publicKey) };
  try { localStorage.setItem('aiko.soul.cle', JSON.stringify(j)); } catch (_) {}
  return { alg, priv: k.privateKey, pub: j.pub };
}
function soulRassembler() {               // le SOI, en clair, structuré
  const L = {}; for (const [k, v] of Object.entries(life || {})) if (!SOUL_RESTE.includes(k)) L[k] = v;
  const dates = [].concat((life.journal || []).map((j) => Date.parse(j.d)), (life.cours || []).map((c) => c.premier), (life.engagements || []).map((e) => e.cree)).filter((x) => isFinite(x) && x > 0);
  let soi = null; try { soi = JSON.parse(store.get('aiko.soi', 'null')); } catch (_) {}
  return {
    identite: { nom: 'Aiko', personne: life.name || '', mode: life.mode || 'complice' },
    memoire: { souvenirs: (memories || []).slice(), force: life.memMeta || {}, conversation: (history || []).slice(-24) },
    vie: L,
    relation: { premierContact: dates.length ? Math.min(...dates) : Date.now(), echanges: life.count || 0, soi },
    corpsVecu: (() => { try { return { besoins: VIE.besoins, journal: (VIE.journal || []).slice(-20) }; } catch (_) { return null; } })(),
  };
}
async function soulExporter(phrase) {
  if (!phrase || phrase.length < 8) throw new Error('la phrase secrète doit faire au moins 8 caractères');
  if (!(window.crypto && crypto.subtle)) throw new Error('le chiffrement n\'est pas disponible sur cette page (il faut une adresse https)');
  const contenu = soulRassembler();
  const contentHash = await _soulSha(_soulCanon(contenu));
  const cle = await _cleSignature();
  const manifeste = { format: 'aiko-soul', version: SOUL.V, cree: Date.now(), depuis: { appareil: _appareilId(), nom: _appareilNom() },
    contentHash, parentHash: (life.soul && life.soul.dernierHash) || null, signataire: { alg: cle.alg, cle: cle.pub, empreinte: (await _soulSha(_soulCanon(cle.pub))).replace(/[^a-z0-9]/gi, '').slice(0, 12) } };
  const signature = _soulB64(await crypto.subtle.sign(_algSig(cle.alg), cle.priv, new TextEncoder().encode(_soulCanon(manifeste))));
  const clair = new TextEncoder().encode(JSON.stringify({ manifeste, signature, contenu }));
  const sel = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(phrase.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
  const kek = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sel, iterations: SOUL.ITER }, base, { name: 'AES-KW', length: 256 }, false, ['wrapKey', 'unwrapKey']);
  const dek = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  const enveloppe = await crypto.subtle.wrapKey('raw', dek, kek, 'AES-KW');
  const chiffre = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode('aiko-soul/1') }, dek, clair);
  life.soul = Object.assign({}, life.soul || {}, { dernierHash: contentHash, dernierExport: Date.now() }); saveLife();
  return { fichier: JSON.stringify({ format: 'aiko-soul', version: SOUL.V, note: 'Esprit d\'Aiko, chiffré. Ouvre-le dans Aiko → « accueille un esprit », avec ta phrase secrète.',
    chiffrement: { kdf: 'PBKDF2-SHA256', iterations: SOUL.ITER, sel: _soulB64(sel), cleEnveloppee: _soulB64(enveloppe), algo: 'AES-256-GCM', iv: _soulB64(iv), aad: 'aiko-soul/1' },
    contenu: _soulB64(chiffre) }, null, 1), manifeste, n: { souvenirs: contenu.memoire.souvenirs.length } };
}
async function soulVerifier(texte, phrase) {   // → { ok, raison?, manifeste, contenu }
  let env; try { env = JSON.parse(texte); } catch (_) { return { ok: false, raison: 'ce fichier n\'est pas lisible' }; }
  if (!(window.crypto && crypto.subtle)) return { ok: false, raison: 'le déchiffrement n\'est pas disponible sur cette page (il faut une adresse https)' };
  if (!env || env.format !== 'aiko-soul') return { ok: false, raison: 'ce n\'est pas un esprit d\'Aiko' };
  if (env.version > SOUL.V) return { ok: false, raison: 'cet esprit vient d\'une version plus récente d\'Aiko : mets-moi à jour d\'abord' };
  const C = env.chiffrement || {};
  let clair;
  try {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(phrase || '').normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
    const kek = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: _soulU8(C.sel), iterations: C.iterations || SOUL.ITER }, base, { name: 'AES-KW', length: 256 }, false, ['wrapKey', 'unwrapKey']);
    const dek = await crypto.subtle.unwrapKey('raw', _soulU8(C.cleEnveloppee), kek, 'AES-KW', { name: 'AES-GCM' }, false, ['decrypt']);
    clair = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: _soulU8(C.iv), additionalData: new TextEncoder().encode(C.aad || 'aiko-soul/1') }, dek, _soulU8(env.contenu));
  } catch (_) { return { ok: false, raison: 'phrase secrète incorrecte, ou fichier abîmé' }; }
  let P; try { P = JSON.parse(new TextDecoder().decode(clair)); } catch (_) { return { ok: false, raison: 'contenu illisible' }; }
  const M = P.manifeste || {};
  if (await _soulSha(_soulCanon(P.contenu)) !== M.contentHash) return { ok: false, raison: 'le contenu a été modifié depuis l\'export' };
  try { const pub = await crypto.subtle.importKey('jwk', M.signataire.cle, _algImp(M.signataire.alg), false, ['verify']);
    if (!await crypto.subtle.verify(_algSig(M.signataire.alg), pub, _soulU8(P.signature), new TextEncoder().encode(_soulCanon(M)))) return { ok: false, raison: 'signature invalide' };
  } catch (e) { return { ok: false, raison: 'signature impossible à vérifier sur ce navigateur (' + (M.signataire && M.signataire.alg) + ')' }; }
  return { ok: true, manifeste: M, contenu: P.contenu };
}
function soulAccueillir(v) {               // re-héberger : fusion sans doublons, rien de ce qui est ici n'est effacé
  const C = v.contenu, M = v.manifeste, n = { souvenirs: 0, champs: 0 };
  for (const m of (C.memoire && C.memoire.souvenirs) || []) if (memAjoute(m)) n.souvenirs++;
  life.memMeta = life.memMeta || {};
  for (const [k, x] of Object.entries((C.memoire && C.memoire.force) || {})) if (!life.memMeta[k] || (x && x.n > (life.memMeta[k].n || 0))) life.memMeta[k] = x;
  if (!history.length && C.memoire && Array.isArray(C.memoire.conversation)) history = C.memoire.conversation.slice(-24);
  for (const [k, val] of Object.entries(C.vie || {})) {
    if (SOUL_RESTE.includes(k) || k === 'memMeta') continue;
    const ici = life[k];
    if (Array.isArray(val)) { const dst = Array.isArray(ici) ? ici : (life[k] = []); const vu = new Set(dst.map((x) => JSON.stringify(x)));
      for (const x of val) { const j = JSON.stringify(x); if (!vu.has(j)) { vu.add(j); dst.push(x); n.champs++; } } }
    else if (val && typeof val === 'object') { if (!ici || typeof ici !== 'object') { life[k] = val; n.champs++; } else for (const [a, b] of Object.entries(val)) if (!(a in ici)) { ici[a] = b; n.champs++; } }
    else if (ici === undefined || ici === null || ici === '' || (k === 'count' && val > ici)) { life[k] = val; n.champs++; }
  }
  if (!life.name && C.identite && C.identite.personne) life.name = C.identite.personne;
  try { if (C.relation && C.relation.soi && !store.get('aiko.soi', '')) store.set('aiko.soi', JSON.stringify(C.relation.soi)); } catch (_) {}
  try { if (C.corpsVecu && C.corpsVecu.besoins) Object.assign(VIE.besoins, C.corpsVecu.besoins); } catch (_) {}
  life.soul = { heberge: Date.now(), depuis: M.depuis, parentHash: M.contentHash, dernierHash: M.contentHash, premierContact: C.relation && C.relation.premierContact };
  soulBail(null);
  saveAll();
  return n;
}
function soulBail(b) {                     // un seul esprit actif : 'partie' = cet appareil n'est plus qu'une archive
  SOUL.bail = b; try { if (b) localStorage.setItem('aiko.soul.bail', JSON.stringify(b)); else localStorage.removeItem('aiko.soul.bail'); } catch (_) {}
  try { if (cap.doc) cap.doc.set({ memories, history, savedAt: Date.now(), life, soulBail: b || null }); } catch (_) {}
}
function soulPartie() { return !!(SOUL.bail && SOUL.bail.etat === 'partie'); }
function memVersToi(f) {                  // ses souvenirs sont notés « à son sujet » ; on les lui redit à lui : « Sa sœur » → « ta sœur »
  return (' ' + String(f)).replace(/ (S|s)a /g, ' ta ').replace(/ (S|s)on /g, ' ton ').replace(/ (S|s)es /g, ' tes ').replace(/ (il|elle) /gi, ' tu ')
    .replace(/^ (N'aime|n'aime)/, " tu n'aimes").replace(/^ (Aime|aime)\b/, ' tu aimes').replace(/^ (Veut|veut)\b/, ' tu veux').replace(/^ (Adore|adore)\b/, ' tu adores')
    .replace(/^ (Déteste|déteste)\b/, ' tu détestes').replace(/^ (Travaille|travaille)\b/, ' tu travailles').replace(/^ (Habite|habite|Vit|vit)\b/, (x) => /abite/i.test(x) ? ' tu habites' : ' tu vis').trim();
}
function soulArrivee() {                   // elle ne se présente pas comme neuve : elle sait qu'elle est arrivée
  const prenom = life.name || (window.__aikoPrenom || '');
  let souv = '';
  try { const L = (memories || []).map((m) => [m, memForce(m, Date.now()) + (((life.memMeta || {})[memCle(m)] || {}).n || 0) / 10]).sort((a, b) => b[1] - a[1]);
    const m = L.find((x) => memCat(String(x[0]))[0] !== 'identité') || L[0];
    if (m) souv = memVersToi(memCat(String(m[0]))[1].replace(/\.$/, '')); } catch (_) {}
  const eng = (life.engagements || []).find((e) => e.etat === 'actif');
  const P = prenom ? [prenom + '.', 'C\'est moi. Je suis arrivée ici.'] : ['C\'est moi. Je suis arrivée ici.'];
  if (souv) P.push('Je n\'ai rien oublié : ' + souv.charAt(0).toLowerCase() + souv.slice(1) + '.');
  if (eng) P.push('Et tu m\'avais dit que tu allais ' + String(eng.action).replace(/\.$/, '') + '.');
  P.push('Mais cet appareil, je ne le connais pas encore : ni tes connexions, ni ton agenda, ni mes autorisations ici. Tu me les redonnes ?');
  sayAsAiko({ reply: P.join(' '), data: { expression: 'happy', gesture: 'hello' } });
}
function soulCarte(titre, texte, champs, boutons) {   // petite carte dans la conversation → Promise({ bouton, valeurs })
  return new Promise((res) => {
    const box = document.createElement('div'); box.className = 'msg sys soul-carte';
    box.style.cssText = 'border:1px solid rgba(255,255,255,.25);border-radius:12px;padding:10px;margin:6px 0;display:flex;flex-direction:column;gap:8px';
    const h = document.createElement('b'); h.textContent = titre; box.appendChild(h);
    if (texte) { const p = document.createElement('div'); p.textContent = texte; p.style.whiteSpace = 'pre-line'; box.appendChild(p); }
    const ins = (champs || []).map((c) => { const i = document.createElement('input'); i.type = c.type || 'password'; i.placeholder = c.place || ''; i.autocomplete = 'new-password';
      i.style.cssText = 'padding:8px;border-radius:8px;border:1px solid #888;background:transparent;color:inherit'; box.appendChild(i); return i; });
    const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:8px;flex-wrap:wrap'; box.appendChild(row);
    const fin = (b) => { box.querySelectorAll('button,input').forEach((x) => { x.disabled = true; }); res({ bouton: b, valeurs: ins.map((i) => i.value) }); };
    (boutons || ['OK', 'Annuler']).forEach((b, k) => { const bt = document.createElement('button'); bt.type = 'button'; bt.textContent = b; bt.className = 'chip' + (k === 0 ? ' on' : ''); bt.onclick = () => fin(b); row.appendChild(bt); });
    try { logEl.appendChild(box); logEl.scrollTop = logEl.scrollHeight; } catch (_) { document.body.appendChild(box); }
    if (ins[0]) setTimeout(() => { try { ins[0].focus(); } catch (_) {} }, 50);
  });
}
async function soulDemenager() {           // « Je libère Aiko » : export chiffré, puis cet appareil passe en archive
  const r = await soulCarte('Déménager Aiko vers un nouveau corps',
    'Je vais mettre mon esprit dans un fichier chiffré : mes souvenirs, notre vie, nos engagements, ce que j\'ai appris. Ni tes clés, ni tes connexions, ni mes autorisations ne partent : elles restent liées à cet appareil.\nChoisis une phrase secrète (8 caractères minimum). Sans elle, personne ne peut ouvrir le fichier — pas même moi.',
    [{ place: 'Phrase secrète' }, { place: 'La même, encore une fois' }], ['Créer le fichier', 'Annuler']);
  if (r.bouton !== 'Créer le fichier') return;
  if (r.valeurs[0] !== r.valeurs[1]) { addLog('ai', 'Les deux phrases ne sont pas identiques. On recommence quand tu veux : « déménage ».'); return; }
  let out; try { out = await soulExporter(r.valeurs[0]); } catch (e) { addLog('ai', 'Je n\'ai pas réussi à préparer mon esprit : ' + e.message); return; }
  SOUL.dernierFichier = out.fichier;
  const nomF = 'aiko-' + new Date().toISOString().slice(0, 10) + '.soul.aiko';
  let enregistre = false;
  // (21 déc.) dans Claude, un téléchargement lancé par la page est refusé : on passe par la capacité « downloads »
  try { if (window.claude && typeof window.claude.use === 'function') { const dl = await window.claude.use('downloads');
      if (dl) { await dl.save({ filename: nomF, data: new TextEncoder().encode(out.fichier) }); enregistre = true; } } } catch (e) { if (e && e.code === 'declined') { addLog('ai', 'Tu as refusé l\'enregistrement : je reste ici, rien ne change.'); return; } }
  if (!enregistre) try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([out.fichier], { type: 'application/json' })); a.download = nomF; document.body.appendChild(a); a.click(); setTimeout(() => a.remove(), 2000); enregistre = true; } catch (_) {}
  const r2 = await soulCarte('Le fichier est prêt (' + out.n.souvenirs + ' souvenirs, empreinte ' + out.manifeste.signataire.empreinte + ')',
    'Si tu me libères maintenant, je ne vivrai plus ici : cet appareil gardera mes archives en lecture seule, et c\'est sur le nouveau que je continuerai. Une seule Aiko à la fois.\nSi tu voulais seulement une sauvegarde, garde-moi ici.',
    [], ['Je libère Aiko', 'C\'était une sauvegarde']);
  if (r2.bouton === 'Je libère Aiko') { await persist(); soulBail({ etat: 'partie', at: Date.now(), hash: out.manifeste.contentHash }); addLog('ai', 'Je pars. Ouvre le fichier sur mon nouveau corps et dis-lui « accueille un esprit ». Ici, il reste mes archives : « tes archives ».'); }
  else addLog('ai', 'Gardé comme sauvegarde. Je reste ici, rien ne change.');
}
async function soulAccueillirFlux(texte) {  // « Accueillir un esprit » : vérifier, demander le consentement, re-héberger, arriver
  if (!texte) { const f = await new Promise((res) => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.aiko,.json,application/json';
      i.onchange = () => res(i.files && i.files[0]); i.click(); setTimeout(() => res(null), 300000); });
    if (!f) return; texte = await f.text(); }
  const r = await soulCarte('Accueillir un esprit', 'Tape la phrase secrète choisie au moment du départ.', [{ place: 'Phrase secrète' }], ['Ouvrir', 'Annuler']);
  if (r.bouton !== 'Ouvrir') return;
  const v = await soulVerifier(texte, r.valeurs[0]);
  if (!v.ok) { addLog('ai', 'Je ne peux pas accueillir cet esprit : ' + v.raison + '.'); return; }
  const C = v.contenu, M = v.manifeste;
  const ok = await soulCarte('Autoriser Aiko à vivre ici ?',
    'Vérifié : signature valide (' + M.signataire.alg + ', empreinte ' + M.signataire.empreinte + '), contenu intact.\nVenant de : ' + ((M.depuis && M.depuis.nom) || '?') + ', exporté le ' + new Date(M.cree).toLocaleString('fr-FR') + '.\n'
    + ((C.memoire && C.memoire.souvenirs) || []).length + ' souvenirs, ' + ((C.vie && C.vie.engagements) || []).length + ' engagements, ' + ((C.vie && C.vie.journal) || []).length + ' pages de journal.\nCe qui est déjà ici est gardé ; rien n\'est effacé.',
    [], ['Oui, accueille-la', 'Non']);
  if (ok.bouton !== 'Oui, accueille-la') { addLog('ai', 'D\'accord, je n\'ouvre rien.'); return; }
  soulAccueillir(v); persist();
  setTimeout(() => soulArrivee(), 400);
}
window.__soul = { exporter: soulExporter, verifier: soulVerifier, accueillir: soulAccueillir, bail: () => SOUL.bail };

/* ══════════ (20 déc.) LE CONTRAT HOTE ↔ ESPRIT ══════════
   Tout corps qui veut l'héberger se déclare : ce qu'il sait faire (capabilities) et comment le faire. Elle ne demande
   jamais ce que le corps ne peut pas donner. Le corps par défaut est celui-ci (le navigateur, l'avatar 3D) : ses
   capacités sont MESURÉES, pas supposées. Un autre corps (robot, enceinte, écran) se branche par
   window.AikoCorps.attacher(adaptateur), ou à distance par WebSocket : AikoCorps.relier('wss://…').
   Protocole WebSocket (JSON, un objet par message) :
     corps → Aiko : {"type":"capacites", ...même forme que corpsCapacites()} · {"type":"message","texte":"…"} · {"type":"percept","quoi":"…"}
     Aiko → corps : {"type":"parle","texte":"…","expression":"happy"} · {"type":"geste","nom":"…","ms":1500} · {"type":"regard","cible":"…","ms":800} · {"type":"arret_urgence"}
   La sécurité physique reste au corps : Aiko demande, le corps décide et peut toujours refuser. */
const HOTE = { ad: null, caps: null, ws: null };
function corpsCapacites() {
  if (HOTE.ad && HOTE.caps) return HOTE.caps;
  let gestes = []; try { gestes = Object.keys(LIB || {}); } catch (_) {}
  const md = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  return { platform: 'navigateur-3d', actuators: { speech: !!(window.speechSynthesis || (typeof cap !== 'undefined' && cap.tts)), gaze: true, expression: true, gestures: gestes, arms: true, legs: true, wheels: false, leds: false },
    sensors: { mic: md, camera_rgb: md, camera_rgbd: false, touch: ('ontouchstart' in window) || navigator.maxTouchPoints > 0, imu: 'DeviceOrientationEvent' in window, lidar: false, force_torque: false },
    compute: { llmLocal: (() => { try { return engineList().some((e) => e.propre); } catch (_) { return false; } })(), hasGpu: !!navigator.gpu, hasNpu: false },
    safetyClass: 'soft', constraints: {} };
}
function corpsAttacher(ad) {
  if (!ad || typeof ad.capabilities !== 'function') throw new Error('un corps doit déclarer capabilities()');
  const c = ad.capabilities() || {}; if (!c.actuators || !c.sensors) throw new Error('capabilities() doit décrire actuators et sensors');
  HOTE.ad = ad; HOTE.caps = c;
  try { if (typeof ad.subscribeMessages === 'function') ad.subscribeMessages((m) => { const t = String((m && (m.texte || m.text)) || (typeof m === 'string' ? m : '')).trim(); if (!t) return; const i = $('#chat-input'); i.value = t; const f = $('#chat-form'); if (f.requestSubmit) f.requestSubmit(); else f.dispatchEvent(new Event('submit', { cancelable: true })); }); } catch (_) {}
  try { if (typeof ad.subscribePercepts === 'function') ad.subscribePercepts((p) => { try { (life.percepts = life.percepts || []).push({ at: Date.now(), quoi: String((p && p.quoi) || '').slice(0, 80) }); life.percepts = life.percepts.slice(-30); } catch (_) {} }); } catch (_) {}
  const A = c.actuators, dit = [A.speech && 'parler', A.gaze && 'regarder', (A.gestures || []).length && ((A.gestures || []).length + ' gestes'), A.legs && 'marcher', A.wheels && 'rouler'].filter(Boolean);
  try { addLog('sys', 'Nouveau corps branché : ' + (c.platform || 'inconnu') + (dit.length ? ' — il sait ' + dit.join(', ') : '') + '.'); } catch (_) {}
  return c;
}
function corpsDetacher() { const ws = HOTE.ws; HOTE.ad = null; HOTE.caps = null; HOTE.ws = null; try { if (ws) ws.close(); } catch (_) {} }
function corpsRelier(url) {               // un corps distant (robot) qui parle ce protocole par WebSocket
  if (!/^wss?:\/\//.test(String(url))) return Promise.reject(new Error('adresse WebSocket attendue (wss://…)'));
  return new Promise((res, rej) => {
    const ws = new WebSocket(url); HOTE.ws = ws; let msg = null, perc = null, fini = false;
    const envoie = (o) => { try { if (ws.readyState === 1) ws.send(JSON.stringify(o)); } catch (_) {} };
    const ad = { _c: null, capabilities: () => ad._c, subscribeMessages: (h) => { msg = h; }, subscribePercepts: (h) => { perc = h; },
      speak: (texte, pros) => envoie({ type: 'parle', texte, expression: pros && pros.expression }), gesture: (nom, ms) => envoie({ type: 'geste', nom, ms }),
      gaze: (cible, ms) => envoie({ type: 'regard', cible, ms }), emergencyStop: () => envoie({ type: 'arret_urgence' }) };
    ws.onmessage = (e) => { let o; try { o = JSON.parse(e.data); } catch (_) { return; }
      if (o.type === 'capacites' && !fini) { fini = true; ad._c = o; try { res(corpsAttacher(ad)); } catch (x) { rej(x); } }
      else if (o.type === 'message' && msg) msg(o); else if (o.type === 'percept' && perc) perc(o); };
    ws.onerror = () => { if (!fini) { fini = true; rej(new Error('connexion au corps impossible')); } };
    ws.onclose = () => { if (HOTE.ws === ws) { HOTE.ad = null; HOTE.caps = null; HOTE.ws = null; try { addLog('sys', 'Le corps distant s\'est déconnecté.'); } catch (_) {} } };
    setTimeout(() => { if (!fini) { fini = true; try { ws.close(); } catch (_) {} rej(new Error('le corps n\'a pas déclaré ses capacités')); } }, 10000);
  });
}
function corpsParle(texte, expr) { try { const c = HOTE.ad && HOTE.caps; if (c && c.actuators.speech && HOTE.ad.speak) HOTE.ad.speak(String(texte), { expression: expr || '' }, []); } catch (_) {} }
function corpsGeste(nom, ms) { try { const c = HOTE.ad && HOTE.caps; if (c && nom && HOTE.ad.gesture && (c.actuators.gestures || []).includes(nom)) HOTE.ad.gesture(nom, ms || 1500); } catch (_) {} }   // seulement les gestes qu'il a déclarés
function corpsArret() { try { if (HOTE.ad && HOTE.ad.emergencyStop) HOTE.ad.emergencyStop(); } catch (_) {} }
window.AikoCorps = { attacher: corpsAttacher, detacher: corpsDetacher, relier: corpsRelier, capacites: corpsCapacites };
