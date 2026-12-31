"""python3 crewfaction.py <full crew folder> <light crew folder> <motion.npz> <Bay folder>   The raiders and the freighter crews: the fleet's bodies (bodyset.py) in other clothes and gear.
Writes SK_Crew_<name>_L0..3.glb and T_Crew_<name>_BC, _ORM and _Hair_BC.png beside the fleet's, whose pictures it starts from.
Raiders: charcoal and oxblood, rust piping, plates on the shoulders, a strap across the chest, and masks, visors or helmets. Freighter hands: work jackets in the colors of the shipping lines, the skipper with a peaked cap."""
import sys, os, shutil, numpy as np; from PIL import Image
ARGS = sys.argv[1:5]; sys.argv = ['x', *ARGS]; import bodyset as B, glb, crewlight_uv as CU
OUT = ARGS[3]; I = B.ORDER.index
# name: body, jacket, trousers, piping, strip (dark, tablet glow, wand, white), gear. Colors as on screen, 0 to 255
WHO = dict(RaiderBoss=('Captain', (84, 13, 12), (27, 21, 21), None, ((24, 20, 20), (255, 46, 24), (255, 46, 24), (118, 84, 44)), ('pads', 'eye')),
           RaiderA=('OfficerC', (34, 28, 28), (26, 22, 22), (132, 44, 24), ((24, 21, 21), (255, 46, 24), (255, 46, 24), (104, 30, 18)), ('pads', 'mask', 'strap')),
           RaiderB=('RatingB', (37, 31, 30), (30, 26, 25), (120, 42, 24), ((30, 26, 26), (255, 46, 24), (255, 46, 24), (92, 30, 20)), ('pads', 'helmet', 'visor', 'mask', 'strap')),
           RaiderC=('RatingD', (48, 21, 17), (28, 24, 24), (96, 84, 76), ((30, 26, 26), (255, 46, 24), (255, 46, 24), (62, 54, 51)), ('pads', 'helmet', 'visor', 'strap')),
           CivilSkipper=('RatingC', (40, 62, 50), (92, 82, 62), (190, 176, 140), ((24, 38, 31), (125, 200, 255), (255, 140, 40), (205, 196, 170)), ('cap',)),
           CivilA=('RatingA', (172, 112, 36), (52, 54, 58), (88, 82, 72), None, ()), CivilB=('Exec', (122, 112, 96), (58, 50, 42), (160, 150, 130), None, ()), CivilC=('OfficerB', (26, 84, 88), (50, 50, 52), (170, 170, 160), None, ()))
def patch(c, r, az, el, n, m):   # part of an ellipsoid shell: azimuth from straight ahead, height angle, degrees
    a, e = np.radians(np.linspace(*az, n + 1)), np.radians(np.linspace(*el, m + 1)); P = np.array([[c[0] + r[0] * np.cos(q) * np.cos(t), c[1] + r[1] * np.cos(q) * np.sin(t), c[2] + r[2] * np.sin(q)] for q in e for t in a]); k = lambda i, j: j * (n + 1) + i
    F = [t for j in range(m) for i in range(n) for t in ((k(i, j), k(i + 1, j), k(i + 1, j + 1)), (k(i, j), k(i + 1, j + 1), k(i, j + 1)))]; return P, np.array(F)
def both(P, F): return np.vstack([P, P * [1, 1, 1] - 0]), np.vstack([F, F[:, ::-1] + len(P)])   # seen from inside as well
def gear(kind, V, w, lod):
    """parts at rest: points, faces, colour, {bone: share}"""
    s = (1, .7, .45, .3)[lod]; n = lambda v: max(3, int(v * s)); hc = (.010, 0, 1.545)
    if kind == 'helmet': return [(*patch(hc, (.150, .114, .128), (62, 298), (-28, 60), n(24), n(7)), 'dark', {'Head': 1}), (*patch(hc, (.150, .114, .128), (-62, 62), (14, 60), n(14), n(4)), 'dark', {'Head': 1}), (*patch(hc, (.150, .114, .128), (0, 360), (60, 90), n(24), n(3)), 'dark', {'Head': 1}), (*patch(hc, (.156, .012, .136), (-90, 90), (18, 88), n(6), n(6)), 'white', {'Head': 1})]
    if kind == 'visor': return [(*patch(hc, (.147, .110, .125), (-64, 64), (-13, 15), n(16), 2), 'dark', {'Head': 1}), (*patch(hc, (.1495, .112, .125), (-56, 56), (-7, 3), n(16), 1), 'glow', {'Head': 1})]
    if kind == 'eye': return [(*patch(hc, (.106, .090, .125), (4, 40), (-17, 0), n(8), 2), 'dark', {'Head': 1}), (*patch(hc, (.110, .093, .125), (10, 32), (-13, -5), n(6), 1), 'glow', {'Head': 1}), (*patch(hc, (.097, .094, .125), (38, 130), (-10, -4), n(10), 1), 'dark', {'Head': 1})]
    if kind == 'mask': return [(*patch((.022, 0, 1.470), (.142, .088, .062), (-78, 78), (-55, 34), n(14), n(6)), 'dark', {'Head': 1}), *[(*patch((.128, q * .045, 1.455), (.040, .026, .026), (-90, 90), (-90, 90), n(8), n(5)), 'white', {'Head': 1}) for q in (1, -1)]]
    if kind == 'pads': return [(*patch((-.004, q * .168, 1.322), (.088 - .012 * i, .076 + .012 * i, .066 - .024 * i), (0, 360), (-8, 90), n(16), n(5)), ('white', 'dark')[i], {'Chest': .45, f"Upper{'L' if q > 0 else 'R'}": .55}) for q in (1, -1) for i in (0, 1)]
    if kind == 'cap':
        c = (.006, 0, 1.578); P, F = patch(c, (.128, .102, .016), (0, 360), (-90, 0), n(24), 1); a = np.radians(np.linspace(-62, 62, n(14) + 1)); R = lambda k, z: np.c_[c[0] + (.128 + k) * np.cos(a), .102 / .128 * (.128 + k * .55) * np.sin(a), np.full(len(a), z)]; Q = np.vstack([R(0, 1.576), R(.062, 1.562)]); m = len(a); G = np.array([t for i in range(m - 1) for t in ((i, m + i, m + i + 1), (i, m + i + 1, i + 1))])
        return [(*patch(c, (.128, .102, .020), (0, 360), (-70, 40), n(24), 3), 'dark', {'Head': 1}), (*patch((c[0] - .004, 0, 1.592), (.134, .109, .056), (0, 360), (-6, 90), n(24), n(6)), 'white', {'Head': 1}), (*both(Q, G), 'dark', {'Head': 1})]
    if kind == 'strap':   # a band from the left shoulder to the right hip, laid on the jacket as it is
        m = n(36); a = np.linspace(0, 2 * np.pi, m, endpoint=False); body = (w[:, I('Chest')] + w[:, I('Spine')] + w[:, I('Pelvis')]) > .72; C = V[body]; r = np.zeros((2, m)); z = 1.19 + .13 * np.sin(a)
        for j, dz in enumerate((-.024, .024)):
            for i in range(m): q = np.array([np.cos(a[i]), np.sin(a[i])]); D = C[np.abs(C[:, 2] - z[i] - dz) < .03][:, :2] - [.02, 0]; t = D @ [-q[1], q[0]]; near = np.abs(t) < .035; r[j, i] = (D[near] @ q).max() + .009 if near.any() else np.nan
            r[j] = np.interp(np.arange(m), np.flatnonzero(~np.isnan(r[j])), r[j][~np.isnan(r[j])])
        r = np.maximum(r[0], r[1]); r = np.maximum(r, (np.roll(r, 1) + np.roll(r, -1)) / 2); P = np.vstack([np.c_[.02 + r * np.cos(a), r * np.sin(a), z + d] for d in (-.026, .026)]); F = np.array([t for i in range(m) for t in ((i, (i + 1) % m, m + (i + 1) % m), (i, m + (i + 1) % m, m + i))]); return [(P, F, 'dark', {'Chest': .7, 'Spine': .3})]
def geom(name, lod):
    src, *_, strip, g = WHO[name]
    V, F, U, M, w, _ = B.body(src, '', lod); o = len(V); Vs, Fs, Us, Ms, Ws = [V], [F], [U], [M], [w]
    if 'helmet' in g: hair = np.unique(F[M == 1]); V = V.copy(); V[hair] = (V[hair] - [.01, 0, 1.545]) * .82 + [.01, 0, 1.545]; Vs[0] = V   # the hair stays under the shell
    if 'cap' in g: hair = np.unique(F[M == 1]); V = V.copy(); up = hair[V[hair, 2] > 1.575]; V[up, 2] = 1.575 + (V[up, 2] - 1.575) * .6; Vs[0] = V
    for k in g:
        for P, T, col, bones in gear(k, V, w, lod): u, v = CU.strip_uv(col); x = np.zeros((len(P), len(B.ORDER))); [x.__setitem__((slice(None), I(b)), q) for b, q in bones.items()]; Vs.append(P); Fs.append(T + o); o += len(P); Us.append(np.tile([u, 1 - v], (len(T), 3, 1))); Ms.append(np.zeros(len(T), M.dtype)); Ws.append(x)
    return tuple(map(np.concatenate, (Vs, Fs, Us, Ms, Ws)))
def make(name):
    for lod in range(4): V, F, U, M, w = geom(name, lod); glb.skin(f'{OUT}/SK_Crew_{name}_L{lod}.glb', V, F, U, M, [f'Crew_{name}', f'Crew_{name}_Hair'], B.BONES, w); print(name, lod, len(F), end='; ')
    print()
def dye(name):
    src, jacket, legs, pipe, strip, _ = WHO[name]; a = np.asarray(Image.open(f'{OUT}/T_Crew_{src}_BC.png').convert('RGB')).astype('f4'); H = len(a); r, g, b = a[..., 0], a[..., 1], a[..., 2]; L = a @ [.3, .59, .11]; sat = a.max(-1) - a.min(-1); o = a.copy()
    if src == 'Captain': top = (sat < 26) & (L > 150) & (b < r + 2); cloth = (b > r + 5) & (L < 70)
    else: cloth = (b > r + 8) & (L < 125); split = 58 if src[0] == 'R' else 32; top = cloth & (L > split); cloth &= ~top
    for m, c in ((top, jacket), (cloth, legs)): o[m] = np.clip(L[m] / np.median(L[m]), .4, 1.7)[:, None] * c
    if pipe: m = (sat < 32) & (L > 95) & (b >= r - 2) & ~top & ~cloth; o[m] = np.clip(L[m] / np.median(L[m]), .5, 1.4)[:, None] * pipe
    h = int(CU.STRIP_H * H)
    if strip: [o.__setitem__((slice(H - h, None), slice(i * H // 4, (i + 1) * H // 4)), c) for i, c in enumerate(strip)]
    Image.fromarray(np.clip(o, 0, 255).astype('u1')).save(f'{OUT}/T_Crew_{name}_BC.png'); [shutil.copy(f'{OUT}/T_Crew_{src}_{k}.png', f'{OUT}/T_Crew_{name}_{k}.png') for k in ('ORM', 'Hair_BC')]; print(name, 'dyed', round(float(top.mean()), 3), round(float(cloth.mean()), 3))
if __name__ == '__main__': [(dye(n), make(n)) for n in WHO]
