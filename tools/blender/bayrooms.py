"""python3 bayrooms.py <out folder> [names]   The rooms in Shilo's bay: the glassed-in gallery under the roof, the vehicle gates and the crew hatches, painted by machinehd.py.
Each model stands with its back on the wall: x to its right, y out into the bay, z up from its own floor. The light of its own lamps is baked into its glow picture, so a room is lit without a lamp of the engine's.
GATE, HATCH and GALLERY hold the sizes that bayset.py and Unreal need. A door leaf is a model of its own, so that it can move."""
import sys, os, math
import numpy as np
GATE = dict(wide=5.6, high=4.6, deep=8.6, half=4.2, top=6.7, leaf=8.16, panel=1.15, panels=4)   # leaf: where the door runs, m from the wall
HATCH = dict(wide=1.2, high=2.2, deep=2.9, half=1.75, top=3.1, leaf=2.62, at=-0.55)               # at: middle of the opening, to its right
GALLERY = dict(wide=8.0, end=4.0, high=4.2, glass=7.3, lean=1.3, deep=9.0, clear=5.5)              # clear: from here to the glass the floor is glass too
PANES = []


def rooms():
    import machinehd as M, machinelight, gse; from gse import Part
    def bx(p, k, x0, x1, y0, y1, z0, z1): return p.add(k, [(x, y, z) for z in (z0, z1) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))], [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
    def slab(p, k, x0, x1, P):   # an outline in y, z, pulled along x; counter-clockwise seen from +x
        n = len(P); return p.add(k, [(x, y, z) for x in (x0, x1) for y, z in P], [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)])
    def hazard(p, x0, x1, z0, z1, y, flat=False, w=0.30, y1=None):   # black bars at 45 degrees over a yellow face
        up = (z1 - z0) if not flat else (y1 - y); n = int(math.ceil((x1 - x0 + up) / (2 * w)))
        for i in range(n):
            a = x0 - up + 2 * w * i + 0.4 * w; P = []
            for q in ((a, 0), (a + w, 0), (a + w + up, up), (a + up, up)): P.append(q)
            Q = clip(P, x0, x1)
            if len(Q) > 2: p.add('black', [(u, y, z0 + v) if not flat else (u, y + v, z0) for u, v in Q], [tuple(range(len(Q)))[::-1] if not flat else tuple(range(len(Q)))])
    def clip(P, a, b):
        for lim, s in ((a, 1), (b, -1)):
            Q = []
            for i, q in enumerate(P):
                r = P[i - 1]; iq, ir = s * (q[0] - lim) >= 0, s * (r[0] - lim) >= 0
                if iq != ir: t = (lim - r[0]) / (q[0] - r[0]); Q.append((lim, r[1] + t * (q[1] - r[1])))
                if iq: Q.append(q)
            P = Q
        return P
    G, H, R = GATE, HATCH, GALLERY
    lean = lambda z: R['glass'] + R['lean'] * z / R['high']   # where the glass is at a height

    def shell(p, x0, x1, brackets):   # floor, roof, front frame and what carries them
        h = R['high']; c = R['clear']; g = R['glass']
        bx(p, 'grey', x0, x1, 0, c, -0.45, 0.0); bx(p, 'white', x0, x1, g - 0.05, g + 0.30, -0.75, 0.10); bx(p, 'blue', x0, x1, g + 0.30, g + 0.33, -0.42, -0.24); bx(p, 'dark', x0, x1, g - 0.05, g + 0.12, 0.10, 0.22)
        bx(p, 'strip', x0, x1, g + 0.05, g + 0.20, -0.79, -0.75); [bx(p, 'steel', x, x + 0.10, c, g, -0.30, -0.02) for x in np.arange(x0, x1 - 0.05, 2.0)]; bx(p, 'steel', x0, x1, (c + g) / 2 - 0.05, (c + g) / 2 + 0.05, -0.28, -0.02)
        slab(p, 'white', x0, x1, [(0, h + 0.15), (g + 1.75, h + 0.15), (g + 2.0, h + 0.35), (g + 2.0, h + 0.62), (g + 1.6, h + 0.85), (0, h + 1.15)]); bx(p, 'blue', x0, x1, g + 2.0, g + 2.03, h + 0.42, h + 0.55); bx(p, 'white', x0, x1, 0, g + 0.9, h + 0.02, h + 0.15); bx(p, 'dark', x0, x1, g + 0.9, g + 1.75, h + 0.02, h + 0.15)
        bx(p, 'dark', x0, x1, lean(h) - 0.10, lean(h) + 0.12, h - 0.14, h + 0.02)
        for y in (1.6, 3.8, 6.2): bx(p, 'grey', x0, x1, y - 0.24, y + 0.24, h - 0.07, h + 0.02); bx(p, 'strip', x0, x1, y - 0.16, y + 0.16, h - 0.09, h - 0.07)
        for x in np.arange(x0, x1 - 0.05, 2.0): slab(p, 'dark', x - (0 if x == x0 else 0.06), x + (0.12 if x == x0 else 0.06), [(lean(0.2) - 0.09, 0.2), (lean(0.2) + 0.09, 0.2), (lean(h - 0.1) + 0.09, h - 0.1), (lean(h - 0.1) - 0.09, h - 0.1)])
        bx(p, 'wall', x0, x1, 0, 0.12, 0.0, h + 0.02); bx(p, 'dark', x0, x1, 0.12, 0.16, 0, 0.18); p.rod('steel', (x0, g - 0.42, 1.02), (x1, g - 0.42, 1.02), 0.035); [p.rod('steel', (x, g - 0.42, -0.02), (x, g - 0.42, 1.02), 0.024) for x in np.arange(x0 + 1.0, x1, 2.0)]
        for x in brackets: slab(p, 'white', x - 0.20, x + 0.20, [(0, -3.6), (0.7, -3.6), (6.6, -1.05), (g - 0.05, -0.75), (g - 0.05, -0.45), (0, -0.45)]); bx(p, 'dark', x - 0.45, x + 0.45, 0, 0.14, -3.9, -0.6); [p.rod('steel', (x + i * 0.33, 0.14, z), (x + i * 0.33, 0.19, z), 0.05, n=8) for i in (-1, 1) for z in (-3.6, -2.7, -1.8, -0.9)]
        for y, z, r, k in ((1.2, -0.75, 0.16, 'steel'), (1.75, -0.68, 0.09, 'orange'), (2.15, -0.68, 0.09, 'grey')): p.rod(k, (x0, y, z), (x1, y, z), r)
        bx(p, 'grey', x0, x1, 3.0, 4.6, -0.62, -0.45); PANES.append((x0, x1))
    def desk(p, x, y, w, back=False):   # a console that faces the glass, its screens toward the wall
        slab(p, 'grey', x - w / 2, x + w / 2, [(y - 0.36, 0.70), (y + 0.40, 0.70), (y + 0.40, 0.98), (y + 0.18, 0.98), (y - 0.36, 0.78)]); bx(p, 'dark', x - w / 2 + 0.08, x + w / 2 - 0.08, y - 0.05, y + 0.34, 0.0, 0.70); bx(p, 'blue', x - w / 2, x + w / 2, y + 0.40, y + 0.42, 0.72, 0.96); n = max(1, int(w / 0.75))
        for i in range(n):
            c = x - w / 2 + w * (i + 0.5) / n; s = w / n / 2 - 0.05; bx(p, 'black', c - s, c + s, y + 0.20, y + 0.25, 1.04, 1.42); bx(p, 'scr', c - s + 0.02, c + s - 0.02, y + 0.193, y + 0.20, 1.06, 1.40); bx(p, 'dark', c - 0.05, c + 0.05, y + 0.22, y + 0.26, 0.96, 1.06); bx(p, 'white', c - s + 0.06, c - 0.02, y + 0.188, y + 0.193, 1.30, 1.36); bx(p, 'go', c - s + 0.06, c + s * 0.4, y + 0.188, y + 0.193, 1.18, 1.21); bx(p, 'amber', c - s + 0.06, c + s * 0.1, y + 0.188, y + 0.193, 1.11, 1.14)
            p.add('dark', [(c - s, y - 0.28, 0.792), (c + s, y - 0.28, 0.792), (c + s, y + 0.02, 0.905), (c - s, y + 0.02, 0.905)], [(0, 1, 2, 3)])
            for j in range(4): p.add(('go', 'amber', 'scr', 'warn')[(i + j) % 4], [(c - s + 0.05 + j * 0.13 + u, y - 0.13 + v, 0.853 + v * 0.38) for u, v in ((0, 0), (0.05, 0), (0.05, 0.05), (0, 0.05))], [(0, 1, 2, 3)])
    def chair(p, x, y): bx(p, 'black', x - 0.24, x + 0.24, y - 0.22, y + 0.24, 0.40, 0.47); slab(p, 'black', x - 0.22, x + 0.22, [(y - 0.30, 0.55), (y - 0.22, 0.52), (y - 0.26, 1.10), (y - 0.33, 1.10)]); p.rod('steel', (x, y, 0.06), (x, y, 0.40), 0.03).rod('dark', (x, y, 0.02), (x, y, 0.06), 0.26)
    def board(p, x0, x1, z0, z1, kind):   # a wall screen that shows the bay
        bx(p, 'black', x0 - 0.06, x1 + 0.06, 0.12, 0.20, z0 - 0.06, z1 + 0.06); bx(p, 'map', x0, x1, 0.20, 0.205, z0, z1); [bx(p, 'scr', x0, x1, 0.205, 0.207, z0 + (z1 - z0) * f, z0 + (z1 - z0) * f + 0.02) for f in (0.02, 0.44, 0.93)]; w, h = x1 - x0, z1 - z0; y = 0.21
        if kind == 'pads':
            for i in range(5):
                c = x0 + w * (i + 0.5) / 5; p.rod('dark', (c, 0.205, z0 + h * 0.62), (c, 0.215, z0 + h * 0.62), h * 0.17, n=24); k = ('go', 'amber', 'go', 'white', 'go')[i]; bx(p, k, c - 0.05, c + 0.05, 0.215, 0.218, z0 + h * 0.52, z0 + h * 0.72); [bx(p, 'white' if j else k, c - w * 0.07, c - w * 0.07 + w * (0.13 - 0.03 * j), y, y + 0.004, z0 + h * (0.30 - 0.09 * j), z0 + h * (0.34 - 0.09 * j)) for j in range(3)]
        else:
            for i in range(7): bx(p, ('white', 'go', 'white', 'amber', 'white', 'go', 'white')[i], x0 + w * 0.06, x0 + w * (0.30 + 0.09 * (i * 5 % 7)), y, y + 0.004, z0 + h * (0.10 + 0.115 * i), z0 + h * (0.145 + 0.115 * i))
    def gallery(name, x0, x1, brackets, kind):
        PANES.clear(); p = Part(name, bevel=0); shell(p, x0, x1, brackets); h = R['high']
        if kind == 'A':
            board(p, -2.9, 2.9, 1.5, 3.3, 'pads'); desk(p, -2.0, 4.6, 2.6); desk(p, 2.0, 4.6, 2.6); [chair(p, x, 3.75) for x in (-2.6, -1.35, 1.35, 2.6)]
        if kind == 'B':
            bx(p, 'dark', -0.75, 0.75, 0.12, 0.22, 0, 2.45); bx(p, 'white', -0.62, 0.62, 0.22, 0.25, 0.05, 2.32); bx(p, 'black', -0.62, 0.62, 0.25, 0.255, 1.12, 1.18); bx(p, 'go', -0.25, 0.25, 0.22, 0.26, 2.5, 2.62); board(p, -3.6, -1.3, 1.5, 3.0, 'list'); board(p, 1.3, 3.6, 1.5, 3.0, 'list')
            slab(p, 'grey', -1.5, 1.5, [(3.2, 0.82), (4.8, 0.82), (4.8, 0.92), (3.2, 0.92)]); bx(p, 'dark', -1.1, 1.1, 3.5, 4.5, 0, 0.82); bx(p, 'map', -1.35, 1.35, 3.32, 4.68, 0.92, 0.926); [p.rod(('go', 'amber', 'go', 'white', 'go')[i], (-1.0 + 0.5 * i, 4.0, 0.926), (-1.0 + 0.5 * i, 4.0, 0.94), 0.12, n=20) for i in range(5)]   # a table with a chart of the bay
        if kind in 'LR':
            s = -1 if kind == 'L' else 1; e = x0 if s < 0 else x1; a, b = (e, e + 0.14) if s < 0 else (e - 0.14, e); g = R['glass']
            slab(p, 'dark', a, b, [(0, h - 0.14), (lean(h) + 0.12, h - 0.14), (lean(h) + 0.12, h + 0.02), (0, h + 0.02)]); bx(p, 'white', a - (0.12 if s < 0 else 0), b + (0.12 if s > 0 else 0), 0, g + 0.30, -0.75, 0.10); bx(p, 'dark', a, b, 0, g + 0.1, 0.10, 0.22)
            for y in (0.0, 2.4, 4.8): bx(p, 'dark', a, b, y, y + 0.14, 0.2, h - 0.1)
            slab(p, 'dark', a, b, [(lean(0.2) - 0.09, 0.2), (lean(0.2) + 0.09, 0.2), (lean(h - 0.1) + 0.09, h - 0.1), (lean(h - 0.1) - 0.09, h - 0.1)]); PANES.append(('side', (a + b) / 2)); m = (x0 + x1) / 2 - s * 0.3
            bx(p, 'grey', m - 0.9, m + 0.9, 0.12, 0.6, 0, 2.1); [bx(p, 'dark', m - 0.9 + 0.6 * i + 0.02, m - 0.9 + 0.6 * i + 0.58, 0.6, 0.62, 0.1, 2.0) for i in range(3)]; desk(p, m, 4.6, 1.7); chair(p, m, 3.75)
        p.done()

    def gate():
        p = Part('Bay_Gate', bevel=0); w, z, d, s, t, y = G['wide'] / 2, G['high'], G['deep'], G['half'], G['top'], G['leaf']
        for i in (-1, 1):   # side walls, jambs, bollards
            a, b = sorted((i * (w + 0.55), i * s)); bx(p, 'white', a, b, 0, d - 0.9, 0, t - 0.6); a, b = sorted((i * w, i * (s + 0.12))); bx(p, 'dark', a, b, y + 0.12, d, 0, z + 0.05); bx(p, 'dark', a, b, d - 0.95, y - 0.42, 0, z + 0.05); a, b = sorted((i * (w + 0.12), i * (w + 0.62))); bx(p, 'yellow', a, b, d, d + 0.03, 0, z + 0.05); hazard(p, a, b, 0, z + 0.05, d + 0.034)
            x = i * (w + 0.95); [bx(p, 'grey', *sorted((i * s, i * (s + 0.16))), q, q + 0.25, 0, t - 0.6) for q in (0.3, 2.2, 4.1, 6.0)]; p.rod('orange', (i * (s + 0.26), 0, 5.2), (i * (s + 0.26), d - 1.2, 5.2), 0.10).rod('steel', (i * (s + 0.24), 0, 4.8), (i * (s + 0.24), d - 1.2, 4.8), 0.07)
            p.rod('yellow', (i * (w + 0.45), d + 1.0, 0), (i * (w + 0.45), d + 1.0, 1.1), 0.13).rod('black', (i * (w + 0.45), d + 1.0, 0.75), (i * (w + 0.45), d + 1.0, 0.92), 0.134); p.rod('dark', (i * (s - 0.5), d + 0.02, z + 1.55), (i * (s - 0.5), d + 0.02, z + 1.63), 0.16).rod('amber', (i * (s - 0.5), d + 0.02, z + 1.63), (i * (s - 0.5), d + 0.02, z + 1.88), 0.12)
            bx(p, 'black', x - 0.18, x + 0.18, d, d + 0.10, 1.15, 1.75); bx(p, 'scr', x - 0.12, x + 0.12, d + 0.10, d + 0.104, 1.45, 1.68); bx(p, 'go', x - 0.10, x - 0.02, d + 0.10, d + 0.115, 1.24, 1.32); bx(p, 'warn', x + 0.02, x + 0.10, d + 0.10, d + 0.115, 1.24, 1.32)
            bx(p, 'grey', *sorted((i * (w + 0.45), i * (w + 0.55))), 0, d - 0.95, 0, z + 0.4); [bx(p, 'dark', *sorted((i * (w + 0.36), i * (w + 0.45))), q, q + 0.16, 0, z + 0.4) for q in (0.8, 2.6, 4.4, 6.2)]; bx(p, 'yellow', *sorted((i * (w + 0.30), i * (w + 0.45))), 0.2, d - 1.0, 0.45, 0.62); bx(p, 'strip', *sorted((i * (w + 0.40), i * (w + 0.46))), 0.5, d - 1.3, 3.1, 3.22)
            bx(p, 'dark', *sorted((i * w, i * (w + 0.12))), y - 0.42, y + 0.12, 0, z + 0.05)
        bx(p, 'dark', -s - 0.12, s + 0.12, y + 0.12, d, z + 0.05, t); bx(p, 'white', -s + 0.05, s - 0.05, d, d + 0.05, z + 0.35, t - 0.25); bx(p, 'strip', -w, w, y + 0.2, d - 0.12, z + 0.01, z + 0.05); slab(p, 'white', -s, s, [(0, t - 0.6), (d - 0.9, t - 0.6), (y + 0.12, t - 0.35), (y + 0.12, t), (d - 1.6, t + 0.15), (0, t + 0.15)]); bx(p, 'grey', -s, s, 0, y - 0.42, z + 0.4, t - 0.6)
        bx(p, 'grey', -w - 0.5, w + 0.5, 0, y - 0.42, 0, 0.03); bx(p, 'grey', -w, w, y - 0.42, d + 0.25, 0, 0.03); [bx(p, 'grey', *sorted((i * (s - 0.12), i * s)), d - 0.95, y + 0.14, 0, t - 0.35) for i in (-1, 1)]; [bx(p, 'dark', -w, w, q, q + 0.05, 0.03, 0.036) for q in np.arange(0.5, d, 0.9)]; bx(p, 'yellow', -s, s, d + 0.05, d + 0.75, 0.0, 0.012); hazard(p, -s, s, 0.016, 0, d + 0.05, True, 0.32, d + 0.75)
        bx(p, 'wall', -w - 0.5, w + 0.5, 0, 0.12, 0, z + 0.4); bx(p, 'dark', -w, w, 0.12, 0.30, 0, z - 0.4); [bx(p, 'white', -w + 0.18, w - 0.18, 0.30, 0.36, 0.12 + 1.0 * i, 1.02 + 1.0 * i) for i in range(4)]; bx(p, 'yellow', -w + 0.18, w - 0.18, 0.36, 0.38, 0.12, 0.42); hazard(p, -w + 0.18, w - 0.18, 0.12, 0.42, 0.384); bx(p, 'warn', -0.9, 0.9, 0.12, 0.2, z - 0.2, z - 0.08)
        for q in (1.6, 4.0, 6.4): bx(p, 'strip', -w + 0.4, w - 0.4, q - 0.14, q + 0.14, z + 0.33, z + 0.40)
        for x, q, a, b, k in ((-2.2, 2.6, 2.2, 0.9, 'grey'), (1.6, 3.4, 1.7, 1.2, 'white')): bx(p, k, x - a / 2, x + a / 2, q - 0.8, q + 0.8, t + 0.1, t + 0.1 + b); [bx(p, 'dark', x - a / 2 + 0.12, x + a / 2 - 0.12, q + 0.8, q + 0.82, t + 0.25 + 0.14 * i, t + 0.32 + 0.14 * i) for i in range(int((b - 0.25) / 0.14))]
        p.rod('steel', (-1.1, 2.6, t + 0.6), (0.8, 2.6, t + 0.6), 0.18).rod('steel', (2.9, 0, t + 0.5), (2.9, 5.5, t + 0.5), 0.14).rod('steel', (2.9, 5.5, t + 0.5), (2.9, 5.5, t), 0.14); p.done(); M.label('VEHICLES', (0.0, d + 0.056, z + 1.05), 0.78, 'y', 'dark')
    def panel(low):
        p = Part('Panel', bevel=0); w, h = G['wide'] / 2 + 0.06, G['panel']; bx(p, 'white', -w, w, -0.03, 0.03, 0.01, h - 0.01); [bx(p, 'grey', -w + 0.1, w - 0.1, 0.03, 0.05, q, q + 0.07) for q in (0.10, h - 0.17)]; [bx(p, 'grey', x - 0.04, x + 0.04, 0.03, 0.055, 0.10, h - 0.10) for x in (-w + 0.14, -w / 2, 0, w / 2, w - 0.14)]
        if low: bx(p, 'yellow', -w + 0.18, w - 0.18, 0.03, 0.036, 0.20, h - 0.20); hazard(p, -w + 0.18, w - 0.18, 0.20, h - 0.20, 0.039, w=0.34); bx(p, 'black', -w, w, -0.04, 0.04, -0.03, 0.04)
        p.done()
    def hatch():
        p = Part('Hatch', bevel=0); a, z, d, s, t, y = H['at'], H['high'], H['deep'], H['half'], H['top'], H['leaf']; w = H['wide'] / 2; l, r = a - w, a + w
        bx(p, 'white', -s, l - 0.12, 0, d, 0, t); bx(p, 'white', r + 0.02, s, y + 0.10, d, 0, t); bx(p, 'white', r + 0.12, s, 0, y - 0.08, 0, t); bx(p, 'white', s - 0.12, s, y - 0.08, y + 0.10, 0, t); bx(p, 'white', l - 0.12, r + 0.12, 0, d, z + 0.28, t); bx(p, 'dark', l - 0.12, r + 0.12, y + 0.08, d, z, z + 0.28); bx(p, 'dark', l - 0.12, r + 0.12, 0, y - 0.08, z + 0.22, z + 0.28)
        for x0, x1, z0, z1 in ((l - 0.16, l, 0, z + 0.16), (r, r + 0.16, 0, z + 0.16), (l - 0.16, r + 0.16, z, z + 0.16)): bx(p, 'yellow', x0, x1, d, d + 0.06, z0, z1)
        bx(p, 'strip', l, r, y + 0.12, d - 0.05, z - 0.03, z); bx(p, 'strip', a - 0.35, a + 0.35, 0.5, 2.0, z + 0.18, z + 0.22); bx(p, 'grey', l - 0.12, r + 0.12, 0, d + 0.35, 0, 0.03); [bx(p, 'dark', l, r, q, q + 0.03, 0.03, 0.034) for q in np.arange(0.3, d + 0.3, 0.3)]; bx(p, 'dark', l, r, 0, 0.10, 0, z); bx(p, 'white', l + 0.08, r - 0.08, 0.10, 0.13, 0.08, z - 0.08); bx(p, 'go', a - 0.2, a + 0.2, 0.10, 0.15, z + 0.03, z + 0.12)
        bx(p, 'black', r + 0.42, r + 0.72, d, d + 0.07, 1.15, 1.65); bx(p, 'scr', r + 0.47, r + 0.67, d + 0.07, d + 0.074, 1.40, 1.60); bx(p, 'go', r + 0.48, r + 0.55, d + 0.07, d + 0.085, 1.22, 1.29); bx(p, 'blue', -s, s, d, d + 0.012, 0.55, 0.75) if False else None
        bx(p, 'white', -s - 0.05, s + 0.05, -0.0, d + 0.10, t, t + 0.10); p.rod('dark', (a, d + 0.04, t - 0.24), (a, d + 0.14, t - 0.24), 0.13).rod('lamp', (a, d + 0.14, t - 0.24), (a, d + 0.17, t - 0.24), 0.10); p.rod('steel', (s - 0.2, 0.4, t + 0.1), (s - 0.2, 0.4, t + 1.3), 0.09).rod('orange', (s - 0.5, 0.4, t + 0.1), (s - 0.5, 0.4, t + 1.3), 0.06)
        for i in (-1, 1): bx(p, 'grey', *sorted((i * s, i * (s + 0.08))), 0.4, 0.6, 0, t); bx(p, 'grey', *sorted((i * s, i * (s + 0.08))), d - 0.5, d - 0.3, 0, t)
        p.done(); M.label('CREW', (r + 0.88, d + 0.006, 2.2), 0.33, 'y', 'dark')
    def leaf():
        p = Part('Leaf', bevel=0); w, z = H['wide'] / 2 + 0.05, H['high']; bx(p, 'white', -w, w, -0.03, 0.03, 0.02, z); [bx(p, 'grey', -w + 0.08, w - 0.08, 0.03, 0.05, q, q + 0.06) for q in (0.18, 1.0, z - 0.2)]; p.rod('dark', (0, 0.0, 1.55), (0, 0.055, 1.55), 0.24, n=28).rod('scr', (0, 0.055, 1.55), (0, 0.06, 1.55), 0.17, n=28); M.ring(p, 'steel', (0, 0.10, 0.80), (0, 1, 0), 0.16, 0.018); [p.rod('steel', (0, 0.10, 0.80), (0.16 * math.cos(q), 0.10, 0.80 + 0.16 * math.sin(q)), 0.012) for q in (0.5, 2.6, 4.7)]; p.rod('steel', (0, 0.03, 0.80), (0, 0.11, 0.80), 0.03)
        bx(p, 'yellow', -w + 0.08, w - 0.08, 0.03, 0.036, 0.26, 0.56); hazard(p, -w + 0.08, w - 0.08, 0.26, 0.56, 0.039, w=0.16); p.done()
    W = R['wide'] / 2; E = R['end']
    return dict(Gallery_A=lambda: gallery('A', -W, W, (-2.67, 2.67), 'A'), Gallery_B=lambda: gallery('B', -W, W, (-2.67, 2.67), 'B'), Gallery_L=lambda: gallery('L', -E, 0.0, (-E / 2,), 'L'), Gallery_R=lambda: gallery('R', 0.0, E, (E / 2,), 'R'), Gate=gate, Gate_Panel=lambda: panel(False), Gate_Foot=lambda: panel(True), Hatch=hatch, Hatch_Leaf=leaf)


SIZE = dict(Gate_Panel=1024, Gate_Foot=1024, Hatch=1024, Hatch_Leaf=512, Gallery_L=2048, Gallery_R=2048)
LIGHT = float(os.environ.get('LIGHT', 3.0))   # how much more than their own lamps' light the walls get, seen beside the lamps


def glass(out, name):   # the panes of one part of the gallery, each a thin sheet with one face; Unreal draws both sides
    import glb
    R = GALLERY; V, F = [], []; h, g, c = R['high'], R['glass'], R['clear']
    def pane(q): o = len(V); V.extend(q); F.extend([(o, o + 1, o + 2), (o, o + 2, o + 3)])
    for q in PANES:
        if q[0] == 'side': pane([(q[1], 0, 0.2), (q[1], g, 0.2), (q[1], g + R['lean'], h - 0.1), (q[1], 0, h - 0.1)]); continue
        for x in np.arange(q[0], q[1] - 0.05, 2.0): b = x + 2.0; pane([(b, g + 0.06, 0.2), (x, g + 0.06, 0.2), (x, g + R['lean'] * 0.976, h - 0.1), (b, g + R['lean'] * 0.976, h - 0.1)]); pane([(x, c, -0.005), (b, c, -0.005), (b, g, -0.005), (x, g, -0.005)])
    V = np.array(V, float); V = np.column_stack([V[:, 1], -V[:, 0], V[:, 2]]); F = np.array(F); U = np.tile([[[0, 0], [1, 0], [1, 1]], [[0, 0], [1, 1], [0, 1]]], (len(F) // 2, 1, 1)).astype(float); glb.write(f'{out}/SM_Bay_{name}_Glass.glb', V, F, U, np.zeros(len(F), int), ['Bay_Glass'], 20); print(name, 'glass', len(F))


def main():
    out = os.path.abspath(sys.argv[1]); os.makedirs(out, exist_ok=True); names = sys.argv[2:]; keep = sys.argv; sys.argv = ['x', out]
    import gse; gse.EMI['map'] = ((0.02, 0.09, 0.20), 1.0)   # the ground of a wall screen
    import machinehd as M, machinelight, crewlight, bpy; sys.argv = keep; kit = rooms(); machinelight.KIT.update(kit); M.SIZE.update(SIZE); M.SCALE = 2.4; M.WEAR = 0.15; plain = M.bake
    def bake(o, what, size, spp):
        a = plain(o, what, size * (2 if what == 'GLOW' else 1), spp)
        if what != 'GLOW': return a
        mine = list(o.data.materials); size *= 2; sc = bpy.context.scene; im = bpy.data.images.new('L', size, size, float_buffer=True); im.colorspace_settings.name = 'Non-Color'
        for i, m in enumerate(mine):   # plain paint and shining lamps, to see where their light falls
            k = m.name[2:]; q = bpy.data.materials.new('L_' + k); q.use_nodes = True; b = q.node_tree.nodes['Principled BSDF']; b.inputs['Specular IOR Level'].default_value = 0; e = gse.EMI.get(k); b.inputs[0].default_value = (0, 0, 0, 1) if e else (*gse.COL[k][0], 1); t = q.node_tree.nodes.new('ShaderNodeTexImage'); t.image = im; q.node_tree.nodes.active = t; o.data.materials[i] = q
            if e: b.inputs['Emission Color'].default_value = (*e[0], 1); b.inputs['Emission Strength'].default_value = e[1]
        sc.cycles.samples = 96; sc.cycles.max_bounces = 5; crewlight.only(o); bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT', 'COLOR'}, use_clear=True); L = np.array(im.pixels[:], 'f4').reshape(size, size, 4)[::-1, :, :3]; bpy.data.images.remove(im); [o.data.materials.__setitem__(i, m) for i, m in enumerate(mine)]
        from scipy.ndimage import median_filter
        L = median_filter(L, (3, 3, 1)); print('  light on the walls: middle %.3f, brightest twentieth %.3f' % (np.median(L[L.sum(2) > 0]), np.percentile(L, 95)), flush=True); return a + L * LIGHT / machinelight.GLOW
    M.bake = bake
    for n in names or kit: M.make(n); glass(out, n) if n.startswith('Gallery') else None


if __name__ == '__main__': main()
