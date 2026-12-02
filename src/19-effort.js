/* ---------- physiologie de l'effort : cœur, souffle, fatigue, récupération, endurance ----------
   Ce que fait son corps (marcher, courir, s'allonger, dormir) fait monter ou redescendre son cœur et son souffle,
   la fatigue s'accumule à l'effort et se récupère au repos, et l'entraînement répété améliore son endurance.
   Repères publiés (le reste est un réglage de simulation, pas un modèle clinique) :
   - fréquence cardiaque maximale ≈ 208 − 0,7 × âge (Tanaka, Monahan & Seals, J Am Coll Cardiol 2001) ;
   - fréquence cible = repos + intensité × (max − repos) : réserve cardiaque (Karvonen 1957) ;
   - montée à l'effort ≈ exponentielle simple pour un effort modéré (Trounson et al., Physiol Rep 2017) ;
   - récupération exponentielle, constante de temps 55 à 83 s chez l'adulte selon l'intensité (Baraldi et al., Pediatr Res 1991) ;
   - sujets entraînés : cœur plus lent au repos et réponse plus rapide (même revue, Trounson 2017).
   RÉGLAGES (hypothèses) : âge 25 ans, cœur de repos 62/min, souffle de repos 15/min (= le rythme qu'elle avait déjà), vitesse de fatigue. */
const EFFORT = { age: 25, fc: 62, fr: 15, fatigue: 0, chaleur: 0, intensite: 0.07, pic: 0, minutes: 0, force: null, souffle: 0, ampli: 1, tSauve: 0 };
try { const s = JSON.parse(store.get('aiko.effort', '{}')); if (s.minutes > 0) EFFORT.minutes = s.minutes; if (s.fatigue > 0) EFFORT.fatigue = Math.min(1, s.fatigue); } catch (_) {}
const EFFORT_ACT = { restaurant: 0.05, bar: 0.05, magasin: 0.09, fitness: 0.24, studio: 0.07, bassin: 0.07, courir: 0.72, yoga: 0.22, taichi: 0.25, jardin: 0.15, cuisine: 0.12, banc: 0.1, manger: 0.05, canape: 0.03, bronzer: 0, dormir: 0 };
const EFFORT_CLIP = [[/course|sprint/, 0.72], [/trot/, 0.55], [/saut|pompes|roue|squat/, 0.6], [/dans/, 0.5], [/marche/, 0.28], [/taichi|yoga|etire/, 0.24]];
function effortEndurance() { return 1 - Math.exp(-EFFORT.minutes / 120); }                    // 0 (jamais entraînée) → 1 ; ~63 % après 2 h d'effort cumulé
function effortRepos() { return 62 - 8 * effortEndurance(); }                                 // cœur de repos : 62 → 54/min avec l'entraînement
function effortMax() { return 208 - 0.7 * EFFORT.age; }
function effortIntensite() {                                                                  // part de la réserve cardiaque demandée par ce qu'elle fait, 0..1
  if (EFFORT.force != null) return EFFORT.force;
  const v = typeof VIE !== 'undefined' && VIE.act && VIE.phase === 'faire' ? EFFORT_ACT[VIE.act.id] : null;
  if (v != null) return v;
  if (typeof gst !== 'undefined' && gst) { const n = String(gst.name || ''); for (const [re, i] of EFFORT_CLIP) if (re.test(n)) return i; return gst.nav ? 0.28 : 0.12; }
  return 0.07 - 0.04 * poseCur.sit - 0.07 * poseCur.lie;                                      // debout 0,07 ; assise 0,03 ; allongée 0
}
function effortTick(dt) {
  if (!(dt > 0)) return; dt = Math.min(dt, 0.5);
  const E = EFFORT, I = Math.max(0, Math.min(1, effortIntensite())), e = effortEndurance(); E.intensite = I;
  const dort = typeof VIE !== 'undefined' && VIE.act && VIE.phase === 'faire' && VIE.act.id === 'dormir';
  const ao = typeof AikoAutonomicController !== 'undefined' ? AikoAutonomicController.decalage() : { fc: 0, fr: 0 };   // système autonome (19e) : l'émotion décale le cœur visé, l'effort reste l'effort
  const cible = effortRepos() + I * (effortMax() - effortRepos()) - (dort ? 6 : 0) + ao.fc;
  if (cible > E.fc) E.pic = Math.max(E.pic, I); else E.pic += (I - E.pic) * Math.min(1, dt / 120);
  const tau = cible > E.fc ? 30 - 8 * e : 55 + 35 * E.pic;                                    // montée 30 s (22 s entraînée) ; récupération 55 à 90 s selon l'effort fourni
  E.fc += (cible - E.fc) * (1 - Math.exp(-dt / tau));
  const frC = 15 + 30 * Math.pow(Math.max(0, I - 0.07) / 0.93, 1.2) - (dort ? 3 : 0) + ao.fr;       // debout au repos = 15/min, exactement son rythme d'avant
  E.fr += (frC - E.fr) * (1 - Math.exp(-dt / (frC > E.fr ? 35 : 50)));
  E.chaleur += (I - E.chaleur) * (1 - Math.exp(-dt / 120));
  if (I > 0.35) { E.fatigue = Math.min(1, E.fatigue + (I - 0.35) * 0.004 * (1 - 0.4 * e) * dt); E.minutes += dt / 60; }
  else E.fatigue = Math.max(0, E.fatigue - 0.0004 * (1 - I) * (dort ? 3 : 1 + poseCur.lie) * dt);
  E.souffle = (E.fr - 15) / 60;                                                               // en cycles/s, s'ajoute au rythme de respiration existant (0 au repos)
  E.ampli = 1 + 0.9 * Math.max(0, Math.min(1, (E.fr - 15) / 30));                             // souffle plus ample à l'effort (1 au repos : rien ne change)
  if (typeof VIE !== 'undefined') {                                                           // son corps pèse sur sa vie : fatiguée, elle a besoin de repos, et s'arrête avant l'épuisement
    VIE.besoins.repos = Math.max(VIE.besoins.repos, E.fatigue);
    if (VIE.on && VIE.act && VIE.phase === 'faire' && I > 0.4 && E.fatigue > 0.9) vieFin(false);
  }
  E.tSauve += dt; if (E.tSauve > 20) { E.tSauve = 0; try { store.set('aiko.effort', JSON.stringify({ minutes: +E.minutes.toFixed(2), fatigue: +E.fatigue.toFixed(3) })); } catch (_) {} }
}
function effortEtat() {
  const E = EFFORT;
  return { coeur: Math.round(E.fc), souffle: Math.round(E.fr), fatigue: +E.fatigue.toFixed(3), intensite: +E.intensite.toFixed(2), chaleur: +E.chaleur.toFixed(2),
    endurance: +effortEndurance().toFixed(3), minutesEffort: +E.minutes.toFixed(1), coeurRepos: +effortRepos().toFixed(1), coeurMax: +effortMax().toFixed(1) };
}
function effortPhrase() {                                                                     // ce qu'elle sait de son corps à l'instant, pour sa pensée
  const s = effortEtat(), bouts = ['cœur ' + s.coeur + ' battements/min', 'souffle ' + s.souffle + '/min'];
  if (s.souffle >= 28) bouts.push('tu es essoufflée'); else if (s.coeur > s.coeurRepos + 25) bouts.push('ton cœur bat encore vite');
  if (s.fatigue > 0.7) bouts.push('tu es très fatiguée'); else if (s.fatigue > 0.35) bouts.push('tu sens la fatigue'); else bouts.push('tu es reposée');
  if (s.chaleur > 0.45) bouts.push('tu as chaud');
  let ou = '';
  if (typeof VIE !== 'undefined' && typeof MONDE !== 'undefined' && MONDE.on && typeof NAV !== 'undefined' && NAV.pret) {
    const j = VIE.journal.length ? VIE.journal[VIE.journal.length - 1] : null;
    ou = VIE.act ? ' Tu es dans ta villa, en train de : ' + VIE.act.nom + (VIE.phase !== 'faire' ? ' (tu y vas)' : '') + '.' : j && Date.now() - j.quand < 600000 ? ' Tu es dans ta villa ; tu viens de : ' + j.nom + '.' : ' Tu es dans ta villa.';
  }
  return 'Ton corps en ce moment (calculé selon ce que tu viens de faire) : ' + bouts.join(', ') + ' ; endurance ' + Math.round(s.endurance * 100) + ' % (' + s.minutesEffort + ' min d\'effort cumulé).' + ou + ' N\'en parle que si c\'est naturel ou si on te le demande.';
}
