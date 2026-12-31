"""The paints of the smooth fleet, shared by every hull: one panel picture (aligned seams, few hatches; staggered plates read as masonry) used white, blue and dark, and a 16-swatch card for the far versions.
library(J, B) adds them to SM_VR_Materials.glb (vrlib.py). TILE metres of hull per picture."""
import io, numpy as np; from PIL import Image; from scipy.ndimage import gaussian_filter as G
TILE = 110.0; N = 2048
CARD = dict(white=(.50, .53, .58), dark=(.035, .041, .052), blue=(.028, .125, .418), grey=(.2, .21, .23), litw=(1, .74, .42), plasma=(.35, .68, 1), red=(1, .06, .03), green=(.05, 1, .3), glass=(.02, .03, .05), warm=(1, .82, .58), band=(1, .76, .46), tan=(.42, .27, .13), cell=(.015, .03, .085), raid=(.068, .062, .064), rust=(.15, .032, .018), ember=(1, .36, .08)); GLOW = dict(ember=1, band=.075, litw=.35, plasma=1, red=1, green=1, warm=.3)
def swatch(k, C=CARD): i = list(C).index(k); return ((i % 4 + .5) / 4, (i // 4 + .5) / 4)
def panel():
    y, x = np.mgrid[0:N, 0:N].astype('f4') / N * TILE; px = TILE / N; H = np.zeros((N, N), 'f4'); tone = np.ones((N, N), 'f4'); line = np.zeros((N, N), 'f4'); rg = np.random.default_rng(7)
    X, Y = (0, 62, TILE), (0, 30, 74, TILE)   # aligned joints that run right round and right along the hull
    for v, L in ((x, X), (y, Y)):
        for a in L: d = np.minimum(np.abs(v - a), TILE - np.abs(v - a)); line = np.maximum(line, np.clip(1.5 - d / .16, 0, 1))
    for i in range(2):
        for k in range(3): tone[(x >= X[i]) & (x < X[i + 1]) & (y >= Y[k]) & (y < Y[k + 1])] = 1 - .018 * rg.random()
    fine = np.zeros_like(line)
    for a in (15.5, 31, 46.5, 78, 94): d = np.abs(x - a); fine = np.maximum(fine, np.clip(1.4 - d / .06, 0, 1) * (np.abs(((y - 4) % 30) - 13) < 9))   # short weld lines
    def rr(cx, cy, w, h, r): q = np.hypot(np.maximum(np.abs(x - cx) - w / 2 + r, 0), np.maximum(np.abs(y - cy) - h / 2 + r, 0)) - r; return q
    for cx, cy, w, h in ((9, 40, 3.2, 2.0), (52, 84, 2.0, 2.0), (71, 12, 5.5, 1.4), (99, 58, 2.4, 3.6), (36, 101, 1.4, 1.4), (84, 90, 1.4, 1.4)): d = rr(cx, cy, w, h, .4); fine = np.maximum(fine, np.clip(1.5 - np.abs(d) / .07, 0, 1)); tone[d < 0] *= .95
    n = sum(G(rg.standard_normal((N, N)).astype('f4'), s, mode='wrap') * s for s in (3, 14, 50)); n /= n.std(); streak = G(rg.standard_normal((N, N)).astype('f4'), (1.2, 60), mode='wrap'); streak /= streak.std()
    bc = np.clip(tone * (1 + .006 * n + .005 * streak) * (1 - .62 * line) * (1 - .3 * fine), 0, 1); H = -G(line * .10 + fine * .03, .8, mode='wrap'); gx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) / (2 * px); gy = (np.roll(H, -1, 0) - np.roll(H, 1, 0)) / (2 * px); nz = 1 / np.sqrt(1 + gx * gx + gy * gy); nm = np.dstack([-gx * nz, gy * nz, nz]) * .5 + .5
    rough = np.clip(.36 + .02 * n + .015 * streak + .25 * line, .2, .9); s = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - .055)
    png = lambda a: (lambda b: (Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('u1')).save(b, 'PNG'), b.getvalue())[1])(io.BytesIO()); return dict(T_Fleet_Panel_BC=png(np.dstack([s(bc)] * 3)), T_Fleet_Panel_N=png(nm), T_Fleet_Panel_ORM=png(np.dstack([np.ones_like(rough), rough, np.full_like(rough, 1)])))
def ribs():   # radiator vanes, 9 m a picture
    n = 512; y, x = np.mgrid[0:n, 0:n].astype('f4') / n; w = .5 + .5 * np.cos(x * 2 * np.pi * 6); edge = np.clip((np.abs(y - .5) - .485) / .008, 0, 1); H = np.clip(w * 1.6 - .3, 0, 1) * (1 - edge) * .25; px = 9 / n; gx = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) / (2 * px); gy = (np.roll(H, -1, 0) - np.roll(H, 1, 0)) / (2 * px); nz = 1 / np.sqrt(1 + gx * gx + gy * gy); s = lambda c: 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - .055
    png = lambda a: (lambda b: (Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('u1')).save(b, 'PNG'), b.getvalue())[1])(io.BytesIO()); v = .25 + .75 * w * (1 - edge * .6); return dict(T_Fleet_Rad_BC=png(np.dstack([s(v)] * 3)), T_Fleet_Rad_N=png(np.dstack([-gx * nz, gy * nz, nz]) * .5 + .5))
def win():   # rows of cabin windows on a dark band: 48 x 24 m, six decks. Two triangles carry fifty windows
    w, h = 1024, 512; from PIL import ImageDraw, ImageFilter; a = Image.new('RGB', (w, h), (58, 63, 71)); e = Image.new('RGB', (w, h)); A, E = ImageDraw.Draw(a), ImageDraw.Draw(e); rg = np.random.default_rng(9)
    for r in range(6):
        y = int((r + .5) * h / 6); A.line((0, int(r * h / 6), w, int(r * h / 6)), (38, 42, 49), 3); on = rg.random(24) < (.75, .45, .62, .7, .35, .6)[r]
        for i in range(24):
            if i % 8 == 7: continue
            x = i * w / 24 + 6; q = (x, y - 13, x + 30, y + 13); A.rounded_rectangle(q, 5, (9, 11, 15)); c = (255, 200, 128) if rg.random() < .7 else (196, 218, 255); k = .55 + .45 * rg.random(); on[i] and E.rounded_rectangle(q, 5, tuple(int(v * k) for v in c))
    e = Image.blend(e, e.filter(ImageFilter.GaussianBlur(5)), .25); p = lambda i: (lambda b: (i.save(b, 'PNG'), b.getvalue())[1])(io.BytesIO()); return dict(T_Fleet_Win_BC=p(a), T_Fleet_Win_Emissive=p(e))
def card(CARD=CARD, GLOW=GLOW, stem='T_Fleet_Far'):
    a = np.zeros((64, 64, 3), 'f4'); e = a.copy(); o = np.zeros_like(a); o[..., 0] = 1; o[..., 1] = .42
    for i, (k, c) in enumerate(CARD.items()): q = slice(i // 4 * 16, i // 4 * 16 + 16), slice(i % 4 * 16, i % 4 * 16 + 16); a[q] = np.array(c) * (.05 if k in GLOW else 1); e[q] = np.array(c) * GLOW.get(k, 0)
    s = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - .055); png = lambda a: (lambda b: (Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('u1')).save(b, 'PNG'), b.getvalue())[1])(io.BytesIO()); return {stem + '_BC': png(s(a)), stem + '_Emissive': png(s(e)), stem + '_ORM': png(o)}
# the freighters: warm white over a brick bottom, as merchant ships wear it, and pods in the quiet colors of three shipping lines
CIV = dict(Civ_hull=(.60, .575, .52), Civ_boot=(.23, .052, .026), Civ_dark=(.055, .055, .058), Civ_teal=(.030, .150, .160), Civ_sand=(.40, .31, .18), Civ_blue=(.085, .13, .20), Civ_tank=(.50, .505, .50), Civ_yellow=(.55, .33, .035))
CARD2 = {**{k: v for k, v in CIV.items()}, 'litw': CARD['litw'], 'plasma': (1, .52, .18), 'red': CARD['red'], 'green': CARD['green'], 'warm': CARD['warm'], 'name': (.35, .34, .32)}
FAR2 = {**{k: k for k in CIV}, 'nozzle': 'Civ_dark', 'Fleet_dark': 'Civ_dark', 'litW1': 'litw', 'litC': 'litw', 'Civ_plasma': 'plasma', 'lampR': 'red', 'emi_0p29_16_1': 'green', 'lampW': 'warm', 'Civ_names': 'name', 'emi_16_0p57_0p41': 'red'}
SHIPS = ('ZEVULUN 71', 'ZEVULUN 72', 'ZEVULUN 73')
def names():   # one picture, a line for each ship
    from PIL import ImageDraw, ImageFont; im = Image.new('RGB', (1024, 512), (16, 18, 21)); d = ImageDraw.Draw(im)
    for i, n in enumerate(SHIPS): d.text((512, 64 + 128 * i), n, fill=(232, 226, 210), font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 104), anchor='mm')
    b = io.BytesIO(); im.save(b, 'PNG'); return dict(T_Civ_Names_BC=b.getvalue())
def mats(tex):   # tex(name) -> texture number
    P = lambda n, c, metal, r: dict(name=n, doubleSided=False, normalTexture=dict(index=tex('T_Fleet_Panel_N'), scale=1.0), pbrMetallicRoughness=dict(baseColorFactor=[*c, 1], baseColorTexture=dict(index=tex('T_Fleet_Panel_BC')), metallicRoughnessTexture=dict(index=tex('T_Fleet_Panel_ORM')), metallicFactor=metal, roughnessFactor=r))
    return [P('Fleet_hull', (.60, .632, .688), .0, 1.0), P('Fleet_blue', CARD['blue'], .0, 1.0), P('Fleet_dark', (.05, .058, .074), .5, 1.1 / 1.1),
            dict(name='Fleet_rad', doubleSided=False, normalTexture=dict(index=tex('T_Fleet_Rad_N'), scale=1.0), pbrMetallicRoughness=dict(baseColorFactor=[.12, .13, .15, 1], baseColorTexture=dict(index=tex('T_Fleet_Rad_BC')), metallicFactor=.7, roughnessFactor=.45)),
            P('Fleet_tan', CARD['tan'], .0, 1.0), *[P(k, v, .0, 1.0) for k, v in CIV.items()], dict(name='Civ_names', pbrMetallicRoughness=dict(baseColorTexture=dict(index=tex('T_Civ_Names_BC')), metallicFactor=0, roughnessFactor=.5)), dict(name='Civ_plasma', emissiveFactor=[1, .52, .18], pbrMetallicRoughness=dict(baseColorFactor=[.02, .02, .02, 1], metallicFactor=0, roughnessFactor=.5), extensions=dict(KHR_materials_emissive_strength=dict(emissiveStrength=7.0))), P('Raid_hull', (.082, .075, .077), .25, 1.0), P('Raid_rust', (.18, .037, .021), .1, 1.0), dict(name='Raid_plasma', emissiveFactor=[1, .36, .08], pbrMetallicRoughness=dict(baseColorFactor=[.02, .02, .02, 1], metallicFactor=0, roughnessFactor=.5), extensions=dict(KHR_materials_emissive_strength=dict(emissiveStrength=9.0))), dict(name='Raid_torch', emissiveFactor=[.5, .17, 1], pbrMetallicRoughness=dict(baseColorFactor=[.02, .02, .02, 1], metallicFactor=0, roughnessFactor=.5), extensions=dict(KHR_materials_emissive_strength=dict(emissiveStrength=6.0))), dict(name='Fleet_cell', doubleSided=False, normalTexture=dict(index=tex('T_Fleet_Rad_N'), scale=1.0), pbrMetallicRoughness=dict(baseColorFactor=[.03, .07, .22, 1], baseColorTexture=dict(index=tex('T_Fleet_Rad_BC')), metallicFactor=.6, roughnessFactor=.22)),
            dict(name='Fleet_win', doubleSided=False, pbrMetallicRoughness=dict(baseColorFactor=[1, 1, 1, 1], baseColorTexture=dict(index=tex('T_Fleet_Win_BC')), metallicFactor=.2, roughnessFactor=.35), emissiveTexture=dict(index=tex('T_Fleet_Win_Emissive')), emissiveFactor=[1, 1, 1], extensions=dict(KHR_materials_emissive_strength=dict(emissiveStrength=3.5))),
            dict(name='M_Fleet_Far', pbrMetallicRoughness=dict(baseColorTexture=dict(index=tex('T_Fleet_Far_BC')), metallicRoughnessTexture=dict(index=tex('T_Fleet_Far_ORM'))), emissiveTexture=dict(index=tex('T_Fleet_Far_Emissive')), emissiveFactor=[1, 1, 1], extensions=dict(KHR_materials_emissive_strength=dict(emissiveStrength=9.0))),
            dict(name='M_Civ_Far', pbrMetallicRoughness=dict(baseColorTexture=dict(index=tex('T_Civ_Far_BC')), metallicRoughnessTexture=dict(index=tex('T_Civ_Far_ORM'))), emissiveTexture=dict(index=tex('T_Civ_Far_Emissive')), emissiveFactor=[1, 1, 1], extensions=dict(KHR_materials_emissive_strength=dict(emissiveStrength=9.0))),
            dict(name='Fleet_plasma', emissiveFactor=[.35, .68, 1], pbrMetallicRoughness=dict(baseColorFactor=[.02, .02, .02, 1], metallicFactor=0, roughnessFactor=.5), extensions=dict(KHR_materials_emissive_strength=dict(emissiveStrength=9.0)))]
PICTURES = lambda: {**panel(), **ribs(), **win(), **card(), **card(CARD2, GLOW, 'T_Civ_Far'), **names()}; NAMES = ('Fleet_hull', 'Fleet_blue', 'Fleet_dark', 'Fleet_rad', 'Fleet_tan', 'Fleet_cell', 'Fleet_win', 'M_Fleet_Far', 'Fleet_plasma', 'Raid_hull', 'Raid_rust', 'Raid_plasma', 'Raid_torch')
FAR = {'Raid_hull': 'raid', 'Raid_rust': 'rust', 'Raid_plasma': 'ember', 'Fleet_hull': 'white', 'Fleet_dark': 'dark', 'Fleet_rad': 'dark', 'Fleet_blue': 'blue', 'Fleet_tan': 'tan', 'Fleet_cell': 'cell', 'Fleet_win': 'band', 'nozzle': 'dark', 'litW1': 'litw', 'litC': 'litw', 'Fleet_plasma': 'plasma', 'lampR': 'red', 'emi_0p29_16_1': 'green', 'lampW': 'warm'}
