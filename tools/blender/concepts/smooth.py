"""Smooth hulls for the concept pictures: shapes as distance fields, melted together, then meshed. Frame: glb metres, y up (Yehoshua's bow +x, Shilo's bow +z).
Nothing here is a game mesh yet; it exists so the shape can be chosen from a picture."""
import numpy as np, math
from skimage.measure import marching_cubes
from scipy.interpolate import PchipInterpolator as PC
F = np.float32
def lerp(xs, ys): f = PC(xs, ys); lo, hi = xs[0], xs[-1]; return lambda x: f(np.clip(x, lo, hi)).astype(F)
def un(a, b, k=0):   # melt two shapes together over k metres
    if not k: return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * F(.25)
def cut(a, b, k=0): return -un(-a, b, k)
def uni(l, k=0):
    o = l[0]
    for q in l[1:]: o = un(o, q, k)
    return o
def box(P, c, s, r=0):   # s: full size, r: edge radius
    q = [np.abs(P[i] - F(c[i])) - F(s[i] / 2 - r) for i in range(3)]; out = np.sqrt(sum(np.maximum(v, 0) ** 2 for v in q)); return out + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - F(r)
def ell(P, c, r): q = [(P[i] - F(c[i])) / F(r[i]) for i in range(3)]; k = np.sqrt(sum(v * v for v in q)); g = np.sqrt(sum((v / F(r[i])) ** 2 for i, v in enumerate(q))) + F(1e-6); return k * (k - 1) / g
def cap(P, a, b, r, r2=None):
    a, b = np.array(a, F), np.array(b, F); d = b - a; h = np.clip(sum((P[i] - a[i]) * d[i] for i in range(3)) / float(d @ d), 0, 1); return np.sqrt(sum((P[i] - a[i] - h * d[i]) ** 2 for i in range(3))) - (F(r) + h * F((r2 if r2 is not None else r) - r))
def sweep(P, ax, xs, u, v, a, b, n=2.6, end=None):
    """a hull drawn by stations along axis ax: centre (u, v) and half sizes (a, b) of a rounded section at each station; the other two axes follow in x, y, z order. The ends close by themselves where a and b shrink."""
    o = [i for i in range(3) if i != ax]; X = P[ax]; f = [lerp(xs, w) if np.ndim(w) else (lambda x, w=w: F(w)) for w in (u, v, a, b, n)]; U, V, A, B, N = [g(X) for g in f]
    q = (np.abs((P[o[0]] - U) / A) ** N + np.abs((P[o[1]] - V) / B) ** N + F(1e-9)) ** (1 / N); d = (q - 1) * np.minimum(A, B); return np.maximum(d, np.maximum(F(xs[0]) - X, X - F(xs[-1])))
def tor(P, ax, c, R, ra, rb, n=2.4):   # ring round axis ax: ra along the axis, rb across it
    o = [i for i in range(3) if i != ax]; r = np.sqrt((P[o[0]] - F(c[o[0]])) ** 2 + (P[o[1]] - F(c[o[1]])) ** 2) - F(R); return ((np.abs((P[ax] - F(c[ax])) / F(ra)) ** n + np.abs(r / F(rb)) ** n + F(1e-9)) ** F(1 / n) - 1) * F(min(ra, rb))
def rev(P, ax, zs, rs):   # turned on a lathe
    o = [i for i in range(3) if i != ax]; r = np.sqrt(P[o[0]] ** 2 + P[o[1]] ** 2); return np.maximum(r - lerp(zs, rs)(P[ax]), np.maximum(F(zs[0]) - P[ax], P[ax] - F(zs[-1]))) * F(.8)
def rot(P, ax, a, c=(0, 0, 0)):   # the grid as seen by a part turned by a round axis ax
    i, j = [k for k in range(3) if k != ax]; Q = list(P); x, y = P[i] - F(c[i]), P[j] - F(c[j]); ca, sa = F(math.cos(a)), F(math.sin(a)); Q[i] = x * ca + y * sa + F(c[i]); Q[j] = -x * sa + y * ca + F(c[j]); return Q
def mesh(fn, lo, hi, h):
    ax = [np.arange(a - 2 * h, b + 3 * h, h, F) for a, b in zip(lo, hi)]; P = [ax[0][:, None, None], ax[1][None, :, None], ax[2][None, None, :]]
    d = np.broadcast_to(fn(P), [len(a) for a in ax]).astype(F); V, T, N, _ = marching_cubes(d, 0, spacing=(h,) * 3); V = V + [a[0] for a in ax]; return V.astype(F), T[:, ::-1].astype(np.int32), N.astype(F)
