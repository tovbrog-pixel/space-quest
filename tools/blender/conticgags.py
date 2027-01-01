"""python3 conticgags.py <suit.npz> <m_quiet.npz> <out folder> [gag ...]   More trouble between the Contic Bros.: four gags of 26 s, each laid over the quiet work, so each starts and ends in its pose.
Writes m_<gag>.npz like conticmotion.py, plus where the torch points (tip), where it sparks (arc) and where the wrench turns (pivot). Exit code 1 if a check fails.
shock: orange grabs a live wire, white grabs orange, and both shake. bonk: the wrench drifts off, both dive for it, helmets meet. hotseat: white waves to a ship and forgets the torch in his hand. tap: a tap on the far shoulder."""
import sys, os, math
import numpy as np
SUIT, CALM, OUT, WANT = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4:]; sys.argv = ['conticmotion.py', SUIT, os.devnull, 'quiet']
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import conticmotion as cm, conticrope, conticsuit as cs
from conticmotion import A, key, ease, kick, pulse, fk, arm, ix, B21, rx, ry, rz, tau, pi, FPS, SEC, N, Z, REST
TIP, PIVOT, WIRE = A(0.60, -0.215, 0.30), A(-0.55, -0.215, 0.36), A(-0.14, -0.30, 0.10)
one = lambda t, *K: float(key(t, [(a, b) for a, b in K]))
def lerp(t, *K): return key(t, K)
buzz = lambda t, p=0.0: math.sin(tau * 9.1 * t + p)   # at 24 pictures a second this flips almost every picture
flail = lambda t, q, a=0.10: A(0.0, a * math.cos(9 * t + q), a * math.sin(9 * t + q))
# Each gag gives for brother w at time t: b, what to add to the quiet body; legs (spread, kick); the hands as {side: (weight, place, curl)}, the place from me (a function of front, left, up) or in the site
def shock(t, w, at, other):
    on = pulse(t, 7.3, 13.2, 0.08) if w == 0 else pulse(t, 9.75, 13.2, 0.08); u = t - 13.2; fly = (1 - math.exp(-u / 0.55)) * (1 - ease((t - 16.6) / 4.0)) if u > 0 else 0.0; s = (-1, 1)[w]; j = on * buzz(t, w); b = {}; h = {}
    b['x'] = s * 0.42 * fly + 0.012 * j; b['y'] = -0.72 * fly + 0.010 * on * buzz(t, 1 + w); b['z'] = 0.05 * fly + 0.016 * on * buzz(t, 2 + w); b['pitch'] = -0.62 * fly + 0.03 * j; b['roll'] = s * 0.22 * fly + 0.05 * j; b['nod'] = 0.16 * on * buzz(t, 2) - 0.25 * on; b['look'] = 0.10 * j; b['lean'] = -0.10 * on
    dizzy = pulse(t, 14.6, 16.8, 0.4); b['look'] += 0.40 * dizzy * math.sin(tau * 1.3 * (t - 14.6)); limp = pulse(t, 13.3, 18.5, 0.5)
    if w == 0:
        b['look'] += one(t, (5.6, 0), (6.1, -0.45), (7.0, -0.45), (7.3, 0)); b['x'] += one(t, (6.0, 0), (7.1, 0.10), (13.2, 0.10), (14.5, 0)); h['R'] = (pulse(t, 6.1, 13.3, 0.9 if t < 9 else 0.12), WIRE + A(0.0, -0.05, -0.02) + A(0.01, 0, 0.012) * j, 1.2); h['L'] = (on, at(0.10, 0.60, 0.22) + A(0, 0.03, 0.05) * j, 0.0)
    else:
        go = one(t, (8.3, 0), (9.6, 1), (13.2, 1), (15.0, 0)); b['x'] += -0.17 * go; b['yaw'] = 0.62 * go; b['look'] += one(t, (7.5, 0), (7.9, 0.75), (8.6, 0.75), (9.5, 0.25), (13.1, 0.25), (13.6, 0)); o = other[2][ix['UpperR']]; k = pulse(t, 8.6, 13.3, 0.9 if t < 11 else 0.12); h['L'] = (k, o + A(0.12, -0.13, 0.03), 0.9); h['R'] = (k, o + A(0.16, -0.08, -0.16), 0.9)
    for S, q in (('L', 1), ('R', -1)):
        if limp > 0 and S not in h: h[S] = (limp, at(0.24, q * 0.50, 0.10) + 0.03 * A(0, math.sin(3 * t), math.cos(3 * t + q)), 0.3)
        elif limp > 0 and t > 13.3: h[S] = (max(limp, 0), at(0.24, q * 0.50, 0.10) + 0.03 * A(0, math.sin(3 * t), math.cos(3 * t + q)), 0.3)
    return b, (0.42 * on + 0.20 * limp, 0.06 * on * buzz(t, 1), on), h
def bonk(t, w, at, other):
    s = (1, -1)[w]; H = 10.0; u = t - H; b, h = {}, {}; look = one(t, (6.8 + 0.3 * w, 0), (7.3 + 0.3 * w, 1), (H + 0.1, 1), (H + 0.5, 0)); dive = ease((t - H + 0.62) / 0.62) if u <= 0 else 0.0; turn = one(t, (7.4, 0), (8.6, 1), (15.6, 1), (17.6, 0)); far = (1 - math.exp(-u / 0.7)) * (1 - ease((t - 14.8) / 4.2)) if u > 0 else 0.0; ready = pulse(t, 8.9, H, 0.35)
    at0 = one(t, (7.4, 0), (8.6, -0.12), (9.4, -0.24)); hit = 0.005; stay = 1 - ease((t - 14.8) / 4.2)
    b['x'] = s * (at0 + (hit - at0) * dive) if u <= 0 else s * (hit * math.exp(-u / 0.35) - 0.42 * far); b['y'] = -0.26 * turn - 0.12 * far; b['yaw'] = s * -1.0 * (pi / 2) * turn * 0.94; b['pitch'] = (0.55 * dive if u <= 0 else 0.55 * math.exp(-u / 0.18) - 0.85 * far); b['roll'] = s * 0.20 * far; b['z'] = -0.03 * dive if u <= 0 else -0.03 * math.exp(-u / 0.2) + 0.06 * far
    b['lean'] = 0.10 * dive if u <= 0 else 0.10 * math.exp(-u / 0.2); b['nod'] = -0.45 * dive if u <= 0 else -0.45 * math.exp(-u / 0.2) + 0.22 * math.exp(-max(u, 0) / 0.8) * math.sin(tau * 5.3 * u) * (u < 3.5); b['look'] = -s * 0.5 * look * (1 - turn) + 0.45 * pulse(t, 12.0, 14.2, 0.4) * math.sin(tau * 1.2 * (t - 12))
    for S, q in (('L', 1), ('R', -1)):
        reach = at(0.44, q * 0.13, -0.16); hold = at(0.10 + 0.02 * q, q * 0.15, 0.36); loose = at(0.20, q * 0.52, 0.12) + flail(t, q); k = pulse(t, 8.0, 18.6, 0.8); P = at(0.20, q * 0.30, -0.10); P = P + (reach - P) * (ease((t - H + 0.6) / 0.4) if u < 0 else math.exp(-u / 0.12)); f = pulse(t, H + 0.08, 12.2, 0.25); P = P * (1 - f) + loose * f; f = pulse(t, 12.0, 15.2, 0.6); P = P * (1 - f) + hold * f; h[S] = (k, P, 0.4)
    if w == 0: k = pulse(t, 15.4, 24.0, 1.0); h['R'] = (h['R'][0] if t < 16 else 1 - ease((t - 23) / 0.9), h['R'][1] * (1 - k) + (wrench_at('bonk', t)[0] + A(0, -0.10, -0.20)) * k, 0.4 + 0.75 * k)
    return b, (0.10 * dive + 0.30 * pulse(t, H, 14.0, 0.4), 0.45 * pulse(t, H, 12.6, 0.4) * math.sin(7 * t), 0.0), h
def hotseat(t, w, at, other):
    H = 9.7; b, h = {}, {}; u = t - H
    if w == 1:
        turn = one(t, (6.0, 0), (7.6, 1), (15.4, 1), (17.6, 0)); b['yaw'] = 1.72 * turn; b['y'] = -0.34 * turn; b['x'] = -0.02 * turn; hey = pulse(t, 7.4, 10.3, 0.4); b['look'] = 0.75 * hey; sky = pulse(t, 11.2, 14.9, 0.5); b['nod'] = -0.55 * sky - 0.12 * hey; b['look'] += 0.55 * sky; b['look'] += 0.0; b['roll'] = 0.06 * sky * math.sin(tau * 0.8 * t); gasp = kick(u - 0.25, 0.18) if u > 0.25 else 0; b['pitch'] = -0.22 * gasp
        h['L'] = (pulse(t, 6.4, 17.0, 0.8), at(0.16, 0.44 + 0.13 * math.sin(tau * 1.7 * t) * hey, 0.40) * (hey) + at(0.10, 0.30, -0.27) * (1 - hey), 0.1 * hey + 1.0 * (1 - hey)); h['R'] = (1.0 if 6 < t < 19.5 else 0.0, torch_at('hotseat', t)[0], 1.15)
    else:
        up = (1 - math.exp(-u / 0.10)) * math.exp(-max(0, u - 0.25) / 1.1) if u > 0 else 0; turn = one(t, (11.0, 0), (12.6, 1), (15.0, 1), (16.8, 0)); b['z'] = 0.30 * up; b['y'] = 0.13 * up * (u < 9) - 0.16 * turn; b['pitch'] = 0.20 * up; b['yaw'] = -1.35 * turn; knock = kick(u - 0.30, 0.12) if u > 0.3 else 0; b['nod'] = -0.40 * up + 0.30 * knock; b['y'] -= 0.10 * knock; b['look'] = one(t, (10.6, 0), (11.2, -0.6), (12.6, 0)); b['x'] = -0.10 * turn
        for S, q in (('L', 1), ('R', -1)):
            throw = pulse(t, H + 0.02, H + 0.95, 0.17); rub = pulse(t, H + 0.75, 13.0 if S == 'R' else 15.6, 0.35); P = at(0.16, q * 0.46, 0.46) + flail(t, q, 0.07); Q = at(-0.26, q * 0.17, -0.36) + A(0, 0, 0.025 * math.sin(tau * 2.4 * t)); k = rub / max(1e-6, rub + throw * (1 - rub)); h[S] = (max(throw, rub), P * (1 - k) + Q * k, 0.6 * (1 - k) + 0.2 * k)
        wag = pulse(t, 12.9, 15.4, 0.4)
        if wag > 0: g = at(0.38, -0.12 + 0.07 * math.sin(tau * 2.0 * t), 0.20); k0, P0, c0 = h['R']; h['R'] = (max(wag, k0), (P0 * k0 + g * wag) / max(1e-6, k0 + wag) if k0 > 0 else g, 1.1)
    j = pulse(t, H, H + 1.3, 0.12) * (w == 0); return b, (0.25 * j, 0.55 * j * math.sin(17 * t), 0.0), h
def tap(t, w, at, other):
    b, h = {}, {}; F = 13.35
    if w == 0:
        sneak = one(t, (6.0, 0), (7.6, 1), (8.55, 1), (9.35, 0), (11.4, 0), (12.8, 1), (16.4, 1), (18.6, 0)); b['x'] = 0.70 * sneak; b['y'] = -0.60 * math.sin(pi / 2 * min(1, sneak * 1.6)); b['nod'] = -0.18 * pulse(t, 6.2, 9.0, 0.5); inn = pulse(t, 9.4, 10.9, 0.4); b['nod'] -= 0.45 * inn; b['look'] = 0.45 * inn; fz = pulse(t, F, 15.2, 0.25); b['yaw'] = -0.45 * fz; b['look'] -= 0.35 * fz; S1 = other[2][ix['UpperR']]; dab = max(pulse(t, 7.9, 8.15, 0.09), pulse(t, 8.3, 8.55, 0.09), pulse(t, 13.05, 13.35, 0.1)); near = max(pulse(t, 7.2, 8.8, 0.5), pulse(t, 12.5, F + 0.25, 0.5)); h['R'] = (near, S1 + A(0.02, -0.19 + 0.075 * dab, 0.07), 0.9)
        off = max(pulse(t, 6.0, 9.7, 0.6), pulse(t, 11.3, 19.2, 0.7)); P = at(0.18, -0.30, -0.10); hello = pulse(t, 13.7, 15.1, 0.25); P = P * (1 - hello) + at(0.20, -0.40 + 0.09 * math.sin(tau * 2.2 * t), 0.34) * hello; k, Q, c = h['R']; h['R'] = (max(off, k), P * (1 - k) + Q * k, 0.9 * k + 0.2 * (1 - k)); h['L'] = (off, at(0.18, 0.28, -0.14), 0.6)
        n = kick(t - 15.45, 0.14) if t > 15.45 else 0; b['nod'] += 0.55 * n; b['z'] = -0.10 * n; b['lean'] = 0.20 * n
    else:
        lk = one(t, (8.65, 0), (9.05, -0.75), (10.2, -0.75), (10.7, 0)); b['look'] = lk; b['yaw'] = -0.55 * pulse(t, 8.8, 10.6, 0.5); turn = one(t, (F + 0.1, 0), (14.4, 1), (16.4, 1), (18.6, 0)); b['yaw'] += 2.15 * turn; b['x'] = 0.22 * turn; b['y'] = -0.10 * turn; b['look'] += one(t, (F, 0), (F + 0.35, 0.6), (14.4, 0)); scr = pulse(t, 9.5, 10.9, 0.35); h['R'] = (scr, at(0.10, -0.16, 0.44) + A(0.02, 0, 0.02) * math.sin(tau * 3 * t), 0.5)
        off = pulse(t, F, 18.9, 0.6)
        if off > 0:
            hd = other[2][ix['Head']] + other[1][ix['Head']] @ A(0.0, 0, 0.29); load = at(0.12, -0.36, 0.42); hip = at(0.02, -0.27, -0.20); up = pulse(t, 14.6, 16.0, 0.35); k2 = ease((t - 15.27) / 0.14) * ease((15.85 - t) / 0.25); P = hip * (1 - up) + load * up; P = P * (1 - k2) + hd * k2; h['R'] = (off, P, 1.3)
        h['L'] = (off, at(0.02, 0.27, -0.20), 1.1)
    return b, (0.0, 0.0, 0.0), h
def wrench_at(gag, t):   # where the wrench turns, how far it is turned, and how much orange works it
    if gag == 'bonk':
        p = lerp(t, (6.1, PIVOT), (8.6, A(0.0, -0.98, 0.20)), (10.0, A(0.0, -0.98, 0.26)), (15.6, A(-0.36, -0.98, 0.42)), (20.6, PIVOT + A(0, -0.09, 0)), (21.4, PIVOT)); a = one(t, (6.0, 0), (10.0, 2.4), (10.4, 4.2), (16.0, tau)); return p, a, 1 - pulse(t, 5.6, 22.6, 0.6)
    lo, hi = dict(smack=(5.7, 20.6), shock=(6.1, 21.0), hotseat=(9.7, 18.6), tap=(5.9, 19.4))[gag]; return PIVOT, 0.0, 1 - pulse(t, lo, hi, 0.5)
def torch_at(gag, t):   # the hand that holds it, its tip, and how much white works with it
    if gag == 'hotseat':
        hold = lerp(t, (6.2, HOLD0), (7.8, A(0.30, -1.10, 0.10)), (9.0, A(0.10, -1.08, 0.06)), (9.7, A(-0.08, -1.06, 0.03)), (10.0, A(-0.02, -1.06, 0.03)), (10.9, A(0.44, -1.32, -0.08)), (15.6, A(0.44, -1.32, -0.08)), (18.8, HOLD0)); tip = lerp(t, (6.2, TIP), (7.8, A(-0.04, -1.02, 0.14)), (9.0, A(-0.24, -0.99, 0.06)), (9.7, A(-0.43, -0.975, -0.02)), (10.0, A(-0.36, -1.0, 0.02)), (10.9, A(0.52, -1.36, -0.44)), (15.6, A(0.52, -1.36, -0.44)), (18.8, TIP)); return hold, tip, 1 - pulse(t, 5.6, 20.0, 0.5)
    lo, hi = dict(smack=(8.1, 20.6), shock=(8.4, 20.0), bonk=(6.9, 20.0), tap=(8.7, 19.4))[gag]; return HOLD0, TIP, 1 - pulse(t, lo, hi, 0.5)
HOLD0 = cm.TO_AT + A(0, -0.20, -0.16)
def smack(t, w, at, other):
    H1, DUCK, H2, H3 = 8.25, 12.0, 12.42, 16.0; b, h = {}, {}; q0 = lambda T, a=0.12: kick(t - T, a) if t > T else 0.0; hd = other[2][ix['Head']] + other[1][ix['Head']] @ A(0.012, 0, 0.108) if other[1] is not None else A(0, 0, 0)
    if w == 0:   # orange smacks, looks innocent, ducks, laughs, and gets one back
        turn = one(t, (6.0, 0), (7.2, 1), (17.4, 1), (19.6, 0)); b['yaw'] = -1.25 * turn; b['x'] = 0.24 * turn; b['y'] = -0.30 * turn; duck = pulse(t, DUCK - 0.32, 13.3, 0.28); b['z'] = -0.40 * duck; b['lean'] = 0.35 * duck; b['nod'] = 0.15 * duck; b['look'] = 0.75 * pulse(t, 9.2, 11.2, 0.4); b['nod'] -= 0.40 * pulse(t, 9.2, 11.2, 0.4)
        lol = pulse(t, 13.5, H3, 0.3 if t < 15 else 0.06); b['nod'] += lol * (-0.28 + 0.10 * math.sin(tau * 3.2 * t)); b['lean'] += lol * 0.06 * math.sin(tau * 3.2 * t); b['pitch'] = -0.16 * lol; k = q0(H3, 0.14); u = t - H3; far = (1 - math.exp(-u / 0.5)) * (1 - ease((t - 17.6) / 2.4)) if u > 0 else 0; b['x'] -= 0.34 * far; b['pitch'] -= 0.42 * far + 0.10 * k; b['nod'] -= 0.35 * k; b['look'] += 0.35 * k; b['roll'] = -0.15 * far
        wind = ease((t - 7.35) / 0.55) * ease((H1 - 0.05 - t) / 0.13); go = ease((t - H1 + 0.16) / 0.15) * ease((8.75 - t) / 0.4); off = pulse(t, 5.9, 20.2, 0.6); P = at(0.08, -0.30, -0.27); P = P * (1 - wind) + at(-0.05, -0.50, 0.32) * wind; P = P * (1 - go) + (hd + A(-0.10, -0.245, 0.07)) * go; b['twist'] = -0.35 * wind + 0.35 * go
        up = pulse(t, 9.0, 11.3, 0.4); P = P * (1 - up) + at(0.16, -0.14, 0.02) * up; hold = at(0.19, -0.10, -0.22); P = P * (1 - lol) + hold * lol; fl = pulse(t, H3 + 0.03, 18.2, 0.3); P = P * (1 - fl) + (at(0.20, -0.50, 0.12) + flail(t, 0)) * fl; h['R'] = (off, P, 0.35 + 0.5 * (1 - go) * (1 - fl))
        Q = at(0.08, 0.30, -0.27); Q = Q * (1 - up) + at(0.16, 0.14, -0.02) * up; Q = Q * (1 - lol) + at(0.19, 0.10, -0.24) * lol; Q = Q * (1 - fl) + (at(0.20, 0.50, 0.12) + flail(t, 2)) * fl; h['L'] = (off, Q, 0.8)
        return b, (0.12 * fl, 0.30 * fl * math.sin(7 * t), 0.0), h
    k1, k2 = q0(H1, 0.13), q0(H2, 0.13); turn = one(t, (9.4, 0), (10.9, 1), (DUCK - 0.12, 1), (H2, 0)); wob = pulse(t, H1 + 0.4, 9.6, 0.2) + pulse(t, H2 + 0.4, 14.6, 0.3); b['yaw'] = 1.45 * turn; b['y'] = -0.16 * turn + 0.10 * k1 + 0.12 * k2 - 0.10 * (q0(H1 + 0.2, 0.3) + q0(H2 + 0.2, 0.3)); b['pitch'] = 0.30 * k1 + 0.32 * k2 - 0.20 * (q0(H1 + 0.22, 0.4) + q0(H2 + 0.22, 0.4)); b['lean'] = 0.16 * (k1 + k2); b['nod'] = 0.06 * (k1 + k2); b['look'] = 0.30 * wob * math.sin(tau * 1.6 * t) + one(t, (9.0, 0), (9.5, 0.5), (10.9, 0)); b['x'] = -0.08 * turn; b['roll'] = -0.10 * q0(H2, 0.4)
    wind = ease((t - 11.0) / 0.6) * ease((DUCK - 0.10 - t) / 0.12); go = ease((t - DUCK + 0.22) / 0.2) * ease((DUCK + 0.34 - t) / 0.25); b['twist'] = 0.40 * wind - 0.40 * go; off = pulse(t, H1 - 0.02, 20.0, 0.12 if t < 9 else 0.8); fists = pulse(t, 9.8, 12.2, 0.5); P = at(0.17, 0.42, 0.10) * (1 - fists) + at(0.03, 0.28, -0.20) * fists; P = P * (1 - wind) + at(-0.08, 0.50, 0.26) * wind; P = P * (1 - go) + at(0.46, 0.12, 0.27) * go
    down = pulse(t, 14.2, 20.0, 0.8); P = P * (1 - down) + at(0.10, 0.30, -0.26) * down; back = ease((t - H3 + 0.22) / 0.21) * ease((H3 + 0.45 - t) / 0.35); hit = hd + A(0.27, 0.0, 0.0); P = P * (1 - back) + hit * back; b['look'] += 0.0; h['L'] = (off, P, 1.2); h['R'] = (off, (at(0.17, -0.42, 0.10) * (1 - fists) + at(0.03, -0.28, -0.20) * fists) * (1 - down) + at(0.10, -0.30, -0.26) * down, 1.0)
    return b, (0.0, 0.0, 0.0), h
GAGS = dict(smack=smack, shock=shock, bonk=bonk, hotseat=hotseat, tap=tap)
def body(t, w, gag, other):
    d = cm.torso(t, w); at0 = lambda x, y, z: A(0, 0, 0); b, legs, _ = gag(t, w, at0, other); d['at'] = d['at'] + A(b.get('x', 0), b.get('y', 0), b.get('z', 0)); [d.__setitem__(k, d[k] + b.get(k, 0)) for k in ('yaw', 'pitch', 'roll', 'look', 'nod', 'lean', 'twist')]
    cm.torso, keep = (lambda *_: d), cm.torso; loc, G, T, d = cm.pose(t, w); cm.torso = keep; spread, swing, stiff = legs
    if any(legs):
        for S, q in (('L', 1), ('R', -1)): loc[ix['Thigh' + S]] = rx(q * spread) @ loc[ix['Thigh' + S]] @ ry(q * swing + 0.25 * stiff); k = ix['Calf' + S]; loc[k] = ry(-0.45 * stiff + 0.4 * abs(swing)) @ loc[k]
        G, T = fk(loc, d['at'], G[0])
    return loc, G, T, d
def play(name):
    gag = GAGS[name]; G, T = np.zeros((N, 2, len(B21), 3, 3)), np.zeros((N, 2, len(B21), 3)); M = {k: np.zeros((N, n)) for k, n in (('wrench', 4), ('torch', 3), ('tip', 3), ('arc', 3), ('pivot', 3))}; fire = np.zeros(N); C = dict(np.load(CALM))
    for i in range(N):
        t = i / FPS; other = (None, C['G'][i, 0], C['T'][i, 0]); a = body(t, 0, gag, (None, C['G'][i, 1], C['T'][i, 1])); b = body(t, 1, gag, a); a = body(t, 0, gag, b)
        piv, turn, wo = wrench_at(name, t); hold, tip, to = torch_at(name, t); s = 0.55 * math.sin(tau * t * 16 / SEC) * wo + turn; wh = piv + A(0.20 * math.sin(s), -0.085, -0.20 * math.cos(s)); th = hold + A(0.045 * math.sin(tau * t * 7 / SEC), 0, 0.02 * math.sin(tau * t * 11 / SEC)) * to; M['wrench'][i] = [*wh, s]; M['pivot'][i] = piv; M['torch'][i] = th; M['tip'][i] = tip; M['arc'][i] = tip
        fire[i] = (0.65 + 0.35 * math.sin(i * 12.9898) * math.sin(i * 4.1)) * ((t % 2.6) < 1.9) if to > 0.9 else 0
        if name == 'shock' and 7.3 <= t < 13.2: M['arc'][i] = WIRE + A(0, -0.02, 0.03); fire[i] = 0.8 + 0.2 * math.sin(i * 12.9)
        if name == 'hotseat' and 8.2 < t < 10.05: fire[i] = 0.7 + 0.3 * math.sin(i * 12.9)
        for w, me, ot in ((0, a, b), (1, b, a)):
            loc, g, p, _ = me; c = ix['Chest']; R = g[c]; at = lambda x, y, z: p[c] + R @ A(x, y, z); H = gag(t, w, at, ot)[2]
            for S, q in (('L', 1), ('R', -1)):
                P = (wh + A(0, -0.015, 0) if S == 'R' else A(-0.86, -0.22, 0.16 + 0.03 * math.sin(tau * 6 * t / SEC))) if w == 0 else (th if S == 'R' else A(0.32, -0.24, 0.12 + 0.03 * math.sin(tau * 7 * t / SEC + 1))); k, X, curl = H.get(S, (0, P, 1.05)); u = p[ix['Upper' + S]]; P = cm.swing(P, X, float(k), u) if k > 0 else P; curl = 1.05 * (1 - k) + curl * k
                arm(loc, g, p, S, P, 0.45, None); loc[ix['Grip' + S]] = rx(-q * curl); loc[ix['Tip' + S]] = rx(-q * curl * 0.9); loc[ix['Thumb' + S]] = rx(-q * 0.25)
            G[i, w], T[i, w] = fk(loc, me[3]['at'], g[0])
    from scipy.spatial.transform import Rotation as Ro
    for w in (0, 1):   # an arm that would whip round in one picture takes three
        for S in 'LR':
            bones = [ix[b + S] for b in ('Upper', 'Fore', 'Hand')]
            for _ in range(60):
                r = np.einsum('nbij,nbik->nbjk', G[:-1, w, bones], G[1:, w, bones]); a_ = np.degrees(np.arccos(np.clip((np.trace(r, axis1=2, axis2=3) - 1) / 2, -1, 1))).max(1); m = int(a_.argmax())
                if a_[m] < 60: break
                i0, i1 = max(m - 1, 0), min(m + 2, N - 1); kids = bones + [ix[b + S] for b in ('Grip', 'Tip', 'Thumb')]; lo = lambda n: {b: G[n, w, cm.PAR[b]].T @ G[n, w, b] for b in kids}; La, Lb = lo(i0), lo(i1)
                for n in range(i0 + 1, i1):
                    for b in kids: q = cm.PAR[b]; G[n, w, b] = G[n, w, q] @ La[b] @ Ro.from_rotvec(Ro.from_matrix(La[b].T @ Lb[b]).as_rotvec() * (n - i0) / (i1 - i0)).as_matrix(); T[n, w, b] = T[n, w, q] + G[n, w, q] @ (REST[b] - REST[q])
    for e in range(12):   # the first and last half second meet the quiet pose exactly
        k = e / 12
        for i in (e, N - 1 - e):
            for w in (0, 1):
                g = G[i, w].copy(); q = C['G'][i, w]; mid = lambda a, b: b @ Ro.from_rotvec(Ro.from_matrix(b.T @ a).as_rotvec() * k).as_matrix(); o = T[i, w, 0] * k + C['T'][i, w, 0] * (1 - k)
                for b in cm.ORDER:
                    p = cm.PAR[b]
                    if p < 0: G[i, w, b], T[i, w, b] = mid(g[b], q[b]), o
                    else: G[i, w, b] = G[i, w, p] @ mid(g[p].T @ g[b], q[p].T @ q[b]); T[i, w, b] = T[i, w, p] + G[i, w, p] @ (REST[b] - REST[p])
    return G, T, M, fire, C
def pay(G, T):   # the reels let out line where someone goes further than it reaches: up to 15% more
    e = np.einsum('nwij,j->nwi', G[:, :, ix['Chest']], conticrope.RING - REST[ix['Chest']]) + T[:, :, ix['Chest']]; f = np.linalg.norm(e - conticrope.ANCHOR, axis=2) / (np.array(conticrope.LEN) * 0.97)
    from scipy.ndimage import maximum_filter1d, gaussian_filter1d
    return np.maximum(1, gaussian_filter1d(maximum_filter1d(np.maximum(1, f), 36, axis=0), 8, axis=0))
def check(G, T, C):
    bad = []; r = np.einsum('nwbij,nwbik->nwbjk', G[:-1], G[1:]); ang = np.degrees(np.arccos(np.clip((np.trace(r, axis1=3, axis2=4) - 1) / 2, -1, 1))); m = np.unravel_index(ang.argmax(), ang.shape); print('fastest bone %s of %d at %.2f s: %.0f degrees' % (B21[m[2]], m[1], m[0] / FPS, ang.max())); ang.max() > 75 and bad.append('a bone whips round')
    hc = A(0.012, 0, 0.108); head = np.einsum('nwij,j->nwi', G[:, :, ix['Head']], hc) + T[:, :, ix['Head']]; dd = np.linalg.norm(head[:, 0] - head[:, 1], axis=1); print('helmets nearest %.2f m at %.2f s' % (dd.min(), dd.argmin() / FPS)); dd.min() < 0.36 and bad.append('helmets run into each other'); worst = (0, 0); deep = (-9, 0)
    for i in range(0, N, 6):
        P = [cs.skin(Z, G[i, w], T[i, w])[::9] for w in (0, 1)]
        for w in (0, 1): o = 1 - w; l = (P[w] - T[i, o, ix['Chest']]) @ G[i, o, ix['Chest']]; n = int((((l[:, 0] / 0.13) ** 2 + (l[:, 1] / 0.18) ** 2 < 1) & (np.abs(l[:, 2] + 0.02) < 0.22)).sum() + (np.linalg.norm(P[w] - head[i, o], axis=1) < 0.15).sum()); worst = max(worst, (n, i / FPS)); deep = max(deep, (P[w][:, 1].max(), i / FPS))
    print('points inside the other: %d at %.2f s; nearest the wall %.2f at %.2f s' % (*worst, *deep)); worst[0] > 25 and bad.append('one stands in the other'); deep[0] > -0.02 and bad.append('someone stands in the hull')
    far = max(np.linalg.norm(T[e] - C['T'][e], axis=2).max() for e in (0, -1)); far > 0.02 and bad.append('does not meet the quiet pose %.3f' % far)
    end = np.einsum('nwij,j->nwi', G[:, :, ix['Chest']], conticrope.RING - REST[ix['Chest']]) + T[:, :, ix['Chest']]
    for w in (0, 1): x = np.linalg.norm(end[:, w] - conticrope.ANCHOR[w], axis=1); print('line %d pulled to %.2f of %.2f m at %.2f s' % (w, x.max(), conticrope.LEN[w], x.argmax() / FPS)); x.max() > conticrope.LEN[w] * 1.12 and bad.append(f'line {w} is too short')
    return bad
if __name__ == '__main__':
    fail = []
    for name in WANT or GAGS:
        print('==', name); G, T, M, fire, C = play(name); bad = check(G, T, C); lines = np.zeros_like(C['lines'])
        if not os.environ.get('DRAFT'): lines = conticrope.lines(Z, G, T, C, FPS, ix['Chest'], pay(G, T)); bad += conticrope.check(Z, G, T, lines)
        else: lines = C['lines']
        np.savez_compressed(f'{OUT}/m_{name}.npz', G=G, T=T, fire=fire, lines=lines, fps=FPS, **M); [print('BAD', b) for b in bad]; fail += bad
    sys.exit(bool(fail))
