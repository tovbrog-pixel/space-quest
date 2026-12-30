"""python3 view.py <out.png> <w> <h> <samples> <az> <el> <blend>...   three-quarter views on a plain ground, one picture per model: out_<n>.png. LENS=70 BG=r,g,b"""
import bpy, sys, os, math, numpy as np
from mathutils import Vector
O, W, H, SPP, AZ, EL = sys.argv[1], *[int(x) for x in sys.argv[2:5]], *[float(x) for x in sys.argv[5:7]]
for f in sys.argv[7:]:
    bpy.ops.wm.open_mainfile(filepath=f); sc = bpy.context.scene; r = next(o for o in bpy.data.objects if o.parent is None); r.matrix_world.identity(); bpy.context.view_layer.update(); n = os.path.basename(f)[:-6]
    for o in list(bpy.data.objects):
        if o.name.startswith('Crew'): bpy.data.objects.remove(o)
    [setattr(q, 'samples', 1) for m in bpy.data.materials if m.use_nodes for q in m.node_tree.nodes if q.type == 'AMBIENT_OCCLUSION']
    P = np.array([o.matrix_world @ Vector(c) for o in r.children if o.type == 'MESH' and 'lamp' not in o.name and 'mast' not in o.name for c in o.bound_box]); P = []
    for o in r.children:
        if o.type == 'MESH' and 'lamp' not in o.name: a = np.zeros(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', a); a = a.reshape(-1, 3)[::7]; P.append(a @ np.array(o.matrix_world)[:3, :3].T + np.array(o.matrix_world)[:3, 3])
    P = np.concatenate(P); mid = (P.min(0) + P.max(0)) / 2; R = np.linalg.norm(np.ptp(P, axis=0)) / 2
    sc.render.engine = 'CYCLES'; c = sc.cycles; c.samples = SPP; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.05; c.use_denoising = True; c.max_bounces = 4; c.transparent_max_bounces = 6; c.use_light_tree = True; sc.render.film_transparent = True; sc.render.threads_mode = 'FIXED'; sc.render.threads = int(os.environ.get('THREADS', 4))
    w = bpy.data.worlds.new('Studio'); sc.world = w; w.use_nodes = True; bg = next(q for q in w.node_tree.nodes if q.type == 'BACKGROUND'); bg.inputs[0].default_value = (0.50, 0.62, 0.80, 1); bg.inputs[1].default_value = float(os.environ.get('FILL', 0.35))
    a, e = math.radians(AZ), math.radians(EL); d = Vector((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e))); q = d.to_track_quat('Z', 'Y'); rt, up = q @ Vector((1, 0, 0)), q @ Vector((0, 1, 0))
    for nm, v, en, col in (('Key', rt * 0.75 + up * 0.75 + d * 0.55, 4.6, (1, .96, .9)), ('Rim', rt * -0.9 + up * 0.35 - d * 0.75, 2.6, (.6, .75, 1))): l = bpy.data.lights.new(nm, 'SUN'); l.energy = en; l.color = col; l.angle = 0.02; lo = bpy.data.objects.new(nm, l); sc.collection.objects.link(lo); lo.rotation_mode = 'QUATERNION'; lo.rotation_quaternion = v.to_track_quat('Z', 'Y')
    cd = bpy.data.cameras.new('V'); cd.lens = float(os.environ.get('LENS', 70)); co = bpy.data.objects.new('V', cd); sc.collection.objects.link(co); sc.camera = co; co.rotation_mode = 'QUATERNION'; co.rotation_quaternion = q; sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = W, H, 100
    tx, ty = 18 / cd.lens, 18 / cd.lens * H / W; Q = P - mid; cx = cy = 0
    for _ in range(3):   # centre the picture on what is seen
        X, Y, Z = Q @ np.array(rt) - cx, Q @ np.array(up) - cy, Q @ np.array(d); D = max(np.max(np.abs(X) / tx + Z), np.max(np.abs(Y) / ty + Z)) * 1.06; sx, sy = X / (D - Z), Y / (D - Z); cx += (sx.max() + sx.min()) / 2 * D; cy += (sy.max() + sy.min()) / 2 * D
    co.location = Vector(mid) + rt * cx + up * cy + d * D; cd.clip_start = D * 0.002; cd.clip_end = D * 6
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = float(os.environ.get('EXP', 0.5)); sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.filepath = os.path.abspath(f'{O[:-4]}_{n}.png'); bpy.ops.render.render(write_still=True)
