"""python3 sizes.py <out dir> <ship>...   measures each model in its own game coordinates, lamps left out"""
import bpy, sys, os, json, numpy as np
from mathutils import Vector
OUT = os.path.abspath(sys.argv[1]); f = f'{OUT}/sizes.json'; Z = json.load(open(f)) if os.path.exists(f) else {}
for n in sys.argv[2:]:
    bpy.ops.wm.open_mainfile(filepath=f'{OUT}/{n}.blend'); r = next(o for o in bpy.data.objects if o.parent is None); i = r.matrix_world.inverted(); P = np.array([i @ o.matrix_world @ Vector(c) for o in r.children if o.type == 'MESH' and '_lamp_' not in o.name for c in o.bound_box]); a, b = P.min(0), P.max(0)
    Z[n] = [[round(float(q), 2) for q in p] for p in ((a[0], a[2], -b[1]), (b[0], b[2], -a[1]))]; print(n, Z[n])
json.dump(Z, open(f, 'w'))
