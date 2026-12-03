# Banc « dextérité » (Playwright) : les mains ne traversent jamais son corps (repos, marche, assise, danses, toucher), et chaque objet est vraiment tenu.
# Usage : python3 build.py --test ; python3 tests/navigateur/objets_page.py DOSSIER [PORT]     (DOSSIER contient _test.html et les fichiers du site)
import asyncio, http.server, threading, functools, json, time, sys
from playwright.async_api import async_playwright
ROOT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/troot'; PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 8817
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)); srv.RequestHandlerClass.log_message = lambda *a, **k: None
threading.Thread(target=srv.serve_forever, daemon=True).start()
R = []; T0 = time.time()
def ok(n, c, i=''): R.append(bool(c)); print(('✓' if c else '✗'), n, '|', i, '[%ds]' % (time.time() - T0), flush=True)
PREP = """()=>{ const pn=performance.now.bind(performance); window.__vt=pn(); performance.now=()=>window.__vt; window.__dt=1/60; window.__noautocam=1; window.__norender=1; window.__nogest=1;
  window.pas=(n)=>{ for(let i=0;i<n;i++){ window.__vt+=1000/60; __T.animateFrame(); } };
  // pire pénétration (mm, négatif = dedans) d'une main sur N images, mesurée sur la main AFFICHÉE (paume, poignet, 5 doigts)
  window.__pire=(n, filtre)=>{ const T=__T, B=T.bonesRef(); let w={l:1,r:1}, img={l:0,r:0}; for(let i=0;i<n;i++){ pas(1); if(filtre&&!filtre(i)) continue; for(const hk of ['l','r']){ const d=T.dexPire(B,hk); if(d!=null&&d<w[hk]){ w[hk]=d; img[hk]=i; } } } return {l:+(w.l*1000).toFixed(1), r:+(w.r*1000).toFixed(1), img}; };
  pas(30); }"""
async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await br.new_context(viewport={'width': 300, 'height': 300}); pg = await ctx.new_page(); pg.set_default_timeout(900000); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        await pg.add_init_script("try{localStorage.clear();localStorage.setItem('aiko.vie','0');localStorage.setItem('aiko.peau4k','0');localStorage.setItem('aiko.autocam','0')}catch(_){}")
        await pg.goto('http://127.0.0.1:%d/_test.html' % PORT)
        pret = False
        for _ in range(600):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("!!(window.__T&&__T.MONDE&&__T.MONDE.pret&&__T.SURF&&__T.SURF.ok)"): pret = True; break
        if not pret: print('✗ page non prête après 600 s', errs[:3]); print('\n0/1 réussis'); await br.close(); return
        await pg.wait_for_timeout(2000); await pg.evaluate(PREP)
        LIM = -2.0   # mm : au-delà de 2 mm dans la peau, c'est une traversée visible
        # 1 repos, debout
        r = await pg.evaluate("()=>__pire(240)")
        ok('repos debout : aucune main dans le corps (pire ≥ −2 mm)', r['l'] > LIM and r['r'] > LIM, json.dumps(r))
        # 2 marche
        r = await pg.evaluate("()=>{ const T=__T; try{ T.navDeplace(0, 2.5); }catch(_){} const w=__pire(300); try{ T.navStop(); }catch(_){} pas(60); return w; }")
        ok('marche : aucune main dans le corps', r['l'] > LIM and r['r'] > LIM, json.dumps(r))
        # 3 assise puis allongée puis debout
        r = await pg.evaluate("()=>{ const T=__T, out={}; for(const p of ['assise','allongee','debout']){ try{ T.setPose(p==='assise'?'sit':p==='allongee'?'bed':'front'); }catch(e){ out[p]='ERR '+e.message; continue; } out[p]=__pire(240); } return out; }")
        ok('assise / allongée / debout : aucune main dans le corps', all(isinstance(v, dict) and v['l'] > LIM and v['r'] > LIM for v in r.values()), json.dumps(r))
        # 4 danses et gestes libres (clips) : échantillon
        r = await pg.evaluate("""()=>{ const T=__T, out={}; const noms=Object.keys(T.GLIB).filter(k=>!k.startsWith('touch:')&&!T.GLIB[k].prop&&!T.GLIB[k].touch).slice(0,18);
          for(const n of noms){ if(!T.playGesture(n)) { out[n]='pas joué'; continue; } out[n]=__pire(360, ()=>!!T.gstRef()); } return out; }""")
        mauvais = {k: v for k, v in r.items() if isinstance(v, dict) and (v['l'] < LIM or v['r'] < LIM)}
        ok('gestes libres (%d) : aucune main dans le corps' % len(r), not mauvais, json.dumps(mauvais)[:600])
        # 5 toucher : caresse, claque, saisir sur quelques zones — la main se pose, ne traverse pas
        r = await pg.evaluate("""()=>{ const T=__T, out={}; for(const c of ['cuisse:caresse','joue:claque','bras:saisir','fesse:fessee','ventre:pose','poitrine:malaxer']){ const [z,st]=c.split(':'); if(!T.touchPlay(z,st)){ out[c]='pas joué'; continue; } out[c]=__pire(360, ()=>!!T.gstRef()); } return out; }""")
        mauvais = {k: v for k, v in r.items() if not isinstance(v, dict) or v['l'] < -4 or v['r'] < -4}
        ok('toucher de soi : la main se pose (pire ≥ −4 mm, la chair cède sous les doigts)', not mauvais, json.dumps(r)[:700])
        # 6 objets : chaque objet tenu a une forme réelle, les doigts sont au contact (pulpe à ≤ 6 mm) sans la traverser, et la main ne traverse pas le corps
        r = await pg.evaluate("""()=>{ const T=__T, B=T.bonesRef(), out={}; const V=T.THREE.Vector3;
          for(const g of ['boire','cafe','eau','telephone','lire','fleur','ecrire','maquillage','glace','pomme']){ const def=T.GLIB[g]; if(!def||!def.prop){ out[g]='pas de geste'; continue; }
            if(!T.playGesture(g)){ out[g]='pas joué'; continue; } const hk=def.prop.h||'r', set=B.hand[hk], hand=hk==='l'?B.lHand:B.rHand; let best={}, corps=1, n=0, tenu=0;
            while(T.gstRef()&&n<520){ pas(1); n++; const gg=T.gstRef(); if(!gg) break; const S=T.PROPS_ST; if(!S.held||!S.mesh||!T.PROP_SDF[S.name]) continue; tenu++;
              const d=T.dexPire(B,hk); if(d!=null&&d<corps) corps=d;
              S.mesh.updateMatrixWorld(true); const inv=S.mesh.matrixWorld.clone().invert(), f=T.PROP_SDF[S.name], F=new V(), N=new V(); T.rawPalmFrame(B,hk,F,N); const pts=[0,1,2,3].map(()=>({p:new V(),r:0}));
              for(const fg of ['Thumb','Index','Middle','Ring','Little']){ if(!set[fg]) continue; const k=T.fingerPoints(set,fg,hand,N,pts); const pulpe=f(pts[k-1].p.clone().applyMatrix4(inv)); let mn=1; for(let i=0;i<k;i++){ const dd=f(pts[i].p.clone().applyMatrix4(inv))-pts[i].r; if(dd<mn) mn=dd; }
                const b=best[fg]||(best[fg]={pulpe:1,dedans:1}); if(Math.abs(pulpe)<Math.abs(b.pulpe)) b.pulpe=pulpe; if(mn<b.dedans) b.dedans=mn; } }
            const mm=(x)=>+(x*1000).toFixed(1); out[g]={objet:T.PROPS_ST.name, images_tenu:tenu, corps_mm:mm(corps), doigts:Object.fromEntries(Object.entries(best).map(([k,v])=>[k,[mm(v.pulpe),mm(v.dedans)]]))}; }
          return out; }""")
        def bon(v):
            if not isinstance(v, dict) or not v.get('images_tenu'): return False
            d = v['doigts']; contact = sum(1 for k in ('Thumb', 'Index', 'Middle') if k in d and abs(d[k][0]) <= 6)
            dedans = min((x[1] for x in d.values()), default=0)
            return contact >= 2 and dedans > -3 and v['corps_mm'] > -3
        mauvais = {k: v for k, v in r.items() if not bon(v)}
        ok('objets (%d) : forme réelle, pouce + index (+ majeur) au contact (≤ 6 mm), rien ne traverse l’objet ni le corps' % len(r), not mauvais, json.dumps(mauvais)[:900])
        ok('aucune erreur JS', not errs, str(errs[:3]))
        print('\n%d/%d réussis' % (sum(R), len(R))); await br.close()
asyncio.run(main())
