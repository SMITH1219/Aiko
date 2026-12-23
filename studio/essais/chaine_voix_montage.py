# -*- coding: utf-8 -*-
# ESSAI RÉEL de la chaîne automatique, sans dépense : images libres (Wikimedia Commons, licence lue) + voix libre (Kokoro, Apache 2.0)
# + sous-titres + montage ffmpeg. Chronométré, pour savoir ce que coûte une vidéo de 10 minutes sur une machine à 2 cœurs.
import json, time, urllib.parse, urllib.request, subprocess, os, sys, re
UA={'User-Agent':'AikoStudioEssai/0.1 (https://github.com/SMITH1219/Aiko)'}
def api(params):
    u='https://commons.wikimedia.org/w/api.php?'+urllib.parse.urlencode(dict(params,format='json'))
    return json.load(urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=40))
t0=time.time()
imgs=[]
def lire(u): return json.load(urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=40))
try:   # Bibliothèque du Congrès (États-Unis) : photos d'archives, droits indiqués par fiche
    for it in lire('https://www.loc.gov/photos/?q=flying+saucer&fo=json&c=25').get('results',[]):
        u=[x for x in (it.get('image_url') or []) if re.search(r'\.jpg',x)]
        if not u: continue
        imgs.append({'titre':str(it.get('title'))[:70],'source':'loc.gov','page':it.get('id'),'url':u[-1].split('#')[0],'droits':str(it.get('rights') or it.get('rights_advisory') or 'à lire sur la fiche')[:80]})
except Exception as e: print('loc.gov :',type(e).__name__,e)
if len(imgs)<3:   # NASA : images du domaine public
    for it in lire('https://images-api.nasa.gov/search?q=radar%20antenna%20night&media_type=image').get('collection',{}).get('items',[])[:12]:
        d=(it.get('data') or [{}])[0]; l=[x['href'] for x in it.get('links',[]) if x.get('href','').endswith('.jpg')]
        if l: imgs.append({'titre':str(d.get('title'))[:70],'source':'nasa.gov','page':'https://images.nasa.gov/details/'+str(d.get('nasa_id')),'url':l[0].replace('~thumb','~medium'),'droits':'NASA, domaine public sauf mention'})
imgs=imgs[:3]
for i,x in enumerate(imgs):
    urllib.request.urlretrieve(urllib.request.Request(x['url'],headers=UA).full_url,f'img{i}.jpg') if False else open(f'img{i}.jpg','wb').write(urllib.request.urlopen(urllib.request.Request(x['url'],headers=UA),timeout=60).read())
t_img=time.time()-t0
print('IMAGES :',json.dumps(imgs,ensure_ascii=False)[:900]); print('temps images',round(t_img,1),'s')
phrases=["In 1952, the United States Air Force opened a file it called Project Blue Book.",
         "Over seventeen years, its officers logged twelve thousand six hundred and eighteen reported sightings.",
         "When the project closed in December 1969, seven hundred and one of them were still listed as unidentified."]
from kokoro_onnx import Kokoro
import soundfile as sf, numpy as np
t1=time.time(); k=Kokoro('kokoro-v1.0.int8.onnx','voices-v1.0.bin'); t_charge=time.time()-t1
durs=[]; tout=[]; t2=time.time()
for i,ph in enumerate(phrases):
    s,sr=k.create(ph,voice='am_michael',speed=0.95,lang='en-us'); s=np.concatenate([s,np.zeros(int(sr*0.35),dtype=s.dtype)]); durs.append(len(s)/sr); tout.append(s)
t_voix=time.time()-t2; audio=np.concatenate(tout); sf.write('voix.wav',audio,sr)
print('VOIX : chargement',round(t_charge,1),'s ; synthèse',round(t_voix,1),'s pour',round(sum(durs),1),'s de son → facteur',round(t_voix/sum(durs),2))
# sous-titres
def hms(x): h=int(x//3600); m=int(x%3600//60); s=x%60; return f'{h:02d}:{m:02d}:{s:06.3f}'.replace('.',',')
t=0; srt=[]
for i,(ph,d) in enumerate(zip(phrases,durs)): srt.append(f'{i+1}\n{hms(t)} --> {hms(t+d-0.2)}\n{ph}\n'); t+=d
open('st.srt','w').write('\n'.join(srt))
# montage : zoom lent sur chaque image pendant sa phrase, sous-titres incrustés, 1080p 30 i/s
n=min(len(imgs),len(phrases)); ins=[]; filt=[]
for i in range(n):
    ins+=['-loop','1','-t',f'{durs[i]:.3f}','-i',f'img{i}.jpg']
    fr=int(durs[i]*30)
    filt.append(f"[{i}:v]scale=2400:-2,crop=2400:1350,zoompan=z='min(zoom+0.0006,1.12)':d={fr}:s=1920x1080:fps=30,setsar=1[v{i}]")
filt.append(''.join(f'[v{i}]' for i in range(n))+f"concat=n={n}:v=1:a=0,subtitles=st.srt:force_style='FontSize=22,Outline=2,MarginV=40'[v]")
t3=time.time()
c=['ffmpeg','-y','-loglevel','error']+ins+['-i','voix.wav','-filter_complex',';'.join(filt),'-map','[v]','-map',f'{n}:a','-c:v','libx264','-preset','veryfast','-crf','21','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-shortest','essai_studio.mp4']
p=subprocess.run(c,capture_output=True,text=True); t_mont=time.time()-t3
print('MONTAGE :',p.returncode,p.stderr[-400:],'temps',round(t_mont,1),'s')
d=float(subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0','essai_studio.mp4'],capture_output=True,text=True).stdout or 0)
print('FICHIER :',os.path.getsize('essai_studio.mp4') if os.path.exists('essai_studio.mp4') else 0,'octets ; durée',round(d,1),'s')
tot=t_voix+t_mont
print('POUR 10 MINUTES DE VIDÉO (règle de trois) : voix',round(t_voix/sum(durs)*600/60,1),'min ; montage',round(t_mont/d*600/60,1) if d else '?','min')
