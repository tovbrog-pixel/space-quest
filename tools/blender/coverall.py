"""python3 coverall.py <san-fran-1939 clone> <out dir> [name ...]   The people who work out on Shilo's bay, in working coveralls.
Tov, 1 January 2027: nobody out on the bay wears the semi-dress uniform of the bridge. Same faces as in crewmake.py, other clothes:
one-piece coverall, zip, turned-down collar over a grey undershirt, flap pockets, knee pads, webbing belt, work boots, some with gloves.
This script makes the cloth. Seams, bands, wear, the back print and the rank are painted on by coverpaint.py, by place on the body."""
import sys, math
from scipy.spatial import cKDTree
ARGS = sys.argv[1:]; sys.argv = [sys.argv[0], ARGS[0], ARGS[1]]
from crewmake import F, CREW, OUT, SF, save, np, Vector, BVHTree
AT, BONES, Piece = F.AT, F.BONES, F.Piece
# name: body in crewmake.CREW, cloth, gloves
ORANGE, SLATE, NIGHT = '94451f', '4a5b70', '2a3653'
WHO = dict(BayA=('DeckA', ORANGE, 1), BayB=('DeckB', ORANGE, 1), BayC=('DeckC', ORANGE, 0), BayD=('DeckD', ORANGE, 0), BayE=('DeckE', ORANGE, 1), BayF=('DeckF', ORANGE, 1),
           BayChief=('RatingB', SLATE, 0), BayRating=('RatingA', SLATE, 0), BayOfficer=('OfficerA', NIGHT, 0), BayJunior=('OfficerC', NIGHT, 0))
ARM = [AT[b + q] for b in ('Upper', 'Fore', 'Hand') for q in 'LR']
ramp = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1)
tree_of = lambda p: BVHTree.FromPolygons([Vector(v) for v in p.v], p.f)


def near(p):
    n = [set() for _ in p.v]
    for f in p.f:
        for a, b in zip(f, f[1:] + f[:1]): n[a].add(b); n[b].add(a)
    return [list(q) for q in n]


def folds(p, seed):
    """Loose cloth: creases round elbows, knees, waist and ankles, at most 6 mm deep."""
    r = np.random.default_rng(seed); n = F.outside(p); v = p.v; arm = p.w[:, ARM].sum(1); d = np.zeros(len(v)); z = v[:, 2]
    for S, q in ((1, 'L'), (-1, 'R')):
        for a, j, e, own in (('Upper', 'Fore', 'Hand', arm > .5), ('Thigh', 'Calf', 'Foot', (arm <= .5) & (z < .86))):
            A, J, E = (np.array(F.SKELETON[b + q][1], float) for b in (a, j, e)); on = own & (v[:, 1] * S > 0); ax = (E - A) / np.linalg.norm(E - A); t = (v - A) @ ax; tj, te = (J - A) @ ax, (E - A) @ ax; c = v - A - t[:, None] * ax; g = np.arctan2(c[:, 1], c[:, 0]); f = r.uniform(0, 6, 4)
            at = np.exp(-((t - tj) / .07) ** 2) + .8 * np.exp(-((t - te + .05) / .06) ** 2) + .35 * np.exp(-((t - .08) / .07) ** 2) + .12
            d += on * at * (.0042 * np.sin(t * 2 * math.pi / .058 + 1.5 * np.sin(g + f[0]) + f[1]) + .0026 * np.sin(t * 2 * math.pi / .033 + 2 * np.sin(g * 2 + f[2]) + f[3]))
    g = np.arctan2(v[:, 1], v[:, 0]); f = r.uniform(0, 6, 3); d += (arm < .3) * np.exp(-((z - 1.045) / .05) ** 2) * (.0035 * np.sin(g * 9 + f[0]) + .002 * np.sin(g * 17 + f[1]))
    p.v = v + n * np.clip(d, -.006, .006)[:, None]; return p


def sheet(on, quad, mat, lift, n=(6, 6), round_=.0, tree=None):
    """A piece of cloth sewn on: quad(a, b) gives a point and a direction to look along, a and b from 0 to 1. It follows the cloth below, weights and all."""
    tree = tree or tree_of(on); m, k = n; V, W = [], []
    for h in (lift, -.001):
        for i in range(m + 1):
            for j in range(k + 1):
                a, b = i / m, j / k; e = (i in (0, m)) + (j in (0, k))
                if e == 2 and round_: a += round_ * (1 if i == 0 else -1); b += round_ * (1 if j == 0 else -1)
                q, d = quad(a, b); c, nn, f, _ = tree.ray_cast(Vector(q), Vector(d))
                if c is None: return None
                nn = Vector(nn) if Vector(nn).dot(Vector(d)) < 0 else -Vector(nn); g = on.f[f]; s = 1 / (np.linalg.norm(on.v[g] - np.array(c), axis=1) + .002); V.append(np.array(c) + np.array(nn) * (h if not e or h < 0 else h * .75)); W.append((on.w[g] * s[:, None]).sum(0) / s.sum())
    at = lambda i, j, o=0: o * (m + 1) * (k + 1) + i * (k + 1) + j; Fs = [[at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)] for i in range(m) for j in range(k)]
    rim = [(i, 0) for i in range(m)] + [(m, j) for j in range(k)] + [(i, k) for i in range(m, 0, -1)] + [(0, j) for j in range(k, 0, -1)]; Fs += [[at(*a), at(*b), at(*b, 1), at(*a, 1)] for a, b in zip(rim, rim[1:] + rim[:1])]
    V = np.array(V); mid = Fs[(m * k) // 2]; x = np.cross(V[mid[1]] - V[mid[0]], V[mid[2]] - V[mid[0]]); way = np.array(quad(.5, .5)[1], float)
    if x @ way > 0: Fs = [f[::-1] for f in Fs]
    return Piece(V, Fs, [np.zeros((len(f), 2)) for f in Fs], mat, np.array(W))


def body(name):
    src, colour, gloved = WHO[name]; role, look, sex, phones, face = CREW[src]; s = F.Figure('Fleet' + src, look + sex, **face); dice = s.dice.getstate()   # the same name draws the same face
    cloth = F.stuff('Coverall', colour, '', .86); dark = F.stuff('Coverdark', '24272c', '', .8); web = F.stuff('Coverweb', '2a2c2e', '', .7); steel = F.stuff('Nickel', 'a9abac', '', .35, metal=.9); tee = F.stuff('Covertee', '5b5f63', '', .9)
    suit = F.garment(s, 'single', {'coat': '010101', 'legs': colour, 'shirt': '010101', 'tie': '010101', 'button': '010101'}, whole=True); k = [i for i, m in enumerate(suit.m) if colour.upper() in m]; T = Piece(suit.v, [suit.f[i] for i in k], [suit.uv[i] for i in k], cloth, suit.w).only(lambda q: True)
    hip = .5 * (1 - ramp(T.v[:, 2], .30, .55)); mid = np.sign(T.v[:, 1]) * .088; T.v[:, 1] = mid + (T.v[:, 1] - mid) * (1 + .10 * hip); T.v = T.v + F.outside(T) * (.004 * ramp(T.v[:, 2], .1, .3) * (1 - ramp(T.v[:, 2], .9, .97)))[:, None]; T = F.thin(T, .8) if len(T.f) > 5000 else T
    neck = lambda v: 1.398 - .34 * v[:, 0] - v[:, 2]; vee = lambda v, low: np.where(v[:, 0] > .02, np.abs(v[:, 1]) - (v[:, 2] - low) * .30, 1.); free = lambda v, a, x: np.where((a > .3) | (np.abs(v[:, 1]) > .13), 1., x)
    LOW = 1.285; under = F.shell(s, lambda v, w, a: np.minimum(np.minimum(neck(v) - .002, v[:, 2] - LOW + .03), .062 - np.abs(v[:, 1])), tee, .003, soft=1, close=False)
    J = F.shell(s, lambda v, w, a: np.minimum(np.where(a > .3, 1., v[:, 2] - .978), free(v, a, np.minimum(neck(v) - .004, vee(v, LOW)))), cloth, .013, over=(T,), soft=12, tile=3)
    arm = J.w[:, ARM].sum(1); z = J.v[:, 2]; r = np.hypot(J.v[:, 0], J.v[:, 1]); g = np.arctan2(J.v[:, 1], J.v[:, 0]); bag = (1 - ramp(arm, 0, .3)) * (.013 * np.exp(-((z - 1.035) / .028) ** 2) + .004 * np.exp(-((z - 1.09) / .05) ** 2)) * (1 + .2 * np.sin(g * 7 + s.dice.uniform(0, 6))); J.v[:, :2] *= (1 + bag / np.maximum(r, .05))[:, None]
    boot = F.shoes(s, 'black'); leather = F.stuff('Shoework', '8a7f74', 'Fk16ShoeBlack.jpg', .62); boot.m = [leather] * len(boot.f); up = ramp(boot.v[:, 2], .012, .05); mid = np.sign(boot.v[:, 1]) * .09; boot.v[:, 2] *= 1 + .14 * up; boot.v[:, 1] = mid + (boot.v[:, 1] - mid) * 1.07; boot = F.cut(boot, .104 - boot.v[:, 2])   # fuller than the dress shoe it was, and cut off under the shaft
    HEM = .168; boots = F.shell(s, lambda v, w, a: np.where(a + w[:, F.HANDS].sum(1) > .1, -1., np.minimum(.235 - v[:, 2], v[:, 2] - .088)), F.stuff('Coverboot', '24211f', '', .6), .012, over=(boot,), gap=.003, soft=2)   # laced boots to the shin, with the trouser legs bloused over them
    T = F.cut(T, T.v[:, 2] - HEM); hold = tree_of(boots); k = T.v[:, 2] < HEM + .07
    side_ = lambda p: np.where(p.w[:, [AT[q + 'L'] for q in ('Thigh', 'Calf', 'Foot', 'Toe')]].sum(1) > p.w[:, [AT[q + 'R'] for q in ('Thigh', 'Calf', 'Foot', 'Toe')]].sum(1), 1, -1); sT, sB = side_(T), side_(boots)
    for i in np.nonzero(k)[0]:   # the cloth swells over the boot and closes round it
        h = T.v[i, 2]; c = boots.v[(sB == sT[i]) & (np.abs(boots.v[:, 2] - min(h, .20)) < .03), :2]; c = (c.min(0) + c.max(0)) / 2; d = T.v[i, :2] - c; r = np.linalg.norm(d); d /= r; g = hold.ray_cast(Vector((*c, min(h, .22))), Vector((*d, 0)), .09)[0]; t = (h - HEM) / .07; far = (np.linalg.norm(np.array(g)[:2] - c) if g else r - .012) + .004; u = min(1, t * 2.5); T.v[i, :2] = c + d * (far * (1 - u) + max(far, r + .004 * math.sin(math.pi * t)) * u)
    _, j = cKDTree(boots.v + np.array([[0, 1., 0]]) * sB[:, None]).query(T.v + np.array([[0, 1., 0]]) * sT[:, None]); t = (1 - ramp(T.v[:, 2], HEM, HEM + .07))[:, None]; T.w = T.w * (1 - t) + boots.w[j] * t
    F.armpits(J); J = folds(J, len(name) * 7 + ord(name[-1])); T = folds(T, ord(name[3]) + 3); J.m = [cloth] * len(J.f); J, = F.liftable([J]); tj, tt = tree_of(J), tree_of(T); inner = lambda v: np.minimum(neck(v) - .002, vee(v, LOW - .012))
    C = F.shell(s, lambda v, w, a: np.minimum(np.minimum(inner(v), .047 + .030 * ramp(v[:, 0], .03, .09) * (1 - ramp(np.abs(v[:, 1]), .05, .10)) - neck(v)), np.where(v[:, 2] > LOW + .005, 1., -1.)), cloth, .013, over=(J,), gap=.0035, soft=6, tile=3); F.liftable([C])
    hems = [F.cord(T.v[l], T.w[l], .0032, cloth, True, 1.) for l in F.edges(T) if T.v[l, 2].mean() < .25 and len(l) > 8]; res = [T, under, J, C, boots, boot] + hems; add = lambda p: res.append(p) if p is not None else print('  lost a piece of', name, len(res))
    front = lambda y0, y1, z0, z1: lambda a, b: ((.6, y0 + (y1 - y0) * a, z0 + (z1 - z0) * b), (-1, 0, 0))
    add(sheet(J, front(-.009, .009, 1.012, LOW - .004), dark, .0032, (2, 16), tree=tj)); add(sheet(J, front(-.0032, .0032, 1.014, LOW - .002), steel, .0052, (1, 16), tree=tj)); add(sheet(J, front(-.005, .005, LOW - .032, LOW - .006), steel, .009, (2, 3), .1, tree=tj))
    for S in (1, -1):   # chest pockets with flaps, thigh pockets outside, knee pads
        add(sheet(J, front(S * .050, S * .124, 1.135, 1.232), cloth, .0055, (6, 7), .04, tj)); add(sheet(J, front(S * .047, S * .127, 1.208, 1.243), cloth, .0095, (6, 3), .05, tj)); add(sheet(J, front(S * .083, S * .092, 1.213, 1.221), steel, .0118, (2, 2), .2, tj))
        g = T.v[(T.v[:, 1] * S > .12) & (np.abs(T.v[:, 2] - .69) < .08), 0]; xm = (g.min() + g.max()) / 2 if len(g) > 3 else 0.; side = lambda x0, x1, z0, z1, S=S, xm=xm: lambda a, b: ((xm + x0 + (x1 - x0) * a, S * .5, z0 + (z1 - z0) * b), (0, -S, 0)); add(sheet(T, side(-.055, .060, .60, .755), cloth, .011, (6, 7), .05, tt)); add(sheet(T, side(-.060, .065, .722, .775), cloth, .0165, (6, 3), .05, tt)); [add(sheet(T, side(x, x + .010, .732, .742), steel, .019, (2, 2), .2, tt)) for x in (-.040, .034)]
        g = T.v[(np.abs(T.v[:, 2] - .49) < .03) & (T.v[:, 1] * S > 0), 1]; y = (g.min() + g.max()) / 2
        add(next((q for q in (sheet(T, front(y - w, y + w, .405, .575), dark, .0095, (7, 9), .06, tt) for w in (.052, .046, .040)) if q is not None), None))
    waist = Piece(J.v, [f for f in J.f if J.w[f][:, ARM].sum(1).max() < .2], [], [], J.w); belt = F.band([waist, T], .992, .044, web, .006, True); 
    full = Piece(np.concatenate([waist.v, T.v]), waist.f + [[i + len(waist.v) for i in f] for f in T.f], [], [], np.concatenate([J.w, T.w])); ok = (full.w[:, ARM].sum(1) < .1) & (np.abs(full.v[:, 2] - .985) < .06); d, j = cKDTree(full.v[ok]).query(belt.v, 6); q = 1 / (d + .004); belt.w = (full.w[ok][j] * (q / q.sum(1)[:, None])[..., None]).sum(1); res.append(belt); bt = tree_of(belt)
    add(sheet(belt, front(-.024, .024, .973, 1.011), steel, .006, (3, 3), .08, bt)); add(sheet(belt, front(-.015, .015, .981, 1.003), dark, .0075, (2, 2), .0, bt))
    for q in 'LR':   # cuffs on a tab
        S = 1 if q == 'L' else -1; A, B = (np.array(F.SKELETON[b + q][1], float) for b in ('Fore', 'Hand')); d = (B - A) / np.linalg.norm(B - A); mid = B - d * .022; P, W = [], []
        for t in np.arange(22) * math.tau / 22:
            e = np.array([math.cos(t), math.sin(t), 0.]); e -= d * (e @ d); e /= np.linalg.norm(e); h, _, f, _ = tj.ray_cast(Vector(mid + e * .09), Vector(-e), .09)
            if h: P.append(np.array(h) + e * .0005); W.append(J.w[J.f[f]].mean(0))
        if len(P) > 14: c = F.cord(P, W, .0035, cloth, True, 1.); c.v[:, 2] = np.repeat(np.array(P)[:, 2], 6) + (c.v[:, 2] - np.repeat(np.array(P)[:, 2], 6)) * 3.2; res.append(c)
    s.dice.setstate(dice); res += s.head() + (F.headset(s) if phones else [])
    if gloved: F.gloves(res, '5a4a36')
    for p in res: p.m = ['Coverglove' + m[5:] if m.startswith('Glove') else m for m in p.m]
    F.STUFF.update({'Coverglove' + k[5:]: v for k, v in list(F.STUFF.items()) if k.startswith('Glove')}); 
    for p in (J, C, under, belt): p.uv = [np.zeros((len(f), 2)) for f in p.f]   # crewlight.py unfolds these
    for p in res[4:]:
        if p.m[0] == cloth and p is not C: p.m = ['Coverallsewn' + cloth[8:]] * len(p.f)
    F.STUFF['Coverallsewn' + cloth[8:]] = F.STUFF[cloth]; return [p for p in res if p is not None and len(p.f)]


if __name__ == '__main__':
    for n in ARGS[2:] or WHO: save(n, body(n), cloth='Coverall')
    import crewmake; crewmake.finish()
