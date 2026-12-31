"""python3 cic.py <big|small> <out.png> [eye tgt fov] [WxH spp]   the one-story command center as a concept: window watch in front, a situation table the crew stand around, plot stations down the sides, status boards behind.
Room frame, metres: x across, y up, z toward the windows. big: battleship, 26 x 20 m, 6.4 m table, 27 people. small: frigate, 11 x 9 m, 2.6 m table, 9 people."""
import sys, os, math, numpy as np
T = '/home/user/space-quest/tools/blender'; kind, out = sys.argv[1:3]; args = sys.argv[3:]; sys.path[:0] = [T, T + '/concepts']
KIT = '/work/kit3'; os.environ['CREW'] = KIT + '/full'; sys.argv = ['x', KIT + '/full', KIT + '/light', KIT + '/motion2.npz', '/tmp']
import bodyset as BS
from smooth import *; import bpy, smooth_view as W; from mathutils import Vector
PLANET = os.environ.get('PLANET', '/work/bridge/Shofar/SourceAssets/Planet/New/T_Planet_New_BaseColor.png')
big = kind == 'big'; X, Z, HT = (13, 10, 4.2) if big else (5.5, 4.5, 2.9); ta, tb = (3.2, 1.7) if big else (1.3, .8); tz = 0 if big else -.3
eye, tgt = [[float(v) for v in s.split(',')] for s in (args[0:2] or (('-6.3,2.75,-8.6', '.7,1.15,1.2') if big else ('-3.3,2.1,-4.1', '.3,1.05,.6')))]; fov = float(args[2]) if len(args) > 2 else 66; wh = [int(v) for v in args[3].split('x')] if len(args) > 3 else (1600, 900); spp = int(args[4]) if len(args) > 4 else 32
W.reset(); R = np.random.default_rng(5)
WALL = W.flat('wall', (.30, .33, .38), .5, .1); FLOOR = W.flat('floor', (.075, .085, .10), .42, .1, 0, .15); CEIL = W.flat('ceil', (.10, .115, .14), .6); TRIM = W.flat('trim', (.62, .65, .70), .35, .2, 0, .4); DARK = W.flat('dk', (.025, .03, .038), .35, .3); SCR = W.flat('scr', (.004, .018, .034), .12, 0, 1.0, 1)
CY = W.flat('cy', (.10, .55, 1), .5, 0, 5); AM = W.flat('am', (1, .45, .08), .5, 0, 6); GR = W.flat('gr', (.10, 1, .45), .5, 0, 4); RD = W.flat('rd', (1, .08, .04), .5, 0, 7); CL = W.flat('cl', (.55, .78, 1), .5, 0, 7); SOFT = W.flat('soft', (.08, .32, .75), .5, 0, 2.4)
GL = bpy.data.materials.new('pane'); GL.use_nodes = True; nt = GL.node_tree; nt.nodes.clear(); o_ = nt.nodes.new('ShaderNodeOutputMaterial'); mx = nt.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value = .018; t_ = nt.nodes.new('ShaderNodeBsdfTransparent'); t_.inputs[0].default_value = (.86, .92, .97, 1); gl = nt.nodes.new('ShaderNodeBsdfGlossy'); gl.inputs['Roughness'].default_value = .02; nt.links.new(t_.outputs[0], mx.inputs[1]); nt.links.new(gl.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], o_.inputs[0])
def rbox(c, s, m, r=.05, yaw=0, pitch=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=W.g(c)); o = bpy.context.object; o.scale = (s[0], s[2], s[1]); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); o.rotation_euler = (pitch, 0, yaw)
    if r: b = o.modifiers.new('b', 'BEVEL'); b.width = min(r, min(s) * .49); b.segments = 3
    o.data.materials.append(m); [setattr(p, 'use_smooth', True) for p in o.data.polygons] if r else None; return o
def strip(poly, w, m, y=None):   # a glowing line: list of points
    c = bpy.data.curves.new('l', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = w; s = c.splines.new('POLY'); s.points.add(len(poly) - 1); [setattr(q, 'co', (*W.g(p), 1)) for q, p in zip(s.points, poly)]; o = bpy.data.objects.new('l', c); bpy.context.scene.collection.objects.link(o); c.materials.append(m)
def se(t, a, b, n=2.6): c, s = math.cos(t), math.sin(t); return math.copysign(abs(c) ** (2 / n), c) * a, math.copysign(abs(s) ** (2 / n), s) * b
def oval(y0, y1, a, b, m, z=0, a2=None, b2=None, n=2.6): W.put('oval', mesh(lambda P: sweep(P, 1, [y0, (y0 + y1) / 2, y1], 0, z, [a, ((a2 or a) + a) / 2, a2 or a], [b, ((b2 or b) + b) / 2, b2 or b], n), (-max(a, a2 or 0) - .1, y0 - .05, z - max(b, b2 or 0) - .1), (max(a, a2 or 0) + .1, y1 + .05, z + max(b, b2 or 0) + .1), .035 if big else .02), m)
# shell of the room: rounded in plan, windows in front
n = 2 if False else 5
def wallpt(t, g=0): x, z = se(t, X + g, Z + g, 5); return x, z
rbox((0, -.06, 0), (2 * X + 2, .12, 2 * Z + 2), FLOOR, 0); rbox((0, HT + .06, 0), (2 * X + 2, .12, 2 * Z + 2), CEIL, 0)
N = 72; ts = [math.pi / 2 + 2 * math.pi * i / N for i in range(N)]
for i in range(N):
    a, b = wallpt(ts[i]), wallpt(ts[(i + 1) % N]); m = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); L = math.dist(a, b) + .02; yaw = -math.atan2(b[1] - a[1], b[0] - a[0]); win = m[1] > Z * .42
    if not win: rbox((m[0], HT / 2, m[1]), (L, HT, .1), WALL, 0, yaw); continue
    rbox((m[0], .4, m[1]), (L, .8, .16), TRIM, 0, yaw); rbox((m[0], HT - .22, m[1]), (L, .44, .16), TRIM, 0, yaw); rbox((m[0], HT / 2, m[1]), (L, HT, .02), GL, 0, yaw)
    if i % (3 if big else 4) == 0: rbox((a[0], HT / 2, a[1]), (.12, HT, .2), TRIM, .03, yaw)
for g_, y, w in ((-.5, HT - .05, .035), (-.12, .1, .012)): strip([(wallpt(t, g_)[0], y, wallpt(t, g_)[1]) for t in [*ts, ts[0]]], w, CL if y > 1 else SOFT)
for f in (1.55, 2.05): strip([(se(t, ta * f, tb * f)[0], HT - .04, tz + se(t, ta * f, tb * f)[1]) for t in np.linspace(0, 2 * math.pi, 90)], .03, CL if f < 2 else SOFT)
oval(HT - .32, HT - .02, ta * 1.25, tb * 1.25, DARK, tz, ta * 1.45, tb * 1.45)   # projector housing over the table
# the situation table
oval(0, .16, ta * .98, tb * .98, DARK, tz); oval(.14, .84, ta * .55, tb * .55, DARK, tz, ta * .9, tb * .9); oval(.82, .96, ta * 1.0, tb * 1.0, TRIM, tz, ta * 1.03, tb * 1.05); oval(.93, .975, ta * .93, tb * .9, SCR, tz)
strip([(se(t, ta * .96, tb * .945)[0], .975, tz + se(t, ta * .96, tb * .945)[1]) for t in np.linspace(0, 2 * math.pi, 120)], .012, CY); strip([(se(t, ta * .965, tb * .965)[0], .17, tz + se(t, ta * .965, tb * .965)[1]) for t in np.linspace(0, 2 * math.pi, 120)], .014, SOFT)
k = tb * .86
for r in (.25, .5, .75, 1): strip([(r * k * math.cos(t), .985, tz + r * k * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 64)], .006, CY)
for t in np.arange(12) * math.pi / 6: strip([(.25 * k * math.cos(t), .985, tz + .25 * k * math.sin(t)), (k * math.cos(t), .985, tz + k * math.sin(t))], .003, SOFT)
for s in (-1, 1):
    for j in range(7): x = s * ta * (.62 + .03 * (j % 2)); z = tz + tb * (-.55 + .18 * j); strip([(x, .985, z), (x + s * ta * .22 * R.uniform(.4, 1), .985, z)], .010, [CY, GR, AM][j % 3])
# what stands over the table: friendly ships in blue, raiders in amber and red, each on a stalk to its place on the plot
def dart(p, yaw, s, m):
    bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=s * .5, radius2=0, depth=s * 1.7, location=W.g(p), rotation=(math.pi / 2, 0, yaw)); o = bpy.context.object; o.scale = (1, .35, 1); o.data.materials.append(m)
for j in range(17 if big else 8):
    r, t = k * math.sqrt(R.uniform(.03, .95)), R.uniform(0, 2 * math.pi); x, z, h = r * math.cos(t) * (1.35 if big else 1.1), tz + r * math.sin(t), R.uniform(.12, .62) * (1 if big else .6); m = CY if j % 3 else (AM if j % 2 else RD); strip([(x, .985, z), (x, .985 + h, z)], .003, m); dart((x, .985 + h, z), R.uniform(0, 6), .10 if big else .06, m); strip([(x + .05 * math.cos(q), .986, z + .05 * math.sin(q)) for q in np.linspace(0, 6.3, 20)], .003, m)
strip([(-.9 * k * math.cos(q * .5 + .4), .99 + .55 * math.sin(q) * (1 if big else .6), tz + .7 * k * math.sin(q * .9 - 1.2)) for q in np.linspace(0, 3.1, 40)], .005, AM)
# plot screens
def screen(c, w, h, yaw, seed, kind_):   # c middle; yaw turns it round y; faces its local -z
    q = np.random.default_rng(seed); ca, sa = math.cos(yaw), math.sin(yaw); at = lambda u, v, o=.03: (c[0] + u * ca - o * sa, c[1] + v, c[2] - u * sa - o * ca)
    rbox(c, (w + .08, h + .08, .06), DARK, .02, yaw); rbox(at(0, 0, .03), (w, h, .006), SCR, 0, yaw); m = [CY, CY, GR, AM][q.integers(4)]; th = .004 + .0025 * h
    strip([at(-w * .46, h * .42, .038), at(-w * .1, h * .42, .038)], th * 1.6, m)
    if kind_ == 'radar':
        for r in (.14, .27, .4): strip([at(h * r * math.cos(t), h * r * math.sin(t) - h * .03, .038) for t in np.linspace(0, 6.284, 50)], th * .7, m)
        for _ in range(8): u, v = q.uniform(-.36, .36, 2) * h; rbox(at(u, v, .04), (.03 * h, .03 * h, .004), AM if q.random() < .4 else GR, 0, yaw)
        if w > h * 1.3: [strip([at(s * w * .46, v * h, .038), at(s * (w * .46 - w * .12 * q.uniform(.3, 1)), v * h, .038)], th, CY) for s in (-1, 1) for v in np.linspace(-.38, .3, 7)]
    elif kind_ == 'list': [strip([at(-w * .45, v * h, .038), at(-w * .45 + w * q.uniform(.2, .5), v * h, .038)], th, m) or strip([at(w * .12, v * h, .038), at(w * .12 + w * q.uniform(.08, .32), v * h, .038)], th, [CY, GR, AM][q.integers(3)]) for v in np.linspace(-.42, .3, 9)]
    else:
        for j in range(12): u = -w * .44 + w * .08 * j; hh = h * q.uniform(.08, .66); rbox(at(u, -h * .42 + hh / 2, .038), (w * .045, hh, .004), m, 0, yaw)
def desk(x, z, yaw, seed, w=1.5):   # rounded desk; its user sits on the local -z side
    ca, sa = math.cos(yaw), math.sin(yaw); at = lambda u, y, o: (x + u * ca + o * sa, y, z - u * sa + o * ca)
    rbox(at(0, .36, .12), (w * .9, .7, .34), DARK, .12, yaw); rbox(at(0, .745, 0), (w, .07, .78), TRIM, .034, yaw); strip([at(-w * .45, .70, -.37), at(w * .45, .70, -.37)], .008, SOFT)
    for s, kk in ((-.25, 'radar'), (.25, 'list')): screen(at(s * w, 1.12, .24), w * .46, .42, yaw, seed + int(s * 8), kk)
    for j in range(4): strip([at(-w * .4 + j * w * .22, .785, -.18), at(-w * .4 + j * w * .22 + w * .14, .785, -.18)], .008, [CY, CY, GR, AM][(seed + j) % 4])
def chair(x, z, yaw):
    ca, sa = math.cos(yaw), math.sin(yaw); at = lambda u, y, o: (x + u * ca + o * sa, y, z - u * sa + o * ca); rbox(at(0, .2, 0), (.09, .4, .09), DARK, .03, yaw); rbox(at(0, .04, 0), (.5, .05, .5), DARK, .02, yaw); rbox(at(0, .42, 0), (.5, .09, .48), DARK, .04, yaw); rbox(at(0, .82, -.27), (.46, .6, .08), DARK, .04, yaw)
# people
mats = {}
def bmat(b, h):
    if (b, h) not in mats:
        m = bpy.data.materials.new(f'{b}{h}'); m.use_nodes = True; bs = m.node_tree.nodes['Principled BSDF']; im = m.node_tree.nodes.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(f'/work/sc/Bay/T_Crew_{b}{"_Hair" if h else ""}_BC.png'); m.node_tree.links.new(im.outputs[0], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = .75
        if h: m.node_tree.links.new(im.outputs[1], bs.inputs['Alpha'])
        mats[b, h] = m
    return mats[b, h]
def man(body, rest, x, z, fx, fz, start=0, y=0):   # stands at x, z and faces along fx, fz
    b, _, held = body.partition('_'); rows = BS.clip(rest)[0]; V, F_, U, M, w, _ = BS.body('DeckE' if b == 'RatingE' else b, held, 1); P = BS.bend(V, w, rows[int(start * 15) % len(rows)]); a = math.atan2(fz, fx); px, py = P[:, 0], -P[:, 1]
    G = np.c_[px * math.cos(a) - py * math.sin(a) + x, P[:, 2] + y, px * math.sin(a) + py * math.cos(a) + z]
    for h in (0, 1):
        sel = np.asarray(M) == h; f = np.asarray(F_)[sel]
        if not len(f): continue
        W_ = G[f].reshape(-1, 3); W_ = np.c_[W_[:, 0], -W_[:, 2], W_[:, 1]]; me = bpy.data.meshes.new('p'); me.from_pydata(W_.tolist(), [], np.arange(len(W_)).reshape(-1, 3).tolist()); uv = me.uv_layers.new(); uv.data.foreach_set('uv', (np.asarray(U)[sel].reshape(-1, 2) * [1, -1] + [0, 1]).astype('f4').ravel()); me.materials.append(bmat(b, h)); o = bpy.data.objects.new('p', me); bpy.context.scene.collection.objects.link(o)
        w_ = o.modifiers.new('w', 'WELD'); w_.merge_threshold = 1e-4; [setattr(p, 'use_smooth', True) for p in me.polygons]
if big:
    round_ = [(.02, 'Captain', 'Behind'), (.14, 'Exec', 'Point'), (.27, 'OfficerB_Tablet', 'Tablet'), (.37, 'RatingC', 'Listen'), (.50, 'OfficerC', 'Talk'), (.61, 'OfficerA', 'Point'), (.71, 'RatingE', 'Hips'), (.80, 'OfficerC', 'Listen'), (.90, 'RatingA', 'Controls')]
else: round_ = [(.02, 'Captain', 'Point'), (.22, 'Exec', 'Listen'), (.48, 'OfficerB_Tablet', 'Tablet'), (.72, 'RatingC', 'Controls')]
for q, b, p in round_:
    t = 2 * math.pi * q + math.pi / 2; x, z = se(t, ta * 1.05 + .42, tb * 1.05 + .42, 2.3); man(b, p, x, z + tz, -x, -z, q * 9)
if big:
    for i, x in enumerate((-8.2, -5.0, -1.7, 1.7, 5.0, 8.2)): yaw = -x * .035; desk(x, 7.4 - abs(x) * .10, yaw, 10 + i, 1.9); chair(x, 6.6 - abs(x) * .10, yaw); man(['RatingB', 'RatingD', 'RatingA', 'RatingC', 'RatingE', 'RatingB'][i], ['SitDesk', 'SitDeskB', 'SitPoint'][i % 3], x, 6.68 - abs(x) * .10, math.sin(yaw), math.cos(yaw), i)
    for s in (-1, 1):
        for i, z in enumerate((-4.6, -1.9, .8, 3.5)): yaw = s * math.pi / 2; desk(s * 10.6, z, yaw, 30 + i + 5 * s, 1.8); chair(s * 9.8, z, yaw); (i, s) in ((1, -1),) or man(['RatingA', 'RatingD', 'RatingE', 'RatingB'][(i + s) % 4], ['SitDeskB', 'SitDesk', 'SitBack', 'SitDesk'][i], s * 9.88, z, s, 0, i + 1); screen((s * 12.72, 2.65, z), 2.2, 1.15, yaw, 50 + i + 7 * s, ['radar', 'list', 'bars', 'radar'][i])
    for i, x in enumerate((-6.6, -2.4, 2.4, 6.6)): screen((x, 2.35, -9.8), 3.6, 1.7, math.pi, 70 + i, ['radar', 'bars', 'radar', 'list'][i])
    man('OfficerA_Tablet', 'Tablet', 7.6, -3.0, .9, .3, 2); man('OfficerC', 'Point', -8.7, 1.9, -1, -.4, 3); man('RatingC', 'Stand', 3.6, 5.2, -.4, 1, 1); man('OfficerB', 'Hips', -3.4, 5.1, .2, 1, 4)
else:
    for i, x in enumerate((-1.9, 0, 1.9)): yaw = -x * .05; desk(x, 3.2, yaw, 10 + i, 1.5); chair(x, 2.42, yaw); man(['RatingB', 'RatingD', 'RatingE'][i], ['SitDesk', 'SitDeskB', 'SitPoint'][i], x, 2.5, math.sin(yaw), 1, i)
    for s in (-1, 1): yaw = s * math.pi / 2; desk(s * 4.6, -.4, yaw, 30 + s, 1.6); chair(s * 3.8, -.4, yaw); man(['RatingA', 'RatingC'][s > 0], 'SitDesk', s * 3.88, -.4, s, 0, 2); screen((s * 5.3, 2.1, -.4), 1.8, .8, yaw, 50 + s, 'radar')
# light: dim blue room, warmer pools on the people
for x, z, e, c in ([(-6, 0, 260, (.62, .8, 1)), (6, 0, 260, (.62, .8, 1)), (0, 0, 330, (1, .93, .84)), (0, -6, 260, (.7, .85, 1)), (0, 6.4, 170, (.7, .85, 1))] if big else [(0, -.3, 95, (1, .93, .84)), (0, 2.5, 45, (.7, .85, 1)), (-3.6, -1, 45, (.7, .85, 1)), (3.6, -1, 45, (.7, .85, 1))]):
    l = bpy.data.lights.new('a', 'AREA'); l.energy = e; l.color = c; l.size = 3.4 if big else 1.8; o = bpy.data.objects.new('a', l); o.location = (x, -z, HT - .4); bpy.context.scene.collection.objects.link(o)
# outside: the planet
bpy.ops.mesh.primitive_uv_sphere_add(radius=900, segments=96, ring_count=48, location=W.g((260 if big else 120, -520, 1500))); pl = bpy.context.object; [setattr(p, 'use_smooth', True) for p in pl.data.polygons]; pl.rotation_euler = (.5, .3, 2.2)
pm = bpy.data.materials.new('planet'); pm.use_nodes = True; K_ = W.Nd(pm); b_ = pm.node_tree.nodes['Principled BSDF']; b_.inputs['Base Color'].default_value = (0, 0, 0, 1); b_.inputs['Roughness'].default_value = 1; b_.inputs['Specular IOR Level'].default_value = 0; im_ = pm.node_tree.nodes.new('ShaderNodeTexImage'); im_.image = bpy.data.images.load(PLANET); pm.node_tree.links.new(im_.outputs[0], b_.inputs['Emission Color'])
ge = pm.node_tree.nodes.new('ShaderNodeNewGeometry'); vd = pm.node_tree.nodes.new('ShaderNodeVectorMath'); vd.operation = 'DOT_PRODUCT'; pm.node_tree.links.new(ge.outputs['Normal'], vd.inputs[0]); vd.inputs[1].default_value = Vector(W.g((-.75, .62, -.25))); pm.node_tree.links.new(K_.m('MULTIPLY', K_.m('MAXIMUM', vd.outputs['Value'], 0.0), 1.5), b_.inputs['Emission Strength']); pl.data.materials.append(pm)
W.shoot(out, eye, tgt, fov, wh, spp, sun=(-.5, .5, -.7), energy=.0, fill=.6, bounces=4)
