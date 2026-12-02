"""Routines d'assistante (11a) : récurrences en langage courant, lecture tolérante de l'agenda et des mails, briefing et bilan
composés sur place, commandes, horloge des routines et alerte avant rendez-vous — banc node sur le code réel (dépendances simulées)."""
import subprocess, os, tempfile
S = open(os.path.join(os.path.dirname(__file__), '..', 'src', '11a-routines.js'), encoding='utf-8').read()
js = r"""
let life = { name: 'Aman', tasks: [], reminders: [], lastSeen: 1, lastDay: '' }, cap = {}, DIRECT = false, ownOk = false, brainNet = null, thinking = false;
const TOOLS = { list: [] }, document = { hidden: false }, DITS = [], LANCES = [];
const saveLife = () => {}, persist = () => {}, setThinking = () => {}, setInterval = () => 0;
const sayAsAiko = (r) => DITS.push(r.reply);
const _short = (x, n) => String(typeof x === 'string' ? x : JSON.stringify(x)).slice(0, n);
const _isoLocal = (d) => d.toISOString().slice(0, 19);
let CAL = null; const _tool = async (s, n, i) => (s === 'Google Calendar' ? CAL : null);
const gatherBrief = async () => ({ text: '', cal: false, mail: false, ev: [], mails: [] });
const briefPrompt = () => 'x', askClaude = async () => null;
""" + S + r"""
let ok = 0, n = 0; const t = (nom, cond, info) => { n++; if (cond) ok++; else console.log('ÉCHEC', nom, ':', JSON.stringify(info)); };
const R = routRecurrence;
t('« tous les jours à 8h »', JSON.stringify(R('tous les jours à 8h')) === JSON.stringify({ jours: [0,1,2,3,4,5,6], h: 8, m: 0 }), R('tous les jours à 8h'));
t('« en semaine à 7h30 »', JSON.stringify(R('en semaine à 7h30')) === JSON.stringify({ jours: [1,2,3,4,5], h: 7, m: 30 }), R('en semaine à 7h30'));
t('« chaque lundi et jeudi 9:15 »', JSON.stringify(R('chaque lundi et jeudi 9:15')) === JSON.stringify({ jours: [1,4], h: 9, m: 15 }), R('chaque lundi et jeudi 9:15'));
t('« tous les soirs » → 20h ; « le week-end à 10h »', R('tous les soirs').h === 20 && R('le week-end à 10h').jours.join() === '0,6', [R('tous les soirs'), R('le week-end à 10h')]);
t('pas de répétition → null (« demain 18h », « lundi 9h »)', R('demain 18h') === null && R('lundi 9h') === null, [R('demain 18h'), R('lundi 9h')]);
{ const mer = new Date(2026, 11, 2, 10, 0).getTime();   // mercredi 2 déc. 2026, 10h
  const p = routProchaine(R('chaque lundi 9h'), mer), d = new Date(p);
  t('prochaine occurrence : lundi suivant 9h00', d.getDay() === 1 && d.getHours() === 9 && d.getDate() === 7, d.toString());
  const q = routProchaine(R('tous les jours à 8h'), mer); t('tous les jours 8h vu à 10h → demain 8h', new Date(q).getDate() === 3 && new Date(q).getHours() === 8, new Date(q).toString());
  const r = routDerniere(R('tous les jours à 8h'), mer); t('dernière occurrence passée : aujourd\'hui 8h', new Date(r).getDate() === 2 && new Date(r).getHours() === 8, new Date(r).toString()); }
{ const x = { at: Date.now() - 5000, text: 'eau', done: false, rep: R('tous les jours à 8h') };
  t('rappel récurrent qui sonne : reprogrammé, pas effacé', routRappelSuivant(x) && !x.done && x.at > Date.now(), x);
  t('rappel simple : non reprogrammé', !routRappelSuivant({ at: 1, text: 'a' }), ''); }
const calApi = JSON.stringify({ summary: 'moi@mail', timeZone: 'Europe/Zurich', events: [
  { id: 'a', summary: 'Dentiste', start: { dateTime: '2026-12-03T14:30:00+07:00' }, location: 'Silom' },
  { id: 'b', summary: 'Anniversaire Léa', start: { date: '2026-12-03' } },
  { id: 'c', summary: 'Annulé', status: 'cancelled', start: { dateTime: '2026-12-03T09:00:00+07:00' } },
  { id: 'a', summary: 'Dentiste', start: { dateTime: '2026-12-03T14:30:00+07:00' } }] });
const ev = routEvenements(calApi);
t('agenda : texte JSON lu, racine du calendrier ignorée, annulé écarté, doublon fusionné', ev.length === 2 && ev.some((e) => e.titre === 'Dentiste' && e.lieu === 'Silom') && ev.some((e) => e.jour), ev);
t('agenda : heure exacte avec son fuseau', ev.find((e) => e.titre === 'Dentiste').t === Date.parse('2026-12-03T07:30:00Z'), ev);
t('agenda vide ({}) : aucun événement, pas d\'erreur', routEvenements({}).length === 0 && routEvenements('pas du json').length === 0, '');
const mailApi = { threads: [
  { id: 't1', messageCount: 2, messages: [{ id: 'm1', sender: 'Marie Dupont <marie@x.fr>', subject: 'Devis à valider avant vendredi', snippet: 'Peux-tu confirmer ?', labelIds: ['INBOX', 'UNREAD'] }] },
  { id: 't2', messages: [{ id: 'm2', sender: 'no-reply@shop.com', subject: 'Promo -50%', labelIds: ['CATEGORY_PROMOTIONS'] }] },
  { id: 't3', messages: [{ id: 'm3', sender: { name: 'Paul', email: 'p@y.com' }, subject: 'Photos de samedi', snippet: 'Les voilà', labelIds: ['INBOX'] }] }] };
const ml = routMails(mailApi);
t('mails : pubs et no-reply écartés, nom de l\'expéditeur extrait', ml.length === 2 && ml[0].de === 'Marie Dupont' && ml[1].de === 'Paul', ml);
t('mails : celui qui demande une action passe en premier', ml[0].action && !ml[1].action, ml);
life.tasks = [{ text: 'envoyer la facture', done: false }, { text: 'réserver le vol', done: false }];
const b = briefLocal({ cal: true, mail: true, ev: ev.map((e) => Object.assign({}, e, { t: e.jour ? e.t : Date.now() + 60000 })), mails: ml });
t('briefing local : rendez-vous, mail à traiter, tâches, priorités et offre d\'action', /Au programme : .*Dentiste à \d+h/.test(b) && /Marie Dupont à propos de « Devis/.test(b) && /envoyer la facture/.test(b) && /priorités/.test(b) && /prépare une réponse à Marie Dupont \?$/.test(b) && /2 mails à regarder : /.test(b), b);
const b2 = briefLocal({ cal: false, mail: false, ev: [], mails: [] });
t('briefing local sans connecteurs : le dit simplement', /agenda n'est pas connecté/.test(b2) && /Gmail n'est pas connecté/.test(b2), b2);
life.tasks = [{ text: 'facture', done: true, doneAt: Date.now() }, { text: 'vol', done: false }];
const bl = bilanLocal({ cal: true, ev: [{ titre: 'Réunion', t: Date.now() + 864e5, jour: false }] });
t('bilan local : bouclé, reste, premier rendez-vous de demain', /bouclé une tâche : « facture »/.test(bl) && /reste 1/.test(bl) && /Demain, premier rendez-vous : Réunion/.test(bl), bl);
const c1 = routCommande('Fais-moi un briefing chaque matin à 7h30');
t('commande : briefing programmé chaque matin 7h30', life.routines.length === 1 && life.routines[0].type === 'brief' && life.routines[0].rec.h === 7 && life.routines[0].rec.m === 30 && /tous les jours à 7h30/.test(c1), [c1, life.routines]);
const c2 = routCommande('bilan tous les soirs');
t('commande : bilan sans heure → 20h (soir)', life.routines.find((r) => r.type === 'bilan').rec.h === 20, [c2, life.routines]);
t('commande : « fais-moi un briefing » sans répétition → laissé au cerveau', routCommande('fais-moi un briefing') === '', '');
t('commande : préviens-moi 15 min avant mes rendez-vous', /15 minutes/.test(routCommande('préviens-moi 15 minutes avant mes rendez-vous')) && life.alerteAvant === 15, life.alerteAvant);
t('commande : ne me préviens plus avant mes rdv', /plus avant/.test(routCommande('ne me préviens plus avant mes rdv')) && life.alerteAvant === 0, life.alerteAvant);
t('commande : arrête le bilan', /arrêté/.test(routCommande('arrête le bilan du soir')) && !life.routines.some((r) => r.type === 'bilan'), life.routines);
t('« mes routines » : liste lisible', /Briefing tous les jours à 7h30/.test(routCommande('mes routines')), routCommande('mes routines'));
t('phrase ordinaire : pas une commande', routCommande('je vais au rendez-vous avec Léa ce soir') === '' && routCommande('quelle alerte météo ?') === '', '');
{ life.routines = [{ type: 'brief', rec: { jours: [0,1,2,3,4,5,6], h: 8, m: 0 }, cree: 0, dernier: 0 }];
  const huit = new Date(); huit.setHours(8, 5, 0, 0);
  t('horloge : la routine de 8h se lance à 8h05', routTick(huit.getTime()) === 'brief' && life.routines[0].dernier === huit.getTime(), life.routines);
  t('horloge : pas deux fois', routTick(huit.getTime() + 15000) === null, '');
  life.routines[0].dernier = 0; const onze = new Date(); onze.setHours(11, 0, 0, 0);
  t('horloge : routine ratée depuis plus de 2 h → pas lancée en retard', routTick(onze.getTime()) === null, ''); }
{ life.routines = []; life.alerteAvant = 10; life.alertes = []; DITS.length = 0; const n0 = Date.now();
  ROUT.prochains = [{ cle: 'x1', t: n0 + 8 * 60000, titre: 'Dentiste', lieu: 'Silom', jour: false }, { cle: 'x2', t: n0 + 50 * 60000, titre: 'Appel', jour: false }];
  t('alerte : 8 min avant → « Dans 8 minutes : Dentiste, Silom »', routTick(n0) === 'alerte' && DITS[0] === 'Dans 8 minutes : Dentiste, Silom.', DITS);
  t('alerte : une seule fois, et pas celle dans 50 min', routTick(n0 + 15000) === null && DITS.length === 1, DITS);
  thinking = true; ROUT.prochains.push({ cle: 'x3', t: n0 + 60000, titre: 'Z', jour: false });
  t('elle ne coupe pas une réponse en cours', routTick(n0) === null, ''); thinking = false; }
console.log(ok + '/' + n + ' réussis');
"""
d = tempfile.mkdtemp(); f = os.path.join(d, 't.mjs'); open(f, 'w', encoding='utf-8').write(js)
r = subprocess.run(['node', f], capture_output=True, text=True, env=dict(os.environ, TZ='Asia/Bangkok'))
print(r.stdout or r.stderr)
