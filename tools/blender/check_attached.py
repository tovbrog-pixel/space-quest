"""python3 check_attached.py <export>/<ship> ...   lists every solid part that touches nothing, straight from the game's meshes (plus the mounts build.py adds, from mounts.py).
A part is a run of triangles joined at their corners. Parts that touch or cross within the tolerance join one group; the biggest group is the ship. Anything else floats."""
import bpy, sys, os, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import shipkit as K, mounts
from mathutils.bvhtree import BVHTree
def parts(path, name):
    j = K.load(path, name); out = []
    for r in j['list']:
        if not r['vis'] or r['add'] or r['type'] in ('ShaderMaterial', 'MeshBasicMaterial') or r['map']: continue   # lit panes and glows are pictures laid on or in a part
        if name == 'gilgal' and len(r['path']) > 1: continue   # parked Gidons and the door have files of their own
        P = K.arr(j, r, 'P', 3); X = np.array(r['m']).reshape(4, 4).T; I = K.arr(j, r, 'I', 16, r['inst']).reshape(-1, 4, 4).transpose(0, 2, 1) if r.get('inst') else None
        out += [((P @ A[:3, :3].T + A[:3, 3]).reshape(-1, 3, 3), r['mat'] or r['type'][4:-8]) for A in ([X] if I is None else [X @ i for i in I])]
    return out
def find(p, a):
    while p[a] != a: p[a] = p[p[a]]; a = p[a]
    return a
def tree(Q, eps=0.0): return BVHTree.FromPolygons(Q.reshape(-1, 3).tolist(), np.arange(len(Q) * 3).reshape(-1, 3).tolist(), all_triangles=True, epsilon=eps)
def sample(T, most=6000):   # points spread over the faces of a part
    k = max(2, min(14, int(60 / np.sqrt(len(T))))); bc = np.array([(i / k, j / k) for i in range(k + 1) for j in range(k + 1 - i)]); P = (T[:, None, 0] * (1 - bc.sum(1))[None, :, None] + T[:, None, 1] * bc[None, :, :1] + T[:, None, 2] * bc[None, :, 1:]).reshape(-1, 3); P = np.unique(np.round(P, 3), axis=0); return P[np.random.default_rng(1).permutation(len(P))[:most]]
# loose on purpose, each with its reason
ALLOW = {('orev', 'orevDark'): 'a random box the model leaves out', ('orev', 'red'): "the pilot's visor, 1 cm off the helmet", ('mitzpe', 'orevDark'): 'debris inside the old wreck', ('mitzpe', 'ord'): 'missiles riding on their cart'}
def scale(S): L = np.ptp(np.concatenate([s[0] for s in S]).reshape(-1, 3), axis=0).max(); return L, min(max(0.02, L / 3000), 0.6)
def loose(S, name):
    T = np.concatenate([s[0] for s in S]); tag = np.concatenate([[i] * len(s[0]) for i, s in enumerate(S)]); L, tol = scale(S); q = np.round(T.reshape(-1, 3) / max(L * 2e-6, 1e-3)).astype('i8'); _, v = np.unique(np.c_[q, np.repeat(tag, 3)], axis=0, return_inverse=True); v = v.reshape(-1, 3); p = list(range(v.max() + 1))
    for a, b, c in v.tolist(): ra = find(p, a); p[find(p, b)] = ra; p[find(p, c)] = ra
    comp = np.array([find(p, a) for a in v[:, 0].tolist()]); tr = tree(T, tol)
    for a, b in tr.overlap(tr):
        if a < b:
            ra, rb = find(p, int(comp[a])), find(p, int(comp[b]))
            if ra != rb: p[ra] = rb
    g = np.array([find(p, int(c)) for c in comp]); area = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1); ids = np.unique(g); main = max(ids, key=lambda i: area[g == i].sum()); out = []
    for i in ids:
        me = g == i; W = T[me].reshape(-1, 3); lo, hi = W.min(0), W.max(0)
        if i == main or (hi - lo).max() < L * 0.003 or name == 'mitzpe' and lo[1] <= 1: continue   # the moon base stands on the ground
        if name == 'shilo' and (hi - lo).max() < 27 and np.abs(W).max() < 14: continue   # spare cargo boxes the page keeps at its origin, inside the spine
        B, A = tree(T[~me]), tree(T[me]); d1 = min(B.find_nearest(x)[3] for x in np.vstack([np.unique(W, axis=0), sample(T[me], 1500)]).tolist()); o = np.unique(T[~me].reshape(-1, 3), axis=0); o = o[((o > lo - d1) & (o < hi + d1)).all(1)]; out.append(dict(T=T[me], tree=B, gap=min([d1] + [A.find_nearest(x)[3] for x in o.tolist()]), tag={str(S[k][1]) for k in set(tag[me].tolist())}, lo=lo, hi=hi, area=area[me].sum()))
    return sorted([b for b in out if b['gap'] > min(tol, 0.01) and not all((name, t) in ALLOW for t in b['tag'])], key=lambda b: -b['area'])
def check(full):
    path, name = os.path.split(full); S = parts(path, name) + ([] if os.environ.get('NOMOUNTS') else [(t, 'mount') for _, t, _ in mounts.cached(path, name)]); bad = loose(S, name); print(f'{"FAIL" if bad else "ok  "} {name}: {len(bad)} loose, tolerance {scale(S)[1]:.2f} m', flush=True)
    for b in bad[:int(os.environ.get('TOP', 14))]: print('   gap %6.2f m ' % b['gap'], ','.join(sorted(b['tag']))[:40], 'x %.1f..%.1f  y %.1f..%.1f  z %.1f..%.1f' % (b['lo'][0], b['hi'][0], b['lo'][1], b['hi'][1], b['lo'][2], b['hi'][2]))
    return len(bad)
if __name__ == '__main__': sys.exit(1 if sum([check(a) for a in sys.argv[1:]]) else 0)
