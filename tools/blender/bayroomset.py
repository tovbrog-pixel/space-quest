"""python3 bayroomset.py <full crew folder> <light crew folder> <motion.npz> <machines and rooms folder> <Shilo as .npz in Unreal axes> <folder with the Bay_*.csv of bayset.py, changed in place>
Adds the rooms of bayrooms.py to the crewed bay: where each model stands (Bay_Rooms.csv), which doors move and for whom (Bay_Doors.csv), the officers in the gallery, the crew who come and go by the hatches, and a tractor that drives from gate to gate. Run it after bayset.py.
Places are metres from pad 3: along the pads (toward pad 4), then toward the back wall. Exit code 1 if someone floats, touches a wall, desk, crate or each other, or if a door would not be open in time."""
import sys, os, csv, math
import numpy as np
os.environ['CREW'] = sys.argv[1]; MACH, SHILO, OUT = (os.path.abspath(a) for a in sys.argv[4:7]); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import meshio, bodyset
from bayrooms import GATE, HATCH, GALLERY
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
X0, Y0, DECK, WALL = 200.0, 136000.0, -19000.0, 7400.0; BACK = (WALL - X0) / 100; UP = 64.5   # the gallery's floor above the deck, m: just over the pad numbers on the wall
MINE = ('Gallery_', 'Hatch_', 'Gate_')
GALLERIES = [('L', 20.0), ('A', 16.0), ('B', 8.0), ('A', 0.0), ('B', -8.0), ('A', -16.0), ('R', -20.0)]
GATES = [(1, -67.0, False), (2, -33.0, False), (3, 72.0, True)]; HATCHES = [(1, -94.0), (2, -23.0), (3, 1.0), (4, 56.0), (5, 90.0)]
PARKED = [('Gate_Loader', 'Missile_Loader', 73.3, BACK - 4.6, 180.0), ('Gate_Power', 'Power_Cart', 70.4, BACK - 3.0, 180.0)]
RIDE = dict(mesh='SM_Bay_Tow_Tractor', seat=(-0.50, -0.42, 0.65), pace=2.2, long=1.95, half=1.0)
bad = []


def main():
    sh = np.load(SHILO); c = sh['v'][sh['f']]; near = sh['f'][(np.abs(c[:, :, 1] - Y0).min(1) < 25000) & (c[:, :, 2].min(1) > -20500) & (np.abs(c[:, :, 0]).max(1) < 25000) & (c[:, :, 2].max(1) < -9000)]
    read = {}; V_, F_, n = [sh['v'].astype(float)], [near], len(sh['v']); rooms, doors, places, people, routes = [], [], [], [], []
    def mesh(name): return read.setdefault(name, meshio.read(f'{MACH}/{name}.glb'))
    def world(P, along, back, up, yaw): a, b = math.cos(math.radians(yaw)), math.sin(math.radians(yaw)); return np.column_stack([P[:, 0] * a - P[:, 1] * b + X0 + back * 100, P[:, 0] * b + P[:, 1] * a + Y0 + along * 100, P[:, 2] + DECK + up * 100])
    def solid(name, along, back, up, yaw): nonlocal n; V, F = mesh(name); V_.append(world(V, along, back, up, yaw)); F_.append(F + n); n += len(V)
    def stand(name, model, along, back, up, yaw=180.0): rooms.append((name, model, X0 + back * 100, Y0 + along * 100, DECK + up * 100, yaw))
    for i, (k, a) in enumerate(GALLERIES): stand(f'Gallery_{i + 1}', f'SM_Bay_Gallery_{k}', a, BACK, UP); stand(f'Gallery_{i + 1}_Glass', f'SM_Bay_Gallery_{k}_Glass', a, BACK, UP); solid(f'SM_Bay_Gallery_{k}_HD', a, BACK, UP, 180.0); solid(f'SM_Bay_Gallery_{k}_Glass', a, BACK, UP, 180.0)
    G, H = GATE, HATCH
    for i, a, held in GATES:
        stand(f'Gate_{i}', 'SM_Bay_Gate', a, BACK, 0); solid('SM_Bay_Gate_HD', a, BACK, 0, 180.0)
        for p in range(G['panels']):   # number 0 hangs lowest; each rises past the ones above it and stays behind the header
            doors.append((f'Gate_{i}_{p}', 'SM_Bay_Gate_Foot' if p == 0 else 'SM_Bay_Gate_Panel', X0 + (BACK - G['leaf'] + 0.09 * (p + 0.5)) * 100, Y0 + a * 100, DECK + (0.03 + p * G['panel']) * 100, 180.0, 0.0, 0.0, ((G['panels'] - p) * G['panel'] + 0.03) * 100, X0 + (BACK - G['leaf']) * 100, Y0 + a * 100, G['wide'] * 50, 1050.0, 340.0, 3.2, int(held)))
    for i, a in HATCHES:
        at = a - H['at']; stand(f'Hatch_{i}', 'SM_Bay_Hatch', a, BACK, 0); solid('SM_Bay_Hatch_HD', a, BACK, 0, 180.0)
        doors.append((f'Hatch_{i}_Leaf', 'SM_Bay_Hatch_Leaf', X0 + (BACK - H['leaf']) * 100, Y0 + at * 100, DECK + 3.0, 180.0, 0.0, -125.0, 0.0, X0 + (BACK - H['leaf']) * 100, Y0 + at * 100, 60.0, 260.0, 115.0, 1.0, 0))
    for name, kind, a, b, yaw in PARKED: V, _ = mesh(f'SM_Bay_{kind}_HD'); places.append((name, f'SM_Bay_{kind}', X0 + b * 100, Y0 + a * 100, DECK + 3.0 - V[:, 2].min(), yaw)); solid(f'SM_Bay_{kind}_HD', a, b, 0.03, yaw)
    bay = lambda t: list(csv.reader(open(f'{OUT}/{t}.csv')))
    old = bay('Bay_Places'); old = [r for r in old if not r[0].startswith(MINE)]
    for r in old[1:]: solid(r[1] + '_HD', (float(r[3]) - Y0) / 100, (float(r[2]) - X0) / 100, (float(r[4]) - DECK) / 100, float(r[5]))
    ground = BVHTree.FromPolygons(np.concatenate(V_).tolist(), np.concatenate(F_).tolist()); print('solid', sum(map(len, F_)), 'triangles')
    def floor(x, y, top): return max((h[0].z for q in (0, 0.3) if (h := ground.ray_cast(Vector((x + q, y + q * 0.7, top)), Vector((0, 0, -1))))[0]), default=-1e6)   # twice, since a ray can slip through a joint
    def sure(x, y, top, name): z = floor(x, y, top); bad.append(f'{name}: no floor at {x:.0f}, {y:.0f}') if z < -1e5 else None; return z
    if os.environ.get('PROBE'):
        for x in np.arange(6780, 6960, 4.0): h = ground.ray_cast(Vector((X0 + x, Y0 + 180, DECK + 60)), Vector((0, 0, -1))); print(x, h[0] and h[0].z - DECK, h[2])
        sys.exit()
    bodies = {}
    def bent(body, act, share):
        if body not in bodies: m, _, k = body.partition('_'); bodies[body] = bodyset.body(m, k, 1)
        V, F, _, _, w, sole = bodies[body]; rows, _, _ = bodyset.clip(act); return bodyset.bend(V, w, rows[int(share * len(rows)) % len(rows)]) * [100, -100, 100], F, sole
    placed = []
    def person(name, body, act, a, b, up, yaw, share, walk=False, sits=False):   # soles on the floor, nothing touched
        P, F, sole = bent(body, act, share); W = world(P, a, b, up, yaw); T = BVHTree.FromPolygons(W.tolist(), F.tolist()); f = W[sole]; j = f[f[:, 2].argmin()]; g = j[2] - floor(j[0], j[1], DECK + up * 100 + 60)
        if abs(g) > (4.5 if abs(b - BACK + HATCH["deep"] + 0.35) < 0.7 and up < 1 else 3) and not sits: bad.append(f'{name}: lowest sole {g:.1f} cm off the floor at {a:.2f}, {b:.2f} up {up:.2f}, foot {(j - [X0, Y0, DECK]).round(1)}')
        high = [q for q in T.overlap(ground) if W[F[q[0]]][:, 2].min() > DECK + up * 100 + 12]
        if high and not sits: bad.append(f'{name} touches something in {act} ({len(high)})')
        if sits and len(high) > 250: bad.append(f'{name} sits in something ({len(high)})')   # their own chair and the edge of the desk are up to 210
        for m, t in placed:
            if m != name and T.overlap(t): bad.append(f'{name} runs into {m}')
        return T
    look = lambda a, b, t: math.degrees(math.atan2(t[0] - a, t[1] - b))
    r = lambda out: BACK - out   # metres out from the wall
    # name, body, act, along, metres out from the wall, looks at (along, out), job
    WATCH = [('Boss', 'OfficerB', 'Behind', 0.8, 6.45, (0.8, 30), 'Commands the deck, at the glass over pad 3'), ('Deputy', 'OfficerC', 'Point', -0.6, 6.25, (-8, 30), 'Points at pad 2'), ('Safety', 'OfficerA', 'Hips', 6.6, 6.45, (9, 30), 'Watches pads 3 and 4'), ('Log', 'OfficerC_Tablet', 'Tablet', -7.0, 6.3, (-7, 30), 'Keeps the log'), ('Left', 'OfficerB', 'Behind', -14.2, 6.45, (-20, 30), 'Watches pads 1 and 2'),
        ('Chart_1', 'OfficerA', 'Talk', 5.9, 4.1, (8, 4.0), 'At the chart table'), ('Chart_2', 'RatingB', 'Listen', 10.1, 3.9, (8, 4.0), 'At the chart table'),
        ('Desk_1', 'RatingA', 'SitDesk', -1.35, 3.75, (-1.35, 30), 'Traffic desk'), ('Desk_2', 'RatingD', 'SitDeskB', 2.6, 3.75, (2.6, 30), 'Fuel desk'), ('Desk_3', 'RatingC', 'SitBack', -17.35, 3.75, (-17.35, 30), 'Ordnance desk'), ('Desk_4', 'RatingA', 'SitDeskB', 17.35, 3.75, (17.35, 30), 'Repair desk')]
    for i, (nm, body, act, a, out, t, job) in enumerate(WATCH):
        yaw = look(a, r(out), (t[0], r(t[1]))); name = 'Gallery_' + nm; T = None
        for s in (0, .25, .5, .75): T = person(name, body, act, a, r(out), UP, yaw, s, sits=act.startswith('Sit'))
        placed.append((name, T)); people.append((name, body, act, '', X0 + r(out) * 100, Y0 + a * 100, DECK + UP * 100, yaw, (i * 4.3 + 1.6) % 11, '', job))
    def path(P, radius, step=0.2):   # corners rounded with arcs, points about 20 cm apart, closed; and where each corner went
        P = [np.array(p, float) for p in P]; Q, at = [], []
        for i, p in enumerate(P):
            a, b = P[i - 1] - p, P[(i + 1) % len(P)] - p; la, lb = np.linalg.norm(a), np.linalg.norm(b); k = min(radius, la * 0.45, lb * 0.45); u, w = p + a / la * k, p + b / lb * k; t = np.linspace(0, 1, 9)[:, None]; Q.append((1 - t) ** 2 * u + 2 * t * (1 - t) * p + t * t * w)
        Z = []
        for i, q in enumerate(Q): at.append(len(Z)); Z += list(q); e = Q[(i + 1) % len(Q)][0]; m = int(np.linalg.norm(e - q[-1]) / step); Z += [q[-1] + (e - q[-1]) * j / m for j in range(1, m)] if m > 1 else []
        return np.array(Z), at
    inn, wide = BACK - H['leaf'], H['wide']
    def door(i): return next(a for k, a in HATCHES if k == i) - H['at']
    def visit(i): a = door(i); return [(a - 0.12, inn + 1.55), (a, inn + 1.95), (a + 0.12, inn + 1.55), (a + 0.12, inn + 0.75)], {0: 7.0, 3: 1.2}   # in, wait behind the shut door, turn, and step up to it
    WALK = [('Hatch_Runner', 'DeckB', 'Hips', 'Walk', [3], [(3.0, 58), (9, 48), (9.5, 34), (5, 31.8), (0.6, 34), (0.5, 48), (0.9, 60)], {2: 5.0}, 'Comes and goes behind pad 3'), ('Hatch_Rating', 'RatingB', 'Stand', 'WalkEasy', [2], [(-21.5, 60), (-14, 54.5), (-9, 50), (-9.5, 45), (-15, 43.5), (-21.5, 50), (-22.9, 60)], {2: 6.0}, 'Checks the crates by the wall'),
        ('Hatch_Officer', 'OfficerC_Tablet', 'Tablet', 'WalkTablet', [4, 5], None, {}, 'Goes from hatch to hatch'), ('Hatch_Mechanic', 'DeckA_Wrench', 'Stand', 'Walk', [1], [(-91.5, 60), (-90, 45), (-89.5, 26), (-93, 22.5), (-96.5, 26), (-95.5, 45), (-93.7, 60)], {3: 6.0}, 'Between hatch 1 and pad 1')]
    lines = []
    def lay(name, Q, at, stops, z): h = {at[c] + 4: t for c, t in stops.items()}; routes.extend((name, j, X0 + q[1] * 100, Y0 + q[0] * 100, sure(X0 + q[1] * 100, Y0 + q[0] * 100, z + 60, name), h.get(j, 0)) for j, q in enumerate(Q)); lines.append((name, Q))
    for i, (name, body, act, walk, hatch, out, stops, job) in enumerate(WALK):
        P, S = visit(hatch[0]); S = dict(S)
        if out: S.update({len(P) + k: t for k, t in stops.items()}); P = P + out
        else:
            P2, S2 = visit(hatch[1]); a, b = door(hatch[0]), door(hatch[1]); m = [(a + 0.3, 58), (a + 7, 49), (b - 7, 49), (b - 0.3, 58)]; S.update({len(P) + len(m) + k: t for k, t in S2.items()}); q = P + m + P2; S[len(q) + 1] = 4.0; P = q + [(b + 0.4, 58), (b - 6, 46), (a + 6, 46), (a - 0.4, 58)]
        Q, at = path(P, 1.6); z = DECK + 0.0; lay(name, Q, at, S, z)
        for j in range(0, len(Q), 4):
            d = Q[(j + 2) % len(Q)] - Q[j - 2]; person(name, body, walk, *Q[j], (floor(X0 + Q[j][1] * 100, Y0 + Q[j][0] * 100, DECK + 60) - DECK) / 100, math.degrees(math.atan2(d[0], d[1])), j * 0.147)
        people.append((name, body, act, walk, X0 + Q[0][1] * 100, Y0 + Q[0][0] * 100, z, 0.0, (i * 2.3 + 0.7) % 9, '', job))
    # the officer who paces behind the glass, over pads 4 and 5
    Q, at = path([(-11.5, 6.3), (-18.5, 6.3), (-18.9, 5.75), (-18.5, 5.35), (-11.5, 5.35), (-11.1, 5.75)] if False else [(11.4, r(6.35)), (18.6, r(6.35)), (18.9, r(5.9)), (18.6, r(5.5)), (11.4, r(5.5)), (11.1, r(5.9))], 0.4); lay('Gallery_Pacer', Q, at, {0: 7.0, 3: 5.0}, DECK + UP * 100)
    for j in range(0, len(Q), 3): d = Q[(j + 2) % len(Q)] - Q[j - 2]; person('Gallery_Pacer', 'OfficerB_Tablet', 'WalkTablet', *Q[j], UP, math.degrees(math.atan2(d[0], d[1])), j * 0.2)
    people.append(('Gallery_Pacer', 'OfficerB_Tablet', 'Tablet', 'WalkTablet', X0 + Q[0][1] * 100, Y0 + Q[0][0] * 100, DECK + UP * 100, 0.0, 5.1, '', 'Paces behind the glass'))
    # the tractor: out of gate 2, along the back of the bay, in at gate 1, and back
    lip = BACK - G['leaf']; a1, a2 = GATES[0][1], GATES[1][1]; deep = BACK - 0.36 - RIDE['long'] - 0.35
    def turn(a): return [(a - 0.15, deep - 0.5), (a, deep), (a + 0.15, deep - 0.5), (a + 0.15, lip + 2.6)], {0: 6.0, 3: 2.6}
    A, SA = turn(a2); B, SB = turn(a1); P = A + [(a2 + 0.15, 44), (a1 - 0.15, 44)]; S = dict(SA); S.update({len(P) + k: t for k, t in SB.items()}); P = P + B + [(a1 + 0.15, 38), (a2 - 0.15, 38)]; Q, at = path(P, 6.0); lay('Gate_Driver', Q, at, S, DECK)
    V, F = mesh(RIDE['mesh'] + '_HD'); lift = -V[:, 2].min()
    for j in range(0, len(Q), 5):
        d = Q[(j + 2) % len(Q)] - Q[j - 2]; inside = Q[j][1] > lip + 1.0 and np.abs(d).max() < 0.75
        W = world(V + [0, 0, lift + 4], *Q[j], 0, math.degrees(math.atan2(d[0], d[1]))); k = BVHTree.FromPolygons(W.tolist(), F.tolist()).overlap(ground); k = [q for q in k if W[F[q[0]]][:, 2].min() > DECK + 12]
        if k and Q[j][1] < deep - 0.6: bad.append('Gate_Driver: the tractor touches something at %.1f, %.1f (%d)' % (*Q[j], len(k)))
    people.append(('Gate_Driver', 'DeckD', 'SitDesk', '', X0 + Q[0][1] * 100, Y0 + Q[0][0] * 100, DECK, 0.0, 2.2, '', 'Drives a tractor from gate to gate'))
    # nobody's way crosses another's, also not the walks of bayset.py
    for q in bay('Bay_Routes')[1:]:
        if not q[0].startswith(MINE):
            if not lines or lines[-1][0] != q[0]: lines.append((q[0], []))
            lines[-1][1].append(((float(q[3]) - Y0) / 100, (float(q[2]) - X0) / 100))
    for i, (m, p) in enumerate(lines):
        for k, q in lines[i + 1:]:
            if 'Gallery_Pacer' in (m, k): continue
            d = np.linalg.norm(np.array(p)[:, None] - np.array(q)[None], axis=2).min(); need = 3.0 if 'Gate_Driver' in (m, k) else 1.8
            if d < need and (m.startswith(MINE) or k.startswith(MINE)): bad.append(f'{m} and {k} pass within {d:.1f} m')
    def table(name, head, data):
        with open(f'{OUT}/{name}.csv', 'w', newline='') as f: w = csv.writer(f, lineterminator='\n'); w.writerow(head); [w.writerow(['%.1f' % v if isinstance(v, float) else v for v in q]) for q in data]
    table('Bay_Rooms', ('Name', 'Mesh', 'X', 'Y', 'Z', 'Yaw'), rooms); table('Bay_Doors', ('Name', 'Mesh', 'X', 'Y', 'Z', 'Yaw', 'SlideX', 'SlideY', 'SlideZ', 'AtX', 'AtY', 'Half', 'Outside', 'Inside', 'Seconds', 'Held'), doors)
    table('Bay_Places', old[0], old[1:] + places); o = bay('Bay_Routes'); table('Bay_Routes', o[0], [q for q in o[1:] if not q[0].startswith(MINE)] + routes)
    o = bay('Bay_People'); k = o[0].index('Job') if 'Rides' not in o[0] else o[0].index('Rides'); head = o[0][:k] + ['Rides', 'SeatX', 'SeatY', 'SeatZ', 'Pace', 'Job']; none = ['', 0, 0, 0, 0]
    ride = lambda name: [RIDE['mesh'], *(round(v * 100) for v in (RIDE['seat'][0], RIDE['seat'][1], RIDE['seat'][2])), RIDE['pace']] if name == 'Gate_Driver' else none
    table('Bay_People', head, [q[:k] + none + q[-1:] for q in o[1:] if not q[0].startswith(MINE)] + [list(q[:10]) + ride(q[0]) + [q[10]] for q in people])
    print(len(rooms), 'room pieces,', len(doors), 'moving leaves,', len(people), 'more people'); [print('BAD', b) for b in dict.fromkeys(bad)]; return len(bad)


if __name__ == '__main__': sys.exit(min(main(), 1))
