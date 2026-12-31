"""python3 yehoshua_vr.py <out dir>   Yehoshua's streamlined hull (Tov's pick B) as game sections, four distances each: Stern, Aft, Mid, Bow, Tower. Bay, Decks and Bridge are files of their own.
The shape is the concept's (smooth_yehoshua.py B). The 116 m hangar channel stays free for the Bay section and the way out of the bay."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gamekit import *; import vrparts as VP, fleetpaint as FP, cicroom as CR; from embreex import rtcore_scene as RS; from embreex.mesh_construction import TriangleMesh
xs = [-1000, -960, -820, -520, -160, 200, 480, 700, 860, 935, 948]; aa = [60, 84, 112, 130, 128, 106, 78, 50, 28, 12, 3]; bb = [52, 74, 96, 106, 104, 92, 72, 48, 28, 13, 3]; cc = [150, 160, 176, 190, 188, 166, 138, 113, 96, 88, 86]; yy = [6, 4, 0, 0, 0, -4, -12, -24, -34, -40, -41]
def mir(P): return [P[0], P[1], np.abs(P[2])]
def hull(P):
    Q = mir(P); d = sweep(Q, 0, xs, yy, cc, bb, aa, [2.5, 2.5, 2.4, 2.35, 2.35, 2.35, 2.3, 2.2, 2.1, 2, 2])
    d = un(d, sweep(P, 0, [-900, -820, -560, 60, 280, 372, 392], [66, 78, 94, 100, 94, 86, 84], 0, [8, 26, 44, 44, 30, 10, 2], [40, 86, 130, 132, 112, 70, 30], 2.3), 70); d = un(d, sweep(P, 0, [-930, -860, -560, 60, 250, 318, 330], [-60, -72, -88, -92, -90, -86, -86], 0, [10, 26, 34, 32, 22, 6, 2], [60, 96, 120, 116, 96, 50, 20], 2.3), 60)
    d = un(d, sweep(P, 1, [104, 140, 190, 250, 290, 308], [-370, -386, -416, -446, -458, -456], 0, [250, 180, 126, 94, 84, 86], [64, 44, 33, 30, 32, 38], 2.1), 60)   # sail
    for x in (-420, -270, -120, 30, 170): d = un(d, ell(Q, (x, 84 - (6 if x > 100 else 0), 232 - max(0, x) * .14), (62, 20, 30)), 34)
    d = un(d, sweep(P, 1, [70, 112, 134, 140], 96, 0, [60, 40, 29, 28], [60, 40, 29, 28], 2), 24)   # the raised turret's foot
    def fin(R, z0): return sweep(R, 1, [0, 60, 130, 210, 280, 300], [-770, -790, -838, -900, -958, -978], z0, [170, 128, 92, 62, 34, 10], [24, 14, 10, 7.5, 6, 2.5], 2.9)
    R = rot(Q, 0, -.62, (0, 30, 230)); d = un(d, fin(R, 230), 30); R = rot(Q, 0, .55, (0, -40, 220)); d = un(d, fin([R[0] - 260, -(R[1] + 40) * 1.35, R[2]], 220), 26)
    return cut(d, box(P, (300, 0, 0), (1720, 161, 119.6), 10), 18)
LO, HI = (-1020, -215, -350), (955, 312, 350); belt = lerp([-1000, -700, -200, 300, 700, 948], [34, 18, 6, 2, -20, -41]); rf = lerp(xs, yy), lerp(xs, cc)
def sector(c): return VP.yeh(c)
def cuts(A, *fs):
    """each f: a line, or (line, zone): zone(lo, hi, centre) says which triangles it may cut. Lines that ran the whole ship tripled the count (31 Dec 2026)"""
    for f in fs:
        f, z = f if isinstance(f, tuple) else (f, None); g = np.ones(len(A), bool) if z is None else z(A[..., :3].min(1), A[..., :3].max(1), A[..., :3].mean(1)); A = np.concatenate([A[~g], cutby(A[g], f)[0]]) if g.any() else A
    return A
OUTER = lambda lo, hi, c: (hi[:, 1] > 84) | (lo[:, 1] < -84) | (np.abs(c[:, 2]) > 62) | (c[:, 0] < -545)   # everything but the walls of the channel
FLANK = lambda lo, hi, c: (np.abs(c[:, 2]) > 95) & (hi[:, 0] > -910) & (lo[:, 0] < 645)
col = lambda P: (P[:, 0], P[:, 1], P[:, 2])
def wrapuv(A):
    """the panel picture wraps round each half of the hull: u along the ship, v round its section, six pictures to a turn. Sail, fins and the channel are drawn flat"""
    A = boxuv(A); c = A[..., :3].mean(1); x = A[..., 0]; s = np.sign(c[:, 2])[:, None]; t = np.arctan2(A[..., 1] - rf[0](x), A[..., 2] * s - rf[1](x)) / (2 * np.pi) * 6; t = t - np.round((t - t[:, :1]) / 6) * 6
    m = part(A) == 0; A[m, :, 6] = x[m] / TILE; A[m, :, 7] = t[m]; return A
RIB = 9.0
def part(A):   # 0 body, 1 sail, 2 fin, 3 channel
    c, n = A[..., :3].mean(1), A[..., 3:6].mean(1); q = np.zeros(len(A), int); x, y, z = c.T; q[(y > SAIL(x)) & (np.abs(z) < 95) & (x < -150)] = 1; q[(x < -640) & ((y > 96) & (np.abs(z) > 200) | (np.hypot(y, np.abs(z) - 176) > 150))] = 2; q[(np.abs(z) < 60.5) & (np.abs(y) < 81) & (x > -560)] = 3; return q
SAIL = lerp([-700, -560, -420, -260, -150], [128, 142, 150, 150, 142])
def rays(A):
    sc = RS.EmbreeScene(); TriangleMesh(sc, A[..., :3].astype('f4'))
    def hit(o, d):
        o, d = np.asarray(o, 'f4'), np.asarray(d, 'f4'); r = sc.run(o, d, query='INTERSECT', output=1); return r['tfar'], r['primID'], o + d * r['tfar'][:, None]
    return hit
def frame(n, up):   # x along `up` made level with the surface
    u = up - n * (up * n).sum(1, keepdims=True); u /= np.maximum(np.linalg.norm(u, axis=1), 1e-9)[:, None]; return u, np.cross(n, u)
def panes(P, N, along, w, h, off): u, v = frame(N, np.tile(np.array(along, float), (len(P), 1))); P = P + N * off; return np.concatenate([quad(p - a * w / 2 - b * h / 2, p + a * w / 2 - b * h / 2, p + a * w / 2 + b * h / 2, p - a * w / 2 + b * h / 2, n) if np.dot(np.cross(a, b), n) > 0 else quad(p + a * w / 2 - b * h / 2, p - a * w / 2 - b * h / 2, p - a * w / 2 + b * h / 2, p + a * w / 2 + b * h / 2, n) for p, n, a, b in zip(P, N, u, v)]) if len(P) else np.zeros((0, 3, 8))
def seen(P, k, seed=0): return np.random.default_rng(seed + 1000).random(len(P)) < k
RADS = [(-490, -300, 96, 134), (-60, 60, 92, 126), (640, 760, 104, 116)]
BLUE = ((452, 466, .55), (480, 526, .55), (-790, -770, 1.1), (-758, -742, 1.1)); GAPS = ((-600, 4, -.8), (-190, 4, -.8), (250, 4, .9), (610, 4, .9))
def skin(lod):
    A = solid(hull, LO, HI, (3.0, 4.0, 6.0, 9.0)[lod], (32000, 6000, 1400, 600)[lod]); xb = lambda sl: (lambda P: P[:, 0] + np.abs(P[:, 1] - belt(P[:, 0])) * sl); by = lambda P: P[:, 1] - belt(P[:, 0]); flat = lambda A: A[..., :3].mean(1)
    A = cuts(A, *[(lambda P, p=p: P[:, 0] - p) for p in (-560, -180, 180)])
    if lod < 3: A = cuts(A, *[((lambda P, w=w: by(P) - w), FLANK) for w in (-6, 6)], *[((lambda P, w=w: P[:, 0] - w), lambda lo, hi, c: (np.abs(c[:, 2]) > 95) & (np.abs(c[:, 1] - belt(c[:, 0])) < 30)) for w in (-905, 640)])
    if lod < 2: A = cuts(A, *[((lambda P, c=c, w=w, s=s: xb(s)(P) - c - w), lambda lo, hi, q: OUTER(lo, hi, q) & (lo[:, 1] < 170)) for c, h, s in GAPS for w in (-h, h)], (lambda P: P[:, 1] - SAIL(P[:, 0]), lambda lo, hi, c: (c[:, 0] > -700) & (c[:, 0] < -150) & (np.abs(c[:, 2]) < 100)))
    A = cuts(A, *[((lambda P, a=a, s=s: P[:, 0] + P[:, 1] * s - a), OUTER) for b in (BLUE if lod < 3 else BLUE[1:2]) for a, s in ((b[0], b[2]), (b[1], b[2]))], lambda P: P[:, 0] + 900, (lambda P: np.abs(P[:, 2]) - 70, lambda lo, hi, c: (c[:, 0] > 380) & (c[:, 0] < 540) if lod < 3 else c[:, 0] > 9e9))
    if lod < 3:
        for r in RADS: Z = lambda lo, hi, c, r=r: (hi[:, 0] > r[0]) & (lo[:, 0] < r[1]) & (np.abs(c[:, 2]) > r[2] - 30) & (np.abs(c[:, 2]) < r[3] + 30) & (c[:, 1] > 0); A = cuts(A, *[((lambda P, v=v: P[:, 0] - v), Z) for v in r[:2]], *[((lambda P, v=v: np.abs(P[:, 2]) - v), Z) for v in r[2:]])
    A = cuts(A, (lambda P: P[:, 1] - 168, lambda lo, hi, c: (c[:, 0] < -150) & (c[:, 0] > -650)))
    c = flat(A); n = A[..., 3:6].mean(1); x, y, z = c.T; az = np.abs(z); b = y - belt(x); pt = part(A); body = (pt < 3) & ((az > 70) | (x < -545)); slot = np.full(len(A), 'Fleet_hull', 'U14')
    slot[x < -900] = 'Fleet_dark'
    for a0, a1, s in (BLUE if lod < 3 else BLUE[1:2]): q = x + y * s; slot[(q > a0) & (q < a1) & body] = 'Fleet_blue'
    deep = np.zeros(len(A), bool)
    if lod < 3:
        for x0, x1, z0, z1 in RADS: slot[(x > x0) & (x < x1) & (az > z0) & (az < z1) & (n[:, 1] > .5) & (y > 0) & (pt == 0)] = 'Fleet_rad'
        deep |= (np.abs(b) < 6) & (x > -905) & (x < 640) & body & (az > 100)
    if lod < 2:
        for p, h, s in GAPS: deep |= (np.abs(x + np.abs(b) * s - p) < h) & body & (y < 168) & (pt != 2)
    slot[deep] = 'Fleet_dark'; A = wrapuv(A); M = Model(); q = slot == 'Fleet_rad'; A[q, :, 6] = A[q, :, 0] / RIB; A[q, :, 7] = A[q, :, 2] / RIB
    if lod < 2:
        A, W = sink(A, deep, (6, 5)[lod]); W2 = np.zeros((0, 3, 8))
        if lod == 0: A, W2 = sink(A, q, 1.6)
        W = boxuv(np.concatenate([W, W2])); M.add(W, 'Fleet_dark', sector(W[..., :3].mean(1)))
    M.add(A, slot, sector(c)); return M, A
def heavy(lod):   # a rounded three-gun turret, 30 m across
    s = 1.12; sh = lambda P: np.maximum(un(ell(P, (0, 9, 0), (26, 11, 21)), sweep(P, 0, [-6, 8, 28, 34], [10, 10, 9.5, 9.5], 0, [8, 8, 5, 2], [18, 17, 12, 6], 2.6), 8), -P[1] + F(1.5)); return gunhouse(sh, (-28, 0, -23), (37, 22, 23), s, lod, (-8, 0, 8), 21)
def gunhouse(sh, lo, hi, s, lod, zs, foot):
    t = ((1800, 500, 160, 60) if s > 1 else (420, 180, 60, 40))[lod]; O = [(boxuv(move(solid(sh, lo, hi, (hi[0] - lo[0]) / 60, t), s=s), 25), 'Fleet_hull')]; n = (14, 7, 4, 3)[lod] if s > 1 else (9, 5, 3, 3)[lod]
    if lod < 3 or s > 1:
        for z in zs: O.append((move(lathe((22, 9.7, z), (1, .03, 0), [(0, 2.7), (26, 2.4), (26.1, 1.9), (52, 1.6), (52.1, 2.4), (61, 2.4), (61.1, 1.2), (57, 1.1)] if lod < 1 else [(0, 2.4), (61, 1.8)], n), s=s), 'Fleet_dark'))
    if lod < 3: O.append((move(lathe((0, -9, 0), (0, 1, 0), [(0, foot), (10.6, foot), (11.4, foot - 1)], (32, 14, 8)[lod]), s=s), 'Fleet_dark'))
    return O
def light(lod): sh = lambda P: np.maximum(un(ell(P, (0, 9, 0), (26, 11, 21)), sweep(P, 0, [-6, 8, 28, 34], [10, 10, 9.5, 9.5], 0, [8, 8, 5, 2], [18, 17, 12, 6], 2.6), 8), -P[1] + F(1.5)); return gunhouse(sh, (-28, 0, -23), (37, 22, 23), .5, lod, (-6, 6), 21)
# the command center: a lens of glass on the sail, one story high; the room fills its front
DECK, HT, LENS, X0 = 312.0, CR.SPEC['big']['HT'], (-455.0, 90.0, 42.0), -379.0
def lens(t): c, q = np.cos(t), np.sin(t); return LENS[0] + np.sign(c) * np.abs(c) ** (2 / 2.4) * LENS[1], np.sign(q) * np.abs(q) ** (2 / 2.4) * LENS[2]
front = lambda x: LENS[0] + LENS[1] * (1 - (abs(x) / LENS[2]) ** 2.4) ** (1 / 2.4) - X0 - .30
ROOM = lambda A: move(A, np.array([[0, 0, 1], [0, 1, 0], [-1, 0, 0]]), (X0, DECK, 0))   # room frame to ship frame
def bridge(M, lod):
    (bx, ba, bb_), y = LENS, DECK
    n = (96, 48, 24, 16)[lod]; ts = np.linspace(0, 2 * np.pi, n + 1); s_ = np.linspace(0, 1, 4000) * 2 * np.pi; px, pz = lens(s_); L = np.r_[0, np.cumsum(np.hypot(np.diff(px), np.diff(pz)))]; ts = np.interp(np.linspace(0, L[-1], n + 1) + L[-1] / n / 2, np.r_[L, L[1:] + L[-1]], np.r_[s_, s_[1:] + 2 * np.pi])
    k = (1, 1, 2, 3)[lod]; top = [(y + HT + d, bx + q, 0, ba * a, bb_ * b) for d, q, a, b in ((.01, 0, .97, .97), (0, 0, 1.008, 1.012), (.9, 0, 1.016, 1.03), (1.8, -1, 1.0, 1.0), (3.4, -3, .94, .92), (5.6, -7, .82, .78), (8, -12, .64, .58), (9.6, -17, .42, .36), (10.4, -20, .18, .15))]; low = [(y - d, bx, 0, ba * a, bb_ * b) for d, a, b in ((24, .90, .72), (17, .925, .77), (10, .955, .86), (4.6, .99, .965), (2, 1.012, 1.02), (.7, 1.012, 1.02), (.06, 1.0, 1.0))]
    M.add(boxuv(loft(top[::k] + top[-1:] * (k > 1), n, m=ts)), 'Fleet_hull', 'Tower'); M.add(boxuv(loft(low[::k] + low[-1:] * (k > 1), n, m=ts)), 'Fleet_hull', 'Tower')
    for i in range(n):
        (x0, z0), (x1, z1) = lens(ts[i]), lens(ts[i + 1]); mx, mz = (x0 + x1) / 2, (z0 + z1) / 2; out = np.array([mx - bx, 0, mz * 3]); room = abs(mz) < CR.SPEC['big']['X'] and mx > X0; q = quad((x0, y, z0), (x1, y, z1), (x1, y + HT, z1), (x0, y + HT, z0), uv=CR.uv('pane', np.array([0, 1, 1, 0]) * .125 + (i % 8) * .125, [1, 1, 0, 0])) if room or lod > 1 else CR.cabins((x0, z0), (x1, z1), y, HT, i); M.add(CR.face(q, out), ('glass' if room else 'Cic_Card') if lod < 2 else 'litW1', 'Bridge')
        if lod == 0: a = -math.atan2(z1 - z0, x1 - x0); b = boxes((x0, y + HT / 2, z0), (.22, HT, .5), yaw(a).T); b[..., 6:8] = CR.uv('_dark', .5, .5); M.add(b, 'Cic_Card', 'Bridge')
    if lod < 2: M.add(ROOM(CR.room('big', front, lod)), 'Cic_Card', 'Bridge')
    M.add(lathe((bx - 30, y + 11, 0), (-.45, 1, 0), [(0, 5), (26, 2.2), (52, .9)], (12, 6, 4, 3)[lod]), 'Fleet_dark', 'Tower'); q = np.array([bx - 30, y + 11, 0]) + np.array([-.45, 1, 0]) / math.hypot(.45, 1) * 53; M.add(octa(q, (1.4, 2, 4, 7)[lod]), 'lampR', 'Tower')
def build(lod):
    M, A = skin(lod); hit = rays(A); down = lambda x, z: float(hit([[x, 320 if abs(z) > 90 or x > -150 else 260, z]], [[0, -1, 0]])[2][0, 1]); H, L, Q_ = heavy(lod), light(lod), light(min(lod + 1, 2))
    def place(O, p, yw, s=1.0):
        for a, k in O: M.add(move(a, yaw(yw), p, s), k, sector(np.array([p]))[0])
    for x, z, r in ((-640, 0, math.pi), (96, 0, 0), (236, 0, 0), (478, 136, -.08), (478, -136, .08)): place(H, (x, down(x, z) + 4, z), r)
    for i, x in enumerate((-420, -270, -120, 30, 170)):
        for sg in (1, -1): z = sg * (232 - max(0, x) * .14); place(L, (x, down(x, z) + 1, z), sg * (.5 if i % 2 else .85))
    if lod < 2:   # point defence along the shoulders
        for i, x in enumerate(range(-480, 860, 118)):
            for sg in (1, -1): z = sg * float(rf[1](np.float32(x))) * (1.0 if x > 250 else 1.30); place(Q_, (x, down(x, z) + .4, z), sg * (.9 + .5 * (i % 3 - 1)), .46)
    # windows: rows of cabins on the flanks, more in the belt groove and up the sail
    pitch, off, w = ((5.2, .12, 3.1), (15.6, .5, 9.0), (62, 1.4, 30), (0, 0, 0))[lod]
    if lod < 3:
        g = np.arange(-860, 880, pitch); O, D, K = [], [], []
        for r, k in ((20, .62), (27, .45), (-30, .4), (-37, .62), (0, .8)):
            for sg in (1, -1): q = np.c_[g, belt(g) + r, np.full(len(g), sg * 420.)]; m = seen(q, k if lod < 2 else k * .8, int(r * 7 + sg)) & (np.sin(g * .021 + r) + np.sin(g * .0083 + r * 3 + sg) > -.75) & ((r != 0) | (g < 630)); O.append(q[m]); D.append(np.tile([0, 0, -sg], (m.sum(), 1)))
        for r in np.arange(152, 298, 7.5 if lod < 2 else 30):
            gs = np.arange(-600, -230, pitch); 
            for sg in (1, -1): q = np.c_[gs, np.full(len(gs), r), np.full(len(gs), sg * 200.)]; m = seen(q, .4, int(r + sg)) & (np.sin(gs * .05 + r * .9) > -.4); O.append(q[m]); D.append(np.tile([0, 0, -sg], (m.sum(), 1)))
        O, D = np.concatenate(O), np.concatenate(D).astype(float); t, i, P = hit(O, D); ok = (i >= 0) & (i < len(A)); i, P, O = i[ok], P[ok], O[ok]; N = A[i, :, 3:6].mean(1); N /= np.linalg.norm(N, axis=1)[:, None]; ok = (np.abs(N[:, 1]) < .75) & (np.abs(P[:, 2]) > 26); P, N = P[ok], N[ok]
        q = panes(P, N, (1, 0, 0), w, 1.7 if lod < 2 else 2.2, off); k = np.random.default_rng(3).random(len(P)); sl = np.where(k < .6, 'litW1', np.where(k < .74, 'litC', 'glassOff')) if lod == 0 else np.full(len(P), 'litW1'); M.add(q, np.repeat(sl, 2), np.repeat(sector(P), 2))
    C = np.concatenate([boxes(c, z) for g in (-1, 1) for c, z in (((352, g * 86.5, 0), (42, 16, 150)), ((352, 0, g * 67), (42, 160, 17)))]) if lod > 1 else solid(lambda P: np.maximum(cut(box(P, (352, 0, 0), (42, 190, 152), 12), box(P, (361, 0, 0), (90, 157, 116.6), 5), 3), F(-99)), (328, -100, -80), (378, 100, 80), 1.5 if lod < 2 else 3, (1500, 500, 160, 90)[lod]); M.add(boxuv(C), 'Fleet_hull', 'Bow')   # the frame round the bay's mouth
    # engines
    for sg in (1, -1):
        for i in range(2):
            z, r = sg * (150 + (i - .5) * 62), 30; n = (40, 20, 10, 6)[lod]; p = (-988, 5, z); M.add(lathe(p, (-1, 0, 0), [(0, r * .8), (6, r * .84), (30, r * 1.04), (46, r * 1.0), (46.1, r * .93), (16, r * .84)] if lod < 2 else [(0, r * .84), (46, r), (22, r * .8)], n), 'nozzle' if lod < 2 else 'Fleet_dark', 'Stern'); M.add(lathe((-1006, 5, z), (-1, 0, 0), [(0, r * .85), (0.01, 0)] if lod else [(0, r * .85), (0, r * .5), (3, r * .3), (6, 0)], n), 'Fleet_plasma', 'Stern')
            if lod == 0:   # a ribbed ring where the engine leaves the hull
                M.add(lathe((-988, 5, z), (-1, 0, 0), [(0, r * 1.02), (4, r * 1.04), (4.1, r * .9), (8, r * .9), (8.1, r * 1.05), (12, r * 1.05), (12.1, r * .9)], n), 'Fleet_dark', 'Stern')
    # lamps on short stalks: red to port, green to starboard is glb +z; white on keel, fins and bow
    for p, d, k in (((-300, 0, -420), (0, 0, 1), 'lampR'), ((-300, 0, 420), (0, 0, -1), 'emi_0p29_16_1'), ((800, 0, -420), (0, 0, 1), 'lampR'), ((800, 0, 420), (0, 0, -1), 'emi_0p29_16_1'), ((700, 300, 113), (0, -1, 0), 'lampW'), ((700, 300, -113), (0, -1, 0), 'lampW'), ((-250, -300, 60), (0, 1, 0), 'lampW'), ((-250, -300, -60), (0, 1, 0), 'lampW')):
        q = hit([p], [d])[2][0] - np.array(d) * 1.2; M.add(octa(q, (1.1, 1.8, 3.5, 6)[lod]), k, sector(np.array([q]))[0])
    bridge(M, lod); return M.get()
def far(A, k):   # one paint for the far versions: every colour is a swatch on the fleet card
    civil = any(n.startswith('Civ_') for n in set(k)); m, C, name = (FP.FAR2, FP.CARD2, 'M_Civ_Far') if civil else (FP.FAR, FP.CARD, 'M_Fleet_Far'); A = A.copy()
    for a, b in m.items(): A[k == a, :, 6:8] = FP.swatch(b, C)
    assert not set(k) - set(m), set(k) - set(m); return A, np.full(len(k), name)
def save(out, ship, lod, A, k, s):
    if lod > 1: A, k = far(A, k)
    names = sorted(set(k.tolist())); M = np.array([names.index(x) for x in k]); row = {}
    for q in sorted(set(s.tolist())): m = s == q; B = A[m]; VP.write(f'{out}/SM_{ship}_VR_{q}' + (f'_LOD{lod}' if lod else '') + '.glb', B, M[m], names); row[q] = (int(m.sum()), len(set(M[m].tolist())))
    print(ship, 'LOD%d' % lod, len(A), row, flush=True)
if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for lod in ([int(v) for v in sys.argv[2].split(',')] if len(sys.argv) > 2 else range(4)): save(out, 'Yehoshua', lod, *build(lod))
