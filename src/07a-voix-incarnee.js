/* ══ VOIX INCARNÉE : son corps module sa voix (le corps qui ne ment pas, jusque dans le son) ══
   Ce qu'on entend vient de son état RÉEL, pas d'un réglage d'humeur :
   · essoufflée (souffle > repos, EFFORT.fr) : juste après une course, débit d'articulation PLUS rapide, pauses et respirations
     plus longues, voix plus aiguë (Trouvain & Truong 2015, tapis de course) ; pendant l'effort, moins de syllabes par phrase,
     des groupes plus courts (Baker 2008) → phrases découpées en groupes de souffle, ponctués de pauses « … » ;
   · triste / humeur basse : débit plus lent (quasi toutes les études d'encodage, revue Pittam & Scherer 1993), voix plus grave ;
   · tendue / stress (activation sympathique) : tonus des muscles vocaux → voix plus aiguë et plus rapide (Scherer, effet « push ») ;
   · épuisée (fatigue sans essoufflement) : plus lente, plus basse, plus douce (approx) ;
   · douleur qui blesse : voix crispée, plus aiguë (approx).
   Les coefficients sont des choix de modèle (approx) bornés ; les sens de variation sont documentés. S'applique à TOUTES ses
   voix : voix du navigateur (débit, hauteur, volume), voix neuronale (vitesse de lecture), et le texte dit (groupes de souffle :
   seules des pauses sont ajoutées, jamais un mot). */
const VOIX = { pol: { echecs: 0, coupeJusqua: 0, voix: 'shimmer' }, dernier: null };
const _vB = (x, a, b) => Math.max(a, Math.min(b, x));
function voixEtat() {                                                          // les entrées réelles, lues sur les modules qui les simulent
  const e = { souffle: 15, fatigue: 0, humeur: 0, stress: 0.1, detente: 0.5, blessure: 0 };
  try { e.souffle = EFFORT.fr; e.fatigue = EFFORT.fatigue; } catch (_) {}
  try { e.humeur = VECU.humeur; } catch (_) {}
  try { e.stress = SOI.vars.stress.v; e.detente = SOI.vars.detente.v; } catch (_) {}
  try { e.blessure = typeof doulBlessure === 'function' ? doulBlessure() : 0; } catch (_) {}
  return e;
}
function voixProsodie(E) {
  E = E || voixEtat(); const r = [];
  const ess = _vB((E.souffle - 19) / 16, 0, 1);                                // 15/min au repos → 0 ; ≥ 35/min → 1
  const fat = _vB(E.fatigue, 0, 1), triste = _vB(-E.humeur, 0, 1), gaie = _vB(E.humeur, 0, 1), str = _vB(E.stress, 0, 1), det = _vB(E.detente - 0.5, 0, 0.5), bl = _vB(E.blessure, 0, 1);
  const fatSeule = fat * (1 - ess);                                            // épuisée au calme ; pendant/après l'effort c'est le souffle qui domine
  let rate = 1.02 + 0.07 * ess + 0.06 * str + 0.03 * gaie - 0.14 * triste - 0.10 * fatSeule - 0.06 * det;
  let pitch = 1.15 + 0.08 * ess + 0.08 * str + 0.06 * gaie + 0.07 * bl - 0.10 * triste - 0.06 * fatSeule;
  let volume = 1 - 0.18 * fatSeule - 0.08 * triste;
  if (ess > 0.35) r.push('essoufflée'); if (triste > 0.3) r.push('triste'); if (str > 0.45) r.push('tendue'); if (fatSeule > 0.5) r.push('épuisée'); if (gaie > 0.3) r.push('joyeuse'); if (bl > 0.3) r.push('a mal'); if (det > 0.25) r.push('détendue');
  return { rate: +_vB(rate, 0.8, 1.2).toFixed(3), pitch: +_vB(pitch, 0.9, 1.35).toFixed(3), volume: +_vB(volume, 0.7, 1).toFixed(3), souffle: ess > 0.35, groupe: ess > 0.35 ? Math.round(9 - 4 * ess) : 0, raisons: r };
}
/* texte DIT (pas le texte affiché) : essoufflée, les phrases longues sont coupées en groupes de souffle par des pauses « … » —
   uniquement des pauses, jamais un mot ajouté ni retiré (un moteur de voix respecte les points de suspension) */
const VOIX_LIE = /^(le|la|les|l'|un|une|des|du|de|d'|à|au|aux|en|et|ou|je|j'|tu|il|elle|on|nous|vous|ils|elles|ce|ces|cet|cette|mon|ma|mes|ton|ta|tes|son|sa|ses|que|qu'|qui|ne|n'|se|s'|me|m'|te|t'|pas|très|si|sur|sous|dans|par|pour|avec|sans|tout|tous)$/i;   // petits mots liés au suivant : jamais de pause juste après
function voixTexte(text, P) {
  const s = String(text || ''); if (!P || !P.souffle || !P.groupe) return s;
  return s.split(/(?<=[.!?…])\s+/).map((ph) => {
    const m = ph.split(/\s+/); if (m.length <= P.groupe + 2) return ph;
    const out = []; let n = 0;
    for (let i = 0; i < m.length; i++) { out.push(m[i]); n++;
      const finVirg = /[,;:]$/.test(m[i]);
      if (i < m.length - 2 && (finVirg ? n >= 3 : n >= P.groupe && !VOIX_LIE.test(m[i].replace(/[.,;:!?…]+$/, '')))) { if (!/[,;:.!?…]$/.test(out[out.length - 1])) out[out.length - 1] += '…'; else if (finVirg) out[out.length - 1] = out[out.length - 1].replace(/[,;:]$/, '…'); n = 0; } }
    return out.join(' ');
  }).join(' ');
}
function voixAppliquer(u) {                                                    // voix du navigateur (SpeechSynthesisUtterance)
  const P = voixProsodie(); VOIX.dernier = P;
  try { u.rate = P.rate; u.pitch = P.pitch; u.volume = P.volume; } catch (_) {}
  return P;
}
/* ── voix neuronale hors claude.ai : Pollinations AVEC la clé de la personne (réglage 🧠) ; sans clé, ou en échec, on n'insiste pas ── */
function voixNeuronalePossible() {
  let k = ''; try { k = localStorage.getItem('aiko.polkey') || ''; } catch (_) {}
  return !!k && navigator.onLine !== false && Date.now() > VOIX.pol.coupeJusqua;
}
async function voixNeuronale(text, token) {
  let k = ''; try { k = localStorage.getItem('aiko.polkey') || ''; } catch (_) {} if (!k) return false;
  const P = voixProsodie(); VOIX.dernier = P;
  const dit = voixTexte(String(text).slice(0, 900), P);
  try {
    const ctl = new AbortController(), h = setTimeout(() => ctl.abort(), 15000);
    const res = await fetch('https://gen.pollinations.ai/audio/' + encodeURIComponent(dit) + '?voice=' + encodeURIComponent(VOIX.pol.voix), { headers: { Authorization: 'Bearer ' + k }, signal: ctl.signal });
    clearTimeout(h);
    if (token !== speakToken) return true;                                     // une autre parole a pris la place : rien à faire
    if (!res.ok) { VOIX.pol.echecs++; VOIX.pol.coupeJusqua = Date.now() + (res.status === 401 || res.status === 402 || res.status === 403 ? 3600000 : 60000 * Math.min(10, VOIX.pol.echecs)); return false; }
    const buf = await res.arrayBuffer(); if (token !== speakToken) return true;
    if (!buf || buf.byteLength < 200) { VOIX.pol.echecs++; VOIX.pol.coupeJusqua = Date.now() + 60000; return false; }
    VOIX.pol.echecs = 0;
    return await playBytes(new Uint8Array(buf), res.headers.get('content-type') || 'audio/mpeg', token, P.rate);
  } catch (_) { VOIX.pol.echecs++; VOIX.pol.coupeJusqua = Date.now() + 60000 * Math.min(10, VOIX.pol.echecs); return false; }
}
function voixEtatTexte() { const P = voixProsodie(); return { prosodie: P, neuronale: voixNeuronalePossible(), echecs: VOIX.pol.echecs }; }
