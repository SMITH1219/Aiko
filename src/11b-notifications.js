/* ── Notifications : Aiko te joint quand la page n'est pas devant toi (chantier 5) ──
   Ce que permet le web aujourd'hui, sans serveur (vérifié) :
   - page ouverte mais en arrière-plan (autre onglet, autre appli, écran éteint tant que le système la garde) : notification système
     à l'heure, par le service worker (les minuteries d'arrière-plan sont ralenties par le navigateur : jusqu'à ~1 min de retard) ;
   - appli installée (Chrome) : synchronisation périodique en arrière-plan — le navigateur réveille le service worker de temps en temps
     (fréquence décidée par Chrome selon l'usage, pas d'heure précise) ; il rattrape alors rappels, routines, rendez-vous proches
     et, au plus une fois par jour, une question qu'elle voulait te poser ;
   - l'API qui programmerait une notification à l'heure exacte page fermée (Notification Triggers) n'a jamais été lancée par Chrome :
     pour l'heure exacte page fermée, il faut un petit serveur d'envoi (Web Push). Non branché ici.
   Rien n'est demandé tant qu'il ne l'a pas dit : « active les notifications ». */
const NOTIF = { cache: 'aiko-planning', tag: 'aiko-rappels', derniereEcriture: 0 };
function notifSupport() {
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator)) return 'ce navigateur ne sait pas afficher de notifications';
  if (typeof IN_APP !== 'undefined' && IN_APP) return 'l\'appli Android actuelle (WebView) n\'affiche pas les notifications web : il faudrait l\'ajouter dans son code Android';
  try { if (window.top !== window) return 'ici je suis dans un cadre (claude.ai), où les notifications sont bloquées : ouvre-moi depuis smith1219.github.io/Aiko'; } catch (_) { return 'ici je suis dans un cadre, où les notifications sont bloquées'; }
  if (!window.isSecureContext) return 'il faut une adresse sécurisée (https)';
  return '';
}
function notifActives() { return !!(life.notifs && !notifSupport() && Notification.permission === 'granted'); }
async function notifEnvoyer(titre, corps, o) {
  if (!notifActives()) return false;
  const opt = { body: String(corps || '').slice(0, 480), tag: (o && o.tag) || undefined, renotify: !!(o && o.tag), icon: 'icon-192.png', badge: 'icon-192.png', data: { url: location.href.split('#')[0] } };
  if (o && o.image) opt.image = o.image;
  try { const reg = await navigator.serviceWorker.getRegistration(); if (reg) { await reg.showNotification(titre, opt); return true; } } catch (_) {}
  try { new Notification(titre, opt); return true; } catch (_) { return false; }
}
/* Ce que le service worker doit savoir pour te joindre page fermée : écrit dans un cache à part (lu par sw.js). */
async function notifPlanning() {
  if (!notifActives() || typeof caches === 'undefined') return false;
  const now = Date.now();
  const p = {
    maj: now, nom: life.name || '',
    rappels: life.reminders.filter((x) => !x.done && (x.rep || x.at > now - 864e5)).slice(-40).map((x) => ({ cle: 'r:' + x.text + ':' + (x.rep ? JSON.stringify(x.rep) : x.at), at: x.at, text: x.text, rep: x.rep || null })),
    routines: (life.routines || []).map((r) => ({ type: r.type, rec: r.rec, cree: r.cree })),
    evenements: (typeof ROUT !== 'undefined' ? ROUT.prochains : []).map((e) => ({ cle: e.cle, t: e.t, titre: e.titre, lieu: e.lieu })),
    alerteAvant: life.alerteAvant === undefined ? 10 : life.alerteAvant,
    suivis: (life.follow || []).filter((f) => !f.done).slice(-10).map((f) => ({ cle: 's:' + f.text, at: f.at, text: f.text })),
  };
  try { const c = await caches.open(NOTIF.cache); await c.put('planning.json', new Response(JSON.stringify(p), { headers: { 'content-type': 'application/json' } })); NOTIF.derniereEcriture = now; return true; } catch (_) { return false; }
}
async function notifPeriodique() {
  try {
    const reg = await navigator.serviceWorker.ready;
    if (!reg || !('periodicSync' in reg)) return 'non';
    const st = await navigator.permissions.query({ name: 'periodic-background-sync' });
    if (st.state !== 'granted') return 'non';   // Chrome ne l'accorde qu'à l'appli installée
    await reg.periodicSync.register(NOTIF.tag, { minInterval: 15 * 60000 });   // Chrome espace lui-même selon l'usage
    return 'oui';
  } catch (_) { return 'non'; }
}
async function notifDemander() {
  const pb = notifSupport(); if (pb) return 'Je ne peux pas t\'envoyer de notifications : ' + pb + '.';
  let p = Notification.permission;
  if (p === 'default') { try { p = await Notification.requestPermission(); } catch (_) { p = Notification.permission; } }
  if (p !== 'granted') return p === 'denied' ? 'Les notifications sont bloquées pour moi dans ton navigateur : autorise-les dans les réglages du site, puis redis-le-moi.' : 'Tu n\'as pas encore accepté : redis « active les notifications » quand tu veux.';
  life.notifs = true; saveLife(); await notifPlanning();
  const per = await notifPeriodique();
  return 'C\'est activé : quand je ne suis pas à l\'écran, je t\'envoie tes rappels, tes routines et l\'heure de tes rendez-vous en notification.'
    + (per === 'oui' ? ' Même page fermée, ton téléphone me réveille de temps en temps pour rattraper ce qui est passé — pas à la minute près.' : ' Page fermée, je ne peux te joindre que si tu m\'installes comme appli (menu de Chrome, « Installer l\'application ») ; sinon garde-moi ouverte en arrière-plan.');
}
/* « active les notifications », « désactive les notifications », « tes notifications ? » — renvoie une promesse de réponse, ou null. */
function notifCommande(t0) {
  const t = String(t0 || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  if (!/notif/.test(t)) return null;
  if (/(desactive|coupe|arrete|stop|enleve|retire)\S*\s+(les |des |tes |mes )?notif|plus de notif/.test(t)) return Promise.resolve((life.notifs = false, saveLife(), 'D\'accord, plus de notifications. Je te dirai tout quand tu reviens.'));
  if (/(^|\s)(active|autorise|allume|branche|mets)\S*\s+(les |des |tes |mes )?notif|envoie.{0,12}notif/.test(t)) return notifDemander();
  if (/^\s*(tes |mes |les )?notifications?\s*\??\s*$/.test(t)) {
    const pb = notifSupport();
    return Promise.resolve(pb ? 'Pas de notifications possibles ici : ' + pb + '.' : notifActives() ? 'Les notifications sont actives.' : 'Elles sont coupées. Dis « active les notifications » pour que je te joigne quand je ne suis pas à l\'écran.');
  }
  return null;
}
/* Page en arrière-plan : ce qui serait dit à voix haute part en notification. */
async function notifRoutine(type) {
  let d = null; try { d = await routRassembler(type); } catch (_) { d = { cal: false, mail: false, ev: [], mails: [] }; }
  const texte = type === 'bilan' ? bilanLocal(d) : briefLocal(d);
  if (type === 'brief') life.dernierBrief = Date.now();
  saveLife();
  return notifEnvoyer(type === 'bilan' ? 'Aiko — ton bilan du soir' : 'Aiko — ton point du jour', texte, { tag: 'routine-' + type });
}
setInterval(() => { if (notifActives() && Date.now() - NOTIF.derniereEcriture > 60000) notifPlanning().catch(() => {}); }, 20000);
try { document.addEventListener('visibilitychange', () => { if (document.hidden && notifActives()) notifPlanning().catch(() => {}); }); } catch (_) {}
