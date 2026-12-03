# Test navigateur (Playwright). Usage : python3 build.py --test ; copier _test.html et les fichiers du site dans un dossier ; python3 tests/navigateur/sein_page.py DOSSIER PORT
import asyncio, http.server, threading, functools, json, time, sys
from playwright.async_api import async_playwright
ROOT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/troot'
PORT=8815
srv=http.server.ThreadingHTTPServer(('127.0.0.1',PORT),functools.partial(http.server.SimpleHTTPRequestHandler,directory=ROOT)); srv.RequestHandlerClass.log_message=lambda *a,**k:None
threading.Thread(target=srv.serve_forever,daemon=True).start()
R=[]; T0=time.time()
def ok(n,c,i=''): R.append(bool(c)); print(('✓' if c else '✗'),n,'|',i,'[%ds]'%(time.time()-T0),flush=True)
CORPS="""()=>{ const T=__T; let w=null; T.vrmRef().scene.traverse(o=>{ if(o.isSkinnedMesh&&o.name==='Body_corps') w=o }); return w }"""
async def charge(br, init=''):
    pg=await br.new_page(viewport={'width':400,'height':480}); pg.set_default_timeout(600000); errs=[]; cons=[]
    pg.on('pageerror',lambda e:errs.append(str(e)[:200])); pg.on('console', lambda m: cons.append(m.text[:200]) if m.type=='error' else None)
    await pg.add_init_script("try{localStorage.clear();localStorage.setItem('aiko.vie','0');localStorage.setItem('aiko.peau4k','0')}catch(_){};window.__noSeinLod=1;"+init)   # on mesure le maillage affiné (le niveau de détail de loin le remplace selon la caméra et le moment)
    await pg.goto('http://127.0.0.1:%d/_test.html'%PORT)
    for _ in range(150):
        await pg.wait_for_timeout(1000)
        if await pg.evaluate("!!(window.__T&&window.__T.vrmRef()&&__T.SURF.ok)"): break
    await pg.wait_for_timeout(3000)
    return pg, errs, cons
async def main():
    async with async_playwright() as pw:
        br=await pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        ref, _, _ = await charge(br, "window.__noSeinRaff=1;")
        base=await ref.evaluate("()=>{ const w=("+CORPS+")(); const g=w.geometry, P=g.attributes.position, S=g.attributes.skinWeight, J=g.attributes.skinIndex; const n=P.count, p=[], s=[]; for(let i=0;i<n;i++){ p.push(+P.getX(i).toFixed(6),+P.getY(i).toFixed(6),+P.getZ(i).toFixed(6)); s.push(J.getX(i), +S.getX(i).toFixed(4)) } const A=window.__AREO; return {n, p, s, c:[A.uNL.value.toArray(), A.uNR.value.toArray()]} }")
        await ref.close()
        pg, errs, cons = await charge(br)
        r=await pg.evaluate("(b)=>{ const w=("+CORPS+")(); const g=w.geometry, P=g.attributes.position, S=g.attributes.skinWeight, J=g.attributes.skinIndex, N=g.attributes.normal, I=g.index.array; const n0=b.n, n=P.count; const C=b.c;"
          "const dmin=(x,y,z)=>Math.min(...C.map(c=>Math.hypot(x-c[0],y-c[1],z-c[2]))); const AR_=window.__AREO, anneauZ=(x,y,z)=>!!window.__anneau&&window.__anneau.it>0&&[[AR_.uNL.value,AR_.uAxL.value],[AR_.uNR.value,AR_.uAxR.value]].some(([c,A])=>{ const dx=x-c.x,dy=y-c.y,dz=z-c.z,h=dx*A.x+dy*A.y+dz*A.z; return h>=-0.245&&h<=0.035&&Math.hypot(dx-h*A.x,dy-h*A.y,dz-h*A.z)<0.13; }); let diffLoin=0, diffPoids=0, testes=0, ecartMax=0;"
          "for(let i=0;i<n0;i++){ const x=b.p[3*i],y=b.p[3*i+1],z=b.p[3*i+2]; if(dmin(x,y,z)<0.045||anneauZ(x,y,z)) continue; testes++; { const e=Math.hypot(P.getX(i)-x,P.getY(i)-y,P.getZ(i)-z); if(e>3e-5) diffLoin++; ecartMax=Math.max(ecartMax,e) } if(J.getX(i)!==b.s[2*i]||Math.abs(S.getX(i)-b.s[2*i+1])>2e-3) diffPoids++ }"
          "let somme=0, mauvaisPoids=0; for(let i=n0;i<n;i++){ const t=S.getX(i)+S.getY(i)+S.getZ(i)+S.getW(i); if(Math.abs(t-1)>0.01) mauvaisPoids++ }"
          "let replies=0, eclats=0, tri=0; const v=(i)=>[P.getX(i),P.getY(i),P.getZ(i)]; for(let t=0;t<I.length;t+=3){ const a=I[t],bb=I[t+1],c=I[t+2]; const A=v(a),B=v(bb),Cc=v(c); if(dmin(...A)>0.04) continue; tri++; const u=[B[0]-A[0],B[1]-A[1],B[2]-A[2]], q=[Cc[0]-A[0],Cc[1]-A[1],Cc[2]-A[2]]; const f=[u[1]*q[2]-u[2]*q[1],u[2]*q[0]-u[0]*q[2],u[0]*q[1]-u[1]*q[0]]; const m=[0,0,0]; for(const k of [a,bb,c]){ m[0]+=N.getX(k); m[1]+=N.getY(k); m[2]+=N.getZ(k) } if(f[0]*m[0]+f[1]*m[1]+f[2]*m[2]<0){ if(Math.hypot(...f)/2<3e-8) eclats++; else replies++ } }"
          "const T=__T, A=window.__AREO, ax=A.uAxL.value, c=A.uNL.value; let hmax=0, rbase=0; for(let i=0;i<n;i++){ const dx=P.getX(i)-c.x,dy=P.getY(i)-c.y,dz=P.getZ(i)-c.z; const h=dx*ax.x+dy*ax.y+dz*ax.z, rr=Math.hypot(dx-h*ax.x,dy-h*ax.y,dz-h*ax.z); if(rr<0.03&&h>hmax) hmax=h; }"
          "let larg=0; for(let i=0;i<n;i++){ const dx=P.getX(i)-c.x,dy=P.getY(i)-c.y,dz=P.getZ(i)-c.z; const h=dx*ax.x+dy*ax.y+dz*ax.z, rr=Math.hypot(dx-h*ax.x,dy-h*ax.y,dz-h*ax.z); if(rr<0.03&&h>0.5*hmax) larg=Math.max(larg,rr) }"
          "w.updateMatrixWorld(true); const V=new T.THREE.Vector3(), Q=new T.THREE.Vector3(); w.getVertexPosition(0,V); let loinMax=0; const cw=w.getVertexPosition((()=>{ let bi=0,bd=9; for(let i=0;i<n0;i++){ const d=Math.hypot(P.getX(i)-c.x,P.getY(i)-c.y,P.getZ(i)-c.z); if(d<bd){bd=d;bi=i} } return bi })(), new T.THREE.Vector3()).applyMatrix4(w.matrixWorld);"
          "for(let i=n0;i<n;i+=7){ w.getVertexPosition(i,Q).applyMatrix4(w.matrixWorld); const d=Math.min(Q.distanceTo(cw), 9); } let horsPlace=0; for(let i=n0;i<n;i+=3){ w.getVertexPosition(i,Q).applyMatrix4(w.matrixWorld); let near=false; for(const k of [I[0]]){} if(Q.length()>3||Q.y<0.5||Q.y>2.2) horsPlace++ }"
          "return {ecart_max_mm:+(ecartMax*1000).toFixed(2), sommets_avant:n0, sommets_apres:n, sommets_loin_testes:testes, deplaces_loin:diffLoin, poids_changes_loin:diffPoids, nouveaux_poids_faux:mauvaisPoids, triangles_zone:tri, replies, eclats_retournes_moins_0_03mm2:eclats, mamelon_haut_mm:+(hmax*1000).toFixed(1), mamelon_demi_largeur_mm:+(larg*1000).toFixed(1), hors_place:horsPlace} }", base)
        ok('affinage : sommets d’origine intacts loin des mamelons (poids d’os identiques, ≤ 1 mm là où l’ancien petit téton est lissé), nouveaux sommets aux poids complets', r['ecart_max_mm']<=1.0 and r['poids_changes_loin']==0 and r['nouveaux_poids_faux']==0 and r['hors_place']==0 and r['sommets_apres']>r['sommets_avant'], json.dumps({k:r[k] for k in ('sommets_avant','sommets_apres','sommets_loin_testes','deplaces_loin','ecart_max_mm','poids_changes_loin','nouveaux_poids_faux','hors_place')}))
        ok('triangles repliés visibles autour des mamelons : pas plus que le maillage d’origine (2) ; éclats < 0,03 mm² comptés à part', r['replies']<=2 and r['triangles_zone']>5000, json.dumps({k:r[k] for k in ('triangles_zone','replies','eclats_retournes_moins_0_03mm2')}))
        ok('mamelon gonflé (demandé) : plus haut et plus plein que l’ancien (14,2 mm, demi-largeur 9,7 mm), sur une aréole en dôme', 20.0<=r['mamelon_haut_mm']<=24.0 and 9.5<=r['mamelon_demi_largeur_mm']<=12.5, json.dumps({k:r[k] for k in ('mamelon_haut_mm','mamelon_demi_largeur_mm')}))
        # image : plus de tache noire au bout du mamelon (vue de face, 12 cm)
        im=await pg.evaluate("""async()=>{ const T=__T; window.__noautocam=1; window.__nogest=1; window.__noCamMur=1; T.AUTOCAM.hold=true; document.querySelector('.controls').style.visibility='hidden'; document.querySelector('header').style.visibility='hidden';
          let w=null; T.vrmRef().scene.traverse(o=>{ if(o.isSkinnedMesh&&o.name==='Body_corps') w=o }); const A=window.__AREO, c=A.uNL.value, ax=A.uAxL.value, P=w.geometry.attributes.position; let b=-1,bh=-1; for(let k=0;k<P.count;k++){ const dx=P.getX(k)-c.x,dy=P.getY(k)-c.y,dz=P.getZ(k)-c.z; const h=dx*ax.x+dy*ax.y+dz*ax.z, rr=Math.hypot(dx-h*ax.x,dy-h*ax.y,dz-h*ax.z); if(rr<0.0015&&h>bh){bh=h;b=k} }
          w.updateMatrixWorld(true); const p=w.getVertexPosition(b,new T.THREE.Vector3()).applyMatrix4(w.matrixWorld); const t=T.targetRef(), C=T.CAM; const yaw=Math.atan2(p.x-t.x,p.z-t.z)*0.3; C.yaw=yaw; C.pitch=0; const rx=Math.cos(yaw), rz=-Math.sin(yaw), fx=Math.sin(yaw), fz=Math.cos(yaw); C.dist=(p.x-t.x)*fx+(p.z-t.z)*fz+0.12; C.px=(p.x-t.x)*rx+(p.z-t.z)*rz; C.py=p.y-t.y; for(const k of ['yaw','pitch','dist','px','py']) T.CAMS[k]=C[k];
          await new Promise(r=>setTimeout(r,3500)); const cv=T.rendRef().domElement; T.rendRef().render(T.scene, T.camRef()); const g=document.createElement('canvas'); g.width=cv.width; g.height=cv.height; const x=g.getContext('2d'); x.drawImage(cv,0,0); const v=p.clone().project(T.camRef()); const cx=Math.round((v.x+1)/2*cv.width), cy=Math.round((1-v.y)/2*cv.height);
          const lum=(X,Y,R)=>{ const d=x.getImageData(X-R,Y-R,2*R+1,2*R+1).data; let s=0,mn=1e9,n=0; for(let i=0;i<d.length;i+=4){ const l=0.2126*d[i]+0.7152*d[i+1]+0.0722*d[i+2]; s+=l; mn=Math.min(mn,l); n++ } return [s/n,mn] };
          const sc=cv.width/400; const [mbout, minbout]=lum(cx,cy,Math.round(4*sc)); const [mareo]=lum(cx+Math.round(60*sc),cy,Math.round(12*sc)); window.__img=g.toDataURL('image/png'); return {bout_moy:+mbout.toFixed(0), bout_min:+minbout.toFixed(0), areole_moy:+mareo.toFixed(0)} }""")
        import base64
        d=await pg.evaluate('()=>window.__img'); open('/tmp/sein_test_img.png','wb').write(base64.b64decode(d.split(',')[1]))
        ok('image : plus de tache noire au sommet du mamelon (point le plus sombre du sommet ≥ 40 % de l’aréole ; l’ombre sous le mamelon est normale)', im['bout_min']>=0.4*im['areole_moy'], json.dumps(im))
        # innervation : le toucher est rattaché au mamelon / à l'aréole / au sein, avec ses nerfs et ses récepteurs ; le réflexe suit
        nv=await pg.evaluate("""async()=>{ const T=__T, TH=T.THREE, m=T.TETON.mesh; m.updateMatrixWorld(); const a=m.getVertexPosition(T.TETON.tips[0],new TH.Vector3()).applyMatrix4(m.matrixWorld), b=m.getVertexPosition(T.TETON.tips[1],new TH.Vector3()).applyMatrix4(m.matrixWorld);
          const dir=a.clone().sub(b).normalize(); const up=new TH.Vector3(0,1,0); const p3=a.clone().addScaledVector(up,0.03), p10=a.clone().addScaledVector(up,0.11);
          const terr=[T.sensSeinTerr('poitrine',a), T.sensSeinTerr('poitrine',p3), T.sensSeinTerr('poitrine',p10), T.sensSeinTerr('poitrine',b)];
          T.SENS.file.length=0; const s={force:0.3, vitesse_cm_s:3, plaisir:0.2, douleur:0, chatouille:0, frisson:0}; T.sensToucher('toi','poitrine',s,a); const f=T.SENS.file.map(x=>({terr:x.terr, rec:x.rec, nerf:x.nerf||null, lat_ms:+(x.lat*1000).toFixed(1)}));
          window.__erec=undefined; T.SEIN_REF.e=0; for(let i=0;i<120;i++){ T.sensToucher('toi','poitrine',s,a); T.sensTick(0.05) } const e=T.SEIN_REF.e, u=T.AREO.uErec.value; const nvm=T.sensInnervation(terr[0]);
          return {terr, recepteurs:f, reflexe:+e.toFixed(3), uniforme:+u.toFixed(3), nerfs_mamelon:nvm&&nvm.racines} }""")
        recs=[x['rec'] for x in nv['recepteurs']]
        ok('nerfs : un toucher est rattaché au mamelon, à l’aréole ou au reste du sein, du bon côté (gauche/droite)', nv['terr'][0].startswith('mamelon') and nv['terr'][1].startswith('areole') and nv['terr'][2].startswith('sein') and nv['terr'][3].startswith('mamelon') and nv['terr'][0].split()[1]!=nv['terr'][3].split()[1], json.dumps(nv['terr']))
        ok('nerfs : mamelon = T4 (rameau cutané latéral), récepteurs Merkel + Ruffini (+ C-tactiles), JAMAIS Meissner ; délai ≈ 0,5 m / 55 m/s', 'meissner' not in recs and 'merkel' in recs and 'ruffini' in recs and all((x['nerf'] or '').startswith('T4') for x in nv['recepteurs']) and all(13<=x['lat_ms']<=15 for x in nv['recepteurs'] if x['rec'] in ('merkel','ruffini')), json.dumps(nv['recepteurs']))
        ok('réflexe : un toucher léger et continu du mamelon contracte l’aréole (rendu : froncement) en quelques secondes', nv['reflexe']>0.2 and abs(nv['uniforme']-nv['reflexe'])<1e-6, json.dumps({k:nv[k] for k in ('reflexe','uniforme','nerfs_mamelon')}))
        an=await pg.evaluate("()=>window.__anneau||null")
        ok('anneau autour de l’aréole lissé (bande de 45 à 125 mm) : volume rendu à l’identique (|ΔV| < 1 cm³), déplacement ≤ 6 mm', an and an['it']>0 and abs(an['dV_cm3'])<1 and an['depl_mm']<=6, json.dumps(an))
        ok('aucune erreur de page ni de shader', not errs and not [c for c in cons if 'shader' in c.lower() or 'webgl' in c.lower()], json.dumps((errs+cons)[:3]))
        await br.close()
    print('RESULTAT %d/%d'%(sum(R),len(R)))
asyncio.run(main())
