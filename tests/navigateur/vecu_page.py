# Test navigateur (Playwright). Usage : python3 build.py --test ; copier _test.html et les fichiers du site dans un dossier ; python3 tests/navigateur/vecu_page.py DOSSIER PORT
import asyncio, http.server, threading, functools, json, time, sys, re
from playwright.async_api import async_playwright
ROOT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/troot'
PORT=8831
srv=http.server.ThreadingHTTPServer(('127.0.0.1',PORT),functools.partial(http.server.SimpleHTTPRequestHandler,directory=ROOT)); srv.RequestHandlerClass.log_message=lambda *a,**k:None
threading.Thread(target=srv.serve_forever,daemon=True).start()
R=[]; T0=time.time()
def ok(n,c,i=''): R.append(bool(c)); print(('✓' if c else '✗'),n,'|',i,'[%ds]'%(time.time()-T0),flush=True)
async def main():
    async with async_playwright() as pw:
        br=await pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg=await br.new_page(viewport={'width':400,'height':480}); pg.set_default_timeout(600000); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
        await pg.add_init_script("try{if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear()};localStorage.setItem('aiko.vie','0');localStorage.setItem('aiko.peau4k','0')}catch(_){}")
        await pg.goto('http://127.0.0.1:%d/_test.html'%PORT)
        for _ in range(150):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("!!(window.__T&&window.__T.vrmRef()&&__T.SURF.ok&&__T.VECU)"): break
        await pg.evaluate("""()=>{ window.__norender=1; window.__nogest=1; window.__noautocam=1; const T=__T; T.vecuReinitialiser(); T.mouthSet(false);
          window.__pas=(n)=>{ for(let i=0;i<n;i++) T.sensTick(0.05) };
          window.__car=(zone,o)=>T.sensToucher('toi',zone,Object.assign({force:0.25,vitesse_cm_s:3,douleur:0,chatouille:0,frisson:0},o||{})); }""")
        # 1 une caresse : des mots, aucune consigne, aucun chiffre
        a=await pg.evaluate("()=>{ const T=__T; for(let i=0;i<20;i++){ __car('joue'); __pas(2) } __pas(16); return {ph:T.vecuPhrase(), ctx:T.brainContext('salut, ça va ?')} }")
        ph=a['ph']; ctx=a['ctx']
        ok('vécu : la caresse arrive en mots (sa main, le lieu, la qualité), à la première personne', 'sa main sur ta joue' in ph and 'caresse' in ph, ph[:260])
        ok('aucune consigne de réaction ni chiffre dans ce qu’elle reçoit ; elle n’est pas tenue d’en parler', not re.search(r'réagis|\d+\s?%|\d+\s?/\s?10|battements/min', ctx) and 'n’as pas à en parler' in ctx and 'TE TOUCHER' not in ctx, re.findall(r'réagis|\d+\s?%|\d+\s?/\s?10|battements/min', ctx)[:5])
        ok('sensation jamais vécue : dite nouvelle, sans nom', 'jamais ressentie' in ph, '')
        # 2 elle la nomme avec ses mots, puis la reconnaît (mémoire épisodique)
        b=await pg.evaluate("()=>{ const T=__T; const r=T.parseBrain('Mmh… c’est doux. [ressenti: la plume tiède]'); __pas(200); for(let i=0;i<20;i++){ __car('joue'); __pas(2) } __pas(16); return {vis:r.vis, ph:T.vecuPhrase(), etat:T.vecuEtat(), stock:localStorage.getItem('aiko.vecu')||''} }")
        ok('elle nomme la sensation avec SES mots (balise retirée du texte affiché), puis la reconnaît : « la dernière fois… »', '[ressenti' not in b['vis'] and '« la plume tiède »' in b['ph'] and 'la dernière fois' in b['ph'] and 'jamais ressentie' not in b['ph'], b['ph'][:300])
        ok('son vécu est gardé (sauvegarde locale)', 'la plume tiède' in b['stock'], json.dumps(b['etat']))
        # 3 même geste, contexte différent → autre vécu (confiance, humeur)
        c=await pg.evaluate("""()=>{ const T=__T, V=T.VECU, out={};
          for(const [nom,conf,hum] of [['confiante_bien',0.95,0.6],['mefiante_tendue',0.08,-0.7]]){ V.confiance=conf; V.humeur=hum; for(const k in V.attentes) delete V.attentes[k]; const m=T.vecuMoment({terr:'cou',source:'toi',recs:{ct:0.45,merkel:0.25,meissner:0.3},t0:0,t:0}); out[nom]={val:+m.val.toFixed(2)} }
          return out }""")
        ok('évaluation : le même toucher est agréable en confiance et de bonne humeur, gênant ou neutre méfiante et tendue', c['confiante_bien']['val']>0.3 and c['mefiante_tendue']['val']<0.12 and c['confiante_bien']['val']-c['mefiante_tendue']['val']>0.35, json.dumps(c))
        # 4 attention : un signal faible passe inaperçu quand elle est occupée
        d=await pg.evaluate("""()=>{ const T=__T, V=T.VECU; V.humeur=0; V.moments.length=0; T.mouthSet(true); __pas(1); T.sensEntree('toi','main','merkel',0.14,'pression'); __pas(30); const occ=V.moments.filter(m=>m.terr==='main').map(m=>m.remarque);
          T.mouthSet(false); __pas(1); V.moments.length=0; T.sensEntree('toi','main','merkel',0.14,'pression'); __pas(30); const libre=V.moments.filter(m=>m.terr==='main').map(m=>m.remarque); return {occupee:occ, libre} }""")
        ok('attention : un effleurement faible passe inaperçu quand elle parle, il est remarqué quand elle est disponible', d['occupee']==[False] and d['libre']==[True], json.dumps(d))
        # 5 émergence : une combinaison jamais vécue (froid + caresse) sur une zone connue est une sensation nouvelle
        e=await pg.evaluate("()=>{ const T=__T, V=T.VECU; V.moments.length=0; __car('joue',{frisson:0.6}); __pas(30); const m=V.moments.filter(x=>x.terr==='joue').pop(); return {nouvelle:m&&m.nouvelle, sig:m&&m.sig, ph:T.vecuPhrase()} }")
        ok('émergence : une combinaison nouvelle de récepteurs (froid + caresse) sur une zone déjà connue est vécue comme nouvelle', e['nouvelle'] and 'froid' in e['sig'] and 'jamais ressentie' in e['ph'], e['sig'])
        # 6 savoir médical seulement si on le demande ; chiffres du corps en mots
        f=await pg.evaluate("()=>{ const T=__T; return {banal:T.brainContext('raconte-moi ta journée'), question:T.brainContext('comment fonctionne ton corps ? quels nerfs, quels récepteurs ?')} }")
        ok('savoir médical absent d’une conversation ordinaire, présent quand on l’interroge sur son corps', 'médecine en sait' not in f['banal'] and 'médecine en sait' in f['question'], '')
        ok('ni « battements/min » ni pourcentages dans une conversation ordinaire', not re.search(r'battements/min|\d+\s?%', f['banal']), re.findall(r'.{30}(?:battements/min|\d+\s?%).{10}', f['banal'])[:3])
        # 7 la synthèse technique d'origine reste (tests et outils)
        g=await pg.evaluate("()=>typeof __T.sensEtat()==='object'")
        ok('moteur sensoriel intact (synthèse technique toujours disponible)', g, '')
        # 8 comme une vraie personne : ambivalence, envie, rémanence, goût appris, contexte émotionnel
        h=await pg.evaluate("""()=>{ const T=__T, V=T.VECU, out={}; V.humeur=0; V.confiance=0.6;
          V.moments.length=0; __car('aisselle',{chatouille:0.7, vitesse_cm_s:12}); __pas(30); out.chat=T.vecuPhrase();
          V.moments.length=0; V.remanence=null; for(let i=0;i<10;i++){ __car('bras'); __pas(2) } __pas(30); out.envie=T.vecuPhrase(); __pas(50); out.reste=T.vecuPhrase(); __pas(220); out.fini=T.vecuPhrase();
          // goût appris : la même caresse du cou, d'abord inconnue, puis après plusieurs bons moments
          for(const k in V.zones) delete V.zones[k]; const m1=T.vecuMoment({terr:'cou',source:'toi',recs:{ct:0.4,merkel:0.2},q:{},t0:0,t:0}); for(let i=0;i<6;i++) T.vecuMoment({terr:'cou',source:'toi',recs:{ct:0.4,merkel:0.2},q:{},t0:0,t:0}); const m2=T.vecuMoment({terr:'cou',source:'toi',recs:{ct:0.4,merkel:0.2},q:{},t0:0,t:0});
          out.appris=[+m1.val.toFixed(2), +m2.val.toFixed(2)];
          // zone douloureuse : sur ses gardes
          for(let i=0;i<4;i++) T.vecuMoment({terr:'genou',source:'toi',recs:{noci_ad:0.7,merkel:0.5},q:{},t0:0,t:0}); const g=T.vecuMoment({terr:'genou',source:'toi',recs:{merkel:0.3},q:{},t0:0,t:0}); out.garde=g.garde;
          // tristesse : un geste doux réconforte davantage
          const base=T.vecuMoment({terr:'main',source:'toi',recs:{ct:0.4},q:{},t0:0,t:0}).val; T.setEmotion('sad'); const triste=T.vecuMoment({terr:'main',source:'toi',recs:{ct:0.4},q:{},t0:0,t:0}).val; T.setEmotion('neutral'); out.triste=[+base.toFixed(2), +triste.toFixed(2)];
          return out }""")
        ok('chatouilles : vécues dans l’ambivalence (rire / se dérober), pas comme « agréable » pur', 'chatouilles' in h['chat'] and 'te dérober' in h['chat'], h['chat'][:220])
        ok('envie intérieure après un geste agréable (pas un ordre) ; la douceur s’attarde quelques secondes après, puis s’efface', re.search(r'aimerais que ça continue|te détends|laisser aller', h['envie']) is not None and 's’attarde' in h['reste'] and h['fini']=='', json.dumps([h['envie'][-140:], h['reste'], h['fini']]))
        ok('goût appris : une zone souvent bien vécue est attendue avec plaisir (même geste vécu plus agréable) ; une zone qui a fait mal met sur ses gardes', h['appris'][1]>h['appris'][0]+0.05 and h['garde'], json.dumps({'appris':h['appris'],'garde':h['garde']}))
        ok('contexte émotionnel : triste, un geste doux réconforte davantage', h['triste'][1]>h['triste'][0]+0.05, json.dumps(h['triste']))
        ok('aucune erreur', not errs, json.dumps(errs[:3]))
        await br.close()
    print('RESULTAT %d/%d'%(sum(R),len(R)))
asyncio.run(main())
