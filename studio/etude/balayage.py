# -*- coding: utf-8 -*-
import yt, json, time, statistics as st, re
Q=['true paranormal stories documentary','unexplained mysteries documentary','ufo encounters documentary','most terrifying mysteries rabbit hole','disturbing unexplained disappearances documentary','declassified ufo files documentary','skinwalker ranch documentary','creepy true stories national parks','unsolved mysteries iceberg explained','strange encounters documented true stories','cryptid encounters documentary','mysterious places horrors documentary']
vus={}; 
for q in Q:
    try: R=yt.recherche(q,'EgQIBRgC')     # cette année, plus de 20 minutes
    except Exception as e: print('KO',q,e); continue
    for v in R:
        if v['handle'] and v['duree']>=1200: vus.setdefault(v['handle'],{'nom':v['chaine'],'req':set()})['req'].add(q)
    time.sleep(1.5)
print(len(vus),'chaînes trouvées')
def mois(a):
    m=re.match(r'(\d+|an?) (\w+?)s? ago',a or ''); 
    if not m: return None
    n=1 if m.group(1) in ('a','an') else int(m.group(1)); u=m.group(2)
    return n*{'minute':0,'hour':0,'day':1/30,'week':7/30,'month':1,'year':12}.get(u,0)
out=[]
for h,x in vus.items():
    try: c=yt.chaine(h)
    except Exception as e: continue
    V=[v for v in c['videos'] if v['duree']>=600 and v['vues']>0]
    if len(V)<3: continue
    ages=[mois(v['age']) for v in V if mois(v['age']) is not None]
    out.append({'handle':h,'nom':x['nom'],'abonnes':c['abonnes'],'nb_videos':c['nb_videos'],'lues':len(V),'vues_med':int(st.median(v['vues'] for v in V)),'duree_med_min':round(st.median(v['duree'] for v in V)/60),
                'plus_ancienne_lue_mois':round(max(ages),1) if ages else None,'tout_lu':c['nb_videos']<=len(c['videos']),'videos':V})
    time.sleep(1.2)
json.dump(out,open('chaines.json','w'),ensure_ascii=False)
print(len(out),'chaînes lues')
