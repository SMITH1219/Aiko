/* ══ RELIEF : occlusion ambiante GTAO (« Ground Truth Ambient Occlusion », pass officielle de three.js r160) ══
   Assombrit doucement, à chaque image et dans toutes les poses, les endroits où la lumière ambiante n'entre pas : pli sous les seins,
   sillon et pli des fesses, aisselles, creux du genou, entre les doigts, contact du corps avec un meuble.
   - La profondeur vient du rendu principal lui-même (pas d'un second rendu de la scène) : les creux du toucher, la chair qui bouge et les
     cheveux sont donc pris tels qu'on les voit ; les normales sont reconstruites depuis la profondeur.
   - Réglage : « relief auto / on / off » dans le chat (aiko.relief). Auto = actif seulement une fois l'affichage mesuré fluide, sauf GPU modeste (peau allégée) ; si l'affichage
     rame deux fois de suite, le relief se coupe AVANT qu'on baisse la netteté.
   - Si quoi que ce soit échoue (chargement, compilation), on revient au rendu direct d'avant, sans rien casser. */
const RELIEF = { mode: 'off', etat: 'non', actif: false, comp: null, gtao: null, lentT: 0, echec: '', coupe: '', ech: 1 };   // OFF par défaut (4 déc. soir) : en auto il s'allumait/s'éteignait tout seul et faisait passer la peau de bronzée (ombres chaudes) à pâle. On garde l'aspect stable d'avant ; « relief on » pour l'essayer.
try { const v = localStorage.getItem('aiko.relief'); if (v === 'on' || v === 'off' || v === 'auto') RELIEF.mode = v; } catch (_) {}
const RELIEF_P = { radius: 0.14, distanceExponent: 1.2, thickness: 0.6, scale: 1.1, samples: 16, intensite: 0.8, lissage: 10, teinte: [0.8, 1.0, 1.12] };   // teinte adoucie (4 déc. soir) : l'ancienne [0.5,0.95,1.2] bronzait trop toute ombre ; chaleur légère, ni orange ni cendré
// teinte : l'ombre d'un pli de peau n'est pas grise mais chaude (la lumière qui traverse la chair ressort rouge) : le rouge s'assombrit moins que le
// vert et le bleu. Essai en gris neutre (4 déc.) : entre les seins et dans le sillon, la peau devenait cendrée → rejeté.
function reliefVoulu() { if (RELIEF.mode === 'off') return false; if (!renderer.capabilities.isWebGL2) return false; if (RELIEF.mode === 'on') return true; return !PEAU_LEGERE && !RELIEF.coupe; }
function reliefTaille() { if (!RELIEF.comp) return; const w = stage.clientWidth || 1, h = stage.clientHeight || 1; RELIEF.comp.setPixelRatio(renderer.getPixelRatio()); RELIEF.comp.setSize(w, h); }
async function reliefCharger() {
  if (RELIEF.etat === 'charge' || RELIEF.etat === 'ok' || RELIEF.etat === 'echec') return;
  RELIEF.etat = 'charge';
  try {
    globalThis.__AIKO_THREE = THREE;
    const M = await import('./lib/fx/aiko-ao.js');
    const sz = renderer.getDrawingBufferSize(new THREE.Vector2());
    // L'image passe par un tampon intermédiaire. Pour qu'elle soit EXACTEMENT celle du rendu direct (mêmes couleurs, ciel et vitres non
    // tone-mappés, rendu ACES / neutre / AgX choisi), le tampon est déclaré « comme l'écran » : three.js r160 applique alors le tone mapping
    // et l'encodage sRGB dans chaque matériau, comme sans relief (drapeau isXRRenderTarget, seul moyen prévu par three.js pour cela).
    const comme = (t) => { t.isXRRenderTarget = true; t.texture.colorSpace = THREE.SRGBColorSpace; t.texture.internalFormat = 'RGBA8'; return t; };   // RGBA8 imposé : même format pour le tampon lissé (MSAA) et sa texture, sinon la copie de l'un vers l'autre échoue
    const rt = comme(new THREE.WebGLRenderTarget(sz.x, sz.y, { type: THREE.UnsignedByteType, samples: 4, depthTexture: new THREE.DepthTexture(sz.x, sz.y, THREE.FloatType) }));   // profondeur 32 bits : normales reconstruites propres, sans marches
    const comp = new M.EffectComposer(renderer, rt); comme(comp.renderTarget2);
    comp.addPass(new M.RenderPass(scene, camera));
    const gtao = new M.GTAOPass(scene, camera, 4, 4);
    // GTAOPass r160 plante si on lui donne une profondeur extérieure (il lit son propre tampon de normales, défaut corrigé dans les versions suivantes) :
    // on le construit normalement, on libère son tampon de normales (jamais rendu ici) et on branche la profondeur du rendu principal à la main.
    const profondeur = (dt) => { gtao.depthTexture = dt; gtao.normalTexture = undefined; gtao._renderGBuffer = false;
      for (const m of [gtao.gtaoMaterial, gtao.pdMaterial]) { if (m.defines.NORMAL_VECTOR_TYPE !== 0 || m.defines.DEPTH_SWIZZLING !== 'x') { m.defines.NORMAL_VECTOR_TYPE = 0; m.defines.DEPTH_SWIZZLING = 'x'; m.needsUpdate = true; } m.uniforms.tNormal.value = null; m.uniforms.tDepth.value = dt; }
      gtao.depthRenderMaterial.uniforms.tDepth.value = dt; };
    try { gtao.normalRenderTarget.dispose(); } catch (_) {} gtao.normalRenderTarget = { setSize() {}, dispose() {}, texture: null, depthTexture: null };
    profondeur(rt.depthTexture);
    RELIEF.ech = 1;   // pleine résolution partout : à demi-résolution (essai du 4 déc.), le bord des cuisses et du sillon prenait une frange sombre en escalier → rejeté
    { const s0 = gtao.setSize.bind(gtao); gtao.setSize = (w, h) => s0(Math.max(2, Math.round(w * RELIEF.ech)), Math.max(2, Math.round(h * RELIEF.ech))); }
    { const r0 = gtao.render.bind(gtao); gtao.render = (r, wb, rb, dt, mk) => { if (rb.depthTexture && rb.depthTexture !== gtao.depthTexture) profondeur(rb.depthTexture); const u = gtao.blendMaterial.uniforms; u.tDepth.value = gtao.depthTexture; u.px.value.set(1 / rb.width, 1 / rb.height); u.cn.value = camera.near; u.cf.value = camera.far; return r0(r, wb, rb, dt, mk); }; }   // la profondeur de l'image qu'on vient de rendre
    gtao.updateGtaoMaterial({ radius: RELIEF_P.radius, distanceExponent: RELIEF_P.distanceExponent, thickness: RELIEF_P.thickness, scale: RELIEF_P.scale, samples: RELIEF_P.samples, screenSpaceRadius: false });
    gtao.updatePdMaterial({ radius: RELIEF_P.lissage, rings: 2, samples: 16 });
    gtao.blendIntensity = RELIEF_P.intensite;
    { const m = gtao.blendMaterial, t = RELIEF_P.teinte;                                          // mélange teinté (voir RELIEF_P.teinte) à la place du gris d'origine
      // + bords : sur le contour d'un membre devant un fond lointain, l'occlusion calculée par pixel dessinait un liseré sombre en escalier
      //   (vu en gros plan, 4 déc.) alors que la couleur, elle, est lissée. Là où la profondeur saute, le pixel reprend l'ombre de ses voisins de la même surface.
      m.uniforms.tDepth = { value: rt.depthTexture }; m.uniforms.px = { value: new THREE.Vector2(1 / sz.x, 1 / sz.y) }; m.uniforms.cn = { value: camera.near }; m.uniforms.cf = { value: camera.far };
      m.fragmentShader = 'uniform float intensity; uniform sampler2D tDiffuse; uniform sampler2D tDepth; uniform vec2 px; uniform float cn; uniform float cf; varying vec2 vUv;'
        + ' float lz( vec2 uv ) { float d = texture2D( tDepth, uv ).x; return cn * cf / ( cf - d * ( cf - cn ) ); }'
        + ' void main() { float ao = texture2D( tDiffuse, vUv ).r; float z = lz( vUv ); float e = 0.0; float sa = 0.0; float sw = 0.0;'
        + ' for ( int i = 0; i < 8; i ++ ) { float a = float( i ) * 0.7853982; vec2 d = vec2( cos( a ), sin( a ) ) * px; e = max( e, abs( lz( vUv + d * 1.4 ) - z ) );'
        + '   vec2 u2 = vUv + d * 2.6; float w = step( abs( lz( u2 ) - z ) / max( z, 0.1 ), 0.006 ); sa += texture2D( tDiffuse, u2 ).r * w; sw += w; }'
        + ' float bord = smoothstep( 0.012, 0.04, e / max( z, 0.1 ) );'                              // 1 = contour (la profondeur saute)
        + ' ao = mix( ao, sw > 0.5 ? sa / sw : 1.0, bord );'                                         // sur un contour : l'ombre des voisins de la MÊME surface, sinon aucune
        + ' ao = mix( 1.0, ao, intensity );'
        + ' gl_FragColor = vec4( pow( ao, ' + t[0].toFixed(3) + ' ), pow( ao, ' + t[1].toFixed(3) + ' ), pow( ao, ' + t[2].toFixed(3) + ' ), 1.0 ); }'; m.needsUpdate = true; }
    gtao.needsSwap = false;                                                                      // toujours le même tampon : l'autre n'est jamais alloué
    comp.addPass(gtao);                                                                          // dernière passe : elle écrit directement à l'écran
    try { comp.renderTarget1.dispose(); } catch (_) {}                                           // tampon d'échange jamais utilisé (une seule passe d'effet)
    RELIEF.comp = comp; RELIEF.gtao = gtao; reliefTaille(); RELIEF.etat = 'ok'; RELIEF.actif = reliefVoulu();
  } catch (e) { RELIEF.etat = 'echec'; RELIEF.echec = String(e && e.message || e).slice(0, 200); RELIEF.actif = false; console.warn('[Aiko] relief', e); }
}
function reliefRendu() {                                                                        // vrai = l'image a été rendue avec le relief
  if (!RELIEF.actif || RELIEF.etat !== 'ok') return false;
  try { RELIEF.comp.render(); return true; }
  catch (e) { RELIEF.etat = 'echec'; RELIEF.actif = false; RELIEF.echec = String(e && e.message || e).slice(0, 200); renderer.setRenderTarget(null); console.warn('[Aiko] relief', e); return false; }
}
function reliefRegler(mode) {
  if (mode !== 'on' && mode !== 'off' && mode !== 'auto') return RELIEF.mode;
  RELIEF.mode = mode; RELIEF.coupe = ''; try { localStorage.setItem('aiko.relief', mode); } catch (_) {}
  if (reliefVoulu()) { if (RELIEF.etat === 'ok') RELIEF.actif = true; else reliefCharger(); } else RELIEF.actif = false;
  return mode;
}
function reliefDemarrage() {                                                                    // au chargement : sur ordinateur (souris, ≥ 6 cœurs, GPU complet) le relief part tout de suite ; sur tactile il attend la mesure de fluidité
  if (RELIEF.mode === 'on' || (RELIEF.mode === 'auto' && typeof LOW !== 'undefined' && !LOW && reliefVoulu())) reliefCharger();
}
function reliefSiFluide() {                                                                     // appelé par la résolution adaptative après une fenêtre FLUIDE (≥ 50 images/s) à pleine netteté
  if (RELIEF.mode === 'auto' && RELIEF.etat === 'non' && reliefVoulu()) reliefCharger();           // en auto, le relief ne démarre jamais sur un appareil qui peine déjà sans lui (épreuve « bac à essai » ralentie, 4 déc.)
}
function reliefCoupeSiLent() {                                                                   // appelé par la résolution adaptative quand l'affichage rame ; vrai = « j'ai géré, ne baisse pas la netteté cette fois »
  if (!RELIEF.actif || RELIEF.mode !== 'auto') return false;
  const t = performance.now();
  if (!RELIEF.lentT || t - RELIEF.lentT > 20000) { RELIEF.lentT = t; return true; }               // un seul passage lent (chargement, onglet qui revient) ne suffit pas : il en faut deux en 20 s
  RELIEF.actif = false; RELIEF.coupe = 'affichage trop lent'; RELIEF.lentT = 0; return true;
}   // appelé par la résolution adaptative
function reliefEtatTexte() { return RELIEF.actif ? 'actif' : RELIEF.etat === 'echec' ? 'indisponible (' + RELIEF.echec + ')' : RELIEF.coupe ? 'coupé (' + RELIEF.coupe + ')' : RELIEF.mode === 'off' ? 'désactivé' : PEAU_LEGERE ? 'non (appareil modeste)' : RELIEF.etat === 'charge' ? 'en chargement' : 'inactif'; }
