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
function cyHairShader(m, flow) {
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    if (prev) try { prev.call(m, sh, r); } catch (_) {}
    sh.uniforms.uFlow = { value: flow }; sh.uniforms.uKK = CY_KK;
    sh.fragmentShader = 'uniform sampler2D uFlow; uniform vec4 uKK;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `
  #ifdef USE_MAP
  {
    vec4 fl_ = texture2D(uFlow, vMapUv); float th_ = atan(fl_.g * 2.0 - 1.0, fl_.r * 2.0 - 1.0) * 0.5; vec2 dir_ = vec2(cos(th_), sin(th_));
    vec3 q0_ = dFdx(-vViewPosition), q1_ = dFdy(-vViewPosition); vec2 st0_ = dFdx(vMapUv), st1_ = dFdy(vMapUv);
    vec3 N_ = normal, q1p_ = cross(q1_, N_), q0p_ = cross(N_, q0_);
    vec3 Tu_ = q1p_ * st0_.x + q0p_ * st1_.x, Tv_ = q1p_ * st0_.y + q0p_ * st1_.y;
    vec3 T_ = Tu_ * dir_.x + Tv_ * dir_.y; float lt_ = length(T_);
    if (lt_ > 1e-8) {
      T_ /= lt_; vec3 V_ = normalize(-vViewPosition), add_ = vec3(0.0);
      #if NUM_DIR_LIGHTS > 0
      for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
        vec3 L_ = directionalLights[i].direction, H_ = normalize(L_ + V_);
        vec3 T1_ = normalize(T_ + uKK.z * N_), T2_ = normalize(T_ + uKK.w * N_);
        float d1_ = dot(T1_, H_), d2_ = dot(T2_, H_);
        float s1_ = pow(sqrt(max(0.0, 1.0 - d1_ * d1_)), 160.0) * uKK.x, s2_ = pow(sqrt(max(0.0, 1.0 - d2_ * d2_)), 36.0) * uKK.y;
        add_ += directionalLights[i].color * smoothstep(-0.1, 0.5, dot(N_, L_)) * (s1_ * vec3(1.0) + s2_ * diffuseColor.rgb * 2.2);
      }
      #endif
      outgoingLight += add_ * fl_.b * fl_.b * smoothstep(0.02, 0.25, dot(diffuseColor.rgb, vec3(0.333)) * 4.0);   // seulement où les mèches sont nettes (orientation fiable) et sur la fibre, pas dans les trous
    }
  }
  #endif
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'aiko-cheveux-kk';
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
    const C0 = [34, 22, 15], CC = [66, 44, 29], CM = [50, 32, 21], CL = [18, 12, 9];   // près de la pupille, collerette, iris, cercle limbique (sRGB) — brun foncé des photos (essai : 2× plus clair paraissait ambre)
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
      m.userData.irisRef = true; o.material = m; QCY.yeux++;
    } catch (err) { console.warn('[Aiko] yeux', err); }
  }
  QCY.ms = Math.round(performance.now() - t0);
}
