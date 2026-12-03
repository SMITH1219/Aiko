# Test navigateur (Playwright). Usage : python3 build.py --test ; copier _test.html et les fichiers du site dans un dossier ; python3 tests/navigateur/soi_page.py DOSSIER PORT
import asyncio, http.server, threading, functools, json, time, sys, re
from playwright.async_api import async_playwright
ROOT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/troot'
PORT=int(sys.argv[2]) if len(sys.argv) > 2 else 8833
srv=http.server.ThreadingHTTPServer(('127.0.0.1',PORT),functools.partial(http.server.SimpleHTTPRequestHandler,directory=ROOT)); srv.RequestHandlerClass.log_message=lambda *a,**k:None
threading.Thread(target=srv.serve_forever,daemon=True).start()
R=[]; T0=time.time()
def ok(n,c,i=''): R.append(bool(c)); print(('✓' if c else '✗'),n,'|',i,'[%ds]'%(time.time()-T0),flush=True)
PREP="""()=>{ window.__norender=1; window.__nogest=1; window.__noautocam=1; const T=__T; T.mouthSet(false);
  window.__pas=(n)=>{ for(let i=0;i<n;i++) T.sensTick(0.05) };
  window.__mom=(terr,src,R)=>T.vecuMoment({terr,source:src,recs:R,q:{},t0:T.SENS.t-0.5,t:T.SENS.t}); }"""
async def charge(pg):
    for _ in range(150):
        await pg.wait_for_timeout(1000)
        if await pg.evaluate("!!(window.__T&&window.__T.vrmRef()&&__T.SOI&&__T.AikoPsychophysiology)"): break
    await pg.evaluate(PREP)
async def main():
    async with async_playwright() as pw:
        br=await pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        pg=await br.new_page(viewport={'width':400,'height':480}); pg.set_default_timeout(600000); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
        await pg.add_init_script("try{if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear()};localStorage.setItem('aiko.vie','0');localStorage.setItem('aiko.peau4k','0')}catch(_){}")
        await pg.goto('http://127.0.0.1:%d/_test.html'%PORT); await charge(pg)
        await pg.evaluate("()=>{ __T.soiReinitialiser(); __T.vecuReinitialiser(); }")
        # 1 modèle du corps
        c=await pg.evaluate("()=>{ const c=__T.AikoEmbodiedSelf.maj(); const m=c.sensoriel.find(x=>x.territoire==='mamelon'); return {n:c.sensoriel.length, mamelon:m, mob:Object.keys(c.mobilite).length, bio:c.biomecanique.length, exclues:c.limites.exclues, physio:Object.keys(c.physiologie)} }")
        ok('modèle du corps : territoires avec récepteurs et nerfs (mamelon → T4), mobilité, biomécanique, physiologie, limites', c['n']>15 and c['mamelon'] and (c['mamelon']['nerf'] or '').startswith('T4') and c['mob']>0 and c['bio']>0 and 'coeur' in c['physio'] and c['exclues']==[] and any(x['territoire']=='vulve' for x in c['sensoriel']) and any(x['territoire']=='canal_anal' for x in c['sensoriel']), json.dumps({k:c[k] for k in ('n','mob','bio','physio')}))
        # 1b cible corporelle du bas-ventre : registre, commande en langage naturel, capteur et vie autonome
        p=await pg.evaluate("""()=>{ const d=__T.touchDef('bas_ventre','caresse'); return {zone:__T.ZONES.bas_ventre, sens:__T.SENSI.bas_ventre, def:!!d, anchor:d&&d.touchAnchor, parse:__T.touchParse('caresse ton bas-ventre'), autonome:__T.VP_ZONES.includes('bas_ventre')} }""")
        ok('bas-ventre : cible de mouvement, sensibilité, commande vocale/texte et registre autonome raccordés', bool(p['zone']) and bool(p['sens']) and p['def'] and p['anchor']=='hips' and p['parse']==['touch:bas_ventre:caresse'] and p['autonome'], json.dumps(p, ensure_ascii=False))
        # 2 apprentissage : jamais d'un événement isolé ; consolidation sur 2 sessions ; journal ; annulation ; versions
        a=await pg.evaluate("""()=>{ const T=__T, S=T.SOI; const out={};
          __mom('cou','toi',{ct:0.45,merkel:0.2}); out.apres1=T.AikoLearningEngine.consolider().length;
          for(let i=0;i<4;i++) __mom('cou','toi',{ct:0.45,merkel:0.2}); out.meme_session=T.AikoLearningEngine.consolider().length;
          S.sessions++; for(let i=0;i<3;i++) __mom('cou','toi',{ct:0.45,merkel:0.2}); const ch=T.AikoLearningEngine.consolider(); out.deux_sessions=ch.map(c=>c.type); out.pref=Object.keys(S.prefs);
          T.soiVersion('test'); const id=ch[0]&&ch[0].id; out.annule=T.AikoLearningEngine.annuler(id); out.pref_apres_annul=Object.keys(S.prefs);
          out.revenir=T.soiRevenir(S.versions[S.versions.length-1].n); out.pref_apres_retour=Object.keys(S.prefs); out.journal=S.journal.slice(-3).map(j=>j.type); return out }""")
        ok('apprentissage : un seul événement ne crée aucune préférence ; ni plusieurs dans une seule session ; il faut ≥ 4 expériences sur 2 sessions', a['apres1']==0 and a['meme_session']==0 and 'preference' in a['deux_sessions'], json.dumps({k:a[k] for k in ('apres1','meme_session','deux_sessions','pref')}))
        ok('traçable et réversible : journal, annulation d’un changement, retour à une version antérieure', a['annule'] and a['pref_apres_annul']==[] and a['revenir'] and a['pref_apres_retour']==a['pref'], json.dumps({k:a[k] for k in ('annule','pref_apres_annul','pref_apres_retour','journal')}))
        # 3 ressentis négatifs : préférence mémorisée, jamais limite qui bloque un geste
        l=await pg.evaluate("""()=>{ const T=__T, S=T.SOI; for(let s=0;s<2;s++){ S.sessions++; for(let i=0;i<3;i++) __mom('genou','toi',{noci_ad:0.7,merkel:0.5}) } T.AikoLearningEngine.consolider(); return {limites:Object.keys(S.limites), prefs:Object.keys(S.prefs), poids:T.AikoLearningEngine.poidsGeste('genou','pince'), contradictions:T.AikoPreferenceModel.contradictions(), vue:Object.keys(T.AikoPreferenceModel.vue())} }""")
        ok('un ressenti négatif reste une préférence réversible et ne crée aucun veto personnel sur un geste', l['limites']==[] and any('genou' in k for k in l['prefs']) and l['poids']>=0.6 and l['contradictions']==[] and l['vue']==['durables','limites','hypotheses','souvenirs'], json.dumps(l))
        # 4 la douleur est ressentie et mémorisée mais ne déclenche plus de pause ni de blocage automatique
        g=await pg.evaluate("""()=>{ const T=__T, S=T.SOI, V=T.VECU; V.confiance=0.6; S.regul.etat='stable'; V.moments.length=0; const c0=V.confiance; const etats=[];
          __mom('bras','toi',{noci_ad:0.8,merkel:0.6}); __pas(4); etats.push(S.regul.etat);
          for(let i=0;i<6;i++){ __mom('bras','toi',{noci_ad:0.6,merkel:0.5}); __pas(10); etats.push(S.regul.etat); }
          T.soiReponse('stop'); __pas(1); etats.push(S.regul.etat);
          return {etats, confiance:[+c0.toFixed(3), +V.confiance.toFixed(3)], pauses:S.journal.filter(j=>j.type==='pause').length, inconfort:T.AikoSelfRegulation.inconfort()} }""")
        ok('douleur/blessure : signal sensoriel conservé, mais aucune pause automatique ni pénalité de confiance', all(x=='stable' for x in g['etats']) and abs(g['confiance'][1]-g['confiance'][0])<0.001 and g['pauses']==0 and g['inconfort']>0, json.dumps(g))
        # 5 indépendance : effort ≠ désir ; désir ≠ activation
        d=await pg.evaluate("""()=>{ const T=__T, S=T.SOI, out={}; for(const k in S.vars) if(S.vars[k].base!=null && !S.vars[k].lien) S.vars[k].v=S.vars[k].base; S.regul.etat='stable'; T.VECU.moments.length=0; T.VECU.confiance=0.6; T.EFFORT.force=null; for(let i=0;i<120;i++){ T.effortTick(0.5); __pas(10) } const d0=S.vars.desir.v, a0=T.AUTO.symp, h0=T.effortEtat().coeur;
          T.EFFORT.force=0.7; for(let i=0;i<120;i++){ T.effortTick(0.5); __pas(10) } out.effort={desir:[+d0.toFixed(3), +S.vars.desir.v.toFixed(3)], activation:[+a0.toFixed(3), +T.AUTO.symp.toFixed(3)], coeur:[h0, T.effortEtat().coeur]};
          T.EFFORT.force=null; for(let i=0;i<240;i++){ T.effortTick(0.5); __pas(10) } const a1=T.AUTO.symp, d1=S.vars.desir.v;
          for(let i=0;i<25;i++){ T.soiConversation('merci, tu me manques, je pense à toi'); __pas(20) } out.tendresse={desir:[+d1.toFixed(3), +S.vars.desir.v.toFixed(3)], activation:[+a1.toFixed(3), +T.AUTO.symp.toFixed(3)]};
          const avant=S.vars.desir.v; T.AUTO.symp=0.9; __pas(1); out.desir_si_symp_force=[+avant.toFixed(3), +S.vars.desir.v.toFixed(3)]; return out }""")
        e=d['effort']; t=d['tendresse']
        ok('indépendance : l’effort monte le cœur et l’activation, pas le désir ; la tendresse monte le désir, pas l’activation ; une activation forcée ne crée pas de désir', e['coeur'][1]>e['coeur'][0]+40 and e['activation'][1]>e['activation'][0]+0.1 and abs(e['desir'][1]-e['desir'][0])<0.03 and t['desir'][1]>t['desir'][0]+0.05 and abs(t['activation'][1]-t['activation'][0])<0.08 and abs(d['desir_si_symp_force'][1]-d['desir_si_symp_force'][0])<0.01, json.dumps(d))
        # 6 contexte + temps : même sursaut, contextes différents ; montée progressive, pic, décroissance sans oscillation ; réponse de la peau retardée
        s=await pg.evaluate("""()=>{ const T=__T, S=T.SOI, V=T.VECU, run=(conf,hum)=>{ for(const k in S.vars) if(S.vars[k].base!=null && !S.vars[k].lien) S.vars[k].v=S.vars[k].base; T.AUTO.symp=0.15; T.AUTO.scr.length=0; V.confiance=conf; V.humeur=hum; S.regul.etat='stable'; for(const k in V.attentes) delete V.attentes[k]; V.moments.length=0;
              T.EFFORT.fc=T.effortEtat().coeurRepos+0.0; T.AUTO.para=0.5; for(let i=0;i<20;i++){ T.effortTick(0.5); __pas(10) } const fc0=T.effortEtat().coeur; __mom('epaule','toi',{pacini:0.8,merkel:0.6}); const st=[], cd=[]; for(let i=0;i<60;i++){ __pas(10); T.effortTick(0.5); st.push(+S.vars.stress.v.toFixed(3)); cd.push(+(T.AikoAutonomicController.conductance()-T.AUTO.scl).toFixed(2)) }
              return {stress:st, cond:cd, pic:Math.max(...st), coeur:[fc0, T.effortEtat().coeur]} };
            const A=run(0.9,0.4), B=run(0.1,-0.5), A2=run(0.9,0.4); return {A,B,A2} }""")
        A,B,A2=s['A'],s['B'],s['A2']
        mono=all(A['stress'][i+1]<=A['stress'][i]+1e-3 for i in range(A['stress'].index(A['pic']), len(A['stress'])-1))
        ok('contexte : le même sursaut stresse plus quand elle est méfiante et tendue que confiante et bien', B['pic']>A['pic']+0.05, json.dumps({'confiante':A['pic'],'mefiante':B['pic']}))
        ok('évolution : montée progressive (pas de saut), pic, puis décroissance sans oscillation ; scénarios identiques → résultats identiques (±0,05)', A['stress'][0]<A['pic'] and mono and abs(A['pic']-A2['pic'])<0.05, json.dumps({'debut':A['stress'][:4],'pic':A['pic'],'fin':A['stress'][-1]}))
        lat_ok = A['cond'][0] < max(A['cond'])
        ok('système autonome : réponse de la peau retardée puis revenue ; le cœur monte avec le stress de façon plausible (≤ +30/min)', lat_ok and A['cond'][-1] < max(A['cond']) and 0 <= B['coeur'][1]-B['coeur'][0] <= 30, json.dumps({'conductance':[A['cond'][0], max(A['cond']), A['cond'][-1]], 'coeur_mefiante':B['coeur']}))
        # 7 pont vers le cerveau : états structurés + mots, sans chiffres ni ordres
        b=await pg.evaluate("""()=>{ const T=__T, S=T.SOI; S.regul.etat='pause'; S.regul.raison='inconfort'; const ctx=T.brainContext('salut'); const st=T.AikoBrainBodyBridge.structure(); S.regul.etat='stable'; return {ctx, st:Object.keys(st), aff:Object.keys(st.affectif)} }""")
        ok('cerveau : états structurés transmis (affectif, autonome, régulation, envie) ; sa pensée reçoit des mots, sans chiffres ni ordres, et la permission de dire stop', 'Ton état intérieur' in b['ctx'] and 'dire stop' in b['ctx'] and not re.search(r'\d+\s?%|/10|réagis', b['ctx']) and b['st']==['affectif','autonome','regulation','envie'] and 'hesitation' in b['aff'] and 'activation_physiologique' in b['aff'] and 'desir_affectif' in b['aff'], json.dumps(b['aff']))
        # 8 découverte du corps : protocole, comparaison avec l'essai précédent
        dc=await pg.evaluate("""()=>{ const T=__T, S=T.SOI; __mom('mollet','elle',{merkel:0.3,ct:0.3}); __mom('mollet','elle',{merkel:0.35,ct:0.4}); const k=Object.keys(S.decouvertes).find(x=>x.includes('mollet')); const E=S.decouvertes[k].essais; return {k, premier:E[0].comparaison, second:E[1].comparaison, champs:Object.keys(E[1])} }""")
        ok('découverte du corps : contexte, état initial, informations, réactions, interprétation, enregistrement, comparaison avec l’essai précédent', dc['premier']=='premier essai' and isinstance(dc['second'],dict) and set(['contexte','etat_initial','informations','reactions','interpretation','comparaison'])<=set(dc['champs']), json.dumps(dc))
        # 9 intérêts : les thèmes anatomiques ne sont pas filtrés par catégorie
        it=await pg.evaluate("()=>{ const T=__T; T.goutsVivre('anatomie vulvaire','anatomie',0.8,'lecture clinique','test'); T.goutsVivre('canal anal','anatomie',0.7,'lecture clinique','test'); const L=T.AikoInterestRegistry.liste(); return {vulve:L.some(x=>x.cle.includes('anatomie vulvaire')), anal:L.some(x=>x.cle.includes('canal anal')), n:L.length} }")
        ok('registre d’intérêts : les sujets anatomiques sont conservés et accessibles à la mémoire des préférences', it['vulve'] and it['anal'], json.dumps(it))
        # 10 persistance après redémarrage
        p0=await pg.evaluate("()=>{ const T=__T, S=T.SOI; T.soiSauver(); T.vecuSauver && T.vecuSauver(); return {prefs:Object.keys(S.prefs), limites:Object.keys(S.limites), journal:S.journal.length, sessions:S.sessions, versions:S.versions.length, prox:+S.intime.proximite.toFixed(3)} }")
        await pg.reload(); await charge(pg)
        p1=await pg.evaluate("()=>{ const S=__T.SOI; return {prefs:Object.keys(S.prefs), limites:Object.keys(S.limites), journal:S.journal.length, sessions:S.sessions, versions:S.versions.length, prox:+S.intime.proximite.toFixed(3)} }")
        ok('persistance : après redémarrage, préférences, limites, journal, versions et relation sont retrouvés ; une session de plus', p1['prefs']==p0['prefs'] and p1['limites']==p0['limites'] and p1['journal']>=p0['journal'] and p1['versions']==p0['versions'] and abs(p1['prox']-p0['prox'])<0.01 and p1['sessions']==p0['sessions']+1, json.dumps([p0,p1]))
        ok('aucune erreur', not errs, json.dumps(errs[:3]))
        await br.close()
    print('RESULTAT %d/%d'%(sum(R),len(R)))
asyncio.run(main())
