"""python3 freighters_vr.py <out dir> <Zevulun|Freighter_B|Freighter_C> [lods]   the freighters as merchant ships of the smooth fleet: SM_<Ship>_VR_Hull, four distances. Metres, x bow, y up, z starboard.
One forebody with a wide wheelhouse near the bow, one stern with three engines where the game has its glows, and three kinds of hold between them: pods (Zevulun 71), tanks (72), a closed hold with cargo doors (73).
What tells them from warships at a glance: the bridge sits forward, the bottom is painted brick, cargo shows, and nothing carries a gun."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gamekit import *; import yehoshua_vr as Y, warships_vr as W, fleetpaint as FP
mir = Y.mir; K = 2.6; PODX = (-31.2, -12.0, 7.2); ENG = [(-74, 0, z) for z in (-6, 0, 6)]; TANKX = (-33.5, -11.5, 10.5)
BOOT = lerp([-74, -40, 20, 50, 67], [-4.4, -5.0, -5.0, -4.2, -2.6])
def body(P, hold):
    Q = mir(P); d = sweep(P, 0, [17, 21, 28, 40, 51, 59, 64.5, 67], [0, 0, 0, 0, -.5, -1.5, -2.5, -3.0], 0, [5, 8, 9.6, 9.8, 8.7, 6.4, 3.6, .8], [8.0, 9.6, 10.9, 11.2, 9.8, 6.9, 3.6, .7], 2.35)
    d = un(d, sweep(P, 0, [23, 28, 38, 48, 54], [6.2, 7, 7.4, 6.6, 4.6], 0, [1.5, 2.2, 2.6, 2.4, 1.2], [5, 8, 9.2, 8.2, 5], 2.3), 4); d = un(d, sweep(P, 0, [-71.5, -68, -60, -50, -42, -38], [0, 0, 0, .3, .6, .8], 0, [5.6, 6.9, 8.6, 8.8, 7.4, 5], [8.6, 10.0, 11.2, 11.0, 9.2, 6.5], 2.35), 4)
    for a in (.62, -.5): R = rot(Q, 0, a, (0, 1, 8)); d = un(d, sweep(R, 2, [6, 12, 17, 21], [-59, -62.5, -66.5, -69.5], 1, [8.5, 6, 4, 1.6], [1.5, 1.0, .65, .3], 2.6), 3)
    if hold == 'closed':
        d = un(d, sweep(P, 0, [-50, -40, 10, 26, 34], [.4, .2, 0, 0, 0], 0, [8.2, 9.0, 9.0, 8.4, 5], [10.2, 11.3, 11.4, 10.2, 7], 2.7), 2.5); return d
    d = un(d, sweep(P, 0, [-56, -46, -20, 14, 26, 32], [5.5, 6.1, 6.4, 6.4, 6.4, 6], 0, [2.4, 2.9, 3.0, 3.0, 2.9, 2], [8.5, 9.6, 9.9, 9.9, 9.4, 7], 2.6), 3)   # the back that holds the cargo from above
    d = un(d, sweep(P, 0, [-56, -46, 20, 30], -5.6, 0, [2.0, 2.3, 2.3, 1.8], [2.6, 3.0, 3.0, 2.6], 2.6), 3)
    if hold == 'pods': return cut(d, sweep(Q, 0, [-42.5, -40.8, 16.8, 18.5], -1.2, 6.3, [1.5, 5.7, 5.7, 1.5], [1.5, 5.3, 5.3, 1.5], 3.0), 1.2)
    for x in TANKX: d = cut(d, ell(P, (x, -.6, 0), (11.4, 8.5, 11.4)), .8)
    return d
S = {n: dict(hold=h, lens=(41, 8.9, 13.6, 8.8), rest='Civ_teal', room='civil', card='Cic_Civil', roof=.5, k=K, u=.8, hull='Civ_hull', no=i) for i, (n, h) in enumerate((('Zevulun', 'pods'), ('Freighter_B', 'tanks'), ('Freighter_C', 'closed')))}
def build(ship, lod):
    c = S[ship]; hold = c['hold']; mid = lod < 2; M = Model(); A = solid(lambda P: cut(body(P, hold), np.minimum(sweep(P, 1, [8.6, 15], 41, 0, 12.7, 7.9, 2.4), np.maximum(sweep(P, 1, [8.6, 15], 41, 0, 13.4, 8.6, 2.4), F(39) - P[0])), 0), (-74, -20, -26), (69, 20, 26), (.42, .55, .9, 1.4)[lod], (13000, 3200, 900, 380)[lod]); n = (28, 16, 8, 6)[lod]
    ax = lambda v: (lambda P: P[:, 0] - v); boot = lambda P: P[:, 1] - BOOT(P[:, 0]); GAP = ((-46.5, 22.5, 58) if hold != 'closed' else (-46.5, -29, -11.5, 6, 23.5, 58)) if mid else (); g = .16; free = lambda lo, h, q: q[:, 0] > -58
    A = Y.cuts(A, boot, *[(ax(v + w), None) for v in GAP for w in (-g, g)], ax(-69.4)); q = A[..., :3].mean(1); s = np.full(len(A), 'Civ_hull', 'U14'); s[q[:, 1] < BOOT(q[:, 0])] = 'Civ_boot'; s[q[:, 0] < -69.4] = 'Civ_dark'; deep = np.zeros(len(A), bool)
    for v in GAP: deep |= np.abs(q[:, 0] - v) < g
    doors = []
    if hold == 'closed' and mid:   # a cargo door on each side of each hold
        for a, b in zip(GAP[:4], GAP[1:5]):
            ma, L = (a + b) / 2, (b - a) / 2 - 2.8; zone = lambda lo, h, q, a=a, b=b: (np.abs(q[:, 2]) > 5) & (h[:, 0] > a) & (lo[:, 0] < b) & (h[:, 1] > -4.8) & (lo[:, 1] < 4.6); A = Y.cuts(np.dstack([A, np.repeat(deep[:, None, None], 3, 1)]), *[((lambda P, i=i, v=v: P[:, i] - v), zone) for i, v in [(0, ma + sg * (L + w)) for sg in (-1, 1) for w in (0, -.24)] + [(1, v) for v in (4.4, 4.16, -4.4, -4.16)]]); deep = A[:, 0, 8] > .5; A = A[..., :8]; doors.append(lambda q, ma=ma, L=L: np.maximum(np.abs(q[:, 0] - ma) - L, np.abs(q[:, 1]) - 4.4))
        q = A[..., :3].mean(1); s = np.full(len(A), 'Civ_hull', 'U14'); s[q[:, 1] < BOOT(q[:, 0])] = 'Civ_boot'; s[q[:, 0] < -69.4] = 'Civ_dark'; side = np.abs(q[:, 2]) > 5
        for i, f in enumerate(doors): v = f(q); s[side & (v < -.24)] = 'Civ_blue'; deep |= side & (v < 0) & (v > -.24)
    A = boxuv(A, TILE / K); s[deep] = 'Civ_dark'
    if mid and deep.any(): A, w = sink(A, deep, .22); M.add(boxuv(w, TILE / K), 'Civ_dark', 'Hull')
    M.add(A, s, 'Hull'); hit = Y.rays(A)
    seg = (30, 18, 10, 8)[lod]
    if hold == 'pods':   # six smooth pods to a side, in the colors of the lines that own them
        prof = [(-9.1, .30), (-8.9, .62), (-8.3, .86), (-7.2, .97), (-5.6, 1), (5.6, 1), (7.2, .97), (8.3, .86), (8.9, .62), (9.1, .30)] if mid else [(-9.1, .4), (-7.8, .95), (7.8, .95), (9.1, .4)]
        for i, x in enumerate(PODX):
            for sg in (1, -1): k = (('Civ_teal', 'Civ_sand', 'Civ_teal'), ('Civ_teal', 'Civ_teal', 'Civ_blue'))[sg > 0][i]; M.add(boxuv(loft([(x + a, -1.2, sg * 6.35, 5.35 * r, 4.95 * r) for a, r in prof], seg, 3.4, ax=0, cap=(True, True)), TILE / K / 1.6), k, 'Hull')
            for sg in (1, -1) if mid else ():
                for a in (-4.6, 4.6): M.add(boxuv(loft([(x + a - .35, -1.2, sg * 6.35, 5.38, 4.98), (x + a - .3, -1.2, sg * 6.35, 5.52, 5.12), (x + a + .3, -1.2, sg * 6.35, 5.52, 5.12), (x + a + .35, -1.2, sg * 6.35, 5.38, 4.98)], seg, 3.4, ax=0, cap=(False, False)), 20), 'Civ_dark', 'Hull')   # the straps
    if hold == 'tanks':
        for x in TANKX:
            t = np.linspace(-1, 1, (15, 9, 6, 5)[lod]) * np.pi / 2; M.add(boxuv(loft([(x + 10.6 * math.sin(a), -.6, 0, max(7.9 * math.cos(a), .05), max(10.8 * math.cos(a), .05)) for a in t], (44, 24, 12, 8)[lod], 2, ax=0, cap=(False, False)), TILE / K), 'Civ_tank', 'Hull')
            if mid: M.add(boxuv(loft([(x + a, -.6, 0, 7.9 * r, 10.8 * r) for a, r in ((-.7, 1.0), (-.6, 1.022), (.6, 1.022), (.7, 1.0))], (44, 24)[lod], 2, ax=0, cap=(False, False)), 20), 'Civ_teal', 'Hull')
    for e in ENG: r, x0 = 2.45, -67; M.add(lathe((x0, e[1], e[2]), (-1, 0, 0), [(0, r * .8), (3, r * 1.03), (6.2, r), (6.22, r * .88), (3.2, r * .74)] if mid else [(0, r), (6.2, r), (3.2, r * .74)], n), 'nozzle' if mid else 'Civ_dark', 'Hull'); M.add(lathe((x0 - 3.3, e[1], e[2]), (-1, 0, 0), [(0, r * .8), (.01, 0)], n), 'Civ_plasma', 'Hull')
    if lod < 3:   # cabins: two decks along the forebody, one in the stern
        P, N = [], []
        for y, xs in ((3.4, np.arange(23, 57, (1.55, 3.1, 6)[lod])), (.4, np.arange(24, 53, (1.55, 3.1, 6)[lod])), (3.2, np.arange(-61, -48, (1.55, 3.1, 6)[lod]))):
            for sg in (1, -1): o = np.c_[xs, np.full(len(xs), y), np.full(len(xs), sg * 40.)]; o = o[Y.seen(o, .7, int(y * 10) + sg)]; _, i, p = hit(o, np.tile([0, 0, -float(sg)], (len(o), 1))); ok = (i >= 0) & (np.abs(p[:, 2]) > 3) & ~deep[i]; nn = A[i, :, 3:6].mean(1); P.append(p[ok]); N.append(nn[ok] / np.linalg.norm(nn[ok], axis=1)[:, None])
        P, N = np.concatenate(P), np.concatenate(N); M.add(Y.panes(P, N, (1, 0, 0), (.95, 1.9, 4.2)[lod], (.55, .6, .8)[lod], (.05, .1, .25)[lod]), 'litW1', 'Hull')
    if mid:   # her name on both sides of the stern
        nx, x0, x1, y0, y1 = (12, 6)[lod], -62.4, -50.4, -1.9, .5; v0, v1 = c['no'] * .25 + .02, c['no'] * .25 + .23
        for sg in (1, -1):
            xs = np.linspace(x0, x1, nx + 1); G = np.stack([np.stack([xs, np.full(nx + 1, y), np.full(nx + 1, sg * 40.)], 1) for y in (y0, (y0 + y1) / 2, y1)]); p = hit(G.reshape(-1, 3), np.tile([0, 0, -float(sg)], (3 * (nx + 1), 1)))[2].reshape(3, nx + 1, 3) + [0, 0, .10 * sg]; u = (xs - x0) / (x1 - x0); u = u if sg > 0 else 1 - u
            for b in range(2):
                for a in range(nx): f = quad(p[b, a], p[b, a + 1], p[b + 1, a + 1], p[b + 1, a], uv=[(u[a], v1 - (v1 - v0) * b / 2), (u[a + 1], v1 - (v1 - v0) * b / 2), (u[a + 1], v1 - (v1 - v0) * (b + 1) / 2), (u[a], v1 - (v1 - v0) * (b + 1) / 2)]); f = f if f[0, 0, 5] * sg > 0 else f[:, ::-1] * np.r_[1, 1, 1, -1, -1, -1, 1, 1]; M.add(f, 'Civ_names', 'Hull')
        r = 1.15   # a round lock and a light over it, port and starboard
        for sg in (1, -1): p = hit([[33, -1.6, sg * 40]], [[0, 0, -float(sg)]])[2][0]; M.add(lathe(p - [0, 0, sg * .5], (0, 0, sg), [(0, r * 1.3), (.75, r * 1.25), (.8, r), (.6, r * .98), (.61, 0)], n), 'Civ_dark', 'Hull'); M.add(boxes(p + [0, 1.9, sg * .12], (1.6, .14, .3)), 'litC', 'Hull')
    for sg, k in ((1, 'emi_0p29_16_1'), (-1, 'lampR')):
        for x, y in ((30, 5.5), (-62, 2.4)): p = hit([[x, y, sg * 60]], [[0, 0, -float(sg)]])[2][0]; M.add(octa(p + [0, 0, sg * .2], (.3, .5, 1.1, 2.0)[lod]), k, 'Hull')
    for x, sg in ((-56, 1), (0, 1), (30, -1), (-54, -1)): p = hit([[x, 40. * sg, 0]], [[0, -float(sg), 0]])[2][0]; M.add(octa(p + [0, sg * .2, 0], (.25, .4, .9, 1.7)[lod]), 'lampW', 'Hull')
    W.S.setdefault(ship, c); W.bridge(M, ship, lod); A, k, s = M.get(); k[k == 'Fleet_dark'] = 'Civ_dark'; return A, k, s
if __name__ == '__main__':
    out, ship = sys.argv[1:3]; os.makedirs(out, exist_ok=True)
    for lod in ([int(v) for v in sys.argv[3].split(',')] if len(sys.argv) > 3 else range(4)): Y.save(out, ship, lod, *build(ship, lod))
