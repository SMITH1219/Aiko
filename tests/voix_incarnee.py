"""Voix incarnée (07a) : sens de variation documentés (essoufflée → plus rapide, plus aiguë, groupes de souffle ; triste → plus lente
et plus grave ; tendue → plus aiguë et plus rapide), bornes, et le texte dit ne gagne ni ne perd jamais un mot — banc node sur le code réel."""
import subprocess, os, tempfile
S = open(os.path.join(os.path.dirname(__file__), '..', 'src', '07a-voix-incarnee.js'), encoding='utf-8').read()
js = S + r"""
let ok = 0, n = 0; const t = (nom, cond, info) => { n++; if (cond) ok++; else console.log('ÉCHEC', nom, ':', JSON.stringify(info)); };
const base = { souffle: 15, fatigue: 0, humeur: 0, stress: 0.1, detente: 0.5, blessure: 0 };
const P = (o) => voixProsodie(Object.assign({}, base, o));
const repos = P({});
t('repos : la voix d\'avant (débit 1,02, hauteur 1,15), pas de découpage', Math.abs(repos.rate - 1.02 - 0.006) < 0.01 && Math.abs(repos.pitch - 1.15 - 0.008) < 0.01 && !repos.souffle, repos);
const ess = P({ souffle: 34 });
t('essoufflée après la course : PLUS rapide et plus aiguë (Trouvain & Truong 2015), groupes de souffle', ess.rate > repos.rate && ess.pitch > repos.pitch && ess.souffle && ess.groupe >= 5 && ess.groupe <= 9, ess);
const triste = P({ humeur: -0.8 });
t('triste : plus lente et plus grave', triste.rate < repos.rate - 0.08 && triste.pitch < repos.pitch - 0.05, triste);
const tendue = P({ stress: 0.9 });
t('tendue : plus aiguë et plus rapide (tonus sympathique)', tendue.pitch > repos.pitch + 0.04 && tendue.rate > repos.rate, tendue);
const epuisee = P({ fatigue: 0.9 });
t('épuisée au calme : plus lente, plus basse, plus douce', epuisee.rate < repos.rate && epuisee.pitch < repos.pitch && epuisee.volume < 0.9, epuisee);
const fatEss = P({ fatigue: 0.9, souffle: 34 });
t('fatiguée MAIS essoufflée : c\'est le souffle qui domine (pas de ralentissement)', fatEss.rate >= repos.rate && fatEss.souffle, fatEss);
const mal = P({ blessure: 0.8 });
t('douleur qui blesse : voix crispée, plus aiguë', mal.pitch > repos.pitch + 0.03 && mal.raisons.includes('a mal'), mal);
const ext = P({ souffle: 80, stress: 1, humeur: 1, blessure: 1 }), ext2 = P({ humeur: -1, fatigue: 1, detente: 1 });
t('bornes : jamais hors 0,8–1,2 (débit), 0,9–1,35 (hauteur), 0,7–1 (volume)', [ext, ext2].every((x) => x.rate >= 0.8 && x.rate <= 1.2 && x.pitch >= 0.9 && x.pitch <= 1.35 && x.volume >= 0.7 && x.volume <= 1), [ext, ext2]);
const long = "Je sors du tapis de course et franchement je suis contente parce que j'ai tenu tout le fractionné sans m'arrêter une seule fois, tu te rends compte ? Bon, je reprends mon souffle et on en parle.";
const dit = voixTexte(long, ess), mots = (x) => x.replace(/…/g, ' ').split(/\s+/).map((w) => w.replace(/[.,;:!?]+$/g, '')).filter(Boolean);
t('essoufflée : des pauses insérées dans la phrase longue', (dit.match(/…/g) || []).length >= 2, dit);
t('jamais un mot ajouté ni retiré (seulement des pauses)', mots(dit).join('|') === mots(long).join('|'), { dit, long });
t('au repos : le texte dit est EXACTEMENT le texte', voixTexte(long, repos) === long, '');
t('jamais de pause juste après un petit mot (« de… », « je… », « le… »)', !/\b(de|le|la|je|un|une|du|et)…/i.test(dit), dit);
t('phrase courte essoufflée : laissée telle quelle', voixTexte('Oui, vas-y.', ess) === 'Oui, vas-y.', voixTexte('Oui, vas-y.', ess));
console.log(ok + '/' + n + ' réussis');
"""
d = tempfile.mkdtemp(); f = os.path.join(d, 't.mjs'); open(f, 'w', encoding='utf-8').write(js)
r = subprocess.run(['node', f], capture_output=True, text=True)
print(r.stdout or r.stderr)
