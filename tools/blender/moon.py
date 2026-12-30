"""The proposed new moon: one height and colour function for the whole 60 km globe (metres over the round datum), used for the maps and for the close views.
Highlands, dark lava plains, ranges of branching ridges, craters of every size with rays on the young ones, and four canyon systems with side canyons.
Kept from the game: radius, Mitzpe's place and its level plain (flat to 4 km, open to 11 km), and the Rift passing 12 km from the base.
python3 moon.py maps <out dir> [width]   writes T_Moon_New_BaseColor.png, _Height16.png, _Normal.png and canyons.json"""
import math, sys, os, json
import numpy as np
from numba import njit, prange
U = lambda v: np.array(v, float) / np.linalg.norm(v)
R = 60000.0; B = U([0.3, 0.25, 0.92]); _u = U(np.array([0, 1.0, 0]) - B * B[1]); N1 = U(B * 0.2 + _u * math.sqrt(1 - 0.04)); T1 = U(np.cross(N1, B)); T2 = U(np.cross(N1, T1))
@njit(fastmath=True)
def hs(x, y, z, s):
    h = (x * 374761393 + y * 668265263 + z * 2147483647 + s * 1274126177) & 0xffffffff; h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff; h = ((h ^ (h >> 16)) * 2246822519) & 0xffffffff; return ((h ^ (h >> 15)) & 0xffffffff) / 4294967296.0
@njit(fastmath=True)
def vn(x, y, z, s):   # smooth noise, -1 to 1
    i, j, k = int(math.floor(x)), int(math.floor(y)), int(math.floor(z)); f, g, e = x - i, y - j, z - k; f = f * f * f * (f * (f * 6 - 15) + 10); g = g * g * g * (g * (g * 6 - 15) + 10); e = e * e * e * (e * (e * 6 - 15) + 10); t = 0.0
    for a in range(2):
        for b in range(2):
            for c in range(2): t += hs(i + a, j + b, k + c, s) * (f if a else 1 - f) * (g if b else 1 - g) * (e if c else 1 - e)
    return t * 2 - 1
@njit(fastmath=True)
def fbm(x, y, z, f, n, s, gain=0.5):
    t, a, m = 0.0, 1.0, 0.0
    for i in range(n): t += a * vn(x * f + i * 17.3, y * f - i * 9.1, z * f + i * 5.7, s + i); m += a; a *= gain; f *= 2.03
    return t / m
@njit(fastmath=True)
def ss(x, a, b): t = min(1.0, max(0.0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
@njit(fastmath=True)
def ridged(x, y, z, f, n, s):
    t, a, w = 0.0, 0.5, 1.0
    for i in range(n):
        r = 1 - abs(vn(x * f + i * 3.1, y * f + i * 7.7, z * f - i * 1.3, s + i)); r = r * r * r * w; t += a * r; w = min(1.0, r * 1.9 + 0.12); a *= 0.52; f *= 2.11
    return t
@njit(fastmath=True)
def bowl(q, s, kind):   # height of a crater at q radii from its middle, for radius s metres: bowls when small, flat floors, terraces and a central peak when large
    if q > 3: return 0.0
    big = ss(s, 1800, 4500); dep = s * (0.36 - 0.2 * big) * kind; rim = dep * 0.26
    if q >= 1: return rim * (q ** -3.2) * ss(3 - q, 0, 1.0)
    p = q ** (2.1 + 3.0 * big); w = p * (dep + rim) - dep
    if big > 0: w += big * dep * 0.05 * math.sin(min(1.0, max(0.0, (q - 0.62) / 0.36)) * 12.56) + big * dep * 0.5 * math.exp(-(q / 0.13) ** 2)
    return w
def paths(rg):   # canyon centre lines: rows of x y z, half width m, depth m, id
    out = []
    def walk(p, h, n, w, dep, idn, wob, taper0, side=True, lvl=0, guide=None):
        step = 420.0 / R; p = U(p); h = U(h - p * (h @ p)); c = 0.0; row = []; c2 = 0.0; ph = rg.uniform(0, 99); n0 = U(np.cross(p, h))
        for i in range(n):
            c = c * 0.93 + rg.normal(0, wob * 0.16); c2 = c2 * 0.6 + rg.normal(0, wob * 1.1); a = c + c2
            if guide is not None: a += guide(p, h)
            else: a += -((p @ n0) * 5.0 + (h @ n0)) * 0.13   # each canyon keeps to a general line, as faults do
            s = np.cross(p, h); h = U(h * math.cos(a) + s * math.sin(a)); p2 = U(p + h * step); h = U(h - p2 * (h @ p2)); p = p2; t = i / (n - 1)
            if lvl and p @ B > math.cos(9500 / R): break   # nothing runs onto Mitzpe's plain
            tp = min(1, t / 0.12 + (0 if taper0 else 1)) ** 0.7 * min(1, (1 - t) / 0.3) ** 0.7
            wv = 1 + 0.34 * math.sin(i * 0.071 + ph) + 0.22 * math.sin(i * 0.19 + ph * 2.3); row.append([*p, w * wv * (0.3 + 0.7 * tp), dep * (0.15 + 0.85 * tp), idn])
            if side and i > 6 and i < n * 0.86 and rg.random() < (0.055 if lvl == 0 else 0.05):
                sg = rg.choice([-1, 1]); an = sg * rg.uniform(0.6, 1.25); h2 = h * math.cos(an) + s * math.sin(an); walk(p, h2, int(n * rg.uniform(0.09, 0.24)) + 7, w * rg.uniform(0.28, 0.5), dep * rg.uniform(0.5, 0.85), idn, wob * 1.15, False, lvl < 1, lvl + 1)
        if len(row) > 5: out.append(np.array(row))
    # 1 the Rift, on the game's own line past Mitzpe: steered back to its plane as it wanders
    a0 = math.atan2(B @ T2, B @ T1) - 1.05; P = lambda a: T1 * math.cos(a) + T2 * math.sin(a)
    def g1(p, h): e = p @ N1; s = np.cross(p, h); return -(e * 5.0 + (h @ N1) * 0.55) * 0.30 * (1 if s @ N1 > 0 else -1)
    walk(P(a0), P(a0 + 0.1) - P(a0), 300, 2300, 2700, 0, 0.055, True, guide=g1)
    e1, e2 = U(np.cross([0, 1, 0], B)), None; e2 = np.cross(B, e1); at = lambda x, y: U(B * math.cos(math.hypot(x, y)) + (e1 * x + e2 * y) / max(1e-9, math.hypot(x, y)) * math.sin(math.hypot(x, y)))
    for k, (x, y, ang, n, w, dep) in enumerate([(-0.95, 0.42, 0.35, 190, 1700, 2100), (0.36, -0.86, 1.15, 0, 0, 0), (-0.35, -0.95, 0.5, 210, 1900, 2300), (0.55, 1.05, -2.5, 170, 1300, 1800), (2.4, 0.5, 1.9, 260, 2000, 2400), (-2.2, -1.2, 0.3, 200, 1500, 1900)]):
        if n: p = at(x, y); walk(p, e1 * math.cos(ang) + e2 * math.sin(ang), n, w, dep, k + 1, 0.075, True)
    return out
def pack(items, reach, cell):   # which items touch each cell of a grid over the globe, as start and list arrays
    n = int(math.ceil(2.3 / cell)); d = {}
    for i, (p, r) in enumerate(zip(items, reach)):
        lo = np.floor((p - r + 1.15) / cell).astype(int); hi = np.floor((p + r + 1.15) / cell).astype(int)
        for a in range(max(0, lo[0]), min(n - 1, hi[0]) + 1):
            for b in range(max(0, lo[1]), min(n - 1, hi[1]) + 1):
                for c in range(max(0, lo[2]), min(n - 1, hi[2]) + 1): d.setdefault((a * n + b) * n + c, []).append(i)
    st = np.zeros(n ** 3 + 1, 'i4')
    for k, v in d.items(): st[k + 1] = len(v)
    st = np.cumsum(st).astype('i4'); L = np.zeros(max(1, st[-1]), 'i4')
    for k, v in d.items(): L[st[k]:st[k + 1]] = v
    return st, L, n
def world(seed=7):
    rg = np.random.default_rng(seed); W = {}; rows = paths(rg); seg = []
    for r in rows:
        for a, b in zip(r[:-1], r[1:]): seg.append([*a[:3], *b[:3], a[3], b[3], a[4], b[4], a[5]])
    S = np.array(seg); W['paths'] = rows; W['S'] = S; W['Sg'] = pack((S[:, :3] + S[:, 3:6]) / 2, (np.maximum(S[:, 6], S[:, 7]) * 1.75 + 900) / R, 0.05)
    n = 620; s = np.minimum(1000 * (1 - rg.random(n)) ** (-1 / 1.75), 9500); s[:9] = [9200, 7600, 6800, 5600, 5200, 4700, 4300, 3900, 3600]; p = rg.normal(0, 1, (n, 3)); p /= np.linalg.norm(p, axis=1)[:, None]
    e1 = U(np.cross([0, 1, 0], B)); e2 = np.cross(B, e1); at = lambda x, y: U(B * math.cos(math.hypot(x, y)) + (e1 * x + e2 * y) / math.hypot(x, y) * math.sin(math.hypot(x, y)))
    for i, q in enumerate([(-0.72, -0.12), (0.78, 0.62), (0.30, -0.62), (-0.25, 0.72)]): p[i] = at(*q)   # four large ones placed on Mitzpe's side
    age = rg.random(n); age[:9] = [0.55, 0.05, 0.12, 0.7, 0.05, 0.3, 0.08, 0.5, 0.04]   # near 0: young, sharp and rayed
    far = np.arccos(np.clip(p @ B, -1, 1)) * R > 11500 + 2.2 * s; mid = np.min(np.linalg.norm(p[:, None] - np.concatenate(rows)[None, ::4, :3], axis=2), axis=1) * R > s * 0.9 + 2600; keep = far & (mid | (s < 1700)); p, s, age = p[keep], s[keep], age[keep]
    W['C'] = np.concatenate([p, s[:, None], age[:, None], rg.random((len(s), 1))], 1); W['Cg'] = pack(p, s * 3.05 / R, 0.09); y = (age < 0.13) & (s > 1500); W['Y'] = W['C'][y]
    m = [at(-0.42, 0.28), at(0.95, -0.25), at(0.1, -1.1), at(2.6, 0.3), at(-2.3, 0.9), at(-1.35, -0.55)]; W['M'] = np.array([[*q, r] for q, r in zip(m, (0.30, 0.36, 0.24, 0.45, 0.4, 0.28))]); return W
@njit(parallel=True, fastmath=True)
def surf(D, fine, C, Cs, Cl, Cn, S, Ss, Sl, Sn, Y, M, Bx, By, Bz):   # D: rows of unit vectors. fine: size in metres of the smallest detail wanted. Returns height, colour value, lava, canyon, warmth
    N = len(D); O = np.zeros((N, 5), np.float32); RR = 60000.0
    for i in prange(N):
        x, y, z = D[i, 0], D[i, 1], D[i, 2]; gb = math.acos(min(1.0, max(-1.0, x * Bx + y * By + z * Bz))) * RR; b = ss(gb, 4000, 11000); b2 = ss(gb, 9000, 21000)
        wx, wy, wz = fbm(x, y, z, 3.1, 4, 11), fbm(x, y, z, 3.1, 4, 31), fbm(x, y, z, 3.1, 4, 51); X, Yy, Z = x + wx * 0.12, y + wy * 0.12, z + wz * 0.12
        no = 1
        while RR / (2.2 * 2.03 ** no) > fine and no < 14: no += 1
        lava = 0.0; sm = 0.0; jl = fbm(x, y, z, 9.0, 5, 61)
        for k in range(len(M)): dd = math.sqrt((X - M[k, 0]) ** 2 + (Yy - M[k, 1]) ** 2 + (Z - M[k, 2]) ** 2) / M[k, 3] + 1.0 * wx + 0.8 * wy + 0.45 * jl; lava = max(lava, 1 - ss(dd, 0.66, 1.0))
        rough = fbm(X, Yy, Z, 2.2, no, 71, 0.53); h = 1150 * rough * (1 - 0.86 * lava) - 700 * lava
        mm = ss(fbm(X, Yy, Z, 1.7, 3, 91), 0.02, 0.34) * (1 - lava) * b2; mtn = 0.0
        if mm > 0: mtn = ridged(X, Yy, Z, 5.5, min(no, 9), 131); h += mm * 1900 * max(0.0, mtn - 0.14)
        val = 0.34 + 0.07 * fbm(x, y, z, 9.0, min(no, 7), 151) - 0.19 * lava + 0.05 * mm; warm = 0.5 + 0.9 * fbm(x, y, z, 2.6, 5, 171)
        g = 2.3 / Cn if False else 0.09; c = (int((x + 1.15) / g) * Cn + int((y + 1.15) / g)) * Cn + int((z + 1.15) / g); jit = fbm(x, y, z, 45.0, 3, 191)
        for q in range(Cs[c], Cs[c + 1]):
            k = Cl[q]; s = C[k, 3]; dx = math.sqrt((x - C[k, 0]) ** 2 + (y - C[k, 1]) ** 2 + (z - C[k, 2]) ** 2) * RR / s
            if dx < 3: dx *= 1 + 0.16 * jit + 0.05 * wx; a = C[k, 4]; h += bowl(dx, s, 1.0 - 0.72 * a) * (1 if s > 1700 else 1 - 0.0); fr = (1 - ss(a, 0.05, 0.35)); val += 0.10 * fr * (1 - ss(dx, 0.9, 2.4)) 
        for lv in range(7):   # craters under about 900 m, scattered by cell
            cs = 3000.0 / 2.15 ** lv
            if cs * 0.34 < fine * 1.6: break
            f = RR / cs; ix, iy, iz = int(math.floor(x * f)), int(math.floor(y * f)), int(math.floor(z * f)); am = b
            for a1 in range(-1, 2):
                for a2 in range(-1, 2):
                    for a3 in range(-1, 2):
                        jx, jy, jz = ix + a1, iy + a2, iz + a3
                        if hs(jx, jy, jz, 301 + lv) > 0.5: continue
                        px, py, pz = (jx + hs(jx, jy, jz, 311 + lv)) / f, (jy + hs(jx, jy, jz, 321 + lv)) / f, (jz + hs(jx, jy, jz, 331 + lv)) / f; pr = math.sqrt(px * px + py * py + pz * pz)
                        if abs(pr - 1) * f > 0.5: continue
                        s = cs * (0.10 + 0.24 * hs(jx, jy, jz, 341 + lv) ** 2.2); dx = math.sqrt((x - px / pr) ** 2 + (y - py / pr) ** 2 + (z - pz / pr) ** 2) * RR / s
                        if dx < 3:
                            bw = bowl(dx, s, 0.35 + 0.6 * hs(jx, jy, jz, 351 + lv)); h += am * bw
                            if lv > 2: sm += (1 - b) * 0.55 * ss(gb, 540, 800) * bw
        for k in range(len(Y)):   # rays: streaks out of the young craters
            s = Y[k, 3]; dx, dy, dz = x - Y[k, 0], y - Y[k, 1], z - Y[k, 2]; r = math.sqrt(dx * dx + dy * dy + dz * dz) * RR / s
            if r < 13 and r > 0.8:
                m = 1 / (r * s / RR); a = vn(dx * m * 4.2 + 9 * k, dy * m * 4.2, dz * m * 4.2, 401 + k) * 0.6 + vn(dx * m * 11, dy * m * 11 + 5 * k, dz * m * 11, 411 + k) * 0.55; val += 0.17 * ss(a, 0.12, 0.62) * (1 - ss(r, 3, 13)) * (0.6 + 0.4 * vn(x * 60, y * 60, z * 60, 421)) * ss(r, 0.8, 1.3)
        # canyons: distance to the nearest centre line, measured from a point nudged by noise so the walls run in spurs and bays
        k1 = fbm(x, y, z, 26.0, min(6, max(1, no - 3)), 201); k2 = fbm(x, y, z, 26.0, min(6, max(1, no - 3)), 221); k3 = fbm(x, y, z, 26.0, min(6, max(1, no - 3)), 241); px, py, pz = x + k1 * 0.021, y + k2 * 0.021, z + k3 * 0.021; g = 0.05; c = (int((x + 1.15) / g) * Sn + int((y + 1.15) / g)) * Sn + int((z + 1.15) / g); carve = 0.0; can = 0.0
        for q in range(Ss[c], Ss[c + 1]):
            k = Sl[q]; ax, ay, az = S[k, 0], S[k, 1], S[k, 2]; ex, ey, ez = S[k, 3] - ax, S[k, 4] - ay, S[k, 5] - az; t = min(1.0, max(0.0, ((px - ax) * ex + (py - ay) * ey + (pz - az) * ez) / (ex * ex + ey * ey + ez * ez + 1e-12)))
            w = S[k, 6] + (S[k, 7] - S[k, 6]) * t; dp = S[k, 8] + (S[k, 9] - S[k, 8]) * t; u = math.sqrt((px - ax - ex * t) ** 2 + (py - ay - ey * t) ** 2 + (pz - az - ez * t) ** 2) * RR / w
            if u < 1.75:
                if u > 1: pr = 0.05 * (1 - ss(u, 1.0, 1.75))
                else: v = 1 - ss(u, 0.30, 1.0); st = v * 5.0 + 0.5 * k2; fl = math.floor(st); v = v * 0.45 + 0.55 * min(1.0, max(0.0, (fl + ss(st - fl, 0.35, 0.85) - 0.5 * k2) / 5.0)); pr = 0.05 + 0.95 * v
                if pr * dp > carve: carve = pr * dp; can = pr
        if carve > 0:
            h -= carve * (0.35 + 0.65 * b); bed = vn(h / 170.0, fbm(x, y, z, 14, 2, 261) * 2.0, 0.0, 251); wl = ss(can, 0.07, 0.2) * (1 - ss(can, 0.86, 0.97)); val += wl * (0.10 * bed + 0.03) + 0.07 * ss(can, 0.9, 0.99); warm += wl * (0.48 + 0.45 * bed); h += wl * (170 * fbm(x, y, z, 210.0, min(8, max(1, no - 5)), 271) + 40 * bed) * b
        O[i, 0] = h * b + (1 - b) * 6 * jit * (1 - ss(1500 - gb, 0, 900)) + sm; O[i, 1] = min(0.85, max(0.05, val)); O[i, 2] = lava; O[i, 3] = can; O[i, 4] = warm
    return O
_W = None
def at(D, fine):
    global _W
    if _W is None: _W = world()
    W = _W; Cs, Cl, Cn = W['Cg']; Ss, Sl, Sn = W['Sg']; return surf(np.ascontiguousarray(D.reshape(-1, 3), 'f8'), float(fine), W['C'], Cs, Cl, Cn, W['S'], Ss, Sl, Sn, W['Y'], W['M'], *B).reshape(D.shape[:-1] + (5,))
def colour(o, slope=None):   # linear rgb
    v, w = o[..., 1], np.clip(o[..., 4], 0, 1.8)[..., None]
    if slope is not None: v = v * (1 + 0.35 * np.clip(slope - 0.35, 0, 0.6))
    c = np.array([0.93, 0.97, 1.05]) * (1 - np.minimum(w, 1)) + np.array([1.09, 0.99, 0.86]) * np.minimum(w, 1) + np.array([0.16, -0.02, -0.17]) * np.maximum(w - 1, 0); return np.clip(v[..., None] * c * 0.62, 0.012, 0.8)
if __name__ == '__main__' and sys.argv[1] == 'maps':
    import cv2; OUT = sys.argv[2]; W = int(sys.argv[3]) if len(sys.argv) > 3 else 8192; H = W // 2; th = ((np.arange(W) + 0.5) / W - 0.5) * 2 * math.pi; la = (0.5 - (np.arange(H) + 0.5) / H) * math.pi; O = np.zeros((H, W, 5), 'f4')
    for r in range(0, H, 256): a = la[r:r + 256, None]; O[r:r + 256] = at(np.stack([np.cos(a) * np.cos(th), np.sin(a) * np.ones_like(th), np.cos(a) * np.sin(th)], -1), 2 * math.pi * R / W * 2)
    h = O[..., 0]; px = 2 * math.pi * R / W; gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * px * np.maximum(np.cos(la), 0.02))[:, None]; gy = -np.gradient(h, px, axis=0); n = np.stack([-gx, -gy, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); c = colour(O, np.hypot(gx, gy))
    s = np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055); cv2.imwrite(f'{OUT}/T_Moon_New_BaseColor.png', (s[..., ::-1] * 255 + 0.5).astype('u1')); cv2.imwrite(f'{OUT}/T_Moon_New_Normal.png', ((n[..., ::-1] * 0.5 + 0.5) * 255 + 0.5).astype('u1'))
    lo, hi = -6000.0, 6000.0; print('height range', h.min(), h.max()); assert h.min() > lo and h.max() < hi; cv2.imwrite(f'{OUT}/T_Moon_New_Height16.png', np.round((h - lo) / (hi - lo) * 65535).astype('u2')); json.dump(dict(height_metres_at_0=lo, height_metres_at_65535=hi, radius_m=R, mitzpe_direction=B.tolist(), canyons=[dict(system=int(r[0, 5]) + 1, points=[[round(float(v), 5) for v in q[:5]] for q in r[::4]]) for r in _W['paths']]), open(f'{OUT}/moon_canyons.json', 'w'))
