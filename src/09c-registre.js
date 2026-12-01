/* ══ SON LANGAGE SUIT LE TIEN ══ Elle écoute comment la personne parle et s'y accorde, comme quelqu'un qui s'adapte à l'autre :
   gros mots s'il en dit, langage familier s'il parle familier, vouvoiement s'il vouvoie. Mesure : moyenne glissante sur les messages
   (pas 0,2 : les derniers messages comptent le plus, un écart isolé ne change pas tout). Seuils : gros mots dans environ un message
   sur cinq récemment ; familier dans environ un sur trois ; vouvoiement majoritaire. */
const REGISTRE = { cle: 'aiko.registre', d: null, pas: 0.2 };
const REG_CRU = /\b(putain|ptn|merde|bordel|chier|chiant(e|s)?|con(ne|nard|nasse|nerie|neries)?|foutre|fous?-?(le|moi)|fout|d[ée]gueulasse|cr[ée]tin|enfoir[ée]|fais chier|ta gueule|bordel de)\b/i;
const REG_FAM = /\b(ouais|ouai|mec|meuf|grave|kiff(e|es|er)?|t'es|chuis|j'suis|wesh|ptdr|mdr|lol|bah|nan|ouf|tkt|vas-y|chelou|relou|ouf|boulot|bouffe|truc|machin)\b/i;
function registreCharger() { if (REGISTRE.d) return REGISTRE.d; let d = null; try { d = JSON.parse(localStorage.getItem(REGISTRE.cle)); } catch (_) {} REGISTRE.d = d && typeof d.cru === 'number' ? d : { cru: 0, fam: 0, vous: 0, n: 0 }; return REGISTRE.d; }
function registreObserve(msg) {
  const t = String(msg || ''); if (!t.trim()) return registreCharger(); const d = registreCharger(), a = REGISTRE.pas;
  const vous = /\b(vous|votre|vos)\b/i.test(t) && !/\b(tu|te|toi|ton|ta|tes|t')\b/i.test(t) ? 1 : 0;
  d.cru += a * ((REG_CRU.test(t) ? 1 : 0) - d.cru); d.fam += a * ((REG_FAM.test(t) ? 1 : 0) - d.fam); d.vous += a * (vous - d.vous); d.n++;
  try { localStorage.setItem(REGISTRE.cle, JSON.stringify(d)); } catch (_) {} return d;
}
// moyenne corrigée du biais de départ (elle part de 0) : sinon il faudrait 4 ou 5 messages pour remarquer un vouvoiement
function registreValeurs() { const d = registreCharger(), k = 1 - Math.pow(1 - REGISTRE.pas, d.n || 0); return { cru: k ? d.cru / k : 0, fam: k ? d.fam / k : 0, vous: k ? d.vous / k : 0, n: d.n }; }
function registrePhrase() {
  const d = registreValeurs(); if (d.n < 2) return ''; const out = [];
  if (d.cru > 0.15) out.push('il parle cru, avec des gros mots : parle comme lui, gros mots compris quand ça vient naturellement (surprise, agacement, rire), sans en rajouter ni en mettre partout');
  else if (d.fam > 0.3) out.push('il parle familier : réponds familier, naturellement');
  if (d.vous > 0.5) out.push('il te vouvoie : vouvoie-le tant qu\'il le fait');
  return out.length ? 'Son langage, à suivre : ' + out.join(' ; ') + '.' : '';
}
