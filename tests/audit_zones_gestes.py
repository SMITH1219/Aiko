# toutes les zones × tous les gestes : contact réel, pire traversée de la main qui touche, et ce qu'elle ressent (val du vécu)
import asyncio, sys, json, os
from playwright.async_api import async_playwright
import os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from serve_route import attach
PART = int(os.environ.get('PART','0')); NP = int(os.environ.get('NP','1'))
JS = r"""async ([part,np])=>{ const T=__T, B=T.bonesRef(); window.__norender=1; window.__dt=1/30; window.__noautocam=1; window.__nogest=1; const sleep=(ms)=>new Promise(r=>setTimeout(r,ms)); for(let i=0;i<200&&!T.SURF.ok;i++) await sleep(50);
 const zones=Object.keys(T.ZONES).filter((z,i)=>i%np===part), styles=Object.keys(T.TOUCH_STYLES), out=[];
 for(const z of zones) for(const st of styles){ for(let i=0;i<20;i++) T.animateFrame(); if(!T.touchPlay(z,st)){ out.push([z,st,'impossible']); continue; }
   const def=T.GLIB['touch:'+z+':'+st], hk=def.touchHand==='lr'?'r':def.touchHand; let n=0, cs=[], pire=1, t0=T.SENS.t, imp=def.impactAt;
   while(T.gstRef()&&n<260){ T.animateFrame(); n++; const g=T.gstRef(); if(!g) break; const d=T.dexPire(B,hk); if(d!=null&&d<pire) pire=d; if(g.t>1.5&&g.t<(imp?1.1:3.6)) cs.push(T.CONTACT[hk].c); }
   for(let i=0;i<30;i++) T.animateFrame();
   const mos=T.VECU.moments.filter(m=>m.source==='elle'&&m.fin>=t0); const val=mos.length?mos.reduce((a,m)=>a+m.val,0)/mos.length:null;
   out.push([z, st, cs.length?+(cs.reduce((a,b)=>a+b,0)/cs.length).toFixed(2):(def._claque&&def._claque.contact!=null?+def._claque.contact.toFixed(2):null), +(pire*1000).toFixed(0), val==null?null:+val.toFixed(2), def._claque?+def._claque.v.toFixed(1):null]); }
 return out; }"""
async def main():
  async with async_playwright() as p:
    br=await p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=await br.new_page(viewport={'width':200,'height':200}); await attach(pg); pg.set_default_timeout(3600000)
    await pg.add_init_script("localStorage.clear(); localStorage.setItem('aiko.autocam','0'); localStorage.setItem('aiko.vie','0');")
    await pg.goto('http://localhost:9931/_test.html'); await pg.wait_for_function("window.__T && __T.MONDE.pret && __T.SURF", timeout=400000); await pg.wait_for_timeout(2000)
    for r in await pg.evaluate(JS, [PART, NP]): print(json.dumps(r, ensure_ascii=False), flush=True)
    await br.close()
asyncio.run(main())
