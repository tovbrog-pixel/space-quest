"""python3 serviceset.py <full crew folder> <light crew folder> <motion.npz> <machines folder> <Shilo as .npz in Unreal axes> <folder with the Gidon .glb files> <folder with the Bay_*.csv, changed in place> <the program made of shofar-unreal/tools/crew/service.cpp>
The 70-second service on Shilo's pad 3: who walks where, what they do there and in which order. Run it after bayset.py and bayroomset.py; it writes Bay_Service.csv (the ways), Bay_Service_Stops.csv and Bay_Service_Points.csv, and gives the crew of pad 3 their places in Bay_People.csv and Bay_Places.csv.
Then it plays the whole service with the C++ that Unreal runs and measures it against the real meshes. Exit code 1 if someone walks through something, a foot leaves the floor, a hand misses its work or the crew is slower than it should be.
Places are metres from the pad's middle: along the pads (toward pad 4, the ship's left), then toward the back wall (her tail)."""
import sys, os, csv, math, subprocess
import numpy as np
os.environ['CREW'] = sys.argv[1]; MACH, SHILO, GID, OUT, TOOL = (os.path.abspath(a) for a in sys.argv[4:9]); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import meshio, bodyset
from servicekit import LOADER, ROUND
import bpy   # brings mathutils
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.spatial.transform import Rotation as Ro
X0, Y0, PAD, SHIP = 200.0, 136000.0, -18950.0, -18740.0; RATE = 10
MOUTH, BACK, LEFT, RIGHT = 180.0, 0.0, 90.0, -90.0   # which way someone faces; left is toward pad 4
STAND, FEED = 1.88, 0.29   # the lift's middle when it is at the canopy, and how far ahead of it the welder stands
L_SPOT, R_SPOT, TURN = 2.75, -2.75, 3.3   # the loader's places beside the tail, and the radius it turns on
SPOT, HOME_L = 7.8, (L_SPOT + TURN, 7.8 + TURN)


def arc(cx, cy, r, a0, a1, n=24): return [(cx + r * math.cos(a), cy + r * math.sin(a)) for a in np.linspace(math.radians(a0), math.radians(a1), n)]
# the loader's ways, as (along, back, heading): an arc in, the same arc back out, across behind the tail, an arc in on the other side
_in = [(L_SPOT + TURN * (1 - math.sin(t)), SPOT + TURN * math.cos(t), RIGHT - math.degrees(t)) for t in np.linspace(0, math.pi / 2, 24)]
_over = [(a, SPOT + TURN, RIGHT) for a in np.linspace(HOME_L[0], R_SPOT + TURN, 20)] + [(R_SPOT + TURN * (1 - math.sin(t)), SPOT + TURN * math.cos(t), RIGHT - math.degrees(t)) for t in np.linspace(0, math.pi / 2, 24)[1:]]
WANDS = [(0.0, 20.0), (5.0, 20.6), (9.5, 20.0)]   # the marshaller's way from his post to where he waits, along and back from the pad's middle
RIDES = dict(Armorer_1=('SM_Bay_Loader', LOADER['seat'], 1.9), Mechanic_1=('SM_Bay_Access_Stand', (FEED, 0.0, 1.735), 0.36))
# name: body, role, what they are there for, stops, ways. A stop: along, back, faces, waits, works, walks on, job, stays until, sets off at, once this is done, idle seconds
S = lambda a, b, yaw, wait, work='', walk='Walk', job='', until='', go=0.0, after='', idle=0.0: dict(a=a, b=b, yaw=yaw, wait=wait, work=work or wait, walk=walk, job=job, until=until, go=go, after=after, idle=idle)
CREW = dict(
    Chief=('RatingB', 'Boss', 'Deck chief, seen from your cockpit; lets you go with a salute', [S(6.3, -11.3, -34, 'Hips', walk='WalkEasy', idle=9), S(8.9, -11.0, 0, 'Hips', walk='WalkEasy', idle=6), S(5.7, -12.2, -29, 'Hips', 'Salute', 'WalkEasy', 'Thumbs', go=2.0)], [[(7.5, -11.6)], [(7.2, -12.6)], []]),
    Electrician=('DeckC_Tablet', 'Cable', 'Plugs the cable into the nose and reads what the ship says', [S(5.6, -4.3, -30, 'Tablet'), S(0.98, -6.6, RIGHT, 'Tablet', job='Check', go=3.0)], [[], []]),
    Fueler_2=('DeckE', 'Hose', 'Carries the hose to the filler and holds it there', [S(-7.45, 7.63, LEFT, 'Hips', walk='Carry'), S(-2.22, 6.4, LEFT, 'Hold', walk='Carry', job='Fuel', go=3.5)], [[(-4.6, 7.0)], [(-4.6, 7.0)]]),
    Armorer_1=('DeckD', 'Loader', 'Drives the loader', [S(*HOME_L, RIGHT, 'SitDesk', walk=''), S(L_SPOT, SPOT, MOUTH, 'SitDesk', walk='', job='LoadLeft', go=5.0), S(*HOME_L, RIGHT, 'SitDesk', walk=''), S(R_SPOT, SPOT, MOUTH, 'SitDesk', walk='', job='LoadRight', after='Fuel')], [_in, _in[::-1], _over, _over[::-1]]),
    Armorer_2=('DeckF', '', 'Guides the rounds onto the left rails', [S(6.0, 2.6, RIGHT, 'Hips'), S(4.2, 5.2, RIGHT, 'Reach', until='LoadLeft', go=6.0)], [[], []]),
    Armorer_3=('DeckB', '', 'Guides the rounds onto the right rails', [S(-6.0, 1.7, LEFT, 'Hips'), S(-4.2, 5.2, LEFT, 'Reach', until='LoadRight', go=24.0)], [[], []]),
    Mechanic_1=('DeckE_Weld', 'Welder', 'Rides the stand to the canopy and welds what the raiders tore open', [S(2.85, -3.3, RIGHT, 'Stand', walk=''), S(STAND, -3.3, RIGHT, 'Stand', 'Weld', walk='', job='Weld', go=5.0)], [[], []]),
    Mechanic_2=('DeckA_Wrench', '', 'Walks round the nose and tightens the panels on the right side', [S(6.2, -8.8, 120, 'Wrench'), S(-1.82, -3.2, LEFT, 'WrenchUp', until='Main', go=4.0)], [[(4.6, -9.7), (0.0, -9.6), (-2.7, -7.6), (-2.6, -4.6)], [(-2.9, -4.4), (-4.4, -6.2), (-5.6, -7.4), (-3.4, -8.3), (-1.4, -10.3), (0.4, -10.7), (4.4, -10.0)]]))
bad = []


def world(P, a, b, z, yaw): c, s = math.cos(math.radians(yaw)), math.sin(math.radians(yaw)); return np.column_stack([P[:, 0] * c - P[:, 1] * s + X0 + b * 100, P[:, 0] * s + P[:, 1] * c + Y0 + a * 100, P[:, 2] + z])
def tree(V, F): return BVHTree.FromPolygons(V.tolist(), F.tolist())


def smooth(C, step=0.15):   # an open curve through the corners
    C = np.array(C, float); C = np.vstack([2 * C[0] - C[1], C, 2 * C[-1] - C[-2]]); Q = []
    for i in range(1, len(C) - 2):
        p0, p1, p2, p3 = C[i - 1:i + 3]; k = max(2, int(np.linalg.norm(p2 - p1) / step))
        for f in np.arange(k) / k: Q.append(0.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f ** 3))
    return np.array(Q + [C[-2]])


def table(name, head, data):
    with open(f'{OUT}/{name}.csv', 'w', newline='') as f: w = csv.writer(f, lineterminator='\n'); w.writerow(head); [w.writerow(['%.1f' % v if isinstance(v, float) else v for v in r]) for r in data]
def rows(name): return list(csv.DictReader(open(f'{OUT}/{name}.csv')))


def main():
    s = np.load(SHILO); c = s['v'][s['f']]; near = s['f'][(np.abs(c[:, :, 1] - Y0).min(1) < 2600) & (np.abs(c[:, :, 0] - X0).min(1) < 2600) & (c[:, :, 2].min(1) > -20500) & (c[:, :, 2].max(1) < -17500)]; ground = tree(s['v'].astype(float), near)
    V, F = meshio.read(f'{GID}/SM_Gidon_Ivory.glb'); hullV = world(V, 0, 0, SHIP, 180.0); hull = tree(hullV, F)
    def skin(a, b, h, to):   # where a level line meets the hull
        d = np.array([to[1] - b, to[0] - a, 0.0]); d /= np.linalg.norm(d); q = hull.ray_cast(Vector((X0 + b * 100, Y0 + a * 100, PAD + h * 100)), Vector(d)); return np.array(q[0]) if q[0] else None
    # --- what the pad's crew stands on and carries things from
    cart = (-9.2, 6.6, -15.3); right = lambda y: (math.sin(math.radians(y + 90)), math.cos(math.radians(y + 90))); ahead = lambda y: (math.sin(math.radians(y)), math.cos(math.radians(y))); off = lambda p, r, f: (p[0] + right(p[2])[0] * r + ahead(p[2])[0] * f, p[1] + right(p[2])[1] * r + ahead(p[2])[1] * f)
    reel = off(cart, 1.38, 0.55); places = [r for r in rows('Bay_Places') if r['Name'] not in ('Missile_Loader_1', 'Access_Stand_1')]; power = next(r for r in places if r['Name'] == 'Power_Cart_1'); pc = ((float(power['Y']) - Y0) / 100, (float(power['X']) - X0) / 100, float(power['Yaw'])); box = off(pc, 0.3, 1.08)
    for r in places:
        if r['Name'] == 'Fuel_Cart_1': r['Yaw'] = '%.1f' % cart[2]; r['X'], r['Y'] = '%.1f' % (X0 + cart[1] * 100), '%.1f' % (Y0 + cart[0] * 100)
        if r['Name'] == 'Cone_4': r['X'], r['Y'] = '%.1f' % (X0 + 1160), '%.1f' % (Y0 + 930)   # out of the loader's way
    filler, port, seam = skin(-2.3, 6.4, 1.63, (0, 6.4)), skin(1.5, -6.6, 1.72, (0, -6.6)), skin(1.6, -3.3, 2.80, (0, -3.3)); print('filler', (filler - [X0, Y0, PAD]).round(1), 'port', (port - [X0, Y0, PAD]).round(1), 'seam', (seam - [X0, Y0, PAD]).round(1))
    pt = lambda a, b, h: (X0 + b * 100, Y0 + a * 100, PAD + h * 100); points = dict(Pad=pt(0, 0, 0), Filler=filler, Reel=pt(*reel, 1.05), Port=port, Box=pt(*box, 0.95), Seam=seam, Rail0=pt(2.95, 4.0, 2.30), Rail1=pt(2.25, 4.3, 2.35), Rail2=pt(-2.95, 4.0, 2.30), Rail3=pt(-2.25, 4.3, 2.35))
    table('Bay_Service_Points', ('Name', 'X', 'Y', 'Z'), [(k, *map(float, v)) for k, v in points.items()])
    # --- the ways and the stops
    way, stop = [], []
    for name, (body, role, job, stops, legs) in CREW.items():
        drive = RIDES.get(name, (0, 0, 0.0))[2]
        for i, (q, corners) in enumerate(zip(stops, legs)):
            n = stops[(i + 1) % len(stops)]; pts = corners if corners and len(corners[0]) == 3 else [(*p, q['yaw']) if drive else p for p in smooth([(q['a'], q['b']), *corners, (n['a'], n['b'])])]
            way += [(name, i, X0 + p[1] * 100, Y0 + p[0] * 100, PAD, float(p[2]) if drive else 0.0) for p in pts]
            stop.append((name, role, '%.2f' % drive, q['wait'], q['work'], q['walk'], float(q['yaw']), q['job'], q['until'], q['go'], q['after'], q['idle']))
    table('Bay_Service', ('Worker', 'Leg', 'X', 'Y', 'Z', 'Yaw'), way); table('Bay_Service_Stops', ('Worker', 'Role', 'Drive', 'Wait', 'Work', 'Walk', 'Yaw', 'Job', 'Until', 'Go', 'GoAfter', 'Idle'), stop)
    people = rows('Bay_People'); head = list(people[0])
    for r in people:
        if r['Name'] == 'Fueler_1': p = off(cart, 2.05, -1.25); r['X'], r['Y'] = '%.1f' % (X0 + p[1] * 100), '%.1f' % (Y0 + p[0] * 100); r['Yaw'] = '%.1f' % (cart[2] - 90)
        if r['Name'] in CREW:
            body, role, job, stops, _ = CREW[r['Name']]; q = stops[0]; ride = RIDES.get(r['Name']); r.update(Body=body, Rest=q['wait'], Walk='', X='%.1f' % (X0 + q['b'] * 100), Y='%.1f' % (Y0 + q['a'] * 100), Z='%.1f' % PAD, Yaw='%.1f' % q['yaw'], Job=job, Rides=ride[0] if ride else '', Pace='0')
            r.update(dict(zip(('SeatX', 'SeatY', 'SeatZ'), ['%.1f' % (v * 100) for v in ride[1]] if ride else '000')))
    table('Bay_People', head, [[r[k] for k in head] for r in people]); table('Bay_Places', list(places[0]), [list(r.values()) for r in places]); ro = rows('Bay_Routes'); table('Bay_Routes', list(ro[0]), [list(r.values()) for r in ro if r['Name'] not in CREW and r['Name'] != 'Marshaller'] + [['Marshaller', str(i), *('%.1f' % v for v in (X0 + b * 100, Y0 + a * 100, float(next(r['Z'] for r in people if r['Name'] == 'Marshaller')))), '0'] for i, (a, b) in enumerate(WANDS)])
    if '--write' in sys.argv: return 0

    # --- play it and measure
    names = list(CREW); nb = len(bodyset.KEEP); folk_ = 53 + len(names) * (8 + 7 * nb); width = folk_ + 2 * 78
    def play(*a, seconds=95): out = '/tmp/service.bin'; subprocess.run([TOOL, OUT, out, str(seconds), str(RATE), *map(str, a)], check=True); return np.fromfile(out, 'f4').reshape(-1, width)
    D = play(30, 0.3, 15); W = D[:, 53:folk_].reshape(len(D), len(names), 8 + 7 * nb)
    def when(col): k = np.nonzero(D[:, col] > 0.5)[0]; return D[k[0], 0] - 3.0 if len(k) else None
    print('seconds after the crew starts:', {n: when(10 + i) for i, n in enumerate(('', 'Check', 'Fuel', 'LoadLeft', 'LoadRight', 'Weld', 'Main', 'Thumbs')) if n}); end = when(17)
    if end is None or not 58 <= end <= 74: bad.append(f'the full service takes {end} s')
    solid = []
    for r in places:
        if abs(float(r['Y']) - Y0) < 2200 and abs(float(r['X']) - X0) < 2000: v, f = meshio.read(f'{MACH}/{r["Mesh"]}_HD.glb'); solid.append((r['Name'], tree(world(v, (float(r['Y']) - Y0) / 100, (float(r['X']) - X0) / 100, float(r['Z']), float(r['Yaw'])), f)))
    body = {n: bodyset.body(*(CREW[n][0].partition('_')[0::2]), 1) for n in names}; ride = {n: meshio.read(f'{MACH}/{m}_HD.glb') for n, (m, _, _) in RIDES.items()}
    parts = {k: meshio.read(f'{MACH}/SM_Bay_{k}_HD.glb') for k in ('Loader_Mid', 'Loader_Cradle', 'Missile')}; low = {n: -v[:, 2].min() for n, (v, f) in ride.items()}
    for r in people:   # the ones who only stand there
        if r['Name'] in ('Fueler_1',): b = bodyset.body(*(r['Body'].partition('_')[0::2]), 1); q, _, _ = bodyset.clip(r['Rest']); v = bodyset.bend(b[0], b[4], q[0]) * [100, -100, 100]; solid.append((r['Name'], tree(world(v, (float(r['Y']) - Y0) / 100, (float(r['X']) - X0) / 100, PAD, float(r['Yaw'])), b[1])))
    route = {}; [route.setdefault(r['Name'], []).append((float(r['X']), float(r['Y']))) for r in ro if r['Name'] not in CREW]
    def folk(i, n, f):   # someone in the level at frame f, with what they ride
        d = W[f, i]; T = d[8:].reshape(nb, 7).astype(float); Vb, Fb, _, _, w, sole = body[n]; P = np.zeros_like(Vb); G = Ro.from_quat(T[:, 3:]).as_matrix()
        for j, b in enumerate(bodyset.KEEP): k = w[:, bodyset.ORDER.index(b)]; u = k > 1e-4; P[u] += k[u, None] * ((Vb[u] - bodyset.H[b]) @ G[j].T + T[j, :3])
        P = P * [100, -100, 100]; seat = np.array(RIDES[n][1]) * 100 if n in RIDES else np.zeros(3); a, b = (d[1] * 100 - Y0) / 100, (d[0] * 100 - X0) / 100; return world(P + seat, a, b, PAD, d[3]), Fb, sole, (a, b, d[3])
    worst = dict(sole=0.0); reachF, reachC, reachW, seen = [], [], [], {}
    def says(text, f): seen.setdefault(text, []).append(D[f, 0] - 3)
    for f in range(0, len(D), 4):
        things = []
        for i, n in enumerate(names):
            P, Fb, sole, (a, b, yaw) = folk(i, n, f); T = tree(P, Fb); mine = [('', T)]
            if n in RIDES:
                v, k = ride[n]; mine.append((' (ride)', tree(world(v + [0, 0, low[n]], a, b, PAD, yaw), k)))
                if n == 'Armorer_1':
                    for part, up in (('Loader_Mid', 0.5), ('Loader_Cradle', 1.0)): v, k = parts[part]; mine.append((f' ({part})', tree(world(v, a, b, PAD + D[f, 18] * up * 100, yaw), k)))
                    v, k = parts['Missile']
                    for m in range(4): q = D[f, 19 + 4 * m:23 + 4 * m]; mine.append((f' (round {m})', tree(world(v, (q[2] * 100 - Y0) / 100, (q[1] * 100 - X0) / 100, q[3] * 100, yaw if q[0] < 1 else 180.0), k)))
            else:
                L = P[sole]; g = L[:, 2].min() - PAD; worst['sole'] = max(worst['sole'], abs(g)); says(f'{n}: soles off the floor', f) if abs(g) > 3.5 else None
                h = ground.ray_cast(Vector((L[L[:, 2].argmin()][0], L[L[:, 2].argmin()][1], PAD + 60)), Vector((0, 0, -1)))[0]; says(f'{n}: no pad underfoot', f) if h is None or abs(h.z - PAD) > 3 else None
            for tag, t in mine:
                k = t.overlap(hull)
                if k and os.environ.get('WHERE'): q = np.array([hullV[F[j]].mean(0) for _, j in k]); print(n, tag, D[f, 0] - 3, len(k), (q.mean(0) - [X0, Y0, PAD]).round())
                k = [] if n == 'Mechanic_1' and D[f, 6] + D[max(f - 14, 0):f + 15, 6].sum() > 0 and len(k) < 40 else k   # the welder's left hand leans on the hull
                if k and not (tag.startswith(' (round') and D[f, 19 + 4 * int(tag[8])] > 0.35): says(f'{n}{tag} touches the ship', f)
                for m, q in solid:
                    if t.overlap(q): says(f'{n}{tag} touches {m}', f)
                for m, q in things:
                    if t.overlap(q): says(f'{n}{tag} touches {m}', f)
            things += [(n + tag, t) for tag, t in mine]
            for m, r in route.items():   # those who go round and round could be anywhere on their way
                d = np.hypot(*(np.array(r) - [X0 + b * 100, Y0 + a * 100]).T).min() / 100; need = (0.75 if m.startswith('Push') else 0.6) + (1.0 if n == 'Armorer_1' else 0)
                if d < need: says(f'{n} comes within {d:.1f} m of the way of {m}', f)
        hose, cable, weld = (D[f, 35 + 6 * j:41 + 6 * j].reshape(2, 3).astype(float) * 100 for j in range(3))
        if D[f, 8] > 0.99: reachF.append(np.linalg.norm(hose.mean(0) - filler))
        if 0.01 < D[f, 9] < 0.5: reachC.append(np.linalg.norm(cable[1] - port))
        if D[f, 6] > 0.5: reachW.append(np.linalg.norm(weld[1] + [0, 0, RIDES['Mechanic_1'][1][2] * 100] - seam) if False else np.hypot(weld[1][0] - seam[0], weld[1][1] - RIDES['Mechanic_1'][1][0] * 100 - seam[1]))
    [bad.append(f'{t} at ' + ', '.join('%.1f' % v for v in q[:6])) for t, q in seen.items()]
    print('soles at most %.1f cm off the floor' % worst['sole']); [print(k, 'hand to its work: %.0f to %.0f cm' % (min(v), max(v)) if v else 'NEVER') for k, v in (('coupling', reachF), ('plug', reachC), ('torch', reachW))]
    # --- leaving early, at every fifth second
    slow = []
    for out in range(4, 76, 3):
        E = play(30, 0.3, 15, out, seconds=out + 25); k = np.nonzero((E[:, 0] > out) & (E[:, 1] > 0))[0]; slow.append(E[k[0], 0] - out if len(k) else 99)
    print('seconds until the ship may lift, for each time of leaving:', [round(float(v), 1) for v in slow]); bad.append('leaving early takes %.1f s' % max(slow)) if max(slow) > 11 else None
    [print('BAD', b) for b in dict.fromkeys(bad)]; return len(bad)


if __name__ == '__main__': sys.exit(min(main(), 1))
