import bpy, sys, math, os, numpy as np
from mathutils import Vector, Matrix
A='/home/claude/smith1219/aiko/'; OUT,VUE,SPP,RES=sys.argv[-4],sys.argv[-3],int(sys.argv[-2]),int(sys.argv[-1])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath='/home/claude/blend/aiko_plain.glb')
PORTE={}
for o in bpy.data.objects:
    if o.type!='MESH': continue
    if o.name=='head_highpoly': print('OEIL uv',[u.name for u in o.data.uv_layers],'normales',o.data.polygons[0].normal[:], 'mods',[m.type for m in o.modifiers])
    if (o.name.startswith('wear_') and o.name not in PORTE) or o.name=='Icosphere': o.hide_render=True; o.hide_viewport=True
    elif o.name in PORTE:
        m=o.modifiers.new('ecart','DISPLACE'); m.strength=PORTE[o.name]; m.mid_level=0
    for p in o.data.polygons: p.use_smooth=True
# --- pose : bras le long du corps
arm=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]; bpy.context.view_layer.objects.active=arm; bpy.context.view_layer.update()
def vers(nom,cible):
    pb=arm.pose.bones.get(nom)
    if not pb: return
    d=(pb.tail-pb.head).normalized(); q=d.rotation_difference(Vector(cible).normalized()); M=pb.matrix.copy(); piv=pb.head.copy()
    pb.matrix=Matrix.Translation(piv)@q.to_matrix().to_4x4()@Matrix.Translation(-piv)@M; bpy.context.view_layer.update()
for cote,s in (('Left',1),('Right',-1)):
    sx=1 if arm.pose.bones[cote+'Arm'].head.x>0 else -1
    vers(cote+'Arm',(sx*0.30,0.05,-0.95)); vers(cote+'ForeArm',(sx*0.22,-0.16,-0.96))
# --- le corps ne traverse plus les vêtements : la peau cachée sous le tissu n'est pas calculée (sauf près des bords du vêtement)
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
import bmesh
dg=bpy.context.evaluated_depsgraph_get(); dg.update()
def monde(o):
    e=o.evaluated_get(dg); me=e.to_mesh(); M=o.matrix_world; V=[M@v.co for v in me.vertices]; F=[tuple(p.vertices) for p in me.polygons]
    bm=bmesh.new(); bm.from_mesh(me); bord=[M@e2.verts[k].co for e2 in bm.edges if e2.is_boundary for k in (0,1)]; bm.free(); e.to_mesh_clear(); return V,F,bord
for cn in ('Body_corps',):
    co_=bpy.data.objects[cn]; Vb,_,_=monde(co_); cache=[False]*len(Vb)
    for gn in PORTE:
        if 'pieds' in gn: continue
        Vg,Fg,bord=monde(bpy.data.objects[gn]); bvh=BVHTree.FromPolygons(Vg,Fg); kd=KDTree(max(1,len(bord)))
        for i,p in enumerate(bord): kd.insert(p,i)
        kd.balance()
        for i,v in enumerate(Vb):
            loc,nor,idx,dist=bvh.find_nearest(v)
            if loc is None or dist>0.02: continue
            if (v-loc).dot(nor)>0.002: continue            # le point de peau est DEVANT le tissu : on le garde
            if bord and kd.find(v)[2]<0.02: continue
            cache[i]=True
    vg=co_.vertex_groups.new(name='cache'); vg.add([i for i,c in enumerate(cache) if c],1.0,'REPLACE')
    mk=co_.modifiers.new('masque','MASK'); mk.vertex_group='cache'; mk.invert_vertex_group=True; print('CACHE',cn,sum(cache),'/',len(cache))
tete=bpy.data.objects['Body']; corps_=bpy.data.objects['Body_corps']; Mc=corps_.matrix_world
Vt,Ft,bt=monde(tete); bvt=BVHTree.FromPolygons(Vt,Ft); kdt=KDTree(max(1,len(bt)))
for i,p in enumerate(bt): kdt.insert(p,i)
kdt.balance()
def sous_tete(p):
    loc,nor,idx,dist=bvt.find_nearest(p)
    return loc is not None and dist<0.012 and kdt.find(p)[2]>0.012
vg2=corps_.vertex_groups.new(name='haut'); vg2.add([v.index for v in corps_.data.vertices if (Mc@v.co).z>1.47 and sous_tete(Mc@v.co)],1.0,'REPLACE'); mk2=corps_.modifiers.new('cou','MASK'); mk2.vertex_group='haut'; mk2.invert_vertex_group=True   # la tête couvre déjà le cou : le haut du corps ne passe plus dessous (ligne sur le torse)
# cuir chevelu : la peau de la tête située sous les cheveux prend leur couleur (plus de raie claire)
Vh,Fh,_=monde(bpy.data.objects['head_ponytail01']); bvh_h=BVHTree.FromPolygons(Vh,Fh); Mt=tete.matrix_world
ca=tete.data.color_attributes.new('scalp','FLOAT_COLOR','POINT')
for v in tete.data.vertices:
    p=Mt@v.co; loc,nor,idx,dist=bvh_h.find_nearest(p); w=0.0
    if loc is not None and p.z>1.776: w=max(0.0,min(1.0,(0.024-dist)/0.006))
    elif loc is not None and p.z>1.70 and dist<0.002: w=1.0
    ca.data[v.index].color=(w,w,w,1)
# --- matières
def img(p,cs='sRGB'):
    i=bpy.data.images.load(p); i.colorspace_settings.name=cs; return i
def principled(m): return next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
def setv(b,noms,v):
    for n in noms:
        if n in b.inputs: b.inputs[n].default_value=v; return True
    return False
def tex_de(m): return [n for n in m.node_tree.nodes if n.type=='TEX_IMAGE']
for m in bpy.data.materials:
    if not m.use_nodes: continue
    try: b=principled(m)
    except StopIteration: continue
    nt=m.node_tree
    if m.name=='Peau':
        t=tex_de(m)[0]; t.image=img(A+'peau4k_hd.webp')
        mix=nt.nodes.new('ShaderNodeMixRGB'); mix.blend_type='MULTIPLY'; mix.inputs[0].default_value=1; mix.inputs[2].default_value=(0.855,0.631,0.497,1)   # teint 0xeed0bb (linéaire)
        nt.links.new(t.outputs['Color'],mix.inputs[1])
        mr=nt.nodes.new('ShaderNodeAttribute'); mr.attribute_name='scalp'
        cu=nt.nodes.new('ShaderNodeMixRGB'); cu.inputs[2].default_value=(0.012,0.010,0.010,1); nt.links.new(mr.outputs['Fac'],cu.inputs[0]); nt.links.new(mix.outputs[0],cu.inputs[1]); nt.links.new(cu.outputs[0],b.inputs['Base Color'])
        setv(b,['Subsurface Weight','Subsurface'],1.0); setv(b,['Subsurface Radius'],(1.0,0.35,0.18)); setv(b,['Subsurface Scale'],0.006)
        try: b.subsurface_method='RANDOM_WALK_SKIN'
        except Exception: pass
        setv(b,['Roughness'],0.44); setv(b,['IOR'],1.4); setv(b,['Coat Weight','Clearcoat'],0.06); setv(b,['Coat Roughness','Clearcoat Roughness'],0.3)
        # (29 déc.) GRAIN DE PEAU : le ventre sortait lisse comme de la cire. Trois échelles de relief, comme sur une vraie peau :
        # pores (0,25 mm), micro-plis croisés (1 mm), ondulation douce (1 cm) ; la brillance suit le grain au lieu de faire des taches blanches.
        tc=nt.nodes.new('ShaderNodeTexCoord')
        vo=nt.nodes.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value=4200; nt.links.new(tc.outputs['Object'],vo.inputs['Vector'])
        n1=nt.nodes.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value=950; n1.inputs['Detail'].default_value=4; nt.links.new(tc.outputs['Object'],n1.inputs['Vector'])
        n2=nt.nodes.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=90; n2.inputs['Detail'].default_value=2; nt.links.new(tc.outputs['Object'],n2.inputs['Vector'])
        b1=nt.nodes.new('ShaderNodeBump'); b1.inputs['Strength'].default_value=0.55; b1.inputs['Distance'].default_value=0.00022; nt.links.new(vo.outputs['Distance'],b1.inputs['Height'])
        b2=nt.nodes.new('ShaderNodeBump'); b2.inputs['Strength'].default_value=0.45; b2.inputs['Distance'].default_value=0.00035; nt.links.new(n1.outputs['Fac'],b2.inputs['Height']); nt.links.new(b1.outputs['Normal'],b2.inputs['Normal'])
        b3=nt.nodes.new('ShaderNodeBump'); b3.inputs['Strength'].default_value=0.25; b3.inputs['Distance'].default_value=0.0012; nt.links.new(n2.outputs['Fac'],b3.inputs['Height']); nt.links.new(b2.outputs['Normal'],b3.inputs['Normal'])
        nt.links.new(b3.outputs['Normal'],b.inputs['Normal'])
        rr=nt.nodes.new('ShaderNodeMapRange'); rr.inputs['To Min'].default_value=0.40; rr.inputs['To Max'].default_value=0.58; nt.links.new(n1.outputs['Fac'],rr.inputs['Value']); nt.links.new(rr.outputs[0],b.inputs['Roughness'])
        setv(b,['Coat Weight','Clearcoat'],0.025)
    elif 'high-poly' in m.name:
        nt.nodes.clear(); o_=nt.nodes.new('ShaderNodeOutputMaterial'); b=nt.nodes.new('ShaderNodeBsdfPrincipled'); t=nt.nodes.new('ShaderNodeTexImage'); t.image=img(A+'yeux_clair.webp')
        nt.links.new(t.outputs['Color'],b.inputs['Base Color'])
        # la coque de cornée (zone de texture u>0,86 et v>0,86 dans le repère de la page) est du verre : transparente, avec un reflet
        uv=nt.nodes.new('ShaderNodeUVMap'); sep=nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(uv.outputs[0],sep.inputs[0])
        g1=nt.nodes.new('ShaderNodeMath'); g1.operation='GREATER_THAN'; g1.inputs[1].default_value=0.86; nt.links.new(sep.outputs[0],g1.inputs[0])
        g2=nt.nodes.new('ShaderNodeMath'); g2.operation='LESS_THAN'; g2.inputs[1].default_value=0.14; nt.links.new(sep.outputs[1],g2.inputs[0])   # v de la page = 1 - v de Blender
        mu=nt.nodes.new('ShaderNodeMath'); mu.operation='MULTIPLY'; nt.links.new(g1.outputs[0],mu.inputs[0]); nt.links.new(g2.outputs[0],mu.inputs[1])
        tr=nt.nodes.new('ShaderNodeBsdfTransparent'); gl=nt.nodes.new('ShaderNodeBsdfGlossy'); gl.inputs['Roughness'].default_value=0.02
        vr=nt.nodes.new('ShaderNodeMixShader'); vr.inputs[0].default_value=0.008; nt.links.new(tr.outputs[0],vr.inputs[1]); nt.links.new(gl.outputs[0],vr.inputs[2])
        mx=nt.nodes.new('ShaderNodeMixShader'); nt.links.new(mu.outputs[0],mx.inputs[0]); nt.links.new(b.outputs[0],mx.inputs[1]); nt.links.new(vr.outputs[0],mx.inputs[2]); nt.links.new(mx.outputs[0],o_.inputs['Surface'])
        setv(b,['Roughness'],0.2); setv(b,['Specular IOR Level','Specular'],0.25); setv(b,['Coat Weight','Clearcoat'],0.12); setv(b,['Coat Roughness','Clearcoat Roughness'],0.03)
        try: m.blend_method='OPAQUE'
        except Exception: pass
    elif 'ponytail' in m.name:
        t=tex_de(m)[0]; mix=nt.nodes.new('ShaderNodeMixRGB'); mix.blend_type='MULTIPLY'; mix.inputs[0].default_value=1; mix.inputs[2].default_value=(0.06,0.055,0.055,1)
        nt.links.new(t.outputs['Color'],mix.inputs[1]); nt.links.new(mix.outputs[0],b.inputs['Base Color']); setv(b,['Roughness'],0.5); setv(b,['Anisotropic'],0.6)
    elif 'eyebrow' in m.name or 'eyelash' in m.name:
        setv(b,['Base Color'],(0.02,0.016,0.014,1))
        for l in list(nt.links):
            if l.to_socket.name=='Base Color': nt.links.remove(l)
# --- (29 déc.) VRAIS CHEVEUX, FIL PAR FIL : chaque fil suit la coiffure d'origine (lu sur son image : racine en haut, pointe en bas)
import random
from PIL import Image as _I
hm=bpy.data.objects['head_ponytail01']; he=hm.evaluated_get(dg); me=he.to_mesh(); M=hm.matrix_world; uvl=me.uv_layers.active.data
me.calc_loop_triangles(); tri=[]; P3=[]; N3=[]
for t in me.loop_triangles:
    uv=[uvl[l].uv for l in t.loops]; tri.append([(u.x,u.y,0.0) for u in uv]); P3.append([M@me.vertices[v].co for v in t.vertices]); N3.append((M.to_3x3()@t.normal).normalized())
flat=[p for t in tri for p in t]; bv=BVHTree.FromPolygons(flat,[(3*i,3*i+1,3*i+2) for i in range(len(tri))])
tex=[i for i in bpy.data.images if 'ponytail' in i.name.lower()][0]; tw,th=tex.size; al=np.array(tex.pixels[:],dtype=np.float32).reshape(th,tw,-1)[:,:,3]   # ligne 0 = bas de l'image (repère Blender)
def en3d(u,v):
    loc,nor,idx,d=bv.ray_cast((u,v,1.0),(0,0,-1.0))
    if loc is None: return None
    a_,b_,c_=[Vector(p) for p in tri[idx]]; v0=b_-a_; v1=c_-a_; v2=Vector(loc)-a_; d00=v0.dot(v0); d01=v0.dot(v1); d11=v1.dot(v1); d20=v2.dot(v0); d21=v2.dot(v1); den=d00*d11-d01*d01
    if abs(den)<1e-14: return None
    w1=(d11*d20-d01*d21)/den; w2=(d00*d21-d01*d20)/den; w0=1-w1-w2; p=P3[idx]; return p[0]*w0+p[1]*w1+p[2]*w2, N3[idx]
random.seed(7); NF=int(os.environ.get('FILS','26000')); PTS=22; fils=[]
centre=Vector((0,0.0,1.72))
while len(fils)<NF:
    u=random.random(); run=[]; best=[]
    for k in range(64):
        v=1.0-(k+0.5)/64; a_=al[min(th-1,int(v*th)),min(tw-1,int(u*tw))]; r=en3d(u,v) if a_>0.35 else None
        if r is None:
            if len(run)>len(best): best=run
            run=[]
        else: run.append(r)
    if len(run)>len(best): best=run
    if len(best)<6: continue
    ep=random.random()*0.007; jit=Vector((random.gauss(0,0.0012),random.gauss(0,0.0012),random.gauss(0,0.0012))); pts=[]
    for j in range(PTS):
        f=j/(PTS-1)*(len(best)-1); i0=int(f); i1=min(len(best)-1,i0+1); t_=f-i0; p=best[i0][0].lerp(best[i1][0],t_); n=best[i0][1]
        if n.dot(p-centre)<0: n=-n
        pts.append(p+n*(ep+0.002*(j/(PTS-1)))+jit*(0.4+1.6*j/(PTS-1)))
    fils.append(pts)
he.to_mesh_clear()
hc=bpy.data.hair_curves.new('cheveux'); hc.add_curves([PTS]*len(fils)); co=np.array([c for f_ in fils for p in f_ for c in p],dtype=np.float32)
hc.attributes['position'].data.foreach_set('vector',co)
ra=hc.attributes.new('radius','FLOAT','POINT'); rad=np.tile(np.linspace(0.00009,0.00003,PTS,dtype=np.float32),len(fils)); ra.data.foreach_set('value',rad)
ho=bpy.data.objects.new('cheveux',hc); bpy.context.scene.collection.objects.link(ho)
mh=bpy.data.materials.new('fil'); mh.use_nodes=True; nt=mh.node_tree; nt.nodes.clear(); o_=nt.nodes.new('ShaderNodeOutputMaterial'); hb=nt.nodes.new('ShaderNodeBsdfHairPrincipled'); hb.parametrization='MELANIN'
for k,v in (('Melanin',0.93),('Melanin Redness',0.25),('Roughness',0.30),('Radial Roughness',0.34),('Coat',0.15),('Random Color',0.12),('Random Roughness',0.1)):
    if k in hb.inputs: hb.inputs[k].default_value=v
nt.links.new(hb.outputs[0],o_.inputs['Surface']); hc.materials.append(mh); print('FILS',len(fils))
# l'ancienne coque reste dessous, mate et sombre, pour qu'on ne voie jamais le crâne entre les fils
for m in bpy.data.materials:
    if 'ponytail' in m.name and m.use_nodes:
        b=principled(m); setv(b,['Roughness'],0.9); setv(b,['Specular IOR Level','Specular'],0.05)
dm=hm.modifiers.new('rentre','DISPLACE'); dm.strength=-0.004; dm.mid_level=0
# --- décor : sol clair, ciel physique
bpy.ops.mesh.primitive_plane_add(size=60,location=(0,0,0)); sol=bpy.context.object; ms=bpy.data.materials.new('sol'); ms.use_nodes=True; bs=principled(ms); setv(bs,['Base Color'],(0.30,0.28,0.25,1)); setv(bs,['Roughness'],0.75); sol.data.materials.append(ms)
w=bpy.data.worlds.new('ciel'); bpy.context.scene.world=w; w.use_nodes=True; nt=w.node_tree; bg=nt.nodes['Background']; sky=nt.nodes.new('ShaderNodeTexSky')
for t in ('MULTIPLE_SCATTERING','NISHITA','HOSEK_WILKIE'):
    try: sky.sky_type=t; break
    except Exception: pass
print('CIEL',sky.sky_type)
SR=-140 if VUE not in ('dos','hautdos') else 30
for k,v in (('sun_elevation',math.radians(38)),('sun_rotation',math.radians(SR)),('sun_intensity',1.0),('sun_size',math.radians(3.0))):
    try: setattr(sky,k,v)
    except Exception as e: print('ciel',k,e)
nt.links.new(sky.outputs[0],bg.inputs['Color']); bg.inputs['Strength'].default_value=0.17
# --- caméra
sc=bpy.context.scene; cam=bpy.data.cameras.new('cam'); co=bpy.data.objects.new('cam',cam); sc.collection.objects.link(co); sc.camera=co
def os_(n): return arm.matrix_world@arm.pose.bones[n].head
H=os_('LeftHand'); E_=os_('LeftForeArm'); bx=(H+E_)/2; sx=1 if H.x>0 else -1
Hd=os_('RightHand')
cible,pos,foc={'mains':((H.x,H.y,H.z-0.07),(H.x+sx*0.25,H.y-0.75,H.z+0.02),100),'ventre':((0,-0.05,1.13),(0.25,-0.62,1.15),100),'hautdos':((0,0.05,1.46),(-0.55,1.75,1.52),100),'epaules':((0,-0.05,1.52),(0.5,-1.5,1.58),100),'bras':((bx.x,bx.y,bx.z-0.06),(bx.x+sx*0.55,bx.y-1.25,bx.z+0.05),85),'jambes':((0,0,0.27),(0.55,-2.0,0.42),85),'corps':((0,0,0.93),(1.3,-3.95,1.0),85),'dos':((0,0,0.93),(-1.5,3.9,1.0),85),'buste':((0,-0.02,1.45),(0.75,-2.9,1.5),85),'visage':((0,-0.06,1.70),(0.30,-1.15,1.71),100)}[VUE]
cam.lens=foc; co.location=pos; d=Vector(cible)-Vector(pos); co.rotation_euler=d.to_track_quat('-Z','Y').to_euler()
cam.dof.use_dof=True; cam.dof.focus_distance=d.length; cam.dof.aperture_fstop=16
sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=SPP; sc.cycles.use_adaptive_sampling=True
try: sc.cycles.use_denoising=True; sc.cycles.denoiser='OPENIMAGEDENOISE'
except Exception as e: print('debruitage',e)
sc.render.resolution_x=RES; sc.render.resolution_y=int(RES*4/3); sc.render.threads_mode='AUTO'
sc.render.image_settings.file_format='OPEN_EXR'; sc.render.image_settings.color_depth='32'; sc.render.filepath=OUT+'.exr'
try: sc.view_settings.view_transform='Raw'
except Exception: pass
bpy.ops.render.render(write_still=True)
im=bpy.data.images.load(OUT+'.exr'); W,H=im.size; px=np.array(im.pixels[:],dtype=np.float32).reshape(H,W,-1)[::-1,:,:3]
lum=px@np.array([0.2126,0.7152,0.0722],np.float32); med=float(np.percentile(lum,60)); k=0.32/max(med,1e-4); x=px*k
x=np.clip((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14),0,1)                     # courbe filmique (ACES de Narkowicz)
s=np.where(x<=0.0031308,x*12.92,1.055*np.power(x,1/2.4)-0.055)
from PIL import Image
Image.fromarray((np.clip(s,0,1)*255).astype(np.uint8)).save(OUT+'.png'); print('ECRIT',OUT+'.png','exposition',round(k,3))
