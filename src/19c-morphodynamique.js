/* ══ MORPHODYNAMIQUE : la forme suit les muscles et la chair a de l'inertie (ventre, cuisses) ══
   1) MUSCLES QUI CHANGENT LA FORME : chaque muscle simulé (19a) a une région de peau (repère de repos du corps d'Aiko) ; quand il se contracte,
      son ventre musculaire gonfle le long de la normale (quelques mm), proportionnellement à son activation. Le cerveau ne touche aucun sommet :
      il commande des gestes → les muscles s'activent → la forme change.
   2) CHAIR AVEC INERTIE : ventre bas et cuisses (face interne et arrière, plus adipeuses) suivent les accélérations du bassin et des cuisses
      avec un ressort amorti propre à chaque tissu (même principe que la poitrine et les fesses, déjà calées sur des mesures).
   3) MATÉRIAUX PAR RÉGION : fréquence propre, amortissement, amplitude maximale et part adipeuse, indépendants et modifiables.
   Tout est 0 au repos : aucune forme ne change tant que rien ne bouge (proportions et géométrie validées intactes).
   Seules exclusions : les zones de la liste d'Aman (zoneListe, 04 : vulve, région périanale externe). Valeurs « approx » : choix de simulation, pas des mesures. */
const MORPHO_MAT = {   // f : fréquence propre (Hz), z : amortissement (fraction du critique), max : amplitude maxi (m), adipeux : part de graisse (0-1)
  ventre:  { f: 4.5, z: 0.28, max: 0.010, adipeux: 0.7, source: 'approx (graisse abdominale sous-cutanée, ordre de grandeur de la poitrine 3,5 Hz)' },
  cuisse:  { f: 5.5, z: 0.30, max: 0.008, adipeux: 0.6, source: 'approx (face interne et arrière des cuisses)' },
};
const MORPHO_MUS = [   // ids des muscles (19a) moyennés → canal du shader ; amplitude du gonflement à contraction maximale (m) — approx (gonflement visible d'un ventre musculaire : quelques mm)
  [['quadriceps_L'], 0.0035], [['quadriceps_R'], 0.0035], [['ischios_L'], 0.0025], [['ischios_R'], 0.0025],
  [['grand_fessier_L'], 0.0025], [['grand_fessier_R'], 0.0025], [['abdominaux_L', 'abdominaux_R'], 0.0018], [['erecteurs_L', 'erecteurs_R'], 0.0025]];
const MORPHO_COMPRESSION = { k: 0.5, source: 'approx : un vêtement de compression réduit le déplacement des tissus mous de la cuisse en course (Broatch et al., MSSE 2020 ; Gassier et al., Front. Sports 2025) ; facteur non mesuré ici' };
const MORPHO_SERRE = { ventre: /^(bas_(legging|jean|short)|maillot_|robe_moulante)/, cuisse: /^(bas_(legging|jean|short)|robe_moulante)/ };   // pièces moulantes qui tiennent la chair
const MORPHO_TONUS = 0.15;   // activation maxi de la station debout tranquille (mesurée < 0,15 par le test des muscles) : le maillage est sculpté avec ce tonus, seul l'effort au-delà change la forme — approx
const MORPHO = { on: false, uVet: { value: 1 }, uMus: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uJig: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] }, uMk: { value: 1 },
  r: { ventre: null, cuisseL: null, cuisseR: null }, act: new Float32Array(8), ms: 0, histo: [], mesh: null, os: null, vet: -1, vetN: 0, file: [], grille: null };
const MORPHO_GLSL_TETE = ZONE_LISTE_GLSL + 'uniform vec4 uMus[2]; uniform vec3 uJig[3]; uniform float uVet; attribute float aMorph;\n';   // aMorph = 1 sur le corps d'origine (0 sur les autres maillages de peau) ; sur un vêtement : sa part de suivi
const MORPHO_GLSL_VET = 'attribute vec3 aPC; attribute vec3 aNC;\n';
/* Zones calculées dans le repère de repos du corps (vêtement : position et normale du point de peau le plus proche) ; déplacement appliqué APRÈS le skinning,
   en mètres dans le monde : la peau et le tissu qui la couvre reçoivent exactement le même déplacement, quels que soient leurs poids d'os.
   uMus : gonflement (m) le long de la normale ; uJig : déplacement de la chair (m, monde). */
function morphoGLSL(vet) { return `
  {
    ${vet ? 'vec3 p_ = aPC, n_ = aNC; float ex_ = aMorph * uVet;' : 'vec3 p_ = position, n_ = normal; float ex_ = aMorph * (1.0 - zoneListe(position));'}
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
    mat3 mi_ = inverse(mat3(modelMatrix));
    transformed += mi_ * ((normalize(mat3(modelMatrix) * objectNormal) * d_ + j_) * ex_);
    #undef G_
    }
  }
`; }
const MORPHO_GLSL = morphoGLSL(false);
function morphoPatch(sh) {
  sh.uniforms.uMus = MORPHO.uMus; sh.uniforms.uJig = MORPHO.uJig; sh.uniforms.uVet = MORPHO.uVet;
  sh.vertexShader = MORPHO_GLSL_TETE + sh.vertexShader.replace('#include <skinning_vertex>', '#include <skinning_vertex>\n' + MORPHO_GLSL);   // juste après le skinning, avant les creux de contact (siège, toucher, sol)
}
/* vêtements : repère de repos propre à chaque pièce (quantification) → repère du corps, par les matrices de liaison du bassin (même squelette) ;
   puis, pour chaque sommet, le point de peau le plus proche (grille de 2,5 cm) : sa position, sa normale, et son exclusion (zones de la liste seulement),
   atténuée avec la distance (tissu à plus de ~4 cm de la peau : ne suit pas). Une pièce par image, pour ne pas figer l'affichage. */
const MORPHO_PROCHE = [0.025, 0.055];   // distance tissu - sommet de peau le plus proche (unités du maillage ≈ 2-4,4 cm, espacement des sommets compris) : suit entièrement / plus du tout — approx
function morphoGrille() {
  if (MORPHO.grille) return MORPHO.grille;
  const g = MORPHO.mesh.geometry, P = g.attributes.position, c = 0.03, H = new Map();
  for (let i = 0; i < P.count; i++) { const k = Math.floor(P.getX(i) / c) + ',' + Math.floor(P.getY(i) / c) + ',' + Math.floor(P.getZ(i) / c); let L = H.get(k); if (!L) H.set(k, L = []); L.push(i); }
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const ex = new Float32Array(P.count); for (let i = 0; i < P.count; i++) ex[i] = 1 - zoneListeJS(P.getX(i), P.getY(i), P.getZ(i));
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
      m.onBeforeCompile = (sh, r) => { if (prev) prev.call(m, sh, r); sh.uniforms.uMus = MORPHO.uMus; sh.uniforms.uJig = MORPHO.uJig; sh.uniforms.uVet = MORPHO.uVet;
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
/* déplacement voulu dans le monde (m) → déplacement dans le repère de repos du maillage (unités du maillage), à travers la chaîne de skinning de l'os
   (monde = modèle · bindInverse · os · boneInverse · bind · repos) : la chair bouge dans la bonne direction quelle que soit l'orientation des os */
const _mM = new THREE.Matrix4(), _mN = new THREE.Matrix3(), _mU = new THREE.Vector3(), _mV = new THREE.Vector3();
function morphoVersRepos(mesh, bo, xw, out) {
  const sk = mesh.skeleton, i = sk.bones.indexOf(bo); if (i < 0) return out.set(0, 0, 0);
  _mM.copy(mesh.matrixWorld).multiply(mesh.bindMatrixInverse).multiply(bo.matrixWorld).multiply(sk.boneInverses[i]).multiply(mesh.bindMatrix).invert();
  return out.copy(xw).applyMatrix3(_mN.setFromMatrix4(_mM));
}
function morphoTick(dt) {
  const zero = () => { MORPHO.uMus.value[0].set(0, 0, 0, 0); MORPHO.uMus.value[1].set(0, 0, 0, 0); for (const v of MORPHO.uJig.value) v.set(0, 0, 0); };
  if (!MORPHO.on || !(dt > 0) || window.__nomorpho || !MORPHO.mesh || !MORPHO.mesh.skeleton) { if (MORPHO.on) zero(); return; }
  const sk = MORPHO.mesh.skeleton;
  if (!MORPHO.os || MORPHO.os.sk !== sk) MORPHO.os = { sk, hips: sk.getBoneByName('Hips'), lUp: sk.getBoneByName('LeftUpLeg'), rUp: sk.getBoneByName('RightUpLeg') };   // os du maillage lui-même (pas les os normalisés)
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
  if (window.__morphoHisto && MORPHO.histo.length < 900) MORPHO.histo.push([+(R.ventre && R.ventre.x ? R.ventre.x.length() * 1000 : 0).toFixed(2), +(R.cuisseL && R.cuisseL.x ? R.cuisseL.x.length() * 1000 : 0).toFixed(2)]);
  MORPHO.ms = performance.now() - t0;
}
function morphoEtat() { const R = MORPHO.r, L = (s) => s && s.x ? +(s.x.length() * 1000).toFixed(2) : 0;
  return { actif: MORPHO.on, vetements: MORPHO.vetN, vetements_en_attente: MORPHO.file.length, gonflement_mm: Object.fromEntries(MORPHO_MUS.map(([ids, amp]) => [ids[0].replace(/_L$/, ids.length > 1 ? '' : '_L'), +(Math.max(0, ids.reduce((s, id) => s + (MUSC.m[id] ? MUSC.m[id].a : 0), 0) / ids.length - MORPHO_TONUS) / (1 - MORPHO_TONUS) * amp * 1000).toFixed(2)])), inertie_mm: { ventre: L(R.ventre), cuisseG: L(R.cuisseL), cuisseD: L(R.cuisseR) }, ms: +MORPHO.ms.toFixed(3) }; }
