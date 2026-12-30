"""python3 moonview.py <pack SourceAssets dir> <mitzpe.blend> <out dir> <moon_hero|moon_mitzpe|moon_rift|base_hero|base_street> [scale] [spp]   The proposed moon (moon.py) as real displaced ground, with Mitzpe standing on it."""
import sys, os, math, time
import bpy
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mathutils import Vector, Matrix
import moon as M, moonground as MG, newbase, subprocess, json
A = sys.argv; SRC, BASE, OUT, SHOT = os.path.abspath(A[1]), os.path.abspath(A[2]), os.path.abspath(A[3]), A[4]; SCALE = float(A[5]) if len(A) > 5 else 1; SPP = int(A[6]) if len(A) > 6 else 24; R = M.R
if BASE.endswith('.blend'): bpy.ops.wm.open_mainfile(filepath=BASE); sc = bpy.context.scene
else: bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; newbase.build(bpy, sc)
for o in list(bpy.data.objects):
    if o.name.startswith('MoonGround') or o.type in ('CAMERA',) or (o.type == 'LIGHT' and o.data.type == 'SUN'): bpy.data.objects.remove(o)
F = MG.frame(); X, Y, Z = F[:, 0], F[:, 1], F[:, 2]   # Mitzpe's axes in moon space: x and z along the ground, y up
to_b = lambda P: (lambda q: np.stack([q[..., 0], -q[..., 2], q[..., 1] - R], -1))(P @ F)   # moon space, metres from the middle, to the base's Blender space
def bpos(d, alt): return Vector(to_b(np.array(M.U(d) * (R + alt))[None])[0])
def patch(name, D, fine, wrap=False):
    n0, n1 = D.shape[:2]; O = M.at(D, fine); P = D * (R + O[..., 0])[..., None]; near = np.arccos(np.clip(D @ M.B, -1, 1)) * R < 2500; P[near] -= D[near] * np.where(np.arccos(np.clip(D[near] @ M.B, -1, 1)) * R < 322, 0.4, 0.0)[:, None]; V = to_b(P).reshape(-1, 3).astype('f4')
    if not BASE.endswith('.blend'):   # the mine: seven benches cut 95 m down, spoil thrown up round the rim
        q = np.hypot(V[:, 0] + 200, V[:, 1] + 900); q = q * (1 + 0.05 * np.sin(np.arctan2(V[:, 1] + 900, V[:, 0] + 200) * 3 + 1)); b_ = np.clip((235 - q) / 180, 0, 1) * 7; V[:, 2] -= (np.floor(b_) + np.clip((b_ % 1) * 3.2, 0, 1)) * 13.5 * (q < 235); V[:, 2] += 9 * np.exp(-((q - 262) / 20) ** 2)
    i = (np.arange(n0 - 1)[:, None] * n1 + np.arange(n1 - 1)).ravel(); Q = np.stack([i, i + 1, i + n1 + 1, i + n1], 1); k = len(Q) // 2 + n1 // 3; a, b, c = V[Q[k, 0]], V[Q[k, 1]], V[Q[k, 2]]
    if np.cross(b - a, c - a) @ (a + np.array([0, 0, R])) < 0: Q = Q[:, ::-1]
    me = bpy.data.meshes.new(name); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel()); me.loops.add(Q.size); me.loops.foreach_set('vertex_index', Q.ravel().astype('i4')); me.polygons.add(len(Q)); me.polygons.foreach_set('loop_start', np.arange(len(Q), dtype='i4') * 4); me.update(calc_edges=True); me.polygons.foreach_set('use_smooth', np.ones(len(Q), bool))
    c = M.colour(O).reshape(-1, 3); at = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', np.concatenate([c, np.ones((len(c), 1))], 1).astype('f4').ravel())
    m = bpy.data.materials.new('New_Moon'); m.use_nodes = True; nt = m.node_tree; bs = next(x for x in nt.nodes if x.type == 'BSDF_PRINCIPLED'); bs.inputs['Roughness'].default_value = 1; bs.inputs['Specular IOR Level'].default_value = 0.05; ca = nt.nodes.new('ShaderNodeVertexColor'); ca.layer_name = 'Col'; nt.links.new(ca.outputs[0], bs.inputs['Base Color'])
    if fine < 60:   # grit finer than the mesh, for the low views
        tc = nt.nodes.new('ShaderNodeTexCoord'); no = nt.nodes.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 0.02; no.inputs['Detail'].default_value = 8; bu = nt.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = 0.35; bu.inputs['Distance'].default_value = 9; nt.links.new(tc.outputs['Object'], no.inputs['Vector']); nt.links.new(no.outputs[0], bu.inputs['Height']); nt.links.new(bu.outputs[0], bs.inputs['Normal'])
    me.materials.append(m); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o
def cap(V, amax, n, fine, power=1.0):   # round patch of ground centred on direction V, out to amax radians; power > 1 packs the detail toward the middle
    a = M.U(np.cross([0.2, 1, 0.1], V)); b = np.cross(V, a); g = np.linspace(-1, 1, n); u, v = np.meshgrid(g, g); m = np.maximum(np.abs(u), np.abs(v)); r = np.hypot(u, v); k = m / np.maximum(r, 1e-9); u, v = u * k, v * k; t = np.hypot(u, v); q = t ** power * amax; s = np.sin(q) / np.maximum(t, 1e-9); return patch('Moon', (u * s)[..., None] * a + (v * s)[..., None] * b + np.cos(q)[..., None] * V, fine)
B, N1 = M.B, M.N1; E = M.U(np.cross(N1, B)); S_ = M.U(np.cross(B, E)); S_ = -S_ if S_ @ N1 > 0 else S_   # S_: along the ground from Mitzpe to the Rift
on = lambda x, y: M.U(B * math.cos(math.hypot(x, y) / R) + (E * x + S_ * y) / max(1e-6, math.hypot(x, y)) * math.sin(math.hypot(x, y) / R))   # metres east, metres toward the Rift
if SHOT == 'moon_hero':
    V = M.U(B + 0.22 * E - 0.02 * S_); cap(V, math.radians(82), round(1000 + 2000 * min(1, SCALE)), 75); eye, look, fov, up = bpos(V, 122000), bpos(V, -R), 40, -S_; sun = M.U(-0.80 * E - 0.42 * S_ + 0.60 * V)
elif SHOT.startswith('base_'):
    c = on(0, 0); cap(c, 0.5, round(1000 + 1600 * min(1, SCALE)), 3.0, 3.2); mb = lambda p: Vector(p)
    eye, look, fov = {'base_hero': (mb((-452, 318, 46)), mb((20, 40, 146)), 60), 'base_street': (mb((-62, -118, 9)), mb((-160, 60, 66)), 58), 'base_people': (mb((-118, -80, 3.5)), mb((-153, -5, 19)), 56), 'base_air': (mb((-720, -830, 520)), mb((20, 0, 0)), 40)}[SHOT]; up = B; sb = Vector({'base_hero': (-0.02, 0.86, 0.42), 'base_street': (0.7, -0.62, 0.34), 'base_people': (0.75, -0.5, 0.42), 'base_air': (0.8, 0.35, 0.42)}[SHOT]).normalized(); sun = np.array(sb.x * X - sb.y * Z + sb.z * Y)
elif SHOT == 'moon_mitzpe':
    c = on(-900, 1500); cap(c, 0.62, round(1000 + 2000 * min(1, SCALE)), 12, 2.6); eye, look, fov, up = bpos(on(-1500, -3300), 2300), bpos(on(700, 5200), -900), 42, B; sun = M.U(-0.86 * E + 0.18 * S_ + 0.36 * B)
else:
    eyeq = on(-21500, 10900); cap(on(-13500, 11500), 0.8, round(1000 + 2000 * min(1, SCALE)), 16, 2.2); eye, look, fov, up = bpos(eyeq, 3600), bpos(on(-6000, 12600), -2600), 46, B; sun = M.U(0.62 * E + 0.38 * S_ + 0.55 * B)
ub = lambda d: Vector((d @ X, -(d @ Z), d @ Y))
s = bpy.data.lights.new('Star', 'SUN'); s.energy = 4.6; s.color = (1, 0.96, 0.905); s.angle = math.radians(0.6); so = bpy.data.objects.new('Star', s); sc.collection.objects.link(so); so.rotation_mode = 'QUATERNION'; so.rotation_quaternion = ub(sun).to_track_quat('Z', 'Y')
w = bpy.data.worlds.new('Sky'); sc.world = w; w.use_nodes = True; nt = w.node_tree; bg = next(n for n in nt.nodes if n.type == 'BACKGROUND'); et = nt.nodes.new('ShaderNodeTexEnvironment'); et.image = bpy.data.images.load(f'{SRC}/Sky/T_Sky_LongLat.jpg'); tc = nt.nodes.new('ShaderNodeTexCoord'); nt.links.new(tc.outputs['Generated'], et.inputs[0]); nt.links.new(et.outputs[0], bg.inputs[0])
lp = nt.nodes.new('ShaderNodeLightPath'); mu = nt.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY_ADD'; mu.inputs[1].default_value = 0.68 if SHOT.startswith('base_') else 0.33; mu.inputs[2].default_value = 0.12; nt.links.new(lp.outputs['Is Camera Ray'], mu.inputs[0]); nt.links.new(mu.outputs[0], bg.inputs[1])
if SHOT == 'moon_hero':   # from orbit the base is a dozen pixels wide: its lamps would vanish, so its floodlit yard is laid in as a glow
    for x, y, r, e, col in ((0, 0, 260, 5, (1, 0.8, 0.5)), (700, -500, 150, 6, (0.75, 0.9, 1)), (-750, 250, 150, 6, (0.75, 0.9, 1)), (350, 800, 120, 6, (1, 0.6, 0.3))):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=bpos(on(x, y), 60)); m = bpy.data.materials.new('Glow'); m.use_nodes = True; bs = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); bs.inputs['Emission Color'].default_value = (*col, 1); bs.inputs['Emission Strength'].default_value = e; bpy.context.object.data.materials.append(m)
cd = bpy.data.cameras.new('Camera'); cd.clip_start = 1 if SHOT == 'base_people' else 10; cd.clip_end = 1e6; cd.sensor_fit = 'VERTICAL'; cd.angle = math.radians(fov); co = bpy.data.objects.new('Camera', cd); sc.collection.objects.link(co); sc.camera = co; co.rotation_mode = 'QUATERNION'; z = (eye - look).normalized(); x = ub(up).cross(z).normalized(); y = z.cross(x); co.location = eye; co.rotation_quaternion = Matrix((x, y, z)).transposed().to_quaternion()
if SHOT.startswith('base_'):   # whoever works beyond the paved yard stands on the ground itself
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); gr = [o for o in sc.objects if o.name.startswith('Ground') or o.name.startswith('Moon')]
    for o in [o for o in sc.objects if o.name.startswith('Crew_Suit') and math.hypot(*o.location[:2]) >= 320]:
        for q in gr: ok, p, *_ = q.ray_cast(Vector((*o.location[:2], 60)), Vector((0, 0, -1))); o.location.z = p.z if ok else o.location.z
    import check_feet
    for n_, _, d_ in check_feet.check(bpy, sc, quiet=True):   # on a painted kerb or a cable cover: step up onto it
        if d_ is not None and abs(d_) < 0.1: sc.objects[n_].location.z -= d_
    if os.environ.get('CHECK'): sys.exit(min(1, len(check_feet.check(bpy, sc))))
sc.render.engine = 'CYCLES'; c = sc.cycles; c.samples = SPP; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.03; c.use_denoising = True; c.max_bounces = 3; c.use_light_tree = True; sc.render.film_transparent = SHOT.startswith('base_'); sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = 0.35; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGB'; sc.use_nodes = False if hasattr(sc, 'use_nodes') else None
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = round(3840 * SCALE), round(2160 * SCALE), 100; sc.render.filepath = f'{OUT}/{SHOT}{"" if SCALE == 1 else "_test"}.png'; t0 = time.time(); OUTP = sc.render.filepath
if SHOT.startswith('base_'):   # the planet hangs in this sky: planet.py draws it from the same eye, in its own scene
    W_ = lambda p: (np.array([p.x, p.z, -p.y]) + np.array([0, R, 0])) @ F.T / 1000 + np.array([-478.8, 182.4, -296.4]); u0 = W_(eye + Vector((0, 0, 1000))) - W_(eye); f = f'{OUT}/sky_{SHOT}.png'
    PC = json.dumps(dict(p=W_(eye).tolist(), t=(W_(eye) + (W_(look) - W_(eye)) * 100).tolist(), up=u0.tolist(), fov=fov, sun=sun.tolist(), out=f)); STEP = os.environ.get('SKY', '')   # SKY=args writes the sky's camera and stops, SKY=have uses the sky already drawn: two smaller jobs where memory is short
    if STEP == 'args': open(f + '.json', 'w').write(PC); print('sky camera', f + '.json'); sys.exit()
    if STEP != 'have': subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'planet.py'), SRC, OUT, 'custom', str(SCALE), '10'], env={**os.environ, 'PCUSTOM': PC}, check=True, stdout=subprocess.DEVNULL)
    sc.render.filepath = OUTP[:-4] + '_fg.png'; sc.render.image_settings.color_mode = 'RGBA'
bpy.ops.render.render(write_still=True)
if SHOT.startswith('base_'): import cv2; a = cv2.imread(sc.render.filepath, -1).astype('f4'); b_ = cv2.imread(f).astype('f4'); k = a[..., 3:] / 255; cv2.imwrite(OUTP, (a[..., :3] * k + b_ * (1 - k)).astype('u1'))
print('rendered', SHOT, f'{time.time() - t0:.0f} s', flush=True)
