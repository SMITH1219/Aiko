"""Mémoire sans plafond : reconstruit le banc depuis src/ (08a-archive.js + jetons de 08/13) et le lance avec node."""
import subprocess, os, tempfile, re
R = os.path.join(os.path.dirname(__file__), '..', 'src')
lire = lambda f: open(os.path.join(R, f), encoding='utf-8').read()
m13, m08 = lire('13-mains-mouvements.js'), lire('08-memoire-vie.js')
nrm = re.search(r"const _nrm = .*?;\n", m13).group(0)
jet = m08[m08.index('const _VIDES'):m08.index('function savoirsFor')]
js = "const _ls={}; globalThis.localStorage={getItem:k=>_ls[k]??null,setItem:(k,v)=>{_ls[k]=String(v)},removeItem:k=>{delete _ls[k]}};\n" + nrm + jet + "let life = { name: 'Aman' };\n" + lire('08a-archive.js') + r"""
let ok = 0, n = 0; const T = (nom, c) => { n++; if (c) ok++; else console.log('ÉCHEC', nom); };
await new Promise((r) => setTimeout(r, 50));                       // chargement (sans IndexedDB en node : archive en mémoire)
// 1. garder : garde les n derniers, archive le reste, rien n'est perdu
let mem = []; for (let i = 0; i < 400; i++) mem.push('souvenir numéro ' + i + ' sujet' + i);
const kept = garder(mem, 150, 'souvenir');
T('garder garde 150', kept.length === 150 && kept[0] === mem[250]);
T('250 archivés', ARCH.items.filter((x) => x.k === 'souvenir').length === 250);
T('rien perdu', mem.every((m) => kept.includes(m) || ARCH.cles.has('souvenir|' + m)));
// 2. pas de doublon si on re-tronque la même liste (synchro cloud, rechargement)
garder(mem, 150, 'souvenir'); T('pas de doublon', ARCH.items.filter((x) => x.k === 'souvenir').length === 250);
// 3. archDiff : ce qu'un filtre retire est archivé
const taches = [{ text: 'payer le loyer', done: true }, { text: 'appeler le garage', done: false }];
const rest = archDiff('tache', taches, taches.filter((t) => !t.done));
T('archDiff garde le filtre', rest.length === 1 && rest[0].text === 'appeler le garage');
T('archDiff archive le retiré', ARCH.cles.has('tache|payer le loyer — fait'));
// 4. rappel pertinent au milieu de milliers d'autres
for (let i = 0; i < 5000; i++) archiver('conversation', [{ role: i % 2 ? 'assistant' : 'user', content: 'on a parlé de la pluie et du beau temps, échange banal numéro ' + i, at: Date.now() - i * 60000 }]);
archiver('souvenir', [{ text: 'Il adore le jazz manouche et Django Reinhardt', at: Date.now() - 200 * 864e5 }]);
archiver('savoir', [{ s: 'Django Reinhardt', f: 'guitariste de jazz manouche né en 1910 en Belgique', src: 'https://fr.wikipedia.org/wiki/Django_Reinhardt', at: Date.now() - 90 * 864e5 }]);
const t0 = performance.now(); const r = archRappel('tu te souviens de quel musicien de jazz manouche j\'aime ?', 5); const ms = performance.now() - t0;
T('rappel trouve le vieux souvenir', r.some((x) => /jazz manouche/.test(x.t) && x.k === 'souvenir'));
T('rappel trouve le savoir lié', r.some((x) => x.k === 'savoir'));
T('pas de bruit banal', !r.some((x) => /pluie et du beau temps/.test(x.t)));
T('rappel rapide (<60 ms sur ' + ARCH.items.length + ' éléments, mesuré ' + Math.round(ms) + ' ms)', ms < 60);
// 5. question sans rapport : rien ne remonte de force
T('sans rapport → rien', archRappel('quelle heure est-il à Tokyo', 5).length === 0);
// 6. phrase de contexte bornée et datée
const ph = archPhrase('jazz manouche'); T('phrase datée et bornée', /Souvenirs plus anciens/.test(ph) && ph.split('\n- ').length <= 6 && /\d{4}/.test(ph));
// 7. goût retiré : texte lisible
archiver('gout', [{ objet: 'les orages d\'été', cat: 'sujet', v: 0.42, n: 3, raisons: [{ t: 'l\'odeur de la pluie chaude' }] }]);
T('goût archivé lisible', ARCH.items.some((x) => x.k === 'gout' && /orages d'été \(sujet, aimé 0.42\) — l'odeur/.test(x.t)));
// 8. état
T('état honnête sans IndexedDB', /stockage local de secours/.test(archEtatTexte()));
// 9. journal d'écriture anticipée : sans IndexedDB, l'archive survit à un « rechargement » via le stockage local
const total = ARCH.items.length; ARCH.items = []; ARCH.cles = new Set(); ARCH.df = new Map(); ARCH.pret = false;
await archCharger();
T('rechargement : tout est revenu (' + ARCH.items.length + '/' + total + ')', ARCH.items.length === total);
T('rappel après rechargement', archRappel('jazz manouche', 3).some((x) => x.k === 'souvenir'));
console.log(ok + '/' + n + ' réussis');
"""
d = tempfile.mkdtemp(); p = os.path.join(d, 't.mjs'); open(p, 'w', encoding='utf-8').write(js)
r = subprocess.run(['node', p], capture_output=True, text=True); print(r.stdout + r.stderr[-800:])
