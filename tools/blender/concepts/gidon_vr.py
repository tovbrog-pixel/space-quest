"""python3 gidon_vr.py <out dir> <folder with the ivory Gidon .glb files> [own_hull.py of shofar-unreal]   the smooth Gidons as game sections: the player's (SM_Gidon_VR_Hull, _Own, _NoseTurret, _RadIn, _RadOut), the wingman's and the patrols' (SM_GidonWing_VR_Hull, SM_GidonNavy_VR_Hull).
python3 gidon_vr.py paints <old SM_VR_Materials.glb> <new one> <folder with the ivory files>   the fleet's paints plus the Gidon's own. Shape: smooth_gidon.py. Metres, x bow, y up, z starboard.
The cuts run at ten times the size, because gamekit.cutby drops slivers under a square centimetre and the pilot sits a metre from this skin."""
import sys, os, io, csv, json, importlib.util; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gamekit import *; import yehoshua_vr as Y, fleetpaint as FP, smooth_gidon as SG, vrparts as VP; from PIL import Image
S10 = 10.0; TILE_M = 10.0
SHIPS = dict(Gidon=('SM_Gidon_Ivory', (('M_Decal_Gidon_T0_Dark', 'P0'), ('M_Decal_Gidon_T1', 'P1'), ('M_Decal_Gidon_T2_Dark', 'P2'))), GidonWing=('SM_Gidon_Wingman_Ivory', (('M_Decal_Gidon_Wingman_T3_Dark', 'W0'), ('M_Decal_Gidon_Wingman_T4', 'W1'))), GidonNavy=('SM_Gidon_Navy_Ivory', (('M_Decal_Gidon_Navy_T5_Dark', 'N0'), ('M_Decal_Gidon_Navy_T4', 'N1'))))
FP.FAR.update(Gidon_hot='rust', Gidon_suit='dark', glassOff='glass', ord='white')
def solid10(fn, lo, hi, h, n):   # closed skin of about n triangles, on the exact shape; positions in tenths of a metre
    V, T, _ = mesh(fn, lo, hi, h)
    for a in (3, 6, 9, 12):
        if len(T) > n * 1.1: V, T = FS.simplify(V.astype('f4'), T.astype('i4'), target_count=int(n), agg=a)
    V = V.astype('f8'); g = lambda V: grad(fn, V, .01)
    for _ in range(3): q = g(V); V = V - np.clip(field(fn, V) / np.maximum((q * q).sum(1), .2), -h, h)[:, None] * q
    N = g(V); N /= np.maximum(np.linalg.norm(N, axis=1), 1e-6)[:, None]; A = np.concatenate([V * S10, N], 1)[T]; f = np.cross(A[:, 1, :3] - A[:, 0, :3], A[:, 2, :3] - A[:, 0, :3]); bad = (f * A[..., 3:].mean(1)).sum(1) < 0
    if bad.mean() > .5: A = A[:, ::-1]
    return np.concatenate([A, np.zeros((*A.shape[:2], 2))], 2)
at = lambda fn: (lambda P: S10 * field(lambda q: fn(q), P[:, :3] / S10))   # a shape as a cutting line, on tenths
split = SG.PC(*SG.SPLIT); mz = lambda q: [q[0], q[1], np.abs(q[2])]
CONE = lambda q: SG.nacelles(mz(q)) - SG.fuselage(q)
RIM = lambda q: SG.glass(q) - F(.035)
SHR = lambda q: (np.sqrt(((q[1] - F(.3)) / F(1.36)) ** 2 + (q[2] / F(2.0)) ** 2) - F(.985))
TRO = lambda q: np.minimum(*[cap(mz(q), (-4.42, y, z + .03), (-1.72, y, z + .03), .158) for y, z in SG.MIS])
def skin(lod, troughs, rails, tub, hd=1):
    fn = lambda P: SG.body(P, tub, troughs, rails); mid = lod < 2; A = solid10(fn, (-8.2, -1.35, -3.75), (8.05, 1.85, 3.75), (.035, .045, .07, .08)[lod], (9000 * hd, 3000, 1100, 600)[lod]); X = lambda v, i=0: (lambda P: P[:, i] - v * S10); ch = lambda v: (lambda P: P[:, 0] + .9 * np.abs(P[:, 2]) - v * S10)
    box_ = lambda x0, x1, y0=-9, z1=9: (lambda lo, hi, c: (hi[:, 0] > x0 * S10) & (lo[:, 0] < x1 * S10) & (hi[:, 1] > y0 * S10) & (np.abs(c[:, 2]) < z1 * S10))
    L = [(X(0, 2), box_(-8, 8)), (lambda P: P[:, 1] - S10 * split(np.clip(P[:, 0] / S10, -8.2, 8)), None)] + [(ch(c + w * s), box_(*((3.4, 6.2) if c > 0 else (-7.5, -3.3)))) for c, w in ((5.75, .30), (-3.9, .32)) for s in (-1, 1)] + [(X(7.72), None), (X(-6.5), None), (at(SHR), box_(-8.3, -6.5))]
    if mid: L += [(X(.55), None), (at(CONE), box_(.5, 1.8)), (at(RIM), box_(-.1, 4.5, .4, .95))] + ([(at(TRO), box_(-4.7, -1.5))] if troughs else [])
    A = Y.cuts(A, *L); C = (A[..., :3].reshape(-1, 3) / S10); side = lambda f: (lambda v: np.take_along_axis(v, np.abs(v).argmax(1)[:, None], 1)[:, 0] < 0)(field(f, C).reshape(-1, 3))   # by the corner farthest from the line: a flat triangle's middle can lie across a curved line, which left teeth
    q = A[..., :3].mean(1) / S10; p = [q[:, 0], q[:, 1], q[:, 2]]; x, y, z = p; s = np.full(len(A), 'Fleet_hull', 'U14'); s[y < split(np.clip(x, -8.2, 8))] = 'Fleet_blue'; c = x + .9 * np.abs(z); s[(np.abs(c - 5.75) < .30) | (np.abs(c + 3.9) < .32)] = 'Fleet_blue'
    s[x > 7.72] = 'Fleet_dark'; s[(x < -6.5) & side(SHR)] = 'Fleet_dark'; s[(x > .55) & (x < 1.8) & side(CONE)] = 'Fleet_dark'
    if mid: s[side(RIM) & (y > .4)] = 'Fleet_dark'
    if troughs: s[side(TRO)] = 'Fleet_dark'
    A = boxuv(A, TILE_M * S10); A[..., :3] /= S10; return A, s
def plate(M, slot, c, u, half, th, r, shear, side, n):   # a flat panel with round corners and a rounded look: c middle, u its way out from the hull (y, z), half = (along x, along u)
    t = np.linspace(0, 2 * np.pi, n, endpoint=False) + np.pi / n; sg = lambda v: np.sign(np.round(v, 9)); a = sg(np.cos(t)) * (half[0] - r) + np.cos(t) * r; b = sg(np.sin(t)) * (half[1] - r) + np.sin(t) * r; u = np.array([0, *u], float); e = np.array([1., 0, 0]); nn = np.cross(e, u); P = np.array(c) + e * (a - shear * b)[:, None] + u * b[:, None]; o = []; s = np.array([1, 1, side])
    for g in (-1, 1):
        for i in range(n): k = (i + 1) % n; o.append([np.r_[(q + nn * g * th) * s, nn * g * s, (q - c)[0], (q - c) @ u] for q in (np.array(c), P[i], P[k])])
    for i in range(n):
        k = (i + 1) % n; w = [(P[j] - c) / np.linalg.norm(P[j] - c) for j in (i, k)]; v = lambda j, g: np.r_[(P[(i, k)[j]] + nn * g * th) * s, w[j] * s, 0, 0]; o += [[v(0, -1), v(1, -1), v(1, 1)], [v(0, -1), v(1, 1), v(0, 1)]]
    A = np.array(o); f = np.cross(A[:, 1, :3] - A[:, 0, :3], A[:, 2, :3] - A[:, 0, :3]); l = np.linalg.norm(f, axis=1); A, f = A[l > 1e-9], f[l > 1e-9]; bad = (f * A[..., 3:6].mean(1)).sum(1) < 0; A[bad] = A[bad][:, ::-1]; M.add(A, slot, 'x')
def radiators(M, out, lod=0):
    n = (32, 20, 8, 4)[lod]
    for side in (-1, 1):
        for y0, z0, y1, z1 in (((.36, 1.66, 1.62, 2.84), (-.40, 1.62, -1.34, 2.55)) if out else ((.17, 2.09, .86, 1.40), (-.17, 2.09, -.86, 1.40))):
            u = np.array([y1 - y0, z1 - z0]); l = np.hypot(*u); u /= l; c = np.array([-5.35, (y0 + y1) / 2, (z0 + z1) / 2]); k = .28 if out else 0; plate(M, 'Fleet_dark', c, u, (.95, l / 2), .022, .22 if out else .12, k, side, n)
            if lod < 3: plate(M, 'Gidon_hot' if out else 'Fleet_rad', c, u, (.85, l / 2 - .10), .029, .12 if out else .07, k, side, n)
            if lod < 2 and out: plate(M, 'Fleet_dark', c, u, (.03, l / 2 - .06), .034, .01, k, side, 8)
def pick(folder, name, slots):   # triangles (n, 3, 8) of some paints of a Gidon file
    j, B = GP.read(f'{folder}/{name}.glb'); o = {}
    for p in j['meshes'][0]['primitives']:
        m = j['materials'][p['material']]['name']
        if m in slots: o[m] = np.concatenate([GP.acc(j, B, p['attributes'][a]) for a in ('POSITION', 'NORMAL', 'TEXCOORD_0')], 1)[GP.acc(j, B, p['indices'])[:, 0].astype(int)].reshape(-1, 3, 8).astype('f8')
    return o
def letters(M, A, folder, ship, lod):
    """the game's own lettering and badges, laid on the new skin"""
    B = solid10(lambda P: SG.body(P, False), (-8.2, -1.35, -3.75), (8.05, 1.85, 3.75), .045, 9000) if ship == 'Gidon' else None   # his pylons stand on the badge
    if B is not None: B[..., :3] /= S10; A = B
    hit = Y.rays(A); name, marks = SHIPS[ship]; D = pick(folder, name, [m for m, _ in marks])
    for m, k in marks:
        for t in D[m].reshape(-1, 6, 8):   # one quad
            ax = int(np.abs(np.cross(t[1, :3] - t[0, :3], t[2, :3] - t[0, :3])).argmax()); a, b = [i for i in range(3) if i != ax]; q = t[:, [a, b]]; W = np.linalg.lstsq(np.c_[q, np.ones(6)], t[:, 6:8], rcond=None)[0]; lo, hi = q.min(0), q.max(0); sg = np.sign(t[:, ax].mean()) if ax == 2 else 1.; n = (14, 6)[lod], (5, 3)[lod]
            g = np.stack(np.meshgrid(np.linspace(lo[0], hi[0], n[0]), np.linspace(lo[1], hi[1], n[1]), indexing='ij'), -1); uv = np.concatenate([g, np.ones((*n, 1))], -1) @ W; P = np.zeros((*n, 3)); P[..., a], P[..., b] = g[..., 0], g[..., 1]
            if k in ('W0', 'N0'): P[..., 1] = (P[..., 1] - .045) * .72   # between the two missiles
            P[..., ax] = 6 * sg; d = np.zeros((n[0] * n[1], 3)); d[:, ax] = -sg; far, i, p = hit(P.reshape(-1, 3), d); assert (i >= 0).all(), (ship, m); N = A[i][:, :, 3:6].mean(1); N /= np.linalg.norm(N, axis=1)[:, None]; G = np.concatenate([p + N * .006, N, uv.reshape(-1, 2)], 1).reshape(*n, 8); a_, b_, c_, d_ = G[:-1, :-1], G[:-1, 1:], G[1:, 1:], G[1:, :-1]
            T = np.concatenate([np.stack([a_, b_, c_], 2), np.stack([a_, c_, d_], 2)]).reshape(-1, 3, 8); f = np.cross(T[:, 1, :3] - T[:, 0, :3], T[:, 2, :3] - T[:, 0, :3]); bad = (f * T[..., 3:6].mean(1)).sum(1) < 0; T[bad] = T[bad][:, ::-1]; M.add(T, 'Gidon_mark' + k, 'x')
def turret(M, lod=0, o=(0, 0, 0)):   # pivot in the middle of its ring
    n = (32, 16, 8, 5)[lod]; w = lambda p, d, prof, slot, k=n: M.add(move(lathe(p, d, prof, k), None, o), slot, 'x')
    w((0, -.03, 0), (0, 1, 0), [(0, .30), (.06, .295), (.10, .24), (.10, 0)], 'Fleet_dark'); w((0, .06, 0), (0, 1, 0), [(0, .21), (.08, .205), (.16, .17), (.21, .11), (.235, 0)], 'Fleet_hull')
    for s in (-1, 1): w((.08, .21, .085 * s), (1, 0, 0), [(0, .05), (.34, .045), (.35, .032), (1.14, .032), (1.16, .043), (1.28, .043), (1.281, .022), (1.15, .02), (1.15, 0)] if lod < 2 else [(0, .045), (1.28, .035)], 'Fleet_dark', max(4, n // 2))
    if lod < 2: w((.19, .16, 0), (1, .25, 0), [(-.03, .05), (.02, .04), (.025, 0)], 'lampW', 12)
def fittings(M, A, lod, troughs, own=False):
    n = (28, 12, 8, 5)[lod]; mid = lod < 2; hit = Y.rays(A); w = lambda p, d, prof, slot, k=n: M.add(lathe(p, d, prof, k), slot, 'x')
    for y, z, r in ((0, 1.2, .74), (0, -1.2, .74), (1.0, 0, .66)):
        w((-6.85, y, z), (-1, 0, 0), [(0, r * .80), (.25, r * .90), (.7, r), (1.02, r * .97), (1.05, r * .93), (1.02, r * .89), (.6, r * .78), (.55, r * .7)] if mid else [(0, r * .85), (1.05, r), (.55, r * .7)], 'nozzle'); w((-7.42, y, z), (-1, 0, 0), [(0, r * .72), (.02, r * .5), (.03, 0)], 'Fleet_plasma')
        if lod == 0: [w((-6.85 - f, y, z), (-1, 0, 0), [(0, r * .9), (.02, r * 1.02), (.06, r * 1.02), (.08, r * .9)], 'Fleet_dark') for f in (.35, .55, .75)]
    k = (14, 7, 5, 3)[lod]
    for s in (-1, 1):
        w((-.9, -.5, 3.35 * s), (1, 0, 0), [(0, .10), (.9, .075), (1.55, .07), (1.6, .10), (1.9, .10), (1.95, .07), (2.85, .065), (2.88, .095), (3.28, .095), (3.3, .06), (3.1, .05), (3.1, 0)] if mid else [(0, .10), (3.3, .09)], 'Fleet_dark', k); w((4.6, -.46, .95 * s), (1, 0, 0), [(0, .075), (1.25, .06), (1.27, .08), (1.58, .08), (1.6, .05), (1.4, .04), (1.4, 0)] if mid else [(0, .075), (1.6, .07)], 'Fleet_dark', k)
        w((4.79, -.18, 1.42 * s), (1, 0, 0), [(0, .115), (.04, .10), (.06, 0)], 'litC', k)
        if mid: w((.72, 0, 1.76 * s), (.35, 0, s), [(-.05, .10), (.03, .085), (.05, 0)], 'emi_5_2p3_0p68', k)
        if mid: w((-6.4, -.47, 1.36 * s), (0, 0, s), [(0, .10), (.20, .10), (.215, .085), (.215, .055), (.19, .05), (.19, 0)], 'Fleet_dark', k)   # the fuel filler, where the pad crew's hose ends
        if troughs and lod < 3:
            for y, z in SG.MIS: z = (z + .03) * s; w((-4.35, y, z), (1, 0, 0), [(0, 0), (0, .085), (.06, .105), (1.95, .105)] if mid else [(0, .1), (2.4, .1)], 'ord', k); mid and (w((-2.4, y, z), (1, 0, 0), [(0, .105), (.12, .105)], 'Raid_rust', k), w((-2.28, y, z), (1, 0, 0), [(0, .105), (.25, .10), (.42, .075), (.52, .035), (.54, 0)], 'Fleet_dark', k))
        if not troughs and lod < 3:   # under his wings: the scanner to starboard, the tank to port
            x0 = -2.7; w((x0 - 1.1, -1.12, 2.9 * s), (1, 0, 0), [(0, 0), (.02, .06), (.18, .15), (.5, .19), (1.75, .19), (2.0, .15), (2.12, .09), (2.14, 0)] if mid else [(0, .1), (.4, .19), (2.1, .15)], 'Fleet_hull' if s > 0 else 'Fleet_dark', k); mid and M.add(boxuv(loft([(-.98, x0, 2.9 * s, .50, .045), (-.62, x0 - .05, 2.9 * s, .62, .06)], 16, 2.6, 1, (True, True)), 10), 'Fleet_dark', 'x'); mid and s > 0 and w((-1.57, -1.12, 2.9), (1, 0, 0), [(-.02, .10), (.02, .085), (.045, 0)], 'litC', k); mid and s < 0 and [w((v, -1.12, -2.9), (1, 0, 0), [(0, .185), (.01, .196), (.10, .196), (.11, .185)], 'Civ_yellow', k) for v in (-3.2, -2.2)]
    for (o, d), c in (((( -5.3, -.5, -9), (0, 0, 1)), 'lampR'), (((-5.3, -.5, 9), (0, 0, -1)), 'emi_0p29_16_1'), (((-6.9, 9, 0), (0, -1, 0)), 'lampW')): M.add(octa(hit([o], [d])[2][0], (.05, .07, .13, .2)[lod]), c, 'x')
    if lod == 0:   # thrusters, flush: a dark dot each
        for x, y, z in ((-4.7, -.24, 9), (-4.7, -.78, 9), (5.5, .02, 9), (5.62, -.12, 9)):
            for s in (-1, 1):
                for dx in (-.11, .11): far, i, p = hit([[x + dx, y, z * s]], [[0, 0, -float(s)]]); N = A[i[0], :, 3:6].mean(0); w(p[0], N, [(-.02, .04), (.004, .038), (.0045, .024), (-.01, 0)], 'Fleet_dark', 10)
def pilot(M, folder, lod):
    D = pick(folder, 'SM_Gidon_Wingman_Ivory', ('M_FlightSuit', 'M_OrdnanceWhite', 'M_Black'))
    for m, slot in (('M_FlightSuit', 'Gidon_suit'), ('M_OrdnanceWhite', 'ord'), ('M_Black', 'Fleet_dark')): T = D[m]; lo, hi = T[..., :3].min(1), T[..., :3].max(1); T = T[(lo[:, 0] > 1.9) & (hi[:, 0] < 2.6) & (np.abs(T[..., 2]).max(1) < .45) & (lo[:, 1] > .79) & (hi[:, 1] < 1.425)]; M.add(T, slot, 'x')
    bx = lambda c, s: M.add(boxes(c, s, uvs=.1), 'Fleet_dark', 'x'); bx((2.1, .66, 0), (.42, .4, .5)); bx((1.72, .92, 0), (.14, .72, .42)); bx((3.05, .74, 0), (.35, .3, .7))
    for z in (-.2, .2): M.add(quad((2.87, .82, z + .1), (2.87, .82, z - .1), (2.873, .94, z - .1), (2.873, .94, z + .1), (-1., 0, 0))[:, ::-1] if False else (lambda q: q if np.cross(q[0, 1, :3] - q[0, 0, :3], q[0, 2, :3] - q[0, 0, :3])[0] < 0 else q[:, ::-1])(quad((2.87, .82, z + .1), (2.87, .82, z - .1), (2.87, .94, z - .1), (2.87, .94, z + .1), np.array([-1., 0, 0]))), 'litC', 'x')
def canopy(M, lod):
    G = solid10(SG.glass, (0, .1, -.85), (4.4, 1.6, .85), (.03, .04, .06, .08)[lod], (1400, 500, 120, 50)[lod]); k = field(lambda q: SG.body(q, False), G[..., :3].reshape(-1, 3) / S10).reshape(-1, 3); G = G[(k > -.03).any(1)]; G[..., :3] /= S10; M.add(G, 'Gidon_glass' if lod < 2 else 'glassOff', 'x')
def hull(ship, lod, folder):
    wing = ship != 'Gidon'; M = Model(); A, s = skin(lod, wing and lod < 3, not wing and lod < 3, lod < 2); M.add(A, s, 'x'); fittings(M, A, lod, wing)
    if lod < 2: letters(M, A, folder, ship, lod); pilot(M, folder, lod)
    canopy(M, lod)
    if wing: turret(M, lod, (5.9, .20, 0)); radiators(M, True, lod)
    return M.get()
def own(folder): M = Model(); A, s = skin(0, False, True, False, 1.3); M.add(A, s, 'x'); fittings(M, A, 0, False, True); letters(M, A, folder, 'Gidon', 0); return M.get()
def save(out, name, lod, A, k, _):
    if lod > 1: A, k = Y.far(A, k)
    names = sorted(set(k.tolist())); f = f'{out}/{name}' + (f'_LOD{lod}' if lod else '') + '.glb'; VP.write(f, A, np.array([names.index(x) for x in k]), names); print(os.path.basename(f), len(A), len(names), 'paints', flush=True)
def paints(old, new, folder):   # the fleet's library with the Gidon's own paints added at the end
    j, B = GP.read(old); have = {m['name'] for m in j['materials']}; add = [dict(name='Gidon_glass', alphaMode='BLEND', doubleSided=False, pbrMetallicRoughness=dict(baseColorFactor=[.012, .02, .03, .42], metallicFactor=0, roughnessFactor=.05)), dict(name='Gidon_hot', doubleSided=False, emissiveFactor=[1, .067, .019], pbrMetallicRoughness=dict(baseColorFactor=[.10, .012, .006, 1], metallicFactor=0, roughnessFactor=.6), extensions=dict(KHR_materials_emissive_strength=dict(emissiveStrength=.35))), dict(name='Gidon_suit', doubleSided=True, pbrMetallicRoughness=dict(baseColorFactor=[.074, .093, .06, 1], metallicFactor=0, roughnessFactor=.9))]
    for ship, (name, marks) in SHIPS.items():
        g, b = GP.read(f'{folder}/{name}.glb')
        for m, k in marks:
            q = next(x for x in g['materials'] if x['name'] == m); i = g['images'][g['textures'][q['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]; v = g['bufferViews'][i['bufferView']]; im = Image.open(io.BytesIO(bytes(b[v.get('byteOffset', 0):][:v['byteLength']]))).convert('RGBA'); im = im.resize([2 ** round(math.log2(e)) for e in im.size], Image.LANCZOS)   # sides that are powers of two, or Unreal makes no smaller copies
            o = io.BytesIO(); im.save(o, 'PNG'); j['images'].append(dict(name='T_Gidon_Mark' + k, mimeType='image/png', bufferView=GP.view(j, B, o.getvalue()))); j['textures'].append(dict(sampler=0, source=len(j['images']) - 1, name='T_Gidon_Mark' + k)); add.append(dict(name='Gidon_mark' + k, alphaMode='BLEND', doubleSided=False, pbrMetallicRoughness=dict(baseColorFactor=[1, 1, 1, 1], baseColorTexture=dict(index=len(j['textures']) - 1), metallicFactor=0, roughnessFactor=.5)))
    assert not have & {m['name'] for m in add}, 'these paints are in the file already'
    for m in add: i = len(j['materials']); j['materials'].append(m); q = np.array([[i, 0, 0, 0, 0, 1, 0, 1], [i + .9, 0, 0, 0, 0, 1, 1, 1], [i + .9, .9, 0, 0, 0, 1, 1, 0], [i, .9, 0, 0, 0, 1, 0, 0]], 'f4'); j['meshes'][0]['primitives'].append(GP.prim(j, B, q[[0, 1, 2, 0, 2, 3]], i))
    GP.write(new, j, B); print(len(add), 'paints added,', len(j['materials']), 'in all')
if __name__ == '__main__':
    if sys.argv[1] == 'paints': paints(*sys.argv[2:5]); sys.exit()
    out, folder = sys.argv[1:3]; os.makedirs(out, exist_ok=True); only = sys.argv[4] if len(sys.argv) > 4 else ''
    if not only or only == 'parts':
        M = Model(); turret(M); save(out, 'SM_Gidon_VR_NoseTurret', 0, *M.get())
        for n, o in (('RadIn', False), ('RadOut', True)): M = Model(); radiators(M, o); save(out, 'SM_Gidon_VR_' + n, 0, *M.get())
        save(out, 'SM_Gidon_VR_Own', 0, *own(folder)); sp = importlib.util.spec_from_file_location('own_hull', sys.argv[3]); H = importlib.util.module_from_spec(sp); sp.loader.exec_module(H); f = f'{out}/SM_Gidon_VR_Own.glb'; H.main(f, f)
    for ship in SHIPS:
        if only in ('', ship): [save(out, f'SM_{ship}_VR_Hull', l, *hull(ship, l, folder)) for l in range(4)]
