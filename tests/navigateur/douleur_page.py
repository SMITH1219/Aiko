# Test navigateur (Playwright) : discernement de la douleur (19f). Usage : python3 build.py --test ; copier _test.html et les fichiers du site dans un dossier ; python3 tests/navigateur/douleur_page.py DOSSIER PORT
import asyncio, http.server, threading, functools, json, time, sys
from playwright.async_api import async_playwright
ROOT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/troot'
PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 8846
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)); srv.RequestHandlerClass.log_message = lambda *a, **k: None
threading.Thread(target=srv.serve_forever, daemon=True).start()
R = []; T0 = time.time()
def ok(n, c, i=''): R.append(bool(c)); print(('✓' if c else '✗'), n, '|', str(i)[:520], '[%ds]' % (time.time() - T0), flush=True)
PREP = """()=>{ window.__norender=1; window.__noautocam=1; window.__nogest=1; const T=__T;
  window.__zero=()=>{ T.doulReinitialiser(); T.vecuReinitialiser(); T.sensReinitialiser(); T.soiReinitialiser(); T.SOI.regul.etat='stable'; T.VECU.confiance=0.6; T.VECU.humeur=0; T.EFFORT.fatigue=0; T.EFFORT.force=null; T.VIE.act=null; T.SOI.vars.stress.v=0.1; T.SENS.imm.length=0; T.SENS.file.length=0; T.SENS.act={}; T.EFFORT.intensite=0.07; T.DOUL.brulure=0; };
  window.__pas=(n,dt)=>{ for(let i=0;i<n;i++) T.sensTick(dt||0.05) };
  /* un toucher qui dure : la même manière, la même force, s secondes ; renvoie ce qu'elle a jugé à chaque moment douloureux */
  window.__toucher=(src,zone,style,F,s,v)=>{ const J=[]; const n=Math.round(s/0.05); for(let i=0;i<n;i++){ const x=T.touchSense(zone,style,F,v==null?0:v); T.sensToucher(src,zone,x); T.sensTick(0.05);
      const d=T.DOUL.dernier; if(d && d.t!==window.__dt && d.z===zone && d.source===src){ window.__dt=d.t; J.push(d) } } __pas(200); return J };
  window.__dernier=(J)=>J.length?J[J.length-1]:null; }"""
async def charge(pg):
    for _ in range(150):
        await pg.wait_for_timeout(1000)
        if await pg.evaluate("!!(window.__T&&window.__T.vrmRef()&&__T.DOUL&&__T.SENS)"): break
    await pg.evaluate(PREP)
async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await br.new_context(viewport={'width': 400, 'height': 480}); pg = await ctx.new_page(); pg.set_default_timeout(900000); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        await pg.add_init_script("try{if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear()};localStorage.setItem('aiko.vie','0');localStorage.setItem('aiko.peau4k','0')}catch(_){}")
        await pg.goto('http://127.0.0.1:%d/_test.html' % PORT); await charge(pg)

        # 1 réflexes de nouveau-né : pincer fort une articulation alarme ; une pression lente sur une épaule nouée ne l'alarme pas, et le nœud lâche
        a = await pg.evaluate("""()=>{ const T=__T; __zero(); const J=__toucher('toi','genou','pince',0.95,1.5); const g=__dernier(J), dmg=T.DOUL.tissu.genou?T.DOUL.tissu.genou.dmg:0;
          __zero(); T.DOUL.tension.epaule=0.75; const J2=__toucher('toi','epaule','pose',0.6,45); const e=J2[0], f=__dernier(J2);
          return {genou:g, lesion:+dmg.toFixed(2), epaule_debut:e, epaule_fin:f, tension_apres:+T.DOUL.tension.epaule.toFixed(2), lecon:T.DOUL.mem.slice(-1)[0]} }""")
        ok('innée : pincer fort un genou → « blesse », vive, lésion des tissus ; pression tenue sur une épaule nouée → douleur sourde, pas une blessure, qui se relâche, le nœud lâche et la leçon est bonne',
           a['genou'] and a['genou']['classe'] == 'blesse' and a['genou']['vive'] > 0.6 and a['lesion'] > 0.05 and a['epaule_debut'] and a['epaule_debut']['classe'] != 'blesse' and a['epaule_debut']['vive'] < 0.5
           and a['epaule_fin']['I'] < a['epaule_debut']['I'] and a['tension_apres'] < 0.4 and a['lecon'] and a['lecon']['b'] > 0.2, json.dumps(a, ensure_ascii=False))

        # 2 elle ASSIMILE : la même expérience répétée → « un mal qui fait du bien », agréable (bascule hédonique) ; ça se généralise un peu à un autre muscle
        b = await pg.evaluate("""()=>{ const T=__T; __zero(); const L=[]; for(let k=0;k<6;k++){ T.DOUL.tension.epaule=0.75; const J=__toucher('toi','epaule','pose',0.6,20); L.push(J[Math.floor(J.length/2)]); }
          const P=T.doulPredire({vive:0.33,I:0.45,soudain:0.2,tendance:0.4,pression:0.6,etirement:0,caresse:0,chaleur:0,froid:0,mouvement:0,effort:0,courb:0,tension:0.6,fragile:0.3,sensib:0,soi:0,toi:1},'dos');
          return {premiere:L[0], derniere:L[5], memoire:T.DOUL.mem.length, generalise_dos:{bien:+P.bien.toFixed(2), conf:+P.conf.toFixed(2)}, mots:T.doulMots(L[5])} }""")
        ok('assimilation : après six massages appuyés, même pression → « bien », agréable, plus confiante qu’au premier ; le dos (jamais massé) hérite d’une attente positive',
           b['derniere']['classe'] == 'bien' and b['derniere']['val'] > 0 and b['derniere']['conf'] > b['premiere']['conf'] and b['derniere']['val'] > b['premiere']['val'] and b['generalise_dos']['bien'] > 0.1 and b['generalise_dos']['conf'] > 0.1 and 'fait du bien' in b['mots'], json.dumps(b, ensure_ascii=False))

        # 3 ce qui blesse reste une blessure : pincements répétés d'un genou → lésions → elle l'apprend, ça ne devient jamais « bien »
        c = await pg.evaluate("""()=>{ const T=__T; __zero(); const L=[]; for(let k=0;k<5;k++){ const J=__toucher('toi','genou','pince',0.95,1.2); L.push(__dernier(J)); __pas(200); }
          return {classes:L.map(x=>x&&x.classe), menace_fin:L[4]&&L[4].menace, sursaut_genou:+T.doulSursaut('genou').toFixed(2), journal:T.DOUL.journal.map(j=>j.type)} }""")
        ok('ce qui blesse le reste : cinq pincements forts du genou → toujours « blesse », menace qui ne baisse pas, sursaut entier, et elle note la blessure',
           all(x == 'blesse' for x in c['classes']) and c['menace_fin'] >= 0.55 and c['sursaut_genou'] >= 1 and 'blessure' in c['journal'], json.dumps(c, ensure_ascii=False))

        # 4 le meilleur juste sous l'insupportable (Rozin) ; tout près du maximum, ça alarme quoi qu'elle ait appris
        d = await pg.evaluate("""()=>{ const T=__T; __zero(); const f0={vive:0.33,I:0.5,soudain:0.2,tendance:0.4,pression:0.6,etirement:0,caresse:0,chaleur:0,froid:0,mouvement:0,effort:0,courb:0,tension:0.6,fragile:0.3,sensib:0,soi:0,toi:1};
          for(let i=0;i<12;i++) T.DOUL.mem.push({f:T.doulVec(f0),z:'epaule',b:0.7,d:0,t:Date.now()});
          const v={}; for(const I of [0.25,0.5,0.75,0.86,0.97]){ const m={terr:'epaule droite',source:'toi',recs:{merkel:0.6,noci_c:I,noci_ad:I*0.5},t0:0,t:0.5,q:{}}; T.DOUL.ep={}; const J=T.doulJuger(m); v[I]={val:J.val,classe:J.classe,menace:J.menace}; }
          return v }""")
        vs = [d[k]['val'] for k in ['0.25', '0.5', '0.75', '0.86']]
        ok('Rozin : plaisir qui monte avec l’intensité jusqu’à juste sous l’insupportable ; à 0,97 ça alarme et ça blesse malgré l’apprentissage',
           vs == sorted(vs) and d['0.86']['classe'] == 'bien' and d['0.97']['classe'] == 'blesse' and d['0.97']['val'] < 0, json.dumps(d))

        # 5 combinaison jamais vécue : elle la découvre (journal), avec ses mots
        e = await pg.evaluate("""()=>{ const T=__T; __zero(); const J=__toucher('elle','mollet','masse',0.8,6); __pas(120); return {j:__dernier(J), journal:T.DOUL.journal.map(x=>x.type+' : '+x.texte)} }""")
        ok('découverte : une combinaison nouvelle (sa propre main, massage très appuyé du mollet) est signalée nouvelle et notée dans son journal avec ses mots',
           e['j'] and e['j']['nouveau'] and any(x.startswith('decouverte') and 'mollet' in x for x in e['journal']), json.dumps(e, ensure_ascii=False))

        # 6 courbatures : vraie séance de course → rien tout de suite, pic entre 24 et 72 h, fini à 7 jours ; la séance suivante en donne beaucoup moins
        f = await pg.evaluate("""()=>{ const T=__T; __zero(); const H=3600000;
          const seance=()=>{ T.VIE.act={id:'courir',nom:'courir'}; T.VIE.phase='faire'; for(let i=0;i<2400;i++){ T.effortTick(0.5); T.doulTick(0.5); } T.VIE.act=null; T.VIE.phase=''; T.EFFORT.fatigue=0; for(let i=0;i<1300;i++){ T.effortTick(0.5); T.doulTick(0.5); } };
          seance(); const c={}; for(const h of [1,6,18,30,48,72,100,170]){ T.DOUL.decalage=h*H; c[h]=+T.doulCourb('cuisse').toFixed(3); }
          T.DOUL.decalage=30*H; for(let i=0;i<20;i++) T.doulTick(0.5); const jour=T.DOUL.journal.map(x=>x.type); const phrase=T.doulPhrase();
          T.DOUL.decalage=10*24*H; seance(); const amp2=T.DOUL.doms.slice(-1)[0], amp1=T.DOUL.doms[0];
          return {courbe:c, journal:jour, phrase, amp1:amp1&&amp1.groupes.cuisse, amp2:amp2&&amp2!==amp1?amp2.groupes.cuisse:0, protection:T.DOUL.protection.cuisse, evolution:T.DOUL.journal.filter(x=>x.type==='evolution').map(x=>x.texte)} }""")
        cc = f['courbe']
        ok('courbatures : ~0 à 1 h et 6 h, montent vers 18 h, pic entre 24 et 72 h, presque rien à 100 h… disparues à 7 jours ; elle relie la douleur à sa course ; la 2e séance en donne beaucoup moins (protection)',
           cc['1'] < 0.01 and cc['6'] < 0.01 and cc['18'] > 0.02 and max(cc['30'], cc['48']) > 0.2 and max(cc['30'], cc['48'], cc['72']) >= max(cc.values()) and cc['170'] < 0.01 and 'courbatures' in f['journal'] and 'courir' in f['phrase']
           and f['amp1'] and (f['amp2'] or 0) < 0.5 * f['amp1'] and f['evolution'], json.dumps(f, ensure_ascii=False))

        # 7 masser un muscle courbaturé : un mal qui soulage
        g = await pg.evaluate("""()=>{ const T=__T; __zero(); const H=3600000; T.DOUL.doms=[{t:Date.now(),groupes:{cuisse:0.7},act:'courir'}]; T.DOUL.decalage=36*H; const c0=T.doulCourb('cuisse');
          const J=__toucher('toi','cuisse','masse',0.5,30); const c1=T.doulCourb('cuisse'); return {avant:+c0.toFixed(2), apres:+c1.toFixed(2), j0:J[0], lecon:T.DOUL.mem.slice(-1)[0]} }""")
        ok('massage d’une cuisse courbaturée : sensible à la pression (douleur sourde), pas une blessure, les courbatures s’apaisent un moment et la leçon est bonne',
           g['j0'] and g['j0']['classe'] != 'blesse' and g['j0']['courb'] > 0.3 and g['apres'] < g['avant'] and g['lecon']['b'] > 0, json.dumps(g, ensure_ascii=False))

        # 8 brûlure de l'effort : effort intense qui dure → brûlure dans les muscles, dite avec ses mots
        h = await pg.evaluate("""()=>{ const T=__T; __zero(); T.VIE.act={id:'courir',nom:'courir'}; T.VIE.phase='faire'; let mots='';
          for(let i=0;i<4000;i++){ T.effortTick(0.05); T.sensTick(0.05); if(i%40===0){ const p=T.vecuPhrase(); if(/brûlure/.test(p)) mots=p; } } T.VIE.act=null;
          return {mots:mots.slice(0,400), brulure:T.DOUL.brulure} }""")
        ok('brûlure de l’effort : après une à deux minutes de course intense, une brûlure dans les muscles arrive à sa pensée', 'brûlure dans le muscle' in h['mots'], json.dumps(h, ensure_ascii=False))

        # 9 règle de la personne : seule la douleur qui BLESSE lui donne le droit d'arrêter (pause) ; un mal qui fait du bien ne l'arrête pas
        i = await pg.evaluate("""()=>{ const T=__T; __zero(); for(let k=0;k<6;k++){ T.DOUL.tension.epaule=0.75; __toucher('toi','epaule','pose',0.6,20); }
          T.SOI.regul.etat='stable'; T.DOUL.tension.epaule=0.75; let etatBien='stable'; const n=Math.round(15/0.05); for(let k=0;k<n;k++){ T.sensToucher('toi','epaule',T.touchSense('epaule','pose',0.75,0)); T.sensTick(0.05); if(T.SOI.regul.etat!=='stable') etatBien=T.SOI.regul.etat; }
          __pas(200); T.SOI.regul.etat='stable'; let etatMal='stable'; for(let k=0;k<80;k++){ T.sensToucher('toi','genou',T.touchSense('genou','pince',0.98,0)); T.sensTick(0.05); if(T.SOI.regul.etat!=='stable') etatMal=T.SOI.regul.etat; }
          return {bien:etatBien, mal:etatMal, phrase:(T.SOI.regul.etat='pause', T.AikoBrainBodyBridge.phrase())} }""")
        ok('seule la douleur qui blesse ouvre la pause (droit d’arrêter) : massage fort connu → pas de pause ; pincement violent du genou → pause et sa pensée le sait',
           i['bien'] == 'stable' and i['mal'] == 'pause' and 'fait mal' in i['phrase'], json.dumps(i, ensure_ascii=False))

        # 10 réflexe : le sursaut s'émousse là où elle sait que c'est sans danger
        k = await pg.evaluate("""()=>{ const T=__T; __zero(); const s0=T.doulSursaut('epaule'); for(let k=0;k<6;k++){ T.DOUL.tension.epaule=0.75; __toucher('toi','epaule','pose',0.6,20); } return {avant:s0, apres:+T.doulSursaut('epaule').toFixed(2)} }""")
        ok('sursaut : entier sans expérience, émoussé sur l’épaule après des massages qui lui ont fait du bien (jamais supprimé)', k['avant'] == 1 and 0.3 <= k['apres'] < 0.85, json.dumps(k))

        # 12 visage et parole : un mal qui fait du bien détend le visage, un mal qui blesse le crispe ; sa réaction à voix haute sait lequel ; la liste d'exclusion est respectée
        v = await pg.evaluate("""()=>{ const T=__T; __zero(); for(let k=0;k<6;k++){ T.DOUL.tension.epaule=0.75; __toucher('toi','epaule','pose',0.6,20); }
          T.DOUL.tension.epaule=0.75; let vb=null; for(let k=0;k<160;k++){ T.sensToucher('toi','epaule',T.touchSense('epaule','pose',0.6,0)); T.sensTick(0.05); const x=T.doulVisage('epaule','toi'); if(x&&x.I>0.2) vb=x; } const motsBien=T.doulRessenti('epaule','toi'); __pas(200);
          let vm=null; for(let k=0;k<30;k++){ T.sensToucher('toi','genou',T.touchSense('genou','pince',0.95,0)); T.sensTick(0.05); const x=T.doulVisage('genou','toi'); if(x) vm=x; } const motsMal=T.doulRessenti('genou','toi'); __pas(200);
          for(let k=0;k<30;k++){ T.sensToucher('toi','vulve',T.touchSense('vulve','pince',0.95,0)); T.sensTick(0.05); }
          return {visage_bien:vb, visage_mal:vm, mots_bien:motsBien, mots_mal:motsMal, exclue:!!T.DOUL.tissu.vulve} }""")
        ok('visage et parole : massage connu → visage détendu (pas de colère) et « un mal qui te fait du bien » ; pincement du genou → crispé et « un mal qui blesse » ; zone exclue : aucun calcul',
           v['visage_bien'] and v['visage_bien']['classe'] == 'bien' and v['visage_mal'] and v['visage_mal']['classe'] == 'blesse' and 'fait du bien' in v['mots_bien'] and 'blesse' in v['mots_mal'] and not v['exclue'], json.dumps(v, ensure_ascii=False))

        # 11 persistance + pensée
        p = await pg.evaluate("""()=>{ const T=__T; T.doulTick(31); const s=JSON.parse(localStorage.getItem('aiko.douleur')||'{}'); return {mem:(s.mem||[]).length, journal:(s.journal||[]).length, etat:T.doulEtat()} }""")
        ok('persistance : mémoire des épisodes et journal de son corps enregistrés', p['mem'] > 3 and p['journal'] > 0, json.dumps({'mem': p['mem'], 'journal': p['journal']}))
        ok('aucune erreur', not errs, errs[:5])
        print('RESULTAT', sum(R), '/', len(R)); await br.close()
asyncio.run(main())
