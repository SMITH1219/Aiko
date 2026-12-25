import sys,math,os
sys.path.insert(0,"/tmp/studio/bpyenv")
import bpy
from mathutils import Vector
OUT=sys.argv[1]; MODE=sys.argv[2]; FR=[int(v) for v in sys.argv[3].split("-")]; W,H=int(sys.argv[4]),int(sys.argv[5]); SPP=int(sys.argv[6])
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
S.render.engine="CYCLES"; S.cycles.device="CPU"; S.cycles.samples=SPP; S.cycles.use_denoising=True; S.render.film_transparent=True
S.render.resolution_x,S.render.resolution_y=W,H; S.render.image_settings.file_format="PNG"; S.render.image_settings.color_mode="RGBA"; S.view_settings.view_transform="Standard"
S.cycles.max_bounces=5; S.render.threads_mode="FIXED"; S.render.threads=2
def mat(n,col,met,rough,em=None,es=0):
    m=bpy.data.materials.new(n); m.use_nodes=True; b=m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value=(*col,1); b.inputs["Metallic"].default_value=met; b.inputs["Roughness"].default_value=rough
    if em: b.inputs["Emission Color"].default_value=(*em,1); b.inputs["Emission Strength"].default_value=es
    return m,b
acier,ba=mat("acier",(.40,.385,.36),1,.27); N=acier.node_tree; tx=N.nodes.new("ShaderNodeTexCoord"); mp=N.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value=(1.2,1.2,26); nz=N.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value=3.2; nz.inputs["Detail"].default_value=8
cr=N.nodes.new("ShaderNodeMapRange"); cr.inputs["To Min"].default_value=.10; cr.inputs["To Max"].default_value=.36; bp=N.nodes.new("ShaderNodeBump"); bp.inputs["Strength"].default_value=.045
N.links.new(tx.outputs["Object"],mp.inputs[0]); N.links.new(mp.outputs[0],nz.inputs["Vector"]); N.links.new(nz.outputs[0],cr.inputs[0]); N.links.new(cr.outputs[0],ba.inputs["Roughness"]); N.links.new(nz.outputs[0],bp.inputs["Height"]); N.links.new(bp.outputs[0],ba.inputs["Normal"])
noir,_=mat("noir",(.012,.012,.014),.6,.5); fente,bf=mat("fente",(.02,.02,.02),.2,.6,(1,.55,.2),0); viol,bv=mat("viol",(.02,.02,.02),0,.6,(.36,.07,1),0)
R0=bpy.data.objects.new("engin",None); S.collection.objects.link(R0)
def lisse(P,n=90):
    import numpy as np; from scipy.interpolate import PchipInterpolator as Pc
    P=np.array(P); d=np.r_[0,np.cumsum(np.hypot(*np.diff(P,axis=0).T))]; q=np.linspace(0,d[-1],n); return list(zip(Pc(d,P[:,0])(q),Pc(d,P[:,1])(q)))
def tour(nom,prof,m,seg=220,a0=0,a1=2*math.pi):
    if a1-a0<6: return secteur(nom,prof,m,a0,a1)
    v=[];f=[]
    for k in range(seg):
        a=2*math.pi*k/seg; v+=[(r*math.cos(a),r*math.sin(a),z) for r,z in prof]
    n=len(prof)
    for k in range(seg):
        for i in range(n-1): a=k*n+i; b=((k+1)%seg)*n+i; f.append((a,b,b+1,a+1))
    me=bpy.data.meshes.new(nom); me.from_pydata(v,[],f); me.materials.append(m)
    for p in me.polygons: p.use_smooth=True
    o=bpy.data.objects.new(nom,me); S.collection.objects.link(o); o.parent=R0; return o
# coque : lentille douce, bord arrondi, coupole (profil d'après la description : ovale, coupole, 35 pieds)
bas=[(.02,-.86),(1.2,-.85),(2.2,-.76),(3.4,-.55),(4.5,-.28),(5.05,-.10),(5.22,0),(5.2,.09),(5.05,.17),(4.4,.36),(3.4,.60),(2.5,.78),(2.05,.86),(1.98,.92),(1.96,1.0)]
dom=[(1.96,1.0),(1.93,1.32),(1.80,1.58),(1.52,1.82),(1.1,2.0),(.6,2.1),(.02,2.13)]
def secteur(nom,prof,m,a0,a1,seg=40):
    v=[(r*math.cos(a0+(a1-a0)*k/seg),r*math.sin(a0+(a1-a0)*k/seg),z) for k in range(seg+1) for r,z in prof]; n=len(prof); f=[(k*n+i,(k+1)*n+i,(k+1)*n+i+1,k*n+i+1) for k in range(seg) for i in range(n-1)]
    me=bpy.data.meshes.new(nom); me.from_pydata(v,[],f); me.materials.append(m)
    for p in me.polygons: p.use_smooth=True
    o=bpy.data.objects.new(nom,me); S.collection.objects.link(o); o.parent=R0; return o
bas=lisse(bas,150); dom=lisse(dom,90)
tour("coque",bas,acier); tour("dome",dom,acier); tour("joint",[(5.17,.015),(5.245,.02),(5.245,-.02),(5.17,-.015)],noir)
for k in range(24):   # fentes autour de la coupole
    a=2*math.pi*k/24; bpy.ops.mesh.primitive_cube_add(size=1,location=(1.935*math.cos(a),1.935*math.sin(a),1.2),rotation=(0,-.09,a)); o=bpy.context.object; o.scale=(.05,.10,.09); o.data.materials.append(fente); o.parent=R0
A0=-math.pi/2+.30   # grille d'échappement
def surZ(r): 
    P=[(4.4,.36),(3.4,.60),(2.5,.78)]; 
    for (r1,z1),(r2,z2) in zip(P,P[1:]):
        if r2<=r<=r1: return z1+(z2-z1)*(r1-r)/(r1-r2)
    return .5
for i in range(9):
    for j in range(6):
        r=2.95+j*.17; a=A0+.62+(i-4)*.05; bpy.ops.mesh.primitive_cylinder_add(radius=.042,depth=.02,location=(r*math.cos(a),r*math.sin(a),surZ(r)+.004),rotation=(0,.22,a)); o=bpy.context.object; o.data.materials.append(noir); o.parent=R0
# porte : panneau qui glisse, lumière violette derrière
aP=-math.pi/2-.12
bande=[(r+.012,z) for r,z in dom if 1.36<z<1.93]; haut=[(r+.020,z) for r,z in dom if 1.34<z<1.95]
trou=tour("trou",bande,viol,a0=aP-.26,a1=aP+.26); porte=tour("porte",haut,acier,a0=aP-.28,a1=aP+.28)
cadre=tour("cadre",[(r+.008,z) for r,z in dom if 1.33<z<1.96],noir,a0=aP-.285,a1=aP+.285)
def lum(t,loc,e,col,s): 
    l=bpy.data.lights.new("l",t); l.energy=e; l.color=col; o=bpy.data.objects.new("l",l); o.location=loc; S.collection.objects.link(o)
    if t=="AREA": l.size=s
    o.rotation_euler=(Vector((0,0,.5))-Vector(loc)).to_track_quat("-Z","Y").to_euler(); return l
w=bpy.data.worlds.new("w"); S.world=w; w.use_nodes=True; WN=w.node_tree; bg=WN.nodes["Background"]; tc=WN.nodes.new("ShaderNodeTexCoord"); sp=WN.nodes.new("ShaderNodeSeparateXYZ"); ra=WN.nodes.new("ShaderNodeValToRGB")
WN.links.new(tc.outputs["Generated"],sp.inputs[0]); mr=WN.nodes.new("ShaderNodeMapRange"); mr.inputs["From Min"].default_value=-1; WN.links.new(sp.outputs[2],mr.inputs[0]); WN.links.new(mr.outputs[0],ra.inputs[0]); WN.links.new(ra.outputs[0],bg.inputs[0])
e=ra.color_ramp.elements; e[0].position=.40; e[0].color=(.045,.05,.03,1); e[1].position=1; e[1].color=(.92,.93,.92,1)
for p,c in ((.49,(.03,.045,.03,1)),(.56,(.05,.075,.05,1)),(.66,(.50,.53,.52,1))): q=e.new(p); q.color=c
ENV="/tmp/studio/f7/env.png"
if os.path.exists(ENV):
    it=WN.nodes.new("ShaderNodeTexEnvironment"); it.image=bpy.data.images.load(ENV); WN.links.new(tc.outputs["Generated"],it.inputs[0]); WN.links.new(it.outputs[0],bg.inputs[0])
bg.inputs[1].default_value=.62; lum("AREA",(-7,-3,9),330,(1,.95,.86),5); chaud=lum("POINT",(0,0,-1.6),0,(1,.6,.25),0)
cam=bpy.data.cameras.new("c"); cam.lens=60; co=bpy.data.objects.new("c",cam); S.collection.objects.link(co); S.camera=co
def vise(pos,cible): co.location=pos; co.rotation_euler=(Vector(cible)-Vector(pos)).to_track_quat("-Z","Y").to_euler()
vise((0,-24,1.7),(0,0,.45))
def rouge(k,gris=0): ba.inputs["Emission Color"].default_value=(1,.035,.008,1); ba.inputs["Emission Strength"].default_value=.62*k; bg.inputs[1].default_value=.62*(1-.55*k)
def sm(u): u=max(0,min(1,u)); return u*u*(3-2*u)
os.makedirs(OUT,exist_ok=True)
for fr in range(FR[0],FR[1]):
    t=fr/24; R0.rotation_euler=(0,0,0); R0.location=(0,0,0); bf.inputs["Emission Strength"].default_value=.7; bv.inputs["Emission Strength"].default_value=0
    if MODE=="pose": bf.inputs["Emission Strength"].default_value=1.0
    if MODE=="rouge": rouge(1-.86*sm(t/3.6)); 
    if MODE=="porte": 
        u=sm((t-.4)/1.5); porte.rotation_euler=(0,0,.60*u); bv.inputs["Emission Strength"].default_value=(1.5+.2*math.sin(t*17)+.12*math.sin(t*29))*sm((t-.4)/.8); vise((-1.2+t*.12,-10.5+t*.25,1.75),(-.25,0,1.15))
    if MODE=="part":
        u=max(0,t-.5); R0.rotation_euler=(0,.035*math.sin(t*6)*min(1,u),1.9*u*u); R0.location=(0,0,.45*u*u+.25*max(0,u-1.2)**3*2.4); bf.inputs["Emission Strength"].default_value=1+5*sm(u/1.5); chaud.energy=260*sm(u/1.2)
    if MODE=="metal": vise((-1.2,-7.4,1.5),(-1.9,-2.6,.55)); cam.lens=50
    if MODE=="grille": vise((2.6,-6.6,3.0),(2.0,-2.6,.6)); cam.lens=52
    S.render.filepath=f"{OUT}/{fr:04d}.png"; bpy.ops.render.render(write_still=True)
