"""python3 smallcraft_vr.py <out dir> <Shuttle|YardTug> [lods]   the small craft in the smooth fleet's style, with a glazed cockpit and people in it: SM_Shuttle_Delta_VR_Hull and SM_YardTug_VR_Hull, four distances. Metres, x bow, y up, z starboard.
The shuttle keeps the Delta's size and place on her legs (SM_Shuttle_Delta_Gear_HD), so pads and bays fit as before. The cockpit is hollow: the hull's own skin, turned inward, makes its walls."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gamekit import *; import yehoshua_vr as Y, cicroom as CR
mir = Y.mir
# desks here are low, so the glass shows the people and not the backs of screens
def shuttle(P):
    Q = mir(P); d = sweep(P, 0, [-8.3, -7.6, -5, 0, 3.4, 5.2, 6.4, 7.8, 9.2, 9.9, 10.05], [.42, .45, .55, .62, .62, .55, .44, .24, .04, -.06, -.08], 0, [.85, 1.05, 1.18, 1.22, 1.22, 1.20, 1.0, .68, .34, .13, .03], [1.35, 1.6, 1.75, 1.80, 1.76, 1.66, 1.46, 1.08, .56, .2, .04], 2.25)
    d = un(d, sweep(Q, 2, [.8, 1.8, 3.2, 5.0, 6.0, 6.3], [-2.4, -3.1, -4.2, -5.6, -6.4, -6.7], [-.12, -.14, -.16, -.14, -.12, -.12], [6.6, 5.0, 3.3, 2.0, 1.35, .9], [.30, .25, .18, .12, .09, .05], 2.5), .9)
    R = rot(Q, 0, .42, (0, .8, 1.0)); return un(d, sweep(R, 1, [.6, 1.4, 2.6, 3.3, 3.5], [-5.4, -5.9, -6.9, -7.6, -7.9], 1.0, [2.1, 1.6, .95, .6, .2], [.17, .13, .09, .06, .03], 2.8), .5)
def tug(P):
    Q = mir(P); d = sweep(P, 0, [-8.8, -8.2, -6, -2, 2, 4.6, 5.8, 6.2], [.2, .2, .2, .2, .1, -.1, -.3, -.35], 0, [1.7, 2.15, 2.5, 2.6, 2.4, 1.9, 1.2, .3], [2.2, 2.7, 3.0, 3.1, 3.0, 2.6, 1.8, .5], 2.7)
    d = un(d, sweep(P, 0, [-2.4, -1.2, .8, 3.2, 4.9, 5.4], [1.6, 1.95, 2.15, 2.0, 1.5, 1.2], 0, [.7, 1.35, 1.75, 1.65, .95, .2], [1.2, 1.9, 2.2, 2.05, 1.25, .3], 2.3), .8)   # the cab
    d = un(d, sweep(Q, 0, [-9.0, -8.4, -5, -1.5, .6, 1.2], 0, 3.75, [.95, 1.2, 1.32, 1.2, .7, .15], [.95, 1.2, 1.32, 1.2, .7, .15], 2.1), .7)   # engines to both sides
    return un(d, cap(Q, (1.5, -.9, 2.7), (11.2, -.7, 2.9), .75, .5), .6)   # two arms to push with
S = dict(
 Shuttle=dict(fn=shuttle, name='Shuttle_Delta', lo=(-8.6, -1.1, -6.6), hi=(10.4, 4, 6.6), h=(.075, .1, .16, .26), t=(8000, 2600, 800, 300), cab=(4.0, 7.7), floor=-.28, seats=((5.05, .56), (5.05, -.56)), hull='Civ_hull', low=('Civ_dark', -.05), glass=lambda q: (q[:, 0] > 4.75) & (q[:, 0] < 7.15) & (q[:, 1] > np.interp(q[:, 0], [4.75, 7.15], [.86, .70])), posts=((0, 2, .045), (5.95, 0, .05)), eng=((-7.6, .42, .72, .62), (-7.6, .42, -.72, .62)), stripe=('Civ_blue', 1, 2.55, 9)),
 YardTug=dict(fn=tug, name='YardTug', lo=(-9.4, -3.2, -5.6), hi=(12.2, 4.6, 5.6), h=(.09, .12, .19, .3), t=(8000, 2600, 800, 300), cab=(-1.0, 5.2), floor=.72, seats=((2.5, .75), (2.5, -.75)), hull='Civ_yellow', low=('Civ_dark', -1.25), glass=lambda q: (q[:, 0] > .6) & (q[:, 1] > 1.75) & (q[:, 1] < 3.3), posts=((0, 2, .06), (2.3, 0, .07)), eng=((-8.3, 0, 3.75, .95), (-8.3, 0, -3.75, .95)), stripe=('Civ_dark', 0, -3.4, -2.6)))
def build(ship, lod):
    c = S[ship]; mid = lod < 2; M = Model(); A = solid(c['fn'], c['lo'], c['hi'], c['h'][lod], c['t'][lod]); ax = lambda v, i=0: (lambda P: P[:, i] - v); n = (24, 14, 8, 5)[lod]; tug_ = ship == 'YardTug'
    g = [ax(4.75), ax(7.15), lambda P: P[:, 1] - np.interp(P[:, 0], [4.75, 7.15], [.86, .70])] if not tug_ else [ax(.6), ax(1.75, 1), ax(3.3, 1)]; zone = lambda lo, h, q: (h[:, 0] > c['cab'][0]) & (lo[:, 0] < c['cab'][1] + .5) & (h[:, 1] > .4) & (np.abs(q[:, 2]) < 3.2)
    sl, si, s0, s1 = c['stripe']; A = Y.cuts(A, *[(f, zone) for f in g], (ax(c['low'][1], 1), None), *([(ax(v, si), (lambda lo, h, q: (q[:, 1] > 1.6) & (q[:, 0] < -4)) if not tug_ else None) for v in (s0, s1)]))
    if mid: A = Y.cuts(A, *[((lambda P, v=v, i=i, w=w: P[:, i] - v - w), zone) for v, i, w in c['posts'] for w in (-w, w)])
    q = A[..., :3].mean(1); s = np.full(len(A), c['hull'], 'U14'); s[q[:, 1] < c['low'][1]] = c['low'][0]
    st = (q[:, si] > s0) & (q[:, si] < s1) & (True if tug_ else q[:, 0] < -4); s[st & (s == c['hull'])] = sl; pane = c['glass'](q) & (np.abs(q[:, 2]) < 3.2); bar = np.zeros(len(A), bool)
    for v, i, w in c['posts']: bar |= np.abs(q[:, i] - v) < w
    s[pane] = 'glass' if mid else 'Civ_dark'; mid and s.__setitem__(pane & bar, 'Civ_dark')
    if tug_: s[(q[:, 0] > 10.3)] = 'Civ_dark'
    M.add(boxuv(A, 34), s, 'Hull'); hit = Y.rays(A)
    if mid:   # the cockpit: the skin turned inward, a floor and a wall behind
        x0, x1 = c['cab']; fl = c['floor']; B = Y.cuts(A[~(pane & ~bar)], ax(x0), ax(x1), ax(fl, 1)); b = B[..., :3].mean(1); B = B[(b[:, 0] > x0) & (b[:, 0] < x1) & (b[:, 1] > fl) & (np.abs(b[:, 2]) < 2.6)].copy(); B[..., :3] -= B[..., 3:6] * .06; B[..., 3:6] *= -1; B = B[:, ::-1]; R = CR.Room(None); R.sw(B, 'wall')
        w = 2.6; f = quad((x0, fl, -w), (x1, fl, -w), (x1, fl, w), (x0, fl, w)); R.sw(CR.face(f, (0, 1, 0)), '_'[1:] or 'floor') if False else R.sw(CR.face(f, (0, 1, 0)), 'floor')
        for i, k in ((0, 'wall'),): R.sw(CR.face(quad((x0 + .01, fl, -w), (x0 + .01, fl, w), (x0 + .01, 3.9 if tug_ else 1.8, w), (x0 + .01, 3.9 if tug_ else 1.8, -w)), (1, 0, 0)), k)
        # only what lies inside the skin is kept
        sd = lambda P: np.asarray(c['fn']([P[:, 0].astype(F), P[:, 1].astype(F), P[:, 2].astype(F)])); X = []
        for T in R.T[1:]:
            for _ in range(5): m = T.reshape(-1, 3, 8); a, b_, d = m[:, 0], m[:, 1], m[:, 2]; ab, bd, da = (a + b_) / 2, (b_ + d) / 2, (d + a) / 2; T = np.concatenate([np.stack(v, 1) for v in ((a, ab, da), (ab, b_, bd), (da, bd, d), (ab, bd, da))])
            X.append(cutby(T, lambda P: sd(P[:, :3]) + .05)) ; X[-1] = X[-1][0][X[-1][1]]
        R.T[1:] = X
        E = np.array([[0, 0, 1.], [0, 1, 0], [-1, 0, 0]])
        for i, (x, z) in enumerate(c['seats']):   # seat and desk in the crew table's own frame: z ahead, x to port
            r = CR.Room(None); CR.chair(r, 0, 0, 0); r.box((0, .36, .98), (.80, .72, .30), 'dark'); r.box((0, .70, .84), (.98, .06, .62), 'trim'); r.pic((0, .735, .84), (.46, 0, 0), (0, 0, .29), f'desk{i}'); r.T[-1] = CR.up_fix(r.T[-1]); r.pic((0, .86, 1.10), (-.46, 0, 0), (0, .12, .05), f's{i * 4}'); r.T[-1] = CR.face(r.T[-1], (0, .38, -.92)); r.box((0, .85, 1.135), (.98, .25, .04), 'dark', 0, .38); R.T += [move(np.concatenate(r.T), E, (x, fl, z))]
        M.add(np.concatenate(R.T), 'Cic_Civil', 'Hull')
    for x, y, z, r in c['eng']: M.add(lathe((x, y, z), (-1, 0, 0), [(0, r * .9), (.5, r * 1.02), (1.15, r * .96), (1.16, r * .84), (.5, r * .7)] if mid else [(0, r), (1.15, r), (.5, r * .7)], n), 'nozzle' if mid else 'Civ_dark', 'Hull'); M.add(lathe((x - .55, y, z), (-1, 0, 0), [(0, r * .8), (.01, 0)], n), 'Civ_plasma', 'Hull')
    if tug_:
        for z in (2.9, -2.9): M.add(lathe((11.0, -.7, z), (1, 0, 0), [(0, .5), (.35, 1.0), (.7, 1.05), (1.15, .95), (1.2, 0)], n), 'Civ_dark', 'Hull')
    elif lod < 3:   # cabin windows
        for x in np.arange(-.4, 4, 1.05):
            for sg in (1, -1): _, i, p = hit([[x, .95, sg * 9.]], [[0, 0, -float(sg)]]); N = A[i[0], :, 3:6].mean(0); M.add(Y.panes(p, N[None] / np.linalg.norm(N), (1, 0, 0), .46, .34, (.012, .02, .06)[lod]), 'litW1', 'Hull')
    for sg, k in ((1, 'emi_0p29_16_1'), (-1, 'lampR')): p = hit([[-5.8, -.12, sg * 9.]] if not tug_ else [[-3, .1, sg * 9.]], [[0, 0, -float(sg)]])[2][0]; M.add(octa(p, (.09, .13, .25, .4)[lod]), k, 'Hull')
    p = hit([[-3.5, 9, 0]], [[0, -1, 0]])[2][0]; M.add(octa(p + [0, .05, 0], (.09, .13, .25, .4)[lod]), 'lampW' if not tug_ else 'emi_16_0p57_0p41', 'Hull'); return M.get()
if __name__ == '__main__':
    out, ship = sys.argv[1:3]; os.makedirs(out, exist_ok=True)
    for lod in ([int(v) for v in sys.argv[3].split(',')] if len(sys.argv) > 3 else range(4)): Y.save(out, S[ship]['name'], lod, *build(ship, lod))
