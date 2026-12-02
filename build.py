#!/usr/bin/env python3
"""Assemble src/* (ordre alphabétique) en index.html. --test ajoute les accès de test (window.__T) dans _test.html."""
import sys, glob, os
d=os.path.dirname(os.path.abspath(__file__))
files=sorted(glob.glob(os.path.join(d,'src','*')))
out='\n'.join(open(f,encoding='utf-8').read() for f in files)
if '--test' in sys.argv:
    i=out.rindex('</script>')
    out=out[:i]+"\nwindow.__T={anatReseau,circEtat,circTick,CIRC,CIRC_R,reproVoies,REPRO_VOIES,fecondationSimuler,fecondationProbabiliteParJour,fecTrajectoire,fecProbabilite,fecInstantane,FEC_R,fecondationTexte,PERI,periTick,periEtat,perfusion,CYCLE_CTR,anatomie,cycleTick,CYCLE,CYCLE_P,CYCLE_R,cycleH,cycleEtat,cycleAvancer,cyclePhrase,cycleTexte,cycleSauver,cycleCharger,cycleVitesse,cycleReinitialiser,cycleGeometrie,ANATref:()=>ANAT,zoneListeJS,MORPHO,MORPHO_MAT,MORPHO_MUS,morphoTick,morphoEtat,morphoVetements,wr,wrWear,wrApply,SENS,SENS_REC,sensEntree,sensTick,sensToucher,sensPhrase,sensEtat,sensTexte,sensReinitialiser,sensSauver,sensTrajet,QCY,CY_KK,PEAU_L,PEAU_R,rendRef:()=>renderer,sunRef:()=>sun,PEAU_Q,camFit,ASSISE,SQ,assiseTick,assiseBande,LOMBO,lomboPelvien,stoolRef:()=>stool,setPose,rigRef:()=>rig,camRef:()=>camera,targetRef:()=>target,bonesRef:()=>bones,INSP,inspecter,inspFermer,inspCommande,inspYawFace,CAM,FLref:()=>({ok:FL.ok,L:+FL.L.w.toFixed(2),R:+FL.R.w.toFixed(2)}),poseCur,jigRef:()=>jig,IMPACT,musclesSauver,musclesTexte,MUSC,muscleTick,musclesEtat,musclesPhrase,muscFatigue,ANAT,anatValider,anatPostureLier,anatTestPosture,brainSample,directSample,brainCall,engineNote,engineOrder,ARCH,archiver,archRappel,garder,AREO,camZoomVers,navDeplace,VISAGE,visageRef,PEAU4K,peau4kCharger,volonteLire,volonteFaire,volonteOrdre,vieHeure,volontePhrase,parseBrain,EFFORT,effortTick,effortEtat,effortPhrase,effortIntensite,THREE,TOOLS,webSearch,webRead,runTool,compsOf,brainContext,brainState,runMission,studyOnce,CLIPS, body, groundBody, clipFlight, playGesture,target,camera,libPlay,animateFrame,skinPush,SKIN,SURF,surfUpdate,surfClosest,surfPalm,ZONES,SENSI,FCONF,touchSense,surfTriBone,SLOCK,idlePick,FOOTLOC,_bf,TLIVE,PERF,PROPS_ST,askClaude,engineList,tlPick,tlZone,bfFrame,bfAnchors,lifeRef:()=>life,lastTouch:()=>lastTouch,bacRun,BAC,runCodeTool,amelVeille,amelProps,amelApply,amelUndo,amelVers,GLIB,GLB_EXPR,PRESETS,vrmRef:()=>vrm,EAT,rawOf,gstRef:()=>gst,lipPrep,lipGo,lipEnd,lipRef:()=>lip,frVisemes,mouthSet:(v)=>{mouthOn=v;},setExpr,setEmotion,emoRef:()=>[emotion,emotionW],MONDE,mondeEtat,mondeSet,WORLD,scene,renderer,NAV,navGo,navVers,navPos,navChemin,navLibre,navStop,VIE,vieFaire,vieFin,poseRef:()=>currentPose,PILOTE,piloteEntrer,piloteSortir,piloteTick,CAMS,stage,AUTOCAM,CARTE,carteCapture,carteOuvrir,carteFermer,carteToucher,carteAller,carteTick,carteMini,carteGrande,carteOrdre};\n"+out[i:]
    open(os.path.join(d,'_test.html'),'w',encoding='utf-8').write(out)
else:
    open(os.path.join(d,'index.html'),'w',encoding='utf-8').write(out)
if '--test' not in sys.argv:
    import hashlib
    h=hashlib.sha1()
    for n in ['index.html','aiko-3d.js','clips.json','model.json']: h.update(open(os.path.join(d,n),'rb').read())
    sw=open(os.path.join(d,'sw.src.js'),encoding='utf-8').read().replace('__VERSION__',h.hexdigest()[:12])
    open(os.path.join(d,'sw.js'),'w',encoding='utf-8').write(sw)
print(len(files),'modules ->',len(out),'octets')
