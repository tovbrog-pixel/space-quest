"""python3 check_decals.py <scene.blend> [metres]   lists painted names and markings that reach past the plate they are painted on (default: more than 1.2 m from any solid surface)"""
import bpy, sys, warnings, numpy as np; warnings.filterwarnings('ignore'); bpy.ops.wm.open_mainfile(filepath=sys.argv[1]); L = float(sys.argv[2]) if len(sys.argv) > 2 else 1.2
from mathutils.bvhtree import BVHTree
from mathutils import Vector
V, F, off, D = [], [], 0, []
for o in bpy.data.objects:
    if o.type != 'MESH' or o.name.startswith('Crew'): continue
    me = o.data; v = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', v); M = np.array(o.matrix_world); v = v.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]; m = me.materials[0] if me.materials else None
    pic = m and m.use_nodes and any(n.type == 'TEX_IMAGE' and any(l.to_socket.name == 'Alpha' for s in n.outputs for l in s.links) for n in m.node_tree.nodes)
    f = [tuple(p.vertices) for p in me.polygons]
    if pic: D.append((o.name, v, f, m))
    elif 'lamp' not in o.name.lower(): V.append(v); F += [tuple(i + off for i in p) for p in f]; off += len(v)
T = BVHTree.FromPolygons(np.concatenate(V).tolist(), F); bad = 0
for n, v, f, m in D:
    a = v.min(0); b = v.max(0); P = []
    for p in f:
        q = v[list(p)]
        for u in np.linspace(0, 1, 9):
            for w in np.linspace(0, 1, 5): P.append((q[0] * (1 - u) + q[1] * u) * (1 - w) + (q[-1] * (1 - u) + q[2 if len(p) > 3 else 1] * u) * w)
    d = np.array([(T.find_nearest(Vector(x)) or (0, 0, 0, 1e9))[3] for x in P[:4000]])
    if (d > L).any(): bad += 1; print('  overhangs', n, m.name, 'box', np.round(a, 1).tolist(), np.round(b, 1).tolist(), '%.0f%% of it, up to %.1f m' % (100 * (d > L).mean(), d.max()))
print(f'decals: {bad} of {len(D)} reach past their plate', sys.argv[1]); sys.exit(min(bad, 1))
