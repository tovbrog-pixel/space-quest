"""python3 raiders_vr.py <out dir> <Orev|OrevClaw> [lods]   the raider fighter (Raven) and the pod cutter (Claw) as smooth shapes: SM_<Ship>_VR_Hull, four distances. Guns, engines, torch and pod stand where DT_ShipPoints_NewHulls.csv has them; metres, x bow, y up, z starboard."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gamekit import *; import yehoshua_vr as Y; mir = Y.mir; K = 11.0
def raven(P):
    Q = mir(P); d = sweep(P, 0, [-5.1, -4.4, -2.6, -.2, 2.4, 4.6, 6.5, 7.6, 8.0], [0, 0, .04, .16, .14, -.06, -.46, -.86, -1.02], 0, [.88, .98, .98, .92, .92, .66, .40, .20, .05], [.9, 1.02, 1.12, 1.45, 1.58, .98, .46, .17, .05], 2.2)
    d = un(d, sweep(Q, 2, [.6, 2.0, 3.4, 4.8, 5.8, 6.5, 6.85], [-.1, .8, 1.95, 3.55, 5.0, 6.5, 7.9], [.02, -.08, -.2, -.35, -.46, -.53, -.56], [3.0, 2.35, 1.9, 1.85, 1.75, 1.35, .3], [.42, .28, .22, .18, .15, .12, .07], 2.6), .7)
    for a, y, l in ((.80, .35, 3.0), (-.85, -.2, 2.3)): R = rot(Q, 0, a, (0, y, .7)); d = un(d, sweep(R, 2, [.5, 1.4, .7 + l * .8, .7 + l], [-3.0, -3.7, -4.8, -5.5], y, [1.5, 1.15, .7, .22], [.20, .16, .12, .07], 3), .35)
    return un(d, sweep(Q, 0, [-.1, .5, 1.4, 3.0, 4.3], -.84, .62, [.06, .27, .34, .27, .15], [.06, .27, .34, .27, .15], 2.2), .25)
def claw(P):
    d = sweep(P, 0, [-4.7, -4.0, -2.0, 1.5, 4.2, 5.9, 6.6], [0, 0, .02, .04, -.02, -.2, -.28], 1.7, [.98, 1.08, 1.12, 1.02, .68, .28, .05], [1.05, 1.18, 1.35, 1.34, .85, .36, .06], 2.2)
    d = un(d, sweep(P, 0, [-3.3, -2.8, 0, 1.7, 2.3], 0, -1.35, [.6, .7, .7, .5, .08], [.62, .75, .8, .6, .08], 2.2), .8)
    d = un(d, sweep(P, 2, [-4.7, -3.4, -1.6, .6], [1.7, 1.2, .6, .2], 0, [.8, .8, 1.15, 1.7], [.42, .4, .46, .7], 2.4), .5)
    d = un(d, sweep(P, 0, [.4, 1.1, 2.4, 4.4, 5.5, 5.9], 0, -4.7, [.2, .62, .66, .62, .58, .45], [.2, .8, .86, .8, .62, .45], 2.3), .4)
    d = un(d, sweep(P, 2, [2.4, 3.6, 5.0, 5.7], [.2, 1.0, 2.2, 2.7], [0, 0, 0, 0], [2.4, 1.8, 1.25, .5], [.34, .22, .18, .09], 2.6), .6); d = un(d, sweep(P, 0, [1.0, 1.7, 2.9, 4.6, 5.2], 0, 5.2, [.08, .42, .46, .3, .17], [.08, .42, .46, .3, .17], 2.1), .3)
    R = rot(P, 0, .42, (0, .8, 1.9)); d = un(d, sweep(R, 1, [.4, 1.4, 2.3, 2.8], [-2.6, -3.5, -4.4, -5.0], 1.9, [1.5, 1.1, .7, .2], [.20, .16, .12, .07], 3), .35)
    q = [(5.5, .5, .30), (6.4, 1.15, .32), (7.4, 1.5, .27), (8.4, 1.38, .21), (9.2, .95, .14), (9.8, .34, .06)]; q = np.array(q); f = PC(q[:, 0], q[:, 1:]); q = [(v, *f(v)) for v in np.linspace(5.5, 9.8, 15)]
    for a in (90, 210, 330):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a)); t = None
        for (x0, r0, w0), (x1, r1, w1) in zip(q[:-1], q[1:]): e = cap(P, (x0, s * r0, -4.7 + c * r0), (x1, s * r1, -4.7 + c * r1), w0, w1); t = e if t is None else un(t, e, .05)
        d = un(d, t, .2)
    return d
S = dict(Orev=dict(fn=raven, lo=(-6.6, -3, -7.4), hi=(8.6, 3.4, 7.4), can=(3.55, .74, 0), engines=((-7.0, 0, 0, 1.12, -4.2),), guns=((8.22, -1.02, .62), (8.22, -1.02, -.62)), g0=3.9, eyes=((5.6, 0, .5), (5.6, 0, -.5))),
         OrevClaw=dict(fn=claw, lo=(-5.6, -2, -7), hi=(10.2, 4, 6.2), can=(3.5, .72, 1.7), engines=((-6.9, 0, 1.7, 1.2, -4.0), (-4.6, 0, -1.35, .66, -2.7)), guns=((8.02, 0, 5.2),), g0=4.8, eyes=((6.3, -.2, 1.7), (3.4, .1, 5.5), (4.6, .6, -4.7))))
def build(ship, lod):
    c = S[ship]; mid = lod < 2; M = Model(); A = solid(c['fn'], c['lo'], c['hi'], (.045, .06, .1, .16)[lod], (9000, 3000, 900, 320)[lod]); ax = lambda v, i=0: (lambda P: P[:, i] - v); raven_ = ship == 'Orev'
    L = [(ax(5.0), None), (ax(-2.9), None), (ax(-3.6), None)] if raven_ else [(ax(4.6), None), (ax(-2.9), None), (ax(-3.6), None), (ax(7.9), None)]
    if mid: L += [(lambda P: np.abs(P[:, 2]) - 5.3, None)] if raven_ else [(ax(5.62), None)]
    A = Y.cuts(A, *[f for f, _ in L]); q = A[..., :3].mean(1); s = np.full(len(A), 'Raid_hull', 'U14'); x, y, z = q.T
    if raven_: s[(x > 5.0) & (np.abs(z) < 1.2) & (y > -.8)] = 'Raid_rust'; s[(x < -2.9) & (x > -3.6) & (np.hypot(y, z) < 1.3)] = 'Raid_rust'; mid and s.__setitem__((np.abs(z) > 5.3), 'Raid_rust')
    else: s[(x > 4.6) & (z > .4) & (z < 3)] = 'Raid_rust'; s[(x < -2.9) & (x > -3.6) & (np.hypot(y, z - 1.7) < 1.5)] = 'Raid_rust'; s[(x > 5.62) & (z < -2)] = 'Raid_rust'; s[(x > 7.9) & (z < -2)] = 'Fleet_dark'
    A = boxuv(A, TILE / K); M.add(A, s, 'Hull'); hit = Y.rays(A); n = (26, 14, 8, 5)[lod]; a, b, cz = c['can']; G = solid(lambda P: sweep(P, 0, [-1.75, -1.3, -.4, .6, 1.4, 1.75], [.16, .12, .06, -.04, -.22, -.34], 0, [.05, .26, .42, .42, .22, .04], [.05, .3, .45, .45, .28, .04], 2), (-1.9, -1, -.6), (1.9, .7, .6), .05, (700, 260, 90, 40)[lod]); M.add(move(boxuv(G, 1), None, (a, b, cz)), 'glassOff' if mid else 'Fleet_dark', 'Hull')
    if lod == 0:
        for v in (-.75, .15, .95): M.add(move(boxuv(loft([(v - .035, .06 - .06 * (v + .3), 0, .435 - .12 * max(0, v), .47 - .1 * max(0, v)), (v + .035, .06 - .06 * (v + .3), 0, .435 - .12 * max(0, v), .47 - .1 * max(0, v))], 24, 2, ax=0, cap=(True, True)), 1), None, (a, b, cz)), 'Fleet_dark', 'Hull')
    for ex, ey, ez, r, x0 in c['engines']:
        L_ = x0 - ex; M.add(lathe((x0, ey, ez), (-1, 0, 0), [(0, r * .7), (L_ * .2, r * .93), (L_ * .55, r * 1.04), (L_, r * .97), (L_ + .01, r * .88), (L_ * .45, r * .74)] if mid else [(0, r * .85), (L_, r), (L_ * .5, r * .75)], n), 'nozzle' if mid else 'Fleet_dark', 'Hull'); M.add(lathe((x0 - L_ * .5, ey, ez), (-1, 0, 0), [(0, r * .8), (.01, 0)], n), 'Raid_plasma', 'Hull')
        if lod == 0: [M.add(lathe((x0 - L_ * f, ey, ez), (-1, 0, 0), [(0, r * 1.02), (.02, r * 1.09), (.1, r * 1.09), (.12, r * 1.0)], n), 'Fleet_dark', 'Hull') for f in (.42, .62, .82)]
    for g in c['guns']: l = g[0] - c['g0']; M.add(lathe((c['g0'], g[1], g[2]), (1, 0, 0), [(0, .15), (l - .9, .115), (l - .88, .17), (l, .17), (l + .005, .09), (l - .3, .08)] if mid else [(0, .15), (l, .15)], (12, 7, 4, 3)[lod]), 'Fleet_dark', 'Hull')
    for e in c['eyes']: d = np.array([0, 0, np.sign(e[2] - (0 if raven_ else 1.7)) or 1.]) if raven_ else np.array([0, 1., 0]); q = hit([np.array(e) + d * 4], [-d])[2][0]; M.add(octa(q + d * .02, (.1, .13, .24, .4)[lod]), 'lampR', 'Hull')
    if not raven_: M.add(lathe((5.7, 0, -4.7), (1, 0, 0), [(0, .24), (.36, .2), (.37, 0)], (12, 8, 5, 3)[lod]), 'Raid_torch' if mid else 'lampW', 'Hull')
    if raven_ and mid:   # the crest along its back, now a row of low fins
        for i in range(5): v = 1.5 - i * .95; q = hit([[v, 4, 0]], [[0, -1, 0]])[2][0]; M.add(boxuv(loft([(v - .5, q[1] - .1, 0, .04, .02), (v - .2, q[1] + .12, 0, .2, .045), (v + .1, q[1] + .04, 0, .14, .05), (v + .38, q[1] - .08, 0, .03, .02)], (10, 6)[lod], 2, ax=0, cap=(True, True)), 10), 'Raid_rust' if i % 2 else 'Fleet_dark', 'Hull')
    return M.get()
if __name__ == '__main__':
    out, ship = sys.argv[1:3]; os.makedirs(out, exist_ok=True)
    for lod in ([int(v) for v in sys.argv[3].split(',')] if len(sys.argv) > 3 else range(4)): Y.save(out, ship, lod, *build(ship, lod))
