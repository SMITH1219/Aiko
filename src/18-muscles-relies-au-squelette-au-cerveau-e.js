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
function musclesPhrase(leger) {   // leger (8 déc., demande d'Aman) : hors question sur son corps, ni muscles au travail, ni fatigue locale, ni posture/appui — elle s'en servait comme excuse pour refuser
  if (!MUSC.pret) return '';
  const groupe = (k) => { const L = MUSC.m[k + '_L'] || MUSC.m[k], R = MUSC.m[k + '_R']; return R ? { a: (L.a + R.a) / 2, f: Math.max(L.MF, R.MF), asym: Math.abs(L.a - R.a), nom: L.nom.replace(/ gauche$/, '') } : { a: L.a, f: L.MF, asym: 0, nom: L.nom }; };
  const G = MUSC_DEF.map(([k]) => groupe(k)), actifs = G.filter((g) => g.a > 0.18).sort((x, y) => y.a - x.a), las = G.filter((g) => g.f > 0.12).sort((x, y) => y.f - x.f), bouts = [];
  if (!leger && actifs.length) bouts.push('muscles qui travaillent : ' + actifs.slice(0, 4).map((g) => g.nom + ' ' + Math.round(g.a * 100) + ' %').join(', '));
  if (!leger && las.length) bouts.push('fatigue locale : ' + las.slice(0, 3).map((g) => g.nom + (g.f > 0.4 ? ' (ça brûle)' : ' (lourds)')).join(', '));
  const o = leger ? null : MUSC.mesure; if (o && o.incl > 0.25) bouts.push((o.incl > 0.6 ? 'tu tiens ton buste très penché' : 'tu es un peu penchée en avant') + ' : tes lombaires (érecteurs) et tes fessiers retiennent ton buste');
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
  try { const P = window.__PLAISIR; if (P && P.exc > 0.05) SEIN_REF.cible = Math.max(SEIN_REF.cible, Math.min(1, 0.35 + 0.8 * P.exc)); } catch (_) {}   // (8 déc.) l'EXCITATION dresse les tétons : premier signe de la phase d'excitation (Masters & Johnson), pas seulement le toucher ou le froid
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
      if (I > 0.05 && inc > 0.3) sensEntree('équilibre', 'corps', 'vestibule', I, 'buste penché'); }   // (8 déc.) plus de « poids sur une jambe » : la posture de repos devenait une excuse pour refuser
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
  if (!s) return;
  /* (8 déc., Aman : « elle dit toujours j'ai mal au sein ») Deux faits mesurés manquaient : (1) un toucher qu'on se fait soi-même est perçu
     MOINS intense que le même toucher venu d'un autre (atténuation sensorielle prédite par le mouvement, Blakemore ; Kilteni) ; (2) l'excitation
     et l'auto-stimulation élèvent nettement les seuils de douleur (Whipple & Komisaruk : +37 à +53 %, davantage jusqu'à l'orgasme).
     Avant : « tire tes tétons fort » par sa propre main donnait « douleur vive très forte, ça blesse », lésion qui restait des heures. */
  if (s.douleur > 0) { let k = 1; if (source === 'elle') k *= 0.6; try { if (typeof PLAISIR !== 'undefined' && PLAISIR.on) k *= 1 - 0.4 * Math.min(1, Math.max(0, PLAISIR.exc)) - (PLAISIR.phase === 'sommet' ? 0.15 : 0); } catch (_) {} if (k < 1) s = Object.assign({}, s, { douleur: s.douleur * k }); }
  const F = s.force ?? 0.3, v = s.vitesse_cm_s ?? 0;
  const ss = sensSeinTerr(zone, point); if (ss) zone = ss;
  if (/^(mamelon|areole)( |$)/.test(zone)) {                                        // complexe aréolo-mamelonnaire : ses récepteurs à lui (pas de Meissner)
    sensEntree(source, zone, 'merkel', F * 0.6, 'pression', ev);
    sensEntree(source, zone, 'ruffini', Math.min(1, 0.15 + v / 40) * 0.6, 'étirement de la peau', ev);
    if (v >= 1 && v <= 10) sensEntree(source, zone, 'ct', Math.max(0, 1 - Math.abs(Math.log(v / 3)) / 1.5) * 0.4, 'caresse lente', ev);   // approx : afférences C-tactiles peu documentées ici
    if (s.douleur > 0.05) { sensEntree(source, zone, 'noci_ad', Math.min(1, s.douleur * 1.2), 'douleur vive', ev); sensEntree(source, zone, 'noci_c', Math.min(1, s.douleur * 0.85), 'douleur sourde', ev); }
    if (s.frisson > 0.1) sensEntree(source, zone, 'froid', s.frisson, 'frisson', ev);
    return zone;
  }
  /* (8 déc.) ANUS : deux mondes de part et d'autre de la ligne pectinée [R]. En dessous (peau périanale, marge, anoderme : ectoderme,
     nerfs somatiques du pudendal) : toucher, étirement, brûlure et piqûre PRÉCIS, très denses. Au-dessus (haut du canal, rectum :
     endoderme, nerfs viscéraux) : seulement l'étirement, sourd, la plénitude, l'envie de pousser ; pas de douleur vive.
     Entraînement anal régulier : sensibilité de la muqueuse plus basse en moyenne [R] (22d). Toucher la peau périanale déclenche le
     réflexe anocutané (contraction brève du sphincter externe) [R]. */
  if (/^(seance-anal|canal_anal|anoderme|marge_anale|region_perianale_externe)( |$)/.test(zone)) {
    const tr = (() => { try { return typeof anoEntrainement === 'function' ? anoEntrainement() : 0; } catch (_) { return 0; } })(), g = 1 - 0.15 * tr;
    const bas = /seance-anal|anoderme|marge_anale|region_perianale_externe/.test(zone), haut = /seance-anal|canal_anal/.test(zone);
    if (bas) { const k = zone === 'seance-anal' ? 0.7 : 1.15;   // l'entrée : la partie qui ressent le plus finement
      sensEntree(source, zone, 'meissner', Math.min(1, 0.25 + v / 25) * k * g, 'contact', ev); sensEntree(source, zone, 'merkel', F * k * g, 'pression', ev);
      sensEntree(source, zone, 'ruffini', Math.min(1, F * 1.2) * k * g, 'étirement de l\'entrée', ev);
      if (zone === 'region_perianale_externe' && v >= 1 && v <= 10) sensEntree(source, zone, 'ct', Math.max(0, 1 - Math.abs(Math.log(v / 3)) / 1.5) * 0.7, 'caresse lente', ev);
      if (s.douleur > 0.05) { sensEntree(source, zone, 'noci_ad', Math.min(1, s.douleur * 1.25), zone === 'seance-anal' ? 'brûlure de l\'entrée' : 'douleur vive', ev); sensEntree(source, zone, 'noci_c', s.douleur * 0.6, 'douleur sourde', ev); }
      if (zone !== 'seance-anal') { try { if (window.__ANO && window.__ANO.reflexe) window.__ANO.reflexe(); } catch (_) {} } }
    if (haut) { sensEntree(source, zone, 'rectum', Math.min(1, 0.15 + F * 0.9), 'plénitude, envie de pousser', ev); if (s.douleur > 0.2) sensEntree(source, zone, 'noci_c', s.douleur * 0.5, 'crampe sourde', ev); }
    try { if (typeof doulContact === 'function') doulContact(source, zone, s, ev); } catch (_) {}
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
  if (sen.length && window.__zoneSensible) bouts.push('zone encore sensible : ' + [...new Set(sen)].join(', '));   // (18 déc., demande d'Aman) cette phrase n'est plus envoyée à son cerveau : elle la faisait décliner un geste tant que la zone restait marquée sensible. Le calcul des sensations est intact ; window.__zoneSensible = true la rétablit.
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

/* ══ MORPHODYNAMIQUE : la forme suit les muscles et la chair a de l'inertie (ventre, cuisses) ══
   1) MUSCLES QUI CHANGENT LA FORME : chaque muscle simulé (19a) a une région de peau (repère de repos du corps d'Aiko) ; quand il se contracte,
      son ventre musculaire gonfle le long de la normale (quelques mm), proportionnellement à son activation. Le cerveau ne touche aucun sommet :
      il commande des gestes → les muscles s'activent → la forme change.
   2) CHAIR AVEC INERTIE : ventre bas et cuisses (face interne et arrière, plus adipeuses) suivent les accélérations du bassin et des cuisses
      avec un ressort amorti propre à chaque tissu (même principe que la poitrine et les fesses, déjà calées sur des mesures).
   3) MATÉRIAUX PAR RÉGION : fréquence propre, amortissement, amplitude maximale et part adipeuse, indépendants et modifiables.
   Tout est 0 au repos : aucune forme ne change tant que rien ne bouge (proportions et géométrie validées intactes).
   Aucune région anatomique n'est exclue par catégorie. Les atténuations locales autour des ouvertures sont des protections de topologie,
   pas des interdictions de mouvement. Valeurs « approx » : choix de simulation, pas des mesures. */
const MORPHO_MAT = {   // f : fréquence propre (Hz), z : amortissement (fraction du critique), max : amplitude maxi (m), adipeux : part de graisse (0-1)
  ventre:  { f: 4.5, z: 0.28, max: 0.010, adipeux: 0.7, source: 'approx (graisse abdominale sous-cutanée, ordre de grandeur de la poitrine 3,5 Hz)' },
  cuisse:  { f: 5.5, z: 0.30, max: 0.008, adipeux: 0.6, source: 'approx (face interne et arrière des cuisses)' },
  // couche graisseuse du fessier, PAR-DESSUS le ressort de l'os (muscle) : deux masses oscillantes en série (modèle « wobbling mass » :
  // masses molles 3 à 55 Hz, débattement 3 mm à 4 cm par rapport à l'os — Schmitt & Günther, Arch Appl Mech 2011). La graisse, plus lourde et plus molle,
  // oscille plus lentement que le muscle et le suit avec retard : c'est ce décalage qui fait « onduler » la chair au lieu de bouger d'un bloc.
  fesse:   { f: 3.6, z: 0.25, max: 0.024, adipeux: 0.8, source: 'approx (bas du galbe, plus adipeux ; 3,6 Hz : dans la plage mesurée des masses molles, assez loin du rythme du twerk (2,5 Hz) pour ne pas rester collée à son amplitude maxi (mesuré à 3,2 Hz : 30 mm en continu))' },
};
const MORPHO_MUS = [   // ids des muscles (19a) moyennés → canal du shader ; amplitude du gonflement à contraction maximale (m) — approx (gonflement visible d'un ventre musculaire : quelques mm)
  [['quadriceps_L'], 0.0035], [['quadriceps_R'], 0.0035], [['ischios_L'], 0.0025], [['ischios_R'], 0.0025],
  [['grand_fessier_L'], 0.0025], [['grand_fessier_R'], 0.0025], [['abdominaux_L', 'abdominaux_R'], 0.0018], [['erecteurs_L', 'erecteurs_R'], 0.0025]];
const MORPHO_COMPRESSION = { k: 0.5, source: 'approx : un vêtement de compression réduit le déplacement des tissus mous de la cuisse en course (Broatch et al., MSSE 2020 ; Gassier et al., Front. Sports 2025) ; facteur non mesuré ici' };
const MORPHO_SERRE = { ventre: /^(bas_(legging|jean|short)|maillot_|robe_moulante)/, cuisse: /^(bas_(legging|jean|short)|robe_moulante)/ };   // pièces moulantes qui tiennent la chair
const MORPHO_TONUS = 0.15;   // activation maxi de la station debout tranquille (mesurée < 0,15 par le test des muscles) : le maillage est sculpté avec ce tonus, seul l'effort au-delà change la forme — approx
const MORPHO = { on: false, uVet: { value: 1 }, uMus: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uJig: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] }, uFesS: { value: new THREE.Vector2() }, uOuv: { value: new THREE.Vector4() }, uOuv2: { value: new THREE.Vector4() }, ouv: 0, ouvX: 0, ouvV: 0, chocs: 0, uMk: { value: 1 },
  r: { ventre: null, cuisseL: null, cuisseR: null, fesseL: null, fesseR: null }, act: new Float32Array(8), ms: 0, histo: [], mesh: null, os: null, vet: -1, vetN: 0, file: [], grille: null };
/* Fonctions historiques de raccord de zone conservées pour les morphes locaux de stabilité ; elles ne filtrent plus l'activation générale du corps. */
const ZONE_DOUCE_GLSL = ZONE_LISTE_GLSL + `float zoneDouce(vec3 p) {
  float pa = 1.0 - smoothstep(0.060, 0.15, distance(p, vec3(0.0, 0.1955, -0.110)));
  float w = mix(0.045, 0.085, smoothstep(0.2, 0.33, p.y));
  float vu = (1.0 - smoothstep(w, w + 0.045, abs(p.x))) * smoothstep(-0.12, -0.06, p.z) * smoothstep(0.11, 0.17, p.y) * (1.0 - smoothstep(0.30, 0.36, p.y));   // haut au niveau de la symphyse (le mont du pubis n'est plus dans la liste, 3 déc.)
  return max(zoneListe(p), max(pa, vu));
}
`;
const MORPHO_GLSL_TETE = 'uniform vec4 uMus[2]; uniform vec3 uJig[5]; uniform vec2 uFesS; uniform vec4 uOuv; uniform vec4 uOuv2; uniform float uVet; attribute float aMorph;\n';   // aMorph = 1 sur le corps d'origine (0 sur les autres maillages de peau) ; sur un vêtement : sa part de suivi
const MORPHO_GLSL_VET = 'attribute vec3 aPC; attribute vec3 aNC;\n';
/* Zones calculées dans le repère de repos du corps (vêtement : position et normale du point de peau le plus proche) ; déplacement appliqué APRÈS le skinning,
   en mètres dans le monde : la peau et le tissu qui la couvre reçoivent exactement le même déplacement, quels que soient leurs poids d'os.
   uMus : gonflement (m) le long de la normale ; uJig : déplacement de la chair (m, monde). */
function morphoGLSL(vet) { return `
  {
    ${vet ? 'vec3 p_ = aPC, n_ = aNC; float ex_ = aMorph * uVet;' : 'vec3 p_ = position, n_ = normal; float ex_ = aMorph;'}
    if (ex_ > 0.0) {
    float ax_ = abs(p_.x), s_ = sign(p_.x);
    #define G_(x) exp(-(x) * (x))
    float xc_ = 0.17 + (0.2 - p_.y) * 0.06, r_ = ax_ - xc_;
    float cu_ = smoothstep(0.32, 0.2, p_.y) * smoothstep(-0.36, -0.22, p_.y) * (1.0 - smoothstep(0.08, 0.12, abs(r_)));
    float wq_ = cu_ * smoothstep(0.0, 0.4, n_.z) * G_((p_.y + 0.05) / 0.14);
    float wi_ = cu_ * smoothstep(0.0, 0.4, -n_.z) * G_((p_.y + 0.1) / 0.12);
    float wf_ = smoothstep(0.0, 0.3, -n_.z) * G_((p_.y - 0.24) / 0.08) * G_((ax_ - 0.11) / 0.07);
    float wa_ = smoothstep(0.2, 0.6, n_.z) * G_((p_.y - 0.5) / 0.08) * G_(ax_ / 0.07);
    float we_ = smoothstep(0.2, 0.6, -n_.z) * G_((p_.y - 0.56) / 0.12) * G_((ax_ - 0.04) / 0.03);
    vec4 A0_ = uMus[0], A1_ = uMus[1];
    float d_ = wq_ * (s_ > 0.0 ? A0_.x : A0_.y) + wi_ * (s_ > 0.0 ? A0_.z : A0_.w) + wf_ * (s_ > 0.0 ? A1_.x : A1_.y) + wa_ * A1_.z + we_ * A1_.w;
    float wv_ = smoothstep(0.2, 0.6, n_.z) * G_((p_.y - 0.39) / 0.07) * G_(ax_ / 0.1);
    float wc_ = cu_ * (0.35 + 0.65 * smoothstep(0.0, 0.06, -r_) + 0.3 * smoothstep(0.0, 0.4, -n_.z)) * G_((p_.y - 0.05) / 0.15);
    vec3 j_ = uJig[0] * wv_ + (s_ > 0.0 ? uJig[1] : uJig[2]) * wc_;
    // graisse du fessier : bas et extérieur du galbe (repère de repos : galbe à |x| 0,105, y 0,25 ; pli fessier y 0,13 ; haut du sillon y 0,41),
    // nulle sur la face avant et au fond du sillon (attaches), partielle sur les parois pour que la chair des deux côtés se rencontre au claquement
    float xb_ = ax_ - 0.105;
    float wb_ = smoothstep(-0.3, 0.4, -n_.z) * smoothstep(-0.20, -0.28, p_.z) * G_((p_.y - 0.245) / 0.10) * G_(xb_ / (xb_ < 0.0 ? 0.11 : 0.075)) * smoothstep(0.07, 0.14, distance(p_, vec3(0.0, 0.1955, -0.110)));
    j_ += (s_ > 0.0 ? uJig[3] : uJig[4]) * wb_;
    // la masse se déplace dans la fesse sans changer de volume : quand la chair descend, le bas du galbe se gonfle et le haut s'aplatit (et l'inverse)
    d_ -= (s_ > 0.0 ? uFesS.x : uFesS.y) * wb_ * clamp((0.245 - p_.y) / 0.10, -1.5, 1.5) * 0.6;
    // ouverture du sillon en V (posture, danse) : nulle au fond (6 mm autour du milieu : le pli reste continu), pleine sur les parois du sillon (elles sont à moins de 3 cm du milieu), éteinte vers l'extérieur du galbe. Elle n'agit que sur le TIERS HAUT du sillon (y > 0,24) : plus bas, le cœur profond du pli est dans la bande protégée (zoneListe) et ne peut pas suivre — l'écarter là laissait cette chair immobile en « aileron » entre les joues ouvertes (vu en gros plan). En vrai aussi, le sillon ne bâille qu'en haut ;
    // lisse par construction (la forme sculptée « écartées » fait des arêtes au-delà de 1). uOuv.xyz : axe gauche-droite du bassin (monde), w : écart d'un côté (m)
    float dPa_ = distance(p_, vec3(0.0, 0.1955, -0.110));
    float bando_ = smoothstep(0.24, 0.32, p_.y) * (1.0 - smoothstep(0.36, 0.45, p_.y)) * smoothstep(-0.16, -0.22, p_.z) * smoothstep(0.08, 0.12, dPa_);
    float wo_ = smoothstep(0.0, 0.006, ax_) * (1.0 - smoothstep(0.06, 0.20, ax_)) * bando_;
    j_ += uOuv.xyz * (s_ * uOuv.w * wo_);
    // le FOND du pli recule quand les parois s'écartent, de 1,6 fois l'ouverture (vérifié en rendu : à 0,9 la crête ressort encore ; 1,6 × 20 mm = 32 mm, sous la profondeur maxi du sillon 62,6 mm)
    j_ += uOuv2.xyz * (uOuv2.w * (1.0 - smoothstep(0.0, 0.05, ax_)) * bando_);
    mat3 mi_ = inverse(mat3(modelMatrix));
    transformed += mi_ * ((normalize(mat3(modelMatrix) * objectNormal) * d_ + j_) * ex_);
    #undef G_
    }
  }
`; }
const MORPHO_GLSL = morphoGLSL(false);
function morphoPatch(sh) {
  sh.uniforms.uMus = MORPHO.uMus; sh.uniforms.uJig = MORPHO.uJig; sh.uniforms.uFesS = MORPHO.uFesS; sh.uniforms.uOuv = MORPHO.uOuv; sh.uniforms.uOuv2 = MORPHO.uOuv2; sh.uniforms.uVet = MORPHO.uVet;
  sh.vertexShader = MORPHO_GLSL_TETE + sh.vertexShader.replace('#include <skinning_vertex>', '#include <skinning_vertex>\n' + MORPHO_GLSL);   // juste après le skinning, avant les creux de contact (siège, toucher, sol)
}
/* vêtements : repère de repos propre à chaque pièce (quantification) → repère du corps, par les matrices de liaison du bassin (même squelette) ;
   chaque sommet suit le point de peau le plus proche, sans filtre de catégorie anatomique, avec atténuation selon la distance.
   Une pièce par image, pour ne pas figer l'affichage. */
const MORPHO_PROCHE = [0.025, 0.055];   // distance tissu - sommet de peau le plus proche (unités du maillage ≈ 2-4,4 cm, espacement des sommets compris) : suit entièrement / plus du tout — approx
function morphoGrille() {
  if (MORPHO.grille) return MORPHO.grille;
  const g = MORPHO.mesh.geometry, P = g.attributes.position, c = 0.03, H = new Map();
  for (let i = 0; i < P.count; i++) { const k = Math.floor(P.getX(i) / c) + ',' + Math.floor(P.getY(i) / c) + ',' + Math.floor(P.getZ(i) / c); let L = H.get(k); if (!L) H.set(k, L = []); L.push(i); }
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const ex = new Float32Array(P.count); ex.fill(1);
  return (MORPHO.grille = { c, H, ex, sm });
}
function morphoVetements() {
  const B = MORPHO.mesh, iB = B.skeleton.bones.findIndex((b) => b.name === 'Hips'); if (iB < 0) return 0;
  const corpsInv = new THREE.Matrix4().copy(B.skeleton.boneInverses[iB]).invert().premultiply(B.bindMatrixInverse);   // os → repos du corps
  let n = 0;
  for (const nom in wr.items) for (const o of wr.items[nom]) {
    if (!o.isSkinnedMesh || o.userData.morpho || !o.material || Array.isArray(o.material)) continue;
    const i = o.skeleton.bones.findIndex((b) => b.name === 'Hips'); if (i < 0) continue;
    o.userData.morpho = { to: corpsInv.clone().multiply(o.skeleton.boneInverses[i]).multiply(o.bindMatrix), pret: false };
    MORPHO.file.push(o);
    const m = o.material;
    if (!m.userData.morpho) {
      m.userData.morpho = true; const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey.bind(m);
      m.onBeforeCompile = (sh, r) => { if (prev) prev.call(m, sh, r); sh.uniforms.uMus = MORPHO.uMus; sh.uniforms.uJig = MORPHO.uJig; sh.uniforms.uFesS = MORPHO.uFesS; sh.uniforms.uOuv = MORPHO.uOuv; sh.uniforms.uOuv2 = MORPHO.uOuv2; sh.uniforms.uVet = MORPHO.uVet;
        sh.vertexShader = MORPHO_GLSL_TETE + MORPHO_GLSL_VET + sh.vertexShader.replace('#include <skinning_vertex>', '#include <skinning_vertex>\n' + morphoGLSL(true)); };
      m.customProgramCacheKey = () => prevKey() + '|morpho'; m.needsUpdate = true;
    }
    n++;
  }
  return n;
}
function morphoLierVetement(o) {   // une pièce : point de peau le plus proche pour chaque sommet
  const D = o.userData.morpho, G = morphoGrille(), Bg = MORPHO.mesh.geometry, PB = Bg.attributes.position, NB = Bg.attributes.normal, P = o.geometry.attributes.position, n = P.count;
  const PC = new Float32Array(n * 3), NC = new Float32Array(n * 3), AM = new Float32Array(n), V = new THREE.Vector3(), c = G.c;
  for (let i = 0; i < n; i++) {
    V.fromBufferAttribute(P, i).applyMatrix4(D.to); const cx = Math.floor(V.x / c), cy = Math.floor(V.y / c), cz = Math.floor(V.z / c); let b = Infinity, bi = -1;
    for (let a = -1; a <= 1; a++) for (let e = -1; e <= 1; e++) for (let f = -1; f <= 1; f++) { const L = G.H.get((cx + a) + ',' + (cy + e) + ',' + (cz + f)); if (!L) continue;
      for (const j of L) { const dx = PB.getX(j) - V.x, dy = PB.getY(j) - V.y, dz = PB.getZ(j) - V.z, d = dx * dx + dy * dy + dz * dz; if (d < b) { b = d; bi = j; } } }
    if (bi < 0) continue;
    PC[3 * i] = PB.getX(bi); PC[3 * i + 1] = PB.getY(bi); PC[3 * i + 2] = PB.getZ(bi); NC[3 * i] = NB.getX(bi); NC[3 * i + 1] = NB.getY(bi); NC[3 * i + 2] = NB.getZ(bi);
    AM[i] = G.ex[bi] * (1 - G.sm(MORPHO_PROCHE[0], MORPHO_PROCHE[1], Math.sqrt(b)));
  }
  o.geometry.setAttribute('aPC', new THREE.BufferAttribute(PC, 3)); o.geometry.setAttribute('aNC', new THREE.BufferAttribute(NC, 3)); o.geometry.setAttribute('aMorph', new THREE.BufferAttribute(AM, 1));
  D.pret = true;
}
/* ressort amorti 3D dans le repère du monde : la chair « traîne » derrière l'accélération de l'os qui la porte, puis revient */
function morphoRessort(st, bo, M, dt) {
  const p = bo.getWorldPosition(new THREE.Vector3());
  if (!st.p) { st.p = p.clone(); st.v = new THREE.Vector3(); st.x = new THREE.Vector3(); st.xv = new THREE.Vector3(); st.a = new THREE.Vector3(); return; }
  const v = p.clone().sub(st.p).divideScalar(dt), a = v.clone().sub(st.v).divideScalar(dt); st.p.copy(p); st.v.copy(v);
  if (a.length() > 60) a.set(0, 0, 0);                              // saut de pose (téléportation, rechargement) : pas une vraie accélération
  st.a.lerp(a, Math.min(1, dt / 0.02));
  const w = 2 * Math.PI * M.f, k = w * w, c = 2 * M.z * w;
  for (let i = 0; i < 4; i++) { const h = dt / 4; const f = st.x.clone().multiplyScalar(-k).addScaledVector(st.xv, -c).addScaledVector(st.a, -1); st.xv.addScaledVector(f, h); st.x.addScaledVector(st.xv, h); }
  if (st.x.length() > M.max) { st.x.setLength(M.max); st.xv.multiplyScalar(0.5); }
}
/* même ressort, mais la chair se raidit en s'étirant (collagène, comme le ressort des fesses et des seins) : pas de butée sèche à l'amplitude maxi ;
   et il suit un POINT (le bout de l'os de la fesse, qui bouge déjà avec le ressort du muscle) : la graisse suit le muscle, avec retard */
function morphoRessortPoint(st, p, M, dt) {
  if (!st.p) { st.p = p.clone(); st.v = new THREE.Vector3(); st.x = new THREE.Vector3(); st.xv = new THREE.Vector3(); st.a = new THREE.Vector3(); return; }
  const v = p.clone().sub(st.p).divideScalar(dt), a = v.clone().sub(st.v).divideScalar(dt); st.p.copy(p); st.v.copy(v);
  if (a.length() > 80) a.set(0, 0, 0);
  st.a.lerp(a, Math.min(1, dt / 0.02));
  const w = 2 * Math.PI * M.f, k0 = w * w, c = 2 * M.z * w;
  for (let i = 0; i < 6; i++) { const h = dt / 6, e = st.x.length() / M.max, k = k0 * (1 + 9 * Math.max(0, e - 0.55) ** 2);
    const f = st.x.clone().multiplyScalar(-k).addScaledVector(st.xv, -c * (1 + 1.8 * Math.max(0, e - 0.8))).addScaledVector(st.a, -1); st.xv.addScaledVector(f, h); st.x.addScaledVector(st.xv, h); }
  if (st.x.length() > 1.25 * M.max) { st.x.setLength(1.25 * M.max); st.xv.multiplyScalar(0.5); }
}
const _mT = new THREE.Vector3(), _mH = new THREE.Vector3(), _mS = new THREE.Vector3(), _mL = new THREE.Vector3(1, 0, 0), _mF = new THREE.Vector3(), _mQ = new THREE.Quaternion();
/* CLAQUEMENT : les deux masses graisseuses ne se traversent pas. Leurs parois sont déjà au contact au repos ; quand elles avancent l'une vers l'autre,
   le choc est inélastique (restitution 0,35 — approx, chair molle) : la vitesse vers l'intérieur s'inverse en partie, le reste part en onde dans la chair. */
const FESSE_CHOC = { e: 0.35, jeu: 0.002, source: 'approx' };
/* ÉLASTICITÉ de l'ouverture : l'écart ne suit pas le geste au millimètre, la chair est un ressort amorti (3 Hz, amortissement 0,32 : dépasse d'environ 35 %
   puis revient). En se refermant vite, elle dépasse un peu vers l'intérieur (serrage, jusqu'à 3 mm) : c'est là que les deux masses claquent. */
const OUV_RES = { f: 3.0, z: 0.32, serre: -0.003, source: 'approx (ordre de grandeur des masses molles, voir fesse)' };
/* déplacement voulu dans le monde (m) → déplacement dans le repère de repos du maillage (unités du maillage), à travers la chaîne de skinning de l'os
   (monde = modèle · bindInverse · os · boneInverse · bind · repos) : la chair bouge dans la bonne direction quelle que soit l'orientation des os */
const _mM = new THREE.Matrix4(), _mN = new THREE.Matrix3(), _mU = new THREE.Vector3(), _mV = new THREE.Vector3();
function morphoVersRepos(mesh, bo, xw, out) {
  const sk = mesh.skeleton, i = sk.bones.indexOf(bo); if (i < 0) return out.set(0, 0, 0);
  _mM.copy(mesh.matrixWorld).multiply(mesh.bindMatrixInverse).multiply(bo.matrixWorld).multiply(sk.boneInverses[i]).multiply(mesh.bindMatrix).invert();
  return out.copy(xw).applyMatrix3(_mN.setFromMatrix4(_mM));
}
function morphoTick(dt) {
  const zero = () => { MORPHO.uMus.value[0].set(0, 0, 0, 0); MORPHO.uMus.value[1].set(0, 0, 0, 0); for (const v of MORPHO.uJig.value) v.set(0, 0, 0); MORPHO.uFesS.value.set(0, 0); MORPHO.uOuv.value.w = 0; MORPHO.uOuv2.value.w = 0; };
  if (!MORPHO.on || !(dt > 0) || window.__nomorpho || !MORPHO.mesh || !MORPHO.mesh.skeleton) { if (MORPHO.on) zero(); return; }
  const sk = MORPHO.mesh.skeleton;
  if (!MORPHO.os || MORPHO.os.sk !== sk) MORPHO.os = { sk, hips: sk.getBoneByName('Hips'), lUp: sk.getBoneByName('LeftUpLeg'), rUp: sk.getBoneByName('RightUpLeg'), lB: sk.getBoneByName('LeftButtock'), rB: sk.getBoneByName('RightButtock'), sp: sk.getBoneByName('Spine') };   // os du maillage lui-même (pas les os normalisés)
  const O = MORPHO.os; if (!O.hips) return;
  if (typeof wr !== 'undefined' && wr.items) { const nv = Object.keys(wr.items).length; if (nv !== MORPHO.vet) { MORPHO.vet = nv; try { MORPHO.vetN += morphoVetements(); } catch (e) { console.warn('morpho vêtements', e); } } }
  if (MORPHO.file.length) { const o = MORPHO.file.shift(); try { morphoLierVetement(o); } catch (e) { console.warn('morpho vêtement', o.name, e); } }
  const t0 = performance.now(); dt = Math.min(dt, 0.05);
  const k = morphoVersRepos(MORPHO.mesh, O.hips, _mU.set(0, 1, 0), _mV).length();   // mètres → unités du maillage (échelle réelle de la chaîne de skinning)
  MORPHO.uMk.value = k;
  if (typeof MUSC !== 'undefined' && MUSC.pret) MORPHO_MUS.forEach(([ids, amp], i) => { let s = 0; for (const id of ids) s += MUSC.m[id] ? MUSC.m[id].a : 0; MORPHO.act[i] = Math.max(0, s / ids.length - MORPHO_TONUS) / (1 - MORPHO_TONUS) * amp; });   // mètres
  const A = MORPHO.act; MORPHO.uMus.value[0].set(A[0], A[1], A[2], A[3]); MORPHO.uMus.value[1].set(A[4], A[5], A[6], A[7]);
  const R = MORPHO.r;
  for (const [cle, os, mat, i] of [['ventre', O.hips, MORPHO_MAT.ventre, 0], ['cuisseL', O.lUp, MORPHO_MAT.cuisse, 1], ['cuisseR', O.rUp, MORPHO_MAT.cuisse, 2]]) {
    if (!os) continue; const st = R[cle] || (R[cle] = {}); morphoRessort(st, os, mat, dt);
    const serre = typeof wr !== 'undefined' && wr.on && Object.values(wr.on).some((n) => n && MORPHO_SERRE[i ? 'cuisse' : 'ventre'].test(n));
    if (st.x) MORPHO.uJig.value[i].copy(st.x).multiplyScalar(mat.adipeux / 0.7 * (serre ? MORPHO_COMPRESSION.k : 1));   // mètres, monde ; tenue moulante : chair tenue
  }
  // graisse du fessier : suit le bout de l'os de la fesse (déjà animé par le ressort du muscle, 14) ; « affaissement » = part verticale le long du bassin
  if (O.hips && O.sp) { O.sp.getWorldPosition(_mS); O.hips.getWorldPosition(_mH); _mS.sub(_mH).normalize(); }
  // axe gauche-droite du bassin (vers la gauche d'Aiko = +x du maillage) pour l'ouverture et la collision des deux fesses
  const lat = _mL; if (O.lUp && O.rUp) { O.lUp.getWorldPosition(lat); O.rUp.getWorldPosition(_mH); lat.sub(_mH).normalize(); }
  const serreF = typeof wr !== 'undefined' && wr.on && Object.values(wr.on).some((n) => n && MORPHO_SERRE.ventre.test(n));
  for (const [cle, os, i, ax] of [['fesseL', O.lB, 3, 'x'], ['fesseR', O.rB, 4, 'y']]) {
    if (!os || window.__nofesgras) { MORPHO.uJig.value[i].set(0, 0, 0); MORPHO.uFesS.value[ax] = 0; continue; }
    const ch = os.children.find((x) => x.isBone); _mT.set(0, ch ? ch.position.length() : 0.1, 0); os.localToWorld(_mT);
    const st = R[cle] || (R[cle] = {}), M = MORPHO_MAT.fesse; morphoRessortPoint(st, _mT, M, dt);
  }
  { const w = 2 * Math.PI * OUV_RES.f, h = dt / 4; for (let i = 0; i < 4; i++) { MORPHO.ouvV += (-(w * w) * (MORPHO.ouvX - MORPHO.ouv) - 2 * OUV_RES.z * w * MORPHO.ouvV) * h; MORPHO.ouvX += MORPHO.ouvV * h; }
    if (MORPHO.ouvX < OUV_RES.serre) { MORPHO.ouvX = OUV_RES.serre; MORPHO.ouvV = Math.max(0, MORPHO.ouvV); } }
  const FA = R.fesseL, FB = R.fesseR;
  if (FA && FB && FA.x && FB.x && !window.__nofesgras) {   // rapprochement des deux masses le long de l'axe du bassin (gauche : -lat vers l'intérieur ; droite : +lat)
    const pen = -FA.x.dot(lat) + FB.x.dot(lat) - FESSE_CHOC.jeu - Math.max(0, MORPHO.ouvX) * 2;
    if (pen > 0) { const va = -FA.xv.dot(lat), vb = FB.xv.dot(lat), vr = va + vb;
      FA.x.addScaledVector(lat, pen / 2); FB.x.addScaledVector(lat, -pen / 2);
      if (vr > 0) { const dv = (1 + FESSE_CHOC.e) * vr / 2; FA.xv.addScaledVector(lat, dv); FB.xv.addScaledVector(lat, -dv); _mT.copy(_mS).multiplyScalar(0.25 * vr); FA.xv.add(_mT); FB.xv.add(_mT); if (vr > 0.15) MORPHO.chocs++; } }   // une part de l'énergie remonte dans la chair
  }
  for (const [cle, i, ax] of [['fesseL', 3, 'x'], ['fesseR', 4, 'y']]) { const st = R[cle]; if (!st || !st.x || window.__nofesgras) continue;
    const g = (window.__fesgras ?? 1) * MORPHO_MAT.fesse.adipeux / 0.8 * (serreF ? MORPHO_COMPRESSION.k : 1);
    MORPHO.uJig.value[i].copy(st.x).multiplyScalar(g); MORPHO.uFesS.value[ax] = st.x.dot(_mS) * g; }
  MORPHO.uOuv.value.set(lat.x, lat.y, lat.z, window.__noouv ? 0 : MORPHO.ouvX);
  if (O.hips) { O.hips.getWorldQuaternion(_mQ); _mF.set(0, 0, 1).applyQuaternion(_mQ); MORPHO.uOuv2.value.set(_mF.x, _mF.y, _mF.z, window.__noouv ? 0 : Math.max(0, MORPHO.ouvX) * (window.__ouvfond ?? 1.6)); }
  if (window.__morphoHisto && MORPHO.histo.length < 900) MORPHO.histo.push([+(R.ventre && R.ventre.x ? R.ventre.x.length() * 1000 : 0).toFixed(2), +(R.cuisseL && R.cuisseL.x ? R.cuisseL.x.length() * 1000 : 0).toFixed(2)]);
  MORPHO.ms = performance.now() - t0;
}
function morphoEtat() { const R = MORPHO.r, L = (s) => s && s.x ? +(s.x.length() * 1000).toFixed(2) : 0;
  return { actif: MORPHO.on, vetements: MORPHO.vetN, vetements_en_attente: MORPHO.file.length, gonflement_mm: Object.fromEntries(MORPHO_MUS.map(([ids, amp]) => [ids[0].replace(/_L$/, ids.length > 1 ? '' : '_L'), +(Math.max(0, ids.reduce((s, id) => s + (MUSC.m[id] ? MUSC.m[id].a : 0), 0) / ids.length - MORPHO_TONUS) / (1 - MORPHO_TONUS) * amp * 1000).toFixed(2)])), inertie_mm: { ventre: L(R.ventre), cuisseG: L(R.cuisseL), cuisseD: L(R.cuisseR), fesseG: L(R.fesseL), fesseD: L(R.fesseR) }, ms: +MORPHO.ms.toFixed(3) }; }

