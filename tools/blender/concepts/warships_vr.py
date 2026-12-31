"""python3 warships_vr.py <out dir> <Benayahu|Yoav|Zevach> [lods]   the other warships in the streamlined style, one mesh each at four distances: SM_<Ship>_VR_Hull.
Guns, engines, bays and the mooring rails stand where DT_ShipPoints_NewHulls.csv has them (cm, x bow, y starboard, z up). The command center is one story: a lens of glass on the sail with the room and its table inside (cicroom.py)."""
import sys, os, csv, re; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gamekit import *; import yehoshua_vr as Y, cicroom as CR; mir = Y.mir
POINTS = os.environ.get('POINTS', '/mnt/project-files/blender/concepts/glb/data/DT_ShipPoints_NewHulls.csv')
class Ship: pass
def benayahu(P):
    Q = mir(P); d = sweep(P, 0, [-114, -108, -96, -76, -56, -38, -10, 20, 44, 62, 90, 112, 124], 0, 0, [12, 16, 20, 21.5, 19, 16.5, 16.5, 16.5, 16, 14.5, 9, 4, 1], [18, 21, 24, 25, 21, 18, 18, 23, 35, 33, 20, 8, 1.5], 2.4)
    d = un(d, sweep(P, 1, [10, 18, 24, 32, 39.5], [-60, -59, -58, -58, -58], 0, [19, 12.5, 9.5, 8, 9], [14, 7, 5, 4.2, 5], 2.2), 7)
    d = un(d, sweep(Q, 2, [12, 24, 38, 47], [-86, -91, -101, -108], 0, [18, 14, 8, 3], [4.5, 2.8, 1.8, .7], 2.4), 6); R = rot(Q, 0, .75, (0, -8, 12)); return un(d, sweep([R[0], -(R[1] + 8), R[2]], 1, [0, 14, 26, 31], [-84, -89, -98, -102], 12, [13, 9, 5, 2], [2.8, 2, 1.3, .5], 2.4), 5)
def yoav(P):
    Q = mir(P); d = sweep(P, 0, [-440, -425, -380, -300, -150, 60, 200, 300, 380, 430, 452], 0, 0, [53, 57, 61, 60, 58, 56, 54, 46, 30, 14, 4], [64, 68, 73, 70, 64, 64, 64, 61, 42, 18, 5], 2.4)
    d = un(d, sweep(P, 0, [-330, -290, -220, -100, 60, 120, 170], 45, 0, [10, 28, 36, 38, 38, 28, 6], [14, 30, 40, 42, 40, 30, 10], 2.4), 20)
    d = un(d, sweep(P, 1, [70, 82, 100, 125, 151], [-170, -173, -179, -184, -184], 0, [66, 46, 31, 24, 27], [38, 23, 15, 11.5, 12], 2.2), 18)
    w = sweep(Q, 0, [-316, -304, -250, -110, 100, 200, 260, 284], -8, 158, [20, 27, 33, 34, 34, 25, 11, 2], [22, 29, 35, 36, 36, 25, 10, 2], 2.4)
    w = un(w, sweep(Q, 1, [-100, -88, -60, -30], [-292, -284, -262, -240], 158, [8, 18, 32, 44], [1.2, 2.4, 4.5, 7], 2.4), 10)
    w = cut(w, box(Q, (-90, -8, 190), (30, 30, 40), .2), 0)
    for x in (70, -190): d = un(d, sweep(Q, 2, [36, 70, 108, 140], x, [0, -2, -5, -8], [54, 42, 40, 50], [18, 10, 10, 18], 2.6), 12)
    return un(d, w, 12)
def zevach(P, jaw=True):
    Q = mir(P); d = sweep(P, 0, [-22, -8, 14, 46, 74, 100, 112], [0, 0, 0, 0, -1, -3, -4], 0, [10, 18, 24, 25.5, 19, 9, 2], [14, 24, 36, 38, 29, 14, 3], 2.3)
    d = un(d, sweep(P, 0, [-98, -90, -70, -50, -28, 0], 0, 0, [17, 20, 22, 21, 15, 12], [21, 27, 30, 28, 19, 14], 2.4), 9)
    d = un(d, sweep(P, 1, [10, 20, 27, 33, 37.5], [-4, -9, -14, -17, -18], 0, [26, 17, 12, 9, 9.5], [16, 9, 6, 4.6, 5], 2.2), 7)
    if jaw: d = cut(d, sweep(P, 0, [34, 60, 90, 130], [-3, -4, -5, -6], 0, [.8, 4.2, 6.5, 9], [34, 70, 70, 70], 6), 2.5)
    for a, y in ((.62, 6), (-.62, -6)): R = rot(Q, 0, a, (0, y, 20)); d = un(d, sweep(R, 2, [16, 34, 56, 74], [-60, -74, -98, -117], y, [24, 15, 8, 2], [4, 2.6, 1.5, .4], 2.4), 6)
    for y in (0,): d = un(d, sweep(Q, 0, [30, 40, 56, 63], -4.5, 40, [1, 4, 3.6, 1.6], [1, 4, 3.6, 1.6], 2), 5)
    return d
S = {
 'Benayahu': dict(fn=benayahu, lo=(-118, -44, -52), hi=(127, 44, 52), h=(.9, 1.1, 1.6, 2.4), t=(15000, 3400, 900, 380), k=2.6, room='small', lens=(-58, 40.6, 12.0, 7.2), kink=(-46.5), blue=((-88, -80),), belt=0, gaps=(-30, 34), deck=2.9, u=1.0, mesh='SM_Benayahu_Spear_HD', hull='Fleet_hull', stripe='Fleet_blue', fire='Fleet_plasma', roof=.62),
 'Yoav': dict(fn=yoav, lo=(-446, -106, -200), hi=(456, 160, 200), h=(2.6, 3.4, 5, 7.5), t=(26000, 5600, 1500, 640), k=1.35, room='cruiser', lens=(-184, 152, 34.0, 15.0), blue=((326, 340), (350, 380)), belt=0, gaps=(-262, 30, 210), deck=3.6, u=2.4, mesh='SM_Yoav_Trident_HD', hull='Fleet_hull', stripe='Fleet_blue', fire='Fleet_plasma', roof=1.0),
 'Zevach': dict(fn=zevach, lo=(-122, -62, -84), hi=(116, 62, 84), h=(.9, 1.1, 1.6, 2.4), t=(15000, 3400, 900, 380), k=2.6, room='raid', card='Cic_Raid', lens=(-19, 38.6, 14.6, 9.4), blue=((62, 68), (72, 90)), belt=-3, gaps=(-34, 16), deck=2.9, u=1.0, mesh='SM_Zevach_Jackal_HD', hull='Raid_hull', stripe='Raid_rust', fire='Raid_plasma', roof=.6)}
def points(mesh):
    q = lambda v: np.array([float(a) / 100 for a in re.findall(r'=(-?[\d.]+)', v)])[[0, 2, 1]]; return [dict(kind=r['Kind'], mount=r['Mount'], p=q(r['Location']), d=q(r['Direction']) * 100, r=float(r['SizeCm'] or 0) / 100, name=r['Name']) for r in csv.DictReader(open(POINTS)) if r['Mesh'] == mesh]
def front(ship): bx, y, ba, bb = S[ship]['lens']; x0 = bx + ba * dict(small=.36, cruiser=.6, raid=.34, civil=.34)[S[ship]['room']]; return x0, lambda x: bx + ba * max(0, 1 - (abs(x) / bb) ** 2.4) ** (1 / 2.4) - x0 - .3
def bridge(M, ship, lod):   # as on Yehoshua: rings of an exact lens, glass all round, the room at its front
    c = S[ship]; card = c.get('card', 'Cic_Card'); bx, y, ba, bb = c['lens']; HT = CR.SPEC[c['room']]['HT']; X = CR.SPEC[c['room']]['X']; X0, fr = front(ship); k_ = c['roof']; lens = lambda t: (bx + np.sign(np.cos(t)) * np.abs(np.cos(t)) ** (2 / 2.4) * ba, np.sign(np.sin(t)) * np.abs(np.sin(t)) ** (2 / 2.4) * bb)
    n = (56, 30, 16, 12)[lod]; s_ = np.linspace(0, 1, 4000) * 2 * np.pi; px, pz = lens(s_); L = np.r_[0, np.cumsum(np.hypot(np.diff(px), np.diff(pz)))]; ts = np.interp(np.linspace(0, L[-1], n + 1) + L[-1] / n / 2, np.r_[L, L[1:] + L[-1]], np.r_[s_, s_[1:] + 2 * np.pi]); k = (1, 1, 2, 3)[lod]
    top = [(y + HT + d * k_, bx - q * k_, 0, ba * a, bb * b) for d, q, a, b in ((.01, 0, .97, .97), (0, 0, 1.008, 1.012), (.8, 0, 1.03, 1.05), (1.6, .5, 1.01, 1.02), (3.0, 1.5, .93, .91), (4.8, 3.5, .78, .74), (6.4, 6, .56, .5), (7.4, 8, .3, .25))]; low = [(y - d * k_, bx, 0, ba * a, bb * b) for d, a, b in ((14, .60, .50), (8, .82, .74), (4.6, .95, .92), (2, 1.02, 1.03), (.7, 1.02, 1.03), (.06, 1.0, 1.0))]
    for r in (top, low): M.add(boxuv(loft(r[::k] + r[-1:] * (k > 1), n, m=ts), TILE / c['k']), c['hull'], 'Hull')
    for i in range(n):
        (x0, z0), (x1, z1) = lens(ts[i]), lens(ts[i + 1]); mx, mz = (x0 + x1) / 2, (z0 + z1) / 2; room = abs(mz) < X and mx > X0; q = quad((x0, y, z0), (x1, y, z1), (x1, y + HT, z1), (x0, y + HT, z0), uv=CR.uv('pane', np.array([0, 1, 1, 0]) * .125 + (i % 8) * .125, [1, 1, 0, 0])) if room or lod > 1 or 'rest' in c else CR.cabins((x0, z0), (x1, z1), y, HT, i); M.add(CR.face(q, np.array([mx - bx, 0, mz * 3])), ('glass' if room else c.get('rest', card)) if lod < 2 else 'litW1' if room or 'rest' not in c else c['rest'], 'Hull')
        if lod == 0 and (room or 'rest' not in c) and (i % 2 == 0 or c['room'] != 'small'): b = boxes((x0, y + HT / 2, z0), (.14, HT, .32), yaw(-math.atan2(z1 - z0, x1 - x0)).T); b[..., 6:8] = CR.uv('_dark', .5, .5); M.add(b, card, 'Hull')
    if lod < 2: M.add(move(CR.room(c['room'], fr, lod), np.array([[0, 0, 1], [0, 1, 0], [-1, 0, 0]]), (X0, y, 0)), card, 'Hull')
    m, a = np.array([bx - 7.5 * k_ - 1, y + HT + 6.6 * k_, 0]), np.array([-.9, 1, 0]) / math.hypot(.9, 1); l = 15 * c['u'] * (.55 if ship == 'Benayahu' else 1); M.add(lathe(m, a, [(-2, .9 * c['u']), (l * .5, .45 * c['u']), (l, .2 * c['u'])], (10, 6, 4, 3)[lod]), 'Fleet_dark', 'Hull'); M.add(octa(m + a * l, (.4, .6, 1.4, 2.4)[lod] * c['u']), 'lampR', 'Hull')
def gun(s, zs, lod): sh = lambda P: np.maximum(un(ell(P, (0, 9, 0), (26, 11, 21)), sweep(P, 0, [-6, 8, 28, 34], [10, 10, 9.5, 9.5], 0, [8, 8, 5, 2], [18, 17, 12, 6], 2.6), 8), -P[1] + F(1.5)); return Y.gunhouse(sh, (-28, 0, -23), (37, 22, 23), s, lod, zs, 21)
TURN = ('Twin1', 'Twin2', 'Twin3', 'Twin4')   # the Jackal's guns that the game turns: her hull carries only their feet, and turret() is a model of its own
def turret(lod):   # the pivot at 0, 0, 0 and the barrels along +x, as big as the one over her bow (Twin1)
    M = Model(); s = 30.78 / 83
    for B, k in gun(s, [-2.79 / s, 2.79 / s], lod): M.add(move(B, None, (0, -9.7 * s, 0)), 'Raid_hull' if k == 'Fleet_hull' else k, 'Turret')
    return M.get()
def build(ship, lod):
    c = S[ship]; u, K = c['u'], c['k']; M = Model(); pts = points(c['mesh']); A = solid(c['fn'], c['lo'], c['hi'], c['h'][lod], c['t'][lod]); side = lambda q: np.abs(q[:, 2]) > (110 if ship == 'Yoav' else 1e9); mid = lod < 2; g = 1.1 * u
    xl, zl = (c['lo'][0], c['hi'][0]), (158 if ship == 'Yoav' else 0); near = lambda x0, x1: (lambda lo, h, q: (h[:, 0] > x0) & (lo[:, 0] < x1)); ax = lambda v: (lambda P: P[:, 0] - v); bands = [(a, b, False) for a, b in c['blue']] + ([(222, 231, True), (236, 249, True)] if ship == 'Yoav' else [])
    A = Y.cuts(A, *[(ax(v), lambda lo, h, q, s=s: side(q) == s) for a, b, s in bands for v in (a, b)])
    fx = (c['lo'][0] + 14 * u, c['hi'][0] - 45 * u, 190) if ship == 'Yoav' else (c['lo'][0] + 14 * u, c['hi'][0] - 45 * u)
    flank = lambda lo, h, q: (np.abs(q[:, 1] - by(q)) < 9 * u) & np.where(side(q), np.abs(q[:, 2]) > 176, np.abs(q[:, 2]) > .3 * (zhalf(q[:, 0]))) & (q[:, 0] > c['lo'][0] + 14 * u) & (q[:, 0] < np.where(side(q), 190, c['hi'][0] - 45 * u)) & ~baybox(q)
    zhalf = lerp([-1000, 1000], [40, 40]) if ship == 'Yoav' else lerp([-1000, 1000], [30, 30]); by = lambda q: np.where(side(q), -8.0, float(c['belt'])) if ship == 'Yoav' else np.full(len(q), float(c['belt'])); baybox = lambda q: (np.abs(q[:, 2]) > 165) & (np.abs(q[:, 0] + 90) < 22) if ship == 'Yoav' else np.zeros(len(q), bool)
    if lod < 3 and ship != 'Zevach': A = Y.cuts(A, *[((lambda P, w=w: P[:, 1] - by(P) - w), flank) for w in (-g, g)], *[(ax(v), lambda lo, h, q: np.abs(q[:, 1] - by(q)) < 5 * u) for v in fx])
    if ship == 'Zevach': whole = lambda P: field(lambda R: zevach(R, False), P) + .5; A = cutby(A, whole)[0]
    if mid: A = Y.cuts(A, *[(ax(v + w), lambda lo, h, q: (h[:, 1] < c['lens'][1] * .62)) for v in c['gaps'] for w in (-g * .45, g * .45)])
    q = A[..., :3].mean(1); n = A[..., 3:6].mean(1); slot = np.full(len(A), c['hull'], 'U14'); deep = np.zeros(len(A), bool); low = q[:, 1] < c['lens'][1] * .62
    for a, b, s in bands: slot[(q[:, 0] > a) & (q[:, 0] < b) & (side(q) == s)] = c['stripe']
    if lod < 3 and ship != 'Zevach': deep |= (np.abs(q[:, 1] - by(q)) < g) & flank(None, None, q)
    if mid:
        for v in c['gaps']: deep |= (np.abs(q[:, 0] - v) < g * .45) & low
    if ship == 'Zevach': deep_ = (whole(q) < 0) & (q[:, 0] > 30); slot[deep_] = 'Fleet_dark'
    slot[(q[:, 0] < dict(Zevach=-95).get(ship, c['lo'][0] + 5.5 * u)) & (np.abs(q[:, 2]) < 28 if ship == 'Zevach' else True)] = 'Fleet_dark'; bay = np.zeros(len(A), bool)
    if ship == 'Yoav': az = np.abs(q[:, 2]); bay = (np.abs(q[:, 0] + 90) < 15.3) & (np.abs(q[:, 1] + 8) < 15.3) & (az > 169) & ~((np.abs(n[:, 2]) > .3) & (az > 171)); slot[bay] = 'Fleet_dark'; deep &= ~bay
    # the panel picture wraps each hull
    A = boxuv(A, TILE / K); x, y, z = A[..., 0], A[..., 1], A[..., 2]; sg = np.sign(q[:, 2])[:, None]; zc = np.where(side(q)[:, None], sg * 158, 0); yc = by(q)[:, None]; tn = 4 if ship == 'Yoav' else 3; t = np.arctan2(y - yc, z - zc) / (2 * np.pi) * tn; t -= np.round((t - t[:, :1]) / tn) * tn; body = (np.abs(n[:, 0]) < .75) & low; A[body, :, 6] = x[body] * K / TILE; A[body, :, 7] = t[body]
    slot[deep] = 'Fleet_dark'
    if mid and deep.any(): A, W = sink(A, deep, .55 * u); M.add(boxuv(W, TILE / K), 'Fleet_dark', 'Hull')
    M.add(A, slot, 'Hull'); hit = Y.rays(A); drop = lambda x, z, s: float(hit([[x, 400 * s if abs(z) > 14 or ship != 'Yoav' else 400 * s, z]], [[0, -s, 0]])[2][0, 1])
    # guns: each at its own point, on a barbette where the hull lies lower
    G = {}; [G.setdefault(p['mount'], []).append(p) for p in pts if p['kind'] in ('Pivot', 'Muzzle') and p['mount']]
    for name, P in G.items():
        pv = [p for p in P if p['kind'] == 'Pivot']; mz = [p for p in P if p['kind'] == 'Muzzle']; pd = name.startswith('PD')
        if not pv or pd and lod > 1: continue
        pv = pv[0]['p']; d = np.mean([m['p'] for m in mz], 0) - pv; l = np.linalg.norm(d); d /= l; s = l / 83; s_ = -1 if pv[1] < 0 else 1; r = -math.atan2(d[2], d[0]); R = yaw(r) @ np.diag([1, s_, s_]); zz = sorted(float((R.T @ (m['p'] - pv))[2] / s) for m in mz); base = pv - np.array([0, 9.7 * s * s_, 0]); o = gun(s, zz, min(lod + (s < .5) + pd, 3))
        for B, k in o if not (ship == 'Zevach' and name in TURN) else (): M.add(move(B, R, base), c['hull'] if k == 'Fleet_hull' else k, 'Hull')   # gunhouse has its size already
        # the hull's height under the foot, met from outside; tall sails and lenses are not in its way
        h = [float(v) for v in [hit([[pv[0], pv[1] + s_ * .01, pv[2]]], [[0, -s_, 0]])[0][0]]][0]; h = min(h, 40 * u); fl = pv[1] - s_ * h
        if s_ * (base[1] - fl) > .15 and lod < 3: rr = 21 * s * (1.9 if pd else 1); H = abs(base[1] - fl); M.add(lathe((pv[0], fl - s_ * 6 * s - s_ * .3 * u, pv[2]), (0, s_, 0), [(0, rr * 1.22), (6 * s + H * .5, rr * 1.06), (6 * s + H + .3 * u, rr)], (24, 12, 7)[lod]), c['hull'], 'Hull')
    # engines
    for p in pts:
        if p['kind'] == 'Engine': r = p['r'] * .92; e = p['p']; st = hit([[e[0] - 60, e[1], e[2]]], [[1, 0, 0]])[2][0, 0]; L = max(st - e[0], 2) + 5 * u; n_ = (32, 16, 8, 6)[lod]; o = (e[0] + L, e[1], e[2]); M.add(lathe(o, (-1, 0, 0), [(0, 0), (.01, r * .86), (L * .45, r * 1.03), (L, r), (L + .02, r * .9), (L * .4, r * .78)] if mid else [(0, 0), (.01, r * .86), (L, r), (L * .5, r * .78)], n_), 'nozzle' if mid else 'Fleet_dark', 'Hull'); M.add(lathe((e[0] + L * .45, e[1], e[2]), (-1, 0, 0), [(0, r * .84), (.01, 0)], n_), c['fire'], 'Hull')
        elif p['kind'] == 'Launch' and mid: s_ = np.sign(p['p'][1]) if abs(p['d'][1]) > .5 or 'Miss' in p['name'] else 0; hatch(M, hit, p, s_, u, lod)
    if ship == 'Benayahu':
        for sg in (1, -1): r = [(-52, 11, .3), (-49, 12.6, 2.4), (-44, 14.6, 5.2), (-39.5, 16.3, 8.4), (-36, 17, 9.4), (11, 17, 9.4), (14, 16.4, 8.6), (18, 14.4, 5.6), (23, 12.4, 2.4), (26, 11, .3)]; M.add(boxuv(loft([(a, y_, sg * 14.05, h_, 1.45 if h_ > 1 else .4) for a, y_, h_ in (r if mid else [r[0], r[4], r[5], r[9]])], (16, 10, 8, 6)[lod], p=3.6, ax=0, cap=(True, True)), TILE / K), c['hull'], 'Hull')
        if mid: M.add(boxes((-12, 26.45, 14.05), (38, .12, 1.2)), 'Fleet_dark', 'Hull'); M.add(boxes((-12, 26.45, -14.05), (38, .12, 1.2)), 'Fleet_dark', 'Hull')
    if ship == 'Yoav':
        for sg in (1, -1):
            if lod < 3: M.add(boxes((-90, -8, sg * 181), (30.1, 1.5, 24)), 'Fleet_dark', 'Hull')
            if mid:
                for fl, top in ((-7.25, 7), (-23, -8.75)): [M.add(boxes((-90 + v, top - .15, sg * 181), (.7, .4, 19)), 'soft' if False else 'litC', 'Hull') for v in (-9, 9)]; M.add(boxes((-90, fl + 2.13, sg * 170.1), (5, 4.2, .5)), 'Fleet_hull', 'Hull'); M.add(boxes((-90, fl + 4.7, sg * 170.1), (5, .3, .6)), 'litW1', 'Hull'); M.add(boxes((-90, fl + .04, sg * 191.2), (28, .1, .7)), 'Fleet_tan', 'Hull')
    if ship == 'Zevach':
        for sg in (1, -1):   # eyes under the brow
            for a, w in (((70, 8.5), 7.5), ((62, 11), 3.6)) if mid else (((68, 9), 9),): o = hit([[a[0], a[1], sg * 200]], [[0, 0, -sg]]); N = A[o[1][0], :, 3:6].mean(0); q = Y.panes(o[2], N[None] / np.linalg.norm(N), (1, -.16, 0), w, 1.1 if mid else 1.8, .12 if lod == 0 else .5); M.add(q, 'lampR', 'Hull')
    if ship == 'Zevach': r = 1.7; M.add(lathe((44, 0, 0), (1, 0, 0), [(0, 4.6), (18, 4.4), (18.1, 3.4), (60, 2.6), (60.1, 3.3), (70, 3.3), (70.1, r), (64, r)] if mid else [(0, 4.4), (70, 2.8), (70.1, 0)], (24, 12, 6, 4)[lod]), 'Fleet_dark', 'Hull'); [M.add(lathe((60, -4.5, 40 * sg), (1, 0, 0), [(0, 1.1), (6.1, .8), (6.15, 0)], (10, 6, 4, 3)[lod]), 'Fleet_dark', 'Hull') for sg in (1, -1)]
    # cabin windows: real decks, so the rows tell the size
    if lod < 3:
        pt, w, h, off = ((2.3, 1.25, .75, .05), (6.9, 3.4, .8, .2), (24, 11, 1.1, .5))[lod]; ys = np.arange(c['lo'][1], c['lens'][1] - 4, c['deck'] * (1, 1, 3)[lod]); gs = np.arange(c['lo'][0] + 12 * u, c['hi'][0] - 34 * u, pt); O, D = [], []; keep = (.34, .34, .5)[lod] * (.45 if ship == 'Zevach' else 1)
        for r, y_ in enumerate(ys):
            for sg in (1, -1): o = np.c_[gs, np.full(len(gs), y_), np.full(len(gs), sg * 260.)]; m = Y.seen(o, keep, r * 7 + sg) & (np.sin(gs * .09 / u + r * 2.1 + sg) + np.sin(gs * .031 / u + r * 1.3) > .1); O.append(o[m]); D.append(np.tile([0, 0, -sg], (m.sum(), 1)))
        O, D = np.concatenate(O), np.concatenate(D).astype(float)
        if ship == 'Yoav': i = np.random.default_rng(8).random(len(O)) < .5; O[i, 2] = np.sign(O[i, 2]) * 112   # the middle hull behind the outer ones
        t, i, P = hit(O, D); ok = i >= 0; i, P = i[ok], P[ok]; N = A[i, :, 3:6].mean(1); N /= np.linalg.norm(N, axis=1)[:, None]; ok = (np.abs(N[:, 1]) < .72) & (np.abs(N[:, 0]) < .6) & ~deep[i] & ~bay[i] & ~baybox(P) & (slot[i] == c['hull']) & (P[:, 0] < c['hi'][0] - 34 * u); P, N = P[ok], N[ok]; rg = np.random.default_rng(3).random(len(P)); M.add(Y.panes(P, N, (1, 0, 0), w, h, off), np.repeat(np.where(rg < .6, 'litW1', np.where(rg < .74, 'litC', 'glassOff')) if lod == 0 else np.full(len(P), 'litW1'), 2), 'Hull')
    lx = dict(Benayahu=(30, 2.5), Yoav=(0, -8), Zevach=(20, 4))[ship]
    for sg, k in ((1, 'emi_0p29_16_1'), (-1, 'lampR')): q = hit([[lx[0], lx[1], sg * 300]], [[0, 0, -sg]])[2][0]; M.add(octa(q + [0, 0, sg * .3 * u], (.55, .8, 1.6, 2.8)[lod] * u), k, 'Hull')
    for x, s_ in ((-30 * u, 1), (20 * u, -1)): q = hit([[x, s_ * 300, 0 if ship != 'Benayahu' else 5]], [[0, -s_, 0]])[2][0]; M.add(octa(q + [0, s_ * .3 * u, 0], (.45, .7, 1.4, 2.4)[lod] * u), 'lampW' if ship != 'Zevach' else 'lampR', 'Hull')
    bridge(M, ship, lod); return M.get()
def hatch(M, hit, p, s_, u, lod):   # missile cells and torpedo tubes, flush with the hull
    q = p['p']
    if 'Miss' in p['name']:
        y = hit([[q[0], q[1] + 30, q[2]]], [[0, -1, 0]])[2][0, 1]; w = p['r']; n = 3 if lod == 0 else 1
        for a in range(n):
            for b in range(n): e = 2.0 * w / n; M.add(boxes((q[0] + (a - (n - 1) / 2) * e, y + .06 * u, q[2] + (b - (n - 1) / 2) * e), (e * .86, .3 * u, e * .86)), 'Fleet_dark', 'Hull')
    else: d = p['d'] / np.linalg.norm(p['d']); e = hit([q + d * 40], [-d])[2][0]; L = max(np.dot(q - e, d), .4); M.add(lathe(e - d * 2, d, [(0, p['r'] * .62), (2 + L, p['r'] * .56), (2 + L + .01, p['r'] * .42), (1 + L, p['r'] * .4), (1 + L + .01, 0)], (14, 8)[lod]), 'Fleet_dark', 'Hull')
if __name__ == '__main__':
    out, ship = sys.argv[1:3]; os.makedirs(out, exist_ok=True)
    for lod in ([int(v) for v in sys.argv[3].split(',')] if len(sys.argv) > 3 else range(4)): Y.save(out, ship, lod, *build(ship, lod)); ship == 'Zevach' and Y.save(out, ship, lod, *turret(lod))
