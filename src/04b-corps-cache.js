/* ── Cache du corps calculé : le remodelage n'est plus refait à chaque lancement ──
   Mesuré : ~2,3 s de calcul (pubis, poitrine, fesses, cuisses, ventre, sillon) à chaque démarrage, ~9 s sur un téléphone moyen.
   Chaque étape est mémorisée dans IndexedDB : ce qu'elle a changé (attributs de géométrie, index, formes, sur tous les maillages),
   l'état complet des objets du corps (AREO, MONS, TETON, SEIN_LOD, FESSE_BR, CUISSES, VENTRE) et les window.__* qu'elle a posés.
   Garde-fous :
   - clé = signature du code du corps (03-04, injectée au build) + étape + empreinte de TOUT ce qui entre (géométrie de tous les maillages,
     état des objets du corps, réglages window.__) : un changement de code, de modèle ou de réglage → recalcul ;
   - une étape qui touche un matériau, remplace une géométrie, ou laisse un état non copiable n'est JAMAIS mise en cache (refus noté) ;
   - tout est vérifié avant d'appliquer (tailles, présence) ; en cas de doute : calcul normal.
   Ce qui a été modifié sur place est réécrit sur place (les systèmes qui tiennent une référence la gardent), comme le calcul l'aurait fait.
   Désactivable : localStorage 'aiko.corpsCache' = '0'. */
const CORPS_CACHE = { sig: '__CORPS_SIG__', db: null, ouvert: null, hits: 0, calculs: 0, ecrits: 0, refus: {}, erreurs: [] };
function _ccObjets() { return { AREO, CUISSES, FESSE_BR, LIS, MONS, SEIN_LOD, TETON, VENTRE }; }   // tous les objets globaux que la chaîne écrit (relevé dans le code)
function _ccActif() { try { return localStorage.getItem('aiko.corpsCache') !== '0' && typeof indexedDB !== 'undefined'; } catch (_) { return false; } }
const _CC_T = [['isVector2', 'Vector2'], ['isVector3', 'Vector3'], ['isVector4', 'Vector4'], ['isQuaternion', 'Quaternion'], ['isColor', 'Color'], ['isMatrix3', 'Matrix3'], ['isMatrix4', 'Matrix4']];
/* Registre des fonctions connues (chemin dans les objets du corps, relevé AVANT tout calcul) : une fonction remplacée par une autre
   (ex. TETON.prof ← TETON.v3.prof) est rejouée par son chemin ; une fonction inconnue rend l'étape non mémorisable. */
function _ccRegistre() {
  if (CORPS_CACHE.reg) return CORPS_CACHE.reg;
  const fn = new Map(), chemin = new Map(), vu = new Set();
  const marche = (o, p, d) => { if (!o || (typeof o !== 'object' && typeof o !== 'function') || d > 5) return;
    if (typeof o === 'function') { const q = fn.get(o); if (!q || p.length > q.length || (p.length === q.length && p < q)) fn.set(o, p); chemin.set(p, o); return; }   // chemin canonique : le plus long
    if (vu.has(o)) return; vu.add(o);
    if (o.isObject3D || o.isBufferGeometry || o.isMaterial || o.isTexture || ArrayBuffer.isView(o)) return;
    for (const k of Object.keys(o)) marche(o[k], p + '.' + k, d + 1); };
  const ob = _ccObjets(); for (const k of Object.keys(ob)) marche(ob[k], k, 0);
  return (CORPS_CACHE.reg = { fn, chemin });
}
function _ccGel(v, d) {
  d = d || 0; if (d > 8) throw new Error('état trop profond');
  if (v === null || v === undefined || typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') return v;
  if (typeof v === 'function') { const p = _ccRegistre().fn.get(v); if (p) return { __fnref: p }; throw new Error('fonction inconnue dans l\'état'); }
  if (v.isMesh) { const i = _ccMaillages().indexOf(v); if (i >= 0) return { __maillage: i, nom: v.name }; }
  if (ArrayBuffer.isView(v)) return v.slice();
  for (const [p, t] of _CC_T) if (v[p]) return { __t: t, a: v.toArray() };
  if (v.isObject3D || v.isBufferGeometry || v.isMaterial || v.isTexture || v.isBufferAttribute || v.isInterleavedBufferAttribute) throw new Error('objet 3D dans l\'état');
  if (Array.isArray(v)) return v.map((x) => _ccGel(x, d + 1));
  const pr = Object.getPrototypeOf(v); if (pr !== Object.prototype && pr !== null) throw new Error('objet de classe dans l\'état');
  const o = {}; for (const k of Object.keys(v)) o[k] = _ccGel(v[k], d + 1); return o;
}
function _ccDegel(s, ancien) {
  if (s === null || s === undefined || typeof s !== 'object') return s;
  if (s.__fnref) { const f = _ccRegistre().chemin.get(s.__fnref); if (!f) throw new Error('fonction introuvable : ' + s.__fnref); return f; }
  if (s.__maillage !== undefined) { const m = _ccMaillages()[s.__maillage]; if (!m || m.name !== s.nom) throw new Error('maillage introuvable : ' + s.nom); return m; }
  if (s.__t) { if (ancien && ancien['is' + s.__t]) { ancien.fromArray(s.a); return ancien; } return new THREE[s.__t]().fromArray(s.a); }
  if (ArrayBuffer.isView(s)) { if (ancien && ancien.constructor === s.constructor && ancien.length === s.length) { ancien.set(s); return ancien; } return s; }
  if (Array.isArray(s)) { const a = Array.isArray(ancien) ? ancien : []; const r = s.map((x, i) => _ccDegel(x, a[i])); if (Array.isArray(ancien)) { ancien.length = 0; for (const x of r) ancien.push(x); return ancien; } return r; }
  const o = ancien && typeof ancien === 'object' && !Array.isArray(ancien) ? ancien : {};
  for (const k of Object.keys(o)) if (!(k in s) && typeof o[k] !== 'function') delete o[k];
  for (const k of Object.keys(s)) o[k] = _ccDegel(s[k], o[k]);
  return o;
}
/* Empreinte 2 × 32 bits (FNV-1a, deux graines) — rapide sur des millions de valeurs. */
function _ccHash() {
  let a = 0x811c9dc5, b = 0x01000193 ^ 0x5bd1e995;
  const mot = (x) => { a = Math.imul(a ^ x, 16777619) >>> 0; b = Math.imul(b ^ x, 2246822519) >>> 0; };
  const api = {
    nb: (x) => { const f = new Float64Array([x]), u = new Uint32Array(f.buffer); mot(u[0]); mot(u[1]); return api; },
    txt: (s) => { s = String(s); for (let i = 0; i < s.length; i++) mot(s.charCodeAt(i)); mot(0xffff); return api; },
    tab: (t) => { if (!t) { mot(7); return api; } mot(t.length); const u = t.BYTES_PER_ELEMENT === 4 ? new Uint32Array(t.buffer, t.byteOffset, t.length) : t; for (let i = 0; i < u.length; i++) mot(u[i] | 0); return api; },
    fin: () => a.toString(36) + '.' + b.toString(36),
  };
  return api;
}
function _ccHashGel(h, g) {
  if (g === null || g === undefined) return h.txt('∅');
  if (typeof g === 'number') return h.nb(g); if (typeof g !== 'object') return h.txt(typeof g + ':' + g);
  if (ArrayBuffer.isView(g)) return h.tab(g);
  if (Array.isArray(g)) { h.txt('[' + g.length); for (const x of g) _ccHashGel(h, x); return h; }
  for (const k of Object.keys(g).sort()) { h.txt(k); _ccHashGel(h, g[k]); } return h;
}
function _ccMaillages() { const l = []; if (vrm) vrm.scene.traverse((o) => { if (o.isMesh && o.geometry) l.push(o); }); return l; }
function _ccWinPrim() { const o = {}; for (const k of Object.keys(window)) if (k.startsWith('__') && k !== '__T' && k !== '__t') { const v = window[k]; if (v === null || ['number', 'string', 'boolean'].includes(typeof v)) o[k] = v; } return o; }
function _ccEntree(nom) {
  const h = _ccHash().txt(CORPS_CACHE.sig).txt(nom);
  for (const m of _ccMaillages()) { const g = m.geometry; h.txt(m.name); for (const k of Object.keys(g.attributes).sort()) { h.txt(k).nb(g.attributes[k].count); } h.tab(g.attributes.position && g.attributes.position.array); h.tab(g.attributes.normal && g.attributes.normal.array); h.nb(g.index ? g.index.count : -1); h.nb(Object.keys(g.morphAttributes).length); }
  const ob = _ccObjets(); for (const k of Object.keys(ob).sort()) { h.txt(k); _ccHashGel(h, _ccGel(ob[k])); }
  const w = _ccWinPrim(); for (const k of Object.keys(w).sort()) h.txt(k).txt(String(w[k]));
  return h.fin();
}
function _ccVer(a) { return a.isInterleavedBufferAttribute ? 'i' + a.data.version : a.version; }   // entrelacé : la version est celle du tampon partagé
function _ccReleve() {   // état « avant » : références et versions (three incrémente .version à chaque needsUpdate)
  return _ccMaillages().map((m) => {
    const g = m.geometry, at = {}, mo = {};
    for (const k of Object.keys(g.attributes)) at[k] = [g.attributes[k], _ccVer(g.attributes[k])];
    for (const k of Object.keys(g.morphAttributes)) mo[k] = g.morphAttributes[k].map((x) => [x, _ccVer(x)]);
    const mats = (Array.isArray(m.material) ? m.material : [m.material]).map((x) => x && [x, x.version, x.onBeforeCompile, x.customProgramCacheKey]);
    return { m, g, at, mo, ix: g.index ? [g.index, g.index.version] : null, mats, ud: Object.keys(m.userData).map((k) => [k, m.userData[k]]), rap: [m.onBeforeRender, m.onAfterRender, m.onBeforeShadow, m.onAfterShadow] };
  });
}
function _ccAttr(a, avant) {
  if (a.isInterleavedBufferAttribute) {                                      // relu composante par composante (les accesseurs gèrent le décalage et la normalisation)
    if (!avant || avant[0] !== a) throw new Error('attribut entrelacé remplacé');
    const n = a.count, s = a.itemSize, v = new Float64Array(n * s), get = [a.getX, a.getY, a.getZ, a.getW];
    for (let i = 0; i < n; i++) for (let c = 0; c < s; c++) v[i * s + c] = get[c].call(a, i);
    return { mode: 'entrelace', arr: v, it: s, no: a.normalized };
  }
  return { mode: avant && avant[0] === a ? 'surplace' : 'nouveau', arr: a.array.slice(), it: a.itemSize, no: a.normalized };
}
/* Ce que l'étape a changé, pour la rejouer. Lève une erreur si ce n'est pas rejouable fidèlement. */
function _ccCapture(rel, winAvant, retour) {
  const maillages = [];
  rel.forEach((r, i) => {
    const m = r.m, g = m.geometry;
    if (g !== r.g) throw new Error('géométrie remplacée (' + m.name + ')');
    if ([m.onBeforeRender, m.onAfterRender, m.onBeforeShadow, m.onAfterShadow].some((f, j) => f !== r.rap[j])) throw new Error('calcul de rendu installé (' + m.name + ') : à faire hors de la chaîne');   // le cache ne rejoue que des données (ex. plan du milieu du sillon)
    const mats = (Array.isArray(m.material) ? m.material : [m.material]).map((x) => x && [x, x.version, x.onBeforeCompile, x.customProgramCacheKey]);
    if (mats.length !== r.mats.length || mats.some((x, j) => x && (x[0] !== r.mats[j][0] || x[1] !== r.mats[j][1] || x[2] !== r.mats[j][2] || x[3] !== r.mats[j][3]))) throw new Error('matériau touché (' + m.name + ')');
    const ch = {};
    for (const k of Object.keys(g.attributes)) { const a = g.attributes[k], av = r.at[k]; if (!av || av[0] !== a || av[1] !== _ccVer(a)) ch[k] = _ccAttr(a, av); }
    const sup = Object.keys(r.at).filter((k) => !g.attributes[k]);
    let ix = null; if (g.index && (!r.ix || r.ix[0] !== g.index || r.ix[1] !== _ccVer(g.index))) ix = _ccAttr(g.index, r.ix);
    if (!g.index && r.ix) throw new Error('index retiré');
    const mk = Object.keys(g.morphAttributes), mchg = mk.length !== Object.keys(r.mo).length || mk.some((k) => !r.mo[k] || r.mo[k].length !== g.morphAttributes[k].length || g.morphAttributes[k].some((x, j) => r.mo[k][j][0] !== x || r.mo[k][j][1] !== _ccVer(x)));
    let morph = null; if (mchg) { morph = { rel: g.morphTargetsRelative }; for (const k of mk) morph[k] = g.morphAttributes[k].map((x, j) => _ccAttr(x, r.mo[k] && r.mo[k][j])); }
    const ud = {}; for (const k of Object.keys(m.userData)) { const av = r.ud.find((x) => x[0] === k); if (!av || av[1] !== m.userData[k]) ud[k] = _ccGel(m.userData[k]); }
    if (Object.keys(ch).length || sup.length || ix || morph || Object.keys(ud).length)
      maillages.push({ i, nom: m.name, n: rel.length, ch, sup, ix, morph, ud, groups: g.groups.map((x) => ({ ...x })), dr: { start: g.drawRange.start, count: g.drawRange.count } });
  });
  const win = {}; for (const k of Object.keys(window)) if (k.startsWith('__') && k !== '__T' && k !== '__t' && (!(k in winAvant) || winAvant[k] !== window[k])) win[k] = _ccGel(window[k]);
  const ob = _ccObjets(), obj = {}; for (const k of Object.keys(ob)) obj[k] = _ccGel(ob[k]);
  return { maillages, win, obj, retour: retour === undefined ? null : _ccGel(retour) };
}
function _ccRejoue(d) {
  const l = _ccMaillages();
  for (const c of d.maillages) {              // tout vérifier d'abord : rien n'est appliqué si un seul point cloche
    const m = l[c.i]; if (!m || m.name !== c.nom || l.length !== c.n) throw new Error('maillage absent ou déplacé : ' + c.nom);
    const g = m.geometry;
    for (const k of Object.keys(c.ch)) { const x = c.ch[k], a = g.attributes[k];
      if (x.mode === 'surplace' && (!a || a.isInterleavedBufferAttribute || a.array.length !== x.arr.length)) throw new Error('attribut ' + k + ' incompatible');
      if (x.mode === 'entrelace' && (!a || !a.isInterleavedBufferAttribute || a.count * a.itemSize !== x.arr.length)) throw new Error('attribut entrelacé ' + k + ' incompatible'); }
    if (c.ix && c.ix.mode === 'surplace' && (!g.index || g.index.array.length !== c.ix.arr.length)) throw new Error('index incompatible');
  }
  const _verif = (g) => { if (!g || typeof g !== 'object') return; if (g.__fnref && !_ccRegistre().chemin.get(g.__fnref)) throw new Error('fonction introuvable : ' + g.__fnref); if (g.__maillage !== undefined) { const m = l[g.__maillage]; if (!m || m.name !== g.nom) throw new Error('maillage introuvable : ' + g.nom); } if (!ArrayBuffer.isView(g)) for (const k of Object.keys(g)) _verif(g[k]); };
  _verif(d.obj); _verif(d.win);
  const pose = (a, x) => {
    if (x.mode === 'entrelace' && a) { const n = a.count, s = a.itemSize, set = [a.setX, a.setY, a.setZ, a.setW]; for (let i = 0; i < n; i++) for (let c = 0; c < s; c++) set[c].call(a, i, x.arr[i * s + c]); a.data.needsUpdate = true; return a; }
    if (x.mode === 'surplace' && a) { a.array.set(x.arr); a.needsUpdate = true; return a; }
    return new THREE.BufferAttribute(x.arr, x.it, x.no); };
  for (const c of d.maillages) {
    const m = l[c.i], g = m.geometry;
    for (const k of c.sup) g.deleteAttribute(k);
    for (const k of Object.keys(c.ch)) { const a = pose(g.attributes[k], c.ch[k]); if (g.attributes[k] !== a) g.setAttribute(k, a); }
    if (c.ix) { const a = pose(g.index, c.ix); if (g.index !== a) g.setIndex(a); }
    if (c.morph) { const mo = {}; for (const k of Object.keys(c.morph)) if (k !== 'rel') mo[k] = c.morph[k].map((x, j) => pose(g.morphAttributes[k] && g.morphAttributes[k][j], x)); g.morphAttributes = mo; g.morphTargetsRelative = c.morph.rel; }
    for (const k of Object.keys(c.ud)) m.userData[k] = _ccDegel(c.ud[k], m.userData[k]);
    g.clearGroups(); for (const x of c.groups) g.addGroup(x.start, x.count, x.materialIndex); g.setDrawRange(c.dr.start, c.dr.count);
    g.computeBoundingSphere(); g.computeBoundingBox();
  }
  for (const k of Object.keys(d.win)) window[k] = _ccDegel(d.win[k], window[k]);
  const ob = _ccObjets(); for (const k of Object.keys(d.obj)) _ccDegel(d.obj[k], ob[k]);
  return d.retour;
}
function _ccDb() {
  if (CORPS_CACHE.ouvert) return CORPS_CACHE.ouvert;
  CORPS_CACHE.ouvert = new Promise((ok) => {
    try { const r = indexedDB.open('aiko-corps', 1); r.onupgradeneeded = () => r.result.createObjectStore('etapes'); r.onsuccess = () => { CORPS_CACHE.db = r.result; ok(r.result); }; r.onerror = () => ok(null); r.onblocked = () => ok(null); } catch (_) { ok(null); }
  });
  return CORPS_CACHE.ouvert;
}
function _ccLire(db, cle) { return new Promise((ok) => { try { const q = db.transaction('etapes').objectStore('etapes').get(cle); q.onsuccess = () => ok(q.result || null); q.onerror = () => ok(null); } catch (_) { ok(null); } }); }
/* Écrit, et fait le ménage dans la même transaction : jamais plus de 2 corps mémorisés (le plus récent d'abord), rien d'une ancienne version du code. */
function _ccEcrire(db, cle, v) { return new Promise((ok) => { try { const t = db.transaction('etapes', 'readwrite'), st = t.objectStore('etapes'), garde = [];
    const cur = st.openCursor();
    cur.onsuccess = () => { const c = cur.result; if (c) { const x = c.value || {}; if (c.key !== cle) { if (x.sig !== CORPS_CACHE.sig) c.delete(); else garde.push([c.key, x.quand || 0]); } c.continue(); }
      else { garde.sort((a, b) => b[1] - a[1]); for (const [k] of garde.slice(1)) st.delete(k); st.put(v, cle); } }; t.oncomplete = () => ok(true); t.onerror = () => ok(false); t.onabort = () => ok(false); } catch (_) { ok(false); } }); }
/* Chaîne d'étapes [[nom, f], …] : UNE empreinte d'entrée, UNE lecture. Rejouée d'un bloc si elle est connue (avec des pauses entre les
   étapes), sinon calculée étape par étape et mémorisée seulement si TOUTES sont rejouables fidèlement. */
async function corpsChaine(etapes, pause) {
  const fait = (nom, t) => { try { CORPS.etapes.push([nom, Math.round(performance.now() - t)]); } catch (_) {} };
  if (!_ccActif() || !vrm) { for (const [nom, f] of etapes) { const t = performance.now(); try { await f(); } finally { fait(nom, t); } if (pause) await pause(); } return 'sans cache'; }
  _ccRegistre();
  let db = null, cle = null; const t0 = performance.now();
  try { db = await _ccDb(); cle = 'chaine|' + etapes.map((e) => e[0]).join(',') + '|' + _ccEntree('chaine'); } catch (e) { CORPS_CACHE.erreurs.push('empreinte : ' + e.message); }
  CORPS_CACHE.tEmpreinte = Math.round(performance.now() - t0);
  if (db && cle) {
    const t1 = performance.now(), v = await _ccLire(db, cle); CORPS_CACHE.tLecture = Math.round(performance.now() - t1);
    if (v && v.sig === CORPS_CACHE.sig && v.d && v.d.length === etapes.length) {
      try { _ccRegistre(); v.d.forEach((d) => { if (d.obj) JSON.stringify(Object.keys(d.obj)); }); } catch (_) {}
      let i = 0;
      try { for (; i < etapes.length; i++) { const t = performance.now(); _ccRejoue(v.d[i]); fait(etapes[i][0] + ' (rejeu)', t); CORPS_CACHE.hits++; if (pause) await pause(); } return 'rejoué'; }
      catch (e) { CORPS_CACHE.erreurs.push(etapes[i][0] + ' (rejeu) : ' + e.message); if (i > 0) throw e; }   // avant toute application : calcul normal ; après : on ne mélange pas
    }
  }
  const caps = []; let refus = null;
  for (const [nom, f] of etapes) {
    const rel = refus ? null : _ccReleve(), win = {}; if (!refus) for (const k of Object.keys(window)) if (k.startsWith('__')) win[k] = window[k];
    const t = performance.now(); let r; try { r = await f(); } finally { fait(nom, t); } CORPS_CACHE.calculs++;
    if (!refus && db && cle) { try { caps.push(_ccCapture(rel, win, r)); } catch (e) { refus = nom + ' : ' + e.message; CORPS_CACHE.refus[nom] = e.message; } }
    if (pause) await pause();
  }
  if (!refus && db && cle) _ccEcrire(db, cle, { sig: CORPS_CACHE.sig, d: caps, quand: Date.now() }).then((ok) => { if (ok) CORPS_CACHE.ecrits++; });
  return refus ? 'calculé (non mémorisé : ' + refus + ')' : 'calculé et mémorisé';
}
/* Rejoue l'étape depuis le cache si possible, sinon la calcule (et la mémorise si elle est rejouable fidèlement). */
async function corpsMemo(nom, f) {
  if (!_ccActif() || !vrm) return f();
  _ccRegistre();                                                                    // relevé des fonctions avant le premier calcul
  let cle = null, db = null;
  try { db = await _ccDb(); cle = nom + '|' + _ccEntree(nom); } catch (e) { CORPS_CACHE.erreurs.push(nom + ' : ' + e.message); return f(); }
  if (db) {
    const v = await _ccLire(db, cle);
    if (v && v.sig === CORPS_CACHE.sig) { try { const r = _ccRejoue(v.d); CORPS_CACHE.hits++; return r; } catch (e) { CORPS_CACHE.erreurs.push(nom + ' (rejeu) : ' + e.message); } }
  }
  const rel = _ccReleve(), win = {}; for (const k of Object.keys(window)) if (k.startsWith('__')) win[k] = window[k];
  const r = await f(); CORPS_CACHE.calculs++;
  if (db) { try { const d = _ccCapture(rel, win, r); _ccEcrire(db, cle, { sig: CORPS_CACHE.sig, nom, d, quand: Date.now() }).then((ok) => { if (ok) CORPS_CACHE.ecrits++; }); } catch (e) { CORPS_CACHE.refus[nom] = e.message; } }
  return r;
}
/* Vider le cache (nouveau modèle, doute) : les étapes seront recalculées au prochain lancement. */
async function corpsCacheVider() { const db = await _ccDb(); if (!db) return false; return new Promise((ok) => { const t = db.transaction('etapes', 'readwrite'); t.objectStore('etapes').clear(); t.oncomplete = () => ok(true); t.onerror = () => ok(false); }); }
