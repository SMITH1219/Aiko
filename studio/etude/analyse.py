import json,re,statistics as st
C=json.load(open('e_chaines.json')); V=json.load(open('e_videos.json'))
def mois(a):
    m=re.search(r'(\d+|an?) (second|minute|hour|day|week|month|year)s? ago',a or '')
    if not m: return None
    n=1 if m.group(1) in('a','an') else int(m.group(1)); return n*{'second':0,'minute':0,'hour':0,'day':1/30,'week':7/30,'month':1,'year':12}[m.group(2)]
def q(X,p): X=sorted(X); return X[int(p*(len(X)-1))] if X else None
R=[]
for h,c in C.items():
    L=[v for v in c['videos'] if v['duree']>=600 and v['vues']>=0]
    if not L: continue
    ages=[mois(v['age']) for v in c['videos'] if mois(v['age']) is not None]
    tout=c['nb_videos']>0 and c['nb_videos']<=len(c['videos'])+1
    R.append({'h':h,'abo':c['abonnes'],'nbv':c['nb_videos'],'lues':len(c['videos']),'tout':tout,'age':max(ages) if ages else None,'med':int(st.median(v['vues'] for v in L)),'tot':sum(v['vues'] for v in c['videos']),
              'dur':st.median(v['duree'] for v in L)/60,'L':L,'titres':[v['titre'] for v in L]})
print('chaînes lues :',len(C),'· exploitables :',len(R),'· abonnés lus :',sum(r['abo']>0 for r in R))
print('toutes chaînes — abonnés : P25',q([r['abo'] for r in R],.25),'médiane',q([r['abo'] for r in R],.5),'P75',q([r['abo'] for r in R],.75))
A=[r for r in R if r['tout'] and r['age'] is not None and r['age']<=12 and r['abo']>0]
print('\nCOHORTE jeunes (toutes vidéos visibles, plus ancienne ≤ 12 mois, abonnés lus) :',len(A))
ab=[r['abo'] for r in A]
print('abonnés : P10',q(ab,.1),'P25',q(ab,.25),'médiane',q(ab,.5),'P75',q(ab,.75),'P90',q(ab,.9),'max',max(ab))
for s in (100,1000,10000,50000): print(f'  ≥ {s} abonnés : {sum(x>=s for x in ab)} ({round(100*sum(x>=s for x in ab)/len(ab))} %)')
md=[r['med'] for r in A]; print('vues médianes par vidéo : P25',q(md,.25),'médiane',q(md,.5),'P75',q(md,.75),'P90',q(md,.9))
for s in (1000,10000,100000): print(f'  médiane ≥ {s} vues : {sum(x>=s for x in md)} ({round(100*sum(x>=s for x in md)/len(md))} %)')
# heures de visionnage possibles : borne haute si chaque vue regardait 30 % de la vidéo
def heures(r,part=0.3): return sum(v['vues']*v['duree'] for v in r['L'])*part/3600
el=[r for r in A if r['abo']>=1000 and heures(r)>=8000]
print(f"atteindraient 1 000 abonnés ET 8 000 h (si 30 % de chaque vidéo est regardé) : {len(el)} sur {len(A)} ({round(100*len(el)/len(A))} %)")
el4=[r for r in A if r['abo']>=1000 and heures(r)>=4000]; print(f"… ET 4 000 h : {len(el4)} ({round(100*len(el4)/len(A))} %)")
# gagnantes vs perdantes
G=[r for r in A if r['abo']>=10000]; P=[r for r in A if r['abo']<1000]
def cad(r): return r['nbv']/max(r['age'],0.25)
def f(X,nom):
    if not X: return
    print(f"{nom} : n={len(X)} · vidéos {q([r['nbv'] for r in X],.5)} · âge {round(q([r['age'] for r in X],.5),1)} mois · cadence {round(q([cad(r) for r in X],.5),1)}/mois · durée {round(q([r['dur'] for r in X],.5))} min · vues méd. {q([r['med'] for r in X],.5)}")
print(); f(G,'≥ 10 000 abonnés'); f([r for r in A if 1000<=r['abo']<10000],'1 000 à 9 999'); f(P,'< 1 000 abonnés')
def taux(X,rx): 
    T=[t for r in X for t in r['titres']]; return round(100*sum(bool(re.search(rx,t,re.I)) for t in T)/max(1,len(T)))
for nom,rx in [('durée en heures / « to fall asleep » / compilation',r'\b\d+\+? ?hours?\b|fall asleep|for sleep|compilation|vol\. ?\d'),('une affaire datée (année dans le titre)',r'\b(1[5-9]\d\d|20[0-2]\d)\b'),('un lieu nommé',r'\b(Alaska|Texas|Kentucky|Appalachia|Ozark|Brazil|Japan|Russia|Antarctica|California|Arizona|Nevada|Ohio|Utah|Canada|Mexico|Scotland|England|Australia|Siberia|Montana|Colorado|Florida|Wisconsin|Illinois|Iowa|Oregon|Yellowstone|Ural|Korea|China|India|Africa|Amazon|Pacific|Atlantic|Michigan|Maine|Virginia|Carolina|Georgia|Tennessee|Missouri|Idaho|Wyoming|Dakota|New York|London|Ireland|Norway|Sweden|Germany|France|Italy|Spain|Peru|Chile|Argentina)\b'),('liste chiffrée (« 15 … », « Top … »)',r'^(top )?\d{1,3} |\b\d{1,3} (unsolved|creepy|scary|true|terrifying|disturbing|mysteries|cases|stories)'),('première personne (« I … »)',r"^I |\bI (went|investigated|found|spent|tried|read|looked)"),('« iceberg » / « rabbit hole »',r'iceberg|rabbit hole')]:
    print(f"  {nom} : ≥10k {taux(G,rx)} % · <1k {taux(P,rx)} %")
json.dump([{k:r[k] for k in ('h','abo','nbv','age','med','tot','dur')} for r in A],open('cohorte.json','w'))
print('\n≥10 000 abonnés (jeunes) :'); [print('  ',r['h'],r['abo'],'abo ·',r['nbv'],'vid ·',round(r['age'],1),'mois · méd',r['med'],'·',round(r['dur']),'min ·',r['titres'][0][:55]) for r in sorted(G,key=lambda r:-r['abo'])]
