"""python3 bayset.py <full crew folder> <light crew folder> <motion.npz> <machines folder> <Shilo as .npz in Unreal axes> <folder with the Gidon .glb files> <out folder>
The crewed bay round Shilo's pad 3 for Unreal: who stands and walks where, and every machine. It writes Bay_Places.csv, Bay_People.csv and Bay_Routes.csv.
Places are metres from the middle of pad 3: the first number runs along the pads (toward pad 4), the second toward the back wall. The ship's nose points to the mouth, so her right hand is minus.
Exit code 1 if a foot, a wheel or a clearance fails."""
import sys, os, math, csv, shutil
import numpy as np
os.environ['CREW'] = sys.argv[1]; MACH, SHILO, GID, OUT = (os.path.abspath(a) for a in sys.argv[4:8]); os.makedirs(OUT, exist_ok=True); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import glb, meshio, bodyset
import bpy   # brings mathutils
from mathutils import Vector
from mathutils.bvhtree import BVHTree
X0, Y0 = 200.0, 136000.0   # pad 3 in Unreal, cm
P2, P1, P4, P5 = -48.0, -96.0, 48.0, 96.0
# machine, along, back, looks at (along, back)
MACHINES = [('Missile_Loader', 5.7, 6.9, (5.7, 0)), ('Fuel_Cart', -9.2, 6.6, (-7.4, 0)), ('Power_Cart', 6.4, -2.6, (4.6, -6.0)), ('Access_Stand', 2.85, -4.3, (0, -4.3)), ('Service_Arm', -7.9, 0.6, (0, 0.6)), ('Service_Arm', 9.4, 1.6, (0, 1.6)),
    ('Tool_Chest', 7.2, -9.4, (10.2, -11.6)), ('Tool_Chest', -6.6, -5.4, (-10.6, -7.4)), ('Work_Light', -12.4, 1.0, (0, 1.0)), ('Work_Light', -5.0, -9.4, (0, -4.0)), ('Work_Light', -4.6, 11.6, (0, 4.0)), ('Crate', -13.2, 3.6, (-13, 0)), ('Crate', 10.6, 7.6, (11.2, 0)), ('Crate', 9.4, 9.0, (10.4, 0)),
    ('Tow_Tractor', 21.5, 9.0, (21.5, -20))] + [('Cone', x, y, (0, 0)) for x, y in ((-7.2, 9.9), (-11.4, 7.6), (-6.4, 3.4), (7.7, 9.8), (-6.4, -2.0), (8.0, 3.3))] + [
    ('Power_Cart', P2 + 6.2, -4.0, (P2, -8)), ('Service_Arm', P2 - 7.9, 2.0, (P2, 2)), ('Tool_Chest', P2 - 6.4, -5.6, (P2 - 10, -8)), ('Work_Light', P2 + 11.5, 2.0, (P2, 0)), ('Fuel_Cart', P4 - 9.5, 4.0, (P4 - 9.5, -20)), ('Crate', P4 + 5.0, 3.0, (P4, 40)), ('Crate', P4 + 5.2, 4.7, (P4 + 1, 40)), ('Trolley', P4 + 2.6, 1.6, (P4, 0)),
    ('Power_Cart', P1 + 6.0, 2.0, (P1, -4)), ('Access_Stand', P1 + 2.85, -4.3, (P1, -4.3)), ('Tool_Chest', P1 - 6.0, -5.0, (P1 - 9, -8)), ('Power_Cart', P5 - 6.0, 2.0, (P5, -4)), ('Access_Stand', P5 - 2.85, -4.3, (P5, -4.3)), ('Tow_Tractor', -24.0, 30.0, (-60, 31)), ('Missile_Loader', 27.0, 31.0, (60, 32)), ('Tow_Tractor', 72.0, -19.0, (80, -40))]
# name, body, what they do, along, back, looks at, what they are there for
PEOPLE = [('Marshaller', 'DeckF_Wands', 'Signal', 0, 20.0, (0, 0), 'Marshaller, a wand in each hand, behind the pad and facing the ship as it comes in'), ('Electrician', 'DeckC_Tablet', 'Tablet', 7.7, -4.6, (6.4, -2.6), 'Reads the power cart'), ('Fueler_1', 'DeckA', 'Controls', -7.2, 6.6, (-9.2, 6.0), 'Works the fuel cart'), ('Fueler_2', 'DeckE', 'Point', -4.6, 7.6, (-1.0, 6.0), 'Points out the filler'),
    ('Armorer_1', 'DeckD', 'Controls', 5.7, 10.2, (5.7, 0), 'Drives the loader'), ('Armorer_2', 'DeckF', 'Point', 5.0, 1.9, (2.9, 4.2), 'Guides the loader to the left rails'), ('Armorer_3', 'DeckB', 'Hips', 7.9, 5.4, (3, 4.5), 'Waits for the round'), ('Mechanic_1', 'DeckE_Wrench', 'Wrench', 2.75, -4.3, (0, -4.3), 'On the stand beside the canopy'), ('Mechanic_2', 'DeckA_Wrench', 'Wrench', 6.2, -8.8, (7.2, -9.4), 'Works at the tool chest'),
    ('Two_Chief', 'RatingB', 'Hips', P2 + 5.0, -11.4, (P2, -4), ''), ('Two_Electrician', 'DeckC_Tablet', 'Tablet', P2 + 7.7, -6.0, (P2 + 6.2, -4.0), ''), ('Two_Mechanic', 'DeckA_Wrench', 'Wrench', P2 - 5.35, -5.0, (P2 - 6.4, -5.6), ''), ('Two_Armorer', 'DeckE', 'Point', P2 + 4.8, 2.6, (P2 + 2.9, 4.2), ''), ('Two_Officer', 'OfficerA', 'Talk', P2 + 6.4, -10.6, (P2 + 5.0, -11.4), ''),
    ('Alert1_Mechanic', 'DeckE_Wrench', 'Wrench', P1 + 2.75, -4.3, (P1, -4.3), ''), ('Alert1_Talk', 'OfficerA', 'Talk', P1 + 7.4, -8.0, (P1 + 8.6, -7.2), ''), ('Alert1_Listen', 'RatingA', 'Listen', P1 + 8.6, -7.2, (P1 + 7.4, -8.0), ''), ('Alert1_Tablet', 'OfficerC_Tablet', 'Tablet', P1 - 5.6, -10.5, (P1, -3), ''),
    ('Alert5_Mechanic', 'DeckE_Wrench', 'Wrench', P5 - 2.75, -4.3, (P5, -4.3), ''), ('Alert5_Hips', 'DeckB', 'Hips', P5 - 6.6, -8.6, (P5, -3), ''), ('Alert5_Tablet', 'OfficerC_Tablet', 'Tablet', P5 + 5.2, -10.8, (P5, -3), ''), ('Pad4_Talk', 'OfficerA', 'TalkMore', P4 - 5.6, -7.0, (P4 - 4.5, -7.9), ''), ('Pad4_Listen', 'RatingA', 'Listen', P4 - 4.5, -7.9, (P4 - 5.6, -7.0), ''), ('Pad4_Stand', 'DeckD', 'Stand', P4 - 6.8, 3.0, (P4 + 2, -4), ''), ('Lane_Driver', 'DeckD', 'Stand', -21.4, 28.0, (-24, 30), '')]
# name, body, at stops, walking, corners of a closed walk (along, back), stops (corner, seconds), pushes, job
WALKERS = [('Chief', 'RatingB', 'Hips', 'WalkEasy', [(4.7, -10.7), (4.8, -12.5), (6.8, -12.3), (8.9, -11.0), (9.2, -10.3), (7.2, -10.9)], [(0, 9), (3, 6)], '', 'Deck chief, seen from your cockpit'),
    ('Push_1', 'DeckB', 'PushRest', 'Push', [(9.9, -5.6), (9.9, -2.4), (11.3, -0.9), (13.0, -2.0), (13.2, -5.0), (11.6, -7.0)], [(1, 8)], 'Trolley', 'Pushes a trolley round the left side'), ('Push_2', 'DeckC', 'PushRest', 'Push', [(-8.6, -10.0), (-10.2, -8.6), (-11.0, -6.2), (-10.0, -4.2), (-8.3, -6.0), (-7.5, -8.6)], [(3, 7)], 'Trolley', 'Pushes a trolley round the right side'),
    ('Lane_1', 'RatingA', 'Stand', 'Walk', [(-15, -20.6), (0, -20.2), (15, -20.6), (17, -22.6), (15, -24.4), (0, -24.8), (-15, -24.4), (-17, -22.6)], [(1, 4)], '', 'Crosses the deck ahead of you'), ('Lane_2', 'DeckF', 'Stand', 'Walk', [(-14, 25.0), (0, 24.6), (14, 25.0), (15.6, 26.9), (14, 28.7), (0, 28.9), (-14, 28.7), (-15.6, 26.9)], [(2, 5)], '', ''),
    ('Lane_3', 'OfficerC_Tablet', 'Tablet', 'WalkTablet', [(22.2, -17), (23.2, -6), (23.2, 2), (24.8, 3.4), (26.2, 2), (26.0, -6), (25.4, -17), (23.8, -18.6)], [(1, 6)], '', ''), ('Lane_4', 'DeckD', 'Stand', 'WalkEasy', [(-25.8, -14), (-24.9, 0), (-25.6, 10), (-24.1, 11.6), (-22.6, 10), (-23.1, 0), (-22.4, -14), (-24.1, -15.6)], [(5, 5)], '', '')]
bad = []


def yaw_to(x, y, t): return math.degrees(math.atan2(t[0] - x, t[1] - y))   # Unreal: +X runs to the back wall, +Y along the pads
def world(P, x, y, z, yaw): c, s = math.cos(math.radians(yaw)), math.sin(math.radians(yaw)); return np.column_stack([P[:, 0] * c - P[:, 1] * s + X0 + y * 100, P[:, 0] * s + P[:, 1] * c + Y0 + x * 100, P[:, 2] + z])
def tree(V, F): return BVHTree.FromPolygons(V.tolist(), F.tolist())


def person(body, act, share=0.0):
    """Points, faces and soles of someone at a share of their motion, in Unreal axes, cm."""
    if body not in BODY: n, _, k = body.partition('_'); BODY[body] = bodyset.body(n, k, 1)
    V, F, _, _, w, sole = BODY[body]; rows, _, _ = bodyset.clip(act); return bodyset.bend(V, w, rows[int(share * len(rows)) % len(rows)]) * [100, -100, 100], F, sole


BODY = {}


def smoothed(C, step=0.2):   # a closed curve through the corners, points 20 cm apart
    C = np.array(C, float); n = len(C); Q = []; at = []
    for i in range(n):
        p0, p1, p2, p3 = C[i - 1], C[i], C[(i + 1) % n], C[(i + 2) % n]; at.append(len(Q)); k = max(2, int(np.linalg.norm(p2 - p1) / step))
        for f in np.arange(k) / k: Q.append(0.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3))
    return np.array(Q), at


def floor(T, x, y, top): h = T.ray_cast(Vector((x, y, top)), Vector((0, 0, -1))); return h[0].z if h[0] else None


def main():
    s = np.load(SHILO); near = s['f'][(np.abs(s['v'][s['f']][:, :, 0]).max(1) < 25000) & (s['v'][s['f']][:, :, 2].min(1) > -20500) & (s['v'][s['f']][:, :, 2].max(1) < -8000)]; ground = tree(s['v'], near); rows, solid, made = [], [], {}
    seen = {}
    ships = []
    for n, x, z in (('SM_Gidon_Ivory', 0, -18740), ('SM_Gidon_Wingman_Ivory', P2, -18780), ('SM_Gidon_Navy_Ivory', P1, -18780), ('SM_Gidon_Navy_Ivory', P5, -18780)): V, F = meshio.read(f'{GID}/{n}.glb'); ships.append(tree(world(V, x, 0, z, 180.0), F))
    lane = 362 + 40
    for kind, x, y, look in MACHINES:
        name = kind + '_%d' % seen.setdefault(kind, 1); seen[kind] += 1; V, F = made.setdefault(kind, meshio.read(f'{MACH}/SM_Bay_{kind}_HD.glb'))
        yaw = yaw_to(x, y, look)
        P = world(V, x, y, 0, yaw); low = P[P[:, 2] < P[:, 2].min() + 3.0]; hs = np.array([h if (h := floor(ground, a, b, -18800)) is not None else np.nan for a, b in low[:, :2]]); z = np.nanmax(hs); P[:, 2] += z - P[:, 2].min(); gap = (P[:, 2].min() - hs); solid.append((name, tree(P, F), P, F)); check(name, gap, P, ships, lane, F); rows.append((name, f'SM_Bay_{kind}', X0 + y * 100, Y0 + x * 100, z - V[:, 2].min(), yaw))
    allm = np.concatenate([q[2] for q in solid]); o = np.cumsum([0] + [len(q[2]) for q in solid]); stands = tree(np.concatenate([allm, s['v']]), np.concatenate([q[3] + i for q, i in zip(solid, o)] + [near + len(allm)])); people = []; crew_rows = []; route_rows = []
    def feet(name, S, local, under, top, swing):   # toe half and heel half of each foot against what lies below it
        left = local[:, 1] < 0; gap = []
        for foot in (left, ~left):
            f = local[foot]; mid = (f[:, 0].min() + f[:, 0].max()) / 2
            for half in (f[:, 0] >= mid, f[:, 0] < mid): k = S[foot][half]; j = k[k[:, 2].argmin()]; h = floor(under, j[0], j[1], top); gap.append(j[2] - h if h is not None else 999)
        g = np.array(gap); return np.array([g[np.abs(g).argmin()]]) if swing else g
    def hits(name, T, but=()):
        for n, t, _, _ in solid:
            k = len(T.overlap(t)); bad.append(f'{name} runs into {n} ({k})') if k and not n.startswith(but or '-') else None
        for n, t in people: bad.append(f'{name} runs into {n}') if n != name and T.overlap(t) else None
    for i, (name, body, act, x, y, look, job) in enumerate(PEOPLE):
        yaw = yaw_to(x, y, look); up = act == 'Wrench' and abs(y + 4.3) < 0.01; under = stands if up else ground; base = floor(under, X0 + y * 100, Y0 + x * 100, -18640 if up else -18800); first = None
        for share in (0.0, 0.2, 0.4, 0.6, 0.8):
            V, F, sole = person(body, act, share); P = world(V, x, y, base, yaw); g = feet(name, P[sole], V[sole], under, base + 120, False); T = tree(P, F); hits(name, T, 'Access' if up else ()); first = first or T
            check(name, g, P, ships, lane, F) if share in (0.0, 0.4) else bad.append(f'{name}: soles %s' % g.round(1)) if np.abs(g).max() > 3 else None
        people.append((name, first)); crew_rows.append((name, body, act, '', X0 + y * 100, Y0 + x * 100, base, yaw, (i * 3.7) % 11, '', job))
    cart = made['Trolley']; lines = []
    for i, (name, body, act, walk, corners, stops, pushes, job) in enumerate(WALKERS):
        Q, at = smoothed(corners); lines.append((name, Q)); n = len(Q); zs = np.array([floor(ground, X0 + y * 100, Y0 + x * 100, -18800) for x, y in Q]); at_stop = {at[c]: t for c, t in stops}
        if np.ptp(zs) > 3: bad.append(f'{name}: the floor changes by %.0f cm along the walk' % np.ptp(zs))
        for j in range(0, n, 3):
            d = Q[(j + 2) % n] - Q[j - 2]; yaw = math.degrees(math.atan2(d[0], d[1])); V, F, sole = person(body, walk, j * 0.147); P = world(V, *Q[j], zs[j], yaw); T = tree(P, F); hits(name, T); g = feet(name, P[sole], V[sole], ground, zs[j] + 120, True); bad.append(f'{name}: soles %s at %d' % (g.round(1), j)) if np.abs(g).max() > 3 else None
            if any(T.overlap(q) for q in ships): bad.append(f'{name} walks into a ship')
            if pushes: C = world(cart[0] + [113, 0, 0], *Q[j], zs[j], yaw); T = tree(C, cart[1]); hits(name + "'s trolley", T); low = C[C[:, 2] < C[:, 2].min() + 1]; h = [floor(ground, a, b, zs[j] + 120) for a, b in low[::9, :2]]; bad.append(f"{name}'s trolley leaves the floor") if max(abs(zs[j] - v) for v in h) > 3 else None
        crew_rows.append((name, body, act, walk, X0 + Q[0, 1] * 100, Y0 + Q[0, 0] * 100, zs[0], 0, (i * 2.9) % 7, 'SM_Bay_' + pushes if pushes else '', job)); route_rows += [(name, j, X0 + Q[j, 1] * 100, Y0 + Q[j, 0] * 100, zs[j], at_stop.get(j, 0)) for j in range(n)]
    for i, (a, p) in enumerate(lines):
        for b, q in lines[i + 1:]:
            d = np.linalg.norm(p[:, None] - q[None], axis=2).min(); bad.append(f'{a} and {b} pass within %.1f m' % d) if d < 2.2 else None
    def table(name, head, data):
        with open(f'{OUT}/{name}.csv', 'w', newline='') as f: w = csv.writer(f, lineterminator='\n'); w.writerow(head); [w.writerow(['%.1f' % v if isinstance(v, float) else v for v in r]) for r in data]
    table('Bay_Places', ('Name', 'Mesh', 'X', 'Y', 'Z', 'Yaw'), [r[:6] for r in rows]); table('Bay_People', ('Name', 'Body', 'Rest', 'Walk', 'X', 'Y', 'Z', 'Yaw', 'Start', 'Pushes', 'Job'), crew_rows); table('Bay_Routes', ('Name', 'Index', 'X', 'Y', 'Z', 'Stop'), route_rows)
    print(len(rows), 'machines;', len(PEOPLE), 'people on their spots,', len(WALKERS), 'walking', sum(len(q) for _, q in lines) * 0.2, 'm of routes'); [print('BAD', b) for b in dict.fromkeys(bad)]; return len(bad)


def check(name, gap, P, ships, lane, F):
    if np.isnan(gap).any() or np.abs(gap).max() > 3.0: bad.append(f'{name} stands %s cm off the floor' % np.round(gap, 1).tolist()[:8])
    T = tree(P, F)
    for i, s in enumerate(ships):
        if T.overlap(s): bad.append(f'{name} touches ship {i}'); continue
        d = min((s.find_nearest(Vector(p), 60.0)[3] or 60.0 for p in P[::7])); over = any(s.ray_cast(Vector(p), Vector((0, 0, -1)), 700.0)[0] is not None for p in P[::5])
        if d < 25: bad.append(f'{name} is %.0f cm from ship {i}' % d)
        if over: bad.append(f'{name} hangs over ship {i}, which lifts off through it')
    if ((np.abs(P[:, 1] - Y0) < lane) & (P[:, 0] < X0 - 780) & (P[:, 0] > X0 - 9000)).any(): bad.append(f'{name} stands in the way out')


if __name__ == '__main__': sys.exit(min(main(), 1))
