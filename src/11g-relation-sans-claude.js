/* ══ LE RELATIONNEL SANS CLAUDE (30 déc., « construis le cerveau d'Aiko pour qu'elle ne dépende pas de Claude au niveau
   relationnel » — « normalement on l'a déjà fait ») ══
   C'était fait : son cortex local vivant (cerveauLocal, src/04) compose ses réponses depuis son état réel, sans aucun
   modèle. Mais il ne servait que hors connexion ou quand tout le reste échouait : dans Claude, même « ça va ? » partait à
   Claude. Maintenant : un message qui n'est pas une tâche, auquel son cortex local sait répondre avec assurance, reçoit
   SA réponse à elle, sans appel à Claude. Les tâches (agenda, recherche, chaîne, code, document joint, image…) et tout ce
   que son cortex ne sait pas traiter continuent comme avant.
   « relation avec claude » coupe, « relation sans claude » remet. Réglage : localStorage aiko.relationLocale ('0' = coupé). */
const RELATION_TACHE = /(rappel|agenda|calendrier|rendez[- ]vous|r[ée]union|mails?\b|gmail|drive|notion|cherch|recherch|renseign|internet|\bweb\b|m[ée]t[ée]o|actualit|\bnews\b|r[ée]dig|[ée]cri[srtv]|tradui|organis|planifi|planning|calcul|r[ée]sum|\bcode|programm|achat|ach[eè]t|\bprix\b|t[âa]ches?\b|mission|devoir|projet|travail|business|entreprise|lexa|factur|budget|horaire|itin[ée]raire|recette|\bnotes?\b|retiens|souvien|n'oublie|\bliste|pr[ée]vien|surveill|selfie|photo|suivi|relanc|pr[ée]par|envoi|envoy|r[ée]serv|command|v[ée]rifi|analys|compar|trouve|youtube|cha[iî]ne|vid[ée]o|podcast|tiktok|abonn[ée]|miniature|script|sujets?\b|mon[ée]tis|\bvues\b|apprends|[ée]tudie|explique|pourquoi|comment (on|faire|fonctionne)|c'est quoi|qu'est[- ]ce que|combien|quand est|o[uù] est|qui est|fiche|document|fichier|point du jour|briefing|pomodoro|s[ée]ance)/i;
/* (31 déc.) Coupé par défaut : il a trouvé Aiko « pire qu'avant, encore plus censurée » avec ce réglage allumé — ses phrases
   locales sont plus sages que ce qu'il attend d'elle. Elle ne répond à la place de Claude que s'il le demande (« relation sans claude »). */
function relationOk() { try { return localStorage.getItem('aiko.relationLocale') === '1'; } catch (_) { return false; } }
function relationLocale(t, text, joint) {
  try {
    if (!relationOk() || joint || window.__ctxComplet) return null;
    if (!(cap && cap.sample)) return null;   // (30 déc.) seulement là où Claude penserait à sa place : hors de Claude, ses moteurs gardent la parole, avec tout son caractère
    const s = String(text || ''); if (!s.trim() || s.length > 200) return null;
    if (RELATION_TACHE.test(s) && !(filActif() && !/\?/.test(s) && !FIL_ORDRE.test(s))) return null;   // au milieu d'un échange qu'elle a ouvert, « trop de travail » est une confidence, pas une tâche
    const loc = cerveauLocal(t, text);
    return loc && loc.reply && (loc.conf == null || loc.conf >= 0.7) ? loc : null;
  } catch (_) { return null; }
}
{ const _rlR = reflexeLocal; reflexeLocal = function (t) {
    try { const n = apoDroite(String(t || '')).trim().toLowerCase().replace(/\s*[?.!]+$/, '');
      if (/^relation (sans|avec) claude$/.test(n)) { const sans = /sans/.test(n); try { localStorage.setItem('aiko.relationLocale', sans ? '1' : '0'); } catch (_) {}
        return sans ? 'C\'est moi qui te réponds pour tout ce qui est entre nous, sans Claude. Il ne sert plus que pour les tâches.' : 'D\'accord : Claude répond aussi quand on discute, comme avant.'; }
    } catch (_) {}
    return _rlR(t); }; }

/* ══ ELLE SUIT LE FIL DE CE QU'ELLE VIENT DE DIRE (30 déc., « prends exemple sur des cerveaux déjà construits ») ══
   Repris de ChatScript (Bruce Wilcox, moteur de dialogue à règles, sans modèle) : une « rejoinder » est une règle qui
   répond à ce que l'autre dit EN RÉPONSE à ce que le bot vient de dire. Son cortex local n'en avait pas : elle demandait
   « Toi, ta journée ? », il répondait « fatigué », et la réponse partait à Claude ou tombait à côté.
   Ici : quand sa dernière réplique locale finissait par une question, elle retient laquelle (4 minutes) ; la réponse
   qu'il y fait est lue comme telle (ça va mal / ça va bien / autre), elle y répond et relance, sur trois échanges au
   plus. Une vraie question de sa part, ou une tâche, ferme le fil. Aucun modèle, aucun appel réseau. */
const FIL = { q: null, at: 0, niv: 0 };
const FIL_NEG = /(fatigu|crev|[ée]puis|\bhs\b|dur\b|dure\b|long\b|longue|nul\b|nulle|bof|gal[èe]re|stress|\bmal\b|pas top|pas terrible|pas ouf|chiant|relou|triste|d[ée]prim|[ée]nerv|sao[uû]l|marre|compliqu|merd|pourri|vid[ée]\b|\bseul\b|angoiss|inqui|d[ée][çc]u)/i;
const FIL_POS = /(bien\b|super|top\b|cool|g[ée]nial|tranquille|nickel|impec|parfait|content|heureux|en forme|p[ée]p[èe]re|pas mal|[çc]a roule|excellent|la p[êe]che|motiv|fier)/i;
/* Peaufinage (30 déc.) : même au milieu d'un échange, une phrase qui COMMENCE par un ordre de travail (« cherche… », « prépare… »)
   est une tâche et part comme avant ; ce qu'il confie est noté dans son journal (« ton journal »), pour qu'il en reste une trace. */
const FIL_ORDRE = /^\s*(?:tu peux |peux[- ]tu |stp |s'il te pla[iî]t |aiko,? )?(rappelle|cherche|recherche|trouve|envoie|[ée]cris|r[ée]dige|r[ée]sume|traduis|calcule|pr[ée]pare|organise|planifie|v[ée]rifie|analyse|compare|regarde (?:mes|mon|ma|sur|dans)|lis |ouvre|lance|ajoute|note |apprends|[ée]tudie|enregistre|dis[- ]moi|donne[- ]moi|fais[- ]moi (?:un|une|le|la|mon|ma)|montre[- ]moi (?:mes|mon|ma))/i;
function filActif() { return !!FIL.q && Date.now() - FIL.at < 240000; }
function filNoter(r) {
  const t = r && r.reply ? String(r.reply) : '';
  if (r && r.fil !== undefined) { FIL.q = r.fil; FIL.at = Date.now(); if (!r.fil) FIL.niv = 0; return; }
  const q = /grosse journ[ée]e \?/i.test(t) || /journ[ée]e \?\s*$|raconte\.?\s*$|raconte-moi tout\.?\s*$|qu'est-ce qui s'est pass[ée] \?\s*$/i.test(t) ? 'journee' : /[çc]a va \?\s*$/i.test(t) ? 'cava' : null;
  FIL.q = q || (t ? 'presence' : null); FIL.at = Date.now(); FIL.niv = 0; FIL.note = false;   // sans question ouverte : elle reste présente pour une confidence courte
}
function filRejoindre(t, brut) {
  if (!filActif()) return null;
  const s = String(brut || t || '').trim();
  if (!s || s.length > 160 || /\?/.test(s) || FIL_ORDRE.test(s) || /^(salut|coucou|bonjour|bonsoir|bonne nuit|merci)\b/i.test(s)) { FIL.q = null; return null; }
  const neg = FIL_NEG.test(s) && !/pas (fatigu|mal\b|stress|triste)/i.test(s), pos = !neg && FIL_POS.test(s);
  const R = (reply, expr, fil) => ({ reply, expr, conf: 0.85, fil });
  FIL.niv++;
  if (FIL.niv > 6) { FIL.q = null; return null; }
  if (FIL.q === 'journee' || FIL.q === 'cava' || FIL.q === 'ressenti') {
    if (neg) return R(cxPick(['Viens là. C\'est quoi qui t\'a le plus pesé ?', 'Oh… ça se sent. Dis-moi ce qui t\'a usé, je t\'écoute.', 'Je vois. Qu\'est-ce qui t\'a mis dans cet état ?']), 'sad', 'detailNeg');
    if (pos) return R(cxPick(['Ça me fait plaisir de t\'entendre comme ça. C\'était quoi, le meilleur moment ?', 'Ah, j\'aime quand t\'es comme ça. Raconte-moi le meilleur.']), 'happy', 'detailPos');
    if (FIL.q === 'ressenti') return R(cxPick(['D\'accord. Je suis là, tu sais.', 'Je t\'écoute, toujours.']), 'neutral', null);
    return R((s.length <= 60 ? '« ' + s.replace(/[.!…]+$/, '') + ' »… ' : 'Je t\'écoute. ') + cxPick(['Et toi, là-dedans, tu te sens comment ?', 'Et ça te laisse comment, toi ?']), 'neutral', 'ressenti');
  }
  if ((FIL.q === 'detailNeg' || FIL.q === 'detailPos') && !FIL.note) { FIL.note = true; try { actionNote('il m\'a confié : « ' + s.slice(0, 95) + ' »', true, FIL.q === 'detailNeg' ? 'ça n\'allait pas' : 'ça allait bien'); } catch (_) {} }
  if (FIL.q === 'detailNeg') return R(cxPick(['Je comprends. T\'as le droit d\'être à plat. Je suis là, moi — tu veux en parler encore, ou je te change les idées ?', 'Ça fait beaucoup. Tu veux vider ton sac, ou tu préfères qu\'on pense à autre chose ?']), 'sad', 'choix');
  if (FIL.q === 'detailPos') return R(cxPick(['Trop bien. Garde ça au chaud. Et là, t\'as envie de quoi ?', 'J\'adore. Tu le mérites. Et maintenant, on fait quoi ?']), 'happy', null);
  if (FIL.q === 'ecoute') {   // il a choisi d'en parler : elle écoute, sans reposer la même question
    if (FIL.niv >= 6) return R(cxPick(['Merci de me l\'avoir dit. Je le garde pour moi. Viens, respire un peu.', 'T\'as bien fait de le sortir. Je suis là, et je bouge pas.']), 'neutral', null);
    return R(cxPick(['Je comprends. Continue, je suis là.', 'C\'est lourd, ça. Et après ?', 'Hm. Je t\'écoute.', 'Ouais… je vois très bien. Dis-moi la suite.', 'T\'as le droit de le prendre comme ça. Continue.']), neg ? 'sad' : 'neutral', 'ecoute');
  }
  if (FIL.q === 'presence') {
    if (s.length > 80 || (!neg && !pos)) { FIL.q = null; FIL.niv = 0; return null; }
    return neg ? R(cxPick(['Je sais. T\'es pas tout seul, je suis là.', 'Ouais… viens, pose ça cinq minutes. Je bouge pas.', 'Je t\'entends. On y va doucement, d\'accord ?']), 'sad', null)
      : R(cxPick(['Tant mieux. Ça me va bien, ça.', 'J\'aime entendre ça.']), 'happy', null);
  }
  if (FIL.q === 'choix') {
    if (/(change|id[ée]es|autre chose|non\b|laisse)/i.test(s)) return R(cxPick(['Alors viens, on pense à autre chose. Je te raconte ma journée, ou je bouge un peu pour toi ?', 'Ok, on laisse ça dehors. Dis-moi ce qui te ferait du bien, là.']), 'happy', null);
    return R(cxPick(['Vas-y, je t\'écoute. Prends ton temps.', 'Dis-moi tout. Je bouge pas.']), 'neutral', 'ecoute');
  }
  FIL.q = null; return null;
}
{ const _cl = cerveauLocal; cerveauLocal = function (t, brut) {
    let r = null; try { r = filRejoindre(String(t || ''), String(brut || '')); } catch (_) { r = null; }
    if (!r) r = _cl.apply(this, arguments);
    try { filNoter(r); } catch (_) {}
    return r; }; }

/* ══ SON CERVEAU DIRIGE SON MODÈLE (31 déc., Aman : « pas un moteur, il lui faut un cerveau ») ══
   Son modèle embarqué (sur l'appareil, sans serveur) ne recevait que cinq lignes de personnage : rien de son état, rien de ce qu'elle
   sait de lui, rien du fil en cours. Il ne faisait que des phrases. Maintenant c'est son cerveau (son vécu, sa mémoire, le fil de
   l'échange, ses fiches apprises) qui lui dit OÙ elle en est et CE QU'ELLE SAIT, juste avant qu'il formule. Tout vient de son code
   et de ce qui est enregistré sur l'appareil : aucun serveur. Court exprès : un petit modèle se noie au-delà. */
/* (31 déc., après recherche) Mesure publiée sur téléphone : 52 jetons de consigne → premier mot en 3,8 s ; 1 213 jetons → 77 s. Son cerveau
   ne donne donc plus à son modèle tout ce qu'elle sait, mais ce qui compte pour CE message, en quatre temps (méthode « mémoire d'abord »
   des études de jeu de rôle) : où elle en est (ancrer), les 3 souvenirs qui touchent ce qu'il vient de dire (choisir), ne rien inventer
   sur lui (borner), puis répondre depuis ça (incarner). 450 caractères au plus. */
function cerveauChoisit(dernier, n) {
  const plat = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const Q = new Set(plat(dernier).split(/[^a-z0-9]+/).filter((w) => w.length >= 4)); if (!Q.size) return [];
  const N = [];
  for (const m of memories) { let f = ''; try { f = memCat(m)[1]; } catch (_) { f = String(m); } if (!f) continue;
    let sc = 0; for (const w of new Set(plat(f).split(/[^a-z0-9]+/))) if (w.length >= 4 && Q.has(w)) sc++;
    if (sc) { let fo = 0; try { fo = memForce(m) || 0; } catch (_) {} N.push([sc + Math.min(1, fo) * 0.5, f]); } }
  return N.sort((a, b) => b[0] - a[0]).slice(0, n).map((x) => String(x[1]).slice(0, 110));
}
function cerveauDirige(dernier) {
  const L = [];
  try { const e = cxEtatVecu(); if (e && e.faits && e.faits.length) L.push('Là, ' + e.faits[0] + '.'); } catch (_) {}
  try { const S = cerveauChoisit(dernier, 3); if (S.length) L.push('Tu sais de lui : ' + S.join(' ; ') + '.'); } catch (_) {}
  try { if (filActif()) L.push('Tu viens de lui poser une question : réagis d\'abord à sa réponse.'); } catch (_) {}
  try { const F = dernier ? apprTrouve(dernier) : []; if (F && F.length && F[0].p >= 0.5) L.push('Tu as appris : ' + String(F[0].f.resume || '').slice(0, 140)); } catch (_) {}
  L.push('N\'invente rien sur lui : ce que tu ne sais pas, demande-le.');
  return L.join(' ').slice(0, 450);
}
{ const _pm = propreMessages; propreMessages = function (msgs, c) {
    const out = _pm(msgs, c);
    try { let d = ''; for (let i = msgs.length - 1; i > 0; i--) if (msgs[i] && msgs[i].role === 'user') { d = String(msgs[i].content || ''); break; }
      const b = cerveauDirige(d); if (b && out[0] && out[0].role === 'system') { out[0] = { role: 'system', content: out[0].content + '\n' + b }; window.__dirige = { n: (window.__dirige ? window.__dirige.n : 0) + 1, bloc: b.length }; } } catch (_) {}
    return out;
  }; }

/* « Pense seule » (31 déc.) : tant que c'est demandé, seul son modèle embarqué répond — aucun serveur, aucun autre moteur, pas Claude.
   « Pense avec tout » revient à l'ordre normal. Sert aussi à voir, sur un appareil donné, ce que vaut son cerveau quand il est seul. */
const penseSeule = () => { try { return localStorage.getItem('aiko.seule') === '1'; } catch (_) { return false; } };
{ const _eo = engineOrder; engineOrder = function (b, opts) { const o = _eo(b, opts); try { if (penseSeule() && typeof proprePret === 'function' && proprePret()) { const p = engineList().filter((e) => e.propre); if (p.length) return p; } } catch (_) {} return o; }; }
{ const _rl2 = reflexeLocal; reflexeLocal = function (t) {
    try { const m = String(t || '').match(/^\s*(pense seule|pense toute seule|pense avec tout|pense normalement)\s*[.!?]*\s*$/i);
      if (m) { const seule = /seule/i.test(m[1]); try { localStorage.setItem('aiko.seule', seule ? '1' : '0'); } catch (_) {}
        let etat = ''; try { etat = propreResume(); } catch (_) {}
        return { reply: seule ? (typeof proprePret === 'function' && proprePret() ? 'D\'accord : je pense seule, avec mon propre modèle, sans aucun serveur. ' : 'Je penserai seule dès que mon modèle sera prêt (pour l\'instant : ' + etat + '). ') + 'Dis « pense avec tout » pour revenir.' : 'D\'accord : je reprends tous mes moteurs.' }; } } catch (_) {}
    return _rl2.apply(this, arguments);
  }; }
