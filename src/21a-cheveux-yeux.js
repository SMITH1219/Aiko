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
    for (const [u, v] of [[0.707, 0.289], [0.289, 0.707]]) {   // les deux iris de la texture (mêmes centres que les couleurs du visage)
      const cx = u * W, cy = v * W, R = 0.118 * W;
      for (let y = Math.floor(cy - R); y <= cy + R; y++) for (let x = Math.floor(cx - R); x <= cx + R; x++) {
        const dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy) / R; if (r > 1 || r < 0.3) continue;
        const a = Math.atan2(dy, dx), k = (Math.floor(a / (2 * Math.PI) * 90) + 90) % 90;
        const fib = 0.5 + 0.5 * Math.sin(a * 90 + 3 * h(k) + r * 4) * (0.6 + 0.4 * h(k + 7));                      // fibres radiales (stroma)
        const crypt = Math.max(0, h(k * 3 + Math.floor(r * 6)) - 0.82) * 4 * (r > 0.45 && r < 0.85 ? 1 : 0);         // cryptes sombres
        const coll = Math.exp(-Math.pow((r - 0.48) / 0.05, 2));                                                         // collerette plus claire
        const limb = Math.max(0, (r - 0.86) / 0.14);                                                                    // cercle limbique sombre
        const f = (0.78 + 0.42 * fib + 0.25 * coll - 0.45 * crypt) * (1 - 0.55 * limb), e = Math.min(1, (r - 0.3) / 0.05) * Math.min(1, (1 - r) / 0.03 + 0.4);
        const i = (y * W + x) * 4; for (let c = 0; c < 3; c++) p[i + c] = Math.max(0, Math.min(255, p[i + c] * (1 + (f - 1) * e)));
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
        roughness: 0.32, metalness: 0, clearcoat: 1.0, clearcoatRoughness: 0.035, specularIntensity: 0.7, envMapIntensity: 1.0 });
      m.userData.irisRef = true; o.material = m; QCY.yeux++;
    } catch (err) { console.warn('[Aiko] yeux', err); }
  }
  QCY.ms = Math.round(performance.now() - t0);
}
