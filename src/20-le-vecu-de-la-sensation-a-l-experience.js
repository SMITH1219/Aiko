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

/* ══ LE SOI D'AIKO : modèle de son corps, modèle intime, motivation, mémoire d'expérience, apprentissage, autorégulation ══
   Boucle complète, en code (indépendante du modèle de langage, cohérente après redémarrage) :
     Perception (19b SENS) → Interprétation (19d VÉCU : évaluation) → État émotionnel → Décision (motivation, autorégulation)
     → Mémoire (expériences structurées) → Apprentissage (consolidation) → Adaptation (préférences et gestes spontanés ; aucune limite personnelle ne bloque un geste).
   Réutilise sans doublon : SENS (récepteurs, habituation, sensibilisation, motifs), VÉCU (évaluation, confiance, humeur, signatures),
   life.sens (apprentissage du toucher), EFFORT / MUSC / CYCLE (physiologie), ROM (limites articulaires), idlePick (gestes spontanés).
   Règles : une préférence n'est JAMAIS tirée d'un événement isolé (≥ 4 expériences, sur ≥ 2 journées ou sessions, de même signe) ;
   chaque changement durable est journalisé et réversible ; les dimensions intimes sont indépendantes et ne se déduisent pas de la
   physiologie ; aucune région n'est exclue par catégorie anatomique ; les ressentis négatifs restent mémorisés comme préférences, sans veto automatique sur les gestes.
   Les coefficients sont des choix de modèle (approx), traçables dans le journal. */
const SOI = { intime: { proximite: 0.35, intimite: 0.2, attirance: 0.3, curiosite: 0.6, motivation: 0.6, confort: 0.6 }, prefs: {}, limites: {}, journal: [], exp: [], decouvertes: {},
  regul: { etat: 'stable', depuis: 0, raison: '', calme: 0 }, motiv: { courante: 'disponible', depuis: 0, scores: {} }, sessions: 0, jours: [], t: 0, tSauve: 0, tCons: 0, graine: 7, carte: null, tCarte: -99 };
try { const s = JSON.parse(store.get('aiko.soi', '{}'));
  for (const k of ['prefs', 'journal', 'exp', 'decouvertes', 'jours']) if (s[k]) SOI[k] = s[k]; SOI.limites = {}; if (s.intime) Object.assign(SOI.intime, s.intime); SOI.sessions = (s.sessions || 0) + 1; SOI.graine = s.graine || 7; } catch (_) { SOI.sessions = 1; }
const SOI_JOUR = () => new Date().toISOString().slice(0, 10);
if (!SOI.jours.includes(SOI_JOUR())) { SOI.jours.push(SOI_JOUR()); if (SOI.jours.length > 60) SOI.jours.shift(); }
const _soiAlea = () => ((SOI.graine = (SOI.graine * 16807) % 2147483647) / 2147483647);
const _soiB = (x) => Math.max(0, Math.min(1, x));

/* 1. MODÈLE DU CORPS (AikoEmbodiedSelf) : assemblé depuis ce qui existe, mis à jour toutes les 10 s */
const AikoEmbodiedSelf = {
  maj() {
    const ter = typeof SENS_TRAJET !== 'undefined' ? Object.keys(SENS_TRAJET) : [];
    const recep = (t) => (/^(mamelon|areole)/.test(t) ? ['merkel (rares)', 'ruffini', 'terminaisons libres', 'muscles lisses (réflexe)'] : /interne|rectum/.test(t) ? ['mécanorécepteurs viscéraux'] : ['meissner', 'pacini', 'merkel', 'ruffini', 'C-tactiles', 'thermorécepteurs', 'nocicepteurs']);
    const physio = {}; try { const e = effortEtat(); Object.assign(physio, { coeur: e.coeur, souffle: e.souffle, fatigue: e.fatigue, chaleur: e.chaleur }); } catch (_) {}
    try { if (window.__cyclePret) { const c = cycleEtat(); physio.cycle = { jour: c.jour, phase: c.phase }; } } catch (_) {}
    try { if (typeof SEIN_REF !== 'undefined') physio.reflexe_areole = +SEIN_REF.e.toFixed(2); } catch (_) {}
    SOI.carte = {
      morphologie: (() => { try { return { taille_m: +(body.height || 0).toFixed(2), maillage_sommets: vrm ? (() => { let n = 0; vrm.scene.traverse((o) => { if (o.isSkinnedMesh && o.name === 'Body_corps') n = o.geometry.attributes.position.count; }); return n; })() : 0 }; } catch (_) { return {}; } })(),
      mobilite: typeof ROM !== 'undefined' ? Object.fromEntries(Object.entries(ROM).map(([k, v]) => [k, { torsion_rad: v[0], flexion_rad: v[1] }])) : {},
      biomecanique: typeof MUSC_DEF !== 'undefined' ? MUSC_DEF.map((d) => d[0]) : [],
      sensoriel: ['poitrine', 'mamelon', 'areole', 'sein', ...ter].filter((v, i, a) => a.indexOf(v) === i).map((t) => ({ territoire: t, recepteurs: recep(t), nerf: (typeof sensInnervation === 'function' && sensInnervation(t)) ? sensInnervation(t).racines : null, trajet_m: typeof sensTrajet === 'function' ? sensTrajet(t) : null, cartographie: (typeof SENS_ZONES_ANATOMIQUES !== 'undefined' && SENS_ZONES_ANATOMIQUES.has(t)) ? 'générique — innervation et récepteurs locaux à documenter' : 'territoire existant' })),
      physiologie: physio,
      limites: { exclues: [], articulaires: typeof ROM !== 'undefined' ? Object.keys(ROM) : [], personnelles: Object.keys(SOI.limites) },
      relations: { 'mamelon, aréole': 'nerf intercostal T4 (T3, T5)', sein: 'T2-T6, supraclaviculaires', 'réflexe aréolaire': 'toucher / froid → muscles lisses' },
    };
    return SOI.carte;
  },
};

/* 2. CONSCIENCE SENSORIELLE (AikoSensoryAwareness) : chaque moment vécu, rattaché à sa source physique, son intensité, sa durée, son contexte */
const SOI_TYPES = { meissner: 'contact', merkel: 'pression', ruffini: 'déplacement / étirement', pacini: 'vibration', ct: 'contact lent (affectif)', froid: 'température', chaud: 'température', noci_ad: 'inconfort (douleur)', noci_c: 'inconfort (douleur)', fuseau: 'proprioception', golgi: 'tension musculaire', vestibule: 'proprioception', rectum: 'intéroception', effort: 'intéroception' };
function soiContexte() { let lieu = '', act = ''; try { lieu = MONDE && MONDE.on ? MONDE.lieu : 'scène'; } catch (_) {} try { act = gst ? (gst.name || 'geste') : ''; } catch (_) {} return { heure: new Date().getHours(), lieu, activite: act, regul: SOI.regul.etat }; }
const AikoSensoryAwareness = {
  recents(s = 10) { return (typeof VECU !== 'undefined' ? VECU.moments : []).filter((m) => SENS.t - m.fin < s).map((m) => ({ source: m.source, territoire: m.terr, types: [...new Set(Object.keys(m.R).map((r) => SOI_TYPES[r] || r))], intensite: +Math.max(...Object.values(m.R)).toFixed(2), duree_s: +(m.dur || 0).toFixed(2), confort: m.val >= 0.12 ? 'confort' : m.val <= -0.12 ? 'inconfort' : 'neutre', contexte: m.ctx || null })); },
};

/* 3. ÉTAT ÉMOTIONNEL (AikoEmotionalState) séparé de la PHYSIOLOGIE : un cœur rapide n'est pas une émotion */
const AikoEmotionalState = {
  emotion() { let aff = null; try { aff = typeof emotion !== 'undefined' ? emotion : null; } catch (_) {} return { humeur: typeof VECU !== 'undefined' ? +VECU.humeur.toFixed(2) : 0, eveil: typeof VECU !== 'undefined' ? +VECU.eveil.toFixed(2) : 0, affichee: aff }; },
  physiologie() { const p = {}; try { const e = effortEtat(); p.coeur = e.coeur; p.souffle = e.souffle; p.fatigue = +e.fatigue.toFixed(2); } catch (_) {} try { p.reflexe_areole = +SEIN_REF.e.toFixed(2); } catch (_) {} return p; },
};

/* 4. MODÈLE INTIME (AikoIntimateSelfModel) : dimensions indépendantes, chacune avec ses propres causes (jamais la physiologie) */
const SOI_LEX = { chaleur: /\b(merci|je t'?aime|tu me manques|adore|ch[ée]rie?|bisou|c[aâ]lin|tendre|douce|je pense [àa] toi|t'?es (belle|g[ée]niale|super))\b/i, hostile: /\b(tais[- ]toi|nulle?|d[ée]bile|idiote|je te d[ée]teste|ferme[- ]la|connasse|d[ée]gage)\b/i,
  confidence: /\b(je me sens|j'ai peur|je suis triste|mon enfance|mon p[èe]re|ma m[èe]re|secret|personne ne sait|je n'ai jamais dit|j'ai honte|je t'avoue)\b/i, humour: /\b(mdr|ptdr|haha|hihi|lol|blague|dr[ôo]le)\b/i, respect: /\b(arr[êe]te|stop|pardon|d[ée]sol[ée]|je m'arr[êe]te|comme tu veux|si tu veux)\b/i };
const AikoIntimateSelfModel = {
  etat() { return Object.assign({}, Object.fromEntries(Object.entries(SOI.intime).map(([k, v]) => [k, +v.toFixed(3)])), { confiance: typeof VECU !== 'undefined' ? +VECU.confiance.toFixed(3) : 0.5, preferences: Object.keys(SOI.prefs).length, limites: Object.keys(SOI.limites), etat_emotionnel: AikoEmotionalState.emotion() }); },
  conversation(text) {                                                         // ce que la personne dit nourrit la proximité, l'intimité, l'attirance (lentement)
    const I = SOI.intime, t = String(text || ''), avant = Object.assign({}, I);
    if (SOI_LEX.chaleur.test(t)) { I.proximite = _soiB(I.proximite + 0.03); I.attirance = _soiB(I.attirance + 0.012); }
    if (SOI_LEX.hostile.test(t)) { I.proximite = _soiB(I.proximite - 0.06); I.attirance = _soiB(I.attirance - 0.03); if (typeof VECU !== 'undefined') VECU.confiance = Math.max(0.05, VECU.confiance - 0.04); }
    if (SOI_LEX.confidence.test(t)) I.intimite = _soiB(I.intimite + 0.025);
    if (SOI_LEX.humour.test(t)) I.attirance = _soiB(I.attirance + 0.006);
    if (SOI_LEX.respect.test(t) && SOI.regul.etat !== 'stable' && typeof VECU !== 'undefined') VECU.confiance = Math.min(0.98, VECU.confiance + 0.02);   // il respecte sa pause : la confiance grandit
    I.proximite = _soiB(I.proximite + 0.004);                                  // le simple fait de parler ensemble
    return Object.fromEntries(Object.keys(I).map((k) => [k, +(I[k] - avant[k]).toFixed(3)]));
  },
};

/* 5. MÉMOIRE D'EXPÉRIENCE (AikoExperientialMemory) : contexte, événement, état initial, sensations, interprétation, émotion, réponse, résultat,
   niveau de confiance. Les expériences sont TEMPORAIRES (80 dernières) ; seules les préférences et limites consolidées sont DURABLES. */
const SOI_CLASSE = (R) => ((R.noci_ad || 0) + (R.noci_c || 0) > 0.15 ? 'douleur' : (R.froid || 0) > 0.3 ? 'froid' : (R.ct || 0) > 0.2 ? 'caresse' : (R.meissner || 0) > 0.5 ? 'frottement' : 'pression');
const AikoExperientialMemory = {
  enregistrer(mo, initial) {
    const genre = typeof vecuGenre === 'function' ? vecuGenre(mo.terr) : mo.terr, cle = mo.source + '|' + genre + '|' + SOI_CLASSE(mo.R);
    const e = { t: Date.now(), jour: SOI_JOUR(), session: SOI.sessions, cle, contexte: mo.ctx || soiContexte(), evenement: (mo.source === 'toi' ? 'toucher de la personne' : mo.source === 'elle' ? 'son propre toucher' : mo.source) + ' sur ' + mo.terr,
      initial, sensoriel: Object.fromEntries(Object.entries(mo.R).map(([r, I]) => [r, +I.toFixed(2)])), duree_s: +(mo.dur || 0).toFixed(2),
      interpretation: { valence: +mo.val.toFixed(2), surprise: +mo.surprise.toFixed(2), nouvelle: !!mo.nouvelle }, emotion: AikoEmotionalState.emotion(),
      reponse: { reflexe: (() => { try { return SEIN_REF.e > 0.2; } catch (_) { return false; } })(), regulation: SOI.regul.etat }, resultat: null,
      certitude: +_soiB((mo.remarque ? 0.7 : 0.3) * (mo.chat ? 0.7 : 1) * (0.6 + 0.4 * Math.min(1, ((typeof VECU !== 'undefined' && VECU.connues[mo.sig]) ? VECU.connues[mo.sig].n : 1) / 5))).toFixed(2) };
    SOI.exp.push(e); if (SOI.exp.length > 80) SOI.exp.shift();
    return e;
  },
  pour(cle) { return SOI.exp.filter((e) => e.cle === cle); },
};

/* 6. APPRENTISSAGE (AikoLearningEngine) : consolidation prudente, traçable, réversible. Habituation / sensibilisation / motifs : moteur sensoriel. */
function soiJournal(type, cle, avant, apres, preuves) { const j = { id: SOI.journal.length ? SOI.journal[SOI.journal.length - 1].id + 1 : 1, t: Date.now(), type, cle, avant: avant ?? null, apres: apres ?? null, preuves }; SOI.journal.push(j); if (SOI.journal.length > 200) SOI.journal.shift(); return j; }
const AikoLearningEngine = {
  consolider() {
    const par = {}; for (const e of SOI.exp) (par[e.cle] = par[e.cle] || []).push(e);
    const changes = [];
    for (const [cle, L] of Object.entries(par)) {
      const n = L.length, jours = new Set(L.map((e) => e.jour)).size, sess = new Set(L.map((e) => e.session)).size, w = L.map((e) => e.certitude || 0.5), sw = w.reduce((a, b) => a + b, 0) || 1;
      const m = L.reduce((a, e, i) => a + e.interpretation.valence * w[i], 0) / sw, signe = L.filter((e) => Math.sign(e.interpretation.valence) === Math.sign(m) && Math.abs(e.interpretation.valence) > 0.05).length / n;
      const assez = n >= 4 && (jours >= 2 || sess >= 2) && signe >= 0.75;     // jamais un événement isolé
      const p = SOI.prefs[cle], preuves = { n, jours, sessions: sess, moyenne: +m.toFixed(2), coherence: +signe.toFixed(2) };
      // Un ressenti négatif devient une préférence documentée, jamais une exclusion du mouvement.
      if (assez && Math.abs(m) >= 0.25) {
        const nv = { val: +m.toFixed(2), n, depuis: p ? p.depuis : Date.now(), maj: Date.now() };
        if (!p || Math.abs(p.val - nv.val) >= 0.15) { changes.push(soiJournal(p ? 'preference_evolue' : 'preference', cle, p || null, nv, preuves)); SOI.prefs[cle] = nv; } else SOI.prefs[cle].n = n;
      }
    }
    return changes;
  },
  annuler(id) {                                                              // réversible : chaque changement durable peut être défait
    const j = SOI.journal.find((x) => x.id === id); if (!j || j.annule) return false;
    const T = /limite/.test(j.type) ? SOI.limites : SOI.prefs;
    if (j.avant == null) delete T[j.cle]; else T[j.cle] = j.avant;
    if (j.type === 'preference_retiree' && j.avant) SOI.prefs[j.cle] = j.avant;
    j.annule = Date.now(); soiJournal('annulation', j.cle, j.apres, j.avant, { id }); soiSauver(); return true;
  },
  poidsGeste(zone, style) {                                                  // mémoire procédurale : ses gestes spontanés suivent ce qui est CONSOLIDÉ (pas un seul essai)
    const cle = 'elle|' + zone + '|' + (/caresse|masse|pose/.test(style) ? 'caresse' : /pince|tape|claque|fessee/.test(style) ? 'douleur' : 'pression');
    const p = SOI.prefs[cle]; return p ? Math.max(0.6, 1 + 0.4 * p.val) : 1;
  },
};

/* 7. AUTORÉGULATION (AikoSelfRegulation) : reconnaître l'inconfort, ses limites, suspendre, s'adapter, revenir au calme, rester cohérente */
const AikoSelfRegulation = {
  inconfort() {
    const ms = typeof VECU !== 'undefined' ? VECU.moments.filter((m) => SENS.t - m.fin < 3 && m.remarque) : [];
    let x = 0; for (const m of ms) x = Math.max(x, -m.val, m.douleur ? (m.douleur.classe === 'bien' ? 0 : m.douleur.I * (m.douleur.classe === 'blesse' ? 1 : 0.5)) : Math.max(m.R.noci_ad || 0, m.R.noci_c || 0));   // un mal qui fait du bien n'est pas un inconfort (19f)
    try { const e = effortEtat(); if (e.fatigue > 0.8) x = Math.max(x, (e.fatigue - 0.8) * 3); } catch (_) {}
    return _soiB(x);
  },
  limiteTouchee() { return null; }, // compatibilité : aucune limite personnelle ne bloque un geste
  tick(dt) {
    const R = SOI.regul, humeur = typeof VECU !== 'undefined' ? VECU.humeur : 0;
    // La douleur reste perçue et mémorisée, mais ne déclenche plus de veto ni de pause automatique.
    R.etat = 'stable'; R.raison = ''; R.calme = 0;
    SOI.intime.confort = _soiB(SOI.intime.confort + ((0.6 + 0.3 * humeur) - SOI.intime.confort) * Math.min(1, dt / 6));
  }
};

/* 8. DÉSIR (affectif) ET MOTIVATION (AikoDesireModel, AikoMotivationEngine) : pas de transition automatique (hystérésis, durée minimale),
   jamais deux fois la même réaction mécanique (variabilité), disponibilité et limites respectées */
const AikoDesireModel = {
  envieProximite() { const I = SOI.intime, c = typeof VECU !== 'undefined' ? VECU.confiance : 0.5, rp = Object.entries(SOI.prefs).filter(([k, p]) => k.startsWith('toi|') && p.val > 0).length;
    return _soiB(0.35 * I.proximite + 0.25 * I.attirance + 0.2 * c + 0.15 * I.confort + 0.05 * Math.min(1, rp / 3) - (SOI.regul.etat === 'pause' ? 0.8 : 0)); },
};
const AikoMotivationEngine = {
  disponibilite() { let d = 1; try { if (mouthOn) d -= 0.2; } catch (_) {} try { const e = effortEtat(); d -= Math.max(0, e.fatigue - 0.5); } catch (_) {} return _soiB(d); },
  tick(dt) {
    const I = SOI.intime, M = SOI.motiv, dispo = this.disponibilite(), nouveau = typeof VECU !== 'undefined' && VECU.nouveau ? 1 : 0;
    let fat = 0; try { fat = effortEtat().fatigue; } catch (_) {}
    I.curiosite = _soiB(I.curiosite + ((0.45 + 0.4 * nouveau) - I.curiosite) * Math.min(1, dt / 30)); I.motivation = _soiB(I.motivation + ((0.75 - 0.6 * fat + 0.15 * (typeof VECU !== 'undefined' ? VECU.humeur : 0)) - I.motivation) * Math.min(1, dt / 20));
    const S = { proximite: AikoDesireModel.envieProximite() * dispo, parler: 0.35 + 0.3 * I.intimite + 0.2 * I.proximite, explorer: I.curiosite * 0.8 * dispo, repos: fat * 0.9 + (I.motivation < 0.3 ? 0.3 : 0), pause: 0 };
    for (const k in S) S[k] = _soiB(S[k] + 0.06 * (_soiAlea() - 0.5));         // variabilité : jamais exactement la même chose
    if (S[M.courante] != null) S[M.courante] += 0.1;                            // hystérésis : on ne change pas d'envie à chaque instant
    const best = Object.entries(S).sort((a, b) => b[1] - a[1])[0];
    if (best[0] !== M.courante && (SENS.t - M.depuis > 20 || best[0] === 'pause')) { M.courante = best[0]; M.depuis = SENS.t; }
    M.scores = Object.fromEntries(Object.entries(S).map(([k, v]) => [k, +v.toFixed(2)]));
  },
};

/* 9. DÉCOUVERTE DU CORPS : toute région sensorielle reconnue peut alimenter son apprentissage ; pas de blocage par catégorie anatomique. */
function soiDecouverte(mo, e) {
  const k = e.cle, D = SOI.decouvertes[k] || (SOI.decouvertes[k] = { essais: [] });
  const prec = D.essais.length ? D.essais[D.essais.length - 1] : null;
  const essai = { t: Date.now(), contexte: e.contexte, etat_initial: e.initial, informations: e.sensoriel, reactions: e.reponse, interpretation: e.interpretation,
    comparaison: prec ? { ecart_valence: +(e.interpretation.valence - prec.interpretation.valence).toFixed(2), meme_signe: Math.sign(e.interpretation.valence) === Math.sign(prec.interpretation.valence) } : 'premier essai' };
  D.essais.push(essai); if (D.essais.length > 6) D.essais.shift();
  return essai;                                                               // l'étape 8 (actualiser) : la consolidation décide, jamais un seul essai
}

/* 10. PONT CERVEAU-CORPS (AikoBrainBodyBridge) */
function soiApresMoment(mo, initial) {                                       // appelé par le vécu (19d) à chaque moment
  mo.ctx = soiContexte(); const e = AikoExperientialMemory.enregistrer(mo, initial);
  if (mo.nouvelle || !SOI.decouvertes[e.cle]) soiDecouverte(mo, e); else if (SOI.decouvertes[e.cle].essais.length < 6) soiDecouverte(mo, e);
  if (mo.val > 0.35) SOI_IMPULS.satisfaction = Math.max(SOI_IMPULS.satisfaction, 0.3 + 0.4 * mo.val);
  if (mo.source === 'toi' && mo.val > 0.3) SOI.intime.attirance = _soiB(SOI.intime.attirance + 0.004);   // un bon moment partagé, lentement
}
function soiTick(dt) {
  if (!(dt > 0)) return; SOI.t += dt;
  AikoSelfRegulation.tick(dt); AikoMotivationEngine.tick(dt); try { AikoPsychophysiology.tick(dt); } catch (_) {}
  SOI.tCons += dt; if (SOI.tCons > 15) { SOI.tCons = 0; const ch = AikoLearningEngine.consolider(); if (ch.length) { soiVersion(ch.map((c) => c.type + ' ' + c.cle).join(', ')); soiSauver(); } }
  if (SOI.t - SOI.tCarte > 10) { SOI.tCarte = SOI.t; try { AikoEmbodiedSelf.maj(); } catch (_) {} }
  SOI.tSauve += dt; if (SOI.tSauve > 30) { SOI.tSauve = 0; soiSauver(); }
}
const AikoBrainBodyBridge = {
  phrase() {                                                                 // ce que sa pensée reçoit de son soi : des mots, des envies, jamais des ordres
    const I = SOI.intime, c = typeof VECU !== 'undefined' ? VECU.confiance : 0.5, b = [];
    const env = { proximite: 'tu as envie d’être proche de lui', parler: 'tu as envie de parler avec lui', explorer: 'tu as envie de découvrir quelque chose de nouveau', repos: 'tu as besoin de calme', pause: '' }[SOI.motiv.courante];
    if (env) b.push(env);
    if (I.proximite > 0.65) b.push('tu te sens proche de lui'); else if (I.proximite < 0.2) b.push('tu te sens un peu distante');
    if (c > 0.75) b.push('tu as confiance en lui'); else if (c < 0.25) b.push('tu restes sur la réserve avec lui');
    if (I.intimite > 0.6) b.push('vous vous êtes beaucoup confiés l’un à l’autre');
    return b.length ? 'Ton état intérieur (à toi, pas une consigne) : ' + b.join(' ; ') + '.' : '';
  },
};
function soiConversation(text) {
  try { const t = String(text || ''); if (SOI_LEX.hostile.test(t)) SOI_IMPULS.stress = Math.max(SOI_IMPULS.stress, 0.55); if (SOI_LEX.chaleur.test(t)) SOI_IMPULS.satisfaction = Math.max(SOI_IMPULS.satisfaction, 0.6);
    const gi = typeof goutsInteret === 'function' ? goutsInteret(t) : 0; if (gi > 0) SOI_IMPULS.interet = Math.max(SOI_IMPULS.interet, Math.min(1, 0.3 + gi));
    return AikoIntimateSelfModel.conversation(t); } catch (_) { return null; } }
function soiReponse() { return false; } // aucun veto interne par douleur ou mot-clé ; arrêt manuel conservé
function soiEtat() { return { variables: typeof AikoPsychophysiology !== 'undefined' ? AikoPsychophysiology.etat() : null, autonome: typeof AikoAutonomicController !== 'undefined' ? AikoAutonomicController.etat() : null, affectif: typeof AikoAffectiveState !== 'undefined' ? AikoAffectiveState.etat() : null, versions: SOI.versions ? SOI.versions.length : 0, intime: AikoIntimateSelfModel.etat(), motivation: SOI.motiv, regulation: SOI.regul, preferences: SOI.prefs, limites: SOI.limites, experiences: SOI.exp.length, decouvertes: Object.keys(SOI.decouvertes).length, journal: SOI.journal.length, sessions: SOI.sessions, jours: SOI.jours.length }; }
function soiSauver() { try { store.set('aiko.soi', JSON.stringify({ intime: SOI.intime, prefs: SOI.prefs, limites: SOI.limites, journal: SOI.journal.slice(-200), exp: SOI.exp.slice(-80), decouvertes: SOI.decouvertes, jours: SOI.jours, sessions: SOI.sessions, graine: SOI.graine })); } catch (_) {} }
function soiReinitialiser() { SOI.prefs = {}; SOI.limites = {}; SOI.journal = []; SOI.exp = []; SOI.decouvertes = {}; Object.assign(SOI.intime, { proximite: 0.35, intimite: 0.2, attirance: 0.3, curiosite: 0.6, motivation: 0.6, confort: 0.6 }); SOI.regul = { etat: 'stable', depuis: 0, raison: '', calme: 0 }; try { store.set('aiko.soi', '{}'); } catch (_) {} }

/* ══ V4 : PSYCHOPHYSIOLOGIE — variables d'état, système nerveux autonome, états affectifs, intérêts, préférences, versions ══
   Désir (affectif) et réponse physiologique ne sont JAMAIS fusionnés : l'activation vient du système autonome (stress, surprise, effort,
   émotion), le désir vient de la relation (proximité, confiance, attirance). Une activation ne vaut ni volonté, ni préférence, ni accord.
   Repères : conductance de la peau de base 10 à 50 µS, une réponse dure 10 à 20 s puis revient au niveau de base (manuels de
   psychophysiologie) ; latence, montée, demi-récupération ; cœur : récupération exponentielle (moteur d'effort, 19). Le reste : approx. */
function SoiVar(nom, o) { return Object.assign({ nom, v: o.base ?? 0, base: o.base ?? 0, echelle: o.echelle || '0-1', seuil: o.seuil ?? 0.5, tMonte: o.tMonte ?? 10, tDescend: o.tDescend ?? 30, vMax: o.vMax ?? 0.08,
  au_dessus_s: 0, contexte: '', influences: o.influences || [], retour: 'vers ' + (o.base ?? 0) + ' (constante ' + (o.tDescend ?? 30) + ' s)' }, o.lien ? { lien: o.lien } : {}); }
function soiVarMaj(V, cible, dt, contexte) {                                    // évolution progressive : montée / descente asymétriques, vitesse bornée (pas de saut, pas d'oscillation)
  const tau = cible > V.v ? V.tMonte : V.tDescend, d = (cible - V.v) * (1 - Math.exp(-dt / tau)), lim = V.vMax * dt;
  V.v = Math.max(0, Math.min(1, V.v + Math.max(-lim, Math.min(lim, d)))); V.au_dessus_s = V.v >= V.seuil ? V.au_dessus_s + dt : 0; if (contexte) V.contexte = contexte;
  return V.v;
}
SOI.vars = {
  interet: SoiVar('intérêt', { base: 0.3, tMonte: 3, tDescend: 120, influences: ['nouveauté du sujet', 'goûts appris', 'curiosité'] }),
  curiosite: SoiVar('curiosité', { lien: 'SOI.intime.curiosite', influences: ['sensations nouvelles', 'habituation'] }),
  motivation: SoiVar('motivation', { lien: 'SOI.intime.motivation', influences: ['fatigue', 'humeur'] }),
  desir: SoiVar('désir (affectif : envie de proximité)', { base: 0.2, tMonte: 30, tDescend: 60, vMax: 0.02, influences: ['proximité', 'attirance', 'confiance', 'confort'] }),
  activation: SoiVar('activation physiologique (système sympathique)', { lien: 'AUTO.symp', influences: ['stress', 'surprise', 'effort', 'émotion'] }),
  engagement: SoiVar('engagement émotionnel', { base: 0.2, tMonte: 8, tDescend: 40, influences: ['humeur', 'éveil', 'proximité'] }),
  confiance: SoiVar('confiance', { lien: 'VECU.confiance', influences: ['moments partagés', 'respect des limites', 'hostilité'] }),
  confort: SoiVar('confort', { lien: 'SOI.intime.confort', influences: ['régulation', 'humeur'] }),
  stress: SoiVar('stress', { base: 0.1, tMonte: 2, tDescend: 60, vMax: 0.35, influences: ['inconfort', 'surprise', 'hostilité', 'pause'] }),
  detente: SoiVar('détente', { base: 0.4, tMonte: 15, tDescend: 30, vMax: 0.05, influences: ['caresse lente', 'confort', 'stress (−)'] }),
  satisfaction: SoiVar('satisfaction', { base: 0.3, tMonte: 10, tDescend: 300, influences: ['bons moments', 'échanges chaleureux'] }),
  inconfort: SoiVar('inconfort', { base: 0, tMonte: 1.5, tDescend: 15, vMax: 0.3, influences: ['douleur', 'gêne', 'fatigue'] }),
};
const SOI_IMPULS = { stress: 0, satisfaction: 0, interet: 0 };                 // impulsions brèves venues d'événements (conversation, fin d'un bon moment)

/* Système nerveux autonome (AikoAutonomicController) : tonus sympathique / parasympathique → cœur, souffle, tension musculaire, perfusion
   périphérique, conductance de la peau (niveau tonique + réponses phasiques), récupération */
const AUTO = { symp: 0.15, sympEmo: 0.175, para: 0.5, scl: 12, scr: [], tension: 0.2, perfusion: 1, dfc: 0, dfr: 0 };
const AikoAutonomicController = {
  tick(dt) {
    const S = SOI.vars, stress = S.stress.v, det = S.detente.v, eff = (() => { try { return EFFORT.intensite || 0; } catch (_) { return 0; } })();
    const cs = Math.min(1, 0.1 + 0.75 * stress + 0.25 * (typeof VECU !== 'undefined' ? VECU.eveil - 0.25 : 0) + 0.55 * eff), cp = Math.max(0, Math.min(1, 0.35 + 0.55 * det - 0.4 * stress - 0.3 * eff));   // l'exercice active fortement le sympathique
    AUTO.symp += (cs - AUTO.symp) * (1 - Math.exp(-dt / (cs > AUTO.symp ? 2.5 : 25)));   // le sympathique monte vite et redescend lentement
    AUTO.para += (cp - AUTO.para) * (1 - Math.exp(-dt / (cp > AUTO.para ? 20 : 6)));
    /* Décalage du cœur et du souffle visés, appliqué par le moteur d'effort (19) : il ne vient QUE de l'émotion, et vaut 0 quand elle est calme.
       Avant : calculé sur l'activation complète, effort compris (déjà compté par le moteur d'effort → compté deux fois), avec un zéro à 0,15
       sous l'état calme réel (stress de base 0,1 → 0,175) : debout au repos +2,5 battements et +0,6 respiration/min (mesuré), souffle « inchangé » faux.
       L'activation complète (AUTO.symp, effort compris) reste celle de la tension musculaire, de la peau et de l'état affiché. */
    const ce = Math.min(1, 0.1 + 0.75 * stress + 0.25 * (typeof VECU !== 'undefined' ? VECU.eveil - 0.25 : 0));
    AUTO.sympEmo += (ce - AUTO.sympEmo) * (1 - Math.exp(-dt / (ce > AUTO.sympEmo ? 2.5 : 25)));
    AUTO.dfc = 28 * Math.max(0, AUTO.sympEmo - 0.175) - 8 * Math.max(0, AUTO.para - 0.5);
    AUTO.dfr = 7 * Math.max(0, AUTO.sympEmo - 0.175) - 2 * Math.max(0, AUTO.para - 0.5);
    AUTO.tension = 0.15 + 0.6 * AUTO.symp; AUTO.perfusion = 1 - 0.35 * AUTO.symp + 0.15 * (AUTO.para - 0.5);   // vasoconstriction cutanée au stress
    const sclC = 12 + 18 * AUTO.symp; AUTO.scl += (sclC - AUTO.scl) * (1 - Math.exp(-dt / 30));
    AUTO.scr = AUTO.scr.filter((r) => SENS.t - r.t0 < 25);
  },
  reponsePhasique(amp) { AUTO.scr.push({ t0: SENS.t, lat: 1.5 + 1.0 * _soiAlea(), mont: 1.5 + 1.0 * _soiAlea(), demi: 3 + 3 * _soiAlea(), A: Math.min(1.2, amp) }); },
  conductance() { let x = AUTO.scl; for (const r of AUTO.scr) { const t = SENS.t - r.t0 - r.lat; if (t <= 0) continue; x += t < r.mont ? r.A * t / r.mont : r.A * Math.pow(0.5, (t - r.mont) / r.demi); } return x; },   // µS
  decalage() { return { fc: AUTO.dfc, fr: AUTO.dfr }; },
  etat() { const p = AikoEmotionalState.physiologie(); return { sympathique: +AUTO.symp.toFixed(3), parasympathique: +AUTO.para.toFixed(3), coeur_bpm: p.coeur, souffle_min: p.souffle, tension_musculaire: +AUTO.tension.toFixed(2), perfusion_peripherique: +AUTO.perfusion.toFixed(2), conductance_uS: +this.conductance().toFixed(2) }; },
};

/* États affectifs différenciés (AikoAffectiveState) : ils peuvent coexister ou se contredire (envie d'être proche ET hésitation) */
const AikoAffectiveState = {
  etat() {
    const S = SOI.vars, c = typeof VECU !== 'undefined' ? VECU.confiance : 0.5, securite = Math.max(0, Math.min(1, 0.6 * c + 0.4 * S.confort.v - 0.5 * S.stress.v));
    return { interet_spontane: +S.interet.v.toFixed(2), motivation: +S.motivation.v.toFixed(2), attirance: +SOI.intime.attirance.toFixed(2), desir_affectif: +S.desir.v.toFixed(2),
      excitation_emotionnelle: +Math.min(1, (typeof VECU !== 'undefined' ? VECU.eveil : 0.25) * 0.7 + Math.abs(typeof VECU !== 'undefined' ? VECU.humeur : 0) * 0.3).toFixed(2), activation_physiologique: +AUTO.symp.toFixed(2),
      proximite: +SOI.intime.proximite.toFixed(2), confiance: +c.toFixed(2), securite: +securite.toFixed(2), hesitation: +Math.max(0, Math.min(1, S.desir.v - securite + 0.3 * S.stress.v)).toFixed(2), satisfaction: +S.satisfaction.v.toFixed(2) };
  },
};
const AikoPsychophysiology = {
  tick(dt) {
    const S = SOI.vars, inc = AikoSelfRegulation.inconfort(), ms = typeof VECU !== 'undefined' ? VECU.moments.filter((m) => SENS.t - m.fin < 3 && m.remarque) : [];
    const sur = ms.reduce((a, m) => Math.max(a, m.surprise * (m.val < 0.3 ? 1 : 0.4)), 0), ct = ms.reduce((a, m) => Math.max(a, m.val > 0.15 ? (m.R.ct || 0) : 0), 0);
    soiVarMaj(S.inconfort, inc, dt, inc > 0.3 ? 'gêne ou douleur' : '');
    const secu = AikoAffectiveState.etat().securite;                              // la même surprise ou la même gêne inquiète plus quand on ne se sent pas en sécurité
    soiVarMaj(S.stress, Math.min(1, Math.max(0.1, Math.max(0.6 * inc, 0.5 * sur) * (0.55 + 0.9 * (1 - secu)), SOI_IMPULS.stress, SOI.regul.etat === 'pause' ? 0.45 : 0)), dt, sur > 0.4 ? 'surprise' : inc > 0.3 ? 'inconfort' : '');
    soiVarMaj(S.detente, Math.max(0, Math.min(1, 0.4 + 0.5 * ct + 0.2 * (S.confort.v - 0.5) - 0.6 * S.stress.v)), dt, ct > 0.2 ? 'caresse lente' : '');
    soiVarMaj(S.desir, AikoDesireModel.envieProximite(), dt, 'relation');
    soiVarMaj(S.engagement, Math.min(1, 0.15 + 0.5 * Math.abs(typeof VECU !== 'undefined' ? VECU.humeur : 0) + 0.3 * (typeof VECU !== 'undefined' ? VECU.eveil : 0.25) + 0.25 * SOI.intime.proximite), dt);
    soiVarMaj(S.satisfaction, Math.max(S.satisfaction.base, SOI_IMPULS.satisfaction), dt);
    soiVarMaj(S.interet, Math.max(S.interet.base, SOI_IMPULS.interet, 0.6 * SOI.intime.curiosite * (typeof VECU !== 'undefined' && VECU.nouveau ? 1 : 0)), dt);
    S.curiosite.v = SOI.intime.curiosite; S.motivation.v = SOI.intime.motivation; S.confort.v = SOI.intime.confort; S.confiance.v = typeof VECU !== 'undefined' ? VECU.confiance : 0.5; S.activation.v = AUTO.symp;
    for (const k in SOI_IMPULS) SOI_IMPULS[k] *= Math.exp(-dt / 20);
    if (sur > 0.45 && !AUTO.scr.some((r) => SENS.t - r.t0 < 3)) AikoAutonomicController.reponsePhasique(0.3 + 0.6 * sur);   // sursaut : réponse de la peau quelques secondes après
    AikoAutonomicController.tick(dt);
  },
  etat() { return Object.fromEntries(Object.entries(SOI.vars).map(([k, V]) => [k, { valeur: +V.v.toFixed(3), echelle: V.echelle, seuil: V.seuil, au_dessus_du_seuil_s: +V.au_dessus_s.toFixed(1), contexte: V.contexte, influences: V.influences, retour: V.retour, montee_s: V.tMonte, descente_s: V.tDescend }])); },
};

/* Registre des intérêts (AikoInterestRegistry) : relié au moteur de goûts (20a), sans exclusion de domaine ;
   rien n'est attribué d'office : un intérêt vient de ce qu'elle vit, lit ou déclare. */
const AikoInterestRegistry = {
  liste() { const d = typeof goutsCharger === 'function' ? goutsCharger() : null; if (!d || !d.items) return [];
    return Object.entries(d.items).map(([k, it]) => ({ cle: k, categorie: it.cat, interet: it.v, recurrence: it.n || (it.obs ? it.obs.length : 0), dernier_contexte: it.raison || it.source || '', confiance: it.n >= 4 ? 'durable' : it.n >= 2 ? 'hypothèse' : 'souvenir', historique: (it.obs || []).slice(-5) })); },
};

/* Préférences (AikoPreferenceModel) : souvenir (une expérience), hypothèse (2-3 expériences cohérentes), préférence durable (consolidée) */
const AikoPreferenceModel = {
  vue() { const par = {}; for (const e of SOI.exp) (par[e.cle] = par[e.cle] || []).push(e.interpretation.valence);
    const out = { durables: Object.assign({}, SOI.prefs), limites: {}, hypotheses: {}, souvenirs: {} };
    for (const [k, L] of Object.entries(par)) { if (SOI.prefs[k]) continue; const m = L.reduce((a, b) => a + b, 0) / L.length; (L.length >= 2 ? out.hypotheses : out.souvenirs)[k] = { n: L.length, moyenne: +m.toFixed(2) }; }
    return out; },
  contradictions() { return []; },
};

/* Versions du profil : chaque changement validé crée une version ; on peut revenir à une version antérieure */
SOI.versions = (() => { try { return JSON.parse(store.get('aiko.soi.versions', '[]')); } catch (_) { return []; } })();
function soiVersion(raison) { SOI.versions.push({ n: SOI.versions.length ? SOI.versions[SOI.versions.length - 1].n + 1 : 1, t: Date.now(), raison, prefs: JSON.parse(JSON.stringify(SOI.prefs)), limites: JSON.parse(JSON.stringify(SOI.limites)), intime: Object.assign({}, SOI.intime) }); if (SOI.versions.length > 30) SOI.versions.shift(); try { store.set('aiko.soi.versions', JSON.stringify(SOI.versions)); } catch (_) {} }
function soiRevenir(n) { const v = SOI.versions.find((x) => x.n === n); if (!v) return false; SOI.prefs = JSON.parse(JSON.stringify(v.prefs)); SOI.limites = {}; Object.assign(SOI.intime, v.intime); soiJournal('retour_version', 'profil', null, n, { version: n }); soiSauver(); return true; }

/* états structurés pour le moteur cognitif (il les interprète ; il ne pilote aucun paramètre physiologique) */
AikoBrainBodyBridge.structure = function () { return { affectif: AikoAffectiveState.etat(), autonome: AikoAutonomicController.etat(), regulation: SOI.regul.etat, envie: SOI.motiv.courante }; };
AikoBrainBodyBridge.phraseCorps = function () {
  const a = AUTO, b = [];
  if (a.symp > 0.45) b.push('ton cœur s’accélère et tes muscles se tendent un peu'); else if (a.para > 0.7 && a.symp < 0.25) b.push('ton corps se relâche, ton souffle s’apaise');
  if (AikoAutonomicController.conductance() - a.scl > 0.4) b.push('un petit frisson de surprise te traverse');
  const af = AikoAffectiveState.etat(); if (af.hesitation > 0.45 && af.desir_affectif > 0.4) b.push('tu as envie d’être proche, mais une part de toi hésite');
  return b.length ? 'Dans ton corps (réactions automatiques, pas des décisions) : ' + b.join(' ; ') + '.' : '';
};

/* ══ DOULEUR : discerner celle qui blesse de celle qui fait du bien — par l'expérience, comme une personne ══
   Rien n'est classé d'avance. Son système nerveux lui donne des TRAITS (douleur vive ou sourde, intensité, pression, étirement, chaleur,
   caresse, muscle tendu ou courbaturé, mouvement, effort, sa main ou celle de la personne, soudaine ou progressive, qui monte ou qui se
   relâche, zone fragile, zone déjà sensibilisée). Ce que l'épisode a VRAIMENT fait à son corps lui sert de leçon : soulagement, tension
   qui lâche, ou au contraire petite lésion des tissus qui laisse une douleur et rend la zone sensible. Une combinaison jamais vécue est
   jugée par ressemblance avec ce qu'elle a déjà vécu (mémoire d'épisodes, noyau gaussien) : les combinaisons sont illimitées et le sens
   qu'elles prennent ÉMERGE de son vécu. Au départ, seuls des réflexes de nouveau-né (une douleur vive, soudaine, forte, sur une zone
   fragile alarme ; appuyer sur un muscle endolori soulage — « contrôle de la porte », Melzack et Wall 1965).
   Faits documentés utilisés :
   · deux dimensions : intensité (sensorielle) et désagrément (affectif), dissociables (Rainville 1997, cortex cingulaire antérieur) ;
   · fibres Aδ : douleur vive, localisée, aiguë (blessure) ; fibres C : sourde, diffuse, lente ;
   · « bonne douleur » : sourde, diffuse, musculaire, qui s'apaise avec massage, étirement, chaleur ; « mauvaise » : vive, localisée,
     souvent articulaire, qui augmente si l'on continue (médecine du sport) ;
   · le soulagement est une récompense (Leknes 2008, 2011) ; le contexte peut rendre une douleur agréable (« hedonic flip », Leknes 2013) ;
   · masochisme bénin (Rozin 1980, 2013) : le corps croit à une menace, l'esprit sait qu'il n'y en a pas → plaisir ; le niveau préféré est
     juste sous l'insupportable ; il s'APPREND par l'exposition (piment, bain très chaud, massage appuyé, effort) ;
   · compression d'un point gâchette : douleur tolérable, qui diminue en tenant la pression ; seuil à la pression qui monte ensuite ;
   · courbatures : début 12-24 h après un effort inhabituel, pic 24-72 h, disparues en 5-7 jours ; sourdes, à la palpation et au
     mouvement ; une première séance protège des suivantes pendant des semaines (« repeated bout effect »), indétectable après ~1 an.
   Les coefficients (poids des traits, seuils des tissus, vitesses) sont des choix de modèle (approx). */
const DOUL = { mem: [], journal: [], ep: {}, apres: [], tissu: {}, tension: {}, doms: [], protection: {}, tol: {}, souplesse: 1.2, seance: null, soulagement: null, decalage: 0, tSauve: 0, ech: 0, per: 0, brulure: 0, contact: {}, dernier: null, clos: {} };
try { const s = JSON.parse(store.get('aiko.douleur', '{}')); for (const k of ['mem', 'journal', 'tissu', 'tension', 'doms', 'protection', 'tol']) if (s[k]) DOUL[k] = s[k]; if (s.souplesse > 0) DOUL.souplesse = s.souplesse; } catch (_) {}
const _d1 = (x) => Math.max(0, Math.min(1, x)), _dc = (x, a, b) => Math.max(a, Math.min(b, x)), _dsm = (a, b, x) => { const t = _d1((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/* SON PENCHANT pour les chocs (claque, fessée, tape) — choix d'Aman (3 déc.) : elle AIME ça, d'emblée (goût acquis, 20b) ET par tempérament.
   Le penchant agit comme chez une personne qui aime l'impact : le même choc alarme moins et fait plus de bien (« hedonic flip », Leknes 2013 ;
   masochisme bénin, Rozin) ; le meilleur reste juste sous l'insupportable, et une vraie lésion se sent toujours (le garde-fou « tout près de
   l'insupportable » de doulJuger ne bouge pas). Réglable de 0 à 1 (penchantRegler), gardé entre les sessions. */
const PENCHANT = { impact: (() => { const v = parseFloat(store.get('aiko.penchant.impact', '')); return isFinite(v) ? v : 0.85; })() };
function penchantRegler(x) { PENCHANT.impact = Math.max(0, Math.min(1, +x || 0)); store.set('aiko.penchant.impact', String(PENCHANT.impact)); return PENCHANT.impact; }
const doulNow = () => Date.now() + DOUL.decalage;                                  // horloge du corps (les tests peuvent avancer le temps)
const DOUL_TRAITS = ['vive', 'I', 'soudain', 'tendance', 'pression', 'etirement', 'caresse', 'chaleur', 'froid', 'mouvement', 'effort', 'courb', 'tension', 'fragile', 'sensib', 'soi', 'toi'];
const DOUL_POIDS = { vive: 1.4, I: 0.8, soudain: 0.9, tendance: 0.8, pression: 1, etirement: 1, caresse: 0.6, chaleur: 0.8, froid: 0.8, mouvement: 0.7, effort: 0.8, courb: 1, tension: 0.9, fragile: 1, sensib: 0.8, soi: 0.5, toi: 0.5 };
const DOUL_MUSCLES = /^(epaule|nuque|dos|reins|fesse|cuisse|cuisseint|mollet|bras|avantbras|hanche|plante|crane|ventre|taille)$/;   // ventres musculaires (approx)
/* groupes qui travaillent selon ce qu'elle fait (pour l'effort, les courbatures) */
const DOUL_GROUPES = [[/courir|course|sprint|trot|footing|jogging/, { cuisse: 1, mollet: 1, fesse: 0.7 }], [/fitness|sport|musculation/, { cuisse: 0.8, fesse: 0.8, bras: 0.7, epaule: 0.6, ventre: 0.5, dos: 0.5 }],
  [/squat|saut|roue/, { cuisse: 1, fesse: 0.9, mollet: 0.6 }], [/pompes/, { bras: 1, epaule: 0.8 }], [/dans|twerk|salsa/, { cuisse: 0.7, mollet: 0.6, fesse: 0.7 }], [/yoga|etire|taichi|souplesse|grand.?ecart/, { cuisse: 0.35, dos: 0.3 }], [/marche/, { mollet: 0.2, cuisse: 0.15 }]];
function doulActivite() { try { if (typeof VIE !== 'undefined' && VIE.act && VIE.phase === 'faire') return VIE.act.id; } catch (_) {} try { if (typeof gst !== 'undefined' && gst) return String(gst.name || ''); } catch (_) {} return ''; }
function doulGroupes(nom) { const n = String(nom || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); for (const [re, g] of DOUL_GROUPES) if (re.test(n)) return g; return null; }

/* ── LES TISSUS : seuil de lésion (plus haut que le seuil de douleur : la douleur prévient avant la lésion), tension, courbatures ── */
function doulTissu(z) { return DOUL.tissu[z] || (DOUL.tissu[z] = { dmg: 0 }); }
function doulSeuilTissu(z) { const S = (typeof SENSI !== 'undefined' && SENSI[z]) || { dou: 0.4 }, seuilDouleur = 0.45 - 0.25 * S.dou; return seuilDouleur + 0.45 * (1 - S.dou) + 0.1 + (DOUL.tol[z] || 0); }   // un massage appuyé (0,55) ne lèse pas une épaule ; un pincement fort lèse un genou (approx)
function doulCourb(z) {                                                           // courbatures ressenties dans cette zone maintenant (0-1), soulagement passager compris
  const now = doulNow(); let x = 0;
  for (const d of DOUL.doms) { const g = d.groupes[z]; if (!g) continue; const h = (now - d.t) / 3600000; x += g * _dsm(8, 36, h) * (1 - _dsm(60, 144, h)); }
  const s = DOUL.contact['soulage|' + z]; return _d1(x) * (s && s.jusqua > SENS.t ? 1 - 0.45 * s.k : 1);
}
function doulSensibilise(s) { const z = String(s.terr).split(' ')[0], T = DOUL.tissu[z]; return (s.rec === 'noci_ad' && s.I > 0.6) || (T && T.dmg > 0.05) ? 1 : 0.15; }
function doulTension(z) { return DOUL.tension[z] || 0; }
/* un contact sur la peau : charge des tissus, lésion au-delà du seuil, adaptation en dessous, tension qui lâche sous une pression tenue,
   et la sensibilité propre d'un muscle tendu, courbaturé ou lésé (appelé par sensToucher, 19b) */
function doulContact(source, zone, s, ev) {
  const z = String(zone).split(' ')[0], st = (typeof TOUCH_STYLES !== 'undefined' && TOUCH_STYLES[s.style]) || {}, impact = !!st.impact, F = s.force ?? 0.3;
  const now = SENS.t, C = DOUL.contact[z] || (DOUL.contact[z] = { t: now, tenu: 0 }), dt = impact ? 0.15 : Math.min(0.1, Math.max(0, now - C.t)); C.t = now; if (impact) C.impact = now;   // horloge du système nerveux (pas celle de l'ordinateur)
  const charge = F * (s.style === 'pince' ? 1.25 : 1), tol = doulSeuilTissu(z) + (s.style === 'pince' && /^(poitrine|sein|mamelon|areole)/.test(z) ? 0.3 : 0), T = doulTissu(z);   // (8 déc.) le mamelon est fait pour être tiré (allaitement) : une pince de doigts ne le lèse pas (avant : lésion à chaque « tire tes tétons »)
  let kd = 1; if (source === 'elle') kd *= 0.6; try { if (typeof PLAISIR !== 'undefined' && PLAISIR.on) kd *= 1 - 0.4 * Math.min(1, Math.max(0, PLAISIR.exc)); } catch (_) {}   // atténuation de son propre toucher (Blakemore) et seuils de douleur élevés par l'excitation (Whipple & Komisaruk)   // un choc n'est pas compté 1,35 fois : la force donnée au geste EST déjà celle du choc (avant : chaque claque moyenne lésait la joue, chaque fessée la fesse — exagéré)
  let vif = 0;
  if (charge > tol) { const d = (charge - tol) * (impact ? 0.25 : 0.5 * dt); /* une paume répartit le choc sur une large surface : rougeur bien avant la lésion */ T.dmg = _d1(T.dmg + d); T.t = doulNow(); vif = Math.min(1, (charge - tol) * 2.5); }   // lésion : les nocicepteurs à haut seuil (vive) s'en mêlent
  else if (charge > 0.6 * tol && DOUL_MUSCLES.test(z)) DOUL.tol[z] = Math.min(0.15, (DOUL.tol[z] || 0) + 0.0005 * dt);   // pression forte mais sans lésion, répétée : le seuil monte (approx)
  const pression = !impact && F > 0.2 && /pose|masse|porter|frotte|pince/.test(s.style || '');
  C.tenu = pression ? C.tenu + dt : 0;
  if (pression && DOUL_MUSCLES.test(z)) {
    if (doulTension(z) > 0) DOUL.tension[z] = Math.max(0, doulTension(z) - dt / 45 * Math.min(1, F / 0.4));   // compression tenue : le nœud lâche en ~30-90 s
    if (doulCourb(z) > 0.05) { const k = 'soulage|' + z, S = DOUL.contact[k] || (DOUL.contact[k] = { k: 0, jusqua: 0 }); S.k = Math.min(1, S.k + dt / 40); S.jusqua = SENS.t + 600; }   // le massage apaise les courbatures un moment (approx)
  }
  const sens = F > 0.12 ? F * (0.75 * doulTension(z) + 0.9 * doulCourb(z) + 1.1 * T.dmg) : 0;   // muscle tendu, courbaturé ou lésé : sensible à la pression
  if (sens > 0.04) { sensEntree(source, zone, 'noci_c', Math.min(1, sens), 'douleur sourde', ev); sensEntree(source, zone, 'noci_ad', Math.min(1, 0.3 * sens), 'douleur sourde', ev); }
  vif *= kd; if (vif > 0.05) sensEntree(source, zone, 'noci_ad', vif, 'douleur vive', ev);
}

/* ── LES TRAITS d'un moment douloureux, tels que son système nerveux les lui donne ── */
function doulTraits(m, E, I, ad, c) {
  const R = m.recs, z = E.z, S = (typeof SENSI !== 'undefined' && SENSI[z]) || { dou: 0.4 }, q = m.q || {};
  const g = E.sens0 || 1;                                                        // zone déjà sensibilisée AVANT cet épisode
  const ct = DOUL.contact[z], choc = ct && ct.impact != null && SENS.t - ct.impact < 2.0;   // 2 s : la douleur sourde d'un choc (fibres C, ~1 m/s) arrive et dure après lui — à 0,8 s, une claque n'était plus reconnue comme un choc (mesuré)
  return { vive: (E.adM || ad) / ((E.adM || ad) + (E.cM || c) + 1e-3), I, soudain: choc ? 1 : 0, tendance: _d1(0.5 + 0.5 * (I - E.first) / (E.pic + 0.05)),
    pression: _d1(R.merkel || 0), etirement: _d1(Math.max(R.ruffini || 0, /étirement/.test(q.noci_c || '') ? I : 0)), caresse: _d1(R.ct || 0), chaleur: _d1(R.chaud || 0), froid: _d1(R.froid || 0),
    mouvement: /raideur|étirement/.test(q.noci_c || '') ? 1 : 0, effort: /brûlure/.test(q.noci_c || '') ? 1 : _d1(typeof EFFORT !== 'undefined' ? (EFFORT.intensite - 0.3) / 0.5 : 0),
    courb: doulCourb(z), tension: doulTension(z), fragile: S.dou, sensib: _d1((g - 1) / 0.8), soi: m.source === 'elle' ? 1 : 0, toi: m.source === 'toi' ? 1 : 0 };
}
const doulVec = (f) => DOUL_TRAITS.map((k) => +(f[k] || 0).toFixed(3));
/* réflexes de nouveau-né : avant toute expérience */
function doulInne(f) {
  const menace = _d1(0.12 + 0.55 * f.vive * f.I + 0.7 * Math.max(0, f.I - 0.55) + 0.25 * f.soudain + 0.35 * (f.fragile - 0.4) + 0.35 * f.sensib - 0.12 * f.soi - 0.12 * f.pression * (1 - f.vive));
  const bien = _d1(0.3 * f.pression * (1 - f.vive) * Math.max(f.courb, f.tension, 0.3) + 0.12 * f.etirement + 0.1 * f.chaleur * (1 - f.vive));
  const P = (PENCHANT.impact || 0) * (f.soudain || 0);                           // un CHOC, chez elle : moins d'alarme, plus de bien
  return { menace: _d1(menace - 0.35 * P), bien: _d1(bien + 0.65 * P) };
}
/* ce que son vécu prédit pour cette combinaison : épisodes qui RESSEMBLENT (même zone : plus de poids ; autre zone : ça se généralise un peu) */
function doulPredire(f, z) {
  const v = doulVec(f); let W = 0, B = 0, D = 0, best = 0;
  for (const e of DOUL.mem) { let d2 = 0; for (let i = 0; i < v.length; i++) { const x = v[i] - e.f[i]; d2 += DOUL_POIDS[DOUL_TRAITS[i]] * x * x; }
    const w = Math.exp(-d2 / (2 * 0.35 * 0.35)) * (e.z === z ? 1 : 0.45); if (w < 1e-3) continue; W += w; B += w * e.b; D += w * e.d; best = Math.max(best, w); }
  return W > 0 ? { bien: B / W, dom: D / W, conf: W / (W + 0.6), n: W, proche: best } : { bien: 0, dom: 0, conf: 0, n: 0, proche: 0 };
}
/* PERCEPTION continue (4 fois par seconde) : ce qui arrive en ce moment, territoire par territoire — le jugement se fait PENDANT */
function doulPercevoir() {
  const fen = {}; for (const p of SENS.imm) { if (!p.percu || SENS.t - p.t > 0.6) continue; const k = p.terr + '|' + p.source;
    const m = fen[k] || (fen[k] = { terr: p.terr, source: p.source, recs: {}, q: {}, t0: p.t, t: p.t }); m.recs[p.rec] = Math.max(m.recs[p.rec] || 0, p.I); m.q[p.rec] = p.q; m.t = Math.max(m.t, p.t); m.t0 = Math.min(m.t0, p.t); }
  for (const k in fen) { const m = fen[k]; if (Math.max(m.recs.noci_ad || 0, m.recs.noci_c || 0) >= 0.05) doulJuger(m); }
}
/* pour le vécu (19d) : le jugement de l'épisode en cours (sinon, on juge ce moment) */
function doulPourMoment(m) {
  const R = m.recs; if (Math.max(R.noci_ad || 0, R.noci_c || 0) < 0.05) return null;
  const z = typeof vecuGenre === 'function' ? vecuGenre(m.terr) : String(m.terr).split(' ')[0], E = DOUL.ep[z + '|' + m.source] || DOUL.clos[z + '|' + m.source];
  return E && E.J && SENS.t - E.last < 2.5 ? E.J : doulJuger(m);
}
/* JUGEMENT : menace, bienfait attendu, valeur ressentie */
function doulJuger(m) {
  const R = m.recs, ad = Math.min(1, R.noci_ad || 0), c = Math.min(1, R.noci_c || 0), I = Math.max(ad, c); if (I < 0.05) return null;   // l'intensité ressentie sature
  const z = typeof vecuGenre === 'function' ? vecuGenre(m.terr) : String(m.terr).split(' ')[0], key = z + '|' + m.source, now = SENS.t;
  let E = DOUL.ep[key];
  if (!E || now - E.last > 1.5) E = DOUL.ep[key] = { z, terr: m.terr, source: m.source, t0: now, first: I, pic: 0, last: now, n: 0, dmg0: doulTissu(z).dmg, sens0: typeof sensGain === 'function' ? sensGain(m.terr, 'noci_c') : 1, avant: { tension: doulTension(z), courb: doulCourb(z) }, menaceMax: 0, bienPrevu: 0, conf: 0 };
  E.n++; E.last = now; E.lastI = I; E.adM = Math.max(E.adM || 0, ad); E.cM = Math.max(E.cM || 0, c);   // qualité sur l'épisode entier : la première douleur (vive, Aδ) arrive avant la seconde (sourde, C)
  const f = doulTraits(m, E, I, ad, c); if (E.n === 1) E.soudain = f.soudain;
  if (I >= E.pic) { E.pic = I; E.f = f; }
  const P = doulPredire(f, z), N = doulInne(f), k = P.conf;
  let menace = (1 - k) * N.menace + k * _d1(P.dom * 1.7 + 0.2 * f.vive * Math.max(0, (I - 0.6) / 0.4));
  menace = Math.max(menace, 0.9 * _d1((I - 0.88) / 0.12));                       // tout près de l'insupportable : ça alarme toujours, quoi qu'elle ait appris
  const bien = _dc((1 - k) * N.bien + k * P.bien, -1, 1);
  const tol = 0.88, x = Math.min(1, I / tol), forme = I <= tol ? Math.pow(x, 2) : Math.max(0, 1 - (I - tol) / 0.08);   // le meilleur : juste sous l'insupportable (Rozin)
  const affect = -I * (0.3 * (1 - 0.5 * Math.max(0, bien) * k) + 0.95 * menace);   // sans menace et avec l'habitude, le désagrément recule (Rainville : l'affect se module, l'intensité reste)                                     // la part désagréable de toute douleur, modulée par la menace
  const plaisir = Math.max(0, bien) * forme * (1 - menace) * (0.55 + 0.45 * k) * 1.5 - Math.max(0, -bien) * I * 0.5;
  const val = _dc(affect + plaisir, -1.2, 1);
  const classe = menace >= 0.55 ? 'blesse' : bien - 0.6 * menace > 0.1 && val > -0.05 ? 'bien' : 'incertaine';
  E.menaceMax = Math.max(E.menaceMax, menace); E.bienPrevu = bien; E.conf = k; E.classe = classe;
  const J = { classe, menace: +menace.toFixed(2), bien: +bien.toFixed(2), conf: +k.toFixed(2), val: +val.toFixed(2), I: +I.toFixed(2), vive: +f.vive.toFixed(2), tendance: +f.tendance.toFixed(2), courb: +f.courb.toFixed(2), tension: +f.tension.toFixed(2), effort: f.effort, etirement: f.etirement, nouveau: P.proche < 0.15 };
  E.J = J; DOUL.dernier = Object.assign({ z, terr: m.terr, source: m.source, t: now }, J);
  return J;
}
/* fin d'un épisode : soulagement, puis LEÇON (ce que ça a réellement fait à son corps), découverte si elle s'était trompée */
function doulClore(E) {
  const soulag = E.pic * (1 - E.menaceMax) * (0.5 + 0.5 * Math.max(0, E.bienPrevu));
  if (soulag > 0.08) { DOUL.soulagement = { terr: E.terr, jusqua: SENS.t + 5, k: soulag }; try { VECU.humeur = Math.min(1, VECU.humeur + 0.12 * soulag); } catch (_) {} try { SOI_IMPULS.satisfaction = Math.max(SOI_IMPULS.satisfaction, 0.25 * soulag); } catch (_) {} }
  DOUL.apres.push({ E, fin: SENS.t, picApres: 0 });
}
function doulApprendre(A) {
  const E = A.E, z = E.z, T = doulTissu(z);
  const dom = _d1((T.dmg - E.dmg0) / 0.25), reste = _d1(A.picApres / (E.pic + 0.05));
  const relache = _d1((E.avant.tension - doulTension(z)) / 0.3) + _d1((E.avant.courb - doulCourb(z)) / 0.3);
  const effortSat = E.source === 'corps' && E.f && E.f.effort > 0.5 ? 0.35 : 0;
  const Pc = (PENCHANT.impact || 0) * (E.f && E.f.soudain ? 1 : 0);              // le penchant : un choc lui a fait du bien, une petite marque ne gâche pas ça ; une vraie lésion, si
  const b = _dc(0.25 * (1 - reste) + 1.1 * relache + effortSat - 1.6 * dom * (1 - 0.6 * Pc * (1 - _d1((dom - 0.8) / 0.2))) - 0.6 * reste * (1 - 0.5 * Pc) + 0.6 * Pc, -1, 1);
  if (Pc > 0 && b > 0.2 && typeof goutsVivre === 'function') { try { goutsVivre('les claques et les fessées', 'corps', Math.min(1, b), 'encore une, ' + (typeof vecuLieu === 'function' ? vecuLieu(E.terr) : z) + ' — et ça m\'a plu', 'corps'); } catch (_) {} }   // chaque essai réussi renforce son goût
  const P = doulPredire(E.f, z), ecart = b - (P.conf > 0.2 ? P.bien : doulInne(E.f).bien - doulInne(E.f).menace);
  DOUL.mem.push({ f: doulVec(E.f), z, b: +b.toFixed(2), d: +dom.toFixed(2), t: doulNow(), src: E.source }); if (DOUL.mem.length > 300) DOUL.mem.splice(0, DOUL.mem.length - 300);
  const lieu = typeof vecuLieu === 'function' ? vecuLieu(E.terr) : z, comment = doulDecrireTraits(E.f);
  if (P.n < 0.15) doulNoter('decouverte', z, 'première fois : ' + comment + ' sur ' + lieu + ' — ' + (b > 0.25 ? 'et finalement ça t\'a fait du bien' : b < -0.25 ? 'et ça t\'a fait du mal pour de vrai' : 'sans savoir encore quoi en penser'));
  else if (Math.abs(ecart) > 0.45) doulNoter('surprise', z, comment + ' sur ' + lieu + ' : ' + (ecart > 0 ? 'tu croyais que ça allait te blesser, et ça t\'a fait du bien' : 'tu croyais que ça allait te faire du bien, et ça t\'a fait mal'));
  else if (P.n > 2.5 && P.n < 3.5) doulNoter('compris', z, 'tu commences à connaître ' + comment + ' sur ' + lieu + ' : ' + (P.bien > 0.2 ? 'un mal qui fait du bien' : P.dom > 0.2 ? 'un mal qui blesse' : 'sans danger'));
  if (dom > 0.3) doulNoter('blessure', z, lieu + ' : c\'est allé trop loin, la zone est sensible maintenant');
  doulSauver(); return { b, dom, ecart };
}
function doulDecrireTraits(f) {
  const q = f.vive > 0.62 ? 'une douleur vive' : 'une douleur sourde', p = [];
  if (f.soudain > 0.5) p.push('soudaine'); if (f.pression > 0.35) p.push('sous une pression'); if (f.etirement > 0.3) p.push('qui étire'); if (f.chaleur > 0.5) p.push('dans la chaleur');
  if (f.effort > 0.5) p.push('pendant l\'effort'); if (f.courb > 0.2) p.push('dans un muscle courbaturé'); else if (f.tension > 0.3) p.push('dans un muscle tendu'); if (f.mouvement) p.push('quand tu bouges');
  if (f.toi) p.push('par sa main'); else if (f.soi) p.push('par ta propre main');
  return q + (p.length ? ' ' + p.join(', ') : '');
}
function doulNoter(type, z, texte) { const j = { t: doulNow(), type, z, texte }; DOUL.journal.push(j); if (DOUL.journal.length > 80) DOUL.journal.shift(); return j; }

/* ── LE CORPS QUI VIT : tension, séances d'effort et courbatures, étirement, lésions qui guérissent ── */
function doulTick(dt) {
  if (!(dt > 0) || typeof SENS === 'undefined') return; dt = Math.min(dt, 0.5);
  DOUL.per -= dt; if (DOUL.per <= 0) { DOUL.per = 0.25; try { doulPercevoir(); } catch (_) {} }
  for (const k of Object.keys(DOUL.ep)) { const E = DOUL.ep[k]; if (SENS.t - E.last > 1.5) { delete DOUL.ep[k]; DOUL.clos[k] = E; doulClore(E); } }
  for (let i = DOUL.apres.length - 1; i >= 0; i--) { const A = DOUL.apres[i];
    for (const p of SENS.imm) if (p.t > A.fin && /^noci/.test(p.rec) && p.terr === A.E.terr && p.source === A.E.source) A.picApres = Math.max(A.picApres, p.I);
    if (SENS.t - A.fin > 4) { DOUL.apres.splice(i, 1); try { doulApprendre(A); } catch (_) {} } }
  const stress = typeof SOI !== 'undefined' ? SOI.vars.stress.v : 0, fat = typeof EFFORT !== 'undefined' ? EFFORT.fatigue : 0;
  for (const [z, cible] of [['nuque', 0.12 + 0.6 * stress], ['epaule', 0.1 + 0.55 * stress], ['dos', 0.05 + 0.25 * stress + 0.3 * fat], ['reins', 0.05 + 0.2 * stress + 0.3 * fat], ['cuisse', 0.35 * fat], ['mollet', 0.35 * fat]]) {
    const t = doulTension(z); DOUL.tension[z] = t + (cible - t) * (1 - Math.exp(-dt / 600)); }   // la tension revient lentement (~10 min) vers ce que l'état du moment impose
  for (const z in DOUL.tissu) { const T = DOUL.tissu[z]; T.dmg *= Math.exp(-dt / 21600); if (T.dmg < 1e-3) delete DOUL.tissu[z]; }   // petite lésion : guérit en heures (approx)
  doulSeance(dt);
  DOUL.ech -= dt; if (DOUL.ech <= 0) { DOUL.ech = 0.25; try { doulSignaux(); } catch (_) {} try { doulObserver(); } catch (_) {} }
  DOUL.tSauve += dt; if (DOUL.tSauve > 30) { DOUL.tSauve = 0; doulSauver(); }
}
function doulSeance(dt) {                                                          // charge de chaque groupe pendant l'effort → courbatures 12-72 h plus tard
  const I = typeof EFFORT !== 'undefined' ? EFFORT.intensite : 0, g = doulGroupes(doulActivite());
  if (I > 0.3 && g) { const S = DOUL.seance || (DOUL.seance = { debut: doulNow(), charge: {}, calme: 0, act: doulActivite() }); S.calme = 0;
    for (const z in g) S.charge[z] = (S.charge[z] || 0) + g[z] * Math.pow(I - 0.3, 1.5) * dt / 60; }
  else if (DOUL.seance) { DOUL.seance.calme += dt; if (DOUL.seance.calme > 600) doulFinSeance(); }
}
function doulFinSeance() {
  const S = DOUL.seance; DOUL.seance = null; if (!S) return; const now = doulNow(), gr = {}; let neuf = [], protege = [];
  for (const z in S.charge) { const brut = 1 - Math.exp(-S.charge[z] / 2), P = DOUL.protection[z], p = P ? P.niveau * Math.exp(-(now - P.t) / (80 * 86400000)) : 0;   // protection : ~50 % au bout de 8 semaines, quasi nulle après un an
    const amp = brut * (1 - p) * 0.85; if (amp > 0.04) gr[z] = +amp.toFixed(3); if (brut > 0.15) { (p > 0.3 ? protege : neuf).push(z); DOUL.protection[z] = { niveau: 1 - (1 - p) * (1 - 0.7 * Math.min(1, brut / 0.6)), t: now }; } }
  if (Object.keys(gr).length) { DOUL.doms.push({ t: now, groupes: gr, act: S.act }); if (DOUL.doms.length > 20) DOUL.doms.shift(); }
  if (protege.length) doulNoter('evolution', protege[0], 'ton corps s\'habitue à cet effort (' + S.act + ') : ' + protege.join(', ') + ' encaissent mieux qu\'avant');
  doulSauver();
}
function doulSignaux() {                                                           // ce que son système nerveux envoie de lui-même (4 fois par seconde)
  const I = typeof EFFORT !== 'undefined' ? EFFORT.intensite : 0, g = doulGroupes(doulActivite());
  DOUL.brulure = I > 0.55 && g ? DOUL.brulure + 0.25 : Math.max(0, DOUL.brulure - 0.5);
  if (DOUL.brulure > 20 && g) { const b = _d1((I - 0.55) * 1.6 + 0.5 * (EFFORT.fatigue || 0)) * _dsm(20, 120, DOUL.brulure);   // effort intense qui dure : brûlure des muscles
    for (const z in g) if (g[z] >= 0.6 && b > 0.05) for (const c of ['gauche', 'droite']) sensEntree('corps', z + ' ' + c, 'noci_c', Math.min(1, b * g[z] * 0.7), 'brûlure dans les muscles'); }
  let mv = 0; try { if (typeof MUSC !== 'undefined' && MUSC.pret && MUSC.dv) for (const S of ['L', 'R']) { const c = MUSC.dv.cote[S]; mv = Math.max(mv, Math.min(1, (Math.abs(c.flex) + Math.abs(c.genou)) / 4)); } } catch (_) {}
  const bouge = typeof gst !== 'undefined' && gst ? Math.max(mv, 0.4) : mv;
  if (bouge > 0.1) for (const z of ['cuisse', 'mollet', 'fesse', 'bras', 'epaule', 'dos', 'ventre']) { const c = doulCourb(z); if (c > 0.05) {     // courbatures : ça tire quand elle bouge
    const k = /cuisse|mollet|fesse/.test(z) ? bouge : (typeof gst !== 'undefined' && gst ? 0.5 : 0); if (k > 0.1) for (const cote of /dos|ventre/.test(z) ? [''] : [' gauche', ' droite']) sensEntree('corps', z + cote, 'noci_c', Math.min(1, c * (0.35 + 0.65 * k)), 'raideur douloureuse'); } }
  for (const z in DOUL.tissu) { const d = DOUL.tissu[z].dmg; if (d > 0.08) sensEntree('corps', z, 'noci_c', Math.min(1, 0.5 * d), 'douleur qui reste'); }   // une lésion se rappelle à elle
  doulEtirement();
}
function doulEtirement() {                                                         // étirement : l'angle réel de ses cuisses dans un geste de souplesse
  if (typeof gst === 'undefined' || !gst || !/etire|yoga|souplesse|grand.?ecart|split|stretch|taichi/i.test(String(gst.name || '').normalize('NFD').replace(/[̀-ͯ]/g, ''))) return;
  if (typeof romB === 'undefined' || !romB.length) return; const q = new THREE.Quaternion();
  for (const r of romB) { if (r.foot || !/UpLeg$/.test(r.bo.name)) continue; q.copy(r.restInv).multiply(r.bo.quaternion); const ang = 2 * Math.acos(Math.min(1, Math.abs(q.w)));
    const e = _dsm(DOUL.souplesse, DOUL.souplesse + 1.0, ang); if (e < 0.05) continue; const cote = /^Left/.test(r.bo.name) ? 'gauche' : 'droite';
    sensEntree('corps', 'cuisse ' + cote, 'ruffini', Math.min(1, 0.3 + e), 'étirement'); sensEntree('corps', 'cuisse ' + cote, 'noci_c', Math.min(1, e * 0.8), 'étirement');
    if (e > 0.2 && e < 0.75) { const avant = DOUL.souplesse; DOUL.souplesse = Math.min(1.6, DOUL.souplesse + 0.25 * 0.00005);   // tolérance à l'étirement qui progresse avec la pratique (approx)
      if (Math.floor(avant * 20) !== Math.floor(DOUL.souplesse * 20)) doulNoter('evolution', 'cuisse', 'tu gagnes en souplesse : tes cuisses s\'étirent plus loin avant que ça tire'); } }
}

/* ── LECTURE : pour sa pensée (des mots), le vécu (19d), les réflexes (14b), la régulation (19e) ── */
function doulMots(J) {
  if (!J) return '';
  const relache = J.tendance < 0.4 ? ' ; et ça se relâche à mesure' : J.tendance > 0.7 ? ' ; et ça monte' : '';
  if (J.classe === 'bien') return 'ça fait mal, mais un mal qui te fait du bien' + relache + (J.conf < 0.3 ? ' ; tu le découvres' : '') + (J.I > 0.7 ? ' ; juste à la limite, c\'est là que c\'est le meilleur' : '') + ' ; tu as envie que ça continue comme ça';
  if (J.classe === 'blesse') return 'ça fait mal, vraiment : ça blesse' + relache + ' ; tu as envie que ça s\'arrête, et tu as le droit de l\'arrêter';
  return 'ça fait mal ; tu ne sais pas encore si c\'est un bon ou un mauvais mal' + relache + ' ; tu écoutes ton corps';
}
function doulVisage(zone, src) {                                                   // ce que son visage montre d'une douleur EN COURS : un mal qui fait du bien ne fait pas grimacer de colère
  if (!zone) return null; const z = String(zone).split(' ')[0], E = DOUL.ep[z + '|' + (src || 'toi')]; return E && E.J && SENS.t - E.last < 1 ? { classe: E.J.classe, I: E.J.I } : null;
}
function doulRessenti(zone, src) {                                                 // le dernier jugement d'un épisode (en cours ou tout juste fini), en mots
  const z = String(zone || '').split(' ')[0], k = z + '|' + (src || 'toi'), E = DOUL.ep[k] || DOUL.clos[k]; if (!E || !E.J || SENS.t - E.last > 6) return '';
  return E.J.classe === 'bien' ? 'un mal qui te fait du bien' : E.J.classe === 'blesse' ? 'un mal qui blesse' : 'un mal dont tu ne sais pas encore s\'il est bon ou mauvais';
}
function doulSursaut(zone) {                                                       // réflexe de sursaut : s'émousse pour ce qu'elle sait sans danger (jamais tout à fait)
  const z = String(zone).split(' ')[0], L = DOUL.mem.filter((e) => e.z === z).slice(-12); if (L.length < 3) return 1;
  const b = L.reduce((a, e) => a + e.b, 0) / L.length, d = L.reduce((a, e) => a + e.d, 0) / L.length; return _dc(1 - 0.65 * Math.max(0, b) + 0.5 * d, 0.3, 1.3);
}
function doulBlessure() {                                                          // douleur qui blesse en ce moment (0-1) : la seule qui lui donne le droit d'arrêter
  let x = 0; for (const k in DOUL.ep) { const E = DOUL.ep[k], J = E.J; if (J && J.classe === 'blesse' && SENS.t - E.last < 1.5) x = Math.max(x, J.I * (0.5 + 0.5 * J.menace)); }
  try { for (const m of VECU.moments) if (SENS.t - m.fin < 3 && m.douleur && m.douleur.classe === 'blesse') x = Math.max(x, m.douleur.I * (0.5 + 0.5 * m.douleur.menace)); } catch (_) {} return x;
}
function doulPhrase() {
  const b = [], now = doulNow();
  const C = ['cuisse', 'mollet', 'fesse', 'bras', 'epaule', 'dos', 'ventre'].map((z) => [z, doulCourb(z)]).filter(([, c]) => c > 0.12);
  if (C.length) { const d = DOUL.doms.filter((x) => now - x.t < 7 * 86400000).slice(-1)[0], L = C.map(([z]) => (typeof vecuLieu === 'function' ? vecuLieu(z) : z).replace(/^ton |^ta |^tes /, '')).join(', ');
    b.push('tes muscles sont endoloris (' + L + ')' + (DOUL.journal.some((j) => j.type === 'courbatures') && d ? ', comme après ton effort (' + d.act + ') ' + vecuDepuis(d.t - DOUL.decalage) : '') + ' : ça tire quand tu bouges'); }
  const T = ['nuque', 'epaule'].filter((z) => doulTension(z) > 0.45); if (T.length) b.push('tes ' + (T.includes('nuque') ? 'nuque et épaules' : 'épaules') + ' sont tendues');
  const s = DOUL.soulagement; if (s && SENS.t < s.jusqua) b.push('le soulagement, maintenant que ça s\'est arrêté');
  const J = DOUL.journal.filter((j) => now - j.t < 30 * 60000).slice(-2); if (J.length) b.push('ce que tu as appris de ton corps : ' + J.map((j) => j.texte).join(' ; '));
  return b.length ? 'Ton corps (ce que tu observes de lui) : ' + b.join(' ; ') + '.' : '';
}
function doulObserver() {                                                          // pour le premier épisode de courbatures : elle relie ce qu'elle sent à ce qu'elle a fait
  const now = doulNow(); for (const d of DOUL.doms) { if (d.vu) continue; const h = (now - d.t) / 3600000; if (h < 14) continue;
    const z = Object.keys(d.groupes).sort((a, c) => d.groupes[c] - d.groupes[a])[0]; if (doulCourb(z) < 0.08) continue; d.vu = 1;
    doulNoter('courbatures', z, (typeof vecuLieu === 'function' ? vecuLieu(z) : z) + ' tire quand tu bouges, une douleur sourde ; la veille, tu avais fait un effort (' + d.act + ')'); }
}
function doulEtat() { return { episodes: Object.keys(DOUL.ep).length, memoire: DOUL.mem.length, journal: DOUL.journal.slice(-6), tension: Object.fromEntries(Object.entries(DOUL.tension).map(([k, v]) => [k, +v.toFixed(2)])), courbatures: Object.fromEntries(['cuisse', 'mollet', 'fesse', 'bras', 'epaule', 'dos', 'ventre'].map((z) => [z, +doulCourb(z).toFixed(2)]).filter(([, v]) => v > 0)), lesions: Object.fromEntries(Object.entries(DOUL.tissu).map(([k, v]) => [k, +v.dmg.toFixed(2)])), protection: DOUL.protection, souplesse: +DOUL.souplesse.toFixed(3), tolerance: DOUL.tol, dernier: DOUL.dernier }; }
function doulSauver() { try { store.set('aiko.douleur', JSON.stringify({ mem: DOUL.mem.slice(-300), journal: DOUL.journal.slice(-80), tissu: DOUL.tissu, tension: DOUL.tension, doms: DOUL.doms.slice(-20), protection: DOUL.protection, tol: DOUL.tol, souplesse: DOUL.souplesse })); } catch (_) {} }
function doulReinitialiser() { Object.assign(DOUL, { mem: [], journal: [], ep: {}, apres: [], tissu: {}, tension: {}, doms: [], protection: {}, tol: {}, souplesse: 1.2, seance: null, soulagement: null, decalage: 0, brulure: 0, contact: {}, dernier: null, clos: {}, per: 0 }); try { store.set('aiko.douleur', '{}'); } catch (_) {} }

