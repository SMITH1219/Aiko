# -*- coding: utf-8 -*-
# Lecture de pages publiques YouTube (recherche et onglet Vidéos d'une chaîne) pour étudier une niche : titres, vues, durées, dates, abonnés.
import json, re, sys, time, urllib.parse, urllib.request
H={'User-Agent':'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36','Accept-Language':'en-US,en;q=0.9','Cookie':'CONSENT=YES+1; SOCS=CAI'}
def page(u):
    for k in range(3):
        try: return urllib.request.urlopen(urllib.request.Request(u,headers=H),timeout=40).read().decode('utf-8','replace')
        except Exception as e: err=e; time.sleep(2+2*k)
    raise err
def data(html):
    m=re.search(r'var ytInitialData = (\{.*?\});</script>',html,re.S)
    return json.loads(m.group(1)) if m else {}
def marche(o,cle,out):
    if isinstance(o,dict):
        for k,v in o.items():
            if k==cle: out.append(v)
            marche(v,cle,out)
    elif isinstance(o,list):
        for v in o: marche(v,cle,out)
    return out
def txt(x):
    if not x: return ''
    if isinstance(x,str): return x
    return x.get('simpleText') or ''.join(r.get('text','') for r in x.get('runs',[])) or x.get('content','')
def nb(s):
    s=str(s or '').replace(',','').replace('\xa0',' ')
    m=re.search(r'([\d.]+)\s*([KMB]?)',s)
    if not m: return 0
    return int(float(m.group(1))*{'':1,'K':1e3,'M':1e6,'B':1e9}[m.group(2)])
def sec(s):
    p=[int(x) for x in re.findall(r'\d+',str(s or ''))]
    return sum(v*60**i for i,v in enumerate(reversed(p))) if p else 0
def recherche(q,filtre=''):
    d=data(page('https://www.youtube.com/results?search_query='+urllib.parse.quote(q)+(('&sp='+filtre) if filtre else '')))
    out=[]
    for v in marche(d,'videoRenderer',[]):
        ch=v.get('ownerText',{}).get('runs',[{}])[0]
        out.append({'id':v.get('videoId'),'titre':txt(v.get('title')),'vues':nb(txt(v.get('viewCountText'))),'duree':sec(txt(v.get('lengthText'))),'age':txt(v.get('publishedTimeText')),
                    'chaine':ch.get('text'),'handle':(ch.get('navigationEndpoint',{}).get('browseEndpoint',{}).get('canonicalBaseUrl') or '')})
    return out
def _mots(s):
    s=str(s or '').lower().replace(',','')
    m=re.search(r'([\d.]+)\s*(thousand|million|billion|k|m|b)?',s)
    if not m: return 0
    return int(float(m.group(1))*{None:1,'thousand':1e3,'k':1e3,'million':1e6,'m':1e6,'billion':1e9,'b':1e9}[m.group(2)])
def chaine(handle):
    html=page('https://www.youtube.com'+handle+'/videos'); d=data(html)
    m=re.search(r'"accessibilityLabel":"([\d.,]+ ?(?:thousand|million|billion|[KMB])? subscribers?), ([\d.,]+ ?(?:thousand|million|[KMB])?) videos?"',html)
    abo=_mots(m.group(1)) if m else 0; nbv=_mots(m.group(2)) if m else 0
    vids=[]
    for v in marche(d,'videoRenderer',[]):
        vids.append({'id':v.get('videoId'),'titre':txt(v.get('title')),'vues':nb(txt(v.get('viewCountText'))),'duree':sec(txt(v.get('lengthText'))),'age':txt(v.get('publishedTimeText'))})
    if not vids:
        for v in marche(d,'lockupViewModel',[]):
            mm=((v.get('metadata') or {}).get('lockupMetadataViewModel') or {}); titre=(mm.get('title') or {}).get('content','')
            parts=[p for r in (((mm.get('metadata') or {}).get('contentMetadataViewModel') or {}).get('metadataRows') or []) for p in (r.get('metadataParts') or [])]
            vues=0; age=''
            for p in parts:
                lab=p.get('accessibilityLabel') or (p.get('text') or {}).get('content','')
                if 'view' in lab: vues=_mots(lab)
                elif 'ago' in lab: age=lab
            du=re.search(r'"thumbnailBadgeViewModel": \{"text": "(\d+:\d+(?::\d+)?)"',json.dumps(v.get('contentImage')))
            vids.append({'id':v.get('contentId'),'titre':titre,'vues':vues,'duree':sec(du.group(1)) if du else 0,'age':age})
    return {'handle':handle,'abonnes':abo,'nb_videos':nbv,'videos':vids}
if __name__=='__main__':
    c=chaine(sys.argv[1]); print(c['handle'],c['abonnes'],'abonnés',c['nb_videos'],'vidéos ;',len(c['videos']),'lues')
    for v in c['videos'][:12]: print(' ',v['vues'],'|',round(v['duree']/60),'min |',v['age'],'|',v['titre'][:90])
