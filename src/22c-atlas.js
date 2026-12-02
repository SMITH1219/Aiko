/* ══ ATLAS : fiches de validation, profils mécaniques des tissus, vues (éclatée, transparence, sélection, isolement),
   ovaire cortex / médulla, régions du ligament large (la trompe est déjà segmentée par 22b) ══
   Fichier séparé (22c) : ces responsabilités n'existaient pas dans 22 / 22b ; rien n'y est reconstruit. Les 341 structures de 22 et 22b restent
   la seule source anatomique : les fiches sont CALCULÉES sur leurs maillages (dimensions, centre, orientation, voisins) et complétées par des
   données publiées quand elles existent. Une valeur absente est écrite « non documentée », jamais inventée.
   Statut de chaque valeur : 'mesure' (mesure publiée sur tissu humain) · 'parametre_modele' (paramètre d'un modèle numérique publié, pas une
   mesure directe) · 'a_verifier' (donnée trouvée mais espèce, âge ou méthode à confirmer) · 'non_documente'.
   Les dimensions [M] sont mesurées sur le modèle d'Aiko : son bassin est stylisé (environ 1,2 à 1,4 fois la moyenne), les relations anatomiques
   sont gardées, les distances sont à son échelle. Commandes (dans « anatomie … ») : fiche NOM · éclatée [0-1] · transparence CIBLE [0-1] ·
   seul NOM · tout · sélection off. Un appui court sur une structure, atlas ouvert, la sélectionne et affiche sa fiche. */
const ATLAS = { eclat: 0, base: new Map(), selection: null, isole: null, vis: null, transp: {}, fiches: {}, pret: false, tap: null };
const ATLAS_TISSUS = {
  endometre: { nom: 'endomètre', statut: 'mesure', E_kPa: 0.143, ecart_type_kPa: 0.04, viscoelasticite: 'E∞/E0 = 0,430 ± 0,02', poroelasticite: 'perméabilité 1,60 ± 0,69 × 10⁻¹⁶ m²',
    methode: 'nanoindentation, utérus non gravide', source: 'Fodera et al. 2023, bioRxiv 2023.08.07.551726 (PMC10441310), tableau 2' },
  myometre: { nom: 'myomètre (muscle lisse)', statut: 'mesure', E_kPa: 0.738, ecart_type_kPa: 0.45, viscoelasticite: 'E∞/E0 = 0,508 ± 0,03', poroelasticite: 'perméabilité 4,65 ± 1,73 × 10⁻¹⁶ m²',
    methode: 'nanoindentation, utérus non gravide', source: 'Fodera et al. 2023 (PMC10441310), tableau 2',
    autre_echelle: 'à l’échelle du tissu excisé : module complexe d’environ 30 à 90 kPa selon la fréquence (Kiss et al., PMC3690800) — la valeur dépend de la méthode' },
  sereuse: { nom: 'séreuse (périmètre)', statut: 'mesure', E_kPa: 0.365, ecart_type_kPa: 0.17, viscoelasticite: 'E∞/E0 = 0,506 ± 0,05', poroelasticite: 'perméabilité 5,18 ± 3,26 × 10⁻¹⁶ m²',
    methode: 'nanoindentation, utérus non gravide', source: 'Fodera et al. 2023 (PMC10441310), tableau 2' },
  col: { nom: 'col utérin (tissu conjonctif)', statut: 'mesure', E_MPa_min: 0.024, E_MPa_max: 0.064, methode: 'traction uniaxiale, module tangent selon la zone radiale (non gravide)',
    source: 'Conrad et al. 1980, résumé par Myers et al., J Biomech 2015 (PMC4459908), tableau 1', anisotropie: 'anisotrope ; viscoélastique et poroélastique ; asymétrie traction / compression (Myers)',
    autre_echelle: 'module complexe d’environ 30 à 90 kPa selon la fréquence (Kiss et al., PMC3690800)' },
  ligament_rond: { nom: 'ligament rond', statut: 'mesure', E_MPa: 9.1, erreur_type_MPa: 1.6, plage_MPa: [2, 25.6], rupture_MPa: 4.3, methode: 'traction uniaxiale, 15 cadavres sans prolapsus',
    source: 'Strength of round and uterosacral ligaments, Arch Gynecol Obstet 2013' },
  ligament_uterosacre: { nom: 'ligament utéro-sacré', statut: 'mesure', E_MPa: 14.1, erreur_type_MPa: 1.4, plage_MPa: [5.7, 26.1], rupture_MPa: 6.3, methode: 'traction uniaxiale, 15 cadavres sans prolapsus',
    source: 'Arch Gynecol Obstet 2013 ; revue : Donaldson, Huntington, De Vita (Mechanics of uterosacral ligaments)', anisotropie: 'collagène et muscle lisse, viscoélastique (fluage décrit)' },
  ligament_cardinal: { nom: 'ligament cardinal', statut: 'non_documente', note: 'chez le porc, moins résistant que l’utéro-sacré (Tan et al. 2015) ; aucune valeur humaine retenue' },
  ligament: { nom: 'ligament (autre)', statut: 'non_documente' },
  releveur: { nom: 'releveur de l’anus (muscle strié)', statut: 'parametre_modele', modele: 'hyperélastique d’Ogden (N = 2) : μ1 = 0,0082 MPa, α1 = 0,1803 ; μ2 = 0,0216 MPa, α2 = 15,112',
    source: 'modèle par éléments finis du plancher pelvien (PMC5519824, tableau 1)' },
  muscle_strie: { nom: 'muscle strié', statut: 'parametre_modele', E_MPa: 2.4, poisson: 0.49, source: 'modèle par éléments finis (PMC5519824, tableau 1) : « muscles hors releveur »' },
  muscle_lisse: { nom: 'muscle lisse (sphincter interne, musculeuse)', statut: 'non_documente' },
  rectum: { nom: 'paroi rectale', statut: 'parametre_modele', E_MPa: 0.1, poisson: 0.49, source: 'modèle par éléments finis (PMC5519824, tableau 1)' },
  vessie: { nom: 'vessie et urètre', statut: 'parametre_modele', modele: 'Yeoh : C10 = 0,071 ; C20 = 0,202 ; C30 = 0,048 MPa', source: 'modèle par éléments finis (PMC5519824, tableau 1)' },
  graisse: { nom: 'graisse', statut: 'parametre_modele', E_MPa: 0.05, poisson: 0.49, source: 'modèle par éléments finis (PMC5519824, tableau 1)' },
  ovaire: { nom: 'ovaire', statut: 'a_verifier', note: 'ondes de cisaillement plus rapides dans la médulla que dans le cortex (2,87 contre 2,57 m/s en longueur) — espèce et conditions à vérifier (PMC7398434)' },
  trompe: { nom: 'trompe', statut: 'non_documente' }, vaisseau: { nom: 'vaisseau', statut: 'non_documente' }, nerf: { nom: 'nerf', statut: 'non_documente' },
  lymphe: { nom: 'ganglion lymphatique', statut: 'non_documente' }, os: { nom: 'os', statut: 'parametre_modele', modele: 'corps rigide', source: 'hypothèse habituelle des modèles du bassin (PMC5519824)' },
  repere: { nom: 'repère (non anatomique)', statut: 'sans objet' },
};
const ATLAS_DENSITE = 'non documentée ici ; ordre de grandeur des tissus mous ≈ 1,0 à 1,1 g/cm³ (estimation générale, non spécifique)';
function atlasTissu(nom, cat) {
  const n = String(nom);
  if (/^UTERUS_ENDOMETRE/.test(n)) return 'endometre'; if (/^UTERUS_SEREUSE/.test(n)) return 'sereuse'; if (/^(UTERUS|UTERUS_)$|^UTERUS$/.test(n)) return 'myometre';
  if (/^(COL_|UTERUS_CANAL_CERVICAL)/.test(n)) return 'col'; if (/^LIG_ROND/.test(n)) return 'ligament_rond'; if (/^LIG_UTEROSACRE/.test(n)) return 'ligament_uterosacre';
  if (/^LIG_CARDINAL/.test(n)) return 'ligament_cardinal'; if (/^(PUBOCOCCYGIEN|PUBORECTAL|ILEOCOCCYGIEN)/.test(n)) return 'releveur';
  if (/^(COCCYGIEN|OBTURATEUR_INTERNE|PIRIFORME|PSOAS|TRANSVERSE_|SPHINCTER_EXTERNE|SPHINCTER_URETRAL_EXTERNE)/.test(n)) return 'muscle_strie';
  if (/^(SPHINCTER_INTERNE|SPHINCTER_URETRAL_INTERNE|RECTUM_MUSCULEUSE)/.test(n)) return 'muscle_lisse';
  if (/^(RECTUM|VALVULE_HOUSTON|MESORECTUM|FASCIA_MESO)/.test(n)) return /^MESORECTUM/.test(n) ? 'graisse' : 'rectum';
  if (/^(VESSIE|URETRE|URETERE|ORIFICE_URET)/.test(n)) return 'vessie'; if (/^FOSSE_ISCHIO/.test(n)) return 'graisse';
  if (/^(OVAIRE|FOLLICULE|CORPS_JAUNE|CORPS_BLANC)/.test(n)) return 'ovaire'; if (/^(TROMPE|FRANGE_TROMPE)/.test(n)) return 'trompe';
  if (/^(SACRUM|COCCYX|PUBIS|ISCHION|BRANCHE_|DISQUE_INTERPUBIEN)/.test(n)) return 'os';
  if (/^UTERUS/.test(n)) return 'myometre';
  return { vaisseau: 'vaisseau', nerf: 'nerf', lymphe: 'lymphe', ligament: 'ligament', repere: 'repere', muscle: 'muscle_strie' }[cat] || 'non_documente';
}
/* données publiées par structure (le reste de la fiche est mesuré sur le modèle) */
const ATLAS_REFS = {
  TROMPE: { reference: 'longueur 11 à 12 cm, lumière < 1 mm, 4 régions (StatPearls, NBK547660) ; intramurale 0,7 mm × 1 cm (Gray’s, via Wikipédia) ; isthme ≈ 2 cm (Britannica)',
    variantes: 'absence unilatérale décrite (Radiopaedia)', couches: ['muqueuse : plis longitudinaux, cellules ciliées (battement simulé en 22b)', 'musculeuse : muscle lisse, plus dense vers l’isthme', 'séreuse (péritoine)'],
    innervation: 'plexus ovarien et utérin ; parasympathique : vague (moitié latérale), splanchniques pelviens (moitié médiale) ; sympathique T10-L1 (Radiopaedia, StatPearls)',
    vascularisation: 'branches tubaires de l’artère ovarienne (latéral) et ascendantes de l’artère utérine (médial), anastomosées (StatPearls)' },
  OVAIRE: { reference: 'proportion d’épaisseur cortex 80,8 % / médulla 19,2 % (140 ovaires, Dhaka ; groupe le plus jeune — à vérifier pour l’âge adulte)',
    couches: ['cortex : follicules primordiaux et en croissance, stroma dense, albuginée en surface', 'médulla : stroma lâche, vaisseaux du hile'] },
  UTERUS: { couches: ['endomètre (UTERUS_ENDOMETRE_CAVITE)', 'myomètre (UTERUS)', 'séreuse (UTERUS_SEREUSE)'], reference: 'propriétés des trois couches : Fodera et al. 2023 (PMC10441310)' },
  LIG_LARGE: { regions: ['mésosalpinx : partie haute, sous la trompe', 'mésovarium : attache l’ovaire', 'mésomètre : partie basse, le long de l’utérus'], note: 'régions décrites, non séparées dans la géométrie' },
};
const ATLAS_NOTES_TROMPE = {                                                // références des segments ; la segmentation elle-même existe déjà (22b : userData.anat.regions)
  intramurale: 'dans la paroi de l’utérus : ≈ 1 cm, 0,7 mm de large (Gray’s)', isthme: '≈ 2 cm, segment le plus étroit (Britannica)',
  ampoule: 'segment le plus long, lieu habituel de la fécondation', infundibulum: 'pavillon en entonnoir et ses franges (FRANGE_TROMPE_*)' };
function atlasRegionsTrompe(u) {                                             // lit la segmentation de 22b (objet { nom: [de, a] }) sans la modifier
  const r = u && u.regions; if (!r || Array.isArray(r)) return r || null;
  return Object.keys(r).filter((k) => Array.isArray(r[k])).map((k) => ({ nom: k, de: r[k][0], a: r[k][1], note: ATLAS_NOTES_TROMPE[k] || '' })).concat(r.source ? [{ nom: 'source', note: r.source + ' (22b)' }] : []);
}
const _atlasNom = (n) => String(n).toLowerCase().replace(/_([gd])(_\d+)?$/, (m, c, k) => (c === 'g' ? ' gauche' : ' droit') + (k || '').replace('_', ' n°')).replace(/_/g, ' ');
function atlasMeshes() { const L = []; if (typeof ANAT !== 'undefined' && ANAT.groupe) ANAT.groupe.traverse((o) => { if (o.isMesh && o.userData.anat) L.push(o); }); return L; }
function atlasTrouver(nom) { const n = String(nom || '').trim().toUpperCase().replace(/\s+/g, '_'); const L = atlasMeshes(); return L.find((o) => o.name === n) || L.find((o) => o.name.startsWith(n + '_')) || null; }
function atlasMesure(o) {                                                    // dimensions, centre, axe principal : sur le maillage, en mm du repère anatomique local
  const P = o.geometry.attributes.position, n = P.count, c = new THREE.Vector3(), v = new THREE.Vector3(), mn = new THREE.Vector3(1e9, 1e9, 1e9), mx = new THREE.Vector3(-1e9, -1e9, -1e9);
  const M = new THREE.Matrix4().compose(ATLAS.base.get(o) || o.position, o.quaternion, o.scale);   // position anatomique, même en vue éclatée
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M); c.add(v); mn.min(v); mx.max(v); } c.multiplyScalar(1 / Math.max(1, n));
  let xx = 0, xy = 0, xz = 0, yy = 0, yz = 0, zz = 0; const pas = Math.max(1, Math.floor(n / 2000));
  for (let i = 0; i < n; i += pas) { v.fromBufferAttribute(P, i).applyMatrix4(M).sub(c); xx += v.x * v.x; xy += v.x * v.y; xz += v.x * v.z; yy += v.y * v.y; yz += v.y * v.z; zz += v.z * v.z; }
  let a = new THREE.Vector3(1, 1, 1).normalize(); for (let k = 0; k < 30; k++) { a = new THREE.Vector3(xx * a.x + xy * a.y + xz * a.z, xy * a.x + yy * a.y + yz * a.z, xz * a.x + yz * a.y + zz * a.z); if (a.lengthSq() < 1e-20) break; a.normalize(); }   // puissance itérée : axe principal
  const mm = (x) => +(x * ANAT_MM).toFixed(1);
  let vol = null; try { if (o.geometry.index && /organe|muscle|rectum/.test(o.userData.anat.cat)) vol = anatVolumeMaillage(o); } catch (_) {}   // cm³ au format du modèle
  const e = typeof ANAT_P !== 'undefined' && ANAT_P.echelle ? ANAT_P.echelle : 1;   // échelle stylisée de son bassin : équivalent à une taille moyenne = ÷ e (longueurs), ÷ e³ (volumes), comme anatValider
  return { centre_mm: [mm(c.x), mm(c.y), mm(c.z)], boite_mm: [mm(mx.x - mn.x), mm(mx.y - mn.y), mm(mx.z - mn.z)], boite_equivalente_mm: [mm((mx.x - mn.x) / e), mm((mx.y - mn.y) / e), mm((mx.z - mn.z) / e)], axe_principal: [+a.x.toFixed(2), +a.y.toFixed(2), +a.z.toFixed(2)],
    volume_cm3: vol == null ? null : +vol.toFixed(2), volume_equivalent_cm3: vol == null ? null : +(vol / (e * e * e)).toFixed(2), echelle: e, c, r: mx.distanceTo(mn) / 2 };
}
function atlasVoisins(o, mes, max) {                                         // structures les plus proches (distance réelle entre sommets échantillonnés)
  const L = atlasMeshes().filter((x) => x !== o && x.userData.anat.cat !== 'repere'), out = [], v = new THREE.Vector3(), w = new THREE.Vector3();
  const ech = (x, k) => { const P = x.geometry.attributes.position, s = Math.max(1, Math.floor(P.count / k)), A = [], M = new THREE.Matrix4().compose(ATLAS.base.get(x) || x.position, x.quaternion, x.scale); for (let i = 0; i < P.count; i += s) A.push(v.fromBufferAttribute(P, i).applyMatrix4(M).clone()); return A; };
  const A = ech(o, 300);
  for (const x of L) { const m2 = ATLAS.fiches['_m_' + x.name] || (ATLAS.fiches['_m_' + x.name] = atlasMesure(x)); if (m2.c.distanceTo(mes.c) - m2.r - mes.r > 12 / ANAT_MM) continue;
    const B = ech(x, 200); let d = 1e9; for (const p of A) for (const q of B) { const e = p.distanceToSquared(q); if (e < d) d = e; }
    out.push({ nom: x.name, distance_mm: +(Math.sqrt(d) * ANAT_MM).toFixed(1) }); }
  void w; return out.sort((p, q) => p.distance_mm - q.distance_mm).slice(0, max || 6);
}
function atlasFiche(nom) {                                                   // fiche de validation d'une structure EXISTANTE ; null si le nom n'existe pas
  const o = atlasTrouver(nom); if (!o) return null; const u = o.userData.anat, base = o.name.replace(/_[GD](_\d+)?$/, ''), mes = atlasMesure(o);
  const tk = atlasTissu(o.name, u.cat), T = ATLAS_TISSUS[tk] || { nom: tk, statut: 'non_documente' }, R = ATLAS_REFS[base] || ATLAS_REFS[o.name.split('_')[0]] || {};
  const voies = typeof REPRO_VOIES !== 'undefined' ? REPRO_VOIES.filter((x) => new RegExp(base.split('_')[0].replace('UTERUS', 'utérus|UTERUS').replace('OVAIRE', 'ovaire|OVAIRE').replace('TROMPE', 'trompe|TROMPE').replace('COL', 'col'), 'i').test(x.destination + ' ' + x.origine + ' ' + x.trajet)).map((x) => x.voie) : [];
  const avf = []; if (!R.reference) avf.push('référence publiée des dimensions'); if (T.statut !== 'mesure') avf.push('propriétés mécaniques (' + T.statut.replace('_', ' ') + ')');
  const hier = /^(UTERUS|COL|OVAIRE|FOLLICULE|CORPS_|TROMPE|FRANGE|LIG_(LARGE|ROND|OVARIEN|SUSPENSEUR|UTEROSACRE|CARDINAL))/.test(o.name) ? 'appareil génital interne' : /^(VESSIE|URET)/.test(o.name) ? 'appareil urinaire' : /^(RECTUM|VALVULE|MESORECTUM|FASCIA_MESO|SPHINCTER_(INTERNE|EXTERNE))/.test(o.name) ? 'rectum et appareil sphinctérien' : { muscle: 'plancher et paroi pelviens', vaisseau: 'vaisseaux', nerf: 'nerfs', lymphe: 'lymphatiques', ligament: 'ligaments et fascias', repere: 'repères', organe: 'organes', rectum: 'rectum' }[u.cat] || u.cat;
  const f = { id: o.name, nom_anatomique: _atlasNom(o.name), categorie: u.cat, hierarchie: hier + ' › ' + _atlasNom(base), cote: /_G(_|$)/.test(o.name) ? 'gauche' : /_D(_|$)/.test(o.name) ? 'droit' : 'médian',
    dimensions: { boite_mm: mes.boite_mm, volume_cm3: mes.volume_cm3, boite_equivalente_mm: mes.boite_equivalente_mm, volume_equivalent_cm3: mes.volume_equivalent_cm3, origine: '[M] mesuré sur le modèle, à son échelle stylisée (× ' + mes.echelle + ') ; « équivalent » = ramené à une taille moyenne' }, coordonnees: { centre_mm: mes.centre_mm, repere: 'x latéral, y vers le haut, z vers l’avant ; origine du module pelvien' },
    orientation: { axe_principal: mes.axe_principal }, geometrie: { sommets: o.geometry.attributes.position.count, type: u.type || '', mobilite: u.commande || '' },
    relations: atlasVoisins(o, mes, 6), tissu: Object.assign({ cle: tk, densite: ATLAS_DENSITE }, T), couches: R.couches || (o.userData.anat.couche ? [o.userData.anat.couche] : null),
    regions: /^TROMPE/.test(o.name) ? atlasRegionsTrompe(u) : R.regions || null, innervation: R.innervation || (voies.length ? 'voies documentées : ' + voies.join(' ; ') : 'non documentée dans le module'), vascularisation: R.vascularisation || null,
    reference: R.reference || null, variantes: R.variantes || 'non documentées ici', approximations: ['géométrie construite (tube, ellipsoïde ou nappe), pas issue d’imagerie', 'distances à l’échelle stylisée du bassin d’Aiko'],
    a_verifier: avf, confiance: R.reference && T.statut === 'mesure' ? 'élevée' : R.reference || T.statut === 'mesure' || T.statut === 'parametre_modele' ? 'moyenne' : 'faible' };
  return f;
}
/* VUES */
function atlasEclater(k) {                                                   // 0 = en place, 1 = éclatée (jusqu'à 60 mm du centre, le long de la direction centre → structure)
  k = Math.max(0, Math.min(1, +k || 0)); ATLAS.eclat = k; const L = atlasMeshes().filter((o) => o.parent === ANAT.groupe); if (!L.length) return 0;
  const C = new THREE.Vector3(); const cs = L.map((o) => { if (!ATLAS.base.has(o)) ATLAS.base.set(o, o.position.clone()); const m = ATLAS.fiches['_m_' + o.name] || (ATLAS.fiches['_m_' + o.name] = atlasMesure(o)); C.add(m.c); return m.c; }); C.multiplyScalar(1 / L.length);
  L.forEach((o, i) => { const d = cs[i].clone().sub(C); if (d.lengthSq() < 1e-12) d.set(0, 1, 0); d.normalize().multiplyScalar(k * 60 / ANAT_MM); o.position.copy(ATLAS.base.get(o)).add(d); });
  return L.length;
}
function _atlasMatPropre(o) { if (!o.userData.atlasPropre) { const m = (o.userData.matNormal || o.material).clone(); o.userData.matNormal = m; o.userData.atlasPropre = { opacity: m.opacity, transparent: m.transparent, depthWrite: m.depthWrite, emissive: m.emissive ? m.emissive.getHex() : null }; } return o.userData.matNormal; }
function atlasTransparence(cible, a) {                                       // cible : catégorie (muscle, organe…) ou début de nom ; a = opacité 0-1
  a = Math.max(0, Math.min(1, +a)); const c = String(cible || '').toLowerCase(), cats = { muscles: 'muscle', organes: 'organe', ligaments: 'ligament', vaisseaux: 'vaisseau', nerfs: 'nerf', ganglions: 'lymphe', reperes: 'repere' };
  const cat = cats[c] || c, pre = String(cible || '').toUpperCase().replace(/\s+/g, '_'); let n = 0;
  for (const o of atlasMeshes()) { if (o.userData.anat.cat !== cat && !o.name.startsWith(pre)) continue; const m = _atlasMatPropre(o), b = o.userData.atlasPropre;
    m.transparent = a < 0.999 || b.transparent; m.opacity = a < 0.999 ? a : b.opacity; m.depthWrite = a < 0.999 ? false : b.depthWrite; m.needsUpdate = true; o.renderOrder = a < 0.999 ? 3 : o.renderOrder; n++; }
  ATLAS.transp[cat] = a; try { anatMateriaux(); } catch (_) {} return n;
}
function atlasSelectionner(nom) {                                            // surbrillance (lueur bleue) + fiche ; null : désélectionner
  if (ATLAS.selection) { const p = atlasTrouver(ATLAS.selection); if (p && p.userData.atlasPropre && p.userData.matNormal.emissive) { p.userData.matNormal.emissive.setHex(p.userData.atlasPropre.emissive || 0); p.userData.matNormal.needsUpdate = true; } ATLAS.selection = null; }
  if (!nom) { try { anatMateriaux(); } catch (_) {} return null; }
  const o = atlasTrouver(nom); if (!o) return null; const m = _atlasMatPropre(o); if (m.emissive) { m.emissive.setHex(0x3355ff); m.emissiveIntensity = 0.6; m.needsUpdate = true; }
  ATLAS.selection = o.name; try { anatMateriaux(); } catch (_) {} return atlasFiche(o.name);
}
function atlasIsoler(nom) {                                                  // n'afficher qu'une structure (et ses sous-structures) ; null : tout réafficher
  const L = atlasMeshes(); if (!nom) { if (ATLAS.vis) for (const o of L) if (ATLAS.vis.has(o)) o.visible = ATLAS.vis.get(o); ATLAS.vis = null; ATLAS.isole = null; return L.length; }
  const o = atlasTrouver(nom); if (!o) return 0; if (!ATLAS.vis) ATLAS.vis = new Map(L.map((x) => [x, x.visible]));
  let n = 0; for (const x of L) { x.visible = x === o || x.name.startsWith(o.name + '_') || x.userData.anat.parent === o.name; if (x.visible) n++; } ATLAS.isole = o.name; return n;   // la structure exacte et ses propres sous-structures
}
/* COMPLÉMENTS DE GÉOMÉTRIE : médulla de chaque ovaire (cœur à 19,2 % de l'épaisseur, données ci-dessus) — sans toucher aux structures existantes */
function atlasCompleter() {
  if (ATLAS.pret || typeof ANAT === 'undefined' || !ANAT.groupe) return false;
  for (const S of ['G', 'D']) { const ov = ANAT.groupe.getObjectByName('OVAIRE_' + S); if (!ov || ANAT.groupe.getObjectByName('OVAIRE_MEDULLA_' + S)) continue;
    const g = ov.geometry.clone(); g.computeBoundingBox(); const c = g.boundingBox.getCenter(new THREE.Vector3()), k = 0.192;
    g.translate(-c.x, -c.y, -c.z).scale(k, k, k).translate(c.x, c.y, c.z);
    const m = (ov.userData.matNormal || ov.material).clone(); if (m.color) m.color.offsetHSL(0.02, -0.1, 0.12);
    const md = new THREE.Mesh(g, m); md.name = 'OVAIRE_MEDULLA_' + S; md.position.copy(ov.position); md.quaternion.copy(ov.quaternion); md.scale.copy(ov.scale); md.renderOrder = ov.renderOrder;
    md.userData.anat = { type: 'fixe', commande: 'passif', cat: 'organe', w: new Float32Array(g.attributes.position.count),   // w : mobilité par sommet (0 = attachée), lue par le mode diagnostic
      couche: 'médulla (19,2 % de l’épaisseur ; à vérifier pour l’âge adulte)', parent: ov.name };
    ov.userData.anat.couche = 'cortex (enveloppe, 80,8 % de l’épaisseur)'; ANAT.groupe.add(md); }
  for (const S of ['G', 'D']) { const l = ANAT.groupe.getObjectByName('LIG_LARGE_' + S); if (l && !l.userData.anat.regions) l.userData.anat.regions = ATLAS_REFS.LIG_LARGE.regions; }   // la trompe garde la segmentation de 22b
  ATLAS.pret = true; try { anatMateriaux(); } catch (_) {} return true;
}
/* commandes : appelées par anatomie() (22) */
function atlasCommande(mode) {
  const m = String(mode || '').trim(); let r;
  if ((r = /^fiche\s+(.+)$/i.exec(m))) { atlasCompleter(); const f = atlasFiche(r[1]); if (!f) return 'Aucune structure nommée « ' + r[1] + ' » (essaie un nom de la liste, par exemple UTERUS, OVAIRE_G, TROMPE_D).';
    const T = f.tissu; return 'Fiche ' + f.id + ' (' + f.nom_anatomique + ', ' + f.hierarchie + ') : boîte ' + f.dimensions.boite_mm.join(' × ') + ' mm' + (f.dimensions.volume_cm3 ? ', ' + f.dimensions.volume_cm3 + ' cm³' : '') + ' [M] ; voisins : ' + f.relations.slice(0, 3).map((v) => v.nom + ' ' + v.distance_mm + ' mm').join(', ')
      + ' ; tissu : ' + T.nom + ' (' + T.statut.replace('_', ' ') + (T.E_kPa != null ? ', E = ' + T.E_kPa + ' kPa' : T.E_MPa != null ? ', E = ' + T.E_MPa + ' MPa' : '') + ') ; confiance ' + f.confiance + (f.a_verifier.length ? ' ; à vérifier : ' + f.a_verifier.join(', ') : '') + '.'; }
  if ((r = /^[ée]clat[ée]e?(?:\s+(\d+(?:[.,]\d+)?))?$/i.exec(m))) { atlasCompleter(); const k = r[1] != null ? parseFloat(r[1].replace(',', '.')) : (ATLAS.eclat > 0 ? 0 : 1); const n = atlasEclater(k > 1 ? k / 100 : k); return k ? 'Vue éclatée (' + Math.round((k > 1 ? k / 100 : k) * 100) + ' %) : ' + n + ' structures écartées du centre.' : 'Vue éclatée refermée : tout est en place.'; }
  if ((r = /^transparen(?:ce|t)\s+(\S+)\s+(\d+(?:[.,]\d+)?)$/i.exec(m))) { atlasCompleter(); let a = parseFloat(r[2].replace(',', '.')); if (a > 1) a /= 100; const n = atlasTransparence(r[1], a); return n ? 'Opacité ' + Math.round(a * 100) + ' % : ' + n + ' structures (' + r[1] + ').' : 'Aucune structure pour « ' + r[1] + ' ».'; }
  if ((r = /^seul(?:e)?\s+(.+)$/i.exec(m))) { atlasCompleter(); const n = atlasIsoler(r[1]); return n ? 'Seule ' + r[1].toUpperCase() + ' est affichée (' + n + ' maillages). « anatomie tout » pour revenir.' : 'Aucune structure nommée « ' + r[1] + ' ».'; }
  if (/^tout$/i.test(m)) { atlasIsoler(null); return 'Toutes les structures sont réaffichées.'; }
  if (/^s[ée]lection\s+off$/i.test(m)) { atlasSelectionner(null); return 'Sélection retirée.'; }
  return null;
}
/* appui court sur une structure (atlas ouvert) : sélection + fiche courte */
(function () {
  if (typeof renderer === 'undefined' || !renderer.domElement) return; const el = renderer.domElement, ray = new THREE.Raycaster(), p = new THREE.Vector2();
  el.addEventListener('pointerdown', (e) => { ATLAS.tap = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  el.addEventListener('pointerup', (e) => {
    const T = ATLAS.tap; ATLAS.tap = null; if (!T || typeof ANAT === 'undefined' || !ANAT.actif || !ANAT.groupe) return;
    if (Math.hypot(e.clientX - T.x, e.clientY - T.y) > 6 || performance.now() - T.t > 350) return;
    const r = el.getBoundingClientRect(); p.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(p, camera);
    const hits = ray.intersectObjects(atlasMeshes().filter((o) => o.visible && o.userData.anat.cat !== 'repere'), false).filter((h) => !ANAT.coupe || ANAT.plan.distanceToPoint(h.point) >= 0);
    if (!hits.length) return; const f = atlasSelectionner(hits[0].object.name);
    if (f && typeof showToast === 'function') showToast(f.nom_anatomique + ' — ' + f.dimensions.boite_mm.join(' × ') + ' mm ; tissu : ' + f.tissu.nom + ' (' + f.tissu.statut.replace('_', ' ') + ')');
  });
})();
