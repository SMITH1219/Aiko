/* ══ MOTEUR SENSORIEL : récepteurs → fibres → perception → mémoire → adaptation → synthèse pour sa pensée ══
   Chaîne causale vérifiable : un ÉVÉNEMENT physique (toucher, mouvement, appui, remplissage, effort, température) excite des RÉCEPTEURS
   d'un type donné ; chaque signal voyage sur sa FIBRE avec un délai = trajet / vitesse de conduction ; à l'arrivée le PROCESSEUR central
   l'intègre (adaptation du récepteur, gain appris du territoire), décide s'il atteint la PERCEPTION (seuil de saillance), le range en
   MÉMOIRE (immédiate, court terme, long terme), et l'APPRENTISSAGE ajuste lentement les gains (habituation, sensibilisation), de façon
   bornée et réversible. Sa pensée ne reçoit qu'une SYNTHÈSE courte, jamais les signaux bruts.
   Vitesses de conduction (manuels de neuroanatomie) : Ia 70-120 m/s, Ib / Aβ 60-80 m/s, Aδ 5-20 m/s, C 0,5-2 m/s.
   Ce qui est documenté est marqué « doc » ; les choix de modèle sont marqués « approx » (approximation de simulation, pas une mesure).
   Les zones génitale et anale n'ont pas de récepteurs ici (limite du projet, comme le toucher). */
const SENS_FIBRES = { Ia: 95, Ib: 70, Abeta: 55, Adelta: 12, C: 1.0, CT: 1.0, visc: 1.5, vest: 50 };   // m/s (milieu des plages)
const SENS_REC = [   // id, type, modalité, fibre, adaptation (s ; 0 = lente), seuil (0-1), destination, certitude
  ['meissner', 'corpuscule de Meissner (RA1)', 'contact léger, glissement', 'Abeta', 0.05, 0.04, 'cortex somatosensoriel S1', 'doc'],
  ['pacini', 'corpuscule de Pacini (RA2)', 'vibration, choc, tape', 'Abeta', 0.02, 0.06, 'cortex somatosensoriel S1', 'doc'],
  ['merkel', 'disque de Merkel (SA1)', 'pression, forme', 'Abeta', 0, 0.05, 'cortex somatosensoriel S1', 'doc'],
  ['ruffini', 'terminaison de Ruffini (SA2)', 'étirement de la peau', 'Abeta', 0, 0.08, 'cortex somatosensoriel S1', 'doc'],
  ['ct', 'afférence C-tactile', 'caresse lente (1-10 cm/s), toucher affectif', 'CT', 1.5, 0.05, 'insula postérieure', 'doc'],
  ['noci_ad', 'nocicepteur Aδ', 'douleur vive, localisée', 'Adelta', 0, 0.15, 'S1 + cingulaire', 'doc'],
  ['noci_c', 'nocicepteur C', 'douleur sourde, diffuse', 'C', 0, 0.2, 'insula, cingulaire', 'doc'],
  ['froid', 'thermorécepteur au froid', 'froid', 'Adelta', 4, 0.05, 'insula postérieure', 'doc'],
  ['chaud', 'thermorécepteur au chaud', 'chaleur', 'C', 4, 0.05, 'insula postérieure', 'doc'],
  ['fuseau', 'fuseau neuromusculaire', 'longueur et vitesse du muscle', 'Ia', 0, 0.03, 'cervelet, cortex moteur', 'doc'],
  ['golgi', 'organe tendineux de Golgi', 'tension du muscle', 'Ib', 0, 0.05, 'cervelet, moelle', 'doc'],
  ['vestibule', 'appareil vestibulaire + appui plantaire', 'équilibre, inclinaison', 'vest', 0, 0.05, 'noyaux vestibulaires, cervelet', 'approx'],
  ['rectum', 'mécanorécepteurs de la paroi rectale', 'distension, besoin d\'évacuer', 'visc', 0, 0.1, 'moelle sacrée → insula', 'doc'],
  ['effort', 'chémo- et barorécepteurs, intérocepteurs cardiaques', 'cœur, souffle, essoufflement', 'visc', 0, 0.1, 'tronc cérébral → insula', 'approx'],
].map(([id, type, modalite, fibre, tau, seuil, dest, cert]) => ({ id, type, modalite, fibre, v: SENS_FIBRES[fibre], tau, seuil, dest, cert }));
const SENS_RI = Object.fromEntries(SENS_REC.map((r) => [r.id, r]));
// trajet jusqu'au cerveau (m), par territoire : approximation sur une adulte d'1,65 m (tête courte, pied le plus long)
const SENS_TRAJET = { tete: 0.12, visage: 0.12, levres: 0.12, cou: 0.25, nuque: 0.25, epaule: 0.45, bras: 0.6, avantbras: 0.75, main: 0.9, poitrine: 0.5, dos: 0.55, ventre: 0.65, taille: 0.65, reins: 0.7,
  fesse: 0.85, hanche: 0.85, cuisse: 1.05, genou: 1.25, mollet: 1.4, pied: 1.6, corps: 0.8, bassin: 0.85, interne: 0.85 };
function sensTrajet(t) { t = String(t || 'corps'); for (const k in SENS_TRAJET) if (t.indexOf(k) === 0) return SENS_TRAJET[k];
  if (/joue|front|nez|oeil|tempe|menton|machoire|oreille|cheveux|crane/.test(t)) return 0.12; if (/sein|soussein/.test(t)) return 0.5; if (/aissel/.test(t)) return 0.5; if (/plante|orteil/.test(t)) return 1.6; if (/poignet/.test(t)) return 0.85; return 0.8; }
const SENS = { file: [], t: 0, imm: [], court: {}, long: {}, gain: {}, recu: 0, percus: 0, motifs: [], tSauve: 0, act: {}, ms: 0 };
try { const s = JSON.parse(store.get('aiko.sensoriel', '{}')); if (s.long) SENS.long = s.long; if (s.gain) SENS.gain = s.gain; if (s.t) { const ab = Math.max(0, (Date.now() - s.t) / 1000); for (const k in SENS.gain) SENS.gain[k] = 1 + (SENS.gain[k] - 1) * Math.exp(-ab / 600); } } catch (_) {}
const _sensK = (terr, rec) => terr + '|' + rec;
/* ENTRÉE : un événement physique excite un récepteur d'un territoire (intensité 0-1) ; le signal part sur sa fibre avec son délai */
function sensEntree(source, terr, rec, I, qualite) {
  const R = SENS_RI[rec]; if (!R || !(I > 0) || /^(sexe|vulve|vagin|clitoris|anus|anal)/.test(String(terr))) return null;
  const lat = sensTrajet(terr) / R.v + 0.005;   // + ~5 ms de synapses
  const s = { source, terr: String(terr), rec, I: Math.min(1, I), q: qualite || R.modalite, t0: SENS.t, arr: SENS.t + lat, lat };
  SENS.file.push(s); if (SENS.file.length > 400) SENS.file.splice(0, SENS.file.length - 400);
  return s;
}
/* GAINS appris (plasticité bornée et réversible) : habituation par stimulation répétée non nocive, sensibilisation après douleur ;
   tout revient vers 1 avec le temps (10 min). Bornes 0,4 – 1,8. */
function sensGain(terr, rec) { return SENS.gain[_sensK(terr, rec)] ?? 1; }
function sensPlasticite(s, dt) {
  const k = _sensK(s.terr, s.rec), g = SENS.gain[k] ?? 1;
  if (/^noci/.test(s.rec)) {                                     // douleur : la zone devient plus sensible (au toucher comme à la douleur)
    for (const r of ['meissner', 'merkel', 'noci_ad', 'noci_c', 'ct']) { const kk = _sensK(s.terr, r); SENS.gain[kk] = Math.min(1.8, (SENS.gain[kk] ?? 1) + 0.25 * s.I * dt * 4); }
  } else if (s.rec !== 'fuseau' && s.rec !== 'golgi' && s.rec !== 'vestibule') SENS.gain[k] = Math.max(0.4, g - 0.012 * s.I * dt * 4);   // habituation (la proprioception ne s'habitue pas : elle doit rester fiable)
}
/* PROCESSEUR CENTRAL : à l'arrivée, adaptation du récepteur + gain du territoire ; perception si au-dessus du seuil de saillance */
function sensTick(dt) {
  if (!(dt > 0) || window.__nosens) return; const t0 = performance.now(); SENS.t += dt;
  // sources internes échantillonnées (proprioception, équilibre, intéroception) — 10 fois par seconde
  SENS.ech = (SENS.ech || 0) - dt;
  if (SENS.ech <= 0) { SENS.ech = 0.1; try { sensSourcesInternes(); } catch (_) {} }
  const arrives = [], reste = [];
  for (const s of SENS.file) (s.arr <= SENS.t ? arrives : reste).push(s);
  SENS.file = reste;
  for (const s of arrives) {
    const R = SENS_RI[s.rec], k = _sensK(s.terr, s.rec), A = SENS.act[k] || (SENS.act[k] = { e: 0, dur: 0, last: -9 });
    const continu = SENS.t - A.last < 0.25; A.dur = continu ? A.dur + (SENS.t - A.last) : 0; A.last = SENS.t;
    const adapt = R.tau > 0 ? (A.dur > 0 ? 0.15 + 0.85 * Math.exp(-A.dur / R.tau) : 1) : 1;   // récepteur rapide : répond au début, s'éteint si ça dure ; lent : suit le stimulus
    const e = s.I * adapt * sensGain(s.terr, s.rec); A.e = e; SENS.recu++;
    const p = { t: +SENS.t.toFixed(3), terr: s.terr, rec: s.rec, I: +e.toFixed(3), q: s.q, lat_ms: Math.round(s.lat * 1000), source: s.source, percu: e >= R.seuil };
    SENS.imm.push(p); if (SENS.imm.length > 120) SENS.imm.shift();
    if (p.percu) { SENS.percus++; sensMemoire(p); }
    sensPlasticite(s, dt);
  }
  for (const k in SENS.gain) { const g = SENS.gain[k]; SENS.gain[k] = 1 + (g - 1) * Math.exp(-dt / 600); if (Math.abs(SENS.gain[k] - 1) < 1e-5) delete SENS.gain[k]; }   // retour lent vers 1
  for (; SENS.imm.length && SENS.t - SENS.imm[0].t > 3;) SENS.imm.shift();                         // mémoire immédiate : 3 s
  SENS.tSauve += dt; if (SENS.tSauve > 30) { SENS.tSauve = 0; sensSauver(); }
  SENS.ms = performance.now() - t0;
}
/* MÉMOIRE : court terme (10 min, par territoire et qualité) → long terme (compteurs, intensité moyenne, dernière fois) ;
   un motif n'est « reconnu » qu'après plusieurs répétitions (un événement isolé n'est pas une connaissance) */
function sensMemoire(p) {
  const k = p.terr + '|' + p.q, now = Date.now(), ts = SENS.t, c = SENS.court[k] || (SENS.court[k] = { n: 0, I: 0, t: -1e9, terr: p.terr, q: p.q, rec: p.rec });
  if (ts - c.t > 2) { c.n++; c.t = ts;   // temps de la simulation (s) c.I += (p.I - c.I) * 0.3;   // un épisode = une perception séparée de plus de 2 s de la précédente
    const L = SENS.long[k] || (SENS.long[k] = { n: 0, I: 0, d: 0 }); L.n++; L.I += (p.I - L.I) / Math.min(L.n, 50); L.d = now;
    if (c.n === 3 || (L.n >= 5 && L.n % 5 === 0)) { SENS.motifs.push({ k, n: L.n, t: now }); if (SENS.motifs.length > 20) SENS.motifs.shift(); } }
  for (const kk in SENS.court) if (ts - SENS.court[kk].t > 600) delete SENS.court[kk];
}
function sensSauver() { try { const L = {}; for (const [k, v] of Object.entries(SENS.long).sort((a, b) => b[1].d - a[1].d).slice(0, 300)) L[k] = { n: v.n, I: +v.I.toFixed(3), d: v.d };
  store.set('aiko.sensoriel', JSON.stringify({ t: Date.now(), long: L, gain: Object.fromEntries(Object.entries(SENS.gain).map(([k, g]) => [k, +g.toFixed(3)])) })); } catch (_) {} }
addEventListener('pagehide', () => { try { sensSauver(); } catch (_) {} });
function sensReinitialiser() { SENS.long = {}; SENS.court = {}; SENS.gain = {}; SENS.motifs = []; try { store.set('aiko.sensoriel', '{}'); } catch (_) {} }   // l'apprentissage repart de zéro, l'anatomie ne change pas
/* SOURCES INTERNES : muscles (fuseaux, tendons), équilibre, rectum, effort — lues sur les modules qui les simulent déjà */
function sensSourcesInternes() {
  if (typeof MUSC !== 'undefined' && MUSC.pret) {
    const v = MUSC.dv;                                             // vitesses articulaires filtrées (rad/s)
    if (v) for (const S of ['L', 'R']) { const c = v.cote[S], cote = S === 'L' ? 'gauche' : 'droite', I = Math.min(1, (Math.abs(c.flex) + Math.abs(c.genou)) / 6);
      if (I > 0) sensEntree('muscles', 'cuisse ' + cote, 'fuseau', I, 'mouvement de la hanche et du genou'); }
    for (const k of ['grand_fessier_L', 'grand_fessier_R', 'quadriceps_L', 'quadriceps_R', 'erecteurs_L']) { const m = MUSC.m[k]; if (m && m.a > 0.15) sensEntree('muscles', /fessier/.test(k) ? 'fesse' : /quadri/.test(k) ? 'cuisse' : 'reins', 'golgi', m.a, 'tension de ' + m.nom); }
    const o = MUSC.mesure; if (o) { const inc = Math.abs(o.incl || 0), ap = Math.abs((o.cote.L.appui || 0) - (o.cote.R.appui || 0)); const I = Math.min(1, inc / 1.2 + ap * 0.6);
      if (I > 0.05) sensEntree('équilibre', 'corps', 'vestibule', I, inc > 0.3 ? 'buste penché' : 'poids sur une jambe'); }
  }
  if (typeof ANAT !== 'undefined' && ANAT && ANAT.etat && ANAT.etat.vol > 20) sensEntree('rectum', 'interne', 'rectum', Math.min(1, ANAT.etat.vol / 250), ANAT.etat.vol >= 150 ? 'besoin pressant d\'aller aux toilettes' : 'rectum qui se remplit');
  if (typeof EFFORT !== 'undefined') { const I = Math.max(0, (EFFORT.fc - 75) / 100); if (I > 0.05) sensEntree('effort', 'poitrine', 'effort', Math.min(1, I), EFFORT.fc > 130 ? 'cœur qui bat fort, souffle court' : 'cœur un peu plus rapide'); }
}
/* TOUCHER (branché sur le calcul de ressenti existant) : un même toucher excite plusieurs récepteurs selon sa force et sa vitesse */
function sensToucher(source, zone, s) {
  if (!s) return; const F = s.force ?? 0.3, v = s.vitesse_cm_s ?? 0;
  sensEntree(source, zone, 'meissner', Math.min(1, 0.2 + v / 30) * (v > 0.5 ? 1 : 0.4), 'contact');
  sensEntree(source, zone, 'merkel', F, 'pression');
  if (v >= 1 && v <= 10) sensEntree(source, zone, 'ct', Math.max(0, 1 - Math.abs(Math.log(v / 3)) / 1.5) * 0.8, 'caresse lente');   // optimum 1-10 cm/s (Löken 2009)
  if (s.douleur > 0.05) { sensEntree(source, zone, 'noci_ad', s.douleur, 'douleur vive'); sensEntree(source, zone, 'noci_c', s.douleur * 0.7, 'douleur sourde'); }
  if (s.chatouille > 0.1) sensEntree(source, zone, 'meissner', s.chatouille, 'chatouille');
  if (s.frisson > 0.1) sensEntree(source, zone, 'froid', s.frisson, 'frisson');
}
/* SYNTHÈSE pour sa pensée : les perceptions récentes les plus saillantes, l'adaptation et les motifs reconnus — quelques lignes au plus */
function sensPhrase() {
  const r = SENS.imm.filter((p) => p.percu && SENS.t - p.t < 2 && p.source !== 'muscles' && p.source !== 'effort'), par = {};   // muscles et effort ont déjà leur propre phrase : pas de double compte
  for (const p of r) { const k = p.terr + '|' + p.q; if (!par[k] || par[k].I < p.I) par[k] = p; }
  const top = Object.values(par).sort((a, b) => b.I - a.I).slice(0, 3), bouts = top.map((p) => p.q + ' (' + p.terr + ', ' + Math.round(p.I * 100) + ' %)');
  const hab = Object.entries(SENS.gain).filter(([, g]) => g < 0.75).slice(0, 2).map(([k]) => k.split('|')[0]), sen = Object.entries(SENS.gain).filter(([, g]) => g > 1.25).slice(0, 2).map(([k]) => k.split('|')[0]);
  const mot = SENS.motifs.filter((m) => Date.now() - m.t < 600000).slice(-1)[0];
  if (hab.length) bouts.push('tu t\'habitues à ce qu\'on fait sur ' + [...new Set(hab)].join(', '));
  if (sen.length) bouts.push('zone encore sensible : ' + [...new Set(sen)].join(', '));
  if (mot) { const [terr, q] = mot.k.split('|'); bouts.push('tu reconnais ce ressenti, déjà vécu ' + mot.n + ' fois : ' + q + ' (' + terr + ')'); }
  return bouts.length ? 'Ce que tes sens perçoivent (synthèse) : ' + bouts.join(' ; ') + '. N\'en parle que si c\'est naturel.' : '';
}
function sensEtat() { return { recus: SENS.recu, percus: SENS.percus, enRoute: SENS.file.length, immediats: SENS.imm.length, courtTerme: Object.keys(SENS.court).length, longTerme: Object.keys(SENS.long).length,
  gains: Object.fromEntries(Object.entries(SENS.gain).map(([k, g]) => [k, +g.toFixed(3)])), motifs: SENS.motifs.slice(-5), ms: +SENS.ms.toFixed(3) }; }
function sensTexte() {
  const lignes = SENS_REC.map((R) => '• ' + R.type + ' — ' + R.modalite + ' — fibre ' + R.fibre + ' (' + R.v + ' m/s) → ' + R.dest + (R.cert === 'approx' ? ' [approximation]' : ''));
  const L = Object.entries(SENS.long).sort((a, b) => b[1].n - a[1].n).slice(0, 5).map(([k, v]) => k.replace('|', ' : ') + ' ×' + v.n);
  return 'Mes sens :\n' + lignes.join('\n') + '\nCe que j\'ai le plus ressenti : ' + (L.join(', ') || 'rien encore') + '\nSignaux reçus ' + SENS.recu + ', perçus ' + SENS.percus + '.';
}
