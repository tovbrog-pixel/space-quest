"""python3 vrcull.py <SM_x_HD.glb> <out.npz>   finds the triangles nobody can see: undersides of plates, faces buried in the hull.
A triangle counts as hidden when 32 rays from each of 4 points on it all hit something within 60 m. Saves one true/false per triangle, in file order."""
import sys, os, numpy as np
sys.path[:0] = [os.path.join(os.path.dirname(os.path.abspath(__file__)), 'concepts')]; import gidon_paint as GP
from embreex import rtcore_scene as rs; from embreex.mesh_construction import TriangleMesh
def soup(f): j, B = GP.read(f); return np.concatenate([GP.acc(j, B, p['attributes']['POSITION'])[GP.acc(j, B, p['indices']).reshape(-1, 3).astype(int)] for p in j['meshes'][0]['primitives']]).astype('f4')
def hidden(T, scene, reach=60.0, rays=32, seed=1):
    rg = np.random.default_rng(seed); n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); l = np.linalg.norm(n, axis=1); n /= np.maximum(l, 1e-12)[:, None]; c = T.mean(1); todo = np.where(np.linalg.norm(T - T[:, [1, 2, 0]], axis=2).max(1) < 60)[0];   # four points say too little about a longer one: Mitzpe's 340 m yard went under pad three's edge (30 Dec 2026)
    sides = [np.eye(3)[i] * 0.88 + (1 - np.eye(3)[i]) * 0.06 for i in range(3)]; pts = [c] + [np.einsum('k,ikj->ij', w, T) for w in sides]
    for r in range(rays):   # a point that sees out leaves the list at once
        for p in pts:
            if not len(todo): break
            u = rg.normal(size=(len(todo), 3)); u /= np.linalg.norm(u, axis=1)[:, None]; d = u + n[todo] * 1.02; d /= np.linalg.norm(d, axis=1)[:, None]
            h = scene.run((p[todo] + n[todo] * 0.004).astype('f4'), d.astype('f4'), dists=np.full(len(todo), reach, 'f4'), query='OCCLUDED'); todo = todo[h >= 0]
    return todo
def loose(T, N, reach=2.6):
    """parts under 60 m that touch nothing within reach: index of the part, slot, centre, size, and the part of each triangle"""
    import vrparts; l, lo, hi, n = vrparts.comps(T); s = rs.EmbreeScene(); TriangleMesh(s, T.copy()); D = np.array([[x, y, z] for x in (-1, 0, 1) for y in (-1, 0, 1) for z in (-1, 0, 1) if (x, y, z) != (0, 0, 0)], 'f4'); D /= np.linalg.norm(D, axis=1)[:, None]; ok = np.zeros(len(n), bool); tri = np.where((hi - lo).max(1)[l] < 60)[0]; P = np.concatenate([T[tri].reshape(-1, 3), T[tri].mean(1)]).astype('f4'); own = np.r_[np.repeat(l[tri], 3), l[tri]]
    for d in D:
        m = ~ok[own]; h = s.run(P[m] + d * 0.002, np.tile(d, (m.sum(), 1)), dists=np.full(m.sum(), reach, 'f4'), query='INTERSECT'); g = h >= 0; w = np.where(m)[0][g]; hit = l[h[g]] != own[w]; ok[own[w][hit]] = True; ok[l[h[g]][hit]] = True
    f = np.zeros(len(n), int); f[l[::-1]] = np.arange(len(l))[::-1]; bad_ = np.where(~ok & ((hi - lo).max(1) < 60))[0]; return bad_, N[f[bad_]], (lo + hi)[bad_] / 2, (hi - lo)[bad_].max(1), l
if __name__ == '__main__':
    T = soup(sys.argv[1]); s = rs.EmbreeScene(); TriangleMesh(s, T); out = np.zeros(len(T), bool); out[hidden(T, s)] = True; np.savez_compressed(sys.argv[2], hidden=out); print(os.path.basename(sys.argv[1]), len(T), 'hidden', out.sum(), '%.0f%%' % (100 * out.mean()))
