# Redecoupe index.html en modules dans src/ (l'inverse de construire.py). Usage : python3 decouper.py
import re, os, json, shutil, unicodedata
ici = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(ici, 'index.html'), encoding='utf-8', newline='').read()
L = src.split('\n'); ban = re.compile(r"^/\*\s*(?:={5,}|═{2,})\s*([^=═*]{3,80}?)\s*(?:={3,}|═{2,}|\*/|$)")
cuts = [0]; names = ['page-et-styles']
for i, l in enumerate(L):
    if i == 0: continue
    size = sum(len(x) + 1 for x in L[cuts[-1]:i])
    if l.startswith('<script') and size > 2000: cuts.append(i); names.append('script'); continue
    m = ban.match(l)
    if m and size > 45000: cuts.append(i); names.append(m.group(1))
cuts.append(len(L))
def slug(t):
    t = unicodedata.normalize('NFD', t.lower()); t = ''.join(c for c in t if unicodedata.category(c) != 'Mn')
    return re.sub(r'[^a-z0-9]+', '-', t).strip('-')[:40] or 'partie'
out = os.path.join(ici, 'src'); shutil.rmtree(out, ignore_errors=True); os.makedirs(out); man = []
for k in range(len(cuts) - 1):
    txt = '\n'.join(L[cuts[k]:cuts[k + 1]]) + ('\n' if k < len(cuts) - 2 else '')
    fn = '%02d-%s.%s' % (k, slug(names[k]), 'html' if k < 2 else 'js')
    open(os.path.join(out, fn), 'w', encoding='utf-8', newline='').write(txt); man.append(fn)
json.dump(man, open(os.path.join(out, 'ordre.json'), 'w'), indent=1, ensure_ascii=False)
print(len(man), 'modules ecrits dans src/')
