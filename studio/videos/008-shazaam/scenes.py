"""Cassette vidéo 3D originale (sans marque) : tourne lentement, bobines qui défilent. usage : k7.py sortie debut fin L H ech mode"""
import sys,os,math; sys.path.insert(0,"/tmp/studio/bpyenv")
import bpy
O,a,b,L,H,E,MODE=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),int(sys.argv[4]),int(sys.argv[5]),int(sys.argv[6]),sys.argv[7]; os.makedirs(O,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; S.render.engine="CYCLES"; S.cycles.samples=E; S.cycles.use_denoising=True; S.cycles.max_bounces=5; S.render.resolution_x=L; S.render.resolution_y=H; S.view_settings.view_transform="AgX"; S.render.threads_mode="FIXED"; S.render.threads=2
def mat(n,c,r=.4,m=0,t=0,e=None):
    M=bpy.data.materials.new(n); M.use_nodes=True; B=M.node_tree.nodes["Principled BSDF"]; B.inputs["Base Color"].default_value=(*c,1); B.inputs["Roughness"].default_value=r; B.inputs["Metallic"].default_value=m
    if t: B.inputs["Transmission Weight"].default_value=t
    if e: B.inputs["Emission Color"].default_value=(*e[0],1); B.inputs["Emission Strength"].default_value=e[1]
    return M
noir=mat("noir",(.012,.012,.014),.33); gris=mat("gris",(.010,.010,.012),.55); blanc=mat("blanc",(.95,.93,.86),.4); band=mat("band",(.12,.055,.03),.25); etq=mat("etq",(.62,.57,.45),.75); vit=mat("vit",(.93,.94,.95),.05,0,1.); vit.node_tree.nodes["Principled BSDF"].inputs["IOR"].default_value=1.22; lig=mat("lig",(.30,.07,.05),.8); lig2=mat("lig2",(.05,.07,.16),.7)
# étiquette vieillie
nt=etq.node_tree; no=nt.nodes.new("ShaderNodeTexNoise"); no.inputs["Scale"].default_value=6; no.inputs["Detail"].default_value=8; ra=nt.nodes.new("ShaderNodeValToRGB"); ra.color_ramp.elements[0].color=(.36,.29,.19,1); ra.color_ramp.elements[1].color=(.68,.63,.51,1); tc=nt.nodes.new("ShaderNodeTexCoord"); nt.links.new(tc.outputs["Object"],no.inputs["Vector"]); no.inputs["Scale"].default_value=1.1; ra.color_ramp.elements[0].position=.25; ra.color_ramp.elements[1].position=.62; nt.links.new(no.outputs[0],ra.inputs[0]); nt.links.new(ra.outputs[0],nt.nodes["Principled BSDF"].inputs["Base Color"])
# bande enroulée : fins anneaux ; plastique : grain et rayures
nt=band.node_tree; wv=nt.nodes.new("ShaderNodeTexWave"); wv.wave_type="RINGS"; wv.rings_direction="Z"; wv.inputs["Scale"].default_value=9; wv.inputs["Distortion"].default_value=.6; tc=nt.nodes.new("ShaderNodeTexCoord"); nt.links.new(tc.outputs["Object"],wv.inputs["Vector"]); ra=nt.nodes.new("ShaderNodeValToRGB"); ra.color_ramp.elements[0].color=(.07,.032,.018,1); ra.color_ramp.elements[1].color=(.17,.085,.05,1); nt.links.new(wv.outputs[0],ra.inputs[0]); nt.links.new(ra.outputs[0],nt.nodes["Principled BSDF"].inputs["Base Color"])
nt=noir.node_tree; no=nt.nodes.new("ShaderNodeTexNoise"); no.inputs["Scale"].default_value=26; no.inputs["Detail"].default_value=6; tc=nt.nodes.new("ShaderNodeTexCoord"); nt.links.new(tc.outputs["Object"],no.inputs["Vector"]); bu=nt.nodes.new("ShaderNodeBump"); bu.inputs["Strength"].default_value=.10; bu.inputs["Distance"].default_value=.02; nt.links.new(no.outputs[0],bu.inputs["Height"]); nt.links.new(bu.outputs[0],nt.nodes["Principled BSDF"].inputs["Normal"]); ra=nt.nodes.new("ShaderNodeValToRGB"); ra.color_ramp.elements[0].color=(.26,.26,.26,1); ra.color_ramp.elements[1].color=(.52,.52,.52,1); n2=nt.nodes.new("ShaderNodeTexNoise"); n2.inputs["Scale"].default_value=1.7; n2.inputs["Detail"].default_value=9; nt.links.new(tc.outputs["Object"],n2.inputs["Vector"]); nt.links.new(n2.outputs[0],ra.inputs[0]); nt.links.new(ra.outputs[0],nt.nodes["Principled BSDF"].inputs["Roughness"])
R=bpy.data.objects.new("R",None); S.collection.objects.link(R)
def boite(n,x,y,z,sx,sy,sz,m,bv=.03):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z)); o=bpy.context.object; o.name=n; o.scale=(sx,sy,sz); bpy.ops.object.transform_apply(scale=True)
    if bv: q=o.modifiers.new("b","BEVEL"); q.width=bv; q.segments=4
    o.data.materials.append(m); o.parent=R; return o
# corps 18,7 x 10,2 x 2,5 (échelle /2)
c=boite("corps",0,0,0,9.35,5.1,1.25,noir,.10)
for x in (-2.25,2.25):
    t=boite("trou",x,.25,.60,2.9,2.55,.62,gris,0); t.hide_render=True; md=c.modifiers.new("t","BOOLEAN"); md.object=t; md.operation="DIFFERENCE"
bob=[]
for x,r in ((-2.25,1.18),(2.25,.78)):
    e=bpy.data.objects.new("e",None); S.collection.objects.link(e); e.location=(x,.25,.36); e.parent=R; bob.append(e)
    bpy.ops.mesh.primitive_cylinder_add(vertices=96,radius=r,depth=.26,location=(0,0,0)); o=bpy.context.object; o.data.materials.append(band); o.parent=e; bpy.ops.object.shade_smooth_by_angle() if hasattr(bpy.ops.object,"shade_smooth_by_angle") else None
    bpy.ops.mesh.primitive_cylinder_add(vertices=64,radius=.60,depth=.36,location=(0,0,.02)); o=bpy.context.object; o.data.materials.append(blanc); o.parent=e
    for k in range(6): w=k*math.pi/3; bpy.ops.mesh.primitive_cube_add(size=1,location=(.44*math.cos(w),.44*math.sin(w),.20)); o=bpy.context.object; o.scale=(.20,.07,.08); o.rotation_euler=(0,0,w); o.data.materials.append(blanc); o.parent=e
    bpy.ops.mesh.primitive_cylinder_add(vertices=48,radius=.30,depth=.40,location=(0,0,.04)); o=bpy.context.object; o.data.materials.append(gris); o.parent=e
boite("vitre",0,.25,.60,7.6,2.7,.03,vit,0)
boite("etiq",0,.25,.63,1.35,2.55,.006,etq,0); boite("etiq2",0,1.95,.628,7.6,.62,.006,etq,0)
for y in (1.05,.65,.25,-.15,-.55): boite("l",0,y,.6345,1.15,.014,.002,lig2,0)
boite("l",0,1.32,.6345,1.35,.05,.002,lig,0); boite("l",0,1.86,.6325,7.1,.014,.002,lig2,0); boite("l",-3.65,1.95,.6325,.05,.62,.002,lig,0)
for i in range(16): boite("n",-4.2+.12*i-.0,-2.2,.62,.04,.5,.03,gris,0); boite("n",2.4+.12*i,-2.2,.62,.04,.5,.03,gris,0)
bpy.ops.mesh.primitive_plane_add(size=60,location=(0,0,-.66)); p=bpy.context.object; table=mat("table",(.030,.020,.014),.38); p.data.materials.append(table); nt=table.node_tree; no=nt.nodes.new("ShaderNodeTexNoise"); no.inputs["Scale"].default_value=1.4; no.inputs["Detail"].default_value=10; mp=nt.nodes.new("ShaderNodeMapping"); tc=nt.nodes.new("ShaderNodeTexCoord"); mp.inputs["Scale"].default_value=(1,9,1); nt.links.new(tc.outputs["Object"],mp.inputs[0]); nt.links.new(mp.outputs[0],no.inputs["Vector"]); ra=nt.nodes.new("ShaderNodeValToRGB"); ra.color_ramp.elements[0].color=(.012,.008,.006,1); ra.color_ramp.elements[1].color=(.075,.048,.030,1); nt.links.new(no.outputs[0],ra.inputs[0]); nt.links.new(ra.outputs[0],nt.nodes["Principled BSDF"].inputs["Base Color"])

import random; rd=random.Random(5)
bois=mat("bois",(.10,.055,.03),.5); 
nt=bois.node_tree; no=nt.nodes.new("ShaderNodeTexNoise"); no.inputs["Scale"].default_value=1.2; no.inputs["Detail"].default_value=10; mp=nt.nodes.new("ShaderNodeMapping"); tc=nt.nodes.new("ShaderNodeTexCoord"); mp.inputs["Scale"].default_value=(.5,6,9); nt.links.new(tc.outputs["Object"],mp.inputs[0]); nt.links.new(mp.outputs[0],no.inputs["Vector"]); ra=nt.nodes.new("ShaderNodeValToRGB"); ra.color_ramp.elements[0].color=(.045,.022,.012,1); ra.color_ramp.elements[1].color=(.17,.095,.05,1); nt.links.new(no.outputs[0],ra.inputs[0]); nt.links.new(ra.outputs[0],nt.nodes["Principled BSDF"].inputs["Base Color"])
def cube(x,y,z,sx,sy,sz,m,bv=.03,rz=0,ry=0,P=None):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z)); o=bpy.context.object; o.scale=(sx,sy,sz); bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.rotation_euler=(0,ry,rz)
    if bv: q=o.modifiers.new("b","BEVEL"); q.width=bv; q.segments=3
    o.data.materials.append(m); o.parent=P; return o
CO=[(.12,.018,.014),(.018,.032,.085),(.30,.25,.17),(.17,.085,.018),(.014,.055,.042),(.06,.018,.07),(.34,.32,.28),(.013,.013,.015),(.013,.013,.015),(.013,.013,.015),(.05,.05,.055)]
MC=[mat("j",c_,.38) for c_ in CO]; ET=[mat("e",c_,.7) for c_ in ((.42,.37,.27),(.30,.10,.06),(.09,.13,.22),(.36,.27,.09),(.40,.38,.34))]
if MODE in("rayon","vide"):
    for o in list(S.collection.objects): 
        if o.parent==R or o==R or (o.parent and o.parent.parent==R): o.hide_render=True
    p.hide_render=True
    for z in (0,6.4,-6.4): cube(0,0,z-.2,60,6,.4,bois,.04)
    cube(0,3.1,0,60,.2,20,bois,0)
    for z in (0,6.4,-6.4):
        x=-26
        while x<26:
            e=rd.choice((1.25,1.25,1.35)); 
            if MODE=="vide" and z==0 and x>-3.2 and x<5.2:
                if x<-2.2: pass
                elif x>1.2 and x<1.2+0: pass
                x+=e
                continue
            inc=rd.choice((0,0,0,0,.03,-.02)); h=rd.choice((9.35,9.35,9.7))*.52; m=rd.choice(MC); y=-.6+rd.uniform(-.18,.12)
            cube(x+e/2,y,z+h/2,e*.96,4.6*.6+1.6,h,m,.05,0,inc)
            if rd.random()<.85: cube(x+e/2,y-2.2,z+h*.5+rd.uniform(-.2,.4),e*.74,.03,h*rd.choice((.5,.7,.35)),rd.choice(ET+[etq,etq]),0,0,inc); 
            for q in range(rd.choice((0,1,2))): cube(x+e/2+rd.uniform(-.1,.1),y-2.22,z+h*.45+q*.35,e*.5,.02,.03,lig2,0,0,inc)
            x+=e+rd.choice((0,0,.02,.06))
    if MODE=="vide":   # trace propre dans la poussière
        pous=mat("pous",(.21,.185,.155),1.); nt=pous.node_tree; no=nt.nodes.new("ShaderNodeTexNoise"); no.inputs["Scale"].default_value=2.2; no.inputs["Detail"].default_value=15; mx=nt.nodes.new("ShaderNodeValToRGB"); mx.color_ramp.elements[0].position=.36; mx.color_ramp.elements[1].position=.72; tc=nt.nodes.new("ShaderNodeTexCoord"); nt.links.new(tc.outputs["Object"],no.inputs["Vector"]); nt.links.new(no.outputs[0],mx.inputs[0]); mx.color_ramp.elements[0].color=(.42,.42,.42,1); mx.color_ramp.elements[1].color=(.74,.74,.74,1); nt.links.new(mx.outputs[0],nt.nodes["Principled BSDF"].inputs["Alpha"])
        for (x0,x1,y0,y1) in ((-3.2,.4,-3,2.9),(1.72,9,-3,2.9),(.4,1.72,-3,-2.75),(.4,1.72,1.75,2.9)): cube((x0+x1)/2,(y0+y1)/2,.012,x1-x0,y1-y0,.012,pous,0)
if MODE=="carton":
    R.location=(-.6,0,1.1); R.rotation_euler=(.05,0,.12); ka=mat("ka",(.34,.21,.11),.85)
    for (x,y,sx,sy) in ((0,3.9,13,.12),(0,-3.9,13,.12),(-6.5,0,.12,7.9),(6.5,0,.12,7.9)): cube(x,y,1.7,sx,sy,4.7,ka,.02)
    cube(0,0,-.5,13,7.8,.1,ka,0); f1=cube(0,5.4,4.3,13,3.2,.1,ka,.02); f1.rotation_euler=(.5,0,0); f2=cube(-8.1,0,4.2,3.4,7.8,.1,ka,.02); f2.rotation_euler=(0,-.35,0); f3=cube(8.1,0,4.2,3.4,7.8,.1,ka,.02); f3.rotation_euler=(0,.35,0)
    for o in [o for o in S.collection.objects if o.parent==R and o.type=="MESH"][:0]: pass
    # seconde cassette dessous, décalée
    k2=cube(.9,-.9,.05,9.35,5.1,1.2,noir,.1,-.18); cube(.9,-.9,.66,1.35,2.5,.01,etq,0,-.18)
if MODE in("tele","tele2"):
    for o in list(S.collection.objects):
        if o==p: continue
        if o.type in("MESH","EMPTY"): o.hide_render=True
    p.hide_render=True
    coq=mat("coq",(.030,.029,.030),.42); coq2=mat("coq2",(.10,.095,.085),.5); mur=mat("mur",(.13,.12,.105),.9); sol=mat("sol",(.05,.035,.028),.8); ecr=mat("ecr",(0,0,0),.1,0,0,((.55,.72,1),0 if "sans" in sys.argv else 3.4))
    nt=mur.node_tree; no=nt.nodes.new("ShaderNodeTexNoise"); no.inputs["Scale"].default_value=.35; no.inputs["Detail"].default_value=9; ra=nt.nodes.new("ShaderNodeValToRGB"); ra.color_ramp.elements[0].color=(.07,.065,.055,1); ra.color_ramp.elements[1].color=(.17,.155,.13,1); tc=nt.nodes.new("ShaderNodeTexCoord"); nt.links.new(tc.outputs["Object"],no.inputs["Vector"]); nt.links.new(no.outputs[0],ra.inputs[0]); nt.links.new(ra.outputs[0],nt.nodes["Principled BSDF"].inputs["Base Color"])
    cube(0,9,8,90,.4,60,mur,0); cube(0,0,-9.2,90,60,.4,sol,0)
    cube(0,2,-5.2,26,9,7.6,bois,.12); cube(0,-2.6,-1.35,26.4,.5,.35,bois,.05)             # meuble
    cube(0,1.6,6.6,15.4,7.6,13.6,coq,.5); cube(0,4.8,6.6,12,6,10.6,coq,1.2)                # téléviseur
    fr=cube(0,-2.35,7.5,14.6,.9,11.2,coq2,.35); tr=cube(0,-2.7,7.5,12.2,2.2,9.15,coq,.55); tr.hide_render=True; md=fr.modifiers.new("t","BOOLEAN"); md.object=tr; md.operation="DIFFERENCE"
    t3=fr.copy(); 
    md=[o for o in S.collection.objects if o.type=="MESH" and abs(o.location.y-1.6)<.01 and abs(o.location.z-6.6)<.01][0].modifiers.new("t","BOOLEAN"); md.object=tr; md.operation="DIFFERENCE"
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96,ring_count=64,radius=1,location=(0,-1.05,7.5)); es=bpy.context.object; es.scale=(8.4,1.25,6.4); bpy.ops.object.shade_smooth(); es.data.materials.append(ecr); bt=cube(0,-1.5,7.5,12.5,4,9.4,ecr,0); bt.hide_render=True; md=es.modifiers.new('i','BOOLEAN'); md.object=bt; md.operation='INTERSECT'; es.modifiers.move(0,0)
    for i in range(5): cube(-4.6+i*1.1,-2.75,.95,.62,.16,.28,coq2,.05)
    bpy.ops.mesh.primitive_cylinder_add(radius=.42,depth=.3,location=(5.4,-2.8,.95),rotation=(math.pi/2,0,0)); bpy.context.object.data.materials.append(coq2)
    cube(3.2,-2.78,.95,.12,.06,.12,mat("led",(0,0,0),.4,0,0,((1,.06,.03),9)),0)
    cube(0,1.6,-.62,14.6,7.4,1.05,coq,.10); cube(-2.4,-2.12,-.5,6.4,.06,.42,noir,.02); cube(4.4,-2.13,-.55,2.2,.05,.38,mat("aff",(0,0,0),.4,0,0,((.12,1,.55),0.02)),0)   # magnétoscope
    for k_,(x,rz) in enumerate(((-10.6,.12),(-10.4,-.05),(-10.7,.03))): cube(x,-.4,-.60+k_*1.27,4.9,8.6*.55,1.2,MC[(7,2,0)[k_]],.05,rz); cube(x-.0,-2.82,-.60+k_*1.27,3.2,.03,.7,etq,0,rz)

if MODE in("allee","mur","magneto","pile"):
    for o in list(S.collection.objects):
        if o.type in("MESH","EMPTY"): o.hide_render=True
    def lum(x,y,z,sx,sy,f,c,rx=0): 
        l=bpy.data.lights.new("a","AREA"); l.shape="RECTANGLE"; l.size=sx; l.size_y=sy; l.energy=f; l.color=c; q=bpy.data.objects.new("a",l); S.collection.objects.link(q); q.location=(x,y,z); q.rotation_euler=(rx,0,0); return q
if MODE=="allee":   # vidéoclub la nuit : une allée entre deux murs de cassettes
    lin=mat("lin",(.05,.045,.042),.22); pl=mat("pl",(.10,.10,.105),.9); neon=mat("neon",(0,0,0),.4,0,0,((.80,.92,1),5)); prt=mat("prt",(0,0,0),.4,0,0,((1,.62,.30),1.6))
    cube(0,30,-.2,60,120,.4,lin,0); cube(0,30,24,60,120,.4,pl,0)
    for y in (0,16,48): cube(0,y,23.4,1.2,9,.3,neon,0)
    for y in (0,16,48): lum(0,y,23,2,9,1500,(.80,.92,1))
    cube(0,79,12,60,.4,26,mur if "mur" in globals() else pl,0); cube(0,78.6,7.5,8,.3,15,prt,0); cube(0,78.3,7.5,.4,.3,15,noir,0); cube(0,78.3,11,8,.3,.35,noir,0); lum(0,70,9,8,14,900,(1,.62,.3),-1.57)
    for sg in (-1,1):
        cube(sg*13.6,30,9,.5,92,18.4,bois,0)
        for k in range(5):
            z=.6+k*3.6; X=sg*(12.2-k*0.0); cube(X,30,z-.25,3.2,92,.3,bois,.03); y=-14
            while y<75:
                w=2.35; m=rd.choice(MC); vide_=(sg==1 and k==2 and 1.5<y<3.9)
                if not vide_:
                    o=cube(X-sg*.2,y+w/2,z+1.55,.95,w*.94,3.1,m,.04)
                    if rd.random()<.92:
                        q=cube(X-sg*.68,y+w/2,z+rd.choice((2.1,1.8)),.02,w*rd.uniform(.6,.86),rd.choice((1.3,.8,1.7)),rd.choice(ET),0)
                        for h_ in range(rd.choice((1,2))): q=cube(X-sg*.68,y+w/2,z+.35+h_*.28,.02,w*rd.uniform(.35,.65),.10,rd.choice((ET[4],ET[3])),0)
                y+=w+rd.choice((0,.05,.1))
    S.view_settings.exposure=.2
if MODE=="mur":   # mur de téléviseurs
    coq=mat("coq",(.032,.031,.032),.4); coq2=mat("coq2",(.09,.085,.078),.5); ecr=mat("ecr",(0,0,0),.1,0,0,((.60,.76,1),3.2)); cube(0,9,12,120,.4,70,mat("m2",(.05,.05,.052),.9),0)
    for i in range(5):
        for j in range(3):
            x=(i-2)*16+rd.uniform(-.4,.4); z=j*13+6; cube(x,3.4,z,15.2,6,12.4,coq,.6)
            for (dx,dz,sx,sz) in ((0,5.55,15,1.2),(0,-5.35,15,1.6),(-7,0,1.2,12.2),(7,0,1.2,12.2)): cube(x+dx,.2,z+dz,sx,1.0,sz,coq2,.2)
            bpy.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=40,radius=1,location=(x,1.0,z+.1)); es=bpy.context.object; es.scale=(10.2,1.0,7.9); bpy.ops.object.shade_smooth(); es.data.materials.append(ecr); bt=cube(x,.4,z+.1,12.9,4,9.8,ecr,0); bt.hide_render=True; md=es.modifiers.new("i","BOOLEAN"); md.object=bt; md.operation="INTERSECT"
    lum(-20,-40,34,20,14,9000,(1,.68,.42),.75); lum(30,-34,20,14,14,5200,(.42,.6,1),.9); cube(0,2,-1,90,14,1.2,bois,.05); cube(0,-20,-1.4,120,60,.3,mat("sm",(.03,.03,.032),.16),0)
if MODE=="magneto":   # cassette avalée par le magnétoscope
    coq=mat("coq",(.030,.030,.032),.33); coq2=mat("coq2",(.075,.072,.070),.36,.4); led=mat("led",(0,0,0),.4,0,0,((.10,1,.72),4)); rg=mat("rg",(0,0,0),.4,0,0,((1,.07,.03),8)); trou=mat("trou",(.002,.002,.002),.9)
    cube(0,5,-1.2,70,34,.6,bois,.05); cube(0,14,10,90,.4,40,mat("m3",(.06,.055,.05),.9),0)
    cube(0,5,-.6,27,9.4,.5,coq,.1); cube(0,5,4.0,27,9.4,1.4,coq,.15); cube(-10.8,5,1.7,5.4,9.4,4.2,coq,.1); cube(8.0,5,1.7,11,9.4,4.2,coq,.1); cube(-2.7,8.6,1.7,11,1,4.2,trou,0); cube(-2.8,5,.15,10.8,9,1.0,coq,.05); cube(-2.8,5,2.95,10.8,9,1.2,coq,.05)
    cube(8.0,.27,2.35,8.2,.10,1.5,trou,.05)
    SEG={"0":"abcdef","1":"bc","2":"abged","9":"abcdfg"}
    def seg(x,z,n):
        for s_ in SEG[n]:
            dx,dz,sx,sz={"a":(0,.45,.42,.09),"b":(.24,.23,.09,.38),"c":(.24,-.23,.09,.38),"d":(0,-.45,.42,.09),"e":(-.24,-.23,.09,.38),"f":(-.24,.23,.09,.38),"g":(0,0,.42,.09)}[s_]; cube(x+dx,.2,z+dz,sx,.04,sz,led,0)
    for x,n in ((6.0,"1"),(7.0,"2"),(8.5,"0"),(9.5,"0")): seg(x,2.35,n)
    cube(7.75,.2,2.55,.1,.04,.1,led,0); cube(7.75,.2,2.15,.1,.04,.1,led,0)
    for i in range(6): cube(4.6+i*1.35,.2,.75,1.0,.25,.42,coq2,.06)
    cube(-11,.2,2.6,2.2,.25,1.1,coq2,.08); cube(-11,.2,.9,.16,.1,.16,rg,0)
    for x in range(5): cube(-12.6+x*.0,.27,3.9+x*.0,.1,.05,.1,coq2,0)
    KT=bpy.data.objects.new("KT",None); S.collection.objects.link(KT)
    cube(0,0,0,9.4,5.2,1.25,noir,.09,0,0,KT); cube(0,-.35,.64,7.4,2.2,.02,etq,0,0,0,KT); [cube(0,-.35+u_,.655,6.6,.03,.01,lig2,0,0,0,KT) for u_ in (.55,.15,-.25,-.65)]; cube(0,.62,.655,7.4,.12,.01,lig,0,0,0,KT); cube(0,-2.62,.05,7.6,.02,.72,etq,0,0,0,KT)
    for q_ in (.12,-.10): cube(0,-2.635,.05+q_,6.6,.01,.03,lig2,0,0,0,KT)
    lum(-9,-9,14,5,5,1700,(1,.72,.44),.55); lum(15,-6,9,4,7,650,(.42,.60,1),.7); lum(0,-16,3,14,3,150,(.7,.8,1),1.4)
if MODE=="pile":   # pile de cassettes et lampe
    cube(0,8,-1.2,90,60,.6,bois,.05); cube(0,26,14,120,.4,50,mat("m4",(.05,.045,.042),.95),0); z=-.9
    for i in range(9):
        a_=rd.uniform(-.22,.22); x_=rd.uniform(-.5,.5); m=[noir,noir,MC[2],noir,MC[0],noir,MC[1],noir,MC[3]][i]; cube(x_,0,z+.62,9.4,5.2,1.2,m,.07,a_); q=cube(x_+math.sin(a_)*2.62,-math.cos(a_)*2.62,z+.62,7.4,.03,.74,ET[i%5] if i%2 else etq,0,a_)
        for h_ in (.12,-.1): cube(x_+math.sin(a_)*2.645,-math.cos(a_)*2.645,z+.62+h_,rd.uniform(3,6.4),.01,.035,lig2,0,a_)
        z+=1.24
    for i in range(5): a_=rd.uniform(-.5,.5); cube(12+rd.uniform(-1,1),4+rd.uniform(-1,1),-.28+i*1.24,9.4,5.2,1.2,noir,.07,a_); cube(12.2+math.sin(a_)*2.6,4-math.cos(a_)*2.63,-.28+i*1.24,7.2,.03,.7,ET[i],0,a_)
    lum(-15,-8,16,4,4,7000,(1,.70,.42),0).rotation_euler=(.45,-.75,0); lum(18,-14,10,6,7,3000,(.40,.58,1),.9)
def lampe(x,y,z,t,e,c):
    l=bpy.data.lights.new("l","AREA"); l.energy=e; l.size=t; l.color=c; o=bpy.data.objects.new("l",l); o.location=(x,y,z); S.collection.objects.link(o); d=o.constraints.new("TRACK_TO"); d.target=R; d.track_axis="TRACK_NEGATIVE_Z"; d.up_axis="UP_Y"
if MODE in('rayon','vide'): lampe(-9,-18,12,2.5,3400,(1,.74,.46)); lampe(13,-12,6,4,700,(.40,.58,1))
elif MODE in('allee','mur','magneto','pile'): pass
elif MODE in('tele','tele2'): lampe(-26,-22,20,7,3400,(1,.66,.38)); lampe(24,-8,22,6,1900,(.45,.6,1))
else:
  lampe(-7,5,9,2.2,1250,(1,.78,.52)); lampe(9,8,3.2,3,230,(.42,.60,1)); lampe(0,-9,5,5,70,(1,.9,.8))
w=bpy.data.worlds.new("w"); S.world=w; w.use_nodes=True; w.node_tree.nodes["Background"].inputs[0].default_value=(.02,.025,.035,1); w.node_tree.nodes["Background"].inputs[1].default_value=.6
cam=bpy.data.cameras.new("c"); C=bpy.data.objects.new("c",cam); S.collection.objects.link(C); S.camera=C; cam.dof.use_dof=True; cam.dof.aperture_fstop=1.1; cible=bpy.data.objects.new("cible",None); S.collection.objects.link(cible); k=C.constraints.new("TRACK_TO"); k.target=cible; k.track_axis="TRACK_NEGATIVE_Z"; k.up_axis="UP_Y"; cam.dof.focus_object=cible
S.render.image_settings.file_format="JPEG"; S.render.image_settings.quality=94
for f in [q for q in range(a,b) if len(sys.argv)<9 or not os.path.exists(f"{O}/{q:04d}.jpg") and (q%2==0 or MODE=="magneto")]:
    t=f/12; u=f/30*math.pi/3; bob[0].rotation_euler=(0,0,u); bob[1].rotation_euler=(0,0,u*2); t=20/12
    if MODE=="large": an=-1.05+.055*t; C.location=(11.5*math.sin(an),-11.5*math.cos(an)*.86,7.2-.18*t); cible.location=(0,.2,.3); cam.lens=52
    elif MODE=="rayon": C.location=(-13+.8*t,-20,3.9); cible.location=(-4.0+.8*t,-2.6,2.7); cam.lens=36
    elif MODE=="vide": C.location=(4.6-.16*t,-14.2+.22*t,5.4-.05*t); cible.location=(1.05,-.9,1.5); cam.lens=46
    elif MODE=="carton": C.location=(4.6-.25*t,-10.5,13.2-.15*t); cible.location=(-.2,-.1,1.2); cam.lens=40; S.view_settings.exposure=.7
    elif MODE=="allee": C.location=(-2.6,-17,7.2); cible.location=(1.2,22,7.4); cam.lens=30; cam.dof.aperture_fstop=4
    elif MODE=="mur": C.location=(-17,-64,12); cible.location=(1.5,0,18); cam.lens=36; cam.dof.use_dof=False
    elif MODE=="magneto": v=min(1,max(0,(f-4)/30)); v=v*v*(3-2*v); KT.location=(-2.75,-7.6+9.9*v,1.55+.06*math.sin(f*.7)*(1-v)); C.location=(-9.5+.03*f,-15+.05*f,6.6-.02*f); cible.location=(-.9,-.6,1.7); cam.lens=46; cam.dof.aperture_fstop=1.6
    elif MODE=="pile": C.location=(-7,-22,6.5); cible.location=(1.6,-1,4.4); cam.lens=50; cam.dof.aperture_fstop=1.4
    elif MODE=="tele": C.location=(-9.5,-36,8.2); cible.location=(-1.6,-2,6.0); cam.lens=50; cam.dof.use_dof=False
    elif MODE=="tele2": C.location=(9,-29,6.4); cible.location=(1.2,-2,6.7); cam.lens=48; cam.dof.use_dof=False
    else: C.location=(-4.6+.30*t,-4.2,3.4); cible.location=(-1.6+.34*t,.3,.45); cam.lens=58
    if MODE.startswith("tele"):
        from bpy_extras.object_utils import world_to_camera_view as wv_; from mathutils import Vector as V_; bpy.context.view_layer.update(); print("QUAD",[[round(q.x,4),round(1-q.y,4)] for q in (wv_(S,C,V_(v)) for v in ((-5.95,-2.35,11.95),(5.95,-2.35,11.95),(5.95,-2.35,3.05),(-5.95,-2.35,3.05)))])
    S.render.filepath=f"{O}/{f:04d}.jpg"; bpy.ops.render.render(write_still=True)
