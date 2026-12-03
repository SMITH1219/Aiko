# Test navigateur (Playwright). Usage : python3 build.py --test ; copier _test.html et les fichiers du site dans un dossier ; python3 tests/navigateur/contrat_page.py DOSSIER PORT
import asyncio, http.server, threading, functools, json, time, sys
from playwright.async_api import async_playwright
ROOT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/troot'
PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 8840
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)); srv.RequestHandlerClass.log_message = lambda *a, **k: None
threading.Thread(target=srv.serve_forever, daemon=True).start()
R = []; T0 = time.time()
def ok(n, c, i=''): R.append(bool(c)); print(('✓' if c else '✗'), n, '|', str(i)[:460], '[%ds]' % (time.time() - T0), flush=True)
PREP = """()=>{ window.__norender=1; window.__nogest=1; window.__noautocam=1; const T=__T; T.mouthSet(false); T.VP.on=false;
  let n=0; window.__ev=(o)=>Object.assign({id:'ev-'+(++n)+'-'+Math.random().toString(36).slice(2,7), source:'toi', region:'cuisse', side:'N', modality:'pressure', intensity:0.5, durationMs:800, ts:new Date().toISOString(), context:{}, simVersion:'1.0.0'}, o||{});
  window.__tick=(k)=>{ for(let i=0;i<k;i++) T.sensTick(0.05) }; }"""
async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await br.new_page(viewport={'width': 400, 'height': 480}); pg.set_default_timeout(600000); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        await pg.add_init_script("try{localStorage.clear();localStorage.setItem('aiko.vie','0');localStorage.setItem('aiko.peau4k','0')}catch(_){}")
        await pg.goto('http://127.0.0.1:%d/_test.html' % PORT)
        for _ in range(150):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("!!(window.__T&&window.__T.vrmRef()&&__T.sensEvenement)"): break
        await pg.evaluate(PREP)

        # 1 chaîne complète tracée : événement brut → signal traité → perception → expérience représentée → mémoire du soi
        c = await pg.evaluate("""()=>{ const T=__T; T.VECU.moments.length=0; const e=__ev({region:'cuisse', modality:'movement', intensity:0.6, context:{vitesse_cm_s:3}}); const r=T.sensEvenement(e);
          const sig=T.SENS.file.filter(s=>s.ev===e.id).map(s=>s.rec); __tick(30); const per=T.SENS.imm.filter(p=>p.ev===e.id).map(p=>({rec:p.rec, I:p.I, percu:p.percu, lat_ms:p.lat_ms}));
          __tick(30); const mo=T.VECU.moments.find(m=>(m.ev||[]).includes(e.id)); const exp=T.SOI.exp.slice(-3).map(x=>x.cle);
          return {accepte:r.ok, brut:T.SENS_CONTRAT.journal.slice(-1)[0], signaux:sig, perceptions:per, moment: mo ? {terr:mo.terr, val:+mo.val.toFixed(2), recs:Object.keys(mo.R)} : null, memoire:exp} }""")
        ok('chaîne tracée : événement brut → signaux (Meissner, C-tactiles) → perceptions → moment vécu portant le même identifiant → mémoire du soi', c['accepte'] and 'ct' in c['signaux'] and c['perceptions'] and c['moment'] and any('cuisse' in k for k in c['memoire']), json.dumps(c, ensure_ascii=False))

        # 2 chaque modalité va vers ses récepteurs existants
        m = await pg.evaluate("""()=>{ const T=__T, out={}; for(const [mod,ctx,reg] of [['contact',{},'ventre'],['pressure',{},'ventre'],['movement',{vitesse_cm_s:3},'ventre'],['vibration',{},'ventre'],['temperature',{delta_C:-4},'ventre'],['temperature',{delta_C:3},'ventre'],['deformation',{},'ventre'],['movement',{},'muscles'],['pressure',{},'muscles']]) { const r=T.sensEvenement(__ev({region:reg, modality:mod, context:ctx})); out[mod+(ctx.delta_C?ctx.delta_C:'')+'/'+reg]=r.signaux||r.raison } return out }""")
        ok('modalités → récepteurs existants : contact/pression/mouvement par le toucher existant (Meissner, Merkel, C-tactiles selon la vitesse), vibration→Pacini, froid/chaud, déformation→Ruffini+Merkel, muscles→fuseau/Golgi', 'meissner' in m['contact/ventre'] and 'merkel' in m['pressure/ventre'] and 'ct' in m['movement/ventre'] and m['vibration/ventre'] == ['pacini'] and m['temperature-4/ventre'] == ['froid'] and m['temperature3/ventre'] == ['chaud'] and m['deformation/ventre'] == ['ruffini', 'merkel'] and m['movement/muscles'] == ['fuseau'] and m['pressure/muscles'] == ['golgi'], json.dumps(m, ensure_ascii=False))

        # 3 intégrité des événements : rejeter les données invalides, sans liste fermée de territoires
        rj = await pg.evaluate("""()=>{ const T=__T, cas={ champ_manquant:(()=>{const e=__ev(); delete e.modality; return e})(), version:__ev({simVersion:'2.0.0'}), region_invalide:__ev({region:'***'}), region_libre:__ev({region:'petites lèvres'}), region_anatomique:__ev({region:'vulve'}), region_anale:__ev({region:'canal anal'}), region_non_repertoriee:__ev({region:'zone corporelle inconnue'}), cote:__ev({side:'X'}),
            modalite:__ev({modality:'odeur'}), muscles_temperature:__ev({region:'muscles', modality:'temperature', context:{delta_C:2}}), temperature_sans_delta:__ev({modality:'temperature'}), intensite:__ev({intensity:1.5}), duree:__ev({durationMs:-1}),
            horodatage:__ev({ts:'hier'}), futur:__ev({ts:new Date(Date.now()+60000).toISOString()}), alias_inconnu:__ev({region:'RG_ZZ'}) };
          const out={}; for(const k in cas) { const r=T.sensEvenement(cas[k]); out[k]=r.ok?'ACCEPTÉ'+(r.terr?':'+r.terr:''):r.raison }
          const d=__ev(); T.sensEvenement(d); out.doublon=T.sensEvenement(Object.assign({},d)).raison||'ACCEPTÉ';
          const recent=__ev({ts:new Date().toISOString()}); T.sensEvenement(recent); out.ordre=T.sensEvenement(__ev({ts:new Date(Date.now()-60000).toISOString()})).raison||'ACCEPTÉ';
          return {out, rejets:T.SENS_CONTRAT.rejets.length} }""")
        invalides = {k: v for k, v in rj['out'].items() if k not in ('region_libre', 'region_anatomique', 'region_anale', 'region_non_repertoriee')}
        ok('contrat : données malformées refusées ; régions vulvaire, anale et non répertoriée acceptées', all(not v.startswith('ACCEPTÉ') for v in invalides.values()) and rj['out']['region_libre'] == 'ACCEPTÉ:vulve' and rj['out']['region_anatomique'].startswith('ACCEPTÉ') and rj['out']['region_anale'].startswith('ACCEPTÉ') and rj['out']['region_non_repertoriee'] == 'ACCEPTÉ:zone_corporelle_inconnue' and len(rj['out']) == 18, json.dumps(rj, ensure_ascii=False))

        # 4 régions différenciées : même pression → récepteurs, latence et innervation propres à chaque région
        d = await pg.evaluate("""()=>{ const T=__T, out={}; for(const [reg,side] of [['mamelon','L'],['RG_NA_R','N'],['cuisse','N'],['main','N'],['joue','N'],['RG_GL_L','N']]) { const e=__ev({region:reg, side, modality:'movement', intensity:0.6, context:{vitesse_cm_s:3}}); const r=T.sensEvenement(e); const s=T.SENS.file.filter(x=>x.ev===e.id); out[reg]={terr:r.terr, recs:s.map(x=>x.rec+':'+x.I.toFixed(2)), lat_ms:s.length?Math.round(s[0].lat*1000):null, nerf:(s[0]||{}).nerf||null} } __tick(40); return out }""")
        ok('régions différenciées : le mamelon (côté résolu, nerf T4, pas de Meissner) ne répond pas comme la cuisse, la main ou la joue (latences propres)', d['mamelon']['terr'] == 'mamelon gauche' and not any(x.startswith('meissner') for x in d['mamelon']['recs']) and (d['mamelon']['nerf'] or '').startswith('T4') and any(x.startswith('meissner') for x in d['cuisse']['recs']) and d['joue']['lat_ms'] < d['cuisse']['lat_ms'] and d['RG_NA_R']['terr'] == 'mamelon droite' and not any(x.startswith('meissner') for x in d['RG_NA_R']['recs']), json.dumps(d, ensure_ascii=False))

        # 5 seuil : un contact très faible n'est pas perçu ; un contact net l'est
        s = await pg.evaluate("""()=>{ const T=__T; const a=__ev({region:'dos', modality:'pressure', intensity:0.01}), b=__ev({region:'dos', modality:'pressure', intensity:0.7}); T.sensEvenement(a); __tick(40); const pa=T.SENS.imm.filter(p=>p.ev===a.id&&p.rec==='merkel'); T.sensEvenement(b); __tick(40); const pb=T.SENS.imm.filter(p=>p.ev===b.id&&p.rec==='merkel'); return {faible:pa.map(p=>p.percu), net:pb.map(p=>p.percu)} }""")
        ok('seuil de perception : très faible → non perçu ; net → perçu', s['faible'] == [False] and s['net'] == [True], json.dumps(s))

        # 6 adaptation : une vibration continue sur la même zone s'éteint (Pacini, récepteur rapide) ; habituation du gain
        a = await pg.evaluate("""()=>{ const T=__T, I=[]; for(let i=0;i<30;i++){ const e=__ev({region:'avantbras', modality:'vibration', intensity:0.6}); T.sensEvenement(e); __tick(2); const p=T.SENS.imm.filter(x=>x.ev===e.id)[0]; if(p) I.push(p.I) } __tick(10); return {I:I.map(x=>+x.toFixed(2)), gain:+(T.SENS.gain['avantbras|pacini']||1).toFixed(3)} }""")
        ok('adaptation : la vibration continue s’atténue (récepteur rapide) et la zone s’habitue', len(a['I']) > 10 and a['I'][-1] < a['I'][0] * 0.6 and a['gain'] < 1, json.dumps(a))
        ok('aucune erreur', not errs, errs[:5])
        print('RESULTAT %d/%d' % (sum(R), len(R)), flush=True)
        await br.close()
asyncio.run(main())
