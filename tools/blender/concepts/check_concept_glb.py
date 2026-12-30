"""python3 check_concept_glb.py <out dir> <concept>=<file.glb>...   reads each finished file back: same size as the concept, bow along +X (guns and nose ahead, nozzles behind), lamps and names present"""
import bpy, sys, re, numpy as np
bad = 0
for a in sys.argv[2:]:
    n, f = a.split('='); z = np.load(f'{sys.argv[1]}/{n}_solids.npz'); S = np.concatenate([z[k].reshape(-1, 3) for k in z.files]); lo, hi = S.min(0), S.max(0); want = np.array([-hi[2], lo[1], lo[0], -lo[2], hi[1], hi[0]])   # game (x, y, z) -> glb (-z, y, x)
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f); P, NZ, slots, tri = [], [], [], 0
    for o in bpy.data.objects:
        if o.type != 'MESH': continue
        v = np.zeros(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', v); v = v.reshape(-1, 3) @ np.array(o.matrix_world)[:3, :3].T + np.array(o.matrix_world)[:3, 3]; v = np.c_[v[:, 0], v[:, 2], -v[:, 1]]; P.append(v); tri += len(o.data.polygons); slots += [m.name for m in o.data.materials]
        for p in o.data.polygons:
            if o.data.materials[p.material_index].name.startswith('nozzle'): NZ.append(v[p.vertices[0]][0])
    P = np.concatenate(P); got = np.r_[P.min(0), P.max(0)]; L = np.ptp(S[:, 2]); d = np.abs(got - want).max(); stern = np.mean(NZ) < (got[0] + got[3]) / 2; lamps = sum(s.startswith('emi') for s in slots); same = len({s.lower() for s in slots}) == len(slots) and not any(re.search(r'[^A-Za-z0-9_]', s) for s in slots); ok = d < 0.03 * L and stern and same; bad += not ok
    print('ok ' if ok else 'BAD', f.split('/')[-1], 'tris', tri, 'slots', len(slots), 'size x y z', np.round(got[3:] - got[:3], 1), 'off by %.2f m' % d, 'nozzles behind', bool(stern), 'glowing slots', lamps, 'letters', 'letter' in slots, flush=True)
sys.exit(bad > 0)
