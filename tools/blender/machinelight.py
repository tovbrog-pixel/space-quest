"""python3 machinelight.py <out folder>   Light hangar machines for a VR bay: SM_Bay_<name>_L0..2.glb and the three pictures they all share.
Every machine uses one material. Across the picture lies the paint, down it the shade, so a point's UV carries both and no machine needs a picture of its own."""
import sys, os, math, time
import numpy as np, bpy, meshoptimizer
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); OUT = os.path.abspath(sys.argv[1])
_a = sys.argv; sys.argv = ['x', OUT, OUT]; import gse, crewlight, glb; sys.argv = _a
from gse import Part
LODS = (4000, 1200, 300); MORE = dict(Fuel_Cart=(4500, 1500, 700))   # the big round tank needs more, or the far version loses its wheels
A = -math.pi / 2; KEYS = list(gse.COL) + list(gse.EMI); COLS = 32; W, H = COLS * 8, 64; GLOW = 16.0


def trolley(x, y, a):   # a four-wheeled push trolley; ahead is +y, the bar 0.98 m up at the back
    p = Part('Trolley', x, y, a, bevel=0.008); p.box('blue', (0, 0, 0.27), (0.72, 1.2, 0.06)).box('black', (0, 0, 0.305), (0.68, 1.16, 0.012)); [p.wheel(i * 0.27, j, 0.11, 0.05) for i in (-1, 1) for j in (-0.45, 0.45)]
    [p.rod('dark', (i * 0.27, j, 0.2), (i * 0.27, j, 0.26), 0.035, n=8) for i in (-1, 1) for j in (-0.45, 0.45)]; [p.rod('steel', (i * 0.31, -0.56, 0.28), (i * 0.31, -0.64, 0.98), 0.018, n=10) for i in (-1, 1)]; p.rod('steel', (-0.31, -0.64, 0.98), (0.31, -0.64, 0.98), 0.018, n=10).rod('steel', (-0.31, -0.6, 0.62), (0.31, -0.6, 0.62), 0.014, n=8)
    p.box('green', (0, 0.12, 0.51), (0.58, 0.8, 0.38)); [p.box('dark', (0, 0.12 + j, 0.51), (0.6, 0.05, 0.4)) for j in (-0.28, 0.28)]; p.box('grey', (-0.08, 0.1, 0.77), (0.34, 0.5, 0.14)).rod('copper', (0.2, -0.15, 0.75), (0.2, 0.42, 0.75), 0.05, n=14).box('white', (0.292, 0.12, 0.55), (0.005, 0.24, 0.14)); p.done()


KIT = dict(Tow_Tractor=lambda: gse.tug(0, 0, 0), Missile_Loader=lambda: gse.loader(0, 0, 0), Fuel_Cart=lambda: gse.bowser(0, 0, 0), Power_Cart=lambda: gse.power(0, 0, 0), Tool_Chest=lambda: gse.chest(0, 0, 0), Access_Stand=lambda: gse.stand(0, 0, 0), Service_Arm=lambda: gse.arm(0, 0, 0, (0.001, 3.4, 2.6)), Work_Light=lambda: gse.tower(0, 0, (0, 6, 1.0)), Cone=lambda: gse.cone(0, 0), Crate=lambda: gse.crate(0, 0, 0), Trolley=lambda: trolley(0, 0, 0))


def pictures():
    from PIL import Image
    sh = np.linspace(1, 0.18, H)[:, None, None]; bc, orm, em = (np.zeros((H, W, 3)) for _ in range(3)); orm[:] = (1, 0.6, 0)
    for i, k in enumerate(KEYS):
        x = slice(i * 8, i * 8 + 8)
        if k in gse.EMI: em[:, x] = np.array(gse.EMI[k][0]) * gse.EMI[k][1] / GLOW
        else: c, r, m = gse.COL[k]; c = (0.02, 0.03, 0.035) if k == 'glass' else c; bc[:, x] = np.array(c) * (0.35 + 0.65 * sh); orm[:, x] = (0, r, m); orm[:, x, 0:1] = sh
    for n, a in (('BC', crewlight.srgb(bc)), ('ORM', orm), ('E', crewlight.srgb(em))): Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype('u1')).save(f'{OUT}/T_Bay_Machines_{n}.png')


def shade(V, N, tree, n=24):
    from mathutils import Vector
    g = np.arange(n) + 0.5; z = np.sqrt(1 - g / n); a = g * 2.39996; r = np.sqrt(1 - z * z); D = np.column_stack([r * np.cos(a), r * np.sin(a), z]); s = np.zeros(len(V))
    for i in range(len(V)):
        m = N[i]; h = (1.0, 0, 0) if abs(m[0]) < 0.9 else (0, 1.0, 0); x = np.cross(m, h); x /= max(np.linalg.norm(x), 1e-9); y = np.cross(m, x); o = Vector(V[i] + m * 4e-3); d3 = D @ np.array([x, y, m])
        for d in d3:
            if d[2] < 0 and V[i, 2] / -d[2] < 0.8: s[i] += 0.55   # the deck is close below
            elif tree.ray_cast(o, Vector(d), 0.8)[0] is not None: s[i] += 1
    return s / n


def make(name):
    from mathutils.bvhtree import BVHTree
    t0 = time.time(); bpy.ops.wm.read_factory_settings(use_empty=True); gse.MC.clear(); gse.sc = bpy.context.scene; KIT[name](); V, F, K, o0 = [], [], [], 0
    for o in list(gse.sc.objects):
        if o.type != 'MESH': continue
        for m in o.modifiers:
            if m.type == 'BEVEL': m.segments = 1
        bpy.context.view_layer.update(); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = e.to_mesh(); me.calc_loop_triangles(); n = len(me.loop_triangles); f = np.zeros(n * 3, 'i4'); me.loop_triangles.foreach_get('vertices', f); ix = np.zeros(n, 'i4'); me.loop_triangles.foreach_get('material_index', ix); v = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', v); M = np.array(o.matrix_world); v = v.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
        V.append(v); F.append(f.reshape(-1, 3) + o0); K.append(np.array([KEYS.index(m.name.split('.')[0][2:]) for m in o.data.materials])[ix]); o0 += len(v)
    V, F, K = np.concatenate(V), np.concatenate(F), np.concatenate(K); was = len(F); V = np.column_stack([V[:, 1], -V[:, 0], V[:, 2]])   # ahead goes from +y to +x
    s = crewlight.seen(V, F, [V], np.ones(len(F), bool)); F, K = F[s], K[s]; tree = BVHTree.FromPolygons(V.tolist(), F.tolist()); key, inv = np.unique(np.column_stack([np.round(V[F.ravel()] * 1e5).astype('i8'), np.repeat(K, 3)]), axis=0, return_inverse=True); P = (key[:, :3] / 1e5).astype('f4').copy(order='C'); f0 = inv.ravel().astype('u4'); said = []
    for l, want in enumerate(MORE.get(name, LODS)):
        g = f0
        if len(F) > want:
            t = P[f0.reshape(-1, 3)]; n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); N = np.zeros((len(P), 3)); [np.add.at(N, f0.reshape(-1, 3)[:, k], n) for k in range(3)]; N = (N / np.maximum(np.linalg.norm(N, axis=1), 1e-12)[:, None]).astype('f4'); out = np.zeros(len(f0), 'u4')
            got = meshoptimizer.simplify_with_attributes(out, f0, P, N, np.full(3, 0.05, 'f4'), target_index_count=want * 3, target_error=1.0, options=meshoptimizer.SIMPLIFY_PRUNE, vertex_lock=np.zeros(len(P), 'u1'), result_error=np.zeros(1, 'f4')); g = out[:got]
        g = g.reshape(-1, 3); g = g[(g[:, 0] != g[:, 1]) & (g[:, 1] != g[:, 2]) & (g[:, 0] != g[:, 2])]; Q = P.astype(float); C = glb.smooth(Q, g, 40).reshape(-1, 3); u, back, iv = np.unique(np.column_stack([g.ravel(), np.round(C * 50)]), axis=0, return_index=True, return_inverse=True); sh = shade(Q[g.ravel()[back]], C[back], tree)[iv.ravel()]
        k = key[g.ravel(), 3]; U = np.column_stack([(k * 8 + 4) / W, 0.5 / H + sh * (1 - 1 / H)]).reshape(-1, 3, 2); said.append(glb.write(f'{OUT}/SM_Bay_{name}_L{l}.glb', Q, g, U, np.zeros(len(g), int), ['Bay_Machines'], 40))
    print(name, 'was', was, 'seen', len(F), 'now', said, 'lowest %.3f' % Q[g.ravel(), 2].min(), 'size', np.round(np.ptp(V, axis=0), 2), '%.0f s' % (time.time() - t0), flush=True)


if __name__ == '__main__': os.makedirs(OUT, exist_ok=True); pictures(); [make(n) for n in (sys.argv[2:] or KIT)]
