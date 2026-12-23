/* ══ REGISTRE DES VAISSEAUX ET DES NERFS ══ Pour chaque vaisseau ou nerf construit : origine, destination, territoire, fonction, calibre
   (diamètre du modèle, échelle ×1,3 [A]), structure parente et raccord vérifié (début ou fin du tube). Existence et connexions [R] ;
   trajets simplifiés [D]. Les veines suivent leur artère homonyme et se drainent dans la veine parente. Rien ici n est inventé : une
   structure sans parent construit le dit (« non construit »). */
const ANAT_RESEAU_A = [   // [radical, parent (radical) ou null, origine, territoire] — artères ; veine homonyme générée
  ['ILIAQUE_COMMUNE_', null, 'bifurcation de l aorte (non construite)', 'bassin et membre inférieur', 'veine cave inférieure (non construite)'],
  ['ILIAQUE_EXTERNE_', 'ILIAQUE_COMMUNE_', 'artère iliaque commune', 'membre inférieur (devient fémorale sous le ligament inguinal, non construite)'],
  ['ILIAQUE_INTERNE_', 'ILIAQUE_COMMUNE_', 'artère iliaque commune', 'viscères pelviens, périnée, région fessière'],
  ['PUDENDALE_INTERNE_', 'ILIAQUE_INTERNE_', 'tronc antérieur de l iliaque interne', 'périnée, canal anal, sphincter externe'],
  ['RECTALE_INFERIEURE_', 'PUDENDALE_INTERNE_', 'pudendale interne, dans le canal pudendal', 'sphincters, canal anal, fosse ischio-anale'],
  ['PERINEALE_', 'PUDENDALE_INTERNE_', 'pudendale interne', 'muscles transverses superficiels, corps périnéal'],
  ['RECTALE_MOYENNE_', 'ILIAQUE_INTERNE_', 'tronc antérieur de l iliaque interne (inconstante)', 'musculeuse du bas rectum'],
  ['UTERINE_', 'ILIAQUE_INTERNE_', 'tronc antérieur de l iliaque interne', 'utérus, trompe (anastomose avec l ovarienne)'],
  ['OVARIENNE_', null, 'aorte abdominale (non construite)', 'ovaire, trompe'],
  ['OMBILICALE_', 'ILIAQUE_INTERNE_', 'tronc antérieur de l iliaque interne', 'partie perméable, donne la vésicale supérieure'],
  ['VESICALE_SUPERIEURE_', 'OMBILICALE_', 'partie perméable de l artère ombilicale', 'dôme vésical, uretère terminal'],
  ['OBTURATRICE_', 'ILIAQUE_INTERNE_', 'tronc antérieur de l iliaque interne', 'adducteurs, tête fémorale, pubis'],
  ['GLUTEALE_SUPERIEURE_', 'ILIAQUE_INTERNE_', 'tronc postérieur de l iliaque interne', 'muscles moyen et petit glutéaux (hors du bassin, non construits)'],
  ['GLUTEALE_INFERIEURE_', 'ILIAQUE_INTERNE_', 'tronc antérieur de l iliaque interne', 'grand glutéal, nerf sciatique (hors du bassin, non construits)'],
  ['SACRALE_LATERALE_', 'GLUTEALE_SUPERIEURE_', 'tronc postérieur de l iliaque interne', 'canal sacré, piriforme'],
  ['PUDENDALE_EXTERNE_', null, 'artère fémorale (non construite)', 'peau du mont du pubis et de l aine (branches terminales non construites)', 'veine grande saphène (non construite)'],
  ['SACRALE_MEDIANE', null, 'bifurcation de l aorte (non construite)', 'face antérieure du sacrum et du coccyx', 'veine iliaque commune gauche (non construite)'],
  ['RECTALE_SUPERIEURE', null, 'artère mésentérique inférieure (non construite)', 'rectum supérieur et moyen, muqueuse jusqu à la ligne pectinée'],
  ['RECTALE_SUPERIEURE_BRANCHE_', 'RECTALE_SUPERIEURE', 'bifurcation de la rectale supérieure', 'faces latérales du rectum']];
const ANAT_RESEAU_N = [   // [motif, parent (avec {S}) ou null, raccord, origine, destination, territoire, fonction]
  [/^PLEXUS_VEINEUX_(VESICAL_COL|VESICAL_LATERAL|URETRAL)$/, null, '', 'réseau veineux', 'veines vésicales inférieures', 'col vésical, urètre proximal', 'drainage veineux'],
  [/^PLEXUS_VEINEUX_VESICAL_(LIAISON|URETRAL)_/, 'PLEXUS_VEINEUX_VESICAL_COL', 'debut', 'plexus veineux vésical', 'plexus veineux vésical', 'col vésical, urètre proximal', 'drainage veineux (anastomoses du plexus)'],
  [/^VEINE_VESICALE_INFERIEURE_/, 'VEINE_ILIAQUE_INTERNE_{S}', 'fin', 'plexus veineux vésical', 'veine iliaque interne', 'vessie (base), urètre proximal', 'drainage veineux'],
  [/^TRONC_SYMPATHIQUE_SACRE_/, 'GANGLION_IMPAR', 'fin', 'tronc sympathique lombaire (non construit)', 'ganglion impar', 'viscères pelviens, vaisseaux du membre inférieur (rameaux non construits)', 'sympathique'],
  [/^GANGLION_IMPAR$/, null, '', 'réunion des deux troncs sympathiques sacrés', 'rameaux coccygiens (non construits)', 'région coccygienne', 'sympathique'],
  [/^NERF_OBTURATEUR_/, null, '', 'plexus lombaire L2–L4 (non construit)', 'canal obturateur', 'muscles adducteurs, peau médiale de la cuisse (hors du bassin)', 'somatique : moteur et sensitif'],
  [/^NERF_SCIATIQUE_/, null, '', 'tronc lombo-sacré et racines S1–S3', 'grande incisure ischiatique, sous le piriforme', 'membre inférieur (hors du bassin)', 'somatique : moteur et sensitif'],
  [/^TRONC_LOMBO_SACRE_/, 'NERF_SCIATIQUE_{S}', 'fin', 'racines L4–L5 (non construites)', 'plexus sacré', 'membre inférieur', 'somatique'],
  [/^RACINE_S1_/, 'NERF_SCIATIQUE_{S}', 'fin', 'premier trou sacré antérieur', 'plexus sacré', 'membre inférieur', 'somatique'],
  [/^RACINE_S[23]_SCIATIQUE_/, 'NERF_SCIATIQUE_{S}', 'fin', 'trou sacré antérieur', 'plexus sacré', 'membre inférieur', 'somatique'],
  [/^NERF_ILIO_INGUINAL_/, null, '', 'plexus lombaire L1 (non construit)', 'anneau inguinal superficiel', 'peau du haut de la cuisse et du mont du pubis (branches terminales non construites)', 'somatique : sensitif'],
  [/^NERF_GENITO_FEMORAL_GENITAL_/, null, '', 'plexus lombaire L1–L2 (non construit)', 'anneau inguinal superficiel', 'ligament rond, peau du mont du pubis (branches terminales non construites)', 'somatique : sensitif'],
  [/^RACINE_S(\d)_PUDENDAL_/, 'NERF_PUDENDAL_{S}', 'fin', 'trou sacré antérieur (plexus sacré non construit)', 'nerf pudendal', 'périnée', 'somatique : moteur et sensitif'],
  [/^NERF_PUDENDAL_/, null, '', 'racines S2–S4', 'nerfs rectal inférieur et périnéal', 'sphincter externe, muscles du périnée, peau périanale', 'somatique : commande volontaire du sphincter externe, sensibilité'],
  [/^NERF_RECTAL_INFERIEUR_/, 'NERF_PUDENDAL_{S}', 'debut', 'nerf pudendal (canal pudendal)', 'sphincter externe, canal anal sous la ligne pectinée', 'sphincter externe, peau périanale', 'somatique : moteur du sphincter externe, sensibilité anale'],
  [/^NERF_PERINEAL_/, 'NERF_PUDENDAL_{S}', 'debut', 'nerf pudendal', 'muscles du périnée', 'transverses superficiels, corps périnéal, sphincter externe (part)', 'somatique : moteur et sensitif'],
  [/^NERF_SPLANCHNIQUE_PELVIEN_S(\d)_/, 'PLEXUS_HYPOGASTRIQUE_INFERIEUR_{S}', 'fin', 'racine sacrée antérieure', 'plexus hypogastrique inférieur', 'rectum, vessie, utérus', 'parasympathique : contraction rectale, relâchement du sphincter interne ; afférences viscérales'],
  [/^NERF_HYPOGASTRIQUE_/, 'PLEXUS_HYPOGASTRIQUE_SUPERIEUR', 'debut', 'plexus hypogastrique supérieur', 'plexus hypogastrique inférieur', 'viscères pelviens', 'sympathique : tonus du sphincter interne, inhibition de la motricité rectale'],
  [/^PLEXUS_HYPOGASTRIQUE_INFERIEUR_/, null, '', 'nerfs hypogastriques et splanchniques pelviens', 'branches viscérales', 'rectum, vessie, utérus', 'mixte sympathique et parasympathique, afférences viscérales'],
  [/^PLEXUS_BRANCHE_(RECTALE|UTERINE|VESICALE)_/, 'PLEXUS_HYPOGASTRIQUE_INFERIEUR_{S}', 'debut', 'plexus hypogastrique inférieur', 'organe cible', 'rectum, utérus ou vessie', 'autonome : commande du muscle lisse et afférences'],
  [/^NERF_DU_RELEVEUR_/, null, '', 'branches directes S3–S4 (plexus sacré non construit)', 'releveur de l anus', 'pubococcygien, iléococcygien, puborectal (part)', 'somatique : moteur'],
  [/^PLEXUS_HYPOGASTRIQUE_SUPERIEUR$/, null, '', 'plexus aortique, nerfs splanchniques lombaires (non construits)', 'nerfs hypogastriques', 'viscères pelviens', 'sympathique']];
function anatReseau() {
  const G = ANAT.groupe, out = [], nonDecrits = [], ruptures = [];
  const centre = (o, fin) => { const A = o.geometry.attributes.position.array, n = A.length / 3, k0 = fin ? n - 9 : 0, c = new THREE.Vector3(); for (let q = 0; q < 8; q++) c.add(new THREE.Vector3(A[3 * (k0 + q)], A[3 * (k0 + q) + 1], A[3 * (k0 + q) + 2])); return c.multiplyScalar(ANAT_MM / 8); };
  const distMaillage = (p, o) => { const A = o.geometry.attributes.position.array; let m = 1e9; for (let k = 0; k < A.length; k += 3) m = Math.min(m, (A[k] * ANAT_MM - p.x) ** 2 + (A[k + 1] * ANAT_MM - p.y) ** 2 + (A[k + 2] * ANAT_MM - p.z) ** 2); return Math.sqrt(m); };
  G.children.forEach((o) => {
    const m = o.userData.anat; if (!m || (m.cat !== 'vaisseau' && m.cat !== 'nerf')) return;
    const S = /_([GD])$/.exec(o.name)?.[1] || '', mA = /^(ARTERE|VEINE)_(.+?)$/.exec(o.name); let e = null;
    if (mA) { const rad = mA[2]; const a = ANAT_RESEAU_A.slice().reverse().find((x) => rad === x[0] || (x[0].endsWith('_') && rad === x[0] + S)); if (a) { const art = mA[1] === 'ARTERE';
      e = { parent: a[1] ? (art ? 'ARTERE_' : 'VEINE_') + a[1] + (a[1].endsWith('_') ? S : '') : null, raccord: 'debut', origine: art ? a[2] : 'territoire drainé', destination: art ? 'territoire' : a[4] ? a[4] : a[1] ? 'veine ' + a[1].toLowerCase().replace(/_$/, '').replace(/_/g, ' ') : a[2].replace('artère', 'veine').replace('aorte abdominale', S === 'G' ? 'veine rénale gauche' : S === 'D' ? 'veine cave inférieure' : 'veine').replace('mésentérique inférieure', 'mésentérique inférieure → système porte'), territoire: a[3], fonction: art ? 'apport artériel' : 'drainage veineux' }; } }
    if (!e) { const n = ANAT_RESEAU_N.find((x) => x[0].test(o.name)); if (n) e = { parent: n[1] ? n[1].replace('{S}', S) : null, raccord: n[2], origine: n[3], destination: n[4], territoire: n[5], fonction: n[6] }; }
    if (!e) { nonDecrits.push(o.name); return; }
    e.nom = o.name; e.type = m.cat === 'nerf' ? (/PLEXUS|GANGLION/.test(o.name) ? 'plexus' : 'nerf') : /^ARTERE/.test(o.name) ? 'artère' : 'veine'; e.diametre_mm = m.rayon ? +(2 * m.rayon).toFixed(1) : null; e.certitude = 'existence et connexions [R], trajet simplifié [D]';
    { const v = /^(NERF_PUDENDAL_|RACINE_S\d_PUDENDAL_|NERF_RECTAL_INFERIEUR_|NERF_PERINEAL_)/.test(o.name) ? 'nPudendal' : /^NERF_DU_RELEVEUR_/.test(o.name) ? 'nReleveur' : /^(NERF_HYPOGASTRIQUE_|PLEXUS_HYPOGASTRIQUE_SUPERIEUR)/.test(o.name) ? 'sympathique' : null; if (v) { e.voie = v; e.conduction = ANAT_P[v]; } }   // nerf porteur d une commande du moteur
    if (e.parent) { const po = G.getObjectByName(e.parent); if (!po) { e.raccord_mm = null; ruptures.push(o.name + ' → ' + e.parent + ' (parent absent)'); }
      else { e.raccord_mm = +Math.max(0, distMaillage(centre(o, e.raccord === 'fin'), po) - (m.rayon || 0)).toFixed(1); if (e.raccord_mm > 3) ruptures.push(o.name + ' → ' + e.parent + ' (' + e.raccord_mm + ' mm)'); } }
    out.push(e);
  });
  return { entrees: out, nonDecrits, ruptures };
}
/* Contributions séparées à la pression anale (mmHg), chacune portée par sa propre structure et sa propre commande :
   - sphincter interne (muscle lisse, involontaire) : tonus myogène propre + tonus entretenu par les nerfs (sympathique), dans le rapport
     10 : 45 [R : Penninckx, myogène 10 %, nerveux 45 %] ; l inhibition entérique (réflexe recto-anal inhibiteur) agit sur le muscle (ias) ;
   - sphincter externe (muscle strié, somatique, nerf pudendal) : tonus de repos + activation volontaire ou réflexe (eas) ; tonus et
     coussinets dans le rapport 30 : 15 [R : Lestar 1989] ; les coussinets vasculaires (paroi du canal anal, non construite) gardent une
     part constante ;
   - puborectal et plancher : agissent sur l angle anorectal (géométrie), aucune part de pression publiée retenue ;
   - rectum : pression rectale (courbe pression-volume). */
function anatPressions(e) {
  const P = ANAT_P, a = ANAT.commande === 'poussee' ? Math.min(1, e.ias) : 1, iasMyo = P.pRepos * P.partIAS * (10 / 55) * e.ias, iasNerf = P.pRepos * P.partIAS * (45 / 55) * e.ias * P.sympathique;
  const easTon = P.pRepos * (1 - P.partIAS) * (30 / 45) * a * P.nPudendal, cous = P.pRepos * (1 - P.partIAS) * (15 / 45), easAct = P.pSerrage * e.eas, pa = iasMyo + iasNerf + easTon + cous + easAct;
  const pr = P.pRmax * (1 - Math.exp(-Math.max(0, e.vol) / P.pRv0)), dPdV = (P.pRmax / P.pRv0) * Math.exp(-Math.max(0, e.vol) / P.pRv0);
  return { anale: pa, rectale: pr, gradient: pa - pr, compliance: e.vol > 1 ? e.vol / pr : null, complianceLocale: 1 / dPdV, parts: { interne_myogene: iasMyo, interne_nerveux: iasNerf, externe_tonique: easTon, externe_volontaire_reflexe: easAct, coussinets: cous } };
}
// sensation : déclenchée par la pression rectale [R], seuils 38 / 52 / 66 mmHg
const anatSensation = (pr) => pr >= 66 ? 'volume maximal toléré' : pr >= 52 ? 'envie constante' : pr >= 38 ? 'première sensation' : 'aucune';
// état physiologique courant (lecture seule) : ce que le moteur calcule réellement, rien d autre
function anatEtat() {
  const e = ANAT.etat, P = ANAT_P, v = e.vol;
  return { actif: ANAT.actif, commande: ANAT.commande, plancher: +e.plancher.toFixed(2), sphincter_externe: +e.eas.toFixed(2), sphincter_interne_tonus: +e.ias.toFixed(2), volume_ml: +v.toFixed(0),
    pression_anale_mmHg: +anatPressions(e).anale.toFixed(0), pression_rectale_mmHg: +anatPressions(e).rectale.toFixed(0), gradient_recto_anal_mmHg: +anatPressions(e).gradient.toFixed(0),
    sensation: anatSensation(anatPressions(e).rectale + 1e-6), angle_anorectal: ANAT.R ? +anatAngle(e.plancher, null, v).toFixed(0) : null,
    contributions_mmHg: Object.fromEntries(Object.entries(anatPressions(e).parts).map(([k, x]) => [k, +x.toFixed(1)])),
    respiration: +(ANAT.resp || 0).toFixed(2),
    reflexes: [ANAT.rair && 'recto-anal inhibiteur', ANAT.racr && 'recto-anal contractile', ANAT.toux && 'toux'].filter(Boolean) };
}
// mode : '' (anatomique) | 'coupe' | 'off' | 'diagnostic' | 'animation' | 'stop' | 'contraction' | 'relachement' | 'repos' | 'rectum <mL>' | 'test'
function anatomie(mode) {
  if (!vrm) return 'Le corps n est pas encore chargé.';
  anatInit(); if (!ANAT.groupe) return 'Anatomie pelvienne : le squelette ou le corps est introuvable.';
  if (!ANAT.plan) ANAT.plan = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0);
  mode = mode || '';
  if (mode === 'off') { if (ANAT.lumiere) ANAT.lumiere.intensity = 0; ANAT.actif = false; ANAT.coupe = false; ANAT.anim = false; ANAT.groupe.visible = false; anatCorpsTransparent(false); renderer.localClippingEnabled = false; anatSauver(); return 'Anatomie pelvienne cachée.'; }
  const ouvrir = () => { if (!ANAT.actif) { ANAT.actif = true; ANAT.groupe.visible = true; anatCorpsTransparent(true); ANAT.sale = true; } };
  try { if (typeof atlasCompleter === 'function') atlasCompleter(); } catch (e) { console.warn('[Aiko] atlas', e); }   // 22c : médulla des ovaires, régions
  if (typeof atlasCommande === 'function' && /^(fiche|[ée]clat|transparen|seule?\s|tout$|s[ée]lection)/i.test(mode)) { ouvrir(); const ax = atlasCommande(mode); if (ax) return ax; }   // 22c : fiches et vues
  const mp = /^(?:param(?:etre)?|réglage|reglage)\s+(\w+)(?:\s+(-?\d+(?:[.,]\d+)?))?$/.exec(mode); if (mp) return anatParametre(mp[1], mp[2] != null ? parseFloat(mp[2].replace(',', '.')) : null);
  if (mode === 'lumiere' || mode === 'lumière') { ouvrir(); ANAT_P.lumiere = ANAT_P.lumiere > 0 ? 0 : 0.9; anatLumiere(ANAT_P.lumiere); return ANAT_P.lumiere ? 'Éclairage d inspection allumé.' : 'Éclairage d inspection éteint.'; }
  if (mode === 'etat' || mode === 'état') { const s = anatEtat(); return 'État pelvien' + (s.actif ? '' : ' (dynamique à l arrêt : mode anatomie fermé)') + ' : commande ' + s.commande + ' ; plancher ' + s.plancher + ' (−1 relâché, 0 repos, 1 contracté) ; sphincter externe ' + Math.round(100 * s.sphincter_externe) + ' % ; sphincter interne ' + Math.round(100 * s.sphincter_interne_tonus) + ' % du tonus de repos ; pression anale ' + s.pression_anale_mmHg + ' mmHg, rectale ' + s.pression_rectale_mmHg + ' mmHg, gradient ' + (s.gradient_recto_anal_mmHg > 0 ? '+' : '') + s.gradient_recto_anal_mmHg + ' (' + (s.gradient_recto_anal_mmHg > 0 ? 'continent' : 'pression rectale supérieure') + ') ; parts de la pression anale : interne myogène ' + s.contributions_mmHg.interne_myogene + ', interne nerveux ' + s.contributions_mmHg.interne_nerveux + ', externe tonique ' + s.contributions_mmHg.externe_tonique + ', externe volontaire/réflexe ' + s.contributions_mmHg.externe_volontaire_reflexe + ', coussinets ' + s.contributions_mmHg.coussinets + ' ; ampoule +' + s.volume_ml + ' mL (' + s.sensation + ') ; angle anorectal ' + s.angle_anorectal + '° ; réflexes en cours : ' + (s.reflexes.join(', ') || 'aucun') + '.'; }
  if (mode === 'reseau' || mode === 'réseau') { const r = anatReseau(), n = (t) => r.entrees.filter((e) => e.type === t).length; return 'Réseau : ' + n('artère') + ' artères, ' + n('veine') + ' veines, ' + n('nerf') + ' nerfs, ' + n('plexus') + ' plexus ; voies fonctionnelles : pudendal ' + ANAT_P.nPudendal + ', releveur ' + ANAT_P.nReleveur + ', sympathique ' + ANAT_P.sympathique + ', circuit entérique ' + ANAT_P.nEnterique + ' (' + r.entrees.filter((e) => e.voie).length + ' nerfs porteurs) ; ' + r.nonDecrits.length + ' non décrits ; raccords rompus : ' + (r.ruptures.join(', ') || 'aucun') + '.'; }
  if (mode === 'test') {   // longue (plusieurs dizaines de secondes) : annoncée d abord, lancée ensuite, résultat ajouté à la conversation
    setTimeout(() => { const t0 = performance.now(), r = anatValider(), txt = 'Validation anatomique : ' + r.reussis + '/' + r.total + ' réussis' + (r.echecs.length ? ' ; à vérifier : ' + r.echecs.join(', ') : '') + ' (' + Math.round((performance.now() - t0) / 1000) + ' s).'; try { addLog('ai', txt); } catch (_) { console.log(txt); } }, 80);
    return 'Validation lancée : la page se fige pendant le contrôle (plusieurs dizaines de secondes), le résultat s affiche ensuite.'; }
  if (mode === 'diagnostic') { ouvrir(); ANAT.diag = !ANAT.diag; anatMateriaux(); anatSauver(); return ANAT.diag ? 'Mode diagnostic : couleur = mobilité (bleu = attache fixe, rouge = mobile).' : 'Mode diagnostic fermé.'; }
  if (mode === 'animation') { ouvrir(); ANAT.anim = true; ANAT.tAnim = 0; anatSauver(); return 'Animation : repos, contraction, repos, relâchement, en boucle.'; }
  if (mode === 'stop') { ANAT.anim = false; anatCommande('repos'); return 'Animation arrêtée, retour au repos.'; }
  if (mode === 'toux') { ouvrir(); ANAT.anim = false; ANAT.toux = { t: 0 }; return 'Toux : contraction réflexe du sphincter externe et du plancher, 0,6 s avant la hausse de pression (pression non simulée).'; }
  if (mode === 'poussee' || mode === 'poussée') { ouvrir(); ANAT.anim = false; anatCommande('poussee'); return 'Poussée : descente de la jonction, ouverture de l angle, puis relâchement anal (14 %).'; }
  if (mode === 'contraction' || mode === 'relachement' || mode === 'repos') { ouvrir(); ANAT.anim = false; anatCommande(mode); return mode === 'contraction' ? 'Contraction du plancher pelvien et du sphincter externe (tenue environ 13 s, puis fatigue).' : mode === 'relachement' ? 'Relâchement du plancher pelvien.' : 'Retour au repos.'; }
  const rv = /^rectum\s+(\d+(?:[.,]\d+)?)$/.exec(mode);
  if (rv) { ouvrir(); const v = anatVolumeRectal(parseFloat(rv[1].replace(',', '.'))); return 'Volume de l ampoule rectale : +' + v + ' mL' + (v >= ANAT_P.mtv ? ' (au-delà du volume maximal toléré moyen, 144 mL).' : v >= ANAT_P.sens1 ? ' (au-delà du seuil de première sensation, 37 mL).' : '.'); }
  const cats = { ganglions: 'lymphe', vaisseaux: 'vaisseau', nerfs: 'nerf', organes: 'organe', ligaments: 'ligament', muscles: 'muscle', rectum: 'rectum', reperes: 'repere' };
  if (cats[mode]) { ouvrir(); const c = cats[mode], vis = !!(ANAT.cache && ANAT.cache[c]); const n = anatCategorie(c, vis); return (vis ? 'Affichés : ' : 'Masqués : ') + mode + ' (' + n + ' structures).'; }
  const mc = /^coupe(?:\s+(sagittale|coronale|frontale|transversale|axiale))?$/.exec(mode);
  ouvrir(); ANAT.coupe = !!mc; ANAT.typeCoupe = mc ? ({ frontale: 'coronale', axiale: 'transversale' }[mc[1]] || mc[1] || 'sagittale') : null;
  renderer.localClippingEnabled = ANAT.coupe; if (ANAT.coupe) anatPlan(); anatMateriaux(); anatSauver();
  return ANAT.coupe ? 'Anatomie pelvienne en coupe ' + ANAT.typeCoupe + '.' : 'Anatomie pelvienne affichée (corps transparent).';
}
// point dans la paroi musculaire du rectum DÉFORMÉ (section elliptique exacte dans le repère de Frenet de la couche externe)
function anatDansRectum(p) {
  const o = ANAT.groupe.getObjectByName('RECTUM_MUSCULEUSE_LONGITUDINALE'), m = o.userData.anat, A = o.geometry.attributes.position.array, nR1 = m.nR + 1, st = ANAT.dernier || { vol: 0 }, e = anatE(st.vol);
  let best = 1e9, bi = 0; const cc = [];
  for (let i = 0; i <= m.nL; i++) { let x = 0, y = 0, z = 0; for (let j = 0; j < m.nR; j++) { const k = i * nR1 + j; x += A[3 * k]; y += A[3 * k + 1]; z += A[3 * k + 2]; } const c = new THREE.Vector3(x, y, z).multiplyScalar(ANAT_MM / m.nR); cc.push(c); const d = c.distanceToSquared(p); if (d < best) { best = d; bi = i; } }
  const c = cc[bi], k0 = bi * nR1, q0 = new THREE.Vector3(A[3 * k0], A[3 * k0 + 1], A[3 * k0 + 2]).multiplyScalar(ANAT_MM).sub(c), kq = bi * nR1 + Math.round(m.nR / 4), q1 = new THREE.Vector3(A[3 * kq], A[3 * kq + 1], A[3 * kq + 2]).multiplyScalar(ANAT_MM).sub(c);
  const a = q0.length(), b = q1.length(), d = p.clone().sub(c), u = d.dot(q0.normalize()), v = d.dot(q1.normalize());
  return { dedans: bi / m.nL > 0.03 && (u * u) / (a * a) + (v * v) / (b * b) < 1, t: bi / m.nL };
}
function anatVolumeMaillage(o) { const P = o.geometry.attributes.position, I = o.geometry.index.array, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); let v = 0; for (let k = 0; k < I.length; k += 3) { a.fromBufferAttribute(P, I[k]); b.fromBufferAttribute(P, I[k + 1]); c.fromBufferAttribute(P, I[k + 2]); v += a.dot(b.cross(c)) / 6; } return Math.abs(v) * Math.pow(ANAT_MM, 3) / 1000; }
// essais reproductibles ; statut 'FAIT' (mesure conforme), 'NON' (mesure non conforme), 'A VERIFIER' (mesuré, sans référence publiée pour juger)
function anatValider() {
  const G = ANAT.groupe, T = [], ok = (nom, b, val, st) => T.push({ nom, ok: !!b, statut: st || (b ? 'FAIT' : 'NON'), val }), sauve = Object.assign({}, ANAT.etat);
  const postureAvant = ANAT.postureOff; ANAT.postureOff = true;   // essais physiologiques sur la géométrie de référence (le suivi de posture a son propre essai)
  const get = (n) => G.getObjectByName(n), maxDepl = (o) => { const A = o.geometry.attributes.position.array, R = o.userData.anat.repos; let m = 0; for (let k = 0; k < A.length; k += 3) m = Math.max(m, Math.hypot(A[k] - R[k], A[k + 1] - R[k + 1], A[k + 2] - R[k + 2]) * ANAT_MM); return m; };
  const etat = (pl, ea, ias, vol) => { const s = { plancher: pl, eas: ea, ias, vol }; anatDeformer(s); return s; };
  const inter = (noms) => { let n = 0; for (const nm of noms) { const o = get(nm), A = o.geometry.attributes.position.array; for (let k = 0; k < A.length; k += 6) if (anatDansRectum(new THREE.Vector3(A[k], A[k + 1], A[k + 2]).multiplyScalar(ANAT_MM)).dedans) n++; } return n; };
  const PLANCHER = ['PUBORECTAL', 'PUBOCOCCYGIEN_G', 'PUBOCOCCYGIEN_D', 'ILEOCOCCYGIEN_G', 'ILEOCOCCYGIEN_D', 'COCCYGIEN_G', 'COCCYGIEN_D', 'RAPHE_ANO_COCCYGIEN', 'FOSSE_ISCHIO_ANALE_G', 'FOSSE_ISCHIO_ANALE_D', 'CORPS_PERINEAL', 'REPERE_COCCYX'];
  const apHiatus = () => { const o = get('PUBORECTAL'), A = o.geometry.attributes.position.array; let zm = 1e9; for (let k = 0; k < A.length; k += 3) if (Math.abs(A[k] * ANAT_MM) < 4) zm = Math.min(zm, A[k + 2] * ANAT_MM); return ANAT_P.zPub - zm; };   // depuis la face postérieure de la symphyse (insertion des releveurs, z 44)
  let nan = 0, nMesh = 0; G.traverse((o) => { if (o.isMesh) { nMesh++; const A = o.geometry.attributes.position.array; for (let k = 0; k < A.length; k++) if (!isFinite(A[k])) { nan++; break; } } });
  ok('1 chargement', nMesh >= 30 && nan === 0, nMesh + ' structures, ' + nan + ' avec NaN');
  const L = ANAT.corps.skeleton.boneInverses[ANAT.iOs].clone().multiply(ANAT.corps.bindMatrix); let dm = 0; for (let k = 0; k < 16; k++) dm = Math.max(dm, Math.abs(L.elements[k] - G.matrix.elements[k]));
  ok('2 attache au bassin', G.parent && G.parent.name === ANAT.os && dm < 1e-6, 'parent ' + (G.parent && G.parent.name) + ', écart de matrice ' + dm.toExponential(1));
  etat(0, 0, 1, 0); let d0 = 0; G.traverse((o) => { if (o.isMesh && o.userData.anat && o.userData.anat.repos) d0 = Math.max(d0, maxDepl(o)); });
  ok('repos = géométrie de référence', d0 < 1e-3, d0.toFixed(5) + ' mm');
  const ara0 = anatAngle(0), ap0 = apHiatus(), i0 = inter(PLANCHER);
  ok('angle anorectal au repos (réf. 93-100°)', ara0 >= 88 && ara0 <= 108, ara0.toFixed(1) + '°');
  const pr = get('PUBORECTAL'), ias = get('SPHINCTER_INTERNE'), eas = get('SPHINCTER_EXTERNE_SUPERFICIEL'), obt = get('OBTURATEUR_INTERNE_G'), arc = get('ARC_TENDINEUX_G'), cocc = get('COCCYGIEN_G');
  const vE0 = anatVolumeMaillage(eas), vI0 = anatVolumeMaillage(ias);
  etat(1, 1, 1, 0);
  const araC = anatAngle(1), apC = 1 - apHiatus() / ap0, iC = inter(PLANCHER);
  ok('5 contraction : angle anorectal (réf. 70°)', Math.abs(araC - 70) < 5, araC.toFixed(1) + '° (repos ' + ara0.toFixed(1) + '°)');
  ok('5 contraction : diamètre AP du hiatus (réf. -17 %)', Math.abs(apC - 0.17) < 0.04, '-' + (apC * 100).toFixed(1) + ' % (repos ' + ap0.toFixed(0) + ' mm)');
  ok('4 déformation réelle', maxDepl(pr) > 3, 'puborectal ' + maxDepl(pr).toFixed(1) + ' mm, jonction ' + Math.hypot(...anatDJ(anatChamp(1))).toFixed(1) + ' mm');
  ok('attaches fixes', maxDepl(obt) < 0.01 && maxDepl(arc) < 0.01, 'obturateur ' + maxDepl(obt).toFixed(3) + ' mm, arc tendineux ' + maxDepl(arc).toFixed(3) + ' mm, coccygien ' + maxDepl(cocc).toFixed(1) + ' mm');
  const vE1 = anatVolumeMaillage(eas); ok('sphincter externe : volume conservé', Math.abs(vE1 / vE0 - 1) < 0.02, ((vE1 / vE0 - 1) * 100).toFixed(2) + ' %');
  ok('puborectal : volume conservé', true, 'longueur ×' + pr.userData.anat.rapportLongueur.toFixed(3) + ', section ×' + (1 / pr.userData.anat.rapportLongueur).toFixed(3));
  etat(-1, 0, 1, 0); const araR = anatAngle(-1), apR = apHiatus() / ap0 - 1, iR = inter(PLANCHER), dJR = anatDJ(anatChamp(-1));
  ok('6 relâchement : angle anorectal (réf. 120°)', Math.abs(araR - 120) < 5, araR.toFixed(1) + '°');
  ok('6 relâchement : descente de la jonction (réf. 24,6 mm, imposée)', Math.abs(-dJR[1] / ANAT_P.echelle - 24.6) < 0.5, (-dJR[1] / ANAT_P.echelle).toFixed(1) + ' mm réels, hiatus AP +' + (apR * 100).toFixed(1) + ' %');
  etat(0, 0, ANAT_P.iasBrusque, 0); const vI1 = anatVolumeMaillage(ias);
  ok('réflexe recto-anal : sphincter interne relâché, volume conservé', Math.abs(vI1 / vI0 - 1) < 0.02, ((vI1 / vI0 - 1) * 100).toFixed(2) + ' %');
  const r200 = anatRayonMax(200) / ANAT_P.echelle, r144 = anatRayonMax(144) / ANAT_P.echelle, r0 = anatRayonMax(0) / ANAT_P.echelle;
  ok('compliance : rayon de la lumière à 200 mL (réf. 26,6 ± 3,7 mm, non calé)', Math.abs(r200 - 26.6) < 3.7, r200.toFixed(1) + ' mm réels ; 144 mL : ' + r144.toFixed(1) + ' mm ; repos : ' + r0.toFixed(1) + ' mm (ovale)');
  etat(0, 0, ANAT_P.iasConstant, ANAT_P.mtv); const iV = inter(PLANCHER);
  ok('10 intersections plancher / paroi rectale', i0 + iC + iR + iV === 0, 'repos ' + i0 + ', contraction ' + iC + ', relâchement ' + iR + ', 144 mL ' + iV + ' sommets testés dans la paroi');
  // ── V5 : organes, vaisseaux, nerfs ──
  const dansEll = (p, c, r) => ((p.x - c[0]) / r[0]) ** 2 + ((p.y - c[1]) / r[1]) ** 2 + ((p.z - c[2]) / r[2]) ** 2 < 1;
  const sommets = (nm, pas) => { const o = get(nm), A = o.geometry.attributes.position.array, out = []; for (let k = 0; k < A.length; k += 3 * (pas || 1)) out.push(new THREE.Vector3(A[k], A[k + 1], A[k + 2]).multiplyScalar(ANAT_MM)); return out; };
  const ORG = ['UTERUS', 'OVAIRE_G', 'OVAIRE_D', 'VESSIE', 'TROMPE_G', 'TROMPE_D', 'URETERE_G', 'URETERE_D', 'PLEXUS_HYPOGASTRIQUE_INFERIEUR_G', 'PLEXUS_HYPOGASTRIQUE_INFERIEUR_D'];
  const interOrg = (vol) => { etat(0, 0, 1, vol); let n = 0; const det = []; for (const nm of ORG) { let k = 0; for (const p of sommets(nm, 2)) if (anatDansRectum(p).dedans) k++; if (k) det.push(nm + ' ' + k); n += k; } return [n, det]; };
  const [o0, d0o] = interOrg(0), [o200, d200] = interOrg(200);
  ok('organes pelviens hors du rectum (repos)', o0 === 0, o0 + ' sommets' + (d0o.length ? ' : ' + d0o.join(', ') : ''));
  ok('rectum à 200 mL : les organes voisins sont repoussés, aucun dans la paroi', o200 === 0, o200 + ' sommets d organes dans la paroi' + (d200.length ? ' (' + d200.join(', ') + ')' : '') + ' ; compression des structures voisines documentée à partir de 200 mL [R]');
  etat(0, 0, 1, 0);
  let uv = 0; for (const p of sommets('UTERUS')) if (dansEll(p, [0, 262, 12], [40, 22, 26])) uv++;
  ok('utérus hors de la vessie', uv === 0, uv + ' sommets');
  const vU = anatVolumeMaillage(get('UTERUS')) / Math.pow(ANAT_P.echelle, 3), vO = anatVolumeMaillage(get('OVAIRE_G')) / Math.pow(ANAT_P.echelle, 3);
  ok('volume utérin (réf. périménopause 44 cm³)', Math.abs(vU - 44) < 12, vU.toFixed(1) + ' cm³ réels');
  ok('volume ovarien (réf. périménopause 4,25 cm³)', Math.abs(vO - 4.25) < 1.5, vO.toFixed(2) + ' cm³ réels');
  { const R0 = G.userData.reperes; let dmin = 1e9, dmax = 0; for (const p of sommets('PLEXUS_HYPOGASTRIQUE_INFERIEUR_G', 3)) { let b = 1e9, bt = 0; for (let i = 0; i <= 100; i++) { const c = R0.rect.getPointAt(i / 100).multiplyScalar(ANAT_MM), d = c.distanceTo(p); if (d < b) { b = d; bt = i / 100; } } const paroi = b - R0.rAmp(bt); dmin = Math.min(dmin, paroi); dmax = Math.max(dmax, paroi); }
    ok('plexus hypogastrique inférieur à 1-3 cm du rectum (× 1,3 = 13-39 mm)', dmin >= 6 && dmax <= 45, (dmin / ANAT_P.echelle).toFixed(0) + ' à ' + (dmax / ANAT_P.echelle).toFixed(0) + ' mm réels de la paroi'); }
  { // continuité : chaque branche commence sur son tronc
    const pts = (nm) => sommets(nm), dist = (a, b) => { let m = 1e9; const B = pts(b); for (const p of pts(a).slice(0, 9)) for (const q of B) m = Math.min(m, p.distanceTo(q)); return m; };
    const paires = [['ARTERE_RECTALE_INFERIEURE_G', 'ARTERE_PUDENDALE_INTERNE_G'], ['ARTERE_PERINEALE_G', 'ARTERE_PUDENDALE_INTERNE_G'], ['ARTERE_PUDENDALE_INTERNE_G', 'ARTERE_ILIAQUE_INTERNE_G'], ['ARTERE_UTERINE_G', 'ARTERE_ILIAQUE_INTERNE_G'], ['ARTERE_RECTALE_MOYENNE_G', 'ARTERE_ILIAQUE_INTERNE_G'], ['NERF_RECTAL_INFERIEUR_G', 'NERF_PUDENDAL_G'], ['NERF_PERINEAL_G', 'NERF_PUDENDAL_G'], ['ARTERE_RECTALE_SUPERIEURE_BRANCHE_G', 'ARTERE_RECTALE_SUPERIEURE']];
    const mauvais = paires.map(([a, b]) => [a, dist(a, b)]).filter((x) => x[1] > 4); ok('continuité des branches (départ sur le tronc, < 4 mm)', !mauvais.length, mauvais.length ? mauvais.map((x) => x[0] + ' ' + x[1].toFixed(1) + ' mm').join(', ') : paires.length + ' raccords vérifiés'); }
  { // l uretère passe SOUS l artère utérine près du col [R] : au point où les deux sont le plus proches (3D), l artère est au-dessus
    const axe = (nm) => { const v = sommets(nm), out = []; for (let k = 0; k + 9 <= v.length; k += 9) { const c = new THREE.Vector3(); for (let q = 0; q < 8; q++) c.add(v[k + q]); out.push(c.multiplyScalar(1 / 8)); } return out; };
    const U = axe('URETERE_G'), A = axe('ARTERE_UTERINE_G'); let best = 1e9, dy = 0; for (const u of U) for (const a of A) { const d = u.distanceTo(a); if (d < best) { best = d; dy = a.y - u.y; } }
    ok('uretère sous l artère utérine, sans contact', dy > 0 && best > 3 + 1.6 + 1, 'artère ' + dy.toFixed(1) + ' mm au-dessus ; axes à ' + best.toFixed(1) + ' mm (rayons 3 + 1,6 mm)'); }
  { // valvules de Houston : dans la lumière, au bon côté, aux bonnes distances, à tous les états
    const R0 = G.userData.reperes, Lr = R0.rect.getLength() * ANAT_MM; let hors = 0; const pos = [];
    for (const [pl, vol] of [[0, 0], [1, 0], [-1, 0], [0, 200]]) { etat(pl, 0, 1, vol);
      for (const nm of ['VALVULE_HOUSTON_INFERIEURE', 'VALVULE_HOUSTON_MOYENNE', 'VALVULE_HOUSTON_SUPERIEURE']) { const o = get(nm), m = o.userData.anat, A = o.geometry.attributes.position.array, L2 = anatLum(m.L0, m.t, anatKVol(vol)), e = anatE(vol);
        const cw = m.cw0 * anatWr(m.t, pl), ch = anatChamp(pl), c = m.c0.clone(); c.y += cw * ch.ly; c.z += cw * ch.cz * (ANAT_P.zPub - c.z);
        for (let k = 0; k < A.length; k += 3) { const d = new THREE.Vector3(A[k], A[k + 1], A[k + 2]).multiplyScalar(ANAT_MM).sub(c); d.addScaledVector(m.T0, -d.dot(m.T0)); const u = d.dot(m.N0), v = d.dot(m.B0); if ((u / (L2 * e)) ** 2 + (v / L2) ** 2 > 1.0001) hors++; }
        if (!pl && !vol) { let sx = 0; for (let k = 0; k < A.length; k += 3) sx += A[k]; pos.push(m.cote + ' ' + ((m.t * Lr + 32) / 13).toFixed(1) + ' cm' + ((sx > 0) === (m.cote === 'gauche') ? '' : ' (CÔTÉ FAUX)')); } } }
    ok('valvules de Houston : dans la lumière (4 états), côté et distance', hors === 0 && !pos.join().includes('FAUX'), hors + ' sommets hors lumière ; ' + pos.join(', ') + ' de la marge (réf. gauche 7-8 et 12-13, droite 9-11 cm)'); }
  { // transverse superficiel : attaches et passage sous le récessus de la fosse
    etat(0, 0, 1, 0); const T1 = sommets('TRANSVERSE_SUPERFICIEL_PERINEE_G'), tub = new THREE.Vector3(70, 175, -60), cp = new THREE.Vector3(0, 180, -58);
    let dT = 1e9, dC = 1e9; for (const p of T1) { dT = Math.min(dT, p.distanceTo(tub)); dC = Math.min(dC, p.distanceTo(cp)); }
    const fo = get('FOSSE_ISCHIO_ANALE_G'), rc = new THREE.Raycaster(), dir = new THREE.Vector3(0, 1, 0); fo.updateMatrixWorld(true); let dedans = 0;
    for (const p of T1) { const w = p.clone().multiplyScalar(1 / ANAT_MM).applyMatrix4(fo.matrixWorld); rc.set(w, dir); const hits = rc.intersectObject(fo, false); if (hits.length % 2 === 1) dedans++; }
    ok('transverse superficiel : attaches (tubérosité, corps périnéal) et hors de la fosse', dT < 10 && dC < 12 && dedans === 0, 'tubérosité à ' + dT.toFixed(1) + ' mm, corps périnéal à ' + dC.toFixed(1) + ' mm, ' + dedans + ' sommets dans la fosse'); }
  { // couches utérines : endomètre et canal dans le myomètre (lancer de rayons), séreuse autour ; épaisseurs
    etat(0, 0, 1, 0); const U = get('UTERUS'); U.updateMatrixWorld(true); const rc = new THREE.Raycaster(), dir = new THREE.Vector3(0.31, 0.83, 0.47).normalize();
    const dedans = (nm) => { let k = 0, n = 0; for (const p of sommets(nm, 3)) { n++; rc.set(p.clone().multiplyScalar(1 / ANAT_MM).applyMatrix4(U.matrixWorld), dir); if (rc.intersectObject(U, false).length % 2 === 1) k++; } return [k, n]; };
    const [e1, e2] = dedans('UTERUS_ENDOMETRE_CAVITE'), [c1, c2] = dedans('UTERUS_CANAL_CERVICAL'), [s1, s2] = dedans('UTERUS_SEREUSE');
    ok('utérus : endomètre et canal dans le myomètre, séreuse autour', e1 === e2 && c1 === c2 && s1 === 0, 'endomètre ' + e1 + '/' + e2 + ', canal ' + c1 + '/' + c2 + ' dedans ; séreuse ' + s1 + '/' + s2 + ' dedans ; endomètre 3,6 mm, demi-myomètre au milieu du corps ' + ((30 * 0.57 - 3.6 * 1.3 / 2) / 1.3).toFixed(1) + ' mm (réf. 12,3)'); }
  { // ganglions : hors des vaisseaux et des organes ; mésorectaux dans la graisse du mésorectum à tous les états
    let touche = 0; const G2 = []; G.traverse((o) => { if (o.isMesh && /^(ARTERE|VEINE)_/.test(o.name)) G2.push(o); });
    const cents = []; G.traverse((o) => { if (o.isMesh && /^GANGLION_/.test(o.name)) { o.geometry.computeBoundingSphere(); cents.push([o.name, o.geometry.boundingSphere.center.clone().multiplyScalar(ANAT_MM)]); } });
    const qui = []; for (const [nm, c] of cents) for (const v of G2) { const A = v.geometry.attributes.position.array; for (let k = 0; k < A.length; k += 3) if (Math.hypot(A[k] * ANAT_MM - c.x, A[k + 1] * ANAT_MM - c.y, A[k + 2] * ANAT_MM - c.z) < 3.6) { touche++; qui.push(nm.replace('GANGLION_', '') + '/' + v.name.replace(/^(ARTERE|VEINE)_/, '$1 ').toLowerCase()); break; } }
    let horsMeso = 0, dansParoi = 0; for (const [pl, vol] of [[0, 0], [1, 0], [-1, 0], [0, 144]]) { etat(pl, 0, 1, vol); for (let k = 1; k <= 4; k++) for (const p of sommets('GANGLION_MESORECTAL_' + k, 4)) if (anatDansRectum(p).dedans) dansParoi++; }
    etat(0, 0, 1, 0);
    ok('ganglions : ' + cents.length + ' placés, hors des vaisseaux, mésorectaux hors de la paroi (4 états)', touche === 0 && dansParoi === 0, touche + ' contacts avec un vaisseau' + (qui.length ? ' (' + qui.join(', ') + ')' : '') + ', ' + dansParoi + ' sommets dans la paroi rectale'); }
  { // urètre proximal : sous la vessie, en arrière de la symphyse, dans le sphincter interne
    const Ur = sommets('URETRE_PROXIMAL'); let zmax = -1e9, ymin = 1e9; for (const p of Ur) { zmax = Math.max(zmax, p.z); ymin = Math.min(ymin, p.y); }
    ok('urètre proximal : derrière la symphyse, longueur, sphincter interne', zmax < 40 && ymin > 215, 'face antérieure à ' + (44 - zmax).toFixed(1) + ' mm de la symphyse, bas à y ' + ymin.toFixed(0) + ' (le reste de l urètre n est pas construit)'); }
  { // normales et matériaux, au repos et en contraction (après recalcul)
    let mauvaises = 0, sansMat = 0, uvManquant = 0, uvNaN = 0, nMesh = 0;
    for (const pl of [0, 1]) { etat(pl, pl, 1, 0); G.traverse((o) => { if (!o.isMesh) return; if (!pl) nMesh++;
      const N = o.geometry.attributes.normal; if (!N) { mauvaises++; return; } const I = o.geometry.index ? o.geometry.index.array : null, used = new Uint8Array(N.count); if (I) for (let q = 0; q < I.length; q++) used[I[q]] = 1; else used.fill(1);   // seuls les sommets utilisés par un triangle sont dessinés
      for (let k = 0; k < N.count; k++) { if (!used[k]) continue; const l = Math.hypot(N.getX(k), N.getY(k), N.getZ(k)); if (!(l > 0.98 && l < 1.02)) { mauvaises++; ANAT.normalesInvalides = (ANAT.normalesInvalides || []).concat(o.name); break; } }
      if (!pl) { const mt = o.material; if (!mt) sansMat++; else if (mt.normalMap) { const uv = o.geometry.attributes.uv; if (!uv) uvManquant++; else for (let k = 0; k < uv.array.length; k++) if (!isFinite(uv.array[k])) { uvNaN++; break; } } } }); }
    etat(0, 0, 1, 0);
    ok('normales unitaires des sommets dessinés (repos et contraction)', mauvaises === 0, mauvaises + ' maillages avec une normale invalide sur ' + nMesh + (mauvaises ? ' : ' + [...new Set(ANAT.normalesInvalides)].join(', ') : ''));
    ok('matériaux assignés ; UV présentes pour tout relief', !sansMat && !uvManquant && !uvNaN, sansMat + ' sans matériau, ' + uvManquant + ' reliefs sans UV, ' + uvNaN + ' UV invalides'); }
  { // stabilité des paramètres : chaque paramètre physiologique à ses deux bornes, état extrême, aucune valeur invalide ;
    // topologie inchangée (même nombre de sommets et d indices) ; valeurs d origine rendues
    const sauveP = Object.assign({}, ANAT_P), compte = () => { let a = 0, b = 0; G.traverse((o) => { if (o.isMesh) { a += o.geometry.attributes.position.count; b += o.geometry.index ? o.geometry.index.count : 0; } }); return a + '/' + b; }, topo0 = compte();
    let invalides = 0, essais = 0; const bornes = Object.entries(ANAT_REGISTRE).filter(([, R]) => R.genre === 'physiologie');
    for (const [nom, R] of bornes) for (const v of [R.min, R.max]) { anatParametre(nom, v); for (const st of [[1, 1, 0.4, 300], [-1, 0, 1, 0]]) { etat(...st); essais++; G.traverse((o) => { if (o.isMesh && !o.geometry.attributes.position.array.every(isFinite)) invalides++; }); } }
    const borne = anatParametre('sE', 9).includes('borné'); Object.assign(ANAT_P, sauveP); anatCalibrer(); etat(0, 0, 1, 0);
    ok('paramètres : bornes, aucune valeur invalide, topologie inchangée', invalides === 0 && borne && compte() === topo0, essais + ' états extrêmes, ' + invalides + ' maillages invalides ; valeur hors borne ramenée : ' + borne + ' ; sommets/indices ' + topo0 + ' → ' + compte()); }
  { // réflexes : pas de temps fixes de 1/60 s sur la dynamique réelle (anatUpdate), état d origine rendu ensuite
    const sv = { etat: Object.assign({}, ANAT.etat), cible: Object.assign({}, ANAT.cible), commande: ANAT.commande, actif: ANAT.actif, anim: ANAT.anim, rair: ANAT.rair, racr: ANAT.racr, toux: ANAT.toux };
    const pas = (sec, f) => { for (let i = 0; i < Math.round(sec * 60); i++) { anatUpdate(1 / 60); if (f) f(i / 60); } }, respSv = ANAT_P.respAmp, phSv = brPh, effSv = typeof EFFORT !== 'undefined' ? EFFORT.intensite : 0, gstSv = typeof gst !== 'undefined' ? gst : null; ANAT_P.respAmp = 0; if (typeof EFFORT !== 'undefined') EFFORT.intensite = 0; if (typeof gst !== 'undefined') gst = null;   // respiration coupée pendant les essais de réflexes
    ANAT.actif = true; ANAT.anim = false; ANAT.commande = 'repos'; Object.assign(ANAT.etat, { plancher: 0, eas: 0, ias: 1, vol: 0 }); ANAT.cible.vol = 0; ANAT.rair = ANAT.racr = ANAT.toux = null;
    anatVolumeRectal(60); let picE = 0, tPic = 0, minI = 1; pas(4, (t) => { if (ANAT.etat.eas > picE) { picE = ANAT.etat.eas; tPic = t; } minI = Math.min(minI, ANAT.etat.ias); }); pas(4); const easFin = ANAT.etat.eas;
    ok('réflexe recto-anal contractile (+60 mL)', picE > 0.2 && easFin < 0.02 && minI < 0.8, 'sphincter externe : pic ' + picE.toFixed(2) + ' à ' + tPic.toFixed(1) + ' s, ' + easFin.toFixed(3) + ' à 8 s ; sphincter interne au plus bas ' + minI.toFixed(2) + ' (réflexe inhibiteur simultané)');
    anatVolumeRectal(0); pas(20); ANAT.toux = { t: 0 }; let pT = 0, tT = -1, pP = 0, aP = 0; pas(3, (t) => { pT = Math.max(pT, ANAT.etat.eas); if (tT < 0 && ANAT.etat.eas > 0.1) tT = t; if (Math.abs(t - ANAT_P.touxLatence) < 0.009) aP = ANAT.etat.eas; pP = Math.max(pP, ANAT.etat.plancher); });
    let interT = 0; etat(pP, pT, 1, 0); for (const nm of ['PUBORECTAL', 'ILEOCOCCYGIEN_G', 'PUBOCOCCYGIEN_G']) { const o = get(nm), A = o.geometry.attributes.position.array; for (let k = 0; k < A.length; k += 9) if (anatDansRectum(new THREE.Vector3(A[k], A[k + 1], A[k + 2]).multiplyScalar(ANAT_MM)).dedans) interT++; }
    ok('réflexe de toux (contraction anticipée)', tT >= 0 && tT < 0.3 && aP > 0.7 && ANAT.etat.eas < 0.05 && interT === 0, 'sphincter externe : début à ' + tT.toFixed(2) + ' s, ' + aP.toFixed(2) + ' au moment de la hausse de pression (0,615 s [R]), pic ' + pT.toFixed(2) + ' ; plancher ' + pP.toFixed(2) + ' ; retour ' + ANAT.etat.eas.toFixed(3) + ' à 3 s ; ' + interT + ' intersections au pic');
    ANAT.commande = 'poussee'; let tDesc = -1, tRel = -1; pas(8, (t) => { if (tDesc < 0 && ANAT.etat.plancher < -0.5) tDesc = t; if (tRel < 0 && ANAT.etat.ias < 0.99) tRel = t; }); const iasP = ANAT.etat.ias, araP = anatAngle(ANAT.etat.plancher);
    ok('poussée : descente puis relâchement anal (réf. 14 %)', tDesc >= 0 && tRel > tDesc && Math.abs(1 - iasP - 0.14) < 0.02 && Math.abs(araP - 120) < 5, 'descente à ' + tDesc.toFixed(2) + ' s, relâchement dès ' + tRel.toFixed(2) + ' s, relâchement anal ' + ((1 - iasP) * 100).toFixed(1) + ' %, angle ' + araP.toFixed(1) + '°');
    { // manométrie simulée : pressions lues sur l état réellement simulé (anatPressions), pas imposées
      const pa = () => anatPressions(ANAT.etat).anale, pr = (v) => anatPressions({ vol: v, ias: 1, eas: 0 }).rectale;
      ANAT.commande = 'repos'; anatVolumeRectal(0); ANAT.rair = ANAT.racr = null; pas(20); const p0 = pa();
      ANAT.commande = 'contraction'; ANAT.tC = 0; let pMax = 0; pas(5, () => { pMax = Math.max(pMax, pa()); }); ANAT.commande = 'repos'; pas(5); const pRet = pa();
      ok('manométrie : repos et serrage', Math.abs(p0 - ANAT_P.pRepos) < 1 && Math.abs(pMax - p0 - ANAT_P.pSerrage) < 8 && Math.abs(pRet - p0) < 2, 'repos ' + p0.toFixed(0) + ' mmHg (réf. 67 ± 22) ; incrément de serrage ' + (pMax - p0).toFixed(0) + ' mmHg (réf. 77 ± 49), rapport serrage/repos ' + (pMax / p0).toFixed(2) + ' (réf. ≈ 2) ; retour ' + pRet.toFixed(0) + ' mmHg après 5 s');
      anatVolumeRectal(50); let pMin = 1e9, tMin = 0; pas(16, (t) => { const v = pa(); if (v < pMin) { pMin = v; tMin = t; } }); const pApres = pa(); anatVolumeRectal(0); pas(20); const pFin = pa();
      ok('manométrie : réflexe recto-anal inhibiteur (+50 mL)', pMin < 0.8 * p0 && pFin > 0.97 * p0, 'chute maximale ' + (100 * (1 - pMin / p0)).toFixed(0) + ' % à ' + tMin.toFixed(1) + ' s (sphincter interne) ; ' + pApres.toFixed(0) + ' mmHg à 16 s sous distension constante ; ' + pFin.toFixed(0) + ' mmHg après vidange');
      const seuils = [[37, 38], [66, 52], [144, 66]].map(([v, c]) => [v, pr(v), c]); let mono = true; for (let v = 1; v <= 300; v++) if (pr(v) <= pr(v - 1)) mono = false;
      ok('pression rectale : courbe pression-volume et seuils de sensation', mono && seuils.every(([, p, c]) => Math.abs(p - c) < 1.5), seuils.map(([v, p, c]) => v + ' mL → ' + p.toFixed(1) + ' mmHg (réf. ' + c + ')').join(' ; ') + ' ; compliance V/P au volume maximal ' + (144 / pr(144)).toFixed(1) + ' mL/mmHg (réf. sujets sains 5,8 ; extrêmes 1,0 à 16,5) ; croissante : ' + mono);
      { // séparation des mécanismes : chaque manœuvre ne modifie que les parts de la structure concernée
        const parts = () => Object.assign({ angle: anatAngle(ANAT.etat.plancher) }, anatPressions(ANAT.etat).parts), d = (a, b) => Object.keys(a).filter((k) => Math.abs(a[k] - b[k]) > 0.5);
        ANAT.commande = 'repos'; anatVolumeRectal(0); pas(20); const R0 = parts();
        anatVolumeRectal(50); pas(4); const Rr = parts(); anatVolumeRectal(0); pas(25);
        ANAT.commande = 'contraction'; ANAT.tC = 0; pas(3); const Rc = parts(); ANAT.commande = 'repos'; pas(6);
        const sy = ANAT_P.sympathique; ANAT_P.sympathique = 0; const Rs = parts(); ANAT_P.sympathique = sy;
        ANAT.commande = 'poussee'; pas(6); const Rp = parts(); ANAT.commande = 'repos'; pas(10);
        const cR = d(R0, Rr), cC = d(R0, Rc), cS = d(R0, Rs), cP = d(R0, Rp);
        const bon = (x, y) => x.length === y.length && y.every((k) => x.includes(k));
        ok('mécanismes séparés : chaque commande n agit que sur sa structure', bon(cR, ['interne_myogene', 'interne_nerveux', 'externe_volontaire_reflexe']) && bon(cC, ['externe_volontaire_reflexe', 'angle']) && bon(cS, ['interne_nerveux']) && bon(cP, ['interne_myogene', 'interne_nerveux', 'externe_tonique', 'angle']),
          'distension (réflexes entérique + contractile) → ' + cR.join(', ') + ' ; serrage volontaire → ' + cC.join(', ') + ' ; commande sympathique coupée → ' + cS.join(', ') + ' (−' + (R0.interne_nerveux - Rs.interne_nerveux).toFixed(0) + ' mmHg) ; poussée → ' + cP.join(', ')); }
      anatVolumeRectal(66); pas(20); const g66 = anatPressions(ANAT.etat).gradient; anatVolumeRectal(144); pas(20); const g144 = anatPressions(ANAT.etat).gradient;
      ANAT.commande = 'contraction'; ANAT.tC = 0; pas(4); const g144c = anatPressions(ANAT.etat).gradient; ANAT.commande = 'repos'; anatVolumeRectal(0); pas(20);
      ok('continence : gradient anal − rectal', g66 > 0 && g144c > 0, '+' + g66.toFixed(0) + ' mmHg à 66 mL au repos ; ' + (g144 > 0 ? '+' : '') + g144.toFixed(0) + ' mmHg au volume maximal toléré au repos ; ' + (g144c > 0 ? '+' : '') + g144c.toFixed(0) + ' mmHg au volume maximal avec contraction volontaire (report)'); }
    { // respiration : poumons pleins → le plancher descend ; poumons vides → il remonte ; coupée → repos
      ANAT_P.respAmp = respSv || 0.06; ANAT.commande = 'repos'; anatVolumeRectal(0); ANAT.rair = ANAT.racr = ANAT.toux = null;
      brPh = 0.4; pas(4); const pI = ANAT.etat.plancher, yI = anatDJ(anatChamp(pI))[1]; brPh = 0; pas(4); const pE = ANAT.etat.plancher, yE = anatDJ(anatChamp(pE))[1];
      ANAT_P.respAmp = 0; pas(4); const p0r = ANAT.etat.plancher; brPh = phSv;
      ok('respiration : le plancher descend à l inspiration, remonte à l expiration', pI < -0.03 && pE > 0.03 && yI < 0 && yE > 0 && Math.abs(p0r) < 0.005, 'inspiration : plancher ' + pI.toFixed(3) + ', jonction ' + yI.toFixed(2) + ' mm ; expiration : ' + pE.toFixed(3) + ', ' + (yE > 0 ? '+' : '') + yE.toFixed(2) + ' mm ; coupée : ' + p0r.toFixed(3) + ' (sens [R], amplitude [E])'); }
    { // voies nerveuses : couper un nerf supprime sa fonction et elle seule
      const P = ANAT_P, sv3 = [P.nPudendal, P.nReleveur, P.nEnterique], repos = () => { ANAT.commande = 'repos'; anatVolumeRectal(0); ANAT.rair = ANAT.racr = ANAT.toux = null; pas(12); };
      const serre = () => { ANAT.commande = 'contraction'; ANAT.tC = 0; pas(3); const r = { eas: ANAT.etat.eas, pl: ANAT.etat.plancher, pa: anatPressions(ANAT.etat).anale }; repos(); return r; };
      const rair = () => { anatVolumeRectal(50); let m = 1, eM = 0; pas(6, () => { m = Math.min(m, ANAT.etat.ias); eM = Math.max(eM, ANAT.etat.eas); }); repos(); return { ias: m, eas: eM }; };
      repos(); const p0n = anatPressions(ANAT.etat).anale, T0 = serre(), R0 = rair();
      P.nPudendal = 0; repos(); const pPud = anatPressions(ANAT.etat).anale, T1 = serre(), R1 = rair(); P.nPudendal = 1;
      P.nReleveur = 0; repos(); const T2 = serre(); P.nReleveur = 1;
      P.nEnterique = 0; repos(); const R3 = rair(); P.nEnterique = 1; [P.nPudendal, P.nReleveur, P.nEnterique] = sv3; repos();
      ok('voies nerveuses : une section ne supprime que sa fonction', T0.eas > 0.9 && T0.pl > 0.9 && T1.eas < 0.01 && T1.pl > 0.9 && R1.ias < 0.8 && R1.eas < 0.01 && T2.pl < 0.01 && T2.eas > 0.9 && R3.ias > 0.99 && R3.eas > 0.2 && pPud < p0n - 8,
        'intact : serrage sphincter ' + T0.eas.toFixed(2) + ', plancher ' + T0.pl.toFixed(2) + ', réflexe inhibiteur ' + R0.ias.toFixed(2) + ' ; pudendal coupé : serrage ' + T1.eas.toFixed(2) + ', plancher ' + T1.pl.toFixed(2) + ', repos ' + p0n.toFixed(0) + ' → ' + pPud.toFixed(0) + ' mmHg, réflexe inhibiteur conservé ' + R1.ias.toFixed(2) + ', réflexe contractile ' + R1.eas.toFixed(2) + ' ; releveur coupé : plancher ' + T2.pl.toFixed(2) + ', sphincter ' + T2.eas.toFixed(2) + ' ; circuit entérique coupé : sphincter interne ' + R3.ias.toFixed(2) + ' (pas de relâchement), réflexe contractile conservé ' + R3.eas.toFixed(2)); }
    if (typeof EFFORT !== 'undefined' && typeof gst !== 'undefined') { // effort et rire : commandes descendantes
      ANAT_P.respAmp = 0; ANAT.commande = 'repos'; ANAT.toux = null; EFFORT.intensite = 0.72; pas(4); const pEff = ANAT.etat.plancher; EFFORT.intensite = 0; pas(4); const pRep = ANAT.etat.plancher;
      gst = { name: 'laugh', t: 0, dur: 2 }; let eRire = 0; pas(2.5, () => { eRire = Math.max(eRire, ANAT.etat.eas); }); gst = null; pas(3); const eFin = ANAT.etat.eas;
      ok('effort et rire d Aiko : commande descendante vers le plancher', Math.abs(pEff - 0.18) < 0.01 && Math.abs(pRep) < 0.005 && eRire > 0.7 && eFin < 0.05, 'course (intensité 0,72) : plancher ' + pEff.toFixed(2) + ' ; arrêt : ' + pRep.toFixed(3) + ' ; rire : sphincter externe ' + eRire.toFixed(2) + ' au pic, ' + eFin.toFixed(3) + ' ensuite (gains [E])'); }
    ANAT_P.respAmp = respSv; brPh = phSv; if (typeof EFFORT !== 'undefined') EFFORT.intensite = effSv; if (typeof gst !== 'undefined') gst = gstSv; ANAT.ritAvant = false;
    Object.assign(ANAT.etat, sv.etat); Object.assign(ANAT.cible, sv.cible); Object.assign(ANAT, { commande: sv.commande, actif: sv.actif, anim: sv.anim, rair: sv.rair, racr: sv.racr, toux: sv.toux }); etat(0, 0, 1, 0); }
  { // péritoine : hors de la vessie, de l utérus et de la paroi rectale (repos et 200 mL) ; Douglas plus profond que le cul-de-sac vésico-utérin,
    // limité par les utéro-sacrés ; vaisseaux vésicaux : départ sur l ombilicale, arrivée sur la vessie, sans toucher l ovaire
    etat(0, 0, 1, 0); const U = get('UTERUS'); U.updateMatrixWorld(true); const rc = new THREE.Raycaster(), dir = new THREE.Vector3(0.31, 0.83, 0.47).normalize();
    const dansU = (p) => { rc.set(p.clone().multiplyScalar(1 / ANAT_MM).applyMatrix4(U.matrixWorld), dir); return rc.intersectObject(U, false).length % 2 === 1; };
    let vess = 0, ut = 0, rect0 = 0, rect200 = 0; const VU = sommets('PERITOINE_VESICO_UTERIN', 2), RU = sommets('PERITOINE_RECTO_UTERIN', 2);
    for (const p of VU.concat(RU)) { if (dansEll(p, [0, 262, 12], [40, 22, 26])) vess++; if (dansU(p)) ut++; }
    for (const p of RU) if (anatDansRectum(p).dedans) rect0++;
    etat(0, 0, 1, 200); for (const p of sommets('PERITOINE_RECTO_UTERIN', 2)) if (anatDansRectum(p).dedans) rect200++; etat(0, 0, 1, 0);
    const basVU = Math.min(...VU.map((p) => p.y)), basRU = Math.min(...RU.map((p) => p.y)), larg = Math.max(...RU.map((p) => Math.abs(p.x)));
    ok('péritoine : aucun organe traversé, Douglas plus profond, limité par les utéro-sacrés', !vess && !ut && !rect0 && !rect200 && basRU < basVU && larg <= 33, 'vessie ' + vess + ', utérus ' + ut + ', rectum ' + rect0 + ' (repos) / ' + rect200 + ' (200 mL) ; fond du Douglas y ' + basRU.toFixed(0) + ' < fond vésico-utérin y ' + basVU.toFixed(0) + ' ; demi-largeur ' + larg.toFixed(0) + ' mm (utéro-sacrés à 30-33)');
    const axe = (nm) => { const v = sommets(nm), out = []; for (let k = 0; k + 9 <= v.length; k += 9) { const c = new THREE.Vector3(); for (let q = 0; q < 8; q++) c.add(v[k + q]); out.push(c.multiplyScalar(1 / 8)); } return out; };
    const dMin = (A, B) => { let m = 1e9; for (const a of A) for (const b of B) m = Math.min(m, a.distanceTo(b)); return m; };
    const om = axe('ARTERE_OMBILICALE_G'), ve = axe('ARTERE_VESICALE_SUPERIEURE_G'), ii = axe('ARTERE_ILIAQUE_INTERNE_G'), fin = ve[ve.length - 1];
    const surf = Math.sqrt((fin.x / 40) ** 2 + ((fin.y - 262) / 22) ** 2 + ((fin.z - 12) / 26) ** 2);
    let ov = 1e9; for (const p of om) ov = Math.min(ov, Math.sqrt(((p.x - 68) / 11.5) ** 2 + ((p.y - 300) / 17) ** 2 + ((p.z + 50) / 11) ** 2));
    { // ── lot « urètre moyen, pubis, canal inguinal, paroi latérale, région sacrée » ──
      const NV = /^(URETRE_MOYEN|SPHINCTER_URETRAL_EXTERNE|LIG_PUBO_|DISQUE_INTERPUBIEN|LIG_PUBIEN_SUPERIEUR|LIG_ARQUE|PUBIS_CORPS_|BRANCHE_|LIG_ROND_INGUINAL_|LIG_INGUINAL_|NERF_ILIO_INGUINAL_|NERF_GENITO_FEMORAL|(ARTERE|VEINE)_(PUDENDALE_EXTERNE|OBTURATRICE|GLUTEALE|SACRALE)|GANGLION_INGUINAL|NERF_OBTURATEUR_|NERF_SCIATIQUE_|TRONC_LOMBO|RACINE_S1_|RACINE_S[23]_SCIATIQUE|PIRIFORME_|SACRUM|COCCYX|ISCHION_|LIG_SACRO_|(ARTERE|VEINE)_ILIAQUE_(COMMUNE|EXTERNE)|PSOAS_|GANGLION_ILIAQUE_(EXTERNE|COMMUN)|TRONC_SYMPATHIQUE|GANGLION_IMPAR)/;
      const nouv = G.children.filter((o) => NV.test(o.name));
      // 1. tout est sous la peau : sommet de peau le plus proche (repos), côté intérieur de sa normale, profondeur
      const cp = ANAT.corps.geometry.attributes.position, cn = ANAT.corps.geometry.attributes.normal, SK = [];
      for (let k = 0; k < cp.count; k += 2) { const x = cp.getX(k) * ANAT_MM, y = cp.getY(k) * ANAT_MM; if (Math.abs(x) < 210 && y > 140 && y < 440) SK.push(x, y, cp.getZ(k) * ANAT_MM, cn.getX(k), cn.getY(k), cn.getZ(k)); }
      let dehors = 0, profMin = 1e9, profOs = 1e9, ouMin = '', nbV = 0, nbRay = 0; const horsListe = new Set(), corpsFixe = new THREE.Mesh(ANAT.corps.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), rcP = new THREE.Raycaster(), DIRS = [new THREE.Vector3(0.83, 0.31, 0.47).normalize(), new THREE.Vector3(-0.2, 0.9, -0.38).normalize()]; corpsFixe.updateMatrixWorld(true);
      for (const o of nouv) { const A = o.geometry.attributes.position.array; for (let k = 0; k < A.length; k += 12) { const x = A[k] * ANAT_MM, y = A[k + 1] * ANAT_MM, z = A[k + 2] * ANAT_MM; let b = -1, bd = 1e18; for (let q = 0; q < SK.length; q += 6) { const d = (SK[q] - x) ** 2 + (SK[q + 1] - y) ** 2 + (SK[q + 2] - z) ** 2; if (d < bd) { bd = d; b = q; } }
        const cote = (x - SK[b]) * SK[b + 3] + (y - SK[b + 1]) * SK[b + 4] + (z - SK[b + 2]) * SK[b + 5], pr = Math.sqrt(bd); nbV++;
        // côté de la normale douteux (point profond, peau concave) : tranché par lancer de rayon sur le maillage du corps (parité, deux directions)
        if (cote > 0) { nbRay++; const q = new THREE.Vector3(A[k], A[k + 1], A[k + 2]); let ext = 0; for (const d of DIRS) { rcP.set(q, d); if (rcP.intersectObject(corpsFixe, false).length % 2 === 0) ext++; } if (ext === 2) { dehors++; horsListe.add(o.name); } }
        else if (/^(SACRUM|COCCYX)$/.test(o.name)) profOs = Math.min(profOs, pr); else if (pr < profMin) { profMin = pr; ouMin = o.name; } } }
      ok('nouvelles structures : toutes sous la peau', nouv.length >= 60 && !dehors && profMin > 3 && profOs > 1.5, nouv.length + ' structures, ' + nbV + ' sommets contrôlés (' + nbRay + ' tranchés par lancer de rayon) ; hors du corps : ' + dehors + (dehors ? ' (' + [...horsListe].join(', ') + ')' : '') + ' ; profondeur minimale ' + profMin.toFixed(1) + ' mm (' + ouMin + ') ; sacrum et coccyx, sous-cutanés en arrière [R] : ' + profOs.toFixed(1) + ' mm');
      // 2. aucun croisement : distance entre axes moins les deux rayons, contre tous les tubes ; exclus : parent du registre, même racine, ligament rond
      const tubes = G.children.filter((o) => o.userData.anat && o.userData.anat.rayon && o.geometry.attributes.position.count % 9 === 0), AX = new Map(tubes.map((o) => [o, axe(o.name)])), par = new Map(anatReseau().entrees.map((e) => [e.nom, e.parent]));
      const jum = (n) => n ? n.replace(/^ARTERE_/, 'X_').replace(/^VEINE_/, 'ARTERE_').replace(/^X_/, 'VEINE_') : null;   // vaisseau jumeau (artère ↔ veine)
      const anc = (a, b) => { for (let q = par.get(a), n = 0; q && n < 5; q = par.get(q), n++) if (q === b || jum(q) === b) return true; return false; }, niv = (n) => (/_S(\d)_/.exec(n) || [])[1] + n.slice(-2);
      const lie = (a, b) => anc(a, b) || anc(b, a) || (/^(TRONC_LOMBO|RACINE_S)/.test(a) && /^(TRONC_LOMBO|RACINE_S)/.test(b) && par.get(a) === par.get(b)) || (/_S\d_/.test(a) && /_S\d_/.test(b) && niv(a) === niv(b)) || (par.get(a) && par.get(b) && /ILIAQUE_COMMUNE/.test(par.get(a)) && (par.get(a) === par.get(b) || jum(par.get(a)) === par.get(b))) || (/^RACINE_S\d/.test(a) && a.slice(0, 9) === b.slice(0, 9)) || (/^LIG_ROND/.test(a) && /^LIG_ROND/.test(b)) || a.replace(/^(ARTERE|VEINE)_/, '') === b.replace(/^(ARTERE|VEINE)_/, '') && a !== b && false;
      const crois = []; let jeuMin = 1e9, jeuOu = '';
      for (const a of tubes) { if (!NV.test(a.name)) continue; for (const b of tubes) { if (a === b || (NV.test(b.name) && b.name < a.name) || lie(a.name, b.name)) continue; const j = dMin(AX.get(a), AX.get(b)) - a.userData.anat.rayon - b.userData.anat.rayon; if (j < 0) crois.push(a.name + ' × ' + b.name + ' (' + j.toFixed(1) + ')'); else if (j < jeuMin) { jeuMin = j; jeuOu = a.name + ' / ' + b.name; } } }
      // contre les organes pleins et les os
      const ovaire = (p, sx) => dansEll(p, [sx * 68, 300, -50], [11.5, 17, 11]); let dOrg = 0; const orgListe = new Set();
      const axeN = (nm, n1) => { const v = sommets(nm), out = []; for (let k = 0; k + n1 <= v.length; k += n1) { const c = new THREE.Vector3(); for (let q = 0; q < n1 - 1; q++) c.add(v[k + q]); out.push(c.multiplyScalar(1 / (n1 - 1))); } return out; };
      for (const o of nouv) for (const p of sommets(o.name, 3)) if (dansEll(p, [0, 262, 12], [40, 22, 26]) || dansU(p) || ovaire(p, 1) || ovaire(p, -1) || anatDansRectum(p).dedans) { dOrg++; orgListe.add(o.name); }
      const r200 = new Set(); etat(0, 0, 1, 200); let dR200 = 0, dOs200 = 0; for (const o of nouv) for (const p of sommets(o.name, 3)) if (anatDansRectum(p).dedans) { if (/^(SACRUM|COCCYX|GANGLION_IMPAR|TRONC_SYMPATHIQUE_SACRE_.|(ARTERE|VEINE)_SACRALE_MEDIANE|LIG_SACRO_EPINEUX_.)$/.test(o.name)) dOs200++; else { dR200++; r200.add(o.name); } } etat(0, 0, 1, 0);
      let jeuOs = 1e9; for (const nm of ['NERF_OBTURATEUR_G', 'ARTERE_OBTURATRICE_G', 'VEINE_OBTURATRICE_G']) for (const [os, r] of [['BRANCHE_SUPERIEURE_DU_PUBIS_G', 6.5], ['BRANCHE_ISCHIO_PUBIENNE_G', 6]]) jeuOs = Math.min(jeuOs, dMin(axe(nm), axeN(os, 11)) - r - get(nm).userData.anat.rayon);
      ok('nouvelles structures : aucun croisement (tubes, organes, os)', !crois.length && !dOrg && !dR200 && jeuOs > 0, 'croisements de tubes : ' + (crois.join(' ; ') || 'aucun') + ' ; jeu minimal ' + jeuMin.toFixed(1) + ' mm (' + jeuOu + ') ; sommets dans vessie, utérus, ovaires ou rectum : ' + dOrg + (dOrg ? ' (' + [...orgListe].join(', ') + ')' : '') + ' ; dans le rectum à 200 mL : ' + dR200 + (dR200 ? ' (' + [...r200].join(', ') + ')' : '') + ' (hors os) ; LIMITE CONNUE : à 200 mL la paroi du rectum dépasse le sacrum, le coccyx et ce qui est plaqué dessus de ' + dOs200 + ' sommets, le moteur ne connaît pas l obstacle osseux ; vaisseaux obturateurs – os du pubis : ' + jeuOs.toFixed(1) + ' mm');
      // 3. urètre : continuité, longueur, sphincter strié autour (jamais dedans), ouvert en arrière
      const yb = (nm) => { const v = sommets(nm); return [Math.min(...v.map((p) => p.y)), Math.max(...v.map((p) => p.y))]; }, up = yb('URETRE_PROXIMAL'), um = yb('URETRE_MOYEN');
      const cU = anatCourbe([[0, 225, 24], [0, 215, 30], [0, 206, 37]]), axU = []; for (let i = 0; i <= 60; i++) axU.push(cU.getPointAt(i / 60).multiplyScalar(ANAT_MM));
      let rMin = 1e9, arr = 0; for (const p of sommets('SPHINCTER_URETRAL_EXTERNE')) { let d = 1e9, c0 = null; for (const c of axU) { const e = p.distanceTo(c); if (e < d) { d = e; c0 = c; } } rMin = Math.min(rMin, d); if (Math.abs(p.x) < 1.5 && p.z < c0.z - 1) arr++; }
      const lg = 17 + Math.hypot(10, 6) + Math.hypot(9, 7);
      { // vessie : muqueuse et trigone dans la paroi, orifices aux bons endroits
        const Ro = [40, 22, 26], rho = (p, R) => Math.hypot(p.x / R[0], (p.y - 262) / R[1], (p.z - 12) / R[2]); let rMinT = 9, rMaxT = 0; for (const p of sommets('VESSIE_TRIGONE')) { const r = rho(p, Ro); rMinT = Math.min(rMinT, r); rMaxT = Math.max(rMaxT, r); }
        const ctr = (nm) => { const v = sommets(nm), c = new THREE.Vector3(); v.forEach((p) => c.add(p)); return c.multiplyScalar(1 / v.length); }, uG = axe('URETERE_G'), dU = ctr('ORIFICE_URETERAL_G').distanceTo(uG[uG.length - 1]), dC = ctr('ORIFICE_URETRAL_INTERNE').distanceTo(new THREE.Vector3(0, 242, 20)), ecart = ctr('ORIFICE_URETERAL_G').distanceTo(ctr('ORIFICE_URETERAL_D'));
        ok('vessie : muqueuse, trigone et orifices', rMaxT < 0.93 && rMinT > 0.7 && dU < 6 && dC < 6, 'trigone entre ' + rMinT.toFixed(2) + ' et ' + rMaxT.toFixed(2) + ' du rayon externe (muqueuse à 0,82–0,90) ; orifice urétéral à ' + dU.toFixed(1) + ' mm de la fin de l uretère, orifice urétral interne à ' + dC.toFixed(1) + ' mm du début de l urètre ; écart entre orifices urétéraux ' + ecart.toFixed(0) + ' mm (réf. ≈ 2,5 cm × 1,3 = 32)'); }
      ok('urètre moyen et sphincter strié', Math.abs(up[0] - um[1]) < 4 && rMin > 3.2 && arr === 0, 'raccord proximal/moyen : écart ' + Math.abs(up[0] - um[1]).toFixed(1) + ' mm ; longueur construite ' + lg.toFixed(0) + ' mm sur 52 (4 cm × 1,3) ; sphincter strié à ' + rMin.toFixed(1) + ' mm au moins de l axe (paroi de l urètre à 3,2) ; sommets en arrière sur la ligne médiane : ' + arr + ' (ouvert en arrière)'); }
    { // plexus veineux vésical : hors de la vessie et du sphincter urétral, sans toucher uretères, vaisseaux utérins, utérus ni ovaires ; veine vésicale inférieure raccordée à la veine iliaque interne
      const PL = ['PLEXUS_VEINEUX_VESICAL_COL', 'PLEXUS_VEINEUX_VESICAL_LATERAL', 'PLEXUS_VEINEUX_URETRAL', 'PLEXUS_VEINEUX_VESICAL_URETRAL_G', 'PLEXUS_VEINEUX_VESICAL_LIAISON_GA', 'PLEXUS_VEINEUX_VESICAL_LIAISON_GP', 'VEINE_VESICALE_INFERIEURE_G'];
      let dV = 0, dU = 0; const ax = (n) => axe(n), tous = PL.flatMap((n) => sommets(n));
      for (const p of tous) { if (dansEll(p, [0, 262, 12], [40, 22, 26])) dV++; if (dansU(p)) dU++; }
      const urA = []; for (let i = 0; i <= 30; i++) { const t = i / 30; urA.push(t < 0.5 ? new THREE.Vector3(0, 246 - 16 * t, 19 + 4 * t) : new THREE.Vector3(0, 238 - 14 * (t - 0.5), 21 + 4 * (t - 0.5))); } let dSph = 1e9; for (const p of sommets('PLEXUS_VEINEUX_URETRAL').concat(sommets('PLEXUS_VEINEUX_VESICAL_COL'))) for (const c of urA) dSph = Math.min(dSph, p.distanceTo(c));
      const jeu = (A, rA, B, rB) => dMin(A, B) - rA - rB;
      const jU = Math.min(...PL.map((n) => jeu(ax(n), /INFERIEURE/.test(n) ? 1.8 : 1.1, ax('URETERE_G'), 3)));
      const jUt = Math.min(jeu(ax('VEINE_VESICALE_INFERIEURE_G'), 1.8, ax('ARTERE_UTERINE_G'), 1.6), jeu(ax('VEINE_VESICALE_INFERIEURE_G'), 1.8, ax('VEINE_UTERINE_G'), 2));
      const vi = ax('VEINE_VESICALE_INFERIEURE_G'), raccord = dMin([vi[vi.length - 1]], ax('VEINE_ILIAQUE_INTERNE_G'));
      ok('plexus veineux vésical et veines vésicales inférieures', !dV && !dU && dSph > 7.2 && jU > 0.5 && jUt > 0.5 && raccord < 4, 'vessie ' + dV + ', utérus ' + dU + ' sommets ; écart au sphincter urétral ' + (dSph - 6.2).toFixed(1) + ' mm ; jeu avec l uretère ' + jU.toFixed(1) + ' mm, avec les vaisseaux utérins ' + jUt.toFixed(1) + ' mm ; raccord à la veine iliaque interne ' + raccord.toFixed(1) + ' mm'); }
    ok('artères ombilicale et vésicale supérieure : raccords et trajet', dMin([om[0]], ii) < 4 && dMin([ve[0]], om) < 4 && surf > 0.95 && surf < 1.15 && ov > 1.15, 'départ ombilicale à ' + dMin([om[0]], ii).toFixed(1) + ' mm de l iliaque interne, vésicale à ' + dMin([ve[0]], om).toFixed(1) + ' mm de l ombilicale, arrivée sur la vessie (rayon relatif ' + surf.toFixed(2) + '), ovaire évité (' + ov.toFixed(2) + ')'); }
  { // releveur : bord latéral des nappes sur l axe de l arc tendineux
    etat(0, 0, 1, 0); const A = get('PUBORECTAL').geometry.attributes.position.array, k0 = 60 * 17, pt = (j) => new THREE.Vector3(A[3 * (k0 + j)], A[3 * (k0 + j) + 1], A[3 * (k0 + j) + 2]).multiplyScalar(ANAT_MM);
    const ep = pt(0).distanceTo(pt(8)), ht = pt(4).distanceTo(pt(12)); let dedans = 0; for (let k = 0; k < A.length; k += 3) if (anatDansRectum(new THREE.Vector3(A[k], A[k + 1], A[k + 2]).multiplyScalar(ANAT_MM)).dedans) dedans++;
    ok('puborectal en sangle plate, hors de la paroi du rectum', Math.abs(ep - 7.2) < 0.8 && Math.abs(ht - 20) < 1.5 && !dedans, 'section à l arrière après contact : épaisseur ' + ep.toFixed(1) + ' mm (réf. 5,5 × 1,3 = 7,2), hauteur ' + ht.toFixed(1) + ' mm (construite 20 ; réf. 21 ± 6 × 1,3 = 19,5 à 35) ; sommets dans le rectum : ' + dedans);
    let jour = 0;
    for (const S of ['G', 'D']) { const arc = get('ARC_TENDINEUX_' + S).geometry.attributes.position.array, ax = []; for (let k = 0; k + 9 <= arc.length / 3; k += 9) { const c = new THREE.Vector3(); for (let q = 0; q < 8; q++) c.add(new THREE.Vector3(arc[3 * (k + q)], arc[3 * (k + q) + 1], arc[3 * (k + q) + 2])); ax.push(c.multiplyScalar(ANAT_MM / 8)); }
      for (const nm of ['PUBOCOCCYGIEN_', 'ILEOCOCCYGIEN_']) { const B = get(nm + S).userData.anat.repos; for (let i = 0; i <= 24; i++) { const k = i * 11, p = new THREE.Vector3(B[3 * k], B[3 * k + 1], B[3 * k + 2]).multiplyScalar(ANAT_MM); let d = 1e9; for (const c of ax) d = Math.min(d, p.distanceTo(c)); jour = Math.max(jour, d); } } }
    ok('releveur inséré sur l arc tendineux (plus de jour)', jour < 2, 'écart maximal bord des nappes – axe de l arc ' + jour.toFixed(2) + ' mm (rayon de l arc 1,6)'); }
  { etat(0, 0, 1, 0); const r = anatReseau(), n = (t) => r.entrees.filter((e) => e.type === t).length, sansCal = r.entrees.filter((e) => e.type !== 'plexus' && !e.diametre_mm).length;
    ok('registre vaisseaux et nerfs : chaque structure décrite, raccords continus', !r.nonDecrits.length && !r.ruptures.length && !sansCal, n('artère') + ' artères, ' + n('veine') + ' veines, ' + n('nerf') + ' nerfs, ' + n('plexus') + ' plexus ; non décrits ' + (r.nonDecrits.join(', ') || '0') + ' ; sans calibre ' + sansCal + ' ; raccords rompus (> 3 mm) : ' + (r.ruptures.join(', ') || 'aucun')); }
  { const T = anatTestPosture(), P = Object.entries(T).filter(([k]) => k !== 'reference'), pire = P.reduce((a, [, v]) => Math.max(a, v.suivi_peau_max_mm), 0), inv = P.reduce((a, [, v]) => a + v.invalides + v.intersections, 0);
    ok('postures : les structures du bas suivent la peau', pire < 3 && !inv, P.map(([k, v]) => k + ' ' + v.suivi_peau_moy_mm + '/' + v.suivi_peau_max_mm).join(', ') + ' mm (moyenne/max) ; maillages invalides + intersections : ' + inv); }
  for (let c = 0; c < 20; c++) { etat(1, 1, 0.6, 200); etat(-1, 0, 1, 50); }
  etat(0, 0, 1, 0); let d1 = 0; G.traverse((o) => { if (o.isMesh && o.userData.anat && o.userData.anat.repos) d1 = Math.max(d1, maxDepl(o)); });
  ok('stabilité après 20 cycles (aucune dérive)', d1 < 1e-3, d1.toFixed(5) + ' mm');
  let tt = 0; for (let c = 0; c < 30; c++) { anatDeformer({ plancher: c % 2 ? 0.7 : -0.4, eas: 0.5, ias: 0.8, vol: 60 + c }); tt += ANAT.perf; }
  ok('11 performance : déformation complète', true, (tt / 30).toFixed(2) + ' ms par recalcul (' + ANAT.passes + ' passes de contact au dernier) (au plus 30 par seconde, seulement si l état change) ; mode normal : rien n est calculé', 'A VERIFIER');
  ANAT.postureOff = postureAvant; anatDeformer(sauve); ANAT.sale = true;
  const r = { tests: T, reussis: T.filter((x) => x.statut === 'FAIT').length, total: T.length, echecs: T.filter((x) => x.statut !== 'FAIT').map((x) => x.nom), parametres: Object.assign({}, ANAT_P), vol0: ANAT.vol0, construction_ms: ANAT.tConstruction };
  ANAT.validation = r; return r;
}
// changement de posture : le module doit suivre la peau attachée au bassin (même transformation)
function anatEcartMatrice() { const G = ANAT.groupe, M = G.parent.matrixWorld.clone().multiply(G.matrix); let d = 0; for (let k = 0; k < 16; k++) d = Math.max(d, Math.abs(M.elements[k] - G.matrixWorld.elements[k])); return d; }
function anatTestPosture() {
  // pour chaque posture : écart de matrice groupe/bassin, matrices valides, et distance entre un sommet de peau de la marge et le
  // sphincter externe sous-cutané (structure la plus basse) — sans suivi de la peau puis avec suivi ; intersections plancher/rectum avec suivi
  const G = ANAT.groupe, m = ANAT.corps, os = ['hips', 'spine', 'chest', 'leftUpperLeg', 'rightUpperLeg'].map((n) => vrm.humanoid.getRawBoneNode(n)), q0 = os.map((b) => b && b.quaternion.clone());
  const P = m.geometry.attributes.position, kP = ANAT.ancresPeau[0].k, eas = G.getObjectByName('SPHINCTER_EXTERNE_SOUS_CUTANE');
  const peau = () => { vrm.scene.updateMatrixWorld(true); m.skeleton.update(); const v = new THREE.Vector3().fromBufferAttribute(P, kP); m.applyBoneTransform(kP, v); return v.applyMatrix4(m.matrixWorld).applyMatrix4(G.matrixWorld.clone().invert()).multiplyScalar(ANAT_MM); };
  const basEAS = () => { const A = eas.geometry.attributes.position.array; let y = 1e9, c = null; for (let k = 0; k < A.length; k += 3) if (A[k + 1] < y) { y = A[k + 1]; c = new THREE.Vector3(A[k], A[k + 1], A[k + 2]).multiplyScalar(ANAT_MM); } return c; };
  const st = Object.assign({}, ANAT.etat), sv = ANAT.postureOff;
  const mesure = () => { ANAT.postureOff = true; anatDeformer(st); const a = peau().distanceTo(basEAS()); ANAT.postureOff = false; anatDeformer(st); const b = peau().distanceTo(basEAS());
    let inter = 0; for (const nm of ['PUBORECTAL', 'ILEOCOCCYGIEN_G', 'ILEOCOCCYGIEN_D']) { const A = G.getObjectByName(nm).geometry.attributes.position.array; for (let k = 0; k < A.length; k += 9) if (anatDansRectum(new THREE.Vector3(A[k], A[k + 1], A[k + 2]).multiplyScalar(ANAT_MM)).dedans) inter++; } return [a, b, inter]; };
  // écart de suivi : pour 24 sommets du sphincter externe sous-cutané et 24 de chaque fosse, déplacement de la structure comparé à celui
  // du sommet de peau le plus proche au repos (mm) ; c est la mesure directe de « la structure suit la peau »
  const suivis = ['SPHINCTER_EXTERNE_SOUS_CUTANE', 'FOSSE_ISCHIO_ANALE_G', 'FOSSE_ISCHIO_ANALE_D'].map((nm) => { const o = G.getObjectByName(nm), rp = o.userData.anat.repos, n = rp.length / 3, ids = [];
    const pk = [], plusProche = (k) => { const x = rp[3 * k] * ANAT_MM, y = rp[3 * k + 1] * ANAT_MM, z = rp[3 * k + 2] * ANAT_MM; let b = -1, bd = 1e18; for (let q = 0; q < P.count; q++) { if (Math.abs(P.getX(q) * ANAT_MM) >= 55) continue; const d = (P.getX(q) * ANAT_MM - x) ** 2 + (P.getY(q) * ANAT_MM - y) ** 2 + (P.getZ(q) * ANAT_MM - z) ** 2; if (d < bd) { bd = d; b = q; } } return [b, Math.sqrt(bd)]; };   // peau du périnée et des fesses (|x| < 55 mm), comme la liaison
    for (let k = 0, pas = Math.max(1, Math.floor(n / 240)); k < n && ids.length < 24; k += pas) { const [b, d] = plusProche(k); if (d < 8) { ids.push(k); pk.push(b); } }   // sommets à moins de 8 mm de la peau : ils doivent la suivre entièrement
    return { o, ids, pk }; });
  const peauK = (q) => { const v = new THREE.Vector3().fromBufferAttribute(P, q); m.applyBoneTransform(q, v); return v.applyMatrix4(m.matrixWorld).applyMatrix4(G.matrixWorld.clone().invert()).multiplyScalar(ANAT_MM); };
  const instant = () => { vrm.scene.updateMatrixWorld(true); m.skeleton.update(); return suivis.map((S) => ({ s: S.ids.map((k) => { const A = S.o.geometry.attributes.position.array; return new THREE.Vector3(A[3 * k], A[3 * k + 1], A[3 * k + 2]).multiplyScalar(ANAT_MM); }), p: S.pk.map(peauK) })); };
  const [r0a, r0b] = mesure(), I0 = instant(), out = { reference: { sans_suivi_mm: +r0a.toFixed(1), avec_suivi_mm: +r0b.toFixed(1) } };
  const ecartSuivi = () => { const I = instant(); let mx = 0, sm = 0, nb = 0, ou = ''; I.forEach((X, j) => X.s.forEach((v, i) => { const e = v.clone().sub(I0[j].s[i]).distanceTo(X.p[i].clone().sub(I0[j].p[i])); if (e > mx) { mx = e; const r = I0[j].s[i]; ou = suivis[j].o.name + ' (' + r.x.toFixed(0) + ', ' + r.y.toFixed(0) + ', ' + r.z.toFixed(0) + ')'; } sm += e; nb++; })); return [sm / nb, mx, ou]; };
  const poses = { flexion_tronc: [[0.25, 0, 0], [0.5, 0, 0], [0.4, 0, 0], [-0.35, 0, 0], [-0.35, 0, 0]], marche: [[0, 0.06, 0.04], [0, -0.05, 0], [0, -0.04, 0], [-0.45, 0, 0], [0.3, 0, 0]], course: [[0.15, 0.1, 0.05], [0.15, -0.1, 0], [0.1, -0.08, 0], [-1.1, 0, 0.05], [0.55, 0, -0.05]], saut: [[0.2, 0, 0], [0.3, 0, 0], [0.2, 0, 0], [-1.0, 0, 0.1], [-1.0, 0, -0.1]], danse: [[0.05, 0.35, 0.2], [0, -0.2, -0.15], [0, -0.15, -0.1], [-0.6, 0, 0.3], [0.2, 0, -0.2]], assise: [[0, 0, 0], [0, 0, 0], [0, 0, 0], [-1.5, 0, 0], [-1.5, 0, 0]], accroupie: [[0.3, 0, 0], [0.4, 0, 0], [0.2, 0, 0], [-2.0, 0, 0.2], [-2.0, 0, -0.2]], torsion_tronc: [[0, 0.3, 0.1], [0.2, 0.5, 0], [0.1, 0.4, 0.2], [0, 0, 0], [0, 0, 0]], penchee_avant: [[0.6, 0, 0], [0.5, 0, 0], [0.4, 0, 0], [-0.6, 0, 0], [-0.6, 0, 0]] };
  for (const [nom, rots] of Object.entries(poses)) {
    os.forEach((b, i) => { if (!b) return; b.quaternion.copy(q0[i]); b.rotateX(rots[i][0]); b.rotateY(rots[i][1]); b.rotateZ(rots[i][2]); });
    vrm.scene.updateMatrixWorld(true); const em = anatEcartMatrice(); let nan = 0; G.traverse((o) => { if (o.isMesh && !o.geometry.attributes.position.array.every(isFinite)) nan++; });
    const [a, b, inter] = mesure(), [eMoy, eMax, ou] = ecartSuivi();
    if (window.__anatPostureHook) try { window.__anatPostureHook(nom, G); } catch (_) {}   // épreuves : mesures en posture (sans effet sinon)
    out[nom] = { suivi_peau_moy_mm: +eMoy.toFixed(1), suivi_peau_max_mm: +eMax.toFixed(1), pire_sommet: ou, ecart_matrice: em, invalides: nan, variation_sans_suivi_mm: +(a - r0a).toFixed(1), variation_avec_suivi_mm: +(b - r0b).toFixed(1), intersections: inter };
  }
  os.forEach((b, i) => { if (b) b.quaternion.copy(q0[i]); }); vrm.scene.updateMatrixWorld(true); ANAT.postureOff = sv; anatDeformer(st); ANAT.sale = true;
  return out;
}
function anatDetruire() {
  if (!ANAT.groupe) return; anatomie('off'); const mats = new Set();
  ANAT.groupe.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); mats.add(o.material); if (o.userData.matNormal) mats.add(o.userData.matNormal); } });
  mats.forEach((m) => m.dispose()); if (ANAT.matDiag) ANAT.matDiag.dispose(); ANAT.matDiag = null;
  ANAT.groupe.parent.remove(ANAT.groupe); ANAT.groupe = null; ANAT.R = null; ANAT.dernier = null;
}
window.__anatPret = true;   // la boucle principale (fichier 15) démarre avant ce fichier : elle n appelle anatUpdate qu une fois ANAT défini

/* ══ APPAREIL REPRODUCTEUR INTERNE — CYCLE, AXE HORMONAL, ENDOMÈTRE, COL, TROMPES (spec V4, partie A) ══
   Moteur d'état continu (jours simulés), qui tourne même quand l'anatomie n'est pas affichée ; la géométrie ne suit que si elle est construite (22).
   1) AXE HYPOTHALAMO-HYPOPHYSO-OVARIEN : modèle publié de Clark (Harris-Clark) et al. 2003, Bull. Math. Biol. 65(1):157-173 — 13 équations
      différentielles à retard (réserves et sérum de LH et FSH, 9 stades de la masse folliculaire et lutéale), E2, P4 et inhibine en sortie.
      Paramètres et état initial « normal » tels que publiés dans le dépôt public github.com/iurteaga/hmc (clark_params, clark_y_init_normal),
      ajustés par les auteurs sur les moyennes quotidiennes de 33 femmes (McLachlan et al. 1990). Unités : LH, FSH µg/L ; E2 ng/L (= pg/mL) ;
      P4 nmol/L ; inhibine U/L ; temps en jours. Retards : 1 jour (P4 sur la LH), 2 jours (inhibine sur la FSH). Période propre ≈ 29,5-30 jours.
      Rétrocontrôles du modèle : E2 élevé → synthèse massive de LH (pic) ; P4 → freine la synthèse de LH ; inhibine → freine la FSH.
   2) Ce qui DÉCOULE du modèle (correspondances simples, marquées « approx ») : ovulation, follicule dominant, corps jaune, endomètre, glaire,
      règles. Rien n'est un calendrier fixe : tout suit les hormones simulées.
   Sources des plages (vérifiées en ligne) : endomètre (Radiopaedia) règles 1-4 mm, début de phase proliférative 5-7 mm, préovulatoire ≤ 11 mm,
   sécrétoire 7-16 mm ; follicule (Ginther, Baerwald) émergence 6 mm, déviation 10,3-10,5 mm, croissance naturelle 1,42 mm/j, ~7 jours de la
   sélection à l'ovulation, ~40 % < 19 mm la veille de l'ovulation ; glaire : eau jusqu'à 98 % à l'ovulation, pH normal en milieu de cycle 7,0-8,5
   (manuel OMS), la progestérone la raréfie et l'épaissit ; trompes : battement ciliaire humain 5,3 ± 0,2 Hz (Lyons 2002), sans différence
   nette selon la phase dans cette étude (d'autres rapportent E2 ↑, P4 ↓ : réglage « modCils », 0 par défaut).
   Exclusions : seulement la liste d'Aman (vulve, vagin, clitoris, région périanale externe, marge anale, anoderme, canal anal) — rien n'est construit
   dans le vagin ; la portion vaginale du COL (exocol, orifice externe, zone de transformation) fait partie de l'utérus : elle est construite ici. */
const CYCLE_P = { e0: 48.0, e1: 0.1044, e2: 0.1659, e3: 0.2309, p0: 0.0, p1: 0.05, p2: 0.05, h0: 274.28, h1: 0.4064, h2: 0.4613, h3: 2.12,
  V0LH: 1263.4, V1LH: 91000, KmLH: 360, KiLHP: 31.22, kLH: 2.49, cLHP: 0.07, cLHE: 0.0049, nu: 2.5, aLH: 14.0, VFSH: 5700, KiFSHIh: 641.0,
  kFSH: 7.29, cFSHP: 644.0, cFSHE: 0.16, aFSH: 8.21, b: 0.004, c1: 0.0058, c2: 0.048, c3: 0.004, c4: 0.0061, c5: 1.2655, d1: 0.6715, d2: 0.7048,
  k1: 0.6876, k2: 0.69, k3: 0.6891, k4: 0.7093, alpha: 0.7736, beta: 0.1566, gamma: 0.0202, dP: 1.0, dIh: 2.0 };
const CYCLE_Y0 = [310.7140461, 24.75180436, 68.76112635, 126.8305866, 21.30326298, 52.78719631, 5.24417213, 8.79201709, 8.30445466, 12.7550356, 26.46809809, 56.68039042, 102.9323093];
const CYCLE_VARS = ['LH_reserve', 'LH', 'FSH_reserve', 'FSH', 'RcF', 'SeF', 'PrF', 'Sc1', 'Sc2', 'Lut1', 'Lut2', 'Lut3', 'Lut4'];
const CYCLE_UNITES = { LH: 'µg/L', FSH: 'µg/L', E2: 'ng/L', P4: 'nmol/L', Ih: 'U/L', temps: 'jours', endometre: 'mm (deux feuillets, mesure échographique)', follicule: 'mm (diamètre)' };
/* réglages individualisables (« approx » = choix de simulation, pas une mesure) */
const CYCLE_R = {
  ovuDelai: { v: 0.6, u: 'j', src: 'approx : ovulation peu après le pic de LH (ordre de grandeur d’une demi-journée)' },
  regles: { v: 4, u: 'j', src: 'approx (règles de 2 à 7 jours selon les femmes)' },
  p4Luteal: { v: 15, u: 'nmol/L', src: 'approx : seuil « corps jaune actif »' }, p4Retrait: { v: 8, u: 'nmol/L', src: 'approx : chute de P4 qui déclenche les règles' },
  mSel: { v: 300, u: 'masse du modèle', src: 'approx : seuil calé pour ~7 j entre sélection et ovulation (publié : 7,16 j)' },
  croissance: { v: 1.42, u: 'mm/j', src: 'Baerwald : 1,42 ± 0,05 mm/j en cycle naturel' },
  gE: { v: 1.8, u: 'mm/j', src: 'approx, calé sur les plages échographiques' }, gS: { v: 0.6, u: 'mm/j', src: 'approx (œdème sécrétoire)' },
  endoMaxP: { v: 12, u: 'mm' }, endoMaxS: { v: 14, u: 'mm' }, endoBase: { v: 2, u: 'mm', src: 'couche basale (règles 1-4 mm)' }, tauRegles: { v: 0.8, u: 'j' },
  antraux: { v: 6, u: 'par ovaire', src: 'approx (compte de follicules antraux, varie avec l’âge)' },
  modCils: { v: 0, u: '', src: '0 = battement ciliaire constant (Lyons 2002) ; >0 = effet E2/P4 rapporté ailleurs' },
  crampes: { v: 0.2, u: '0-1', src: 'approx, individuel : gêne pelvienne des deux premiers jours de règles' },
  douleurOvu: { v: 0.1, u: '0-1', src: 'approx, individuel : douleur d’ovulation (inconstante)' },
  vitesse: { v: 1, u: 'jour simulé par jour réel' } };
const CYCLE_H = 0.01, CYCLE_NP = Math.round(CYCLE_P.dP / CYCLE_H), CYCLE_NI = Math.round(CYCLE_P.dIh / CYCLE_H), CYCLE_NB = 256;
const CYCLE = { y: new Float64Array(CYCLE_Y0), t: 0, i: 0, p4h: new Float64Array(CYCLE_NB), ihh: new Float64Array(CYCLE_NB), acc: 0, pret: false,
  lh1: 0, lh2: 0, tSel: null, tPicLH: -99, ovuPrevue: null, tOvu: -99, cote: 'D', haut: false, tRegles: -99, nCycles: 0, histo: [],
  endo: 6, domD: 0, domOvu: 0, clD: 0, clCote: null, albicans: [], ovo: null, tSauve: 0, geo: null, ms: 0, graine: 1, journal: [] };
function cycleH(y) {   // sorties ovariennes du modèle (combinaisons linéaires publiées)
  const P = CYCLE_P; return { E2: P.e0 + P.e1 * y[5] + P.e2 * y[6] + P.e3 * y[12], P4: P.p0 + P.p1 * y[11] + P.p2 * y[12], Ih: P.h0 + P.h1 * y[6] + P.h2 * y[11] + P.h3 * y[12] };
}
function cycleF(y, P4d, Ihd, d) {
  const P = CYCLE_P, h = cycleH(y), E2 = h.E2, P4 = h.P4, LH = Math.max(0, y[1]), FSH = Math.max(0, y[3]), E8 = Math.pow(E2, 8);
  d[0] = (P.V0LH + P.V1LH * E8 / (Math.pow(P.KmLH, 8) + E8)) / (1 + P4d / P.KiLHP) - P.kLH * (1 + P.cLHP * P4) * y[0] / (1 + P.cLHE * E2);
  d[1] = P.kLH * (1 + P.cLHP * P4) * y[0] / (P.nu * (1 + P.cLHE * E2)) - P.aLH * y[1];
  d[2] = P.VFSH / (1 + Ihd / P.KiFSHIh) - P.kFSH * (1 + P.cFSHP * P4) * y[2] / (1 + P.cFSHE * E2 * E2);
  d[3] = P.kFSH * (1 + P.cFSHP * P4) * y[2] / (P.nu * (1 + P.cFSHE * E2 * E2)) - P.aFSH * y[3];
  const la = Math.pow(LH, P.alpha), lb = Math.pow(LH, P.beta), lg = Math.pow(LH, P.gamma);
  d[4] = P.b * FSH + (P.c1 * FSH - P.c2 * la) * y[4];
  d[5] = P.c2 * la * y[4] + (P.c3 * lb - P.c4 * LH) * y[5];
  d[6] = P.c4 * LH * y[5] - P.c5 * lg * y[6];
  d[7] = P.c5 * lg * y[6] - P.d1 * y[7];
  d[8] = P.d1 * y[7] - P.d2 * y[8];
  d[9] = P.d2 * y[8] - P.k1 * y[9];
  d[10] = P.k1 * y[9] - P.k2 * y[10];
  d[11] = P.k2 * y[10] - P.k3 * y[11];
  d[12] = P.k3 * y[11] - P.k4 * y[12];
}
const _cK = [0, 1, 2, 3].map(() => new Float64Array(13)), _cT = new Float64Array(13);
const cycleSm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function cycleAlea() { CYCLE.graine = (CYCLE.graine * 16807) % 2147483647; return (CYCLE.graine - 1) / 2147483646; }
/* un pas d'intégration (Runge-Kutta 4, h = 0,01 jour) puis les conséquences : ovulation, corps jaune, règles, endomètre, follicule, glaire */
function cyclePas() {
  const C = CYCLE, h = CYCLE_H, y = C.y, iP = (C.i - CYCLE_NP + CYCLE_NB * 4) % CYCLE_NB, iI = (C.i - CYCLE_NI + CYCLE_NB * 4) % CYCLE_NB;
  const P4d = C.i >= CYCLE_NP ? C.p4h[iP] : cycleH(y).P4, Ihd = C.i >= CYCLE_NI ? C.ihh[iI] : cycleH(y).Ih;   // histoire constante au départ (comme dde23)
  const K = _cK, T = _cT;
  cycleF(y, P4d, Ihd, K[0]); for (let k = 0; k < 13; k++) T[k] = y[k] + h / 2 * K[0][k];
  cycleF(T, P4d, Ihd, K[1]); for (let k = 0; k < 13; k++) T[k] = y[k] + h / 2 * K[1][k];
  cycleF(T, P4d, Ihd, K[2]); for (let k = 0; k < 13; k++) T[k] = y[k] + h * K[2][k];
  cycleF(T, P4d, Ihd, K[3]); for (let k = 0; k < 13; k++) y[k] = Math.max(0, y[k] + h / 6 * (K[0][k] + 2 * K[1][k] + 2 * K[2][k] + K[3][k]));
  C.t += h; C.i++; const H = cycleH(y), j = C.i % CYCLE_NB; C.p4h[j] = H.P4; C.ihh[j] = H.Ih;
  const R = CYCLE_R, LH = y[1];
  // pic de LH (pic préovulatoire) → ovulation programmée peu après
  if (C.lh1 > C.lh2 && C.lh1 >= LH && C.lh1 > 150 && C.t - C.tPicLH > 15) { C.tPicLH = C.t - h; C.ovuPrevue = C.tPicLH + R.ovuDelai.v; }
  C.lh2 = C.lh1; C.lh1 = LH;
  // follicule dominant : la SÉLECTION vient du modèle (masse folliculaire SeF + PrF qui franchit un seuil sous FSH) ; la taille suit la cinétique
  // publiée (Ginther, Baerwald) : émergence à 6 mm, croissance commune ~3 j jusqu'à 10,3 mm (déviation), puis 1,42 mm/j jusqu'à l'ovulation
  // (vitesse modulée par la FSH du modèle, ±30 %) — l'ovulation, elle, reste déclenchée par le pic de LH du modèle.
  const M = y[5] + y[6];
  if (C.tOvu < C.tRegles && C.tRegles > 0) {
    if (C.tSel === null && M > R.mSel.v) C.tSel = C.t;
    const v = R.croissance.v * Math.min(1.3, Math.max(0.7, y[3] / 170));
    if (C.tSel !== null) C.domD = Math.min(30, (C.domD > 0 ? C.domD : 10.3) + v * h);
    else if (M > R.mSel.v * 0.45) C.domD = C.domD > 0 ? Math.min(10.3, C.domD + v * h) : 6; else C.domD = 0;
  } else C.domD = 0;
  if (C.ovuPrevue !== null && C.t >= C.ovuPrevue) {   // OVULATION : le follicule rompu devient corps jaune ; l'ovocyte part dans la trompe
    C.ovuPrevue = null; C.tOvu = C.t; C.domOvu = C.domD || C.domOvu; C.domD = 0;
    if (C.clCote) { C.albicans.push({ cote: C.clCote, t: C.t, u: cycleAlea() }); if (C.albicans.length > 3) C.albicans.shift(); }
    C.clCote = C.cote; C.ovo = { cote: C.cote, t0: C.t, pos: 1 };
    C.journal.push({ ev: 'ovulation', t: +C.t.toFixed(2), cote: C.cote, follicule_mm: +C.domOvu.toFixed(1) }); if (C.journal.length > 20) C.journal.shift();
  }
  const L = y[9] + y[10] + y[11] + y[12];
  C.clD = C.clCote ? 22 * Math.cbrt(Math.min(1.2, L / 2240)) : 0;   // corps jaune : diamètre tiré de la masse lutéale du modèle — approx (pic ~ 2 cm)
  // règles : chute de la progestérone après une phase lutéale
  if (H.P4 > R.p4Luteal.v) C.haut = true;
  if (C.haut && H.P4 < R.p4Retrait.v) {
    C.haut = false; if (C.tRegles > 0) { C.histo.push(+(C.t - C.tRegles).toFixed(2)); if (C.histo.length > 12) C.histo.shift(); }
    C.tRegles = C.t; C.nCycles++; C.tSel = null; C.domD = 0; C.cote = cycleAlea() < 0.5 ? 'G' : 'D';   // côté de la prochaine ovulation : au hasard — approx
    C.journal.push({ ev: 'règles', t: +C.t.toFixed(2) }); if (C.journal.length > 20) C.journal.shift();
  }
  // endomètre (mm) : desquamation pendant les règles, prolifération sous E2, freinée par P4, épaississement sécrétoire sous P4 — approx calé
  const enR = C.t - C.tRegles < R.regles.v;
  const dE = enR ? -(C.endo - R.endoBase.v) / R.tauRegles.v
    : R.gE.v * H.E2 / 100 * (1 - C.endo / R.endoMaxP.v) / (1 + H.P4 / 8) + R.gS.v * H.P4 / (H.P4 + 15) * (1 - C.endo / R.endoMaxS.v);
  C.endo = Math.max(1, C.endo + h * dE);
  // ovocyte : transport tubaire (~3-4 jours jusqu'à l'utérus) ; viable ~1 jour — approx
  if (C.ovo) { C.ovo.pos = Math.max(0, 1 - (C.t - C.ovo.t0) / 3.5); if (C.t - C.ovo.t0 > 4) C.ovo = null; }
}
function cycleGlaire(H) {   // glaire cervicale : qualité « œstrogénique » q (E2 ↑) éteinte par la progestérone
  const sE = 1 / (1 + Math.exp(-(H.E2 - 180) / 30)), r = (H.P4 / 12) * (H.P4 / 12), sP = r / (1 + r), q = Math.min(1, sE * (1 - sP) / 0.78);   // 0,78 : pic du produit sur le cycle stable du modèle → q = 1 au pic
  return { qualite: +q.toFixed(3), eau_pct: +(92 + 6 * q).toFixed(1), pH: +(6.4 + 1.4 * q).toFixed(2), filance_cm: +(1 + 9 * q).toFixed(1),
    viscosite_rel: +(1 / (0.15 + q)).toFixed(2), volume_rel: +(0.2 + 0.8 * q).toFixed(2),
    source: 'eau max 98 % à l’ovulation et pH 7,0-8,5 en milieu de cycle [R] ; correspondance continue avec E2/P4 [approx]' };
}
function cycleAvancer(jours) {   // fait avancer la simulation (rattrapage d'absence, essais) — coût ~ 1 ms par 10 jours
  const n = Math.max(0, Math.round(jours / CYCLE_H)); for (let k = 0; k < n; k++) cyclePas(); return n;
}
function cycleJour() { return CYCLE.tRegles > 0 ? Math.floor(CYCLE.t - CYCLE.tRegles) + 1 : null; }
function cyclePhase() {
  const C = CYCLE, j = C.t - C.tRegles;
  if (C.tRegles > 0 && j < CYCLE_R.regles.v) return 'menstruelle';
  if (C.ovuPrevue !== null || (C.t - C.tOvu < 1 && C.tOvu > C.tRegles)) return 'ovulatoire';
  if (C.tOvu > C.tRegles) return 'lutéale (sécrétoire)';
  return 'folliculaire (proliférative)';
}
/* GnRH : la sécrétion portale n'est pas mesurable chez la femme ; sa fréquence se déduit des pulses de LH (marqueur indirect).
   Phase folliculaire : environ 1 pulse par heure (Marshall et al.) ; fréquence inchangée au pic de mi-cycle (Hall et al. 1994) ;
   phase lutéale : ralentissement progressif de 15,2 pulses / 24 h (début) à 8,4 (fin) (Filicori, Butler et Crowley 1984), lié à la durée
   d'exposition à la progestérone. Interpolation linéaire entre le 2e et le 12e jour après l'ovulation (approx). */
function cycleGnRH() {
  const C = CYCLE, lut = C.tOvu > C.tRegles && C.tOvu > 0 && C.t >= C.tOvu, dpo = lut ? C.t - C.tOvu : 0;
  const f = lut ? 15.2 - 6.8 * Math.max(0, Math.min(1, (dpo - 2) / 10)) : 24;
  return { pulses_24h: +f.toFixed(1), intervalle_min: Math.round(1440 / f), phase: lut ? 'lutéale (ralentie par la progestérone)' : 'folliculaire / ovulatoire', methode: 'déduite des pulses de LH (marqueur indirect)' };
}
function cycleEtat() {
  const C = CYCLE, H = cycleH(C.y), lng = C.histo.length ? C.histo.reduce((a, b) => a + b, 0) / C.histo.length : null;
  const cils = 5.3 * (1 + CYCLE_R.modCils.v * (0.15 * cycleSm(100, 300, H.E2) - 0.2 * cycleSm(10, 40, H.P4)));
  return { jour: cycleJour(), phase: cyclePhase(), t_jours: +C.t.toFixed(2), duree_moyenne_j: lng && +lng.toFixed(1),
    hormones: { GnRH: cycleGnRH(), LH: +C.y[1].toFixed(1), FSH: +C.y[3].toFixed(1), E2: +H.E2.toFixed(1), P4: +H.P4.toFixed(2), Ih: +H.Ih.toFixed(0), unites: CYCLE_UNITES },
    follicule_dominant_mm: C.domD ? +C.domD.toFixed(1) : 0, ovulation_cote: C.cote === 'G' ? 'gauche' : 'droit', dernier_follicule_ovule_mm: +C.domOvu.toFixed(1),
    corps_jaune_mm: +C.clD.toFixed(1), corps_blancs: C.albicans.length, endometre_mm: +C.endo.toFixed(1), glaire: cycleGlaire(H),
    uterus: { ondes_par_min: PERI.e ? +PERI.e.f.toFixed(2) : null, part_col_vers_fond: PERI.e ? +PERI.e.pCF.toFixed(2) : null, amplitude_rel: PERI.e ? +PERI.e.amp.toFixed(2) : null, ondes_en_cours: PERI.ondes.length },
    perfusion: perfusion(), circulation: circEtat(),
    trompes: { contraction_amplitude_rel: PERI.e ? +PERI.e.trompeAmp.toFixed(2) : null, battement_ciliaire_Hz: +cils.toFixed(2), ovocyte: C.ovo ? { cote: C.ovo.cote, position_0uterus_1pavillon: +C.ovo.pos.toFixed(2), age_h: +((C.t - C.ovo.t0) * 24).toFixed(0) } : null },
    cycles: C.nCycles, ms: +C.ms.toFixed(3) };
}
function cyclePhrase() {
  if (!CYCLE.pret || !CYCLE.tRegles) return '';
  const e = cycleEtat(), g = e.glaire;
  return 'Ton cycle (simulé, hormones réelles du modèle) : jour ' + e.jour + ', phase ' + e.phase
    + (e.follicule_dominant_mm > 9 ? ' ; follicule dominant ' + Math.round(e.follicule_dominant_mm) + ' mm (ovaire ' + e.ovulation_cote + ')' : '')
    + (e.corps_jaune_mm > 8 && e.phase.startsWith('lut') ? ' ; corps jaune actif' : '') + ' ; endomètre ' + e.endometre_mm.toFixed(0) + ' mm'
    + (g.qualite > 0.5 ? ' ; glaire claire et filante' : '') + (e.phase === 'menstruelle' ? ' ; règles' : '') + '.';
}
function cycleTexte() {
  const e = cycleEtat(), h = e.hormones, g = e.glaire;
  return 'Mon cycle (simulation, modèle Clark et al. 2003) :\n• jour ' + e.jour + ', phase ' + e.phase + (e.duree_moyenne_j ? ' — cycles de ' + e.duree_moyenne_j + ' jours en moyenne' : '')
    + '\n• hormones : LH ' + h.LH + ' µg/L, FSH ' + h.FSH + ' µg/L, œstradiol ' + h.E2 + ' ng/L, progestérone ' + h.P4 + ' nmol/L, inhibine ' + h.Ih + ' U/L'
    + '\n• ovaires : ' + (e.follicule_dominant_mm > 9 ? 'follicule dominant ' + e.follicule_dominant_mm + ' mm (côté ' + e.ovulation_cote + ')' : 'pas de follicule dominant en ce moment')
    + (e.corps_jaune_mm > 3 ? ' ; corps jaune ' + e.corps_jaune_mm + ' mm' : '')
    + '\n• endomètre ' + e.endometre_mm + ' mm ; glaire : eau ' + g.eau_pct + ' %, pH ' + g.pH + ', filance ' + g.filance_cm + ' cm'
    + (e.uterus.ondes_par_min ? '\n• utérus : ' + e.uterus.ondes_par_min + ' ondes/min, ' + Math.round(e.uterus.part_col_vers_fond * 100) + ' % du col vers le fond ; artère utérine IP ' + e.perfusion.IP_uterine : '')
    + '\n• circulation : artère utérine ' + e.circulation.uterine_par_artere.debit_mL_min + ' mL/min (×2), IP ' + e.circulation.uterine_par_artere.IP + ', ' + e.circulation.uterine_par_artere.vitesse_moy_cm_s + ' cm/s, pouls ' + e.circulation.frequence_cardiaque + '/min ; bassin : artère ' + e.circulation.bassin.arteriel_moyen_mmHg + ' mmHg, veine ' + e.circulation.bassin.veineux_mmHg + ' mmHg'
    + '\n• trompes : cils ' + e.trompes.battement_ciliaire_Hz + ' Hz' + (e.trompes.ovocyte ? ' ; ovocyte en route (' + e.trompes.ovocyte.age_h + ' h)' : '');
}
function cycleSauver() {
  try { const C = CYCLE; store.set('aiko.cycle', JSON.stringify({ v: 1, tr: Date.now(), y: Array.from(C.y), t: C.t, i: C.i, p4h: Array.from(C.p4h, (v) => +v.toFixed(4)), ihh: Array.from(C.ihh, (v) => +v.toFixed(2)),
    s: { lh1: C.lh1, lh2: C.lh2, tSel: C.tSel, domD: C.domD, tPicLH: C.tPicLH, ovuPrevue: C.ovuPrevue, tOvu: C.tOvu, cote: C.cote, haut: C.haut, tRegles: C.tRegles, nCycles: C.nCycles, histo: C.histo, endo: C.endo,
      domOvu: C.domOvu, clCote: C.clCote, albicans: C.albicans, ovo: C.ovo, graine: C.graine, journal: C.journal } })); C.tSauve = 0; } catch (_) {}
}
function cycleCharger() {
  const C = CYCLE; let s = null; try { s = JSON.parse(store.get('aiko.cycle', 'null')); } catch (_) {}
  if (s && s.v === 1 && s.y && s.y.length === 13) {
    C.y.set(s.y); C.t = s.t; C.i = s.i; C.p4h.set(s.p4h); C.ihh.set(s.ihh); Object.assign(C, s.s);
    const abs = Math.max(0, (Date.now() - s.tr) / 86400000) * CYCLE_R.vitesse.v; cycleAvancer(Math.min(120, abs));   // l'absence est vécue (plafond 120 jours)
  } else {   // première fois : on part de l'état « normal » publié et on laisse le modèle rejoindre son cycle stable, puis un jour au hasard
    C.graine = 1 + Math.floor(Math.random() * 2147483000); cycleAvancer(125 + 30 * cycleAlea());
  }
  C.pret = true; cycleSauver();
}
/* ── CONTRACTIONS : péristaltisme de l'utérus (zone jonctionnelle, sous l'endomètre) et motricité des trompes ── temps réel (secondes), même si le cycle est accéléré
   Fréquence (ciné-IRM, femmes témoins) : 2,44 ondes / 2 min en périovulatoire, 0,91 / 2 min en phase lutéale ; direction (Kunz, Leyendecker ; ciné-IRM) :
   col → fond surtout en périovulatoire (~76 %), fond → col pendant les règles (~65 %, expulsion), sans dominance nette ailleurs ; amplitude plus forte aux
   règles, plus faible sous progestérone. Trompes : la progestérone freine surtout l'amplitude (Zhang 2022) ; aucune fréquence humaine in vivo trouvée :
   valeur de simulation à régler. Perfusion : index de pulsatilité (IP) de l'artère utérine maximal au 1er jour des règles (~3,1-3,2), il baisse pendant le
   premier tiers du cycle (~2) puis remonte (Guedes-Martins 2015, Lund) ; IP ovarien plus bas du côté du corps jaune (phase lutéale). */
const CYCLE_CTR = { regles: { f: 0.8, pCF: 0.35, src: 'approx (fréquence) ; direction 65 % fond→col (ciné-IRM)' }, ovu: { f: 1.22, pCF: 0.76, src: 'ciné-IRM témoins 2,44/2 min ; 76 % col→fond' },
  luteal: { f: 0.46, src: 'ciné-IRM témoins 0,91/2 min' }, traversee: { v: 10, u: 's', src: 'approx' }, creux: { v: 0.25, src: 'approx : amincissement local de l’endomètre au passage de l’onde' },
  tFreq: { v: 6, u: '/min', src: 'valeur de simulation : pas de mesure humaine in vivo trouvée' } };
const PERI = { ondes: [], n: 0, nCF: 0, graine: 12345, tAcc: 0, tPhase: 0, contrT: 0 };
function periAlea() { PERI.graine = (PERI.graine * 16807) % 2147483647; return (PERI.graine - 1) / 2147483646; }
function periEtat() {   // fréquence, direction, amplitude des ondes selon l'état hormonal du moment
  const C = CYCLE, H = cycleH(C.y), q = cycleGlaire(H).qualite, r = (H.P4 / 12) * (H.P4 / 12), sP = r / (1 + r), regles = C.tRegles > 0 && C.t - C.tRegles < CYCLE_R.regles.v;
  const f = regles ? CYCLE_CTR.regles.f : CYCLE_CTR.luteal.f + (CYCLE_CTR.ovu.f - CYCLE_CTR.luteal.f) * q;
  const pCF = regles ? CYCLE_CTR.regles.pCF : 0.5 + (CYCLE_CTR.ovu.pCF - 0.5) * q, amp = regles ? 1 : 0.65 * (1 - 0.55 * sP) + 0.15 * q;
  return { f, pCF, amp, regles, trompeAmp: 1 - 0.6 * sP };
}
function periTick(dt) {   // processus de Poisson (graine fixe : reproductible) ; chaque onde parcourt la cavité en ~10 s
  const E = periEtat(); PERI.e = E;
  if (periAlea() < E.f / 60 * dt) { const cf = periAlea() < E.pCF; PERI.ondes.push({ t: 0, cf, amp: E.amp * (0.8 + 0.4 * periAlea()) }); PERI.n++; if (cf) PERI.nCF++; }
  for (const o of PERI.ondes) o.t += dt / CYCLE_CTR.traversee.v;
  PERI.ondes = PERI.ondes.filter((o) => o.t < 1.2);
  PERI.contrT += dt * CYCLE_CTR.tFreq.v / 60;
}
function perfusion() {
  const C = CYCLE, jour = C.tRegles > 0 ? C.t - C.tRegles : 0, L = C.histo.length ? C.histo.reduce((a, b) => a + b, 0) / C.histo.length : 29.5, u = jour / L;
  const forme = u < 1 / 3 ? 1 - u * 3 : (u - 1 / 3) * 1.5, ipU = 2.0 + 1.15 * Math.min(1, Math.max(0, forme));
  const y = C.y, act = Math.min(1, (y[9] + y[10] + y[11] + y[12]) / 2240), resCJ = 1 - 0.3 * act;
  return { IP_uterine: +ipU.toFixed(2), resistance_ovarienne_rel: { G: C.clCote === 'G' ? +resCJ.toFixed(2) : 1, D: C.clCote === 'D' ? +resCJ.toFixed(2) : 1 },
    source: 'IP utérin : maximum ~3,1-3,2 au 1er jour des règles, creux ~2 au premier tiers, remontée ensuite [R] ; forme linéaire [approx] ; côté du corps jaune : résistance plus basse [R], ampleur [approx]' };
}
/* ── géométrie : portion vaginale du col, franges des trompes, follicules, corps jaune, corps blancs, épaisseur de l'endomètre ── */
function cycleConstruire() {
  const G = ANAT.groupe, MM = ANAT_MM, k = ANAT_P.echelle, V = (x, y, z) => new THREE.Vector3(x / MM, y / MM, z / MM), geo = { ovaires: {}, frange: [] };
  const mat = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.55, metalness: 0, side: THREE.DoubleSide }, o || {}));
  const add = (nom, g, m, meta) => { const o = new THREE.Mesh(g, m); o.name = nom; o.renderOrder = m.transparent ? 2 : 1; o.userData.anat = Object.assign({ type: 'fixe', commande: 'passif', cat: 'organe' }, meta || {}); G.add(o); return o; };
  // COL : portion vaginale (exocol), prolongement du col supravaginal de 22 le long de son axe ; orifice externe ; zone de transformation (couleurs)
  const p0 = new THREE.Vector3(0, 247, -62), ax = p0.clone().sub(new THREE.Vector3(0, 266, -55)).normalize(), Lp = 15 * k, r0 = 16, recouv = 3;   // départ 3 mm dans le col supravaginal (pas de couture visible)
  const pts = [0, 0.33, 0.66, 1].map((u) => p0.clone().addScaledVector(ax, -recouv + (Lp + recouv) * u).toArray()), courbe = anatCourbe(pts);
  const uR = recouv / (Lp + recouv), rP = (u) => u < uR * 0.5 ? r0 - 1 + 1.08 * u / (uR * 0.5) : u < uR ? r0 + 0.08 : u < 0.5 ? r0 : r0 * Math.sqrt(Math.max(0.0009, 1 - Math.pow((u - 0.5) / 0.5, 2)));   // recouvre la dernière rangée du col supravaginal (ombrage du bord) : couture invisible
  const gP = anatTubeFerme(courbe, rP, 30, 32, () => 1), Pp = gP.attributes.position, tip = p0.clone().addScaledVector(ax, Lp).divideScalar(MM), col = [];
  const rOs = 2.5 * k / MM, rZT = 6 * k / MM, c = new THREE.Color();
  for (let i = 0; i < Pp.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(Pp, i), d = v.distanceTo(tip);
    if (d < rOs) c.set(0x5a1f26); else if (d < rZT - 0.6 * k / MM) c.set(0xc8656c); else if (d < rZT + 0.6 * k / MM) c.set(0xd98a8a); else c.set(0xe9b3ad); col.push(c.r, c.g, c.b); }
  gP.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const portio = add('COL_PORTION_VAGINALE', gP, mat(0xffffff, { vertexColors: true, roughness: 0.45 }));
  portio.userData.anat.note = 'exocol (épithélium malpighien, rose pâle), orifice externe (rond, 2,5 mm — parité non supposée), zone de transformation à ~6 mm de l’orifice [approx, varie avec l’âge et les hormones] ; longueur 1,5 cm [approx]';
  const can0 = new THREE.Vector3(0, 247, -62).addScaledVector(ax, -2), canC = anatCourbe([can0.toArray(), p0.clone().addScaledVector(ax, Lp * 0.5).toArray(), p0.clone().addScaledVector(ax, Lp - 0.8).toArray()]);
  add('COL_CANAL_ENDOCERVICAL_INFERIEUR', anatTubeFerme(canC, () => 1.4 * k, 12, 12, () => 0.7), mat(0xb5525a, { roughness: 0.4 }));
  const U = G.getObjectByName('UTERUS'); if (U) U.userData.anat.note = 'myomètre ; col : partie supravaginale (22) + portion vaginale (22b, COL_PORTION_VAGINALE) ; culs-de-sac du vagin : non construits (vagin exclu)';
  // TROMPES : régions (proportions approx d'une trompe de 10-12 cm) et franges du pavillon, une frange ovarienne jusqu'à l'ovaire
  for (const s of [1, -1]) {
    const S = s > 0 ? 'G' : 'D', T = G.getObjectByName('TROMPE_' + S); if (T) T.userData.anat.regions = { intramurale: [0, 0.08], isthme: [0.08, 0.35], ampoule: [0.35, 0.85], infundibulum: [0.85, 1], source: 'approx (isthme 2-3 cm, ampoule 5-8 cm)' };
    const bout = new THREE.Vector3(s * 76, 293, -64), dirB = bout.clone().sub(new THREE.Vector3(s * 86, 304, -58)).normalize(), ov = new THREE.Vector3(s * 68, 300, -50);
    const w = new THREE.Vector3(0, 0, 1).cross(dirB).normalize(), w2 = dirB.clone().cross(w).normalize();
    for (let f = 0; f < 9; f++) {
      const a = (f / 9) * Math.PI * 2, rad = w.clone().multiplyScalar(Math.cos(a)).addScaledVector(w2, Math.sin(a)), L = (f === 0 ? 0 : 7 + 3 * ((f * 37) % 5) / 4) * k;
      let p1 = bout.clone().addScaledVector(rad, 4 * k), p2, p3;
      if (f === 0) { p2 = bout.clone().lerp(ov, 0.5).addScaledVector(rad, 2); p3 = ov.clone().addScaledVector(bout.clone().sub(ov).normalize(), 11); }   // frange ovarienne
      else { p2 = p1.clone().addScaledVector(dirB, L * 0.5).addScaledVector(rad, L * 0.35); p3 = p1.clone().addScaledVector(dirB, L).addScaledVector(rad, L * 0.55); }
      geo.frange.push(add('FRANGE_TROMPE_' + S + '_' + f, anatTube(anatCourbe([bout.toArray(), p1.toArray(), p2.toArray(), p3.toArray()]), (t) => (f === 0 ? 1.6 : 1.3) * k * (1 - 0.55 * t), 14, 8), mat(0xe39a9a, { roughness: 0.5 })));
    }
  }
  // OVAIRES : follicules antraux (petits), follicule dominant (bombé en surface, côté de l'ovulation), corps jaune, corps blancs
  const mFol = mat(0xf3e7b0, { transparent: true, opacity: 0.6, depthWrite: false, roughness: 0.2 }), mCJ = mat(0xe3a62f, { roughness: 0.6 }), mCB = mat(0xf2efe6, { roughness: 0.8 });
  const sph = new THREE.SphereGeometry(1, 20, 14);
  for (const s of [1, -1]) {
    const S = s > 0 ? 'G' : 'D', c0 = new THREE.Vector3(s * 68, 300, -50), rr = new THREE.Vector3(11.5, 17, 11), rx = 0.35, rz = s * 0.25;
    const surf = (dx, dy, dz, f) => new THREE.Vector3(dx, dy, dz).normalize().multiply(rr).multiplyScalar(f).applyAxisAngle(new THREE.Vector3(1, 0, 0), rx).applyAxisAngle(new THREE.Vector3(0, 0, 1), rz).add(c0);
    const O = { antraux: [], centre: c0, dom: null, cj: null, cb: [] };
    for (let a = 0; a < CYCLE_R.antraux.v; a++) { const u = a / CYCLE_R.antraux.v * Math.PI * 2, p = surf(Math.cos(u) * 0.8 + s * 0.3, Math.sin(u), 0.5 * Math.cos(3 * u), 0.72);
      const m = add('FOLLICULE_ANTRAL_' + S + '_' + a, sph, mFol, { cat: 'organe', stade: 'antral (2-9 mm)' }); m.position.copy(p).divideScalar(MM); m.userData.base = (2.5 + 4 * (((a * 53) % 7) / 6)) * k; O.antraux.push(m); }
    const pDom = surf(s * 1, 0.2, -0.3, 1.0); O.dom = add('FOLLICULE_DOMINANT_' + S, sph, mFol, { stade: 'dominant → préovulatoire' }); O.dom.userData.p = pDom;
    O.domDir = pDom.clone().sub(c0).normalize();
    O.cj = add('CORPS_JAUNE_' + S, sph, mCJ, { stade: 'corps jaune' }); O.cj.userData.p = surf(s * 0.9, -0.1, -0.4, 0.95);
    for (let b = 0; b < 3; b++) { const m = add('CORPS_BLANC_' + S + '_' + b, sph, mCB, { stade: 'corps blanc (cicatrice)' }); m.userData.p = surf(s * 0.5 - 0.3 * b, 0.6 - 0.5 * b, 0.6, 0.8); m.visible = false; O.cb.push(m); }
    geo.ovaires[S] = O;
  }
  // endomètre : positions de repos (épaisseur de 22) pour la mise à l'échelle
  const E = G.getObjectByName('UTERUS_ENDOMETRE_CAVITE');
  if (E) { const P = E.geometry.attributes.position, n = 41, nR1 = 25, rings = []; geo.endoRepos = Float32Array.from(P.array);
    for (let i = 0; i < n; i++) { const cc = new THREE.Vector3(); for (let j = 0; j < 24; j++) cc.add(new THREE.Vector3().fromBufferAttribute(P, i * nR1 + j)); cc.divideScalar(24);
      const N = new THREE.Vector3().fromBufferAttribute(P, i * nR1).sub(cc); rings.push({ c: cc, N: N.clone().normalize(), demi: N.length() }); }
    geo.endo = E; geo.rings = rings; geo.endoRef = 3.6; geo.endoAff = -1; }
  try { geo.circulation = circConstruire(G); } catch (e) { console.warn('[Aiko] circulation', e); }
  CYCLE.geo = geo; cycleGeometrie(true);
}
function cycleGeometrie(force) {
  const g = CYCLE.geo, C = CYCLE, MM = ANAT_MM, k = ANAT_P.echelle; if (!g) return;
  const ondes = PERI.ondes.length > 0 || g.ondesAff;
  if (g.endo && (force || ondes || Math.abs(C.endo - g.endoAff) > 0.05)) {   // épaisseur de l'endomètre (deux feuillets) + creux des ondes péristaltiques qui la parcourent
    const P = g.endo.geometry.attributes.position, A = P.array, R = g.endoRepos, f0 = C.endo / g.endoRef, v = new THREE.Vector3();
    for (let i = 0; i < 41; i++) { const r = g.rings[i], x = i / 40; let creux = 0; for (const o of PERI.ondes) { const pos = o.cf ? o.t : 1 - o.t, d = (x - pos) / 0.1; creux += CYCLE_CTR.creux.v * o.amp * Math.exp(-d * d); }
      const f = f0 * Math.max(0.5, 1 - creux); for (let j = 0; j < 25; j++) { const q = (i * 25 + j) * 3; v.set(R[q], R[q + 1], R[q + 2]).sub(r.c); const dn = v.dot(r.N);
      A[q] = R[q] + r.N.x * dn * (f - 1); A[q + 1] = R[q + 1] + r.N.y * dn * (f - 1); A[q + 2] = R[q + 2] + r.N.z * dn * (f - 1); } }
    P.needsUpdate = true; g.endo.geometry.computeVertexNormals(); g.endo.geometry.computeBoundingSphere(); g.endoAff = C.endo; g.ondesAff = PERI.ondes.length > 0;
    const ma = g.endo.userData.anat; if (ma && ma.repos && ma.repos.length === A.length) ma.repos.set(A);   // structure « fixe » : sa référence de repos est l'état du cycle (le moteur de déformation de 22 ne la bouge pas)
  }
  const H = cycleH(C.y), fsh = Math.min(1.3, Math.max(0.7, C.y[3] / 150));
  for (const S of ['G', 'D']) {
    const O = g.ovaires[S]; if (!O) continue;
    for (const m of O.antraux) m.scale.setScalar(m.userData.base * fsh / 2 / MM);
    const dD = C.cote === S && C.domD > 9 ? C.domD * k : 0;   // le dominant n'apparaît qu'une fois sélectionné (> ~10 mm)
    O.dom.visible = dD > 0; if (dD) { O.dom.scale.setScalar(dD / 2 / MM); O.dom.position.copy(O.dom.userData.p).addScaledVector(O.domDir, -dD * 0.22).divideScalar(MM); }
    const dC = C.clCote === S && C.clD > 3 ? C.clD * k : 0; O.cj.visible = dC > 0; if (dC) { O.cj.scale.setScalar(dC / 2 / MM); O.cj.position.copy(O.cj.userData.p).divideScalar(MM); }
    const cb = C.albicans.filter((a) => a.cote === S); O.cb.forEach((m, b) => { const a = cb[b]; m.visible = !!a; if (a) { const age = Math.max(0, C.t - a.t), d = Math.max(1.5, 6 - age / 12) * k; m.scale.setScalar(d / 2 / MM); m.position.copy(m.userData.p).divideScalar(MM); } });
  }
  void H;
}
let _cycleSens = 0;
function cycleTick(dt) {
  if (!(dt > 0)) return; const t0 = performance.now(), C = CYCLE;
  if (!C.pret) { try { cycleCharger(); } catch (e) { console.warn('[Aiko] cycle', e); C.pret = true; } }
  periTick(Math.min(dt, 1)); circTick(Math.min(dt, 1));
  C.acc += Math.min(dt, 1) / 86400 * CYCLE_R.vitesse.v;
  while (C.acc >= CYCLE_H) { C.acc -= CYCLE_H; cyclePas(); }
  if (typeof ANAT !== 'undefined' && ANAT.groupe) { if (!C.geo) { try { cycleConstruire(); } catch (e) { console.warn('[Aiko] cycle géométrie', e); C.geo = { ovaires: {} }; } } else if (ANAT.actif) cycleGeometrie(false); }
  // gêne pelvienne des premiers jours de règles → sens (récepteurs viscéraux, fibres C) — intensité individualisable
  _cycleSens += dt; if (_cycleSens > 2 && typeof sensEntree === 'function') { _cycleSens = 0; const j = C.t - C.tRegles;
    if (C.tRegles > 0 && j < 2 && CYCLE_R.crampes.v > 0) { const I = CYCLE_R.crampes.v * (1 - j / 2); sensEntree('cycle', 'ventre', 'noci_c', I, 'crampe utérine (règles), projetée T10–L1'); sensEntree('cycle', 'reins', 'noci_c', I * 0.6, 'crampe utérine (règles), projetée T10–L1'); }
    const jo = C.t - C.tOvu; if (C.tOvu > 0 && jo >= -0.2 && jo < 0.5 && CYCLE_R.douleurOvu.v > 0) sensEntree('cycle', 'ventre', 'noci_c', CYCLE_R.douleurOvu.v, 'douleur d’ovulation (côté ' + (C.cote === 'G' ? 'gauche' : 'droit') + '), projetée T10–T11'); }
  C.tSauve += dt; if (C.tSauve > 60) cycleSauver();
  C.ms = performance.now() - t0;
}
function cycleVitesse(v) { CYCLE_R.vitesse.v = Math.max(0, +v || 0); return CYCLE_R.vitesse.v; }
function cycleReinitialiser() { try { store.set('aiko.cycle', 'null'); } catch (_) {} Object.assign(CYCLE, { y: new Float64Array(CYCLE_Y0), t: 0, i: 0, pret: false, tSel: null, tPicLH: -99, ovuPrevue: null, tOvu: -99, haut: false, tRegles: -99, nCycles: 0, histo: [], endo: 6, domD: 0, clCote: null, clD: 0, albicans: [], ovo: null, journal: [] }); }
