"""Turns the game's own ship meshes into high-detail ones: every large hull face gets real armour plates with gaps and bevels,
painted plates and bands from the ship's livery, framed cabin windows on the game's window grid, and small working hardware
(hatches, vents, pipe runs, sensors, handrails, floodlights). Works in the game's frame: metres, y up, bow along -z (Shilo's spine along x)."""
import json, math, os, sys
import numpy as np
from shapely.geometry import Polygon, box as sbox
from shapely.ops import unary_union
from shapely import affinity
from mathutils.bvhtree import BVHTree
from mathutils import Vector

class Acc:
    """Collects faces by material key; every part is (vertices, face sizes, loop indices)."""
    def __init__(s): s.d = {}
    def add(s, mat, V, sizes, loops, smooth=False):
        e = s.d.setdefault((mat, smooth), [[], [], [], 0]); e[0].append(np.asarray(V, 'f4')); e[1].append(np.asarray(sizes, 'i4')); e[2].append(np.asarray(loops, 'i4') + e[3]); e[3] += len(V)
    def merged(s): return {k: (np.concatenate(e[0]), np.concatenate(e[1]), np.concatenate(e[2])) for k, e in s.d.items()}
    def tris(s): return sum(int((np.concatenate(e[1]) - 2).sum()) for e in s.d.values())

BOXF = np.array([0, 3, 2, 1, 4, 5, 6, 7, 0, 1, 5, 4, 1, 2, 6, 5, 2, 3, 7, 6, 3, 0, 4, 7])
def gbox(c, s, taper=1.0):
    x, y, z = c; a, b, h = s[0] / 2, s[1] / 2, s[2]; t = taper
    return (np.array([[x - a, y - b, z], [x + a, y - b, z], [x + a, y + b, z], [x - a, y + b, z], [x - a * t, y - b * t, z + h], [x + a * t, y - b * t, z + h], [x + a * t, y + b * t, z + h], [x - a * t, y + b * t, z + h]]), [4] * 6, BOXF)
def gcyl(p, q, r, n=10, r2=None, caps=True):
    p, q = np.array(p, float), np.array(q, float); d = q - p; d /= np.linalg.norm(d); a = np.cross(d, [0, 0, 1.0]) if abs(d[2]) < 0.9 else np.cross(d, [1.0, 0, 0]); a /= np.linalg.norm(a); b = np.cross(d, a); r2 = r if r2 is None else r2
    t = np.arange(n) / n * 2 * math.pi; ring = np.cos(t)[:, None] * a + np.sin(t)[:, None] * b; V = np.vstack([p + ring * r, q + ring * r2]); L = []; S = []
    for i in range(n): j = (i + 1) % n; L += [i, j, n + j, n + i]; S.append(4)
    if caps: L += list(range(n - 1, -1, -1)) + list(range(n, 2 * n)); S += [n, n]
    return V, S, L
def gdome(c, r, n=14, m=5, sq=1.0):
    V = [[c[0] + r * math.cos(j / m * math.pi / 2) * math.cos(i / n * 2 * math.pi), c[1] + r * math.cos(j / m * math.pi / 2) * math.sin(i / n * 2 * math.pi), c[2] + sq * r * math.sin(j / m * math.pi / 2)] for j in range(m) for i in range(n)] + [[c[0], c[1], c[2] + sq * r]]
    L, S = [], []
    for j in range(m - 1):
        for i in range(n): k = (i + 1) % n; L += [j * n + i, j * n + k, (j + 1) * n + k, (j + 1) * n + i]; S.append(4)
    for i in range(n): L += [(m - 1) * n + i, (m - 1) * n + (i + 1) % n, m * n]; S.append(3)
    return np.array(V), S, L

# ---------- small hardware. Each returns parts in a face frame: x along the plate, y across it, z out of the hull; k is the ship's detail scale ----------
def g_hatch(R, k):
    w, d = R.uniform(2, 4) * k, R.uniform(2, 5) * k; return [('hullC', gbox((0, 0, 0), (w * 1.25, d * 1.25, 0.18 * k)), 0), ('hullA', gbox((0, 0, 0.18 * k), (w, d, 0.22 * k), 0.92), 0), ('mech', gbox((w * 0.3, 0, 0.4 * k), (0.25 * k, d * 0.4, 0.18 * k)), 0)]
def g_vent(R, k):
    w, d, n = R.uniform(5, 11) * k, R.uniform(2.5, 5) * k, int(R.integers(6, 12)); P = [('dark', gbox((0, 0, 0), (w, d, 0.12 * k)), 0)]
    for s in (-1, 1): P += [('hullC', gbox((0, s * d / 2, 0), (w + 0.6 * k, 0.45 * k, 0.8 * k)), 0), ('hullC', gbox((s * w / 2, 0, 0), (0.45 * k, d + 0.4 * k, 0.8 * k)), 0)]
    for i in range(n): P.append(('mech', gbox((-w / 2 + (i + 0.5) * w / n, 0, 0.1 * k), (w / n * 0.35, d, 0.5 * k)), 0))
    return P
def g_boxes(R, k):
    P = []
    for _ in range(int(R.integers(3, 8))): P.append((R.choice(['hullA', 'hullC', 'mech', 'hullC', 'dark']), gbox((R.uniform(-4, 4) * k, R.uniform(-3, 3) * k, 0), (R.uniform(1, 4.5) * k, R.uniform(1, 3.5) * k, R.uniform(0.6, 2.6) * k), R.uniform(0.8, 1)), 0))
    return P
def g_pipes(R, k):
    n, L, r = int(R.integers(2, 6)), R.uniform(10, 34) * k, R.uniform(0.22, 0.5) * k; P = []; z = r * 1.9
    for i in range(n):
        y = (i - (n - 1) / 2) * r * 3; m = R.choice(['mech', 'mech', 'copper', 'dark']); a = -L / 2 + R.uniform(0, 0.1) * L; b = L / 2 - R.uniform(0, 0.25) * L
        P += [(m, gcyl((a, y, z), (b, y, z), r, 8, caps=False), 1), (m, gcyl((a, y, z + r * 0.2), (a, y, -0.2), r * 1.15, 8), 1), (m, gcyl((b, y, z + r * 0.2), (b, y, -0.2), r * 1.15, 8), 1)]
    for x in np.arange(-L * 0.36, L * 0.36, 5 * k): P.append(('dark', gbox((x, 0, 0), (0.5 * k, n * r * 3.2, z + r * 1.25)), 0))
    return P
def g_tank(R, k):
    r, L = R.uniform(1, 2) * k, R.uniform(5, 11) * k; P = [('hullC', gcyl((-L / 2, 0, r * 1.2), (L / 2, 0, r * 1.2), r, 16), 1)]
    for x in (-0.36, 0, 0.36): P.append(('mech', gcyl((x * L - 0.2 * k, 0, r * 1.2), (x * L + 0.2 * k, 0, r * 1.2), r * 1.08, 16), 0))
    for x in (-0.36, 0.36): P.append(('dark', gbox((x * L, 0, 0), (0.6 * k, r * 1.8, r)), 0))
    P.append(('mech', gcyl((L * 0.5, 0, r * 1.2), (L * 0.5 + 1.2 * k, 0, r * 1.2), r * 0.35, 8), 1)); return P
def g_dome(R, k):
    r = R.uniform(1.0, 2.2) * k; return [('dark', gcyl((0, 0, 0), (0, 0, r * 0.45), r * 1.12, 18), 1), ('hullC', gdome((0, 0, r * 0.45), r), 1)]
def g_mast(R, k):
    h, P = R.uniform(9, 24) * k, []; P.append(('dark', gbox((0, 0, 0), (2 * k, 2 * k, 1.2 * k), 0.7), 0)); P.append(('mech', gcyl((0, 0, 1 * k), (0, 0, h), 0.3 * k, 6, 0.1 * k), 1))
    for i in range(int(R.integers(2, 5))): z = h * R.uniform(0.35, 0.95); w = R.uniform(1.5, 4) * k; P.append(('mech', gbox((0, 0, z), (w, 0.2 * k, 0.2 * k)), 0))
    if R.random() < 0.5: P.append(('lampR', gdome((0, 0, h), 0.45 * k, 8, 3), 1))
    return P
def g_fins(R, k):
    n, w, d, P = int(R.integers(7, 15)), R.uniform(0.7, 1.1) * k, R.uniform(4, 9) * k, []; P.append(('hullC', gbox((0, 0, 0), (n * w + 0.8 * k, d + 0.6 * k, 0.3 * k)), 0))
    for i in range(n): P.append(('mech', gbox(((i - (n - 1) / 2) * w, 0, 0.3 * k), (w * 0.22, d, 1.3 * k)), 0))
    return P
def g_rail(R, k):
    L, P = R.uniform(14, 40) * k, []; k2 = max(k, 0.6)
    for z in (0.6, 1.15): P.append(('rail', gbox((0, 0, z * k2), (L, 0.09, 0.09)), 0))
    for x in np.arange(-L / 2, L / 2 + 0.1, 2.4): P.append(('rail', gbox((x, 0, 0), (0.1, 0.1, 1.2 * k2)), 0))
    P.append(('dark', gbox((0, -1.1 * k2, 0), (L, 2 * k2, 0.12)), 0)); return P
def g_dish(R, k):
    r = R.uniform(2.5, 5.5) * k; P = [('dark', gcyl((0, 0, 0), (0, 0, r * 0.9), r * 0.22, 10), 1)]; prof = [(0.05, 0.0), (0.45, 0.08), (0.8, 0.26), (1.0, 0.45)]; n = 22; tilt = R.uniform(0.3, 0.9); ct, st = math.cos(tilt), math.sin(tilt)
    V = [[a * r * math.cos(t), a * r * math.sin(t), b * r + 0] for a, b in prof for t in np.arange(n) / n * 2 * math.pi]; V = np.array(V); V = V @ np.array([[1, 0, 0], [0, ct, st], [0, -st, ct]]); V[:, 2] += r * 0.95; L = []
    for j in range(len(prof) - 1):
        for i in range(n): q = (i + 1) % n; L += [j * n + i, j * n + q, (j + 1) * n + q, (j + 1) * n + i]
    P.append(('white', (V, [4] * (n * (len(prof) - 1)), L), 1)); return P
def g_well(R, k, w, d):
    """machinery left open to view where a plate is missing"""
    P = [('black', gbox((0, 0, -0.02), (w, d, 0.05)), 0)]; r = 0.35 * k
    for _ in range(int(3 + w * d / (22 * k * k))):
        t = R.random(); x, y = R.uniform(-0.42, 0.42) * w, R.uniform(-0.42, 0.42) * d
        if t < 0.45: L = R.uniform(0.2, 0.7) * w; a, b = max(-w * 0.47, x - L / 2), min(w * 0.47, x + L / 2); P.append((R.choice(['mech', 'copper', 'dark']), gcyl((a, y, r), (b, y, r), r * R.uniform(0.5, 1.1), 8), 1))
        elif t < 0.65: L = R.uniform(0.3, 0.9) * d; a, b = max(-d * 0.47, y - L / 2), min(d * 0.47, y + L / 2); P.append((R.choice(['mech', 'dark']), gcyl((x, a, r * 1.4), (x, b, r * 1.4), r * R.uniform(0.4, 0.9), 8), 1))
        else: P.append((R.choice(['dark', 'mech', 'hullC']), gbox((x, y, 0), (R.uniform(0.8, 3) * k, R.uniform(0.8, 2.4) * k, R.uniform(0.3, 0.9) * k), 0.9), 0))
    return P
GREEB = [(g_hatch, 3), (g_vent, 0.9), (g_boxes, 2), (g_pipes, 3.2), (g_tank, 0.9), (g_dome, 0.45), (g_fins, 0.7), (g_rail, 1.6), (g_dish, 0.25), (g_mast, 0.5)]
GW = np.array([w for _, w in GREEB]); GW = GW / GW.sum()

def load(path, name):
    j = json.load(open(f'{path}/{name}.json')); j['buf'] = np.fromfile(f'{path}/{name}.f32', 'f4'); return j
def arr(j, r, k, w, n=None): return None if r.get(k) is None else j['buf'][r[k]:r[k] + (n or r['n']) * w].reshape(-1, w)

def patches(T, NV, minA, minW):
    """flat regions of a triangle soup: triangles that share an edge and a plane. Yields (normal, u, v, polygon in u,v, d, smooth)"""
    n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); A = np.linalg.norm(n, axis=1); ok = A > 1e-4; T, n, NV = T[ok], n[ok] / A[ok][:, None], NV[ok]
    smooth = (np.einsum('tij,tj->ti', NV, n) < 0.9999).any(1); K = np.round(T * 50).astype('i8'); ids = {}; vid = np.array([[ids.setdefault(tuple(p), len(ids)) for p in t] for t in K]); edges = {}; par = np.arange(len(T))
    def f(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    for i, t in enumerate(vid):
        for a, b in ((0, 1), (1, 2), (2, 0)):
            e = (min(t[a], t[b]), max(t[a], t[b]))
            for o in edges.get(e, ()):
                if n[o] @ n[i] > 0.99995 and abs(n[i] @ (T[o][0] - T[i][0])) < 0.05: par[f(o)] = f(i)
            edges.setdefault(e, []).append(i)
    grp = {}
    for i in range(len(T)): grp.setdefault(f(i), []).append(i)
    for g in grp.values():
        area = 0.5 * np.linalg.norm(np.cross(T[g][:, 1] - T[g][:, 0], T[g][:, 2] - T[g][:, 0]), axis=1).sum()
        if area < minA: continue
        yield n[g[0]], T[g], area, bool(smooth[g[0]])

def inset(P, b):
    a, c = np.roll(P, 1, 0), np.roll(P, -1, 0); e0, e1 = P - a, c - P; e0 = e0 / np.linalg.norm(e0, axis=1)[:, None]; e1 = e1 / np.linalg.norm(e1, axis=1)[:, None]
    n0, n1 = np.c_[-e0[:, 1], e0[:, 0]], np.c_[-e1[:, 1], e1[:, 0]]; m = n0 + n1; return P + m * (b / np.maximum(0.35, 1 + (n0 * n1).sum(1)))[:, None]
def clean(p):
    p = p.simplify(0.05); 
    if p.is_empty or p.geom_type != 'Polygon' or p.interiors or p.area < 1: return None
    P = np.array(p.exterior.coords)[:-1]; x, y = P[:, 0], P[:, 1]
    if (x * np.roll(y, -1) - y * np.roll(x, -1)).sum() < 0: P = P[::-1]
    return P[np.linalg.norm(P - np.roll(P, 1, 0), axis=1) > 0.05]
def polys(g): return [x for x in ([g] if g.geom_type == "Polygon" else getattr(g, "geoms", [])) if x.geom_type == "Polygon" and not x.is_empty and x.area > 0.5]

class Detail:
    def __init__(s, acc, liv, ax, rows, widths, k, seed, avoid):
        s.acc, s.liv, s.ax, s.rows, s.widths, s.k, s.R, s.avoid = acc, liv, ax, rows, widths, k, np.random.default_rng(seed), avoid; s.todo, s.wins, s.lamps, s.cells = [], [], [], {}
    def paint(s, C):
        """which paint a plate takes: the livery's own blocks, a few tones of the hull, and the second paint"""
        L, W = (C[0], C[2]) if s.ax else (C[2], C[0]); q = s.liv['liv'][0]; c = (round(L / q / 1.3 + 0.37 * round(C[1] * 1.7 / q)), round(C[1] * 1.7 / q), round(W / q), abs(C[0]) > 1)
        if c not in s.cells: s.cells[c] = s.R.random()
        r = s.cells[c]; return 'hullB' if r < s.liv['liv'][1] else 'hullC' if r < s.liv['liv'][1] + 0.3 else 'hullA'
    def face(s, n, T, area, dark):
        A = np.array([1.0, 0, 0] if s.ax else [0, 0, 1.0]); u = A - n * (A @ n)
        if np.linalg.norm(u) < 0.35: u = np.array([0, 1.0, 0]) - n * n[1]; u = np.cross(u, n)
        u /= np.linalg.norm(u); v = np.cross(n, u); d = T[0][0] @ n; UV = np.stack([T @ u, T @ v], -1); P = unary_union([Polygon(t).buffer(0.01) for t in UV]).buffer(-0.01)
        for reg in polys(P):
            x0, y0, x1, y1 = reg.bounds; mw = 2 * reg.area / max(1e-6, reg.length / 2)
            if min(x1 - x0, y1 - y0) < 5 * s.k or reg.area < 40 * s.k * s.k: continue
            s.region(reg, n, u, v, d, dark)
    def bands(s, reg, n, u, v, d):
        """splits a face along the livery's painted bands"""
        out, rest = [], reg
        if s.liv is None: return [(reg, False)]
        iL, iW = (0, 2) if s.ax else (2, 0); x0, y0, x1, y1 = reg.bounds
        for cen, hw, sl, on in s.liv['band']:
            if hw <= 0 or on <= 0: continue
            for sg in (-1, 1):   # L + |W| * slope = centre, one side of the ship at a time
                g = np.array([u[iL] + sg * sl * u[iW], v[iL] + sg * sl * v[iW]]); c0 = d * (n[iL] + sg * sl * n[iW]) - cen; gl = np.linalg.norm(g)
                if gl < 0.05: continue
                p0 = -c0 * g / gl ** 2; t = np.array([-g[1], g[0]]) / gl; q = g / gl * hw / gl; B = 6000; strip = Polygon([p0 + q + t * B, p0 + q - t * B, p0 - q - t * B, p0 - q + t * B])
                gw = np.array([u[iW], v[iW]]) * sg; w0 = d * n[iW] * sg; wl = np.linalg.norm(gw)
                if wl > 0.05: h0 = -w0 * gw / wl ** 2; tt = np.array([-gw[1], gw[0]]) / wl; gg = gw / wl; strip = strip.intersection(Polygon([h0 + tt * B, h0 - tt * B, h0 - tt * B + gg * B, h0 + tt * B + gg * B]))
                elif w0 < 0: continue
                hit = rest.intersection(strip)
                if hit.area > 4: out += [(x, True) for x in polys(hit)]; rest = rest.difference(strip.buffer(0.01))
        return out + [(x, False) for x in polys(rest)]
    def region(s, reg, n, u, v, d, dark):
        k, R = s.k, s.R; O = n * d; small = min(reg.bounds[2] - reg.bounds[0], reg.bounds[3] - reg.bounds[1]) < 26 * k; f = 0.6 if small else 1.0
        inwin = None
        if s.liv and not dark and abs(n[1]) < 0.4:
            iL = 0 if s.ax else 2
            for (a, b, c, e) in s.liv['box']:
                if b <= a or abs(v[1]) < 0.7 or abs(u[iL]) < 0.2: 
                    if b <= a or abs(v[1]) < 0.7: continue
                    if not (c <= d * n[iL] <= e): continue
                    xs = (-1e5, 1e5)
                else: xs = sorted(((c - d * n[iL]) / u[iL], (e - d * n[iL]) / u[iL]))
                ys = sorted(((a - d * n[1]) / v[1], (b - d * n[1]) / v[1])); z = sbox(xs[0], ys[0], xs[1], ys[1]).intersection(reg)
                if z.area > 30: inwin = z if inwin is None else inwin.union(z)
        for part, band in (s.bands(reg, n, u, v, d) if not dark else [(reg, False)]):
            for zone, win in ([(part, False)] if inwin is None else [(x, False) for x in polys(part.difference(inwin.buffer(0.01)))] + [(x, True) for x in polys(part.intersection(inwin))]):
                s.plates(zone, n, u, v, O, dark, band, win, f)
                if win: s.windows(zone, n, u, v, O, d)
    def plates(s, zone, n, u, v, O, dark, band, win, f):
        k, R = s.k, s.R; x0, y0, x1, y1 = zone.bounds; y = y0
        while y < y1 - 0.2:
            h = R.uniform(*s.rows) * f * (0.75 if win else 1); h = y1 - y if y1 - y - h < s.rows[0] * f * 0.6 else h; x = x0 - R.uniform(0, s.widths[0])
            while x < x1:
                w = R.uniform(*s.widths) * f
                if h > s.rows[0] * f * 1.3 and R.random() < 0.18: cut = [(y, h * 0.5), (y + h * 0.5, h * 0.5)]
                else: cut = [(y, h)]
                for yy, hh in cut:
                    cell = sbox(x, yy, x + w, yy + hh)
                    if not cell.intersects(zone): continue
                    for q in polys(cell.intersection(zone).buffer(-0.15 * k ** 0.5, join_style=2)):
                        P = clean(q)
                        if P is None or len(P) < 3 or q.area < 2.5 * k * k: continue
                        s.plate(P, q, n, u, v, O, dark, band, win)
                x += w
            y += h
    def plate(s, P, q, n, u, v, O, dark, band, win):
        k, R = s.k, s.R; c = np.array(q.centroid.coords[0]); C = O + u * c[0] + v * c[1]; bx = q.bounds; w, d = bx[2] - bx[0], bx[3] - bx[1]; rect = q.area > 0.96 * w * d
        if rect and not win and not band and w > 6 * k and d > 4 * k and w * d < 420 * k * k and R.random() < (0.03 if dark else 0.006): s.todo.append(('well', C, n, u, v, w, d)); return
        h = 0.45 * k if win else R.choice([0.3, 0.45, 0.6, 0.95], p=[0.3, 0.35, 0.25, 0.1]) * k * R.uniform(0.9, 1.1); b = min(0.22 * k, 0.12 * min(w, d)); Q = inset(P, b); m = len(P); I = np.arange(m); J = (I + 1) % m
        W = lambda A, z: O + A[:, :1] * u + A[:, 1:] * v + n * z
        V = np.vstack([W(P, -0.05), W(P, h - b), W(Q, h)]); key = getattr(s, 'key', None) or 'trim' if band or getattr(s, 'key', None) else ('dark' if R.random() < 0.8 else 'darkB') if dark else s.paint(C) if s.liv else ('hullA' if R.random() < 0.72 else 'hullC')
        s.acc.add(key, V, [4] * m + [m], np.r_[np.c_[I, J, m + J, m + I].ravel(), 2 * m + I]); s.acc.add('worn' if not dark else 'wornD', V, [4] * m, np.c_[m + I, m + J, 2 * m + J, 2 * m + I].ravel())
        if not win and w > 5 * k and d > 3.5 * k: s.todo.append(('plate', C + n * h, n, u, v, w, d))
    def windows(s, zone, n, u, v, O, d):
        gx, gy, lit, br = s.liv['win']; x0, y0, x1, y1 = zone.bounds; R = s.R; vy = abs(v[1]); gy = gy / vy; H = 0.45 * s.k; from shapely.prepared import prep; zz = prep(zone.buffer(-0.45 * gx))
        for j in range(int(y0 // gy), int(y1 // gy) + 1):
            if R.random() > 0.66: continue
            for b in range(int(x0 // (gx * 11)), int(x1 // (gx * 11)) + 1):
                if R.random() > 0.64: continue
                for i in range(11):
                    x, y = (b * 11 + i + 0.5) * gx, (j + 0.5) * gy
                    if not zz.contains(sbox(x - 0.1, y - 0.1, x + 0.1, y + 0.1)): continue
                    s.window(O + u * x + v * y + n * H, n, u, v, gx * 0.6, gy * 0.36, R.random() < lit)
    def window(s, C, n, u, v, w, h, lit, warm=0.78, frame='dark'):
        """a pane set back in a raised frame"""
        t = 0.16 * min(w, h) + 0.05; z = 0.22 * s.k ** 0.5 + 0.08; F = np.stack([u, v, n]); a, b = w / 2, h / 2
        V = np.array([[-a - t, -b - t, -0.1], [a + t, -b - t, -0.1], [a + t, b + t, -0.1], [-a - t, b + t, -0.1], [-a - t, -b - t, z], [a + t, -b - t, z], [a + t, b + t, z], [-a - t, b + t, z], [-a, -b, z], [a, -b, z], [a, b, z], [-a, b, z], [-a, -b, 0.03], [a, -b, 0.03], [a, b, 0.03], [-a, b, 0.03]]); L = []
        for o in (0, 4, 8):
            for i in range(4): L += [o + i, o + (i + 1) % 4, o + 4 + (i + 1) % 4, o + 4 + i]
        s.acc.add(frame, V @ F + C, [4] * 12, L); key = 'glassOff' if not lit else ('litW%d' % s.R.integers(3) if s.R.random() < warm else 'litC'); s.acc.add(key, V[12:] @ F + C, [4], [0, 1, 2, 3])
    def hardware(s, bvh, density, lampn):
        """places hatches, pipes and sensors in clusters, only where nothing of the ship stands in front"""
        R, k = s.R, s.k; ph = R.uniform(0, 6, 6); free = []
        for kind, C, n, u, v, w, d in s.todo:
            if kind == 'well':
                F = np.stack([u, v, n])
                for m, (V, S, L), sm in g_well(R, k, w, d): s.acc.add(m, np.asarray(V) @ F + C, S, L, bool(sm))
                continue
            q = C / (170 * k); f = 0.5 + 0.25 * (math.sin(q[0] * 2.1 + ph[0]) + math.sin(q[1] * 3.3 + q[2] * 1.7 + ph[1])) + 0.2 * math.sin(q[2] * 2.7 + q[0] * 1.2 + ph[2]); p = density * max(0.12, f) * min(2.5, w * d / (110 * k * k))
            cnt = int(p) + (R.random() < p % 1)
            if not cnt: continue
            hit = bvh.ray_cast(Vector(C + n * 0.06), Vector(n), 14 * k)[0]
            if hit is not None: continue
            if s.avoid is not None and len(s.avoid) and np.min(np.linalg.norm(s.avoid - C, axis=1)) < 9 * k: continue
            free.append((C, n, u, v, w, d))
            for _ in range(min(cnt, 3)):
                g = GREEB[R.choice(len(GREEB), p=GW)][0]
                if g is g_mast and n[1] < 0.6: g = g_hatch
                parts = g(R, k); allv = np.vstack([np.asarray(q[1][0])[:, :2] for q in parts]); a, b = np.abs(allv).max(0); rot = R.random() < 0.3
                if rot: a, b = b, a
                sc = min(1.0, 0.47 * w / a, 0.47 * d / b)
                if sc < 0.45: continue
                o = C + u * R.uniform(-1, 1) * max(0, w / 2 - a * sc) + v * R.uniform(-1, 1) * max(0, d / 2 - b * sc); U, W = (v, -u) if rot else (u, v); F = np.stack([U, W, n]) * sc
                for m, (V, S, L), sm in parts: s.acc.add(m, np.asarray(V) @ F + o, S, L, bool(sm))
        # floodlights: a hooded lamp on a short arm, washing the plates beside it
        for i in R.permutation(len(free))[:lampn]:
            C, n, u, v, w, d = free[i]; F = np.stack([u, v, n]); o = C + v * d * 0.42; D = -v * 0.72 - n * 0.69; h = 3.6 * k
            for m, (V, S, L), sm in [('mech', gcyl((0, 0, 0), (0, 0, h), 0.16 * k, 6), 0), ('dark', gbox((0, -0.5 * k, h - 0.2 * k), (1.8 * k, 1.5 * k, 0.6 * k), 0.8), 0), ('lampW', gbox((0, -0.55 * k, h - 0.32 * k), (1.4 * k, 1.0 * k, 0.1 * k)), 0)]: s.acc.add(m, np.asarray(V) @ F + o, S, L)
            s.lamps.append((o + n * (h - 0.6 * k) - v * 0.9 * k, D))
