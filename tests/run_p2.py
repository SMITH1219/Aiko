#!/usr/bin/env python3
"""Banc de tests d'Aiko : python3 tests/run.py  (assemble, sert la page, simule cerveau + web, vérifie tout)."""
import asyncio, json, os, subprocess, sys, http.server, threading, functools, urllib.parse
from playwright.async_api import async_playwright
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PORT=9940; URL=f'http://localhost:{PORT}/_test.html'
H={'access-control-allow-origin':'*'}; R=[]
def ok(name,cond,info=''): R.append(bool(cond)); print(('✓' if cond else '✗'),name,info if not cond else '')
def brain_reply(body):
    if 'Extrais UN fait' in body: return '{"s":"Agents IA","f":"Les agents IA enchaînent plusieurs outils.","src":"https://fr.wikipedia.org/wiki/Agent"}'
    if 'Découpe-la' in body: return '{"etapes":[{"titre":"Lister","critere":"liste claire"},{"titre":"Rédiger","critere":"texte clair"}]}'
    if 'vérificateur strict' in body: return '{"ok":true,"raison":"bon","correction":""}'
    if 'hauteur de la tour' in body and 'mesure 330' not in body: return '[outil: Web | recherche | {"q":"hauteur tour eiffel"}]'
    if 'mesure 330' in body: return 'Elle mesure 330 m. [savoir: Tour Eiffel | 330 m de haut | wikipedia]'
    return 'Résultat fait.'
async def page(br, fail_first=False, direct=True, gl=False, fail_n=0):
    pg=await br.new_page(viewport={'width':700,'height':1000}); pg.errs=[]; pg.n=0
    pg.on('pageerror',lambda e:pg.errs.append(str(e)))
    await pg.add_init_script("try{localStorage.setItem('aiko.vie','0');localStorage.setItem('aiko.peau4k','0');if(!localStorage.getItem('aiko.llm7'))localStorage.setItem('aiko.llm7','0');if(!localStorage.getItem('aiko.propre.mode'))localStorage.setItem('aiko.propre.mode','off')}catch(_){}")   # épreuves : seuls les moteurs Pollinations sont simulés ; LLM7 et son propre moteur (réseau réel) ont leurs épreuves à part   # sa vie autonome est coupée pendant les épreuves (sinon elle part se promener) ; elle a sa propre épreuve
    if direct: await pg.add_init_script("if(window===window.top){window.__rlMax=400;localStorage.setItem('aiko.directOn','1');localStorage.setItem('aiko.wake',new Date().toDateString());if(!localStorage.getItem('aiko.life'))localStorage.setItem('aiko.life',JSON.stringify({lastSeen:Date.now(),lastDay:new Date().toDateString()}))}")   # pas d accueil à l ouverture non plus : depuis « internet d abord », il passe par les mêmes moteurs que l épreuve et lui prenait sa première réponse   # page seulement (pas les bulles isolées du bac à essai)
    async def brain(r):
        pg.n+=1
        if (fail_first and pg.n==1) or pg.n<=fail_n: return await r.fulfill(status=429,body='x',headers=H)
        if r.request.method!='POST':
            pth=urllib.parse.urlparse(r.request.url).path
            if len(pth)<=1 or pth.endswith('/models'): return await r.fulfill(body='ok',headers=H)
            return await r.fulfill(body=brain_reply(urllib.parse.unquote(r.request.url)),headers=H)   # moteur « GET » : la question est dans l adresse, il répond en texte (comme le vrai)
        await r.fulfill(json={"choices":[{"message":{"content":brain_reply(r.request.post_data or '')}}]},headers=H)
    async def wiki(r):
        if 'list=search' in r.request.url: await r.fulfill(json={"query":{"search":[{"title":"Tour Eiffel"}]}},headers=H)
        else: await r.fulfill(json={"query":{"pages":{"1":{"title":"Tour Eiffel","extract":"La tour Eiffel mesure 330 m."}}}},headers=H)
    await pg.route('**/text.pollinations.ai/**',brain); await pg.route('**/*wikipedia.org/**',wiki)
    await pg.route('**/api.duckduckgo.com/**',lambda r:r.fulfill(json={"AbstractText":""},headers=H))
    await pg.goto(URL); await pg.wait_for_timeout(28000 if gl else 2500); return pg
async def send(pg,t,wait): await pg.fill('#chat-input',t); await pg.press('#chat-input','Enter'); await pg.wait_for_timeout(wait)
async def main():
    async with async_playwright() as p:
        br=await p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        # 1 chargement + corps 3D
        if not os.environ.get('SEUL_P2'):
            pg=await page(br,gl=True)
            info=json.loads(await pg.evaluate("JSON.stringify({vrm:!!(window.__t&&window.__t.vrm),bones:!!(window.__t&&window.__t.bones&&window.__t.bones.hips),errs:window.__errs||[]})"))
            ok('page chargée sans erreur',not pg.errs and not info['errs'],pg.errs or info['errs']); ok('avatar 3D chargé (squelette présent)',info['vrm'] and info['bones'],info)
            os.makedirs(os.path.join(ROOT,'tests','captures'),exist_ok=True); await pg.screenshot(path=os.path.join(ROOT,'tests','captures','corps.png'))
            # 1b le monde (étape 1, l'appartement) : meubles chargés, Aiko dans la pièce et dans aucun meuble, le monde suit son déplacement, bouton réversible
            for _ in range(160):
                if await pg.evaluate("!!__T.MONDE.pret && (__T.MONDE.charges||[]).length >= 1 + ((__T.MONDE.plan&&__T.MONDE.plan.meubles)||[]).length"): break
                await pg.wait_for_timeout(500)
            m=json.loads(await pg.evaluate("""(()=>{ const M=__T.MONDE, e=__T.mondeEtat(), g=M.group; const b0={x:M.base.x,z:M.base.z};
              __T.WORLD.x=0.5; __T.WORLD.z=0.2; const pendant=__T.mondeEtat().aiko; __T.WORLD.x=0; __T.WORLD.z=0;
              M.base.x+=0.5; M.base.z+=0.2; g.position.set(-M.base.x,0,-M.base.z); const apres=__T.mondeEtat().aiko, gp=[g.position.x,g.position.z];
              M.base.x=b0.x; M.base.z=b0.z; g.position.set(-b0.x,0,-b0.z);
              __T.mondeSet(false); const off=g.visible; __T.mondeSet(true); const on=g.visible;
              return JSON.stringify({sol:M.sol, boite:M.boite, on:e.on, dans:e.aiko.dansLaPiece, heurte:e.aiko.heurte, n:e.objets.length, charges:M.charges||[], nm:((M.plan&&M.plan.meubles)||[]).length, pendant, apres, gp, off, on2:on}); })()"""))
            ok('monde : le palais et tous ses vrais meubles chargés, Aiko dans le hall et dans aucun meuble, position conservée au recentrage, bouton réversible',
               m['on'] and m['dans'] and not m['heurte'] and m['charges'][0]=='chambre' and m['nm']>=10 and len(m['charges'])==1+m['nm'] and m['sol']==0 and m['boite']['max'][1]>6 and abs(m['pendant']['x']-m['apres']['x'])<1e-6 and abs(m['pendant']['z']-m['apres']['z'])<1e-6 and abs(m['gp'][0]+0.5)<1e-6 and m['off'] is False and m['on2'] is True, m)
            # 2 validation des outils
            res=[await pg.evaluate("(i)=>__T.runTool({server:'Web',tool:'recherche',input:JSON.parse(i)})",i) for i in ['{"q":"tour eiffel"}','{}','{"q":"x","evil":1}','{"q":5}','[1]']]
            ok('outil valide exécuté','330' in res[0],res[0][:80]); ok('4 appels invalides refusés',all('refusé' in r for r in res[1:]),res[1:])
            ok('compétences choisies (max 4)',await pg.evaluate("(()=>{const c=__T.compsOf('Cherche les nouveautés et fais un plan avec un budget');return c.length>0&&c.length<=4&&c.includes('investigation')})()"))
            # 3 conversation avec recherche Internet
            await send(pg,'Quelle est la hauteur de la tour Eiffel ?',2000)
            try: await pg.wait_for_function("document.body.innerText.includes('330 m') && document.body.innerText.includes('recherche faite')", timeout=45000)   # on attend la réponse (avant : 14 s fixes, trop court quand la machine est chargée)
            except Exception: pass
            txt=await pg.evaluate("document.body.innerText")
            ok('recherche Internet puis réponse','330 m' in txt and 'recherche faite' in txt); ok('savoir retenu',await pg.evaluate("(JSON.parse(localStorage.getItem('aiko.life')||'{}').savoirs||[]).length")>=1)
            await pg.close()
            # 4 bascule de moteur
            pg=await page(br,fail_first=True); await send(pg,'Bonjour, aide-moi sur un contrat juridique',10000)
            b=json.loads(await pg.evaluate("JSON.stringify(__T.brainState())"))
            ok('moteur saturé → bascule',b['eng'].get('pol-openai',{}).get('fail')==1 and b.get('lastEngine')=='pol-mistral',b['eng']); ok('domaine détecté',b['dom'].get('droit',0)>0)
            await pg.evaluate("document.getElementById('btn-brain').click()"); await pg.wait_for_timeout(400)
            ok('panneau 🧠 affiché','Lexa' in await pg.evaluate("document.body.innerText") and not pg.errs,pg.errs); await pg.close()
            # 4b tous les moteurs saturés → elle patiente et réessaie
            pg=await page(br,fail_n=3); await send(pg,'Bonjour',2000)
            try: await pg.wait_for_function("document.body.innerText.includes('Résultat fait.')", timeout=45000)   # attente réelle de la réponse (avant : 12 s fixes)
            except Exception: pass
            ok('tous saturés (429) → attente puis réponse','Résultat fait.' in await pg.evaluate("document.body.innerText") and pg.n==4,pg.n); await pg.close()
            # 4c demandes simultanées mises en file (jamais deux à la fois)
            pg=await page(br); r=await pg.evaluate("Promise.all([__T.studyOnce('a',true),__T.studyOnce('b',true)]).then(x=>JSON.stringify(x))")
            ok('pas de demandes en double','null' in r,r); await pg.close()
            # 4d accueil interrompu : à l ouverture elle prépare son accueil ; si on écrit pendant ce temps, on n attend plus (avant : bouton bloqué jusqu à 17 s) — elle répond au message et l accueil abandonné n est ni dit ni gardé
            ctx4d=await br.new_context(viewport={'width':700,'height':1000})   # page sans dessin : avec le rendu logiciel des épreuves, chaque image bloque la page ~1 s (rien à voir avec un téléphone)
            await ctx4d.add_init_script("(()=>{for(const C of [window.WebGL2RenderingContext,window.WebGLRenderingContext]){if(!C)continue;for(const f of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced','drawRangeElements'])if(C.prototype[f])C.prototype[f]=function(){};}})()")
            pg=await ctx4d.new_page(); pg.errs=[]; pg.on('pageerror',lambda e:pg.errs.append(str(e)))
            await pg.add_init_script("try{localStorage.setItem('aiko.vie','0');localStorage.setItem('aiko.peau4k','0');if(!localStorage.getItem('aiko.llm7'))localStorage.setItem('aiko.llm7','0');if(!localStorage.getItem('aiko.propre.mode'))localStorage.setItem('aiko.propre.mode','off')}catch(_){}")   # épreuves : seuls les moteurs Pollinations sont simulés ; LLM7 et son propre moteur (réseau réel) ont leurs épreuves à part
            await pg.add_init_script("if(window===window.top){window.__rlMax=400;localStorage.setItem('aiko.directOn','1');localStorage.setItem('aiko.wake',new Date().toDateString());localStorage.setItem('aiko.life',JSON.stringify({lastSeen:Date.now()-3*36e5,lastDay:new Date().toDateString()}))}")
            async def brain4d(r):
                q=urllib.parse.unquote(r.request.url)+(r.request.post_data or '')
                if r.request.method!='POST':
                    pth=urllib.parse.urlparse(r.request.url).path
                    if len(pth)<=1 or pth.endswith('/models'): return await r.fulfill(body='ok',headers=H)
                if 'Prends l' in q and 'initiative' in q: await asyncio.sleep(8); rep='Bonjour, accueil lent.'   # la demande d accueil (pas l historique, qui garde seulement une trace)
                else: rep='Je te réponds tout de suite.'
                if r.request.method!='POST': return await r.fulfill(body=rep,headers=H)
                await r.fulfill(json={"choices":[{"message":{"content":rep}}]},headers=H)
            await pg.route('**/text.pollinations.ai/**',brain4d); await pg.route('**/*wikipedia.org/**',lambda r:r.fulfill(json={},headers=H))
            await pg.goto(URL)
            await pg.wait_for_function("document.querySelector('#thinking-indicator').classList.contains('active')", timeout=30000)
            bouton=await pg.evaluate("document.querySelector('#btn-send').disabled")
            await pg.fill('#chat-input','Tu es là ?'); t0=await pg.evaluate("Date.now()"); await pg.press('#chat-input','Enter')
            await pg.wait_for_function("[...document.querySelectorAll('#log .ai, #log [class*=ai]')].some(e=>/tout de suite/.test(e.textContent))", timeout=20000)
            dt4d=(await pg.evaluate("Date.now()"))-t0; await pg.wait_for_timeout(9000)
            r4d=json.loads(await pg.evaluate("JSON.stringify({log:document.querySelector('#log').textContent.includes('accueil lent'), histOk:Array.isArray(__T.history) && JSON.stringify(__T.history).includes('Tu es l'), hist:JSON.stringify(__T.history||[]).includes('accueil lent')})"))
            ok('accueil interrompu : on peut écrire pendant son accueil et elle répond vite ; l accueil abandonné n est ni affiché ni gardé', not bouton and dt4d<4000 and r4d['histOk'] and not r4d['log'] and not r4d['hist'], {'bouton_bloque':bouton,'ms':dt4d,**r4d}); await ctx4d.close()
            # 5 mission + étude autonome
            pg=await page(br); e=await pg.evaluate("__T.studyOnce(null,true)"); ok('auto-formation',e and e['ok'],e)
            await send(pg,'mission : préparer une synthèse sur les agents IA',2000)
            for _ in range(45):   # jusqu à 45 s : depuis le respect des créneaux sans clé, ses requêtes sont espacées d environ 3,5 s (6 requêtes ≈ 20 s mesurées)
                if await pg.evaluate("(()=>{const m=__T.brainState().missions; return !!(m&&m.length&&m[m.length-1].status==='terminée')})()"): break
                await pg.wait_for_timeout(1000)
            m=json.loads(await pg.evaluate("JSON.stringify(__T.brainState().missions)")); ok('mission planifiée, vérifiée, terminée',m and m[-1]['status']=='terminée' and len(m[-1]['steps'])==2,m)
            # 6 bac à essai : code vraiment lancé (isolé), erreur avec sa ligne, boucle infinie tuée, réseau coupé, essais simultanés en file
            r=json.loads(await pg.evaluate("""Promise.all([__T.bacRun('js','let s=0;for(let i=1;i<=10;i++)s+=i;s'),__T.bacRun('js','1;\\nnope()'),__T.bacRun('js','while(true){}',{ms:1500}),__T.bacRun('js',"try{await fetch('https://exemple.org/');return 'ouvert'}catch(e){return 'bloqué'}"),__T.bacRun('js','typeof document')]).then(x=>JSON.stringify(x))"""))
            ok('bac à essai : résultat, erreur + ligne, boucle tuée, réseau coupé, page inaccessible',r[0].get('val')=='55' and not r[1]['ok'] and r[1].get('line')==2 and r[2].get('timeout') and r[3].get('val')=='bloqué' and r[4].get('val')=='undefined',r)
            # 7 rétro-ingénierie : un vrai module WebAssembly lu sans jamais l'exécuter
            a=await pg.evaluate("(()=>{__T.BAC.file={name:'petit.wasm',bytes:new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 13, 3, 96, 1, 127, 0, 96, 1, 127, 1, 127, 96, 0, 0, 2, 11, 1, 3, 101, 110, 118, 3, 108, 111, 103, 0, 0, 3, 3, 2, 1, 2, 5, 3, 1, 0, 1, 7, 22, 3, 3, 109, 101, 109, 2, 0, 5, 99, 97, 114, 114, 101, 0, 1, 4, 100, 105, 114, 101, 0, 2, 10, 16, 2, 7, 0, 32, 0, 32, 0, 108, 11, 6, 0, 65, 42, 16, 0, 11])}; return __T.runCodeTool({server:'Code',tool:'analyser',input:{vue:'auto'}})})()")
            ok('rétro-ingénierie : imports/exports lus','env.log' in a and 'Exports (3)' in a and 'carre' in a,a[:200])
            # 8 auto-amélioration : proposée, PAS appliquée sans accord ; appliquée puis annulée
            g=json.dumps({'nom':'essai-geste','etapes':[{'duree':1,'corps':{'spine':[9,0,0]}}]})
            await pg.evaluate("(c)=>__T.runCodeTool({server:'Code',tool:'proposer',input:{type:'geste',titre:'essai',contenu:c}})",g)
            st=await pg.evaluate("(()=>{const p=__T.amelProps().find(x=>x.nom==='essai-geste'); const a=['essai-geste' in __T.GLIB]; __T.amelApply(p); a.push('essai-geste' in __T.GLIB, __T.GLIB['essai-geste'].fk[1][1].spine[0]); __T.amelUndo(p); a.push('essai-geste' in __T.GLIB); return a})()")
            ok('proposition : rien sans accord, puis appliquée (angles bornés), puis annulée',st==[False,True,0.9,False],st)
            # 9 bouche : tirer la langue (image par image), mastication au rythme humain, aliments prêts
            r=await pg.evaluate("""(()=>{ window.__nogest=1; window.__freeze=1; window.__dt=1/60; window.__nogest=0; __T.playGesture('langue'); window.__nogest=1;
              for(let i=0;i<90;i++) __T.animateFrame(); let t=null; __T.vrmRef().scene.traverse(o=>{ if(o.isMesh&&/tongue/i.test(o.name)) t=o; });
              const L=t?+t.morphTargetInfluences[t.morphTargetDictionary.tongueOut].toFixed(2):-1;
              const sq=__T.GLIB.manger.faceSeq, up=[]; for(let i=1;i<sq.length;i++){ const a=(sq[i-1][1].mache||0), b=(sq[i][1].mache||0); if(a<0.3&&b>=0.3&&sq[i][1].joues) up.push(sq[i][0]); }
              const seg=up.filter((x,i)=>i&&x-up[i-1]<1.2).length, span=up.reduce((s,x,i)=>i&&x-up[i-1]<1.2?s+x-up[i-1]:s,0);
              window.__freeze=0; window.__dt=0; return JSON.stringify({langue:L, hz:+(seg/span).toFixed(2), bouchees:__T.GLIB.manger.eat.bites.length, coups:__T.GLIB.glace.eat.licks.length}); })()""")
            r=json.loads(r); ok('bouche : langue tirée, mastication ≈ 1,46 Hz (mesures humaines), 2 bouchées, 5 coups de langue',r['langue']>0.9 and 1.25<=r['hz']<=1.7 and r['bouchees']==2 and r['coups']==5,r)
            # 10 lèvres closes sur p/b/m, formes de langue créées sans perdre celles d'origine, émotions FACS qui montent en douceur
            r=json.loads(await pg.evaluate("""(()=>{ const pn=performance.now.bind(performance); window.__vt=pn(); performance.now=()=>window.__vt; window.__freeze=1; window.__dt=1/60;
              let face=null, tg=null; __T.vrmRef().scene.traverse(o=>{ if(o.isMesh&&o.morphTargetDictionary){ if(o.morphTargetDictionary.mouthSmileLeft!==undefined&&!face) face=o; if(/tongue/i.test(o.name)) tg=o; } });
              __T.lipPrep('Papa mange une pomme, maman boit.','local'); __T.mouthSet(true); __T.lipGo(); const L=__T.lipRef(), pp=[];
              for(let f=0; f<200; f++){ window.__vt+=1000/60; __T.animateFrame(); const pos=(window.__vt-L.t0)/1000*L.rate; let k=0; while(k+1<L.starts.length&&L.starts[k+1]<=pos) k++;
                if(L.seq[k][0]==='PP'){ (pp[k]=pp[k]||[]).push(face.morphTargetInfluences[face.morphTargetDictionary.viseme_PP]); } }
              __T.mouthSet(false); const ferm=pp.filter(Boolean).map(a=>Math.max(...a));
              __T.setEmotion('sad'); for(let f=0; f<80; f++){ window.__vt+=1000/60; __T.animateFrame(); } __T.setEmotion('happy'); const sm=[]; for(let f=0; f<36; f++){ window.__vt+=1000/60; __T.animateFrame(); if(f%6===5) sm.push(+face.morphTargetInfluences[face.morphTargetDictionary.mouthSmileLeft].toFixed(2)); }
              performance.now=pn; window.__freeze=0; window.__dt=0;
              return JSON.stringify({ferm, langue:Object.keys(tg.morphTargetDictionary), sourire:sm}); })()"""))
            ok('lèvres closes sur chaque p/b/m (forme PP ≥ 0,95)',len(r['ferm'])>=6 and min(r['ferm'])>=0.95,r['ferm'])
            ok('langue : formes créées (pointe, côtés) + formes d\'origine intactes',all(k in r['langue'] for k in ['tongueOut','viseme_DD','tongueTipUp','tongueLeft','tongueRight']),r['langue'])
            ok('émotion : montée progressive (≈ 0,5 s pour un sourire), pas de saut',r['sourire'][0]<0.5 and r['sourire'][-1]>0.75 and all(b>=a-0.02 for a,b in zip(r['sourire'],r['sourire'][1:])),r['sourire'])
            # 11 contact : la chair se creuse sous le doigt et se referme quand on lache
            pos=await pg.evaluate("""()=>{ const V=__T.THREE.Vector3, pn=performance.now.bind(performance);
              window.__vt=pn(); performance.now=()=>window.__vt; window.__freeze=1; window.__dt=1/60;   // corps fige : la cible ne bouge plus sous le doigt
              __T.TLIVE.mode=1; window.__nogest=1; window.__noautocam=1; window.__noCamMur=1;   // le bras de caméra de la villa ne doit pas bouger la vue pendant l'appui
              document.querySelectorAll('#log,#chat-form,header,#topbar,.top,#panel').forEach(e=>e.style.display='none');
              const pas=()=>{ window.__vt+=1000/60; __T.animateFrame(); };
              for(let i=0;i<60;i++) pas();
              const C=__T.CAM, hy=__T.vrmRef().humanoid.getNormalizedBoneNode('hips').getWorldPosition(new V()).y;
              C.dist=1.0; C.yaw=0.0; C.pitch=0.02; C.px=0; C.py=hy+0.30-__T.target.y;
              for(let i=0;i<240;i++) pas();                 // la camera glisse vers sa cible : on la laisse arriver, sinon le doigt rate
              const W=window.innerWidth, H=window.innerHeight;
              const pts=[];
              for(let y=Math.round(H*0.2); y<H*0.75; y+=12)      // balayage tous les 12 px (au lieu de 4 : 9 fois moins de rayons, même centre de zone)
                for(let x=Math.round(W*0.25); x<W*0.75; x+=12){
                  const h=__T.tlPick(x,y); if(h && __T.tlZone(h)==='poitrine') pts.push([x,y]);
                }
              if(!pts.length) return null;
              // centre de la zone : un point de bord basculerait sur l'epaule au moindre deplacement
              const cx=Math.round(pts.reduce((s,p)=>s+p[0],0)/pts.length), cy=Math.round(pts.reduce((s,p)=>s+p[1],0)/pts.length);
              let best=pts[0], bd=1e9;
              for(const p of pts){ const d=(p[0]-cx)**2+(p[1]-cy)**2; if(d<bd){ bd=d; best=p; } }
              return __T.tlZone(__T.tlPick(best[0],best[1]))==='poitrine' ? best : pts[Math.floor(pts.length/2)]; }""")
            if pos:
                await pg.mouse.move(pos[0],pos[1]); await pg.mouse.down()
                app=await pg.evaluate("""()=>{ for(let i=0;i<70;i++){ window.__vt+=1000/60; __T.animateFrame(); }
                  return { zone:(__T.TLIVE.act||{}).zone||'aucune', prof:window.__TOUCH.uTc.value[0].w*1000, rayon:window.__TOUCH.uTn.value[0].w*1000 }; }""")
                await pg.mouse.up()
                rel=await pg.evaluate("""()=>{ for(let i=0;i<120;i++){ window.__vt+=1000/60; __T.animateFrame(); }
                  const v=window.__TOUCH.uTc.value[0].w*1000; const pn=performance.now; window.__freeze=0; window.__dt=0; window.__noCamMur=0; return v; }""")
            else:
                app={'zone':'aucun point de poitrine a l ecran','prof':0,'rayon':0}; rel=0
            ok('contact : la chair se creuse sous le doigt (3-22 mm) puis se referme',
               app['zone']=='poitrine' and 3<=app['prof']<=22 and 20<=app['rayon']<=45 and rel<app['prof']*0.5,
               {'zone':app['zone'],'creux_mm':round(app['prof'],2),'rayon_mm':round(app['rayon'],1),'apres_relache_mm':round(rel,2)})
            # 12 ballottement de la poitrine, dans les DEUX conditions mesurees (Scurr, bonnet D, sans soutien, deplacement relatif au buste) :
            #    course 15,2 +/- 4,2 cm (dont ~56 % de vertical), marche 4,2 +/- 1,0 cm. (Avant : teste sur danse1, sans mesure publiee ;
            #    la marche, jamais testee, ballottait a 9,8 cm : ressort a 1,8 Hz, en resonance avec la cadence de marche.)
            r=json.loads(await pg.evaluate("""(()=>{ const pn=performance.now.bind(performance); window.__vt=pn(); performance.now=()=>window.__vt; window.__freeze=1; window.__dt=1/60;
              window.__nogest=1; window.__noautocam=1;
              const V=__T.THREE.Vector3, vrm=__T.vrmRef();
              const chest=vrm.humanoid.getNormalizedBoneNode('chest')||vrm.humanoid.getNormalizedBoneNode('upperChest')||vrm.humanoid.getNormalizedBoneNode('spine');
              let tip=null; vrm.scene.traverse(o=>{ if(o.isBone&&o.name==='LeftBreast') tip=o; });
              const step=n=>{ for(let i=0;i<n;i++){ window.__vt+=1000/60; __T.animateFrame(); } };
              const mesure=(clip)=>{ const g=__T.gstRef(); if(g) g.dur=Math.min(g.dur,g.t+0.01); step(90); __T.playGesture(clip); step(120);
                const pts=[]; let clamp=0, tot=0;
                for(let i=0;i<300;i++){ step(1);
                  for(const j of window.__t.jig) if(/Breast/.test(j.bone.name)){ tot++; if(j.off.clone().sub(j.sagOff).length()>j.lim*0.985) clamp++; }
                  const q=chest.getWorldQuaternion(new __T.THREE.Quaternion()).invert();
                  pts.push(tip.localToWorld(new V(0,0.085,0)).sub(chest.getWorldPosition(new V())).applyQuaternion(q).toArray()); }
                const rng=a=>{ const v=pts.map(p=>p[a]); return (Math.max(...v)-Math.min(...v))*100; };
                const ml=rng(0), ve=rng(1), ap=rng(2);
                return {res:+Math.hypot(ml,ve,ap).toFixed(1), vert:Math.round(100*ve/(ve+ml+ap)), butee:Math.round(100*clamp/Math.max(1,tot))}; };
              const out={course:mesure('course'), marche:mesure('marche')};
              performance.now=pn; window.__freeze=0; window.__dt=0; window.__nogest=0;
              return JSON.stringify(out); })()"""))
            ok('ballottement en course : 11-19,4 cm (15,2 +/- 4,2 publies), 45-65 % vertical, sans butee seche',
               11<=r['course']['res']<=19.4 and 45<=r['course']['vert']<=65 and r['course']['butee']<=15, r)
            ok('ballottement en marche : 3,2-5,2 cm (4,2 +/- 1,0 publies)', 3.2<=r['marche']['res']<=5.2, r)
            # 13 marche lente : vraiment plus lente et moins haute que la marche normale
            #    (en marche lente le deplacement vertical du centre de masse tombe a environ la moitie de celui
            #    de la vitesse spontanee ; le clip livre sous ce nom faisait l'inverse : 5,60 cm a 2,79 Hz contre 4,53 a 1,82)
            r=json.loads(await pg.evaluate("""(()=>{ const C=__T.CLIPS, a=C['marche'], b=C['marchelente'];
              if(!a||!b) return JSON.stringify({err:'clip absent'});
              const amp=c=>{ const d=c.dy; return (Math.max(...d)-Math.min(...d))*100; };
              return JSON.stringify({ vert_marche:+amp(a).toFixed(2), vert_lente:+amp(b).toFixed(2),
                duree_marche:+(a.n/a.fps).toFixed(2), duree_lente:+(b.n/b.fps).toFixed(2) }); })()"""))
            ok('marche lente : vertical <= 60 % de la marche et cycle >= 1,3 fois plus long',
               not r.get('err') and r['vert_lente'] <= 0.60*r['vert_marche'] and r['duree_lente'] >= 1.3*r['duree_marche'], r)
            # 14 pieds au sol : la vraie peau des pieds touche le sol sans s'y enfoncer (avant : jusqu'a 2 cm en marchant, 3,3 cm au trot)
            r=json.loads(await pg.evaluate("""(async ()=>{ const pn=performance.now.bind(performance); window.__vt=pn(); performance.now=()=>window.__vt; window.__freeze=1; window.__dt=1/60;
              window.__nogest=0; window.__noautocam=1;
              const V=__T.THREE.Vector3; let corps=null; __T.vrmRef().scene.traverse(o=>{ if(o.isSkinnedMesh&&o.name==='Body_corps') corps=o; });
              const P=corps.geometry.attributes.position, W=new V(), idx=[];
              corps.updateWorldMatrix(true,false);
              for(let i=0;i<P.count;i++){ W.fromBufferAttribute(P,i).applyMatrix4(corps.matrixWorld); if(W.y<0.16) idx.push(i); }
              const res={};
              for(const clip of ['marche','course','trot']){
                __T.playGesture(clip); await new Promise(r=>setTimeout(r,1200));
                for(let i=0;i<50;i++){ window.__vt+=1000/60; __T.animateFrame(); }
                let lo=1e9, hi=-1e9, air=0;
                for(let f=0;f<40;f++){ for(let k=0;k<2;k++){ window.__vt+=1000/60; __T.animateFrame(); } corps.updateWorldMatrix(true,false);
                  let m=1e9; for(const i of idx){ corps.getVertexPosition(i,W); W.applyMatrix4(corps.matrixWorld); if(W.y<m) m=W.y; }
                  lo=Math.min(lo,m); hi=Math.max(hi,m); if(m>0.01) air++; }
                res[clip]=[+(lo*1000).toFixed(1), +(hi*1000).toFixed(1), Math.round(air/40*100)];
              }
              performance.now=pn; window.__freeze=0; window.__dt=0;
              return JSON.stringify(res); })()"""))
            ok('pieds au sol : marche collee au sol (+-3 mm), course et trot jamais enfonces avec une vraie phase de vol (15-45 % des images)',
               -3<=r['marche'][0] and r['marche'][1]<=3 and all(r[c][0]>=-3 and 15<=r[c][2]<=45 for c in ('course','trot')), r)
            ok('aucune erreur JS',not pg.errs,pg.errs); await pg.close()
            # 15 sol : page SANS DESSIN (les appels de dessin WebGL sont neutralises, la logique est identique) - toute la peau, toute la duree
        ctx2=await br.new_context(viewport={'width':200,'height':200})
        await ctx2.add_init_script("try{localStorage.setItem('aiko.vie','0');localStorage.setItem('aiko.peau4k','0');if(!localStorage.getItem('aiko.llm7'))localStorage.setItem('aiko.llm7','0');if(!localStorage.getItem('aiko.propre.mode'))localStorage.setItem('aiko.propre.mode','off')}catch(_){}")   # épreuves : seuls les moteurs Pollinations sont simulés ; LLM7 et son propre moteur (réseau réel) ont leurs épreuves à part
        await ctx2.add_init_script("(()=>{for(const C of [window.WebGL2RenderingContext,window.WebGLRenderingContext]){if(!C)continue;for(const f of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced','drawRangeElements'])if(C.prototype[f])C.prototype[f]=function(){};}})()")
        p2=await ctx2.new_page(); p2.errs=[]; p2.on('pageerror',lambda e:p2.errs.append(str(e)))
        await p2.goto(URL, wait_until='domcontentloaded', timeout=300000)   # apres 20 min de tests la machine est chargee : on attend le DOM, puis le corps pret
        await p2.wait_for_function("window.__T && __T.body && __T.body.footPts && __T.body.fingerPts && __T.vrmRef && __T.vrmRef()", timeout=300000); await p2.wait_for_timeout(2000)
        r=json.loads(await p2.evaluate("""(()=>{ const pn=performance.now.bind(performance); window.__vt=pn(); performance.now=()=>window.__vt; window.__freeze=1; window.__dt=1/60; window.__noautocam=1; window.__nogest=1;
          const V=__T.THREE.Vector3, W=new V(); let corps=null; __T.vrmRef().scene.traverse(o=>{ if(o.isSkinnedMesh&&o.name==='Body_corps') corps=o; }); const P=corps.geometry.attributes.position;
          const low=()=>{ corps.updateWorldMatrix(true,false); let lo=1e9; for(let i=0;i<P.count;i++){ corps.getVertexPosition(i,W); W.applyMatrix4(corps.matrixWorld); if(W.y<lo) lo=W.y; } return lo; };
          const run=(n)=>{ for(let f=0;f<n;f++){ window.__vt+=1000/60; __T.animateFrame(); } };
          const stop=()=>{ const g=__T.gstRef(); if(g) g.dur=Math.min(g.dur,g.t+0.01); run(120); };
          const joue=(c,lim)=>{ stop(); __T.playGesture(c); const G=__T.gstRef(), N=Math.ceil(Math.min(lim||99,G.dur+0.5)*60), a=[]; for(let f=0;f<N;f++){ window.__vt+=1000/60; __T.animateFrame(); if(f%6==0) a.push(low()); }
            return [+(Math.min(...a)*1000).toFixed(1), +(Math.max(...a)*1000).toFixed(1), Math.round(100*a.filter(v=>v>0.01).length/a.length)]; };
          const res={ marche:joue('marche'), taichi:joue('taichi',6), course:joue('course'), pompes:joue('pompes'), roue:joue('roue') };
          stop(); __T.playGesture('pompes'); run(150); const H=__T.vrmRef().humanoid;
          const dir=(p)=>{ const w=H.getRawBoneNode(p+'Hand').getWorldPosition(new V()), m=H.getRawBoneNode(p+'MiddleProximal').getWorldPosition(new V()), i=H.getRawBoneNode(p+'IndexProximal').getWorldPosition(new V()), l=H.getRawBoneNode(p+'LittleProximal').getWorldPosition(new V());
            const f=m.sub(w).normalize(), r=i.sub(l), d=(p==='left'? r.clone().cross(f): f.clone().cross(r)); return d.addScaledVector(f,-d.dot(f)).normalize(); };
          const hl=H.getRawBoneNode('leftUpperLeg').getWorldPosition(new V()), hr=H.getRawBoneNode('rightUpperLeg').getWorldPosition(new V()), X=hl.sub(hr).setY(0).normalize();
          const dR=dir('right'), mir=dR.clone().addScaledVector(X,-2*dR.dot(X)); res.symetrie=Math.round(Math.acos(Math.max(-1,Math.min(1,dir('left').dot(mir))))*57.3);
          performance.now=pn; window.__freeze=0; window.__dt=0; return JSON.stringify(res); })()"""))
        ok('sol, transitions comprises : marche de bout en bout entre -3 et +3 mm (entree et sortie du geste incluses)', -3<=r['marche'][0] and r['marche'][1]<=3, r)
        ok('pas de faux vol : tai-chi jamais au-dessus de +3 mm ni sous -3 mm', -3<=r['taichi'][0] and r['taichi'][1]<=3, r)
        ok('course : vraie phase de vol (15-45 % des mesures), jamais enfoncee', r['course'][0]>=-3 and 15<=r['course'][2]<=45, r)
        ok('mains au sol : pompes et roue, aucun point de la peau sous -3 mm (doigts compris)', r['pompes'][0]>=-3 and r['roue'][0]>=-3, r)
        ok('main gauche symetrique de la droite dans les pompes (dos de la main a moins de 20° du miroir)', r['symetrie']<=20, r)
        # 16 creux sous SA main : quand elle se touche, la chair cede sous sa paume et la main reste posee dessus ; rien sur une zone osseuse ; la chair revient
        r=json.loads(await p2.evaluate("""(()=>{ const pn=performance.now.bind(performance); window.__vt=pn(); performance.now=()=>window.__vt; window.__freeze=1; window.__dt=1/60; window.__noautocam=1; window.__nogest=1;
          const B=window.__t.bones, T=window.__TOUCH; const run=(n)=>{ for(let i=0;i<n;i++){ window.__vt+=1000/60; __T.animateFrame(); } };
          const stop=()=>{ const g=__T.gstRef(); if(g) g.dur=Math.min(g.dur,g.t+0.01); };
          const prof=()=>Math.max(T.uTc.value[1].w*(T.uTn.value[1].w>0), T.uTc.value[2].w*(T.uTn.value[2].w>0))*1000;
          // paume : la VRAIE peau de la paume (sommets portes par l'os de la main) contre la peau creusee affichee. L'ancien point modele
          // (7,5 cm du poignet, 1,2 cm cote paume) est 1-2 mm AU-DELA de la vraie peau ; la main posee par lui avait le talon a -13/-26 mm dans le corps.
          const HR=__T.body.handRig, Q=new __T.THREE.Vector3();
          const paume=(hk)=>{ const e=HR[hk].Hand, M=HR.mesh; M.updateWorldMatrix(true,false); let m=1; for(let k=0;k<e.n;k++){ M.getVertexPosition(e.idx[k],Q).applyMatrix4(M.matrixWorld); const d=window.__surfSigned(Q,hk==='l'?1:2,null,0.06); if(d!=null) m=Math.min(m,d+window.__creuxEn(Q)); } return m; };
          const joue=(cas)=>{ stop(); run(120); __T.playGesture('touch:'+cas); run(140); const hk=(window.__srw&&window.__srw.l>(window.__srw.r||0))?'l':'r';
            return {prof:+prof().toFixed(1), paume:+(paume(hk)*1000).toFixed(1)}; };
          const res={sein:joue('poitrine:pose'), deux:null, genou:null}; stop(); run(60); res.retour=+prof().toFixed(1);
          res.genou=joue('genou:pose'); stop(); run(120); __T.playGesture('touch:soussein:porter:lr'); run(140);
          res.deux=[+(T.uTc.value[1].w*(T.uTn.value[1].w>0)*1000).toFixed(1), +(T.uTc.value[2].w*(T.uTn.value[2].w>0)*1000).toFixed(1)]; stop(); run(60);
          performance.now=pn; window.__freeze=0; window.__dt=0; return JSON.stringify(res); })()"""))
        ok('creux sous sa main : sein 5-9 mm (main posee), vraie peau de la paume posee sur la peau creusee (-1,5 a +2 mm), deux mains a la fois, rien au genou, chair revenue en 1 s',
           5<=r['sein']['prof']<=9 and r['sein']['paume'] is not None and -1.5<=r['sein']['paume']<=2 and min(r['deux'])>=5 and r['genou']['prof']<0.5 and r['retour']<0.5, r)
        # 17 sa main sur son corps ne le traverse pas : VRAIE peau des doigts et de la paume contre la peau affichee (creux compris), tout le geste
        #    (avant : mediane -8 a -18 mm, bouts des doigts jusqu'a -40 mm ; signe lu sur la pseudo-normale, fiable pres des aretes)
        r=json.loads(await p2.evaluate("""(()=>{ const pn=performance.now.bind(performance); window.__vt=pn(); performance.now=()=>window.__vt; window.__freeze=1; window.__dt=1/60; window.__noautocam=1; window.__nogest=1;
          const V=__T.THREE.Vector3, FG=__T.body.fingerPts, HP=__T.body.handPts, M=FG.mesh, P=new V(); const run=(n)=>{ for(let i=0;i<n;i++){ window.__vt+=1000/60; __T.animateFrame(); } };
          const stop=()=>{ const g=__T.gstRef(); if(g) g.dur=Math.min(g.dur,g.t+0.01); run(90); };
          const sets={}; for(const S of ['L','R']){ const a=new Set([...FG[S],...HP[S]]); for(const i of [...a]){ const nb=FG.NB.get(i)||HP.NB.get(i); if(nb) for(const j of nb) a.add(j); } sets[S]=[...a]; }
          const mes=(S,ex)=>{ M.updateWorldMatrix(true,false); let m=1; for(const i of sets[S]){ M.getVertexPosition(i,P).applyMatrix4(M.matrixWorld); const d=window.__surfSigned(P,ex,null,0.04); if(d==null) continue; const e=d+window.__creuxEn(P); if(e<m) m=e; } return m; };
          const res={};
          for(const cas of ['poitrine:pose','poitrine:caresse','ventre:caresse','hanche:pose','cuisse:frotte','front:pose']){
            stop(); __T.playGesture('touch:'+cas); const N=Math.round(__T.gstRef().dur*60)+20, a=[];
            for(let f=0;f<N;f++){ window.__vt+=1000/60; __T.animateFrame(); if(f%6) continue; const W=window.__srw||{}; for(const hk of ['l','r']) if(W[hk]>0.6) a.push(mes(hk==='l'?'L':'R', hk==='l'?1:2)); }
            a.sort((x,y)=>x-y); res[cas]=a.length? [+(a[a.length>>1]*1000).toFixed(1), +(a[Math.floor(a.length*0.1)]*1000).toFixed(1), a.length] : null; }
          stop(); performance.now=pn; window.__freeze=0; window.__dt=0; return JSON.stringify(res); })()"""))
        ok('sa main sur son corps ne le traverse pas (doigts et paume, vraie peau) : mediane >= -2 mm et 9 mesures sur 10 >= -5 mm, sur 6 touchers',
           all(v and v[0]>=-2 and v[1]>=-5 for v in r.values()), r)
        # 18 sa vie dans la villa : chemins (escalier compris), meubles utilisés au bon endroit, jamais dans un obstacle, compétence acquise
        v=json.loads(await p2.evaluate("""(()=>{ const T=__T, pas=(n)=>{ for(let i=0;i<n;i++){ window.__vt+=1000/60; T.animateFrame(); } }; window.__nogest=1; try{ T.setPose('front'); }catch(_){ } pas(120);
          const out={pret:T.NAV.pret, acts:{}}; if(!T.NAV.pret) return JSON.stringify(out);
          for(const id of ['canape','dormir','courir','fitness','bar']){ const c0=T.VIE.comp[id]||0; if(!T.vieFaire(id)){ out.acts[id]={refus:1}; continue; } const a=T.VIE.act, d0=a.duree; a.duree=[5,5]; let n=0, vu=null, cl=9, qui='', dedans=0, hmax=0; const p0=T.navPos(), depart=new Set(T.NAV.boites.filter(b=>Math.hypot(Math.max(b.x0-p0.x,0,p0.x-b.x1), Math.max(b.z0-p0.z,0,p0.z-b.z1))<0.3).map(b=>b.n));   // le meuble qu'elle quitte (elle était dessus) ne compte pas
            while(T.VIE.act && n++<9000){ pas(1); const p=T.navPos(), f=T.NAV.etage, h=T.MONDE.base.y||0;
              if(T.VIE.phase==='aller' && !(h>0.02&&h<T.NAV.hEtage-0.02)){ for(const b of T.NAV.boites){ if(b.rampe||depart.has(b.n)) continue; const ok=(h>T.NAV.hEtage/2)? (b.y0>=3.0&&b.y0<T.NAV.hEtage+1.8&&b.y1>T.NAV.hEtage+0.08) : (b.y1>0.08&&b.y0<1.8||b.eau); if(!ok) continue; const dd=b.rond? Math.hypot(p.x-b.rond.x,p.z-b.rond.z)-b.rond.r : Math.hypot(Math.max(b.x0-p.x,0,p.x-b.x1), Math.max(b.z0-p.z,0,p.z-b.z1)); if(dd<cl){ cl=dd; qui=b.n; } } }
              if(a.pose && Math.max(T.poseCur.sit,T.poseCur.lie)<0.2){ for(const b of T.NAV.boites){ if(b.rampe) continue; const ok=f? (b.y0>=3.0&&b.y0<T.NAV.hEtage+1.8&&b.y1>T.NAV.hEtage+0.08) : (b.y1>0.08&&b.y0<1.8||b.eau); if(!ok) continue; const dd=b.rond? Math.hypot(p.x-b.rond.x,p.z-b.rond.z)-b.rond.r : Math.hypot(Math.max(b.x0-p.x,0,p.x-b.x1), Math.max(b.z0-p.z,0,p.z-b.z1)); if(dd<0.10){ dedans++; window.__dedans=(window.__dedans||[]); if(window.__dedans.length<5) window.__dedans.push(b.n); break; } } }   // debout à moins de 10 cm d un meuble = elle le traverse
              if(T.VIE.phase==='faire' && T.VIE.t>3.5 && !vu) vu={err:+Math.hypot(p.x-a.x,p.z-a.z).toFixed(3), pose:T.poseRef(), g:(T.gstRef()||{}).name||'', etage:f}; }
            a.duree=d0; pas(40); { const pf=T.navPos(); out.acts[id]=Object.assign({n, dedans, libreFin:T.navLibre(pf.f,pf.x,pf.z), cl:+cl.toFixed(2), qui, comp:(T.VIE.comp[id]||0)-c0}, vu||{}); } }
          out.fin=T.navPos(); out.finPose=T.poseRef(); out.quiDedans=window.__dedans; return JSON.stringify(out); })()"""))
        A=v.get('acts',{})
        ok('vie dans la villa : canapé (assise), lit à l étage (allongée), tapis de course (course), salle de fitness de l annexe (par la porte et la galerie), bar de la rue (par le portail et le passage piéton) — au bon endroit (< 5 cm), jamais à moins de 15 cm d un obstacle en chemin, jamais debout dans un meuble (elle s y installe depuis le bord et en ressort), compétence acquise',
           v.get('pret') and all(k in A and A[k].get('err',9)<0.05 and A[k].get('cl',0)>0.15 and A[k].get('comp')==1 and A[k].get('dedans')==0 and A[k].get('libreFin') for k in ('canape','dormir','courir','fitness','bar')) and A['bar'].get('etage')==0 and A['fitness'].get('g')=='etirement' and A['fitness'].get('etage')==0 and A['canape'].get('pose')=='sit' and A['dormir'].get('pose')=='bed' and A['dormir'].get('etage')==1 and A['courir'].get('g')=='course' and v.get('finPose')=='front', v)
        # 19 physiologie de l effort : cœur et souffle montent en courant, récupèrent au repos, la fatigue s accumule ; repos inchangé
        e=json.loads(await p2.evaluate("""(()=>{ const T=__T, pas=(n)=>{ for(let i=0;i<n;i++){ window.__vt+=1000/60; T.animateFrame(); } }, vite=(s)=>{ for(let i=0;i<s*20;i++) T.effortTick(0.05); }, out={};
          try{ T.setPose('front'); }catch(_){ } try{ T.soiReinitialiser(); T.VECU.humeur=0; T.VECU.eveil=0.25; T.AUTO.symp=0.15; T.AUTO.sympEmo=0.175; T.AUTO.para=0.5; }catch(_){ } pas(240); vite(900); T.EFFORT.fatigue=0; T.EFFORT.minutes=0; T.EFFORT.fc=T.effortEtat().coeurRepos; pas(60); out.repos=T.effortEtat(); out.ampliRepos=T.EFFORT.ampli; out.hzRepos=T.EFFORT.souffle;   // repos = état CALME : les tests d'avant viennent de la toucher (douleur réaliste → stress qui tient), on isole
          out.ok=T.vieFaire('courir'); if(!out.ok) return JSON.stringify(out); T.VIE.act.duree=[900,900]; let n=0; while(T.VIE.phase!=='faire' && n++<15000) pas(1); pas(240);   // (15000 : le test précédent la laisse au bar de la rue, le trajet jusqu au tapis de course à l étage est long)
          out.clip=(T.gstRef()||{}).name; out.intensite=T.effortEtat().intensite; out.montee=[]; for(let k=0;k<5;k++){ vite(30); out.montee.push(T.EFFORT.fc); } out.effort=T.effortEtat(); out.ampli=T.EFFORT.ampli; out.besoinRepos=T.VIE.besoins.repos;
          T.vieFin(true); pas(180); out.recup=[]; for(let k=0;k<6;k++){ vite(30); out.recup.push(T.EFFORT.fc); } out.apres=T.effortEtat();
          T.EFFORT.force=0.72; vite(900); out.epuise=T.effortEtat().fatigue; T.EFFORT.force=null; out.phrase=T.effortPhrase(); T.EFFORT.fatigue=0; return JSON.stringify(out); })()"""))
        mono=lambda L,s: all((b-a)*s>0 for a,b in zip(L,L[1:]))
        ok('effort : debout au repos 60-74 battements et 15 respirations/min (souffle inchangé) ; en courant le cœur monte (145-165) et le souffle dépasse 30/min ; récupération régulière (< 90 en 3 min) ; fatigue qui s accumule et plafonne',
           e.get('ok') and 60<=e['repos']['coeur']<=74 and e['repos']['souffle']==15 and abs(e['ampliRepos']-1)<0.002 and abs(e['hzRepos'])<0.001 and e['clip']=='course' and e['intensite']==0.72
           and mono(e['montee'],1) and 145<=e['effort']['coeur']<=165 and e['effort']['souffle']>=30 and e['ampli']>1.4 and mono(e['recup'],-1) and e['recup'][-1]<90
           and e['effort']['fatigue']>0.1 and e['besoinRepos']>=e['effort']['fatigue']-0.01 and e['apres']['fatigue']<e['effort']['fatigue'] and e['epuise']==1 and 'cœur' in e['phrase'],
           {k:e.get(k) for k in ('repos','ampliRepos','clip','intensite','montee','effort','recup','apres','epuise')})
        # 20 sa volonté : demandes comprises sans modèle, balise [vie: …] écrite par elle, journée réglée sur l heure
        w=json.loads(await p2.evaluate("""(()=>{ const T=__T, pas=(n)=>{ for(let i=0;i<n;i++){ window.__vt+=1000/60; T.animateFrame(); } }, out={};
          out.lire=['Aiko, va courir un peu','tu peux aller dormir','installe-toi sur le canapé','va faire tes étirements','viens à table','il fait beau aujourd hui','ne va pas courir','arrête et reviens'].map(T.volonteLire);
          out.ordre=T.volonteOrdre('va te détendre sur le canapé'); pas(30); out.act1=T.VIE.act&&T.VIE.act.id; 
          const r=T.parseBrain('D accord, j y vais. [vie: yoga]'); pas(30); out.act2=T.VIE.act&&T.VIE.act.id; out.texte=JSON.stringify(r).includes('[vie');
          T.parseBrain('[vie: stop]'); pas(60); out.act3=T.VIE.act&&T.VIE.act.id; out.inconnu=T.volonteFaire('voler');
          const A=(id)=>T.VIE&&{id, besoin:({dormir:'repos',courir:'forme',manger:'faim',canape:'detente',bronzer:'repos'})[id]};
          out.heure=[T.vieHeure(A('dormir'),2), T.vieHeure(A('courir'),2), T.vieHeure(A('manger'),12.5), T.vieHeure(A('courir'),10), T.vieHeure(A('bronzer'),15), T.vieHeure(A('canape'),22), T.vieHeure(A('canape'),10)];
          out.phrase=T.volontePhrase().includes('[vie: identifiant]'); return JSON.stringify(out); })()"""))
        ok('volonté : « va courir », « va dormir »… compris sans modèle ; balise [vie: …] suivie puis retirée du texte ; [vie: stop] ; journée réglée sur l heure',
           w['lire']==['courir','dormir','canape','yoga','manger',None,None,'stop'] and w['ordre'] and w['act1']=='canape' and w['act2']=='yoga' and not w['texte'] and w['act3'] is None and w['inconnu'] is False
           and w['heure']==[0.6,-0.4,0.4,0.25,0.2,0.3,0] and w['phrase'], w)
        # 21 peau 4K et visage de référence : la texture 4096 px remplace la 2K quand on l autorise ; cheveux, sourcils et yeux recolorés
        await p2.evaluate("()=>{ window.__force4k=1; __T.PEAU4K.etat='attente'; __T.peau4kCharger(); }")
        try: await p2.wait_for_function("__T.PEAU4K.etat==='ok' || __T.PEAU4K.etat==='echec'", timeout=120000)
        except Exception: pass
        q=json.loads(await p2.evaluate("""(()=>{ const T=__T; let w=0, n=0; T.vrmRef().scene.traverse(o=>{ if(o.isMesh&&o.material&&o.material.name==='Peau'&&o.material.map){ n++; w=Math.max(w,o.material.map.image.width||0); } });
          return JSON.stringify({etat:T.PEAU4K.etat, largeur:w, peaux:n, visage:T.VISAGE}); })()"""))
        ok('peau 4K : texture de 4096 px posée sur toute la peau ; visage de référence : cheveux, sourcils et yeux recolorés',
           q['etat']=='ok' and q['largeur']==4096 and q['peaux']>=1 and q['visage']['fait'] and q['visage']['cheveux']>=1 and q['visage']['sourcils']>=1 and q['visage']['yeux']>=1, q)
        # 22 caméra : zoomer vers un point de l écran déplace la visée vers ce point (comme dans les jeux) ; zoomer au centre ne la déplace pas
        z=json.loads(await p2.evaluate("""(()=>{ const T=__T, C=T.CAM, r=document.querySelector('#stage,main canvas,canvas').getBoundingClientRect(), cx=r.left+r.width/2, cy=r.top+r.height/2; C.dist=2; C.px=0; C.py=0;
          T.camZoomVers(1, cx, cy); const a=[C.dist,C.px,C.py]; C.dist=2; C.px=0; C.py=0; T.camZoomVers(1, cx+60, cy-40); const b=[C.dist,+C.px.toFixed(4),+C.py.toFixed(4)]; C.dist=2.4; C.px=0; C.py=0;
          return JSON.stringify({centre:a, coin:b, boutons:getComputedStyle(document.getElementById('camctl')||document.body).display}); })()"""))
        ok('caméra : zoom vers le point visé (à droite et en haut → la visée y va), zoom au centre sans dérive, boutons de cadrage cachés',
           z['centre']==[1,0,0] and z['coin'][0]==1 and abs(z['coin'][1]-0.804)<0.02 and abs(z['coin'][2]-0.537)<0.015 and z['boutons']=='none', z)   # recalibré : le rayon touche le sternum comblé (ventre réaliste) au lieu de traverser l'ancien canal ; direction inchangée (y/z = 1,50)
        # 23 la diriger comme un personnage de jeu (🎮) : direction relative à la caméra, vitesses, cadence des pieds, arrêt, pas de côté, caméra qui revient derrière elle,
        #    escalier (monter, descendre, finir les marches si on lâche), jamais dans un obstacle ni à marcher sur place, elle se relève du canapé, sa vie attend puis reprend, interface
        u=json.loads(await p2.evaluate("""(()=>{ const pn=performance.now.bind(performance); window.__vt=pn(); performance.now=()=>window.__vt; window.__freeze=0; window.__dt=1/60; window.__nogest=1; window.__noautocam=0;
          const T=__T, P=T.PILOTE, H=T.vrmRef().humanoid, V=T.THREE.Vector3, L=T.NAV.lien, out={}; const pas=(n,cb)=>{ for(let i=0;i<n;i++){ window.__vt+=1000/60; T.animateFrame(); if(cb) cb(i); } };
          const ang=(a,b)=>+(Math.acos(Math.max(-1,Math.min(1,(a[0]*b[0]+a[1]*b[1])/Math.hypot(...a)/Math.hypot(...b))))*57.3).toFixed(1);
          const orteils=()=>{ const B=T.MONDE.base; return ['leftToes','rightToes'].map(n=>{ const w=H.getRawBoneNode(n).getWorldPosition(new V()); return [w.x+B.x, w.y, w.z+B.z]; }); };
          const glisse=(tr)=>{ const r=[]; for(let k=0;k<2;k++){ const ys=tr.map(o=>o[k][1]), ymin=Math.min(...ys), v=[]; for(let f=1;f<tr.length;f++) if(tr[f][k][1]<ymin+0.012 && tr[f-1][k][1]<ymin+0.012) v.push(Math.hypot(tr[f][k][0]-tr[f-1][k][0], tr[f][k][2]-tr[f-1][k][2])*60); v.sort((a,b)=>a-b); r.push(+(v[v.length>>1]||9).toFixed(3)); } return r; };
          const va=(x,z)=>{ if(T.VIE.act) T.vieFin(true); pas(40); T.NAV.etage=0; T.MONDE.base.y=0; T.navDeplace(x,z); pas(20); };
          try{ T.setPose('front'); }catch(_){ } T.piloteSortir(); out.pret=T.NAV.pret&&!!L; out.hEt=T.NAV.hEtage;
          // dans la rue (ligne droite libre), caméra à l ouest : « haut » = vers l est
          va(-25,-24.6); T.NAV.yaw=Math.PI/2-T.poseCur.turn; out.entre=T.piloteEntrer(); T.CAM.yaw=T.CAMS.yaw=-Math.PI/2; T.AUTOCAM.lastUser=performance.now();
          P.test={x:0,y:1}; const tr=[], pos=[]; pas(300,(i)=>{ const p=T.navPos(); pos.push([p.x,p.z]); if(i>120) tr.push(orteils()); });
          const a=pos[180], b=pos[299]; out.marche={v:+(Math.hypot(b[0]-a[0],b[1]-a[1])/(119/60)).toFixed(2), angle:ang([b[0]-a[0],b[1]-a[1]],[1,0]), glisse:glisse(tr)};
          P.test={x:0,y:1,court:true}; const pos2=[]; pas(240,()=>{ const p=T.navPos(); pos2.push([p.x,p.z]); }); out.course={v:+(Math.hypot(pos2[239][0]-pos2[120][0],pos2[239][1]-pos2[120][1])/(119/60)).toFixed(2), clip:(T.gstRef()||{}).name};
          P.test={x:0,y:0}; const s0=T.navPos(); pas(120); const s1=T.navPos(); out.arret={d:+Math.hypot(s1.x-s0.x,s1.z-s0.z).toFixed(2), g:!!T.gstRef()};
          const y0=T.CAM.yaw; P.test={x:1,y:0}; pas(60); const q0=T.navPos(); pas(120); const q1=T.navPos(); out.cote={angle:ang([q1.x-q0.x,q1.z-q0.z],[Math.cos(y0),-Math.sin(y0)]), cam:+Math.abs(T.CAM.yaw-y0).toFixed(3)};
          P.test={x:0,y:0}; pas(60); T.CAM.yaw=T.CAMS.yaw=Math.round(T.CAM.yaw/(2*Math.PI))*2*Math.PI; const c0=T.CAM.yaw; P.test={x:0.6,y:0.8}; pas(180);
          { const h=T.NAV.yaw+T.poseCur.turn; out.camera={tourne:+Math.abs(T.CAM.yaw-c0).toFixed(2), ecart:+Math.abs(Math.atan2(Math.sin(h+Math.PI-T.CAM.yaw),Math.cos(h+Math.PI-T.CAM.yaw))).toFixed(2)}; }
          P.test={x:0,y:0}; pas(60); T.piloteSortir(); pas(60);
          // escalier : monter, descendre, lâchée sur les marches elle les finit
          const up=Math.sign(L.zHaut-L.zBas)||-1; { const z1=L.pied.z-up*0.8, q=T.navLibre(0,L.xm,z1)?{x:L.xm,z:z1}:{x:L.xm,z:L.pied.z}; va(q.x,q.z); } T.NAV.yaw=(up<0?Math.PI:0)-T.poseCur.turn; T.piloteEntrer(); T.CAM.yaw=T.CAMS.yaw=(up<0?0:Math.PI); T.AUTOCAM.lastUser=performance.now();
          let hors=0; P.test={x:0,y:1}; pas(600,()=>{ const p=T.navPos(); if(!P.esc && !T.navLibre(p.f,p.x,p.z)) hors++; }); out.monte={etage:T.NAV.etage, h:+T.MONDE.base.y.toFixed(3), esc:!!P.esc};
          P.test={x:0,y:-1}; pas(600,()=>{ const p=T.navPos(); if(!P.esc && !T.navLibre(p.f,p.x,p.z)) hors++; }); out.descend={etage:T.NAV.etage, h:+T.MONDE.base.y.toFixed(3), esc:!!P.esc};
          P.test={x:0,y:1}; let k=0; while(!(P.esc && (T.navPos().z-L.zBas)/(L.zHaut-L.zBas)>0.5) && k++<900) pas(1); P.test={x:0,y:0}; pas(400); out.lachee={etage:T.NAV.etage, h:+T.MONDE.base.y.toFixed(3), esc:!!P.esc}; out.hors=hors;
          // errance : 40 directions au hasard (marche et course), à l étage puis au rez-de-chaussée
          let r=7; const rnd=()=>{ r=(r*16807)%2147483647; return r/2147483647; }; let dans=0, surPlace=0;
          for(const f of [1,0]){ if(T.NAV.etage!==f){ P.test={x:0,y:f?1:-1}; let q=0; while(T.NAV.etage!==f && q++<1200) pas(1); }
            for(let s=0;s<20;s++){ const a=rnd()*Math.PI*2; P.test={x:Math.cos(a),y:Math.sin(a),court:rnd()<0.3}; let p0=T.navPos(), sp=0;
              pas(60,()=>{ const p=T.navPos(), g=T.gstRef(); if(!P.esc && !T.navLibre(p.f,p.x,p.z)) dans++; const d=Math.hypot(p.x-p0.x,p.z-p0.z)*60; p0=p; if(g&&g.pilote&&g.dur>1e5&&g.t>1&&d<0.05){ if(++sp===37) surPlace++; } else sp=0; }); } }
          out.errance={dans, surPlace}; P.test={x:0,y:0}; pas(120); T.piloteSortir(); P.esc=null; pas(60);
          // assise sur le canapé (sa vie) : on la pousse, elle se relève proprement puis obéit
          va(-1.5,1.8); out.canape=T.vieFaire('canape'); T.VIE.act.duree=[60,60]; let n=0; while(T.VIE.phase!=='faire' && n++<3000) pas(1); pas(200); out.assise=T.poseRef();
          T.piloteEntrer(); P.test={x:0,y:1}; let t=0; while(!(T.gstRef()&&T.gstRef().pilote) && t++<900) pas(1); { const p=T.navPos(); out.releve={s:+(t/60).toFixed(2), pose:T.poseRef(), act:T.VIE.act&&T.VIE.act.id, libre:T.navLibre(p.f,p.x,p.z)}; }
          P.test={x:0,y:0}; pas(60);
          // sa vie attend pendant qu on la dirige, reprend quand on lui rend la main, et d elle-même après une minute sans commande
          window.__nogest=0; T.VIE.on=true; T.VIE.attente=0.1; pas(900); out.pendant=T.VIE.act&&T.VIE.act.id; T.piloteSortir(); out.sortie=T.PILOTE.on; try{ T.vpReinitialiser(); T.SOI.vars.intention.v=0; }catch(_){ } T.VIE.attente=0.1; let u=0; while(!T.VIE.act && u++<7200) pas(1); out.reprise=T.VIE.act&&T.VIE.act.id; out.vpdiag={phase:T.VP.phase, mode:T.VP.mode, on:T.VP.on, regul:T.SOI.regul.etat+':'+T.SOI.regul.raison, dec:(T.VP.decisions||[]).slice(-6).map(x=>x.type+':'+x.detail), top:T.vpScores().slice(0,3).map(x=>x.id+' '+x.s+' '+(x.exclue||'')), fatigue:(T.effortEtat&&T.effortEtat().fatigue), blessure:(typeof T.doulBlessure==='function'?T.doulBlessure():null), vie:[T.VIE.on,T.VIE.phase,T.VIE.attente], libre:{gst:(T.gstRef()&&T.gstRef().name)||null, gstT:T.gstRef()&&T.gstRef().t, gstDur:T.gstRef()&&T.gstRef().dur, pose:T.poseRef(), nogest:window.__nogest, act:T.VIE.act&&T.VIE.act.id, glisse:T.VIE.glisse, pilote:T.PILOTE.on, libre:T.vpLibre?T.vpLibre():'?'}};   // isolation : 40 tests ont chargé sa vie privée ; en page neuve la reprise prend 4,9 s (vérifié)
          T.vieFin(true); pas(60); T.piloteEntrer(); pas(30); window.__dt=1/6; for(let i=0;i<59*6;i++){ window.__vt+=1000/6; T.animateFrame(); } out.a59=T.PILOTE.on; for(let i=0;i<3*6;i++){ window.__vt+=1000/6; T.animateFrame(); } window.__dt=1/60; out.a62=T.PILOTE.on;
          T.VIE.on=false; if(T.VIE.act) T.vieFin(true); window.__nogest=1; pas(60);
          // interface : bouton, joystick (glisser), courir, clavier (ZQSD = codes physiques WASD), rien quand on écrit, Échap
          window.__joy=1; T.piloteTick(0.3); const bt=document.getElementById('btn-pilote'), J=document.getElementById('pilote-joy'), R=document.getElementById('pilote-run'); out.ui={bouton:!!bt&&!bt.hidden};
          bt.click(); T.piloteTick(0.3); out.ui.on=T.PILOTE.on; out.ui.joy=!J.hidden; out.ui.run=!R.hidden;
          const rc=J.getBoundingClientRect(), cx=rc.left+rc.width/2, cy=rc.top+rc.height/2, pe=(t,x,y)=>J.dispatchEvent(new PointerEvent(t,{pointerId:7,clientX:x,clientY:y,bubbles:true}));
          pe('pointerdown',cx,cy); pe('pointermove',cx+10,cy-60); out.ui.joyXY=[+P.joy.x.toFixed(2),+P.joy.y.toFixed(2)]; pe('pointerup',cx+10,cy-60); out.ui.joyLache=[P.joy.x,P.joy.y];
          R.dispatchEvent(new PointerEvent('pointerdown',{pointerId:8,bubbles:true})); out.ui.court=P.court; R.dispatchEvent(new PointerEvent('pointerdown',{pointerId:8,bubbles:true}));
          const kd=(c,el)=>(el||window).dispatchEvent(new KeyboardEvent('keydown',{code:c,bubbles:true,cancelable:true})), ku=(c)=>window.dispatchEvent(new KeyboardEvent('keyup',{code:c,bubbles:true}));
          kd('KeyW'); kd('ShiftLeft'); kd('KeyA'); out.ui.clavier=Object.assign({},P.cle); ku('KeyW'); ku('ShiftLeft'); ku('KeyA');
          kd('KeyD', document.getElementById('chat-input')); out.ui.ecrit=!!P.cle.d; kd('Escape'); out.ui.echap=T.PILOTE.on;
          performance.now=pn; window.__dt=0; window.__joy=0; return JSON.stringify(out); })()"""))
        ok('la diriger (🎮) : direction relative à la caméra (< 5°), marche 1,45 m/s et course 3,4 m/s, pieds qui ne glissent presque plus (< 0,25 m/s, contre 0,6 avant), arrêt en douceur, pas de côté sans tourner la caméra, caméra qui revient derrière elle',
           u.get('pret') and u.get('entre') and u['marche']['angle']<5 and 1.40<=u['marche']['v']<=1.50 and max(u['marche']['glisse'])<0.25 and 3.3<=u['course']['v']<=3.5 and u['course']['clip']=='course'
           and u['arret']['d']<0.8 and not u['arret']['g'] and u['cote']['angle']<8 and u['cote']['cam']<0.01 and u['camera']['tourne']>0.3 and u['camera']['ecart']<0.9, u)
        ok('la diriger : escalier monté et descendu (bonne hauteur), fini seul si on lâche sur les marches ; jamais dans un mur ou un meuble ni à marcher sur place (40 directions au hasard) ; elle se relève du canapé avant d obéir',
           u['monte']['etage']==1 and abs(u['monte']['h']-u['hEt'])<1e-3 and not u['monte']['esc'] and u['descend']=={'etage':0,'h':0,'esc':False} and u['lachee']['etage']==1 and abs(u['lachee']['h']-u['hEt'])<1e-3 and not u['lachee']['esc'] and u['hors']==0
           and u['errance']=={'dans':0,'surPlace':0} and u['canape'] and u['assise']=='sit' and u['releve']['s']<3 and u['releve']['pose']=='front' and u['releve']['act'] is None and u['releve']['libre'], u)
        ok('la diriger : sa vie autonome attend, reprend quand on lui rend la main (et seule après une minute sans commande) ; bouton, joystick, courir, ZQSD/flèches + Maj, rien pendant qu on écrit, Échap',
           u['pendant'] is None and u['sortie'] is False and u['reprise'] is not None and u['a59'] is True and u['a62'] is False
           and u['ui']=={'bouton':True,'on':True,'joy':True,'run':True,'joyXY':u['ui'].get('joyXY'),'joyLache':[0,0],'court':True,'clavier':{'h':True,'court':True,'g':True},'ecrit':False,'echap':False}
           and abs(u['ui']['joyXY'][0]-0.16)<0.01 and u['ui']['joyXY'][1]>0.98, u)
        # 24 sa carte : vue de dessus par étage, mini-carte seulement quand on la dirige, grande carte (mini-carte ou « montre la carte »), zoom,
        #    toucher un lieu = elle y va (et on lui rend la main), toucher un point libre = elle y marche, hors du monde = refusé, Échap ferme la carte sans lâcher le pilote
        c=json.loads(await p2.evaluate("""(()=>{ const pn=performance.now.bind(performance); window.__vt=pn(); performance.now=()=>window.__vt; window.__freeze=0; window.__dt=1/60; window.__nogest=1;
          const T=__T, out={}; const pas=(n)=>{ for(let i=0;i<n;i++){ window.__vt+=1000/60; T.animateFrame(); } }; const kd=(c)=>window.dispatchEvent(new KeyboardEvent('keydown',{code:c,bubbles:true,cancelable:true}));
          if(T.VIE.act) T.vieFin(true); T.piloteSortir(); T.PILOTE.esc=null; pas(60); T.NAV.etage=0; T.MONDE.base.y=0; T.navDeplace(-1.5,1.8); pas(20);
          out.capture=T.carteCapture(); out.img=[T.CARTE.img[0]&&T.CARTE.img[0].width, T.CARTE.img[1]&&T.CARTE.img[1].width];
          T.carteTick(0.3); const mini=document.getElementById('carte-mini'); out.horsPilote={mini:!mini.hidden, bouton:!!document.getElementById('btn-carte')};
          T.piloteEntrer(); T.carteTick(0.3); out.pilote=!mini.hidden; T.carteMini();
          mini.click(); out.ouverte=T.CARTE.ouverte && !document.getElementById('carte').hidden; kd('Escape'); out.echap={carte:T.CARTE.ouverte, pilote:T.PILOTE.on};
          T.carteOuvrir(); const cv=document.getElementById('carte-cv'), W=cv.clientWidth||360, H=cv.clientHeight||600, s0=T.CARTE.vue.s, r=cv.getBoundingClientRect();
          cv.dispatchEvent(new WheelEvent('wheel',{deltaY:-200, clientX:r.left+W/2, clientY:r.top+H/2, bubbles:true, cancelable:true})); out.zoom=T.CARTE.vue.s>s0;
          T.CARTE.vue={x:-1.0,z:-35.6,s:20}; T.CARTE.etage=0; out.barOk=T.carteToucher(W/2+2, H/2-3); pas(5);
          out.bar={act:T.VIE.act&&T.VIE.act.id, pilote:T.PILOTE.on, dest:!!T.CARTE.dest, fermee:!T.CARTE.ouverte, marche:!!(T.gstRef()&&T.gstRef().nav)}; pas(60); T.carteMini(); out.trajet=!!T.NAV.cible;
          T.vieFin(true); pas(60); T.carteOuvrir(); T.CARTE.vue={x:0,z:-28,s:20}; T.CARTE.etage=0; out.pointOk=T.carteToucher(W/2, H/2); pas(5); out.point={marche:!!(T.gstRef()&&T.gstRef().nav), dest:T.CARTE.dest&&[+T.CARTE.dest.x.toFixed(1),+T.CARTE.dest.z.toFixed(1)]};
          T.navStop(); pas(80); T.carteOuvrir(); T.CARTE.vue={x:200,z:200,s:20}; out.dehors=T.carteToucher(W/2,H/2); T.carteFermer();
          T.CARTE.dest={x:0,z:0,f:0,vu:true}; T.carteTick(0.1); out.efface=T.CARTE.dest===null; T.carteTick(0.3); out.apres=!mini.hidden;
          out.chat={}; for(const m of ['montre-moi la carte','La carte','ouvre ta map','paye avec ta carte bancaire','tu as aimé la carte du restaurant ?']){ T.carteFermer(); T.volonteOrdre(m); out.chat[m]=T.CARTE.ouverte; } T.carteFermer();
          T.volonteOrdre('je te dirige'); out.dirige=T.PILOTE.on; T.volonteOrdre('je te rends la main'); out.rend=T.PILOTE.on; out.canape=(T.volonteOrdre('va te détendre sur le canapé') && T.VIE.act && T.VIE.act.id)||null; T.vieFin(true); pas(60);
          performance.now=pn; window.__dt=0; return JSON.stringify(out); })()"""))
        ok('carte : vue de dessus des deux étages, mini-carte seulement quand on la dirige (pas de bouton de plus), grande carte par la mini-carte ou en le demandant, zoom ; Échap ferme la carte sans lâcher le pilote',
           c['capture'] and c['img']==[1024,1024] and c['horsPilote']=={'mini':False,'bouton':False} and c['pilote'] and c['ouverte'] and c['echap']=={'carte':False,'pilote':True} and c['zoom']
           and c['chat']=={'montre-moi la carte':True,'La carte':True,'ouvre ta map':True,'paye avec ta carte bancaire':False,'tu as aimé la carte du restaurant ?':False}, c)
        ok('carte : toucher le bar → elle y va seule (on lui rend la main), trajet affiché ; un point libre → elle y marche ; hors du monde → refusé ; « je te dirige » / « je te rends la main » compris ; « va au canapé » intact',
           c['barOk'] and c['bar']=={'act':'bar','pilote':False,'dest':True,'fermee':True,'marche':True} and c['trajet'] and c['pointOk'] and c['point']['marche'] and c['point']['dest']==[0,-28]
           and c['dehors'] is False and c['efface'] and c['apres'] is False and c['dirige'] is True and c['rend'] is False and c['canape']=='canape', c)
        ok('aucune erreur JS (page sans dessin)', not p2.errs, p2.errs); await ctx2.close(); await br.close()
subprocess.run([sys.executable,os.path.join(ROOT,'build.py'),'--test'],check=True,stdout=subprocess.DEVNULL)
srv=http.server.ThreadingHTTPServer(('localhost',PORT),functools.partial(type('Q',(http.server.SimpleHTTPRequestHandler,),{'log_message':lambda *a:None}),directory=ROOT))
threading.Thread(target=srv.serve_forever,daemon=True).start()
asyncio.run(main()); srv.shutdown(); os.remove(os.path.join(ROOT,'_test.html'))
print(f'\n{sum(R)}/{len(R)} tests réussis'); sys.exit(0 if all(R) else 1)
