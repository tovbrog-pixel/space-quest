"""python3 syssheet.py <places.json> <dir with sheet_sys_*.png>   labelled sheet of Yerushalayim, the rings and the moon, with a plan of the system to scale -> system_sheet.png"""
import json, sys, math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import moonground as MG
P = json.load(open(sys.argv[1])); D = sys.argv[2]; U = MG.U; W, H = 3840, 3700; BG, INK, DIM, TEK, AMB = (17, 23, 31), (232, 236, 240), (150, 163, 176), (94, 158, 232), (235, 175, 80)
SUN = np.array([0.5515, 0.3810, 0.7420]); tp = U([0.1205, -0.45197, -0.88385]); AX = U(-tp + np.array([0, 0.6, -0.4])); side = U(np.cross(SUN, AX)); MOON = np.array([-478.8, 182.4, -296.4])
im = Image.new('RGB', (W, H), BG); g = ImageDraw.Draw(im, 'RGBA'); ft = lambda n, b=0: ImageFont.truetype(f'/usr/share/fonts/truetype/liberation/LiberationSans-{"Bold" if b else "Regular"}.ttf', n); used = []
def text(x, y, t, a='la', c=INK, f=None):
    kw = dict(font=f or ft(36), anchor=a, spacing=6, align='center' if a[0] == 'm' else 'right' if a[0] == 'r' else 'left'); used.append((g.multiline_textbbox((x, y), t, **kw), t)); g.multiline_text((x, y), t, fill=c, **kw)
def tag(p, t, q, a):   # a point, its label, and where the label stands
    g.line([tuple(p), tuple(q)], fill=TEK, width=3); g.ellipse([p[0] - 8, p[1] - 8, p[0] + 8, p[1] + 8], fill=TEK, outline=INK, width=2); text(q[0] + (12 if a[0] == 'l' else -12 if a[0] == 'r' else 0), q[1] + (8 if a == 'ma' else -8 if a == 'md' else 0), t, a)
def cam(n):   # the same frame as aim() in planet.py
    z = U(n); x = U(np.cross(AX, z)); return x, np.cross(z, x), z
NDEEP = 2700; NEW = os.environ.get('SYSNEW') == '1'   # the proposed planet and moon
text(90, 66, 'YERUSHALAYIM, THE RINGS AND THE MOON' + (', PROPOSED' if NEW else ''), f=ft(104, 1)); text(94, 190, ('Rendered in Blender from the proposed 8K maps in SourceAssets/Proposed. Positions' if NEW else 'Rendered in Blender from the 8K surface maps of the Unreal pack. Positions') + ' are at time 0 of the orbit clock, build CL.', c=DIM, f=ft(46))
h1 = lambda x, y, t: text(x, y, t.upper(), c=TEK, f=ft(38, 1))
_n = SUN * 0.8 + side * 0.6; a = Image.open(f'{D}/sheet_sys_planet.png'); X, Y = 220, 330; im.paste(a, (X, Y), a); x, y, z = cam(U(_n - AX * (_n @ AX)) * 0.906 + AX * 0.423); s = 3400 / 720; pr = lambda p: np.array([X + 1700 + (np.array(p) @ x) * s, Y + 750 - (np.array(p) @ y) * s])
h1(90, 300, 'The planet and her rings'); e1 = x; e2 = U(np.cross(AX, x)); e2 = e2 if e2 @ z > 0 else -e2; ring = lambda r, th: pr((e1 * math.cos(math.radians(th)) + e2 * math.sin(math.radians(th))) * r)
g.line([tuple(pr(AX * 122)), tuple(pr(AX * 152))], fill=AMB, width=5); tag(pr(AX * 152), 'Spin axis\none turn in 4.36 hours', pr(AX * 152) + [330, -10], 'lm')
tag(pr(U(AX + z * 0.12 - x * 0.12) * 120), 'North polar ice', pr(AX * 120) + [-520, -60], 'rm')
[tag(ring(r, th), t, (x_, 1830), 'ma') for r, th, t, x_ in ((215, 122, 'Inner edge\n215 km from the centre', 1080), (287.5, 105, 'Gap\n288 km', 1560), (316.25, 85, 'Gap\n316 km', 2050), (340, 65, 'Outer edge\n340 km', 2600))]
def dim(p, q, t): g.line([p, q], fill=DIM, width=3); [g.line([(v[0], v[1] - 16), (v[0], v[1] + 16)], fill=DIM, width=3) for v in (p, q)]; f = ft(38, 1); w_ = g.textlength(t, font=f); c = (p[0] + q[0]) / 2; g.rectangle([c - w_ / 2 - 14, p[1] - 24, c + w_ / 2 + 14, p[1] + 24], fill=BG); text(c, p[1], t, 'mm', f=f)
c0 = pr([0, 0, 0]); dim((c0[0] - 120 * s, 1990), (c0[0] + 120 * s, 1990), 'planet 240 km across'); dim((c0[0] - 340 * s, 2070), (c0[0] + 340 * s, 2070), 'rings 680 km across')
# the moon
a = Image.open(f'{D}/sheet_sys_moon.png'); X2, Y2 = 140, 2260; im.paste(a, (X2, Y2), a); h1(90, 2190, 'The moon'); mx, my, mz = cam(SUN * 0.75 + side * 0.66); ms = 1000 / 126; pm = lambda d: np.array([X2 + 500 + (d @ mx) * 60 * ms, Y2 + 500 - (d @ my) * 60 * ms]); vis = lambda d: d @ mz
print('mitzpe facing', vis(MG.B)); rift = [q for q in (MG.T1 * math.cos(t) + MG.T2 * math.sin(t) for t in np.linspace(0, 2 * math.pi, 361)) if vis(q) > 0.45]; ok = [q for q in rift if q @ MG.B < 0.9]
if vis(MG.B) > 0.1: tag(pm(MG.B), 'Mitzpe base', (1230, 2420), 'lm')
if ok: q = max(ok, key=lambda q: q @ mx); tag(pm(q), 'The Rift, up to %.1f km deep,\nwith side canyons' % (NDEEP / 1000) if NEW else 'The Rift\n1.4 km deep, all the way round', (1230, 3000), 'lm')
dim((X2 + 500 - 60 * ms, 3330), (X2 + 500 + 60 * ms, 3330), '120 km across')
# plan of the system
h1(2010, 2190, 'The system from above, to scale'); PX0, PY0, PS = 2880, 2860, 0.94; at = lambda p: np.array([PX0 + p[0] / 1000 * PS, PY0 + p[2] / 1000 * PS]); pc, mo = np.array(P['PC']), np.array(P['moon'])
for r, w_ in ((340, 2), (316.25, 1), (287.5, 1), (215, 2)):   # the ring as an ellipse, seen from above
    e = U(np.cross(AX, [0, 1.0, 0])); f = np.cross(AX, e); g.line([tuple(at(pc + (e * math.cos(t) + f * math.sin(t)) * r * 1000)) for t in np.linspace(0, 2 * math.pi, 181)], fill=(*DIM, 190), width=w_ + 1)
for p, r, c in ((pc, 120, (52, 92, 140)), (mo, 60, (120, 118, 112))): q = at(p); g.ellipse([q[0] - r * PS, q[1] - r * PS, q[0] + r * PS, q[1] + r * PS], fill=c)
sh, gi = np.zeros(3), np.array(P['tacC']); g.line([tuple(at(pc)), tuple(at(mo))], fill=(*AMB, 150), width=2); g.line([tuple(at(sh)), tuple(at(gi))], fill=(*AMB, 150), width=2)
L = [np.array(q) for q in P['gates']]; g.line([tuple(at(L[0])), tuple(at(L[-1]))], fill=(*TEK, 220), width=5)
km = lambda a, b: f'{np.linalg.norm(a - b) / 1000:.0f} km'
text(*(at(pc) + [0, -4]), 'Yerushalayim', 'mm', f=ft(34, 1)); text(*(at(mo) + [0, -66]), 'Moon', 'md', f=ft(34, 1)); text(at(mo)[0], at(mo)[1] + 66, f'{km(pc, mo)}\nfrom the planet', 'ma', DIM)
tag(at(sh), f'Shilo Station\n{km(pc, sh)} from the planet centre,\n{(np.linalg.norm(pc) - 120000) / 1000:.0f} km above the ground', (2700, 3130), 'ma'); tag(at(gi), f'Tactical range\n{km(gi, sh)} from Shilo', (3400, 3180), 'ma'); tag(at(L[-1]), 'Lane one,\nnine gates', (3290, 2800), 'lm')
g.line([(2010, 3330), (2010 + 200 * PS, 3330)], fill=INK, width=4); text(2010 + 100 * PS, 3342, '200 km', 'ma')
text(94, 3450, 'Orbits', c=DIM, f=ft(36, 1)); text(520, 3450, 'Shilo circles the planet in 90 minutes, the moon in 8 hours'); text(94, 3510, 'Surface maps', c=DIM, f=ft(36, 1)); text(520, 3510, 'SourceAssets/Planet and SourceAssets/Moon in the Unreal pack: colour, height, ice, land, city lights, clouds, rings'); text(94, 3570, 'Blender scene', c=DIM, f=ft(36, 1)); text(520, 3570, 'yerushalayim.blend, 1 unit = 1 km, planet at the origin, maps packed inside')
for i, (a, t) in enumerate(used):
    for b, u in used[i + 1:]:
        if a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]: print('OVERLAP', repr(t), '|', repr(u))
    if a[0] < 0 or a[2] > W or a[1] < 0 or a[3] > H: print('OFF PAGE', repr(t))
im.save(f'{D}/system_sheet.png'); im.resize((1920, 1850), 3).save(f'{D}/system_small.jpg'); print('system sheet')
