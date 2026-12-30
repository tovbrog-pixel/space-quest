"""python3 conticvan.py <pictures of conticart.py> <out.blend>   The repair van of Contic Bros.: 8 m of American step van with a heat shield, engine pods and thruster blocks.
Own frame: metres, x ahead, y left, z up, the belly at z = 0. build(bpy, scene, pictures) returns the root for a scene."""
import sys, os, math
import numpy as np, bpy, bmesh
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); _a = sys.argv; sys.argv = ['x', '/tmp', '/tmp']; import gse, machinehd as M; sys.argv = _a
from gse import Part
pi = math.pi; M.PAINT = tuple(M.PAINT) + ('cream', 'navy', 'cred')
gse.COL.update(cream=((0.83, 0.78, 0.66), 0.38, 0), navy=((0.010, 0.026, 0.115), 0.38, 0), cred=((0.47, 0.012, 0.013), 0.38, 0), pvc=((0.66, 0.67, 0.68), 0.4, 0), rubber=((0.02, 0.02, 0.021), 0.75, 0), window=((0.008, 0.012, 0.016), 0.04, 0), bell=((0.10, 0.085, 0.08), 0.38, 0.9), cone=((0.75, 0.13, 0.01), 0.5, 0)); gse.EMI.update(head=((1.0, 0.95, 0.85), 11), tail=((1.0, 0.03, 0.015), 5), cab=((1.0, 0.42, 0.06), 9), ember=((1.0, 0.28, 0.06), 2.2))
HW, HT = 1.22, 1.10   # half the width at the belt and at the roof
PROFILE = [(-4.0, 0.12), (-4.0, 2.38), (-3.88, 2.5), (1.70, 2.5), (2.95, 1.45), (3.78, 1.16), (4.0, 0.86), (4.0, 0.36), (3.72, 0.02), (-3.86, 0.0)]
half = lambda z: HW if z < 1.0 else HW + (HT - HW) * (z - 1.0) / 1.5   # the walls lean in above the belt, as on a van
def picture(D, name):
    m = bpy.data.materials.get('Contic_' + name)
    if m: return m
    m = bpy.data.materials.new('Contic_' + name); m.use_nodes = True; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); L = nt.links.new
    def t(s, c): x = nt.nodes.new('ShaderNodeTexImage'); x.image = bpy.data.images.load(f'{D}/T_Contic_{name}_{s}.png', check_existing=True); x.image.colorspace_settings.name = c; return x
    L(t('BC', 'sRGB').outputs[0], b.inputs['Base Color']); s = nt.nodes.new('ShaderNodeSeparateColor'); L(t('ORM', 'Non-Color').outputs[0], s.inputs[0]); L(s.outputs[1], b.inputs['Roughness']); L(s.outputs[2], b.inputs['Metallic']); n = nt.nodes.new('ShaderNodeNormalMap'); n.inputs[0].default_value = 0.7; L(t('N', 'Non-Color').outputs[0], n.inputs[1]); L(n.outputs[0], b.inputs['Normal']); return m
def painted(k):   # the worn paint of machinehd.py, wired up for a render
    m = bpy.data.materials.get('H_' + k); fresh = m is None or 'P' not in m.node_tree.nodes
    if not fresh: return m
    if k not in gse.EMI: return clean(k)   # the clouds of M.paint read as stone on every colour, navy pods included
    m = M.paint(k, 1024); nt = m.node_tree; b = nt.nodes['P']; L = nt.links.new
    if k in gse.EMI: b.inputs['Base Color'].default_value = (0, 0, 0, 1); b.inputs['Emission Color'].default_value = (*gse.EMI[k][0], 1); b.inputs['Emission Strength'].default_value = gse.EMI[k][1]; return m
    L(nt.nodes['COL'].outputs[0], b.inputs['Base Color']); s = nt.nodes.new('ShaderNodeSeparateColor'); L(nt.nodes['ORM'].outputs[0], s.inputs[0]); L(s.outputs[1], b.inputs['Roughness']); L(s.outputs[2], b.inputs['Metallic']); return m
def clean(k):   # bare metal and plastic: even in colour, with fine smudges in the shine only. Clouds in the colour read as stone
    m = bpy.data.materials.get('H_' + k) or bpy.data.materials.new('H_' + k); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N = nt.nodes.new; L = nt.links.new; b = N('ShaderNodeBsdfPrincipled'); b.name = 'P'; o = N('ShaderNodeOutputMaterial'); L(b.outputs[0], o.inputs[0]); c, r, me = gse.COL[k]; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Metallic'].default_value = me; t = N('ShaderNodeTexCoord'); n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 22; n.inputs['Detail'].default_value = 6; L(t.outputs['Object'], n.inputs['Vector']); q = N('ShaderNodeMapRange'); L(n.outputs[0], q.inputs[0]); q.inputs[1].default_value = 0.35; q.inputs[2].default_value = 0.7; q.inputs[3].default_value = max(0.05, r - 0.05); q.inputs[4].default_value = r + 0.14; L(q.outputs[0], b.inputs['Roughness']); return m
def shell(sc, D):
    b = bmesh.new(); P = PROFILE; full = []
    for i, (x, z) in enumerate(P): full.append((x, z))
    # a belt line at z = 1 splits the walls, so that each wall is two flat planes
    def cut(a, c): return a[0] + (c[0] - a[0]) * (1.0 - a[1]) / (c[1] - a[1])
    Q = [(-4.0, 0.12), (-4.0, 1.0)] + P[1:6] + [(cut(P[5], P[6]), 1.0)] + P[6:]; Vs = [[b.verts.new((x, s * half(z), z)) for x, z in Q] for s in (1, -1)]; n = len(Q); i0, i1 = 1, 7
    for i in range(n): j = (i + 1) % n; b.faces.new((Vs[0][i], Vs[0][j], Vs[1][j], Vs[1][i]))
    for s in (0, 1): up = [Vs[s][k] for k in range(i0, i1 + 1)]; lo = [Vs[s][k] for k in list(range(i1, n)) + [0, 1]]; b.faces.new(up if s else up[::-1]); b.faces.new(lo if s else lo[::-1])
    bmesh.ops.recalc_face_normals(b, faces=b.faces); belt = {(round(v.co.x, 4), round(v.co.z, 4)) for v in b.verts if abs(v.co.z - 1.0) < 1e-6}; E = [e for e in b.edges if not (abs(e.verts[0].co.z - 1) < 1e-6 and abs(e.verts[1].co.z - 1) < 1e-6) and e.calc_face_angle(0) > 0.12]; bmesh.ops.bevel(b, geom=E, offset=0.12, segments=6, profile=0.5, affect='EDGES', clamp_overlap=True)
    me = bpy.data.meshes.new('Contic_Van_Shell'); b.normal_update(); uv = b.loops.layers.uv.new('UVMap'); names = ['SideL', 'SideR', 'Tail', 'Front', 'Roof']
    for f in b.faces:
        nx, ny, nz = f.normal; f.smooth = True; c = f.calc_center_median()
        if abs(ny) >= max(abs(nx), abs(nz)) * 0.8: k = 1 if ny < 0 else 0   # seen from the left (+y) the nose is on the left of the picture
        elif nx < -0.55: k = 2
        elif nz > 0.80 and c.x < 1.9: k = 4
        elif nz < -0.75: k = 5
        else: k = 3
        f.material_index = k
        for l in f.loops:
            x, y, z = l.vert.co; l[uv].uv = {0: (0.5 - x / 8, z / 2.5), 1: (0.5 + x / 8, z / 2.5), 2: (0.5 - y / 2.5, z / 2.5), 3: (0.5 + y / 2.5, z / 2.5), 4: ((x + 4) / 8, 0.5 + y / 4), 5: (0, 0)}[k]
    b.to_mesh(me); b.free(); [me.materials.append(picture(D, k)) for k in names]; me.materials.append(painted('dark')); o = bpy.data.objects.new('Contic_Van_Shell', me); sc.collection.objects.link(o); w = o.modifiers.new('W', 'WEIGHTED_NORMAL'); w.keep_sharp = False; return o
def sign(sc, D, name, pts, box):   # a small sign from the picture of signs: corners from lower left, against the clock; box in pixels of 1024, x0 y0 x1 y1 from the top
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(p) for p in pts], [], [(0, 1, 2, 3)]); x0, y0, x1, y1 = [v / 1024 for v in box]; me.uv_layers.new(name='UVMap').data.foreach_set('uv', [x0, 1 - y1, x1, 1 - y1, x1, 1 - y0, x0, 1 - y0]); me.materials.append(picture(D, 'Signs')); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o
def pane(p, P, n, k='window', t=0.03, rim=0.045):   # a flat window with a rubber edge: P corners, n the way out
    P = np.array(P, float); n = np.array(n, float); n /= np.linalg.norm(n); c = P.mean(0); N = len(P)
    def ring(q, h): return q + n * h
    Q = [c + (v - c) * (1 - rim / np.linalg.norm(v - c)) for v in P]; Q = np.array(Q); a = [ring(P, -0.03), ring(P, t * 0.6), ring(c + (P - c) * 0.99, t), ring(Q, t), ring(Q, t * 0.35)]
    F = [(o * N + i, o * N + (i + 1) % N, (o + 1) * N + (i + 1) % N, (o + 1) * N + i) for o in range(4) for i in range(N)]; ccw = np.dot(np.cross(P[1] - P[0], P[2] - P[1]), n) > 0; F = F if ccw else [f[::-1] for f in F]; p.add('rubber', np.vstack(a), F); p.add(k, ring(Q, t * 0.36), [tuple(range(N)) if ccw else tuple(range(N))[::-1]])
def body(p):
    B, R, H, L = (lambda *a, **k: M.box(p, *a, **k)), (lambda *a, **k: M.rod(p, *a, **k)), (lambda *a, **k: M.hose(p, *a, **k)), (lambda *a, **k: M.lathe(p, *a, **k))
    wall = lambda x, z, s, o=0.0: np.array([x, s * (half(z) + o), z]); out = lambda s: np.array([0, s, 0.08 if s > 0 else 0.08])
    # windows
    a, c = np.array([1.70, 0, 2.5]), np.array([2.95, 0, 1.45]); d = c - a; nw = np.array([1.05, 0, 1.25]); q = lambda f, y: a + d * f + np.array([0, y, 0]) + nw / np.linalg.norm(nw) * 0.002
    for s in (1, -1): pane(p, [q(0.90, s * 0.03), q(0.90, s * 1.0), q(0.16, s * 0.92), q(0.16, s * 0.03)], nw)
    for s in (1, -1):
        pane(p, [wall(x, z, s) for x, z in ((1.50, 1.33), (2.44, 1.33), (1.86, 2.16), (1.50, 2.16))], [0, s, 0.08]); R('chrome', wall(1.52, 1.0, s, 0.05), wall(1.74, 1.0, s, 0.05), 0.016); [R('chrome', wall(x, 1.0, s, -0.02), wall(x, 1.0, s, 0.05), 0.014) for x in (1.54, 1.72)]
        # mirror on two arms
        m = np.array([2.72, s * 1.62, 1.72]); [R('dark', wall(2.45, z, s, -0.03), m + [0, 0, dz], 0.016) for z, dz in ((1.2, -0.14), (1.28, 0.12))]; B('dark', m, (0.10, 0.26, 0.46)); B('chrome', m - [0.052, 0, 0], (0.012, 0.21, 0.40))
        # thruster blocks, four small bells each
        for x, z in ((3.62, 0.60), (-3.74, 2.33)):
            b = wall(x, z, s, 0.03); B('grey', b, (0.26, 0.15, 0.26)); [L('bell', b + np.array(v) * 0.07 + [0, s * 0.03, 0], v, [(0.02, 0.0), (0.02, 0.035), (0.10, 0.04), (0.20, 0.075), (0.195, 0.068), (0.09, 0.025), (0.09, 0.0)], 20) for v in ((1, 0, 0), (-1, 0, 0), (0, 0, 1), (0, 0, -1))]
        # engine pod on a pylon
        y = s * 1.86; z = 0.36; B('navy', (-3.1, s * 1.42, z), (1.3, 0.62, 0.16)); L('navy', (-4.02, y, z), (1, 0, 0), [(0, 0.0), (0, 0.30), (0.06, 0.345), (0.5, 0.37), (1.25, 0.37), (1.65, 0.32), (1.88, 0.20), (1.96, 0.0)], 48); [L('cred' if i else 'steel', (x, y, z), (1, 0, 0), [(0, 0.36), (0, 0.379), (0.06, 0.379), (0.06, 0.36)], 48) for i, x in ((0, -3.62), (1, -2.95))]
        L('bell', (-4.0, y, z), (-1, 0, 0), [(-0.1, 0.17), (0.0, 0.18), (0.18, 0.21), (0.40, 0.285), (0.58, 0.315), (0.585, 0.300), (0.40, 0.268), (0.18, 0.19), (0.05, 0.12), (0.05, 0.0)], 48); [L('steel', (-4.0 - v, y, z), (-1, 0, 0), [(0, r), (0, r + 0.014), (0.03, r + 0.018), (0.03, r)], 48) for v, r in ((0.16, 0.20), (0.36, 0.265))]; L('ember', (-4.052, y, z), (-1, 0, 0), [(0, 0.0), (0, 0.055), (0.004, 0.05), (0.004, 0.0)], 20); H('black', [(-2.35, s * 1.20, 0.62), (-2.45, s * 1.45, 0.72), (-2.7, s * 1.7, 0.74), (-2.9, y, 0.72)], 0.028)
        # chrome saddle tank and running board
        L('chrome', (0.15, s * 1.0, -0.12), (1, 0, 0), [(0, 0.0), (0.02, 0.14), (0.08, 0.225), (0.16, 0.25), (1.44, 0.25), (1.52, 0.225), (1.58, 0.14), (1.6, 0.0)], 44); [L('dark', (x, s * 1.0, -0.12), (1, 0, 0), [(0, 0.24), (0, 0.262), (0.07, 0.262), (0.07, 0.24)], 44) for x in (0.42, 1.40)]; [B('dark', (x + 0.035, s * 0.98, 0.06), (0.07, 0.3, 0.18)) for x in (0.42, 1.40)]
        B('steel', (2.05, s * 1.20, -0.13), (0.72, 0.24, 0.035)); [B('dark', (x, s * 1.12, -0.05), (0.05, 0.10, 0.20)) for x in (1.76, 2.34)]
        # head lamps, tail lamps, marker lamps
        L('chrome', (3.97, s * 0.86, 0.62), (1, 0, 0), [(-0.04, 0.185), (0.05, 0.185), (0.065, 0.170), (0.045, 0.150), (0.0, 0.145)], 40); L('head', (3.985, s * 0.86, 0.62), (1, 0, 0), [(0.0, 0.15), (0.03, 0.12), (0.045, 0.0)], 40); L('cab', (3.95, s * 0.86, 0.90), (0.8, 0, 0.6), [(0, 0.05), (0.03, 0.045), (0.045, 0.0)], 20)
        B('black', (-4.01, s * 1.06, 1.80), (0.05, 0.16, 0.50)); [L('tail' if i < 2 else 'cab', (-4.03, s * 1.06, 1.65 + 0.15 * i), (-1, 0, 0), [(0, 0.060), (0.02, 0.055), (0.03, 0.0)], 24) for i in range(3)]; L('cab', wall(-1.0, 2.40, s, -0.01), (0, s, 0), [(0, 0.03), (0.02, 0.027), (0.03, 0.0)], 16); L('go' if s < 0 else 'warn', wall(3.05, 1.02, s, -0.01), (0, s, 0), [(0, 0.035), (0.03, 0.03), (0.04, 0.0)], 16)
        # skid with two magnet feet
        R('dark', (-3.0, s * 0.72, -0.42), (3.1, s * 0.72, -0.42), 0.055); R('dark', (3.1, s * 0.72, -0.42), (3.5, s * 0.72, -0.26), 0.055); [R('steel', (x, s * 0.80, 0.06), (x + 0.12, s * 0.72, -0.42), 0.035) for x in (-2.6, -0.6, 2.75)]; [B('yellow', (x, s * 0.72, -0.49), (0.40, 0.24, 0.08)) for x in (-2.5, 2.5)]
        # rails of the roof rack
        [R('dark', (-3.55, s * 0.98, 2.76 + dz), (1.45, s * 0.98, 2.76 + dz), 0.022) for dz in (0, 0.16)]; [R('dark', (x, s * 0.98, 2.44), (x, s * 0.98, 2.92), 0.02) for x in np.linspace(-3.55, 1.45, 7)]
    # grille, bumpers
    B('dark', (4.0, 0, 0.62), (0.04, 1.22, 0.40)); [B('chrome', (4.02, 0, 0.47 + 0.075 * i), (0.05, 1.20, 0.030)) for i in range(5)]; [B('chrome', (4.02, s * 0.62, 0.62), (0.06, 0.035, 0.44)) for s in (-1, 1)]; [B('chrome', (4.02, 0, 0.62 + s * 0.215), (0.06, 1.27, 0.035)) for s in (-1, 1)]; B('chrome', (4.10, 0, 0.24), (0.16, 2.5, 0.20)); [B('rubber', (4.19, s * 0.55, 0.24), (0.06, 0.09, 0.24)) for s in (-1, 1)]; [B('dark', (4.0, s * 0.6, 0.24), (0.16, 0.12, 0.12)) for s in (-1, 1)]
    B('dark', (-4.10, 0, 0.12), (0.22, 2.5, 0.22)); B('steel', (-4.24, 0, 0.0), (0.12, 0.10, 0.08)); L('chrome', (-4.32, 0, 0.0), (0, 0, 1), [(0, 0.0), (0, 0.022), (0.04, 0.022), (0.05, 0.045), (0.09, 0.052), (0.13, 0.03), (0.14, 0.0)], 20)
    [R('steel', (-4.02, s * 0.06, 0.85), (-4.02, s * 0.06, 1.13), 0.016) or R('steel', (-4.05, s * 0.05, 1.86 - 0.02), (-4.05, s * 0.05, 1.86 + 0.02), 0.02) for s in (-1, 1)]; [R('chrome', (-4.03, s * 1.115, z), (-4.03, s * 1.115, z + 0.12), 0.024) for s in (-1, 1) for z in (0.35, 1.05, 2.02)]
    # wipers, five amber lamps over the cab
    [R('black', q(0.93, s * 0.55) + [0.02, 0, 0.02], q(0.55, s * 0.12) + [0.03, 0, 0.035], 0.010) for s in (-1, 1)]; [M.box(p, 'dark', (1.60, y, 2.515), (0.17, 0.10, 0.05)) and L('cab', (1.61, y, 2.53), (0.3, 0, 1), [(0, 0.045), (0.035, 0.035), (0.05, 0.0)], 18) for y in (-0.72, -0.36, 0, 0.36, 0.72)]
    # the rack's load: cross bars, ladder, pipes, tool box, hose
    [R('dark', (x, -0.98, 2.76), (x, 0.98, 2.76), 0.022) for x in np.linspace(-3.55, 1.45, 7)]; [B('steel', (-1.35, y, 2.83), (4.9, 0.035, 0.085)) for y in (-0.80, -0.42)]; [R('steel', (x, -0.80, 2.83), (x, -0.42, 2.83), 0.017) for x in np.arange(-3.6, 1.05, 0.30)]; [B('cone', (x, -0.61, 2.885), (0.05, 0.50, 0.012)) for x in (-2.7, 0.2)]
    for i, (y, z) in enumerate(((-0.17, 2.835), (-0.03, 2.835), (0.11, 2.835), (-0.10, 2.956), (0.04, 2.956))): L('pvc', (-4.35 + 0.13 * (i % 3), y, z), (1, 0, 0), [(0, 0.045), (0, 0.062), (5.3, 0.062), (5.3, 0.045)], 20)
    [R('copper', (-3.9 + 0.1 * i, 0.26 + 0.075 * i, 2.812), (0.9 - 0.2 * i, 0.26 + 0.075 * i, 2.812), 0.030) for i in range(3)]; [B('cone', (x, 0.10, 3.03), (0.05, 0.62, 0.012)) or [B('cone', (x, y, 2.90), (0.05, 0.012, 0.27)) for y in (-0.21, 0.41)] for x in (-3.1, 0.35)]
    B('cred', (-0.2, 0.70, 2.94), (1.15, 0.46, 0.34)); [B('chrome', (-0.2 + s * 0.35, 0.94, 2.98), (0.07, 0.025, 0.09)) for s in (-1, 1)]; [M.ring(p, 'yellow', (-2.2, 0.68, 2.82 + 0.052 * i), (0, 0, 1), 0.25 - 0.012 * (i % 2), 0.027, 44, 10) for i in range(4)]; B('dark', (-2.2, 0.68, 2.80), (0.62, 0.05, 0.05)); R('dark', (-2.2, 0.68, 2.78), (-2.2, 0.68, 3.08), 0.05)
    # beacons, dish, aerial with a ball, work lamps that look aft
    for s in (-1, 1): R('dark', (1.28, s * 0.78, 2.48), (1.28, s * 0.78, 2.60), 0.10); L('amber', (1.28, s * 0.78, 2.60), (0, 0, 1), [(0, 0.078), (0.10, 0.075), (0.15, 0.05), (0.17, 0.0)], 28); L('dark', (-3.72, s * 0.62, 2.90), (-1, 0, -0.35), [(0, 0.0), (0.0, 0.09), (0.10, 0.125), (0.12, 0.125), (0.12, 0.115), (0.09, 0.105)], 28); L('lamp', (-3.80, s * 0.62, 2.872), (-1, 0, -0.35), [(0, 0.105), (0.01, 0.10), (0.012, 0.0)], 28); R('dark', (-3.72, s * 0.62, 2.48), (-3.72, s * 0.62, 2.90), 0.022)
    R('dark', (0.95, 0, 2.48), (0.95, 0, 3.12), 0.04); L('white', (0.95, 0, 3.16), (0.55, 0.35, 0.75), [(0, 0.05), (0.02, 0.17), (0.07, 0.30), (0.13, 0.40), (0.14, 0.395), (0.08, 0.29), (0.035, 0.16), (0.02, 0.0)], 44); e = np.array([0.55, 0.35, 0.75]); e /= np.linalg.norm(e); R('steel', np.array([0.95, 0, 3.16]) + e * 0.02, np.array([0.95, 0, 3.16]) + e * 0.36, 0.010); R('white', np.array([0.95, 0, 3.16]) + e * 0.34, np.array([0.95, 0, 3.16]) + e * 0.40, 0.03); R('dark', (0.95, 0, 3.10), np.array([0.95, 0, 3.16]) + e * 0.03, 0.045)
    H('black', [(1.45, -0.95, 2.48), (1.40, -0.97, 3.1), (1.25, -1.0, 3.7), (1.0, -1.02, 4.15)], 0.007); L('cone', (1.0, -1.02, 4.10), (0, 0, 1), [(0, 0.0)] + [(0.07 - 0.07 * math.cos(t), 0.07 * math.sin(t)) for t in np.linspace(0.3, pi - 0.3, 9)] + [(0.14, 0.0)], 22)
    # traffic cones on a peg by the tail, a crane arm folded along the roof edge, a spare bell under a strap
    for i in range(3): z = 0.36 + 0.07 * i; L('cone', (-4.14, -0.93, z), (0, 0, 1), [(-0.13, 0.0), (-0.13, 0.13), (-0.11, 0.13), (-0.105, 0.095), (0.05, 0.062), (0.19, 0.030), (0.20, 0.0)] if i == 2 else [(-0.13, 0.0), (-0.13, 0.13), (-0.11, 0.13), (-0.105, 0.095), (0.0, 0.0)], 30)
    L('white', (-4.14, -0.93, 0.545), (0, 0, 1), [(0, 0.060), (0, 0.064), (0.06, 0.051), (0.06, 0.047)], 30)
    B('dark', (0, 0, -0.03), (6.6, 1.5, 0.14)); [B(k, c, d) for k, c, d in (('mech' if 'mech' in gse.COL else 'grey', (-1.4, 0.3, -0.16), (1.2, 0.8, 0.22)), ('grey', (-0.2, -0.35, -0.15), (0.8, 0.5, 0.2)), ('copper', (2.3, 0, -0.14), (0.7, 0.9, 0.16)))]
def build(bpy_, sc, D):
    old = {k: getattr(Part, k) for k in ('box', 'rod', 'hose', 'wheel', 'done')}; gse.sc = sc; root = bpy.data.objects.new('Contic_Van', None); sc.collection.objects.link(root); s = shell(sc, D); p = Part('Contic_Van_Fittings', bevel=0); body(p)
    for k, q, F in p.__dict__.get('bodies', []): p.add(k, q, F)
    [painted(k) for k in p.k]; mm = gse.mat; gse.mat = painted; f = M.DONE(p); gse.mat = mm; f.modifiers.clear(); f.modifiers.new('Split', 'EDGE_SPLIT').split_angle = math.radians(38); z = half(0.4)
    S = [sign(sc, D, 'Sign_Plate', [(-4.225, 0.27, 0.05), (-4.225, -0.27, 0.05), (-4.225, -0.27, 0.215), (-4.225, 0.27, 0.215)][::1], (4, 4, 764, 380)), sign(sc, D, 'Sign_StripeL', [(-4.214, 1.22, 0.04), (-4.214, 0.32, 0.04), (-4.214, 0.32, 0.20), (-4.214, 1.22, 0.20)], (0, 565, 800, 695)), sign(sc, D, 'Sign_StripeR', [(-4.214, -0.32, 0.04), (-4.214, -1.22, 0.04), (-4.214, -1.22, 0.20), (-4.214, -0.32, 0.20)], (0, 565, 800, 695))]
    for s_, box in ((1, (0, 728, 1024, 868)), (-1, (0, 872, 1024, 1010))): S.append(sign(sc, D, 'Sign_Flap', [(-4.02, s_ * 0.72 + 0.34, -0.36), (-4.02, s_ * 0.72 - 0.34, -0.36), (-4.02, s_ * 0.72 - 0.34, 0.03), (-4.02, s_ * 0.72 + 0.34, 0.03)], box))
    for sgn in (1, -1): y = sgn * 1.62; S.append(sign(sc, D, 'Sign_Mirror', [(2.6595, y + 0.095, 1.54), (2.6595, y - 0.095, 1.54), (2.6595, y - 0.095, 1.62), (2.6595, y + 0.095, 1.62)], (200, 400, 824, 512)))
    for o in [s, f] + S: o.parent = root
    for sgn in (1, -1): l = bpy.data.lights.new('Contic_Work', 'SPOT'); l.energy = 500; l.spot_size = 1.1; l.spot_blend = 0.6; l.color = (1, 0.93, 0.82); l.shadow_soft_size = 0.1; o = bpy.data.objects.new('Contic_Work', l); sc.collection.objects.link(o); o.parent = root; o.location = (-3.96, sgn * 0.62, 2.82); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((-1, 0, -0.35)).to_track_quat('-Z', 'Y')
    return root
if __name__ == '__main__':
    A = sys.argv; bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; build(bpy, sc, os.path.abspath(A[1])); bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(A[2])); print('tris', sum(len(p.vertices) - 2 for o in sc.objects if o.type == 'MESH' for p in o.data.polygons))
