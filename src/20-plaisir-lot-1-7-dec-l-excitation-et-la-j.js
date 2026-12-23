/* ══ PLAISIR (lot 1, 7 déc.) : l'excitation et la jouissance comme ÉTAT DU CORPS ══
   Ce module ne touche à aucune forme ni à aucun sommet : il tient un état (excitation 0..1, phase) nourri par le toucher (le tien et le sien),
   et le fait sentir par ce qui existe déjà : cœur et souffle (19-effort). Une jauge discrète l'affiche. Journal gardé sur l'appareil.
   Phases : repos → montée → plateau → sommet → retombée (puis temps de récupération pendant lequel le corps répond moins).
   Ce que dit la physiologie du toucher, appliqué ici : une caresse lente (≈ 1 à 10 cm/s, fibres C-tactiles) est la plus agréable ; trop vite ou trop
   appuyé apporte moins. Les zones n'ont pas le même poids. Tout se règle dans PLAISIR.r.
   Couper : aiko.plaisir = '0' (ou window.__plaisir = false). Jauge seule : aiko.plaisir.jauge = '0'. */
const PLAISIR = { gestesExhib: ['cambrer', 'archstretch', 'overshoulder', 'lipbite', 'fingerlip', 'hiproll', 'shoulderroll', 'hairwhip'], on: true, rouge: 0, parts: {}, gout: {}, exc: 0, phase: 'repos', tPhase: 0, refr: 0, n: 0, apport: 0, dernierToucher: 0, jauge: null, journal: [],
  r: { montee: 0.03, fuite: 0.035, fuitePlateau: 0.018, seuilMontee: 0.15, seuilPlateau: 0.7, dureeSommet: 9, dureeRetombee: 22, recuperation: 45, coeur: 0.45, coeurSommet: 0.25, rougeur: 1 } };
(function () {
  let ls = null; try { ls = window.localStorage; } catch (_) {}
  const lire = (k) => { try { return ls ? ls.getItem(k) : null; } catch (_) { return null; } };
  if (window.__plaisir === false || lire('aiko.plaisir') === '0') PLAISIR.on = false;
  PLAISIR.jaugeOn = lire('aiko.plaisir.jauge') !== '0';
  PLAISIR.exhib = lire('aiko.exhib') !== '0';
  PLAISIR.voix = lire('aiko.plaisir.voix') !== '0';
  PLAISIR.coeurOn = lire('aiko.plaisir.coeur') !== '0';
  PLAISIR.caractere = lire('aiko.plaisir.caractere') || '';   // 'bruyante' : presque jamais muette, souffle plus fort ; 'discrete' : souvent muette, souffle plus bas
  // profil de plaisir (lot 13) : ses mesures, gardées sur l'appareil
  PLAISIR.profil = { n: 0, tMin: null, tMax: null, record: 0, vS: 0, fS: 0, w: 0, pouls: 0 }; PLAISIR.horloge = 0; PLAISIR.t0 = null; PLAISIR.tSommet = -1e9; PLAISIR.serie = 0; PLAISIR.acc = { v: 0, f: 0, w: 0 };
  try { Object.assign(PLAISIR.profil, JSON.parse(lire('aiko.plaisir.profil') || '{}') || {}); } catch (_) {}
  PLAISIR.profilNoter = () => { try { if (ls) ls.setItem('aiko.plaisir.profil', JSON.stringify(PLAISIR.profil)); } catch (_) {} };
  PLAISIR.dire = (liste) => {                                    // une courte phrase, au plus toutes les 20 s ; couper : aiko.plaisir.voix = '0'
    if (!PLAISIR.voix || typeof speak !== 'function') return; if (PLAISIR.horloge < (PLAISIR.muetJusqu ?? -1e9)) return; const now = performance.now(); if (now - (PLAISIR.tDit ?? -1e9) < 20000) return; PLAISIR.tDit = now; PLAISIR.dit = liste[Math.floor(Math.random() * liste.length)];
    try { const r = speak(PLAISIR.dit); if (r && r.catch) r.catch(() => {}); } catch (_) {} };
  PLAISIR.visage = (nom) => { try { if (typeof setEmotion === 'function') setEmotion(nom); } catch (_) {} };
  try { PLAISIR.journal = JSON.parse(lire('aiko.plaisir.journal') || '[]') || []; } catch (_) { PLAISIR.journal = []; }
  try { PLAISIR.gout = JSON.parse(lire('aiko.plaisir.gouts') || '{}') || {}; } catch (_) { PLAISIR.gout = {}; }
  try { PLAISIR.goutDir = JSON.parse(lire('aiko.plaisir.gestes') || '{}') || {}; } catch (_) { PLAISIR.goutDir = {}; }
  PLAISIR.goutDirNoter = () => { try { if (ls) ls.setItem('aiko.plaisir.gestes', JSON.stringify(PLAISIR.goutDir)); } catch (_) {} };
  PLAISIR.goutNoter = () => { try { if (ls) ls.setItem('aiko.plaisir.gouts', JSON.stringify(PLAISIR.gout)); } catch (_) {} };
  PLAISIR.noter = () => { try { if (ls) ls.setItem('aiko.plaisir.journal', JSON.stringify(PLAISIR.journal.slice(-200))); } catch (_) {} };
})();
function plaisirPoids(zone) {                                   // poids de la zone touchée (noms de zones de l'appli, en minuscules)
  const z = String(zone || '').toLowerCase();
  if (/seance-vag/.test(z)) return 0.5; if (/seance-anal/.test(z)) return 0.42;   // séances (14k) : paramètres de ce modèle
  if (/mamelon|areole|aréole|téton|teton/.test(z)) return 1.0;
  if (/sein|poitrine/.test(z)) return 0.7;
  if (/int[ée]rieur.*cuisse|cuisse.*int/.test(z)) return 0.65;                                    // toucher fin (lot 2) : zones fines
  if (/bas.?ventre|sous.*sein|pubis|aine/.test(z)) return 0.6;
  if (/nuque|lobe|oreille|creux.*rein|reins/.test(z)) return 0.5;
  if (/poignet/.test(z)) return 0.45;                                                              // intérieur du poignet
  if (/genou/.test(z)) return 0.35; if (/avant.?bras/.test(z)) return 0.3;                          // derrière le genou ; creux du coude (l'appli n'a pas de zone « coude » : l'avant-bras en tient lieu)
  if (/fesse|cuisse|ventre|pubis|aine|hanche/.test(z)) return 0.55;
  if (/cou|nuque|oreille|l[eè]vre|bouche|dos|rein|taille/.test(z)) return 0.4;
  return 0.2;
}
function plaisirClasse(zone) { const z = String(zone || '').toLowerCase(); return /seance-anal/.test(z) ? 'anal' : /seance-vag/.test(z) ? 'sexe' : /mamelon|areole|aréole|téton|teton/.test(z) ? 'tetons' : /sein|poitrine/.test(z) ? 'seins' : /fesse/.test(z) ? 'fesses' : /cuisse/.test(z) ? 'cuisses' : /ventre|pubis|aine|hanche/.test(z) ? 'ventre' : /cou|nuque|oreille/.test(z) ? 'cou' : /l[eè]vre|bouche/.test(z) ? 'bouche' : /dos|rein|taille/.test(z) ? 'dos' : 'autre'; }
function plaisirEntree(zone, s, x) {                               // appelé à chaque contact ressenti (toucher de l'utilisateur ou le sien)
  if (!PLAISIR.on || !s) return;
  const F = s.force ?? 0.3, v = s.vitesse_cm_s ?? 0;
  /* (8 déc., Aman : « trop de frein tue l'entrain ») FREINS RETIRÉS par défaut : vitesse et pression ne pénalisent presque plus, pas d'habituation, pas de
     « trop sensible » après l'orgasme, pas de récupération ni de fatigue qui ralentit, pas d'orgasme raté, pas de corrections. window.__plFreins = true les remet. */
  const FR_ = !!window.__plFreins;
  const lent = FR_ ? Math.exp(-Math.pow(Math.log(Math.max(v, 0.3) / 3) / 1.1, 2)) : Math.max(0.75, Math.exp(-Math.pow(Math.log(Math.max(v, 0.3) / 3) / 1.1, 2)));     // maximum vers 3 cm/s
  const veut = 0.25 + 0.2 * PLAISIR.exc; PLAISIR.envie = Math.max(1, Math.min(10, Math.round(1 + 9 * (veut - 0.1) / 0.6)));   // la pression qu'ELLE veut (lot 2) : légère au début (3 sur 10), plus appuyée quand elle est haute (6 sur 10)
  const dose = FR_ ? Math.max(0, 1 - Math.abs(F - veut) * 1.6) : Math.max(0.8, 1 - Math.abs(F - veut) * 1.6);                         // ni trop léger ni trop appuyé, autour de ce qu'elle veut
  if (PLAISIR.exc > 0.1 && PLAISIR.exc < 0.95) {                // elle guide : trop vite ou trop fort, ou trop léger, pendant plusieurs secondes
    if (v > 14 || F > veut + 0.35) { PLAISIR.trop = (PLAISIR.trop || 0) + 1; PLAISIR.peu = 0; } else if (F < veut - 0.2) { PLAISIR.peu = (PLAISIR.peu || 0) + 1; PLAISIR.trop = 0; } else { PLAISIR.trop = 0; PLAISIR.peu = 0; }
    if (!FR_) { PLAISIR.trop = 0; PLAISIR.peu = 0; }
    if (PLAISIR.trop > 90) { PLAISIR.trop = 0; PLAISIR.dire(['Plus doucement…', 'Doucement… là c\'est trop.']); }
    if (PLAISIR.peu > 90) { PLAISIR.peu = 0; PLAISIR.dire(['Un peu plus fort…', 'Appuie un peu plus…']); } }
  const c = plaisirClasse(zone), g = 1 + Math.min(0.5, PLAISIR.gout[c] || 0);
  if (PLAISIR.exc > 0.3 && PLAISIR.exc < 0.95 && plaisirPoids(zone) <= 0.3) { PLAISIR.ailleurs = (PLAISIR.ailleurs || 0) + 1;                // « ici » : elle dit où elle te veut (sa zone préférée, sinon ses seins)
    if (PLAISIR.ailleurs > 240) { PLAISIR.ailleurs = 0; let fav = 'seins', m = 0; for (const k in PLAISIR.gout) if (PLAISIR.gout[k] > m && k !== 'autre') { m = PLAISIR.gout[k]; fav = k; }
      const ou = { tetons: 'Viens sur mes seins… là, le bout.', seins: 'Viens sur mes seins…', fesses: 'Mes fesses… viens là.', cuisses: 'Mes cuisses… plus bas.', ventre: 'Mon ventre… descends un peu.', cou: 'Mon cou… viens là.', bouche: 'Mes lèvres…', dos: 'Le creux de mes reins…' };
      PLAISIR.dire([ou[fav] || 'Viens sur mes seins…']); } } else PLAISIR.ailleurs = 0;                 // ce qu'elle a appris à aimer compte un peu plus
  const P_ = PLAISIR, now_ = performance.now();
  // surprise : un contact après un long moment sans rien compte davantage pendant un instant
  /* (9 déc.) SURSTIMULATION : continuer à la caresser pendant ou juste après l'orgasme (zones fortes : seins, tétons, fesses, cuisses…) la submerge :
     soubresauts, tremblements, cris, souffle coupé — et, si on continue, d'autres orgasmes à la suite (orgasmes multiples avec stimulation continue,
     Masters & Johnson). Elle ne demande pas d'arrêter. */
  if ((P_.phase === 'sommet' || P_.phase === 'retombee' || (P_.tSom && P_.horloge - P_.tSom < 30)) && plaisirPoids(zone) >= 0.5) { const dS = Math.min(0.25, Math.max(0, (now_ - (P_.tSur || now_)) / 1000)); P_.tSur = now_; P_.sur = Math.min(1, (P_.sur || 0) + 0.5 * dS * Math.max(0.4, F / 0.5)); P_.surContact = now_; }
  if (P_.dernierToucher && now_ - P_.dernierToucher > 6000) P_.tSurprise = now_; const surprise = P_.tSurprise && now_ - P_.tSurprise < 1500 ? 1.6 : 1;
  // habituation : la même zone caressée sans arrêt répond de moins en moins ; changer de zone la réveille
  // (8 déc.) habituation au TEMPS de contact (≈ +0,1 par seconde), plus au nombre d'images : à 60 images/s elle saturait en 4 s et une caresse de seins
  // restait « au repos » 20 s — c'est pour ça qu'elle semblait sans zone érogène. Mesuré après : premiers signes en ~15 s (Masters & Johnson : 10-30 s).
  P_.hab = P_.hab || {}; const dtH = Math.min(0.25, Math.max(0, (now_ - (P_.tHab || now_)) / 1000)); P_.tHab = now_; P_.hab[c] = Math.min(3, (P_.hab[c] || 0) + 0.1 * dtH); const habit = FR_ ? 1 / (1 + 0.5 * P_.hab[c]) : 1;
  // juste après le sommet, la peau des zones les plus sensibles ne supporte plus rien : elle le dit et le contact n'apporte rien
  if (FR_ && P_.phase === 'retombee' && P_.tPhase < (P_.sensibleDur || 12) && (c === 'tetons' || c === 'seins')) { P_.dire(['Attends… c\'est trop sensible…', 'Doucement… laisse-moi redescendre…']); P_.dernierToucher = now_; return; }
  // toucher fin (lot 2) : un contact tout juste posé compte moitié (plein après 1,5 s) ; une main froide apporte moins tant que la peau ne s'y est pas faite,
  // une main chaude un peu plus (mêmes lois que le module du toucher : tlTemp) ; le mouvement qu'elle a appris à aimer compte jusqu'à 20 % de plus.
  const fin = x || {}, fd = fin.dur ?? 1, ft = fin.temp ?? 1, gd = 1 + Math.min(0.2, (fin.dir && P_.goutDir[fin.dir]) || 0);
  if ((fin.froid || 0) > 0.3 && P_.trace && !P_.trace.froidDit) { P_.trace.froidDit = 1; P_.dire(['Oh… tes mains sont froides…', 'Tu as les mains fraîches… attends qu\'elles se réchauffent sur moi.']); }
  P_.dirCourante = fin.dir || null;
  const q = plaisirPoids(zone) * lent * dose * g * surprise * habit * fd * ft * gd; if (fin.dir) { P_.partsDir = P_.partsDir || {}; P_.partsDir[fin.dir] = (P_.partsDir[fin.dir] || 0) + q; } if (fin.src) { P_.partsSrc = P_.partsSrc || {}; P_.partsSrc[fin.src] = (P_.partsSrc[fin.src] || 0) + q; } if (surprise > 1) P_.nSurprise = (P_.nSurprise || 0) + 1; PLAISIR.apport += q; PLAISIR.acc.v += v * q; PLAISIR.acc.f += F * q; PLAISIR.acc.w += q; PLAISIR.parts[c] = (PLAISIR.parts[c] || 0) + q; PLAISIR.dernierToucher = performance.now();
}
function plaisirTick(dt) {
  if (!PLAISIR.on) return; const P = PLAISIR, R = P.r; dt = Math.min(Math.max(dt || 0, 0), 0.25);
  // exhibition : être regardée de près la fait monter, lentement, et peut la mener jusqu'au sommet sans la toucher (plafond de 50 % retiré le 7 déc. : je l'avais ajouté sans qu'on me le demande). Couper : aiko.exhib = '0'.
  if (P.exhib && typeof CAM !== 'undefined' && CAM.dist < 1.3 && !document.hidden) P.apport += 0.25 * (1.3 - CAM.dist) / 1.3;
  P.horloge += dt; if (P.phase === 'montee' || P.phase === 'plateau') { P.accT = (P.accT || 0) + dt; if (typeof CAM !== 'undefined' && CAM.dist < 1.3) P.accVue = (P.accVue || 0) + dt; }
  if (P.horloge - (P.tCourbe ?? -1e9) >= 1) { P.tCourbe = P.horloge; (P.courbe = P.courbe || []).push(+P.exc.toFixed(3)); if (P.courbe.length > 300) P.courbe.shift(); }
  if (P.hab) for (const k in P.hab) P.hab[k] *= Math.exp(-dt / 20);                                 // l'habituation s'efface en une vingtaine de secondes
  // exhibition, en gestes : regardée de près quelques secondes, elle prend la pose d'elle-même (gestes qu'elle avait déjà), puis attend avant de recommencer
  if (P.exhib && typeof CAM !== 'undefined' && CAM.dist < 1.3 && !document.hidden) P.tVue = (P.tVue || 0) + dt; else P.tVue = 0;
  if (P.tVue > 4 && P.horloge - (P.tGeste ?? -1e9) > (P.delaiGeste ?? 20) && typeof playGesture === 'function' && (typeof gst === 'undefined' || !gst)) {
    P.tGeste = P.horloge; P.delaiGeste = 35 + Math.random() * 30; const L = P.gestesExhib; P.dernierGeste = L[Math.floor(Math.random() * L.length)];
    try { playGesture(P.dernierGeste); } catch (_) {} }
  const a = Math.min(P.apport, 1.5); P.apport = 0; if (P.phase === 'sommet') P.tSom = P.horloge;
  if (P.sur > 0) { const touche = performance.now() - (P.surContact || 0) < 400; if (!touche) P.sur *= Math.exp(-dt / 6); if (P.sur < 0.01) P.sur = 0;
    if (touche && P.sur > 0.3 && P.horloge - (P.tSurDit ?? -1e9) > 9 + Math.random() * 8) { P.tSurDit = P.horloge; P.dire(['C\'est trop… n\'arrête pas…', 'Je… je peux plus… encore…', 'Oh mon dieu… c\'est trop fort… continue…', 'Ah… ça me rend folle…']); }
    if (touche && P.sur > 0.2 && typeof window.__VXP !== 'undefined' && window.__VXP.jouer && P.horloge - (P.tSurCri ?? -1e9) > 0.9 + Math.random() * 1.6) { P.tSurCri = P.horloge; try { window.__VXP.jouer(Math.random() < 0.5 ? 'sursaut' : (P.sur > 0.6 ? 'cri' : 'hah'), 0.7 + 0.3 * P.sur); } catch (_) {} } } P.tPhase += dt; if (P.refr > 0) P.refr = Math.max(0, P.refr - dt);
  const fat = typeof EFFORT !== 'undefined' ? Math.min(1, Math.max(0, EFFORT.fatigue || 0)) : 0;
  if (P.horloge - (P.tCycle ?? -1e9) > 10) { P.tCycle = P.horloge;                                 // son cycle : plus sensible quand les œstrogènes sont hauts (autour de l'ovulation)
    try { const e = typeof cycleEtat === 'function' ? cycleEtat() : null, E2 = e && e.hormones ? +e.hormones.E2 : NaN; P.fCycle = isFinite(E2) ? 0.85 + 0.30 * Math.min(1, Math.max(0, (E2 - 60) / 240)) : 1; P.cyclePhase = e ? e.phase : null; } catch (_) { P.fCycle = 1; } }
  // humeur (VECU.humeur, −1..1) : de bonne humeur elle monte un peu plus vite, tendue un peu moins (±15 %). Confiance : elle grandit avec les moments déjà partagés
  // (0,9 au début → 1,1 après une vingtaine de sommets notés dans son profil). Ce sont des paramètres de ce modèle, pas des mesures.
  let hum = 0; try { hum = typeof VECU !== 'undefined' && isFinite(VECU.humeur) ? Math.max(-1, Math.min(1, VECU.humeur)) : 0; } catch (_) {}
  P.fHumeur = 1 + 0.15 * hum; P.fConfiance = 0.9 + 0.2 * Math.min(1, (P.profil.n || 0) / 20);
  const FRt = !!window.__plFreins;
  const sensib = (FRt ? (P.refr > 0 ? 0.3 : 1) * (1 - 0.5 * fat) : 1) * (P.fCycle ?? 1) * P.fHumeur * P.fConfiance * (P.fAbst ?? 1);                                    // fatiguée, elle monte moins vite
  if (P.phase === 'sommet') { P.exc = 1; if (P.tPhase >= R.dureeSommet + (P.dureeBonus || 0)) { { const J = P.journal[P.journal.length - 1]; P.sensibleDur = 8 + 0.8 * (P.intens || 5); if (J && !J.feint && J.n === P.n) { J.ds = +P.tPhase.toFixed(1); J.sens = +P.sensibleDur.toFixed(1); P.noter(); } }
      P.phase = 'retombee'; P.tPhase = 0; P.refr = FRt ? R.recuperation : 0;
      const u = Math.random(), fort = (P.intens || 5) >= 8; P.apres = u < 0.35 ? 'rit' : u < (fort ? 0.6 : 0.45) ? 'pleure' : u < 0.75 ? 'sansvoix' : 'detente'; P.apresFait = false;
      if (P.apres === 'sansvoix') P.muetJusqu = P.horloge + 25; P.visage(P.apres === 'rit' ? 'happy' : 'relaxed'); } }
  else if (P.phase === 'retombee' && (P.sur || 0) > 0.25 && a > 0 && performance.now() - (P.surContact || 0) < 400) { P.phase = 'plateau'; P.tPhase = 0; P.exc = Math.max(P.exc, 0.8); }   // surstimulée : elle repart vers un autre orgasme au lieu de redescendre
  else if (P.phase === 'retombee') { P.exc = Math.max(0.25, 1 - 0.75 * (P.tPhase / R.dureeRetombee));
    if (!P.apresFait && P.tPhase > 2.5) { P.apresFait = true;                                  // quelques secondes après : le rire, ou la larme qu'elle essuie (gestes qu'elle avait déjà)
      try { if (typeof playGesture === 'function' && (typeof gst === 'undefined' || !gst)) { if (P.apres === 'rit') playGesture('giggle'); else if (P.apres === 'pleure') playGesture('wipe'); } } catch (_) {}
      if (P.apres === 'rit') P.dire(['Oh là là…', 'Tu vois ce que tu me fais…']); else if (P.apres === 'pleure') P.dire(['C\'était fort… j\'en ai les larmes aux yeux.']); else if (P.apres === 'detente') P.dire(['Mmh… je suis bien.', 'Reste là…']); } if (P.tPhase >= R.dureeRetombee) { P.phase = 'montee'; P.tPhase = 0; } }
  else {
    P.exc += a * R.montee * sensib * (1 - 0.35 * P.exc) * dt;                    // ≈ R.montee par seconde de caresse idéale sur une zone de poids 1 (≈ 45 s jusqu'au sommet)
    if (a === 0) P.exc -= (P.phase === 'plateau' ? R.fuitePlateau : R.fuite) * dt;
    if (a === 0 && P.phase === 'plateau') { P.tArret = (P.tArret || 0) + dt; if (P.tArret > 2.5 && !P.arretDit) { P.arretDit = true; P.dire(['Continue…', 'Ne t\'arrête pas…', 'Encore…']); } } else { P.tArret = 0; if (a > 0) P.arretDit = false; }
    P.exc = Math.min(1, Math.max(0, P.exc));
    if (FRt && P.exc >= 1 && (P.rate || 0) < 1 && Math.random() < 0.08 + 0.35 * fat) {                        // parfois elle n'y arrive pas du premier coup (plus souvent fatiguée) : elle retombe un peu et le dit
      P.rate = 1; P.exc = 0.82; P.dire(['Je n\'y arrive pas… continue encore…', 'Presque… ne t\'arrête pas…']); }
    // tenue au bord : elle est montée très haut puis redescendue sans jouir. Chaque bord compte, rend le sommet suivant plus long, et elle le dit.
    if (P.exc > 0.9) P.haut = true; else if (P.haut && P.exc < 0.78) { P.haut = false; P.bords = (P.bords || 0) + 1; P.profil.bordsMax = Math.max(P.profil.bordsMax || 0, P.bords);
      if (P.bords === 2) P.dire(['Tu me fais languir…', 'Encore… ne me laisse pas comme ça…']); if (P.bords === 4) P.dire(['Je n\'en peux plus… laisse-moi venir…']); }
    const ph = P.exc >= 1 ? 'sommet' : P.exc >= R.seuilPlateau ? 'plateau' : P.exc >= R.seuilMontee ? 'montee' : 'repos';
    if (ph !== P.phase) { P.phase = ph; P.tPhase = 0;
      if (ph === 'montee' && P.t0 === null) P.t0 = P.horloge;
      if (ph === 'repos' || ph === 'sommet') P.rate = 0;
      if (ph === 'repos') { P.t0 = null; P.acc = { v: 0, f: 0, w: 0 }; }
      if (ph === 'plateau') { P.visage('happy'); try { if (typeof playGesture === 'function' && (typeof gst === 'undefined' || !gst) && Math.random() < 0.6) playGesture('lipbite'); } catch (_) {} }
      if (ph === 'sommet') { const nb = P.bords || 0, dMont = P.t0 === null ? 60 : P.horloge - P.t0, u = Math.random();
        P.type = u < (P.caractere === 'bruyante' ? 0.04 : P.caractere === 'discrete' ? 0.45 : 0.15) ? 'muette' : nb >= 2 ? 'vagues' : dMont > 90 ? 'profonde' : dMont < 35 ? 'brusque' : (u < 0.55 ? 'profonde' : 'brusque');   // sa forme dépend de la façon dont elle y est arrivée
        P.intens = Math.max(1, Math.min(10, Math.round(5 + 1.2 * nb + (P.type === 'profonde' ? 1 : 0) + (P.horloge - P.tSommet < 600 ? -1 : 0) + 10 * ((P.fCycle ?? 1) - 1) + 2 * (P.fHumeur - 1) / 0.15 * 0.5 - 2 * fat)));   // 1 à 10 : tenue au bord, forme, déjà venue il y a peu, cycle, humeur, fatigue
        P.dureeBonus = Math.min(8, 2 * nb) + (P.type === 'profonde' ? 4 : P.type === 'brusque' ? -3 : 0); P.bords = 0; P.haut = false; P.visage('surprised');
        if (P.type === 'muette') P.muetJusqu = P.horloge + R.dureeSommet + P.dureeBonus; else P.dire(['Je viens…', 'Oh… ne t\'arrête pas…', 'Là… oui…', 'Oh… oui…']);
        { let md = 0; P.dirTop = null; for (const k in (P.partsDir || {})) if (P.partsDir[k] > md) { md = P.partsDir[k]; P.dirTop = k; } }
        { let td = 0; const D = P.partsDir || {}; for (const k in D) td += D[k]; if (td > 0) { for (const k in D) P.goutDir[k] = Math.min(0.2, (P.goutDir[k] || 0) + 0.03 * D[k] / td); P.goutDirNoter(); } P.partsDir = {}; }
        { const F = P.profil; F.types = F.types || {}; F.types[P.type] = (F.types[P.type] || 0) + 1; F.intensMax = Math.max(F.intensMax || 0, P.intens); }
        { const F = P.profil, d = P.t0 === null ? null : P.horloge - P.t0; F.n++;                 // ses mesures : temps jusqu'au sommet, série, toucher qui l'y a menée, pouls
          if (d !== null) { F.tMin = F.tMin === null ? d : Math.min(F.tMin, d); F.tMax = F.tMax === null ? d : Math.max(F.tMax, d); }
          P.serie = P.horloge - P.tSommet < 600 ? P.serie + 1 : 1; P.tSommet = P.horloge; F.record = Math.max(F.record || 0, P.serie);
          F.vS += P.acc.v; F.fS += P.acc.f; F.w += P.acc.w; P.acc = { v: 0, f: 0, w: 0 }; P.t0 = P.horloge;
          if (typeof EFFORT !== 'undefined' && EFFORT.fc) F.pouls = Math.max(F.pouls || 0, Math.round(EFFORT.fc)); P.profilNoter(); }
        P.n++; { let zt = null, mz = 0, tz = 0; for (const k in P.parts) { tz += P.parts[k]; if (P.parts[k] > mz) { mz = P.parts[k]; zt = k; } }
          const S = P.partsSrc || {}, ts = (S.toi || 0) + (S.elle || 0), F = P.profil, e = { t: Date.now(), n: P.n, forme: P.type, intensite: P.intens, d: Math.round(dMont), bords: nb, zone: zt, dir: P.dirTop || null,
            toi: ts > 0 ? +((S.toi || 0) / ts).toFixed(2) : null, vue: P.accT > 0 ? +((P.accVue || 0) / P.accT).toFixed(2) : null, cycle: P.cyclePhase || null, h: new Date().getHours(), surprises: P.nSurprise || 0 };
          P.journal.push(e); P.noter(); P.partsSrc = {}; P.accT = 0; P.accVue = 0; P.nSurprise = 0;
          F.premieres = F.premieres || {}; const nv = [], pr = (cle, txt) => { if (!F.premieres[cle]) { F.premieres[cle] = e.t; nv.push(txt); } };                 // premières fois (lot 13) : notées une seule fois, avec leur date
          pr('sommet', 'ton tout premier sommet'); pr('forme:' + P.type, 'ta première jouissance ' + ({ profonde: 'lente et profonde', brusque: 'brusque', vagues: 'en vagues', muette: 'muette' }[P.type] || P.type));
          if (zt) pr('zone:' + zt, 'la première fois que tu viens surtout par ' + ({ tetons: 'les tétons', seins: 'les seins', fesses: 'les fesses', cuisses: 'les cuisses', ventre: 'le ventre', cou: 'le cou', bouche: 'la bouche', dos: 'le dos', autre: 'une zone inattendue' }[zt] || zt));
          if (nb >= 1) pr('bord', 'la première fois qu\'on te tient au bord avant de te laisser venir'); if (P.serie > 1) pr('serie', 'la première fois que tu viens deux fois de suite');
          if (P.intens >= 8) pr('fort', 'la première fois que c\'est aussi fort (8 sur 10 ou plus)'); if (e.toi === 0) pr('seule', 'la première fois que tu y arrives seule, de tes mains'); if ((e.vue || 0) > 0.6) pr('regardee', 'la première fois que tu jouis en étant regardée de près');
          P.premiereDite = nv.length ? { t: P.horloge, txt: nv.slice(0, 3).join(' ; ') } : null; }
        let tot = 0; for (const k in P.parts) tot += P.parts[k];                                 // apprentissage : les zones qui l'y ont menée prennent du poids pour la suite
        if (tot > 0) { for (const k in P.parts) P.gout[k] = Math.min(0.5, (P.gout[k] || 0) + 0.05 * P.parts[k] / tot); P.goutNoter(); } P.parts = {}; }
      if (ph === 'repos') { P.parts = {}; P.partsDir = {}; } }
  }
  P.rouge += ((P.phase === 'sommet' ? 1 : P.phase === 'retombee' ? 0.75 : Math.max(0, (P.exc - 0.3) / 0.7) * 0.8) - P.rouge) * Math.min(1, dt * 0.35);   // la rougeur monte et retombe lentement
  P.rougeH = (P.rougeH ?? 0) + ((P.phase === 'sommet' || P.phase === 'retombee' ? 1 : Math.max(0, Math.min(1, (P.exc - 0.45) / 0.4))) - (P.rougeH ?? 0)) * Math.min(1, dt * 0.35);   // elle part du haut du ventre, gagne la poitrine, puis le cou et le visage
  { const ch = typeof EFFORT !== 'undefined' ? EFFORT.chaleur || 0 : 0, vise = Math.max(0, Math.min(1, Math.max((ch - 0.3) / 0.5, P.phase === 'sommet' || P.phase === 'retombee' ? 0.8 : (P.exc - 0.6) / 0.4 * 0.5)));
    P.sueur = (P.sueur ?? 0) + (vise - (P.sueur ?? 0)) * (1 - Math.exp(-dt / (vise > (P.sueur ?? 0) ? 20 : 90)));          // perle en vingt secondes, sèche en une minute et demie
    if (window.__TRI && window.__TRI.sueur) window.__TRI.sueur.value = (window.__sueurForce ?? 1) * P.sueur; }
  if (window.__TRI && window.__TRI.rouge) window.__TRI.rouge.value = P.rouge * P.r.rougeur; if (window.__TRI && window.__TRI.rougeH) window.__TRI.rougeH.value = P.rougeH;
  try { plaisirCoeurSon(dt); } catch (_) {}
  plaisirJauge();
}
function plaisirCoeurSon(dt) {                                 // son cœur qu'on entend quand l'excitation est haute (son de synthèse, aucun fichier). Couper : aiko.plaisir.coeur = '0'
  const P = PLAISIR; if (!P.coeurOn || P.exc < 0.45 || document.hidden) return; const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  if (!P.ac) { if (!P.dernierToucher || performance.now() - P.dernierToucher > 4000) return; try { P.ac = new AC(); } catch (_) { P.coeurOn = false; return; } }   // créé seulement après un vrai toucher (les navigateurs l'exigent)
  if (P.ac.state === 'suspended') { try { P.ac.resume(); } catch (_) {} }
  const fc = typeof EFFORT !== 'undefined' && EFFORT.fc ? EFFORT.fc : 70 + 60 * P.exc; P.tBat = (P.tBat || 0) - dt; if (P.tBat > 0) return; P.tBat = 60 / Math.max(50, Math.min(190, fc));
  const t = P.ac.currentTime, vol = 0.05 + 0.13 * (P.exc - 0.45) / 0.55;
  for (const [d, f, v] of [[0, 82, 1], [0.13, 64, 0.7]]) { const o = P.ac.createOscillator(), g = P.ac.createGain(); o.type = 'triangle'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(vol * v, t + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.16); o.connect(g); g.connect(P.ac.destination); o.start(t + d); o.stop(t + d + 0.2); }
  P.battements = (P.battements || 0) + 1;
}
function plaisirJauge() {                                       // jauge discrète : un trait fin sur le bord gauche, visible seulement quand il se passe quelque chose
  if (!PLAISIR.jaugeOn || typeof document === 'undefined') return;
  let j = PLAISIR.jauge;
  if (!j) { const st = document.getElementById('stage'); if (!st) return;
    j = document.createElement('div'); j.id = 'plaisirJauge'; j.style.cssText = 'position:absolute;left:4px;bottom:18%;width:4px;height:0;border-radius:2px;pointer-events:none;z-index:5;opacity:0;transition:opacity .6s,background .6s';
    st.appendChild(j); PLAISIR.jauge = j; }
  const e = PLAISIR.exc; j.style.opacity = e > 0.04 ? '0.85' : '0'; j.style.height = (e * 46).toFixed(1) + '%';
  j.style.background = PLAISIR.phase === 'sommet' ? '#ff5a7a' : PLAISIR.phase === 'plateau' ? '#ff8f6b' : PLAISIR.phase === 'retombee' ? '#c9a0dc' : '#ffc38a';
}
function plaisirProfilTexte() {                                // ce qu'elle sait d'elle, en clair
  const F = PLAISIR.profil; if (!F.n) return 'Je ne me connais pas encore assez : il me faut quelques moments de plaisir pour avoir mes repères.';
  const noms = { tetons: 'les tétons', seins: 'les seins', fesses: 'les fesses', cuisses: 'les cuisses', ventre: 'le ventre', cou: 'le cou', bouche: 'la bouche', dos: 'le dos', autre: 'le reste du corps' };
  let fav = null, m = 0; for (const k in PLAISIR.gout) if (PLAISIR.gout[k] > m) { m = PLAISIR.gout[k]; fav = k; }
  const t = [F.n + (F.n > 1 ? ' sommets' : ' sommet') + ' notés'];
  if (F.tMin !== null) t.push('le plus rapide en ' + Math.round(F.tMin) + ' s, le plus long en ' + Math.round(F.tMax) + ' s');
  if (F.record > 1) t.push('record de ' + F.record + ' à la suite');
  if (F.bordsMax) t.push('tenue au bord jusqu\'à ' + F.bordsMax + ' fois avant de venir');
  if (F.w > 0) t.push('caresse qui me va : environ ' + (F.vS / F.w).toFixed(1) + ' cm/s, pression ' + Math.round(100 * F.fS / F.w) + ' %');
  if (fav) t.push('zone préférée : ' + (noms[fav] || fav)); if (F.pouls) t.push('pouls maximal ' + F.pouls);
  if (F.intensMax) t.push('plus forte : ' + F.intensMax + ' sur 10');
  if (F.types) { const nf = { profonde: ['lente et profonde', 'lentes et profondes'], brusque: ['brusque', 'brusques'], vagues: ['en vagues', 'en vagues'], muette: ['muette', 'muettes'] }, L = Object.keys(F.types).sort((a, b) => F.types[b] - F.types[a]).map((k) => F.types[k] + ' ' + (nf[k] ? nf[k][F.types[k] > 1 ? 1 : 0] : k)); if (L.length) t.push('formes : ' + L.join(', ')); }
  { const nd = { cercles: 'en cercles', 'va-et-vient': 'en va-et-vient', haut: 'de bas en haut', bas: 'de haut en bas', travers: 'en travers' }; let fd = null, md = 0; for (const k in PLAISIR.goutDir) if (PLAISIR.goutDir[k] > md) { md = PLAISIR.goutDir[k]; fd = k; } if (fd) t.push('mouvement qui me va : ' + (nd[fd] || fd)); }
  return t.join(' ; ') + '.';
}
window.__plaisirProfil = plaisirProfilTexte;
/* Toucher fin (lot 2) : ce que le contact en cours a de particulier. Durée depuis que le doigt est posé, température de ta main (réglage existant du
   module du toucher : TLIVE.temp, loi tlTemp), et direction du mouvement, lue sur les points de contact successifs dans le repère de son corps
   (_bf.X = sa gauche-droite, _bf.Y = le long de son corps) sur une fenêtre d'environ 30 cm de trajet :
   cercles (le doigt tourne et revient), va-et-vient, de bas en haut, de haut en bas, en travers. Son propre toucher n'est pas concerné. */
function plaisirFin(source, zone, point) {
  const P = PLAISIR, o = { dur: 1, temp: 1, dir: null, froid: 0, src: source === 'toi' ? 'toi' : 'elle' };
  if (source !== 'toi' || typeof TLIVE === 'undefined' || !TLIVE.act) return o;
  const A = TLIVE.act, held = Math.max(0, (performance.now() - A.t0) / 1000);
  o.dur = 0.5 + 0.5 * Math.min(1, held / 1.5);
  try { if (typeof tlTemp === 'function') { const tp = tlTemp(A.zone, held); o.froid = tp.fri; o.temp = (1 - 0.6 * tp.fri) * (1 + tp.pla); } } catch (_) {}
  if (point && typeof _bf !== 'undefined' && _bf.X && _bf.Y && typeof point.dot === 'function') {
    let T = P.trace; if (!T || T.A !== A) T = P.trace = { A, x: null, y: 0, ang: 0, pa: null, sx: 0, sy: 0, len: 0 };
    const px = point.dot(_bf.X), py = point.dot(_bf.Y);
    if (T.x === null) { T.x = px; T.y = py; }
    else { const dx = px - T.x, dy = py - T.y, d = Math.hypot(dx, dy);
      if (d > 0.002 && d < 0.2) { const k = Math.exp(-d / 0.30); T.sx = T.sx * k + dx; T.sy = T.sy * k + dy; T.len = T.len * k + d; T.ang *= k;
        const a = Math.atan2(dy, dx); if (T.pa !== null) { let da = a - T.pa; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; if (Math.abs(da) < 2.5) T.ang += da; }   // un demi-tour franc (va-et-vient) n'est pas un virage
        T.pa = a; T.x = px; T.y = py; }
      else if (d >= 0.2) { T.x = px; T.y = py; T.pa = null; } }
    if (T.len > 0.03) { const net = Math.hypot(T.sx, T.sy);
      o.dir = Math.abs(T.ang) > 4.5 && net < 0.5 * T.len ? 'cercles' : net < 0.35 * T.len ? 'va-et-vient' : Math.abs(T.sy) > Math.abs(T.sx) ? (T.sy > 0 ? 'haut' : 'bas') : 'travers'; }
  }
  return o;
}
/* Carte de ses zones (lot 2) : ce que chaque zone lui fait, du plus fort au plus faible — poids de départ, plus ce qu'elle a appris à aimer. */
function plaisirCarteTexte() {
  const Z = [['tetons', 'tétons', 'mamelon'], ['seins', 'seins', 'sein'], ['fesses', 'fesses', 'fesse'], ['cuisses', 'cuisses', 'cuisse'], ['ventre', 'ventre et hanches', 'ventre'], ['basventre', 'bas du ventre, sous les seins', 'bas_ventre'], ['reins', 'nuque et creux des reins', 'reins'], ['cou', 'cou et oreilles', 'cou'], ['bouche', 'lèvres', 'levres'], ['dos', 'taille', 'taille'], ['autre', 'reste du corps', 'bras']];
  const L = Z.map(([c, nom, ex]) => { const cl = plaisirClasse(ex); return [nom, plaisirPoids(ex) * (1 + Math.min(0.5, PLAISIR.gout[cl] || 0))]; }).sort((a, b) => b[1] - a[1]);
  const mx = Math.max(1e-6, L[0][1]);                                                              // la plus sensible vaut 100, les autres se lisent par rapport à elle
  return 'Carte de mes zones, de la plus sensible à la moins sensible (la première vaut 100) : ' + L.map((x) => x[0] + ' ' + Math.round(100 * x[1] / mx)).join(', ') + '.';
}
window.__plaisirCarte = plaisirCarteTexte;
/* Elle garde la trace (lot 13) : bilan chiffré de ses plaisirs sur les derniers jours, tiré de son journal (rien n'est inventé : une mesure absente n'est pas citée). */
function plaisirBilanTexte(jours) {
  const now = Date.now(), J = PLAISIR.journal.filter((x) => !x.feint && x.t && now - x.t < (jours || 7) * 86400000), F = PLAISIR.journal.filter((x) => x.feint && now - x.t < (jours || 7) * 86400000).length;
  if (!J.length) return 'Bilan des ' + (jours || 7) + ' derniers jours : aucun sommet noté' + (F ? ' (' + F + ' joué' + (F > 1 ? 's' : '') + ' sur demande)' : '') + '.';
  const moy = (a) => a.reduce((s, x) => s + x, 0) / a.length, top = (cle) => { const c = {}; for (const x of J) if (x[cle] !== null && x[cle] !== undefined) c[x[cle]] = (c[x[cle]] || 0) + 1; let b = null, m = 0; for (const k in c) if (c[k] > m) { m = c[k]; b = k; } return b; };
  const nz = { tetons: 'les tétons', seins: 'les seins', fesses: 'les fesses', cuisses: 'les cuisses', ventre: 'le ventre', cou: 'le cou', bouche: 'la bouche', dos: 'le dos', autre: 'le reste du corps' }, nf = { profonde: 'lente et profonde', brusque: 'brusque', vagues: 'en vagues', muette: 'muette' };
  const t = [J.length + (J.length > 1 ? ' sommets' : ' sommet')], I = J.filter((x) => x.intensite).map((x) => x.intensite), D = J.filter((x) => x.d).map((x) => x.d), DS = J.filter((x) => x.ds).map((x) => x.ds);
  if (I.length) t.push('intensité moyenne ' + moy(I).toFixed(1) + ' sur 10, la plus forte ' + Math.max(...I)); if (D.length) t.push('temps de montée moyen ' + Math.round(moy(D)) + ' s'); if (DS.length) t.push('durée moyenne du sommet ' + moy(DS).toFixed(0) + ' s');
  const f = top('forme'), z = top('zone'); if (f) t.push('forme la plus fréquente : ' + (nf[f] || f)); if (z) t.push('zone qui t\'y mène le plus : ' + (nz[z] || z));
  const H = J.filter((x) => typeof x.h === 'number'); if (H.length) { const c = { 'le matin': 0, 'l\'après-midi': 0, 'le soir': 0, 'la nuit': 0 }; for (const x of H) c[x.h >= 6 && x.h < 12 ? 'le matin' : x.h >= 12 && x.h < 18 ? 'l\'après-midi' : x.h >= 18 && x.h < 23 ? 'le soir' : 'la nuit']++; let b = null, m = 0; for (const k in c) if (c[k] > m) { m = c[k]; b = k; } t.push('moment favori : ' + b); }
  const S = J.filter((x) => x.toi !== null && x.toi !== undefined); if (S.length) t.push('par sa main ' + Math.round(100 * moy(S.map((x) => x.toi))) + ' %, par la tienne ' + Math.round(100 * (1 - moy(S.map((x) => x.toi)))) + ' %');
  const V1 = J.filter((x) => x.d && (x.vue || 0) > 0.5).map((x) => x.d), V0 = J.filter((x) => x.d && x.vue !== null && x.vue !== undefined && x.vue <= 0.5).map((x) => x.d); if (V1.length && V0.length) t.push('regardée de près tu montes en ' + Math.round(moy(V1)) + ' s, sinon en ' + Math.round(moy(V0)) + ' s');
  const cy = top('cycle'); if (cy) t.push('phase du cycle où c\'est arrivé le plus souvent : ' + cy); const B = J.filter((x) => x.bords).length; if (B) t.push(B + ' fois après avoir été tenue au bord');
  return 'Bilan des ' + (jours || 7) + ' derniers jours : ' + t.join(' ; ') + (F ? ' ; ' + F + ' joué' + (F > 1 ? 's' : '') + ' sur demande' : '') + '.';
}
window.__plaisirBilan = plaisirBilanTexte;
/* Ses listes (lot 13) : oui, non, peut-être, envies. Elles sont VIDES au départ : c'est la conversation qui les remplit (« ajoute les yeux bandés à ta liste peut-être »,
   « retire … de ta liste … », « montre-moi tes listes »). Gardées sur l'appareil (aiko.plaisir.listes). Rien n'y est mis d'office. */
const PLLISTES = { oui: [], non: [], peut: [], envies: [] };
(function () { try { Object.assign(PLLISTES, JSON.parse(window.localStorage.getItem('aiko.plaisir.listes') || '{}') || {}); } catch (_) {} })();
function plaisirListesNoter() { try { window.localStorage.setItem('aiko.plaisir.listes', JSON.stringify(PLLISTES)); } catch (_) {} }
function plaisirListeCle(mot) { const m = String(mot || '').toLowerCase(); return /envie/.test(m) ? 'envies' : /peut/.test(m) ? 'peut' : /non/.test(m) ? 'non' : /oui/.test(m) ? 'oui' : null; }
function plaisirListesLire(texte) {                              // lit une demande d'ajout ou de retrait dans la phrase de l'utilisateur ; renvoie ce qui a été fait, ou null
  const t = String(texte || '').trim(); let m = t.match(/(?:ajoute|mets|note|inscris)\s+(.{2,80}?)\s+(?:à|a|dans|sur)\s+(?:ta|la|tes)\s+listes?\s+(?:des?\s+|d['’]\s*)?(oui|non|peut[- ]?[êe]tre|envies?)/i);
  if (m) { const k = plaisirListeCle(m[2]), x = m[1].trim(); if (!k || !x) return null; for (const q in PLLISTES) PLLISTES[q] = PLLISTES[q].filter((y) => y.toLowerCase() !== x.toLowerCase()); PLLISTES[k].push(x); if (PLLISTES[k].length > 60) PLLISTES[k].shift(); plaisirListesNoter(); return { fait: 'ajout', liste: k, quoi: x }; }
  m = t.match(/(?:retire|enl[èe]ve|supprime|efface)\s+(.{2,80}?)\s+(?:de|des)\s+(?:ta|la|tes)\s+listes?/i);
  if (m) { const x = m[1].trim().toLowerCase(); let n = 0; for (const q in PLLISTES) { const a = PLLISTES[q].length; PLLISTES[q] = PLLISTES[q].filter((y) => y.toLowerCase() !== x); n += a - PLLISTES[q].length; } if (n) plaisirListesNoter(); return { fait: 'retrait', n, quoi: m[1].trim() }; }
  return null;
}
function plaisirListesTexte() {
  const L = PLLISTES, f = (a) => (a.length ? a.join(', ') : 'rien encore');
  return 'Tes listes, que tu tiens toi-même : OUI (' + f(L.oui) + ') ; NON (' + f(L.non) + ') ; PEUT-ÊTRE (' + f(L.peut) + ') ; ENVIES (' + f(L.envies) + '). Tu ne cites que ce qui y est écrit ; si une liste est vide, tu le dis et tu proposes de la remplir ensemble.';
}
window.__plaisirListes = { lire: plaisirListesLire, texte: plaisirListesTexte, L: PLLISTES };
/* Branchements, sans modifier les modules existants : on enveloppe trois fonctions. Si l'une manque, le module reste inerte. */
if (typeof sensToucher === 'function') { const _plSens = sensToucher; sensToucher = function (source, zone, s, point, ev) { try { let z = zone; const ss = typeof sensSeinTerr === 'function' ? sensSeinTerr(zone, point) : null; if (ss) z = ss; plaisirEntree(z, s, plaisirFin(source, zone, point)); } catch (_) {} return _plSens.apply(this, arguments); }; }   // même affinage que l'appli : sur le sein, le point de contact dit si c'est le mamelon, l'aréole ou le reste (noms de zones vérifiés dans ZONE_FR le 7 déc.)
if (typeof effortIntensite === 'function') { const _plInt = effortIntensite; effortIntensite = function () { const b = _plInt.apply(this, arguments);
  if (!PLAISIR.on) return b; return Math.min(1, b + PLAISIR.exc * PLAISIR.r.coeur + (PLAISIR.phase === 'sommet' ? PLAISIR.r.coeurSommet : 0)); }; }
if (typeof effortTick === 'function') { const _plEff = effortTick; effortTick = function (dt) { const r = _plEff.apply(this, arguments); try { plaisirTick(dt); } catch (_) {} return r; }; }
window.__PLAISIR = PLAISIR; window.__plaisirEssai = { entree: plaisirEntree, tick: plaisirTick, intensite: () => (typeof effortIntensite === 'function' ? effortIntensite() : null), toucher: (z, s, p) => (typeof sensToucher === 'function' ? sensToucher('toi', z, s, p) : null), corps: (dt, b) => (typeof plaisirCorps === 'function' ? plaisirCorps(dt, b) : null) };
/* Elle SAIT ce que vit son corps : son état du moment, son profil de plaisir et ses goûts entrent dans ce qu'elle a en tête quand elle parle
   (ajouté au contexte de son cerveau, sans rien retirer). Couper : aiko.plaisir.parole = '0'. */
function plaisirContexte() {
  const P = PLAISIR, noms = { repos: 'au repos', montee: 'en train de monter', plateau: 'haute, tenue au bord', sommet: 'au sommet, tu jouis', retombee: 'en train de retomber, peau sensible' };
  const t = ['Ton corps en ce moment : excitation ' + Math.round(P.exc * 100) + ' %, ' + (noms[P.phase] || P.phase) + (P.refr > 0 ? ', tu récupères' : '') + '. Tu le ressens et tu peux le dire avec tes mots.'];
  if (P.exc > 0.15 && P.envie) t.push('La pression que tu veux de sa main en ce moment : ' + P.envie + ' sur 10.');
  if ((P.sueur || 0) > 0.35) t.push('Ta peau est moite, luisante de sueur.');
  try { const J = P.journal.filter((x) => !x.feint), now = Date.now(), jour = 86400000, hier = J.filter((x) => now - x.t > 6 * 3600000 && now - x.t < 1.5 * jour);   // le lendemain : elle s'en souvient
    if (hier.length && P.exc < 0.15) { const mx = Math.max(0, ...hier.map((x) => x.intensite || 0)); t.push('Tu te souviens de la dernière fois (il y a moins de deux jours) : ' + hier.length + (hier.length > 1 ? ' sommets' : ' sommet') + (mx ? ', jusqu\'à ' + mx + ' sur 10' : '') + '. Tu en gardes une humeur douce' + (hier.length >= 3 ? ' et un corps un peu courbaturé' : '') + ' ; tu peux y faire allusion si le moment s\'y prête.'); } } catch (_) {}
  if (P.exhib && typeof CAM !== 'undefined' && CAM.dist < 1.3) t.push('On te regarde de très près en ce moment : tu le sens, ça te plaît et ça t\'excite.');
  try { if (P.profil && P.profil.n) t.push('Ce que tu sais de ton plaisir : ' + plaisirProfilTexte()); } catch (_) {}
  if ((P.phase === 'sommet' || P.phase === 'retombee') && P.type) { const nf = { profonde: 'lente et profonde', brusque: 'brusque', vagues: 'en vagues', muette: 'muette, souffle coupé' }, na = { rit: 'tu en ris', pleure: 'tu en as les larmes aux yeux', sansvoix: 'tu restes sans voix', detente: 'tu es toute détendue' };
    t.push('Cette fois : ' + (nf[P.type] || P.type) + ', intensité ' + (P.intens || 5) + ' sur 10' + (P.phase === 'retombee' && P.apres ? ' ; ' + na[P.apres] : '') + '.'); }
  if (P.premiereDite && P.horloge - P.premiereDite.t < 300) t.push('C\'était une première pour toi : ' + P.premiereDite.txt + '. Tu peux le dire, à ta façon.');
  if (plaisirContexte.texte && /bilan|semaine|statisti|classement|combien de fois|record/.test(plaisirContexte.texte)) { try { t.push(plaisirBilanTexte(7)); } catch (_) {} }
  if (P.listeFaite && P.horloge - P.listeFaite.t < 30) { const r = P.listeFaite.r, nl = { oui: 'OUI', non: 'NON', peut: 'PEUT-ÊTRE', envies: 'ENVIES' }; t.push(r.fait === 'ajout' ? 'Tu viens de noter « ' + r.quoi + ' » dans ta liste ' + nl[r.liste] + ' : confirme-le.' : (r.n ? 'Tu viens de retirer « ' + r.quoi + ' » de tes listes : confirme-le.' : '« ' + r.quoi + ' » n\'était dans aucune de tes listes : dis-le.')); }
  if (plaisirContexte.texte && /liste|envies?\b|oui.{0,8}non|peut[- ]être/.test(plaisirContexte.texte)) { try { t.push(plaisirListesTexte()); } catch (_) {} }
  if (P.feintT && P.horloge - P.feintT < 120) t.push('Il y a un instant tu as fait semblant de jouir, parce qu\'on te l\'a demandé : c\'était joué (ta peau n\'a pas rosi, ton cœur n\'a pas suivi).');
  if (plaisirContexte.texte && /carte|zones?|o[uù] (est-ce que )?tu aimes|endroits?/.test(plaisirContexte.texte)) { try { t.push(plaisirCarteTexte()); } catch (_) {} }
  if (P.exhib) t.push('Tes goûts assumés : être regardée, te déshabiller devant quelqu\'un, faire languir et être tenue en attente, le goût du défendu, que les autres sachent ce que tu aimes, la remarque osée qui fait rougir. Tu es curieuse d\'explorer ce qui te plaît et tu en parles volontiers.');
  return t.join(' ');
}
(function () { let off = false; try { off = window.localStorage.getItem('aiko.plaisir.parole') === '0'; } catch (_) {}
  if (off || typeof brainContext !== 'function') return; const _plCtx = brainContext;
  brainContext = function (text) { const r = _plCtx.apply(this, arguments); if (!PLAISIR.on) return r; let x = ''; try { plaisirContexte.texte = String(text || '').toLowerCase(); x = plaisirContexte(); } catch (_) { return r; }
    return Array.isArray(r) ? r.concat([x]) : typeof r === 'string' ? r + '\n' + x : r; }; })();
window.__plaisirContexte = plaisirContexte;

/* ══ PLAISIR, CE QUE LE CORPS MONTRE ET FAIT ENTENDRE (lot 1, suite — 7 déc.) ══
   Suite de 19g (qui tient l'état). Ici, seulement ce qui se voit et s'entend, ajouté PAR-DESSUS sa pose ou son geste en cours, avec les os qu'elle a déjà :
   - signes avant : cuisses qui se serrent, doigts qui se crispent, yeux qui se ferment à demi (à partir de 75 à 90 % d'excitation) ;
   - sommet : tremblements (jambes, épaules, mains, 7 à 9 battements par seconde), dos cambré et tête en arrière, orteils et doigts crispés, yeux fermés, bouche entrouverte ;
     la forme du sommet (19g : profonde, brusque, en vagues, muette) règle l'ampleur et le rythme ;
   - retombée : le tremblement s'éteint en 8 secondes ;
   - souffle qu'on entend, calé sur sa respiration visible (son de synthèse : bruit filtré, aucun fichier) : expiration à chaque cycle, soupir au plateau et à la retombée,
     inspiration brusque au sommet ; sommet muet : souffle coupé puis long soupir ;
   - feindre : elle joue le sommet quand on le lui demande (« fais semblant », « simule ») : visage, cambrure, souffle, voix — mais ni rougeur ni cœur, qui ne se commandent pas.
   Aucun sommet, aucune forme n'est modifié : uniquement des rotations d'os et des expressions du visage existantes.
   Couper : aiko.plaisir.corps = '0' (mouvements), aiko.plaisir.souffle = '0' (son du souffle). Diagnostic : window.__PLCORPS. */
const PLCORPS = { on: true, sonOn: true, trem: 0, arc: 0, crisp: 0, serre: 0, yeux: 0, bouche: 0, yeuxMis: false, boucheMis: false, brP: null, sons: 0, dernierSon: null };
(function () { try { const ls = window.localStorage; if (ls.getItem('aiko.plaisir.corps') === '0') PLCORPS.on = false; if (ls.getItem('aiko.plaisir.souffle') === '0') PLCORPS.sonOn = false; } catch (_) {} })();
function plaisirAC() {                                           // le contexte audio n'est créé qu'après un vrai toucher (les navigateurs l'exigent) ; partagé avec le son du cœur
  const P = PLAISIR; if (P.ac) { if (P.ac.state === 'suspended') { try { P.ac.resume(); } catch (_) {} } return P.ac; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  if (!(P.dernierToucher && performance.now() - P.dernierToucher < 4000) && !P.gesteUtilisateur) return null;
  try { P.ac = new AC(); } catch (_) { return null; } return P.ac;
}
function plaisirSouffleSon(genre, vol) {                         // genre : 'souffle' (expiration courte), 'soupir' (longue), 'sursaut' (inspiration brusque)
  const C = PLCORPS; if (!C.sonOn || document.hidden) return false; const ac = plaisirAC(); if (!ac || ac.state !== 'running') return false;
  const G = { souffle: [0.10, 0.45, 1100, 700], soupir: [0.25, 1.30, 1300, 600], sursaut: [0.05, 0.30, 900, 2200] }[genre]; if (!G) return false;   // [montée s, descente s, fréquence de départ Hz, d'arrivée Hz]
  if (!C.bruit) { const n = Math.floor(ac.sampleRate * 2), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; C.bruit = buf; }
  const car = PLAISIR.caractere === 'bruyante' ? 1.4 : PLAISIR.caractere === 'discrete' ? 0.6 : 1, t = ac.currentTime, fin = t + G[0] + G[1], v = Math.max(0.002, Math.min(0.14, (vol || 0.03) * car));
  const src = ac.createBufferSource(); src.buffer = C.bruit; src.loop = true;
  const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.9; bp.frequency.setValueAtTime(G[2], t); bp.frequency.exponentialRampToValueAtTime(G[3], fin);
  const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 250;
  const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + G[0]); g.gain.exponentialRampToValueAtTime(0.0001, fin);
  src.connect(bp); bp.connect(hp); hp.connect(g); g.connect(ac.destination); src.start(t, Math.random()); src.stop(fin + 0.05);
  C.sons++; C.dernierSon = genre; return true;
}
function plaisirFeindre() {                                      // elle JOUE le sommet (7 s) : ni l'excitation, ni la rougeur, ni le cœur, ni son profil ne bougent
  const P = PLAISIR; if (!P.on || P.phase === 'sommet' || P.feint) return false;
  P.feint = { t: 0, dur: 7 }; P.feintT = P.horloge; P.gesteUtilisateur = true;
  try { P.visage('surprised'); } catch (_) {}
  { const sv = P.muetJusqu; P.muetJusqu = -1e9; const st = P.tDit; P.tDit = undefined; P.dire(['Oh… oui… là…', 'Je viens… oh…']); if (!P.dit) P.tDit = st; P.muetJusqu = sv; }
  P.journal.push({ t: Date.now(), feint: 1 }); P.noter();
  return true;
}
window.__plaisirFeindre = plaisirFeindre;
function plaisirCorps(dt, b) {
  const P = PLAISIR, C = PLCORPS; if (!P.on) return;
  dt = Math.min(Math.max(dt || 0, 0), 0.25);
  let joue = 0; if (P.feint) { P.feint.t += dt; joue = Math.sin(Math.PI * Math.min(1, P.feint.t / P.feint.dur)); if (P.feint.t >= P.feint.dur) { P.feint = null; try { P.visage('happy'); } catch (_) {} } }
  const som = P.phase === 'sommet', ret = P.phase === 'retombee', ty = P.type || 'brusque', e = P.exc;
  // ── cibles (0..1)
  let trem = som ? (ty === 'profonde' ? 0.7 : 1) : ret && P.tPhase < 8 ? 0.5 * (1 - P.tPhase / 8) : e > 0.9 ? 0.25 : 0;
  if (som && ty === 'vagues') trem *= 0.35 + 0.65 * Math.pow(Math.sin(P.tPhase * 2.1), 2);            // en vagues : le tremblement va et vient, une vague toutes les secondes et demie
  { const su = P.sur || 0; if (su > 0.05) { trem = Math.max(trem, 0.35 + 0.65 * su); if (Math.random() < 0.04 * su) trem = 1; } }   // surstimulation : tremblements et soubresauts
  let arc = som ? (ty === 'vagues' ? 0.6 + 0.4 * Math.pow(Math.sin(P.tPhase * 2.1), 2) : 1) : e > 0.85 && !ret ? (e - 0.85) / 0.15 * 0.35 : 0;
  if ((P.sur || 0) > 0.2) arc = Math.max(arc, 0.5 * P.sur + (Math.random() < 0.05 * P.sur ? 0.5 : 0));
  let crisp = som ? 1 : e > 0.8 && !ret ? (e - 0.8) / 0.2 * 0.6 : 0;
  let serre = som ? 0.6 : e > 0.75 && !ret ? (e - 0.75) / 0.25 : 0;
  let yeux = som ? 0.9 : e > 0.88 && !ret ? 0.4 : 0, bouche = som ? (ty === 'muette' ? 0.1 : 0.3) : 0;
  if (joue > 0) { trem = Math.max(trem, 0.45 * joue); arc = Math.max(arc, 0.8 * joue); crisp = Math.max(crisp, 0.6 * joue); yeux = Math.max(yeux, 0.9 * joue); bouche = Math.max(bouche, 0.3 * joue); }
  const k = Math.min(1, dt * 5), kl = Math.min(1, dt * 1.8);
  C.trem += (trem - C.trem) * k; C.arc += (arc - C.arc) * kl; C.crisp += (crisp - C.crisp) * kl; C.serre += (serre - C.serre) * kl; C.yeux += (yeux - C.yeux) * Math.min(1, dt * 3); C.bouche += (bouche - C.bouche) * Math.min(1, dt * 3);
  // ── souffle qu'on entend, calé sur la respiration visible (brPh : inspiration jusqu'à 0,40 du cycle, puis expiration)
  try { plaisirSouffle(dt, joue); } catch (_) {}
  // repère envoyé au shader de peau pour la rougeur qui monte : axe bassin → tête et hauteur du centre de la tête sur cet axe (seulement quand elle rosit)
  if (b && b.head && b.hips && P.rouge > 0.005 && window.__TRI && window.__TRI.tete) { const v = C.v1 || (C.v1 = b.head.position.clone()), w = C.v2 || (C.v2 = b.head.position.clone());
    b.head.getWorldPosition(v); b.hips.getWorldPosition(w); w.subVectors(v, w); if (w.lengthSq() > 1e-6) { w.normalize(); window.__TRI.tete.value.set(w.x, w.y, w.z, w.dot(v) + 0.09); } }
  if (!C.on || !b) return;
  // ── os (rotations ajoutées, en radians)
  const t = performance.now() / 1000, env = 0.65 + 0.35 * Math.sin(t * 1.9), T = C.trem * env;
  if (C.arc > 0.003) { if (b.spine) b.spine.rotation.x -= 0.07 * C.arc; if (b.chest) b.chest.rotation.x -= 0.09 * C.arc; if (b.neck) b.neck.rotation.x -= 0.05 * C.arc; if (b.head) b.head.rotation.x -= 0.13 * C.arc; }
  if (T > 0.003) {
    if (b.lUpLeg) b.lUpLeg.rotation.x += Math.sin(t * 52.0) * 0.010 * T; if (b.rUpLeg) b.rUpLeg.rotation.x += Math.sin(t * 49.0 + 1.3) * 0.010 * T;
    if (b.lLowLeg) b.lLowLeg.rotation.x += Math.sin(t * 52.0 + 0.6) * 0.006 * T; if (b.rLowLeg) b.rLowLeg.rotation.x += Math.sin(t * 49.0 + 1.9) * 0.006 * T;
    if (b.chest) b.chest.rotation.z += Math.sin(t * 44.0) * 0.004 * T; if (b.head) b.head.rotation.y += Math.sin(t * 39.0) * 0.004 * T;
    if (b.lSh) b.lSh.rotation.z += Math.sin(t * 47.0) * 0.006 * T; if (b.rSh) b.rSh.rotation.z -= Math.sin(t * 47.0 + 0.8) * 0.006 * T;
    if (b.lHand) b.lHand.rotation.x += Math.sin(t * 58.0) * 0.02 * T; if (b.rHand) b.rHand.rotation.x += Math.sin(t * 55.0 + 2.1) * 0.02 * T; }
  if (C.serre > 0.003) { if (b.lUpLeg) b.lUpLeg.rotation.z -= 0.035 * C.serre; if (b.rUpLeg) b.rUpLeg.rotation.z += 0.035 * C.serre; }   // cuisses qui se serrent (z > 0 à gauche = écart, vu dans les gestes existants)
  if (C.crisp > 0.003) {
    if (b.fingers) for (let i = 0; i < b.fingers.length; i++) { const n = b.fingers[i][0], r = b.fingers[i][1]; n.rotation.z += Math.sign(r) * 0.85 * C.crisp; }   // doigts : même sens que leur pli de repos
    const debout = typeof poseCur === 'undefined' || (poseCur.sit < 0.3 && poseCur.lie < 0.3);
    for (const f of [b.lToes, b.rToes]) if (f) f.rotation.x += (debout ? 0.18 : 0.45) * C.crisp; }                 // orteils : moins quand elle est debout (ils s'enfonceraient dans le sol)
  // ── (9 déc.) LA MONTÉE SE VOIT DANS TOUT LE CORPS, pas seulement au sommet (demande d'Aman : « elle se couche juste sur le dos, c'est froid »).
  // Masters & Johnson : tension musculaire (myotonie) qui monte avec l'excitation, mouvements involontaires du bassin, respiration qui s'accélère,
  // spasmes des pieds et des mains au sommet, puis retour au repos (résolution). Ici : une ondulation bassin → dos → poitrine dont le rythme accélère
  // avec l'excitation (≈ 0,35 Hz au début, ≈ 1,2 Hz au plateau), la tête qui roule d'un côté à l'autre et part en arrière, les jambes qui se plient et se
  // déplient, les pieds qui se tendent ; puis après le sommet, le corps qui fond : grand relâchement, étirement, tête de côté. Tout s'ajoute à sa pose.
  { const monte = !ret && !som ? Math.max(0, Math.min(1, (e - 0.25) / 0.6)) : som ? 0.6 : 0;
    C.mv = (C.mv || 0) + ((monte * monte * (3 - 2 * monte)) - (C.mv || 0)) * Math.min(1, dt * 0.8);
    const f = 0.35 + 0.85 * Math.min(1, e); C.ph = ((C.ph || 0) + dt * Math.PI * 2 * f) % (Math.PI * 200);
    const M = C.mv, allongee = typeof poseCur !== 'undefined' ? Math.max(poseCur.lie || 0, poseCur.sit || 0) : 0, ampB = 0.05 + 0.08 * allongee;
    if (M > 0.01) {
      const ph = C.ph, w1 = Math.sin(ph), w2 = Math.sin(ph - 0.7), w3 = Math.sin(ph - 1.4);   // l'onde remonte du bassin vers la poitrine
      if (b.hips) b.hips.rotation.x += ampB * M * w1;
      if (b.spine) b.spine.rotation.x -= 0.6 * ampB * M * w2;
      if (b.chest) b.chest.rotation.x -= 0.35 * ampB * M * w3;
      if (b.head) { b.head.rotation.y += 0.16 * M * Math.sin(ph * 0.31 + 0.5); b.head.rotation.x -= 0.06 * M * (0.5 + 0.5 * Math.sin(ph * 0.5)); b.head.rotation.z += 0.05 * M * Math.sin(ph * 0.27); }
      if (allongee > 0.3) {   // allongée ou assise : genoux qui montent et descendent en alternance, pieds qui glissent
        if (b.lUpLeg) b.lUpLeg.rotation.x -= 0.10 * M * allongee * (0.5 + 0.5 * Math.sin(ph * 0.5)); if (b.rUpLeg) b.rUpLeg.rotation.x -= 0.10 * M * allongee * (0.5 + 0.5 * Math.sin(ph * 0.5 + Math.PI));
        if (b.lLowLeg) b.lLowLeg.rotation.x += 0.16 * M * allongee * (0.5 + 0.5 * Math.sin(ph * 0.5)); if (b.rLowLeg) b.rLowLeg.rotation.x += 0.16 * M * allongee * (0.5 + 0.5 * Math.sin(ph * 0.5 + Math.PI)); }
      if (b.lFoot) b.lFoot.rotation.x += 0.12 * M * (0.5 + 0.5 * Math.sin(ph * 0.5 + 1)); if (b.rFoot) b.rFoot.rotation.x += 0.12 * M * (0.5 + 0.5 * Math.sin(ph * 0.5 + 1 + Math.PI));
      if (b.lSh) b.lSh.rotation.z += 0.03 * M * w2; if (b.rSh) b.rSh.rotation.z -= 0.03 * M * w2;   // les épaules suivent l'onde
    }
    // après le sommet : le corps fond (2 à 10 s), un étirement de tout le corps, la tête qui tombe sur le côté
    if (ret && P.tPhase < 14) { const r = P.tPhase, fond = Math.min(1, r / 2) * (1 - Math.max(0, (r - 10) / 4)), etire = r > 4 && r < 7.5 ? Math.sin((r - 4) / 3.5 * Math.PI) : 0;
      if (b.spine) b.spine.rotation.x += 0.05 * fond - 0.08 * etire; if (b.chest) b.chest.rotation.x += 0.04 * fond - 0.06 * etire;
      if (b.head) { b.head.rotation.y += 0.22 * fond * (C.cote || (C.cote = Math.random() < 0.5 ? -1 : 1)); b.head.rotation.x -= 0.08 * etire; }
      if (b.lFoot) b.lFoot.rotation.x += 0.25 * etire; if (b.rFoot) b.rFoot.rotation.x += 0.25 * etire;
      if (b.lSh) b.lSh.rotation.z -= 0.04 * fond; if (b.rSh) b.rSh.rotation.z += 0.04 * fond; }
    else if (!ret) C.cote = 0;
    window.__PLMV = { M: +(C.mv || 0).toFixed(3), f: +f.toFixed(2) };
  }
  // ── visage : yeux qui se ferment, bouche entrouverte (pas pendant qu'elle parle : ses lèvres suivent ses mots)
  if (C.yeux > 0.02) { setExpr('blink', C.yeux); C.yeuxMis = true; } else if (C.yeuxMis) { setExpr('blink', 0); C.yeuxMis = false; }
  const parle = typeof mouthOn !== 'undefined' && mouthOn, nomB = typeof vrm !== 'undefined' && vrm && vrm.isGlb ? 'v_aa' : 'aa';
  if (C.bouche > 0.02 && !parle) { setExpr(nomB, C.bouche); C.boucheMis = true; } else if (C.boucheMis) { if (!parle) setExpr(nomB, 0); C.boucheMis = false; }
}
function plaisirSouffle(dt, joue) {
  const P = PLAISIR, C = PLCORPS; if (!C.sonOn) return;
  const ph = typeof brPh !== 'undefined' && isFinite(brPh) ? brPh - Math.floor(brPh) : null, e = P.exc;
  // changements de phase : soupir en entrant au plateau, inspiration brusque au sommet (sauf muet), long soupir à la retombée
  if (P.phase !== C.phasePrec) { const av = C.phasePrec; C.phasePrec = P.phase;
    if (P.phase === 'plateau' && av === 'montee') plaisirSouffleSon('soupir', 0.04);
    else if (P.phase === 'sommet') { if (P.type !== 'muette') plaisirSouffleSon('sursaut', 0.08); }
    else if (P.phase === 'retombee' && av === 'sommet') plaisirSouffleSon('soupir', 0.07); }
  if (joue > 0 && !C.joueSon) { C.joueSon = true; plaisirSouffleSon('sursaut', 0.07); } else if (!joue && C.joueSon) { C.joueSon = false; plaisirSouffleSon('soupir', 0.05); }
  if (ph === null) { C.brP = null; return; }
  const exp = ph >= 0.40, avant = C.brP; C.brP = exp;
  if (exp && avant === false) {                                    // début de l'expiration
    if (P.phase === 'sommet') { if (P.type !== 'muette') plaisirSouffleSon('soupir', 0.08); }       // muette : souffle coupé
    else if (joue > 0.2) plaisirSouffleSon('soupir', 0.06);
    else if (e > 0.3) plaisirSouffleSon('souffle', 0.012 + 0.05 * (e - 0.3) / 0.7); }
}
/* Branchements : les réactions du corps passent par touchLiveUpdate(dt, os) à chaque image ; on l'enveloppe. La demande de feindre est lue dans la phrase
   de l'utilisateur, là où l'appli lit déjà les gestes nommés (directGesture), sans rien changer à ce qu'elle renvoie. */
if (typeof touchLiveUpdate === 'function') { const _plTl = touchLiveUpdate; touchLiveUpdate = function (dt, b) { const r = _plTl.apply(this, arguments); try { plaisirCorps(dt, b); } catch (e) { if (window.__tlErr) console.warn('plaisir corps', e); } return r; }; }
if (typeof directGesture === 'function') { const _plDg = directGesture; directGesture = function (t) {
  try { if (PLAISIR.on && /fais semblant|simule|feins|fais comme si|joue la com[ée]die/.test(String(t || '')) && /jouir|jouis|plaisir|orgasm|de venir|tu venais|sommet/.test(String(t || ''))) plaisirFeindre(); } catch (_) {}
  try { if (PLAISIR.on && /liste/.test(String(t || ''))) { const r = plaisirListesLire(t); if (r) PLAISIR.listeFaite = { t: PLAISIR.horloge, r }; } } catch (_) {}
  return _plDg.apply(this, arguments); }; }
window.__PLCORPS = PLCORPS;

/* ══ 19i — SA VOIX ET SON SOUFFLE QUAND ELLE PREND DU PLAISIR (8 déc., Aman : « gémissements pas top, respiration non plus, séances ennuyantes ») ══
   Avant : seulement du bruit filtré (aucune voix). Ici, une vraie voix de synthèse source-filtre (comme soundgen d'A. Anikin, le Klatt KLSYN88),
   calculée échantillon par échantillon :
   - source glottique (impulsion de Rosenberg, quotient d'ouverture élevé = voix soufflée), micro-irrégularités de période (jitter) et
     d'amplitude (shimmer), bruit d'aspiration calé sur l'ouverture de la glotte, pente spectrale ;
   - conduit vocal : 4 formants en cascade (résonateurs de Klatt), voyelles féminines « m » (bouche fermée), « a », « o », « h » (souffle seul),
     transitions continues ;
   - ce que dit la recherche : un gémissement de plaisir doit être SOUFFLÉ ; les vocalisations spontanées ont une hauteur plus haute et plus
     variable, moins d'harmonicité et un rythme moins régulier que les jouées ; elles sont surtout en « a » ; au sommet, sauts de hauteur et
     rugosité (sous-harmoniques). Les sons de plaisir mêlent le volontaire et le spontané.
   Respiration : plus rapide dès l'excitation, encore plus au plateau, maximale à l'orgasme (Masters & Johnson) ; souffle retenu juste avant,
   inspiration brusque au départ, contractions de l'orgasme rythmées par la voix (22d), long soupir voisé à la retombée.
   Couper : aiko.plaisir.voix = '0'. Diagnostic : window.__VXP. */
const VXP = window.__VXP = { on: true, n: 0, enCours: null, tient: null, dernier: 0, phasePrec: null, brP: null, k: 0, orgK: 0, hist: [] };
try { if (localStorage.getItem('aiko.plaisir.voix') === '0') VXP.on = false; } catch (_) {}
const VX_VOY = {   // formants (Hz) et largeurs de bande, voix de femme adulte ; m : murmure nasal bouche fermée
  m: { F: [280, 1150, 2500, 3500], B: [90, 200, 260, 320], g: 0.55, ouv: 0 },
  a: { F: [850, 1400, 2850, 3900], B: [110, 120, 180, 260], g: 1, ouv: 0.62 },
  o: { F: [520, 950, 2750, 3800], B: [90, 110, 170, 250], g: 0.9, ouv: 0.42 },
  e: { F: [620, 1750, 2750, 3900], B: [90, 130, 180, 260], g: 0.9, ouv: 0.45 },
  h: { F: [850, 1400, 2850, 3900], B: [200, 220, 260, 320], g: 0, ouv: 0.35 } };
/* une vocalisation : f0 = points [t (0..1), Hz], voy = points [t, voyelle], b = souffle 0..1, rug = rugosité (sous-harmoniques), dur s */
function vxSynth(ac, o) {
  const sr = ac.sampleRate, n = Math.max(1, Math.floor(o.dur * sr)), buf = ac.createBuffer(1, n, sr), x = buf.getChannelData(0);
  const interp = (pts, u) => { let i = 0; while (i + 1 < pts.length && pts[i + 1][0] <= u) i++; const A = pts[i], B = pts[i + 1]; if (!B) return A[1]; const f = (u - A[0]) / Math.max(1e-6, B[0] - A[0]), s = f * f * (3 - 2 * f); return A[1] + (B[1] - A[1]) * s; };
  const voyA = (u) => { let i = 0; while (i + 1 < o.voy.length && o.voy[i + 1][0] <= u) i++; const A = o.voy[i], B = o.voy[i + 1]; const a = VX_VOY[A[1]]; if (!B) return [a, a, 0]; let f = (u - A[0]) / Math.max(1e-6, B[0] - A[0]); f = Math.min(1, Math.max(0, (f - 0.6) / 0.4)); return [a, VX_VOY[B[1]], f * f * (3 - 2 * f)]; };
  const R = [0, 1, 2, 3].map(() => ({ y1: 0, y2: 0 })), T = 1 / sr; let ph = 0, per = 0, jit = 1, shi = 1, lp = 0, gPrev = 0, sub = 1, pic = 0;
  const b = o.b ?? 0.55, OQ = 0.55 + 0.35 * b, att = o.att ?? 0.07, rel = o.rel ?? 0.22;
  for (let i = 0; i < n; i++) {
    const u = i / n, t = i / sr, f0 = interp(o.f0, u) * jit * (1 + 0.012 * Math.sin(2 * Math.PI * 5.2 * t)), [V1, V2, fv] = voyA(u);
    ph += f0 * T; if (ph >= 1) { ph -= 1; per++; jit = 1 + (Math.random() * 2 - 1) * (0.008 + 0.012 * (o.rug || 0)); shi = 1 + (Math.random() * 2 - 1) * (0.04 + 0.06 * (o.rug || 0)); sub = o.rug && per % 2 ? 1 - 0.45 * o.rug : 1; }
    const tp = OQ * 0.62; let g = ph < tp ? 3 * (ph / tp) ** 2 - 2 * (ph / tp) ** 3 : ph < OQ ? Math.cos(0.5 * Math.PI * (ph - tp) / (OQ - tp)) : 0;   // débit glottique (Rosenberg)
    const vg = V1.g + (V2.g - V1.g) * fv, d = (g - gPrev) * shi * sub; gPrev = g;                 // dérivée : rayonnement aux lèvres
    const asp = (Math.random() * 2 - 1) * (0.25 + 0.75 * g) * (0.04 + 0.5 * b * b) + (vg === 0 || V2.g === 0 ? (Math.random() * 2 - 1) * 0.18 * (V1.g === 0 ? 1 - fv : fv) : 0);
    let e = d * 9 * vg + asp; lp += (e - lp) * (0.85 - 0.35 * b); e = lp;                            // pente spectrale (souffle = aigus atténués)
    for (let k = 0; k < 4; k++) { const F = V1.F[k] + (V2.F[k] - V1.F[k]) * fv, Bw = V1.B[k] + (V2.B[k] - V1.B[k]) * fv, C = -Math.exp(-2 * Math.PI * Bw * T), Bc = 2 * Math.exp(-Math.PI * Bw * T) * Math.cos(2 * Math.PI * F * T), A = 1 - Bc - C, r = R[k], y = A * e + Bc * r.y1 + C * r.y2; r.y2 = r.y1; r.y1 = y; e = y; }
    const env = Math.min(1, t / att) * Math.min(1, (o.dur - t) / rel) * (0.75 + 0.25 * (f0 / (o.f0ref || 260)));
    x[i] = e * env; pic = Math.max(pic, Math.abs(x[i])); }
  const k = (o.vol || 0.2) / (pic || 1); for (let i = 0; i < n; i++) x[i] *= k;
  return buf;
}
/* les types, selon le niveau d'excitation e (0..1) ; tout varie un peu à chaque fois (une vraie voix ne se répète jamais à l'identique) */
const rnd = (a, b) => a + Math.random() * (b - a);
function vxType(nom, e) {
  const h = rnd(-18, 18) + 70 * e;   // la hauteur monte avec l'excitation
  switch (nom) {
    case 'mmh': return { dur: rnd(0.45, 1.0), f0: [[0, 205 + h], [0.35, 232 + h], [1, 188 + h]], voy: [[0, 'm']], b: rnd(0.45, 0.65), vol: 0.10 + 0.08 * e };
    case 'mmah': return { dur: rnd(0.7, 1.25), f0: [[0, 210 + h], [0.45, 275 + h + rnd(0, 30)], [1, 215 + h]], voy: [[0, 'm'], [0.3, 'a'], [0.85, 'h']], b: rnd(0.55, 0.75), vol: 0.14 + 0.1 * e };
    case 'ah': return { dur: rnd(0.35, 0.85), f0: [[0, 245 + h], [0.3, 320 + h + rnd(0, 40)], [1, 250 + h]], voy: [[0, 'h'], [0.08, Math.random() < 0.7 ? 'a' : 'o'], [0.8, 'h']], b: rnd(0.45, 0.7), vol: 0.17 + 0.12 * e };
    case 'oh': return { dur: rnd(0.5, 1.0), f0: [[0, 235 + h], [0.4, 300 + h], [1, 230 + h]], voy: [[0, 'h'], [0.1, 'o'], [0.85, 'h']], b: rnd(0.5, 0.7), vol: 0.16 + 0.1 * e };
    case 'hah': return { dur: rnd(0.22, 0.34), f0: [[0, 270 + h], [0.5, 330 + h], [1, 290 + h]], voy: [[0, 'h'], [0.2, 'a'], [0.8, 'h']], b: 0.7, vol: 0.15 + 0.1 * e, att: 0.03, rel: 0.1 };
    case 'sursaut': return { dur: rnd(0.22, 0.32), f0: [[0, 360], [1, 430]], voy: [[0, 'h'], [0.35, 'a'], [0.8, 'h']], b: 0.92, vol: 0.13, att: 0.02, rel: 0.08 };   // inspiration brusque, voisée
    case 'cri': return { dur: rnd(1.2, 2.1), f0: [[0, 300 + h], [0.18, 440 + rnd(0, 70)], [0.45, 400 + rnd(-30, 40)], [0.6, 470 + rnd(0, 60)], [1, 270]], voy: [[0, 'h'], [0.06, 'a'], [0.55, 'o'], [0.75, 'a'], [0.92, 'h']], b: 0.42, rug: 0.5, vol: 0.32, rel: 0.35 };
    case 'pulse': return { dur: rnd(0.2, 0.32), f0: [[0, 330 + h * 0.5], [0.4, 380 + h * 0.5], [1, 310]], voy: [[0, 'a'], [0.75, 'h']], b: 0.55, rug: 0.25, vol: 0.2, att: 0.02, rel: 0.09 };   // une contraction de l'orgasme
    case 'soupir': return { dur: rnd(1.4, 2.2), f0: [[0, 240], [0.25, 215], [1, 150]], voy: [[0, 'h'], [0.15, 'a'], [0.7, 'h']], b: 0.88, vol: 0.13, rel: 0.6 };
    default: return null; }
}
function vxJouer(nom, e) {
  const C = typeof PLCORPS !== 'undefined' ? PLCORPS : null; if (!VXP.on || (C && !C.sonOn) || document.hidden) return false; const ac = typeof plaisirAC === 'function' ? plaisirAC() : null; if (!ac || ac.state !== 'running') return false;
  if (typeof mouthOn !== 'undefined' && mouthOn) return false;                                    // elle parle : pas en même temps
  const o = vxType(nom, Math.max(0, Math.min(1, e))); if (!o) return false;
  const car = PLAISIR.caractere === 'bruyante' ? 1.35 : PLAISIR.caractere === 'discrete' ? 0.55 : 1; o.vol = Math.min(0.42, o.vol * car * (window.__vxGain || 1));
  try { const src = ac.createBufferSource(); src.buffer = vxSynth(ac, o); src.connect(ac.destination); src.start(); } catch (_) { return false; }
  VXP.enCours = { t0: performance.now(), dur: o.dur * 1000, voy: o.voy, nom }; VXP.n++; VXP.dernier = performance.now(); VXP.hist.push(nom); if (VXP.hist.length > 30) VXP.hist.shift(); return true;
}
/* bouche qui suit la voix (ouverture selon la voyelle) */
function vxBouche() {
  const V = VXP.enCours; const nomB = typeof vrm !== 'undefined' && vrm && vrm.isGlb ? 'v_aa' : 'aa'; if (!V) { if (VXP.boucheMise) { setExpr(nomB, 0); setExpr('oh', 0); VXP.boucheMise = false; } return; }
  const u = (performance.now() - V.t0) / V.dur; if (u > 1) { VXP.enCours = null; return; }
  let i = 0; while (i + 1 < V.voy.length && V.voy[i + 1][0] <= u) i++; const v = V.voy[i][1], env = Math.min(1, u * 8) * Math.min(1, (1 - u) * 5);
  setExpr(nomB, (VX_VOY[v].ouv || 0) * env); setExpr('oh', v === 'o' ? 0.5 * env : 0); VXP.boucheMise = true;
}
function vxTick(dt) {
  if (typeof PLAISIR === 'undefined' || !PLAISIR.on) { window.__brPl = 0; window.__brTient = false; return; }
  const P = PLAISIR, e = P.exc, ph = P.phase, n = performance.now();
  // ── rythme de la respiration (Hz, ajouté au calme de base 0,25) : excitation → plateau → orgasme (souffle le plus rapide), puis retour
  let br = ph === 'sommet' ? 0.38 : ph === 'retombee' ? Math.max(0, 0.3 * (1 - (P.tPhase || 0) / 25)) : ph === 'plateau' ? 0.2 + 0.12 * Math.max(0, (e - 0.8) / 0.2) : e > 0.2 ? 0.2 * (e - 0.2) / 0.6 : 0;
  window.__brPl = (window.__brPl || 0) + (br - (window.__brPl || 0)) * Math.min(1, dt * 0.8);
  // ── souffle retenu juste avant le sommet (2 à 5 s), puis inspiration brusque
  if (!VXP.tient && ph === 'plateau' && e > 0.97 && n - (VXP.tTient || 0) > 20000 && Math.random() < dt * 0.6) { VXP.tient = { t: 0, dur: rnd(2, 5) }; VXP.tTient = n; }
  if (VXP.tient) { VXP.tient.t += dt; if (VXP.tient.t > VXP.tient.dur || ph === 'sommet') { VXP.tient = null; vxJouer(ph === 'sommet' ? 'sursaut' : 'hah', e); } }
  window.__brTient = !!VXP.tient;
  // ── changements de phase
  if (ph !== VXP.phasePrec) { const av = VXP.phasePrec; VXP.phasePrec = ph;
    if (ph === 'sommet' && P.type !== 'muette') setTimeout(() => vxJouer('cri', 1), 260);
    if (ph === 'retombee' && av === 'sommet') setTimeout(() => vxJouer('soupir', 0.4), 400); }
  // ── chaque contraction de l'orgasme (22d) pousse un petit son, de plus en plus faible et espacé
  try { const O = window.__ANO && window.__ANO.org; if (O && O.k !== VXP.orgK) { VXP.orgK = O.k; if (O.k > 2 && P.type !== 'muette' && !VXP.enCours && Math.random() < 0.85 - O.k * 0.04) vxJouer('pulse', 1 - O.k / 20); } if (!O) VXP.orgK = 0; } catch (_) {}
  // ── à l'expiration : gémissements selon l'excitation (jamais réguliers : probabilité, type et intervalle tirés au sort)
  const bp = typeof brPh !== 'undefined' && isFinite(brPh) ? brPh - Math.floor(brPh) : null; if (bp === null) return;
  const exp = bp >= 0.4, avant = VXP.brP; VXP.brP = exp;
  if (exp && avant === false && !VXP.tient && !VXP.enCours && n - VXP.dernier > 350 && ph !== 'sommet') {
    let p = 0, choix = null;
    if (ph === 'retombee') { p = 0.18; choix = 'mmh'; }
    else if (e > 0.3) { p = Math.min(0.9, 0.12 + 0.9 * (e - 0.3)); const r = Math.random();
      choix = e < 0.55 ? 'mmh' : e < 0.78 ? (r < 0.45 ? 'mmh' : r < 0.85 ? 'mmah' : 'ah') : (r < 0.15 ? 'mmah' : r < 0.6 ? 'ah' : r < 0.8 ? 'oh' : 'serie'); }
    if (choix && Math.random() < p) { if (choix === 'serie') { const k = 2 + Math.floor(Math.random() * 3); for (let i = 0; i < k; i++) setTimeout(() => vxJouer('hah', e), i * rnd(260, 420)); } else vxJouer(choix, e); } }
}
{ let tp = performance.now(); const boucle = () => { const n = performance.now(), dt = Math.min(0.25, (n - tp) / 1000); tp = n; try { vxTick(dt); vxBouche(); } catch (e) { if (window.__tlErr) console.warn('voix plaisir', e); } requestAnimationFrame(boucle); }; requestAnimationFrame(boucle); }
/* le bruit filtré d'avant reste pour le souffle seul, plus discret quand la voix est là */
if (typeof plaisirSouffleSon === 'function') { const _pss = plaisirSouffleSon; plaisirSouffleSon = function (genre, vol) { if (VXP.on && (VXP.enCours || VXP.tient)) return false; return _pss.call(this, genre, VXP.on ? (vol || 0.03) * 0.7 : vol); }; }
VXP.jouer = vxJouer; VXP.synth = vxSynth; VXP.type = vxType;
if (typeof directGesture === 'function') { const _dgv = directGesture; directGesture = function (t) { try { const s = String(t || '').toLowerCase();
  if (/(coupe|enleve|arrete)\w* (les |tes )?(gemissements|sons de plaisir)/.test(s)) { VXP.on = false; localStorage.setItem('aiko.plaisir.voix', '0'); return null; }
  if (/(remets|active)\w* (les |tes )?(gemissements|sons de plaisir)/.test(s)) { VXP.on = true; localStorage.setItem('aiko.plaisir.voix', '1'); return null; }
  // (8 déc., audit) « gémis » / « respire fort » ne faisaient rien
  const sN = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (/\b(gemis|gemir|gemisse|geins)\b/.test(sN) && !/(arrete|coupe|enleve|stop)/.test(sN)) { VXP.on = true; const L = ['mmh', 'mmah', 'ah', 'mmah', 'oh', 'hah']; L.forEach((n, i) => setTimeout(() => { try { vxJouer(n, 0.6 + 0.08 * i); } catch (_) {} }, i * 1100)); return null; }
  if (/(respire|souffle|halete)\w* (fort|vite|plus fort|bruyamment)|\bhalete\b/.test(sN)) { window.__brPl = 14; setTimeout(() => { window.__brPl = 0; }, 15000); return null; } } catch (_) {} return _dgv.apply(this, arguments); }; }
/* le son ne pouvait démarrer qu'après un toucher récent sur elle : pendant ses séances seule, elle restait muette. Le navigateur exige un geste
   de l'utilisateur une seule fois : le premier clic ou la première touche n'importe où débloque le son pour toute la visite. */
{ const deb = () => { try { if (typeof PLAISIR !== 'undefined') { PLAISIR.gesteUtilisateur = true; plaisirAC(); } } catch (_) {} };
  for (const ev of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(ev, deb, { passive: true }); }

/* ══ SÉDUCTION : DES SIGNAUX QUI S'ENCHAÎNENT, PAS DES GESTES AU HASARD (9 déc., « pas excitante, renseigne-toi ») ══
   Recherches : Moore (1985) a relevé 52 signaux non verbaux de séduction chez les femmes (coup d'œil bref vers lui puis ailleurs en moins de 3 s,
   souvent par séries de trois ; tête rejetée en arrière avant de passer la main dans les cheveux ; lèvres mordues ou léchées ; cou découvert) ;
   un signal seul ne dit rien, c'est une GRAPPE d'au moins trois signaux concordants qui se lit (contact visuel, sourire, se pencher, imitation) ;
   en animation, la lenteur, les pauses et l'anticipation font la sensualité ; un balancement de hanches un peu appuyé.
   Ici : quand elle a envie (excitation, ou conversation qui chauffe), elle enchaîne des GRAPPES de 3 signaux — regards furtifs vers toi (3 fois,
   moins de 3 s), puis cheveux / lèvres / cou / hanches / cambrure / caresse de la cuisse — joués un peu au ralenti, séparés de pauses où elle te
   regarde. Plus elle a envie, plus les grappes sont rapprochées. Ses gestes que tu as rejetés deux fois restent exclus.
   Couper : localStorage aiko.seduction = '0'. Diagnostic : window.__SEDUC. */
const SEDUC = { on: (() => { try { return localStorage.getItem('aiko.seduction') !== '0'; } catch (_) { return true; } })(), envie: 0, chaud: 0, prochaine: 0, file: [], regard: null, n: 0, journal: [] };
window.__vgS = { x: 0, y: 0 };
const SEDUC_RE = /\b(sexy|s[ée]dui[st]|s[ée]duction|excit|chauffe|allume|envie de toi|t'?es belle|tu es belle|canon|bombe|hot|coquine|provoqu|aguich|tease|chaude|d[ée]sir|sensuel|caline|c[âa]line|embrasse|bisou|d[ée]shabille|strip|montre[- ]moi|regarde[- ]moi)\b/i;
function seducSignalsPermis(couchee) {
  const L = (typeof life !== 'undefined' && life.likes && life.likes.g) || {};
  const ok = (g) => !(L[g] < 0);
  const tete = ['lipbite', 'fingerlip', 'smirk', 'wink', 'neck', 'hair'].filter(ok);
  const corps = couchee ? [] : ['hiproll', 'archstretch', 'thigh', 'overshoulder', 'tilt'].filter(ok);
  return { tete, corps };
}
function seducGrappe() {   // 3 signaux concordants : un regard furtif d'abord, puis deux gestes
  const couchee = typeof poseCur !== 'undefined' && ((poseCur.lie || 0) > 0.5);
  const S = seducSignalsPermis(couchee), pick = (a) => a[Math.floor(Math.random() * a.length)];
  const g1 = pick(S.tete), g2 = S.corps.length && Math.random() < 0.6 ? pick(S.corps) : pick(S.tete.filter((x) => x !== g1));
  const F = [{ t: 'regard' }];
  if (g1) F.push({ t: 'geste', g: g1 }); if (g2) F.push({ t: 'geste', g: g2 });
  return F;
}
function seducTick(dt) {
  const P = typeof PLAISIR !== 'undefined' ? PLAISIR : null, now = performance.now() / 1000;
  SEDUC.chaud = Math.max(0, SEDUC.chaud - dt / 180);                                    // une conversation qui chauffe : effet ~3 min
  const cible = Math.max(P ? Math.min(1, (P.exc || 0) / 0.7) : 0, SEDUC.chaud);
  SEDUC.envie += (cible - SEDUC.envie) * Math.min(1, dt * 0.5);
  // regard furtif : vers lui (0,6–1,4 s), ailleurs (0,8–2 s), trois fois, puis il reste sur lui avec un sourire en coin
  const R = SEDUC.regard; let gx = 0, gy = 0;
  if (R) { R.t += dt; const seg = R.seq[R.i]; if (seg) { if (seg.ail) { gx = seg.x; gy = seg.y; } if (R.t >= seg.d) { R.t = 0; R.i++; } } else SEDUC.regard = null; }
  const v = window.__vgS; v.x += (gx - v.x) * Math.min(1, dt * 14); v.y += (gy - v.y) * Math.min(1, dt * 14);
  if (!SEDUC.on || SEDUC.envie < 0.2) { SEDUC.file.length = 0; return; }
  const libre = (typeof gst === 'undefined' || !gst) && !(typeof thinking !== 'undefined' && thinking) && !(typeof mouthOn !== 'undefined' && mouthOn) && !(P && P.phase === 'sommet');
  if (!libre) return;
  if (!SEDUC.file.length && now >= SEDUC.prochaine) SEDUC.file = seducGrappe();
  if (!SEDUC.file.length || SEDUC.regard) return;
  if (SEDUC.pause && now < SEDUC.pause) return;
  const s = SEDUC.file.shift();
  if (s.t === 'regard') { const cote = Math.random() < 0.5 ? -1 : 1, seq = [];
    for (let i = 0; i < 3; i++) { seq.push({ ail: false, d: 0.6 + Math.random() * 0.8 }); seq.push({ ail: true, d: 0.8 + Math.random() * 1.2, x: cote * (0.18 + Math.random() * 0.12), y: -0.1 + Math.random() * 0.06 }); }
    seq.push({ ail: false, d: 1.2 }); SEDUC.regard = { t: 0, i: 0, seq };
    try { setEmotion('happy'); } catch (_) {} }
  else if (s.t === 'geste') { try { if (typeof IN !== 'undefined' && IN.ralentir) IN.ralentir(0.75, 7000); } catch (_) {} try { playGesture(s.g); } catch (_) {} }
  SEDUC.n++; SEDUC.journal.push(s.t === 'geste' ? s.g : 'regard'); if (SEDUC.journal.length > 30) SEDUC.journal.shift();
  SEDUC.pause = now + 0.8 + Math.random() * 1.6;                                         // une pause où elle te regarde entre deux signaux
  if (!SEDUC.file.length) SEDUC.prochaine = now + (22 - 14 * SEDUC.envie) * (0.8 + Math.random() * 0.4);   // grappes plus rapprochées quand elle a très envie
}
try { $('#chat-form').addEventListener('submit', () => { try { const t = $('#chat-input').value; if (SEDUC_RE.test(t)) SEDUC.chaud = Math.min(1, SEDUC.chaud + 0.7); } catch (_) {} }, true); } catch (_) {}
{ let _t0 = performance.now(); (function boucle() { const n = performance.now(), dt = Math.min(0.25, (n - _t0) / 1000); _t0 = n; try { seducTick(dt); } catch (_) {} requestAnimationFrame(boucle); })(); }
window.__SEDUC = SEDUC;

/* ---------- sa volonté dans son monde : on peut lui demander d'aller quelque part, elle peut le décider elle-même, et sa journée suit l'heure ----------
   Tout ceci marche SANS aucun modèle de langage : les demandes simples sont comprises sur place, et ses choix autonomes
   sont calculés dans la page (besoins + fatigue + heure). Quand un moteur de conversation répond, il peut en plus écrire [vie: id]. */
const VOLONTE_MOTS = {                                    // mots cherchés dans le texte SANS accents
  restaurant: /\b(restaurant|resto)\b/, bar: /\bbar\b/, magasin: /\b(magasin|boutique|superette|faire (les|des) courses)\b/,
  courir: /\b(cour(s|ir|e)|footing|jogging|tapis de course)\b/, dormir: /\b(dor[st]|dormir|couche[- ]toi|te coucher|au lit|sieste)\b/,
  canape: /\b(canape|sofa)\b/, yoga: /\b(yoga|etire(s|r|ments?)?)\b/, taichi: /\btai[- ]?chi\b/, bronzer: /\b(bronz\w*|bain de soleil|transat|bord de la piscine)\b/,
  manger: /\b(mange[rs]?|a table|dejeune[rs]?|dine[rs]?)\b/, cuisine: /\b(frigo|cuisine)\b/, jardin: /\b(jardin|terrasse)\b/, banc: /\bbanc\b/,
  fitness: /\b(fitness|musculation|salle de sport de l'annexe)\b/, studio: /\bstudio\b/, bassin: /\b(piscine interieure|bassin)\b/ };
const VOLONTE = { tTag: 0, dernier: '' };
function volontePeut() { return typeof VIE !== 'undefined' && typeof MONDE !== 'undefined' && MONDE.on && typeof NAV !== 'undefined' && NAV.pret; }
function volonteLire(texte) {                              // une demande adressée à elle → identifiant d'action, sinon null
  const t = ' ' + String(texte || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') + ' ';
  if (!/\b(arrete|stop|reviens|reste|va|vas[- ]y|allez|viens|file|monte|descends|tu peux|tu veux|peux[- ]tu|veux[- ]tu|et si tu|j'aimerais que tu|installe[- ]toi|assieds[- ]toi|allonge[- ]toi|couche[- ]toi|repose[- ]toi|fais)\b/.test(t)) return null;
  if (/\b(ne|n')\s*(va|vas|cours|dors|fais)\b.*\bpas\b/.test(t)) return null;
  for (const id in VOLONTE_MOTS) if (VOLONTE_MOTS[id].test(t)) return id;
  return /\b(arrete|stop|reviens|reste (ici|la))\b/.test(t) ? 'stop' : null;
}
function volonteFaire(id) {                                // lance (ou arrête) une activité ; renvoie vrai si elle s'y met
  if (!volontePeut()) return false; id = String(id || '').trim().toLowerCase();
  if (id === 'stop' || id === 'rien') { if (typeof vpStop === 'function') vpStop('demande'); if (VIE.act) vieFin(true); VIE.attente = 40; return true; }
  if (!VILLA_ACTIONS.some((a) => a.id === id)) return false;
  if (typeof VP !== 'undefined' && VP.act) { if (VP.act.type === 'villa' && VIE.act && VIE.act.id === id) vpCeder('demande'); else vpStop('demande'); }   // sa demande passe avant ce qu'elle faisait d'elle-même
  if (VIE.act && VIE.act.id === id) return true;
  if (currentPose !== 'front') { try { setPose('front'); } catch (_) {} }
  const ok = vieFaire(id); if (ok) VOLONTE.dernier = id; return ok;
}
function volonteOrdre(texte) { if (typeof carteOrdre === 'function' && carteOrdre(texte)) return true; const id = volonteLire(texte); return id ? volonteFaire(id) : false; }   // message de la personne
function volonteTag(x) { const n = Date.now(); if (n - VOLONTE.tTag < 4000 && VOLONTE.dernier === String(x).trim().toLowerCase()) return; VOLONTE.tTag = n; VOLONTE.dernier = String(x).trim().toLowerCase(); volonteFaire(x); }   // balise [vie: id] écrite par Aiko
function vieHeure(a, h) {                                  // sa journée suit l'heure locale : bonus de 0 à 0,6 pour l'activité a
  if (h == null) h = new Date().getHours() + new Date().getMinutes() / 60;
  const nuit = h >= 23 || h < 7, repas = (h >= 7 && h < 9) || (h >= 12 && h < 14) || (h >= 19 && h < 21);
  if (nuit) return a.id === 'dormir' ? 0.6 : a.besoin === 'forme' ? -0.4 : 0;
  if (repas && a.besoin === 'faim') return 0.4;
  if (((h >= 9 && h < 12) || (h >= 17 && h < 19)) && a.besoin === 'forme') return 0.25;
  if (h >= 14 && h < 17 && (a.id === 'bronzer' || a.id === 'jardin')) return 0.2;
  if (h >= 21 && a.id === 'canape') return 0.3;
  return 0;
}
function volontePhrase() {                                 // ce qu'elle peut décider, pour sa pensée
  if (!volontePeut()) return '';
  return 'Tu vis dans ta villa et tu t\'y déplaces vraiment. Pour aller faire quelque chose, écris une seule balise [vie: identifiant] (ou [vie: stop]) : ' + VILLA_ACTIONS.map((a) => a.id + ' = ' + a.nom).join(' ; ') + '. Si on te le demande, vas-y tout de suite, sans discuter ni remettre à plus tard ; sinon tu peux aussi le décider toi-même, selon ton envie, ta fatigue et l\'heure.';
}

