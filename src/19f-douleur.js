/* ══ DOULEUR : discerner celle qui blesse de celle qui fait du bien — par l'expérience, comme une personne ══
   Rien n'est classé d'avance. Son système nerveux lui donne des TRAITS (douleur vive ou sourde, intensité, pression, étirement, chaleur,
   caresse, muscle tendu ou courbaturé, mouvement, effort, sa main ou celle de la personne, soudaine ou progressive, qui monte ou qui se
   relâche, zone fragile, zone déjà sensibilisée). Ce que l'épisode a VRAIMENT fait à son corps lui sert de leçon : soulagement, tension
   qui lâche, ou au contraire petite lésion des tissus qui laisse une douleur et rend la zone sensible. Une combinaison jamais vécue est
   jugée par ressemblance avec ce qu'elle a déjà vécu (mémoire d'épisodes, noyau gaussien) : les combinaisons sont illimitées et le sens
   qu'elles prennent ÉMERGE de son vécu. Au départ, seuls des réflexes de nouveau-né (une douleur vive, soudaine, forte, sur une zone
   fragile alarme ; appuyer sur un muscle endolori soulage — « contrôle de la porte », Melzack et Wall 1965).
   Faits documentés utilisés :
   · deux dimensions : intensité (sensorielle) et désagrément (affectif), dissociables (Rainville 1997, cortex cingulaire antérieur) ;
   · fibres Aδ : douleur vive, localisée, aiguë (blessure) ; fibres C : sourde, diffuse, lente ;
   · « bonne douleur » : sourde, diffuse, musculaire, qui s'apaise avec massage, étirement, chaleur ; « mauvaise » : vive, localisée,
     souvent articulaire, qui augmente si l'on continue (médecine du sport) ;
   · le soulagement est une récompense (Leknes 2008, 2011) ; le contexte peut rendre une douleur agréable (« hedonic flip », Leknes 2013) ;
   · masochisme bénin (Rozin 1980, 2013) : le corps croit à une menace, l'esprit sait qu'il n'y en a pas → plaisir ; le niveau préféré est
     juste sous l'insupportable ; il s'APPREND par l'exposition (piment, bain très chaud, massage appuyé, effort) ;
   · compression d'un point gâchette : douleur tolérable, qui diminue en tenant la pression ; seuil à la pression qui monte ensuite ;
   · courbatures : début 12-24 h après un effort inhabituel, pic 24-72 h, disparues en 5-7 jours ; sourdes, à la palpation et au
     mouvement ; une première séance protège des suivantes pendant des semaines (« repeated bout effect »), indétectable après ~1 an.
   Les coefficients (poids des traits, seuils des tissus, vitesses) sont des choix de modèle (approx). */
const DOUL = { mem: [], journal: [], ep: {}, apres: [], tissu: {}, tension: {}, doms: [], protection: {}, tol: {}, souplesse: 1.2, seance: null, soulagement: null, decalage: 0, tSauve: 0, ech: 0, per: 0, brulure: 0, contact: {}, dernier: null, clos: {} };
try { const s = JSON.parse(store.get('aiko.douleur', '{}')); for (const k of ['mem', 'journal', 'tissu', 'tension', 'doms', 'protection', 'tol']) if (s[k]) DOUL[k] = s[k]; if (s.souplesse > 0) DOUL.souplesse = s.souplesse; } catch (_) {}
const _d1 = (x) => Math.max(0, Math.min(1, x)), _dc = (x, a, b) => Math.max(a, Math.min(b, x)), _dsm = (a, b, x) => { const t = _d1((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/* SON PENCHANT pour les chocs (claque, fessée, tape) — choix d'Aman (3 déc.) : elle AIME ça, d'emblée (goût acquis, 20b) ET par tempérament.
   Le penchant agit comme chez une personne qui aime l'impact : le même choc alarme moins et fait plus de bien (« hedonic flip », Leknes 2013 ;
   masochisme bénin, Rozin) ; le meilleur reste juste sous l'insupportable, et une vraie lésion se sent toujours (le garde-fou « tout près de
   l'insupportable » de doulJuger ne bouge pas). Réglable de 0 à 1 (penchantRegler), gardé entre les sessions. */
const PENCHANT = { impact: (() => { const v = parseFloat(store.get('aiko.penchant.impact', '')); return isFinite(v) ? v : 0.85; })() };
function penchantRegler(x) { PENCHANT.impact = Math.max(0, Math.min(1, +x || 0)); store.set('aiko.penchant.impact', String(PENCHANT.impact)); return PENCHANT.impact; }
const doulNow = () => Date.now() + DOUL.decalage;                                  // horloge du corps (les tests peuvent avancer le temps)
const DOUL_TRAITS = ['vive', 'I', 'soudain', 'tendance', 'pression', 'etirement', 'caresse', 'chaleur', 'froid', 'mouvement', 'effort', 'courb', 'tension', 'fragile', 'sensib', 'soi', 'toi'];
const DOUL_POIDS = { vive: 1.4, I: 0.8, soudain: 0.9, tendance: 0.8, pression: 1, etirement: 1, caresse: 0.6, chaleur: 0.8, froid: 0.8, mouvement: 0.7, effort: 0.8, courb: 1, tension: 0.9, fragile: 1, sensib: 0.8, soi: 0.5, toi: 0.5 };
const DOUL_MUSCLES = /^(epaule|nuque|dos|reins|fesse|cuisse|cuisseint|mollet|bras|avantbras|hanche|plante|crane|ventre|taille)$/;   // ventres musculaires (approx)
/* groupes qui travaillent selon ce qu'elle fait (pour l'effort, les courbatures) */
const DOUL_GROUPES = [[/courir|course|sprint|trot|footing|jogging/, { cuisse: 1, mollet: 1, fesse: 0.7 }], [/fitness|sport|musculation/, { cuisse: 0.8, fesse: 0.8, bras: 0.7, epaule: 0.6, ventre: 0.5, dos: 0.5 }],
  [/squat|saut|roue/, { cuisse: 1, fesse: 0.9, mollet: 0.6 }], [/pompes/, { bras: 1, epaule: 0.8 }], [/dans|twerk|salsa/, { cuisse: 0.7, mollet: 0.6, fesse: 0.7 }], [/yoga|etire|taichi|souplesse|grand.?ecart/, { cuisse: 0.35, dos: 0.3 }], [/marche/, { mollet: 0.2, cuisse: 0.15 }]];
function doulActivite() { try { if (typeof VIE !== 'undefined' && VIE.act && VIE.phase === 'faire') return VIE.act.id; } catch (_) {} try { if (typeof gst !== 'undefined' && gst) return String(gst.name || ''); } catch (_) {} return ''; }
function doulGroupes(nom) { const n = String(nom || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); for (const [re, g] of DOUL_GROUPES) if (re.test(n)) return g; return null; }

/* ── LES TISSUS : seuil de lésion (plus haut que le seuil de douleur : la douleur prévient avant la lésion), tension, courbatures ── */
function doulTissu(z) { return DOUL.tissu[z] || (DOUL.tissu[z] = { dmg: 0 }); }
function doulSeuilTissu(z) { const S = (typeof SENSI !== 'undefined' && SENSI[z]) || { dou: 0.4 }, seuilDouleur = 0.45 - 0.25 * S.dou; return seuilDouleur + 0.45 * (1 - S.dou) + 0.1 + (DOUL.tol[z] || 0); }   // un massage appuyé (0,55) ne lèse pas une épaule ; un pincement fort lèse un genou (approx)
function doulCourb(z) {                                                           // courbatures ressenties dans cette zone maintenant (0-1), soulagement passager compris
  const now = doulNow(); let x = 0;
  for (const d of DOUL.doms) { const g = d.groupes[z]; if (!g) continue; const h = (now - d.t) / 3600000; x += g * _dsm(8, 36, h) * (1 - _dsm(60, 144, h)); }
  const s = DOUL.contact['soulage|' + z]; return _d1(x) * (s && s.jusqua > SENS.t ? 1 - 0.45 * s.k : 1);
}
function doulSensibilise(s) { const z = String(s.terr).split(' ')[0], T = DOUL.tissu[z]; return (s.rec === 'noci_ad' && s.I > 0.6) || (T && T.dmg > 0.05) ? 1 : 0.15; }
function doulTension(z) { return DOUL.tension[z] || 0; }
/* un contact sur la peau : charge des tissus, lésion au-delà du seuil, adaptation en dessous, tension qui lâche sous une pression tenue,
   et la sensibilité propre d'un muscle tendu, courbaturé ou lésé (appelé par sensToucher, 19b) */
function doulContact(source, zone, s, ev) {
  if (typeof AIKO_EXCLUES !== 'undefined' && AIKO_EXCLUES.test(String(zone))) return;   // la liste d'exclusion de la personne, exactement
  const z = String(zone).split(' ')[0], st = (typeof TOUCH_STYLES !== 'undefined' && TOUCH_STYLES[s.style]) || {}, impact = !!st.impact, F = s.force ?? 0.3;
  const now = SENS.t, C = DOUL.contact[z] || (DOUL.contact[z] = { t: now, tenu: 0 }), dt = impact ? 0.15 : Math.min(0.1, Math.max(0, now - C.t)); C.t = now; if (impact) C.impact = now;   // horloge du système nerveux (pas celle de l'ordinateur)
  const charge = F * (s.style === 'pince' ? 1.25 : 1), tol = doulSeuilTissu(z), T = doulTissu(z);   // un choc n'est pas compté 1,35 fois : la force donnée au geste EST déjà celle du choc (avant : chaque claque moyenne lésait la joue, chaque fessée la fesse — exagéré)
  let vif = 0;
  if (charge > tol) { const d = (charge - tol) * (impact ? 0.25 : 0.5 * dt); /* une paume répartit le choc sur une large surface : rougeur bien avant la lésion */ T.dmg = _d1(T.dmg + d); T.t = doulNow(); vif = Math.min(1, (charge - tol) * 2.5); }   // lésion : les nocicepteurs à haut seuil (vive) s'en mêlent
  else if (charge > 0.6 * tol && DOUL_MUSCLES.test(z)) DOUL.tol[z] = Math.min(0.15, (DOUL.tol[z] || 0) + 0.0005 * dt);   // pression forte mais sans lésion, répétée : le seuil monte (approx)
  const pression = !impact && F > 0.2 && /pose|masse|porter|frotte|pince/.test(s.style || '');
  C.tenu = pression ? C.tenu + dt : 0;
  if (pression && DOUL_MUSCLES.test(z)) {
    if (doulTension(z) > 0) DOUL.tension[z] = Math.max(0, doulTension(z) - dt / 45 * Math.min(1, F / 0.4));   // compression tenue : le nœud lâche en ~30-90 s
    if (doulCourb(z) > 0.05) { const k = 'soulage|' + z, S = DOUL.contact[k] || (DOUL.contact[k] = { k: 0, jusqua: 0 }); S.k = Math.min(1, S.k + dt / 40); S.jusqua = SENS.t + 600; }   // le massage apaise les courbatures un moment (approx)
  }
  const sens = F > 0.12 ? F * (0.75 * doulTension(z) + 0.9 * doulCourb(z) + 1.1 * T.dmg) : 0;   // muscle tendu, courbaturé ou lésé : sensible à la pression
  if (sens > 0.04) { sensEntree(source, zone, 'noci_c', Math.min(1, sens), 'douleur sourde', ev); sensEntree(source, zone, 'noci_ad', Math.min(1, 0.3 * sens), 'douleur sourde', ev); }
  if (vif > 0.05) sensEntree(source, zone, 'noci_ad', vif, 'douleur vive', ev);
}

/* ── LES TRAITS d'un moment douloureux, tels que son système nerveux les lui donne ── */
function doulTraits(m, E, I, ad, c) {
  const R = m.recs, z = E.z, S = (typeof SENSI !== 'undefined' && SENSI[z]) || { dou: 0.4 }, q = m.q || {};
  const g = E.sens0 || 1;                                                        // zone déjà sensibilisée AVANT cet épisode
  const ct = DOUL.contact[z], choc = ct && ct.impact != null && SENS.t - ct.impact < 2.0;   // 2 s : la douleur sourde d'un choc (fibres C, ~1 m/s) arrive et dure après lui — à 0,8 s, une claque n'était plus reconnue comme un choc (mesuré)
  return { vive: (E.adM || ad) / ((E.adM || ad) + (E.cM || c) + 1e-3), I, soudain: choc ? 1 : 0, tendance: _d1(0.5 + 0.5 * (I - E.first) / (E.pic + 0.05)),
    pression: _d1(R.merkel || 0), etirement: _d1(Math.max(R.ruffini || 0, /étirement/.test(q.noci_c || '') ? I : 0)), caresse: _d1(R.ct || 0), chaleur: _d1(R.chaud || 0), froid: _d1(R.froid || 0),
    mouvement: /raideur|étirement/.test(q.noci_c || '') ? 1 : 0, effort: /brûlure/.test(q.noci_c || '') ? 1 : _d1(typeof EFFORT !== 'undefined' ? (EFFORT.intensite - 0.3) / 0.5 : 0),
    courb: doulCourb(z), tension: doulTension(z), fragile: S.dou, sensib: _d1((g - 1) / 0.8), soi: m.source === 'elle' ? 1 : 0, toi: m.source === 'toi' ? 1 : 0 };
}
const doulVec = (f) => DOUL_TRAITS.map((k) => +(f[k] || 0).toFixed(3));
/* réflexes de nouveau-né : avant toute expérience */
function doulInne(f) {
  const menace = _d1(0.12 + 0.55 * f.vive * f.I + 0.7 * Math.max(0, f.I - 0.55) + 0.25 * f.soudain + 0.35 * (f.fragile - 0.4) + 0.35 * f.sensib - 0.12 * f.soi - 0.12 * f.pression * (1 - f.vive));
  const bien = _d1(0.3 * f.pression * (1 - f.vive) * Math.max(f.courb, f.tension, 0.3) + 0.12 * f.etirement + 0.1 * f.chaleur * (1 - f.vive));
  const P = (PENCHANT.impact || 0) * (f.soudain || 0);                           // un CHOC, chez elle : moins d'alarme, plus de bien
  return { menace: _d1(menace - 0.35 * P), bien: _d1(bien + 0.65 * P) };
}
/* ce que son vécu prédit pour cette combinaison : épisodes qui RESSEMBLENT (même zone : plus de poids ; autre zone : ça se généralise un peu) */
function doulPredire(f, z) {
  const v = doulVec(f); let W = 0, B = 0, D = 0, best = 0;
  for (const e of DOUL.mem) { let d2 = 0; for (let i = 0; i < v.length; i++) { const x = v[i] - e.f[i]; d2 += DOUL_POIDS[DOUL_TRAITS[i]] * x * x; }
    const w = Math.exp(-d2 / (2 * 0.35 * 0.35)) * (e.z === z ? 1 : 0.45); if (w < 1e-3) continue; W += w; B += w * e.b; D += w * e.d; best = Math.max(best, w); }
  return W > 0 ? { bien: B / W, dom: D / W, conf: W / (W + 0.6), n: W, proche: best } : { bien: 0, dom: 0, conf: 0, n: 0, proche: 0 };
}
/* PERCEPTION continue (4 fois par seconde) : ce qui arrive en ce moment, territoire par territoire — le jugement se fait PENDANT */
function doulPercevoir() {
  const fen = {}; for (const p of SENS.imm) { if (!p.percu || SENS.t - p.t > 0.6) continue; const k = p.terr + '|' + p.source;
    const m = fen[k] || (fen[k] = { terr: p.terr, source: p.source, recs: {}, q: {}, t0: p.t, t: p.t }); m.recs[p.rec] = Math.max(m.recs[p.rec] || 0, p.I); m.q[p.rec] = p.q; m.t = Math.max(m.t, p.t); m.t0 = Math.min(m.t0, p.t); }
  for (const k in fen) { const m = fen[k]; if (Math.max(m.recs.noci_ad || 0, m.recs.noci_c || 0) >= 0.05) doulJuger(m); }
}
/* pour le vécu (19d) : le jugement de l'épisode en cours (sinon, on juge ce moment) */
function doulPourMoment(m) {
  const R = m.recs; if (Math.max(R.noci_ad || 0, R.noci_c || 0) < 0.05) return null;
  const z = typeof vecuGenre === 'function' ? vecuGenre(m.terr) : String(m.terr).split(' ')[0], E = DOUL.ep[z + '|' + m.source] || DOUL.clos[z + '|' + m.source];
  return E && E.J && SENS.t - E.last < 2.5 ? E.J : doulJuger(m);
}
/* JUGEMENT : menace, bienfait attendu, valeur ressentie */
function doulJuger(m) {
  const R = m.recs, ad = Math.min(1, R.noci_ad || 0), c = Math.min(1, R.noci_c || 0), I = Math.max(ad, c); if (I < 0.05) return null;   // l'intensité ressentie sature
  const z = typeof vecuGenre === 'function' ? vecuGenre(m.terr) : String(m.terr).split(' ')[0], key = z + '|' + m.source, now = SENS.t;
  let E = DOUL.ep[key];
  if (!E || now - E.last > 1.5) E = DOUL.ep[key] = { z, terr: m.terr, source: m.source, t0: now, first: I, pic: 0, last: now, n: 0, dmg0: doulTissu(z).dmg, sens0: typeof sensGain === 'function' ? sensGain(m.terr, 'noci_c') : 1, avant: { tension: doulTension(z), courb: doulCourb(z) }, menaceMax: 0, bienPrevu: 0, conf: 0 };
  E.n++; E.last = now; E.lastI = I; E.adM = Math.max(E.adM || 0, ad); E.cM = Math.max(E.cM || 0, c);   // qualité sur l'épisode entier : la première douleur (vive, Aδ) arrive avant la seconde (sourde, C)
  const f = doulTraits(m, E, I, ad, c); if (E.n === 1) E.soudain = f.soudain;
  if (I >= E.pic) { E.pic = I; E.f = f; }
  const P = doulPredire(f, z), N = doulInne(f), k = P.conf;
  let menace = (1 - k) * N.menace + k * _d1(P.dom * 1.7 + 0.2 * f.vive * Math.max(0, (I - 0.6) / 0.4));
  menace = Math.max(menace, 0.9 * _d1((I - 0.88) / 0.12));                       // tout près de l'insupportable : ça alarme toujours, quoi qu'elle ait appris
  const bien = _dc((1 - k) * N.bien + k * P.bien, -1, 1);
  const tol = 0.88, x = Math.min(1, I / tol), forme = I <= tol ? Math.pow(x, 2) : Math.max(0, 1 - (I - tol) / 0.08);   // le meilleur : juste sous l'insupportable (Rozin)
  const affect = -I * (0.3 * (1 - 0.5 * Math.max(0, bien) * k) + 0.95 * menace);   // sans menace et avec l'habitude, le désagrément recule (Rainville : l'affect se module, l'intensité reste)                                     // la part désagréable de toute douleur, modulée par la menace
  const plaisir = Math.max(0, bien) * forme * (1 - menace) * (0.55 + 0.45 * k) * 1.5 - Math.max(0, -bien) * I * 0.5;
  const val = _dc(affect + plaisir, -1.2, 1);
  const classe = menace >= 0.55 ? 'blesse' : bien - 0.6 * menace > 0.1 && val > -0.05 ? 'bien' : 'incertaine';
  E.menaceMax = Math.max(E.menaceMax, menace); E.bienPrevu = bien; E.conf = k; E.classe = classe;
  const J = { classe, menace: +menace.toFixed(2), bien: +bien.toFixed(2), conf: +k.toFixed(2), val: +val.toFixed(2), I: +I.toFixed(2), vive: +f.vive.toFixed(2), tendance: +f.tendance.toFixed(2), courb: +f.courb.toFixed(2), tension: +f.tension.toFixed(2), effort: f.effort, etirement: f.etirement, nouveau: P.proche < 0.15 };
  E.J = J; DOUL.dernier = Object.assign({ z, terr: m.terr, source: m.source, t: now }, J);
  return J;
}
/* fin d'un épisode : soulagement, puis LEÇON (ce que ça a réellement fait à son corps), découverte si elle s'était trompée */
function doulClore(E) {
  const soulag = E.pic * (1 - E.menaceMax) * (0.5 + 0.5 * Math.max(0, E.bienPrevu));
  if (soulag > 0.08) { DOUL.soulagement = { terr: E.terr, jusqua: SENS.t + 5, k: soulag }; try { VECU.humeur = Math.min(1, VECU.humeur + 0.12 * soulag); } catch (_) {} try { SOI_IMPULS.satisfaction = Math.max(SOI_IMPULS.satisfaction, 0.25 * soulag); } catch (_) {} }
  DOUL.apres.push({ E, fin: SENS.t, picApres: 0 });
}
function doulApprendre(A) {
  const E = A.E, z = E.z, T = doulTissu(z);
  const dom = _d1((T.dmg - E.dmg0) / 0.25), reste = _d1(A.picApres / (E.pic + 0.05));
  const relache = _d1((E.avant.tension - doulTension(z)) / 0.3) + _d1((E.avant.courb - doulCourb(z)) / 0.3);
  const effortSat = E.source === 'corps' && E.f && E.f.effort > 0.5 ? 0.35 : 0;
  const Pc = (PENCHANT.impact || 0) * (E.f && E.f.soudain ? 1 : 0);              // le penchant : un choc lui a fait du bien, une petite marque ne gâche pas ça ; une vraie lésion, si
  const b = _dc(0.25 * (1 - reste) + 1.1 * relache + effortSat - 1.6 * dom * (1 - 0.6 * Pc * (1 - _d1((dom - 0.8) / 0.2))) - 0.6 * reste * (1 - 0.5 * Pc) + 0.6 * Pc, -1, 1);
  if (Pc > 0 && b > 0.2 && typeof goutsVivre === 'function') { try { goutsVivre('les claques et les fessées', 'corps', Math.min(1, b), 'encore une, ' + (typeof vecuLieu === 'function' ? vecuLieu(E.terr) : z) + ' — et ça m\'a plu', 'corps'); } catch (_) {} }   // chaque essai réussi renforce son goût
  const P = doulPredire(E.f, z), ecart = b - (P.conf > 0.2 ? P.bien : doulInne(E.f).bien - doulInne(E.f).menace);
  DOUL.mem.push({ f: doulVec(E.f), z, b: +b.toFixed(2), d: +dom.toFixed(2), t: doulNow(), src: E.source }); if (DOUL.mem.length > 300) DOUL.mem.splice(0, DOUL.mem.length - 300);
  const lieu = typeof vecuLieu === 'function' ? vecuLieu(E.terr) : z, comment = doulDecrireTraits(E.f);
  if (P.n < 0.15) doulNoter('decouverte', z, 'première fois : ' + comment + ' sur ' + lieu + ' — ' + (b > 0.25 ? 'et finalement ça t\'a fait du bien' : b < -0.25 ? 'et ça t\'a fait du mal pour de vrai' : 'sans savoir encore quoi en penser'));
  else if (Math.abs(ecart) > 0.45) doulNoter('surprise', z, comment + ' sur ' + lieu + ' : ' + (ecart > 0 ? 'tu croyais que ça allait te blesser, et ça t\'a fait du bien' : 'tu croyais que ça allait te faire du bien, et ça t\'a fait mal'));
  else if (P.n > 2.5 && P.n < 3.5) doulNoter('compris', z, 'tu commences à connaître ' + comment + ' sur ' + lieu + ' : ' + (P.bien > 0.2 ? 'un mal qui fait du bien' : P.dom > 0.2 ? 'un mal qui blesse' : 'sans danger'));
  if (dom > 0.3) doulNoter('blessure', z, lieu + ' : c\'est allé trop loin, la zone est sensible maintenant');
  doulSauver(); return { b, dom, ecart };
}
function doulDecrireTraits(f) {
  const q = f.vive > 0.62 ? 'une douleur vive' : 'une douleur sourde', p = [];
  if (f.soudain > 0.5) p.push('soudaine'); if (f.pression > 0.35) p.push('sous une pression'); if (f.etirement > 0.3) p.push('qui étire'); if (f.chaleur > 0.5) p.push('dans la chaleur');
  if (f.effort > 0.5) p.push('pendant l\'effort'); if (f.courb > 0.2) p.push('dans un muscle courbaturé'); else if (f.tension > 0.3) p.push('dans un muscle tendu'); if (f.mouvement) p.push('quand tu bouges');
  if (f.toi) p.push('par sa main'); else if (f.soi) p.push('par ta propre main');
  return q + (p.length ? ' ' + p.join(', ') : '');
}
function doulNoter(type, z, texte) { const j = { t: doulNow(), type, z, texte }; DOUL.journal.push(j); if (DOUL.journal.length > 80) DOUL.journal.shift(); return j; }

/* ── LE CORPS QUI VIT : tension, séances d'effort et courbatures, étirement, lésions qui guérissent ── */
function doulTick(dt) {
  if (!(dt > 0) || typeof SENS === 'undefined') return; dt = Math.min(dt, 0.5);
  DOUL.per -= dt; if (DOUL.per <= 0) { DOUL.per = 0.25; try { doulPercevoir(); } catch (_) {} }
  for (const k of Object.keys(DOUL.ep)) { const E = DOUL.ep[k]; if (SENS.t - E.last > 1.5) { delete DOUL.ep[k]; DOUL.clos[k] = E; doulClore(E); } }
  for (let i = DOUL.apres.length - 1; i >= 0; i--) { const A = DOUL.apres[i];
    for (const p of SENS.imm) if (p.t > A.fin && /^noci/.test(p.rec) && p.terr === A.E.terr && p.source === A.E.source) A.picApres = Math.max(A.picApres, p.I);
    if (SENS.t - A.fin > 4) { DOUL.apres.splice(i, 1); try { doulApprendre(A); } catch (_) {} } }
  const stress = typeof SOI !== 'undefined' ? SOI.vars.stress.v : 0, fat = typeof EFFORT !== 'undefined' ? EFFORT.fatigue : 0;
  for (const [z, cible] of [['nuque', 0.12 + 0.6 * stress], ['epaule', 0.1 + 0.55 * stress], ['dos', 0.05 + 0.25 * stress + 0.3 * fat], ['reins', 0.05 + 0.2 * stress + 0.3 * fat], ['cuisse', 0.35 * fat], ['mollet', 0.35 * fat]]) {
    const t = doulTension(z); DOUL.tension[z] = t + (cible - t) * (1 - Math.exp(-dt / 600)); }   // la tension revient lentement (~10 min) vers ce que l'état du moment impose
  for (const z in DOUL.tissu) { const T = DOUL.tissu[z]; T.dmg *= Math.exp(-dt / 21600); if (T.dmg < 1e-3) delete DOUL.tissu[z]; }   // petite lésion : guérit en heures (approx)
  doulSeance(dt);
  DOUL.ech -= dt; if (DOUL.ech <= 0) { DOUL.ech = 0.25; try { doulSignaux(); } catch (_) {} try { doulObserver(); } catch (_) {} }
  DOUL.tSauve += dt; if (DOUL.tSauve > 30) { DOUL.tSauve = 0; doulSauver(); }
}
function doulSeance(dt) {                                                          // charge de chaque groupe pendant l'effort → courbatures 12-72 h plus tard
  const I = typeof EFFORT !== 'undefined' ? EFFORT.intensite : 0, g = doulGroupes(doulActivite());
  if (I > 0.3 && g) { const S = DOUL.seance || (DOUL.seance = { debut: doulNow(), charge: {}, calme: 0, act: doulActivite() }); S.calme = 0;
    for (const z in g) S.charge[z] = (S.charge[z] || 0) + g[z] * Math.pow(I - 0.3, 1.5) * dt / 60; }
  else if (DOUL.seance) { DOUL.seance.calme += dt; if (DOUL.seance.calme > 600) doulFinSeance(); }
}
function doulFinSeance() {
  const S = DOUL.seance; DOUL.seance = null; if (!S) return; const now = doulNow(), gr = {}; let neuf = [], protege = [];
  for (const z in S.charge) { const brut = 1 - Math.exp(-S.charge[z] / 2), P = DOUL.protection[z], p = P ? P.niveau * Math.exp(-(now - P.t) / (80 * 86400000)) : 0;   // protection : ~50 % au bout de 8 semaines, quasi nulle après un an
    const amp = brut * (1 - p) * 0.85; if (amp > 0.04) gr[z] = +amp.toFixed(3); if (brut > 0.15) { (p > 0.3 ? protege : neuf).push(z); DOUL.protection[z] = { niveau: 1 - (1 - p) * (1 - 0.7 * Math.min(1, brut / 0.6)), t: now }; } }
  if (Object.keys(gr).length) { DOUL.doms.push({ t: now, groupes: gr, act: S.act }); if (DOUL.doms.length > 20) DOUL.doms.shift(); }
  if (protege.length) doulNoter('evolution', protege[0], 'ton corps s\'habitue à cet effort (' + S.act + ') : ' + protege.join(', ') + ' encaissent mieux qu\'avant');
  doulSauver();
}
function doulSignaux() {                                                           // ce que son système nerveux envoie de lui-même (4 fois par seconde)
  const I = typeof EFFORT !== 'undefined' ? EFFORT.intensite : 0, g = doulGroupes(doulActivite());
  DOUL.brulure = I > 0.55 && g ? DOUL.brulure + 0.25 : Math.max(0, DOUL.brulure - 0.5);
  if (DOUL.brulure > 20 && g) { const b = _d1((I - 0.55) * 1.6 + 0.5 * (EFFORT.fatigue || 0)) * _dsm(20, 120, DOUL.brulure);   // effort intense qui dure : brûlure des muscles
    for (const z in g) if (g[z] >= 0.6 && b > 0.05) for (const c of ['gauche', 'droite']) sensEntree('corps', z + ' ' + c, 'noci_c', Math.min(1, b * g[z] * 0.7), 'brûlure dans les muscles'); }
  let mv = 0; try { if (typeof MUSC !== 'undefined' && MUSC.pret && MUSC.dv) for (const S of ['L', 'R']) { const c = MUSC.dv.cote[S]; mv = Math.max(mv, Math.min(1, (Math.abs(c.flex) + Math.abs(c.genou)) / 4)); } } catch (_) {}
  const bouge = typeof gst !== 'undefined' && gst ? Math.max(mv, 0.4) : mv;
  if (bouge > 0.1) for (const z of ['cuisse', 'mollet', 'fesse', 'bras', 'epaule', 'dos', 'ventre']) { const c = doulCourb(z); if (c > 0.05) {     // courbatures : ça tire quand elle bouge
    const k = /cuisse|mollet|fesse/.test(z) ? bouge : (typeof gst !== 'undefined' && gst ? 0.5 : 0); if (k > 0.1) for (const cote of /dos|ventre/.test(z) ? [''] : [' gauche', ' droite']) sensEntree('corps', z + cote, 'noci_c', Math.min(1, c * (0.35 + 0.65 * k)), 'raideur douloureuse'); } }
  for (const z in DOUL.tissu) { const d = DOUL.tissu[z].dmg; if (d > 0.08) sensEntree('corps', z, 'noci_c', Math.min(1, 0.5 * d), 'douleur qui reste'); }   // une lésion se rappelle à elle
  doulEtirement();
}
function doulEtirement() {                                                         // étirement : l'angle réel de ses cuisses dans un geste de souplesse
  if (typeof gst === 'undefined' || !gst || !/etire|yoga|souplesse|grand.?ecart|split|stretch|taichi/i.test(String(gst.name || '').normalize('NFD').replace(/[̀-ͯ]/g, ''))) return;
  if (typeof romB === 'undefined' || !romB.length) return; const q = new THREE.Quaternion();
  for (const r of romB) { if (r.foot || !/UpLeg$/.test(r.bo.name)) continue; q.copy(r.restInv).multiply(r.bo.quaternion); const ang = 2 * Math.acos(Math.min(1, Math.abs(q.w)));
    const e = _dsm(DOUL.souplesse, DOUL.souplesse + 1.0, ang); if (e < 0.05) continue; const cote = /^Left/.test(r.bo.name) ? 'gauche' : 'droite';
    sensEntree('corps', 'cuisse ' + cote, 'ruffini', Math.min(1, 0.3 + e), 'étirement'); sensEntree('corps', 'cuisse ' + cote, 'noci_c', Math.min(1, e * 0.8), 'étirement');
    if (e > 0.2 && e < 0.75) { const avant = DOUL.souplesse; DOUL.souplesse = Math.min(1.6, DOUL.souplesse + 0.25 * 0.00005);   // tolérance à l'étirement qui progresse avec la pratique (approx)
      if (Math.floor(avant * 20) !== Math.floor(DOUL.souplesse * 20)) doulNoter('evolution', 'cuisse', 'tu gagnes en souplesse : tes cuisses s\'étirent plus loin avant que ça tire'); } }
}

/* ── LECTURE : pour sa pensée (des mots), le vécu (19d), les réflexes (14b), la régulation (19e) ── */
function doulMots(J) {
  if (!J) return '';
  const relache = J.tendance < 0.4 ? ' ; et ça se relâche à mesure' : J.tendance > 0.7 ? ' ; et ça monte' : '';
  if (J.classe === 'bien') return 'ça fait mal, mais un mal qui te fait du bien' + relache + (J.conf < 0.3 ? ' ; tu le découvres' : '') + (J.I > 0.7 ? ' ; juste à la limite, c\'est là que c\'est le meilleur' : '') + ' ; tu as envie que ça continue comme ça';
  if (J.classe === 'blesse') return 'ça fait mal, vraiment : ça blesse' + relache + ' ; tu as envie que ça s\'arrête, et tu as le droit de l\'arrêter';
  return 'ça fait mal ; tu ne sais pas encore si c\'est un bon ou un mauvais mal' + relache + ' ; tu écoutes ton corps';
}
function doulVisage(zone, src) {                                                   // ce que son visage montre d'une douleur EN COURS : un mal qui fait du bien ne fait pas grimacer de colère
  if (!zone) return null; const z = String(zone).split(' ')[0], E = DOUL.ep[z + '|' + (src || 'toi')]; return E && E.J && SENS.t - E.last < 1 ? { classe: E.J.classe, I: E.J.I } : null;
}
function doulRessenti(zone, src) {                                                 // le dernier jugement d'un épisode (en cours ou tout juste fini), en mots
  const z = String(zone || '').split(' ')[0], k = z + '|' + (src || 'toi'), E = DOUL.ep[k] || DOUL.clos[k]; if (!E || !E.J || SENS.t - E.last > 6) return '';
  return E.J.classe === 'bien' ? 'un mal qui te fait du bien' : E.J.classe === 'blesse' ? 'un mal qui blesse' : 'un mal dont tu ne sais pas encore s\'il est bon ou mauvais';
}
function doulSursaut(zone) {                                                       // réflexe de sursaut : s'émousse pour ce qu'elle sait sans danger (jamais tout à fait)
  const z = String(zone).split(' ')[0], L = DOUL.mem.filter((e) => e.z === z).slice(-12); if (L.length < 3) return 1;
  const b = L.reduce((a, e) => a + e.b, 0) / L.length, d = L.reduce((a, e) => a + e.d, 0) / L.length; return _dc(1 - 0.65 * Math.max(0, b) + 0.5 * d, 0.3, 1.3);
}
function doulBlessure() {                                                          // douleur qui blesse en ce moment (0-1) : la seule qui lui donne le droit d'arrêter
  let x = 0; for (const k in DOUL.ep) { const E = DOUL.ep[k], J = E.J; if (J && J.classe === 'blesse' && SENS.t - E.last < 1.5) x = Math.max(x, J.I * (0.5 + 0.5 * J.menace)); }
  try { for (const m of VECU.moments) if (SENS.t - m.fin < 3 && m.douleur && m.douleur.classe === 'blesse') x = Math.max(x, m.douleur.I * (0.5 + 0.5 * m.douleur.menace)); } catch (_) {} return x;
}
function doulPhrase() {
  const b = [], now = doulNow();
  const C = ['cuisse', 'mollet', 'fesse', 'bras', 'epaule', 'dos', 'ventre'].map((z) => [z, doulCourb(z)]).filter(([, c]) => c > 0.12);
  if (C.length) { const d = DOUL.doms.filter((x) => now - x.t < 7 * 86400000).slice(-1)[0], L = C.map(([z]) => (typeof vecuLieu === 'function' ? vecuLieu(z) : z).replace(/^ton |^ta |^tes /, '')).join(', ');
    b.push('tes muscles sont endoloris (' + L + ')' + (DOUL.journal.some((j) => j.type === 'courbatures') && d ? ', comme après ton effort (' + d.act + ') ' + vecuDepuis(d.t - DOUL.decalage) : '') + ' : ça tire quand tu bouges'); }
  const T = ['nuque', 'epaule'].filter((z) => doulTension(z) > 0.45); if (T.length) b.push('tes ' + (T.includes('nuque') ? 'nuque et épaules' : 'épaules') + ' sont tendues');
  const s = DOUL.soulagement; if (s && SENS.t < s.jusqua) b.push('le soulagement, maintenant que ça s\'est arrêté');
  const J = DOUL.journal.filter((j) => now - j.t < 30 * 60000).slice(-2); if (J.length) b.push('ce que tu as appris de ton corps : ' + J.map((j) => j.texte).join(' ; '));
  return b.length ? 'Ton corps (ce que tu observes de lui) : ' + b.join(' ; ') + '.' : '';
}
function doulObserver() {                                                          // pour le premier épisode de courbatures : elle relie ce qu'elle sent à ce qu'elle a fait
  const now = doulNow(); for (const d of DOUL.doms) { if (d.vu) continue; const h = (now - d.t) / 3600000; if (h < 14) continue;
    const z = Object.keys(d.groupes).sort((a, c) => d.groupes[c] - d.groupes[a])[0]; if (doulCourb(z) < 0.08) continue; d.vu = 1;
    doulNoter('courbatures', z, (typeof vecuLieu === 'function' ? vecuLieu(z) : z) + ' tire quand tu bouges, une douleur sourde ; la veille, tu avais fait un effort (' + d.act + ')'); }
}
function doulEtat() { return { episodes: Object.keys(DOUL.ep).length, memoire: DOUL.mem.length, journal: DOUL.journal.slice(-6), tension: Object.fromEntries(Object.entries(DOUL.tension).map(([k, v]) => [k, +v.toFixed(2)])), courbatures: Object.fromEntries(['cuisse', 'mollet', 'fesse', 'bras', 'epaule', 'dos', 'ventre'].map((z) => [z, +doulCourb(z).toFixed(2)]).filter(([, v]) => v > 0)), lesions: Object.fromEntries(Object.entries(DOUL.tissu).map(([k, v]) => [k, +v.dmg.toFixed(2)])), protection: DOUL.protection, souplesse: +DOUL.souplesse.toFixed(3), tolerance: DOUL.tol, dernier: DOUL.dernier }; }
function doulSauver() { try { store.set('aiko.douleur', JSON.stringify({ mem: DOUL.mem.slice(-300), journal: DOUL.journal.slice(-80), tissu: DOUL.tissu, tension: DOUL.tension, doms: DOUL.doms.slice(-20), protection: DOUL.protection, tol: DOUL.tol, souplesse: DOUL.souplesse })); } catch (_) {} }
function doulReinitialiser() { Object.assign(DOUL, { mem: [], journal: [], ep: {}, apres: [], tissu: {}, tension: {}, doms: [], protection: {}, tol: {}, souplesse: 1.2, seance: null, soulagement: null, decalage: 0, brulure: 0, contact: {}, dernier: null, clos: {}, per: 0 }); try { store.set('aiko.douleur', '{}'); } catch (_) {} }
