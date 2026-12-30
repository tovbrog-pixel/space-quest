"""python3 lod_view.py <glb dir> <lod dir> <SM_name> <out dir> close|switch|sparkle [d1,d2,d3 in metres]
close: the four versions side by side. switch: at each distance, the version before and after, at the headset's 20 pixels per degree.
sparkle: 6 frames of a slow turn at each distance; prints how much the picture jumps from frame to frame, per version (same light, no noise filter)"""
import bpy, sys, math, os, numpy as np
from mathutils import Vector, Matrix
G, D, N, O, W = sys.argv[1:6]; F = [f'{G}/{N}_HD.glb'] + [f'{D}/{N}_LOD{i}.glb' for i in (1, 2, 3)]; bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; S = []
for f in F: old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f); S.append([o for o in bpy.data.objects if o not in old and o.type == 'MESH'])
P = np.array([o.matrix_world @ Vector(c) for o in S[0] for c in o.bound_box]); mid = Vector((P.min(0) + P.max(0)) / 2); R = np.linalg.norm(np.ptp(P, axis=0)) / 2
l = bpy.data.lights.new('s', 'SUN'); l.energy = 4; l.angle = 0.005; q = bpy.data.objects.new('s', l); q.rotation_euler = (.75, .25, .4); sc.collection.objects.link(q); w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.02, .025, .035, 1)
cd = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cd); sc.collection.objects.link(co); sc.camera = co; cd.sensor_fit = 'HORIZONTAL'; sc.render.engine = 'CYCLES'; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 1; sc.render.threads_mode = 'FIXED'; sc.render.threads = 2; sc.view_settings.view_transform = 'Standard'; sc.cycles.use_adaptive_sampling = False
def shot(i, d, az, px, fov, spp, name):
    for k, o in enumerate(S): [setattr(x, 'hide_render', k != i) for x in o]
    v = Vector((math.cos(az) * 0.94, math.sin(az) * 0.94, .34)); co.location = mid + v * d; co.rotation_euler = v.to_track_quat('Z', 'Y').to_euler(); cd.angle = fov; cd.clip_start = d * 0.05; cd.clip_end = d * 5; sc.render.resolution_x, sc.render.resolution_y = px, px * 5 // 8; sc.cycles.samples = spp; f = f'{O}/{name}.png'; sc.render.filepath = f; bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(f); a = np.zeros(im.size[0] * im.size[1] * 4, 'f4'); im.pixels.foreach_get(a); a = a.reshape(im.size[1], im.size[0], 4)[..., :3].copy(); bpy.data.images.remove(im); return a
os.makedirs(O, exist_ok=True); view = -0.7
if W == 'close': [shot(i, R * 3.2, view, 900, math.radians(38), 24, f'{N}_close{i}') for i in range(4)]
else:
    for n, d in enumerate(float(x) for x in sys.argv[6].split(',')):
        px = max(24, int(2.3 * math.degrees(math.atan(R / d)) * 20)); fov = math.radians(px / 20)
        if W == 'switch': a, b = [shot(i, d, view, px, fov, 64, f'{N}_sw{n}_{i}') for i in (n, n + 1)]; m = np.maximum(a.max(2), b.max(2)) > .16; print(N, 'LOD%d->%d at %d m' % (n, n + 1, d), px, 'px wide; brightness', a[m].mean().round(3), '->', b[m].mean().round(3), 'mean change per pixel', np.abs(a - b)[m].mean().round(3), flush=True)
        else:
            for i in (0, n, n + 1) if n else (0, 1):
                X = [shot(i, d, view + k * 0.0012, px, fov, 4, 't%s' % N) for k in range(6)]; m = X[0].max(2) > .16; print(N, '%d m' % d, 'LOD%d' % i, 'frame to frame change', np.mean([np.abs(x - y)[m].mean() for x, y in zip(X[:-1], X[1:])]).round(4), flush=True)
