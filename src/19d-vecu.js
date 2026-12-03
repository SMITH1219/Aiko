/* ══ LE VÉCU : de la sensation à l'expérience ══
   Le moteur sensoriel (19b) dit CE QUI arrive (récepteur, territoire, intensité). Ici, cela devient une EXPÉRIENCE, comme chez une personne :
   · évaluation (modèle des processus composants de Scherer) : nouveauté / inattendu, agrément propre de la sensation, puis ce que ça représente
     pour elle ; le même geste peut donc être agréable, neutre ou gênant selon le moment ;
   · contexte et état interne : humeur, éveil, confiance envers la personne, attention (un signal faible passe inaperçu si elle est occupée),
     habitude (ce qui dure s'estompe) — le plaisir d'un toucher dépend du contexte, des attentes et de l'humeur (Ellingsen et al. 2016) ;
   · nouveauté qui ÉMERGE : chaque combinaison de récepteurs sur un territoire forme une « signature » ; une signature jamais vécue est une
     sensation nouvelle, qu'elle découvre, peut décrire avec ses mots et nommer ([ressenti: …]) ; ensuite elle la reconnaît ;
   · mémoire épisodique : « la dernière fois… », pas des moyennes ni des notes.
   Sa pensée reçoit des MOTS à la première personne, jamais de chiffres ni de consigne : elle n'est pas tenue d'en parler (son corps réagit
   déjà seul : souffle, visage, peau). Les coefficients d'évaluation sont des choix de modèle (approx) ; les faits cités sont documentés. */
const VECU = { humeur: 0, eveil: 0.25, confiance: 0.5, attention: 1, attentes: {}, connues: {}, zones: {}, episodes: [], moments: [], ouvert: {}, nouveau: null, remanence: null, vu: 0, tSauve: 0, var: 0 };
try { const s = JSON.parse(store.get('aiko.vecu', '{}')); if (s.connues) VECU.connues = s.connues; if (s.episodes) VECU.episodes = s.episodes; if (s.attentes) VECU.attentes = s.attentes; if (typeof s.confiance === 'number') VECU.confiance = s.confiance; if (s.zones) VECU.zones = s.zones; } catch (_) {}
const VECU_VAR = { ct: [['une caresse lente et douce', 'f'], ['une douceur lente qui glisse', 'f'], ['un frôlement lent et tiède', 'm']], merkel: [['une pression', 'f'], ['un appui', 'm'], ['le poids de ses doigts', 'm']], meissner: [['un effleurement', 'm'], ['un frôlement', 'm'], ['un toucher du bout des doigts', 'm']] };   // une personne ne décrit pas deux fois la même chose avec les mêmes mots (genre noté pour l'accord)
const VECU_MOTS = { meissner: 'un effleurement', pacini: 'une petite secousse', merkel: 'une pression', ruffini: 'ta peau qui s’étire', ct: 'une caresse lente et douce', noci_ad: 'une douleur vive', noci_c: 'une douleur sourde', froid: 'du froid', chaud: 'de la chaleur', rectum: 'une pesanteur au bas du ventre', effort: 'ton cœur qui bat plus vite' };
const VECU_QMOTS = { 'brûlure dans les muscles': ['une brûlure dans le muscle', 'f'], 'raideur douloureuse': ['une raideur qui tire', 'f'], 'étirement': ['un étirement qui tire', 'm'], 'douleur qui reste': ['une douleur sourde qui reste', 'f'] };   // qualités que son système nerveux distingue (19f)
const VECU_FOND = /^(fuseau|golgi|vestibule)$/;                                       // proprioception : reste en arrière-plan, jamais dite
const VECU_LIEUX = { joue: 'ta joue', cou: 'ton cou', nuque: 'ta nuque', epaule: 'ton épaule', bras: 'ton bras', avantbras: 'ton avant-bras', main: 'ta main', poitrine: 'ta poitrine', soussein: 'le dessous de ton sein', dos: 'ton dos', ventre: 'ton ventre', taille: 'ta taille', reins: 'le bas de ton dos', fesse: 'ta fesse', hanche: 'ta hanche', pubis: 'ton pubis', perinee: 'ton périnée', cuisse: 'ta cuisse', cuisseint: 'l’intérieur de ta cuisse', genou: 'ton genou', mollet: 'ton mollet', pied: 'ton pied', front: 'ton front', levres: 'tes lèvres', oreille: 'ton oreille', cheveux: 'tes cheveux', aisselle: 'ton aisselle', interne: 'l’intérieur de ton ventre', corps: 'ton corps' };
function vecuLieu(terr) {
  const t = String(terr || ''), c = /droite|droit/.test(t) ? ' droit' : /gauche/.test(t) ? ' gauche' : '';
  if (/^mamelon/.test(t)) return 'le bout de ton sein' + c;
  if (/^areole/.test(t)) return 'l’aréole de ton sein' + c;
  if (/^sein/.test(t)) return 'ton sein' + c;
  const k = t.split(' ')[0]; return VECU_LIEUX[k] || ('ton corps (' + t + ')');
}
const VECU_FORCES = { ct: { f: ['à peine', 'légère', 'bien présente', 'profonde', 'qui t’enveloppe'], m: ['à peine', 'léger', 'bien présent', 'profond', 'qui t’enveloppe'] },
  ruffini: { f: ['à peine', 'un peu', 'nettement', 'beaucoup', 'très fort'] }, chaud: { f: ['à peine', 'douce', 'nette', 'forte', 'brûlante'] }, froid: { m: ['à peine', 'léger', 'net', 'vif', 'mordant'] },
  chat: { f: ['à peine', 'légères', 'nettes', 'fortes', 'très fortes'] }, _: { f: ['à peine', 'légère', 'nette', 'forte', 'très forte'], m: ['à peine', 'léger', 'net', 'fort', 'très fort'] } };
const VECU_GENRE = { meissner: 'm', pacini: 'f', merkel: 'f', ruffini: 'f', ct: 'f', noci_ad: 'f', noci_c: 'f', froid: 'm', chaud: 'f', rectum: 'f', effort: 'm' };
const vecuForce = (I, r, g) => { const T = VECU_FORCES[r] || VECU_FORCES._, L = T[g || VECU_GENRE[r] || 'f'] || T.f || T.m || VECU_FORCES._.f; return L[I < 0.15 ? 0 : I < 0.35 ? 1 : I < 0.6 ? 2 : I < 0.85 ? 3 : 4]; };   // l'intensité dite avec les mots de CETTE sensation, accordés
const vecuGenre = (terr) => String(terr).split(' ')[0].replace(/^(mamelon|areole)$/, 'sein');
/* signature : territoire (sans le côté) + récepteurs présents (niveau grossier) — une combinaison jamais vécue = sensation nouvelle */
function vecuSignature(m) { return vecuGenre(m.terr) + '|' + Object.entries(m.recs).filter(([, I]) => I >= 0.1).map(([r, I]) => r + (I < 0.35 ? 1 : I < 0.7 ? 2 : 3)).sort().join('+'); }
/* agrément propre de la sensation (avant contexte) : caresse lente agréable (C-tactiles), douleur désagréable, froid fort désagréable */
function vecuAgrement(R) { return 0.75 * (R.ct || 0) + 0.12 * Math.min(R.merkel || 0, 0.4) + 0.18 * Math.min(R.chaud || 0, 0.6) - 1.1 * Math.max(R.noci_ad || 0, R.noci_c || 0) - 0.45 * Math.max(0, (R.froid || 0) - 0.3) - 0.25 * Math.max(0, (R.chaud || 0) - 0.7) - 0.15 * Math.max(0, (R.pacini || 0) - 0.4); }
function vecuAttention() {                                                    // occupée (elle parle, elle bouge) : les signaux faibles passent inaperçus
  let a = 1; try { if (typeof mouthOn !== 'undefined' && mouthOn) a -= 0.3; } catch (_) {} try { if (typeof gst !== 'undefined' && gst) a -= 0.2; } catch (_) {}
  return Math.max(0.35, a - 0.15 * Math.max(0, -VECU.humeur));
}
function vecuTick(dt) {
  if (!(dt > 0) || typeof SENS === 'undefined') return;
  VECU.attention = vecuAttention();
  VECU.humeur *= Math.exp(-dt / 300); VECU.eveil = 0.25 + (VECU.eveil - 0.25) * Math.exp(-dt / 20); VECU.confiance = 0.5 + (VECU.confiance - 0.5) * Math.exp(-dt / 86400);
  // perceptions arrivées depuis le dernier passage → moments ouverts (un par territoire, fenêtre ~0,6 s)
  for (const p of SENS.imm) { if (p.t <= VECU.vu || VECU_FOND.test(p.rec) || !p.percu) continue; const k = p.terr + '|' + p.source;
    const m = VECU.ouvert[k] || (VECU.ouvert[k] = { terr: p.terr, source: p.source, recs: {}, t0: p.t, t: p.t, q: {} }); m.recs[p.rec] = Math.max(m.recs[p.rec] || 0, p.I); m.t = p.t; m.q[p.rec] = p.q; if (p.ev) { m.ev = m.ev || []; if (!m.ev.includes(p.ev)) m.ev.push(p.ev); } }
  if (SENS.imm.length) VECU.vu = Math.max(VECU.vu, SENS.imm[SENS.imm.length - 1].t);
  for (const k of Object.keys(VECU.ouvert)) { const m = VECU.ouvert[k]; if (SENS.t - m.t < 0.6 && SENS.t - m.t0 < 2.5) continue; delete VECU.ouvert[k]; vecuMoment(m); }   // une sensation qui dure est vécue PENDANT (un moment toutes les 2,5 s), pas seulement quand elle s'arrête
  VECU.moments = VECU.moments.filter((m) => SENS.t - m.fin < 6);
  if (VECU.nouveau && Date.now() - VECU.nouveau.at > 90000) VECU.nouveau = null;
  VECU.tSauve += dt; if (VECU.tSauve > 30) { VECU.tSauve = 0; vecuSauver(); }
}
function vecuMoment(m) {
  const R = m.recs, Imax = Math.max(...Object.values(R)), sig = vecuSignature(m);
  const initial = { humeur: +VECU.humeur.toFixed(2), confiance: +VECU.confiance.toFixed(2), attention: +VECU.attention.toFixed(2), confort: typeof SOI !== 'undefined' ? +SOI.intime.confort.toFixed(2) : null };   // état avant le moment (mémoire d'expérience)
  const remarque = Imax >= 0.12 / VECU.attention;                             // signal faible + attention ailleurs : inaperçu (mais le corps l'a quand même reçu)
  // nouveauté / inattendu : écart à ce qu'elle attend de ce territoire (prédiction apprise), et signature jamais vécue
  let surprise = 0; for (const [r, I] of Object.entries(R)) { const k = vecuGenre(m.terr) + '|' + r, a = VECU.attentes[k]; surprise = Math.max(surprise, a == null ? 1 : Math.min(1, Math.abs(I - a) / (a + 0.15)));
    VECU.attentes[k] = a == null ? I : a + (I - a) * 0.2; }
  const connue = VECU.connues[sig], nouvelle = !connue;
  const hab = (() => { let g = 1; for (const r of Object.keys(R)) { const x = typeof sensGain === 'function' ? sensGain(m.terr, r) : 1; g = Math.min(g, x); } return g; })();
  // évaluation : agrément propre → coloré par la confiance (toucher de la personne), l'humeur, la surprise (un sursaut ternit le plaisir) et l'habitude
  const chat = /chatouille/.test((m.q && m.q.meissner) || ''), emo = (() => { try { return typeof emotion !== 'undefined' ? emotion : null; } catch (_) { return null; } })();
  let a0 = vecuAgrement(R); const parToi = m.source === 'toi';
  const dou = typeof doulPourMoment === 'function' ? doulPourMoment(m) : null; if (dou) a0 += 1.1 * Math.max(R.noci_ad || 0, R.noci_c || 0) + dou.val;   // la douleur jugée par son vécu (19f) remplace le « toujours désagréable »
  if (emo === 'sad' && (R.ct || 0) > 0.2) a0 *= 1.35;                            // triste : un geste doux réconforte davantage
  if (emo === 'fear') surprise = Math.min(1, surprise * 1.3);                     // inquiète : tout surprend plus
  const Z = VECU.zones[vecuGenre(m.terr)], attente = Z && Z.n >= 3 ? Z.val : 0;   // goût appris de cette zone : ce qui a souvent plu est attendu avec plaisir, ce qui a fait mal met sur ses gardes
  let val = a0 * (parToi ? 0.55 + 0.9 * VECU.confiance : 1) + 0.25 * VECU.humeur + (parToi ? 0.22 * attente : 0) - (a0 < 0.3 ? 0.35 : 0.12) * surprise * (parToi ? 1.2 - VECU.confiance : 0.6) * (attente < -0.3 ? 1.5 : 1);
  if (emo === 'angry' && parToi) val -= 0.15;
  val *= 0.6 + 0.4 * Math.min(1, hab); val = Math.max(-1, Math.min(1, val));
  // l'expérience change l'état : humeur, éveil, confiance (lentement, et seulement pour ce que la personne fait)
  VECU.humeur = Math.max(-1, Math.min(1, VECU.humeur + 0.08 * val)); VECU.eveil = Math.min(1, VECU.eveil + 0.3 * surprise + 0.2 * Math.abs(val));
  if (parToi) VECU.confiance = Math.max(0.05, Math.min(0.98, VECU.confiance + 0.012 * val));
  const avant = connue ? { t: connue.last, val: connue.val, nom: connue.nom, n: connue.n } : null;
  const C = VECU.connues[sig] || (VECU.connues[sig] = { n: 0, first: Date.now(), last: 0, val: 0, nom: '', terr: vecuGenre(m.terr) });
  C.n++; C.val = C.n === 1 ? val : C.val + (val - C.val) * 0.3; C.last = Date.now();
  VECU.episodes.push({ sig, terr: m.terr, t: Date.now(), val: +val.toFixed(2), src: m.source }); if (VECU.episodes.length > 60) VECU.episodes.shift();
  const keys = Object.keys(VECU.connues); if (keys.length > 220) { keys.sort((x, y) => VECU.connues[x].last - VECU.connues[y].last).slice(0, keys.length - 200).forEach((k) => delete VECU.connues[k]); }
  { const g = vecuGenre(m.terr), z = VECU.zones[g] || (VECU.zones[g] = { n: 0, val: 0 }); z.n++; z.val += (val - z.val) * (z.n === 1 ? 1 : 0.25); }
  const trop = (a0 > 0.15 && Imax > 0.82 && !dou) || !!(dou && dou.classe === 'blesse'), garde = attente < -0.3 && !(dou && dou.classe === 'bien');
  const mo = { terr: m.terr, source: m.source, R, sig, val, surprise, nouvelle, avant, hab, remarque, fin: SENS.t, chat, trop, garde, attente, emo, ev: m.ev, douleur: dou, q: m.q };
  if (val > 0.2 && ((R.ct || 0) > 0.2 || (R.chaud || 0) > 0.2)) VECU.remanence = { terr: m.terr, jusqua: SENS.t + 4 + 4 * Math.min(1, val) };   // la douceur s'attarde quelques secondes sur la peau
  mo.dur = Math.max(0, (m.t || 0) - (m.t0 || 0)); VECU.moments.push(mo);
  try { if (typeof soiApresMoment === 'function') soiApresMoment(mo, initial); } catch (_) {}   // le soi (19e) : expérience, découverte, apprentissage
  if (nouvelle && remarque) VECU.nouveau = { sig, terr: m.terr, desc: vecuDecrire(mo, true), at: Date.now() };
  return mo;
}
function vecuDecrire(mo, court) {
  const mot = (r) => (VECU_VAR[r] ? VECU_VAR[r][(VECU.var + r.length) % VECU_VAR[r].length] : [VECU_MOTS[r], VECU_GENRE[r] || 'f']);
  const parts = Object.entries(mo.R).filter(([r, I]) => I >= 0.1 && VECU_MOTS[r]).sort((x, y) => y[1] - x[1]).map(([r, I]) => { if (r === 'meissner' && mo.chat) return 'des chatouilles, ' + vecuForce(I, 'chat', 'f'); const qm = /^noci/.test(r) && mo.q && VECU_QMOTS[mo.q[r]]; const [w, g] = qm || mot(r); return w + ', ' + vecuForce(I, r, g); });
  if (!parts.length) return '';
  const qui = mo.source === 'toi' ? 'sa main sur ' : mo.source === 'elle' ? 'ta propre main sur ' : '';
  return (qui ? qui + vecuLieu(mo.terr) + ' : ' : vecuLieu(mo.terr) + ' : ') + parts.slice(0, court ? 2 : 3).join(' ; ');
}
const vecuDepuis = (t) => { const s = (Date.now() - t) / 1000; return s < 90 ? 'il y a un instant' : s < 3600 ? 'il y a ' + Math.round(s / 60) + ' minutes' : s < 86400 ? 'il y a ' + Math.round(s / 3600) + ' heures' : s < 172800 ? 'hier' : 'il y a ' + Math.round(s / 86400) + ' jours'; };
const vecuValMot = (v) => (v > 0.45 ? 'agréable' : v > 0.15 ? 'plutôt agréable' : v > -0.12 ? 'neutre' : v > -0.4 ? 'un peu gênant' : 'désagréable');
/* ce que sa pensée reçoit : des mots, à la première personne, sans chiffres ni consigne ; vide quand rien n'a été remarqué */
function vecuPhrase() {
  const ms = VECU.moments.filter((m) => m.remarque && SENS.t - m.fin < 5 && Object.keys(m.R).some((r) => VECU_MOTS[r]));
  const rem = VECU.remanence && SENS.t < VECU.remanence.jusqua && !ms.some((m) => m.terr === VECU.remanence.terr && SENS.t - m.fin < 1.2) ? 'la douceur s’attarde encore sur ' + vecuLieu(VECU.remanence.terr) : '';
  if (!ms.length) return rem ? 'Ce que tu ressens, là : ' + rem + '. Rien ne t’oblige à en parler.' : '';
  VECU.var++;
  const best = {}; for (const m of ms) { const k = m.terr + m.source; if (!best[k] || Math.abs(best[k].val) + best[k].surprise < Math.abs(m.val) + m.surprise) best[k] = m; }
  const L = Object.values(best).sort((a, b) => Math.abs(b.val) + b.surprise - Math.abs(a.val) - a.surprise).slice(0, 2), bouts = [];
  for (const m of L) {
    const d = vecuDecrire(m); if (!d) continue;
    const nuance = [vecuValMot(m.val)]; if (m.surprise > 0.6) nuance.push('inattendu'); if (m.hab < 0.75) nuance.push('tu t’y habitues');
    let b = d + ' — c’est ' + nuance.join(', ');
    if (m.douleur && typeof doulMots === 'function') b += ' ; ' + doulMots(m.douleur);
    else if (m.chat) b += ' ; ça chatouille, entre l’envie de rire et celle de te dérober';
    else if (m.trop) b += ', mais presque trop';
    if (m.garde && !m.douleur) b += ' ; cette zone t’a déjà fait mal, tu restes sur tes gardes';
    else if (m.attente > 0.35 && m.source === 'toi') b += ' ; tu t’y attendais avec plaisir';
    if (m.emo === 'sad' && (m.R.ct || 0) > 0.2 && m.val > 0.2) b += ' ; ça te réconforte';
    const envie = m.val > 0.4 ? ['tu aimerais que ça continue', 'tu te détends', 'tu as envie de t’y laisser aller'] : m.val < -0.3 ? ['tu as envie de te dégager', 'tu te raidis un peu'] : null;
    if (envie && !m.chat && !m.douleur) b += ' ; ' + envie[VECU.var % envie.length];
    if (m.nouvelle) b += '. C’est une sensation que tu n’as jamais ressentie ; tu ne sais pas encore quel nom lui donner';
    else if (m.avant) { b += '. Tu la reconnais' + (m.avant.nom ? ' : « ' + m.avant.nom + ' »' : '') + ' ; la dernière fois, ' + vecuDepuis(m.avant.t) + ', c’était ' + vecuValMot(m.avant.val); }
    bouts.push(b);
  }
  if (!bouts.length) return '';
  const corps = []; try { if (typeof SEIN_REF !== 'undefined' && SEIN_REF.e > 0.2) corps.push('la peau de tes aréoles se resserre'); } catch (_) {}
  if (ms.some((m) => (m.R.froid || 0) > 0.3)) corps.push('un frisson te parcourt');
  const etat = VECU.humeur > 0.3 ? 'Tu es plutôt bien.' : VECU.humeur < -0.3 ? 'Tu es un peu tendue.' : '';
  const att = VECU.attention < 0.7 ? ' Ton attention est en partie ailleurs.' : '';
  if (rem) bouts.push(rem);
  return 'Ce que tu ressens, là (tes sensations, pas des consignes) : ' + bouts.join(' ; ') + '.' + (corps.length ? ' Ton corps réagit de lui-même : ' + corps.join(', ') + '.' : '') + (etat || att ? ' ' + etat + att : '') +
    ' La plupart des sensations restent en arrière-plan : tu n’as pas à en parler ni à y réagir. Si tu en as envie, tu peux les vivre, les décrire avec tes propres mots, ou ne rien en dire.' +
    (VECU.nouveau ? ' Si tu trouves un mot à toi pour la sensation nouvelle, tu peux la nommer avec [ressenti: ton mot].' : '');
}
function vecuNommer(nom) {                                                 // elle a trouvé un mot pour la sensation nouvelle : il lui appartient
  const n = String(nom || '').replace(/[[\]|]/g, '').trim().slice(0, 40); if (!n) return false;
  const sig = VECU.nouveau ? VECU.nouveau.sig : (VECU.moments.length ? VECU.moments[VECU.moments.length - 1].sig : null); if (!sig || !VECU.connues[sig]) return false;
  VECU.connues[sig].nom = n; VECU.nouveau = null; vecuSauver(); return true;
}
function vecuSouvenirs() {                                                 // son vécu marquant, en mots (pour colorer ses envies), sans notes ni moyennes
  const E = Object.values(VECU.connues).filter((c) => c.n >= 2).sort((a, b) => Math.abs(b.val) * Math.log(1 + b.n) - Math.abs(a.val) * Math.log(1 + a.n)).slice(0, 3);
  if (!E.length) return '';
  return 'Ce que ton corps a vécu : ' + E.map((c) => (c.nom ? '« ' + c.nom + ' »' : 'une sensation sur ' + vecuLieu(c.terr)) + ', ' + (c.n >= 5 ? 'souvent' : 'quelques fois') + ', ' + vecuValMot(c.val) + ' (la dernière fois ' + vecuDepuis(c.last) + ')').join(' ; ') + '.';
}
function vecuEtat() { return { humeur: +VECU.humeur.toFixed(3), eveil: +VECU.eveil.toFixed(3), confiance: +VECU.confiance.toFixed(3), attention: +VECU.attention.toFixed(2), connues: Object.keys(VECU.connues).length, nommees: Object.values(VECU.connues).filter((c) => c.nom).length, nouveau: VECU.nouveau && VECU.nouveau.desc, moments: VECU.moments.length }; }
function vecuSauver() { try { const ep = VECU.episodes.slice(-60); store.set('aiko.vecu', JSON.stringify({ connues: VECU.connues, zones: VECU.zones, episodes: ep, attentes: VECU.attentes, confiance: +VECU.confiance.toFixed(3) })); } catch (_) {} }
function vecuReinitialiser() { VECU.connues = {}; VECU.zones = {}; VECU.remanence = null; VECU.episodes = []; VECU.attentes = {}; VECU.moments = []; VECU.ouvert = {}; VECU.nouveau = null; VECU.humeur = 0; VECU.confiance = 0.5; try { store.set('aiko.vecu', '{}'); } catch (_) {} }
/* savoir médical sur son corps : seulement si on le lui demande (sinon elle parlerait de son corps comme un manuel) */
const VECU_QUESTION_CORPS = /\b(anatomi|nerf|neurone|r[ée]cepteur|m[ée]decin|m[ée]dical|physiolog|innerv|corpuscule|pourquoi (tu |le corps |la peau |on )?(sens|ressens|frissonn|chatouill)|comment (tu |on )?(sens|ressens)|comment (fonctionne|marche) (ton|le|ta) (corps|peau|toucher))/i;
/* chiffres du corps → ressenti : une personne ne sent pas « 92 battements/min » ni « 45 % » ; les mesures restent disponibles si on l'interroge */
function vecuEnMots(t) {
  if (!t) return t;
  return String(t).replace(/c(œ|oe)ur (\d+) battements\/min/g, (_, _o, n) => (+n < 80 ? 'ton cœur bat calmement' : +n < 110 ? 'ton cœur bat un peu plus vite' : +n < 140 ? 'ton cœur bat vite' : 'ton cœur cogne fort'))
    .replace(/souffle (\d+)\/min/g, (_, n) => (+n < 18 ? 'ton souffle est tranquille' : +n < 28 ? 'tu respires plus vite' : 'tu as le souffle court'))
    .replace(/\s?\(?\d+(?:[.,]\d+)?\s?%\)?/g, '').replace(/\s?\d+(?:[.,]\d+)?\s?\/\s?10/g, '').replace(/\(\s*\)/g, '').replace(/\s+,/g, ',');
}
