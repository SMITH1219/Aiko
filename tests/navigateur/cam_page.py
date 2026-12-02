# Test navigateur (Playwright). Usage : python3 build.py --test ; copier _test.html et les fichiers du site dans un dossier ; python3 tests/navigateur/cam_page.py DOSSIER PORT
import asyncio, http.server, threading, functools, json, time, sys
from playwright.async_api import async_playwright
PORT=8791
srv=http.server.ThreadingHTTPServer(('127.0.0.1',PORT),functools.partial(http.server.SimpleHTTPRequestHandler,directory='/tmp/troot')); srv.RequestHandlerClass.log_message=lambda *a,**k:None
threading.Thread(target=srv.serve_forever,daemon=True).start()
R=[]; T0=time.time(); MES={}
def ok(n,c,i=''): R.append(bool(c)); print(('✓' if c else '✗'),n,'|',i,'[%ds]'%(time.time()-T0),flush=True)
HELP="""
window.__H = {
  snap(){ const T=__T; for(const n of ['yaw','pitch','dist','px','py']) T.CAMS[n]=T.CAM[n]; },
  frames(n){ return new Promise(r=>{ let k=0; const f=()=>{ if(++k>=n) r(); else requestAnimationFrame(f) }; requestAnimationFrame(f) }) },
  px(P){ const T=__T, c=T.camRef(), r=T.stage.getBoundingClientRect(); const v=P.clone().project(c); return [r.left+(v.x+1)/2*r.width, r.top+(1-v.y)/2*r.height] },
  hit(x,y){ const T=__T, THREE=T.THREE, c=T.camRef(), r=T.stage.getBoundingClientRect(); T.SURF.dirty=true; T.surfUpdate(); const rc=new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2((x-r.left)/r.width*2-1, -((y-r.top)/r.height*2-1)), c); const h=T.SURF.bvh.raycastFirst(rc.ray, THREE.DoubleSide); return h?h.point.clone():null },
  pe(type,x,y,o){ const T=__T; T.stage.dispatchEvent(new PointerEvent(type,Object.assign({pointerId:1,clientX:x,clientY:y,bubbles:true,cancelable:true,buttons:type==='pointerup'?0:1,pointerType:'touch',isPrimary:true},o||{}))) },
  ctr(){ const r=__T.stage.getBoundingClientRect(); return [r.left+r.width/2, r.top+r.height/2] },
};
"""
async def main():
    async with async_playwright() as pw:
        br=await pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg=await br.new_page(viewport={'width':420,'height':640}); pg.set_default_timeout(600000); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
        await pg.add_init_script("try{if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear()};localStorage.setItem('aiko.vie','0');localStorage.setItem('aiko.peau4k','0')}catch(_){}")
        await pg.goto('http://127.0.0.1:%d/_test.html'%PORT)
        for _ in range(150):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("!!(window.__T&&window.__T.vrmRef()&&__T.SURF.ok)"): break
        await pg.wait_for_timeout(3000)
        await pg.evaluate(HELP)
        # 7 caméra auto : par défaut, elle ne bouge pas toute seule quand Aiko parle
        au=await pg.evaluate("""async()=>{ const T=__T, H=__H; T.AUTOCAM.hold=false; T.AUTOCAM.lastUser=0; T.AUTOCAM.saved=null; await H.frames(3); const a={yaw:T.CAM.yaw,dist:T.CAM.dist,py:T.CAM.py}; T.mouthSet(true); await H.frames(12); const b={yaw:T.CAM.yaw,dist:T.CAM.dist,py:T.CAM.py}; T.mouthSet(false);
          return {on:T.AUTOCAM.on, bouge:Math.abs(a.yaw-b.yaw)+Math.abs(a.dist-b.dist)+Math.abs(a.py-b.py)} }""")
        MES['auto']=au; ok('caméra auto : coupée par défaut, rien ne bouge quand elle parle', (not au['on']) and au['bouge']<1e-9, json.dumps(au))
        await pg.evaluate("()=>{ window.__noautocam=1; window.__nogest=1; const T=__T; T.AUTOCAM.hold=true; T.CAM.yaw=0; T.CAM.pitch=0.05; T.CAM.dist=2.2; T.CAM.px=0; T.CAM.py=0; __H.snap() }")
        await pg.evaluate("()=>__H.frames(4)")
        # 1 rotation : l'image suit le doigt sans retard
        r1=await pg.evaluate("""()=>{ const T=__T, H=__H, [cx,cy]=H.ctr(); H.snap(); const y0=T.CAMS.yaw; H.pe('pointerdown',cx,cy); H.pe('pointermove',cx+80,cy); const r={voulu:+(T.CAM.yaw-y0).toFixed(4), affiche:+(T.CAMS.yaw-y0).toFixed(4)}; H.pe('pointerup',cx+80,cy); return r }""")
        MES['rotation']=r1; ok('rotation : l’image suit le doigt à l’instant (pas de retard)', abs(r1['affiche']-r1['voulu'])<1e-6 and abs(r1['voulu'])>0.3, json.dumps(r1))
        # 2 élan : un glissé rapide continue après le lâcher puis s’arrête en douceur
        r2=await pg.evaluate("""async()=>{ const T=__T, H=__H, [cx,cy]=H.ctr(); await H.frames(3); const P=PointerEvent.prototype; const d=Object.getOwnPropertyDescriptor(Event.prototype,'timeStamp'); Object.defineProperty(P,'timeStamp',{configurable:true,get(){ return window.__ts }});
          let ts=1e6; window.__ts=ts; H.pe('pointerdown',cx,cy); for(let i=1;i<=6;i++){ window.__ts=ts+=16; H.pe('pointermove',cx+i*25,cy) } window.__ts=ts+=10; H.pe('pointerup',cx+150,cy); delete P.timeStamp;
          const y0=T.CAM.yaw; await new Promise(r=>setTimeout(r,400)); const y1=T.CAM.yaw; for(let i=0;i<60&&T.CAMV.on;i++) await new Promise(r=>setTimeout(r,250)); const y2=T.CAM.yaw; await new Promise(r=>setTimeout(r,500)); const y3=T.CAM.yaw;
          return {vitesse_rad_s:+T.CAMV.yaw.toFixed(3), apres_400ms:+(y1-y0).toFixed(3), total:+(y2-y0).toFixed(3), arrete:Math.abs(y3-y2)<1e-4} }""")
        MES['elan']=r2; ok('élan : la rotation continue après un lancer (0,3 à 2,5 rad), puis s’arrête', 0.3<abs(r2['total'])<2.5 and r2['arrete'], json.dumps(r2))
        r2b=await pg.evaluate("""async()=>{ const T=__T, H=__H, [cx,cy]=H.ctr(); await H.frames(3); const P=PointerEvent.prototype; Object.defineProperty(P,'timeStamp',{configurable:true,get(){ return window.__ts }});
          let ts=2e6; window.__ts=ts; H.pe('pointerdown',cx,cy); window.__ts=ts+=16; H.pe('pointermove',cx+60,cy); window.__ts=ts+=250; H.pe('pointerup',cx+60,cy); delete P.timeStamp; const y0=T.CAM.yaw; await new Promise(r=>setTimeout(r,500)); return {derive:+(T.CAM.yaw-y0).toFixed(4)} }""")
        ok('élan : doigt arrêté avant de lâcher = aucune dérive', abs(r2b['derive'])<1e-4, json.dumps(r2b))
        # 3 déplacement (pan) : le point de peau saisi reste sous le doigt
        await pg.evaluate("()=>{ const T=__T; T.CAM.yaw=0.3; T.CAM.pitch=0.25; T.CAM.dist=1.4; T.CAM.px=0; T.CAM.py=0.15; __H.snap() }"); await pg.evaluate("()=>__H.frames(4)")
        r3=await pg.evaluate("""async()=>{ const T=__T, H=__H, [cx,cy]=H.ctr(); const x0=cx+20, y0=cy+30, Q=H.hit(x0,y0); if(!Q) return {err:'pas de peau sous le doigt'}; H.pe('pointerdown',x0,y0,{shiftKey:true,pointerType:'mouse'}); H.pe('pointermove',x0+70,y0-50,{shiftKey:true,pointerType:'mouse'}); H.pe('pointerup',x0+70,y0-50,{pointerType:'mouse'}); H.snap(); await H.frames(3); const p=H.px(Q); return {ecart_px:+Math.hypot(p[0]-(x0+70),p[1]-(y0-50)).toFixed(1), doigt:[x0+70,y0-50], point:[+p[0].toFixed(1),+p[1].toFixed(1)]} }""")
        MES['pan']=r3; ok('déplacement : le point de peau saisi reste sous le doigt (≤ 6 px sur 86 px)', r3.get('ecart_px',99)<=6, json.dumps(r3))
        # 4 zoom vers le curseur : le point visé ne glisse pas
        await pg.evaluate("()=>{ const T=__T; T.CAM.yaw=-0.2; T.CAM.pitch=0.1; T.CAM.dist=2.0; T.CAM.px=0; T.CAM.py=0.1; __H.snap() }"); await pg.evaluate("()=>__H.frames(4)")
        r4=await pg.evaluate("""async()=>{ const T=__T, H=__H, [cx,cy]=H.ctr(); let x=0,y=0,Q=null; for(const [ox,oy] of [[60,-70],[40,-40],[30,0],[0,-60],[0,0],[-30,20]]){ x=cx+ox; y=cy+oy; Q=H.hit(x,y); if(Q) break } if(!Q) return {err:'pas de peau'}; const d0=T.CAM.dist; for(let i=0;i<3;i++) T.stage.dispatchEvent(new WheelEvent('wheel',{deltaY:-150,clientX:x,clientY:y,bubbles:true,cancelable:true})); H.snap(); await H.frames(3); const p=H.px(Q); return {d0:+d0.toFixed(2), d1:+T.CAM.dist.toFixed(2), glisse_px:+Math.hypot(p[0]-x,p[1]-y).toFixed(1)} }""")
        MES['zoom']=r4; ok('zoom vers le curseur : le point visé ne glisse pas (≤ 5 px)', r4.get('glisse_px',99)<=5 and r4['d1']<r4['d0']*0.75, json.dumps(r4))
        # 8 molette : même zoom quelle que soit l’unité (pixels / lignes) ; pincement du pavé tactile (Ctrl) pris en compte
        r8=await pg.evaluate("""async()=>{ const T=__T, H=__H, [cx,cy]=H.ctr(); const w=(o)=>{ T.CAM.dist=2; T.CAM.px=0; T.CAM.py=0; T.stage.dispatchEvent(new WheelEvent('wheel',Object.assign({clientX:cx,clientY:cy,bubbles:true,cancelable:true},o))); return T.CAM.dist/2 };
          return {pixels:+w({deltaY:48,deltaMode:0}).toFixed(3), lignes:+w({deltaY:3,deltaMode:1}).toFixed(3), pincement:+w({deltaY:-10,ctrlKey:true}).toFixed(3), gros_saut:+w({deltaY:-2000}).toFixed(3)} }""")
        MES['molette']=r8; ok('molette : lignes = pixels (±3 %), pincement du pavé tactile zoome, pas de saut énorme', abs(r8['lignes']/r8['pixels']-1)<0.03 and r8['pincement']<0.97 and r8['gros_saut']>0.45, json.dumps(r8))
        # 5 sol : la caméra ne passe jamais dessous
        r5=await pg.evaluate("""async()=>{ const T=__T, H=__H, out=[]; window.__noCamMur=1; for(const [p,d] of [[-1.2,2.4],[-1.25,4],[-0.9,1.2],[-1.25,0.8]]){ T.CAM.yaw=0.4; T.CAM.pitch=p; T.CAM.dist=d; T.CAM.px=0; T.CAM.py=0; H.snap(); await H.frames(3); out.push(+T.camRef().position.y.toFixed(3)) } window.__noCamMur=0; return {hauteurs:out} }""")
        MES['sol']=r5; ok('sol : la caméra reste au-dessus du sol (≥ 4 cm) même tirée vers le bas', min(r5['hauteurs'])>=0.04, json.dumps(r5))
        # 6 corps : on ne traverse jamais sa peau (tous les angles, zoom au maximum)
        r6=await pg.evaluate("""async()=>{ const T=__T, H=__H; let dedans=0, n=0, mini=9, proche=9; const o={}; let s=1; const rnd=()=>{ s=(s*16807)%2147483647; return s/2147483647 };
          for(let i=0;i<40;i++){ T.CAM.yaw=rnd()*6.283; T.CAM.pitch=-0.5+rnd()*1.4; T.CAM.dist=0.01; T.CAM.px=(rnd()-0.5)*0.6; T.CAM.py=-0.9+rnd()*1.4; H.snap(); await H.frames(2);
            T.SURF.dirty=true; T.surfUpdate(); const d=T.surfClosest(T.camRef().position.clone(),0,o,2); n++; const sg=window.__surfSigned(T.camRef().position.clone(),0,{},2); if(sg!==null&&sg<0.005) dedans++; if(sg!==null){ mini=Math.min(mini,sg) } if(d!==null) proche=Math.min(proche,Math.abs(d)) }
          return {essais:n, dedans, peau_min_cm:+(mini*100).toFixed(1), plus_proche_cm:+(proche*100).toFixed(1), near_cm:+(T.camRef().near*100).toFixed(1)} }""")
        MES['corps']=r6; ok('corps : la caméra ne traverse jamais sa peau (40 angles, zoom à fond) et peut approcher à moins de 6 cm', r6['dedans']==0 and r6['plus_proche_cm']<6, json.dumps(r6))
        # 9 double-tap : seulement deux vrais tapotements
        r9=await pg.evaluate("""async()=>{ const T=__T, H=__H, [cx,cy]=H.ctr(); window.__noautocam=1; const f0=T.CAM.frame; H.pe('pointerdown',cx,cy); H.pe('pointermove',cx+120,cy); H.pe('pointerup',cx+120,cy); await new Promise(r=>setTimeout(r,60)); H.pe('pointerdown',cx,cy); H.pe('pointerup',cx,cy); const f1=T.CAM.frame;
          await new Promise(r=>setTimeout(r,500)); H.pe('pointerdown',cx,cy); H.pe('pointerup',cx,cy); H.pe('pointerdown',cx,cy); H.pe('pointerup',cx,cy); const f2=T.CAM.frame; return {apres_glisse:f1!==f0, apres_double:f2!==f1} }""")
        MES['tap']=r9; ok('double-tap : un glissé suivi d’un tap ne change pas le cadrage ; deux vrais taps oui', (not r9['apres_glisse']) and r9['apres_double'], json.dumps(r9))
        # 10 pincement à deux doigts : le point entre les doigts reste entre les doigts
        await pg.evaluate("()=>{ const T=__T; T.CAM.yaw=0.2; T.CAM.pitch=0.1; T.CAM.dist=2.0; T.CAM.px=0; T.CAM.py=0.1; __H.snap() }"); await pg.evaluate("()=>__H.frames(4)")
        r10=await pg.evaluate("""async()=>{ const T=__T, H=__H, [cx,cy]=H.ctr(); let mx=0,my=0,Q=null; for(const [ox,oy] of [[-30,-40],[0,-40],[0,0],[30,-20],[-20,20],[0,40]]){ mx=cx+ox; my=cy+oy; Q=H.hit(mx,my); if(Q) break } if(!Q) return {err:'pas de peau'}; const d0=T.CAM.dist;
          H.pe('pointerdown',mx-40,my,{pointerId:1}); H.pe('pointerdown',mx+40,my,{pointerId:2});
          for(let i=1;i<=5;i++){ H.pe('pointermove',mx-40-i*12+i*4,my-i*3,{pointerId:1}); H.pe('pointermove',mx+40+i*12+i*4,my-i*3,{pointerId:2}) }
          const fx=mx+20, fy=my-15; await H.frames(2); const p=H.px(Q); H.pe('pointerup',mx-40,my,{pointerId:1}); H.pe('pointerup',mx+40,my,{pointerId:2});
          return {d0:+d0.toFixed(2), d1:+T.CAM.dist.toFixed(2), ecart_px:+Math.hypot(p[0]-fx,p[1]-fy).toFixed(1)} }""")
        MES['pincement']=r10; ok('pincement : zoom et déplacement à deux doigts, le point saisi reste entre les doigts (≤ 8 px)', r10.get('ecart_px',99)<=8 and r10['d1']<r10['d0'], json.dumps(r10))
        # 11 zoom contre la peau : il s’arrête, l’image ne glisse pas sur le côté
        await pg.evaluate("()=>{ const T=__T; T.CAM.yaw=0; T.CAM.pitch=0.05; T.CAM.dist=0.6; T.CAM.px=0; T.CAM.py=0.25; __H.snap() }"); await pg.evaluate("()=>__H.frames(4)")
        r11=await pg.evaluate("""async()=>{ const T=__T, H=__H, [cx,cy]=H.ctr(); const x=cx+50, y=cy+40; const res=[]; for(let i=0;i<30;i++){ T.stage.dispatchEvent(new WheelEvent('wheel',{deltaY:-120,clientX:x,clientY:y,bubbles:true,cancelable:true})); await H.frames(1); }
          const a={px:T.CAM.px,py:T.CAM.py,d:T.CAMS.dist}; for(let i=0;i<10;i++){ T.stage.dispatchEvent(new WheelEvent('wheel',{deltaY:-120,clientX:x,clientY:y,bubbles:true,cancelable:true})); await H.frames(1); }
          const sg=window.__surfSigned(T.camRef().position.clone(),0,{},2); const back=[]; for(let i=0;i<3;i++){ const d=T.CAMS.dist; T.stage.dispatchEvent(new WheelEvent('wheel',{deltaY:120,clientX:x,clientY:y,bubbles:true,cancelable:true})); H.snap(); await H.frames(1); back.push(+(T.CAMS.dist-d).toFixed(3)) }
          return {peau_cm:+(sg*100).toFixed(1), glisse_cm:+(Math.hypot(T.CAM.px-a.px,T.CAM.py-a.py)*100).toFixed(2), recul_des_le_1er_cran:back[0]>0.005, back} }""")
        MES['contre_peau']=r11; ok('zoom contre la peau : s’arrête à 3-4 cm, ne glisse presque plus (< 1,5 cm sur 10 crans), recule dès le premier cran', 2.5<=r11['peau_cm']<=4.5 and r11['glisse_cm']<1.5 and r11['recul_des_le_1er_cran'], json.dumps(r11))
        # 12 coût : la mise à jour de la caméra reste légère, même collée à elle
        r12=await pg.evaluate("""async()=>{ const T=__T; window.__noCamMur=1; const m=(n)=>{ const t0=performance.now(); for(let i=0;i<n;i++){ T.SURF.dirty=true; T.updateCamera() } return (performance.now()-t0)/n };
          T.CAM.dist=0.5; T.CAM.py=0.25; __H.snap(); await __H.frames(2); const pres=m(30); T.CAM.dist=3; __H.snap(); await __H.frames(2); const loin=m(30); window.__noCamCorps=1; const sans=m(30); window.__noCamCorps=0; window.__noCamMur=0; T.CAM.dist=0.5; __H.snap(); await __H.frames(2); T.SURF.dirty=true; const t0=performance.now(); for(let i=0;i<30;i++){ T.SURF.dirty=true; T.surfUpdate() } const surf=(performance.now()-t0)/30; return {surf_ms:+surf.toFixed(2), sans_corps_ms:+sans.toFixed(3), pres_ms:+pres.toFixed(2), loin_ms:+loin.toFixed(3)} }""")
        MES['cout']=r12; ok('coût : caméra loin < 0,3 ms ; collée à elle (corps de collision compris) < 6 ms', r12['loin_ms']<0.3 and r12['pres_ms']<6, json.dumps(r12))
        ok('aucune erreur', not errs, json.dumps(errs[:3]))
        await br.close()
    print('RESULTAT %d/%d'%(sum(R),len(R))); print('MESURES', json.dumps(MES, ensure_ascii=False))
asyncio.run(main())
