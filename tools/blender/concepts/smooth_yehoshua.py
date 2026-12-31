"""python3 smooth_yehoshua.py <A|B> <out.png> [eye tgt fov] [WxH spp]   Yehoshua with a smooth hull. A: today's plan with every edge rounded. B: a flowing, streamlined hull.
Kept from the game: the 116 m wide hangar channel between the hulls (three decks, doors at x 295), the forked bow, five heavy turrets, ten twin turrets, eight engines, length."""
import sys, os, numpy as np, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from smooth import *; import smooth_view as W
k, out = sys.argv[1:3]; B = k == 'B'; a = sys.argv[3:]; eye, tgt = [[float(v) for v in s.split(',')] for s in (a[0:2] or ('1900,700,1700', '-60,60,0'))]; fov = float(a[2]) if len(a) > 2 else 38; wh = [int(v) for v in a[3].split('x')] if len(a) > 3 else (1600, 900); spp = int(a[4]) if len(a) > 4 else 24
W.reset(); H = float(os.environ.get('VOX', 2.5))
hs = [-600, -510, 260, 90, 504]
def mir(P): return [P[0], P[1], np.abs(P[2])]
if not B:
    xs = [-1010, -960, -880, -500, 200, 420, 700, 860, 925, 938]; aa = [78, 90, 96, 96, 96, 88, 60, 34, 16, 5]; bb = [84, 102, 110, 110, 108, 98, 66, 38, 20, 6]; cc = [156 if i < 5 else 60 + v for i, v in enumerate(aa)]; yy = [0, 0, 0, 0, 0, -4, -14, -20, -22, -22]
    def hull(P):
        Q = mir(P); d = sweep(Q, 0, xs, yy, cc, bb, aa, 3.6)
        d = un(d, sweep(P, 0, [-860, -800, -640, 260, 340, 372], [98, 100, 104, 104, 100, 96], 0, [10, 26, 34, 34, 24, 4], [70, 98, 104, 104, 96, 60], 3.4), 34); d = un(d, sweep(P, 0, [-960, -900, -640, 240, 300, 318], -92, 0, [30, 34, 26, 26, 20, 4], [90, 96, 96, 96, 90, 60], 3.4), 30)
        d = un(d, sweep(P, 0, [-560, -520, -100, 0, 30], [136, 140, 140, 138, 132], 0, [6, 22, 24, 16, 4], [30, 54, 56, 44, 20], 2.8), 26)
        d = un(d, sweep(P, 1, [110, 160, 230, 300, 326], [-396, -402, -410, -414, -410], 0, [128, 92, 72, 66, 72], [60, 46, 40, 40, 46], 2.7), 30)   # tower
        for x in (-360, -216, -72, 72, 180): d = un(d, ell(Q, (x, 106, 208), (46, 16, 26)), 16)
        d = cut(d, box(P, (300, 0, 0), (1700, 157, 116), 8), 10); return d
    bridge_y, bx, bs = 331, -408, (76, 50)
else:
    xs = [-1000, -960, -820, -520, -160, 200, 480, 700, 860, 935, 948]; aa = [60, 84, 112, 130, 128, 106, 78, 50, 28, 12, 3]; bb = [52, 74, 96, 106, 104, 92, 72, 48, 28, 13, 3]; cc = [150, 160, 176, 190, 188, 166, 138, 113, 96, 88, 86]; yy = [6, 4, 0, 0, 0, -4, -12, -24, -34, -40, -41]
    def hull(P):
        Q = mir(P); d = sweep(Q, 0, xs, yy, cc, bb, aa, [2.5, 2.5, 2.4, 2.35, 2.35, 2.35, 2.3, 2.2, 2.1, 2, 2])
        d = un(d, sweep(P, 0, [-900, -820, -560, 60, 280, 372, 392], [66, 78, 94, 100, 94, 86, 84], 0, [8, 26, 44, 44, 30, 10, 2], [40, 86, 130, 132, 112, 70, 30], 2.3), 70); d = un(d, sweep(P, 0, [-930, -860, -560, 60, 250, 318, 330], [-60, -72, -88, -92, -90, -86, -86], 0, [10, 26, 34, 32, 22, 6, 2], [60, 96, 120, 116, 96, 50, 20], 2.3), 60)
        d = un(d, sweep(P, 1, [104, 140, 190, 250, 290, 308], [-370, -386, -416, -446, -458, -456], 0, [250, 180, 126, 94, 84, 86], [64, 44, 33, 30, 32, 38], 2.1), 60)   # sail
        for x in (-420, -270, -120, 30, 170): d = un(d, ell(Q, (x, 84 - (6 if x > 100 else 0), 232 - max(0, x) * .14), (62, 20, 30)), 34)
        def fin(R, z0, k_=22): return sweep(R, 1, [0, 60, 130, 210, 280, 300], [-770, -790, -838, -900, -958, -978], z0, [170, 128, 92, 62, 34, 10], [22, 11, 7.5, 5, 4.4, 1.5], 1.9)
        R = rot(Q, 0, -.62, (0, 30, 230)); d = un(d, fin(R, 230), 30); R = rot(Q, 0, .55, (0, -40, 220)); d = un(d, fin([R[0] - 260, -(R[1] + 40) * 1.35, R[2]], 220), 26)
        d = cut(d, box(P, (300, 0, 0), (1700, 157, 116), 10), 12); return d
    bridge_y, bx, bs = 312, -455, (90, 42)
P3 = [(-606, 0), (252, 0), (90, 0), (504, 1), (504, -1)]
wins = (24, 31, -38, -45, 62) if not B else (20, 27, -30, -37)
bands = ((548, 562, .25), (572, 604, .25), (-840, -822, .25)) if not B else ((452, 466, .55), (480, 526, .55), (-790, -770, 1.1), (-758, -742, 1.1))
pads = [(-790, -640, 70, 112), (-540, -300, 78, 108), (140, 250, 66, 100), (700, 800, 90, 104)] if not B else [(-740, -620, 80, 130), (-560, -330, 96, 134), (-60, 60, 92, 126), (640, 760, 104, 116)]
white = W.skin('white', 0, bands, wins, dark=[(-1100, -905, 0)] if not B else [(-1100, -900, 0)], pads=pads); dark = W.flat('dark', (.055, .062, .078), .38, .5); chan = W.flat('chan', (.32, .33, .35), .5, .3); lit = W.flat('lit', (1, .82, .58), .5, 0, 2.6); blue = W.flat('plasma', (.35, .68, 1), .5, 0, 9); glassm = W.flat('glass', (.02, .03, .05), .06, .2, 0, 1); red = W.flat('red', (1, .05, .03), .5, 0, 6); grn = W.flat('grn', (.05, 1, .2), .5, 0, 6)
T_ = 8   # armour thickness: the gaps between plates go down to a dark inner hull that carries the window rows
belt = lerp([-1000, -500, 0, 300, 940], [16, 16, 14, 8, -20]) if not B else lerp([-1000, -700, -200, 300, 700, 948], [34, 18, 6, 2, -20, -41])
def gaps(P):   # distance to the nearest gap, negative inside
    x, y, z = P[0], np.abs(P[1]), np.abs(P[2]); g = [np.abs(P[1] - belt(x)) - F(6)]; g[0] = np.maximum(g[0], np.maximum(F(-905) - x, x - F(800 if not B else 640)))
    for c, w, sl in ((-905, 9, 0), (-560, 4.2, 0), (-150, 4.2, 0), (386, 4.2, 0), (640, 4.2, 0)) if not B else ((-880, 9, -.35), (-600, 4.4, -.8), (-190, 4.4, -.8), (250, 4.4, .9), (610, 4.4, .9)): g.append(np.abs(x + (y if not B else np.abs(P[1] - belt(x))) * F(sl) - F(c)) - F(w))
    r = lambda x0, x1, z0, w: np.maximum(np.maximum(np.hypot(np.maximum(np.maximum(F(x0) - x, x - F(x1)), 0), z - F(z0)) - F(w), F(20) - P[1]), F(-999))
    g += [r(-820, -620, 150, 7), r(-820, -620, 118, 7), r(300, 440, 120 if not B else 128, 6)] + ([r(-520, -240, 96, 5)] if B else [r(-520, -240, 110, 5)]); return uni(g)
D0 = lambda P: hull(P); lo_, hi_ = (-1020, -210 if B else -140, -345), (955, 334, 345)
def shell(P):
    d = hull(P); return np.maximum(d, -np.maximum(gaps(P), -(d + F(T_ + 4))))
inner = W.skin('inner', 0, (), [float(v) for v in np.arange(-41, 46, 7)], base=(.05, .055, .07), seam=(24, 12), on=.7, cell=6, glow=9)
W.put('hull', mesh(shell, lo_, hi_, H), white); W.put('core', mesh(lambda P: hull(P) + F(T_), lo_, hi_, 4), inner)
fl = lambda f, lo, hi, h, m, n: W.put(n, mesh(f, lo, hi, h), m)
# hangar channel: decks, warm back wall, doors
fl(lambda P: np.minimum(box(P, (-90, -26, 0), (770, 6, 118)), box(P, (-90, 26, 0), (770, 6, 118))), (-480, -32, -62), (300, 32, 62), 2, chan, 'decks'); fl(lambda P: box(P, (-300, 0, 0), (6, 156, 117)), (-306, -80, -60), (-294, 80, 60), 2, lit, 'back')
for y in (-52, 0, 52): fl(lambda P: np.minimum(box(P, (40, y + 21, -50), (460, 1.6, 4)), box(P, (40, y + 21, 50), (460, 1.6, 4))), (-195, y + 18, -54), (275, y + 24, 54), 1.6, lit, 'lamps')
# one-story bridge: a smooth lens of glass under a visor
ba, bb_ = bs
W.put('visor', mesh(lambda P: un(sweep(P, 1, [bridge_y + 5.2, bridge_y + 7, bridge_y + 12, bridge_y + 19], [bx, bx - 2, bx - 10, bx - 30], 0, [ba * 1.0, ba * 1.01, ba * .86, ba * .45], [bb_ * 1.0, bb_ * 1.02, bb_ * .8, bb_ * .4], 2.4), sweep(P, 1, [bridge_y - 14, bridge_y - 6, bridge_y - 1.4, bridge_y], bx, 0, [ba * .92, ba * .97, ba * 1.0, ba * .985], [bb_ * .9, bb_ * .97, bb_ * 1.0, bb_ * .985], 2.4)), (bx - 110, bridge_y - 16, -75), (bx + 110, bridge_y + 18, 75), 1.0), W.skin('white2', 0, (), (), seam=(1000, 1000)))
W.put('bridgeglass', mesh(lambda P: sweep(P, 1, [bridge_y - .5, bridge_y + 5.6], bx, 0, [ba * .97, ba * 1.0], [bb_ * .98, bb_ * 1.02], 2.5), (bx - 110, bridge_y - 1, -75), (bx + 110, bridge_y + 6, 75), 1.0), W.flat('bridgelight', (1, .80, .52), .3, 0, 1.7))
mast = [(bx - 20, bridge_y + 10), (bx - 60, bridge_y + (95 if not B else 60))]
fl(lambda P: cap(P, (mast[0][0], mast[0][1], 0), (mast[1][0], mast[1][1], 0), 7, 1.6), (bx - 80, bridge_y, -9), (bx, bridge_y + 110, 9), 1.2, dark, 'mast'); W.prim('sphere', (mast[1][0], mast[1][1] + 3, 0), 4.4, red)
# turrets
def turret(P, s, long):
    hd = ell(P, (0, 9 * s, 0), (26 * s, 11 * s, 21 * s)); hd = un(hd, sweep(P, 0, [-6 * s, 8 * s, 28 * s, 34 * s], [10 * s, 10 * s, 9.5 * s, 9.5 * s], 0, [8 * s, 8 * s, 5 * s, 2 * s], [18 * s, 17 * s, 12 * s, 6 * s], 2.6), 8 * s); hd = np.maximum(hd, -P[1] + F(1.5 * s)); return hd
def guns(P, s, n): return uni([uni([cap(P, (20 * s, 9.6 * s, z * s), (82 * s, 11.5 * s, z * s), 2.0 * s, 1.5 * s), cap(P, (74 * s, 11.2 * s, z * s), (84 * s, 11.5 * s, z * s), 2.5 * s), cap(P, (24 * s, 9.7 * s, z * s), (48 * s, 10.4 * s, z * s), 2.7 * s, 2.4 * s)]) for z in ((-8, 0, 8) if n == 3 else (-6, 6))])
tw = W.skin('white3', 0, (), (), seam=(1000, 1000))
def put_turret(p, s, yaw, n, up=1):
    c, si = math.cos(yaw), math.sin(yaw); objs = []
    for f, lo, hi, m in ((lambda P: turret(P, s, n), (-28 * s, 0, -23 * s), (37 * s, 22 * s, 23 * s), tw), (lambda P: guns(P, s, n), (16 * s, 5 * s, -12 * s), (88 * s, 16 * s, 12 * s), dark), (lambda P: np.maximum(np.sqrt(P[0] ** 2 + P[2] ** 2) - F(21 * s), np.abs(P[1] - F(-2 * s)) - F(5 * s)), (-22 * s, -8 * s, -22 * s), (22 * s, 4 * s, 22 * s), dark)):
        V, T, N = mesh(f, lo, hi, (hi[0] - lo[0]) / 70); V = np.c_[V[:, 0] * c + V[:, 2] * si, V[:, 1], -V[:, 0] * si + V[:, 2] * c] + p; W.put('t', (V.astype('f4'), T, N), m)
def topat(x, z):   # hull height under a mounting
    P = [np.array([[[x]]], F), np.arange(-60, 260, 1, F)[None, :, None], np.array([[[z]]], F)]; d = hull(P)[0, :, 0]; return float(np.arange(-60, 260, 1)[np.where(d < 0)[0].max()])
for x, z, r in ((-640, 0, math.pi), (96, 0, 0), (236, 0, 0), (478, 138 if not B else 136, .08), (478, -138 if not B else -136, -.08)):
    y = topat(x, z) + (30 if x == 96 else 4); s = 1.12
    if x == 96: fl(lambda P: sweep(P, 1, [y - 40, y - 20, y + 2], x, 0, [46, 30, 26], [46, 30, 26], 2), (x - 48, y - 42, -48), (x + 48, y + 3, 48), 1.6, white, 'barbette')
    put_turret(np.array([x, y, z]), s, -r if z else r, 3)
for i, x in enumerate((-360, -216, -72, 72, 180) if not B else (-420, -270, -120, 30, 170)):
    for sg in (1, -1): z = sg * (208 if not B else 232 - max(0, x) * .14); y = topat(x, abs(z)) + 1; put_turret(np.array([x, y, z]), .5, sg * (-.5 if i % 2 else -.85) * 1.0, 2)
for i in range(14):
    x = -780 + 105 * i; z = (246 if not B else float(lerp(xs, np.array(cc) + np.array(aa) * .84)(np.float32(x)))) if x < 300 else float(lerp(xs, cc)(np.float32(x)))
    if x < 860 and not (B and x < -540): y = topat(x, z) + 1; [put_turret(np.array([x, y, sg * z]), .24, sg * (-1.2 + .5 * (i % 3)), 2) for sg in (1, -1)]
# engines
for sg in (1, -1):
    c0, n = (156, 3) if not B else (150, 2)
    for i in range(n):
        z, r = (c0 + (i - 1) * 56, 26) if not B else (c0 + (i - .5) * 62, 30); x0 = -1002 if not B else -988
        W.prim('cone', (x0 - 14, 4 if B else 0, sg * z), r * .86, dark, (0, -math.pi / 2, 0), r2=r * 1.1, d=60, fill='NOTHING'); W.prim('torus', (x0 - 44, 4 if B else 0, sg * z), r * .88, dark, (0, math.pi / 2, 0), m=3.2); W.prim('disc', (x0 - 30, 4 if B else 0, sg * z), r * .84, blue, (0, -math.pi / 2, 0))
for sg, m in ((1, grn), (-1, red)): x = -300; W.prim('sphere', (x, 0, sg * (253 if not B else 319)), 3.2, m)
W.shoot(out, eye, tgt, fov, wh, spp)
