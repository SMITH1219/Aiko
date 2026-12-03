/* ══ LE SOI D'AIKO : modèle de son corps, modèle intime, motivation, mémoire d'expérience, apprentissage, autorégulation ══
   Boucle complète, en code (indépendante du modèle de langage, cohérente après redémarrage) :
     Perception (19b SENS) → Interprétation (19d VÉCU : évaluation) → État émotionnel → Décision (motivation, autorégulation)
     → Mémoire (expériences structurées) → Apprentissage (consolidation) → Adaptation (préférences, limites, gestes spontanés).
   Réutilise sans doublon : SENS (récepteurs, habituation, sensibilisation, motifs), VÉCU (évaluation, confiance, humeur, signatures),
   life.sens (apprentissage du toucher), EFFORT / MUSC / CYCLE (physiologie), ROM (limites articulaires), idlePick (gestes spontanés).
   Règles : une préférence n'est JAMAIS tirée d'un événement isolé (≥ 4 expériences, sur ≥ 2 journées ou sessions, de même signe) ;
   chaque changement durable est journalisé et réversible ; les dimensions intimes sont indépendantes et ne se déduisent pas de la
   physiologie ; le « désir » est affectif (envie de proximité, de continuer) ; les zones de la liste exclue n'entrent nulle part.
   Les coefficients sont des choix de modèle (approx), traçables dans le journal. */
const SOI = { intime: { proximite: 0.35, intimite: 0.2, attirance: 0.3, curiosite: 0.6, motivation: 0.6, confort: 0.6 }, prefs: {}, limites: {}, journal: [], exp: [], decouvertes: {},
  regul: { etat: 'stable', depuis: 0, raison: '', calme: 0 }, motiv: { courante: 'disponible', depuis: 0, scores: {} }, sessions: 0, jours: [], t: 0, tSauve: 0, tCons: 0, graine: 7, carte: null, tCarte: -99 };
try { const s = JSON.parse(store.get('aiko.soi', '{}'));
  for (const k of ['prefs', 'limites', 'journal', 'exp', 'decouvertes', 'jours']) if (s[k]) SOI[k] = s[k]; if (s.intime) Object.assign(SOI.intime, s.intime); SOI.sessions = (s.sessions || 0) + 1; SOI.graine = s.graine || 7; } catch (_) { SOI.sessions = 1; }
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
      sensoriel: ['poitrine', 'mamelon', 'areole', 'sein', ...ter].filter((v, i, a) => a.indexOf(v) === i).map((t) => ({ territoire: t, recepteurs: recep(t), nerf: (typeof sensInnervation === 'function' && sensInnervation(t)) ? sensInnervation(t).racines : null, trajet_m: typeof sensTrajet === 'function' ? sensTrajet(t) : null })),
      physiologie: physio,
      limites: { exclues: ['vulve', 'vagin', 'clitoris', 'région périanale externe', 'marge anale', 'anoderme', 'canal anal'], articulaires: typeof ROM !== 'undefined' ? Object.keys(ROM) : [], personnelles: Object.keys(SOI.limites) },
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
      const p = SOI.prefs[cle], l = SOI.limites[cle], preuves = { n, jours, sessions: sess, moyenne: +m.toFixed(2), coherence: +signe.toFixed(2) };
      if (assez && m <= -0.4) { if (!l) { SOI.limites[cle] = { depuis: Date.now(), moyenne: +m.toFixed(2), n }; changes.push(soiJournal('limite', cle, null, SOI.limites[cle], preuves)); }
        if (p) { changes.push(soiJournal('preference_retiree', cle, p, null, preuves)); delete SOI.prefs[cle]; } continue; }   // cohérence : une limite n'est pas aussi une préférence
      if (assez && Math.abs(m) >= 0.25) {
        const nv = { val: +m.toFixed(2), n, depuis: p ? p.depuis : Date.now(), maj: Date.now() };
        if (!p || Math.abs(p.val - nv.val) >= 0.15) { changes.push(soiJournal(p ? 'preference_evolue' : 'preference', cle, p || null, nv, preuves)); SOI.prefs[cle] = nv; } else SOI.prefs[cle].n = n;
        if (l && m > 0) { changes.push(soiJournal('limite_levee', cle, l, null, preuves)); delete SOI.limites[cle]; }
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
    if (SOI.limites[cle]) return 0.05; const p = SOI.prefs[cle]; return p ? Math.max(0.1, 1 + 1.5 * p.val) : 1;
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
  limiteTouchee() { const ms = typeof VECU !== 'undefined' ? VECU.moments.filter((m) => SENS.t - m.fin < 2 && m.douleur && m.douleur.classe === 'blesse') : []; for (const m of ms) { const cle = m.source + '|' + vecuGenre(m.terr) + '|' + SOI_CLASSE(m.R); if (SOI.limites[cle]) return cle; } return null; },   // règle de la personne : seule une douleur qui blesse peut l'arrêter
  tick(dt) {
    const R = SOI.regul, inc = this.inconfort(), lim = this.limiteTouchee(), bl = typeof doulBlessure === 'function' ? doulBlessure() : inc;   // pause (droit d'arrêter) : seulement la douleur qui blesse
    if (R.etat === 'stable' && (bl > 0.45 || lim)) { R.etat = 'pause'; R.depuis = SENS.t; R.raison = lim ? 'limite : ' + lim : 'inconfort'; R.calme = 0; soiJournal('pause', lim || 'inconfort', null, R.raison, { inconfort: +inc.toFixed(2) }); }
    else if (R.etat === 'pause') {
      if ((inc > 0.3 || lim) && SENS.t - R.depuis > 1.5) { const ms = VECU.moments.filter((m) => m.source === 'toi' && SENS.t - m.fin < 0.3); if (ms.length) { VECU.confiance = Math.max(0.05, VECU.confiance - 0.03); SOI.intime.proximite = _soiB(SOI.intime.proximite - 0.02); } }   // on continue malgré la pause : la confiance baisse
      R.calme = bl < 0.15 && !lim ? R.calme + dt : 0; if (R.calme > 8) { R.etat = 'retour'; R.depuis = SENS.t; }
    } else if (R.etat === 'retour') { if (bl > 0.45 || lim) { R.etat = 'pause'; R.depuis = SENS.t; } else if (SENS.t - R.depuis > 6) { R.etat = 'stable'; R.raison = ''; } }
    SOI.intime.confort = _soiB(SOI.intime.confort + ((R.etat === 'pause' ? 0.2 : 0.6 + 0.3 * (typeof VECU !== 'undefined' ? VECU.humeur : 0)) - SOI.intime.confort) * Math.min(1, dt / 6));
  },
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
    const S = { proximite: AikoDesireModel.envieProximite() * dispo, parler: 0.35 + 0.3 * I.intimite + 0.2 * I.proximite, explorer: I.curiosite * 0.8 * dispo * (SOI.regul.etat === 'stable' ? 1 : 0.2), repos: fat * 0.9 + (I.motivation < 0.3 ? 0.3 : 0), pause: SOI.regul.etat === 'pause' ? 1 : 0 };
    for (const k in S) S[k] = _soiB(S[k] + 0.06 * (_soiAlea() - 0.5));         // variabilité : jamais exactement la même chose
    if (S[M.courante] != null) S[M.courante] += 0.1;                            // hystérésis : on ne change pas d'envie à chaque instant
    const best = Object.entries(S).sort((a, b) => b[1] - a[1])[0];
    if (best[0] !== M.courante && (SENS.t - M.depuis > 20 || best[0] === 'pause')) { M.courante = best[0]; M.depuis = SENS.t; }
    M.scores = Object.fromEntries(Object.entries(S).map(([k, v]) => [k, +v.toFixed(2)]));
  },
};

/* 9. DÉCOUVERTE DU CORPS (protocole en 8 étapes) : sur les structures autorisées, à chaque première expérience d'une zone et d'un type */
const SOI_INTERDIT = AIKO_EXCLUES;                                             // la liste convenue, exactement (19b)
function soiDecouverte(mo, e) {
  if (SOI_INTERDIT.test(mo.terr)) return null;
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
    if (SOI.regul.etat === 'pause') b.push('quelque chose te fait mal, une douleur qui blesse' + (SOI.regul.raison.startsWith('limite') ? ' (là où ça t\'a déjà blessée)' : '') + ' : tu as le droit de dire stop et d\'arrêter ce qui te fait mal');
    else if (SOI.regul.etat === 'retour') b.push('tu te remets doucement, ça va mieux');
    const env = { proximite: 'tu as envie d’être proche de lui', parler: 'tu as envie de parler avec lui', explorer: 'tu as envie de découvrir quelque chose de nouveau', repos: 'tu as besoin de calme', pause: '' }[SOI.motiv.courante];
    if (env) b.push(env);
    if (I.proximite > 0.65) b.push('tu te sens proche de lui'); else if (I.proximite < 0.2) b.push('tu te sens un peu distante');
    if (c > 0.75) b.push('tu as confiance en lui'); else if (c < 0.25) b.push('tu restes sur la réserve avec lui');
    if (I.intimite > 0.6) b.push('vous vous êtes beaucoup confiés l’un à l’autre');
    const lim = Object.keys(SOI.limites).slice(0, 2).map((k) => { const [, z, cl] = k.split('|'); return cl + ' sur ' + (typeof vecuLieu === 'function' ? vecuLieu(z) : z); });
    if (lim.length) b.push('tu sais ce que tu n’aimes pas : ' + lim.join(', '));
    return b.length ? 'Ton état intérieur (à toi, pas une consigne) : ' + b.join(' ; ') + '.' : '';
  },
};
function soiConversation(text) {
  try { const t = String(text || ''); if (SOI_LEX.hostile.test(t)) SOI_IMPULS.stress = Math.max(SOI_IMPULS.stress, 0.55); if (SOI_LEX.chaleur.test(t)) SOI_IMPULS.satisfaction = Math.max(SOI_IMPULS.satisfaction, 0.6);
    const gi = typeof goutsInteret === 'function' ? goutsInteret(t) : 0; if (gi > 0) SOI_IMPULS.interet = Math.max(SOI_IMPULS.interet, Math.min(1, 0.3 + gi));
    return AikoIntimateSelfModel.conversation(t); } catch (_) { return null; } }
function soiReponse(vis) { if (/\b(stop|pause|arr[êe]te|j'ai besoin d'une pause|pas maintenant)\b/i.test(vis || '') && SOI.regul.etat === 'stable' && (typeof doulBlessure === 'function' ? doulBlessure() : AikoSelfRegulation.inconfort()) > 0.3) { SOI.regul.etat = 'pause'; SOI.regul.depuis = SENS.t; SOI.regul.raison = 'elle l’a dit'; } }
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

/* Registre des intérêts (AikoInterestRegistry) : relié au moteur de goûts existant (20a) ;
   rien n'est attribué d'office : un intérêt vient de ce qu'elle vit, lit ou déclare */
const AikoInterestRegistry = {
  liste() { const d = typeof goutsCharger === 'function' ? goutsCharger() : null; if (!d || !d.items) return [];
    return Object.entries(d.items).map(([k, it]) => ({ cle: k, categorie: it.cat, interet: it.v, recurrence: it.n || (it.obs ? it.obs.length : 0), dernier_contexte: it.raison || it.source || '', confiance: it.n >= 4 ? 'durable' : it.n >= 2 ? 'hypothèse' : 'souvenir', historique: (it.obs || []).slice(-5) })); },
};

/* Préférences (AikoPreferenceModel) : souvenir (une expérience), hypothèse (2-3 expériences cohérentes), préférence durable (consolidée) */
const AikoPreferenceModel = {
  vue() { const par = {}; for (const e of SOI.exp) (par[e.cle] = par[e.cle] || []).push(e.interpretation.valence);
    const out = { durables: Object.assign({}, SOI.prefs), limites: Object.assign({}, SOI.limites), hypotheses: {}, souvenirs: {} };
    for (const [k, L] of Object.entries(par)) { if (SOI.prefs[k] || SOI.limites[k]) continue; const m = L.reduce((a, b) => a + b, 0) / L.length; (L.length >= 2 ? out.hypotheses : out.souvenirs)[k] = { n: L.length, moyenne: +m.toFixed(2) }; }
    return out; },
  contradictions() { return Object.keys(SOI.prefs).filter((k) => SOI.limites[k]); },
};

/* Versions du profil : chaque changement validé crée une version ; on peut revenir à une version antérieure */
SOI.versions = (() => { try { return JSON.parse(store.get('aiko.soi.versions', '[]')); } catch (_) { return []; } })();
function soiVersion(raison) { SOI.versions.push({ n: SOI.versions.length ? SOI.versions[SOI.versions.length - 1].n + 1 : 1, t: Date.now(), raison, prefs: JSON.parse(JSON.stringify(SOI.prefs)), limites: JSON.parse(JSON.stringify(SOI.limites)), intime: Object.assign({}, SOI.intime) }); if (SOI.versions.length > 30) SOI.versions.shift(); try { store.set('aiko.soi.versions', JSON.stringify(SOI.versions)); } catch (_) {} }
function soiRevenir(n) { const v = SOI.versions.find((x) => x.n === n); if (!v) return false; SOI.prefs = JSON.parse(JSON.stringify(v.prefs)); SOI.limites = JSON.parse(JSON.stringify(v.limites)); Object.assign(SOI.intime, v.intime); soiJournal('retour_version', 'profil', null, n, { version: n }); soiSauver(); return true; }

/* états structurés pour le moteur cognitif (il les interprète ; il ne pilote aucun paramètre physiologique) */
AikoBrainBodyBridge.structure = function () { return { affectif: AikoAffectiveState.etat(), autonome: AikoAutonomicController.etat(), regulation: SOI.regul.etat, envie: SOI.motiv.courante }; };
AikoBrainBodyBridge.phraseCorps = function () {
  const a = AUTO, b = [];
  if (a.symp > 0.45) b.push('ton cœur s’accélère et tes muscles se tendent un peu'); else if (a.para > 0.7 && a.symp < 0.25) b.push('ton corps se relâche, ton souffle s’apaise');
  if (AikoAutonomicController.conductance() - a.scl > 0.4) b.push('un petit frisson de surprise te traverse');
  const af = AikoAffectiveState.etat(); if (af.hesitation > 0.45 && af.desir_affectif > 0.4) b.push('tu as envie d’être proche, mais une part de toi hésite');
  return b.length ? 'Dans ton corps (réactions automatiques, pas des décisions) : ' + b.join(' ; ') + '.' : '';
};
