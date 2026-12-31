"""python3 check_fleet.py <today's sections> <new sections> <Shilo|Shilo_Drum|Yehoshua|...> [People.csv ...]   a streamlined ship against the ship it replaces: slots, lighter with distance, pads and lifts at the same height, the lane out of the bay clear, crew on floors with head room and out of furniture, nothing floating, no two faces in one plane, drum clear of the fixed band"""
import sys, os, glob, re, csv, numpy as np; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.dirname(HERE)]
import gidon_paint as GP, vrparts as VP; from embreex import rtcore_scene as rs; from embreex.mesh_construction import TriangleMesh; from scipy.spatial import cKDTree
KEPT = ('Bay', 'Decks', 'Gallery', 'Command')   # sections taken over from today's files, looked at when they were made
OLD, NEW, SHIP = sys.argv[1:4]; bad = 0
def tell(ok, *a): global bad; bad += not ok; print('ok ' if ok else 'BAD', SHIP, *a, flush=True)
def files(d): return [f for f in sorted(glob.glob(f'{d}/SM_{SHIP}_VR_*.glb'))]
def cnt(f): j = GP.read(f)[0]; return sum(j['accessors'][p['indices']]['count'] for p in j['meshes'][0]['primitives']) // 3
def soup(fs):
    T, N, S = [], [], []
    for f in fs:
        j, B = GP.read(f)
        for p in j['meshes'][0]['primitives']: t = GP.acc(j, B, p['attributes']['POSITION'])[GP.acc(j, B, p['indices']).reshape(-1, 3).astype(int)]; T.append(t); N += [j['materials'][p['material']]['name']] * len(t); S += [os.path.basename(f)[len(f'SM_{SHIP}_VR_'):-4]] * len(t)
    return np.concatenate(T).astype('f4'), np.array(N), np.array(S)
def scene(T): s = rs.EmbreeScene(); TriangleMesh(s, T.copy()); return s
def shoot(s, o, d, far=500): o = np.asarray(o, 'f4').reshape(-1, 3); return s.run(o.copy(), np.tile(np.array([d], 'f4'), (len(o), 1)), dists=np.full(len(o), far, 'f4'), query='DISTANCE')
F = files(NEW); F = [f for f in F if '_VR_Turret' not in f] if SHIP == 'Zevach' else F; near = [f for f in F if 'LOD' not in f]; lib = {m['name'] for m in GP.read(f'{NEW}/SM_VR_Materials.glb')[0]['materials']}; used = {m['name'] for f in F for m in GP.read(f)[0]['materials']}
tell(not used - lib, 'slots', len(used), 'missing from the library', sorted(used - lib)); tell(all(re.fullmatch(r'\w+', n, re.A) for n in used) and len({n.lower() for n in used}) == len(used), 'slot names clean')
twice = [(os.path.basename(f), n) for f in F for j, B in [GP.read(f)] for I in [np.concatenate([GP.acc(j, B, p['indices']).reshape(-1, 3) for p in j['meshes'][0]['primitives']])] for n in [int((np.diff(np.sort(I.astype(int), 1), axis=1) == 0).any(1).sum())] if n]; tell(not twice, 'triangles that name one corner twice', twice)
heavy = [os.path.basename(f) for f in near if (lambda c: not all(b < a or b <= 12 for a, b in zip(c, c[1:])))([cnt(g) for g in [f] + [f[:-4] + f'_LOD{i}.glb' for i in (1, 2, 3)] if os.path.exists(g)])]; tell(not heavy, 'each distance lighter than the one before', heavy)
of = [f for f in files(OLD) if 'LOD' not in f] or [f'{OLD}/' + dict(Yoav='SM_Yoav_Trident_HD', Benayahu='SM_Benayahu_Spear_HD', Zevach='SM_Zevach_Jackal_HD', Orev='SM_Orev_Raven_HD', OrevClaw='SM_Orev_Claw_HD', Shuttle_Delta='SM_Shuttle_Delta_HD')[SHIP] + '.glb']; LIMIT = dict(Zevulun=40000, Freighter_B=40000, Freighter_C=40000, YardTug=18000, Shuttle_Delta=18000).get(SHIP)   # these had boxes before, so they are held to a number
tell(sum(map(cnt, near)) < (LIMIT or sum(map(cnt, of))), 'triangles up close', sum(map(cnt, near)), 'before', sum(map(cnt, of)))
T, N, S = soup(near); H, HN, _ = soup(of); a, b = scene(H), scene(T); lo, hi = T.min((0, 1)), T.max((0, 1)); print('    box', lo.round(), hi.round(), 'before', H.min((0, 1)).round(), H.max((0, 1)).round())
FLOOR = dict(Shilo=((-122, 80, .5), (1229, 1491, .5), -100), Yehoshua=((60, 330, .5), (-54, 54, .5), 15), Yoav=((-103, -77, .5), (174, 188, .5), -9)).get(SHIP)
if FLOOR:
    X, Z = np.meshgrid(np.arange(*FLOOR[0]) + .013, np.arange(*FLOOR[1]) + .017); o = np.c_[X.ravel(), np.full(X.size, FLOOR[2]), Z.ravel()]; p, q = shoot(a, o, (0, -1, 0)), shoot(b, o, (0, -1, 0)); off = np.abs(p - q) > .01; w = o[off]; tell(off.mean() < (.05 if SHIP == 'Yoav' else 1e-4), 'bay floors: %d points, %d differ by over 1 cm' % (len(o), off.sum()), *(('between', w.min(0).round(), w.max(0).round(), 'depth now', np.unique(q[off].round(2))[:6], 'before', np.unique(p[off].round(2))[:6]) if len(w) else ()))
LANE = dict(Shilo=((-900, -181, 1351.5), (10, -169, 1368.5)), Yehoshua=((205, -6, -8.5), (1500, 6, 8.5)), Benayahu=((-41, 18, -12), (15, 60, 12))).get(SHIP)   # Benayahu: the room Shilo's clamp needs
if LANE:
    ax = 0; lo_, hi_ = map(np.array, LANE); inl = lambda V: ((V.max(1) > lo_) & (V.min(1) < hi_)).all(1); n, m = inl(T), inl(H); g = np.stack(np.meshgrid(np.linspace(lo_[1] + .1, hi_[1] - .1, 25), np.linspace(lo_[2] + .1, hi_[2] - .1, 35)), -1).reshape(-1, 2); hit = lambda s: (shoot(s, np.c_[np.full(len(g), hi_[0]), g], (-1, 0, 0), hi_[0] - lo_[0]) < hi_[0] - lo_[0] - .5).sum(); x, y = hit(b), hit(a); tell(x <= y, 'lane out of the bay: rays stopped', x, 'before', y, '; boxes in it', n.sum(), 'before', m.sum())
if SHIP == 'Shilo_Drum': z, r = T[..., 2], np.hypot(T[..., 0], T[..., 1]); q = ((z > -145) & (z < 225) & (r > 264)).any(1); tell(not q.any(), 'turning clear of the fixed band', q.sum())
mate = {'Shilo': 'Shilo_Drum', 'Shilo_Drum': 'Shilo'}.get(SHIP); SHIP_, T_, N_, S_ = SHIP, T, N, S
if mate: SHIP = mate; q = soup([f for f in files(NEW) if 'LOD' not in f]); SHIP = SHIP_; T, N, S = (np.concatenate(z) for z in zip((T, N, S), (q[0], q[1], np.full(len(q[0]), '(mate)'))))   # the drum carries the hold, so both are looked at together
# floating: points all over every part, parts that share a 2 m box are one piece, and one piece has to hold the whole ship
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
L, l0, h0, n = VP.comps(np.round(T, 3)); ar = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1) / 2; m = np.minimum((ar / .8).astype(int), 60000); rep = np.repeat(np.arange(len(T)), m); q = np.random.default_rng(1).random((len(rep), 2)); f = q.sum(1) > 1; q[f] = 1 - q[f]; P = np.concatenate([T.reshape(-1, 3), T.mean(1), T[rep, 0] + q[:, :1] * (T[rep, 1] - T[rep, 0]) + q[:, 1:] * (T[rep, 2] - T[rep, 0])]); W = np.r_[np.repeat(L, 3), L, L[rep]]; I, J = [], []; base = L.max() + 1
for k in range(4): v = np.floor((P + [k & 1, k >> 1, (k ^ (k >> 1)) & 1]) / 2).astype(np.int64) + 4000; key = (v[:, 0] << 28) | (v[:, 1] << 14) | v[:, 2]; u, inv = np.unique(key, return_inverse=True); I.append(W); J.append(inv + base); base += len(u)
I, J = np.concatenate(I), np.concatenate(J); g = connected_components(coo_matrix((np.ones(len(I), 'i1'), (I, J)), shape=(base, base)), directed=False)[1][:L.max() + 1]; main = np.bincount(g[L]).argmax(); odd = np.flatnonzero((np.bincount(L, minlength=len(n)) > 0) & (g != main) & (np.bincount(L, S == '(mate)', len(n)) == 0) & ~np.isin(np.arange(len(n)), L[np.isin(S, KEPT) | (S == 'Arm') & (T[..., 1].max(1) < -690)]) & ((h0 - l0).max(1) > .5)); tell(len(odd) == 0, 'floating pieces:', len(odd), [('/'.join(sorted(set(S[L == k]))), '/'.join(sorted(set(N[L == k]))), l0[k].round(1).tolist(), h0[k].round(1).tolist()) for k in odd[np.argsort(-(h0 - l0)[odd].max(1))][:8]])
T, N, S = T_, N_, S_
# one plane twice: flickers
A = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); ar = np.linalg.norm(A, axis=1) / 2; k = np.flatnonzero(ar > .5); nn = A[k] / ar[k][:, None] / 2; c = T[k].mean(1); w = N[k]; hits = np.zeros(len(k), bool); pic = ~np.isin(w, ('glass',))
for s in (1,): r = b.run((c - nn * .004).astype('f4'), nn.astype('f4').copy(), dists=np.full(len(k), .012, 'f4'), query='INTERSECT')
o_ = k[np.flatnonzero((r >= 0))]; r_ = r[r >= 0]; same = (r_ != o_) & (np.abs((A[r_] / np.maximum(np.linalg.norm(A[r_], axis=1), 1e-9)[:, None] * (A[o_] / np.linalg.norm(A[o_], axis=1)[:, None])).sum(1)) > .999) & (N[r_] != N[o_]); zz = o_[same]; oldsect = np.isin(S[zz], KEPT) | (S[zz] == 'Arm') & (T[zz].mean(1)[:, 1] < -690); tell((~oldsect).sum() == 0, 'faces within 8 mm of another paint:', int((~oldsect).sum()), 'on new parts,', int(oldsect.sum()), 'on parts kept', sorted({(str(S[i]), str(N[i]), str(N[j]), *T[i].mean(0).round().tolist()) for i, j in zip(zz[~oldsect], r_[same][~oldsect])})[::6])
for f in sys.argv[4:]:
    R = [r for r in csv.DictReader(open(f)) if 'Sit' not in r['Rest']]
    if not R: continue
    U = np.array([[float(r['X']), float(r['Z']), float(r['Y'])] for r in R]) / 100; dn = shoot(b, U + [0, 1.2, 0], (0, -1, 0)) - 1.2; up = shoot(b, U + [0, 1.2, 0], (0, 1, 0)) + 1.2; o = [r['Name'] for r, d, u in zip(R, dn, up) if abs(d) > .03 or u < 2.0]; tell(not o, os.path.basename(f), len(R), 'standing people on their floors, head room over 2 m', [(q, round(float(d), 2), round(float(u), 1)) for q, d, u in zip([r['Name'] for r in R], dn, up) if abs(d) > .03 or u < 2][:30])
sys.exit(bad > 0)
