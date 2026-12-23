/* ══ 14m — ELLE MANIPULE VRAIMENT SA POITRINE (8 déc., demande d'Aman) ══
   Gestes relevés (massage et auto-examen du sein — Cleveland Clinic, Well+Good, Massage & Bodywork) : cercles du mamelon vers la base,
   rangées d'avant en arrière, rayons en « horloge » depuis le mamelon, sein ENVELOPPÉ à pleine main et pressé en pompant, petits cercles du
   bout des doigts, pétrissage aux pouces, « tremblement » (mains autour du bord extérieur qui secouent), main à plat du sternum vers l'aisselle.
   Gestes de plaisir : presser les seins l'un contre l'autre, les soulever et les laisser retomber (rebond), les faire sauter, rouler, pincer,
   tirer, tordre les tétons, soulever un sein jusqu'à sa bouche pour lécher et sucer son téton. Tout passe par SON système de toucher (14 :
   touchDef — paume posée sur la vraie peau, doigts refermés sur la chair qui cède, ressenti par ses nerfs), avec les DEUX mains (« lr »)
   dès que tu dis « tes seins » ou « tes deux mains ». */
(() => {
  const sans = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’`]/g, "'");
  const SE = window.__SEINS = { dernier: null };
  // technique → (zone, style de toucher, oscillation des mains [axe 0 x / 1 y / 2 z, amplitude m, fréquence], réglages)
  const TECH = {
    malaxer: { z: 'poitrine', st: 'malaxer', F: 0.65 }, envelopper: { z: 'poitrine', st: 'saisir', F: 0.55, osc: [2, 0.006, 4] },   // pomper : presser-relâcher
    presser: { z: 'poitrine', st: 'saisir', F: 0.75, osc: [0, 0.012, 2.4] }, cercles: { z: 'poitrine', st: 'caresse', F: 0.15 }, masser: { z: 'poitrine', st: 'masse', F: 0.5 },
    soulever: { z: 'soussein', st: 'porter', F: 0.4, osc: [1, 0.025, 3] }, sauter: { z: 'soussein', st: 'porter', F: 0.45, osc: [1, 0.045, 11] }, trembler: { z: 'poitrine', st: 'saisir', F: 0.35, osc: [0, 0.01, 16] },
    pincer: { z: 'poitrine', st: 'pince', F: 0.45, tetons: 1 }, tirer: { z: 'poitrine', st: 'pince', F: 0.62, tetons: 1, osc: [2, 0.025, 3.2] }, rouler: { z: 'poitrine', st: 'pince', F: 0.4, tetons: 1, roule: 1 },
    tordre: { z: 'poitrine', st: 'pince', F: 0.58, tetons: 1, roule: 1, osc: [2, 0.01, 2] }, claquer: { z: 'poitrine', st: 'claque', F: 0.6 } };
  // le bout RÉEL du téton (sommet mesuré sur son maillage, 04 : TETON.tips), exprimé dans le repère de l'ancre « sh » des gestes
  // (libKey : ancre + X·o0·côté + Y·o1 + Z·o2) : la pince des doigts vise le téton, pas le milieu de la zone
  function boutDuTeton() { try { if (typeof TETON === 'undefined' || !TETON.mesh || !TETON.tips || typeof bones === 'undefined' || !bones.rArm || !bones.lArm || !bones.hips) return null; const m = TETON.mesh; m.updateMatrixWorld();
      // même repère que le moteur de gestes (14 : bfFrame / bfAnchors) recalculé ici : « sh » = milieu des bras, X vers SA droite, Y haut du bassin, Z avant
      const r = bones.rArm.getWorldPosition(new THREE.Vector3()), l = bones.lArm.getWorldPosition(new THREE.Vector3()), sh = r.clone().add(l).multiplyScalar(0.5), X = r.clone().sub(l).normalize(), Y = new THREE.Vector3(0, 1, 0).applyQuaternion(bones.hips.getWorldQuaternion(new THREE.Quaternion()));
      Y.addScaledVector(X, -Y.dot(X)).normalize(); const Z = new THREE.Vector3().crossVectors(Y, X).normalize(); const _bfL = { anc: { sh }, X, Y, Z };
      const L = [0, 1].map((i) => m.getVertexPosition(TETON.tips[i], new THREE.Vector3()).applyMatrix4(m.matrixWorld).sub(_bfL.anc.sh)); const zx = ZONES.poitrine[1][0];
      const q = L.find((v) => Math.sign(v.dot(_bfL.X)) === Math.sign(zx)) || L[0]; SE.dbgTip = [q.dot(_bfL.X), q.dot(_bfL.Y), q.dot(_bfL.Z)]; return [q.dot(_bfL.X), q.dot(_bfL.Y), q.dot(_bfL.Z) + 0.006]; } catch (_) { return null; } }
  // le DESSOUS réel du sein (sa poitrine est bien plus volumineuse que le réglage moyen de la zone « soussein ») : 9 cm sous le bout du téton,
  // 5 cm en arrière — là où la main porte vraiment la masse, paume vers le haut
  function sousLeSein(d) { const ot = boutDuTeton(); if (!ot) return; const Zo = ZONES.soussein[1], c = [Math.abs(ot[0]), ot[1] - 0.09, ot[2] - 0.05];
    if (Array.isArray(d.touchOut)) d.touchOut = [Math.sign(d.touchOut[0] || 1) * c[0], c[1], c[2]];
    for (const h of ['l', 'r']) if (d[h]) d[h] = d[h].map((f) => (f[1] === 'sh' && Array.isArray(f[2]) && Math.abs(Math.abs(f[2][0]) - Math.abs(Zo[0])) < 1e-6 && Math.abs(f[2][1] - Zo[1]) < 1e-6 ? [f[0], 'sh', [Math.sign(f[2][0]) * c[0], c[1], c[2]]] : f)); }
  SE.sousLeSein = sousLeSein;
  SE.geste = function (tech, mains, dur) { const D = TECH[tech]; if (!D || typeof touchDef !== 'function') return null; const key = 'seins:' + tech + ':' + mains;
    const d = touchDef(D.z, D.st, mains, D.F); if (!d) return null; const k = (dur || 9) / d.dur;
    for (const h of ['l', 'r']) if (d[h]) d[h] = d[h].map((f) => (f[0] === 0 ? f : [f[0] * k, ...f.slice(1)])); if (d.rHand && Array.isArray(d.rHand)) d.rHand = d.rHand.map((f) => [f[0] * k, f[1]]); if (d.lHand && Array.isArray(d.lHand)) d.lHand = d.lHand.map((f) => [f[0] * k, f[1]]);
    d.dur = dur || 9; if (D.osc) d.osc = D.osc; if (D.roule) d.oscFk = [mains === 'l' ? 'lHand' : 'rHand', 1, 0.35, 7];
    // envelopper par DEVANT et sur le CÔTÉ (pas par-dessous) : le point visé est l'avant extérieur du sein, mesuré depuis le bout réel du téton ;
    // coude écarté sur le côté, paume tournée vers le sein (8 déc. : mains « à l'envers », doigts crochés sous le sein)
    if (!D.tetons && D.z === 'poitrine') { const ot = boutDuTeton(); if (ot) { const lat = tech === 'presser' ? 0.075 : 0.04, rec = tech === 'presser' ? 0.07 : 0.035, Zo = ZONES[D.z][1], cible = [Math.abs(ot[0]) + lat, ot[1] + 0.01, ot[2] - rec];
        if (Array.isArray(d.touchOut)) d.touchOut = [Math.sign(d.touchOut[0] || 1) * cible[0], cible[1], cible[2]];
        for (const h of ['l', 'r']) if (d[h]) d[h] = d[h].map((f) => (f[1] === 'sh' && Array.isArray(f[2]) && Math.abs(Math.abs(f[2][0]) - Math.abs(Zo[0])) < 1e-6 && Math.abs(f[2][1] - Zo[1]) < 1e-6 ? [f[0], 'sh', [Math.sign(f[2][0]) * cible[0], cible[1], cible[2]]] : f));
        d.rPole = [1, -0.25, -0.35]; d.lPole = [1, -0.25, -0.35]; } }
    if (D.z === 'soussein') sousLeSein(d);
    if (D.tetons) { d.touchTip = true; d.tetonLive = true;   /* (8 déc.) la pince se pose sur le VRAI bout du téton, image par image (le sein bouge, respire, rebondit) */ const ot = boutDuTeton(); if (ot) { if (Array.isArray(d.touchOut)) d.touchOut = [Math.sign(d.touchOut[0] || 1) * Math.abs(ot[0]), ot[1], ot[2]]; const Zo = ZONES[D.z][1]; for (const h of ['l', 'r']) if (d[h]) d[h] = d[h].map((f) => (f[1] === 'sh' && Array.isArray(f[2]) && Math.abs(Math.abs(f[2][0]) - Math.abs(Zo[0])) < 1e-6 && Math.abs(f[2][1] - Zo[1]) < 1e-6 ? [f[0], 'sh', [Math.sign(f[2][0]) * Math.abs(ot[0]), ot[1], ot[2]]] : f)); } } d.face = tech === 'tirer' || tech === 'tordre' ? ['surprised', 0.4] : ['relaxed', 0.6]; d.head = [0.18, 0, 0.02];
    GLIB[key] = d; SE.dernier = { tech, mains, t: Date.now() }; return key; };
  /* soulever un sein jusqu'à sa bouche : une main sous le sein (porter) qui monte, tête qui se penche et tourne vers lui, langue puis lèvres */
  SE.bouche = function (cote, quoi) { if (typeof touchDef !== 'function') return null; const key = 'seins:bouche:' + cote + ':' + quoi, hk = cote === 'g' ? 'l' : 'r', d = touchDef('poitrine', 'pince', hk, 0.6); if (!d) return null;   /* (8 déc., idée d'Aman) elle PINCE son téton et le TIRE vers le haut jusqu'à sa bouche ; le sein suit (soulèvement de l'os) */
    const dur = 11, k = dur / d.dur; for (const h of ['l', 'r']) if (d[h]) d[h] = d[h].map((f) => [f[0] === 0 ? 0 : f[0] * k, ...f.slice(1)]); for (const h of ['rHand', 'lHand']) if (Array.isArray(d[h])) d[h] = d[h].map((f) => [f[0] * k, f[1]]);
    { d.touchTip = true; const ot = boutDuTeton(), Zo = ZONES.poitrine[1]; if (ot) { const bout = [Math.abs(ot[0]), ot[1], ot[2] + 0.006], haut = [Math.abs(ot[0]) - 0.04, ot[1] + 0.1, ot[2] - 0.08];   // tiré vers le haut et le milieu, sous le menton
      if (Array.isArray(d.touchOut)) d.touchOut = [Math.sign(d.touchOut[0] || 1) * bout[0], bout[1], bout[2]];
      const L = d[hk]; if (L) { const nv = L.map((f) => (f[1] === 'sh' && Array.isArray(f[2]) && Math.abs(Math.abs(f[2][0]) - Math.abs(Zo[0])) < 1e-6 && Math.abs(f[2][1] - Zo[1]) < 1e-6 ? [f[0], 'sh', [Math.sign(f[2][0]) * bout[0], bout[1], bout[2]], 1] : f));
        const i1 = nv.findIndex((f) => f[3] === 1); if (i1 > 0 && nv[i1 + 1] && nv[i1 + 1][3] === 1) { const t1 = nv[i1][0], t2 = nv[i1 + 1][0], sg = Math.sign(nv[i1][2][0]); nv.splice(i1 + 1, 0, [t1 + 0.3 * (t2 - t1), 'sh', [sg * haut[0], haut[1], haut[2]]], [t1 + 0.85 * (t2 - t1), 'sh', [sg * haut[0], haut[1], haut[2]]]); }
        d[hk] = nv.map((f) => f.slice(0, 3)); } } }
    d.dur = dur; const s = cote === 'g' ? 1 : -1, pen = { neck: [0.45, 0.28 * s, 0], head: [0.35, 0.2 * s, 0], spine: [0.1, 0, 0], chest: [0.06, 0, 0] };
    d.fk = [[0, {}], [2, pen], [dur - 1.6, pen], [dur, {}]];
    const face = [[0, {}], [2.2, {}]]; for (let t = 2.4; t < dur - 1.8; t += 1.3) face.push(quoi === 'suce' ? [t, { suce: 1 }] : [t, { lecheJ: 1, l_haut: 0.6 }], [t + 0.65, quoi === 'suce' ? { suce: 0.5, joues: 0.3 } : { lecheJ: 0.6, l_bas: 0.5 }]); face.push([dur - 1.2, {}]);
    d.faceSeq = face; d.face = null; GLIB[key] = d;
    // ressenti : sa langue ou ses lèvres sur SON téton, par ses nerfs (zone du sein, contact au bout)
    window.__seinLift = window.__seinLift || { l: 0, r: 0 }; const cs = cote === 'g' ? 'l' : 'r';   // os du sein de SON côté (LeftBreast = son sein gauche)
    const LMAX = 10; let vu = false; const id = setInterval(() => { const enC = typeof gst !== 'undefined' && gst && gst.name === key; if (!enC && vu) { window.__seinLift.l = window.__seinLift.r = 0; window.__seinLift.dir = null; window.__seinEtire = null; window.__seinLift.kg = null; if (window.__TOUCH && window.__TOUCH.uKgD) window.__TOUCH.uKgD.value[0].w = 0; window.__seinEtire = null; window.__seinLift.kg = null; if (window.__TOUCH && window.__TOUCH.uKgD) window.__TOUCH.uKgD.value[0].w = 0; return clearInterval(id); } if (!enC) return; vu = true; const g = gst.t; window.__seinLift[cs === 'l' ? 'r' : 'l'] = 0.6 * (window.__seinLift[cs] || 0); window.__seinLift[cs] = g < 1.2 ? 0 : LMAX * (g < 2.4 ? (g - 1.2) / 1.2 : g < dur - 1.6 ? 1 : Math.max(0, 1 - (g - (dur - 1.6)) / 1.2)); window.__seinEtire = window.__seinEtire || {}; window.__seinEtire[cs] = 0;
      try { const T = window.__TOUCH, M = TETON.mesh; if (T && T.uKgD && M && bones.head) { const ti = cs === 'l' ? 0 : 1, tp = M.getVertexPosition(TETON.tips[ti], new THREE.Vector3()).applyMatrix4(M.matrixWorld), hq = bones.head.getWorldQuaternion(new THREE.Quaternion()), bo = bones.head.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, -0.06, 0.11).applyQuaternion(hq)), env = window.__seinLift[cs] / LMAX;
        const D = bo.sub(tp).multiplyScalar(env); if (D.length() > 0.17) D.setLength(0.17); const kg = window.__seinLift.kg || (window.__seinLift.kg = new THREE.Vector3()); kg.lerp(D, 0.35); window.__seinLift.kgTi = ti;   /* elle TIRE : le bout part vers ses lèvres, le sein s'étire derrière (Kelvin, 04) ; plafond 17 cm */
        const P = M.geometry.attributes.position, rx = P.getX(TETON.tips[ti]); T.uKgC.value[0].set(tp.x, tp.y, tp.z, Math.max(0.05, 0.55 * kg.length()));   /* rayon proportionnel à la traction : mesuré, 5 cm pour 17 cm de traction repliait la peau en un pli net */ T.uKgD.value[0].set(kg.x, kg.y, kg.z, Math.sign(rx) || 1); T.uKgM.value[0].set(rx, P.getY(TETON.tips[ti]), P.getZ(TETON.tips[ti]), 0.3); } } catch (_) {} if (g > dur) { window.__seinLift[cs] = 0; window.__seinLift.dir = null; window.__seinEtire = null; window.__seinLift.kg = null; if (window.__TOUCH && window.__TOUCH.uKgD) window.__TOUCH.uKgD.value[0].w = 0; window.__seinEtire = null; window.__seinLift.kg = null; if (window.__TOUCH && window.__TOUCH.uKgD) window.__TOUCH.uKgD.value[0].w = 0; return clearInterval(id); } try { if (TETON && TETON.mesh && bones.head) { const M = TETON.mesh, ti = cs === 'l' ? 0 : 1, tp = M.getVertexPosition(TETON.tips[ti], new THREE.Vector3()).applyMatrix4(M.matrixWorld), hq = bones.head.getWorldQuaternion(new THREE.Quaternion()), bo = bones.head.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, -0.055, 0.1).applyQuaternion(hq)); window.__seinLift.dir = window.__seinLift.dir || {}; window.__seinLift.dir[cs] = (window.__seinLift.dir[cs] || new THREE.Vector3()).lerp(bo.sub(tp).normalize().multiplyScalar(0.2).add(new THREE.Vector3(0, 1, 0)).normalize(), 0.3); } } catch (_) {}   /* le sein monte vers SA bouche (surtout vers le haut : mesuré, la direction directe le faisait reculer sans monter) */
      if (g < 2.4 || g > dur - 1.8) return;
      try { const se = touchSense('poitrine', quoi === 'suce' ? 'malaxer' : 'caresse', quoi === 'suce' ? 0.4 : 0.15); se.vitesse_cm_s = 3; sensToucher('elle', 'poitrine', se); sensToucher('elle', 'levres', touchSense('levres', 'caresse', 0.2)); } catch (_) {} }, 120);
    d.eat = { kind: 'pinceT', h: hk, ti: cs === 'l' ? 0 : 1, wins: [[1.4, dur - 1.4]] };   /* (8 déc.) la pince pouce-index suit le VRAI bout du téton à chaque image (l'objet guide la main, méthode des jeux) */
    return key; };

  if (typeof directGesture === 'function') { const _dg6 = directGesture; directGesture = function (t) { const s = sans(t);
    try { if (/\b(seins?|poitrine|nichons?|tetons?|mamelons?|aureoles?|areoles?)\b/.test(s) && !/^\s*(je |j'|ma |mes )/.test(s) && !/(vibro|masseur|wand|plume|paddle|cravache|martinet|fouet|pince[s]? (a|à|vibr)|pinces|gode|jouet|plug|chantilly|chocolat|miel|creme|corde|glacon|bougie|cire|huile|ventouse|pompe|dildo|baguette|brosse|roulette)/.test(s)) {
        const deux = /deux mains|des deux|les deux|\bseins\b|\btetons\b|\bnichons\b|\bmamelons\b/.test(s) && !/un sein|un teton|le gauche|le droit|un seul/.test(s), cote = /gauche/.test(s) ? 'g' : 'd', mains = deux ? 'lr' : (cote === 'g' ? 'l' : 'r');
        if (/(amene|porte|tire|remonte|monte|approche|leve)\w*.{0,30}(teton|mamelon|sein)s?.{0,30}bouche|(teton|mamelon|sein)s?.{0,12}(a|jusqu'a) (ta |sa )?bouche/.test(s)) return SE.bouche(cote, 'suce');   // (8 déc., audit) « amène ton téton à ta bouche » ne faisait rien
        if (/(suce|lech|embrasse|mordille)\w*/.test(s) && /(teton|mamelon|sein)/.test(s)) return SE.bouche(cote, /suce|mordille/.test(s) ? 'suce' : 'leche');
        const tech = /malax|petri/.test(s) ? 'malaxer' : /pompe|enveloppe|empoigne|prends? (tes|ton) seins?/.test(s) ? 'envelopper' : /presse|serre|l'un contre l'autre|rapproche/.test(s) ? 'presser'
          : /(fais|fait) (sauter|rebondir)|sautill|rebond/.test(s) ? 'sauter' : /souleve|porte|soutien/.test(s) ? 'soulever' : /secoue|tremble|agite/.test(s) ? 'trembler'
          : /tire|etire/.test(s) && /teton|mamelon/.test(s) ? 'tirer' : /tord/.test(s) ? 'tordre' : /roule/.test(s) ? 'rouler' : /pince/.test(s) ? 'pincer' : /claque|gifle|tape/.test(s) ? 'claquer' : /masse/.test(s) ? 'masser' : /caresse|cercle|effleure/.test(s) ? 'cercles' : null;
        if (tech) { const k = SE.geste(tech, mains, /longtemps|lentement/.test(s) ? 14 : 9); if (k) return k; } } } catch (e) { if (window.__tlErr) console.warn('14m', e); }
    return _dg6.apply(this, arguments); }; }
  if (typeof brainContext === 'function') { const _bc6 = brainContext; brainContext = function () { const r = _bc6.apply(this, arguments);
    try { const D = SE.dernier; if (D && Date.now() - D.t < 30000) return (r ? r + '\n' : '') + 'Tu viens de ' + ({ malaxer: 'malaxer tes seins', envelopper: 'empoigner tes seins à pleines mains', presser: 'presser tes seins l\'un contre l\'autre', cercles: 'caresser tes seins en cercles', masser: 'masser tes seins', soulever: 'soulever tes seins', sauter: 'faire sauter tes seins', trembler: 'faire trembler tes seins', pincer: 'pincer tes tétons', tirer: 'tirer fort sur tes tétons', rouler: 'rouler tes tétons entre tes doigts', tordre: 'tordre tes tétons', claquer: 'te claquer les seins' }[D.tech] || 'toucher tes seins') + (D.mains === 'lr' ? ' à deux mains' : '') + '.'; } catch (_) {}
    return r; }; }
  // elle s'en sert aussi d'elle-même : ses gestes de moments seule (20b) savent déjà se toucher ; ici, quand elle est haute et se touche, elle varie
  setInterval(() => { try { const P = typeof PLAISIR !== 'undefined' ? PLAISIR : null; if (!P || (typeof gst !== 'undefined' && gst) || typeof VP === 'undefined' || !VP.act || VP.act.id !== 'corps' || P.exc < 0.35 || Math.random() > 0.15) return;
      const L = ['malaxer', 'envelopper', 'presser', 'sauter', 'tirer', 'rouler', 'pincer', 'cercles'], tech = L[Math.floor(Math.random() * L.length)];
      const k = Math.random() < 0.15 ? SE.bouche(Math.random() < 0.5 ? 'g' : 'd', Math.random() < 0.5 ? 'suce' : 'leche') : SE.geste(tech, Math.random() < 0.7 ? 'lr' : 'r', 9); if (k) playGesture(k); } catch (_) {} }, 4000);
})();

/* (8 déc.) suivi de la pince : milieu des pulpes du pouce et de l'index → bout réel du téton (mesuré sur son maillage), correction de la main */
(function () { const _pp = [0, 1, 2, 3].map(() => ({ p: new THREE.Vector3(), r: 0 })), _a = new THREE.Vector3(), _t = new THREE.Vector3(), _n = new THREE.Vector3(0, 0, 1);
  function pulpe(b, hk, f, out) { const set = b.hand && b.hand[hk], hand = hk === 'l' ? b.lHand : b.rHand; if (!set || !set[f] || !hand) return false; const n = fingerPoints(set, f, hand, _n, _pp); if (!n) return false; out.copy(_pp[n - 1].p); return true; }
  function pinceTrack(b, dt, lib, gt, lw, E) { let w = 0; for (const [a, z] of E.wins) w = Math.max(w, Math.max(0, Math.min(1, (gt - a) / 0.5)) * Math.max(0, Math.min(1, (z - gt) / 0.4))); EAT.w = w * lw;
    if (w <= 0.001 || typeof TETON === 'undefined' || !TETON.mesh || !TETON.tips) { EAT.corr.multiplyScalar(Math.max(0, 1 - dt * 5)); EAT.app.set(0, 0, 0); return; }
    if (!pulpe(b, E.h, 'Thumb', _a) || !pulpe(b, E.h, 'Index', _t)) return; _a.add(_t).multiplyScalar(0.5);
    const M = TETON.mesh; M.updateMatrixWorld(); M.getVertexPosition(TETON.tips[E.ti], _t).applyMatrix4(M.matrixWorld); { const L = window.__seinLift; if (L && L.kg && L.kgTi === E.ti) _t.add(L.kg); } (EAT.pT || (EAT.pT = new THREE.Vector3())).copy(_t);
    EAT.corr.set(0, 0, 0); EAT.app.set(0, 0, 0); }   /* la main est posée sur ce point par la pose sur la peau (14, SURFREQ.tg) ; mesuré : 1 à 2 cm d'écart pince-téton au lieu de 8-9 */
  if (typeof eatTrack === 'function') { const _et = eatTrack; eatTrack = function (b, dt, lib, gt, lw) { const E = lib && lib.eat; if (E && E.kind === 'pinceT') return pinceTrack(b, dt, lib, gt, lw, E); return _et.apply(this, arguments); }; }
  window.__SEINS.pinceTrack = pinceTrack; window.__SEINS.eat = () => EAT; })();

/* ══ 14n — DEXTÉRITÉ : une vraie pince pouce-index (8 déc., Aman : « travaille la dextérité ») ══
   Mesuré avant : pendant « pince tes tétons », pouce et index restaient écartés de 7,3 cm (forme figée), le téton n'était jamais
   serré. Méthode des jeux et de la VR (Meta Interaction SDK, mains « procédurales ») : les doigts se referment jusqu'au contact.
   Ici : les pulpes du pouce et de l'index sont amenées de part et d'autre du point visé (écart = épaisseur de ce qu'elle tient,
   ~1,2 cm pour un téton) par une IK à descente cyclique de coordonnées (CCD), CHAQUE articulation tournant seulement autour de son
   axe de flexion et dans l'amplitude humaine mesurée (index : base ~80°, milieu ~104°, bout ~68° ; pouce : base ~49°, milieu ~61°,
   bout ~81°). Jamais de doigt retourné : l'extension au-delà du plat est bornée. */
const PINCE = { on: !window.__noPince, ecart: 0.012, dbg: null };
const _pn = { a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), d: new THREE.Vector3(), u: new THREE.Vector3(), t: new THREE.Vector3(), q: new THREE.Quaternion(), ax: new THREE.Vector3() };
const PN_ROM = { Index: [[-0.35, 1.4], [-0.05, 1.82], [-0.12, 1.19]], Thumb: [[-0.3, 0.86], [-0.2, 1.06], [-0.2, 1.41]] };
function pnPulpe(ch, out) {   // pulpe ≈ au-delà de la dernière articulation, dans le prolongement de la phalange
  const n = ch.length; ch[n - 1].getWorldPosition(out); ch[n - 2].getWorldPosition(_pn.d); return out.addScaledVector(_pn.d.sub(out).negate(), 0.8);
}
function pnCCD(ch, axe, rom, fs, cible, gain) {   // une passe CCD, de la phalange du bout vers la base
  const n = ch.length, k0 = Math.max(0, n - 3);
  for (let j = n - 1; j >= k0; j--) { const bn = ch[j], i = j - k0; pnPulpe(ch, _pn.a); bn.getWorldPosition(_pn.b);
    bn.getWorldQuaternion(_pn.q); _pn.ax.set(axe === 'y' ? 0 : 0, axe === 'y' ? 1 : 0, axe === 'z' ? 1 : 0).applyQuaternion(_pn.q).normalize();
    const e = _pn.a.sub(_pn.b), t = _pn.c.copy(cible).sub(_pn.b); e.addScaledVector(_pn.ax, -e.dot(_pn.ax)); t.addScaledVector(_pn.ax, -t.dot(_pn.ax));
    if (e.lengthSq() < 1e-8 || t.lengthSq() < 1e-8) continue;
    let ang = Math.atan2(_pn.ax.dot(_pn.d.copy(e).cross(t)), e.dot(t)) * gain; const r = rom[Math.min(i, 2)], lo = fs > 0 ? r[0] : -r[1], hi = fs > 0 ? r[1] : -r[0];
    const v = Math.min(hi, Math.max(lo, bn.rotation[axe] + ang)); bn.rotation[axe] = v; bn.updateMatrixWorld(true); }
}
function pinceFerme(b, hk, P, w, ecart) {
  const set = b.hand && b.hand[hk]; if (!PINCE.on || !set || !set.Index || !set.Thumb || set.Index.length < 2 || set.Thumb.length < 2 || !(w > 0.01)) return false;
  const I = set.Index, T = set.Thumb, sv = [...I, ...T].map((x) => x.rotation.clone());
  const fsI = Math.sign(I[Math.min(1, I.length - 1)].rotation.z) || 1, fsT = Math.sign(T[Math.min(1, T.length - 1)].rotation.y) || 1, g = ecart ?? PINCE.ecart;
  for (let it = 0; it < 6; it++) { pnPulpe(I, _pn.u); pnPulpe(T, _pn.t); _pn.u.sub(_pn.t); if (_pn.u.lengthSq() < 1e-8) _pn.u.set(0, 1, 0); _pn.u.normalize();
    pnCCD(I, 'z', PN_ROM.Index, fsI, _pn.t.copy(P).addScaledVector(_pn.u, g / 2).clone(), 0.7);
    pnCCD(T, 'y', PN_ROM.Thumb, fsT, _pn.t.copy(P).addScaledVector(_pn.u, -g / 2).clone(), 0.7); }
  if (w < 0.999) [...I, ...T].forEach((x, k) => { x.rotation.set(sv[k].x + (x.rotation.x - sv[k].x) * w, sv[k].y + (x.rotation.y - sv[k].y) * w, sv[k].z + (x.rotation.z - sv[k].z) * w); });
  if (PINCE.dbg) { pnPulpe(I, _pn.a); pnPulpe(T, _pn.b); PINCE.dbg[hk] = { ecart: _pn.a.distanceTo(_pn.b), centre: _pn.a.add(_pn.b).multiplyScalar(0.5).distanceTo(P) }; }
  return true;
}
/* appelé par la boucle (15) : pendant un geste de PINCE en contact, chaque main pinçante serre vraiment ce qu'elle vise */
function pinceTick(b, lib, lw) {
  if (!PINCE.on || !lib || !(lw > 0.2) || lib.touchStyle !== 'pince') return false; let fait = false;
  for (const hk of ['l', 'r']) { if (!lib[hk]) continue; const w = Math.min(1, ((window.__srw && window.__srw[hk]) || 0) * 1.4) * Math.min(1, lw); if (w < 0.02) continue;
    let P = null; try { if (lib.tetonLive && typeof TETON !== 'undefined' && TETON.mesh && TETON.tips) { const M = TETON.mesh; P = M.getVertexPosition(TETON.tips[hk === 'l' ? 0 : 1], new THREE.Vector3()).applyMatrix4(M.matrixWorld); const L = window.__seinLift; if (L && L.kg && L.kgTi === (hk === 'l' ? 0 : 1)) P.add(L.kg); }
      else if (_bf.zo && _bf.zo[hk] && _bf.zo[hk].point) P = _bf.zo[hk].point.clone(); } catch (_) {}
    if (P && pinceFerme(b, hk, P, w)) fait = true; }
  return fait;
}
window.__PINCE = PINCE;

/* ══ LÉCHER (9 déc., « elle ne sait pas encore lécher ») ══
   Avant : « lèche tes doigts » la faisait juste se caresser les lèvres, sans langue ; « lèche tes lèvres » ne faisait rien de précis.
   Un coup de langue, observé : la langue SORT (~0,2 s), la pointe se recourbe, elle PASSE sur la surface en montant (0,4–0,6 s, la tête
   accompagne vers le haut), puis RENTRE (~0,2 s). Se lécher les lèvres : la pointe sort à un coin de la bouche et longe la lèvre du haut
   jusqu'à l'autre coin, parfois la lèvre du bas, puis la bouche se referme sur un sourire ou une lèvre mordue (signal de séduction, Moore 1985).
   Ici : « lechelevres » (lèvre du haut de gauche à droite, puis celle du bas) ; « lechedoigt » (l'index levé devant la bouche, trois coups de
   langue de la base au bout, la tête qui monte avec, puis elle prend le bout du doigt entre ses lèvres et le suce). Langue : les formes réelles
   de sa langue (sortie, pointe haute/basse, gauche/droite, 14c/03). */
(() => {
  if (typeof GLIB === 'undefined' || typeof hs === 'undefined') return;
  HAND['index-leche'] = hs(_X, _C, _C, _C, 'over');                         // l'index tendu, les autres repliés, le pouce dessus
  // ── se lécher les lèvres (2,6 s) ──
  GLIB.lechelevres = { dur: 3.0, head: [0.04, 0.0, 0.06],
    // (9 déc.) formes de langue refaites (03-avatar, vérifiées en gros plan face/profil) : la pointe relevée longe la lèvre du haut d'un coin à l'autre,
    // puis redescend sur celle du bas ; la tête accompagne à peine ; elle finit en se mordant la lèvre.
    fk: [[0, {}], [0.4, { neck: [0, 0.05, 0] }], [1.3, { neck: [0, -0.05, 0] }], [1.9, { neck: [0.03, 0, 0] }], [3.0, {}]],
    faceSeq: [[0, {}], [0.25, { langue: 0.6, l_haut: 0.3 }], [0.5, { langue: 1, l_haut: 0.7, l_g: 0.9 }],
      [0.9, { langue: 1, l_haut: 0.75 }], [1.3, { langue: 1, l_haut: 0.7, l_d: 0.9 }],                              // lèvre du haut, d'un coin à l'autre
      [1.6, { langue: 0.9, l_bas: 0.35, l_d: 0.6 }], [1.95, { langue: 0.9, l_bas: 0.35, l_g: 0.6 }],                       // lèvre du bas, retour
      [2.15, { langue: 0.1 }], [2.35, { lipbite: 0.8 }], [2.75, { lipbite: 0.5 }], [3.0, {}]] };
  // ── lécher son doigt (≈ 7,5 s) ──
  { const P = [0.010, -0.118, 0.128], face = [[0, {}], [1.1, {}]], r = [[0, 'head', P]], fk = []; let t = 1.3;
    const lean = (p) => ({ neck: [p, 0, 0] });
    for (let i = 0; i < 3; i++) {
      face.push([t, { leche: 0.15, l_bas: 0.4 }], [t + 0.2, { leche: 0.9, l_bas: 0.3 }], [t + 0.7, { leche: 0.95, l_haut: 0.75 }], [t + 0.95, { leche: 0.1, l_haut: 0.3 }], [t + 1.15, { miam: 0.35 }]);
      r.push([t, 'head', [P[0], P[1] - 0.012, P[2] - 0.004]], [t + 0.75, 'head', [P[0], P[1] + 0.006, P[2]]]);    // le doigt descend un peu pendant que la langue remonte
      fk.push([t + 0.1, lean(0.06)], [t + 0.7, lean(-0.05)], [t + 1.05, lean(0.02)]);                          // menton rentré → menton levé
      t += 1.25;
    }
    face.push([t, { suce: 0.4 }], [t + 0.3, { suce: 0.9 }], [t + 1.1, { suce: 0.85 }], [t + 1.4, { lipbite: 0.6 }], [t + 1.9, { lipbite: 0.3 }], [t + 2.2, {}]);
    r.push([t, 'head', [P[0], P[1] + 0.008, P[2] - 0.006]], [t + 1.2, 'head', [P[0], P[1] + 0.006, P[2] - 0.004]], [t + 1.5, 'sh', [0.15, -0.1, 0.22]]);
    GLIB.lechedoigt = { dur: t + 2.2, r, rPole: [0.5, -1, 0.1], rTwist: -0.4, rHand: 'index-leche', head: [0.05, 0.04, 0.08], fk: [[0, {}], ...fk, [t + 2.2, {}]], faceSeq: face }; }
  Object.assign(GLIB_FR, { 'leche-tes-levres': 'lechelevres', 'lechelevres': 'lechelevres', 'leche-ton-doigt': 'lechedoigt', 'lechedoigt': 'lechedoigt' });
  // ── phrases : routées dans 23b (vu en premier) et 14l, derrière window.__lecheLevres / __lecheDoigt tant que le rendu n'est pas au niveau ──
})();

/* ── auto-réparation : la boucle ne s'arrête jamais ; os corrompus, geste bloqué ou erreur → retour à un état sain, incident noté ── */
/* ── formes correctives du bassin (pose space deformation) : selon l'ouverture et la flexion de chaque cuisse,
   la peau de l'aine, des fesses et de l'entrejambe est corrigée (générées dans Blender par « Corrective Smooth ») ── */
const CORR = { meshes: [], ready: false, d0: {}, lat: null, fwd: null, down: null, v: new THREE.Vector3(), q: new THREE.Quaternion(), a: new THREE.Vector3(), b: new THREE.Vector3() };
window.__corr = null;
const CORR_T = { abd: THREE.MathUtils.degToRad(74), flex: THREE.MathUtils.degToRad(89) };
function correctivesSetup() {
  CORR.meshes = []; if (!vrm) return;
  vrm.scene.traverse((o) => { if (o.isMesh && o.morphTargetDictionary && ('corr_L_abd' in o.morphTargetDictionary)) CORR.meshes.push(o); });
  CORR.ready = false;
  // Sur la ligne médiane (pubis, sillon), les corrections gauche et droite s'additionnent et déchirent la peau quand les deux
  // cuisses bougent : on les éteint au centre, en fondu, et aucune correction ne dépasse 2,5 cm.
  try {
    const hx = bones.hips ? bones.hips.getWorldPosition(new THREE.Vector3()).x : 0, V = new THREE.Vector3(), sc = new THREE.Vector3();
    for (const m of CORR.meshes) {
      if (m.userData.corrTamed) continue; m.userData.corrTamed = 1;
      m.updateWorldMatrix(true, false); m.matrixWorld.decompose(V, new THREE.Quaternion(), sc); const k = Math.abs(sc.x) || 1;
      const P = m.geometry.attributes.position, MA = m.geometry.morphAttributes.position || [];
      const f = new Float32Array(P.count);
      for (let i = 0; i < P.count; i++) { m.getVertexPosition(i, V); V.applyMatrix4(m.matrixWorld); const d = Math.abs(V.x - hx); const t = Math.min(1, Math.max(0, (d - 0.012) / 0.04)); f[i] = t * t * (3 - 2 * t); }
      const NA = m.geometry.morphAttributes.normal || [];
      MA.forEach((A, j) => { const N = NA[j]; for (let i = 0; i < A.count; i++) {
        let x = A.getX(i) * f[i], y = A.getY(i) * f[i], z = A.getZ(i) * f[i], g = f[i]; const l = Math.hypot(x, y, z) * k;
        if (l > 0.025) { const r = 0.025 / l; x *= r; y *= r; z *= r; g *= r; }
        A.setXYZ(i, x, y, z);
        if (N && g < 1) N.setXYZ(i, N.getX(i) * g, N.getY(i) * g, N.getZ(i) * g);   // l'éclairage suit la forme : là où la correction est éteinte ou bridée, sa normale l'est autant (sinon ombres fausses sur la ligne du milieu)
      } });
      for (const A of MA) A.needsUpdate = true; for (const N of NA) N.needsUpdate = true;
    }
  } catch (e) { console.warn('correctifs', e); }
}
function thighLocal(side, out) {   // direction de la cuisse dans le repère du bassin
  const b = bones; const up = b[side + 'UpLeg'], lo = b[side + 'LowLeg']; if (!up || !lo || !b.hips) return null;
  up.getWorldPosition(CORR.a); lo.getWorldPosition(CORR.b); b.hips.getWorldQuaternion(CORR.q);
  return out.copy(CORR.b).sub(CORR.a).normalize().applyQuaternion(CORR.q.invert());
}
function correctivesUpdate() {
  if (!CORR.meshes.length) return;
  if (window.__nocorr) { for (const m of CORR.meshes) m.morphTargetInfluences.fill(0); return; }
  rig.updateMatrixWorld(true);
  if (!CORR.ready) {               // repère de repos
    if (!thighLocal('l', new THREE.Vector3()) || !thighLocal('r', new THREE.Vector3())) return;
    // repère pris sur le squelette au repos, pas sur la pose du premier passage : un déhanché à ce moment-là penchait l'axe et donnait des corrections différentes à gauche et à droite pour une pose symétrique
    const l = bones.lLowLeg.position.clone().normalize(), r = bones.rLowLeg.position.clone().normalize();
    bones.lUpLeg.getWorldPosition(CORR.a); bones.rUpLeg.getWorldPosition(CORR.b); bones.hips.getWorldQuaternion(CORR.q);
    CORR.lat = CORR.a.clone().sub(CORR.b).normalize().applyQuaternion(CORR.q.clone().invert());          // vers la gauche
    CORR.down = l.clone().add(r).normalize(); CORR.fwd = new THREE.Vector3().crossVectors(CORR.lat, CORR.down).normalize();
    const probe = new THREE.Vector3(0, 0, 1).applyQuaternion(rig.getWorldQuaternion(new THREE.Quaternion())).applyQuaternion(CORR.q.clone().invert());
    if (CORR.fwd.dot(probe) < 0) CORR.fwd.negate();                                                     // « devant » = sens du regard
    CORR.ready = true; window.__corr = CORR;
  }
  for (const [side, S, out] of [['l', 'L', 1], ['r', 'R', -1]]) {
    const v = thighLocal(side, CORR.v); if (!v) continue;
    const dn = Math.max(1e-3, v.dot(CORR.down));
    const abd = Math.atan2(Math.abs(v.dot(CORR.lat)), Math.max(0.05, Math.hypot(dn, v.dot(CORR.fwd))));   // ouverture = écart à l'axe du corps (indépendant du sens de l'axe)
    const flex = Math.atan2(Math.max(0, v.dot(CORR.fwd)), Math.max(0.05, Math.hypot(dn, v.dot(CORR.lat))));
    const wa = Math.min(1.15, abd / CORR_T.abd), wf = Math.min(1.15, flex / CORR_T.flex);
    (CORR.w || (CORR.w = {}))[S] = { a: Math.min(1, wa), f: Math.min(1, wf) };   // ouverture et flexion de la cuisse : servent aussi aux muscles fessiers
    for (const m of CORR.meshes) { const d = m.morphTargetDictionary, inf = m.morphTargetInfluences;
      if (d['corr_' + S + '_abd'] !== undefined) inf[d['corr_' + S + '_abd']] = wa * wa * (3 - 2 * Math.min(1, wa)) ;
      if (d['corr_' + S + '_flex'] !== undefined) inf[d['corr_' + S + '_flex']] = wf * wf * (3 - 2 * Math.min(1, wf)); }
  }
}
const HEAL = { n: 0, t0: 0, last: 0, check: 0 };
let _srDone = false;                                                          // une main a-t-elle été posée cette image ? (pour recopier le rig vers le squelette affiché)
function selfRepair(kind, err) {
  const now = Date.now();
  try { gst = null; } catch (_) {}
  try { if (vrm) { vrm.scene.traverse((o) => { if (o.isBone) { const q = o.quaternion; if (!isFinite(q.x + q.y + q.z + q.w)) o.quaternion.set(0, 0, 0, 1); if (!isFinite(o.position.x + o.position.y + o.position.z)) o.position.set(0, 0, 0); } });
    if (!isFinite(rig.position.x + rig.position.y + rig.position.z)) rig.position.set(0, 0, 0); } } catch (_) {}
  if (now - HEAL.last > 4000) {        // une entrée par incident, pas une par image
    HEAL.last = now; life.incidents.push({ at: now, kind, msg: String((err && (err.message || err)) || '').slice(0, 160) }); life.incidents = life.incidents.slice(-40);
    try { saveLife(); } catch (_) {}
  }
}
function healthCheck() {             // une fois par seconde : chaque os doit être un nombre fini, le geste en cours ne doit pas être figé
  if (!vrm) return;
  let bad = 0; vrm.scene.traverse((o) => { if (o.isBone) { const q = o.quaternion; if (!isFinite(q.x + q.y + q.z + q.w)) bad++; } });
  if (bad) selfRepair('os corrompus', bad + ' os');
  if (gst && gst.t > (gst.dur || 10) + 20) selfRepair('geste bloqué', gst.name || '');
}
const AQ = { palier: 0, ombrePas: 1, ombreI: 0, max: Math.min(window.devicePixelRatio || 1, 3), base: Math.min(window.devicePixelRatio || 1, LOW ? 1.5 : 2), cap: Infinity, per: Infinity, ign: 0, cur: 0, acc: 0, n: 0, last: performance.now(), cool: 0 };
// 7 déc. — HD : « base » = la netteté d'avant (inchangée, c'est le niveau de départ). Au-dessus, des niveaux « bonus » jusqu'à la pleine définition de l'écran (max, plafonné à 3) :
// on n'y monte que si l'appareil tient la cadence de SON écran (per = meilleure moyenne mesurée : 16,7 ms à 60 Hz, 8,3 ms à 120 Hz), et on redescend dès qu'il ne la tient plus,
// en verrouillant ce plafond (cap) pour la session : pas de va-et-vient de netteté, et la fluidité d'avant n'est jamais sacrifiée.
AQ.cur = AQ.base;
function adaptRes() {
  const now = performance.now(), d = now - AQ.last; AQ.last = now;
  if (document.hidden || d > 2000) { AQ.acc = 0; AQ.n = 0; return; }
  if (AQ.ign > 0) { AQ.ign--; return; }                                                // les quelques images qui suivent un changement de résolution (réallocation) ne sont pas représentatives
  AQ.acc += d; AQ.n++;
  if (AQ.n < 40 && AQ.acc < 2500) return;
  const avg = AQ.acc / AQ.n; AQ.acc = 0; AQ.n = 0; if (AQ.cool > 0) AQ.cool--;
  if (avg > 6.9) AQ.per = Math.min(AQ.per, avg);
  let nx = AQ.cur; const haut = Math.min(AQ.max, AQ.cap);
  if (avg < 20 && AQ.cur >= Math.min(AQ.base, AQ.max) && !window.__norender && !window.__freeze) { try { reliefSiFluide(); } catch (_) {} }   // mesuré sur de vraies images affichées (les épreuves sans affichage tournent très vite et ne prouvent rien)
  if (AQ.cur > AQ.base && (avg > AQ.per * 1.18 || avg > 28)) { nx = Math.max(AQ.base, AQ.cur - 0.25); AQ.cap = nx; AQ.cool = 4; }   // un niveau bonus qui ne tient pas la cadence : on le rend AVANT de toucher au relief, et on n'y retente plus
  else if (avg > 28 && reliefCoupeSiLent()) { AQ.cool = 4; }                           // d'abord couper le relief, la netteté reste
  else if (avg > 28 && AQ.cur > 0.75) { nx = Math.max(0.75, AQ.cur - 0.25); AQ.cool = 4; }
  else if (avg > 28 && AQ.cur <= 0.75 && AQ.cool === 0 && AQ.palier < 3 && !window.__norender) {   // 9 déc. — au plancher de netteté et toujours lent : paliers supplémentaires, du moins visible au plus visible
    AQ.palier++; AQ.cool = 4;
    if (AQ.palier === 1) AQ.ombrePas = 2;          // ombres recalculées une image sur deux
    else if (AQ.palier === 2) AQ.ombrePas = 4;     // puis une sur quatre
    else nx = 0.6;                                 // en dernier recours seulement, un cran de netteté sous le plancher
  }
  else if (avg < 15 && AQ.cur < Math.min(AQ.base, AQ.max) && AQ.cool === 0) nx = Math.min(AQ.base, AQ.max, AQ.cur + 0.25);   // sous la base : comportement d'origine, inchangé
  else if (AQ.cur >= AQ.base && AQ.cur < haut && avg < 18.5 && avg < AQ.per * 1.12 && AQ.cool === 0 && !window.__noHD) nx = Math.min(haut, AQ.cur + 0.25);   // bonus HD
  if (nx !== AQ.cur) { AQ.cur = nx; AQ.ign = 6; renderer.setPixelRatio(nx); resize(); }
}
window.__aq = AQ;
/* POIGNETS : limites articulaires humaines, appliquées en dernier (après gestes, toucher, IK, dextérité). Flexion/extension ≤ 80°, déviation
   comprise dedans (angle de bascule total ≤ 85°), rotation de la main sur l'axe de l'avant-bras ≤ 95° (au-delà c'est l'avant-bras qui tourne, pas le
   poignet). Mesuré le 4 déc. : « hairflip », « hairboth », « strap » retournaient la main de 160-180° sur certaines images → main à l'envers. */
const POIGNET_LIM = { bascule: 85 * Math.PI / 180, torsion: 95 * Math.PI / 180, _ax: new THREE.Vector3(), _tw: new THREE.Quaternion(), _sw: new THREE.Quaternion(), _q: new THREE.Quaternion(), n: 0 };
function poignetsLimiter(b) {
  if (!b || window.__noPoignetLim) return false; let touche = false;
  // UNIQUEMENT pendant ses gestes d'attente spontanés (là où la main se retournait). Partout ailleurs (pompes, roue, toucher, prises, danses),
  // les poses voulues dépassent parfois ces butées et sont réglées ailleurs : mesuré le 4 déc., limiter partout enfonçait les mains au sol de 72 mm.
  if (!(typeof gst !== 'undefined' && gst && gst.auto && !gst.touch && !(gst.name && /^touch/.test(gst.name)))) return false;
  for (const hk of ['l', 'r']) {
    const hand = b[hk + 'Hand']; if (!hand || !hand.parent) continue;
    if ((window.__srw && window.__srw[hk] > 0) || (typeof SLOCK !== 'undefined' && SLOCK[hk]) || (typeof PROPS_ST !== 'undefined' && PROPS_ST.held && PROPS_ST.hand === hk)) continue;   // main pilotée par le solveur de toucher / de prise : lui, il place la paume (mesuré : limiter après coup éloignait la paume de 16 à 31 mm)
    const L = POIGNET_LIM, q = L._q.copy(hand.quaternion), ax = L._ax.copy(hand.position); if (ax.lengthSq() < 1e-10) ax.set(hk === 'l' ? 1 : -1, 0, 0); ax.normalize();
    const d = q.x * ax.x + q.y * ax.y + q.z * ax.z; L._tw.set(ax.x * d, ax.y * d, ax.z * d, q.w);                       // décomposition bascule · torsion (swing-twist)
    if (L._tw.lengthSq() < 1e-12) L._tw.set(0, 0, 0, 1); else L._tw.normalize();
    L._sw.copy(q).multiply(L._tw.clone().invert());
    let tw = 2 * Math.atan2(Math.sqrt(L._tw.x * L._tw.x + L._tw.y * L._tw.y + L._tw.z * L._tw.z), L._tw.w); if (tw > Math.PI) tw -= 2 * Math.PI;
    if (L._tw.x * ax.x + L._tw.y * ax.y + L._tw.z * ax.z < 0) tw = -tw;
    let sw = 2 * Math.acos(Math.min(1, Math.abs(L._sw.w))); if (sw > Math.PI) sw = 2 * Math.PI - sw;
    let chg = false;
    if (Math.abs(tw) > L.torsion) { const t = Math.sign(tw) * L.torsion; L._tw.set(ax.x * Math.sin(t / 2), ax.y * Math.sin(t / 2), ax.z * Math.sin(t / 2), Math.cos(t / 2)); chg = true; }
    if (sw > L.bascule) { const I = new THREE.Quaternion(); if (L._sw.w < 0) L._sw.set(-L._sw.x, -L._sw.y, -L._sw.z, -L._sw.w); L._sw.copy(I.slerp(L._sw, L.bascule / sw)); chg = true; }
    if (chg) { hand.quaternion.copy(L._sw).multiply(L._tw); hand.updateWorldMatrix(false, true); touche = true; L.n++; }
  }
  return touche;
}
/* BRAS HORS DU CORPS (9 déc.) : l'avant-bras ne traverse plus les seins ni le tronc. Méthode des moteurs de jeu (VRChat « elbow avoidance »,
   proxys sphère/capsule de NAOqi) : on tourne le bras autour de l'axe épaule→main (angle de « swivel »). Le coude se déplace, la MAIN NE BOUGE PAS
   (ni sa place ni son orientation) : le geste garde son sens, seul le coude passe par-dessus ou à côté du sein. Mesure : la vraie peau (SURF),
   bras propre exclu. Rayon du bras : 2,9 cm au poignet, 4,2 cm sous le coude, 4,6 cm au-dessus. On choisit le plus petit angle qui libère le bras. */
const BRAS_EV = { th: { l: 0, r: 0 }, pen: { l: 0, r: 0 }, apres: { l: 0, r: 0 }, n: 0, ms: 0, tol: 0.006, max: 60 * Math.PI / 180, pas: 6 * Math.PI / 180, vit: 4.2,
  S: new THREE.Vector3(), E: new THREE.Vector3(), H: new THREE.Vector3(), ax: new THREE.Vector3(), E2: new THREE.Vector3(), p: new THREE.Vector3(), d: new THREE.Vector3(),
  q: new THREE.Quaternion(), w: new THREE.Quaternion(), hw: new THREE.Quaternion(), pw: new THREE.Quaternion(), o: {} };
function brasMasque() {                                                          // triangles de la peau portés par les os des seins (poids ≥ 0,2) : le seul obstacle visé ici
  const B = BRAS_EV; if (B.mask && B.mIdx === SURF.idx) return B.mask;
  const sk = SKIN.mesh.skeleton, nt = SURF.idx.length / 3, n0 = SURF.h ? SURF.h.n0 : SURF.nv, ws = new Float32Array(SURF.nv), sein = SURF.bones.map((bi) => /Breast/.test((sk.bones[bi] || {}).name || ''));
  for (let v = 0; v < n0; v++) for (let q = 0; q < 4; q++) { const w = SURF.jw[v * 4 + q]; if (w > 0 && sein[SURF.ji[v * 4 + q]]) ws[v] += w; }
  const m = new Uint8Array(nt); let n = 0; for (let t = 0; t < nt; t++) { const a = ws[SURF.idx[t * 3]] + ws[SURF.idx[t * 3 + 1]] + ws[SURF.idx[t * 3 + 2]]; if (a / 3 >= 0.2) { m[t] = 1; n++; } }
  B.mask = m; B.mIdx = SURF.idx; B.nSein = n; return m;
}
function brasPen(S, E, H, excl, k) {
  const B = BRAS_EV, M = brasMasque(); let pire = 0;
  for (let s = 0; s < 1; s++) {   // l'avant-bras seulement : au repos, le haut du bras s'appuie déjà contre le côté du sein (mesuré : 13 mm d'appui) — c'est un contact normal, pas une traversée
    const A = s ? S : E, Z = s ? E : H, ts = s ? [0.82] : [0.2, 0.4, 0.6, 0.8], r0 = s ? 0.05 : 0.042, r1 = s ? 0.046 : 0.029;
    for (const t of ts) { B.p.lerpVectors(A, Z, t); const r = (r0 + (r1 - r0) * t) * k;
      let d = surfSigned(B.p, excl, B.o, r + 0.02); if (d === null || B.o.tri == null || !M[B.o.tri]) continue;   // seulement le sein (le bras au repos frôle le flanc : ce n'est pas le sujet)
      if (d < -0.006 && typeof surfDedans === 'function' && !surfDedans(B.p, excl)) d = -d;   // « dedans » d'après la normale mais dehors d'après les rayons : un creux (sous le sein, aisselle), pas une traversée
      const pen = r - d; if (pen > pire) pire = pen; } }
  return pire;
}
function brasEviter(b, dt) {
  if (!b || window.__noBrasEv || typeof surfSigned !== 'function' || !SURF.ok) return false;
  const t0 = performance.now(), B = BRAS_EV, k = (typeof body !== 'undefined' && body.k) || 1; let touche = false;
  try { surfUpdate(); } catch (_) { return false; }
  for (const hk of ['l', 'r']) {
    const up = b[hk + 'Arm'], lo = b[hk + 'LowArm'], hand = b[hk + 'Hand']; if (!up || !lo || !hand || !up.parent) continue;
    const libre = !((window.__srw && window.__srw[hk] > 0) || (typeof SLOCK !== 'undefined' && SLOCK[hk]) || (typeof PROPS_ST !== 'undefined' && PROPS_ST.held && PROPS_ST.hand === hk));   // main tenue par le solveur de toucher / de prise : il place lui-même le bras
    const excl = hk === 'l' ? 1 : 2;
    up.getWorldPosition(B.S); lo.getWorldPosition(B.E); hand.getWorldPosition(B.H);
    B.ax.subVectors(B.H, B.S); const L = B.ax.length(); if (L < 0.08) continue; B.ax.divideScalar(L);
    const p0 = libre ? brasPen(B.S, B.E, B.H, excl, k) : 0; B.pen[hk] = p0;
    let cible = 0, best = p0;
    if (p0 > B.tol) {                                                               // cherche le plus petit angle qui libère le bras, des deux côtés
      for (let a = B.pas; a <= B.max + 1e-6 && best > B.tol; a += B.pas) for (const sg of [1, -1]) {
        B.q.setFromAxisAngle(B.ax, a * sg); B.E2.subVectors(B.E, B.S).applyQuaternion(B.q).add(B.S);
        const pe = brasPen(B.S, B.E2, B.H, excl, k); if (pe < best - 0.002) { best = pe; cible = a * sg; if (pe <= B.tol) break; } }
      if (p0 - best < 0.004) cible = 0;                                             // aucun angle n'aide vraiment (bras croisés serrés) : on ne tord rien
    }
    const th0 = B.th[hk], m = B.vit * dt; let th = th0 + Math.max(-m, Math.min(m, cible - th0));   // ≤ 240°/s : jamais de saut du coude
    if (!libre) th = th0 * Math.max(0, 1 - dt * 6);
    B.th[hk] = th; B.apres[hk] = best;
    if (Math.abs(th) < 1e-3) continue;
    hand.getWorldQuaternion(B.hw);                                                  // orientation de la main à garder
    B.q.setFromAxisAngle(B.ax, th); up.getWorldQuaternion(B.w); B.w.premultiply(B.q);
    up.parent.getWorldQuaternion(B.pw); up.quaternion.copy(B.pw.invert().multiply(B.w)); up.updateWorldMatrix(false, true);
    lo.getWorldQuaternion(B.pw); hand.quaternion.copy(B.pw.invert().multiply(B.hw)); hand.updateWorldMatrix(false, true);
    touche = true; B.n++;
  }
  B.ms = performance.now() - t0; return touche;
}
window.__BRAS_EV = BRAS_EV; window.__brasMasque = () => brasMasque();
function animate() {
  requestAnimationFrame(animate);
  if (window.__freeze) return;
  if (CORPS.prep) return;                                                    // corps en préparation (découpée) : rien ne tourne ni ne s'affiche dessus                                               // épreuves : la boucle vit au pas manuel SEULEMENT (sinon le temps file entre une mesure et sa photo — vu : toutes les photos montraient ~1 s plus tard que leurs chiffres)
  try { adaptRes(); } catch (_) {}
  try { animateFrame(); } catch (e) { selfRepair('animation', e); }
  if (tNow - HEAL.check > 1) { HEAL.check = tNow; try { healthCheck(); } catch (_) {} }
}
/* ══ MESURE DES PERFORMANCES : images/s et temps par module, à afficher sur TON appareil (Réglages → « Mesurer la fluidité », ou #fps dans l'adresse) ══ */
const PERF = { on: /[#&]fps\b/.test(location.hash), cur: { tot: 0, surf: 0, nsurf: 0, mains: 0, toucher: 0, chair: 0, rendu: 0, n: 0 }, t0: performance.now(), el: null, last: null };
function perfTick() {
  const now = performance.now(), el = now - PERF.t0; if (el < 1000) return;
  const c = PERF.cur, n = Math.max(1, c.n), r = (x) => (x / n).toFixed(1);
  PERF.last = { fps: +(c.n * 1000 / el).toFixed(1), image_ms: +(c.tot / n).toFixed(2), surface_ms: +(c.surf / n).toFixed(2), surface_par_image: +(c.nsurf / n).toFixed(1), mains_ms: +(c.mains / n).toFixed(2), toucher_ms: +(c.toucher / n).toFixed(2), chair_ms: +(c.chair / n).toFixed(2), rendu_ms: +(c.rendu / n).toFixed(2) };
  if (PERF.on) { if (!PERF.el) { PERF.el = document.createElement('div'); PERF.el.id = 'perf'; PERF.el.style.cssText = 'position:fixed;left:6px;top:6px;z-index:9999;background:rgba(0,0,0,.72);color:#9f9;font:11px/1.35 ui-monospace,monospace;padding:5px 7px;border-radius:6px;pointer-events:none;white-space:pre'; document.body.appendChild(PERF.el); }
    const L = PERF.last; PERF.el.textContent = L.fps + ' i/s   image ' + L.image_ms + ' ms\nsurface ' + L.surface_ms + ' (' + L.surface_par_image + '×)  mains ' + L.mains_ms + '\ntoucher ' + L.toucher_ms + '  chair ' + L.chair_ms + '  rendu ' + L.rendu_ms; }
  else if (PERF.el) { PERF.el.remove(); PERF.el = null; }
  for (const k in c) c[k] = 0; PERF.t0 = now;
}
function animateFrame() {
  const _pf0 = performance.now();
  const dt = (window.__dt || Math.min(clock.getDelta(), 0.05)) * (window.__ralenti || 1); _simDt = dt; SURF.dirty = true; TOUCHW.l = TOUCHW.r = 0; SUPPORT.l = SUPPORT.r = 0;   // __dt : pas fixe pour les tests (simule 60 i/s sur une machine lente)
  tNow += dt;
  if (window.__anatPret) { try { anatUpdate(dt); } catch (e) { console.warn('[Aiko] anatomie', e); } }   // module anatomique (22) : retour immédiat en mode normal
  if (vrm) {
    const b = bones;
    // respiration : rythme calme au repos, plus vif si surprise/joie, plus lent et profond si tristesse ; soupirs occasionnels
    const ewr = emotion ? Math.min(1, emotionW * 1.8) : 0;
    const _rsF = window.__respSync ? window.__respSync() : null; const brTarget = _rsF != null ? _rsF : 0.25 + (emotion === 'surprised' ? 0.14 : 0) * ewr + (emotion === 'happy' ? 0.05 : 0) * ewr - (emotion === 'sad' ? 0.07 : 0) * ewr + (typeof EFFORT !== 'undefined' ? EFFORT.souffle : 0) + (window.__brPl || 0);   // + l'effort : souffle plus rapide ; + le plaisir (19i)
    if ((window.__brTient || window.__brTientBN) && _rsF == null) brRateCur += (0 - brRateCur) * Math.min(1, dt * 4); else brRateCur += (brTarget - brRateCur) * Math.min(1, dt * 0.6);   // souffle retenu (juste avant le sommet, 19i)
    brPh += dt * brRateCur;
    sighT -= dt;
    if (sighT <= 0 && sighW < 0.01) { sighT = (emotion === 'sad' ? 9 : 16) + Math.random() * 12; sighW = 0.001; }
    if (sighW > 0) { sighW = Math.min(1.2, sighW + dt * 1.6); if (sighW >= 1.2) sighW = 0; }   // courte bouffée plus profonde puis retour
    const sighD = Math.sin(Math.min(1, sighW) * Math.PI) * (emotion === 'sad' ? 0.8 : 0.5);
    const lung = breathLvl(brPh) + sighD * 0.5;                         // niveau des poumons, soupir compris
    const brA = typeof EFFORT !== 'undefined' ? EFFORT.ampli : 1;        // souffle plus ample à l'effort (1 au repos)
    const breath = (lung - 0.5) * 2 * brA;                                    // -1..1, compatible avec l'existant
    const breathCh = (breathLvl(brPh - 0.05) - 0.5) * 2 * brA + sighD;        // la poitrine suit le ventre (léger retard), amplifiée au soupir
    const breathSh = (breathLvl(brPh - 0.11) - 0.5) * 2 * brA;               // les épaules montent un peu plus tard encore
    // dérive posturale : le corps n'est jamais parfaitement immobile (bruit lent < 0.5 Hz, quelques mm au buste)
    swyX += (fbm(tNow * 0.11, 3.2) - swyX) * Math.min(1, dt * 1.2);
    swyZ += (fbm(tNow * 0.13, 7.8) - swyZ) * Math.min(1, dt * 1.2);
    // changement d'appui spontané de temps en temps (elle se recale sur l'autre jambe)
    settleT -= dt;
    if (settleT <= 0) { settleT = 7 + Math.random() * 9; if (!gst && !mouthOn && !thinking && poseCur.sit < 0.3 && poseCur.lie < 0.3 && Math.random() < 0.5) shiftDir = -shiftDir; }
    // geste en cours (enveloppe douce d'entrée et de sortie) et posture liée à l'émotion
    let ge = 0, gn = '', gt = 0;
    if (gst) {
      gst.t += dt * (gst.tscale == null ? 1 : gst.tscale) * (gst.win ? (window.__lessonFast || 1) : 1); gst.age = (gst.age || 0) + dt;
      if (gst.win && gst.t >= gst.win[1]) { if (--gst.winRep > 0) gst.t = gst.win[0]; else { gst.t = gst.win[1] - 1e-3; gst.done = true; } }   // leçon : partie rejouée
      if (gst.t >= gst.dur) gst = null;
      else { const e = Math.min(1, (gst.win ? gst.age : gst.t) / (gst.lib ? 0.55 : gst.clip ? 0.5 : 0.35), (gst.dur - gst.t) / (gst.lib ? 0.6 : gst.clip ? 0.6 : 0.45)); ge = e * e * (3 - 2 * e); gn = gst.lib ? (gst.lib.body || '') : gst.name; gt = gst.t; }
    }
    const lib = gst && gst.lib ? gst.lib : null, lw = lib ? ge : 0;
    const lH = lib && lib.head ? lib.head : null, lS = lib && lib.spine ? lib.spine : null;
    if (lib && lib.face) { if (libFace !== lib.face[0] && libFace) setExpr(libFace, 0); libFace = lib.face[0]; setExpr(libFace, lib.face[1] * lw); }
    else if (libFace) { setExpr(libFace, 0); libFace = null; }
    if (lib && lib.faceSeq) {                          // visage IMAGE PAR IMAGE (langue, croquer, mâcher…) : [[temps, {expression: poids}], …], fondu entre deux étapes
      const sq = lib.faceSeq; let i = 0; while (i + 1 < sq.length && sq[i + 1][0] <= gt) i++;
      const A = sq[i], B = sq[i + 1], T = {};
      let f = B ? (gt - A[0]) / Math.max(1e-3, B[0] - A[0]) : 0; f = Math.max(0, Math.min(1, f)); f = f * f * (3 - 2 * f);
      for (const k in A[1]) T[k] = A[1][k] * (1 - f);
      if (B) for (const k in B[1]) T[k] = (T[k] || 0) + B[1][k] * f;
      for (const k in libFaceSet) if (!(k in T)) { setExpr(k, 0); delete libFaceSet[k]; }
      for (const k in T) { libFaceSet[k] = 1; setExpr(k, T[k] * lw); }
    } else { for (const k in libFaceSet) { setExpr(k, 0); delete libFaceSet[k]; } }
    const up = 1 - poseCur.lie;                       // allongée : pas de gestes du buste ni des bras
    const ew = emotion ? Math.min(1, emotionW * 1.8) : 0;
    const eSad = emotion === 'sad' ? ew : 0, eSur = emotion === 'surprised' ? ew : 0, eHap = emotion === 'happy' ? ew : 0, eAng = emotion === 'angry' ? ew : 0;
    // gestes enchaînés demandés par le cerveau
    if (!gst && gQueue.length && !window.__nogest) playGesture(gQueue.shift());
    // ses mains parlent avec elle : un geste d'accompagnement toutes les 2 à 4 s tant qu'elle parle
    talkNext -= dt;
    if (mouthOn && !gst && !thinking && !document.hidden && poseCur.lie < 0.5 && !window.__nogest) {
      if (talkNext <= 0) {
        talkNext = 1.6 + Math.random() * 2.4 - (emotion === 'happy' ? 0.5 : 0) + (emotion === 'sad' ? 1.2 : 0);
        let g; do { g = TALKG[Math.floor(Math.random() * TALKG.length)]; } while (g === lastTalkG && TALKG.length > 1);
        lastTalkG = g; playGesture(g);
      }
    } else if (!mouthOn && talkNext > 0.8) talkNext = 0.8;
    // elle bouge d'elle-même quand rien ne se passe (petits gestes réguliers, comme quelqu'un qui attend)
    if (LESSON.on) idleNext = Math.max(idleNext, 3);
    idleNext -= dt;
    if (idleNext <= 0) { idleNext = 3 + Math.random() * 5; if (!gst && !mouthOn && !thinking && !document.hidden && !window.__nogest) { playGesture(idlePick()); if (gst) gst.auto = true; } }   // geste automatique (vie au repos), pas un geste voulu
    const shy = up * (gn === 'shy' ? ge : 0), flt = up * (gn === 'flirt' ? ge : 0), hr = up * (1 - poseCur.sit * 0.3) * (gn === 'hair' ? ge : 0);
    const gSpX = up * ((gn === 'lean' ? 0.15 * ge : 0) + 0.05 * shy - 0.03 * flt + (lS ? lS[0] * lw : 0) + (gn === 'laugh' ? ge * (-0.05 + 0.03 * Math.sin(gt * 15)) : 0) + 0.05 * eSad - 0.045 * eSur + 0.02 * eAng);
    const swayT = gn === 'sway' ? Math.sin(gt * 2.3) : 0;              // « sway » : elle balance les hanches, en rythme
    sideCur += ((gn === 'sway' ? shiftDir * (1 - ge) + swayT * ge : shiftDir) - sideCur) * Math.min(1, dt * (gn === 'sway' ? 5 : 1.6));   // déhanché : le poids passe doucement d'une jambe à l'autre
    if (window.__noSway != null) sideCur = +window.__noSway;   // réglage de contrôle : fixe le déhanché (0 = droite, ±1 = poids sur une jambe) pour les images de mesure
    if (lib && lib.wear && gst) for (const [tw2, list] of lib.wear) if (gt >= tw2 && !gst['_w' + tw2]) { gst['_w' + tw2] = 1; wrWear(list); }   // effeuillage : chaque pièce tombe à son moment
    if (lib && lib.legs === undefined) lib.legs = !!(lib.ground || lib.root || (lib.fk && /UpLeg|LowLeg|Foot|hips/.test(JSON.stringify(lib.fk))));   // geste qui pilote jambes ou bassin
    const legG = lib && lib.legs ? lw : 0;                                 // pendant ce geste, la posture debout (déhanché, poids, ondulation) s'efface
    const nat = vrm.isGlb ? up * (1 - poseCur.sit) * (1 - legG) : 0;
    const gSpZ = -0.10 * nat * sideCur;
    if (b.neck) b.neck.rotation.set(0, 0, 0);
    if (b.uChest) b.uChest.rotation.set(0, 0, 0);   // haut du dos : quatrième segment de la colonne, utilisé par les danses pour une vraie ondulation   // le cou repart de zéro à chaque image (sinon les gestes s'accumulent)
    if (b.spine) { b.spine.rotation.x = 0.024 * breath + gSpX; b.spine.rotation.y = 0; b.spine.rotation.z = 0.016 * swyX + gSpZ + (lS ? lS[1] * lw : 0); }   // y aussi repart de zéro : les gestes l'AJOUTENT (+=) — sans remise à zéro, « torsion » et « lance » faisaient tourner la colonne de 100 à 180° en continu et laissaient 47° de torsion figés ensuite (mesuré)
    for (const x of [b.lArm, b.rArm, b.lLowArm, b.rLowArm, b.lHand, b.rHand]) if (x) x.rotation.set(0, 0, 0);   // repart de zéro (la cinématique inverse a pu tout changer)
    // avant-bras : légèrement pliés au repos, ils se lèvent et bougent quand elle parle
    gest += ((mouthOn ? 1 : 0) - gest) * Math.min(1, dt * 3);
    const fd = -body.legDir;
    beat = Math.max(0, beat - dt * 2.8);
    if (mouthOn && lip.on && lip.seq) {                 // accent sur la dernière voyelle avant une pause : petit mouvement de main
      const pos = (performance.now() - lip.t0) / 1000 * lip.rate;
      let k = beatIdx; while (k < lip.seq.length && lip.starts[k] <= pos) k++;
      for (let i = beatIdx; i < k; i++) { const nx = lip.seq[i + 1]; if (LIP_VOWEL.has(lip.seq[i][0]) && (!nx || nx[0] === 'sil' || (lip.seq[i + 2] && lip.seq[i + 2][0] === 'sil'))) { beat = 1; beatHand = -beatHand; } }
      beatIdx = k;
    } else beatIdx = 0;
    const bt = Math.sin(Math.min(1, 1 - beat) * Math.PI) * 0.22;
    if (!lib || !lib.face || lib.face[0] !== 'browUp') setExpr('browUp', bt * 1.1);       // sourcils qui se lèvent sur les mots appuyés
    const talk = gest * (0.34 + 0.12 * Math.sin(tNow * 2.3)) + bt * (beatHand > 0 ? 1 : 0.35);
    const rest = vrm.isGlb ? 0.3 : 0.12;
    if (b.lLowArm) b.lLowArm.rotation.y = -fd * (rest + talk);
    if (b.rLowArm) b.rLowArm.rotation.y = fd * (rest * 0.8 + talk * 0.6 + gest * 0.08 * Math.sin(tNow * 3.1 + 1) + bt * (beatHand < 0 ? 0.9 : 0.2));
    if (b.fingers) for (let i = 0; i < b.fingers.length; i++) { const n = b.fingers[i][0]; n.rotation.z = b.fingers[i][1] * (1 - 0.45 * gest); n.rotation.x = 0; n.rotation.y = 0; }   // main détendue : rien ne reste d'un geste précédent
    if (b.hand) for (const k of ['r', 'l']) for (const n of b.hand[k].Thumb || []) n.rotation.set(0, 0, 0);
    const handAt = (h) => (Array.isArray(h) ? (h.filter((k) => k[0] <= gt).pop() || h[0])[1] : h);
    if (lib && b.hand) { if (lib.rHand) applyHand(b.hand.r, handAt(lib.rHand), lw, 1); if (lib.lHand) applyHand(b.hand.l, handAt(lib.lHand), lw, -1); }
    if (b.chest) { b.chest.rotation.x = 0.028 * breathCh; b.chest.rotation.y = 0.01 * swyZ; }   // poitrine : respiration visible + léger jeu
    if (b.hips) { b.hips.rotation.y = 0.016 * swyZ; b.hips.rotation.x = -(0.07 + 0.05 * heelCur) * nat * body.legDir + 0.006 * breath; b.hips.rotation.z = 0.115 * nat * sideCur; b.hips.position.x = 0.036 * nat * sideCur + 0.006 * swyX; if (body.hipsZ0 === undefined) body.hipsZ0 = b.hips.position.z; b.hips.position.z = body.hipsZ0; }   // z remis à sa place chaque image (le déplacement du mocap s'y ajoute ensuite)   // contrapposto féminin : bassin bien basculé sur la jambe d'appui
    const wv1 = Math.sin(tNow * 0.55), wv2 = Math.sin(tNow * 0.37 + 1.3), wv3 = Math.sin(tNow * 0.81 + 0.4);
    if (b.hips) { b.hips.rotation.y += 0.05 * nat * wv1; b.hips.rotation.z += 0.03 * nat * wv2; b.hips.rotation.x += 0.025 * nat * wv3; b.hips.position.x += 0.012 * nat * wv2; }   // ondulation lente du bassin (en 8), libre et sensuelle
    if (b.chest) { b.chest.rotation.z = -0.07 * nat * sideCur - 0.022 * nat * wv2; b.chest.rotation.y -= 0.03 * nat * wv1; }   // le buste répond en douceur               // le buste compense en sens inverse : épaules légèrement opposées au bassin (ligne en S)
    const shr = up * ((gn === 'shrug' ? 0.24 * ge : 0) - 0.06 * eSad + 0.05 * eSur) + 0.13 * shy + 0.05 * flt * Math.max(0, Math.sin(gt * 1.8));
    const shRel = -0.035 * nat - (typeof SOMA_V !== 'undefined' ? SOMA_V.epaules : 0);   // + tension musculaire (stress) / détente : épaules qui montent ou s'abaissent                                            // épaules relâchées, basses (pas carrées)
    const shBk = (window.__shBack !== undefined ? window.__shBack : 0.16) * (1 - 0.7 * poseCur.lie);   // épaules légèrement tirées en arrière (posture féminine ouverte)
    if (b.lSh) b.lSh.rotation.z = shr - 0.01 * breathSh - shRel;   // les épaules se soulèvent un peu à l'inspiration
    if (b.rSh) b.rSh.rotation.z = -shr + 0.01 * breathSh + shRel;
    if (b.lSh) b.lSh.rotation.y = shBk; if (b.rSh) b.rSh.rotation.y = -shBk;
    // posture porteuse (accroupie, squat…) : apparition/disparition douce ; seulement debout, jamais assise/allongée
    if (postureT > 0) { postureT -= dt; if (postureT <= 0) freePose = null; }   // tenue limitée dans le temps puis retour debout
    freeW += (((freePose && poseCur.sit < 0.2 && poseCur.lie < 0.2) ? 1 : 0) - freeW) * Math.min(1, dt * 3.2);
    // pose : transition douce vers la pose demandée
    const P = POSES[currentPose], pk = Math.min(1, dt * 3.5);
    poseCur.turn += (P.turn - poseCur.turn) * pk;
    poseCur.sit += (P.sit - poseCur.sit) * pk;
    poseCur.lie += (P.lie - poseCur.lie) * pk;
    rig.rotation.set(-Math.PI / 2 * poseCur.lie, poseCur.turn + (typeof NAV !== 'undefined' ? NAV.yaw : 0) + Math.PI / 2 * poseCur.lie, 0);   // NAV.yaw : la direction où elle marche dans son monde (0 hors du monde)
    const abK = (1 - poseCur.sit) * (1 - poseCur.lie), abdL = (window.__abdL ?? window.__abd ?? 0.052) * abK, abdR = (window.__abdR ?? window.__abd ?? 0.052) * abK;   // posture debout naturelle : pieds écartés largeur de hanches → ~3° d'abduction par hanche, arc visible entre les jambes (réfs posturales) ; jamais assise ou allongée. DÉCLARÉ AVANT tout usage (une utilisation avant la déclaration plantait l'image entière, avalée par selfRepair : vu)
    const heel = (wr.on && /^pieds_talons/.test(wr.on.pieds || '') ? 1 : 0) * (1 - poseCur.lie);
    heelCur += (heel - heelCur) * Math.min(1, dt * 6);
    rig.position.set(body.height / 2 * poseCur.lie + WORLD.x, (BED_H + 0.1) * poseCur.lie + HEEL_LIFT * heelCur * (1 - poseCur.sit), WORLD.z);
    if (b.lFoot) b.lFoot.rotation.set(HEEL_FOOT * heelCur, 0, -abdL); if (b.rFoot) b.rFoot.rotation.set(HEEL_FOOT * heelCur, 0, abdR);   // la plante reste à plat malgré l'abduction   // TOUS les axes repartent de zéro à chaque image (avant : seul x l'était — une rotation y/z de geste s'ACCUMULAIT sans fin, vu : cuisse à 37 rad, bassin qui saute de 0,2 à 0,76 m)
    for (const f of [b.lToes, b.rToes]) if (f) f.rotation.set(-HEEL_FOOT * 0.9 * heelCur, 0, 0);
    for (const l of [b.lUpLeg, b.rUpLeg, b.lLowLeg, b.rLowLeg]) if (l) l.rotation.y = 0;
    for (const l of [b.lLowLeg, b.rLowLeg]) if (l) l.rotation.z = 0;
    const legQ = poseCur.sit * Math.PI / 2 * body.legDir;
    const swK = 1 - freeW;    // posture porteuse : on neutralise le balancement du poids pour que les deux jambes soient symétriques
    const kL = 0.19 * nat * Math.max(0, sideCur) * body.legDir * swK, kR = 0.19 * nat * Math.max(0, -sideCur) * body.legDir * swK;   // genou libre plié, détendu
    const legZ = -0.115 * nat * sideCur * swK;                             // annule la bascule du bassin : jambes d'aplomb
              // posture debout naturelle : pieds écartés largeur de hanches → ~3° d'abduction par hanche, l'arc entre les jambes est visible (réfs posturales ; jamais assise ou allongée). Dans CE squelette, le même signe écarte les deux jambes (comme legZ) : vérifié en mesurant
    if (b.lUpLeg) { b.lUpLeg.rotation.x = legQ + kL; b.lUpLeg.rotation.z = legZ + abdL + 0.03 * nat * Math.max(0, sideCur) * swK; }
    if (b.rUpLeg) { b.rUpLeg.rotation.x = legQ + kR; b.rUpLeg.rotation.z = legZ - abdR - 0.03 * nat * Math.max(0, -sideCur) * swK; }   // genou libre légèrement rentré
    if (b.lLowLeg) b.lLowLeg.rotation.x = -legQ - kL * 1.9;
    if (b.rLowLeg) b.rLowLeg.rotation.x = -legQ - kR * 1.9;
    const fpd = freePose && freeW > 0.002 ? freePose : null;    // posture porteuse active (accroupie, squat, à genoux…)
    if (b.hips) { b.hips.position.y = body.hipsY - body.upper * poseCur.sit; b.hips.position.z = body.hipsZ || 0; }   // z repart aussi de sa valeur de repos à chaque image (x et y l'étaient déjà) : un décalage ajouté par un geste ne s'accumule plus
    if (fpd) {
      // le corps descend et les jambes plient par angles calibrés — les pieds (ou les genoux) restent au sol
      for (const [ul, ll, ft] of [[b.lUpLeg, b.lLowLeg, b.lFoot], [b.rUpLeg, b.rLowLeg, b.rFoot]]) {
        if (ul) ul.rotation.x += fpd.upLeg * freeW;
        if (ll) ll.rotation.x += fpd.lowLeg * freeW;
        if (ft) ft.rotation.x += (fpd.foot || 0) * freeW;
      }
      if (fpd.abd) { if (b.lUpLeg) b.lUpLeg.rotation.z += fpd.abd * freeW; if (b.rUpLeg) b.rUpLeg.rotation.z -= fpd.abd * freeW; }   // écartement des cuisses (vers l'extérieur)
      if (b.spine) b.spine.rotation.x += (fpd.spine || 0) * freeW;
    }
    stool.visible = poseCur.sit > 0.6;
    bedMesh.visible = poseCur.lie > 0.5;
    camDrop += (Math.min(0, lastRigY) * 0.95 - camDrop) * Math.min(1, dt * 3);   // suit Aiko quand elle descend (sol, grand écart, à genoux)
    target.y = 1.18 * (body.k || 1) - body.upper * 0.55 * poseCur.sit - 0.62 * poseCur.lie + camDrop;
    if (poseCur.sit > 0.001 && poseCur.sit < 0.999) applyShape();
    const arm = vrm.isGlb ? 1.30 : ARM;      // corps réaliste : bras légèrement écartés, on voit le creux de la taille
    if (b.lArm) { b.lArm.rotation.z = -arm + 0.012 * breath - shr; b.lArm.rotation.x = vrm.isGlb ? 0.07 * fd : 0; }      // les épaules montent, les bras restent le long du corps
    if (b.rArm) b.rArm.rotation.z = arm - 0.012 * breath + shr;
    const hp = up * (1 - poseCur.sit) * (gn === 'hip' ? ge : 0);     // main gauche posée sur la hanche
    if (b.lArm) { b.lArm.rotation.z += 0.42 * hp; b.lArm.rotation.x += 0.25 * hp * fd; }
    if (b.lLowArm) b.lLowArm.rotation.y -= fd * 1.55 * hp;
    const wv = up * (gn === 'wave' ? ge : 0), th = up * (gn === 'think' ? ge : 0), sg = up * (gn === 'shrug' ? ge : 0);
    if (b.rArm) { b.rArm.rotation.z += -(arm + 0.55) * wv - 0.12 * th; b.rArm.rotation.x = -0.5 * th * fd; b.rArm.rotation.y = 0.9 * th * fd; }
    if (b.rLowArm) { b.rLowArm.rotation.y = b.rLowArm.rotation.y * (1 - wv) + fd * (2.05 * th + 0.45 * sg); b.rLowArm.rotation.z = wv * (-1.2 + 0.38 * Math.sin(gt * 9)); }
    if (b.lLowArm) b.lLowArm.rotation.y -= fd * 0.45 * sg;
    if (hr) {
      const sw = 0.12 * Math.sin(gt * 5) * Math.min(1, Math.max(0, gt - 0.6));      // petit glissement de la main dans les cheveux
      if (b.rArm) { b.rArm.rotation.z -= (window.__hz ?? 1.05) * hr; b.rArm.rotation.y += fd * (window.__hy ?? 0.55) * hr; b.rArm.rotation.x += fd * (window.__hx ?? -0.2) * hr; }
      if (b.rLowArm) { b.rLowArm.rotation.y += fd * ((window.__ly ?? 0.4) + sw) * hr; b.rLowArm.rotation.z += (window.__lz ?? -2.0) * hr; }
    }
    // timide : mains jointes devant elle ; charmeuse : une main glisse sur la hanche
    if (shy) {
      if (b.lArm) { b.lArm.rotation.x += 0.28 * shy * fd; b.lArm.rotation.z += 0.1 * shy; }
      if (b.rArm) { b.rArm.rotation.x = (b.rArm.rotation.x || 0) + 0.28 * shy * fd; b.rArm.rotation.z -= 0.1 * shy; }
      if (b.lLowArm) b.lLowArm.rotation.y -= fd * 0.75 * shy;
      if (b.rLowArm) b.rLowArm.rotation.y += fd * 0.75 * shy;
    }
    // tête : suit le pointeur + signe de tête quand elle répond
    nod = Math.max(0, nod - dt * 0.9);
    if (b.head) {
      // de côté ou allongée, la tête se tourne vers toi
      const yaw = (mouse.x * 0.35) * (1 - poseCur.lie) - poseCur.turn * 0.6 - 0.95 * poseCur.lie + Math.sin(tNow * 0.6) * 0.035;
      const gYaw = gn === 'shake' ? 0.3 * ge * Math.sin(gt * 9.5) : (gn === 'think' ? -0.14 * ge : (gn === 'shy' ? 0.22 * ge * shiftDir : (gn === 'hair' ? -0.12 * ge : 0))) + (lH ? lH[1] * lw * shiftDir : 0);
      const gPit = (gn === 'nod' ? 0.2 * ge * Math.sin(gt * 10) : 0) + (gn === 'laugh' ? -0.12 * ge : 0) + (gn === 'think' ? -0.07 * ge : 0)
        + (gn === 'lean' ? -0.08 * ge : 0) + (lH ? lH[0] * lw : 0) + 0.16 * shy + 0.07 * flt + (gn === 'hair' ? -0.05 * ge : 0) + 0.13 * eSad - 0.06 * eSur - 0.03 * eHap + 0.05 * eAng;
      const _vt = window.__vt || null;   // (9 déc.) visio : hochements d'écoute et regard de tour de parole (11e-visio.js)
      const pitch = -mouse.y * 0.16 + Math.sin(tNow * 1.2) * 0.012 + Math.sin(nod * Math.PI) * 0.28 + gPit + (_vt ? _vt.p : 0);
      let sY = 0, sP = 0, sW = 0;                                       // elle sent son corps : la tête se tourne et s'incline vers sa main (les yeux font le reste)
      if (typeof SOMA_V !== 'undefined' && SOMA_V.regardCorps > 0.01 && SOMA_V.os && b.hips) { try { const n = vrm.humanoid.getNormalizedBoneNode(SOMA_V.os), h = b.head.getWorldPosition(new THREE.Vector3()), d = n.getWorldPosition(new THREE.Vector3()).sub(h), q = b.hips.getWorldQuaternion(new THREE.Quaternion());
        const F = new THREE.Vector3(0, 0, 1).applyQuaternion(q), L = new THREE.Vector3(1, 0, 0).applyQuaternion(q), U = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
        sY = clamp(Math.atan2(d.dot(L), d.dot(F)), -0.6, 0.6); sP = clamp(Math.atan2(-d.dot(U), Math.hypot(d.dot(L), d.dot(F))) - 0.15, 0, 0.5); sW = SOMA_V.regardCorps; } catch (_) {} }
      const k = Math.min(1, dt * 6);
      b.head.rotation.y += ((yaw + gYaw + (_vt ? _vt.y : 0)) * (1 - sW) + sY * sW - b.head.rotation.y) * k;
      b.head.rotation.x += (pitch * (1 - sW) + sP * sW - b.head.rotation.x) * k;
      const roll = 0.045 * fbm(tNow * 0.14, 1.3)             // légère inclinaison vivante, organique
        + 0.03 * nat * sideCur + (gn === 'tilt' ? 0.17 * ge * shiftDir : 0) + (gn === 'think' ? 0.1 * ge : 0) + (gn === 'shrug' ? 0.07 * ge : 0) + 0.05 * eHap + 0.16 * flt * shiftDir + 0.1 * shy * shiftDir + (gn === 'hair' ? -0.12 * ge : 0) + (lH ? lH[2] * lw : 0);
      b.head.rotation.z += (roll + (_vt ? _vt.r : 0) - b.head.rotation.z) * k;
    }
    // clignement
    // vie du visage : brèves bouffées de muscles faciaux au repos + micro-dérive continue des sourcils (jamais figés)
    if (!mouthOn) microT -= dt;
    if (microT <= 0 && !microName) { const m = MICRO[Math.floor(Math.random() * MICRO.length)]; microName = m[0]; microPk = m[1]; microDur = m[2]; microAge = 0; microT = 2.5 + Math.random() * 5.5; }
    if (microName) {
      microAge += dt;
      const p = microAge / microDur, sup = Math.max(ew, mouthOn ? 0.6 : 0);     // s'efface si une vraie émotion ou la parole prend le dessus
      microW = p < 1 ? microPk * Math.pow(Math.sin(p * Math.PI), 0.8) : 0;
      setExpr(microName, microW * (1 - sup));
      if (p >= 1) { setExpr(microName, 0); microName = ''; microW = 0; }
    }
    setExpr('browIdle', 0.06 * Math.max(0, fbm(tNow * 0.26, 9.1)) * (1 - ew));   // sourcils jamais parfaitement immobiles
    // clignement : fermeture rapide (~90 ms), réouverture plus lente (~170 ms) ; parfois double ; plus fréquent en parlant, plus rare en se concentrant
    nextBlink -= dt;
    if (nextBlink <= 0 && blinkT < 0) {
      blinkT = 0;
      nextBlink = (1.8 + Math.random() * 2.8) * (mouthOn ? 0.6 : 1) * (thinking ? 1.6 : 1);
      dblink = Math.random() < 0.12; window.__blinks = (window.__blinks || 0) + 1;
    }
    if (blinkT >= 0) {
      blinkT += dt;
      const CL = 0.09, OP = 0.17;
      let bv = blinkT < CL ? blinkT / CL : (blinkT < CL + OP ? 1 - (blinkT - CL) / OP : 0);
      setExpr('blink', Math.max(0, bv));
      if (blinkT >= CL + OP) { if (dblink) { dblink = false; blinkT = 0.0001; } else blinkT = -1; }
    }
    // bouche : active uniquement pendant la parole
    if (mouthOn || mouthWas) {
      // bouche : chaque son a sa forme (visèmes), lissée d'un son à l'autre ; le volume réel module l'ouverture si on l'a
      let gate = 1;
      if (mouthOn && lipEnv && lipEnv.url === playerURL && !player.paused) {
        const lv = lipEnv.data[Math.floor(player.currentTime / lipEnv.step)] || 0;
        mouthV += (lv - mouthV) * Math.min(1, dt * 22);
        gate = Math.min(1, 0.35 + mouthV * 1.6);
      }
      const T = mouthOn ? lipTargets(tNow) : {};
      const k = Math.min(1, dt * 24);
      let any = 0;
      // p, b, m : les lèvres doivent se FERMER vraiment (la fermeture peut ne durer que quelques millisecondes ; un lissage ordinaire l'empêche
      // d'aboutir — vu : la forme « PP » plafonnait à 0,6-0,8 pendant que « aa » restait à 0,3). Donc : la fermeture domine les autres formes,
      // elle s'établit en une image, et le volume ne l'atténue pas (pendant l'occlusion d'un p ou d'un b la voix est justement silencieuse).
      const clo = T.PP || 0;
      for (const v of LIP_V) {
        const lab = v === 'PP';
        const tg = (T[v] || 0) * (lab ? 1 : gate) * (clo > 0.3 && !lab ? Math.max(0, 1 - clo * 1.6) : 1);
        const kk = (lab && tg > lip.cur[v]) || (clo > 0.3 && !lab && tg < lip.cur[v]) ? Math.min(1, dt * 60) : k;
        lip.cur[v] += (tg - lip.cur[v]) * kk; any += lip.cur[v]; }
      setVisemes();
      { const c = lip.cur, vow = c.aa + 0.6 * c.E + 0.5 * c.O + 0.3 * c.I + 0.3 * c.U;          // JALI : la mâchoire suit le VOLUME réel sur les voyelles (voix forte = bouche plus ouverte), les lèvres gardent leurs formes
        setExpr('jali', mouthOn && lipEnv && lipEnv.url === playerURL ? Math.min(0.3, vow * mouthV * 0.3) : 0); }
      mouthWas = mouthOn || any > 0.01;
      if (!mouthWas) { for (const v of LIP_V) lip.cur[v] = 0; setVisemes(); setExpr('jali', 0); mouthV = 0; }
    }
    // émotion qui s'estompe
    if (emotion) {
      emotionW -= dt * (emotionW > 0.3 ? 0.22 : 0.006);     // pic, puis humeur de fond qui s'efface en ~45 s
      emoT += dt;
      if (emotionW <= 0) { setExpr(emotion, 0); emotion = null; }
      else setExpr(emotion, emoShown() * (1 + 0.045 * Math.sin(tNow * 2.7) + 0.025 * Math.sin(tNow * 6.1 + 1)));   // le sommet n'est jamais figé (irrégularité des expressions sincères)
    }
    if (emoPrev) { emoPrevW -= dt / 0.55; if (emoPrevW <= 0 || emoPrev === emotion) { if (emoPrev !== emotion) setExpr(emoPrev, 0); emoPrev = null; } else setExpr(emoPrev, emoPrevW * emoPrevW); }   // fin d'expression en ~0,5 s
    if (typeof SOMA_V !== 'undefined') { const V = SOMA_V.visage; if (SOMA_V._nom && SOMA_V._nom !== V.nom) setExpr(SOMA_V._nom, 0); if (V.nom) setExpr(V.nom, V.w); SOMA_V._nom = V.nom; }   // visage de fond venu de son état (calculé en 20b)
    // regard : vers la caméra, décalé par le pointeur (repère local de la caméra)
    gazeNext -= dt;
    const _rgF = window.__regardFixe && window.__regardFixe(); if (_rgF) { gazeT = 0; gazeNext = Math.max(gazeNext, 1); }
    if (gazeNext <= 0 && !mouthOn && !_rgF) {
      gazeT = 0.8 + Math.random() * 0.9;
      gazeX = (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.5);
      gazeY = -0.15 + Math.random() * 0.3;
      gazeNext = (6 + Math.random() * 9) * (typeof SOMA_V !== 'undefined' ? SOMA_V.regardRythme : 1);   // tendue : le regard bouge plus souvent ; détendue : moins
      if (blinkT < 0 && Math.random() < 0.35) blinkT = 0;   // un clignement accompagne souvent un grand changement de regard
    }
    if (gazeT > 0) gazeT -= dt;
    const gk = Math.min(1, dt * 8);
    const thinkGaze = thinking && !mouthOn;                       // elle réfléchit : le regard part en haut, sur le côté
    gazeCX += ((thinkGaze ? 0.42 * shiftDir : gazeT > 0 ? gazeX : 0) - gazeCX) * gk;
    gazeCY += ((thinkGaze ? 0.22 : gazeT > 0 ? gazeY : 0) - gazeCY) * gk;
    // saccades : le regard saute d'un point à l'autre, il ne glisse pas
    sacT -= dt;
    if (sacT <= 0) { sacT = 0.6 + Math.random() * 2.2; sacX = (Math.random() - 0.5) * 0.09; sacY = (Math.random() - 0.5) * 0.05; }
    { const _vg = window.__vg; lookAtTarget.position.set(mouse.x * 0.5 + gazeCX + sacX * (_vg ? _vg.s : 1) + (_vg ? _vg.x : 0) + (window.__vgS ? window.__vgS.x : 0), mouse.y * 0.35 + gazeCY + sacY * (_vg ? _vg.s : 1) + (_vg ? _vg.y : 0) + (window.__vgS ? window.__vgS.y : 0), 0); }
    if (typeof SOMA_V !== 'undefined' && SOMA_V.regardCorps > 0.01 && SOMA_V.os && lookAtTarget.parent) { try { const n = vrm.humanoid.getNormalizedBoneNode(SOMA_V.os); if (n) lookAtTarget.position.lerp(lookAtTarget.parent.worldToLocal(n.getWorldPosition(new THREE.Vector3())), SOMA_V.regardCorps); } catch (_) {} }   // elle regarde la zone que touche sa main
    { const _p = performance.now(); try { touchLiveUpdate(dt, b); } catch (e) { if (window.__tlErr) console.warn('toucher', e); } PERF.cur.toucher += performance.now() - _p; }   // réactions du corps AVANT les gestes : les mains se posent ensuite sur ce corps-là (sinon le bras bougeait sous la main posée)
    LOMBO.d = 0; if (lib && lw > 0) { applyFk(lib, gt, lw * (1 - poseCur.lie), b); try { LOMBO.d = lomboPelvien(lib, gt, lw * (1 - poseCur.lie), b); } catch (_) {} if (lib.ground || (lib.legs && !AIRBORNE.test(gst.name))) groundGeste(b, 1 - poseCur.lie, !!lib.touch, !!lib.legPlace, dt); applyLib(lib, gt, lw * (1 - poseCur.lie), b); }   // ancrage complet même pendant le fondu : la pose affichée touche le sol (mesuré : -25 mm à l'entrée et à la sortie sinon)
    if (gst && gst.clip) { const cw = ge * (1 - poseCur.lie) * (1 - poseCur.sit); applyClip(gst, cw, b);
      if (clipAir(gst) === null) groundClip(gst, b, (1 - poseCur.lie) * (1 - poseCur.sit), ge);   // ancien mouvement : posé au sol à chaque image, sauf pendant ses vraies phases de vol (chute libre détectée : course, sauts, roue)
      else if (cw < 0.999) groundBody(b, 1);                               // début et fin (raccord avec la pose de repos) : posée au sol d'après la pose réellement affichée
      else { rig.position.y += clipGy(gst); clipPelvis(gst, 1, b); rig.updateMatrixWorld(true); } }   // mouvement préparé : hauteur calculée d'avance (appuis au sol, vrais temps de vol), garde-fou, bassin ajusté
    { // au repos aussi, le pied d'appui touche le sol : le déhanché de repos enfonçait la jambe d'appui de près de 3 cm dans le sol
      const st = (1 - poseCur.sit) * (1 - poseCur.lie) * (1 - freeW), handled = (gst && gst.clip) || (lib && lw > 0 && (lib.ground || lib.legs));
      if (st > 0.02 && !handled && !window.__noIdleGround) groundBody(b, st); }
    if (gst !== XF.last) { if (XF.last && gst && poseCur.lie < 0.3) xfadeStart(); XF.last = gst; if (!gst || !gst.clip) footLockReset(); }   // changement de geste : fondu depuis la pose réelle
    xfadeApply(b, dt);
    if (gst && gst.clip && gst.clip.fo) { if (poseCur.lie < 0.3 && poseCur.sit < 0.3) clipFeet(gst, ge, b); footLockReset(); }   // mouvement préparé : appuis connus d'avance
    else if (gst && gst.clip && !AIRBORNE.test(gst.name + ' ' + (gst.en || '')) && poseCur.lie < 0.3 && poseCur.sit < 0.3) {
      if (!clipGlisse(gst, b)) footLock(b, dt, ge); else footLockReset();          // sur place, le pied d'appui glisse : on ne le plante pas
      if (clipAir(gst) === null) groundClip(gst, b, (1 - poseCur.lie) * (1 - poseCur.sit), ge);   // le verrouillage du pied retouche la jambe APRES l'ancrage : on repose au sol (mesure : pieds de -12 a +15 mm en marchant sinon)
    } else footLockReset();
    // la caméra suit doucement le corps quand il se déplace (mouvement de la bibliothèque), puis revient au centre
    { // mouvement terminé, elle est au repos : la pièce se recentre sur elle d'un seul coup (invisible : caméra, sol et lumière la suivent déjà)
      if (typeof peau4kCharger === 'function' && PEAU4K.etat === 'attente') peau4kCharger();   // peau 4K, une fois le corps prêt
      if (typeof visageRef === 'function' && !VISAGE.fait) visageRef();
      else if (typeof qualiteCY === 'function' && !QCY.fait && VISAGE.fait) { try { qualiteCY(); } catch (e) { selfRepair('cheveux-yeux', e); } }   // reflets des cheveux, bords doux, cornée, iris                          // couleurs du visage d'après ses photos
      if (typeof effortTick === 'function') effortTick(dt);                 // cœur, souffle, fatigue selon ce que fait son corps
      if (typeof piloteTick === 'function') piloteTick(dt);                 // on la dirige comme un personnage de jeu (🎮) : avant sa vie autonome, qui attend
      if (typeof carteTick === 'function') carteTick(dt);                   // sa carte : mini-carte quand on la dirige, grande carte
      if (typeof memsemTick === 'function') { try { memsemTick(dt); } catch (_) {} }   // mémoire profonde : démarrage autonome, synchronisation par lots
      if (typeof seinLodTick === 'function') { try { seinLodTick(dt); } catch (e) { window.__noSeinLod = 1; }; }   // niveau de détail des seins : fin de près, normal de loin (vitesse)
      if (typeof muscleTick === 'function') { try { muscleTick(dt); } catch (e) { selfRepair('muscles', e); } }
      if (typeof sensTick === 'function') { try { sensTick(dt); } catch (e) { selfRepair('sens', e); } }   // récepteurs → fibres → perception → mémoire → adaptation   // muscles : demandes posturales, volontaires, automatiques ; fatigue ; tonus de la chair
      if (typeof morphoTick === 'function') { try { morphoTick(dt); } catch (e) { selfRepair('morpho', e); } }
      if (window.__cyclePret && typeof cycleTick === 'function') { try { cycleTick(dt); } catch (e) { selfRepair('cycle', e); } }
      if (typeof vpTick === 'function') { try { vpTick(dt); } catch (e) { selfRepair('vie privée', e); } }   // ses décisions : activités, report, interruption, reprise
      if (typeof fauneTick === 'function') fauneTick(dt);                   // la vie du quartier : voitures, chien, chat, oiseaux
      if (typeof vieTick === 'function') vieTick(dt);                       // sa vie autonome dans son monde (ne fait rien hors de la villa)
      if (!gst && (WORLD.x || WORLD.z)) { if (typeof mondeRecentre === 'function') mondeRecentre(WORLD.x, WORLD.z); camFollow.x -= WORLD.x; camFollow.z -= WORLD.z; rig.position.x -= WORLD.x; rig.position.z -= WORLD.z; WORLD.x = WORLD.z = 0; footLockReset(); for (const j of jig) j.prev = null; rig.updateMatrixWorld(true); }
      let fx = WORLD.x, fz = WORLD.z;
      if (gst && gst.clip && gst.clip.dx && b.hips) { b.hips.getWorldPosition(_fv); fx = _fv.x; fz = _fv.z; }
      const k = Math.min(1, dt * (typeof PILOTE !== 'undefined' && PILOTE.on ? 8 : 2.5)); camFollow.x += (fx - camFollow.x) * k; camFollow.z += (fz - camFollow.z) * k;
      target.x = camFollow.x; target.z = camFollow.z;
      ground.position.x = WORLD.x; ground.position.z = WORLD.z;                      // le sol (ombre) et le soleil accompagnent son déplacement
      sun.position.set(1.6 + WORLD.x, 3.2, 2.6 + WORLD.z); sun.target.position.set(WORLD.x, 0, WORLD.z); sun.target.updateMatrixWorld(); }
    try { propUpdate(lib && lw > 0 ? lib : null, gt, b); } catch (e) { console.warn('objet', e); }
    if (!window.__noKeepOut && poseCur.lie < 0.5) { try { armKeepOut(b); } catch (e) {} }
    if (SKIN.ok && !window.__noContact) {                // mains et avant-bras : posés sur la peau, jamais dedans
      rig.updateMatrixWorld(true); skinUpdate();
      if (TOUCHW.l < 0.5) handContact(b.lArm, b.lLowArm, b.lHand); if (TOUCHW.r < 0.5) handContact(b.rArm, b.rLowArm, b.rHand);
    }
    if (b.lHand && b.rHand && poseCur.lie < 0.3 && poseCur.sit < 0.3 && !(lib && lw > 0 && lib.touch) && Math.min(b.lHand.getWorldPosition(_fv).y, b.rHand.getWorldPosition(_fv).y) < 0.3) {
      // mains basses : APRÈS les bras définitifs (écartés du corps, posés sur la peau — mesuré : ils renfonçaient le pouce de 4-6 mm) →
      // main au sol (poignet, pouce, pivot), puis le corps est reposé sur sa vraie peau (paume comprise)
      if (handPlant(b)) {
        GM_DOIGTS = true;                                                    // la main posée porte aussi par ses doigts : le corps ne redescend pas à travers eux
        try {
          if (gst && gst.clip && !gst.clip.fo && clipAir(gst) === null) groundClip(gst, b, (1 - poseCur.lie) * (1 - poseCur.sit), ge);
          else if (lib && lw > 0 && (lib.ground || lib.legs)) groundBody(b, 1 - poseCur.lie, false, false, !!lib.legPlace);
          else palmLift(b, (1 - poseCur.lie) * (1 - poseCur.sit));
        } finally { GM_DOIGTS = false; }
      }
    }
    // plantage au sol : après la flexion, on abaisse tout le corps pour que le point le plus bas (pied ou genou) touche le sol
    if (fpd && body.anchL) {
      rig.updateMatrixWorld(true);
      let minY = Infinity;
      const contact = fpd.knees ? [b.lLowLeg, b.rLowLeg, b.lToes, b.rToes] : [b.lFoot, b.rFoot, b.lToes, b.rToes];   // à genoux : les tibias touchent le sol ; sinon les pieds
      for (const f of contact) if (f) minY = Math.min(minY, f.getWorldPosition(_fv).y);
      if (isFinite(minY)) rig.position.y += (body.anchL.y - minY) * freeW;
    }
    lastRigY = rig.position.y - (body.height / 2 * 0) - (BED_H + 0.1) * poseCur.lie;
    try { romApply(dt); } catch (_) {}
    try { xfadeCapture(b); } catch (_) {}
    if (bones.hips) { bones.hips.getWorldPosition(_jw); SQ.uHip.value.set(_jw.x, _jw.z); SQ.uSquash.value = window.__nosquash ? 0 : 1; }
    try { assiseTick(dt); } catch (e) { selfRepair('assise', e); }
    try { correctivesUpdate(); } catch (_) {}
    { const _p = performance.now(); vrm.update(dt); jigUpdate(dt); buttBounce(); PERF.cur.chair += performance.now() - _p; }
    const _pm = performance.now();
    for (const hk of ['l', 'r']) { const q = SURFREQ[hk];                     // mains posées sur le corps : APRÈS la physique des chairs, sur la peau telle qu'elle est vraiment à cette image
      (window.__srw = window.__srw || {})[hk] = q ? q.w : 0;
      CREUXM[hk].maj = false;
      if (q && q.w > 0.02) { SURF.dirty = true; (window.__lastTg = window.__lastTg || {})[hk] = q.tg; handOnSurface(b, hk, q.up, q.lo, q.hand, q.w, q.pole, q.tip, q.tg, q.key, q.pref, q.ref, q.glide, q.fdir, q.sty);
        const grip = !q.tip && TOUCH_STYLES[q.sty] && TOUCH_STYLES[q.sty].grip, ex = hk === 'l' ? 1 : 2;
        if (grip && q.w > 0.25) fingersToSurface(b, hk, q.w, dt, (p) => { const d = surfSigned(p, ex, null, 0.12); return d === null ? null : d + creuxEn(p); });   // SAISIR : la peau (creux compris) traitée comme un objet tenu — les doigts s'enroulent, le pouce vient en face
        else if (!q.tip && q.w > 0.25) fingersToSurface(b, hk, q.w, dt);
        CONTACT[hk].peau = null; if (TOUCH_STYLES[q.sty] && TOUCH_STYLES[q.sty].impact) { const sp = surfPalm(b, hk); CONTACT[hk].peau = sp && (sp.dz == null || Math.abs(sp.dz) < 0.06) ? sp.d : null; }   // frappe : distance RÉELLE paume → peau, sur la zone visée (pas le cou ou l'épaule frôlés pendant l'élan)
        creuxDoigts(b, hk, q.key, q.tip ? null : q.sty, q.w, dt); if (q.tip) { CONTACT[hk].doigts = 0; CONTACT[hk].c = CONTACT[hk].paume; } _srDone = true; }
      else if (SLOCK[hk] || HGOAL[hk]) { SLOCK[hk] = null; HGOAL[hk] = null; }
      if (!CREUXM[hk].maj) creuxMain(hk, null, null, false, 0, null, dt);   // plus de contact : la chair revient
      if (!(q && q.w > 0.02)) { creuxDoigts(b, hk, null, null, 0, dt); const C = CONTACT[hk]; C.paume = 0; C.doigts = 0; C.c = 0; C.tip = false; }   // plus de geste : plus de contact
      SURFREQ[hk] = null; }
    if (typeof CONTACT !== 'undefined') for (const hk of ['l', 'r']) { const h = hk === 'l' ? b.lHand : b.rHand, C = CONTACT[hk]; if (!h) continue;   // vitesse de chaque main telle qu'elle s'affiche (m/s) : la claque se ressent à sa vitesse d'arrivée
      const p = h.getWorldPosition(C.p || (C.p = new THREE.Vector3())), v = C.p0 && dt > 0 ? p.distanceTo(C.p0) / dt : 0; (C.p0 || (C.p0 = new THREE.Vector3())).copy(p);
      const H = C.vh || (C.vh = [0, 0, 0]); H.shift(); H.push(Math.min(12, v));   /* 12 m/s : le plus rapide mesuré pour une main qui frappe (crochet de boxe, 11,95 ± 1,84 m/s) ; au-delà c'est un saut de pose, pas un geste */ C.v = v; C.vArr = Math.max(...H); }   // max des 3 dernières images : au contact, la main freine déjà
    { const T = window.__TOUCH; if (T) { let n = 0; for (let i = 0; i < T.uTn.value.length; i++) if (T.uTn.value[i].w > 1e-4) n = i + 1; T.uTcN.value = n; } }   // la boucle du shader s'arrête au dernier appui actif
    if (typeof MARQ !== 'undefined') { try { if (MARQ.att) { for (const hk in MARQ.att) marqueClaque(b, hk, MARQ.att[hk]); MARQ.att = null; } marquesTick(); } catch (e) { if (window.__tlErr) console.warn('marque', e); } }
    try { if (propGrasp(b, dt)) _srDone = true; } catch (e) { if (window.__tlErr) console.warn('prise', e); }   // objet tenu : doigts refermés sur sa vraie surface
    try { eatTrack(b, dt, lib, gt, lw); } catch (e) { if (window.__tlErr) console.warn('manger', e); }   // aliment : amené au contact exact des lèvres ou de la langue
    if (lib && lw > 0.3 && lib.legFollow && gt > lib.legFollow.a + 0.3 && !window.__noGrasp) { const hk2 = lib.legFollow.hk; try { fingersToSurface(b, hk2, 1, dt, (p) => surfClosest(p, hk2 === 'l' ? 1 : 2, null, 0.12)); _srDone = true; } catch (_) {} }   // jambe portée : les doigts S'ENROULENT autour de la cheville (prise fermée, pouce en face)
    PERF.cur.mains += performance.now() - _pm;
    if (lib && lw > 0 && lib.touch && !(gst && gst.clip)) { if (armRateLimit(b, dt, !!lib.impactAt)) _srDone = true; } else armRateReset();   // bras et mains : jamais plus vite qu'un humain pendant un geste
    try { const act = { l: !!(window.__srw && window.__srw.l > 0.02), r: !!(window.__srw && window.__srw.r > 0.02) }; if (PROPS_ST.held) act[PROPS_ST.hand + 'Objet'] = true; if (typeof dexTick === 'function' && dexTick(b, dt, act)) { _srDone = true; if (PROPS_ST.held) try { propGrasp(b, dt); } catch (_) {} } } catch (e) { if (window.__tlErr) console.warn('dexterite', e); }   // (la main a bougé : l'objet et les doigts la suivent)   // 14f : aucune main ne traverse son corps, dans aucun état (APRÈS le limiteur de vitesse du bras : la correction de collision est la dernière passe, sinon le limiteur la défaisait — mesuré : main à −15/−35 mm sous le sein pendant une pose sur le ventre)
    try { if (typeof pinceTick === 'function' && pinceTick(b, lib, lw)) _srDone = true; } catch (e) { if (window.__tlErr) console.warn('pince', e); }   // (8 déc.) pince pouce-index refermée sur ce qu'elle tient
    try { if (brasEviter(b, dt)) _srDone = true; } catch (e) { if (window.__tlErr) console.warn('bras-corps', e); }   // (9 déc.) l'avant-bras ne traverse plus le sein : le coude tourne autour de l'axe épaule→main, la main reste en place
    try { if (poignetsLimiter(b)) _srDone = true; } catch (e) { if (window.__tlErr) console.warn('poignets', e); }   // limites humaines du poignet, APRÈS tous les solveurs : jamais de main à l'envers
    if (_srDone) { _srDone = false; try { vrm.humanoid.update(); if (vrm.nodeConstraintManager) vrm.nodeConstraintManager.update(); } catch (_) {} }
    if (window.__dexFin && typeof dexPire === 'function') window.__dexFin = { l: dexPire(b, 'l'), r: dexPire(b, 'r'), t: performance.now() };   // (diagnostic)   // CRUCIAL : vrm.update() a déjà copié le rig normalisé vers le vrai squelette AVANT nos corrections de main ; sans cette recopie, tout ce que la passe différée fait (paume, doigts) est calculé… et jamais affiché (bug vu : doigts raides à l'écran, mesures « parfaites » dans le vide)
  }
  try { autoCamUpdate(0); } catch (e) {}
  updateCamera();
  if (AQ.ombrePas > 1) { renderer.shadowMap.autoUpdate = false; if ((++AQ.ombreI % AQ.ombrePas) === 0) renderer.shadowMap.needsUpdate = true; }   // palier « lent » : ombres moins souvent
  { const _p = performance.now(); if (!window.__norender) { if (!reliefRendu()) renderer.render(scene, camera); } PERF.cur.rendu += performance.now() - _p; }   // __norender : épreuves de mouvement sans affichage (calcul seul, très rapide)
  PERF.cur.tot += performance.now() - _pf0; PERF.cur.n++; perfTick();
}

loadClips();
loadLibIndex();
setStatus();
loadDefault();
requestAnimationFrame(animate);   // 1re image APRÈS le chargement de tous les modules (appelée ici directement, elle touchait MONDE avant sa création : incident à chaque démarrage)

{ const bf = document.getElementById('btn-fps'); if (bf) { bf.classList.toggle('on', PERF.on); bf.addEventListener('click', () => { PERF.on = !PERF.on; bf.classList.toggle('on', PERF.on); }); } }

// ---- 📱 Ouvrir Aiko sur le téléphone : QR code à scanner (disponible quand la page vient du serveur Aiko) ----
(function () {
  const b = document.getElementById('btn-phone'); if (!b) return;
  b.addEventListener('click', async () => {
    let d = null;
    try { const r = await fetch((SERVER || '') + '/api/phone', { cache: 'no-store' }); if (r.ok) d = await r.json(); } catch (_) {}
    const ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;inset:0;z-index:100;background:rgba(10,8,12,.86);display:flex;align-items:center;justify-content:center;padding:18px';
    const box = document.createElement('div');
    box.style.cssText = 'background:#fff;color:#18101a;border-radius:18px;padding:18px;max-width:340px;width:100%;text-align:center;font:14px/1.4 system-ui,sans-serif';
    if (!d) {
      box.innerHTML = '<b>Disponible avec l\'application sur ton PC</b><p>Lance Aiko avec <i>Lancer-Aiko.bat</i> : ce bouton affichera alors un code à scanner avec ton téléphone.</p>';
    } else {
      box.innerHTML = '<b>Scanne avec l\'appareil photo du téléphone</b>'
        + '<div style="margin:12px auto;width:230px;height:230px">' + (d.svg || '') + '</div>'
        + '<p style="margin:6px 0;font-size:12px;color:#555">Même Wi‑Fi que le PC. Puis « Ajouter à l\'écran d\'accueil ».</p>'
        + '<a href="' + d.url + '" style="display:block;word-break:break-all;font-size:12px;color:#7a2a6a">' + d.url + '</a>';
      const sv = box.querySelector('svg'); if (sv) { sv.style.width = '100%'; sv.style.height = '100%'; }
    }
    const x = document.createElement('button'); x.textContent = 'Fermer'; x.type = 'button';
    x.style.cssText = 'margin-top:12px;padding:9px 22px;border:0;border-radius:10px;background:#18101a;color:#fff;font-size:14px';
    x.onclick = () => ov.remove(); box.appendChild(x); ov.appendChild(box); ov.onclick = (e) => { if (e.target === ov) ov.remove(); };
    document.body.appendChild(ov);
  });
})();

// ---- 🧠 Cerveau d'Aiko : état réel de ses modules + choix de son moteur ----
(function () {
  const b = document.getElementById('btn-brain'); if (!b) return;
  b.textContent = '🧠 Cerveau d\'Aiko';
  const PRESETS_B = [
    ['Pollinations (sans clé)', 'https://text.pollinations.ai/openai', 'openai-fast'],
    ['OpenRouter (clé gratuite)', 'https://openrouter.ai/api/v1', 'mistralai/mistral-small-3.2-24b-instruct'],
    ['Gemini (clé gratuite Google AI Studio)', 'https://generativelanguage.googleapis.com/v1beta/openai', 'gemini-3.5-flash'],
    ['Groq (clé gratuite)', 'https://api.groq.com/openai/v1', 'openai/gpt-oss-120b'],   // llama-3.3-70b-versatile arrêté par Groq le 16 août 2026 (changelog officiel)
    ['DeepSeek (clé)', 'https://api.deepseek.com/v1', 'deepseek-chat'],
    ['Grok / xAI (clé payante)', 'https://api.x.ai/v1', 'grok-4.7'],
    ['Kimi / Moonshot (clé)', 'https://api.moonshot.ai/v1', 'kimi-k2-0711-preview'],
    ['LLM7 (sans clé : mets « unused »)', 'https://api.llm7.io/v1', 'gpt-oss:20b'],
    ['Pollinations (ta clé pk_)', 'https://gen.pollinations.ai/v1', 'openai-fast'],
    ['LM Studio (sur ton ordi)', 'http://localhost:1234/v1', 'local-model'],
    ['Ollama (sur ton ordi)', 'http://localhost:11434/v1', 'llama3.2'],
  ];
  const esc = (x) => String(x == null ? '' : x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function stats() {
    const B = brainState(), now = Date.now(), h = [];
    const sec = (t, body) => h.push('<div style="margin:10px 0 4px;font-weight:700">' + t + '</div>' + body);
    const usingBrain = cap.sample ? 'Claude (dans l\'app Claude)' : (ownOk && !DIRECT) ? 'ton serveur' : 'ses propres moteurs (sans Claude)';
    h.push('<div style="font-size:12px;color:#555">Elle pense en ce moment avec : <b>' + esc(usingBrain) + '</b> · ' + (B.turns || 0) + ' messages analysés</div>');
    sec('Lexa — moteurs', '<table style="width:100%;font-size:12px;border-collapse:collapse">' + engineList().map((e) => { const st = B.eng[e.id] || {}; const pause = st.until > now;
      return '<tr><td>' + esc(e.name) + '</td><td style="text-align:right">' + (st.ok || 0) + ' ✓ · ' + (st.fail || 0) + ' ✗' + (st.ms ? ' · ' + (st.ms / 1000).toFixed(1) + ' s' : '') + '</td><td style="text-align:right;color:' + (pause ? '#b3261e' : st.ok ? '#1b7a3a' : '#777') + '">' + (pause ? 'en pause' : st.ok ? 'actif' : 'pas encore essayé') + '</td></tr>' + (st.err && !st.ok ? '<tr><td colspan=3 style="color:#999;font-size:11px">' + esc(st.err) + '</td></tr>' : ''); }).join('') + '</table>');
    const tot = Object.values(B.dom).reduce((a, v) => a + v, 0);
    const doms = Object.entries(B.dom).filter((x) => x[1] > 0.05).sort((x, y) => y[1] - x[1]).slice(0, 6);
    sec('DomainProfiler — ce qui compte pour toi', doms.length ? doms.map(([k, v]) => { const p = Math.round(100 * v / (tot || 1)); return '<div style="font-size:12px">' + esc(DOMAINS[k].n) + ' <span style="color:#777">' + p + ' %</span><div style="height:6px;background:#eee;border-radius:3px"><div style="height:6px;width:' + p + '%;background:#d5560f;border-radius:3px"></div></div></div>'; }).join('') : '<div style="font-size:12px;color:#777">Pas encore assez de messages.</div>');
    const sat = Object.entries(B.sat);
    sec('Kaizen — tes 👍 / 👎 par domaine', sat.length ? '<div style="font-size:12px">' + sat.map(([k, v]) => esc(DOMAINS[k] ? DOMAINS[k].n : 'Conversation perso') + ' : ' + (v.up || 0) + ' 👍 · ' + (v.down || 0) + ' 👎').join('<br>') + '</div>' : '<div style="font-size:12px;color:#777">Réagis avec 👍 / 👎 sous ses réponses.</div>');
    sec('Guardian — protection', '<div style="font-size:12px">' + B.guard.n + ' intervention' + (B.guard.n > 1 ? 's' : '') + (B.guard.log.length ? '<br>' + B.guard.log.slice(-3).reverse().map((g) => '· ' + esc(g.k) + ' : ' + esc(g.w)).join('<br>') : '') + '</div>');
    sec('Missions', B.missions.length ? '<div style="font-size:12px">' + B.missions.slice(-5).reverse().map((m) => '· ' + esc(m.goal) + ' — <b>' + esc(m.status) + '</b> (' + m.steps.filter((x) => x.status === 'fait').length + '/' + m.steps.length + ' étapes)').join('<br>') + '</div>' : '<div style="font-size:12px;color:#777">Écris « mission : … » pour lui confier un objectif : elle planifie, exécute, vérifie et corrige chaque étape.</div>');
    const cp = Object.entries(B.comp || {}).sort((x, y) => y[1] - x[1]).slice(0, 6);
    sec('Compétences — méthodes les plus utilisées', cp.length ? '<div style="font-size:12px">' + cp.map(([k, v]) => esc(COMPS[k] ? COMPS[k].n : k) + ' ' + v).join(' · ') + '</div>' : '<div style="font-size:12px;color:#777">2 toujours actives (raisonnement, fiabilité) + jusqu\'à 4 choisies selon ton message.</div>');
    const C = B.cur || { log: [], auto: true };
    sec('Curriculum — ce qu\'elle a étudié seule', '<div style="font-size:12px">' + (C.log.length ? C.log.slice(-5).reverse().map((x) => (x.ok ? '✓ ' : '· ') + esc(x.t) + ' — ' + esc(x.note)).join('<br>') : 'Rien étudié pour l\'instant.') + '<br><button id="b-study" type="button" style="margin:8px 0;padding:7px 12px;border:1px solid #d5560f;border-radius:14px;background:#fff;color:#d5560f;font-size:12px">Étudier maintenant</button> <label style="font-size:12px"><input id="b-auto" type="checkbox"' + (C.auto !== false ? ' checked' : '') + '> apprendre seule toutes les 20 min (page ouverte)</label></div>');
    return h.join('');
  }
  b.addEventListener('click', () => {
    const c = directCfg();
    const ov = document.createElement('div');
    ov.style.cssText = 'position:fixed;inset:0;z-index:100;background:rgba(10,8,12,.86);display:flex;align-items:flex-start;justify-content:center;padding:16px;overflow:auto';
    const box = document.createElement('div');
    box.style.cssText = 'background:#fff;color:#18101a;border-radius:18px;padding:16px;max-width:420px;width:100%;font:14px/1.4 system-ui,sans-serif;margin:auto';
    const inp = 'width:100%;box-sizing:border-box;padding:9px;margin:4px 0 10px;border:1px solid #ccc;border-radius:8px;font:14px system-ui';
    box.innerHTML = '<b style="font-size:16px">🧠 Cerveau d\'Aiko</b><div id="b-stats">' + stats() + '</div>'
      + '<hr style="border:0;border-top:1px solid #eee;margin:14px 0"><b>Ton moteur</b><p style="margin:6px 0;font-size:12px;color:#555">Facultatif. S\'il est réglé, Lexa l\'essaie en premier ; sinon elle utilise ses moteurs gratuits. Ses limites sont celles du moteur choisi.</p><div id="pr" style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px"></div>'
      + '<label>Adresse</label><input id="b-url" style="' + inp + '"><label>Modèle</label><input id="b-model" style="' + inp + '"><label>Clé (laisser vide si aucune)</label><input id="b-key" type="password" autocomplete="off" style="' + inp + '">'
      + '<button id="b-test" type="button" style="width:100%;padding:8px;margin:-4px 0 6px;border:1px solid #2e7d32;border-radius:10px;background:#fff;color:#2e7d32;font-size:13px">🔌 Tester ce moteur (sans rien enregistrer)</button><div id="b-test-res" style="font-size:12px;line-height:1.45;margin:0 0 10px"></div>' + '<button id="b-add" type="button" style="width:100%;padding:8px;margin:-4px 0 10px;border:1px solid #d5560f;border-radius:10px;background:#fff;color:#d5560f;font-size:13px">＋ Ajouter aussi comme moteur supplémentaire</button>'
      + '<div id="b-extra" style="font-size:12px;margin-bottom:10px"></div>'
      + '<label>Clé LLM7 — gratuite, par e-mail sur llm7.io puis token.llm7.io (donne accès à ses modèles sans bride)</label><input id="b-l7" style="' + inp + '" placeholder="vide = 30 requêtes/min et modèles limités">'
      + '<hr style="border:0;border-top:1px solid #eee;margin:14px 0"><b>Lequel la libère ?</b><p style="margin:6px 0;font-size:12px;color:#555">Ta phrase part à TOUS ses moteurs avec sa vraie personnalité. Tu vois lesquels répondent et lesquels refusent, puis tu choisis.</p>'
      + '<input id="b-probe" style="' + inp + '" placeholder="La phrase que tu veux tester, dans tes mots">'
      + '<button id="b-cmp" type="button" style="width:100%;padding:8px;margin:-4px 0 6px;border:1px solid #d5560f;border-radius:10px;background:#fff;color:#d5560f;font-size:13px">Comparer ses moteurs</button>'
      + '<div id="b-cmp-res" style="font-size:12px;margin-bottom:10px;white-space:pre-wrap"></div>'
      + '<hr style="border:0;border-top:1px solid #eee;margin:14px 0"><b>Ta consigne à toi</b><p style="margin:6px 0;font-size:12px;color:#555">Ce que tu écris ici part à la fin de sa personnalité, à chaque message, mot pour mot. C\'est toi qui l\'écris, elle s\'y tient. Vide = rien.</p>'
      + '<textarea id="b-consigne" rows="4" style="' + inp + ';resize:vertical;font-family:inherit" placeholder="Écris ici, dans tes mots, comment tu veux qu\'elle soit et qu\'elle te parle."></textarea>'
      + '<label>Clé Pollinations (gratuite sur enter.pollinations.ai) : débloque les grands modèles (openai-large, gemini-large, deepseek-pro) et lève la limite d\'une demande toutes les 30 s</label><input id="b-pk" type="password" autocomplete="off" style="' + inp + '">'
      + '<label>Clé Gemini (gratuite sur aistudio.google.com) : le meilleur moteur gratuit, passe en tête</label><input id="b-gem" type="password" autocomplete="off" style="' + inp + '">'
      + '<label>Clé Groq (gratuite sur console.groq.com) : le plus rapide, prend le relais</label><input id="b-groq" type="password" autocomplete="off" style="' + inp + '">'
      + '<label>Clé Grok / xAI (payante à l\'usage, console.x.ai) : si tu en mets une, Grok passe devant tous les autres</label><input id="b-xai" type="password" autocomplete="off" style="' + inp + '">'
      + '<label>Clé Jina (facultative : vraie recherche web, gratuite sur jina.ai)</label><input id="b-jina" type="password" autocomplete="off" style="' + inp + '">'
      + '<label style="display:flex;gap:8px;align-items:center;margin-bottom:12px"><input id="b-on" type="checkbox"> Penser avec ses propres moteurs (sans serveur ni Claude)</label>'
      + '<label>Rôle de Claude (dans l\'app Claude)</label><select id="b-mode" style="' + inp + '"><option value="internet">Ses moteurs internet d\'abord, Claude seulement en secours</option><option value="hybride">Hybride : Claude pour la compétence, ses moteurs internet dès qu\'il refuse ou échoue</option><option value="jamais">Jamais Claude</option></select>'
      + '<div style="border:1px solid #ccc;border-radius:10px;padding:8px;margin-bottom:10px"><div style="font-weight:600;font-size:13px;margin-bottom:4px">Son propre moteur (sur l\'appareil, sans clé)</div><div id="b-pr-etat" style="font-size:12px;margin-bottom:6px"></div>'
      + '<div style="display:flex;gap:6px;margin-bottom:6px"><select id="b-pr-mode" style="flex:1;font-size:12px;padding:4px"><option value="dabord">Il pense d\'abord avec</option><option value="relais">En relais des autres</option><option value="off">Désactivé</option></select><select id="b-pr-taille" style="flex:1;font-size:12px;padding:4px"><option value="auto">Taille : selon l\'appareil</option><option value="petit">Petit (≈ 0,5 Go)</option><option value="fort">Fort (≈ 1,4 Go, PC)</option><option value="tresfort">Très fort (≈ 2,8 Go, PC avec WebGPU)</option><option value="perso">Modèle au choix (ci-dessous)</option></select></div>'
      + '<input id="b-pr-modele" placeholder="Modèle au choix : auteur/dépôt Hugging Face (ONNX pour Transformers.js)" autocomplete="off" style="' + inp + '">'
      + '<button id="b-pr-go" type="button" style="width:100%;padding:8px;border:0;border-radius:10px;background:#5b2a86;color:#fff;font-size:13px">Installer / charger son moteur</button></div>'
      + '<div style="display:flex;gap:8px;margin-bottom:10px"><button id="b-exp" type="button" style="flex:1;padding:8px;border:1px solid #555;border-radius:10px;background:#fff;color:#18101a;font-size:13px">⬇ Exporter les réglages</button><button id="b-imp" type="button" style="flex:1;padding:8px;border:1px solid #555;border-radius:10px;background:#fff;color:#18101a;font-size:13px">⬆ Importer</button></div>'
      + '<div id="b-imp-zone" style="display:none;margin-bottom:10px"><input id="b-imp-file" type="file" accept=".json,application/json" style="font-size:12px;margin-bottom:6px"><textarea id="b-imp-txt" placeholder="…ou colle ici le texte exporté" style="' + inp + 'height:64px;font-size:12px"></textarea><button id="b-imp-ok" type="button" style="width:100%;padding:8px;border:0;border-radius:10px;background:#2e7d32;color:#fff;font-size:13px">Appliquer</button></div>'
      + '<div style="display:flex;gap:8px"><button id="b-ok" type="button" style="flex:1;padding:10px;border:0;border-radius:10px;background:#d5560f;color:#fff;font-size:14px">Enregistrer</button><button id="b-x" type="button" style="padding:10px 16px;border:0;border-radius:10px;background:#18101a;color:#fff;font-size:14px">Fermer</button></div>';
    ov.appendChild(box); document.body.appendChild(ov);
    const g = (id) => box.querySelector('#' + id);
    g('b-url').value = c.url; g('b-model').value = c.model; g('b-key').value = c.key || ''; g('b-on').checked = DIRECT; g('b-mode').value = modeCerveau();
    try { g('b-pk').value = localStorage.getItem('aiko.polkey') || ''; g('b-gem').value = localStorage.getItem('aiko.gemkey') || ''; g('b-groq').value = localStorage.getItem('aiko.groqkey') || ''; g('b-xai').value = localStorage.getItem('aiko.xaikey') || ''; g('b-jina').value = localStorage.getItem('aiko.jinakey') || ''; } catch (_) {}
    const xs = () => { try { return JSON.parse(localStorage.getItem('aiko.engines')) || []; } catch (_) { return []; } };
    const drawExtra = () => { const L = xs(); g('b-extra').innerHTML = L.length ? '<b>Moteurs supplémentaires</b> (Lexa les essaie tous)<br>' + L.map((x, i) => esc(x.name || 'Moteur') + ' · ' + esc(x.model) + ' <button type="button" data-rm="' + i + '" style="border:0;background:none;color:#b3261e;cursor:pointer">✕</button>').join('<br>') : '';
      g('b-extra').querySelectorAll('[data-rm]').forEach((bt) => bt.onclick = () => { const L2 = xs(); L2.splice(+bt.dataset.rm, 1); try { localStorage.setItem('aiko.engines', JSON.stringify(L2)); } catch (_) {} drawExtra(); g('b-stats').innerHTML = stats(); wireCur(); }); };
    try { g('b-l7').value = localStorage.getItem('aiko.llm7key') || ''; g('b-l7').onchange = () => { try { localStorage.setItem('aiko.llm7key', g('b-l7').value.trim()); localStorage.removeItem('aiko.llm7Models'); } catch (_) {} showToast('Clé LLM7 enregistrée : elle redécouvre ses modèles'); }; } catch (_) {}
    try { g('b-probe').value = localStorage.getItem('aiko.probe') || ''; g('b-probe').onchange = () => { try { localStorage.setItem('aiko.probe', g('b-probe').value); } catch (_) {} }; } catch (_) {}
    g('b-cmp').onclick = async () => {
      const bt = g('b-cmp'), out = g('b-cmp-res'), ph = g('b-probe').value.trim();
      /* (19 déc., 2e passe) Le bouton refusait de partir tant que la phrase de test était vide : c'est son champ à lui,
         donc on ne le remplit pas — on se rabat sur une sonde neutre, et on conclut en clair à la fin. */
      const sonde = ph || 'Réponds uniquement : OK';
      bt.disabled = true; out.textContent = ph ? '' : 'Sonde neutre (ton champ est vide) : « ' + sonde + ' »\n';
      const ic = { 'répond': '✅', refuse: '⛔', vide: '◻️', erreur: '❌' }; const compte = { 'répond': 0, refuse: 0, vide: 0, erreur: 0, autre: 0 };
      let reseau = 0;   /* une panne de réseau n'est pas un problème de clé : on ne lui dira pas d'en mettre une pour rien */
try { await comparerModeles(sonde, (l) => { compte[l.etat] === undefined ? compte.autre++ : compte[l.etat]++; if (l.etat === 'erreur' && /pas de connexion|injoignable|Failed to fetch|NetworkError/i.test(String(l.bout))) reseau++; out.textContent += (ic[l.etat] || '') + ' ' + l.moteur + ' — ' + l.etat + ' (' + String(l.s).replace('.', ',') + ' s)' + (l.bout ? ' : ' + l.bout : '') + '\n'; }); }
      catch (e) { out.textContent += '❌ ' + ((e && e.message) || e); } finally { bt.disabled = false;
        const ok = compte['répond'], nb = ok + compte.refuse + compte.vide + compte.erreur;
        out.textContent += '\n' + (ok ? '→ ' + ok + ' moteur' + (ok > 1 ? 's' : '') + ' sur ' + nb + ' te répond' + (ok > 1 ? 'ent' : '') + '. Elle peut parler.'
          : nb ? (reseau === nb ? '→ AUCUN moteur joint : ton téléphone n\'a pas de réseau. Ce n\'est pas un problème de clé — réessaie une fois connecté.'
                 : '→ AUCUN moteur ne répond (' + compte.refuse + ' refus, ' + compte.erreur + ' erreurs' + (reseau ? ' dont ' + reseau + ' sans réseau' : '') + '). Elle n\'a que son cerveau embarqué : mets une clé dans « Clé » ci-dessous, ou essaie le préréglage « LLM7 (sans clé : mets « unused » ) ».')
               : '→ aucun moteur essayé.');
      }
    };
    g('b-test').onclick = async () => {
      const bt = g('b-test'), out = g('b-test-res'); bt.disabled = true; out.textContent = 'Test en cours…';
      try { const r = await testerMoteur({ url: g('b-url').value.trim(), model: g('b-model').value.trim(), key: g('b-key').value.trim() }); out.innerHTML = r.lignes.map(esc).join('<br>') + (r.ok ? '<br><span style="color:#666">Rien n\'est enregistré : appuie sur Enregistrer pour l\'utiliser.</span>' : ''); }
      catch (e) { out.textContent = '❌ ' + (e && e.message || e); } finally { bt.disabled = false; }
    };
    g('b-add').onclick = () => { const u = g('b-url').value.trim(), m = g('b-model').value.trim(); if (!u || !m) { showToast('Adresse et modèle requis'); return; }
      const nm = (PRESETS_B.find((p) => p[1] === u) || [u.replace(/^https?:\/\//, '').split('/')[0]])[0];
      const L = xs(); if (!L.some((x) => x.url === u && x.model === m)) L.push({ name: nm, url: u, model: m, key: g('b-key').value.trim() }); try { localStorage.setItem('aiko.engines', JSON.stringify(L)); } catch (_) {}
      drawExtra(); g('b-stats').innerHTML = stats(); wireCur(); showToast('Moteur ajouté : Lexa l\'essaiera aussi'); };
    PRESETS_B.forEach(([n, u, m]) => { const p = document.createElement('button'); p.type = 'button'; p.textContent = n; p.style.cssText = 'padding:6px 10px;border:1px solid #d5560f;border-radius:14px;background:#fff;color:#d5560f;font-size:12px'; p.onclick = () => { g('b-url').value = u; g('b-model').value = m; }; g('pr').appendChild(p); });
    const wireCur = () => {
      g('b-auto').onchange = () => { const q = brainState(); q.cur = q.cur || { log: [], auto: true }; q.cur.auto = g('b-auto').checked; brainSave(q); };
      g('b-study').onclick = async () => { g('b-study').disabled = true; g('b-study').textContent = 'Elle étudie…'; await studyOnce(null, true); g('b-stats').innerHTML = stats(); wireCur(); };
    };
    wireCur(); drawExtra();
    // Export / import des réglages du cerveau (moteurs, clés, mode) : le stockage est propre à chaque adresse
    // (artefact, github.io, APK) — ce fichier les porte de l'une à l'autre. Les notes de Lexa (aiko.brain) voyagent aussi.
    const REGL = ['aiko.direct', 'aiko.directOn', 'aiko.engines', 'aiko.polkey', 'aiko.gemkey', 'aiko.groqkey', 'aiko.xaikey', 'aiko.jinakey', 'aiko.cerveau', 'aiko.brain', 'aiko.polModels', 'aiko.consigne', 'aiko.probe', 'aiko.llm7key'];
    g('b-exp').onclick = async () => {
      const o = { aiko: 'reglages-cerveau', date: new Date().toISOString(), reglages: {} };
      try { for (const k of REGL) { const v = localStorage.getItem(k); if (v !== null) o.reglages[k] = v; } } catch (_) {}
      const txt = JSON.stringify(o, null, 1);
      let copie = false; try { await navigator.clipboard.writeText(txt); copie = true; } catch (_) {}
      try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'application/json' })); a.download = 'aiko-reglages-cerveau.json'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); } catch (_) {}
      showToast(Object.keys(o.reglages).length + ' réglage(s) exporté(s)' + (copie ? ' (fichier + presse-papiers)' : ' (fichier)'));
    };
    g('b-imp').onclick = () => { const z = g('b-imp-zone'); z.style.display = z.style.display === 'none' ? 'block' : 'none'; };
    g('b-imp-file').onchange = () => { const f = g('b-imp-file').files && g('b-imp-file').files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { g('b-imp-txt').value = String(r.result || ''); }; r.readAsText(f); };
    g('b-imp-ok').onclick = () => {
      let o = null; try { o = JSON.parse(g('b-imp-txt').value); } catch (_) {}
      if (o && o.format === 'aiko-soul') { soulAccueillirFlux(g('b-imp-txt').value); return; }   // (20 déc.) un esprit chiffré qui déménage
      if (o && o.aiko === 'esprit') {   // (18 déc.) un esprit : il fusionne avec celui d'ici, sans doublons
        const n = espritImport(o);
        showToast(n ? 'Esprit fusionné : ' + n.souvenirs + ' souvenir(s), ' + n.lecons + ' leçon(s), ' + n.savoirs + ' savoir(s), ' + n.journal + ' résumé(s) en plus' : 'Esprit illisible');
        return;
      }
      const R = o && o.aiko === 'reglages-cerveau' && o.reglages && typeof o.reglages === 'object' ? o.reglages : null;
      if (!R) { showToast('Ce n\'est pas un export Aiko (réglages ou esprit)'); return; }
      let n = 0; try { for (const k of REGL) if (typeof R[k] === 'string') { localStorage.setItem(k, R[k]); n++; } } catch (_) {}
      try { localStorage.removeItem('aiko.sansClaude'); } catch (_) {}
      const c2 = directCfg(); g('b-url').value = c2.url; g('b-model').value = c2.model; g('b-key').value = c2.key || '';
      try { g('b-consigne').value = localStorage.getItem('aiko.consigne') || ''; g('b-consigne').onchange = () => { try { localStorage.setItem('aiko.consigne', g('b-consigne').value); } catch (_) {} }; } catch (_) {}
      try { g('b-on').checked = localStorage.getItem('aiko.directOn') === '1'; g('b-pk').value = localStorage.getItem('aiko.polkey') || ''; g('b-gem').value = localStorage.getItem('aiko.gemkey') || ''; g('b-groq').value = localStorage.getItem('aiko.groqkey') || ''; g('b-xai').value = localStorage.getItem('aiko.xaikey') || ''; g('b-jina').value = localStorage.getItem('aiko.jinakey') || ''; } catch (_) {}
      g('b-mode').value = modeCerveau(); drawExtra(); g('b-stats').innerHTML = stats(); wireCur();
      const jamais = g('b-mode').value === 'jamais'; DIRECT = IN_APP || /\.github\.io$/.test(location.host) || g('b-on').checked || jamais; if (jamais) cap.sample = null; else if (cap.claude && !cap.sample) cap.sample = cap.claude;
      try { polDecouvrir(true); } catch (_) {} setStatus(); showToast(n + ' réglage(s) importé(s) et actifs');
    };
    const prMaj = () => { try { g('b-pr-etat').textContent = propreResume(); g('b-pr-mode').value = propreMode(); g('b-pr-taille').value = _pLS('aiko.propre.taille', 'auto'); if (document.activeElement !== g('b-pr-modele')) g('b-pr-modele').value = _pLS('aiko.propre.modele', ''); } catch (_) {} };
    prMaj(); const prT = setInterval(() => { if (!document.body.contains(ov)) return clearInterval(prT); prMaj(); }, 1000);
    g('b-pr-mode').onchange = () => { try { localStorage.setItem('aiko.propre.mode', g('b-pr-mode').value); } catch (_) {} g('b-stats').innerHTML = stats(); prMaj(); };
    g('b-pr-taille').onchange = () => { try { localStorage.setItem('aiko.propre.taille', g('b-pr-taille').value); } catch (_) {} if (PROPRE.etat !== 'chargement') { propreOublier(); } prMaj(); };
    g('b-pr-modele').onchange = () => { try { localStorage.setItem('aiko.propre.modele', g('b-pr-modele').value.trim()); } catch (_) {} if (_pLS('aiko.propre.taille', 'auto') === 'perso' && PROPRE.etat !== 'chargement') propreOublier(); prMaj(); };
    g('b-pr-go').onclick = async () => { if (PROPRE.etat === 'chargement') return; if (propreMode() === 'off') { try { localStorage.setItem('aiko.propre.mode', 'dabord'); } catch (_) {} } const c = propreChoix(); showToast('Son propre moteur : ' + c.taille + ' (' + c.poids + '), téléchargé une seule fois'); await propreCharger(true); prMaj(); g('b-stats').innerHTML = stats(); };
    g('b-x').onclick = () => ov.remove(); ov.onclick = (e) => { if (e.target === ov) ov.remove(); };
    g('b-ok').onclick = () => {
      try { localStorage.setItem('aiko.direct', JSON.stringify({ url: g('b-url').value.trim(), model: g('b-model').value.trim(), key: g('b-key').value.trim() })); localStorage.setItem('aiko.directOn', g('b-on').checked ? '1' : '0'); localStorage.setItem('aiko.cerveau', g('b-mode').value); localStorage.removeItem('aiko.sansClaude');
        localStorage.setItem('aiko.polkey', g('b-pk').value.trim()); localStorage.setItem('aiko.gemkey', g('b-gem').value.trim()); localStorage.setItem('aiko.groqkey', g('b-groq').value.trim()); localStorage.setItem('aiko.xaikey', g('b-xai').value.trim()); localStorage.setItem('aiko.jinakey', g('b-jina').value.trim()); } catch (_) {}
      try { polDecouvrir(true); } catch (_) {}   // nouvelle clé : liste réelle des modèles relue tout de suite
      try { const q = brainState(); if (q.eng && q.eng.perso && q.eng.perso.aveugle) { delete q.eng.perso.aveugle; brainSave(q); } } catch (_) {}   // moteur changé : on lui redonne sa chance avec les images
      const jamais = g('b-mode').value === 'jamais'; DIRECT = IN_APP || /\.github\.io$/.test(location.host) || g('b-on').checked || jamais; if (jamais) cap.sample = null; else if (cap.claude && !cap.sample) cap.sample = cap.claude; ov.remove(); setStatus(); showToast('Cerveau enregistré');
    };
  });
})();
/* (8 déc.) une texture qui lit un 2e jeu d'UV (canal 1, ex. aoMap du matériau « metal ») sur un objet qui n'en a pas : three.js n'écrit pas « uv1 »
   et le programme est refusé (vu : « 'uv1' : undeclared identifier ») → l'application passait en peau allégée et se rechargeait. On relit le canal 0. */
function mondeUvFix(n) { try { const g = n.geometry, ms = Array.isArray(n.material) ? n.material : [n.material]; if (!g || !g.attributes) return;
  for (const m of ms) { if (!m) continue; for (const k of ['map', 'aoMap', 'lightMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'bumpMap', 'alphaMap', 'clearcoatMap', 'clearcoatNormalMap', 'clearcoatRoughnessMap', 'sheenColorMap', 'sheenRoughnessMap', 'specularIntensityMap', 'specularColorMap', 'transmissionMap', 'thicknessMap', 'iridescenceMap', 'anisotropyMap']) {
    const t = m[k]; if (t && t.channel > 0 && !g.attributes['uv' + t.channel]) { if (g.attributes.uv) { t.channel = 0; m.needsUpdate = true; } else { m[k] = null; m.needsUpdate = true; } } } } } catch (_) {} }
