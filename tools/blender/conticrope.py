"""The brothers' two safety lines, for conticmotion.py. Needs numba (pip install numba).
A line keeps its length, bends no tighter than TIGHT, and slides over both suits: it is pushed out along the skin of the nearest suit point."""
import math, os, sys
import numpy as np
from numba import njit
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
RING, ANCHOR, LEN = np.array([-0.262, 0.15, 1.005]), np.array([[-1.75, -0.16, -2.3], [1.75, -0.16, -2.3]]), (3.05, 3.2)
NP, SUB, KEEP, TIGHT = 50, 4, 0.026, 0.13   # points of a line, steps in a picture, middle of the line to the skin, tightest bend (radius)
def suit(Z, n=4200, seed=4):   # points of the suit with their normals, spread over its area
    V, F = Z['v'], Z['f'].reshape(-1, 3); c = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); a = np.linalg.norm(c, axis=1); r = np.random.default_rng(seed); k = r.choice(len(F), n, p=a / a.sum()); u, v = r.random((2, n)); f = u + v > 1; u[f], v[f] = 1 - u[f], 1 - v[f]; w = np.stack([1 - u - v, u, v], 1)
    return dict(p=np.einsum('ni,nij->nj', w, V[F[k]]), n=c[k] / a[k, None], w=np.einsum('ni,nij->nj', w, Z['w'][F[k]]), G=Z['bindG'], T=Z['bindT'])
def posed(S, G, T):   # for one body and all pictures
    P, N = 0, 0
    for i in range(S['w'].shape[1]):
        w = S['w'][:, i]; u = w > 1e-3
        if not u.any(): continue
        if isinstance(P, int): P = np.zeros((len(G), len(w), 3)); N = P.copy()
        P[:, u] += w[u, None] * (((S['p'][u] - S['T'][i]) @ S['G'][i]) @ np.transpose(G[:, i], (0, 2, 1)) + T[:, i, None]); N[:, u] += w[u, None] * ((S['n'][u] @ S['G'][i]) @ np.transpose(G[:, i], (0, 2, 1)))
    return P, N / np.maximum(np.linalg.norm(N, axis=2), 1e-9)[..., None]
@njit(cache=True)
def step(P, old, B, BN, end, out, anchor, s, tight, keep):
    n = len(P); Q = P.copy()
    for i in range(n):
        for a in range(3): v = (P[i, a] - old[i, a]) * 0.95; Q[i, a] += min(0.05, max(-0.05, v))
    for it in range(80):
        for a in range(3): Q[0, a] = end[a]; Q[1, a] = end[a] + out[a] * s; Q[n - 1, a] = anchor[a]
        for gap, lo, hi in ((1, s, s), (2, 2 * tight * math.sin(s / tight), 9.0), (4, 2 * tight * math.sin(2 * s / tight), 9.0)):
            for i in range(n - gap):
                j = i + gap; x = Q[j, 0] - Q[i, 0]; y = Q[j, 1] - Q[i, 1]; z = Q[j, 2] - Q[i, 2]; d = math.sqrt(x * x + y * y + z * z) + 1e-9; k = 0.0
                if d < lo: k = 0.5 * (1 - lo / d)
                if d > hi: k = 0.5 * (1 - hi / d)
                if k != 0.0: Q[i, 0] += x * k; Q[i, 1] += y * k; Q[i, 2] += z * k; Q[j, 0] -= x * k; Q[j, 1] -= y * k; Q[j, 2] -= z * k
        for i in range(2, n - 1): Q[i, 1] = min(Q[i, 1], -0.03 if Q[i, 2] > -1.9 else -0.10)
        if it % 8 == 7:
            for i in range(3, n - 1):
                best = 0.0225; m = -1
                for b in range(len(B)):
                    x = Q[i, 0] - B[b, 0]
                    if x > 0.15 or x < -0.15: continue
                    y = Q[i, 1] - B[b, 1]; z = Q[i, 2] - B[b, 2]; d = x * x + y * y + z * z
                    if d < best: best = d; m = b
                if m >= 0:
                    h = (Q[i, 0] - B[m, 0]) * BN[m, 0] + (Q[i, 1] - B[m, 1]) * BN[m, 1] + (Q[i, 2] - B[m, 2]) * BN[m, 2]
                    if h < keep:
                        for a in range(3): Q[i, a] += BN[m, a] * (keep - h)
    return Q
def lines(Z, G, T, CALM=None, FPS=24, chest=2, pay=None):
    """G, T: turns and places of both brothers. With CALM, the quiet round, the line starts in its shape and settles back into it. pay: how much longer the reel lets each line get, for each picture."""
    S = suit(Z); N = len(G); two = [posed(S, G[:, w], T[:, w]) for w in (0, 1)]; B, BN = (np.concatenate([two[0][k], two[1][k]], 1) for k in (0, 1)); out = np.zeros((N, 2, NP, 3)); Zc = Z['rest'][chest]
    for w in (0, 1):
        e = np.einsum('nij,j->ni', G[:, w, chest], RING - Zc) + T[:, w, chest]; o = np.einsum('nij,j->ni', G[:, w, chest], np.array([-0.75, 0.25, -0.6])); s = LEN[w] / (NP - 1); u = np.linspace(0, 1, NP)[:, None]
        if CALM is None: P = e[0] * (1 - u) + ANCHOR[w] * u + np.sin(u * math.pi) * np.array([(-1, 1)[w] * 0.5, -0.9, 0]); old = P.copy(); first = -2 * N
        else: P = CALM['lines'][0, w].copy(); old = P - (P - CALM['lines'][-1, w]) / SUB; first = 0
        for i in range(first, N):
            a, b = (i - 1) % N, i % N
            for k in range(1, SUB + 1): q = k / SUB; Q = step(P, old, B[a] * (1 - q) + B[b] * q, BN[b], e[a] * (1 - q) + e[b] * q, o[b], ANCHOR[w], s * (1 if pay is None else pay[b, w]), TIGHT, KEEP); old, P = P, Q
            if CALM is not None:   # drawn toward the quiet line over the last five seconds
                k = max(0.0, min(1.0, (i / FPS - (N / FPS - 5)) / 4.5)); k = k * k * (3 - 2 * k); P = P * (1 - k) + CALM['lines'][i, w] * k
            if i >= 0:
                q = P.copy()
                for _ in range(3): q[1:-1] += 0.25 * (q[2:] + q[:-2] - 2 * q[1:-1])   # only what is shown, by a few millimetres
                out[i, w] = q
        if CALM is None:   # close the loop over the last two seconds
            m = 2 * FPS; d = out[0, w] - out[-1, w]; r = np.linspace(0, 1, m); out[N - m:, w] += (r * r * (3 - 2 * r))[:, None, None] * d
    return out
def check(Z, G, T, L, every=6):
    """How deep a line sits in a suit, how sharply it bends and how much it stretches. Uses other suit points than the ones that push."""
    S = suit(Z, 9000, 9); bad = []; worst = [0, 0, 0]
    from scipy.spatial import cKDTree
    f = np.arange(0, len(G), every); two = [posed(S, G[f, w], T[f, w]) for w in (0, 1)]; hits = 0
    for n in range(len(f)):
        B = np.concatenate([two[0][0][n], two[1][0][n]]); C = np.concatenate([two[0][1][n], two[1][1][n]]); tree = cKDTree(B)
        for w in (0, 1):
            q = L[f[n], w, 3:-1]; q = np.concatenate([q, (q[1:] + q[:-1]) / 2]); d, k = tree.query(q, distance_upper_bound=0.15); ok = np.isfinite(d); h = np.einsum('ij,ij->i', q[ok] - B[k[ok]], C[k[ok]]); deep = -h.min() if len(h) else 0
            if deep > worst[0]: worst[0], worst[1], worst[2] = deep, f[n] / 24, w
            hits += deep > 0.01
    d = np.diff(L, axis=2); l = np.linalg.norm(d, axis=3); u = d / l[..., None]; bend = np.degrees(np.arccos(np.clip((u[:, :, 1:] * u[:, :, :-1]).sum(-1), -1, 1))); j = np.unravel_index(bend.argmax(), bend.shape); jump = np.linalg.norm(np.diff(L, axis=0), axis=3).max()
    print('lines: deepest %.1f cm in a suit at %.2f s (line %d), %d of %d pictures over 1 cm; sharpest bend %.0f degrees at %.2f s, line %d, ring %d; stretch %.0f%%; fastest %.2f m a picture; loop gap %.3f m' % (worst[0] * 100, worst[1], worst[2], hits, 2 * len(f), bend.max(), j[0] / 24, j[1], j[2], 100 * (l / l.mean(2, keepdims=True)).max() - 100, jump, np.linalg.norm(L[0] - L[-1], axis=2).max()))
    if worst[0] > 0.015: bad.append('a line runs through a suit')
    if bend.max() > 40: bad.append('a line has a corner')
    if jump > 0.35: bad.append('a line whips')
    return bad
if __name__ == '__main__':   # python3 conticrope.py <suit.npz> <motion.npz> [<quiet.npz>]: only the lines, for a quick look
    Z = dict(np.load(sys.argv[1])); M = dict(np.load(sys.argv[2])); C = dict(np.load(sys.argv[3])) if len(sys.argv) > 3 else None; import time; t = time.time()
    M['lines'] = lines(Z, M['G'], M['T'], C); print('%.0f s' % (time.time() - t)); [print('BAD', b) for b in check(Z, M['G'], M['T'], M['lines'])]; np.savez_compressed(sys.argv[2].replace('.npz', '_l.npz'), **M)
