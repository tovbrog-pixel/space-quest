"""python3 mksheets.py <out dir>   lays out sheets.json entries for the ships in fleet.json (labels only) from each model's measured size (sizes.py). GRID=1 on sheet.py draws game coordinates over each view, to place labels by."""
import json, sys, os
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.abspath(sys.argv[1]); FL = json.load(open(f'{HERE}/fleet.json')); SH = json.load(open(f'{HERE}/sheets.json')); Z = json.load(open(f'{OUT}/sizes.json'))
fmt = lambda v: f'{v:,.0f} m' if v >= 60 else f'{v:.1f} m'
SIDE, TOP, BOW = ([-1, 0, 0], [0, 1, 0]), ([0, -1, 0], [-1, 0, 0]), ([0, 0, 1], [0, 1, 0])
for n, F in FL.items():
    if n not in Z: print('no size for', n); continue
    lo, hi = Z[n]; (x0, y0, z0), (x1, y1, z1) = lo, hi; L, H, W = z1 - z0, y1 - y0, x1 - x0; c = [(a + b) / 2 for a, b in zip(lo, hi)]; lab = F.get('labels', {}); nm = F.get('names', {}); V = []
    def view(id_, name, ax, w, h, mw, mh, x, y, span=None):
        s = min(mw / (w * 1.05), mh / (h * 1.05)); px, py = round(w * 1.05 * s), round(h * 1.05 * s); v = dict(id=id_, name=nm.get(id_, name), dir=ax[0], up=ax[1], at=c, w=w * 1.05, h=py / s, px=px, xy=[x, y], font=34, ty=-190, yu=y - 20, yd=y + py + 20, labels=lab.get(id_, []), dims=[])
        if span: v['span'] = [x, x + span]
        V.append(v); return v, x + px, y + py
    kind = F.get('kind') or ('long' if L / H >= 2.2 else 'chunky')
    if kind == 'long':
        v, r, b = view('side', 'Starboard side, bow to the right', SIDE, L, H, 3400, 1150, 90, 560); v['dims'] = [[[c[0], c[1], z1], [c[0], c[1], z0], f'{fmt(L)} long', b - 560 + 190], [[c[0], y0, z0], [c[0], y1, z0], f'{fmt(H)}\nhigh', r - 90 + 30]]; v['bow'] = [[3440, 330], 'BOW']
        v, r, b1 = view('top', 'From above, bow to the right', TOP, L, W, 2050, 860, 90, b + 600); v['dims'] = [[[x0, c[1], z0], [x1, c[1], z0], f'{fmt(W)}\nwide', r - 90 + 20]]; _, _, b2 = view('bow', 'From ahead', BOW, W, H, 1150, 860, 2530, b + 600, 1200); sx, sy = 90, max(b1, b2) + 290
    elif kind == 'chunky':
        v, r, b = view('side', 'Side, bow to the right', SIDE, L, H, 1560, 1250, 90, 560, 1700); v['dims'] = [[[c[0], c[1], z1], [c[0], c[1], z0], f'{fmt(L)} long', b - 560 + 190], [[c[0], y0, z0], [c[0], y1, z0], f'{fmt(H)}\nhigh', r - 90 + 30]]; v['bow'] = [[1500, 330], F.get('fwd', 'BOW')]
        v, r, b1 = view('top', 'From above, bow to the right', TOP, L, W, 1560, 1250, 2000, 560, 1750); v['dims'] = [[[x0, c[1], z0], [x1, c[1], z0], f'{fmt(W)}\nwide', r - 2000 + 20]]; y = max(b, b1) + 600; view('bow', 'From ahead', BOW, W, H, 1650, 1250, 90, y, 1750); sx, sy = 2000, y - 100
    elif kind == 'tall':
        v, r, b = view('side', 'Side', SIDE, L, H, 1500, 2000, 500, 560); v['span'] = [90, 1800]; v['dims'] = [[[c[0], y0, z0], [c[0], y1, z0], f'{fmt(H)}\nhigh', r - 500 + 200]]; v, r, b1 = view('top', 'From above', TOP, L, W, 1000, 1000, 2150, 560, 1500); v['dims'] = [[[x0, c[1], z0], [x1, c[1], z0], f'{fmt(W)}\nwide', r - 2150 + 20]]; sx, sy = 2150, b1 + 260
    else:   # a base seen in plan
        v, r, b = view('top', 'From above, -Z (north) at the top', ([0, -1, 0], [0, 0, -1]), W, L, 2500, 2300, 90, 560); v['dims'] = [[[x0, c[1], c[2]], [x1, c[1], c[2]], f'{fmt(W)} across', b - 560 + 200]]; view('side', 'From the south (+Z)', ([0, 0, -1], [0, 1, 0]), W, H, 3500, 700, 90, b + 640); sx, sy = 2750, 560
    end = max([v['yd'] + 230 for v in V] + [sy + 64 + sum(50 * (r[1].count('\n') + 1) + 12 for r in F['spec'])]); SH[n] = dict(root=F.get('root', n.capitalize()), page=[3840, round(end + 90)], title=F['title'], sub=F['sub'] + ' Build CL geometry at true scale; 1 unit in the model file = 1 metre.', views=V, spec=dict(xy=[sx, sy], col=F.get('col', 330), title='Key data', rows=F['spec']))
json.dump(SH, open(f'{HERE}/sheets.json', 'w'), indent=1)
