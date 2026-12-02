# Test navigateur (Playwright) : mémoire profonde (étage B1). Usage : python3 build.py --test ; copier _test.html et les fichiers du site dans un dossier ; python3 tests/navigateur/memsem_page.py DOSSIER PORT
# La MÉCANIQUE (indexation, persistance, recherche, fusion, auto-diagnostic, replis) est testée avec un encodeur de contrôle déterministe
# (concepts → dimensions) branché à la place du réseau neuronal. Le CHEMIN RÉEL (Worker + vraie bibliothèque Transformers.js hébergée)
# est exécuté aussi : sans accès à Hugging Face ici, il doit échouer PROPREMENT (aucune erreur de page, repli lexical intact).
import asyncio, http.server, threading, functools, json, time, sys
from playwright.async_api import async_playwright
ROOT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/troot'
PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 8848
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)); srv.RequestHandlerClass.log_message = lambda *a, **k: None
threading.Thread(target=srv.serve_forever, daemon=True).start()
R = []; T0 = time.time()
def ok(n, c, i=''): R.append(bool(c)); print(('✓' if c else '✗'), n, '|', str(i)[:520], '[%ds]' % (time.time() - T0), flush=True)
PREP = """()=>{ window.__norender=1; window.__noautocam=1; window.__nogest=1; const T=__T;
  const G=[['portugal','lisbonne','voyage','partir','pars','vacances','avion'],['curry','plat','manger','cuisine','recette','restaurant'],['dentiste','medecin','rendez','dents'],
    ['lever','matin','dimanche','dormir','reveil'],['velo','batterie','electrique'],['soeur','frere','famille','maman'],['concert','musique','jazz','guitare','montreux']];
  window.__stub=async(textes)=>textes.map((x)=>{ const s=String(x).replace(/^(query|passage):\\s*/,'').toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g,'').replace(/œ/g,'oe');
    const v=new Float32Array(64), mots=s.match(/[a-z]+/g)||[]; for(const w of mots){ G.forEach((g,i)=>{ if(g.some((c)=>w.startsWith(c))) v[i]+=1; }); let h=7; for(const ch of w) h=(h*31+ch.charCodeAt(0))>>>0; v[16+h%48]+=0.15; }
    let n=0; for(const a of v) n+=a*a; n=Math.sqrt(n)||1; return v.map((a)=>a/n); });
  window.__zero=async()=>{ const M=T.MEMSEM; M.etat='eteint'; M.vec.clear(); M.meta.clear(); M.derniers=null; M.err=''; M.appels=0; M.encodeur=window.__stub;
    const mem=T.memRef(); mem.length=0; mem.push('Il prépare un voyage à Lisbonne en mars avec son frère', 'Son plat préféré est le curry vert');
    const L=T.lifeRef(); L.notes=[{text:'rappeler le dentiste jeudi', at:Date.now()}]; L.savoirs=[{s:'vélo électrique', f:'une batterie au lithium se garde chargée entre 30 et 80 %', at:Date.now()}]; L.follow=[];
    try{ localStorage.removeItem('aiko.memsem') }catch(_){} }; }"""
async def charge(pg):
    for _ in range(150):
        await pg.wait_for_timeout(1000)
        if await pg.evaluate("!!(window.__T&&window.__T.vrmRef()&&__T.MEMSEM)"): break
    await pg.evaluate(PREP)
async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await br.new_context(viewport={'width': 400, 'height': 480}); pg = await ctx.new_page(); pg.set_default_timeout(600000); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        await pg.add_init_script("try{if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear()};localStorage.setItem('aiko.vie','0');localStorage.setItem('aiko.peau4k','0');localStorage.setItem('aiko.memsem','0')}catch(_){}")
        await pg.goto('http://127.0.0.1:%d/_test.html' % PORT); await charge(pg)

        # 1 auto-diagnostic : l'encodeur comprend le sens → prête, plancher calibré entre « sans rapport » et « le bon »
        a = await pg.evaluate("""async()=>{ const T=__T; await __zero(); T.archiver('souvenir',['Concert de jazz avec sa sœur à Montreux en juillet']); const e=await T.memsemDemarrer(true); await T.memsemSync(); return {etat:e, diag:T.MEMSEM.diag, plancher:T.MEMSEM.plancher, etatDetail:T.memsemEtat()} }""")
        ok('auto-diagnostic : sens compris → prête ; plancher calibré entre le pire « sans rapport » et le bon', a['etat'] == 'pret' and a['diag']['ok'] and a['diag']['pire_autre'] < a['plancher'] < a['diag']['bon'], json.dumps(a, ensure_ascii=False))
        ok('indexation : toutes ses sources (souvenirs, notes, savoirs, archive) ont leur vecteur', a['etatDetail']['vecteurs'] >= a['etatDetail']['sources'] >= 5, json.dumps(a['etatDetail']))

        # 2 rappel par le SENS là où les mots échouent
        b = await pg.evaluate("""async()=>{ const T=__T; const q='quand est-ce que je pars au Portugal ?'; const sem=await T.memsemChercher(q,3); const lex=T.archRappel(q,5);
          const q2='il y a de la musique ce week-end avec ma famille ?'; await T.memsemPreparer(q2); return {top:sem[0], lexArchive:lex.length, phrase:T.memsemPhrase(q2), lex2:T.archRappel(q2,5).length} }""")
        ok('sens : « quand je pars au Portugal ? » retrouve « voyage à Lisbonne » (aucun mot en commun)', b['top'] and 'Lisbonne' in b['top']['t'], json.dumps(b, ensure_ascii=False))
        ok('fusion pour sa pensée : l\'archive « concert de jazz à Montreux » remonte par le sens alors que le rappel par mots ne trouve rien', 'Montreux' in b['phrase'] and b['lex2'] == 0, json.dumps({'phrase': b['phrase'][:300], 'lex': b['lex2']}, ensure_ascii=False))

        # 3 son cortex local (hors connexion) se souvient par le sens
        c = await pg.evaluate("""async()=>{ const T=__T; const brut='Tu te souviens quand je pars au Portugal ?', t=brut.toLowerCase(); await T.memsemPreparer(brut); const avec=T.cerveauLocal(t,brut);
          T.MEMSEM.derniers=null; const sans=T.cerveauLocal(t,brut); return {avec:avec&&avec.reply, sans:sans&&sans.reply} }""")
        ok('cortex hors connexion : avec la mémoire profonde il retrouve Lisbonne ; sans elle, il avoue ne pas savoir (pas d\'invention)', c['avec'] and 'Lisbonne' in c['avec'] and c['sans'] and 'Lisbonne' not in c['sans'], json.dumps(c, ensure_ascii=False))

        # 4 persistance : les vecteurs ne sont jamais recalculés après un redémarrage
        d = await pg.evaluate("""async()=>{ const T=__T, M=T.MEMSEM; await new Promise(r=>setTimeout(r,400)); M.vec.clear(); M.meta.clear(); M.etat='eteint'; M.appels=0; await T.memsemDemarrer(true); const n=await T.memsemSync(); return {reprises:M.vec.size, encodes_neufs:n, appels:M.appels} }""")
        ok('persistance (IndexedDB) : vecteurs repris, aucun ré-encodage (seul le diagnostic appelle l\'encodeur)', d['reprises'] >= 5 and d['encodes_neufs'] == 0 and d['appels'] == 1, json.dumps(d))

        # 5 sûreté : un modèle qui ne comprend pas le sens est refusé ; un encodeur en panne → échec propre ; repli lexical intact
        e = await pg.evaluate("""async()=>{ const T=__T, M=T.MEMSEM; await __zero(); M.encodeur=async(x)=>x.map(()=>{ const v=new Float32Array(64); for(let i=0;i<64;i++) v[i]=Math.random()-0.5; let n=0; for(const a of v) n+=a*a; return v.map(a=>a/Math.sqrt(n)) });
          let refus=null; for(let k=0;k<6 && refus!=='refuse';k++){ M.etat='eteint'; refus=await T.memsemDemarrer(true); }
          const phraseRefus=T.memsemPhrase('dentiste'); M.etat='eteint'; M.encodeur=async()=>{ throw new Error('panne simulée') }; const panne=await T.memsemDemarrer(true); const prep=await T.memsemPreparer('test');
          return {refus, phraseRefus:typeof phraseRefus, panne, err:M.err, prep} }""")
        ok('sûreté : encodeur aléatoire refusé par le diagnostic ; panne → « échec » propre ; rappel par mots toujours disponible', e['refus'] == 'refuse' and e['panne'] == 'echec' and 'panne' in e['err'] and e['prep'] is None and e['phraseRefus'] == 'string', json.dumps(e, ensure_ascii=False))

        # 6 CHEMIN RÉEL, de bout en bout : vrai Worker + vraie bibliothèque + WASM + tokenizer + pooling, avec un mini-modèle FABRIQUÉ pour le test
        #   (tests/navigateur/fabrique_modele.py : graphe ONNX + tokenizer construits avec les bibliothèques officielles onnx et tokenizers)
        f = await pg.evaluate("""async()=>{ const T=__T, M=T.MEMSEM; await __zero(); M.encodeur=null; window.__memsemCfg={distant:false, local:'/modeles_test/', modele:'test/mini-e5'};
          const t0=performance.now(); const e=await T.memsemDemarrer(true); const t1=performance.now(); await T.memsemSync(); const top=await T.memsemChercher('quand est-ce que je pars au Portugal ?',2);
          const r={etat:e, err:M.err, diag:M.diag, init_ms:Math.round(t1-t0), vecteurs:M.vec.size, top:top[0]&&top[0].t}; try{ M.w&&M.w.terminate() }catch(_){} M.w=null; return r }""")
        ok('chemin RÉEL : Worker + Transformers.js + ONNX Runtime (WASM léger) → prête, diagnostic passé, « Portugal » retrouve « Lisbonne »', f['etat'] == 'pret' and f['diag'] and f['diag']['ok'] and f['top'] and 'Lisbonne' in f['top'], json.dumps(f, ensure_ascii=False))
        h = await pg.evaluate("""async()=>{ const T=__T, M=T.MEMSEM; M.encodeur=null; M.etat='eteint'; M.err=''; window.__memsemCfg={distant:false, local:'/rien/', modele:'absent/modele'}; const e=await T.memsemDemarrer(true); window.__memsemCfg=null; return {etat:e, err:M.err} }""")
        ok('modèle inaccessible : échec PROPRE, et c\'est bien le modèle qui manque (la bibliothèque a chargé : pas d\'erreur d\'import ni de Worker)', h['etat'] == 'echec' and h['err'] and h['err'] != 'worker' and not __import__('re').search(r'import|syntax|module script|MIME|specifier', h['err'], __import__('re').I), json.dumps(h, ensure_ascii=False))

        # 7 commandes en conversation
        g = await pg.evaluate("""()=>{ const T=__T; const a=T.memsemCommande('éteins ta mémoire profonde'); const off=localStorage.getItem('aiko.memsem'); T.MEMSEM.encodeur=__stub; const b=T.memsemCommande('active ta mémoire profonde'); return {a, off, b, apres:localStorage.getItem('aiko.memsem')} }""")
        ok('commandes : « éteins / active ta mémoire profonde » obéies tout de suite', g['off'] == '0' and g['apres'] is None and 'éteins' in g['a'] and 'active' in g['b'], json.dumps(g, ensure_ascii=False))
        ok('aucune erreur de page', not errs, errs[:5])
        print('RESULTAT', sum(R), '/', len(R)); await br.close()
asyncio.run(main())
