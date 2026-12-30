"""python3 mkshots.py <out dir>   adds one hero view for each ship of fleet.json to shots.json, framed from its measured size (sizes.py)"""
import json, sys, os, math
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); Z = json.load(open(f'{os.path.abspath(sys.argv[1])}/sizes.json')); J = json.load(open(f'{HERE}/shots.json')); un = lambda v: np.array(v, float) / np.linalg.norm(v)
NEAR, RANGE = [1700, 1500, -5400], [300854, 2000, 158389]
# ship, where, look direction, bow angle off the line to the camera (+ shows starboard), field of view, share of the frame, frame shift right/up
L = [('yoav', NEAR, (-0.38, -0.30, -0.87), 48, 34, .86, (0, 0)), ('benayahu', NEAR, (0.50, -0.26, -0.82), -42, 34, .82, (0, 0)), ('zevach', NEAR, (-0.62, -0.10, -0.78), 35, 34, .82, (0, 0)), ('gidon', NEAR, (-0.28, -0.34, -0.90), 40, 30, .84, (0, 0)), ('orev', NEAR, (-0.30, -0.36, -0.88), -40, 30, .84, (0, 0)),
     ('freighter', NEAR, (-0.34, -0.24, -0.91), 50, 32, .84, (0, 0)), ('shuttle', NEAR, (-0.24, -0.32, -0.91), -44, 30, .74, (0, 0)), ('tug', NEAR, (-0.22, -0.36, -0.90), 40, 30, .74, (0, 0)), ('salvagetug', NEAR, (-0.44, -0.24, -0.86), 46, 30, .76, (0, 0)), ('gate', NEAR, (-0.02, -0.30, -0.95), 28, 34, .74, (0, 0)),
     ('gilgal', RANGE, (-0.86, -0.24, -0.45), 38, 34, .84, (0, 0)), ('setter', RANGE, (-0.42, -0.34, -0.84), 24, 34, .84, (0, 0)), ('platform', RANGE, (-0.84, -0.26, -0.48), -44, 30, .78, (0, 0)), ('battery', RANGE, (-0.46, -0.30, -0.83), 32, 32, .72, (0, 0))]
S = [s for s in J['shots'] if not s.get('auto')]
for n, at, look, ang, fov, share, sh in L:
    d = un(look); back = -d; a = math.atan2(back[0], back[2]) + math.radians(ang); bow = np.array([math.sin(a), 0, math.cos(a)]); yaw = math.atan2(-bow[0], -bow[2]); c, s_ = math.cos(yaw), math.sin(yaw); R = np.array([[c, 0, s_], [0, 1, 0], [-s_, 0, c]])
    lo, hi = np.array(Z[n]); P = np.array([[x, y, z] for x in (lo[0], hi[0]) for y in (lo[1], hi[1]) for z in (lo[2], hi[2])]) @ R.T; mid = (P.min(0) + P.max(0)) / 2; rt = un(np.cross(d, [0, 1, 0])); up = np.cross(rt, d); t = math.tan(math.radians(fov / 2)); dist = 1.0; aim = mid
    for _ in range(30):   # back off until the box fills the wanted share of the frame, and centre it there
        cam = aim - d * dist; q = P - cam; w = q @ d; u, v = (q @ rt) / w / t / (16 / 9), (q @ up) / w / t
        if w.min() <= 0: dist *= 1.5; continue
        aim = aim + rt * (u.max() + u.min()) / 2 * t * 16 / 9 * dist + up * (v.max() + v.min()) / 2 * t * dist; dist *= 1 + 0.7 * (max((u.max() - u.min()) / 2, (v.max() - v.min()) / 2) / share - 1)
    at = np.array(at, float); r = lambda v: [round(float(x), 2) for x in v]; S.append(dict(name=f'{n}_hero', ship=n, pos=r(at + aim - d * dist), look=r(at + aim), fov=fov, place=r(at) + [round(yaw, 4)], env='yehoshua', auto=1))
J['shots'] = S; json.dump(J, open(f'{HERE}/shots.json', 'w')); print(len(S), 'shots')
