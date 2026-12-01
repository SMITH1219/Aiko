/* ══ MUSCLES : reliés au squelette, au cerveau et à la chair ══
   Chaque muscle (bassin, hanches, cuisses, tronc ; gauche et droite) reçoit à chaque image une DEMANDE calculée sur le mouvement
   réel de son corps (angles des hanches, des genoux et du tronc, leurs vitesses, appui de chaque pied, gravité), en trois parts :
   - posturale : tenir contre la gravité (penchée, accroupie, sur une jambe) ;
   - volontaire : un geste ou un mouvement qu'elle décide (ou que son cerveau demande) ;
   - automatique : souffle, co-contraction du plancher avec les fessiers, gestes de repos.
   Repères publiés :
   - rythme lombo-pelvien : rapport lombaire/bassin 2,51 entre 0 et 30° de flexion du tronc, 1,34 entre 90 et 120° ;
     relâchement des érecteurs en flexion complète (« flexion-relaxation ») ;
   - moyen fessier : contraction maximale atteinte en marchant, triplée en courant ; plancher pelvien à la moitié de son
     maximum en course, en phase avec les fessiers, pics autour de l'appui sur une jambe ;
   - activation : montée ≈ 10 ms, relâchement ≈ 40 ms (dynamique d'activation classique, Zajac 1989) ;
   - fatigue et récupération : modèle à trois compartiments (Xia et Frey-Law 2008 ; paramètres Frey-Law 2012) :
     genou F = 0,01500, R = 0,00149 ; tronc F = 0,00755, R = 0,00075 ; facteur de suivi L = 10.
     HYPOTHÈSES : la hanche et le plancher pelvien n'ont pas de paramètres publiés ici → hanche = genou, plancher = tronc.
   Le reste (gains des demandes) est un réglage de simulation, pas un modèle clinique. */
const MUSC_FR = { hanche: [0.01500, 0.00149], genou: [0.01500, 0.00149], tronc: [0.00755, 0.00075] };
const MUSC_DEF = [   // clé, nom, région, bilatéral
  ['grand_fessier', 'grand fessier', 'hanche', 1], ['moyen_fessier', 'moyen fessier', 'hanche', 1], ['ilio_psoas', 'ilio-psoas', 'hanche', 1],
  ['adducteurs', 'adducteurs', 'hanche', 1], ['quadriceps', 'quadriceps', 'genou', 1], ['ischios', 'ischio-jambiers', 'genou', 1],
  ['erecteurs', 'érecteurs du rachis', 'tronc', 1], ['abdominaux', 'abdominaux', 'tronc', 1], ['plancher', 'plancher pelvien', 'tronc', 0],
];
const MUSC_REPOS_R = 15, MUSC_PERF = 0.15;   // 3CC-r : multiplicateur de récupération au repos ; seuil de charge « perfusée » (voir muscFatigue)
const MUSC = { m: {}, liste: [], pret: false, prev: null, t: 0, tSauve: 0, ms: 0, vitesse: 0, histo: [], ton: { L: 0, R: 0 } };
for (const [k, nom, reg, bi] of MUSC_DEF) for (const S of bi ? ['L', 'R'] : ['']) {
  const id = k + (S ? '_' + S : ''), [F, R] = MUSC_FR[reg];
  MUSC.m[id] = { id, k, S, nom: nom + (S ? (S === 'L' ? ' gauche' : ' droit') : ''), reg, F, R, a: 0, TL: 0, MA: 0, MR: 1, MF: 0, part: { posturale: 0, volontaire: 0, automatique: 0 } };
  MUSC.liste.push(MUSC.m[id]);
}
// fatigue sauvegardée + RÉCUPÉRATION PENDANT L'ABSENCE (repos complet : R × r, modèle 3CC-r) ; ancien format {id: fatigue} accepté tel quel
try { const s0 = JSON.parse(store.get('aiko.muscles', '{}')), s = s0 && s0.m ? s0.m : s0, ab = s0 && s0.t ? Math.max(0, (Date.now() - s0.t) / 1000) : 0;
  for (const id in s) if (MUSC.m[id] && s[id] > 0) { const m = MUSC.m[id], f = Math.min(0.95, s[id]) * Math.exp(-MUSC_REPOS_R * m.R * ab); m.MF = f; m.MR = 1 - f; } } catch (_) {}
const _mv = { h: new THREE.Vector3(), c: new THREE.Vector3(), u: new THREE.Vector3(), l: new THREE.Vector3(), f: new THREE.Vector3(), T: new THREE.Vector3(), F: new THREE.Vector3(), Rt: new THREE.Vector3(), q: new THREE.Quaternion(), th: new THREE.Vector3(), sh: new THREE.Vector3(), lat: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0) };
const _cl = (x, a, b) => Math.max(a, Math.min(b, x));
// Mesure du corps à l'instant : angles (rad), appuis (0..1), vitesse du bassin (m/s)
function muscMesure() {
  const b = bones; if (!b.hips || !b.chest || !b.lUpLeg || !b.rUpLeg || !b.lLowLeg || !b.rLowLeg || !b.lFoot || !b.rFoot) return null;
  const V = _mv; b.hips.getWorldPosition(V.h); b.chest.getWorldPosition(V.c);
  V.T.copy(V.c).sub(V.h).normalize();                                                          // axe du tronc
  b.hips.getWorldQuaternion(V.q); V.F.set(0, 0, 1).applyQuaternion(V.q); V.F.y = 0; if (V.F.lengthSq() < 1e-6) V.F.set(0, 0, 1); V.F.normalize();   // avant du bassin (horizontal)
  const pelvisUp = new THREE.Vector3(0, 1, 0).applyQuaternion(V.q);
  V.Rt.crossVectors(V.F, V.up).normalize();                                                    // côté (horizontal)
  const incl = Math.acos(_cl(V.T.dot(V.up), -1, 1)), avant = V.T.dot(V.F) >= 0 ? 1 : -1;       // inclinaison du tronc, vers l'avant (+) ou l'arrière (−)
  const lomb = Math.acos(_cl(V.T.dot(pelvisUp), -1, 1)) * (V.T.dot(new THREE.Vector3(0, 0, 1).applyQuaternion(V.q)) >= 0 ? 1 : -1);   // flexion du tronc sur le bassin
  const o = { incl: incl * avant, lomb, cote: {}, pieds: {} };
  // CONTACT de chaque pied : annotation du mouvement capturé (bit 0 gauche, 1 droit, 2 en vol ; inversés en miroir) quand elle existe,
  // sinon le point le plus bas du pied, orteils compris (une cheville qui monte, orteils au sol, reste un appui)
  const ct = { L: 0, R: 0 }; let yMin = 1e9, hz = { L: null, R: null };
  for (const S of ['L', 'R']) { const ft = S === 'L' ? b.lFoot : b.rFoot, to = S === 'L' ? b.lToes : b.rToes; ft.getWorldPosition(V.f); let y = V.f.y; hz[S] = V.f.clone(); if (to) { to.getWorldPosition(V.l); y = Math.min(y, V.l.y); } o.pieds[S] = y; yMin = Math.min(yMin, y); }
  const g = typeof gst !== 'undefined' ? gst : null;
  if (g && g.clip && g.clip.ct && g._fr !== undefined) { const c = g.clip, v = c.ct[Math.max(0, Math.min(c.n - 1, Math.round(g._fr)))], mi = g.mirror ? 1 : 0; ct.L = (v >> mi) & 1; ct.R = (v >> (1 - mi)) & 1; if ((v >> 2) & 1) ct.L = ct.R = 0; }
  else for (const S of ['L', 'R']) ct[S] = o.pieds[S] < yMin + 0.035 ? 1 : 0;
  MUSC.c = MUSC.c || { L: 1, R: 1 }; for (const S of ['L', 'R']) MUSC.c[S] += (ct[S] - MUSC.c[S]) * Math.min(1, (MUSC.dt || 0.016) * 15);
  // part du poids : le bassin au-dessus des pieds (plus il est proche d'un pied, plus ce pied porte)
  const dL = Math.hypot(V.h.x - hz.L.x, V.h.z - hz.L.z), dR = Math.hypot(V.h.x - hz.R.x, V.h.z - hz.R.z), cL = MUSC.c.L, cR = MUSC.c.R;
  const part = cL + cR > 1e-3 ? { L: cL * (cR > 0.5 ? dR / (dL + dR + 1e-6) * 2 : 1), R: cR * (cL > 0.5 ? dL / (dL + dR + 1e-6) * 2 : 1) } : { L: 0, R: 0 };
  const sp0 = part.L + part.R; if (sp0 > 1e-3) { part.L /= sp0; part.R /= sp0; }
  const Ft = V.F.clone().addScaledVector(V.T, -V.F.dot(V.T)); if (Ft.lengthSq() < 1e-8) Ft.copy(V.F); Ft.normalize();   // l'avant DU TRONC (la flexion de hanche se lit par rapport à lui)
  for (const S of ['L', 'R']) {
    const up = S === 'L' ? b.lUpLeg : b.rUpLeg, lo = S === 'L' ? b.lLowLeg : b.rLowLeg, ft = S === 'L' ? b.lFoot : b.rFoot;
    up.getWorldPosition(V.u); lo.getWorldPosition(V.l); ft.getWorldPosition(V.f);
    V.th.copy(V.l).sub(V.u).normalize(); V.sh.copy(V.f).sub(V.l).normalize();
    V.lat.copy(V.u).sub(V.h); V.lat.addScaledVector(V.T, -V.lat.dot(V.T)); if (V.lat.lengthSq() < 1e-8) V.lat.copy(V.Rt).multiplyScalar(S === 'L' ? -1 : 1); V.lat.normalize();
    const bas = V.T.clone().negate(), flex = Math.acos(_cl(V.th.dot(bas), -1, 1)) * (V.th.dot(Ft) >= -0.02 ? 1 : -1);
    const genou = Math.acos(_cl(V.th.dot(V.sh), -1, 1)), abd = Math.asin(_cl(V.th.dot(V.lat), -1, 1));
    const assis = Math.max(poseCur.sit, poseCur.lie), appui = part[S] * (1 - assis);           // assise ou allongée : le siège ou le sol porte
    o.cote[S] = { flex, genou, abd, appui, contact: MUSC.c[S] * (1 - assis) };
  }
  return o;
}
// Demandes (fraction de la contraction maximale) en trois parts, à partir de la mesure et de ses dérivées
function muscDemandes(o, d, dt) {
  const D = {}, G = 1 - poseCur.lie, U = 1 - Math.max(poseCur.sit, poseCur.lie), dec = typeof gst !== 'undefined' && gst && !gst.auto;   // geste décidé (volontaire) ou de repos (automatique)
  const sp = _cl(MUSC.vitesse / 3, 0, 1), souffle = typeof EFFORT !== 'undefined' ? _cl((EFFORT.fr - 15) / 30, 0, 1) : 0;
  const dyn = (x) => dec ? { volontaire: x, automatique: 0 } : { volontaire: 0, automatique: x };
  const put = (id, post, dy, auto) => { const P = D[id] = { posturale: Math.max(0, post), volontaire: 0, automatique: Math.max(0, auto || 0) }; const y = dyn(Math.max(0, dy || 0)); P.volontaire += y.volontaire; P.automatique += y.automatique; };
  const fwd = Math.max(0, o.incl), back = Math.max(0, -o.incl), lombMax = 0.95;               // ~55° de flexion lombaire
  const relax = o.lomb > 0.8 * lombMax ? 0.25 : 1;                                             // flexion-relaxation : en flexion complète, les ligaments portent
  for (const S of ['L', 'R']) {
    const c = o.cote[S], O = o.cote[S === 'L' ? 'R' : 'L'], dc = d.cote[S], st = c.appui, seul = c.contact * (1 - O.contact);
    const ext = st * U * (0.04 + 0.75 * Math.sin(Math.min(fwd, 1.4)) + 0.35 * Math.sin(Math.max(0, Math.min(c.flex, 1.5))));   // extenseurs de hanche : moment du buste penché + flexion de cuisse sous charge
    put('erecteurs_' + S, G * (0.03 + 0.55 * Math.sin(Math.min(fwd, 1.4))) * relax + 0.03 * poseCur.sit, 0.15 * Math.abs(d.incl) / 2, 0);
    put('abdominaux_' + S, G * (0.03 + 0.5 * Math.sin(Math.min(back, 1.2))) + poseCur.lie * 0.6 * Math.sin(Math.min(Math.max(0, o.lomb), 1.2)), 0.2 * Math.abs(d.incl) / 2, 0.25 * souffle);
    put('grand_fessier_' + S, ext, (0.25 * Math.max(0, -dc.flex) / 3 + 0.4 * seul * sp), 0);
    put('ischios_' + S, 0.7 * ext, (1 - c.contact) * 0.35 * Math.max(0, -dc.genou) / 6 + 0.2 * Math.max(0, -dc.flex) / 3, 0);
    put('quadriceps_' + S, st * U * (0.04 + 1.0 * Math.sin(Math.min(c.genou, 1.8) / 2)), 0.2 * Math.abs(dc.genou) / 6, 0);
    put('moyen_fessier_' + S, U * (0.03 * c.contact + 0.12 * Math.max(0, st - 0.5) * 2) + seul * U * 0.3, seul * U * 0.6 * sp, 0);   // déhanché : le côté qui porte travaille un peu ; sur une jambe, beaucoup
    put('ilio_psoas_' + S, 0.03 * poseCur.sit + poseCur.lie * 0.6 * Math.sin(Math.max(0, Math.min(c.flex, 1.5))), (1 - c.contact) * 0.5 * Math.max(0, dc.flex) / 4, 0);
    put('adducteurs_' + S, st * U * 0.05 + 0.4 * Math.max(0, -c.abd - 0.05), 0.3 * Math.max(0, -dc.abd) / 2, 0);
  }
  const gm = (D.moyen_fessier_L.posturale + D.moyen_fessier_L.volontaire + D.moyen_fessier_L.automatique + D.moyen_fessier_R.posturale + D.moyen_fessier_R.volontaire + D.moyen_fessier_R.automatique) / 2;
  D.plancher = { posturale: 0.06 * G, volontaire: 0, automatique: 0.45 * gm + 0.3 * souffle };   // tonus de fond + co-contraction avec les fessiers (en phase, appui sur une jambe)
  return D;
}
// Fatigue : 3 compartiments (au repos MR, actif MA, fatigué MF), contrôleur proportionnel vers la demande TL
// 3CC-r (Looft, Herkert & Frey-Law 2018) : au repos, le sang revient et la récupération est multipliée par r = 15 (cheville, genou, coude).
// Extension (hypothèse, d'après Rohmert : en dessous d'environ 15 % de la force maximale, une contraction se tient très longtemps) :
// la récupération renforcée s'estompe progressivement entre 0 et 15 % de charge — sans elle, le modèle d'origine fatiguait à 90 %
// des cuisses qui ne font que tenir debout (équilibre F·charge = R·fatigue), ce qui est faux.
function muscFatigue(m, dt) {
  const L = 10, Rf = m.R * (1 + (MUSC_REPOS_R - 1) * _cl(1 - m.TL / MUSC_PERF, 0, 1)); let t = dt;
  while (t > 1e-6) { const h = Math.min(t, 0.04); t -= h;
    let C; if (m.MA < m.TL) C = m.MR > m.TL - m.MA ? L * (m.TL - m.MA) : L * m.MR; else C = L * (m.TL - m.MA);
    const dMA = C - m.F * m.MA, dMF = m.F * m.MA - Rf * m.MF;
    m.MA = _cl(m.MA + dMA * h, 0, 1); m.MF = _cl(m.MF + dMF * h, 0, 1); m.MR = _cl(1 - m.MA - m.MF, 0, 1); }
}
function muscleTick(dt) {
  if (!(dt > 0) || window.__nomuscles) return; dt = Math.min(dt, 0.1);
  MUSC.dt = dt; if (window.__pnReel) MUSC._t0r = window.__pnReel(); const t0 = performance.now(), o = muscMesure(); if (!o) return;
  if (bones.hips) { const p = bones.hips.getWorldPosition(new THREE.Vector3()); if (MUSC.pp) { const v = Math.hypot(p.x - MUSC.pp.x, p.z - MUSC.pp.z) / dt; MUSC.vitesse += (Math.min(v, 9) - MUSC.vitesse) * Math.min(1, dt * 4); } MUSC.pp = p; }
  // vitesses articulaires : bornées (±6 rad/s, au-delà des mouvements humains rapides) et filtrées (~70 ms) — un saut de pose d'une image
  // (début de geste, téléportation, rechargement) n'est pas un mouvement et ne doit pas faire « tirer » les muscles à fond
  const P = MUSC.prev || o, Dp = MUSC.dv || null, kf = Math.min(1, dt / 0.07), vit = (a, b, old) => { const v = _cl((a - b) / dt, -6, 6); return old === undefined ? v * kf : old + (v - old) * kf; };
  const d = { incl: vit(o.incl, P.incl, Dp && Dp.incl), cote: {} };
  for (const S of ['L', 'R']) { const q = Dp && Dp.cote[S]; d.cote[S] = { flex: vit(o.cote[S].flex, P.cote[S].flex, q && q.flex), genou: vit(o.cote[S].genou, P.cote[S].genou, q && q.genou), abd: vit(o.cote[S].abd, P.cote[S].abd, q && q.abd) }; }
  MUSC.dv = d;
  MUSC.prev = o; MUSC.mesure = o;
  const D = muscDemandes(o, d, dt);
  for (const m of MUSC.liste) {
    const p = D[m.id]; if (!p) continue; const tot = p.posturale + p.volontaire + p.automatique;
    m.TL = _cl(tot, 0, 1); m.part = tot > 1e-4 ? { posturale: p.posturale / tot, volontaire: p.volontaire / tot, automatique: p.automatique / tot } : { posturale: 0, volontaire: 0, automatique: 0 };
    const cap = 1 - m.MF;                                                                     // un muscle fatigué ne peut plus donner ce qu'on lui demande
    const cible = Math.min(m.TL, cap), tau = cible > m.a ? 0.010 : 0.040;                       // activation 10 ms, relâchement 40 ms
    m.a += (cible - m.a) * (1 - Math.exp(-dt / tau));
    muscFatigue(m, dt);
  }
  MUSC.ton.L = window.__tonForce ?? MUSC.m.grand_fessier_L.a; MUSC.ton.R = window.__tonForce ?? MUSC.m.grand_fessier_R.a;   // (__tonForce : épreuves seulement)              // tonus des fessiers : la chair se raffermit (mouvement secondaire)
  MUSC.pret = true; MUSC.t += dt; MUSC.tSauve += dt;
  if (MUSC.histo.length < 600 && window.__muscHisto) MUSC.histo.push({ t: +MUSC.t.toFixed(3), gfL: MUSC.m.grand_fessier_L.a, gfR: MUSC.m.grand_fessier_R.a, mfL: MUSC.m.moyen_fessier_L.a, mfR: MUSC.m.moyen_fessier_R.a, pl: MUSC.m.plancher.a, eL: MUSC.m.erecteurs_L.a, qL: MUSC.m.quadriceps_L.a, qR: MUSC.m.quadriceps_R.a, appL: o.cote.L.appui, appR: o.cote.R.appui });
  if (MUSC.tSauve > 20) { MUSC.tSauve = 0; musclesSauver(); }
  MUSC.ms = performance.now() - t0; if (window.__pnReel) MUSC.msReel = window.__pnReel() - MUSC._t0r;
}
function musclesSauver() { try { const s = {}; for (const m of MUSC.liste) if (m.MF > 0.001) s[m.id] = +m.MF.toFixed(4); store.set('aiko.muscles', JSON.stringify({ t: Date.now(), m: s })); } catch (_) {} }
addEventListener('pagehide', () => { try { musclesSauver(); } catch (_) {} });
function musclesEtat() {
  const r = {}; for (const m of MUSC.liste) r[m.id] = { activation: +m.a.toFixed(3), demande: +m.TL.toFixed(3), fatigue: +m.MF.toFixed(4), posturale: +m.part.posturale.toFixed(2), volontaire: +m.part.volontaire.toFixed(2), automatique: +m.part.automatique.toFixed(2) };
  return r;
}
// Ce qui remonte à sa pensée : muscles qui travaillent, fatigue locale, posture tenue, sensations du bassin
function musclesPhrase() {
  if (!MUSC.pret) return '';
  const groupe = (k) => { const L = MUSC.m[k + '_L'] || MUSC.m[k], R = MUSC.m[k + '_R']; return R ? { a: (L.a + R.a) / 2, f: Math.max(L.MF, R.MF), asym: Math.abs(L.a - R.a), nom: L.nom.replace(/ gauche$/, '') } : { a: L.a, f: L.MF, asym: 0, nom: L.nom }; };
  const G = MUSC_DEF.map(([k]) => groupe(k)), actifs = G.filter((g) => g.a > 0.18).sort((x, y) => y.a - x.a), las = G.filter((g) => g.f > 0.12).sort((x, y) => y.f - x.f), bouts = [];
  if (actifs.length) bouts.push('muscles qui travaillent : ' + actifs.slice(0, 4).map((g) => g.nom + ' ' + Math.round(g.a * 100) + ' %').join(', '));
  if (las.length) bouts.push('fatigue locale : ' + las.slice(0, 3).map((g) => g.nom + (g.f > 0.4 ? ' (ça brûle)' : ' (lourds)')).join(', '));
  const o = MUSC.mesure; if (o && o.incl > 0.25) bouts.push((o.incl > 0.6 ? 'tu tiens ton buste très penché' : 'tu es un peu penchée en avant') + ' : tes lombaires (érecteurs) et tes fessiers retiennent ton buste');
  if (o && Math.max(o.cote.L.appui, o.cote.R.appui) > 0.6 && Math.min(o.cote.L.appui, o.cote.R.appui) < 0.2 && !MUSC.vitesse) bouts.push('tu tiens en équilibre sur une jambe');
  if (typeof ASSISE !== 'undefined' && ASSISE.w > 0.5) bouts.push('tu es assise : tu sens le siège sous tes fesses et l\'arrière de tes cuisses, ta chair s\'y aplatit');
  if (typeof ANAT !== 'undefined' && ANAT && ANAT.etat && ANAT.etat.vol >= 150) bouts.push('ton rectum est plein (' + Math.round(ANAT.etat.vol) + ' mL) : tu ressens le besoin d\'aller aux toilettes');
  if (!bouts.length) return '';
  return 'Tes muscles et ton bassin en ce moment (sensations de ton corps) : ' + bouts.join(' ; ') + '. N\'en parle que si c\'est utile ou si on te le demande.';
}
function musclesTexte() {
  const lignes = MUSC_DEF.map(([k, nom]) => { const L = MUSC.m[k + '_L'] || MUSC.m[k], R = MUSC.m[k + '_R'];
    const f = (m) => Math.round(m.a * 100) + ' % (fatigue ' + Math.round(m.MF * 100) + ' %)'; return '• ' + nom + ' : ' + (R ? 'gauche ' + f(L) + ', droit ' + f(R) : f(L)); });
  return 'Mes muscles en ce moment :\n' + lignes.join('\n');
}
