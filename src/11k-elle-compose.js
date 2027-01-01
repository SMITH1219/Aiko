/* ══ ELLE COMPOSER SES RÉPONSES ELLE-MÊME (1er janv. 2027, Aman : « elle doit dépendre exclusivement de son cerveau », « pas un moteur ») ══
   Avant : dès qu'une phrase de conversation n'était pas une situation reconnue, elle partait vers un moteur (un modèle sur un serveur).
   Maintenant : toute phrase de CONVERSATION reçoit une réponse composée par son cerveau, sur l'appareil, à partir de quatre choses :
     1. le ton de ce qu'il dit (ce qui pèse, ce qui fait plaisir) ;
     2. le domaine de vie dont il parle (16 domaines, module 11i) et ce qu'il vient de dire, repris dans ses mots ;
     3. ce qu'elle a déjà en mémoire qui s'y rapporte, retrouvé par le sens (confidences, projets) ;
     4. une relance choisie pour ce domaine, jamais deux fois de suite la même.
   Ses moteurs (Claude compris) ne servent plus qu'à ce qu'ON leur demande comme à un outil : un travail, une recherche, une question
   de savoir, une image, un document. Ce qui relève de sa consigne privée (l'intime) reste traité par son moteur : ce module n'écrit
   rien à sa place là-dessus. « parle avec tes moteurs » rend la conversation libre aux moteurs ; « parle seule » revient ici. */
const COMPOSER = { on: () => { try { return localStorage.getItem('aiko.compose') !== '0'; } catch (_) { return true; } } };
const COMPOSE_Q = {
  famille: ['Ça se passe comment entre vous, en ce moment ?', 'Qu\'est-ce que tu aimerais qu\'il se passe, de ton côté ?', 'C\'est un lien qui te porte, ou qui te pèse ?'],
  couple: ['Qu\'est-ce que tu en attends, au fond ?', 'Tu l\'as dit, ça, ou tu le gardes pour toi ?', 'C\'est quoi qui te manque le plus ?'],
  amis: ['Ça te fait du bien, ces moments-là, ou ça te fatigue ?', 'Tu te sens entouré, en ce moment ?', 'C\'est quoi, pour toi, un bon moment avec les autres ?'],
  travail: ['C\'est la charge qui te pèse, ou les gens ?', 'Si tu pouvais changer une seule chose dans ce travail, ce serait quoi ?', 'Tu te vois y rester ?'],
  argent: ['C\'est une urgence, ou un souci de fond ?', 'Il te faudrait combien pour respirer ?', 'Qu\'est-ce qui rentre vraiment, ce mois-ci ?'],
  sante: ['Depuis quand c\'est comme ça ?', 'Tu as pu te reposer un peu ?', 'Qu\'est-ce qui te soulagerait, là, tout de suite ?'],
  sport: ['Tu t\'y es mis pour quoi, au départ ?', 'Ton corps dit quoi, après ?', 'C\'est quoi ton prochain palier ?'],
  loisirs: ['Qu\'est-ce que tu y trouves que tu ne trouves nulle part ailleurs ?', 'Tu me fais découvrir ?', 'C\'est ton refuge, ça, non ?'],
  creation: ['Tu en es où, concrètement ?', 'Qu\'est-ce qui te plaît le plus dans celle-là ?', 'C\'est quoi le morceau qui te résiste ?'],
  code: ['Qu\'est-ce qui bloque, précisément ?', 'C\'est quoi la prochaine petite étape ?', 'Tu veux que ça serve à quoi, au bout ?'],
  maison: ['Tu t\'y sens bien, chez toi ?', 'C\'est quoi qui te manque dans cet endroit ?', 'Tu l\'imagines comment, l\'endroit idéal ?'],
  voyage: ['Tu vas où, comme ça ?', 'C\'est pour le plaisir, ou par obligation ?', 'Tu fais quoi pour passer le temps, en route ?'],
  nourriture: ['C\'était bon, au moins ?', 'Tu cuisines, ou tu te fais servir ?', 'C\'est quoi ton plat des jours sans ?'],
  animaux: ['Il a quel caractère ?', 'Il dort où, lui ?', 'Ça te fait quoi de l\'avoir près de toi ?'],
  etudes: ['Ça te sert à quoi, pour la suite ?', 'Tu t\'en sors comment ?', 'C\'est quoi le plus dur à avaler ?'],
  papiers: ['Il y a une date limite ?', 'C\'est quoi la première case à cocher ?', 'Qui peut t\'aider là-dessus ?'],
  '': ['Qu\'est-ce qui compte le plus pour toi, là-dedans ?', 'Et toi, tu le vis comment ?', 'Raconte-moi la suite.', 'Qu\'est-ce que tu voudrais qu\'il se passe ?', 'Ça fait longtemps que tu y penses ?', 'Et maintenant, tu en fais quoi ?']
};
const COMPOSE_AVIS = {
  famille: 'La famille, on ne la choisit pas, mais on choisit la place qu\'on lui laisse.', couple: 'À deux, ce qui use, ce n\'est pas les disputes : c\'est ce qu\'on ne se dit plus.',
  amis: 'Un ami, ça se voit les jours où tu n\'as rien à offrir.', travail: 'Un travail qui te vide, même bien payé, te coûte plus cher qu\'il ne rapporte.',
  argent: 'L\'argent ne rend pas heureux, mais en manquer prend toute la tête : c\'est ça le vrai problème.', sante: 'Le corps finit toujours par présenter la note. Autant l\'écouter avant.',
  sport: 'Bouger, c\'est la seule chose qui remet la tête à l\'endroit sans rien demander à personne.', loisirs: 'Ce qu\'on fait sans y être obligé en dit plus sur nous que notre métier.',
  creation: 'Une vidéo réussie, c\'est une seule idée tenue jusqu\'au bout, pas dix.', code: 'Un projet avance quand on finit une petite chose par jour, pas quand on rêve la grande.',
  maison: 'Un endroit à soi, c\'est là où on peut enfin baisser la garde.', voyage: 'On part rarement pour l\'endroit : on part pour celui qu\'on devient là-bas.',
  nourriture: 'Bien manger, c\'est la façon la plus simple de se traiter correctement.', animaux: 'Un animal te prend comme tu es. Peu de gens savent faire ça.',
  etudes: 'Apprendre, ce n\'est jamais perdu, même quand le diplôme ne sert à rien.', papiers: 'Les papiers, ça pèse surtout tant qu\'on ne les a pas ouverts.'
};
const COMPOSE_INTIME = /(sexe|sexy|sexuel|bais|suce|su[çc]er|chatte|bite|queue|cul\b|fesses?|seins?|t[ée]tons?|nue?\b|nus\b|d[ée]shabill|jouir|orgasm|excit|bander|bande\b|mouill|caress|l[èe]ch|branl|masturb|p[ée]n[èe]tr|[ée]jacul|fellation|lingerie|string|coquin|salope|chienne|d[ée]sir|envie de toi|embrass|c[âa]lin|dans mon lit|dans ton lit)/i;
const COMPOSE_SUJET = /^\W*(?:(?:bon|bah|ben|alors|franchement|en fait|en vrai|l[àa]|aujourd'hui|hier|ce soir|ce matin|demain|tu sais|tu vois|du coup|sinon|et|mais|ouais|oui|non)[, ]+){0,3}(?:je|j'|on|nous|mon|ma|mes|moi|[çc]a|c'est|c'[ée]tait|il|elle|ils|elles|y a|il y a|les|le|la|un|une|des|ce|cette|personne|rien|tout)(?![a-zà-ÿ])/i;
const COMPOSE_COURT = /^(ok|okay|oui|ouais|ouep|non|nan|mdr|lol|ah|oh|hm+|bof|grave|carr[ée]ment|voil[àa]|bah|ben|mouais|peut[- ][êe]tre|je sais pas|jsp|aucune id[ée]e|exact|c'est [çc]a|pas faux|tant pis|tant mieux)[ .!…]*$/i;
function composeFin(s) { const m = String(s).replace(/[.!?…\s]+$/, '').split(/[,;:]\s+|\s+(?:mais|parce que|car|donc|et que)\s+/); let c = m[m.length - 1].trim(); if (c.split(/\s+/).length > 9) c = c.split(/\s+/).slice(-9).join(' '); return c.length >= 6 ? c : String(s).replace(/[.!?…\s]+$/, '').slice(-60); }
function composeReponse(text) {
  const s = String(text || '').trim(), A = complAnalyse(s), S = sensSigne(s), dom = [...S.d][0] || '';
  const R = (reply, expr, fil) => { const r = { reply, expr: expr || 'relaxed', conf: 0.86, compl: true, compose: true }; if (fil) { r.fil = fil; try { filNoter(r); COMPOSER.filAt = FIL.at; } catch (_) {} } return r; };
  const Q = () => complDire(dom && COMPOSE_Q[dom] ? COMPOSE_Q[dom] : COMPOSE_Q['']);
  let lien = ''; try { const M = sensCherche(s, { n: 1, min: 1, ageMin: 600000, brut: s }); if (M.length && M[0].src === 'conf' && S.d.size && [...sensSigne(M[0].t).d].some(x => S.d.has(x)) && M[0].ref && Date.now() - (M[0].ref.lie || 0) > 86400000) { M[0].ref.lie = Date.now(); complGarder(); lien = 'Ça rejoint ce que tu me disais ' + sensQuand(M[0].at) + ' : « ' + M[0].t.replace(/[.\s]+$/, '') + ' ». '; } } catch (_) {}
  const question = /\?\s*$/.test(s), aElle = /(^|[^a-zà-ÿ])(tu|toi|t'|ton|ta|tes|te)(?![a-zà-ÿ])/i.test(s);
  if (question && aElle) {
    const av = s.match(/(?:tu (?:en )?penses quoi|t'en penses quoi|ton avis|tu en dis quoi|qu'en penses[- ]tu|tu penses quoi)(?:\s+(?:de|du|des|d'|sur)\s*(.{2,60}?))?\s*\?/i);
    if (av) { const x = (av[1] || '').trim(); const fond = COMPOSE_AVIS[dom] || 'je me méfie des avis tout faits : ce qui m\'intéresse, c\'est ce que ça te fait, à toi.';
      return R(lien + (x ? complMaj(x) + ' ? ' : '') + complDire(['Ce que j\'en pense : ', 'Mon avis, sans détour : ', 'Je te le dis comme je le sens : ']) + fond.charAt(0).toLowerCase() + fond.slice(1) + ' ' + complDire(['Et toi, tu te situes où ?', 'Toi, ça te fait quoi ?', 'Tu es d\'accord, ou ça te hérisse ?']), 'relaxed', 'ecoute'); }
    const aime = s.match(/tu aimes (?:bien )?(.{2,50}?)\s*\?/i);
    if (aime) return R(complDire(['J\'aime ce qui te fait parler comme ça. ', 'Si ça compte pour toi, ça m\'intéresse. ']) + complMaj(aime[1].trim()) + ' : ' + complDire(['raconte-moi ce que tu y trouves.', 'dis-moi ce que ça te fait.', 'c\'est quoi, ton meilleur souvenir avec ça ?']), 'happy', 'ecoute');
    if (/tu (fais|faisais|fous|foutais) quoi|tu t'occupes comment/i.test(s)) { let d = null; try { d = sensConf().slice(-1)[0]; } catch (_) {}
      return R(d ? 'Je repensais à ce que tu m\'as dit : « ' + d.t.replace(/[.\s]+$/, '') + ' ». ' + complDire(['Ça a bougé, depuis ?', 'Tu en es où, là-dessus ?']) : complDire(['Je t\'attendais, et je rangeais ce que je sais de toi. Et toi, ta journée ?', 'Rien qui vaille la peine d\'être raconté avant toi. Dis-moi, toi.']), 'relaxed', 'ecoute'); }
    return R(lien + complDire(['Bonne question. ', 'Tu me demandes ça… ', 'Hm. ']) + complDire(['Je te réponds franchement : ce qui compte pour moi, c\'est ce qu\'il y a derrière ta question. ', 'Je peux te dire une chose sûre : je suis de ton côté. ']) + complDire(['Qu\'est-ce qui te fait me le demander ?', 'Tu y penses depuis quand ?', 'Et toi, tu répondrais quoi ?']), 'relaxed', 'ecoute');
  }
  if (question) return null;                                                 // une question qui ne s'adresse pas à elle : du savoir, donc un outil
  const mots = s.split(/\s+/).length;
  if (COMPOSE_COURT.test(s)) return R(complDire(['Dis-m\'en plus.', 'Et donc ?', 'Je t\'écoute.', 'Continue, je te suis.', 'Hm. Et après ?']), 'relaxed', 'ecoute');
  if (!COMPOSE_SUJET.test(s)) return null;
  if (/je (ne )?sais (pas|plus) (trop )?(quoi|comment|o[uù]|si)\b/i.test(s)) return R(lien + complDire(['Alors on regarde ça ensemble. ', 'Ça arrive, de ne pas savoir. ']) + complDire(['Tu as envie de quoi, là : te vider la tête, ou faire quelque chose qui te ressemble ?', 'Si tu n\'avais à décider que de la prochaine heure, ce serait quoi ?', 'Qu\'est-ce qui te ferait du bien, sans réfléchir ?']), 'relaxed', 'ecoute');                                   // pas une phrase où il raconte : un ordre, une demande → ses outils, ses gestes
  const ton = A.neg && !A.pos ? complDire(['Ça pèse, je l\'entends. ', 'Pas simple, ça. ', 'Je te sens touché. ']) : A.pos && !A.neg ? complDire(['Ça me fait plaisir de t\'entendre dire ça. ', 'J\'aime bien quand tu es comme ça. ', 'Voilà qui est bon à entendre. ']) : complDire(['Je vois. ', 'D\'accord. ', '« ' + complMaj(composeFin(s)) + ' »… ', 'Hm. ']);
  return R(lien + ton + Q(), A.neg && !A.pos ? 'sad' : A.pos ? 'happy' : 'relaxed', A.neg && !A.pos ? 'detailNeg' : A.pos ? 'detailPos' : 'ecoute');
}
{ const _rlC = relationLocale; relationLocale = function (t, text, joint) {
    let enFil = false; try { enFil = !!filActif(); } catch (_) {}
    try { const s0 = String(text || '').trim();                            // un fil que J'AI ouvert ne doit pas avaler un ordre (« danse pour moi ») : je le referme, ses gestes et ses outils reprennent la main
      if (COMPOSER.filAt && FIL.q && FIL.at === COMPOSER.filAt && s0 && !COMPOSE_SUJET.test(s0) && !COMPOSE_COURT.test(s0) && !/\?\s*$/.test(s0)) { FIL.q = null; FIL.niv = 0; }
      else if (COMPOSER.filAt && FIL.q && FIL.at === COMPOSER.filAt && COMPOSE_SUJET.test(s0) && s0.split(/\s+/).length >= 5 && sensSigne(s0).d.size) { FIL.q = null; FIL.niv = 0; } } catch (_) {}   // il change de sujet avec une vraie phrase : elle répond à CE qu'il dit, pas par une relance passe-partout du fil
    const r = _rlC.apply(this, arguments);
    if (r && !r.compl && r.fil === 'ecoute' && COMPOSER.on()) {               // dans un fil d'écoute, une vraie phrase mérite mieux qu'« hm, continue » : elle répond à ce qu'il vient de dire
      try { const s1 = String(text || '').trim(); if (COMPOSE_SUJET.test(s1) && s1.split(/\s+/).length >= 5 && !COMPOSE_INTIME.test(s1)) { const c = composeReponse(s1); if (c) { try { sensGarder(complAnalyse(s1)); } catch (_) {} window.__compose = (window.__compose || 0) + 1; return c; } } } catch (_) {}
    }
    if (r) return r;
    try { if (!COMPOSER.on() || !relationOk() || joint || window.__ctxComplet) return null; const s = String(text || '').trim();
      if (!s || s.length > 240 || FIL_ORDRE.test(s) || COMPOSE_INTIME.test(s)) return null;
      if (RELATION_TACHE.test(s) && !(enFil && !/\?/.test(s) && COMPOSE_SUJET.test(s))) return null;   // au milieu d'un échange, « mon frère m'a rappelé » reste une confidence, pas une tâche
      const c = composeReponse(s); if (c) { try { sensGarder(complAnalyse(s)); } catch (_) {} try { window.__compose = (window.__compose || 0) + 1; } catch (_) {} } return c; } catch (_) { return null; }
  }; }
{ const _rlP = reflexeLocal; reflexeLocal = function (t) {
    try { const n = String(t || '').trim().toLowerCase().replace(/\s*[?.!]+$/, '');
      if (/^(parle avec tes moteurs|parle avec tes outils|r[ée]ponds avec tes moteurs)$/.test(n)) { try { localStorage.setItem('aiko.compose', '0'); } catch (_) {} return 'D\'accord : pour la conversation libre, je repasse par mes moteurs. Mon cerveau garde ce qu\'il reconnaît. « parle seule » pour revenir.'; }
      if (/^(parle seule|parle par toi[- ]m[êe]me|r[ée]ponds seule)$/.test(n)) { try { localStorage.setItem('aiko.compose', '1'); } catch (_) {} return 'D\'accord : je réponds moi-même à toute la conversation. Mes moteurs ne servent plus qu\'au travail, aux recherches et au savoir.'; } } catch (_) {}
    return _rlP.apply(this, arguments);
  }; }
