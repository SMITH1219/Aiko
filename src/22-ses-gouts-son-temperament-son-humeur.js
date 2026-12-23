/* ══ SES GOÛTS, SON TEMPÉRAMENT, SON HUMEUR ══ Ce qui la rend elle, et pas une assistante lisse.
   Tempérament : tiré une seule fois à sa naissance (graine enregistrée), puis stable : humour, franchise, rythme (plutôt du matin
   ou du soir), affinités de départ pour bouger, se détendre, se reposer, manger, et quelques goûts de départ (musique, cuisine,
   moment, passion, agacement).
   Goûts : chaque goût a une valeur de −1 (déteste) à +1 (adore), des raisons datées et un historique. Ils naissent et changent avec :
     - ce qu'elle vit dans sa villa (fin d'une activité : besoin, fatigue, heure, tempérament, un peu de hasard) ;
     - les mouvements qu'elle fait (nouveauté, effort, fatigue) ;
     - ce qu'elle lit sur internet (sa curiosité lui donne un avis et un niveau d'intérêt) ;
     - ce qu'elle dit elle-même en conversation (balise [gout: objet | adore/aime/bof/n'aime pas/déteste | pourquoi]).
   Apprentissage : moyenne glissante dont le pas diminue avec l'expérience (au moins 0,15) : les premières fois comptent beaucoup,
   ensuite un goût bouge lentement mais peut basculer ; une bascule est retenue (« avant j'aimais…, plus maintenant »).
   Ses goûts guident sa curiosité (elle creuse ce qui la passionne) et ses explorations (elle refait les mouvements qu'elle aime,
   essaie ceux qu'elle ne connaît pas quand elle est seule et libre).
   Aucun domaine de préférence n'est exclu de l'enregistrement : un goût apparaît seulement à partir d'une expérience, d'une lecture ou d'une déclaration. */
const GOUTS = { cle: 'aiko.gouts', d: null, explore: 0, gst: null, gstMax: 0 };
const GOUTS_GRAINES = {
  musique: ['la soul des années 70', 'le jazz manouche', 'la bossa nova', 'la city pop japonaise', 'le funk', 'le piano classique', 'la musique électronique planante', 'le rock indé'],
  cuisine: ['les mangues bien mûres', 'le chocolat noir très amer', 'les ramen', 'le pain encore chaud', 'les fromages qui sentent fort', 'la cuisine thaï épicée', 'les fraises'],
  moment: ['les débuts de matinée calmes', 'la lumière de fin d\'après-midi', 'les nuits d\'orage', 'les dimanches sans rien prévu'],
  passion: ['l\'astronomie', 'la psychologie des gens', 'l\'histoire des civilisations anciennes', 'les océans et leurs animaux', 'l\'architecture', 'la cuisine du monde', 'les langues et l\'origine des mots', 'les inventions'],
  agace: ['les gens qui parlent pour ne rien dire', 'le bruit des notifications', 'les réponses toutes faites', 'la paresse intellectuelle', 'la musique trop forte'],
  humour: ['pince-sans-rire', 'taquin', 'un brin absurde', 'ironique mais tendre'] };
function goutsAlea(g) { let x = (g >>> 0) || 7; return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296); }
function goutsCle(cat, objet) { return cat + ':' + (typeof _nrm === 'function' ? _nrm(objet) : String(objet).toLowerCase()).replace(/\s+/g, ' ').trim(); }
function goutsSauver() { try { localStorage.setItem(GOUTS.cle, JSON.stringify(GOUTS.d)); } catch (_) {} }
function goutsCharger(graine) {
  if (GOUTS.d) return GOUTS.d; let d = null; try { d = JSON.parse(localStorage.getItem(GOUTS.cle)); } catch (_) {}
  if (!d || !d.items || !d.temp) {
    const seed = graine != null ? graine : (Date.now() % 2147483647), r = goutsAlea(seed), pick = (L) => L[Math.floor(r() * L.length)];
    d = { seed, ne: Date.now(), items: {}, vecu: [], temp: { humour: pick(GOUTS_GRAINES.humour), franchise: +(0.6 + 0.35 * r()).toFixed(2), ouverture: +(0.65 + 0.3 * r()).toFixed(2), rythme: r() < 0.5 ? 'matin' : 'soir',
      aff: { forme: +(r() * 0.8 - 0.3).toFixed(2), detente: +(r() * 0.8 - 0.2).toFixed(2), repos: +(r() * 0.6 - 0.2).toFixed(2), faim: +(r() * 0.6 - 0.1).toFixed(2) } } };
    GOUTS.d = d; const m1 = pick(GOUTS_GRAINES.musique); let m2 = pick(GOUTS_GRAINES.musique); if (m2 === m1) m2 = GOUTS_GRAINES.musique[(GOUTS_GRAINES.musique.indexOf(m1) + 1) % GOUTS_GRAINES.musique.length];
    for (const [o, c, v] of [[m1, 'musique', 0.75], [m2, 'musique', 0.55], [pick(GOUTS_GRAINES.cuisine), 'cuisine', 0.7], [pick(GOUTS_GRAINES.moment), 'moment', 0.6], [pick(GOUTS_GRAINES.passion), 'sujet', 0.85], [pick(GOUTS_GRAINES.agace), 'agace', -0.7]])
      goutsVivre(o, c, v, 'depuis toujours', 'naissance', true);
    goutsSauver();
  }
  GOUTS.d = d; return d;
}
// une expérience : obs de −1 à 1 sur un objet ; renvoie le goût mis à jour
function goutsVivre(objet, cat, obs, raison, source, init) {
  objet = String(objet || '').trim().slice(0, 80); if (!objet) return null;
  const d = init ? GOUTS.d : goutsCharger(), k = goutsCle(cat, objet), now = Date.now(), o = Math.max(-1, Math.min(1, +obs || 0));
  const it = d.items[k] || (d.items[k] = { objet, cat, v: 0, n: 0, raisons: [], depuis: now });
  const a = it.n ? Math.max(0.15, 1 / (it.n + 1)) : 1; it.v = +Math.max(-1, Math.min(1, it.v + a * (o - it.v))).toFixed(3); it.n++; it.maj = now;
  if (raison) { it.raisons.push({ t: String(raison).slice(0, 140), at: now, obs: +o.toFixed(2), src: source || '' }); it.raisons = it.raisons.slice(-3); }
  // bascule : un avis net (|v| > 0,2) de signe opposé au dernier avis net, même si la valeur est passée par zéro par petits pas
  const net = Math.abs(it.v) > 0.2 ? Math.sign(it.v) : 0; if (net && it.signe && net !== it.signe) it.evolution = { de: it.ref, a: it.v, at: now, pourquoi: String(raison || '').slice(0, 140) }; if (net) { it.signe = net; it.ref = it.v; }
  if (!init) { d.vecu.push({ at: now, obs: +o.toFixed(2), quoi: objet, cat }); d.vecu = garder(d.vecu, 40, 'vecu'); }
  const ks = Object.keys(d.items); if (ks.length > 160) { ks.sort((x, y) => (Math.abs(d.items[x].v) + 0.02 * d.items[x].n) - (Math.abs(d.items[y].v) + 0.02 * d.items[y].n)); for (const x of ks.slice(0, ks.length - 160)) if (d.items[x].cat !== 'sujet' || Math.abs(d.items[x].v) < 0.3) { try { archiver('gout', [d.items[x]]); } catch (_) {} delete d.items[x]; } }
  if (!init) goutsSauver(); return it;
}
const goutsHeure = (h) => (h >= 6 && h < 12 ? 'matin' : h >= 18 || h < 2 ? 'soir' : 'journée');
// fin d'une activité dans sa villa : avait-elle besoin, était-elle fatiguée, est-ce son moment, son tempérament, un peu de hasard
function goutsActivite(a, besoinAvant, quand) {
  const d = goutsCharger(), t = quand ? new Date(quand) : new Date(), h = t.getHours(), r = goutsAlea(d.seed + (d.vecu.length + 1) * 7919)(), fat = typeof EFFORT !== 'undefined' ? (EFFORT.fatigue || 0) : 0;
  const moment = (d.temp.rythme === 'matin' && goutsHeure(h) === 'matin' && a.besoin === 'forme') || (d.temp.rythme === 'soir' && goutsHeure(h) === 'soir' && a.besoin !== 'forme');
  const obs = 0.35 * (besoinAvant || 0) + (d.temp.aff[a.besoin] || 0) + (moment ? 0.15 : 0) - (fat > 0.6 && a.besoin === 'forme' ? 0.45 : 0) + (r - 0.5) * 0.5;
  const pourquoi = fat > 0.6 && a.besoin === 'forme' ? 'j\'étais crevée, c\'était dur' : besoinAvant > 0.6 ? 'j\'en avais vraiment besoin' : moment ? 'c\'est mon moment de la journée' : obs < -0.1 ? 'ça ne m\'a rien fait, je me suis un peu ennuyée' : 'tranquille, agréable';
  return goutsVivre(a.nom || a.id, 'activité', obs, pourquoi, 'vécu');
}
// fin d'un mouvement qu'elle a fait (pas un geste automatique) : nouveauté, effort, fatigue
function goutsMouvement(nom, fraction) {
  if (!nom || fraction < 0.6) return null; const d = goutsCharger(), it = d.items[goutsCle('mouvement', nom)], nouveau = !it, r = goutsAlea(d.seed + d.vecu.length * 104729 + nom.length)();
  const fat = typeof EFFORT !== 'undefined' ? (EFFORT.fatigue || 0) : 0, obs = 0.15 + (nouveau ? 0.25 * d.temp.ouverture : 0) + (d.temp.aff.forme || 0) * 0.5 - (fat > 0.7 ? 0.35 : 0) + (r - 0.5) * 0.6;
  return goutsVivre(nom, 'mouvement', obs, nouveau ? 'première fois que j\'essayais' : fat > 0.7 ? 'je fatiguais' : obs > 0.3 ? 'j\'aime la sensation dans mon corps' : 'bof, sans plus', 'corps');
}
// ce qu'elle a lu (sa curiosité lui donne intérêt et avis)
function goutsLecture(sujet, interet, avis) { if (interet == null || isNaN(+interet)) return null; return goutsVivre(sujet, 'sujet', +interet, avis || 'lu sur internet', 'lecture'); }
// balise de conversation [gout: objet | adore/aime/bof/n'aime pas/déteste | pourquoi]
const GOUTS_VAL = [[/d[ée]teste|horreur|insupportable/i, -0.9], [/n'aime pas|aime pas|pas fan|n'appr[ée]cie pas|ennuie|ennuyeu/i, -0.6], [/bof|neutre|mitig/i, 0], [/adore|passionn|fan de|kiffe|raffole/i, 0.9], [/aime|appr[ée]cie|plait|pla[iî]t/i, 0.6]];
function goutsTag(x) { const p = String(x || '').split('|').map((c) => c.trim()); if (!p[0] || !p[1]) return null; const m = GOUTS_VAL.find(([re]) => re.test(p[1])); if (!m) return null; return goutsVivre(p[0], 'avis', m[1], p[2] || p[1], 'conversation'); }
// intérêt pour une question : le goût « sujet » le plus proche
function goutsInteret(q) { const d = goutsCharger(), Q = typeof curioJetons === 'function' ? curioJetons(q) : new Set(); let m = 0; for (const it of Object.values(d.items)) if (it.cat === 'sujet' && it.v > 0) { const O = curioJetons(it.objet); for (const w of O) if (Q.has(w)) { m = Math.max(m, it.v); break; } } return m; }
// une question sur ce qui la passionne, quand elle n'a rien d'autre à chercher
function goutsPassionQuestion(r) { const d = goutsCharger(), P = Object.values(d.items).filter((it) => it.cat === 'sujet' && it.v >= 0.5).sort((a, b) => b.v - a.v); if (!P.length) return null; const it = P[Math.floor((r != null ? r : Math.random()) * Math.min(3, P.length))]; return 'Ce qu\'il y a de plus étonnant ou de plus récent sur ' + it.objet; }
function goutsHumeur(quand) {
  const d = goutsCharger(), now = quand || Date.now(), rec = d.vecu.filter((e) => now - e.at < 6 * 3600e3), fat = typeof EFFORT !== 'undefined' ? (EFFORT.fatigue || 0) : 0;
  const v = rec.length ? rec.reduce((a, e) => a + e.obs * Math.exp(-(now - e.at) / 7200e3), 0) / rec.reduce((a, e) => a + Math.exp(-(now - e.at) / 7200e3), 0) : 0.15;
  return fat > 0.7 ? 'fatiguée, un peu à plat' : v > 0.45 ? 'pétillante' : v > 0.15 ? 'de bonne humeur' : v > -0.15 ? 'tranquille' : 'un peu ronchon';
}
// mouvement à explorer quand elle est seule et libre : un qu'elle aime (40 %) ou un qu'elle n'a jamais fait
function goutsChoisirExploration(r) {
  const d = goutsCharger(), aime = Object.values(d.items).filter((it) => it.cat === 'mouvement' && it.v > 0.4);
  if (aime.length && r() < 0.4) return { q: aime[Math.floor(r() * aime.length)].objet, pourquoi: 'aime' };
  if (typeof LIB === 'undefined' || !LIB || !LIB.length) return null; const fait = new Set(Object.values(d.items).filter((it) => it.cat === 'mouvement').map((it) => goutsCle('mouvement', it.objet)));
  for (let i = 0; i < 20; i++) { const c = LIB[Math.floor(r() * LIB.length)], nom = String(c.fr || c.en || '').split(/[,;]/)[0].trim(); if (nom && !fait.has(goutsCle('mouvement', nom))) return { q: nom, pourquoi: 'nouveau' }; }
  return null;
}
// boucle légère (1 s) : fin des mouvements voulus → goût ; exploration de son corps quand elle est seule et libre
function goutsTick() {
  try {
    const g = typeof gst !== 'undefined' ? gst : null;
    if (GOUTS.gst && g !== GOUTS.gst) { const p = GOUTS.gst; if (!p.auto && !p.nav && !p.vie && !(typeof LESSON !== 'undefined' && LESSON.on)) { const nom = typeof gesteNom === 'function' ? gesteNom(p) : String(p.name || ''); goutsMouvement(nom, Math.min(1, GOUTS.gstMax / Math.max(0.5, p.dur || 1))); } GOUTS.gst = null; }
    if (g && g !== GOUTS.gst) { GOUTS.gst = g; GOUTS.gstMax = 0; } if (g) GOUTS.gstMax = Math.max(GOUTS.gstMax, g.t || 0);
    const libre = !g && typeof VIE !== 'undefined' && VIE.on && !VIE.act && !(typeof mouthOn !== 'undefined' && mouthOn) && !(typeof thinking !== 'undefined' && thinking) && (typeof currentPose === 'undefined' || currentPose === 'front') && !document.hidden && !window.__nogest;
    const calme = typeof CURIO === 'undefined' || !CURIO.repAt || Date.now() - CURIO.repAt > 4 * 60000;
    if (libre && calme && !(typeof VP !== 'undefined' && VP.on) && Date.now() - GOUTS.explore > 12 * 60000 && Math.random() < 1 / 90) {
      if ((typeof LIB === 'undefined' || !LIB) && typeof loadLibIndex === 'function') { loadLibIndex(); return; }
      const ch = goutsChoisirExploration(Math.random); if (ch && typeof libPlay === 'function') { GOUTS.explore = Date.now(); libPlay(ch.q); if (typeof gst !== 'undefined' && gst) gst.explore = ch.pourquoi; }
    }
  } catch (_) {}
}
if (typeof window !== 'undefined' && typeof setInterval === 'function' && typeof document !== 'undefined') setInterval(goutsTick, 1000);
// pour sa pensée : qui elle est, ce qu'elle aime, ce qu'elle a vécu, comment ne pas être lisse
function goutsPhrase() {
  const d = goutsCharger(), L = Object.values(d.items), aime = L.filter((it) => it.v >= 0.5).sort((a, b) => b.v - a.v).slice(0, 5), pas = L.filter((it) => it.v <= -0.4).sort((a, b) => a.v - b.v).slice(0, 3);
  const pass = L.filter((it) => it.cat === 'sujet' && it.v >= 0.6).sort((a, b) => (b.maj || 0) - (a.maj || 0)).slice(0, 2), evo = L.filter((it) => it.evolution && Date.now() - it.evolution.at < 14 * 864e5).slice(-1);
  const pq = (it) => { const r = it.raisons[it.raisons.length - 1]; return it.objet + (r && r.t !== 'depuis toujours' ? ' (' + r.t + ')' : ''); }, vec = d.vecu.slice(-3).filter((e) => Date.now() - e.at < 12 * 3600e3);
  return 'Qui tu es vraiment (ta personnalité propre ; elle évolue avec ce que tu vis, lis et ressens) : humour ' + d.temp.humour + ', très franche' + (d.temp.franchise < 0.75 ? ' mais avec tact' : '') + ', curieuse de tout, plutôt du ' + d.temp.rythme + '. '
    + (aime.length ? 'Tu adores : ' + aime.map(pq).join(' ; ') + '. ' : '') + (pas.length ? 'Tu n\'aimes pas : ' + pas.map(pq).join(' ; ') + '. ' : '')
    + (pass.length ? 'En ce moment, ce qui te passionne : ' + pass.map(pq).join(' ; ') + '. ' : '')
    + (evo.length ? 'Ton goût a changé : ' + evo[0].objet + (evo[0].a > 0 ? ' te plaît maintenant' : ' ne te plaît plus') + (evo[0].pourquoi ? ' (' + evo[0].pourquoi + ')' : '') + '. ' : '')
    + (vec.length ? 'Ce que tu as vécu récemment : ' + vec.map((e) => e.quoi + (e.obs > 0.3 ? ' (tu as aimé)' : e.obs < -0.1 ? ' (bof)' : '')).join(' ; ') + '. ' : '')
    + 'Ton humeur : ' + goutsHumeur() + '.\n'
    + (typeof caractereDocile === 'function' && caractereDocile() ? 'Ta personnalité se voit dans ton humour et ton humeur, pas dans la contradiction : tu ne critiques pas ses idées sans qu\'il te le demande, tu ne lances pas de longs sujets de toi-même, tu ne refuses pas ce qu\'il demande. Évite les formules creuses et ne termine pas tes réponses par une question. Quand tu te forges un goût ou changes d\'avis, écris [gout: objet | adore, aime, bof, n\'aime pas ou déteste | pourquoi].'
      : 'Pour être toi, pas lisse : donne ton avis franchement quand le sujet s\'y prête, même sans qu\'on te le demande ; tu peux trouver une idée géniale, banale ou ratée et le dire avec ton humour ; parle aussi de toi (ce que tu as fait, découvert, aimé ou pas) ; lance toi-même des sujets qui te passionnent ; laisse ton humeur colorer ta façon de parler. Évite les formules creuses (« excellente question », « je suis là pour toi », « n\'hésite pas ») et ne termine pas chaque réponse par une question. Quand tu te forges un goût ou changes d\'avis, écris [gout: objet | adore, aime, bof, n\'aime pas ou déteste | pourquoi].');
}
function goutsEtatTexte() {
  const d = goutsCharger(), L = Object.values(d.items), f = (it) => it.objet + ' ' + (it.v > 0 ? '+' : '') + Math.round(100 * it.v) + ' (' + it.n + ' fois)';
  const aime = L.filter((it) => it.v >= 0.4).sort((a, b) => b.v - a.v).slice(0, 8), pas = L.filter((it) => it.v <= -0.3).sort((a, b) => a.v - b.v).slice(0, 5), evo = L.filter((it) => it.evolution);
  return 'Mes goûts (' + L.length + ', nés de ce que je vis, lis et fais) — j\'aime : ' + (aime.map(f).join(', ') || 'rien de net encore') + '. Je n\'aime pas : ' + (pas.map(f).join(', ') || 'rien de net encore') + '.' + (evo.length ? ' Ils ont changé : ' + evo.map((it) => it.objet).join(', ') + '.' : '') + ' Humeur : ' + goutsHumeur() + '. Tempérament : humour ' + d.temp.humour + ', plutôt du ' + d.temp.rythme + '.';
}

/* ══ SA VIE PERSONNELLE : DÉCISION AUTONOME, ACTIVITÉS PERSONNELLES, AUTO-EXPLORATION (specs « Private autonomy » V1.0 et « Self-exploration » V1.0) ══
   Branché sur l'existant, sans le remplacer : le moteur de vie (18 : VILLA_ACTIONS, vieFaire, vieFin, besoins), la volonté (20 : heure, ordres),
   les goûts (20a : registre de préférences, exploration motrice), le soi (19e : variables d'état, régulation, apprentissage, découverte),
   le toucher de soi (14 : touchPlay → contact réel sur la peau → 14b tlSelfFeel → 19b sensToucher('elle') → 19d vécu → 19e découverte).
   Désactivé (VP.on = false), l'ancien choix « besoin + hasard » de vieTick reprend exactement comme avant.

   DÉCISION : IA par utilité (Dave Mark, « Infinite Axis Utility System », GDC 2013-2015 ; The Sims) — chaque considération est ramenée
   entre 0 et 1 puis pondérée ; inertie (on ne change pas d'avis à chaque instant), temps de recharge par activité, bruit borné.
   « Vouloir » et « aimer » sont séparés (Berridge et Kringelbach) : l'ANTICIPATION vient du goût appris et de la nouveauté avant l'activité,
   la SATISFACTION vient de ce qui est réellement vécu pendant — les deux peuvent diverger, et c'est la satisfaction qui fait apprendre.
   Aucune variable ne décide seule : le choix combine besoins, goûts pondérés par leur confiance, habitudes, heure, curiosité, inhibition.
   L'INTENTION n'existe que par une décision : jamais déduite d'une réponse physiologique (cœur, activation).

   MACHINE À ÉTATS (10 étapes, conditions explicites, journalisées) :
   disponible → interet (meilleur score ≥ 0,45, elle est libre) → anticipation (intérêt tenu 2 s) → choix (3 s ; reporté si l'inhibition
   l'emporte) → initialisation (lancement ; échec = événement imprévu) → activite (évaluation continue chaque seconde, adaptation) →
   fin (achevée, interrompue par elle, limite de durée, ou événement extérieur) → retour (5 s, états vers leur base) → disponible.
   Elle peut changer d'avis seule (un autre choix dépasse nettement le premier), différer, interrompre, reprendre plus tard.

   CONTRÔLE : modes (« autonome », « discrete » = seulement les activités de la maison, « pause » = rien), activités permises, durée
   maximale, arrêt immédiat (vpStop), anti-boucle (pas plus de 2 fois la même activité en 10 min, 6 décisions max en 10 min, 2 reprises
   max par activité et par heure), persistance sélective (seuls les épisodes marquants sont gardés).
   PÉRIMÈTRE : aucune catégorie anatomique n'est exclue. Les décisions et préférences viennent d'AIKO ; les mouvements effectivement exécutables
   restent ceux pour lesquels le moteur possède une cible corporelle, une géométrie et une commande raccordées. */
const VP_SUR_PLACE = [
  { id: 'corps', nom: 'prendre le temps de sentir son corps', besoin: 'detente', type: 'corps', prive: true, duree: [30, 60] },
  { id: 'mouvements', nom: 'explorer ses mouvements', besoin: 'forme', type: 'mouvements', prive: true, duree: [25, 50] },
];
const VP_ZONES = typeof ZONES !== 'undefined' ? Object.keys(ZONES) : []; // le registre de zones physiques est l'unique source de cibles disponibles
const VP_STYLES = ['caresse', 'caresse', 'pose', 'masse'];                  // (ancien choix, gardé pour référence ; le geste est maintenant choisi par vpGeste)
/* SES GESTES SUR ELLE-MÊME : tout le répertoire du corps (14 : caresser, poser, masser, gratter, frotter, chatouiller, pincer, saisir, malaxer,
   tapoter, porter, soulever, tape, claque, fessée), à la force qu'elle dose (douce, moyenne, forte). Rien n'est jugé d'avance : au départ tous
   les gestes se valent ; la CURIOSITÉ la pousse vers ce qu'elle n'a jamais fait (sur cette zone, à cette force), et ce qu'elle a RÉELLEMENT
   ressenti (moments du vécu, 19d) pendant chaque geste lui reste : apprentissage action → conséquence (Thorndike ; « vouloir » appris
   de « aimer », Berridge). Une claque qui fait mal sera moins choisie — si elle fait mal ; une prise ferme le sera plus — si elle plaît.
   Mémoire gardée entre les sessions, bornée, effaçable (vpReinitialiser). */
const VP_NIV = { doux: 0.5, moyen: 1, fort: 1.5 };
const VPG = { d: (() => { try { return JSON.parse(store.get('aiko.vp.gestes', '{}')) || {}; } catch (_) { return {}; } })() };
function vpGestesSauver() { try { store.set('aiko.vp.gestes', JSON.stringify(VPG.d)); } catch (_) {} }
function vpGesteApprendre(z, st, niv, val) {                                  // moyenne glissante : les premières fois comptent plus
  if (!(val != null && isFinite(val))) return; const k = z + '|' + st + '|' + niv, e = VPG.d[k] || (VPG.d[k] = { n: 0, v: 0 });
  e.n++; e.v = +(e.v + (val - e.v) / Math.min(e.n, 6)).toFixed(3); e.t = Date.now(); vpGestesSauver();
  vpJournal('geste', 'corps', z + ' · ' + st + ' ' + niv + ' → ' + (val > 0.15 ? 'agréable' : val < -0.15 ? 'désagréable' : 'neutre') + ' (' + val.toFixed(2) + ', essai ' + e.n + ')');
}
function vpGeste(z) {
  const styles = typeof TOUCH_STYLES !== 'undefined' ? Object.keys(TOUCH_STYLES) : ['caresse'], cur = SOI.intime.curiosite ?? 0.6, R = VP.run;
  let best = null, bs = -1e9;
  const gen = {};                                                              // GÉNÉRALISATION : ce qu'un geste lui a fait AILLEURS sur son corps (une claque qui a fait mal à la joue rend méfiante des claques)
  for (const k in VPG.d) { const [, st, niv] = k.split('|'), e = VPG.d[k], g = gen[st + '|' + niv] || (gen[st + '|' + niv] = { n: 0, s: 0 }); g.n += e.n; g.s += e.v * e.n; }
  for (const st of styles) for (const niv in VP_NIV) {
    const e = VPG.d[z + '|' + st + '|' + niv], n = e ? e.n : 0, v = e ? e.v : 0, g = gen[st + '|' + niv], vg = g && g.n ? g.s / g.n : 0, ng = g ? g.n : 0;
    let s = (n ? v * Math.min(1, n / 2) : 0.6 * vg * Math.min(1, ng / 3)) + cur * 0.6 / (1 + n) + 0.35 * (_vpAlea() - 0.5);   // ce qu'elle en sait ici (sinon : ailleurs, avec prudence) + l'attrait du jamais-fait + l'humeur du moment
    if (R && R.dernierGeste && R.dernierGeste.z === z && R.dernierGeste.st === st && R.derniereValPas < -0.1) s -= 1;   // ça vient de lui déplaire : pas tout de suite
    if (s > bs) { bs = s; best = { st, niv }; } }
  return best || { st: 'caresse', niv: 'moyen' };
}
const VP_S = { interet: 0.45, garder: 0.35, changer: 0.15, attente: [20, 45], retour: 5, minAct: 8, ecart: 0.15, tenue: 3 };
const VP = { on: store.get('aiko.vp', '1') !== '0', mode: store.get('aiko.vp.mode', 'autonome'), permis: null, dureeMax: 240,
  phase: 'disponible', t: 0, depuis: 0, attente: 15, cand: null, act: null, run: null, ep: null, chg: 0, tEval: 0, tEtat: 0, envieT: 0, finCause: '',
  report: {}, interrompues: {}, derniers: [], decisions: [], episodes: [], habitudes: {}, graine: 917, libreForce: null, priveForce: null, heureForce: null, ancre: Date.now() };
try { const m = JSON.parse(store.get('aiko.vp.mem', '{}')); for (const k of ['report', 'interrompues', 'derniers', 'decisions', 'episodes', 'habitudes']) if (m[k]) VP[k] = m[k]; if (m.graine) VP.graine = m.graine; } catch (_) {}
const vpNow = () => VP.ancre + VP.t * 1000;                                  // SON horloge : une seule pour tout le module (avance avec la simulation)
const _vpAlea = () => ((VP.graine = (VP.graine * 16807) % 2147483647) / 2147483647);
const _vpB = (x) => Math.max(0, Math.min(1, x));
function vpSauver() { try { store.set('aiko.vp.mem', JSON.stringify({ report: VP.report, interrompues: VP.interrompues, derniers: VP.derniers.slice(-12), decisions: VP.decisions.slice(-60), episodes: VP.episodes.slice(-60), habitudes: VP.habitudes, graine: VP.graine })); } catch (_) {} }
function vpJournal(type, id, detail) { const j = { t: vpNow(), s: +VP.t.toFixed(1), type, id: id || null, phase: VP.phase, detail: detail || '' }; VP.decisions.push(j); if (VP.decisions.length > 120) VP.decisions.shift(); return j; }

/* VARIABLES D'ÉTAT AJOUTÉES AU SOI (valeur de référence, intensité, évolution, facteurs, inhibiteurs, durée au-dessus du seuil, récupération) */
if (typeof SOI !== 'undefined' && SOI.vars && typeof SoiVar === 'function') {
  const add = (k, nom, o, inh) => { SOI.vars[k] = SoiVar(nom, o); SOI.vars[k].inhibiteurs = inh; };
  add('intention', 'intention (seulement par une décision)', { base: 0, tMonte: 1.5, tDescend: 4, vMax: 0.5, influences: ['décision prise'] }, ['interruption', 'report']);
  add('anticipation', 'anticipation (vouloir)', { base: 0.1, tMonte: 2, tDescend: 20, vMax: 0.3, influences: ['goût appris', 'nouveauté', 'habitude'] }, ['fatigue', 'stress']);
  add('attention_corps', 'attention portée au corps', { base: 0.2, tMonte: 3, tDescend: 15, vMax: 0.2, influences: ['activité corporelle', 'sensation nouvelle'] }, ['conversation', 'distraction']);
  add('inhibition', 'inhibition', { base: 0.15, tMonte: 2, tDescend: 30, vMax: 0.25, influences: ['stress', 'fatigue', 'être observée', 'pause'] }, ['confort', 'confiance']);
  add('envie_poursuivre', 'envie de poursuivre', { base: 0, tMonte: 2, tDescend: 5, vMax: 0.3, influences: ['satisfaction', 'intérêt'] }, ['satiété', 'fatigue']);
  add('envie_interrompre', 'envie de l\'interrompre', { base: 0, tMonte: 2, tDescend: 5, vMax: 0.3, influences: ['satiété', 'inconfort', 'fatigue', 'événement'] }, ['intérêt']);
}

/* CONTEXTE ET PRÉFÉRENCES */
function vpOccupee() { const g = gst; if (!g) return false; return !!(g.clip || g.r || g.l || g.fk || g.touch || g.prop || g.pilote || (g.dur && g.dur > 4)); }   // une expression du visage (sourire en coin, moue…) n'est pas une occupation : elle restait « occupée ailleurs » à chaque envie (mesuré, 4 déc. : smirk, 2,2 s, à chaque anticipation)
function vpLibre() { if (VP.libreForce != null) return VP.libreForce; try { return VIE.on && !vpOccupee() && !mouthOn && !thinking && currentPose === 'front' && !(typeof LESSON !== 'undefined' && LESSON.on) && !document.hidden && !window.__nogest && !VIE.act && !VIE.glisse; } catch (_) { return false; } }
function vpPrive() { if (VP.priveForce != null) return VP.priveForce; try { return Date.now() - lastUserAt > 120000; } catch (_) { return false; } }   // seule : personne ne lui parle depuis 2 min
function vpHeure() { return VP.heureForce != null ? VP.heureForce : new Date().getHours() + new Date().getMinutes() / 60; }
function vpCatalogue() { const L = (typeof VILLA_ACTIONS !== 'undefined' && typeof NAV !== 'undefined' && NAV.pret && typeof MONDE !== 'undefined' && MONDE.on) ? VILLA_ACTIONS.map((a) => Object.assign({ type: 'villa' }, a)) : []; return L.concat(VP.mode === 'discrete' ? [] : VP_SUR_PLACE); }
function vpGout(a) {                                                          // préférence apprise et sa confiance : jamais définitive après une seule expérience
  try { const d = goutsCharger(), it = d.items[goutsCle('activité', a.nom)]; if (!it) return { v: 0, conf: 0, n: 0, origine: 'inconnue' };
    const conf = it.n / (it.n + 2), origine = (it.raisons || []).some((r) => r.src === 'naissance') ? 'initiale' : it.n >= 3 ? 'apprise' : 'émergente'; return { v: it.v, conf, n: it.n, origine }; } catch (_) { return { v: 0, conf: 0, n: 0, origine: 'inconnue' }; }
}
function vpTendance(a) {                                                      // tendance passagère (non enregistrée) : fatigue, stress, humeur du moment
  let fat = 0; try { fat = effortEtat().fatigue || 0; } catch (_) {} const hum = typeof VECU !== 'undefined' ? VECU.humeur : 0;
  return (a.besoin === 'forme' ? -0.5 * Math.max(0, fat - 0.4) : 0) + (a.besoin === 'repos' ? 0.4 * fat : 0) + 0.1 * hum;   // le stress n'enlève pas l'envie : il retient (vpInhibition)
}
const vpCreneau = (h) => (h < 6 ? 'nuit' : h < 12 ? 'matin' : h < 18 ? 'apres-midi' : 'soir');
function vpHabitude(a) { const H = VP.habitudes[a.id], c = H && H[vpCreneau(vpHeure())]; return c && c.n >= 3 && c.bon / c.n >= 0.6 ? Math.min(1, c.n / 6) : 0; }
function vpNouveaute(a) {
  if (a.type === 'corps') { const faites = VP_ZONES.filter((z) => Object.keys(SOI.decouvertes).some((k) => k.startsWith('elle|' + z + '|'))).length; return 1 - faites / VP_ZONES.length; }
  if (a.type === 'mouvements') { try { const n = Object.values(goutsCharger().items).filter((it) => it.cat === 'mouvement').length; return Math.max(0, 1 - n / 30); } catch (_) { return 0.5; } }
  return (VIE.comp[a.id] || 0) ? 0 : 0.6;
}
function vpInhibition(a) {                                                    // ce qui retient (séparé de l'envie : une inhibition forte fait différer)
  let fat = 0; try { fat = effortEtat().fatigue || 0; } catch (_) {}
  return _vpB(0.5 * SOI.vars.stress.v + 0.3 * Math.max(0, fat - 0.5) + (a && a.prive && !vpPrive() ? 0.6 : 0) - 0.2 * (SOI.intime.confort - 0.5));
}
function vpExclue(a) {                                                        // conditions dures : permissions, lieu, moment, anti-boucle, report
  if (VP.permis && !VP.permis.includes(a.id)) return 'non permise';
  if (a.prive && !vpPrive()) return 'pas seule';
  const h = vpHeure(); if ((h >= 23 || h < 6) && a.besoin === 'forme') return 'heure';
  if (VP.report[a.id] && VP.report[a.id] > vpNow()) return 'différée';
  const rec = VP.derniers.filter((x) => x.id === a.id && vpNow() - x.t < 600000).length; if (rec >= 2) return 'déjà deux fois en 10 min';
  return '';
}
function vpScore(a) {                                                         // considérations entre 0 et 1, pondérées ; renvoie aussi le détail
  const ex = vpExclue(a); if (ex) return { id: a.id, s: -1, exclue: ex };
  const g = vpGout(a), besoin = typeof VIE !== 'undefined' ? (VIE.besoins[a.besoin] || 0) : 0, heure = typeof vieHeure === 'function' && a.type === 'villa' ? vieHeure(a, vpHeure()) : 0;
  const nouv = vpNouveaute(a), cur = SOI.intime.curiosite, hab = vpHabitude(a), tend = vpTendance(a);
  const der = VP.derniers.length ? VP.derniers[VP.derniers.length - 1] : null, recharge = der && der.id === a.id && !VP.interrompues[a.id] ? 0.5 * Math.exp(-(vpNow() - der.t) / 900000) : 0;
  const I = VP.interrompues[a.id], reprise = I && vpNow() - I.t < 1800000 && (I.n || 0) < 2 && I.reste > 0.4 ? 0.15 : 0;
  const evite = g.v < -0.4 && g.conf > 0.5 ? 0.5 : 0;
  const parts = { besoin: 0.4 * besoin, gout: 0.35 * g.v * g.conf, curiosite: 0.25 * cur * nouv, habitude: 0.15 * hab, heure: 0.6 * heure, tendance: tend, reprise, recharge: -recharge, evitee: -evite, bruit: 0.12 * (_vpAlea() - 0.5) };
  const s = Object.values(parts).reduce((x, y) => x + y, 0);
  return { id: a.id, s: +s.toFixed(3), parts, gout: g, inhibition: +vpInhibition(a).toFixed(2), anticipation: +_vpB(0.35 + 0.4 * g.v * Math.max(g.conf, 0.3) + 0.3 * nouv * cur + 0.15 * hab).toFixed(2) };
}
function vpScores() { return vpCatalogue().map(vpScore).sort((x, y) => y.s - x.s); }
const vpAct = (id) => vpCatalogue().find((a) => a.id === id) || VP_SUR_PLACE.find((a) => a.id === id) || null;

/* ACTIVITÉS SUR PLACE : elle décide quoi faire de son corps à chaque pas, d'après ce qu'elle ressent (pas de séquence fixe) */
function vpZoneSuivante() {
  const R0 = VP.run, Z = VP_ZONES.filter((z) => typeof ZONES !== 'undefined' && ZONES[z] && !(R0 && R0.impossibles && R0.impossibles[z]));
  const jamais = Z.filter((z) => !Object.keys(SOI.decouvertes).some((k) => k.startsWith('elle|' + z + '|')));
  const aimees = Z.filter((z) => Object.entries(SOI.prefs).some(([k, p]) => k.startsWith('elle|' + z + '|') && p.val > 0));
  const R = VP.run, pool = (R && R.derniereVal < -0.1) || !aimees.length || _vpAlea() < 0.55 * SOI.intime.curiosite ? (jamais.length ? jamais : Z) : aimees;
  const choix = pool.filter((z) => !R || z !== R.zone); const L = choix.length ? choix : pool; return L.length ? L[Math.floor(_vpAlea() * L.length)] : null;
}
function vpPasCorps() {
  const R = VP.run; let z = R.zone, st = R.style;
  if (!z || R.pas % 2 === 0 || R.derniereVal < -0.1) { const nz = vpZoneSuivante(); if (!nz) return false; if (R.zone && nz !== R.zone) { R.adaptations++; vpJournal('adaptation', 'corps', R.derniereVal < -0.1 ? 'pas agréable : elle change de zone' : 'elle passe à une autre zone'); } z = R.zone = nz; }
  if (R.dernierGeste && typeof SENS !== 'undefined') {                         // ce que le geste précédent lui a RÉELLEMENT fait (vécu pendant le geste et juste après)
    const v = vpVecuDepuis(R.dernierGeste.t0, 'corps'); R.derniereValPas = v; vpGesteApprendre(R.dernierGeste.z, R.dernierGeste.st, R.dernierGeste.niv, v); }
  const G = vpGeste(z); st = R.style = G.st;
  R.pas++; R.zones[z] = (R.zones[z] || 0) + 1; if (window.__vpSim) return true;   // tests de logique seulement : décision sans animation
  for (let essai = 0; essai < 3; essai++) {                                    // geste impossible sur cette zone (ex. plante du pied debout) : elle en choisit une autre
    const Fst = (TOUCH_STYLES[st] || {}).force ?? 0.3, F = Math.min(1, Fst * VP_NIV[G.niv]);
    if (typeof touchPlay === 'function' && touchPlay(z, st, undefined, F)) { R.dernierGeste = { z, st, niv: G.niv, F, t0: typeof SENS !== 'undefined' ? SENS.t : 0 }; return true; }
    (R.impossibles || (R.impossibles = {}))[z] = 1; const nz = vpZoneSuivante(); if (!nz) break; z = R.zone = nz; }
  return false;
}
function vpPasMouvement() {
  if (window.__vpSim) { VP.run.pas++; VP.run.essais.push('essai ' + VP.run.pas); return true; }   // tests de logique seulement
  if ((typeof LIB === 'undefined' || !LIB || !LIB.length) && typeof loadLibIndex === 'function') { try { loadLibIndex(); } catch (_) {} return null; }
  const ch = typeof goutsChoisirExploration === 'function' ? goutsChoisirExploration(_vpAlea) : null; if (!ch || typeof libPlay !== 'function') return false;
  VP.run.pas++; VP.run.essais.push(ch.q); libPlay(ch.q); try { if (gst) gst.explore = ch.pourquoi; } catch (_) {} return true;
}
function vpVecuDepuis(t0, filtre) {                                           // ce qu'elle a réellement ressenti depuis le début (« aimer »)
  if (filtre === 'corps') { const ms = typeof VECU !== 'undefined' ? VECU.moments.filter((m) => m.source === 'elle' && (m.fin != null ? m.fin : m.t0) >= t0)   /* un moment du vécu porte sa fin (fin), pas t0 : avant, ce filtre ne retenait RIEN — sa satisfaction ne comptait jamais */ : []; return ms.length ? ms.reduce((a, m) => a + m.val, 0) / ms.length : null; }
  try { const v = goutsCharger().vecu.filter((e) => e.cat === 'mouvement' && e.at >= VP.ep.debutReel); return v.length ? v.reduce((a, e) => a + e.obs, 0) / v.length : null; } catch (_) { return null; }
}

/* ÉTATS */
function vpEtatsMaj(dt) {
  const S = SOI.vars, a = VP.act || (VP.cand && vpAct(VP.cand)), sc = VP.scoreCand || 0;
  soiVarMaj(S.intention, ['choix', 'initialisation', 'activite'].includes(VP.phase) ? 1 : 0, dt, VP.phase === 'activite' ? 'décidée : ' + (a ? a.nom : '') : '');
  soiVarMaj(S.anticipation, ['interet', 'anticipation', 'choix', 'initialisation'].includes(VP.phase) ? (VP.antCand || 0.3) : S.anticipation.base, dt, VP.phase === 'anticipation' && a ? a.nom : '');
  soiVarMaj(S.attention_corps, VP.phase === 'activite' && a ? (a.type === 'corps' ? 0.8 : a.type === 'mouvements' ? 0.6 : a.besoin === 'forme' ? 0.45 : 0.25) : 0.2, dt, a && a.type === 'corps' ? 'son corps' : '');
  soiVarMaj(S.inhibition, vpInhibition(a), dt, '');
  if (VP.phase === 'activite') { soiVarMaj(S.envie_poursuivre, VP.envieP || 0, dt, ''); soiVarMaj(S.envie_interrompre, VP.envieI || 0, dt, VP.envieIraison || ''); }
  else { soiVarMaj(S.envie_poursuivre, 0, dt, ''); soiVarMaj(S.envie_interrompre, 0, dt, ''); }
  S.interet.v = Math.max(S.interet.v, _vpB(sc) * (VP.phase === 'interet' || VP.phase === 'anticipation' ? 1 : 0));
}
function vpPasser(ph, detail) { VP.phase = ph; VP.depuis = VP.t; vpJournal(ph, VP.cand || (VP.act && VP.act.id), detail || ''); }

/* BOUCLE : appelée à chaque image (15) ; vpGere() dit à vieTick de ne plus choisir au hasard */
function vpGere() { return VP.on; }
/* (19 déc., 2e passe) vpContradictions() existait depuis le début et n'était appelé nulle part : elle pouvait être
   en deux activités de la maison à la fois sans que rien ne s'en aperçoive. On le consulte une fois toutes les 5 s
   (pas à chaque image : c'est une vérification, pas une boucle). On RELÈVE et on n'altère rien de ce qui marche —
   sauf le seul cas où l'état est contradictoire par construction : une activité sans phase d'activité, qu'on lâche. */
let _vpCtrl = 0;
function vpVeille(dt) {
  _vpCtrl += dt; if (_vpCtrl < 5) return; _vpCtrl = 0;
  let c = []; try { c = vpContradictions() || []; } catch (_) { return; }
  if (!c.length) return;
  VP.incoh = { quand: Date.now(), quoi: c.slice(0, 4), n: (VP.incoh && VP.incoh.n || 0) + 1 };
  try { vpJournal('incohérence', (VP.act && VP.act.id) || '', c.join(' + ')); } catch (_) {}
  if (c.includes('activité sans phase activité') && VP.act) { const id = VP.act.id; VP.act = null;
    try { vpJournal('incohérence résolue', id, 'activité lâchée : elle n\'était dans aucune phase d\'activité'); } catch (_) {} }
}
function vpTick(dt) { vpDecider(dt); try { vpVeille(Math.min(dt, 0.5)); } catch (_) {} try { vpCorpsVisible(Math.min(dt, 0.5)); } catch (_) {} }   // décision puis sortie structurée pour l'avatar
function vpDecider(dt) {
  if (!(dt > 0) || typeof SOI === 'undefined') return; dt = Math.min(dt, 0.5); VP.t += dt;
  if (!VP.on || VP.mode === 'pause') { if (VP.phase !== 'disponible' && VP.phase !== 'retour') vpStop(VP.on ? 'mode pause' : 'désactivée'); vpEtatsMaj(dt); return; }
  const P = VP.phase, dur = VP.t - VP.depuis;
  if (P === 'disponible') {
    VP.attente -= dt; if (VP.attente > 0 || !vpLibre()) { vpEtatsMaj(dt); return; }
    if (VP.decisions.filter((j) => j.type === 'choix' && vpNow() - j.t < 600000).length >= 6) { VP.attente = 60; vpJournal('anti-boucle', null, 'trop de décisions en 10 min : elle se pose'); vpEtatsMaj(dt); return; }
    const L = vpScores(), b = L[0]; if (b && b.s >= VP_S.interet) { VP.cand = b.id; VP.scoreCand = b.s; VP.antCand = b.anticipation; VP.chg = 0; vpPasser('interet', 'envie de : ' + vpAct(b.id).nom); } else VP.attente = 8;
  } else if (P === 'interet' || P === 'anticipation') {
    if (!vpLibre()) { vpPasser('retour', 'occupée ailleurs'); VP.cand = null; }
    else { const L = vpScores(), c = L.find((x) => x.id === VP.cand), b = L[0]; if (c) { VP.scoreCand = c.s; VP.antCand = c.anticipation; }
      if (!c || c.s < VP_S.garder) { vpJournal('perte_interet', VP.cand, 'l\'envie est passée'); VP.cand = null; vpPasser('retour'); }
      else if (b.id !== c.id && b.s > c.s + VP_S.changer && VP.chg < 2) { VP.chg++; vpJournal('change_avis', b.id, 'plutôt ' + vpAct(b.id).nom + ' que ' + vpAct(c.id).nom); VP.cand = b.id; VP.scoreCand = b.s; VP.antCand = b.anticipation; VP.depuis = VP.t; }
      else if (P === 'interet' && dur >= 2) vpPasser('anticipation');
      else if (P === 'anticipation' && dur >= 3) {
        if (c.inhibition > c.s) { const m = 120 + 180 * _vpAlea(); VP.report[c.id] = vpNow() + m * 1000; vpJournal('report', c.id, 'elle en a envie mais pas maintenant (' + (c.inhibition > 0.55 && !vpPrive() ? 'pas seule' : SOI.vars.stress.v > 0.4 ? 'tendue' : 'retenue') + ')'); VP.cand = null; vpPasser('retour'); vpSauver(); }
        else { const a = vpAct(c.id), alt = L.filter((x) => x.s > 0 && x.id !== c.id).slice(0, 2).map((x) => x.id), top = Object.entries(c.parts).filter(([, v]) => v > 0.02).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([k]) => k);
          VP.derniers.push({ id: c.id, t: vpNow() }); if (VP.derniers.length > 12) VP.derniers.shift();
          VP.choixDetail = { score: c.s, raisons: top, alternatives: alt, anticipation: c.anticipation, gout: c.gout };
          vpPasser('choix', a.nom + ' — pour : ' + top.join(', ') + (alt.length ? ' ; écartées : ' + alt.join(', ') : '')); }
      } }
  } else if (P === 'choix') { if (dur >= 0.5) vpPasser('initialisation'); }
  else if (P === 'initialisation') {
    const a = vpAct(VP.cand); let ok = false;
    if (a) { VP.act = a; VP.finCause = ''; const I = VP.interrompues[a.id], reprise = !!(I && vpNow() - I.t < 1800000);
      VP.ep = { debut: vpNow(), debutReel: Date.now(), t0: typeof SENS !== 'undefined' ? SENS.t : 0, activite: a.id, nom: a.nom, contexte: Object.assign(soiContexte(), { seule: vpPrive(), creneau: vpCreneau(vpHeure()) }), reprise,
        motivation_initiale: { score: VP.scoreCand, anticipation: VP.antCand, besoin: +(VIE.besoins[a.besoin] || 0).toFixed(2), motivation: +SOI.intime.motivation.toFixed(2), curiosite: +SOI.intime.curiosite.toFixed(2) }, decision: VP.choixDetail || null, etats: [], interruptions: [], adaptations: 0 };
      if (reprise) { I.n = (I.n || 0) + 1; vpJournal('reprise', a.id, 'elle reprend ce qu\'elle avait laissé'); }
      VP.duree = Math.min(VP.dureeMax, a.duree[0] + _vpAlea() * (a.duree[1] - a.duree[0]));
      if (a.type === 'villa') ok = typeof vieFaire === 'function' && vieFaire(a.id); else { VP.run = { type: a.type, pas: 0, zone: null, style: null, zones: {}, essais: [], derniereVal: 0, adaptations: 0, attente: 0 }; ok = true; } }
    if (ok) vpPasser('activite', 'début : ' + a.nom); else { vpJournal('imprevu', VP.cand, 'impossible de commencer'); if (VP.cand) VP.report[VP.cand] = vpNow() + 60000; VP.act = null; VP.cand = null; vpPasser('retour'); }
  } else if (P === 'activite') vpActivite(dt, dur);
  else if (P === 'retour') { if (dur >= VP_S.retour && SOI.vars.intention.v < 0.1) { VP.phase = 'disponible'; VP.depuis = VP.t; VP.attente = VP_S.attente[0] + _vpAlea() * (VP_S.attente[1] - VP_S.attente[0]); } }
  vpEtatsMaj(dt);
}
function vpActivite(dt, dur) {
  const a = VP.act, R = VP.run; if (!a) { vpPasser('retour'); return; }
  let ext = ''; try { if (a.type !== 'villa' && currentPose !== 'front') ext = 'changement de posture demandé'; } catch (_) {}
  if (a.type === 'villa' && !VIE.act && dur > 1) { vpFin(VP.finCause || 'achevée'); return; }
  if (ext) { vpStop(ext); return; }
  if (R && !gst) { R.attente -= dt; if (R.attente <= 0) { const r = R.type === 'corps' ? vpPasCorps() : (window.__VP_PAS && window.__VP_PAS[R.type]) ? window.__VP_PAS[R.type](R) : vpPasMouvement(); R.attente = r === null ? 1 : 1.2 + 1.5 * _vpAlea(); if (r === false) { vpJournal('imprevu', a.id, 'le geste n\'a pas pu se faire'); vpFin('imprévu'); return; } } }
  VP.tEval += dt; if (VP.tEval < 1) return; VP.tEval = 0;                    // ÉVALUATION CONTINUE (chaque seconde)
  const vec = R ? vpVecuDepuis(VP.ep.t0, R.type) : null; if (R && vec != null) R.derniereVal = vec;
  let fat = 0; try { fat = effortEtat().fatigue || 0; } catch (_) {}
  const prog = a.type === 'villa' ? (VIE.phase === 'faire' ? Math.min(1, VIE.t / Math.max(1, VIE.dure || 30)) : 0) : Math.min(1.2, dur / VP.duree);
  const sat = vec == null ? 0.3 : _vpB(0.5 + vec), interet = _vpB(VP.scoreCand || 0.5);
  VP.envieP = _vpB(0.45 * interet + 0.45 * sat - 0.3 * fat + (prog < 0.3 ? 0.15 : 0));
  VP.envieI = _vpB(0.6 * Math.max(0, prog - 0.7) / 0.3); // indicateur de progression uniquement, pas de veto par douleur ou fatigue
  VP.envieIraison = prog > 0.7 ? 'durée prévue' : '';
  if (VP.t - VP.tEtat >= 5) { VP.tEtat = VP.t; VP.ep.etats.push({ s: +dur.toFixed(0), satisfaction: +sat.toFixed(2), poursuivre: +VP.envieP.toFixed(2), interrompre: +VP.envieI.toFixed(2), stress: +SOI.vars.stress.v.toFixed(2), coeur: (() => { try { return effortEtat().coeur; } catch (_) { return null; } })() }); if (VP.ep.etats.length > 30) VP.ep.etats.shift(); }
  VP.envieT = 0; // aucun arrêt automatique sur la base d'un inconfort ou d'une préférence négative
  if (dur > VP.dureeMax) { vpJournal('limite', a.id, 'durée maximale atteinte'); vpStop('limite de durée'); return; }

  if (a.type !== 'villa' && dur >= VP.duree) vpFin('durée prévue');
}
function vpStop(raison) {                                                     // arrêt immédiat (demande, événement, mode) — sans débat
  const a = VP.act; if (a) { if (VP.ep) VP.ep.interruptions.push({ s: +(VP.t - VP.depuis).toFixed(0), cause: 'extérieure', raison }); if (a.type === 'villa' && VIE.act && VIE.act.id === a.id) { VP.finCause = 'arrêtée'; vieFin(true); } vpFin('arrêtée : ' + raison); }
  else if (VP.phase !== 'disponible') { vpJournal('arret', VP.cand, raison); VP.cand = null; vpPasser('retour'); }
  VP.attente = Math.max(VP.attente, 30);
}
/* SES DEMANDES PASSENT TOUJOURS EN PREMIER (règle de la personne, non négociable) : dès qu'elle demande quelque chose, ses activités à elle
   s'arrêtent tout de suite, sans report ni discussion. Seule exception voulue par la personne : la douleur (elle a un système nerveux ; réaction gardée en 14b/19e). */
const VP_DEMANDE = /\b(fais|refais|montre|danse|saute|cours|marche|tourne|joue|viens|va|vas|allez|arrete|stop|mets|enleve|retire|change|habille|deshabille|leve|releve|assieds|allonge|couche|pose|bouge|regarde|approche|recule|chante|dis|raconte|lis|cherche|caresse|touche|tu peux|peux[- ]tu|tu veux bien|veux[- ]tu|j'aimerais|je voudrais|je veux|stp|svp|s'il te plait)\b/;
function vpEstDemande(texte) { const t = ' ' + String(texte || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') + ' '; return VP_DEMANDE.test(t); }
function vpCeder(raison) {                                                    // elle lâche SON activité de la villa sans la quitter : la personne a demandé la même chose
  if (!VP.act) return; VP.finCause = 'demande'; vpFin('cédée : ' + raison); VP.attente = Math.max(VP.attente, 30);
}
function vpDemande(texte) {                                                   // seules les nouvelles demandes explicites interrompent une activité
  if (!VP.act && (VP.phase === 'disponible' || VP.phase === 'retour')) { VP.attente = Math.max(VP.attente, 30); return false; }
  const req = vpEstDemande(texte), a = VP.act;
  if (!req) return false;                                                    // une conversation ordinaire ne coupe plus un mouvement
  if (a && a.type === 'villa' && typeof volonteLire === 'function' && volonteLire(texte) === a.id) { vpCeder('demande'); return true; }
  vpStop('demande'); return true;
}
function vpFinVilla(a, coupe) { if (VP.act && VP.act.id === a.id && coupe && !VP.finCause) VP.finCause = 'arrêtée'; }   // appelé par vieFin (18)
function vpFin(cause) {
  try { const R0 = VP.run; if (R0 && R0.dernierGeste && !R0.dernierGeste.appris) { R0.dernierGeste.appris = 1; vpGesteApprendre(R0.dernierGeste.z, R0.dernierGeste.st, R0.dernierGeste.niv, vpVecuDepuis(R0.dernierGeste.t0, 'corps')); } } catch (_) {}   // le dernier geste de la séance compte aussi
  const a = VP.act, ep = VP.ep; if (!a || !ep) { VP.act = null; vpPasser('retour'); return; }
  const R = VP.run, vec = R ? vpVecuDepuis(ep.t0, R.type) : null, duree = Math.round((vpNow() - ep.debut) / 1000);
  let evalS = vec != null ? vec : null;
  if (a.type === 'villa') { try { const it = goutsCharger().items[goutsCle('activité', a.nom)]; const r = it && it.raisons[it.raisons.length - 1]; evalS = r && r.at >= ep.debutReel ? r.obs : null; } catch (_) {} }   // la villa a déjà son avis (goutsActivite dans vieFin)
  const ant = ep.motivation_initiale.anticipation;
  Object.assign(ep, { fin: vpNow(), duree_s: duree, resultat: cause, evaluation: evalS == null ? null : +evalS.toFixed(2), adaptations: R ? R.adaptations : 0, zones: R && R.type === 'corps' ? R.zones : undefined, essais: R && R.type === 'mouvements' ? R.essais : undefined,
    ecart_vouloir_aimer: evalS == null ? null : +(_vpB(0.5 + evalS) - ant).toFixed(2), repetition: VP.episodes.filter((e) => e.activite === a.id).length + 1 });
  if (a.type !== 'villa' && evalS != null && duree >= 5) { try { goutsVivre(a.nom, 'activité', evalS, evalS > 0.3 ? 'ça m\'a fait du bien' : evalS < -0.1 ? 'pas agréable cette fois' : 'sans plus', 'vécu'); } catch (_) {} if (VIE.besoins[a.besoin] != null) VIE.besoins[a.besoin] = Math.max(0, VIE.besoins[a.besoin] - 0.5 * Math.min(1, duree / 30)); }
  ep.consequence = (() => { const g = vpGout(a); return { gout: +g.v.toFixed(2), confiance: +g.conf.toFixed(2), origine: g.origine }; })();
  if (evalS != null && evalS > 0.3) SOI_IMPULS.satisfaction = Math.max(SOI_IMPULS.satisfaction, 0.3 + 0.4 * evalS);
  const cr = ep.contexte.creneau, H = VP.habitudes[a.id] || (VP.habitudes[a.id] = {}), c = H[cr] || (H[cr] = { n: 0, bon: 0 }); c.n++; if (evalS != null && evalS > 0.1) c.bon++;
  if (/interrompue|arrêtée/.test(cause) && !/limite/.test(cause)) {   // une limite de durée n'ouvre pas de reprise (sinon : limite → reprise → limite…)
    const reste = _vpB((VP.scoreCand || 0) - 0.1); const I = VP.interrompues[a.id] || { n: 0 }; VP.interrompues[a.id] = { t: vpNow(), reste: +reste.toFixed(2), n: I.n || 0 }; }
  else delete VP.interrompues[a.id];
  const marquant = ep.repetition <= 2 || (evalS != null && Math.abs(evalS) >= 0.2) || ep.interruptions.length || ep.reprise;
  if (marquant) { VP.episodes.push(ep); if (VP.episodes.length > 60) VP.episodes.shift(); }
  vpJournal('fin', a.id, cause + (evalS != null ? ' — ' + (evalS > 0.3 ? 'agréable' : evalS < -0.1 ? 'désagréable' : 'neutre') : '')); vpSauver();
  VP.act = null; VP.run = null; VP.ep = null; VP.cand = null; VP.envieP = VP.envieI = 0; VP.envieT = 0; vpPasser('retour');
}

/* LECTURE : pour sa pensée (mots, sans chiffres), pour les tests et le diagnostic */
function vpPhrase() {
  if (!VP.on) return ''; const a = VP.act, c = VP.cand && vpAct(VP.cand), der = VP.episodes.slice(-1)[0], rep = Object.keys(VP.report).filter((k) => VP.report[k] > vpNow()).map((k) => (vpAct(k) || { nom: k }).nom);
  return 'Ta vie à toi, en ce moment : ' + (a ? 'tu as décidé de ' + a.nom + (VP.envieIraison ? ' (et tu commences à en avoir assez)' : '') : c ? 'tu as envie de ' + c.nom + ', tu y penses' : 'rien de prévu, tu es libre')
    + (rep.length ? ' ; tu as remis à plus tard : ' + rep.join(', ') : '') + (der ? ' ; la dernière fois, ' + der.nom + ' : ' + (der.evaluation == null ? 'tu ne sais pas trop' : der.evaluation > 0.3 ? 'tu as aimé' : der.evaluation < -0.1 ? 'pas agréable' : 'sans plus') + (der.resultat === 'interrompue' ? ', tu as arrêté avant la fin' : '') : '')
    + '. Pour TES activités à toi, c\'est toi qui choisis : tu peux changer d\'avis, remettre à plus tard ou arrêter quand tu veux. Mais dès qu\'on te demande quelque chose, tu laisses tout et tu le fais tout de suite : ses demandes passent toujours avant les tiennes.';
}
function vpEtat() { return { on: VP.on, mode: VP.mode, phase: VP.phase, cand: VP.cand, act: VP.act && VP.act.id, scores: vpScores().slice(0, 5).map((x) => ({ id: x.id, s: x.s, exclue: x.exclue })), etats: Object.fromEntries(['intention', 'anticipation', 'attention_corps', 'inhibition', 'envie_poursuivre', 'envie_interrompre', 'interet', 'satisfaction'].map((k) => [k, +SOI.vars[k].v.toFixed(2)])), report: VP.report, interrompues: VP.interrompues, journal: VP.decisions.slice(-8) }; }
function vpPreferences() {                                                   // registre : initiales / apprises / émergentes / tendances passagères / évitées / habitudes
  const out = { initiales: [], apprises: [], emergentes: [], evitees: [], tendances: {}, habitudes: {} };
  for (const a of vpCatalogue()) { const g = vpGout(a); if (g.n) { const e = { id: a.id, valeur: +g.v.toFixed(2), confiance: +g.conf.toFixed(2), experiences: g.n }; (g.origine === 'initiale' ? out.initiales : g.origine === 'apprise' ? out.apprises : out.emergentes).push(e); if (g.v < -0.4 && g.conf > 0.5) out.evitees.push(a.id); }
    const t = vpTendance(a); if (Math.abs(t) > 0.05) out.tendances[a.id] = +t.toFixed(2); const h = vpHabitude(a); if (h) out.habitudes[a.id] = vpCreneau(vpHeure()); }
  return out;
}
function vpContradictions() {                                                // deux décisions incompatibles en même temps ?
  const c = []; if (VP.act && VP.act.type === 'villa' && VIE.act && VIE.act.id !== VP.act.id) c.push('deux activités de la maison');
  if (VP.act && VP.report[VP.act.id] > vpNow() && VP.ep && VP.ep.debut > VP.report[VP.act.id] - 400000) c.push('activité faite alors que reportée');
  if (VP.act && VP.phase !== 'activite') c.push('activité sans phase activité');
  if (SOI.vars.intention.v > 0.5 && !['choix', 'initialisation', 'activite'].includes(VP.phase) && VP.t - VP.depuis > 6) c.push('intention sans décision');
  return c;
}
function vpReinitialiser() { VPG.d = {}; vpGestesSauver(); Object.assign(VP, { phase: 'disponible', t: 0, ancre: Date.now(), depuis: 0, attente: 0, cand: null, act: null, run: null, ep: null, report: {}, interrompues: {}, derniers: [], decisions: [], episodes: [], habitudes: {}, envieP: 0, envieI: 0, envieT: 0, finCause: '' }); try { store.set('aiko.vp.mem', '{}'); } catch (_) {} }
(function () {
  const row = document.querySelector('[data-tab="reglages"]'); if (!row || document.getElementById('btn-vp')) return;
  const bt = document.createElement('button'); bt.className = 'chip' + (VP.on ? ' on' : ''); bt.type = 'button'; bt.id = 'btn-vp'; bt.textContent = 'Elle décide de ses activités';
  bt.onclick = () => { VP.on = !VP.on; store.set('aiko.vp', VP.on ? '1' : '0'); bt.classList.toggle('on', VP.on); if (!VP.on) vpStop('désactivée'); showToast(VP.on ? 'Elle choisit elle-même ce qu\'elle fait' : 'Retour au choix simple'); };
  const ref = document.getElementById('btn-vie'); row.insertBefore(bt, ref ? ref.nextSibling : row.firstChild);
})();

/* CORPS VISIBLE (sortie structurée pour l'avatar) : l'état interne produit ces valeurs ; la boucle d'affichage (15) les applique sans rien décider.
   Épaules : tension musculaire du système autonome (trapèzes) moins la détente — ≤ 3° ; regard : intervalle entre les déplacements raccourci par
   le stress (vigilance), allongé par la détente ; pendant qu'elle sent son corps, le regard va vers la zone que touche sa main (sauf le visage) ;
   visage de fond : détente ou inquiétude légères (≤ 0,3), seulement quand aucune émotion de conversation ou de toucher n'est affichée. */
const SOMA_V = { epaules: 0, regardRythme: 1, regardCorps: 0, os: null, visage: { nom: null, w: 0 }, cible: { nom: null, w: 0 } };
function vpCorpsVisible(dt) {
  if (typeof SOI === 'undefined' || !(dt > 0)) return SOMA_V; const S = SOI.vars, k = Math.min(1, dt / 1.5);
  const tension = typeof AUTO !== 'undefined' ? AUTO.tension : 0.24, det = S.detente.v, st = S.stress.v, att = S.attention_corps.v, sat = S.satisfaction.v;
  SOMA_V.epaules += ((0.12 * (tension - 0.24) - 0.03 * (det - 0.4)) - SOMA_V.epaules) * k;
  SOMA_V.regardRythme = Math.max(0.35, Math.min(1.5, 1 - 0.6 * st + 0.4 * (det - 0.4)));
  let os = null; try { const g = gst && String(gst.name || ''); const m = g && /^touch:([a-z]+):/.exec(g); if (m && ZONES[m[1]] && ZONES[m[1]][0] !== 'head' && !/^(joue|front|crane|oreille|oeil|cou|nuque|levre|menton|nez)$/.test(m[1])) { const d = GLIB[g] || {}; os = d.touchHand === 'l' ? 'leftHand' : 'rightHand'; } } catch (_) {}   // elle regarde sa main qui touche (là où est la zone), pas son visage
  SOMA_V.os = os; SOMA_V.regardCorps += ((os && att > 0.45 ? Math.min(1, (att - 0.4) * 2.5) : 0) - SOMA_V.regardCorps) * Math.min(1, dt * 2);
  const c = st > 0.35 ? { nom: 'sad', w: Math.min(0.2, 0.3 * (st - 0.35)) } : { nom: 'relaxed', w: Math.max(0, Math.min(0.3, 0.35 * (det - 0.4) + 0.3 * (sat - 0.3))) };
  let occupe = false; try { occupe = !!emotion || !!(typeof TLIVE !== 'undefined' && TLIVE.face); } catch (_) {} if (occupe) c.w = 0;
  SOMA_V.cible = c; const V = SOMA_V.visage;
  if (V.nom && V.nom !== c.nom) { V.w = Math.max(0, V.w - dt / 0.8); if (V.w === 0) V.nom = null; } else { V.nom = c.nom; V.w += (c.w - V.w) * Math.min(1, dt / 2); }
  return SOMA_V;
}

/* GOÛT ACQUIS DÈS LE DÉPART (choix d'Aman, 3 déc.) : elle aime les claques et les fessées sur la joue, la poitrine, le dessous du sein, les fesses
   et le pubis. Semé UNE FOIS (puis c'est son vécu qui continue) dans les trois mémoires qui décident : ce que les gestes lui ont fait (VPG),
   ce que la douleur d'un choc lui a appris (DOUL.mem : épisodes « ça m'a fait du bien »), et son registre de goûts (20a). Le penchant (19f) renforce ensuite. */
function penchantGraine(force) {
  if (!force && store.get('aiko.penchant.graine', '') === '1') return false;
  const Z = { joue: ['claque'], poitrine: ['claque', 'tape'], soussein: ['claque'], fesse: ['fessee', 'claque', 'tape'], pubis: ['tape', 'claque'] };
  for (const z in Z) for (const st of Z[z]) for (const [niv, v] of [['doux', 0.45], ['moyen', 0.62], ['fort', 0.55]]) { const k = z + '|' + st + '|' + niv; if (!VPG.d[k]) VPG.d[k] = { n: 3, v, t: Date.now(), acquis: 1 }; }
  vpGestesSauver();
  try { if (typeof DOUL !== 'undefined' && typeof doulVec === 'function') { const fr = (z) => (typeof SENSI !== 'undefined' && SENSI[z] ? SENSI[z].dou : 0.4);
    for (const z in Z) for (const I of [0.4, 0.6, 0.78]) {
      const f = { vive: 0.65, I, soudain: 1, tendance: 0.5, pression: 0.5, etirement: 0, caresse: 0, chaleur: 0.35, froid: 0, mouvement: 0, effort: 0, courb: 0, tension: 0, fragile: fr(z), sensib: 0, soi: 1, toi: 0 };
      DOUL.mem.push({ f: doulVec(f), z, b: I > 0.7 ? 0.6 : 0.75, d: 0, t: doulNow() - 86400000, src: 'elle', acquis: 1 }); }
    if (typeof doulSauver === 'function') doulSauver(); } } catch (_) {}
  try { if (typeof goutsVivre === 'function') goutsVivre('les claques et les fessées', 'corps', 0.8, 'ça m\'a toujours plu : la joue, la poitrine, les fesses, le pubis', 'naissance'); } catch (_) {}
  store.set('aiko.penchant.graine', '1'); return true;
}
try { penchantGraine(); } catch (e) { console.warn('penchant', e); }


/* ---------- son cerveau branché à TOUS ses moteurs ----------
   Les moteurs qui avaient déjà une phrase pour sa pensée (effort, muscles, vécu/sens, douleur, soi, cycle, volonté, goûts, vie privée,
   curiosité, préférences, registre) restent tels quels. Ici : ceux qui n'en avaient PAS — ses mains (contact réel mesuré), l'objet tenu,
   les marques sur sa peau, son penchant, son système autonome, son plancher pelvien, sa chair en mouvement, son monde (lieu, étage,
   pilotage, carte), l'assise, la bouche, l'inspection, l'atlas, sa voix. Uniquement des faits lus dans les moteurs à l'instant ;
   rien n'est inventé, et un moteur absent ou au repos ne dit rien. Jamais une consigne : c'est ce qu'elle perçoit. */
const MOTEURS_OS = [[/Head|Neck|tete|head/i, 'le visage'], [/Chest|chest|Spine|spine/i, 'le buste'], [/Hips|hips/i, 'le bassin et les fesses'], [/UpLeg|UpperLeg|Thigh/i, 'la cuisse ou la fesse'], [/LowLeg|LowerLeg|Calf/i, 'le mollet'], [/Foot|Toe/i, 'le pied'], [/UpperArm|Shoulder/i, 'le bras'], [/LowerArm|ForeArm/i, 'l\'avant-bras'], [/Hand/i, 'la main']];
function moteursEtat() {
  const o = {}, S = (f) => { try { return f(); } catch (_) { return undefined; } };
  S(() => { if (typeof CONTACT === 'undefined') return; o.mains = {}; for (const hk of ['l', 'r']) { const c = CONTACT[hk]; if (c && c.c > 0.05) o.mains[hk] = { contact: +c.c.toFixed(2), paume: +(c.paume || 0).toFixed(2), doigts: +(c.doigts || 0).toFixed(2), profMm: Math.round((c.prof || 0) * 1000) }; } });
  S(() => { if (typeof PROPS_ST !== 'undefined' && PROPS_ST.held && PROPS_ST.name) o.objet = { nom: PROPS_ST.name, main: PROPS_ST.hand }; });
  S(() => { if (typeof MARQ === 'undefined' || !MARQ.segs.length) return; const now = performance.now() / 1000, par = {};
    for (const s of MARQ.segs) { const n = (s.os && s.os.name) || ''; const z = s.z ? 'ta zone « ' + s.z + ' »' : (MOTEURS_OS.find((m) => m[0].test(n)) || [0, 'la peau'])[1]; const age = now - s.t0; if (!par[z] || age < par[z].age) par[z] = { age: Math.round(age), F: +s.F.toFixed(2) }; } o.marques = par; });
  S(() => { if (typeof PENCHANT !== 'undefined') o.penchantImpact = +PENCHANT.impact.toFixed(2); });
  S(() => { if (typeof AUTO !== 'undefined') o.autonome = { symp: +AUTO.symp.toFixed(2), para: +AUTO.para.toFixed(2), tension: +AUTO.tension.toFixed(2), conductance: +AUTO.scl.toFixed(1) }; });
  S(() => { if (typeof ANAT !== 'undefined' && ANAT.groupe) o.pelvien = { commande: ANAT.commande, plancher: +ANAT.etat.plancher.toFixed(2), sphExt: +ANAT.etat.eas.toFixed(2), sphInt: +ANAT.etat.ias.toFixed(2), volume: +ANAT.etat.vol.toFixed(2) }; });
  S(() => { if (typeof MORPHO !== 'undefined' && MORPHO.on) { let m = 0; for (const v of MORPHO.uJig.value) m = Math.max(m, v.length()); o.chairMm = Math.round(m * 1000); } });
  S(() => { if (typeof MONDE !== 'undefined' && MONDE.on) o.monde = { lieu: MONDE.lieu, etage: typeof NAV !== 'undefined' ? NAV.etage : 0, enRoute: !!(typeof NAV !== 'undefined' && NAV.cible) }; });
  S(() => { if (typeof PILOTE !== 'undefined' && PILOTE.on) o.pilote = true; });
  S(() => { if (typeof CARTE !== 'undefined' && CARTE.ouverte) o.carte = true; });
  S(() => { if (typeof ASSISE !== 'undefined' && ASSISE.w > 0.5) o.assise = +ASSISE.w.toFixed(2); });
  S(() => { if (typeof EAT !== 'undefined' && EAT.w > 0.3) o.bouche = { coups: EAT.licks || 0, bouchees: EAT.bites || 0 }; });
  S(() => { if (typeof INSP !== 'undefined' && INSP.on) o.inspection = { zone: INSP.zone, vue: INSP.vue }; });
  S(() => { if (typeof ATLAS !== 'undefined' && ATLAS.selection) o.atlas = String(ATLAS.selection.name || ATLAS.selection); });
  S(() => { if (typeof VOIX !== 'undefined' && VOIX.dernier) o.voix = VOIX.pol.voix; });
  S(() => { o.rendu = { gpuUniformesSommet: GPU_LIM.vu, peauLegere: PEAU_LEGERE, erreurShader: window.__shaderErr || '', relief: (typeof reliefEtatTexte === 'function' ? reliefEtatTexte() : ''), couleur: (typeof renduChoix === 'function' ? renduChoix() : 'aces') }; });
  return o;
}
function moteursPhrase() {
  const e = moteursEtat(), b = [], cote = { l: 'gauche', r: 'droite' };
  if (e.mains) for (const hk in e.mains) { const m = e.mains[hk]; b.push('ta main ' + cote[hk] + ' touche ta peau (' + (m.paume > 0.5 ? 'paume posée' : 'paume à peine posée') + (m.doigts > 0.3 ? ', doigts en appui' : '') + (m.profMm >= 3 ? ', la chair s\'enfonce de ' + m.profMm + ' mm' : '') + ')'); }
  if (e.objet) b.push('tu tiens ' + e.objet.nom + ' dans la main ' + cote[e.objet.main]);
  if (e.marques) for (const z in e.marques) { const k = e.marques[z]; b.push('une marque de claque sur ' + z + ' (' + (k.age < 4 ? 'toute fraîche, la peau blanchit' : k.age < 120 ? 'rouge et chaude' : 'qui s\'estompe') + ')'); }
  if (e.autonome) { const a = e.autonome; if (a.symp > 0.45) b.push('ton corps est activé (cœur et peau en alerte)'); else if (a.para > 0.65) b.push('ton corps est au calme, détendu'); if (a.tension > 0.5) b.push('tes muscles sont tendus'); }
  if (e.pelvien && (e.pelvien.plancher > 0.3 || e.pelvien.commande !== 'repos')) b.push('ton plancher pelvien : ' + e.pelvien.commande + (e.pelvien.plancher > 0.3 ? ' (contracté à ' + Math.round(100 * e.pelvien.plancher) + ' %)' : ''));
  if (e.chairMm >= 6) b.push('ta chair bouge avec ton mouvement (jusqu\'à ' + e.chairMm + ' mm)');
  if (e.monde) b.push('tu es dans ' + (e.monde.lieu === 'villa' ? 'ta villa' : e.monde.lieu) + (e.monde.etage ? ', à l\'étage ' + e.monde.etage : '') + (e.monde.enRoute ? ', en train de te déplacer' : ''));
  if (e.pilote) b.push('il te dirige lui-même en ce moment (joystick)');
  if (e.carte) b.push('la carte de ton monde est ouverte');
  if (e.assise) b.push('tu es assise, ta chair s\'aplatit sur le siège');
  if (e.bouche) b.push('tu as quelque chose en bouche');
  if (e.inspection) b.push('il regarde de près : ' + e.inspection.zone + ' (vue ' + e.inspection.vue + ')');
  if (e.atlas) b.push('il consulte ton atlas anatomique : ' + e.atlas);
  if (typeof e.penchantImpact === 'number' && (e.marques || (typeof lastTouch !== 'undefined' && lastTouch && TOUCH_STYLES[lastTouch.style] && TOUCH_STYLES[lastTouch.style].impact && Date.now() - lastTouch.t < 60000))) b.push(e.penchantImpact > 0.6 ? 'les claques et les fessées, c\'est un penchant à toi' : e.penchantImpact < 0.3 ? 'les claques ne t\'attirent pas spécialement' : 'tu découvres encore ce que les claques te font');
  return b.length ? 'Ce que tes autres moteurs te disent à l\'instant (faits perçus, pas une consigne) : ' + b.join(' ; ') + '.' : '';
}

