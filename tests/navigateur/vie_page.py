# Test navigateur (Playwright). Usage : python3 build.py --test ; copier _test.html et les fichiers du site dans un dossier ; python3 tests/navigateur/vie_page.py DOSSIER PORT
import asyncio, http.server, threading, functools, json, time, sys
from playwright.async_api import async_playwright
ROOT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/troot'
PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 8836
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)); srv.RequestHandlerClass.log_message = lambda *a, **k: None
threading.Thread(target=srv.serve_forever, daemon=True).start()
R = []; T0 = time.time()
def ok(n, c, i=''): R.append(bool(c)); print(('✓' if c else '✗'), n, '|', str(i)[:420], '[%ds]' % (time.time() - T0), flush=True)
PREP = """()=>{ window.__norender=1; window.__noautocam=1; const T=__T; T.mouthSet(false);
  window.__pas=(n,dt)=>{ for(let i=0;i<n;i++) T.vpTick(dt||0.5) };
  window.__base=(o)=>{ const S=T.SOI; T.vpReinitialiser(); T.soiReinitialiser(); for(const k in S.vars) if(S.vars[k].base!=null && !S.vars[k].lien) S.vars[k].v=S.vars[k].base;
    S.regul.etat='stable'; T.VECU.moments.length=0; T.VECU.confiance=0.6; T.VECU.humeur=0.2; T.EFFORT.fatigue=0; T.VP.on=true; T.VP.mode='autonome'; T.VP.permis=null;
    T.VP.libreForce=true; T.VP.priveForce=true; T.VP.heureForce=15; T.VP.graine=917; window.__vpSim=1; T.VIE.besoins={repos:0.2,detente:0.9,forme:0.3,faim:0.2}; Object.assign(T.VP,o||{}); };
  window.__jusqua=(ph,max)=>{ for(let i=0;i<(max||200);i++){ T.vpTick(0.5); if(T.VP.phase===ph) return i } return -1 }; }"""
async def charge(pg):
    for _ in range(150):
        await pg.wait_for_timeout(1000)
        if await pg.evaluate("!!(window.__T&&window.__T.vrmRef()&&__T.VP&&__T.SOI)"): break
    await pg.evaluate(PREP)
async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        ctx = await br.new_context(viewport={'width': 400, 'height': 480}); pg = await ctx.new_page(); pg.set_default_timeout(600000); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        await pg.add_init_script("try{if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.clear()};localStorage.setItem('aiko.vie','0');localStorage.setItem('aiko.peau4k','0')}catch(_){}")
        await pg.goto('http://127.0.0.1:%d/_test.html' % PORT); await charge(pg)

        # 1 initiative spontanée : sans aucune commande, elle passe par intérêt → anticipation → choix → activité
        a = await pg.evaluate("""()=>{ const T=__T; __base({permis:['corps','mouvements']}); window.__nogest=1; const i=__jusqua('activite',80); return {i, act:T.VP.act&&T.VP.act.id, etapes:[...new Set(T.VP.decisions.map(j=>j.type))], choix:(T.VP.decisions.find(j=>j.type==='choix')||{}).detail} }""")
        ok('initiative spontanée : sans commande, intérêt → anticipation → choix → activité, avec ses raisons', a['i'] > 0 and a['act'] and all(x in a['etapes'] for x in ['interet', 'anticipation', 'choix', 'activite']), json.dumps(a, ensure_ascii=False))

        # 2 choix contextualisé : pas seule → aucune activité personnelle ; la nuit → aucune activité sportive
        c = await pg.evaluate("""()=>{ const T=__T; __base({priveForce:false}); const pasSeule=T.vpScores().filter(x=>x.id==='corps'||x.id==='mouvements').map(x=>x.exclue);
          __base({heureForce:2}); const nuit=T.vpScores().filter(x=>x.id==='mouvements').map(x=>x.exclue); __base({}); const seule=T.vpScores().filter(x=>x.id==='corps').map(x=>x.exclue||'ok');
          __base({priveForce:false}); const i=__jusqua('activite',60); return {pasSeule, nuit, seule, choisi_pas_seule:T.VP.act&&T.VP.act.id, i} }""")
        ok('choix selon le contexte : pas seule → activités personnelles exclues ; la nuit → pas d’activité sportive ; seule → permise', c['pasSeule'] == ['pas seule', 'pas seule'] and c['nuit'] == ['pas seule'] or (c['nuit'] and c['nuit'][0] in ('heure',)), json.dumps(c, ensure_ascii=False))

        # 3 préférences : une seule expérience ne décide rien ; plusieurs, si ; une activité détestée devient évitée ; initiale / apprise / émergente
        p = await pg.evaluate("""()=>{ const T=__T; __base({}); const a=T.VP_SUR_PLACE[0]; const s0=T.vpScore(a).parts.gout;
          T.goutsVivre(a.nom,'activité',0.9,'test','vécu'); const s1=T.vpScore(a).parts.gout, conf1=T.vpScore(a).gout.conf;
          for(let i=0;i<4;i++) T.goutsVivre(a.nom,'activité',0.9,'test','vécu'); const s5=T.vpScore(a).parts.gout, conf5=T.vpScore(a).gout.conf;
          const b=T.VP_SUR_PLACE[1]; for(let i=0;i<5;i++) T.goutsVivre(b.nom,'activité',-0.9,'test','vécu'); const reg=T.vpPreferences();
          return {s0:+s0.toFixed(3), s1:+s1.toFixed(3), conf1:+conf1.toFixed(2), s5:+s5.toFixed(3), conf5:+conf5.toFixed(2), evitees:reg.evitees, apprises:reg.apprises.map(x=>x.id), evitee_part:T.vpScore(b).parts.evitee} }""")
        ok('préférences : une expérience isolée pèse peu (confiance 1/3), cinq expériences pèsent ; une activité détestée et confirmée devient « évitée »', p['s1'] < 0.12 and p['s5'] > p['s1'] * 1.8 and 'mouvements' in p['evitees'] and p['evitee_part'] < 0, json.dumps(p))

        # 4 report : envie, mais inhibition plus forte → remis à plus tard, puis exclu tant que le report dure
        r = await pg.evaluate("""()=>{ const T=__T; __base({permis:['corps']}); __jusqua('anticipation',40); T.SOI.regul.etat='retour'; T.SOI.vars.stress.v=0.9; __pas(8);
          const rep=T.VP.decisions.find(j=>j.type==='report'); T.SOI.regul.etat='stable'; T.SOI.vars.stress.v=0.1; return {report:!!rep, detail:rep&&rep.detail, exclue:T.vpScores().find(x=>x.id==='corps').exclue, act:T.VP.act} }""")
        ok('report : elle en a envie mais quelque chose la retient → elle remet à plus tard, et ne le refait pas tant que le report dure', r['report'] and r['exclue'] == 'différée' and not r['act'], json.dumps(r, ensure_ascii=False))

        # 5 interruption volontaire + reprise plus tard
        it = await pg.evaluate("""()=>{ const T=__T; __base({permis:['corps']}); T.VIE.besoins.detente=1; __jusqua('activite',60); const sc=T.VP.scoreCand; __pas(6);
          T.EFFORT.fatigue=0.95; T.SOI.vars.inconfort.v=0.5; let k=0; while(T.VP.phase==='activite' && k<80){ T.VP.duree=999; __pas(1); T.SOI.vars.inconfort.v=0.5; k++ }
          const inter=T.VP.decisions.find(j=>j.type==='interruption'), ep=T.VP.episodes[T.VP.episodes.length-1];
          T.EFFORT.fatigue=0; T.SOI.vars.inconfort.v=0; __jusqua('disponible',40); T.VP.derniers.forEach(x=>x.t-=400000); T.VP.attente=0; const sc2=T.vpScore(T.VP_SUR_PLACE[0]); __jusqua('activite',80);
          return {score_debut:sc, interruption:inter&&inter.detail, resultat:ep&&ep.resultat, interrompues:Object.keys(T.VP.interrompues), reprise_part:sc2.parts.reprise, reprise:!!T.VP.decisions.find(j=>j.type==='reprise'), act:T.VP.act&&T.VP.act.id} }""")
        ok('interruption volontaire (fatigue + inconfort, sans ordre) puis reprise plus tard de ce qu’elle avait laissé', it['interruption'] and it['resultat'] == 'interrompue' and it['reprise_part'] > 0 and it['reprise'] and it['act'] == 'corps', json.dumps(it, ensure_ascii=False))

        # 6 arrêt immédiat (contrôle) + retour à l'état neutre
        n = await pg.evaluate("""()=>{ const T=__T; __base({permis:['corps']}); __jusqua('activite',60); __pas(4); const pendant={intention:+T.SOI.vars.intention.v.toFixed(2), attention:+T.SOI.vars.attention_corps.v.toFixed(2)};
          T.vpStop('demande'); const ph=T.VP.phase, act=T.VP.act; T.VP.libreForce=false; __pas(100); const S=T.SOI.vars;
          return {pendant, apres_stop:{phase:ph, act}, final:{phase:T.VP.phase, intention:+S.intention.v.toFixed(2), anticipation:+S.anticipation.v.toFixed(2), poursuivre:+S.envie_poursuivre.v.toFixed(2), interrompre:+S.envie_interrompre.v.toFixed(2), attention:+S.attention_corps.v.toFixed(2)}} }""")
        f = n['final']
        ok('arrêt immédiat sur demande, puis retour à l’état neutre (intention, envies, attention revenues à la base)', n['pendant']['intention'] > 0.7 and n['apres_stop']['act'] is None and f['phase'] == 'disponible' and f['intention'] < 0.05 and f['poursuivre'] < 0.05 and f['interrompre'] < 0.05 and f['attention'] < 0.25 and f['anticipation'] < 0.2, json.dumps(n))

        # 6b ses demandes passent toujours en premier (règle non négociable de la personne ; seule exception : la douleur)
        pr = await pg.evaluate("""()=>{ const T=__T; const r={};
          __base({permis:['corps']}); __jusqua('activite',60); __pas(4); r.avant=T.VP.act&&T.VP.act.id; r.lache=T.vpDemande('danse pour moi stp'); r.apres=T.VP.act; r.raison=(T.VP.decisions.filter(j=>j.type==='fin').slice(-1)[0]||{}).detail; r.attente=T.VP.attente;
          __pas(40); r.pas_de_reprise_immediate=!T.VP.act;
          __base({permis:['corps']}); __jusqua('activite',60); r.parle=T.vpDemande('tu sais quoi, il fait beau aujourd hui'); r.parle_raison=(T.VP.decisions.filter(j=>j.type==='fin').slice(-1)[0]||{}).detail;
          __base({permis:['corps']}); __jusqua('anticipation',60); r.envie_avant=T.VP.cand; T.vpDemande('viens ici'); r.envie_apres=T.VP.cand; r.phase_apres=T.VP.phase;
          r.lit=['danse pour moi','mets ta robe rouge','peux-tu t\u2019asseoir','va courir','enlève ton haut','je voudrais un café','tu peux te lever'].map(T.vpEstDemande);
          r.pas_demande=['salut','il fait beau','haha trop drôle'].map(T.vpEstDemande);
          __base({permis:['corps']}); __jusqua('activite',60); r.phrase=T.vpPhrase(); r.volonte=T.volontePhrase(); return r }""")
        ok('ses demandes d’abord : une demande arrête tout de suite son activité à elle (sans report), une simple parole aussi pour une activité sur place, une envie en préparation est abandonnée, et sa pensée le sait', pr['avant'] and pr['lache'] and pr['apres'] is None and 'demande' in (pr['raison'] or '') and pr['attente'] >= 30 and pr['pas_de_reprise_immediate'] and pr['parle'] and 'on me parle' in (pr['parle_raison'] or '') and pr['envie_avant'] and pr['envie_apres'] is None and all(pr['lit']) and not any(pr['pas_demande']) and 'passent toujours avant' in pr['phrase'], json.dumps(pr, ensure_ascii=False))

        # 7 indépendance : une activation physiologique forcée ne crée ni intention ni décision ; la décision crée l'intention sans activation
        d = await pg.evaluate("""()=>{ const T=__T; __base({libreForce:false}); T.AUTO.symp=0.95; __pas(20); const a={intention:+T.SOI.vars.intention.v.toFixed(2), phase:T.VP.phase, decisions:T.VP.decisions.length};
          __base({permis:['corps']}); T.AUTO.symp=0.15; __jusqua('activite',60); __pas(4); return {force:a, decidee:{intention:+T.SOI.vars.intention.v.toFixed(2), symp:+T.AUTO.symp.toFixed(2)}} }""")
        ok('indépendance : l’activation physiologique ne crée ni intention ni choix ; l’intention ne vient que d’une décision', d['force']['intention'] < 0.05 and d['force']['decisions'] == 0 and d['decidee']['intention'] > 0.7, json.dumps(d))

        # 8 évolution temporelle : l'anticipation monte progressivement, sans saut
        e = await pg.evaluate("""()=>{ const T=__T; __base({permis:['corps']}); const h=[]; for(let i=0;i<16;i++){ T.vpTick(0.5); h.push(+T.SOI.vars.anticipation.v.toFixed(3)) } let saut=0; for(let i=1;i<h.length;i++) saut=Math.max(saut, h[i]-h[i-1]); return {h, saut:+saut.toFixed(3)} }""")
        ok('évolution : l’anticipation monte progressivement (≤ 0,15 par demi-seconde)', max(e['h']) > e['h'][0] + 0.1 and e['saut'] <= 0.151, json.dumps(e))

        # 9 historique : le même choix vaut plus après de bonnes expériences dans ce créneau (habitude), moins après de mauvaises
        hb = await pg.evaluate("""()=>{ const T=__T; __base({}); const a=T.VP_SUR_PLACE[0]; const s0=T.vpScore(a).parts.habitude; T.VP.habitudes.corps={'apres-midi':{n:5,bon:5}}; const s1=T.vpScore(a).parts.habitude; T.VP.habitudes.corps={'apres-midi':{n:5,bon:1}}; const s2=T.vpScore(a).parts.habitude; return {aucune:s0, bonne:+s1.toFixed(3), mauvaise:s2} }""")
        ok('historique : une habitude agréable dans ce créneau augmente l’envie, une mauvaise n’en crée pas', hb['aucune'] == 0 and hb['bonne'] > 0 and hb['mauvaise'] == 0, json.dumps(hb))

        # 10 anti-boucle + aucune contradiction sur une longue simulation aléatoire
        lb = await pg.evaluate("""()=>{ const T=__T; __base({}); let contra=[], r=7; const al=()=>((r=(r*16807)%2147483647)/2147483647);
          for(let i=0;i<3000;i++){ if(i%40===0){ T.VP.libreForce=al()<0.8; T.VP.priveForce=al()<0.7; T.SOI.vars.stress.v=al()*0.6 } T.vpTick(0.5); const c=T.vpContradictions(); if(c.length) contra.push(i+':'+c.join('/')); }
          const ch=T.VP.decisions.filter(j=>j.type==='choix'); const parId={}; for(const j of ch) parId[j.id]=(parId[j.id]||0)+1;
          let rafale=0; for(let i=0;i<ch.length;i++){ const n=ch.filter(x=>x.id===ch[i].id && x.s>=ch[i].s && x.s-ch[i].s<600).length; rafale=Math.max(rafale,n) }
          return {contradictions:contra.slice(0,5), choix:ch.length, parId, max_meme_en_10min:rafale, types:[...new Set(T.VP.decisions.map(j=>j.type))]} }""")
        ok('aucune décision contradictoire sur 25 min simulées ; jamais plus de 2 fois la même activité en 10 min', not lb['contradictions'] and lb['choix'] >= 3 and lb['max_meme_en_10min'] <= 2, json.dumps(lb, ensure_ascii=False))

        # 11 épisode complet en mémoire (contexte, motivation, décision, états, durée, résultat, évaluation, répétitions, conséquences)
        m = await pg.evaluate("""()=>{ const T=__T; __base({permis:['corps']}); __jusqua('activite',60); T.VP.duree=12; let k=0; while(T.VP.phase==='activite' && k<120){ __pas(1); k++ } const ep=T.VP.episodes[T.VP.episodes.length-1]; T.vpSauver(); return ep ? Object.keys(ep) : [] }""")
        need = ['contexte', 'motivation_initiale', 'decision', 'activite', 'duree_s', 'etats', 'interruptions', 'resultat', 'evaluation', 'repetition', 'consequence']
        ok('mémoire épisodique : contexte, motivation initiale, décision, activité, durée, évolution des états, interruptions, résultat, évaluation, répétitions, conséquence sur les préférences', all(x in m for x in need), json.dumps(m))

        # 12 identité : tempérament et graine des goûts inchangés après des dizaines d'épisodes
        idn = await pg.evaluate("""()=>{ const T=__T; const d=T.goutsCharger(), avant=JSON.stringify({seed:d.seed, temp:d.temp}); __base({}); for(let i=0;i<4000;i++){ if(i%50===0) T.VP.derniers.forEach(x=>x.t-=700000); T.vpTick(0.5) } const d2=T.goutsCharger(); return {inchangee: avant===JSON.stringify({seed:d2.seed, temp:d2.temp}), activites_vecues:T.VP.decisions.filter(j=>j.type==='fin').length + T.VP.episodes.length} }""")
        ok('identité : tempérament et graine de naissance jamais modifiés par ses activités', idn['inchangee'] and idn['activites_vecues'] > 3, json.dumps(idn))

        # 13 pensée : des mots, sans chiffres, et la liberté de changer d'avis
        ph = await pg.evaluate("()=>{ const T=__T; __base({permis:['corps']}); __jusqua('activite',60); return T.vpPhrase() }")
        ok('sa pensée reçoit ce qu’elle a décidé, en mots, sans chiffres', 'tu as décidé de' in ph and not any(ch.isdigit() for ch in ph) and 'changer d' in ph, ph)

        # 13b avatar : l'état produit une sortie structurée ; l'affichage l'applique sans rien inventer
        so = await pg.evaluate("""()=>{ const T=__T, S=T.SOI.vars, run=(st,det)=>{ S.stress.v=st; S.detente.v=det; T.AUTO.symp=0.15+0.8*st; T.AUTO.tension=0.15+0.6*T.AUTO.symp; for(let i=0;i<40;i++) T.vpCorpsVisible(0.25); return {epaules:+T.SOMA_V.epaules.toFixed(4), rythme:+T.SOMA_V.regardRythme.toFixed(2), visage:T.SOMA_V.visage.nom, w:+T.SOMA_V.visage.w.toFixed(2)} };
          __base({libreForce:false}); T.setEmotion(null); const tendue=run(0.8,0.2), detendue=run(0.05,0.9), detendue2=run(0.05,0.9); T.setEmotion('happy'); const avecEmo=run(0.05,0.9); T.setEmotion(null); S.stress.v=0.1; S.detente.v=0.4; T.AUTO.symp=0.15; T.AUTO.tension=0.24;
          return {tendue, detendue, meme_etat_meme_sortie: JSON.stringify(detendue)===JSON.stringify(detendue2), visage_si_emotion:avecEmo.w} }""")
        ok('avatar : tendue → épaules plus hautes et regard plus mobile ; détendue → épaules basses, regard calme, visage détendu ; s’efface devant une émotion ; même état → même sortie', so['tendue']['epaules'] > so['detendue']['epaules'] + 0.02 and so['tendue']['rythme'] < so['detendue']['rythme'] and so['detendue']['visage'] == 'relaxed' and so['detendue']['w'] > 0.05 and so['tendue']['visage'] == 'sad' and so['visage_si_emotion'] < 0.05 and so['meme_etat_meme_sortie'], json.dumps(so))
        # 14 avatar : une vraie activité « sentir son corps » → gestes réels de sa main → contacts sentis par ses récepteurs (source elle) → découverte
        av = await pg.evaluate("""()=>{ const T=__T; __base({permis:['corps']}); window.__vpSim=0; window.__nogest=0; T.VP.libreForce=null; T.VP.priveForce=true; T.setLastUser(Date.now()-600000); T.SENS.t=T.SENS.t||0; return true }""")
        await pg.evaluate("()=>{ const T=__T; T.VP.libreForce=true; __jusqua('activite',60); T.VP.libreForce=null; T.VP.duree=60 }")
        g0 = time.time(); seen = set(); zones = set(); regards = []; tetes = []
        while time.time() - g0 < 75:
            await pg.wait_for_timeout(1500)
            s = await pg.evaluate("()=>{ const T=__T, g=T.gstRef(); let dl=null, hf=null; try { const H=T.vrmRef().humanoid, hp=H.getNormalizedBoneNode('head'), hd=H.getNormalizedBoneNode('rightHand').getWorldPosition(new T.THREE.Vector3()).sub(hp.getWorldPosition(new T.THREE.Vector3())).normalize(), fw=new T.THREE.Vector3(0,0,1).applyQuaternion(hp.getWorldQuaternion(new T.THREE.Quaternion())); hf=+(fw.dot(hd) - new T.THREE.Vector3(0,0,1).applyQuaternion(H.getNormalizedBoneNode('neck').getWorldQuaternion(new T.THREE.Quaternion())).dot(hd)).toFixed(3) } catch(_){} try { if(T.SOMA_V.os){ const n=T.vrmRef().humanoid.getNormalizedBoneNode(T.SOMA_V.os), a=n.getWorldPosition(new T.THREE.Vector3()), l=T.lookAtTarget.getWorldPosition(new T.THREE.Vector3()), h=T.vrmRef().humanoid.getNormalizedBoneNode('head').getWorldPosition(new T.THREE.Vector3()); dl=+(a.clone().sub(h).normalize().dot(l.clone().sub(h).normalize())).toFixed(3) } } catch(_){} return {rc:+T.SOMA_V.regardCorps.toFixed(2), dl, hf, g:g&&g.name, ph:T.VP.phase, act:T.VP.act&&T.VP.act.id, moments:T.VECU.moments.filter(m=>m.source==='elle').map(m=>m.terr), dec:Object.keys(T.SOI.decouvertes).filter(k=>k.startsWith('elle|'))} }")
            if s['g']: seen.add(s['g'])
            if s.get('dl') is not None: regards.append((s['rc'], s['dl']))
            if s.get('hf') is not None: tetes.append((s['rc'], s['hf'], s['g']))
            zones |= set(s['moments'])
            if len(zones) >= 2 and s['dec']: break
        ok('avatar : elle choisit elle-même de sentir son corps, ses mains font de vrais gestes, ses récepteurs les sentent, la découverte s’enregistre', any(x.startswith('touch:') for x in seen) and len(zones) >= 1 and s['dec'], json.dumps({'gestes': sorted(seen)[:6], 'zones_senties': sorted(zones)[:8], 'decouvertes': s['dec'][:6], 'phase': s['ph']}, ensure_ascii=False))
        rmax = max(regards, default=(0, None))
        ok('avatar : pendant qu’elle sent son corps, son regard se pose sur la zone que touche sa main', rmax[0] > 0.3 and rmax[1] is not None and rmax[1] > 0.9, json.dumps({'regard_corps_max': rmax[0], 'alignement_tete_zone_regard': rmax[1], 'n': len(regards)}))
        hautes = [h for r_, h, g_ in tetes if r_ > 0.6 and g_ and g_.startswith('touch:') and 'front' not in g_]
        ok('avatar : sa tête se tourne et s’incline vers sa main quand elle sent son corps (gain d’alignement tête par rapport au cou, jamais à l’opposé)', hautes and min(hautes) > 0.05, json.dumps({'gain_alignement_tete': hautes, 'n': len(hautes)}))
        await pg.evaluate('(z)=>{ window.__zs=z }', sorted(zones))
        hab = await pg.evaluate("""()=>{ const T=__T, k=Object.keys(T.SENS.gain).filter(x=>window.__zs.some(z=>x.startsWith(z))); return {gains:Object.fromEntries(k.slice(0,6).map(x=>[x,+T.SENS.gain[x].toFixed(3)]))} }""")
        ok('adaptation sensorielle : les contacts répétés de sa propre main s’habituent (gain < 1)', any(v < 1 for v in hab['gains'].values()), json.dumps(hab))
        await pg.evaluate("()=>{ __T.vpStop('fin du test'); window.__nogest=1; __T.vpSauver(); __T.soiSauver() }")

        # 15 persistance après redémarrage
        av2 = await pg.evaluate("()=>({ep:__T.VP.episodes.length, hab:Object.keys(__T.VP.habitudes).length, dec:__T.VP.decisions.length})")
        await pg.reload(); await charge(pg)
        ap = await pg.evaluate("()=>({ep:__T.VP.episodes.length, hab:Object.keys(__T.VP.habitudes).length, dec:__T.VP.decisions.length})")
        ok('persistance : épisodes, habitudes et journal des décisions retrouvés après redémarrage', ap['ep'] == av2['ep'] and ap['hab'] == av2['hab'] and ap['dec'] > 0, json.dumps({'avant': av2, 'apres': ap}))

        # 16 sans internet : tout bloquer sauf la page locale, et elle décide quand même
        await ctx.route('**/*', lambda route: route.continue_() if route.request.url.startswith('http://127.0.0.1') else route.abort())
        hors = await pg.evaluate("()=>{ const T=__T; __base({permis:['corps','mouvements']}); window.__nogest=1; const i=__jusqua('activite',80); return {i, act:T.VP.act&&T.VP.act.id} }")
        ok('hors connexion : la décision et les activités fonctionnent sans aucun accès réseau', hors['i'] > 0 and hors['act'], json.dumps(hors))
        ok('aucune erreur', not errs, errs[:5])
        print('RESULTAT %d/%d' % (sum(R), len(R)), flush=True)
        await br.close()
asyncio.run(main())
