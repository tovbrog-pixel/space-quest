"""python3 bridgeset.py <full crew> <light crew> <motion.npz> <Crew_Places.csv> <SM_Yehoshua_HD.glb> <out Bay folder>   Yehoshua's bridge watch for AShofarBayCrew: bodies in uniform, who does what where, and the walkers' paths.
RatingE has no body of her own in the crew kit: she is DeckE in slate.
For Shilo's two rooms: python3 bridgeset.py <full crew> <light crew> <motion.npz> <Shilo_Places.csv> <folder with SM_Shilo_VR_Command.glb and _Gallery.glb> <out Bay folder> shilo   It also writes Shilo_Lamps.csv.
Stops with an error if a sole is off the floor by more than 3 cm, or a walker would pass through a desk or a person."""
import sys, os, csv, shutil, subprocess, math, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, 'concepts')]
from PIL import Image; from scipy.ndimage import uniform_filter
FULL, LIGHT, MOTION, PLACES, BRIDGE, OUT = [os.path.abspath(a) for a in sys.argv[1:7]]; TMP = OUT + '/../_bridge_light'; WATCH = 42; SHILO = sys.argv[7:] == ['shilo']; SHIP = 'Shilo' if SHILO else 'Yehoshua'
SHARE = dict(shilo_command=64, shilo_gallery=60)   # how many of the drawn places get a moving person
lin = lambda h: np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], float)
# new body: whose shape and face, jacket, trousers
DYE = dict(RatingE=('DeckE', '42546c', '28344a'))
def dye(src, dst, jacket, trousers):
    im = np.array(Image.open(f'{LIGHT}/T_Crew_{src}_BC.png').convert('RGB')).astype(float); r, g, b = im[..., 0], im[..., 1], im[..., 2]; new = im.copy()
    if src.startswith('Deck'): J = (r > 1.9 * g) & (g > 1.6 * b) & (r > 90); from_ = lin('a8481c'); T = (np.abs(im - lin('2b2f38') * 0.85).max(2) < 14) & (b > r * 1.08)
    else: blue = (b > 1.3 * r) & (b < 100); m = uniform_filter(np.where(blue, b, 0), 41) / np.maximum(uniform_filter(blue.astype(float), 41), 1e-3); J = blue & (m > 47); T = blue & ~J; from_ = None
    for M, to in ((J, jacket), (T, trousers)):
        if not M.any(): continue
        lum = im[M].mean(1); w = lum / np.median(lum); new[M] = np.clip(lin(to) * (0.93 * np.clip(w, 0.75, 1.2))[:, None], 0, 255)   # the weave stays, the colour changes
    Image.fromarray(new.astype('u1')).save(f'{TMP}/T_Crew_{dst}_BC.png'); return J.mean(), T.mean()
def main():
    shutil.rmtree(TMP, ignore_errors=True); os.makedirs(TMP); os.makedirs(OUT, exist_ok=True)
    for n in ('Captain', 'Exec', 'OfficerA', 'OfficerB', 'OfficerC', 'RatingA', 'RatingB', 'RatingC', 'RatingD'): [shutil.copy(f'{LIGHT}/{f}', TMP) for f in os.listdir(LIGHT) if f.startswith((n + '_', f'T_Crew_{n}_'))]
    for n, (src, a, b) in DYE.items():
        print(n, 'from', src, 'jacket %.3f trousers %.3f of the picture' % dye(src, n, a, b)); [shutil.copy(f'{LIGHT}/{src}_L{i}.npz', f'{TMP}/{n}_L{i}.npz') for i in range(4)]; [shutil.copy(f'{LIGHT}/T_Crew_{src}_{k}.png', f'{TMP}/T_Crew_{n}_{k}.png') for k in ('ORM', 'Hair_BC')]
    import gidon_paint as GP, trimesh
    from embreex import rtcore_scene as rs; from embreex.mesh_construction import TriangleMesh
    def solid(f): j, B = GP.read(f); return np.concatenate([GP.acc(j, B, p['attributes']['POSITION'])[GP.acc(j, B, p['indices']).reshape(-1, 3).astype(int)] for p in j['meshes'][0]['primitives'] if j['materials'][p['material']]['name'] != 'glass'])[..., [0, 2, 1]].astype('f4').copy()   # Unreal's axes, metres
    if SHILO: T = np.concatenate([solid(f'{BRIDGE}/SM_Shilo_VR_{k}.glb') for k in ('Command', 'Gallery')])
    else: T = solid(BRIDGE); T = T[(np.abs(T[:, 0] - [-309, 0, 310]) < [14, 33, 12]).all(1)]
    sc = rs.EmbreeScene(); TriangleMesh(sc, T)
    ray = lambda o, d, far: sc.run(np.array(o, 'f4').reshape(-1, 3), np.array(d, 'f4').reshape(-1, 3), dists=np.full(len(np.array(o).reshape(-1, 3)), far, 'f4'), query='DISTANCE')
    P = [r for r in csv.DictReader(open(PLACES)) if SHILO or r['Ship'] == 'yehoshua' and float(r['Z']) > 30000]
    for r in P: r['p'] = np.array([float(r[k]) for k in 'XYZ']) / 100; r['along'] = math.radians(float(r.get('Along', 90)))
    REST = dict(sit='SitDesk', sit2='SitDeskB', sitback='SitBack', sitpoint='SitPoint', desk='Controls', lean='Controls', ear='Controls', talk='Talk', talk2='TalkMore', listen='Listen', coffee='Listen', point='Point', tablet='Tablet', hips='Hips', behind='Behind', stand='Stand')
    def pick(P, count):
        chosen = [r for r in P if r['Who'] == 'Captain' or r['Pose'].startswith('walk')] if not SHILO else crowd(P, count); rest = [r for r in P if r not in chosen]
        while len(chosen) < count and rest:   # nearest the windows first, spread out, all three decks alike
            def worth(r): near = min(np.linalg.norm(r['p'] - q['p']) for q in chosen); deck = sum(abs(q['p'][2] - r['p'][2]) < 1 for q in chosen); return r['p'][0] * 0.5 + min(near, 3.0) - 0.10 * deck
            k = max(rest, key=worth); chosen.append(k); rest.remove(k)
        return chosen
    def crowd(P, count):
        """Shilo's rooms are 150 to 400 m long, so her watch stands in groups: round the commander first, then at spots spread over the decks"""
        head = max(P, key=lambda r: (r['Pose'] == 'behind') * 9 + (r['Who'] in ('Captain', 'Exec'))); seeds = [head['p']]; out = [head]; D = np.array([r['p'] for r in P])
        t = np.array([math.cos(head['along']), math.sin(head['along']), 0]); near_ = lambda q: D[np.argmin(np.linalg.norm((D - q) * [1, 1, 9], axis=1))]
        for deck, side in ((-1, 0), (0, 26), (0, -26), (-2, 16), (-2, -16), (-1, 44), (-1, -44)): seeds.append(near_(seeds[0] + t * side + [0, 0, 3.8 * deck]))   # the three decks in front of an approaching pilot, all manned
        rest = [r for r in P if r is not head and r['Who'] != 'Captain']; many = 0
        while len(out) < count:
            for q in seeds:
                if len(out) >= count: break
                walk = sum(r['Pose'].startswith('walk') for r in out); ok = [r for r in rest if min(np.linalg.norm(r['p'] - o['p']) for o in out) > 0.8 and (not r['Pose'].startswith('walk') or walk < count / 5)]; k = min(ok, key=lambda r: np.linalg.norm((r['p'] - q) * [1, 1, 6]) - 2.5 * float(r['Out']) - (4 if r['Pose'].startswith('walk') else 0)); out.append(k); rest = [r for r in rest if r is not k]
                if k['Who'] == 'Exec': k['Who'] = ('OfficerA', 'OfficerC', 'OfficerB')[len(out) % 3] if any(o['Who'] == 'Exec' for o in out[:-1]) else 'Exec'   # one of each commander in a room
        return out
    chosen = [r for k, m in SHARE.items() for r in pick([r for r in P if r['Ship'] == k], m)] if SHILO else pick(P, WATCH)
    people, routes, bad, used = [], [], [], set(); count = {}; rg = np.random.default_rng(4)
    def clear(pts, me):
        z = me['p'][2]
        for q in chosen:
            if q is not me and abs(q['p'][2] - z) < 1 and min(np.linalg.norm(pts[:, :2] - q['p'][:2], axis=1)) < 0.62: return False
            if q is not me and 'loop' in q and abs(q['p'][2] - z) < 1 and np.linalg.norm(pts[:, None, :2] - q['loop'][None, :, :2], axis=2).min() < 0.8: return False   # two walkers on one path met on December 30, 2026
        d = np.roll(pts, -1, 0) - pts; n = np.linalg.norm(d, axis=1, keepdims=True); d = d / n; side = np.c_[-d[:, 1], d[:, 0], d[:, 2]]
        for h in (0.25, 0.7, 1.1, 1.6):
            for s in (-1, 1):
                if (ray(pts + [0, 0, h], side * s, 0.33) < 0.32).any(): return False
        return bool((np.abs(ray(pts + [0, 0, 1.2], np.tile([0, 0, -1.0], (len(pts), 1)), 3) - 1.2) < 0.03).all())
    for r in sorted(chosen, key=lambda r: (r['p'][2], r['p'][1])):
        body = r['Who']; pose = r['Pose']; walk = ''; i = count[body] = count.get(body, 0) + 1; name = f'{r["Ship"][6:].title() if SHILO else "Bridge"}_{body}_{i}'
        if pose.startswith('walk'):
            tab = pose == 'walktablet'; loop = None; x, y, z = r['p']
            for half in (5, 4, 3, 2.2, 1.6):   # a stroll along the deck and back
                for shift in np.arange(-6, 6.1, 0.5):
                    for dx in (0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.2, -1.2):
                        w = 0.36; n = int(half * 2 / 0.17); a = np.linspace(-half, half, n); arc = np.linspace(0, math.pi, 7)[1:-1]; pts = np.array([(w, t) for t in a] + [(w * math.cos(t), half + w * math.sin(t)) for t in arc] + [(-w, -t) for t in a] + [(-w * math.cos(t), -half - w * math.sin(t)) for t in arc]); t_, o_ = np.array([math.cos(r['along']), math.sin(r['along'])]), np.array([math.sin(r['along']), -math.cos(r['along'])]); pts = np.c_[[x, y] + (dx + pts[:, :1]) * o_ + (shift + pts[:, 1:]) * t_, np.full(len(pts), z)]
                        if clear(pts, r): loop = pts; break
                    if loop is not None: break
                if loop is not None: break
            if loop is None: print(name, 'finds no clear path and stays at the rail'); pose = 'tablet' if tab else 'stand'
            else:
                walk = 'WalkTablet' if tab else 'WalkEasy'; stops = {0: 4.0 + 5 * rg.random(), len(loop) // 2: 3.0 + 6 * rg.random()}; routes += [(name, k, *(q * 100).round(1), round(stops.get(k, 0), 1)) for k, q in enumerate(loop)]; r['p'] = loop[0].copy(); pose = 'tablet' if tab else 'stand'; r['loop'] = loop
        kind = '_Tablet' if pose == 'tablet' else ''; f = ray([r['p'] + [0, 0, 1.2]], [[0, 0, -1.0]], 3)[0] - 1.2
        if not REST[pose].startswith('Sit') and abs(f) > 0.03: bad.append('%s: the floor is %.2f m from the soles' % (name, f))
        start = round(rg.uniform(0, 12), 1)
        while (REST[pose], walk, start) in used: start = round(rg.uniform(0, 12), 1)
        used.add((REST[pose], walk, start)); people.append((name, body + kind, REST[pose], walk, *(r['p'] * 100).round(1), float(r['Yaw']), start, round(rg.uniform(0.86, 1.08), 2), '', dict(Behind='Has the bridge' if not r['Ship'].endswith('gallery') else 'Runs the bay').get(REST[pose], 'On watch')))
    for room in (('Shilo_Command', 'Shilo_Gallery') if SHILO else (SHIP,)):   # one table for each crew actor
        mine = lambda rows: [r for r in rows if not SHILO or r[0].startswith(room[6:])]
        with open(f'{OUT}/{room}_People.csv', 'w', newline='') as h: w = csv.writer(h, lineterminator='\n'); w.writerow('Name,Body,Rest,Walk,X,Y,Z,Yaw,Start,Speed,Pushes,Job'.split(',')); w.writerows(mine(people))
        with open(f'{OUT}/{room}_Routes.csv', 'w', newline='') as h: w = csv.writer(h, lineterminator='\n'); w.writerow('Name,Index,X,Y,Z,Stop'.split(',')); w.writerows(mine(routes))
    if SHILO:   # a lamp by every group, 2.4 m up and 1.6 m in front of the faces, until everybody stands within 7.5 m of one
        lamps, dark = [], [(r['p'], r['along'], r['Ship']) for r in chosen] + [(q, r['along'], r['Ship']) for r in chosen if 'loop' in r for q in r['loop'][::9]]   # walkers all along their way
        while dark:
            best = max(dark, key=lambda a: sum(np.linalg.norm(a[0] - b[0]) < 7 for b in dark if b[2] == a[2])); p, a, k = best; out_ = np.array([math.sin(a), -math.cos(a), 0]); lit = [b for b in dark if np.linalg.norm((p + out_ * 1.6)[:2] - b[0][:2]) < 7.5 and abs(p[2] - b[0][2]) < 1]; lamps.append((f'{k[6:].title()}_Lamp_{len(lamps) + 1}', *((p + out_ * 1.6 + [0, 0, 2.4]) * 100).round(1))); dark = [b for b in dark if not any(b is c for c in lit)]
        with open(f'{OUT}/Shilo_Lamps.csv', 'w', newline='') as h: w = csv.writer(h, lineterminator='\n'); w.writerow('Name,X,Y,Z'.split(',')); w.writerows(lamps)
        print(len(lamps), 'lamps')
    wear = sorted({p[1] for p in people}); subprocess.run([sys.executable, HERE + '/bodyset.py', FULL, TMP, MOTION, OUT, *[x.replace('_', ':') for x in wear]], check=True)
    for b in sorted({x.split('_')[0] for x in wear}):   # nobody comes nearer than the glass, so quarter-size pictures will do
        for k, px in (('BC', 1024), ('ORM', 512), ('Hair_BC', 512)): Image.open(f'{TMP}/T_Crew_{b}_{k}.png').resize((px, px), Image.LANCZOS).save(f'{OUT}/T_Crew_{b}_{k}.png', optimize=True)
    shutil.rmtree(TMP); print(len(people), 'people,', sum(bool(p[3]) for p in people), 'walking,', len(wear), 'bodies'); [print('BAD', b) for b in bad]; sys.exit(bool(bad))
main()
