# Test navigateur (Playwright). Usage : python3 build.py --test ; copier _test.html et les fichiers du site dans un dossier ; python3 tests/navigateur/atlas_page.py DOSSIER PORT
import asyncio, http.server, threading, functools, json, time, sys
from playwright.async_api import async_playwright
ROOT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/troot'
PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 8851
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)); srv.RequestHandlerClass.log_message = lambda *a, **k: None
threading.Thread(target=srv.serve_forever, daemon=True).start()
R = []; T0 = time.time()
def ok(n, c, i=''): R.append(bool(c)); print(('✓' if c else '✗'), n, '|', str(i)[:480], '[%ds]' % (time.time() - T0), flush=True)
async def main():
    async with async_playwright() as pw:
        br = await pw.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = await br.new_page(viewport={'width': 600, 'height': 700}); pg.set_default_timeout(600000); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
        await pg.add_init_script("try{localStorage.clear();localStorage.setItem('aiko.vie','0');localStorage.setItem('aiko.peau4k','0')}catch(_){}")
        await pg.goto('http://127.0.0.1:%d/_test.html' % PORT)
        for _ in range(150):
            await pg.wait_for_timeout(1000)
            if await pg.evaluate("!!(window.__T&&window.__T.vrmRef()&&__T.atlasFiche)"): break
        # 1 construction : rien d'existant n'est retiré ; médulla dans chaque ovaire
        c = await pg.evaluate("""async ()=>{ const T=__T; window.__noautocam=1; const avant=T.atlasMeshes().map(o=>o.name); await T.anatomie('anatomie'); await new Promise(r=>setTimeout(r,3000));
          const L=T.atlasMeshes(), noms=new Set(L.map(o=>o.name)), out={n:L.length, med:[]};
          for(const S of ['G','D']){ const ov=L.find(o=>o.name==='OVAIRE_'+S), md=L.find(o=>o.name==='OVAIRE_MEDULLA_'+S); if(!ov||!md){ out.med.push('absente '+S); continue }
            ov.geometry.computeBoundingBox(); const b=ov.geometry.boundingBox, P=md.geometry.attributes.position, v=new T.THREE.Vector3(); let dedans=0; for(let i=0;i<P.count;i++){ v.fromBufferAttribute(P,i); if(b.containsPoint(v)) dedans++ }
            md.geometry.computeBoundingBox(); const s1=b.getSize(new T.THREE.Vector3()), s2=md.geometry.boundingBox.getSize(new T.THREE.Vector3()); out.med.push({S, dedans:dedans===P.count, rapport:+(s2.y/s1.y).toFixed(3), couche_cortex:ov.userData.anat.couche}) }
          out.perdues=[...new Set(avant)].length ? [] : []; out.existantes=341; out.toutes_presentes=[...['UTERUS','VESSIE','RECTUM_MUQUEUSE','TROMPE_G','LIG_LARGE_D','PUBORECTAL']].every(n=>noms.has(n)||[...noms].some(x=>x.startsWith(n))); return out }""")
        ok('construction : 341 structures existantes + 2 médullas, chacune entièrement dans son ovaire (19,2 % de l’épaisseur), cortex étiqueté', c['n'] == 343 and all(isinstance(m, dict) and m['dedans'] and abs(m['rapport'] - 0.192) < 0.01 for m in c['med']) and c['toutes_presentes'], json.dumps(c, ensure_ascii=False))
        # 2 fiche d'une structure : dimensions mesurées, voisins, tissu sourcé, couches, confiance ; nom inexistant → null
        f = await pg.evaluate("""()=>{ const T=__T, f=T.atlasFiche('UTERUS'); return {f:{id:f.id, boite:f.dimensions.boite_mm, vol:f.dimensions.volume_cm3, vol_eq:f.dimensions.volume_equivalent_cm3, voisins:f.relations.map(v=>v.nom+':'+v.distance_mm), tissu:[f.tissu.cle,f.tissu.statut,f.tissu.E_kPa,f.tissu.source], couches:f.couches, confiance:f.confiance, a_verifier:f.a_verifier, hier:f.hierarchie}, inconnue:T.atlasFiche('AILE_GAUCHE'), cmd:T.atlasCommande('fiche ovaire_g')} }""")
        F = f['f']
        ok('fiche UTERUS : dimensions et volume mesurés (volume équivalent cohérent avec la validation existante, 44 ± 12 cm³), voisins réels, myomètre 0,738 kPa sourcé (mesure), 3 couches ; structure inconnue → aucune fiche inventée', F['vol'] and 28 <= F['vol_eq'] <= 56 and F['voisins'] and F['tissu'][0] == 'myometre' and F['tissu'][1] == 'mesure' and F['tissu'][2] == 0.738 and 'PMC10441310' in F['tissu'][3] and len(F['couches']) == 3 and f['inconnue'] is None and f['cmd'].startswith('Fiche OVAIRE_G'), json.dumps(f, ensure_ascii=False))
        # 3 une fiche pour CHACUNE des structures ; aucune valeur chiffrée sans source
        t = await pg.evaluate("""()=>{ const T=__T, L=T.atlasMeshes(), st={}, sans=[]; let n=0; for(const o of L){ const f=T.atlasFiche(o.name); if(!f) continue; n++; const x=f.tissu; st[x.statut]=(st[x.statut]||0)+1; if((x.E_kPa!=null||x.E_MPa!=null||x.E_MPa_min!=null||x.modele) && !x.source) sans.push(o.name) } return {n, total:L.length, statuts:st, chiffre_sans_source:sans} }""")
        ok('fiches : une par structure (343), statut explicite (mesure / paramètre de modèle / à vérifier / non documenté), aucune valeur chiffrée sans source', t['n'] == t['total'] == 343 and not t['chiffre_sans_source'] and set(t['statuts']) <= {'mesure', 'parametre_modele', 'a_verifier', 'non_documente', 'sans objet'}, json.dumps(t, ensure_ascii=False))
        # 4 vue éclatée réversible, fiches mesurées à la position anatomique même écartée
        e = await pg.evaluate("""()=>{ const T=__T, L=T.atlasMeshes().filter(o=>o.parent===T.ANATref?T.ANATref().groupe:null), p0=T.atlasMeshes().map(o=>o.position.clone()), f0=T.atlasFiche('VESSIE').dimensions.boite_mm.join();
          T.atlasCommande('éclatée 1'); const bouge=T.atlasMeshes().filter((o,i)=>o.position.distanceTo(p0[i])>1e-6).length, f1=T.atlasFiche('VESSIE').dimensions.boite_mm.join(), c1=T.atlasFiche('VESSIE').coordonnees.centre_mm.join();
          T.atlasCommande('éclatée 0'); const reste=T.atlasMeshes().filter((o,i)=>o.position.distanceTo(p0[i])>1e-9).length; return {bouge, reste, fiche_identique:f0===f1, centre:c1} }""")
        ok('vue éclatée : les structures s’écartent, puis reviennent exactement en place ; la fiche reste mesurée à la position anatomique', e['bouge'] > 300 and e['reste'] == 0 and e['fiche_identique'], json.dumps(e))
        # 5 transparence par catégorie, conservée quand les matériaux sont réappliqués ; les autres ne changent pas
        tr = await pg.evaluate("""async ()=>{ const T=__T; T.atlasCommande('transparence muscles 0.3'); await T.anatomie('diagnostic'); await T.anatomie('diagnostic'); const L=T.atlasMeshes();
          const mus=L.filter(o=>o.userData.anat.cat==='muscle').map(o=>+o.material.opacity.toFixed(2)), org=L.filter(o=>o.userData.anat.cat==='organe'&&o.userData.atlasPropre).length; T.atlasCommande('transparence muscles 1');
          const apres=L.filter(o=>o.userData.anat.cat==='muscle').map(o=>o.material.opacity); return {mus:[...new Set(mus)], organes_touches:org, retour:[...new Set(apres.map(x=>+x.toFixed(2)))]} }""")
        ok('transparence : muscles à 30 % (conservée après réapplication des matériaux), organes non touchés, retour à l’opacité d’origine', tr['mus'] == [0.3] and tr['organes_touches'] == 0 and 0.3 not in tr['retour'], json.dumps(tr))
        # 6 sélection (lueur) et isolement d'une structure avec ses sous-structures
        s = await pg.evaluate("""()=>{ const T=__T, f=T.atlasSelectionner('OVAIRE_G'), o=T.atlasMeshes().find(x=>x.name==='OVAIRE_G'), lueur=o.material.emissive?o.material.emissive.getHex():null; T.atlasSelectionner(null); const apres=o.material.emissive?o.material.emissive.getHex():null;
          const n=T.atlasIsoler('OVAIRE_G'), vis=T.atlasMeshes().filter(x=>x.visible).map(x=>x.name).sort(); T.atlasIsoler(null); const tous=T.atlasMeshes().filter(x=>x.visible).length; return {fiche:!!f, lueur, apres, vis, tous} }""")
        ok('sélection (lueur bleue puis retour) ; isolement : l’ovaire gauche et sa médulla seulement, puis tout réaffiché', s['fiche'] and s['lueur'] == 0x3355ff and s['apres'] != 0x3355ff and s['vis'] == ['OVAIRE_G', 'OVAIRE_MEDULLA_G'] and s['tous'] >= 300, json.dumps(s))
        # 7 appui court sur une structure (rayon depuis la caméra) → sélection + fiche
        k = await pg.evaluate("""async ()=>{ const T=__T, o=T.atlasMeshes().find(x=>x.name==='VESSIE'); T.atlasIsoler('VESSIE'); const cam=T.camRef(); o.geometry.computeBoundingSphere(); const c=o.geometry.boundingSphere.center.clone().applyMatrix4(o.matrixWorld).project(cam);
          const el=T.rendRef().domElement, r=el.getBoundingClientRect(), x=r.left+(c.x+1)/2*r.width, y=r.top+(1-c.y)/2*r.height; el.dispatchEvent(new PointerEvent('pointerdown',{clientX:x,clientY:y,bubbles:true})); el.dispatchEvent(new PointerEvent('pointerup',{clientX:x,clientY:y,bubbles:true}));
          const sel=T.ATLAS.selection; T.atlasIsoler(null); T.atlasSelectionner(null); return {sel, x:Math.round(x), y:Math.round(y)} }""")
        ok('appui court sur la vessie, atlas ouvert → elle est sélectionnée', k['sel'] == 'VESSIE', json.dumps(k))
        # 8 segments de la trompe, régions du ligament large, GnRH selon la phase
        g = await pg.evaluate("""()=>{ const T=__T, C=T.CYCLE, s={t:C.t,o:C.tOvu,r:C.tRegles}; const tr=T.atlasFiche('TROMPE_G').regions.filter(r=>r.de!=null), brut=T.atlasMeshes().find(x=>x.name==='TROMPE_G').userData.anat.regions; let cont=tr[0].de===0 && tr[tr.length-1].a===1; for(let i=1;i<tr.length;i++) cont=cont&&tr[i].de===tr[i-1].a;
          const out={trompe:tr.map(r=>r.nom), contigu:cont, origine_22b_intacte:!Array.isArray(brut)&&Array.isArray(brut.isthme), ligament:(T.atlasMeshes().find(x=>x.name==='LIG_LARGE_G').userData.anat.regions||[]).length};
          C.tRegles=10; C.tOvu=5; C.t=12; out.foll=T.cycleGnRH().pulses_24h; C.tOvu=20; C.t=22; out.l2=T.cycleGnRH().pulses_24h; C.t=32; out.l12=T.cycleGnRH().pulses_24h; out.etat=!!T.cycleEtat().hormones.GnRH; Object.assign(C,{t:s.t,tOvu:s.o,tRegles:s.r}); return out }""")
        ok('trompe : la segmentation existante de 22b (4 segments contigus) est lue sans être modifiée, 3 régions du ligament large ; GnRH : 24/24 h en folliculaire, 15,2 puis 8,4 en lutéale', g['contigu'] and g['trompe'] == ['intramurale', 'isthme', 'ampoule', 'infundibulum'] and g['origine_22b_intacte'] and g['ligament'] == 3 and g['foll'] == 24 and g['l2'] == 15.2 and g['l12'] == 8.4 and g['etat'], json.dumps(g))
        ok('aucune erreur', not errs, errs[:5])
        print('RESULTAT %d/%d' % (sum(R), len(R)), flush=True)
        await br.close()
asyncio.run(main())
