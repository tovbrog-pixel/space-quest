"""python3 conticscene.py build <Shilo.blend> <pictures> <suit.npz> <motion.npz> <out .blend>   The brothers and their van at Shilo's hull, as one scene.
python3 conticscene.py sky <pack SourceAssets> <folder> <shot> [width]   The planet behind a shot.
python3 conticscene.py shoot <scene.blend> <motion.npz> <suit.npz> <folder> <shot> <first:step:count> [width] [samples]   Pictures shot_####.png, laid over the sky.
Site frame as in conticmotion.py: the open panel lies at 110.5 m along Shilo and 455 m up on her command block."""
import sys, os, math, json, time, subprocess
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); pi = math.pi; X0, H0 = 110.5, 455.0
SHOTS = dict(torch=((-0.25, -2.0, 0.75), (0.55, -0.30, 0.22), 38), wide=((-4.0, -11.3, 2.5), (4.0, -2.6, -0.1), 42), mid=((0.75, -4.7, 0.55), (-0.12, -0.7, -0.10), 41), back=((-0.35, -3.0, 0.42), (0.05, -0.75, 0.02), 40), van=((3.6, -13.6, 1.3), (8.3, -4.2, 0.1), 40), tail=((-0.4, -6.6, 1.3), (5.0, -3.4, 0.0), 46))
def build(SH, D, SUIT, MO, OUT):
    import bpy; from mathutils import Vector, Matrix
    bpy.ops.wm.open_mainfile(filepath=SH); sc = bpy.context.scene; dg = bpy.context.evaluated_depsgraph_get()
    for o in list(sc.objects):
        if o.type == 'CAMERA' or (o.type == 'LIGHT' and o.data.type == 'SUN'): bpy.data.objects.remove(o)
    def wall(x, h): ok, p, *_ = sc.ray_cast(dg, Vector((x, -300, h)), Vector((0, 1, 0))); return p.y if ok else -70.0
    Y0 = min(wall(X0 + a, H0 + b) for a in (-2, -1, 0, 1, 2) for b in (-1.5, 0, 1.5)); print('wall at', Y0, 'elsewhere', [round(wall(X0 + a, H0) - Y0, 2) for a in range(-14, 6, 2)])
    if os.environ.get('VRWALL'): wall = lambda x, h: Y0 + (0.18 if h > -1.9 else 0.04)   # Shilo's lighter hull for the headset, whose skin lies 0.32 m deeper; the site stands 0.14 m deeper there
    for l in [o for o in sc.objects if o.type == 'LIGHT']:   # Shilo's own lamps far away only cost time
        if (l.matrix_world.translation - Vector((X0, Y0, H0))).length > 150: bpy.data.objects.remove(l)
    import conticvan as cv, conticmat, machinehd as M, gse; from gse import Part; gse.sc = sc; gse.COL['copper'] = ((0.42, 0.17, 0.075), 0.42, 0.75); paint = cv.painted; cv.painted = lambda k: cv.clean(k) if k in ('copper', 'black', 'dark', 'white', 'orange', 'yellow') else paint(k); gse.mat = cv.painted; old = {k: getattr(Part, k) for k in ('box', 'rod', 'hose')}; Part.box, Part.rod, Part.hose = M.box, M.rod, M.hose
    site = bpy.data.objects.new('Contic_Site', None); sc.collection.objects.link(site); site.location = (X0, Y0, H0)
    def done(p):
        for k, q, F in p.__dict__.pop('bodies', []): p.add(k, q, F)
        o = M.DONE(p); o.modifiers.clear(); o.modifiers.new('Split', 'EDGE_SPLIT').split_angle = math.radians(38); o.parent = site; return o
    P = lambda n: Part(n, bevel=0); g = P('Hull_Work_Site')
    def grab(a, b):
        a, b = np.array(a, float), np.array(b, float); g.rod('yellow', a + [0, -0.16, 0], b + [0, -0.16, 0], 0.021); n = max(1, round(np.linalg.norm(b - a) / 1.3))
        for i in range(n + 1): q = a + (b - a) * i / n; y = wall(X0 + q[0], H0 + q[2]) - Y0; g.rod('steel', q + [0, y + 0.02, 0], q + [0, -0.16, 0], 0.018); g.box('dark', q + [0, y - 0.012, 0], (0.12, 0.03, 0.12))
    for z in (-2.3, 2.1): grab((-13, 0, z), (4.4, 0, z))
    grab((3.4, 0, -2.1), (3.4, 0, 1.9))
    g.box('dark', (0, 0.12, 0.15), (2.46, 0.24, 2.36)); g.box('dark', (0, 0, 0), (2.5, 0.10, 1.9)).box('black', (0, -0.055, 0), (2.2, 0.02, 1.6))
    for c, x, z, w, h in (('grey', -0.8, 0.45, 0.45, 0.55), ('copper', -0.25, 0.5, 0.4, 0.4), ('grey', 0.35, 0.42, 0.5, 0.6), ('white', 0.85, 0.5, 0.3, 0.45), ('grey', -0.75, -0.4, 0.55, 0.5), ('orange', 0.0, -0.45, 0.6, 0.36), ('copper', 0.75, -0.4, 0.5, 0.42)): g.box(c, (x, -0.12, z), (w, 0.14, h)); [g.rod('chrome', (x + i * (w / 2 - 0.035), -0.185, z + j * (h / 2 - 0.035)), (x + i * (w / 2 - 0.035), -0.198, z + j * (h / 2 - 0.035)), 0.012) for i in (-1, 1) for j in (-1, 1)]
    [g.hose(c, [(a, -0.17, 0.22), (a + 0.03, -0.27, 0.12), (b, -0.25, -0.06), (b, -0.17, -0.24)], 0.018) for c, a, b in (('cred', -0.8, -0.6), ('navy', -0.3, -0.1), ('yellow', 0.2, 0.1), ('black', 0.5, 0.8), ('white', 0.9, 0.6))]; [g.rod('go' if i % 3 else 'amber', (-0.98 + 0.09 * i, -0.18, 0.62), (-0.98 + 0.09 * i, -0.200, 0.62), 0.016) for i in range(4)]
    an = 2.86; c, s = math.cos(an), math.sin(an); g.box('white', (1.32 - 0.56 * c, -0.05 - 0.56 * s, 0), (1.12, 0.045, 1.8), -(pi - an)); [g.box('grey', (1.32 - 0.56 * c + 0.0 + i * 0.27 * -c, -0.085 - 0.56 * s - i * 0.27 * s, j), (0.44, 0.02, 0.74), -(pi - an)) for i in (-1, 1) for j in (-0.43, 0.43)]; [g.rod('dark', (1.27, -0.05, z), (1.27, -0.05, z + 0.2), 0.03) for z in (-0.7, 0.5)]; [g.box('yellow', (x, -0.052, z), (0.24, 0.02, 0.06)) for x in (-1.1, 1.1) for z in (-0.87, 0.87)]; g.box('dark', (1.9, 0.09, 0), (1.3, 0.22, 0.3)); g.box('white', (0, -0.03, 1.2), (2.5, 0.05, 0.36))
    g.rod('chrome', (-0.55, -0.17, 0.36), (-0.55, -0.232, 0.36), 0.030, n=6); done(g)
    def sign(t, loc, size, k): o = gse.text(t, loc, size, (pi / 2, 0, 0), k); o.parent = site; return o
    sign('POWER BUS 4', (0, -0.058, 1.2), 0.24, 'dark'); sign('CLIP ON BEFORE YOU CLIMB', (-3.1, (wall(X0 - 3.1, H0 + 0.75) - Y0) - 0.02, 0.75), 0.17, 'dark')
    b = P('Tool_Bag'); b.box('orange', (1.55, -0.62, -1.35), (0.42, 0.24, 0.30)).box('dark', (1.55, -0.62, -1.18), (0.30, 0.05, 0.05)).rod('steel', (1.65, -0.62, -1.2), (1.79, -0.57, -0.99), 0.015).rod('yellow', (1.45, -0.60, -1.2), (1.40, -0.62, -1.02), 0.018).hose('yellow', [(1.55, -0.62, -1.17), (1.8, -0.75, -1.5), (2.2, -0.5, -2.0), (2.3, -0.16, -2.3)], 0.008); done(b)
    for x, z, a in ((-2.6, 1.6, 0.6), (3.4, 1.5, -0.7)): L_ = P('Site_Lamp'); L_.rod('dark', (x, 0.2, z), (x, -0.7, z + 0.25), 0.025).box('dark', (x, -0.75, z + 0.25), (0.4, 0.12, 0.26)).box('lamp', (x, -0.70, z + 0.15), (0.34, 0.1, 0.10)); done(L_); l = bpy.data.lights.new('Site', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y, l.energy, l.spread, l.color = 0.35, 0.2, 60, 2.2, (1, 0.95, 0.85); o = bpy.data.objects.new('Site', l); sc.collection.objects.link(o); o.parent = site; o.location = (x, -0.75, z + 0.05); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((a, 0.45, -0.6)).to_track_quat('-Z', 'Y')
    # the van, nose to the right, held to the rail by two booms
    Part.box, Part.rod, Part.hose = (old[k] for k in ('box', 'rod', 'hose')); van = cv.build(bpy, sc, D); Part.box, Part.rod, Part.hose = M.box, M.rod, M.hose; van.parent = site; van.location = (9.35, -5.0, -1.25); van.rotation_euler = (0, 0, -math.radians(20)); bpy.context.view_layer.update(); V = site.matrix_world.inverted() @ van.matrix_world; j = P('Mooring')
    for x, e in ((-3.0, (4.3, -0.16, -2.3)), (-1.2, (4.3, -0.16, 2.1))):
        a = np.array(V @ Vector((x, 1.15, 0.22 if e[2] < 0 else 1.9))); e = np.array(e); u = (e - a) / np.linalg.norm(e - a); m = a + u * np.linalg.norm(e - a) * 0.55; j.rod('dark', a - u * 0.12, a + u * 0.10, 0.085).rod('yellow', a, m, 0.055).rod('chrome', m, e - u * 0.10, 0.034).box('dark', e - u * 0.06, (0.16, 0.10, 0.12)).box('dark', e + [0, 0, -0.045], (0.14, 0.09, 0.05)); print('boom', x, 'length %.2f' % np.linalg.norm(e - a))
    done(j)
    # the brothers, their tools and lines; shoot() moves them
    Z = dict(np.load(SUIT))
    for w in (1, 2): me = conticmat.mesh(bpy, D, Z, w); o = bpy.data.objects.new(f'Brother{w}', me); sc.collection.objects.link(o); o.parent = site
    t = P('Wrench'); M.lathe(t, 'chrome', (0, -0.006, 0), (0, 1, 0), [(0, 0.020), (0, 0.040), (0.018, 0.040), (0.018, 0.020)], 24); t.box('chrome', (0, 0.003, -0.15), (0.026, 0.012, 0.24)).rod('cred', (0, 0.003, -0.19), (0, 0.003, -0.30), 0.017); done(t)
    t = P('Torch'); t.rod('dark', (0, 0, -0.10), (0, 0, 0.08), 0.022).rod('yellow', (0, 0, -0.02), (0, 0, 0.0), 0.0235).rod('copper', (0, 0, 0.08), (0, 0, 0.20), 0.009).rod('dark', (0, 0, -0.10), (0, 0, -0.16), 0.012); done(t)
    k = gse.EMI['arc'] = ((0.75, 0.88, 1.0), 140); t = P('Arc'); t.rod('arc', (0, 0, 0), (0, -0.018, 0), 0.016); done(t); l = bpy.data.lights.new('ArcLight', 'POINT'); l.color = (0.7, 0.85, 1); l.shadow_soft_size = 0.03; o = bpy.data.objects.new('ArcLight', l); sc.collection.objects.link(o); o.parent = site
    [cv.painted(k) for k in ('lamp', 'amber', 'orange')]
    for n in ('Line1', 'Line2', 'Sparks', 'TorchHose'): o = bpy.data.objects.new(n, bpy.data.meshes.new(n)); sc.collection.objects.link(o); o.parent = site
    for n, d, e, cc, ang in (('Star', (0.5515, -0.7420, 0.3810), 4.6, (1, 0.96, 0.905), math.radians(0.6)), ('Planetshine', (0.12, 0.88, -0.45), 0.5, (0.45, 0.65, 1), 1.2)): l = bpy.data.lights.new(n, 'SUN'); l.energy = e; l.color = cc; l.angle = ang; o = bpy.data.objects.new(n, l); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector(d).to_track_quat('Z', 'Y'); sc.collection.objects.link(o)
    w = sc.world or bpy.data.worlds.new('Dim'); sc.world = w; w.use_nodes = True; q = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); q.inputs[0].default_value = (0.02, 0.03, 0.05, 1); q.inputs[1].default_value = 0.6
    [setattr(n, 'samples', 1) for m in bpy.data.materials if m.node_tree for n in m.node_tree.nodes if n.type in ('AMBIENT_OCCLUSION', 'BEVEL')]; sc['Y0'] = Y0; json.dump(dict(Y0=Y0), open(os.path.join(os.path.dirname(OUT), 'film', 'site.json'), 'w')); bpy.ops.wm.save_as_mainfile(filepath=OUT, compress=False)
def tube(P, r, n=8):
    D = np.gradient(P, axis=0); D /= np.maximum(np.linalg.norm(D, axis=1), 1e-9)[:, None]; u = np.cross(D[0], [0.3, 0.2, 1]); V = []; a = np.arange(n) * 2 * pi / n
    for q, d in zip(P, D): u = u - d * (u @ d); u /= np.linalg.norm(u); V.append(q + (np.cos(a)[:, None] * u + np.sin(a)[:, None] * np.cross(d, u)) * r)
    return np.concatenate(V), [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(P) - 1) for j in range(n)]
def remesh(bpy, o, V, F, mats, ix=None): me = bpy.data.meshes.new(o.name); me.from_pydata(np.asarray(V).tolist(), [], F); [me.materials.append(bpy.data.materials[m]) for m in mats]; me.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); ix is not None and me.polygons.foreach_set('material_index', ix); old = o.data; o.data = me; bpy.data.meshes.remove(old)
def spline(P, k=6): P = np.array(P, float); t = np.linspace(0, len(P) - 1, (len(P) - 1) * k + 1); from scipy.interpolate import CubicSpline; return CubicSpline(np.arange(len(P)), P)(t)
def pose(bpy, M, Z, i):
    import conticsuit; O = bpy.data.objects; i %= len(M['G'])
    for w in (0, 1): me = O[f'Brother{w + 1}'].data; me.vertices.foreach_set('co', conticsuit.skin(Z, M['G'][i, w], M['T'][i, w]).astype('f4').ravel()); me.update(); remesh(bpy, O[f'Line{w + 1}'], *tube(spline(M['lines'][i, w], 4), 0.011), ['H_orange'])
    x, y, z, a = M['wrench'][i]; o = O['Wrench']; o.location = (-0.55, -0.215, 0.36); o.rotation_euler = (0, -a, 0)
    from mathutils import Vector; tip = np.array([0.60, -0.215, 0.30]); hold = M['torch'][i] + [0, 0.075, 0.03]; d = (tip - hold) / np.linalg.norm(tip - hold); o = O['Torch']; o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector(d).to_track_quat('Z', 'Y'); o.location = tip - d * 0.215; base = tip - d * 0.37; remesh(bpy, O['TorchHose'], *tube(spline([base, base - d * 0.12, (0.95, -0.55, -0.45), (1.35, -0.75, -0.95), (1.5, -0.62, -1.2)], 10), 0.009), ['H_black'])
    f = float(M['fire'][i]); O['Arc'].location = tip; O['Arc'].hide_render = f <= 0; O['ArcLight'].location = tip + [0, -0.10, 0]; O['ArcLight'].data.energy = 150 * f; O['ArcLight'].hide_render = f <= 0; s = O['Sparks']; s.hide_render = f <= 0
    if f > 0:
        R = np.random.default_rng(i); V, F, k = [], [], []
        for n in range(34): v = R.normal(0, 1, 3) * [1, 0.6, 1]; v[1] = -abs(v[1]); v /= np.linalg.norm(v); r = 0.75 * R.uniform(0.08, 1) ** 1.5; a_, b_ = tip + v * r, tip + v * (r + 0.03 + 0.05 * R.random()); q, g = tube(np.array([a_, (a_ + b_) / 2, b_]), 0.0028, 4); F += [tuple(x + 12 * n for x in y) for y in g]; V.append(q); k += [n % 2] * len(g)
        remesh(bpy, s, np.concatenate(V), F, ['H_lamp', 'H_amber'], np.array(k, 'i4'))
def lighten(bpy, sc, ao):
    """For the film: only what lies within 60 m of the panel, so that a picture takes seconds. ao: keep the dirt in Shilo's corners."""
    import bmesh; from mathutils import Vector
    if not ao:
        for m in bpy.data.materials:
            for x in (m.node_tree.nodes if m.node_tree else ()):
                if x.type == 'AMBIENT_OCCLUSION': [m.node_tree.links.remove(q) for o in x.outputs for q in list(o.links)]
    S = np.array([X0, sc['Y0'], H0])
    for o in list(sc.objects):
        if o.type != 'MESH' or o.parent and o.parent.name.startswith('Contic') or o.name.startswith(('Contic', 'Sign')): continue
        P = np.array([o.matrix_world @ Vector(v) for v in o.bound_box])
        if (S < P.min(0) - 40).any() or (S > P.max(0) + 40).any(): bpy.data.objects.remove(o); continue
        if len(o.data.polygons) < 2000: continue
        me = o.data; V = np.empty(len(me.vertices) * 3, 'f4'); me.vertices.foreach_get('co', V); mw = np.array(o.matrix_world); far = np.linalg.norm(V.reshape(-1, 3) @ mw[:3, :3].T + mw[:3, 3] - S, axis=1) > 60; b = bmesh.new(); b.from_mesh(me); bmesh.ops.delete(b, geom=[f for f in b.faces if all(far[v.index] for v in f.verts) and f.calc_area() < 200], context='FACES'); b.to_mesh(me); b.free()
def sky(SRC, OUT, shot, W=1920):
    e, l, fov = SHOTS[shot]; Y0 = json.load(open(f'{OUT}/site.json'))['Y0']; at = lambda p: (X0 + p[0], Y0 + p[1], H0 + p[2]); gm = lambda v: [v[0] / 1000, v[2] / 1000, -v[1] / 1000]; pc = [200 * v for v in (0.1205, -0.45197, -0.88385)]; e_, l_ = gm(at(e)), gm(at(l))
    subprocess.run([sys.executable, f'{HERE}/planet.py', SRC, OUT, 'custom', str(max(0.25, W / 3840)), '12'], env={**os.environ, 'PCUSTOM': json.dumps(dict(p=[a - b for a, b in zip(e_, pc)], t=[a - b + 1000 * (c - a) for a, b, c in zip(e_, pc, l_)], up=[0, 1, 0], fov=fov, sun=[0.5515, 0.3810, 0.7420], out=f'{OUT}/sky_{shot}.png'))}, stdout=subprocess.DEVNULL, check=True)
def shoot(BL, MO, SUIT, OUT, shot, rng, W=1280, SPP=24):
    import bpy, cv2; from mathutils import Vector
    bpy.ops.wm.open_mainfile(filepath=BL); sc = bpy.context.scene; Y0 = sc['Y0']; e, l, fov = SHOTS[shot]; at = lambda p: Vector((X0 + p[0], Y0 + p[1], H0 + p[2])); cd = bpy.data.cameras.new('C'); cd.clip_start = 0.1; cd.clip_end = 1e4; cd.sensor_fit = 'VERTICAL'; cd.angle = math.radians(fov); co = bpy.data.objects.new('C', cd); sc.collection.objects.link(co); sc.camera = co; co.location = at(e); co.rotation_mode = 'QUATERNION'; co.rotation_quaternion = (at(l) - at(e)).to_track_quat('-Z', 'Y')
    sc.render.engine = 'CYCLES'; c = sc.cycles; c.samples = SPP; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.05 if SPP < 40 else 0.03; c.use_denoising = True; c.max_bounces = 3; c.use_light_tree = True; c.sample_clamp_indirect = 6; sc.render.film_transparent = True; sc.render.use_persistent_data = True; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = 0.2
    if os.environ.get('THREADS'): sc.render.threads_mode = 'FIXED'; sc.render.threads = int(os.environ['THREADS'])
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = W, W * 9 // 16, 100; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; M, Z = dict(np.load(MO)), dict(np.load(SUIT)); a, st, n = (int(v) for v in rng.split(':')); bg = cv2.resize(cv2.imread(f'{OUT}/sky_{shot}.png'), (W, W * 9 // 16), interpolation=cv2.INTER_AREA).astype('f4') / 255
    fast = os.environ.get('FAST'); box = [float(v) for v in os.environ['BOX'].split(',')] if os.environ.get('BOX') else None   # BOX: left, top, right, bottom of the part that moves, 0 to 1; the rest comes from the picture plate_<shot>.png
    if fast: lighten(bpy, sc, fast == 'ao'); c.max_bounces = 2; c.adaptive_threshold = 0.08
    if os.environ.get('PLATE'): [setattr(o, 'hide_render', True) for o in sc.objects if o.name in ('Brother1', 'Brother2', 'Line1', 'Line2')]
    if box: r = sc.render; r.use_border = True; r.use_crop_to_border = False; r.border_min_x, r.border_max_x, r.border_min_y, r.border_max_y = box[0], box[2], 1 - box[3], 1 - box[1]; plate = cv2.imread(f'{OUT}/plate_{shot}.png').astype('f4') / 255; H = W * 9 // 16; mask = np.zeros((H, W, 1), 'f4'); e_ = 14; g = lambda v, n, d: round(v * n) + (d * e_ if 0 < v < 1 else 0); mask[g(box[1], H, 1):g(box[3], H, -1), g(box[0], W, 1):g(box[2], W, -1)] = 1; mask = cv2.GaussianBlur(mask, (0, 0), e_ / 3)[..., None]
    for q in range(n):
        i = a + q * st; f_ = f'{OUT}/{shot}_{i:04d}.png'
        if os.path.exists(f_) and not os.environ.get('AGAIN'): continue
        t0 = time.time(); pose(bpy, M, Z, i); sc.render.filepath = f_[:-4] + '_fg.png'; bpy.ops.render.render(write_still=True); f = cv2.imread(sc.render.filepath, -1).astype('f4') / 255; os.remove(sc.render.filepath); al = f[..., 3:]; im = f[..., :3] * al + bg * (1 - al); hot = np.maximum(im - 0.85, 0); k = W / 1920; im = im + 0.8 * cv2.GaussianBlur(hot, (0, 0), 5 * k) + 0.6 * cv2.GaussianBlur(hot, (0, 0), 22 * k); im = im * mask + plate * (1 - mask) if box else im; cv2.imwrite(f_, (np.clip(im, 0, 1) * 255 + 0.5).astype('u1')); print(shot, i, f'{time.time() - t0:.1f} s', flush=True)
if __name__ == '__main__':
    A_ = sys.argv; full = lambda a: os.path.abspath(a)
    if A_[1] == 'build': build(*[full(a) for a in A_[2:7]])
    elif A_[1] == 'sky': sky(full(A_[2]), full(A_[3]), A_[4], int(A_[5]) if len(A_) > 5 else 1920)
    else: shoot(*[full(a) for a in A_[2:6]], A_[6], A_[7], int(A_[8]) if len(A_) > 8 else 1280, int(A_[9]) if len(A_) > 9 else 24)
