"""python3 planetmap.py <pack SourceAssets/Planet dir> <out dir> [width]   A proposed new look for Yerushalayim, on the game's own continents, mountains and cities.
Climate from latitude, height and distance to the sea gives forest, grassland, desert and tundra; snow follows cold and height; clouds are carried along by winds and wound into storms.
Writes T_Planet_New_BaseColor.png, _Height16.png, _Masks_Land_Snow_Forest.png and _Clouds.png"""
import sys, os, math
import numpy as np, cv2
from numba import njit, prange
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from moon import fbm, vn, ridged, ss
SRC, OUT = [os.path.abspath(p) for p in sys.argv[1:3]]; W = int(sys.argv[3]) if len(sys.argv) > 3 else 8192; H = W // 2
def load(f):
    i = cv2.imread(f'{SRC}/T_Planet_{f}', -1); i = i.astype('f4') / (65535 if i.dtype == np.uint16 else 255); return cv2.resize(i, (W, H), interpolation=cv2.INTER_CUBIC if i.shape[1] < W else cv2.INTER_AREA)
msk = load('Masks_Land_Mountain_Rough.png'); land, mtn = msk[..., 2], np.clip(msk[..., 1], 0, 1); hgt = load('Height16.png'); core = load('Masks_Settled_CityCore.png')[..., 2]
def around(i, s): p = int(3 * s) + 1; return cv2.GaussianBlur(cv2.copyMakeBorder(cv2.copyMakeBorder(i, 0, 0, p, p, cv2.BORDER_WRAP), p, p, 0, 0, cv2.BORDER_REPLICATE), (0, 0), s)[p:-p, p:-p]
sm = lambda i, s: cv2.resize(around(cv2.resize(i, (1024, 512), interpolation=cv2.INTER_AREA), s), (W, H), interpolation=cv2.INTER_CUBIC)
L0 = (land > 0.5).astype('f4'); inland = sm(L0, 14.0); shore = sm(L0, 3.5); mfar = sm(mtn, 5.0)
@njit(parallel=True, fastmath=True, cache=True)
def ground(land, mtn, hgt, inland, shore, mfar, core):
    H, W = land.shape; C = np.zeros((H, W, 3), np.float32); E = np.zeros((H, W), np.float32); K = np.zeros((H, W, 3), np.float32); no = 6 if W > 4000 else 4
    for j in prange(H):
        la = (0.5 - (j + 0.5) / H) * math.pi; cl, sl = math.cos(la), math.sin(la); lat = abs(la) * 180 / math.pi
        for i in range(W):
            th = ((i + 0.5) / W - 0.5) * 2 * math.pi; x, y, z = cl * math.cos(th), sl, cl * math.sin(th)
            n1 = fbm(x, y, z, 5.0, 5, 11); n2 = fbm(x, y, z, 40.0, no, 21); n3 = fbm(x, y, z, 160.0, no - 1, 31); ld = ss(land[j, i] + 0.035 * n2 + 0.02 * n3, 0.485, 0.515); m = mtn[j, i]
            rg = ridged(x + 0.004 * n2, y, z + 0.004 * n1, 46.0, no + 1, 41); up = min(1.0, m * 1.15) * rg; hill = 0.5 + 0.5 * n3 + 0.4 * n2; e = 0.10 + 0.75 * up + 0.10 * hill + 0.16 * mfar[j, i]   # height above the sea, 0 to 1
            t = 30 - 0.0088 * lat * lat - 30 * max(0.0, e - 0.16) + 5 * n1 + 2.5 * n2   # degrees C, roughly
            wet = 0.10 + 0.62 * math.exp(-(lat / 13.0) ** 2) - 0.34 * math.exp(-((lat - 26) / 9.0) ** 2) + 0.24 * math.exp(-((lat - 50) / 14.0) ** 2) + 0.42 - 0.38 * max(0.0, inland[j, i] - 0.45) / 0.55 + 0.42 * n1 + 0.16 * n2 + 0.22 * mfar[j, i]
            # dry to wet for warm and for cool ground
            d1 = ss(wet, 0.10, 0.34); d2 = ss(wet, 0.34, 0.58); d3 = ss(wet, 0.55, 0.88); dune = 0.5 + 0.5 * n1
            wr = 0.40 + 0.06 * dune; wg = 0.265 + 0.02 * dune; wb = 0.135 - 0.02 * dune   # sand and red rock
            wr += (0.225 - wr) * d1; wg += (0.195 - wg) * d1; wb += (0.085 - wb) * d1; wr += (0.085 - wr) * d2; wg += (0.125 - wg) * d2; wb += (0.036 - wb) * d2; wr += (0.022 - wr) * d3; wg += (0.062 - wg) * d3; wb += (0.018 - wb) * d3
            c1 = ss(wet, 0.12, 0.45); c2 = ss(wet, 0.42, 0.75); kr = 0.215 + (0.10 - 0.215) * c1; kg = 0.18 + (0.125 - 0.18) * c1; kb = 0.105 + (0.045 - 0.105) * c1; kr += (0.026 - kr) * c2; kg += (0.055 - kg) * c2; kb += (0.022 - kb) * c2
            w = ss(t, 10, 19); r = kr + (wr - kr) * w; g = kg + (wg - kg) * w; b = kb + (wb - kb) * w
            tu = 1 - ss(t, -3, 5); r += (0.135 - r) * tu; g += (0.115 - g) * tu; b += (0.08 - b) * tu; q = 1 + 0.20 * n3 + 0.16 * n2; r *= q; g *= q; b *= q
            rk = 0.9 * ss(e, 0.42, 0.66); q = 1 + 0.9 * m * (rg - 0.42); r *= q; g *= q; b *= q; r += (0.17 - r) * rk; g += (0.145 - g) * rk; b += (0.12 - b) * rk; ct = 0.16 * ss(core[j, i], 0.5, 1.0); r += (0.17 - r) * ct; g += (0.165 - g) * ct; b += (0.155 - b) * ct
            sn = ss(-t + 3.0 * n3 + 6.0 * (rg - 0.4) * m, 1.0, 7.0) * ld
            # sea: shelf by nearness of the coast and the game's own sea bed
            near = ss(land[j, i] + 0.06 * n2, 0.33, 0.50); sh = min(1.0, near * (0.45 + 1.1 * ss(shore[j, i], 0.05, 0.4))); warm = ss(t, 12, 24); sr = 0.004 + (0.012 + 0.028 * warm) * sh; sg = 0.017 + (0.055 + 0.085 * warm) * sh; sb = 0.052 + (0.075 + 0.055 * warm) * sh; pl = 1 + 0.18 * n1; sr *= pl; sg *= pl; sb *= pl
            crack = ridged(x, y, z, 30.0, no, 71); ic = ss(lat + 5.5 * n1 + 4.0 * n2 + 3.0 * near, 64.5, 69.0) * (1 - 0.75 * ss(crack, 0.62, 0.78) * (1 - ss(lat, 72, 80))) * (1 - ld)
            r = sr + (r - sr) * ld; g = sg + (g - sg) * ld; b = sb + (b - sb) * ld; s = max(sn, ic * 0.92); v = 0.90 + 0.10 * n2; r += (0.74 * v - r) * s; g += (0.79 * v - g) * s; b += (0.84 * v - b) * s
            C[j, i, 0], C[j, i, 1], C[j, i, 2] = b, g, r; E[j, i] = ld * (0.12 + e * 0.8 + 0.28 * m * (rg - 0.3)) + (1 - ld) * 0.10 * s; K[j, i, 2] = ld; K[j, i, 1] = s; K[j, i, 0] = ld * (1 - s) * max(d3 * w, c2 * (1 - w))
    return C, E, K
# storms: longitude, latitude (degrees), size (km), turn
LOWS = np.array([(-96, 47, 24, 1.0), (-20, 52, 27, 1.0), (62, 44, 22, 1.0), (140, 54, 26, 1.0), (-140, -48, 26, 1.0), (-62, -52, 28, 1.0), (18, -45, 23, 1.0), (96, -53, 27, 1.0), (165, -43, 21, 1.0), (-52, 17, 10.5, 1.5), (118, 14, 9.0, 1.5), (30, -16, 9.5, 1.5), (-168, 20, 8.0, 1.4)], np.float64)
@njit(fastmath=True)
def wind(x, y, z, S):   # a surface wind: trades, westerlies, eddies and the storms' own spin, in radians a step
    e = 0.02; a = fbm(x, y, z, 3.2, 3, 501); gx = fbm(x + e, y, z, 3.2, 3, 501) - a; gy = fbm(x, y + e, z, 3.2, 3, 501) - a; gz = fbm(x, y, z + e, 3.2, 3, 501) - a; la = math.asin(max(-1.0, min(1.0, y))); u = -0.7 * math.cos(3.0 * la) * math.cos(la)
    vx = (gy * z - gz * y) / e * 0.30 - z * u; vy = (gz * x - gx * z) / e * 0.30; vz = (gx * y - gy * x) / e * 0.30 + x * u
    for k in range(len(S)):
        d = x * S[k, 0] + y * S[k, 1] + z * S[k, 2]
        if d < 0.8: continue
        r = math.acos(min(1.0, d)) / S[k, 3]
        if r < 3: f = S[k, 4] * 2.4 * r * math.exp(-r * 1.15); q = 1 / max(1e-6, math.sqrt(1 - min(1.0, d) ** 2)); cx, cy, cz = S[k, 1] * z - S[k, 2] * y, S[k, 2] * x - S[k, 0] * z, S[k, 0] * y - S[k, 1] * x; vx += cx * q * f; vy += cy * q * f; vz += cz * q * f
    return vx, vy, vz
@njit(parallel=True, fastmath=True, cache=True)
def trace(H, W, S, n, dt):   # where the air over each point came from
    P = np.zeros((H, W, 3), np.float32)
    for j in prange(H):
        la = (0.5 - (j + 0.5) / H) * math.pi
        for i in range(W):
            th = ((i + 0.5) / W - 0.5) * 2 * math.pi; x, y, z = math.cos(la) * math.cos(th), math.sin(la), math.cos(la) * math.sin(th)
            for s in range(n): vx, vy, vz = wind(x, y, z, S); x -= vx * dt; y -= vy * dt; z -= vz * dt; m = 1 / math.sqrt(x * x + y * y + z * z); x *= m; y *= m; z *= m
            P[j, i, 0], P[j, i, 1], P[j, i, 2] = x, y, z
    return P
@njit(parallel=True, fastmath=True, cache=True)
def clouds(H, W, P, S, inland):
    A = np.zeros((H, W), np.float32); no = 6 if W > 4000 else 4
    for j in prange(H):
        la = (0.5 - (j + 0.5) / H) * math.pi; lat = la * 180 / math.pi; al = abs(lat)
        for i in range(W):
            th = ((i + 0.5) / W - 0.5) * 2 * math.pi; x, y, z = math.cos(la) * math.cos(th), math.sin(la), math.cos(la) * math.sin(th); px, py, pz = P[j, i]
            big = fbm(px, py, pz, 4.2, 5, 521); mid = fbm(px, py, pz, 17.0, no, 531); fine = fbm(x + 0.3 * px, y + 0.3 * py, z + 0.3 * pz, 90.0, no, 541); cell = ridged(x, y, z, 75.0, 4, 551)
            wet = 0.10 * math.exp(-((lat - 4 - 4 * fbm(x, y, z, 2.0, 2, 561)) / 6.5) ** 2) - 0.13 * math.exp(-((al - 25) / 9.0) ** 2) + 0.08 * math.exp(-((al - 52) / 12.0) ** 2) - 0.07 * max(0.0, inland[j, i] - 0.4); eye = 0.0; wall = 0.0
            for k in range(len(S)):
                d = x * S[k, 0] + y * S[k, 1] + z * S[k, 2]
                if d < 0.75: continue
                r = math.acos(min(1.0, d)) / S[k, 3]
                if r < 3:
                    ex, ez = -S[k, 2], S[k, 0]; q = 1 / math.sqrt(ex * ex + ez * ez); ex *= q; ez *= q; nx, ny, nz = S[k, 1] * ez, S[k, 2] * ex - S[k, 0] * ez, -S[k, 1] * ex; a = math.atan2(x * nx + y * ny + z * nz, x * ex + z * ez); hem = 1.0 if S[k, 1] > 0 else -1.0
                    if S[k, 3] < 0.11: sp = 0.5 + 0.5 * math.cos(2 * a - hem * (5.0 * math.log(r + 0.12)) + 1.2 * mid + k); wall = max(wall, (1 - ss(r, 0.55 + 0.75 * sp, 1.15 + 1.2 * sp)) * (0.86 + 0.3 * mid)); eye = max(eye, 1 - ss(r, 0.05, 0.13))   # a hurricane: bands round a clear eye
                    else: ph = (a * hem - 2.1 * math.log(r + 0.08) + k * 1.7) % (2 * math.pi); arm = math.exp(-((ph - 1.2) / 0.62) ** 2) * ss(r, 0.05, 0.3) * (1 - ss(r, 1.5, 2.7)) + 0.8 * math.exp(-(r / 0.42) ** 2); dry = math.exp(-((ph - 2.9) / 0.75) ** 2) * ss(r, 0.15, 0.5) * (1 - ss(r, 1.2, 2.2)); wet += 0.42 * arm - 0.30 * dry   # a comma of cloud along the front, dry air behind it
            v = 0.55 * big + 0.42 * mid + 0.16 * fine + wet; thick = ss(v, 0.10, 0.52); thin = 0.30 * ss(v, -0.02, 0.22); pop = 0.75 * ss(fbm(x, y, z, 7.0, 4, 571) + 0.1, 0.0, 0.35) * ss(cell + 0.35 * fine, 0.62, 0.9) * (1 - ss(al, 38, 55)); a_ = max(thick * (0.88 + 0.3 * fine), max(thin, pop * 0.55)); a_ = max(a_, wall) * (1 - 0.95 * eye); A[j, i] = min(1.0, max(0.0, a_))
    return A
if __name__ == '__main__':
    C, E, K = ground(land, mtn, hgt, inland, shore, mfar, core); srgb = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - 0.055)
    cv2.imwrite(f'{OUT}/T_Planet_New_BaseColor.png', np.round(np.clip(srgb(C), 0, 1) * 255).astype('u1')); cv2.imwrite(f'{OUT}/T_Planet_New_Height16.png', np.round(np.clip(E, 0, 1) * 65535).astype('u2')); cv2.imwrite(f'{OUT}/T_Planet_New_Masks_Land_Snow_Forest.png', np.round(np.clip(K, 0, 1) * 255).astype('u1'))
    lo, la = np.radians(LOWS[:, 0]), np.radians(LOWS[:, 1]); S = np.stack([np.cos(la) * np.cos(lo), np.sin(la), np.cos(la) * np.sin(lo), LOWS[:, 2] / 120, LOWS[:, 3] * np.where(la > 0, -1.0, 1.0)], 1); w = min(W, 2048); P = trace(w // 2, w, S, 9, 0.012); P = np.stack([cv2.resize(P[..., k], (W, H), interpolation=cv2.INTER_CUBIC) for k in range(3)], -1)
    cv2.imwrite(f'{OUT}/T_Planet_New_Clouds.png', np.round(clouds(H, W, P, S, inland) * 255).astype('u1')); print('planet maps', W, H)
