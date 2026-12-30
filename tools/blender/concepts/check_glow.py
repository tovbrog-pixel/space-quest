"""python3 check_glow.py <glb dir> <lod dir> <SM_name>:<d1,d2,d3 m>...   window and lamp light of LOD1 to LOD3 against the full ship, scene lights off, at the switch distances and the headset's pixel size.
Light is clipped at white before it is added up, as the eye sees it. Fails outside 0.6 to 1.6 times. Also fails on two slots of different glow for one name, and on slots the full ship lacks."""
import bpy, sys, math, os, tempfile, numpy as np; from mathutils import Vector; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import gidon_paint as GP
G, D = sys.argv[1:3]; bad = 0; f = tempfile.mktemp(suffix='.png')
glow = lambda j: {m['name']: (tuple(np.round(m['emissiveFactor'], 3)), round(m.get('extensions', {}).get('KHR_materials_emissive_strength', {}).get('emissiveStrength', 1), 2)) for m in j['materials'] if max(m.get('emissiveFactor', [0])) > 0}
for a in sys.argv[3:]:
    N, ds = a.split(':'); F = [f'{G}/{N}_HD.glb'] + [f'{D}/{N}_LOD{i}.glb' for i in (1, 2, 3)]; H = glow(GP.read(F[0])[0])
    for i in (1, 2, 3):
        for k, v in glow(GP.read(F[i])[0]).items():
            if H.get(k) != v: bad += 1; print('BAD', N, f'LOD{i}', k, v, 'full ship', H.get(k))
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; S = []
    for x in F: old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=x); S.append([o for o in bpy.data.objects if o not in old])
    P = np.array([o.matrix_world @ Vector(c) for o in S[0] if o.type == 'MESH' for c in o.bound_box]); mid = Vector((P.min(0) + P.max(0)) / 2); R = np.linalg.norm(np.ptp(P, axis=0)) / 2
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1); cd = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cd); sc.collection.objects.link(co); sc.camera = co; cd.type = 'ORTHO'; cd.ortho_scale = 2 * R; cd.clip_end = 1e5
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 64; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 0; sc.render.threads_mode = 'FIXED'; sc.render.threads = 2; sc.view_settings.view_transform = 'Raw'
    for d in map(float, ds.split(',')):
        px = max(24, int(2 * R / d / .000873)); T = np.zeros(4); sc.render.resolution_x, sc.render.resolution_y = px, px * 5 // 8; sc.render.filepath = f
        for az, el in ((.6, .1), (-1.0, .3)):
            v = Vector((math.cos(az) * math.cos(el), math.sin(az) * math.cos(el), math.sin(el))); co.location = mid + v * 5 * R; co.rotation_euler = v.to_track_quat('Z', 'Y').to_euler()
            for i in range(4):
                for k, q in enumerate(S): [setattr(x, 'hide_render', k != i) for x in q]
                bpy.ops.render.render(write_still=True); im = bpy.data.images.load(f); im.colorspace_settings.name = 'Non-Color'; b = np.zeros(len(im.pixels), 'f4'); im.pixels.foreach_get(b); T[i] += b.reshape(-1, 4)[:, :3].sum(); bpy.data.images.remove(im)
        q = T[1:] / T[0]; ok = ((q > .6) & (q < 1.6)).all(); bad += not ok; print('ok ' if ok else 'BAD', N, '%d m' % d, 'light against the full ship, LOD1 to 3:', q.round(2), flush=True)
sys.exit(bad > 0)
