"""The bridge of the capital ships as a room, in place of the game's glowing picture: a faceted gallery of raked panes with frames, and inside it decks, consoles, screens and the watch, people 1.8 m tall.
bridge(name, middle, width, height) returns [(material key, triangles)], the lamps' places and who stands where, doing what (crew.py makes the people). The gallery stands out from the tower's front (-z)."""
import math, numpy as np
from mounts import hexa
WATCH = ['RatingA', 'RatingB', 'RatingC', 'RatingD', 'RatingE', 'RatingC', 'OfficerB', 'OfficerC']
DECKS = {'yehoshua': (3, 3.7), 'yoav': (2, 3.5), 'benayahu': (1, 3.3), 'zevach': (1, 3.3)}   # decks behind glass, metres each
def bridge(name, C, w, h, **opt):
    """opt, for Shilo's rooms: decks (count, metres each), dep, seed, gaps (share of desks left out), boss, table, hub, top (paint of the roof edge); mitre (left, right): one pane wide, its ends cut to meet
    the next room of a ring, each value the tangent of the cut; flat: what is drawn on screens is one flat face, a sixth of the triangles"""
    n, dh = opt.get('decks') or DECKS[name]; gh = n * dh; sd = opt.get('seed', 0); R = np.random.default_rng(41 + sd); R2 = np.random.default_rng(42 + sd); out = []; x0, y0, z0 = C; red = name == 'zevach'; dep = opt.get('dep', 4.2 + 1.3 * n); lean = 0.16; mt = opt.get('mitre'); boss = opt.get('boss', 'Captain')
    P = lambda x, y, o: (x0 + x, y0 + y, z0 - o)   # across, up, out from the tower
    add = lambda k, c: out.append((k, hexa(c)))
    def box(k, xa, xb, ya, yb, oa, ob): add(k, [P(xa, ya, oa), P(xb, ya, oa), P(xb, ya, ob), P(xa, ya, ob), P(xa, yb, oa), P(xb, yb, oa), P(xb, yb, ob), P(xa, yb, ob)])
    def face(side, k, xa, xb, ya, yb, oa, ob):   # the one face of a box that anyone sees: 'out' toward the glass, 'in' toward the back wall, 'up'
        if not opt.get('flat'): return box(k, xa, xb, ya, yb, oa, ob)
        q = np.array([P(xa, ya, ob), P(xb, ya, ob), P(xb, yb, ob), P(xa, yb, ob)] if side == 'out' else [P(xb, ya, oa), P(xa, ya, oa), P(xa, yb, oa), P(xb, yb, oa)] if side == 'in' else [P(xa, yb, oa), P(xb, yb, oa), P(xb, yb, ob), P(xa, yb, ob)]); want = np.array(dict(out=(0, 0, -1), up=(0, 1, 0)).get(side, (0, 0, 1)), float); q = q if np.cross(q[1] - q[0], q[2] - q[0]) @ want > 0 else q[::-1]; out.append((k, q[[0, 1, 2, 0, 2, 3]].reshape(2, 3, 3)))
    lo, hi = -gh / 2, gh / 2; W = w / 2; plan = np.array([(-W, 0.0), (-W + dep * 0.75, dep), (W - dep * 0.75, dep), (W, 0.0)]) if not mt else np.array([(-W + dep * mt[0], 0.0), (-W, dep), (W, dep), (W - dep * mt[1], 0.0)]); cutm = max(mt) if mt else 0; Wb = W - dep * cutm   # half the width of the back wall
    def ring(y, grow=0.0):   # the outline of the gallery at a height; the glass leans out toward the top
        g = lean * (y - lo) + grow
        if mt: return [(x + ((-g * mt[0] if x < 0 else g * mt[1]) if o > 0 else 0), o + (g if o > 0 else 0)) for x, o in plan]
        return [(x + np.sign(x) * g * (1.0 if o < 1 else 0.55), o + (g if o > 0 else 0)) for x, o in plan]
    def slab(k, ya, yb, grow):   # a deck, sill or roof with the gallery's outline
        a, b = ring(ya, grow), ring(yb, grow)
        for q in ((0, 1), (1, 2), (2, 3)):
            (xa, oa), (xb, ob) = a[q[0]], a[q[1]]; (xc, oc), (xd, od) = b[q[0]], b[q[1]]; add(k, [P(xa, ya, -0.6), P(xb, ya, -0.6), P(xb, ya, max(ob, 0.02)), P(xa, ya, max(oa, 0.02)), P(xc, yb, -0.6), P(xd, yb, -0.6), P(xd, yb, max(od, 0.02)), P(xc, yb, max(oc, 0.02))])
    hull, dark = ('fpOrev', 'fpOrevD') if red else ('hullA', 'dark')
    slab(dark, lo - 0.9, lo, 0.35); slab(hull, lo - 1.7, lo - 0.9, -0.5); slab(dark, hi, hi + 0.5, 0.75); slab(opt.get('top', hull), hi + 0.5, hi + 1.2, 0.1)   # sill, belly, visor and roof
    for d in range(1, n): slab('mech', lo + d * dh - 0.28, lo + d * dh, -0.12)
    # panes and frames
    A, B = ring(lo), ring(hi)
    for q in ((1,) if mt else range(3)):
        a0, a1, b0, b1 = [np.array(v) for v in (A[q], A[q + 1], B[q], B[q + 1])]; L = np.linalg.norm(a1 - a0); m = max(2, round(L / 2.3)); t = (a1 - a0) / L; nr = np.array([-t[1], t[0]]); nr = nr if nr[1] > 0 or (nr[1] == 0) else -nr
        pt = lambda f, y: (a0 + (a1 - a0) * f) * (1 - (y - lo) / gh) + (b0 + (b1 - b0) * f) * ((y - lo) / gh)
        def bar(f0, f1, ya, yb, k, i, o):
            c = []
            for y in (ya, yb):
                p, r = pt(f0, y), pt(f1, y); c += [P(*(p - nr * i)[[0]], y, (p - nr * i)[1]), P((r - nr * i)[0], y, (r - nr * i)[1]), P((r + nr * o)[0], y, (r + nr * o)[1]), P((p + nr * o)[0], y, (p + nr * o)[1])]
            add(k, c)
        for i in range(m + 1): e = (0.16 if i in (0, m) else 0.07) / L; bar(min(max(i / m, e), 1 - e) - e, min(max(i / m, e), 1 - e) + e, lo, hi, dark, 0.12, 0.16)
        for d in range(n):
            ya = lo + d * dh; bar(0, 1, ya, ya + 0.75, dark, 0.1, 0.12); bar(0, 1, ya + dh - 0.42, ya + dh - 0.28 if d < n - 1 else hi, dark, 0.1, 0.12); bar(0, 1, ya + 0.75, ya + dh - 0.42, 'glass', 0.0, 0.03)
    # inside
    box('hangar', -Wb, Wb, lo, hi, -0.1, 0.05); glow = {False: ('emi_0.12_0.5_0.95', 'emi_0.9_0.5_0.14', 'emi_0.12_0.7_0.4'), True: ('emi_1_0.22_0.08', 'emi_0.9_0.45_0.1', 'emi_0.7_0.1_0.05')}[red]; lamps = []; people = []; last = []
    dim = {False: 'emi_0.02_0.06_0.11', True: 'emi_0.12_0.03_0.02'}[red]
    def screen(x, y, w_, h_, o):   # a wall display: dark ground with a plot, a bar chart, a list or a map of contacts drawn on it
        box('dark', x - 0.05, x + w_ + 0.05, y - 0.05, y + h_ + 0.05, o, o + 0.05); face('out', dim, x, x + w_, y, y + h_, o + 0.05, o + 0.056); c = glow[R.choice(3, p=[0.62, 0.24, 0.14])]; c2 = glow[int(R.integers(3))]; k = R.integers(4); B = lambda col, a, b, e, f: face('out', col, x + a * w_, x + b * w_, y + e * h_, y + f * h_, o + 0.056, o + 0.062)
        B(c, 0.04, 0.45, 0.90, 0.94)
        if k == 0: [B(c, 0.06 + 0.9 * i / 14, 0.06 + 0.9 * (i + 0.62) / 14, 0.08, 0.08 + 0.7 * R.random() ** 1.3) for i in range(14)]
        elif k == 1:
            v = 0.45
            for i in range(26): u = min(0.8, max(0.1, v + R.normal(0, 0.09))); B(c, 0.05 + 0.9 * i / 26, 0.05 + 0.9 * (i + 1) / 26, min(u, v), max(u, v) + 0.018); v = u
            [B(dim if False else 'emi_0.05_0.14_0.24' if not red else 'emi_0.25_0.07_0.04', 0.05, 0.95, q, q + 0.006) for q in (0.2, 0.4, 0.6, 0.8)]
        elif k == 2: [(B(c if R.random() < 0.8 else c2, 0.05, 0.05 + 0.3 * R.uniform(0.4, 1), 0.82 - i * 0.085, 0.85 - i * 0.085), B(c, 0.45, 0.45 + 0.5 * R.random(), 0.82 - i * 0.085, 0.85 - i * 0.085)) for i in range(9)]
        else:
            for a in range(3):   # range rings
                q = [(0.5 + (0.13 + 0.12 * a) * math.cos(t) * min(1, h_ / w_), 0.45 + (0.13 + 0.12 * a) * math.sin(t) * min(1, w_ / h_ if w_ < h_ else 1)) for t in np.arange(28) / 28 * 2 * math.pi]; [B(c, u - 0.006, u + 0.006, v - 0.008, v + 0.008) for u, v in q]
            for _ in range(7): u, v = R.uniform(0.15, 0.85), R.uniform(0.12, 0.8); B(c2, u - 0.012, u + 0.012, v - 0.018, v + 0.018)
    if opt.get('flat'):   # the room's own light, painted on: walls, floors and ceilings glow a little, because lamps for 700 m of deck would cost too many frames
        for d in range(n):
            ya, yb = lo + d * dh, lo + (d + 1) * dh; face('out', 'room_wall', -Wb, Wb, ya, yb - 0.28, 0.05, 0.052)
            for y_, k_, up in ((ya + 0.004, 'room_floor', 1), (yb - (0.284 if d < n - 1 else 0.004), 'room_ceil', 0)):
                q = np.array([P(x, y_, min(o, dep - 0.25)) for x, o in plan]); q = q if (np.cross(q[1] - q[0], q[2] - q[0])[1] > 0) == bool(up) else q[::-1]; out.append((k_, q[[0, 1, 2, 0, 2, 3]].reshape(2, 3, 3)))
    if opt.get('flat'): [face('out', 'emi_2_1.75_1.4', -Wb + 0.3, Wb - 0.3, lo + (d + 1) * dh - 0.72, lo + (d + 1) * dh - 0.36, 0.05, 0.075) for d in range(n)]   # a light strip along the back wall, which still shows from kilometres off
    for d in range(n):
        y = lo + d * dh; x = -Wb + 1.0
        while x < Wb - 2.2:   # screens along the back wall
            s = R.uniform(0.9, 2.4)
            if R.random() < opt.get('screens', 0.85): screen(x, y + 1.3, s, R.uniform(0.7, 1.2), 0.05)
            x += s + 0.35
        inner = W - dep * (0.5 * cutm if mt else 0.75); floor = y; top = d == n - 1
        def man(act, x, o, tx, to, who=None, desk=(0.98, 0.42)):   # someone at x, o who faces along tx, to
            e = W - 0.6 - (max(0.0, dep - o) * cutm if mt else max(0.0, o) * 0.75); x = min(e, max(-e, x))   # inside the glass at the slanted ends
            for _ in range(9):
                nm = who or WATCH[int(R.integers(len(WATCH)))]
                if who or nm not in last[-3:]: break
            last.append(nm); people.append((nm, act, (x0 + x, -(z0 - o), y0 + floor), math.atan2(to, tx), len(people), desk))
        def console(x, o, wide=1.35, sit=False, flip=1, col=None):   # a desk with a raked screen on top, and a seat on a post when it is a sitting one
            h = 0.74 if sit else 0.98; box('mech', x - wide / 2, x + wide / 2, y, y + h - 0.06, o - 0.12, o + 0.34); box('dark', x - wide / 2 - 0.03, x + wide / 2 + 0.03, y + h - 0.06, y + h, o - 0.36, o + 0.38); g = col or glow[R.choice(3, p=[0.6, 0.3, 0.1])]; face('up', g, x - wide / 2 + 0.1, x + wide / 2 - 0.1, y + h, y + h + 0.008, o - 0.3, o - 0.02)
            for q in ((-0.33, 0.33) if wide > 1.2 else (0.0,)): box('dark', x + q - 0.29, x + q + 0.29, y + h + 0.05, y + h + 0.43, o + 0.14, o + 0.17); monitor(x + q, y + h + 0.08, o + 0.128); box('dark', x + q - 0.03, x + q + 0.03, y + h, y + h + 0.1, o + 0.15, o + 0.2)
        def monitor(x, y, o):   # a desk screen seen from the seat: dim ground, a heading, then bars, a list or a trace
            face('in', dim, x - 0.26, x + 0.26, y, y + 0.32, o, o + 0.014); c = glow[R2.choice(3, p=[0.6, 0.25, 0.15])]; k = R2.integers(3); B = lambda a, b, e, f: face('in', c, x + 0.26 - b * 0.52, x + 0.26 - a * 0.52, y + e * 0.32, y + f * 0.32, o - 0.003, o)
            B(0.05, 0.5, 0.88, 0.94)
            if k == 0: [B(0.07 + i * 0.11, 0.14 + i * 0.11, 0.08, 0.12 + 0.62 * R2.random()) for i in range(8)]
            elif k == 1: [B(0.05, 0.05 + 0.9 * R2.uniform(0.3, 1), 0.74 - i * 0.12, 0.79 - i * 0.12) for i in range(6)]
            else:
                v = 0.4
                for i in range(12): u = min(0.75, max(0.1, v + R2.normal(0, 0.12))); B(0.05 + 0.075 * i, 0.125 + 0.075 * i, min(u, v), max(u, v) + 0.03); v = u
        def seat(x, o, big=1.0): box('dark', x - 0.05, x + 0.05, y, y + 0.36, o - 0.05, o + 0.05); box('dark', x - 0.24, x + 0.24, y, y + 0.05, o - 0.24, o + 0.24); box('mech', x - 0.25 * big, x + 0.25 * big, y + 0.36, y + 0.42, o - 0.24, o + 0.24); box('mech', x - 0.23 * big, x + 0.23 * big, y + 0.55, y + 1.02 * big, o - 0.32, o - 0.26); box('dark', x - 0.04, x + 0.04, y + 0.36, y + 0.6, o - 0.30, o - 0.25)
        hub = top and opt.get('hub', True); table = n > 1 and d == n - 2 and opt.get('table', True)
        for ro, o in enumerate((dep - 1.6, dep * 0.45) if d == 0 or n == 1 else (dep - 1.6,)):   # stations face forward; about a third of the watch sits
            x = -inner + 1.1
            while x < inner - 1.0:
                if (ro and abs(x) < 2.6 and n == 1) or R.random() < opt.get('gaps', 0.10): x += 1.2; continue
                sit = R.random() < 0.58; console(x, o, sit=sit); q = R.random()
                if sit: seat(x, o - 0.66)
                if q < 0.80: man((['sit', 'sit2', 'sit', 'sitpoint', 'sitback'] if sit else ['desk', 'lean', 'desk', 'point', 'ear'])[int(R.integers(5))], x + R.uniform(-0.06, 0.06), o - 0.66, R.uniform(-0.12, 0.12), 1.0, desk=(0.76, 0.44) if sit else (0.98, 0.42))
                if q < 0.24: man(['point', 'tablet', 'listen'][int(R.integers(3))], x + 0.78, o - 0.95, -0.55, 0.85, who=['OfficerA', 'OfficerB', 'OfficerC', 'Exec'][int(R.integers(4))])   # someone leans in over a shoulder
                x += 1.35 + R.uniform(0.45, 1.2)
        aisle = dep * 0.45 - 1.6 if d == 0 or n == 1 else dep - 3.0   # people on the move, both ways
        for k in range(max(1, int(inner / 6))): g = R.choice([-1, 1]); man(['walk', 'walk2', 'walktablet', 'walk'][int(R.integers(4))], (lambda u: u if not hub or abs(u) > 2.4 else math.copysign(2.4 + abs(u) * 0.4, u))(R.uniform(-inner, inner) * 0.95), max(0.7, aisle + 0.32 * g), g, R.uniform(-0.1, 0.1))
        if hub:   # the captain's place: a low dais with a chair, the captain standing, the executive officer beside
            box('trim', -1.5, 1.5, y, y + 0.10, dep * 0.30 - 0.9, dep * 0.30 + 1.0); y += 0.10; floor += 0.10; seat(-0.75, dep * 0.30 - 0.3, 1.25); man('behind', 0.15, dep * 0.30 + 0.45, 0.1, 1.0, who=boss); man('talk', 1.05, dep * 0.30 + 0.1, -0.8, 0.5, who='Exec' if boss == 'Captain' else 'OfficerC'); y -= 0.10; floor -= 0.10; man('tablet', -2.0, dep * 0.30 + 0.5, 0.9, -0.25, who='OfficerA')
        if table:   # the plot: a lit table with officers round it
            c = dep * 0.36; box('mech', -1.3, 1.3, y, y + 0.86, c - 0.65, c + 0.65); box('dark', -1.45, 1.45, y + 0.86, y + 0.94, c - 0.8, c + 0.8); box(dim, -1.3, 1.3, y + 0.94, y + 0.95, c - 0.66, c + 0.66)
            for a in range(1, 5): [face('up', glow[0], a * 0.15 * math.cos(t) * 1.8 - 0.012, a * 0.15 * math.cos(t) * 1.8 + 0.012, y + 0.95, y + 0.956, c + a * 0.15 * math.sin(t) - 0.012, c + a * 0.15 * math.sin(t) + 0.012) for t in np.arange(40) / 40 * 2 * math.pi]
            for _ in range(9): u, v = R.uniform(-1.1, 1.1), R.uniform(-0.55, 0.55); face('up', glow[int(R.integers(1, 3))], u - 0.03, u + 0.03, y + 0.95, y + 0.99, c + v - 0.03, c + v + 0.03)
            for a_, x_, o_, tx, to, w_ in (('desk', -0.7, c - 1.15, 0.05, 1, 'OfficerC'), ('point', 0.55, c - 1.2, -0.1, 1, 'OfficerA'), (('listen', 1.25, c + 1.3, -0.7, -1, 'RatingD') if name == 'yoav' else ('listen', 2.05, c + 0.45, -1, 0.1, 'RatingD')), ('tablet', -1.95, c + 0.15, 1, -0.1, 'OfficerB'), ('talk2', 0.3, c + 1.25, -0.1, -1, 'Exec')): man(a_, x_, o_, tx, to, who=w_, desk=(0.95, 0.5))
        for k in range(max(1, int(inner / 9))):   # pairs in talk by the back wall screens
            x = R.uniform(-inner, inner) * 0.9
            if abs(x) < 3: x += 4 * (1 if x >= 0 else -1)
            man('talk', x - 0.45, 0.95, 1, 0.25); man(['listen', 'coffee', 'hips'][int(R.integers(3))], x + 0.5, 1.0, -1, 0.2); 
            if R.random() < 0.6: man('point', x + 2.2, 0.98, 0.1, -1)
        for f in np.arange(-Wb + 2.2, Wb - 2, 4.4): box('emi_2.2_1.2_0.8' if red else 'emi_2_1.75_1.4', f - 0.7, f + 0.7, y + dh - 0.33 if d < n - 1 else hi - 0.06, y + dh - 0.29 if d < n - 1 else hi, dep * 0.35, dep * 0.35 + 0.12)
        lamps.append(((x0, y0 + y + dh - 0.45, z0 - dep * 0.45), 2 * inner, dep * 0.5))
    # the rest of the old picture's frame becomes armour, with cabin windows on the big ships
    a = h / 2
    if a > hi + 1.4: box(hull, -W, W, hi + 1.2, a + 0.2, -0.6, 0.35); box(hull, -W, W, -a - 0.2, lo - 1.7, -0.6, 0.35)
    if a > hi + 2.6:
        for y in [*np.arange(hi + 2.3, a - 0.5, 2.6), *np.arange(-a + 0.9, lo - 2.6, 2.6)]:
            for x in np.arange(-W + 1.4, W - 1.2, 1.9):
                on = R.random() < 0.55; box(dark, x - 0.62, x + 0.62, y - 0.5, y + 0.5, 0.35, 0.42); box('litW%d' % R.integers(3) if on else 'glassOff', x - 0.5, x + 0.5, y - 0.38, y + 0.38, 0.42, 0.44)
    return out, lamps, people
