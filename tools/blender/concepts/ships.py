"""python3 ships.py <out dir> <concept>   builds one concept ship. Shapes only: no game or Unreal file reads this."""
import sys, math, numpy as np
from ckit import *
from finish import finish
rng = np.random.default_rng(5)
FIG = dict(ax=0, rows=(4.5, 11), widths=(7, 26), k=0.4, seed=31, minA=30, minW=4, dens=0.35, lamps=0, tex=45)
FRG = dict(ax=0, rows=(2.2, 5), widths=(4, 12), k=0.32, seed=240, minA=11, minW=2, dens=0.7, lamps=34, tex=12)
CRU = dict(ax=0, rows=(5, 12), widths=(8, 30), k=0.62, seed=900, minA=45, minW=4, dens=0.6, lamps=70, tex=20)
DARK = (0.069, 0.080, 0.093); TEK = (0.030, 0.125, 0.40); IV = (0.50, 0.49, 0.44); IV2 = (0.27, 0.31, 0.35)
JP = dict(hull=IV, hull2=IV2, trim=TEK, dark=DARK); RP = dict(hull=(0.052, 0.047, 0.045), hull2=(0.17, 0.06, 0.028), trim=(0.3, 0.02, 0.012), dark=(0.028, 0.026, 0.025))
MIX = dict(rAsh=6, rSoot=3, rRust=1.5, rOx=1.2, rSteel=0.7, rYel=0.07, rBlu=0.22, rPale=0.05, rGrn=0.35)
def jliv(bands, boxes, win=(1.4, 3.2, 0.5, 1.6), plate=20, share=0.10): return dict(band=(bands + [[0, -9, 0, 0]] * 3)[:3], box=(boxes + [[1, 0, 1, 0]] * 3)[:3], win=list(win), liv=[plate, share, 1, 0])
RL = dict(band=[[0, -9, 0, 0]] * 3, box=[[1, 0, 1, 0]] * 3, win=[3, 4, .5, 1], liv=[8, 0.2, 1, 0])
def raider(n, scab, size): return dict(n=n, mix=MIX, scab=dict(n=scab, size=size))
H = lambda *p: half(p)

def orev_raven():   # hunched shoulders, hooked beak, wing blades that reach past the nose
    s = Ship('Orev_A_Raven', dict(FIG, seed=31), RL, RP, 10, raider(44, 26, (0.35, 0.9)))
    R = [(-7.5, H((0.07, -0.62), (0.13, -0.72), (0.10, -1.02), (0.03, -1.12))), (-6.6, H((0.12, -0.10), (0.42, -0.34), (0.34, -0.82), (0.10, -0.92))), (-4.6, H((0.26, 0.52), (0.92, 0.10), (0.80, -0.56), (0.26, -0.78))), (-2.4, H((0.5, 1.18), (1.62, 0.52), (1.42, -0.48), (0.5, -0.82))), (0.4, H((0.42, 1.06), (1.40, 0.46), (1.20, -0.44), (0.42, -0.72))), (3.4, H((0.34, 0.72), (0.96, 0.36), (0.88, -0.44), (0.34, -0.66))), (4.6, H((0.5, 0.92), (1.05, 0.44), (1.05, -0.44), (0.5, -0.92)))]
    s.add('hullA', loft(R), True)
    droop = lambda x: -0.10 * (np.abs(x) - 1.2)
    s.add('hullA', slab([(1.0, -2.9), (3.3, -3.7), (5.5, -6.4), (6.6, -8.6), (6.75, -6.0), (6.2, -3.6), (4.2, -0.6), (1.0, 2.6)], -0.16, 0.16, lift=droop), True, True)
    s.add('dark', slab([(2.0, -2.2), (3.5, -2.9), (5.4, -5.2), (6.2, -5.4), (4.0, -1.2), (2.0, 0.6)], 0.12, 0.25, 0.92, droop), False, True)
    for x, z, a in ((3.0, -3.45, 0.55), (4.25, -4.75, 0.6), (5.35, -6.05, 0.65)): s.add('steel', slab([(x - 0.28, z + 0.45), (x + 0.12, z - a), (x + 0.32, z + 0.2)], -0.09, 0.09, lift=droop), False, True)   # teeth along the leading edge
    for x in (0.62,):   # bare guns slung under the shoulders
        for q in (x, -x): s.add('gun', cyl((q, -1.02, -1.2), (q, -1.02, -8.1), 0.13, 14, 0.10)); s.add('dark', cyl((q, -1.02, -7.3), (q, -1.02, -8.2), 0.175, 14)); s.add('mech', cyl((q, -1.0, -3.9), (q, -1.0, -1.1), 0.26, 16)); s.add('rRust', cyl((q, -0.86, -0.9), (q, -0.86, -0.1), 0.42, 18)); s.add('dark', box((q, -0.75, -2.2), (0.2, 0.5, 1.7)))
    for i in range(6): z = -1.7 + i * 0.95; h = 0.75 - 0.07 * i; y = 1.05 - max(0, z) * 0.10; s.add('rOx' if i % 2 else 'steel', prism([(-0.06, y - 0.2), (0.06, y - 0.2), (0.02, y + h), (-0.02, y + h)], z, z + 0.62))
    s.soft('glassOff', loft([(z, [(w * math.cos(t), y + h * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 28, endpoint=False)]) for z, y, w, h in ((-5.35, 0.13, 0.05, 0.02), (-4.9, 0.32, 0.30, 0.22), (-4.2, 0.55, 0.44, 0.42), (-3.4, 0.82, 0.46, 0.46), (-2.7, 1.0, 0.36, 0.36), (-2.3, 1.05, 0.1, 0.1))]))
    for z in (-4.7, -4.05, -3.4, -2.8): f = {-4.7: (0.38, 0.34, 0.27), -4.05: (0.60, 0.46, 0.44), -3.4: (0.82, 0.48, 0.48), -2.8: (0.98, 0.39, 0.39)}[z]; s.add('dark', loft([(z + d, [(f[1] * math.cos(t), f[0] + f[2] * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 28, endpoint=False)]) for d in (-0.05, 0.05)]))
    s.add('hullA', turn(slab([(1.0, 2.2), (2.9, 4.6), (2.9, 5.7), (1.0, 4.6)], -0.07, 0.07), -0.75, 2, (1.0, 0, 0)), True, True); s.add('hullA', turn(slab([(0.8, 1.8), (2.4, 4.2), (2.4, 5.2), (0.8, 4.4)], -0.07, 0.07), 0.85, 2, (0.8, 0, 0)), True, True)
    s.nozzle((0, 0, 4.4), 1.12, 2.6, 'amber'); s.add('dark', cyl((0, 0, 3.6), (0, 0, 4.7), 1.02, 26)); s.lamps += [(A_(0.5, 0.0, -5.6), (16, 0.3, 0.2), 0.05), (A_(-0.5, 0.0, -5.6), (16, 0.3, 0.2), 0.05)]
    for n, x in (('GunS', 0.62), ('GunP', -0.62)): s.point(n + '_muzzle', 'Muzzle', (x, -1.02, -8.22), mount=n, weapon='raider', size=0.13, use=True)
    s.point('Pod_carry', 'Carry', (0, -3.95, 0), size=5.28, use=True)
    return s

def orev_hammer():   # everything that shoots sits in the head; the rest is engine
    s = Ship('Orev_B_Hammer', dict(FIG, seed=48), RL, RP, 10, raider(44, 30, (0.35, 0.95)))
    for sx in (1, -1):
        X = [(0.0, -6.7, -2.0, 0.62), (2.2, -6.2, -1.9, 0.60), (4.2, -5.9, -2.4, 0.52), (5.6, -6.9, -2.9, 0.66), (6.2, -6.4, -3.4, 0.4)]; T = loft([(None, [(sx * x, 0, f), (sx * x, h, f + 1.35), (sx * x, h, b - 0.5), (sx * x, h * 0.4, b), (sx * x, -h * 0.5, b), (sx * x, -h * 0.8, f + 1.2)]) for x, f, b, h in X]); s.add('hullA', T, True)
        s.add('gun', cyl((sx * 5.35, -0.18, -5.6), (sx * 5.35, -0.18, -9.4), 0.17, 14, 0.13)); s.add('dark', cyl((sx * 5.35, -0.18, -8.6), (sx * 5.35, -0.18, -9.5), 0.23, 14)); s.add('mech', cyl((sx * 5.35, -0.18, -6.6), (sx * 5.35, -0.18, -4.0), 0.34, 16)); s.add('rRust', cyl((sx * 5.35, -0.55, -3.9), (sx * 5.35, 0.75, -3.9), 0.42, 18))
        s.add('steel', beam((sx * 4.6, 0, -2.8), (sx * 1.7, 0, 2.3), 0.2, 0.26, 0.1)); s.add('steel', beam((sx * 2.6, 0, -2.2), (sx * 1.6, 0, 1.0), 0.16, 0.22, 0.1)); s.add('steel', beam((sx * 3.7, 0, -1.3), (sx * 1.0, 0, -0.9), 0.14, 0.18, 0.1))
        s.add('hullA', loft([(1.2, H((0.2, 0.8), (0.75, 0.42), (0.75, -0.42), (0.2, -0.8))), (4.4, H((0.32, 0.98), (0.92, 0.5), (0.92, -0.5), (0.32, -0.98)))]) + [sx * 1.25, 0, 0], True)
        for z in (-5.3, -4.5, -3.7): s.add('steel', prism([(sx * 2.9, 0.5), (sx * 3.05, 0.5), (sx * 3.35, 1.15), (sx * 3.25, 1.15)], z, z + 0.45))
    s.add('hullA', loft([(-3.4, H((0.3, 0.8), (0.85, 0.4), (0.8, -0.5), (0.3, -0.7))), (0, H((0.3, 0.85), (0.8, 0.4), (0.7, -0.45), (0.3, -0.7))), (4.2, H((0.2, 0.5), (0.4, 0.3), (0.4, -0.3), (0.2, -0.5)))]), True)
    s.add('hullA', loft([(-5.9, H((0.3, 0.42), (0.62, 0.34), (0.7, 0.2))), (-4.6, H((0.42, 1.08), (0.85, 0.75), (1.0, 0.3))), (-2.2, H((0.4, 1.1), (0.85, 0.7), (1.0, 0.3)))]), True)
    s.add('dark', loft([(-5.72, H((0.32, 0.56), (0.6, 0.48), (0.64, 0.42))), (-4.78, H((0.46, 1.04), (0.86, 0.76), (0.92, 0.62)))]) * [1, 1, 1] + [0, 0.05, -0.02]); s.soft('red', box((0, 0.74, -5.44), (0.9, 0.05, 0.1)))
    s.nozzle((1.25, 0, 4.2), 0.92, 2.3, 'amber', True); s.lamps += [(A_(1.5, 0.3, -6.0), (16, 0.3, 0.2), 0.05), (A_(-1.5, 0.3, -6.0), (16, 0.3, 0.2), 0.05)]
    return s

def orev_claw():   # the pod cutter: cockpit on one side, a cutting claw on the other
    s = Ship('Orev_C_Claw', dict(FIG, seed=59), RL, RP, 10, raider(40, 26, (0.35, 0.95)))
    R = [(-6.4, H((0.1, 0.12), (0.4, -0.06), (0.34, -0.42), (0.1, -0.5))), (-4.4, H((0.26, 0.66), (0.86, 0.2), (0.76, -0.5), (0.26, -0.72))), (-1.5, H((0.45, 1.1), (1.35, 0.5), (1.2, -0.6), (0.45, -0.95))), (2.0, H((0.5, 1.15), (1.35, 0.55), (1.3, -0.6), (0.5, -1.1))), (4.4, H((0.55, 1.05), (1.15, 0.5), (1.15, -0.5), (0.55, -1.05)))]
    s.add('hullA', loft(R) + [1.7, 0, 0], True); s.soft('glassOff', loft([(z, [(1.7 + w * math.cos(t), y + h * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 28, endpoint=False)]) for z, y, w, h in ((-5.0, 0.35, 0.06, 0.03), (-4.4, 0.5, 0.36, 0.34), (-3.4, 0.76, 0.46, 0.46), (-2.4, 0.92, 0.42, 0.4), (-1.7, 1.0, 0.1, 0.1))]))
    for z, y, w, h in ((-4.2, 0.55, 0.40, 0.39), (-3.3, 0.78, 0.48, 0.48), (-2.5, 0.9, 0.44, 0.42)): s.add('dark', loft([(z + d, [(1.7 + w * math.cos(t), y + h * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 28, endpoint=False)]) for d in (-0.05, 0.05)]))
    s.nozzle((1.7, 0, 4.2), 1.2, 2.7, 'amber')
    s.add('hullA', loft([(-2.0, H((0.3, 0.6), (0.8, 0.3), (0.8, -0.4), (0.3, -0.6))), (3.0, H((0.3, 0.7), (0.75, 0.35), (0.75, -0.35), (0.3, -0.7)))]) + [-1.35, 0, 0], True); s.nozzle((-1.35, 0, 2.9), 0.66, 1.7, 'amber'); s.add('dark', box((0.1, 0, 0.4), (2.0, 0.8, 3.0)))
    s.add('hullA', loft([(None, [(-1.6, 0.45, -1.7), (-1.6, 0.45, 0.6), (-1.6, -0.45, 0.6), (-1.6, -0.45, -1.7)]), (None, [(-4.4, 0.38, -2.6), (-4.7, 0.38, -0.9), (-4.7, -0.38, -0.9), (-4.4, -0.38, -2.6)])]), True)   # upper arm
    s.add('mech', cyl((-4.7, -0.62, -1.9), (-4.7, 0.62, -1.9), 0.85, 26)); s.add('steel', cyl((-4.7, -0.7, -1.9), (-4.7, 0.7, -1.9), 0.4, 20))
    s.add('hullA', loft([(-2.2, H((0.35, 0.5), (0.72, 0.25), (0.72, -0.25), (0.35, -0.5))), (-5.4, H((0.4, 0.62), (0.85, 0.3), (0.85, -0.3), (0.4, -0.62)))]) + [-4.7, 0, 0], True); s.add('mech', cyl((-4.7, 0, -5.2), (-4.7, 0, -5.8), 0.72, 22))
    for a in (90, 210, 330):   # three tines, each hooked in toward the middle
        c_, s_ = math.cos(math.radians(a)), math.sin(math.radians(a)); p = [(0.55, -5.6, 0.34), (1.35, -6.7, 0.32), (1.45, -8.0, 0.24), (0.95, -9.2, 0.15), (0.32, -9.8, 0.05)]
        for (r0, z0, w0), (r1, z1, w1) in zip(p[:-1], p[1:]): s.add('steel' if w0 < 0.3 else 'rRust', hexa([A_(-4.7 + c_ * (r + q * w) - s_ * e * w * 0.7, s_ * (r + q * w) + c_ * e * w * 0.7, z) for r, z, w in ((r0, z0 + 0.03, w0), (r1, z1 - 0.03, w1)) for q, e in ((-1, -1), (1, -1), (1, 1), (-1, 1))]))
    s.soft('emi_3_1_6', cyl((-4.7, 0, -5.8), (-4.7, 0, -6.05), 0.22, 14))   # cutting torch
    for a, b in (((-3.0, 0.5, -0.8), (-4.5, 0.55, -4.0)), ((-3.0, -0.5, -0.8), (-4.5, -0.55, -4.0))): s.add('steel', cyl(a, b, 0.09, 10)); s.add('mech', cyl(a, A_(*a) * 0.5 + A_(*b) * 0.5, 0.16, 12))
    s.add('hullA', slab([(2.8, -2.0), (4.7, -4.0), (5.5, -4.2), (5.5, -1.6), (2.8, 2.6)], -0.14, 0.14), True); s.add('gun', cyl((5.2, 0, -2.2), (5.2, 0, -7.9), 0.15, 14, 0.12)); s.add('dark', cyl((5.2, 0, -7.0), (5.2, 0, -8.0), 0.2, 14)); s.add('mech', cyl((5.2, 0, -4.2), (5.2, 0, -1.4), 0.32, 16)); s.add('rRust', cyl((5.2, -0.62, -1.7), (5.2, 0.6, -1.7), 0.4, 18))
    s.add('hullA', turn(slab([(0, 1.2), (1.9, 4.0), (1.9, 5.0), (0, 4.0)], -0.07, 0.07), 1.15, 2) + [1.9, 0.8, 0], True); s.lamps += [(A_(1.7, -0.2, -6.3), (16, 0.3, 0.2), 0.05), (A_(5.5, 0.1, -3.6), (16, 0.3, 0.2), 0.05), (A_(-4.7, 0.6, -4.6), (16, 0.3, 0.2), 0.05)]
    s.point('GunS_muzzle', 'Muzzle', (5.2, 0, -8.02), mount='GunS', weapon='raider', size=0.15, use=True); s.point('Torch', 'Tool', (-4.7, 0, -6.07), size=0.22, use=True); s.point('Claw_tip', 'Tool', (-4.7, 0, -9.8), size=1.45, use=True); s.point('Pod_carry', 'Carry', (1.7, -3.78, 0), size=5.28, use=True)
    return s

def tower(s, z, y, k, key='hullA', tiers=3, glow='litW1', x=0, lean=0.0):
    """stepped command tower with a real glazed bridge at the top"""
    w = 1.0
    for i in range(tiers): h = k * 0.62; a = k * w; s.add(key, loft([(None, [(x + p * a * q, y + i * h + e, z + r * a * 1.35 * q + lean * (i * h + e)) for p, r in ((-1, -0.7), (-0.7, -1), (0.7, -1), (1, -0.7), (1, 1), (-1, 1))]) for q, e in ((1, -0.05 * k), (0.88, h))]), True); w *= 0.8
    top = y + tiers * k * 0.62; bw = k * w * 1.75; zz = z - k * w * 0.9 + lean * tiers * k * 0.62
    s.add(key, box((x, top + 0.24 * k, zz + 0.62 * k * w), (bw, 0.48 * k, k * w * 1.6)), True); s.windows((x, top + 0.26 * k, zz - 0.19 * k * w), bw * 0.94, 0.2 * k, 14, 1, glow, 0.06 * k); return top + 0.48 * k, zz
def mast(s, x, y, z, h, r=0.35, rake=0): s.add('mech', cyl((x, y - 0.2 * h, z - 0.2 * h * rake), (x, y + h, z + rake * h), r, 8, r * 0.35)); [s.add('mech', box((x, y + f * h, z + rake * h * f), (h * g, r * 0.8, r * 0.8))) for f, g in ((0.45, 0.34), (0.62, 0.24), (0.8, 0.15))]

def jaws():   # Zevach A: the ship is a skull with engines
    s = Ship('Zevach_A_Jackal', dict(FRG, seed=707, lamps=18), dict(RL, liv=[7, 0.2, 1, 0]), RP, 1, raider(60, 80, (4, 11)))
    for up in (1, -1):   # upper and lower jaw, open toward the bow
        L = [(-104, 6, 8, 13.0), (-84, 17, 7.5, 19.0), (-60, 28, 6.0, 26.0), (-36, 35, 3.0, 31.0), (-12, 30, 0.0, 28.0)] if up > 0 else [(-88, 5, 9.5, 14.0), (-70, 15, 8.5, 20.0), (-52, 24, 6.0, 25.0), (-34, 30, 3.0, 28.0), (-12, 27, 0.0, 25.0)]
        s.add('hullA', loft([(z, half([(w * 0.42, up * b), (w, up * (a + (b - a) * 0.35)), (w * 0.96, up * a), (w * 0.3, up * a)])) for z, w, a, b in L]), True)
        for i in range(7):   # ram teeth
            f = i / 6; z = (-99 if up > 0 else -83) + f * 44; w = 6 + f * 18 if up > 0 else 5 + f * 17; y0 = (8.0 - f * 1.6) if up > 0 else (9.6 - f * 2.4)
            for sx in (1, -1): s.add('steel', hexa([(sx * (w - 2.4), up * (y0 + 1.5), z - 1.9), (sx * (w - 0.2), up * (y0 + 1.5), z - 1.9), (sx * (w - 0.2), up * (y0 + 1.5), z + 1.9), (sx * (w - 2.4), up * (y0 + 1.5), z + 1.9)] + [(sx * (w - 1.4 + d), up * (y0 - 4.6), z - 1 + e) for d, e in ((-.2, -.2), (.2, -.2), (.2, .2), (-.2, .2))]))
    s.add('dark', loft([(-46, H((10, 7), (18, 3), (18, -3), (10, -7))), (-14, H((14, 10), (26, 4), (26, -4), (14, -10)))])); s.add('gun', cyl((0, 0, -44), (0, 0, -112), 3.4, 24, 2.7)); s.add('dark', cyl((0, 0, -100), (0, 0, -114), 4.2, 24)); s.add('mech', cyl((0, 0, -66), (0, 0, -40), 5.4, 24)); [s.add('steel', cyl((0, 0, z), (0, 0, z - 2), 6.0, 24)) for z in (-48, -54, -60)]
    s.add('hullA', loft([(-14, H((12, 26), (28, 12), (26, -12), (10, -24))), (4, H((8, 19), (18, 9), (17, -9), (7, -18))), (34, H((7, 16), (15, 8), (14, -8), (6, -15)))]), True)
    for z in (5, 11, 17, 23, 28.8): s.add('steel', loft([(z + d, H((9 - 0.1 * z, 24 - 0.12 * z), (22 - 0.1 * z, 12), (21 - 0.1 * z, -12), (8, -22 + 0.1 * z))) for d in (0, 1.6)]))   # bare ribs round the neck
    s.add('hullA', loft([(32, H((10, 20), (22, 11), (22, -11), (10, -19))), (50, H((14, 26), (30, 13), (30, -13), (14, -25))), (84, H((13, 24), (27, 12), (27, -12), (13, -23)))]), True)
    s.nozzle((15.5, -1, 83), 11, 17, 'amber', True); s.nozzle((0, 13, 83), 6.5, 11, 'amber'); s.nozzle((0, -14, 83), 6.5, 11, 'amber')
    top, zz = tower(s, -16, 25, 11, tiers=2, glow='litW0', x=5, lean=-0.25); mast(s, 9, top, zz + 6, 34, 0.5, -0.45); mast(s, -4, 26, -4, 26, 0.45, -0.5)
    s.turret((0, 26.5, -46), 9, 1, 2, 3.4); s.turret((22, 20, -34), 5, 1, 2, 3, -0.25); s.turret((-22, 20, -34), 5, 1, 2, 3, 0.25); s.turret((0, -26, -44), 7.5, -1, 2, 3.2); s.turret((17, 22, 58), 5.5, 1, 2, 3, math.pi, use=False); s.turret((-17, 22, 58), 5.5, 1, 2, 3, math.pi, use=False); s.point('Spinal_muzzle', 'Muzzle', (0, 0, -114.1), mount='Spinal', weapon='fixed', size=3.4, use=False)
    for sx in (1, -1):   # cheek blades swept toward the bow
        s.add('hullA', slab([(sx * 26, -40), (sx * 26, -8), (sx * 44, -26), (sx * 53, -76), (sx * 46, -52), (sx * 38, -38)], -2, 2, lift=lambda x: -0.12 * (np.abs(x) - 26)), True); s.add('gun', cyl((sx * 40, -4.5, -26), (sx * 40, -4.5, -66), 1.1, 12, 0.9)); s.add('mech', cyl((sx * 40, -4.5, -40), (sx * 40, -4.5, -22), 2.3, 14))
        s.lamps.append((A_(sx * 9, 18, -78), (16, 0.5, 0.25), 0.7)); s.point('Cheek%s_muzzle' % ('S' if sx > 0 else 'P'), 'Muzzle', (sx * 40, -4.5, -66.1), mount='Cheek' + ('S' if sx > 0 else 'P'), weapon='fixed', size=1.1, use=False)
    return s

def ram():   # Zevach B: a stolen hauler behind a ram plate, armoured with other ships
    s = Ship('Zevach_B_Ram', dict(FRG, seed=717, lamps=18), dict(RL, liv=[7, 0.2, 1, 0]), RP, 1, raider(70, 90, (4, 11)))
    for sx in (1, -1): s.add('hullA', loft([(None, [(0, 30, -98), (0, 26, -80), (0, -30, -88), (0, -34, -106)]), (None, [(sx * 26, 27, -84), (sx * 26, 23, -68), (sx * 26, -26, -74), (sx * 26, -30, -92)]), (None, [(sx * 46, 17, -58), (sx * 43, 15, -46), (sx * 43, -16, -50), (sx * 46, -20, -66)])]), True)
    for y in (-22, -9, 5, 18): s.add('steel', beam((0, y, -107 + (y + 34) * 0.17), (0, y + 3, -100 + (y + 34) * 0.14), 7, 5, 4))
    for sx in (1, -1): [s.add('steel', beam((sx * x, y, -78 + 0.6 * x), (sx * x * 0.45, y * 0.6, -36), 3, 3, 3)) for x in (14, 34) for y in (-12, 12)]
    s.add('dark', box((0, 0, 5), (15, 15, 150)), True)
    sizes = [(-42, 25), (-14, 27), (15, 27), (43, 24)]
    for i, (z, L) in enumerate(sizes):   # cargo boxes used as armour, no two rows alike
        for j, (x, y) in enumerate([(15.5, 8.5), (-15.5, 8.5), (15.5, -8.5), (-15.5, -8.5), (0, 15.5), (0, -15.5)]):
            if (i, j) in ((3, 0), (2, 3), (0, 5)): continue
            d = rng.uniform(-1.2, 1.2, 3); q = rng.uniform(14.5, 16.5, 2); s.add('hullA', box((x + d[0], y + d[1], z + d[2]), (q[0], q[1], L)), True)
            for e in (-0.33, 0.33): s.add('dark', box((x + d[0], y + d[1], z + d[2] + e * L), (q[0] + 0.9, q[1] + 0.9, 1.1)))
    s.add('hullA', loft([(56, H((12, 20), (25, 12), (25, -14), (12, -22))), (88, H((13, 22), (28, 13), (28, -14), (13, -24)))]), True)
    s.nozzle((15, 6, 87), 10.5, 16, 'amber'); s.nozzle((14, -14, 87), 7, 12, 'amber'); s.nozzle((-14, -1, 87), 12.5, 19, 'amber')
    top, zz = tower(s, 26, 22, 12, tiers=2, glow='litW0', x=14, lean=-0.1); mast(s, 18, top, zz + 8, 38, 0.5, -0.15)
    s.add('dark', beam((-20, 0, -8), (-50, 0, -14), 8, 7, 2)); s.add('hullA', loft([(-44, H((4, 9), (9, 5), (9, -5), (4, -9))), (18, H((4, 9), (9, 5), (9, -5), (4, -9)))]) + [-52, 0, 0], True); s.add('gun', cyl((-52, 0, -42), (-52, 0, -122), 3.0, 22, 2.4)); s.add('dark', cyl((-52, 0, -110), (-52, 0, -124), 3.8, 22)); s.add('mech', cyl((-52, 0, -70), (-52, 0, -40), 4.6, 22)); s.add('dark', beam((-20, 0, 12), (-50, 0, 8), 6, 6, 2))   # one long gun, cut from a bigger ship
    s.turret((0, 23.6, -34), 7, 1, 2, 3.2); s.turret((-14, 17, 8), 5, 1, 2, 3); s.turret((23, 16.5, -12), 5, 1, 2, 3, -0.2); s.turret((0, -23.6, 14), 7, -1, 2, 3.2); s.lamps += [(A_(20, 10, -88), (16, 0.5, 0.25), 0.7), (A_(-20, 10, -88), (16, 0.5, 0.25), 0.7)]
    return s

def rank(s, n, z, w, y0, h):   # one bar per class step: frigate 1, cruiser 2, battleship 3
    for sx in (1, -1):
        s.add('dark', box((sx * w, y0, z), (h * 0.12, h * 1.5, h * (0.55 * n + 0.5)))); [s.add('jTek', box((sx * (w + h * 0.07), y0, z + (i - (n - 1) / 2) * h * 0.52), (h * 0.06, h * 1.15, h * 0.26))) for i in range(n)]

def spear():   # Benayahu A
    s = Ship('Benayahu_A_Spear', dict(FRG), jliv([[-44, 2.4, 0.0, 1], [66, 2.4, 0.0, 1]], [[-9, 2, -30, 60]]), JP)
    s.add('hullA', loft([(-124, H((1, 1.5), (3, 0.5), (3, -1.5), (1, -3))), (-46, H((13, 17), (37, 5), (37, -4), (13, -16))), (-34, H((12, 18), (27, 7), (27, -7), (12, -17)))]), True)
    s.add('hullA', loft([(-36, H((9, 19), (16, 12), (16, -12), (9, -18))), (62, H((9, 19), (16, 12), (16, -12), (9, -18)))]), True)
    s.add('hullA', loft([(56, H((9, 18), (17, 11), (17, -11), (9, -17))), (72, H((13, 23), (26, 14), (26, -14), (13, -22))), (106, H((12, 21), (24, 13), (24, -13), (12, -20)))]), True); s.add('dark', loft([(104, H((11, 19), (22, 11), (22, -11), (11, -18))), (112, H((10, 17), (20, 10), (20, -10), (10, -16)))]))
    s.nozzle((12.5, 0, 110), 8.6, 14, 'blue', True); s.nozzle((0, 9, 110), 6, 11, 'blue'); s.nozzle((0, -9, 110), 6, 11, 'blue')
    top, zz = tower(s, 52, 18.5, 9.5, tiers=3, lean=0.25); mast(s, 0, top, zz + 8, 26, 0.4, 0.2)
    s.turret((0, 15.8, -56), 7.5, 1, 3, 3.4); s.add('dark', cyl((0, 17, -20), (0, 24, -20), 4.6, 28)); s.turret((0, 24, -20), 6, 1, 2, 3.2); s.turret((0, -16.6, -50), 6, -1, 2, 3.2); s.turret((0, 23, 84), 6, 1, 2, 3, math.pi, use=False)
    for sx in (1, -1): s.turret((sx * 24, 11.8, -44), 3.6, 1, 2, 3); s.add('hullA', slab([(sx * 24, 74), (sx * 24, 104), (sx * 44, 116), (sx * 44, 104)], -1.4, 1.4), True)
    s.cells((0, 19.0, 0), 4, 5, 3); rank(s, 1, 84, 25.1, 0, 9)
    for sx in (1, -1): s.pd(sx * 19, 76, 1.5); s.pd(sx * 19, 98, 1.5); s.pd(sx * 10, 20, 1.5, -1)
    for sx in (1, -1): s.add('hullA', loft([(z, [(sx * x, y) for x, y in ((12.6, 10), (15.5, 10), (15.5, 26 - d), (15.0, 26.4 - d), (13.2, 26.4 - d), (12.6, 26 - d))]) for z, d in ((-12.5, 5), (-8, 0), (33, 0), (37.5, 5))]), True)   # mooring rails: the jaws of Shilo's clamp close on them, 16 m either side of the keel line
    s.keep = [(x, y, z) for x in np.arange(-17, 18, 2) for y in (18, 22, 26) for z in np.arange(-15, 41, 2)]
    s.point('Mooring', 'Dock', (0, 26.4, 12), (0, 1, 0), size=31.6, use=True); navs(s, 30, 5.5, 1.44)
    for sx in (1, -1): s.label('ב נ י ה ו'.replace(' ', '')[::-1] + '  12', (sx * 16, 7.2, 34), (sx, 0, 0), (0, 0, -sx), 6.5, 'letter')
    return s
def shield():   # Benayahu B
    s = Ship('Benayahu_B_Shield', dict(FRG, seed=241), jliv([[-52, 2.6, 0.75, 1], [84, 2.4, 0.0, 1]], [[-6, 6, 20, 78]]), JP)
    s.add('hullA', loft([(-122, H((2, 2), (6, 0), (6, -3), (2, -5))), (-82, H((12, 13), (31, 4), (31, -5), (12, -14))), (-22, H((18, 20), (46, 6), (46, -6), (18, -20))), (84, H((11, 18), (26, 8), (26, -8), (11, -17))), (104, H((11, 18), (24, 9), (24, -9), (11, -17)))]), True); s.add('dark', loft([(102, H((10, 16), (22, 8), (22, -8), (10, -15))), (111, H((9, 14), (20, 7), (20, -7), (9, -13)))]))
    s.add('hullA', loft([(-60, H((7, 16), (15, 12), (15, 8))), (-30, H((9, 27), (17, 23), (17, 14))), (40, H((9, 27), (16, 22), (16, 13))), (66, H((6, 20), (12, 17), (12, 12)))]), True)
    s.nozzle((12, 0, 109), 8.8, 14, 'blue', True); s.nozzle((0, 0, 109), 6, 12, 'blue')
    top, zz = tower(s, 22, 26, 9, tiers=2, lean=0.2); mast(s, 0, top, zz + 8, 24, 0.4, 0.25)
    s.turret((0, 15.4, -72), 7.5, 1, 3, 3.4); s.turret((0, 27.2, -18), 6.2, 1, 2, 3.2); s.turret((0, -19.4, -30), 6.5, -1, 2, 3.2)
    for sx in (1, -1): s.turret((sx * 31, 12.6, -20), 4.4, 1, 2, 3); s.turret((sx * 27, 12.4, 14), 4.4, 1, 2, 3)
    s.cells((0, 26.8, 8), 4, 3, 3); rank(s, 1, 94, 24.8, 0, 9)
    for sx in (1, -1): s.label('12', (sx * 40, 0, 0), (sx, 0, 0), (0, 0, -sx), 8, 'letter')
    return s
BAY = (75.0, 105.0); BY = (-23.0, 7.0); BX = 170.0   # Trident's shuttle bays: from bow to stern, floor to roof, and the back wall
def shuttle_bay(s, sx):
    """a two-deck shuttle bay cut 24 m into the outer flank; the hull round it is built from three convex blocks, so the outline stays the same"""
    z0, z1 = BAY; lo, hi = BY; blk = lambda P: loft([(z, [(sx * x, y) for x, y in P]) for z in (z0, z1)])
    s.add('hullA', blk([(140, 26), (176, 26), (194, 10), (194, hi), (122, hi), (122, 10)]), True); s.add('hullA', blk([(122, lo - 1.4), (194, lo - 1.4), (194, -26), (176, -42), (140, -42), (122, -26)]), True); s.add('hullA', blk([(122, hi), (BX, hi), (BX, lo - 1.4), (122, lo - 1.4)]), True)
    s.add('steel', box((sx * 181.8, lo - 0.8, (z0 + z1) / 2), (24.2, 1.6, z1 - z0 + 0.4)))
    m = (z0 + z1) / 2; W = z1 - z0; s.add('steel', box((sx * 182, -8, m), (24.4, 1.5, W + 0.6)))
    for y in (hi + 0.4, lo - 0.4): s.add('dark', box((sx * 194.3, y, m), (1.4, 1.6, W + 3)))
    for z in (z0 - 0.5, z1 + 0.5): s.add('dark', box((sx * 194.3, -8, z), (1.4, hi - lo - 0.8, 1.6)))
    for i, fl in enumerate((-7.25, lo)):   # upper deck first
        top = hi if i == 0 else -8.75; s.add('rYel', box((sx * 193.2, fl + 0.06, m), (1.2, 0.2, W - 1))); [s.add('rYel', box((sx * 182, fl + 0.06, m + q)      , (20, 0.2, 0.35))) for q in (-7.5, 7.5)]
        for q in (-9, 9): s.soft('soft', box((sx * 182, top - 0.15, m + q), (19, 0.4, 0.7)))
        s.add('dark', box((sx * (BX + 0.2), fl + 1.9, m), (0.8, 3.8, 4.4))); s.soft('soft', box((sx * (BX + 0.15), fl + 4.4, m), (0.6, 0.4, 4.4)))   # crew door and its lamp
        [s.add('mech', cyl((sx * (BX + 0.15), fl + 0.6 + 1.2 * j, z0 + 1), (sx * (BX + 0.15), fl + 0.6 + 1.2 * j, z1 - 1), 0.22, 8)) for j in (5, 6)]
        n = ('StarboardBay' if sx > 0 else 'PortBay') + ('_upper' if i == 0 else '_lower'); s.point(n, 'Dock', (sx * (BX + 11.4), fl + 3.125, m), (sx, 0, 0), size=W, use=sx > 0)
def navs(s, z, y, size):   # red to port, green to starboard, on the widest part of the hull at z
    T = np.concatenate([t for _, t, _ in s.parts]); 
    for sx in (1, -1): x = max_x(T, y, z); s.point('Nav' + ('S' if sx > 0 else 'P'), 'Light', (sx * (x + 0.4 * size), y, z), (sx, 0, 0), size=size, use=True)
    s.point('StrobeTop', 'Strobe', (0, s.surf(0, -0.1 * z, 1) + size, -0.1 * z), (0, 1, 0), size=size * 11, use=True); s.point('StrobeKeel', 'Strobe', (0, s.surf(0, z, -1) - size, z), (0, -1, 0), size=size * 10, use=True)
def max_x(T, y, z):
    from mathutils.bvhtree import BVHTree
    b = BVHTree.FromPolygons(T.reshape(-1, 3).tolist(), np.arange(len(T) * 3).reshape(-1, 3).tolist()); h = b.ray_cast((999, y, z), (-1, 0, 0)); return h[0][0]
def trident():   # Yoav A: three hulls, one long and two short
    s = Ship('Yoav_A_Trident', dict(CRU), jliv([[-250, 9, 0, 1], [-222, 9, 0, 1], [300, 9, 0, 1]], [[-24, 24, -10, 250]], (3.4, 7, 0.5, 1.6), 50), JP)
    s.add('hullA', loft([(-452, H((4, 6), (12, 2), (12, -8), (4, -14))), (-300, H((26, 44), (56, 20), (56, -20), (26, -44))), (-190, H((32, 56), (62, 30), (62, -30), (32, -54))), (350, H((32, 56), (62, 30), (62, -30), (32, -54))), (430, H((38, 66), (74, 36), (74, -36), (38, -64)))]), True); s.add('dark', loft([(425, H((34, 60), (68, 32), (68, -32), (34, -58))), (452, H((30, 54), (60, 28), (60, -28), (30, -52)))]))
    for sx in (1, -1):
        s.add('hullA', loft([(z, scale2(p, 1, 1, sx * 158, -8)) for z, p in ((-280, H((3, 4), (7, 0), (7, -5), (3, -9))), (-170, H((14, 28), (30, 14), (30, -14), (14, -28))), (-110, H((18, 34), (36, 18), (36, -18), (18, -34))), (BAY[0], H((18, 34), (36, 18), (36, -18), (18, -34))))]), True)
        s.add('hullA', loft([(z, scale2(p, 1, 1, sx * 158, -8)) for z, p in ((BAY[1], H((18, 34), (36, 18), (36, -18), (18, -34))), (240, H((18, 34), (36, 18), (36, -18), (18, -34))), (300, H((15, 30), (31, 15), (31, -15), (15, -30))))]), True)
        shuttle_bay(s, sx)
        for z, L in ((-70, 80), (130, 90)): s.add('hullA', loft([(None, [(sx * x, y + 13, z - L / 2 * a), (sx * x, y + 13, z + L / 2 * a), (sx * x, y - 13, z + L / 2 * a), (sx * x, y - 13, z - L / 2 * a)]) for x, y, a in ((56, 0, 1.25), (126, -6, 1.0))]), True)
        s.nozzle((sx * 158, -8, 298), 25, 42, 'blue'); s.turret((sx * 158, 26, -84), 15, 1, 2, 3.2); s.add('dark', cyl((sx * 158, 22, 50), (sx * 158, 34.5, 50), 11.5, 32)); s.turret((sx * 158, 34.5, 50), 15, 1, 2, 3.2); s.turret((sx * 158, 26, 190), 13, 1, 2, 3, math.pi); s.turret((sx * 158, -42, 0), 14, -1, 2, 3)
        s.label('יואב'[::-1] + '  31', (sx * 196, -8, -62), (sx, 0, 0), (0, 0, -sx), 18, 'letter')
    s.nozzle((36, 26, 448), 24, 40, 'blue', True); s.nozzle((36, -26, 448), 24, 40, 'blue', True)
    s.add('hullA', loft([(-150, H((16, 58), (34, 54), (36, 48))), (-110, H((20, 82), (40, 74), (42, 50))), (260, H((20, 82), (40, 74), (42, 50))), (310, H((14, 62), (30, 58), (34, 50)))]), True)
    top, zz = tower(s, 170, 81, 32, tiers=3, lean=0.2); mast(s, 0, top, zz + 26, 90, 1.2, 0.2)
    s.turret((0, 52, -262), 24, 1, 3, 3.4); s.turret((0, 84, -70), 22, 1, 3, 3.4); s.turret((0, 65, 390), 21, 1, 3, 3.2, math.pi); s.turret((0, -54, -120), 24, -1, 3, 3.4, use=False); s.cells((0, 82, 40), 6, 8, 7, 4)
    s.torpedoes(57, 0, -300, 4.2)
    for sx in (1, -1): s.pd(sx * 48, -150, 4); s.pd(sx * 158, 125, 4); s.pd(sx * 20, 60, 4, -1); s.pd(sx * 20, 300, 4, -1); s.pd(sx * 158, 170, 4, -1)
    navs(s, 20, -8, 5.4); rank(s, 2, 395, 71, 0, 28)
    return s
def anvil():   # Yoav B: all the weight and guns in the shoulders
    s = Ship('Yoav_B_Anvil', dict(CRU, seed=901), jliv([[-250, 10, 0.35, 1], [-215, 10, 0.35, 1], [360, 9, 0, 1]], [[-20, 20, -60, 330]], (3.4, 7, 0.5, 1.6), 50), JP)
    s.add('hullA', loft([(-452, H((22, 20), (60, 6), (60, -12), (22, -26))), (-330, H((50, 58), (128, 22), (128, -22), (50, -58))), (-150, H((58, 72), (142, 30), (142, -30), (58, -72))), (-40, H((36, 58), (76, 30), (76, -30), (36, -56))), (300, H((32, 52), (62, 28), (62, -28), (32, -50))), (350, H((42, 66), (92, 34), (92, -34), (42, -64))), (436, H((40, 62), (86, 32), (86, -32), (40, -60)))]), True); s.add('dark', loft([(430, H((36, 56), (78, 28), (78, -28), (36, -54))), (456, H((32, 50), (70, 24), (70, -24), (32, -48)))]))
    s.nozzle((46, 0, 452), 27, 44, 'blue', True); s.nozzle((0, 24, 452), 20, 36, 'blue'); s.nozzle((0, -24, 452), 20, 36, 'blue')
    s.add('hullA', loft([(-210, H((22, 70), (44, 66), (48, 60))), (-160, H((26, 104), (48, 94), (52, 62))), (10, H((22, 96), (42, 86), (44, 54))), (60, H((14, 62), (30, 56), (34, 48)))]), True)
    top, zz = tower(s, -60, 98, 32, tiers=3, lean=0.15); mast(s, 0, top, zz + 26, 90, 1.2, 0.2)
    s.turret((0, 53, -345), 26, 1, 3, 3.4); s.turret((0, 105, -150), 22, 1, 3, 3.4); s.turret((0, -66, -230), 26, -1, 3, 3.4); s.turret((0, 66, 390), 22, 1, 3, 3.2, math.pi)
    for sx in (1, -1): s.turret((sx * 92, 52, -270), 16, 1, 2, 3.2); s.turret((sx * 96, 53, -190), 16, 1, 2, 3.2); s.label('יואב'[::-1] + '  31', (sx * 150, 0, -200), (sx, 0, 0), (0, 0, -sx), 26, 'letter'); s.add('hullA', slab([(sx * 60, 60), (sx * 60, 160), (sx * 104, 190), (sx * 104, 130)], -5, 5), True)
    s.cells((0, 55, 130), 6, 8, 7); rank(s, 2, 395, 90, 0, 28)
    return s

def sup(w, h, y, n=56, e=2.4, flat=1.0):   # rounded section, belly pressed flat by `flat`
    t = np.linspace(0, 2 * math.pi, n, endpoint=False); f = lambda v: np.sign(v) * np.abs(v) ** (2 / e); return [(w * f(math.cos(a)), y + h * f(math.sin(a)) * (1 if math.sin(a) > 0 else flat)) for a in t]
def fair(keys, m=60):   # smooth curve through a few sections
    from scipy.interpolate import PchipInterpolator as P
    Z = np.array([k[0] for k in keys], float); V = np.array([k[1:] for k in keys], float); f = P(Z, V); z = Z[0] + (Z[-1] - Z[0]) * (1 - np.cos(np.linspace(0, math.pi, m))) / 2; return z, f(z)
def skin(s, T, belly):   # hot tiles below, white above
    n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); n /= np.maximum(1e-9, np.linalg.norm(n, axis=1))[:, None]; b = (n[:, 1] < -0.28) | (T[..., 2].max(1) < belly); s.soft('tileW', T[~b]); s.soft('tile', T[b])
def wingloft(x0, x1, z0, z1, c0, c1, t0, t1, y0, y1, n=24):   # wing with an aerofoil section: root and tip chord
    out = []
    for x, z, c, t, y in ((x0, z0, c0, t0, y0), (x1, z1, c1, t1, y1)): u = np.linspace(0, 2 * math.pi, n, endpoint=False); xc = (1 - np.cos(u)) / 2; out.append((None, [(x, y + t * math.sin(a) * (1 - 0.72 * p) * (1 if math.sin(a) > 0 else 0.6), z + c * p) for a, p in zip(u, xc)]))
    return loft(out)
def shuttle(kind):
    s = Ship('Shuttle_A_LiftingBody' if kind == 'A' else 'Shuttle_B_Delta', dict(FIG, dens=0, seed=32), None, dict(JP, hull=(0.6, 0.6, 0.57)), 10)
    if kind == 'A':
        Z, V = fair([(-9, 0.05, 0.05, -0.55, 0.9), (-8.4, 0.95, 0.55, -0.42, 0.75), (-6, 2.0, 1.25, -0.1, 0.6), (-2, 2.9, 1.8, 0.1, 0.5), (3, 3.6, 1.9, 0.15, 0.45), (7, 3.7, 1.45, 0.3, 0.42), (8.2, 3.5, 1.2, 0.4, 0.45)]); skin(s, loft([(z, sup(w, h, y, flat=f)) for z, (w, h, y, f) in zip(Z, V)]), -8.35)
        for sx in (1, -1): T = turn(wingloft(0, 3.3, 4.2, 6.6, 3.9, 2.0, 0.2, 0.09, 0, 0), sx * 0.95, 2) if sx > 0 else flip(turn(wingloft(0, 3.3, 4.2, 6.6, 3.9, 2.0, 0.2, 0.09, 0, 0), 0.95, 2)); s.soft('tileW', T + [sx * 2.7, 0.9, 0]); s.soft('jTek', (turn(wingloft(2.5, 3.05, 6.0, 6.42, 2.45, 2.12, 0.135, 0.115, 0, 0), 0.95, 2) if sx > 0 else flip(turn(wingloft(2.5, 3.05, 6.0, 6.42, 2.45, 2.12, 0.135, 0.115, 0, 0), 0.95, 2))) + [sx * 2.7, 0.9, 0])
        s.nozzle((1.45, 0.45, 8.0), 0.8, 1.3, 'blue', True); prof = lambda z: [np.interp(z, Z, V[:, i]) for i in range(3)]
    else:
        Z, V = fair([(-10, 0.05, 0.05, -0.35, 0.9), (-9.3, 0.6, 0.42, -0.28, 0.8), (-6.5, 1.35, 1.1, 0, 0.7), (-3, 1.75, 1.55, 0.15, 0.6), (4, 1.85, 1.55, 0.2, 0.55), (8, 1.6, 1.15, 0.35, 0.6)]); skin(s, loft([(z, sup(w, h, y, e=2.2, flat=f)) for z, (w, h, y, f) in zip(Z, V)]), -9.2)
        for sx in (1, -1):
            for a in ((0.6, 2.4, -5.5, -1.0, 13.0, 8.4, 0.34, 0.26, -0.35, -0.3), (2.4, 6.2, -1.0, 4.6, 8.4, 2.6, 0.26, 0.1, -0.3, 0.0)): T = wingloft(*a); T = T if sx > 0 else flip(T); skin(s, T, -99)
            a = (5.35, 5.85, 3.32, 4.08, 4.0, 3.15, 0.165, 0.13, -0.075, -0.035); T = wingloft(*a); s.soft('jTek', T if sx > 0 else flip(T)); T = turn(wingloft(0, 2.4, 5.0, 7.2, 3.0, 1.3, 0.16, 0.07, 0, 0), 1.25, 2); s.soft('tileW', (T if sx > 0 else flip(T)) + [sx * 1.15, 1.2, 0])
        s.nozzle((0.72, 0.35, 7.8), 0.68, 1.2, 'blue', True); prof = lambda z: [np.interp(z, Z, V[:, i]) for i in range(3)]
    top = lambda z, a: (lambda w, h, y: (w * abs(math.sin(a)) ** (2 / 2.3) * np.sign(math.sin(a)), y + h * abs(math.cos(a)) ** (2 / 2.3), z))(*prof(z))
    z0, z1 = (-6.6, -5.3) if kind == 'A' else (-7.4, -6.2)
    for i in range(6):   # windscreen panes that follow the skin
        a, b = -1.05 + i * 0.35 + 0.03, -1.05 + (i + 1) * 0.35 - 0.03; q = []
        for lift in (-0.10, 0.06): q.append([A_(*top(z, t)) * [1, 1, 1] + A_(math.sin(t) * lift, math.cos(t) * lift, 0) for z, t in ((z0 + 0.25 * abs(a + 0) ** 2, a), (z0 + 0.25 * abs(b) ** 2, b), (z1, b), (z1, a))])
        s.soft('glassOff', loft([(None, q[0]), (None, q[1])]))
    for z in np.arange(z1 + 1.6, z1 + 7, 1.15):   # cabin windows
        for sx in (1, -1):
            p = A_(*top(z, sx * 1.12)); t1 = A_(*top(z + 0.05, sx * 1.12)) - A_(*top(z - 0.05, sx * 1.12)); t2 = A_(*top(z, sx * 1.17)) - A_(*top(z, sx * 1.07)); q = np.cross(t1, t2); q *= np.sign(q[0]) * sx / np.linalg.norm(q)
            s.soft('dark', cyl(p - q * 0.12, p + q * 0.035, 0.25, 24)); s.soft('litW1' if int(z * 3) % 3 else 'litC', cyl(p - q * 0.12, p + q * 0.045, 0.18, 24))
    s.point('NavS', 'Light', (3.7 if kind == 'A' else 6.2, 0.2, 5), (1, 0, 0), size=2.2, use=True); s.point('NavP', 'Light', (-3.7 if kind == 'A' else -6.2, 0.2, 5), (-1, 0, 0), size=2.2, use=True); s.point('Strobe', 'Strobe', (0, 2.1, 1), (0, 1, 0), size=4.5, use=True); s.point('Nose', 'Dock', (0, -0.35, -10), (0, 0, -1), size=1, use=True); s.point('Floor', 'Dock', (0, -3.125, 0), (0, -1, 0), size=1, use=True)
    s.lamps += [(A_(3.7 if kind == 'A' else 6.2, 0.2, 5), (0.5, 12, 1), 0.07), (A_(-3.7 if kind == 'A' else -6.2, 0.2, 5), (14, 0.4, 0.3), 0.07)]
    return s
def gear():   # Delta's landing legs, a separate file: the feet stand where today's skids do, 3.125 m under the origin
    s = Ship('Shuttle_B_Delta_Gear', dict(FIG, dens=0, seed=33), None, dict(JP, hull=(0.6, 0.6, 0.57)), 10)
    for x, z, y in ((0, -6.2, -0.55), (2.35, 2.6, -0.35), (-2.35, 2.6, -0.35)):
        s.add('steel', cyl((x, y + 0.15, z), (x, -2.85, z), 0.13, 16)); s.add('mech', cyl((x, y, z), (x, -1.9, z), 0.2, 16)); s.add('steel', cyl((x, -1.7, z), (x, y - 0.05, z + 1.1), 0.07, 10)); s.add('dark', box((x, -3.0, z), (0.7, 0.25, 1.3))); s.add('mech', cyl((x - 0.2, -2.86, z), (x + 0.2, -2.86, z), 0.17, 14))
    return s
ALL = dict(gear=gear, orevA=orev_raven, orevB=orev_hammer, orevC=orev_claw, zevA=jaws, zevB=ram, benA=spear, benB=shield, yoavA=trident, yoavB=anvil, shA=lambda: shuttle('A'), shB=lambda: shuttle('B'))
if __name__ == '__main__': finish(ALL[sys.argv[2]](), sys.argv[1])
