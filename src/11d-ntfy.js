/* ── Ton téléphone à l'heure exacte, Aiko fermée (goulot n°3 levé sans serveur à nous) ──
   Le web seul ne sait pas notifier à l'heure exacte page fermée (Notification Triggers jamais lancé) et l'APK (WebView) n'affiche pas
   les notifications web. ntfy.sh, service public gratuit, sait garder un message et le livrer plus tard (10 s à 3 jours) ; on peut le
   remplacer ou l'annuler par son identifiant. Aiko y programme donc ses rappels, routines et alertes de rendez-vous des 3 prochains
   jours ; l'appli ntfy (Android, iOS) les affiche à l'heure, même Aiko fermée, même depuis l'APK.
   Le sujet est un nom long et aléatoire (le seul « mot de passe ») ; le texte passe par ntfy.sh en clair : il le sait, c'est dit une fois.
   Page ouverte et visible à l'approche de l'heure, le message est annulé : c'est elle qui le dit (pas de doublon). */
const NTFY = { base: 'https://ntfy.sh', horizon: 3 * 864e5 - 10 * 60000, marge: 90000, enCours: false, dernier: 0, erreur: '' };
function ntfyActif() { return !!(life.ntfy && life.ntfy.on && life.ntfy.topic); }
function ntfySujetNeuf() { const a = new Uint8Array(15); crypto.getRandomValues(a); return 'aiko-' + Array.from(a, (x) => 'abcdefghijkmnopqrstuvwxyz23456789'[x % 33]).join(''); }
function ntfyId(cle, t) { let h = 2166136261; const s = cle + '@' + t; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return 'a' + h.toString(36) + Math.round(t / 60000).toString(36); }
/* Ce qui doit sonner dans les 3 prochains jours : [{ id, t, titre, corps }]. */
function ntfyAVenir(now) {
  const n = now === undefined ? Date.now() : now, fin = n + NTFY.horizon, out = [], aj = (cle, t, titre, corps) => { if (t > n + 15000 && t < fin) out.push({ id: ntfyId(cle, t), t, titre, corps }); };
  for (const x of life.reminders) {
    if (x.done) continue;
    if (x.rep && typeof routProchaine === 'function') { let t = x.at; for (let k = 0; k < 8 && t && t < fin; k++) { aj('r:' + x.text, t, 'Aiko — rappel', x.text); t = routProchaine(x.rep, t); } }
    else aj('r:' + x.text, x.at, 'Aiko — rappel', x.text);
  }
  for (const r of life.routines || []) { let t = typeof routProchaine === 'function' ? routProchaine(r.rec, n) : null; for (let k = 0; k < 8 && t && t < fin; k++) { aj('rt:' + r.type, t, r.type === 'bilan' ? 'Aiko — ton bilan du soir' : 'Aiko — ton point du jour', r.type === 'bilan' ? 'C\'est l\'heure de ton bilan : ouvre-moi, je te le fais.' : 'C\'est l\'heure de ton point du jour : ouvre-moi, je te le fais.'); t = routProchaine(r.rec, t); } }
  const av = (life.alerteAvant === undefined ? 10 : life.alerteAvant) * 60000;
  if (av > 0 && typeof ROUT !== 'undefined') for (const e of ROUT.prochains) aj('ev:' + e.cle, e.t - av, 'Aiko — rendez-vous', 'Dans ' + Math.round(av / 60000) + ' minutes : ' + e.titre + (e.lieu ? ', ' + e.lieu : '') + '.');
  return out.sort((a, b) => a.t - b.t).slice(0, 60);
}
/* Titre, heure, lien en paramètres d'adresse (ntfy les accepte) : un en-tête HTTP n'admet pas « — » ni les accents (le navigateur refusait l'envoi),
   et sans en-tête personnalisé la requête est « simple » : pas de requête préalable CORS. */
function _ntfyQ(o) { return '?' + Object.entries(o).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => k + '=' + encodeURIComponent(v)).join('&'); }
async function _ntfyFetch(chemin, opt) {
  const r = await fetch(NTFY.base + '/' + chemin, opt);
  if (!r.ok) throw new Error('ntfy ' + r.status);
  return r;
}
/* Met ntfy.sh en accord avec ce qui doit sonner : programme le nouveau, annule ce qui n'a plus lieu d'être (ou ce qu'elle dira elle-même). */
async function ntfySync(now) {
  if (!ntfyActif() || NTFY.enCours) return null;
  NTFY.enCours = true;
  const n = now === undefined ? Date.now() : now, topic = life.ntfy.topic, env = life.ntfy.env || (life.ntfy.env = {}), bilan = { envoyes: 0, annules: 0, erreurs: 0 };
  try {
    const voulus = ntfyAVenir(n), visible = typeof document !== 'undefined' && !document.hidden;
    const garder = new Set();
    for (const m of voulus) {
      if (visible && m.t - n < NTFY.marge) continue;                                     // elle est à l'écran : c'est elle qui le dira
      garder.add(m.id);
      if (env[m.id]) continue;
      try {
        await _ntfyFetch(encodeURIComponent(topic) + '/' + m.id + _ntfyQ({ title: m.titre, at: String(Math.round(m.t / 1000)), tags: 'bell', click: /^https:/.test(location.href) ? location.href.split('#')[0] : '' }), { method: 'POST', body: m.corps });
        env[m.id] = m.t; bilan.envoyes++;
      } catch (e) { bilan.erreurs++; NTFY.erreur = String(e && e.message || e); }
    }
    for (const id of Object.keys(env)) {
      if (garder.has(id)) continue;
      if (env[id] > n + 10000) { try { await _ntfyFetch(encodeURIComponent(topic) + '/' + id, { method: 'DELETE' }); bilan.annules++; } catch (e) { bilan.erreurs++; NTFY.erreur = String(e && e.message || e); continue; } }
      delete env[id];
    }
    NTFY.dernier = n; if (!bilan.erreurs) NTFY.erreur = ''; saveLife();
    return bilan;
  } finally { NTFY.enCours = false; }
}
/* « relie mon téléphone », « coupe les notifications du téléphone », « teste mon téléphone ». */
function ntfyCommande(t0) {
  const t = String(t0 || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const TEL = '(mon |le |ton )?(telephone|portable|mobile|ntfy)';
  if (!/(telephone|portable|mobile|ntfy)/.test(t)) return null;
  if (new RegExp('(coupe|delie|deconnecte|desactive|arrete)\\S*\\s+' + TEL).test(t) || /plus de notifications? sur (mon |le )?(telephone|portable)/.test(t)) {
    if (!ntfyActif()) return Promise.resolve('Ton téléphone n\'était pas relié.');
    const env = life.ntfy.env || {}, topic = life.ntfy.topic;
    return (async () => { for (const id of Object.keys(env)) if (env[id] > Date.now()) { try { await _ntfyFetch(encodeURIComponent(topic) + '/' + id, { method: 'DELETE' }); } catch (_) {} }
      life.ntfy = { on: false, topic, env: {} }; saveLife(); return 'C\'est coupé : je n\'envoie plus rien sur ton téléphone, et j\'ai annulé ce qui était programmé.'; })();
  }
  if (new RegExp('(teste|essaie)\\S*\\s+' + TEL).test(t)) {
    if (!ntfyActif()) return Promise.resolve('Ton téléphone n\'est pas encore relié : dis « relie mon téléphone ».');
    return _ntfyFetch(encodeURIComponent(life.ntfy.topic) + _ntfyQ({ title: 'Aiko', tags: 'wave' }), { method: 'POST', body: 'C\'est moi. Si tu lis ça, je peux te prévenir même quand je suis fermée.' })
      .then(() => 'Envoyé : tu dois avoir une notification de moi sur ton téléphone.', (e) => 'L\'envoi n\'est pas passé (' + String(e && e.message || e) + ') : vérifie ta connexion, ou ici les sorties réseau sont peut-être bloquées.');
  }
  if (new RegExp('(^|\\s)(relie|connecte|branche|associe|lie)\\S*\\s+' + TEL).test(t) || /active ntfy/.test(t)) {
    if (!life.ntfy || !life.ntfy.topic) life.ntfy = { on: true, topic: ntfySujetNeuf(), env: {} }; else life.ntfy.on = true;
    saveLife(); setTimeout(() => ntfySync().catch(() => {}), 500);
    const s = life.ntfy.topic;
    return Promise.resolve('D\'accord. Installe l\'appli gratuite « ntfy » (Play Store, F-Droid ou App Store), touche « + » et abonne-toi au sujet ' + s
      + ' (serveur ntfy.sh). C\'est votre code secret, ne le partage pas. Ensuite je programme tes rappels, routines et rendez-vous des trois prochains jours : ton téléphone sonnera à l\'heure, même quand je suis fermée. Le texte des rappels passe par le service ntfy.sh. Dis « teste mon téléphone » pour vérifier.');
  }
  return null;
}
setInterval(() => { if (ntfyActif() && Date.now() - NTFY.dernier > 10 * 60000) ntfySync().catch(() => {}); }, 30000);
setInterval(() => { if (ntfyActif() && !document.hidden) ntfySync().catch(() => {}); }, 45000);   // page visible : annule à temps ce qu'elle va dire elle-même
try { document.addEventListener('visibilitychange', () => { if (ntfyActif()) ntfySync().catch(() => {}); }); } catch (_) {}
