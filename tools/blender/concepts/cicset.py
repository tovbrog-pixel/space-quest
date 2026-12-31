"""python3 cicset.py <ship> <out Bay folder>   who stands, sits and walks in a ship's command center: <Ship>_People.csv, <Ship>_Routes.csv and <Ship>_Lamps.csv for AShofarBayCrew (Unreal axes, cm, from the ship's middle).
Stops with an error if a sole is off the floor, somebody stands in a desk, or a walker's way is not clear."""
import sys, os, csv, math; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from gamekit import *; import cicroom as CR
from embreex import rtcore_scene as RS; from embreex.mesh_construction import TriangleMesh
def loops(kind):   # walkers: (body, points in the room, stops: share of the way -> seconds)
    t = np.linspace(0, 2 * np.pi, 400, endpoint=False); g = lambda v, a: np.sign(v) * np.abs(v) ** (2 / 3) * a; oval = lambda a, b, z: np.c_[g(np.cos(t), a), z + g(np.sin(t), b)]
    def lane(x0, x1, z, w=.36): a = np.linspace(x0, x1, 120); e = np.linspace(-np.pi / 2, np.pi / 2, 9)[1:-1]; return np.r_[np.c_[a, np.full(120, z - w)], np.c_[x1 + w * np.cos(e), z + w * np.sin(e)], np.c_[a[::-1], np.full(120, z + w)], np.c_[x0 - w * np.cos(e), z - w * np.sin(e)]]
    return dict(grand=[('OfficerB_Tablet', oval(9.6, 6.3, -1.5), {0: 6, .3: 5, .55: 8, .8: 4}), ('RatingC', lane(-14, 14, 9.0), {0: 5, .5: 7}), ('RatingD_Tablet', lane(-15, 15, -11.2), {0: 7, .5: 5})], big=[('OfficerB_Tablet', oval(7.0, 5.1, -1.2), {0: 6, .3: 5, .55: 8, .8: 4}), ('RatingC', lane(-9.5, 9.5, 6.65), {0: 5, .5: 7}), ('RatingD_Tablet', lane(-8, 8, -9.4), {0: 7, .5: 5})], cruiser=[('OfficerB_Tablet', oval(4.4, 3.3, -.8), {0: 6, .5: 8})], small=[], raid=[], civil=[])[kind]
def even(P, d=.17): Q = np.r_[P, P[:1]]; L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]; n = int(L[-1] / d); s = np.arange(n) * L[-1] / n; return np.c_[np.interp(s, L, Q[:, 0]), np.interp(s, L, Q[:, 1])]
def crew(kind, front, tag, pose, deck):
    """pose(x, y, z) -> ship metres in glb axes; returns tables"""
    A = CR.room(kind, front, 0); sc = RS.EmbreeScene(); TriangleMesh(sc, A[..., :3].astype('f4')); ray = lambda o, d, far: np.minimum(sc.run(np.array(o, 'f4').reshape(-1, 3), np.array(d, 'f4').reshape(-1, 3), query='DISTANCE'), far)
    people, routes, bad, count, rg, used = [], [], [], {}, np.random.default_rng(6), set(); W = [(b, even(P), st) for b, P, st in loops(kind)]; ue = lambda x, z: np.array(pose(x, 0, z))[[0, 2, 1]] * 100
    def row(body, rest, walk, x, z, fx, fz, start):
        n = body.split('_')[0]; count[n] = count.get(n, 0) + 1; a, b = ue(x, z), ue(x + fx, z + fz); yw = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])); start = next(v for v in (start + .4 * i for i in range(99)) if (rest, walk, round(v, 1)) not in used); used.add((rest, walk, round(start, 1))); people.append((f'{tag}_{n}_{count[n]}', body, rest, walk, *a.round(1), round(yw, 1), round(start, 1), round(rg.uniform(.88, 1.06), 2), '', 'Has the bridge' if body in ('Captain', 'RaiderBoss', 'CivilSkipper') else 'On watch')); return people[-1][0]
    fixed = CR.places(kind, front)
    for b, p, x, z, fx, fz, s in fixed:
        nm = row(b, p, '', x, z, fx, fz, s + rg.uniform(0, 1)); sit = p.startswith('Sit')
        if not sit: f = ray([[x, 1.2, z]], [[0, -1, 0]], 3)[0] - 1.2; abs(f) > .03 and bad.append(f'{nm}: floor {f:.2f} m from the soles'); d = min(ray([[x, h, z]] * 24, [[math.cos(q), 0, math.sin(q)] for q in np.linspace(0, 6.28, 24)], 9).min() for h in (.3, .9, 1.4)); d < .20 and bad.append(f'{nm}: {d:.2f} m from something')
        others = [np.hypot(x - q[2], z - q[3]) for q in fixed if q[2:4] != (x, z)]; min(others) < .62 and bad.append(f'{nm}: {min(others):.2f} m from somebody'); [bad.append(f'{nm}: in the way of {w[0]}') for w in W if np.linalg.norm(w[1] - [x, z], axis=1).min() < (.8 if not sit else .7)]
    for i, (b, P, st) in enumerate(W):
        d = np.roll(P, -1, 0) - P; nm = row(b, 'Tablet' if 'Tablet' in b else 'Stand', 'WalkTablet' if 'Tablet' in b else 'WalkEasy', *P[0], *d[0], 1 + 3.3 * i); stop = {int(k * len(P)): v for k, v in st.items()}; routes += [(nm, k, *ue(*q).round(1), stop.get(k, 0)) for k, q in enumerate(P)]
        n = d / np.linalg.norm(d, axis=1)[:, None]
        for h in (.3, .9, 1.5):
            for s in (-1, 1): r = ray(np.c_[P[:, 0], np.full(len(P), h), P[:, 1]], np.c_[-n[:, 1] * s, np.zeros(len(P)), n[:, 0] * s], 9).min(); r < .33 and bad.append(f'{nm}: way {r:.2f} m wide to one side at {h} m')
        [bad.append(f'{nm}: crosses {w[0]}') for w in W[:i] if np.linalg.norm(P[:, None] - w[1][None], axis=2).min() < .8]
    c = CR.SPEC[kind]; X, H = c['X'], min(c['HT'] - .75, 4.4); L = [(x, H, z) for x in ((-.7 * X, 0, .7 * X) if kind == 'big' else (-19, -9.5, 0, 9.5, 19) if kind == 'grand' else (0,) if kind in ('small', 'raid', 'civil') else (-.6 * X, 0, .6 * X)) for z in ((c['tz'] - 4.4, c['tz'] + 6.4) if kind == 'big' else (-11, -1, 9) if kind == 'grand' else (c['tz'] + (3.6 if kind == 'cruiser' else .8),))]; L += [(s * .5 * X, H - .3, front(0) - 3.2) for s in ((-1, 1) if kind == 'raid' else (0,))] if kind in ('raid', 'civil') else []; lamps = [(f'{tag}_Lamp_{i + 1}', *(np.array(pose(*q))[[0, 2, 1]] * 100).round(1)) for i, q in enumerate(L)]
    return people, routes, lamps, bad
def save(out, ship, t):
    for k, h, r in (('People', 'Name,Body,Rest,Walk,X,Y,Z,Yaw,Start,Speed,Pushes,Job', t[0]), ('Routes', 'Name,Index,X,Y,Z,Stop', t[1]), ('Lamps', 'Name,X,Y,Z', t[2])):
        with open(f'{out}/{ship}_{k}.csv', 'w', newline='') as f: w = csv.writer(f, lineterminator='\n'); w.writerow(h.split(',')); w.writerows(r)
    have = {'Captain', 'Exec', 'OfficerA', 'OfficerB', 'OfficerC', 'OfficerB_Tablet', 'RatingA_Tablet', 'RatingA', 'RatingB', 'RatingC', 'RatingD', 'RatingE', 'RatingD_Tablet', 'OfficerA_Tablet', 'OfficerC_Tablet', 'RaiderBoss', 'RaiderA', 'RaiderB', 'RaiderC', 'CivilSkipper', 'CivilA', 'CivilB', 'CivilC'}; t[3].extend(f'no such body: {r[1]}' for r in t[0] if r[1] not in have)   # the bodies in SourceAssets/Bay
    print(ship, len(t[0]), 'people', sum(bool(r[3]) for r in t[0]), 'walking', len(t[2]), 'lamps'); [print('BAD', b) for b in t[3]]; return not t[3]
if __name__ == '__main__':
    ship, out = sys.argv[1:3]; ok = True
    if ship == 'Shilo':   # the hall takes the place of the middle of the three decks: who stood there goes, the rest stay as they are. SRC holds the tables as shilo_command.py wrote them
        import shilo_vr as V; SRC = os.environ['SRC']; rd = lambda n: list(csv.DictReader(open(f'{SRC}/{n}.csv'))); P, R, L = rd('Shilo_Command_People'), rd('Shilo_Command_Routes'), rd('Shilo_Lamps'); inside = lambda r, m=60: abs(float(r['X'])) < V.HX * 100 + m and float(r['Y']) > V.HB * 100 and float(r['Z']) > 50000
        gone = {r['Name'] for r in P + R if inside(r)}; t = crew('grand', V.front, 'Hall', lambda x, y, z: (x, V.FLOOR + y, V.HZ + z), V.FLOOR); print('from the old decks', len(P) - len(gone), 'stay', len(gone), 'go')
        t = ([list(r.values()) for r in P if r['Name'] not in gone] + t[0], [list(r.values()) for r in R if r['Name'] not in gone] + t[1], [list(r.values()) for r in L if not inside(r, 0)] + t[2], t[3]); ok = save(out, 'Shilo_Command', t); os.replace(f'{out}/Shilo_Command_Lamps.csv', f'{out}/Shilo_Lamps.csv')
    elif ship == 'Yehoshua': import yehoshua_vr as Y; ok = save(out, ship, crew('big', Y.front, 'Bridge', lambda x, y, z: (Y.X0 + z, Y.DECK + y, -x), Y.DECK))
    elif ship in ('Shuttle', 'YardTug'):   # two at the controls, seated as smallcraft_vr.py sets the chairs; the pilot steers, the other reads the screens
        import smallcraft_vr as SV; c = SV.S[ship]; P = [(f'{ship}_{n}', b, r, '', *(round(v * 100, 1) for v in (x + .08, z, c['floor'])), 0.0, a, .95, '', j) for (x, z), n, b, r, a, j in zip(c['seats'], ('Second', 'Pilot'), ('CivilC', 'CivilA') if ship == 'Shuttle' else ('CivilB', 'CivilA'), ('SitDeskB', 'SitDesk'), (4.1, 1.3), ('Reads the screens', 'Has the controls'))]
        x, z = c['seats'][0]; ok = save(out, ship, (P, [], [(f'{ship}_Lamp_1', round((x + .9) * 100, 1), 0.0, round((c['floor'] + 1.25) * 100, 1))], []))
    else:
        import warships_vr as W, freighters_vr as FV; W.S.update(FV.S); cls = 'Freighter' if ship in FV.S else ship; x0, fr = W.front(ship); y = W.S[ship]['lens'][1]; ok = save(out, cls, crew(W.S[ship]['room'], fr, cls, lambda x, h, z: (x0 + z, y + h, -x), y))
    sys.exit(not ok)
