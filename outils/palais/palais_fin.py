# ---------- fin : matières, UV, aperçus ou cuisson + export ----------
w.node_tree.nodes['Background'].inputs[1].default_value = 0.8
NOUV = ('p-ext', 'p-rdc', 'p-etage', 'jardin', 'ann')            # carte de lumière + textures répétées (nettes de près)
ANC = ('rue', 'com')                                              # ancienne cuisson (couleur et lumière dans une seule texture)
MAP_OLD = {'noir': 't-noir', 'metal': 't-metal', 'gris': 't-gris', 'yoga': 't-yoga', 'mur': 't-enduit', 'chene': 't-chene2', 'lin': 't-lin2', 'bois': 't-acajou', 'pierre': 't-trav', 'tapis': 't-velours', 'bleu': 't-velours-b', 'terra': 't-ocre', 'sport': 't-gris'}
for o in list(S.collection.objects):
    if o.type != 'MESH': continue
    if o.get('grp') == 'ombre': o.visible_camera = False; continue
    if o.get('grp') in NOUV:
        for sl in o.material_slots:
            if sl.material and not sl.material.name.startswith('T:'): sl.material = M.get(MAP_OLD.get(sl.material.name, ''), M['t-enduit'])
        uv_metres(o)
    elif o.get('grp') in ANC: uv_metres(o)
S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.max_bounces = 5; S.cycles.diffuse_bounces = 4
try: S.cycles.use_denoising = True
except Exception: pass

def tonemap(a):
    a = a * 0.72; a = (a * (2.51 * a + 0.03)) / (a * (2.43 * a + 0.59) + 0.14); a = np.clip(a, 0, 1)
    return np.where(a <= 0.0031308, a * 12.92, 1.055 * np.power(a, 1 / 2.4) - 0.055)

if os.environ.get('COMPTE'):
    cpt = {}
    for o in S.collection.objects:
        if o.type == 'MESH': k = '-'.join(o.name.split('-')[:2]); cpt[k] = cpt.get(k, 0) + len(o.data.vertices)
    for k, v in sorted(cpt.items(), key=lambda x: -x[1])[:25]: print('COMPTE', k, v)
    raise SystemExit
if MODE == 'apercu':
    S.cycles.samples = int(os.environ.get('SPP', 24)); S.render.resolution_x = int(os.environ.get('RX', 800)); S.render.resolution_y = int(os.environ.get('RY', 500))
    S.view_settings.view_transform = 'Standard'; S.view_settings.exposure = 0.0
    vues = {'facade': ((0, 24, 3.5), (0, 0, 5.5)), 'aerien': ((48, 46, 38), (0, -14, 0)), 'arriere': ((-6, -52, 5), (0, -18, 6)), 'hall': ((0, 0.2, 1.7), (0, -11, 4.0)),
            'galerie': ((-3, -10.8, ZE + 1.7), (1, 1, 2.5)), 'salon': ((6.5, -13, 1.7), (-7, -19.5, 1.2)), 'bureau': ((5.5, -13.2, ZE + 1.7), (-3, -20, ZE + 0.9)), 'chambre': ((-10, -2.5, ZE + 1.7), (-22, -6.5, ZE + 0.8)),
            'piscine': ((14, -44, 2.2), (-6, -30, 3)), 'manger': ((-9.5, -2.5, 1.7), (-22, -6.5, 1.0)), 'sport': ((10, -12, 1.7), (20, -19, 0.8)), 'cour': ((-12, 15, 2.0), (2, 5, 4.0))}
    sel = os.environ.get('VUES', ','.join(vues)).split(',')
    import time
    for nom in sel:
        (p, t) = vues[nom]; cam = bpy.data.cameras.new(nom); cam.lens = 18 if nom in ('hall', 'galerie', 'salon', 'bureau', 'chambre', 'manger', 'sport') else 24; co = bpy.data.objects.new(nom, cam); S.collection.objects.link(co)
        co.location = p; d = Vector(t) - Vector(p); co.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); S.camera = co
        S.render.filepath = os.path.join(OUT, nom + '.png'); t0 = time.time(); bpy.ops.render.render(write_still=True); print('VUE', nom, round(time.time() - t0), 's', flush=True)
else:
    S.cycles.samples = SPP; S.render.bake.margin = 8; S.render.bake.use_selected_to_active = False
    from PIL import Image
    def debruiter(img, R_):
        """Débruitage de la carte de lumière par OIDN (le débruiteur de Blender), via le compositeur ; les marges de 8 px protègent les bords d'îlots."""
        p = os.path.join(OUT, '_lm.exr'); img.filepath_raw = p; img.file_format = 'OPEN_EXR'; img.save()
        sc = bpy.data.scenes.get('debruit') or bpy.data.scenes.new('debruit'); sc.render.resolution_x = sc.render.resolution_y = R_; sc.render.resolution_percentage = 100
        sc.render.engine = 'BLENDER_WORKBENCH'; sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_depth = '32'; sc.view_settings.view_transform = 'Standard'
        if not sc.camera: cm = bpy.data.objects.new('cam-debruit', bpy.data.cameras.new('cam-debruit')); sc.collection.objects.link(cm); sc.camera = cm
        try:
            ng = bpy.data.node_groups.get('debruit')
            if ng: bpy.data.node_groups.remove(ng)
            ng = bpy.data.node_groups.new('debruit', 'CompositorNodeTree'); ng.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
            ni = ng.nodes.new('CompositorNodeImage'); ni.image = bpy.data.images.load(p, check_existing=False); nd = ng.nodes.new('CompositorNodeDenoise'); go = ng.nodes.new('NodeGroupOutput')
            ng.links.new(ni.outputs['Image'], nd.inputs['Image']); ng.links.new(nd.outputs['Image'], go.inputs[0])
            sc.compositing_node_group = ng; sc.render.use_compositing = True
            sc.render.filepath = os.path.join(OUT, '_lm_d.exr'); bpy.ops.render.render(write_still=True, scene=sc.name)
            d = bpy.data.images.load(os.path.join(OUT, '_lm_d.exr'), check_existing=False); a = np.array(d.pixels[:], dtype=np.float32).reshape(R_, R_, 4)[::-1, :, :3]
            if a.shape[0] == R_ and np.isfinite(a).all() and a.max() > 0: print('DEBRUIT ok', flush=True); return a
        except Exception as e: print('DEBRUIT echec', e, flush=True)
        return np.array(img.pixels[:], dtype=np.float32).reshape(R_, R_, 4)[::-1, :, :3]
    faits = []
    for grp in NOUV + ANC:
        objs = [o for o in S.collection.objects if o.type == 'MESH' and o.get('grp') == grp]
        if not objs: continue
        bpy.ops.object.select_all(action='DESELECT')
        for o in objs: o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); J = bpy.context.view_layer.objects.active; J.name = 'villa-' + grp
        nouv = grp in NOUV; me = J.data
        if nouv:
            lm = me.uv_layers.new(name='lm'); me.uv_layers.active = lm
        else:
            me.uv_layers.active = me.uv_layers['UVMap'] if 'UVMap' in me.uv_layers else me.uv_layers.new(name='UVMap')
            if 'UVMap' in me.uv_layers and len(me.uv_layers) == 1: pass
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.003); bpy.ops.object.mode_set(mode='OBJECT')
        R_ = RES if grp not in ('p-etage', 'ann', 'com') else max(512, RES // 2)
        S.cycles.samples = SPP if grp in NOUV else max(16, SPP // 4)
        img = bpy.data.images.new('cuit-' + grp, R_, R_, alpha=False, float_buffer=True)
        for sl in J.material_slots:
            nt = sl.material.node_tree; n = nt.nodes.get('CUIT') or nt.nodes.new('ShaderNodeTexImage'); n.name = 'CUIT'; n.image = img; nt.nodes.active = n
        bpy.ops.object.select_all(action='DESELECT'); J.select_set(True); bpy.context.view_layer.objects.active = J
        t0 = __import__('time').time()
        if nouv: bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'})
        else: bpy.ops.object.bake(type='COMBINED')
        px = np.array(img.pixels[:], dtype=np.float32).reshape(R_, R_, 4)[::-1, :, :3]
        if nouv: px = debruiter(img, R_); Image.fromarray((np.sqrt(np.clip(px / 8.0, 0, 1)) * 255 + 0.5).astype(np.uint8)).save(os.path.join(OUT, 'lm-%s.png' % grp))   # lumière débruitée (OIDN), encodée : L = 8 · v²
        else: Image.fromarray((tonemap(px) * 255 + 0.5).astype(np.uint8)).save(os.path.join(OUT, 'cuit-%s.jpg' % grp), quality=88)
        faits.append((J, grp)); print('CUIT', grp, len(me.polygons), R_, round(__import__('time').time() - t0), 's', flush=True)
    for J, grp in faits:
        if grp in NOUV:                                                                                   # chaque matière du groupe reçoit la carte de lumière du groupe (émissive, 2e jeu d'UV)
            im = bpy.data.images.load(os.path.join(OUT, 'lm-%s.png' % grp)); im.colorspace_settings.name = 'Non-Color'
            for sl in J.material_slots:
                m = sl.material.copy(); m.name = sl.material.name + '|' + grp; nt = m.node_tree; b = nt.nodes['Principled BSDF']
                c = nt.nodes.get('CUIT')
                if c: nt.nodes.remove(c)
                t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; uv = nt.nodes.new('ShaderNodeUVMap'); uv.uv_map = 'lm'; nt.links.new(uv.outputs[0], t.inputs[0])
                nt.links.new(t.outputs['Color'], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 1.0
                sl.material = m
        else:
            im = bpy.data.images.load(os.path.join(OUT, 'cuit-%s.jpg' % grp))
            m = bpy.data.materials.new('cuit-' + grp); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; t = nt.nodes.new('ShaderNodeTexImage'); t.image = im
            nt.links.new(t.outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = 1.0
            J.data.materials.clear(); J.data.materials.append(m)
    bpy.ops.object.select_all(action='DESELECT')
    for J, _ in faits: J.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'villa.glb'), export_format='GLB', use_selection=True, export_yup=True, export_apply=True, export_image_format='JPEG', export_jpeg_quality=88)
    plan = {'meubles': MEUBLES, 'vitres': VITRES, 'eaux': EAUX, 'boites': BOXES, 'actions': ACTIONS, 'sols1': SOLS1, 'hEtage': ZE, 'depart': {'x': 0.0, 'z': 1.2},
            'unite': 'm', 'repere': 'blender (x est, y nord, z haut) ; dans la page : x, y=z, z=-y'}
    json.dump(plan, open(os.path.join(OUT, 'villa-plan.json'), 'w'))
    print('FIN', os.path.getsize(os.path.join(OUT, 'villa.glb')), flush=True)
