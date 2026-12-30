"""Step 2: python3 build.py <export dir> <out dir> <shilo|yehoshua>   builds the detailed ship and saves <out>/<ship>.blend"""
import bpy, sys, os, math, time, json
import numpy as np
from mathutils.bvhtree import BVHTree
from mathutils import Vector, Matrix
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import shipkit as K, bridge as BR, crew as CREW
SRC, OUT, SHIP = [os.path.abspath(p) for p in sys.argv[1:3]] + [sys.argv[3]]; T0 = time.time(); say = lambda *a: print(f'[{time.time() - T0:5.0f}s]', *a, flush=True)
CFG = {'yehoshua': dict(ax=0, rows=(9, 21), widths=(14, 54), k=1.0, seed=1801, minA=110, minW=6, dens=0.8, lamps=150, tex=30),
       'shilo': dict(ax=1, rows=(9, 22), widths=(14, 50), k=1.15, seed=5000, minA=170, minW=7, dens=0.75, lamps=190, tex=38),
       'benayahu': dict(ax=0, rows=(2.2, 5), widths=(4, 12), k=0.32, seed=240, minA=11, minW=2, dens=0.7, lamps=40, tex=12),
       'yoav': dict(ax=0, rows=(5, 12), widths=(8, 30), k=0.62, seed=900, minA=45, minW=4, dens=0.75, lamps=90, tex=20),
       'gilgal': dict(ax=0, rows=(3, 7), widths=(5, 17), k=0.42, seed=340, minA=22, minW=2.5, dens=0.8, lamps=26, tex=15),
       'mitzpe': dict(ax=1, rows=(3, 7), widths=(5, 16), k=0.42, seed=60, minA=22, minW=2.5, dens=0.7, lamps=30, tex=15),
       'gate': dict(ax=0, rows=(3, 8), widths=(5, 18), k=0.4, seed=77, minA=22, minW=3, dens=0.8, lamps=24, tex=15),
       'freighter': dict(ax=0, rows=(1.4, 3.4), widths=(2.5, 8), k=0.2, seed=71, minA=5, minW=1.2, dens=0.7, lamps=14, tex=8),
       'battery': dict(ax=0, rows=(1.6, 4), widths=(3, 9), k=0.24, seed=12, minA=8, minW=1.6, dens=0.8, lamps=6, tex=9),
       'mast': dict(ax=0, rows=(1, 2), widths=(1, 3), k=0.1, seed=13, minA=9e9, minW=9, dens=0, lamps=0, tex=5), 'radarbuoy': dict(ax=0, rows=(1, 2), widths=(1, 3), k=0.1, seed=14, minA=9e9, minW=9, dens=0, lamps=0, tex=5)}
CFG.update({n_: dict(ax=0, rows=(3.5, 9), widths=(6, 24), k=0.4, seed=q_, minA=30, minW=4, dens=d_, lamps=0, tex=45, up=10.0) for n_, q_, d_ in (('orev', 31, 0.35), ('shuttle', 32, 0.8), ('tug', 33, 0.8))})
CFG['zevach'] = dict(CFG['benayahu'], seed=707); CFG['setter'] = dict(CFG['gilgal'], seed=512, lamps=30); CFG['platform'] = dict(CFG['freighter'], seed=88, rows=(1, 2.4), widths=(2, 6), k=0.14, minA=3, minW=0.9, lamps=6)
CFG['irbuoy'] = dict(CFG['radarbuoy']); CFG['salvagetug'] = dict(CFG['tug'], seed=34)
UP = 1.0
for n_ in ('gidon',): CFG[n_] = dict(ax=0, rows=(0.5, 1), widths=(1, 2), k=0.06, seed=9, minA=9e9, minW=9, dens=0, lamps=0, tex=4.5)
B2 = lambda V: np.c_[V[:, 0], -V[:, 2], V[:, 1]]   # game axes to Blender's
bpy.ops.wm.read_factory_settings(use_empty=True); scn = bpy.context.scene

# ---------- textures: the game's own seamless plate set, at 2,048 px ----------
TEXD = os.path.join(OUT, 'textures'); os.makedirs(TEXD, exist_ok=True)
import cv2
def tex_files(set_):
    a = np.fromfile(f'{SRC}/{set_}_alb.u8', 'u1').reshape(2048, 2048, 4)[::-1]; d = np.fromfile(f'{SRC}/{set_}_det.u8', 'u1').reshape(2048, 2048, 4)[::-1]
    r, h, g, c = [d[..., i].astype('f4') / 255 for i in range(4)]; alb = 0.5 + 0.5 * a[..., 0].astype('f4') / 255
    cv2.imwrite(f'{TEXD}/{set_}_shade.png', (alb * (1 - 0.22 * g) * 255).astype('u1')); hh = cv2.GaussianBlur(h, (0, 0), 0.8)
    gx = (np.roll(hh, -1, 1) - np.roll(hh, 1, 1)) * 1.6; gy = (np.roll(hh, 1, 0) - np.roll(hh, -1, 0)) * 1.6; n = np.dstack([-gx, -gy, np.ones_like(gx)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    cv2.imwrite(f'{TEXD}/{set_}_normal.png', ((n * 0.5 + 0.5) * 255).astype('u1')[..., ::-1])
    orm = np.dstack([np.ones_like(r), np.clip(r + 0.15 * g, 0, 1), np.clip(0.35 + 0.6 * c - 0.3 * g, 0, 1)]); cv2.imwrite(f'{TEXD}/{set_}_orm.png', (orm * 255).astype('u1')[..., ::-1])
for s_ in ('hull', 'plate'): tex_files(s_)
IMG = {}
def img(p, data=False):
    if p not in IMG: IMG[p] = bpy.data.images.load(p); IMG[p].colorspace_settings.name = 'Non-Color' if data else 'sRGB'
    return IMG[p]

# ---------- materials ----------
PAINT = {}
def principled(name):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; return m, nt, next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
def metal_paint(name, col, metal=0.35, rough=1.0, ao=True, tset='plate', jitter=0.05, aodist=None):
    m, nt, bs = principled(name); N, L = nt.nodes, nt.links
    def t(f, data): n = N.new('ShaderNodeTexImage'); n.image = img(f'{TEXD}/{tset}_{f}.png', data); return n
    sh, nr, orm = t('shade', False), t('normal', True), t('orm', True); geo = N.new('ShaderNodeNewGeometry')
    mr = N.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = 1 - jitter; mr.inputs['To Max'].default_value = 1 + jitter; L.new(geo.outputs['Random Per Island'], mr.inputs['Value'])
    a = N.new('ShaderNodeVectorMath'); a.operation = 'SCALE'; a.inputs[0].default_value = col; L.new(mr.outputs[0], a.inputs['Scale'])
    mul = N.new('ShaderNodeVectorMath'); mul.operation = 'MULTIPLY'; L.new(sh.outputs[0], mul.inputs[0]); L.new(a.outputs[0], mul.inputs[1])
    # long stains and soot, on a scale of tens of metres, so no two parts of the hull read the same
    tc = N.new('ShaderNodeTexCoord'); no = N.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value = 0.02; no.inputs['Detail'].default_value = 7; no.inputs['Roughness'].default_value = 0.62; L.new(tc.outputs['Object'], no.inputs['Vector'])
    st = N.new('ShaderNodeMapRange'); st.inputs['From Min'].default_value = 0.42; st.inputs['From Max'].default_value = 0.72; st.inputs['To Min'].default_value = 1.0; st.inputs['To Max'].default_value = 0.74; L.new(no.outputs[0], st.inputs['Value'])
    s2 = N.new('ShaderNodeVectorMath'); s2.operation = 'SCALE'; L.new(mul.outputs[0], s2.inputs[0]); last = st.outputs[0]
    if ao:   # dirt gathers where plates and fittings meet
        o = N.new('ShaderNodeAmbientOcclusion'); o.samples = 3; o.inputs['Distance'].default_value = aodist or (0.6 if SHIP in ('gidon', 'orev', 'shuttle', 'tug', 'salvagetug') else 2.5 if SHIP in ('freighter', 'battery', 'platform') else 5.0); p = N.new('ShaderNodeMath'); p.operation = 'POWER'; p.inputs[1].default_value = 1.1; L.new(o.outputs['AO'], p.inputs[0]); q = N.new('ShaderNodeMath'); q.operation = 'MULTIPLY'; L.new(p.outputs[0], q.inputs[0]); L.new(last, q.inputs[1]); last = q.outputs[0]
    L.new(last, s2.inputs['Scale']); L.new(s2.outputs[0], bs.inputs['Base Color'])
    sep = N.new('ShaderNodeSeparateColor'); L.new(orm.outputs[0], sep.inputs[0]); rr = N.new('ShaderNodeMath'); rr.operation = 'MULTIPLY'; rr.inputs[1].default_value = rough; L.new(sep.outputs[1], rr.inputs[0]); L.new(rr.outputs[0], bs.inputs['Roughness'])
    bs.inputs['Metallic'].default_value = metal; nm = N.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = 0.55; L.new(nr.outputs[0], nm.inputs['Color']); L.new(nm.outputs[0], bs.inputs['Normal']); return m
def plain(name, col, metal=0.0, rough=0.5, emi=None, es=1.0, alpha=None):
    m, nt, bs = principled(name); bs.inputs['Base Color'].default_value = (*col, 1); bs.inputs['Metallic'].default_value = metal; bs.inputs['Roughness'].default_value = rough
    if emi: bs.inputs['Emission Color'].default_value = (*emi, 1); bs.inputs['Emission Strength'].default_value = es
    if alpha is not None: bs.inputs['Alpha'].default_value = alpha
    return m
def picture(name, f, uv='UVMap', emi=0.0, alpha=True, rough=0.65):
    m, nt, bs = principled(name); t = nt.nodes.new('ShaderNodeTexImage'); t.image = img(f'{TEXD}/{f}'); nt.links.new(t.outputs[0], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = rough
    if alpha: nt.links.new(t.outputs[1], bs.inputs['Alpha'])
    if emi: nt.links.new(t.outputs[0], bs.inputs['Emission Color']); bs.inputs['Emission Strength'].default_value = emi
    return m
MATC = {}
def mat(key, pal):
    """pal: this ship's paints. Shared parts have one material each."""
    P = pal; own = key in ('hullA', 'hullB', 'hullC', 'dark', 'darkB', 'trim', 'under', 'worn', 'wornD', 'hangar', 'rust', 'gun', 'tek'); k = (pal['name'] if own else '', key)
    if k in MATC: return MATC[k]
    nm = (pal['name'] + '_' if own else '') + key; mul = lambda c, f: tuple(x * f for x in c)
    if key == 'hullA': m = metal_paint(nm, P['hull'])
    elif key == 'hullB': m = metal_paint(nm, P['hull2'])
    elif key == 'hullC': m = metal_paint(nm, mul(P['hull'], 0.84))
    elif key == 'trim': m = metal_paint(nm, P['trim'], 0.3)
    elif key == 'dark': m = metal_paint(nm, P['dark'], 0.55, 0.9)
    elif key == 'darkB': m = metal_paint(nm, mul(P['dark'], 1.55), 0.55, 0.9)
    elif key == 'under': m = metal_paint(nm, mul(P['dark'], 0.9), 0.5, 1.0, ao=False)
    elif key == 'worn': m = metal_paint(nm, mul(P['hull'], 1.18), 0.65, 0.8, ao=False)
    elif key == 'wornD': m = metal_paint(nm, mul(P['dark'], 2.6), 0.8, 0.75, ao=False)
    elif key == 'hangar': m = metal_paint(nm, (0.20, 0.215, 0.225), 0.25)
    elif key == 'rust': m = metal_paint(nm, (0.33, 0.215, 0.105), 0.35)
    elif key == 'gun': m = metal_paint(nm, (0.25, 0.28, 0.31), 0.4, 0.8, ao=False)
    elif key == 'tek': m = metal_paint(nm, (0.042, 0.159, 0.456), 0.35, ao=False)
    elif key == 'mech': m = metal_paint(nm, (0.17, 0.175, 0.185), 0.8, 0.8, ao=False, tset='hull')
    elif key == 'steel': m = metal_paint(nm, (0.2, 0.21, 0.23), 0.95, 0.7, ao=False, tset='hull')
    elif key == 'copper': m = metal_paint(nm, (0.39, 0.15, 0.06), 0.9, 0.75, ao=False, tset='hull')
    elif key == 'skin': m = plain(nm, (0.30, 0.18, 0.12), 0.0, 0.7)
    elif key == 'white': m = metal_paint(nm, (0.42, 0.43, 0.43), 0.05, 0.9, ao=False, tset='hull')
    elif key == 'rail': m = plain(nm, (0.55, 0.36, 0.05), 0.1, 0.6)
    elif key == 'nozzle': m = plain(nm, (0.045, 0.04, 0.037), 0.9, 0.42)
    elif key == 'black': m = plain(nm, (0.012, 0.013, 0.015), 0.4, 0.6)
    elif key == 'bore': m = plain(nm, (0.002, 0.002, 0.002), 0, 0.9)
    elif key == 'red': m = plain(nm, (0.45, 0.02, 0.012), 0.2, 0.55)
    elif key == 'ord': m = plain(nm, (0.67, 0.69, 0.7), 0.4, 0.45)
    elif key in FP: m = metal_paint(nm, FP[key], 0.4)
    elif key.startswith('col_'): m = plain(nm, tuple(float(x) for x in key[4:].split('_')), 0.2, 0.6)
    elif key == 'letter': m = plain(nm, (0.8, 0.82, 0.83), 0, 0.5)
    elif key == 'suit': m = plain(nm, (0.6, 0.62, 0.64), 0, 0.8)
    elif key == 'glassOff': m = plain(nm, (0.012, 0.016, 0.022), 0.0, 0.08)
    elif key == 'glass' and SHIP in ('tug', 'salvagetug'): m = plain(nm, (0.012, 0.02, 0.028), 0.0, 0.06, (0.55, 0.75, 0.9), 0.012)   # nothing is modelled in a tug's cab, so its window is dark glass
    elif key == 'glass': m = plain(nm, (0.03, 0.04, 0.05), 0.0, 0.05, alpha=0.35)
    elif key.startswith('litW'): i = int(key[4]); m = plain(nm, (0.02, 0.02, 0.02), 0, 0.12, (1.0, [0.62, 0.7, 0.78][i], [0.27, 0.38, 0.5][i]), [2.6, 1.5, 4.2][i])
    elif key == 'litC': m = plain(nm, (0.02, 0.02, 0.02), 0, 0.12, (0.72, 0.87, 1.0), 1.5)
    elif key == 'litHangar': m = plain(nm, (0.5, 0.5, 0.5), 0, 0.4, (0.95, 0.97, 1.0), 26)
    elif key == 'lampW': m = plain(nm, (0.5, 0.5, 0.5), 0, 0.4, (1.0, 0.9, 0.72), 30)
    elif key == 'lampR': m = plain(nm, (0.3, 0.02, 0.02), 0, 0.4, (1.0, 0.09, 0.05), 14)
    elif key.startswith('emi_'): c = [float(x) for x in key[4:].split('_')]; m = plain(nm, (0, 0, 0), 0, 0.5, tuple(c), 1.0)
    else: raise KeyError(key)
    MATC[k] = m; return m

# ---------- Blender meshes from plain arrays ----------
def make(name, V, S, L, material, parent, uvs=None, texm=30.0, angle=None):
    V = np.asarray(V, 'f4') / UP; texm = texm / UP; S = np.asarray(S, 'i4'); L = np.asarray(L, 'i4'); W = B2(V); me = bpy.data.meshes.new(name)
    me.vertices.add(len(W)); me.vertices.foreach_set('co', W.ravel().astype('f4')); me.loops.add(len(L)); me.loops.foreach_set('vertex_index', L); st = np.r_[0, np.cumsum(S)[:-1]].astype('i4'); me.polygons.add(len(S)); me.polygons.foreach_set('loop_start', st)
    me.update(calc_edges=True); uv = me.uv_layers.new(name='UVMap')
    if uvs is None:   # flat projection along each face's main axis, in metres over the tile size, so any engine can lay the same textures
        n = np.zeros(len(S) * 3, 'f4'); me.polygons.foreach_get('normal', n); ax = np.abs(n.reshape(-1, 3)).argmax(1).repeat(S); p = W[L]; uvs = np.where((ax == 0)[:, None], p[:, [1, 2]], np.where((ax == 1)[:, None], p[:, [0, 2]], p[:, [0, 1]])) / texm
    uv.data.foreach_set('uv', np.asarray(uvs, 'f4').ravel()); me.materials.append(material)
    if angle: me.polygons.foreach_set('use_smooth', np.ones(len(S), bool)); me.set_sharp_from_angle(angle=math.radians(angle))
    else: me.polygons.foreach_set('use_smooth', np.zeros(len(S), bool))
    me.validate(); o = bpy.data.objects.new(name, me); scn.collection.objects.link(o); o.parent = parent; return o
def weld(T):
    P = T.reshape(-1, 3); q, i, inv = np.unique(np.round(P * 200).astype('i8'), axis=0, return_index=True, return_inverse=True); L = inv.reshape(-1, 3); ok = (L[:, 0] != L[:, 1]) & (L[:, 1] != L[:, 2]) & (L[:, 0] != L[:, 2]); L = L[ok]; return P[i], np.full(len(L), 3), L.ravel()

PADS = {'shilo': ((1240, 1480), (-190.2, -186), (-24, 24)), 'yehoshua': ((-18, 18), (-22.9, -18), (-234, -198))}
NAMES = {'stn': 'hullC', 'stnDark': 'dark', 'capHull': 'hullA', 'capDark': 'dark', 'gunDark': 'dark', 'capTek': 'trim', 'hangar': 'hangar', 'stnRust': 'rust', 'gun': 'gun', 'tek': 'tek', 'steel': 'steel', 'coil': 'copper', 'nozzle': 'nozzle', 'black': 'black', 'bore': 'bore', 'red': 'red', 'ord': 'ord', 'suit': 'suit', 'eva': 'suit', 'glass': 'glass', 'radiator': 'emi_0.35_0.05_0.01',
         'lensB': 'emi_2_5.5_9', 'lensA': 'emi_9_4_1', 'stowLamp': 'emi_12_9.5_5.5', 'frtRed': 'red', 'frtYel': 'rust', 'frtBlu': 'tek'}
PAINTS = {'frt': 'fpA', 'frtRed': 'fpRed', 'frtYel': 'fpYel', 'frtBlu': 'fpBlu', 'orev': 'fpOrev', 'orevDark': 'fpOrevD', 'shWhite': 'fpWhite', 'shRed': 'red'}; FP = {'fpA': (0.235, 0.212, 0.175), 'fpRed': (0.27, 0.06, 0.037), 'fpYel': (0.39, 0.235, 0.042), 'fpBlu': (0.069, 0.144, 0.246), 'fpOrev': (0.105, 0.08, 0.065), 'fpOrevD': (0.061, 0.042, 0.031), 'fpWhite': (0.6, 0.6, 0.58)}
# game-ready files keep moving parts apart: PART=drum is Shilo's spinning drum, PART=body everything else; parked craft, lifts and rovers have files of their own
PART = os.environ.get('PART', '')
def part_of(name, j, r):
    if name not in ('shilo', 'gilgal', 'mitzpe'): return 'body'
    P = K.arr(j, r, 'P', 3); X = np.array(r['m']).reshape(4, 4).T
    if r.get('inst'): I = K.arr(j, r, 'I', 16, r['inst']).reshape(-1, 4, 4).transpose(0, 2, 1); P = np.vstack([P @ (X @ a)[:3, :3].T + (X @ a)[:3, 3] for a in I])
    else: P = P @ X[:3, :3].T + X[:3, 3]
    lo, hi = P.min(0), P.max(0); d = hi - lo; top = len(r['path']) < 2
    if name == 'shilo':
        if not top and d[0] > 700 and lo[0] > -520 and hi[0] < 520: return 'drum'
        if not top and lo[1] > -192 and hi[1] < -185 and max(d) < 22 and lo[0] > 1250 and hi[0] < 1470: return 'craft'
        return 'body'
    if name == 'gilgal': return 'craft' if not top else 'body'
    return 'craft' if not top and max(np.abs(lo).max(), np.abs(hi).max()) < 13 else 'body'
def build(name):
    global UP; c = CFG[name]; UP = c.get('up', 1.0); j = K.load(SRC, name); LS = [r for r in j['list'] if r['vis'] and not r['add'] and r['type'] != 'ShaderMaterial']; livs = [r for r in LS if r.get('hull') and r['hull']['liv']]; lh = livs[0]['hull'] if livs else {'paint': [0.301, 0.327, 0.356]}; liv = lh.get('liv'); LIV = liv or dict(paint2=[0.22, 0.27, 0.32], trim=[0.042, 0.159, 0.456])
    darks = [r for r in LS if r.get('hull') and r['mat'] is None and not r['hull']['liv']]; trims = [r for r in darks if r['hull']['paint'][2] > 0.3]; darks = [r for r in darks if r not in trims]
    pal = dict(name=name.capitalize(), hull=lh['paint'], hull2=LIV['paint2'], trim=LIV['trim'], dark=darks[0]['hull']['paint'] if darks else [0.069, 0.08, 0.093]); root = bpy.data.objects.new(name.capitalize(), None); scn.collection.objects.link(root)
    M = np.array(j['world']).reshape(4, 4).T; C3 = np.array([[1, 0, 0, 0], [0, 0, -1, 0], [0, 1, 0, 0], [0, 0, 0, 1.0]]); root.matrix_world = Matrix((C3 @ M @ np.linalg.inv(C3)).tolist())
    if PART: LS = [r for r in LS if part_of(name, j, r) == PART]
    acc = K.Acc(); raw = {}; plated = []; wins = []; flat = []; solids = []
    for r in LS:
        P, N, U = K.arr(j, r, 'P', 3), K.arr(j, r, 'N', 3), K.arr(j, r, 'U', 2); X = np.diag([UP, UP, UP, 1.0]) @ np.array(r['m']).reshape(4, 4).T; I = K.arr(j, r, 'I', 16, r['inst']).reshape(-1, 4, 4).transpose(0, 2, 1) if r.get('inst') else None; col = K.arr(j, r, 'C', 3, r['inst']) if r.get('C') is not None else None
        xf = lambda A: P @ A[:3, :3].T + A[:3, 3]
        if r['map']:
            if I is not None: P2 = np.vstack([xf(X @ i) for i in I]); U = np.tile(U, (len(I), 1))
            else: P2 = xf(X)
            flat.append((r, P2, U)); continue
        if r['type'] == 'MeshBasicMaterial' and I is not None and r['n'] == 6: wins.append((X, I, P, col)); continue
        if I is not None and col is not None:
            for i, cc in zip(I, col):
                q_ = xf(X @ i)
                if name == 'yehoshua' and q_[:, 1].max() < -21.8 and q_[:, 1].min() > -22.6 and np.hypot(q_[:, 0], q_[:, 2] + 216).max() < 18:   # the pad's lit markers: strips set flush in the deck, inside its rim
                    f_ = np.minimum(1, 16.6 / np.hypot(q_[:, 0], q_[:, 2] + 216)); q_ = np.c_[q_[:, 0] * f_, np.minimum(q_[:, 1], -22.15), (q_[:, 2] + 216) * f_ - 216]; cc = np.array(cc) * 0.45
                raw.setdefault('emi_%.2g_%.2g_%.2g' % tuple(np.array(cc) * 2), []).append(q_.reshape(-1, 3, 3))
            continue
        T = (np.vstack([xf(X @ i) for i in I]) if I is not None else xf(X)).reshape(-1, 3, 3); key = 'hullA' if r['mat'] == 'stn' and not livs else PAINTS.get(r['mat']) or NAMES.get(r['mat'])
        if key is None and r['type'] == 'MeshStandardMaterial' and not r.get('hull'): key = 'col_%.3g_%.3g_%.3g' % tuple(r['col'])
        if key is None: key = 'hullA' if r in livs else 'trim' if r in trims else 'dark' if r in darks else 'emi_%.3g_%.3g_%.3g' % tuple(x * (2.6 if r['col'][2] > r['col'][0] else 2) for x in r['col'])
        if np.linalg.det(X[:3, :3]) < 0: T = T[:, ::-1]
        if name == 'yehoshua' and r['type'] == 'MeshBasicMaterial' and r['n'] == 6 and r['col'][0] > 0.27 and np.ptp(T[..., 2]) > 100:
            c0, c1 = T.reshape(-1, 3).min(0), T.reshape(-1, 3).max(0); sx = np.sign(c0[0]); x = c0[0]
            for a in range(3):
                for b in range(24):
                    z0, dz, y0, dy = c0[2], (c1[2] - c0[2]) / 24, c0[1], (c1[1] - c0[1]) / 3; key2 = 'litW%d' % ((a * 7 + b * 5 + b * b) % 3); acc.add(key2, [[x, y0 + a * dy, z0 + b * dz], [x, y0 + a * dy, z0 + (b + 1) * dz], [x, y0 + (a + 1) * dy, z0 + (b + 1) * dz], [x, y0 + (a + 1) * dy, z0 + b * dz]][::1 if sx < 0 else -1], [4], [0, 1, 2, 3])
            box = lambda y0, y1, z0, z1, t: acc.add('dark', *[(np.asarray(q[0])[:, [2, 1, 0]] * [sx, 1, 1] + [x, 0, 0], q[1], q[2]) for q in [K.gbox(((z0 + z1) / 2, (y0 + y1) / 2, -0.5), (z1 - z0, y1 - y0, t))]][0])
            for b in range(25): z = c0[2] + b * (c1[2] - c0[2]) / 24; box(c0[1], c1[1], z - (0.9 if b % 4 == 0 else 0.35), z + (0.9 if b % 4 == 0 else 0.35), 2.6 if b % 4 == 0 else 1.6)
            for a in range(4): y = c0[1] + a * (c1[1] - c0[1]) / 3; box(y - 0.8, y + 0.8, c0[2], c1[2], 2.2)
            continue
        if name == 'yoav' and key.startswith('emi_') and np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1).max() > 1000:   # the game paints her bays as flat lit squares; here each is a shut blast door with a lit sill
            for sx in (-1, 1):
                q = T[np.sign(T[:, 0, 0]) == sx].reshape(-1, 3)
                if not len(q): continue
                c0, c1 = q.min(0), q.max(0); x = c0[0]; dy, dz = (c1 - c0)[1:]
                box = lambda k, y0, y1, z0, z1, t: acc.add(k, *[(np.asarray(q_[0])[:, [2, 1, 0]] * [sx, 1, 1] + [x, 0, 0], q_[1], q_[2]) for q_ in [K.gbox(((z0 + z1) / 2, (y0 + y1) / 2, 0), (z1 - z0, y1 - y0, t))]][0])
                for i in range(10): y = c0[1] + i * dy / 10; box('hullA', y + 0.25, y + dy / 10 - 0.25, c0[2], c1[2], 1.2 if i % 2 else 0.8)   # slats
                box('dark', c0[1], c1[1], c0[2], c1[2], 0.3); [box('dark', y - 0.9, y + 0.9, c0[2] - 1.8, c1[2] + 1.8, 2.6) for y in (c0[1] - 0.9, c1[1] + 0.9)]; [box('dark', c0[1], c1[1], z - 0.9, z + 0.9, 2.6) for z in (c0[2] - 0.9, c1[2] + 0.9)]
                [box('steel', c0[1], c1[1], c0[2] + dz * f - 0.35, c0[2] + dz * f + 0.35, 1.8) for f in (0.33, 0.67)]; [box('litW0', c1[1] + 0.35, c1[1] + 0.75, c0[2] + dz * (f + 0.03), c0[2] + dz * (f + 0.17), 3.0) for f in (0, 0.2, 0.4, 0.6, 0.8)]
            continue
        if name == 'orev' and r['mat'] == 'orevDark':   # the game strews 14 loose boxes at random on each start and some miss the wing: the plating stands in for them
            ys = T[..., 1] / UP; loose = (ys.min(1) > 0.245) & (ys.max(1) < 0.355) & (np.abs(T[..., 0] / UP).max(1) > 0.01); T = T[~loose]; N = N[np.repeat(~loose, 3)]
        solids.append(T)
        if name in PADS:   # people and wheels stand on the landing pads: hull plates up to a metre thick stay off them
            (x0_, x1_), (y0_, y1_), (z0_, z1_) = PADS[name]; on_ = ((T[..., 0] > x0_) & (T[..., 0] < x1_) & (T[..., 1] > y0_) & (T[..., 1] < y1_) & (T[..., 2] > z0_) & (T[..., 2] < z1_)).all(1)
            if on_.any(): raw.setdefault(key, []).append(T[on_]); T = T[~on_]; N = N[np.repeat(~on_, 3)]
        if (key in ('hullA', 'dark', 'hullC') or key in FP) and I is None and r['n'] > 60 and c['minA'] < 1e6: plated.append((key, T, (N @ np.linalg.inv(X[:3, :3])).reshape(-1, 3, 3)))
        else: raw.setdefault(key, []).append(T)
    if PART != 'drum' and name != 'gidon':   # mounts for what the game leaves floating
        import mounts
        for key, T, plate in mounts.cached(SRC, name):
            T = T * UP; solids.append(T); n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); n /= np.maximum(1e-9, np.linalg.norm(n, axis=1))[:, None]
            if plate and c['minA'] < 1e6: plated.append((key, T, np.repeat(n[:, None], 3, 1)))
            else: raw.setdefault(key, []).append(T)
    rooms = []; crew_ = []
    for r, P, U in flat:
        if name in BR.DECKS and r['type'] == 'MeshBasicMaterial' and len(P) == 6 and max(r['col']) > 1.5:
            got, rooms, crew_ = BR.bridge(name, P.mean(0), np.ptp(P[:, 0]), np.ptp(P[:, 1]))
            for k_, T in got: raw.setdefault(k_, []).append(T); k_ in ('hullA', 'dark', 'fpOrev', 'fpOrevD') and solids.append(T)
    import decks; got, dk_, park_ = decks.deck(name) if not PART else ([], [], []); crew_ = crew_ + dk_
    for k_, T in got: raw.setdefault(k_, []).append(T)
    avoid = [(X @ i)[:3, 3] for X, I, _, _ in wins for i in I] + [P.mean(0) for _, P, _ in flat if len(P) == 6]
    D = K.Detail(acc, liv, c['ax'], c['rows'], c['widths'], c['k'], c['seed'], np.array(avoid)); npl = 0
    for key, T, N in plated:
        used = np.zeros(len(T), bool); index = {T[i].tobytes(): i for i in range(len(T))}; smallround = c['minW'] * 2
        for n, G, area, sm in K.patches(T, N / np.maximum(1e-9, np.linalg.norm(N, axis=2, keepdims=True)), c['minA'], c['minW']):
            D.key = key if key in FP else None
            e = np.linalg.norm(G - np.roll(G, 1, 1), axis=2)
            if sm and e.min() < smallround: continue   # small round parts (tanks, barrels) stay smooth
            before = sum(x[3] for x in acc.d.values()); D.face(n, G, area, key != 'hullA')
            if sum(x[3] for x in acc.d.values()) > before:
                npl += 1
                for t in G: used[index[t.tobytes()]] = True
        raw.setdefault('under', []).append(T[used]); raw.setdefault(key, []).append(T[~used])
    say(name, npl, 'faces plated,', len(D.todo), 'plates,', acc.tris(), 'tris')
    # what stands on the ship so far, for rays: solids and plates
    Vb, Fb, o = [], [], 0
    A = np.vstack(solids).reshape(-1, 3); Vb.append(A); Fb += np.arange(len(A)).reshape(-1, 3).tolist(); o = len(A)
    for (k, s), (V, S, L) in acc.merged().items():
        if k.startswith('worn') or k.startswith('lit') or k == 'glassOff': continue
        Vb.append(V); st = np.r_[0, np.cumsum(S)]; L2 = (L + o).tolist(); Fb += [L2[a:b] for a, b in zip(st[:-1], st[1:])]; o += len(V)
    bvh = BVHTree.FromPolygons(np.vstack(Vb).tolist(), Fb); say('rays ready')
    def seat(C, n, up=2.0, down=26.0):
        h = bvh.ray_cast(Vector(C + n * up), Vector(-n), up + down)[0]; return C if h is None else np.array(h)
    for X, I, P, col in wins:
        w, h = np.ptp(P[:, 0]), np.ptp(P[:, 1])
        if name in BR.DECKS and h > 3 and (X @ I[0])[2, 2] < -0.9:   # the tall white slits over the bridge become a dark band of cabins, each slit split into panes a person fits behind
            Q = np.array([(X @ i)[:3, 3] for i in I]); lo_, hi_ = Q.min(0), Q.max(0); zf = min(seat(q_, np.array([0, 0, -1.0]))[2] for q_ in Q); K_ = lambda k_, xa, xb, ya, yb, oa, ob: raw.setdefault(k_, []).append(BR.hexa([[x_, y_, zf - o_] for y_ in (ya, yb) for x_, o_ in ((xa, oa), (xb, oa), (xb, ob), (xa, ob))])); rg = np.random.default_rng(12); K_('dark', lo_[0] - w * 0.75, hi_[0] + w * 0.75, lo_[1] - h / 2 - 0.5, lo_[1] + h / 2 + 0.5, -1.2, 0.7); nr_ = max(2, round(h / 2.5)); dy_ = h / nr_
            for q_ in Q:
                for r_ in range(nr_):
                    y_ = q_[1] - h / 2 + r_ * dy_; K_('mech', q_[0] - w * 0.46, q_[0] + w * 0.46, y_ + 0.12, y_ + dy_ - 0.12, 0.7, 0.82); K_('litW%d' % rg.integers(3) if rg.random() < 0.4 else 'litC' if rg.random() < 0.3 else 'glassOff', q_[0] - w * 0.38, q_[0] + w * 0.38, y_ + 0.45, y_ + dy_ - 0.45, 0.82, 0.85)
            continue
        for q, i in enumerate(I):
            A = X @ i; u, v, n = [A[:3, a] / np.linalg.norm(A[:3, a]) for a in range(3)]; cc = col[q]; warm = cc[0] > cc[2]
            if abs(n[1]) < 0.5: D.window(seat(A[:3, 3], n) + n * 0.05, n, u, v, w, h, True, 1.0 if warm else 0.0)
            else: acc.add('litHangar' if name == 'yehoshua' and n[1] < -0.9 and not warm else 'emi_%.2g_%.2g_%.2g' % tuple(cc * 3), np.array([[-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0]]) @ np.stack([u, v, n]) + A[:3, 3], [4], [0, 1, 2, 3])
    D.hardware(bvh, c['dens'], c['lamps']); say('hardware placed,', acc.tris(), 'tris')
    # ---------- into Blender ----------
    tx = c['tex']
    for key, Ts in raw.items():
        T = np.concatenate(Ts)
        if len(T): make(f'{pal["name"]}_{key}_base', *weld(T), mat(key, pal), root, texm=tx, angle=32)
    for (key, sm), (V, S, L) in acc.merged().items(): make(f'{pal["name"]}_{key}_{"round" if sm else "detail"}', V, S, L, mat(key, pal), root, texm=tx if key not in ('mech', 'copper', 'white') else 6, angle=40 if sm else None)
    for n_, (r, P, U) in enumerate(flat):
        if name in BR.DECKS and r['type'] == 'MeshBasicMaterial' and len(P) == 6 and max(r['col']) > 1.5: continue   # the bridge picture: a room stands there
        f = r['map']; src = cv2.imread(f'{SRC}/{f}', cv2.IMREAD_UNCHANGED); cv2.imwrite(f'{TEXD}/{name}_{f}', src); basic = r['type'] == 'MeshBasicMaterial'; key = ('pic', name, f, basic)
        if key not in MATC: MATC[key] = picture(f'{pal["name"]}_{f[:-4]}', f'{name}_{f}', emi=2.6 * max(r['col']) / 1.7 if basic else 0, alpha=not basic or r['tr'])
        fitted = False
        if len(P) == 6 and not basic and SHIP == 'freighter':   # a name wider than its plate slides and shrinks until every letter has steel behind it
            nn = np.cross(P[1] - P[0], P[2] - P[0]); nn /= np.linalg.norm(nn); al_ = src[..., 3] if src.shape[2] == 4 else np.full(src.shape[:2], 255, 'u1')
            if (al_ > 60).mean() < 0.45:
                yy, xx = np.where(cv2.resize(al_, (64, 12), interpolation=cv2.INTER_AREA) > 60); E0 = np.linalg.lstsq(np.c_[U, np.ones(6)], P, rcond=None)[0]; L0 = np.c_[(xx + 0.5) / 64, 1 - (yy + 0.5) / 12, np.ones(len(xx))] @ E0; eu = E0[0] / np.linalg.norm(E0[0]); cen = P.mean(0); wl = np.linalg.norm(E0[0]); best = None
                dep = lambda q: (lambda h: 1e9 if h is None else (np.array(h) - q) @ nn)(bvh.ray_cast(Vector((q + nn * 1.5).tolist()), Vector((-nn).tolist()), 4)[0]); face = np.median([dep(q) for q in L0]); on = lambda q: abs(dep(q) - face) < 0.25 and abs(dep(q + eu * 0.35) - face) < 0.25 and abs(dep(q - eu * 0.35) - face) < 0.25
                for sc_ in np.arange(1.0, 0.55, -0.05):
                    for sh in sorted(np.arange(-0.3, 0.301, 0.03), key=abs):
                        if all(on(cen + (q - cen) * sc_ + eu * sh * wl) for q in L0): best = (sc_, sh); break
                    if best: break
                say('name fitted', best)
                if best: P = cen + (P - cen) * best[0] + eu * best[1] * wl; P = P + nn * (max(dep(cen + (q - cen) * best[0] + eu * best[1] * wl) for q in L0) + 0.12); fitted = True
        if len(P) == 6 and not basic and not fitted: nn = np.cross(P[1] - P[0], P[2] - P[0]); nn /= np.linalg.norm(nn); P = P + (seat(P.mean(0), nn, 3, 14) - P.mean(0)) + nn * (0.75 * c['k'])   # names lie just clear of the plates
        if len(P) == 6 and not basic:
            a = src[..., 3].astype('f4') / 255 if src.shape[2] == 4 else np.ones(src.shape[:2], 'f4')
            if a.mean() < 0.45 and np.linalg.norm(P[1] - P[0]) > 15:   # names and signs: raised letters cut from the game's own lettering
                E_ = np.linalg.lstsq(np.c_[U, np.ones(6)], P, rcond=None)[0]; z = 6; big = cv2.GaussianBlur(cv2.resize(cv2.dilate(a, np.ones((3, 3))), None, fx=z, fy=z, interpolation=cv2.INTER_CUBIC), (0, 0), 5); hh, ww = big.shape; cs, hi = cv2.findContours((big > 0.42).astype('u1'), cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE); LV, LF = [], []; n0 = 0; from mathutils.geometry import tessellate_polygon
                pt = lambda c: [cv2.approxPolyDP(c, 1.6, True)[:, 0].astype(float)][0]; th = 0.5 * c['k']
                for i_, c_ in enumerate(cs):
                    if hi[0][i_][3] >= 0 or cv2.contourArea(c_) < 250: continue
                    rings = [pt(c_)]; q_ = hi[0][i_][2]
                    while q_ >= 0:
                        if cv2.contourArea(cs[q_]) > 120: rings.append(pt(cs[q_]))
                        q_ = hi[0][q_][0]
                    rings = [r_ for r_ in rings if len(r_) > 2]; R3 = [np.c_[r_[:, 0] / ww, 1 - r_[:, 1] / hh, np.ones(len(r_))] @ E_ for r_ in rings]; fl = np.vstack(R3); m_ = len(fl); LV.append(np.vstack([fl, fl - nn * th])); tr = tessellate_polygon([[Vector((*p_, 0)) for p_ in r_] for r_ in rings]); fc = []
                    for t_ in tr: t_ = list(t_); g_ = np.cross(fl[t_[1]] - fl[t_[0]], fl[t_[2]] - fl[t_[0]]) @ nn; fc.append(t_ if g_ > 0 else t_[::-1])
                    o_ = 0
                    for r_ in rings:
                        for v_ in range(len(r_)): a_, b_ = o_ + v_, o_ + (v_ + 1) % len(r_); fc.append([a_, b_, b_ + m_, a_ + m_])
                        o_ += len(r_)
                    LF += [[v_ + n0 for v_ in f_] for f_ in fc]; n0 += 2 * m_
                if LV: make(f'{pal["name"]}_letters_{n_}', np.vstack(LV), [len(f_) for f_ in LF], [v_ for f_ in LF for v_ in f_], mat('letter', pal), root); continue
        make(f'{pal["name"]}_{f[:-4]}_{n_}', P, np.full(len(P) // 3, 3), np.arange(len(P)), MATC[key], root, uvs=U)
    # lamps: a small lit dome for each of the game's glows; work lamps also throw light
    la = K.Acc(); npt = 0; moved = []
    def light(kind, loc, energy, col, rad, d=None, **kw):
        l = bpy.data.lights.new(f'{pal["name"]}_{kind.lower()}', kind); l.energy = energy; l.color = col
        for a, b in kw.items(): setattr(l, a, b)
        if kind != 'AREA': l.shadow_soft_size = rad
        ob = bpy.data.objects.new(l.name, l); scn.collection.objects.link(ob); ob.parent = root; ob.location = B2(np.array([loc]))[0] / UP
        if d is not None: ob.rotation_mode = 'QUATERNION'; ob.rotation_quaternion = Vector(B2(np.array([d]))[0]).to_track_quat('-Z', 'Y')
        return ob
    if crew_ and os.path.exists(CREW.HERE): [CREW.put(bpy, bpy.context.scene.collection, n_, a_, p_, h_, s_, k_, parent=root) for n_, a_, p_, h_, s_, k_ in crew_]
    if park_ and os.path.exists(f'{os.path.dirname(OUT)}/out2/gidon.blend'):   # a detailed Gidon on the pad, on three jacks
        with bpy.data.libraries.load(f'{os.path.dirname(OUT)}/out2/gidon.blend') as (a_, b_): b_.objects = [n for n in a_.objects if n.startswith('Gidon')]
        src = [o for o in b_.objects if o.type == 'MESH']; VG = np.concatenate([np.array([v.co for v in o.data.vertices]) for o in src])
        for i_, (x_, f_, z_, t_) in enumerate(park_):
            e_ = bpy.data.objects.new(f'Crew_Gidon_{i_}', None); scn.collection.objects.link(e_); e_.parent = root; low = f_ + 2.6; e_.location = (x_, -z_, low); e_.rotation_euler = (0, 0, t_)
            for o in src: c_ = bpy.data.objects.new('Crew_' + o.name, o.data); scn.collection.objects.link(c_); c_.parent = e_
            for jx, jy in ((0, 3.6), (-1.5, -2.6), (1.5, -2.6)):
                near = VG[np.hypot(VG[:, 0] - jx, VG[:, 1] - jy) < 0.7]; h_ = (near[:, 2].min() if len(near) else -0.9) + 2.6; 
                for w_, a0, a1, m_ in ((0.10, 0.0, h_ + 0.02, 'steel'), (0.45, 0.0, 0.10, 'dark'), (0.22, h_ - 0.10, h_ + 0.02, 'dark')): me = bpy.data.meshes.new('Jack'); me.from_pydata([(jx + a * w_, jy + b * w_, z - 2.6) for z in (a0, a1) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [], [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]); me.materials.append(mat(m_, pal)); c_ = bpy.data.objects.new('Crew_Jack', me); scn.collection.objects.link(c_); c_.parent = e_
    for p_, w_, d_ in rooms: light('AREA', p_, 42 * w_ * d_, (1.0, 0.45, 0.3) if name == 'zevach' else (1.0, 0.9, 0.76), 0, (0, -1, 0.15), shape='RECTANGLE', size=w_, size_y=d_)
    for p_, w_, d_ in rooms: light('AREA', (p_[0], p_[1] - 2.0, p_[2]), 7 * w_ * d_, (1.0, 0.45, 0.3) if name == 'zevach' else (0.8, 0.88, 1.0), 0, (0, 1, 0), shape='RECTANGLE', size=w_, size_y=d_)   # light thrown back up from the floor and desks, so the ceiling shows
    for x, y, z, sz, r_, g_, b_, op in j['lamps']:
        if rooms and abs(x) < 1 and abs(y - rooms[0][0][1]) < 14 and abs(z - rooms[0][0][2]) < 20 and sz > 10: continue   # the old picture's halo
        if op < 0.04 or sz > 100: continue
        if name in ('gidon', 'orev', 'shuttle', 'tug', 'salvagetug', 'freighter', 'platform') and z * UP > A[:, 2].max() - 0.2 * UP: continue   # engine glows hang behind the nozzles in the game; an engine makes its own
        if PART == 'drum' or (PART and name == 'shilo' and abs(z) > 520): continue   # the drum's own windows light it; approach lights hang free in space
        p = np.array([x, y, z]) * UP; rad = sz * 0.03 * UP if name in ('gidon', 'orev', 'shuttle', 'tug', 'salvagetug', 'radarbuoy', 'irbuoy') else min(1.5, max(0.25, sz * 0.032)) * (0.8 if name != 'benayahu' else 0.4); e = 16 * min(1, op); V, S, L = K.gdome((0, 0, 0), rad, 10, 4); f = (V, S, L); V2 = V * [1, 1, -1]
        engine = b_ > 2 * r_ and b_ > 1.5 * g_ and z * UP > A[:, 2].max() - 0.06 * np.ptp(A[:, 2]) and name in ('yehoshua', 'yoav', 'benayahu', 'zevach')
        if not (name == 'shilo' and abs(z) > 520) and name != 'mitzpe' and not engine:   # a lamp must sit on something: the game leaves many hanging beside the hull
            hit, _, _, gap = bvh.find_nearest(Vector(p.tolist()))
            if hit is not None and gap > 0.9 * rad and not (name == 'shilo' and gap > 30):   # Shilo's approach path is marked by free lights
                moved.append(gap); p = np.array(hit)
        key = 'emi_%.2g_%.2g_%.2g' % (r_ * e + 0.2, g_ * e + 0.2, b_ * e + 0.2); la.add(key, V + p, S, L); la.add(key, V2[:, [1, 0, 2]] + p, S, L)
        if 40 <= sz <= 95 and r_ > b_ and g_ > 0.5: light('POINT', p, 60000 * (sz / 70) ** 2, (1.0, 0.86, 0.66), 1.5); npt += 1
    if moved: say(len(moved), 'lamps moved onto the hull, the furthest by %.1f m' % max(moved))
    for (key, sm), (V, S, L) in la.merged().items(): make(f'{pal["name"]}_lamp_{key}', V, S, L, mat(key, pal), root)
    for o_, d_ in D.lamps: light('SPOT', o_, 26000 * c['k'] ** 2, (1.0, 0.88, 0.7), 0.4 * c['k'], d_, spot_size=2.0, spot_blend=0.7); npt += 1
    if name == 'yehoshua':   # the three hangar decks are lit from their ceilings
        H, LL, XI = 216, 1800, 57.6; zo = lambda u: -(u - 0.5) * LL
        for f_, c_ in ((-77.76, -29.16), (-22.68, 22.68), (29.16, 77.76)):
            for u_ in (0.26, 0.35, 0.44, 0.53, 0.62): light('AREA', (0, c_ - 9, zo(u_)), 160000, (0.9, 0.95, 1.0), 0, (0, -1, 0), shape='RECTANGLE', size=80, size_y=110); npt += 1
    if name == 'shilo':   # the fighter bay is lit from its roof
        for x_ in (-88, -44, 0, 44, 88): light('AREA', (1360 + x_, -100, 20), 60000, (1.0, 0.94, 0.84), 0, (0, -1, 0), shape='RECTANGLE', size=10, size_y=150); npt += 1
    say(name, 'done:', npt, 'lights'); return root
roots = [build(SHIP)] if SHIP != 'shilo' else [build('shilo')] + ([build('benayahu')] if not PART else [])
tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in scn.objects if o.type == 'MESH'); say('triangles', tris, 'objects', len(scn.objects))
json.dump({'triangles': tris}, open(f'{OUT}/{SHIP}.stats.json', 'w'))
if PART:
    import export_model; export_model.write(roots[0], sys.argv[4])
else: bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/{SHIP}.blend', compress=True); say('saved')
