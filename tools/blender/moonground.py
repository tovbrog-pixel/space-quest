"""The moon's ground round Mitzpe for the renders: the game's own height function (mtH in 04_planet.js) out to 28 km, with small craters and grit the game leaves to its shader."""
import math
import numpy as np
U = lambda v: np.array(v, float) / np.linalg.norm(v)
B, R = U([0.3, 0.25, 0.92]), 60000.0
def frame():   # base axes in moon space: x and z on the ground, y up (setFromUnitVectors(Y, B))
    y = np.array([0, 1.0, 0]); q = np.append(np.cross(y, B), 1 + y @ B); q /= np.linalg.norm(q); x, y, z, w = q
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
def ss(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
_u = U(np.array([0, 1.0, 0]) - B * B[1]); N1 = U(B * 0.2 + _u * math.sqrt(1 - 0.04)); T1 = U(np.cross(N1, B)); T2 = U(np.cross(N1, T1))
ROLL = [[260, 7.1, 3.3, -5.2, 0.4], [190, -11.3, 6.1, 8.7, 1.9], [120, 17.9, -13.1, 9.5, 4.1], [70, -29, 23, 31, 2.2], [45, 47, 53, -41, 0.7], [25, 96, -88, 74, 3.0], [12, -170, 190, 160, 5.1]]
RANGE = [(2600, [4.3, -3.1, 2.7], 1.0, 0.1, 0.7, [21, 17, -19], 0.0, [9, 0, -8], 1.3), (1700, [-2.9, 4.4, 3.6], 2.5, 0.2, 0.8, [-16, 24, 20], 1.1, [0, 7, 10], 1.0)]
def mtH(d):
    gb = np.arccos(np.clip(d @ B, -1, 1)) * R; b, b2 = ss(gb, 4000, 11000), ss(gb, 11000, 28000); h = sum(k[0] * np.sin(d @ np.array(k[1:4]) + k[4]) for k in ROLL); c = d @ N1 + 0.012 * np.sin(40 * (d @ T1)) + 0.005 * np.sin(95 * (d @ T2)); rift = 1 - ss(np.abs(c), 0.006, 0.026); mt = 0
    for H, m, m3, lo, hi, r, r3, w, w3 in RANGE: sn = np.sin(d @ np.array(r) + r3 + w3 * np.sin(d @ np.array(w))); mt = mt + H * ss(np.sin(d @ np.array(m) + m3), lo, hi) * np.maximum(0, 1 - np.sqrt(sn * sn + 0.012)) ** 2
    return b * (h - 1400 * rift) + b2 * mt * (1 - rift)
KEEP = [(0, 0, 400, 560), (-80, 900, 235, 330), (300, -215, 70, 150), (840, 440, 120, 260), (-790, -90, 60, 200)]   # x, z, flat inside, full relief outside
def ground(bpy, sc, n=1700):
    import cv2; rg = np.random.default_rng(60); t = np.linspace(-1, 1, n) * math.asinh(28000 / 260); g = 260 * np.sinh(t); X, Z = np.meshgrid(g, g); F = frame(); D = np.stack([X, np.sqrt(np.maximum(R * R - X * X - Z * Z, 0)), Z], -1); d = D / R @ F.T; H = D[..., 1] - R + mtH(d); amp = np.ones_like(X)
    for x, z, a, b in KEEP: amp *= ss(np.hypot(X - x, Z - z), a, b)
    amp = np.maximum(amp, 0.03); small = np.zeros_like(X)
    for lam, a in ((900, 6), (320, 1.6), (110, 0.5), (40, 0.25), (14, 0.12)): tile = rg.normal(0, 1, (256, 256)).astype('f4'); small += a * cv2.remap(tile, np.mod(X / lam, 256).astype('f4'), np.mod(Z / lam, 256).astype('f4'), cv2.INTER_CUBIC, borderMode=cv2.BORDER_WRAP)
    NC = 26000; sz = np.minimum(5 * (1 - rg.random(NC)) ** (-1 / 1.7), 380); rad = np.where(sz < 22, 2600, 7000) * np.sqrt(rg.random(NC)); th = rg.random(NC) * 2 * math.pi   # radius of each crater, m
    for s, x, z in zip(sz, rad * np.cos(th), rad * np.sin(th)):
        i0, i1, j0, j1 = [np.searchsorted(g, v) for v in (x - 2 * s, x + 2 * s, z - 2 * s, z + 2 * s)]
        if i1 - i0 < 3 or j1 - j0 < 3: continue
        r = np.hypot(X[j0:j1, i0:i1] - x, Z[j0:j1, i0:i1] - z) / s; small[j0:j1, i0:i1] += s * 0.42 * rg.uniform(0.35, 1) * np.where(r < 1, np.minimum(r * r * 1.25, 1.0) - 1 + 0.26 * r ** 8, 0.26 * np.exp(-(np.maximum(r, 1) - 1) * 4.5))
    H = H - 0.3 + small * amp; V = np.stack([X, -Z, H], -1).reshape(-1, 3); i = (np.arange(n - 1)[:, None] * n + np.arange(n - 1)).ravel(); Q = np.stack([i, i + n, i + n + 1, i + 1], 1); me = bpy.data.meshes.new('MoonGround'); me.vertices.add(len(V)); me.vertices.foreach_set('co', V.ravel().astype('f4')); me.loops.add(Q.size); me.loops.foreach_set('vertex_index', Q.ravel().astype('i4')); me.polygons.add(len(Q)); me.polygons.foreach_set('loop_start', np.arange(len(Q), dtype='i4') * 4); me.update(calc_edges=True); me.polygons.foreach_set('use_smooth', np.ones(len(Q), bool))
    m = bpy.data.materials.new('Regolith'); m.use_nodes = True; nt = m.node_tree; bs = next(x for x in nt.nodes if x.type == 'BSDF_PRINCIPLED'); bs.inputs['Roughness'].default_value = 1; bs.inputs['Specular IOR Level'].default_value = 0.05; tc = nt.nodes.new('ShaderNodeTexCoord'); L = nt.links
    def noise(sc_, det): q = nt.nodes.new('ShaderNodeTexNoise'); q.inputs['Scale'].default_value = sc_; q.inputs['Detail'].default_value = det; L.new(tc.outputs['Object'], q.inputs['Vector']); return q
    a = noise(0.004, 8); cr = nt.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position = 0.35; cr.color_ramp.elements[0].color = (0.105, 0.103, 0.098, 1); cr.color_ramp.elements[1].position = 0.68; cr.color_ramp.elements[1].color = (0.215, 0.208, 0.196, 1); L.new(a.outputs[0], cr.inputs[0]); L.new(cr.outputs[0], bs.inputs['Base Color'])
    f = noise(0.45, 9); bu = nt.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = 0.5; bu.inputs['Distance'].default_value = 0.9; L.new(f.outputs[0], bu.inputs['Height']); L.new(bu.outputs[0], bs.inputs['Normal']); me.materials.append(m); o = bpy.data.objects.new('MoonGround', me); sc.collection.objects.link(o); return o
