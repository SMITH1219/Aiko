# -*- coding: utf-8 -*-
import yt, json, time, os, re, sys
Q=['alien encounter true story','ufo encounter documentary','ufo sighting case explained','unexplained mystery documentary','paranormal true story documentary','cryptid encounter true story','strange encounter documented case','unsolved mystery explained','true scary stories documented cases','haunting true story documentary','bigfoot encounter true story','skinwalker true story','missing 411 national park disappearance','unexplained disappearance documentary','mysterious case that was never solved','creepy unexplained event history','declassified ufo case','poltergeist case true story','mothman true story','strange historical mystery explained','the incident that was never explained','real encounter with something unexplained','ghost ship mystery true story','lighthouse keepers mystery','dyatlov pass explained','roswell documentary','black eyed children encounter','wendigo encounter true story','ancient mystery unexplained documentary','lost expedition mystery documentary','unexplained sounds mystery','men in black encounter true story','abduction case true story','haunted house real case documentary','sea monster encounter true story','time slip true story']
F={'semaine':'EgQIAxgC','mois':'EgQIBBgC'}
if not os.path.exists('e_videos.json'):
    V={}
    for q in Q:
        for nom,sp in F.items():
            try: R=yt.recherche(q,sp)
            except Exception as e: print('KO',q,nom,e,flush=True); time.sleep(20); continue
            for v in R:
                if v['id'] and v['duree']>=1200 and v['handle']: V.setdefault(v['id'],dict(v,filtre=nom,req=q))
            time.sleep(2.2)
        print(q,len(V),flush=True)
    json.dump(list(V.values()),open('e_videos.json','w'),ensure_ascii=False)
V=json.load(open('e_videos.json'))
H=sorted({v['handle'] for v in V})
C=json.load(open('e_chaines.json')) if os.path.exists('e_chaines.json') else {}
print(len(V),'vidéos ·',len(H),'chaînes à lire · déjà lues',len(C),flush=True)
ko=0
for i,h in enumerate(H):
    if h in C: continue
    try: C[h]=yt.chaine(h); ko=0
    except Exception as e:
        ko+=1; print('KO',h,str(e)[:60],flush=True)
        if ko>=4: print('arrêt : trop de refus',flush=True); break
        time.sleep(30); continue
    if i%20==0: json.dump(C,open('e_chaines.json','w'),ensure_ascii=False); print(i,len(C),flush=True)
    time.sleep(1.6)
json.dump(C,open('e_chaines.json','w'),ensure_ascii=False); print('FIN',len(C),flush=True)
