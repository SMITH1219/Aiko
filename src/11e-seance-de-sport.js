/* ── 30 déc. : SÉANCE DE SPORT GUIDÉE, AVEC COMPTAGE ──────────────────────────────────────────────────────────────────
   Le coach avec comptage des répétitions n'était plus dans son code. Méthode reprise des applis d'entraînement sans caméra :
   une cadence régulière, la répétition comptée à voix haute, un temps de repos automatique entre les séries, la séance notée.
   « Séance de sport » : 3 séries de 10 squats, 30 s de repos.
   « 3 séries de 12 fentes », « 20 squats », « 2 séries de 15 squats repos 45 » : ce que tu demandes, avec un mouvement de sa bibliothèque.
   Pendant la séance : « pause », « reprends », « stop ». Après : « mes séances ».
   Elle fait le mouvement avec son corps (libPlay, une exécution par répétition), compte, et écrit la série en cours sur une seule ligne.
   Elle ne te voit pas faire : c'est elle qui donne la cadence. Arrêt de la fonction : localStorage aiko.seance = '0'. */
const SEANCE = { on: false, stop: false, pause: false, ok: (() => { try { return localStorage.getItem('aiko.seance') !== '0'; } catch (_) { return true; } })() };
const SEANCE_DEF = /^(?:fais[- ]moi |lance |on fait |d[ée]marre |commence )?(?:une |la |ma |notre )?s[ée]ance(?: de sport| d'entra[iî]nement| de muscu(?:lation)?)?$/i;
const SEANCE_Q = /^(?:fais[- ]moi |on fait |fais |lance )?(?:(\d{1,2})\s*s[ée]ries?\s*de\s*)?(\d{1,3})\s+([a-zà-ÿœ' -]{3,40}?)(?:\s*,?\s*(?:avec\s+)?(?:repos|pause)(?:\s+de)?\s*(\d{1,3})(?:\s*s(?:ec(?:ondes?)?)?)?)?$/i;
const SEANCE_PAS = /\b(minutes?|secondes?|heures?|jours?|euros?|francs?|dollars?|km|kilom[èe]tres?|m[èe]tres?|kilos?|grammes?|litres?|ans?|fois|pour ?cent|abonn[ée]s|vues|vid[ée]os?)\b/i;
const seanceDors = (ms) => new Promise((r) => setTimeout(r, ms));
function seanceTrouve(exo) { let h = null; try { h = libFind(exo) || libFind(exo.replace(/s\b/g, '')); } catch (_) {} return h; }
function seancesTexte() {
  const S = (life.seances || []).slice(-6).reverse();
  if (!S.length) return 'On n\'a encore fait aucune séance ensemble. Dis « séance de sport » ou « 3 séries de 10 squats ».';
  const j = (t) => new Date(t).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
  return 'Nos séances :\n' + S.map((x) => '• ' + j(x.at) + ' — ' + x.faites + ' répétition' + (x.faites > 1 ? 's' : '') + ' de ' + x.exo + ' (' + x.series + ' × ' + x.reps + (x.finie ? '' : ', arrêtée avant la fin') + ')').join('\n');
}
async function seanceLancer(hit, nom, series, reps, repos) {
  SEANCE.on = true; SEANCE.stop = false; SEANCE.pause = false;
  const note = addLog('sys', '🏋️ ' + nom + ' — je me place…'); let faites = 0, finie = false;
  try {
    let d = 3; try { const c = await libClip(hit.id); d = Math.max(1.4, Math.min(8, c.n / c.fps)); } catch (_) {}
    try { window.__seanceEtat = { cadence: +d.toFixed(2), series, reps, repos }; } catch (_) {}
    try { speak('C\'est parti. ' + series + ' série' + (series > 1 ? 's' : '') + ' de ' + reps + '. Suis ma cadence.'); } catch (_) {}
    await seanceDors(2600);
    for (let s = 1; s <= series && !SEANCE.stop; s++) {
      for (let r = 1; r <= reps && !SEANCE.stop; r++) {
        while (SEANCE.pause && !SEANCE.stop) { note.textContent = '🏋️ ' + nom + ' — en pause (série ' + s + ', ' + (r - 1) + ' / ' + reps + '). Dis « reprends ».'; await seanceDors(400); }
        if (SEANCE.stop) break;
        note.textContent = '🏋️ ' + nom + ' — série ' + s + ' / ' + series + ' : ' + r + ' / ' + reps;
        try { libPlay(hit, { reps: 1 }); } catch (_) {}
        await seanceDors(d * 1000);
        if (SEANCE.stop) break;
        faites++; try { speak(String(r)); } catch (_) {}
        try { window.__seanceEtat.faites = faites; } catch (_) {}
        await seanceDors(300);
      }
      if (s < series && !SEANCE.stop) {
        try { speak('Repos. ' + repos + ' secondes.'); } catch (_) {}
        for (let k = repos; k > 0 && !SEANCE.stop; k--) { note.textContent = '🏋️ ' + nom + ' — repos : ' + k + ' s (série ' + (s + 1) + ' / ' + series + ' ensuite)'; await seanceDors(1000); if (k === 4) { try { speak('On y retourne.'); } catch (_) {} } }
      }
    }
    finie = !SEANCE.stop && faites === series * reps;
  } finally {
    SEANCE.on = false;
    try { if (faites) { if (!Array.isArray(life.seances)) life.seances = []; life.seances.push({ at: Date.now(), exo: nom, series, reps, faites, finie }); if (life.seances.length > 80) life.seances.shift();
        try { if (typeof BESOINS !== 'undefined' && BESOINS.v && Number.isFinite(BESOINS.v.sport)) BESOINS.v.sport = Math.min(100, BESOINS.v.sport + Math.min(40, faites)); } catch (_) {}
        try { if (typeof actionNote === 'function') actionNote('séance : ' + faites + ' ' + nom, true, series + ' × ' + reps); } catch (_) {}
        saveLife(); } } catch (_) {}
    note.textContent = (finie ? '✓ ' : '■ ') + nom + ' — ' + faites + ' répétition' + (faites > 1 ? 's' : '') + (finie ? ', séance finie' : ', arrêtée');
  }
  try { sayAsAiko({ reply: finie ? 'Séance finie : ' + series + ' série' + (series > 1 ? 's' : '') + ' de ' + reps + ' ' + nom + ', ' + faites + ' répétitions. C\'est noté.' : (faites ? 'On s\'arrête là : ' + faites + ' répétition' + (faites > 1 ? 's' : '') + ' de ' + nom + '. C\'est noté.' : 'On s\'arrête là.'), data: { expression: finie ? 'happy' : 'neutral' } }); } catch (_) {}
}
{ const _rl9 = reflexeLocal; reflexeLocal = function (t) {
    try {
      const s = apoDroite(String(t || '')).trim().replace(/\s*[?.!]+$/, ''), n = s.toLowerCase();
      if (SEANCE.on) {
        if (/^(stop|arr[êe]te|on arr[êe]te|rouge|c'est bon|[çc]a suffit|assez)\b/.test(n)) { SEANCE.stop = true; return 'D\'accord, on arrête la séance.'; }
        if (/^(pause|attends|une seconde|une minute)\b/.test(n)) { SEANCE.pause = true; return 'Pause. Dis « reprends » quand tu veux.'; }
        if (/^(reprends?|continue|on continue|vas[- ]y|c'est reparti)\b/.test(n)) { SEANCE.pause = false; return 'On reprend.'; }
      }
      if (SEANCE.ok && /^(mes|nos|tes) s[ée]ances$|^(mes|nos) entra[iî]nements$/.test(n)) return seancesTexte();
      if (SEANCE.ok && !SEANCE.on) {
        let exo = '', series = 3, reps = 10, repos = 30; const m = s.match(SEANCE_Q);
        if (SEANCE_DEF.test(s)) exo = 'squat';
        else if (m && !SEANCE_PAS.test(m[3]) && !/ en /.test(' ' + m[3] + ' ')) { exo = m[3].trim(); series = Math.min(10, Math.max(1, +(m[1] || 1))); reps = Math.min(100, Math.max(1, +m[2])); repos = Math.min(300, Math.max(5, +(m[4] || 30))); }
        if (exo) {
          let enLecon = false; try { enLecon = !!LESSON.on; } catch (_) {}
          const hit = seanceTrouve(exo);
          if (hit && enLecon) return 'On est en pleine leçon. Dis « stop » pour l\'arrêter, puis redemande-moi la séance.';
          if (hit) { const nom = exo.replace(/s$/, '') + (reps > 1 ? 's' : '');
            seanceLancer(hit, exo, series, reps, repos).catch((e) => { console.warn('seance', e); SEANCE.on = false; });
            return 'On y va : ' + series + ' série' + (series > 1 ? 's' : '') + ' de ' + reps + ' ' + nom + (series > 1 ? ', ' + repos + ' secondes de repos entre les séries' : '') + '. Je fais le mouvement et je compte, cale-toi sur moi.'; }
          if (SEANCE_DEF.test(s) || m && m[1]) return 'Je n\'ai pas le mouvement « ' + exo + ' » dans ma bibliothèque. Dis « quels cours tu peux me donner » pour voir ce que j\'ai.';
        }
      }
    } catch (e) { console.warn('seance', e); }
    return _rl9(t);
  }; }
