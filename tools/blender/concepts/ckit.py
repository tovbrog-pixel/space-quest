"""Shared kit for the concept ships: lofted hulls, guns, engines, and the two paint schemes. Game frame: metres, y up, bow along -z.
Plating, hatches and pipes come from ../shipkit.py, materials from ../build.py, so a concept wears the same surface as the finished ships."""
import bpy, sys, os, math, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.dirname(HERE))
import shipkit as K
from mounts import hexa, beam, prism
A_ = lambda *a: np.array(a, float)

def loft(rings, caps=True):
    """rings: list of (z, [(x, y), ...]) with the same number of points, each running round the hull; returns outward triangles"""
    R = [np.c_[np.array(p, float), np.full(len(p), z)] if z is not None else np.array(p, float) for z, p in rings]; T = []
    n = len(R[0])
    for a, b in zip(R[:-1], R[1:]):
        m = np.vstack([a, b]).mean(0)
        for i in range(n):
            j = (i + 1) % n; q = [a[i], a[j], b[j], b[i]]
            for t in ((q[0], q[1], q[2]), (q[0], q[2], q[3])): T.append(t)
    if caps:
        for r, s in ((R[0], 1), (R[-1], -1)):
            c = r.mean(0)
            for i in range(n): t = (c, r[i], r[(i + 1) % n]); T.append(t if s > 0 else t[::-1])
    T = np.array(T); nr = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); T = T[np.linalg.norm(nr, axis=1) > 1e-7]
    v = np.einsum('ij,ij->i', T[:, 0], np.cross(T[:, 1], T[:, 2])).sum()   # signed volume sets which way is out
    return T if v > 0 else T[:, ::-1]
def half(pts):
    """right-hand outline from top to keel, mirrored to the left"""
    P = [tuple(p) for p in pts]; L = [(-x, y) for x, y in P[::-1]]; return P + L
def scale2(pts, sx, sy, dx=0, dy=0): return [(x * sx + dx, y * sy + dy) for x, y in pts]
def flip(T): T = np.array(T); T = T * [-1, 1, 1]; return T[:, ::-1]
def tris(part): V, S, L = part; V = np.asarray(V, float); out = []; o = 0; L = list(L); \
    [out.extend([(V[L[o_]], V[L[o_ + i]], V[L[o_ + i + 1]]) for i in range(1, s - 1)]) for o_, s in zip(np.r_[0, np.cumsum(S)[:-1]].tolist(), list(S))]; return np.array(out)
def cyl(p, q, r, n=20, r2=None): return tris(K.gcyl(p, q, r, n, r2))
def box(c, s): c, s = A_(*c), A_(*s) / 2; return hexa([c + s * d for d in ((-1, -1, -1), (1, -1, -1), (1, -1, 1), (-1, -1, 1), (-1, 1, -1), (1, 1, -1), (1, 1, 1), (-1, 1, 1))])
def slab(outline, y0, y1, taper=None, lift=None):
    """a flat wing or plate: outline in (x, z), from y0 to y1; taper shrinks the top about its centre; lift adds height by x"""
    P = np.array(outline, float); c = P.mean(0); Q = P if taper is None else c + (P - c) * taper; f = (lambda x: 0 * x) if lift is None else lift
    a, b = np.c_[P[:, 0], y0 + f(P[:, 0]), P[:, 1]], np.c_[Q[:, 0], y1 + f(Q[:, 0]), Q[:, 1]]; return loft([(None, a), (None, b)])
def turn(T, a, axis=1, c=(0, 0, 0)):
    s, k = math.sin(a), math.cos(a); M = [np.array([[1, 0, 0], [0, k, -s], [0, s, k]]), np.array([[k, 0, s], [0, 1, 0], [-s, 0, k]]), np.array([[k, -s, 0], [s, k, 0], [0, 0, 1]])][axis]; return (np.asarray(T) - c) @ M.T + c

class Ship:
    def __init__(s, name, cfg, liv, pal, up=1.0, raider=None):
        s.name, s.cfg, s.liv, s.pal, s.up, s.raider = name, cfg, liv, pal, up, raider; s.parts = []; s.eng = []; s.text = []; s.smooth = []; s.lamps = []; s.points = []
    def add(s, key, T, plate=False, mirror=False):
        T = np.asarray(T, float); s.parts.append((key, T, plate)); mirror and s.parts.append((key, flip(T), plate)); return s
    def soft(s, key, T, mirror=False): s.smooth.append((key, np.asarray(T, float))); mirror and s.smooth.append((key, flip(T)))
    def nozzle(s, c, r, L, glow, mirror=False, n=28):
        """bell, throat and glow; c is the centre of the mount, thrust along +z"""
        for sx in ((1, -1) if mirror else (1,)):
            x, y, z = c[0] * sx, c[1], c[2]
            prof = [(0.72, 0), (0.80, 0.25), (0.94, 0.6), (1.0, 1.0), (0.93, 1.0), (0.84, 0.6), (0.62, 0.22), (0.0, 0.2)]
            t = np.arange(n) / n * 2 * math.pi; P = [np.c_[x + a * r * np.cos(t), y + a * r * np.sin(t), np.full(n, z + b * L)] for a, b in prof]; T = []
            for a, b in zip(P[:-1], P[1:]):
                for i in range(n): j = (i + 1) % n; T += [(a[i], b[j], b[i]), (a[i], a[j], b[j])]
            T = np.array(T); k = n * 2 * 6; s.soft('nozzle', T[:k]); s.soft(glow, T[k:])
            for f in (0.3, 0.62): s.add('mech', cyl((x, y, z + f * L), (x, y, z + (f + 0.07) * L), r * (0.88 + 0.1 * f + 0.03), n))
            s.eng.append((A_(x, y, z + L), r))
    def turret(s, c, k, up=1, guns=2, L=3.0, yaw=0.0, key='hullA', dark='dark'):
        """an armoured gunhouse k metres in half width, barrels toward the bow"""
        P = half([(0.62, 1), (0.95, 0.45), (1.0, 0.05)]); Q = []
        body = loft([(z * k, [(x * k * a, max(y, 0.0) * 0.72 * k * b) for x, y in P]) for z, a, b in ((-1.25, 0.72, 0.5), (-0.75, 0.95, 0.95), (0.7, 1.0, 1.0), (1.15, 0.8, 0.8))]); Q.append((key, body, k > 5)); Q.append((dark, cyl((0, -0.35 * k, 0), (0, 0.12 * k, 0), 0.72 * k, 24), False))
        for i in range(guns):
            x = (i - (guns - 1) / 2) * 0.62 * k; y = 0.33 * k; Q += [('gun', cyl((x, y, -1.0 * k), (x, y, -L * k), 0.105 * k, 12, 0.08 * k), False), ('gun', cyl((x, y, -1.0 * k), (x, y, -1.75 * k), 0.17 * k, 12), False), (dark, cyl((x, y, -(L - 0.32) * k), (x, y, -L * k), 0.135 * k, 12), False)]
        for kk, T, pl in Q: T = T * [1, up, 1]; T = T[:, ::-1] if up < 0 else T; s.add(kk, turn(T, yaw) + A_(*c), pl)
    def cells(s, c, nx, nz, w):   # launch cells flush in the deck
        s.add('dark', box((c[0], c[1], c[2]), (nx * w * 1.15 + w * 0.5, w * 0.5, nz * w * 1.15 + w * 0.5)))
        for i in range(nx):
            for j in range(nz): s.add('hullC', box((c[0] + (i - (nx - 1) / 2) * w * 1.15, c[1] + 0.32 * w, c[2] + (j - (nz - 1) / 2) * w * 1.15), (w, 0.2 * w, w)))
    def windows(s, c, w, h, n, rows=1, glow='litW1', d=0.6, axis='x', out=-1):
        """a real band of panes in a dark frame; faces -z (axis x) or +-x (axis z)"""
        s.add('dark', box(c, (w, h, d) if axis == 'x' else (d, h, w)))
        for r in range(rows):
            for i in range(n):
                a = (i + 0.5) / n * w * 0.94 - 0.47 * w; y = c[1] + ((r + 0.5) / rows - 0.5) * h * 0.86; pw, ph = 0.94 * w / n * 0.76, 0.86 * h / rows * 0.66; e = 0.05 * min(1, d) + d / 2
                s.add(glow if (i * 7 + r * 3) % 5 else 'glassOff', box((c[0] + a, y, c[2] + out * e), (pw, ph, 0.06 * h)) if axis == 'x' else box((c[0] + out * e, y, c[2] + a), (0.06 * h, ph, pw)))
    def label(s, txt, c, n, u, h, key='letter'): s.text.append((txt, A_(*c), A_(*n), A_(*u), h, key))
