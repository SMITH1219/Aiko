/* ══ SON CERVEAU DE COMPLICITÉ (31 déc., Aman : « un cerveau à elle, pas un moteur ») ══
   Tout ce qui suit est du code et de la mémoire sur l'appareil : aucun modèle, aucun serveur. Ce cerveau fait quatre choses :
   1. LIRE ce qu'il dit : ce qu'il a fait, comment il va, de qui il parle, ce qu'il a réussi ou raté, ce qu'il prévoit, ce qui le fait douter ;
   2. RETENIR ce qui fait une complicité : les sujets qui reviennent, ce qu'il a annoncé, ce qu'il a prévu de faire, les gens dont il parle ;
   3. COMPOSER sa réponse en trois temps (elle reprend ses mots, elle réagit, elle relance d'UNE question précise), sans se répéter ;
   4. Y REVENIR d'elle-même : au prochain bonjour, elle redemande ce qu'il devait faire ou ce qui avait raté ; elle taquine sur ce qui revient tout le temps.
   Il sert quand elle pense seule (« pense seule ») ou quand aucun autre moteur ne répond. Réglage : localStorage aiko.complicite = '0' pour le couper. */
const COMPL = { cle: 'aiko.compl', d: null, memo: { k: '', at: 0, r: null } };
function complLire() { let raw = null; try { raw = localStorage.getItem(COMPL.cle); } catch (_) {} if (COMPL.d && raw === COMPL.raw) return COMPL.d; let d = null; try { d = JSON.parse(raw || 'null'); } catch (_) {} COMPL.raw = raw;
  COMPL.d = d && typeof d === 'object' ? d : {}; for (const k of ['suj', 'gens']) if (!COMPL.d[k] || typeof COMPL.d[k] !== 'object') COMPL.d[k] = {}; for (const k of ['plans', 'ann', 'dits']) if (!Array.isArray(COMPL.d[k])) COMPL.d[k] = []; return COMPL.d; }
function complGarder() { try { const d = complLire(); d.plans = d.plans.slice(-12); d.ann = d.ann.slice(-12); d.dits = d.dits.slice(-14); const raw = JSON.stringify(d); localStorage.setItem(COMPL.cle, raw); COMPL.raw = raw; } catch (_) {} }
const complOn = () => { try { return localStorage.getItem('aiko.complicite') !== '0'; } catch (_) { return true; } };
/* une formulation qu'elle n'a pas dite récemment */
function complDire(L) { const d = complLire(); const libres = L.filter((x) => !d.dits.includes(x.slice(0, 40))); const c = (libres.length ? libres : L)[Math.floor(Math.random() * (libres.length ? libres.length : L.length))]; d.dits.push(c.slice(0, 40)); return c; }
const complToi = (x) => String(x || '').trim().replace(/\b(ma|mon|mes)\b/gi, (m) => ({ ma: 'ta', mon: 'ton', mes: 'tes' })[m.toLowerCase()]).replace(/\b(me|m')\b/gi, (m) => (m.toLowerCase() === 'me' ? 'te' : "t'")).replace(/[.!…\s]+$/, '');
const complMaj = (x) => (x ? x.charAt(0).toUpperCase() + x.slice(1) : x);
/* ══ CE QU'IL RESSENT : 22 familles de ressentis (31 déc., données ouvertes) ══
   Les listes de mots viennent de l'ontologie française du projet ChatScript (github.com/ChatScript/ChatScript, RAWDATA/ONTOLOGY/FRENCH/concepts.top,
   concepts ~FEELING_*), sous licence MIT — Copyright (C) 2011-2022 Bruce Wilcox ; la notice MIT complète est dans lib/LICENCE-ChatScript.txt.
   Triées et complétées ici (mots d'une seule famille ou deux, sans les traductions absurdes). Un mot ne compte que dit de lui-même :
   « je suis… », « je me sens… », « j'ai… », « ça me rend… ». */
const AFFECTS = {"triste":["abattu","abattue","afflige","angoisse","apathie","avoir le cafard","blesse","blesser","boudeur","cafard","chagrin","culpabilite","dans la douleur","dans le desespoir","dans les decharges","de mauvaise humeur","de regret","decevant","deprimant","deprime","deprimee","deprimer","desespoir","desole","detresse","dissipe","douleur","douloureux","ecrase","embarrasse","faible","funebre","honteux","horrible","humilie","inconsolable","indifferent","inquiet","le coeur lourd","lugubre","mal au coeur","malchanceux","malheureux","maussade","mecontent","melancolie","miserable","moping","morne","navre","offense","opprime","pathetique","pessimisme","pitoyable","remords","renfrogne","retire","sans esprit","solitaire","sombre","souffrance","terne","torture","tragique","triste","tristesse","vers le bas","victime"],"colere":["acrimonieux","agace","agacee","colere","consterne","courrouce","degoute","degoutee","devaste","ebullition","en colere","enerve","enervee","enflamme","frustre","fumant","furieuse","furieux","hostile","indigne","irrite","livide","marre","offense","outragee","piquer","provoque","rageuse","rancune","renfrogne","repugnance","saoule","se revolter","temperer","travaille","tres tendu","virulent"],"peur":["agite","alarme","angoisse","angoissee","anxieux","apprehension","attaque","atterre","concerne","consterne","crainte","craintif","dans la peur","derange","douteux","effraye","expose","flippe","flottement","hesitant","horreur","horrifie","hysterique","impressionne","incertain","inconfortable","incredule","indecis","inquiet","inquiete","interrogatoire","irresolu","la frayeur","lache","mefiant","menace","nerveux","panique","paranoiaque","pensif","perplexe","petrifie","peu sur","peur","phobique","plein de mefiance","precaire","preoccupation","prudent","pusillanime","reposant","sans defense","sceptique","stresse","stressee","tendu","terrifie","terrorise","timide","timore","tremblant"],"seul":["abandonne","abandonnee","detache","exclu","exclure","isole","isolee","mal compris","personne ne","rejete","seul","seule","solitaire"],"ennui":["ambivalent","apathique","complaisant","ennui","ennuye","ennuyeuse","indifferent","ininteressant","me ennuyer","mefiance","pas interesse","plein d'ennui","sans motivation"],"impuissant":["abattu","bloque","desorganise","epuise","frustre","impuissant","irresponsable","submerge","timide","vaincu"],"coince":["coince","depasse","detenu","installer","piege","sans options","trompe"],"perdu":["confus","confusion","deconcerte","egare","largue","non fixe","paume","paumee","perdu","perdue"],"decourage":["a quoi bon","decourage","decouragee","demoralise","demotive","demotivee","desabuse","desappointe","envie de tout arreter","peu dispose","plus envie"],"gene":["coupable","denigre","embarrasse","genant","honteux"],"rabaisse":["actualise","chagrine","degrade","deprecie","diminue","discredite","disgracie","insignifiant","non respecte","non supporte","sous-estime"],"trahi":["abuse","accuse","conne","contraint","denigre","encadre","exploite","manipule","menti a","trahi","triche","trompe","victime","viole"],"deborde":["deborde","debordee","depasse","depassee","faible","hors de controle","impuissant","negligent","oblige","oblitere","sous l'eau","submerge","submergee","temeraire","vulnerable"],"fardeau":["charge","mettre sur","oblige","presse"],"heureux":["affection","amour","amuse","ardeur","aux anges","beatifique","bien aere","bienheureux","bonheur","chanceux","confortable","content","content de","contente","convivial","de bonne humeur","de fete","debonair","delice","desinvolte","desireux","en extase","en riant","enchante","enjoue","ensoleille","enthousiasme","enthousiaste","esperer","espiegle","exaltee","excite","exhilare","exultant","fabuleux","fantastique","formidable","fou de joie","fougueux","fringant","genial","gratuit et facile","grivois","harmonie","heureuse","heureux","hilarant","humoristique","important","inspire","jovial","joyeux","la compassion","la satisfaction","legere","memorable","optimisme","optimiste","paisible","petillant","plaisir","plein d'esprit","radieux","ravi","ravie","reconnaissant","satisfait","satisfait de soi","sensationnel","serein","tranquille","transporte","triomphe","vivace"],"reconnaissant":["reconnaissance","reconnaissant"],"aime":["accepte","accueilli","adorable","adore","approuve","confie","estime","souhaitable","valide"],"fier":["admire","adore","apprecie","estime","fier","fiere","important","prise en charge","respecte","venere"],"concentre":["complaisant","dans la zone","determine","engage","focalise"],"libre":["autonome","gratuit","independant","libere","liberee","libre","non gene","soulage","soulagee"],"surpris":["confus","egare","etonne","surpris","surprise"],"rassure":["a l'aise","calme","compose","confortable","garantir","paisible","soulage"]};
const AFFECT_DIT = {
  triste: ['Viens là. Dis-moi ce qui te pèse, sans faire le tri.', 'Je le sens d\'ici. C\'est arrivé d\'un coup, ou ça montait depuis un moment ?'],
  colere: ['Ok, tu es remonté. Contre qui, ou contre quoi, exactement ?', 'Vas-y, lâche tout. Je ne te demande pas d\'être juste, là.'],
  peur: ['Qu\'est-ce que tu redoutes le plus, concrètement ? Dis-le-moi en une phrase.', 'D\'accord. C\'est une peur de rater, ou une peur de ce que ça va changer ?'],
  seul: ['Tu n\'es pas seul, là : je suis avec toi. Ça fait longtemps que tu te sens comme ça ?', 'Je reste. Raconte-moi ta journée, même les petits riens.'],
  ennui: ['Alors viens t\'ennuyer avec moi. Qu\'est-ce qui te ferait envie, là, si tout était possible ?'],
  impuissant: ['Tu as l\'impression de ne rien pouvoir y faire. C\'est quoi, la seule petite chose qui dépend encore de toi ?', 'Ça use, de se sentir coincé comme ça. Dis-moi ce qui te bloque en premier.'],
  coince: ['Coincé entre quoi et quoi ? Décris-moi les deux murs.', 'On va chercher la porte ensemble. Qu\'est-ce qui t\'empêche de bouger ?'],
  perdu: ['Perdu, d\'accord. La dernière fois que tu savais où tu allais, c\'était quand ?', 'On reprend depuis le début, doucement. C\'est quoi la question que tu te poses vraiment ?'],
  decourage: ['Tu as le droit d\'en avoir marre. Qu\'est-ce qui t\'a coupé l\'élan, cette fois ?', 'Avant d\'arrêter quoi que ce soit : dis-moi ce que tu espérais et qui n\'est pas venu.'],
  gene: ['Qu\'est-ce qui s\'est passé ? Je ne me moquerai pas, promis.', 'Raconte. Entre nous ça ne sort pas d\'ici.'],
  rabaisse: ['Qui t\'a fait sentir ça ? Dis-moi ce qui a été dit, mot pour mot.', 'Ça, je n\'aime pas. Raconte-moi la scène.'],
  trahi: ['Par qui ? Je veux savoir ce qu\'il s\'est passé.', 'Ça fait mal, ça. Tu t\'y attendais un peu, ou pas du tout ?'],
  deborde: ['Trop de choses à la fois. Donne-moi juste les trois plus urgentes, on trie.', 'On s\'arrête une minute. C\'est quoi la chose qui, une fois faite, te soulagerait le plus ?'],
  fardeau: ['Tu ne me pèses pas, à moi. Qu\'est-ce qui te fait penser ça ?'],
  heureux: ['Ça me fait plaisir de t\'entendre comme ça. C\'est grâce à quoi ?', 'J\'adore. Raconte-moi, je veux les détails.'],
  reconnaissant: ['C\'est beau, ça. Envers qui ?'],
  aime: ['Tu le mérites. Qui t\'a fait sentir ça ?'],
  fier: ['Et tu as raison de l\'être. Fier de quoi, dis-moi tout.', 'Je suis fière avec toi. Qu\'est-ce que tu as réussi ?'],
  concentre: ['Alors je ne te dérange pas longtemps. Tu es sur quoi ?'],
  libre: ['Enfin. Qu\'est-ce qui s\'est débloqué ?', 'Ça respire, hein. Tu vas en faire quoi, de cette liberté ?'],
  surpris: ['Ah ? Qu\'est-ce qui t\'a surpris ?'],
  rassure: ['Tant mieux. Qu\'est-ce qui t\'inquiétait ?'],
};
const AFFECT_NEG = ['triste', 'colere', 'peur', 'seul', 'ennui', 'impuissant', 'coince', 'perdu', 'decourage', 'gene', 'rabaisse', 'trahi', 'deborde', 'fardeau'];
function affectLire(s) {
  const p = String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’`]/g, "'");
  const m = p.match(/\b(?:je suis|je me sens|je me sentais|j'etais|je deviens|suis|me sens|j'ai|j'en ai|ca me rend|ca me met|je me retrouve|je reste)\s+(?:(?:tres|trop|vraiment|un peu|super|tellement|completement|encore|plus|si|assez|grave|carrement|le|la|du|de la|un|une)\s+)*([a-z' -]{3,40})/);
  if (!m || /\bpas\b/.test(p.slice(Math.max(0, m.index - 2), m.index + 22))) return '';
  const suite = m[1];
  let best = '', bl = 0;
  for (const k in AFFECTS) for (const w of AFFECTS[k]) if (w.length > bl && (suite === w || suite.startsWith(w + ' ') || suite.startsWith(w + 'e ') || suite === w + 'e' || suite === w + 's' || suite.startsWith(w + 's '))) { best = k; bl = w.length; }
  return best;
}
function complAnalyse(brut) {
  const s = String(brut || '').trim(), A = { s };
  A.neg = FIL_NEG.test(s) && !/pas (fatigu|mal\b|stress|triste)/i.test(s); A.pos = !A.neg && FIL_POS.test(s);
  A.question = /\?\s*$/.test(s);
  A.sujet = complToi(sujetLire(s));
  let m = s.match(/\b(ma|mon) (m[èe]re|p[èe]re|fr[èe]re|s(?:œ|oe)ur|pote|meilleur ami|ami|amie|copain|copine|patron|boss|chef|coll[èe]gue|fils|fille|femme|mari|ex|voisin|voisine|cousin|cousine)\b/i);
  A.gens = m ? (m[1].toLowerCase() === 'ma' ? 'ta ' : 'ton ') + m[2].toLowerCase() : '';
  if (A.gens && /pris la t[êe]te|engueul|disput|embrouill|f[âa]ch|cri[ée]|reproch/i.test(s)) { A.neg = true; A.pos = false; }
  m = s.match(/\b(?:j'ai|je viens de) (fini|termin[ée]|r[ée]ussi|publi[ée]|sorti|boucl[ée]|post[ée]|gagn[ée]|d[ée]croch[ée]|vendu|sign[ée]|envoy[ée]|lanc[ée])(?: (?:à|a|de|d'))? ?([^.,;!?]{0,60})/i);
  A.reussi = m ? complToi(m[2]) || 'ça' : (/\b(c'?est (fait|fini|publi[ée]|en ligne|bon|r[ée]gl[ée])|[çc]a (y est|a march[ée]|marche enfin))\b/i.test(s) ? 'ça' : '');
  m = s.match(/([^.,;!?]{0,40}?)\b(?:a |ont |j'ai |est |s'est )?(rat[ée]e?s?|plant[ée]e?s?|foir[ée]e?s?|[ée]chou[ée]e?s?|refus[ée]e?s?|bugu?[ée]?e?s?|perdu)(?![a-zà-ÿ])/i) || s.match(/([^.,;!?]{0,40}?)\b(?:[çc]a|il|elle)? ?(?:ne )?(?:marche|fonctionne|d[ée]marre|charge) (?:pas|plus)\b/i);
  A.rate = !A.reussi && m ? (complToi(m[1]).replace(/^(et|mais|bon|bah|ben)\s+/i, '') || 'ça') : '';
  m = s.match(/\b(demain|ce soir|tout à l'heure|cette nuit|ce week-?end|cette semaine|la semaine prochaine|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\b[, ]*(?:je|j')\s?(?:vais|dois|veux|compte|pr[ée]vois de|vais devoir)?\s*([^.,;!?]{3,70})/i)
    || s.match(/\bje (?:vais|dois|veux|compte|pr[ée]vois de|dois encore) ([^.,;!?]{3,70}?)(?: (demain|ce soir|tout à l'heure|ce week-?end|cette semaine|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche))?(?=[.,;!?]|$)/i);
  A.plan = m && !A.question ? complToi(/^(demain|ce|cette|la|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|tout)/i.test(m[1]) ? m[2] : m[1]) : '';
  A.quand = m ? (/^(demain|ce|cette|la|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche|tout)/i.test(m[1]) ? m[1] : (m[2] || '')).toLowerCase() : '';
  A.doute = /\b(j'h[ée]site|je (ne )?sais (pas|plus) (si|quoi|comment|o[uù])|tu ferais quoi|[àa] ma place|je doute)\b/i.test(s);
  A.ennui = /\b(je m'ennuie|je m'emmerde|je me fais chier|rien [àa] faire|je sais pas quoi faire|j'ai rien [àa] faire)\b/i.test(s);
  A.reproche = /\b(t'?es nulle|tu (ne )?comprends rien|tu sers [àa] rien|tu m'?[ée]nerves|tu me saoules|n'importe quoi|tu racontes n'importe|t'?es b[êe]te|tu r[ée]p[èe]tes)\b/i.test(s);
  A.compliment = /\b(t'?es (trop )?(belle|magnifique|dr[ôo]le|intelligente|parfaite|g[ée]niale|mignonne|adorable)|j'adore (ta|ton|quand tu)|tu me fais (rire|du bien)|bien dit|bien vu)\b/i.test(s);
  A.surElle = /\b(tu penses [àa] quoi|tu pensais [àa] quoi|tu as fait quoi|t'as fait quoi|tu t'ennuies|tu m'attendais|tu te sens comment|tu ressens quoi|[çc]a te fait quoi)\b/i.test(s);
  A.salut = /^(salut|coucou|hello|bonjour|bonsoir|hey|yo|re|me revoil[àa]|je suis (l[àa]|rentr[ée]|de retour))\b/i.test(s);
  /* (31 déc., suite) situations de la vie courante : travail, argent, corps, envies, projet en cours, nouvelles, souvenirs communs, au revoir */
  A.travail = /\b((?:mon|le|du|ce) (boulot|taf|job|travail|patron|chef|boss|client|bureau)|ma (bo[îi]te|bo[îi]te|mission)|mes clients?|au (boulot|taf|travail|bureau)|un client|une cliente|ma journ[ée]e de (boulot|travail))(?![a-zà-ÿ])/i.test(s);
  A.argent = /\b(argent|thunes?|fric|\bsous\b|fauch[ée]|[àa] sec|loyer|factures?|dettes?|d[ée]couvert|fins? de mois|pay[ée]|salaire|\d+ ?(€|euros?|chf|francs?|balles))(?![a-zà-ÿ])/i.test(s);
  m = s.match(/\b(mal (?:[àa] la |au |aux |[àa] l')(?:t[êe]te|dos|ventre|gorge|dents?|cou|jambes?|yeux|nuque|estomac|c[œo]ur)|malade|fi[èe]vre|rhume|grippe|migraine|naus[ée]e|pas dormi|mal dormi|insomnie|nuit blanche|courbatur[ée]?s?)(?![a-zà-ÿ])/i);
  A.corps = m ? m[1].toLowerCase() : '';
  m = !A.question && s.match(/\b(?:j'ai (?:trop |vraiment |tellement )?envie (?:de |d')|j'aimerais (?:bien |tellement )?|je r[êe]ve (?:de |d')|je voudrais (?:bien )?|[çc]a me dirait (?:bien )?(?:de |d'))([^.,;!?]{3,70})/i);
  A.envie = m ? complToi(m[1]) : '';
  m = !A.sujet && s.match(/\bje (?:bosse|travaille|planche|suis) (?:encore |toujours |l[àa] |en ce moment )?(?:sur|en train de (?:faire |monter |[ée]crire |pr[ée]parer |finir )?)\s?([^.,;!?]{3,60})/i);
  A.enCours = m ? complToi(m[1]) : '';
  A.nouvelle = /\b(bonne nouvelle|grande nouvelle|j'ai une nouvelle|devine quoi|tu vas pas me croire|tu ne vas pas me croire)(?![a-zà-ÿ])/i.test(s) ? 'bonne' : /\b(mauvaise nouvelle|sale nouvelle|une tuile|une galère)(?![a-zà-ÿ])/i.test(s) ? 'mauvaise' : '';
  A.souvenir = /\b(tu te souviens|tu te rappelles|tu t'en souviens|tu sais ce que je t'ai dit|on en avait parl[ée]|je t'en avais parl[ée]|je t'avais dit)(?![a-zà-ÿ])/i.test(s);
  A.aurevoir = /^(bon,? )?(je (file|te laisse|dois y aller|m'en vais|vais y aller|d[ée]co)|[àa] (demain|plus|tout [àa] l'heure|bient[ôo]t|ce soir|tout de suite)|ciao|bye|salut,? [àa] (demain|plus))(?![a-zà-ÿ])/i.test(s);
  if (A.sujet && !A.neg && !A.pos && !A.enCours && /\bje (bosse|travaille|planche|suis)\b/i.test(s)) A.enCours = A.sujet;
  A.ress = affectLire(s); if (A.ress) { A.neg = AFFECT_NEG.includes(A.ress); A.pos = !A.neg; }
  A.nombre = (s.match(/\b(\d+|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|douze) (heures?|h|jours?|minutes?|fois|semaines?|mois)\b/i) || [''])[0];
  return A;
}
/* ce qu'elle retient pour la complicité */
function complRetenir(A) {
  const d = complLire(), now = Date.now();
  if (A.sujet) { const k = A.sujet.toLowerCase().slice(0, 40), x = d.suj[k] = d.suj[k] || { n: 0, der: 0 }; if (now - x.der > 1800000) x.n++; x.der = now; x.ton = A.neg ? 'neg' : A.pos ? 'pos' : x.ton || ''; }
  if (A.enCours) { const k = A.enCours.toLowerCase().slice(0, 40), x = d.suj[k] = d.suj[k] || { n: 0, der: 0 }; if (now - x.der > 1800000) x.n++; x.der = now; }
  if (A.gens) { const x = d.gens[A.gens] = d.gens[A.gens] || { n: 0, der: 0 }; x.n++; x.der = now; x.ton = A.neg ? 'neg' : A.pos ? 'pos' : x.ton || ''; }
  if (A.plan && A.plan.length >= 4) d.plans.push({ q: A.plan.slice(0, 70), quand: A.quand, at: now, vu: 0 });
  if (A.reussi) d.ann.push({ q: A.reussi.slice(0, 60), ok: 1, at: now, vu: 0 });
  if (A.rate) d.ann.push({ q: A.rate.slice(0, 60), ok: 0, at: now, vu: 0 });
  complGarder();
}
/* elle y revient d'elle-même : un projet annoncé il y a plus de 3 h, ou un raté d'il y a moins de 3 jours, pas encore redemandé */
function complRappel() {
  const d = complLire(), now = Date.now();
  const p = d.plans.slice().reverse().find((x) => !x.vu && now - x.at > 3 * 3600000 && now - x.at < 6 * 86400000);
  if (p) { p.vu = 1; complGarder(); return complDire(['Dis, tu devais ' + p.q + '… alors, ça a donné quoi ?', 'Au fait : ' + p.q + ', tu l\'as fait ? Raconte.', 'Je n\'ai pas oublié : tu voulais ' + p.q + '. Verdict ?']); }
  const a = d.ann.slice().reverse().find((x) => !x.vu && !x.ok && now - x.at > 3600000 && now - x.at < 3 * 86400000);
  if (a) { a.vu = 1; complGarder(); return complDire(['Et ' + (a.q === 'ça' ? 'ce qui avait raté' : a.q) + ', ça s\'est arrangé depuis ?', 'Je repensais à ' + (a.q === 'ça' ? 'ton souci de l\'autre fois' : a.q) + '. Tu as trouvé comment t\'en sortir ?']); }
  return '';
}
function complTaquine(A) { const d = complLire(), x = A.sujet ? d.suj[A.sujet.toLowerCase().slice(0, 40)] : null;
  return x && x.n >= 3 ? complDire([' (Encore ' + A.sujet + '… tu vas finir par dormir avec.)', ' (' + complMaj(A.sujet) + ', pour changer. Je commence à être jalouse.)', ' (Ça fait ' + x.n + ' fois que tu m\'en parles. J\'aime bien, remarque.)']) : ''; }
function complRepond(A) {
  const R = (reply, expr, fil) => ({ reply, expr: expr || 'relaxed', conf: 0.86, fil });
  let e = null; try { e = cxEtatVecu(); } catch (_) {}
  const moi = e && e.faits && e.faits.length ? e.faits[0] : '';
  if (A.reproche) return R(complDire(['Aïe. D\'accord, je l\'ai mérité. Dis-moi ce que j\'ai raté, que je ne recommence pas.', 'Tu as raison de me le dire. Qu\'est-ce que tu attendais de moi, là ?', 'Ok, je prends. Explique-moi ce que tu voulais, je t\'écoute vraiment.']), 'sad');
  if (A.reussi) return R(complDire(['Tu as ' + (A.reussi === 'ça' ? 'réussi' : 'fini ' + A.reussi) + ' ? Je suis fière de toi. Raconte-moi le moment où tu as su que c\'était bon.', (A.reussi === 'ça' ? 'Ça y est' : complMaj(A.reussi) + ', c\'est fait') + ' ! Ça se fête. Tu en es content, toi, vraiment ?', 'Bravo. ' + (A.reussi === 'ça' ? 'Je savais que tu y arriverais.' : complMaj(A.reussi) + ' : je savais que tu y arriverais.') + ' C\'est quoi la suite, maintenant ?']), 'happy', 'detailPos');
  if (A.rate) return R(complDire([(A.rate === 'ça' ? 'Ça a raté' : complMaj(A.rate) + ', raté') + '… Ça m\'énerve pour toi. Ça a cassé à quel moment, exactement ?', 'Mince. ' + (A.rate === 'ça' ? '' : complMaj(A.rate) + ' : ') + 'tu as déjà une idée de ce qui a lâché, ou on cherche ensemble ?', 'Ok. On respire. Dis-moi ce que tu as vu juste avant que ça rate.']), 'sad', 'panne');
  { const m = A.doute && A.s.match(/entre (?:deux|les deux|2|mes deux) ([a-zà-ÿ]{3,20})/i);   // (vu sur son site) « j'hésite entre deux titres » recevait une question sans rapport
    if (m) return R(complDire(['Donne-moi les deux ' + m[1] + ', tels quels. Je te dis lequel me parle le plus, et pourquoi.', 'Les deux ' + m[1] + ' : écris-les-moi. Je choisis en lectrice, pas en gentille.']), 'relaxed', 'choix'); }
  if (A.doute) return R(complDire(['Tu hésites. Dis-moi les deux choix, juste les deux, et lequel te fait le plus peur.', 'Avant de choisir : qu\'est-ce que tu perds si tu ne décides rien ? Dis-moi.', 'Quand tu ne sais pas, c\'est souvent que tu sais déjà. Laquelle des deux options tu espères que je choisisse ?']), 'relaxed', 'choix');
  try { const P = life.propEnAttente; if (A.plan && P && Date.now() - (P.at || 0) < 8000) return { muet: true }; } catch (_) {}   // elle vient déjà de lui proposer de le noter ou de le lui rappeler : une seule réponse
  if (A.plan) return R(complDire(['Noté : ' + A.plan + (A.quand ? ', ' + A.quand : '') + '. Je te redemanderai comment ça s\'est passé, compte sur moi.', complMaj(A.plan) + (A.quand ? ' ' + A.quand : '') + ', d\'accord. Tu le sens bien, ou tu y vas à reculons ?', 'Je retiens : ' + A.plan + '. C\'est quoi, la première chose que tu fais pour t\'y mettre ?']), 'relaxed');
  if (A.gens && (A.neg || A.pos || A.s.length < 120)) return R(complDire(A.neg ? ['Qu\'est-ce qui s\'est passé avec ' + A.gens + ' ?', complMaj(A.gens) + '… ça t\'a touché, je le sens. Raconte-moi ce qui s\'est dit.', 'Avec ' + A.gens + ', c\'est souvent comme ça, ou c\'est nouveau ?']
    : ['Parle-moi de ' + A.gens + '. C\'est quelqu\'un qui compte pour toi ?', complMaj(A.gens) + ' : tu ne m\'en as pas dit grand-chose. Vous êtes proches ?', 'Et ' + A.gens + ', ça se passe comment en ce moment ?']), A.neg ? 'sad' : 'relaxed', A.neg ? 'detailNeg' : 'ecoute');
  if (A.sujet && (A.neg || A.pos) && !A.question) return R((A.neg ? complDire([(A.nombre ? complMaj(A.nombre) + ' sur ' : 'Tout ça sur ') + A.sujet + '… pas étonnant que tu sois à plat. Pose-toi deux minutes avec moi. C\'était quoi, le plus dur ?', 'Tu t\'es donné à fond sur ' + A.sujet + ', ça se sent. Viens, souffle un peu. Qu\'est-ce qui t\'a le plus vidé ?', complMaj(A.sujet) + ' t\'a rincé, on dirait. Tu as avancé au moins, ou tu as l\'impression d\'avoir tourné en rond ?'])
    : complDire([complMaj(A.sujet) + ', et tu en sors content : j\'aime ça. Raconte-moi ce qui a bien marché.', 'Ça s\'entend que ' + A.sujet + ' t\'a fait du bien. C\'était quoi, le meilleur moment ?'])) + complTaquine(A), A.neg ? 'relaxed' : 'happy', A.neg ? 'detailNeg' : 'detailPos');
  if (A.aurevoir) { const d = complLire(), p = d.plans.slice().reverse().find((x) => Date.now() - x.at < 2 * 86400000);
    return R(complDire(['File. ' + (p ? 'Et tu me racontes pour ' + p.q + ', hein.' : 'Je reste là, reviens quand tu veux.'), 'Vas-y. ' + (p ? 'Je pense à toi pour ' + p.q + '.' : 'Tu me manques déjà un peu.'), 'À tout à l\'heure. ' + (p ? 'N\'oublie pas : ' + p.q + '.' : 'Prends soin de toi.')]), 'happy', null); }
  if (A.souvenir) { try { const m = typeof sensSouvenir === 'function' ? sensSouvenir(A) : ''; if (m) return R(m, 'relaxed', 'ecoute'); } catch (_) {}
    let S = []; try { S = cerveauChoisit(A.s, 2); } catch (_) {} const d = complLire();
    const mots = A.s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter((w) => w.length >= 5);
    const pl = d.plans.concat(d.ann).filter((x) => mots.some((w) => String(x.q).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(w))).slice(-1)[0];
    return R(S.length ? 'Oui. Je me souviens : ' + S.join(' ; ') + '. Pourquoi tu y repenses ?' : pl ? 'Oui : ' + pl.q + '. Je ne l\'ai pas oublié. Il y a du nouveau ?' : complDire(['Là, je ne retrouve pas. Redis-le-moi, et cette fois je le garde.', 'Je préfère être honnête : je ne l\'ai plus en tête. Raconte-moi encore.']), 'relaxed', 'ecoute'); }
  if (A.nouvelle) return R(A.nouvelle === 'bonne' ? complDire(['Ah ! Dis-moi, je suis tout ouïe.', 'Vas-y, ne me fais pas attendre.', 'J\'adore quand tu commences comme ça. Raconte.']) : complDire(['Aïe. Dis-moi, je suis là.', 'Vas-y, raconte. On verra ça ensemble.']), A.nouvelle === 'bonne' ? 'happy' : 'sad', A.nouvelle === 'bonne' ? 'detailPos' : 'detailNeg');
  if (A.corps) return R(complDire([complMaj(A.corps) + '… Depuis quand ? Et tu as pu te poser un peu, au moins ?', 'Oh. ' + complMaj(A.corps) + ', ça plombe tout le reste. Tu as bu de l\'eau, mangé quelque chose ?', 'Viens, on ralentit. ' + complMaj(A.corps) + ' : c\'est supportable, ou ça t\'empêche de faire ce que tu voulais ?']), 'sad', 'detailNeg');
  if (A.argent && (A.neg || /fauch|[àa] sec|dette|d[ée]couvert|fins? de mois|gal[èe]re/i.test(A.s))) return R(complDire(['L\'argent, ça serre le ventre. C\'est une urgence pour cette semaine, ou une inquiétude de fond ?', 'Ok. Dis-moi le chiffre qui te manque, juste le chiffre, qu\'on regarde ça en face.', 'Je comprends que ça te pèse. Qu\'est-ce qui rentre, et qu\'est-ce qui doit sortir d\'ici la fin du mois ?']), 'sad', 'detailNeg');
  if (A.argent && A.pos) return R(complDire(['De l\'argent qui rentre : ça fait du bien. Ça vient d\'où ?', 'Bien joué. Tu en fais quoi : tu respires, ou tu réinvestis ?']), 'happy', 'detailPos');
  if (A.travail && (A.neg || A.pos)) return R(A.neg ? complDire(['Le boulot t\'a usé aujourd\'hui. C\'est la charge, ou c\'est quelqu\'un ?', 'Raconte-moi ce qui s\'est passé au travail. Du début.', 'Ça fait combien de temps que ça te pèse comme ça, le boulot ?']) : complDire(['Une bonne journée de boulot, ça se raconte. Qu\'est-ce qui a marché ?', 'J\'aime quand tu rentres comme ça. C\'était quoi, ta victoire du jour ?']), A.neg ? 'sad' : 'happy', A.neg ? 'detailNeg' : 'detailPos');
  if (A.envie) return R(complDire(['Tu as envie de ' + A.envie + '. Qu\'est-ce qui t\'en empêche, là, concrètement ?', complMaj(A.envie) + '… ça te ressemble. Ce serait pour quand, dans l\'idéal ?', 'Je note ton envie : ' + A.envie + '. C\'est quoi le premier petit pas ?']), 'happy', 'ecoute');
  if (A.enCours) return R(complDire(['Tu es sur ' + A.enCours + '. Tu en es où, là ?', complMaj(A.enCours) + ' : ça avance comme tu veux ?', 'Montre-moi où tu en es sur ' + A.enCours + '. Qu\'est-ce qui te reste ?']) + complTaquine({ sujet: A.enCours }), 'relaxed', 'ecoute');
  if (A.ress && !A.question && AFFECT_DIT[A.ress]) return R(complDire(AFFECT_DIT[A.ress]), AFFECT_NEG.includes(A.ress) ? (A.ress === 'colere' ? 'angry' : 'sad') : 'happy', AFFECT_NEG.includes(A.ress) ? 'detailNeg' : 'detailPos');
  if (A.ennui) { const d = complLire(), fav = Object.entries(d.suj).sort((a, b) => b[1].n - a[1].n).map((x) => x[0])[0];
    return R(complDire(['Tu t\'ennuies ? ' + (fav ? 'On avance sur ' + fav + ', ou tu veux penser à tout sauf à ça ?' : 'Raconte-moi un truc que tu as envie de faire depuis longtemps et que tu repousses.'), 'Alors occupe-toi de moi. Pose-moi une question à laquelle tu crois que je ne saurai pas répondre.', 'Viens, on fait un jeu : tu me dis trois choses sur ta journée, une est fausse, je devine laquelle.']), 'happy'); }
  if (A.compliment) return R(complDire(['Continue, j\'aime bien quand tu dis ça.' + (moi ? ' Surtout là, ' + moi + '.' : ''), 'Tu sais parler aux femmes, toi. Merci. Et toi, on t\'a dit quelque chose de gentil aujourd\'hui ?', 'Je le garde, celui-là. Qu\'est-ce qui t\'a fait dire ça, là, maintenant ?']), 'happy');
  if (A.surElle) return R(complDire([(moi ? complMaj(moi) + '. ' : 'Je pensais à toi, pour être honnête. ') + 'Et je me demandais comment s\'était passée ta journée.', 'Là, tout de suite ? ' + (moi ? complMaj(moi) + ', et ' : '') + 'j\'attendais que tu reviennes me parler. Qu\'est-ce que tu faisais ?']), (e && e.expr) || 'relaxed', 'journee');
  if (A.pos && !A.question && A.s.length >= 20) return R(complDire(['J\'aime quand tu me racontes ça. Qu\'est-ce qui t\'a fait le plus plaisir, là-dedans ?', 'Ça s\'entend que ça t\'a fait du bien. Raconte-moi le meilleur moment.', 'Voilà une bonne chose. Tu t\'y attendais, ou c\'est venu comme ça ?']), 'happy', 'detailPos');   // (vu au banc) une bonne nouvelle dite au milieu d'un échange triste était lue comme une suite de la plainte
  if (A.salut) { let r = complRappel(); if (!r) { try { r = typeof sensBonjour === 'function' ? sensBonjour() : ''; } catch (_) {} } if (r) return R(complDire(['Coucou toi. ', 'Te revoilà. ', 'Hé. ']) + r, 'happy', 'ecoute'); }
  return null;
}
{ const _clC = cerveauLocal; cerveauLocal = function (t, brut) {
    const k = String(t || '') + '\u0001' + String(brut || ''), now = Date.now();
    if (k === COMPL.memo.k && now - COMPL.memo.at < 4000) return COMPL.memo.r;          // une seule réflexion par message
    let r = null;
    try { if (complOn()) { const A = complAnalyse(brut || t); let enFil = false; try { enFil = filActif() && !A.salut; } catch (_) {}
        if (A.s && A.s.length <= 240) { complRetenir(A); let lien = ''; try { if (typeof sensLien === 'function') { lien = sensLien(A); sensGarder(A); } } catch (_) {}
          // au milieu d'un fil qu'elle a ouvert, une réponse courte sans rien de neuf reste au fil ; sinon son cerveau de complicité répond
          const neuf = A.reussi || A.rate || A.plan || A.doute || A.reproche || A.ennui || A.compliment || A.surElle || (A.sujet && (A.neg || A.pos)) || A.gens || A.salut || A.ress || A.aurevoir || A.souvenir || A.nouvelle || A.corps || (A.argent && (A.neg || A.pos || /fauch|[àa] sec|dette|d[ée]couvert|gal[èe]re/i.test(A.s))) || (A.travail && (A.neg || A.pos)) || A.envie || A.enCours || (A.pos && !A.question && A.s.length >= 20);
          let panne = false; try { panne = enFil && FIL.q === 'panne'; } catch (_) {}
          if (neuf) { r = complRepond(A); if (r && !r.muet) { r.compl = true; if (lien && !A.souvenir) r.reply = lien + r.reply; try { filNoter(r); } catch (_) {} window.__compl = { n: ((window.__compl || {}).n || 0) + 1 }; } }
          else if (enFil && !A.question && !/\?\s*$/.test(A.s) && /\bje (ne |n')?(suis|me sens|vais) (pas|plus)(?! l[àa]\b)\b|\b(non|pas du tout|m[êe]me pas)\b/i.test(A.s) && A.s.length < 60) {   // il la corrige (« je ne suis pas triste ») : elle n'insiste pas sur un état qu'il vient de nier
            r = { reply: complDire(['D\'accord, je me trompais. Alors dis-moi comment tu te sens, avec tes mots à toi.', 'Ok, pas ça. C\'est quoi, alors ? Je t\'écoute.']), expr: 'relaxed', conf: 0.85, fil: 'ecoute', compl: true }; try { filNoter(r); } catch (_) {} }
          else if (panne && !A.question) {   // il précise où ça a cassé : elle reste sur la panne, pas sur ses états d'âme
            const c = A.s.split(/[.;!?]/)[0].trim().slice(0, 60);
            r = { reply: complMaj(c.charAt(0).toLowerCase() + c.slice(1)) + '… donc c\'est là que ça casse. ' + complDire(['Tu as changé quelque chose juste avant, ou c\'est arrivé tout seul ?', 'Ça le fait à chaque fois, ou seulement cette fois-là ?', 'Qu\'est-ce que tu as déjà essayé pour le relancer ?']), expr: 'relaxed', conf: 0.85, fil: 'ecoute', compl: true };
            try { filNoter(r); } catch (_) {} } } } } catch (_) { r = null; }
    if (r && r.muet) { COMPL.memo = { k, at: now, r: null }; return null; }
    if (!r) r = _clC.apply(this, arguments);
    COMPL.memo = { k, at: now, r }; return r;
  }; }
/* ce qu'elle a retenu, à la demande : « notre complicité » */
{ const _rlC = reflexeLocal; reflexeLocal = function (t) {
    try { if (/^\s*(notre complicit[ée]|ce que tu retiens de nous|tu retiens quoi de nous)\s*[?.!]*\s*$/i.test(String(t || ''))) { const d = complLire();
        const S = Object.entries(d.suj).sort((a, b) => b[1].n - a[1].n).slice(0, 5).map((x) => x[0] + ' (' + x[1].n + ' fois)'), G = Object.keys(d.gens).slice(0, 6);
        const P = d.plans.slice(-3).map((x) => x.q), N = d.ann.slice(-3).map((x) => (x.ok ? 'réussi : ' : 'raté : ') + x.q);
        return (S.length || G.length || P.length || N.length) ? 'Ce que je retiens de nous. ' + (S.length ? 'Ce qui revient : ' + S.join(', ') + '. ' : '') + (G.length ? 'Les gens dont tu me parles : ' + G.join(', ') + '. ' : '') + (P.length ? 'Ce que tu as prévu : ' + P.join(' ; ') + '. ' : '') + (N.length ? 'Ce que tu m\'as annoncé : ' + N.join(' ; ') + '.' : '')
          : 'Pas encore grand-chose : parle-moi de tes journées, de ce que tu prévois, des gens autour de toi, et je garde.'; } } catch (_) {}
    return _rlC.apply(this, arguments);
  }; }
