"""python3 shilo_vr.py <out dir> <folder with today's sections> [distances]   Shilo's streamlined station (Tov's pick B) as game sections, four distances each, and her drum, which turns inside the fixed band.
Bay, Gallery and Command keep their own files with their crews, pads and lamps; the new hull closes round them. The frigate clamp at the foot of the arm is taken over as it is."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gamekit import *; import vrparts as VP, fleetpaint as FP, cicroom as CR, yehoshua_vr as YV; PI = math.pi
OLD = sys.argv[2] if len(sys.argv) > 2 else '/work/out2'
tw = lambda r: max(1, round(2 * PI * r / TILE))
def sect(c, drum=False): return (VP.drum if drum else VP.shilo)(c)
class Part:
    def __init__(s, drum=False): s.M = Model(); s.drum = drum
    def add(s, A, k, at=None):
        A = np.asarray(A); c = A[..., :3].mean(1)
        if len(A): s.M.add(A, k, sect(c, s.drum) if at is None else np.full(len(A), at) if isinstance(at, str) else np.full(len(A), sect(np.array([at], float), s.drum)[0]))
    def surf(s, *a, at=None, **k): s.add(*surf(*a, **k), at=at)
def ring(marks, d, w=8.0):   # grooves: where the skin is pressed in, and its doubled edges
    e = [v + s * w / 2 + t for v in marks for s in (-1, 1) for t in (-.002, .002)]; return e, lambda u: np.where(np.min([np.abs(u - v) for v in marks], 0) < w / 2, float(d), 0.0) if len(marks) else np.zeros(np.shape(u))
def paint(u, *bands, base='Fleet_hull'):
    k = np.full(np.shape(u), base, 'U14')
    for a, b, p in bands: k[(u > a) & (u < b)] = p
    return k
def drum(lod):
    P = Part(True); nv = (96, 48, 24, 14)[lod]; n = (20, 11, 7, 5)[lod]; vs = np.linspace(0, 1, nv + 1); zs, rs = [226, 262, 330, 420, 480, 520, 536, 541], [292, 300, 306, 292, 256, 206, 150, 92]; f0 = turned(zs, rs)
    for s, z0 in ((1, 0), (-1, 80)):   # the after end starts 80 m farther aft, behind the fixed band
        g = [262, 464] if lod < 2 else []; e, dep = ring(g, 8); m = [226, 346, 396, 436, 452, 541] + e + ([276, 326] if lod < 2 else []); us = steps(m, n)
        if s > 0: f = f0
        else:   # mirrored, and stretched so its open end meets the band at z -146
            def f(u, v): P_, C = f0(u, v); q = lambda A: np.concatenate([A[..., :2], -np.where(A[..., 2:] < 330, 330 - (330 - A[..., 2:]) * (184 / 104), A[..., 2:])], -1); return q(P_), q(C)
        def slot(u, v):
            k = paint(u, (346, 396, 'Fleet_win'), (436, 452, 'Fleet_blue'), *[(a - 4, a + 4, 'Fleet_dark') for a in g]); t = (v * 12) % 1
            if lod < 2: k[(u > 276) & (u < 326) & (t > .25) & (t < .75)] = 'Fleet_rad'   # twelve radiator panels: they show that the drum turns
            return k
        P.surf(f, us, vs, tw(300), slot, depth=dep); z = 226 if s > 0 else -146; P.add(lathe((0, 0, z), (0, 0, -s), [(0, 292), (.01, 250)], nv), 'Fleet_dark')
        for i in range(12 if lod < 2 else 0): t = 2 * PI * (i + .0) / 12; P.add(octa((295 * math.cos(t), 295 * math.sin(t), s * (520 - 40 - (0 if s > 0 else 0)) * .0 + (z + s * 14)), (1.5, 2.2)[lod]), 'lampW')
    P.surf(turned([-150, 40, 230], [250, 250, 250]), [-150, 0, 230], vs, tw(250), 'Fleet_win'); return P.M.get()
def towertop(P): return sweep(P, 1, [200, 280, 350, 430, 480, 500, 512], 0, [30, 34, 38, 40, 40, 40, 40], [160, 106, 79, 70.18, 70.18, 76, 81], [190, 136, 102, 92, 92, 97, 102], [2.2, 2.2, 2.4, 3.2, 3.2, 3, 3])
def band(P): return un(rev(P, 2, [-124, -118, -60, 40, 140, 198, 204], [262, 280, 296, 300, 296, 280, 262]), towertop(P), 90)
def housing(P):
    d = sweep(P, 2, [1096, 1112, 1150, 1206, 1360, 1514, 1570, 1608, 1624], [2, 0, -4, -8, -8, -8, -4, 0, 2], [-60, -76, -104, -122, -124, -122, -104, -76, -60], [14, 44, 96, 136, 140, 136, 96, 44, 14], [12, 38, 82, 116, 120, 116, 82, 38, 12], 3.6)
    d = un(d, rev(P, 2, [1000, 1450, 1650], [84 - 3, 97, 109]), 60); d = cut(d, box(P, (-326, 0, 1360), (400, 900, 640), 0), 14); return cut(d, box(P, (-160, -124.2, 1360.5), (490, 188, 277), 2), 5)
def smoothpart(P, fn, lo, hi, h, tris, lod, lines=(), paints=None, uvc=None):
    A = solid(fn, lo, hi, h, tris); A = YV.cuts(A, *lines); c = A[..., :3].mean(1); P.add(boxuv(A) if uvc is None else uvc(A), 'Fleet_hull' if paints is None else paints(c, A)); return A
def boxed(lod):   # the clamp as it stands today, with the grips a berthed frigate needs
    import gidon_paint as GP; j, B = GP.read(f'{OLD}/SM_Shilo_VR_Arm' + ('_LOD1' if lod else '') + '.glb'); V, K = [], []
    for p in j['meshes'][0]['primitives']: A = p['attributes']; v = np.concatenate([GP.acc(j, B, A[q]) for q in ('POSITION', 'NORMAL', 'TEXCOORD_0')], 1)[GP.acc(j, B, p['indices']).reshape(-1, 3).astype(int)]; V.append(v); K += [j['materials'][p['material']]['name']] * len(v)
    V, K = np.concatenate(V), np.array(K); L, lo, hi, n = VP.comps(V[..., :3]); m = VP.box(lo, hi, ((-60, -760, 2060), (60, -676, 2270)))[L]; K = np.where(np.char.endswith(K, ('hullA')) | np.char.endswith(K, 'hullB') | np.char.endswith(K, 'hullC') | np.char.endswith(K, 'worn') | np.char.endswith(K, 'under'), 'Fleet_hull', np.where(np.char.find(K, 'dark') >= 0, 'Fleet_dark', K)); return V[m], K[m]
CEN = {'emi_0p12_0p5_0p95': 'cy', 'emi_0p9_0p5_0p14': 'am', 'emi_0p12_0p7_0p4': 'gr', 'emi_0p05_0p14_0p24': 'soft', 'emi_2_1p75_1p4': 'cl', 'room_wall': 'wall', 'room_floor': 'floor', 'room_ceil': 'ceil', 'mech': 'seat', 'rail': 'trim', 'copper': 'trim', 'black': 'dark', 'Shilo_dark': 'dark', 'Shilo_darkB': 'dark', 'Shilo_hangar': 'wall', 'litW0': 'warm', 'litW1': 'warm', 'litW2': 'warm', 'litC': 'cl', 'glassOff': 'dark'}
def room(name, lod):
    """the command deck and the gallery as they stand, crew places untouched: screens become pictures, 25 paints become three, and the deck's angular roof and belly go, because the smooth tower closes round it"""
    import gidon_paint as GP; f = f'{OLD}/SM_Shilo_VR_{name}' + ('_LOD1' if lod else '') + '.glb'; j, B = GP.read(f); V, K = [], []
    for p in j['meshes'][0]['primitives']: A = p['attributes']; v = np.concatenate([GP.acc(j, B, A[q]) for q in ('POSITION', 'NORMAL', 'TEXCOORD_0')], 1)[GP.acc(j, B, p['indices']).reshape(-1, 3).astype(int)]; V.append(v); K += [j['materials'][p['material']]['name']] * len(v)
    V, K = np.concatenate(V).astype(float), np.array(K); L, lo, hi, n = VP.comps(np.round(V[..., :3], 3)); size = np.sort(hi - lo, 1); emi = np.isin(K, ('emi_0p12_0p5_0p95', 'emi_0p9_0p5_0p14', 'emi_0p12_0p7_0p4', 'emi_0p05_0p14_0p24')); back = K == 'emi_0p02_0p06_0p11'
    keep = ~emi & (size[L][:, 1] > (.10, .5)[min(lod, 1)]) | back
    if name == 'Command': keep &= (hi[L][:, 1] > 527.6) & (lo[L][:, 1] < 540.4)
    V, K, L, back = V[keep], K[keep], L[keep], back[keep]; X = V[..., :3]; nn = np.cross(X[:, 1] - X[:, 0], X[:, 2] - X[:, 0]); nn /= np.maximum(np.linalg.norm(nn, axis=1), 1e-12)[:, None]; r = np.cross([0, 1, 0], nn); q = np.linalg.norm(r, axis=1); r[q < .2] = [1, 0, 0]; r /= np.linalg.norm(r, axis=1)[:, None]; w = np.cross(nn, r); a, b = (X * r[:, None]).sum(2), (X * w[:, None]).sum(2)
    out = np.full(len(K), 'Cic_Card', 'U14'); out[K == 'glass'] = 'glass'; hull = np.char.find(K, 'hullA') >= 0; hull |= np.char.find(K, 'hullC') >= 0; hull |= np.char.find(K, 'hullB') >= 0; out[hull] = 'Fleet_hull'; out[np.char.endswith(K, 'trim')] = 'Fleet_blue'
    for k in set(K[out == 'Cic_Card']) - {'emi_0p02_0p06_0p11'}: V[K == k, :, 6:8] = CR.uv('_' + CEN[k], .5, .5)
    g = np.unique(np.c_[L[back], np.round(nn[back] * 4)], axis=0, return_inverse=True)[1].reshape(-1); m = g.max() + 1 if len(g) else 0; a_, b_ = a[back], b[back]; l0, l1, h0, h1 = np.full(m, 1e9), np.full(m, 1e9), np.full(m, -1e9), np.full(m, -1e9); np.minimum.at(l0, g, a_.min(1)); np.maximum.at(h0, g, a_.max(1)); np.minimum.at(l1, g, b_.min(1)); np.maximum.at(h1, g, b_.max(1)); big = ((h0 - l0) > .25) & ((h1 - l1) > .2); u, v = (a_ - l0[g][:, None]) / np.maximum(h0 - l0, 1e-6)[g][:, None], 1 - (b_ - l1[g][:, None]) / np.maximum(h1 - l1, 1e-6)[g][:, None]; pic = np.random.default_rng(2).integers(0, 8, m)[g]; uvs = np.zeros((len(g), 3, 2))
    for i in range(8): t = pic == i; uvs[t] = CR.uv(f's{i}', np.clip(u[t], 0, 1), np.clip(v[t], 0, 1))
    uvs[~big[g]] = CR.uv('_dark', .5, .5); V[back, :, 6:8] = uvs; print('  ', name, 'LOD%d' % lod, len(V), 'triangles,', int(big.sum()), 'screens', flush=True); 
    if name == 'Command': V, out = hollow(V, out)
    return V, out
# the hall: 48 m of the front, open through all three decks and a clerestory above them, with the plotting table on its floor
HX, HB, FLOOR, HZ, RISE, RIM, SKY = 24.4, 119.0, 528.0, 136.0, 6.2, (89.5, 110.5, 2.8), 546.25
def edge(x): return 40 + RIM[1] * (1 - np.abs(np.asarray(x, float) / RIM[0]) ** RIM[2]) ** (1 / RIM[2])   # how far forward the new glass stands
front = lambda x: float(edge(x)) - HZ - .3
HALL = lambda A: move(A, np.eye(3), (0, FLOOR, HZ))
def hollow(V, K):
    A, k = [], []
    for q in sorted(set(K.tolist())):
        a = YV.cuts(V[K == q], *[(f, lambda lo, hi, c: hi[:, 2] > HB) for f in (lambda P: P[:, 0] - HX, lambda P: P[:, 0] + HX)], (lambda P: P[:, 2] - HB, lambda lo, hi, c: np.abs(c[:, 0]) < HX)); c = a[..., :3].mean(1); a = a[~((np.abs(c[:, 0]) < HX) & (c[:, 2] > HB))]; A.append(a); k += [q] * len(a)
    return np.concatenate(A), np.array(k)
def hall(P, lod):
    top = SKY - .05; tint = lambda A, k: (A.__setitem__((..., slice(6, 8)), CR.uv('_' + k, .5, .5)), A)[1]; put = lambda A, k='Cic_Card': P.add(A, k, at='Command'); a, b, p = RIM
    rim = lambda t: (np.sign(np.cos(t)) * np.abs(np.cos(t)) ** (2 / p) * a, 40 + np.sign(np.sin(t)) * np.abs(np.sin(t)) ** (2 / p) * b)
    if lod < 2:
        put(HALL(CR.room('grand', front, lod))); xs = np.linspace(-HX, HX, 13 if lod == 0 else 9)
        for i, (x0, x1) in enumerate(zip(xs[:-1], xs[1:])): put(CR.face(quad((x0, FLOOR, edge(x0)), (x1, FLOOR, edge(x1)), (x1, top, edge(x1)), (x0, top, edge(x0))), (0, 0, 1)), 'glass')
        for i, x in enumerate(xs): e = i in (0, len(xs) - 1); put(tint(boxes((x, (FLOOR + top) / 2, float(edge(x)) - (1.6 if e else 0)), (.9 if e else .3, top - FLOOR, 4.2 if e else .6)), 'trim' if e else 'dark'))
        if lod == 0: [put(tint(boxes(((x0 + x1) / 2, y, float(edge((x0 + x1) / 2))), (x1 - x0, .22, .4)), 'dark')) for y in (534.0, 540.45) for x0, x1 in zip(xs[:-1], xs[1:])]
        for s in (-1, 1): put(tint(CR.face(quad((s * (HX + .05), 527.8, HB), (s * (HX + .05), 527.8, 147.6), (s * (HX + .05), 540.1, 147.6), (s * (HX + .05), 540.1, HB)), (s, 0, 0)), 'wall'))   # the end wall of the decks beside the hall
        # the slab between the decks and the clerestory, open over the hall
        n = 26 if lod == 0 else 14; X = np.unique(np.r_[np.linspace(-92, 92, n), -HX, HX]); X = X[(np.abs(np.abs(X) - HX) < 1e-9) | (np.abs(np.abs(X) - HX) > 1)]; h = lambda x: 114.6 * max(0, 1 - abs(x / 93.4) ** 2.8) ** (1 / 2.8)
        for x0, x1 in zip(X[:-1], X[1:]):
            mid = abs(x0 + x1) / 2 < HX; z = [(40 - h(x0), HB if mid else 40 + h(x0)), (40 - h(x1), HB if mid else 40 + h(x1))]
            for y, d in ((540.04, -1), (540.82, 1)): put(tint(CR.face(quad((x0, y, z[0][0]), (x1, y, z[1][0]), (x1, y, z[1][1]), (x0, y, z[0][1])), (0, d, 0)), 'ceil'))
        t0 = math.acos((HX / a) ** (p / 2)); s_ = np.linspace(math.pi - t0, 2 * math.pi + t0, 4000); px, pz = rim(s_); L = np.r_[0, np.cumsum(np.hypot(np.diff(px), np.diff(pz)))]; n = (96, 40)[lod]; t = np.interp(np.linspace(0, L[-1], n + 1), L, s_); R = np.stack(rim(t), 1)
        for i in range(n):
            q = CR.cabins(R[i], R[i + 1], 540.8, SKY - 540.8, i); o = R[i:i + 2].mean(0) - [0, 40]; put(CR.face(q, (o[0], 0, o[1])))
            if lod == 0: d = R[i + 1] - R[i]; put(tint(boxes((R[i][0], (540.8 + SKY) / 2, R[i][1]), (.25, SKY - 540.8, .6), yaw(-math.atan2(d[1], d[0])).T), 'dark'))
    else:
        w = HX if lod == 2 else HX * 1.2; put(boxes((0, 537, 146), (2 * w, 17, 12)), 'litC')
def dome(P, lod):   # the smooth lip and roof round the three glass decks
    n = (80, 44, 24, 14)[lod]; k = (1, 1, 2, 3)[lod]; low = [(494, 0, 40, 69, 90), (505, 0, 40, 78, 99.5), (510, 0, 40, 82, 104), (516, 0, 40, 86.5, 108.2), (521, 0, 40, 90.5, 111.5), (524.5, 0, 40, 93.4, 114.2), (526.6, 0, 40, 94, 115), (527.75, 0, 40, 93.2, 114)]; top = [(y + RISE, 0, 40, u, v) for y, u, v in ((540.05, 93.4, 114.6), (540.25, 95.4, 117), (541.6, 96, 117.6), (543.6, 93.5, 115), (547, 84, 103), (551, 66, 80), (554, 45, 54), (556, 20, 24))]
    for r, c in ((low, (False, True)), (top, (True, True))): A = loft(r[::k] + r[-1:] * (k > 1), n, p=2.8, cap=c); P.add(boxuv(A), 'Fleet_hull', at=(0, 520, 40))
    hall(P, lod)
    if lod < 2: P.add(boxuv(np.concatenate([q for q in [loft([(540.0, 0, 40, 93.3, 114.5), (540.1, 0, 40, 94.8, 116), (540.76, 0, 40, 94.8, 116), (540.86, 0, 40, 93.3, 114.5)], n, p=2.8, cap=(False, False))]])), 'Fleet_hull', at=(0, 520, 40))
    P.add(lathe((0, 554 + RISE, 40), (0, 1, -.05), [(0, 9), (3, 6), (34, 2.6), (70, 1.0)] if lod < 2 else [(0, 7), (70, 1)], (14, 8, 5, 3)[lod]), 'Fleet_dark', at=(0, 520, 40)); P.add(octa((0, 625 + RISE, 36.4), (1.6, 2.4, 6, 10)[lod]), 'lampR', at=(0, 520, 40))
    for x, z, r in ((0, 96, 8), (0, -10, 6)) if lod < 2 else (): P.add(lathe((x, 543 + RISE, z), (0, 1, 0), [(0, r * 1.0)] + [(r * .9 + r * math.sin(a), r * math.cos(a)) for a in np.linspace(0, PI / 2, 5)], (20, 10)[lod]), 'Fleet_hull', at=(0, 520, 40))
    if lod > 1: A = loft([(527.7, 0, 40, 88, 109), (540.1 + RISE, 0, 40, 90, 111)], n, p=2.8); P.add(A, 'Fleet_win', at='Command'); P.add(boxes((-116, -66, 1360), (10, 12, 150)), 'Fleet_win', at='Gallery')
def station(lod):
    P = Part(); nv = (72, 36, 20, 12)[lod]; vs = np.linspace(0, 1, nv + 1); hi, mid = lod == 0, lod < 2; g = lambda *a: list(a) if mid else []
    # the fixed band with the tower
    by = lambda a: (lambda Q: Q[:, 1] - a); bz = lambda a: (lambda Q: Q[:, 2] - a); up = lambda lo, h, c: c[:, 1] < 200; lines = [(bz(40 + s * 5), up) for s in (-1, 1)] if mid else []; lines += [(bz(a), up) for a in ((92, 108) if lod < 3 else ())]
    def pt(c, A): k = np.full(len(c), 'Fleet_hull', 'U14'); q = c[:, 1] < 200 + 0 * c[:, 0]; r = np.hypot(c[:, 0], c[:, 1]) < 304; mid and k.__setitem__((np.abs(c[:, 2] - 40) < 5) & q & r, 'Fleet_dark'); k[(c[:, 2] > 92) & (c[:, 2] < 108) & q & r & (lod < 3)] = 'Fleet_blue'; return k
    def rnd(A): A = boxuv(A); c = A[..., :3].mean(1); m = c[:, 1] < 210; t = np.arctan2(A[..., 1], A[..., 0]) / (2 * PI) * tw(296); t -= np.round((t - t[:, :1]) / tw(296)) * tw(296); A[m, :, 6] = A[m, :, 2] / TILE; A[m, :, 7] = t[m]; m = ~m; t = np.arctan2(A[..., 2] - 40, A[..., 0]) / (2 * PI) * 6; t -= np.round((t - t[:, :1]) / 6) * 6; A[m, :, 6] = t[m]; A[m, :, 7] = A[m, :, 1] / TILE; return A
    T = smoothpart(P, band, (-304, -304, -128), (304, 512, 208), (3.5, 4.5, 7, 9)[lod], (11000, 3200, 700, 260)[lod], lod, lines, pt, rnd); hit = YV.rays(T)
    if lod < 3:   # cabins up the tower
        pitch, w, off = ((5.4, 3.0, .12), (16.2, 9, .5), (50, 28, 1.4))[lod]; O, D = [], []
        for r in np.arange(296, 500, 9 if mid else 36):
            for ax, sg in ((0, 1), (0, -1), (2, 1), (2, -1)):
                q = np.arange(-110, 110, pitch); o = np.zeros((len(q), 3)); o[:, 1] = r; o[:, ax] = sg * 400 + (40 if ax == 2 else 0); o[:, 2 - ax] = q + (40 if ax == 0 else 0); d = np.zeros((len(q), 3)); d[:, ax] = -sg; m = YV.seen(q, .5, int(r * 4 + ax + sg)) & (np.sin(q * .06 + r) > -.5); keep = np.ones(len(q), bool)
                if ax == 0 and sg == -1: keep = ~((abs(r - 455) < 26) & (np.abs(o[:, 2] - 42) < 34))   # the wall where the Contic brothers work stays bare
                O.append(o[m & keep]); D.append(d[m & keep])
        O, D = np.concatenate(O), np.concatenate(D); t, i, Q = hit(O, D); ok = i >= 0; Q, i, D = Q[ok], i[ok], D[ok]; N = T[i, :, 3:6].mean(1); N /= np.linalg.norm(N, axis=1)[:, None]; ok = (np.abs(N[:, 1]) < .55) & ((N * -D).sum(1) > .62); Q, N, D = Q[ok], N[ok], D[ok]
        for ax in (0, 2): m = (np.abs(D[:, ax]) > .5) & ~((np.abs(Q[:, 1] - 455) < 9) & (np.abs(Q[:, 2] - 42) < 12) & (Q[:, 0] < 0)); q = YV.panes(Q[m], N[m], (0, 0, 1) if ax == 0 else (1, 0, 0), w, 1.7 if mid else 2.6, off); P.add(q, np.repeat(np.where(np.random.default_rng(ax).random(m.sum()) < (.62 if hi else 2), 'litW1', 'glassOff'), 2))
    dome(P, lod)
    # spine: a waisted hull that flares to the drum and to the bow
    zs, rs = [500, 520, 640, 800, 1000, 1200, 1450, 1650, 1900, 2140, 2300, 2420, 2440], [150, 146, 96, 76, 74, 78, 82, 104, 90, 84, 104, 150, 158]; gr = [z for z in range(700, 2400, 170) if not 1096 < z < 1630] if mid else []; e, dep = ring(gr, 6, 6); f = turned(zs, rs); us = steps([500, 1510, 1840, 2290, 2440] + e, (34, 18, 10, 6)[lod]); P.surf(f, us, vs, tw(90), lambda u, v: paint(u, *[(z - 3, z + 3, 'Fleet_dark') for z in gr]), depth=dep if gr else None)
    if lod < 3:
        q = np.arange(700, 2380, (6, 18, 60)[lod]); rg = np.random.default_rng(3)
        for th in ((.045, -.045, .025, .455, .545, .475) if mid else (.03, .47)): m = (rg.random(len(q)) < .55) & (np.sin(q * .013 + th * 40) > -.5) & ((np.abs(q - 1360) > 270) | (th < .25)); u = q[m]; v = np.full(len(u), th); X, C = f(u, v); N = X - C; N /= np.linalg.norm(N, axis=1)[:, None]; P.add(YV.panes(X, N, (0, 0, 1), (3.2, 10, 34)[lod], (1.8, 1.8, 2.6)[lod], (.15, .5, 1.2)[lod]), np.repeat(np.where(rg.random(len(u)) < (.7 if hi else 2), 'litW1', 'glassOff'), 2))
    # neck, cradle, tanks, stern
    f = turned([-862, -852, -780, -640, -540, -500], [42, 122, 196, 170, 110, 90]); e, dep = ring(g(-790), 7); P.surf(f, steps([-862, -720, -696, -690, -500] + e, (14, 8, 5, 4)[lod]), vs, tw(170), lambda u, v: paint(u, (-720, -696, 'Fleet_win'), *[(z - 4, z + 4, 'Fleet_dark') for z in g(-790)]), depth=dep if mid else None)
    cut_ = [-2337, -1520, -690]; w2 = np.linspace(0, 1, (28, 16, 10, 8)[lod] + 1)
    for s in (1, -1): f = swept(2, [-2440, -2400, -2250, -950, -760, -700], 0, s * np.array([150, 190, 214, 214, 190, 150]), [20, 60, 92, 92, 60, 20], [10, 24, 34, 34, 24, 10], 2.4); e, dep = ring(g(-2000, -1240), 5, 6); P.surf(f, steps([-2440, -700] + cut_[:2] + e + ([-2160, -1040] if lod < 3 else []), (24, 12, 8, 5)[lod]), w2, 4, lambda u, v: np.where((np.abs(v - (.25 if s > 0 else .75)) < .09) & (u > -2160) & (u < -1040) & (np.abs(u + 1520) > 24), 'Fleet_rad', 'Fleet_hull') if lod < 3 else np.full(np.shape(u), 'Fleet_hull', 'U14'), depth=dep if mid else None)
    P.surf(swept(2, [-2440, -2300, -900, -700], 0, 0, [70, 46, 46, 70], [70, 40, 40, 70], 2.4), steps([-2440, -700] + cut_[:2], (8, 6, 4, 4)[lod]), w2, 3, 'Fleet_dark')
    for i in range(9):
        z = -968 - i * 156
        for y in (106, -106):
            for x in (-62, 62):
                q = np.linspace(0, PI / 2, (6, 4, 2, 2)[lod] + 1); prof = [(26 + 50 * math.sin(a), 50 * math.cos(a)) for a in q]; prof = [(-a, b) for a, b in prof[::-1]] + prof; A = lathe((x, y, z), (0, 0, 1), prof, (20, 12, 7, 5)[lod]); n = A[..., :3] - np.array([x, y, 0]); n[..., 2] = np.sign(A[..., 2] - z) * np.maximum(np.abs(A[..., 2] - z) - 26, 0); A[..., 3:6] = n / np.linalg.norm(n, axis=2, keepdims=True); A[..., 6] *= 1; tan = (i * 7 + (y > 0) * 3 + (x > 0) * 5) % 11 < 5; P.add(A, 'Fleet_tan' if tan else 'Fleet_hull', at=(x, y, z))
                if lod < 3: P.add(boxes((x * .93, math.copysign(170, y), z), (9, 44, 22)), 'Fleet_dark', at=(x, y, z))   # the saddle that holds the tank to the rail
                if hi: P.add(lathe((x, y, z - 4), (0, 0, 1), [(0, 49.5), (0, 52), (8, 52), (8, 49.5)], 20), 'Fleet_dark', at=(x, y, z))
        if mid:   # ribs of the cradle
            for s in (1, -1): f = torus(z - 78, 196, 7, 11, 2.4); a = np.linspace(.125, .375, (14, 8)[lod] + 1) + (0 if s > 0 else .5); P.surf(f, a, np.linspace(0, 1, (8, 5)[lod] + 1), 1, 'Fleet_dark', at=(0, 0, z - 78))
    f = turned([-2862, -2850, -2790, -2680, -2540, -2420, -2380], [40, 92, 140, 186, 196, 150, 40]); gs = g(-2470, -2720); e, dep = ring(gs, 8); P.surf(f, steps([-2862, -2660, -2636, -2560, -2512, -2380] + e, (22, 12, 8, 6)[lod]), vs, tw(180), lambda u, v: paint(u, (-2660, -2636, 'Fleet_blue'), (-2560, -2512, 'Fleet_win'), *[(z - 4, z + 4, 'Fleet_dark') for z in gs]), depth=dep if mid else None); P.add(lathe((0, 0, -2861), (0, 0, -1), [(0, 40), (.01, 0)], nv), 'Fleet_dark')
    # dock ring and its four arms
    nm = 16; k = .010; us = []
    for i in range(nm): c = i / nm; us += [c - k - 1e-6, c - k + 1e-6, c, c + k - 1e-6, c + k + 1e-6] if mid else [c]; us += list(np.linspace(c + k, (i + 1) / nm - k, (5, 3, 2, 1)[lod] + 1)[1:-1])
    near = lambda u: np.abs((u * nm + .5) % 1 - .5) / nm < k; ws = steps([0, .055, .16, .34, .445, .5, .555, .66, .84, .945, 1] if lod < 3 else [0, .055, .16, .34, .445, .555, .66, .84, .945, 1], (28, 12, 10, 6)[lod])
    def rs_(u, v): a = np.minimum(v, 1 - v); q = np.full(np.shape(u), 'Fleet_hull', 'U14'); q[(a > .055) & (a < .16)] = 'Fleet_win'; q[(a < .055 / 3 * 1.01)] = 'Fleet_blue'; q[(a > .34) & (a < .445)] = 'Fleet_win'; mid and q.__setitem__(near(u), 'Fleet_dark'); return q
    ws = np.unique(np.r_[ws, .0183, 1 - .0183]); f = torus(1650, 384, 58, 46); A, K = surf(f, np.array(sorted(us)) if mid else np.linspace(0, 1, nm * (2, 1)[lod - 2] + 1), ws, 3, rs_, depth=(lambda u: np.where(near(u), 7.0, 0.0)) if mid else None); win = K == 'Fleet_win'
    if win.any(): A[win, :, 6], A[win, :, 7] = A[win, :, 7] * 0, A[win, :, 7] * 0; c = A[win, :, :3]; a = np.arctan2(c[..., 1], c[..., 0]) / (2 * PI) * 48; a -= np.round((a - a[:, :1]) / 48) * 48; A[win, :, 6] = a; A[win, :, 7] = (c[..., 2] - 1650) / 24
    P.add(A, K)
    for i in range(4):
        t = PI / 4 + i * PI / 2; f0 = swept(0, [60, 90, 200, 320, 352], 0, 1650, [52, 20, 13, 20, 44], [64, 34, 24, 34, 56], 2.2); A, K = surf(f0, steps([60, 352], (14, 8, 5, 4)[lod]), w2, 2, 'Fleet_hull'); c, s = math.cos(t), math.sin(t); P.add(move(A, np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])), K, at=(200 * math.cos(t + .01), 200 * math.sin(t + .01), 1650))
    # bow docks
    gs = g(2484, 2742); e, dep = ring(gs, 8); f = turned([2380, 2400, 2450, 2560, 2680, 2790, 2850, 2867], [130, 158, 210, 268, 262, 200, 136, 60]); nb = (80, 40, 24, 12)[lod]; P.surf(f, steps([2380, 2644, 2697, 2752, 2768, 2776, 2800, 2867] + e if lod < 3 else [2380, 2560, 2644, 2697, 2752, 2800, 2867], (26, 14, 9, 7)[lod]), np.linspace(0, 1, nb + 1) + .125, tw(260), lambda u, v: paint(u, (2644, 2697, 'Fleet_win'), (2752, 2768, 'Fleet_blue'), (2776, 2800, 'Fleet_blue'), *([(2752, 2800, 'Fleet_blue')] if lod == 3 else []), *[(z - 4, z + 4, 'Fleet_dark') for z in gs]), depth=dep if mid else None); P.add(lathe((0, 0, 2866.5), (0, 0, 1), [(0, 61), (5, 50), (8, 30), (9, 0)], nb), 'Fleet_dark')
    for i in range(8):
        t = PI / 8 + i * PI / 4; d = np.array([math.cos(t), math.sin(t), 0]); n = (28, 14, 8, 6)[lod]; o = d * 262 + [0, 0, 2590]; P.add(lathe(o, d, [(0, 36), (12, 34), (18, 31), (19, 27), (19.1, 23), (8, 22)] if mid else [(0, 36), (18, 30), (18.1, 24)], n), 'Fleet_dark', at=o); P.add(lathe(o + d * (9 if mid else 18), d, [(0, 23), (.01, 0)], n), 'litW1', at=o)
        for a in (-1, 1) if mid else (): q = o + d * 14 + np.array([-d[1], d[0], 0]) * 36 * a; P.add(octa(q, (1.2, 2)[lod]), 'emi_0p29_16_1' if a > 0 else 'lampR', at=o)
    # fighter bay housing; the bay and the gallery stand in its opening
    lb = [(bz(a), lambda lo, h, c: np.ones(len(c), bool)) for a in (1510,)] + ([(bz(z + s * 3), lambda lo, h, c: np.ones(len(c), bool)) for z in (1190, 1530) for s in (-1, 1)] if mid else [])
    def hp(c, A): k = np.full(len(c), 'Fleet_hull', 'U14'); mid and k.__setitem__((np.abs(np.abs(c[:, 2] - 1360) - 170) < 3), 'Fleet_dark'); return k
    def hu(A): A = boxuv(A); t = np.arctan2(A[..., 1] + 60, A[..., 0]) / (2 * PI) * 7; t -= np.round((t - t[:, :1]) / 7) * 7; q = np.abs(A[..., 3:6].mean(1)[:, 2]) < .8; A[q, :, 6] = A[q, :, 2] / TILE; A[q, :, 7] = t[q]; return A
    smoothpart(P, housing, (-150, -250, 1000), (150, 112, 1652), (2.5, 3.5, 6, 9)[lod], (9000, 2800, 900, 300)[lod], lod, lb, hp, hu)
    P.add(boxes((-92, -79.0, 1360), (66, 5.6, 270)), 'Fleet_hull')   # the sill between the gallery and the bay's roof
    # frigate arm and clamp
    P.surf(swept(1, [-711, -697, -655, -600, -300, -60], 0, 2150, [29, 33, 22, 17, 19, 40], [36, 41, 30, 22, 26, 56], 2.5), steps([-711, -697, -60], (16, 9, 5, 4)[lod]), w2, 2, lambda u, v: paint(u, *([(-640, -622, 'Fleet_blue'), (-616, -606, 'Fleet_blue')] if lod == 0 else [])))
    if lod < 2: A, K = boxed(lod); P.add(A, K, at=(0, -700, 2150))
    else: P.add(boxes((0, -700, 2150), (60, 40, 150)), 'Fleet_hull')
    # solar wings
    for s in (1, -1):
        x = [58, 130, 400, 500, 512]; m = lambda v: v if s > 0 else v[::-1]; P.surf(swept(0, m([s * q for q in x]), 0, m([760, 760, 772, 790, 794]), m([4, 6, 5, 4, 1.5]), m([60, 128, 140, 104, 50]), 3), steps([s * 58, s * 512], (14, 9, 6, 4)[lod]), np.linspace(0, 1, (24, 14, 10, 8)[lod] + 1), 5, 'Fleet_hull')
        for i in range(5):
            xx = s * (164 + i * 66); b = boxes((xx, 0, 762 + i * 3), (56, 13.4, 236 - 7 * i)); b[..., 6], b[..., 7] = b[..., 2] / 18, b[..., 0] / 18; q = np.abs(b[:, 0, 4]) > .5 if not hi else np.ones(len(b), bool); P.add(b[q], np.where(np.abs(b[q][:, 0, 4]) > .5, 'Fleet_cell', 'Fleet_dark'))
    for q, k in (((423.6, 0, 1650), 'emi_0p29_16_1'), ((-423.6, 0, 1650), 'lampR'), ((514, 0, 794), 'emi_0p29_16_1'), ((-514, 0, 794), 'lampR'), ((0, 249, -2250), 'lampW'), ((0, -249, -2250), 'lampW'), ((0, 249, -950), 'lampR'), ((0, -249, -950), 'lampR'), ((0, 0, -2863), 'lampW')): P.add(octa(q, (1.6, 2.6, 6, 10)[lod]), k)
    return P.M.get()
if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True)
    for lod in ([int(v) for v in sys.argv[3].split(',')] if len(sys.argv) > 3 else range(4)):
        YV.save(out, 'Shilo_Drum', lod, *drum(lod)); A, k, s = station(lod)
        if lod < 2: R = [(*room(q, lod), q) for q in ('Command', 'Gallery')]; A, k, s = np.concatenate([A] + [r[0] for r in R]), np.concatenate([k] + [r[1] for r in R]), np.concatenate([s] + [np.full(len(r[0]), r[2]) for r in R])
        YV.save(out, 'Shilo', lod, A, k, s)
