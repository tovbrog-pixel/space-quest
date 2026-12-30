"""python3 rangemap.py <places.json> <out.png>   labelled plan of the two ranges, from the game's own positions"""
import json, sys, math
import numpy as np
from PIL import Image, ImageDraw, ImageFont
P = json.load(open(sys.argv[1])); C, F, R = [np.array(P[k]) for k in ('tacC', 'rngF', 'rngRT')]; con = {c[0]: np.array(c[2]) for c in P['contacts']}
W, H = 3840, 3060; BG, INK, DIM, TEK, GRN, AMB, RED = (17, 23, 31), (232, 236, 240), (150, 163, 176), (94, 158, 232), (110, 200, 140), (235, 175, 80), (232, 105, 90)
im = Image.new('RGB', (W, H), BG); g = ImageDraw.Draw(im, 'RGBA'); ft = lambda n, b=0: ImageFont.truetype(f'/usr/share/fonts/truetype/liberation/LiberationSans-{"Bold" if b else "Regular"}.ttf', n)
S = 38.5; OX, OY = 2440, 1130; at = lambda f, r: (OX + f * S, OY + r * S)   # km past the tactical centre along F, km to its right
def loc(n): d = (con[n] - C) / 1000; return float(d @ F), float(d @ R)
used = []
def text(x, y, t, f, c, a='la'):
    b = g.multiline_textbbox((x, y), t, font=f, anchor=a, spacing=6, align='center' if a[0] == 'm' else 'left'); used.append((b, t)); g.multiline_text((x, y), t, font=f, fill=c, anchor=a, spacing=6, align='center' if a[0] == 'm' else 'left')
def tag(p, t, dx, dy, c=INK, a='la'):
    x, y = at(*p); g.line([(x, y), (x + dx, y + dy)], fill=(*c, 160), width=3)
    if a == 'ma': n = 44 * (t.count('\n') + 1); text(x + dx, y + dy - n - 8 if dy < 0 else y + dy + 6, t, ft(34), c, a); return
    text(x + dx + (10 if a[0] == 'l' else -10 if a[0] == 'r' else 0), y + dy - 20, t, ft(34), c, a)
g.text((90, 66), 'THE RANGES', font=ft(104, 1), fill=INK); g.text((94, 190), 'EW test range and tactical range, seen from above. Drawn from the positions in build CL; distances to scale.', font=ft(46), fill=DIM)
for k in range(-60, 40, 10):   # grid
    x = at(k, 0)[0]
    if 90 <= x <= W - 90: g.line([(x, 330), (x, 1930)], fill=(255, 255, 255, 22), width=2); g.text((x, 1948), f'{360 + k} km', font=ft(32), fill=DIM, anchor='ma')
for k in range(-20, 25, 10): y = at(0, k)[1]; g.line([(90, y), (W - 90, y)], fill=(255, 255, 255, 22), width=2)
g.text((90, 2000), 'Distance from Shilo along the range axis F. One square is 10 km.', font=ft(34), fill=DIM); y0 = at(0, 0)[1]; g.line([(90, y0), (W - 90, y0)], fill=(*TEK, 110), width=3)
g.line([(330, y0), (150, y0)], fill=TEK, width=8); g.polygon([(100, y0), (152, y0 - 26), (152, y0 + 26)], fill=TEK); text(100, y0 - 80, 'TO SHILO', ft(36, 1), TEK)
def ring(p, km, c, dash=0):
    x, y = at(*p); r = km * S
    if not dash: g.ellipse([x - r, y - r, x + r, y + r], outline=(*c, 200), width=3); return
    for a in range(0, 360, 6): g.arc([x - r, y - r, x + r, y + r], a, a + 3, fill=(*c, 170), width=3)
rb = loc('Gilgal'); ST = loc('Range Setter')
x, y = at(26, 0); t6a, t6b = at(10, -12), at(10, 12)
for n in range(1, 5): p = loc(f'Range battery {n}'); ring(p, 0.22, GRN); q = at(*p); g.rectangle([q[0] - 9, q[1] - 9, q[0] + 9, q[1] + 9], fill=GRN)
for n in range(1, 9): q = at(*loc(f'Gilgal battery {n}')); g.rectangle([q[0] - 10, q[1] - 10, q[0] + 10, q[1] + 10], fill=GRN)
for n in range(1, 5): q = at(*loc(f'Range mast {n}')); g.polygon([(q[0], q[1] - 15), (q[0] - 13, q[1] + 11), (q[0] + 13, q[1] + 11)], fill=TEK)
def dot(p, r, c): x, y = at(*p); g.ellipse([x - r, y - r, x + r, y + r], fill=c, outline=INK, width=3)
dot(ST, 20, TEK); dot(rb, 24, TEK); dot((0, 0), 14, AMB)
for n in ('Pulsed buoy', 'Doppler buoy', 'IR buoy'): x, y = at(*loc(n)); g.ellipse([x - 13, y - 13, x + 13, y + 13], outline=AMB, width=5)
# exercises, measured from the tactical centre with the nose down F
for a, r, t, dy in ((8, 1.5, 'T1 raider\n8 km', 330), (15, 2, 'T2 pair\n15 km', 330), (18, 1.5, 'T3 site\n18 km', 330)): 
    x, y1 = at(a, -r); _, y2 = at(a, r); g.line([(x, y1), (x, y2)], fill=RED, width=9)
tag((8, 1.5), 'T1 raider\n8 km out', -10, 150, RED, 'ma'); tag((15, 2), 'T2 patrol pair\n15 km out', -30, 230, RED, 'ma'); tag((18, 1.5), 'T3 radar mast\nand launcher\n18 km out', 40, 100, RED)
for k in range(0, 24): y = at(0, -12 + k)[1]; g.line([(t6a[0], y), (t6a[0], y + S * 0.55)], fill=AMB, width=6)
g.polygon([(t6b[0], t6b[1] + 14), (t6b[0] - 15, t6b[1] - 14), (t6b[0] + 15, t6b[1] - 14)], fill=AMB); tag((10, -11), 'T6 range tug, 24 km\ncrossing, left to right', 60, -40, AMB)
tag((0, 0), 'Tactical centre\nwhere T1 to T6 begin\nfrom the menu', 0, -150, AMB, 'ma')
tag(rb, 'GILGAL, 340 km\nRange Control, pad one', 0, -200, TEK, 'ma'); tag(ST, 'RANGE SETTER, 320 km\nEW test range station', 0, -190, TEK, 'ma')
tag(loc('Range battery 3'), 'Range batteries 1 to 4\n2.5 km from the setter', -200, 160, GRN, 'ra'); tag(loc('Gilgal battery 2'), 'Gilgal batteries 1 to 4\n3 km round Gilgal', 60, 110, GRN)
for n, dx, dy in ((5, 40, -90), (6, 40, 60), (7, 40, -90), (8, 40, 60)): tag(loc(f'Gilgal battery {n}'), f'Battery {n}', dx, dy, GRN)
for n, dx, dy in ((1, 50, 40), (2, 50, -90), (3, 60, 40), (4, 60, -90)): tag(loc(f'Range mast {n}'), f'Mast {n}', dx, dy, TEK)
tag(loc('Pulsed buoy'), 'Pulsed radar buoy', -60, -110, AMB, 'ra'); tag(loc('Doppler buoy'), 'Doppler radar buoy', -60, 110, AMB, 'ra'); tag(loc('IR buoy'), 'IR and optical buoy', -60, 80, AMB, 'ra')
# key and tables
def table(x, y, title, rows, col):
    g.text((x, y), title.upper(), font=ft(38, 1), fill=TEK); y += 64
    for a, b in rows: g.text((x, y), a, font=ft(36, 1), fill=DIM); g.multiline_text((x + col, y), b, font=ft(36), fill=INK, spacing=8); y += 50 * (b.count('\n') + 1) + 12
    return y
p3 = lambda v: ', '.join(f'{x:,.0f}' for x in v)
e1 = table(90, 2130, 'Tactical exercises', [('T1 Duel', 'one raider inbound from 8 km'), ('T2 Pair', 'pulsed and Doppler raiders on patrol, 15 km ahead'), ('T3 Site', 'radar mast and launcher 18 km ahead, two raiders on cover'), ('T4 Waves', 'drones and raiders 9 to 12 km out, one more craft each wave'), ('T5 Aggressor', 'a range Gidon from 6 km, simulated rounds, ten hits win'), ('T6 Escort', 'guard the range tug on its 24 km crossing')], 290)
e2 = table(1640, 2130, 'EW test range cases', [('R1', 'buoy lanes, pulsed and Doppler'), ('R2', 'IR and optical gate'), ('R3', 'burn-through ladder from 10 km'), ('R4', 'fused pair at 30, 90, 180 degrees'), ('R5', 'fleet link jammed from 12 km'), ('R6', 'seeker jam, inert missiles from 9 km'), ('R7', 'raider probe, live')], 110)
table(2660, 2130, 'Positions, metres from Shilo (X, Y, Z)', [('Setter', p3(P['rngC'])), ('Gilgal', p3(P['rbC'])), ('Tactical centre', p3(P['tacC'])), ('Axis F', ', '.join(f'{v:.3f}' for v in P['rngF'])), ('Range area', '45 km round Gilgal: an exercise called inside\nit starts where the player is'), ('Masts', '200 m above the range plane')], 300)
y = 2830; g.text((90, y), 'MARKS', font=ft(38, 1), fill=TEK); x = 90; y += 78
for sh, c, t in (('dot', TEK, 'station'), ('sq', GRN, 'defence battery, fires on intruders only'), ('tri', TEK, 'instrument mast, scores shots and hits'), ('ring', AMB, 'sensor buoy'), ('bar', RED, 'where raiders begin, with their random spread')):
    if sh == 'dot': g.ellipse([x, y - 16, x + 32, y + 16], fill=c, outline=INK, width=3)
    if sh == 'sq': g.rectangle([x + 4, y - 11, x + 26, y + 11], fill=c)
    if sh == 'tri': g.polygon([(x + 16, y - 16), (x + 2, y + 12), (x + 30, y + 12)], fill=c)
    if sh == 'ring': g.ellipse([x + 2, y - 14, x + 30, y + 14], outline=c, width=5)
    if sh == 'bar': g.line([(x + 16, y - 22), (x + 16, y + 22)], fill=c, width=9)
    g.text((x + 50, y), t, font=ft(34), fill=INK, anchor='lm'); x += 50 + g.textlength(t, font=ft(34)) + 70
for i, (a, s) in enumerate(used):
    for b, t in used[i + 1:]:
        if a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]: print('OVERLAP', s, '|', t)
    if a[0] < 40 or a[2] > W - 40: print('OFF PAGE', s)
im.save(sys.argv[2])
