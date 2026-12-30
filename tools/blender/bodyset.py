"""python3 bodyset.py <full crew folder> <light crew folder> <motion.npz> <out folder>   The people of the bay with bones, for AShofarBayCrew: SK_Crew_<body>_L0..3.glb, and with what they hold: _Wands, _Tablet, _Wrench.
Only the bones that the motions turn are kept; the weights of the others go to the nearest one above."""
import sys, os
import numpy as np
os.environ['CREW'] = sys.argv[1]; LIGHT, MOTION, OUT = (os.path.abspath(a) for a in sys.argv[2:5]); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import crew, glb, crewlight_uv
from scipy.spatial.transform import Rotation as Ro
crew.load(); SK = crew._C['sk']; Z = np.load(MOTION); KEEP = [str(b) for b in Z['bones']]; H = {b: np.array(h, float) for b, (p, h) in SK.items()}
BONES = {'Root': (None, np.zeros(3)), **{b: ('Root' if b == 'Pelvis' else SK[b][0], H[b]) for b in KEEP}}; assert all(p is None or p in BONES for p, _ in BONES.values()); ORDER = list(BONES)
WHO = [('DeckA', ''), ('DeckB', ''), ('DeckC', ''), ('DeckD', ''), ('DeckE', ''), ('DeckF', ''), ('OfficerA', ''), ('RatingA', ''), ('RatingB', ''), ('DeckF', 'Wands'), ('DeckC', 'Tablet'), ('OfficerC', 'Tablet'), ('DeckE', 'Wrench'), ('DeckA', 'Wrench')]


def solve(row):   # the same sums as ShofarCrewMath.h
    T, G = {}, {}; q = Ro.from_quat(row[3:].reshape(-1, 4) / 32767).as_matrix()
    for i, b in enumerate(KEEP):
        p = BONES[b][0]
        if p == 'Root': T[b], G[b] = row[:3] / 1e4, q[i]
        else: G[b] = G[p] @ q[i]; T[b] = T[p] + G[p] @ (H[b] - H[p])
        if b in ('UpperL', 'UpperR'): x = min(1, max(0, (0.75 - q[i][2, 2]) / 1.6)); x *= x * (3 - 2 * x); T[b] = T[b] + G[p] @ np.array([0, -0.03 if b == 'UpperL' else 0.03, 0.05]) * x   # the shoulder follows a raised arm
    return T, G


def clip(name): t = next(r for r in Z['table'] if r[0] == name); return Z['rows'][int(t[1]):int(t[1]) + int(t[2])].astype(float), float(t[3]), float(t[4])


def tube(a, b, r, n=10, r2=None):
    a, b = np.array(a, float), np.array(b, float); d = (b - a) / np.linalg.norm(b - a); u = np.cross(d, [0.2, 1, 0.1]); u /= np.linalg.norm(u); v = np.cross(d, u); t = np.arange(n) * 2 * np.pi / n; R = np.cos(t)[:, None] * u + np.sin(t)[:, None] * v; r2 = r2 or r; V = np.vstack([a + R * r, b + R * r2]); F = [(i, (i + 1) % n, n + (i + 1) % n) for i in range(n)] + [(i, n + (i + 1) % n, n + i) for i in range(n)] + [(0, i + 1, i) for i in range(1, n - 1)] + [(n, n + i, n + i + 1) for i in range(1, n - 1)]; return V, np.array(F)


def held(kind):   # parts in the body's place at rest: points, faces, colour, bone
    if kind == 'Wands':
        out = []
        for S, q in (('L', 1), ('R', -1)): c = H['Hand' + S] + np.array([0.025, -q * 0.020, -0.088]); d = np.array([0.72, 0, -0.69]); out += [(*tube(c - d * 0.07, c + d * 0.07, 0.016), 'dark', 'Hand' + S), (*tube(c + d * 0.07, c + d * 0.42, 0.021, r2=0.018), 'wand', 'Hand' + S)]
        return out
    if kind == 'Wrench':
        c = H['HandR'] + np.array([0.025, 0.020, -0.088]); d = np.array([0.95, 0, -0.3]); return [(*tube(c - d * 0.09, c + d * 0.13, 0.010), 'white', 'HandR'), (*tube(c + d * 0.13 - [0, 0.02, 0], c + d * 0.13 + [0, 0.02, 0], 0.019), 'white', 'HandR')]
    if kind == 'Tablet':
        rows, _, _ = clip('Tablet'); T, G = solve(rows[len(rows) // 2]); V, F, k = crew.prop(None, 'tablet', {'L': (T['HandL'], G['HandL'])}); V = (np.array(V) - T['HandL']) @ G['HandL'] + H['HandL']; return [(V, np.array([t for f in F for t in ((f[0], f[1], f[2]), (f[0], f[2], f[3]))]), ['dark'] * 12 + ['glow'] * 2, 'HandL')]
    return []


def body(name, kind, lod):
    W = dict(np.load(f'{LIGHT}/{name}_L{lod}.npz')); w = np.zeros((len(W['v']), len(ORDER)))
    for i, b in enumerate(str(q) for q in W['bones']):
        while b not in BONES: b = SK[b][0]
        w[:, ORDER.index(b)] += W['w'][:, i]
    V, F, U, M = [W['v'].astype(float)], [W['f']], [W['uv'].astype(float)], [W['m']]; ws = [w]; o = len(w)
    for v, f, k, b in held(kind):
        V.append(v); F.append(f + o); o += len(v); k = [k] * len(f) if isinstance(k, str) else k; U.append(np.array([[crewlight_uv.strip_uv(q)] * 3 for q in k])); M.append(np.zeros(len(f), 'i2')); x = np.zeros((len(v), len(ORDER))); x[:, ORDER.index(b)] = 1; ws.append(x)
    U = np.concatenate(U); return np.concatenate(V), np.concatenate(F), np.dstack([U[:, :, 0], 1 - U[:, :, 1]]), np.concatenate(M), np.concatenate(ws), W['shod']


def bend(V, w, row): T, G = solve(row); P = np.zeros_like(V); [P.__iadd__(w[:, i, None] * ((V - H[b]) @ G[b].T + T[b])) for i, b in enumerate(ORDER) if b != 'Root']; P += w[:, :1] * V; return P


if __name__ == '__main__':
    for name, kind in WHO: print(name, kind, [glb.skin(f"{OUT}/SK_Crew_{name}{'_' * bool(kind)}{kind}_L{i}.glb", V, F, U, M, [f'Crew_{name}', f'Crew_{name}_Hair'], BONES, w) for i in range(4) for V, F, U, M, w, _ in [body(name, kind, i)]])
