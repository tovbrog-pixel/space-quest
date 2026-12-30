"""The proposed new Mitzpe, built from code in metres. x east, y north (the game's -z), z up; the ground is z = 0. Pads, mass driver, mine, dishes and approach keep the game's places.
build(bpy, sc) adds everything to the scene and returns the root. python3 newbase.py <out.blend> saves it alone. Mitzpe means lookout, so a tower leads the design."""
import math, sys
import numpy as np
G = {}; RG = np.random.default_rng(18); PI2 = 2 * math.pi
def add(m, V, F):
    g = G.setdefault(m, [[], [], 0]); V = np.asarray(V, 'f4'); g[0].append(V); g[1].extend([tuple(i + g[2] for i in f) for f in F]); g[2] += len(V)
def box(m, x, y, z, sx, sy, sz, a=0.0, tx=1.0, ty=1.0):   # centre x y, base z, full sizes, turn, top scale
    c, s = math.cos(a), math.sin(a); V = []
    for k, (qx, qy) in ((0, (1, 1)), (1, (tx, ty))):
        for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1)): p, q = u * sx / 2 * qx, v * sy / 2 * qy; V.append((x + p * c - q * s, y + p * s + q * c, z + k * sz))
    add(m, V, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
def lathe(m, x, y, pr, n=48, a0=0.0, a1=PI2, cap=False):   # pr: (radius, z) from the bottom outside to the top
    full = abs(a1 - a0 - PI2) < 1e-6; k = n if full else n + 1; A = a0 + (a1 - a0) * np.arange(k) / n; V = [(x + r * math.cos(t), y + r * math.sin(t), z) for r, z in pr for t in A]; F = []
    for j in range(len(pr) - 1):
        for i in range(n): b = (i + 1) % k; F.append((j * k + i, j * k + b, (j + 1) * k + b, (j + 1) * k + i))
    if cap: F.append(tuple((len(pr) - 1) * k + i for i in range(k)))
    add(m, V, F)
def rod(m, p, q, r, r2=None, n=8):
    p, q = np.array(p, float), np.array(q, float); d = q - p; L = np.linalg.norm(d)
    if L < 1e-6: return
    d /= L; a = np.cross(d, [0, 0, 1.0] if abs(d[2]) < 0.9 else [1.0, 0, 0]); a /= np.linalg.norm(a); b = np.cross(d, a); r2 = r if r2 is None else r2; t = np.arange(n) / n * PI2; ring = np.cos(t)[:, None] * a + np.sin(t)[:, None] * b
    add(m, np.concatenate([p + ring * r, q + ring * r2]), [((i + 1) % n, i, n + i, n + (i + 1) % n) for i in range(n)] + [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))])
def pipe(m, pts, r, n=8):
    for a, b in zip(pts[:-1], pts[1:]): rod(m, a, b, r, n=n); 
def lamp(m, x, y, z, s=0.6): box(m, x, y, z, s, s, s)
def truss(m, p, q, w, bay, r):   # square lattice boom
    p, q = np.array(p, float), np.array(q, float); d = q - p; L = np.linalg.norm(d); d /= L; a = np.cross(d, [0, 0, 1.0] if abs(d[2]) < 0.9 else [1.0, 0, 0]); a /= np.linalg.norm(a); b = np.cross(d, a); n = max(1, round(L / bay)); C = [(a * i + b * j) * w / 2 for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    for c in C: rod(m, p + c, q + c, r, n=6)
    for k in range(n):
        s, e = p + d * L * k / n, p + d * L * (k + 1) / n
        for i in range(4): rod(m, s + C[i], s + C[(i + 1) % 4], r * 0.6, n=5); rod(m, s + C[i], e + C[(i + 1) % 4], r * 0.6, n=5)
def win(x, y, z, a, w, h, on=0.55):   # one framed window on a wall facing angle a
    box('dark', x, y, z - 0.25, 0.5, w + 0.5, h + 0.5, a); r = RG.random(); box(('winW' if RG.random() < 0.72 else 'winC') if r < on else 'winO', x + math.cos(a) * 0.12, y + math.sin(a) * 0.12, z, 0.5, w, h, a)
def winwall(x, y, z, a, W, rows, w=2.0, h=1.7, gx=3.4, gz=3.6, on=0.55):
    n = int((W - 2) / gx)
    for r in range(rows):
        for i in range(n): o = (i - (n - 1) / 2) * gx; win(x - math.sin(a) * o, y + math.cos(a) * o, z + r * gz, a, w, h, on)
def block(x, y, z, sx, sy, sz, a, m='white', on=0.5):   # building part: plinth, panel seams, windows on four sides, roof kit
    box(m, x, y, z, sx, sy, sz, a); box('dark', x, y, z, sx + 0.8, sy + 0.8, 1.0, a); box('dark', x, y, z + sz - 0.5, sx + 0.7, sy + 0.7, 0.8, a); c, s = math.cos(a), math.sin(a); rows = max(1, int((sz - 1.6) / 3.6))
    for u, W, D in ((0, sy, sx), (math.pi / 2, sx, sy), (math.pi, sy, sx), (-math.pi / 2, sx, sy)): t = a + u; winwall(x + math.cos(t) * D / 2, y + math.sin(t) * D / 2, z + 2.0, t, W, rows, on=on)
    for _ in range(int(sx * sy / 90) + 1): u, v = RG.uniform(-0.36, 0.36) * sx, RG.uniform(-0.36, 0.36) * sy; box(RG.choice(['dark', 'grey', 'white']), x + u * c - v * s, y + u * s + v * c, z + sz + 0.2, RG.uniform(1.5, 4.5), RG.uniform(1.5, 3.5), RG.uniform(0.8, 2.6), a)
MEN = []; INSIDE = []
def man(x, y, z=0.0, a=0.0, m='suit', act=None): MEN.append((x, y, z, a, 'orange' if m == 'orange' else 'white', act))
def _box_man(x, y, z=0.0, a=0.0, m='suit'):
    for s in (-0.13, 0.13): box(m, x - math.sin(a) * s, y + math.cos(a) * s, z, 0.2, 0.2, 0.85, a)
    box(m, x, y, z + 0.8, 0.34, 0.52, 0.68, a); box('grey', x - math.cos(a) * 0.3, y - math.sin(a) * 0.3, z + 0.85, 0.28, 0.44, 0.62, a); lathe(m, x, y, [(0.1, z + 1.46), (0.18, z + 1.55), (0.19, z + 1.68), (0.12, z + 1.8), (0.01, z + 1.83)], 10); box('visor', x + math.cos(a) * 0.12, y + math.sin(a) * 0.12, z + 1.55, 0.14, 0.24, 0.16, a)
    for s in (-0.34, 0.34): box(m, x - math.sin(a) * s, y + math.cos(a) * s, z + 0.85, 0.16, 0.14, 0.6, a)
def rover(x, y, a, m='white', k=1.0):
    c, s = math.cos(a), math.sin(a); at = lambda u, v: (x + (u * c - v * s) * k, y + (u * s + v * c) * k); L = lambda mm, u, v, z, sx, sy, sz, tx=1, ty=1: box(mm, *at(u, v), z * k, sx * k, sy * k, sz * k, a, tx, ty)
    L('dark', 0, 0, 1.0, 8.4, 3.0, 0.5); L(m, 1.4, 0, 1.5, 5.0, 3.1, 2.2, 0.86, 0.86); L('winC', 3.72, 0, 2.2, 0.5, 2.3, 0.9, 0.7); L('orange', -2.8, 0, 1.5, 2.6, 2.8, 1.2); L('grey', -2.8, 0, 2.7, 2.0, 2.2, 0.7); L('lampW', 3.95, 0.9, 1.3, 0.2, 0.5, 0.3); L('lampW', 3.95, -0.9, 1.3, 0.2, 0.5, 0.3); rod('grey', (*at(0, 1), 3.6 * k), (*at(0, 1), 6 * k), 0.06 * k); lamp('lampA', *at(0, 1), 6 * k, 0.25 * k)
    for u in (-3, 0, 3):
        for v in (-1.75, 1.75): p, q = at(u, v - 0.4), at(u, v + 0.4); rod('tyre', (*p, 0.9 * k), (*q, 0.9 * k), 0.9 * k, n=16); rod('grey', (*at(u, v - 0.45), 0.9 * k), (*at(u, v + 0.45), 0.9 * k), 0.4 * k, n=10)
def pad(x, y, r, col, num):
    lathe('grey', x, y, [(r + 9, 0), (r + 3, 6.0), (r + 3, 6.6), (r, 6.6)], 48); lathe('deck', x, y, [(r + 0.1, 6.5), (0.01, 6.5)], 48); lathe('yellow', x, y, [(r - 1, 6.56), (r - 2.2, 6.56)], 48); lathe('white', x, y, [(r * 0.55, 6.56), (r * 0.5, 6.56)], 48)
    for i in range(24): t = i / 24 * PI2; lamp(col, x + (r + 1.6) * math.cos(t), y + (r + 1.6) * math.sin(t), 6.6, 0.8)
    for i in range(12): t = (i + 0.5) / 12 * PI2; box('yellow', x + r * 0.76 * math.cos(t), y + r * 0.76 * math.sin(t), 6.5, r * 0.22, 0.8, 0.07, t)
    for i in range(16): t = i / 16 * PI2; box('dark', x + (r + 5.6) * math.cos(t), y + (r + 5.6) * math.sin(t), 0, 5.5, 1.1, 4.6, t, 0.35)
    TX.append((num, x, y, 6.6, r * 0.62, (0, 0, 0), 'white'))
def dome(x, y, r, z, sub, glass, frame, rs, bpy, squash=1.0):   # geodesic dome from a half icosphere: panes and struts
    import bmesh; b = bmesh.new(); bmesh.ops.create_icosphere(b, subdivisions=sub, radius=1.0); b.verts.ensure_lookup_table(); P = np.array([v.co[:] for v in b.verts]); q = lambda i: np.array([x + P[i][0] * r, y + P[i][1] * r, z + max(0.0, P[i][2]) * r * squash]); keep = {v.index for v in b.verts if v.co.z > -0.06}
    add(glass, [q(i) for i in range(len(P))], [tuple(v.index for v in f.verts) for f in b.faces if all(v.index in keep for v in f.verts)])
    for e in b.edges:
        i, j = e.verts[0].index, e.verts[1].index
        if i in keep and j in keep and P[i][2] + P[j][2] > 0.02: rod(frame, q(i), q(j), rs, n=6)
    b.free()
def tree(x, y, z, h):
    rod('trunk', (x, y, z), (x, y, z + h * 0.5), h * 0.05, n=6)
    for _ in range(5): r = h * RG.uniform(0.2, 0.32); u, v, w = RG.normal(0, h * 0.14), RG.normal(0, h * 0.14), z + h * RG.uniform(0.55, 0.85); lathe('leaf' if RG.random() < 0.6 else 'leafB', x + u, y + v, [(r * 0.5, w - r * 0.7), (r, w - r * 0.1), (r * 0.8, w + r * 0.45), (0.02, w + r * 0.75)], 8)
def ship(x, y, z, a, k=1.0, m='white'):   # a stubby base shuttle
    c, s = math.cos(a), math.sin(a); at = lambda u, v, w: np.array([x + (u * c - v * s) * k, y + (u * s + v * c) * k, z + w * k]); B_ = lambda mm, u, v, w, sx, sy, sz, tx=1, ty=1: box(mm, *at(u, v, w)[:2], z + w * k, sx * k, sy * k, sz * k, a, tx, ty)
    B_(m, -1, 0, 3, 18, 8, 5.4, 0.94, 0.72); B_(m, 10.4, 0, 3.4, 6, 6.6, 3.8, 0.55, 0.6); B_('winC', 11.6, 0, 5.6, 3.6, 4.6, 1.2, 0.7, 0.8); B_('orange', -6, 0, 3.4, 1.2, 8.2, 5.0, 1, 0.74); B_('dark', -1, 0, 2.6, 17, 6.6, 0.8)
    for v in (-5.6, 5.6): B_('grey', -5, v, 3.4, 9, 3.2, 3.2, 0.9, 0.8); rod('dark', at(-9.3, v, 5), at(-12, v, 5), 1.1 * k, 1.7 * k, 16); rod('white', at(-3, v * 0.7, 6), at(-3, v * 1.9, 5.2), 0.5 * k, 0.3 * k); B_('dark', -3, v * 1.95, 4.2, 5, 1.4, 1.8)
    for u, v in ((7, 0), (-7, 4), (-7, -4)): rod('grey', at(u, v, 3), at(u, v * 1.2, 0.3), 0.28 * k); B_('dark', u, v * 1.2, 0, 1.8, 1.8, 0.4)
TX = []
def lay(bpy):
    rnd = RG.uniform
    # deck: a round apron of cast slabs with joints, a ring road and lanes
    lathe('deck', 0, 0, [(338, 0), (333, 1.6), (0.01, 1.6)], 96)
    for r in range(40, 330, 36): lathe('joint', 0, 0, [(r + 0.35, 1.64), (r, 1.64)], 96)
    for i in range(48): t = i / 48 * PI2; r0 = 40 if i % 4 == 0 else 112 if i % 2 == 0 else 220; box('joint', (r0 + 330) / 2 * math.cos(t), (r0 + 330) / 2 * math.sin(t), 1.55, 330 - r0, 0.35, 0.09, t)
    lathe('yellow', 0, 0, [(300.6, 1.66), (299.8, 1.66)], 96)
    laid = np.zeros((0, 3))   # floor plates; two at the same height must never overlap, or they flicker black
    for i in range(1200):
        r, t = 325 * math.sqrt(rnd(0, 1)), rnd(0, PI2); sx, sy = rnd(2, 9), rnd(2, 9); p = np.array([r * math.cos(t), r * math.sin(t), math.hypot(sx, sy) / 2])
        if len(laid) and (np.hypot(*(laid[:, :2] - p[:2]).T) < laid[:, 2] + p[2]).any(): continue
        laid = np.vstack([laid, p]); box(['deckB', 'deckC', 'joint'][i % 3], p[0], p[1], 1.5, sx, sy, 0.13, t)
    # perimeter: printed regolith wall with lamps, gate towers and guns
    lathe('regB', 0, 0, [(482, 0), (474, 9), (469, 9), (464, 0)], 120); lathe('grey', 0, 0, [(473.5, 9), (473.5, 10), (469.5, 10), (469.5, 9)], 120)
    for i in range(60): t = i / 60 * PI2; box('regol', 473 * math.cos(t), 473 * math.sin(t), 0, 22, 3.4, 8.2, t, 0.45); lamp('lampW', 468 * math.cos(t), 468 * math.sin(t), 9.6, 0.9)
    for t in (0.35, 1.9, 3.35, 4.712, 5.6):
        for d in (-0.035, 0.035): x, y = 472 * math.cos(t + d), 472 * math.sin(t + d); box('regol', x, y, 0, 15, 11, 20, t, 0.82, 0.82); box('dark', x, y, 20, 14, 11, 2.0, t); box('winW', x, y, 16.6, 12.9, 9.7, 1.5, t); rod('grey', (x, y, 22), (x, y, 33), 0.3); lamp('lampR', x, y, 33, 0.9); box('white', x, y, 22, 5, 4, 3, t + 0.4, 0.7, 0.7); [rod('dark', (x, y, 24 + 0), (x + 9 * math.cos(t) + v * math.sin(t), y + 9 * math.sin(t) - v * math.cos(t), 25), 0.32) for v in (-0.8, 0.8)]
        box('dark', 472 * math.cos(t), 472 * math.sin(t), 0, 12, 22, 13, t); box('hazard', 465.6 * math.cos(t), 465.6 * math.sin(t), 0, 0.6, 19, 11, t); lane = lambda r, w, mm, z: box(mm, r * math.cos(t), r * math.sin(t), z, 150, w, 0.35, t); lane(400, 17, 'deckB', 0); [box('white', q * math.cos(t), q * math.sin(t), 0.35, 5, 0.6, 0.06, t) for q in range(345, 462, 11)]
        for q in (350, 385, 420, 455):
            for v in (-10.5, 10.5): lamp('lampA', q * math.cos(t) - v * math.sin(t), q * math.sin(t) + v * math.cos(t), 0.4, 0.7)
    # THE TOWER: a fluted shaft on eight buttresses, a three deck lookout crown leaning out, sensors on top
    X, Y = -185, 70; lathe('regol', X, Y, [(40, 1.5), (38, 7), (25, 9)], 8); lathe('conc', X, Y, [(17, 7), (12.5, 60), (11, 128), (13, 141), (22, 150)], 16)
    for i in range(8):
        t = (i + 0.5) / 8 * PI2; c, s = math.cos(t), math.sin(t); add('white', [(X + c * r - s * v, Y + s * r + c * v, z) for v in (-1.7, 1.7) for r, z in ((14, 7), (36, 7), (19, 52), (12.4, 118), (10, 118))], [(4, 3, 2, 1, 0), (5, 6, 7, 8, 9), (0, 1, 6, 5), (1, 2, 7, 6), (2, 3, 8, 7), (3, 4, 9, 8)])
        t = i / 8 * PI2
        for z in range(14, 126, 6): r = np.interp(z, [7, 60, 128], [17, 12.5, 11]) * 0.985; win(X + r * math.cos(t), Y + r * math.sin(t), z, t, 1.5, 2.6, 0.6)
    rod('dark', (X + 13.4, Y + 5.4, 8), (X + 10.6, Y + 4.4, 140), 1.6, n=10); rod('winC', (X + 13.6, Y + 5.6, 60), (X + 13.0, Y + 5.4, 66), 1.9, n=10)
    for z in (30, 58, 86, 112): r = np.interp(z, [7, 60, 128], [17, 12.5, 11]); lathe('dark', X, Y, [(r + 0.1, z), (r + 1.0, z + 0.4), (r + 1.0, z + 1.6), (r + 0.1, z + 2)], 32)
    z = 150
    for k, (r0, r1) in enumerate(((22, 25.4), (25.6, 29), (29.2, 32.6))):
        lathe('white', X, Y, [(r0 - 0.4, z - 0.6), (r0 + 0.9, z - 0.4), (r0 + 0.9, z + 1.1), (r0, z + 1.1)], 32); lathe('floor', X, Y, [(r0, z + 0.9), (3, z + 0.9)], 32); lathe('glass', X, Y, [(r0 + 0.2, z + 1.1), (r1, z + 5.3)], 32); lathe('ceil', X, Y, [(3, z + 5.25), (r1 - 1.5, z + 5.25)], 32); lathe('inner', X, Y, [(9, z + 0.9), (9, z + 5.3)], 32)
        for i in range(32): t = i / 32 * PI2; rod('dark', (X + (r0 + 0.3) * math.cos(t), Y + (r0 + 0.3) * math.sin(t), z + 1), (X + (r1 + 0.1) * math.cos(t), Y + (r1 + 0.1) * math.sin(t), z + 5.4), 0.22, n=6)
        for i in range(22):
            t = (i + rnd(0.2, 0.8)) / 22 * PI2; r = r0 - 3.6; box('dark', X + r * math.cos(t), Y + r * math.sin(t), z + 0.9, 1.4, 2.6, 1.1, t); box(['scrB', 'scrA', 'scrG', 'scrB'][i % 4], X + (r - 0.3) * math.cos(t), Y + (r - 0.3) * math.sin(t), z + 2.0, 0.9, 2.3, 0.12, t); box(['scrB', 'scrB', 'scrA', 'scrG'][(i * 7) % 4], X + 9.15 * math.cos(t), Y + 9.15 * math.sin(t), z + 2.4, 0.1, 1.9, 1.3, t)
            if i % 2: INSIDE.append((X + (r - 0.9) * math.cos(t), Y + (r - 0.9) * math.sin(t), z + 0.885, t))
            elif i % 6 == 0: INSIDE.append((X + 13 * math.cos(t), Y + 13 * math.sin(t), z + 0.885, t + 1.6))
        z += 5.5
    lathe('white', X, Y, [(31.8, z - 0.3), (34, z + 0.2), (34, z + 1.4), (30, z + 3), (14, z + 4.6), (14, z + 7), (0.01, z + 7.4)], 32)
    for i in range(40): t = i / 40 * PI2; rod('grey', (X + 33 * math.cos(t), Y + 33 * math.sin(t), z + 1.4), (X + 33 * math.cos(t), Y + 33 * math.sin(t), z + 2.7), 0.08, n=5)
    lathe('grey', X, Y, [(33.1, z + 2.6), (33.1, z + 2.75), (32.9, z + 2.75)], 64)
    for i in range(16): t = i / 16 * PI2; lamp('lampA' if i % 2 else 'lampW', X + 34 * math.cos(t), Y + 34 * math.sin(t), z + 0.4, 0.7)
    truss('white', (X, Y, z + 6), (X, Y, z + 44), 4.2, 5, 0.26); lamp('lampR', X, Y, z + 45, 1.6); rod('grey', (X, Y, z + 44), (X, Y, z + 58), 0.16); lamp('lampR', X, Y, z + 58, 0.8); box('white', X, Y, z + 17, 2.2, 15, 4.2, 0.9); box('dark', X + 0.8, Y + 1, z + 17.4, 2.2, 13.8, 3.4, 0.9); lathe('white', X + 17, Y - 9, [(4.4, z + 4), (4.9, z + 7), (3.6, z + 10.4), (0.02, z + 11.8)], 20); lathe('white', X - 15, Y + 13, [(3, z + 4), (3.4, z + 6), (2.4, z + 8.4), (0.02, z + 9.4)], 20)
    dish(X - 20, Y - 12, z + 3, 6.5, 2.6, 0.7); TX.append(('MITZPE', X, Y, 143.6, 3.9, ('ring', X, Y, 21.0, 4), 'gold')); lathe('dark', X, Y, [(20.4, 142.6), (20.8, 142.8), (20.8, 143.5), (20.2, 143.5), (16.5, 143.0)], 48)
    # main dome: garden and terraces under glass on a thick ring wall
    X, Y, R_ = 0, 172, 96; lathe('regol', X, Y, [(R_ + 20, 1.5), (R_ + 7, 13), (R_ + 7, 14), (R_ - 1, 14), (R_ - 1, 4)], 72); lathe('white', X, Y, [(R_ + 6, 14), (R_ + 5, 18), (R_, 18.6), (R_ - 2, 16)], 72); dome(X, Y, R_, 17, 4, 'glass', 'white', 0.55, bpy, 0.72)
    for i in range(36):
        t = i / 36 * PI2; c, s = math.cos(t), math.sin(t); box('conc', X + (R_ + 13) * c, Y + (R_ + 13) * s, 1.5, 17, 3.2, 14.5, t, 0.25); win(X + (R_ + 5.3) * math.cos(t + 0.087), Y + (R_ + 5.3) * math.sin(t + 0.087), 14.8, t + 0.087, 7, 2.0, 0.85); lamp('lampW', X + (R_ + 21) * c, Y + (R_ + 21) * s, 2.2, 0.8)
    lathe('soil', X, Y, [(R_ - 2, 14), (0.01, 14)], 64); lathe('water', X + 22, Y - 18, [(20, 14.4), (0.01, 14.4)], 40); lathe('conc', X + 22, Y - 18, [(22, 14), (22, 15), (20, 15), (20, 14)], 40)
    for k in range(6): h = 14 + k * 5.5; r = 44 - k * 6; lathe('conc', X - 18, Y + 18, [(r, h), (r, h + 5.2), (r + 1.2, h + 5.2), (r + 1.2, h + 6), (r - 6, h + 6)], 40, cap=(k == 5)); n = int(r * PI2 / 4.2); [win(X - 18 + r * math.cos(j / n * PI2), Y + 18 + r * math.sin(j / n * PI2), h + 1.4, j / n * PI2, 2.3, 2.4, 0.78) for j in range(n)]; [tree(X - 18 + (r - 1.6) * math.cos(t), Y + 18 + (r - 1.6) * math.sin(t), h + 6, rnd(2.5, 5)) for t in np.arange(0, PI2, 7 / max(r, 6))]
    for i in range(330):
        r, t = (R_ - 6) * math.sqrt(rnd(0, 1)), rnd(0, PI2); x, y = r * math.cos(t), r * math.sin(t)
        if math.hypot(x - 22, y + 18) < 25 or math.hypot(x + 18, y - 18) < 48: continue
        tree(X + x, Y + y, 14, rnd(4, 11))
    for i in range(14): t = i / 14 * PI2; rod('grey', (X + 74 * math.cos(t), Y + 74 * math.sin(t), 14), (X + 74 * math.cos(t), Y + 74 * math.sin(t), 24), 0.2); lamp('lampW', X + 74 * math.cos(t), Y + 74 * math.sin(t), 24, 1.5)
    # farm dome and two shielded domes of printed regolith, joined by glazed tubes
    farm = (165, 232, 52); lathe('regol', farm[0], farm[1], [(farm[2] + 9, 1), (farm[2] + 2, 7), (farm[2] - 1, 7), (farm[2] - 1, 3)], 48); dome(*farm, 7, 3, 'glass', 'white', 0.4, bpy, 0.62); lathe('soil', farm[0], farm[1], [(farm[2] - 1, 6), (0.01, 6)], 48)
    for i in range(-11, 12): w = math.sqrt(max(1, 48 ** 2 - (i * 4.1) ** 2)); box('leaf' if i % 3 else 'leafB', farm[0] + i * 4.1, farm[1], 6, 2.3, 2 * w, 1.6 + (i % 3) * 0.5); box('grow', farm[0] + i * 4.1, farm[1], 12.5, 0.5, 1.7 * w, 0.25)
    for (x, y, r) in ((-172, 218, 44), (-262, 160, 34), (262, 130, 30)):
        lathe('regB', x, y, [(r + 10, 1), (r + 1, 6)] + [(r * math.cos(q), 6 + r * 0.74 * math.sin(q)) for q in np.linspace(0, 1.32, 14)] + [(0.01, 6 + r * 0.75)], 48); lathe('white', x, y, [(r * 0.30, 5 + r * 0.72), (r * 0.30, 9 + r * 0.74), (r * 0.24, 11 + r * 0.74), (0.01, 11.5 + r * 0.74)], 24); lathe('winW', x, y, [(r * 0.305, 6.6 + r * 0.74), (r * 0.305, 8.2 + r * 0.74)], 24)
        for q in np.linspace(0.12, 1.0, 5): lathe('regol', x, y, [(r * math.cos(q) + 0.4, 6 + r * 0.74 * math.sin(q)), (r * math.cos(q + 0.03) + 0.4, 6.4 + r * 0.74 * math.sin(q + 0.03))], 48)
        for i in range(10): t = i / 10 * PI2; box('conc', x + (r + 1) * math.cos(t), y + (r + 1) * math.sin(t), 1, 9, 2.6, 13, t, 0.3); win(x + (r + 0.4) * math.cos(t + 0.31), y + (r + 0.4) * math.sin(t + 0.31), 7.4, t + 0.31, 4.5, 2.2, 0.8)
    for a, b in (((-108, 192), (-128, 206)), ((-210, 196), (-232, 178)), ((104, 198), (113, 212)), ((-104, 120), (-170, 92)), ((104, 160), (232, 138))): tube(a, b)
    # housing terraces: stepped blocks curving round the dome's north side and the west apron
    for i, t in enumerate(np.linspace(0.62, 2.52, 9)):
        r = 172; x, y = X + r * math.cos(t), Y + r * math.sin(t)
        for k in range(4): block(x + math.cos(t) * k * 6, y + math.sin(t) * k * 6, k * 8.2, 34 - k * 9, 46 - (i % 3) * 4, 8.2, t, 'white' if (i + k) % 4 else 'conc', 0.55)
        box('regol', X + (r + 27) * math.cos(t), Y + (r + 27) * math.sin(t), 0, 26, 50, 20, t, 0.12, 0.8)
        if i % 3 == 1: rod('grey', (x, y, 33), (x, y, 52), 0.25); lamp('lampR', x, y, 52, 0.9)
    # hangar: vaulted, open to the pads, lit inside, one shuttle in her bay
    X, Y = -240, -78; W_, H_, L_ = 62, 30, 92; n = 24; A = np.linspace(0, math.pi, n + 1); aa = -0.12; ca, sa = math.cos(aa), math.sin(aa); T = lambda u, v, z: (X + u * ca - v * sa, Y + u * sa + v * ca, z)
    for k in range(12):
        u = -L_ / 2 + k * L_ / 12; m = 'white' if k % 2 else 'grey'; r0 = 1.0 if k % 2 else 1.035; V = [T(u + d, W_ / 2 * r * math.cos(t), 2 + H_ * r * math.sin(t)) for d in (0, L_ / 12) for r in (r0, r0 - 0.06) for t in A]; F = []
        for i in range(n): j = n + 1; F += [(i, i + 1, 2 * j + i + 1, 2 * j + i), (j + i + 1, j + i, 3 * j + i, 3 * j + i + 1), (i + 1, i, j + i, j + i + 1), (2 * j + i, 2 * j + i + 1, 3 * j + i + 1, 3 * j + i)]
        add(m, V, F)
        if k % 2: [box('lampH', *T(u + 4, W_ * 0.33 * q, 2 + H_ * 0.76), 5, 0.8, 0.4, aa) for q in (-1, 0, 1) if q or True]
    V = [T(-L_ / 2 + 1, W_ / 2 * math.cos(t), 2 + H_ * math.sin(t)) for t in A]; add('dark', V, [tuple(range(n + 1))]); box('floorL', *T(0, 0, 1.6), L_ + 26, W_ - 5, 0.35, aa); [box('yellow', *T(0, v, 1.95), L_ + 20, 0.7, 0.06, aa) for v in (-14, 14)]; ship(*T(8, 0, 2.0), aa, 1.25, 'white')
    for s_ in (-1, 1): box('hazard', *T(L_ / 2 + 1, s_ * (W_ / 2 + 1), 1.6), 5, 5, 16, aa, 0.6, 0.6); [box('orange', *T(u, s_ * 24, 2), 4, 3, rnd(2, 5), aa) for u in (-30, -20, 14, 26)]
    TX.append(('HANGAR 1', *T(L_ / 2 + 1.2, 0, 2 + H_ * 1.06)[:2], 2 + H_ * 1.05 + 0.6, 4.5, (math.pi / 2, 0, math.pi / 2 + aa), 'gold'))
    box('dark', *T(L_ / 2 + 0.6, 0, 0)[:2], 2 + H_ * 1.0, 1.6, 27, 1.9, aa)
    # pads at the game's places; pad three is the player's, ringed green
    pad(-120, 0, 30, 'lampA', '1'); pad(120, 0, 30, 'lampA', '2'); pad(190, -200, 36, 'lampG', '3'); ship(-120, 0, 6.6, 2.4, 1.3, 'white'); ship(120, 0, 6.6, 0.6, 1.3, 'orange')
    for px, py, pa in ((-120, 0, -1.2), (120, 0, -2.2), (190, -200, 2.3)): x, y = px + 47 * math.cos(pa), py + 47 * math.sin(pa); truss('orange', (x, y, 1.6), (x, y, 34), 4, 4.5, 0.25); truss('orange', (x, y, 26), (x - 20 * math.cos(pa), y - 20 * math.sin(pa), 26), 2.6, 4, 0.18); box('white', x, y, 34, 6, 6, 4, pa); lamp('lampW', x, y, 38, 1.4); pipe('grey', [(x + 3, y, 1.6), (x + 3, y, 24), (x + 3 - 19 * math.cos(pa), y - 19 * math.sin(pa), 24)], 0.3)
    # tank farm: spheres in cradles, upright tanks with cages, a pipe bridge
    for i, (x, y) in enumerate(((228, -36), (262, -36), (228, -72), (262, -72))):
        lathe('white' if i % 3 else 'gold', x, y, [(max(0.02, 13.5 * math.sin(q)), 18 - 13.5 * math.cos(q)) for q in np.linspace(0, math.pi, 22)], 36); lathe('orange', x, y, [(13.6, 17.2), (13.7, 18.8)], 36); [rod('grey', (x + 13 * math.cos(t), y + 13 * math.sin(t), 1.5), (x + 12.6 * math.cos(t), y + 12.6 * math.sin(t), 17), 0.55) for t in np.arange(0, PI2, PI2 / 8)]; rod('dark', (x, y, 31), (x, y, 34), 0.8); lamp('lampR', x, y, 34, 0.8)
    for i in range(5): x, y = 296 + (i % 2) * 14, 40 - i * 15; lathe('yellowT', x, y, [(6, 1.5), (6, 36), (4.6, 39.5), (0.02, 41)], 28); [lathe('grey', x, y, [(6.05, z), (7.3, z), (7.3, z + 0.3), (6.05, z + 0.3)], 28) for z in (12, 24, 36)]
    for k in range(3): pipe(['grey', 'orange', 'white'][k], [(245 + k * 1.6, -88, 9 + k), (245 + k * 1.6, -140 + k * 3, 9 + k), (110, -140 + k * 3, 9 + k), (110, -262, 9 + k)], 0.65)
    for q in range(110, 246, 15): [rod('dark', (q, -141 + v, 1.5), (q, -141 + v, 8.6), 0.35) for v in (0, 9)]; box('dark', q, -136.5, 8.2, 0.9, 11, 0.7)
    # refinery: furnace hall, columns with platforms, stacks, conveyor from the mine
    X, Y = 70, -300; block(X, Y, 1, 74, 40, 26, 0.0, 'conc', 0.3); block(X + 10, Y + 4, 27, 40, 26, 12, 0.0, 'dark', 0.5)
    for i, (x, y, r, h) in enumerate(((X - 26, Y - 34, 5, 74), (X - 8, Y - 36, 4, 58), (X + 8, Y - 34, 6, 88), (X + 27, Y - 36, 4, 66))): lathe(['white', 'grey', 'gold', 'white'][i], x, y, [(r + 1.5, 0), (r + 1.5, 4), (r, 6), (r, h), (r * 0.5, h + 4), (0.02, h + 4.5)], 24); [lathe('dark', x, y, [(r + 0.05, z), (r + 2.0, z), (r + 2.0, z + 0.35), (r + 0.05, z + 0.35)], 24) for z in np.arange(12, h, 11)]; [lamp('lampW', x + r + 1.9, y, z + 1, 0.55) for z in np.arange(12, h, 11)]; rod('grey', (x + r + 1.2, y + 1, 2), (x + r + 1.2, y + 1, h), 0.4)
    for x in (X + 46, X + 62): lathe('conc', x, Y + 2, [(8, 0), (5.2, 60), (4.8, 128)], 28); [lathe('orange', x, Y + 2, [(np.interp(z, [0, 60, 128], [8, 5.2, 4.8]) + 0.12, z), (np.interp(z + 6, [0, 60, 128], [8, 5.2, 4.8]) + 0.12, z + 6)], 28) for z in (98, 114)]; lamp('lampR', x + 5, Y + 2, 126, 1.5); lamp('lampR', x + 5, Y + 2, 70, 1.2)
    truss('grey', (X - 20, Y - 60, 24), (-130, -742, 6), 7, 11, 0.42); box('belt', (X - 150) / 2, (Y - 802) / 2, 0, 0.1, 0.1, 0.1)
    for q in np.linspace(0.06, 0.94, 12): x, y, z = X - 20 + (-150) * q + 0, Y - 60 - 382 * q, 24 - 18 * q; [rod('dark', (x + v, y, 0), (x + v * 0.5, y, z - 3), 0.5) for v in (-6, 6)]
    # mass driver: the game's rail, 9 degree climb, on lattice piers with coil rings that glow
    p0, p1 = np.array([300, 215, 16.0]), np.array([1500, 1085, 252.0]); d = p1 - p0; block(300, 215, 0, 60, 44, 24, math.atan2(d[1], d[0]), 'conc', 0.4); truss('white', p0, p1, 6, 9, 0.42); L_ = np.linalg.norm(d); u = d / L_; sd = np.array([-u[1], u[0], 0]) / math.hypot(u[0], u[1]); up = np.cross(u, sd) * -1; up = up if up[2] > 0 else -up
    for k in range(27):
        c = p0 + d * (k + 1) / 27.5; ring = [c + (sd * math.cos(t) + up * math.sin(t)) * 9.5 for t in np.arange(17) / 16 * PI2]; pipe('orange' if k % 3 == 0 else 'grey', ring, 1.2); ring = [c + u * 1.6 + (sd * math.cos(t) + up * math.sin(t)) * 8.6 for t in np.arange(17) / 16 * PI2]; pipe('coil', ring, 0.32, 6)
        if k % 2 == 0 and c[2] > 12: [truss('grey', c + sd * v * 6 - [0, 0, 9], (c[0] + sd[0] * v * (9 + c[2] * 0.09), c[1] + sd[1] * v * (9 + c[2] * 0.09), 0), 2.6, 7, 0.24) for v in (-1, 1)]; box('conc', c[0], c[1], 0, 14, 30 + c[2] * 0.18, 2.4, math.atan2(d[1], d[0]))
    # dishes, radiators, solar field
    for x, y, r in ((-760, 260, 46), (-905, 130, 46), (-690, 90, 34)): dish(x, y, 0, r, 34, 0.85); lathe('deckB', x, y, [(26, 0), (24, 1.2), (0.01, 1.2)], 32); box('deckB', (x - 480) / 2, y * 0.75 + 20, 0, 1, 1, 0.3)
    for i in range(7):
        for j in range(9): x, y = -560 - i * 27, -190 - j * 27; rod('grey', (x, y, 0), (x, y, 5.5), 0.4); a = 1.35; w = np.array([[-11, -9], [11, -9], [11, 9], [-11, 9]]); c, s = math.cos(0.75), math.sin(0.75); add('solar', [(x + p, y + q * c, 6.6 + q * s) for p, q in w], [(0, 1, 2, 3)]); add('white', [(x + p * 1.02, y + q * c * 1.02 - 0.06, 6.5 + q * s * 1.02) for p, q in w], [(0, 1, 2, 3)]); [rod('white', (x + p, y - 9 * c, 6.7 - 9 * s), (x + p, y + 9 * c, 6.7 + 9 * s), 0.12, n=4) for p in (-5.5, 0, 5.5)]
    # comms mast
    truss('orange', (250, 110, 1), (250, 110, 172), 6, 8, 0.32); [rod('grey', (250, 110, 150), (250 + 62 * math.cos(t), 110 + 62 * math.sin(t), 1.5), 0.14, n=5) for t in (0.4, 2.5, 4.6)]; lamp('lampR', 250, 110, 173, 1.8); lamp('lampR', 250, 114, 90, 1.3); dish(250, 105, 120, 6, 0, 0.4); dish(254, 112, 140, 5, 0, 0.2)
    # approach: green pairs from the south, flood masts, traffic, crew, crates
    for q in range(6): [(rod('grey', (190 + v, -510 - q * 180, 0), (190 + v, -510 - q * 180, 5), 0.35), lamp('lampG', 190 + v, -510 - q * 180, 5, 1.8)) for v in (-32, 32)]
    for t in np.arange(0.2, PI2, PI2 / 14): x, y = 318 * math.cos(t), 318 * math.sin(t); rod('grey', (x, y, 1.5), (x, y, 27), 0.5, 0.3); box('dark', x - math.cos(t) * 1.6, y - math.sin(t) * 1.6, 26, 3.4, 6, 1.0, t); box('lampW', x - math.cos(t) * 2.2, y - math.sin(t) * 2.2, 25.7, 2.4, 5, 0.4, t); FL.append((x - math.cos(t) * 3, y - math.sin(t) * 3, 25))
    for x, y, a, m, k in ((-395, 150, 2.0, 'white', 1.3), (-300, 20, 0.3, 'orange', 1.2), (-262, 40, 3.0, 'white', 1.0), (-430, 210, 2.6, 'white', 1.3), (40, -90, 1.4, 'white', 1.2), (150, -110, 0.2, 'orange', 1.3), (0, -215, 0.0, 'white', 1.4), (-60, -160, 2.0, 'white', 1.0), (-330, 95, 2.2, 'orange', 1.6), (-520, 330, 2.45, 'white', 1.5)): rover(x, y, a, m, k)
    for x, y, a, m, act in ((-123.4, -70.5, 0.3, 'suit', 'talk'), (-121.9, -70.0, 3.4, 'orange', 'hips'), (-126.6, -72.5, 1.2, 'suit', 'point'), (-119.0, -61.0, -1.9, 'suit', 'walk'), (-131.5, -62.0, -0.4, 'orange', 'walk2'), (-130.0, -61.2, -0.4, 'suit', 'walk'), (-116.4, -69.0, 2.0, 'suit', 'tablet')): man(x, y, 1.6, a, m, act)   # a work party in the yard
    for i in range(70): x, y = [(-290, 60), (-150, -50), (-335, 130), (60, -60), (200, -150), (-400, 190), (-190, -30)][i % 7]; man(x + RG.normal(0, 16), y + RG.normal(0, 16), 1.6 if math.hypot(x, y) < 320 else 0, rnd(0, 6), 'suit' if i % 5 else 'orange')
    for k, m_ in enumerate(MEN):   # nobody stands in the sloping side of a pad
        for px, py, pr in ((-120, 0, 41), (120, 0, 41), (190, -200, 48)):
            d = math.hypot(m_[0] - px, m_[1] - py)
            if pr * 0.72 < d < pr: MEN[k] = (px + (m_[0] - px) * pr / d, py + (m_[1] - py) * pr / d, *m_[2:])
    for i in range(170):
        x, y = [(-292, -20), (-205, -130), (40, -130), (160, -262), (280, 170), (-300, 105), (60, 62)][i % 7]; x += RG.normal(0, 9); y += RG.normal(0, 9); s = rnd(1.6, 3.4); box(['orange', 'white', 'grey', 'blue', 'yellowT'][int(rnd(0, 5))], x, y, 1.6, s * 1.9, s, s, round(rnd(0, 4)) * math.pi / 2 + 0.1); rnd(0, 1) < 0.3 and box('grey', x, y, 1.6 + s, s * 1.8, s, s * 0.9, rnd(0, 0.2))
FL = []
def tube(a, b):
    a, b = np.array([*a, 6.0]), np.array([*b, 6.0]); rod('glass', a, b, 3.4, n=20); d = b - a; L = np.linalg.norm(d); t = math.atan2(d[1], d[0]); box('deckB', *((a + b) / 2)[:2], 3.4, L, 4.6, 0.4, t); box('lampH', *((a + b) / 2)[:2], 8.7, L * 0.96, 0.4, 0.2, t); n = max(2, int(L / 5))
    for i in range(n + 1): p = a + d * i / n; pipe('white', [p + np.array([-math.sin(t) * math.cos(q), math.cos(t) * math.cos(q), math.sin(q)]) * 3.55 for q in np.arange(13) / 12 * PI2], 0.24, 6); i % 2 or box('conc', p[0], p[1], 0.5, 1.6, 5, 3.4, t)
def dish(x, y, z, r, h, tilt):
    if h > 5: lathe('conc', x, y, [(r * 0.36, z), (r * 0.2, z + h * 0.8), (r * 0.24, z + h)], 20); box('dark', x, y, z + h, r * 0.42, r * 0.5, r * 0.22, 0.6)
    else: rod('grey', (x, y, z), (x, y, z + h), r * 0.12)
    ax = np.array([math.sin(tilt) * 0.55, -math.sin(tilt) * 0.84, math.cos(tilt)]); ax /= np.linalg.norm(ax); a = np.cross(ax, [0, 0, 1.0]); a /= np.linalg.norm(a); b = np.cross(ax, a); c0 = np.array([x, y, z + h + r * 0.24]); n = 40; pr = [(q, 0.27 * q * q) for q in np.linspace(0.02, 1, 9)]
    for m, off in (('white', 0.0), ('grey', -0.025)):
        V = [c0 + ax * r * (k + off) + (a * math.cos(t) + b * math.sin(t)) * r * q for q, k in pr for t in np.arange(n) / n * PI2]; F = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(pr) - 1) for i in range(n)]; add(m, V, F if off == 0 else [f[::-1] for f in F])
    for t in np.arange(16) / 16 * PI2: e = a * math.cos(t) + b * math.sin(t); [rod('grey', c0 + ax * r * (0.27 * q0 * q0 - 0.05) + e * r * q0, c0 + ax * r * (0.27 * q1 * q1 - 0.04) + e * r * q1, r * 0.012, n=5) for q0, q1 in ((0.2, 0.5), (0.5, 0.8), (0.8, 1.0))]
    f = c0 + ax * r * 0.86; [rod('grey', c0 + ax * r * 0.13 + (a * math.cos(t) + b * math.sin(t)) * r * 0.7, f, r * 0.012, n=5) for t in (0, 2.09, 4.19)]; rod('dark', f - ax * r * 0.05, f + ax * r * 0.07, r * 0.07); lamp('lampR', *(f + ax * r * 0.09), r * 0.03 + 0.3)
COL = dict(white=(0.62, 0.61, 0.58), grey=(0.27, 0.28, 0.29), dark=(0.055, 0.06, 0.068), conc=(0.37, 0.355, 0.33), regol=(0.235, 0.225, 0.205), regB=(0.19, 0.182, 0.168), deck=(0.155, 0.157, 0.16), deckB=(0.125, 0.127, 0.13), deckC=(0.19, 0.19, 0.188), joint=(0.05, 0.05, 0.052), orange=(0.62, 0.17, 0.03), yellow=(0.62, 0.42, 0.04), yellowT=(0.55, 0.36, 0.05), hazard=(0.6, 0.4, 0.04), gold=(0.72, 0.47, 0.17), blue=(0.05, 0.15, 0.36), suit=(0.7, 0.69, 0.66), tyre=(0.03, 0.03, 0.032), trunk=(0.13, 0.085, 0.05), leaf=(0.06, 0.15, 0.035), leafB=(0.13, 0.17, 0.05), soil=(0.12, 0.13, 0.06), floor=(0.12, 0.12, 0.13), floorL=(0.3, 0.3, 0.29), ceil=(0.2, 0.2, 0.21), inner=(0.25, 0.25, 0.27), belt=(0.05, 0.05, 0.05))
EM = dict(winW=(1, 0.72, 0.4, 3.0), winC=(0.75, 0.88, 1, 2.6), lampW=(1, 0.9, 0.74, 22), lampA=(1, 0.5, 0.1, 16), lampR=(1, 0.06, 0.03, 22), lampG=(0.1, 1, 0.35, 16), lampH=(1, 0.93, 0.82, 9), coil=(0.25, 0.6, 1, 7), scrB=(0.2, 0.55, 1, 3), scrA=(1, 0.55, 0.15, 3), scrG=(0.2, 0.9, 0.5, 3), grow=(1, 0.45, 0.85, 5))
def mat(bpy, k):
    m = bpy.data.materials.new('MZ_' + k); m.use_nodes = True; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); L = nt.links; I = b.inputs
    if k in EM: e = EM[k]; I['Base Color'].default_value = (0.02, 0.02, 0.02, 1); I['Emission Color'].default_value = (*e[:3], 1); I['Emission Strength'].default_value = e[3]; return m
    if k == 'glass':
        nt.nodes.remove(b); o = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'); t = nt.nodes.new('ShaderNodeBsdfTransparent'); t.inputs[0].default_value = (0.86, 0.93, 0.95, 1); g = nt.nodes.new('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value = 0.04; fr = nt.nodes.new('ShaderNodeLayerWeight'); fr.inputs[0].default_value = 0.22; x = nt.nodes.new('ShaderNodeMixShader'); L.new(fr.outputs[1], x.inputs[0]); L.new(t.outputs[0], x.inputs[1]); L.new(g.outputs[0], x.inputs[2]); L.new(x.outputs[0], o.inputs[0]); return m
    sp = dict(winO=((0.02, 0.025, 0.035), 0.08, 0.4), water=((0.01, 0.05, 0.07), 0.05, 0), visor=((0.5, 0.3, 0.05), 0.1, 1), solar=((0.01, 0.022, 0.07), 0.15, 0.6)).get(k)
    if sp: I['Base Color'].default_value = (*sp[0], 1); I['Roughness'].default_value = sp[1]; I['Metallic'].default_value = sp[2]; return m
    c = COL[k]; I['Metallic'].default_value = 0.9 if k == 'gold' else 0.45 if k in ('grey', 'dark') else 0.0; tc = nt.nodes.new('ShaderNodeTexCoord'); big = nt.nodes.new('ShaderNodeTexNoise'); big.inputs['Scale'].default_value = 0.11; big.inputs['Detail'].default_value = 8; fine = nt.nodes.new('ShaderNodeTexNoise'); fine.inputs['Scale'].default_value = 1.7; fine.inputs['Detail'].default_value = 6
    mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1, 1, 0.22); L.new(tc.outputs['Object'], mp.inputs[0]); L.new(tc.outputs['Object'], big.inputs['Vector']); L.new(mp.outputs[0], fine.inputs['Vector']); ad = nt.nodes.new('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; L.new(big.outputs[0], ad.inputs[0]); ad.inputs[1].default_value = 0.6; ml = nt.nodes.new('ShaderNodeMath'); ml.operation = 'MULTIPLY'; ml.inputs[1].default_value = 0.4; L.new(fine.outputs[0], ml.inputs[0]); L.new(ml.outputs[0], ad.inputs[2])
    r = nt.nodes.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position = 0.36; e[1].position = 0.6; q = 0.55 if k in ('white', 'conc', 'deck', 'regol', 'regB', 'orange', 'deckB') else 0.75; dust = (0.2, 0.19, 0.17); e[0].color = (*[v * q * 0.8 + d * 0.2 * q for v, d in zip(c, dust)], 1); e[1].color = (*c, 1); L.new(ad.outputs[0], r.inputs[0]); L.new(r.outputs[0], I['Base Color']); I['Roughness'].default_value = 0.35 if k == 'gold' else 0.5 if k in ('grey', 'dark', 'orange', 'white') else 0.9
    if k in ('regol', 'regB', 'conc', 'soil', 'deck'): bu = nt.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = 0.4; bu.inputs['Distance'].default_value = 0.5; L.new(fine.outputs[0], bu.inputs['Height']); L.new(bu.outputs[0], I['Normal'])
    return m
def build(bpy, sc):
    G.clear(); TX.clear(); FL.clear(); MEN.clear(); INSIDE.clear(); lay(bpy); root = bpy.data.objects.new('Mitzpe_New', None); sc.collection.objects.link(root); ms = {}
    for k, (V, F, n) in G.items():
        me = bpy.data.meshes.new('MZ_' + k); me.from_pydata(np.concatenate(V).tolist(), [], F); ms[k] = mat(bpy, k); me.materials.append(ms[k]); o = bpy.data.objects.new('MZ_' + k, me); sc.collection.objects.link(o); o.parent = root
    for s, x, y, z, h, rot, k in TX:
        rows = [(s, rot, x, y, z)] if rot[0] != 'ring' else [(s, (math.pi / 2, 0, math.pi / 2 + t), rot[1] + rot[3] * math.cos(t), rot[2] + rot[3] * math.sin(t), z) for t in np.arange(rot[4]) / rot[4] * PI2 + 2.45]
        for s, r, x, y, z in rows: c = bpy.data.curves.new('Sign', 'FONT'); c.body = s; c.size = h; c.align_x = 'CENTER'; c.align_y = 'CENTER' if z < 20 else 'BOTTOM'; c.extrude = 0.02 if z < 20 else 0.35; o = bpy.data.objects.new('Sign_' + s, c); o.location = (x, y, z); o.rotation_euler = r; c.materials.append(ms[k]); sc.collection.objects.link(o); o.parent = root
    import crew; acts = ['walk', 'walk2', 'point', 'hips', 'talk', 'listen', 'walk', 'stand', 'tablet', 'talk2']
    if __import__('os').path.exists(crew.HERE):
        for i, (x, y, z, a, m, act) in enumerate(MEN): crew.put_suit(bpy, sc.collection, act or acts[i % 10], (x, y, z), a, i, m, root)
        for i, (x, y, z, a) in enumerate(INSIDE): crew.put(bpy, sc.collection, crew.NAMES[(i * 5 + 1) % 12], ['desk', 'point', 'tablet', 'ear', 'talk', 'walk'][i % 6], (x, y, z), a, i, parent=root)
    def light(x, y, z, e, col, r=1.5): l = bpy.data.lights.new('MZ_Lamp', 'POINT'); l.energy = e; l.color = col; l.shadow_soft_size = r; o = bpy.data.objects.new('MZ_Lamp', l); o.location = (x, y, z); sc.collection.objects.link(o); o.parent = root
    for f in FL: light(*f, 26000, (1, 0.88, 0.7))
    for x, y, z, e, c in ((0, 172, 70, 230000, (1, 0.86, 0.66)), (165, 232, 26, 60000, (1, 0.6, 0.85)), (-240, -78, 24, 60000, (1, 0.9, 0.75)), (-215, -82, 22, 45000, (1, 0.9, 0.75)), (-185, 70, 154, 5000, (0.8, 0.88, 1)), (190, -200, 16, 9000, (0.3, 1, 0.5)), (-120, 0, 15, 9000, (1, 0.7, 0.35)), (120, 0, 15, 9000, (1, 0.7, 0.35)), (70, -340, 40, 60000, (1, 0.75, 0.45))): light(x, y, z, e, c, 3)
    return root
if __name__ == '__main__':
    import bpy; bpy.ops.wm.read_factory_settings(use_empty=True); build(bpy, bpy.context.scene); print('objects', len(bpy.data.objects), 'polygons', sum(len(m.polygons) for m in bpy.data.meshes)); bpy.ops.wm.save_as_mainfile(filepath=sys.argv[1], compress=True)
