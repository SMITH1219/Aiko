# Reconstruit index.html a partir des modules de src/ (ordre : src/ordre.json). Usage : python3 construire.py
import json, os, sys
ici = os.path.dirname(os.path.abspath(__file__)); src = os.path.join(ici, 'src')
ordre = json.load(open(os.path.join(src, 'ordre.json'), encoding='utf-8'))
txt = ''.join(open(os.path.join(src, f), encoding='utf-8', newline='').read() for f in ordre)
if '--verifier' in sys.argv:
    actuel = open(os.path.join(ici, 'index.html'), encoding='utf-8', newline='').read()
    print('identique' if actuel == txt else 'DIFFERENT : index.html ne correspond pas aux modules'); sys.exit(0 if actuel == txt else 1)
open(os.path.join(ici, 'index.html'), 'w', encoding='utf-8', newline='').write(txt); print('index.html reconstruit :', len(txt), 'caracteres,', len(ordre), 'modules')
