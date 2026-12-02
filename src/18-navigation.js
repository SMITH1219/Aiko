/* ================= NAVIGATION : Aiko marche seule dans son monde =================
   Recette classique des jeux (grille + A*, puis chemin « tendu » : on supprime les détours inutiles tant que la ligne droite est libre) :
   - le PLAN de la villa (JSON écrit par le script Blender) donne chaque mur, meuble, vitre et le bassin → une grille de 10 cm par étage,
     où chaque obstacle est épaissi de la demi-largeur de son corps ;
   - les deux étages sont reliés par l'escalier (une seule arête : pied ↔ sommet) ;
   - elle marche avec SA marche existante (mouvement sur place) : c'est ici qu'on la déplace, à la vitesse exacte de sa foulée, pour que
     ses pieds ne glissent pas ; sa direction passe par NAV.yaw (ajouté à l'orientation de sa pose).
   Repère : celui de la page (x, z au sol ; y = hauteur). Sa position réelle = MONDE.base + WORLD. */
const NAV = { yaw: 0, pret: false, pas: 0.1, r: 0.27, x0: -32.5, z0: -47.5, n: 650, grilles: [], lien: null, hEtage: 3.215, vitesse: 1.05, cible: null, etage: 0 };
const _navI = (x, z) => { const i = Math.floor((x - NAV.x0) / NAV.pas), j = Math.floor((z - NAV.z0) / NAV.pas); return (i < 0 || j < 0 || i >= NAV.n || j >= NAV.n) ? -1 : j * NAV.n + i; };
const _navX = (k) => NAV.x0 + ((k % NAV.n) + 0.5) * NAV.pas, _navZ = (k) => NAV.z0 + (Math.floor(k / NAV.n) + 0.5) * NAV.pas;
function navBuild(plan) {
  const n = NAV.n, B = (plan.boites || []).map((b) => ({ n: b.n, x0: b.x0, x1: b.x1, z0: -b.y1, z1: -b.y0, y0: b.z0, y1: b.z1, eau: b.eau, rampe: b.rampe }));
  for (const v of plan.vitres || []) B.push({ n: 'vitre', x0: v.x0, x1: v.x1, z0: -v.y - 0.03, z1: -v.y + 0.03, y0: v.z0, y1: v.z1 });
  const esc = B.find((b) => b.rampe); NAV.boites = B;
  const fill = (g, b, v, r) => { const i0 = Math.max(0, Math.floor((b.x0 - r - NAV.x0) / NAV.pas)), i1 = Math.min(n - 1, Math.floor((b.x1 + r - NAV.x0) / NAV.pas)), j0 = Math.max(0, Math.floor((b.z0 - r - NAV.z0) / NAV.pas)), j1 = Math.min(n - 1, Math.floor((b.z1 + r - NAV.z0) / NAV.pas));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) g[j * n + i] = v; };
  // rez-de-chaussée et jardin : tout est libre sauf les obstacles qui montent au-dessus de 8 cm et commencent sous 1,8 m
  const g0 = new Uint8Array(n * n).fill(1);
  for (const b of B) if (b.y1 > 0.08 && b.y0 < 1.8 || b.eau) fill(g0, b, 0, NAV.r);
  // étage : seule la dalle est praticable (murs extérieurs épaissis), moins la trémie de l'escalier et les meubles
  const g1 = new Uint8Array(n * n);
  if (esc) { fill(g1, { x0: -6.8 + NAV.r, x1: 6.8 - NAV.r, z0: -4.3 + NAV.r, z1: 4.3 - NAV.r }, 1, 0);
    fill(g1, { x0: esc.x0 - 0.1, x1: esc.x1, z0: esc.z0, z1: esc.z1 + 0.06 }, 0, NAV.r);
    for (const b of B) if (b.y1 > NAV.hEtage + 0.08 && b.y0 < NAV.hEtage + 1.8 && b.y0 >= 3.0) fill(g1, b, 0, NAV.r);
    // l'escalier : couloir libre du pied (côté sud, z grand) au sommet (côté nord) ; au rez-de-chaussée on n'y entre que par le pied
    const xm = (esc.x0 + esc.x1) / 2, pied = { x: xm, z: esc.z1 + 0.45 }, haut = { x: xm, z: esc.z0 - 0.35 };
    fill(g0, { x0: xm - 0.05, x1: xm + 0.05, z0: esc.z1, z1: pied.z }, 1, 0); fill(g1, { x0: xm - 0.05, x1: xm + 0.05, z0: haut.z, z1: esc.z0 }, 1, 0);
    NAV.lien = { a: _navI(pied.x, pied.z), b: _navI(haut.x, haut.z), pied, haut, zBas: esc.z1, zHaut: esc.z0, xm, long: esc.z1 - esc.z0 }; }
  NAV.grilles = [g0, g1]; NAV.pret = true;
}
function navLibre(f, x, z) { const k = _navI(x, z); return k >= 0 && NAV.grilles[f] && NAV.grilles[f][k] === 1; }
function navProche(f, x, z, rmax) {          // case libre la plus proche d'un point (pour « va au canapé » : on s'arrête devant, pas dedans)
  if (navLibre(f, x, z)) return { x, z }; let best = null, bd = 1e9; const R = Math.ceil((rmax || 2.5) / NAV.pas), i0 = Math.floor((x - NAV.x0) / NAV.pas), j0 = Math.floor((z - NAV.z0) / NAV.pas), g = NAV.grilles[f];
  for (let dj = -R; dj <= R; dj++) for (let di = -R; di <= R; di++) { const i = i0 + di, j = j0 + dj; if (i < 0 || j < 0 || i >= NAV.n || j >= NAV.n || !g[j * NAV.n + i]) continue; const d = di * di + dj * dj; if (d < bd) { bd = d; best = j * NAV.n + i; } }
  return best == null ? null : { x: _navX(best), z: _navZ(best) };
}
function navVue(f, ax, az, bx, bz) {          // la ligne droite est-elle libre ? (échantillonnée tous les 5 cm)
  const d = Math.hypot(bx - ax, bz - az), m = Math.max(1, Math.ceil(d / 0.05)); for (let s = 0; s <= m; s++) { const t = s / m; if (!navLibre(f, ax + (bx - ax) * t, az + (bz - az) * t)) return false; } return true;
}
function navChemin(f0, x0, z0, f1, x1, z1) {   // A* sur les deux étages ; renvoie [{x, z, f, esc?}] ou null
  const n = NAV.n, N = n * n, s = _navI(x0, z0) + f0 * N, t = _navI(x1, z1) + f1 * N; if (s < 0 || t < 0) return null;
  const L = NAV.lien, g = new Float32Array(2 * N).fill(1e9), from = new Int32Array(2 * N).fill(-1), clos = new Uint8Array(2 * N);
  const hx = (k) => { const f = k >= N ? 1 : 0, q = k - f * N, dx = _navX(q) - x1, dz = _navZ(q) - z1; return Math.hypot(dx, dz) + (f !== f1 ? 6 : 0); };
  const heap = [], push = (k, p) => { heap.push([p, k]); let i = heap.length - 1; while (i > 0) { const q = (i - 1) >> 1; if (heap[q][0] <= heap[i][0]) break; [heap[q], heap[i]] = [heap[i], heap[q]]; i = q; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const a = 2 * i + 1, b = a + 1; let m = i; if (a < heap.length && heap[a][0] < heap[m][0]) m = a; if (b < heap.length && heap[b][0] < heap[m][0]) m = b; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top[1]; };
  g[s] = 0; push(s, hx(s)); let it = 0;
  while (heap.length && it++ < 400000) {
    const k = pop(); if (clos[k]) continue; clos[k] = 1; if (k === t) break;
    const f = k >= N ? 1 : 0, q = k - f * N, i = q % n, j = (q - i) / n, G = NAV.grilles[f];
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= n || b >= n) continue; const q2 = b * n + a; if (!G[q2]) continue;
      if (di && dj && (!G[j * n + a] || !G[b * n + i])) continue;                    // pas de passage en diagonale entre deux coins
      const k2 = q2 + f * N, c = g[k] + (di && dj ? 1.4142 : 1) * NAV.pas; if (c < g[k2]) { g[k2] = c; from[k2] = k; push(k2, c + hx(k2)); } }
    if (L) { const o = f === 0 && q === L.a ? L.b + N : f === 1 && q === L.b ? L.a : -1; if (o >= 0) { const c = g[k] + L.long + 0.8; if (c < g[o]) { g[o] = c; from[o] = k; push(o, c + hx(o)); } } }
  }
  if (from[t] < 0 && t !== s) return null;
  const brut = []; for (let k = t; k >= 0; k = from[k]) { const f = k >= N ? 1 : 0, q = k - f * N; brut.push({ x: _navX(q), z: _navZ(q), f }); if (k === s) break; } brut.reverse();
  // chemin tendu, étage par étage (le passage par l'escalier reste un segment à part)
  const out = [brut[0]]; let a = 0;
  while (a < brut.length - 1) { let b = a + 1;
    if (brut[b].f !== brut[a].f) { out.push(Object.assign({ esc: true }, brut[b])); a = b; continue; }
    while (b + 1 < brut.length && brut[b + 1].f === brut[a].f && navVue(brut[a].f, brut[a].x, brut[a].z, brut[b + 1].x, brut[b + 1].z)) b++;
    out.push(brut[b]); a = b; }
  return out;
}
function navPos() { return { x: MONDE.base.x + WORLD.x, z: MONDE.base.z + WORLD.z, f: NAV.etage }; }
// hauteur du sol sous elle : étage, ou pente de l'escalier quand elle est dedans
function navHauteur(p, seg) { const L = NAV.lien; if (seg && seg.esc && L) { const t = clamp((L.zBas - p.z) / L.long, 0, 1); return t * NAV.hEtage; } return NAV.etage ? NAV.hEtage : 0; }
/* Va à un point du monde. Renvoie la longueur du chemin (m), ou null s'il n'y en a pas. */
function navGo(x, z, f) {
  if (!NAV.pret || !CLIPS.marche) return null; f = f ? 1 : 0;
  const p = navPos(), dep = navProche(p.f, p.x, p.z, 1.5), arr = navProche(f, x, z, 3); if (!dep || !arr) return null;
  const ch = navChemin(p.f, dep.x, dep.z, f, arr.x, arr.z); if (!ch) return null;
  let long = 0; for (let i = 1; i < ch.length; i++) long += ch[i].esc ? NAV.lien.long : Math.hypot(ch[i].x - ch[i - 1].x, ch[i].z - ch[i - 1].z);
  if (long < 0.12) return 0;
  if (currentPose !== 'front') { try { setPose('front'); } catch (_) {} }
  freePose = null; NAV.cible = { ch, i: 1, long, fin: false };
  gst = { name: 'marche', t: 0, dur: 1e6, clip: CLIPS.marche, nav: true };
  return +long.toFixed(2);
}
function navVers(id) { const o = (MONDE.objets || []).find((q) => q.id === id); if (!o) return null; return navGo(o.x, o.z, o.etage ? 1 : 0); }
function navDeplace(x, z) { const p = navPos(), mx = x - p.x, mz = z - p.z; WORLD.x += mx; WORLD.z += mz; rig.position.x += mx; rig.position.z += mz; }   // la pose l'amène sur le meuble, sans marcher dedans
function navStop() { if (gst && gst.nav) gst.dur = Math.min(gst.dur, gst.t + 0.6); NAV.cible = null; }
/* Appelé à chaque image par l'application du mouvement de marche (w = enveloppe douce d'entrée et de sortie). */
function navAvance(g, w) {
  if (g.pilote) { if (typeof piloteAvance === 'function') piloteAvance(g, w); return; }   // on la dirige (joystick, clavier) : c'est le pilote qui la déplace
  const C = NAV.cible, dt = Math.min(0.1, Math.max(0, g.t - (g._nt == null ? g.t : g._nt))); g._nt = g.t; if (!C || !dt) return;
  const p = navPos(); let wp = C.ch[C.i], seg = wp;
  let dx = wp.x - p.x, dz = wp.z - p.z, d = Math.hypot(dx, dz);
  while (d < 0.12 && C.i < C.ch.length - 1) { if (wp.esc) NAV.etage = wp.f; C.i++; wp = C.ch[C.i]; seg = wp; dx = wp.x - p.x; dz = wp.z - p.z; d = Math.hypot(dx, dz); }
  if (wp.esc && d < 0.12) NAV.etage = wp.f;
  let reste = d; for (let i = C.i + 1; i < C.ch.length; i++) reste += Math.hypot(C.ch[i].x - C.ch[i - 1].x, C.ch[i].z - C.ch[i - 1].z);
  if (!C.fin && reste < NAV.vitesse * 0.32) { C.fin = true; g.dur = g.t + 0.6; }                      // elle ralentit et s'arrête SUR le point, sans le dépasser
  if (d > 1e-4) {
    const veut = Math.atan2(dx, dz) - poseCur.turn; let e = veut - NAV.yaw; e = Math.atan2(Math.sin(e), Math.cos(e));
    NAV.yaw += clamp(e, -4.5 * dt, 4.5 * dt);                                                        // elle tourne à 260°/s au plus, comme une personne
    const al = Math.max(0, Math.cos(e)), v = NAV.vitesse * w * al * dt, k = Math.min(1, v / d);        // elle n'avance que dans la direction où elle regarde
    const mx = dx * k, mz = dz * k; WORLD.x += mx; WORLD.z += mz; rig.position.x += mx; rig.position.z += mz;
  }
  const h = navHauteur(navPos(), seg); MONDE.base.y = h;
  if (g.t >= g.dur - 0.02) NAV.cible = null;
}

/* ================= SA VIE DANS LA MAISON : utiliser les meubles, décider seule =================
   Chaque ACTION dit où se placer (point exact, souvent SUR le meuble), dans quelle direction regarder, quoi faire (pose ou mouvement existant)
   et combien de temps. Déroulé : aller (chemin) → entrer (dernier pas, tout droit) → se tourner → faire → se relever.
   Elle choisit seule selon ses BESOINS (ils montent avec le temps, l'action faite les soulage), et chaque activité pratiquée fait monter
   une COMPÉTENCE, gardée sur l'appareil : c'est le début de son évolution par son monde. */
const VILLA_ACTIONS = [
  { id: 'dormir', nom: 'se reposer sur son lit', besoin: 'repos', x: -5.63, z: 0.05, f: 1, yaw: 0, pose: 'bed', dh: 0.26, duree: [35, 70] },
  { id: 'canape', nom: 'se détendre sur le canapé', besoin: 'detente', x: -3.3, z: 1.8, f: 0, yaw: -Math.PI / 2, pose: 'sit', duree: [25, 50] },
  { id: 'courir', nom: 'courir sur le tapis de course', besoin: 'forme', x: 1.6, z: -2.45, f: 1, yaw: Math.PI, clip: 'course', dh: 0.175, duree: [18, 30] },
  { id: 'banc', nom: 'souffler sur le banc de la salle de sport', besoin: 'detente', x: 3.375, z: -2.0, f: 1, yaw: -Math.PI / 2, pose: 'sit', duree: [12, 25] },
  { id: 'yoga', nom: 'faire ses étirements sur le tapis de yoga', besoin: 'forme', x: 3.325, z: 2.0, f: 1, yaw: -Math.PI / 2, clip: 'etirement', duree: [15, 25] },
  { id: 'taichi', nom: 'faire du tai-chi sur la terrasse', besoin: 'forme', x: 6.0, z: 6.5, f: 0, yaw: 0, clip: 'taichi', duree: [18, 30] },
  { id: 'bronzer', nom: 'bronzer au bord de la piscine', besoin: 'repos', x: -6.7, z: 8.0, f: 0, yaw: 0, pose: 'bed', dh: 0.0, duree: [30, 60] },
  { id: 'manger', nom: 's\'asseoir à table', besoin: 'faim', x: 1.7, z: -0.75, f: 0, yaw: Math.PI, pose: 'sit', duree: [20, 35] },
  { id: 'cuisine', nom: 'aller voir dans le frigo', besoin: 'faim', x: -0.6, z: -2.95, f: 0, yaw: Math.PI, duree: [6, 10] },
  { id: 'restaurant', nom: 'aller au restaurant de la rue', besoin: 'faim', x: -17.0, z: -34.6, f: 0, yaw: Math.PI, duree: [14, 24] },                // quartier : la rue devant la villa (locaux encore peu meublés)
  { id: 'bar', nom: 'aller au bar de la rue', besoin: 'detente', x: -1.0, z: -35.6, f: 0, yaw: Math.PI, duree: [12, 22] },
  { id: 'magasin', nom: 'faire un tour au magasin de la rue', besoin: 'detente', x: 15.8, z: -34.0, f: 0, yaw: Math.PI, duree: [10, 18] },
  { id: 'fitness', nom: 's\'étirer dans la salle de fitness de l\'annexe', besoin: 'forme', x: 12.2, z: 3.5, f: 0, yaw: Math.PI / 2, clip: 'etirement', duree: [15, 25] },       // annexe bien-être (gros œuvre : pièces encore vides)
  { id: 'studio', nom: 'aller dans son studio de musique', besoin: 'detente', x: 12.2, z: -4.0, f: 0, yaw: Math.PI / 2, duree: [10, 18] },
  { id: 'bassin', nom: 'regarder l\'eau de la piscine intérieure', besoin: 'detente', x: 8.0, z: 10.2, f: 0, yaw: Math.PI / 2, duree: [10, 18] },
  { id: 'jardin', nom: 'regarder le jardin depuis la terrasse', besoin: 'detente', x: 1.8, z: 5.6, f: 0, yaw: 0, duree: [10, 20] },
];
const VIE = { on: store.get('aiko.vie', '1') !== '0', act: null, phase: '', t: 0, attente: 12, besoins: { repos: 0.2, detente: 0.4, forme: 0.5, faim: 0.3 }, journal: [], comp: {} };
try { Object.assign(VIE.comp, JSON.parse(store.get('aiko.vie.comp', '{}'))); } catch (_) {}
function vieFaire(id) { const a = VILLA_ACTIONS.find((q) => q.id === id); if (!a || !NAV.pret) return false; if (VIE.act) vieFin(true); if (VIE.glisse) { VIE.attendu = id; return true; }   // encore sur un meuble : elle se relève d'abord, puis elle y va
  const L = navGo(a.x, a.z, a.f); if (L == null) return false; VIE.act = a; VIE.phase = 'aller'; VIE.t = 0; VIE.bord = null; return true; }   // déjà sur place (L = 0) : « aller » se termine tout de suite et fixe le bord
function vieFin(coupe) {
  const a = VIE.act; if (!a) return; try { if (typeof vpFinVilla === 'function') vpFinVilla(a, coupe); } catch (_) {} if (gst && (gst.nav || gst.vie)) gst.dur = Math.min(gst.dur, gst.t + 0.5); NAV.cible = null;
  if (a.pose && currentPose === a.pose) { try { setPose('front'); } catch (_) {} }
  if (!coupe && VIE.phase === 'faire') { try { goutsActivite(a, VIE.besoins[a.besoin]); } catch (_) {}   // elle se fait un avis sur ce qu elle vient de vivre
    VIE.comp[a.id] = (VIE.comp[a.id] || 0) + 1; try { store.set('aiko.vie.comp', JSON.stringify(VIE.comp)); } catch (_) {}
    VIE.besoins[a.besoin] = Math.max(0, VIE.besoins[a.besoin] - 0.7); VIE.journal.push({ quand: Date.now(), id: a.id, nom: a.nom }); if (VIE.journal.length > 20) VIE.journal.shift(); }
  VIE.act = null; VIE.phase = ''; VIE.t = 0; VIE.attente = 8 + Math.random() * 18; if (!VIE.glisse) NAV.dh = 0; VIE.bord = null;
}
function vieTick(dt) {
  if (!NAV.pret || !MONDE.on) return;
  for (const k in VIE.besoins) VIE.besoins[k] = Math.min(1, VIE.besoins[k] + dt * (k === 'faim' ? 0.0016 : k === 'repos' ? 0.0011 : 0.0021));
  if (VIE.glisse) {                                                                              // s'asseoir / s'allonger : elle part du BORD du meuble et la pose l'y amène (et l'en ramène) — elle ne marche jamais dedans
    const G = VIE.glisse, w = Math.max(poseCur.sit, poseCur.lie), q = clamp((w - 0.25) / 0.65, 0, 1), k = q * q * (3 - 2 * q); navDeplace(G.bx + (G.x - G.bx) * k, G.bz + (G.z - G.bz) * k);
    if (!VIE.act && w < 0.02) { VIE.glisse = null; NAV.dh = 0; if (VIE.attendu) { const id = VIE.attendu; VIE.attendu = null; vieFaire(id); } }
  }
  const h = (MONDE.base.y || 0) + (NAV.dh || 0) * (VIE.act && !VIE.act.pose ? 1 : poseCur.lie); if (MONDE.group) MONDE.group.position.y += (-h - MONDE.group.position.y) * Math.min(1, dt * 6);
  const a = VIE.act;
  if (!a) {
    if (!VIE.on || window.__nogest || gst || mouthOn || thinking || (typeof LESSON !== 'undefined' && LESSON.on) || currentPose !== 'front') { VIE.attente = Math.max(VIE.attente, 4); return; }
    VIE.attente -= dt; if (VIE.attente > 0) return;
    if (typeof vpGere === 'function' && vpGere()) { VIE.attente = 2; return; }   // sa décision (20b) choisit ; sinon le choix simple ci-dessous
    let best = null, bs = -1; for (const q of VILLA_ACTIONS) { const s = VIE.besoins[q.besoin] + Math.random() * 0.35 - (VIE.journal.length && VIE.journal[VIE.journal.length - 1].id === q.id ? 0.6 : 0) + (typeof vieHeure === 'function' ? vieHeure(q) : 0); if (s > bs) { bs = s; best = q; } }
    if (best && !vieFaire(best.id)) VIE.attente = 6; return;
  }
  VIE.t += dt; const marche = gst && gst.nav;
  if (VIE.phase === 'aller') { if (!marche && VIE.t > 0.3) { const p = navPos(); VIE.bord = { x: p.x, z: p.z };
      if (a.pose || Math.hypot(a.x - p.x, a.z - p.z) < 0.06) { VIE.phase = 'tourner'; VIE.t = 0; }       // meuble où l'on s'assoit ou s'allonge : elle reste au bord et se tourne
      else { NAV.cible = { ch: [{ x: p.x, z: p.z, f: a.f }, { x: a.x, z: a.z, f: a.f }], i: 1, long: 1, fin: false }; gst = { name: 'marche', t: 0, dur: 1e6, clip: CLIPS.marche, nav: true }; VIE.phase = 'entrer'; VIE.t = 0; } } }   // tapis de course : elle monte dessus en marchant
  else if (VIE.phase === 'entrer') { if (!VIE.bord) VIE.bord = navPos(); const p = navPos(), D = Math.hypot(a.x - VIE.bord.x, a.z - VIE.bord.z) || 1; NAV.dh = (a.dh || 0) * clamp(1 - Math.hypot(a.x - p.x, a.z - p.z) / D, 0, 1);   // la hauteur monte avec ses pas, sans saut
    if ((!marche && VIE.t > 0.3) || VIE.t > 6) { VIE.phase = 'tourner'; VIE.t = 0; } }
  else if (VIE.phase === 'tourner') { if (!a.pose) { const p = navPos(), k = Math.min(1, dt * 5); if (Math.hypot(a.x - p.x, a.z - p.z) > 0.002) navDeplace(p.x + (a.x - p.x) * k, p.z + (a.z - p.z) * k); }   // la marche s'arrête jusqu'à 6 cm du point : elle finit de s'y placer en se tournant (mesuré : 5,9 cm d'écart au fitness)
    let e = (a.yaw - poseCur.turn) - NAV.yaw; e = Math.atan2(Math.sin(e), Math.cos(e)); NAV.yaw += clamp(e, -3.5 * dt, 3.5 * dt);
    const placee = a.pose || (() => { const p = navPos(); return Math.hypot(a.x - p.x, a.z - p.z) < 0.005; })();   // déjà tournée ne suffit pas : elle doit aussi être sur le point
    if ((Math.abs(e) < 0.03 && placee) || VIE.t > 2.5) { NAV.yaw = a.yaw - poseCur.turn; NAV.dh = a.dh || 0; VIE.phase = 'faire'; VIE.t = 0; VIE.dure = a.duree[0] + Math.random() * (a.duree[1] - a.duree[0]);
      if (a.pose) { const p = navPos(); VIE.glisse = { bx: p.x, bz: p.z, x: a.x, z: a.z }; try { setPose(a.pose); } catch (_) {} } else if (a.clip && CLIPS[a.clip]) { gst = { name: a.clip, t: 0, dur: VIE.dure, clip: CLIPS[a.clip], vie: true }; } } }
  else if (VIE.phase === 'faire') {
    if (a.pose && currentPose !== a.pose && VIE.t > 1) { vieFin(true); return; }                 // l'utilisateur a changé sa pose : elle obéit, l'activité s'arrête
    if (VIE.t >= VIE.dure) { VIE.phase = 'sortir'; VIE.t = 0; if (a.pose) { try { setPose('front'); } catch (_) {} } VIE.phase = 'sortir'; VIE._ok = true; } }
  else if (VIE.phase === 'sortir') {
    if (a.pose) { if (Math.max(poseCur.sit, poseCur.lie) < 0.02 || VIE.t > 6) { VIE.phase = 'faire'; vieFin(false); } }                      // relevée et revenue au bord
    else if (VIE.t > 0.8) { const p = navPos(), b = VIE.bord;
      if (b && Math.hypot(b.x - p.x, b.z - p.z) > 0.06) { NAV.cible = { ch: [{ x: p.x, z: p.z, f: a.f }, { x: b.x, z: b.z, f: a.f }], i: 1, long: 1, fin: false }; gst = { name: 'marche', t: 0, dur: 1e6, clip: CLIPS.marche, nav: true }; VIE.phase = 'retour'; VIE.t = 0; }
      else { VIE.phase = 'faire'; vieFin(false); } } }
  else if (VIE.phase === 'retour') { const p = navPos(), b = VIE.bord || p, D = Math.hypot(a.x - b.x, a.z - b.z) || 1; NAV.dh = (a.dh || 0) * clamp(Math.hypot(b.x - p.x, b.z - p.z) / D, 0, 1);   // elle redescend en marchant
    if ((!marche && VIE.t > 0.3) || VIE.t > 6) { NAV.dh = 0; VIE.phase = 'faire'; vieFin(false); } }
}
(function () {
  const row = document.querySelector('[data-tab="reglages"]'); if (!row || document.getElementById('btn-vie')) return;
  const bt = document.createElement('button'); bt.className = 'chip' + (VIE.on ? ' on' : ''); bt.type = 'button'; bt.id = 'btn-vie'; bt.textContent = 'Vie autonome';
  bt.onclick = () => { VIE.on = !VIE.on; store.set('aiko.vie', VIE.on ? '1' : '0'); bt.classList.toggle('on', VIE.on); if (!VIE.on && VIE.act) vieFin(true); showToast(VIE.on ? 'Elle vit sa vie dans la maison' : 'Elle reste où elle est'); };
  const ref = document.getElementById('btn-monde'); row.insertBefore(bt, ref ? ref.nextSibling : row.firstChild);
})();
