"""python3 vrtable.py <out dir of vrparts.py> <csv>   DT_VR_Sections.csv: every section, its four versions and the distances they change at
Near until 350 m from the section's edge, LOD1 until 2,600 m, LOD2 until 11 km. ScreenSize is radius over distance, for a 90 degree view."""
import sys, os, re, csv, glob, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, 'concepts')]; import gidon_paint as GP, vrparts as VP
OUT, CSV = sys.argv[1:3]; EDGE = (0, 350, 2600, 11000); rows = []
for f in sorted(glob.glob(f'{OUT}/SM_*_VR_*.glb')):
    n = os.path.basename(f)[:-4]
    if 'LOD' in n or n == 'SM_VR_Materials': continue
    ship, part = n[3:].split('_VR_'); P = None; u = {'Yoav': .7, 'Benayahu': .4, 'Zevach': .4, 'Orev': .13, 'OrevClaw': .13, 'Gidon': .13, 'GidonWing': .13, 'GidonNavy': .13, 'Shuttle_Delta': .25, 'YardTug': .25, 'Zevulun': .35, 'Freighter_B': .35, 'Freighter_C': .35}.get(ship, VP.UNIT.get(ship, 1.0))
    for lod in range(4):
        g = f[:-4] + (f'_LOD{lod}' if lod else '') + '.glb'
        if not os.path.exists(g): continue
        j, B = GP.read(g); pr = j['meshes'][0]['primitives']
        if P is None: P = np.concatenate([GP.acc(j, B, p['attributes']['POSITION']) for p in pr]); c = (P.min(0) + P.max(0)) / 2; R = float(np.linalg.norm(P - c, axis=1).max())
        rows.append(dict(Name=n + '_LOD%d' % lod, Mesh=n, Actor={'Shilo': 'Shilo_Station', 'Shilo_Drum': 'Shilo_drum', 'Yehoshua': 'Yehoshua', 'Mitzpe': 'Mitzpe_Base'}.get(ship, ship), Lod=lod, SourceFile=os.path.basename(g), Triangles=sum(j['accessors'][p['indices']]['count'] for p in pr) // 3, Slots=len(pr), SwitchAtM=round(R + EDGE[lod] * u) if lod else 0, ScreenSize=round(R / (R + EDGE[lod] * u), 4) if lod else 1.0, RadiusM=round(R, 1), CentreM='(X=%.1f,Y=%.1f,Z=%.1f)' % (c[0], c[2], c[1]), Loaded=part not in ('Decks', 'Turret')))
with open(CSV, 'w', newline='') as h: w = csv.DictWriter(h, rows[0].keys(), lineterminator='\n'); w.writeheader(); w.writerows(rows)
PARTS = os.path.join(os.path.dirname(os.path.abspath(CSV)), 'DT_VRParts.csv')   # what shofar_flight.py places: the main hull first, because the target camera frames it
near = [r for r in rows if r['Lod'] == 0 and r['Loaded']]; key = lambda r: (r['Mesh'].split('_VR_')[0], r['Mesh'].endswith('_Bay'), sum(float(x) ** 2 for x in re.findall(r'=([-\d.]+)', r['CentreM'])))
with open(PARTS, 'w', newline='') as h: w = csv.writer(h, lineterminator='\n'); w.writerow(('Replaces', 'Mesh', 'Location')); w.writerows((r['Mesh'].split('_VR_')[0], r['Mesh'], '(X=0,Y=0,Z=0)') for r in sorted(near, key=key))
def cost(eye, actors, fwd=None):
    """triangles and draws of all sections from one spot, all round (nothing taken off for what is out of view)"""
    T = S = near = 0
    for m in {r['Mesh'] for r in rows if r['Actor'] in actors and r['Loaded']}:
        q = [r for r in rows if r['Mesh'] == m]; c = np.array([float(x) for x in re.findall(r'=([-\d.]+)', q[0]['CentreM'])]); d = max(1e-3, np.linalg.norm(np.array(eye) - c)); v = q[0]['RadiusM'] / d; r = [x for x in q if x['Lod'] == 0 or v < x['ScreenSize']][-1]; T += r['Triangles']; S += r['Slots']; near += r['Lod'] == 0
    return T, S, near
if __name__ == '__main__':
    for lab, eye, a in (('Shilo pad 3', (2, 1360, -185), 'S'), ('120 m off Shilo bay', (-250, 1360, -142), 'S'), ('1 km off Shilo bay', (-1130, 1360, -142), 'S'), ('beside the drum, 500 m', (-840, 0, 0), 'S'), ('5 km off Shilo', (-5000, 1360, -142), 'S'), ('20 km off Shilo', (-20000, 1360, 0), 'S'), ('Yehoshua pad', (216, 0, -18), 'Y'), ('Yehoshua, 1 km ahead', (1900, 0, 0), 'Y'), ('5 km off Yehoshua', (5000, 0, 0), 'Y')):
        t, s, near = cost(eye, ('Shilo_Station', 'Shilo_drum') if a == 'S' else ('Yehoshua',)); print('%-26s %9d triangles %4d draws, %d sections in near detail' % (lab, t, s, near))
