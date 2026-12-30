"""python3 lod.py <concept.blend> <SM_x_HD.glb> <out dir> <short name> <atlas px> <big part m>   distance versions of a big ship, each a .glb of its own
_LOD1: the finished file without its small fittings, same material slots. _LOD2: the bare hull with the finished ship's colours, windows and marks baked into one picture. _LOD3: LOD2 thinned out.
Nothing in LOD2 and LOD3 is thinner than a plate, and the picture has mipmaps, so there is little left to sparkle."""
import bpy, sys, os, io, json, struct, math, numpy as np
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.dirname(HERE)]; import gidon_paint as GP
SRC, HD, OUT, SHORT, PX, BIG = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4], int(sys.argv[5]), float(sys.argv[6]); base = os.path.basename(HD)[:-7]; tri = {}
def lod1():
    j, B = GP.read(HD); keep = []
    for p in j['meshes'][0]['primitives']:
        n = j['materials'][p['material']]['name']; V = np.concatenate([GP.acc(j, B, p['attributes'][k]) for k in ('POSITION', 'NORMAL', 'TEXCOORD_0')], 1); I = GP.acc(j, B, p['indices']).reshape(-1, 3).astype(int); U, ix = np.unique(np.round(V[:, :3], 3), axis=0, return_inverse=True); Q = ix.reshape(-1)[I]; k, lab = connected_components(coo_matrix((np.ones(2 * len(Q)), (np.r_[Q[:, 0], Q[:, 1]], np.r_[Q[:, 1], Q[:, 2]])), shape=(len(U),) * 2), False)
        lo, hi = np.full((k, 3), 1e9), np.full((k, 3), -1e9); np.minimum.at(lo, lab, U); np.maximum.at(hi, lab, U); size = (hi - lo).max(1); lim = 0 if n.startswith(('lit', 'emi', 'nozzle', 'letter', 'jTek', 'steel', 'rYel')) or n.endswith(('under', 'gun', 'trim')) else BIG * 0.45 if n.endswith(('hullA', 'hullB', 'hullC')) or (n[0] == 'r' and n[1].isupper()) else BIG; I = I[size[lab[Q[:, 0]]] >= lim]
        if len(I): keep.append(GP.prim(j, B, V[I].reshape(-1, 8), p['material']))
    used = sorted({p['material'] for p in keep}); [p.update(material=used.index(p['material'])) for p in keep]; j['materials'] = [j['materials'][i] for i in used]; j['meshes'][0]['primitives'] = keep; n = base + '_LOD1'; j['meshes'][0]['name'] = n; [x.update(name=n) for x in j['nodes'] if 'mesh' in x]; GP.compact(j, B, f'{OUT}/{n}.glb'); tri[1] = sum(j['accessors'][p['indices']]['count'] for p in keep) // 3
def lod23():
    bpy.ops.wm.open_mainfile(filepath=os.path.abspath(SRC)); root = next(o for o in bpy.data.objects if o.parent is None and o.type == 'EMPTY'); keep = [o for o in root.children if o.type == 'MESH' and (o.name.split('.')[0].endswith('_base') or '_soft' in o.name or '_lamp' == o.name.split('.')[0][-5:])]
    glow = [o for o in keep if o.data.materials and o.data.materials[0].name.startswith('emi_')]; keep = [o for o in keep if o not in glow]   # lamps and engine glows stay real, in their own slots: a picture cannot hold their brightness
    for o in list(bpy.data.objects):
        if o not in keep + glow: bpy.data.objects.remove(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in keep: o.parent = None; o.matrix_world.identity(); o.select_set(True)
    turn = __import__('mathutils').Matrix.Rotation(-math.pi / 2, 4, 'Z')
    for g in glow: g.parent = None; g.matrix_world.identity(); g.data = g.data.copy(); g.data.transform(turn); [l.__setattr__('name', 'UVMap') for l in list(g.data.uv_layers)[:1]]; g.hide_render = True
    bpy.context.view_layer.objects.active = keep[0]; bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = o.data.name = base + '_LOD2'; import mathutils; o.data.transform(mathutils.Matrix.Rotation(-math.pi / 2, 4, 'Z')); me = o.data; me.materials.clear(); [me.uv_layers.remove(l) for l in list(me.uv_layers)]; me.uv_layers.new(name='UVMap')
    m = bpy.data.materials.new('M_%s_Far' % SHORT); m.use_nodes = True; me.materials.append(m); nt = m.node_tree; bs = nt.nodes['Principled BSDF']
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(50), island_margin=0.0006, area_weight=0, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
    old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=os.path.abspath(HD)); hi = [x for x in bpy.data.objects if x not in old and x.type == 'MESH']
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 4; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 0; b = sc.render.bake; b.use_selected_to_active = True; b.cage_extrusion = BIG * 0.3; b.max_ray_distance = BIG * 0.6; b.margin = 8; sc.render.threads_mode = 'FIXED'; sc.render.threads = int(os.environ.get('THREADS', 4))
    imgs = {}
    for kind in ('BC', 'Emissive', 'ORM'):
        for s in {s.material for h in hi for s in h.material_slots}:   # show one input of the finished paint as pure light
            t = s.node_tree; N, L = t.nodes, t.links; pb = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); e = N.get('BK') or N.new('ShaderNodeEmission'); e.name = 'BK'; [L.remove(l) for l in list(e.inputs[0].links)]; e.inputs[1].default_value = 1
            val = lambda k: (pb.inputs[k].links[0].from_socket, None) if pb.inputs[k].links else (None, pb.inputs[k].default_value)
            if kind == 'ORM': c = N.get('CK') or N.new('ShaderNodeCombineColor'); c.name = 'CK'; c.inputs[0].default_value = 1; [(L.new(v[0], c.inputs[i]) if v[0] else setattr(c.inputs[i], 'default_value', v[1])) for i, v in ((1, val('Roughness')), (2, val('Metallic')))]; L.new(c.outputs[0], e.inputs[0])
            else:
                v = val('Base Color' if kind == 'BC' else 'Emission Color'); L.new(v[0], e.inputs[0]) if v[0] else setattr(e.inputs[0], 'default_value', v[1])
                if kind == 'Emissive': e.inputs[1].default_value = pb.inputs['Emission Strength'].default_value if max(pb.inputs['Emission Color'].default_value[:3]) > 0 else 0
            L.new(e.outputs[0], next(n for n in N if n.type == 'OUTPUT_MATERIAL').inputs[0])
        px = PX if kind == 'BC' else PX // 2; im = bpy.data.images.new(f'T_{SHORT}_Far_{kind}', px, px, float_buffer=True, is_data=True); tn = nt.nodes.get('T') or nt.nodes.new('ShaderNodeTexImage'); tn.name = 'T'; tn.image = im; nt.nodes.active = tn; bpy.ops.object.select_all(action='DESELECT'); [h.select_set(True) for h in hi]; o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='EMIT')
        a = np.zeros(px * px * 4, 'f4'); im.pixels.foreach_get(a); imgs[kind] = a.reshape(px, px, 4)[::-1, :, :3]
    have = [m.name for h in hi for m in h.data.materials if m.name.startswith('emi_')]; num = lambda n: np.log(np.maximum(1e-3, [float(v.replace('p', '.')) for v in n[4:].split('_')]))
    for g in glow: k = min(have, key=lambda h: np.abs(num(h) - num(g.data.materials[0].name.split('.0')[0] if g.data.materials[0].name.count('.0') and len(g.data.materials[0].name.split('_')) > 4 else g.data.materials[0].name)).sum()); g['slot'] = k
    for x in hi: bpy.data.objects.remove(x)
    for m in [m for m in bpy.data.materials if m.name in have]: m.name = 'gone'
    for g in glow:
        q = bpy.data.materials.get(g['slot'])
        if not q: q = g.data.materials[0].copy(); q.name = g['slot']
        g.data.materials[0] = q
    from PIL import Image; em = imgs['Emissive']; top = min(8.0, max(1.0, float(em.max()))); P = dict(BC=GP.srgb(np.clip(imgs['BC'], 0, 1)), Emissive=GP.srgb(np.clip(em / top, 0, 1)), ORM=np.clip(imgs['ORM'], 0, 1)); nt.nodes.remove(nt.nodes['T']); T = {}
    for k, a in P.items(): f = f'{OUT}/textures/T_{SHORT}_Far_{k}.png'; Image.fromarray((a * 255 + 0.5).astype('u1')).save(f); n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(os.path.abspath(f)); n.image.name = f'T_{SHORT}_Far_{k}'; n.image.colorspace_settings.name = 'Non-Color' if k == 'ORM' else 'sRGB'; T[k] = n
    L = nt.links; L.new(T['BC'].outputs[0], bs.inputs['Base Color']); L.new(T['Emissive'].outputs[0], bs.inputs['Emission Color']); bs.inputs['Emission Strength'].default_value = top; q = nt.nodes.new('ShaderNodeSeparateColor'); L.new(T['ORM'].outputs[0], q.inputs[0]); L.new(q.outputs[1], bs.inputs['Roughness']); L.new(q.outputs[2], bs.inputs['Metallic'])
    def save(ob, n):
        ob = ob.copy(); ob.data = ob.data.copy(); sc.collection.objects.link(ob); c = []
        for g in glow: x = g.copy(); x.data = g.data.copy(); sc.collection.objects.link(x); x.hide_render = False; c.append(x)
        bpy.ops.object.select_all(action='DESELECT'); [x.select_set(True) for x in c + [ob]]; bpy.context.view_layer.objects.active = ob; c and bpy.ops.object.join(); ob = bpy.context.view_layer.objects.active; ob.data.validate(); ob.name = ob.data.name = n; bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob; bpy.ops.export_scene.gltf(filepath=f'{OUT}/{n}.glb', export_format='GLB', export_yup=True, use_selection=True, export_image_format='AUTO', export_animations=False); return sum(len(p.vertices) - 2 for p in ob.data.polygons)
    tri[2] = save(o, base + '_LOD2'); bpy.context.view_layer.objects.active = o; d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, (5000 if PX > 2048 else 3000) / tri[2]); d.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d'); tri[3] = save(o, base + '_LOD3')
os.makedirs(OUT + '/textures', exist_ok=True); lod1(); lod23(); print(base, 'triangles', tri, 'MB', [round(os.path.getsize(f'{OUT}/{base}_LOD{i}.glb') / 1e6, 1) for i in (1, 2, 3)], flush=True)
