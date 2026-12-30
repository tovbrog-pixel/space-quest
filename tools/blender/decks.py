"""Deck crews for the hangars: people, carts, stands and a Gidon being serviced.
deck(name) returns [(material key, triangles)], who stands where doing what (as bridge.py), and the fighters to park [(x, floor, z, turn)], all in the ship's own frame (metres, y up, bow -z)."""
import math, numpy as np
from mounts import hexa, beam
def deck(name):
    out, people, ships = [], [], []; R = np.random.default_rng(77)
    if name == 'shilo': F = -189.5; G = -190.0; mil = False; park = [(1312.0, -2.0, 1)]; other = [(1264.0, -2.0), (1456.0, -2.0)]
    elif name == 'yehoshua': F = -22.18; G = -22.68; mil = True; park = [(0.0, -216.0, -1)]; other = []
    else: return out, people, ships
    def at(x, z, yaw):   # a small frame: right, up, ahead, turned by yaw about the vertical (0 faces -z)
        c, s = math.cos(yaw), math.sin(yaw); return lambda a, b, d: (x + a * c - d * s, b, z - a * s - d * c)
    def box(P, k, a0, a1, b0, b1, d0, d1): out.append((k, hexa([P(a0, b0, d0), P(a1, b0, d0), P(a1, b0, d1), P(a0, b0, d1), P(a0, b1, d0), P(a1, b1, d0), P(a1, b1, d1), P(a0, b1, d1)])))
    body, trim, metal = ('col_0.095_0.105_0.065', 'dark', 'steel') if mil else ('col_0.42_0.25_0.03', 'dark', 'steel')
    def cart(x, z, yaw, kind, y):   # a low tug with a cab, wheels and its load
        P = at(x, z, yaw); box(P, body, -1.2, 1.2, y + 0.38, y + 1.05, -1.8, 1.8); box(P, 'dark', -1.0, 1.0, y + 1.05, y + 1.95, 0.55, 1.55); box(P, 'glass', -0.88, 0.88, y + 1.35, y + 1.85, 1.55, 1.58); box(P, 'col_0.6_0.42_0.02', -1.22, 1.22, y + 0.42, y + 0.62, -1.86, -1.8); box(P, 'col_0.6_0.42_0.02', -1.22, 1.22, y + 0.42, y + 0.62, 1.8, 1.86); box(P, 'emi_9_3.5_0.4' if not mil else 'emi_9_0.8_0.4', -0.12, 0.12, y + 1.95, y + 2.08, 0.9, 1.14)
        for a in (-1, 1):
            for d in (-1.15, 1.15):
                for t in range(3): q = t * math.pi / 6; r = 0.37; out.append(('black', hexa([P(a * 1.22 + b * 0.14, y + 0.38 + r * (math.sin(q) * i + math.cos(q) * j) * 0.72, d + r * (math.cos(q) * i - math.sin(q) * j) * 0.72) for j in (-1, 1) for b, i in ((-1, -1), (1, -1), (1, 1), (-1, 1))])))
        if kind == 'msl':
            box(P, 'dark', -0.9, 0.9, y + 1.05, y + 1.2, -1.75, 0.45)
            for a in (-0.55, 0.0, 0.55): out.append(('ord', beam(P(a, y + 1.36, -2.1), P(a, y + 1.36, 0.4), 0.2))); out.append(('red', beam(P(a, y + 1.36, 0.4), P(a, y + 1.36, 0.62), 0.12)))
        elif kind == 'fuel':
            for t in range(4): q = t * math.pi / 8; u, v = math.cos(q) * 0.62, math.sin(q) * 0.62; w = 0.25; out.append(('rust' if not mil else body, hexa([P(sx * u - sy * v * 0.41, y + 1.7 + sx * v + sy * u * 0.41, d) for d in (-1.7, 0.4) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))])))
        else: box(P, 'dark', -0.95, 0.95, y + 1.05, y + 1.75, -1.6, 0.3); [box(P, 'steel', -0.9, 0.9, y + 1.18 + i * 0.2, y + 1.2 + i * 0.2, -1.63, -1.6) for i in range(3)]
        return P
    def steps(x, z, yaw, y, h=2.0):   # a rolling maintenance stand with a platform and rails
        P = at(x, z, yaw); box(P, 'col_0.42_0.25_0.03', -0.55, 0.55, y + h, y + h + 0.06, -0.6, 0.6); n = 7
        for a in (-0.52, 0.52):
            for d in (-0.57, 0.57): out.append((metal, beam(P(a, y + 0.05, d), P(a, y + h + (1.0 if d < 0 or True else 0), d), 0.05)))
            out.append((metal, beam(P(a, y + h + 1.0, -0.57), P(a, y + h + 1.0, 0.57), 0.045))); out.append((metal, beam(P(a, y + h + 0.52, -0.57), P(a, y + h + 0.52, 0.57), 0.035))); out.append((metal, beam(P(a, y + 0.05, -0.62 - 0.28 * n), P(a, y + h, -0.6), 0.06)))
        for i in range(n): f = (i + 0.5) / n; box(P, 'col_0.42_0.25_0.03', -0.5, 0.5, y + f * h - 0.02, y + f * h + 0.02, -0.62 - 0.28 * n * (1 - f) - 0.12, -0.62 - 0.28 * n * (1 - f) + 0.12)
        return P
    def crates(x, z, y, n):
        for i in range(n): s = R.uniform(0.6, 1.2); P = at(x + R.uniform(-2.2, 2.2), z + R.uniform(-1.2, 1.2), R.uniform(-0.3, 0.3)); box(P, ['col_0.42_0.25_0.03', 'dark', 'rust', 'steel'][int(R.integers(4))], -s / 2, s / 2, y, y + s * 0.8, -s * 0.4, s * 0.4)
    def man(act, x, z, tx, tz, y=G, who=None, desk=(0.98, 0.42)): people.append((who or ['DeckA', 'DeckB'][int(R.random() < 0.5)], act, (x, -z, y), math.atan2(-(tz - z), tx - x), 40 + len(people), desk))
    for x, z, s in park:   # the ship being turned round; s = 1 when her nose points to +z
        ships.append((x, F, z, math.pi if s > 0 else 0.0)); q = lambda a, d: (x - a * s, z + d * s)   # a: to her right hand, d: ahead
        cart(*q(-7.6, 0.5), (0 if s < 0 else math.pi) + 0.35, 'msl', F); cart(*q(8.2, -3.5), (0 if s < 0 else math.pi) - 0.5, 'fuel', F); hx, hz = q(6.4, -4.2); ex, ez = q(1.6, -3.0); [out.append(('black', beam((hx + (ex - hx) * a / 8, F + 0.12 + 1.3 * abs(a / 4 - 1) ** 2 * (1 if a > 4 else 0.7), hz + (ez - hz) * a / 8), (hx + (ex - hx) * (a + 1) / 8, F + 0.12 + 1.3 * abs((a + 1) / 4 - 1) ** 2 * (1 if a + 1 > 4 else 0.7), hz + (ez - hz) * (a + 1) / 8), 0.13, None, 0.02))) for a in range(8)]
        P = steps(*q(-2.9, 3.0), (0 if s < 0 else math.pi) - math.pi / 2, F, 1.6); px, _, pz = P(0, 0, 0.1); man('desk', px, pz, *q(0, 3.0), y=F + 1.67, desk=(0.95, 0.5))
        c = lambda act, a, d, ta, td, who=None, y=F: man(act, *q(a, d), *q(ta, td), y=y, who=who)
        c('point', -4.6, -2.2, -1.5, -0.8); c('lean', -5.6, 1.6, -7.6, 0.6); c('tablet', 4.4, 2.6, 0, 1, 'OfficerC'); c('listen', 5.2, 3.7, 4.4, 2.6); c('hips', 5.9, -2.0, 1.6, -3.0); c('stand', 2.9, -3.2, 1.0, -3.0); c('talk', 3.2, 9.8, 1.6, 10.6, 'RatingE'); c('coffee', 1.5, 10.7, 3.2, 9.8); c('walk', -9.0, 9.5, -2, 12); c('walktablet', 10.5, 6.5, 6, 14, 'RatingB'); c('point', 0.6, 12.6, 0, 0)
    for x, z in other:   # the alert pair: a stand, a cart and two or three hands each
        F = -189.18 if x > 1400 else -189.5   # the bow-side pad carries a lift plate 32 cm thick
        ships.append((x, F, z, math.pi)); e = 1 if x < 1360 else -1; cart(x + 7.8 * e, z - 2.0, 0.5 * e, 'fix', F); man('lean', x + 5.8 * e, z - 1.2, x + 7.8 * e, z - 2.0, y=F); man('hips', x - 1.5, z + 11.5, x, z, y=F); man('talk', x + 1.6 * e, z + 12.4, x - 1.5, z + 11.5, y=F, who='OfficerA'); man('point', x + 4.0 * e, z + 3.4, x, z + 2, y=F); P = steps(x + 2.9 * e, z + 3.0, -math.pi / 2 * -e, F, 1.6)
    if name == 'shilo':
        for k in range(16): x = R.uniform(1250, 1470); g = R.choice([-1, 1]); z = 22 + R.uniform(-3, 9); man(['walk', 'walk2', 'walk', 'walktablet', 'run'][int(R.integers(5))], x, z, x + 5 * g, z + R.uniform(-0.6, 0.6), who=[None, None, 'RatingA', 'RatingC'][int(R.integers(4))])
        for x in (1290, 1336, 1384, 1430): crates(x, -34 + R.uniform(-2, 2), G, 6); man('tablet', x + 3.4, -31, x, -34); man(['walk', 'hips', 'lean'][int(R.integers(3))], x - 3.6, -30.5, x, -34)
        cart(1346, 30, -math.pi / 2, 'fuel', G); cart(1398, 16, math.pi / 2 + 0.1, 'msl', G); man('point', 1333, 28, 1346, 30)
    else:
        for k in range(12): x = R.uniform(-46, 46); g = R.choice([-1, 1]); z = R.uniform(-272, -240); man(['walk', 'walk2', 'walktablet'][int(R.integers(3))], x, z, x + 4 * g, z + R.uniform(-2, 2), who=[None, 'RatingA', 'RatingD'][int(R.integers(3))])
        for s in (-1, 1): crates(s * 34, -205, G, 7); man('tablet', s * 30, -207, s * 34, -205); man('hips', s * 31, -203, s * 34, -205); cart(s * 26, -238, s * 1.2, 'fix', G); man('lean', s * 23.6, -237, s * 26, -238)
    return out, people, ships
