"""python3 baypic.py <bay folder> <Shilo .npz> <Gidon folder> <picture> <eye along,back,up m> <target along,back,up> <lens mm> [samples] [width] [first:step:count of frames] [motion .bin from tools/crew/play.cpp]
A preview in Blender of what bayset.py placed, with people bent by the same C++ that runs in Unreal. Unreal's light differs. With several frames the picture's name gets a number."""
import sys, os, csv, math
import numpy as np, bpy
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import meshio
os.environ.setdefault('CREW', os.path.join(sys.argv[1], '..', 'crew')); from mathutils import Matrix
D, SH, GID, PIC = sys.argv[1:5]; eye, to = ([float(v) for v in a.split(',')] for a in sys.argv[5:7]); LENS = float(sys.argv[7]); SPP = int(sys.argv[8]) if len(sys.argv) > 8 else 24; WD = int(sys.argv[9]) if len(sys.argv) > 9 else 1280; FR = [int(v) for v in (sys.argv[10] if len(sys.argv) > 10 else '0:1:1').split(':')]; BIN = sys.argv[11]; DOORS = sys.argv[12] if len(sys.argv) > 12 else None
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; FL = -18950.0
B = lambda along, back, up: Vector((back + 0.0, -along, up))   # Unreal X, Y, Z from pad 3 -> Blender metres x, -y, z
def at(o, X, Y, Z, yaw): o.location = ((X - 200) / 100, -(Y - 136000) / 100, (Z - FL) / 100); o.rotation_euler = (0, 0, -math.radians(yaw)); return o
def tex(kind, body):
    k = f'{body}_{kind}'; m = bpy.data.materials.get(k)
    if m: return m
    m = bpy.data.materials.new(k); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; L = nt.links.new
    def t(f, c): x = nt.nodes.new('ShaderNodeTexImage'); x.image = bpy.data.images.load(f'{D}/{f}.png', check_existing=True); x.image.colorspace_settings.name = c; return x
    mach = kind == 'Machine'; pre = f'T_Bay_{body}' if mach else f'T_Crew_{body}'; c = t(pre + ('_Hair_BC' if kind == 'Hair' else '_BC'), 'sRGB'); L(c.outputs[0], b.inputs['Base Color'])
    if kind == 'Hair': L(c.outputs[1], b.inputs['Alpha']); b.inputs['Roughness'].default_value = 0.6; return m
    o = t(pre + '_ORM', 'Non-Color'); s = nt.nodes.new('ShaderNodeSeparateColor'); L(o.outputs[0], s.inputs[0]); L(s.outputs[1], b.inputs['Roughness']); L(s.outputs[2], b.inputs['Metallic'])
    if mach: q = nt.nodes.new('ShaderNodeNormalMap'); w = t(pre + '_N', 'Non-Color'); L(w.outputs[0], q.inputs[1]); L(q.outputs[0], b.inputs['Normal'])
    if mach: e = t(pre + '_E', 'sRGB'); L(e.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 6
    return m
have = {}
def get(mesh):
    if mesh not in have: bpy.ops.import_scene.gltf(filepath=f'{D}/{mesh}_HD.glb'); o = bpy.context.selected_objects[0]; o.data.materials[0] = tex('Machine', mesh[7:]); have[mesh] = o.data; bpy.data.objects.remove(o)
    return have[mesh]
def glass():
    m = bpy.data.materials.get('Glass')
    if m: return m
    m = bpy.data.materials.new('Glass'); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N = nt.nodes.new; L = nt.links.new; o = N('ShaderNodeOutputMaterial'); mx = N('ShaderNodeMixShader'); f = N('ShaderNodeFresnel'); f.inputs[0].default_value = 1.35; t = N('ShaderNodeBsdfTransparent'); t.inputs[0].default_value = (0.86, 0.92, 0.95, 1); g = N('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value = 0.05; L(f.outputs[0], mx.inputs[0]); L(t.outputs[0], mx.inputs[1]); L(g.outputs[0], mx.inputs[2]); L(mx.outputs[0], o.inputs[0]); return m
def room(name):
    if name not in have: g = name.endswith('_Glass'); bpy.ops.import_scene.gltf(filepath=f'{D}/{name}{"" if g else "_HD"}.glb'); o = bpy.context.selected_objects[0]; o.data.materials[0] = glass() if g else tex('Machine', name[7:]); have[name] = o.data; bpy.data.objects.remove(o)
    return have[name]
LEAVES = []
if os.path.exists(f'{D}/Bay_Rooms.csv'):
    for r in csv.DictReader(open(f'{D}/Bay_Rooms.csv')): o = bpy.data.objects.new(r['Name'], room(r['Mesh'])); sc.collection.objects.link(o); at(o, *(float(r[k]) for k in ('X', 'Y', 'Z', 'Yaw')))
    for r in csv.DictReader(open(f'{D}/Bay_Doors.csv')): o = bpy.data.objects.new(r['Name'], room(r['Mesh'])); sc.collection.objects.link(o); LEAVES.append((o, [float(r[k]) for k in ('X', 'Y', 'Z', 'Yaw', 'SlideX', 'SlideY', 'SlideZ')]))
SWUNG = np.fromfile(DOORS, 'f4').reshape(-1, len(LEAVES)) if DOORS else None
for r in csv.DictReader(open(f'{D}/Bay_Places.csv')): o = bpy.data.objects.new(r['Name'], get(r['Mesh'])); sc.collection.objects.link(o); at(o, *(float(r[k]) for k in ('X', 'Y', 'Z', 'Yaw')))
_w = os.path.join(D, '..'); sys.argv = ['x', f'{_w}/crew', f'{_w}/light', f'{D}/motion.npz', D]; import bodyset
PEOPLE = list(csv.DictReader(open(f'{D}/Bay_People.csv'))); nb = len(bodyset.KEEP); DATA = np.fromfile(BIN, 'f4').reshape(-1, len(PEOPLE), 5 + 7 * nb); FOLK = []
for i, r in enumerate(PEOPLE):
    n, _, k = r['Body'].partition('_'); d = DATA[FR[0], i]; away = np.linalg.norm([(d[1] - 1360) - eye[0], (d[0] - 2) - eye[1]]); V, F, U, M, w, _ = bodyset.body(n, k, 0 if away < 14 else 1 if away < 35 else 2 if away < 70 else 3); me = bpy.data.meshes.new(r['Name']); me.from_pydata(V.tolist(), [], F.tolist()); U = np.dstack([U[:, :, 0], 1 - U[:, :, 1]]); me.uv_layers.new(name='UV').data.foreach_set('uv', U.astype('f4').ravel()); me.materials.append(tex('Body', n)); me.materials.append(tex('Hair', n)); me.polygons.foreach_set('material_index', M.astype('i4')); me.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); o = bpy.data.objects.new(r['Name'], me); sc.collection.objects.link(o); c = None
    if r['Pushes']: c = bpy.data.objects.new(r['Name'] + '_cart', get(r['Pushes'])); sc.collection.objects.link(c)
    if r.get('Rides'): c = bpy.data.objects.new(r['Name'] + '_ride', get(r['Rides'])); sc.collection.objects.link(c)
    FOLK.append((o, c, V, w, [float(r[k]) for k in ('SeatX', 'SeatY', 'SeatZ')] if r.get('Rides') else None))
def pose(f):
    from scipy.spatial.transform import Rotation as Ro
    for (o, a), k in zip(LEAVES, SWUNG[f % len(SWUNG)] if SWUNG is not None else [0] * len(LEAVES)): at(o, a[0] + a[4] * k, a[1] + a[5] * k, a[2] + a[6] * k, a[3])
    for (o, c, V, w, seat), d in zip(FOLK, DATA[f % len(DATA)]):
        T = d[5:].reshape(nb, 7); P = np.zeros_like(V); G = Ro.from_quat(T[:, 3:]).as_matrix()
        for j, b in enumerate(bodyset.KEEP):
            k = w[:, bodyset.ORDER.index(b)]; u = k > 1e-4; P[u] += k[u, None] * ((V[u] - bodyset.H[b]) @ G[j].T + T[j, :3])
        o.data.vertices.foreach_set('co', P.astype('f4').ravel()); o.data.update(); yaw = math.degrees(d[3]); at(o, *(d[:3] * 100), yaw); cs, sn = math.cos(d[3]), math.sin(d[3])
        if seat: at(o, d[0] * 100 + seat[0] * cs - seat[1] * sn, d[1] * 100 + seat[0] * sn + seat[1] * cs, d[2] * 100 + seat[2], yaw); at(c, *(d[:3] * 100), yaw); continue
        if c: at(c, d[0] * 100 + 113 * math.cos(d[3]), d[1] * 100 + 113 * math.sin(d[3]), d[2] * 100, yaw)
def plain(n, c, r=0.6): m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs[0].default_value = (*c, 1); b.inputs['Roughness'].default_value = r; return m
s = np.load(SH); v = (s['v'] - [200, 136000, FL]) / 100 * [1, -1, 1]; f = s['f']; c = v[f]; f = f[(np.abs(c[:, :, 0]).min(1) < 130) & (np.abs(c[:, :, 1]).min(1) < 150) & (c[:, :, 2].min(1) < 60) & (c[:, :, 2].max(1) > -15)]; me = bpy.data.meshes.new('Bay'); me.from_pydata(v.tolist(), [], f.tolist()); me.materials.append(plain('Bay', (0.2, 0.21, 0.22), 0.7)); sc.collection.objects.link(bpy.data.objects.new('Bay', me))
for n, y, z in (('SM_Gidon_Ivory', 136000, -18740), ('SM_Gidon_Wingman_Ivory', 131200, -18780)):
    bpy.ops.import_scene.gltf(filepath=f'{GID}/{n}.glb'); e = bpy.data.objects.new(n, None); sc.collection.objects.link(e); new = list(bpy.context.selected_objects); [setattr(o, 'parent', e) for o in new if o.parent is None]; at(e, 200, y, z, 180)
if os.environ.get('LAMPS'):   # the lamps of shofar_bay_plan.py, as "x y z candelas spot" in Unreal cm, a line each; the sky light stays out
    for r in open(os.environ['LAMPS']):
        X, Y, Z, cd, spot = (float(q) for q in r.split()); l = bpy.data.lights.new('L', 'SPOT' if spot else 'POINT'); l.energy = cd * 4 * math.pi; l.shadow_soft_size = 0.5
        if spot: l.spot_size = math.radians(2 * spot); l.spot_blend = 0.5
        o = bpy.data.objects.new('L', l); at(o, X, Y, Z, 0); sc.collection.objects.link(o)
else:
    for x, w in ((0, 9000), (-48, 7000), (48, 7000)): l = bpy.data.lights.new('L', 'AREA'); l.size = 14; l.energy = w; o = bpy.data.objects.new('L', l); o.location = B(x, 0, 22); sc.collection.objects.link(o)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0.10, 0.12, 0.15, 1) if not os.environ.get('LAMPS') else (0.004, 0.007, 0.02, 1); sc.view_settings.exposure = float(os.environ.get('EXPOSE', 0))
c = bpy.data.cameras.new('c'); c.lens = LENS; o = bpy.data.objects.new('c', c); o.location = B(*eye); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = (B(*to) - B(*eye)).to_track_quat('-Z', 'Y'); sc.collection.objects.link(o); sc.camera = o
sc.render.engine = 'CYCLES'; sc.cycles.samples = SPP; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 3 if not os.environ.get('LAMPS') else 0; sc.render.resolution_x = WD; sc.render.resolution_y = WD * 9 // 16; sc.view_settings.view_transform = 'AgX'; sc.render.use_persistent_data = True
for f in range(FR[2]): pose(FR[0] + f * FR[1]); sc.render.filepath = PIC if FR[2] == 1 else f'{PIC[:-4]}_{FR[0] + f * FR[1]:04d}.png'; bpy.ops.render.render(write_still=True)
