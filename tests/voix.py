"""Parler comme une vraie personne : reconstruit humaniser() depuis src/09-cerveau-cognitif.js et le teste avec node."""
import subprocess, os, tempfile, json
s = open(os.path.join(os.path.dirname(__file__), '..', 'src', '09-cerveau-cognitif.js'), encoding='utf-8').read()
code = s[s.index('const TIC_OUVERTURE'):s.index('function parseBrain')]
CAS = [  # [entrée, sortie attendue]
 ["Excellente question ! Le jazz manouche vient de Django Reinhardt.", "Le jazz manouche vient de Django Reinhardt."],
 ["Absolument ! On y va ce soir.", "On y va ce soir."],
 ["Ah ouais, carrément. N'hésite pas à me dire si tu veux d'autres idées !", "Ah ouais, carrément."],
 ["Bah c'est pas grave. J'espère que ça t'aide !", "Bah c'est pas grave."],
 ["En tant qu'IA, je n'ai pas de goûts. Mais franchement le bleu te va mieux.", "Mais franchement le bleu te va mieux."],
 ["Il est important de noter que la pâte doit reposer une heure.", "la pâte doit reposer une heure."],
 ["**Attention** : c'est brûlant.", "Attention : c'est brûlant."],
 ["## Recette\nMélange tout.", "Recette\nMélange tout."],
 ["Je suis là si tu as besoin. Dors bien.", "Dors bien."],
 # ce qui doit rester intact (naturel)
 ["Je suis là pour toi, tu sais.", "Je suis là pour toi, tu sais."],
 ["mdr t'es bête", "mdr t'es bête"],
 ["Bien sûr que je m'en souviens, idiot.", "Bien sûr que je m'en souviens, idiot."],
 ["N'hésite pas à me dire si tu veux d'autres idées !", "N'hésite pas à me dire si tu veux d'autres idées !"],   # seule phrase : on ne vide jamais une réponse
 ["Quelle question ! Évidemment.", "Évidemment."],
 ["Absolument.", "Absolument."],   # trop court après retrait : gardé
 ["J'hésite pas une seconde, on y va.", "J'hésite pas une seconde, on y va."],
]
js = code + "\nconst C=" + json.dumps(CAS, ensure_ascii=False) + """;
let ok=0;for(const [a,b] of C){const r=humaniser(a);if(r===b)ok++;else console.log('ÉCHEC',JSON.stringify(a),'→',JSON.stringify(r),'attendu',JSON.stringify(b));}
console.log(ok+'/'+C.length+' réussis');"""
d = tempfile.mkdtemp(); f = os.path.join(d, 't.mjs'); open(f, 'w', encoding='utf-8').write(js)
r = subprocess.run(['node', f], capture_output=True, text=True); print(r.stdout + r.stderr[-600:])
