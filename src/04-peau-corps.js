/* ── Peau réaliste : translucidité simulée (la lumière « déborde » chaudement dans l'ombre), pores, léger duvet ──
   Rendu seulement : les formes, morphs, vêtements et animations ne changent pas. */
let poreTex = null, roughTex = null;
/* Micro-relief de la peau (carte de détail répétée, recette des moteurs : Unreal « detail normal map », CryEngine « detail bump »),
   générée ici, sans fichier. Trois échelles, comme la vraie peau : (1) les PORES, petits creux serrés et irréguliers ; (2) les LIGNES
   de tension de la peau, fins sillons croisés en losanges (dermatoglyphes) ; (3) une légère ondulation. Une carte de RUGOSITÉ
   l'accompagne : plus mate au fond des pores et des sillons, plus satinée sur les plateaux — c'est ce qui casse le reflet et ôte
   l'aspect plastique (Unreal, personnage photoréaliste : « la rugosité augmente dans les pores et les rides »). L'ancienne carte (un seul
   semis de creux, 256 px) donnait un grain de crépi uniforme. */
function makePores() {
  const N = 512, h = new Float32Array(N * N), rg = new Float32Array(N * N);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const pit = (cx, cy, r, d, ro) => { const R = Math.ceil(r * 2.6);
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const q = (x * x + y * y) / (r * r); if (q > 6.5) continue;
      const X = (Math.floor(cx) + x + N) % N, Y = (Math.floor(cy) + y + N) % N, e = Math.exp(-q); h[Y * N + X] -= d * e; rg[Y * N + X] += ro * e; } };
  for (let i = 0; i < 9000; i++) { const big = rnd() < 0.08; pit(rnd() * N, rnd() * N, big ? 1.3 + rnd() * 0.9 : 0.55 + rnd() * 0.7, (big ? 0.7 : 0.35) * (0.5 + rnd()), 0.6); }   // pores : surtout fins, quelques-uns plus marqués
  // lignes de tension : deux familles de sillons croisés (±35°), ondulés, d'intensité variable — le losange de la peau
  for (const [ang, cnt] of [[0.61, 46], [-0.61, 46], [1.45, 18]]) {     // (ondulation commune à la famille ; lignes triées : la plus proche se trouve par dichotomie)
    const ca = Math.cos(ang), sa = Math.sin(ang), ph = rnd() * 6.28, amp = 2 + rnd() * 4;
    const L = []; for (let k = 0; k < cnt; k++) L.push({ off: rnd() * N, w: 0.5 + rnd() * 0.5, dep: (0.18 + rnd() * 0.3) * (window.__lineK ?? 0.55), ph2: rnd() * 6.28, fq: 0.035 + rnd() * 0.03 }); L.sort((p, q) => p.off - q.off);
    const offs = L.map((l) => l.off);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const u = x * ca + y * sa, v = ((-x * sa + y * ca - amp * Math.sin(u * 0.03 + ph)) % N + N) % N;
      let lo = 0, hi = offs.length; while (lo < hi) { const m = (lo + hi) >> 1; if (offs[m] < v) lo = m + 1; else hi = m; }
      for (const j of [lo - 1, lo, lo + 1]) { const l = L[(j + L.length) % L.length]; let dd = Math.abs(v - l.off); if (dd > N / 2) dd = N - dd; if (dd > 3 * l.w) continue;
        const sd = Math.sin(u * l.fq + l.ph2), fade = Math.max(0, 0.55 + 0.45 * Math.sin(u * 0.011 + l.ph2)) * (sd > 0 ? Math.pow(sd, 0.6) : 0), e = Math.exp(-(dd * dd) / (l.w * l.w)) * fade; h[y * N + x] -= l.dep * e; rg[y * N + x] += 0.45 * e; } } }
  for (let i = 0; i < N * N; i++) h[i] += (rnd() - 0.5) * 0.08;   // grain très fin
  const img = new ImageData(N, N), ri = new ImageData(N, N), k = 0.85;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N], dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
    let nx = -dx * k, ny = -dy * k, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const o = (y * N + x) * 4; img.data[o] = (nx * 0.5 + 0.5) * 255; img.data[o + 1] = (ny * 0.5 + 0.5) * 255; img.data[o + 2] = (nz * 0.5 + 0.5) * 255; img.data[o + 3] = 255;
    const r = Math.min(1, 0.86 + 0.22 * Math.min(1, rg[y * N + x])); ri.data[o] = ri.data[o + 1] = ri.data[o + 2] = r * 255; ri.data[o + 3] = 255;   // rugosité (canal vert lu par three.js) : 0,86 plateau → 1,08 pore (borné à 1)
  }
  const tex = (im) => { const cv = document.createElement('canvas'); cv.width = cv.height = N; cv.getContext('2d').putImageData(im, 0, 0);
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(window.__poreRep ?? 40, window.__poreRep ?? 40); t.colorSpace = THREE.NoColorSpace; return t; };
  roughTex = tex(ri);
  return tex(img);
}
const SKIN_WRAP = 'float hz_ = 1.0; vec3 ngG_ = vec3( 0.0, 0.0, 1.0 ); float zcG_ = 0.0;\n' + THREE.ShaderChunk.lights_physical_pars_fragment.replace(
  'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',
  `vec3 nS = normalize( geometryNormal - nDet_ );   // normale SANS les pores mais AVEC tous les reliefs du shader (aréoles, pubis…)
	float ndlB = dot( geometryNormal, directLight.direction ), ndlR = dot( nS, directLight.direction );
	vec3 ndlW = uSSS > 0.5 ? vec3( ndlR, mix( ndlR, ndlB, 0.55 ), ndlB ) : vec3( ndlB );   // Penner / FaceWorks : le rouge diffuse loin et ignore les pores, le bleu les suit
	vec3 wrapW = uWrap * ( uSSS > 0.5 ? mix( 0.7, 2.6, vCurv ) : 1.0 );   // plus la peau est courbée (doigts, oreilles, nez, bord des seins), plus la lumière déborde dans l'ombre
	vec3 irrW = clamp( ( ndlW + wrapW ) / ( 1.0 + wrapW ), 0.0, 1.0 );
	irrW *= irrW * ( 3.0 - 2.0 * irrW ) * 0.35 + 0.65;            // terminateur adouci, sans perdre d'énergie dans la lumière
	irrW *= directLight.color;
	reflectedLight.directDiffuse += irrW * BRDF_Lambert( material.diffuseColor );`)
  // Occlusion d'horizon du reflet (Marmoset, « horizon occlusion ») : quand la direction réfléchie rentre dans la surface réelle
  // (normale géométrique lisse), le reflet est éteint. Sans cela, le creux entre les cuisses, dont les normales de rendu sont
  // redressées vers l'avant, reflète l'environnement à pleine force sous un regard rasant et la peau vire au blanc.
  // Appliquée uniquement à l'entrejambe et à la vulve : ailleurs le facteur vaut 1, rien ne change.
  // Occlusion du reflet (uSoK) : la peau tournée vers le bas entre les cuisses ne voit presque pas la pièce (les cuisses la masquent) ;
  // son reflet de l'environnement et des lumières est réduit à 10 %.
  .replace('reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );', 'reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material ) * hz_ * mix( 1.0, saturate( 1.0 + uHzK * dot( directLight.direction, ngG_ ) ), zcG_ );')
  .replace('reflectedLight.indirectSpecular += radiance * singleScattering;', 'reflectedLight.indirectSpecular += radiance * singleScattering * hz_;')
  .replace('reflectedLight.indirectSpecular += multiScattering * cosineWeightedIrradiance;', 'reflectedLight.indirectSpecular += multiScattering * cosineWeightedIrradiance * hz_;');
const SKIN_TONE = 0xe4bea2;                 // teint hâlé et chaud de l'image de référence d'Aiko (multiplie la texture de peau ; avant 0xf7e2d4, plus pâle)

// Chair qui s'écrase au contact du sol : un point de peau qui passerait sous le sol y est posé, et la chair
// déborde un peu sur les côtés (fesses et cuisses assises ou allongées, genoux, hanches).
const HAIR_COL = { value: new THREE.Color(0.20, 0.13, 0.09) };   // cuir chevelu couvert (lu sur la texture des cheveux)
const SKIN_AVG = { value: new THREE.Color(0.86, 0.66, 0.56) };
const MONS = { uShB: { value: 0.004 }, uPeriP: { value: window.__periP ?? 1.0 }, uHzK: { value: window.__hzK ?? 3.0 }, uSoK: { value: window.__soK ?? 0.1 }, uSaaK: { value: window.__saaK ?? 12.0 }, UT: { value: new THREE.Vector3(0.91, 0.88, 0.87) }, VEIN: { value: 1.0 }, LIFT: { value: 0.0 }, PIG: { value: 0.0 }, PORE: { value: 0.0 }, MOT: { value: 1.7 }, uShK: { value: window.__shk ?? 0.42 }, uWrap: { value: new THREE.Vector3(0.13, 0.095, 0.082) }, LIPY: { value: 1.40 }, LIPS: { value: 0.7 }, IW: { value: 0.018 }, MO: { value: 0.8 }, MS: { value: 0.0 }, MB: { value: new THREE.Vector3(0.006, 0.0022, 0.0022) }, MW: { value: 0.0026 }, MY0: { value: -0.100 }, MY1: { value: -0.082 }, MC: { value: new THREE.Color(0.30, 0.16, 0.14) }, CLF: { value: new THREE.Vector3(0.68, 0.63, 0.60) }, DESAT: { value: window.__desat ?? 0.18 } }; window.__MONS = MONS;
const AREO = { uNL: { value: new THREE.Vector3(9, 9, 9) }, uNR: { value: new THREE.Vector3(9, 9, 9) }, uAR: { value: 0.03 }, uAS: { value: 1.0 } };   // aréoles : centres (espace de repos), rayon, intensité   // remplacée par la moyenne réelle de sa texture
/* Détail de peau sur TOUT le corps (le visage avait déjà ses taches de rousseur) : grain de beauté rares, taches de rousseur en semis
   irréguliers, marbrure de couleur très douce. Calculé dans le repère de repos du corps : chaque tache reste à sa place quand elle bouge.
   Partout, aréoles comprises, sauf les zones de la liste d'Aman (zoneListe) ; uFreck/uMole/uMot à 0 = comme avant. */
/* ZONES DE LA LISTE (vulve, région périanale externe ; le reste de la liste est interne) — seules zones exclues, nulle part ailleurs.
   Repère de repos du corps d'origine. Région périanale externe : peau à moins de 5 cm de la marge anale (définition clinique) ; marge relevée
   sur ce maillage (22 : 0, 163, -92 mm modèle = 0 ; 0,1955 ; -0,110). Vulve (mont du pubis, lèvres, clitoris, vestibule) : de la fourchette
   (z ≈ -0,06, fin du périnée plat) au haut du mont (y ≈ 0,33, ~3 cm au-dessus de la symphyse relevée en 22), demi-largeur 4,5 cm en bas → 8,5 cm en haut — approx. */
const ZONE_LISTE_GLSL = `float zoneListe(vec3 p) {
  float pa = 1.0 - smoothstep(0.063, 0.072, distance(p, vec3(0.0, 0.1955, -0.110)));
  float w = mix(0.045, 0.085, smoothstep(0.2, 0.33, p.y));
  float vu = (1.0 - smoothstep(w, w + 0.01, abs(p.x))) * smoothstep(-0.07, -0.06, p.z) * smoothstep(0.15, 0.17, p.y) * (1.0 - smoothstep(0.33, 0.35, p.y));
  return max(pa, vu);
}
`;
function zoneListeJS(x, y, z) {
  const sm = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const pa = 1 - sm(0.063, 0.072, Math.hypot(x, y - 0.1955, z + 0.110)), w = 0.045 + 0.04 * sm(0.2, 0.33, y);
  const vu = (1 - sm(w, w + 0.01, Math.abs(x))) * sm(-0.07, -0.06, z) * sm(0.15, 0.17, y) * (1 - sm(0.33, 0.35, y));
  return Math.max(pa, vu);
}
// Lumière de la PEAU seulement (la maison garde son éclairage) : moins de lumière d'ambiance uniforme, un peu plus de lumière directe —
// c'est ce qui donne le modelé de la référence (ombres de forme, reflets) sans assombrir la pièce. 1 / 1 = comme avant.
const PEAU_L = { uAmbK: { value: window.__ambK ?? 0.42 }, uDirK: { value: window.__dirK ?? 1.35 } };
const PEAU_Q = { uFreck: { value: window.__freck ?? 0.55 }, uMole: { value: window.__mole ?? 0.8 }, uMot: { value: window.__mot ?? 1.0 } };
const PEAU_Q_GLSL = `  {
    float ex_ = vMons.z > 0.1 ? 0.259 * (1.0 - zoneListe(vRest)) : 1.0;   // corps d'origine (vMons.z > 0,1) : 0,259 = intensité validée (l'ancien masque la réduisait à ce niveau partout) ; plus aucune exclusion hors liste
    if (ex_ > 0.001) {
      float n1_ = vn3(vRest * 160.0), n2_ = vn3(vRest * 370.0 + 17.0), zo_ = smoothstep(0.30, 0.80, vn3(vRest * 7.0 + 3.0));
      float fr_ = smoothstep(0.74, 0.92, n1_ * 0.55 + n2_ * 0.45) * (0.35 + 0.65 * zo_);
      diffuseColor.rgb *= 1.0 - uFreck * ex_ * fr_ * vec3(0.22, 0.30, 0.38);
      float mo_ = smoothstep(0.972, 0.99, vn3(vRest * 62.0 + 41.0)) * smoothstep(0.55, 0.9, vn3(vRest * 600.0 + 5.0) * 0.5 + 0.5);
      diffuseColor.rgb *= 1.0 - uMole * ex_ * mo_ * vec3(0.42, 0.50, 0.56);
      float bl_ = vn3(vRest * 9.0 + 7.0) - 0.5, bl2_ = vn3(vRest * 40.0 + 11.0) - 0.5;
      diffuseColor.rgb *= 1.0 + uMot * ex_ * (bl_ * vec3(0.07, -0.005, -0.035) + bl2_ * vec3(0.035, 0.02, 0.012));
    }
  }`;
/* RELIEF ANATOMIQUE (sans toucher au maillage) : ligne blanche et bords des grands droits, intersections tendineuses, pli de l'aine,
   épine iliaque, clavicules et creux sous-claviculaire, fourchette sternale, rotule, creux sous la rotule, vaste interne, crête du tibia,
   rebord costal, bord de l'oblique externe, sillon entre droit fémoral et vaste externe.
   Chaque relief est un trait posé sur la surface AVANT du corps au repos (repère du maillage, relevé sur le modèle d'Aiko) : hauteur en
   gaussienne autour du trait, puis la lumière est déviée par le gradient de cette hauteur (méthode « surface gradient », Mikkelsen 2010).
   Symétrique gauche/droite. Seulement sur le corps d'origine d'Aiko (62 437 sommets) ; uRelief = 0 → comme avant. */
const RELIEF_DEF = [
  [0,0.475,0.0821,0.007,0,0.54,0.09,-0.0022],
  [0,0.54,0.09,0.007,0,0.6,0.1135,-0.0022],
  [0.07,0.36,0.0966,0.013,0.075,0.45,0.0816,-0.0018],
  [0.075,0.45,0.0816,0.013,0.085,0.53,0.0802,-0.0018],
  [0.085,0.53,0.0802,0.013,0.1,0.6,0.1293,-0.0018],
  [0.012,0.512,0.0837,0.008,0.04,0.515,0.0846,-0.001],
  [0.04,0.515,0.0846,0.008,0.068,0.508,0.0793,-0.001],
  [0.012,0.562,0.095,0.008,0.045,0.566,0.0995,-0.001],
  [0.045,0.566,0.0995,0.008,0.076,0.556,0.0955,-0.001],
  [0.13,0.33,0.0771,0.012,0.06,0.27,0.094,-0.0016],
  [0.135,0.335,0.0758,0.015,0.135,0.335,0.0758,0.0014],
  [0.02,0.93,-0.1753,0.009,0.06,0.927,0.0334,0.0026],
  [0.06,0.927,0.0334,0.009,0.1,0.925,0.0275,0.0026],
  [0.1,0.925,0.0275,0.009,0.14,0.918,0.052,0.0026],
  [0.14,0.918,0.052,0.009,0.175,0.905,0.0562,0.0026],
  [0.06,0.911,0.0626,0.013,0.1,0.909,0.0778,-0.0012],
  [0.1,0.909,0.0778,0.013,0.14,0.902,0.1025,-0.0012],
  [0.14,0.902,0.1025,0.013,0.175,0.889,0.0945,-0.0012],
  [0.0,0.955,-0.1545,0.012,0.0,0.955,-0.1545,-0.003],
  [0.215,-0.3,0.007,0.022,0.215,-0.3,0.007,0.0042],
  [0.193,-0.345,-0.0226,0.012,0.193,-0.345,-0.0226,-0.0026],
  [0.24,-0.345,-0.0101,0.012,0.24,-0.345,-0.0101,-0.0026],
  [0.172,-0.245,0.0151,0.022,0.172,-0.245,0.0151,0.003],
  [0.226,-0.37,-0.0139,0.008,0.24,-0.48,-0.022,0.0015],
  [0.012,0.612,0.1204,0.012,0.06,0.6,0.1223,-0.0012],
  [0.06,0.6,0.1223,0.012,0.11,0.578,0.103,-0.0012],
  [0.135,0.58,0.0983,0.016,0.142,0.48,0.0402,-0.0014],
  [0.142,0.48,0.0402,0.016,0.14,0.38,0.0697,-0.0014],
  [0.2,0.14,0.0702,0.013,0.205,0.0,0.0513,-0.0011],
  [0.205,0.0,0.0513,0.013,0.212,-0.17,0.0291,-0.0011]];   // [xA, yA, zA, sigma, xB, yB, zB, amplitude] (unités du maillage ; 1 cm ≈ 0,012)
const RELIEF_N = 30;
const PEAU_R = { uRelief: { value: 0 }, uRA: { value: RELIEF_DEF.map((f) => new THREE.Vector4(f[0], f[1], f[2], f[3])) }, uRB: { value: RELIEF_DEF.map((f) => new THREE.Vector4(f[4], f[5], f[6], f[7])) }, uRk: { value: 1 } };
const PEAU_R_GLSL = `  if (uRelief > 0.001) {
    vec3 pr_ = vec3(abs(vRest.x), vRest.y, vRest.z); float h_ = 0.0;
    for (int i = 0; i < ${RELIEF_N}; i++) {
      vec4 A = uRA[i], B = uRB[i]; vec2 ab = B.xy - A.xy, ap = pr_.xy - A.xy; float t = clamp(dot(ap, ab) / max(dot(ab, ab), 1e-8), 0.0, 1.0);
      vec2 d = ap - ab * t; float zc = mix(A.z, B.z, t);
      h_ += B.w * exp(-dot(d, d) / (2.0 * A.w * A.w)) * smoothstep(zc - 0.045, zc - 0.02, pr_.z);
    }
    h_ *= uRelief * uRk * (vMons.z > 0.1 ? 0.259 * (1.0 - zoneListe(vRest)) : 1.0);   // même intensité qu'avant ; seules les zones de la liste sont exclues
    vec3 sx_ = dFdx(-vViewPosition), sy_ = dFdy(-vViewPosition), r1_ = cross(sy_, normal), r2_ = cross(normal, sx_);
    float det_ = dot(sx_, r1_); vec3 g_ = sign(det_) * (dFdx(h_) * r1_ + dFdy(h_) * r2_);
    normal = normalize(abs(det_) * normal - g_);
  }`;
const SQ = { uFloor: { value: 0 }, uHip: { value: new THREE.Vector2() }, uSquash: { value: 1 },
  // ASSISE : la chair qui passerait dans le siège s'y aplatit et déborde sur les côtés (même loi que le sol). uSeat = hauteur du siège en monde,
  // centre (x, z) sous le bassin, poids (0 = rien) ; uSeatR = rayon de la zone d'appui (m), et bande de hauteur AU REPOS du maillage où
  // l'effet s'applique (fesses et arrière des cuisses : ni les mollets ni les pieds, qui descendent plus bas que le siège)
  uSeat: { value: new THREE.Vector4(0, 0, 0, 0) }, uSeatR: { value: new THREE.Vector3(0.26, 0, 0) } };
// Contact : la chair se creuse sous le doigt ou la paume, et un bourrelet se forme autour (le volume ne disparait pas).
// uTc = centre du contact en monde (xyz) + profondeur en m (w) ; uTn = direction d'enfoncement (xyz) + rayon en m (w).
// Rayon a 0 : aucun effet, donc tout fonctionne comme avant tant que personne ne touche.
const TOUCH = { uTc: { value: [0, 1, 2].map(() => new THREE.Vector4(0, 0, 0, 0)) }, uTn: { value: [0, 1, 2].map(() => new THREE.Vector4(0, 0, 0, 0)) } };   // (un Vector4 neuf vaut w = 1 : rayon de 1 m, calcule pour rien)   // 0 : ton doigt ; 1, 2 : SES mains (gauche, droite) quand elle se touche
window.__TOUCH = TOUCH;
function squashPatch(sh) {
  Object.assign(sh.uniforms, SQ);
  Object.assign(sh.uniforms, TOUCH);
  sh.uniforms.uSkinAvg = SKIN_AVG;
  sh.uniforms.uHair = HAIR_COL;
  Object.assign(sh.uniforms, AREO);
  Object.assign(sh.uniforms, MONS);
  sh.uniforms.uSSS = SSS_ON; sh.uniforms.AWR = AREO_WR; Object.assign(sh.uniforms, PEAU_Q, PEAU_R, PEAU_L);
  sh.fragmentShader = ZONE_LISTE_GLSL + 'uniform float uAmbK; uniform float uDirK; uniform float uFreck; uniform float uMole; uniform float uMot; uniform float uRelief; uniform float uRk; uniform vec4 uRA[' + RELIEF_N + ']; uniform vec4 uRB[' + RELIEF_N + '];\nfloat vn3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float n=dot(i,vec3(1.0,57.0,113.0)); vec4 a=fract(sin(vec4(n,n+1.0,n+57.0,n+58.0))*43758.5453), b=fract(sin(vec4(n+113.0,n+114.0,n+170.0,n+171.0))*43758.5453); vec4 k=mix(vec4(a.x,a.z,b.x,b.z), vec4(a.y,a.w,b.y,b.w), f.x); vec2 l=mix(k.xz,k.yw,f.y); return mix(l.x,l.y,f.z); }\nvec3 nDet_ = vec3(0.0); uniform float uSSS; uniform float AWR; varying float vCurv; varying float vCleft; varying float vUni; varying float vScalp; uniform vec3 uSkinAvg; uniform vec3 uHair; varying float vAreo; varying vec3 vRest; varying vec3 vMons; uniform vec3 uWrap; uniform float uShB; uniform float PORE; uniform vec3 UT; uniform float VEIN; uniform float LIFT; uniform float PIG; uniform float uPeriP; uniform float uHzK; uniform float uSoK; uniform float uSaaK; varying vec3 vNg; uniform float MOT; uniform float uShK; uniform float LIPY; uniform float LIPS; uniform float MW; uniform float IW; uniform float MO; uniform float MS; uniform vec3 MB; uniform float MY0; uniform float MY1; uniform vec3 MC; uniform vec3 CLF; uniform float DESAT; uniform vec3 uNL; uniform vec3 uNR; uniform float uAR; uniform float uAS;\n' + sh.fragmentShader
    .replace('#include <map_fragment>', '#include <map_fragment>\n' + PEAU_Q_GLSL + '\n  if (DESAT > 0.0) { float lum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(lum), DESAT); }\n  if (vRest.y > LIPY && abs(vRest.x) < 0.11) { float rd = smoothstep(0.16, 0.38, diffuseColor.r - max(diffuseColor.g, diffuseColor.b)); diffuseColor.rgb = mix(diffuseColor.rgb, uSkinAvg * vec3(0.92, 0.60, 0.60), rd * LIPS); }\n  if (vAreo > 0.5) { vec3 D1 = vRest - uNL, D2 = vRest - uNR; vec3 D = dot(D1, D1) < dot(D2, D2) ? D1 : D2; float d = length(D); float ang = atan(D.y, D.x); float h1 = fract(sin(floor(ang * 2.2) * 91.7) * 4375.85), h2 = fract(sin(floor(ang * 2.2 + 1.0) * 91.7) * 4375.85); float edge = mix(h1, h2, smoothstep(0.0, 1.0, fract(ang * 2.2))); float R = uAR * (0.86 + 0.1 * edge); float a = (1.0 - smoothstep(R * 0.74, R * 1.02, d)) * uAS; vec3 g = floor(vRest * 900.0); float mot = fract(sin(dot(g, vec3(12.9898, 78.233, 37.719))) * 43758.5453); float rad = fract(sin(floor(ang * 26.0) * 12.989) * 4375.85); vec3 cA = uSkinAvg * vec3(0.71, 0.50, 0.51) * (0.95 + 0.07 * mot) * mix(0.9, 1.04, smoothstep(0.18, 0.85, d / uAR)) * (1.0 - 0.05 * rad * (1.0 - smoothstep(0.2, 0.6, d / uAR))); vec3 gc = floor(vRest * 190.0); float hb = fract(sin(dot(gc, vec3(7.13, 157.1, 113.3))) * 43758.5453); float ring = step(0.42, d / uAR) * (1.0 - step(0.86, d / uAR)); vec3 cc = (fract(vRest * 190.0) - 0.5); float bump = ring * step(0.9, hb) * (1.0 - smoothstep(0.12, 0.3, length(cc))); cA *= 1.0 + 0.14 * bump; float nr = uAR * 0.22; float nz = 1.0 - smoothstep(nr * 0.7, nr * 1.1, d); vec3 cN = uSkinAvg * vec3(0.56, 0.33, 0.35) * (1.0 + 0.04 * (1.0 - smoothstep(0.0, nr * 0.5, d))); diffuseColor.rgb = mix(diffuseColor.rgb, mix(cA, cN, nz), max(a, nz * uAS)); }\n  diffuseColor.rgb = mix(diffuseColor.rgb, uHair * (0.8 + 0.4 * fract(sin(dot(floor(vViewPosition.xy * 900.0), vec2(12.9898, 78.233))) * 43758.5453)), clamp(vScalp, 0.0, 1.0));\n  diffuseColor.rgb = mix(diffuseColor.rgb, uSkinAvg * UT * (0.97 + 0.06 * dot(diffuseColor.rgb, vec3(0.333))), clamp(vUni, 0.0, 1.0) * 0.9);\n  diffuseColor.rgb *= mix(vec3(1.0), CLF, clamp(vCleft, 0.0, 1.0));\n  if (vMons.z > 0.3) { float pig = (1.0 - smoothstep(0.003, 0.024, abs(vMons.x))) * (1.0 - smoothstep(-0.108, -0.066, vMons.y)) * smoothstep(0.3, 0.5, vMons.z); diffuseColor.rgb *= mix(vec3(1.0), vec3(0.80, 0.68, 0.64), pig * PIG); }\n  { float dB = min(distance(vRest, uNL), distance(vRest, uNR)); float wz = (1.0 - smoothstep(0.07, 0.13, dB)) * smoothstep(uAR * 1.05, uAR * 1.5, dB); if (wz > 0.0) { vec3 q = vRest * 55.0; float ln = abs(sin(q.x * 1.1 + 1.7 * sin(q.y * 0.9 + q.z * 0.6)) * sin(q.y * 0.7 + 1.3 * sin(q.x * 0.8))); float vn = (1.0 - smoothstep(0.0, 0.07, ln)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.86, 0.93, 0.98), vn * wz * VEIN); } }\n  { vec3 pm = vRest * 38.0; float m1 = sin(pm.x * 1.3 + sin(pm.y * 1.7 + pm.z)) * sin(pm.y * 1.1 + sin(pm.z * 1.9 + pm.x)) * sin(pm.z * 1.5 + sin(pm.x * 1.3)); vec3 pg = floor(vRest * 1400.0); float m2 = fract(sin(dot(pg, vec3(12.9898, 78.233, 37.719))) * 43758.5453) - 0.5; float pm_ = ( 1.0 - smoothstep( 0.025, 0.055, abs( vRest.x ) ) ) * smoothstep( 0.10, 0.13, vRest.y ) * ( 1.0 - smoothstep( 0.24, 0.28, vRest.y ) ) * ( 1.0 - smoothstep( -0.04, -0.01, vRest.z ) ); float mo_ = MOT * ( 1.0 - uPeriP * pm_ ); diffuseColor.rgb *= vec3(1.0 + 0.045 * m1 * mo_, 1.0 - 0.012 * m1 * mo_, 1.0 - 0.02 * m1 * mo_) * (1.0 + 0.035 * m2 * mo_); }\n  if (vMons.z > 0.8) { float ax = abs(vMons.x); float up = 1.0 - smoothstep(MY0, MY1, vMons.y); float core = (1.0 - smoothstep(MW * 0.2, MW, ax)) * up; float halo = (1.0 - smoothstep(0.0, MW * 4.0, ax)) * (1.0 - smoothstep(MY0 - 0.004, MY1 + 0.012, vMons.y)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.80, 0.68, 0.65), halo * 0.5 * MO); diffuseColor.rgb = mix(diffuseColor.rgb, MC, core * 0.55 * MO); }')
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  if (vMons.z > 0.3) { float ax = abs(vMons.x), gz = smoothstep(0.3, 0.58, vMons.z) * smoothstep(-0.124, -0.110, vMons.y); const float MZ = 1.0; vec2 q = vec2(ax, vMons.y), A = vec2(0.016, -0.104), B = vec2(0.135, 0.005), ab = B - A; float t = clamp(dot(q - A, ab) / dot(ab, ab), 0.0, 1.0); float dI = length(q - (A + ab * t)); float h = MB.x * exp(-(pow(ax * 1.1, 2.0) + pow(vMons.y + 0.074, 2.0)) / (0.028 * 0.028)) - MB.y * exp(-pow(dI / IW, 2.0)) * smoothstep(0.0, 0.15, t) * (1.0 - smoothstep(0.7, 1.0, t)) - MS * exp(-pow((vMons.y + 0.040 + 2.6 * ax * ax) / 0.009, 2.0)) * (1.0 - smoothstep(0.05, 0.10, ax)) - MB.z * exp(-pow(ax / (MW * 1.3), 2.0)) * (1.0 - smoothstep(MY0, MY1, vMons.y))  * MZ; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 R1 = cross(sy, normal), R2 = cross(normal, sx); float det = dot(sx, R1); vec3 ng = normalize(cross(sx, sy)); float face = smoothstep(0.18, 0.5, abs(dot(normal, normalize(vViewPosition)))) * smoothstep(0.25, 0.6, abs(dot(ng, normalize(vViewPosition)))) * smoothstep(0.55, 0.85, abs(dot(ng, normal))); vec3 g = sign(det) * (dFdx(h) * R1 + dFdy(h) * R2); float gl = length(g), gm = abs(det) * 0.9; if (gl > gm) g *= gm / gl; normal = normalize(abs(det) * normal - g * face * gz); normal = normalize(mix(normal, normalize(vViewPosition), LIFT * smoothstep(0.3, 0.58, vMons.z))); }')
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  { float zu = clamp(vUni, 0.0, 1.0); if (zu > 0.01) { float bas = max(0.0, dot(normal, (viewMatrix * vec4(0.0, -1.0, 0.0, 0.0)).xyz)); diffuseColor.rgb *= 1.0 + 0.75 * zu * bas; } }\n  if (vAreo > 0.5 && AWR > 0.0) { vec3 D1 = vRest - uNL, D2 = vRest - uNR; vec3 D = dot(D1, D1) < dot(D2, D2) ? D1 : D2; float d = length(D), ang = atan(D.y, D.x), r = d / uAR; float m = (1.0 - smoothstep(0.82, 1.05, r)) * uAS; if (m > 0.001) { float n1 = vn3(vRest * 520.0), n2 = vn3(vRest * 1300.0); float p1 = ang * 26.0 + 5.0 * n1; float w = sin(p1) * 0.7 * (1.0 - smoothstep(0.10, 0.34, r)) * (1.0 - smoothstep(0.35, 0.9, fwidth(p1))) + (n1 - 0.5) * 1.5 + (n2 - 0.5) * 0.8; vec3 gc = floor(vRest * 190.0); float hb = fract(sin(dot(gc, vec3(7.13, 157.1, 113.3))) * 43758.5453); vec3 cc = fract(vRest * 190.0) - 0.5; float tub = step(0.42, r) * (1.0 - step(0.86, r)) * step(0.9, hb) * (1.0 - smoothstep(0.0, 0.3, length(cc))); float h = (0.00005 * w + 0.00018 * tub) * m * AWR; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 R1 = cross(sy, normal), R2 = cross(normal, sx); float det = dot(sx, R1); vec3 g = sign(det) * (dFdx(h) * R1 + dFdy(h) * R2); float gl = length(g), gm = abs(det) * 0.6; if (gl > gm) g *= gm / gl; normal = normalize(abs(det) * normal - g); } }')
    .replace('#include <emissivemap_fragment>', PEAU_R_GLSL + '\n#include <emissivemap_fragment>')
    .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= uAmbK; reflectedLight.indirectSpecular *= mix(1.0, uAmbK, 0.5); reflectedLight.directDiffuse *= uDirK; reflectedLight.directSpecular *= uDirK;\n#include <aomap_fragment>')
    .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('normal = normalize( tbn * mapN );', 'nDet_ = normalize( tbn * mapN ) - normal; normal = normalize( tbn * mapN );'))   // part des pores dans la normale : la diffusion la retire, mais garde tous les autres reliefs (aréoles, pubis)
    .replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale * (1.0 - PORE * clamp(vUni, 0.0, 1.0));');
  sh.vertexShader = 'uniform float uFloor; uniform vec2 uHip; uniform float uSquash; uniform vec4 uSeat; uniform vec3 uSeatR; uniform vec4 uTc[3]; uniform vec4 uTn[3];\nattribute float aCurv; varying float vCurv; attribute float aAreo; varying float vAreo; varying vec3 vRest; attribute vec3 aMons; varying vec3 vMons; attribute float aCleft; varying float vCleft; attribute float aUni; varying float vUni; attribute float aScalp; varying float vScalp; attribute vec3 aNg; varying vec3 vNg;\n' + sh.vertexShader.replace('#include <skinning_vertex>', `#include <skinning_vertex>
  vCurv = aCurv; vCleft = aCleft; vUni = aUni; vScalp = aScalp; vAreo = aAreo; vRest = position; vMons = aMons;
  vNg = vec3( 0.0 );
  #ifdef USE_SKINNING
  vNg = normalMatrix * ( mat3( skinMatrix ) * aNg );   // normale géométrique lisse, suivie par le squelette (occlusion d'horizon du reflet)
  #endif
  {
    vec4 wp = modelMatrix * vec4(transformed, 1.0);
    if (uSquash > 0.5 && wp.y < uFloor + 0.012) {
      float d = uFloor + 0.012 - wp.y;
      wp.y = uFloor + 0.012 * exp(-d / 0.012);
      vec2 dir = wp.xz - uHip; float l = length(dir);
      if (l > 1e-4) wp.xz += dir / l * min(d, 0.08) * 0.45;
      transformed = (inverse(modelMatrix) * wp).xyz;
    }
    if (uSeat.w > 0.001 && wp.y < uSeat.x + 0.012) {
      vec2 ds = wp.xz - uSeat.yz; float rs = length(ds);
      float ks = uSeat.w * (1.0 - smoothstep(0.75 * uSeatR.x, uSeatR.x, rs)) * smoothstep(uSeatR.y, uSeatR.y + 0.06, vRest.y) * (1.0 - smoothstep(uSeatR.z - 0.06, uSeatR.z, vRest.y));
      if (ks > 0.001) {
        float d = uSeat.x + 0.012 - wp.y;
        wp.y = mix(wp.y, uSeat.x + 0.012 * exp(-d / 0.012), ks);
        vec2 dir = wp.xz - uHip; float l = length(dir);
        if (l > 1e-4) wp.xz += dir / l * min(d, 0.08) * 0.45 * ks;
        transformed = (inverse(modelMatrix) * wp).xyz;
      }
    }
    bool tch = false;
    for (int i = 0; i < 3; i++) {
      float R = uTn[i].w;
      if (R <= 0.0001) continue;
      vec3 d3 = wp.xyz - uTc[i].xyz;
      float along = dot(d3, uTn[i].xyz);
      vec3 rad = d3 - uTn[i].xyz * along;        // distance mesuree dans le plan de la peau, pas en profondeur
      float r = length(rad) / R;
      if (r > 2.2) continue;
      float creux = uTc[i].w * exp(-r * r * 2.2);                       // le doigt enfonce
      // la chair chassee ressort autour : volume calcule, pas devine. Le creux deplace 24,7 mL pour un appui de 15 mm ;
      // 65 % ressortent en bourrelet (le reste se tasse en profondeur), etale assez large pour rester un relief doux (2,2 mm) et non une crete.
      float bourrelet = uTc[i].w * 0.26 * max(0.0, r - 0.75) * exp(-pow((r - 1.25) / 0.45, 2.0));
      wp.xyz -= uTn[i].xyz * (creux - bourrelet);
      tch = true;
    }
    if (tch) transformed = (inverse(modelMatrix) * wp).xyz;
  }`);
}

// Sillon fessier : profondeur par la couleur (ombre de contact, peau plus chaude au fond du sillon), calculée une fois
// sur la pose de repos — rendu uniquement, la forme ne change pas.

// Cuir chevelu : la peau du crâne là où poussent les cheveux (dessus, côtés, nuque jusqu'à la naissance des cheveux)
// prend la couleur des cheveux : plus de crâne qui paraît chauve quand elle baisse la tête ou de face.
function scalpSetup() {
  try {
    const m = vrm.scene.getObjectByName('Body'); if (!m || m.geometry.attributes.aScalp) return;
    const P = m.geometry.attributes.position, V = new THREE.Vector3(), A = new Float32Array(P.count);
    m.updateWorldMatrix(true, false);
    let cx = 0, cz = 0, n = 0, top = -9, fz = -9;
    for (let i = 0; i < P.count; i++) { m.getVertexPosition(i, V); V.applyMatrix4(m.matrixWorld); if (V.y > top) top = V.y; }
    for (let i = 0; i < P.count; i++) { m.getVertexPosition(i, V); V.applyMatrix4(m.matrixWorld); if (V.y > top - 0.12) { cx += V.x; cz += V.z; n++; } }
    cx /= n; cz /= n;
    for (let i = 0; i < P.count; i++) { m.getVertexPosition(i, V); V.applyMatrix4(m.matrixWorld); if (V.y > top - 0.16 && V.y < top - 0.05) fz = Math.max(fz, V.z - cz); }
    const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    for (let i = 0; i < P.count; i++) {
      m.getVertexPosition(i, V); V.applyMatrix4(m.matrixWorld);
      const ry = V.y - top, rz = (V.z - cz) / Math.max(0.05, fz), ax = Math.abs(V.x - cx);
      const f = sm(-0.35, 0.65, rz);                                  // 0 = nuque, 1 = front
      const line = -0.15 + 0.095 * f;                                // naissance des cheveux : basse à la nuque, haute au front
      let a = sm(line - 0.012, line + 0.02, ry) * (0.75 + 0.25 * (1 - f));   // naissance douce, un peu transparente au front
      if (ax > 0.04) a *= sm(-0.045, -0.015, ry);        // côtés : rien sous le haut de l'oreille (joues, tempes basses, mâchoire)
      A[i] = a;
    }
    m.geometry.setAttribute('aScalp', new THREE.BufferAttribute(A, 1));
    try { const hm = vrm.scene.getObjectByName('head_ponytail01'); const img = hm && hm.material.map && hm.material.map.image;
      if (img && img.width) { const c = document.createElement('canvas'); c.width = 32; c.height = 32; const g = c.getContext('2d'); g.drawImage(img, 0, 0, 32, 32);
        const d = g.getImageData(0, 0, 32, 32).data; let r = 0, gg = 0, b = 0, k = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; k++; }
        if (k > 20) HAIR_COL.value.setRGB(r / k / 255 * 0.8, gg / k / 255 * 0.8, b / k / 255 * 0.8, THREE.SRGBColorSpace); } } catch (_) {}
  } catch (e) { console.warn('cuir chevelu', e); }
}
// Aréoles : taille adaptée à sa poitrine (zone de couleur plus large, bord doux et légèrement irrégulier) ; la forme ne change pas.
/* Mamelons, version 2 (mesures faites sur le modèle) :
   - le maillage d'origine avait son propre petit téton 3,5 cm AU-DESSUS du sommet du sein, alors que l'aréole est peinte au sommet : on voyait deux mamelons
     (« double aréole »). L'ancien relief est aplani ;
   - au sommet, un vrai mamelon : fût arrondi d'environ 20 mm de large et 12 mm de haut, sur une aréole très légèrement bombée, avec des normales
     calculées d'après ce profil (avant, les normales d'origine étaient gardées : le relief n'accrochait pas la lumière). Le volume du sein ne change pas. */
const TETON = { liste: [], fait: false, S: (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); } };
TETON.prof = (r) => 0.0105 * (1 - TETON.S(0.0070, 0.0120, r)) + 0.0012 * Math.max(0, 1 - (r / 0.0095) ** 2) + 0.0025 * (1 - TETON.S(0.010, 0.038, r));   // fût (~20 mm de large, 12 mm de haut) + dôme + aréole bombée (m)
/* Le corps de collision (proxy.json) sert à poser sa main sur sa peau. Il ne connaissait pas le nouveau mamelon : la main s'y enfonçait jusqu'à 25 mm
   (« poitrine : caresse », mesuré). On lui applique le même relief, pour que la main se pose DESSUS. */
function tetonsProxy() {
  if (TETON.fait || !TETON.liste.length || typeof SURF === 'undefined' || !SURF.rest || !SURF.nv) return; TETON.fait = true;
  const R = SURF.rest; for (const { c, A } of TETON.liste) for (let v = 0; v < SURF.nv; v++) { const x = R[v * 3] - c.x, y = R[v * 3 + 1] - c.y, z = R[v * 3 + 2] - c.z, ax = x * A.x + y * A.y + z * A.z; if (Math.abs(ax) > 0.03) continue;
    const r = Math.hypot(x - A.x * ax, y - A.y * ax, z - A.z * ax); if (r > 0.04) continue; const h = TETON.prof(r); R[v * 3] += A.x * h; R[v * 3 + 1] += A.y * h; R[v * 3 + 2] += A.z * h; }
}
function tetonsV2(m, P, tips) {
  const g = m.geometry, Nn = g.attributes.normal, U = g.attributes.uv, ix = g.index && g.index.array; if (!Nn || !U || !ix) return false;
  const n = P.count, pos = (i, v) => v.set(P.getX(i), P.getY(i), P.getZ(i)), Q = new THREE.Vector3(), C = new THREE.Vector3(), S = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // --- 1. ancien téton du maillage : là où la texture d'origine le dessine (coordonnées de texture mesurées) ---
  for (const [u, v] of [[0.3252, 0.2959], [0.4326, 0.2959]]) {
    let bi = -1, bd = 9; for (let i = 0; i < n; i++) { const d = Math.hypot(U.getX(i) - u, U.getY(i) - v); if (d < bd) { bd = d; bi = i; } }
    if (bi < 0 || bd > 0.01) continue; pos(bi, C); const r0 = 0.024, reg = new Map();
    for (let i = 0; i < n; i++) { const d = pos(i, Q).distanceTo(C); if (d < r0) reg.set(i, { w: 1 - S(r0 * 0.55, r0, d), v: new Set() }); }
    for (let t = 0; t < ix.length; t += 3) { const a = ix[t], b = ix[t + 1], c = ix[t + 2]; for (const [x, y, z] of [[a, b, c], [b, c, a], [c, a, b]]) { const e = reg.get(x); if (e) { e.v.add(y); e.v.add(z); } } }
    for (let it = 0; it < 40; it++) { const neuf = [];
      for (const [i, e] of reg) { if (!e.v.size) continue; C.set(0, 0, 0); for (const j of e.v) C.add(pos(j, Q)); C.divideScalar(e.v.size); pos(i, Q).lerp(C, 0.55 * e.w); neuf.push([i, Q.x, Q.y, Q.z]); }
      for (const [i, x, y, z] of neuf) P.setXYZ(i, x, y, z); }
  }
  // --- 2. mamelon au sommet du sein ---
  const prof = TETON.prof;
  const A = new THREE.Vector3(), R = new THREE.Vector3(), N0 = new THREE.Vector3();
  for (const ti of tips) {
    pos(ti, C); const c = C.clone(); A.set(0, 0, 0);
    for (let i = 0; i < n; i++) { if (pos(i, Q).distanceTo(c) < 0.012) A.add(N0.set(Nn.getX(i), Nn.getY(i), Nn.getZ(i))); }
    if (A.lengthSq() < 1e-8) continue; A.normalize(); TETON.liste.push({ c: c.clone(), A: A.clone() });
    for (let i = 0; i < n; i++) {
      pos(i, Q); R.copy(Q).sub(c); const ax = R.dot(A); if (Math.abs(ax) > 0.03) continue; R.addScaledVector(A, -ax); const r = R.length(); if (r > 0.04) continue;
      const h = prof(r), dh = (prof(r + 0.0004) - prof(Math.max(0, r - 0.0004))) / (r > 0.0004 ? 0.0008 : 0.0004 + r);
      Q.addScaledVector(A, h); P.setXYZ(i, Q.x, Q.y, Q.z);
      N0.set(Nn.getX(i), Nn.getY(i), Nn.getZ(i)); if (r > 1e-5) N0.addScaledVector(R, -Math.max(-2.5, Math.min(2.5, dh)) / r); N0.normalize(); Nn.setXYZ(i, N0.x, N0.y, N0.z);
    }
  }
  P.needsUpdate = true; Nn.needsUpdate = true; return true;   // le corps de collision reprend ces positions de lui-même (surfUpdate : chaque sommet suit son sommet de peau)
}
function areolaSetup() {
  try {
    let m = null; vrm.scene.traverse((o) => { if (o.isSkinnedMesh && o.name === 'Body_corps') m = o; });
    if (!m || m.geometry.attributes.aAreo || !bones.hips || !bones.lToes) return;
    const H = bones.hips.getWorldPosition(new THREE.Vector3()), f = bones.lToes.getWorldPosition(new THREE.Vector3()).sub(bones.lFoot.getWorldPosition(new THREE.Vector3()));
    f.y = 0; f.normalize(); const side = new THREE.Vector3(0, 1, 0).cross(f).normalize();
    m.updateWorldMatrix(true, false);
    const P = m.geometry.attributes.position, V = new THREE.Vector3(), best = [[-9, -1], [-9, -1]], W = [];
    for (let i = 0; i < P.count; i++) {
      m.getVertexPosition(i, V); V.applyMatrix4(m.matrixWorld); const r = V.sub(H); W.push([r.dot(side), r.y, r.dot(f)]);
      const lat = r.dot(side); if (r.y < 0.2 || r.y > 0.5 || Math.abs(lat) < 0.04) continue;
      const k = lat > 0 ? 0 : 1, fz = r.dot(f); if (fz > best[k][0]) best[k] = [fz, i];
    }
    if (best[0][1] < 0 || best[1][1] < 0) return;
    const sc = new THREE.Vector3(); m.matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), sc); const k = 1 / (Math.abs(sc.x) || 1);
    const R = 0.07 * k;                                     // rayon ~2,7 cm : proportionné à sa poitrine
    const L = (i) => new THREE.Vector3(P.getX(i), P.getY(i), P.getZ(i));
    AREO.uNL.value.copy(L(best[0][1])); AREO.uNR.value.copy(L(best[1][1])); AREO.uAR.value = R;

    // Tétons plus gros : élargis et plus saillants, en douceur autour de leur centre ; le sein ne bouge pas.
    let v2 = false; if (!window.__tetonV1) { try { v2 = tetonsV2(m, P, [best[0][1], best[1][1]]); } catch (e) { console.warn('tétons', e); } }
    if (!v2) { const inv = new THREE.Matrix3().getNormalMatrix(m.matrixWorld).invert(), N = f.clone().applyMatrix3(inv).normalize();
      const rn = 0.014 * k, Q = new THREE.Vector3(), O = new THREE.Vector3(), orig = P.array.slice();
      for (const ti of [best[0][1], best[1][1]]) {
        const t0 = L(ti), c = new THREE.Vector3(); let n = 0;          // centre : moyenne des points du bout du téton
        for (let i = 0; i < P.count; i++) { Q.set(orig[3 * i], orig[3 * i + 1], orig[3 * i + 2]); if (Q.distanceTo(t0) < 0.004 * k) { c.add(Q); n++; } }
        c.divideScalar(n || 1); const base = c.clone().addScaledVector(N, -0.01 * k);
        for (let i = 0; i < P.count; i++) {
          Q.set(orig[3 * i], orig[3 * i + 1], orig[3 * i + 2]); const dd = Q.distanceTo(c); if (dd > rn * 2) continue;
          let w = 1 - dd / (rn * 2); w = w * w * (3 - 2 * w);
          O.copy(Q).sub(base); const ax = O.dot(N); O.addScaledVector(N, -ax);
          Q.addScaledVector(O, window.__NL ?? 0.6).addScaledVector(N, (window.__NP ?? 0.006) * k * w);
          P.setXYZ(i, Q.x, Q.y, Q.z);
        }
      }
      P.needsUpdate = true; }   // normales d'origine gardées (les recalculer casse les coutures du modèle)
    const A = new Float32Array(P.count), a = L(best[0][1]), b = L(best[1][1]), T = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) { T.set(P.getX(i), P.getY(i), P.getZ(i)); if (Math.min(T.distanceTo(a), T.distanceTo(b)) < R * 2) A[i] = 1; }
    m.geometry.setAttribute('aAreo', new THREE.BufferAttribute(A, 1));
    window.__AREO = AREO; window.__areo = { R, n: A.reduce((x, y) => x + y, 0) };
  } catch (e) { console.warn('aréoles', e); }
}
// Outil commun de sculpture : après avoir déplacé des points, recalcule l'éclairage (normales) de la zone SANS casser les coutures.
// Les points dédoublés aux coutures de texture sont regroupés par position ; w[i] (0..1) = force du recalcul par point.
function resculptNormals(m, w) {
  const g = m.geometry, P = g.attributes.position, NA = g.attributes.normal, I = g.index, key = new Int32Array(P.count), map = new Map();
  for (let i = 0; i < P.count; i++) { const k = Math.round(P.getX(i) * 2e4) + ',' + Math.round(P.getY(i) * 2e4) + ',' + Math.round(P.getZ(i) * 2e4); let id = map.get(k); if (id === undefined) { id = map.size; map.set(k, id); } key[i] = id; }
  const acc = new Float32Array(map.size * 3), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  const tri = I ? I.count / 3 : P.count / 3, ix = (t) => (I ? I.getX(t) : t);
  for (let t = 0; t < tri; t++) {
    const i0 = ix(3 * t), i1 = ix(3 * t + 1), i2 = ix(3 * t + 2); if (!(w[i0] > 0 || w[i1] > 0 || w[i2] > 0)) continue;
    a.fromBufferAttribute(P, i0); b.fromBufferAttribute(P, i1); c.fromBufferAttribute(P, i2); n.copy(b).sub(a).cross(c.sub(a));   // pondéré par l'aire
    for (const i of [i0, i1, i2]) { const k = key[i] * 3; acc[k] += n.x; acc[k + 1] += n.y; acc[k + 2] += n.z; }
  }
  for (let i = 0; i < P.count; i++) { if (!(w[i] > 0)) continue; const k = key[i] * 3; n.set(acc[k], acc[k + 1], acc[k + 2]); if (n.lengthSq() < 1e-20) continue;
    a.fromBufferAttribute(NA, i).lerp(n.normalize(), Math.min(1, w[i])).normalize(); NA.setXYZ(i, a.x, a.y, a.z); }
  NA.needsUpdate = true;
}
// Lissage de sculpture (comme « Smooth » dans Blender) : chaque point de la zone glisse vers la moyenne de ses voisins,
// ce qui efface marches, plis durs et bosses. w[i] (0..1) = force par point ; les points dédoublés aux coutures restent soudés.
function resculptSmooth(m, w, iters, k) {
  const g = m.geometry, P = g.attributes.position, I = g.index, key = new Int32Array(P.count), map = new Map();
  for (let i = 0; i < P.count; i++) { const q = Math.round(P.getX(i) * 2e4) + ',' + Math.round(P.getY(i) * 2e4) + ',' + Math.round(P.getZ(i) * 2e4); let id = map.get(q); if (id === undefined) { id = map.size; map.set(q, id); } key[i] = id; }
  const n = map.size, X = new Float32Array(n * 3), W = new Float32Array(n), nb = new Map();
  for (let i = 0; i < P.count; i++) { const q = key[i] * 3; X[q] = P.getX(i); X[q + 1] = P.getY(i); X[q + 2] = P.getZ(i); if (w[i] > W[key[i]]) W[key[i]] = w[i]; }
  const tri = I ? I.count / 3 : P.count / 3, ix = (t) => key[I ? I.getX(t) : t];
  const link = (a, b) => { if (a === b || !(W[a] > 0)) return; let s = nb.get(a); if (!s) nb.set(a, s = new Set()); s.add(b); };
  for (let t = 0; t < tri; t++) { const a = ix(3 * t), b = ix(3 * t + 1), c = ix(3 * t + 2); link(a, b); link(a, c); link(b, a); link(b, c); link(c, a); link(c, b); }
  const Y = new Float32Array(X.length);
  for (let it = 0; it < iters; it++) {
    Y.set(X);
    for (const [a, s] of nb) { let x = 0, y = 0, z = 0; for (const b of s) { x += X[3 * b]; y += X[3 * b + 1]; z += X[3 * b + 2]; } const c = s.size, f = W[a] * k;
      Y[3 * a] += (x / c - X[3 * a]) * f; Y[3 * a + 1] += (y / c - X[3 * a + 1]) * f; Y[3 * a + 2] += (z / c - X[3 * a + 2]) * f; }
    X.set(Y);
  }
  for (let i = 0; i < P.count; i++) if (w[i] > 0) { const q = key[i] * 3; P.setXYZ(i, X[q], X[q + 1], X[q + 2]); }
  P.needsUpdate = true;
}
// Pubis : la bosse trop saillante (avec un creux brutal dessous) devient une courbe douce et continue depuis le bas-ventre.
// On recule seulement la peau, en fondu sur les côtés ; rien d'autre ne change.
function monsSetup() {
  try {
    let m = null; vrm.scene.traverse((o) => { if (o.isSkinnedMesh && o.name === 'Body_corps') m = o; });
    if (!m || m.userData.monsDone || !bones.hips || !bones.lToes) return; m.userData.monsDone = 1;
    { let sc = 0; vrm.scene.traverse((o) => { if (o.userData && o.userData.sculptV) sc = Math.max(sc, +o.userData.sculptV || 1); }); if (sc) { window.__sculptV = 1; window.__mons = 0; window.__monsN = 0; MONS.MB.value.set(0, 0, 0); MONS.MO.value = 0; MONS.PIG.value = window.__pig ?? (sc === 2 ? 0.3 : 0.7); MONS.LIFT.value = window.__lift ?? (sc >= 3 ? 0.05 : sc >= 2 ? 0.1 : 0.25); } }   // sculptV 2 : lèvres restaurées (plus de sillon à masquer) → teinte et redressement plus légers ; sculptV 3 : volume des grandes lèvres remis → presque plus de redressement (il aplatissait l'éclairage de la zone : peau lisse, volume illisible, grain effacé)   // corps déjà sculpté en volume (Blender) : aucune retouche ici
    const H = bones.hips.getWorldPosition(new THREE.Vector3()), f = bones.lToes.getWorldPosition(new THREE.Vector3()).sub(bones.lFoot.getWorldPosition(new THREE.Vector3()));
    f.y = 0; f.normalize(); const side = new THREE.Vector3(0, 1, 0).cross(f).normalize();
    const T = [[-0.03, 0], [-0.05, 0.003], [-0.065, 0.008], [-0.075, 0.012], [-0.085, 0.015], [-0.095, 0.013], [-0.105, 0.012], [-0.115, 0.009], [-0.121, 0.004], [-0.128, 0]];
    const G = window.__mons ?? 1.5;
    const dl = (y) => { for (let k = 0; k < T.length - 1; k++) { const [y0, d0] = T[k], [y1, d1] = T[k + 1]; if (y <= y0 && y >= y1) return d0 + (d1 - d0) * (y0 - y) / (y0 - y1); } return 0; };
    const T2 = [[-0.118, 0], [-0.126, 0.02], [-0.133, 0.03], [-0.142, 0.022], [-0.152, 0.01], [-0.162, 0]];
    const dl2 = (y) => { for (let k = 0; k < T2.length - 1; k++) { const [y0, d0] = T2[k], [y1, d1] = T2[k + 1]; if (y <= y0 && y >= y1) return d0 + (d1 - d0) * (y0 - y) / (y0 - y1); } return 0; };
    const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    m.updateWorldMatrix(true, false);
    const P = m.geometry.attributes.position, V = new THREE.Vector3(), sc = new THREE.Vector3();
    m.matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), sc); const k = 1 / (Math.abs(sc.x) || 1);
    const N = f.clone().applyMatrix3(new THREE.Matrix3().getNormalMatrix(m.matrixWorld).invert()).normalize();
    const NA = m.geometry.attributes.normal, nv = new THREE.Vector3();
    const WR = new Float32Array(P.count), REAL = window.__monsReal ?? 0;
    const tn = new THREE.Vector3(), DN = new THREE.Vector3(0, -1, 0).applyMatrix3(new THREE.Matrix3().getNormalMatrix(m.matrixWorld).invert()).normalize();
    for (let i = 0; i < P.count; i++) {
      m.getVertexPosition(i, V); V.applyMatrix4(m.matrixWorld); V.sub(H);
      const lat = Math.abs(V.dot(side)); if (V.dot(f) < 0.03 || lat > 0.11) continue;
      // éclairage : sous la bosse, les normales pointaient vers le bas (croissant d'ombre dur) ; on les redresse vers l'avant, en fondu
      const wn = (1 - sm(0.05, 0.11, lat)) * sm(-0.17, -0.13, V.y) * (1 - sm(-0.06, -0.02, V.y)) * (window.__monsN ?? 0.75);
      WR[i] = (1 - sm(0.06, 0.12, lat)) * sm(-0.19, -0.15, V.y) * (1 - sm(-0.05, -0.01, V.y));
      if (wn > 0 && REAL < 1 && !(window.__monsS > 0)) { tn.copy(N).addScaledVector(DN, 0.9 * (1 - sm(-0.135, -0.105, V.y))).normalize();   // en bas : ombre douce gardée (pas de tache claire)
        nv.set(NA.getX(i), NA.getY(i), NA.getZ(i)).lerp(tn, wn).normalize(); NA.setXYZ(i, nv.x, nv.y, nv.z); }
      // dessous : le creux brutal sous le mont est comblé (la peau avance), en pointe douce entre les cuisses
      const up = dl2(V.y) * (1 - sm(0.012, 0.045, lat)) * (window.__monsF ?? 0);
      const d = dl(V.y) * (1 - sm(0.045, 0.1, lat)) * G - up; if (d === 0) continue;
      P.setXYZ(i, P.getX(i) - N.x * d * k, P.getY(i) - N.y * d * k, P.getZ(i) - N.z * d * k);
    }
    { const M = new Float32Array(P.count * 3); let off = 0, n = 0; const L = [];
      for (let i = 0; i < P.count; i++) { m.getVertexPosition(i, V); V.applyMatrix4(m.matrixWorld); V.sub(H); L.push([V.dot(side), V.y, V.dot(f)]); if (Math.abs(L[i][0]) < 0.02 && L[i][1] < -0.1 && L[i][1] > -0.15 && L[i][2] > 0.03) { off += L[i][0]; n++; } }
      off = n ? off / n : 0; let g = 0;
      for (let i = 0; i < P.count; i++) { const [la, y, fz] = L[i]; M[3 * i] = la - off; M[3 * i + 1] = y; { const al = Math.abs(la - off), gw = (1 - sm(0.12, 0.19, al)) * sm(-0.26, -0.15, y) * (1 - sm(0.0, 0.06, y)) * sm(-0.02, 0.03, fz);   // zone en fondu continu (plus de ligne nette à sa limite)
          M[3 * i + 2] = (!window.__sculptV && al < 0.04 && y < -0.05 && y > -0.128 && fz > 0.02) ? 1 : 0.3 + 0.3 * gw; } g += M[3 * i + 2]; }
      m.geometry.setAttribute('aMons', new THREE.BufferAttribute(M, 3)); window.__monsDbg = { off, g }; }
    P.needsUpdate = true; NA.needsUpdate = true;
    const IT = window.__monsS ?? 0; if (IT > 0) { resculptSmooth(m, WR, IT, 0.5); resculptNormals(m, WR); }
    else if (REAL > 0) { for (let i = 0; i < WR.length; i++) WR[i] *= REAL; resculptNormals(m, WR); }
  } catch (e) { console.warn('pubis', e); }
}
// ══ Mesure de l'aine (outil de diagnostic, ne modifie rien) ══
// Aiko mesure sa propre aine dans la pose où elle est : symétrie gauche/droite dans le repère du bassin
// (la bascule du bassin ne compte pas), triangles écrasés ou étirés (facettes, pincements), angles des cuisses,
// et trois vues de la zone. Rien n'est écrit dans le corps ; les déformations faites par le shader (écrasement au sol) ne sont pas incluses.
function mesureAine() {
  try {
    let m = null; if (vrm) vrm.scene.traverse((o) => { if (o.isSkinnedMesh && o.name === 'Body_corps') m = o; });
    if (!m || !vrm.humanoid) return { ok: false, texte: 'Je ne trouve pas mon corps chargé : attends que je sois affichée, puis redemande.' };
    const raw = (n) => { try { return vrm.humanoid.getRawBoneNode(n); } catch (_) { return null; } };
    const R = { h: raw('hips'), s: raw('spine'), lU: raw('leftUpperLeg'), rU: raw('rightUpperLeg'), lL: raw('leftLowerLeg'), rL: raw('rightLowerLeg') };
    for (const k in R) if (!R[k]) return { ok: false, texte: 'Il me manque un os (' + k + ') pour mesurer.' };
    vrm.scene.updateMatrixWorld(true);
    const S = m.skeleton, bi = (b) => S.bones.indexOf(b), ih = bi(R.h), ilU = bi(R.lU), irU = bi(R.rU);
    if (ih < 0 || ilU < 0 || irU < 0) return { ok: false, texte: 'Les os du bassin ne pilotent pas la peau de ce corps : mesure impossible.' };
    S.update();
    const V3 = THREE.Vector3, M4 = THREE.Matrix4;
    // repère du bassin : au repos (bind) et dans la pose actuelle, mêmes unités locales
    const restToH = new M4().multiplyMatrices(S.boneInverses[ih], m.bindMatrix);
    const worldToH = new M4().copy(R.h.matrixWorld).invert();
    const sc = R.h.getWorldScale(new V3()).x || 1, mm = (d) => Math.round(d * sc * 10000) / 10;   // unités locales → mm
    const restBone = (b) => new V3().setFromMatrixPosition(new M4().multiplyMatrices(S.boneInverses[ih], new M4().copy(S.boneInverses[bi(b)]).invert()));
    const poseBone = (b) => b.getWorldPosition(new V3()).applyMatrix4(worldToH);
    const rlU = restBone(R.lU), rrU = restBone(R.rU);
    const A = rlU.clone().sub(rrU).normalize(), C = rlU.clone().add(rrU).multiplyScalar(0.5);   // axe latéral (vers la gauche d'Aiko) et plan du milieu
    const U = restBone(R.s).sub(new V3()).normalize(); U.addScaledVector(A, -U.dot(A)).normalize();   // haut
    const F = new V3().crossVectors(A, U).normalize();
    const P = m.geometry.attributes.position, SI = m.geometry.attributes.skinIndex, SW = m.geometry.attributes.skinWeight, n = P.count;
    const rest = new Float32Array(n * 3), pose = new Float32Array(n * 3), V = new V3(), W = new V3();
    for (let i = 0; i < n; i++) {
      V.fromBufferAttribute(P, i).applyMatrix4(restToH); rest[3 * i] = V.x; rest[3 * i + 1] = V.y; rest[3 * i + 2] = V.z;
      m.getVertexPosition(i, W); W.applyMatrix4(m.matrixWorld).applyMatrix4(worldToH); pose[3 * i] = W.x; pose[3 * i + 1] = W.y; pose[3 * i + 2] = W.z;
    }
    const get = (arr, i, out) => out.set(arr[3 * i], arr[3 * i + 1], arr[3 * i + 2]);
    // bande de l'aine = peau partagée entre le bassin et les cuisses (là où la pose déforme)
    const legW = new Float32Array(n), inR = new Uint8Array(n);
    for (let i = 0; i < n; i++) { let w = 0; for (let k = 0; k < 4; k++) { const b = SI.getComponent(i, k); if (b === ilU || b === irU) w += SW.getComponent(i, k); } legW[i] = w; }
    const thigh = rlU.distanceTo(restBone(R.lL));
    let ventre = 0, nv = 0;
    for (let i = 0; i < n; i++) { get(rest, i, V).sub(C); const y = V.dot(U), lat = Math.abs(V.dot(A));
      if (legW[i] > 0.06 && legW[i] < 0.94 && y < 0.25 * thigh && y > -0.45 * thigh && lat < 0.75 * thigh) inR[i] = 1;
      if (Math.abs(y - 0.3 * thigh) < 0.05 * thigh && lat < 0.05 * thigh) { ventre += V.dot(F); nv++; } }
    if (nv && ventre < 0) F.negate();   // F pointe vers l'avant (côté ventre)
    // paires gauche/droite par miroir au repos
    const cell = 0.004 / sc, key = (x, y, z) => Math.floor(x / cell) + ',' + Math.floor(y / cell) + ',' + Math.floor(z / cell), grid = new Map();
    for (let i = 0; i < n; i++) { if (!inR[i]) continue; const k = key(rest[3 * i], rest[3 * i + 1], rest[3 * i + 2]); (grid.get(k) || grid.set(k, []).get(k)).push(i); }
    const mir = (v) => { const d = v.clone().sub(C).dot(A); return v.clone().addScaledVector(A, -2 * d); };
    const zone = (v) => { const q = v.clone().sub(C), fz = q.dot(F) / thigh, y = q.dot(U) / thigh, lat = Math.abs(q.dot(A)) / thigh;
      const ou = lat < 0.12 ? 'entrejambe' : fz > 0.15 ? (lat < 0.45 ? 'pli de l\'aine (devant)' : 'avant de la hanche') : fz < -0.15 ? (lat < 0.45 ? 'pli sous la fesse' : 'arrière de la hanche') : 'côté de la hanche';
      return ou + (y > 0 ? ', haut' : y < -0.25 ? ', bas' : ''); };
    let restMax = 0, nPair = 0, sum = 0; const pires = [];
    const a = new V3(), b = new V3(), c = new V3(), d = new V3();
    for (let i = 0; i < n; i++) {
      if (!inR[i]) continue; get(rest, i, a); if (a.clone().sub(C).dot(A) <= 0.002 / sc) continue;   // côté gauche seulement, hors ligne du milieu
      const t = mir(a); let best = -1, bd = 0.003 / sc;
      const cx = Math.floor(t.x / cell), cy = Math.floor(t.y / cell), cz = Math.floor(t.z / cell);
      for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) { const L = grid.get((cx + x) + ',' + (cy + y) + ',' + (cz + z)); if (!L) continue;
        for (const j of L) { get(rest, j, b); const dd = b.distanceTo(t); if (dd < bd) { bd = dd; best = j; } } }
      if (best < 0) continue;
      restMax = Math.max(restMax, bd); nPair++;
      get(pose, i, c); get(pose, best, d); const e = c.distanceTo(mir(d)); sum += e;
      pires.push({ i, j: best, e, ou: zone(a) });
    }
    if (!nPair) return { ok: false, texte: 'Je ne trouve pas de paires gauche/droite dans la zone : le corps n\'est peut-être pas symétrique au repos.' };
    pires.sort((x, y) => y.e - x.e);
    // le défaut vient-il d'un côté ? on compare chaque côté à son propre repos, après avoir retiré le mouvement rigide de la cuisse
    const triInfo = (() => { const I = m.geometry.index; if (!I) return null; const o = { g: { pince: 0, etire: 0, min: 9, ou: '' }, d: { pince: 0, etire: 0, min: 9, ou: '' } };
      const ar = (arr, i0, i1, i2) => { get(arr, i0, a); get(arr, i1, b); get(arr, i2, c); return b.sub(a).cross(c.sub(a)).length(); };
      for (let t = 0; t < I.count; t += 3) { const i0 = I.getX(t), i1 = I.getX(t + 1), i2 = I.getX(t + 2); if (!(inR[i0] && inR[i1] && inR[i2])) continue;
        const r0 = ar(rest, i0, i1, i2); if (r0 <= 0) continue; const r = ar(pose, i0, i1, i2) / r0;
        get(rest, i0, a); const s = a.clone().sub(C).dot(A) > 0 ? o.g : o.d;
        if (r < 0.5) s.pince++; if (r > 1.8) s.etire++; if (r < s.min) { s.min = r; s.ou = zone(a.clone()); } }
      return o; })();
    // pose : angles des cuisses (dans le repère du bassin) et bascule du bassin dans le monde
    const ang = (U0, U1) => U1.clone().sub(U0).normalize();
    const leg = (up, low, rUp, rLow) => { const r0 = ang(rUp, rLow), p0 = ang(poseBone(up), poseBone(low));
      const flex = (v) => Math.atan2(v.dot(F), -v.dot(U)) * 180 / Math.PI, abd = (v) => Math.asin(Math.max(-1, Math.min(1, v.dot(A) * (up === R.lU ? 1 : -1)))) * 180 / Math.PI;   // positif = la cuisse s'écarte vers l'extérieur
      return { flexion: Math.round(flex(p0) - flex(r0)), ecart: Math.round(abd(p0) - abd(r0)) }; };
    const gL = leg(R.lU, R.lL, rlU, restBone(R.lL)), gR = leg(R.rU, R.rL, rrU, restBone(R.rL));
    const hq = R.h.getWorldQuaternion(new THREE.Quaternion()), hU = U.clone().applyQuaternion(hq), hF = F.clone().applyQuaternion(hq), hA = A.clone().applyQuaternion(hq);
    const bascAvant = Math.round(Math.asin(Math.max(-1, Math.min(1, -hF.y))) * 180 / Math.PI), bascCote = Math.round(Math.asin(Math.max(-1, Math.min(1, hA.y))) * 180 / Math.PI);
    const top = []; const vus = new Set(); for (const p of pires) { if (top.length >= 5) break; if (vus.has(p.ou)) continue; vus.add(p.ou); top.push(p); }
    const res = {
      pose: { cuisse_gauche: gL, cuisse_droite: gR, bassin_bascule_avant_deg: bascAvant, bassin_penche_cote_deg: bascCote },
      symetrie_repos_max_mm: mm(restMax), paires: nPair,
      ecart_gauche_droite_mm: { max: mm(pires[0].e), moyen: mm(sum / nPair) },
      pires_endroits: top.map((p) => ({ ou: p.ou, ecart_mm: mm(p.e), sommets: [p.i, p.j] })),
      triangles: triInfo ? { gauche: { ecrases: triInfo.g.pince, etires: triInfo.g.etire, pire_ratio: Math.round(triInfo.g.min * 100) / 100, ou: triInfo.g.ou },
        droite: { ecrases: triInfo.d.pince, etires: triInfo.d.etire, pire_ratio: Math.round(triInfo.d.min * 100) / 100, ou: triInfo.d.ou } } : 'maillage sans index',
      sommets_zone: inR.reduce((s, x) => s + x, 0), note: 'mesure sur la peau calculée par les os et les formes ; l\'écrasement au sol fait dans le shader n\'est pas inclus',
    };
    // trois vues de la zone (caméra à part : la vue principale ne bouge pas)
    const vues = [];
    try {
      const cw = renderer.domElement.width, ch = renderer.domElement.height, cam = new THREE.PerspectiveCamera(30, cw / ch, 0.01, 30);
      const tgtH = C.clone().addScaledVector(U, -0.12 * thigh), Mh = R.h.matrixWorld, tgt = tgtH.clone().applyMatrix4(Mh);
      const dist = thigh * sc * 2.2;
      for (const [nom, dir] of [['face', hF.clone()], ['profil', hA.clone()], ['trois quarts', hF.clone().add(hA).normalize()]]) {
        cam.position.copy(tgt).addScaledVector(dir.setY(dir.y + 0.15).normalize(), dist); cam.up.set(0, 1, 0); cam.lookAt(tgt); cam.updateMatrixWorld();
        renderer.render(scene, cam);
        const k = Math.min(1, 520 / Math.max(cw, ch)), cv = document.createElement('canvas'); cv.width = Math.round(cw * k); cv.height = Math.round(ch * k);
        cv.getContext('2d').drawImage(renderer.domElement, 0, 0, cv.width, cv.height); vues.push([nom, cv.toDataURL('image/jpeg', 0.85)]);
      }
    } catch (e) { console.warn('vues aine', e); }
    const t = res.ecart_gauche_droite_mm, tr = res.triangles;
    const texte = 'Mesure de mon aine dans cette pose : écart gauche/droite ' + t.max + ' mm au pire (' + top[0].ou + '), ' + t.moyen + ' mm en moyenne ; au repos j\'étais symétrique à ' + res.symetrie_repos_max_mm + ' mm.'
      + (typeof tr === 'object' ? ' Triangles écrasés : ' + tr.gauche.ecrases + ' à gauche, ' + tr.droite.ecrases + ' à droite.' : '')
      + ' Cuisses : gauche ' + gL.flexion + '° de flexion et ' + gL.ecart + '° d\'écart, droite ' + gR.flexion + '° et ' + gR.ecart + '°. Copie les mesures et envoie-les avec les images.';
    return { ok: true, texte, res, vues };
  } catch (e) { console.warn('mesure aine', e); return { ok: false, texte: 'La mesure a échoué : ' + (e && e.message || e) }; }
}
function montrerMesureAine() {
  const r = mesureAine(), el = addLog(r.ok ? 'ai' : 'err', r.texte);
  if (!r.ok) return r.texte;
  for (const [nom, src] of r.vues) { const im = document.createElement('img'); im.src = src; im.alt = 'Aine, vue de ' + nom; im.style.cssText = 'display:block;max-width:100%;border-radius:8px;margin-top:6px'; el.appendChild(im); }
  const json = JSON.stringify(r.res, null, 1), bt = document.createElement('button'); bt.type = 'button'; bt.textContent = 'Copier les mesures'; bt.className = 'chip'; bt.style.marginTop = '6px';
  bt.addEventListener('click', async () => { try { await navigator.clipboard.writeText(json); bt.textContent = 'Copié ✓'; } catch (_) { const ta = document.createElement('textarea'); ta.value = json; ta.style.cssText = 'width:100%;height:120px;font:11px monospace'; el.appendChild(ta); ta.select(); bt.textContent = 'Sélectionne et copie'; } });
  el.appendChild(bt);
  return r.texte + '\nMesures : ' + json;
}
// Sourcils et cils : brun foncé accordé aux cheveux (le noir pur faisait des pointillés durs), bords adoucis
function browSetup() {
  try { vrm.scene.traverse((o) => { if (!o.isMesh || !o.material || o.userData.browDone) return;
    const eb = /eyebrow/i.test(o.name), el = /eyelash/i.test(o.name); if (!eb && !el) return; o.userData.browDone = 1;
    o.material = o.material.clone(); o.material.color.copy(HAIR_COL.value).multiplyScalar(eb ? 0.55 : 0.3); o.material.roughness = 0.9; o.material.metalness = 0;
    o.material.transparent = true; o.material.opacity = eb ? 0.82 : 0.9; o.material.alphaToCoverage = true; o.material.depthWrite = !eb; o.material.needsUpdate = true; }); } catch (e) { console.warn('sourcils', e); }
}
function cleftSetup() {
  try {
    let m = null; vrm.scene.traverse((o) => { if (o.isSkinnedMesh && o.name === 'Body_corps') m = o; });
    if (!m || m.geometry.attributes.aCleft || !bones.hips || !bones.lToes) return;
    const H = bones.hips.getWorldPosition(new THREE.Vector3()), f = bones.lToes.getWorldPosition(new THREE.Vector3()).sub(bones.lFoot.getWorldPosition(new THREE.Vector3()));
    f.y = 0; f.normalize(); const side = new THREE.Vector3(0, 1, 0).cross(f).normalize();
    const P = m.geometry.attributes.position, A = new Float32Array(P.count), V = new THREE.Vector3();
    m.updateWorldMatrix(true, false);
    const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    for (let i = 0; i < P.count; i++) {
      m.getVertexPosition(i, V); V.applyMatrix4(m.matrixWorld).sub(H);
      const lat = Math.abs(V.dot(side)), back = -V.dot(f), y = V.y;
      A[i] = (0.55 * (1 - sm(0.01, 0.05, lat)) + 0.45 * (1 - sm(0.004, 0.018, lat))) * sm(-0.03, 0.03, back) * sm(-0.27, -0.17, y) * (1 - sm(0.03, 0.1, y));
    }
    m.geometry.setAttribute('aCleft', new THREE.BufferAttribute(A, 1));
    // Bassin, fesses, entrejambe : la texture d'origine se raccorde mal sur la ligne du milieu (coupure d'éclairage, rouge) ;
    // la peau y prend une couleur continue, fondue sur les bords de la zone.
    const U = new Float32Array(P.count);
    for (let i = 0; i < P.count; i++) {
      m.getVertexPosition(i, V); V.applyMatrix4(m.matrixWorld).sub(H);
      const lat = Math.abs(V.dot(side)), y = V.y;
      { const F = window.__uniF ?? 0;   // fondu élargi : plus de rectangle clair visible sur la hanche
        U[i] = F ? (1 - sm(0.10, 0.32, lat)) * sm(-0.44, -0.24, y) * (1 - sm(0.02, 0.24, y)) : (1 - sm(0.13, 0.2, lat)) * sm(-0.36, -0.26, y) * (1 - sm(0.06, 0.16, y)); }
      { const bk = -V.dot(f), ub = (1 - sm(0.20, 0.30, lat)) * sm(-0.40, -0.28, y) * (1 - sm(0.06, 0.16, y)) * sm(0.0, 0.06, bk) * (window.__uniB ?? 1); if (ub > U[i]) U[i] = ub; }   // fesses : teinte continue jusque sous le pli (plus de plaques rouges de la texture d'origine)
    }
    m.geometry.setAttribute('aUni', new THREE.BufferAttribute(U, 1));
    { const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', m.geometry.attributes.position); if (m.geometry.index) g2.setIndex(m.geometry.index); g2.computeVertexNormals(); const Nn = g2.attributes.normal.array, ix = g2.index ? g2.index.array : null; if (ix) { const nv = Nn.length / 3, S = new Float32Array(Nn.length); for (let it = 0; it < (window.__ngIt ?? 30); it++) { S.set(Nn); for (let t = 0; t < ix.length; t += 3) { const a = ix[t] * 3, b = ix[t + 1] * 3, c = ix[t + 2] * 3; for (let k = 0; k < 3; k++) { const sm = Nn[a + k] + Nn[b + k] + Nn[c + k]; S[a + k] += sm; S[b + k] += sm; S[c + k] += sm; } } for (let v = 0; v < nv; v++) { const x = S[3 * v], y = S[3 * v + 1], z = S[3 * v + 2], l = Math.hypot(x, y, z) || 1; Nn[3 * v] = x / l; Nn[3 * v + 1] = y / l; Nn[3 * v + 2] = z / l; } } } m.geometry.setAttribute('aNg', g2.attributes.normal); }   // lissée sur le voisinage : ne suit pas les petites facettes   // normale géométrique lisse (les normales du modèle sont redressées par endroits)
    try {   // moyenne de la peau sur sa texture (zone sûre : pixels clairs uniquement)
      const img = m.material.map && m.material.map.image;
      if (img && img.width) {
        const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d'); g.drawImage(img, 0, 0, 64, 64);
        const d = g.getImageData(0, 0, 64, 64).data; let r = 0, gg = 0, b = 0, n = 0;
        for (let i = 0; i < d.length; i += 4) { const l = d[i] + d[i + 1] + d[i + 2]; if (l > 300 && d[i] - d[i + 2] < 90) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; n++; } }
        if (n > 50) {
          SKIN_AVG.value.setRGB(r / n / 255, gg / n / 255, b / n / 255, THREE.SRGBColorSpace).multiply(new THREE.Color(SKIN_TONE));
          const ds = MONS.DESAT.value, lu = SKIN_AVG.value.r * 0.2126 + SKIN_AVG.value.g * 0.7152 + SKIN_AVG.value.b * 0.0722;   // meme correction que la texture : sinon les fesses (teinte unie) restent orange
          SKIN_AVG.value.setRGB(SKIN_AVG.value.r * (1 - ds) + lu * ds, SKIN_AVG.value.g * (1 - ds) + lu * ds, SKIN_AVG.value.b * (1 - ds) + lu * ds);
        }
      }
    } catch (_) {}
  } catch (e) { console.warn('sillon', e); }
}
const AREO_WR = { value: window.__awr ?? 1 }; window.__AWR = AREO_WR;
const SSS_ON = { value: window.__noSSS ? 0 : 1 }; window.__SSS = SSS_ON;
/* Courbure de la peau par sommet (pose de repos) : |Δnormale| / |Δposition| moyen sur les arêtes, en 1/m, ramené à 0-1
   (rayon ≥ 25 cm → 0 ; rayon ≤ 2 cm → 1). Sert à la diffusion pré-intégrée : la lumière passe plus loin là où la peau est très courbée. */
function skinCurv(g) {
  if (g.getAttribute('aCurv')) return;
  const P = g.getAttribute('position'), N = g.getAttribute('normal'), I = g.index, n = P.count; if (!N || !I) { g.setAttribute('aCurv', new THREE.BufferAttribute(new Float32Array(n), 1)); return; }
  const sum = new Float32Array(n), cnt = new Float32Array(n), ix = I.array;
  const edge = (a, b) => { const dx = P.getX(a) - P.getX(b), dy = P.getY(a) - P.getY(b), dz = P.getZ(a) - P.getZ(b), L = Math.hypot(dx, dy, dz); if (L < 1e-5) return;
    const nx = N.getX(a) - N.getX(b), ny = N.getY(a) - N.getY(b), nz = N.getZ(a) - N.getZ(b); const c = Math.hypot(nx, ny, nz) / L; sum[a] += c; cnt[a]++; sum[b] += c; cnt[b]++; };
  for (let t = 0; t < ix.length; t += 3) { edge(ix[t], ix[t + 1]); edge(ix[t + 1], ix[t + 2]); edge(ix[t + 2], ix[t]); }
  const A = new Float32Array(n); for (let v = 0; v < n; v++) { const c = cnt[v] ? sum[v] / cnt[v] : 0; A[v] = Math.min(1, Math.max(0, (c - 4) / 46)); }
  // un lissage (moyenne des voisins) : la courbure d'un maillage est bruitée d'un sommet à l'autre
  const B = new Float32Array(n), C = new Float32Array(n); for (let t = 0; t < ix.length; t += 3) for (let j = 0; j < 3; j++) { const a = ix[t + j], b = ix[t + (j + 1) % 3]; B[a] += A[b]; C[a]++; B[b] += A[a]; C[b]++; }
  for (let v = 0; v < n; v++) A[v] = C[v] ? (A[v] + B[v] / C[v]) * 0.5 : A[v];
  g.setAttribute('aCurv', new THREE.BufferAttribute(A, 1)); window.__curvStat = window.__curvStat || []; let m = 0; for (const x of A) m += x; window.__curvStat.push([n, +(m / n).toFixed(3)]);
}
function skinUpgrade() {
  if (!vrm || !vrm.isGlb || window.__noskin || SKIN_WRAP === THREE.ShaderChunk.lights_physical_pars_fragment) return;
  if (!poreTex) poreTex = makePores();
  const made = new Map();                   // le visage et le corps partagent la même peau
  vrm.scene.traverse((o) => {
    if (!o.isMesh || !o.material || Array.isArray(o.material) || o.material.name !== 'Peau' || o.material.userData.skin) return;
    const old = o.material;
    try { skinCurv(o.geometry); } catch (e) { console.warn('courbure', e); }
    if (o.geometry.attributes.position.count === 62437 && !window.__norelief) { PEAU_R.uRelief.value = window.__relief ?? 2.2; try { o.updateWorldMatrix(true, false); PEAU_R.uRk.value = o.getWorldScale(new THREE.Vector3()).y; } catch (_) {} }   // corps d'origine d'Aiko : relief anatomique (repères relevés sur CE maillage)
    if (o.geometry.attributes.position.count === 62437 && typeof MORPHO !== 'undefined') { try { MORPHO.mesh = o; if (!o.geometry.attributes.aMorph) o.geometry.setAttribute('aMorph', new THREE.BufferAttribute(new Float32Array(62437).fill(1), 1)); MORPHO.on = true; } catch (_) {} }   // morphodynamique (19c) : corps d'origine seulement
    else if (!o.geometry.attributes.aMorph) o.geometry.setAttribute('aMorph', new THREE.BufferAttribute(new Float32Array(o.geometry.attributes.position.count), 1));   // autres maillages de peau (même matériau) : jamais déformés
    if (made.has(old)) { o.material = made.get(old); return; }
    const m = new THREE.MeshPhysicalMaterial({
      name: 'Peau', map: old.map, color: old.color.clone().multiply(new THREE.Color(SKIN_TONE)), roughness: window.__rough ?? 0.44, metalness: 0,
      normalMap: poreTex, normalScale: new THREE.Vector2(window.__pore ?? 0.32, window.__pore ?? 0.32), roughnessMap: window.__noRoughMap ? null : roughTex,
      sheen: window.__sheen ?? 0.15, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xffffff), specularIntensity: window.__spec ?? 0.75,
      clearcoat: window.__cc ?? 0.15, clearcoatRoughness: 0.32,                 // film hydraté (sébum, crème) : reflets doux et larges comme sur la référence d'Aiko, pas plastique
      envMapIntensity: window.__envSkin ?? 0.45, side: old.side,   // moins de lumière d'ambiance uniforme : la forme se lit par la lumière principale (avant 0,75 : corps aplati, épaules surexposées)
    });
    m.userData.skin = true;
    m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', SKIN_WRAP);
      sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>', '{ float zc_ = ( 1.0 - smoothstep( 0.07, 0.10, abs( vRest.x ) ) ) * ( 1.0 - smoothstep( 0.30, 0.34, vRest.y ) ) * step( 0.12, vRest.y ); if ( length( vNg ) > 0.5 ) { vec3 vd_ = normalize( vViewPosition ), ng_ = normalize( vNg ) * faceDirection, r_ = reflect( -vd_, normal ); hz_ = saturate( 1.0 + uHzK * dot( r_, ng_ ) ); hz_ = mix( 1.0, hz_ * hz_, zc_ ); float dn_ = dot( ng_, normalize( ( viewMatrix * vec4( 0.0, -1.0, 0.0, 0.0 ) ).xyz ) ); hz_ *= mix( 1.0, uSoK, zc_ * smoothstep( 0.15, 0.65, dn_ ) ); ngG_ = ng_; zcG_ = zc_; } if ( zc_ > 0.0 ) { vec3 dnx_ = dFdx( normal ), dny_ = dFdy( normal ); float va_ = dot( dnx_, dnx_ ) + dot( dny_, dny_ ); float a2_ = material.roughness * material.roughness + zc_ * min( uSaaK * va_, 0.6 ); material.roughness = min( sqrt( a2_ ), 1.0 ); } }\n#include <lights_fragment_begin>');   // zc_ : limité à l'entrejambe et la vulve (bande du milieu, sous le bassin)
      // Ombres portées sur la peau : adoucies (la peau diffuse la lumière, une ombre n'y est jamais noire ni découpée)
      { const lf = THREE.ShaderChunk.lights_fragment_begin, re = /getShadow\( directionalShadowMap\[ i \][^;]*?vDirectionalShadowCoord\[ i \] \)/;
        if (re.test(lf)) { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>', lf.replace(re, (x) => { const tap = (ox, oy) => x.replace('vDirectionalShadowCoord[ i ] )', '( vDirectionalShadowCoord[ i ] + vec4( ' + ox + ' * uShB, ' + oy + ' * uShB, 0.0, 0.0 ) ) )');   // 5 lectures décalées : bord d'ombre fondu au lieu de crénelé
          return 'mix( 1.0, ( ' + x + ' + ' + tap('1.0', '0.6') + ' + ' + tap('-0.6', '1.0') + ' + ' + tap('-1.0', '-0.6') + ' + ' + tap('0.6', '-1.0') + ' ) * 0.2, uShK * ( 1.0 - smoothstep( 0.3, 0.58, vMons.z ) ) )'; })); window.__shK = 1;
          sh.fragmentShader = sh.fragmentShader.replace(/directLight\.color \*= (\( directLight\.visible && receiveShadow \) \? mix\( 1\.0,[\s\S]*?vDirectionalShadowCoord[\s\S]*?: 1\.0);/g, (x, e) => 'directLight.color *= skinShadow( ' + e + ' );');
          sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'vec3 skinShadow( float s ) { return uSSS > 0.5 ? vec3( pow( s, 0.6 ), pow( s, 1.0 ), pow( s, 1.12 ) ) : vec3( s ); }   // pénombre : la lumière rouge passe sous le bord de l\'ombre (Penner)\nvoid main() {'); } }
      squashPatch(sh); if (typeof morphoPatch === 'function') morphoPatch(sh); };
    m.customProgramCacheKey = () => 'aiko-skin-sq';
    made.set(old, m); o.material = m;
  });
}
// Couleur de la tenue : on reteint le tissu sombre de la texture, la chemise claire et la peau ne bougent pas.
let tintV = store.get('aiko.tint', '#16161a');
const tintSrc = new WeakMap();
function applyTint() {
  const row = $('#row-tint');
  const meshes = [];
  if (vrm && vrm.isGlb) vrm.scene.traverse((o) => { if (o.isMesh && /look|outfit|cloth/i.test(o.name) && o.material && o.material.map) meshes.push(o); });
  row.hidden = !meshes.length;
  $('#row-outfit').hidden = !!meshes.length;
  row.querySelectorAll('.chip').forEach((b) => b.classList.toggle('on', b.dataset.tint === tintV));
  for (const o of meshes) {
    const mat = o.material;
    let src = tintSrc.get(mat);
    if (!src) { src = { map: mat.map }; tintSrc.set(mat, src); }
    if (!tintV) { if (mat.map !== src.map) { mat.map.dispose(); mat.map = src.map; mat.needsUpdate = true; } continue; }
    try {
      const img = src.map.image, w = img.width, h = img.height;
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      const cx = cv.getContext('2d', { willReadFrequently: true });
      cx.drawImage(img, 0, 0, w, h);
      const id = cx.getImageData(0, 0, w, h), d = id.data;
      const c = new THREE.Color(tintV).convertLinearToSRGB();
      const tr = c.r * 255, tg = c.g * 255, tb = c.b * 255, tl = Math.max(40, 0.3 * tr + 0.59 * tg + 0.11 * tb);
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i], g = d[i + 1], b = d[i + 2];
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = 0.3 * r + 0.59 * g + 0.11 * b;
        if (mx - mn > 38 || l > 150) continue;                  // peau, chemise blanche, boutons clairs : intacts
        const k = Math.min(1, (150 - l) / 30);                  // fondu doux vers les zones claires
        const f = (l / 62) * (62 / tl);                         // garde les plis et les ombres du tissu
        d[i] = r + (Math.min(255, tr * f) - r) * k; d[i + 1] = g + (Math.min(255, tg * f) - g) * k; d[i + 2] = b + (Math.min(255, tb * f) - b) * k;
      }
      cx.putImageData(id, 0, 0);
      const tex = new THREE.CanvasTexture(cv);
      tex.flipY = src.map.flipY; tex.colorSpace = src.map.colorSpace; tex.wrapS = src.map.wrapS; tex.wrapT = src.map.wrapT;
      tex.anisotropy = src.map.anisotropy; tex.channel = src.map.channel;
      if (mat.map !== src.map) mat.map.dispose();
      mat.map = tex; mat.needsUpdate = true;
    } catch (e) { console.warn('[Aiko] teinte', e); }
  }
}
document.querySelectorAll('#row-tint .chip').forEach((b) => b.addEventListener('click', () => {
  tintV = b.dataset.tint; store.set('aiko.tint', tintV); applyTint();
}));

let vrm = null;
let bones = {};
/* Points de contact des pieds pris sur la VRAIE peau, au repos, chacun rattache a l'os qui le porte (pied ou orteils).
   L'ancrage au sol utilisait des points estimes (cheville - 7 cm, orteils - 9 mm, bout des orteils - 12 mm) :
   mesure le 28/11, la peau passait jusqu'a 2 cm sous le sol en marchant, 3,3 cm au trot, et flottait a d'autres moments.
   On garde toute la surface du pied sous la cheville (semelle, talon, dessus du pied pour quand elle est a genoux),
   decimee sur une grille de 1,6 cm : environ deux cents sommets par pied (mesure : ~0,3 ms par image). */
/* Recherche en deux temps du point le plus bas : points grossiers (une case = un sommet), puis TOUS les vrais sommets autour du plus bas
   d'entre eux. Mesure : pied retourne a quatre pattes, la grille seule laissait passer la peau 4,9 mm sous le sol. */
function voisinsFins(P, region, coarse, r) {
  const h = new Map(), key = (x, y, z) => x + ',' + y + ',' + z, W = new THREE.Vector3(), cs = r;
  for (const i of region) { W.fromBufferAttribute(P, i); const k = key(Math.floor(W.x / cs), Math.floor(W.y / cs), Math.floor(W.z / cs)); let a = h.get(k); if (!a) h.set(k, (a = [])); a.push(i); }
  const NB = new Map(), V = new THREE.Vector3();
  for (const c of coarse) { if (NB.has(c)) continue; V.fromBufferAttribute(P, c); const cx = Math.floor(V.x / cs), cy = Math.floor(V.y / cs), cz = Math.floor(V.z / cs), out = [];
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) { const a = h.get(key(cx + dx, cy + dy, cz + dz)); if (a) for (const j of a) if (j !== c && W.fromBufferAttribute(P, j).distanceToSquared(V) <= r * r) out.push(j); }
    NB.set(c, Int32Array.from(out)); }
  return NB;
}
function footPoints() {
  const cand = [];
  vrm.scene.traverse((o) => { if (o.isSkinnedMesh && !/^wear_/.test(o.name)) cand.push(o); });
  const corps = cand.find((o) => o.name === 'Body_corps') || cand.sort((a, b) => b.geometry.attributes.position.count - a.geometry.attributes.position.count)[0] || null;   // le corps, jamais un vetement
  if (!corps || !bones.lFoot) return null;
  // indices des sommets (et non des points rattaches a un os) : la silhouette change l'echelle des os BRUTS, que la peau suit
  // et pas les os normalises ; des points rigides sur les os normalises s'ecartaient de la peau (6 mm debout, mesure).
  try { vrm.humanoid.update(); } catch (_) {}
  rig.updateMatrixWorld(true); corps.updateWorldMatrix(true, false);
  const P = corps.geometry.attributes.position, W = new THREE.Vector3();
  const H = bones.hips.getWorldPosition(new THREE.Vector3());
  const fL = bones.lFoot.getWorldPosition(new THREE.Vector3()), fR = bones.rFoot.getWorldPosition(new THREE.Vector3());
  const hAnk = Math.min(fL.y, fR.y), grid = { L: new Map(), R: new Map() }, top = { L: new Map(), R: new Map() }, region = [];
  for (let i = 0; i < P.count; i++) {
    corps.getVertexPosition(i, W); W.applyMatrix4(corps.matrixWorld);
    if (W.y > hAnk) continue;                                            // sous la cheville : semelle, talon, dessus du pied
    const k = (W.x - H.x) * (fL.x - H.x) > 0 ? 'L' : 'R';
    if (W.distanceTo(k === 'L' ? fL : fR) > 0.32) continue;
    region.push(i);
    const key = Math.round(W.x / 0.016) + ',' + Math.round(W.y / 0.016) + ',' + Math.round(W.z / 0.016);
    const prev = grid[k].get(key); if (prev && prev[1] <= W.y) continue;   // une case de 1,6 cm = son sommet le plus bas (erreur < 1 mm sur la courbe du talon, cout divise par deux)
    grid[k].set(key, [i, W.y]);
    const pt = top[k].get(key); if (!pt || pt[1] < W.y) top[k].set(key, [i, W.y]);   // et son sommet le plus haut : le dessus du pied, quand le pied est retourne
  }
  const rawF = { L: vrm.humanoid.getRawBoneNode('leftFoot'), R: vrm.humanoid.getRawBoneNode('rightFoot') };
  const out = { mesh: corps, L: [...grid.L.values()].map((x) => x[0]), R: [...grid.R.values()].map((x) => x[0]),
    LT: [...top.L.values()].map((x) => x[0]), RT: [...top.R.values()].map((x) => x[0]),
    raw: rawF, q0: { L: rawF.L ? rawF.L.getWorldQuaternion(new THREE.Quaternion()) : null, R: rawF.R ? rawF.R.getWorldQuaternion(new THREE.Quaternion()) : null } };
  out.NB = voisinsFins(P, region, [...out.L, ...out.R, ...out.LT, ...out.RT], 0.02);
  return out;
}
/* Reste du corps (bassin, ventre, buste, cuisses, genoux et tibias, bras) : vrais sommets de peau par os, a la place des spheres estimees
   (mesure : genou flechi a quatre pattes -20 mm, bas-ventre a plat ventre -8 mm avec les spheres). Chaque groupe garde une borne
   prudente (distance max a son os + marge) : il n'est examine que s'il PEUT etre plus bas que le minimum courant (debout : jamais). */
function bodyPoints() {
  let corps = null; vrm.scene.traverse((o) => { if (o.isSkinnedMesh && o.name === 'Body_corps') corps = o; });
  if (!corps || !corps.skeleton) return null;
  const H = vrm.humanoid, bonesS = corps.skeleton.bones, tgt = new Map();
  for (const n of ['hips', 'spine', 'chest', 'upperChest', 'neck', 'head', 'leftUpperLeg', 'rightUpperLeg', 'leftLowerLeg', 'rightLowerLeg', 'leftShoulder', 'rightShoulder', 'leftUpperArm', 'rightUpperArm', 'leftLowerArm', 'rightLowerArm']) {
    const bn = H.getRawBoneNode(n), i = bn ? bonesS.indexOf(bn) : -1; if (i >= 0) tgt.set(i, { bone: bn, name: n }); }
  for (const nm of ['LeftBreast', 'RightBreast', 'LeftButtock', 'RightButtock']) { const bn = vrm.scene.getObjectByName(nm), i = bn ? bonesS.indexOf(bn) : -1; if (i >= 0) tgt.set(i, { bone: bn, name: nm }); }
  try { H.update(); } catch (_) {}
  rig.updateMatrixWorld(true); corps.updateWorldMatrix(true, false);
  const P = corps.geometry.attributes.position, SI = corps.geometry.attributes.skinIndex, SW = corps.geometry.attributes.skinWeight, W = new THREE.Vector3(), B = new THREE.Vector3();
  const G = new Map(), region = [];
  for (let i = 0; i < P.count; i++) {
    let bw = 0, bj = -1; for (let k = 0; k < 4; k++) { const w = SW.getComponent(i, k); if (w > bw) { bw = w; bj = SI.getComponent(i, k); } }
    const t = tgt.get(bj); if (!t) continue;
    region.push(i);
    let g = G.get(bj); if (!g) G.set(bj, (g = { bone: t.bone, name: t.name, cells: new Map(), R: 0 }));
    W.fromBufferAttribute(P, i); const key = Math.round(W.x / 0.03) + ',' + Math.round(W.y / 0.03) + ',' + Math.round(W.z / 0.03);
    if (!g.cells.has(key)) g.cells.set(key, i);
    corps.getVertexPosition(i, W).applyMatrix4(corps.matrixWorld); g.R = Math.max(g.R, W.distanceTo(t.bone.getWorldPosition(B)));
  }
  const groups = [...G.values()].map((g) => ({ bone: g.bone, name: g.name, pts: [...g.cells.values()], R: g.R * 1.3 + 0.03 }));   // marge : la peau suit aussi les os voisins quand une articulation plie
  const out = { mesh: corps, groups };
  out.NB = voisinsFins(P, region, groups.flatMap((g) => g.pts), 0.035);
  return out;
}
/* Doigts : vrais sommets (pour verifier qu'aucun doigt ne traverse le sol apres le poignet d'appui). */
function fingerSkinPoints() {
  let corps = null; vrm.scene.traverse((o) => { if (o.isSkinnedMesh && o.name === 'Body_corps') corps = o; });
  if (!corps || !corps.skeleton) return null;
  const H = vrm.humanoid, bonesS = corps.skeleton.bones, side = new Map(), pouceB = new Set();
  for (const S of ['left', 'right']) for (const f of ['Thumb', 'Index', 'Middle', 'Ring', 'Little']) for (const j of ['Metacarpal', 'Proximal', 'Intermediate', 'Distal']) {
    const bn = H.getRawBoneNode(S + f + j), i = bn ? bonesS.indexOf(bn) : -1; if (i >= 0) { side.set(i, S === 'left' ? 'L' : 'R'); if (f === 'Thumb') pouceB.add(i); } }
  const pouce = new Set();
  const P = corps.geometry.attributes.position, SI = corps.geometry.attributes.skinIndex, SW = corps.geometry.attributes.skinWeight, W = new THREE.Vector3(), grid = { L: new Map(), R: new Map() }, region = [];
  for (let i = 0; i < P.count; i++) {
    let bw = 0, bj = -1; for (let k = 0; k < 4; k++) { const w = SW.getComponent(i, k); if (w > bw) { bw = w; bj = SI.getComponent(i, k); } }
    const s = side.get(bj); if (!s) continue;
    region.push(i); W.fromBufferAttribute(P, i); if (pouceB.has(bj)) pouce.add(i);
    const key = Math.round(W.x / 0.012) + ',' + Math.round(W.y / 0.012) + ',' + Math.round(W.z / 0.012);
    if (!grid[s].has(key)) grid[s].set(key, i);
  }
  const out = { mesh: corps, L: [...grid.L.values()], R: [...grid.R.values()], pouce };
  out.NB = voisinsFins(P, region, [...out.L, ...out.R], 0.016);
  return out;
}
/* Paume : vrais sommets de la peau portes par l'os de la main (paume, dos, poignet ; pas les doigts). Quand la main sert d'appui
   (roue, pompes, a quatre pattes), c'est elle qui touche le sol ; une sphere de 3,5 cm autour de l'os laissait les doigts
   traverser le sol (mesure : -110 mm en roue, -72 mm en pompes) et la paume flotter. Une case de 1 cm = un sommet. */
function handPoints() {
  const corps = (() => { let c = null; vrm.scene.traverse((o) => { if (o.isSkinnedMesh && o.name === 'Body_corps') c = o; }); return c; })();
  if (!corps || !corps.skeleton) return null;
  const hb = { L: vrm.humanoid.getRawBoneNode('leftHand'), R: vrm.humanoid.getRawBoneNode('rightHand') }; if (!hb.L || !hb.R) return null;
  const bi = { L: corps.skeleton.bones.indexOf(hb.L), R: corps.skeleton.bones.indexOf(hb.R) }; if (bi.L < 0 || bi.R < 0) return null;
  try { vrm.humanoid.update(); } catch (_) {}
  rig.updateMatrixWorld(true); corps.updateWorldMatrix(true, false);
  const P = corps.geometry.attributes.position, SI = corps.geometry.attributes.skinIndex, SW = corps.geometry.attributes.skinWeight, W = new THREE.Vector3(), grid = { L: new Map(), R: new Map() }, region = [];
  for (let i = 0; i < P.count; i++) {
    let bw = 0, bj = -1; for (let k = 0; k < 4; k++) { const w = SW.getComponent(i, k); if (w > bw) { bw = w; bj = SI.getComponent(i, k); } }
    const s = bj === bi.L ? 'L' : bj === bi.R ? 'R' : null; if (!s) continue;
    W.fromBufferAttribute(P, i); region.push(i);
    const key = Math.round(W.x / 0.01) + ',' + Math.round(W.y / 0.01) + ',' + Math.round(W.z / 0.01);
    if (!grid[s].has(key)) grid[s].set(key, i);
  }
  const out = { mesh: corps, L: [...grid.L.values()], R: [...grid.R.values()] };
  out.NB = voisinsFins(P, region, [...out.L, ...out.R], 0.015);
  return out;
}
/* Main en COLLISIONNEURS par os (recette des jeux et de la VR : un collisionneur par phalange, collé à son os et ajusté au maillage — Meta
   Interaction SDK, « bone proxy colliders ») : ici de VRAIS sommets de la peau, regroupés par l'os qui les porte, et recalculés avec la même
   formule que la carte graphique (mélange des os, poids compris) — un mélange rigide par os se trompait de 4 à 6 mm aux articulations pliées
   (mesuré). Un essai de repli se teste en quelques multiplications, sans re-skinner tout le maillage. Mesuré : bout des doigts 28-29 mm
   au-delà de la dernière articulation, rayon 7-11 mm — l'ancien modèle (pulpe à 21 mm, rayon 2 mm) ne voyait pas le vrai bout du doigt. */
function rigidHandProxy() {
  let corps = null; vrm.scene.traverse((o) => { if (o.isSkinnedMesh && o.name === 'Body_corps') corps = o; });
  if (!corps || !corps.skeleton) return null;
  try { vrm.humanoid.update(); } catch (_) {}
  rig.updateMatrixWorld(true); corps.updateWorldMatrix(true, false);
  const H = vrm.humanoid, BS = corps.skeleton.bones, ent = new Map(), out = { l: {}, r: {}, mesh: corps };
  const J = { Thumb: ['Metacarpal', 'Proximal', 'Distal'], Index: ['Proximal', 'Intermediate', 'Distal'], Middle: ['Proximal', 'Intermediate', 'Distal'], Ring: ['Proximal', 'Intermediate', 'Distal'], Little: ['Proximal', 'Intermediate', 'Distal'] };
  for (const [S, hk] of [['left', 'l'], ['right', 'r']]) {
    const add = (name, vox) => { const raw = H.getRawBoneNode(name), i = raw ? BS.indexOf(raw) : -1; if (i < 0) return null;
      const e = { name, raw, bone: i, vox, cells: new Map() }; ent.set(i, e); return e; };
    for (const f in J) out[hk][f] = J[f].map((j) => add(S + f + j, 0.0065)).filter(Boolean);
    out[hk].Hand = add(S + 'Hand', 0.014);          // toute la main (paume ET dos : le dos peut buter, vu — main sous le menton, dos dans le cou)
  }
  const P = corps.geometry.attributes.position, SI = corps.geometry.attributes.skinIndex, SW = corps.geometry.attributes.skinWeight, W = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    let bw = 0, bj = -1; for (let k = 0; k < 4; k++) { const w = SW.getComponent(i, k); if (w > bw) { bw = w; bj = SI.getComponent(i, k); } }
    const e = ent.get(bj); if (!e) continue;
    corps.getVertexPosition(i, W).applyMatrix4(corps.matrixWorld);
    const key = Math.round(W.x / e.vox) + ',' + Math.round(W.y / e.vox) + ',' + Math.round(W.z / e.vox);
    if (!e.cells.has(key)) { const q = W.clone(); q.i = i; e.cells.set(key, q); }
  }
  // PULPE réelle de l'index (bout du doigt, côté paume) : le sommet de la dernière phalange le plus côté paume parmi ceux du dernier quart
  // de sa longueur. Le contact « bout du doigt » visait un point à 21 mm de l'articulation, sur l'axe ; le vrai bout est à 28-29 mm et la
  // pulpe 6-7 mm côté paume (mesuré) : l'index s'enfonçait de 5 à 7 mm dans la mâchoire, le nez, l'oreille.
  for (const hk of ['l', 'r']) {
    const e = out[hk].Index && out[hk].Index[2], h = out[hk].Hand; if (!e || !h) continue;
    const hp = h.raw.getWorldPosition(new THREE.Vector3()), nm = (n) => H.getRawBoneNode((hk === 'l' ? 'left' : 'right') + n).getWorldPosition(new THREE.Vector3());
    const F = nm('MiddleProximal').sub(hp).normalize(), T = nm('IndexProximal').sub(nm('LittleProximal')); T.addScaledVector(F, -T.dot(F)).normalize();
    const N = new THREE.Vector3().crossVectors(F, T).normalize(); if (hk === 'l') N.negate();
    const j = e.raw.getWorldPosition(new THREE.Vector3()), pts = [...e.cells.values()];
    const ax = pts.reduce((m, p) => (p.distanceTo(j) > m.distanceTo(j) ? p : m), j).clone().sub(j), L = ax.length(); ax.normalize();
    let best = -1e9, bk = -1; pts.forEach((p, k) => { const v = p.clone().sub(j), al = v.dot(ax); if (al < 0.7 * L) return; const sc = v.dot(N); if (sc > best) { best = sc; bk = k; } });
    out[hk].pad = bk;                                                     // indice dans la liste des sommets de la dernière phalange de l'index
  }
  const B = corps.bindMatrix;
  for (const e of ent.values()) {
    const pts = [...e.cells.values()], n = pts.length; e.n = n; e.idx = Int32Array.from(pts, (p) => p.i);
    e.v = new Float32Array(n * 3); e.ji = new Uint16Array(n * 4); e.jw = new Float32Array(n * 4);
    pts.forEach((p, k) => { W.fromBufferAttribute(P, p.i).applyMatrix4(B); e.v[k * 3] = W.x; e.v[k * 3 + 1] = W.y; e.v[k * 3 + 2] = W.z;
      for (let q = 0; q < 4; q++) { e.ji[k * 4 + q] = SI.getComponent(p.i, q); e.jw[k * 4 + q] = SW.getComponent(p.i, q); } });
    e.bones = [...new Set([...e.ji].filter((bi, q) => e.jw[q] > 0))];
    // deux grappes le long de la phalange (moitié proche, moitié lointaine), chacune dans sa sphère : une seule distance suffit
    // le plus souvent à savoir qu'une grappe entière est loin de la peau (ou toute dedans)
    const inv = new THREE.Matrix4().copy(e.raw.matrixWorld).invert(), all = pts.map((p, k) => k);
    const ctr0 = pts.reduce((a, p) => a.add(p), new THREE.Vector3()).multiplyScalar(1 / Math.max(1, n));
    const far = pts.reduce((m, p) => (p.distanceTo(ctr0) > m.distanceTo(ctr0) ? p : m), ctr0), ax = far.clone().sub(ctr0).normalize();
    const parts = e.name.endsWith('Hand') ? [all] : [all.filter((k) => pts[k].clone().sub(ctr0).dot(ax) < 0), all.filter((k) => pts[k].clone().sub(ctr0).dot(ax) >= 0)].filter((a) => a.length);
    e.cl = parts.map((ks) => { const c = ks.reduce((a, k) => a.add(pts[k]), new THREE.Vector3()).multiplyScalar(1 / ks.length);
      const R = ks.reduce((m, k) => Math.max(m, pts[k].distanceTo(c)), 0) + 0.005;   // + marge : le mélange aux articulations écarte un peu la peau du repère de l'os
      return { c: c.applyMatrix4(inv), R, k: Int16Array.from(ks) }; });
    delete e.cells;
  }
  return out;
}
const groups = { top: [], bottom: [], full: [], shoes: [], hair: [], glasses: [] };
const OUTFIT_SHOW = {
  nue:      { top: 0, bottom: 0, full: 0, shoes: 0 },
  moitie:   { top: 0, bottom: 1, full: 0, shoes: 1 },
  habillee: { top: 1, bottom: 1, full: 1, shoes: 1 },
};
const OUTFIT_LABEL = { nue: 'Tenue : nue', moitie: 'Tenue : moitié', habillee: 'Tenue : habillée' };
let hairOn = true, glassesOn = false;
let currentOutfit = store.get('aiko.outfit', 'habillee');
if (!OUTFIT_SHOW[currentOutfit]) currentOutfit = 'habillee';
let greeted = false;

// Poses : turn = rotation du corps, sit = assise (0..1), lie = allongée (0..1)
const POSES = {
  front: { label: 'Debout',   turn: 0,    sit: 0, lie: 0 },
  sit:   { label: 'Assise',   turn: 0,    sit: 1, lie: 0 },
  side:  { label: 'De côté',  turn: 0.85, sit: 0, lie: 0 },
  bed:   { label: 'Allongée', turn: 0,    sit: 0, lie: 1 },
};
let currentPose = store.get('aiko.pose', 'front');
if (!POSES[currentPose]) currentPose = 'front';
const poseCur = { turn: 0, sit: 0, lie: 0 };
// Mesures du modèle chargé (pour asseoir/coucher n'importe quel VRM à la bonne hauteur)
const body = { upper: 0.4, lower: 0.4, foot: 0.08, height: 1.5, hipsY: 0, legDir: -1 };

// Classe un mesh d'après son nom + le nom de ses matériaux (convention VRoid : Tops_01_CLOTH, etc.)
function categorize(o) {
  const mats = Array.isArray(o.material) ? o.material : [o.material];
  const matNames = mats.map((m) => (m && m.name) || '').join(' ').toLowerCase();
  const s = (o.name || '').toLowerCase() + ' ' + matNames;
  if (/glass|megane/.test(s)) return 'glasses';
  if (/hair/.test(s)) return 'hair';
  if (/skin/.test(matNames)) return 'other';               // la peau n'est jamais masquée
  if (/shoe|boot|sock|sneaker|sandal|heel|loafer/.test(s)) return 'shoes';
  if (/onepiece|one_piece|dress|robe|gown|kimono|jumpsuit/.test(s)) return 'full';   // pièce unique haut+bas
  if (/bottom|pants|trouser|skirt|shorts|panties|underwear|leggings|tights|briefs/.test(s)) return 'bottom';
  if (/top|shirt|blouse|jacket|blazer|coat|suit|sweater|hoodie|vest|cardigan|uniform|brassiere|bra\b/.test(s)) return 'top';
  return 'other';
}

function disposeCurrent() {
  if (!vrm) return;
  rig.remove(vrm.scene);
  VRMUtils.deepDispose(vrm.scene);
  vrm = null;
  bones = {};
}

function onLoaded(gltf, label, isDemo) {
  let next = gltf.userData && gltf.userData.vrm;
  if (!next) { try { next = makeGlbAvatar(gltf); } catch (e) { console.error(e); next = null; } }
  if (!next) { loaderFail('Ce fichier n\'est ni un VRM ni un avatar GLB compatible (squelette Mixamo / Avaturn).'); return; }
  disposeCurrent();
  for (const k in groups) groups[k] = [];

  // Optimisations three-vrm : sommets inutilisés supprimés, squelettes fusionnés.
  // Protégées : un échec ici ne doit pas empêcher l'affichage.
  if (!next.isGlb) {
    try { VRMUtils.removeUnnecessaryVertices(gltf.scene); } catch (e) { console.warn('[Aiko] removeUnnecessaryVertices', e); }
    try { if (VRMUtils.combineSkeletons) VRMUtils.combineSkeletons(gltf.scene); } catch (e) { console.warn('[Aiko] combineSkeletons', e); }
  }

  vrm = next;
  if (!vrm.isGlb) VRMUtils.rotateVRM0(vrm);
  setRealistic(!!vrm.isGlb);
  vrm.scene.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.frustumCulled = false;
      const c = /^wear_/.test(o.name) ? 'other' : categorize(o);
      if (c !== 'other') groups[c].push(o);
    }
  });
  if (vrm.lookAt) vrm.lookAt.target = lookAtTarget;
  rig.position.set(0, 0, 0); WORLD.x = WORLD.z = 0;
  rig.rotation.set(0, 0, 0);
  rig.add(vrm.scene);

  // Os mis en cache une fois (plus de recherche à chaque image)
  const bn = (n) => { try { return vrm.humanoid ? vrm.humanoid.getNormalizedBoneNode(n) : null; } catch (_) { return null; } };
  bones = {
    hips: bn('hips'), spine: bn('spine'), chest: bn('chest'), uChest: bn('upperChest'), neck: bn('neck'), head: bn('head'), lSh: bn('leftShoulder'), rSh: bn('rightShoulder'),
    lArm: bn('leftUpperArm'), rArm: bn('rightUpperArm'), lLowArm: bn('leftLowerArm'), rLowArm: bn('rightLowerArm'), lHand: bn('leftHand'), rHand: bn('rightHand'),
    lFoot: bn('leftFoot'), rFoot: bn('rightFoot'), lToes: bn('leftToes'), rToes: bn('rightToes'),
    lUpLeg: bn('leftUpperLeg'), rUpLeg: bn('rightUpperLeg'), lLowLeg: bn('leftLowerLeg'), rLowLeg: bn('rightLowerLeg'),
  };
  // Doigts : légèrement repliés, comme une main détendue (sinon main raide de mannequin)
  bones.fingers = [];
  for (const [side, sg] of [['left', -1], ['right', 1]]) {
    ['Index', 'Middle', 'Ring', 'Little'].forEach((f, i) => {
      [['Proximal', 0.16], ['Intermediate', 0.3], ['Distal', 0.14]].forEach(([seg, a]) => { const n = bn(side + f + seg); if (n) bones.fingers.push([n, sg * a * (1 + i * 0.22)]); });   // main au repos : doigts souples, légèrement plus pliés vers l'auriculaire
    });
  }
  jigSetup(vrm.scene);
  try { skinSetup(vrm.scene); surfSetup(); } catch (e) { console.warn('contact', e); }
  // Doigts individuels (pour les formes de main : index pointé, pouce levé, V, poing…)
  bones.hand = { r: {}, l: {} };
  for (const [side, k] of [['right', 'r'], ['left', 'l']]) {
    for (const f of ['Index', 'Middle', 'Ring', 'Little']) bones.hand[k][f] = ['Proximal', 'Intermediate', 'Distal'].map((sg) => bn(side + f + sg)).filter(Boolean);
    bones.hand[k].Thumb = ['ThumbMetacarpal', 'ThumbProximal', 'ThumbDistal'].map((sg) => bn(side + sg)).filter(Boolean);
  }
  // Mesures prises debout, avant toute pose
  rig.updateMatrixWorld(true);
  try { buildBodyMap(bones); } catch (e) { bodyMap = null; }
  const wp = (n) => { const b = bn(n); return b ? b.getWorldPosition(new THREE.Vector3()) : null; };
  const pU = wp('leftUpperLeg'), pL = wp('leftLowerLeg'), pF = wp('leftFoot'), pH = wp('head');
  if (pU && pL && pF) { body.upper = pU.distanceTo(pL); body.lower = pL.distanceTo(pF); body.foot = Math.max(0.02, pF.y); }
  if (pH) body.height = pH.y + 0.16;
  body.hipsY = bones.hips ? bones.hips.position.y : 0; body.hipsX = bones.hips ? bones.hips.position.x : 0; body.hipsZ = bones.hips ? bones.hips.position.z : 0;
  { const te = (n, t) => { const e = vrm.scene.getObjectByName(n), p = wp(t); return e && p ? e.getWorldPosition(new THREE.Vector3()).sub(p) : null; };
    const L = te('LeftToe_End', 'leftToes'), R = te('RightToe_End', 'rightToes'); body.toeEnd = L && R ? { L, R } : null; }   // bout des orteils, par rapport à leur base
  body.anchL = wp('leftFoot'); body.anchR = wp('rightFoot');   // position des pieds au sol, au repos : cibles pour l'IK jambes (postures porteuses)
  try { body.footPts = footPoints(); } catch (e) { body.footPts = null; console.warn('pieds', e); }
  try { body.handPts = handPoints(); } catch (e) { body.handPts = null; console.warn('paumes', e); }
  try { body.bodyPts = bodyPoints(); } catch (e) { body.bodyPts = null; console.warn('corps', e); }
  try { body.fingerPts = fingerSkinPoints(); } catch (e) { body.fingerPts = null; console.warn('doigts', e); }
  try { body.handRig = rigidHandProxy(); } catch (e) { body.handRig = null; console.warn('main rigide', e); }
  body.legDir = (vrm.meta && vrm.meta.metaVersion === '0') ? 1 : -1;   // VRM 0.x regarde dans l'autre sens
  const seat = body.lower + body.foot - 0.07;
  stool.scale.set(1, seat, 1);
  stool.position.set(0, seat / 2, -0.04);
  bedMesh.scale.set(body.height + 0.5, BED_H, 0.95);
  bedMesh.position.set(0, BED_H / 2, 0);
  poseCur.turn = POSES[currentPose].turn; poseCur.sit = POSES[currentPose].sit; poseCur.lie = POSES[currentPose].lie;
  body.k = clamp(body.height / 1.45, 0.8, 1.6);          // cadrage proportionnel à la taille du modèle
  body.cam = vrm.isGlb ? 2.55 : 2.4;                       // avatar réaliste : cadrage plus proche, comme une conversation
  CAM.dist = currentPose === 'bed' ? bedDist() : 3.9 * body.k; CAM.py = currentPose === 'bed' ? 0 : -0.38 * body.k; CAM.frame = 0;   // corps entier au démarrage

  applyShape();
  setRealistic(!!vrm.isGlb);
  applyTint();
  if (wrSetup(vrm.scene)) $('#row-tint').hidden = true;
  try { correctivesSetup(); } catch (_) {}
  try { romSetup(vrm.scene); } catch (_) {}
  monsSetup(); areolaSetup(); cleftSetup(); scalpSetup(); browSetup();
  if (typeof anatInit === 'function') { if (window.requestIdleCallback) requestIdleCallback(() => anatInit(), { timeout: 6000 }); else setTimeout(anatInit, 1500); }   // anatomie pelvienne interne : construite au premier moment libre après le corps (≈ 0,3 s de calcul), cachée par défaut
  glassesOn = false;
  demoLock = !!isDemo;
  document.querySelectorAll('#row-outfit .chip').forEach((b) => b.classList.toggle('off', demoLock && b.dataset.outfit !== 'habillee'));
  if (demoLock) {      // tout réafficher, sans toucher à la tenue mémorisée pour ton vrai modèle
    ['top', 'bottom', 'full', 'shoes'].forEach((k) => groups[k].forEach((m) => { m.visible = true; }));
    document.querySelectorAll('#row-outfit .chip').forEach((b) => b.classList.toggle('on', b.dataset.outfit === 'habillee'));
  } else applyOutfit(currentOutfit, true);
  applyHair();
  applyGlasses();
  $('#btn-lunettes').classList.toggle('off', !groups.glasses.length);
  $('#btn-cheveux').classList.toggle('off', !groups.hair.length);
  $('#credit').textContent = isDemo ? 'Avatar construit avec MakeHuman/MPFB (CC0) · « ＋ VRM perso » pour charger le tien (.vrm ou .glb)' : '';
  loaderEl.classList.add('hidden');
  setStatus();
  if (!greeted) {
    greeted = true;
    if (!cap.sample) addLog('ai', 'Je suis là.');
  }
  if (modelLoaded) modelLoaded();
  const noClothes = !(groups.top.length + groups.bottom.length + groups.full.length);
  if (noClothes) showToast('Aucun vêtement séparé détecté : les tenues seront sans effet');
  else showToast(label || 'Glisse pour tourner · pince ou molette pour zoomer');
  console.log('[Aiko] modèle chargé', Object.fromEntries(Object.entries(groups).map(([k, v]) => [k, v.length])));
}

function loaderFail(msg) {
  loaderMsg.textContent = msg;
  loaderRetry.hidden = false;
}

function loadURL(url, isDemo, onFail) {
  gltfLoader.load(
    url,
    (g) => onLoaded(g, null, isDemo),
    (ev) => { if (ev.total) loaderMsg.textContent = 'Chargement du modèle 3D… ' + Math.round((ev.loaded / ev.total) * 100) + '%'; },
    (err) => { console.error(err); onFail(); }
  );
}

function loadDefault() {
  loaderEl.classList.remove('hidden');
  loaderRetry.hidden = true;
  loaderMsg.textContent = 'Chargement du modèle 3D…';
  // Page hébergée : le gabarit est livré à côté de la page, encodé dans model.json.
  const demo = async () => {
    try {
      const res = await fetch(new URLSearchParams(location.search).get('model') === 'preview' ? './model.preview.json' : './model.json');   // ?model=preview : aperçu d'un corps reconstruit sur son serveur
      if (!res.ok) throw new Error('HTTP ' + res.status);
      loaderMsg.textContent = 'Préparation du modèle 3D…';
      const bin = atob((await res.json()).b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      gltfLoader.parse(bytes.buffer, '', (g) => onLoaded(g, null, true),
        (err) => { console.error(err); loaderFail('Impossible de lire le modèle.'); });
    } catch (e) { console.error(e); loaderFail('Échec du chargement du modèle. Réessaie.'); }
  };
  if (LOCAL_VRM_URL) loadURL(LOCAL_VRM_URL, false, demo);
  else demo();
}

function loadVRMFile(f) {
  loaderEl.classList.remove('hidden');
  loaderRetry.hidden = true;
  loaderMsg.textContent = 'Lecture de « ' + f.name + ' »…';
  f.arrayBuffer()
    .then((buf) => gltfLoader.parse(buf, '', (g) => onLoaded(g, 'Modèle chargé : ' + f.name, false),
      (err) => { console.error(err); loaderFail('Impossible de lire ce fichier VRM.'); }))
    .catch(() => loaderFail('Impossible de lire ce fichier.'));
}

loaderRetry.addEventListener('click', loadDefault);
$('#file-vrm').addEventListener('change', (e) => {
  const f = e.target.files && e.target.files[0];
  e.target.value = '';
  if (f) loadVRMFile(f);
});
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', (e) => {
  e.preventDefault();
  const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
  if (f && /\.(vrm|glb)$/i.test(f.name)) loadVRMFile(f);
});
