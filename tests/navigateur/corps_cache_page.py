# Test navigateur (Playwright) : cache du corps calculé (04b). Trois chargements dans le même navigateur :
# A sans cache, B cache vide (calcule + mémorise), C cache plein (rejoue). L'empreinte COMPLÈTE doit être identique au bit près.
# Usage : python3 build.py --test ; python3 tests/navigateur/corps_cache_page.py DOSSIER [PORT]
import asyncio, http.server, threading, functools, json, time, sys
from playwright.async_api import async_playwright
ROOT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/troot'
PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 8863
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)); srv.RequestHandlerClass.log_message = lambda *a, **k: None
threading.Thread(target=srv.serve_forever, daemon=True).start()
R = []; T0 = time.time()
def ok(n, c, i=''): R.append(bool(c)); print(('✓' if c else '✗'), n, '|', str(i)[:700], '[%ds]' % (time.time() - T0), flush=True)
EMPREINTE = """()=>{ const T=__T, v=T.vrmRef(); let a=0x811c9dc5,b=0x1234567; const mot=x=>{a=Math.imul(a^x,16777619)>>>0;b=Math.imul(b^x,2246822519)>>>0};
  const txt=s=>{s=String(s);for(let i=0;i<s.length;i++)mot(s.charCodeAt(i));mot(65535)}; const tab=t=>{mot(t.length);const u=t.BYTES_PER_ELEMENT===4?new Uint32Array(t.buffer,t.byteOffset,t.length):t;for(let i=0;i<u.length;i++)mot(u[i]|0)};
  const parMaillage={}, occ={};
  v.scene.traverse(o=>{ if(!o.isMesh||!o.geometry||!/^(Body|head_|wear_)/.test(o.name)) return; const g=o.geometry; a=0x811c9dc5; b=0x1234567; txt(o.name);   // un hash par maillage, indépendant de l'ordre
    for(const k of Object.keys(g.attributes).sort()){ const x=g.attributes[k]; txt(k); mot(x.itemSize); mot(x.normalized?1:0); if(x.isInterleavedBufferAttribute){ const f=new Float32Array(1), u=new Uint32Array(f.buffer), gs=[x.getX,x.getY,x.getZ,x.getW]; for(let i=0;i<x.count;i++) for(let c=0;c<x.itemSize;c++){ f[0]=gs[c].call(x,i); mot(u[0]) } } else tab(x.array) }
    if(g.index) tab(g.index.array); for(const k of Object.keys(g.morphAttributes).sort()){ txt(k); for(const x of g.morphAttributes[k]) tab(x.array) } mot(g.morphTargetsRelative?1:0);
    for(const x of g.groups){mot(x.start);mot(x.count);mot(x.materialIndex|0)} mot(g.drawRange.start); mot(g.drawRange.count===Infinity?-1:g.drawRange.count); txt(JSON.stringify(o.userData,(k,x)=>typeof x==='object'&&x&&!Array.isArray(x)&&Object.getPrototypeOf(x)!==Object.prototype?'[obj]':x));
    const n=(occ[o.name]=(occ[o.name]||0)+1); parMaillage[o.name+'#'+n]=a.toString(36)+b.toString(36); });
  const cles=Object.keys(parMaillage).sort(); a=0x811c9dc5; b=0x1234567; for(const k of cles){ txt(k); txt(parMaillage[k]) }
  const geo=a.toString(36)+b.toString(36);
  const ob=T._ccGel(T.corpsObjets()); const h=(g)=>{ if(g===null||g===undefined){txt('n');return} if(typeof g!=='object'){txt(typeof g+g);return} if(ArrayBuffer.isView(g)){tab(g);return} if(Array.isArray(g)){mot(g.length);g.forEach(h);return} for(const k of Object.keys(g).sort()){txt(k);h(g[k])} };
  a=0x811c9dc5; b=0x1234567; h(ob); const obj=a.toString(36)+b.toString(36);
  a=0x811c9dc5; b=0x1234567; for(const k of Object.keys(window).filter(k=>k.startsWith('__')&&!k.startsWith('__dbg')&&!['__T','__t','__lt','__freeze','__aq','__camFill','__hemi','__rim','__scene','__key','__fill','__sun','__amb'].includes(k)).sort()){ let s; try{ s=JSON.stringify(window[k],(kk,x)=>ArrayBuffer.isView(x)?Array.from(x):(x&&x.isVector3?x.toArray():x)) }catch(_){ s='[non sérialisable]' } txt(k); txt(s===undefined?'u':s.slice(0,20000)); (window.__dbgW=window.__dbgW||{})[k]=(s===undefined?'u':s).slice(0,160) }
  const win=a.toString(36)+b.toString(36);
  const R=T.rendererRef(), cam=new T.THREE.PerspectiveCamera(30, R.domElement.width/R.domElement.height, 0.05, 50); const vh=v.scene; vh.updateMatrixWorld(true);
  const bx=new T.THREE.Box3(); vh.traverse(o=>{ if(o.isMesh&&/^Body/.test(o.name)){ o.geometry.computeBoundingBox(); bx.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)) } }); const ctr=bx.getCenter(new T.THREE.Vector3());
  const img=(px,py,pz)=>{ cam.position.set(ctr.x+px, ctr.y+py, ctr.z+pz); cam.lookAt(ctr); cam.updateMatrixWorld(); R.render(T.sceneRef?T.sceneRef():vh, cam); const c=document.createElement('canvas'); c.width=R.domElement.width; c.height=R.domElement.height; const x=c.getContext('2d'); x.drawImage(R.domElement,0,0); const d=x.getImageData(0,0,c.width,c.height).data; let h=0x811c9dc5, nz=0; for(let i=0;i<d.length;i+=4){ h=Math.imul(h^(d[i]|(d[i+1]<<8)|(d[i+2]<<16)),16777619)>>>0; if(d[i]+d[i+1]+d[i+2]>30) nz++ } return h.toString(36)+':'+nz };
  const S=T.sceneRef(), cache=[]; const garde=new Set(); vh.traverseAncestors(x=>garde.add(x)); S.traverse(o=>{ if(o===S||garde.has(o)||o.isLight) return; let dans=false; o.traverseAncestors(x=>{ if(x===vh) dans=true }); if(o===vh||dans) return; if(o.visible&&(o.isMesh||o.isGroup||o.isPoints||o.isLine||o.isSprite)){ cache.push(o); o.visible=false } });   // Aiko et les lumières seules (la villa arrive à des moments variables)
  const fond=S.background; S.background=null; const image=[img(0,0.1,2.2), img(0,0.25,-2.2), img(1.6,0,1.2)].join('|'); S.background=fond; for(const o of cache) o.visible=true;
  return {image, dbgW:window.__dbgW, jean:window.__dbgJean, mode:T.CORPS.cache, geo, obj, win, parMaillage, etapes:T.CORPS.etapes, total:T.CORPS.total, mode:T.CORPS.cache, cache:{tEmpreinte:T.CORPS_CACHE.tEmpreinte, tLecture:T.CORPS_CACHE.tLecture, hits:T.CORPS_CACHE.hits, calculs:T.CORPS_CACHE.calculs, ecrits:T.CORPS_CACHE.ecrits, refus:T.CORPS_CACHE.refus, erreurs:T.CORPS_CACHE.erreurs}} }"""
async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await br.new_context(viewport={'width': 400, 'height': 760})
        async def charge(cache, attendre_ecriture=False, extra=''):
            pg = await ctx.new_page(); pg.set_default_timeout(600000); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
            await pg.add_init_script(extra + "window.__freeze=1; try{if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear()};localStorage.setItem('aiko.voice','0');localStorage.setItem('aiko.vie','0');localStorage.setItem('aiko.memsem','0');localStorage.setItem('aiko.corpsCache','%s')}catch(_){}" % ('1' if cache else '0'))
            await pg.goto('http://127.0.0.1:%d/_test.html' % PORT)
            for _ in range(600):
                await pg.wait_for_timeout(300)
                if await pg.evaluate("!!(window.__T&&__T.vrmRef&&__T.vrmRef())"): break
            if attendre_ecriture:
                for _ in range(60):
                    await pg.wait_for_timeout(500)
                    if await pg.evaluate("__T.CORPS_CACHE.ecrits >= 1 || Object.keys(__T.CORPS_CACHE.refus).length > 0"): break
            e = await pg.evaluate(EMPREINTE); e['errs'] = errs
            # calcul fait à chaque image (pas des données) : le plan du milieu du sillon doit suivre le bassin, cache ou pas (w = 99 = figé/désactivé)
            e['plan'] = await pg.evaluate("()=>{ const T=__T; T.renderer.render(T.scene,T.camRef()); const u=window.__LIS.uMid.value; return [+u.w.toFixed(4), !!(T.vrmRef().scene.getObjectByName('Body_corps')||{userData:{}}).userData.__planMid]; }")
            await pg.close(); return e
        ctxA = ctx; ctx = await br.new_context(viewport={'width': 400, 'height': 760}); ctxBC = ctx
        ctx = ctxA; A = await charge(False)
        ctx = ctxBC; await ctx.new_page(); B = await charge(True, True); C = await charge(True); D = await charge(True, False, 'window.__testReglage=2;')   # B, C, D : même navigateur (le cache IndexedDB passe de B à C)
        ok('A sans cache : rien rejoué', A['cache']['hits'] == 0 and A['mode'] == 'sans cache', json.dumps([A['mode'], A['cache']], ensure_ascii=False))
        ok('B cache vide : 6 étapes calculées, chaîne mémorisée (aucun refus)', B['cache']['calculs'] == 6 and B['cache']['hits'] == 0 and B['cache']['ecrits'] == 1 and not B['cache']['refus'], json.dumps([B['mode'], B['cache']], ensure_ascii=False))
        ok('C cache plein : les 6 étapes rejouées, aucun calcul, aucune erreur', C['cache']['hits'] == 6 and C['cache']['calculs'] == 0 and not C['cache']['erreurs'], json.dumps([C['mode'], C['cache']], ensure_ascii=False))
        diff = [k for k in A['parMaillage'] if A['parMaillage'].get(k) != C['parMaillage'].get(k)]; diffAB = [k for k in A['parMaillage'] if A['parMaillage'].get(k) != B['parMaillage'].get(k)]
        ok('GÉOMÉTRIE identique au bit près (tous maillages, attributs, index, formes, groupes, userData) : A = B = C', A['geo'] == B['geo'] == C['geo'], json.dumps({'A': A['geo'], 'B': B['geo'], 'C': C['geo'], 'A_vs_C': diff[:8], 'A_vs_B': diffAB[:8]}, ensure_ascii=False))
        ok('OBJETS DU CORPS identiques (AREO, LIS, MONS, TETON, SEIN_LOD, FESSE_BR, CUISSES, VENTRE) : A = B = C', A['obj'] == B['obj'] == C['obj'], [A['obj'], B['obj'], C['obj']])
        ok('RÉGLAGES window.__* identiques : A = B = C', A['win'] == B['win'] == C['win'], [A['win'], B['win'], C['win']])
        tA = dict(A['etapes']); tC = {k.replace(' (rejeu)', ''): v for k, v in C['etapes']}
        lourds = ['pubis', 'poitrine', 'fesses', 'cuisses', 'ventre', 'sillon']
        sA = sum(tA.get(k, 0) for k in lourds); sC = sum(tC.get(k, 0) for k in lourds)
        ok('temps des 6 étapes lourdes : calcul vs rejeu', sC < sA, json.dumps({'calcul_ms': sA, 'rejeu_ms': sC, 'detail_calcul': {k: tA.get(k) for k in lourds}, 'detail_rejeu': {k: tC.get(k) for k in lourds}, 'prep_totale': [A['total'], C['total']], 'empreinte_ms': C['cache'].get('tEmpreinte'), 'lecture_ms': C['cache'].get('tLecture')}, ensure_ascii=False))
        print('WIN B≠C', {k:(B['dbgW'].get(k),C['dbgW'].get(k)) for k in set(B['dbgW'])|set(C['dbgW']) if B['dbgW'].get(k)!=C['dbgW'].get(k)})
        print('JEAN A', json.dumps(A['jean'])); print('JEAN B', json.dumps(B['jean'])); print('JEAN C', json.dumps(C['jean']))
        print('ℹ image (informatif, pas un critère : textures et lumières arrivent à des moments variables ; B, calculé sans rejeu, s écarte autant que C) :', [A['image'], B['image'], C['image']])
        ok('D : un réglage différent → recalcul (jamais un corps rejoué pour d\'autres réglages)', D['mode'].startswith('calculé') and D['cache']['hits'] == 0, json.dumps([D['mode'], D['cache']], ensure_ascii=False))
        pz = await ctxBC.new_page(); await pz.goto('http://127.0.0.1:%d/manifest.webmanifest' % PORT)
        nb = await pz.evaluate("()=>new Promise(r=>{ const q=indexedDB.open('aiko-corps'); q.onsuccess=()=>{ const c=q.result.transaction('etapes').objectStore('etapes').count(); c.onsuccess=()=>r(c.result) } })")
        ok('ménage : au plus 2 corps mémorisés (B, puis D)', nb == 2, nb)
        ok('plan du milieu du sillon vivant après rejeu (calcul par image réinstallé, contact actif) : A, B, C', all(x['plan'][0] < 9 and x['plan'][1] for x in (A, B, C)), [A['plan'], B['plan'], C['plan']])
        ok('aucune erreur de page', not (A['errs'] or B['errs'] or C['errs'] or D['errs']), [A['errs'], B['errs'], C['errs']])
        print('RESULTAT', sum(R), '/', len(R)); await br.close()
asyncio.run(main())
