"""python3 points_csv.py <out dir> <csv dir> <concept>=<SM_name>...   writes DT_ShipPoints_NewHulls.csv and DT_Lights_NewHulls.csv from the points each ship carries.
Pack axes, cm: X bow, Y starboard, Z up. Arcs and ranges are build CL's own (src/11_war_fleet.js ARC and RANGE)."""
import sys, json, csv, math
O, D = sys.argv[1:3]; V = lambda p, k=100: '(X=%s,Y=%s,Z=%s)' % tuple(('%.*f' % (1 if k > 1 else 4, c * k + 0.0)).rstrip('0').rstrip('.').replace('-0', '0') if abs(c * k) < 1e-9 else ('%.*f' % (1 if k > 1 else 4, c * k)).rstrip('0').rstrip('.') for c in (-p[2], p[0], p[1]))
ARC = dict(heavy=0.5, twin=1.0, pd=2.4, torp=1.3, smsl=3.2); RNG = dict(heavy=11500, twin=4500, pd=1500, torp=9500, smsl=9500); BOLT = dict(heavy='shell', twin='beam', pd='pd', torp='torp', smsl='smsl', raider='tracer or pulse', fixed='')
BLUE, AMBER = (0.152926, 0.450786, 1.0), (1.0, 0.351533, 0.116971); RED, GREEN, WHITE = (1.0, 0.066626, 0.035601), (0.066626, 1.0, 0.246201), (1.0, 1.0, 1.0); C = lambda c: '(R=%.6f,G=%.6f,B=%.6f,A=1)' % c
P, L = [], []
for a in sys.argv[3:]:
    n, sm = a.split('='); pts = json.load(open(f'{O}/{n}_points.json')); raid = 'Orev' in n or 'Zevach' in n; k = 0
    def light(p, size, col, op):
        global L; L.append([f'{sm}_{sum(r[1] == sm for r in L):03d}', sm, V(p), round(size * 100, 1), C(col), op])
    for q in pts:
        w = q.get('weapon', ''); z = 'Zevach' in n
        if q['kind'] in ('Light', 'Strobe'): light(q['p'], q['size'], (RED if q['p'][0] < 0 else GREEN) if q['kind'] == 'Light' else WHITE if q['name'] != 'StrobeKeel' else (1.0, 0.046665, 0.027321), 1 if q['kind'] == 'Light' else 0); continue
        if q['kind'] == 'Engine': light([q['p'][0], q['p'][1], q['p'][2] + 0.1 * q['size']], q['size'] * (3.6 if 'Orev' in n else 4.2), (1.0, 0.246201, 0.035601) if 'Orev' in n else AMBER if raid else BLUE, 0.9 if 'Orev' in n else 0.75)
        note = {'Tool': 'cutting torch' if q['name'] == 'Torch' else 'where the three tines meet', 'Carry': 'centre of the stolen pod, at the 0.8 scale the game uses', 'Dock': {'Nose': 'keep 1.1 m further off a pad than the old shuttle: this nose is 1.1 m longer', 'Mooring': 'between the two rails; Shilo\'s clamp grips them when the ship sits where Benayahu sits today', 'Floor': 'feet of the landing legs, same height as the old skids'}.get(q['name'], 'shuttle origin when parked, nose toward the ship, tail along Direction')}.get(q['kind'], '')
        use = q.get('use', True)
        if not use: note = (note + '; ' if note else '') + ('spare bay, unused in build CL' if q['kind'] == 'Dock' else 'extra gun: leave it silent to keep build CL firepower')
        P.append([f'{sm}_{q["name"]}', sm, q['kind'], q.get('mount', ''), 'tracer' if z and w == 'twin' else BOLT.get(w, ''), V(q['p']), V(q['d'], 1), '' if w not in ARC or z else round(math.degrees(min(ARC[w], math.pi)), 1), 3200 if z and w == 'twin' else 1400 if w == 'raider' else RNG.get(w, ''), round(q['size'] * 100, 1), use, note])
for f, h, r in (('DT_ShipPoints_NewHulls', 'Name,Mesh,Kind,Mount,Bolt,Location,Direction,ArcHalfAngleDeg,RangeM,SizeCm,UseInGame,Notes', P), ('DT_Lights_NewHulls', 'Name,Mesh,Location,SizeCm,Color,Opacity', L)):
    with open(f'{D}/{f}.csv', 'w', newline='') as h_: c = csv.writer(h_); c.writerow(h.split(',')); c.writerows(r)
    print(f, len(r), 'rows')
