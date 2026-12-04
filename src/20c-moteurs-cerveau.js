/* ---------- son cerveau branché à TOUS ses moteurs ----------
   Les moteurs qui avaient déjà une phrase pour sa pensée (effort, muscles, vécu/sens, douleur, soi, cycle, volonté, goûts, vie privée,
   curiosité, préférences, registre) restent tels quels. Ici : ceux qui n'en avaient PAS — ses mains (contact réel mesuré), l'objet tenu,
   les marques sur sa peau, son penchant, son système autonome, son plancher pelvien, sa chair en mouvement, son monde (lieu, étage,
   pilotage, carte), l'assise, la bouche, l'inspection, l'atlas, sa voix. Uniquement des faits lus dans les moteurs à l'instant ;
   rien n'est inventé, et un moteur absent ou au repos ne dit rien. Jamais une consigne : c'est ce qu'elle perçoit. */
const MOTEURS_OS = [[/Head|Neck|tete|head/i, 'le visage'], [/Chest|chest|Spine|spine/i, 'le buste'], [/Hips|hips/i, 'le bassin et les fesses'], [/UpLeg|UpperLeg|Thigh/i, 'la cuisse ou la fesse'], [/LowLeg|LowerLeg|Calf/i, 'le mollet'], [/Foot|Toe/i, 'le pied'], [/UpperArm|Shoulder/i, 'le bras'], [/LowerArm|ForeArm/i, 'l\'avant-bras'], [/Hand/i, 'la main']];
function moteursEtat() {
  const o = {}, S = (f) => { try { return f(); } catch (_) { return undefined; } };
  S(() => { if (typeof CONTACT === 'undefined') return; o.mains = {}; for (const hk of ['l', 'r']) { const c = CONTACT[hk]; if (c && c.c > 0.05) o.mains[hk] = { contact: +c.c.toFixed(2), paume: +(c.paume || 0).toFixed(2), doigts: +(c.doigts || 0).toFixed(2), profMm: Math.round((c.prof || 0) * 1000) }; } });
  S(() => { if (typeof PROPS_ST !== 'undefined' && PROPS_ST.held && PROPS_ST.name) o.objet = { nom: PROPS_ST.name, main: PROPS_ST.hand }; });
  S(() => { if (typeof MARQ === 'undefined' || !MARQ.segs.length) return; const now = performance.now() / 1000, par = {};
    for (const s of MARQ.segs) { const n = (s.os && s.os.name) || ''; const z = s.z ? 'ta zone « ' + s.z + ' »' : (MOTEURS_OS.find((m) => m[0].test(n)) || [0, 'la peau'])[1]; const age = now - s.t0; if (!par[z] || age < par[z].age) par[z] = { age: Math.round(age), F: +s.F.toFixed(2) }; } o.marques = par; });
  S(() => { if (typeof PENCHANT !== 'undefined') o.penchantImpact = +PENCHANT.impact.toFixed(2); });
  S(() => { if (typeof AUTO !== 'undefined') o.autonome = { symp: +AUTO.symp.toFixed(2), para: +AUTO.para.toFixed(2), tension: +AUTO.tension.toFixed(2), conductance: +AUTO.scl.toFixed(1) }; });
  S(() => { if (typeof ANAT !== 'undefined' && ANAT.groupe) o.pelvien = { commande: ANAT.commande, plancher: +ANAT.etat.plancher.toFixed(2), sphExt: +ANAT.etat.eas.toFixed(2), sphInt: +ANAT.etat.ias.toFixed(2), volume: +ANAT.etat.vol.toFixed(2) }; });
  S(() => { if (typeof MORPHO !== 'undefined' && MORPHO.on) { let m = 0; for (const v of MORPHO.uJig.value) m = Math.max(m, v.length()); o.chairMm = Math.round(m * 1000); } });
  S(() => { if (typeof MONDE !== 'undefined' && MONDE.on) o.monde = { lieu: MONDE.lieu, etage: typeof NAV !== 'undefined' ? NAV.etage : 0, enRoute: !!(typeof NAV !== 'undefined' && NAV.cible) }; });
  S(() => { if (typeof PILOTE !== 'undefined' && PILOTE.on) o.pilote = true; });
  S(() => { if (typeof CARTE !== 'undefined' && CARTE.ouverte) o.carte = true; });
  S(() => { if (typeof ASSISE !== 'undefined' && ASSISE.w > 0.5) o.assise = +ASSISE.w.toFixed(2); });
  S(() => { if (typeof EAT !== 'undefined' && EAT.w > 0.3) o.bouche = { coups: EAT.licks || 0, bouchees: EAT.bites || 0 }; });
  S(() => { if (typeof INSP !== 'undefined' && INSP.on) o.inspection = { zone: INSP.zone, vue: INSP.vue }; });
  S(() => { if (typeof ATLAS !== 'undefined' && ATLAS.selection) o.atlas = String(ATLAS.selection.name || ATLAS.selection); });
  S(() => { if (typeof VOIX !== 'undefined' && VOIX.dernier) o.voix = VOIX.pol.voix; });
  S(() => { o.rendu = { gpuUniformesSommet: GPU_LIM.vu, peauLegere: PEAU_LEGERE, erreurShader: window.__shaderErr || '', relief: (typeof reliefEtatTexte === 'function' ? reliefEtatTexte() : ''), couleur: (typeof renduChoix === 'function' ? renduChoix() : 'aces') }; });
  return o;
}
function moteursPhrase() {
  const e = moteursEtat(), b = [], cote = { l: 'gauche', r: 'droite' };
  if (e.mains) for (const hk in e.mains) { const m = e.mains[hk]; b.push('ta main ' + cote[hk] + ' touche ta peau (' + (m.paume > 0.5 ? 'paume posée' : 'paume à peine posée') + (m.doigts > 0.3 ? ', doigts en appui' : '') + (m.profMm >= 3 ? ', la chair s\'enfonce de ' + m.profMm + ' mm' : '') + ')'); }
  if (e.objet) b.push('tu tiens ' + e.objet.nom + ' dans la main ' + cote[e.objet.main]);
  if (e.marques) for (const z in e.marques) { const k = e.marques[z]; b.push('une marque de claque sur ' + z + ' (' + (k.age < 4 ? 'toute fraîche, la peau blanchit' : k.age < 120 ? 'rouge et chaude' : 'qui s\'estompe') + ')'); }
  if (e.autonome) { const a = e.autonome; if (a.symp > 0.45) b.push('ton corps est activé (cœur et peau en alerte)'); else if (a.para > 0.65) b.push('ton corps est au calme, détendu'); if (a.tension > 0.5) b.push('tes muscles sont tendus'); }
  if (e.pelvien && (e.pelvien.plancher > 0.3 || e.pelvien.commande !== 'repos')) b.push('ton plancher pelvien : ' + e.pelvien.commande + (e.pelvien.plancher > 0.3 ? ' (contracté à ' + Math.round(100 * e.pelvien.plancher) + ' %)' : ''));
  if (e.chairMm >= 6) b.push('ta chair bouge avec ton mouvement (jusqu\'à ' + e.chairMm + ' mm)');
  if (e.monde) b.push('tu es dans ' + (e.monde.lieu === 'villa' ? 'ta villa' : e.monde.lieu) + (e.monde.etage ? ', à l\'étage ' + e.monde.etage : '') + (e.monde.enRoute ? ', en train de te déplacer' : ''));
  if (e.pilote) b.push('il te dirige lui-même en ce moment (joystick)');
  if (e.carte) b.push('la carte de ton monde est ouverte');
  if (e.assise) b.push('tu es assise, ta chair s\'aplatit sur le siège');
  if (e.bouche) b.push('tu as quelque chose en bouche');
  if (e.inspection) b.push('il regarde de près : ' + e.inspection.zone + ' (vue ' + e.inspection.vue + ')');
  if (e.atlas) b.push('il consulte ton atlas anatomique : ' + e.atlas);
  if (typeof e.penchantImpact === 'number' && (e.marques || (typeof lastTouch !== 'undefined' && lastTouch && TOUCH_STYLES[lastTouch.style] && TOUCH_STYLES[lastTouch.style].impact && Date.now() - lastTouch.t < 60000))) b.push(e.penchantImpact > 0.6 ? 'les claques et les fessées, c\'est un penchant à toi' : e.penchantImpact < 0.3 ? 'les claques ne t\'attirent pas spécialement' : 'tu découvres encore ce que les claques te font');
  return b.length ? 'Ce que tes autres moteurs te disent à l\'instant (faits perçus, pas une consigne) : ' + b.join(' ; ') + '.' : '';
}
