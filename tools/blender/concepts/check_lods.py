"""python3 check_lods.py <glb dir> <lod dir> <SM_name>...   size, slots, lamps and the surface of every distance version against the finished file"""
import sys, re, os, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import gidon_paint as GP; from scipy.spatial import cKDTree
G, D = sys.argv[1:3]; bad = 0
def load(f): j, B = GP.read(f); return {j['materials'][p['material']]['name']: GP.acc(j, B, p['attributes']['POSITION'])[GP.acc(j, B, p['indices'])[:, 0].astype(int)].reshape(-1, 3, 3).astype(float) for p in j['meshes'][0]['primitives']}, j
def pts(T, n): a = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1); i = np.random.default_rng(1).choice(len(T), n, p=a / a.sum()); u = np.random.default_rng(2).dirichlet((1, 1, 1), n); return np.einsum('ij,ijk->ik', u, T[i])
for n in sys.argv[3:]:
    H, _ = load(f'{G}/{n}_HD.glb'); h = np.concatenate(list(H.values())); L = np.ptp(h[..., 0]); tree = cKDTree(pts(h, 400000)); last = len(h)
    for i in (1, 2, 3):
        X, j = load(f'{D}/{n}_LOD{i}.glb'); x = np.concatenate(list(X.values())); d = tree.query(pts(x, 40000))[0]; box = np.abs(np.r_[h.min((0, 1)) - x.min((0, 1)), h.max((0, 1)) - x.max((0, 1))]).max(); new = sorted(set(X) - set(H)); lamps = [k for k in H if k.startswith('emi')]; why = []
        if box > 0.035 * L: why.append('box')
        if np.percentile(d, 99) > 0.012 * L: why.append('surface')
        if new and not (i > 1 and len(new) == 1 and new[0].endswith('_Far')): why.append('new slots %s' % new)
        if [k for k in lamps if k not in X]: why.append('lamps lost')
        if any(re.search(r'[^A-Za-z0-9_]', k) for k in X): why.append('slot name')
        if len(x) > last * 0.6: why.append('too heavy')
        last = len(x); bad += bool(why); print('BAD' if why else 'ok ', f'{n}_LOD{i}', 'tris', len(x), 'slots', len(X), 'box off %.1f m' % box, '99%% of the surface within %.1f m' % np.percentile(d, 99), *why, flush=True)
sys.exit(bad > 0)
