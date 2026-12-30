"""Does everyone stand on something? python3 check_feet.py <scene.blend>, or check(bpy, scene) from a scene script.
For each person, and each machine on wheels, a ray goes down from chest height (70% of the height) to the floor, with people and machines hidden. A gap or a sink over the tolerance is reported. Seated people are skipped by pose."""
import sys, bpy, numpy as np
from mathutils import Vector
WHEELED = ('Tow_Tractor', 'Missile_Loader', 'Fuel_Cart', 'Power_Cart', 'Engine_On_Stand', 'Tool_Chest', 'Work_Light', 'Crate', 'Cone', 'Service_Arm')
def feet(V, low):   # for each foot: how high its toe half and heel half stand above the floor of reference
    Q = V[V[:, 2] < low + 0.13]; c = Q[:, :2] - Q[:, :2].mean(0); a = np.array([c[c[:, 0].argmin()], c[c[:, 0].argmax()]]); 
    for _ in range(12): k = np.argmin(((c[:, None] - a[None]) ** 2).sum(-1), 1); a = np.array([c[k == i].mean(0) if (k == i).any() else a[i] for i in (0, 1)])
    out = []
    for i in (0, 1):
        q = Q[k == i]
        if len(q) < 20: continue
        e = q[:, :2] - q[:, :2].mean(0); w, v = np.linalg.eigh(e.T @ e); t = e @ v[:, 1]; out += [q[t < np.percentile(t, 35)][:, 2].min(), q[t > np.percentile(t, 65)][:, 2].min()]
    return out
def check(bpy, sc, tol=0.03, quiet=False):
    bpy.context.view_layer.update(); bad = []; T = []
    for o in sc.objects:
        k = o.name.split('.')[0]
        if o.type != 'MESH' or not (k.startswith('Crew_') and not any(a in k for a in ('Gidon', 'Jack', 'Tablet')) or k in WHEELED): continue
        V = np.empty(len(o.data.vertices) * 3, 'f4'); o.data.vertices.foreach_get('co', V); M = np.array(o.matrix_world); V = V.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]; low = V[:, 2].min(); T.append((o, V[V[:, 2] < low + 0.03].mean(0), low, max(feet(V, low), default=low) if k.startswith('Crew_') and not any(a in o.data.name for a in ('walk', 'run')) else low, V[:, 2].max()))
    for o, *_ in T: o.hide_viewport = True
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); n = 0
    for o, foot, low, high, V_top in T:
        if any(a in ('sit', 'sit2', 'sitback', 'sitpoint') for a in o.data.name.split('.')[0].split('_')): continue
        n += 1; ok, p, *_ = sc.ray_cast(dg, Vector((foot[0], foot[1], low + max(0.35, 0.7 * (V_top - low)))), Vector((0, 0, -1))); d = None if not ok else low - p.z if abs(low - p.z) > high - p.z else high - p.z   # the worse of the lowest point and the highest half-sole
        if d is None or abs(d) > tol: bad.append((o.name, [round(float(v), 1) for v in foot], None if d is None else round(float(d), 3)))
    for o, *_ in T: o.hide_viewport = False
    print(f'feet: {n} checked, {len(bad)} off the floor by more than {tol * 100:.0f} cm', flush=True)
    if not quiet: [print('  ', *b) for b in bad[:40]]
    return bad
if __name__ == '__main__':
    import bpy; bpy.ops.wm.open_mainfile(filepath=sys.argv[1]); sys.exit(min(1, len(check(bpy, bpy.context.scene))))
