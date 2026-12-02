"""Noyau d'identité (constance inter-moteurs) : le rappel vivant est ré-ancré avant chaque réponse, et les tics « en tant qu'IA » sautent — banc node sur le code réel."""
import subprocess, json, os, tempfile
S8 = open(os.path.join(os.path.dirname(__file__), '..', 'src', '08-memoire-vie.js'), encoding='utf-8').read()
S9 = open(os.path.join(os.path.dirname(__file__), '..', 'src', '09-cerveau-cognitif.js'), encoding='utf-8').read()
a = S8.index('function identiteNoyau()'); b = S8.index('\n}\n', a) + 3
noyau = S8[a:b]
a = S9.index('function humaniser('); b = S9.index('\n}\n', a) + 3
humain = S9[a:b]
c = S9.index('const TIC_OUVERTURE'); d = S9.index('function humaniser(')
tics = S9[c:d]
js = """
const life = { name: 'Aman' };
const VECU = { humeur: -0.5 }; const EFFORT = { fatigue: 0.7 };
const VIE = { act: null, journal: [{ quand: Date.now() - 60000, nom: 'courir' }] };
const doulCourb = (z) => (z === 'cuisse' ? 0.5 : 0);
const goutsCharger = () => ({ items: { a: { nom: 'le jazz', val: 0.8 }, b: { nom: 'le froid', val: -0.7 }, c: { nom: 'bof', val: 0.1 } } });
""" + noyau + tics + humain + """
let ok = 0, n = 0; const t = (nom, cond, info) => { n++; if (cond) ok++; else console.log('ÉCHEC', nom, ':', info || ''); };
const k = identiteNoyau();
t('noyau : identité et tutoiement', /tu es Aiko/.test(k) && /tutoies toujours Aman/.test(k), k.slice(0, 120));
t('noyau : interdits d\\'assistante', /en tant qu/.test(k) && /n'hésite pas/.test(k), '');
t('noyau : état VRAI du corps, en mots sans chiffres', /tendue/.test(k) && /fatiguée/.test(k) && /courir/.test(k) && /courbaturés/.test(k) && !/\\d/.test(k), k);
t('noyau : ses goûts forts, pas les tièdes', /le jazz/.test(k) && /le froid/.test(k) && !/bof/.test(k), '');
// le ré-ancrage est bien AVANT le dernier message (vérifié sur la vraie construction, pas une copie)
const SRC = """ + json.dumps(S9[S9.index('function brainMessages'):S9.index('\n}\n', S9.index('function brainMessages')) + 3], ensure_ascii=False) + """;
t('brainMessages : ré-ancrage avant la réponse', /noyau/.test(SRC) && SRC.indexOf('noyau ?') > SRC.indexOf('history.slice(-24)'), '');
t('humaniser : « en tant qu\\'IA, » saute, la phrase reste', humaniser("En tant qu'IA, je trouve ton idée excellente et je la retiens.") === 'Je trouve ton idée excellente et je la retiens.', JSON.stringify(humaniser("En tant qu'IA, je trouve ton idée excellente et je la retiens.")));
t('humaniser : « en tant qu\\'assistante virtuelle » aussi', !/en tant qu/i.test(humaniser('Bonne idée. En tant qu’assistante virtuelle, je peux organiser ça demain.')), humaniser('Bonne idée. En tant qu’assistante virtuelle, je peux organiser ça demain.'));
t('humaniser : ne touche pas une phrase saine', humaniser('Je suis contente de te voir, raconte-moi ta journée.') === 'Je suis contente de te voir, raconte-moi ta journée.', '');
const long = "Je suis un modèle de langage entraîné par une entreprise. Mais surtout, ton projet avance bien et j'en suis fière.";
t('humaniser : l\\'aveu de modèle saute quand il reste une vraie phrase', !/modèle de langage/.test(humaniser(long)) && /fière/.test(humaniser(long)), humaniser(long));
console.log(ok + '/' + n + ' réussis');
"""
d2 = tempfile.mkdtemp(); f = os.path.join(d2, 't.mjs'); open(f, 'w', encoding='utf-8').write(js)
r = subprocess.run(['node', f], capture_output=True, text=True)
print(r.stdout or r.stderr)
