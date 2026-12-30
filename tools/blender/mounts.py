"""Mounting structure for parts the game leaves floating. mounts(path, name) returns [(material key, triangles, plate it?)] in the ship's own frame.
The tower fins get a sponson and braces by hand; every other loose part gets short beams or pads to whatever stands nearest, found by check_attached.py."""
import os, math, pickle, numpy as np
U = lambda v: v / np.linalg.norm(v)
def hexa(c):   # eight corners: bottom ring 0-3, top ring 4-7
    c = np.asarray(c, float); f = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]; m = c.mean(0); out = []
    for q in f:
        p = c[list(q)]; n = np.cross(p[1] - p[0], p[2] - p[0]); p = p if n @ (p.mean(0) - m) > 0 else p[::-1]; out += [p[[0, 1, 2]], p[[0, 2, 3]]]
    return np.array(out)
def beam(a, b, w, h=None, end=0.0):
    a, b = np.asarray(a, float), np.asarray(b, float); d = U(b - a); r = U(np.cross(d, [0, 1.0, 0] if abs(d[1]) < 0.9 else [0, 0, 1.0])); u = np.cross(r, d); a, b = a - d * end, b + d * end; h = h or w
    return hexa([p + r * i * w / 2 + u * j * h / 2 for p in (a, b) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
def prism(poly, z0, z1, taper=0.0):   # outline in x, y, pushed along z
    P = np.array(poly, float); n = len(P); c = P.mean(0); A, B = np.c_[P, np.full(n, z0)], np.c_[P, np.full(n, z1)]; T = []
    for i in range(n): k = (i + 1) % n; T += [[A[i], A[k], B[k]], [A[i], B[k], B[i]]]
    for i in range(1, n - 1): T += [[A[0], A[i + 1], A[i]], [B[0], B[i], B[i + 1]]]
    T = np.array(T); m = np.r_[c, (z0 + z1) / 2]; nr = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); fl = np.einsum('ij,ij->i', nr, T.mean(1) - m) < 0; T[fl] = T[fl][:, ::-1]; return T
SHIPS = {'yehoshua': (1800, 216, 51.84, 163.3), 'yoav': (900, 112.5, 54, 56.25), 'benayahu': (240, 36, 16.8, 18), 'zevach': (200, 30, 14, 15)}   # length, H, tower half width, foot of the tower
def fins(name, S):
    L, H, tw, CT = SHIPS[name]; W = np.concatenate([s[0] for s in S]).reshape(-1, 3); out = []
    F = [s for s in FIN[name]]; lo, hi = F[0].min(0), F[0].max(0); z0 = lo[2] + 0.02 * L; zt = z0; xf = lambda y: 0.42 * tw * math.cos(0.18) + (y + 0.42 * tw * math.sin(0.18)) * math.tan(0.18) + 0  # the fin leans out 0.18 rad
    for s in (-1, 1):
        y = lambda k: CT + k * H; t = 0.035 * H; P = [(0.50 * tw, y(0.20)), (0.74 * tw, y(0.22)), (xf(y(0.44)) - t, y(0.40)), (xf(y(0.44)) + 1.5 * t, y(0.46)), (xf(y(0.56)) + 1.5 * t, y(0.555)), (xf(y(0.56)) - t, y(0.585)), (0.50 * tw, y(0.585))]
        T = prism([(s * a, b) for a, b in P], zt - 0.026 * L, zt + 0.054 * L); out.append(('hullA', T, True))
        for k, zz, w in ((0.74, 0.018, 0.045), (0.74, 0.036, 0.045), (0.98, 0.034, 0.04)): out.append(('dark', beam([s * 0.36 * tw, y(k), zt + (zz if k < 0.9 else 0.028) * L], [s * xf(y(k)), y(k), zt + (zz + 0.004) * L], w * H, w * H * 1.3, 0.008 * H), False))
        for zz in (-0.012, 0.012, 0.034): out.append(('dark', beam([s * 0.72 * tw, y(0.02), zt + zz * L], [s * (0.35 * 0.75 * tw + 0.65 * xf(y(0.4))), y(0.36), zt + zz * L], 0.03 * H, 0.05 * H, 0.01 * H), False))   # knees under the sponson
        root = xf(y(0.6)); out.append(('dark', prism([(s * (root - 1.3 * t), y(0.57)), (s * (root + 1.3 * t), y(0.57)), (s * (xf(y(0.66)) + 0.4 * t), y(0.66)), (s * (xf(y(0.66)) - 0.4 * t), y(0.66))], zt + 0.0 * L, zt + 0.05 * L), False))   # clamp along the root
    return out
FIN = {}
SKIP = {'gidon'}   # Tov: the shape of the Gidon is fine
def mounts(path, name, S=None, say=False):
    if name in SKIP: return []
    import check_attached as C; S = S or C.parts(path, name); out = []
    if name in SHIPS:
        L, H, tw, CT = SHIPS[name]; FIN[name] = [p for _, p, _, _ in ((0, g['T'].reshape(-1, 3), 0, 0) for g in C.loose(S, name)) if np.ptp(p[:, 1]) > 0.8 * H]; assert len(FIN[name]) == 2, (name, len(FIN[name])); out += fins(name, S)
    if name == 'setter':   # the arms run on into the hub
        for i in range(4): c, s = [(1, 0), (0, 1), (-1, 0), (0, -1)][i]; out += [('hullA', beam([c * 30, 0, s * 30], [c * 58, 0, s * 58], 14, 12), True)] + [('dark', beam([c * 33, e * 14, s * 33], [c * 72, e * 5, s * 72], 5, 4, 1), False) for e in (-1, 1)]
    if name == 'freighter': out += [('dark', beam([x, y, -44], [x, y, -36], 1.6, 1.6, 3.5), False) for x in (-1.8, 1.8) for y in (-1.5, 1.8)] + [('hullA', beam([0, 0, -47], [0, 0, -41], 7, 6, 0), True)]
    if name == 'gilgal': out += [('hullA', beam([s * 28, 10, 140], [s * 48, 10, 140], 10, 8), True) for s in (-1, 1)] + [('dark', beam([s * 40, 10, 140 + e * 14], [s * 58, 10, 140 + e * 4], 3, 4, 1), False) for s in (-1, 1) for e in (-1, 1)]
    if name == 'shilo':   # each reactor shield stands on four legs from the core
        for i in range(8):
            a = math.radians(22.5 + 45 * i); u, t = np.array([0, math.cos(a), math.sin(a)]), np.array([0, -math.sin(a), math.cos(a)]); out += [('dark', beam(u * 306 + t * e * 60 + [x, 0, 0], u * 190 + t * e * 48 + [x, 0, 0], 13, 13), False) for x in (2475, 2645) for e in (-1, 1)]
    for turn in range(4):
        G = C.loose(S + [(t, 'mount') for _, t, _ in out], name); new = 0; done = set()
        for g in G:
            if g['tag'] == {'mount'}: continue
            T, B = g['T'], g['tree']; size = np.ptp(T.reshape(-1, 3), axis=0).max(); P = C.sample(T)
            h = [B.find_nearest(p.tolist()) for p in P]; Q = np.array([tuple(x[0]) for x in h]); d = np.array([x[3] for x in h]); ok = d <= d.min() * 1.3 + 0.004 * size; P, Q, d = P[ok], Q[ok], d[ok]; pick = [int(d.argmin())]
            while len(pick) < 4:
                far = np.min([np.linalg.norm(P - P[i], axis=1) for i in pick], axis=0)
                if far.max() < 0.22 * size: break
                pick.append(int(far.argmax()))
            for i in pick:
                key = tuple(np.round((P[i] + Q[i]) / 2 / max(0.05 * size, 1e-3)).astype(int))
                if key in done: continue
                done.add(key); w = min(max(0.05 * size, 0.25 * d[i]), 0.12 * size); end = max(0.35 * w, 0.02); dirn = Q[i] - P[i]
                if np.linalg.norm(dirn) < 1e-4: continue
                out.append(('dark', beam(P[i], Q[i], w, w, end), False)); new += 1
        if say: print(name, 'turn', turn, len(G), 'loose', new, 'beams')
        if not new: break
    if name == 'zevach': out = [({'hullA': 'fpOrev', 'dark': 'fpOrevD'}[k], t, p) for k, t, p in out]   # Midianite paint
    return out
def cached(path, name):
    f = f'{path}/{name}.mounts.pkl'; src = [f'{path}/{name}.f32', os.path.abspath(__file__)]
    if os.path.exists(f) and all(os.path.getmtime(f) > os.path.getmtime(s) for s in src): return pickle.load(open(f, 'rb'))
    m = mounts(path, name); pickle.dump(m, open(f, 'wb')); return m
