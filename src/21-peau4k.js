/* ---------- peau 4K : texture de peau en 4096 px chargée après le corps, quand l'appareil le permet ----------
   Le modèle embarque la peau d'origine en 2048 px (très compressée). peau4k.webp est cette même peau agrandie avec soin,
   plus un grain fin de peau, et le visage d'après les photos de référence d'Aiko (lèvres rose naturel, taches de rousseur).
   Ce n'est pas un scan 4K : le détail ajouté est calculé. Sur un petit téléphone (moins de 4 Go) on garde la 2K.
   Version 2 (outils/peau4k_v2.py) : variations de couleur placées dans l'espace 3D du corps (marbrures, rougeurs aux articulations, mains et pieds,
   veines très légères, taches de rousseur au soleil, quelques grains de beauté) ; l'aréole floue de la texture d'origine est remplacée par de la peau
   propre, car l'aréole est désormais peinte au pixel par le rendu (04-peau-corps, ACOL), à la même taille. Le visage n'est pas retouché. */
const PEAU4K = { etat: 'attente', tex: null };
function peau4kPossible() {
  if (window.__force4k) return true;
  if (store.get('aiko.peau4k', '1') === '0') return false;
  if (renderer.capabilities.maxTextureSize < 4096) return false;
  const mem = navigator.deviceMemory; return !(mem && mem < 4);
}
function peau4kCharger() {
  if (PEAU4K.etat !== 'attente' || !vrm) return;
  const mats = []; vrm.scene.traverse((o) => { if (o.isMesh && o.material && !Array.isArray(o.material) && o.material.name === 'Peau' && o.material.userData.skin && o.material.map && !mats.includes(o.material)) mats.push(o.material); });
  if (!mats.length) return;
  if (!peau4kPossible()) { PEAU4K.etat = 'refus'; return; }
  PEAU4K.etat = 'charge';
  new THREE.TextureLoader().load('./peau4k.webp', (t) => {
    const a = mats[0].map; t.flipY = a.flipY; t.colorSpace = a.colorSpace; t.wrapS = a.wrapS; t.wrapT = a.wrapT; t.channel = a.channel;
    t.anisotropy = Math.max(a.anisotropy || 1, Math.min(8, renderer.capabilities.getMaxAnisotropy())); t.needsUpdate = true;
    const vieux = new Set(); for (const m of mats) { if (m.map && m.map !== t) vieux.add(m.map); m.map = t; }
    vieux.forEach((x) => { try { x.dispose(); } catch (_) {} });
    PEAU4K.tex = t; PEAU4K.etat = 'ok';
  }, undefined, () => { PEAU4K.etat = 'echec'; });
}
/* ---------- visage d'après les photos de référence d'Aiko : cheveux noirs, sourcils et cils noirs, yeux brun très foncé ----------
   Couleurs seulement (la forme du visage et la coupe de cheveux ne changent pas ici). Réversible : aiko.visage = '0' rend les couleurs d'origine au prochain chargement. */
const VISAGE = { fait: false, yeux: 0, cheveux: 0, sourcils: 0 };
function visageRef(force) {
  if (VISAGE.fait || !vrm) return; if (!force && store.get('aiko.visage', 'ref') === '0') { VISAGE.fait = true; return; }
  let pret = false; vrm.scene.traverse((o) => { if (o.isMesh && o.userData.browDone) pret = true; }); if (!pret && !force) return;   // on attend que les sourcils d'origine soient posés
  VISAGE.fait = true;
  HAIR_COL.value.setRGB(0.030, 0.027, 0.027);                                              // cuir chevelu : noir
  vrm.scene.traverse((o) => {
    if (!o.isMesh || !o.material || Array.isArray(o.material)) return; const m = o.material;
    if (/ponytail|hair/i.test(o.name) && !/brow|lash/i.test(o.name)) { m.color.setRGB(0.085, 0.078, 0.08); m.needsUpdate = true; VISAGE.cheveux++; }       // la texture brune × ce gris = noir, reflets gardés
    else if (/eyebrow/i.test(o.name)) { m.color.setRGB(0.035, 0.03, 0.03); m.opacity = 0.9; VISAGE.sourcils++; }
    else if (/eyelash/i.test(o.name)) { m.color.setRGB(0.030, 0.021, 0.017); }   // brun très foncé (le noir pur faisait des épines dures)
    else if (m.map && m.map.image && /high-poly|eye/i.test(m.name + ' ' + o.name) && !/brow|lash/i.test(o.name) && !m.userData.irisRef) {
      try { const img = m.map.image, w = img.width, h = img.height, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); g.drawImage(img, 0, 0, w, h);
        g.globalCompositeOperation = 'multiply';
        for (const [u, v] of [[0.707, 0.289], [0.289, 0.707]]) { const r = 0.125 * w, gr = g.createRadialGradient(u * w, v * h, 0, u * w, v * h, r);   // les deux iris de la texture (mesurés sur l'image)
          gr.addColorStop(0, 'rgb(150,95,60)'); gr.addColorStop(0.82, 'rgb(120,74,46)'); gr.addColorStop(1, 'rgb(255,255,255)'); g.fillStyle = gr; g.beginPath(); g.arc(u * w, v * h, r, 0, 6.2832); g.fill(); }
        const t = new THREE.CanvasTexture(cv), a = m.map; t.flipY = a.flipY; t.colorSpace = a.colorSpace; t.wrapS = a.wrapS; t.wrapT = a.wrapT; t.channel = a.channel; t.anisotropy = a.anisotropy;
        m.map = t; m.userData.irisRef = true; m.needsUpdate = true; VISAGE.yeux++; } catch (e) { console.warn('[Aiko] yeux', e); }
    }
  });
}
