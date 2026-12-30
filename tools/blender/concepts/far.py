"""python3 far.py <out dir> <view:az,el> <blend>...   flat (no perspective) pictures of a model in sunlight, with its scale, for farsheet.py"""
import bpy, sys, os, math, json, numpy as np
from mathutils import Vector
O = sys.argv[1]; VN, ae = sys.argv[2].split(':'); AZ, EL = [math.radians(float(x)) for x in ae.split(',')]
for f in sys.argv[3:]:
    bpy.ops.wm.open_mainfile(filepath=f); sc = bpy.context.scene; r = next(o for o in bpy.data.objects if o.parent is None); r.matrix_world.identity(); n = os.path.basename(f)[:-6]
    for o in list(bpy.data.objects):
        if o.name.startswith('Crew') or (o.type == 'LIGHT' and o.name[:6] != 'engine'): bpy.data.objects.remove(o)
    [m.node_tree.nodes.remove(q) for m in bpy.data.materials if m.use_nodes for q in list(m.node_tree.nodes) if q.type == 'AMBIENT_OCCLUSION' and 0]; [setattr(q, 'samples', 1) for m in bpy.data.materials if m.use_nodes for q in m.node_tree.nodes if q.type == 'AMBIENT_OCCLUSION']
    bpy.context.view_layer.update(); P = np.concatenate([np.array([o.matrix_world @ Vector(c) for c in o.bound_box]) for o in r.children if o.type == 'MESH' and 'lamp' not in o.name]); mid = (P.min(0) + P.max(0)) / 2; span = np.linalg.norm(np.ptp(P, axis=0)) * 1.02
    sc.render.engine = 'CYCLES'; c = sc.cycles; c.samples = 12; c.use_denoising = True; c.max_bounces = 3; sc.render.film_transparent = True; sc.render.threads_mode = 'FIXED'; sc.render.threads = 2
    w = bpy.data.worlds.new('S'); sc.world = w; w.use_nodes = True; bg = next(q for q in w.node_tree.nodes if q.type == 'BACKGROUND'); bg.inputs[0].default_value = (0.3, 0.45, 0.8, 1); bg.inputs[1].default_value = 0.12
    d = Vector((math.sin(AZ) * math.cos(EL), math.cos(AZ) * math.cos(EL), math.sin(EL))); q = d.to_track_quat('Z', 'Y'); rt, up = q @ Vector((1, 0, 0)), q @ Vector((0, 1, 0))
    l = bpy.data.lights.new('K', 'SUN'); l.energy = 4.4; l.color = (1, .96, .905); lo = bpy.data.objects.new('K', l); sc.collection.objects.link(lo); lo.rotation_mode = 'QUATERNION'; lo.rotation_quaternion = (rt * 0.7 + up * 0.7 + d * 0.6).to_track_quat('Z', 'Y')
    cd = bpy.data.cameras.new('V'); cd.type = 'ORTHO'; cd.ortho_scale = span; cd.clip_end = span * 6; co = bpy.data.objects.new('V', cd); sc.collection.objects.link(co); sc.camera = co; co.rotation_mode = 'QUATERNION'; co.rotation_quaternion = q; co.location = Vector(mid) + d * span * 2
    sc.render.resolution_x = sc.render.resolution_y = 512; sc.render.resolution_percentage = 100; sc.view_settings.view_transform = 'Standard'; sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.filepath = os.path.abspath(f'{O}/{n}_{VN}.exr'); bpy.ops.render.render(write_still=True); json.dump(float(span), open(f'{O}/{n}.json', 'w'))
