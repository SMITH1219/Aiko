/* ══ SES BESOINS, façon Les Sims ══ (demande d'Aman, 4 déc. : « inspire-toi de la logique des Sims : elle se balade selon ses stats faim,
   fatigue, sport, envie… qui diminuent et augmentent avec le temps ; ajoute des boutons d'action »)
   Principe des Sims (« besoins » + « annonces ») : chaque besoin est une jauge de 0 (au plus bas) à 100 (comblé) qui baisse avec le temps,
   à sa propre vitesse ; chaque activité de son monde ANNONCE combien elle remonte chaque besoin ; elle choisit l'activité dont la
   satisfaction pondérée par l'URGENCE est la plus forte (une jauge basse compte beaucoup plus qu'une jauge à moitié pleine).
   Les jauges vivent aussi pendant son absence (rattrapage à l'ouverture, plafonné), et passent dans sa pensée (20c) et dans son choix (18/20b).
   Les quatre besoins d'avant (faim, repos, forme, detente) sont recalculés depuis ces jauges : rien de l'existant n'est retiré. */
const BESOINS_DEF = {   // baisse par heure (points sur 100), libellé, icône
  faim:    { nom: 'Faim',     ico: '🍽️', baisse: 9 },
  energie: { nom: 'Énergie',  ico: '😴', baisse: 6 },
  hygiene: { nom: 'Hygiène',  ico: '🛁', baisse: 5 },
  social:  { nom: 'Social',   ico: '💬', baisse: 7 },
  plaisir: { nom: 'Plaisir',  ico: '🎉', baisse: 8 },
  forme:   { nom: 'Sport',    ico: '🏃', baisse: 4 },
  confort: { nom: 'Confort',  ico: '🛋️', baisse: 6 },
};
/* Annonces : points regagnés par MINUTE d'activité (négatif = ça coûte). Effort : le sport fatigue et salit, comme dans les Sims. */
const BESOINS_ANNONCES = {
  dormir:     { energie: 9, confort: 3 },
  canape:     { confort: 6, energie: 2, plaisir: 3 },
  courir:     { forme: 9, energie: -4, hygiene: -4, plaisir: 2 },
  banc:       { energie: 3, confort: 2 },
  yoga:       { forme: 6, plaisir: 3, energie: -1 },
  taichi:     { forme: 5, plaisir: 2, confort: 1 },
  bronzer:    { plaisir: 5, confort: 4, energie: 2 },
  manger:     { faim: 14, confort: 2 },
  cuisine:    { faim: 8 },
  restaurant: { faim: 14, social: 8, plaisir: 4 },
  bar:        { social: 12, plaisir: 7, energie: -1 },
  magasin:    { plaisir: 8, social: 4, energie: -1 },
  fitness:    { forme: 11, energie: -5, hygiene: -5 },
  studio:     { plaisir: 10, social: 1 },
  bassin:     { hygiene: 12, plaisir: 4, confort: 2 },
  jardin:     { plaisir: 4, confort: 3 },
  corps:      { plaisir: 6, confort: 3 },
  mouvements: { forme: 3, plaisir: 3 },
};
const BESOINS = { v: {}, t: Date.now(), dernierSave: 0 };
(function besoinsCharger() {
  let s = null; try { s = JSON.parse(localStorage.getItem('aiko.besoins') || 'null'); } catch (_) {}
  for (const k in BESOINS_DEF) BESOINS.v[k] = s && typeof s.v === 'object' && Number.isFinite(s.v[k]) ? s.v[k] : 70;
  if (s && s.t) { const h = Math.min(12, Math.max(0, (Date.now() - s.t) / 3600000)); for (const k in BESOINS_DEF) BESOINS.v[k] = Math.max(5, BESOINS.v[k] - BESOINS_DEF[k].baisse * h * 0.5); }   // absence : la vie continue, à mi-vitesse, jamais à zéro
  BESOINS.t = Date.now();
})();
function besoinsSave(force) { const n = Date.now(); if (!force && n - BESOINS.dernierSave < 15000) return; BESOINS.dernierSave = n; try { localStorage.setItem('aiko.besoins', JSON.stringify({ v: BESOINS.v, t: n })); } catch (_) {} }
const _bcl = (x) => Math.max(0, Math.min(100, x));
/* Vitesse du temps : 1 = temps réel. Réglable (aiko.besoins.vitesse) pour qu'on voie la vie bouger en quelques minutes. */
const besoinsVitesse = () => { let v = 6; try { const x = +localStorage.getItem('aiko.besoins.vitesse'); if (x > 0) v = x; } catch (_) {} return v; };
function besoinsTick(dt) {
  const h = dt / 3600 * besoinsVitesse();
  for (const k in BESOINS_DEF) BESOINS.v[k] = _bcl(BESOINS.v[k] - BESOINS_DEF[k].baisse * h);
  if (typeof VIE !== 'undefined' && VIE.act && VIE.phase === 'faire') { const an = BESOINS_ANNONCES[VIE.act.id]; if (an) for (const k in an) BESOINS.v[k] = _bcl(BESOINS.v[k] + an[k] * dt / 60 * besoinsVitesse()); }
  if (typeof VP !== 'undefined' && VP.act && VP.act.type && BESOINS_ANNONCES[VP.act.id]) { const an = BESOINS_ANNONCES[VP.act.id]; for (const k in an) BESOINS.v[k] = _bcl(BESOINS.v[k] + an[k] * dt / 60 * besoinsVitesse() * 0.5); }
  if (typeof lastUserAt !== 'undefined' && Date.now() - lastUserAt < 60000) BESOINS.v.social = _bcl(BESOINS.v.social + 6 * dt / 60);   // on lui parle : son besoin social se comble
  if (typeof VIE !== 'undefined' && VIE.besoins) {   // les 4 besoins d'avant (urgences 0-1), dérivés des jauges
    const u = (k) => 1 - BESOINS.v[k] / 100;
    VIE.besoins.faim = u('faim'); VIE.besoins.repos = Math.max(u('energie'), u('confort') * 0.7); VIE.besoins.forme = u('forme');
    VIE.besoins.detente = Math.max(u('plaisir'), u('social'), u('hygiene') * 0.8);
  }
  besoinsSave(false);
}
/* Choix à la Sims : satisfaction annoncée × urgence (courbe : une jauge à 20 pèse 4 fois plus qu'à 60). */
const _urg = (v) => { const x = 1 - v / 100; return 0.15 + x * x * 2.2; };
function besoinsScore(id) { const an = BESOINS_ANNONCES[id]; if (!an) return 0; let s = 0; for (const k in an) { const gain = Math.min(an[k] * 3, 100 - BESOINS.v[k]); s += gain > 0 ? gain * _urg(BESOINS.v[k]) : gain * 0.6; } return s / 40; }
function besoinsChoix() {
  if (typeof VILLA_ACTIONS === 'undefined') return null;
  let best = null, bs = -1e9;
  for (const q of VILLA_ACTIONS) { let s = besoinsScore(q.id) + Math.random() * 0.25 + (typeof vieHeure === 'function' ? vieHeure(q) : 0);
    if (VIE.journal.length && VIE.journal[VIE.journal.length - 1].id === q.id) s -= 0.8;
    if (s > bs) { bs = s; best = q; } }
  return best;
}
function besoinsPhrase() {
  const bas = Object.keys(BESOINS_DEF).filter((k) => BESOINS.v[k] < 35).sort((a, b) => BESOINS.v[a] - BESOINS.v[b]);
  const tout = Object.keys(BESOINS_DEF).map((k) => BESOINS_DEF[k].nom.toLowerCase() + ' ' + Math.round(BESOINS.v[k])).join(', ');
  return 'Tes besoins (0 = au plus bas, 100 = comblé) : ' + tout + '.' + (bas.length ? ' Ce qui te manque le plus : ' + bas.map((k) => BESOINS_DEF[k].nom.toLowerCase()).join(', ') + ' — tu peux le dire, ou aller t\'en occuper ([vie: …]).' : '');
}
/* ── 📊 jauges + boutons d'action ── */
const BESOINS_BOUTONS = [['manger', '🍽️ Manger'], ['dormir', '😴 Dormir'], ['bassin', '🛁 Se baigner'], ['bar', '💬 Sortir au bar'], ['studio', '🎵 Musique'], ['courir', '🏃 Courir'], ['fitness', '🏋️ Fitness'], ['yoga', '🧘 Yoga'], ['canape', '🛋️ Canapé'], ['bronzer', '☀️ Bronzer'], ['restaurant', '🍷 Restaurant'], ['magasin', '🛍️ Magasin'], ['stop', '✋ Arrête']];
(function besoinsUI() {
  const main = document.querySelector('main') || document.body; if (!main) return;
  const st = document.createElement('style'); st.textContent =
    '#btn-besoins{position:absolute;right:12px;z-index:7;width:52px;height:52px;border-radius:50%;border:1px solid #453a31;background:rgba(16,13,10,.86);color:#f4efe8;font-size:22px;cursor:pointer;touch-action:manipulation}' +
    '#besoins-pan{position:absolute;right:72px;z-index:8;width:min(300px,calc(100vw - 90px));max-height:62vh;overflow:auto;background:rgba(16,13,10,.92);color:#f4efe8;border:1px solid #453a31;border-radius:14px;padding:10px;font-size:13px}' +
    '#besoins-pan .j{display:flex;align-items:center;gap:6px;margin:3px 0}#besoins-pan .j b{width:86px;font-weight:500}#besoins-pan .barre{flex:1;height:9px;background:#3a302a;border-radius:5px;overflow:hidden}#besoins-pan .barre i{display:block;height:100%}' +
    '#besoins-pan .act{display:flex;flex-wrap:wrap;gap:5px;margin-top:8px}#besoins-pan .act button{background:#2b231d;color:#f4efe8;border:1px solid #5a4a3e;border-radius:9px;padding:5px 8px;font-size:12px;cursor:pointer}' +
    '#besoins-pan .act button.fait{background:#d5560f;border-color:#d5560f}';
  document.head.appendChild(st);
  const bt = document.createElement('button'); bt.id = 'btn-besoins'; bt.type = 'button'; bt.textContent = '📊'; bt.title = 'Ses besoins'; bt.setAttribute('aria-label', 'Ses besoins et ses actions');
  const pan = document.createElement('div'); pan.id = 'besoins-pan'; pan.hidden = true;
  main.appendChild(bt); main.appendChild(pan);
  const coul = (v) => v < 25 ? '#d8453b' : v < 50 ? '#e0a23a' : '#5cb85c';
  function dessiner() {
    const act = typeof VIE !== 'undefined' && VIE.act ? VIE.act.id : '';
    pan.innerHTML = '<div style="font-weight:600;margin-bottom:4px">Ses besoins' + (act ? ' — en train de : ' + (VILLA_ACTIONS.find((a) => a.id === act) || {}).nom : '') + '</div>'
      + Object.keys(BESOINS_DEF).map((k) => '<div class="j"><span>' + BESOINS_DEF[k].ico + '</span><b>' + BESOINS_DEF[k].nom + '</b><div class="barre"><i style="width:' + Math.round(BESOINS.v[k]) + '%;background:' + coul(BESOINS.v[k]) + '"></i></div><span style="width:26px;text-align:right">' + Math.round(BESOINS.v[k]) + '</span></div>').join('')
      + '<div class="act">' + BESOINS_BOUTONS.map(([id, l]) => '<button type="button" data-a="' + id + '"' + (id === act ? ' class="fait"' : '') + '>' + l + '</button>').join('') + '</div>';
    pan.querySelectorAll('[data-a]').forEach((b) => b.onclick = () => { const ok = typeof volonteFaire === 'function' && volonteFaire(b.dataset.a); try { showToast(ok ? (b.dataset.a === 'stop' ? 'Elle arrête.' : 'Elle y va.') : 'Pas possible maintenant (son monde n\'est pas prêt).'); } catch (_) {} dessiner(); });
  }
  bt.onclick = () => { pan.hidden = !pan.hidden; if (!pan.hidden) dessiner(); };
  setInterval(() => {
    const pil = document.getElementById('btn-pilote'); const ctl = document.querySelector('.controls'); const b = (ctl ? ctl.offsetHeight : 80) + 10 + ((pil && !pil.hidden) ? 62 : 0);
    bt.style.bottom = b + 'px'; pan.style.bottom = b + 'px';
    if (!pan.hidden) dessiner();
  }, 1000);
})();
