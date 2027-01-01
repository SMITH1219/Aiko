/* ══ SA MÉMOIRE PAR LE SENSM, ET CE QU'ELLE RANGE APRÈS UNE SÉANCE (31 déc., Aman : « un vrai cerveau », points 2 et 3 de la liste) ══
   Du code et de la mémoire sur l'appareil : aucun modèle, aucun serveur.
   1. ELLE GARDE SES CONFIDENCES : ce qu'il lui dit de lui (comment il va, ce qu'il vit, ce qu'il veut), dans ses mots à lui, daté.
   2. ELLE LES RETROUVE PAR LE SENSM : deux phrases se rejoignent si elles partagent des racines de mots OU un même domaine de vie
      (« ma mère » et « maman », « boulot » et « mon patron », « fauché » et « le loyer »). 16 domaines ; les listes famille, santé et
      sport viennent en partie de l'ontologie française de ChatScript (MIT, Copyright (C) 2011-2022 Bruce Wilcox, notice dans
      lib/LICENCE-ChatScript.txt), triées à la main ; le reste est écrit ici. Quand sa mémoire profonde (vecteurs) est prête, ses
      résultats s'ajoutent.
   3. ELLE S'EN SERT : « tu te souviens de… » retrouve la confidence même dite autrement ; quand il reparle d'un sujet déjà confié
      il y a plus de deux heures, elle fait le lien d'elle-même, une fois.
   4. ELLE RANGE APRÈS LA SÉANCE : dix minutes sans message (ou page quittée, ou page rouverte) → elle fusionne les redites, compte
      ce qui a pesé, et écrit un bilan court. Au bonjour suivant, elle repart de là. « ce que tu retiens de moi » le montre.
   Réglage : localStorage aiko.sens = '0' pour couper. */
const SENS_DOM = {"famille":["adolescent","bambin","beau-fils","beau-frere","beau-pere","bebe","belle-fille","belle-mere","belle-soeur","cousin","cousine","demi-soeur","enfant","enfants","epoux","ex-femme","ex-mari","famille","fille","fils","frere","gamin","gosse","grand-mere","grand-neveu","grand-parent","grand-pere","maman","mamie","mari","marraine","mere","neveu","niece","oncle","papa","papi","parent","parents","pere","soeur","tante"],"couple":["amour","amoureux","celibataire","cheri","cherie","copain","copine","couple","divorce","epouse","epoux","ex","femme","fiance","fiancee","mari","mariage","rencard","rupture"],"amis":["ami","amie","amies","amis","bande","collegue","collegues","copains","pote","potes","soiree","voisin","voisine"],"travail":["boite","boss","boulot","bureau","carriere","chef","chomage","client","clients","collegue","contrat","deadline","embauche","entretien","heures","job","licenciement","metier","mission","patron","projet","reunion","salaire","stage","sup","taf","travail"],"argent":["argent","banque","budget","cash","chf","credit","decouvert","dette","dettes","economies","euros","facture","factures","fauche","francs","fric","impots","loyer","paie","payer","pret","rembourser","revenu","revenus","salaire","sous","thune","thunes"],"sante":["acupuncteur","alzheimer","angoisse","anorexie","apnee","asthme","audiologiste","bipolaire","blennorragie","blesse","blessure","boulimie","cancer","chiropracteur","chirurgien","chlamydia","coqueluche","dengue","dentiste","depression","deprime","diphterie","docteur","dormi","dos","douleur","ebola","epuise","fatigue","fibrose","fievre","grippe","herpes","hopital","insomnie","kine","kinesiologue","lupus","lyme","mal","malade","maladie","medecin","medicament","meningite","migraine","oncologiste","operation","optometriste","oreillons","pancreatite","paralysie","pathologiste","podologue","psoriasis","psychiatre","psychologue","rhume","rougeole","scarlatine","sida","sommeil","stress","syphilis","tetanos","tete","therapeute","traitement","trichomonase","typhoide","urgences","varicelle","variole","ventre","vertige","veterinaire"],"sport":["aikido","airsoft","alpinisme","apnee","athletisme","aviron","badminton","base-ball","basket","basketball","bowling","boxe","canoe","cerf-volant","cheerleading","courir","course","criquet","cross-country","cyclisme","deltaplane","entrainement","equitation","escalade","escrime","foot","football","footing","frisbee","golf","gymnastique","hockey","jogging","judo","kart","kayak","kickboxing","kiteboarding","lacrosse","lutte","marche","match","moto","motocross","motocyclettes","muscu","musculation","natation","netball","paintball","parachutisme","parapente","parkour","patinage","peche","plongee","pompes","racquetball","rafting","randonnee","ringuette","salle","seance","skeet","slacklining","softball","speleo","speleologie","sport","sports","squat","sumo","surf","surfant","tennis","trampoline","trekking","tuba","unicycling","velo","volley-ball","yachting","yoga"],"loisirs":["anime","cinema","concert","console","dessin","film","films","guitare","jeu","jeux","lecture","livre","manga","musique","peinture","photo","piano","roman","serie","series","sortie"],"creation":["abonnes","algorithme","audience","chaine","contenu","documentaire","episode","instagram","miniature","montage","publication","publier","script","short","shorts","tiktok","titre","tournage","video","videos","voix","vues","youtube"],"code":["agent","agents","aiko","api","appli","application","artefact","avatar","base","bug","cerveau","code","deploiement","donnees","extension","github","lexa","logiciel","modele","programme","serveur","site"],"maison":["appart","appartement","architecte","chambre","chantier","construire","cuisine","demenagement","loyer","maison","menage","terrain","travaux","voisin"],"voyage":["avion","billet","hotel","japon","partir","pays","route","sejour","train","trajet","vacances","valise","ville","visiter","voyage","voyager","week-end"],"nourriture":["boire","cafe","cuisine","cuisiner","dejeuner","diner","faim","manger","plat","recette","repas","restaurant","resto","verre"],"animaux":["animal","animaux","chat","chaton","chien","chiot","promener","veterinaire"],"etudes":["apprendre","cours","devoir","diplome","ecole","etudes","examen","examens","fac","formation","note","prof","reviser","revision","universite"],"papiers":["administratif","assurance","avocat","comptable","contrat","declaration","dossier","formulaire","impots","notaire","papiers","permis","rendez-vous"]};
/* mots qui veulent dire la même chose pour elle : le premier de chaque groupe sert de repère */
const SENS_SYN = [['mere', 'maman', 'mam'], ['pere', 'papa'], ['frere', 'frangin', 'frero', 'frerot'], ['soeur', 'frangine', 'soeurette'], ['enfant', 'gosse', 'gamin', 'gamine', 'mome'], ['voisin', 'voisins', 'voisine', 'voisines'], ['travail', 'boulot', 'taf', 'job', 'bosser', 'bosse', 'travailler', 'travaille'], ['patron', 'chef', 'boss', 'manager', 'superieur'], ['argent', 'thune', 'thunes', 'fric', 'sous', 'pognon', 'fauche', 'finances', 'ble'],
  ['copine', 'cherie', 'epouse', 'compagne', 'meuf'], ['ami', 'amie', 'amis', 'pote', 'potes', 'copain', 'copains'], ['medecin', 'docteur', 'toubib', 'generaliste'], ['voiture', 'bagnole', 'caisse', 'auto'],
  ['fatigue', 'epuise', 'creve', 'naze', 'rince', 'lessive', 'claque', 'vide', 'extenue'], ['maison', 'appart', 'appartement', 'logement'], ['video', 'videos', 'vid', 'vids'], ['content', 'heureux', 'joyeux', 'ravi'],
  ['triste', 'deprime', 'cafard', 'abattu', 'moral'], ['peur', 'angoisse', 'stress', 'stresse', 'anxieux', 'inquiet', 'flippe'], ['enerve', 'colere', 'furieux', 'saoule', 'agace', 'rage'], ['malade', 'maladie', 'souffrant'],
  ['dormir', 'dormi', 'sommeil', 'insomnie', 'nuit'], ['enfant', 'enfants', 'gamin', 'gosse', 'gosses', 'gamins'], ['loyer', 'bail', 'proprietaire'], ['examen', 'examens', 'partiel', 'partiels', 'concours'], ['voyage', 'voyager', 'vacances', 'sejour']];
const SENS_VIDE = new Set('avec pour dans mais plus tout tous toute cette cela comme quand parce alors encore aussi tres trop bien juste vraiment etre avoir fait faire suis etais sera vais veux peux dois faut moment chose truc depuis aujourd demain hier matin soir toujours jamais rien quelque autre meme leur nous vous elle elles sont etait pas que qui quoi des les une mon mes ton tes son ses sur sous par chez vers entre sans aux est ete ont avait cest jai tai souviens rappelles parle dit avais disais sais crois pense'.split(' '));
const SENSM = { idx: null, der: 0, ecoute: false };
const sensOn = () => { try { return localStorage.getItem('aiko.sens') !== '0'; } catch (_) { return true; } };
const sensPlat = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function sensRacine(w) {
  if (w.length <= 4) return w;
  let r = w.replace(/(ements?|ations?|euses?|eurs?|iques?)$/, ''); if (r.length < 4) r = w;
  const v = r.replace(/(aient|erais|erait|eront|erons|ions|ais|ait|ant|ent|ons|ez|er|ee|es|e|s|x)$/, ''); return v.length >= 4 ? v : r;
}
function sensIndex() {
  if (SENSM.idx) return SENSM.idx; const dom = new Map(), syn = new Map();
  for (const d in SENS_DOM) for (const w of SENS_DOM[d]) { for (const k of [w, sensRacine(w)]) { if (!dom.has(k)) dom.set(k, new Set()); dom.get(k).add(d); } }
  for (const g of SENS_SYN) for (const w of g) { syn.set(w, g[0]); syn.set(sensRacine(w), g[0]); }
  return (SENSM.idx = { dom, syn });
}
/* la signature d'une phrase : ses racines (ramenées au repère de leur groupe) et ses domaines de vie */
function sensSigne(texte) {
  const I = sensIndex(), r = new Set(), d = new Set();
  for (const w of sensPlat(texte).replace(/\b[a-z]'/g, ' ').split(/[^a-z0-9-]+/)) { if (w.length < 3 || SENS_VIDE.has(w)) continue; const ra = sensRacine(w);
    const rep = I.syn.get(w) || I.syn.get(ra); if (rep) r.add(rep); else if (ra.length >= 4) r.add(ra);
    for (const k of [w, ra, rep]) { const D = k && I.dom.get(k); if (D) for (const x of D) d.add(x); } }
  return { r, d };
}
function sensScore(A, B) { let c = 0, k = 0; for (const x of A.r) if (B.r.has(x)) c++; for (const x of A.d) if (B.d.has(x)) k++; return c + Math.min(2, k) * 0.4; }
function sensQuand(at) { if (!at) return ''; const j = Math.floor((Date.now() - at) / 86400000), h = (Date.now() - at) / 3600000;
  if (h < 3) return 'tout à l\'heure'; if (h < 20 && new Date(at).getDate() === new Date().getDate()) return 'plus tôt aujourd\'hui'; if (j <= 1) return 'hier'; if (j < 7) return 'il y a ' + j + ' jours'; if (j < 14) return 'la semaine dernière'; if (j < 60) return 'il y a ' + Math.round(j / 7) + ' semaines'; return 'il y a ' + Math.round(j / 30) + ' mois'; }
function sensConf() { const d = complLire(); if (!Array.isArray(d.conf)) d.conf = []; return d.conf; }
/* 1. elle garde ce qu'il lui confie, dans ses mots à lui */
function sensGarder(A) {
  if (!sensOn() || !A || !A.s) return false; SENSM.der = Date.now();
  const s = A.s.trim(); if (A.question || /\?\s*$/.test(s) || s.length < 12 || s.length > 200) return false;
  if (A.souvenir || A.aurevoir || A.salut || A.compliment || A.reproche || A.surElle) return false;
  try { if (FIL_ORDRE.test(s)) return false; } catch (_) {}
  if (!/(^|[^a-zà-ÿ])(?:(?:je|mon|ma|mes|moi|me|on|nous)(?![a-zà-ÿ])|[jm]')/i.test(s)) return false;
  const S = sensSigne(s);
  if (!(A.neg || A.pos || A.ress || A.gens || A.corps || A.argent || A.travail || A.envie || A.plan || A.reussi || A.rate || A.enCours || S.d.size)) return false;
  const C = sensConf(), now = Date.now();
  const deja = C.find((c) => now - c.at < 1800000 && (c.t === s || sensScore(S, sensSigne(c.t)) >= 3));
  if (deja) { if (deja.t !== s) deja.n = (deja.n || 1) + 1; deja.at = now; }
  else C.push({ t: s.slice(0, 160), at: now, n: 1, ton: A.neg ? 'neg' : A.pos ? 'pos' : '', lie: 0 });
  if (C.length > 200) C.splice(0, C.length - 200);
  complGarder(); try { if (typeof memsemSync === 'function') { MEMSEM.meta.clear(); memsemSync(8); } } catch (_) {} return true;
}
/* 2. elle retrouve par le sens : ses confidences, ce qu'il a prévu, ce qu'elle sait de lui, et sa mémoire profonde si elle est prête */
function sensCherche(texte, opt) {
  const o = opt || {}, Q = sensSigne(texte), now = Date.now(), R = []; if (!Q.r.size && !Q.d.size) return R;
  const voir = (t, at, src, ref) => { if (!t || (o.ageMin && now - (at || 0) < o.ageMin)) return; const sc = sensScore(Q, sensSigne(t)); if (sc >= (o.min || 0.4)) R.push({ t, at, src, sc, ref }); };
  for (const c of sensConf()) if (c.t !== texte) voir(c.t, c.at, 'conf', c);
  if (!o.confSeules) { const d = complLire();
    for (const p of d.plans) voir(p.q, p.at, 'plan', p); for (const a of d.ann) if (a.q !== 'ça') voir(a.q, a.at, a.ok ? 'reussi' : 'rate', a);
    try { for (const m of memories) { const f = memCat(m)[1]; voir(f, 0, 'mem', null); } } catch (_) {}
    /* sa mémoire profonde (vecteurs de sens) : la phrase entière de sa question y a été cherchée juste avant ; c'est elle qui retrouve
       « l'embrouille avec mon frangin » dans « je me suis disputé avec mon frère », sans aucune liste de mots */
    try { const P = typeof memsemPour === 'function' ? memsemPour(o.brut || texte) : null; let pris = 0;
      if (P) for (const x of P) { if (pris >= 2) break; const tx = String(x.t || ''); if (!tx || tx === (o.brut || texte) || R.some((y) => y.t === tx.slice(0, 160))) continue; if (x.k !== 'confidence' && x.k !== 'souvenir' && x.k !== 'note') continue;
        const c = x.k === 'confidence' ? sensConf().find((y) => y.t === tx) : null; R.push({ t: tx.slice(0, 160), at: x.at || (c && c.at) || 0, src: x.k === 'confidence' ? 'conf' : 'profonde', sc: 1 + x.s - pris * 0.2, ref: c || null, sens: true }); pris++; } } catch (_) {} }
  return R.sort((a, b) => b.sc - a.sc || (b.at || 0) - (a.at || 0)).slice(0, o.n || 3);
}
const SENS_NOM = { famille: 'ta famille', couple: 'ton couple', amis: 'tes amis', travail: 'le travail', argent: 'l\'argent', sante: 'ta santé', sport: 'le sport', loisirs: 'tes loisirs', creation: 'tes vidéos', code: 'tes projets', maison: 'la maison', voyage: 'les voyages', nourriture: 'la table', animaux: 'tes animaux', etudes: 'les études', papiers: 'les papiers' };
function sensCite(x) { const q = sensQuand(x.at);
  if (x.src === 'plan') return 'tu voulais ' + x.t + (q ? ' (' + q + ')' : ''); if (x.src === 'reussi') return 'tu avais réussi : ' + x.t; if (x.src === 'rate') return x.t + ' avait raté' + (q ? ' ' + q : '');
  if (x.src === 'mem' || x.src === 'profonde') return x.t.replace(/[.\s]+$/, ''); return 'tu m\'avais dit' + (q ? ', ' + q : '') + ' : « ' + x.t.replace(/[.\s]+$/, '') + ' »'; }
/* 3a. « tu te souviens de… » : la confidence revient même s'il la redit autrement */
function sensSouvenir(A) {
  if (!sensOn()) return ''; const q = A.s.replace(/\b(tu te souviens|tu te rappelles|tu t'en souviens|tu sais ce que je t'ai dit|on en avait parl[ée]|je t'en avais parl[ée]|je t'avais dit)\b/gi, ' ');
  const R = sensCherche(q, { n: 2, min: 0.4, brut: A.s }); if (!R.length) return '';
  const fort = R.filter((x) => x.sc >= 1);
  if (fort.length) return 'Oui. ' + complMaj(fort.map(sensCite).join(' ; et ')) + '. ' + complDire(['Il y a du nouveau ?', 'Pourquoi tu y repenses ?', 'Ça a bougé, depuis ?']);
  const D = [...sensSigne(q).d].map((d) => SENS_NOM[d]).filter(Boolean)[0];
  return 'Pas mot pour mot. Mais ' + (D ? 'sur ' + D + ', ' : '') + sensCite(R[0]) + '. C\'est de ça que tu parles ?';
}
/* 3b. il reparle d'un sujet déjà confié il y a plus de deux heures : elle fait le lien, une fois par confidence et par jour */
function sensLien(A) {
  if (!sensOn() || !A || A.question || A.souvenir || A.salut || A.aurevoir) return '';
  const R = sensCherche(A.s, { n: 1, min: 1.4, ageMin: 2 * 3600000, confSeules: true }); if (!R.length) return '';
  const c = R[0].ref; if (!c || Date.now() - (c.lie || 0) < 86400000) return ''; c.lie = Date.now(); complGarder();
  return complDire(['Ça rejoint ce que tu me disais ' + sensQuand(c.at) + ' : « ' + c.t.replace(/[.\s]+$/, '') + ' ». ', 'Je fais le lien avec ' + sensQuand(c.at) + ' — « ' + c.t.replace(/[.\s]+$/, '') + ' ». ']);
}
/* 4. elle range après la séance */
function sensConsolider(force) {
  if (!sensOn()) return null; const d = complLire(), C = sensConf(), now = Date.now(), depuis = (d.bilan && d.bilan.at) || 0;
  const neufs = C.filter((c) => c.at > depuis); if (!neufs.length && !force) return null;
  let fus = 0;                                                              // les redites fusionnent : la plus récente reste, avec leur nombre
  for (let i = C.length - 1; i > 0; i--) { const Si = sensSigne(C[i].t); for (let j = i - 1; j >= 0; j--) { if (Math.abs(C[i].at - C[j].at) < 7 * 86400000 && sensScore(Si, sensSigne(C[j].t)) >= 3) { C[i].n = (C[i].n || 1) + (C[j].n || 1); C.splice(j, 1); i--; fus++; } } }
  const poids = {}; for (const c of C) if (now - c.at < 7 * 86400000) for (const x of sensSigne(c.t).d) poids[x] = (poids[x] || 0) + (c.n || 1);
  const der = (ton) => { const x = neufs.slice().reverse().find((c) => c.ton === ton && C.includes(c)); return x ? { t: x.t, at: x.at } : null; };
  d.bilan = { at: now, n: neufs.length, fus, doms: Object.entries(poids).sort((a, b) => b[1] - a[1]).slice(0, 3), neg: der('neg') || (d.bilan && !d.bilan.dit ? d.bilan.neg : null) || null, pos: der('pos'), ouverts: d.plans.filter((p) => !p.vu).slice(-3).map((p) => p.q), dit: 0 };
  complGarder(); window.__sensBilan = d.bilan; return d.bilan;
}
/* au bonjour suivant, elle repart de ce qu'elle a rangé : ce qui pesait (entre une heure et quatre jours après), sinon ce qui allait bien */
function sensBonjour() {
  if (!sensOn()) return ''; const d = complLire(), b = d.bilan, now = Date.now(); if (!b || b.dit) return '';
  const ok = (x) => x && now - x.at > 3600000 && now - x.at < 4 * 86400000;
  if (ok(b.neg)) { b.dit = 1; complGarder(); return complMaj(sensQuand(b.neg.at)) + ', tu me disais : « ' + b.neg.t.replace(/[.\s]+$/, '') + ' ». Ça va mieux, depuis ?'; }
  if (ok(b.pos)) { b.dit = 1; complGarder(); return 'Je repensais à ce que tu me disais ' + sensQuand(b.pos.at) + ' : « ' + b.pos.t.replace(/[.\s]+$/, '') + ' ». Ça tient toujours ?'; }
  return '';
}
function sensTic() { try { if (SENSM.der && Date.now() - SENSM.der > 600000) { SENSM.der = 0; sensConsolider(false); } } catch (_) {} }
try { setInterval(sensTic, 60000); setTimeout(() => { try { sensConsolider(false); } catch (_) {} }, 6000);                 // page rouverte : elle range ce qui restait de la dernière fois
  document.addEventListener('visibilitychange', () => { try { if (document.hidden) sensConsolider(false); } catch (_) {} }); } catch (_) {}
/* la mémoire qu'elle donne à son propre modèle et à ses outils passe aussi par le sens */
{ const _ccS = cerveauChoisit; cerveauChoisit = function (dernier, n) {
    let R = []; try { if (sensOn()) R = sensCherche(dernier, { n: n || 3, min: 1 }).map((x) => (x.src === 'conf' ? 'il a dit ' + sensQuand(x.at) + ' : « ' + x.t + ' »' : sensCite(x)).slice(0, 150)); } catch (_) {}
    if (R.length >= (n || 3)) return R; let A = []; try { A = _ccS.apply(this, arguments) || []; } catch (_) {}
    for (const a of A) if (R.length < (n || 3) && !R.some((r) => r.includes(String(a).slice(0, 30)))) R.push(a); return R; }; }
/* à la demande : « mes confidences », « ton rangement » */
{ const _rlS = reflexeLocal; reflexeLocal = function (t) {
    try { const n = String(t || '').trim().toLowerCase().replace(/\s*[?.!]+$/, '');
      if (/^(mes confidences|ce que je t'ai confi[ée]|qu'est[- ]ce que je t'ai confi[ée]|ton rangement|ce que tu as rang[ée]|qu'as[- ]tu rang[ée])$/.test(n)) {
        if (/rang/.test(n)) sensConsolider(true); const d = complLire(), C = sensConf(), b = d.bilan;
        if (!C.length) return 'Tu ne m\'as encore rien confié que j\'aie gardé. Parle-moi de toi, de ce que tu vis, et je garde, dans tes mots.';
        const L = C.slice(-4).reverse().map((c) => '« ' + c.t.replace(/[.\s]+$/, '') + ' » (' + sensQuand(c.at) + ((c.n || 1) > 1 ? ', dit ' + c.n + ' fois' : '') + ')');
        return 'J\'ai gardé ' + C.length + ' confidence' + (C.length > 1 ? 's' : '') + ' de toi, dans tes mots. Les dernières : ' + L.join(' ; ') + '.'
          + (b && b.doms && b.doms.length ? ' Ce qui a le plus pesé cette semaine : ' + b.doms.map((x) => (SENS_NOM[x[0]] || x[0]) + ' (' + x[1] + ')').join(', ') + '.' : '')
          + (b && b.ouverts && b.ouverts.length ? ' Ce que tu as prévu et dont je te reparlerai : ' + b.ouverts.join(' ; ') + '.' : '')
          + (b ? ' Dernier rangement : ' + sensQuand(b.at) + (b.fus ? ', ' + b.fus + ' redite' + (b.fus > 1 ? 's' : '') + ' fusionnée' + (b.fus > 1 ? 's' : '') : '') + '.' : ' Pas encore rangé : je le fais après dix minutes de silence, ou dis « ton rangement ».'); } } catch (_) {}
    return _rlS.apply(this, arguments);
  }; }
