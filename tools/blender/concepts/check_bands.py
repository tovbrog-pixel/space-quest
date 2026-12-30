"""python3 check_bands.py <glb dir> <lod dir> <SM_name>... [out dir]   do the painted bands survive each switch? Adds up strong colour (blue bands, red raider patches) from 4 sides at the switch size.
Every picture on LOD2 and LOD3 is first shrunk 8 times, as Unreal's mipmaps do at range. Fails when a version shows under 75% of the colour of the one before it (LOD1 on)."""
import bpy, sys, math, os, tempfile, numpy as np; from mathutils import Vector; from PIL import Image
G, D, NS = sys.argv[1], sys.argv[2], [a for a in sys.argv[3:] if a.startswith('SM_')]; O = next((a for a in sys.argv[3:] if not a.startswith('SM_')), None); bad = 0
for N in NS:
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; S = []
    for i in (1, 2, 3):
        old, pics = set(bpy.data.objects), set(bpy.data.images); bpy.ops.import_scene.gltf(filepath=f'{D}/{N}_LOD{i}.glb'); S.append([o for o in bpy.data.objects if o not in old])
        if i > 1: [im.scale(im.size[0] // 8, im.size[1] // 8) for im in bpy.data.images if im not in pics and im.size[0] >= 1024]
    P = np.array([o.matrix_world @ Vector(c) for o in S[0] if o.type == 'MESH' for c in o.bound_box]); mid = Vector((P.min(0) + P.max(0)) / 2); R = np.linalg.norm(np.ptp(P, axis=0)) / 2
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); cd = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cd); sc.collection.objects.link(co); sc.camera = co; cd.type = 'ORTHO'; cd.ortho_scale = 2 * R; cd.clip_end = 1e5
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 16; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 0; sc.render.threads_mode = 'FIXED'; sc.render.threads = 2; sc.view_settings.view_transform = 'Standard'; sc.render.resolution_x, sc.render.resolution_y = 480, 300; T = np.zeros(3); f = tempfile.mktemp(suffix='.png')
    for n, (az, el) in enumerate(((.7, .35), (-1.57, .05), (.01, 1.5), (-.7, -.5))):
        v = Vector((math.cos(az) * math.cos(el), math.sin(az) * math.cos(el), math.sin(el))); co.location = mid + v * 5 * R; co.rotation_euler = v.to_track_quat('Z', 'Y').to_euler()
        for i in range(3):
            for k, q in enumerate(S): [setattr(x, 'hide_render', k != i) for x in q]
            sc.render.filepath = f if not O else f'{O}/{N}_band{n}_{i + 1}.png'; bpy.ops.render.render(write_still=True); a = np.asarray(Image.open(sc.render.filepath).convert('RGB')).astype(int); T[i] += np.clip(np.abs(a[..., 2] - a[..., 0]) - (8 if 'Zevach' in N else 25), 0, None).sum() / 100
    ok = T[1] > .75 * T[0] and T[2] > .75 * T[1]; bad += not ok; print('ok ' if ok else 'BAD', N, 'colour on LOD1, 2, 3:', T.astype(int), 'kept', (T[1:] / T[:-1]).round(2), flush=True)
sys.exit(bad > 0)
