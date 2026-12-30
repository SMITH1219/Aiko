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

/* ---------- peau 4K : texture de peau en 4096 px chargée après le corps, quand l'appareil le permet ----------
   Le modèle embarque la peau d'origine en 2048 px (très compressée). peau4k.webp est cette même peau agrandie avec soin,
   plus un grain fin de peau, et le visage d'après les photos de référence d'Aiko (lèvres rose naturel, taches de rousseur).
   Ce n'est pas un scan 4K : le détail ajouté est calculé. Sur un petit téléphone (moins de 4 Go) on garde la 2K.
   Version 2 (outils/peau4k_v2.py) : variations de couleur placées dans l'espace 3D du corps (marbrures, rougeurs aux articulations, mains et pieds,
   veines très légères, taches de rousseur au soleil, quelques grains de beauté) ; l'aréole floue de la texture d'origine est remplacée par de la peau
   propre, car l'aréole est désormais peinte au pixel par le rendu (04-peau-corps, ACOL), à la même taille. Le visage n'est pas retouché. */
const PEAU4K = { etat: 'attente', tex: null };
function peau4kPossible() {
  if (window.__force4k) return true;
  if (store.get('aiko.peau4k', '1') === '0') return false;
  if (renderer.capabilities.maxTextureSize < 4096) return false;
  const mem = navigator.deviceMemory; return !(mem && mem < 4);
}
/* ---------- calque 8K (7 déc.) : seins, ventre, pubis, entrejambe, fesses à la densité d'une texture 8192² ----------
   Une image 8192² entière coûte ~340 Mo de mémoire graphique et dépasse la limite de taille de bien des téléphones ; ici une fenêtre de 4096 x 3441 points (~75 Mo) passe partout.
   Garde-fou téléphone : si la page a planté pendant deux essais de chargement du calque, il est abandonné sur cet appareil (aiko.peau8k = '1' le réessaie, '0' le coupe). */
const PEAU8K = { etat: 'attente' }; window.__PEAU8K = PEAU8K;
function peau8kCharger(ref) {
  if (PEAU8K.etat !== 'attente' || window.__peau8k === false) return;
  let ls = null; try { ls = window.localStorage; } catch (_) {}
  const lire = (k) => { try { return ls ? ls.getItem(k) : null; } catch (_) { return null; } }, ecrire = (k, v) => { try { if (ls) ls.setItem(k, v); } catch (_) {} };
  const choix = lire('aiko.peau8k'); if (choix === '0') { PEAU8K.etat = 'coupé'; return; }
  if (renderer.capabilities.maxTextureSize < 4096) { PEAU8K.etat = 'refus'; return; }
  const mem = navigator.deviceMemory; if (mem && mem < 4 && choix !== '1') { PEAU8K.etat = 'refus (mémoire)'; return; }
  let essais = parseInt(lire('aiko.peau8k.essais') || '0', 10) || 0; if (choix === '1' && essais >= 2) { essais = 0; ecrire('aiko.peau8k', ''); }
  if (essais >= 2) { PEAU8K.etat = 'abandonné (plantages)'; return; }
  ecrire('aiko.peau8k.essais', String(essais + 1)); PEAU8K.etat = 'charge';
  new THREE.TextureLoader().load('./peau8k_zones.webp', (t) => {
    t.flipY = ref.flipY; t.colorSpace = ref.colorSpace; t.channel = ref.channel; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
    t.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true;
    const H8 = (window.__HD8 = window.__HD8 || { tex: { value: null }, win: { value: new THREE.Vector4(0.130, 0.225, 1 / 0.500, 1 / 0.420) }, k: { value: 0 } });
    H8.tex.value = t; H8.k.value = window.__hd8k ?? 1; PEAU8K.tex = t; PEAU8K.etat = 'ok';
    setTimeout(() => ecrire('aiko.peau8k.essais', '0'), 12000);                      // toujours en vie 12 s après : l'appareil tient le calque
  }, undefined, () => { PEAU8K.etat = 'echec'; ecrire('aiko.peau8k.essais', '0'); });
}
function peau4kCharger() {
  if (PEAU4K.etat !== 'attente' || !vrm) return;
  const mats = []; vrm.scene.traverse((o) => { if (o.isMesh && o.material && !Array.isArray(o.material) && o.material.name === 'Peau' && o.material.userData.skin && o.material.map && !mats.includes(o.material)) mats.push(o.material); });
  if (!mats.length) return;
  if (!peau4kPossible()) { PEAU4K.etat = 'refus'; return; }
  PEAU4K.etat = 'charge';
  const peau4kPose = (t) => {
    const a = mats[0].map; t.flipY = a.flipY; t.colorSpace = a.colorSpace; t.wrapS = a.wrapS; t.wrapT = a.wrapT; t.channel = a.channel;
    t.anisotropy = Math.max(a.anisotropy || 1, Math.min(16, renderer.capabilities.getMaxAnisotropy())); t.needsUpdate = true;
    const vieux = new Set(); for (const m of mats) { if (m.map && m.map !== t) vieux.add(m.map); m.map = t; }
    vieux.forEach((x) => { try { x.dispose(); } catch (_) {} });
    PEAU4K.tex = t; PEAU4K.etat = 'ok';
    try { peau8kCharger(a); } catch (_) {}
  };
  // 7 déc. — peau4k_hd.webp : même peau, mais sur le tronc le grain de couleur est recalculé dans l'espace 3D du corps (le dépliage UV, étiré ~2 fois sur le ventre, les seins et les fesses,
  // transformait le grain en petits traits orientés, aspect « duvet » en gros plan). Repli sur peau4k.webp si le fichier manque.
  new THREE.TextureLoader().load(window.__peauHD === false ? './peau4k.webp' : './peau4k_hd.webp', peau4kPose, undefined, () => { new THREE.TextureLoader().load('./peau4k.webp', peau4kPose, undefined, () => { PEAU4K.etat = 'echec'; }); });
}
/* ---------- visage d'après les photos de référence d'Aiko : cheveux noirs, sourcils et cils noirs, yeux brun très foncé ----------
   Couleurs seulement (la forme du visage et la coupe de cheveux ne changent pas ici). Réversible : aiko.visage = '0' rend les couleurs d'origine au prochain chargement. */
const VISAGE = { fait: false, yeux: 0, cheveux: 0, sourcils: 0 };
function visageRef(force) {
  if (VISAGE.fait || !vrm) return; if (!force && store.get('aiko.visage', 'ref') === '0') { VISAGE.fait = true; return; }
  let pret = false; vrm.scene.traverse((o) => { if (o.isMesh && o.userData.browDone) pret = true; }); if (!pret && !force) return;   // on attend que les sourcils d'origine soient posés
  VISAGE.fait = true;
  HAIR_COL.value.setRGB(0.030, 0.027, 0.027);                                              // cuir chevelu : noir
  vrm.scene.traverse((o) => {
    if (!o.isMesh || !o.material || Array.isArray(o.material)) return; const m = o.material;
    if (/ponytail|hair/i.test(o.name) && !/brow|lash/i.test(o.name)) { m.color.setRGB(0.085, 0.078, 0.08); m.needsUpdate = true; VISAGE.cheveux++; }       // la texture brune × ce gris = noir, reflets gardés
    else if (/eyebrow/i.test(o.name)) { m.color.setRGB(0.035, 0.03, 0.03); m.opacity = 0.9; VISAGE.sourcils++; }
    else if (/eyelash/i.test(o.name)) { m.color.setRGB(0.030, 0.021, 0.017); }   // brun très foncé (le noir pur faisait des épines dures)
    else if (m.map && m.map.image && /high-poly|eye/i.test(m.name + ' ' + o.name) && !/brow|lash/i.test(o.name) && !m.userData.irisRef) {
      try { const img = m.map.image, w = img.width, h = img.height, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); g.drawImage(img, 0, 0, w, h);
        g.globalCompositeOperation = 'multiply';
        for (const [u, v] of [[0.707, 0.289], [0.289, 0.707]]) { const r = 0.125 * w, gr = g.createRadialGradient(u * w, v * h, 0, u * w, v * h, r);   // les deux iris de la texture (mesurés sur l'image)
          gr.addColorStop(0, 'rgb(150,95,60)'); gr.addColorStop(0.82, 'rgb(120,74,46)'); gr.addColorStop(1, 'rgb(255,255,255)'); g.fillStyle = gr; g.beginPath(); g.arc(u * w, v * h, r, 0, 6.2832); g.fill(); }
        const t = new THREE.CanvasTexture(cv), a = m.map; t.flipY = a.flipY; t.colorSpace = a.colorSpace; t.wrapS = a.wrapS; t.wrapT = a.wrapT; t.channel = a.channel; t.anisotropy = a.anisotropy;
        m.map = t; m.userData.irisRef = true; m.needsUpdate = true; VISAGE.yeux++; } catch (e) { console.warn('[Aiko] yeux', e); }
    }
  });
}

/* ══ Cheveux et yeux : rendu plus réaliste, sans nouvelle image ══
   CHEVEUX
   - Reflets de cheveux (Kajiya-Kay, deux lobes décalés comme Scheuermann 2004) : la lumière file le long des mèches. La direction
     des mèches est lue dans la texture elle-même (tenseur de structure : orientation dominante des fibres, calculée une fois au chargement),
     car sur ces mèches la direction change d'une zone à l'autre (raie, queue de cheval).
   - Bords doux : une deuxième passe dessine seulement les bords à demi transparents (là où la passe opaque a coupé net),
     ce qui supprime les dents de scie à la naissance des cheveux même sans antialiasing.
   YEUX
   - Cornée : vernis transparent très lisse (reflet net de la lumière sur l'œil, comme un œil humide).
   - Iris : fibres radiales, collerette, cercle limbique plus sombre, ajoutés par calcul à la texture d'origine (couleur gardée).
   Réversible : aiko.cy = '0'. Seulement sur le modèle d'origine (mèches « ponytail », yeux « high-poly »). */
const QCY = { fait: false, cheveux: 0, yeux: 0, ms: 0 };
function cyFlowTex(img) {
  const N = 256, cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, N, N);
  const d = g.getImageData(0, 0, N, N).data, L = new Float32Array(N * N), A = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) { L[i] = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255; A[i] = d[i * 4 + 3] / 255; }
  const Jxx = new Float32Array(N * N), Jxy = new Float32Array(N * N), Jyy = new Float32Array(N * N), at = (x, y) => L[Math.min(N - 1, Math.max(0, y)) * N + Math.min(N - 1, Math.max(0, x))];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const gx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x - 1, y) + at(x - 1, y + 1)), gy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x, y - 1) + at(x + 1, y - 1));
    const i = y * N + x; Jxx[i] = gx * gx; Jxy[i] = gx * gy; Jyy[i] = gy * gy;
  }
  const flou = (S) => { const T = new Float32Array(N * N), R = 9; for (let p = 0; p < 2; p++) { const src = p ? T : S, dst = p ? S : T;   // flou de boîte séparable (2 × 9 px)
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0, n = 0; for (let k = -R; k <= R; k++) { const xx = p ? x : x + k, yy = p ? y + k : y; if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue; s += src[yy * N + xx]; n++; } dst[y * N + x] = s / n; } } };
  flou(Jxx); flou(Jxy); flou(Jyy);
  const out = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) {
    const a = Jxx[i] - Jyy[i], b = 2 * Jxy[i], m = Math.hypot(a, b), tr = Jxx[i] + Jyy[i];
    // le gradient est PERPENDICULAIRE aux fibres : angle double du gradient = (a, b) → angle double des fibres = (−a, −b)
    const c2 = m > 1e-9 ? -a / m : 1, s2 = m > 1e-9 ? -b / m : 0, coh = tr > 1e-9 ? Math.min(1, m / tr) : 0;
    out[i * 4] = Math.round((c2 * 0.5 + 0.5) * 255); out[i * 4 + 1] = Math.round((s2 * 0.5 + 0.5) * 255); out[i * 4 + 2] = Math.round(coh * 255); out[i * 4 + 3] = Math.round(A[i] * 255);
  }
  const t = new THREE.DataTexture(out, N, N, THREE.RGBAFormat); t.needsUpdate = true; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.flipY = false; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}
const CY_KK = { value: new THREE.Vector4(window.__kk1 ?? 0.10, window.__kk2 ?? 0.06, window.__kks1 ?? -0.10, window.__kks2 ?? 0.15) };
const CY_MECHE = { value: (() => { try { return localStorage.getItem('aiko.meches') === '0' ? 0 : (window.__meche ?? 1); } catch (_) { return 1; } })() };   // « aiko.meches » = '0' rend l'ancienne chevelure
function cyHairShader(m, flow) {
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    if (prev) try { prev.call(m, sh, r); } catch (_) {}
    sh.uniforms.uFlow = { value: flow }; sh.uniforms.uKK = CY_KK; sh.uniforms.uMeche = CY_MECHE;
    sh.fragmentShader = 'uniform sampler2D uFlow; uniform vec4 uKK; uniform float uMeche;\nfloat hM_(float x){ return fract(sin(x * 127.1) * 43758.5453); }\nfloat nM_(float x){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(hM_(i), hM_(i + 1.0), f); }\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `
  #ifdef USE_MAP
  {
    vec4 fl_ = texture2D(uFlow, vMapUv); float th_ = atan(fl_.g * 2.0 - 1.0, fl_.r * 2.0 - 1.0) * 0.5; vec2 dir_ = vec2(cos(th_), sin(th_));
    // (28 déc.) MÈCHES FINES. Vu en photo de près : la chevelure était une coque noire unie, à facettes. Ici chaque mèche a sa teinte et son
    // décalage de reflet (la « texture de décalage » de Scheuermann 2004, calculée au lieu d'être peinte) : des fils se dessinent le long des fibres.
    float sc_ = vMapUv.x + 0.012 * nM_(vMapUv.y * 9.0 + floor(vMapUv.x * 60.0) * 3.1);   /* fibres le long de l'axe vertical de la texture (vérifié sur l'image) ; léger ondulé */ float fw_ = fwidth(sc_ * 380.0);
    float fin_ = uMeche * (1.0 - smoothstep(0.35, 1.1, fw_)), gros_ = uMeche * (1.0 - smoothstep(0.35, 1.1, fw_ * 0.16));
    float mG_ = nM_(sc_ * 60.0), mF_ = nM_(sc_ * 380.0 + 3.7), mT_ = nM_(sc_ * 1150.0 + 9.1);
    float me_ = mix(0.5, mG_, gros_) * 0.45 + mix(0.5, mF_ * 0.65 + mT_ * 0.35, fin_) * 0.55;
    outgoingLight *= mix(1.0, 0.5 + 1.0 * me_, max(fin_, gros_ * 0.6));
    vec3 q0_ = dFdx(-vViewPosition), q1_ = dFdy(-vViewPosition); vec2 st0_ = dFdx(vMapUv), st1_ = dFdy(vMapUv);
    vec3 N_ = normal, q1p_ = cross(q1_, N_), q0p_ = cross(N_, q0_);
    vec3 Tu_ = q1p_ * st0_.x + q0p_ * st1_.x, Tv_ = q1p_ * st0_.y + q0p_ * st1_.y;
    vec3 T_ = Tu_ * dir_.x + Tv_ * dir_.y; float lt_ = length(T_);
    if (lt_ > 1e-8) {
      T_ /= lt_; vec3 V_ = normalize(-vViewPosition), add_ = vec3(0.0);
      #if NUM_DIR_LIGHTS > 0
      for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
        vec3 L_ = directionalLights[i].direction, H_ = normalize(L_ + V_);
        float dM_ = (me_ - 0.5) * 0.5 * max(fin_, gros_); vec3 T1_ = normalize(T_ + (uKK.z + dM_) * N_), T2_ = normalize(T_ + (uKK.w + dM_) * N_);
        float d1_ = dot(T1_, H_), d2_ = dot(T2_, H_);
        float s1_ = pow(sqrt(max(0.0, 1.0 - d1_ * d1_)), 160.0) * uKK.x, s2_ = pow(sqrt(max(0.0, 1.0 - d2_ * d2_)), 36.0) * uKK.y;
        add_ += directionalLights[i].color * smoothstep(-0.1, 0.5, dot(N_, L_)) * (s1_ * vec3(1.0) + s2_ * diffuseColor.rgb * 2.2) * mix(1.0, 0.35 + 2.6 * me_ * me_, max(fin_, gros_)) * (1.0 + 0.25 * uMeche);
      }
      #endif
      outgoingLight += add_ * fl_.b * fl_.b * smoothstep(0.02, 0.25, dot(diffuseColor.rgb, vec3(0.333)) * 4.0);   // seulement où les mèches sont nettes (orientation fiable) et sur la fibre, pas dans les trous
    }
  }
  #endif
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'aiko-cheveux-kk2';
  m.needsUpdate = true;
}
function cyIris(m) {
  try {
    const img = m.map.image, W = Math.max(1024, img.width), cv = document.createElement('canvas'); cv.width = cv.height = W; const g = cv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, W, W);
    const D = g.getImageData(0, 0, W, W), p = D.data;
    const h = (x) => { const s = Math.sin(x * 127.1) * 43758.5453; return s - Math.floor(s); };
    // Iris peint en couleur ABSOLUE (brun foncé des photos de référence : brun chaud visible, pas noir) : la texture d'origine a un iris
    // presque noir (23,18,11), et la teinte brune posée par-dessus (21-peau4k) le multipliait encore — à l'écran il paraissait noir-gris.
    // Mesures sur la texture (512 px) : pupille jusqu'à r = 0,30 R, iris jusqu'à 0,95 R, limbe 0,95–1,05 R (R = 0,118 de la largeur).
    const mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const C0 = [17, 11, 8], CC = [36, 23, 15], CM = [26, 16, 11], CL = [9, 6, 5];   // près de la pupille, collerette, iris, cercle limbique (sRGB) — brun foncé des photos (essai : 2× plus clair paraissait ambre)
    for (const [u, v] of [[0.707, 0.289], [0.289, 0.707]]) {   // les deux iris de la texture (mêmes centres que les couleurs du visage)
      const cx = u * W, cy = v * W, R = 0.118 * W;
      for (let y = Math.floor(cy - R * 1.06); y <= cy + R * 1.06; y++) for (let x = Math.floor(cx - R * 1.06); x <= cx + R * 1.06; x++) {
        const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy) / R; if (r > 1.05 || r < 0.29) continue;
        const a = Math.atan2(dy, dx), k = (Math.floor(a / (2 * Math.PI) * 90) + 90) % 90;
        const fib = 0.5 + 0.5 * Math.sin(a * 90 + 3 * h(k) + r * 4) * (0.6 + 0.4 * h(k + 7));                      // fibres radiales (stroma)
        const crypt = Math.max(0, h(k * 3 + Math.floor(r * 6)) - 0.82) * 4 * (r > 0.45 && r < 0.85 ? 1 : 0);         // cryptes sombres
        const t = (r - 0.30) / 0.65, coll = Math.exp(-Math.pow((t - 0.27) / 0.09, 2));
        const i = (y * W + x) * 4, f = (0.80 + 0.38 * fib - 0.35 * crypt);
        for (let c = 0; c < 3; c++) {
          let col = mix(C0[c], CM[c], ss(0.0, 0.35, t)); col = mix(col, CC[c], coll * 0.75); col = mix(col, CL[c], ss(0.78, 0.98, t)); col *= f;
          col = mix(10, col, ss(0.29, 0.335, r));                                       // bord de pupille (collerette pupillaire sombre)
          const w_ = 1 - ss(0.97, 1.05, r);                                              // au-delà du limbe : la sclère d'origine reprend
          p[i + c] = Math.max(0, Math.min(255, mix(p[i + c], col, w_)));
        }
      }
    }
    g.putImageData(D, 0, 0);
    const t = new THREE.CanvasTexture(cv), a = m.map; t.flipY = a.flipY; t.colorSpace = a.colorSpace; t.wrapS = a.wrapS; t.wrapT = a.wrapT; t.channel = a.channel;
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t;
  } catch (e) { console.warn('[Aiko] iris', e); return null; }
}
// bords des mèches : l'alpha de la texture d'origine est presque binaire (pixels en escalier agrandis à l'écran) ; on l'adoucit d'un léger flou
// (2 px sur 1024) et on garde la couleur : la découpe de la passe opaque devient lisse, la passe des bords fait le fondu
function cyAlphaDoux(map) {
  try { const img = map.image, w = img.width, h = img.height, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0); const D = g.getImageData(0, 0, w, h), p = D.data;
    const cb = document.createElement('canvas'); cb.width = w; cb.height = h; const gb = cb.getContext('2d', { willReadFrequently: true }); gb.filter = 'blur(' + Math.max(1, Math.round(w / 512)) + 'px)'; gb.drawImage(img, 0, 0);
    const B = gb.getImageData(0, 0, w, h).data; for (let i = 3; i < p.length; i += 4) p[i] = B[i];
    g.putImageData(D, 0, 0); const t = new THREE.CanvasTexture(cv); t.flipY = map.flipY; t.colorSpace = map.colorSpace; t.wrapS = map.wrapS; t.wrapT = map.wrapT; t.channel = map.channel; t.anisotropy = map.anisotropy; return t;
  } catch (e) { return map; }
}
/* Occlusion des paupières sur le globe (comme le maillage « eye occlusion » des personnages photoréalistes) : le blanc de l'œil s'assombrit
   vers les coins et sous la paupière supérieure. Calcul dans le repère de la TÊTE (le globe tourne avec le regard, l'ombre des paupières non) :
   direction « devant » et « haut » de la tête mesurées une fois sur les globes (centre -> cornée), puis suivies avec l'os de la tête. */
const CY_OEIL = { uF: { value: new THREE.Vector3(0, 0, 1) }, uU: { value: new THREE.Vector3(0, 1, 0) }, uK: { value: new THREE.Vector2(window.__eocc ?? 1.0, 0) }, ok: false };
function cyOeilOcclusion(o, m) {
  try {
    const hb = bones && bones.head, g = o.geometry, P = g.attributes.position, UV = g.attributes.uv; if (!hb || !UV) return;
    o.updateMatrixWorld(true); const v = new THREE.Vector3(), cen = [new THREE.Vector3(), new THREE.Vector3()], n = [0, 0], ic = [[0.707, 0.289], [0.289, 0.707]], best = [[1e9, -1], [1e9, -1]];
    for (let i = 0; i < P.count; i++) { o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld); const s = P.getX(i) < 0 ? 0 : 1; cen[s].add(v); n[s]++;
      for (let k = 0; k < 2; k++) { const d = (UV.getX(i) - ic[k][0]) ** 2 + (UV.getY(i) - ic[k][1]) ** 2; if (d < best[k][0]) best[k] = [d, i]; } }
    if (!n[0] || !n[1] || best[0][1] < 0 || best[1][1] < 0) return; cen[0].divideScalar(n[0]); cen[1].divideScalar(n[1]);
    const fw = new THREE.Vector3();
    for (let k = 0; k < 2; k++) { o.getVertexPosition(best[k][1], v); v.applyMatrix4(o.matrixWorld); const c = v.distanceTo(cen[0]) < v.distanceTo(cen[1]) ? cen[0] : cen[1]; fw.add(v.clone().sub(c).normalize()); }
    fw.normalize(); const up = new THREE.Vector3(0, 1, 0).addScaledVector(fw, -fw.y).normalize();
    const q = hb.getWorldQuaternion(new THREE.Quaternion()).invert(), fL = fw.clone().applyQuaternion(q), uL = up.clone().applyQuaternion(q), qq = new THREE.Quaternion();
    const avant = o.onBeforeRender;   // enchaîné : on ne remplace pas un éventuel autre traitement
    o.onBeforeRender = function (...a) { try { avant.apply(this, a); } catch (_) {} hb.getWorldQuaternion(qq); CY_OEIL.uF.value.copy(fL).applyQuaternion(qq); CY_OEIL.uU.value.copy(uL).applyQuaternion(qq); };
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uEF = CY_OEIL.uF; sh.uniforms.uEU = CY_OEIL.uU; sh.uniforms.uEK = CY_OEIL.uK;
      sh.fragmentShader = 'uniform vec3 uEF; uniform vec3 uEU; uniform vec2 uEK;\n' + sh.fragmentShader
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  vec3 nWo_ = normalize((vec4(normal, 0.0) * viewMatrix).xyz); float cfo_ = dot(nWo_, uEF), cuo_ = dot(nWo_, uEU);
  float occO_ = 1.0 - uEK.x * (0.58 * smoothstep(0.93, 0.62, cfo_) + 0.40 * smoothstep(0.05, 0.42, cuo_));   // coins, puis dessous de la paupière supérieure
  occO_ = clamp(occO_, 0.28, 1.0); diffuseColor.rgb *= occO_;`)
        .replace('#include <opaque_fragment>', 'outgoingLight *= mix(1.0, occO_, 0.7);\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => 'aiko-oeil-occ'; CY_OEIL.ok = true;
  } catch (e) { console.warn('[Aiko] occlusion des yeux', e); }
}
function qualiteCY() {
  if (QCY.fait || !vrm) return; QCY.fait = true; if (store.get('aiko.cy', '1') === '0' || window.__nocy) return;
  const t0 = performance.now(), hair = [], eyes = [];
  vrm.scene.traverse((o) => { if (!o.isMesh || !o.material || Array.isArray(o.material)) return;
    if (/ponytail/i.test(o.name) && o.material.map && o.material.map.image) hair.push(o);
    else if (/high-?poly/i.test(o.name) && o.material.map && o.material.map.image) eyes.push(o); });
  for (const o of hair) {
    try {
      const m = o.material, flow = cyFlowTex(m.map.image); m.map = cyAlphaDoux(m.map); cyHairShader(m, flow);
      // passe des bords : mêmes os, même géométrie ; ne dessine que là où la passe opaque n'a rien écrit (profondeur strictement plus proche)
      const b = m.clone(); b.transparent = true; b.depthWrite = false; b.alphaTest = 0.02; b.alphaToCoverage = false; b.depthFunc = THREE.LessDepth; cyHairShader(b, flow);
      const e = o.isSkinnedMesh ? new THREE.SkinnedMesh(o.geometry, b) : new THREE.Mesh(o.geometry, b);
      if (o.isSkinnedMesh) e.bind(o.skeleton, o.bindMatrix);
      e.name = 'bordsMeches'; e.castShadow = false; e.receiveShadow = o.receiveShadow; e.renderOrder = (o.renderOrder || 0) + 1; e.frustumCulled = o.frustumCulled;
      if (o.morphTargetInfluences) e.morphTargetInfluences = o.morphTargetInfluences;
      o.add(e); e.matrixAutoUpdate = false; e.matrix.identity();   // enfant sans décalage : suit la visibilité des cheveux (bouton 💇)
      QCY.cheveux++;
    } catch (err) { console.warn('[Aiko] cheveux', err); }
  }
  for (const o of eyes) {
    try {
      const old = o.material, map = cyIris(old) || old.map;
      const m = new THREE.MeshPhysicalMaterial({ name: old.name, map, color: old.color.clone().multiplyScalar(0.86),   // blanc de l'œil moins éclatant (la sclère n'est jamais blanc pur)
        alphaTest: old.alphaTest, transparent: old.transparent, side: old.side,
        roughness: 0.32, metalness: 0, clearcoat: 1.0, clearcoatRoughness: 0.035, specularIntensity: 0.7, envMapIntensity: window.__eenv ?? 0.4 });   // reflet d'environnement réduit : sur un globe très lisse il faisait une grande traînée blanche ; le reflet net de la lumière reste
      cyOeilOcclusion(o, m);
      // ESSAI réalisme (copie de test) : l'iris de ce maillage est une cuvette ; éclairée avec un vernis brillant elle faisait des anneaux gris concentriques (œil « bille chromée »).
      // -> iris éclairé à plat et sans brillance ; la brillance (reflet de la lumière) est portée par la coque de cornée, en couche additive, comme sur un œil réel.
      { const occ = m.onBeforeCompile; m.clearcoat = 0; m.roughness = 0.5; m.specularIntensity = 0.35;
        m.onBeforeCompile = (sh, r) => { if (occ) occ(sh, r);
          sh.fragmentShader = sh.fragmentShader
            .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  if (vMapUv.x > 0.86 && vMapUv.y > 0.86) discard;\n  float dI_ = min(distance(vMapUv, vec2(0.707, 0.289)), distance(vMapUv, vec2(0.289, 0.707))); float wI_ = 1.0 - smoothstep(0.112, 0.128, dI_);\n  vec3 nIr_ = normalize((viewMatrix * vec4(uEF, 0.0)).xyz);\n  { vec2 cI_ = distance(vMapUv, vec2(0.707, 0.289)) < distance(vMapUv, vec2(0.289, 0.707)) ? vec2(0.707, 0.289) : vec2(0.289, 0.707); vec2 dU_ = (vMapUv - cI_) / 0.118;\n    vec3 q0_ = dFdx(-vViewPosition), q1_ = dFdy(-vViewPosition); vec2 s0_ = dFdx(vMapUv), s1_ = dFdy(vMapUv); vec3 q1p_ = cross(q1_, nIr_), q0p_ = cross(nIr_, q0_);\n    vec3 rad_ = (q1p_ * s0_.x + q0p_ * s1_.x) * dU_.x + (q1p_ * s0_.y + q0p_ * s1_.y) * dU_.y; float lr_ = length(rad_);\n    if (lr_ > 1e-9) nIr_ = normalize(nIr_ - ' + (window.__irisConc ?? 0.9).toFixed(3) + ' * min(1.0, length(dU_)) * rad_ / lr_); }   /* iris en cuvette : sa normale penche vers la pupille, la lumiere eclaire le cote oppose a la source */\n  normal = normalize(mix(normal, nIr_, wI_));')
            .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n  material.roughness = mix(material.roughness, 1.0, wI_); material.specularColor *= 1.0 - wI_;'); };
        m.customProgramCacheKey = () => 'aiko-oeil-cuvette';
        const c = new THREE.MeshPhysicalMaterial({ name: 'cornee', map: old.map, color: 0x000000, roughness: window.__cor ?? 0.07, metalness: 0, specularIntensity: 1, envMapIntensity: window.__coenv ?? 0.22, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: old.side });
        c.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '  if (vMapUv.x < 0.86 || vMapUv.y < 0.86) discard;\n  diffuseColor = vec4(0.0, 0.0, 0.0, 1.0);'); };
        c.customProgramCacheKey = () => 'aiko-cornee';
        const e = o.isSkinnedMesh ? new THREE.SkinnedMesh(o.geometry, c) : new THREE.Mesh(o.geometry, c);
        if (o.isSkinnedMesh) e.bind(o.skeleton, o.bindMatrix);
        e.name = 'cornee'; e.castShadow = false; e.receiveShadow = false; e.renderOrder = (o.renderOrder || 0) + 1; e.frustumCulled = o.frustumCulled;
        if (o.morphTargetInfluences) e.morphTargetInfluences = o.morphTargetInfluences;
        o.add(e); e.matrixAutoUpdate = false; e.matrix.identity();
        // ESSAI : texture d'œil CC0 (paquet « realistic eyes » de la communauté MakeHuman) — sclère veinée, iris brun texturé ; même dépliage UV
        if (!window.__noYeux) new THREE.TextureLoader().load((() => { try { return localStorage.getItem('aiko.iris') === '0'; } catch (_) { return false; } })() ? './yeux.webp' : './yeux_clair.webp', (t) => {   /* (28 déc.) iris brun qui se lit : l'ancien (28,11,3 au plus clair) sortait noir à l'écran. « aiko.iris » = '0' rend l'ancien */  const a0 = old.map; t.flipY = a0.flipY; t.colorSpace = a0.colorSpace; t.wrapS = a0.wrapS; t.wrapT = a0.wrapT; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); m.map = t; m.alphaTest = 0; m.transparent = false; m.needsUpdate = true; }, undefined, () => {}); }
      m.userData.irisRef = true; o.material = m; QCY.yeux++;
    } catch (err) { console.warn('[Aiko] yeux', err); }
  }
  QCY.ms = Math.round(performance.now() - t0);
}

/* ---------- Anatomie pelvienne interne (module séparé, caché par défaut) ----------
   Rectum, sphincters (structures musculaires seulement), plancher pelvien, fosses ischio-anales, corps périnéal interne.
   Hors module : marge anale, canal anal (revêtement), peau périanale, vulve, vagin — rien de cela n'est construit ici.
   Le corps d'Aiko n'est jamais modifié : ce module est un enfant de l'os du bassin de son squelette, affiché sur demande
   Commandes du chat : « anatomie » · « anatomie coupe [sagittale|coronale|transversale] » · « anatomie off » · « anatomie diagnostic »
   · « anatomie animation » / « stop » · « anatomie contraction | relâchement | repos » · « anatomie rectum 120 » (mL)
   · « anatomie vaisseaux | nerfs | organes | ligaments | muscles | rectum | repères » (afficher / masquer) · « anatomie test » (validation).
   V5-V7 : vaisseaux, nerfs, ganglions, utérus et ses couches (sans portion vaginale), ovaires, trompes, ligaments, vessie, uretères,
   urètre proximal et sphincter interne, valvules de Houston, transverse superficiel du périnée.

   Repères (mm, repère du modèle : x latéral, y vers le haut, z vers l'avant) — origine de chaque valeur :
   [M] mesure sur le corps d'Aiko · [R] référence anatomique · [A] paramètre artistique (corps stylisé : bassin 456 mm
   de large, environ 1,2 à 1,4 fois la moyenne ; les relations anatomiques sont gardées, les distances mises à son échelle).
   - Marge anale (repère seulement, non construite) : (0, 163, -92) [M] fin du périnée plat, début du sillon.
   - Canal : axe vers le haut et l'avant, 25° de la verticale ; longueur 32 mm [R] environ 3 cm.
   - Jonction anorectale J = marge + 32 mm le long de l'axe [R].
   - Pointe du coccyx : 35 mm en arrière de J, 2 mm plus bas [R] (la jonction est près de la ligne pubo-coccygienne) « 2-3 cm en avant de la pointe du coccyx » × 1,3 [A].
   - Angle anorectal au repos : environ 95° [R] maintenu par le puborectal.
   - Rectum : 130 mm [R] 12-15 cm, suit la concavité du sacrum, ampoule dilatée en bas [R].
   - Sphincter interne : diamètre intérieur 8,5 mm, extérieur 20 mm (femme plus âgée) [R] ; il épaissit avec l'âge [R].
   - Sphincter externe : épaisseur 4 mm [R] ; trois parties ; à l'avant, absent ou mince dans sa partie haute [R].
   - Symphyse pubienne (centre) : (0, 255, 55) [M/A] 37 mm derrière le sommet du pubis.
   - Tubérosités ischiatiques : x ±70 [R×A] 11 cm × 1,3 ; épines ischiatiques : x ±62, plus hautes et plus en arrière [R×A]. */
const ANAT = { groupe: null, actif: false, coupe: false, corpsMat: null, diag: false, anim: false, commande: 'repos', tC: 0, tAnim: 0, etat: { plancher: 0, eas: 0, ias: 1, vol: 0 }, cible: { vol: 0 }, rair: null, sale: true, perf: 0 };
const ANAT_MM = 1650 / 1.9788;                       // mm par unité du modèle
function anatV(x, y, z) { return new THREE.Vector3(x / ANAT_MM, y / ANAT_MM, z / ANAT_MM); }
function anatCourbe(pts) { return new THREE.CatmullRomCurve3(pts.map((p) => anatV(p[0], p[1], p[2])), false, 'centripetal'); }
/* ── Textures de relief procédurales (cartes de normales 256², sans raccord) ──
   Coordonnées UV exprimées en tuiles de taille réelle (mm modèle / taille de tuile) : une seule texture partagée par matériau,
   l'axe U suit toujours la direction des fibres (fibres le long d'une sangle, autour d'un anneau, du pubis vers le raphé pour les nappes). */
const ANAT_TEX = {};
function anatNormalMap(hauteur, force) {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const ctx = c.getContext('2d'), im = ctx.createImageData(N, N), H = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) H[y * N + x] = hauteur(x / N, y / N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const g = (xx, yy) => H[((yy + N) % N) * N + ((xx + N) % N)], dx = (g(x + 1, y) - g(x - 1, y)) * force, dy = (g(x, y + 1) - g(x, y - 1)) * force, l = Math.hypot(dx, dy, 1), k = 4 * (y * N + x);
    im.data[k] = (-dx / l * 0.5 + 0.5) * 255; im.data[k + 1] = (-dy / l * 0.5 + 0.5) * 255; im.data[k + 2] = (1 / l * 0.5 + 0.5) * 255; im.data[k + 3] = 255; }
  ctx.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
function anatTextures() {
  if (ANAT_TEX.fibres) return ANAT_TEX; let gr = 7; const alea = () => (gr = (gr * 16807) % 2147483647) / 2147483647, TP = Math.PI * 2;
  const ph = Array.from({ length: 12 }, alea);
  // fibres : faisceaux parallèles à U (20 par tuile), légèrement ondulés, épaisseur variable
  ANAT_TEX.fibres = anatNormalMap((u, v) => { const w = 0.012 * Math.sin(TP * (2 * u + ph[0])) + 0.006 * Math.sin(TP * (5 * u + 3 * v + ph[1])); const f = Math.sin(TP * (20 * (v + w))); return 0.5 + 0.5 * Math.sign(f) * Math.pow(Math.abs(f), 0.6) * (0.75 + 0.25 * Math.sin(TP * (3 * v + ph[2]))); }, 2.2);
  // muqueuse : plis irréguliers (somme de sinus de fréquences entières : sans raccord)
  ANAT_TEX.muqueuse = anatNormalMap((u, v) => { let h = 0; for (let i = 0; i < 6; i++) { const a = 3 + i * 2, b = 2 + ((i * 5) % 7); h += Math.sin(TP * (a * u + b * v + ph[i])) / (1 + i * 0.6); } return 0.5 + 0.18 * h; }, 1.6);
  // graisse : lobules (cellules de Voronoï sur un tore, donc sans raccord)
  const pts = Array.from({ length: 40 }, () => [alea(), alea()]);
  ANAT_TEX.graisse = anatNormalMap((u, v) => { let d1 = 9, d2 = 9; for (const p of pts) { let dx = Math.abs(u - p[0]), dy = Math.abs(v - p[1]); dx = Math.min(dx, 1 - dx); dy = Math.min(dy, 1 - dy); const d = dx * dx + dy * dy; if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; } return Math.min(1, (Math.sqrt(d2) - Math.sqrt(d1)) * 9); }, 1.4);
  return ANAT_TEX;
}
// UV en tuiles réelles. Tubes de anatTube : u = longueur, v = tour. fibresAutour : fibres circulaires (on échange).
function anatUVTube(g, longueurMm, tourMm, tuileMm, fibresAutour) {
  const uv = g.attributes.uv; if (!uv) return g;
  for (let k = 0; k < uv.count; k++) { const a = uv.getX(k) * longueurMm / tuileMm, b = uv.getY(k) * tourMm / tuileMm; if (fibresAutour) uv.setXY(k, b, a); else uv.setXY(k, a, b); }
  uv.needsUpdate = true; return g;
}

// axes d une section : le premier est celui du plan sagittal (c est lui que l ovale aplatit : avant-arrière), le second est latéral
function anatAxes(fr, i) { const N = fr.normals[i], B = fr.binormals[i]; return Math.abs(N.x) > Math.abs(B.x) ? [B, N] : [N, B]; }
// Tube à rayon variable le long d'une courbe (r(t) en mm), ouvert aux deux bouts (la lumière se voit en coupe).
function anatTube(courbe, rayon, nL, nR, ellipse) {
  const g = new THREE.TubeGeometry(courbe, nL, 1, nR, false), P = g.attributes.position, fr = courbe.computeFrenetFrames(nL, false);
  for (let i = 0; i <= nL; i++) {
    const t = i / nL, c = courbe.getPointAt(t), r = rayon(t) / ANAT_MM, [N, B] = anatAxes(fr, i);
    for (let j = 0; j <= nR; j++) {
      const a = (j / nR) * Math.PI * 2, k = i * (nR + 1) + j, e = ellipse ? ellipse(t) : 1;
      const v = c.clone().addScaledVector(N, Math.cos(a) * r * e).addScaledVector(B, Math.sin(a) * r);
      P.setXYZ(k, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals(); return g;
}
// Tube fermé aux deux bouts (organe plein : utérus, ovaire) : couvercles en éventail sur le premier et le dernier anneau.
// Manchon en fer à cheval autour d une courbe du plan médian : secteur ±demiAngle autour de l avant, ouvert en arrière ; solide fermé.
function anatManchon(courbe, r0, r1, demiAngle, nL, nA) {
  const pos = [], uv = [], idx = [], id = (l, i, j) => (l * (nL + 1) + i) * (nA + 1) + j, L = courbe.getLength() * ANAT_MM;
  for (let l = 0; l < 2; l++) for (let i = 0; i <= nL; i++) { const c = courbe.getPointAt(i / nL), T = courbe.getTangentAt(i / nL), A = new THREE.Vector3(0, -T.z, T.y).normalize(); if (A.z < 0) A.negate();
    for (let j = 0; j <= nA; j++) { const th = -demiAngle + 2 * demiAngle * j / nA, r = (l ? r1 : r0) / ANAT_MM; pos.push(c.x + Math.sin(th) * r, c.y + A.y * Math.cos(th) * r, c.z + A.z * Math.cos(th) * r); uv.push(i / nL * L / 40, j / nA * 2 * demiAngle * r1 / 40); } }
  const P = (k) => new THREE.Vector3(pos[3 * k], pos[3 * k + 1], pos[3 * k + 2]);
  const tri = (a, b, c, ctr) => { const pa = P(a), n = P(b).sub(pa).cross(P(c).sub(pa)), g = pa.add(P(b)).add(P(c)).multiplyScalar(1 / 3).sub(ctr); if (n.dot(g) >= 0) idx.push(a, b, c); else idx.push(a, c, b); };
  for (let i = 0; i < nL; i++) for (let j = 0; j < nA; j++) {
    const q = [0, 1].map((l) => [id(l, i, j), id(l, i + 1, j), id(l, i + 1, j + 1), id(l, i, j + 1)]), ctr = new THREE.Vector3(); q.flat().forEach((k) => ctr.add(P(k))); ctr.multiplyScalar(1 / 8);
    const quad = (a, b, c, d) => { tri(a, b, c, ctr); tri(a, c, d, ctr); };
    quad(...q[1]); quad(...q[0]);
    if (i === 0) quad(q[0][0], q[0][3], q[1][3], q[1][0]); if (i === nL - 1) quad(q[0][1], q[0][2], q[1][2], q[1][1]);
    if (j === 0) quad(q[0][0], q[0][1], q[1][1], q[1][0]); if (j === nA - 1) quad(q[0][3], q[0][2], q[1][2], q[1][3]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function anatTubeFerme(courbe, rayon, nL, nR, ellipse) {
  const g = anatTube(courbe, rayon, nL, nR, ellipse), P = g.attributes.position, pos = Array.from(P.array), idx = Array.from(g.index.array), nR1 = nR + 1;
  for (const [i, sens] of [[0, 1], [nL, -1]]) { let cx = 0, cy = 0, cz = 0; for (let j = 0; j < nR; j++) { const k = i * nR1 + j; cx += P.getX(k); cy += P.getY(k); cz += P.getZ(k); }
    const c = pos.length / 3; pos.push(cx / nR, cy / nR, cz / nR); for (let j = 0; j < nR; j++) { const a = i * nR1 + j, b = i * nR1 + j + 1; if (sens > 0) idx.push(c, a, b); else idx.push(c, b, a); } }
  const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); h.setIndex(idx); h.computeVertexNormals(); return h;
}
function anatEllipsoide(c, r, rot) { const g = new THREE.SphereGeometry(1, 28, 20); g.scale(r[0] / ANAT_MM, r[1] / ANAT_MM, r[2] / ANAT_MM); if (rot) g.rotateX(rot[0]).rotateZ(rot[2] || 0); g.translate(c[0] / ANAT_MM, c[1] / ANAT_MM, c[2] / ANAT_MM); return g; }
// Anneau musculaire (cylindre creux épais) autour d'un axe, avec une ouverture angulaire possible (a0..a1 en radians, autour de l'axe).
function anatAnneau(bas, haut, rIn, rOut, a0, a1, n) {
  const ax = haut.clone().sub(bas), L = ax.length(); ax.normalize();
  const u = new THREE.Vector3(0, 0, 1).sub(ax.clone().multiplyScalar(ax.z)).normalize();   // vers l'avant, perpendiculaire à l'axe
  const w = ax.clone().cross(u);
  const pos = [], idx = [], seg = n || 48, ring = (rr, h) => { const s = []; for (let j = 0; j <= seg; j++) { const a = a0 + (a1 - a0) * j / seg; const p = bas.clone().addScaledVector(ax, h).addScaledVector(u, Math.cos(a) * rr).addScaledVector(w, Math.sin(a) * rr); pos.push(p.x, p.y, p.z); s.push(pos.length / 3 - 1); } return s; };
  const b0 = ring(rIn / ANAT_MM, 0), b1 = ring(rOut / ANAT_MM, 0), h0 = ring(rIn / ANAT_MM, L), h1 = ring(rOut / ANAT_MM, L);
  const uvs = [], tour = (a1 - a0) * (rIn + rOut) / 2, hautMm = L * ANAT_MM; for (const [r, h] of [[rIn, 0], [rOut, 0], [rIn, 1], [rOut, 1]]) for (let j = 0; j <= seg; j++) uvs.push(j / seg * tour / 20, h * hautMm / 20 + (r === rOut ? 0.07 : 0));
  const quad = (A, B, C, D) => idx.push(A, B, C, A, C, D);
  for (let j = 0; j < seg; j++) {
    quad(b1[j], b1[j + 1], h1[j + 1], h1[j]); quad(b0[j + 1], b0[j], h0[j], h0[j + 1]);    // faces extérieure et intérieure
    quad(b0[j], b0[j + 1], b1[j + 1], b1[j]); quad(h0[j + 1], h0[j], h1[j], h1[j + 1]);    // bords bas et haut
  }
  if (a1 - a0 < Math.PI * 2 - 1e-3) { quad(b0[0], b1[0], h1[0], h0[0]); quad(b1[seg], b0[seg], h0[seg], h1[seg]); }   // bords de l'ouverture
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// Nappe musculaire épaisse entre deux bords (listes de points en mm), épaisseur e mm le long de la normale.
function anatNappe(bordA, bordB, e, nU, creux) {   // creux (mm) : affaissement vers le bas au milieu de la nappe (cuvette / entonnoir)
  const cA = anatCourbe(bordA), cB = anatCourbe(bordB), nV = 10, pos = [], idx = [], grid = [], cx = (creux || 0) / ANAT_MM;
  for (let s = 0; s < 2; s++) { const g = []; for (let i = 0; i <= nU; i++) { const a = cA.getPointAt(i / nU), b = cB.getPointAt(i / nU), row = []; for (let j = 0; j <= nV; j++) { const v = j / nV, p = a.clone().lerp(b, v); p.y -= cx * Math.sin(Math.PI * v) * Math.sin(Math.PI * Math.min(1, Math.max(0, (i / nU) * 1.15 - 0.05))); pos.push(p.x, p.y, p.z); row.push(pos.length / 3 - 1); } g.push(row); } grid.push(g); }
  const P = new THREE.Float32BufferAttribute(pos, 3), tmp = new THREE.BufferGeometry(); tmp.setAttribute('position', P);
  for (let i = 0; i < nU; i++) for (let j = 0; j < nV; j++) { const g = grid[0], a = g[i][j], b = g[i + 1][j], c = g[i + 1][j + 1], d = g[i][j + 1]; idx.push(a, b, c, a, c, d); }
  tmp.setIndex(idx.slice()); tmp.computeVertexNormals();                                        // normales de la face 1, pour décaler la face 2
  const N = tmp.attributes.normal;
  for (let i = 0; i <= nU; i++) for (let j = 0; j <= nV; j++) { const k0 = grid[0][i][j], k1 = grid[1][i][j]; P.setXYZ(k1, P.getX(k0) - N.getX(k0) * e / ANAT_MM, P.getY(k0) - N.getY(k0) * e / ANAT_MM, P.getZ(k0) - N.getZ(k0) * e / ANAT_MM); }
  for (let i = 0; i < nU; i++) for (let j = 0; j < nV; j++) { const g = grid[1], a = g[i][j], b = g[i + 1][j], c = g[i + 1][j + 1], d = g[i][j + 1]; idx.push(a, c, b, a, d, c); }
  const bord = (k0, k1, k2, k3) => idx.push(k0, k1, k2, k0, k2, k3);
  for (let i = 0; i < nU; i++) { bord(grid[0][i][0], grid[1][i][0], grid[1][i + 1][0], grid[0][i + 1][0]); bord(grid[0][i + 1][nV], grid[1][i + 1][nV], grid[1][i][nV], grid[0][i][nV]); }
  const uvs = new Float32Array(P.count * 2), lA = cA.getLength() * ANAT_MM, lAB = cA.getPointAt(0.5).distanceTo(cB.getPointAt(0.5)) * ANAT_MM;
  for (let s2 = 0; s2 < 2; s2++) for (let i = 0; i <= nU; i++) for (let j = 0; j <= nV; j++) { const k = grid[s2][i][j]; uvs[2 * k] = j / nV * lAB / 40; uvs[2 * k + 1] = i / nU * lA / 40; }   // u : de A vers B (fibres)
  const g = new THREE.BufferGeometry(); g.setAttribute('position', P); g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
let ANAT_RECT = [6, -20, 24, -42], ANAT_COC = -2;   // rectum distal : 2 points de contrôle (mm, relatifs à la jonction) ; hauteur de la pointe du coccyx au-dessus de la jonction
function anatConstruire() {
  const G = new THREE.Group(); G.name = 'AIKO_ANATOMIE_PELVIENNE';
  const mat = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.6, metalness: 0, side: THREE.DoubleSide }, o || {}));
  const M = {
    muqueuse: mat(0xc9787a, { roughness: 0.35 }), sousMuq: mat(0xe3b3a6), lisseCirc: mat(0xd98f86), lisseLong: mat(0xcf7f79),
    stries: mat(0xa8362f, { roughness: 0.55 }), graisse: mat(0xe8c766, { transparent: true, opacity: 0.45, depthWrite: false, roughness: 0.8 }),
    fascia: mat(0xf2ece4, { transparent: true, opacity: 0.35, depthWrite: false }), tendon: mat(0xe9e2d0), repere: mat(0x3a7bd5, { roughness: 0.4 })
  };
  M.obturateur = mat(0xa8362f, { roughness: 0.55, transparent: true, opacity: 0.28, depthWrite: false });
  // meta : comment la structure se déforme (voir anatDeformer). type : 'champ' (champ du plancher), 'tube' (tube le long d'une courbe),
  // 'anneau' (sphincter autour de l'axe du canal), 'fixe' (attache osseuse ou repère, ne bouge pas). Commande : 'volontaire' / 'involontaire' / 'passif'.
  { const TX = anatTextures(), rel = (m, t, k) => { m.normalMap = t; m.normalScale = new THREE.Vector2(k, k); };
    rel(M.stries, TX.fibres, 0.55); rel(M.lisseCirc, TX.fibres, 0.25); rel(M.lisseLong, TX.fibres, 0.25); rel(M.muqueuse, TX.muqueuse, 0.5); rel(M.sousMuq, TX.muqueuse, 0.2);
    rel(M.graisse, TX.graisse, 0.6); rel(M.tendon, TX.fibres, 0.3); rel(M.obturateur, TX.fibres, 0.5); }
  const add = (nom, geo, m, meta) => { const o = new THREE.Mesh(geo, m); o.name = nom; o.renderOrder = m.transparent ? 2 : 1; o.userData.anat = Object.assign({ type: 'champ', commande: 'passif', cat: /^REPERE_/.test(nom) ? 'repere' : /RECTUM|MESORECTUM|FASCIA_MESO/.test(nom) ? 'rectum' : 'muscle' }, meta || {}); G.add(o); return o; };
  // Repères
  const marge = anatV(0, 163, -92), dirCanal = new THREE.Vector3(0, Math.cos(25 * Math.PI / 180), Math.sin(25 * Math.PI / 180));
  const J = marge.clone().addScaledVector(dirCanal, 32 / ANAT_MM);                                  // jonction anorectale
  const jmm = J.clone().multiplyScalar(ANAT_MM);
  const coccyx = [0, jmm.y + ANAT_COC, jmm.z - 35], symph = [0, 255, 55];   // jonction 2-3 cm en avant de la pointe du coccyx [R] × 1,3 [A] → 36 mm
  const RP = (nom, p, r) => { const s = add('REPERE_' + nom, new THREE.SphereGeometry((r || 3.5) / ANAT_MM, 16, 12), M.repere, { type: 'fixe' }); s.position.copy(anatV(p[0], p[1], p[2])); };
  RP('SYMPHYSE', symph, 5); RP('COCCYX', coccyx, 4); RP('TUBEROSITE_G', [70, 175, -60]); RP('TUBEROSITE_D', [-70, 175, -60]); RP('EPINE_G', [62, 235, -85]); RP('EPINE_D', [-62, 235, -85]);
  // A — Rectum : de la jonction vers le haut et l'arrière (angle anorectal ~95°), le long du sacrum, puis vers l'avant à S3.
  // le rectum distal monte d abord (l ampoule repose SUR la plaque des releveurs, au-dessus de la pointe du coccyx [R]), puis suit le sacrum
  const rp = ANAT_RECT;
  const rect = anatCourbe([[0, jmm.y, jmm.z], [0, jmm.y + rp[0], jmm.z + rp[1]], [0, jmm.y + rp[2], jmm.z + rp[3]], [0, 252, -118], [0, 278, -124], [0, 306, -110], [0, 330, -92]]);
  // ampoule dilatée dans le tiers bas [R] ; la jonction anorectale se rétrécit au calibre du canal (continuité avec le sphincter interne, 10,2 mm)
  const rAmp = (t) => (15 + 11 * Math.exp(-Math.pow((t - 0.32) / 0.2, 2)) - 2 * t) * (0.68 + 0.32 * anatSm(0, 0.14, t));
  const aplati = (t) => 0.78;                                                                    // au repos, parois rapprochées : section ovale [R]
  const Lrect = rect.getLength() * ANAT_MM;
  const rTube = (nom, rf, nL, nR, m, cmd) => add(nom, anatUVTube(anatTube(rect, rf, nL, nR, aplati), Lrect, 2 * Math.PI * 20, m === M.muqueuse || m === M.sousMuq ? 30 : 40, /CIRCULAIRE/.test(nom)), m, { type: 'rectum', nL, nR, rf, commande: cmd });
  rTube('RECTUM_MUQUEUSE', (t) => rAmp(t) - 3.2, 90, 40, M.muqueuse, 'passif');
  rTube('RECTUM_SOUS_MUQUEUSE', (t) => rAmp(t) - 2.2, 90, 40, M.sousMuq, 'passif');
  rTube('RECTUM_MUSCULEUSE_CIRCULAIRE', (t) => rAmp(t) - 1.0, 90, 40, M.lisseCirc, 'involontaire');
  rTube('RECTUM_MUSCULEUSE_LONGITUDINALE', (t) => rAmp(t), 90, 40, M.lisseLong, 'involontaire');
  // Valvules de Houston : replis semi-lunaires de la muqueuse (pas toutes les couches) [R] ; deux à gauche (7-8 et 12-13 cm de la marge),
  // une à droite (9-11 cm) [R] ; distance mesurée le long du canal (32 mm) puis du rectum, × 1,3 [A] ; saillie 45 % du rayon de la lumière [E]
  { const frR = rect.computeFrenetFrames(90, false), Lr = rect.getLength() * ANAT_MM;
    const valve = (nom, cm, cote) => {
      const t = Math.min(0.95, Math.max(0.05, (cm * 10 * 1.3 - 32) / Lr)), i0 = Math.round(t * 90), [N, B] = anatAxes(frR, i0), T = rect.getTangentAt(t), c = rect.getPointAt(t);
      const ac = (B.x * cote > 0) ? Math.PI / 2 : -Math.PI / 2, span = Math.PI * 0.42, nA = 24, nF = 6, pos = [], idx = [], A = [], F = [], H = [], L = rAmp(t) - 3.2;
      for (let sd = 0; sd < 2; sd++) for (let ia = 0; ia <= nA; ia++) for (let jf = 0; jf <= nF; jf++) {
        const u = ia / nA, a = ac - span + 2 * span * u, f = 1 - 0.45 * Math.sin(Math.PI * u) * jf / nF, h = (sd ? 1 : -1) * 1.4 * (1 - 0.6 * jf / nF);
        A.push(a); F.push(f); H.push(h); const r = L * f / ANAT_MM;
        const p = c.clone().addScaledVector(T, h / ANAT_MM).addScaledVector(N, Math.cos(a) * r * 0.78).addScaledVector(B, Math.sin(a) * r); pos.push(p.x, p.y, p.z);
      }
      const K = (sd, ia, jf) => sd * (nA + 1) * (nF + 1) + ia * (nF + 1) + jf;
      for (let ia = 0; ia < nA; ia++) for (let jf = 0; jf < nF; jf++) { idx.push(K(0, ia, jf), K(0, ia + 1, jf), K(0, ia + 1, jf + 1), K(0, ia, jf), K(0, ia + 1, jf + 1), K(0, ia, jf + 1)); idx.push(K(1, ia, jf), K(1, ia + 1, jf + 1), K(1, ia + 1, jf), K(1, ia, jf), K(1, ia, jf + 1), K(1, ia + 1, jf + 1)); }
      for (let ia = 0; ia < nA; ia++) idx.push(K(0, ia, nF), K(0, ia + 1, nF), K(1, ia + 1, nF), K(0, ia, nF), K(1, ia + 1, nF), K(1, ia, nF));   // bord libre
      const vuv = []; for (let sd = 0; sd < 2; sd++) for (let ia = 0; ia <= nA; ia++) for (let jf = 0; jf <= nF; jf++) vuv.push(ia / nA * 2 * span * L / 30, jf / nF * 0.45 * L / 30);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(vuv, 2)); g.setIndex(idx); g.computeVertexNormals();
      add(nom, g, M.muqueuse, { type: 'valve', cat: 'rectum', commande: 'passif', t, i0, A, F, H, cm, cote: cote > 0 ? 'gauche' : 'droite' });
    };
    valve('VALVULE_HOUSTON_INFERIEURE', 7.5, 1); valve('VALVULE_HOUSTON_MOYENNE', 10, -1); valve('VALVULE_HOUSTON_SUPERIEURE', 12.5, 1); }
  // Mésorectum : manchon graisseux en arrière et sur les côtés du rectum, enveloppé du fascia [R]
  rTube('MESORECTUM', (t) => rAmp(t) + 9 * Math.min(1, t * 4) * (1 - Math.max(0, (t - 0.85) * 6)), 60, 32, M.graisse, 'passif');
  rTube('FASCIA_MESORECTAL', (t) => rAmp(t) + 10 * Math.min(1, t * 4) * (1 - Math.max(0, (t - 0.85) * 6)), 60, 32, M.fascia, 'passif');
  // B — Complexe sphinctérien (muscles seuls ; aucun revêtement du canal) : autour de l'axe du canal, de J vers la marge.
  const bas = marge.clone(), haut = J.clone();
  const lerpH = (f) => bas.clone().lerp(haut, f);
  const ann = (nom, f0, f1, rIn, rOut, a0, a1, m, muscle, cmd) => add(nom, anatAnneau(lerpH(f0), lerpH(f1), rIn, rOut, a0, a1), m, { type: 'anneau', h0: f0 * 32, h1: f1 * 32, rIn, muscle, commande: cmd });
  ann('SPHINCTER_INTERNE', 0.30, 1.0, 4.3, 10.2, 0, Math.PI * 2, M.lisseCirc, 'ias', 'involontaire');   // épaississement de la circulaire, 2/3 hauts [R]
  ann('PLAN_INTERSPHINCTERIEN_LONGITUDINAL', 0.15, 1.0, 10.2, 11.4, 0, Math.PI * 2, M.lisseLong, null, 'involontaire');   // fibres longitudinales [R]
  ann('SPHINCTER_EXTERNE_PROFOND', 0.70, 1.0, 11.4, 15.4, Math.PI * 0.30, Math.PI * 1.70, M.stries, 'eas', 'volontaire');   // ouvert à l'avant en haut (femme) [R]
  ann('SPHINCTER_EXTERNE_SUPERFICIEL', 0.32, 0.70, 11.4, 15.6, 0, Math.PI * 2, M.stries, 'eas', 'volontaire');
  ann('SPHINCTER_EXTERNE_SOUS_CUTANE', 0.0, 0.32, 6.5, 11.0, 0, Math.PI * 2, M.stries, 'eas', 'volontaire');   // sous le sphincter interne [R]
  // C — Plancher pelvien
  const jy = jmm.y, jz = jmm.z;
  // Trajet : l ancien sommet (jy − 3, jz − 19) était DANS la paroi du rectum (plancher du rectum à y ≈ jy − 6 derrière le canal) et le solveur
  // de contact l écrasait. Le sommet est placé dans l angle : sous le plancher du rectum, derrière le canal, hors du sphincter externe.
  const sangle = anatCourbe([[16, 242, 40], [21, 228, 10], [22, 214, -25], [22, jy - 7, jz - 9], [0, jy - 16.3, jz - 29.3], [-22, jy - 7, jz - 9], [-22, 214, -25], [-21, 228, 10], [-16, 242, 40]]);
  // Sangle plate, pas un cordon : épaisseur 5,5 ± 2,5 mm (IRM) et hauteur 2,1 ± 0,6 cm (IRM endo-anale) [R], × 1,3 [A] → 7,2 mm d épaisseur ;
  // hauteur 20 mm à l arrière (15 mm réels, bas de la fourchette : le canal de ce modèle est court) [D], 16 mm vers le pubis. La hauteur
  // suit l axe du canal anal.
  const sangleGeo = (() => { const nL = 120, nR = 16, g = new THREE.TubeGeometry(sangle, nL, 1, nR, false), P = g.attributes.position, U = new THREE.Vector3(0, 0.908, 0.42).normalize(), ep = 3.6 / ANAT_MM;
    for (let i = 0; i <= nL; i++) { const t = i / nL, c = sangle.getPointAt(t), T = sangle.getTangentAt(t), H = U.clone().addScaledVector(T, -U.dot(T)).normalize(), A1 = new THREE.Vector3().crossVectors(T, H).normalize(), A2 = new THREE.Vector3().crossVectors(T, A1), bh = (8 + 2 * Math.sin(Math.PI * t)) / ANAT_MM;
      for (let j = 0; j <= nR; j++) { const a = (j / nR) * Math.PI * 2, v = c.clone().addScaledVector(A1, Math.cos(a) * ep).addScaledVector(A2, Math.sin(a) * bh); P.setXYZ(i * (nR + 1) + j, v.x, v.y, v.z); } }
    g.computeVertexNormals(); return g; })();
  add('PUBORECTAL', anatUVTube(sangleGeo, sangle.getLength() * ANAT_MM, 50, 40, false), M.stries, { type: 'sangle', courbe: sangle, nL: 120, nR: 16, commande: 'volontaire' });                                // sangle en U derrière la jonction [R]
  const raphe = (f, dy) => [jy - 3 + f * (coccyx[1] - (jy - 3)) + (dy || 0), jz - 19 + f * (coccyx[2] - (jz - 19))];   // ligne médiane de la plaque des releveurs [R]
  for (const s of [1, -1]) {
    const S = s > 0 ? 'G' : 'D';
    // Insertions latérales prises SUR l arc tendineux lui-même (même courbe) : plus de jour entre les nappes et l arc
    const arcC = anatCourbe([[s * 26, 250, 44], [s * 42, 247, 8], [s * 54, 240, -40], [s * 62, 235, -85]]);
    let tS = 0.5, eS = 1e9; for (let t = 0; t <= 1; t += 0.005) { const e = Math.abs(arcC.getPointAt(t).z * ANAT_MM + 30); if (e < eS) { eS = e; tS = t; } }
    const arcPts = (t0, t1) => Array.from({ length: 9 }, (_, i) => { const q = arcC.getPointAt(t0 + (t1 - t0) * i / 8); return [q.x * ANAT_MM, q.y * ANAT_MM, q.z * ANAT_MM]; });
    // Pubococcygien : du dos du pubis (partie antérieure de l'arc tendineux) vers le raphé et le coccyx, en dedans ; nappe en cuvette [R]
    add('PUBOCOCCYGIEN_' + S, anatNappe(arcPts(0, tS), [[s * 22, 234, 34], [s * 24, 216, -2], [s * 12, raphe(0.4)[0], raphe(0.4)[1]]], 3.5, 24, 6), M.stries, { commande: 'volontaire' });
    // Iléococcygien : de l'arc tendineux (partie postérieure) vers le raphé ano-coccygien et le coccyx ; forme la plaque des releveurs [R]
    add('ILEOCOCCYGIEN_' + S, anatNappe(arcPts(tS, 1), [[s * 12, raphe(0.4)[0], raphe(0.4)[1]], [s * 5, raphe(0.7)[0], raphe(0.7)[1]], [s * 2, coccyx[1] + 1, coccyx[2] - 2]], 3.5, 24, 12), M.stries, { commande: 'volontaire' });
    // Muscle coccygien : de l'épine ischiatique au bord du coccyx et du bas du sacrum [R]
    add('COCCYGIEN_' + S, anatNappe([[s * 62, 235, -85], [s * 60, 238, -88], [s * 58, 240, -92]], [[s * 8, coccyx[1] + 4, coccyx[2] - 6], [s * 10, coccyx[1] + 26, coccyx[2] - 26], [s * 12, coccyx[1] + 48, coccyx[2] - 40]], 3, 16, 3), M.stries, { commande: 'volontaire' });
    // Arc tendineux du fascia pelvien : du pubis à l'épine ischiatique [R]
    add('ARC_TENDINEUX_' + S, anatTube(arcC, () => 1.6, 40, 8), M.tendon, { type: 'fixe' });
    // Obturateur interne (paroi latérale de la fosse) : nappe verticale le long de la tubérosité, sous l'arc [R] ; repère de limite
    add('OBTURATEUR_INTERNE_' + S, anatNappe([[s * 66, 236, -20], [s * 66, 234, -60], [s * 64, 232, -96]], [[s * 70, 176, -20], [s * 70, 174, -60], [s * 68, 176, -96]], 2.5, 16, 0), M.obturateur, { type: 'fixe', commande: 'volontaire' });
    // D — Fosse ischio-anale : coin graisseux. Section triangulaire (dedans : sphincter externe ; dehors : obturateur interne ;
    // toit : releveur, qui descend vers le dedans ; plancher : peau du périnée), étirée d'avant en arrière, récessus antérieur effilé [R]
    {
      // coupe en triangle aux coins arrondis (Bézier quadratique entre les milieux des côtés), effilée aux deux bouts
      const nz = 13, nc = 6, ring = 3 * nc, pos = [], ids = [];
      for (let k = 0; k < nz; k++) {
        const f = k / (nz - 1), z = -30 - f * 88, taille = 0.18 + 0.82 * Math.pow(Math.sin(Math.PI * Math.min(1, f * 1.1 + 0.02)), 0.7);
        const rec = z > -72 ? Math.min(20, (z + 72) / 18 * 20) : 0;   // récessus antérieur : au-dessus de la membrane périnéale et du transverse superficiel [R]
        const C = [[s * (19 + 2 * f), 174 + rec], [s * (58 - 2 * f), 226 - 4 * f], [s * (62 - 2 * f), 177 + rec]];   // dedans-bas, sommet sous l arc, dehors-bas
        const g = [(C[0][0] + C[1][0] + C[2][0]) / 3, (C[0][1] + C[1][1] + C[2][1]) / 3];
        const Q = C.map((c) => [g[0] + (c[0] - g[0]) * taille, g[1] + (c[1] - g[1]) * taille]);
        for (let c = 0; c < 3; c++) {
          const P0 = Q[(c + 2) % 3], P1 = Q[c], P2 = Q[(c + 1) % 3], A = [(P0[0] + P1[0]) / 2, (P0[1] + P1[1]) / 2], B = [(P1[0] + P2[0]) / 2, (P1[1] + P2[1]) / 2];
          for (let q = 0; q < nc; q++) { const u = q / nc, x = (1 - u) * (1 - u) * A[0] + 2 * u * (1 - u) * P1[0] + u * u * B[0], y = (1 - u) * (1 - u) * A[1] + 2 * u * (1 - u) * P1[1] + u * u * B[1]; pos.push(x / ANAT_MM, y / ANAT_MM, z / ANAT_MM); }
        }
      }
      for (let k = 0; k < nz - 1; k++) for (let e = 0; e < ring; e++) { const a = k * ring + e, b = k * ring + (e + 1) % ring, c = a + ring, d = b + ring; if (s > 0) ids.push(a, b, d, a, d, c); else ids.push(a, d, b, a, c, d); }
      for (const k of [0, nz - 1]) { let cx = 0, cy = 0, cz = 0; for (let e = 0; e < ring; e++) { cx += pos[(k * ring + e) * 3]; cy += pos[(k * ring + e) * 3 + 1]; cz += pos[(k * ring + e) * 3 + 2]; } const ci = pos.length / 3; pos.push(cx / ring, cy / ring, cz / ring); for (let e = 0; e < ring; e++) { const a = k * ring + e, b = k * ring + (e + 1) % ring; if ((k === 0) === (s > 0)) ids.push(ci, b, a); else ids.push(ci, a, b); } }
      const fuv = []; for (let k = 0; k < nz; k++) for (let e = 0; e < ring; e++) fuv.push(k / (nz - 1) * 88 / 40, e / ring * 120 / 40); fuv.push(0, 0, 88 / 40, 0);
      const fo = new THREE.BufferGeometry(); fo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); fo.setAttribute('uv', new THREE.Float32BufferAttribute(fuv, 2)); fo.setIndex(ids); fo.computeVertexNormals();
      add('FOSSE_ISCHIO_ANALE_' + S, fo, M.graisse);
    }
    // Muscle transverse superficiel du périnée : de la face interne de la tubérosité ischiatique au corps périnéal [R] ; lame étroite, ~1 cm × 1,3 [R/A]
    add('TRANSVERSE_SUPERFICIEL_PERINEE_' + S, anatUVTube(anatTube(anatCourbe([[s * 66, 176, -57], [s * 40, 179, -58], [s * 8, 181, -58]]), () => 6, 30, 12, () => 0.45), 60, 2 * Math.PI * 6, 40, false), M.stries, { commande: 'volontaire' });
    // Paquet vasculo-nerveux pudendal (repère) : dans le canal d'Alcock, sur la face interne de l'obturateur interne [R]
    add('PUDENDAL_' + S, anatTube(anatCourbe([[s * 63, 222, -90], [s * 63, 214, -60], [s * 61, 204, -30]]), () => 2, 24, 8), M.repere, { type: 'fixe' });
  }
  // Raphé ano-coccygien : du sphincter externe à la pointe du coccyx [R]
  add('RAPHE_ANO_COCCYGIEN', anatTube(anatCourbe([[0, jy - 6, jz - 17], [0, raphe(0.5, -3)[0], raphe(0.5)[1]], [0, coccyx[1] - 1, coccyx[2]]]), () => 2.2, 20, 8), M.tendon);
  // E — Corps périnéal interne : noyau fibromusculaire en avant du sphincter externe, sur la ligne médiane [R] ; volume [A]
  const cp = new THREE.SphereGeometry(1, 24, 18), C = cp.attributes.position;
  for (let k = 0; k < C.count; k++) { const x = C.getX(k), y = C.getY(k), z = C.getZ(k), pyr = 1 - 0.35 * (y + 1) / 2; C.setXYZ(k, (x * 9 * pyr) / ANAT_MM, (180 + y * 10) / ANAT_MM, (-58 + z * 8 * pyr) / ANAT_MM); }
  cp.computeVertexNormals(); add('CORPS_PERINEAL', cp, M.tendon);

  /* F — VAISSEAUX, NERFS, ORGANES PELVIENS INTERNES (V5). Positions [R] relatives (relations anatomiques classiques), mises à l échelle 1,3 [A] ;
     repères squelettiques mesurés sur Aiko [M] : articulations des hanches (±123, 220, -89), os Hips (3, 268, -61), Spine (2, 362, -54).
     Sacrum (non construit, sert d appui) : promontoire (0, 372, -118) [E], S2 (335, -140), S3 (300, -152), S4 (265, -150) [E].
     Rien n est construit dans la région vaginale : le col utérin s arrête à sa partie supravaginale. */
  const CM = {
    artere: mat(0xc0392b, { roughness: 0.45 }), veine: mat(0x2f5fa8, { roughness: 0.5 }), nerf: mat(0xf1c40f, { roughness: 0.5 }), plexus: mat(0xf4d03f, { transparent: true, opacity: 0.55, depthWrite: false }),
    uterus: mat(0xd88c8c, { roughness: 0.55 }), col: mat(0xe2a3a0, { roughness: 0.5 }), ovaire: mat(0xe9d4bd, { roughness: 0.8 }), trompe: mat(0xe39a9a, { roughness: 0.5 }),
    ligament: mat(0xf2e3d0, { transparent: true, opacity: 0.5, depthWrite: false }), ligPlein: mat(0xe6d3bd, { roughness: 0.7 }), vessie: mat(0xe8b4a0, { transparent: true, opacity: 0.55, depthWrite: false, roughness: 0.5 }), uretere: mat(0xe8d6a0, { roughness: 0.6 })
  };
  CM.serosa = mat(0xf3d6d2, { transparent: true, opacity: 0.35, depthWrite: false, roughness: 0.25 }); CM.endometre = mat(0xb5525a, { roughness: 0.4 }); CM.lisseU = mat(0xd98f86, { transparent: true, opacity: 0.8 }); CM.ganglion = mat(0x9fcf7a, { roughness: 0.6 });
  const vx = (nom, pts, r, m, cat, type) => add(nom, anatTube(anatCourbe(pts), typeof r === 'function' ? r : () => r, Math.max(12, pts.length * 10), 8), m, { type: type || 'champ', cat, commande: 'passif', rayon: +(typeof r === 'function' ? r(0) : r).toFixed(2) });
  const decal = (pts, d) => pts.map((p) => [p[0] + d[0], p[1] + d[1], p[2] + d[2]]);
  const AV = (nom, pts, r, d, type) => { vx('ARTERE_' + nom, pts, r, CM.artere, 'vaisseau', type); vx('VEINE_' + nom, decal(pts, d || [0, 0, -3]), r * 1.25, CM.veine, 'vaisseau', type); };
  // Uretères et vessie (vessie peu remplie, aplatie sous l utérus) [R]
  add('VESSIE', anatEllipsoide([0, 262, 12], [40, 22, 26]), CM.vessie, { type: 'fixe', cat: 'organe' });
  // Utérus antéversé-antéfléchi : col supravaginal → isthme → corps → fond. Périménopause : 44 cm³ [R] → dimensions 7,0 × 4,6 × 2,6 cm × 1,3 [A]
  const ut = anatCourbe([[0, 247, -62], [0, 266, -55], [0, 288, -37], [0, 310, -18], [0, 318, -11]]);
  // col (21 % de la longueur) presque cylindrique ; corps ellipsoïde (forme de la mesure échographique L × l × e × 0,523 [R])
  const rUt = (t) => { if (t < 0.21) return 16 - 10 * t; const b = (t - 0.21) / 0.79; return b < 0.55 ? 14 + 16 * Math.sin(Math.PI / 2 * b / 0.55) : 30 * Math.sqrt(Math.max(0.0004, 1 - Math.pow((b - 0.55) / 0.45, 2))); };
  const eUt = (t) => t < 0.15 ? 1 : t < 0.32 ? 1 - 0.43 * (t - 0.15) / 0.17 : 0.57;   // col rond, corps aplati d avant en arrière (2,6 / 4,6) [R]
  const uterus = add('UTERUS', anatTubeFerme(ut, rUt, 60, 32, eUt), CM.uterus, { type: 'fixe', cat: 'organe' });
  uterus.userData.anat.note = 'myomètre ; col : partie supravaginale seulement (la portion vaginale et les culs-de-sac ne sont pas construits)';
  // Couches de l utérus : séreuse (péritoine, sur le corps), cavité tapissée d endomètre (aplatie d avant en arrière, triangulaire de face),
  // canal cervical fermé au bas de la partie supravaginale. Périménopause : endomètre 3,6 mm (deux feuillets) [R] ; demi-myomètre 12,3 mm [R]
  { const sub = (a, b, n) => anatCourbe(Array.from({ length: n + 1 }, (_, i) => ut.getPointAt(a + (b - a) * i / n).multiplyScalar(ANAT_MM).toArray()));
    const ser = (t) => rUt(t) + 1.0, eSer = (t) => (rUt(t) * eUt(t) + 1.0) / (rUt(t) + 1.0);
    const serC = sub(0.22, 1, 12), serT = (u) => 0.22 + 0.78 * u;
    add('UTERUS_SEREUSE', anatTube(serC, (u) => ser(serT(u)), 50, 32, (u) => eSer(serT(u))), CM.serosa, { type: 'fixe', cat: 'organe' });
    const cav = sub(0.22, 0.9, 12), demiEndo = 3.6 * 1.3 / 2, wCav = (u) => 1.5 + 13 * Math.pow(u, 0.8);   // triangle : étroit à l orifice interne, large aux cornes
    add('UTERUS_ENDOMETRE_CAVITE', anatTubeFerme(cav, wCav, 40, 24, (u) => demiEndo / wCav(u)), CM.endometre, { type: 'fixe', cat: 'organe' });
    const can = sub(0.03, 0.22, 6);
    add('UTERUS_CANAL_CERVICAL', anatTubeFerme(can, (u) => 1.6 + 1.2 * Math.sin(Math.PI * u), 16, 12, () => 0.7), CM.endometre, { type: 'fixe', cat: 'organe' }); }
  // Col vésical, sphincter interne de l urètre (lisse) et premier tiers de l urètre (4 cm au total [R] ; tiers × 1,3 = 17 mm) ;
  // urètre moyen et sphincter strié : construits plus bas (bloc « urètre moyen ») ; le quart distal et le méat ne sont pas construits
  { const ur = anatCourbe([[0, 242, 20], [0, 233, 22], [0, 225, 24]]);
    add('URETRE_PROXIMAL', anatTubeFerme(ur, () => 3.2, 16, 14, () => 0.8), CM.uretere, { type: 'fixe', cat: 'organe' });
    add('SPHINCTER_URETRAL_INTERNE', anatTube(anatCourbe([[0, 246, 19], [0, 238, 21], [0, 231, 23]]), (t) => 6.2 - 1.2 * t, 16, 18), CM.lisseU, { type: 'fixe', cat: 'muscle', commande: 'involontaire' }); }
  for (const s of [1, -1]) {
    const S = s > 0 ? 'G' : 'D';
    // Ovaire : fossette ovarienne, paroi latérale ; périménopause 4,25 cm³ [R] → 2,6 × 1,8 × 1,7 cm × 1,3
    add('OVAIRE_' + S, anatEllipsoide([s * 68, 300, -50], [11.5, 17, 11], [0.35, 0, s * 0.25]), CM.ovaire, { type: 'fixe', cat: 'organe' });
    // Trompe : de la corne utérine, au-dessus de l ovaire, pavillon en arrière et en dedans de l ovaire ; ~10 cm [R] (enroulée)
    vx('TROMPE_' + S, [[s * 29, 306, -21], [s * 48, 313, -24], [s * 66, 320, -30], [s * 82, 316, -44], [s * 86, 304, -58], [s * 76, 293, -64]], (t) => 2.6 + 3.2 * t * t, CM.trompe, 'organe', 'fixe');
    vx('LIG_ROND_' + S, [[s * 30, 302, -16], [s * 55, 318, 15], [s * 85, 335, 55]], 2.5, CM.ligPlein, 'ligament', 'fixe');
    vx('LIG_OVARIEN_' + S, [[s * 27, 299, -25], [s * 42, 300, -36], [s * 57, 301, -46]], 2.3, CM.ligPlein, 'ligament', 'fixe');
    vx('LIG_SUSPENSEUR_OVAIRE_' + S, [[s * 71, 316, -54], [s * 72, 340, -62], [s * 70, 370, -72]], 3.2, CM.ligament, 'ligament', 'fixe');
    add('LIG_LARGE_' + S, anatNappe([[s * 29, 305, -22], [s * 24, 282, -44], [s * 18, 262, -58]], [[s * 88, 314, -44], [s * 86, 287, -55], [s * 80, 260, -66]], 1.2, 12, 0), CM.ligament, { type: 'fixe', cat: 'ligament' });
    // Ligament cardinal (paramètre) : du bord latéral du col à la paroi pelvienne, sous le ligament large [R]
    vx('LIG_CARDINAL_' + S, [[s * 16, 254, -58], [s * 45, 252, -68], [s * 80, 248, -80]], 6, CM.ligPlein, 'ligament', 'fixe');
    // Ligament utéro-sacré : face postéro-latérale du col, contourne le rectum, vers S2-S4 [R]
    vx('LIG_UTEROSACRE_' + S, [[s * 10, 252, -72], [s * 30, 262, -100], [s * 33, 280, -128], [s * 25, 302, -148]], 3.6, CM.ligPlein, 'ligament', 'champ');
    // Uretère : croise la bifurcation iliaque, descend sur la paroi, passe SOUS l artère utérine à ~2 cm du col (× 1,3), rejoint le trigone [R]
    vx('URETERE_' + S, [[s * 44, 388, -80], [s * 52, 360, -88], [s * 60, 335, -96], [s * 54, 300, -98], [s * 48, 276, -86], [s * 42, 258, -62], [s * 24, 252, -24], [s * 15, 250, -8]], 3, CM.uretere, 'organe', 'fixe');
    // ── Artères et veines (veines en arrière, 3 mm) ──
    AV('ILIAQUE_INTERNE_' + S, [[s * 48, 378, -98], [s * 58, 345, -118], [s * 62, 315, -125], [s * 64, 290, -122]], 4.2, [0, 0, -4.5], 'fixe');
    AV('PUDENDALE_INTERNE_' + S, [[s * 64, 290, -122], [s * 68, 262, -122], [s * 66, 238, -100], [s * 63, 222, -88], [s * 63, 214, -60], [s * 61, 204, -30]], 1.9, [s * 1.5, -2.5, 0]);
    AV('RECTALE_INFERIEURE_' + S, [[s * 63, 219, -78], [s * 40, 201, -82], [s * 17, 181, -85]], 1.1, [0, -2, -1.5]);
    AV('PERINEALE_' + S, [[s * 61, 204, -30], [s * 38, 190, -46], [s * 14, 182, -56]], 1.1, [0, -2, 0]);   // s arrête au corps périnéal (branches vulvaires non construites)
    AV('RECTALE_MOYENNE_' + S, [[s * 62, 300, -123], [s * 44, 264, -120], [s * 23, 246, -120]], 1.3, [0, -2.5, 0]);
    AV('UTERINE_' + S, [[s * 64, 300, -120], [s * 66, 288, -100], [s * 58, 280, -80], [s * 44, 273, -63], [s * 18, 268, -56], [s * 26, 282, -44], [s * 30, 296, -32], [s * 30, 304, -24]], 1.6, [s * 2.5, 0, 0], 'fixe');
    AV('OVARIENNE_' + S, [[s * 70, 372, -70], [s * 72, 340, -61], [s * 72, 316, -54]], 1.3, [s * 2, 0, 0], 'fixe');
    // ── Nerfs ──
    vx('NERF_PUDENDAL_' + S, [[s * 40, 300, -148], [s * 58, 262, -128], [s * 62, 238, -100], [s * 62, 222, -92], [s * 62, 214, -63], [s * 60, 205, -34]], 1.8, CM.nerf, 'nerf');
    vx('NERF_RECTAL_INFERIEUR_' + S, [[s * 62, 222, -84], [s * 40, 203, -88], [s * 17, 182, -88]], 0.9, CM.nerf, 'nerf');
    vx('NERF_PERINEAL_' + S, [[s * 60, 205, -34], [s * 36, 192, -50], [s * 15, 184, -58]], 0.9, CM.nerf, 'nerf');
    for (const [k, p] of [[2, [s * 28, 335, -142]], [3, [s * 25, 300, -153]], [4, [s * 22, 265, -151]]]) {
      vx('RACINE_S' + k + '_PUDENDAL_' + S, [p, [s * 34, (p[1] + 300) / 2, -150], [s * 40, 300, -148]], 1.4, CM.nerf, 'nerf', 'fixe');
      vx('NERF_SPLANCHNIQUE_PELVIEN_S' + k + '_' + S, [p, [s * 32, (p[1] + 275) / 2, -142], [s * 37, 290 - (k - 2) * 17, -132]], 0.9, CM.nerf, 'nerf', 'fixe');
    }
    vx('NERF_HYPOGASTRIQUE_' + S, [[s * 4, 360, -116], [s * 12, 348, -124], [s * 28, 320, -140], [s * 35, 292, -132]], 1.3, CM.nerf, 'nerf', 'fixe');
    // Plexus hypogastrique inférieur : triangle à 1-3 cm en dehors du rectum (× 1,3), au-dessus des releveurs, pointe vers l avant [R]
    add('PLEXUS_HYPOGASTRIQUE_INFERIEUR_' + S, anatNappe([[s * 38, 292, -136], [s * 37, 270, -134], [s * 36, 250, -130]], [[s * 35, 262, -84], [s * 35, 259, -82], [s * 35, 256, -80]], 1.5, 10, 0), CM.plexus, { cat: 'nerf' });   // repoussé par le rectum qui se remplit (était « fixe » : 3 sommets entraient dans la paroi à 200 mL)
    vx('PLEXUS_BRANCHE_RECTALE_' + S, [[s * 36, 268, -118], [s * 30, 262, -120], [s * 22, 258, -121]], 0.7, CM.nerf, 'nerf');
    vx('PLEXUS_BRANCHE_UTERINE_' + S, [[s * 35, 260, -86], [s * 26, 264, -66], [s * 17, 266, -58]], 0.7, CM.nerf, 'nerf', 'fixe');
    vx('PLEXUS_BRANCHE_VESICALE_' + S, [[s * 35, 256, -82], [s * 32, 254, -50], [s * 22, 252, -16]], 0.7, CM.nerf, 'nerf', 'fixe');
    vx('NERF_DU_RELEVEUR_' + S, [[s * 22, 265, -151], [s * 40, 250, -112], [s * 44, 244, -70]], 0.8, CM.nerf, 'nerf');
  }
  // Ganglions lymphatiques, taille normale : petit axe 3 mm, grand axe 5 mm [R : moyenne 2,6-3,9 mm, limites 4,4 (iliaques internes) et 3,9 mm (mésorectum)] × 1,3
  const gg = (nom, c, rot) => add('GANGLION_' + nom, anatEllipsoide(c, [2.0, 3.3, 2.0], rot || [0.3, 0, 0]), CM.ganglion, { type: 'fixe', cat: 'lymphe' });
  for (const s of [1, -1]) { const S = s > 0 ? 'G' : 'D';
    gg('ILIAQUE_INTERNE_1_' + S, [s * 50, 350, -110]); gg('ILIAQUE_INTERNE_2_' + S, [s * 49, 318, -121]); gg('OBTURATEUR_' + S, [s * 82, 282, -64], [0.1, 0, 0.2]); gg('SACRE_LATERAL_' + S, [s * 18, 322, -146]); }
  { const frR = rect.computeFrenetFrames(90, false);
    for (const [k, t, ang] of [[1, 0.55, Math.PI], [2, 0.62, Math.PI * 0.55], [3, 0.7, Math.PI * 1.45], [4, 0.66, Math.PI * 1.6]]) {   // dans la graisse du mésorectum, en arrière
      const i0 = Math.round(t * 90), [N, B] = anatAxes(frR, i0), c = rect.getPointAt(t), dN = N.z > 0 ? -1 : 1, d = rAmp(t) + 4.5, u = Math.cos(ang) * d * 0.78, v = Math.sin(ang) * d;
      const ctr = c.clone().addScaledVector(N, -dN * u / ANAT_MM).addScaledVector(B, v / ANAT_MM), g = anatEllipsoide([0, 0, 0], [1.9, 3.0, 1.9]); g.translate(ctr.x, ctr.y, ctr.z);
      add('GANGLION_MESORECTAL_' + k, g, CM.ganglion, { type: 'noeud', cat: 'lymphe', t, i0, ang, d, ctr0: ctr.clone().multiplyScalar(ANAT_MM) }); } }
  /* ── Urètre moyen, sphincter strié de l urètre, ligaments pubo-urétraux et pubo-vésicaux ──
     Urètre féminin : 4 cm [R] × 1,3 [A] = 52 mm ; construit jusqu à 40 mm (77 %). Le quart distal et le méat (vestibule) ne sont pas construits.
     Sphincter strié (rhabdosphincter) : en fer à cheval autour de l urètre moyen, épais en avant, ouvert en arrière [R] ; commande
     somatique (nerf pudendal), distincte du sphincter lisse du col. Épaisseurs [D]. */
  { const ur2 = anatCourbe([[0, 225, 24], [0, 215, 30], [0, 206, 37]]);
    add('URETRE_MOYEN', anatTubeFerme(ur2, () => 3.2, 16, 14, () => 0.8), CM.uretere, { type: 'fixe', cat: 'organe' });
    add('SPHINCTER_URETRAL_EXTERNE', anatManchon(anatCourbe(Array.from({ length: 7 }, (_, i) => ur2.getPointAt(0.12 + 0.76 * i / 6).multiplyScalar(ANAT_MM).toArray())), 3.6, 6.4, Math.PI * 5 / 6, 14, 20), M.stries, { type: 'fixe', cat: 'muscle', commande: 'volontaire' });
    for (const s of [1, -1]) { const S = s > 0 ? 'G' : 'D';
      vx('LIG_PUBO_URETRAL_' + S, [[s * 7, 236, 45], [s * 6.5, 226, 37], [s * 6.9, 218, 30]], 1.1, CM.ligPlein, 'ligament', 'fixe');
      vx('LIG_PUBO_VESICAL_' + S, [[s * 9, 250, 45], [s * 9, 250.3, 40], [s * 9, 250, 35]], 1.1, CM.ligPlein, 'ligament', 'fixe'); } }
  /* ── Pubis : os, disque et ligaments (repères osseux, positions [D] calées sur la symphyse du module) ── */
  CM.os = mat(0xe9e1cf, { transparent: true, opacity: 0.6, roughness: 0.7 });
  add('DISQUE_INTERPUBIEN', anatEllipsoide([0, 255, 55], [3.2, 24, 10]), CM.tendonOs = mat(0xd9cdb4, { roughness: 0.6 }), { type: 'fixe', cat: 'repere' });
  vx('LIG_PUBIEN_SUPERIEUR', [[-24, 280, 56], [0, 282, 56], [24, 280, 56]], 1.8, CM.ligPlein, 'ligament', 'fixe');
  vx('LIG_ARQUE_DU_PUBIS', [[-20, 233, 53], [0, 228, 53], [20, 233, 53]], 2.4, CM.ligPlein, 'ligament', 'fixe');
  for (const s of [1, -1]) { const S = s > 0 ? 'G' : 'D';
    add('PUBIS_CORPS_' + S, anatEllipsoide([s * 17, 255, 55.5], [13, 23, 9]), CM.os, { type: 'fixe', cat: 'repere' });
    add('BRANCHE_ISCHIO_PUBIENNE_' + S, anatTube(anatCourbe([[s * 22, 238, 51], [s * 45, 206, 16], [s * 62, 186, -30], [s * 70, 175, -60]]), () => 6, 30, 10), CM.os, { type: 'fixe', cat: 'repere' });
    add('BRANCHE_SUPERIEURE_DU_PUBIS_' + S, anatTube(anatCourbe([[s * 26, 268, 52], [s * 55, 272, 28], [s * 82, 270, 0]]), () => 6.5, 24, 10), CM.os, { type: 'fixe', cat: 'repere' });
    /* ── Canal inguinal : ligament rond jusqu à l anneau superficiel, ligament inguinal (tronqué en dehors : l épine iliaque du module
       n existe pas), nerfs ilio-inguinal et génito-fémoral (branche génitale), arrêtés à l anneau superficiel. Longueur du canal
       54 mm (4 cm réels [R] × 1,3). Les fibres terminales et les branches cutanées au-delà de l anneau ne sont pas construites. ── */
    vx('LIG_ROND_INGUINAL_' + S, [[s * 85, 335, 55], [s * 76, 321, 60], [s * 60, 298, 64], [s * 46, 278, 66]], 2.0, CM.ligPlein, 'ligament', 'fixe');
    vx('LIG_INGUINAL_' + S, [[s * 120, 345, 38], [s * 82, 306, 52], [s * 36, 264, 60]], 2.2, CM.ligPlein, 'ligament', 'fixe');
    vx('NERF_ILIO_INGUINAL_' + S, [[s * 110, 372, 22], [s * 91, 340, 55], [s * 81, 321, 62.5], [s * 64.5, 298, 67.5], [s * 50.5, 278, 69]], 0.9, CM.nerf, 'nerf', 'fixe');
    vx('NERF_GENITO_FEMORAL_GENITAL_' + S, [[s * 62, 392, -30], [s * 82, 360, 16], [s * 92, 342, 46], [s * 80, 322, 54.5], [s * 58, 298, 58.5], [s * 44, 278, 61]], 0.8, CM.nerf, 'nerf', 'fixe');
    // Vaisseaux pudendaux externes : de l artère fémorale (non construite) vers le mont du pubis ; arrêtés au bord du mont [D]
    AV('PUDENDALE_EXTERNE_' + S, [[s * 82, 276, 61], [s * 60, 272, 70], [s * 38, 268, 78], [s * 24, 266, 82]], 1.0, [0, -2.6, 0], 'fixe');
    // Ganglions inguinaux superficiels : groupe horizontal sous le ligament inguinal, groupe vertical le long de la grande saphène [R]
    gg('INGUINAL_SUPERFICIEL_1_' + S, [s * 98, 304, 52], [0, 0, 0.8]); gg('INGUINAL_SUPERFICIEL_2_' + S, [s * 78, 286, 60], [0, 0, 0.8]); gg('INGUINAL_SUPERFICIEL_3_' + S, [s * 60, 262, 66], [0, 0, 0.8]); gg('INGUINAL_SUPERFICIEL_4_' + S, [s * 90, 262, 58]);
    /* ── Paroi latérale et région sacrée : nerf et vaisseaux obturateurs (vers le canal obturateur, sous la branche supérieure du pubis ;
       de haut en bas nerf, artère, veine [R]), vaisseaux glutéaux supérieurs (au-dessus du piriforme) et inférieurs (en dessous),
       artères sacrées latérales, plexus sacré (tronc lombo-sacré, S1 à S3) et départ du nerf sciatique, muscle piriforme. Trajets [D]. ── */
    vx('NERF_OBTURATEUR_' + S, [[s * 58, 395, -70], [s * 70, 372, -63], [s * 80, 350, -58], [s * 90, 318, -44], [s * 92, 296, -36], [s * 84, 273, -22], [s * 70, 255, -2], [s * 62, 251, 10]], 1.4, CM.nerf, 'nerf', 'fixe');
    AV('OBTURATRICE_' + S, [[s * 62, 320, -123], [s * 80, 308, -104], [s * 92, 288, -60], [s * 84, 266, -25], [s * 70, 249, -4], [s * 62, 245, 8]], 1.3, [0, -4.2, 0], 'fixe');
    AV('GLUTEALE_SUPERIEURE_' + S, [[s * 60, 335, -121], [s * 55, 348, -136], [s * 60, 356, -150], [s * 72, 353, -163]], 1.8, [0, 5.6, 0], 'fixe');
    AV('GLUTEALE_INFERIEURE_' + S, [[s * 62, 308, -125], [s * 52, 292, -140], [s * 58, 266, -163], [s * 76, 246, -159]], 1.5, [0, 1.5, -5], 'fixe');
    AV('SACRALE_LATERALE_' + S, [[s * 60, 335, -121], [s * 46, 338, -131], [s * 33, 340, -138]], 1.0, [0, 2.6, 2.2], 'fixe');
    vx('NERF_SCIATIQUE_' + S, [[s * 40, 345, -140], [s * 52, 310, -150], [s * 66, 275, -150], [s * 80, 250, -140]], (t) => 3.2 + 2.3 * anatSm(0, 0.4, t), CM.nerf, 'nerf', 'fixe').userData.anat.rayon = 5.5;   // grossit à mesure que les racines le rejoignent
    vx('TRONC_LOMBO_SACRE_' + S, [[s * 26, 402, -122], [s * 32, 374, -134], [s * 40, 345, -140]], 2.2, CM.nerf, 'nerf', 'fixe');
    vx('RACINE_S1_' + S, [[s * 24, 366, -140], [s * 33, 354, -141], [s * 40, 345, -140]], 2.0, CM.nerf, 'nerf', 'fixe');
    vx('RACINE_S2_SCIATIQUE_' + S, [[s * 28, 335, -142], [s * 37, 329, -147.5], [s * 45.5, 321.5, -147.5]], 1.6, CM.nerf, 'nerf', 'fixe');
    vx('RACINE_S3_SCIATIQUE_' + S, [[s * 25, 300, -153], [s * 40, 304, -158], [s * 55, 302, -153]], 1.6, CM.nerf, 'nerf', 'fixe');
    add('PIRIFORME_' + S, anatNappe([[s * 30, 338, -166], [s * 28, 306, -171], [s * 27, 280, -168]], [[s * 100, 318, -166], [s * 102, 300, -168], [s * 104, 284, -166]], 7, 16, 0), M.stries, { type: 'fixe', cat: 'muscle', commande: 'volontaire' });
  }
  /* ── Sacrum, coccyx, ischion, ligaments sacro-épineux et sacro-tubéral (os simplifiés [D] : calés sur le coccyx, les épines et les
     tubérosités du module ; les trous sacrés ne sont pas percés et l os iliaque n est pas construit, faute de repère) ── */
  add('SACRUM', anatTubeFerme(anatCourbe([[0, 380, -144], [0, 360, -158], [0, 322, -174], [0, 288, -176], [0, 255, -169], [0, 236, -160]]), (t) => 50 - 36 * t, 30, 20, (t) => (7 - 1 * t) / (50 - 36 * t)), CM.os, { type: 'fixe', cat: 'repere' });
  add('COCCYX', anatTubeFerme(anatCourbe([[0, 236, -160], [0, 214, -157], [0, 197, -148], [0, 186, -132], [0, 186, -119]]), (t) => 12 - 7 * t, 20, 14, (t) => (5 - 2 * t) / (12 - 7 * t)), CM.os, { type: 'fixe', cat: 'repere' });
  for (const s of [1, -1]) { const S = s > 0 ? 'G' : 'D';
    add('ISCHION_' + S, anatTube(anatCourbe([[s * 66, 238, -90], [s * 72, 205, -78], [s * 70, 175, -60]]), (t) => 7 + 3 * t, 16, 10), CM.os, { type: 'fixe', cat: 'repere' });
    vx('LIG_SACRO_EPINEUX_' + S, [[s * 63.2, 235, -85.9], [s * 38.2, 236, -119.9], [s * 15.2, 237, -151.2]], 2.0, CM.ligPlein, 'ligament', 'fixe');
    vx('LIG_SACRO_TUBERAL_' + S, [[s * 70, 178, -64], [s * 60, 205, -110], [s * 40, 232, -150], [s * 24, 258, -168]], 3, CM.ligPlein, 'ligament', 'fixe');
    // Vaisseaux iliaques communs (tronqués en haut : l aorte et la veine cave ne sont pas construites) et externes (jusqu au ligament inguinal)
    AV('ILIAQUE_COMMUNE_' + S, [[s * 12, 438, -84], [s * 30, 408, -90], [s * 48, 378, -98]], 5.5, [0, -4, -13.6], 'fixe');
    AV('ILIAQUE_EXTERNE_' + S, [[s * 48, 378, -98], [s * 84, 356, -74], [s * 104, 326, -22], [s * 104, 304, 26], [s * 90, 292, 50]], 4.5, [0, -8, -7.5], 'fixe');
    vx('PSOAS_' + S, [[s * 70, 438, -60], [s * 108, 382, -38], [s * 130, 332, 4], [s * 124, 302, 36]], 13, M.stries, 'muscle', 'fixe');
    gg('ILIAQUE_EXTERNE_1_' + S, [s * 86, 362, -52], [0.2, 0, 0.4]); gg('ILIAQUE_EXTERNE_2_' + S, [s * 104, 332, 2], [0.2, 0, 0.3]); gg('ILIAQUE_COMMUN_' + S, [s * 40, 412, -76], [0.2, 0, 0.3]);
    // Tronc sympathique sacré : en dedans des trous sacrés, convergeant vers le ganglion impar devant la jonction sacro-coccygienne [R]
    vx('TRONC_SYMPATHIQUE_SACRE_' + S, [[s * 16, 385, -128], [s * 14, 340, -158], [s * 12, 300, -166], [s * 8, 262, -162], [s * 1.2, 239, -151.5]], 0.9, CM.nerf, 'nerf', 'fixe');
  }
  add('GANGLION_IMPAR', anatEllipsoide([0, 238, -151], [2.4, 1.8, 1.8]), CM.nerf, { type: 'fixe', cat: 'nerf' });
  /* ── Vessie : muqueuse, trigone et orifices. La paroi existante (VESSIE) tient lieu de détrusor ; épaisseur 3 mm × 1,3 [D].
     Trigone : triangle lisse entre les deux orifices urétéraux et l orifice interne de l urètre [R]. ── */
  { const Cv = new THREE.Vector3(0, 262, 12), Ri = [36.1, 18.1, 22.1], proj = (p, k) => { const d = p.clone().sub(Cv), q = 1 / Math.hypot(d.x / Ri[0], d.y / Ri[1], d.z / Ri[2]); return Cv.clone().addScaledVector(d, q * k); };
    add('VESSIE_MUQUEUSE', anatEllipsoide([0, 262, 12], Ri), mat(0xd9958c, { transparent: true, opacity: 0.45, depthWrite: false }), { type: 'fixe', cat: 'organe' });
    const A = new THREE.Vector3(15, 250, -8), B = new THREE.Vector3(-15, 250, -8), U0 = new THREE.Vector3(0, 242, 20), n = 10, pos = [], uv = [], idx = [], id = [];
    for (let i = 0; i <= n; i++) { id.push([]); for (let j = 0; j <= n - i; j++) { const a = i / n, b = j / n, p = proj(A.clone().multiplyScalar(a).addScaledVector(B, b).addScaledVector(U0, 1 - a - b), 0.975).multiplyScalar(1 / ANAT_MM); id[i].push(pos.length / 3); pos.push(p.x, p.y, p.z); uv.push(a, b); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) { idx.push(id[i][j], id[i + 1][j], id[i][j + 1]); if (j < n - i - 1) idx.push(id[i + 1][j], id[i + 1][j + 1], id[i][j + 1]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    add('VESSIE_TRIGONE', g, mat(0xc47f79, { roughness: 0.35 }), { type: 'fixe', cat: 'organe' });
    for (const [nm, p] of [['ORIFICE_URETERAL_G', A], ['ORIFICE_URETERAL_D', B], ['ORIFICE_URETRAL_INTERNE', U0]]) { const q = proj(p, 0.965); add(nm, anatEllipsoide([q.x, q.y, q.z], [1.6, 1.0, 1.6]), mat(0x7a3a3a), { type: 'fixe', cat: 'organe' }); } }
  AV('SACRALE_MEDIANE', [[0, 395, -124], [0, 360, -148], [0, 322, -165], [0, 288, -167]], 1.0, [3, 0, 0], 'fixe');
  // Péritoine pelvien (feuillet pariétal et réflexions), ligne médiane ± 28-40 mm. Cul-de-sac vésico-utérin peu profond ; cul-de-sac
  // recto-utérin (Douglas) plus profond [R], limité latéralement par les ligaments utéro-sacrés [R] ; son fond s arrête au-dessus du niveau
  // du cul-de-sac vaginal postérieur (non construit). Le péritoine qui couvre l utérus est sa séreuse (UTERUS_SEREUSE).
  CM.peritoine = mat(0xf4efe6, { transparent: true, opacity: 0.3, depthWrite: false, roughness: 0.2 });
  const ptn = (pts, dx) => [pts.map((p) => [dx, p[0], p[1]]), pts.map((p) => [-dx, p[0], p[1]])];
  { const [a, b] = ptn([[330, 62], [300, 40], [287, 12], [279, -6], [266, -18], [270, -24], [276, -21]], 40); add('PERITOINE_VESICO_UTERIN', anatNappe(a, b, 0.8, 30, -4), CM.peritoine, { type: 'fixe', cat: 'organe' }); }
  { const [a, b] = ptn([[300, -54], [275, -72], [256, -84], [249, -91], [255, -101], [272, -101], [292, -99], [315, -90], [335, -84]], 28); add('PERITOINE_RECTO_UTERIN', anatNappe(a, b, 0.8, 40, -3), CM.peritoine, { type: 'champ', cat: 'organe', global: true }); }
  // Artère ombilicale (tronc antérieur de l iliaque interne) → artère vésicale supérieure (partie perméable) vers le dôme vésical ;
  // au-delà, ligament ombilical médial (fibreux, partie oblitérée) [R]
  for (const s of [1, -1]) { const S = s > 0 ? 'G' : 'D';
    // artères seules : chez l adulte, aucune veine ne suit l artère ombilicale (la veine ombilicale devient le ligament rond du foie) ;
    // le sang du dôme vésical rejoint le plexus veineux vésical [R]
    vx('ARTERE_OMBILICALE_' + S, [[s * 63, 302, -123], [s * 72, 290, -95], [s * 74, 278, -60], [s * 64, 285, -15], [s * 56, 295, 10]], 1.5, CM.artere, 'vaisseau', 'fixe');
    vx('LIG_OMBILICAL_MEDIAL_' + S, [[s * 56, 295, 10], [s * 46, 310, 40], [s * 38, 325, 66]], 1.3, CM.ligPlein, 'ligament', 'fixe');
    vx('ARTERE_VESICALE_SUPERIEURE_' + S, [[s * 60, 289, -5], [s * 44, 284, 4], [s * 29, 279, 8]], 1.0, CM.artere, 'vaisseau', 'fixe'); }
  // Plexus veineux vésical [R] : autour du col vésical et de l urètre proximal (chez la femme), drainé par les veines vésicales
  // inférieures vers la veine iliaque interne. Simplifié : arcs antérieurs et latéraux seulement (en arrière se trouve la paroi
  // vaginale antérieure, exclue) ; les communications avec le plexus vaginal ne sont pas tracées.
  { const surV = (th, dy, k) => { const e = 0.85 - 0.5 * dy, d = [Math.sin(th) * e, -1 + dy, Math.cos(th) * e], q = Math.hypot(d[0] / 40, d[1] / 22, d[2] / 26); return [d[0] / q * k, 262 + d[1] / q * k, 12 + d[2] / q * k]; };
    const arc = (f) => { const out = []; for (let a = -115; a <= 115; a += 23) out.push(f(a * Math.PI / 180)); return out; };
    vx('PLEXUS_VEINEUX_VESICAL_COL', arc((t) => surV(t, 0, 1.1)), 1.1, CM.veine, 'vaisseau', 'fixe');
    vx('PLEXUS_VEINEUX_VESICAL_LATERAL', arc((t) => surV(t, 0.45, 1.09)), 1.1, CM.veine, 'vaisseau', 'fixe');
    vx('PLEXUS_VEINEUX_URETRAL', arc((t) => [Math.sin(t) * 10.5, 236, 22 + Math.cos(t) * 10.5]), 0.9, CM.veine, 'vaisseau', 'fixe');
    for (const s of [1, -1]) { const S = s > 0 ? 'G' : 'D', a = surV(s * 115 * Math.PI / 180, 0, 1.1), b = surV(s * 115 * Math.PI / 180, 0.45, 1.09);
      for (let k = -1; k <= 1; k += 2) { const t = k * 46 * Math.PI / 180; vx('PLEXUS_VEINEUX_VESICAL_LIAISON_' + S + (k < 0 ? 'P' : 'A'), [surV(s * t + (s > 0 ? 0 : 0), 0, 1.1), surV(s * t, 0.22, 1.095), surV(s * t, 0.45, 1.09)], 0.8, CM.veine, 'vaisseau', 'fixe'); }
      vx('PLEXUS_VEINEUX_VESICAL_URETRAL_' + S, [surV(s * 46 * Math.PI / 180, 0, 1.1), [s * 9.5, 238.5, 24], [Math.sin(s * 46 * Math.PI / 180) * 10.5, 236, 22 + Math.cos(46 * Math.PI / 180) * 10.5]], 0.7, CM.veine, 'vaisseau', 'fixe');
      vx('VEINE_VESICALE_INFERIEURE_' + S, [b, [s * 46, 258, -16], [s * 54, 266, -48], [s * 59, 278, -97], [s * 64, 290, -125]], 1.8, CM.veine, 'vaisseau', 'fixe'); } }
  // Artère et veine rectales supérieures : dans le mésorectum, en arrière, se divisent à S3 [R]
  AV('RECTALE_SUPERIEURE', [[0, 370, -96], [0, 335, -118], [0, 302, -131]], 1.8, [2.5, 0, -1], 'fixe');
  for (const s of [1, -1]) AV('RECTALE_SUPERIEURE_BRANCHE_' + (s > 0 ? 'G' : 'D'), [[0, 302, -131], [s * 13, 272, -137], [s * 18, 244, -132], [s * 13, 218, -119]], 1.1, [s * 2, 0, -1]);
  add('PLEXUS_HYPOGASTRIQUE_SUPERIEUR', anatNappe([[-9, 388, -108], [-6, 372, -112], [-4, 360, -116]], [[9, 388, -108], [6, 372, -112], [4, 360, -116]], 1.5, 8, 0), CM.plexus, { type: 'fixe', cat: 'nerf' });
  G.userData.reperes = { marge: marge.clone(), J: J.clone(), coccyx, symph, dirCanal: dirCanal.clone(), rect, rAmp, sangle };
  return G;
}
