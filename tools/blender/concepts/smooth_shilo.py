"""python3 smooth_shilo.py <A|B> <out.png> [eye tgt fov] [WxH spp]   Shilo with smooth shapes. A: today's parts, each one rounded. B: one flowing station: ring, drum and tower melted into their hulls.
Kept from the game: spine and drum positions, the drum's turning ends beside the fixed band (z -130 to 210), the tower on the band with its three command levels, fighter bay mouth (z 1230 to 1490, facing -x) with the gallery over it, dock ring at z 1650, frigate arm at z 2150, eight bow docks."""
import sys, os, numpy as np, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from smooth import *; import smooth_view as W
k, out = sys.argv[1:3]; B = k == 'B'; a = sys.argv[3:]; eye, tgt = [[float(v) for v in s.split(',')] for s in (a[0:2] or ('3700,1500,3900', '0,0,0'))]; fov = float(a[2]) if len(a) > 2 else 46; wh = [int(v) for v in a[3].split('x')] if len(a) > 3 else (1600, 900); spp = int(a[4]) if len(a) > 4 else 24
W.reset(); H = float(os.environ.get('VOX', 4)); PI = math.pi
TA = W.skin('turned', 2, ((-452, -436, 0), (436, 452, 0)), [float(v) for v in ((-404, -396, -300, -292, 300, 308, 396, 404) if not B else (-372, -364, -300, -292, 300, 308, 366, 375, 384))], dark=() if not B else ((-396, -346, 0), (346, 396, 0)), seam=(58, 16, 420), radial=True, cell=6)
RI = W.skin('ring', 2, ((1644, 1656, 0),) if B else (), (1604, 1614, 1624, 1634, 1668, 1678, 1688, 1698) if not B else (1612, 1622, 1632, 1668, 1678, 1688), dark=() if not B else ((1606, 1638, 0), (1662, 1694, 0)), seam=(400, 32, 440), radial=True, cell=6, on=.7)
WH = W.skin('white', 2, (), (40, 48, -40, -48), seam=(120, 40), side=0); PL = W.skin('plain', 2, (), (), seam=(300, 60), side=0); TW = W.skin('tower', 1, (), tuple(range(300, 392, 9)) if B else tuple(range(296, 392, 9)), seam=(600, 900), side=0, on=.5, cell=5)
TAN = W.flat('tan', (.42, .26, .12), .42, .1, 0, .3); DK = W.flat('dark', (.055, .062, .078), .38, .5); LIT = W.flat('lit', (1, .82, .58), .5, 0, 3.0); GLS = W.flat('cmd', (1, .80, .52), .3, 0, 2.2); RED = W.flat('red', (1, .05, .03), .5, 0, 7); GRN = W.flat('grn', (.05, 1, .2), .5, 0, 7); SOL = W.flat('cells', (.012, .025, .075), .12, .3, 0, 1); BLU = W.flat('blue', (.03, .12, .45), .35, 0, 0, .3)
put = lambda n, f, lo, hi, m, h=None: W.put(n, mesh(f, lo, hi, h or H), m)
def rad(P): return np.hypot(P[0], P[1])
def groove(d, l, t): return np.maximum(d, -np.maximum(uni(l), -(d + F(t))))   # cut gaps t deep into a skin
def rep(P, n, off=0):   # fold the grid so one pod stands for n round the long axis
    r = rad(P); s = 2 * PI / n; t = np.arctan2(P[1], P[0]) - F(off); t = t - np.round(t / F(s)) * F(s); return [r * np.cos(t), r * np.sin(t), P[2]]
# ---- the drum: a turning barrel either side of the fixed band
if not B:
    def drum(P):
        d = rev(P, 2, [-492, -486, -460, -400, -340, -150, -140], [120, 236, 274, 290, 288, 284, 282]); d = np.minimum(d, rev([P[0], P[1], -P[2] + 80], 2, [-412, -406, -380, -320, -260, -150, -140], [120, 236, 274, 290, 288, 284, 282]))
        Q = rep(P, 12, PI / 12); q = [Q[0], Q[1], np.abs(P[2] - 0) - 450]; d = un(d, box(q, (296, 0, 0), (92, 100, 128), 18), 7); return groove(d, [np.abs(np.abs(P[2]) - F(360)) - 5], 9)
else:
    def drum(P):
        z = np.abs(P[2]); d = rev([P[0], P[1], -z], 2, [-540, -536, -520, -480, -420, -330, -220, -132, -124], [90, 150, 206, 256, 292, 306, 300, 284, 280]); d = np.maximum(d, np.minimum(P[2] + F(134), F(214) - P[2]))
        return groove(d, [np.abs(z - F(464)) - 5, np.abs(z - F(262)) - 5], 9)
put('drum', drum, (-350, -350, -545), (350, 350, 545), TA); put('drumcore', lambda P: np.maximum(rad(P) - F(272), np.abs(P[2]) - F(478 if not B else 400)), (-275, -275, -480), (275, 275, 480), W.flat('dim', (.9, .62, .34), .5, 0, .8), 8)
def band(P):   # the fixed band and the tower grow out of one piece
    d = rev(P, 2, [-124, -118, -60, 40, 140, 198, 204], [262, 280, 296, 300, 296, 280, 262]); z0 = 40
    if not B: d = un(d, sweep(P, 1, [200, 300, 400, 470, 508, 520], 0, z0, [118, 98, 82, 76, 84, 86], [136, 112, 92, 86, 98, 100], 3.2), 46)
    else: d = un(d, sweep(P, 1, [200, 280, 350, 430, 490, 516], 0, [30, 34, 38, 41, 42, 42], [160, 104, 72, 60, 70, 82], [190, 134, 98, 80, 88, 102], 2.2), 90)
    return groove(d, [np.maximum(np.abs(P[2] - F(40)) - F(4), P[1] - F(200))], 8)
put('band', band, (-310, -310, -130), (310, 524, 210), TW)
# three command levels: 3.8 m each, glass all round, slim floors between
ra, rb, n_ = (90, 104, 3.0) if not B else (88, 106, 2.3)
for i in range(3): y = 524 + 3.8 * i; e = (1, .97, .92)[i]; put('g%d' % i, lambda P: sweep(P, 1, [y, y + 2.9], 0, 42, ra * e, rb * e, n_), (-110, y - 1, -70), (110, y + 4, 154), GLS, .7); put('f%d' % i, lambda P: sweep(P, 1, [y - 1.0, y - .4, y + .1], 0, 42, [ra * e * 1.0, ra * e * 1.03, ra * e * 1.03], [rb * e, rb * e * 1.03, rb * e * 1.03], n_), (-112, y - 2, -72), (112, y + 1, 156), PL, .5)
put('cap', lambda P: un(sweep(P, 1, [534.6, 536, 541, 549, 553], 0, 42, [85, 88, 78, 42, 14], [101, 104, 92, 50, 18], n_), cap(P, (0, 548, 42), (0, 700 if not B else 660, 42 if not B else 20), 8, 1.8), 14), (-95, 533, -66), (95, 704, 150), PL, 1.6); W.prim('sphere', (0, 702 if not B else 662, 42 if not B else 20), 5, RED)
# ---- spine
def spine(P):
    r = 58 if not B else 62; d = sweep(P, 2, [-2500, -560, 560, 1100, 2400], 0, 0, r, r * 1.0, 3.2 if not B else 2.2); zs = (640, 940, 1840, 2130, 2360) if not B else ()
    for z in zs: d = un(d, box(P, (0, 0, z), (170, 170, 66), 30), 16)
    if B: d = un(d, rev(P, 2, [500, 520, 640, 800, 1000, 1200, 1450, 1650, 1900, 2140, 2300, 2420, 2440], [150, 146, 96, 76, 74, 84, 100, 112, 90, 84, 104, 150, 158]), 30)
    return groove(d, [np.abs(P[2] - F(z)) - F(4) for z in range(700, 2400, 170)] + [np.maximum(np.abs(np.abs(P[1]) - F(18)) - F(3), F(560) - P[2])], 7)
put('spine', spine, (-165, -165, 470), (165, 165, 2446), WH); put('spinecore', lambda P: rad(P) - F(50 if not B else 56), (-60, -60, 480), (60, 60, 2430), DK, 8); put('aftspine', lambda P: sweep(P, 2, [-900, -470], 0, 0, 70, 70, 2.4), (-75, -75, -902), (75, 75, -468), WH, 6)
# ---- dock ring
if not B:
    def ring(P): Q = rep(P, 16); d = tor(P, 2, (0, 0, 1650), 362, 42, 34, 3); return un(d, box(Q, (384, 0, 1650), (100, 124, 112), 20), 6)
else:
    def ring(P): d = tor(P, 2, (0, 0, 1650), 384, 58, 46, 2.3); Q = rep(P, 4, PI / 4); return groove(d, [np.abs(rep(P, 16)[1]) - F(3.4)], 8)
put('ring', ring, (-470, -470, 1585), (470, 470, 1715), RI); put('ringcore', lambda P: tor(P, 2, (0, 0, 1650), 384 if B else 362, 46 if B else 36, 36 if B else 26, 2.3), (-425, -425, 1600), (425, 425, 1700), DK, 6)
def spokes(P): Q = rep(P, 4, PI / 4); R = [Q[2], Q[0], Q[1]]; d = sweep(R, 1, [40, 90, 200, 320, 350], 1650, 0, [64, 34, 24, 34, 56] if B else [40, 28, 26, 28, 34], [52, 20, 13, 20, 44] if B else [34, 22, 20, 22, 28], 2.2 if B else 3); return d
put('spokes', spokes, (-300, -300, 1580), (300, 300, 1720), PL, 4)
# ---- bow docks
def bow(P):
    if not B: d = box(P, (0, 0, 2580), (370, 370, 330), 60); Q = rep(P, 8, PI / 8); d = un(d, box(Q, (262, 0, 2560), (110, 190, 250), 26), 8); return un(d, rev(P, 2, [2700, 2740, 2830, 2862], [170, 160, 142, 100]), 20)
    d = rev(P, 2, [2380, 2400, 2450, 2560, 2680, 2790, 2850, 2866], [130, 158, 210, 268, 262, 200, 136, 70]); Q = rep(P, 8, PI / 8); d = cut(d, cap(Q, (232, 0, 2590), (330, 0, 2590), 34), 8); return groove(d, [np.abs(P[2] - F(2484)) - 4, np.abs(P[2] - F(2742)) - 4], 8)
put('bow', bow, (-360, -360, 2376), (360, 360, 2870), W.skin('bow', 2, ((2744, 2760, 0),) if not B else ((2752, 2768, 0), (2776, 2800, 0)), (2524, 2533, 2542, 2551, 2600, 2609, 2618) if not B else (2652, 2661, 2670, 2679, 2688), dark=() if not B else ((2644, 2697, 0),), seam=(70, 24, 330), radial=True, on=.6)); put('bowcore', lambda P: rev(P, 2, [2420, 2480, 2740, 2800], [150, 200, 200, 150]), (-205, -205, 2420), (205, 205, 2800), DK, 8)
for i in range(8): t = PI / 8 + i * PI / 4; r = 316 if not B else 240; W.prim('torus', (r * math.cos(t), r * math.sin(t), 2590), 26, DK, (0, PI / 2, 0) if False else W.Vector(W.g((math.cos(t), math.sin(t), 0))).to_track_quat('Z', 'Y').to_euler(), m=5); W.prim('disc', (r * math.cos(t), r * math.sin(t), 2590), 23, LIT, W.Vector(W.g((math.cos(t), math.sin(t), 0))).to_track_quat('Z', 'Y').to_euler())
# ---- fighter bay under the spine, mouth to -x, gallery above it
def bay(P):
    d = box(P, (-10, -140, 1360), (250, 190, 330), 46) if not B else sweep(P, 2, [1130, 1160, 1240, 1360, 1480, 1580, 1610], [0, 0, -10, -12, -10, 0, 0], [-90, -104, -132, -138, -132, -100, -90], [30, 70, 118, 128, 118, 66, 26], [24, 56, 92, 98, 92, 52, 20], 3.0)
    d = un(d, cap(P, (0, -40, 1270), (0, -40, 1450), 60), 50); return cut(d, box(P, (-120, -142, 1360), (290, 104, 260), 10), 6)
put('bay', bay, (-160, -245, 1120), (160, 40, 1620), PL, 3); put('bayback', lambda P: box(P, (24, -142, 1360), (4, 103, 258)), (18, -198, 1226), (30, -88, 1494), LIT, 3); put('bayfloor', lambda P: box(P, (-50, -192, 1360), (150, 4, 256)), (-130, -197, 1228), (30, -188, 1492), W.flat('floor', (.22, .23, .25), .5), 3)
put('gal', lambda P: box(P, (-118 if not B else -122, -78, 1360), (16, 11.4, 150), 5), (-134, -86, 1280), (-106, -70, 1440), GLS, 1.5)
# ---- frigate arm
put('arm', lambda P: un(sweep(P, 1, [-640, -600, -300, -60], 0, 2150, [24, 17, 19, 40], [40, 22, 26, 56], 2.3), box(P, (0, -650, 2150), (90, 40, 150), 18), 24), (-60, -675, 2070), (60, -30, 2230), PL, 4)
# ---- solar wings
for s in (1, -1):
    x = s * 300; put('wing', (lambda P: box(P, (x, 0, 760), (400, 7, 270), 3.4)) if not B else (lambda P: sweep(P, 0, sorted([s * 90, s * 130, s * 400, s * 500, s * 512]), 0, [760, 760, 772, 790, 794][::s], [3, 5, 4, 3, 1][::s], [60, 128, 140, 104, 50][::s], 3)), (min(s * 80, s * 515), -8, 610), (max(s * 80, s * 515), 8, 940), PL, 2.4)
    for i in range(6 if not B else 5): xx = s * (134 + i * 66 + 24 + (6 if B else 0)); put('cells', lambda P: box(P, (xx, 0, 760 if not B else 762 + i * 3), (56, 10 if not B else 13, 238 if not B else 236 - 7 * i), 4), (xx - 30, -8, 635), (xx + 30, 8, 895), SOL, 2.4)
# ---- cargo holds and stern
X = [(-1, 0), (1, 0)]
if not B:
    for s in (1, -1): put('rail', lambda P: box(P, (0, s * 252, -1600), (152, 26, 1500), 12), (-80, s * 252 - 16, -2355), (80, s * 252 + 16, -845), PL, 4)
    for i in range(22):
        z = -893 - i * 67.4
        for y in (128, -128):
            for x in (-46, 46): put('can', lambda P: cap(P, (x, y - 84, z), (x, y + 84, z), 27), (x - 30, y - 114, z - 30), (x + 30, y + 114, z + 30), TAN if (i * 7 + (y > 0) * 3 + (x > 0) * 5) % 11 < 5 else PL, 4)
    put('cross', lambda P: box(P, (0, 0, -1600), (60, 40, 1500), 14), (-32, -22, -2352), (32, 22, -848), DK, 5)
else:   # tanks lie in a ribbed cradle under two long fairings
    for s in (1, -1): put('rail', lambda P: sweep(P, 2, [-2440, -2400, -2250, -950, -760, -700], 0, [s * v for v in (150, 190, 214, 214, 190, 150)], [20, 60, 92, 92, 60, 20], [10, 24, 34, 34, 24, 10], 2.4), (-96, min(s * 130, s * 252), -2445), (96, max(s * 130, s * 252), -695), WH, 4)
    put('keel', lambda P: sweep(P, 2, [-2440, -2300, -900, -700], 0, 0, [70, 46, 46, 70], [70, 40, 40, 70], 2.4), (-72, -72, -2445), (72, 72, -695), WH, 5)
    for i in range(9):
        z = -968 - i * 156
        for y in (106, -106):
            for x in (-62, 62): put('tank', lambda P: cap(P, (x, y, z - 26), (x, y, z + 26), 50), (x - 53, y - 53, z - 79), (x + 53, y + 53, z + 79), TAN if (i * 7 + (y > 0) * 3 + (x > 0) * 5) % 11 < 5 else PL, 4)
        put('rib', lambda P: np.maximum(tor(P, 2, (0, 0, z - 78), 196, 7, 11, 2.4), np.abs(P[0]) - F(130)), (-134, -210, z - 88), (134, 210, z - 68), DK, 4)
def stern(P):
    if not B: d = box(P, (0, 0, -2560), (300, 300, 290), 70); return un(d, box(P, (0, 0, -2760), (200, 200, 130), 50), 30)
    return groove(rev(P, 2, [-2860, -2850, -2790, -2680, -2540, -2420, -2380], [40, 92, 140, 186, 196, 160, 120]), [np.abs(P[2] + F(2470)) - 4, np.abs(P[2] + F(2720)) - 4], 8)
put('stern', stern, (-200, -200, -2865), (200, 200, -2376), W.skin('stern', 2, ((-2660, -2636, 0),), (-2520, -2529, -2538, -2580, -2589, -2598), seam=(60, 20, 260), radial=True, on=.6)); put('sterncore', lambda P: rev(P, 2, [-2760, -2720, -2440, -2400], [130, 168, 168, 110] if B else [90, 120, 120, 90]), (-172, -172, -2762), (172, 172, -2398), DK, 8)
for s, m in ((1, GRN), (-1, RED)): W.prim('sphere', (s * (436 if not B else 462), 0, 1650), 5, m); W.prim('sphere', (s * 516, 0, 790), 4, m)
if not B:
    for x, y, z in ((80, 0, -790), (-70, 0, -650), (-75, 0, -740), (75, 0, -640)): put('silo', lambda P: cap(P, (x, 180, z), (x, 355, z), 29), (x - 32, 148, z - 32), (x + 32, 388, z + 32), TAN, 3)
    put('neck', lambda P: box(P, (0, 0, -720), (300, 310, 260), 60), (-155, -160, -855), (155, 160, -585), WH)
else: put('neck', lambda P: rev(P, 2, [-860, -850, -780, -640, -540, -500], [90, 140, 196, 170, 110, 90]), (-200, -200, -862), (200, 200, -498), W.skin('neck', 2, (), (-700, -709, -718), seam=(60, 20, 240), radial=True))
W.shoot(out, eye, tgt, fov, wh, spp)
