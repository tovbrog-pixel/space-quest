"""python3 conticart.py <fonts folder> <out folder>   The pictures of Contic Bros. Space Repairs: the round logo, the patch on the suits, the van's two sides, its tail and its small signs.
Fonts (Google Fonts, all under the Open Font License or Apache 2.0): Lobster, Anton, AlfaSlabOne, ReenieBeanie, BebasNeue, PermanentMarker.
Every colour picture gets a roughness/metal picture (_ORM) and a relief picture (_N). All sides are powers of two."""
import sys, os, math
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont, ImageFilter
FONTS, OUT = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2]); os.makedirs(OUT, exist_ok=True)
CREAM, NAVY, RED, YEL, INK, TEAL = (240, 234, 216), (19, 44, 96), (186, 28, 30), (246, 180, 28), (22, 24, 30), (60, 140, 160)
FF = dict(lob='Lobster-Regular.ttf', anton='Anton-Regular.ttf', slab='AlfaSlabOne-Regular.ttf', hand='ReenieBeanie.ttf', bebas='BebasNeue-Regular.ttf', mark='PermanentMarker-Regular.ttf')
def font(k, s): return ImageFont.truetype(f'{FONTS}/{FF[k]}', int(s))
def size(t, f, sw=0): b = ImageDraw.Draw(Image.new('L', (4, 4))).textbbox((0, 0), t, font=f, stroke_width=sw); return b[2] - b[0], b[3] - b[1], b[0], b[1]
def text(im, t, c, k, h, col, w=None, stroke=0, scol=None, rot=0, gap=0, shadow=None):
    """Lettering centred on c, h pixels tall in capitals; squeezed to w pixels if it would be wider. Returns the box it covers."""
    f = font(k, h * 1.35); cap = size('H', f)[1]; f = font(k, h * 1.35 * h / cap); tt = t if not gap else (' ' * 0).join(t); W, H, x0, y0 = size(tt, f, stroke); p = int(h * 0.5 + stroke * 2); L = Image.new('RGBA', (W + 2 * p, H + 2 * p), (0, 0, 0, 0)); d = ImageDraw.Draw(L)
    if shadow: d.text((p - x0 + shadow[0], p - y0 + shadow[1]), tt, font=f, fill=(*shadow[2], 255), stroke_width=stroke, stroke_fill=(*shadow[2], 255))
    d.text((p - x0, p - y0), tt, font=f, fill=(*col, 255), stroke_width=stroke, stroke_fill=(*(scol or col), 255))
    if w and W > w: L = L.resize((max(1, round(L.width * w / W)), L.height), Image.LANCZOS); W = w
    if rot: L = L.rotate(rot, Image.BICUBIC, expand=True)
    x, y = round(c[0] - L.width / 2), round(c[1] - L.height / 2); im.alpha_composite(L, (max(0, x), max(0, y)), (max(0, -x), max(0, -y))); box = (x + p, y + p, x + L.width - p, y + L.height - p); assert box[0] >= 0 and box[1] >= 0 and box[2] <= im.width and box[3] <= im.height, ('off the picture', t, box); return box
def wrench(d, c, L, a, col, w):   # an open-ended wrench as a silhouette
    u = np.array([math.cos(a), math.sin(a)]); v = np.array([-u[1], u[0]]); c = np.array(c, float); q = lambda x, y: tuple(c + u * x + v * y); d.polygon([q(-L / 2, -w / 2), q(L / 2, -w / 2), q(L / 2, w / 2), q(-L / 2, w / 2)], fill=col)
    for s in (-1, 1): e = c + u * s * L / 2; r = w * 1.35; d.ellipse([*(e - r), *(e + r)], fill=col); yield e, u * s, v, r
def badge(S, back=CREAM):
    """The round sign: crossed wrenches, a ringed planet and the name."""
    k = 4; n = S * k; im = Image.new('RGBA', (n, n), (0, 0, 0, 0)); d = ImageDraw.Draw(im); C = n / 2; ring = lambda r, c: d.ellipse([C - r * n, C - r * n, C + r * n, C + r * n], fill=(*c, 255)); ring(0.495, NAVY); ring(0.468, YEL); ring(0.452, NAVY); ring(0.335, CREAM)
    for a in (-0.72, math.pi + 0.72):
        for e, u, v, r in wrench(d, (C, C), n * 0.375, a, (*INK, 255), n * 0.046): p = e + u * r * 0.95; w = r * 0.52; d.polygon([tuple(p + v * w + u * r), tuple(p - v * w + u * r), tuple(p - v * w - u * r * 0.7), tuple(p + v * w - u * r * 0.7)], fill=(*CREAM, 255))
    r = n * 0.135; d.arc([C - r * 1.75, C - r * 0.55, C + r * 1.75, C + r * 0.55], 0, 360, fill=(*YEL, 255), width=int(n * 0.022)); d.ellipse([C - r, C - r, C + r, C + r], fill=(*RED, 255)); d.arc([C - r * 1.75, C - r * 0.55, C + r * 1.75, C + r * 0.55], 0, 180, fill=(*YEL, 255), width=int(n * 0.022)); d.ellipse([C - r * 0.55, C - r * 0.62, C - r * 0.2, C - r * 0.27], fill=(255, 150, 130, 255))
    for t, mid, flip in (('CONTIC BROS.', -math.pi / 2, 0), ('SPACE REPAIRS', math.pi / 2, 1)):
        f = font('anton', n * 0.088); wd = [size(ch, f)[0] + n * 0.013 if ch != ' ' else n * 0.03 for ch in t]; R = n * 0.393; a = mid - (1 - 2 * flip) * sum(wd) / 2 / R
        for ch, w in zip(t, wd):
            a += (1 - 2 * flip) * w / 2 / R; G = Image.new('RGBA', (int(n * 0.2),) * 2, (0, 0, 0, 0)); gd = ImageDraw.Draw(G); gd.text((G.width / 2, G.width / 2 + size('H', f)[1] / 2), ch, font=f, fill=(*CREAM, 255), anchor='ms'); G = G.rotate(-math.degrees(a) - 90 + 180 * flip, Image.BICUBIC); im.alpha_composite(G, (round(C + R * math.cos(a) - G.width / 2), round(C + R * math.sin(a) - G.width / 2))); a += (1 - 2 * flip) * w / 2 / R
    return im.resize((S, S), Image.LANCZOS)
def patch():   # the sign on the back of a suit, 34 by 24 cm: the name has to read from 5 m
    im = Image.new('RGBA', (1024, 724), (*NAVY, 255)); d = ImageDraw.Draw(im); d.rounded_rectangle([16, 16, 1008, 708], 60, fill=(*CREAM, 255)); d.rounded_rectangle([34, 34, 990, 690], 46, outline=(*RED, 255), width=12)
    text(im, 'Contic', (512, 235), 'lob', 235, NAVY, 850); text(im, 'Bros.', (512, 478), 'lob', 165, RED, 600); x0, x1 = 90, 934
    for x in (150, 874):
        for e, u, v, r in wrench(d, (x, 480), 150, math.pi / 2, (*INK, 255), 24): p = e + u * r; w = r * 0.5; d.polygon([tuple(p + v * w + u * r), tuple(p - v * w + u * r), tuple(p - v * w - u * r * 0.7), tuple(p + v * w - u * r * 0.7)], fill=(*CREAM, 255))
    d.rectangle([90, 598, 934, 604], fill=(*NAVY, 255)); text(im, 'SPACE REPAIRS', (512, 643), 'anton', 46, NAVY, 700); return im.resize((1024, 512), Image.LANCZOS)
R = np.random.default_rng(1939)
def fbm(h, w, s, o=5):
    a = np.zeros((h, w), 'f4'); g = 1.0
    for i in range(o): m = max(2, int(s * 2 ** i)); a += g * cv2.resize(R.random((max(2, int(m * h / w) + 1), m)).astype('f4'), (w, h), interpolation=cv2.INTER_CUBIC); g *= 0.55
    a -= a.min(); return a / a.max()
def weather(im, name, ppm, seams=(), rivets=True, low=0.35, wash=None, final=None):
    """Years of work on fresh paint: joints with rivets, chips, scratches, grime that runs down, and soot low down. ppm: pixels a metre."""
    a = np.array(im.convert('RGB')).astype('f4') / 255; h, w = a.shape[:2]; lin = np.where(a <= 0.04045, a / 12.92, ((a + 0.055) / 1.055) ** 2.4); H = np.zeros((h, w), 'f4'); rough = np.full((h, w), 0.62 if name[:3] in ('Pat', 'Tag') else 0.36, 'f4')   # matt on the packs, or the work lamp washes the name out
    metal = np.zeros((h, w), 'f4'); joint = np.zeros((h, w), 'u1'); riv = np.zeros((h, w), 'f4')
    for x0, y0, x1, y1 in seams:
        cv2.line(joint, (int(x0), int(y0)), (int(x1), int(y1)), 255, max(2, int(0.007 * ppm)))
        if rivets:
            L = math.hypot(x1 - x0, y1 - y0); u = ((x1 - x0) / L, (y1 - y0) / L)
            for s in np.arange(0.06 * ppm, L, 0.11 * ppm):
                for q in (-1, 1): cv2.circle(riv, (int(x0 + u[0] * s - u[1] * q * 0.032 * ppm), int(y0 + u[1] * s + u[0] * q * 0.032 * ppm)), max(2, int(0.0075 * ppm)), 1.0, -1, cv2.LINE_AA)
    joint = cv2.GaussianBlur(joint.astype('f4') / 255, (0, 0), 0.8); big, mid, fine = fbm(h, w, 5), fbm(h, w, 40), fbm(h, w, 260, 4); edge = cv2.GaussianBlur(joint, (0, 0), 0.02 * ppm) * 6
    lin *= (0.84 + 0.22 * big)[..., None]; g = lin.mean(2, keepdims=True); lin = lin * 0.93 + g * 0.07
    chip = np.clip((fine + 0.45 * mid + 0.16 * np.clip(edge, 0, 1) - 1.13) * 30, 0, 1); lin = lin * (1 - chip[..., None]) + np.array([0.20, 0.20, 0.205]) * chip[..., None]; metal += chip * 0.8
    scr = np.zeros((h, w), 'f4')
    for _ in range(int(w * h / 60000)): x, y, L, t = R.uniform(0, w), R.uniform(0, h), R.uniform(0.05, 0.5) * ppm, R.normal(0, 0.25); cv2.line(scr, (int(x), int(y)), (int(x + L * math.cos(t)), int(y + L * math.sin(t))), float(R.uniform(0.15, 0.6)), 1, cv2.LINE_AA)
    lin = lin * (1 - scr[..., None] * 0.6) + 0.35 * scr[..., None] * 0.6
    run = cv2.resize(R.random((1, w // 5)).astype('f4'), (w, 1), interpolation=cv2.INTER_CUBIC); run = np.clip((run - 0.72) * 4, 0, 1) * np.clip(fbm(h, w, 14) * 1.6 - 0.55, 0, 1); src = cv2.GaussianBlur(np.maximum(joint, riv * 0.6), (0, 0), 1.5); st = np.zeros((h, w), 'f4'); acc = np.zeros(w, 'f4')
    for y in range(h): acc = np.maximum(acc * 0.987, src[y] * 0.8); st[y] = acc
    y = np.linspace(0, 1, h)[:, None]; dirt = 0.42 * run + 0.40 * st * np.clip(mid * 1.5 - 0.2, 0, 1) + low * np.clip((y - 0.62) / 0.38, 0, 1) ** 1.6 * (0.45 + mid) + 0.10 * big; dirt = np.clip(dirt, 0, 0.85)
    if wash is not None: dirt = np.clip(dirt + wash[0], 0, 0.9) * (1 - wash[1])
    lin = lin * (1 - dirt[..., None]) + np.array([0.075, 0.066, 0.055]) * dirt[..., None]; lin *= (1 - 0.85 * np.clip(joint, 0, 1))[..., None]; lin = lin * (1 - 0.35 * riv[..., None]) + 0.24 * 0.35 * riv[..., None]
    rough = np.clip(rough + 0.12 * (mid - 0.5) + 0.42 * dirt + 0.1 * chip, 0.1, 1); ao = 1 - 0.7 * np.clip(joint, 0, 1); H += -1.6 * joint + 0.9 * cv2.GaussianBlur(riv, (0, 0), 1.2) - 0.25 * chip - 0.1 * scr + 0.5 * cv2.GaussianBlur(fbm(h, w, 7, 2), (0, 0), 9)
    s = np.where(lin <= 0.0031308, lin * 12.92, 1.055 * np.maximum(lin, 1e-6) ** (1 / 2.4) - 0.055); gy, gx = np.gradient(H); n = np.dstack([-gx * 1.3, gy * 1.3, np.ones_like(H)]); n /= np.linalg.norm(n, axis=2)[..., None]; sv = lambda q, s_: Image.fromarray((np.clip(q, 0, 1) * 255 + 0.5).astype('u1')).resize(final or im.size, Image.LANCZOS).save(f'{OUT}/T_Contic_{name}_{s_}.png'); sv(s, 'BC'); sv(np.dstack([ao, rough, metal]), 'ORM'); sv(n * 0.5 + 0.5, 'N')

# ---------- the sides: 8.0 m long and 2.5 m high, drawn at 512 pixels a metre ----------
PPM = 512; SW, SH = 8 * PPM, 1280
def side(nose):   # nose: +1 when the van's nose is on the right of the picture
    im = Image.new('RGBA', (SW, SH), (*CREAM, 255)); d = ImageDraw.Draw(im); X = lambda m: SW / 2 + nose * m * PPM; Y = lambda z: SH - z * PPM   # m: metres ahead of the middle, z: metres above the floor of the picture
    pt = lambda P: [(X(a), Y(b)) for a, b in P]
    d.polygon(pt([(-4, 0), (4, 0), (4, 0.78), (2.6, 0.80), (1.2, 0.74), (-4, 0.60)]), fill=(*NAVY, 255)); d.polygon(pt([(-4, 0.60), (1.2, 0.74), (2.6, 0.80), (4, 0.78), (4, 0.86), (2.6, 0.90), (1.2, 0.84), (-4, 0.70)]), fill=(*RED, 255)); d.polygon(pt([(-4, 0.74), (1.2, 0.88), (2.6, 0.94), (4, 0.90), (4, 0.93), (2.6, 0.975), (1.2, 0.915), (-4, 0.775)]), fill=(*YEL, 255))
    c = X(-0.95); text(im, 'Contic Brothers', (c, Y(1.94)), 'lob', 0.43 * PPM, NAVY, 3.75 * PPM, stroke=5, scol=NAVY, shadow=(9, 11, YEL)); text(im, 'SPACE REPAIRS', (c, Y(1.40)), 'slab', 0.27 * PPM, RED, 3.55 * PPM, shadow=(5, 6, (206, 196, 172)))
    text(im, 'LICENSED  *  BONDED  *  INSURED  *  PRESSURIZED'.replace('*', '\u2022'), (c, Y(1.115)), 'anton', 0.082 * PPM, INK, 3.5 * PPM)
    B = badge(int(0.92 * PPM)); im.alpha_composite(B, (round(X(-3.27) - B.width / 2), round(Y(1.66) - B.height / 2)))
    # the cab door
    e = X(1.94); text(im, 'NO JOB TOO BIG', (e, Y(1.19)), 'anton', 0.07 * PPM, NAVY, 0.92 * PPM); text(im, 'NO GRAVITY TOO SMALL', (e, Y(1.075)), 'anton', 0.07 * PPM, RED, 0.92 * PPM)
    # the blue band low down
    text(im, '1-800-555-0142', (X(0.42), Y(0.47)), 'anton', 0.25 * PPM, YEL, 1.95 * PPM); text(im, 'SAME-DAY SERVICE*', (X(-1.36), Y(0.50)), 'anton', 0.14 * PPM, CREAM, 1.36 * PPM); text(im, '*one day here = one orbit = 90 minutes', (X(-1.36), Y(0.32)), 'bebas', 0.066 * PPM, CREAM, 1.36 * PPM)
    text(im, 'HULLS   PLUMBING   AIRLOCKS   MARRIAGES'.replace('   ', '  \u2022  '), (X(0.42), Y(0.215)), 'anton', 0.066 * PPM, CREAM, 1.9 * PPM); text(im, 'FREE ESTIMATES', (X(2.0), Y(0.52)), 'anton', 0.11 * PPM, YEL, 0.86 * PPM); text(im, 'travel billed by the light-second', (X(2.0), Y(0.36)), 'bebas', 0.056 * PPM, CREAM, 0.86 * PPM)
    text(im, 'VAN 2', (X(2.98), Y(0.62)), 'anton', 0.10 * PPM, CREAM); text(im, '(VAN 1 IS STILL OUT THERE)', (X(2.98), Y(0.475)), 'bebas', 0.056 * PPM, CREAM, 0.6 * PPM)
    s = [(X(a), Y(b), X(a2), Y(b2)) for a, b, a2, b2 in ((1.38, 0.10, 1.38, 2.5), (2.52, 0.10, 2.52, 1.62), (1.38, 0.10, 2.52, 0.10), (-2.72, 0.0, -2.72, 2.5), (-4, 0.98, -2.72, 0.98), (-2.72, 0.985, 1.38, 0.985), (-2.72, 2.32, 1.38, 2.32), (2.52, 1.06, 4, 1.02))]; weather(im, 'Side' + ('R' if nose > 0 else 'L'), PPM, s, final=(4096, 1024)); return im
# ---------- the tail: 2.5 m wide and 2.5 m high ----------
def tail():
    im = Image.new('RGBA', (1280, 1280), (*CREAM, 255)); d = ImageDraw.Draw(im); P = 512; X = lambda m: 640 + m * P; Y = lambda z: 1280 - z * P; d.rectangle([0, Y(0.60), 1280, 1280], fill=(*NAVY, 255)); d.rectangle([0, Y(0.70), 1280, Y(0.60)], fill=(*RED, 255)); d.rectangle([0, Y(0.775), 1280, Y(0.74)], fill=(*YEL, 255))
    text(im, 'Contic Bros.', (X(-0.545), Y(1.42)), 'lob', 0.20 * P, NAVY, 0.92 * P); text(im, 'SPACE REPAIRS', (X(-0.545), Y(1.20)), 'slab', 0.085 * P, RED, 0.90 * P); text(im, "HOW'S MY DOCKING?", (X(0.545), Y(1.42)), 'anton', 0.095 * P, NAVY, 0.88 * P); text(im, '1-800-555-0187', (X(0.545), Y(1.27)), 'anton', 0.095 * P, RED, 0.8 * P)
    def sticker(t, c, w, h, bg, fg, rot, k='anton', sub=None):
        s = Image.new('RGBA', (int(w * P * 2), int(h * P * 2)), (*bg, 255)); q = ImageDraw.Draw(s); q.rectangle([5, 5, s.width - 6, s.height - 6], outline=(*fg, 255), width=4); text(s, t, (s.width / 2, s.height * (0.5 if not sub else 0.36)), k, s.height * (0.42 if not sub else 0.32), fg, s.width * 0.9); sub and text(s, sub, (s.width / 2, s.height * 0.74), 'bebas', s.height * 0.17, fg, s.width * 0.9); s = s.rotate(rot, Image.BICUBIC, expand=True).resize((int(s.width * 0.5 * (1 + abs(rot) * 0.005)), int(s.height * 0.5 * (1 + abs(rot) * 0.02)))) if rot else s.resize((s.width // 2, s.height // 2), Image.LANCZOS); im.alpha_composite(s, (round(X(c[0]) - s.width / 2), round(Y(c[1]) - s.height / 2)))
    sticker('MY OTHER SHIP IS A BATTLESHIP', (-0.56, 0.97), 0.80, 0.15, RED, CREAM, 2); sticker("I'D RATHER BE WELDING", (0.36, 0.955), 0.52, 0.13, YEL, INK, -3); sticker('HONK IF YOU HEAR ME', (0.88, 0.95), 0.44, 0.15, CREAM, NAVY, 3, sub='(you are in space)')
    text(im, 'CAUTION: BROTHERS MAY SWING WIDE', (X(0), Y(0.50)), 'anton', 0.075 * P, YEL, 1.95 * P); text(im, 'NO WRENCH IS LEFT IN THIS VAN OVERNIGHT. IT IS ALWAYS NIGHT.', (X(-0.2), Y(0.365)), 'bebas', 0.066 * P, CREAM, 1.62 * P)
    dust = np.zeros((1280, 1280), 'f4'); yy, xx = np.mgrid[0:1280, 0:1280]; dust += 0.52 * np.exp(-(((xx - X(-0.55)) / 260) ** 2 + ((yy - Y(1.90)) / 150) ** 4)); L = Image.new('RGBA', (1280, 1280), (0, 0, 0, 0)); text(L, 'WASH ME', (X(-0.55), Y(1.90)), 'hand', 0.2 * P, (255, 255, 255), 0.8 * P, stroke=2, rot=5); m = np.array(L)[..., 3].astype('f4') / 255
    s = [(X(0), 0, X(0), Y(0.10)), (X(-1.09), Y(2.2), X(-1.09), Y(0.10)), (X(1.09), Y(2.2), X(1.09), Y(0.10)), (X(-1.09), Y(2.2), X(1.09), Y(2.2)), (X(-1.09), Y(0.10), X(1.09), Y(0.10))]; weather(im, 'Tail', P, s, wash=(dust, m * 0.95), final=(1024, 1024))
def small():   # one picture of small signs: licence plate, mirror, hazard stripes, mud flap
    im = Image.new('RGBA', (1024, 1024), (*INK, 255)); d = ImageDraw.Draw(im); d.rounded_rectangle([12, 12, 756, 372], 34, fill=(*CREAM, 255)); d.rounded_rectangle([28, 28, 740, 356], 26, outline=(*NAVY, 255), width=8); text(im, 'SHILO STATION', (384, 78), 'anton', 42, RED, 600); text(im, 'LEAKY 1', (384, 197), 'anton', 128, NAVY, 640); text(im, 'THE LOW GRAVITY STATE', (384, 315), 'bebas', 42, NAVY, 600)
    text(im, 'BROTHERS IN MIRROR MAY BE', (512, 430), 'bebas', 36, CREAM, 900); text(im, 'ANGRIER THAN THEY APPEAR', (512, 485), 'bebas', 36, CREAM, 900)
    for i in range(-3, 24): d.polygon([(i * 100, 700), (i * 100 + 50, 700), (i * 100 + 150, 560), (i * 100 + 100, 560)], fill=(*YEL, 255))
    d.rectangle([0, 720, 1023, 1023], fill=(*INK, 255)); text(im, 'KEEP BACK 200 KM', (512, 800), 'anton', 80, YEL, 900); text(im, 'TOOLS FLOAT', (512, 930), 'anton', 80, CREAM, 900); weather(im, 'Signs', 1500, low=0.0)
def tag(n, t):   # the brothers' own plates, under the sign
    im = Image.new('RGBA', (1024, 242), (*(NAVY if n == 1 else RED), 255)); ImageDraw.Draw(im).rectangle([12, 12, 1011, 229], outline=(*CREAM, 255), width=8); text(im, t, (512, 121), 'anton', 104, CREAM, 900); weather(im.resize((1024, 256)), f'Tag{n}', 4000, low=0.0)
def front():   # the nose seen from ahead, 2.5 m wide and high; the name reads right in the mirror of whoever flies in front
    im = Image.new('RGBA', (1280, 1280), (*CREAM, 255)); d = ImageDraw.Draw(im); P = 512; Y = lambda z: 1280 - z * P; d.rectangle([0, Y(0.78), 1280, 1280], fill=(*NAVY, 255)); d.rectangle([0, Y(0.86), 1280, Y(0.78)], fill=(*RED, 255)); d.rectangle([0, Y(0.93), 1280, Y(0.90)], fill=(*YEL, 255)); L = Image.new('RGBA', (1280, 1280), (0, 0, 0, 0)); text(L, 'CONTIC BROS.', (640, Y(1.262)), 'anton', 0.105 * P, NAVY, 1.4 * P); im.alpha_composite(L.transpose(Image.FLIP_LEFT_RIGHT)); weather(im, 'Front', P, [(0, Y(1.02), 1280, Y(1.02))], final=(1024, 1024))
def roof(): im = Image.new('RGBA', (2048, 1024), (*CREAM, 255)); weather(im, 'Roof', 256, [(x, 0, x, 1024) for x in (300, 800, 1300, 1750)] + [(0, 512, 2048, 512)], low=0.0)
if __name__ == '__main__':
    badge(1024).save(f'{OUT}/Contic_Badge.png'); p = patch(); weather(p, 'Patch', 3000, low=0.05); side(1); side(-1); tail(); small(); front(); roof(); tag(1, 'BROTHER NO. 1'); tag(2, 'THE HANDSOME ONE')
