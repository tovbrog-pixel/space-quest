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
    if SERVE is not None: serve(f)
    from scipy.spatial.transform import Rotation as Ro
    for (o, a), k in zip(LEAVES, SWUNG[f % len(SWUNG)] if SWUNG is not None else [0] * len(LEAVES)): at(o, a[0] + a[4] * k, a[1] + a[5] * k, a[2] + a[6] * k, a[3])
    for (o, c, V, w, seat), d in zip(FOLK, DATA[f % len(DATA)]):
        T = d[5:].reshape(nb, 7); P = np.zeros_like(V); G = Ro.from_quat(T[:, 3:]).as_matrix()
        for j, b in enumerate(bodyset.KEEP):
            k = w[:, bodyset.ORDER.index(b)]; u = k > 1e-4; P[u] += k[u, None] * ((V[u] - bodyset.H[b]) @ G[j].T + T[j, :3])
        o.data.vertices.foreach_set('co', P.astype('f4').ravel()); o.data.update(); yaw = math.degrees(d[3]); at(o, *(d[:3] * 100), yaw); cs, sn = math.cos(d[3]), math.sin(d[3])
        if seat: at(o, d[0] * 100 + seat[0] * cs - seat[1] * sn, d[1] * 100 + seat[0] * sn + seat[1] * cs, d[2] * 100 + seat[2], yaw); at(c, *(d[:3] * 100), yaw); continue
        if c: at(c, d[0] * 100 + 113 * math.cos(d[3]), d[1] * 100 + 113 * math.sin(d[3]), d[2] * 100, yaw)
SERVE = None
if os.environ.get('SERVICE'):   # the numbers of shofar-unreal/tools/crew/service.cpp, at the same pictures a second as the motion .bin: the service on pad 3 over it
    names = list(dict.fromkeys(r['Worker'] for r in csv.DictReader(open(f'{D}/Bay_Service_Stops.csv')))); k = 53 + len(names) * (8 + 7 * nb); SERVE = np.fromfile(os.environ['SERVICE'], 'f4').reshape(-1, k + 156); where = [next(i for i, r in enumerate(PEOPLE) if r['Name'] == n) for n in names]
    def extra(mesh): o = bpy.data.objects.new(mesh, get('SM_Bay_' + mesh)); sc.collection.objects.link(o); return o
    MID, TOP, ROUNDS, NOZ, PLUG, TORCH = extra('Loader_Mid'), extra('Loader_Cradle'), [extra('Missile') for _ in range(4)], extra('Nozzle'), extra('Nozzle'), extra('Torch'); PLUG.scale = (0.6, 0.6, 0.6)
    ROPE = []
    for r in (0.030, 0.014): q = bpy.data.curves.new('Rope', 'CURVE'); q.dimensions = '3D'; q.bevel_depth = r; q.use_fill_caps = True; sp = q.splines.new('POLY'); sp.points.add(23); m = bpy.data.materials.new('Rope'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (0.012, 0.012, 0.013, 1); m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.55; q.materials.append(m); o = bpy.data.objects.new('Rope', q); sc.collection.objects.link(o); ROPE.append(o)
    me = bpy.data.meshes.new('Sparks'); SPARKS = bpy.data.objects.new('Sparks', me); m = bpy.data.materials.new('Spark'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value = (1, 0.55, 0.18, 1); b.inputs['Emission Strength'].default_value = 60; me.materials.append(m); sc.collection.objects.link(SPARKS); l = bpy.data.lights.new('Arc', 'POINT'); l.color = (0.75, 0.85, 1); l.shadow_soft_size = 0.02; ARC = bpy.data.objects.new('Arc', l); sc.collection.objects.link(ARC); SEAM = [float(next(r for r in csv.DictReader(open(f'{D}/Bay_Service_Points.csv')) if r['Name'] == 'Seam')[k]) for k in 'XYZ']

def serve(f):
    d = SERVE[min(f, len(SERVE) - 1)]; W = d[53:53 + len(names) * (8 + 7 * nb)].reshape(len(names), -1); L = lambda p: Vector((p[0] - 2, -(p[1] - 1360), p[2] - FL / 100)); aim = lambda o, p, w: (setattr(o, 'location', L(p)), setattr(o, 'rotation_mode', 'QUATERNION'), setattr(o, 'rotation_quaternion', Vector((w[0], -w[1], w[2])).to_track_quat('X', 'Z')))
    for i, w in zip(where, W): q = DATA[f % len(DATA), i]; q[:3] = w[:3]; q[3] = math.radians(w[3]); q[5:] = w[8:]
    k = names.index('Armorer_1'); p, yaw = W[k, :3] * 100, float(W[k, 3]); at(MID, *p, yaw).location.z += d[18] / 2; at(TOP, *p, yaw).location.z += d[18]
    for i, o in enumerate(ROUNDS): q = d[19 + 4 * i:23 + 4 * i]; at(o, *(q[1:] * 100), yaw if q[0] < 1 else 180)
    e = d[-156:].reshape(2, 26, 3); aim(NOZ, e[0, 0], e[0, 1]); aim(PLUG, e[1, 0], e[1, 1])
    for o, q in zip(ROPE, e): [setattr(pt, 'co', (*L(p), 1)) for pt, p in zip(o.data.splines[0].points, q[2:])]
    h = d[47:53].reshape(2, 3).copy(); h[:, 2] += 1.735; h[:, 1] -= 0; s_ = np.array(SEAM) / 100; i = names.index('Mechanic_1'); y = math.radians(W[i, 3]); h[:, 0] += 0.29 * math.cos(y); h[:, 1] += 0.29 * math.sin(y); clip = W[i, 5]; w = s_ - h[1]; TORCH.hide_render = bool(np.linalg.norm(w) > 0.4); aim(TORCH, h[1], w / np.linalg.norm(w)); on = d[6] > 0.5; ARC.data.energy = (60 + 90 * abs(math.sin(f * 12.9898) * 43758.5 % 1)) * on; ARC.location = L(s_ + [0, 0.06, 0]); V, F = [], []
    for j in range(70 * on):
        c = lambda n: (math.sin(n * 12.9898 + 4.1) * 43758.5453) % 1; life = 0.35 + 0.5 * c(j * 1.7); turn = d[0] / life + c(j * 3.1); of = math.floor(turn); age = (turn - of) * life; sd = j * 7.3 + of * 1.13; side = c(sd) * 6.2831853; wide = 0.25 + 1.5 * c(sd + 0.31); quick = 1 + 2.4 * c(sd + 0.77); vel = np.array([-wide * math.cos(side), quick, wide * math.sin(side) + 0.6 - 9.81 * age]); pos = np.array([-wide * math.cos(side) * age, quick * age, (wide * math.sin(side) + 0.6) * age - 4.905 * age * age])
        if pos[2] < -2.8: continue
        a, b2 = L(s_ + pos), L(s_ + pos - vel * 0.022); t = Vector((0, 0, 0.0035)); V += [a + t, a - t, b2]; F.append((len(V) - 3, len(V) - 2, len(V) - 1))
    SPARKS.data.clear_geometry(); SPARKS.data.from_pydata([tuple(v) for v in V], [], F)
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
