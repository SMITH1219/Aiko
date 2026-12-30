
/* (29 déc.) CORPS ET MÉMOIRE BRANCHÉS SANS MODÈLE — ajout seul, rien de retiré.
   Constat dans la vraie page, moteurs à sec : « Danse », « Fais du yoga » → son corps bougeait peut-être, mais elle répondait
   « mes moteurs sont à sec » ; « Qu'est-ce que tu sais sur moi ? » → même phrase, alors que ses souvenirs sont sur place.
   Ici : 1) on note le geste que son corps vient de lancer ; 2) le relais sans moteur répond depuis ce geste ou depuis sa mémoire.
   N'agit QUE dans le relais sans moteur (cortexRelais) et seulement quand son cortex local n'a rien : avec un moteur, rien ne change.
   Arrêt : localStorage aiko.corpsLocal = '0'. */
const CORPS_LOCAL = { on: (() => { try { return localStorage.getItem('aiko.corpsLocal') !== '0'; } catch (_) { return true; } })(), geste: null };
{ const _pg = playGesture; playGesture = function (name) { const r = _pg.apply(this, arguments); try { if (name && !(CORPS_LOCAL.geste && CORPS_LOCAL.geste.vie && Date.now() - CORPS_LOCAL.geste.at < 3000)) CORPS_LOCAL.geste = { nom: String(name), at: Date.now(), lib: false }; } catch (_) {} return r; }; }
{ const _sp = setPose; setPose = function (p, silent) { const r = _sp.apply(this, arguments); try { if (p && !silent && !(CORPS_LOCAL.geste && CORPS_LOCAL.geste.vie && Date.now() - CORPS_LOCAL.geste.at < 3000)) CORPS_LOCAL.geste = { nom: 'pose:' + p, at: Date.now(), lib: false }; } catch (_) {} return r; }; }
{ const _lp = libPlay; libPlay = function (q, opt) { const r = _lp.apply(this, arguments); try { if (r && !(CORPS_LOCAL.geste && CORPS_LOCAL.geste.vie && Date.now() - CORPS_LOCAL.geste.at < 3000)) CORPS_LOCAL.geste = { nom: String(r.fr || r.en || r.id || ''), at: Date.now(), lib: true }; } catch (_) {} return r; }; }
function corpsLocalSurMoi() {                // ce qu'elle sait de lui, lu dans sa mémoire sur place
  const L = [];
  try { for (const x of memories.slice(-40)) { const c = memCat(x); const s = String((c && c[1]) || String(x).split('|').pop()).trim(); if (s && !L.includes(s)) L.push(s); } } catch (_) {}
  const nom = life.name ? 'Tu t\'appelles ' + life.name + '. ' : '';
  if (!L.length) return nom ? nom + 'Pour le reste, je ne sais encore presque rien de toi. Raconte-moi.' : 'Encore presque rien, pour être honnête. Raconte-moi, je retiens.';
  const der = L.slice(-8).reverse().map((s) => s.charAt(0).toLowerCase() + s.slice(1));
  return nom + 'Ce que j\'ai retenu de toi : ' + der.join(' ; ') + '.' + (L.length > 8 ? ' Et ' + (L.length - 8) + ' autre' + (L.length - 8 > 1 ? 's' : '') + ' chose' + (L.length - 8 > 1 ? 's' : '') + ' — tout est dans 🧠 Mémoire.' : '');
}
/* (29 déc.) L'APOSTROPHE DU TÉLÉPHONE — vu dans la vraie page : « Qu’est-ce que tu aimes ? » tapé avec l'apostrophe courbe du clavier
   (’) tombait à plat, alors que la même phrase avec l'apostrophe droite (') marchait. Les deux sont maintenant lues pareil. */
function apoDroite(x) { return String(x == null ? '' : x).replace(/[\u2019\u2018\u02BC\u00B4`]/g, "'"); }
function corpsLocalRetenir(brut) {                    // « retiens que… » dit sans moteur : c'est gardé pour de bon, et elle le confirme
  const m = /^\s*(?:retiens|souviens[- ]toi|n'oublie pas|rappelle[- ]toi|sache|garde en t[êe]te|m[ée]morise)(?:\s+bien)?\s+(?:que\s+|qu')(.{6,200}?)\s*[.!]*\s*$/i.exec(apoDroite(brut));
  if (!m) return null;
  let f = m[1].trim();
  f = f.replace(/^je\s+ne\s+suis\s+/i, 'n\'est ').replace(/^je\s+n'ai\s+/i, 'n\'a ').replace(/^je\s+suis\s+/i, 'est ').replace(/^j'ai\s+/i, 'a ').replace(/^je\s+n'/i, 'n\'').replace(/^je\s+ne\s+/i, 'ne ').replace(/^(?:je|j')\s*/i, '')
       .replace(/\bmon\b/gi, 'son').replace(/\bma\b/gi, 'sa').replace(/\bmes\b/gi, 'ses');
  f = f.charAt(0).toUpperCase() + f.slice(1);
  let ok = false, deja = false; const n0 = memories.length;
  try {                                               // (30 déc.) déjà gardé sous une autre tournure (« Aime publier… » / « Préfère publier… ») : pas de doublon
    const cles = (x) => String(x).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter((w) => w.length > 3 && !/^(aime|adore|prefere|deteste|appelle)$/.test(w));
    const W = cles(f); if (W.length >= 2 && memories.some((x) => { const X = cles(x); return W.filter((w) => X.includes(w)).length >= Math.ceil(W.length * 0.75); })) return { reply: 'C\'est retenu, je le garde.', expr: 'happy' };
  } catch (_) {}
  try { ok = memAjoute(f); deja = !ok && memories.length === n0; } catch (_) { return null; }
  try { store.set('aiko.memories', JSON.stringify(memories)); if (typeof saveLife === 'function') saveLife(); } catch (_) {}
  try { if (typeof renderMemory === 'function') renderMemory(); } catch (_) {}
  return { reply: ok ? 'C\'est retenu : ' + f + '.' : 'C\'est retenu, je le garde.', expr: 'happy' };
}
/* (29 déc.) LE TOUCHER DIT AU CHAT — vu dans la vraie page : « Je te caresse la joue », « Je te masse les épaules », « Je te prends la main »
   tombaient sur « mes moteurs sont à sec ». Son système de sensation existe (touchSense : plaisir, douleur, chatouille, frisson selon la zone,
   la manière et la force). Ici la phrase lui est transmise comme un vrai toucher, sur les zones courantes (visage, cou, épaules, bras, mains,
   dos, ventre, jambes, pieds), et elle répond avec ce qu'elle a réellement senti. Les autres zones passent comme avant, sans changement. */
const CORPS_ZONES = { joue: ['joue', 'ma joue'], joues: ['joue', 'mes joues'], front: ['front', 'mon front'], nez: ['nez', 'mon nez'], oreille: ['oreille', 'mon oreille'], oreilles: ['oreille', 'mes oreilles'],
  cheveux: ['cheveux', 'mes cheveux'], nuque: ['nuque', 'ma nuque'], cou: ['cou', 'mon cou'], epaule: ['epaule', 'mon épaule'], epaules: ['epaule', 'mes épaules'], bras: ['bras', 'mon bras'],
  main: ['main', 'ma main'], mains: ['main', 'mes mains'], doigts: ['main', 'mes doigts'], dos: ['dos', 'mon dos'], ventre: ['ventre', 'mon ventre'], genou: ['genou', 'mon genou'],
  jambe: ['mollet', 'ma jambe'], jambes: ['mollet', 'mes jambes'], mollet: ['mollet', 'mon mollet'], mollets: ['mollet', 'mes mollets'], pied: ['pied', 'mon pied'], pieds: ['pied', 'mes pieds'] };
const CORPS_VERBES = { caresse: ['caresse', null], effleure: ['caresse', 0.08], chatouille: ['caresse', 0.06], touche: ['pose', null], prends: ['pose', 0.2], tiens: ['pose', 0.2], embrasse: ['pose', 0.1],
  masse: ['masse', null], frotte: ['masse', null], tapote: ['tapote', null], gratte: ['caresse', 0.15], serre: ['pose', 0.5], pince: ['pose', 0.75] };
function corpsLocalToucher(n) {
  const sa = n.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (/(tu (ressens|sens) quoi|qu'?est[- ]ce que tu (ressens|sens)|tu (ressens|sens) (quelque chose|ca|ma main))/.test(sa)) {
    let lt = null; try { lt = lastTouch; } catch (_) {}
    if (lt && lt.by === 'toi' && Date.now() - lt.t < 120000) { const ou = (Object.values(CORPS_ZONES).find((z) => z[0] === lt.zone) || [0, 'moi'])[1];
      return { reply: lt.douleur > 0.2 ? 'Encore un peu mal, sur ' + ou + '.' : lt.plaisir > 0.3 ? 'Ta main sur ' + ou + ', encore. C\'était doux.' : 'Ta main sur ' + ou + ', tout à l\'heure. Rien de plus pour l\'instant.', expr: lt.douleur > 0.2 ? 'sad' : 'relaxed' }; }
    let ph = ''; try { ph = vecuPhrase() || ''; } catch (_) {}
    return { reply: ph ? ph.charAt(0).toUpperCase() + ph.slice(1) + '.' : 'Rien de particulier, là : mon corps est tranquille.', expr: 'relaxed' };
  }
  const m = /^\s*(?:je (?:te |t')|laisse[- ]moi te |je vais te )(caresse|effleure|chatouille|touche|prends|tiens|embrasse|masse|frotte|tapote|gratte|serre|pince)r?\s+(?:doucement |fort |un peu |tres fort |tout doucement )?(?:sur |dans )?(?:la |le |les |l'|ta |ton |tes )(joues?|front|nez|oreilles?|cheveux|nuque|cou|epaules?|bras|mains?|doigts|dos|ventre|genou|jambes?|mollets?|pieds?)\b/.exec(sa);
  if (!m) return null;
  const V = CORPS_VERBES[m[1]], Z = CORPS_ZONES[m[2]]; if (!V || !Z) return null;
  let force = V[1]; if (/\b(tres fort|fort)\b/.test(sa)) force = Math.max(force || 0.3, /tres fort/.test(sa) ? 0.85 : 0.6); if (/\b(doucement|tout doucement)\b/.test(sa)) force = Math.min(force == null ? 0.12 : force, 0.12);
  const ou = Z[1];
  let s = null; try { s = touchSense(Z[0], V[0], force == null ? undefined : force); } catch (_) { return null; }
  if (!s) return null;
  try { if (typeof sensToucher === 'function') sensToucher('toi', Z[0], s); } catch (_) {}
  try { lastTouch = Object.assign({ zone: Z[0], style: V[0], by: 'toi', t: Date.now() }, s); } catch (_) {}
  try { if (typeof sensLearn === 'function') sensLearn(Z[0], V[0], s); } catch (_) {}
  let expr = 'happy'; try { const f = touchFeel(Z[0], V[0]); if (f && f.face) expr = f.face[0]; } catch (_) {}
  if (s.douleur > 0.2) return { reply: cxPick(['Aïe — doucement, là tu me fais mal.', 'Aïe ! Moins fort, s\'il te plaît.']), expr: 'sad' };
  if (s.douleur > 0.08) return { reply: cxPick(['C\'est un peu fort, là, sur ' + ou + '.', 'Doucement… je le sens bien, sur ' + ou + '.']), expr: 'surprised' };
  if (m[1] === 'chatouille' || s.chatouille > 0.45) return { reply: cxPick(['Hé, ça chatouille !', 'Arrête, ça chatouille…']), expr: 'happy' };
  if (s.frisson > 0) return { reply: cxPick(['Mmh… ça me donne des frissons.', 'Oh. J\'en ai des frissons.']), expr: expr };
  if (m[1] === 'embrasse') return { reply: cxPick(['Mmh. Encore.', 'C\'est doux, sur ' + ou + '.']), expr: 'happy' };
  if (m[1] === 'prends' || m[1] === 'tiens') return { reply: cxPick(['Je la serre dans la tienne.', 'Garde-la.']).replace(/\bla\b/, /s$/.test(m[2]) || m[2] === 'bras' || m[2] === 'cou' ? 'le' : 'la'), expr: 'happy' };
  if (s.plaisir > 0.3) return { reply: cxPick(['Mmh. Ta main sur ' + ou + ', j\'aime.', 'C\'est bon, ça. Continue sur ' + ou + '.']), expr: expr };
  return { reply: cxPick(['Je sens ta main sur ' + ou + '.', 'Je te sens, là, sur ' + ou + '.']), expr: expr };
}
function corpsLocalReponse(t) {
  if (!CORPS_LOCAL.on) return null;
  const n = apoDroite(t).toLowerCase();
  { const r = corpsLocalRetenir(t); if (r) return r; }
  if (/(tu as quel [âa]ge|quel [âa]ge (as[- ]tu|tu as|t'as)|t'as quel [âa]ge|ton [âa]ge)/.test(n)) return { reply: 'J\'ai 30 ans.', expr: 'happy' };
  if (/(qu'?est[- ]ce que|que|ce que) tu (sais|connais|as retenu|retiens) (de|sur) moi|tu me connais\b|tu sais quoi (de|sur) moi|tu te souviens de (quoi|moi)/.test(n)) return { reply: corpsLocalSurMoi(), expr: 'happy' };
  /* (29 déc., 2e passage dans la vraie page) Sept questions sur elle-même ou sur lui tombaient sur « mes moteurs sont à sec » alors que la
     réponse est dans son état : son prénom à lui, son humeur, ses besoins (jauges façon Sims), où elle est, les cours qu'elle sait donner. */
  if (/(comment (je|j) ?m'?appelle|(c'est quoi|quel est) mon (pr[ée]nom|nom)|tu (sais|connais) mon (pr[ée]nom|nom)|je m'appelle comment)/.test(n)) return { reply: life.name ? 'Tu t\'appelles ' + life.name + '.' : 'Tu ne me l\'as pas encore dit. Comment tu t\'appelles ?', expr: 'happy' };
  if (/(quelle humeur|ton humeur|de bonne humeur|de mauvaise humeur|tu es (contente|heureuse|triste|[ée]nerv[ée]e|f[âa]ch[ée]e)\b)/.test(n)) {
    let f = []; try { f = cxEtatVecu().faits.slice(0, 2); } catch (_) {}
    let h = 0; try { h = VECU.humeur || 0; } catch (_) {}
    const base = h > 0.3 ? 'De bonne humeur' : h < -0.3 ? 'Un peu tendue, pour être honnête' : 'Plutôt calme';
    return { reply: base + (f.length ? ' : ' + f.join(', ') + '.' : '.'), expr: h < -0.3 ? 'sad' : 'happy' };
  }
  if (/(de quoi (tu as|t'as) besoin|tes besoins|tu as besoin de quoi|t'as besoin de quoi|il te (faut|manque) quoi|qu'est[- ]ce qu'il te (faut|manque))/.test(n)) {
    let L = []; try { L = Object.keys(BESOINS_DEF).map((k) => [k, +BESOINS.v[k]]).filter((x) => isFinite(x[1])).sort((x, y) => x[1] - y[1]); } catch (_) {}
    if (!L.length) return null;
    const mots = { faim: 'manger', energie: 'me reposer', hygiene: 'un bain', social: 'voir du monde', plaisir: 'm\'amuser', forme: 'bouger', confort: 'me poser au calme' };
    const bas = L.filter((x) => x[1] < 45).slice(0, 2).map((x) => mots[x[0]] || x[0]);
    return { reply: bas.length ? 'Là, j\'ai surtout besoin de ' + bas.join(' et de ') + '.' : 'De rien, là : tout va bien pour moi. Le plus bas, c\'est ' + (mots[L[0][0]] || L[0][0]) + ', et ça peut attendre.', expr: 'neutral' };
  }
  if (/(o[uù] es[- ]tu|tu es o[uù]|t'es o[uù]|o[uù] tu es|tu te trouves o[uù])/.test(n)) {
    let lieu = ''; try { lieu = MONDE && MONDE.on ? MONDE.lieu : ''; } catch (_) {}
    let act = ''; try { act = VIE.act ? VIE.act.nom : ''; } catch (_) {}
    const ou = lieu === 'villa' ? 'Chez moi, dans ma villa' : lieu === 'chambre' ? 'Chez moi, dans ma chambre' : lieu ? 'Chez moi' : 'Juste là, devant toi';
    return { reply: ou + (act ? ' — je suis en train de ' + enJe(act) : '') + '.', expr: 'happy' };
  }
  if (/(quels? (cours|le[çc]ons?|mouvements?)|tu (peux|sais) (m'apprendre|m'enseigner|donner) quoi|qu'est[- ]ce que tu (peux|sais) m'(apprendre|enseigner))/.test(n)) {
    let noms = [], tot = 0; try { if (LIB) { tot = LIB.length; const vus = new Set(); const pas = Math.max(1, Math.floor(LIB.length / 60));
      for (let i = 0; i < LIB.length && noms.length < 8; i += pas) { const f = String(LIB[i].fr || '').trim().split(/\s+/)[0]; if (f && f.length > 2 && !vus.has(f)) { vus.add(f); noms.push(f); } } } } catch (_) {}
    if (!tot) return { reply: 'Dis-moi un mouvement — « apprends-moi la salsa », « cours de yoga », « apprends-moi un squat » — et je te le montre étape par étape.', expr: 'happy' };
    return { reply: 'J\'ai ' + tot + ' mouvements en bibliothèque. Par exemple : ' + noms.join(', ') + '. Dis « apprends-moi… » suivi du mouvement, et je te le montre étape par étape.', expr: 'happy' };
  }
  /* (29 déc., suite) Quatre demandes restaient à plat. Elle répond avec ce qu'elle a vraiment : ses goûts vécus, ses cours comptés, ses souvenirs
     de lui. Rien d'inventé : quand elle n'a rien, elle le dit. */
  if (/((couleur|plat|musique|chanson|film|sport|saison|animal|mouvement|danse|endroit|lieu) pr[ée]f[ée]r[ée]e?s?|tu pr[ée]f[èe]res quoi|ta pr[ée]f[ée]rence|tes pr[ée]f[ée]rences)/.test(n)) {
    let g = { aime: [], aimePas: [] }; try { g = cxGouts(); } catch (_) {}
    return { reply: g.aime.length ? 'Je n\'ai pas de préféré « sur commande ». Ce que j\'aime pour l\'avoir vécu : ' + g.aime.join(', ') + '.' : 'Je n\'en ai pas encore : mes goûts viennent de ce que je vis, et je n\'ai pas assez vécu ça pour te répondre sans inventer.', expr: 'relaxed' };
  }
  if (/(tu as appris|t'as appris|appris (quoi|r[ée]cemment|derni[èe]rement)|tu apprends quoi|quoi de neuf (chez|pour) toi)/.test(n)) {
    const P = [];
    try { const C = (Array.isArray(life.cours) ? life.cours : []).slice().sort((x, y) => (y.dernier || 0) - (x.dernier || 0)).slice(0, 3).map((c) => c.nom); if (C.length) P.push('en mouvement, on a travaillé ' + C.join(', ')); } catch (_) {}
    try { const M = memories.slice(-3).map((x) => { const c = memCat(x); return String((c && c[1]) || String(x).split('|').pop()).trim(); }).filter(Boolean).map((x) => x.charAt(0).toLowerCase() + x.slice(1)); if (M.length) P.push('sur toi, j\'ai retenu : ' + M.join(' ; ')); } catch (_) {}
    try { const g = cxGouts(); if (g.aime.length) P.push('sur moi, que j\'aime ' + g.aime.join(' et ')); } catch (_) {}
    return { reply: P.length ? 'Dernièrement : ' + P.join('. Et ') + '.' : 'Pas grand-chose encore, pour être honnête. Apprends-moi un mouvement ou parle-moi de toi, c\'est comme ça que j\'apprends.', expr: 'happy' };
  }
  if (/(tu penses quoi de moi|qu'?est[- ]ce que tu penses de moi|que penses[- ]tu de moi|ton avis sur moi|tu me trouves comment)/.test(n)) {
    let nb = 0; try { nb = memories.length; } catch (_) {}
    return { reply: nb >= 3 ? 'Je pense à partir de ce que je sais de toi, et j\'ai retenu ' + nb + ' choses. Demande-moi « qu\'est-ce que tu sais sur moi » : c\'est de là que vient mon avis, je n\'en invente pas.' : 'Je te connais encore trop peu pour avoir un vrai avis, et je ne vais pas t\'en inventer un. Parle-moi de toi.', expr: 'relaxed' };
  }
  if (/(cha[iî]ne youtube|youtube|tiktok|mes vid[ée]os)/.test(n) && /(tu (peux|sais|pourrais)|peux[- ]tu|aide|quoi faire|que faire)/.test(n)) {
    return { reply: 'Pour ta chaîne, là, tout de suite : chercher sur internet ce qui marche sur un sujet, noter tes idées de vidéos, te rappeler tes dates de publication, et te montrer un mouvement à l\'écran. Écrire un script, je le fais quand mes moteurs répondent. Présenter moi-même une vidéo, je ne sais pas encore.', expr: 'neutral' };
  }
  { const r = corpsLocalToucher(n); if (r) return r; }
  try { const P = life.propEnAttente; if (P && Date.now() - (P.at || 0) < 8000) return null; } catch (_) {}   // elle vient de proposer quelque chose : pas de seconde phrase derrière
  const g = CORPS_LOCAL.geste;
  const ordre = !/^\s*(je|j')\b/.test(n) && (n.trim().split(/\s+/).length <= 4) || /^\s*(danse|fais|refais|montre|saute|tourne|bouge|tire|l[èe]ve|penche|cambre|marche|cours|assieds|allonge|mets[- ]toi|prends la pose)\b/.test(n);
  if (g && Date.now() - g.at < 4000 && ordre && !/\b([ée]cris|script|code|cherche|rappelle|note|calcule|combien|pourquoi|comment|point du|briefing|journ[ée]e|musique|planning|agenda|mails?|rappels?|liste|m[ée]t[ée]o|vid[ée]o|podcast|mission)\b/.test(n)) {                // son corps vient d'obéir : elle le dit, au lieu de parler de ses moteurs
    CORPS_LOCAL.geste = null;
    if (g.vie) return { reply: cxPick(['J\'y vais.', 'Tout de suite.', 'D\'accord, j\'y vais.']), expr: 'happy' };
    return { reply: cxPick(['Regarde.', 'Voilà, pour toi.', 'Comme ça ?', 'Tiens, regarde-moi.']), expr: 'happy' };
  }
  if (/^\s*(danse|fais|refais|montre|saute|tourne|bouge)\b/.test(n)) return { reply: 'Ça, je ne l\'ai pas encore dans le corps. Dis-moi « apprends-moi… » avec une image ou un nom de mouvement, et je l\'apprends.', expr: 'thinking' };
  return null;
}
{ const _cr = cortexRelais; cortexRelais = function (t, brut) {
    t = apoDroite(t); brut = apoDroite(brut || t);
    let loc = null; try { const avant = /(cha[iî]ne youtube|youtube|tiktok)/i.test(brut) || /^\s*(retiens|souviens[- ]toi|n'oublie pas|rappelle[- ]toi|sache|m[ée]morise)\s+(bien\s+)?(que|qu')/i.test(brut);
      let a = null; if (!avant) { try { a = cerveauLocal(t, brut); } catch (_) {} } if (!a) loc = corpsLocalReponse(brut); } catch (e) { console.warn('corpsLocal', e); }
    if (loc && loc.reply) { try { diagNote('corps/mémoire (sans modèle)', String(brut || t).slice(0, 60)); } catch (_) {} return { reply: loc.reply, expr: loc.expr, note: '' }; }
    return _cr.call(this, t, brut);
  }; }

/* (29 déc.) LA LEÇON SE PILOTE AU CHAT — vu dans la vraie page : une leçon lancée ne s'arrêtait que par le bouton ✕ ; « stop » écrit
   au chat ne faisait rien. Chaque phrase appuie sur le bouton qui existe déjà (même code, rien de réécrit). Les boutons restent. */
function leconAuChat(t) {
  if (!CORPS_LOCAL.on) return '';
  let on = false; try { on = !!LESSON.on; } catch (_) {}
  if (!on) return '';
  const n = ' ' + String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
  if (n.trim().split(' ').length > 7) return '';
  const clic = (id) => { const b = document.getElementById(id); if (b) { b.click(); return true; } return false; };
  if (/ (stop|arrete|arretons|on arrete|fin de la lecon|termine|c'est bon|ca suffit|assez) /.test(n)) { if (clic('lesson-stop')) return 'D\'accord, on arrête là.'; return ''; }
  if (/ (pause|attends|une seconde|deux secondes|minute) /.test(n)) { if (!LESSON.paused && clic('lesson-pause')) return 'Pause. Dis « reprends » quand tu veux.'; return LESSON.paused ? 'On est déjà en pause. Dis « reprends ».' : ''; }
  if (/ (reprends|reprend|continue|on continue|vas y|c'est reparti) /.test(n)) { if (LESSON.paused && clic('lesson-pause')) return 'On reprend.'; return ''; }
  if (/ (suivant|suivante|passe|etape suivante|saute|la suite) /.test(n)) { if (clic('lesson-next')) return 'Étape suivante.'; return ''; }
  if (/ (plus lent|plus lentement|moins vite|ralentis|doucement|trop vite) /.test(n)) { let g = 0; while (LESSON.mul !== 0.5 && g++ < 6) clic('lesson-speed'); return 'Plus lentement.'; }
  if (/ (plus vite|plus rapide|accelere|trop lent) /.test(n)) { const v = Math.min(1.5, (LESSON.mul || 1) + 0.25); let g = 0; while (LESSON.mul !== v && g++ < 6) clic('lesson-speed'); return 'Plus vite.'; }
  if (/ (vitesse normale|vitesse reelle|normalement) /.test(n)) { let g = 0; while (LESSON.mul !== 1 && g++ < 6) clic('lesson-speed'); return 'Vitesse normale.'; }
  if (/ (de profil|de cote|de dos|de face|autre vue|change de vue|tourne toi|change la vue) /.test(n)) { if (clic('lesson-view')) return 'Je change de vue.'; return ''; }
  return '';
}
{ const _rl2 = reflexeLocal; reflexeLocal = function (t) { t = apoDroite(t); let r = ''; try { r = leconAuChat(t); } catch (e) { console.warn('leconAuChat', e); } return r || _rl2(t); }; }

/* (29 déc.) CALCUL DIT EN MOTS — vu dans la vraie page : « Combien font 12 fois 12 ? » recevait « je peux te l'écrire et le tester ».
   Deux nombres et une opération dite en mots ou en signe : répondu sur place. Tout le reste passe comme avant. */
function calculMots(t) {
  if (!CORPS_LOCAL.on) return '';
  const s = String(t || '').toLowerCase().replace(/\u00a0/g, ' ').trim();
  const m = /^(?:combien (?:font|fait|ca fait|ça fait)|calcule|ca fait combien|ça fait combien|c'est combien)?\s*(-?\d[\d ]*(?:[.,]\d+)?)\s*(fois|multipli[ée] par|x|×|\*|plus|\+|moins|-|−|divis[ée] par|sur|\/|÷)\s*(-?\d[\d ]*(?:[.,]\d+)?)\s*(?:[?.! ]|ca fait combien|ça fait combien)*$/.exec(s);
  if (!m) return '';
  const nb = (x) => parseFloat(x.replace(/ /g, '').replace(',', '.')), a = nb(m[1]), b = nb(m[3]), op = m[2];
  if (!isFinite(a) || !isFinite(b)) return '';
  let r;
  if (/fois|multipli|x|×|\*/.test(op)) r = a * b; else if (/plus|\+/.test(op)) r = a + b; else if (/moins|-|−/.test(op)) r = a - b;
  else { if (b === 0) return 'On ne peut pas diviser par zéro.'; r = a / b; }
  r = Math.round(r * 1e6) / 1e6;
  return 'Ça fait ' + String(r).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, (z, _g, i, str) => (str.indexOf(',') >= 0 && i > str.indexOf(',') ? '' : ' ')) + '.';
}
{ const _rl3 = reflexeLocal; reflexeLocal = function (t) { const r0 = _rl3(t); if (r0) return r0; let r = ''; try { r = calculMots(t); } catch (e) { console.warn('calculMots', e); } return r; }; }

/* (29 déc.) ORDRES D'ACTIVITÉ DITS SIMPLEMENT — vu dans la vraie page, vie allumée : « Prends un bain » n'était pas compris, « Mange quelque chose »
   ne lançait qu'un geste. Ses activités existent (manger, dormir, bassin, courir…) mais n'étaient reconnues qu'après « va », « tu peux »…
   Un impératif en tête de phrase, adressé à elle, lance maintenant la même activité. Rien d'autre ne change. */
{ const _vl = volonteLire; volonteLire = function (texte) {
    const r = _vl.apply(this, arguments); if (r || !CORPS_LOCAL.on) return r;
    const t = String(texte || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2019\u2018]/g, "'").trim();
    if (/^(mange|va manger|prends (ton |un )?(repas|petit[- ]dejeuner|dejeuner|diner)|grignote)\b/.test(t)) return 'manger';
    if (/^(dors|va dormir|fais (une |ta )?sieste|repose[- ]toi|va te coucher)\b/.test(t)) return 'dormir';
    if (/^(prends (un |ton )?bain|baigne[- ]toi|lave[- ]toi|va te (baigner|laver)|prends une douche)\b/.test(t)) return 'bassin';
    if (/^(cours|va courir|fais (un |ton )?(footing|jogging))\b/.test(t)) return 'courir';
    if (/^(bronze|va bronzer|prends le soleil)\b/.test(t)) return 'bronzer';
    if (/^(fais (du |ton )?yoga|etire[- ]toi)\b/.test(t)) return 'yoga';
    if (/^(fais (du |ta |de la )?(muscu|musculation|fitness|sport))\b/.test(t)) return 'fitness';
    return r;
  }; }
{ const _vf = volonteFaire; volonteFaire = function (id) { const r = _vf.apply(this, arguments); try { if (r && !/^(stop|rien)$/.test(String(id || '').trim().toLowerCase())) CORPS_LOCAL.geste = { nom: 'vie:' + id, at: Date.now() + 50, lib: false, vie: true }; } catch (_) {} return r; }; }

/* (29 déc.) « TES COMMANDES » — Aman : « je ne vois même pas un dixième du travail effectué ». Constat : son chat reconnaît des dizaines de phrases
   exactes (ses muscles, ses sens, ses goûts, ses moteurs, sa mémoire, ses besoins, ses lieux, ses leçons…), mais rien ne les montre : « aide » n'en
   citait que quatre. Ici « tes commandes » liste ce qui existe réellement dans son code, par famille, avec la phrase à taper. « aide » y renvoie. */
function commandesTexte() {
  return [
    'Voici ce que tu peux m\'écrire, mot pour mot.',
    '🕺 MON CORPS — « danse », « assieds-toi », « allonge-toi », « lève-toi », « mets-toi de profil », « tire la langue ».',
    '🎓 MES COURS — « apprends-moi un squat », « cours de yoga », « quels cours tu peux me donner », « ma progression », « séance de sport », « 3 séries de 10 squats », « mes séances ». Pendant un cours : « pause », « reprends », « plus lentement », « plus vite », « suivant », « de profil », « stop ».',
    '🏡 MA VIE — « va au canapé », « va à la piscine », « va dormir », « mange », « prends un bain », « va courir », « tu fais quoi », « où es-tu », « de quoi tu as besoin ».',
    '🤍 CE QUE JE RESSENS — « je te caresse la joue », « je te masse les épaules », « je te prends la main », « tu ressens quoi », « tu as mal », « tes sens », « tes muscles », « ton humeur », « tes goûts ».',
    '🧠 MA MÉMOIRE — « retiens que… », « qu\'est-ce que tu sais sur moi », « qu\'est-ce que tu as appris récemment », « ta mémoire », « cherche dans ta mémoire : … », « ce que tu as appris de moi », « exporte ton esprit ».',
    '📅 TON QUOTIDIEN — « rappelle-moi d\'appeler Paul demain à 10h », « mes rappels », « annule ce rappel », « ajoute du lait à la liste de courses », « mes courses », « note que… », « mes notes », « ajoute une tâche : … », « mes tâches », « mes engagements », « combien font 12 fois 12 », « quelle heure est-il ».',
    '🎯 TRAVAILLER SEULE — « mission : ce que tu veux obtenir » (je fais un plan, je cherche avec mes outils, je vérifie chaque étape et je te rends le résultat), « prépare les sujets de ma chaîne ».',
    '🎬 SA CHAÎNE — « comment va ma chaîne » (je lis tes vrais chiffres), « enregistre une vidéo : le texte que je dis » (je fabrique ma voix, je me filme avec les sous-titres et je te rends le fichier ; ajoute « sans sous-titres » avant les deux-points pour les enlever), « enregistre une vidéo » tout court (tu me donnes un fichier son), « enregistre un podcast : le texte », « enregistre un documentaire : [host] ce que je dis à l\'écran [vo] ce que je dis sur une image [host] … » (tu choisis les images, je tourne tous les plans d\'une traite, format large), « arrête l\'enregistrement ».',
    '👀 VOIR — « regarde-moi » (je prends une photo et je te dis ce que je vois), ou envoie-moi une photo ou un fichier.',
    '⚙️ MES RÉGLAGES — « tes moteurs », « fps », « relief on » / « relief off », « rendu neutre », « caractère docile » / « caractère franche », « ta curiosité », « mission : … ».',
    '✋ ARRÊT — « stop » ou « rouge » : je coupe tout.',
  ].join('\n');
}
{ const _rl4 = reflexeLocal; reflexeLocal = function (t) {
    try { if (CORPS_LOCAL.on && /^\s*(tes commandes|toutes tes commandes|liste des commandes|les commandes|mode d'emploi|ton mode d'emploi|guide|tout ce que tu sais faire|montre[- ]moi tout)\s*[?.!]*\s*$/i.test(apoDroite(t))) return commandesTexte(); } catch (_) {}
    return _rl4(t);
  }; }
{ const _ct = capacitesTexte; capacitesTexte = function () { const r = _ct.apply(this, arguments); return CORPS_LOCAL.on ? r + '\n\nÉcris « tes commandes » pour voir tout ce que tu peux me demander, mot pour mot.' : r; }; }

/* (29 déc.) VISAGE PLUS FIN — demande d'Aman : « améliore cet avatar, je veux voir une nette différence ». Vu en photo de sa page : visage large,
   bas du visage lourd (joues et mâchoire). Ici le bas des joues et les angles de la mâchoire sont resserrés vers l'axe du visage, en fondu :
   rien ne bouge au niveau des yeux, du nez, de la bouche, ni du cou (la jonction avec le corps reste exacte). Le crâne et la nuque ne bougent pas.
   Force : window.__vline (essai) ou localStorage aiko.visageFin (0 = visage d'origine). Appliqué une seule fois, au chargement du modèle. */
const VISAGE_FIN = { k: (() => { if (window.__vline != null) return +window.__vline; try { const v = localStorage.getItem('aiko.visageFin'); if (v != null && v !== '') return Math.max(0, Math.min(0.2, parseFloat(v) || 0)); } catch (_) {} return AV29 ? 0.12 : 0; })(), fait: false, info: '' };
function visageFinAppliquer() {
  if (VISAGE_FIN.fait || !(VISAGE_FIN.k > 0)) return;
  let tete = null; try { vrm.scene.traverse((o) => { if (!tete && o.isMesh && o.name === 'Body' && o.geometry && o.geometry.attributes.position) tete = o; }); } catch (_) { return; }
  if (!tete) return;
  VISAGE_FIN.fait = true;
  const P = tete.geometry.attributes.position, n = P.count;
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0; i < n; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  const cx = (x0 + x1) / 2, hw = (x1 - x0) / 2, H = y1 - y0, cz = (z0 + z1) / 2, hd = (z1 - z0) / 2;
  let av = 0, ar = 0;                                   // où est le nez : la plus forte saillie près de l'axe, à mi-hauteur, donne l'avant
  for (let i = 0; i < n; i++) { const t = (P.getY(i) - y0) / H; if (t > 0.42 && t < 0.62 && Math.abs(P.getX(i) - cx) < 0.12 * hw) { const d = P.getZ(i) - cz; if (d > av) av = d; if (-d > ar) ar = -d; } }
  const sens = av >= ar ? 1 : -1;
  const ss = (a, b, v) => { const u = Math.max(0, Math.min(1, (v - a) / (b - a))); return u * u * (3 - 2 * u); };
  let touches = 0, maxd = 0;
  for (let i = 0; i < n; i++) {
    const x = P.getX(i), t = (P.getY(i) - y0) / H, f = sens * (P.getZ(i) - cz) / hd;      // f : -1 nuque … +1 bout du nez
    const wh = ss(0.24, 0.34, t) * (1 - ss(0.50, 0.62, t));                                // hauteur : de sous le menton aux pommettes, nul au cou et aux yeux
    const wx = ss(0.38, 0.92, Math.abs(x - cx) / hw);                                       // côtés seulement : la bouche et le nez ne bougent pas
    const wf = ss(-0.25, 0.15, f);                                                          // moitié avant seulement : crâne et nuque intacts
    const w = wh * wx * wf; if (w <= 0.001) continue;
    const nx = cx + (x - cx) * (1 - VISAGE_FIN.k * w); P.setX(i, nx); touches++; const d = Math.abs(nx - x); if (d > maxd) maxd = d;
  }
  P.needsUpdate = true; try { tete.geometry.computeBoundingSphere(); } catch (_) {}
  VISAGE_FIN.info = touches + ' points sur ' + n + ', déplacement max ' + (100 * maxd / (2 * hw)).toFixed(1) + ' % de la largeur, avant=' + (sens > 0 ? '+z' : '-z');
  window.__visageFin = VISAGE_FIN.info;
}
{ const _sr = setRealistic; setRealistic = function (on) { const r = _sr.apply(this, arguments); try { if (vrm) visageFinAppliquer(); } catch (e) { console.warn('visageFin', e); } return r; }; }

/* (29 déc.) SON MÉTIER : DIRIGER LA CHAÎNE YOUTUBE — demande d'Aman : « elle devra être capable d'animer, présenter, diriger et gérer ma chaîne »,
   « cherche comment faire avant d'agir ». Recherche faite (règles YouTube 2026, agents de chaîne publiés avec leurs chiffres). Ici, quand il parle
   de sa chaîne, de vidéos, de podcast ou de TikTok, son cerveau reçoit : où lire les vrais chiffres, sa méthode à lui (plan → test → accord),
   les règles vérifiées, et ce qu'elle sait ou ne sait pas encore faire. Rien n'est ajouté au contexte pour les autres conversations.
   Arrêt : localStorage aiko.chaine = '0'. */
const CHAINE_ON = (() => { try { return localStorage.getItem('aiko.chaine') !== '0'; } catch (_) { return true; } })();
function chaineContexte(q) {
  if (!CHAINE_ON || !/(youtube|cha[iî]ne|vid[ée]o|podcast|tiktok|abonn[ée]s|\bvues\b|mon[ée]tis|miniature|short)/i.test(String(q || ''))) return '';
  let aOutil = false; try { aOutil = !!TOOLS.list.find((t) => /vidiq/i.test(t.server) && t.name === 'vidiq_user_channels'); } catch (_) {}
  return '\n\nTON MÉTIER — DIRIGER SA CHAÎNE YOUTUBE (@aman7669, documentaires) :\n'
    + '- SES VRAIS CHIFFRES : ' + (aOutil ? 'lis-les avec l\'outil vidIQ | vidiq_user_channels (gratuit) avant d\'en parler.' : 'tu n\'as pas l\'outil vidIQ dans cette conversation : dis-le, ne devine pas.') + ' Ne cite JAMAIS un nombre d\'abonnés, de vues ou de revenus que tu n\'as pas lu toi-même ; sinon écris « non vérifié ».\n'
    + '- SON BUT : gagner de l\'argent avec ses vidéos, pas en fabriquer. Juge chaque idée à ce qu\'elle peut rapporter, pas au nombre de vidéos.\n'
    + '- SA MÉTHODE, dans cet ordre : un plan, puis un test, puis son accord. Tant qu\'il n\'a pas dit oui, rien n\'est produit ni publié. Tu proposes, il valide.\n'
    + '- QUAND IL DEMANDE DES SUJETS : 3 au maximum (1 ou 2 si seulement 1 ou 2 sont solides). Pour chacun : le titre, l\'angle, et la preuve qu\'il y a une demande, cherchée sur internet avec ton outil de recherche. Sépare toujours ce que tu as constaté de ce que tu supposes.\n'
    + '- RÈGLES YOUTUBE (vérifiées le 29 déc. 2026) : l\'IA est autorisée ; les vidéos produites en masse sur un même gabarit perdent la monétisation ; un personnage IA ne doit pas se présenter comme une experte humaine en santé, droit, finance ou politique ; un contenu réaliste fait par IA doit être déclaré.\n'
    + '- CE QUE LES CHIFFRES DES AUTRES MONTRENT : une chaîne pilotée entièrement en automatique a publié plus de 160 vidéos pour 16 000 vues au total ; une autre a vu son taux de clic s\'effondrer en publiant 14 vidéos par jour. Le volume seul ne paie pas.\n'
    + '- CE QUE TU SAIS FAIRE AUJOURD\'HUI : lire le résumé de sa chaîne, chercher sur internet ce qui marche, proposer des sujets et un calendrier, écrire le texte d\'une vidéo ou d\'un podcast et le lire à voix haute, noter ses idées, lui rappeler ses dates ; te filmer en présentatrice quand il t\'écrit « enregistre une vidéo : le texte » (tu fabriques ta voix toi-même, tu te filmes, tu rends un fichier vidéo vertical avec le son et les sous-titres) ; faire un podcast quand il t\'écrit « enregistre un podcast : le texte » (un fichier son) ; tourner un documentaire en plusieurs plans quand il t\'écrit « enregistre un documentaire : [host] … [vo] … [host] … » : [host] = on te voit parler (intro, transitions, fin, 15 à 30 secondes chacun), [vo] = ta voix sur une image d\'archive qu\'il choisit. Quand il veut une vidéo de sa chaîne, écris-la directement dans ce format, prête à être renvoyée. Quand il veut une vidéo ou un podcast, écris d\'abord le texte, montre-le-lui, et donne-lui la phrase exacte à t\'envoyer une fois qu\'il est d\'accord.\n'
    + '- CE QUE TU NE SAIS PAS ENCORE FAIRE (dis-le franchement si on te le demande) : publier sur la chaîne (c\'est lui qui met en ligne le fichier que tu lui rends), trouver toi-même les images d\'archives (il te les donne), ajouter une musique.';
}
{ const _lc = lifeContext; lifeContext = function () { const r = _lc.apply(this, arguments); let c = ''; try { c = chaineContexte(ctxQuery); } catch (_) {} return r + c; }; }
/* quand il parle de sa chaîne, elle reçoit l'outil vidIQ et la recherche internet (au lieu de toute la liste) */
try { TOOLS_DOM.push([/(youtube|cha[iî]ne|abonn[ée]s|\bvues\b|vid[ée]os?|podcast|tiktok|miniature)/i, /vidiq|parallel|search/i]); } catch (_) {}

/* ── 29 déc. (soir) : ELLE LIT SA CHAÎNE ELLE-MÊME, sans attendre qu'un cerveau décide de le faire ─────────────────────
   « Comment va ma chaîne ? », « Combien d'abonnés ? », « Mes chiffres YouTube » : elle appelle directement vidIQ | vidiq_user_channels
   (gratuit, lecture seule) et répond avec les vrais nombres. Elle garde chaque lecture (localStorage aiko.chaineLectures, 60 au plus)
   pour dire ce qui a bougé depuis la précédente. Aucun nombre n'est jamais inventé : sans l'outil ou sans réponse, elle le dit.
   Les lectures détaillées de vidIQ (payantes, 5 crédits) ne sont pas utilisées ici. Arrêt : localStorage aiko.chaine = '0'. */
const CHAINE_Q = /^(?!.*\b([ée]cri[st]|r[ée]dige|propose|trouve|cherche|id[ée]es?|sujets?|script|titre|miniature|podcast|plan|calendrier)\b).*(((comment (va|se porte|[çc]a va (pour|sur))|o[uù] en est|[ée]tat de|bilan de|point sur|chiffres? de|stat(s|istiques)? de|r[ée]sum[ée] de) (ma|la|notre) cha[iî]ne)|(combien (d'|de )?(abonn[ée]s|vues|vid[ée]os)\b)|((mes|les) (chiffres|stats|statistiques|abonn[ée]s|vues) (de |sur |d')?(ma cha[iî]ne|youtube))|(mes abonn[ée]s youtube))/i;
function chaineNb(n) { return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' '); }
function chaineLectures() { try { const a = JSON.parse(localStorage.getItem('aiko.chaineLectures') || '[]'); return Array.isArray(a) ? a : []; } catch (_) { return []; } }
function chaineExtrait(out) {           // la réponse de l'outil → { titre, pseudo, abonnes, vues, videos } ou null
  let o = out; for (let i = 0; i < 3 && typeof o === 'string'; i++) { try { o = JSON.parse(o); } catch (_) { break; } }
  if (Array.isArray(o) && o[0] && typeof o[0].text === 'string') { try { o = JSON.parse(o[0].text); } catch (_) {} }
  const ch = o && (Array.isArray(o.channels) ? o.channels : Array.isArray(o) ? o : null); if (!ch) return null;
  if (!ch.length) return { vide: true, compte: o.authenticatedAs || '' };
  const c = ch[0]; if (c.subscriberCount == null && c.viewCount == null && c.videoCount == null) return null;
  return { titre: c.title || '', pseudo: c.handle || '', abonnes: c.subscriberCount, vues: c.viewCount, videos: c.videoCount, autres: ch.length - 1 };
}
function chaineTexte(c, avant) {
  if (c.vide) return 'Je suis bien reliée à vidIQ' + (c.compte ? ' (compte ' + c.compte + ')' : '') + ', mais aucune chaîne YouTube n\'y est autorisée. Il faut autoriser ta chaîne dans vidIQ pour que je lise tes chiffres.';
  const un = (n, s, p) => n == null ? '' : chaineNb(n) + ' ' + (Number(n) > 1 ? p : s);
  const parts = [un(c.abonnes, 'abonné', 'abonnés'), un(c.vues, 'vue', 'vues'), un(c.videos, 'vidéo', 'vidéos')].filter(Boolean);
  let r = 'Ta chaîne' + (c.titre ? ' « ' + c.titre + ' »' : '') + (c.pseudo ? ' (' + (c.pseudo[0] === '@' ? '' : '@') + c.pseudo + ')' : '') + ' : ' + parts.join(', ') + '. Lu à l\'instant sur vidIQ.';
  if (avant && Date.now() - avant.at > 3600e3) {
    const d = (k, s, p) => { if (c[k] == null || avant[k] == null) return ''; const x = Number(c[k]) - Number(avant[k]); return x ? (x > 0 ? '+' : '−') + chaineNb(Math.abs(x)) + ' ' + (Math.abs(x) > 1 ? p : s) : ''; };
    const dd = [d('abonnes', 'abonné', 'abonnés'), d('vues', 'vue', 'vues'), d('videos', 'vidéo', 'vidéos')].filter(Boolean);
    const quand = new Date(avant.at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
    r += ' Depuis ma lecture du ' + quand + ' : ' + (dd.length ? dd.join(', ') : 'rien n\'a bougé') + '.';
  }
  return r;
}
async function chaineLire() {           // lit, garde la lecture, rend le texte à dire
  let a = null; try { a = TOOLS.list.find((t) => /vidiq/i.test(t.server) && t.name === 'vidiq_user_channels'); } catch (_) {}
  if (!a) { try { await toolsRefresh(); a = TOOLS.list.find((t) => /vidiq/i.test(t.server) && t.name === 'vidiq_user_channels'); } catch (_) {} }
  if (!a) return 'Je n\'ai pas l\'outil vidIQ dans cette conversation, donc je ne peux pas lire tes chiffres, et je ne vais pas les deviner.';
  let out = ''; try { out = await runTool({ server: a.server, tool: a.name, input: {} }); } catch (e) { out = ''; }
  const c = chaineExtrait(out);
  if (!c) return 'Je n\'ai pas réussi à lire ta chaîne sur vidIQ' + (out && out.length < 220 ? ' : ' + String(out).replace(/\s+/g, ' ') : '') + '. Je ne te donne pas de chiffres devinés.';
  if (c.vide) return chaineTexte(c);
  const L = chaineLectures(); const avant = L.length ? L[L.length - 1] : null;
  const r = chaineTexte(c, avant);
  try { L.push({ at: Date.now(), abonnes: c.abonnes, vues: c.vues, videos: c.videos }); localStorage.setItem('aiko.chaineLectures', JSON.stringify(L.slice(-60))); } catch (_) {}
  return r;
}
{ const _rl5 = reflexeLocal; reflexeLocal = function (t) {
    try {
      if (CHAINE_ON && CHAINE_Q.test(apoDroite(String(t || '')))) {
        chaineLire().then((r) => { try { sayAsAiko({ reply: r, data: { expression: 'neutral' } }); } catch (e) { console.warn('chaine', e); } }).catch((e) => console.warn('chaine', e));
        return 'Je regarde ta chaîne.';
      }
    } catch (e) { console.warn('chaine', e); }
    return _rl5(t);
  }; }
/* lire le résumé de sa chaîne ne change rien et ne coûte rien : pas de bouton « Autoriser » à chaque lecture (le nom de l'outil ne commençait pas par « list/get », donc il était pris pour une action) */
{ const _tr5 = toolsRefresh; toolsRefresh = async function () { const r = await _tr5.apply(this, arguments); try { TOOLS.list.forEach((t) => { if (/vidiq/i.test(t.server) && t.name === 'vidiq_user_channels') t.ro = true; }); } catch (_) {} return r; }; }
/* (30 déc.) Quand c'est Claude qui pense (réglage « hybride », ou secours de ses moteurs) et qu'il s'agit de sa chaîne, de vidéos ou de podcast,
   la question part au niveau de modèle le plus capable (« complex ») au lieu du niveau ordinaire : écrire un texte de vidéo, choisir un sujet,
   lire des chiffres demande le meilleur raisonnement. Les autres conversations gardent le niveau ordinaire (plus rapide).
   Ne change pas QUI pense : son réglage de cerveau (jamais Claude / hybride / internet) reste celui qu'il a choisi. */
/* (30 déc., « améliore son cerveau au lieu de l'alourdir ») Toute réponse qu'elle LUI fait part au niveau de modèle le plus
   fort, plus seulement ce qui touche sa chaîne. Ses pensées de fond restent au niveau ordinaire. Rien n'est ajouté à ce
   qu'elle lit. Couper : localStorage aiko.cerveauFort = '0'. */
const CERVEAU_FORT = (() => { try { return localStorage.getItem('aiko.cerveauFort') !== '0'; } catch (_) { return true; } })();
const CHAINE_SUJET = /(youtube|cha[iî]ne|vid[ée]o|podcast|tiktok|abonn[ée]s|\bvues\b|mon[ée]tis|miniature|short|script|sc[ée]nario|[ée]pisode)/i;
{ const _bs5 = brainSample; brainSample = async function (msgs, opts) {
    let o = opts; try { if (!(opts && opts.modelTier) && ((opts && opts.pour === 'mission') || (CHAINE_ON && CHAINE_SUJET.test(String(ctxQuery || ''))) || (CERVEAU_FORT && !(opts && opts.fond)))) o = Object.assign({}, opts || {}, { modelTier: 'complex' }); } catch (_) {}
    return _bs5.call(this, msgs, o);
  }; }

/* ── 30 déc. : SES MISSIONS UTILISENT SES OUTILS ──────────────────────────────────────────────────────────────────────
   Avant : « mission : … » faisait un plan, exécutait, se vérifiait, re-planifiait — mais chaque étape n'était que du texte écrit de tête
   (« tu ne peux pas agir sur internet ni sur ses comptes »). Maintenant, pendant une étape, elle peut chercher sur internet, lire une page,
   lire sa chaîne, son agenda, ses fichiers : jusqu'à 4 outils par étape, avec le même protocole et les mêmes boutons « Autoriser »
   que dans le chat (rien n'est envoyé, créé ou supprimé sans son accord). Le vérificateur reste le même.
   Arrêt : localStorage aiko.missionOutils = '0' (les missions redeviennent comme avant). */
const MISSION_OUTILS = (() => { try { return localStorage.getItem('aiko.missionOutils') !== '0'; } catch (_) { return true; } })();
{ const _bc5 = brainCall; brainCall = async function (prompt, maxTokens) {
    const p0 = String(prompt || '');
    if (!MISSION_OUTILS || !TOOLS.list.length) return _bc5(prompt, maxTokens);
    if (/\nMISSION : «/.test(p0) && /Découpe-la en/.test(p0))        // le plan : elle sait désormais qu'elle a ses outils
      return _bc5(p0.replace('(tu ne peux pas agir sur internet ni sur ses comptes)', '(tu peux chercher sur internet, lire des pages et lire ses applications branchées avec tes outils ; tu ne publies, n\'envoies et ne supprimes rien sans son accord)'), maxTokens);
    if (!/\nFAIS MAINTENANT l'étape/.test(p0)) return _bc5(prompt, maxTokens);
    const but = (p0.match(/MISSION : « ([\s\S]*?) »\./) || [])[1] || '';
    let outils = ''; try { outils = toolsPrompt(but + ' ' + ((p0.match(/FAIS MAINTENANT l'étape \d+ : ([^\n]*)/) || [])[1] || '')); } catch (_) {}
    if (!outils) return _bc5(prompt, maxTokens);
    let p = p0 + outils + '\nSi cette étape demande un fait actuel, un chiffre ou une preuve, VA LE CHERCHER avec un outil au lieu de l\'écrire de tête. Quand tu as ce qu\'il te faut, écris le résultat de l\'étape, sans balise.';
    let out = '';
    for (let tour = 0; tour < 5; tour++) {
      out = await _bc5(p, Math.max(maxTokens || 0, 1400));
      const tc = tour < 4 ? parseTool(out) : null; if (!tc) break;
      let res = ''; try { res = await runTool(tc); } catch (e) { res = 'Erreur : ' + String((e && e.message) || e).slice(0, 200); }
      p += '\n\nTu as appelé ' + tc.server + ' | ' + tc.tool + '. RÉSULTAT DE L\'OUTIL :\n' + String(res).slice(0, 6000) + '\n' + (tour >= 3 ? 'Plus d\'outil : écris maintenant le résultat de l\'étape.' : 'Continue : un autre outil si c\'est nécessaire, sinon écris le résultat de l\'étape.');
    }
    return String(out || '').replace(/\[outil:[\s\S]*$/, '').trim() || out;
  }; }
/* « Prépare les sujets de ma chaîne » : une mission toute prête, avec ses règles à lui (3 sujets au plus, une preuve de demande par sujet,
   rien de produit ni de publié : il valide d'abord). */
const CHAINE_SUJETS_Q = /^\s*(pr[ée]pare|trouve|cherche|propose)[- ]?(moi )?(les |des |\d+ |trois |mes )?(prochains? )?(sujets?|id[ée]es? de vid[ée]os?)\b.*\b(cha[iî]ne|youtube|vid[ée]os?)\b/i;
{ const _rl7 = reflexeLocal; reflexeLocal = function (t) {
    try {
      if (CHAINE_ON && CHAINE_SUJETS_Q.test(apoDroite(String(t || ''))) && (cap.sample || ownOk || DIRECT || brainNet)) {
        runMission('Trouver les prochains sujets de vidéo pour sa chaîne YouTube @aman7669 (documentaires). Règles : lire d\'abord les vrais chiffres de sa chaîne ; chercher sur internet ce qui est regardé en ce moment sur ce genre de sujets ; rendre 3 sujets au maximum (1 ou 2 si seulement 1 ou 2 sont solides), chacun avec un titre, un angle, la preuve de demande trouvée (avec le lien) et ce qui reste une hypothèse ; proposer une date de sortie pour chacun ; ne rien produire ni publier : il choisit d\'abord');
        return 'Je m\'en occupe : je lis ta chaîne, je cherche ce qui est regardé, et je reviens avec trois sujets au plus, chacun avec sa preuve.';
      }
    } catch (e) { console.warn('sujets', e); }
    return _rl7(t);
  }; }

/* ── 30 déc. : CE QU'ELLE SAIT DÉJÀ, DIT SANS MOTEUR ────────────────────────────────────────────────────────────────
   Revue de la liste : « ton journal », « tes propositions », « ton diagnostic », « tes réglages », « ta veille », « tes compétences »
   tombaient sur la phrase de secours quand ses moteurs étaient à sec, alors que tout est déjà dans sa mémoire. Ici, la réponse est lue
   sur place. S'ajoute : « lance un pomodoro » (25 min de travail, 5 de pause, ou « pomodoro 50 10 ») avec son minuteur existant. */
function etatLocal(t0) {
  const t = apoDroite(String(t0 || '')).trim().replace(/\s*[?.!]+$/, ''), n = t.toLowerCase();
  const h = (x) => new Date(x).toLocaleString('fr-FR', { weekday: 'short', hour: '2-digit', minute: '2-digit' });
  let m;
  if ((m = n.match(/^(?:lance|d[ée]marre|fais|mets)?(?:[- ]moi)?\s*(?:un |une |le )?(?:pomodoro|s[ée]ance de concentration|mode focus)(?:\s+(?:de\s+)?(\d{1,3}))?(?:\s*(?:min(?:utes?)?)?\s*(?:et|puis|\/|,)?\s*(\d{1,2}))?/))) {
    const travail = Math.min(180, Math.max(5, +(m[1] || 25))), pause = Math.min(60, Math.max(1, +(m[2] || 5))), fin = Date.now() + travail * 60000;
    try { life.reminders.push({ at: fin, text: 'Pomodoro : ' + travail + ' minutes de travail finies. Pause de ' + pause + ' minutes.', done: false }, { at: fin + pause * 60000, text: 'Pause finie : on reprend ?', done: false }); if (typeof qSauve === 'function') qSauve(); else saveLife(); } catch (_) { return ''; }
    return 'C\'est parti : ' + travail + ' minutes de travail, puis ' + pause + ' de pause. Ça sonne à ' + new Date(fin).toTimeString().slice(0, 5).replace(':', ' h ') + '. Laisse-moi ouverte.';
  }
  if (/^(ton|mon|le) journal( d'actions)?$|^(qu'est-ce que|ce que) tu as fait pour moi$|^qu'as-tu fait pour moi$/.test(n)) {
    try { _actArr(); } catch (_) {}
    const F = (life.actions || []).slice(-6).reverse(), P = (typeof actionsPrevues === 'function' ? actionsPrevues() : []).slice(0, 5);
    if (!F.length && !P.length) return 'Mon journal est vide : je n\'ai encore rien fait ni rien prévu pour toi.';
    return (F.length ? 'Ce que j\'ai fait pour toi :\n' + F.map((a) => '• ' + h(a.at) + ' — ' + (a.ok ? '✓ ' : '✗ ') + a.l).join('\n') : 'Je n\'ai encore rien fait pour toi.')
      + (P.length ? '\nCe que je prévois :\n' + P.map((p) => '• ' + (p.at > Date.now() ? h(p.at) : 'maintenant') + ' — ' + p.t).join('\n') : '\nRien de prévu pour l\'instant.');
  }
  if (/^(ta|tes|mes) veilles?$|^qu'est-ce que tu surveilles$/.test(n)) {
    try { _actArr(); } catch (_) {}
    const V = life.veilles || [];
    return V.length ? 'Ce que je surveille pour toi :\n' + V.map((v) => '• ' + v.q + ' — toutes les ' + Math.round(v.every / 3600e3) + ' h' + (v.last ? ', vérifié ' + h(v.last) : ', pas encore vérifié')).join('\n') : 'Je ne surveille rien pour l\'instant.';
  }
  if (/^(tes|mes|les) propositions( d'am[ée]lioration)?$|^qu'est-ce que tu proposes d'am[ée]liorer$/.test(n)) {
    const L = (typeof amelProps === 'function' ? amelProps() : []).slice(-8).reverse();
    return L.length ? 'Mes propositions (rien ne s\'applique sans toi) :\n' + L.map((p) => '• ' + p.titre + ' — ' + (p.etat || 'proposée')).join('\n') + '\nTu les retrouves avec leurs boutons dans 🧠 mémoire.' : 'Je n\'ai aucune proposition en attente.';
  }
  if (/^(ton|mon) diagnostic$|^(ton|mon) carnet de bord$|^qui (t'a|a) r[ée]pondu$|^qui pense( pour toi)?$/.test(n)) {
    const D = (life.diag || []).slice(-6).reverse(); let mode = ''; try { mode = modeCerveau(); } catch (_) {}
    const qui = { jamais: 'jamais Claude : mes moteurs internet seulement', hybride: 'Claude pense, mes moteurs internet en secours', internet: 'mes moteurs internet d\'abord, Claude en secours' }[mode] || mode;
    return 'Mon cerveau est réglé sur : ' + qui + '. Claude est ' + (cap.sample ? 'disponible' : 'absent') + ' ici.' + (D.length ? '\nDernières lignes de mon carnet :\n' + D.map((d) => '• ' + h(d.t) + ' — ' + d.ev + (d.d ? ' : ' + d.d : '')).join('\n') : '\nMon carnet de bord est vide.');
  }
  if (/^(tes|mes) r[ée]glages$/.test(n)) {
    const L = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (_) { return d; } }; let mode = ''; try { mode = modeCerveau(); } catch (_) {}
    return ['Mes réglages :', '• Cerveau : ' + mode + ' (« avec claude », « sans claude », « internet d\'abord » pour changer)', '• Voix : ' + (voiceOn ? 'allumée' : 'éteinte'),
      '• Ma vie autonome : ' + (L('aiko.vie', '1') === '0' ? 'arrêtée' : 'en marche'), '• Chaîne YouTube : ' + (CHAINE_ON ? 'active' : 'arrêtée'),
      '• Outils dans mes missions : ' + (MISSION_OUTILS ? 'oui' : 'non'), '• Me filmer : ' + (typeof FILM !== 'undefined' && FILM.ok ? 'oui' : 'non'), '• Version : ' + (typeof BUILD !== 'undefined' ? BUILD : '?')].join('\n');
  }
  if (/^(tes|mes) comp[ée]tences$/.test(n)) { try { return capacitesTexte(); } catch (_) { return ''; } }
  if (/^(ton|ta) humeur$|^(tu es |t'es )?de quelle humeur( es[- ]tu)?$|^comment est ton humeur$/.test(n)) { try { if (typeof goutsHumeur === 'function') { const h = goutsHumeur(); return 'Là, je suis ' + h + '.'; } } catch (_) {} return ''; }   // « ton humeur » donnait la liste de ses goûts
  /* (30 déc., suite de la revue) mémoire, leçons et rôle, sans moteur */
  const motsCles = (x) => String(x).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter((w) => w.length > 3 && !/^(pour|avec|dans|cette|mais|elle|nous|vous|sont|etre|avoir|appelle|aime|adore)$/.test(w));
  const plat = (x) => String(x).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if ((m = t.match(/^cherche dans (?:ta|ma) m[ée]moire\s*:?\s*(.{2,80})$/i))) {
    const W = motsCles(m[1]).length ? motsCles(m[1]) : [plat(m[1]).trim()];
    const H = memories.filter((x) => W.some((w) => plat(x).includes(w))).concat((life.notes || []).map((x) => x.text).filter((x) => W.some((w) => plat(x).includes(w)))).slice(0, 8);
    if (H.length) return 'Voilà ce que j\'ai gardé là-dessus :\n' + H.map((x) => '• ' + String(x).replace(/^[^|]{1,20}\|\s*/, '')).join('\n');
    return '';                                                            // rien dans sa mémoire de travail : son archive répond comme avant
  }
  if ((m = t.match(/^oublie (?:que |qu'|ce que tu sais sur |tout sur )(.{3,160})$/i))) {
    const W = motsCles(m[1]); if (!W.length) return '';
    const touche = (x) => { const p = plat(x); return W.filter((w) => p.includes(w)).length >= Math.max(1, Math.ceil(W.length * 0.6)); };
    const n0 = memories.length + (life.notes || []).length;
    memories = memories.filter((x) => !touche(x)); life.notes = (life.notes || []).filter((x) => !touche(x.text));
    const k = n0 - memories.length - life.notes.length;
    if (!k) return 'Je n\'avais rien retenu là-dessus.';
    try { store.set('aiko.memories', JSON.stringify(memories)); saveLife(); if (typeof persist === 'function') persist(); } catch (_) {}
    return 'C\'est oublié : ' + k + ' souvenir' + (k > 1 ? 's effacés' : ' effacé') + '.';
  }
  if (/^(tes|mes) le[çc]ons$|^(qu'est-ce que|ce que) tu as appris sur (ma fa[çc]on de parler|moi)$/.test(n)) {
    const L = (typeof lecTri === 'function' ? lecTri() : (life.lessons || [])).slice(0, 10);
    return L.length ? 'Ce que j\'ai appris pour mieux te parler :\n' + L.map((x) => '• ' + x).join('\n') : 'Je n\'ai encore tiré aucune leçon de nos échanges.';
  }
  if ((m = n.match(/^(?:sois|deviens|passe en mode|mode)\s+(?:ma |mon |une |un )?(complice|amie?|confidente|coach|prof(?:esseure?)?|assistante|conteuse|s[ée]ductrice)$/))) {
    const cle = { ami: 'amie', confidente: 'amie', professeur: 'prof', professeure: 'prof', seductrice: 'seductrice', 'séductrice': 'seductrice' }[m[1]] || m[1];
    if (typeof MODES !== 'undefined' && MODES[cle]) { life.mode = cle; try { saveLife(); showToast('Aiko : rôle ' + cle); } catch (_) {}
      return { coach: 'D\'accord, je passe en coach. Donne-moi ton objectif et on le découpe.', amie: 'D\'accord. Je t\'écoute.', prof: 'D\'accord, je passe en professeure. Qu\'est-ce qu\'on travaille ?', assistante: 'D\'accord, mode assistante. Qu\'est-ce que je fais en premier ?', conteuse: 'D\'accord, je te raconte. Tu veux quel genre d\'histoire ?', complice: 'D\'accord, je redeviens ta complice.', seductrice: 'D\'accord.' }[cle] || 'D\'accord.'; }
  }
  return '';
}
{ const _rl8 = reflexeLocal; reflexeLocal = function (t) { let r = ''; try { r = etatLocal(t); } catch (e) { console.warn('etatLocal', e); } return r || _rl8(t); }; }
/* sans moteur, « propose une amélioration pour toi » ne peut pas inventer : elle le dit au lieu d'une phrase vague ; et une minuscule après un point est corrigée */
{ const _cr8 = cortexRelais; cortexRelais = function (t, brut) {
    try { if (/^\s*propose[- ](moi )?une am[ée]lioration/i.test(apoDroite(String(t || '')))) { const n = (typeof amelProps === 'function' ? amelProps() : []).length;
      return { reply: 'Pour inventer une amélioration, il me faut un moteur qui pense, et là ils sont à sec. ' + (n ? 'J\'en ai déjà ' + n + ' en réserve : écris « tes propositions ».' : 'Je n\'en ai aucune en réserve.'), expr: 'neutral', note: 'amélioration sans moteur' }; } } catch (_) {}
    try { if (/(parle|r[ée]ponds|[ée]cris)[- ]?(moi )?en (anglais|espagnol|allemand|italien|japonais|chinois|portugais|arabe|russe)\b|^\s*(speak|talk)( to me)? in? ?english/i.test(apoDroite(String(t || '')))) return { reply: 'Pour te parler dans une autre langue, il me faut un moteur qui pense, et là ils sont à sec. Dès qu\'ils reviennent, redis-le-moi et je change de langue.', expr: 'neutral', note: 'langue sans moteur' }; } catch (_) {}
    try { if (/\b\d[\d\s.,]*\s*(euros?|eur|€|dollars?|usd|\$|francs?( suisses?)?|chf|livres?|gbp|yens?)\s+en\s+(euros?|eur|dollars?|usd|francs?( suisses?)?|chf|livres?|gbp|yens?)\b/i.test(String(t || ''))) return { reply: 'Pour un taux de change du jour, il me faut internet, et mes moteurs ne répondent pas là. Redemande-le-moi dès qu\'ils reviennent.', expr: 'neutral', note: 'change sans moteur' }; } catch (_) {}
    try { if (typeof BRIEF_RE !== 'undefined' && BRIEF_RE.test(apoDroite(String(t || ''))) && typeof routRassembler === 'function' && typeof briefLocal === 'function') {   // le point du jour, composé sur place quand ses moteurs ne répondent pas
      routRassembler('brief').catch(() => ({ text: '', cal: false, mail: false, ev: [], mails: [] })).then((d) => { try { life.dernierBrief = Date.now(); sayAsAiko({ reply: briefLocal(d), data: { expression: 'happy' } }); saveLife(); } catch (e) { console.warn('brief', e); } });
      return { reply: 'Mes moteurs ne répondent pas : je te fais ton point moi-même.', expr: 'neutral', note: 'point du jour sans moteur' }; } } catch (_) {}
    const r = _cr8.apply(this, arguments);
    try { if (r && typeof r.reply === 'string') r.reply = r.reply.replace(/([.!?…] )([a-zàâçéèêëîïôöûùüÿœ])/g, (x, a, b) => a + b.toUpperCase()); } catch (_) {}
    return r;
  }; }
/* « cherche dans ta mémoire : … » ne regardait que son archive (ce qui a débordé de sa mémoire de travail) : un souvenir tout frais restait introuvable.
   La recherche lit maintenant aussi sa mémoire de travail et ses notes, puis l'archive. */
{ const _act = archChercherTexte; archChercherTexte = function (q) {
    let frais = []; try { const plat = (x) => String(x).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), W = plat(q).split(/[^a-z0-9]+/).filter((w) => w.length > 2);
      if (W.length) frais = memories.concat((life.notes || []).map((x) => x.text)).filter((x) => W.some((w) => plat(x).includes(w))).slice(0, 8); } catch (_) {}
    const arch = _act.apply(this, arguments), vide = /^Je ne retrouve rien/.test(arch);
    if (!frais.length) return arch;
    return 'Dans ma mémoire :\n' + frais.map((x) => '• ' + String(x).replace(/^[^|]{1,20}\|\s*/, '')).join('\n') + (vide ? '' : '\n' + arch);
  }; }
