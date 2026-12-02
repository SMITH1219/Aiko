"""Cortex local vivant (étage A du moteur d'Aiko) : réponses composées depuis son état RÉEL, hors connexion — banc node sur le code réel."""
import subprocess, json, os, tempfile
S = open(os.path.join(os.path.dirname(__file__), '..', 'src', '06a-cortex-local.js'), encoding='utf-8').read()
js = """
const window = { __noCortexLocal: 0 };
const VECU = { humeur: -0.5 }; const EFFORT = { fatigue: 0.7 };
const VIE = { act: null, phase: '', journal: [{ quand: Date.now() - 300000, nom: 'courir sur le tapis' }] };
const doulCourb = (z) => (z === 'cuisse' || z === 'mollet' ? 0.5 : 0); const doulTension = (z) => 0.2;
const lastTouch = null;
const goutsCharger = () => ({ items: { a: { nom: 'le yoga du matin', val: 0.8 }, b: { nom: 'le bruit du bar', val: -0.7 }, c: { nom: 'tiède', val: 0.2 } } });
const memories = ["Il prépare un voyage à Lisbonne en mars avec son frère", "Son plat préféré est le curry vert"];
const life = { notes: [{ text: 'rappeler le dentiste jeudi' }], savoirs: [] };
""" + S.replace('window.__noCortexLocal', 'window.__noCortexLocal') + """
let ok = 0, n = 0; const t = (nom, cond, info) => { n++; if (cond) ok++; else console.log('ÉCHEC', nom, ':', String(info).slice(0, 220)); };
const norm = (x) => x.toLowerCase();
let r = cerveauLocal(norm('comment tu te sens ?'), 'Comment tu te sens ?');
t('état : il répond toujours, avec son état réel', r && r.conf > 0.9 && /tendue|cran/.test(r.reply) && /fatigu|rincée/.test(r.reply), r && r.reply);
t('état : il tutoie et parle oral, sans liste ni gras', r && !/vous\\b|\\*\\*|^-/.test(r.reply), r && r.reply);
let r2 = cerveauLocal(norm('comment tu te sens ?'), '');
t('variation : deux fois la même question, pas mot pour mot pareil', r2 && r2.reply !== r.reply, r2 && r2.reply);
r = cerveauLocal(norm('tu fais quoi ?'), '');
t('activité : sa vraie vie (elle sort de courir)', r && /courir/.test(r.reply), r && r.reply);
r = cerveauLocal(norm("tu te souviens de mon voyage ?"), '');
t('souvenir retrouvé : Lisbonne ressort', r && /Lisbonne/.test(r.reply), r && r.reply);
r = cerveauLocal(norm("tu te souviens du code nucléaire ?"), '');
t('souvenir absent : elle le DIT au lieu d\\'inventer', r && /ne me revient pas|redis-moi/i.test(r.reply), r && r.reply);
r = cerveauLocal(norm("qu'est-ce que tu aimes ?"), '');
t('goûts : les forts, vécus, pas les tièdes', r && /yoga/.test(r.reply) && /bar/.test(r.reply) && !/tiède/.test(r.reply), r && r.reply);
r = cerveauLocal(norm('tu as mal quelque part ?'), '');
t('corps : courbatures dites honnêtement', r && /courbatur/.test(r.reply), r && r.reply);
r = cerveauLocal(norm('qui es-tu ?'), '');
t('identité : Aiko, vivante même sans internet', r && /Aiko/.test(r.reply) && /sans internet/.test(r.reply), r && r.reply);
r = cerveauLocal(norm('explique-moi la relativité générale'), '');
t('question ouverte : null — il laisse la main aux moteurs', r === null, JSON.stringify(r));
r = cerveauLocal(norm('quelle heure il est ?'), '');
t('heure : format parlé français', r && /Il est \\d{2}:\\d{2}|Il est \\d{1,2}/.test(r.reply), r && r.reply);
const toutes = ['comment tu te sens ?', 'tu fais quoi ?', "qu'est-ce que tu aimes ?", 'qui es-tu ?'].map((q) => (cerveauLocal(norm(q), '') || {}).reply || '');
t('jamais de tics d\\'assistante', toutes.every((x) => !/en tant qu|n'hésite pas|je reste disponible/i.test(x)), toutes.join(' | '));
console.log(ok + '/' + n + ' réussis');
"""
d = tempfile.mkdtemp(); f = os.path.join(d, 't.mjs'); open(f, 'w', encoding='utf-8').write(js)
r = subprocess.run(['node', f], capture_output=True, text=True)
print(r.stdout or r.stderr)
