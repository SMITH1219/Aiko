# Test navigateur (Playwright) : selfies cohérents (11c) dans la vraie page. Usage : python3 build.py --test ; python3 tests/navigateur/selfie_page.py DOSSIER [PORT] [SORTIE.jpg]
import asyncio, http.server, threading, functools, json, time, sys, base64
from playwright.async_api import async_playwright
ROOT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/troot'
PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 8859
OUT = sys.argv[3] if len(sys.argv) > 3 else '/tmp/selfie_test.jpg'
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)); srv.RequestHandlerClass.log_message = lambda *a, **k: None
threading.Thread(target=srv.serve_forever, daemon=True).start()
R = []; T0 = time.time()
def ok(n, c, i=''): R.append(bool(c)); print(('✓' if c else '✗'), n, '|', str(i)[:600], '[%ds]' % (time.time() - T0), flush=True)
async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await br.new_context(viewport={'width': 420, 'height': 760}); pg = await ctx.new_page(); pg.set_default_timeout(600000); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        await pg.add_init_script("try{if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear()};localStorage.setItem('aiko.vie','0');localStorage.setItem('aiko.peau4k','0');localStorage.setItem('aiko.memsem','0');localStorage.setItem('aiko.voice','0')}catch(_){}")
        await pg.goto('http://127.0.0.1:%d/_test.html' % PORT)
        for _ in range(180):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("!!(window.__T&&window.__T.vrmRef()&&__T.SELFIE)"): break
        await pg.wait_for_timeout(4000)

        await pg.evaluate("()=>{ const T=__T, w=T.wrRef(); const r=Object.keys(w.items).find(k=>k.startsWith('robe_')); if(r) T.wrWear([r]); }")   # habillée : l'image sert aussi à l'œil humain
        # 1 demande tapée → vraie photo d'elle dans la conversation, avec légende, téléchargeable
        await pg.fill('#chat-input', 'envoie-moi un selfie'); await pg.press('#chat-input', 'Enter')
        for _ in range(30):
            await pg.wait_for_timeout(500)
            if await pg.evaluate("!!document.querySelector('#log img[alt=\"Selfie d\\'Aiko\"]')"): break
        a = await pg.evaluate("""()=>{ const im=document.querySelector('#log img[alt="Selfie d\\'Aiko"]'); const S=__T.SELFIE.dernier||{};
          return {img:!!im, jpeg:!!(im&&im.src.startsWith('data:image/jpeg')), lien:!!(im&&im.parentElement.tagName==='A'&&im.parentElement.download), legende:S.legende, w:S.w, h:S.h, source:S.source} }""")
        ok('« envoie-moi un selfie » : photo JPEG dans la conversation, légende, téléchargeable', a['img'] and a['jpeg'] and a['lien'] and a['legende'], json.dumps(a, ensure_ascii=False))
        ok('format portrait 3:4', a['w'] and abs(a['w'] / a['h'] - 0.75) < 0.02, json.dumps(a))
        url = await pg.evaluate("()=>__T.SELFIE.dernier.url")
        open(OUT, 'wb').write(base64.b64decode(url.split(',', 1)[1]))

        h = await pg.evaluate("""async()=>{ const saves=[]; window.claude={ use: async(n)=> n==='downloads' ? { save: async(o)=>{ saves.push({f:o.filename, n:o.data.length, jpeg:o.data[0]===0xFF&&o.data[1]===0xD8}); return {status:'saved'}; } } : null };
          const a=document.querySelector('#log img[alt="Selfie d\\'Aiko"]').parentElement; a.click(); await new Promise(r=>setTimeout(r,300)); delete window.claude; return saves }""")
        ok('dans claude.ai : clic sur la photo → enregistrement par la capacité « downloads » (vrai JPEG)', len(h) == 1 and h[0]['jpeg'] and h[0]['f'].endswith('.jpg') and h[0]['n'] > 5000, json.dumps(h))
        # 2 cadrage : objectif devant elle, à distance de bras, visage au centre de l'image
        c = await pg.evaluate("""()=>{ const T=__T, C=T.selfieCadrage(); const tete=null;
          const cw=T.rendererRef?T.rendererRef().domElement.width:400, ch=T.rendererRef?T.rendererRef().domElement.height:700;
          const cam=new T.THREE.PerspectiveCamera(T.SELFIE.fov, cw/ch, 0.03, 60); cam.position.copy(C.pos); cam.lookAt(C.vise); cam.updateMatrixWorld();
          const p=C.vise.clone().project(cam); const dir=C.pos.clone().sub(C.vise);
          return {haut:+((C.pos.y-C.visage.y)).toFixed(3), dist:+dir.length().toFixed(3), devant:+(dir.normalize().dot(C.avant)).toFixed(2), ndc:[+p.x.toFixed(2), +p.y.toFixed(2)], source:C.source} }""")
        ok('objectif devant son visage, à hauteur d\'yeux ou au-dessus (pas en contre-plongée), à 30–90 cm', c['devant'] > 0.3 and c['haut'] >= 0 and 0.3 < c['dist'] < 0.9, json.dumps(c))
        ok('visage centré dans le cadre', abs(c['ndc'][0]) < 0.15 and abs(c['ndc'][1]) < 0.15, json.dumps(c))

        # 3 c'est bien ELLE qui remplit l'image : la même prise sans son corps est très différente
        d = await pg.evaluate("""async()=>{ const T=__T, v=T.vrmRef(); const px=async(u)=>{ const i=new Image(); i.src=u; await i.decode(); const c=document.createElement('canvas'); c.width=48; c.height=64; const x=c.getContext('2d'); x.drawImage(i,0,0,48,64); return x.getImageData(0,0,48,64).data; };
          const A=await px(T.SELFIE.dernier.url); v.scene.visible=false; const s=await T.aikoSelfie({silencieux:true, attente:50}); v.scene.visible=true; const B=await px(s.url);
          let n=0, tot=0; for(let y=16;y<48;y++) for(let x=12;x<36;x++){ const k=(y*48+x)*4; tot++; if(Math.abs(A[k]-B[k])+Math.abs(A[k+1]-B[k+1])+Math.abs(A[k+2]-B[k+2])>60) n++; } return +(n/tot).toFixed(2) }""")
        ok('elle remplit le centre de l\'image (≥ 50 % des pixels changent sans elle)', d >= 0.5, d)

        # 4 cohérence : la légende dit la tenue qu'elle porte vraiment
        e = await pg.evaluate("""async()=>{ const T=__T; const r=Object.keys(T.wrRef?T.wrRef().items:{}).find(k=>k.startsWith('robe_')); if(!r) return {r:null};
          T.wrWear([r]); const s=await T.aikoSelfie({silencieux:true, attente:50}); return {r, legende:s.legende} }""")
        ok('la légende nomme la tenue réellement portée', e.get('r') and ('ma robe ' + e['r'].split('_', 1)[1].replace('_', ' ')) in e['legende'], json.dumps(e, ensure_ascii=False))

        # 5 initiative : la balise [selfie] dans sa réponse
        f = await pg.evaluate("()=>{ const r=__T.parseBrain('Regarde ce que je porte ! [selfie]'); return {s:r.selfie, vis:r.vis} }")
        ok('balise [selfie] comprise et retirée du texte', f['s'] is True and '[selfie]' not in f['vis'], json.dumps(f, ensure_ascii=False))
        g = await pg.evaluate("()=>[__T.selfieCommande('fais un selfie'), __T.selfieCommande('montre-moi ta tenue'), __T.selfieCommande('le selfie de ma soeur est flou'), __T.selfieCommande('fais le geste selfie')]")
        ok('commande : « fais un selfie », « montre-moi ta tenue » oui ; parler d\'un selfie ou demander le geste : non', g == [True, True, False, False], g)
        ok('aucune erreur de page', not errs, errs[:5])
        print('RESULTAT', sum(R), '/', len(R)); await br.close()
asyncio.run(main())
