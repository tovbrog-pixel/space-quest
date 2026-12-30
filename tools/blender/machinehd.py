"""python3 machinehd.py <out folder> [names]   The near version of each hangar machine: SM_Bay_<name>_HD.glb and T_Bay_<name>_BC / _ORM / _N / _E.png.
Same machines as gse.py, drawn with rounded bodies, tires with tread, dished rims and lettering, then painted: chipped edges, dirt low down and in the corners, scratches and dull spots, baked into pictures of their own."""
import sys, os, math, time
import numpy as np, bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); OUT = os.path.abspath(sys.argv[1]); _a = sys.argv; sys.argv = ['x', OUT, OUT]; import gse, crewlight, machinelight, glb; sys.argv = _a
from gse import Part
pi = math.pi; SCALE = 1.0; WEAR = 1.0; PAINT = ('yellow', 'orange', 'white', 'red', 'blue', 'green'); SIZE = dict(Crate=1024, Cone=512, Work_Light=1024, Trolley=1024, Tool_Chest=1024, Access_Stand=1024)


def cube(k_, d, r, seg):   # a box with rounded edges and corners
    h = np.array(d, float) / 2; r = min(r, h.min() * 0.98); t = np.linspace(-1, 1, 2 * seg + 2); g = np.r_[np.tan(np.linspace(-pi / 4, 0, seg + 1)), np.tan(np.linspace(0, pi / 4, seg + 1))]; V, F = [], []; o = 0; n = len(g)
    for ax in range(3):
        for s in (-1, 1):
            u, v = (ax + 1) % 3, (ax + 2) % 3; q = np.zeros((n, n, 3)); a, b = np.meshgrid(np.arange(n), np.arange(n), indexing='ij'); side = np.where(np.arange(n) <= seg, -1, 1); q[..., ax] = s; q[..., u] = g[a]; q[..., v] = g[b]; q /= np.linalg.norm(q, axis=2)[..., None]; c = np.zeros_like(q); c[..., ax] = s * (h[ax] - r); c[..., u] = side[a] * (h[u] - r); c[..., v] = side[b] * (h[v] - r); V.append((c + q * r).reshape(-1, 3))
            for i in range(n - 1):
                for j in range(n - 1): e = (o + i * n + j, o + (i + 1) * n + j, o + (i + 1) * n + j + 1, o + i * n + j + 1); F.append(e if s > 0 else e[::-1])
            o += n * n
    return np.concatenate(V), F


def box(s, k, c, d, rot=0.0, ax='z', top=1.0):
    m = min(d)
    if m < 0.022: return PLAIN(s, k, c, d, rot, ax, top)
    r = min(0.06 if k == 'black' and m > 0.1 else 0.055 if k in PAINT and m > 0.25 else 0.02 if m > 0.1 else 0.007, m * 0.42); q, F = cube(k, d, r, 3 if r > 0.03 else 2 if r > 0.012 else 1)
    q[:, :2] *= 1 + (top - 1) * (q[:, 2:] / d[2] + 0.5); ca, sa = math.cos(rot), math.sin(rot); M = {'z': [[ca, -sa, 0], [sa, ca, 0], [0, 0, 1]], 'x': [[1, 0, 0], [0, ca, -sa], [0, sa, ca]], 'y': [[ca, 0, sa], [0, 1, 0], [-sa, 0, ca]]}[ax]; q = q @ np.array(M).T + c
    if k in ('yellow', 'white', 'orange', 'dark', 'red') and m > 0.12: s.__dict__.setdefault('bodies', []).append((k, q, F)); return s   # done() cuts the wheel arches first
    return s.add(k, q, F)


def lathe(s, k, a, d, prof, n, notch=None):   # prof: (distance along d, radius) pairs, first and last may lie on the axis
    d = np.array(d, float); d /= np.linalg.norm(d); u = np.cross(d, [0, 0, 1.0] if abs(d[2]) < 0.9 else [1.0, 0, 0]); u /= np.linalg.norm(u); w = np.cross(d, u); t = np.arange(n) * 2 * pi / n; ring = np.cos(t)[:, None] * u + np.sin(t)[:, None] * w; V = []
    for i, (x, r) in enumerate(prof): V.append(np.array(a, float) + d * x + ring * (r if notch is None else np.where((np.arange(n) // 2) % 2 == 0, r, r - notch[i])[:, None]))
    i = np.arange(n); j = (i + 1) % n; F = [(o * n + p, o * n + q, (o + 1) * n + q, (o + 1) * n + p) for o in range(len(prof) - 1) for p, q in zip(i, j)]; return s.add(k, np.vstack(V), F)


def ring(s, k, c, d, R, r, n=40, m=10, share=1.0, start=0.0):   # a bent bar; share < 1 leaves it open
    d = np.array(d, float); d /= np.linalg.norm(d); u = np.cross(d, [0, 1, 0] if abs(d[1]) < 0.9 else [1, 0, 0]); u /= np.linalg.norm(u); w = np.cross(d, u); V, F = [], []; full = share >= 1
    for i in range(n + (not full)): t = start + 2 * pi * share * i / n; e = np.cos(t) * u + np.sin(t) * w; a = np.arange(m) * 2 * pi / m; V.append(np.array(c, float) + e * R + (np.cos(a)[:, None] * e + np.sin(a)[:, None] * d) * r)
    N_ = len(V); return s.add(k, np.vstack(V), [(i * m + a, (i + 1) % N_ * m + a, (i + 1) % N_ * m + (a + 1) % m, i * m + (a + 1) % m) for i in range(N_ if full else N_ - 1) for a in range(m)])


def rod(s, k, a, b, r, r2=None, n=16):
    if k == 'black' and r > 0.15 and np.linalg.norm(np.array(b, float) - a) < 0.08:   # a steering wheel, drawn as a disc in gse.py
        c, d = (np.array(a, float) + b) / 2, np.array(b, float) - a; ring(s, 'black', c, d, r, 0.016); d /= np.linalg.norm(d); u = np.cross(d, [1, 0, 0]); u /= np.linalg.norm(u); w = np.cross(d, u); [rod(s, 'dark', c, c + (u * math.cos(t) + w * math.sin(t)) * r, 0.011) for t in (0.5, pi - 0.5, 1.5 * pi)]; return rod(s, 'dark', c - d * 0.03, c + d * 0.015, 0.05)
    r2 = r if r2 is None else r2; a, b = np.array(a, float), np.array(b, float); L = np.linalg.norm(b - a); m = max(r, r2); n = 56 if m > 0.5 else 36 if m > 0.2 else 24 if m > 0.08 else 14 if m > 0.03 else 10; e = min(0.02 if m > 0.2 else 0.12 * m, L * 0.3, min(r, r2) * 0.5); return lathe(s, k, a, b - a, [(0, 0.0), (0, r - e), (e * 0.3, r - e * 0.3), (e, r), (L - e, r2), (L - e * 0.3, r2 - e * 0.3), (L, r2 - e), (L, 0.0)], n)


def hose(s, k, P, r, n=8):
    P = np.array(P, float); t = np.linspace(0, len(P) - 1, (len(P) - 1) * 12 + 1); Q = []
    for u in t: i = min(int(u), len(P) - 2); f = u - i; p0, p1, p2, p3 = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]; Q.append(0.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3))
    Q = np.array(Q); D = np.gradient(Q, axis=0); D /= np.linalg.norm(D, axis=1)[:, None]; u = np.cross(D[0], [0.3, 0.2, 1]); V = []; n = 12
    for q, d in zip(Q, D): u = u - d * (u @ d); u /= np.linalg.norm(u); w = np.cross(d, u); a = np.arange(n) * 2 * pi / n; V.append(q + (np.cos(a)[:, None] * u + np.sin(a)[:, None] * w) * r)
    i = np.arange(n); j = (i + 1) % n; return s.add(k, np.vstack(V), [(o * n + p, o * n + q, (o + 1) * n + q, (o + 1) * n + p) for o in range(len(Q) - 1) for p, q in zip(i, j)] + [tuple(range(n))[::-1], tuple(range((len(Q) - 1) * n, len(Q) * n))])


def wheel(s, x, y, r, w):
    s.__dict__.setdefault('wheels', []).append((x, y, r, w)) if r > 0.2 else None; n = 72 if r > 0.2 else 32; g = r * 0.045; h = w / 2; rim = r * 0.58; out = 1 if x >= 0 else -1; c = (x, y, r)
    lathe(s, 'black', c, (out, 0, 0), [(-h * 0.80, rim), (-h * 0.98, r * 0.74), (-h * 0.92, r * 0.90), (-h * 0.72, r * 0.99), (-h * 0.1, r), (-h * 0.06, r - g), (h * 0.06, r - g), (h * 0.1, r), (h * 0.72, r * 0.99), (h * 0.92, r * 0.90), (h * 0.98, r * 0.74), (h * 0.80, rim)], n, [0, 0, g * 0.6, g, g * 0.0, 0, 0, 0, g, g * 0.6, 0, 0])
    lathe(s, 'steel', c, (out, 0, 0), [(-h * 0.80, 0), (-h * 0.80, rim), (h * 0.80, rim), (h * 0.86, rim * 0.97), (h * 0.80, rim * 0.90), (h * 0.45, rim * 0.82), (h * 0.40, rim * 0.5), (h * 0.62, rim * 0.42), (h * 0.62, 0)], 40 if r > 0.2 else 20)
    if r > 0.2: lathe(s, 'dark', (x + out * h * 0.62, y, r), (out, 0, 0), [(0, rim * 0.22), (0.03, rim * 0.20), (0.035, 0)], 20); [lathe(s, 'chrome', (x + out * h * 0.60, y + math.cos(t) * rim * 0.33, r + math.sin(t) * rim * 0.33), (out, 0, 0), [(0, r * 0.035), (0.022, r * 0.035), (0.024, 0)], 6) for t in np.arange(6) * pi / 3]
    return s


def solid(V, F, name):
    import bmesh
    me = bpy.data.meshes.new(name); me.from_pydata(np.asarray(V).tolist(), [], F); b = bmesh.new(); b.from_mesh(me); bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-5); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(me); b.free(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o


def done(s):   # wheel arches: each body panel loses a drum round every wheel that it meets, and gets a dark lip there
    for k, q, F in s.__dict__.get('bodies', []):
        near = [(x, y, r, w) for x, y, r, w in s.__dict__.get('wheels', []) if q[:, 0].min() < x + w / 2 and q[:, 0].max() > x - w / 2 and q[:, 1].min() < y + r * 1.16 and q[:, 1].max() > y - r * 1.16 and q[:, 2].min() < r * 2.16]
        if not near: s.add(k, q, F); continue
        o = solid(q, F, 'Panel'); cut = []
        for x, y, r, w in near:
            sg = 1 if x > 0 else -1; inner = abs(x) - w / 2 - 0.05; p = Part('Drum'); lathe(p, 'dark', (sg * inner, y, r), (sg, 0, 0), [(0, 0.0), (0, r * 1.16), (3, r * 1.16), (3, 0.0)], 48); c = solid(np.vstack(p.v), p.f, 'Cut'); cut.append(c); m = o.modifiers.new('Arch', 'BOOLEAN'); m.operation = 'DIFFERENCE'; m.object = c; m.solver = 'EXACT'
        bpy.context.view_layer.update(); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = e.to_mesh(); V = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', V); s.add(k, V.reshape(-1, 3), [tuple(f.vertices) for f in me.polygons]); [bpy.data.objects.remove(c) for c in (o, *cut)]
        if k in PAINT and q[:, 2].min() < 0.75:
            for x, y, r, w in near: sg = 1 if x > 0 else -1; side = max(abs(q[:, 0].min()), abs(q[:, 0].max())); hi, lo = q[:, 2].max(), q[:, 2].min(); a0 = math.asin(max(-1, min(1, (lo - r) / (r * 1.16)))); a1 = math.asin(max(-1, min(1, (hi - r) / (r * 1.16)))); [ring_arc(s, sg * (side - 0.004), y, r, r * 1.16, a, b_) for a, b_ in (((a0, pi - a0),) if a1 > 1.5 else ((a0, a1), (pi - a1, pi - a0)))]
    s.__dict__.pop('bodies', None); return DONE(s)


def ring_arc(s, x, y, z, R, a, b, n=20, m=8, r=0.016):
    V = []; g = np.arange(m) * 2 * pi / m
    for t in np.linspace(a, b, n): e = np.array([0, math.cos(t), math.sin(t)]); V.append(np.array([x, y, z]) + e * R + np.cos(g)[:, None] * e * r + np.sin(g)[:, None] * np.array([r, 0, 0]))
    s.add('dark', np.vstack(V), [(i * m + j, (i + 1) * m + j, (i + 1) * m + (j + 1) % m, i * m + (j + 1) % m) for i in range(n - 1) for j in range(m)])


def label(t, loc, size, way, k='dark'):   # lettering that faces 'way' (x, -x or y), a hair off the surface
    rot = {'x': (pi / 2, 0, pi / 2), '-x': (pi / 2, 0, -pi / 2), 'y': (pi / 2, 0, pi), '-y': (pi / 2, 0, 0)}[way]; o = gse.text(t, loc, size, rot, k); o.data.extrude = 0; o.data.resolution_u = 3; return o


SIGNS = dict(Fuel_Cart=[('PROPELLANT', (0.958, 2.0, 1.32), 0.17, 'x', 'blue'), ('PROPELLANT', (-0.958, 2.0, 1.32), 0.17, '-x', 'blue')], Tow_Tractor=[('SHILO 07', (0.957, 0.0, 0.64), 0.2, 'x', 'dark'), ('SHILO 07', (-0.957, 0.0, 0.64), 0.2, '-x', 'dark')],
    Missile_Loader=[('ORDNANCE', (0.857, 0.5, 0.385), 0.15, 'x', 'dark'), ('ORDNANCE', (-0.857, 0.5, 0.385), 0.15, '-x', 'dark')], Power_Cart=[('115 V', (0.652, 0.78, 0.95), 0.12, 'x', 'white')], Tool_Chest=[('BAY 3', (0.0, 0.285, 0.75), 0.18, 'y', 'white')], Trolley=[], Crate=[('SHILO', (0, 0.507, 0.52), 0.2, 'y', 'white')])


def paint(k, size):
    """The colours of gse.py with their wear, as bare light for baking: two colours and a normal."""
    m = bpy.data.materials['H_' + k] if 'H_' + k in bpy.data.materials else bpy.data.materials.new('H_' + k); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N = nt.nodes.new; L = nt.links.new; out = N('ShaderNodeOutputMaterial'); b = N('ShaderNodeBsdfPrincipled'); b.name = 'P'; L(b.outputs[0], out.inputs[0]); e = N('ShaderNodeEmission'); e.name = 'E'
    def val(v): x = N('ShaderNodeValue'); x.outputs[0].default_value = v; return x.outputs[0]
    def math_(op, a, c): x = N('ShaderNodeMath'); x.operation = op; x.use_clamp = op in ('ADD', 'MULTIPLY', 'SUBTRACT'); [L(v, x.inputs[i]) if hasattr(v, 'node') else setattr(x.inputs[i], 'default_value', v) for i, v in enumerate((a, c))]; return x.outputs[0]
    def math_2(op, a, c): x = N('ShaderNodeMath'); x.operation = op; [L(v, x.inputs[i]) if hasattr(v, 'node') else setattr(x.inputs[i], 'default_value', v) for i, v in enumerate((a, c))]; return x.outputs[0]
    def rgb(c): x = N('ShaderNodeRGB'); x.outputs[0].default_value = (*c, 1); return x.outputs[0]
    def mix(f, a, c): x = N('ShaderNodeMix'); x.data_type = 'RGBA'; L(f, x.inputs[0]); L(a, x.inputs[6]); L(c, x.inputs[7]); return x.outputs[2]
    if k in gse.EMI: col = rgb((0, 0, 0)); rme = rgb((1, 0.4, 0)); glow = rgb(np.array(gse.EMI[k][0]) * min(1, gse.EMI[k][1] / machinelight.GLOW)); hgt = None
    else:
        c, r, me = gse.COL[k]; geo = N('ShaderNodeNewGeometry'); tc = N('ShaderNodeTexCoord'); glow = rgb((0, 0, 0)); P = tc.outputs['Object']
        def noise(s, d, dist=0.0): x = N('ShaderNodeTexNoise'); x.inputs['Scale'].default_value = s; x.inputs['Detail'].default_value = d; x.inputs['Distortion'].default_value = dist; L(P, x.inputs['Vector']); return x.outputs[0]
        def ramp(v, a, z): x = N('ShaderNodeMapRange'); x.interpolation_type = 'SMOOTHSTEP'; L(v, x.inputs[0]); x.inputs[1].default_value = a; x.inputs[2].default_value = z; return x.outputs[0]
        bev = N('ShaderNodeBevel'); bev.samples = 4; bev.inputs['Radius'].default_value = 0.028 * SCALE; dot = N('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'; L(bev.outputs[0], dot.inputs[0]); L(geo.outputs['Normal'], dot.inputs[1]); edge = ramp(math_('SUBTRACT', 1.0, dot.outputs['Value']), 0.0, 0.10)
        ao = N('ShaderNodeAmbientOcclusion'); ao.samples = 4; ao.inputs['Distance'].default_value = 0.30; nook = ramp(math_('SUBTRACT', 1.0, ao.outputs['AO']), 0.18, 0.85); z = N('ShaderNodeSeparateXYZ'); L(P, z.inputs[0]); low = ramp(math_('SUBTRACT', 1.0, z.outputs[2]), 0.35, 0.98); big, mid, fine = noise(1.6, 6), noise(9, 8, 0.6), noise(55, 6)
        scr = N('ShaderNodeTexNoise'); mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (6, 90, 60); mp.inputs['Rotation'].default_value = (0.3, 0.5, 0.2); L(P, mp.inputs[0]); L(mp.outputs[0], scr.inputs['Vector']); scr.inputs['Detail'].default_value = 3; line = math_('MULTIPLY', ramp(scr.outputs[0], 0.70, 0.74), ramp(big, 0.45, 0.6))
        def mix_dull(b_): x = N('ShaderNodeHueSaturation'); x.inputs['Saturation'].default_value = 0.84; x.inputs['Value'].default_value = 0.80; L(b_, x.inputs['Color']); return x.outputs[0]
        def seams():   # panel joints every 0.58 m along and 0.46 m up, each with a row of bolts beside it
            n = N('ShaderNodeSeparateXYZ'); L(geo.outputs['True Normal'], n.inputs[0]); a = [math_('LESS_THAN', math_('ABSOLUTE', n.outputs[i], 0), 0.6) for i in range(3)]; q = [math_2('DIVIDE', z.outputs[i], SCALE) for i in range(3)]
            def far(v, step, off): f = N('ShaderNodeMath'); f.operation = 'PINGPONG'; L(math_2('ADD', v, off), f.inputs[0]); f.inputs[1].default_value = step / 2; return f.outputs[0]
            dx, dz = far(q[0], 0.58, 10.17), far(q[2], 0.46, 10.11); sx, sz = math_('MULTIPLY', math_('LESS_THAN', dx, 0.0035), a[0]), math_('MULTIPLY', math_('LESS_THAN', dz, 0.0035), a[2]); across = far(q[1], 0.09, 10.0); along = far(q[2], 0.09, 10.0)
            def dots(d, row, k_): u, w = math_2('SUBTRACT', d, 0.024), row; e2 = math_2('ADD', math_2('MULTIPLY', u, u), math_2('MULTIPLY', w, w)); return math_('MULTIPLY', math_('LESS_THAN', e2, 0.0055 ** 2), k_)
            return math_('ADD', sx, sz), math_('ADD', math_('MULTIPLY', dots(dx, along, a[0]), a[2]), math_('MULTIPLY', dots(dx, across, a[0]), a[1]))
        t = np.array(c); base = mix(ramp(big, 0.3, 0.7), rgb(t * (1 - 0.20 * WEAR)), rgb(np.minimum(1, t * (1 + 0.12 * WEAR))))
        if k in PAINT:
            chip = math_('MULTIPLY', ramp(math_('ADD', math_('MULTIPLY', edge, 0.55), math_('MULTIPLY', mid, 0.75)), 0.50, 0.57), ramp(edge, 0.04, 0.2)); spots = math_('MULTIPLY', ramp(fine, 0.70, 0.73), ramp(mid, 0.48, 0.58)); chip = math_('ADD', chip, spots); chip = math_('MULTIPLY', chip, min(1.0, WEAR * 1.6)); worn = math_('ADD', chip, math_('MULTIPLY', line, 0.7 * WEAR)); seam, bolt = seams(); base = mix(math_('MULTIPLY', ramp(noise(3.1, 9, 1.5), 0.42, 0.72), WEAR), base, mix_dull(base)); base = mix(math_('MULTIPLY', seam, 0.85), base, rgb((0.02, 0.02, 0.02))); base = mix(math_('MULTIPLY', bolt, 0.8), base, rgb((0.20, 0.20, 0.20))); base = mix(worn, base, rgb((0.16, 0.155, 0.15))); metal = math_('MULTIPLY', chip, 0.75); rough = math_('ADD', math_('MULTIPLY', ramp(mid, 0.3, 0.7), 0.22), r - 0.13); hgt = math_('SUBTRACT', math_('ADD', math_('ADD', 0.5, math_('MULTIPLY', bolt, 0.45)), math_('MULTIPLY', fine, 0.03)), math_('ADD', math_('MULTIPLY', worn, 0.2), math_('MULTIPLY', seam, 0.5)))
        else: metal = val(me); rough = math_('ADD', math_('MULTIPLY', ramp(mid, 0.3, 0.7), 0.28), max(0.05, r - 0.12)); hgt = math_('ADD', math_('MULTIPLY', fine, 0.12 if k == 'black' else 0.05), math_('MULTIPLY', line, 0.2)); base = mix(math_('MULTIPLY', edge, 0.35 if me > 0.2 else 0.12), base, rgb(np.minimum(1, t * 1.9 + 0.03)))
        dirt = math_('MULTIPLY', math_('ADD', math_('MULTIPLY', nook, 0.9), math_('MULTIPLY', low, 0.7)), ramp(mid, 0.25, 0.62)); col = mix(math_('MULTIPLY', dirt, 0.8 * WEAR), base, rgb((0.045, 0.038, 0.030) if k != 'black' else (0.055, 0.05, 0.045))); rough = math_('ADD', rough, math_('MULTIPLY', dirt, 0.3 * WEAR)); metal = math_('MULTIPLY', metal, math_('SUBTRACT', 1.0, dirt)); x = N('ShaderNodeCombineColor'); L(ao.outputs['AO'], x.inputs[0]); L(rough, x.inputs[1]); L(metal, x.inputs[2]); rme = x.outputs[0]
        bv = N('ShaderNodeBevel'); bv.samples = 4; bv.inputs['Radius'].default_value = 0.006 * SCALE ** 2; bp = N('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.35; bp.inputs['Distance'].default_value = 0.004; L(hgt, bp.inputs['Height']); L(bv.outputs[0], bp.inputs['Normal']); L(bp.outputs[0], b.inputs['Normal'])
    for n, s in (('COL', col), ('ORM', rme), ('GLOW', glow)): x = N('NodeReroute'); x.name = n; L(s, x.inputs[0])
    return m


def bake(o, what, size, spp):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = spp; sc.render.bake.margin = 8; im = bpy.data.images.new(what, size, size, float_buffer=True); im.colorspace_settings.name = 'Non-Color'
    for m in o.data.materials:
        nt = m.node_tree; t = nt.nodes.new('ShaderNodeTexImage'); t.name = 'Bake'; t.image = im; nt.nodes.active = t; out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
        if what == 'N': nt.links.new(nt.nodes['P'].outputs[0], out.inputs[0])
        else: nt.links.new(nt.nodes[what].outputs[0], nt.nodes['E'].inputs[0]); nt.links.new(nt.nodes['E'].outputs[0], out.inputs[0])
    crewlight.only(o); bpy.ops.object.bake(type='NORMAL' if what == 'N' else 'EMIT', use_clear=True); a = np.array(im.pixels[:], 'f4').reshape(size, size, 4)[::-1, :, :3]; [m.node_tree.nodes.remove(m.node_tree.nodes['Bake']) for m in o.data.materials]; bpy.data.images.remove(im); return a


PLAIN = Part.box; DONE = Part.done
def make(name):
    from PIL import Image
    t0 = time.time(); bpy.ops.wm.read_factory_settings(use_empty=True); gse.MC.clear(); sc = gse.sc = bpy.context.scene; old = {k: getattr(Part, k) for k in ('box', 'rod', 'hose', 'wheel', 'done')}; Part.box, Part.rod, Part.hose, Part.wheel, Part.done = box, rod, hose, wheel, done
    machinelight.KIT[name](); [setattr(Part, k, v) for k, v in old.items()]; [label(*q) for q in SIGNS.get(name, ())]; V, F, K, o0 = [], [], [], 0; bpy.context.view_layer.update()
    for o in list(sc.objects):
        if o.type not in ('MESH', 'FONT'): continue
        o.modifiers.clear(); e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = e.to_mesh(); me.calc_loop_triangles(); n = len(me.loop_triangles); f = np.zeros(n * 3, 'i4'); me.loop_triangles.foreach_get('vertices', f); ix = np.zeros(n, 'i4'); me.loop_triangles.foreach_get('material_index', ix); v = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', v); M = np.array(o.matrix_world); v = v.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]; V.append(v); F.append(f.reshape(-1, 3) + o0); K.append(np.array([machinelight.KEYS.index(m.name.split('.')[0][2:]) for m in o.data.materials])[ix]); o0 += len(v)
    V, F, K = np.concatenate(V), np.concatenate(F), np.concatenate(K); V = np.column_stack([V[:, 1], -V[:, 0], V[:, 2]]); t = V[F]; ok = np.linalg.norm(np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]), axis=1) > 1e-9; F, K = F[ok], K[ok]; was = len(F); s = crewlight.seen(V, F, [V], np.ones(len(F), bool)); F, K = F[s], K[s]
    key, back, inv = np.unique(np.column_stack([np.round(V[F.ravel()] * 1e5).astype('i8'), np.repeat(K, 3)]), axis=0, return_index=True, return_inverse=True); V = V[F.ravel()[back]]; F = inv.ravel().reshape(-1, 3); bpy.ops.wm.read_factory_settings(use_empty=True); me = bpy.data.meshes.new(name); me.from_pydata(V.tolist(), [], F.tolist()); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); size = int(os.environ.get('SIZE', 0)) or SIZE.get(name, 2048); mine = sorted(set(K.tolist())); [me.materials.append(paint(machinelight.KEYS[i], size)) for i in mine]; me.polygons.foreach_set('material_index', np.array([mine.index(i) for i in K], 'i4')); me.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); me.normals_split_custom_set(glb.smooth(V, F, 48).reshape(-1, 3).tolist())
    me.uv_layers.new(name='UV'); crewlight.only(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(62), island_margin=0.0); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(margin=0.002, rotate=True, shape_method='AABB'); bpy.ops.object.mode_set(mode='OBJECT'); uv = np.zeros(len(me.loops) * 2, 'f4'); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 3, 2); used = crewlight.size(uv).sum() / 2
    col, orm, nor, glow = bake(o, 'COL', size, 4), bake(o, 'ORM', size, 4), bake(o, 'N', size, 4), bake(o, 'GLOW', size // 4, 1); save = lambda n, a: Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype('u1')).save(f'{OUT}/T_Bay_{name}_{n}.png'); save('BC', crewlight.srgb(col)); save('ORM', orm); save('N', nor); save('E', crewlight.srgb(glow)); glb.write(f'{OUT}/SM_Bay_{name}_HD.glb', V, F, np.dstack([uv[:, :, 0], 1 - uv[:, :, 1]]), np.zeros(len(F), int), [f'Bay_{name}'], 48); print(name, 'drawn', was, 'now', len(F), 'picture used %.0f%%' % (used * 100), 'size', np.round(np.ptp(V, axis=0), 2), '%.0f s' % (time.time() - t0), flush=True)


if __name__ == '__main__': [make(n) for n in (sys.argv[2:] or machinelight.KIT)]
