# Sauvegarde de référence d'Aiko (directive « Sovereign OS », phase 2) : inventaire de chaque fichier publié avec son empreinte SHA-256,
# dépendances, résultats des épreuves. Usage : python3 outils/reference.py <dossier du dépôt> [<sortie des épreuves>]
# Écrit <dépôt>/reference/{inventaire.json, dependances.json, epreuves.txt, version.json}. Rien d'autre n'est touché.
import hashlib, json, os, subprocess, sys, datetime, re
depot = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '.'); sortie = sys.argv[2] if len(sys.argv) > 2 else None
ref = os.path.join(depot, 'reference'); os.makedirs(ref, exist_ok=True)
try: fichiers = subprocess.run(['git', 'ls-files', '--cached', '--others', '--exclude-standard'], cwd=depot, capture_output=True, text=True, check=True).stdout.split('\n')
except Exception: fichiers = [os.path.relpath(os.path.join(r, f), depot) for r, _, fs in os.walk(depot) if '.git' not in r for f in fs]
inv = []
for f in sorted(x for x in fichiers if x and not x.startswith('reference/')):
    p = os.path.join(depot, f)
    if not os.path.isfile(p): continue
    h = hashlib.sha256()
    with open(p, 'rb') as fh:
        for b in iter(lambda: fh.read(1 << 20), b''): h.update(b)
    inv.append({'chemin': f, 'octets': os.path.getsize(p), 'sha256': h.hexdigest()})
json.dump(inv, open(os.path.join(ref, 'inventaire.json'), 'w'), indent=1, ensure_ascii=False)
dep = {'serveur (Python)': [l.strip() for l in open(os.path.join(depot, 'serveur', 'requirements.txt')) if l.strip() and not l.startswith('#')] if os.path.exists(os.path.join(depot, 'serveur', 'requirements.txt')) else 'absent'}
try:
    t = open(os.path.join(depot, 'aiko-3d.js'), encoding='utf-8', errors='ignore').read(); m = re.search(r'three\.js r(\d+)', t); dep['page (JavaScript)'] = {'three.js': 'r' + m.group(1) if m else 'inconnu'}
except Exception: dep['page (JavaScript)'] = 'inconnu'
json.dump(dep, open(os.path.join(ref, 'dependances.json'), 'w'), indent=1, ensure_ascii=False)
if sortie and os.path.exists(sortie):
    lignes = [l.rstrip() for l in open(sortie, encoding='utf-8', errors='ignore') if l.startswith(('✓', '✗')) or 'tests réussis' in l]
    open(os.path.join(ref, 'epreuves.txt'), 'w').write('\n'.join(lignes) + '\n')
try: parent = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=depot, capture_output=True, text=True).stdout.strip()
except Exception: parent = ''
json.dump({'date': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'), 'fichiers': len(inv), 'octets': sum(x['octets'] for x in inv), 'commit_parent': parent}, open(os.path.join(ref, 'version.json'), 'w'), indent=1)
print('référence :', len(inv), 'fichiers', sum(x['octets'] for x in inv), 'octets')
