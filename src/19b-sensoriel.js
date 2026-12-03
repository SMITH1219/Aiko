/* ══ MOTEUR SENSORIEL : récepteurs → fibres → perception → mémoire → adaptation → synthèse pour sa pensée ══
   Chaîne causale vérifiable : un ÉVÉNEMENT physique (toucher, mouvement, appui, remplissage, effort, température) excite des RÉCEPTEURS
   d'un type donné ; chaque signal voyage sur sa FIBRE avec un délai = trajet / vitesse de conduction ; à l'arrivée le PROCESSEUR central
   l'intègre (adaptation du récepteur, gain appris du territoire), décide s'il atteint la PERCEPTION (seuil de saillance), le range en
   MÉMOIRE (immédiate, court terme, long terme), et l'APPRENTISSAGE ajuste lentement les gains (habituation, sensibilisation), de façon
   bornée et réversible. Sa pensée ne reçoit qu'une SYNTHÈSE courte, jamais les signaux bruts.
   Vitesses de conduction (manuels de neuroanatomie) : Ia 70-120 m/s, Ib / Aβ 60-80 m/s, Aδ 5-20 m/s, C 0,5-2 m/s.
   Ce qui est documenté est marqué « doc » ; les choix de modèle sont marqués « approx » (approximation de simulation, pas une mesure).
   Les territoires sans cartographie locale dédiée utilisent provisoirement les récepteurs cutanés génériques ; leur innervation fine reste à documenter. */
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
  fesse: 0.85, hanche: 0.85, pubis: 0.8, aine: 0.85, cuisse: 1.05, genou: 1.25, mollet: 1.4, pied: 1.6, corps: 0.8, bassin: 0.85, interne: 0.85,
  // Estimation générique commune aux territoires pelviens non cartographiés ; pas une mesure d'innervation individuelle.
  vulve: 0.8, clitoris: 0.8, vestibule: 0.8, vagin: 0.8, uretre: 0.8, perinee: 0.8, region_perianale_externe: 0.8, marge_anale: 0.8, anoderme: 0.8, canal_anal: 0.8 };
function sensTrajet(t) { t = String(t || 'corps'); for (const k in SENS_TRAJET) if (t.indexOf(k) === 0) return SENS_TRAJET[k];
  if (/joue|front|nez|oeil|tempe|menton|machoire|oreille|cheveux|crane/.test(t)) return 0.12; if (/sein|soussein|mamelon|areole/.test(t)) return 0.5; if (/aissel/.test(t)) return 0.5; if (/plante|orteil/.test(t)) return 1.6; if (/poignet/.test(t)) return 0.85; return 0.8; }
const SENS = { file: [], t: 0, imm: [], court: {}, long: {}, gain: {}, recu: 0, percus: 0, motifs: [], tSauve: 0, act: {}, ms: 0 };
try { const s = JSON.parse(store.get('aiko.sensoriel', '{}')); if (s.long) SENS.long = s.long; if (s.gain) SENS.gain = s.gain; if (s.t) { const ab = Math.max(0, (Date.now() - s.t) / 1000); for (const k in SENS.gain) SENS.gain[k] = 1 + (SENS.gain[k] - 1) * Math.exp(-ab / 600); } } catch (_) {}
const _sensK = (terr, rec) => terr + '|' + rec;
/* Aucun filtre d'exclusion anatomique : les régions normalisées sont transmises au traitement sensoriel générique. */
const AIKO_EXCLUES = /(?!)/;
/* ENTRÉE : un événement physique excite un récepteur d'un territoire (intensité 0-1) ; le signal part sur sa fibre avec son délai */
function sensEntree(source, terr, rec, I, qualite, ev) {
  const R = SENS_RI[rec]; if (!R || !(I > 0)) return null;
  const lat = sensTrajet(terr) / R.v + 0.005;   // + ~5 ms de synapses
  const s = { source, terr: String(terr), rec, I: Math.min(1, I), q: qualite || R.modalite, t0: SENS.t, arr: SENS.t + lat, lat }; if (ev) s.ev = ev;   // ev : identifiant de l'événement d'origine (traçabilité)
  { const nv = sensInnervation(terr); if (nv) s.nerf = nv.racines; }
  SENS.file.push(s); if (SENS.file.length > 400) SENS.file.splice(0, SENS.file.length - 400);
  return s;
}
/* GAINS appris (plasticité bornée et réversible) : habituation par stimulation répétée non nocive, sensibilisation après douleur ;
   tout revient vers 1 avec le temps (10 min). Bornes 0,4 – 1,8. */
function sensGain(terr, rec) { return SENS.gain[_sensK(terr, rec)] ?? 1; }
function sensPlasticite(s, dt) {
  const k = _sensK(s.terr, s.rec), g = SENS.gain[k] ?? 1;
  if (/^noci/.test(s.rec)) {                                     // douleur : la zone devient plus sensible (au toucher comme à la douleur)
    const ks = typeof doulSensibilise === 'function' ? doulSensibilise(s) : 1;   // vraie sensibilisation : après une lésion ou une douleur vive forte ; une douleur sourde sans lésion (massage) sensibilise peu (19f)
    for (const r of ['meissner', 'merkel', 'noci_ad', 'noci_c', 'ct']) { const kk = _sensK(s.terr, r); SENS.gain[kk] = Math.min(1.8, (SENS.gain[kk] ?? 1) + 0.25 * s.I * dt * 4 * ks); }
  } else if (s.rec !== 'fuseau' && s.rec !== 'golgi' && s.rec !== 'vestibule') SENS.gain[k] = Math.max(0.4, g - 0.012 * s.I * dt * 4);   // habituation (la proprioception ne s'habitue pas : elle doit rester fiable)
}
/* PROCESSEUR CENTRAL : à l'arrivée, adaptation du récepteur + gain du territoire ; perception si au-dessus du seuil de saillance */
/* Réflexe aréolo-mamelonnaire : stimulus = froid (n'importe où) ou toucher de la poitrine, perçus à l'instant ; contraction en ~3 s,
   relâchement en ~40 s après la fin du stimulus (approx). Rendu seulement (04 : SEIN_REFLEXE_GLSL). */
const SEIN_REF = { e: 0, cible: 0, tauM: 3, tauD: 40 };
function seinReflexeTick(dt) {
  let c = 0; for (const k in SENS.act) { const A = SENS.act[k]; if (SENS.t - A.last > 0.4) continue; const i = k.lastIndexOf('|'), terr = k.slice(0, i), rec = k.slice(i + 1);
    if (rec === 'froid') c = Math.max(c, A.e); else if (/^(mamelon|areole)/.test(terr) && /^(merkel|ruffini|ct)$/.test(rec)) c = Math.max(c, A.e); else if (/^(poitrine|soussein|sein)/.test(terr) && /^(meissner|merkel|ct)$/.test(rec)) c = Math.max(c, 0.8 * A.e); }
  SEIN_REF.cible = Math.min(1, c * 1.6);
  const tau = SEIN_REF.cible > SEIN_REF.e ? SEIN_REF.tauM : SEIN_REF.tauD; SEIN_REF.e += (SEIN_REF.cible - SEIN_REF.e) * (1 - Math.exp(-dt / tau));
  if (typeof AREO !== 'undefined' && AREO.uErec) AREO.uErec.value = window.__erec ?? SEIN_REF.e;
}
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
    const p = { t: +SENS.t.toFixed(3), terr: s.terr, rec: s.rec, I: +e.toFixed(3), q: s.q, lat_ms: Math.round(s.lat * 1000), source: s.source, percu: e >= R.seuil }; if (s.ev) p.ev = s.ev;
    SENS.imm.push(p); if (SENS.imm.length > 120) SENS.imm.shift();
    if (p.percu) { SENS.percus++; sensMemoire(p); }
    sensPlasticite(s, dt);
  }
  for (const k in SENS.gain) { const g = SENS.gain[k]; SENS.gain[k] = 1 + (g - 1) * Math.exp(-dt / 600); if (Math.abs(SENS.gain[k] - 1) < 1e-5) delete SENS.gain[k]; }   // retour lent vers 1
  for (; SENS.imm.length && SENS.t - SENS.imm[0].t > 3;) SENS.imm.shift();                         // mémoire immédiate : 3 s
  try { seinReflexeTick(dt); } catch (_) {}
  try { if (typeof vecuTick === 'function') vecuTick(dt); } catch (_) {}
  try { if (typeof doulTick === 'function') doulTick(dt); } catch (_) {}   // douleur : épisodes, leçons, tissus, courbatures (19f)
  try { if (typeof soiTick === 'function') soiTick(dt); } catch (_) {}   // le soi : régulation, motivation, consolidation (19e)   // le vécu : évaluation, nouveauté, mémoire (19d)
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
/* INNERVATION DU SEIN (dissections publiées) — un toucher sur la poitrine est rattaché au mamelon, à l'aréole ou au reste du sein, côté gauche
   ou droit, d'après le point de contact ; chacun a ses nerfs, ses récepteurs et sa précision de localisation.
   · Mamelon et aréole : surtout le rameau cutané LATÉRAL du 4e nerf intercostal (79 % des seins, Schlenz 2000 ; 18 sur 22, 3 à 5 branches),
     trajet profond dans le fascia pectoral, arrivée par la face postérieure du mamelon (93 %) ; plus les rameaux cutanés ANTÉRIEURS de T3-T4,
     superficiels, terminés au bord médial de l'aréole (57 %) ; plexus sous l'aréole (Sarhadi 1996).
   · Récepteurs du mamelon (42 mamelons, García-Piqueras 2020) : PAS de corpuscule de Meissner, cellules de Merkel rares, quelques corpuscules dans
     le derme ; la grande sensibilité tient à l'innervation riche des muscles lisses profonds (le réflexe de l'aréole) et aux terminaisons libres.
   · Localisation (Long 2025) : deux points du mamelon se confondent, les erreurs sont tirées vers le mamelon, et un sein plus volumineux est
     localisé moins finement (le nombre de fibres ne croît pas avec la taille).
   · Reste du sein : rameaux cutanés antérieurs et latéraux de T2 à T6 ; le bas du sein par T6 ; le haut aussi par les nerfs supraclaviculaires (C3-C4). */
const SENS_SEIN = {
  mamelon: { nerfs: 'rameau cutané latéral du 4e nerf intercostal (79 %), par la face postérieure du mamelon ; rameaux cutanés antérieurs T3-T4 au bord médial', racines: 'T4 (T3, T5 accessoires)', recepteurs: 'Merkel rares, corpuscules du derme, terminaisons libres ; pas de Meissner ; muscles lisses très innervés', localisation: 'floue (deux points du mamelon se confondent)', cert: 'doc' },
  areole: { nerfs: 'plexus sous l’aréole : rameau cutané latéral de T4 et rameaux antérieurs T3-T4 (bord médial)', racines: 'T3-T5', recepteurs: 'Merkel rares, corpuscules, terminaisons libres ; glandes de Montgomery', localisation: 'floue, tirée vers le mamelon', cert: 'doc' },
  sein: { nerfs: 'rameaux cutanés antérieurs et latéraux des nerfs intercostaux T2 à T6 (bas du sein : T6) ; haut du sein : nerfs supraclaviculaires', racines: 'T2-T6, C3-C4', recepteurs: 'peau velue : Merkel, Ruffini, afférences C-tactiles, terminaisons libres', localisation: 'moins fine sur un sein volumineux', cert: 'doc' },
};
const _ssn = { v: null, a: null, b: null, ls: null, rs: null };
function sensSeinTerr(zone, p) {                                                    // 'mamelon gauche', 'areole droite', 'sein gauche' ou null
  if (!p || !/^(poitrine|soussein|sein)/.test(String(zone)) || typeof TETON === 'undefined' || !TETON.mesh || !TETON.tips) return null;
  const m = TETON.mesh, T = THREE; if (!_ssn.v) { _ssn.v = new T.Vector3(); _ssn.a = new T.Vector3(); _ssn.b = new T.Vector3(); _ssn.ls = new T.Vector3(); _ssn.rs = new T.Vector3(); }
  m.updateMatrixWorld(); m.getVertexPosition(TETON.tips[0], _ssn.a).applyMatrix4(m.matrixWorld); m.getVertexPosition(TETON.tips[1], _ssn.b).applyMatrix4(m.matrixWorld);
  const da = p.distanceTo(_ssn.a), db = p.distanceTo(_ssn.b), k = _ssn.a.distanceTo(_ssn.b) / Math.max(1e-6, TETON.ecartRepos || 1);   // repos → monde
  const tip = da < db ? _ssn.a : _ssn.b, d = Math.min(da, db);
  let cote = 'gauche'; try { const H = vrm.humanoid; H.getNormalizedBoneNode('leftUpperArm').getWorldPosition(_ssn.ls); H.getNormalizedBoneNode('rightUpperArm').getWorldPosition(_ssn.rs); cote = tip.distanceTo(_ssn.ls) < tip.distanceTo(_ssn.rs) ? 'gauche' : 'droite'; } catch (_) {}
  if (d < (TETON.v3 ? TETON.v3.pied : 0.0126) * k * 1.15) return 'mamelon ' + cote;
  if (d < 0.062 * k) return 'areole ' + cote;
  return 'sein ' + cote;
}
function sensInnervation(terr) { const k = String(terr || '').split(' ')[0]; return SENS_SEIN[k] || null; }
/* TOUCHER (branché sur le calcul de ressenti existant) : un même toucher excite plusieurs récepteurs selon sa force et sa vitesse */
function sensToucher(source, zone, s, point, ev) {
  if (!s) return; const F = s.force ?? 0.3, v = s.vitesse_cm_s ?? 0;
  const ss = sensSeinTerr(zone, point); if (ss) zone = ss;
  if (/^(mamelon|areole)( |$)/.test(zone)) {                                        // complexe aréolo-mamelonnaire : ses récepteurs à lui (pas de Meissner)
    sensEntree(source, zone, 'merkel', F * 0.6, 'pression', ev);
    sensEntree(source, zone, 'ruffini', Math.min(1, 0.15 + v / 40) * 0.6, 'étirement de la peau', ev);
    if (v >= 1 && v <= 10) sensEntree(source, zone, 'ct', Math.max(0, 1 - Math.abs(Math.log(v / 3)) / 1.5) * 0.4, 'caresse lente', ev);   // approx : afférences C-tactiles peu documentées ici
    if (s.douleur > 0.05) { sensEntree(source, zone, 'noci_ad', Math.min(1, s.douleur * 1.2), 'douleur vive', ev); sensEntree(source, zone, 'noci_c', Math.min(1, s.douleur * 0.85), 'douleur sourde', ev); }
    if (s.frisson > 0.1) sensEntree(source, zone, 'froid', s.frisson, 'frisson', ev);
    return zone;
  }
  sensEntree(source, zone, 'meissner', Math.min(1, 0.2 + v / 30) * (v > 0.5 ? 1 : 0.4), 'contact', ev);
  { const St = typeof TOUCH_STYLES !== 'undefined' && TOUCH_STYLES[s.style]; if ((St && St.impact) || v > 60) sensEntree(source, zone, 'pacini', Math.min(1, F * 1.1 + (St && St.impact ? 0.2 : 0)), 'choc', ev); }   // un choc (claque, tape) : les corpuscules de Pacini, faits pour ça (doc) — avant, une claque ne les excitait pas
  sensEntree(source, zone, 'merkel', F, 'pression', ev);
  if (v >= 1 && v <= 10) sensEntree(source, zone, 'ct', Math.max(0, 1 - Math.abs(Math.log(v / 3)) / 1.5) * 0.8, 'caresse lente', ev);   // optimum 1-10 cm/s (Löken 2009)
  if (s.douleur > 0.05) { const vif = /pince|tape|claque|fessee|tapote/.test(s.style || ''), sourd = /masse|pose|porter|frotte/.test(s.style || '');   // coup ou pincement : surtout Aδ (vive) ; pression profonde : surtout C (sourde)
    sensEntree(source, zone, 'noci_ad', s.douleur * (sourd ? 0.5 : 1), 'douleur vive', ev); sensEntree(source, zone, 'noci_c', s.douleur * (vif ? 0.5 : sourd ? 1 : 0.7), 'douleur sourde', ev); }
  try { if (typeof doulContact === 'function') doulContact(source, zone, s, ev); } catch (_) {}   // tissus : charge, lésion, tension qui lâche, muscle endolori (19f)
  if (s.chatouille > 0.1) sensEntree(source, zone, 'meissner', s.chatouille, 'chatouille', ev);
  if (s.frisson > 0.1) sensEntree(source, zone, 'froid', s.frisson, 'frisson', ev);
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

/* ══ CONTRAT D'ÉVÉNEMENT SENSORIEL (v1.0.0) : entrée commune, validée, traçable ══
   Forme : { id, source, region, side, modality, intensity, durationMs, ts, context, simVersion }
   - region : identifiant anatomique du registre corporel ou alias anatomique reconnu ;
     les territoires génitaux et périanaux enregistrés sont acceptés avec le traitement sensoriel générique ; les identifiants inconnus restent rejetés.
   - modality → récepteurs DÉJÀ présents (19b SENS_REC) : contact, pressure, movement → par sensToucher (le toucher existant, région par région :
     Meissner, Merkel, C-tactiles selon la vitesse context.vitesse_cm_s, 3 par défaut ; complexe aréolo-mamelonnaire sans Meissner) ; vibration → Pacini ; temperature → froid ou chaud (context.delta_C) ; deformation → Ruffini + Merkel.
     « muscles » : seulement movement (fuseaux) et pressure (organes de Golgi) ; une modalité sans récepteur pour la région est REFUSÉE.
   - Refus (jamais de conversion silencieuse) : champ manquant, version majeure différente, région inconnue ou exclue, côté invalide, modalité
     inconnue ou non prise en charge, intensité hors 0-1, durée hors 0-600 000 ms, horodatage illisible ou dans le futur (> 5 s),
     événement plus ancien que le dernier accepté de la même source (ordre), identifiant déjà reçu (doublon).
   Trace en trois niveaux distincts : l'événement brut (SENS_CONTRAT.journal), le signal traité (SENS.file / SENS.imm, champ ev),
   l'expérience représentée (moment du vécu, champ ev). */
const SENS_CONTRAT = { version: '1.0.0', vus: [], dernier: {}, rejets: [], journal: [], acceptes: 0 };
/* Alias canoniques des territoires anatomiques. Ils autorisent la perception générique ; ils ne prétendent pas fournir
   une géométrie locale ni une innervation spécifique qui ne sont pas encore implémentées. */
const SENS_REGION_ALIASES = Object.freeze({
  vulve: 'vulve', vulvar: 'vulve', vulva: 'vulve', organes_genitaux_externes: 'vulve', petites_levres: 'vulve', grandes_levres: 'vulve', mont_du_pubis: 'vulve', fourchette_vulvaire: 'vulve',
  clitoris: 'clitoris', gland_clitoridien: 'clitoris', capuchon_clitoridien: 'clitoris', capuchon_du_clitoris: 'clitoris',
  vestibule: 'vestibule', entree_du_vagin: 'vestibule', orifice_vaginal: 'vestibule',
  vagin: 'vagin', vagina: 'vagin', uretre: 'uretre', urethra: 'uretre', meatus_uretral: 'uretre',
  perinee: 'perinee', perineum: 'perinee', region_perianale_externe: 'region_perianale_externe', peau_perianale: 'region_perianale_externe', perianal_skin: 'region_perianale_externe',
  anus: 'marge_anale', anal_verge: 'marge_anale', marge_anale: 'marge_anale', anoderme: 'anoderme', anal: 'canal_anal', canal_anal: 'canal_anal', anal_canal: 'canal_anal'
});
const SENS_ZONES_ANATOMIQUES = new Set(Object.values(SENS_REGION_ALIASES));
const SENS_EXCLUES = AIKO_EXCLUES; // alias historique, toujours non bloquant
const SENS_RG = { RG_CH: 'poitrine', RG_TS: 'sein', RG_AP: 'areole', RG_NA: 'mamelon', RG_AB: 'ventre', RG_FL: 'taille', RG_HP: 'hanche', RG_GL: 'fesse', RG_TH: 'cuisse', RG_SK: 'peau', RG_MS: 'muscles' };
const SENS_MODALITES = ['contact', 'pressure', 'movement', 'vibration', 'temperature', 'deformation'];
function sensRegions() { const R = new Set(['sein', 'areole', 'mamelon', 'peau', 'muscles', ...SENS_ZONES_ANATOMIQUES]); try { for (const k in ZONES) R.add(k); } catch (_) {} try { for (const [k] of HEAD_MARKS) R.add(k); } catch (_) {} return R; }
function sensValider(e) {
  const non = (r) => ({ ok: false, raison: r });
  if (!e || typeof e !== 'object') return non('événement absent ou malformé');
  for (const c of ['id', 'source', 'region', 'modality', 'intensity', 'durationMs', 'ts', 'simVersion']) if (e[c] == null || e[c] === '') return non('champ manquant : ' + c);
  const v = String(e.simVersion).match(/^(\d+)\.(\d+)\.(\d+)$/); if (!v) return non('version illisible : ' + e.simVersion); if (v[1] !== SENS_CONTRAT.version.split('.')[0]) return non('version incompatible : ' + e.simVersion + ' (attendu ' + SENS_CONTRAT.version + ')');
  if (!/^(toi|elle|environnement|muscles|effort)$/.test(e.source)) return non('source inconnue : ' + e.source);
  let reg = String(e.region).trim(), m = /^(RG_[A-Z]{2})(?:_([LR]))?$/.exec(reg); const side = m && m[2] ? m[2] : e.side == null ? 'N' : String(e.side);
  if (!m) {
    const rk = reg.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    if (!/^[a-z][a-z0-9_]{0,79}$/.test(rk)) return non('identifiant de région invalide : ' + e.region);
    reg = SENS_REGION_ALIASES[rk] || rk;
  }
  if (!/^[LRN]$/.test(side)) return non('côté invalide : ' + side);
  if (m) { if (!SENS_RG[m[1]]) return non('région inconnue : ' + reg); reg = SENS_RG[m[1]]; }
  if (!SENS_MODALITES.includes(e.modality)) return non('modalité inconnue : ' + e.modality);
  if (reg === 'muscles' && !/^(movement|pressure)$/.test(e.modality)) return non('modalité sans récepteur pour cette région : ' + e.modality + ' / muscles');
  if (e.modality === 'temperature' && !(typeof (e.context || {}).delta_C === 'number')) return non('température sans context.delta_C');
  const I = +e.intensity, D = +e.durationMs; if (!(I >= 0 && I <= 1)) return non('intensité hors 0-1 : ' + e.intensity); if (!(Number.isInteger(D) && D >= 0 && D <= 600000)) return non('durée hors 0-600000 ms : ' + e.durationMs);
  const t = Date.parse(e.ts); if (!isFinite(t)) return non('horodatage illisible : ' + e.ts); if (t > Date.now() + 5000) return non('horodatage dans le futur');
  if (SENS_CONTRAT.vus.includes(e.id)) return non('doublon : ' + e.id);
  if (SENS_CONTRAT.dernier[e.source] != null && t < SENS_CONTRAT.dernier[e.source]) return non('ordre : plus ancien que le dernier événement accepté de cette source');
  return { ok: true, region: reg, side, I, D, t };
}
function sensEvenement(e) {                                                   // ENTRÉE COMMUNE : valide, puis route vers les récepteurs existants
  const r = sensValider(e);
  if (!r.ok) { SENS_CONTRAT.rejets.push({ id: e && e.id, raison: r.raison, t: Date.now() }); if (SENS_CONTRAT.rejets.length > 100) SENS_CONTRAT.rejets.shift(); return r; }
  SENS_CONTRAT.vus.push(e.id); if (SENS_CONTRAT.vus.length > 500) SENS_CONTRAT.vus.shift(); SENS_CONTRAT.dernier[e.source] = r.t; SENS_CONTRAT.acceptes++;
  const c = e.context || {}, ev = e.id, src = e.source, I = r.I, sein = /^(sein|areole|mamelon)$/.test(r.region), terr = sein && r.side !== 'N' ? r.region + (r.side === 'L' ? ' gauche' : ' droite') : r.region, sig = [];
  const E = (rec, x, q) => { const s = sensEntree(src, terr, rec, x, q, ev); if (s) sig.push(rec); };
  if (r.region === 'muscles') { if (e.modality === 'movement') E('fuseau', I, 'étirement du muscle'); else E('golgi', I, 'tension du tendon'); }
  else if (/^(contact|pressure|movement)$/.test(e.modality)) {                // le toucher passe par sensToucher : chaque région garde ses récepteurs (ex. pas de Meissner au mamelon)
    const vv = e.modality === 'movement' ? (typeof c.vitesse_cm_s === 'number' ? c.vitesse_cm_s : 3) : 0, F = e.modality === 'contact' ? 0.3 * I : e.modality === 'pressure' ? I : 0.15 + 0.3 * I;
    sensToucher(src, terr, { force: F, vitesse_cm_s: vv }, null, ev); for (const x of SENS.file) if (x.ev === ev && !sig.includes(x.rec)) sig.push(x.rec); }
  else if (e.modality === 'vibration') E('pacini', I, 'vibration');
  else if (e.modality === 'temperature') E(c.delta_C < 0 ? 'froid' : 'chaud', I, c.delta_C < 0 ? 'fraîcheur' : 'chaleur');
  else if (e.modality === 'deformation') { E('ruffini', I, 'étirement de la peau'); E('merkel', 0.6 * I, 'pression'); }
  SENS_CONTRAT.journal.push({ id: ev, source: src, region: e.region, terr, modality: e.modality, intensity: I, durationMs: r.D, ts: e.ts, signaux: sig }); if (SENS_CONTRAT.journal.length > 100) SENS_CONTRAT.journal.shift();
  return { ok: true, terr, signaux: sig };
}
