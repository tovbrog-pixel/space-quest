"""Smooth hulls as game meshes: a distance field is meshed, thinned out, put back on the exact surface, and then cut along clean lines into paints, grooves and sections.
Corners are (x, y, z, nx, ny, nz, u, v) in glb axes, metres, as in vrparts.py. Paint names are those of SM_VR_Materials.glb (vrlib.py) plus PAINT below."""
import os, sys, math, io, numpy as np; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.dirname(HERE)]
from smooth import *; import fast_simplification as FS, gidon_paint as GP
TILE = 110.0   # metres of hull per panel picture
def field(fn, V): return np.concatenate([np.asarray(fn([q[:, 0], q[:, 1], q[:, 2]])).reshape(-1) for q in np.array_split(V.astype(F), max(1, len(V) // 400000 + 1))])
def grad(fn, V, h=.35): return np.stack([field(fn, V + np.eye(3, dtype=F)[i] * h) - field(fn, V - np.eye(3, dtype=F)[i] * h) for i in range(3)], 1) / (2 * h)
def solid(fn, lo, hi, h, tris, snap=2):
    """closed smooth surface with about `tris` triangles, its corners on the exact shape and its normals from the shape itself"""
    V, T, _ = mesh(fn, lo, hi, h)
    for a in (3, 6, 9, 12):   # one pass can stall far above its target (31 Dec 2026: four distances came out nearly alike)
        if len(T) > tris * 1.15: V, T = FS.simplify(V.astype('f4'), T.astype('i4'), target_count=int(tris), agg=a)
    V = V.astype('f8')
    for _ in range(snap): g = grad(fn, V); d = field(fn, V); l = np.maximum((g * g).sum(1), .05); V = V - np.clip(d / l, -h, h)[:, None] * g
    N = grad(fn, V); N /= np.maximum(np.linalg.norm(N, axis=1), 1e-6)[:, None]; A = np.concatenate([V, N], 1)[T]; fn_ = np.cross(A[:, 1, :3] - A[:, 0, :3], A[:, 2, :3] - A[:, 0, :3]); a = np.linalg.norm(fn_, axis=1); A = A[a > 1e-4]; fn_ = fn_[a > 1e-4]
    if ((fn_ * A[..., 3:].mean(1)).sum(1) < 0).mean() > .5: A = A[:, ::-1]
    return np.concatenate([A, np.zeros((*A.shape[:2], 2))], 2)
def cutby(A, val, *tags):
    """cut triangles along val = 0. val(P) -> number per corner. returns triangles, inside flag (val < 0), and the tags carried along"""
    s = val(A.reshape(-1, A.shape[2])).reshape(-1, 3); s = np.where(np.abs(s) < 1e-4, 1e-4, s); neg = s < 0; k = neg.sum(1); out, ins, idx = [A[(k == 0) | (k == 3)]], [k[(k == 0) | (k == 3)] == 3], [np.where((k == 0) | (k == 3))[0]]
    for one in (1, 2):   # one corner alone on its side
        t = np.where(k == one)[0]
        if not len(t): continue
        c = np.argmax(neg[t] if one == 1 else ~neg[t], 1); r = (c[:, None] + np.arange(3)) % 3; B = A[t[:, None], r]; q = s[t[:, None], r]; f1 = (q[:, 0] / (q[:, 0] - q[:, 1]))[:, None]; f2 = (q[:, 0] / (q[:, 0] - q[:, 2]))[:, None]; p = B[:, 0] + (B[:, 1] - B[:, 0]) * f1; w = B[:, 0] + (B[:, 2] - B[:, 0]) * f2
        out += [np.stack([B[:, 0], p, w], 1), np.stack([p, B[:, 1], B[:, 2]], 1), np.stack([p, B[:, 2], w], 1)]; ins += [np.full(len(t), one == 1), np.full(len(t), one != 1), np.full(len(t), one != 1)]; idx += [t] * 3
    A, ins, idx = np.concatenate(out), np.concatenate(ins), np.concatenate(idx); ok = np.linalg.norm(np.cross(A[:, 1, :3] - A[:, 0, :3], A[:, 2, :3] - A[:, 0, :3]), axis=1) > 1e-4; return (A[ok], ins[ok], *[t[idx][ok] for t in tags])
def rim(A, m):
    """border edges of the triangles m, each with its run as the triangle has it"""
    P = A[..., :3]; U, ix = np.unique(np.round(P.reshape(-1, 3), 3), axis=0, return_inverse=True); Q = ix.reshape(-1, 3); q = Q[m]; E = np.concatenate([q[:, [0, 1]], q[:, [1, 2]], q[:, [2, 0]]]); C = np.concatenate([A[m][:, [0, 1]], A[m][:, [1, 2]], A[m][:, [2, 0]]]); code = E.min(1) * len(U) + E.max(1); u, c = np.unique(code, return_counts=True); return C[np.isin(code, u[c == 1]) & (E[:, 0] != E[:, 1])]
def sink(A, m, depth):
    """press the triangles m into the hull by depth and wall the step"""
    e = rim(A, m); A = A.copy(); A[m, :, :3] -= A[m, :, 3:6] * depth; a, b = e[:, 0], e[:, 1]; lo = lambda q: np.concatenate([q[:, :3] - q[:, 3:6] * depth, q[:, 3:]], 1)
    n = np.cross(b[:, :3] - a[:, :3], a[:, 3:6]); n /= np.maximum(np.linalg.norm(n, axis=1), 1e-9)[:, None]; W = np.concatenate([np.stack([a, b, lo(b)], 1), np.stack([a, lo(b), lo(a)], 1)]); W[..., 3:6] = -np.concatenate([n, n])[:, None]
    f = np.cross(W[:, 1, :3] - W[:, 0, :3], W[:, 2, :3] - W[:, 0, :3]); bad = (f * W[:, 0, 3:6]).sum(1) < 0; W[bad] = W[bad][:, ::-1]; return A, W
def skirt(A, depth):   # a rim turned inward along open borders, so two sections at different detail show no black slit
    e = rim(A, np.ones(len(A), bool)); a, b = e[:, 0], e[:, 1]; lo = lambda q: np.concatenate([q[:, :3] - q[:, 3:6] * depth, q[:, 3:]], 1); return np.concatenate([np.stack([b, a, lo(a)], 1), np.stack([b, lo(a), lo(b)], 1)])
def boxuv(A, tile=TILE):
    n = np.cross(A[:, 1, :3] - A[:, 0, :3], A[:, 2, :3] - A[:, 0, :3]); ax = np.abs(n).argmax(1); P = A[..., :3]; u = np.where((ax == 0)[:, None], P[..., 2], P[..., 0]); v = np.where((ax == 1)[:, None], P[..., 2], P[..., 1]); A[..., 6], A[..., 7] = u / tile, v / tile; return A
class Model:
    def __init__(s): s.A, s.k, s.s = [], [], []
    def add(s, A, slot, sect):
        A = np.asarray(A, 'f8').reshape(-1, 3, 8)
        if len(A): s.A.append(A.astype('f4')); s.k += [slot] * len(A) if isinstance(slot, str) else list(slot); s.s += [sect] * len(A) if isinstance(sect, str) else list(sect)
    def get(s): return np.concatenate(s.A), np.array(s.k), np.array(s.s)
def quad(a, b, c, d, n=None, uv=((0, 0), (1, 0), (1, 1), (0, 1))):
    p = np.array([a, b, c, d], float); m = np.cross(p[1] - p[0], p[2] - p[0]); m /= max(1e-12, np.linalg.norm(m)); N = np.tile(m if n is None else n, (4, 1)) if n is None or np.ndim(n) == 1 else np.array(n); q = np.concatenate([p, N, np.array(uv, float)], 1); return q[[0, 1, 2, 0, 2, 3]].reshape(2, 3, 8)
def boxes(c, s, M=None, faces='all', uvs=1 / TILE):   # a plain box, M: 3x3 turn
    c, h = np.array(c, float), np.array(s, float) / 2; E = np.eye(3) if M is None else np.array(M); out = []
    for i in range(3):
        for g in (-1, 1):
            j, k = (i + 1) % 3, (i + 2) % 3; n = E[i] * g; u, v = E[j] * h[j], E[k] * h[k] * g; o = c + n * h[i]; q = quad(o - u - v, o + u - v, o + u + v, o - u + v, uv=np.array([(-h[j], -h[k]), (h[j], -h[k]), (h[j], h[k]), (-h[j], h[k])]) * uvs); out.append(q)
    return np.concatenate(out)
def lathe(p, d, prof, n=32):
    """turned part: from p along d, prof = [(along, radius), ...]"""
    d = np.array(d, float); d /= np.linalg.norm(d); a = np.cross(d, [0, 1, 0] if abs(d[1]) < .9 else [1, 0, 0]); a /= np.linalg.norm(a); b = np.cross(d, a); t = np.linspace(0, 2 * math.pi, n + 1); C = np.cos(t)[:, None] * a + np.sin(t)[:, None] * b; out = []; p = np.array(p, float)
    for (z0, r0), (z1, r1) in zip(prof[:-1], prof[1:]):
        sl = np.array([z1 - z0, r1 - r0], float); sl /= max(1e-9, np.linalg.norm(sl)); N = C * sl[0] - d * sl[1]; P0, P1 = p + d * z0 + C * r0, p + d * z1 + C * r1; mk = lambda P, i, v: np.concatenate([P[i], N[i], np.c_[t[i] / 6.2832 * 4, np.full(len(i), v)]], 1); i, j = np.arange(n), np.arange(1, n + 1)
        out += [np.stack([mk(P0, i, 0), mk(P0, j, 0), mk(P1, j, 1)], 1), np.stack([mk(P0, i, 0), mk(P1, j, 1), mk(P1, i, 1)], 1)]
    A = np.concatenate(out); f = np.cross(A[:, 1, :3] - A[:, 0, :3], A[:, 2, :3] - A[:, 0, :3]); l = np.linalg.norm(f, axis=1); A, f = A[l > 1e-9], f[l > 1e-9]; bad = (f * A[..., 3:6].mean(1)).sum(1) < 0; A[bad] = A[bad][:, ::-1]; return A
def octa(c, r): E = np.array([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], float); T = E[np.array([(0, 2, 4), (2, 1, 4), (1, 3, 4), (3, 0, 4), (2, 0, 5), (1, 2, 5), (3, 1, 5), (0, 3, 5)])]; return np.concatenate([np.array(c) + T * r, T, np.zeros((8, 3, 2))], 2)
def move(A, M=None, p=(0, 0, 0), s=1.0): A = np.array(A); E = np.eye(3) if M is None else np.array(M); A[..., :3] = A[..., :3] @ E.T * s + np.array(p); A[..., 3:6] = A[..., 3:6] @ E.T; return A
def yaw(a): c, s = math.cos(a), math.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def loft(rows, n, p=2.4, ax=1, cap=(False, True), m=None):
    """rings of a rounded section, smooth all over: rows = (along, u, v, a, b), u and v on the two other axes in x, y, z order; m: which share of the turn each ring point takes (default even in angle)"""
    t = np.linspace(0, 2 * np.pi, n + 1) if m is None else np.asarray(m); se = lambda f, a: np.sign(f) * np.abs(f) ** (2 / p) * a; P = np.array([np.stack([np.full(len(t), r[0]), r[1] + se(np.cos(t), r[3]), r[2] + se(np.sin(t), r[4])], 1) for r in rows]); o = [i for i in range(3) if i != ax]; Q = np.empty_like(P); Q[..., ax], Q[..., o[0]], Q[..., o[1]] = P[..., 0], P[..., 1], P[..., 2]
    du = np.empty_like(Q); du[:, 1:-1] = Q[:, 2:] - Q[:, :-2]; du[:, 0] = du[:, -1] = Q[:, 1] - Q[:, -2]; dv = np.gradient(Q, axis=0); N = np.cross(du, dv); N /= np.maximum(np.linalg.norm(N, axis=2), 1e-9)[..., None]; c = np.zeros(3); c[o[0]], c[o[1]] = np.mean([r[1] for r in rows]), np.mean([r[2] for r in rows]); c[ax] = np.mean([r[0] for r in rows]); N *= np.sign((N * (Q - c)).sum())
    G = np.concatenate([Q, N, np.zeros((*Q.shape[:2], 2))], 2); a, b, d, e = G[:-1, :-1], G[:-1, 1:], G[1:, 1:], G[1:, :-1]; A = np.concatenate([np.stack([a, b, d], 2).reshape(-1, 3, 8), np.stack([a, d, e], 2).reshape(-1, 3, 8)])
    for k, on in ((0, cap[0]), (-1, cap[1])):
        if on: q = G[k].copy(); f = np.zeros(3); f[ax] = np.sign(rows[k][0] - rows[k and 0 or 1][0]); q[:, 3:6] = f; mid = q[:-1].mean(0); A = np.concatenate([A, np.stack([np.tile(mid, (len(q) - 1, 1)), q[:-1], q[1:]], 1)])
    f = np.cross(A[:, 1, :3] - A[:, 0, :3], A[:, 2, :3] - A[:, 0, :3]); l = np.linalg.norm(f, axis=1); A, f = A[l > 1e-9], f[l > 1e-9]; bad = (f * A[..., 3:6].mean(1)).sum(1) < 0; A[bad] = A[bad][:, ::-1]; return A

def surf(f, us, vs, turns, slot, depth=None, win=48.0, wrap=True):
    """a surface drawn by numbers: f(u, v) -> points and the middle of the body there; v from 0 to 1 round it. slot(u, v) -> paint of a cell at its middle; depth(u) -> how far that ring is pressed in (give both edges of a groove twice, 1 mm apart).
    The panel picture runs `turns` times round, so its seams meet; Fleet_win rows run round too"""
    us, vs = np.asarray(us, float), np.asarray(vs, float); U, W_ = np.meshgrid(us, vs, indexing='ij'); P, C = f(U, W_); eu, ev = max(1e-3, np.ptp(us) * 1e-5), 1e-5; du = f(U + eu, W_)[0] - f(U - eu, W_)[0]; dv = f(U, W_ + ev)[0] - f(U, W_ - ev)[0]; N = np.cross(du, dv); l = np.linalg.norm(N, axis=2, keepdims=True); R = P - C; N = np.where(l > 1e-12, N / np.maximum(l, 1e-12), 0); s = np.sign((N * R).sum()); N = N * s; q = (l[..., 0] < 1e-12); N[q] = (R / np.maximum(np.linalg.norm(R, axis=2, keepdims=True), 1e-9))[q]
    if depth is not None: P = P - N * depth(U)[..., None]
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(f(us, np.full(len(us), .13))[0], axis=0), axis=1))]; G = np.concatenate([P, N, (np.broadcast_to(L[:, None], U.shape) / TILE)[..., None], (W_ * turns)[..., None]], 2); a, b, c, d = G[:-1, :-1], G[:-1, 1:], G[1:, 1:], G[1:, :-1]; T = np.stack([np.stack([a, b, c], 2), np.stack([a, c, d], 2)], 2).reshape(-1, 3, 8); uc, vc = (us[:-1] + us[1:]) / 2, (vs[:-1] + vs[1:]) / 2; UC, VC = np.meshgrid(uc, vc, indexing='ij'); k = np.array(slot(UC, VC) if callable(slot) else np.full(UC.shape, slot), 'U14').ravel().repeat(2)
    n = np.cross(T[:, 1, :3] - T[:, 0, :3], T[:, 2, :3] - T[:, 0, :3]); l = np.linalg.norm(n, axis=1); ok = l > 1e-6; T, k, n = T[ok], k[ok], n[ok] / l[ok][:, None]; wall = np.abs((n * T[..., 3:6].mean(1)).sum(1)) < .35; bad = (n * T[..., 3:6].mean(1)).sum(1) < 0
    if wall.any() and depth is not None:   # sides of a groove: they face the other side of the groove
        w = np.where(wall)[0]; hi_ = np.array([depth(np.array([us[min(i + 1, len(us) - 1)]]))[0] < depth(np.array([us[i]]))[0] for i in range(len(us) - 1)]); ui = np.repeat(np.repeat(np.arange(len(us) - 1), len(vs) - 1), 2)[ok][w]; t_ = np.repeat((du[:-1, :-1] + du[1:, 1:]).reshape(-1, 3), 2, 0)[ok][w]; face_ = np.where(hi_[ui][:, None], -t_, t_); face_ /= np.maximum(np.linalg.norm(face_, axis=1), 1e-9)[:, None]; T[w, :, 3:6] = face_[:, None]; bad[w] = (n[w] * face_).sum(1) < 0; k[w] = 'Fleet_dark'
    T[bad] = T[bad][:, ::-1]; m = k == 'Fleet_win'
    if m.any(): c = T[m, :, 6].copy(); T[m, :, 6] = T[m, :, 7] / turns * max(1, round(turns * TILE / win)); T[m, :, 7] = c * TILE / 24
    m = k == 'Fleet_rad'; T[m, :, 6:8] *= TILE / 9; return T, k
def steps(marks, n):   # every mark, and n steps in all shared out over the long stretches
    m = np.array(sorted(set(marks)), float); d = (m[-1] - m[0]) / n; o = [m[:1]]
    for a, b in zip(m[:-1], m[1:]): k = max(1, int(round((b - a) / d))); o.append(np.linspace(a, b, k + 1)[1:])
    return np.concatenate(o)
def turned(zs, rs, ax=2, c=(0, 0, 0)):
    r = PC(zs, rs); lo, hi = zs[0], zs[-1]; o = [i for i in range(3) if i != ax]
    def f(u, v): t = v * 2 * np.pi; R = r(np.clip(u, lo, hi)); P = np.zeros((*np.shape(u), 3)); C = P.copy(); P[..., ax] = C[..., ax] = u; P[..., o[0]] = c[o[0]] + R * np.cos(t); P[..., o[1]] = c[o[1]] + R * np.sin(t); C[..., o[0]], C[..., o[1]] = c[o[0]], c[o[1]]; return P, C
    return f
def swept(ax, xs, u, v, a, b, n=2.4):   # as smooth.sweep, drawn by numbers
    g = [PC(xs, np.broadcast_to(np.asarray(w, float), (len(xs),))) for w in (u, v, a, b)]; o = [i for i in range(3) if i != ax]; lo, hi = xs[0], xs[-1]
    def f(s, w): t = w * 2 * np.pi; k = np.clip(s, lo, hi); q = lambda c: np.sign(c) * np.abs(c) ** (2 / n); P = np.zeros((*np.shape(s), 3)); C = P.copy(); P[..., ax] = C[..., ax] = s; C[..., o[0]], C[..., o[1]] = g[0](k), g[1](k); P[..., o[0]] = C[..., o[0]] + g[2](k) * q(np.cos(t)); P[..., o[1]] = C[..., o[1]] + g[3](k) * q(np.sin(t)); return P, C
    return f
def torus(z, R, ra, rb, n=2.3):   # round the z axis; u goes round the ring in turns, v round the tube, 0 outward
    def f(u, v): p, t = u * 2 * np.pi, v * 2 * np.pi; q = lambda c: np.sign(c) * np.abs(c) ** (2 / n); r = R + rb * q(np.cos(t)); P = np.stack([r * np.cos(p), r * np.sin(p), z + ra * q(np.sin(t))], -1); C = np.stack([R * np.cos(p), R * np.sin(p), np.full(np.shape(p), float(z))], -1); return P, C
    return f
