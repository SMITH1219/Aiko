/* ══ RÉSEAU DE PRÉFÉRENCES ══ Un vrai petit réseau de neurones, local à l'appareil (rien n'est envoyé).
   Il apprend, à partir de ses réactions nettes (merci, correction, reformulation, lues au message suivant), quelle FORME de réponse plaît à la personne selon le contexte :
     entrées (12) : le message (longueur, question, sujet de travail, heure) et la réponse notée (longueur, liste, question finale,
                    émoji, chiffres, exclamations, paragraphes) ;
     une couche cachée de 6 neurones (tanh), une sortie (sigmoïde) = probabilité d'une réaction positive.
   Apprentissage : descente de gradient sur les 80 derniers retours (rejoués à chaque nouveau retour), régularisation L2.
   Prudence (les pouces sont un signal gratuit mais bruité, et il y en a peu) : la sortie part de 0,5, le réseau ne dit RIEN à sa pensée
   avant 12 retours, et seulement sur les effets plus grands que 2/√n (n = retours gardés, au plus 80) : sur des pouces tirés au hasard,
   un réseau ainsi entraîné « voit » des effets fantômes jusqu'à 0,5 à n = 12 ; ce seuil en écarte 95 %. Il ne règle que la forme, jamais le fond.
   Initialisation et mélange déterministes (générateur congruentiel) : mêmes retours → même réseau. */
const PREF = { nIn: 12, nH: 6, cle: 'aiko.prefnet', min: 12, w1: null, w2: null, n: 0, buf: [], ctx: null, charge: false };
const PREF_NOMS = ['message long', 'message = question', 'sujet de travail', 'heure (sin)', 'heure (cos)', 'réponse longue', 'liste', 'question finale', 'émoji', 'chiffres', 'exclamations', 'plusieurs paragraphes'];
function prefAlea(g) { let x = g >>> 0 || 1; return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296); }
function prefInit() {
  const r = prefAlea(20261201); PREF.w1 = []; for (let j = 0; j < PREF.nH; j++) { const l = []; for (let i = 0; i <= PREF.nIn; i++) l.push((r() - 0.5) * 0.6); PREF.w1.push(l); }
  PREF.w2 = new Array(PREF.nH + 1).fill(0); PREF.n = 0; PREF.buf = [];           // sortie nulle au départ : probabilité 0,5 pour tout
}
function prefCharger() {
  if (PREF.charge) return; PREF.charge = true; prefInit();
  try { const s = JSON.parse(localStorage.getItem(PREF.cle)); if (s && s.w1 && s.w1.length === PREF.nH && s.w1[0].length === PREF.nIn + 1 && s.w2 && s.w2.length === PREF.nH + 1) { PREF.w1 = s.w1; PREF.w2 = s.w2; PREF.n = s.n | 0; PREF.buf = Array.isArray(s.buf) ? s.buf.slice(-80) : []; } } catch (_) {}
}
function prefSauver() { try { localStorage.setItem(PREF.cle, JSON.stringify({ w1: PREF.w1, w2: PREF.w2, n: PREF.n, buf: PREF.buf })); } catch (_) {} }
const prefMots = (t) => (String(t || '').trim().match(/\S+/g) || []).length;
// contexte du message de la personne (5 entrées)
function prefCtx(texte, date) {
  const t = String(texte || ''), d = date || new Date(), h = d.getHours() + d.getMinutes() / 60, trav = typeof domainsOf === 'function' ? domainsOf(t).filter((k) => k !== 'perso').length > 0 : false;
  return [Math.min(1.5, Math.log2(1 + prefMots(t)) / 5), /\?\s*$|^(qui|que|quoi|quel|quelle|comment|pourquoi|combien|est-ce|peux-tu|sais-tu)\b/i.test(t.trim()) ? 1 : 0, trav ? 1 : 0, Math.sin(2 * Math.PI * h / 24), Math.cos(2 * Math.PI * h / 24)];
}
// forme de la réponse notée (7 entrées)
function prefRep(texte) {
  const t = String(texte || ''), m = prefMots(t);
  return [Math.min(1.5, Math.log2(1 + m) / 8), /(^|\n)\s*([-•*]|\d+[.)])\s+\S/.test(t) ? 1 : 0, /\?\s*$/.test(t.trim()) ? 1 : 0, /\p{Extended_Pictographic}/u.test(t) ? 1 : 0, /\d/.test(t) ? 1 : 0, Math.min(1, (t.match(/!/g) || []).length / 3), /\n\s*\n/.test(t) ? 1 : 0];
}
function prefCalcul(x) {
  const h = new Array(PREF.nH); let z = PREF.w2[PREF.nH];
  for (let j = 0; j < PREF.nH; j++) { let a = PREF.w1[j][PREF.nIn]; for (let i = 0; i < PREF.nIn; i++) a += PREF.w1[j][i] * x[i]; h[j] = Math.tanh(a); z += PREF.w2[j] * h[j]; }
  return { h, p: 1 / (1 + Math.exp(-z)) };
}
// un pas de gradient (entropie croisée) ; renvoie la perte avant le pas
function prefPas(x, y, lr, l2) {
  const { h, p } = prefCalcul(x), e = p - y;
  for (let j = 0; j < PREF.nH; j++) { const g = e * PREF.w2[j] * (1 - h[j] * h[j]); for (let i = 0; i < PREF.nIn; i++) PREF.w1[j][i] -= lr * (g * x[i] + l2 * PREF.w1[j][i]); PREF.w1[j][PREF.nIn] -= lr * g; }
  for (let j = 0; j < PREF.nH; j++) PREF.w2[j] -= lr * (e * h[j] + l2 * PREF.w2[j]); PREF.w2[PREF.nH] -= lr * e;
  return -(y * Math.log(Math.max(1e-9, p)) + (1 - y) * Math.log(Math.max(1e-9, 1 - p)));
}
function prefEntrainer(epoques) {
  const r = prefAlea(PREF.n * 7919 + 13), B = PREF.buf; let perte = 0;
  for (let e = 0; e < (epoques || 40); e++) { perte = 0; const o = B.map((_, i) => i); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } for (const i of o) perte += prefPas(B[i].x, B[i].y, 0.12, 0.002); }
  return B.length ? perte / B.length : 0;
}
// appelé à chaque message tapé : garde le contexte qui servira si la réponse est notée
function prefObserve(texte) { prefCharger(); PREF.ctx = prefCtx(texte); PREF.ctxAt = Date.now(); }
// appelé à chaque réaction nette : positive (v = 1) ou négative (v = −1)
// at : heure de la réponse notée ; une réponse ANTÉRIEURE au dernier message n est pas apprise (son contexte n est plus connu)
function prefLearn(reponse, v, at) {
  prefCharger(); if (at && PREF.ctxAt && at < PREF.ctxAt) return null; const x = (PREF.ctx || prefCtx('')).concat(prefRep(reponse)); PREF.buf.push({ x, y: v > 0 ? 1 : 0 }); PREF.buf = PREF.buf.slice(-80); PREF.n++;
  const perte = prefEntrainer(40); prefSauver(); return perte;
}
// forme préférée pour ce contexte : on essaie 24 formes possibles et on regarde ce que le réseau prédit
function prefStyle(ctx) {
  prefCharger(); if (PREF.n < PREF.min) return null;
  const moy = (i) => PREF.buf.reduce((a, s) => a + s.x[5 + i], 0) / (PREF.buf.length || 1), L = [['courtes (une ou deux phrases)', 20], ['de longueur moyenne', 80], ['longues et détaillées', 240]], essais = [];
  for (let l = 0; l < 3; l++) for (let li = 0; li < 2; li++) for (let q = 0; q < 2; q++) for (let em = 0; em < 2; em++) essais.push({ l, li, q, em, p: prefCalcul(ctx.concat([Math.min(1.5, Math.log2(1 + L[l][1]) / 8), li, q, em, moy(4), moy(5), l === 2 ? 1 : moy(6)])).p });
  // seuil qui baisse avec le nombre de retours : calibré sur des pouces tirés au hasard (95 % des effets fantômes sous 2/√n, voir tests)
  const seuil = Math.max(0.08, 2 / Math.sqrt(PREF.buf.length || 1)), m = (f) => { const a = essais.filter(f); return a.reduce((s, e) => s + e.p, 0) / a.length; }, effets = [];
  const pl = [0, 1, 2].map((l) => m((e) => e.l === l)), lb = pl.indexOf(Math.max(...pl)); if (Math.max(...pl) - Math.min(...pl) > seuil) effets.push(['des réponses ' + L[lb][0], Math.max(...pl) - Math.min(...pl)]);
  for (const [k, oui, non] of [['li', 'avec une liste à puces', 'en phrases, sans liste'], ['q', 'terminées par une question', 'sans question à la fin'], ['em', 'avec un émoji', 'sans émoji']]) { const a = m((e) => e[k] === 1), b = m((e) => e[k] === 0); if (Math.abs(a - b) > seuil) effets.push([a > b ? oui : non, Math.abs(a - b)]); }
  return { n: PREF.n, seuil, effets: effets.sort((a, b) => b[1] - a[1]), meilleur: essais.reduce((a, e) => (e.p > a.p ? e : a)), min: Math.min(...essais.map((e) => e.p)), max: Math.max(...essais.map((e) => e.p)) };
}
// ligne ajoutée à sa pensée (vide tant que le réseau n'a rien de net à dire)
function prefPhrase(texte) {
  const s = prefStyle(prefCtx(texte)); if (!s || !s.effets.length) return '';
  return 'Ce que ton réseau de préférences a appris de ses réactions (' + s.n + ' réactions nettes, sur cet appareil) : pour un message comme celui-ci, il réagit mieux à ' + s.effets.map((e) => e[0] + ' (+' + Math.round(100 * e[1]) + ' points)').join(' ; ') + '. Suis cette forme, sauf si sa demande exige clairement autre chose. Cela ne change jamais le fond ni l\'exactitude.';
}
// état lisible (commande « préférences apprises »)
function prefEtatTexte() {
  prefCharger(); const up = PREF.buf.filter((s) => s.y === 1).length;
  if (PREF.n < PREF.min) return 'Réseau de préférences : ' + PREF.n + ' réaction' + (PREF.n > 1 ? 's' : '') + ' nette' + (PREF.n > 1 ? 's' : '') + ' sur ' + PREF.min + ' nécessaires avant qu\'il influence mes réponses. Il apprend en lisant comment tu réagis : merci, corrections, reformulations.';
  const s = prefStyle(PREF.ctx || prefCtx(''));
  return 'Réseau de préférences : ' + PREF.n + ' réactions nettes (' + up + ' positives sur les ' + PREF.buf.length + ' dernières) ; 12 entrées, 6 neurones cachés, 1 sortie. ' + (s.effets.length ? 'Pour le dernier contexte, il préfère ' + s.effets.map((e) => e[0] + ' (+' + Math.round(100 * e[1]) + ' points)').join(' ; ') + '.' : 'Aucune préférence de forme assez nette pour l\'instant (écart prédit ' + Math.round(100 * (s.max - s.min)) + ' points, seuil ' + Math.round(100 * s.seuil) + ').');
}
function prefOublier() { PREF.charge = true; prefInit(); PREF.ctx = null; try { localStorage.removeItem(PREF.cle); } catch (_) {} return 'Réseau de préférences remis à zéro.'; }

/* ══ CONSCIENCE DU MOUVEMENT ══ Sa pose (debout, assise…) est déjà dans son contexte ; il manquait ce qu'elle est en train de FAIRE.
   Lu sur l'état réel de l'animation (geste en cours), pour qu'elle ne dise pas « je ne bouge pas » en pleine danse. */
// nom français lisible d un geste en cours (bibliothèque de gestes, mouvements capturés)
function gesteNom(g) { if (!g) return ''; const brut = String(g.name || '').replace(/^lib:/, ''), fr = [typeof GLIB_FR !== 'undefined' ? GLIB_FR : {}, typeof GEST_FR !== 'undefined' ? GEST_FR : {}].map((D) => Object.keys(D).find((k) => D[k] === brut)).find(Boolean);
  return String(fr || g.en || brut).split(/[,;]/)[0].replace(/-/g, ' ').trim(); }
function corpsPhrase() {
  if (typeof gst === 'undefined' || !gst || gst.auto) return '';   // les gestes automatiques de la vie au repos ne sont pas des actions voulues
  const nom = gesteNom(gst); if (!nom) return '';
  const depuis = Math.round(gst.t || 0), reste = Math.max(0, Math.round((gst.dur || 0) - (gst.t || 0)));
  return 'Ton corps à l\'instant : tu es en train de faire le mouvement « ' + nom + ' » (depuis ' + depuis + ' s' + (reste ? ', encore ' + reste + ' s' : '') + '). Tu le sens ; parles-en au présent si on te le demande.';
}

/* ══ APPRENTISSAGE PAR RENFORCEMENT DES MÉTHODES ══ (bandit à bras multiples, borne supérieure de confiance UCB1)
   Ses compétences cognitives étaient choisies seulement par mots-clés. Désormais chaque réaction nette récompense ou pénalise les méthodes
   réellement employées pour la réponse notée, par domaine. Deux effets, sans jamais retirer une méthode choisie par mots-clés :
   - compétence ÉMERGENTE : une méthode qui a fait ses preuves avec cette personne dans ce domaine (au moins 12 retours, et un taux de
     réactions positives meilleur que sans elle, à 99,9 % de confiance : ni le hasard ni une personne généreuse en compliments ne suffisent)
     est ajoutée même si aucun mot-clé ne l'appelle ;
   - EXPLORATION : un message sur cinq, la méthode la moins essayée du domaine est mise à l'essai (c'est ainsi qu'elle en découvre).
   Tout est stocké dans son état de cerveau (b.rl), sur l'appareil. */
const RL = { minEssais: 12, z: 3.09, c: 0.6, periode: 5 };
/* Une méthode n est « acquise » que si elle fait MIEUX que les réponses de ce domaine où elle n a pas servi : borne basse de Wilson (99,9 %
   unilatéral) de son taux de 👍 au-dessus du taux de 👍 sans elle. Comparer à 50 % serait faux : une personne qui met 👍 à 75 % de
   tout ferait « émerger » n importe quelle méthode. 99,9 % : onze méthodes réévaluées à chaque retour (tests multiples et répétés ; calibré par simulation, voir tests). */
function rlBorne(k, n) { if (!n) return 0; const z = RL.z, p = k / n, d = 1 + z * z / n; return (p + z * z / (2 * n) - z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))) / d; }
function rlCle(dom, k) { return (dom || 'perso') + '|' + k; }
function rlScore(s, total, c, base) { const up = s ? s.up : 0, dn = s ? s.down : 0, n = up + dn, moy = (up + 1) / (n + 2), bu = Math.max(0, (base ? base.up : 0) - up), bn = Math.max(0, (base ? base.up + base.down : 0) - n), p0 = (bu + 1) / (bn + 2);
  return { n, moy, p0, borne: rlBorne(up, n) - p0, borneNeg: rlBorne(dn, n) - (1 - p0), ucb: moy + c * Math.sqrt(Math.log(total + 2) / (n + 1)) }; }
// méthodes pour ce message : celles des mots-clés (inchangées), plus au plus une ajoutée par renforcement
function compsRL(texte, cs, etat, doms) {
  const b = etat || brainState(), rl = b.rl || {}, dom = (doms || (typeof domainsOf === 'function' ? domainsOf(texte) : []))[0] || 'perso', autres = Object.keys(COMPS).filter((k) => !cs.includes(k));
  const total = autres.reduce((a, k) => { const s = rl[rlCle(dom, k)]; return a + (s ? s.up + s.down : 0); }, 0), base = (b.rlBase || {})[dom], sc = autres.map((k) => [k, rlScore(rl[rlCle(dom, k)], total, RL.c, base)]);
  const prouvees = sc.filter(([, s]) => s.n >= RL.minEssais && s.borne > 0).sort((a, b2) => b2[1].moy - a[1].moy);
  if (prouvees.length) return { liste: cs.concat([prouvees[0][0]]), ajout: prouvees[0][0], mode: 'émergente', n: prouvees[0][1].n, moy: prouvees[0][1].moy, p0: prouvees[0][1].p0, dom };
  if (cs.length < 4 && (b.turns || 0) % RL.periode === 0) { const cand = sc.filter(([, s]) => !(s.n >= RL.minEssais && s.borneNeg > 0)).sort((a, b2) => b2[1].ucb - a[1].ucb)[0]; if (cand) return { liste: cs.concat([cand[0]]), ajout: cand[0], mode: 'essai', n: cand[1].n, moy: cand[1].moy, dom }; }
  return { liste: cs, ajout: null, mode: '', dom };
}
// récompense : chaque méthode employée pour la réponse notée gagne ou perd, dans le domaine du message
// at : heure de la réponse notée. Rien n est crédité si aucune méthode n a servi (réponse locale, commande) ou si la réponse notée
// est antérieure au choix des méthodes (on note une ancienne réponse) : sinon on récompenserait les mauvaises méthodes.
function rlFeedback(v, etat, at) {
  const b = etat || brainState(), lc = b.lastComp; if (!lc || !lc.liste || !lc.liste.length) return 0; if (at && lc.at && at < lc.at) return 0;
  b.rlBase = b.rlBase || {}; { const s0 = b.rlBase[lc.dom] = b.rlBase[lc.dom] || { up: 0, down: 0 }; if (v > 0) s0.up++; else s0.down++; }   // taux de base du domaine
  b.rl = b.rl || {}; for (const k of lc.liste) { const s = b.rl[rlCle(lc.dom, k)] = b.rl[rlCle(lc.dom, k)] || { up: 0, down: 0 }; if (v > 0) s.up++; else s.down++; }
  if (!etat) brainSave(b); return lc.liste.length;
}
function rlEtatTexte() {
  const b = brainState(), rl = b.rl || {}, L = Object.entries(rl).map(([c, s]) => { const [d, k] = c.split('|'); const sc2 = rlScore(s, 0, 0, (b.rlBase || {})[d]); return { d, k, n: sc2.n, up: s.up, borne: sc2.borne, borneNeg: sc2.borneNeg }; }).filter((x) => x.n > 0 && COMPS[x.k]);
  if (!L.length) return 'Méthodes renforcées : aucune encore. Chacune de tes réactions nettes récompense ou pénalise les méthodes que j\'ai employées.';
  const acq = L.filter((x) => x.n >= RL.minEssais && x.borne > 0).sort((a, b2) => b2.borne - a.borne), ev = L.filter((x) => x.n >= RL.minEssais && x.borneNeg > 0);
  const nomD = (d) => (typeof DOMAINS !== 'undefined' && DOMAINS[d] ? DOMAINS[d].n : 'conversation personnelle');
  return 'Méthodes renforcées (' + L.reduce((a, x) => a + x.n, 0) + ' récompenses) : ' + (acq.length ? 'acquises — ' + acq.slice(0, 5).map((x) => COMPS[x.k].n + ' en ' + nomD(x.d) + ' (' + x.up + ' réactions positives sur ' + x.n + ')').join(', ') : 'aucune acquise pour l\'instant (il faut au moins 12 réactions et un taux de réactions positives nettement meilleur que sans elle, à 99,9 % de confiance)') + (ev.length ? ' ; écartées de l\'essai — ' + ev.slice(0, 4).map((x) => COMPS[x.k].n + ' en ' + nomD(x.d)).join(', ') : '') + '.';
}
