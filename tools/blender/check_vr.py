"""python3 check_vr.py <hd dir> <out dir of vrparts.py> <Shilo|Yehoshua|...>   the lighter ship against the high-detail file
floors: pads, decks and lifts at the same height. lane: nothing new in the way out of the bay. loose parts are counted in vrparts.py, before the buried faces go. slots: every name is in the library. sizes: each version lighter than the one before."""
import sys, os, glob, re, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, 'concepts')]; import gidon_paint as GP, vrparts as VP
from embreex import rtcore_scene as rs; from embreex.mesh_construction import TriangleMesh
HD, OUT, SHIP = sys.argv[1:4]; BASE = sys.argv[4] if len(sys.argv) > 4 else 'base'; bad = 0
def soup(fs):
    T, N = [], []
    for f in fs:
        j, B = GP.read(f)
        for p in j['meshes'][0]['primitives']: t = GP.acc(j, B, p['attributes']['POSITION'])[GP.acc(j, B, p['indices']).reshape(-1, 3).astype(int)]; T.append(t); N += [j['materials'][p['material']]['name']] * len(t)
    return np.concatenate(T).astype('f4'), np.array(N)
def tell(ok, *a): global bad; bad += not ok; print('ok ' if ok else 'BAD', SHIP, *a, flush=True)
def scene(T): s = rs.EmbreeScene(); TriangleMesh(s, T.copy()); return s
files = [f for f in sorted(glob.glob(f'{OUT}/SM_{SHIP}_VR_*.glb'))]; near = [f for f in files if 'LOD' not in f]; lib = {m['name'] for m in GP.read(f'{OUT}/SM_VR_Materials.glb')[0]['materials']}; used = {m['name'] for f in files for m in GP.read(f)[0]['materials']}
tell(not used - lib, 'slots', len(used), 'missing from the library', sorted(used - lib)); tell(all(re.fullmatch(r'\w+', n, re.A) for n in used) and len({n.lower() for n in used}) == len(used), 'slot names clean')
cnt = lambda f: sum(GP.read(f)[0]['accessors'][p['indices']]['count'] for p in GP.read(f)[0]['meshes'][0]['primitives']) // 3
for f in near: c = [cnt(g) for g in [f] + [f[:-4] + f'_LOD{i}.glb' for i in (1, 2, 3)] if os.path.exists(g)]; all(b < a for a, b in zip(c, c[1:])) or tell(False, os.path.basename(f), 'gets no lighter', c)
T, N = soup(near); H, _ = soup([f'{HD}/SM_{SHIP}_HD.glb']); a, b = scene(H), scene(T); d = np.abs(np.r_[H.min((0, 1)) - T.min((0, 1)), H.max((0, 1)) - T.max((0, 1))]).max(); tell(d < max(6, 0.008 * np.ptp(H.reshape(-1, 3), axis=0).max()), 'outline within %.1f m of the high-detail file' % d)
FLOOR = dict(Shilo=((-122, 80, 0.5), (1229, 1491, 0.5), -100), Yehoshua=((60, 330, 0.5), (-54, 54, 0.5), 15), Mitzpe=((-240, -160, 0.4), (150, 227, 0.4), 25)).get(SHIP)
if FLOOR:
    X, Z = np.meshgrid(np.arange(*FLOOR[0]) + .013, np.arange(*FLOOR[1]) + .017); o = np.c_[X.ravel(), np.full(X.size, FLOOR[2]), Z.ravel()].astype('f4'); dn = np.tile(np.array([[0, -1, 0]], 'f4'), (len(o), 1)); p, q = (s.run(o, dn, dists=np.full(len(o), 200, 'f4'), query='DISTANCE') for s in (a, b)); off = np.abs(p - q); tell((off > 0.01).mean() < 1e-4, 'floors: %d points, %d differ by more than 1 cm, largest %.2f m' % (len(o), (off > 0.01).sum(), off.max()))
LANE = dict(Shilo=((-900, -175 - 6, 1360 - 8.5), (10, -175 + 6, 1360 + 8.5)), Yehoshua=((205, -6, -8.5), (1500, 6, 8.5))).get(SHIP)
if LANE: inlane = lambda S: ((S.max(1) > np.array(LANE[0])) & (S.min(1) < np.array(LANE[1]))).all(1); tell(inlane(T).sum() <= inlane(H).sum(), 'lane out of the bay: parts in the box', int(inlane(T).sum()), 'here and', int(inlane(H).sum()), 'in the high-detail file', sorted(set(N[inlane(T)].tolist())))
if SHIP == 'Shilo_Drum': z, r = T[..., 2], np.hypot(T[..., 0], T[..., 1]); q = ((z > -145) & (z < 225) & (r > 264)).any(1); tell(not q.any(), 'turning clear of the fixed band:', int(q.sum()), 'triangles reach into it')
# masonry (window frames, 3 m square, and thin trim strips are left out of the count): small raised plates in rows, or neighbouring panels in different greys, read as a castle wall (Tov, 30 Dec 2026)
import vrparts as VP; from scipy.spatial import cKDTree
C = VP.SHIPS[SHIP]; L, lo, hi, n = VP.comps(T); own = np.bincount(L, cKDTree(np.load(f'{BASE}/{SHIP.replace("_Drum", "")}.npz')['T'].mean(1)).query(T.mean(1), distance_upper_bound=0.02)[0] < 0.02, len(n)) > 0.5 * n; stay = np.zeros(len(n), bool)
for q in [C['bay']] * bool(C['bay']) + list(C['keep']) + ([C['room']] if C.get('room') else []): stay |= VP.box(lo, hi, q)
wall = np.array([VP.PAINTED(x) or x.endswith(('_worn', '_wornD')) for x in N]); w = np.bincount(L, wall, len(n)) > 0.5 * n; blocks = int((np.isin(n, (2, 3, 8, 10)) & ~own & ~stay & w & ((np.sort(hi - lo, 1)[:, 1:] > np.array([2.5, 6.6]) * VP.UNIT.get(SHIP, 1.0)).all(1))).sum()); tell(blocks < 500, "masonry: small raised plates on the open hull (first version: Yehoshua 14,024, Shilo 71,028)", blocks)
g = [np.mean(m['pbrMetallicRoughness']['baseColorFactor'][:3]) for m in GP.read(f'{OUT}/SM_VR_Materials.glb')[0]['materials'] if m['name'] in {f'{SHIP.replace("_Drum", "")}_hull{k}' for k in 'ABC'}]
if g: tell(max(g) / min(g) < 1.05, 'masonry: hull greys differ by %.0f%%' % (100 * max(g) / min(g) - 100))
P = [m['pbrMetallicRoughness']['baseColorFactor'][:3] for m in GP.read(f'{OUT}/SM_VR_Materials.glb')[0]['materials'] if m['name'] == f'{SHIP.replace("_Drum", "")}_hullA']
if P: q = np.array(P[0]) * (1, 0.947, 0.871); tell(q.min() > 0.5 and q.max() / q.min() < 1.08, 'white in the game: hull paint under the sun fff9f0 gives', q.round(2))   # 0.40 under a yellow sun looked like sandstone in Unreal (30 Dec 2026)
sys.exit(bad > 0)
