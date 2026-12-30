"""python3 check_lamps.py <scene.blend> [metres]   lists lamp domes and other small loose pieces that hang further than the limit (default 3 m) from any solid surface"""
import bpy, sys, warnings, numpy as np; warnings.filterwarnings('ignore'); bpy.ops.wm.open_mainfile(filepath=sys.argv[1]); L = float(sys.argv[2]) if len(sys.argv) > 2 else 3.0
from mathutils.bvhtree import BVHTree
from mathutils import Vector
S, small = [], []; off = 0; V, F = [], []
for o in bpy.data.objects:
    if o.type != 'MESH' or o.name.startswith('Crew'): continue
    me = o.data; v = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3) @ np.array(o.matrix_world)[:3, :3].T + np.array(o.matrix_world)[:3, 3]; lit = 'lamp' in o.name.lower() or 'emi' in o.name.lower() or 'glow' in o.name.lower()
    if lit:   # split into connected pieces
        e = np.zeros(len(me.edges) * 2, int); me.edges.foreach_get('vertices', e); e = e.reshape(-1, 2); r = np.arange(len(v))
        while True:
            a = np.minimum(r[e[:, 0]], r[e[:, 1]]); q = r.copy(); np.minimum.at(q, e[:, 0], a); np.minimum.at(q, e[:, 1], a); q = q[q]
            if (q == r).all(): break
            r = q
        for k in np.unique(r): p = v[r == k]; small.append((o.name, p.mean(0), p))
    else: f = [tuple(i + off for i in p.vertices) for p in me.polygons]; V.append(v); F += f; off += len(v)
T = BVHTree.FromPolygons(np.concatenate(V).tolist(), F); bad = 0
for n, c, p in small:
    d = min(T.find_nearest(Vector(q))[3] for q in p[:: max(1, len(p) // 12)])
    if d > L: bad += 1; print('  hanging', n, [round(float(x), 1) for x in c], 'gap %.1f m' % d)
print(f'lamps: {bad} of {len(small)} lit pieces hang more than {L} m off', sys.argv[1]); sys.exit(min(bad, 1))
