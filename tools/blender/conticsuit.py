"""python3 conticsuit.py <full crew folder> <pictures of conticart.py> <out folder>   The brothers' pressure suits, made with bones so that they can move.
Writes suit.npz: points at rest (x ahead, y left, z up, soles at 0), faces, slots, bone weights, and per-point numbers for the paint. mesh(bpy, D, npz, who) makes the Blender mesh."""
import sys, os, math
import numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, label, binary_fill_holes
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); pi = math.pi
B21 = ['Pelvis', 'Spine', 'Chest', 'Neck', 'Head', 'UpperL', 'ForeL', 'HandL', 'UpperR', 'ForeR', 'HandR', 'ThighL', 'CalfL', 'FootL', 'ThighR', 'CalfR', 'FootR', 'GripL', 'GripR', 'TipL', 'TipR', 'ThumbL', 'ThumbR']
SLOT = ['Cloth', 'Rubber', 'Shell', 'Visor', 'Grey', 'Metal', 'Patch', 'Lamp', 'Glow', 'Tag']
def rot(a, t): from scipy.spatial.transform import Rotation as Ro; a = np.array(a, float); return Ro.from_rotvec(a / np.linalg.norm(a) * t).as_matrix()
def fk(sk, loc, root=np.eye(3), at=None):
    G, T = {}, {}
    for b, (p, h) in sk.items():
        h = np.array(h, float)
        if p is None: G[b], T[b] = np.eye(3), np.zeros(3)
        elif b == 'Pelvis': G[b] = root @ loc.get(b, np.eye(3)); T[b] = h if at is None else np.array(at, float)
        else: G[b] = G[p] @ loc.get(b, np.eye(3)); T[b] = T[p] + G[p] @ (h - np.array(sk[p][1], float))
    return G, T
def bend(sk, V, w, names, G, T):
    P = np.zeros_like(V)
    for i, b in enumerate(names):
        k = w[:, i]; u = k > 1e-4
        if u.any(): P[u] += k[u, None] * ((V[u] - np.array(sk[b][1], float)) @ G[b].T + T[b])
    return P
def level(pts, r, h, blur, keep=None):   # the skin at distance r (one number a point) from a cloud of points, as a closed smooth surface
    from skimage.measure import marching_cubes
    lo, hi = pts.min(0) - r.max() - 4 * h, pts.max(0) + r.max() + 4 * h; n = np.ceil((hi - lo) / h).astype(int) + 1; g = np.stack(np.meshgrid(*[lo[i] + np.arange(n[i]) * h for i in range(3)], indexing='ij'), -1); d, i = cKDTree(pts).query(g.reshape(-1, 3), workers=-1, distance_upper_bound=0.12); rr = r[np.minimum(i, len(r) - 1)]; f = np.where(np.isfinite(d), d, 0.12) - rr; f = f.reshape(n); solid = binary_fill_holes(f < 0); f = np.where(solid & (f > -h), -0.02, f); f = np.where(solid, np.minimum(f, -0.001), f); lab, m = label(solid); big = np.bincount(lab.ravel())[1:].argmax() + 1; f = np.where(solid & (lab != big), 0.05, f); f = gaussian_filter(f, blur); v, F, _, _ = marching_cubes(f, 0.0); return v * h + lo, F[:, ::-1]
def outward(V, F): t = V[F]; return F if np.einsum('ij,ij->i', t[:, 0], np.cross(t[:, 1], t[:, 2])).sum() > 0 else F[:, ::-1]
def normals(V, F):
    c = np.cross(V[F[:, 1]] - V[F[:, 0]], V[F[:, 2]] - V[F[:, 0]]); n = np.zeros_like(V); [np.add.at(n, F[:, k], c) for k in range(3)]; return n / np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None]
def make(crewdir):
    os.environ['CREW'] = crewdir; import crew
    W = crew.who('RatingC'); sk = crew._C['sk']; names = [str(b) for b in W['bones']]; sk = {b: v for b, v in sk.items()}; crew.shoes(W); mn = [str(n) for n in W['names']]; w = W['w'].astype(float); V0 = W['v'].astype(float); f = W['f']
    drop = np.isin(W['m'], [i for i, n in enumerate(mn) if n.startswith(('Hair', 'Eyes', 'Onyx', 'Steel', 'Board', 'Lace', 'Flash', 'Nickel', 'Braid', 'Ribbon'))]); head = sum(w[:, names.index(b)] for b in ('Head', 'Jaw', 'LidL', 'LidR')); f = f[~drop & (head[f].max(1) < 0.5)]
    # arms out and legs a little apart, so that sleeves and trunk do not grow together
    loc = {'UpperL': rot((1, 0, 0), 0.95), 'UpperR': rot((1, 0, 0), -0.95), 'ThighL': rot((1, 0, 0), 0.16), 'ThighR': rot((1, 0, 0), -0.16), 'FootL': rot((1, 0, 0), -0.16), 'FootR': rot((1, 0, 0), 0.16)}; G, T = fk(sk, loc); P = bend(sk, V0, w, names, G, T); P -= 0
    a = P[f]; R = np.random.default_rng(2); ar = np.linalg.norm(np.cross(a[:, 1] - a[:, 0], a[:, 2] - a[:, 0]), axis=1); hand = sum(w[:, i] for i, b in enumerate(names) if b[:4] in ('Hand', 'Grip', 'Thum') or b[:3] == 'Tip'); hf = hand[f].mean(1)
    def cloud(sel, n): p = ar * sel; i = R.choice(len(f), n, p=p / p.sum()); u = R.dirichlet((1, 1, 1), n)[:, :, None]; return (a[i] * u).sum(1), (w[f[i]] * u).sum(1)
    pb, wb = cloud(hf < 0.6, 260000); ph, wh = cloud(hf > 0.25, 160000); V, F, S, X = [], [], [], []; off = 0; out = {}
    col = lambda W_, *b: sum(W_[:, names.index(x)] for x in b)
    foot = col(wb, 'FootL', 'FootR', 'ToeL', 'ToeR'); leg = col(wb, 'CalfL', 'CalfR', 'ThighL', 'ThighR'); trunk = col(wb, 'Pelvis', 'Spine', 'Chest'); r = 0.040 + 0.006 * leg - 0.012 * foot + 0.008 * trunk; Vb, Fb = level(pb, r, 0.0085, 1.7)
    hv = []
    for s in (1, -1): k = (ph[:, 1] * s) > 0; v, g = level(ph[k], np.full(k.sum(), 0.0085), 0.0042, 1.2); hv.append((v, g))
    H = {b: np.array(h, float) for b, (p, h) in sk.items()}; Hp = {b: T[b] for b in sk}
    def weigh(v, src, ws, k): d, i = cKDTree(src).query(v, k=k, workers=-1); q = 1 / (d + 0.012) ** 2; q /= q.sum(1, keepdims=True); return (ws[i] * q[:, :, None]).sum(1)
    parts = []
    # --- the cloth, with bellows at the joints and loose folds between ---
    Vb = np.asarray(Vb); Fb = outward(Vb, Fb); wv = weigh(Vb, pb, wb, 24); n = normals(Vb, Fb); amp = np.zeros(len(Vb)); band = np.zeros(len(Vb)); grey = np.zeros(len(Vb)); boot = np.zeros(len(Vb)); from_ = lambda *b: col(wv, *b)
    for S_ in 'LR':
        for A, J, E, own, wide, col_t in (('Upper', 'Fore', 'Hand', ('Upper', 'Fore'), 0.075, 0.55), ('Thigh', 'Calf', 'Foot', ('Thigh', 'Calf'), 0.095, 0.62)):
            for p, q, who in ((A, J, own[0]), (J, E, own[1])):
                a0, a1 = Hp[p + S_], Hp[q + S_]; L = np.linalg.norm(a1 - a0); d = (a1 - a0) / L; t = (Vb - a0) @ d; on = np.clip(from_(who + S_) * 1.5 - 0.25, 0, 1); joint = L if who == own[0] else 0.0; near = np.exp(-(((t - joint) / wide) ** 4)); amp += on * near * 0.0065 * np.cos((t - joint) * 2 * pi / 0.038)
                if who == own[0]: band = np.maximum(band, on * np.clip(1 - np.abs(t - L * col_t) / 0.055, 0, 1))
                else: grey = np.maximum(grey, on * np.clip(1 - np.abs(t - (L - 0.030 if A == 'Upper' else L - 0.075)) / 0.07, 0, 1))
        boot = np.maximum(boot, np.clip(from_('Foot' + S_, 'Toe' + S_) * 1.0, 0, 1))
    z = Vb[:, 2]; tr = np.clip(from_('Pelvis', 'Spine', 'Chest') * 1.4 - 0.3, 0, 1); y = Vb[:, 1]; cx = (Vb[:, 0].max() + Vb[:, 0].min()) / 2; back = np.clip((-Vb[:, 0] - 0.02) / 0.07, 0, 1); back = back * back * (3 - 2 * back); waist = 0.888 + 0.115 * np.minimum(np.abs(y) / 0.15, 1.2) ** 2.2; hem = 1.020
    zb = 1.045 * (1 - back) + np.minimum(waist - 0.030, 1.045) * back; belt = tr * np.clip(1 - np.abs(z - zb) / 0.052, 0, 1); sm = lambda v, e: np.clip(v / e + 0.5, 0, 1); bare = tr * back * sm(z - waist, 0.014) * sm(hem - z, 0.014)   # the plumber's look: a heavy belt drags the trousers down behind, and the skin-coloured inner suit shows
    fade = np.clip((hem - 0.012 - z) / 0.07, 0, 1) ** 0.6; amp += back * tr * (0.011 * np.exp(-((z - waist + 0.010) / 0.011) ** 2) * (np.abs(y) < 0.16) + 0.007 * np.exp(-((z - hem - 0.008) / 0.010) ** 2) * (np.abs(y) < 0.15)); cheeks = bare * (0.021 * np.exp(-((np.abs(y) - 0.047) / 0.036) ** 2) - 0.004 - 0.020 * np.exp(-(y / 0.0085) ** 2)) * fade; crease = bare * np.exp(-(y / 0.0075) ** 2) * fade; amp += tr * np.exp(-((z - 1.135) / 0.045) ** 4) * 0.006 * np.cos((z - 1.135) * 2 * pi / 0.036)
    rnd = np.zeros(len(Vb)); q = Vb * [1, 1, 1]
    for _ in range(26): k = R.normal(0, 1, 3) * [22, 22, 34]; rnd += np.sin(q @ k + R.uniform(0, 6.28))
    rnd /= 26 ** 0.5; amp += 0.0030 * np.clip(rnd, -1.6, 1.6) * (1 - boot) * (1 - bare); amp -= 0.004 * (belt > 0.5) * (1 - back); amp += cheeks; Vb = Vb + n * amp[:, None]
    parts.append(dict(v=Vb, f=Fb, s=np.where((boot[Fb].min(1) > 0.55), 0, 0), w=wv, x=np.column_stack([band, np.maximum(grey, belt), boot, bare, crease])))
    for v, g in hv: g = outward(v, g); parts.append(dict(v=v, f=g, s=np.full(len(g), 1), w=weigh(v, ph, wh, 12), x=np.zeros((len(v), 5))))
    # --- hard parts, drawn on the body as it stands at rest, each on one bone ---
    import machinehd as M
    class Bag:
        def __init__(s): s.v, s.f, s.k, s.o, s.m = [], [], [], 0, []
        def add(s, k, V_, F_):
            V_ = np.asarray(V_, float); s.v.append(V_)
            for q_ in F_: s.f += [(q_[0] + s.o, q_[i] + s.o, q_[i + 1] + s.o) for i in range(1, len(q_) - 1)]; s.m += [SLOT.index(k)] * (len(q_) - 2)
            s.o += len(V_); return s
    def hard(bone, draw, uvs=None):
        b = Bag(); draw(b); v = np.concatenate(b.v); x = np.zeros((len(v), len(names))); x[:, names.index(bone)] = 1; v = (v - H[bone]) @ G[bone].T + T[bone]; parts.append(dict(v=v, f=np.array(b.f), s=np.array(b.m), w=x, x=np.zeros((len(v), 5))))
    def rbox(b, k, c, d, r=0.02, seg=3): v, g = M.cube(k, d, r, seg); b.add(k, v + np.array(c), g)
    L = lambda b, k, a, d, prof, m=48: M.lathe(b, k, a, d, prof, m); hc = np.array([0.012, 0, 1.578])
    def helmet(b):
        nv, nu = 40, 72; th = np.linspace(0.0, pi * 0.80, nv); u = np.arange(nu) * 2 * pi / nu; v = np.stack([np.outer(np.sin(th), np.cos(u)) * 1.02, np.outer(np.sin(th), np.sin(u)) * 0.95, np.outer(np.cos(th), np.ones(nu))], -1).reshape(-1, 3) * 0.182
        d = v / np.linalg.norm(v, axis=1)[:, None]; face = d @ np.array([0.985, 0, -0.03]) ; ang = np.arctan2(d[:, 1], d[:, 0]); el = np.arcsin(np.clip(d[:, 2], -1, 1)); inside = np.maximum(np.abs(ang) / 1.12, np.abs(el + 0.02) / 0.62); inside = np.where(d[:, 0] > 0, (np.abs(ang / 1.12) ** 3.2 + np.abs((el + 0.02) / 0.62) ** 3.2) ** (1 / 3.2), 9); v = v * (1 - 0.055 * np.clip((1.02 - inside) / 0.05, 0, 1) + 0.035 * np.exp(-((inside - 1.07) / 0.055) ** 2))[:, None]
        g = [(i * nu + j, (i + 1) * nu + j, (i + 1) * nu + (j + 1) % nu, i * nu + (j + 1) % nu) for i in range(nv - 1) for j in range(nu)]; ins = np.array([inside[list(q)].mean() for q in g]); b.add('Shell', v + hc, [q for q, t in zip(g, ins) if t >= 1.0]); b.add('Rubber', v + hc, [q for q, t in zip(g, ins) if 0.95 <= t < 1.0])
        uu, vv = np.meshgrid(np.linspace(-1.12, 1.12, 40), np.linspace(-0.64, 0.60, 26)); p = np.stack([np.cos(vv) * np.cos(uu) * 1.02, np.cos(vv) * np.sin(uu) * 0.95, np.sin(vv)], -1).reshape(-1, 3) * 0.178; b.add('Visor', p + hc, [(i * 40 + j, i * 40 + j + 1, (i + 1) * 40 + j + 1, (i + 1) * 40 + j) for i in range(25) for j in range(39) if (abs((uu[i, j] + uu[i, j + 1]) / 2 / 1.12) ** 3.2 + abs(((vv[i, j] + vv[i + 1, j]) / 2 + 0.02) / 0.62) ** 3.2) < 1.06])
        t = np.linspace(0, 2 * pi, 121)[:-1]; e = lambda q: np.sign(q) * np.abs(q) ** (2 / 3.2); a_, l_ = 1.12 * e(np.cos(t)), 0.62 * e(np.sin(t)) - 0.02; c = np.stack([np.cos(l_) * np.cos(a_) * 1.02, np.cos(l_) * np.sin(a_) * 0.95, np.sin(l_)], 1); tn = np.roll(c, -1, 0) - np.roll(c, 1, 0); tn /= np.linalg.norm(tn, axis=1)[:, None]; side = np.cross(c, tn); m_ = 10; al = np.arange(m_) * 2 * pi / m_   # a rubber seal round the visor
        v = (c * 0.181)[:, None] + np.cos(al)[None, :, None] * side[:, None] * 0.0125 + np.sin(al)[None, :, None] * c[:, None] * 0.009; b.add('Grey', v.reshape(-1, 3) + hc, [(i * m_ + j, (i + 1) % 120 * m_ + j, (i + 1) % 120 * m_ + (j + 1) % m_, i * m_ + (j + 1) % m_) for i in range(120) for j in range(m_)])
        for s in (1, -1): rbox(b, 'Grey', hc + [0.045, s * 0.172, 0.075], (0.10, 0.040, 0.055), 0.012); L(b, 'Lamp', hc + [0.095, s * 0.172, 0.075], (1, 0, 0), [(0, 0.018), (0.004, 0.017), (0.006, 0.0)], 16)
    hard('Head', helmet)
    def neck(b): L(b, 'Metal', (0.005, 0, 1.395), (0, 0, 1), [(0.0, 0.10), (0.0, 0.142), (0.012, 0.152), (0.030, 0.152), (0.036, 0.143), (0.050, 0.140), (0.056, 0.130), (0.056, 0.09)], 56)
    hard('Chest', neck)
    def pack(b):
        rbox(b, 'Shell', (-0.262, 0, 1.285), (0.20, 0.43, 0.46), 0.05, 5); rbox(b, 'Grey', (-0.255, 0, 1.545), (0.14, 0.30, 0.09), 0.03, 4); [rbox(b, 'Grey', (-0.25, s * 0.232, 1.265), (0.13, 0.05, 0.34), 0.022, 4) for s in (-1, 1)]; rbox(b, 'Grey', (-0.262, 0, 1.045), (0.17, 0.36, 0.05), 0.02, 3)
        rbox(b, 'Metal', (-0.364, 0, 1.300), (0.012, 0.375, 0.262), 0.005, 1); rbox(b, 'Metal', (-0.364, 0, 1.112), (0.010, 0.24, 0.062), 0.004, 1); [L(b, 'Glow', (-0.363, y, 1.465), (-1, 0, 0), [(0, 0.010), (0.004, 0.009), (0.006, 0)], 14) for y in (-0.10, -0.06, 0.10)]; [L(b, 'Metal', (-0.372, y, z_), (-1, 0, 0), [(0, 0.007), (0.003, 0.006), (0.004, 0)], 10) for y in (-0.176, 0.176) for z_ in (1.182, 1.418)]
        [M.hose(b, 'Rubber', [(-0.20, s * 0.14, 1.50), (-0.13, s * 0.20, 1.50), (-0.02, s * 0.20, 1.45), (0.085, s * 0.13, 1.36), (0.155, s * 0.07, 1.27)], 0.014) for s in (-1, 1)]; M.ring(b, 'Metal', (-0.262, 0.15, 1.008), (1, 0, 0), 0.028, 0.006, 24, 8)
        x0 = -0.3716
        for k, cz, hy, hz in (('Patch', 1.300, 0.170, 0.120), ('Tag', 1.112, 0.11, 0.026)): b.add(k, [(x0, hy, cz - hz), (x0, -hy, cz - hz), (x0, -hy, cz + hz), (x0, hy, cz + hz)], [(0, 1, 2, 3)][::1])
    hard('Chest', pack)
    def chest(b): rbox(b, 'Grey', (0.168, 0, 1.245), (0.07, 0.21, 0.135), 0.015, 3); [L(b, 'Metal', (0.203, y, 1.215), (1, 0, 0), [(0, 0.016), (0.012, 0.014), (0.014, 0)], 16) for y in (-0.07, -0.025)]; rbox(b, 'Glow', (0.2045, 0.045, 1.27), (0.004, 0.075, 0.038), 0.0015, 1); [L(b, 'Glow', (0.203, y, 1.275), (1, 0, 0), [(0, 0.007), (0.003, 0.006), (0.004, 0)], 10) for y in (-0.075, -0.05)]
    hard('Chest', chest)
    def belt_(b): [rbox(b, 'Grey', (0.02, s * 0.218, 0.955), (0.13, 0.055, 0.12), 0.018, 3) for s in (-1, 1)]; rbox(b, 'Metal', (0.172, 0, 1.045), (0.02, 0.07, 0.045), 0.006, 2)
    hard('Pelvis', belt_)
    for S_, s in (('L', 1), ('R', -1)):
        hard('Fore' + S_, lambda b: L(b, 'Metal', H['Hand' + S_] + [0, 0, 0.052], (0, 0, -1), [(0, 0.05), (0, 0.062), (0.008, 0.066), (0.026, 0.066), (0.032, 0.060), (0.032, 0.03)], 32))
    V = []; Fs = []; ss = []; ws = []; xs = []; o = 0
    for q in parts: V.append(q['v']); Fs.append(np.asarray(q['f']) + o); ss.append(q['s']); ws.append(q['w']); xs.append(q['x']); o += len(q['v'])
    V, Fs, ss, ws, xs = map(np.concatenate, (V, Fs, ss, ws, xs))
    # fold every bone's weight into the 23 that move, then take the suit back from the spread pose
    keep = np.zeros((len(V), len(B21)))
    for i, b in enumerate(names):
        while b not in B21: b = sk[b][0] if sk[b][0] and b != 'Pelvis' and sk[b][0] != 'Root' else 'Pelvis'
        keep[:, B21.index(b)] += ws[:, i]
    top = np.argsort(-keep, 1)[:, :4]; m = np.zeros_like(keep); np.put_along_axis(m, top, np.take_along_axis(keep, top, 1), 1); m /= m.sum(1, keepdims=True)
    return dict(v=V, f=Fs, s=ss, w=m, x=xs, bindG=np.array([G[b] for b in B21]), bindT=np.array([T[b] for b in B21]), parent=np.array([B21.index(sk[b][0]) if sk[b][0] in B21 else -1 for b in B21]), rest=np.array([sk[b][1] for b in B21]), bones=np.array(B21))
def skin(Z, G, T):
    """Where the suit's points go for bone turns G and places T (both n by bones)."""
    V = Z['v']; w = Z['w']; P = np.zeros_like(V)
    for i in range(w.shape[1]):
        u = w[:, i] > 1e-4
        if u.any(): P[u] += w[u, i, None] * (((V[u] - Z['bindT'][i]) @ Z['bindG'][i]) @ G[i].T + T[i])
    return P
if __name__ == '__main__': Z = make(os.path.abspath(sys.argv[1])); np.savez_compressed(sys.argv[2], **Z); print('points', len(Z['v']), 'faces', len(Z['f']), 'by slot', np.bincount(Z['s']))
