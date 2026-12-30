"""Shilo's command deck on the tower over the drum, and the flight control gallery over the mouth of the fighter bay (Tov picked both, 30 Dec 2026), at true size: decks 3.8 m, desks 0.74 and 0.98 m, panes 2.3 m, people 1.8 m.
vrparts.py calls add() for Shilo. python3 shilo_command.py <out folder> writes Shilo_Places.csv: who stands where, for bridgeset.py. Metres, the station's glb axes: +Z the bow, +Y up; the bay opens to -X."""
import sys, os, re, csv, math, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE]
import bridge as BR; from mounts import hexa, beam
UP = np.array([0, 1.0, 0]); DECK = 3.8
ROOMS = dict(Command=((-120, 503.5, -100), (120, 815, 180)), Gallery=((-128, -76.2, 1230), (-60, -30, 1490)))   # everything new lies inside, and stays at full shape near by
A_, B_, CH, CZ = 85.0, 106.0, 0.42, 40.0; FOOT = 528.0; N_A = 3   # the command deck's glass: half width, half length, cut corners, middle, height of its lowest floor
def corners(g):
    """the eight-sided outline, moved out by g metres"""
    a, b = A_, B_; P = [(a, -b * (1 - CH)), (a, b * (1 - CH)), (a * (1 - CH), b), (-a * (1 - CH), b), (-a, b * (1 - CH)), (-a, -b * (1 - CH)), (-a * (1 - CH), -b), (a * (1 - CH), -b)]; P = np.array(P); out = []
    for i in range(8):
        l, r = [np.array([d[1], -d[0]]) / np.linalg.norm(d) for d in (P[i] - P[i - 1], P[(i + 1) % 8] - P[i])]; m = l + r; l_ = m / (1 + l @ r); out.append(P[i] + g * l_ * np.sign(l @ P[i]))
    return np.array(out) + [0, CZ]
PAINT = {k: dict(name=k, doubleSided=True, emissiveFactor=list(e), pbrMetallicRoughness=dict(baseColorFactor=[*c, 1], metallicFactor=0, roughnessFactor=0.7)) for k, e, c in (('room_wall', (0.26, 0.25, 0.235), (0.34, 0.35, 0.36)), ('room_floor', (0.075, 0.075, 0.08), (0.12, 0.125, 0.135)), ('room_ceil', (0.17, 0.165, 0.155), (0.4, 0.4, 0.4)))}   # no high-detail file holds these; vrlib.py takes them from here
class Kit:
    def __init__(s): s.parts = []   # (paint, triangles, normals or None, uv or None)
    def add(s, k, T): s.parts.append((k, np.asarray(T, float).reshape(-1, 3, 3)))
    def quad(s, k, a, b, c, d, out):
        a, b, c, d = (np.asarray(v, float) for v in (a, b, c, d)); n = np.cross(b - a, d - a) + np.cross(c - b, d - c); s.add(k, [a, b, c, a, c, d] if n @ np.asarray(out, float) > 0 else [a, c, b, a, d, c])
    def box(s, k, a, b): x, y, z = zip(a, b); s.add(k, hexa([(x[i], y[j], z[q]) for j in (0, 1) for i, q in ((0, 0), (1, 0), (1, 1), (0, 1))]))
    def beam(s, k, a, b, w, h=None): s.add(k, beam(a, b, w, h))
    def loft(s, k, y0, g0, y1, g1):   # one ring of the eight-sided shell
        A, B = corners(g0), corners(g1); T = []
        for i in range(8):
            j = (i + 1) % 8; q = [np.array([A[i][0], y0, A[i][1]]), np.array([A[j][0], y0, A[j][1]]), np.array([B[j][0], y1, B[j][1]]), np.array([B[i][0], y1, B[i][1]])]; mid = np.mean(q, 0) - [0, (y0 + y1) / 2, CZ]; mid[1] = 0; mid /= np.linalg.norm(mid); up = 1 if g1 < g0 else -1 if g1 > g0 else 0; want = mid * abs(y1 - y0) + UP * up * abs(g1 - g0) * 1.0
            n = np.cross(q[1] - q[0], q[3] - q[0]); q = q if n @ want > 0 else q[::-1]; T += [q[0], q[1], q[2], q[0], q[2], q[3]]
        s.add(k, T)
    def dome(s, k, c, r, m=20):
        P = lambda u, v: np.array(c) + r * np.array([math.sin(v) * math.cos(u), math.cos(v), math.sin(v) * math.sin(u)])
        for i in range(1): s.add(k, [t for i in range(m) for q in range(m // 2) for u, U, v, V in [[2 * math.pi * x / m for x in (i, i + 1, q, q + 1)]] for t in ((P(u, v), P(U, V), P(u, V)), (P(u, v), P(U, v), P(U, V)))])
def windows(K, a, b, y, N, out, pitch=3.4, rg=None, on=0.6):
    """a row of cabin windows 1.6 by 1.0 m in a dark strip, from a to b (x, z) at height y on a wall that faces N"""
    a, b, N = np.array([a[0], y, a[1]]), np.array([b[0], y, b[1]]), np.array([N[0], 0, N[1]]); L = np.linalg.norm(b - a); t = (b - a) / L
    K.add('dark', hexa([p + t * i + UP * j + N * k for j in (-0.75, 0.75) for p, i, k in ((a, 0.8, -0.05), (b, -0.8, -0.05), (b, -0.8, out), (a, 0.8, out))]))
    for x in np.arange(2.4, L - 1.6, pitch): c = a + t * x + N * (out + 0.02); K.quad('litW%d' % rg.integers(3) if rg.random() < on else 'glassOff', c - t * 0.8 - UP * 0.5, c + t * 0.8 - UP * 0.5, c + t * 0.8 + UP * 0.5, c - t * 0.8 + UP * 0.5, N)
def rail(K, pts, step=2.0):
    for a, b in zip(pts, pts[1:]):
        a, b = np.array(a, float), np.array(b, float); L = np.linalg.norm(b - a); K.beam('rail', a + UP * 1.1, b + UP * 1.1, 0.06); K.beam('rail', a + UP * 0.6, b + UP * 0.6, 0.04)
        for i in range(int(L / step) + 1): p = a + (b - a) * min(1, i * step / L); K.beam('rail', p, p + UP * 1.1, 0.05)
def room(K, places, tag, O, N, W, **o):
    """one of bridge.py's rooms, its glass toward N; O is the middle of the glass line on the lowest deck"""
    n = o['decks'][0]; dep = o['dep']; N = np.array([N[0], 0, N[1]]); A = np.cross(N, UP); O = np.asarray(O, float) - N * dep; h = n * DECK; M = np.array([A, UP, -N]); got, lamps, people = BR.bridge('shilo', (0, 0, 0), 2 * W, 0, flat=True, **o); lift = np.array([0, h / 2, 0])
    for k, T in got: K.add(k, (np.asarray(T).reshape(-1, 3) + lift) @ M + O)
    for who, act, (x, z, y), yaw, _, _ in people:   # bridge.py gives them as across, out, up
        p = O + A * x + N * z + UP * (y + h / 2); f = A * math.cos(yaw) + N * math.sin(yaw); places.append(dict(Ship='shilo_' + tag, Who=who, Pose=act, X=round(p[0] * 100, 1), Y=round(p[2] * 100, 1), Z=round(p[1] * 100, 1), Yaw=round(math.degrees(math.atan2(f[2], f[0])), 1), Along=round(math.degrees(math.atan2(A[2], A[0])), 1), Out=round(z / dep, 2)))
def command(places):
    K = Kit(); rg = np.random.default_rng(3); top = FOOT + N_A * DECK; g_ = 0.16 * (top - FOOT); P = corners(0)
    K.loft('dark', 504, -27, 513, -27); K.loft('hullA', 513, -27, 522.5, -4.5); K.loft('trim', 522.5, -4.5, 525.2, -1.6); K.loft('hullA', 525.2, -1.6, 526.3, -0.5)
    y = top + 1.2; g0 = g_ + 0.1; K.loft('hullA', y, g0 - 0.2, y + 3.0, g0 - 13); K.loft('dark', y + 3.0, g0 - 13, y + 3.2, -42)
    h = y + 3.0; K.loft('hullA', h, -34, h + 7.6, -36); K.loft('trim', h + 7.6, -35.6, h + 8.5, -35.4); K.loft('dark', h + 8.5, -35.4, h + 8.7, -47); C = corners(-47); K.add('dark', [v for i in range(8) for v in ([0, h + 8.7, CZ], [C[(i + 1) % 8][0], h + 8.7, C[(i + 1) % 8][1]], [C[i][0], h + 8.7, C[i][1]])])
    for i in range(8):
        j = (i + 1) % 8; a, b = P[i], P[j]; t = (b - a) / np.linalg.norm(b - a); N = np.array([-t[1], t[0]]); N = N if N @ ((a + b) / 2 - [0, CZ]) > 0 else -N; W = np.linalg.norm(b - a) / 2; mid = (a + b) / 2
        # how the next faces cut this one: which end is which follows the room's own across direction
        Ac = np.array([-N[1], N[0]]); cut = {}
        for q, e in ((a, i), (b, j)):
            u = P[(i - 1) % 8] if e == i else P[(j + 1) % 8]; d = (q - u) / np.linalg.norm(q - u) if e == i else (u - q) / np.linalg.norm(u - q); cut[np.sign((q - mid) @ Ac)] = math.tan(math.acos(np.clip(abs(d @ t), 0, 1)) / 2)
        fore = N[1] > 0.3; port = N[0] < -0.9; full = fore or port
        room(K, places if full else [], 'command', (mid[0], FOOT, mid[1]), N, W, decks=(N_A, DECK), dep=9.0, mitre=(cut[-1.0], cut[1.0]), seed=10 + i, gaps=0.5 if fore else 0.7 if port else 0.8, screens=0.85 if fore else 0.6 if port else 0.35, table=fore, hub=N[1] > 0.9)
        for q, (yy, g) in enumerate(((h + 2.4, -34.4), (h + 5.6, -35.2))): c = corners(g); windows(K, c[i], c[j], yy, N, 0.2, rg=rg)
        c0, c1 = corners(-27), corners(-4.5)
        for f in np.linspace(0, 1, max(3, int(2 * W / 9)) + 1)[:-1]: K.beam('dark', [*(c0[i] + (c0[j] - c0[i]) * f), 0][0:1] + [513] + [(c0[i] + (c0[j] - c0[i]) * f)[1]], [(c1[i] + (c1[j] - c1[i]) * f)[0], 522.5, (c1[i] + (c1[j] - c1[i]) * f)[1]], 0.7)
        c = corners(-27); windows(K, c[i], c[j], 508.6, N, 0.15, rg=rg)
    c = corners(g0 - 14); rail(K, [[*p, 0][0:1] + [y + 3.1] + [p[1]] for p in [*c, c[0]]], 3.0); top = h + 8.7
    c = corners(-38); rail(K, [[p[0], top, p[1]] for p in [*c, c[0]]], 3.0)
    for z, r in ((40 + 34, 9.0), (40 - 32, 6.5)): K.box('hullA', (-r * 0.6, top - 0.2, z - r * 0.6), (r * 0.6, top + 2.2, z + r * 0.6)); K.dome('hullC', (0, top + 2.0 + r * 0.82, z), r)
    K.box('hullA', (-9, top - 0.3, 31), (9, top + 4.2, 49)); K.box('dark', (-6.5, top + 4.2, 33.5), (6.5, 571.5, 46.5))   # what the old mast stands on
    for x, z, k in ((-26, 58, 1), (24, 20, 1), (-22, 14, 0), (22, 62, 0)):   # a whip aerial or a cooling unit
        if k: K.beam('dark', (x, top - 0.1, z), (x, top + 13, z), 0.35); K.box('mech', (x - 0.7, top - 0.1, z - 0.7), (x + 0.7, top + 1.2, z + 0.7))
        else: K.box('hullC', (x - 3, top - 0.1, z - 2), (x + 3, top + 2.4, z + 2)); K.box('dark', (x - 2.6, top + 2.4, z - 1.6), (x + 2.6, top + 2.7, z + 1.6))
    return K
def gallery(places):
    K = Kit(); rg = np.random.default_rng(8); lo, n = -72.4, 3; hi = lo + n * DECK; zc, W, dep, xw = 1360.0, 75.0, 8.1, -113.5
    room(K, places, 'gallery', (xw - dep, lo, zc), (-1, 0), W, decks=(n, DECK), dep=dep, seed=30, gaps=0.45, boss='Exec', top='trim')
    K.box('hullA', (xw + 0.5, -76.1, zc - W), (-62, hi + 1.4, zc + W)); K.box('dark', (xw + 1.5, hi + 1.4, zc - W + 1), (-63, hi + 1.6, zc + W - 1))
    for s in (-1, 1):   # lower wings with cabins, one each side
        a, b = sorted((zc + s * W, zc + s * (W + 44))); K.box('hullA', (-110, -76.1, a), (-64, lo + 7.6, b)); K.box('trim', (-110.3, lo + 6.4, a), (-109.9, lo + 7.3, b)); K.box('dark', (-109, lo + 7.6, a + 1), (-65, lo + 7.8, b - 1))
        for y in (lo + 1.7, lo + 4.9): windows(K, (-110, a), (-110, b), y, (-1, 0), 0.2, rg=rg)
        rail(K, [[-109, lo + 7.8, a + 1], [-109, lo + 7.8, b - 1]])
        z = zc + s * (W + 20); K.box('hullC', (-92, lo + 7.7, z - 4), (-82, lo + 10.6, z + 4)); K.box('dark', (-91.6, lo + 10.6, z - 3.6), (-82.4, lo + 10.9, z + 3.6)); K.box('mech', (-104, lo + 7.7, z - 1), (-101, lo + 9.2, z + 5))
        K.box('dark', (-109.2, lo + 7.7, zc + s * W - (0.12 if s > 0 else 0) - 0.0), (-108, lo + 10.0, zc + s * W + (0.12 if s < 0 else 0) + s * 0.12 + 0.05))
    r = hi + 1.6; rail(K, [[xw + 2, r, zc - W + 1], [xw + 2, r, zc + W - 1]])
    for z, q in ((zc - 38, 3.4), (zc + 8, 4.6), (zc + 46, 3.4)): K.box('hullA', (-96 - q * 0.6, r - 0.1, z - q * 0.6), (-96 + q * 0.6, r + 1.2, z + q * 0.6)); K.dome('hullC', (-96, r + 1.0 + q * 0.82, z), q)
    for z in (zc - 60, zc - 14, zc + 28, zc + 64): K.beam('dark', (-88, r - 0.1, z), (-88, r + 9, z), 0.3); K.box('mech', (-89, r - 0.1, z - 1), (-87, r + 1.1, z + 1))
    return K
def gone(lo, hi):
    """what the command deck replaces: the small top tier and the dish; the mast above stays"""
    c = (lo + hi) / 2; mast = (np.abs(c[:, 0]) < 9) & (np.abs(c[:, 2] - 40) < 9) & (hi[:, 1] > 572); return (c[:, 1] > 505) & (np.abs(c[:, 0]) < 130) & (np.abs(c[:, 2] - 40) < 190) & ~((lo[:, 1] > 575) & (np.abs(c[:, 2] - 40) < 48) & (np.abs(c[:, 0]) < 48) & (c[:, 1] > 597)) & ~mast | (lo[:, 1] > 509.9) & (lo[:, 1] < 512) & (hi[:, 1] < 575) & (np.abs(c[:, 0]) < 60) & (np.abs(c[:, 2] - 40) < 90)
slot = lambda k: 'Shilo_' + k if k in ('hullA', 'hullB', 'hullC', 'dark', 'trim', 'hangar') else re.sub(r'(?<=\d)\.(?=\d)', 'p', k)   # as vrparts.clean()
def corner_data(T, k):
    """normals, and pictures drawn at the size vrparts.py gives the hull; windows and lamps take their whole picture"""
    n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); n /= np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None]
    if k in ('Shilo_hullC',) and len(T) > 60: c = T.reshape(-1, 3); c = (c.min(0) + c.max(0)) / 2; m = T - c; m /= np.linalg.norm(m, axis=2, keepdims=True)
    else: m = np.repeat(n[:, None], 3, 1)
    if k.startswith(('lit', 'glassOff')): uv = np.tile(np.array([[0, 1], [1, 1], [1, 0], [0, 1], [1, 0], [0, 0]], float), (len(T) // 2, 1)).reshape(-1, 3, 2)
    else:
        u = np.cross(UP, n); flat = np.linalg.norm(u, axis=1) < 0.05; u[flat] = [1, 0, 0]; u /= np.linalg.norm(u, axis=1)[:, None]; v = np.cross(n, u); uv = np.stack([(T * u[:, None]).sum(2), -(T * v[:, None]).sum(2)], 2) / 40.96 * 0.36
    return np.concatenate([T, m, uv], 2)
def add(V, M, L, lo, hi, n, names, places=None):
    """takes the old top off and puts both in; returns the arrays of vrparts.load() and the first number of the new parts"""
    places = [] if places is None else places; g = gone(lo, hi); t = ~g[L]; print('Shilo: old top tier, %d parts off' % g.sum(), flush=True); V, M, L = V[t], M[t], L[t]; n = np.bincount(L, minlength=len(lo)); new = len(n); Vs, Ms, Ls, los, his, ns = [V], [M], [L], [lo], [hi], [n]; at = new
    for K in (command(places), gallery(places)):
        for k, T in K.parts:
            k = slot(k)
            if k not in names: names.append(k)
            q = corner_data(T, k); Vs.append(q); Ms.append(np.full(len(q), names.index(k))); Ls.append(np.full(len(q), at)); at += 1; los.append(T.min((0, 1))[None]); his.append(T.max((0, 1))[None]); ns.append([len(q)])
    return np.concatenate(Vs).astype('f4'), np.concatenate(Ms), np.concatenate(Ls), np.concatenate(los), np.concatenate(his), np.concatenate(ns).astype(int), new
if __name__ == '__main__':
    P = []; ks = command(P), gallery(P); [print(t, sum(len(T) for _, T in K.parts), 'triangles', len(K.parts), 'parts') for t, K in zip(ROOMS, ks)]
    for t, K in zip(ROOMS, ks): X = np.concatenate([T.reshape(-1, 3) for _, T in K.parts]); print(t, X.min(0).round(1), X.max(0).round(1), sorted({k for k, _ in K.parts}))
    with open(sys.argv[1] + '/Shilo_Places.csv', 'w', newline='') as h: w = csv.DictWriter(h, P[0], lineterminator='\n'); w.writeheader(); w.writerows(P)
    print(len(P), 'places')
