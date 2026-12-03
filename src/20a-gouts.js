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
