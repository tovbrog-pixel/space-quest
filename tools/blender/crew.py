"""Posed crew for the renders: loads what crewmake.py wrote, bends each person into a moment of the project's motion capture, and puts hands where the job needs them.
person(bpy, name, act, seed) returns a mesh: x forward, y left, z up, feet at 0. put(bpy, coll, name, act, place, heading, seed) adds one to a scene."""
import json, math, os
import numpy as np
HERE = os.environ.get('CREW', '/home/user/work/crew'); _C = {}
NAMES = ['Captain', 'Exec', 'OfficerA', 'OfficerB', 'OfficerC', 'RatingA', 'RatingB', 'RatingC', 'RatingD', 'RatingE', 'DeckA', 'DeckB']; WATCH = ['RatingA', 'RatingB', 'RatingC', 'RatingD', 'RatingE', 'OfficerB', 'OfficerC']
B17 = ['Pelvis', 'Spine', 'Chest', 'Neck', 'Head', 'UpperL', 'ForeL', 'HandL', 'UpperR', 'ForeR', 'HandR', 'ThighL', 'CalfL', 'FootL', 'ThighR', 'CalfR', 'FootR']
# act: clip, then what the hands do. desk: both hands on a console of that height and reach; point; tablet; behind; hips; ear
ACT = {'sit': ('SitA', 'desk'), 'sit2': ('SitB', 'desk'), 'sitback': ('SitC', None), 'sitpoint': ('SitA', 'point'), 'stand': ('StandA', None), 'lean': ('StandC', 'desk'), 'desk': ('StandB', 'desk'), 'talk': ('TalkA', None), 'talk2': ('TalkC', None), 'listen': ('Listen', None),
       'point': ('StandE', 'point'), 'tablet': ('StandD', 'tablet'), 'walk': ('WalkA', None), 'walk2': ('WalkC', None), 'walktablet': ('WalkD', 'tablet'), 'behind': ('StandB', 'behind'), 'hips': ('StandA', 'hips'), 'ear': ('StandC', 'ear'), 'coffee': ('Coffee', None), 'run': ('Run', None), 'walkpush': ('WalkA', 'desk'), 'signal': ('StandE', 'signal')}
def load():
    if 'rows' not in _C:
        z = np.load(f'{HERE}/clips.npz'); _C['rows'] = z['rows'].reshape(-1, 71); _C['table'] = json.loads(str(z['table'])); _C['sk'] = json.load(open(f'{HERE}/skeleton.json')); _C['mats'] = json.load(open(f'{HERE}/materials.json')); _C['who'] = {}
def who(n):
    load()
    if n not in _C['who']: z = np.load(f'{HERE}/{n}.npz'); _C['who'][n] = {k: z[k] for k in z.files}
    return _C['who'][n]
def shoes(W):   # the shoes follow the foot alone: the bought-in weights tied part of each heel to the shin
    if 'shod' not in W:
        names = [str(n) for n in W['names']]; b = [str(q) for q in W['bones']]; v = np.unique(W['f'][np.isin(W['m'], [i for i, n in enumerate(names) if n.startswith('Shoe')])]); w = W['w'] = W['w'].copy(); w[v] = 0; L = W['v'][v][:, 1] > 0; w[v[L], b.index('FootL')] = 1; w[v[~L], b.index('FootR')] = 1; W['shod'] = v
    return W['shod']
def Rq(q): x, y, z, w = q / np.linalg.norm(q); return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
def ax(a, t): a = np.array(a, float); a /= np.linalg.norm(a); return Rq(np.array([*(a * math.sin(t / 2)), math.cos(t / 2)]))
def align(a, b):
    a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b; k = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + k + k @ k / max(1e-6, 1 + c)
def plant(sk, H, T, G, loc, row, W, act, f, run, fixed=None):   # fixed: (spot, way it points) of each foot, for someone who stays where they stand
    """Both soles flat on the floor (z = 0) for anyone standing or sitting, and the lower one for anyone walking: a two-bone leg solve, the hips lowered where a leg would not reach."""
    if fixed == 'clip': return   # moving pictures of a walk keep the clip's own heel strike and toe roll; crewmotion.py sets the height
    sv = W['v'][shoes(W)].astype(float); ank = H['FootL'][2] - sv[:, 2].min(); L1 = np.linalg.norm(H['CalfL'] - H['ThighL']); L2 = np.linalg.norm(H['FootL'] - H['CalfL']); up = np.array([0, 0, 1.0])
    z0 = min(T['FootL'][2], T['FootR'][2]) - ank; move = act.startswith('walk') or act == 'run'; feet = [min('LR', key=lambda S: T['Foot' + S][2])] if move else ['L', 'R']; row[2] -= z0 * 1e4; run(); tg = {S: (fixed[S][0] if fixed else T['Foot' + S]) * [1, 1, 0] + up * ank for S in feet}
    if act == 'sit' and fixed: row[2] = 6130.0; run()   # someone seated in a moving picture: the lowest point of the body meets a seat 0.42 m high
    drop = max(T['Thigh' + S][2] - tg[S][2] - math.sqrt(max(0.01, ((L1 + L2) * 0.995) ** 2 - np.sum((T['Thigh' + S] - tg[S])[:2] ** 2))) for S in feet)
    if drop > 0: row[2] -= drop * 1e4; run()
    order = feet + [S for S in 'LR' if S not in feet]
    for S in order:
        flat = S in feet; side = sv[sv[:, 1] > 0] if S == 'L' else sv[sv[:, 1] <= 0]
        if not flat:   # the swinging foot: lifted if its sole would pass under the floor
            low = ((side - H['Foot' + S]) @ G['Foot' + S].T)[:, 2].min() + T['Foot' + S][2]
            if low >= 0.01: continue
            tg[S] = T['Foot' + S] + up * (0.012 - low)
        hip, k, a0, t = T['Thigh' + S], T['Calf' + S], T['Foot' + S], tg[S]; d = t - hip; D = min(np.linalg.norm(d), (L1 + L2) * 0.998); u = d / np.linalg.norm(d); p = (k - hip) - u * ((k - hip) @ u) + 0.02 * f if not fixed else fixed[S][1] * 1.0; p -= u * (p @ u); p /= np.linalg.norm(p); c = (L1 * L1 + D * D - L2 * L2) / (2 * L1 * D); e = hip + u * L1 * c + p * L1 * math.sqrt(max(0, 1 - c * c)); a = hip + u * D
        g1 = align(k - hip, e - hip) @ G['Thigh' + S]; g2 = align(a0 - k, a - e) @ G['Calf' + S]; x = G['Foot' + S] @ np.array([1.0, 0, 0]) if not fixed else fixed[S][1].copy(); x[2] = 0; x /= np.linalg.norm(x); g3 = np.stack([x, np.cross(up, x), up], 1) if flat else G['Foot' + S]; loc['Thigh' + S] = G[sk['Thigh' + S][0]].T @ g1; loc['Calf' + S] = g1.T @ g2; loc['Foot' + S] = g2.T @ g3; loc['Toe' + S] = np.eye(3)
    run()
def posed(name, act, seed, desk=(0.98, 0.42), also=(), still=None):   # still: (the clip row as it stands at one moment, middle of the hips, heading, seconds, hands(S, at, f, l, up, wrist) or None) returns the bare bones instead, for crewmotion.py. also: (points, weights) of lighter bodies of the same person, bent the same way and returned after the full one
    load(); r = np.random.default_rng(seed); W = who(name); clip, hands = ACT[act]; a, n = _C['table'][clip]; row = (_C['rows'][a + int(r.integers(n))] if act not in ('coffee',) else _C['rows'][a + int(n * r.uniform(0.35, 0.6))]).astype(float).copy()
    if still: row = np.array(still[0], float)
    sk = _C['sk']; H = {b: np.array(h, float) for b, (p, h) in sk.items()}; par = {b: p for b, (p, h) in sk.items()}; loc = {b: np.eye(3) for b in sk}
    for i, b in enumerate(B17): loc[b] = Rq(row[3 + 4 * i:7 + 4 * i])
    look = r.uniform(-0.45, 0.45) if not still else r.uniform(-0.15, 0.15) + still[5]; loc['Neck'] = ax((0, 0, 1), look * 0.4) @ loc['Neck']; loc['Head'] = ax((0, 0, 1), look * 0.6) @ ax((0, 1, 0), r.uniform(0.0, 0.22) if hands in ('desk', 'tablet') else r.uniform(-0.05, 0.08)) @ loc['Head']
    for S, q in (('L', 1), ('R', -1)): k = 0.18 + 0.25 * r.random(); loc['Grip' + S] = ax((1, 0, 0), -q * k); loc['Tip' + S] = ax((1, 0, 0), -q * k * 1.4)   # toward the palm: minus on the left hand
    G, T = {}, {}
    def run():
        for b in sk:
            p = par[b]
            if p is None: G[b] = np.eye(3); T[b] = np.zeros(3)
            elif b == 'Pelvis': G[b] = loc[b]; T[b] = row[:3] / 1e4
            else: G[b] = G[p] @ loc[b]; T[b] = T[p] + G[p] @ (H[b] - H[p])
    run()
    if not still and act in ('talk', 'talk2', 'listen') and seed < 5000 * 40 and max(T['Hand' + S][2] - T['Upper' + S][2] for S in 'LR') > -0.16: return posed(name, act, seed + 5000, desk, also)   # a frame with both hands up looks like surrender
    if not still and act.startswith('sit') and seed < 5000 * 40 and np.hypot(*(T['Head'] - T['Pelvis'])[:2]) > 0.24: return posed(name, act, seed + 5000, desk, also)   # no one slumped over the desk
    up_ = G['Head'][:, 2]; tilt = math.acos(max(-1, min(1, up_[2])))   # nobody asleep at the console: a head tips 25 degrees at most, and little of that sideways
    if act != 'coffee':
        fw = G['Pelvis'] @ np.array([1.0, 0, 0]); fw[2] = 0; fw /= np.linalg.norm(fw); sd = np.array([-fw[1], fw[0], 0]); a_ = max(-0.10, min(0.42, math.atan2(up_ @ fw, up_[2]))); b_ = max(-0.10, min(0.10, math.atan2(up_ @ sd, up_[2]))); w_ = np.array([0, 0, 1.0]) + fw * math.tan(a_) + sd * math.tan(b_)
        fix = align(up_, w_); loc['Head'] = G['Neck'].T @ fix @ G['Head']; run()
    f = G['Pelvis'] @ np.array([1.0, 0, 0]); f[2] = 0; f /= np.linalg.norm(f); l = np.array([-f[1], f[0], 0]); up = np.array([0, 0, 1.0]); O = T['Pelvis'] * [1, 1, 0]
    if still: O, f = still[1], still[2]; l = np.array([-f[1], f[0], 0])
    at = lambda x, y, z: O + f * x + l * y + up * z
    def reach(S, tgt, palm=None, pole=None):   # two-bone arm to a wrist target, elbow down and out
        q = 1 if S == 'L' else -1; s = T['Upper' + S]; L1, L2 = np.linalg.norm(H['Fore' + S] - H['Upper' + S]), np.linalg.norm(H['Hand' + S] - H['Fore' + S]); d = tgt - s; D = min(np.linalg.norm(d), (L1 + L2) * 0.985); d = d / np.linalg.norm(d); pole = (-up + l * q * 0.7 - f * 0.25) if pole is None else pole; pole = pole - d * (pole @ d); pole /= np.linalg.norm(pole)
        c = (L1 * L1 + D * D - L2 * L2) / (2 * L1 * D); e = s + d * L1 * c + pole * L1 * math.sqrt(max(0, 1 - c * c)); w = s + d * D; g1 = align(H['Fore' + S] - H['Upper' + S], e - s); g2 = align(H['Hand' + S] - H['Fore' + S], w - e) if not still else align(g1 @ (H['Hand' + S] - H['Fore' + S]), w - e) @ g1; g3 = g2 if palm is None else align(g2 @ np.array([0, 0, -1.0]), palm) @ g2; loc['Upper' + S] = G['Chest'].T @ g1; loc['Fore' + S] = g1.T @ g2; loc['Hand' + S] = g2.T @ g3
    plant(sk, H, T, G, loc, row, W, act, f, run, still[6] if still else None); O = T['Pelvis'] * [1, 1, 0] if not still else O
    h, x = desk; j = lambda: r.uniform(-0.05, 0.05)
    if still:
        for S in 'LR':
            g = still[4] and still[4](S, at, f, l, up, T)
            if isinstance(g, dict): g1, g2, g3 = g['turns']; loc['Upper' + S] = G['Chest'].T @ g1; loc['Fore' + S] = g1.T @ g2; loc['Hand' + S] = g2.T @ g3; g = (1, None, None, None, g['grip'])   # whole arms given as turns
            elif g: reach(S, T['Hand' + S] * (1 - g[0]) + g[1] * g[0], g[2] * g[0] + G['Hand' + S] @ np.array([0, 0, -1.0]) * (1 - g[0]) if g[2] is not None else None, g[3] if len(g) > 3 else None)
            if g and len(g) > 5:   # the whole hand is given; half of the roll sits in the forearm, as it does in an arm
                fore = G['Chest'] @ loc['Upper' + S] @ loc['Fore' + S]; bone = H['Hand' + S] - H['Fore' + S]; bone = bone / np.linalg.norm(bone); x = fore.T @ g[5] @ np.array([1.0, 0, 0]); x = x - bone * (x @ bone); y0 = np.array([1.0, 0, 0]) - bone * bone[0]; roll = math.atan2(np.cross(y0, x) @ bone, y0 @ x) / 2; half = ax(bone, roll); loc['Fore' + S] = loc['Fore' + S] @ half; loc['Hand' + S] = (fore @ half).T @ g[5]
            if g and len(g) > 4: loc['Grip' + S] = ax((1, 0, 0), g[4] * (-1 if S == 'L' else 1)); loc['Tip' + S] = ax((1, 0, 0), g[4] * 0.9 * (-1 if S == 'L' else 1))
        run(); return loc, G, T, O, f
    if hands == 'desk':
        for S, q in (('L', 1), ('R', -1)): reach(S, at(x + j(), q * (0.19 + j()), h + 0.055), f * 0.95 - up * 0.2)
    elif hands == 'point': S, q = ('R', -1) if r.random() < 0.7 else ('L', 1); reach(S, at(0.62, q * 0.12 + j(), T['Upper' + S][2] + r.uniform(-0.05, 0.2)), f)
    elif hands == 'tablet': reach('L', at(0.27, 0.13, T['Chest'][2] - 0.10), f * 0.75 - l * 0.6); reach('R', at(0.31, -0.07, T['Chest'][2] - 0.03), f * 0.6 + l * 0.7 - up * 0.2)
    elif hands == 'behind': reach('L', at(-0.16, 0.04, 0.90), -l * 0.8 - up * 0.4, -f + l * 0.8); reach('R', at(-0.19, -0.03, 0.93), l * 0.8 - up * 0.4, -f - l * 0.8)
    elif hands == 'hips': [reach(S, at(0.02, q * 0.20, 0.98), f * 0.3 - l * q * 0.7 - up * 0.4, l * q - f * 0.3) for S, q in (('L', 1), ('R', -1))]
    elif hands == 'signal': [reach(S, at(0.16, q * 0.36, T['Head'][2] + (0.16 if S == 'L' else 0.02)), f * 0.5 + up * 0.5, l * q - up * 0.4) for S, q in (('L', 1), ('R', -1))]   # a marshaller, a wand in each hand
    elif hands == 'ear': reach('R', T['Head'] + f * 0.03 - l * 0.13 + up * 0.0, up * 0.8 + l * 0.3, -l - up * 0.3)
    run(); bones = [str(b) for b in W['bones']]; c, s = f[0], f[1]; turn = np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]])
    def skin(V, w):
        V = V.astype('f8'); P = np.zeros_like(V)
        for i, b in enumerate(bones):
            k = w[:, i]; u = k > 1e-4
            if u.any(): P[u] += k[u, None] * ((V[u] - H[b]) @ G[b].T + T[b])
        return (P - O) @ turn.T
    P = skin(W['v'], W['w']); lift = min(0.0, P[:, 2].min()); P[:, 2] -= lift   # the soles are planted already; only a swinging toe can dip under
    if also: P = [P] + [skin(v, w) - [0, 0, lift] for v, w in also]
    M = np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]]); dz = lift
    return P, {**{S: (M @ (T['Hand' + S] - O), M @ G['Hand' + S]) for S in 'LR'}, 'Head': (M @ (T['Head'] - O) - [0, 0, dz], M @ G['Head']), 'Chest': (M @ (T['Chest'] - O) - [0, 0, dz], M @ G['Chest'])}
def lin(h): c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]; return [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c]
def material(bpy, k):
    nm = 'Crew_' + k; m = bpy.data.materials.get(nm)
    if m: return m
    load(); col, rough, metal, pic, kind, nrm = (_C['mats'].get(k) or ['141518', 0.35, 0, '', '', '']); m = bpy.data.materials.new(nm); m.use_nodes = True; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); I = b.inputs; c = lin(col); I['Roughness'].default_value = float(rough); I['Metallic'].default_value = float(metal or 0)
    if pic and os.path.exists(f'{HERE}/{pic}'):
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{HERE}/{pic}', check_existing=True); x = nt.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; x.inputs[7].default_value = (*c, 1); nt.links.new(t.outputs[0], x.inputs[6]); nt.links.new(x.outputs[2], I['Base Color'])
        if kind == 'hair': nt.links.new(t.outputs[1], I['Alpha'])
        if kind == 'cloth': bu = nt.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = 0.25; bu.inputs['Distance'].default_value = 0.002; nt.links.new(t.outputs[0], bu.inputs['Height']); nt.links.new(bu.outputs[0], I['Normal'])
    else: I['Base Color'].default_value = (*c, 1)
    if k.startswith('Skin'): I['Subsurface Weight'].default_value = 0.12; I['Subsurface Radius'].default_value = (0.012, 0.004, 0.002); I['Subsurface Scale'].default_value = 1.0
    return m
def prop(bpy, act, hold):
    V, F, k = [], [], []
    if act in ('tablet', 'walktablet'):
        p, g = hold['L']; c = p + np.array([0.10, -0.10, 0.03]); n = np.array([-0.62, 0, 0.78]); a = np.array([0.78, 0, 0.62]); b = np.array([0, 1.0, 0]); V = [c + a * u * 0.075 + b * v * 0.11 + n * w for w in (0, 0.01) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; V += [c + a * u * 0.066 + b * v * 0.10 + n * 0.0106 for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; F = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (8, 9, 10, 11)]; k = [0] * 6 + [1]
    return V, F, k
def person(bpy, name, act, seed=0, desk=(0.98, 0.42)):
    W = who(name); P, hold = posed(name, act, seed, desk); f, m = W['f'], W['m']; names = [str(n) for n in W['names']]; me = bpy.data.meshes.new(f'Crew_{name}_{act}'); me.vertices.add(len(P)); me.vertices.foreach_set('co', P.astype('f4').ravel()); me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(len(f), dtype='i4') * 3)
    me.update(calc_edges=True); [me.materials.append(material(bpy, n)) for n in names]; me.polygons.foreach_set('material_index', m.astype('i4')); me.polygons.foreach_set('use_smooth', np.ones(len(f), bool)); me.uv_layers.new(name='UVMap').data.foreach_set('uv', W['uv'].astype('f4').ravel()); me.update(); return me, prop(bpy, act, hold)
def put(bpy, coll, name, act, place, heading, seed=0, desk=(0.98, 0.42), parent=None):
    key = (name, act, seed % 3, desk)
    if key not in _C.setdefault('made', {}) : _C['made'][key] = person(bpy, name, act, seed % 3 + 10, desk)
    me, (V, F, k) = _C['made'][key]; o = bpy.data.objects.new(me.name, me); o.location = place; o.rotation_euler = (0, 0, heading); coll.objects.link(o)
    if parent: o.parent = parent
    if len(V):
        t = bpy.data.meshes.new('Crew_Tablet_' + name); t.from_pydata([list(map(float, v)) for v in V], [], F)
        for nm, c, e in (('Crew_TabletCase', (0.02, 0.02, 0.025), 0), ('Crew_TabletGlow', (0.2, 0.6, 1.0), 2.0)):
            mm = bpy.data.materials.get(nm)
            if not mm: mm = bpy.data.materials.new(nm); mm.use_nodes = True; b = next(n for n in mm.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = e
            t.materials.append(mm)
        t.polygons.foreach_set('material_index', k); q = bpy.data.objects.new('Crew_Tablet', t); q.parent = o; coll.objects.link(q)
    return o

SUIT = dict(white=((0.72, 0.71, 0.68), 0.6, 0), orange=((0.70, 0.20, 0.04), 0.6, 0), grey=((0.16, 0.17, 0.18), 0.6, 0), gold=((0.9, 0.55, 0.15), 0.06, 1), pack=((0.45, 0.45, 0.44), 0.5, 0.2), red=((0.45, 0.03, 0.02), 0.6, 0), blue=((0.03, 0.10, 0.35), 0.6, 0), lamp=((0.2, 0.9, 0.4), 0.4, 0))
def finer(f, mk, L, *A):   # split every edge longer than L until none is left; A: per-vertex arrays, the first holds positions at rest
    A = list(A)
    for _ in range(6):
        e = np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1); u, inv = np.unique(e, axis=0, return_inverse=True); inv = inv.ravel(); long = np.linalg.norm(A[0][u[:, 0]] - A[0][u[:, 1]], axis=1) > L
        if not long.any(): break
        idx = np.full(len(u), -1); idx[long] = len(A[0]) + np.arange(long.sum()); A = [np.concatenate([a, (a[u[long, 0]] + a[u[long, 1]]) / 2]) for a in A]; m = idx[inv].reshape(3, -1).T; out, ko = [], []
        def tri(sel, *v): out.append(np.stack(v, 1)); ko.append(mk[sel])
        n = (m >= 0).sum(1); s = n == 0; tri(s, *f[s].T); s = n == 3; a, b, c = f[s].T; x, y, z = m[s].T; tri(s, a, x, z); tri(s, x, b, y); tri(s, z, y, c); tri(s, x, y, z)
        for k in range(3):
            i, j, l = k, (k + 1) % 3, (k + 2) % 3
            s = (n == 1) & (m[:, i] >= 0); a, b, c = f[s, i], f[s, j], f[s, l]; x = m[s, i]; tri(s, a, x, c); tri(s, x, b, c)
            s = (n == 2) & (m[:, i] < 0); a, b, c = f[s, i], f[s, j], f[s, l]; y, z = m[s, j], m[s, l]; tri(s, a, b, y); tri(s, a, y, z); tri(s, z, y, c)
        f, mk = np.concatenate(out), np.concatenate(ko)
    return (f, mk, *A)
def suited(bpy, act, seed, colour='white', name='RatingC'):
    """The same people in pressure suits for the moon: the uniform swells into a suit, gloves and boots, with a helmet, a gold visor and a backpack."""
    W = who(name); P, hold = posed(name, act, seed); names = [str(n) for n in W['names']]; bones = [str(b) for b in W['bones']]; head = sum(W['w'][:, bones.index(b)] for b in ('Head', 'Jaw', 'LidL', 'LidR', 'Neck')); hand = sum(W['w'][:, i] for i, b in enumerate(bones) if b[:4] in ('Hand', 'Grip', 'Tip', 'Thum') or b[:3] == 'Tip')
    f = W['f']; keep = (head[f].max(1) < 0.35) & ~np.isin(W['m'], [i for i, n in enumerate(names) if n.startswith(('Hair', 'Eyes', 'Onyx', 'Steel', 'Board', 'Lace', 'Flash', 'Nickel', 'Braid', 'Ribbon'))]); f = f[keep]; mk = W['m'][keep]; f, mk, R0, P, w_, hand = finer(f, mk, 0.028, W['v'].astype(float), P, W['w'].astype(float), hand[:, None]); hand = hand[:, 0]; n = np.zeros_like(P); c = np.cross(P[f[:, 1]] - P[f[:, 0]], P[f[:, 2]] - P[f[:, 0]]); [np.add.at(n, f[:, k], c) for k in range(3)]
    q = np.round(P, 4); _, inv = np.unique(q, axis=0, return_inverse=True); m = np.zeros((inv.max() + 1, 3)); np.add.at(m, inv.ravel(), n); n = m[inv.ravel()]; n /= np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]; P = P + n * (0.040 - 0.030 * np.clip(hand, 0, 1))[:, None]; mat = np.array([2 if names[k].startswith(('Skin', 'Shoe')) else 0 for k in mk])
    # folds at the joints, grey joint rings, a belt and coloured bands, all measured on the body at rest
    sk = {b: np.array(h, float) for b, (p, h) in _C['sk'].items()}; fold = np.zeros(len(P)); band = np.zeros(len(P), int); wt = lambda *b: sum(w_[:, bones.index(x)] for x in b)
    for S in 'LR':
        for a, j, e, own, col in (('Upper', 'Fore', 'Hand', ('Upper', 'Fore'), 5), ('Thigh', 'Calf', 'Foot', ('Thigh', 'Calf'), 5)):
            A, J, E = sk[a + S], sk[j + S], sk[e + S]; d = (E - A) / np.linalg.norm(E - A); t = (R0 - A) @ d; tj, te = (J - A) @ d, (E - A) @ d; on = wt(*[o + S for o in own]) > 0.5
            near = sum(np.exp(-((t - q) / 0.10) ** 2) for q in (0.06, tj, te - 0.03)); fold += on * (0.25 + 0.75 * np.clip(near, 0, 1)) * 0.0085 * np.sin(t * 2 * math.pi / 0.062 + 1.6 * np.sin(np.arctan2(*(R0 - A - t[:, None] * d)[:, :2].T)))
            band[on & (np.abs(t - tj) < 0.035)] = 2; band[on & (t > te - (0.06 if a == 'Upper' else 0.13))] = 2; band[on & (np.abs(t - (tj * 0.62)) < 0.03)] = col
    zp = sk['Pelvis'][2]; trunk = wt('Pelvis', 'Spine', 'Chest') > 0.5; band[trunk & (np.abs(R0[:, 2] - zp - 0.09) < 0.04)] = 2; fold += trunk * 0.006 * np.sin(R0[:, 2] * 2 * math.pi / 0.075 + 3 * R0[:, 1]); P = P + n * fold[:, None]
    for k in (2, 5): mat = np.where((band[f] == k).all(1) & (mat == 0), k, mat)
    V, Fs, ms = [P], [f], [mat]; off = len(P)
    def ball(cen, R_, rad, sc_, k, u0=0, u1=2 * math.pi, v0=0.0, v1=math.pi, a=20, b=12):
        nonlocal off
        U, T_ = np.meshgrid(np.linspace(u0, u1, a), np.linspace(v0, v1, b)); p = np.stack([np.sin(T_) * np.cos(U), np.sin(T_) * np.sin(U), np.cos(T_)], -1).reshape(-1, 3) * rad * np.array(sc_); V.append(p @ R_.T + cen); i = (np.arange(b - 1)[:, None] * a + np.arange(a - 1)).ravel(); t = np.concatenate([np.stack([i, i + a, i + a + 1], 1), np.stack([i, i + a + 1, i + 1], 1)]) + off; Fs.append(t); ms.append(np.full(len(t), k)); off += a * b
    hp, hg = hold['Head']; cp, cg = hold['Chest']; e = hp + hg @ np.array([0.02, 0, 0.075]); ball(e, hg, 0.175, (1.05, 0.95, 1.05), 0); ball(e, hg, 0.181, (1.08, 0.95, 1.0), 3, -1.05, 1.05, 1.0, 1.95); ball(hp + hg @ np.array([0.0, 0, -0.07]), hg, 0.14, (1.05, 1.15, 0.45), 2)
    def slab(c, d, k, ch=0.03):   # a box with cut corners, in the chest's frame
        nonlocal off
        c, h = np.array(c, float), np.array(d, float) / 2; o8 = [(h[0] - ch, -h[1]), (h[0], -h[1] + ch), (h[0], h[1] - ch), (h[0] - ch, h[1]), (-h[0] + ch, h[1]), (-h[0], h[1] - ch), (-h[0], -h[1] + ch), (-h[0] + ch, -h[1])]
        q = np.array([[x * m, y * m, z] for z, m in ((-h[2], 1 - ch / max(h[:2])), (-h[2] + ch, 1), (h[2] - ch, 1), (h[2], 1 - ch / max(h[:2]))) for x, y in o8]) + c; V.append(q @ cg.T + cp); t = [(a * 8 + i, a * 8 + (i + 1) % 8, a * 8 + 8 + (i + 1) % 8) for a in range(3) for i in range(8)] + [(a * 8 + i, a * 8 + 8 + (i + 1) % 8, a * 8 + 8 + i) for a in range(3) for i in range(8)] + [(0, i + 1, i) for i in range(1, 7)] + [(24, 24 + i, 25 + i) for i in range(1, 7)]
        Fs.append(np.array(t) + off); ms.append(np.full(len(t), k)); off += 32
    slab((-0.245, 0, 0.07), (0.19, 0.40, 0.52), 4); slab((-0.25, 0, 0.375), (0.15, 0.30, 0.09), 2, 0.02); slab((-0.35, 0, 0.16), (0.03, 0.26, 0.22), 2, 0.008); slab((-0.352, 0, -0.08), (0.03, 0.30, 0.05), 5, 0.008); slab((-0.352, 0.10, 0.31), (0.02, 0.05, 0.03), 6, 0.005)
    [slab((-0.27, q * 0.235, 0.05), (0.13, 0.08, 0.42), 2, 0.035) for q in (-1, 1)]; slab((0.175, 0, 0.04), (0.08, 0.22, 0.13), 4, 0.015); [slab((0.218, y, 0.06), (0.012, 0.035, 0.03), k, 0.003) for y, k in ((-0.07, 5), (-0.02, 6), (0.04, 2))]
    V, Fs, ms = np.concatenate(V), np.concatenate(Fs), np.concatenate(ms); V[:, 2] -= V[:, 2].min(); me = bpy.data.meshes.new(f'Suit_{act}_{colour}'); me.from_pydata(V.tolist(), [], Fs.tolist()); 
    for k in (colour, colour, 'grey', 'gold', 'pack', 'blue' if colour == 'orange' else 'red', 'lamp'):
        nm = 'Suit_' + k; mm = bpy.data.materials.get(nm)
        if not mm: mm = bpy.data.materials.new(nm); mm.use_nodes = True; b = next(x for x in mm.node_tree.nodes if x.type == 'BSDF_PRINCIPLED'); col, ro, met = SUIT[k]; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = ro; b.inputs['Metallic'].default_value = met
        me.materials.append(mm)
    me.polygons.foreach_set('material_index', ms.astype('i4')); me.polygons.foreach_set('use_smooth', ~np.isin(ms, (4, 6))); me.update(); return me
def put_suit(bpy, coll, act, place, heading, seed=0, colour='white', parent=None):
    who('RatingC'); key = ('suit', act, seed % 2, colour)
    if key not in _C.setdefault('made', {}): _C['made'][key] = suited(bpy, act, seed % 2 + 5, colour)
    o = bpy.data.objects.new('Crew_Suit', _C['made'][key]); o.location = place; o.rotation_euler = (0, 0, heading); coll.objects.link(o); o.parent = parent; return o
