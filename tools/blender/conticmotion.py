"""python3 conticmotion.py <suit.npz> <out .npz> [quiet | <quiet.npz> [scene]]   With "quiet": the same 26 s of work without the fight. With the quiet file: a fight that starts and ends in its pose, lines too, so a game can play quiet rounds and drop a fight in.
The brothers' routine, 26 s in a loop: quiet work side by side, both turn, a stare, a fist fight, a shove, and back to work.
Site frame: metres, x along the hull to the right as seen from outside, y into the hull (0 at its skin, minus is outside), z up from the middle of the open panel.
Writes G (turns) and T (places) of every bone for both brothers, the tools, the torch, and the two lines. Exit code 1 if a check fails."""
import sys, os, math
import numpy as np
from scipy.spatial.transform import Rotation as Ro
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from conticsuit import B21
FPS, SEC = 24, 26.0; N = int(FPS * SEC); pi = math.pi; tau = 2 * pi
A = lambda *v: np.array(v, float)
ease = lambda x: (lambda q: q * q * q * (q * (6 * q - 15) + 10))(min(1.0, max(0.0, x)))
def key(t, K):   # soft steps between (time, value) pairs
    if t <= K[0][0]: return np.array(K[0][1], float)
    for (a, x), (b, y) in zip(K[:-1], K[1:]):
        if t <= b: return np.array(x, float) + (np.array(y, float) - np.array(x, float)) * ease((t - a) / (b - a))
    return np.array(K[-1][1], float)
rx, ry, rz = (lambda i: (lambda a: Ro.from_euler('xyz'[i], a).as_matrix()))(0), (lambda i: (lambda a: Ro.from_euler('xyz'[i], a).as_matrix()))(1), (lambda i: (lambda a: Ro.from_euler('xyz'[i], a).as_matrix()))(2)
def align(a, b): a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b; k = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + k + k @ k / max(1e-6, 1 + c)
Z = dict(np.load(sys.argv[1])); PAR, REST = Z['parent'], Z['rest']; ix = {b: i for i, b in enumerate(B21)}; ORDER = sorted(range(len(B21)), key=lambda i: (lambda f: f(f, i))(lambda f, j: 0 if PAR[j] < 0 else 1 + f(f, PAR[j])))
def fk(loc, at, root):
    G, T = np.zeros((len(B21), 3, 3)), np.zeros((len(B21), 3))
    for i in ORDER:
        if PAR[i] < 0: G[i], T[i] = root, at
        else: p = PAR[i]; G[i] = G[p] @ loc[i]; T[i] = T[p] + G[p] @ (REST[i] - REST[p])
    return G, T
UPA, FOA = np.linalg.norm(REST[ix['ForeL']] - REST[ix['UpperL']]), np.linalg.norm(REST[ix['HandL']] - REST[ix['ForeL']])
def arm(loc, G, T, S, tgt, pole, palm=None):   # the wrist to a place; pole: how far the elbow is lifted outward from where it hangs, in radians
    u, f, h, c = ix['Upper' + S], ix['Fore' + S], ix['Hand' + S], ix['Chest']; s = T[u]; d = tgt - s; D = np.linalg.norm(d); D = min(D, (UPA + FOA) * 0.985); D = max(D, 0.20); d = d / np.linalg.norm(d); q_ = 1 if S == 'L' else -1; r0 = G[c] @ (REST[f] - REST[u]); p0 = align(r0, d) @ (G[c] @ A(-1, q_ * 0.15, 0)); p0 -= d * (p0 @ d); p0 /= np.linalg.norm(p0); pole = p0 * math.cos(pole) - np.cross(p0, d) * q_ * math.sin(pole); k = (UPA ** 2 + D * D - FOA ** 2) / (2 * UPA * D); e = s + d * UPA * k + pole * UPA * math.sqrt(max(0, 1 - k * k)); w = s + d * D
    def frame(x, y): x = x / np.linalg.norm(x); y = y - x * (x @ y); y = y / np.linalg.norm(y); return np.stack([x, y, np.cross(x, y)], 1)   # the elbow is a hinge, so both halves of the arm share its axis
    n = np.cross(e - s, w - e); n = n if np.linalg.norm(n) > 1e-6 else np.cross(d, -pole); r1, r2 = REST[f] - REST[u], REST[h] - REST[f]; n0 = lambda r: np.cross(r, A(1, 0, 0)); g1 = frame(e - s, n) @ frame(r1, n0(r1)).T; g2 = frame(w - e, n) @ frame(r2, n0(r2)).T; g3 = g2
    if palm is not None and palm[1] > 0.01: q = 1 if S == 'L' else -1; n = g2 @ A(0, -q, 0); r = Ro.from_matrix(align(n, palm[0])).as_rotvec(); g3 = Ro.from_rotvec(r * palm[1] * min(1, 1.5 / max(1e-6, np.linalg.norm(r)))).as_matrix() @ g2
    loc[u] = G[c].T @ g1; loc[f] = g1.T @ g2; loc[h] = g2.T @ g3
# ---------- the story ----------
T_STOP, T_TURN, T_STARE, T_FIGHT, T_SHOVE, T_TUG, T_BACK, T_WORK = 6.0, 6.7, 7.9, 9.5, 15.35, 16.75, 21.2, 22.0
# time, who strikes (0 orange, 1 white), hand, target, how hard
HITS = [(9.75, 0, 'R', 'head', 1.0), (10.75, 1, 'R', 'head', 1.0), (11.45, 0, 'L', 'head', 0.7), (11.85, 0, 'R', 'chest', 0.8), (12.40, 1, 'L', 'head', 0.6), (12.72, 1, 'R', 'head', 0.7), (13.04, 1, 'L', 'chest', 0.6), (13.45, 0, 'R', 'head', 0.7), (13.62, 1, 'R', 'head', 0.6), (13.86, 0, 'L', 'head', 0.6), (14.02, 1, 'L', 'head', 0.6), (14.26, 0, 'R', 'chest', 0.6), (14.44, 1, 'R', 'head', 0.9)]
WIND, HOLD = 0.42, 0.05
kick = lambda s, a=0.11: 0.0 if s <= 0 else (s / a) * math.exp(1 - s / a)   # a knock: sharp at first, then it dies away
QUIET = sys.argv[3:] == ['quiet']; CALM = dict(np.load(sys.argv[3])) if len(sys.argv) > 3 and not QUIET else None; SCENE = sys.argv[4] if len(sys.argv) > 4 else 'orange_flies'; OFF = 1000 * QUIET
NEVER = 1000.0; ALL = HITS
# scene: seen in a mirror so that the brothers swap parts, the punches, whether someone gets shoved, and when both are back at work
SCENES = dict(orange_flies=(False, ALL, True, None), white_flies=(True, [(9.80, 0, 'R', 'head', 0.8), (10.25, 0, 'L', 'chest', 0.7), (11.00, 1, 'R', 'chest', 0.9), (11.70, 0, 'R', 'head', 0.7), (12.15, 1, 'L', 'head', 0.7), (12.60, 1, 'R', 'head', 0.8), (13.30, 0, 'L', 'head', 0.6), (13.62, 0, 'R', 'chest', 0.7), (14.30, 1, 'R', 'head', 1.0)], True, (21.3, 22.7)), orange_punches=(False, [(10.90, 0, 'R', 'head', 1.15)], False, (13.0, 15.2)), white_punches=(True, [(10.60, 0, 'R', 'head', 1.15)], False, (12.8, 15.0)), stare=(False, [], False, (12.6, 14.8)))
MIRROR, HITS, SHOVED, BACK = SCENES[SCENE]
if QUIET: T_STOP, T_TURN, T_STARE, T_FIGHT, T_SHOVE, T_TUG, T_BACK, T_WORK = (t + 1000 for t in (T_STOP, T_TURN, T_STARE, T_FIGHT, T_SHOVE, T_TUG, T_BACK, T_WORK)); HITS = []
elif not SHOVED: T_SHOVE, T_TUG, T_BACK, OFF = NEVER, NEVER, NEVER, NEVER; T_WORK = BACK[1] - 0.6
X0 = (-0.60, 0.62)
def torso(t, w):
    """hips, turn and bends of brother w at time t: a dict"""
    s = (1, -1)[w]; ph = (0.0, 1.9)[w]; fl = lambda a, n, p=0.0: a * math.sin(tau * n * t / SEC + ph + p)   # slow float, whole turns in the loop
    work, turned, near = X0[w], -s * 0.43, -s * 0.36   # the stare is nearly visor to visor
    if w == 0:   # orange gets shoved, drifts off to the left until the line catches him, and hauls himself back
        x = key(t, [(T_TURN - 0.2, work), (T_STARE, turned), (T_FIGHT - 0.9, turned), (T_FIGHT - 0.25, near), (T_FIGHT + 0.6, -0.40), (T_SHOVE - 0.55, -0.42), (T_SHOVE - 0.05, -0.38)]); y = key(t, [(T_TURN - 0.2, -0.74), (T_STARE, -0.92), (T_SHOVE, -0.96)]); yaw = key(t, [(T_TURN, pi / 2), (T_STARE, 0.0), (T_SHOVE, 0.0)]); pitch = key(t, [(T_TURN, 0.10), (T_FIGHT - 1.0, 0.04), (T_FIGHT - 0.3, 0.15), (T_FIGHT + 0.5, 0.05)]); roll = 0.0; z = 0.0
        if t > T_SHOVE:
            u = t - T_SHOVE; go = 2.05 * (1 - math.exp(-u / 0.72)); tug = max(0, t - T_TUG); x = -0.38 - go; x += 0.42 * (1 - math.exp(-tug / 0.5)) * (tug > 0); y = -0.96 - 0.55 * (1 - math.exp(-u / 0.9)); pitch = 0.05 - 0.75 * (1 - math.exp(-u / 0.6)) + 0.55 * kick(tug, 0.35); roll = 0.35 * (1 - math.exp(-u / 0.8)); z = 0.16 * (1 - math.exp(-u / 0.8)); yaw = 0.30 * (1 - math.exp(-u / 0.8)); b = ease((t - (OFF + 18.2)) / (T_BACK - (OFF + 18.2))); m = lambda a, c: a + (c - a) * b; x, y, z, pitch = m(x, work), m(y, -0.74), m(z, 0.0), m(pitch, 0.10); roll *= 1 - ease((t - 17.8) / 1.6); yaw = yaw + (pi / 2 - yaw) * ease((t - (OFF + 18.9)) / 2.0)
    else:
        x = key(t, [(T_TURN + 0.05, work), (T_STARE + 0.05, turned), (T_FIGHT - 0.8, turned), (T_FIGHT - 0.2, near), (T_FIGHT + 0.6, 0.42), (T_SHOVE - 0.55, 0.42), (T_SHOVE - 0.05, 0.34)]); y = key(t, [(T_TURN - 0.1, -0.74), (T_STARE, -0.92), (T_SHOVE + 0.4, -0.96), ((OFF + 18.2), -0.74)]); yaw = key(t, [(T_TURN + 0.12, pi / 2), (T_STARE + 0.1, pi), (T_SHOVE + 1.0, pi), (T_SHOVE + 2.3, pi / 2)]); pitch = key(t, [(T_TURN, 0.10), (T_FIGHT - 1.0, 0.04), (T_FIGHT - 0.3, 0.15), (T_FIGHT + 0.5, 0.05), (T_SHOVE + 0.4, 0.02), ((OFF + 18.2), 0.10)]); roll = 0.0; z = 0.0
        if t > T_SHOVE: u = t - T_SHOVE; x = 0.34 + 0.34 * (1 - math.exp(-u / 0.45)); pitch -= 0.20 * kick(u, 0.3); x += (work - x) * ease((t - (OFF + 16.6)) / 1.6)
    d = dict(at=A(x + fl(0.012, 5), y + fl(0.014, 4, 1), z + fl(0.018, 3, 2)), yaw=yaw, pitch=pitch + fl(0.02, 4), roll=roll + fl(0.025, 3, 0.5), lean=0.10, twist=0.0, side=0.0, look=0.0, nod=0.0)
    if t < T_STOP or t > T_WORK: d['nod'] = 0.10 + fl(0.05, 9)
    # a glance before the turn; after the fight a last look across
    d['look'] = float(key(t, [(T_STOP + 0.05 + 0.25 * w, 0), (T_STOP + 0.45 + 0.25 * w, -s * 0.55), (T_TURN + 0.5, -s * 0.5), (T_STARE, 0), ((OFF + 17.7), 0), ((OFF + 18.3), 0), ((OFF + 20.6), 0), ((OFF + 21.1), -s * 0.5), ((OFF + 21.9) + 0.3 * w, -s * 0.5), ((OFF + 22.5) + 0.3 * w, 0)])); d['nod'] += float(key(t, [(T_STARE + 0.4, 0), (T_FIGHT - 0.5, 0.10), (T_FIGHT, 0.0)])); d['side'] += float(key(t, [((OFF * QUIET + 8.35), 0), ((OFF * QUIET + 8.65), 0.16 * (w == 1)), ((OFF * QUIET + 9.05), 0.16 * (w == 1)), ((OFF * QUIET + 9.3), 0)]))
    if w == 1 and T_SHOVE + 0.55 < t < T_SHOVE + 1.75: d['look'] += 0.28 * math.sin((t - T_SHOVE - 0.55) * tau / 0.6) * ease((t - T_SHOVE - 0.55) / 0.2) * ease((T_SHOVE + 1.75 - t) / 0.2)   # shakes his head at him
    f = math.cos(yaw)
    for th, who, hand, what, k in HITS:
        q = 1 if hand == 'L' else -1; u = t - th
        if who == w and -WIND - 0.1 < u < 0.4: wind = ease((u + WIND + 0.1) / 0.18) * ease((-u) / 0.09); go = ease((u + 0.10) / 0.10) * ease((0.32 - u) / 0.22); d['twist'] += k * q * (0.42 * wind - 0.48 * go); d['at'][0] += f * 0.10 * k * go; d['lean'] += 0.12 * k * go
        if who != w and u > 0:
            a = kick(u, 0.12) * k; back = -f
            d['at'][0] += back * 0.13 * a
            if what == 'head': d['nod'] -= 0.30 * a; d['look'] += -q * 0.42 * a * (1 if who != w else 0); d['pitch'] -= 0.13 * a; d['roll'] += 0.10 * q * a
            else: d['lean'] += 0.42 * a; d['pitch'] += 0.05 * a
    return d
def pose(t, w):
    d = torso(t, w); loc = [np.eye(3) for _ in B21]; s = (1, -1)[w]; ph = (0.0, 2.2)[w]; root = rz(d['yaw']) @ ry(d['pitch']) @ rx(d['roll']); L = lambda b, m: loc.__setitem__(ix[b], m)
    L('Spine', rz(d['twist'] * 0.45) @ ry(d['lean'] * 0.5) @ rx(d['side'] * 0.3)); L('Chest', rz(d['twist'] * 0.55) @ ry(d['lean'] * 0.5)); L('Neck', rz(d['look'] * 0.4) @ ry(d['nod'] * 0.4)); L('Head', rz(d['look'] * 0.6) @ ry(d['nod'] * 0.6 - d['lean'] * 0.45) @ rx(d['side']))
    fight = ease((t - T_FIGHT) / 0.5) * ease((T_SHOVE + 0.3 - t) / 0.4); fly = ease((t - T_SHOVE) / 0.3) * ease(((OFF + 18.9) - t) / 0.9) if w == 0 else 0.0
    for S, q in (('L', 1), ('R', -1)):   # loose legs: knees a little bent, one ahead of the other in the fight, kicking when he flies off
        p = ph + (0 if S == 'L' else 1.7); th = -0.32 + 0.09 * math.sin(tau * 5 * t / SEC + p); kn = 0.62 + 0.12 * math.sin(tau * 5 * t / SEC + p + 1); th += fight * ((-0.30 if S == 'L' else 0.42) + 0.16 * math.sin(4.1 * t + p)); kn += fight * (0.30 + 0.22 * math.sin(4.7 * t + p)); th += fly * (-0.45 + 0.55 * math.sin(5.6 * (t - T_SHOVE) + (0 if S == 'L' else pi))); kn += fly * (0.25 + 0.35 * math.sin(5.6 * (t - T_SHOVE) + 1 + (0 if S == 'L' else pi))); L('Thigh' + S, rx(q * (0.10 + 0.06 * fight)) @ ry(th)); L('Calf' + S, ry(max(0.05, kn))); L('Foot' + S, ry(0.28))
    G, T = fk(loc, d['at'], root); return loc, G, T, d
WR_AT = A(-0.55, -0.20, 0.36); TO_AT = A(0.60, -0.23, 0.30)   # the bolt that orange turns, the joint that white welds
def pulse(t, a, b, e): return ease((t - a) / e) * ease((b - t) / e)
def tool(t):   # the wrench and the torch: where the hands that work are, and how far they are in hand
    on = 1.0 - pulse(t, T_STOP, T_WORK + 0.4, 0.5); a = 0.55 * math.sin(tau * t * 16 / SEC) * on; wr = WR_AT + A(0.20 * math.sin(a), -0.10, -0.20 * math.cos(a)); to = TO_AT + A(0.045 * math.sin(tau * t * 7 / SEC) * on, -0.20 - 0.0 * on, -0.16 + 0.02 * math.sin(tau * t * 11 / SEC) * on); return wr, a, to, on
def hands(t, w, me, other, d):
    loc, G, T, _ = me; c, h, p = ix['Chest'], ix['Head'], ix['Pelvis']; R = G[c]; f, l, up = R[:, 0], R[:, 1], R[:, 2]; C = T[c]; at = lambda x, y, z: C + f * x + l * y + up * z; wr, a, to, on = tool(t); s = (1, -1)[w]; out = {}
    grip = lambda S: 1.15
    for S, q in (('L', 1), ('R', -1)):
        # quiet work: right hand on the tool, left hand on the part
        work = ((wr if S == 'R' else A(-0.86, -0.22, 0.16 + 0.03 * math.sin(tau * 6 * t / SEC))) if w == 0 else (to if S == 'R' else A(0.32, -0.24, 0.12 + 0.03 * math.sin(tau * 7 * t / SEC + 1))))
        guard = at(0.27, q * 0.15 + 0.02 * math.sin(7 * t + q), 0.10 + 0.03 * math.sin(6 * t + q * 1.3)); rest = at(0.10, q * 0.33, -0.36); k_g = pulse(t, T_FIGHT - 0.45, T_SHOVE + 0.1, 0.35); k_r = 1 - ease((T_STOP + 0.45 - t) / 0.45) * 1.0 if t < T_TURN else 1.0; back = ease((t - ((OFF + 17.5) if w else (OFF + 21.0))) / 1.1); k_w = max(1 - k_r if t < T_TURN else 0, back)
        stare = at(0.10, q * 0.30, -0.27) if w == 0 else (at(0.02, q * 0.27, -0.20))   # white's fists on his hips
        P = work * k_w + (1 - k_w) * (stare * (1 - k_g) + guard * k_g); palm = None; pole = 0.45 + 0.25 * k_g; curl = 1.05
        for th, who, hand, what, k in HITS:
            u = t - th
            if who == w and hand == S and -WIND < u < 0.34:
                H_ = other[2][h] + other[1][h] @ A(0.012, 0, 0.108) if what == 'head' else other[2][c] + other[1][c] @ A(0.10, 0, 0.06); side = l * q; way = H_ - T[ix['Upper' + S]]; way /= np.linalg.norm(way); hook = way * 0.8 - side * 0.0 + side * 0.75 * (what == 'head'); hook /= np.linalg.norm(hook); hook = hook if what == 'head' else -way * -1; tgt = H_ + (side * 0.55 - way * 0.85) / np.linalg.norm(side * 0.55 - way * 0.85) * 0.300 if what == 'head' else H_ - way * 0.235; load = at(0.04, q * 0.42, 0.02)
                k1 = ease((u + WIND) / (WIND - 0.16)) if u < 0 else 0; k2 = ease((u + 0.23) / 0.23) if u < 0 else ease((0.34 - u) / 0.29) if u > HOLD else 1; sh = T[ix['Upper' + S]]; P = swing(P, load, k1, sh); P = swing(P, tgt, k2, sh); curl = 1.35; pole = pole + 0.7 * k2 * (what == 'head')
        if w == 1:   # the shove: both palms on his chest, then a push
            u = t - T_SHOVE; k = ease((u + 0.42) / 0.30) * ease((0.75 - u) / 0.35); hit = other[2][c] + other[1][c] @ A(0.215, -q * 0.13, 0.05) - f * 0.10; far = at(0.52, q * 0.13, 0.06); P = P * (1 - k) + (hit if u < 0.10 else hit * (1 - ease((u - 0.10) / 0.15)) + far * ease((u - 0.10) / 0.15)) * k; curl = curl * (1 - k) + 0.1 * k; palm = (f * 0.9 + up * 0.1, k)
            b = pulse(t, T_SHOVE + 0.75, T_SHOVE + 2.0, 0.3); P = P * (1 - b) + at(0.30, q * 0.055, -0.02 + q * 0.06 * math.sin((t - T_SHOVE) * tau / 0.42)) * b; curl = curl * (1 - b) + 0.15 * b   # he dusts off his hands
        else:
            b = ease((t - T_SHOVE) / 0.22) * ease(((OFF + 18.3) - t) / 0.5); m = 5.2 * (t - T_SHOVE) + (0 if S == 'L' else 2.1); P = P * (1 - b) + at(0.12 + 0.18 * math.cos(m), q * (0.44 + 0.08 * math.sin(m)), 0.12 + 0.26 * math.sin(m)) * b; curl = curl * (1 - 0.8 * b)   # arms like windmills
            b = pulse(t, (OFF + 18.0), (OFF + 21.0), 0.5); m = (t - (OFF + 18.0)) / 0.95 * tau + (0 if S == 'L' else pi); lead = A(0.75, 0.35, 0); P = P * (1 - b) + (C + (A(-1.6, -0.2, 0.0) - C) * 0 + at(0.34 + 0.13 * math.cos(m), q * 0.09, 0.02 + 0.07 * math.sin(m))) * b; curl = curl * (1 - b) + 1.2 * b   # hand over hand along the line
        out[S] = (P, pole, curl, palm)
    for S in 'LR': arm(loc, G, T, S, out[S][0], out[S][1], out[S][3]); q = 1 if S == 'L' else -1; loc[ix['Grip' + S]] = rx(-q * out[S][2]); loc[ix['Tip' + S]] = rx(-q * out[S][2] * 0.9); loc[ix['Thumb' + S]] = rx(-q * 0.25)
    return fk(loc, me[3]['at'], G[p])
def swing(P, Q, k, s):   # from P to Q round the shoulder s, so that a fist never cuts through its own shoulder
    if k <= 0: return P
    a, b = P - s, Q - s; x, y = np.linalg.norm(a), np.linalg.norm(b); r = Ro.from_matrix(align(a / x, b / y)).as_rotvec() if (a @ b) / x / y > -0.98 else np.zeros(3); return s + Ro.from_rotvec(r * k).apply(a / x) * (x + (y - x) * k)
RING = A(-0.262, 0.15, 0.975); ANCHOR = (A(-1.75, -0.16, -2.3), A(1.75, -0.16, -2.3)); LEN = (3.05, 3.2); NP = 34
def rope(P, end, anchor, L):   # one step of a loose line without weight
    v = (P - rope.old) * 0.93; v = np.clip(v, -0.12, 0.12); Q = P + v; rope.old = P.copy(); s = L / (NP - 1)
    for _ in range(60):
        Q[0], Q[-1] = end, anchor; d = Q[1:] - Q[:-1]; n = np.linalg.norm(d, axis=1)[:, None]; c = d * (1 - s / np.maximum(n, 1e-6)) * 0.5
        for j in (0, 1): e = slice(j, None, 2); Q[:-1][e] += c[e]; Q[1:][e] -= c[e]; d = Q[1:] - Q[:-1]; n = np.linalg.norm(d, axis=1)[:, None]; c = d * (1 - s / np.maximum(n, 1e-6)) * 0.5
        b = Q[2:] + Q[:-2] - 2 * Q[1:-1]; Q[1:-1] += b * 0.04; Q[:, 1] = np.minimum(Q[:, 1], -0.03)
    Q[0], Q[-1] = end, anchor; return Q
if __name__ == '__main__':
    G, T = np.zeros((N, 2, len(B21), 3, 3)), np.zeros((N, 2, len(B21), 3)); wrench, torch, fire, bad = np.zeros((N, 4)), np.zeros((N, 3)), np.zeros(N), []
    for i in range(N):
        t = i / FPS; a, b = pose(t, 0), pose(t, 1); G[i, 0], T[i, 0] = hands(t, 0, a, b, None); G[i, 1], T[i, 1] = hands(t, 1, b, a, None); wr, an, to, on = tool(t); wrench[i] = [*wr, an]; torch[i] = to; arc = on if 0.0 <= (t % 2.6) < 1.9 else 0; fire[i] = arc * (0.65 + 0.35 * math.sin(i * 12.9898) * math.sin(i * 4.1)) if on > 0.9 else 0
    PARM = {S: [ix[b + S] for b in ('Upper', 'Fore', 'Hand')] for S in 'LR'}   # where an arm would whip round in one picture, it takes five
    for w in (0, 1):
        for S in 'LR':
            for _ in range(40):
                u, f = PARM[S][:2]; r = np.einsum('nbij,nbik->nbjk', G[:, w, PARM[S]], np.roll(G[:, w, PARM[S]], -1, 0)); a_ = np.degrees(np.arccos(np.clip((np.trace(r, axis1=2, axis2=3) - 1) / 2, -1, 1))).max(1); m = int(a_.argmax())
                if a_[m] < 75: break
                i0, i1 = (m - 2) % N, (m + 3) % N; print('  eased an arm of brother %d at %.2f s (%.0f degrees)' % (w, m / FPS, a_[m])); c_ = ix['Chest']; kids = PARM[S] + [ix[b + S] for b in ('Grip', 'Tip', 'Thumb')]; lo = lambda n: {b: (G[n, w, PAR[b]].T @ G[n, w, b]) for b in kids}; La, Lb = lo(i0), lo(i1); sl = {b: Ro.from_matrix(La[b].T @ Lb[b]).as_rotvec() for b in kids}
                for j in range(1, 5):
                    n = (i0 + j) % N
                    for b in kids: p = PAR[b]; G[n, w, b] = G[n, w, p] @ La[b] @ Ro.from_rotvec(sl[b] * j / 5).as_matrix(); T[n, w, b] = T[n, w, p] + G[n, w, p] @ (REST[b] - REST[p])
    G0, T0 = G.copy(), T.copy()   # the punches are checked on these
    if MIRROR:   # what orange did on the left, white now does on the right, with the other hand
        sw = [ix[b[:-1] + 'LR'['RL'.index(b[-1])]] if b[-1] in 'LR' and b[:-1] + 'LR'['RL'.index(b[-1])] in ix else ix[b] for b in B21]; Sx, Sy = np.diag([-1.0, 1, 1]), np.diag([1.0, -1, 1]); G = np.einsum('ij,nwbjk,kl->nwbil', Sx, G[:, ::-1][:, :, sw], Sy); T = T[:, ::-1][:, :, sw] * A(-1, 1, 1)
    if CALM is not None and (MIRROR or BACK):   # out of the quiet pose at the start, and back into it, joint by joint
        for i in range(N):
            t = i / FPS; k = max(1 - ease((t - T_STOP) / (1.1 if MIRROR else 0.4)), ease((t - BACK[0]) / (BACK[1] - BACK[0])))
            if k <= 0: continue
            for w in (0, 1):
                g, q = G[i, w].copy(), CALM['G'][i, w]; o = T[i, w, 0] * (1 - k) + CALM['T'][i, w, 0] * k; mid = lambda a, b: a @ Ro.from_rotvec(Ro.from_matrix(a.T @ b).as_rotvec() * k).as_matrix()
                for b in ORDER:
                    p = PAR[b]
                    if p < 0: G[i, w, b], T[i, w, b] = mid(g[b], q[b]), o
                    else: G[i, w, b] = G[i, w, p] @ mid(g[p].T @ g[b], q[p].T @ q[b]); T[i, w, b] = T[i, w, p] + G[i, w, p] @ (REST[b] - REST[p])
    # the lines, run three times round so that the loop closes
    lines = np.zeros((N, 2, NP, 3)); c = ix['Chest']
    for w in (0, 1):
        end = np.einsum('nij,j->ni', G[:, w, c], RING + A(0, 0, 0.03) - REST[c]) + T[:, w, c]; u = np.linspace(0, 1, NP)[:, None]; P = end[0] * (1 - u) + ANCHOR[w] * u + np.sin(u * pi) * A((-1, 1)[w] * 0.8, -0.9, 0); rope.old = P.copy(); reach = np.linalg.norm(end - ANCHOR[w], axis=1); print('line', w, 'longest pull %.2f of %.2f m at %.1f s' % (reach.max(), LEN[w], reach.argmax() / FPS))
        if reach.max() > LEN[w] * 1.01: bad.append(f'line {w} is too short')
        for i in range(-2 * N, N):
            for _ in range(2): P = rope(P, end[i % N], ANCHOR[w], LEN[w])
            if i >= 0: lines[i, w] = P
        if CALM is not None:   # start from the quiet line and settle back into it over the last three seconds
            P = CALM['lines'][0, w].copy(); rope.old = CALM['lines'][-1, w].copy()
            for i in range(N):
                for _ in range(2): P = rope(P, end[i], ANCHOR[w], LEN[w])
                k = ease((i / FPS - (SEC - 3)) / 3); lines[i, w] = P * (1 - k) + CALM['lines'][i, w] * k
        gap = np.linalg.norm((lines if CALM is None else CALM['lines'])[0, w] - lines[-1, w], axis=1).max(); print('  loop gap %.2f m' % gap)
    np.savez_compressed(sys.argv[2], G=G, T=T, wrench=wrench, torch=torch, fire=fire, lines=lines, fps=FPS)
    # ---------- checks ----------
    q = Ro.from_matrix(G.reshape(-1, 3, 3)); g = G; rel = np.einsum('nwbij,nwbik->nwbjk', g, np.roll(g, -1, 0)); ang = np.degrees(np.arccos(np.clip((np.trace(rel, axis1=3, axis2=4) - 1) / 2, -1, 1))); m = np.unravel_index(ang.argmax(), ang.shape); print('fastest bone %s of brother %d at %.2f s: %.0f degrees in a picture' % (B21[m[2]], m[1], m[0] / FPS, ang.max()))
    if ang.max() > 75: bad.append('a bone whips round')
    jump = np.linalg.norm(T[0] - T[-1], axis=2).max(); step = np.linalg.norm(np.diff(T, axis=0), axis=3); print('loop jump %.3f m, hips move at most %.2f m/s, wrists %.1f m/s' % (jump, step[:, :, 0].max() * FPS, step[:, :, [ix['HandL'], ix['HandR']]].max() * FPS)); bad.append('the loop jumps') if jump > 0.05 else None
    hc = A(0.012, 0, 0.108); head = np.einsum('nwij,j->nwi', G[:, :, ix['Head']], hc) + T[:, :, ix['Head']]; dd = np.linalg.norm(head[:, 0] - head[:, 1], axis=1); print('helmets nearest %.2f m at %.2f s' % (dd.min(), dd.argmin() / FPS)); bad.append('helmets run into each other') if dd.min() < 0.375 else None
    head0 = np.einsum('nwij,j->nwi', G0[:, :, ix['Head']], hc) + T0[:, :, ix['Head']]
    for th, who, hand, what, k in HITS:
        i = round((th + 0.02) * FPS); fist = T0[i, who, ix['Hand' + hand]] + G0[i, who, ix['Hand' + hand]] @ A(0.01, 0, -0.085); o = 1 - who
        if what == 'head': r = np.linalg.norm(fist - head0[i, o]); ok = 0.20 < r < 0.33
        else: y = G0[i, o, ix['Chest']].T @ (fist - T0[i, o, ix['Chest']]) ; r = y[0]; ok = 0.12 < r < 0.33 and abs(y[1]) < 0.22
        print('  %5.2f s %s %s to the %s: fist %.2f m from the middle%s' % (th, ('orange', 'white')[who], hand, what, r, '' if ok else '  MISSES')); bad.append(f'punch at {th} s misses or sinks in') if not ok else None
    import conticsuit as cs; from scipy.spatial import cKDTree
    worst = (0, 0)
    for i in list(range(0, N, 12)) + [round(h[0] * FPS) for h in HITS]:
        P = [cs.skin(Z, G[i, w], T[i, w])[::7] for w in (0, 1)]
        for w in (0, 1):
            o = 1 - w; loc_ = (P[w] - T[i, o, ix['Chest']]) @ G[i, o, ix['Chest']]; inside = ((loc_[:, 0] / 0.13) ** 2 + (loc_[:, 1] / 0.18) ** 2 < 1) & (np.abs(loc_[:, 2] + 0.02) < 0.22); lo2 = (P[w] - head[i, o]); inh = np.linalg.norm(lo2, axis=1) < 0.150; n = int(inside.sum() + inh.sum()); worst = max(worst, (n, i / FPS))
        deep = max(p[:, 1].max() for p in P)
        if deep > -0.02: bad.append('someone stands in the hull at %.1f s: %.2f' % (i / FPS, deep))
    print('points of one brother inside the other: %d of %d, at %.2f s' % (worst[0], len(P[0]), worst[1])); bad.append('one brother stands in the other') if worst[0] > 25 else None
    if CALM is not None: far = max(np.linalg.norm(T[e] - CALM['T'][e], axis=2).max() for e in (0, -1)); print('starts and ends %.3f m from the quiet pose' % far); bad.append('does not meet the quiet pose') if far > 0.02 else None
    [print('BAD', b) for b in bad]; sys.exit(min(1, len(bad)))
