"""python3 smooth_gidon.py <out.npz> [grid step m] [triangles]   the Gidon as a smooth shape for the before and after stills. No game mesh yet.
Engines, shroud, gun muzzles, wings, missiles, canopy and nose stay where SM_Gidon_Wingman_Ivory.glb has them; metres, x bow, y up, z starboard."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from smooth import *
MIS = ((.33, 1.73), (-.33, 1.73))   # recessed missiles (y, |z|), x -4.35 to -1.75
SPLIT = ([-8.2, -6.5, -6.1, -1.4, 0, 2, 5, 7.2, 8], [-.12, -.12, -.50, -.52, -.42, -.28, -.20, -.27, -.33])   # white above this line, blue below; higher on the shroud
mir = lambda P: [P[0], P[1], np.abs(P[2])]
def fuselage(P):
    d = sweep(P, 0, [-6.2, -5.2, -3.6, -1, 1.4, 3.4, 5.0, 6.3, 7.3, 7.85, 7.97], [.2, .16, .12, .09, .08, .06, -.03, -.15, -.26, -.32, -.33], 0, [.22, .46, .62, .76, .81, .72, .49, .29, .16, .07, .02], [.3, .62, .88, 1.12, 1.18, 1.0, .76, .48, .24, .09, .02], [2.3] * 9 + [2, 2])
    return un(d, sweep(P, 0, [-6.4, -5, -3, -1.2, .4, 1.3], [1.0, 1.0, .96, .88, .78, .62], 0, [.45, .50, .48, .46, .40, .1], [.34, .38, .38, .42, .40, .1], 2.1), .3)   # back, from the canopy to the top engine
def nacelles(P):
    r = [.60, .64, .67, .67, .64, .54, .36, .17, .04]; x = [-7.1, -6.4, -5, -2, -.6, .4, 1.1, 1.55, 1.72]
    return un(sweep(P, 0, x, 0, 1.2, r, r, 2), sweep(P, 0, [-7.1, -6.4, -5, -4, -3.2, -2.6], 1.0, 0, [.57, .61, .62, .58, .40, .1], [.57, .61, .62, .58, .40, .1], 2), .1)
def ring(P):   # the shroud round all three nozzles, an ellipse with a rounded lip; t to the 8th power keeps the lip two grid steps thick (t squared came out saw-toothed)
    y, z = (P[1] - F(.3)), P[2]; q = np.sqrt((y / F(1.36)) ** 2 + (z / F(2.0)) ** 2) + F(1e-6); g = np.sqrt((y / F(1.36 ** 2)) ** 2 + (z / F(4.0)) ** 2) + F(1e-6); d = (q - 1) * q / g
    t = (P[0] + F(7.35)) / F(.80); return (np.sqrt(t ** 8 + (d / F(.115)) ** 2 + F(1e-9)) - 1) * F(.115)
def body(P, carve=True, troughs=True, rails=False):
    Q = mir(P); d = un(fuselage(P), nacelles(Q), .16)
    d = un(d, sweep(Q, 2, [.7, 1.8, 2.8, 3.45], [-3.55, -3.6, -3.72, -3.8], -.5, [2.35, 2.12, 1.9, 1.75], [.20, .155, .13, .11], 2.7), .28)
    d = un(d, sweep(Q, 0, [-5.75, -5.3, -4.2, -2.4, -1.2, -.7], -.5, 3.35, [.05, .19, .26, .26, .19, .09], [.05, .19, .25, .25, .19, .09], 2.3), .18)
    d = un(d, sweep(P, 0, [-6.3, -5.4, -4, -1.6, -.3, .4], [-.6, -.72, -.78, -.78, -.7, -.6], 0, [.05, .28, .42, .42, .24, .04], [.05, .16, .34, .36, .22, .04], 2.2), .35)   # keel
    d = un(d, sweep(Q, 0, [2.0, 2.7, 3.7, 4.5, 4.75], -.46, [.88, .92, .94, .95, .95], [.04, .15, .17, .12, .08], [.04, .17, .19, .12, .08], 2.2), .22)   # chin gun fairings
    d = un(d, sweep(Q, 2, [.6, 1.0, 1.42], [4.15, 4.2, 4.28], -.18, [.55, .36, .30], [.12, .09, .08], 2.4), .15); d = un(d, sweep(Q, 0, [3.65, 3.95, 4.4, 4.74, 4.82], -.18, 1.42, [.03, .13, .16, .14, .11], [.03, .16, .19, .17, .14], 2.4), .1)   # sensor pods
    d = un(d, ring(P), .07)
    for y, x, z in ((-.30, -4.7, 3.42), (-.72, -4.7, 3.42), (.03, 5.5, .60)): d = un(d, ell(Q, (x, y, z), (.24, .10, .13)), .08)
    t = np.array([-.8, .2, 1, 2, 3, 3.6, 4, 4.6, 5.1]); top = np.array([.86, .92, .92, .87, .81, .78, .68, .52, .38]); d = un(d, sweep(P, 0, t, top - .42, 0, .42, [.5, .84, .97, .98, .97, .90, .82, .62, .3], 4), .12)   # shoulders that carry the cockpit's rim, at the old skin's height
    for x, y, z, r in ((6.58, -.38, .43, (.34, .07, .115)),): d = un(d, ell(Q, (x, y, z), r), .07)   # where the pad crew plugs in the cable (Bay_Service_Points.csv)
    d = un(d, sweep(P, 0, [5.3, 5.55, 6.25, 6.5], .06, 0, [.05, .13, .13, .05], [.12, .33, .33, .12], 2.6), .1)   # seat of the nose turret, whose ring stands at (5.9, .20)
    if rails:
        for z in (2.25, 2.95): d = un(d, sweep(Q, 1, [-.5, -.3, 0, .085, .10], [-4.25, -4.25, -4.2, -4.2, -4.2], z, [.95, .85, .8, .8, .75], [.09, .05, .04, .045, .03], 3), .06)   # pylons: his missiles stand on them
    if troughs:
        for y, z in MIS: d = cut(d, cap(Q, (-4.42, y, z + .03), (-1.72, y, z + .03), .155), .02)
    if carve:
        d = cut(d, np.maximum(glass(P) + F(.045), F(.5) - P[1]), .02)
    return d
def glass(P): return sweep(P, 0, [.05, .45, 1.3, 2.2, 3.2, 4.0, 4.32], [1.0, .98, .86, .82, .72, .62, .58], 0, [.05, .36, .63, .66, .50, .24, .04], [.05, .42, .70, .76, .62, .32, .05], 2.05)
if __name__ == '__main__':
    import fast_simplification as FS; out = sys.argv[1]; h = float(sys.argv[2]) if len(sys.argv) > 2 else .04; n = int(sys.argv[3]) if len(sys.argv) > 3 else 40000; at = lambda fn, V: np.concatenate([np.asarray(fn([q[:, 0], q[:, 1], q[:, 2]])) for q in np.array_split(V.astype(F), 20)])
    def solid(fn, lo, hi, h, n):   # thinned to a game-sized count, then put back on the exact shape
        V, T, _ = mesh(fn, lo, hi, h)
        for a in (3, 6, 9):
            if len(T) > n * 1.1: V, T = FS.simplify(V, T.astype('i4'), target_count=n, agg=a)
        gr = lambda V: np.stack([at(fn, V + np.eye(3, dtype=F)[i] * F(.01)) - at(fn, V - np.eye(3, dtype=F)[i] * F(.01)) for i in range(3)], 1) / .02
        for _ in range(2): g = gr(V); V = V - np.clip(at(fn, V) / np.maximum((g * g).sum(1), .2), -h, h)[:, None] * g
        g = gr(V); return V.astype(F), T, (g / np.maximum(np.linalg.norm(g, axis=1), 1e-6)[:, None]).astype(F)
    V, T, N = solid(body, (-8.2, -1.35, -3.75), (8.05, 1.85, 3.75), h, n); G, S, GN = solid(glass, (0, .1, -.85), (4.4, 1.6, .85), .03, 3000); k = at(lambda P: body(P, False), G); S = S[(k[S] > -.03).any(1)]
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components as cc; c, l = cc(coo_matrix((np.ones(len(T)), (T[:, 0], T[:, 1])), (len(V),) * 2) + coo_matrix((np.ones(len(T)), (T[:, 1], T[:, 2])), (len(V),) * 2), directed=False)
    print('hull', len(T), 'triangles, pieces', c, np.bincount(l)[:6], 'box', V.min(0).round(2), V.max(0).round(2)); np.savez(out, V=V, T=T[:, ::-1], N=N, G=G, S=S[:, ::-1], GN=GN)
