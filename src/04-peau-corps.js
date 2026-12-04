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
const SKIN_WRAP = 'uniform float uFesOmb; uniform float uFesWrap; float hz_ = 1.0; vec3 ngG_ = vec3( 0.0, 0.0, 1.0 ); float zcG_ = 0.0; float brZ_ = 0.0; float arZ_ = 0.0; float nipZ_ = 0.0; float fesZ_ = 0.0; float fesW_ = 0.0;\n' + THREE.ShaderChunk.lights_physical_pars_fragment.replace(
  'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',
  `vec3 nS = normalize( geometryNormal - nDet_ );   // normale SANS les pores mais AVEC tous les reliefs du shader (aréoles, pubis…)
	float ndlB = dot( geometryNormal, directLight.direction ), ndlR = dot( nS, directLight.direction );
	vec3 ndlW = uSSS > 0.5 ? vec3( ndlR, mix( ndlR, ndlB, 0.55 ), ndlB ) : vec3( ndlB );   // Penner / FaceWorks : le rouge diffuse loin et ignore les pores, le bleu les suit
	vec3 wrapW = uWrap * ( uSSS > 0.5 ? mix( 0.7, 2.6, vCurv ) : 1.0 ) * ( 1.0 + 0.55 * brZ_ ) + vec3( fesW_ );   // fesses : la lumière déborde loin dans le côté sombre (pas d'ombre, le volume reste lisible)   // plus la peau est courbée (doigts, oreilles, nez, bord des seins), plus la lumière déborde dans l'ombre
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
const SKIN_TONE = 0xeed0bb;   // « entre les deux » (choix d'Aman, 2 déc.) : moyenne du teint hâlé 0xe4bea2 et du teint d'avant 0xf7e2d4 —                 // teint hâlé et chaud de l'image de référence d'Aiko (multiplie la texture de peau ; avant 0xf7e2d4, plus pâle)

// Chair qui s'écrase au contact du sol : un point de peau qui passerait sous le sol y est posé, et la chair
// déborde un peu sur les côtés (fesses et cuisses assises ou allongées, genoux, hanches).
const LIS = { uMid: { value: new THREE.Vector4(1, 0, 0, 99) }, SIL: { value: window.__sil ?? 1.0 }, FESR: { value: window.__fesr ?? 1.0 }, uFesOmb: { value: window.__fesomb ?? 1.0 }, uFesWrap: { value: window.__feswrap ?? 1.2 }, LIS: { value: window.__lis ?? 1.0 }, uHC: { value: new THREE.Vector2(0, 0) }, WET: { value: window.__wet ?? 1.0 } };   // WET : bord humide des paupières et coin rose de l'œil (caroncule)   // lisière : petits cheveux fins sous le bord de la coiffure ; centre de la tête (repère du maillage)
window.__LIS = LIS;   // accès de mesure (plan du milieu, réglages du sillon)
const HAIR_COL = { value: new THREE.Color(0.20, 0.13, 0.09) };   // cuir chevelu couvert (lu sur la texture des cheveux)
const SKIN_AVG = { value: new THREE.Color(0.86, 0.66, 0.56) };
const MONS = { uShB: { value: 0.004 }, uPeriP: { value: window.__periP ?? 1.0 }, uHzK: { value: window.__hzK ?? 3.0 }, uSoK: { value: window.__soK ?? 0.1 }, uSaaK: { value: window.__saaK ?? 12.0 }, UT: { value: new THREE.Vector3(0.91, 0.88, 0.87) }, VEIN: { value: 1.0 }, LIFT: { value: 0.0 }, PIG: { value: 0.0 }, PORE: { value: 0.0 }, MOT: { value: 1.7 }, uShK: { value: window.__shk ?? 0.42 }, uWrap: { value: new THREE.Vector3(0.13, 0.095, 0.082) }, LIPY: { value: 1.40 }, LIPS: { value: 0.7 }, IW: { value: 0.018 }, MO: { value: 0.8 }, MS: { value: 0.0 }, MB: { value: new THREE.Vector3(0.006, 0.0022, 0.0022) }, MW: { value: 0.0026 }, MY0: { value: -0.100 }, MY1: { value: -0.082 }, MC: { value: new THREE.Color(0.30, 0.16, 0.14) }, CLF: { value: new THREE.Vector3(0.68, 0.63, 0.60) }, DESAT: { value: window.__desat ?? 0.18 }, SKD: { value: window.__skd ?? 1.0 }, SEINS: { value: window.__seins ?? 1.0 } }; window.__MONS = MONS;
const AREO = { uErec: { value: 0 }, uSeinMat: { value: window.__seinMat ?? 1 }, uAxL: { value: new THREE.Vector3(0, 0, 1) }, uAxR: { value: new THREE.Vector3(0, 0, 1) }, uNL: { value: new THREE.Vector3(9, 9, 9) }, uNR: { value: new THREE.Vector3(9, 9, 9) }, uAR: { value: 0.03 }, uAS: { value: 1.0 } };   // aréoles : centres (espace de repos), rayon, intensité   // remplacée par la moyenne réelle de sa texture
/* AURÉOLE ET MAMELON (version 3) : coordonnées le long de l'axe du mamelon (rayon, hauteur, angle) ; aréole marbrée au bord irrégulier, fines rides
   rayonnantes au pied du mamelon, 12 tubercules de Montgomery (1 à 2 mm, en couronne : 4 à 25 chez la femme, 10 à 15 le plus souvent) ; mamelon plissé,
   pli d'ombre à sa base, une dizaine d'orifices des canaux au sommet (4 à 18 publiés). Les détails fins s'effacent avec la distance (pas de scintillement).
   Couleur et bord calés sur des photos de référence fournies (3 aréoles mesurées en lumière linéaire) : aréole/peau = rouge 0,57-0,65, vert 0,43-0,50,
   bleu 0,39-0,45 (brun chaud) ; bord fondu de ~0,65 à 1,2 rayon ; anneau un peu plus pigmenté vers mi-rayon. Taille apparente inchangée.
   window.__nacV2 = 1 remet l'ancien rendu (comparaison). */
const NAC_COUL_V2 = '  if (vAreo > 0.5) { vec3 D1 = vRest - uNL, D2 = vRest - uNR; vec3 D = dot(D1, D1) < dot(D2, D2) ? D1 : D2; float d = length(D); float ang = atan(D.y, D.x); float h1 = fract(sin(floor(ang * 2.2) * 91.7) * 4375.85), h2 = fract(sin(floor(ang * 2.2 + 1.0) * 91.7) * 4375.85); float edge = mix(h1, h2, smoothstep(0.0, 1.0, fract(ang * 2.2))); float R = uAR * (0.86 + 0.1 * edge); float a = (1.0 - smoothstep(R * 0.74, R * 1.02, d)) * uAS; vec3 g = floor(vRest * 900.0); float mot = fract(sin(dot(g, vec3(12.9898, 78.233, 37.719))) * 43758.5453); float rad = fract(sin(floor(ang * 26.0) * 12.989) * 4375.85); vec3 cA = uSkinAvg * vec3(0.71, 0.50, 0.51) * (0.95 + 0.07 * mot) * mix(0.9, 1.04, smoothstep(0.18, 0.85, d / uAR)) * (1.0 - 0.05 * rad * (1.0 - smoothstep(0.2, 0.6, d / uAR))); vec3 gc = floor(vRest * 190.0); float hb = fract(sin(dot(gc, vec3(7.13, 157.1, 113.3))) * 43758.5453); float ring = step(0.42, d / uAR) * (1.0 - step(0.86, d / uAR)); vec3 cc = (fract(vRest * 190.0) - 0.5); float bump = ring * step(0.9, hb) * (1.0 - smoothstep(0.12, 0.3, length(cc))); cA *= 1.0 + 0.14 * bump; float nr = uAR * 0.22; float nz = 1.0 - smoothstep(nr * 0.7, nr * 1.1, d); vec3 cN = uSkinAvg * vec3(0.56, 0.33, 0.35) * (1.0 + 0.04 * (1.0 - smoothstep(0.0, nr * 0.5, d))); diffuseColor.rgb = mix(diffuseColor.rgb, mix(cA, cN, nz), max(a, nz * uAS)); }\n';
const NAC_NORM_V2 = '  if (vAreo > 0.5 && AWR > 0.0) { vec3 D1 = vRest - uNL, D2 = vRest - uNR; vec3 D = dot(D1, D1) < dot(D2, D2) ? D1 : D2; float d = length(D), ang = atan(D.y, D.x), r = d / uAR; float m = (1.0 - smoothstep(0.82, 1.05, r)) * uAS; if (m > 0.001) { float n1 = vn3(vRest * 520.0), n2 = vn3(vRest * 1300.0); float p1 = ang * 26.0 + 5.0 * n1; float w = sin(p1) * 0.7 * (1.0 - smoothstep(0.10, 0.34, r)) * (1.0 - smoothstep(0.35, 0.9, fwidth(p1))) + (n1 - 0.5) * 1.5 + (n2 - 0.5) * 0.8; vec3 gc = floor(vRest * 190.0); float hb = fract(sin(dot(gc, vec3(7.13, 157.1, 113.3))) * 43758.5453); vec3 cc = fract(vRest * 190.0) - 0.5; float tub = step(0.42, r) * (1.0 - step(0.86, r)) * step(0.9, hb) * (1.0 - smoothstep(0.0, 0.3, length(cc))); float h = (0.00005 * w + 0.00018 * tub) * m * AWR; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 R1 = cross(sy, normal), R2 = cross(normal, sx); float det = dot(sx, R1); vec3 g = sign(det) * (dFdx(h) * R1 + dFdy(h) * R2); float gl = length(g), gm = abs(det) * 0.6; if (gl > gm) g *= gm / gl; normal = normalize(abs(det) * normal - g); } }';
const NAC_COUL_V3 = '  if (vAreo > 0.5) { vec3 D1 = vRest - uNL, D2 = vRest - uNR; bool gL = dot(D1, D1) < dot(D2, D2); vec3 D = gL ? D1 : D2; vec3 Ax = normalize(gL ? uAxL : uAxR); float ax = dot(D, Ax); vec3 Rv = D - ax * Ax; float rr = length(Rv); vec3 e1 = normalize(cross(Ax, vec3(0.0, 1.0, 0.0))), e2 = cross(Ax, e1); vec2 q2 = vec2(dot(Rv, e1), dot(Rv, e2)); vec2 dir = rr > 1e-6 ? q2 / rr : vec2(1.0, 0.0); float ang = atan(q2.y, q2.x); float lod = clamp(length(fwidth(vRest)) * 1500.0, 0.0, 1.0), hf = 1.0 - lod; float sd = gL ? 1.0 : 7.0; float h1 = fract(sin(floor(ang * 2.2) * 91.7) * 4375.85), h2 = fract(sin(floor(ang * 2.2 + 1.0) * 91.7) * 4375.85); float edge = mix(h1, h2, smoothstep(0.0, 1.0, fract(ang * 2.2))); float R = uAR * (0.86 + 0.1 * edge); float a = (1.0 - smoothstep(R * 0.62, R * 1.14, rr)) * uAS; float mb = vn3(vRest * 95.0 + 3.0), mb2 = vn3(vRest * 260.0 + 9.0); float ra_ = rr / uAR; vec3 cA = uSkinAvg * vec3(0.61, 0.47, 0.42) * (1.0 - 0.07 * exp(-pow((ra_ - 0.62) / 0.22, 2.0))) * (0.92 + 0.12 * mb + 0.06 * mb2); float tub = 0.0; for (int i = 0; i < 12; i++) { float fi = float(i); float hj = fract(sin(fi * 12.9898 + sd) * 43758.5453), hk = fract(sin(fi * 78.233 + sd * 3.1) * 43758.5453); float ta = fi * 0.5236 + (hj - 0.5) * 0.45, tr = uAR * (0.30 + 0.32 * hk), ts = 0.0019 + 0.0010 * hj; float t = 1.0 - smoothstep(0.0, ts, length(q2 - tr * vec2(cos(ta), sin(ta)))); tub = max(tub, t * t * (3.0 - 2.0 * t)); } cA = mix(cA, cA * vec3(1.04, 1.02, 1.01), tub * 0.6); float pli = exp(-pow((rr - (PIED_ - 0.0016)) / 0.0011, 2.0)) * smoothstep(BASE_ - 0.0007, BASE_ + 0.0005, ax) * (1.0 - smoothstep(BASE_ + 0.003, BASE_ + 0.005, ax)); vec3 cN = uSkinAvg * vec3(0.60, 0.42, 0.41) * (0.94 + 0.08 * mb2) * (1.0 - 0.16 * pli) * mix(vec3(1.0), vec3(0.97, 0.92, 0.93), TENSE_); float top = smoothstep(TOP_ - 0.0024, TOP_ - 0.001, ax); float por = 0.0; for (int i = 0; i < 10; i++) { float fi = float(i); float hj = fract(sin(fi * 41.17 + sd * 2.0) * 43758.5453); float pa = fi * 0.6283 + hj * 0.5, pr = 0.0018 + 0.0016 * fract(hj * 7.13); por = max(por, 1.0 - smoothstep(0.00012, 0.00032, length(q2 - pr * vec2(cos(pa), sin(pa))))); } cN *= 1.0 - 0.28 * por * top * hf; float nz = 1.0 - smoothstep(PIED_ - 0.0008, PIED_ + 0.0015, rr); diffuseColor.rgb = mix(diffuseColor.rgb, mix(cA, cN, nz), max(a, nz * uAS)); nacM_ = max(a, nz); }\n';
const NAC_NORM_V3 = '  if (vAreo > 0.5 && AWR > 0.0) { vec3 D1 = vRest - uNL, D2 = vRest - uNR; bool gL = dot(D1, D1) < dot(D2, D2); vec3 D = gL ? D1 : D2; vec3 Ax = normalize(gL ? uAxL : uAxR); float ax = dot(D, Ax); vec3 Rv = D - ax * Ax; float rr = length(Rv); vec3 e1 = normalize(cross(Ax, vec3(0.0, 1.0, 0.0))), e2 = cross(Ax, e1); vec2 q2 = vec2(dot(Rv, e1), dot(Rv, e2)); vec2 dir = rr > 1e-6 ? q2 / rr : vec2(1.0, 0.0); float ang = atan(q2.y, q2.x); float lod = clamp(length(fwidth(vRest)) * 1500.0, 0.0, 1.0), hf = 1.0 - lod; float sd = gL ? 1.0 : 7.0; float r = rr / uAR; float m = (1.0 - smoothstep(0.82, 1.05, r)) * uAS; if (m > 0.001) { float n1 = vn3(vRest * 520.0), n2 = vn3(vRest * 1300.0); float aire = smoothstep(PIED_, PIED_ + 0.003, rr); float rides = (vn3(vec3(dir * 7.0, rr * 140.0)) - 0.5) * (1.0 - smoothstep(PIED_ + 0.001, 0.032, rr)) * aire * (1.0 - 0.4 * TENSE_); float tub = 0.0; for (int i = 0; i < 12; i++) { float fi = float(i); float hj = fract(sin(fi * 12.9898 + sd) * 43758.5453), hk = fract(sin(fi * 78.233 + sd * 3.1) * 43758.5453); float ta = fi * 0.5236 + (hj - 0.5) * 0.45, tr = uAR * (0.30 + 0.32 * hk), ts = 0.0019 + 0.0010 * hj; float t = 1.0 - smoothstep(0.0, ts, length(q2 - tr * vec2(cos(ta), sin(ta)))); tub = max(tub, t * t * (3.0 - 2.0 * t)); } float papM = 1.0 - smoothstep(PIED_ - 0.0005, PIED_ + 0.0008, rr); float pl = 0.65 * (1.0 - abs(2.0 * vn3(vRest * 900.0 + 31.0) - 1.0)) + 0.35 * (1.0 - abs(2.0 * vn3(vec3(dir * 9.0, ax * 260.0 + 7.0 * vn3(vRest * 400.0))) - 1.0)); float top = smoothstep(TOP_ - 0.0024, TOP_ - 0.001, ax); float por = 0.0; for (int i = 0; i < 10; i++) { float fi = float(i); float hj = fract(sin(fi * 41.17 + sd * 2.0) * 43758.5453); float pa = fi * 0.6283 + hj * 0.5, pr = 0.0018 + 0.0016 * fract(hj * 7.13); por = max(por, 1.0 - smoothstep(0.00012, 0.00032, length(q2 - pr * vec2(cos(pa), sin(pa))))); } float n0 = vn3(vRest * 240.0 + 5.0), lodM = 1.0 - clamp(length(fwidth(vRest)) * 400.0, 0.0, 1.0); float h = 0.00007 * (n0 - 0.5) * aire * lodM + ((0.00004 * (n1 - 0.5) + 0.00002 * (n2 - 0.5)) * aire + 0.00007 * rides) * hf * (1.0 + 1.5 * uErec) + 0.00012 * tub * (1.0 + 1.2 * uErec) + papM * (0.00006 * (1.0 - 0.5 * TENSE_) * (pl - 0.5) + 0.00003 * (n2 - 0.5) * hf) - 0.00010 * por * top * hf; h *= m * AWR; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 R1 = cross(sy, normal), R2 = cross(normal, sx); float det = dot(sx, R1); vec3 g = sign(det) * (dFdx(h) * R1 + dFdy(h) * R2); float gl = length(g), gm = abs(det) * 0.6; if (gl > gm) g *= gm / gl; normal = normalize(abs(det) * normal - g); } }';
/* RÉFLEXE DE L'ARÉOLE ET DU MAMELON (rendu) : sous le froid, le toucher, le stress, le système sympathique contracte les muscles lisses
   de l'aréole (circulaires — Sappey — et radiaux — Meyerholz) : l'aréole se fronce et se resserre, le mamelon se dresse et s'affine.
   La partie FORME (mamelon dressé, aréole resserrée) change des dimensions : elle est COUPÉE (règle de l'utilisateur) ; seul le froncement de la peau
   (grain et tubercules plus marqués, dans le rendu de surface) reste. window.__seinReflexeForme = 1 la rallumerait.
   Amplitudes et durées : « approx » (aucune mesure publiée trouvée sur la cinétique) ; uErec (0-1) est piloté par le moteur sensoriel (19b). */
const SEIN_REFLEXE_GLSL = `
  if (uErec > 0.002 && SEIN_FORME_ != 0) {
    vec3 sD1 = transformed - uNL, sD2 = transformed - uNR; bool sgL = dot(sD1, sD1) < dot(sD2, sD2); vec3 sD = sgL ? sD1 : sD2; vec3 sAx = normalize(sgL ? uAxL : uAxR);
    float sax = dot(sD, sAx); vec3 sRv = sD - sax * sAx; float srr = length(sRv);
    if (srr < 0.075 && abs(sax) < 0.04) {
      float pap = 1.0 - smoothstep(0.0105, 0.0130, srr), haut = smoothstep(0.0028, 0.0060, sax);
      transformed += sAx * max(0.0, sax - 0.0030) * 0.18 * uErec * pap;
      transformed -= sRv * 0.08 * uErec * pap * haut;
      float are = smoothstep(0.012, 0.020, srr) * (1.0 - smoothstep(0.045, 0.070, srr));
      transformed -= sRv * 0.05 * uErec * are;
      transformed += sAx * 0.0008 * uErec * are * (1.0 - smoothstep(0.02, 0.06, srr));
    }
  }`;
function NAC_CONST(g) { const V = TETON.v3, f = (x) => x.toFixed(5); return g.replace(/PIED_/g, f(V.pied)).replace(/BASE_/g, f(V.base)).replace(/TOP_/g, f(V.top)).replace(/TENSE_/g, window.__mamelonV2dims ? '0.0' : '1.0'); }   // seuils lus sur le profil du mamelon
function NAC_COUL() { return window.__nacV2 ? NAC_COUL_V2 : NAC_CONST(NAC_COUL_V3); }
function NAC_NORM() { return window.__nacV2 ? NAC_NORM_V2 : NAC_CONST(NAC_NORM_V3); }
/* Détail de peau sur TOUT le corps (le visage avait déjà ses taches de rousseur) : grain de beauté rares, taches de rousseur en semis
   irréguliers, marbrure de couleur très douce. Calculé dans le repère de repos du corps : chaque tache reste à sa place quand elle bouge.
   Partout sur le maillage, y compris les zones pelviennes externes ; uFreck/uMole/uMot à 0 = comme avant. */
/* Repères historiques du masque de relief, conservés uniquement pour documenter la correction morphologique de 14 :
   région périanale externe et région vulvaire du corps d'origine ; ces coordonnées ne filtrent plus le shader de peau. */
const ZONE_LISTE_GLSL = `float zoneListe(vec3 p) {
  float pa = 1.0 - smoothstep(0.063, 0.072, distance(p, vec3(0.0, 0.1955, -0.110)));
  float w = mix(0.045, 0.085, smoothstep(0.2, 0.33, p.y));
  float vu = (1.0 - smoothstep(w, w + 0.01, abs(p.x))) * smoothstep(-0.07, -0.06, p.z) * smoothstep(0.15, 0.17, p.y) * (1.0 - smoothstep(0.30, 0.32, p.y));
  return max(pa, vu);
}
`;
function zoneListeJS(x, y, z) {
  const sm = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const pa = 1 - sm(0.063, 0.072, Math.hypot(x, y - 0.1955, z + 0.110)), w = 0.045 + 0.04 * sm(0.2, 0.33, y);
  const vu = (1 - sm(w, w + 0.01, Math.abs(x))) * sm(-0.07, -0.06, z) * sm(0.15, 0.17, y) * (1 - sm(0.30, 0.32, y));
  return Math.max(pa, vu);
}
// Lumière de la PEAU seulement (la maison garde son éclairage) : moins de lumière d'ambiance uniforme, un peu plus de lumière directe —
// c'est ce qui donne le modelé de la référence (ombres de forme, reflets) sans assombrir la pièce. 1 / 1 = comme avant.
const PEAU_L = { uAmbK: { value: window.__ambK ?? 0.82 }, uDirK: { value: window.__dirK ?? 1.08 } };
const PEAU_Q = { uFreck: { value: window.__freck ?? 0.55 }, uMole: { value: window.__mole ?? 0.8 }, uMot: { value: window.__mot ?? 1.0 } };
const PEAU_Q_GLSL = `  {
    float ex_ = vMons.z > 0.1 ? 0.259 : 1.0;   // corps d'origine (vMons.z > 0,1) : 0,259 = intensité validée (l'ancien masque la réduisait à ce niveau partout) ; plus aucune exclusion hors liste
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
    h_ *= uRelief * uRk * (vMons.z > 0.1 ? 0.259 : 1.0);   // même intensité qu'avant ; seules les zones de la liste sont exclues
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
// 23 appuis : 0 = ton doigt, 1-2 = ses paumes, 3-7 / 8-12 = pulpe des doigts de sa main gauche / droite (pouce → auriculaire),
// 13-17 / 18-22 = l'articulation du bout de ces mêmes doigts : dans une prise, toute la dernière phalange enfonce la chair, pas un point.
// Rayon a 0 : aucun effet, donc tout fonctionne comme avant tant que personne ne touche.
/* MARQUE D'UNE CLAQUE (14a la pose, ici on la peint) — ce que la médecine légale décrit d'une gifle (doc) : sous la paume et les doigts, le sang
   est chassé sur le côté — le point d'impact reste pâle un instant — et s'accumule AUX BORDS du contact : les doigts se dessinent en contour rouge
   (empreinte « négative », pétéchies au bord si le coup est fort), en rayons qui divergent ; une claque sans lésion des vaisseaux s'efface en quelques heures.
   30 segments (paume + 4 doigts par claque, 6 claques), en espace MONDE, calculé PAR SOMMET (varying vMk ; par fragment, la boucle faisait durer la compilation du shader 30 min sous SwiftShader, mesuré) : A = début (xyz) + rayon (w), B = fin (xyz) + intensité (w > 0 : rougeur ;
   w < 0 : blanchiment des premières secondes). Intensité 0 : aucun effet. */
const MARQ_N = (typeof PEAU_LEGERE !== 'undefined' && PEAU_LEGERE) ? 8 : 16, MARQ_U = { N: { value: 0 }, A: { value: Array.from({ length: MARQ_N }, () => new THREE.Vector4(0, 0, 0, 0.01)) }, B: { value: Array.from({ length: MARQ_N }, () => new THREE.Vector4(0, 0, 0, 0)) } };
const MARQ_GLSL = 'varying vec3 vMk;\n';
const MARQ_VERT = 'uniform vec4 uMkA[' + MARQ_N + ']; uniform vec4 uMkB[' + MARQ_N + '];\nuniform int uMkN;\nvec3 marques_(vec3 pv) { vec3 m = vec3(0.0); for (int i = 0; i < ' + MARQ_N + '; i++) { if (i >= uMkN) break; float w = uMkB[i].w; if (abs(w) < 0.003) continue; vec3 a = uMkA[i].xyz, ab = uMkB[i].xyz - a; float t = clamp(dot(pv - a, ab) / max(dot(ab, ab), 1e-9), 0.0, 1.0); float x = length(pv - (a + ab * t)) / uMkA[i].w; if (x > 1.6) continue; float coeur = 1.0 - smoothstep(0.25, 1.15, x), bord = exp(-pow((x - 1.0) / 0.18, 2.0)); if (w > 0.0) { m.x = max(m.x, w * coeur); m.y = max(m.y, w * w * bord); } else m.z = max(m.z, -w * coeur); } if (m.x + m.y > 0.0) { vec3 q = floor(pv * 900.0); float h = fract(sin(dot(q, vec3(12.9898, 78.233, 37.719))) * 43758.5453), g = fract(sin(dot(floor(pv * 160.0), vec3(39.3, 11.7, 83.1))) * 43758.5453); m.xy *= 0.72 + 0.28 * g + 0.18 * (h - 0.5); } return m; }\n';
const MARQ_APPLY = '{ vec3 mk_ = vMk; if (mk_.x + mk_.y + mk_.z > 0.002) { float r_ = clamp(0.62 * mk_.x + 0.75 * mk_.y, 0.0, 0.9); material.diffuseColor *= mix(vec3(1.0), vec3(0.97, 0.46, 0.44), r_); material.diffuseColor = mix(material.diffuseColor, material.diffuseColor * vec3(1.10, 1.06, 1.05), mk_.z); } }\n';
const TOUCH_N = (typeof PEAU_LEGERE !== 'undefined' && PEAU_LEGERE) ? 13 : 23;   // peau allégée : ton doigt, 2 paumes, 10 pulpes (sans les articulations)
/* CREUX DU TOUCHER CALCULÉ PAR PIXEL (4 déc.) : le creux déplaçait les SOMMETS, or sur le sein les sommets sont espacés d'environ 1 cm — un doigt
   de 14 mm de rayon n'en déplace qu'un ou deux : à l'écran, rien. Ici, chaque pixel calcule la pente exacte du creux (même formule que le
   déplacement des sommets) et incline la normale : le creux, son ombre et le bourrelet autour se voient nettement, quelle que soit la finesse du
   maillage. Seuls les 3 premiers appuis (ton doigt, ses deux paumes) : peu coûteux, et rien ne change quand personne ne touche (uTcN = 0). */
const TOUCH_FRAG_N = 3;
const TOUCH_FRAG_GLSL = 'varying vec3 vWpT_;\nuniform vec4 uTc[' + TOUCH_N + ']; uniform vec4 uTn[' + TOUCH_N + ']; uniform int uTcN;\n'
  + 'vec3 toucherNormale_(vec3 nV) { vec3 g = vec3(0.0); bool any_ = false;\n'
  + '  for (int i = 0; i < ' + TOUCH_FRAG_N + '; i++) { if (i >= uTcN) break; float R = uTn[i].w; if (R <= 0.0001) continue;\n'
  + '    vec3 d3 = vWpT_ - uTc[i].xyz; vec3 rad = d3 - uTn[i].xyz * dot(d3, uTn[i].xyz); float r = length(rad) / R; if (r > 2.2 || r < 0.0001) continue;\n'
  + '    float gb = exp(-pow((r - 1.25) / 0.45, 2.0)); float hb = max(0.0, r - 0.75);\n'
  + '    float dfdr = uTc[i].w * (-4.4 * r * exp(-r * r * 2.2) - 0.26 * (step(0.75, r) * gb + hb * gb * (-2.0 * (r - 1.25) / 0.2025)));\n'
  + '    g += rad / (r * R) * (dfdr / R); any_ = true; }\n'
  + '  if (!any_) return nV; return normalize(nV + mat3(viewMatrix) * g); }\n';
const TOUCH = { uTcN: { value: 0 }, uTc: { value: Array.from({ length: TOUCH_N }, () => new THREE.Vector4(0, 0, 0, 0)) }, uTn: { value: Array.from({ length: TOUCH_N }, () => new THREE.Vector4(0, 0, 0, 0)) } };   // (un Vector4 neuf vaut w = 1 : rayon de 1 m, calcule pour rien)   // 0 : ton doigt ; 1, 2 : SES mains (gauche, droite) quand elle se touche
window.__TOUCH = TOUCH;
// Fesses : AUCUNE ombre (demande d'Aman, 3 déc.) — ni assombrissement peint, ni occlusion de sillon, ni ombre portée de la lumière (skinShadow → 1
// sur la zone, uFesOmb), ni teinte sombre du pli, et le côté opposé à la lumière éclairci (fesW_, uFesWrap) ; la texture y est repeinte.
function squashPatch(sh) {
  Object.assign(sh.uniforms, SQ);
  Object.assign(sh.uniforms, TOUCH);
  sh.uniforms.uSkinAvg = SKIN_AVG;
  sh.uniforms.uHair = HAIR_COL; Object.assign(sh.uniforms, LIS);
  Object.assign(sh.uniforms, AREO);
  Object.assign(sh.uniforms, MONS);
  sh.uniforms.uSSS = SSS_ON; sh.uniforms.AWR = AREO_WR; Object.assign(sh.uniforms, PEAU_Q, PEAU_R, PEAU_L);
  sh.fragmentShader = TOUCH_FRAG_GLSL + ZONE_LISTE_GLSL + 'uniform float uAmbK; uniform float uDirK; uniform float uFreck; uniform float uMole; uniform float uMot; uniform float uRelief; uniform float uRk; uniform vec4 uRA[' + RELIEF_N + ']; uniform vec4 uRB[' + RELIEF_N + '];\nfloat vn3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); float n=dot(i,vec3(1.0,57.0,113.0)); vec4 a=fract(sin(vec4(n,n+1.0,n+57.0,n+58.0))*43758.5453), b=fract(sin(vec4(n+113.0,n+114.0,n+170.0,n+171.0))*43758.5453); vec4 k=mix(vec4(a.x,a.z,b.x,b.z), vec4(a.y,a.w,b.y,b.w), f.x); vec2 l=mix(k.xz,k.yw,f.y); return mix(l.x,l.y,f.z); }\nvec3 nDet_ = vec3(0.0); uniform float uSSS; uniform float AWR; varying float vCurv; varying float vCleft; varying float vUni; varying float vScalp; uniform vec3 uSkinAvg; uniform vec3 uHair; varying float vAreo; varying vec3 vRest; varying vec3 vMons; uniform vec3 uWrap; uniform float uShB; uniform float PORE; uniform vec3 UT; uniform float VEIN; uniform float LIFT; uniform float PIG; uniform float uPeriP; uniform float uHzK; uniform float uSoK; uniform float uSaaK; varying vec3 vNg; uniform float MOT; uniform float uShK; uniform float LIPY; uniform float LIPS; uniform float MW; uniform float IW; uniform float MO; uniform float MS; uniform vec3 MB; uniform float MY0; uniform float MY1; uniform vec3 MC; uniform vec3 CLF; uniform float DESAT; uniform vec3 uNL; uniform vec3 uNR; uniform float uAR; uniform float uAS; uniform vec3 uAxL; uniform vec3 uAxR; uniform float uSeinMat; uniform float uErec; uniform float SKD; uniform float SEINS; uniform vec2 ZCC; uniform float ACOL; uniform float FESR; uniform float LIS; uniform vec2 uHC; varying float vLis; uniform float WET; varying float vWet; varying float vCar; float nacM_ = 0.0; float seinM_ = 0.0;\n' + sh.fragmentShader
    .replace('#include <map_fragment>', '#include <map_fragment>\n' + PEAU_Q_GLSL + '\n  if (DESAT > 0.0) { float lum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(lum), DESAT); }\n  { vec3 Db_ = dot(vRest - uNL, vRest - uNL) < dot(vRest - uNR, vRest - uNR) ? vRest - uNL : vRest - uNR; float rb_ = length(Db_) / uAR; brZ_ = (1.0 - smoothstep(2.4, 3.3, rb_)) * SEINS; arZ_ = (1.0 - smoothstep(0.55, 0.75, rb_)) * SEINS; } if (SKD > 0.0) { float kV = SKD * (1.0 - 0.6 * smoothstep(0.64, 0.70, vRest.y)); { vec3 Dv = dot(vRest - uNL, vRest - uNL) < dot(vRest - uNR, vRest - uNR) ? vRest - uNL : vRest - uNR; float rv = length(Dv) / uAR; float zone = smoothstep(0.85, 1.2, rv) * (1.0 - smoothstep(2.2, 3.0, rv)) * (0.55 + 0.45 * smoothstep(-0.3, 0.6, Dv.y / max(length(Dv), 1e-5))); if (zone > 0.01) { float c1 = 1.0 - abs(vn3(vRest * 34.0 + 3.1) * 2.0 - 1.0), c2 = 1.0 - abs(vn3(vRest * 71.0 + 9.7) * 2.0 - 1.0); float vein = max(smoothstep(0.94, 0.985, c1), 0.6 * smoothstep(0.955, 0.99, c2)) * zone * kV; diffuseColor.rgb *= mix(vec3(1.0), vec3(0.90, 0.95, 1.03), vein); } } }\n  if (vRest.y > LIPY && abs(vRest.x) < 0.11) { float rd = smoothstep(0.16, 0.38, diffuseColor.r - max(diffuseColor.g, diffuseColor.b)); diffuseColor.rgb = mix(diffuseColor.rgb, uSkinAvg * vec3(0.92, 0.60, 0.60), rd * LIPS); }\n' + NAC_COUL() + '\n  diffuseColor.rgb = mix(diffuseColor.rgb, uHair * (0.8 + 0.4 * fract(sin(dot(floor(vViewPosition.xy * 900.0), vec2(12.9898, 78.233))) * 43758.5453)), clamp(vScalp, 0.0, 1.0));\n  if (vLis > 0.001 && LIS > 0.0) { float hl_ = vLis - 0.05; float bandL_ = smoothstep(-0.0125, -0.0065, hl_) * (1.0 - smoothstep(0.001, 0.004, hl_)); if (bandL_ > 0.0) { float thL_ = atan(vRest.x - uHC.x, vRest.z - uHC.y); float uu_ = thL_ * 0.1 / 0.00060 + 6.0 * (vn3(vec3(vRest.y * 140.0, thL_ * 30.0, 2.0)) - 0.5); float ci_ = floor(uu_); float hs_ = fract(sin(ci_ * 12.9898) * 43758.5453), hs2_ = fract(sin(ci_ * 78.233 + 1.3) * 43758.5453); float dens_ = mix(0.16, 0.92, smoothstep(-0.0115, 0.0, hl_)); float st_ = -0.0115 + 0.0105 * hs2_; float on_ = step(hs_, dens_) * smoothstep(st_, st_ + 0.0015, hl_); float fwU_ = fwidth(uu_); float wd_ = 0.12 + 0.10 * hs2_; float strand_ = (1.0 - smoothstep(wd_, wd_ + fwU_ * 1.2 + 0.02, abs(fract(uu_) - 0.5))) * on_ * (1.0 - smoothstep(0.6, 1.5, fwU_)); float far_ = smoothstep(0.6, 1.5, fwU_) * dens_ * 0.75 * smoothstep(-0.009, 0.0, hl_); float aH_ = clamp(max(strand_ * 0.88, far_), 0.0, 1.0) * bandL_ * LIS; diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - 0.18 * smoothstep(-0.006, 0.0, hl_) * LIS), uHair * (0.85 + 0.3 * hs_), aH_); } }\n  if (WET > 0.0) { if (vCar > 0.01) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.43, 0.42) * (0.75 + 0.5 * vn3(vRest * 900.0)) * max(0.35, dot(diffuseColor.rgb, vec3(0.6))), clamp(vCar, 0.0, 1.0) * 0.6 * WET); if (vWet > 0.01) diffuseColor.rgb *= mix(vec3(1.0), vec3(0.95, 0.84, 0.82), clamp(vWet, 0.0, 1.0) * WET); }\n  diffuseColor.rgb = mix(diffuseColor.rgb, uSkinAvg * UT * (0.97 + 0.06 * dot(diffuseColor.rgb, vec3(0.333))), clamp(vUni, 0.0, 1.0) * 0.9);\n  if (vMons.z > 0.3) { float pig = (1.0 - smoothstep(0.003, 0.024, abs(vMons.x))) * (1.0 - smoothstep(-0.108, -0.066, vMons.y)) * smoothstep(0.3, 0.5, vMons.z); diffuseColor.rgb *= mix(vec3(1.0), vec3(0.80, 0.68, 0.64), pig * PIG); }\n  { float dB = min(distance(vRest, uNL), distance(vRest, uNR)); float wz = (1.0 - smoothstep(0.07, 0.13, dB)) * smoothstep(uAR * 1.05, uAR * 1.5, dB); if (wz > 0.0) { vec3 q = vRest * 55.0; float ln = abs(sin(q.x * 1.1 + 1.7 * sin(q.y * 0.9 + q.z * 0.6)) * sin(q.y * 0.7 + 1.3 * sin(q.x * 0.8))); float vn = (1.0 - smoothstep(0.0, 0.07, ln)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.86, 0.93, 0.98), vn * wz * VEIN); } }\n  { vec3 pm = vRest * 38.0; float m1 = sin(pm.x * 1.3 + sin(pm.y * 1.7 + pm.z)) * sin(pm.y * 1.1 + sin(pm.z * 1.9 + pm.x)) * sin(pm.z * 1.5 + sin(pm.x * 1.3)); vec3 pg = floor(vRest * 1400.0); float m2 = fract(sin(dot(pg, vec3(12.9898, 78.233, 37.719))) * 43758.5453) - 0.5; float pm_ = ( 1.0 - smoothstep( 0.025, 0.055, abs( vRest.x ) ) ) * smoothstep( 0.10, 0.13, vRest.y ) * ( 1.0 - smoothstep( 0.24, 0.28, vRest.y ) ) * ( 1.0 - smoothstep( -0.04, -0.01, vRest.z ) ); float mo_ = MOT * ( 1.0 - uPeriP * pm_ ); diffuseColor.rgb *= vec3(1.0 + 0.045 * m1 * mo_, 1.0 - 0.012 * m1 * mo_, 1.0 - 0.02 * m1 * mo_) * (1.0 + 0.035 * m2 * mo_); }\n  if (FESR > 0.0) { fesZ_ = smoothstep(-0.06, -0.13, vRest.z) * smoothstep(-0.19, -0.11, vRest.y) * (1.0 - smoothstep(0.16, 0.26, vRest.y)) * FESR; if (fesZ_ > 0.001) { float lo_ = vn3(vRest * 9.0 + 4.0) - 0.5, mi_ = vn3(vRest * 31.0 + 1.7) - 0.5; float pli_ = 1.0 - smoothstep(-0.150, -0.105, vRest.y); float cote_ = smoothstep(0.06, 0.13, abs(vRest.x)); vec3 tv_ = vec3(1.0 + 0.050 * lo_ + 0.030 * mi_, 1.0 + 0.034 * lo_ + 0.016 * mi_, 1.0 + 0.042 * lo_); tv_ *= mix(vec3(1.0), vec3(1.035, 1.025, 1.03), (1.0 - cote_) * (1.0 - pli_)); tv_ *= mix(vec3(1.0), vec3(1.01, 0.985, 0.97), cote_); diffuseColor.rgb *= mix(vec3(1.0), tv_, fesZ_); } }\n  if (vMons.z > 0.8) { float ax = abs(vMons.x); float up = 1.0 - smoothstep(MY0, MY1, vMons.y); float core = (1.0 - smoothstep(MW * 0.2, MW, ax)) * up; float halo = (1.0 - smoothstep(0.0, MW * 4.0, ax)) * (1.0 - smoothstep(MY0 - 0.004, MY1 + 0.012, vMons.y)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.80, 0.68, 0.65), halo * 0.5 * MO); diffuseColor.rgb = mix(diffuseColor.rgb, MC, core * 0.55 * MO); }')
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  if (vMons.z > 0.3) { float ax = abs(vMons.x), gz = smoothstep(0.3, 0.58, vMons.z) * smoothstep(-0.124, -0.110, vMons.y); const float MZ = 1.0; vec2 q = vec2(ax, vMons.y), A = vec2(0.016, -0.104), B = vec2(0.135, 0.005), ab = B - A; float t = clamp(dot(q - A, ab) / dot(ab, ab), 0.0, 1.0); float dI = length(q - (A + ab * t)); float h = MB.x * exp(-(pow(ax * 1.1, 2.0) + pow(vMons.y + 0.074, 2.0)) / (0.028 * 0.028)) - MB.y * exp(-pow(dI / IW, 2.0)) * smoothstep(0.0, 0.15, t) * (1.0 - smoothstep(0.7, 1.0, t)) - MS * exp(-pow((vMons.y + 0.040 + 2.6 * ax * ax) / 0.009, 2.0)) * (1.0 - smoothstep(0.05, 0.10, ax)) - MB.z * exp(-pow(ax / (MW * 1.3), 2.0)) * (1.0 - smoothstep(MY0, MY1, vMons.y))  * MZ; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 R1 = cross(sy, normal), R2 = cross(normal, sx); float det = dot(sx, R1); vec3 ng = normalize(cross(sx, sy)); float face = smoothstep(0.18, 0.5, abs(dot(normal, normalize(vViewPosition)))) * smoothstep(0.25, 0.6, abs(dot(ng, normalize(vViewPosition)))) * smoothstep(0.55, 0.85, abs(dot(ng, normal))); vec3 g = sign(det) * (dFdx(h) * R1 + dFdy(h) * R2); float gl = length(g), gm = abs(det) * 0.9; if (gl > gm) g *= gm / gl; normal = normalize(abs(det) * normal - g * face * gz); normal = normalize(mix(normal, normalize(vViewPosition), LIFT * smoothstep(0.3, 0.58, vMons.z))); }')
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  if (fesZ_ > 0.001) { float fp2_ = length(fwidth(vRest)); float hf_ = 0.000030 * (vn3(vRest * 900.0) - 0.5) * (1.0 - smoothstep(0.0012, 0.003, fp2_ * 0.9)) + 0.000018 * (vn3(vRest * 2600.0) - 0.5) * (1.0 - smoothstep(0.0005, 0.0012, fp2_)) - 0.000025 * step(0.93, fract(sin(dot(floor(vRest * 1500.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453)) * (1.0 - smoothstep(0.12, 0.34, length(fract(vRest * 1500.0) - 0.5))) * (1.0 - smoothstep(0.0004, 0.0009, fp2_)); hf_ *= fesZ_; vec3 sxf_ = dFdx(-vViewPosition), syf_ = dFdy(-vViewPosition); vec3 R1f_ = cross(syf_, normal), R2f_ = cross(normal, sxf_); float detf_ = dot(sxf_, R1f_); vec3 gf_ = sign(detf_) * (dFdx(hf_) * R1f_ + dFdy(hf_) * R2f_); float glf_ = length(gf_), gmf_ = abs(detf_) * 0.5; if (glf_ > gmf_) gf_ *= gmf_ / glf_; normal = normalize(abs(detf_) * normal - gf_); roughnessFactor = min(1.0, roughnessFactor * (1.0 + 0.18 * fesZ_ + 0.10 * fesZ_ * (vn3(vRest * 60.0) - 0.5))); }\n  roughnessFactor = mix(roughnessFactor, 0.09, clamp(max(vWet, vCar * 0.8), 0.0, 1.0) * 0.92 * WET);')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  { float dB_ = min(distance(vRest, uNL), distance(vRest, uNR)); float zb_ = (1.0 - smoothstep(0.20, 0.32, dB_)) * uSeinMat; if (zb_ > 0.0) { float bas_ = max(0.0, dot(normal, normalize((viewMatrix * vec4(0.0, -1.0, 0.0, 0.0)).xyz))); totalEmissiveRadiance += diffuseColor.rgb * uSkinAvg * ' + (window.__seinRebond ?? 0.6).toFixed(3) + ' * zb_ * bas_ * bas_; } }')   // rebond chaud de la peau sous les seins (le ventre et le torse éclairés renvoient leur lumière dans le pli) : pli ombré, jamais noir
    .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n  #ifdef USE_CLEARCOAT\n  material.clearcoat *= 1.0 - seinM_;\n  #endif')   // seins : sans le vernis transparent (reflets nets de plastique) ; satin doux de la peau seul
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  seinM_ = (1.0 - smoothstep(0.12, 0.24, min(distance(vRest, uNL), distance(vRest, uNR)))) * uSeinMat;\n  roughnessFactor = mix(roughnessFactor, max(roughnessFactor, 0.5), nacM_ * 0.8);   // aréole et mamelon : satinés, pas vernis')
    .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  { float zu = clamp(vUni, 0.0, 1.0); if (zu > 0.01) { float bas = max(0.0, dot(normal, (viewMatrix * vec4(0.0, -1.0, 0.0, 0.0)).xyz)); diffuseColor.rgb *= 1.0 + 0.75 * zu * bas; } }\n' + NAC_NORM() + '')
    .replace('#include <clearcoat_normal_fragment_begin>', '  normal = toucherNormale_(normal);\n#include <clearcoat_normal_fragment_begin>')   // creux du toucher par pixel (4 déc.)
    .replace('#include <emissivemap_fragment>', PEAU_R_GLSL + '\n#include <emissivemap_fragment>')
    .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= uAmbK; reflectedLight.indirectSpecular *= mix(1.0, uAmbK, 0.5); reflectedLight.directDiffuse *= uDirK; reflectedLight.directSpecular *= uDirK;\n#include <aomap_fragment>')
    .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('normal = normalize( tbn * mapN );', 'nDet_ = normalize( tbn * mapN ) - normal; normal = normalize( tbn * mapN );'))   // part des pores dans la normale : la diffusion la retire, mais garde tous les autres reliefs (aréoles, pubis)
    .replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale * (1.0 - PORE * clamp(vUni, 0.0, 1.0)) * (1.0 - 0.35 * brZ_) * (1.0 - 0.55 * arZ_);');
  sh.vertexShader = 'varying vec3 vWpT_;\nuniform float uFloor; uniform vec2 uHip; uniform float uSquash; uniform vec4 uSeat; uniform vec3 uSeatR; uniform vec4 uTc[' + TOUCH_N + ']; uniform vec4 uTn[' + TOUCH_N + ']; uniform int uTcN;\nuniform vec4 uMid; uniform float SIL; attribute vec4 aPack;\nattribute float aCurv; varying float vCurv; attribute float aAreo; varying float vAreo; varying vec3 vRest; attribute vec3 aMons; varying vec3 vMons; attribute float aCleft; varying float vCleft; attribute float aUni; varying float vUni; attribute float aScalp; varying float vScalp; varying float vLis; varying float vWet; varying float vCar; attribute vec3 aNg; varying vec3 vNg;\n' + sh.vertexShader.replace('#include <skinning_vertex>', `#include <skinning_vertex>
  if (abs(aPack.w) > 0.001 && uMid.w < 9.0 && SIL > 0.0) { float sC_ = sign(aPack.w), dC_ = dot(uMid.xyz, transformed) - uMid.w, pC_ = sC_ * dC_; if (pC_ < 0.0008) transformed += uMid.xyz * sC_ * (0.0008 - pC_) * abs(aPack.w) * SIL; }   // contact des deux fesses : elles s appuient l une contre l autre au plan du milieu du bassin, jamais l une dans l autre
  vCurv = aCurv; vCleft = aCleft; vUni = aUni; vScalp = aScalp; vLis = aPack.x; vWet = aPack.y; vCar = aPack.z; vAreo = aAreo; vRest = position; vMons = aMons;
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
    bool tch = false; vec3 gT_ = vec3(0.0);
    for (int i = 0; i < ${TOUCH_N}; i++) { if (i >= uTcN) break;   // uTcN : nombre d'appuis actifs (0 presque tout le temps : la boucle ne coûte rien)   // 0 : ton doigt ; 1-2 : ses paumes ; 3-12 : pulpe de chacun de ses doigts ; 13-22 : leur dernière articulation (prise)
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
      // (4 déc.) la NORMALE suit le creux : sans ça, un doigt enfoncé de 6 mm déplaçait 5 pixels et n'ombrait rien — le creux était invisible.
      // Pente analytique du champ f(r) = creux − bourrelet (dérivée exacte des deux termes ci-dessus), portée dans le plan de la peau.
      { float gb_ = exp(-pow((r - 1.25) / 0.45, 2.0)); float hb_ = max(0.0, r - 0.75);
        float dfdr_ = uTc[i].w * (-4.4 * r * exp(-r * r * 2.2) - 0.26 * (step(0.75, r) * gb_ + hb_ * gb_ * (-2.0 * (r - 1.25) / 0.2025)));
        if (r > 0.0001) gT_ += rad / (r * R) * (dfdr_ / R); }
      tch = true;
    }
    if (tch) { transformed = (inverse(modelMatrix) * wp).xyz; transformedNormal = normalize(transformedNormal + mat3(viewMatrix) * gT_); }
    vWpT_ = wp.xyz;
    vMk = marques_(wp.xyz);
  }`);
  sh.vertexShader = 'uniform vec3 uNL; uniform vec3 uNR; uniform vec3 uAxL; uniform vec3 uAxR; uniform float uErec;\n#define SEIN_FORME_ ' + (window.__seinReflexeForme ? 1 : 0) + '\n' + sh.vertexShader.replace('#include <morphtarget_vertex>', '#include <morphtarget_vertex>\n' + SEIN_REFLEXE_GLSL);
}

// Sillon fessier : profondeur par la couleur (ombre de contact, peau plus chaude au fond du sillon), calculée une fois
// sur la pose de repos — rendu uniquement, la forme ne change pas.

// Cuir chevelu : la peau du crâne là où poussent les cheveux (dessus, côtés, nuque jusqu'à la naissance des cheveux)
// prend la couleur des cheveux : plus de crâne qui paraît chauve quand elle baisse la tête ou de face.
// Attributs de rendu regroupés en un seul vec4 (lisière, bord humide, caroncule, contact des fesses) : un nuanceur WebGL a au plus 16
// attributs de sommet, et la peau en utilise déjà beaucoup (essai : « Too many attributes », corps invisible).
function packSet(g, k, arr) {
  let a = g.attributes.aPack; if (!a) { a = new THREE.BufferAttribute(new Float32Array(arr.length * 4), 4); g.setAttribute('aPack', a); }
  for (let i = 0; i < arr.length; i++) a.array[i * 4 + k] = arr[i]; a.needsUpdate = true;
}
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
    // Lisière : bas RÉEL de la coiffure opaque (sommets de la coiffure là où sa texture est opaque), par secteur autour de la tête ;
    // chaque sommet du visage reçoit sa hauteur par rapport à ce bord (aLis = 0,05 + écart en m ; 0 = hors lisière). Le rendu y dessine
    // de petits cheveux fins, plus denses en montant, au lieu du bord net de la coiffure posé sur un front nu.
    try {
      const hm = vrm.scene.getObjectByName('head_ponytail01'), img = hm && hm.material.map && hm.material.map.image, UVh = hm && hm.geometry.attributes.uv;
      if (img && img.width && UVh) {
        const N2 = 256, cv = document.createElement('canvas'); cv.width = cv.height = N2; const gx = cv.getContext('2d', { willReadFrequently: true }); gx.drawImage(img, 0, 0, N2, N2);
        const al = gx.getImageData(0, 0, N2, N2).data, fy = hm.material.map.flipY, NB = 90, edge = new Float32Array(NB).fill(9), Ph = hm.geometry.attributes.position; hm.updateWorldMatrix(true, false);
        for (let i = 0; i < Ph.count; i++) {
          const u = UVh.getX(i), v = fy ? 1 - UVh.getY(i) : UVh.getY(i), a = al[(Math.min(N2 - 1, Math.max(0, Math.floor(v * N2))) * N2 + Math.min(N2 - 1, Math.max(0, Math.floor(u * N2)))) * 4 + 3]; if (a < 12) continue;   // bord géométrique de la coiffure (les sommets du bord sont sur la partie transparente des mèches : le bord visible est plus bas que le dernier sommet opaque)
          hm.getVertexPosition(i, V); V.applyMatrix4(hm.matrixWorld); if (V.y < top - 0.2) continue;
          const th = Math.atan2(V.x - cx, V.z - cz); if (Math.abs(th) > 2.1) continue; const b = Math.min(NB - 1, Math.floor((th + Math.PI) / (2 * Math.PI) * NB)); if (V.y < edge[b]) edge[b] = V.y;
        }
        const ok = [...edge].map((e) => e < 5); if (ok.filter(Boolean).length > 8) {
          const E = Float32Array.from(edge, (e, b) => { if (ok[b]) return e; let k = 1; while (k < NB) { if (ok[(b + k) % NB]) return edge[(b + k) % NB]; if (ok[(b - k + NB) % NB]) return edge[(b - k + NB) % NB]; k++; } return 9; });
          const S = Float32Array.from(E, (_, b) => { const w = [-2, -1, 0, 1, 2].map((k) => E[(b + k + NB) % NB]).sort((x, y) => x - y); return w[2]; });   // médiane sur 5 secteurs (dents des mèches)
          const Lz = new Float32Array(P.count); let lx = 0, lz = 0, ln = 0;
          for (let i = 0; i < P.count; i++) {
            m.getVertexPosition(i, V); V.applyMatrix4(m.matrixWorld); if (V.y > top - 0.12) { lx += P.getX(i); lz += P.getZ(i); ln++; }
            const th = Math.atan2(V.x - cx, V.z - cz); if (Math.abs(th) > 1.05) continue; const fb = (th + Math.PI) / (2 * Math.PI) * NB - 0.5, b0 = Math.floor(fb), t = fb - b0;
            const e = S[(b0 + NB) % NB] * (1 - t) + S[(b0 + 1) % NB] * t, d = V.y - e; if (d > -0.03 && d < 0.02) Lz[i] = 0.05 + d;
          }
          packSet(m.geometry, 0, Lz); if (ln) LIS.uHC.value.set(lx / ln, lz / ln);
        }
      }
    } catch (e) { console.warn('lisière', e); }
    // Bord humide des paupières (ligne de larme) et caroncule : sommets du visage au bord des trous des yeux (arêtes de bord du maillage
    // à moins de 2 cm d'un globe), coin interne = point de ce bord le plus proche du milieu du visage.
    try {
      const ix = m.geometry.index && m.geometry.index.array, eyes = vrm.scene.getObjectByName('head_highpoly');
      if (ix && eyes) {
        const EP = eyes.geometry.attributes.position, c2 = [new THREE.Vector3(), new THREE.Vector3()], n2 = [0, 0]; eyes.updateWorldMatrix(true, false);
        for (let i = 0; i < EP.count; i += 3) { eyes.getVertexPosition(i, V); V.applyMatrix4(eyes.matrixWorld); const k = V.x < cx ? 0 : 1; c2[k].add(V); n2[k]++; }
        if (n2[0] && n2[1]) { c2[0].divideScalar(n2[0]); c2[1].divideScalar(n2[1]);
          const W = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { m.getVertexPosition(i, V); V.applyMatrix4(m.matrixWorld); W[3 * i] = V.x; W[3 * i + 1] = V.y; W[3 * i + 2] = V.z; }
          const key = (a, b) => a < b ? a * 1e6 + b : b * 1e6 + a, cnt = new Map();
          for (let t = 0; t < ix.length; t += 3) for (const [a, b] of [[ix[t], ix[t + 1]], [ix[t + 1], ix[t + 2]], [ix[t + 2], ix[t]]]) { const k = key(a, b); cnt.set(k, (cnt.get(k) || 0) + 1); }
          const bord = [[], []], vd = (i, c) => Math.hypot(W[3 * i] - c.x, W[3 * i + 1] - c.y, W[3 * i + 2] - c.z);
          for (const [k, c] of cnt) { if (c !== 1) continue; for (const i of [Math.floor(k / 1e6), k % 1e6]) for (let e = 0; e < 2; e++) if (vd(i, c2[e]) < 0.02 && !bord[e].includes(i)) bord[e].push(i); }
          if (bord[0].length > 6 && bord[1].length > 6) {
            const Wt = new Float32Array(P.count), Ca = new Float32Array(P.count), sm2 = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
            const coin = bord.map((B) => B.reduce((best, i) => Math.abs(W[3 * i] - cx) < Math.abs(W[3 * best] - cx) ? i : best, B[0]));
            for (let i = 0; i < P.count; i++) {
              let d = 9, dc = 9; for (let e = 0; e < 2; e++) { if (vd(i, c2[e]) > 0.03) continue; for (const j of bord[e]) d = Math.min(d, Math.hypot(W[3 * i] - W[3 * j], W[3 * i + 1] - W[3 * j + 1], W[3 * i + 2] - W[3 * j + 2]));
                const j = coin[e]; dc = Math.min(dc, Math.hypot(W[3 * i] - W[3 * j], W[3 * i + 1] - W[3 * j + 1], W[3 * i + 2] - W[3 * j + 2])); }
              Wt[i] = 1 - sm2(0.0010, 0.0040, d); Ca[i] = (1 - sm2(0.0010, 0.0050, dc)) * (1 - sm2(0.002, 0.005, d));
            }
            packSet(m.geometry, 1, Wt); packSet(m.geometry, 2, Ca);
          }
        }
      }
    } catch (e) { console.warn('larme', e); }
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
  const R = SURF.rest; for (const { c, A } of TETON.liste) for (let v = 0; v < SURF.nv; v++) { const x = R[v * 3] - c.x, y = R[v * 3 + 1] - c.y, z = R[v * 3 + 2] - c.z, ax = x * A.x + y * A.y + z * A.z; if (ax > 0.03 || ax < -0.08) continue;
    const r = Math.hypot(x - A.x * ax, y - A.y * ax, z - A.z * ax); if (r > (TETON.v3 ? TETON.v3.RX : 0.04) || (r > 0.02 && ax < -0.6 * r)) continue; const h = TETON.prof(r); R[v * 3] += A.x * h; R[v * 3 + 1] += A.y * h; R[v * 3 + 2] += A.z * h; }
}
/* MAMELON, version 3 — forme anatomique décrite par son profil (rayon, hauteur), d'après les mesures publiées : mamelon cylindrique un peu
   plus large à la base, sommet arrondi (bord en quart de rond), raccord creux à l'aréole, aréole très légèrement bombée (la peau du complexe
   aréolo-mamelonnaire n'a pas de graisse dessous). Dimensions gardées à celles déjà choisies pour elle (≈ 18 mm de large, 11 mm de haut) :
   aucune taille ne change (hauteur, largeur et pied mesurés identiques), seule la forme devient juste. Les sommets (rendus nombreux par seinRaffiner) sont répartis LE LONG du profil,
   y compris sur la paroi verticale : plus de triangles étirés ni repliés. Normales calculées sur ce profil. */
/* MAMELON v3 « GONFLÉ » (demande de l'utilisateur : mamelons gorgés, tétons gonflés, en permanence ; les seins eux-mêmes ne changent pas)
   Type « puffy » décrit en clinique : l'aréole et le mamelon forment un petit dôme surélevé sur le sein. Ici : aréole bombée en dôme
   (≈ 6 mm de plus au centre, fondu jusqu'au bord de l'aréole à 60 mm), mamelon plus plein (≈ +13 % de largeur, +15 % de hauteur), paroi
   légèrement renflée, sommet plus rond. window.__mamelonV2dims = 1 garde les dimensions précédentes (profil non gonflé). */
TETON.v3 = (() => {
  const plat = !!window.__mamelonV2dims;
  // non gonflé (cotes de la v2) : 14,2 mm de haut, demi-largeur 9,7 mm à mi-hauteur, pied à 12 mm ; gonflé : voir ci-dessus
  const a_t = plat ? 0.0090 : 0.0101, a_b = plat ? 0.0104 : 0.0110, Hp = plat ? 0.0111 : 0.0128, rc = plat ? 0.0036 : 0.0047, rf = 0.0016, Rm = 0.0135, bombe = plat ? 0.0006 : 0.0012, renfle = plat ? 0 : 0.0006, pts = [];
  const PUFF = plat ? 0 : (window.__puff ?? 0.0060), RA = 0.060;
  const dome = (r) => 0.0025 * (1 - TETON.S(0.010, 0.038, r)) + PUFF * (1 - TETON.S(0.011, RA, r));   // aréole bombée (+ dôme « puffy »)
  for (let i = 0; i <= 40; i++) { const r = (a_t - rc) * i / 40; pts.push([r, Hp + bombe * (1 - (r / (a_t - rc)) ** 2)]); }   // dessus bombé
  for (let i = 1; i <= 40; i++) { const t = (Math.PI / 2) * (1 - i / 40); pts.push([a_t - rc + rc * Math.cos(t), Hp - rc + rc * Math.sin(t)]); }   // bord arrondi
  for (let i = 1; i <= 40; i++) { const t = i / 40; pts.push([a_t + (a_b - a_t) * t + renfle * Math.sin(Math.PI * t), (Hp - rc) + (rf - (Hp - rc)) * t]); }   // paroi (renflée quand le mamelon est gonflé)
  for (let i = 1; i <= 40; i++) { const t = Math.PI + (Math.PI / 2) * i / 40; pts.push([a_b + rf + rf * Math.cos(t), rf + rf * Math.sin(t)]); }   // raccord creux
  for (let i = 1; i <= 20; i++) { const r = a_b + rf + (Rm - a_b - rf) * i / 20; pts.push([r, 0]); }   // court palier : au-delà de Rm les points ne bougent que du dôme de l'aréole
  for (const q of pts) q[1] += dome(q[0]);
  const S = [0]; for (let i = 1; i < pts.length; i++) S.push(S[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = S[S.length - 1];
  const at = (s) => { s = Math.max(0, Math.min(L, s)); let lo = 0, hi = S.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m] < s) lo = m; else hi = m; }
    const t = (s - S[lo]) / Math.max(1e-9, S[hi] - S[lo]), p = pts[lo], q = pts[hi]; const dr = q[0] - p[0], dh = q[1] - p[1], l = Math.hypot(dr, dh) || 1;
    return [p[0] + dr * t, p[1] + dh * t, -dh / l, dr / l]; };                  // rayon, hauteur, normale (radiale, axiale)
  const RX = 0.07, NB = 700, haut = new Float32Array(NB + 1); for (const q of pts) { const k = Math.min(NB, Math.round(q[0] / RX * NB)); haut[k] = Math.max(haut[k], q[1]); }
  for (let k = 1; k <= NB; k++) if (!haut[k]) haut[k] = dome(k / NB * RX);
  for (let k = NB - 1; k >= 0; k--) if (k / NB * RX < a_b) haut[k] = Math.max(haut[k], haut[k + 1]);
  const pied = a_b + rf, top = Hp + bombe + dome(0), base = dome(pied);
  return { Rm, L, at, dome, RX, pied, top, base, a_b, prof: (r) => (r >= RX ? 0 : haut[Math.min(NB, Math.round(r / RX * NB))]) };
})();
function tetonsV3(P, Nn, tips, pos, axes) {
  const V = TETON.v3, n = P.count, A = new THREE.Vector3(), R = new THREE.Vector3(), Q = new THREE.Vector3(), N0 = new THREE.Vector3();
  TETON.prof = V.prof;                                                         // le corps de collision (tetonsProxy) prend la même forme
  for (const [ti_, ti] of tips.entries()) {
    const c = pos(ti, new THREE.Vector3()); A.set(0, 0, 0);
    if (axes && axes[ti_]) A.copy(axes[ti_]);                                    // axe mesuré sur le maillage d'origine (identique à la version 2)
    else for (let i = 0; i < n; i++) { if (pos(i, Q).distanceTo(c) < 0.012) A.add(N0.set(Nn.getX(i), Nn.getY(i), Nn.getZ(i))); }
    if (A.lengthSq() < 1e-8) continue; A.normalize(); TETON.liste.push({ c: c.clone(), A: A.clone() });
    // Profil réel du sein autour de l'axe (hauteur moyenne de la peau selon le rayon) : quand un point est rapproché de l'axe pour habiller le
    // mamelon, il glisse LE LONG de ce profil (le sein est très bombé ici : la peau descend de ~14 mm sur 18 mm) — sinon il sort de la peau et
    // les triangles se chevauchent (mesuré : 22 à 66 triangles repliés).
    const nb = 64, zs = new Float64Array(nb), zc = new Float64Array(nb);
    for (let i = 0; i < n; i++) { pos(i, Q); R.copy(Q).sub(c); const ax = R.dot(A); if (Math.abs(ax) > 0.03) continue; R.addScaledVector(A, -ax); const k = Math.floor(R.length() / 0.0005); if (k < nb) { zs[k] += ax; zc[k]++; } }
    const z0t = new Float64Array(nb); let last = 0; for (let k = 0; k < nb; k++) { if (zc[k]) last = zs[k] / zc[k]; z0t[k] = last; }
    for (let it = 0; it < 3; it++) for (let k = 1; k < nb - 1; k++) z0t[k] = (z0t[k - 1] + 2 * z0t[k] + z0t[k + 1]) / 4;
    const z0 = (r) => { const x = Math.min(nb - 1.001, r / 0.0005), k = Math.floor(x), t = x - k; return z0t[k] * (1 - t) + z0t[k + 1] * t; };
    const Dd = new THREE.Vector3(), T = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      pos(i, Q); R.copy(Q).sub(c); let ax = R.dot(A); if (ax > 0.03 || ax < -0.08) continue; R.addScaledVector(A, -ax); const r = R.length(); if (r > V.RX) continue;
      N0.set(Nn.getX(i), Nn.getY(i), Nn.getZ(i)); if (r > V.Rm && N0.dot(A) < 0.2) continue;   // l'autre face (dessous du sein, bras) : jamais touchée
      const ux = r > 1e-6 ? R.x / r : 0, uy = r > 1e-6 ? R.y / r : 0, uz = r > 1e-6 ? R.z / r : 0;
      if (r < V.Rm) {                                                          // mamelon : réparti le long du profil, en suivant la pente du sein
        let [rr, hh, nr, na] = V.at(r / V.Rm * V.L); ax += z0(rr) - z0(r);
        Q.copy(c).addScaledVector(A, ax + hh); Q.x += ux * rr; Q.y += uy * rr; Q.z += uz * rr; P.setXYZ(i, Q.x, Q.y, Q.z);
        N0.x += ux * nr + A.x * (na - 1); N0.y += uy * nr + A.y * (na - 1); N0.z += uz * nr + A.z * (na - 1); N0.normalize(); Nn.setXYZ(i, N0.x, N0.y, N0.z);
      } else {                                                                 // aréole : dôme posé sur la peau, poussé selon l'axe près du mamelon puis selon la normale de la peau
        const hh = V.dome(r), d = (V.dome(r + 0.0004) - V.dome(r - 0.0004)) / 0.0008, w = TETON.S(V.Rm, 0.030, r);
        Dd.copy(A).lerp(N0, w).normalize(); Q.addScaledVector(Dd, hh); P.setXYZ(i, Q.x, Q.y, Q.z);
        T.set(ux, uy, uz).addScaledVector(N0, -N0.dot(T.set(ux, uy, uz))); if (T.lengthSq() > 1e-10) T.normalize();   // direction radiale dans le plan de la peau
        N0.addScaledVector(T, -d).normalize(); Nn.setXYZ(i, N0.x, N0.y, N0.z);
      }
    }
  }
  P.needsUpdate = true; Nn.needsUpdate = true; return true;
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
    { const w = new Float32Array(n); for (const [i, e] of reg) w[i] = Math.min(1, 0.2 + 1.5 * e.w); resculptNormals(m, w); }   // éclairage recalculé sur la zone lissée (avant : normales d'origine gardées, 21 triangles « retournés » pour la lumière)
  }
  // --- 2. mamelon au sommet du sein ---
  if (!window.__tetonV2) return tetonsV3(P, Nn, tips, pos);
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
/* AFFINAGE LOCAL DU MAILLAGE AUTOUR DES MAMELONS (version 3)
   Mesuré : sur le maillage d'origine, le mamelon (≈ 17 mm de large) ne tenait que sur 2 à 3 anneaux de sommets espacés de ≈ 5 mm : impossible
   de faire un cylindre arrondi, les triangles se repliaient (tache noire au bout, forme de petit cratère). Recette du modelage et des jeux :
   subdivision locale (chaque triangle coupé en 4) en trois niveaux emboîtés, les voisins coupés en 2 ou 3 pour ne laisser aucune fente ;
   les nouveaux points suivent la courbure de la peau (milieux d'arêtes des triangles PN, Vlachos et al. 2001), pas le plat des triangles.
   Les sommets d'origine gardent leur numéro (les nouveaux sont ajoutés à la fin) ; poids d'os, formes et attributs sont interpolés. */
/* Défroissage : le maillage d'origine a, à ~2 cm du mamelon, quelques triangles retournés (repli hérité de l'ancien petit téton).
   Invisibles tant que les normales étaient lissées, ils apparaissent en tache sombre dès que l'éclairage suit la vraie géométrie.
   On ne lisse QUE les points de ces triangles et leurs voisins immédiats, jusqu'à ce qu'il n'en reste aucun (6 passes au plus). */
function seinDefroisser(m, centres, axes) {
  const g = m.geometry, I = g.index.array, P = () => g.attributes.position, res = { avant: 0, apres: 0, passes: 0 };
  const retournes = () => { const Pp = P(), out = []; for (let t = 0; t < I.length; t += 3) { const a = I[t], b = I[t + 1], c = I[t + 2];
      const gx = (Pp.getX(a) + Pp.getX(b) + Pp.getX(c)) / 3, gy = (Pp.getY(a) + Pp.getY(b) + Pp.getY(c)) / 3, gz = (Pp.getZ(a) + Pp.getZ(b) + Pp.getZ(c)) / 3;
      for (let k = 0; k < centres.length; k++) { const C = centres[k], A = axes[k], dx = gx - C.x, dy = gy - C.y, dz = gz - C.z, h = dx * A.x + dy * A.y + dz * A.z; if (h < -0.03 || h > 0.02) continue;
        const r = Math.hypot(dx - h * A.x, dy - h * A.y, dz - h * A.z); if (r > 0.045) continue;
        const ux = Pp.getX(b) - Pp.getX(a), uy = Pp.getY(b) - Pp.getY(a), uz = Pp.getZ(b) - Pp.getZ(a), vx = Pp.getX(c) - Pp.getX(a), vy = Pp.getY(c) - Pp.getY(a), vz = Pp.getZ(c) - Pp.getZ(a);
        const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx, l = Math.hypot(fx, fy, fz) || 1; if ((fx * A.x + fy * A.y + fz * A.z) / l < -0.05) { out.push(t); break; } } }
    return out; };
  let L = retournes(); res.avant = L.length;
  const wAll = new Float32Array(P().count);
  for (let pass = 0; pass < 6 && L.length; pass++) {
    const w = new Float32Array(P().count), cible = new Set(); for (const t of L) for (let j = 0; j < 3; j++) cible.add(I[t + j]);
    for (let t = 0; t < I.length; t += 3) if (cible.has(I[t]) || cible.has(I[t + 1]) || cible.has(I[t + 2])) for (let j = 0; j < 3; j++) w[I[t + j]] = Math.max(w[I[t + j]], cible.has(I[t + j]) ? 1 : 0.5);
    for (let i = 0; i < w.length; i++) wAll[i] = Math.max(wAll[i], w[i]);
    resculptSmooth(m, w, 4, 0.5); res.passes++; L = retournes();
  }
  res.apres = L.length; if (res.passes) resculptNormals(m, wAll);
  return res;
}
/* Anneau « bord d'implant » : le maillage d'origine a, juste au-delà de l'aréole (≈ 65 à 75 mm du mamelon, surtout dessous et sur
   les côtés), une bande plate ou creuse prise entre deux zones bombées (courbure moyenne mesurée : -30 dans l'aréole, +8 à 70 mm,
   -30 à 85 mm) : on voit un cercle, comme le bord d'une prothèse. Un sein naturel a une courbure qui varie sans à-coup.
   Lissage de Taubin (λ/μ, Taubin 1995) : un pas qui lisse puis un pas qui regonfle, pour que le volume ne fonde pas.
   Chaque point ne bouge que selon la normale de la peau (la texture ne glisse pas), dans un anneau de 50 à 125 mm autour du
   mamelon (bords fondus larges : un bord net recréerait un cercle), face avant seulement, loin du sillon. Aréole, mamelon, sillon et pli sous le sein ne sont pas touchés.
   window.__anneauIt = 0 rend l'ancienne forme. Renvoie, par sommet, le poids à donner au recalcul des normales. */
async function seinAnneauLisser(m, liste) {   // async : pause toutes les 150 itérations (≈ 0,5 s de calcul au total, jamais d'un bloc)
  const g = m.geometry, P = g.attributes.position, NA = g.attributes.normal, I = g.index.array, n = P.count, it = window.__anneauIt ?? 600, EXT = window.__anneauExt ?? 0;
  const wN = new Float32Array(n), res = { it, depl: 0, points: 0 };
  if (!it || liste.length !== 2) { res.wN = wN; return res; }
  const key = new Int32Array(n), map = new Map();
  for (let i = 0; i < n; i++) { const q = Math.round(P.getX(i) * 2e4) + ',' + Math.round(P.getY(i) * 2e4) + ',' + Math.round(P.getZ(i) * 2e4); let id = map.get(q); if (id === undefined) { id = map.size; map.set(q, id); } key[i] = id; }
  const U = map.size, X = new Float64Array(U * 3), W = new Float32Array(U), Nw = new Float32Array(U * 3);
  for (let i = 0; i < n; i++) { const q = key[i] * 3; X[q] = P.getX(i); X[q + 1] = P.getY(i); X[q + 2] = P.getZ(i); Nw[q] += NA.getX(i); Nw[q + 1] += NA.getY(i); Nw[q + 2] += NA.getZ(i); }
  const S = TETON.S, c0 = liste[0].c, c1 = liste[1].c, mx = (c0.x + c1.x) / 2, my = (c0.y + c1.y) / 2, mz = (c0.z + c1.z) / 2;
  let lx = c1.x - c0.x, ly = c1.y - c0.y, lz = c1.z - c0.z; const ll = Math.hypot(lx, ly, lz) || 1; lx /= ll; ly /= ll; lz /= ll;
  // au-dessus et sur les côtés, la zone va jusqu'au bord du sein (+ ext) : le galbe y finissait en arête nette sur le torse (le « cercle » vu
  // à ~10 cm du mamelon) ; dessous, elle s'arrête avant le pli sous le sein, qui reste tel quel
  const poids = (x, y, z, nx, ny, nz, r0, r1, r2, r3, ext = 0) => { let w = 0;
    for (const { c, A } of liste) { const dx = x - c.x, dy = y - c.y, dz = z - c.z, h = dx * A.x + dy * A.y + dz * A.z; if (h < -0.24 || h > 0.03) continue;
      const rx = dx - h * A.x, ry = dy - h * A.y, rz = dz - h * A.z, r = Math.hypot(rx, ry, rz), nl = Math.hypot(nx, ny, nz) || 1, e = ext * S(-0.35, 0.25, ry / (r || 1));
      w = Math.max(w, S(r0, r1, r) * (1 - S(r2 + e, r3 + e, r)) * S(-0.05, 0.25, (nx * A.x + ny * A.y + nz * A.z) / nl)); }
    return w * S(0.03, 0.06, Math.abs((x - mx) * lx + (y - my) * ly + (z - mz) * lz)); };
  const Wv = new Float32Array(U);   // regonflage : bosse douce centrée à 85 mm (là où l'épaulement a été abaissé), pente nulle aux deux bords
  for (let q = 0; q < U; q++) { const k = 3 * q; W[q] = poids(X[k], X[k + 1], X[k + 2], Nw[k], Nw[k + 1], Nw[k + 2], 0.045, 0.055, 0.110, 0.125, EXT); Wv[q] = poids(X[k], X[k + 1], X[k + 2], Nw[k], Nw[k + 1], Nw[k + 2], 0.050, 0.085, 0.085, 0.120, EXT); if (W[q] > 0) res.points++; }
  const Z = new Uint8Array(U), nb = new Map();
  for (let t = 0; t < I.length; t += 3) { const a = key[I[t]], b = key[I[t + 1]], c = key[I[t + 2]]; if (W[a] > 0 || W[b] > 0 || W[c] > 0) { Z[a] = Z[b] = Z[c] = 1; } }
  const lien = (a, b) => { if (a === b || !Z[a]) return; let s = nb.get(a); if (!s) nb.set(a, s = new Set()); s.add(b); };
  for (let t = 0; t < I.length; t += 3) { const a = key[I[t]], b = key[I[t + 1]], c = key[I[t + 2]]; lien(a, b); lien(a, c); lien(b, a); lien(b, c); lien(c, a); lien(c, b); }
  const nrm = new Float64Array(U * 3), X0 = X.slice(), L = new Float64Array(U * 3);
  const normales = () => { nrm.fill(0);
    for (let t = 0; t < I.length; t += 3) { const a = key[I[t]], b = key[I[t + 1]], c = key[I[t + 2]]; if (!(W[a] > 0 || W[b] > 0 || W[c] > 0)) continue;
      const ux = X[3 * b] - X[3 * a], uy = X[3 * b + 1] - X[3 * a + 1], uz = X[3 * b + 2] - X[3 * a + 2], vx = X[3 * c] - X[3 * a], vy = X[3 * c + 1] - X[3 * a + 1], vz = X[3 * c + 2] - X[3 * a + 2];
      const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx; for (const q of [a, b, c]) { nrm[3 * q] += fx; nrm[3 * q + 1] += fy; nrm[3 * q + 2] += fz; } } };
  for (let k = 0; k < it; k++) {
    if (k && k % 150 === 0) await _corpsPause();
    if (k % 8 === 0) normales();
    for (const [a, s] of nb) { let x = 0, y = 0, z = 0; for (const b of s) { x += X[3 * b]; y += X[3 * b + 1]; z += X[3 * b + 2]; } const c = s.size; L[3 * a] = x / c - X[3 * a]; L[3 * a + 1] = y / c - X[3 * a + 1]; L[3 * a + 2] = z / c - X[3 * a + 2]; }
    for (const [a, s] of nb) { if (!(W[a] > 0)) continue; let x = 0, y = 0, z = 0; for (const b of s) { x += L[3 * b]; y += L[3 * b + 1]; z += L[3 * b + 2]; } const c = s.size;
      const bx = x / c - L[3 * a], by = y / c - L[3 * a + 1], bz = z / c - L[3 * a + 2], nl = Math.hypot(nrm[3 * a], nrm[3 * a + 1], nrm[3 * a + 2]); if (nl < 1e-12) continue;
      const nx = nrm[3 * a] / nl, ny = nrm[3 * a + 1] / nl, nz = nrm[3 * a + 2] / nl, d = (bx * nx + by * ny + bz * nz) * 0.2 * W[a];
      X[3 * a] -= d * nx; X[3 * a + 1] -= d * ny; X[3 * a + 2] -= d * nz; }
  }
  // volume rendu : le lissage creuse un peu (≈ 25 cm³ par sein) ; la zone est regonflée d'autant, en douceur, le long de la normale
  const volume = () => { normales(); let dV = 0, sA = 0; for (let q = 0; q < U; q++) { if (!(W[q] > 0)) continue; const dx = X[3 * q] - X0[3 * q], dy = X[3 * q + 1] - X0[3 * q + 1], dz = X[3 * q + 2] - X0[3 * q + 2]; dV += (dx * nrm[3 * q] + dy * nrm[3 * q + 1] + dz * nrm[3 * q + 2]) / 6; sA += Wv[q] * Math.hypot(nrm[3 * q], nrm[3 * q + 1], nrm[3 * q + 2]) / 6; } return [dV, sA]; };
  for (let pas = 0; pas < 3; pas++) { const [dV, sA] = volume(); if (pas === 0) res.dV0_cm3 = Math.round(dV * 1e7) / 10; if (!(sA > 0)) break; const o = -dV / sA;
    for (let q = 0; q < U; q++) { if (!(W[q] > 0)) continue; const nl = Math.hypot(nrm[3 * q], nrm[3 * q + 1], nrm[3 * q + 2]); if (nl < 1e-12) continue; const f = o * Wv[q] / nl; X[3 * q] += f * nrm[3 * q]; X[3 * q + 1] += f * nrm[3 * q + 1]; X[3 * q + 2] += f * nrm[3 * q + 2]; } }
  res.dV_cm3 = Math.round(volume()[0] * 1e7) / 10;
  for (let q = 0; q < U; q++) res.depl = Math.max(res.depl, Math.hypot(X[3 * q] - X0[3 * q], X[3 * q + 1] - X0[3 * q + 1], X[3 * q + 2] - X0[3 * q + 2]));
  for (let i = 0; i < n; i++) { const q = key[i] * 3; if (W[key[i]] > 0) P.setXYZ(i, X[q], X[q + 1], X[q + 2]); wN[i] = poids(X[q], X[q + 1], X[q + 2], Nw[q], Nw[q + 1], Nw[q + 2], 0.030, 0.040, 0.145, 0.160, EXT); }
  P.needsUpdate = true; res.depl_mm = Math.round(res.depl * 1e4) / 10; res.wN = wN; return res;
}
const SEIN_LOD = { n0: 0, index0: null, fin: null, gros: null, actif: 'fin', t: 0 };   // niveau de détail : maillage fin de près, normal de loin
function seinRaffiner(m, centres) {
  const g = m.geometry, n0 = g.attributes.position.count;
  SEIN_LOD.n0 = n0; SEIN_LOD.index0 = g.index.array.slice();                   // l'affinage garde leurs numéros aux sommets d'origine : l'index d'avant reste valable sur les n0 premiers
  const niveaux = window.__seinNiv ?? [0.032, 0.022, 0.013];                    // rayons (unités du maillage) : 4 cm de peau, puis l'aréole centrale, puis le mamelon
  const noms = Object.keys(g.attributes), morph = Object.keys(g.morphAttributes);
  // décodage : le modèle est compressé (entiers normalisés) ; on travaille et on réécrit en flottants (mêmes valeurs vues par le GPU), sauf les numéros d'os
  const lire = (a) => { const s = a.itemSize, d = new Array(a.count * s), G = ['getX', 'getY', 'getZ', 'getW']; for (let i = 0; i < a.count; i++) for (let c = 0; c < s; c++) d[i * s + c] = a[G[c]](i); return d; };
  const A = {}; for (const k of noms) { const a = g.attributes[k]; A[k] = k === 'skinIndex' ? { s: a.itemSize, d: Array.from(a.array), T: a.array.constructor, norm: false } : { s: a.itemSize, d: lire(a), T: Float32Array, norm: false }; }
  const M = {}; for (const k of morph) M[k] = g.morphAttributes[k].map((a) => ({ s: a.itemSize, d: lire(a), T: Float32Array }));
  let I = Array.from(g.index.array), nv = n0;
  const P = A.position.d, N = A.normal ? A.normal.d : null, C = centres.map((c) => [c.x, c.y, c.z]);
  const dist = (i) => { let b = 9; for (const c of C) b = Math.min(b, Math.hypot(P[3 * i] - c[0], P[3 * i + 1] - c[1], P[3 * i + 2] - c[2])); return b; };
  const milieu = (a, b) => {
    const id = nv++;
    for (const k of noms) { const L = A[k], s = L.s, d = L.d;
      if (k === 'skinIndex' || k === 'skinWeight') continue;
      for (let c = 0; c < s; c++) d.push((d[a * s + c] + d[b * s + c]) / 2); }
    if (A.skinIndex && A.skinWeight) {                                          // poids d'os : moitié de chaque côté, on garde les 4 plus forts
      const W = new Map(); for (const v of [a, b]) for (let c = 0; c < 4; c++) { const j = A.skinIndex.d[v * 4 + c], w = A.skinWeight.d[v * 4 + c]; if (w > 0) W.set(j, (W.get(j) || 0) + w / 2); }
      const L = [...W.entries()].sort((x, y) => y[1] - x[1]).slice(0, 4); const t = L.reduce((x, e) => x + e[1], 0) || 1;
      for (let c = 0; c < 4; c++) { A.skinIndex.d.push(L[c] ? L[c][0] : 0); A.skinWeight.d.push(L[c] ? L[c][1] / t : 0); } }
    if (N) {                                                                    // position : milieu de l'arête du triangle PN (courbe cubique tangente aux deux normales)
      const p1 = [P[3 * a], P[3 * a + 1], P[3 * a + 2]], p2 = [P[3 * b], P[3 * b + 1], P[3 * b + 2]], n1 = [N[3 * a], N[3 * a + 1], N[3 * a + 2]], n2 = [N[3 * b], N[3 * b + 1], N[3 * b + 2]];
      const e = [p2[0] - p1[0], p2[1] - p1[1], p2[2] - p1[2]], w1 = e[0] * n1[0] + e[1] * n1[1] + e[2] * n1[2], w2 = -(e[0] * n2[0] + e[1] * n2[1] + e[2] * n2[2]);
      for (let c = 0; c < 3; c++) { const b210 = (2 * p1[c] + p2[c] - w1 * n1[c]) / 3, b120 = (2 * p2[c] + p1[c] - w2 * n2[c]) / 3; P[3 * id + c] = (p1[c] + p2[c]) / 8 + 3 * (b210 + b120) / 8; }
      const l = Math.hypot(N[3 * id], N[3 * id + 1], N[3 * id + 2]) || 1; for (let c = 0; c < 3; c++) N[3 * id + c] /= l;
    }
    for (const k of morph) for (const L of M[k]) { const s = L.s, d = L.d; for (let c = 0; c < s; c++) d.push((d[a * s + c] + d[b * s + c]) / 2); }
    return id;
  };
  for (const R of niveaux) {
    const E = new Map(), key = (a, b) => (a < b ? a * 4194304 + b : b * 4194304 + a), nt = I.length / 3;
    for (let t = 0; t < nt; t++) { const a = I[3 * t], b = I[3 * t + 1], c = I[3 * t + 2];
      const gx = (P[3 * a] + P[3 * b] + P[3 * c]) / 3, gy = (P[3 * a + 1] + P[3 * b + 1] + P[3 * c + 1]) / 3, gz = (P[3 * a + 2] + P[3 * b + 2] + P[3 * c + 2]) / 3;
      let d = 9; for (const q of C) d = Math.min(d, Math.hypot(gx - q[0], gy - q[1], gz - q[2]));
      if (d < R) { E.set(key(a, b), -1); E.set(key(b, c), -1); E.set(key(c, a), -1); } }
    const mid = (a, b) => { const k = key(a, b); let v = E.get(k); if (v === undefined) return -1; if (v < 0) { v = milieu(a, b); E.set(k, v); } return v; };
    const J = [];
    for (let t = 0; t < nt; t++) {
      const v = [I[3 * t], I[3 * t + 1], I[3 * t + 2]], m3 = [mid(v[0], v[1]), mid(v[1], v[2]), mid(v[2], v[0])], k = m3.filter((x) => x >= 0).length;
      if (k === 0) J.push(v[0], v[1], v[2]);
      else if (k === 3) J.push(v[0], m3[0], m3[2], m3[0], v[1], m3[1], m3[2], m3[1], v[2], m3[0], m3[1], m3[2]);
      else if (k === 1) { const e = m3.findIndex((x) => x >= 0), a = v[e], b = v[(e + 1) % 3], c = v[(e + 2) % 3], x = m3[e]; J.push(a, x, c, x, b, c); }
      else { const e = m3.findIndex((x) => x < 0), a = v[(e + 1) % 3], b = v[(e + 2) % 3], c = v[e], x = m3[(e + 1) % 3], y = m3[(e + 2) % 3];   // arête c→a non coupée : x milieu de a-b, y milieu de b-c
        J.push(a, x, y, x, b, y, a, y, c); }
    }
    I = J;
  }
  for (const k of noms) { const L = A[k]; g.setAttribute(k, new THREE.BufferAttribute(new L.T(L.d), L.s, L.norm)); }
  for (const k of morph) g.morphAttributes[k] = M[k].map((L) => new THREE.BufferAttribute(new L.T(L.d), L.s));
  g.setIndex(new THREE.BufferAttribute(nv < 65536 ? new Uint16Array(I) : new Uint32Array(I), 1));
  g.computeBoundingBox(); g.computeBoundingSphere();
  g.dispose();                                                                  // le GPU reprend tout (tampons et texture des formes) au prochain affichage
  window.__seinRaff = { avant: n0, apres: nv, triangles: I.length / 3 };
  return nv - n0;
}
async function areolaSetup() {   // async : pauses entre ses calculs lourds (aplanir, défroisser, affiner, sculpter)
  try {
    let m = null; vrm.scene.traverse((o) => { if (o.isSkinnedMesh && o.name === 'Body_corps') m = o; });
    if (!m || m.geometry.attributes.aAreo || !bones.hips || !bones.lToes) return;
    const H = bones.hips.getWorldPosition(new THREE.Vector3()), f = bones.lToes.getWorldPosition(new THREE.Vector3()).sub(bones.lFoot.getWorldPosition(new THREE.Vector3()));
    f.y = 0; f.normalize(); const side = new THREE.Vector3(0, 1, 0).cross(f).normalize();
    m.updateWorldMatrix(true, false);
    let P = m.geometry.attributes.position; const V = new THREE.Vector3(), best = [[-9, -1], [-9, -1]], W = [];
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
    let v2 = false; if (!window.__tetonV1) {
      if (!window.__tetonV2 && !window.__noSeinRaff) {
        // ordre : (1) ancien petit téton du maillage aplani SUR LE MAILLAGE D'ORIGINE (positions des sommets d'origine identiques à avant — mesuré :
        // lissé après l'affinage, il convergeait autrement, jusqu'à 1,6 mm d'écart) ; (2) affinage ; (3) mamelon sculpté sur le maillage fin
        try { tetonsV2(m, P, []); } catch (e) { console.warn('tétons (aplanir)', e); }
        await _corpsPause();
        const axes = [best[0][1], best[1][1]].map((ti) => { const N0 = m.geometry.attributes.normal, P0 = m.geometry.attributes.position, c = L(ti), A = new THREE.Vector3(), q = new THREE.Vector3(); for (let i = 0; i < P0.count; i++) { q.set(P0.getX(i), P0.getY(i), P0.getZ(i)); if (q.distanceTo(c) < 0.012) A.x += N0.getX(i), A.y += N0.getY(i), A.z += N0.getZ(i); } return A.normalize(); });
        try { window.__defroisse = seinDefroisser(m, [L(best[0][1]), L(best[1][1])], axes); } catch (e) { console.warn('défroissage', e); }
        await _corpsPause();
        try { seinRaffiner(m, [L(best[0][1]), L(best[1][1])]); P = m.geometry.attributes.position; } catch (e) { console.warn('affinage', e); }   // les sommets d'origine gardent leur numéro
        await _corpsPause();
        try { const N2 = m.geometry.attributes.normal; v2 = tetonsV3(P, N2, [best[0][1], best[1][1]], (i, v) => v.set(P.getX(i), P.getY(i), P.getZ(i)), axes);
          let anneau = null; try { await _corpsPause(); anneau = await seinAnneauLisser(m, TETON.liste); window.__anneau = { it: anneau.it, points: anneau.points, depl_mm: anneau.depl_mm, dV0_cm3: anneau.dV0_cm3, dV_cm3: anneau.dV_cm3 }; } catch (e) { console.warn('anneau du sein', e); }
          // éclairage recalculé sur la VRAIE géométrie sculptée (maillage fin : normales lisses et justes ; les normales « de profil » supposaient
          // une peau perpendiculaire à l'axe, fausse à 25-30° au pied du mamelon — vu : halo pâle autour du pied)
          const wN = new Float32Array(P.count); for (const { c, A } of TETON.liste) for (let i = 0; i < P.count; i++) { const dx = P.getX(i) - c.x, dy = P.getY(i) - c.y, dz = P.getZ(i) - c.z, h = dx * A.x + dy * A.y + dz * A.z; if (h < -0.08 || h > 0.04) continue; const r = Math.hypot(dx - h * A.x, dy - h * A.y, dz - h * A.z); if (r < 0.075) wN[i] = Math.max(wN[i], 1 - TETON.S(0.060, 0.075, r)); }
          if (anneau) for (let i = 0; i < P.count; i++) wN[i] = Math.max(wN[i], anneau.wN[i]);
          resculptNormals(m, wN); } catch (e) { console.warn('tétons', e); }
      } else { try { v2 = tetonsV2(m, P, [best[0][1], best[1][1]]); } catch (e) { console.warn('tétons', e); } } }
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
    if (TETON.liste.length === 2) { AREO.uAxL.value.copy(TETON.liste[0].A); AREO.uAxR.value.copy(TETON.liste[1].A); }
    { const tp = (c, A) => { let b = -1, bh = -9; for (let i = 0; i < P.count; i++) { const dx = P.getX(i) - c.x, dy = P.getY(i) - c.y, dz = P.getZ(i) - c.z, h = dx * A.x + dy * A.y + dz * A.z; if (Math.hypot(dx - h * A.x, dy - h * A.y, dz - h * A.z) < 0.0015 && h > bh) { bh = h; b = i; } } return b; };
      if (TETON.liste.length === 2) { TETON.mesh = m; TETON.tips = TETON.liste.map((e) => tp(e.c, e.A)); TETON.ecartRepos = TETON.liste[0].c.distanceTo(TETON.liste[1].c); } }   // bouts des mamelons (pour le toucher et les nerfs)   // axes des mamelons (coordonnées du rendu)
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
    o.material.transparent = true; o.material.opacity = eb ? 0.82 : 0.9; o.material.alphaToCoverage = true; o.material.depthWrite = !eb; o.material.needsUpdate = true;
    if (el && !window.__cilsBruts) cilsFins(o); }); } catch (e) { console.warn('sourcils', e); }
}
/* Cils plus fins et plus vrais : les cartes d'origine faisaient des pointes noires épaisses, surtout en bas (« rangée d'épines »).
   Par sommet : cils du bas (sous le centre de l'œil) plus clairsemés et plus clairs, pointes affinées (plus transparentes en s'éloignant
   de la paupière), brun très foncé au lieu du noir pur, léger brillant. Mesuré une fois sur la pose de repos. */
function cilsFins(o) {
  try {
    const eyes = vrm.scene.getObjectByName('head_highpoly'), P = o.geometry.attributes.position; if (!eyes || !P) return;
    const V = new THREE.Vector3(), c = [new THREE.Vector3(), new THREE.Vector3()], n = [0, 0], EP = eyes.geometry.attributes.position; eyes.updateWorldMatrix(true, false); o.updateWorldMatrix(true, false);
    let mx = 0; for (let i = 0; i < EP.count; i += 3) { eyes.getVertexPosition(i, V); V.applyMatrix4(eyes.matrixWorld); mx += V.x; } mx /= Math.ceil(EP.count / 3);
    for (let i = 0; i < EP.count; i += 3) { eyes.getVertexPosition(i, V); V.applyMatrix4(eyes.matrixWorld); const k = V.x < mx ? 0 : 1; c[k].add(V); n[k]++; }
    if (!n[0] || !n[1]) return; c[0].divideScalar(n[0]); c[1].divideScalar(n[1]);
    let r = 0; for (let i = 0; i < EP.count; i += 7) { eyes.getVertexPosition(i, V); V.applyMatrix4(eyes.matrixWorld); r = Math.max(r, V.distanceTo(V.x < mx ? c[0] : c[1])); }
    const A = new Float32Array(P.count * 2), sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    for (let i = 0; i < P.count; i++) { o.getVertexPosition(i, V); V.applyMatrix4(o.matrixWorld); const e = V.x < mx ? c[0] : c[1], d = V.distanceTo(e);
      A[2 * i] = sm(0.001, -0.002, V.y - e.y);                                   // 1 = cil du bas
      A[2 * i + 1] = sm(r + 0.0015, r + 0.0085, d); }                             // 0 = racine (au bord de la paupière), 1 = pointe
    o.geometry.setAttribute('aCil', new THREE.BufferAttribute(A, 2));
    const m = o.material; m.color.setRGB(0.032, 0.022, 0.018); m.roughness = 0.62;
    m.onBeforeCompile = (sh) => {
      sh.vertexShader = 'attribute vec2 aCil; varying vec2 vCil;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vCil = aCil;');
      sh.fragmentShader = 'varying vec2 vCil;\n' + sh.fragmentShader.replace('#include <alphatest_fragment>', 'diffuseColor.a *= (1.0 - 0.55 * vCil.x) * (1.0 - 0.82 * pow(vCil.y, 1.4)) * 0.92; diffuseColor.rgb *= 1.0 + 0.6 * vCil.x;\n#include <alphatest_fragment>');
    };
    m.customProgramCacheKey = () => 'aiko-cils-fins'; m.needsUpdate = true;
  } catch (e) { console.warn('cils', e); }
}
/* FESSES « BRÉSILIENNES », MÊME TAILLE (demande : « forme brésilienne, même taille ») — remodelage de la forme au repos, volume conservé.
   Critère publié : de profil, le point le plus saillant de la fesse se place au niveau du pubis, sur l'horizontale où finit la courbe
   abdominale et commence le profil de la cuisse (Cuenca-Guerra ; Springer 2023, s00238-023-02138-1). Mesuré sur son corps (repère de liaison,
   1 unité = 833,8 mm) : sommet ≈ 2,7 cm sous la symphyse pubienne. Méthode :
   (1) sommet actuel de chaque fesse mesuré sur le maillage (profil arrière lissé, tranches de 2,5 mm) ;
   (1 bis) la surface est mesurée par intersection exacte des triangles (le maillage est trop lâche ici pour se fier aux sommets) ;
   (2) la fesse ENTIÈRE monte (pli sous-fessier compris) jusqu'à ce que son sommet soit au niveau de la symphyse : sa rondeur est gardée ;
       l'étirement est pris sous le pli, à l'arrière de la cuisse (surface presque verticale), sur 75 mm (gradient < 0,5 : aucun retournement) ;
   (3) au-dessus du sommet la fesse est translatée telle quelle ; la montée s'atténue sur ≈ 100 mm vers le bas du dos (tassement ≤ 0,3 : pas d'arête ;
       avec 59 mm, une arête brillante se voyait en travers du bas du dos) ;
       mesuré : forme, projection maximale et largeur identiques ; le volume TOTAL du corps baisse un peu (≈ 0,65 %) : c'est le creux de la jonction
       fesse-cuisse sous le pli qui se resserre (le « tombant »), pas la fesse ; rendre ce volume ailleurs créait une bosse fausse, donc non ;
   (4) fixes : la région périanale (rien ne bouge à moins de 29 mm de la marge anale,
       transition jusqu'à 110 mm : assez douce pour ne jamais retourner la surface), le devant du corps ; (5) la même déformation est appliquée aux vêtements (chaque géométrie une seule fois) ;
   (6) normales recalculées seulement là où la peau bouge. Mesures avant / après dans window.__fesseBr. Désactivable : window.__noFesseBr. */

/* ══ CUISSES RÉALISTES (espace du corps, comme les fesses) ══
   Mesuré avant : bord intérieur de cuisse VERTICAL (13 mm du milieu sur 220 mm de haut) — une « jambe-tronc ».
   Réfs : la masse des adducteurs est très large en haut puis se rétrécit vite en descendant (atlas de surface d'Édimbourg) ;
   le triangle fémoral porte plus de graisse (contour doux) ; le vaste médial fait un galbe en goutte au-dessus du genou, côté
   interne ; les contours féminins zigzaguent (jamais de lignes droites). Ici : (1) le bord interne s'ouvre en fuseau sous les
   adducteurs → l'arc entre les jambes monte en s'affinant ; (2) galbe du vaste médial ; (3) léger creux au-dessus de ce galbe
   (le couloir du sartorius). Largeur et longueur maximales inchangées ; région périanale et zone exclue jamais touchées. */

/* ══ VENTRE FÉMININ (espace du corps) ══
   Mesuré avant : canal médian de 25 à 45 mm entre les colonnes des grands droits au-dessus du nombril, ondulations
   horizontales de 10-15 mm (intersections tendineuses saillantes, type culturiste), et bas-ventre en creux (le milieu
   recule de 92 à 68 mm du pubis au mi-ventre) avec le haut qui ressort. Sur un ventre féminin doux : sillon de la ligne
   blanche discret (quelques mm, surtout au-dessus du nombril), pas de tablette visible, et une légère convexité du bas-
   ventre. AUTO-CALIBRÉ : les profils sont mesurés sur le maillage réel, la correction est un champ (x, y) analytique,
   donc applicable à l'identique aux vêtements. Nombril et seins jamais touchés. */
const VENTRE = { fait: false, mm: 1650 / 1.9788 };
function ventreSetup() {
  if (VENTRE.fait || window.__noVentre) return; let m = null; vrm.scene.traverse((o) => { if (o.isSkinnedMesh && o.name === 'Body_corps') m = o; }); if (!m) return;
  const U = VENTRE.mm, P = m.geometry.attributes.position, n = P.count;
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // 1. profils mesurés : milieu (|x| < 10 mm) et bande latérale (18-55 mm), z avant max par tranche de 4 mm
  const y0 = 300 / U, pas = 4 / U;
  // 0. le pli sous les seins (mesuré) : le ventre s'arrête là. Avant, le champ montait jusqu'à 668 mm, 50 mm DANS le sillon entre les
  //    seins : la bande latérale y touchait la face interne des seins et le sternum était « remonté » de 38 mm → un panneau à bords
  //    verticaux entre les seins. Seins = la zone à 60-140 mm du milieu dépasse le milieu de plus de 35 mm.
  let yPli = 671 / U;
  { const pas8 = 8 / U, a = 540 / U, k8 = Math.round((720 / U - a) / pas8), M = new Float32Array(k8).fill(-9), Sn = new Float32Array(k8).fill(-9);
    for (let i = 0; i < n; i++) { const y = P.getY(i), z = P.getZ(i); if (y < a || y >= 720 / U || z < 0.03) continue; const j = Math.floor((y - a) / pas8), ax = Math.abs(P.getX(i));
      if (ax < 0.012) { if (z > M[j]) M[j] = z; } else if (ax > 0.06 && ax < 0.14) { if (z > Sn[j]) Sn[j] = z; } }
    let mPrec = -9; for (let j = 0; j < k8; j++) { if (M[j] > -8) mPrec = M[j]; if (Sn[j] > -8 && mPrec > -8 && Sn[j] - mPrec > 35 / U) { yPli = Math.min(yPli, a + j * pas8); break; } } }
  VENTRE.yPli_mm = Math.round(yPli * U);
  const y1 = Math.min(690 / U, yPli), nb = Math.max(4, Math.round((y1 - y0) / pas));   // profils mesurés SOUS les seins seulement
  const zm = new Float32Array(nb).fill(-9), zb = new Float32Array(nb).fill(-9);
  for (let i = 0; i < n; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (y < y0 || y >= y1 || z < 0.03) continue;
    const j = Math.floor((y - y0) / pas), ax = Math.abs(x);
    if (ax < 0.010) { if (z > zm[j]) zm[j] = z; } else if (ax > 0.018 && ax < 0.055) { if (z > zb[j]) zb[j] = z; } }
  const combler = (A) => { for (let j = 0; j < nb; j++) if (A[j] < -8) { let a = j - 1, b = j + 1; while (a >= 0 && A[a] < -8) a--; while (b < nb && A[b] < -8) b++;
    A[j] = a >= 0 && b < nb ? A[a] + (A[b] - A[a]) * (j - a) / (b - a) : a >= 0 ? A[a] : b < nb ? A[b] : 0; } };
  combler(zm); combler(zb);
  const lisser = (A, sig) => { const S = new Float32Array(nb), r = Math.ceil(3 * sig); for (let j = 0; j < nb; j++) { let w = 0, v = 0;
    for (let k = -r; k <= r; k++) { const q = j + k; if (q < 0 || q >= nb) continue; const g = Math.exp(-k * k / (2 * sig * sig)); w += g; v += g * A[q]; } S[j] = v / w; } return S; };
  const Sb = lisser(zb, 5), Smed = lisser(zm, 3);                                  // tablette : σ 20 mm ; milieu : σ 12 mm
  const iy = (A, y) => { const t = (y - y0) / pas, j = Math.max(0, Math.min(nb - 2, Math.floor(t))), f = Math.min(1, Math.max(0, t - j)); return A[j] + (A[j + 1] - A[j]) * f; };
  // 2. le champ (x, y, z) → Δz, identique pour le corps et les vêtements
  const yN0 = 505 / U;                                                             // le canal n'existe qu'au-dessus de ~505 mm (mesuré) ; nombril plus bas : jamais touché
  const champ = (x, y, z) => {
    if (y < 310 / U || y > yPli || z < 0.035) return 0; const ax = Math.abs(x);
    if (ax > 0.095) return 0;
    const hb = 1 - sm(Math.min(630 / U, yPli - 25 / U), Math.min(668 / U, yPli - 3 / U), y), bb = sm(310 / U, 330 / U, y);   // fondus : s'éteint JUSTE sous le pli des seins (jamais entre eux), au-dessus du pubis
    let dz = 0;
    if (y > yN0) { // UNE surface cible lisse pour tout le devant : canal, tablette et milieu convergent vers T(y) − sillon(x)
      const T = iy(Sb, y), cible = T - (3 / U) * (1 - sm(0.004, 0.022, ax)), raw = (cible - z) * sm(yN0, 560 / U, y);
      const depth = T - z, dA = (12 + 46 * (1 - sm(0.010, 0.044, ax))) / U;      // le fond du canal (profond PRÈS du milieu) doit remonter ; les parois latérales profondes, jamais
      const wf = 1 - sm(dA, dA + 22 / U, depth);
      if (raw > 0) dz += Math.min(38 / U, raw) * 0.9 * wf * (1 - sm(0.055, 0.09, ax));
      else if (ax > 0.010 && ax < 0.055) dz += Math.max(-8 / U, raw) * 0.7 * wf;   // raboter une crête : seulement dans la bande de la tablette
    }
    { // bas-ventre : légère convexité féminine (pic ~5,5 mm vers 385 mm), le creux « ventre aspiré » disparaît
      const u = (y - 320 / U) / ((468 - 320) / U);
      if (u > 0 && u < 1) dz += (5.5 / U) * Math.sin(Math.PI * u) * (1 - sm(0.045, 0.085, ax));
    }
    return dz * hb * bb;
  };
  // 3. application au corps
  const idx = m.geometry.index, tri = idx ? idx.count / 3 : n / 3;
  const orig = new Float32Array(n * 3); for (let i = 0; i < n; i++) { orig[3 * i] = P.getX(i); orig[3 * i + 1] = P.getY(i); orig[3 * i + 2] = P.getZ(i); }
  const W = new Float32Array(n); let maxDep = 0;
  for (let i = 0; i < n; i++) { const dz = champ(orig[3 * i], orig[3 * i + 1], orig[3 * i + 2]); if (!dz) continue;
    W[i] = Math.min(1, Math.abs(dz) * U / 10); P.setZ(i, orig[3 * i + 2] + dz); if (Math.abs(dz) > maxDep) maxDep = Math.abs(dz); }
  let inv = 0;
  for (let t = 0; t < tri; t++) { const a = idx ? idx.getX(3 * t) : 3 * t, c = idx ? idx.getX(3 * t + 1) : 3 * t + 1, d = idx ? idx.getX(3 * t + 2) : 3 * t + 2; if (!(W[a] || W[c] || W[d])) continue;
    const nr = (A, g) => { const ux = A(c, 0) - A(a, 0), uy = A(c, 1) - A(a, 1), uz = A(c, 2) - A(a, 2), vx = A(d, 0) - A(a, 0), vy = A(d, 1) - A(a, 1), vz = A(d, 2) - A(a, 2); g[0] = uy * vz - uz * vy; g[1] = uz * vx - ux * vz; g[2] = ux * vy - uy * vx; };
    const g0 = [0, 0, 0], g1 = [0, 0, 0]; nr((i, k) => orig[3 * i + k], g0); nr((i, k) => (k === 0 ? P.getX(i) : k === 1 ? P.getY(i) : P.getZ(i)), g1);
    if (g0[0] * g1[0] + g0[1] * g1[1] + g0[2] * g1[2] < 0) inv++; }
  P.needsUpdate = true; m.geometry.computeBoundingSphere(); try { resculptNormals(m, W); } catch (e) { console.warn('ventre : normales', e); }
  // 4. les vêtements suivent (même mécanique contrôlée que fesses et cuisses)
  const S = m.skeleton, vetements = [], vus = new Set();
  vrm.scene.traverse((o) => { if (!o.isSkinnedMesh || o === m || /^head_|^bordsMeches$/.test(o.name) || vus.has(o.geometry)) return; vus.add(o.geometry);
    const Sg = o.skeleton, mat = (nom) => { const kb = S.bones.findIndex((x) => x.name === nom), kg = Sg.bones.findIndex((x) => x.name === nom); return kb < 0 || kg < 0 ? null : new THREE.Matrix4().copy(S.boneInverses[kb]).invert().multiply(Sg.boneInverses[kg]); };
    const M = mat('Hips'), M2 = mat('Spine') || mat('LeftUpLeg'); if (!M) return;
    if (M2) { let e = 0; for (let q = 0; q < 16; q++) e = Math.max(e, Math.abs(M.elements[q] - M2.elements[q])); if (e > 1e-4) return; }
    const Mi = M.clone().invert(), A = o.geometry.attributes.position, wv = new Float32Array(A.count), v3 = new THREE.Vector3(); let k = 0, hors = false; const nouv = new Float32Array(A.count * 3);
    for (let i = 0; i < A.count; i++) { v3.set(A.getX(i), A.getY(i), A.getZ(i)).applyMatrix4(M); const dz = champ(v3.x, v3.y, v3.z); nouv[3 * i] = A.getX(i); nouv[3 * i + 1] = A.getY(i); nouv[3 * i + 2] = A.getZ(i);
      if (dz) { v3.z += dz + (dz > 0 ? (0.7 / U) * Math.min(1, dz * U / 10) : 0); v3.applyMatrix4(Mi); nouv[3 * i] = v3.x; nouv[3 * i + 1] = v3.y; nouv[3 * i + 2] = v3.z; wv[i] = Math.min(1, Math.abs(dz) * U / 10); k++; if (A.normalized && (Math.abs(v3.x) > 0.9995 || Math.abs(v3.y) > 0.9995 || Math.abs(v3.z) > 0.9995)) hors = true; } }   // + 0,7 mm d'aisance : un tissu ne se moule pas dans le creux comblé
    if (!k) return; const B = hors ? new THREE.BufferAttribute(new Float32Array(A.count * 3), 3) : A;
    for (let i = 0; i < A.count; i++) B.setXYZ(i, nouv[3 * i], nouv[3 * i + 1], nouv[3 * i + 2]); if (hors) o.geometry.setAttribute('position', B);
    B.needsUpdate = true; o.geometry.computeBoundingSphere(); try { resculptNormals(o, wv); } catch (_) {} vetements.push(o.name + ' (' + k + (hors ? ', Float32' : '') + ')'); });
  window.__ventre = { deplacement_max_mm: +(maxDep * U).toFixed(1), sommets_bouges: W.reduce((a, w) => a + (w > 0), 0), triangles_retournes: inv, vetements };
  VENTRE.fait = true;
}


/* ══ NIVEAU DE DÉTAIL DES SEINS (vitesse) ══
   L'affinage ajoute ~15 300 sommets Float32 : nécessaire de près (mamelon, aréole), coûteux de loin (mesuré : le rendu
   processeur ralentit au point de faire rater les tests de latence). Les sommets d'origine gardent leurs numéros à
   l'affinage, et toutes les sculptures (fesses, cuisses, ventre…) les déplacent aussi : le niveau « normal » = les n0
   premiers sommets du maillage fin + l'index d'avant l'affinage. Échange avec hystérésis selon la distance caméra-buste ;
   l'inspection rapproche la caméra, donc le fin revient tout seul pour les gros plans. __noSeinLod le désactive. */
function seinLodConstruire() {
  if (SEIN_LOD.gros || !SEIN_LOD.index0) return;
  let m = null; vrm.scene.traverse((o) => { if (o.isSkinnedMesh && o.name === 'Body_corps') m = o; }); if (!m) return;
  const g = m.geometry, n0 = SEIN_LOD.n0, G = new THREE.BufferGeometry();
  for (const k of Object.keys(g.attributes)) { const a = g.attributes[k]; G.setAttribute(k, new THREE.BufferAttribute(a.array.slice(0, n0 * a.itemSize), a.itemSize, a.normalized)); }
  for (const k of Object.keys(g.morphAttributes)) G.morphAttributes[k] = g.morphAttributes[k].map((a) => { const b = new THREE.BufferAttribute(a.array.slice(0, n0 * a.itemSize), a.itemSize, a.normalized); return b; });
  G.morphTargetsRelative = g.morphTargetsRelative;
  G.setIndex(new THREE.BufferAttribute(SEIN_LOD.index0, 1));
  G.boundingBox = g.boundingBox ? g.boundingBox.clone() : null; G.boundingSphere = g.boundingSphere ? g.boundingSphere.clone() : null;
  SEIN_LOD.fin = g; SEIN_LOD.gros = G; SEIN_LOD.mesh = m;
}
const _lodV = typeof THREE !== 'undefined' ? new THREE.Vector3() : null;
function seinLodTick(dt) {
  SEIN_LOD.t -= dt; if (SEIN_LOD.t > 0) return; SEIN_LOD.t = 0.25;
  if (window.__noSeinLod) { if (SEIN_LOD.mesh && SEIN_LOD.actif !== 'fin') { SEIN_LOD.mesh.geometry = SEIN_LOD.fin; SEIN_LOD.actif = 'fin'; } return; }
  if (!SEIN_LOD.gros) { try { seinLodConstruire(); } catch (e) { window.__noSeinLod = 1; console.warn('lod seins', e); } if (!SEIN_LOD.gros) return; }
  const m = SEIN_LOD.mesh; if (!m || !bones.chest) return;
  bones.chest.getWorldPosition(_lodV); const d = camera.position.distanceTo(_lodV) / (body.k || 1);
  const visee = window.__seinLodForce || (d > 2.3 ? 'gros' : d < 1.9 ? 'fin' : SEIN_LOD.actif);   // hystérésis : pas de clignotement à la frontière
  if (visee !== SEIN_LOD.actif) { m.geometry = visee === 'gros' ? SEIN_LOD.gros : SEIN_LOD.fin; SEIN_LOD.actif = visee; }
  window.__seinLodEtat = { actif: SEIN_LOD.actif, distance: +d.toFixed(2), sommets: m.geometry.attributes.position.count };
}

const CUISSES = { fait: false, mm: 1650 / 1.9788 };
function cuissesSetup() {
  if (CUISSES.fait || window.__noCuisses) return; let m = null; vrm.scene.traverse((o) => { if (o.isSkinnedMesh && o.name === 'Body_corps') m = o; }); if (!m) return;
  const S = m.skeleton, bI = (re) => S.bones.findIndex((b) => re.test(b.name)), bp = (i) => new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(S.boneInverses[i]).invert());
  const iL = bI(/^LeftUpLeg$/), iR = bI(/^RightUpLeg$/), iK = bI(/^LeftLeg$/); if (iL < 0 || iR < 0 || iK < 0) return;
  const jL = bp(iL), jR = bp(iR), yGen = bp(iK).y, cx = (jL.x + jR.x) / 2, U = CUISSES.mm;
  const MA = new THREE.Vector3(0 / U, 163 / U, -92 / U);                        // marge anale (zone exclue par la personne) : jamais touchée
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const yF0 = 168 / U, yF1 = 34 / U, dMax = 8.5 / U;                            // fuseau : de sous les adducteurs au haut de l'arc existant
  const yVM0 = yGen + 24 / U, yVM1 = yGen + 118 / U, yVM = yGen + 64 / U;       // goutte du vaste médial : centrée ~64 mm au-dessus du genou
  const champ = (x, y, z, out) => {
    out[0] = x; out[1] = y; out[2] = z; const ax = Math.abs(x - cx), sg = x >= cx ? 1 : -1;
    if (ax < 0.012 || ax > 0.205 || y > yF0 + 0.02 || y < yGen - 0.01) return 0;
    const wp = sm(0.036, 0.118, Math.hypot(x - MA.x, y - MA.y, z - MA.z));      // garde périanale stricte : RIEN ne bouge à moins de 36 mm de la marge
    let w = 0;
    { // 1. ouverture en fuseau du bord interne : int 13 mm → ~22 mm vers le bas, fondu aux deux bouts
      const ty = sm(yF1, 70 / U, y) * (1 - sm(96 / U, yF0, y));               // fuseau plein vers 70-96 mm, fondu COMPLET aux deux bouts (une coupure nette retournait des triangles : vu)
      const tx = 1 - sm(0.016, 0.075, ax);                                      // seulement la paroi interne
      const fz = 0.25 + 0.75 * sm(-0.055, 0.0, z);                             // le pont périnéal, derrière, ne s'ouvre pas (anatomie) — et ses plis ne se retournent plus
      const d = dMax * ty * tx * wp * fz; if (d > 0) { out[0] = x + sg * d; w = Math.max(w, d / dMax); }
    }
    { // 2. vaste médial : goutte interne-avant au-dessus du genou (bombé ~4,5 mm), et 3. léger creux au-dessus (couloir du sartorius)
      const intY = 0.016 + (0.086 - 0.016) * sm(yF1, yGen, y);                  // bord interne approx à cette hauteur (mesuré : 13 → 86 mm)
      const lx = (ax - intY) / 0.06, fz = sm(-0.02, 0.05, z - 0.0);             // bande interne de 60 mm, moitié avant
      if (lx > -0.1 && lx < 1.4) {
        const g = Math.exp(-((y - yVM) * (y - yVM)) / (2 * Math.pow(26 / U, 2))) * Math.exp(-(lx - 0.45) * (lx - 0.45) / (2 * 0.38 * 0.38)) * fz;
        const creux = Math.exp(-((y - (yVM1 + 14 / U)) * (y - (yVM1 + 14 / U))) / (2 * Math.pow(30 / U, 2))) * Math.exp(-(lx - 0.5) * (lx - 0.5) / (2 * 0.45 * 0.45)) * fz;
        const d = (4.5 / U) * g * (y > yVM0 && y < yVM1 ? 1 : sm(yGen, yVM0, y) * (1 - sm(yVM1, yVM1 + 30 / U, y))) - (1.1 / U) * creux;
        if (d !== 0) { out[0] = x - sg * d * 0.8; out[2] = z + Math.abs(d) * (d > 0 ? 0.45 : -0.45); w = Math.max(w, Math.abs(d) / (4.5 / U)); }
      }
    }
    return w;
  };
  const P = m.geometry.attributes.position, n = P.count, idx = m.geometry.index, tri = idx ? idx.count / 3 : n / 3;
  const orig = new Float32Array(n * 3); for (let i = 0; i < n; i++) { orig[3 * i] = P.getX(i); orig[3 * i + 1] = P.getY(i); orig[3 * i + 2] = P.getZ(i); }
  const o3 = [0, 0, 0], W = new Float32Array(n); let maxDep = 0, periBouge = 0; const invOu = [];
  for (let i = 0; i < n; i++) { W[i] = champ(orig[3 * i], orig[3 * i + 1], orig[3 * i + 2], o3);
    const dd = Math.hypot(o3[0] - orig[3 * i], o3[1] - orig[3 * i + 1], o3[2] - orig[3 * i + 2]); if (dd > maxDep) maxDep = dd;
    if (dd > 0 && Math.hypot(orig[3 * i] - MA.x, orig[3 * i + 1] - MA.y, orig[3 * i + 2] - MA.z) < 0.033) periBouge++;
    if (W[i] > 0) P.setXYZ(i, o3[0], o3[1], o3[2]); }
  let inv = 0;
  for (let t = 0; t < tri; t++) { const a = idx ? idx.getX(3 * t) : 3 * t, c = idx ? idx.getX(3 * t + 1) : 3 * t + 1, d = idx ? idx.getX(3 * t + 2) : 3 * t + 2; if (!(W[a] || W[c] || W[d])) continue;
    const nr = (A, g) => { const ux = A(c, 0) - A(a, 0), uy = A(c, 1) - A(a, 1), uz = A(c, 2) - A(a, 2), vx = A(d, 0) - A(a, 0), vy = A(d, 1) - A(a, 1), vz = A(d, 2) - A(a, 2); g[0] = uy * vz - uz * vy; g[1] = uz * vx - ux * vz; g[2] = ux * vy - uy * vx; };
    const g0 = [0, 0, 0], g1 = [0, 0, 0]; nr((i, k) => orig[3 * i + k], g0); nr((i, k) => (k === 0 ? P.getX(i) : k === 1 ? P.getY(i) : P.getZ(i)), g1);
    if (g0[0] * g1[0] + g0[1] * g1[1] + g0[2] * g1[2] < 0) { inv++; if (invOu.length < 12) invOu.push([+(orig[3 * a] * U).toFixed(0), +(orig[3 * a + 1] * U).toFixed(0), +(orig[3 * a + 2] * U).toFixed(0)]); } }
  P.needsUpdate = true; m.geometry.computeBoundingSphere(); try { resculptNormals(m, W); } catch (e) { console.warn('cuisses : normales', e); }
  // les vêtements suivent, chacun dans SON repère compressé (même mécanique contrôlée que pour les fesses)
  const vetements = [], vus = new Set();
  vrm.scene.traverse((o) => { if (!o.isSkinnedMesh || o === m || /^head_|^bordsMeches$/.test(o.name) || vus.has(o.geometry)) return; vus.add(o.geometry);
    const Sg = o.skeleton, mat = (nom) => { const kb = S.bones.findIndex((x) => x.name === nom), kg = Sg.bones.findIndex((x) => x.name === nom); return kb < 0 || kg < 0 ? null : new THREE.Matrix4().copy(S.boneInverses[kb]).invert().multiply(Sg.boneInverses[kg]); };
    const M = mat('Hips'), M2 = mat('Spine') || mat('LeftUpLeg'); if (!M) return;
    if (M2) { let e = 0; for (let q = 0; q < 16; q++) e = Math.max(e, Math.abs(M.elements[q] - M2.elements[q])); if (e > 1e-4) return; }
    const Mi = M.clone().invert(), A = o.geometry.attributes.position, wv = new Float32Array(A.count), v3 = new THREE.Vector3(); let k = 0, hors = false; const nouv = new Float32Array(A.count * 3);
    for (let i = 0; i < A.count; i++) { v3.set(A.getX(i), A.getY(i), A.getZ(i)).applyMatrix4(M); const w = champ(v3.x, v3.y, v3.z, o3); nouv[3 * i] = A.getX(i); nouv[3 * i + 1] = A.getY(i); nouv[3 * i + 2] = A.getZ(i);
      if (w > 0) { v3.set(o3[0], o3[1], o3[2]).applyMatrix4(Mi); nouv[3 * i] = v3.x; nouv[3 * i + 1] = v3.y; nouv[3 * i + 2] = v3.z; wv[i] = w; k++; if (A.normalized && (Math.abs(v3.x) > 0.9995 || Math.abs(v3.y) > 0.9995 || Math.abs(v3.z) > 0.9995)) hors = true; } }
    if (!k) return; const B = hors ? new THREE.BufferAttribute(new Float32Array(A.count * 3), 3) : A;
    for (let i = 0; i < A.count; i++) B.setXYZ(i, nouv[3 * i], nouv[3 * i + 1], nouv[3 * i + 2]); if (hors) o.geometry.setAttribute('position', B);
    B.needsUpdate = true; o.geometry.computeBoundingSphere(); try { resculptNormals(o, wv); } catch (_) {} vetements.push(o.name + ' (' + k + ')'); });
  const mmv = (x) => +(x * U).toFixed(1);
  window.__cuisses = { inv_ou: invOu, deplacement_max_mm: mmv(maxDep), sommets_bouges: W.reduce((a, w) => a + (w > 0), 0), sommets_perianaux_deplaces: periBouge, triangles_retournes: inv, vetements };
  CUISSES.fait = true;
}

const FESSE_BR = { fait: false, mm: 1650 / 1.9788, symY: 255, marge: [0, 163, -92] };
function fesseBresilienneSetup() {
  if (FESSE_BR.fait || window.__noFesseBr) return; let m = null; vrm.scene.traverse((o) => { if (o.isSkinnedMesh && o.name === 'Body_corps') m = o; }); if (!m) return;
  const S = m.skeleton, bI = (re) => S.bones.findIndex((b) => re.test(b.name)), bp = (i) => new THREE.Vector3().setFromMatrixPosition(new THREE.Matrix4().copy(S.boneInverses[i]).invert());
  const iL = bI(/^LeftUpLeg$/), iR = bI(/^RightUpLeg$/), iH = bI(/^Hips$/); if (iL < 0 || iR < 0 || iH < 0) return;
  const jL = bp(iL), jR = bp(iR), hip = bp(iH), U = FESSE_BR.mm, cx = (jL.x + jR.x) / 2, zRef = (jL.z + jR.z) / 2 - 0.010, yRamp = 0.2099 - 0.06, yBot = yRamp - 0.09, yTop = hip.y + 0.17;   // yRamp ≈ pli sous-fessier (tubérosité ischiatique − 50 mm) : la fesse ENTIÈRE monte, l'étirement est pris sous le pli, à l'arrière de la cuisse
  const ySym = FESSE_BR.symY / U, MA = new THREE.Vector3(FESSE_BR.marge[0] / U, FESSE_BR.marge[1] / U, FESSE_BR.marge[2] / U), P = m.geometry.attributes.position, n = P.count;
  const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const idx = m.geometry.index, tri = idx ? idx.count / 3 : n / 3;
  const profil = (A) => {                                                    // surface EXACTE : intersection des triangles avec des plans horizontaux tous les 2 mm (le maillage est trop lâche ici pour se fier aux sommets)
    const pas = 0.0024, y0 = 0.15, k = Math.round((0.42 - y0) / pas), Z = [new Float32Array(k).fill(9), new Float32Array(k).fill(9)], q = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let t = 0; t < tri; t++) { for (let c = 0; c < 3; c++) { const v = idx ? idx.getX(3 * t + c) : 3 * t + c; q[c][0] = A.getX(v); q[c][1] = A.getY(v); q[c][2] = A.getZ(v); }
      if (Math.max(q[0][2], q[1][2], q[2][2]) > zRef - 0.03) continue; const lo = Math.min(q[0][1], q[1][1], q[2][1]), hi = Math.max(q[0][1], q[1][1], q[2][1]);
      for (let j = Math.max(0, Math.ceil((lo - y0) / pas)); j <= Math.min(k - 1, Math.floor((hi - y0) / pas)); j++) { const y = y0 + j * pas;
        for (let a = 0; a < 3; a++) { const B = q[(a + 1) % 3], Aa = q[a]; if ((Aa[1] - y) * (B[1] - y) > 0 || Aa[1] === B[1]) continue; const u = (y - Aa[1]) / (B[1] - Aa[1]), x = Aa[0] + u * (B[0] - Aa[0]) - cx, z = Aa[2] + u * (B[2] - Aa[2]);
          if (Math.abs(x) < 0.04 || Math.abs(x) > 0.16) continue; const c = x > 0 ? 0 : 1; if (z < Z[c][j]) Z[c][j] = z; } } }
    return Z.map((Zc) => { let jb = -1; for (let j = 1; j < k - 1; j++) if (Zc[j] < 9 && (jb < 0 || Zc[j] < Zc[jb])) jb = j; if (jb < 1) return { y: 0, z: 9, Z: Zc, y0, pas };
      const a = Zc[jb - 1], c = Zc[jb + 1], b0 = Zc[jb], den = a - 2 * b0 + c, off = den > 1e-9 ? 0.5 * (a - c) / den : 0;
      return { y: y0 + (jb + Math.max(-1, Math.min(1, off))) * pas, z: b0 - 0.25 * (a - c) * off, Z: Zc, y0, pas }; }); };
  const av = profil(P), ya = (av[0].y + av[1].y) / 2, D = Math.min(0.05, ySym - ya); if (!(D > 0.002)) { FESSE_BR.fait = true; window.__fesseBr = { rien: 'sommet déjà au niveau du pubis', av }; return; }
  const OS = [[[0, 380, -144], 50], [[0, 360, -158], 45], [[0, 322, -174], 36], [[0, 288, -176], 28], [[0, 255, -169], 20], [[0, 236, -160], 14], [[0, 214, -157], 10], [[0, 197, -148], 8], [[0, 186, -132], 6], [[0, 186, -119], 5]].map(([p, r]) => [p.map((v) => v / U), r / U]);   // sacrum puis coccyx (22 : même courbe, rayon de l'os)
  const osDist = (x, y, z) => { let d = 9; for (let i = 0; i + 1 < OS.length; i++) { const [a, ra] = OS[i], [c, rc] = OS[i + 1], ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], L2 = ux * ux + uy * uy + uz * uz;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * ux + (y - a[1]) * uy + (z - a[2]) * uz) / L2)), px = a[0] + t * ux, py = a[1] + t * uy, pz = a[2] + t * uz; d = Math.min(d, Math.hypot(x - px, y - py, z - pz) - (ra + t * (rc - ra))); } return d; };   // distance à la surface de l'os
  const poids = (x, y, z) => { const ax = Math.abs(x - cx); if (z > zRef || y < yBot || y > yTop || ax > 0.21) return 0;
    const wz = sm(0, 0.07, zRef - z), wy = sm(yBot - 0.02, yBot + 0.03, y) * (1 - sm(yTop - 0.10, yTop, y)), wx = 1 - sm(0.15, 0.21, ax);
    const dm = Math.hypot(x - MA.x, y - MA.y, z - MA.z), wp = sm(0.035, 0.132, dm), wo = sm(0.012, 0.07, osDist(x - cx, y, z));   // peau du sillon et du sacrum/coccyx : attachée à l'os, elle ne suit pas la levée (sinon le coccyx ressortait de la peau : vu)
    return wz * wy * wx * wp * wo; };   // le sillon suit les fesses (sinon un pli se forme au bas du sillon) ; seule la région périanale est fixe
  let fPl = 0.5;                                                             // au-dessus du sommet : la fesse est TRANSLATÉE (b = 1) jusqu'à ya + fPl·(yTop − ya), puis la montée s'atténue jusqu'aux lombaires
  const b = (y) => (y < ya ? sm(yBot, yRamp, y) : 1 - sm(ya + fPl * (yTop - ya), yTop, y)), yn = ya + D;
  const champ = (x, y, z, kap, out) => { const w = poids(x, y, z); if (w <= 0) { out[0] = x; out[1] = y; out[2] = z; return 0; } const y2 = y + D * b(y) * w;
    let q = 0; if (kap > 0) { const u = (y2 - yBot) / (yn - yBot); q = u > 0 && u < 1 ? 4 * u * (1 - u) : 0; }
    else if (kap < 0) { const u = (y2 - yn) / (yTop - yn); q = u > 0 && u < 1 ? Math.pow(Math.sin(Math.PI * u), 2) * (1 - u) : 0; }
    out[0] = x; out[1] = y2; out[2] = z + kap * q * w * Math.max(0, zRef - z); return w; };
  const O = [cx, ySym, zRef];
  const volume = (A) => { let v = 0; for (let t = 0; t < tri; t++) { const a = idx ? idx.getX(3 * t) : 3 * t, c = idx ? idx.getX(3 * t + 1) : 3 * t + 1, d = idx ? idx.getX(3 * t + 2) : 3 * t + 2;
    const ax = A[3 * a] - O[0], ay = A[3 * a + 1] - O[1], az = A[3 * a + 2] - O[2], bx = A[3 * c] - O[0], by = A[3 * c + 1] - O[1], bz = A[3 * c + 2] - O[2], cx2 = A[3 * d] - O[0], cy = A[3 * d + 1] - O[1], cz = A[3 * d + 2] - O[2];
    v += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx2) + az * (bx * cy - by * cx2); } return v / 6; };
  const orig = new Float32Array(n * 3); for (let i = 0; i < n; i++) { orig[3 * i] = P.getX(i); orig[3 * i + 1] = P.getY(i); orig[3 * i + 2] = P.getZ(i); }
  const tmp = new Float32Array(n * 3), o3 = [0, 0, 0], W = new Float32Array(n);
  const appliquer = (kap) => { for (let i = 0; i < n; i++) { W[i] = champ(orig[3 * i], orig[3 * i + 1], orig[3 * i + 2], kap, o3); tmp[3 * i] = o3[0]; tmp[3 * i + 1] = o3[1]; tmp[3 * i + 2] = o3[2]; } return volume(tmp); };
  fPl = 0.5; const kap = 0, V0 = volume(orig), Va = appliquer(0), V1 = Va;   // levée pure : la fesse est translatée, sans volume ajouté ni retiré ailleurs (essayé : rendre ailleurs le creux du pli crée une bosse fausse)   // reste éventuel (normalement nul)
  let maxDep = 0, perianal = 0, inv = 0; for (let i = 0; i < n; i++) { const dd = Math.hypot(tmp[3 * i] - orig[3 * i], tmp[3 * i + 1] - orig[3 * i + 1], tmp[3 * i + 2] - orig[3 * i + 2]); if (dd > maxDep) maxDep = dd;
    if (Math.hypot(orig[3 * i] - MA.x, orig[3 * i + 1] - MA.y, orig[3 * i + 2] - MA.z) < 0.035 && dd > 0) perianal++; }
  for (let t = 0; t < tri; t++) { const a = idx ? idx.getX(3 * t) : 3 * t, c = idx ? idx.getX(3 * t + 1) : 3 * t + 1, d = idx ? idx.getX(3 * t + 2) : 3 * t + 2; if (!(W[a] || W[c] || W[d])) continue;
    const nrm = (A) => { const ux = A[3 * c] - A[3 * a], uy = A[3 * c + 1] - A[3 * a + 1], uz = A[3 * c + 2] - A[3 * a + 2], vx = A[3 * d] - A[3 * a], vy = A[3 * d + 1] - A[3 * a + 1], vz = A[3 * d + 2] - A[3 * a + 2]; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; };
    const n0 = nrm(orig), n1 = nrm(tmp); if (n0[0] * n1[0] + n0[1] * n1[1] + n0[2] * n1[2] < 0) inv++; }
  for (let i = 0; i < n; i++) if (W[i] > 0) P.setXYZ(i, tmp[3 * i], tmp[3 * i + 1], tmp[3 * i + 2]);
  P.needsUpdate = true; m.geometry.computeBoundingSphere(); try { resculptNormals(m, W); } catch (e) { console.warn('fesses : normales', e); }
  const ap = profil(P), vetements = []; const vus = new Set();
  const ignores = [];
  vrm.scene.traverse((o) => { if (!o.isSkinnedMesh || o === m || /^head_|^bordsMeches$/.test(o.name) || vus.has(o.geometry)) return; vus.add(o.geometry);
    // chaque vêtement a SON repère compressé (coordonnées ramenées à ±1 sur sa propre boîte, l'échelle étant dans les matrices de son squelette) :
    // passage exact vers le repère du corps par un os commun, M = (Binv corps)⁻¹ · Binv vêtement ; contrôlé sur un second os
    const Sg = o.skeleton, mat = (nom) => { const kb = S.bones.findIndex((x) => x.name === nom), kg = Sg.bones.findIndex((x) => x.name === nom); return kb < 0 || kg < 0 ? null : new THREE.Matrix4().copy(S.boneInverses[kb]).invert().multiply(Sg.boneInverses[kg]); };
    const M = mat('Hips'), M2 = mat('Spine') || mat('LeftUpLeg'); if (!M) { ignores.push(o.name + ' (pas d’os commun)'); return; }
    if (M2) { let e = 0; for (let q = 0; q < 16; q++) e = Math.max(e, Math.abs(M.elements[q] - M2.elements[q])); if (e > 1e-4) { ignores.push(o.name + ' (repère incohérent ' + e.toExponential(1) + ')'); return; } }
    const Mi = M.clone().invert(), A = o.geometry.attributes.position, wv = new Float32Array(A.count), nouv = new Float32Array(A.count * 3), v3 = new THREE.Vector3(); let k = 0, hors = false;
    for (let i = 0; i < A.count; i++) { v3.set(A.getX(i), A.getY(i), A.getZ(i)).applyMatrix4(M); const w = champ(v3.x, v3.y, v3.z, kap, o3); nouv[3 * i] = A.getX(i); nouv[3 * i + 1] = A.getY(i); nouv[3 * i + 2] = A.getZ(i);
      if (w > 0) { v3.set(o3[0], o3[1], o3[2]).applyMatrix4(Mi); nouv[3 * i] = v3.x; nouv[3 * i + 1] = v3.y; nouv[3 * i + 2] = v3.z; wv[i] = w; k++; if (A.normalized && (Math.abs(v3.x) > 0.9995 || Math.abs(v3.y) > 0.9995 || Math.abs(v3.z) > 0.9995)) hors = true; } }
    if (!k) return; const B = hors ? new THREE.BufferAttribute(new Float32Array(A.count * 3), 3) : A;   // hors de ±1 : passage sans perte en Float32 (mêmes valeurs)
    for (let i = 0; i < A.count; i++) B.setXYZ(i, nouv[3 * i], nouv[3 * i + 1], nouv[3 * i + 2]); if (hors) o.geometry.setAttribute('position', B);
    B.needsUpdate = true; o.geometry.computeBoundingSphere(); try { resculptNormals(o, wv); } catch (_) {} vetements.push(o.name + ' (' + k + (hors ? ', Float32' : '') + ')'); });
  const largeur = (A, y) => { let lo = 9, hi = -9; for (let t = 0; t < tri; t++) { const v = [0, 1, 2].map((c) => (idx ? idx.getX(3 * t + c) : 3 * t + c)); for (let a = 0; a < 3; a++) { const p0 = v[a], p1 = v[(a + 1) % 3], y0 = A.getY(p0), y1 = A.getY(p1); if ((y0 - y) * (y1 - y) > 0 || y0 === y1) continue; const u = (y - y0) / (y1 - y0), z = A.getZ(p0) + u * (A.getZ(p1) - A.getZ(p0)); if (z > zRef - 0.05) continue; const x = A.getX(p0) + u * (A.getX(p1) - A.getX(p0)); lo = Math.min(lo, x); hi = Math.max(hi, x); } } return hi - lo; };
  const larAv = (() => { const T = new THREE.BufferAttribute(orig, 3); return largeur(T, ya); })(), larAp = largeur(P, yn);
  const mmv = (x) => +(x * U).toFixed(1), cm3 = (v) => +(v * U * U * U / 1000).toFixed(1);
  window.__fesseBr = { profil_avant: av.map((a) => Array.from(a.Z).map((z) => mmv(z))), profil_apres: ap.map((a) => Array.from(a.Z).map((z) => mmv(z))), profil_y0_mm: mmv(av[0].y0), profil_pas_mm: mmv(av[0].pas), ecart_volume_sans_compensation_cm3: cm3(Va - V0), unite_mm: +U.toFixed(1), symphyse_mm: FESSE_BR.symY, sommet_avant_mm: av.map((a) => mmv(a.y)), sommet_apres_mm: ap.map((a) => mmv(a.y)), montee_mm: mmv(D),
    projection_avant_mm: av.map((a) => mmv(zRef - a.z)), projection_apres_mm: ap.map((a) => mmv(zRef - a.z)), largeur_au_sommet_avant_mm: mmv(larAv), largeur_au_sommet_apres_mm: mmv(larAp), kappa: kap, plateau_translation: fPl, volume_avant_cm3: cm3(V0), ecart_volume_cm3: cm3(V1 - V0), ecart_volume_pourcent: +((V1 - V0) / V0 * 100).toFixed(4),
    deplacement_max_mm: mmv(maxDep), sommets_perianaux_deplaces: perianal, triangles_retournes: inv, sommets_bouges: W.reduce((a, w) => a + (w > 0), 0), vetements, vetements_ignores: ignores };
  FESSE_BR.fait = true;
}
/* Plan du milieu du sillon, recalculé à CHAQUE image depuis l'os du bassin (contact des deux parois, 04 ; ouverture, 19c).
   Installé à chaque lancement, HORS de la chaîne mise en cache : rejouée depuis le cache (04b), l'étape « sillon » restaure ses données
   mais ne réinstallait pas ce calcul → plan figé à « désactivé » (w = 99), contact coupé dès le 2e lancement (mesuré). Le décalage du vrai milieu
   (LIS.oMid, mesuré par cleftSetup) fait partie des données mémorisées. */
function sillonPlanSetup() {
  let m = null; vrm.scene.traverse((o) => { if (o.isSkinnedMesh && o.name === 'Body_corps' && o.geometry.attributes.aPack) m = o; });
  if (!m || !bones.hips || m.userData.__planMid) return false;
  m.userData.__planMid = true;
  const hp = bones.hips, inv = new THREE.Matrix4(), q = new THREE.Quaternion(), p0 = new THREE.Vector3(), n0 = new THREE.Vector3(), avant = m.onBeforeRender;
  m.onBeforeRender = function (...a) { try { avant.apply(this, a); } catch (_) {}
    try { const oC = (LIS.oMid && LIS.oMid.decalage) || 0; hp.getWorldPosition(p0); hp.getWorldQuaternion(q); n0.set(1, 0, 0).applyQuaternion(q); inv.copy(m.matrixWorld).invert(); p0.applyMatrix4(inv); n0.transformDirection(inv); LIS.uMid.value.set(n0.x, n0.y, n0.z, n0.dot(p0) + (window.__nooMid ? 0 : oC)); } catch (_) {} };
  return true;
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
    // Contact au milieu : faces internes des fesses (côté = signe de x au repos, poids fondu sur les bords) ; à chaque image, plan du milieu
    // du bassin (os du bassin) ramené dans le repère du maillage. Une fesse qui passerait de l'autre côté s'arrête contre ce plan.
    { const Cn = new Float32Array(P.count);
      for (let i = 0; i < P.count; i++) { m.getVertexPosition(i, V); V.applyMatrix4(m.matrixWorld).sub(H); const lat = Math.abs(V.dot(side)), back = -V.dot(f), y = V.y;
        Cn[i] = Math.sign(P.getX(i) || 1) * (1 - sm(0.035, 0.065, lat)) * sm(-0.02, 0.02, back) * sm(-0.30, -0.20, y) * (1 - sm(0.02, 0.08, y)); }
      packSet(m.geometry, 3, Cn);
      const hp = bones.hips, inv = new THREE.Matrix4(), q = new THREE.Quaternion(), p0 = new THREE.Vector3(), n0 = new THREE.Vector3();
      // Le plan passe par le VRAI milieu du corps : l'os du bassin est décalé de quelques mm (mesuré : la paroi gauche « traversait » de 5 à 15 mm debout,
      // la droite jamais → le contact aplatissait sans cesse la paroi gauche). Décalage moyen des sommets de la ligne médiane (x de repos ≈ 0), mesuré une fois.
      let oC = 0;
      try { m.updateMatrixWorld(true); hp.getWorldPosition(p0); hp.getWorldQuaternion(q); n0.set(1, 0, 0).applyQuaternion(q); inv.copy(m.matrixWorld).invert(); p0.applyMatrix4(inv); n0.transformDirection(inv);
        let sm_ = 0, nm_ = 0; const L = new THREE.Vector3(), Wv = new THREE.Vector3();
        for (let i = 0; i < P.count; i++) if (Math.abs(P.getX(i)) < 0.0015 && P.getZ(i) < -0.08 && P.getY(i) > 0.05 && P.getY(i) < 0.45) { m.getVertexPosition(i, Wv); L.copy(Wv); sm_ += n0.dot(L) - n0.dot(p0); nm_++; }
        if (nm_ > 5) oC = sm_ / nm_; LIS.oMid = { decalage: +oC.toFixed(5), n: nm_ }; } catch (_) {}
      // le calcul du plan à chaque image n'est PAS installé ici : cette étape est rejouée depuis le cache du corps (04b), qui ne restaure que des données ; voir sillonPlanSetup()
    }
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
const ZCC = { value: new THREE.Vector2(window.__zccF ?? 0.4, window.__zccV ?? 1.0) };   // film gras par zone : x = fesses (plus mates), y = tête (le visage garde son réglage)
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
    if (o.geometry.attributes.position.count === 62437 && !window.__norelief) { PEAU_R.uRelief.value = window.__relief ?? 0.9; try { o.updateWorldMatrix(true, false); PEAU_R.uRk.value = o.getWorldScale(new THREE.Vector3()).y; } catch (_) {} }   // corps d'origine d'Aiko : relief anatomique (repères relevés sur CE maillage)
    if (o.geometry.attributes.position.count === 62437 && typeof MORPHO !== 'undefined') { try { MORPHO.mesh = o; if (!o.geometry.attributes.aMorph) o.geometry.setAttribute('aMorph', new THREE.BufferAttribute(new Float32Array(62437).fill(1), 1)); MORPHO.on = true; } catch (_) {} }   // morphodynamique (19c) : corps d'origine seulement
    else if (!o.geometry.attributes.aMorph) o.geometry.setAttribute('aMorph', new THREE.BufferAttribute(new Float32Array(o.geometry.attributes.position.count), 1));   // autres maillages de peau (même matériau) : jamais déformés
    if (made.has(old)) { o.material = made.get(old); return; }
    const m = new THREE.MeshPhysicalMaterial({
      name: 'Peau', map: old.map, color: old.color.clone().multiply(new THREE.Color(SKIN_TONE)), roughness: window.__rough ?? 0.54, metalness: 0,
      normalMap: poreTex, normalScale: new THREE.Vector2(window.__pore ?? 0.32, window.__pore ?? 0.32), roughnessMap: window.__noRoughMap ? null : roughTex,
      sheen: window.__sheen ?? 0.15, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xffffff), specularIntensity: window.__spec ?? 0.6,
      clearcoat: window.__cc ?? 0.12, clearcoatRoughness: window.__ccr ?? 0.34,
      clearcoatNormalMap: (window.__ccn ?? 0.6) > 0 ? poreTex : null, clearcoatNormalScale: new THREE.Vector2(window.__ccn ?? 0.6, window.__ccn ?? 0.6),   // ce film est cassé par les pores, comme sur une vraie peau                 // film hydraté (sébum, crème) : reflets doux et larges comme sur la référence d'Aiko, pas plastique
      envMapIntensity: window.__envSkin ?? 0.68, side: old.side,   // moins de lumière d'ambiance uniforme : la forme se lit par la lumière principale (avant 0,75 : corps aplati, épaules surexposées)
    });
    m.userData.skin = true;
    m.onBeforeCompile = (sh) => { sh.uniforms.uMkA = MARQ_U.A; sh.uniforms.uMkB = MARQ_U.B; sh.uniforms.uMkN = MARQ_U.N; sh.vertexShader = MARQ_VERT + 'varying vec3 vMk;\n' + sh.vertexShader; sh.fragmentShader = MARQ_GLSL + sh.fragmentShader.replace('#include <lights_fragment_begin>', MARQ_APPLY + '#include <lights_fragment_begin>'); sh.fragmentShader = sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', SKIN_WRAP); sh.fragmentShader = sh.fragmentShader; sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>', '#ifdef USE_CLEARCOAT\n { float zf_ = smoothstep(-0.08, -0.14, vRest.z) * smoothstep(-0.18, -0.10, vRest.y) * (1.0 - smoothstep(0.10, 0.17, vRest.y)); material.roughness = min(1.0, material.roughness * (1.0 + 0.2 * zf_)); }\n material.clearcoat *= 1.0 - 0.75 * nipZ_; material.clearcoat *= 1.0 - 0.85 * fesZ_; material.clearcoat *= 1.0 - clamp(vCleft, 0.0, 1.0) * FESR; material.specularColor *= 1.0 - 0.6 * clamp(vCleft, 0.0, 1.0) * FESR; material.specularColor *= 1.0 - 0.40 * fesZ_;\n { float wt_ = clamp(max(vWet, vCar * 0.8), 0.0, 1.0) * WET; material.clearcoat = max(material.clearcoat, 0.9 * wt_); material.clearcoatRoughness = mix(material.clearcoatRoughness, 0.035, wt_); }\n material.clearcoat *= mix(1.0, ZCC.x, smoothstep(-0.08, -0.14, vRest.z) * smoothstep(-0.18, -0.10, vRest.y) * (1.0 - smoothstep(0.10, 0.17, vRest.y))) * mix(1.0, ZCC.y, smoothstep(0.64, 0.70, vRest.y));\n #endif\n#include <lights_fragment_begin>'); sh.uniforms.ZCC = ZCC;
      sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>', 'fesW_ = uFesWrap * smoothstep( -0.03, -0.10, vRest.z ) * ( 1.0 - smoothstep( 0.17, 0.30, abs( vRest.x ) ) ) * smoothstep( -0.10, 0.06, vRest.y ) * ( 1.0 - smoothstep( 0.44, 0.56, vRest.y ) );\n{ float zc_ = ( 1.0 - smoothstep( 0.07, 0.10, abs( vRest.x ) ) ) * ( 1.0 - smoothstep( 0.30, 0.34, vRest.y ) ) * step( 0.12, vRest.y ); if ( length( vNg ) > 0.5 ) { vec3 vd_ = normalize( vViewPosition ), ng_ = normalize( vNg ) * faceDirection, r_ = reflect( -vd_, normal ); hz_ = saturate( 1.0 + uHzK * dot( r_, ng_ ) ); hz_ = mix( 1.0, hz_ * hz_, zc_ ); float dn_ = dot( ng_, normalize( ( viewMatrix * vec4( 0.0, -1.0, 0.0, 0.0 ) ).xyz ) ); hz_ *= mix( 1.0, uSoK, zc_ * smoothstep( 0.15, 0.65, dn_ ) ); ngG_ = ng_; zcG_ = zc_; } if ( zc_ > 0.0 ) { vec3 dnx_ = dFdx( normal ), dny_ = dFdy( normal ); float va_ = dot( dnx_, dnx_ ) + dot( dny_, dny_ ); float a2_ = material.roughness * material.roughness + zc_ * min( uSaaK * va_, 0.6 ); material.roughness = min( sqrt( a2_ ), 1.0 ); } }\n#include <lights_fragment_begin>');   // zc_ : limité à l'entrejambe et la vulve (bande du milieu, sous le bassin)
      // Ombres portées sur la peau : adoucies (la peau diffuse la lumière, une ombre n'y est jamais noire ni découpée)
      { const lf = THREE.ShaderChunk.lights_fragment_begin, re = /getShadow\( directionalShadowMap\[ i \][^;]*?vDirectionalShadowCoord\[ i \] \)/;
        if (re.test(lf)) { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>', lf.replace(re, (x) => { const tap = (ox, oy) => x.replace('vDirectionalShadowCoord[ i ] )', '( vDirectionalShadowCoord[ i ] + vec4( ' + ox + ' * uShB, ' + oy + ' * uShB, 0.0, 0.0 ) ) )');   // 5 lectures décalées : bord d'ombre fondu au lieu de crénelé
          return 'mix( 1.0, ( ' + x + ' + ' + tap('1.0', '0.6') + ' + ' + tap('-0.6', '1.0') + ' + ' + tap('-1.0', '-0.6') + ' + ' + tap('0.6', '-1.0') + ' ) * 0.2, uShK * ( 1.0 - smoothstep( 0.3, 0.58, vMons.z ) ) )'; })); window.__shK = 1;
          sh.fragmentShader = sh.fragmentShader.replace(/directLight\.color \*= (\( directLight\.visible && receiveShadow \) \? mix\( 1\.0,[\s\S]*?vDirectionalShadowCoord[\s\S]*?: 1\.0);/g, (x, e) => 'directLight.color *= skinShadow( ' + e + ' );');
          sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'vec3 skinShadow( float s ) { s = mix( s, 1.0, uFesOmb * smoothstep( -0.03, -0.10, vRest.z ) * ( 1.0 - smoothstep( 0.17, 0.30, abs( vRest.x ) ) ) * smoothstep( -0.10, 0.06, vRest.y ) * ( 1.0 - smoothstep( 0.44, 0.56, vRest.y ) ) );   // fesses : aucune ombre portée (demande d\'Aman)\n  return uSSS > 0.5 ? vec3( pow( s, 0.6 ), pow( s, 1.0 ), pow( s, 1.12 ) ) : vec3( s ); }   // pénombre : la lumière rouge passe sous le bord de l\'ombre (Penner)\nvoid main() {'); } }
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

/* Préparation du corps découpée en étapes (mesuré : ~3 s de calcul d'un seul bloc sur ordinateur, ~10-13 s de page figée sur téléphone).
   Entre deux étapes, le navigateur reprend la main : on peut écrire, lire, l'entendre. La boucle d'animation attend que le corps soit
   prêt (CORPS.prep) : rien ne bouge ni ne s'affiche sur un corps à moitié préparé, comme avant. Même ordre, mêmes calculs. */
const CORPS = { prep: false, etapes: [], t: 0, total: 0 };
const _corpsPause = () => new Promise((r) => { if (window.scheduler && typeof window.scheduler.yield === 'function') window.scheduler.yield().then(r, r); else setTimeout(r, 0); });
async function corpsEtape(nom, f) {
  const t = performance.now();
  try { return await f(); } finally { CORPS.etapes.push([nom, Math.round(performance.now() - t)]); try { loaderMsg.textContent = 'Préparation de son corps…'; } catch (_) {} await _corpsPause(); }
}
/* Ce qui déplace Aiko dans le monde (placement dans le hall quand la villa arrive…) attend la fin de la préparation de son corps :
   certaines étapes (sillon, plan du milieu) lisent des positions dans le monde ; un déplacement au milieu les fausserait.
   Mesuré : la villa la plaçait à 1,2 m pendant la préparation dès qu'elle tardait un peu (téléphone lent) → sillon calculé décalé. */
function apresCorps(f) { if (!CORPS.prep) { f(); return; } (CORPS.apres = CORPS.apres || []).push(f); }
function onLoaded(gltf, label, isDemo) {
  CORPS.prep = true; CORPS.etapes = []; CORPS.t = performance.now();
  onLoadedCorps(gltf, label, isDemo).catch((e) => { console.error(e); loaderFail('La préparation de son corps a échoué. Réessaie.'); })
    .finally(() => { CORPS.prep = false; CORPS.total = Math.round(performance.now() - CORPS.t); const l = CORPS.apres || []; CORPS.apres = []; for (const f of l) { try { f(); } catch (e) { console.warn('après le corps', e); } } });
}
async function onLoadedCorps(gltf, label, isDemo) {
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
  await _corpsPause();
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
  await _corpsPause();
  try { body.bodyPts = bodyPoints(); } catch (e) { body.bodyPts = null; console.warn('corps', e); }
  await _corpsPause();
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

  CORPS.etapes.push(['modèle, squelette et repères', Math.round(performance.now() - CORPS.t)]); await _corpsPause();
  await corpsEtape('peau', () => { applyShape(); setRealistic(!!vrm.isGlb); applyTint(); });
  await corpsEtape('vêtements', () => { if (wrSetup(vrm.scene)) $('#row-tint').hidden = true; });
  await corpsEtape('correctifs', () => { try { correctivesSetup(); } catch (_) {} try { romSetup(vrm.scene); } catch (_) {} });
  // étapes lourdes : rejouées d'un bloc depuis le cache du corps calculé quand rien n'a changé (04b), calculées sinon
  CORPS.cache = await corpsChaine([
    ['pubis', () => monsSetup()],
    ['poitrine', () => areolaSetup()],
    ['fesses', () => { try { fesseBresilienneSetup(); } catch (e) { console.warn('fesses', e); } }],
    ['cuisses', () => { try { cuissesSetup(); } catch (e) { console.warn('cuisses', e); } }],
    ['ventre', () => { try { ventreSetup(); } catch (e) { console.warn('ventre', e); } }],
    ['sillon', () => cleftSetup()],
  ], _corpsPause);
  await corpsEtape('plan du milieu', () => { try { sillonPlanSetup(); } catch (e) { console.warn('plan du milieu', e); } });   // à chaque lancement, cache ou pas
  await corpsEtape('cuir chevelu et sourcils', () => { scalpSetup(); browSetup(); });
  await corpsEtape('formes du fessier', () => { try { if (typeof gluteLisser === 'function' && typeof MORPHO !== 'undefined' && MORPHO.mesh) gluteLisser(MORPHO.mesh); } catch (e) { console.warn('lissage forme fessier', e); } });   // formes « écartées / serrées » adoucies + correctif de pose (14)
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
  { const t = performance.now();   // shaders compilés en parallèle AVANT la première image (KHR_parallel_shader_compile) : plus de gel quand elle apparaît
    try { if (renderer.compileAsync) await Promise.race([renderer.compileAsync(scene, camera), new Promise((r) => setTimeout(r, 8000))]); } catch (e) { console.warn('shaders', e); }
    CORPS.etapes.push(['shaders', Math.round(performance.now() - t)]); }
  { const t = performance.now();   // la peau 4K AVANT qu'elle apparaisse : avant, elle se montrait avec la peau 2K (plus hâlée) puis devenait claire quelques secondes après (vu par Aman, 4 déc.)
    try { if (typeof peau4kPossible === 'function' && peau4kPossible() && PEAU4K.etat === 'attente') { peau4kCharger(); await new Promise((r) => { const t0 = Date.now(), f = () => (PEAU4K.etat !== 'charge' || Date.now() - t0 > 9000) ? r() : setTimeout(f, 100); f(); }); } } catch (_) {}
    CORPS.etapes.push(['peau 4K', Math.round(performance.now() - t)]); }
  try { if (typeof reliefDemarrage === 'function') reliefDemarrage(); } catch (_) {}   // relief forcé « on » : chargé tout de suite ; en « auto », il attend que l'affichage soit mesuré fluide (reliefSiFluide, 15)
  loaderEl.classList.add('hidden');
  setStatus();
  if (!greeted) {
    greeted = true;
    if (!cap.sample) addLog('ai', 'Je suis là.');
  }
  if (modelLoaded) modelLoaded();
  try { if (navigator.serviceWorker) navigator.serviceWorker.ready.then((r) => { if (r.active) r.active.postMessage({ aiko: 'precache' }); }); } catch (_) {}   // le corps est chargé : le service worker le garde (sans le retélécharger)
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
      const b64 = (await res.json()).b64; let bytes;
      if (typeof Uint8Array.fromBase64 === 'function') bytes = Uint8Array.fromBase64(b64);   // décodeur natif du navigateur : bien plus rapide que la boucle
      else { const bin = atob(b64); bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i); }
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
