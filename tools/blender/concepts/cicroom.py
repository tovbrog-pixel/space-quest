"""The one-story command center as a game room: situation table, window watch, plot stations, status boards. One picture (T_Cic_Card) carries every screen, plot and paint, so a room is one draw plus its glass.
room(kind, ...) -> Model in the room's own frame: x across, y up from the floor, z toward the windows, metres. PLACES(kind) -> who stands or sits where."""
import io, math, numpy as np; from PIL import Image, ImageDraw, ImageFilter; from gamekit import *
S = 2048; CY, AM, GR, RD, CL, SOFT = (40, 150, 255), (255, 130, 40), (60, 235, 140), (255, 60, 45), (170, 205, 255), (25, 80, 190)
SW = dict(wall=(.33, .36, .41), ceil=(.12, .135, .16), trim=(.60, .63, .68), dark=(.03, .036, .046), seat=(.05, .06, .085), floor=(.085, .095, .11), cy=CY, am=AM, gr=GR, rd=RD, cl=CL, soft=SOFT, out=(.55, .58, .63), warm=(255, 200, 130))
GLOW = dict(ceil=(92, 102, 122), wall=(80, 89, 107), floor=(22, 25, 31), trim=(44, 48, 58))   # a little light of their own, so a room still shows from 300 m, where its lamps are off
REG = dict(plot=(0, 0, 1408, 748), floor=(1408, 0, 640, 748), wall=(0, 1632, 512, 256), pane=(1024, 1344, 1024, 160)); REG.update({f's{i}': (512 * (i % 4), 768 + 288 * (i // 4), 512, 288) for i in range(8)}); REG.update(desk0=(0, 1344, 512, 160), desk1=(512, 1344, 512, 160))
REG.update({f'_{k}': (64 * (i % 28), 1536 + 64 * (i // 28), 64, 64) for i, k in enumerate(SW)})
def uv(k, u, v): x, y, w, h = REG[k]; return np.stack([(x + 2 + (w - 4) * np.asarray(u, float)) / S, (y + 2 + (h - 4) * np.asarray(v, float)) / S], -1)
def card():
    """the pictures of all three rooms: the fleet's cold blue, the raiders' red dark, and the freighters' warm cabin. Same places on the picture, so one room model serves all"""
    global SW, GLOW
    keep, out = (SW, GLOW), card_('Cic_Card')
    SW = dict(keep[0], wall=(.085, .068, .066), ceil=(.05, .04, .04), trim=(.16, .135, .13), floor=(.045, .038, .038), seat=(.07, .02, .016)); GLOW = dict(ceil=(74, 22, 14), wall=(66, 24, 17), floor=(26, 8, 6), trim=(30, 13, 10)); out |= card_('Cic_Raid', lambda e: np.stack([np.maximum(e[..., 0], e[..., 2]), e[..., 1] * .36, np.minimum(e[..., 0], e[..., 2]) * .4], -1))
    SW = dict(keep[0], wall=(.46, .40, .32), ceil=(.17, .15, .125), trim=(.62, .58, .50), floor=(.12, .10, .085), seat=(.20, .085, .04)); GLOW = dict(ceil=(122, 102, 78), wall=(112, 92, 68), floor=(32, 26, 20), trim=(60, 52, 42)); out |= card_('Cic_Civil')
    SW, GLOW = keep; return out
def card_(name, tint=None):
    a = Image.new('RGB', (S, S), (8, 10, 13)); e = Image.new('RGB', (S, S)); A, E = ImageDraw.Draw(a), ImageDraw.Draw(e); rg = np.random.default_rng(12); srgb = lambda c: tuple(int(255 * (x * 12.92 if x <= .0031308 else 1.055 * x ** (1 / 2.4) - .055)) for x in c); dim = lambda c, k: tuple(int(v * k) for v in c)
    for k, c in SW.items():
        x, y, w, h = REG['_' + k]; lit = isinstance(c[0], int); A.rectangle((x, y, x + w, y + h), dim(c, .3) if lit else srgb(c))
        if lit or k in GLOW: E.rectangle((x, y, x + w, y + h), c if lit else GLOW[k])
    def scr(k): x, y, w, h = REG[k]; A.rectangle((x, y, x + w - 1, y + h - 1), (6, 12, 20)); E.rectangle((x, y, x + w - 1, y + h - 1), (2, 8, 16)); return x, y, w, h
    def ell_(cx, cy, r, ry, c, w=2): E.ellipse((cx - r, cy - ry, cx + r, cy + ry), outline=c, width=w)
    def word(x, y, n, c, s=3):   # rows of small signs, read as text from a desk away
        for i in range(n): q = rg.random(); (q > .16) and E.rectangle((x + i * s * 2.1, y, x + i * s * 2.1 + s * 1.2, y + s * (1.2 + 1.4 * (q > .5))), fill=c)
    def ship(x, y, t, s, c): p = [(1.6, 0), (-1, .8), (-.5, 0), (-1, -.8)]; E.polygon([(x + s * (u * math.cos(t) - v * math.sin(t)), y + s * (u * math.sin(t) + v * math.cos(t))) for u, v in p], fill=c)
    # the table: the sector from above
    x, y, w, h = scr('plot'); cx, cy = x + w / 2, y + h / 2; k = h * .46
    for i in range(1, 6): ell_(cx, cy, k * i / 3.6 * 1.0, k * i / 3.6, dim(CY, .55 if i % 2 else .3), 3 if i % 2 else 2)
    for i in range(24): t = i * math.pi / 12; r0, r1 = k * .28, k * 1.9; E.line((cx + r0 * math.cos(t), cy + r0 * math.sin(t), cx + r1 * math.cos(t), cy + r1 * math.sin(t)), dim(SOFT, .9 if i % 6 == 0 else .4), 2)
    E.pieslice((cx - k, cy - k, cx + k, cy + k), 200, 236, fill=(6, 34, 60)); E.ellipse((cx - 46, cy + 60, cx + 210, cy + 316), fill=(4, 26, 50), outline=CY, width=3)
    [E.arc((cx - 46 - g, cy + 60 - g, cx + 210 + g, cy + 316 + g), 150, 330, fill=dim(CY, .5), width=2) for g in (18, 34)]
    for i in range(26): t, r = rg.random() * 6.28, k * (.3 + 1.2 * rg.random()); c = (CY, CY, GR, AM, RD)[rg.integers(5)]; px, py = cx + r * math.cos(t) * 1.25, cy + r * math.sin(t) * .8; ship(px, py, rg.random() * 6.28, 11, c); word(px + 18, py - 12, 7, dim(c, .8)); E.line((px, py, px - 50 * math.cos(t), py + 36 * math.sin(t)), dim(c, .5), 2)
    for s in (0, 1):
        for i in range(9): word(x + 34 + s * (w - 260), y + 90 + i * 64, 22 + int(rg.integers(8)), (CY, GR, AM)[i % 3 if i % 4 == 0 else 0], 3.4)
        E.rectangle((x + 24 + s * (w - 262), y + 70, x + 24 + s * (w - 262) + 214, y + 660), outline=dim(SOFT, .9), width=2)
    for i in range(8):
        x, y, w, h = scr(f's{i}'); m = (CY, GR, CY, AM, CY, CY, GR, CL)[i]; word(x + 16, y + 12, 26, m, 4); E.line((x + 12, y + 32, x + w - 12, y + 32), dim(m, .5), 2)
        if i in (0, 4, 5):
            cx, cy = x + (.34 if i else .5) * w, y + h * .57; [ell_(cx, cy, r, r, dim(CY, .6), 2) for r in (36, 70, 104)]; E.pieslice((cx - 104, cy - 104, cx + 104, cy + 104), 250 + i * 20, 285 + i * 20, fill=(8, 50, 80)); [ship(cx + rg.normal() * 48, cy + rg.normal() * 38, rg.random() * 6, 6, (GR, AM, RD, CY)[rg.integers(4)]) for _ in range(9)]
            if i: [word(x + w * .64, y + 50 + j * 22, 12 + int(rg.integers(8)), (CY, GR, AM)[rg.integers(3)], 4) for j in range(10)]
        elif i in (1, 6): [(word(x + 18, y + 48 + j * 21, 10 + int(rg.integers(6)), m, 4), word(x + 190, y + 48 + j * 21, 8 + int(rg.integers(10)), dim(m, .7), 4), E.rectangle((x + 390, y + 48 + j * 21, x + 390 + 100 * rg.random(), y + 56 + j * 21), fill=(GR, CY, AM)[rg.integers(3)])) for j in range(11)]
        elif i in (2, 7): [E.rectangle((x + 24 + j * 30, y + h - 24 - v, x + 42 + j * 30, y + h - 24), fill=dim(m, .5 + .5 * rg.random())) for j in range(16) for v in [rg.random() * 190 + 10]]
        else:   # the ship's plan, a cell for each part
            pts = [(x + 40, y + 150), (x + 120, y + 110), (x + 330, y + 104), (x + 470, y + 142), (x + 470, y + 160), (x + 330, y + 196), (x + 120, y + 190)]; E.polygon(pts, outline=AM, fill=(20, 12, 4)); [E.line((x + a, y + 112, x + a, y + 188), dim(AM, .7), 2) for a in (120, 180, 240, 300, 360)]; [E.rectangle((x + 130 + j * 60, y + 130, x + 168 + j * 60, y + 168), fill=(dim(GR, .7), dim(GR, .7), dim(AM, .8), dim(GR, .7))[j % 4]) for j in range(4)]; [word(x + 24 + (j % 3) * 160, y + 218 + (j // 3) * 24, 13, (AM, GR)[j % 2], 4) for j in range(6)]
    for i in (0, 1):   # desk tops: a glass strip of keys
        x, y, w, h = REG[f'desk{i}']; A.rectangle((x, y, x + w, y + h), srgb(SW['trim'])); A.rounded_rectangle((x + 26, y + 40, x + w - 26, y + h - 14), 14, (10, 14, 20)); [E.rounded_rectangle((x + 44 + a * 26, y + 58 + b * 24, x + 60 + a * 26, y + 70 + b * 24), 3, fill=dim((CY, CY, CL, GR, AM)[rg.integers(5)], .25 + .6 * rg.random())) for a in range(16) for b in range(3) if rg.random() > .18]
    x, y, w, h = REG['floor']; E.rectangle((x, y, x + w - 1, y + h - 1), GLOW['floor']); f = np.full((h, w, 3), .13) * [1, 1.1, 1.28]; yy_, xx_ = np.mgrid[0:h, 0:w]; u, v = xx_ / w - .5, yy_ / h - .5; f *= (1.35 - 1.1 * np.clip(np.hypot(u * 1.2, v * 1.2) - .1, 0, .6))[..., None]; r = np.hypot(u / .115, (v) / .075); f *= (1 - .75 * np.clip(1.5 - r, 0, 1))[..., None]; g = np.minimum(np.abs((xx_ / w * 14) % 1 - .5), np.abs((yy_ / h * 12) % 1 - .5)); f *= np.where(g < .018, .62, 1)[..., None]; a.paste(Image.fromarray(np.array([[srgb(c) for c in row] for row in np.clip(f, 0, 1)[::4, ::4]], 'u1')).resize((w, h), 3) if False else Image.fromarray((np.clip(1.055 * np.maximum(f, 1e-5) ** (1 / 2.4) - .055, 0, 1) * 255).astype('u1')), (x, y))
    E.ellipse((x + w * .5 - w * .17, y + h * .5 - h * .118, x + w * .5 + w * .17, y + h * .5 + h * .118), outline=dim(SOFT, .8), width=3)
    x, y, w, h = REG['wall']; q = np.linspace(1.15, .55, h)[:, None, None] * np.array(SW['wall']) * np.ones((h, w, 1)); q[:, [0, 1, w // 2, w // 2 + 1]] *= .45; q[int(h * .72):int(h * .73)] *= .4; q[int(h * .9):] *= .35; a.paste(Image.fromarray((np.clip(1.055 * np.maximum(q, 1e-5) ** (1 / 2.4) - .055, 0, 1) * 255).astype('u1')), (x, y)); [E.line((x, y + j, x + w, y + j), dim(GLOW['wall'], 1.25 - .6 * j / h)) for j in range(h)]; E.rectangle((x, y + int(h * .885), x + w, y + int(h * .9)), fill=dim(SOFT, .9)); E.rectangle((x, y + 4, x + w, y + 9), fill=CL)
    x, y, w, h = REG['pane']   # lit cabins behind the rest of the glass band
    for i in range(16): c = (255, 196, 120) if rg.random() < .62 else (190, 214, 255); k_ = (.10, .32, .5, .62)[rg.integers(4)]; [E.line((x + i * 64, y + j, x + i * 64 + 58, y + j), dim(c, k_ * (1 - .6 * j / h))) for j in range(h)]; rg.random() < .5 and E.rectangle((x + i * 64 + 12, y + 88, x + i * 64 + 20, y + h), fill=(6, 5, 4))
    e = Image.blend(e, e.filter(ImageFilter.GaussianBlur(2.2)), .4); p = lambda i: (lambda b: (i.save(b, 'PNG'), b.getvalue())[1])(io.BytesIO()); o = Image.new('RGB', (64, 64), (255, 110, 0))
    if tint: e = Image.fromarray(np.clip(tint(np.asarray(e).astype('f4')), 0, 255).astype('u1'))
    if name != 'Cic_Card': a, e = a.resize((S // 2, S // 2), 1), e.resize((S // 2, S // 2), 1)   # small rooms, looked at from outside
    return {f'T_{name}_BC': p(a), f'T_{name}_Emissive': p(e), f'T_{name}_ORM': p(o)}
MAT = lambda tex: [dict(name=n, doubleSided=False, pbrMetallicRoughness=dict(baseColorTexture=dict(index=tex(f'T_{n}_BC')), metallicRoughnessTexture=dict(index=tex(f'T_{n}_ORM'))), emissiveTexture=dict(index=tex(f'T_{n}_Emissive')), emissiveFactor=[1, 1, 1], extensions=dict(KHR_materials_emissive_strength=dict(emissiveStrength=2.2))) for n in ('Cic_Card', 'Cic_Raid', 'Cic_Civil')]
# ---- geometry
class Room:
    def __init__(s, d): s.T, s.d = [], d
    def put(s, A): s.T.append(A)
    def sw(s, A, k): A = np.array(A); A[..., 6:8] = uv('_' + k, .5, .5); s.put(A)
    def box(s, c, z, k, yw=0, tilt=0, skip=()):
        cx, sx = math.cos(tilt), math.sin(tilt); M = yaw(yw) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]); A = boxes(c, z, M.T)
        if skip: n = boxes((0, 0, 0), (1, 1, 1))[:, 0, 3:6]; A = A[[tuple(int(round(v)) for v in q) not in skip for q in n]]
        s.sw(A, k)
    def pic(s, c, u, v, k, two=False):   # a flat picture: centre, half axis to its right, half axis up
        c, u, v = (np.array(q, float) for q in (c, u, v)); s.put(quad(c - u - v, c + u - v, c + u + v, c - u + v, uv=uv(k, [0, 1, 1, 0], [1, 1, 0, 0])))
    def oval(s, rings, k, n, cap=None, z=0, p=2.6):   # rings: (y, a, b)
        t = np.linspace(0, 2 * np.pi, n + 1); se = lambda a, b, y: np.stack([np.sign(np.cos(t)) * np.abs(np.cos(t)) ** (2 / p) * a, np.full(n + 1, y), z + np.sign(np.sin(t)) * np.abs(np.sin(t)) ** (2 / p) * b], 1)
        for (y0, a0, b0), (y1, a1, b1) in zip(rings[:-1], rings[1:]):
            P, Q = se(a0, b0, y0), se(a1, b1, y1)
            for i in range(n):
                A = quad(P[i + 1], P[i], Q[i], Q[i + 1]); s.sw(A, k)
        if cap: y, a, b = rings[-1]; P = se(a, b, y); c = np.array([0, y, z]); A = np.zeros((n, 3, 8)); A[:, 0, :3], A[:, 1, :3], A[:, 2, :3] = c, P[1:], P[:-1]; A[..., 4] = 1; A[..., 6:8] = uv(cap, .5 + A[..., 0] / (2 * a), .5 - (A[..., 2] - z) / (2 * b)); s.put(A)
def at(x, z, yw): c, q = math.cos(yw), math.sin(yw); return lambda u, y, o: np.array([x + u * c + o * q, y, z - u * q + o * c])
def desk(R, x, z, yw, seed, w, lod, low=False):   # its user sits on the local -z side
    f = at(x, z, yw); R.box(f(0, .36, .12), (w * .9, .7, .34), 'dark', yw, skip=((0, 1, 0), (0, -1, 0)) if lod == 0 else ((0, -1, 0),)); r = f(1, 0, 0) - f(0, 0, 0); b = f(0, 0, 1) - f(0, 0, 0); up = np.array([0, 1, 0])
    R.pic(f(0, .78, 0), -r * w / 2, b * .39, f'desk{seed % 2}') if False else R.pic(f(0, .78, 0), r * w / 2, b * .39, f'desk{seed % 2}') ; R.T[-1] = up_fix(R.T[-1]); R.box(f(0, .745, 0), (w, .066, .78), 'trim', yw, skip=((0, 1, 0),))
    for s_, k in ((-.25, (0, 4, 5, 3)[seed % 4]), (.25, (1, 2, 6, 7)[seed % 4])):
        h = .5 if low else 1; c = f(s_ * w, .87 + .23 * h, .24); R.box(c, (w * .47, .46 * h, .05), 'dark', yw); R.pic(c - b * .028, -r * w * .222, up * .205 * h, f's{k}'); R.T[-1] = face(R.T[-1], -b)
def face(A, d):   # turned so that its picture side looks along d, the picture kept readable
    if (np.cross(A[0, 1, :3] - A[0, 0, :3], A[0, 2, :3] - A[0, 0, :3]) @ np.asarray(d, float)) < 0: A = A[:, ::-1].copy()
    A[..., 3:6] = np.asarray(d, float) / np.linalg.norm(d); return A
def up_fix(A): return face(A, (0, 1, 0))
def chair(R, x, z, yw):
    f = at(x, z, yw); R.box(f(0, .2, 0), (.09, .4, .09), 'dark', yw, skip=((0, 1, 0), (0, -1, 0))); R.box(f(0, .03, 0), (.46, .05, .46), 'dark', yw, skip=((0, -1, 0),)); R.box(f(0, .42, 0), (.5, .09, .48), 'seat', yw); R.box(f(0, .82, -.27), (.46, .6, .08), 'seat', yw)
SPEC = dict(grand=dict(X=24, zb=-16, HT=18.0, hp=6.4, ta=6.0, tb=3.3, tz=-1.5, n=(9, 4.4, 2.1), side=(-11.5, -7.6, -3.7, .2, 4.1), sb=(1.7, .95, 4.6), wb=((0, 7.4, 6.4, 3.6), (-15, 7.4, 6.4, 3.6), (15, 7.4, 6.4, 3.6), (-16, 14.2, 3.6, 2), (-8, 14.2, 3.6, 2), (0, 14.2, 3.6, 2), (8, 14.2, 3.6, 2), (16, 14.2, 3.6, 2))),   # Shilo: one tall hall through three decks
            big=dict(X=24, zb=-11.5, HT=9.0, hp=5.2, ta=4.2, tb=2.3, tz=-1.2, n=(8, 4.2, 1.9), side=(-7.6, -4.4, -1.2, 2.0), sb=(1.4, .8, 3.6), wb=((0, 5.7, 4, 2.25), (-8.8, 5.7, 4, 2.25), (8.8, 5.7, 4, 2.25), (-17.6, 5.7, 4, 2.25), (17.6, 5.7, 4, 2.25))),
            cruiser=dict(X=11.5, zb=-6.5, HT=6.6, hp=4.2, ta=2.8, tb=1.53, tz=-.8, n=(5, 3.0, 1.7), side=(-2.9, -.1), sb=(1.2, .68, 3.2), wb=((0, 4.4, 2.9, 1.63), (-6.6, 4.4, 2.9, 1.63), (6.6, 4.4, 2.9, 1.63))),
            small=dict(X=6.0, zb=-4.6, HT=5.0, hp=3.4, ta=1.6, tb=.88, tz=-.6, n=(3, 2.1, 1.5), side=(-.9,), sb=(.95, .53, 2.8), wb=((0, 3.6, 1.7, .95), (-3.75, 3.6, 1.7, .95), (3.75, 3.6, 1.7, .95))),
            raid=dict(X=7.6, zb=-5.4, HT=6.4, hp=4.0, ta=1.9, tb=1.05, tz=-.7, n=(4, 2.2, 1.6), side=(-2.4, -.2), sb=(.95, .53, 3.0), wb=((0, 4.4, 2.2, 1.24), (-4.9, 4.4, 2.0, 1.12), (4.9, 4.4, 2.0, 1.12))),   # the Jackal
            civil=dict(X=6.6, zb=-4.6, HT=5.2, hp=3.6, ta=1.25, tb=.8, tz=-.9, n=(4, 2.1, 1.5), side=(), sb=(.95, .53, 2.8), wb=((0, 3.7, 1.7, .95), (-4.0, 3.7, 1.7, .95), (4.0, 3.7, 1.7, .95))))   # a freighter: helm, engines, cargo and radio at the window, a chart table behind
def seats(kind, front):
    """desks: (x, z, yaw, seed, width); front(x) -> z of the glass"""
    c = SPEC[kind]; D = []; n, step, w = c['n']
    for i in range(n): x = (i - (n - 1) / 2) * step; D.append((x, front(x) - 1.45, math.atan2(front(x + .5) - front(x - .5), 1) * -1.0, 10 + i, w))
    for s in (-1, 1):
        for i, z in enumerate(c['side']): D.append((s * (c['X'] - 2.3 if c['X'] > 8 else c['X'] - .95), z, s * math.pi / 2, 30 + i + 5 * (s > 0), 1.8))
    return D
def room(kind, front, lod=0, cut=None):
    """front(x): how far forward the glass stands. The glass and what holds it belong to the ship"""
    c = SPEC[kind]; X, zb, HT, ta, tb, tz = (c[k] for k in ('X', 'zb', 'HT', 'ta', 'tb', 'tz')); R = Room(c); hall = kind == 'grand'; big = kind in ('big', 'grand'); BX = 14 * ta / 4.2; xs_ = np.unique(np.r_[np.linspace(-X, X, 17 if lod == 0 else 7), [s * BX for s in (-1, 1) if BX < X]]); zf = np.array([front(x) for x in xs_]); fu, fv = lambda x: x / (2 * BX) + .5, lambda z: .5 + (z - tz) / (2 * 12.5 * BX / 14)   # the picture is as wide as the table asks: its ring lies round the crew
    for a, b, za, zb_ in zip(xs_[:-1], xs_[1:], zf[:-1], zf[1:]):
        zm = tz + 12.5 * BX / 14; ma, mb = min(za, zm), min(zb_, zm)   # beyond the picture's edge the floor goes on in its last tone; one stretched piece pulled the ring off the table (31 Dec 2026)
        for (p, q, r_, t) in (((a, zb), (b, zb), (b, mb), (a, ma)), ((a, ma), (b, mb), (b, zb_), (a, za))):
            if max(r_[1] - q[1], t[1] - p[1]) > .01: R.put(up_fix(quad((p[0], 0, p[1]), (q[0], 0, q[1]), (r_[0], 0, r_[1]), (t[0], 0, t[1]), uv=uv('floor', np.clip([fu(w[0]) for w in (p, q, r_, t)], 0, 1), np.clip([fv(w[1]) for w in (p, q, r_, t)], 0, 1)))))
        q = quad((a, HT, zb), (b, HT, zb), (b, HT, zb_), (a, HT, za)); q[..., 6:8] = uv('_ceil', .5, .5); R.put(face(q, (0, -1, 0)))
    def wall(p, q, d, n): p, q = np.array(p, float), np.array(q, float); [R.put(face(quad(p + (q - p) * i / n, p + (q - p) * (i + 1) / n, p + (q - p) * (i + 1) / n + [0, HT, 0], p + (q - p) * i / n + [0, HT, 0], uv=uv('wall', [0, 1, 1, 0], [1, 1, 0, 0])), d)) for i in range(n)]
    wall((-X, 0, zb), (X, 0, zb), (0, 0, 1), 6 if big else 3); [wall((s * X, 0, zb), (s * X, 0, front(s * X)), (-s, 0, 0), 5 if big else 2) for s in (-1, 1)]
    n = (40, 16)[min(lod, 1)]
    # the table and the projector over it
    R.oval([(0, ta * .92, tb * .92), (.14, ta * .92, tb * .92), (.15, ta * .55, tb * .55), (.82, ta * .88, tb * .88), (.83, ta * 1.0, tb * 1.0), (.95, ta * 1.04, tb * 1.05), (.965, ta * .97, tb * .955)] if lod == 0 else [(0, ta * .6, tb * .6), (.83, ta, tb), (.96, ta, tb)], 'trim', n, None, tz); R.oval([(.965, ta * .97, tb * .955), (.966, ta * .955, tb * .935)], 'cy', n, 'plot', tz)
    if lod == 0: R.oval([(.165, ta * .95, tb * .95), (.18, ta * .95, tb * .95)], 'soft', n, None, tz)
    hp = c['hp']; R.oval([(HT, ta * .22, tb * .3), (hp + .5, ta * .22, tb * .3), (hp + .3, ta * 1.38, tb * 1.38), (hp, ta * 1.45, tb * 1.45), (hp - .3, ta * 1.25, tb * 1.25), (hp - .301, ta * .2, tb * .2)], 'dark', n, None, tz); R.oval([(hp - .28, ta * 1.27, tb * 1.27), (hp - .31, ta * 1.25, tb * 1.25)], 'cl', n, None, tz)
    if lod < 2:
        for i in range((9, 5)[min(lod, 1)] if big else 4): x = (i - 4) * X / 5 if big else (i - 1.5) * X / 2.2; [R.box((x, HT - .02, z), (.5 if big else .3, .03, 3.0 if big else 1.4), 'cl', skip=((0, 1, 0),)) for z in ((zb + 2.2, zb + 6 if big else zb + 3.4, front(x) - 2.0)) if abs(z - tz) > tb * 1.5 + 1 or abs(x) > ta * 1.5]
    D = seats(kind, front); rg = np.random.default_rng(4)
    for d in D: desk(R, *d, lod, kind in ('raid', 'civil') and abs(d[2]) < 1.5)   # low at the window, where faces should show
    if lod == 0:
        for x, z, yw, seed, w in D: p = at(x, z, yw)(0, 0, -.80); chair(R, p[0], p[2], yw)
        k = tb * .86
        for j in range(26 if hall else 17 if big else 9):   # ships over the plot on their stalks
            r, t = k * math.sqrt(rg.uniform(.05, .95)), rg.uniform(0, 6.28); x, z, h = r * math.cos(t) * 1.4, tz + r * math.sin(t), rg.uniform(.14, .6) * (1.6 if hall else 1 if big else .6); m = 'cy' if j % 3 else ('am' if j % 2 else 'rd'); R.box((x, .966 + h / 2, z), (.006, h, .006), m, skip=((0, 1, 0), (0, -1, 0))); s_ = .17 if hall else .12 if big else .06; a = rg.uniform(0, 6.28); P = np.array([[1.4, 0, 0], [-.8, .18, 0], [-.8, -.1, .62], [-.8, -.1, -.62]]) * s_ @ yaw(a).T + [x, .966 + h, z]
            for q in ((0, 1, 2), (0, 2, 3), (0, 3, 1), (1, 3, 2)): v = P[list(q)]; nn = np.cross(v[1] - v[0], v[2] - v[0]); nn /= np.linalg.norm(nn); A = np.concatenate([v, np.tile(nn, (3, 1)), np.zeros((3, 2))], 1)[None]; nn @ (v.mean(0) - P.mean(0)) < 0 and A.__setitem__(slice(None), A[:, ::-1]); R.sw(A, m)
    # boards on the walls
    for i, (x, y, w, h) in enumerate(c['wb']): R.box((x, y, zb + .05), (2 * w + .12, 2 * h + .12, .08), 'dark', skip=((0, 0, -1),)); R.pic((x, y, zb + .095), (w, 0, 0), (0, h, 0), f's{(0, 3, 4, 1, 6, 5, 2, 7)[i]}'); R.T[-1] = face(R.T[-1], (0, 0, 1))
    for s in (-1, 1):
        for i, d in enumerate([d for d in D if abs(d[2]) > 1.5 and d[0] * s > 0]): w, h, y = c['sb']; R.box((s * (X - .05), y, d[1]), (.08, 2 * h + .1, 2 * w + .1), 'dark', skip=((s, 0, 0),)); R.pic((s * (X - .095), y, d[1]), (0, 0, s * w), (0, h, 0), f's{(4, 2, 5, 6)[(i + (s > 0)) % 4]}'); R.T[-1] = face(R.T[-1], (-s, 0, 0))
    # the door in the back wall
    R.box((0, 1.15, zb + .04), (1.9 if big else 1.2, 2.3, .06), 'dark', skip=((0, 0, -1),)); R.box((0, 1.12, zb + .08), (1.5 if big else .9, 2.14, .04), 'trim', skip=((0, 0, -1),)); R.box((0, 2.42, zb + .06), (1.5 if big else .9, .04, .06), 'gr')
    return np.concatenate(R.T)
def places(kind, front):
    """(body, pose, x, z, facing x, facing z, start). Round the table first; the seated watch sits at every desk but one"""
    c = SPEC[kind]; ta, tb, tz = c['ta'], c['tb'], c['tz']; P = []
    ring = dict(grand=[(.02, 'Captain', 'Behind'), (.10, 'Exec', 'Point'), (.18, 'OfficerB_Tablet', 'Tablet'), (.25, 'RatingC', 'Listen'), (.33, 'OfficerA', 'Hips'), (.41, 'RatingE', 'Controls'), (.49, 'OfficerC', 'Talk'), (.57, 'OfficerB', 'Listen'), (.66, 'OfficerA', 'Point'), (.74, 'RatingD', 'Hips'), (.83, 'OfficerC', 'Listen'), (.92, 'RatingA', 'Controls')], big=[(.02, 'Captain', 'Behind'), (.14, 'Exec', 'Point'), (.27, 'OfficerB_Tablet', 'Tablet'), (.37, 'RatingC', 'Listen'), (.50, 'OfficerC', 'Talk'), (.61, 'OfficerA', 'Point'), (.71, 'RatingE', 'Hips'), (.80, 'OfficerC', 'Listen'), (.90, 'RatingA', 'Controls')], cruiser=[(.02, 'Captain', 'Behind'), (.18, 'Exec', 'Point'), (.33, 'OfficerB_Tablet', 'Tablet'), (.52, 'OfficerC', 'Talk'), (.70, 'RatingC', 'Listen'), (.86, 'RatingA', 'Controls')], small=[(.02, 'Captain', 'Point'), (.22, 'Exec', 'Listen'), (.48, 'OfficerB_Tablet', 'Tablet'), (.72, 'RatingC', 'Controls')],
        raid=[(.50, 'RaiderBoss', 'Point'), (.24, 'RaiderA', 'Hips'), (.02, 'RaiderB', 'Listen'), (.76, 'RaiderC', 'Controls')], civil=[(.52, 'CivilSkipper', 'Hips'), (.03, 'CivilA', 'Talk')])[kind]
    for q, b, p in ring: t = 2 * math.pi * q + math.pi / 2; g = lambda v, a: math.copysign(abs(v) ** (2 / 2.3), v) * a; x, z = g(math.cos(t), ta * 1.05 + .42), g(math.sin(t), tb * 1.05 + .42); P.append((b, p, x, z + tz, -x, -z, q * 9))
    watch = dict(raid=['RaiderB', 'RaiderA', 'RaiderC'], civil=['CivilB', 'CivilA', 'CivilC']).get(kind, ['RatingB', 'RatingD', 'RatingA', 'RatingC', 'RatingE'])
    for i, (x, z, yw, seed, w) in enumerate(seats(kind, front)):
        if kind == 'big' and i == 7 or kind == 'civil' and i == 3 or kind == 'raid' and i in (4, 7): continue
        p = at(x, z, yw)(0, 0, -.72); P.append((watch[i % len(watch)], ['SitDesk', 'SitDeskB', 'SitPoint', 'SitDeskB', 'SitBack'][i % 5], p[0], p[2], math.sin(yw), math.cos(yw), i + .5))
    if kind == 'big': P += [('OfficerA', 'Listen', 18.4, -5.0, .9, .3, 2), ('OfficerC', 'Point', -18.4, .35, -1, -.2, 3), ('OfficerB', 'Hips', -3.4, 5.1, .2, 1, 4)]
    if kind == 'grand': P += [('OfficerA', 'Listen', 18.2, -5.6, .9, .3, 2), ('OfficerC', 'Point', -18.2, 2.2, -1, -.2, 3), ('Exec', 'Hips', -6.2, 11.0, .2, 1, 4), ('RatingC', 'Talk', 5.2, -14.0, -1, .1, 5), ('RatingE', 'Listen', 4.2, -13.9, 1, -.1, 6)]
    return P
def cabins(p, q, y, h, i, rows=2):   # the rest of a tall glass band: lit cabins, floor over floor, with a slab between
    (x0, z0), (x1, z1) = p, q; s = h / rows; O = [quad((x0, y + j * s + .12 * (j > 0), z0), (x1, y + j * s + .12 * (j > 0), z1), (x1, y + j * s + s - .12 * (j < rows - 1), z1), (x0, y + j * s + s - .12 * (j < rows - 1), z0), uv=uv('pane', np.array([0, 1, 1, 0]) * .125 + ((i + 3 * j) % 8) * .125, [1, 1, 0, 0])) for j in range(rows)]
    for j in range(1, rows): b = quad((x0, y + j * s - .12, z0), (x1, y + j * s - .12, z1), (x1, y + j * s + .12, z1), (x0, y + j * s + .12, z0)); b[..., 6:8] = uv('_out', .5, .5); O.append(b)
    return np.concatenate(O)
