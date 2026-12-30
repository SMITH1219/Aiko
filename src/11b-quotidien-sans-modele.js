/* ══ (25 déc.) LE QUOTIDIEN, SANS MODÈLE ══
   Mesuré en lui parlant dans un vrai navigateur : « rappelle-moi le 3 janvier à 14h30 » était noté pour AUJOURD'HUI, « tous les
   lundis » ne se répétait pas, « dans une demi-heure » ne notait rien, et annuler ou décaler un rappel était impossible.
   Ici : une seule lecture des dates françaises (quandFr), utilisée par le filet, les balises du cerveau et les réflexes ; puis les
   gestes du quotidien (rappels, minuteur, courses, tâches, notes, calculs, dates) faits sur place, tout de suite.
   Règle : au moindre doute, on rend '' et la phrase part au cerveau comme avant. */
const Q_MOIS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
const Q_JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const Q_NB = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, quinze: 15, vingt: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60 };
const Q_N = '(\\d+(?:[.,]\\d+)?|' + Object.keys(Q_NB).join('|') + ')';
function qPlat(s) { return Array.from(String(s || '')).map((c) => { const p = c.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); return /[’‘`´]/.test(c) ? "'" : p.length === c.length ? p : c; }).join(''); }   // même longueur que l'original : une position vaut pour les deux
const qNb = (x) => (Q_NB[x] !== undefined ? Q_NB[x] : parseFloat(String(x).replace(',', '.')));
const qMaj = (x) => { x = String(x || '').trim(); return x.charAt(0).toUpperCase() + x.slice(1); };
function qDuree(n) {                         // « 1h30 », « une demi-heure », « 2 heures et demie », « un quart d'heure » → { ms, re } en tête de texte
  let m;
  if ((m = n.match(/^(?:une?\s+)?demi[- ]?heure\b/))) return { ms: 1800e3, l: m[0].length };
  if ((m = n.match(/^(?:un\s+)?quart d'heure\b/))) return { ms: 900e3, l: m[0].length };
  if ((m = n.match(/^trois quarts d'heure\b/))) return { ms: 2700e3, l: m[0].length };
  if ((m = n.match(new RegExp('^' + Q_N + '\\s*(?:heures?|h)\\s*(?:(?:et\\s+)?(demie?|quart)|(?:et\\s+)?(\\d{1,2})\\s*(?:minutes?|min|mn)?)?(?![a-z0-9])')))) return { ms: (qNb(m[1]) * 60 + (m[2] ? (m[2] === 'quart' ? 15 : 30) : +(m[3] || 0))) * 60e3, l: m[0].length };
  if ((m = n.match(new RegExp('^' + Q_N + '\\s*(minutes?|min|mn|secondes?|sec)(?![a-z])')))) return { ms: qNb(m[1]) * (m[2][0] === 's' ? 1e3 : 60e3), l: m[0].length };
  return null;
}
/* Rend null si la phrase ne dit aucun moment ; sinon { at, rep, reste, heureSeule, passe }. « reste » = la phrase sans le moment. */
function quandFr(texte, maintenant) {
  let o = String(texte || ''), n = qPlat(o); const now = maintenant || Date.now();
  if (n.length !== o.length) { o = o.normalize('NFC'); n = qPlat(o); if (n.length !== o.length) o = n; }
  const mange = (re) => { const m = n.match(re); if (!m) return null; const a = m.index, b = a + m[0].length, v = ' '.repeat(b - a); n = n.slice(0, a) + v + n.slice(b); o = o.slice(0, a) + v + o.slice(b); return m; };
  const fini = (r) => { r.reste = o.replace(/\s+/g, ' ').trim().replace(/^[,:;\s]+/, '').replace(/^et\s+/i, '').replace(/^à\s+(?=[\p{L}]+(?:er|ir|re)\s)/iu, '').replace(/^(?:de\s+|d['’]\s*|que\s+|qu['’]\s*|pour\s+)/i, '').replace(/\s+(?:à|a|le|pour|vers|de|du|et)$/i, '').replace(/[\s,.!?;:]+$/, '').trim(); return r; };
  let m;
  // 1. durée : « dans 20 minutes », « dans une demi-heure »
  if ((m = n.match(/\b(?:dans|d'ici)\s+/))) { const d = qDuree(n.slice(m.index + m[0].length)); if (d) { const k = m.index + m[0].length + d.l; o = o.slice(0, m.index) + ' ' + o.slice(k); return fini({ at: now + d.ms }); } }
  // 2. heure : « à 14h30 », « 9h », « vers 18 heures », « à midi », « 9:05 », « 8h du soir »
  let H = null, M = 0;
  if ((m = mange(/(?:\b(?:a|vers|pour|des)\s+)?\b(\d{1,2})\s*(?:h|:)\s*([0-5]\d)(?!\d)(?:\s*min\b)?(?:\s+du\s+(matin|soir)|\s+de\s+l'(apres-midi))?/) || mange(/\b(?:a|vers|pour|des)\s+(\d{1,2})\s*(?:heures?|h)(?![a-z0-9])()(?:\s+du\s+(matin|soir)|\s+de\s+l'(apres-midi))?/) || mange(/(?<!\b(?:de|pendant)\s)\b(\d{1,2})\s*h(?![a-z0-9])()(?:\s+du\s+(matin|soir)|\s+de\s+l'(apres-midi))?/))) {
    H = +m[1]; M = +(m[2] || 0); if ((m[3] === 'soir' || m[4]) && H < 12) H += 12;
    const s = mange(/(^|\s)\s{3,}(?:et\s+(demie|quart)|moins\s+(?:le\s+)?(quart|\d{1,2}))\b/); if (s) { if (s[2]) M = s[2] === 'quart' ? 15 : 30; else { const k = s[3] === 'quart' ? 15 : +s[3]; H -= 1; M = 60 - k; } }
    if (H > 23 || H < 0) return null;
  } else if ((m = mange(/\b(?:a\s+)(midi|minuit)(?:\s+et\s+(demie|quart))?\b/))) { H = m[1] === 'midi' ? 12 : 0; M = m[2] ? (m[2] === 'quart' ? 15 : 30) : 0; }
  const minuit = H === 0 && m && m[1] === 'minuit';
  // 3. ce qui se répète
  const LJ = '(?:' + Q_JOURS.join('|') + ')s?'; let jours = null, mois = 0, hDef = null, MOM = "(?:\\s+(?:au\\s+|dans\\s+l[a']\\s*|l')?(matin|midi|soir|nuit|apres[- ]midi)s?)?";
  if ((m = mange(new RegExp('\\b(?:tous les|chaque)\\s+(' + LJ + '(?:\\s*(?:,|et)\\s*(?:(?:tous\\s+)?les\\s+)?' + LJ + ')*)' + MOM)))) { jours = Q_JOURS.map((j, i) => (m[1].includes(j) ? i : -1)).filter((i) => i >= 0); hDef = m[2]; }
  else if ((m = mange(/\b(?:(?:tous les|chaque)\s+(jour|matin|midi|soir|apres[- ]midi)s?|quotidiennement)\b(?:\s+(?:de la semaine|en semaine)\b)?/))) { jours = /semaine/.test(m[0]) ? [1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5, 6]; hDef = m[1] === 'jour' ? null : m[1]; }
  else if ((m = mange(/\b(?:en semaine|(?:tous\s+)?les\s+jours\s+(?:ouvres|de semaine)|du lundi au vendredi)\b/))) jours = [1, 2, 3, 4, 5];
  else if ((m = mange(/\b(?:tous les|chaque)\s+week[- ]?ends?\b/))) jours = [0, 6];
  else if ((m = mange(/\b(?:tous\s+les|chaque)\s+(\d{1,2}|1er|premier)\s+du\s+mois\b/) || mange(/\ble\s+(\d{1,2}|1er|premier)\s+de\s+chaque\s+mois\b/))) mois = /^\d+$/.test(m[1]) ? +m[1] : 1;
  const defaut = (q, x) => (/apres/.test(q || '') ? 14 : /matin/.test(q || '') ? 8 : /midi/.test(q || '') ? 12 : /nuit/.test(q || '') ? 22 : /soir/.test(q || '') ? 20 : x);
  if (jours || mois) { if (mois > 31) return null; const rep = { jours: jours || [], h: H !== null ? H : defaut(hDef, 9), m: H !== null ? M : 0 }; if (mois) rep.mois = mois; if (/soir|apres/.test(hDef || '') && H !== null && H < 12) rep.h = H + 12; return fini({ rep, at: routProchaine(rep, now) }); }
  // 4. un jour précis
  const T = new Date(now); let d = null, def = 18, mom = '', auj = false;
  const jour = (k) => { d = new Date(now); d.setDate(d.getDate() + k); };
  if ((m = mange(new RegExp('\\bapres[- ]demain' + MOM + '\\b')))) { jour(2); mom = m[1]; }
  else if ((m = mange(new RegExp('\\bdemain' + MOM + '\\b')))) { jour(1); mom = m[1]; }
  else if ((m = mange(new RegExp('\\b(?:' + LJ + '\\s+)?(?:le\\s+)?(\\d{1,2}|1er|premier)\\s+(' + Q_MOIS.join('|') + ')(?:\\s+(20\\d\\d))?' + MOM + '\\b')) || mange(new RegExp('\\b(?:' + LJ + '\\s+)?le\\s+(\\d{1,2})[/.](\\d{1,2})(?:[/.](20\\d\\d|\\d\\d))?' + MOM + '(?!\\d)')))) {
    const j = /^\d+$/.test(m[1]) ? +m[1] : 1, mo = /^\d+$/.test(m[2]) ? +m[2] - 1 : Q_MOIS.indexOf(m[2]); let an = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : T.getFullYear(); def = 9; mom = m[4];
    d = new Date(an, mo, j, 12); if (d.getMonth() !== mo || d.getDate() !== j) return fini({ at: null, inexiste: true });                    // « 31 février » n'existe pas
    if (!m[3] && d.getTime() < new Date(T.getFullYear(), T.getMonth(), T.getDate()).getTime()) d = new Date(an + 1, mo, j, 12); }
  else if ((m = mange(new RegExp('\\b(?:ce\\s+|le\\s+)?(' + Q_JOURS.join('|') + ')(?:\\s+(?:prochain|qui vient)|(\\s+en huit))?' + MOM + '\\b')))) { let k = (Q_JOURS.indexOf(m[1]) - T.getDay() + 7) % 7; if (k === 0) k = 7; jour(m[2] && k === 7 ? 7 : k + (m[2] ? 7 : 0)); mom = m[3]; }
  else if ((m = mange(new RegExp('\\bdans\\s+' + Q_N + '\\s+(jours?|semaines?|mois|ans?)\\b')))) { const q = Math.round(qNb(m[1])); if (/^j|^s/.test(m[2])) jour(q * (m[2][0] === 's' ? 7 : 1)); else { d = new Date(now); const j = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + q * (m[2][0] === 'm' ? 1 : 12)); d.setDate(Math.min(j, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); } }
  else if ((m = mange(/\b(?:la\s+)?semaine prochaine\b/))) { jour((8 - T.getDay()) % 7 || 7); def = 9; }
  else if ((m = mange(/\bce\s+week[- ]?end\b/))) { jour(T.getDay() === 6 || T.getDay() === 0 ? 0 : 6 - T.getDay()); def = 10; auj = T.getDay() === 6 || T.getDay() === 0; }
  else if ((m = mange(/\b(?:a\s+)?(?:la\s+)?fin du mois\b/))) { d = new Date(T.getFullYear(), T.getMonth() + 1, 0, 12); def = 9; }
  else if ((m = mange(/\b(?:ce\s+(matin|midi|soir)|cet(?:te)?\s+(apres[- ]midi|nuit)|aujourd'hui)\b/))) { jour(0); auj = true; mom = m[1] || m[2] || ''; if (mom === 'soir') def = 19; }
  if (!d) { if (H === null) return null;
    const x = new Date(now); x.setHours(H, M, 0, 0); if (x.getTime() < now + 30e3) x.setDate(x.getDate() + 1); return fini({ at: x.getTime(), heureSeule: [H, M] }); }
  if (H !== null && /soir|apres/.test(mom || '') && H < 12 && !minuit) H += 12;
  if (H === null) { H = auj && mom === 'soir' ? 19 : defaut(mom, def); M = 0;
    if (auj) { const x = new Date(now); x.setHours(H, 0, 0, 0); if (x.getTime() < now + 60e3) { const y = new Date(now + 3600e3); if (y.getDate() !== T.getDate() || (mom && mom !== 'soir' && mom !== 'nuit')) return fini({ at: null, passe: true }); return fini({ at: y.getTime(), jourSeul: true }); } }
    d.setHours(H, 0, 0, 0); return fini({ at: d.getTime(), jourSeul: true }); }
  if (minuit) d.setDate(d.getDate() + 1);                                                                      // « demain à minuit » = la nuit de demain à après-demain
  d.setHours(H, M, 0, 0); if (d.getTime() <= now) return fini({ at: null, passe: true });
  return fini({ at: d.getTime() });
}
const qQuand = (at) => { const d = new Date(at), J = new Date(); J.setHours(0, 0, 0, 0); const j0 = new Date(at); j0.setHours(0, 0, 0, 0); const k = Math.round((j0 - J) / 864e5);
  return (k === 0 ? 'aujourd\'hui' : k === 1 ? 'demain' : 'le ' + d.toLocaleDateString('fr-FR', Object.assign({ weekday: 'long', day: 'numeric', month: 'long' }, d.getFullYear() !== J.getFullYear() ? { year: 'numeric' } : {}))) + ' à ' + d.getHours() + ' h' + (d.getMinutes() ? ' ' + String(d.getMinutes()).padStart(2, '0') : ''); };
const qMots = (x) => qPlat(x).split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !/^(les|des|une|mes|mon|ton|tes|aux|pour|avec|dans|sur|que|qui|rappel|tache|note|moi)$/.test(w)).map((w) => w.replace(/(?:es|s|x|e)$/, '').slice(0, 7));
function qTrouve(L, quoi, champ) { const W = qMots(quoi); if (!W.length) return []; return L.filter((x) => { const w = qMots(champ ? x[champ] : x.text); return W.every((a) => w.some((b) => b === a || (a.length > 3 && b.startsWith(a)) || (b.length > 3 && a.startsWith(b)))); }); }
const qListe = (A) => (A.length > 1 ? A.slice(0, -1).join(', ') + ' et ' + A[A.length - 1] : A[0] || '');
const qRappelTxt = (x) => '« ' + x.text + ' », ' + (x.rep ? routRecTexte(x.rep) : qQuand(x.at));
function qSauve() { saveLife(true); try { persist(); } catch (_) {} }
function qJette(nom, L) { life.corbeille = { nom, L: L.map((x) => JSON.parse(JSON.stringify(x))), at: Date.now() }; life[nom] = (life[nom] || []).filter((x) => !L.includes(x)); qSauve(); }
/* ══ (28 déc.) L'AGENDA SUIT : un rappel annulé ou décalé l'est aussi dans son agenda ══
   Avant : elle disait « il est encore dans ton agenda » et son téléphone sonnait quand même, à l'ancienne heure.
   L'événement qu'elle a créé est retrouvé par son identifiant (lu dans la réponse du connecteur), sinon par son titre et son heure.
   Elle ne touche qu'aux événements qu'elle a créés elle-même, et demande son accord avant chaque changement. */
function agendaEvenements(s) {              // tous les événements lisibles dans une réponse du connecteur, quelle que soit sa forme
  const E = [], vu = (o, k) => { if (!o || k > 6) return;
    if (typeof o === 'string') { const t = o.trim(); if (/^[\[{]/.test(t)) { try { vu(JSON.parse(t), k + 1); } catch (_) {} } return; }
    if (Array.isArray(o)) { for (const x of o) vu(x, k + 1); return; }
    if (typeof o !== 'object') return;
    const id = typeof o.eventId === 'string' ? o.eventId : typeof o.id === 'string' ? o.id : '';
    if (id && (o.summary !== undefined || o.startTime !== undefined || o.start !== undefined || o.htmlLink !== undefined)) { const d = o.startTime || (o.start && (o.start.dateTime || o.start.date || o.start)) || ''; E.push({ id, titre: String(o.summary || ''), t: typeof d === 'string' ? Date.parse(d) : NaN }); }
    for (const v of Object.values(o)) if (v && (typeof v === 'object' || typeof v === 'string')) vu(v, k + 1); };
  vu(s, 0); return E;
}
function agendaIdDe(s, titre) { const E = agendaEvenements(s), n = (x) => qPlat(x).trim(); return (E.find((e) => n(e.titre) === n(titre)) || (E.length === 1 ? E[0] : {})).id || ''; }
const _agOutil = (nom) => { try { return !!TOOLS.mcp && TOOLS.list.some((t) => t.server === 'Google Calendar' && t.name === nom); } catch (_) { return false; } };
const _agLoc = (at) => { const d = new Date(at); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 19); };
const _agOk = (r) => !/refus|inconnu|illisible|erreur|error|invalid|manquant|not found|introuvable/i.test(String(r || ''));
async function agendaTrouve(x, at) {        // l'identifiant de SON événement : gardé à la création, sinon cherché par titre autour de l'heure
  if (x.agendaId) return x.agendaId; if (!_agOutil('list_events')) return '';
  try { const r = await runTool({ server: 'Google Calendar', tool: 'list_events', input: { fullText: String(x.text).slice(0, 120), startTime: _agLoc(at - 3600e3), endTime: _agLoc(at + 3600e3), pageSize: 10 } });
    const n = (v) => qPlat(v).trim(), E = agendaEvenements(r).filter((e) => n(e.titre) === n(String(x.text).slice(0, 120)));
    return E.length === 1 ? E[0].id : ''; } catch (_) { return ''; }                                           // deux événements du même nom : elle ne devine pas
}
async function agendaOte(x) {
  try { if (!x || !x.agenda) return null; if (!_agOutil('delete_event')) return false;
    const id = await agendaTrouve(x, x.at); if (!id) return false;
    const r = await runTool({ server: 'Google Calendar', tool: 'delete_event', titre: x.text, input: { eventId: id } });
    if (/a refusé|refusé cette action/i.test(String(r))) return 'non'; if (!_agOk(r)) return false;
    x.agenda = false; delete x.agendaId; x.agendaOte = true; return true; } catch (_) { return false; }
}
async function agendaDecale(x, avant) {     // avant = l'heure qu'il avait dans l'agenda
  try { if (!x || !x.agenda) return null;
    if (x.rep) { const vieux = { text: x.text, at: avant, agenda: true, agendaId: x.agendaId }, o = await agendaOte(vieux); if (o !== true) return o; x.agenda = false; delete x.agendaId; return (await rappelVersAgenda(x)) ? true : false; }   // une série : retirée puis recréée avec sa nouvelle règle
    if (!_agOutil('update_event')) return false; const id = await agendaTrouve(x, avant); if (!id) return false;
    const r = await runTool({ server: 'Google Calendar', tool: 'update_event', input: { eventId: id, summary: String(x.text).slice(0, 120), startTime: _agLoc(x.at), endTime: _agLoc(x.at + 600e3) } });
    if (/a refusé|refusé cette action/i.test(String(r))) return 'non'; if (!_agOk(r)) return false;
    x.agendaId = id; return true; } catch (_) { return false; }
}
function agendaSuit(quoi, L, avant) {       // lancé après sa réponse ; elle dit le résultat vrai, un par un
  const C = L.filter((x) => x && (quoi === 'remet' ? x.agendaOte : x.agenda)); if (!C.length) return '';
  setTimeout(async () => { for (const x of C) { let o = null;
      try { o = quoi === 'ote' ? await agendaOte(x) : quoi === 'remet' ? ((x.agenda = false), delete x.agendaId, delete x.agendaOte, (await rappelVersAgenda(x)) ? true : false) : await agendaDecale(x, avant); } catch (_) { o = false; }
      const t = '« ' + x.text + ' »';
      try { addLog('sys', o === true ? '✓ agenda : ' + t + (quoi === 'ote' ? ' retiré' : quoi === 'remet' ? ' remis' : ' déplacé, ' + qQuand(x.at))
        : o === 'non' ? 'Agenda : tu as dit non, ' + t + ' y reste comme avant.'
        : '✗ agenda : je n\'ai pas réussi à ' + (quoi === 'ote' ? 'retirer' : quoi === 'remet' ? 'remettre' : 'déplacer') + ' ' + t + ' — fais-le dans ton agenda, sinon ton téléphone sonnera ' + (quoi === 'remet' ? 'pas' : 'quand même') + '.'); } catch (_) {}
      try { actionNote('agenda ' + (quoi === 'ote' ? 'retiré' : quoi === 'remet' ? 'remis' : 'déplacé'), o === true, x.text); } catch (_) {} }
    try { qSauve(); } catch (_) {} }, 700);
  return ' Je m\'occupe aussi de ton agenda.';
}
function qRappelCree(q, quoi) {
  const p = (x) => String(x).padStart(2, '0'), x = { at: q.at, text: qMaj(quoi).slice(0, 200), done: false }; if (q.rep) x.rep = q.rep;
  const pareil = life.reminders.find((r) => !r.done && r.text.toLowerCase() === x.text.toLowerCase() && Math.abs(r.at - x.at) < 60e3); if (pareil) return 'Je l\'ai déjà : ' + qRappelTxt(pareil) + '.';
  life.reminders.push(x); qSauve(); try { actionNote('rappel noté', true, x.text); } catch (_) {}
  let bloque = ''; try { bloque = notifSupport() || ''; } catch (_) {}
  try { if (bloque && x.at - Date.now() > 3 * 60e3) setTimeout(() => { rappelVersAgenda(x); }, 900); } catch (_) {}
  let fin = ''; try { if (!life.notifs && !life.notifOffert) { life.notifOffert = true; saveLife(); fin = bloque ? ' Je te le dis si je suis ouverte ; pour que ton téléphone sonne même quand je suis fermée, accepte de le mettre dans ton agenda.' : ' Pour que je te prévienne même fermée, dis « active les notifications ».'; } } catch (_) {}
  return 'C\'est noté : ' + qRappelTxt(x) + '.' + fin;
}
const Q_ART = /^(?:(?:du|des|de la|de l'|de|d'|le|la|les|l'|un peu de|encore)\s*(?=\S))/i;
function qArticles(s) { return String(s).replace(/[’]/g, "'").split(/\s*(?:,|;|\bet\b|\bpuis\b)\s*/i).map((x) => x.trim().replace(/^(?:du|des|de la|le|la|les|encore|un peu de|un peu d')\s+/i, '').replace(/^(?:de l'|l'|d')/i, '').replace(/[.!?]+$/, '').trim()).filter((x) => x.length > 1 && x.length < 60); }
const Q_UNITES = { km: ['l', 1000, 'km'], kilometre: ['l', 1000, 'km'], metre: ['l', 1, 'm'], m: ['l', 1, 'm'], cm: ['l', .01, 'cm'], centimetre: ['l', .01, 'cm'], mm: ['l', .001, 'mm'], millimetre: ['l', .001, 'mm'], mile: ['l', 1609.344, 'miles'], mille: ['l', 1609.344, 'miles'], pied: ['l', .3048, 'pieds'], pouce: ['l', .0254, 'pouces'], yard: ['l', .9144, 'yards'],
  kg: ['p', 1000, 'kg'], kilo: ['p', 1000, 'kg'], kilogramme: ['p', 1000, 'kg'], g: ['p', 1, 'g'], gramme: ['p', 1, 'g'], livre: ['p', 453.59237, 'livres'], lb: ['p', 453.59237, 'livres'], once: ['p', 28.349523125, 'onces'], oz: ['p', 28.349523125, 'onces'],
  litre: ['v', 1, 'litres'], l: ['v', 1, 'litres'], ml: ['v', .001, 'ml'], cl: ['v', .01, 'cl'], millilitre: ['v', .001, 'ml'], centilitre: ['v', .01, 'cl'], gallon: ['v', 3.785411784, 'gallons'] };
const qChiffre = (v) => { const a = Math.abs(v), r = a >= 100 ? Math.round(v * 10) / 10 : a >= 1 ? Math.round(v * 100) / 100 : Number(v.toPrecision(3)); return r.toLocaleString('fr-FR', { maximumFractionDigits: 8 }).replace(/[\u202f\u00a0]/g, ' '); };
function qDateSeule(s) { const p = qPlat(s).replace(/^(?:au|le|la|l'|a|jusqu'au|jusqu'a)\s+/, '').trim(), T = new Date(); if (/^noel$/.test(p)) s = '25 décembre'; else if (/^(?:nouvel an|jour de l'an)$/.test(p)) s = '1er janvier'; else s = p; const q = quandFr(s); if (!q || q.rep || q.heureSeule || q.reste) return null; const d = new Date(q.at || Date.now()); d.setHours(12, 0, 0, 0); return d; }
function quotidienLocal(t0) {
  const t = String(t0 || '').replace(/[’‘`´]/g, "'").replace(/\s+/g, ' ').trim().replace(/^(?:(?:ok|bon|alors|aiko|dis|s'il te pla[iî]t|stp)[ ,]+)+/i, '').replace(/[ ,]+(?:s'il te pla[iî]t|stp|merci|aiko)\s*[.!?]*$/i, '').trim();
  const n = qPlat(t).replace(/[.!?\s]+$/, ''); if (!n || n.length > 240 || /\n/.test(String(t0))) return '';
  if (!Array.isArray(life.courses)) life.courses = [];
  const O = (m, i) => { const p = n.indexOf(m[i], 0); return t.slice(n.lastIndexOf(m[i]) >= 0 ? n.lastIndexOf(m[i]) : p, (n.lastIndexOf(m[i]) >= 0 ? n.lastIndexOf(m[i]) : p) + m[i].length).trim(); };   // même morceau, avec ses accents
  let m;
  /* ── Rappels ── */
  const actifs = () => life.reminders.filter((x) => !x.done && (x.rep || x.at > Date.now() - 3600e3)).sort((a, b) => a.at - b.at);
  if (life.rappelAttente) { const A = life.rappelAttente; if (Date.now() - A.at > 300e3) life.rappelAttente = null;
    else { const q = quandFr(t); if (q && q.at && qMots(q.reste).length === 0) { life.rappelAttente = null; return qRappelCree(q, A.quoi); }
      life.rappelAttente = null; if (/^(?:non|laisse|laisse tomber|annule|rien|oublie)$/.test(n)) return 'D\'accord, je laisse.'; } }
  if ((m = n.match(/^(?:tu peux |peux-tu |pourrais-tu |tu pourras |n'oublie pas de )?(?:me )?(?:rappell?e[- ]?moi|rappeler|fais[- ]moi penser|mets[- ]moi un rappel|(?:mets|ajoute|cree|programme) un rappel|rappel)\b[ :,]*(.+)$/)) && !/^(?:rappell?e[- ]?moi|rappel)[ :,]+(?:ce que|ce qu'|qui|comment|pourquoi|ou |quand |quel|le nom|si )/.test(n) && !/^me rappeler/.test(n)) {
    const reste = t.slice(n.length - m[1].length, n.length), q = quandFr(reste);
    if (/[.!?;]\s+\S/.test(reste) || /\bet (?:dis|donne|cherche|ecris|envoie|fais|raconte|explique)[- ]/.test(n)) return '';                          // deux demandes en une : au cerveau
    const quoi = (q ? q.reste : reste.replace(/^(?:de |d'|que |qu'|pour )/i, '').trim());
    if (q && q.inexiste) { life.rappelAttente = { quoi, at: Date.now() }; return 'Cette date n\'existe pas. Tu veux quel jour ?'; }
    if (q && q.passe) return 'Cette heure est déjà passée aujourd\'hui. Tu veux quelle heure ?' + ((life.rappelAttente = { quoi, at: Date.now() }) && '');
    if (!q) { if (quoi.length < 3) return ''; life.rappelAttente = { quoi, at: Date.now() }; return 'D\'accord. Je te le rappelle quand ?'; }
    if (quoi.length < 2) return 'Te rappeler quoi, exactement ?';
    return qRappelCree(q, quoi); }
  if ((m = n.match(/^(?:mets?|lance|demarre|programme|regle)?(?:[- ]moi)?\s*(?:un |le |une )?(?:minuteur|minuterie|timer|chrono|compte a rebours|alarme)\s+(?:de |d'|dans |pour )?(.+)$/))) { const d = qDuree(m[1]); if (d && d.ms >= 1000 && d.ms <= 864e5) { const fin = m[1].slice(d.l).trim().replace(/^(?:pour |de |d')/, ''); const x = { at: Date.now() + d.ms, text: fin ? 'Minuteur : ' + t.slice(t.length - fin.length) : 'Ton minuteur est fini', done: false }; life.reminders.push(x); qSauve(); return 'C\'est parti, ça sonne à ' + new Date(x.at).toTimeString().slice(0, 5).replace(':', ' h ') + (d.ms < 3600e3 ? '. Laisse-moi ouverte.' : '.'); } }
  if (/^(?:montre[- ]moi |quels sont |c'est quoi )?(?:mes|tous mes) rappels$|^qu'est[- ]ce que tu dois me rappeler$/.test(n)) { const L = actifs(); return L.length ? 'Je dois te rappeler : ' + L.slice(0, 8).map(qRappelTxt).join(' ; ') + (L.length > 8 ? ' ; et ' + (L.length - 8) + ' autres' : '') + '.' : 'Aucun rappel en attente.'; }
  if (/^(?:quel est |c'est quoi )?(?:mon )?prochain rappel$/.test(n)) { const L = actifs(); return L.length ? 'Le prochain : ' + qRappelTxt(L[0]) + '.' : 'Aucun rappel en attente.'; }
  if ((m = n.match(/^(?:annule|supprime|enleve|retire|efface|oublie)(?:[- ]moi)?\s+(tous (?:mes |les )?|mes |les |le |mon |ce )rappels?(?:\s+(?:de |du |des |d'|pour |sur |concernant )?(.+))?$/))) { const L = actifs(); if (!L.length) return 'Tu n\'as aucun rappel en attente.';
    if (!m[2] && /^(?:tous|mes|les)/.test(m[1])) { qJette('reminders', L); return 'C\'est fait : ' + (L.length > 1 ? L.length + ' rappels annulés' : 'ton rappel est annulé') + '. Dis « remets » si c\'était une erreur.' + agendaSuit('ote', life.corbeille.L); }
    let F = m[2] ? qTrouve(L, m[2]) : L.length === 1 ? L : []; if (!F.length && m[2]) { const q = quandFr(m[2]); if (q && q.at && !q.reste) F = L.filter((x) => new Date(x.at).toDateString() === new Date(q.at).toDateString() && (q.jourSeul || Math.abs(x.at - q.at) < 60e3)); }
    if (F.length === 1) { qJette('reminders', F); return 'C\'est annulé : « ' + F[0].text + ' ».' + agendaSuit('ote', life.corbeille.L); }
    return (F.length ? 'Lequel ? J\'ai ' : m[2] ? 'Je n\'en trouve pas à ce sujet. J\'ai ' : 'Lequel ? J\'ai ') + (F.length ? F : L).slice(0, 5).map(qRappelTxt).join(' ; ') + '.'; }
  if ((m = n.match(/^(?:decale|deplace|repousse|reporte|avance|change|modifie|mets)\s+(?:le |mon |ce )rappel\s*(.*)$/))) { const L = actifs(); if (!L.length) return 'Tu n\'as aucun rappel en attente.'; let s = m[1], q = null, delta = 0, sujet = s;
    const mm = s.match(/^(.*?)\s*\bd(?:e |')(.+)$/), cherche = (z) => { let i = z.length; const P = []; for (const r of z.matchAll(/\bd(?:e |')/g)) P.push(r); for (const r of P.reverse()) { const d = qDuree(z.slice(r.index + r[0].length)); if (d && r.index + r[0].length + d.l >= z.trimEnd().length) return { d, sujet: z.slice(0, r.index) }; } return null; };
    const c = cherche(s); if (c) { delta = c.d.ms * (/^avance/.test(n) ? -1 : 1); sujet = c.sujet; } else { q = quandFr(s); sujet = q ? q.reste : s; }
    sujet = sujet.replace(/^(?:de |du |des |d'|pour |sur )/, '').trim(); const F = qMots(sujet).length ? qTrouve(L, sujet) : L.length === 1 ? L : []; if (F.length !== 1) return 'Lequel ? J\'ai ' + (F.length ? F : L).slice(0, 5).map(qRappelTxt).join(' ; ') + '.';
    const x = F[0], avantAt = x.at; if (!delta && (!q || !q.at)) return q && q.passe ? 'Cette heure est déjà passée. Tu veux quelle heure ?' : 'Je le mets à quand ? Dis par exemple « décale le rappel ' + (sujet || '…') + ' à 18h ».';
    if (delta) { if (x.at + delta <= Date.now()) return 'Ça tomberait dans le passé, je n\'y touche pas.'; x.at += delta; if (x.rep) { const d = new Date(x.at); x.rep.h = d.getHours(); x.rep.m = d.getMinutes(); } }
    else if (q.rep) { x.rep = q.rep; x.at = q.at; } else if (q.heureSeule) { if (x.rep) { x.rep.h = q.heureSeule[0]; x.rep.m = q.heureSeule[1]; x.at = routProchaine(x.rep); } else { const d = new Date(x.at); d.setHours(q.heureSeule[0], q.heureSeule[1], 0, 0); if (d.getTime() <= Date.now()) return 'Cette heure est déjà passée ce jour-là.'; x.at = d.getTime(); } }
    else { if (q.jourSeul) { const a = new Date(x.at), d = new Date(q.at); d.setHours(a.getHours(), a.getMinutes(), 0, 0); q.at = d.getTime(); } delete x.rep; x.at = q.at; }
    qSauve(); return 'C\'est décalé : ' + qRappelTxt(x) + '.' + agendaSuit('decale', [x], avantAt); }
  if (/^(?:remets(?:[- ](?:le|la|les|ca))?|restaure(?:[- ](?:le|la|les))?|annule la suppression)$/.test(n) && life.corbeille && Date.now() - life.corbeille.at < 864e5) { const C = life.corbeille; life[C.nom] = (life[C.nom] || []).concat(C.L); life.corbeille = null; qSauve(); const ag = C.nom === 'reminders' ? agendaSuit('remet', C.L.filter((x) => x.agendaOte)) : ''; return 'C\'est remis : ' + qListe(C.L.slice(0, 5).map((x) => '« ' + x.text + ' »')) + (C.L.length > 5 ? '…' : '') + '.' + ag; }
  /* ── Courses ── */
  const reste = () => life.courses.filter((x) => !x.done);
  if ((m = n.match(/^(?:r?ajoute|mets|note|rajoute)(?:[- ]moi)?\s+(.+?)\s+(?:a|sur|dans|en)\s+(?:(?:ma |la |notre )?liste (?:de |des )courses|(?:mes |les )courses)$/)) || (m = n.match(/^(?:r?ajoute|mets|note)(?:[- ]moi)?\s+(?:a|sur|dans)\s+(?:(?:ma |la )?liste (?:de |des )courses|(?:mes |les )courses)\s*:?\s*(.+)$/)) || (m = n.match(/^(?:liste de |a acheter|courses?)\s*:\s*(.+)$/))) {
    const i = n.indexOf(m[1], m.index), A = qArticles(t.slice(i, i + m[1].length)), neufs = []; for (const a of A) { const d = life.courses.find((x) => qPlat(x.text) === qPlat(a)); if (d) { if (d.done) { d.done = false; neufs.push(a); } } else { life.courses.push({ text: a, done: false, at: Date.now() }); neufs.push(a); } }
    if (!A.length) return ''; qSauve(); const R = reste(); return (neufs.length ? 'Ajouté : ' + qListe(neufs) + '.' : 'C\'était déjà dans la liste.') + ' Ta liste de courses : ' + R.length + ' article' + (R.length > 1 ? 's' : '') + '.'; }
  if (/^(?:montre[- ]moi |donne[- ]moi |lis[- ]moi |c'est quoi |quelle est )?(?:ma |la )?liste (?:de |des )courses$|^mes courses$|^qu'est[- ]ce que je dois acheter$|^qu'est[- ]ce qu'il (?:me |nous )?faut acheter$/.test(n)) { const R = reste(); return R.length ? 'À acheter : ' + qListe(R.map((x) => x.text)) + '.' : 'Ta liste de courses est vide.'; }
  if (/^(?:vide|efface|supprime) (?:ma |la )?liste (?:de |des )courses$|^(?:j'ai fait|j'ai fini) (?:les |mes )courses$/.test(n)) { const R = life.courses.slice(); if (!reste().length) { life.courses = []; saveLife(); return /^j'ai/.test(n) ? '' : 'Ta liste de courses est déjà vide.'; } qJette('courses', R); return 'Liste de courses vidée.'; }
  if ((m = n.match(/^(?:j'ai (?:achete|pris)|(?:enleve|retire|raye|supprime))\s+(.+?)(?:\s+de (?:ma |la )?liste(?: (?:de |des )courses)?)?$/)) && reste().length) { const i = n.indexOf(m[1]), F = []; for (const a of qArticles(t.slice(i, i + m[1].length))) for (const x of qTrouve(reste(), a)) if (!F.includes(x)) F.push(x);
    if (F.length && !/\b(?:tache|rappel|note)s?\b/.test(m[1])) { for (const x of F) x.done = true; life.courses = life.courses.filter((x) => !x.done || Date.now() - (x.at || 0) < 14 * 864e5); qSauve(); const R = reste(); return 'Rayé : ' + qListe(F.map((x) => x.text)) + '. ' + (R.length ? 'Il reste ' + qListe(R.slice(0, 10).map((x) => x.text)) + '.' : 'Tu as tout.'); } }
  /* ── Tâches et notes ── */
  if ((m = n.match(/^(?:ajoute|mets|cree|note)(?:[- ]moi)?\s+(?:une |la |en |comme )?(?:nouvelle )?tache\s*:?\s*(?:de |d')?(.{3,160})$/)) || (m = n.match(/^(?:ajoute|mets|note)(?:[- ]moi)?\s+(.{3,160}?)\s+(?:a|dans|sur)\s+(?:mes taches|ma liste(?: de taches)?|ma to[- ]?do(?:[- ]?list)?)$/))) { const i = n.indexOf(m[1], 5), q = qMaj(t.slice(i, i + m[1].length)); if (life.tasks.some((x) => !x.done && qPlat(x.text) === qPlat(q))) return 'C\'est déjà dans tes tâches.'; life.tasks.push({ text: q, done: false, at: Date.now() }); qSauve(); const k = life.tasks.filter((x) => !x.done).length; return 'Ajouté à tes tâches : ' + q + '.' + (k > 1 ? ' Ça t\'en fait ' + k + '.' : ''); }
  const TA = life.tasks.filter((x) => !x.done);
  if (/^(?:supprime|efface|enleve|vide) (?:toutes )?(?:mes|les) taches$/.test(n)) { if (!TA.length) return 'Tu n\'as rien en attente.'; qJette('tasks', TA); return 'C\'est fait, ' + (TA.length > 1 ? TA.length + ' tâches effacées' : 'ta tâche est effacée') + '. Dis « remets » si c\'était une erreur.'; }
  if ((m = n.match(/^(?:supprime|efface|enleve|retire) (?:la |ma )?tache\s+(?:de |du |d')?(.+)$/))) { const F = /^\d+$/.test(m[1]) ? [TA[+m[1] - 1]].filter(Boolean) : qTrouve(TA, m[1]); if (F.length === 1) { qJette('tasks', F); return 'Effacée : « ' + F[0].text + ' ».'; } return F.length ? 'Laquelle ? ' + F.slice(0, 5).map((x) => '« ' + x.text + ' »').join(', ') + '.' : 'Je n\'ai pas cette tâche.'; }
  if ((m = n.match(/^(?:j'ai (?:fini|termine|fait)|c'est fait pour|coche|valide)\s+(?:la tache\s+)?(?:de |d')?(.+)$/)) && TA.length) { const F = /^\d+$/.test(m[1]) && /^coche|tache/.test(n) ? [TA[+m[1] - 1]].filter(Boolean) : qTrouve(TA, m[1]); if (F.length === 1) { F[0].done = true; F[0].doneAt = Date.now(); try { engVoit(t, Date.now()); } catch (_) {} qSauve(); const k = TA.length - 1; return 'Bravo, c\'est coché : « ' + F[0].text + ' ». ' + (k ? 'Il t\'en reste ' + k + '.' : 'Tu n\'as plus rien en attente.'); } if (F.length > 1) return 'Laquelle ? ' + F.slice(0, 5).map((x) => '« ' + x.text + ' »').join(', ') + '.'; }
  if ((m = n.match(/^(?:note(?:[- ]moi)?(?: que |\s*:\s*)|prends? (?:en )?note(?: que |\s*:\s*| de )|ajoute une note\s*:?\s*)(.{3,})$/))) { const x = qMaj(t.slice(n.length - m[1].length, n.length)); life.notes.push({ text: x, at: Date.now() }); qSauve(); return 'Noté : ' + x + '.'; }
  if ((m = n.match(/^(?:supprime|efface|enleve|retire) (?:la |ma )?note\s+(?:sur |de |du |d')?(.+)$/))) { const F = qTrouve(life.notes, m[1]); if (F.length === 1) { qJette('notes', F); return 'Note effacée : « ' + F[0].text + ' ».'; } return F.length ? 'Laquelle ? ' + F.slice(0, 5).map((x) => '« ' + x.text + ' »').join(', ') + '.' : 'Je n\'ai pas de note à ce sujet.'; }
  /* ── Calculs et dates ── */
  if ((m = n.match(/^(?:combien (?:font|fait|ca fait)|ca fait combien|calcule|c'est combien)?\s*(\d+(?:[.,]\d+)?)\s*(?:%|pour ?cents?)\s*(?:de|sur)\s*(\d[\d ]*(?:[.,]\d+)?)\s*(€|euros?|francs?|chf|dollars?|\$)?$/))) { const v = qNb(m[1]) * parseFloat(m[2].replace(/ /g, '').replace(',', '.')) / 100; return 'Ça fait ' + qChiffre(v) + (m[3] ? ' ' + m[3] : '') + '.'; }
  if ((m = n.match(/^(?:convertis|convertir|combien (?:font|fait|ca fait)|ca fait combien|c'est combien)?\s*(-?\d+(?:[.,]\d+)?)\s*(?:°\s*|degres? )?([a-z]+)\s+(?:en|dans|vers)\s+(?:°\s*|degres? )?([a-z]+)$/))) { const u = (x) => Q_UNITES[x] || Q_UNITES[x.replace(/s$/, '')], v = qNb(m[1]), A = u(m[2]), B = u(m[3]), C = /^c(?:elsius)?$/, F = /^f(?:ahrenheit)?$/;
    if (C.test(m[2]) && F.test(m[3])) return qChiffre(v) + ' °C, ça fait ' + qChiffre(v * 9 / 5 + 32) + ' °F.'; if (F.test(m[2]) && C.test(m[3])) return qChiffre(v) + ' °F, ça fait ' + qChiffre((v - 32) * 5 / 9) + ' °C.';
    if (A && B && A[0] === B[0]) return qChiffre(v) + ' ' + A[2] + ', ça fait ' + qChiffre(v * A[1] / B[1]) + ' ' + B[2] + '.'; }
  if ((m = n.match(/^(?:dans combien de (?:jours|temps) (?:est|c'est|sera|on est|arrive)|(?:il reste )?combien de (?:jours|temps) (?:avant|jusqu'a|jusqu'au)|c'est dans combien de (?:jours|temps))\s+(.+)$/))) { const d = qDateSeule(m[1]); if (d) { const J = new Date(); J.setHours(12, 0, 0, 0); const k = Math.round((d - J) / 864e5); return k === 0 ? 'C\'est aujourd\'hui.' : k === 1 ? 'C\'est demain.' : 'C\'est dans ' + k + ' jours, un ' + d.toLocaleDateString('fr-FR', { weekday: 'long' }) + '.'; } }
  if ((m = n.match(/^(?:quel jour|on sera quel jour|quelle date)\s*(?:serons[- ]nous|on sera|sera[- ]t[- ]on|tombe|est|sera|c'est)?\s+(.+)$/)) && !/\b(?:on est|sommes)\b/.test(n)) { const d = qDateSeule(m[1]); if (d) return 'Ce sera ' + d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + '.'; }
  return '';
}
{ const _rl = reflexeLocal; reflexeLocal = function (t) { let r = ''; try { r = quotidienLocal(t); } catch (e) { console.warn('quotidien', e); } return r || _rl(t); }; }
