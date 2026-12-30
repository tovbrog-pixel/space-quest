"""python3 check_points.py <csv dir> <glb dir>   reads the finished table and the finished files back together.
Muzzle: ends on its own barrel, straight ahead is clear, and how much of its arc the ship itself blocks. Engine: open behind. Dock: Delta fits in the bay. Lights: within one light's width of the hull."""
import bpy, sys, csv, re, math, numpy as np
from mathutils import Vector; from mathutils.bvhtree import BVHTree
D, G = sys.argv[1:3]; num = lambda s: np.array([float(x) for x in re.findall(r'=(-?[\d.]+)', s)][:3]); bad = 0; rng = np.random.default_rng(1); T = {}
def tree(sm):
    if sm in T: return T[sm]
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{G}/{sm}_HD.glb' if not sm.endswith('_HD') else f'{G}/{sm}.glb'); V, F, o, mt = [], [], 0, []
    for ob in bpy.data.objects:
        if ob.type != 'MESH': continue
        v = np.zeros(len(ob.data.vertices) * 3); ob.data.vertices.foreach_get('co', v); M = np.array(ob.matrix_world); v = v.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]; v = v * [1, -1, 1]   # Blender y is glb -z, so starboard flips back
        V.append(v); F += [[i + o for i in p.vertices] for p in ob.data.polygons]; o += len(v)
    V = np.concatenate(V); T[sm] = (BVHTree.FromPolygons(V.tolist(), F), V, F); return T[sm]
rows = list(csv.DictReader(open(f'{D}/DT_ShipPoints_NewHulls.csv'))); names = [r['Name'] for r in rows]; assert len(set(names)) == len(names)
arc = {}
for r in rows:
    b, V, F = tree(r['Mesh']); p, d = num(r['Location']) / 100, num(r['Direction']); d /= np.linalg.norm(d); L = np.ptp(V[:, 0]); size = float(r['SizeCm']) / 100; q, _, _, near = b.find_nearest(Vector(p)); why = ''
    if r['Kind'] in ('Muzzle', 'Launch'):
        if near > max(0.35 * size, 0.1): why = 'floats %.2f m off the ship' % near
        h = b.ray_cast(Vector(p + d * 0.02 * size), Vector(d), 2 * L)
        if h[0] is not None and r['Bolt'] != 'pd': why += ' own hull %.1f m ahead' % h[3]
        if r['ArcHalfAngleDeg'] and r['Kind'] == 'Muzzle':
            a = math.radians(float(r['ArcHalfAngleDeg'])); base = d; up = next(num(x['Direction']) for x in rows if x['Mesh'] == r['Mesh'] and x['Mount'] == r['Mount'] and x['Kind'] == 'Pivot') if r['Bolt'] == 'pd' else d
            S = rng.normal(size=(6000, 3)); S /= np.linalg.norm(S, axis=1)[:, None]; S = S[np.arccos(np.clip(S @ up, -1, 1)) < a][:400]; arc.setdefault((r['Mesh'], r['Mount'], r['Bolt'], r['UseInGame']), []).append(np.mean([b.ray_cast(Vector(p + s * 0.15 * size), Vector(s), 2 * L)[0] is None for s in S]))
    elif r['Kind'] == 'Engine':
        if b.ray_cast(Vector(p + d * 0.05), Vector(d), 2 * L)[0] is not None: why = 'hull behind the bell'
        rim = [b.find_nearest(Vector(p + 0.97 * size * np.array([0, math.cos(t), math.sin(t)])))[3] for t in np.linspace(0, 6.2, 16)]
        if max(rim) > 0.08 * size: why += ' off centre: rim is %.2f m away, radius %.2f' % (max(rim), size)
        if d[0] > -0.9: why += ' points the wrong way'
    elif r['Kind'] == 'Dock' and 'Yoav' in r['Mesh']:
        for sm in ('SM_Shuttle_Delta_HD', 'SM_Shuttle_Delta_Gear_HD'):
            b2, V2, F2 = tree(sm); f = -d; R = np.array([f, np.cross((0, 0, 1), f), (0, 0, 1)]); W = V2 @ R + p; o = b.overlap(BVHTree.FromPolygons(W.tolist(), F2)); gap = min(b.find_nearest(Vector(x))[3] for x in W[::7])
            if sm.endswith('Delta_HD') and (o or gap < 0.5): why += ' the shuttle touches the bay (%d faces, gap %.2f)' % (len(o), gap)
            if 'Gear' in sm:
                fl = [p[2] - 1.0 - b.ray_cast(Vector((*(np.array([x, y, 0]) @ R + p)[:2], p[2] - 1.0)), Vector((0, 0, -1)), 20)[3] - (p[2] - 3.125) for x, y in ((6.2, 0), (-2.6, 2.35), (-2.6, -2.35))]; print('    floor above the feet, m:', np.round(fl, 2)); why += ' feet off the floor' if max(map(abs, fl)) > 0.03 else ''
            print('   ', r['Name'], sm, 'touching faces', len(o), 'nearest %.2f m' % gap, 'inside the flank by %.1f m' % (194 - np.abs(W[:, 1]).max()))
    if why: bad += 1; print('BAD', r['Name'], why)
for r in csv.DictReader(open(f'{D}/DT_Lights_NewHulls.csv')):
    b, V, F = tree(r['Mesh']); near = b.find_nearest(Vector(num(r['Location']) / 100))[3]
    if near > float(r['SizeCm']) / 100: bad += 1; print('BAD light', r['Name'], 'floats %.1f m' % near)
for k, v in arc.items(): print('   arc clear %3.0f%%' % (100 * np.mean(v)), *k)
import collections; print(collections.Counter((r['Mesh'], r['Kind'], r['UseInGame']) for r in rows)); print('points', len(rows), 'bad', bad); sys.exit(bad > 0)
