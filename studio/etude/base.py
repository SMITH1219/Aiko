# -*- coding: utf-8 -*-
# TAUX DE BASE : au lieu des gagnants, les vidéos les plus RÉCENTES (tri par date) de plus de 20 min sur les mêmes sujets,
# toutes chaînes confondues, pour voir ce qu'obtient une vidéo ordinaire de la niche.
import yt, json, time, re
Q=['alien encounter true story','ufo encounter documentary','unexplained mystery documentary','paranormal true story documentary','cryptid encounter true story','strange encounter true story documented']
V={}
for q in Q:
    try: R=yt.recherche(q,'CAISAhgC')   # tri par date de mise en ligne + plus de 20 minutes
    except Exception as e: print('KO',q,e); continue
    for v in R:
        if v['id'] and v['duree']>=1200: V[v['id']]=dict(v,req=q)
    time.sleep(2.5)
json.dump(list(V.values()),open('base.json','w'),ensure_ascii=False)
L=list(V.values()); print('vidéos récentes lues :',len(L))
def jours(a):
    m=re.match(r'(?:Streamed )?(\d+|an?) (\w+?)s? ago',a or '')
    if not m: return None
    n=1 if m.group(1) in('a','an') else int(m.group(1)); return n*{'second':0,'minute':0,'hour':1/24,'day':1,'week':7,'month':30,'year':365}.get(m.group(2),0)
for v in L: v['j']=jours(v['age'])
from collections import Counter
print('âges :',Counter(('<1j' if v['j'] is not None and v['j']<1 else '1-7j' if v['j'] is not None and v['j']<=7 else '8-60j' if v['j'] is not None and v['j']<=60 else 'autre') for v in L))
def q(X,p): X=sorted(X); return X[int(p*(len(X)-1))] if X else None
for nom,f in [('moins de 1 jour',lambda v:v['j'] is not None and v['j']<1),('1 à 7 jours',lambda v:v['j'] is not None and 1<=v['j']<=7),('8 à 60 jours',lambda v:v['j'] is not None and 7<v['j']<=60)]:
    X=[v['vues'] for v in L if f(v)]
    if X: print(f"{nom} : n={len(X)} · P25 {q(X,.25)} · médiane {q(X,.5)} · P75 {q(X,.75)} · P90 {q(X,.9)} · max {max(X)} · sous 100 vues : {sum(x<100 for x in X)} · au-dessus de 10 000 : {sum(x>=10000 for x in X)}")
