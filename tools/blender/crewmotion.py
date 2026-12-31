"""python3 crewmotion.py <full crew folder> <out .inl> <out .npz>   Bakes the bay's motions from San Francisco's motion capture: soles on the floor in every frame, hands on their work.
A row holds the hips in tenths of a millimetre and 21 bone turns against their parents (x y z w, times 32767). Axes: x ahead, y left, z up, the feet's middle at zero.
Each motion runs in a loop. Exit code 1 if a sole leaves the floor or a planted foot slides."""
import sys, os, math
import numpy as np
os.environ['CREW'] = sys.argv[1]; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import crew
from scipy.spatial.transform import Rotation as Ro, Slerp
crew.load(); C = crew._C; BONES = crew.B17 + ['GripL', 'GripR', 'TipL', 'TipR']; WHO = 'DeckA'; tau = 2 * math.pi; bad = []


def pulse(t, a, b, e=0.6):   # 1 between a and b seconds, with soft ends
    x = lambda v: (lambda q: q * q * (3 - 2 * q))(min(1, max(0, v))); return x((t - a) / e) * x((b - t) / e)


def bar(S, at, f, l, up, T, t, n): return 1, at(0.42, (1 if S == 'L' else -1) * 0.22, 1.045), f * 0.85 - up * 0.5, None, 1.1
# The marshaller's signals, after ICAO Annex 2, appendix 1. Each is the way of the upper arm (ahead, outward, up), the way its elbow bends, and by how many degrees.
SIGNALS = dict(hold=((0.10, 0.66, -0.74), (1, 0, 0.1), 8),            # hold position: arms and wands down at 45 degrees
               level=((0.10, 0.99, 0.02), (0.6, 0, 0.8), 6), gate=((0.10, 0.20, 0.97), (0.1, -1, 0), 8),   # this gate: both straight up
               high=((0.25, 0.94, 0.18), (0.1, 0, 1), 98), low=((0.25, 0.95, -0.02), (1, 0, 0.12), 76),   # come ahead: elbows stay, forearms swing from chest to head
               cross=((0.28, 0.24, 0.93), (0.15, -1, 0), 50))          # stop: from level slowly up until the wands cross
SHOW = [(0, 'hold'), (12, 'hold'), (13, 'level'), (14, 'gate'), (16.2, 'gate'), (17.4, 'high')] + [(17.4 + 0.6 * k, 'low' if k % 2 else 'high') for k in range(1, 15)] + [(26.8, 'level'), (27.3, 'level'), (29.0, 'cross'), (32.0, 'cross'), (33.1, 'level'), (34.2, 'hold'), (36, 'hold')]
def signal(S, at, f, l, up, T, t, n):   # returns the turns of upper arm, forearm and hand
    q = 1 if S == 'L' else -1; t = min(n, max(0, t * SHOW[-1][0] / n - (0 if S == 'L' else 0.05))); k = max(i for i, (a, _) in enumerate(SHOW[:-1]) if a <= t); (a, p), (b, r) = SHOW[k:k + 2]; x = (t - a) / (b - a); x = x * x * (3 - 2 * x)
    def upper(name): u, h, _ = SIGNALS[name]; w = lambda v: f * v[0] + l * q * v[1] + up * v[2]; z = -w(u) / np.linalg.norm(u); h = w(h); h = h - z * (h @ z); h /= np.linalg.norm(h); return np.stack([h, np.cross(z, h), z], 1)
    y = lambda d: Ro.from_euler('y', d, degrees=True).as_matrix(); g1 = Slerp([0, 1], Ro.from_matrix([upper(p), upper(r)]))(x).as_matrix(); g2 = g1 @ y(-(SIGNALS[p][2] * (1 - x) + SIGNALS[r][2] * x)); return dict(turns=(g1, g2, g2 @ y(30)), grip=1.25)   # the wrist tips 30 degrees, so the wand carries the forearm's line on
def tablet(S, at, f, l, up, T, t, n):
    if S == 'L': return 1, at(0.27, 0.13, 1.06 + 0.008 * math.sin(tau * t / n)), f * 0.75 - l * 0.6
    k = max(0, math.sin(tau * t * round(n / 1.1) / n)) * pulse(t, 0.5, n * 0.55, 0.4); return 1, at(0.31 + 0.02 * k, -0.07 + 0.05 * math.sin(tau * t * 2 / n), 1.13 - 0.025 * k), f * 0.6 + l * 0.7 - up * 0.2
def desk(S, at, f, l, up, T, t, n):   # both hands travel over controls about 1 m up
    q = 1 if S == 'L' else -1; a = tau * t / n; p = 0 if S == 'L' else 1.7; return 1, at(0.42 + 0.05 * math.sin(3 * a + p), q * 0.18 + 0.09 * math.sin(2 * a + 2 * p), 1.05 + 0.03 * math.sin(5 * a + p)), f * 0.95 - up * 0.2
PULLS = [(1.0 + 1.9 * i, 0.95, 0.65) for i in range(3)] + [(8.2, 1.1, 0.8)]   # when a pull starts, how long it takes, how long the way back
def turned(bolt, f, l, up, t):   # the jaws stay on the bolt and the fist goes round it: pull down on the right side, back up, a rest
    ease = lambda v: (lambda q: q * q * (3 - 2 * q))(min(1.0, max(0.0, v))); a = math.radians(68 - 46 * sum(ease((t - s) / p) - ease((t - s - p - 0.15) / b) for s, p, b in PULLS)); d = up * math.cos(a) + l * math.sin(a)
    g = np.stack([d, np.cross(-f, d), -f], 1); return 1, bolt - g @ np.array([0.149, 0.020, -0.127]), None, None, 1.2, g   # the last numbers: the jaws from the wrist, from bodyset.py
def wrench(S, at, f, l, up, T, t, n):   # the right hand turns a tool, the left one steadies the part
    if S == 'L': return 1, at(0.44, 0.16, 1.16), f * 0.9 - l * 0.3, None, 0.9
    return turned(at(0.52, 0.03, 1.27), f, l, up, t)
def point(S, at, f, l, up, T, t, n):
    if S == 'L': return None
    w = pulse(t, 0.8, n * 0.42, 0.7) + pulse(t, n * 0.58, n * 0.9, 0.7); return w, at(0.60, -0.10 + 0.05 * math.sin(tau * t * 2 / n), 1.30 + 0.05 * math.sin(tau * t * 3 / n)), f + up * 0.05
def hips(S, at, f, l, up, T, t, n): q = 1 if S == 'L' else -1; return 1, at(0.02, q * 0.20, 0.98), f * 0.3 - l * q * 0.7 - up * 0.4, l * q - f * 0.3

# the bridge: seated at a desk 0.76 m high, and the captain
def sitdesk(S, at, f, l, up, T, t, n): q = 1 if S == 'L' else -1; a = tau * t / n; p = 0 if S == 'L' else 1.7; return 1, at(0.43 + 0.04 * math.sin(3 * a + p), q * 0.17 + 0.07 * math.sin(2 * a + 2 * p), 0.825 + 0.02 * math.sin(5 * a + p)), f * 0.95 - up * 0.2
def sitpoint(S, at, f, l, up, T, t, n):
    if S == 'L': return 1, at(0.40, 0.19, 0.82), f * 0.95 - up * 0.2
    w = pulse(t, 0.8, n * 0.45, 0.7); return 1, at(0.42 + 0.16 * w, -0.17 + 0.06 * w * math.sin(tau * t * 2 / n), 0.825 + 0.30 * w), f * 0.95 - up * 0.1
def behind(S, at, f, l, up, T, t, n): return (1, at(-0.16, 0.04, 0.90), -l * 0.8 - up * 0.4, -f + l * 0.8) if S == 'L' else (1, at(-0.19, -0.03, 0.93), l * 0.8 - up * 0.4, -f - l * 0.8)

# the service on the pad. A hose or cable goes over the right shoulder on the way; its end sits in both hands at the ship
def carry(S, at, f, l, up, T, t, n): return (1, at(0.30, 0.10, 1.12), f * 0.5 - l * 0.8, None, 1.1) if S == 'L' else (1, at(0.16, -0.22, 1.25), -f * 0.3 + up * 0.6 + l * 0.6, None, 1.2)
def hold(S, at, f, l, up, T, t, n):
    a = tau * t / n; b = 0.01 * math.sin(3 * a); return (1, at(0.42 + b, 0.05, 1.45 + b), f * 0.8 - l * 0.4 + up * 0.3, None, 1.1) if S == 'L' else (1, at(0.32 + b, -0.09, 1.33 + b), f * 0.9 + l * 0.2 + up * 0.3, None, 1.2)
def weld(S, at, f, l, up, T, t, n):   # the torch creeps along the seam and starts again; the left hand leans on the hull
    if S == 'L': return 1, at(0.44, 0.27, 1.16), f * 0.7 + up * 0.7, None, 0.3
    x = (t * 3 / n) % 1; x = x / 0.88 if x < 0.88 else 0.5 + 0.5 * math.cos(math.pi * (x - 0.88) / 0.12); return 1, at(0.42, -0.12 + 0.20 * x, 1.06 + 0.012 * math.sin(tau * t * round(n * 1.5) / n)), f * 0.9 + l * 0.3 - up * 0.1, None, 1.2
def wrenchup(S, at, f, l, up, T, t, n):
    if S == 'L': return 1, at(0.42, 0.15, 1.52), f * 0.7 + up * 0.5, None, 0.6
    return turned(at(0.52, 0.01, 1.56), f, l, up, t)
def reach(S, at, f, l, up, T, t, n):   # both hands up beside a missile, walking it along
    q = 1 if S == 'L' else -1; a = tau * t / n; return 1, at(0.40 + 0.03 * math.sin(2 * a), q * 0.20 + 0.10 * math.sin(a), 1.72 + 0.04 * math.sin(2 * a + q)), f * 0.4 + up * 0.9, None, 0.2
def wands(S, at, f, l, up, T, t, n): return 0, at(0, 0, 1), None, None, 1.25   # the arms stay as recorded and the fists hold a wand each
def salute(S, at, f, l, up, T, t, n):   # a salute, then the arm sweeps out to the bay's mouth: she is yours
    if S == 'L': return None
    w = pulse(t, 0.3, n - 0.3, 1.1); x = pulse(t, 3.6, n - 1.5, 0.9); return w, at(0.15 + 0.08 * x, -0.24 - 0.51 * x, 1.53 - 0.13 * x), (l * 0.75 + up * 0.55 + f * 0.15) * (1 - x) + (-l * 0.9 + f * 0.3) * x, -l * 0.9 - up * 0.45, 0.1

# StandC and StandE step about and bow by up to 40 degrees. With the feet held still that reads as an ape (Tov, 2026-12-30), so no work is built on them.
# name: clip, hands, how far the eyes wander. 'walk' in front makes the lower foot carry
ACTS = dict(Walk=('WalkA', None, 0.12), WalkEasy=('WalkC', None, 0.15), WalkTablet=('WalkD', tablet, 0.05), Push=('WalkA', bar, 0.08), PushRest=('StandA', bar, 0.35), Signal=('StandD', signal, 0.06), Tablet=('StandD', tablet, 0.10), Controls=('StandB', desk, 0.18), Wrench=('StandA', wrench, 0.08),
    Point=('StandD', point, 0.15), Hips=('StandA', hips, 0.40), Talk=('TalkA', None, 0.10), TalkMore=('TalkC', None, 0.12), Listen=('Listen', None, 0.10), Stand=('StandA', None, 0.45),
    SitDesk=('SitA', sitdesk, 0.20), SitDeskB=('SitB', sitdesk, 0.25), SitBack=('SitC', None, 0.35), SitPoint=('SitA', sitpoint, 0.10), Behind=('StandB', behind, 0.40),
    Carry=('WalkA', carry, 0.08), Hold=('StandB', hold, 0.10), Weld=('StandA', weld, 0.03), WrenchUp=('StandA', wrenchup, 0.06), Reach=('StandB', reach, 0.10), Salute=('StandB', salute, 0.04), WalkWands=('WalkA', wands, 0.12), StandWands=('StandA', wands, 0.40))
EYES = dict(Wrench=14, WrenchUp=-14, Weld=12, Hold=4, Reach=-20, Controls=24)   # who watches their hands, and how many degrees down; the recorded heads look past the work
CALM = dict(Talk=0.45, TalkMore=0.55)   # how much of the recorded gestures is left: the speaker threw both arms over the head
LONG = dict(Signal=36); APART = dict(Signal=0.07)   # seconds, where a job needs more than one round of its clip; metres each foot stands further out
RATE = {k: (30.0001 if v[0].startswith('Walk') else 15.0001) for k, v in ACTS.items()}; STRIDE = dict(WalkA=1.3583, WalkB=1.2694, WalkC=1.2807, WalkD=1.2630, WalkE=1.5404)
W = crew.who(WHO); sole = crew.shoes(W); V = W['v'][sole].astype(float); left = V[:, 1] > 0; H = {b: np.array(h, float) for b, (p, h) in C['sk'].items()}; rows, table, flat = [], [], 0


def asrow(M, like): q = Ro.from_matrix(M).as_quat(); q = q[ORD] * np.linalg.norm(like); return q if q @ like > 0 else -q
ORD = [0, 1, 2, 3] if np.allclose(crew.Rq(np.array([0, 0, 0, 1.0])), np.eye(3)) else [3, 0, 1, 2]


def bake(name):
    global flat
    clip, hands, wander = ACTS[name]; a, n = C['table'][clip]; R = C['rows'][a:a + n].astype(float); walk = clip.startswith('Walk'); rate = RATE[name]; rep = 1
    while walk is False and n * rep / rate < LONG.get(name, 6.5) - 0.1: rep += 1   # a short stand runs twice, so that the hands get time for a job
    R = np.concatenate([R] * rep); n = len(R); q = R.copy()
    if name in CALM:
        rest = C['rows'][C['table']['StandD'][0]].astype(float)
        for b in ('Spine', 'Chest', 'UpperL', 'ForeL', 'HandL', 'UpperR', 'ForeR', 'HandR'):
            k = 3 + 4 * crew.B17.index(b); keep = CALM[name]
            for r in R: like = r[k:k + 4].copy(); r[k:k + 4] = asrow(Slerp([0, 1], Ro.from_matrix([crew.Rq(rest[k:k + 4]), crew.Rq(like)]))(keep).as_matrix(), like)
    mid = R[:, :2].mean(0) / 1e4; O = np.array([*mid, 0.0]); fs = []
    for r in R: x = crew.Rq(r[3:7]) @ np.array([1.0, 0, 0]); fs.append([x[0], x[1], 0]); 
    f = np.mean(fs, 0); f /= np.linalg.norm(f); c, s = f[0], f[1]; turn = np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]]); act = 'walk' if walk else 'sit' if clip.startswith('Sit') else 'stand'; seconds = n / rate; low, spot, out, lean = [], [], [], []
    fixed = 'clip'
    if act == 'stand':   # the clip steps about; the hips stay over the feet when the feet stay put
        g = [crew.posed(WHO, act, 11, still=(r, O, f, 0, None, 0, None)) for r in R]; way = np.unwrap([math.atan2(*(x[1]['FootL'] + x[1]['FootR'])[[1, 0], 0]) for x in g]); way -= np.median(way); print(f'  turned {np.degrees(np.abs(way).max()):.0f} deg', end='')
        g = [x[2] for x in g]; base = np.array([(x['FootL'] + x['FootR'])[:2] / 2 for x in g]); drift = base - np.median(base, 0); R[:, :2] -= drift * 1e4; mb = np.median(base, 0)
        for r, y in zip(R, -way):   # and it turns on the spot
            cy, sy = math.cos(y), math.sin(y); r[:2] = (np.array([[cy, -sy], [sy, cy]]) @ (r[:2] / 1e4 - mb) + mb) * 1e4; r[3:7] = asrow(np.array([[cy, -sy, 0], [sy, cy, 0], [0, 0, 1]]) @ crew.Rq(r[3:7]), r[3:7])
        print(f'  stepped {np.linalg.norm(drift, axis=1).max():.2f} m', end=''); mid = R[:, :2].mean(0) / 1e4; O = np.array([*mid, 0.0]); f = np.mean([(crew.Rq(r[3:7]) @ [1.0, 0, 0]) * [1, 1, 0] for r in R], 0); f /= np.linalg.norm(f); c, s = f[0], f[1]; turn = np.array([[c, s, 0], [-s, c, 0], [0, 0, 1]])
    if not walk:   # someone who stands keeps both feet where they mostly are; the clip's small steps would slide on flat soles
        g = [crew.posed(WHO, act, 11, still=(r, O, f, 0, None, 0, None)) for r in R[::4]]; fixed = {S: (np.median([x[2]['Foot' + S] for x in g], 0), np.mean([x[1]['Foot' + S] @ np.array([1.0, 0, 0]) for x in g], 0)) for S in 'LR'}
        fixed = {S: (p + APART.get(name, 0) * (1 if S == 'L' else -1) * np.array([-f[1], f[0], 0]), d) for S, (p, d) in fixed.items()}
    for i, r in enumerate(R):
        t = i / rate; look = wander * (math.sin(tau * t / seconds + 1) * 0.7 + math.sin(tau * 2 * t / seconds) * 0.5) if not walk else wander * math.sin(tau * t / seconds)
        loc, G, T, _, _ = crew.posed(WHO, act, 11, still=(r, O, f, t, (lambda S, at, ff, l, up, TT: hands(S, at, ff, l, up, TT, t, seconds)) if hands else None, look, fixed))
        if name in EYES:
            q = tau * t / seconds; aside = 0.05 * math.sin(2 * q) + 0.03 * math.sin(5 * q + 1) + (0.55 * pulse(t, seconds - 1.9, seconds - 0.2, 0.5) if name != 'Weld' else 0); chest = G['Chest']; ahead = np.stack([f, np.cross([0, 0, 1.0], f), [0, 0, 1.0]], 1)
            want = ahead @ Ro.from_euler('ZY', [aside, math.radians(EYES[name] + 3 * math.sin(3 * q)) * (1 - min(1, abs(aside)))]).as_matrix(); half = Slerp([0, 1], Ro.from_matrix([chest, want]))(0.45).as_matrix(); loc['Neck'] = chest.T @ half; loc['Head'] = half.T @ want
        P = np.where(left[:, None], (V - H['FootL']) @ G['FootL'].T + T['FootL'], (V - H['FootR']) @ G['FootR'].T + T['FootR']); P = (P - O) @ turn.T; lf = [P[left, 2].min(), P[~left, 2].min()]; low.append(lf); y = T['Pelvis'] - [0, 0, 1e-3] if act == 'sit' else (T['FootL'] + T['FootR']) / 2; lean.append([math.degrees(math.atan2(math.hypot(*(T[b] - y)[:2]), T[b][2] - y[2])) for b in ('Pelvis', 'Head')]); spot.append([P[left].mean(0), P[~left].mean(0)])
        out.append([(turn @ (T['Pelvis'] - O))] + [turn @ loc['Pelvis']] + [loc[b] for b in BONES[1:]])
    low = np.array(low); spot = np.array(spot); carry = low.min(1); lift = -carry   # the lower sole on the floor in every frame
    Q = np.stack([Ro.from_matrix(np.array([o[1 + k] for o in out])).as_quat() for k in range(len(BONES))], 1)
    hip = np.array([o[0] for o in out]); hip[:, 2] += lift if walk or np.abs(lift).max() < 0.03 else 0
    off = np.abs(low + (lift[:, None] if walk else 0)).max() if not walk else np.abs(carry + lift).max(); print(f'{name:10} {clip:7} {n:3} frames {seconds:5.1f} s  sole off the floor {off * 100:.1f} cm (moved {np.abs(lift).max() * 100:.1f})', end='')
    if off > 0.03: bad.append(name + ': sole off the floor')
    bob = Ro.from_matrix(np.array([o[1] @ o[2] @ o[3] for o in out])).as_matrix()[:, 2, 2]; bob = np.degrees(np.arccos(np.clip(bob, -1, 1))); bad.append(f'{name}: the chest bows by {np.ptp(bob):.0f} degrees and up to {bob.max():.0f}') if act == 'stand' and hands and (np.ptp(bob) > 12 or bob.max() > 16) else None
    lean = np.max(lean, 0); print(f'  leans hips {lean[0]:.0f} head {lean[1]:.0f} deg', end=''); bad.append(name + ': leans %.0f and %.0f degrees off the feet, or off the seat' % tuple(lean)) if lean[0] > 20 or lean[1] > (45 if act == 'sit' else 22) else None
    pace = 0
    if walk:   # the ground passes at the speed of the carrying foot, so it can't slide; far from the clip's own speed something is wrong
        v = STRIDE[clip] * rate / n; d = np.roll(spot[:, :, 0], -1, 0) - spot[:, :, 0]; k = low.argmin(1); same = k == np.roll(k, -1); back = -d[np.arange(n), k][same] * rate; pace = float(np.median(back)) * n / rate; slide = np.abs(np.median(back) - v); print(f'  speed {v:.2f} m/s, carrying foot {np.median(back):.2f} m/s', end='')
        if slide > 0.25: bad.append(name + ': the carrying foot slides %.2f m/s' % slide)
    else:
        go = np.linalg.norm(np.roll(spot, -1, 0) - spot, axis=2).max() * rate; print(f'  feet move up to {go:.2f} m/s', end=''); bad.append(name + ': a standing foot slides') if go > 0.1 else None
    turnby = np.degrees((Ro.from_quat(Q[1:].reshape(-1, 4)) * Ro.from_quat(Q[:-1].reshape(-1, 4)).inv()).magnitude()).reshape(n - 1, -1); w_ = np.unravel_index(turnby.argmax(), turnby.shape); print(f'  fastest {BONES[w_[1]]} {turnby.max() * rate:.0f} deg/s', end=''); bad.append(name + ': %s whips round' % BONES[w_[1]]) if turnby.max() * rate > 900 else None
    jump = np.abs(np.degrees((Ro.from_quat(Q[0].reshape(-1, 4)) * Ro.from_quat(Q[-1].reshape(-1, 4)).inv()).magnitude())).max(); inner = np.degrees((Ro.from_quat(Q[1:].reshape(-1, 4)) * Ro.from_quat(Q[:-1].reshape(-1, 4)).inv()).magnitude()).max(); print(f'  loop joint {jump:.0f} deg against {inner:.0f} inside')
    if jump > 14:   # close the loop: the last half second leans toward the first row
        m = int(rate * 0.6); sl = [Slerp([0, 1], Ro.from_quat(np.stack([Q[-1, k], Q[0, k]]))) for k in range(len(BONES))]
        for j in range(m): x = ((j + 1) / (m + 1)) ** 2; Q[n - m + j] = np.stack([(Slerp([0, 1], Ro.from_quat(np.stack([Q[n - m + j, k], Q[0, k]])))(x)).as_quat() for k in range(len(BONES))]); hip[n - m + j] = hip[n - m + j] * (1 - x) + hip[0] * x
        jump = np.degrees((Ro.from_quat(Q[0]) * Ro.from_quat(Q[-1]).inv()).magnitude()).max()
    if jump > 14: bad.append(name + ': the loop jumps %.0f degrees' % jump)
    for k in range(1, n): Q[k] = np.where((Q[k] * Q[k - 1]).sum(1, keepdims=True) < 0, -Q[k], Q[k])
    rows.append(np.concatenate([np.round(hip * 1e4), np.round(Q.reshape(n, -1) * 32767)], 1).astype('i2')); table.append((name, flat, n, rate, pace)); flat += n


[bake(k) for k in ACTS]; A = np.concatenate(rows); np.savez_compressed(sys.argv[3], rows=A, table=np.array([(a, str(b), str(c), str(d), str(e)) for a, b, c, d, e in table]), bones=np.array(BONES))
par = {b: C['sk'][b][0] for b in BONES}
with open(sys.argv[2], 'w', newline='\n') as o:
    o.write('// Written by tools/blender/crewmotion.py (space-quest) from San Francisco 1939\'s clips, which come from the CMU motion capture database (mocap.cs.cmu.edu).\n// A row: hips in tenths of a millimetre, then x y z w of each bone against its parent, times 32767. Axes: x ahead, y left, z up.\n')
    o.write('static const char* const ShofarCrewBones[] = {%s};\nstatic const int ShofarCrewParents[] = {%s};\n' % (', '.join(f'"{b}"' for b in BONES), ', '.join(str(BONES.index(par[b]) if par[b] in BONES else -1) for b in BONES)))
    o.write('static const float ShofarCrewRest[][3] = {%s};\n' % ', '.join('{%.4ff, %.4ff, %.4ff}' % tuple(H[b]) for b in BONES)); o.write('static const FShofarCrewClip ShofarCrewClips[] = {\n' + ''.join('\t{"%s", %d, %d, %.4ff, %.4ff},\n' % t for t in table) + '};\n')
    o.write('static const short ShofarCrewFrames[][%d] = {\n' % A.shape[1] + ''.join('{' + ','.join(map(str, r)) + '},\n' for r in A.tolist()) + '};\n')
for S, q in (('L', 1), ('R', -1)):   # fingers close toward the palm
    for b in ('Grip' + S, 'Tip' + S): bad.append(b + ' bends toward the back of the hand') if (A[:, 3 + 4 * BONES.index(b)] * q > 0).any() else None
print(len(A), 'frames,', os.path.getsize(sys.argv[2]) // 1024, 'KB'); [print('BAD', b) for b in bad]; sys.exit(min(len(bad), 1))
