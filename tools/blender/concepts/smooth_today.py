"""python3 smooth_today.py <out.png> <eye> <tgt> <fov> <WxH> <spp> <SM_VR_Materials.glb> <sections.glb...>   today's sections in the light of the smooth concepts"""
import sys, bpy, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import smooth_view as W
out, eye, tgt, fov, wh, spp, M = sys.argv[1:8]; W.reset(); lib = {}
for f in [M] + sys.argv[8:]:
    old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f); new = [o for o in bpy.data.objects if o not in old and o.type == 'MESH']
    for o in new:
        if f == M: lib.update({m.name: m for m in o.data.materials}); o.hide_render = True
        else:
            for i, m in enumerate(o.data.materials): o.data.materials[i] = lib.get(m.name) or lib.get(m.name.rsplit('.', 1)[0], m)
W.shoot(out, *[[float(v) for v in s.split(',')] for s in (eye, tgt)], float(fov), [int(v) for v in wh.split('x')], int(spp))
