"""python3 silhouettes.py <dir of tri .npy>   how alike two outlines are: overlap over union at equal length, in three views"""
import sys, numpy as np, cv2
D = sys.argv[1]; V = {'side': (90, 0), 'top': (90, 90), 'quarter': (40, 20)}
def mask(n, v, px=700):
    T = np.load(f'{D}/{n}.npy').reshape(-1, 3).astype(float); a, e = np.radians(V[v]); d = np.array([np.sin(a) * np.cos(e), np.cos(a) * np.cos(e), np.sin(e)]); r = np.array([-np.cos(a), np.sin(a), 0]); u = np.cross(d, r); u = u if u[2] >= 0 else -u
    if v == 'top': r, u = np.array([0, 1.0, 0]), np.array([1.0, 0, 0])
    L = np.ptp(T[:, 1]); P = np.c_[T @ r, T @ u] / L; P = (P - (P.min(0) + P.max(0)) / 2) * px + [px * .75, px * .6]; m = np.zeros((int(px * 1.2), int(px * 1.5)), 'u1')
    for t in np.round(P.reshape(-1, 3, 2) * 16).astype('i4'): cv2.fillConvexPoly(m, t, 255, cv2.LINE_8, 4)
    return m
def iou(a, b):
    best = 0
    for dx in range(-40, 41, 5):
        for dy in range(-40, 41, 5): s = np.roll(np.roll(b, dx, 1), dy, 0); best = max(best, (a & s).astype(bool).sum() / (a | s).astype(bool).sum())
    return best
if __name__ == '__main__':
    M = {}; g = lambda n, v: M.setdefault((n, v), None) if M.get((n, v)) is not None else M.__setitem__((n, v), mask(n, v)) or M[(n, v)]
    for a, b in [x.split(',') for x in sys.argv[2:]]: s = [iou(g(a, v), g(b, v)) for v in V]; print(f'{a:20s} {b:20s}', *('%s %.2f' % (v, x) for v, x in zip(V, s)), 'mean %.2f' % np.mean(s), flush=True)
