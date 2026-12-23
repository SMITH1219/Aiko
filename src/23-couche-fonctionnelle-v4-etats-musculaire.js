/* ══ COUCHE FONCTIONNELLE (V4) : états musculaires, déformation, modes, validation ══════════════════════════════════
   Ce n est PAS une simulation par éléments finis : c est un modèle réduit géométrique, recalculé à chaque image depuis la
   position de repos (aucune dérive possible), piloté par 4 états. Valeurs : [R] publiée · [D] déduite d une valeur publiée · [E] estimée.
   - plancher ∈ [-1, 1] (releveurs + puborectal, volontaire, strié) : +1 contraction, -1 relâchement.
       Contraction : diamètre antéro-postérieur du hiatus 5,09 → 4,20 cm, soit -17 % [R] (échographie 3D, 160 femmes) ;
       angle anorectal 100° → 70° [R] (IRM dynamique, Bharucha). Relâchement : angle → 120° [R] (évacuation, même étude) ;
       aire du hiatus +32 % au Valsalva [R], soit +15 % en longueur [D]. La montée verticale est calibrée pour atteindre ces angles [D].
   - eas ∈ [0, 1] (sphincter externe, volontaire, strié) : raccourcissement 10 % à volume constant [E] ; tenue d une contraction
       maximale 13 ± 7 s [R] (manométrie haute résolution), puis déclin vers 50 % en 20 s [E].
   - ias ∈ [0,4 ; 1] (sphincter interne, involontaire, lisse) : 1 = tonus de repos. Part du sphincter interne dans la pression
       de repos : 70 à 85 % (77 % retenu), 40 % après une distension brusque, 65 % sous distension constante [R]
       → tonus relatif 0,52 puis 0,84 [D]. Durée du réflexe recto-anal inhibiteur [E] (augmente avec le volume [R]).
   - vol (mL ajoutés dans l ampoule, 0 à 300) : 1re sensation 37 ± 14 mL [R] ; envie constante 66 ± 35 mL ; volume maximal toléré
       144 ± 60 mL [R] ; 300 mL = arrêt habituel du test au ballonnet [R]. Corps à l échelle 1,3 [A] : volume × 1,3³ dans le modèle.
   La lumière du canal anal n est jamais déformée (rayon intérieur des anneaux fixe) : le canal et la marge restent hors module. */
const ANAT_P = { czC: 0.17, czR: 0.15, lyC: 0, lyR: 0, sE: 0.10, sI: 0.10, echelle: 1.3, zPub: 44, tauMonte: 0.25, tauDescend: 0.4, tauIas: 1.5, tauVol: 1.0,
  araRepos: null, araC: 70, araR: 120, tenue: 13, fatigue: 20, sens1: 37, envie: 66, mtv: 144, volMax: 300, iasBrusque: 40 / 77, iasConstant: 65 / 77,
  racrAmp: 0.4, racrDur: 2.0, touxLatence: 0.615, touxDur: 0.5, relachementAnal: 0.14, pRepos: 67, pSerrage: 77, partIAS: 0.77, pRmax: 70, pRv0: 47.4, sympathique: 1, nPudendal: 1, nReleveur: 1, nEnterique: 1, respAmp: 0.06, effortK: 0.25,
  rayon200: 26.6, volRond: 100, descente: 24.6, wrR: 0.34, wrC: 0.40, wCoccygien: 0.25 };   // wCoccygien [E] : muscle tendu entre épine et coccyx (deux attaches fixes) ; réduit le froissement de contraction de 5,4° à 3,3°   // wrC [E] : choisi pour l angle de 70° ; aucun réglage n atteint aussi -17 % au hiatus (bassin stylisé, hiatus 152 mm au lieu de ~66)
/* PRESSIONS (mmHg), modèle réduit, calculées à partir de l état simulé (jamais imposées) :
   - pression anale = pRepos × (partIAS × ias + (1 − partIAS) × a) + pSerrage × eas, où a = part non sphinctérienne interne
     (sphincter externe tonique, puborectal, coussinets) : 1 au repos, suit le relâchement pendant la poussée [D].
     pRepos 67 ± 22 mmHg (manométrie haute résolution, femmes saines, Mayo) [R] ; incrément de serrage 77 ± 49 mmHg [R]
     (pression de serrage ≈ 2 × repos chez la femme [R]) ; part du sphincter interne 77 % (voir ias) [R].
   - pression rectale = pRmax × (1 − exp(−V / pRv0)) : courbe concave (la compliance V/P augmente avec le volume [R]).
     Seuils en pression [R] (ballonnet, sujets sains) : sensation constante 38, envie 52, volume maximal toléré 66 mmHg. La courbe
     est choisie [A] pour atteindre ces pressions aux seuils de volume du module (37, 66, 144 mL) ; deux études différentes.
   - La pression abdominale n est pas simulée : pendant la poussée ou la toux, la pression rectale ne monte pas (limite connue).
   - L accommodation (baisse de pression à volume constant) n est pas simulée : pas de valeur publiée retenue. */
// rayon de la lumière à 200 mL : 2,66 ± 0,37 cm [R] (IRM, Dal Lago 2005) : sert de TEST, pas de calage ; section quasi cylindrique jusqu à 100 mL [R] (ovale au repos)
// descente de la jonction à la poussée : 24,6 mm [R] (IRM défécographie, Schreyer 2012 : -5,3 → -29,9 mm)
const anatSm = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// limite latérale fixe = arc tendineux (attache sur l obturateur) : x de l arc selon z (mm)
function anatXArc(z) { const P = [[44, 26], [8, 42], [-40, 54], [-85, 62]]; if (z >= 44) return 26; if (z <= -85) return 62; for (let i = 0; i < 3; i++) if (z <= P[i][0] && z >= P[i + 1][0]) { const f = (P[i][0] - z) / (P[i][0] - P[i + 1][0]); return P[i][1] + f * (P[i + 1][1] - P[i][1]); } return 62; }
// poids de mobilité du plancher : 0 sur les attaches (pubis, arc tendineux, coccyx et sacrum), 1 au hiatus. Le canal anal et ce qui
// l entoure se déplacent d un bloc (montée et avancée du canal à la contraction [R], Bharucha) : pas de rampe vers la marge.
function anatPoids(x, y, z, R, viscere) {   // viscere : le rectum n est pas attaché au coccyx (sa fixation haute est gérée par anatWr)
  const wx = 1 - anatSm(0.45, 1.0, Math.abs(x) / anatXArc(z));
  const wy = 1 - anatSm(250, 290, y);
  const dc = Math.hypot(x - R.cx, y - R.cy, z - R.cz);
  const P = ANAT_P, wz = (1 - anatSm(0, R.zPub, z)) * (viscere ? 1 : anatSm(2, 2 + (P.rampeCoccyx || 10), dc) * anatSm(R.cz - (P.rampeZ || 8) * 0.75, R.cz + (P.rampeZ || 8) * 0.25, z));
  return wx * wy * wz;
}
function anatChamp(a) { const P = ANAT_P; return a >= 0 ? { cz: a * P.czC, ly: a * P.lyC } : { cz: a * P.czR, ly: a * P.lyR }; }   // a < 0 : recul et descente
// le haut du rectum reste fixé au sacrum ; à la poussée, le rectum distal descend avec le plancher sur une plus grande longueur (calée sur l angle de 120° [R])
const anatWr = (t, a) => 1 - anatSm(0.04, a < 0 ? ANAT_P.wrR : ANAT_P.wrC, t);
function anatPreparer() {
  const G = ANAT.groupe, R0 = G.userData.reperes, mm = (v) => v.clone().multiplyScalar(ANAT_MM);
  const marge = mm(R0.marge), J = mm(R0.J);
  ANAT.R = { marge, J, cx: R0.coccyx[0], cy: R0.coccyx[1], cz: R0.coccyx[2], zPub: ANAT_P.zPub, dir: R0.dirCanal.clone() };
  const R = ANAT.R, rect = R0.rect;
  const avant = []; G.traverse((o) => { if (anatEnContact(o.name)) avant.push(o); });
  ANAT.contactsRepos = anatContactLisse(avant); avant.forEach((o) => { o.geometry.computeVertexNormals(); delete o.userData.anat.cand; o.userData.anat.dern = null; });
  G.traverse((o) => {
    const m = o.userData && o.userData.anat; if (!o.isMesh || !m) return;
    const P = o.geometry.attributes.position, n = P.count; m.repos = Float32Array.from(P.array); m.w = new Float32Array(n);
    for (let k = 0; k < n; k++) m.w[k] = m.type === 'fixe' ? 0 : anatPoids(P.getX(k) * ANAT_MM, P.getY(k) * ANAT_MM, P.getZ(k) * ANAT_MM, R);
    if (/^COCCYGIEN_/.test(o.name)) for (let k = 0; k < n; k++) m.w[k] *= (ANAT_P.wCoccygien ?? 1);   // tendu entre deux attaches osseuses : se déplace peu
    if (m.type === 'champ' && !anatEnContact(o.name) && Math.max(...m.w) < 1e-3) m.type = 'fixe';   // le plancher ne le déplace pas : aucun calcul par image
    if (m.type === 'rectum' || m.type === 'sangle') {
      const cb = m.type === 'rectum' ? rect : m.courbe; m.c = []; m.cw = new Float32Array(m.nL + 1);
      for (let i = 0; i <= m.nL; i++) { const c = cb.getPointAt(i / m.nL).multiplyScalar(ANAT_MM); m.c.push(c); m.cw[i] = anatPoids(c.x, c.y, c.z, R, m.type === 'rectum'); }
    }
    if (m.type === 'valve' || m.type === 'noeud') { const fr = rect.computeFrenetFrames(90, false), [a, b] = anatAxes(fr, m.i0); if (m.type === 'noeud') m.dN = a.z > 0 ? -1 : 1; m.N0 = a; m.B0 = b; m.T0 = rect.getTangentAt(m.t); m.c0 = rect.getPointAt(m.t).multiplyScalar(ANAT_MM); m.cw0 = anatPoids(m.c0.x, m.c0.y, m.c0.z, R, true); m.L0 = R0.rAmp(m.t) - 3.2; }
    if (m.type === 'rectum') {   // repères de Frenet identiques à ceux de anatTube : la section peut changer de forme (ovale → ronde)
      const fr = rect.computeFrenetFrames(m.nL, false); m.N = []; m.B = []; for (let i = 0; i <= m.nL; i++) { const [a, b] = anatAxes(fr, i); m.N.push(a); m.B.push(b); } m.Ro = []; m.L = []; m.g = [];
      for (let i = 0; i <= m.nL; i++) { const t = i / m.nL; m.Ro.push(m.rf(t)); m.L.push(R0.rAmp(t) - 3.2); m.g.push(0); }
    }
  });
  ANAT_P.araRepos = anatAngle(0); anatCalibrer(); anatCalibrerAmpoule(); anatPostureAncres(); anatPostureLier();
}
const anatE = (vol) => 0.78 + 0.22 * Math.min(1, Math.max(0, vol) / ANAT_P.volRond);   // ovale au repos → quasi rond vers 100 mL [R]
const anatH = (t) => anatSm(0, 0.08, t) * (1 - anatSm(0.82, 1, t));   // zone qui se distend (le ballonnet est dans le rectum, pas dans le canal)
// lumière distendue : chaque section s ouvre jusqu au rayon Rv commun (forme quasi cylindrique [R]) ; les sections déjà plus larges ne changent pas
const anatLum = (L, t, Rv) => L + Math.max(0, Rv - L) * anatH(t);
function anatVLum(Rv, vol) { const R0 = ANAT.groupe.userData.reperes, L = R0.rect.getLength() * ANAT_MM, e = anatE(vol); let v = 0; for (let i = 0; i < 100; i++) { const t = (i + 0.5) / 100, r = anatLum(R0.rAmp(t) - 3.2, t, Rv); v += Math.PI * r * r * e * L / 100; } return v / 1000; }
const anatVC = new Map();
function anatKVol(vol) {   // renvoie Rv (mm modèle) ; 0 = pas de distension
  if (!(vol > 0)) return 0; const q = Math.round(vol * 10); if (anatVC.has(q)) return anatVC.get(q);
  const cible = ANAT.vol0 + vol * Math.pow(ANAT_P.echelle, 3); let a = 0, b = 120; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (anatVLum(m, vol) < cible) a = m; else b = m; }
  const r = (a + b) / 2; if (anatVC.size > 4000) anatVC.clear(); anatVC.set(q, r); return r;
}
function anatRayonMax(vol) { const R0 = ANAT.groupe.userData.reperes, Rv = anatKVol(vol); let m = 0; for (let i = 0; i <= 100; i++) { const t = i / 100; m = Math.max(m, anatLum(R0.rAmp(t) - 3.2, t, Rv) * Math.sqrt(anatE(vol))); } return m; }
function anatCalibrerAmpoule() { anatVC.clear(); const R0 = ANAT.groupe.userData.reperes, L = R0.rect.getLength() * ANAT_MM; let v = 0; for (let i = 0; i < 200; i++) { const t = (i + 0.5) / 200, r = R0.rAmp(t) - 3.2; v += Math.PI * r * r * 0.78 * L / 200; } ANAT.vol0 = v / 1000; }
// angle anorectal (°), comme en radiologie : entre l axe du canal et la paroi POSTÉRIEURE du rectum distal (lumière)
function anatAngle(a, ch, vol) {
  const R = ANAT.R, R0 = ANAT.groupe.userData.reperes; ch = ch || anatChamp(a); vol = vol || 0;
  const K = anatKVol(vol), e = anatE(vol), fr = R0.rect.computeFrenetFrames(100, false);
  const paroi = (t) => { const i = Math.round(t * 100), c = R0.rect.getPointAt(t).multiplyScalar(ANAT_MM), w = anatPoids(c.x, c.y, c.z, R, true) * anatWr(t, ch.ly < 0 ? -1 : 1), N = anatAxes(fr, i)[0].clone(); if (N.z > 0) N.negate(); const r = anatLum(R0.rAmp(t) - 3.2, t, K) * e; c.y += w * ch.ly; c.z += w * ch.cz * (ANAT_P.zPub - c.z); return c.addScaledVector(N, Math.abs(fr.normals[i].z) > Math.abs(fr.binormals[i].z) ? r : r); };
  const p0 = paroi(0.02), p1 = paroi(0.3), canal = R.dir.clone().negate();
  return THREE.MathUtils.radToDeg(p1.sub(p0).angleTo(canal));
}
function anatCalibrer() {
  const P = ANAT_P, cherche = (cz, cible, a, b) => { let best = 0, e = 1e9; for (let ly = a; ly <= b; ly += 0.25) { const v = anatAngle(0, { cz, ly }); if (Math.abs(v - cible) < e) { e = Math.abs(v - cible); best = ly; } } return best; };
  P.lyC = cherche(P.czC, P.araC, 0, 45); P.lyR = P.descente * P.echelle;   // relâchement : descente publiée (× échelle)
  let best = 0.34, e = 1e9; for (let w = 0.34; w <= 1.0; w += 0.01) { P.wrR = w; const v = anatAngle(-1); if (Math.abs(v - P.araR) < e) { e = Math.abs(v - P.araR); best = w; } } P.wrR = best;   // longueur de rectum entraînée, calée sur 120° [R]
}
// déplacement du bloc canal (sphincters) = déplacement de la jonction anorectale
function anatDJ(ch) { const R = ANAT.R; return [0, ch.ly, ch.cz * (ANAT_P.zPub - R.J.z)]; }
/* CONTACT rectum ↔ plancher : l ampoule repose sur la plaque des releveurs et la déprime [R]. Tout sommet du plancher qui entre
   dans la paroi musculaire du rectum (section elliptique réelle) est repoussé sur sa surface + 0,6 mm, dans le plan de la section.
   Candidats fixés au repos (sommets à moins de 2,5 rayons + 30 mm d une section) ; recherche sur toutes les sections à chaque état. */
const ANAT_CONTACT = ['PUBORECTAL', 'PUBOCOCCYGIEN_G', 'PUBOCOCCYGIEN_D', 'ILEOCOCCYGIEN_G', 'ILEOCOCCYGIEN_D', 'COCCYGIEN_G', 'COCCYGIEN_D', 'RAPHE_ANO_COCCYGIEN', 'FOSSE_ISCHIO_ANALE_G', 'FOSSE_ISCHIO_ANALE_D', 'CORPS_PERINEAL', 'SPHINCTER_EXTERNE_PROFOND'];
const anatEnContact = (n) => ANAT_CONTACT.includes(n) || /UTEROSACRE|RECTALE_SUPERIEURE_BRANCHE|RECTALE_MOYENNE|BRANCHE_RECTALE|PERITOINE_RECTO|PLEXUS_HYPOGASTRIQUE_INFERIEUR/.test(n);
function anatSections() {
  const o = ANAT.groupe.getObjectByName('RECTUM_MUSCULEUSE_LONGITUDINALE'), m = o.userData.anat, A = o.geometry.attributes.position.array, nR1 = m.nR + 1, S = [];
  for (let i = 0; i <= m.nL; i++) { let x = 0, y = 0, z = 0; for (let j = 0; j < m.nR; j++) { const k = i * nR1 + j; x += A[3 * k]; y += A[3 * k + 1]; z += A[3 * k + 2]; }
    const c = [x / m.nR * ANAT_MM, y / m.nR * ANAT_MM, z / m.nR * ANAT_MM], k0 = i * nR1, kq = i * nR1 + Math.round(m.nR / 4);
    const u = [A[3 * k0] * ANAT_MM - c[0], A[3 * k0 + 1] * ANAT_MM - c[1], A[3 * k0 + 2] * ANAT_MM - c[2]], v = [A[3 * kq] * ANAT_MM - c[0], A[3 * kq + 1] * ANAT_MM - c[1], A[3 * kq + 2] * ANAT_MM - c[2]];
    const a = Math.hypot(...u), b = Math.hypot(...v); S.push({ c, u: u.map((q) => q / a), v: v.map((q) => q / b), a, b, t: i / m.nL }); }
  return S;
}
// passe > 0 : seuls les sommets déplacés par le lissage précédent sont revérifiés (les autres n ont pas bougé depuis leur contrôle)
function anatContact(geoms, S, passe) {
  const s = 1 / ANAT_MM; let n = 0, px = 0, py = 0, pz = 0;
  const dS = (i) => { const c = S[i].c, dx = px - c[0], dy = py - c[1], dz = pz - c[2]; return dx * dx + dy * dy + dz * dz; };
  for (const o of geoms) {
    const m = o.userData.anat, A = o.geometry.attributes.position.array, zone = passe > 0 ? m.zone : null; if (passe > 0 && !zone) continue;
    if (!m.cand) { m.dern = null; m.cand = []; for (let k = 0; k < A.length / 3; k++) { const p = [A[3 * k] * ANAT_MM, A[3 * k + 1] * ANAT_MM, A[3 * k + 2] * ANAT_MM]; let bi = -1, bd = 1e9; for (let i = 0; i < S.length; i++) { const d = (p[0] - S[i].c[0]) ** 2 + (p[1] - S[i].c[1]) ** 2 + (p[2] - S[i].c[2]) ** 2; if (d < bd) { bd = d; bi = i; } } if (Math.sqrt(bd) < 1.4 * Math.max(S[bi].a, S[bi].b) + 30) m.cand.push(k, bi); } }
    for (let q = 0; q < m.cand.length; q += 2) {
      const k = m.cand[q], i0 = m.cand[q + 1]; if (zone && !zone.has(k)) continue; px = A[3 * k] * ANAT_MM; py = A[3 * k + 1] * ANAT_MM; pz = A[3 * k + 2] * ANAT_MM;
      // recherche locale autour de la section trouvée la fois précédente ; on élargit tant que le meilleur est au bord de la fenêtre
      let bi = Math.min(S.length - 1, Math.max(0, m.dern ? m.dern[q >> 1] : i0)), bd = dS(bi);
      for (let pas = 0; pas < S.length; pas++) { const g = bi > 0 ? dS(bi - 1) : 1e18, h = bi < S.length - 1 ? dS(bi + 1) : 1e18; if (g < bd && g <= h) { bd = g; bi--; } else if (h < bd) { bd = h; bi++; } else break; }
      if (m.global) for (let i = 0; i < S.length; i++) { const e = dS(i); if (e < bd) { bd = e; bi = i; } }   // nappe face à une courbure du rectum : la recherche locale peut s arrêter sur un minimum local
      if (!m.dern) m.dern = new Int32Array(m.cand.length >> 1).fill(0).map((_, r) => m.cand[2 * r + 1]); m.dern[q >> 1] = bi;
      const Q = S[bi]; if (Q.t < 0.03) continue;
      const d0 = px - Q.c[0], d1 = py - Q.c[1], d2 = pz - Q.c[2], u = d0 * Q.u[0] + d1 * Q.u[1] + d2 * Q.u[2], v = d0 * Q.v[0] + d1 * Q.v[1] + d2 * Q.v[2], f = (u / Q.a) ** 2 + (v / Q.b) ** 2;
      if (f >= 1) continue;
      const r = Math.sqrt(f), g = r > 1e-4 ? 1 / r : 1, du = u * g + (u >= 0 ? 0.6 : -0.6) * Math.abs(u * g) / (Math.hypot(u * g, v * g) || 1) - u, dv = v * g + (v >= 0 ? 0.6 : -0.6) * Math.abs(v * g) / (Math.hypot(u * g, v * g) || 1) - v;
      A[3 * k] = (px + Q.u[0] * du + Q.v[0] * dv) * s; A[3 * k + 1] = (py + Q.u[1] * du + Q.v[1] * dv) * s; A[3 * k + 2] = (pz + Q.u[2] * du + Q.v[2] * dv) * s; n++; if (m.pousse) m.pousse.add(k);
    }
  }
  return n;
}
// lissage du déplacement de contact : le creux laissé par le rectum se répartit sur les sommets voisins (pas de plis en dents de scie)
function anatVoisins(o) {
  const m = o.userData.anat; if (m.vois) return m.vois;
  const n = o.geometry.attributes.position.count, I = o.geometry.index.array, V = Array.from({ length: n }, () => new Set());
  for (let k = 0; k < I.length; k += 3) { const a = I[k], b = I[k + 1], c = I[k + 2]; V[a].add(b).add(c); V[b].add(a).add(c); V[c].add(a).add(b); }
  m.vois = V.map((x) => Int32Array.from(x)); return m.vois;
}
function anatLisserContact(geoms, avant) {
  for (const o of geoms) {
    const m = o.userData.anat; if (!m.pousse || !m.pousse.size) continue;
    const A = o.geometry.attributes.position.array, B = avant.get(o), V = anatVoisins(o), zone = new Set(m.pousse);
    for (let r = 0; r < (ANAT_P.lisAnneaux || 3); r++) for (const k of Array.from(zone)) for (const q of V[k]) zone.add(q);     // 3 anneaux autour des sommets poussés
    m.zone = zone;
    const D = new Float32Array(A.length); for (let k = 0; k < A.length; k++) D[k] = A[k] - B[k];
    for (let it = 0; it < (ANAT_P.lisIter || 4); it++) { const D2 = D.slice(); for (const k of zone) { const v = V[k]; if (!v.length) continue; let x = 0, y = 0, z = 0; for (const q of v) { x += D[3 * q]; y += D[3 * q + 1]; z += D[3 * q + 2]; }
      D2[3 * k] = 0.5 * D[3 * k] + 0.5 * x / v.length; D2[3 * k + 1] = 0.5 * D[3 * k + 1] + 0.5 * y / v.length; D2[3 * k + 2] = 0.5 * D[3 * k + 2] + 0.5 * z / v.length; } D.set(D2); }
    for (const k of zone) { A[3 * k] = B[3 * k] + D[3 * k]; A[3 * k + 1] = B[3 * k + 1] + D[3 * k + 1]; A[3 * k + 2] = B[3 * k + 2] + D[3 * k + 2]; }
  }
}
// contact complet : pousse, lisse, recommence ; la dernière opération est toujours une poussée (aucune pénétration ne reste)
function anatContactLisse(tc) {
  const avant = new Map(); tc.forEach((o) => { avant.set(o, Float32Array.from(o.geometry.attributes.position.array)); o.userData.anat.pousse = new Set(); o.userData.anat.zone = null; }); const S = anatSections();   // le rectum ne bouge pas pendant le contact : sections calculées une fois
  let nc = 0, np = 0;
  for (np = 0; np < 9; np++) { const c = anatContact(tc, S, np); nc += c; if (!c) break; if (np < (ANAT_P.lisPasses || 3)) anatLisserContact(tc, avant); }
  tc.forEach((o) => { o.userData.anat.pousse = null; }); ANAT.passes = np; return nc;
}

/* ══ SUIVI DE LA PEAU EN POSTURE ══ Le module suit le bassin (os Hips) ; la peau du périnée suit aussi les cuisses (skinning).
   Cinq sommets de peau réels servent d ancres (marge anale, périnée devant elle, côtés de la marge, ×2 pour les côtés) ; leur
   déplacement, exprimé dans le repère du bassin, est appliqué aux structures du bas avec un poids qui décroît en montant
   (100 % à la marge, 0 à 45 mm au-dessus) et vers les côtés (0 à 55 mm de la ligne médiane). Les os (repères fixes) ne bougent pas. */
function anatPostureAncres() {
  const m = ANAT.corps, P = m.geometry.attributes.position, R = ANAT.R, cibles = [[0, R.marge.y, R.marge.z], [0, R.marge.y + 3, R.marge.z + 28], [24, R.marge.y + 2, R.marge.z], [-24, R.marge.y + 2, R.marge.z], [0, R.marge.y + 4, R.marge.z - 22]];
  ANAT.ancresPeau = cibles.map((c) => { let b = -1, bd = 1e9; for (let k = 0; k < P.count; k++) { const d = (P.getX(k) * ANAT_MM - c[0]) ** 2 + (P.getY(k) * ANAT_MM - c[1]) ** 2 + (P.getZ(k) * ANAT_MM - c[2]) ** 2; if (d < bd) { bd = d; b = k; } }
    const v = new THREE.Vector3().fromBufferAttribute(P, b).multiplyScalar(ANAT_MM); return { k: b, repos: v, dist: Math.sqrt(bd) }; });
}
// déplacements actuels des ancres (mm, repère du bassin) ; null si posture neutre ou suivi coupé
function anatPostureLire() {
  if (ANAT.postureOff || !ANAT.ancresPeau) return null;
  const m = ANAT.corps, G = ANAT.groupe, inv = G.matrixWorld.clone().invert(), P = m.geometry.attributes.position; m.skeleton.update();
  return ANAT.ancresPeau.map((a) => { const v = new THREE.Vector3().fromBufferAttribute(P, a.k); m.applyBoneTransform(a.k, v); v.applyMatrix4(m.matrixWorld).applyMatrix4(inv).multiplyScalar(ANAT_MM); return [a.repos, v.sub(a.repos)]; });
}
/* Liaison de proximité (principe du « proximity wrap » / « skin wrap », mode décalage) : au repos, chaque sommet des structures du bas
   est lié à ses 6 sommets de peau les plus proches (poids = inverse du carré de la distance) ; en posture, il reçoit la moyenne pondérée
   de leurs déplacements (poids 1/(1+d²)^6), atténuée avec la profondeur sous la peau (complète à 8 mm, nulle à 45 mm). Peau candidate : périnée et fesses, |x| < 55 mm (les cuisses,
   très mobiles, sont exclues). Calculée une fois à la construction ; en posture, seuls les sommets de peau liés sont recalculés. */
function anatPostureLier() {
  const m = ANAT.corps, P = m.geometry.attributes.position, R = ANAT.R, C = [];
  for (let k = 0; k < P.count; k++) { const x = P.getX(k) * ANAT_MM, y = P.getY(k) * ANAT_MM, z = P.getZ(k) * ANAT_MM; if (Math.abs(x) < 55 && y > R.marge.y - 25 && y < R.marge.y + 70 && Math.abs(z - R.marge.z) < 80) C.push(k); }
  ANAT.nbPeauCand = C.length; const pas = Math.max(1, Math.ceil(C.length / (ANAT.wrapMax || Infinity))),   /* toute la peau candidate (avant : 4000 points sur ~6350 → écart jusqu à 16 mm en course) */ cand = Int32Array.from(C.filter((_, i) => i % pas === 0)), nc = cand.length, cp = new Float32Array(3 * nc);
  for (let i = 0; i < nc; i++) { cp[3 * i] = P.getX(cand[i]) * ANAT_MM; cp[3 * i + 1] = P.getY(cand[i]) * ANAT_MM; cp[3 * i + 2] = P.getZ(cand[i]) * ANAT_MM; }
  ANAT.peau = { cand, cp, D: new Float32Array(3 * nc) }; const K = ANAT.wrapK || 6, PW = ANAT.wrapPow || 6;   /* poids (1 + d²)^-6 : la peau la plus proche domine, les 6 voisins lissent (mesuré : écart max 16 → 2,5 mm, étirement au 99e centile 102 → 97 %) */
  ANAT.groupe.traverse((o) => {
    const m2 = o.userData && o.userData.anat; if (!o.isMesh || !m2 || !m2.repos || m2.type === 'fixe') return;
    const rp = m2.repos, n = rp.length / 3, ks = [], cs = [], ws = [], fs = [];
    for (let k = 0; k < n; k++) {
      const x = rp[3 * k] * ANAT_MM, y = rp[3 * k + 1] * ANAT_MM, z = rp[3 * k + 2] * ANAT_MM; if (y > R.marge.y + 70) continue;
      const bi = new Int32Array(K).fill(-1), bd = new Float64Array(K).fill(1e18);
      for (let i = 0; i < nc; i++) { const d = (cp[3 * i] - x) ** 2 + (cp[3 * i + 1] - y) ** 2 + (cp[3 * i + 2] - z) ** 2; if (d < bd[K - 1]) { let j = K - 1; while (j > 0 && bd[j - 1] > d) { bd[j] = bd[j - 1]; bi[j] = bi[j - 1]; j--; } bd[j] = d; bi[j] = i; } }
      const f = 1 - anatSm(8, 45, Math.sqrt(bd[0])); if (f < 1e-4) continue;   // suit pleinement la peau jusqu à 8 mm de profondeur, plus du tout au-delà de 45 mm [D]
      let sw = 0; const w = []; for (let j = 0; j < K; j++) { const q = 1 / Math.pow(1 + bd[j], PW); w.push(q); sw += q; }
      ks.push(k); fs.push(f); for (let j = 0; j < K; j++) { cs.push(bi[j]); ws.push(w[j] / sw); }
    }
    m2.lien = ks.length ? { K, k: Int32Array.from(ks), c: Int32Array.from(cs), w: Float32Array.from(ws), f: Float32Array.from(fs) } : null;
  });
}
// déplacements actuels des sommets de peau liés (mm, repère du bassin)
function anatPeauDepl() {
  const m = ANAT.corps, G = ANAT.groupe, inv = G.matrixWorld.clone().invert(), M = m.matrixWorld.clone().premultiply(inv), P = m.geometry.attributes.position, Q = ANAT.peau, v = new THREE.Vector3();
  for (let i = 0; i < Q.cand.length; i++) { v.fromBufferAttribute(P, Q.cand[i]); m.applyBoneTransform(Q.cand[i], v); v.applyMatrix4(M).multiplyScalar(ANAT_MM); Q.D[3 * i] = v.x - Q.cp[3 * i]; Q.D[3 * i + 1] = v.y - Q.cp[3 * i + 1]; Q.D[3 * i + 2] = v.z - Q.cp[3 * i + 2]; }
}
// déplacement à appliquer en un point (mm) : moyenne pondérée des ancres (inverse du carré de la distance), atténuée en hauteur et sur les côtés
function anatPostureDepl(x, y, z, D) {
  if (!D) return null; const R = ANAT.R, fy = 1 - anatSm(R.marge.y, R.marge.y + 45, y), fx = 1 - anatSm(25, 55, Math.abs(x)), f = fy * fx; if (f < 1e-4) return null;
  let sx = 0, sy = 0, sz = 0, sw = 0; for (const [p, d] of D) { const w = 1 / (100 + (x - p.x) ** 2 + (y - p.y) ** 2 + (z - p.z) ** 2); sx += d.x * w; sy += d.y * w; sz += d.z * w; sw += w; }
  return [f * sx / sw, f * sy / sw, f * sz / sw];
}
// Normales de sommets, tableaux bruts (même calcul que computeVertexNormals : normales de faces pondérées par l aire, puis normalisées).
// Les objets mobiles ne sont plus triés par sphère englobante (frustumCulled = false) : plus de sphère à recalculer.
function anatNormales(o) {
  const g = o.geometry; if (!g.index || !g.attributes.normal) { g.computeVertexNormals(); return; }
  if (o.frustumCulled) o.frustumCulled = false;
  const P = g.attributes.position.array, N = g.attributes.normal.array, I = g.index.array; N.fill(0);
  for (let t = 0; t < I.length; t += 3) { const a = 3 * I[t], b = 3 * I[t + 1], c = 3 * I[t + 2];
    const cx = P[c] - P[b], cy = P[c + 1] - P[b + 1], cz = P[c + 2] - P[b + 2], ax = P[a] - P[b], ay = P[a + 1] - P[b + 1], az = P[a + 2] - P[b + 2];
    const nx = cy * az - cz * ay, ny = cz * ax - cx * az, nz = cx * ay - cy * ax;
    N[a] += nx; N[a + 1] += ny; N[a + 2] += nz; N[b] += nx; N[b + 1] += ny; N[b + 2] += nz; N[c] += nx; N[c + 1] += ny; N[c + 2] += nz; }
  for (let k = 0; k < N.length; k += 3) { const l = Math.hypot(N[k], N[k + 1], N[k + 2]) || 1; N[k] /= l; N[k + 1] /= l; N[k + 2] /= l; }
  g.attributes.normal.needsUpdate = true;
}
// applique un état aux géométries, toujours depuis la position de repos (aucune dérive)
function anatDeformer(st) {
  const G = ANAT.groupe, R = ANAT.R, ch = anatChamp(st.plancher), K = anatKVol(st.vol), e = anatE(st.vol), s = 1 / ANAT_MM, ax = R.dir, MMv = ANAT_MM, zP = ANAT_P.zPub;
  const sE = ANAT_P.sE * Math.max(0, st.eas), sI = ANAT_P.sI * Math.max(0, 1 - st.ias), dJ = anatDJ(ch), t0 = performance.now(), touches = [], DP0 = anatPostureLire(), DP = DP0 && DP0.some((x) => x[1].lengthSq() > 0.01) ? DP0 : null; ANAT.postureDern = DP0; if (DP && ANAT.peau) anatPeauDepl();   // posture neutre : rien à suivre
  G.traverse((o) => {
    const m = o.userData && o.userData.anat; if (!o.isMesh || !m || !m.repos || m.type === 'fixe') return;
    const P = o.geometry.attributes.position, A = P.array, Rp = m.repos, n = P.count;
    if (m.type === 'rectum') {
      const nR1 = m.nR + 1, nL = m.nL;
      if (!m.cos) { m.cos = []; m.sin = []; for (let j = 0; j < nR1; j++) { const a = (j / m.nR) * Math.PI * 2; m.cos.push(Math.cos(a)); m.sin.push(Math.sin(a)); } }
      for (let i = 0; i <= nL; i++) {
        const c = m.c[i], w = m.cw[i] * anatWr(i / nL, st.plancher), cx = c.x, cy = c.y + w * ch.ly, cz = c.z + w * ch.cz * (zP - c.z), N = m.B && m.N[i], B = m.B[i];
        const t = i / nL, L = m.L[i], L2 = anatLum(L, t, K), Ro = m.Ro[i], Ro2 = Math.sqrt(Math.max(0, L2 * L2 + (0.78 / e) * (Ro * Ro - L * L)));   // aire de paroi conservée
        for (let j = 0; j < nR1; j++) { const k = i * nR1 + j, u = m.cos[j] * Ro2 * e, v = m.sin[j] * Ro2;
          A[3 * k] = (cx + N.x * u + B.x * v) * s; A[3 * k + 1] = (cy + N.y * u + B.y * v) * s; A[3 * k + 2] = (cz + N.z * u + B.z * v) * s; }
      }
    } else if (m.type === 'noeud') {
      if (!m.rel) { m.rel = new Float32Array(n * 3); for (let k = 0; k < n; k++) { m.rel[3 * k] = Rp[3 * k] * MMv - m.ctr0.x; m.rel[3 * k + 1] = Rp[3 * k + 1] * MMv - m.ctr0.y; m.rel[3 * k + 2] = Rp[3 * k + 2] * MMv - m.ctr0.z; } }
      const w = m.cw0 * anatWr(m.t, st.plancher), L = m.L0, L2 = anatLum(L, m.t, K), Ro = m.L0 + 3.2, Ro2 = Math.sqrt(Math.max(0, L2 * L2 + (0.78 / e) * (Ro * Ro - L * L))), d2 = Ro2 + (m.d - Ro);
      const c = m.c0, u = -m.dN * Math.cos(m.ang) * d2 * e, v = Math.sin(m.ang) * d2, cx = c.x + m.N0.x * u + m.B0.x * v, cy = c.y + w * ch.ly + m.N0.y * u + m.B0.y * v, cz = c.z + w * ch.cz * (zP - c.z) + m.N0.z * u + m.B0.z * v;
      for (let k = 0; k < n; k++) { A[3 * k] = (cx + m.rel[3 * k]) * s; A[3 * k + 1] = (cy + m.rel[3 * k + 1]) * s; A[3 * k + 2] = (cz + m.rel[3 * k + 2]) * s; }
    } else if (m.type === 'valve') {
      const c = m.c0, w = m.cw0 * anatWr(m.t, st.plancher), cx = c.x, cy = c.y + w * ch.ly, cz = c.z + w * ch.cz * (zP - c.z), L2 = anatLum(m.L0, m.t, K), N = m.N0, B = m.B0, T = m.T0;
      for (let k = 0; k < n; k++) { const r = L2 * m.F[k], u = Math.cos(m.A[k]) * r * e, v = Math.sin(m.A[k]) * r, h = m.H[k];
        A[3 * k] = (cx + T.x * h + N.x * u + B.x * v) * s; A[3 * k + 1] = (cy + T.y * h + N.y * u + B.y * v) * s; A[3 * k + 2] = (cz + T.z * h + N.z * u + B.z * v) * s; }
    } else if (m.type === 'sangle') {
      const nR1 = m.nR + 1, cs = m.c.map((c, i) => [c.x, c.y + m.cw[i] * ch.ly, c.z + m.cw[i] * ch.cz * (zP - c.z)]);
      let L0 = 0, L1 = 0; for (let i = 1; i < cs.length; i++) { L0 += m.c[i].distanceTo(m.c[i - 1]); L1 += Math.hypot(cs[i][0] - cs[i - 1][0], cs[i][1] - cs[i - 1][1], cs[i][2] - cs[i - 1][2]); }
      const f = 1 / Math.sqrt(L1 / L0); m.rapportLongueur = L1 / L0;                                           // section × longueur constante
      for (let k = 0; k < n; k++) { const i = Math.min(m.nL, Math.floor(k / nR1)), c = m.c[i], q = cs[i];
        A[3 * k] = (q[0] + (Rp[3 * k] * MMv - c.x) * f) * s; A[3 * k + 1] = (q[1] + (Rp[3 * k + 1] * MMv - c.y) * f) * s; A[3 * k + 2] = (q[2] + (Rp[3 * k + 2] * MMv - c.z) * f) * s; }
    } else if (m.type === 'anneau') {
      const actif = (m.muscle === 'eas' && sE > 0) || (m.muscle === 'ias' && sI > 0), lg = m.muscle === 'eas' ? 1 - sE : 1 + sI, hm = (m.h0 + m.h1) / 2, r2 = m.rIn * m.rIn;
      for (let k = 0; k < n; k++) {
        let x = Rp[3 * k] * MMv, y = Rp[3 * k + 1] * MMv, z = Rp[3 * k + 2] * MMv;
        if (actif) { const rx = x - R.marge.x, ry = y - R.marge.y, rz = z - R.marge.z, h = rx * ax.x + ry * ax.y + rz * ax.z, px = rx - ax.x * h, py = ry - ax.y * h, pz = rz - ax.z * h, rho = Math.hypot(px, py, pz), h2 = hm + (h - hm) * lg, f = rho > 1e-6 ? Math.sqrt(r2 + Math.max(0, rho * rho - r2) / lg) / rho : 1;
          x = R.marge.x + ax.x * h2 + px * f; y = R.marge.y + ax.y * h2 + py * f; z = R.marge.z + ax.z * h2 + pz * f; }   // volume conservé, rayon intérieur fixe : la lumière du canal ne change pas
        A[3 * k] = (x + dJ[0]) * s; A[3 * k + 1] = (y + dJ[1]) * s; A[3 * k + 2] = (z + dJ[2]) * s;
      }
    } else {
      const w = m.w; for (let k = 0; k < n; k++) { const z = Rp[3 * k + 2] * MMv; A[3 * k] = Rp[3 * k]; A[3 * k + 1] = Rp[3 * k + 1] + w[k] * ch.ly * s; A[3 * k + 2] = (z + w[k] * ch.cz * (zP - z)) * s; }
    }
    if (DP && m.lien && ANAT.peau && o.name !== 'OBTURATEUR_INTERNE_G' && o.name !== 'OBTURATEUR_INTERNE_D') { const L = m.lien, D = ANAT.peau.D; for (let q = 0; q < L.k.length; q++) { const k = L.k[q], f = L.f[q] * s; let x = 0, y = 0, z = 0; for (let j = 0, KL = L.K || 6; j < KL; j++) { const c = L.c[KL * q + j], w = L.w[KL * q + j]; x += D[3 * c] * w; y += D[3 * c + 1] * w; z += D[3 * c + 2] * w; } A[3 * k] += x * f; A[3 * k + 1] += y * f; A[3 * k + 2] += z * f; } }
    else if (DP && o.name !== 'OBTURATEUR_INTERNE_G' && o.name !== 'OBTURATEUR_INTERNE_D') { const rp = m.repos; for (let k = 0; k < n; k++) { const d = anatPostureDepl(rp[3 * k] * ANAT_MM, rp[3 * k + 1] * ANAT_MM, rp[3 * k + 2] * ANAT_MM, DP); if (d) { A[3 * k] += d[0] * s; A[3 * k + 1] += d[1] * s; A[3 * k + 2] += d[2] * s; } } }
    P.needsUpdate = true; touches.push(o);
  });
  const t1 = performance.now(); ANAT.contacts = anatContactLisse(touches.filter((o) => anatEnContact(o.name)));
  const t2 = performance.now(); for (const o of touches) { anatNormales(o); if (ANAT.diag) anatCouleurs(o); }
  ANAT.perf = performance.now() - t0; ANAT.perfDetail = { deformation: t1 - t0, contact: t2 - t1, normales: performance.now() - t2, objets: touches.length }; ANAT.dernier = Object.assign({}, st);
}

/* ══ REGISTRE DES PARAMÈTRES : modifiables sans toucher à la topologie (aucun sommet ajouté ni retiré) ══
   genre : 'physiologie' (réponse des tissus), 'rendu' (aspect seulement). La morphologie de repos (positions des structures)
   n'est volontairement PAS modifiable ici : elle est validée et sert de référence aux essais. Bornes = domaine documenté ou essayé. */
const ANAT_REGISTRE = {
  pRepos: { genre: 'physiologie', min: 30, max: 110, doc: 'pression anale de repos, mmHg [R : 67 ± 22]' },
  pSerrage: { genre: 'physiologie', min: 20, max: 160, doc: 'incrément de pression au serrage maximal, mmHg [R : 77 ± 49]' },
  partIAS: { genre: 'physiologie', min: 0.5, max: 0.9, doc: 'part du sphincter interne dans la pression de repos [R : 0,70 à 0,85]' },
  nPudendal: { genre: 'physiologie', min: 0, max: 1, doc: 'conduction du nerf pudendal (S2–S4) : commande volontaire, réflexe et tonique du sphincter externe ; 0 = section [D]' },
  nReleveur: { genre: 'physiologie', min: 0, max: 1, doc: 'conduction du nerf du releveur (S3–S4) : contraction du plancher pelvien ; 0 = section [D]' },
  nEnterique: { genre: 'physiologie', min: 0, max: 1, doc: 'circuit entérique de la paroi (réflexe recto-anal inhibiteur) ; 0 = réflexe absent [D]' },
  effortK: { genre: 'physiologie', min: 0, max: 0.5, doc: 'co-contraction du plancher pendant l effort physique d Aiko, par unité d intensité (0 = coupé) [E]' },
  respAmp: { genre: 'physiologie', min: 0, max: 0.2, doc: 'part du mouvement du plancher qui suit la respiration (0 = coupé) ; sens [R], amplitude [E]' },
  sympathique: { genre: 'physiologie', min: 0, max: 1.5, doc: 'commande nerveuse du sphincter interne (nerfs hypogastriques), 1 = normale [D]' },
  sE: { genre: 'physiologie', min: 0, max: 0.2, doc: 'raccourcissement du sphincter externe à la contraction [E]' },
  sI: { genre: 'physiologie', min: 0, max: 0.2, doc: 'allongement du sphincter interne relâché [E]' },
  czC: { genre: 'physiologie', min: 0, max: 0.25, doc: 'fermeture antéro-postérieure du hiatus à la contraction [R : 0,17]' },
  czR: { genre: 'physiologie', min: 0, max: 0.25, doc: 'ouverture antéro-postérieure au relâchement [D : 0,15]' },
  tenue: { genre: 'physiologie', min: 3, max: 30, doc: 'tenue d une contraction maximale, s [R : 13 ± 7]' },
  tauMonte: { genre: 'physiologie', min: 0.05, max: 2, doc: 'constante de montée des muscles striés, s [E]' },
  tauIas: { genre: 'physiologie', min: 0.3, max: 6, doc: 'constante du sphincter interne, s [E]' },
  volMax: { genre: 'physiologie', min: 50, max: 300, doc: 'volume rectal maximal accepté, mL [R : arrêt du test à 300]' },
  relief: { genre: 'rendu', min: 0, max: 1.5, doc: 'intensité du relief des tissus (cartes de normales)' },
  lumiere: { genre: 'rendu', min: 0, max: 2, doc: 'intensité de l éclairage d inspection' }
};
ANAT_P.relief = 1; ANAT_P.lumiere = 0;
function anatParametre(nom, valeur) {
  nom = Object.keys(ANAT_REGISTRE).find((k) => k.toLowerCase() === String(nom).toLowerCase()) || nom;   // la conversation met tout en minuscules
  const R = ANAT_REGISTRE[nom]; if (!R) return 'Paramètre inconnu : ' + nom + ' (connus : ' + Object.keys(ANAT_REGISTRE).join(', ') + ').';
  if (valeur == null) return nom + ' = ' + ANAT_P[nom] + ' (' + R.genre + ', ' + R.min + ' à ' + R.max + ') : ' + R.doc;
  const v = Math.min(R.max, Math.max(R.min, +valeur)); if (!isFinite(v)) return 'Valeur invalide.';
  ANAT_P[nom] = v;
  if (nom === 'czC') anatCalibrer();                  // la montée est recalculée pour garder l angle publié de 70°
  if (nom === 'relief' && ANAT.groupe) ANAT.groupe.traverse((o) => { const m = o.userData.matNormal || o.material; if (o.isMesh && m && m.normalMap) { if (m.userData.relief0 == null) m.userData.relief0 = m.normalScale.x; m.normalScale.setScalar(m.userData.relief0 * v); } });
  if (nom === 'lumiere') anatLumiere(v);
  ANAT.sale = true; return nom + ' = ' + v + (v !== +valeur ? ' (borné)' : '') + '.';
}
// éclairage d inspection : lumière douce attachée à la caméra, présente seulement en mode anatomique
function anatLumiere(k) {
  if (!ANAT.lumiere) { ANAT.lumiere = new THREE.DirectionalLight(0xffffff, 0); ANAT.lumiere.position.set(0.3, 0.4, 1); camera.add(ANAT.lumiere); camera.add(ANAT.lumiere.target); ANAT.lumiere.target.position.set(0, 0, -1); if (!camera.parent) scene.add(camera); }
  ANAT.lumiere.intensity = ANAT.actif ? k : 0;
}
// commande : 'repos' | 'contraction' | 'relachement'
function anatCommande(c) { ANAT.commande = c; ANAT.tC = 0; anatSauver(); }
function anatVolumeRectal(ml) {
  const v = Math.max(0, Math.min(ANAT_P.volMax, +ml || 0)), dv = v - ANAT.cible.vol; ANAT.cible.vol = v;
  if (dv > 0) { ANAT.rair = { t: 0, amp: Math.min(1, dv / ANAT_P.sens1), dur: 6 + 0.08 * dv };   // durée [E], croît avec le volume [R]
    ANAT.racr = { t: 0, amp: ANAT_P.racrAmp * Math.min(1, dv / ANAT_P.sens1) }; }   // réflexe recto-anal contractile : brève contraction du sphincter externe [R] ; amplitude et durée [E]
  anatSauver(); return v;
}
// mise à jour par image (appelée par la boucle principale) : ne fait rien tant que le mode anatomique est fermé
// plans de coupe dans le repère du bassin : sagittal (ligne médiane, on garde le côté droit), coronal (par la jonction anorectale,
// on garde l arrière), transversal (par l ampoule rectale, 40 mm au-dessus de la jonction, on garde le bas)
function anatPlan() {
  if (!ANAT.plan || !ANAT.groupe || !ANAT.R) return; ANAT.groupe.updateWorldMatrix(true, false); const G = ANAT.groupe, R = ANAT.R, t = ANAT.typeCoupe || 'sagittale';
  const nl = t === 'coronale' ? new THREE.Vector3(0, 0, -1) : t === 'transversale' ? new THREE.Vector3(0, -1, 0) : new THREE.Vector3(-1, 0, 0);
  const pl = t === 'coronale' ? new THREE.Vector3(0, 0, R.J.z / ANAT_MM) : t === 'transversale' ? new THREE.Vector3(0, (R.J.y + 40) / ANAT_MM, 0) : new THREE.Vector3();
  const n = nl.transformDirection(G.matrixWorld), q = pl.applyMatrix4(G.matrixWorld); ANAT.plan.setFromNormalAndCoplanarPoint(n, q);
}
// affichage par catégorie : muscle, rectum, organe, ligament, vaisseau, nerf, repere
function anatCategorie(cat, visible) { let n = 0; ANAT.groupe.traverse((o) => { if (o.isMesh && o.userData.anat && o.userData.anat.cat === cat) { o.visible = visible; n++; } }); ANAT.cache = ANAT.cache || {}; ANAT.cache[cat] = !visible; return n; }
function anatUpdate(dt) {
  if (!ANAT.actif || !ANAT.groupe || !ANAT.R) return;
  if (ANAT.coupe) anatPlan();
  const P = ANAT_P, e = ANAT.etat, lisse = (x, c, tau) => x + (c - x) * (1 - Math.exp(-dt / tau));
  if (ANAT.anim) {   // cycle de démonstration : repos 3 s, contraction 6 s, repos 4 s, relâchement 4 s
    ANAT.tAnim = (ANAT.tAnim + dt) % 17; const t = ANAT.tAnim, c = t < 3 ? 'repos' : t < 9 ? 'contraction' : t < 13 ? 'repos' : 'relachement';
    if (c !== ANAT.commande) { ANAT.commande = c; ANAT.tC = 0; }
  }
  ANAT.tC += dt;
  let pl = 0, ea = 0;
  if (ANAT.commande === 'poussee') pl = -1;   // poussée : descente et ouverture de l angle d abord, relâchement anal ensuite (voir ias)
  else if (ANAT.commande === 'contraction') { const fat = ANAT.tC > P.tenue ? Math.max(0.5, 1 - 0.5 * (ANAT.tC - P.tenue) / P.fatigue) : 1; pl = fat; ea = fat; }
  else if (ANAT.commande === 'relachement') pl = -1;
  // réflexe recto-anal contractile : montée 0,3 s, plateau, retour 1 s [E]
  if (ANAT.racr) { const r = ANAT.racr; r.t += dt; const env = r.t < 0.3 ? r.t / 0.3 : r.t < P.racrDur ? 1 : Math.max(0, 1 - (r.t - P.racrDur)); ea = Math.max(ea, r.amp * env); if (r.t > P.racrDur + 1) ANAT.racr = null; }
  // toux : contraction anticipée du sphincter externe et du plancher, qui précède la hausse de pression abdominale de 615 ms [R] ;
  // la pression abdominale elle-même n est pas simulée (aucune poussée vers le bas n est appliquée)
  if (ANAT.toux) { const r = ANAT.toux; r.t += dt; const fin = P.touxLatence + P.touxDur, env = r.t < 0.15 ? r.t / 0.15 : r.t < fin ? 1 : Math.max(0, 1 - (r.t - fin) / 0.4); ea = Math.max(ea, env); pl = Math.max(pl, 0.6 * env); if (r.t > fin + 0.4) ANAT.toux = null; }
  // Respiration : le plancher pelvien descend à l inspiration et remonte à l expiration, en phase avec le diaphragme [R] (IRM dynamique,
  // Talasz 2011). L amplitude du plancher n est pas donnée dans la source consultée : respAmp est une estimation [E] (0,06 → ± 1,5 mm).
  // Source du signal : la respiration réelle d Aiko (brPh, breathLvl), plus ample à l effort. Commande descendante seulement.
  if (P.respAmp > 0 && typeof breathLvl === 'function') { const br = Math.max(-2, Math.min(2, (breathLvl(brPh) - 0.5) * 2 * (typeof EFFORT !== 'undefined' && EFFORT.ampli ? EFFORT.ampli : 1))); ANAT.resp = br; pl = Math.max(-1, Math.min(1, pl - P.respAmp * br)); } else ANAT.resp = 0;
  // Commandes descendantes venues du corps et du cerveau d Aiko (jamais l inverse : rien ne remonte de ces régions vers sa pensée) :
  // - effort physique en cours (EFFORT.intensite, 0 à 1) : co-contraction tonique du plancher avec les abdominaux, proportionnelle [E] ;
  // - rire (geste « laugh ») : même contraction réflexe anticipée que la toux, par analogie [D] (hausse brusque de pression abdominale).
  if (P.effortK > 0 && typeof EFFORT !== 'undefined' && pl >= 0) { const pfm = typeof MUSC !== 'undefined' && MUSC.pret ? Math.max(0, MUSC.m.plancher.a - 0.1) / 0.4 : 0;   /* seulement la part AU-DESSUS du tonus de repos (≈ 0,08 debout) : le repos et la respiration sont déjà dans ce modèle */ pl = Math.min(1, pl + P.effortK * Math.max(0, Math.min(1, Math.max(EFFORT.intensite || 0, pfm)))); }   // + co-contraction du plancher calculée par les muscles (en phase avec les fessiers, pics en appui sur une jambe)
  { const rit = typeof gst !== 'undefined' && !!gst && ((gst.lib && gst.lib.body === 'laugh') || /^(laugh|giggle|laughbig)$/.test(gst.name || '')); if (rit && !ANAT.ritAvant && !ANAT.toux) { ANAT.toux = { t: 0 }; ANAT.sale = true; } ANAT.ritAvant = rit; }
  ea *= P.nPudendal; if (pl > 0) pl *= P.nReleveur;   // gains de conduction (voir « voies nerveuses fonctionnelles » plus bas)
  e.plancher = lisse(e.plancher, pl, Math.abs(pl) > Math.abs(e.plancher) ? P.tauMonte : P.tauDescend);
  /* VOIES NERVEUSES FONCTIONNELLES : chaque commande passe par le nerf construit qui la porte, avec un gain de conduction (1 = intact,
     0 = section). Volontaire, réflexe (toux, rire, recto-anal contractile) et effort vers le sphincter externe : nerf pudendal.
     Contraction du plancher (volontaire, effort, expiration) : nerf du releveur. Le relâchement et la descente sont passifs (non coupés).
     Réflexe recto-anal inhibiteur : circuit entérique intramural (aucun nerf extrinsèque : il persiste si les autres sont coupés [R]).
     Tonus de repos du sphincter interne : voie sympathique (paramètre « sympathique »). */
  e.eas = lisse(e.eas, ea, ea > e.eas ? P.tauMonte : P.tauDescend);
  e.vol = lisse(e.vol, ANAT.cible.vol, P.tauVol);
  let ias = e.vol >= P.sens1 ? 1 - (1 - P.iasConstant) * P.nEnterique : 1;
  if (ANAT.rair) { const r = ANAT.rair; r.t += dt; const env = r.t < 1 ? r.t : Math.max(0, 1 - (r.t - 1) / r.dur); ias = Math.min(ias, 1 - (1 - P.iasBrusque) * r.amp * env * P.nEnterique); if (r.t > r.dur + 1) ANAT.rair = null; }
  if (ANAT.commande === 'poussee' && e.plancher < -0.5) ias = Math.min(ias, 1 - P.relachementAnal);   // relâchement anal de 14 % [R], après la descente [R]
  e.ias = lisse(e.ias, ias, P.tauIas);
  const d = ANAT.dernier, eps = 3e-3; ANAT.tDef = (ANAT.tDef || 0) + dt; if (!ANAT.sale && ANAT.tDef < 1 / 30) return;
  { const D = anatPostureLire(), A0 = ANAT.postureDern; if (D && (!A0 || D.some((x, i) => x[1].distanceTo(A0[i][1]) > 0.5))) ANAT.sale = true; }   // la posture a changé
  if (!d || ANAT.sale || Math.abs(d.plancher - e.plancher) > 0.01 || Math.abs(d.eas - e.eas) > eps || Math.abs(d.ias - e.ias) > eps || Math.abs(d.vol - e.vol) > 0.5) { ANAT.sale = false; ANAT.tDef = 0; anatDeformer(e); }
}
// mode diagnostic : couleur = poids de mobilité (bleu fixe → rouge mobile) ; les repères osseux restent bleus
function anatCouleurs(o) {                                                    // une structure sans donnée de mobilité (ajoutée par 22b) est montrée attachée (0)
  const m = o.userData.anat, n = o.geometry.attributes.position.count;
  let C = o.geometry.getAttribute('color'); if (!C) { C = new THREE.BufferAttribute(new Float32Array(n * 3), 3); o.geometry.setAttribute('color', C); }
  for (let k = 0; k < n; k++) { const w = m.type === 'rectum' || m.type === 'sangle' ? m.cw[Math.min(m.nL, Math.floor(k / (m.nR + 1)))] : m.w ? m.w[k] : 0; C.setXYZ(k, w, 0.25 + 0.5 * (1 - Math.abs(2 * w - 1)), 1 - w); }
  C.needsUpdate = true;
}
function anatMateriaux() {
  if (!ANAT.matDiag) ANAT.matDiag = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  ANAT.groupe.traverse((o) => {
    if (!o.isMesh) return; if (!o.userData.matNormal) o.userData.matNormal = o.material;
    if (ANAT.diag) anatCouleurs(o);
    o.material = ANAT.diag ? ANAT.matDiag : o.userData.matNormal;
    o.material.clippingPlanes = ANAT.coupe ? [ANAT.plan] : null; o.material.needsUpdate = true;
  });
}
// Intégration dans Aiko : le groupe est un enfant de l os du bassin (hips) de SON squelette, créé au chargement du corps.
// Matrice locale fixe L = inverse de liaison de hips × matrice de liaison du corps (mode « attached » : la peau suit
// hips.matrixWorld × boneInverse × bindMatrix) ; le groupe suit donc le bassin exactement comme la peau qui y est attachée.
// Caché par défaut : afficher / cacher ne change que .visible, rien n est déchargé.
function anatInit() {
  try {
    if (ANAT.groupe || !vrm) return;
    let m = null; vrm.scene.traverse((o) => { if (o.isSkinnedMesh && o.name === 'Body_corps') m = o; });
    const hb = vrm.humanoid.getRawBoneNode('hips'); if (!m || !hb) return;
    const i = m.skeleton.bones.indexOf(hb); if (i < 0) return;
    const t0 = performance.now(), G = anatConstruire();
    G.matrixAutoUpdate = false; G.matrix.copy(m.skeleton.boneInverses[i]).multiply(m.bindMatrix);
    G.visible = false; hb.add(G); G.updateMatrixWorld(true);
    ANAT.groupe = G; ANAT.os = hb.name; ANAT.corps = m; ANAT.iOs = i;
    anatPreparer(); ANAT.tConstruction = performance.now() - t0;
    // plan de coupe sagittale : recalé sur la ligne médiane du bassin à chaque image où le groupe est dessiné
    const premier = G.children.find((o) => o.isMesh);
    if (premier) premier.onBeforeRender = () => { if (ANAT.coupe) anatPlan(); };
    // état conservé après rechargement
    let sv = null; try { sv = JSON.parse(localStorage.getItem('aiko.anatomie')); } catch (_) {}
    if (sv && sv.vue && sv.vue !== 'off') setTimeout(() => { try { anatomie(sv.vue); ANAT.diag = !!sv.diag; ANAT.anim = !!sv.anim; ANAT.commande = sv.commande || 'repos'; anatVolumeRectal(sv.vol || 0); ANAT.rair = null; anatMateriaux(); } catch (e) { console.warn('[Aiko] anatomie : restauration', e); } }, 0);
  } catch (e) { console.warn('[Aiko] anatomie pelvienne', e); }
}
function anatSauver() { try { localStorage.setItem('aiko.anatomie', JSON.stringify({ vue: !ANAT.actif ? 'off' : ANAT.coupe ? 'coupe ' + (ANAT.typeCoupe || 'sagittale') : 'anatomie', diag: ANAT.diag, anim: ANAT.anim, commande: ANAT.commande, vol: ANAT.cible.vol })); } catch (_) {} }
function anatCorpsTransparent(on) {
  vrm.scene.traverse((o) => {
    if (!o.isMesh || !o.material || Array.isArray(o.material) || (ANAT.groupe && (o.parent === ANAT.groupe))) return;
    const mt = o.material;
    if (on) { if (!mt.userData.anatSauve) mt.userData.anatSauve = { t: mt.transparent, o: mt.opacity, d: mt.depthWrite }; mt.transparent = true; mt.opacity = 0.16; mt.depthWrite = false; }
    else if (mt.userData.anatSauve) { const s = mt.userData.anatSauve; mt.transparent = s.t; mt.opacity = s.o; mt.depthWrite = s.d; delete mt.userData.anatSauve; }
    mt.needsUpdate = true;
  });
}
