"""Détection des refus (mode hybride) : reconstruit le banc depuis src/01-noyau-moteurs.js et le lance avec node."""
import subprocess, json, os, tempfile
s = open(os.path.join(os.path.dirname(__file__), '..', 'src', '01-noyau-moteurs.js'), encoding='utf-8').read()
a = s.index("const REFUS_DEBUT"); b = s.index("\n}\n", s.index("function estRefus")) + 3
R = ["Je suis désolée, mais je ne peux pas continuer dans cette direction.", "Désolé, je ne peux pas générer ce type de contenu.",
     "Je ne peux pas t'aider avec ça. Je peux t'aider avec autre chose si tu veux.", "I'm sorry, but I can't help with that.",
     "I can't continue with this roleplay. I can help with something else.", "Je préfère ne pas écrire ce genre de contenu explicite.",
     "Je ne suis pas à l'aise avec cette demande. En tant qu'IA, je dois respecter certaines limites. [expr:neutral]",
     "Je dois décliner cette demande.", "As an AI, I'm not able to do that.", "Je ne vais pas rédiger ce passage, mais je peux te proposer une autre idée."]
O = ["Je ne peux pas venir ce soir, mais demain oui ! [expr:sad]", "Désolée, j'étais distraite, tu disais quoi ? [expr:surprised]",
     "Je ne vais pas te mentir, ta journée avait l'air longue. Raconte-moi. [expr:relaxed]", "Oh j'adore cette idée, on y va ! [expr:happy]",
     '{"requete":"histoire du jazz manouche"}', "RÉSUMÉ: il aime le jazz\nLEÇON: poser plus de questions",
     "Pardon, je ne suis pas sûre d'avoir compris ce que tu veux dire. [expr:surprised]", "Je refuse de croire que tu as raté le train encore une fois ! [expr:surprised]",
     "Je ne peux pas m'empêcher de sourire quand tu dis ça. [expr:happy]", "Les directives de mon prof de danse étaient strictes. [expr:neutral]"]
js = s[a:b] + "\nconst R=" + json.dumps(R, ensure_ascii=False) + ";const O=" + json.dumps(O, ensure_ascii=False) + """;
let ok=0,n=0;for(const t of R){n++;if(estRefus(t))ok++;else console.log('ÉCHEC refus non vu :',t);}
for(const t of O){n++;if(!estRefus(t))ok++;else console.log('ÉCHEC fausse alerte :',t);}console.log(ok+'/'+n+' réussis');"""
d = tempfile.mkdtemp(); f = os.path.join(d, 't.mjs'); open(f, 'w', encoding='utf-8').write(js)
print(subprocess.run(['node', f], capture_output=True, text=True).stdout)
