"""What is painted on the coveralls of coverall.py: yoke, seams, reflecting bands, back print, name, rank, wear and oil. crewlight.py calls it with a place on the body for every point of the picture,
so nothing depends on how the cloth is unfolded, and every distance version shows it."""
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFont
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
DARK, PALE, GOLD, SILVER = (38, 41, 47), (216, 210, 196), (214, 164, 66), (186, 192, 196)
# rank mark, back print, name on the chest, how dirty the work is
LOOK = dict(BayA=('deck2', 'FLIGHT DECK', 'PERETZ', 1.), BayB=('deck1', 'FLIGHT DECK', 'TESFAYE', .8), BayC=('deck2', 'FLIGHT DECK', 'CHEN', .6), BayD=('deck1', 'FLIGHT DECK', 'MIZRAHI', .8), BayE=('deck3', 'FLIGHT DECK', 'SHAPIRO', 1.), BayF=('deck2', 'FLIGHT DECK', 'ADDIS', .6),
            BayChief=('chief', 'CREW CHIEF', 'MENGISTU', .6), BayRating=('deck2', 'FLIGHT DECK', 'KAPLAN', .4), BayOfficer=('officer3', 'DECK OFFICER', 'LEVI', .15), BayJunior=('officer1', 'DECK OFFICER', 'TOLEDANO', .15))


def text(s, w, h, tall, spacing=1.0):
    """White letters on black, w x h, as wide as they fit."""
    im = Image.new('L', (w, h)); d = ImageDraw.Draw(im); f = ImageFont.truetype(FONT, int(h * tall)); b = d.textbbox((0, 0), s, font=f); t = Image.new('L', (b[2] - b[0] + 4, b[3] - b[1] + 4)); ImageDraw.Draw(t).text((2 - b[0], 2 - b[1]), s, font=f, fill=255)
    k = min(1.0, w * .94 / t.width); t = t.resize((int(t.width * k), t.height), Image.LANCZOS); im.paste(t, ((w - t.width) // 2, (h - t.height) // 2)); return np.asarray(im, 'f4') / 255


def rank(kind, n=512):
    """RGBA 0 to 1: a dark patch with a pale edge and the mark. Ratings wear chevrons, the chief three, an arc and a star, officers bars."""
    im = Image.new('RGBA', (n, n)); d = ImageDraw.Draw(im); ink = GOLD if kind[0] in 'oc' else PALE; d.rounded_rectangle((6, 6, n - 7, n - 7), 60, fill=(*DARK, 255), outline=(*ink, 255), width=14)
    if kind.startswith('officer'):
        k = int(kind[-1]); [d.rectangle((90, n / 2 + (i - (k - 1) / 2) * 110 - 32, n - 90, n / 2 + (i - (k - 1) / 2) * 110 + 32), fill=ink) for i in range(k)]
    else:
        k = 3 if kind == 'chief' else int(kind[-1]); top = n / 2 - (k - 1) * 44 - (20 if kind != 'chief' else -60)
        for i in range(k): y = top + i * 88; d.polygon([(90, y + 110), (n / 2, y - 20), (n - 90, y + 110), (n - 90, y + 58), (n / 2, y - 72), (90, y + 58)], fill=ink)
        if kind == 'chief': c = (n / 2, 112); d.polygon([(c[0] + (62 if j % 2 == 0 else 26) * math.sin(j * math.pi / 5), c[1] - (62 if j % 2 == 0 else 26) * math.cos(j * math.pi / 5)) for j in range(10)], fill=ink)
    return np.asarray(im, 'f4') / 255


def at(pic, u, v):   # u, v 0 to 1, v up
    h, w = pic.shape[:2]; return pic[np.clip(((1 - v) * h).astype(int), 0, h - 1), np.clip((u * w).astype(int), 0, w - 1)]


def noise(P, size, seed):
    """Smooth noise in space, -1 to 1."""
    r = np.random.default_rng(seed); T = r.uniform(-1, 1, (32, 32, 32)).astype('f4'); q = P / size + 100; i = np.floor(q).astype(int); f = q - i; f = f * f * (3 - 2 * f); res = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): res = res + T[(i[:, 0] + a) % 32, (i[:, 1] + b) % 32, (i[:, 2] + c) % 32] * (f[:, 0] if a else 1 - f[:, 0]) * (f[:, 1] if b else 1 - f[:, 1]) * (f[:, 2] if c else 1 - f[:, 2])
    return res


def paint(name, col, P, arm, cloth, joints, sew):
    """col is changed in place; returns the points painted and how rough they are. P: place at rest, arm: share of the arm bones, cloth: where the coverall is, sew: where cloth is sewn on top, such as pockets."""
    mark, job, who, dirt = LOOK[name]; seed = sum(map(ord, name)); k = np.nonzero(cloth.ravel())[0]; C = col.reshape(-1, 3); c = C[k] * 255; p = P.reshape(-1, 3)[k]; a = arm.ravel()[k]; top = sew.ravel()[k]; x, y, z = p.T; ay = np.abs(y); sleeve = a > .5; leg = (z < .985) & ~sleeve; trunk = ~sleeve & ~leg; rough = np.full(len(k), .86, 'f4')
    soft = lambda d, w=.0008: np.clip(.5 - d / (2 * w), 0, 1)   # 1 inside
    def lay(m, colour, r=None): nonlocal c, rough; c = c * (1 - m[:, None]) + np.array(colour, 'f4') * m[:, None]; rough = rough if r is None else rough * (1 - m) + r * m
    el, sh = joints['ForeL'], joints['UpperL']; night = mark.startswith('officer'); trim = (24, 29, 42) if night else DARK
    # darker panels: a yoke over the shoulders, the sides of the trunk, the elbows
    edge = np.where(x > 0, 1.283, 1.243) - .25 * np.clip(ay - .10, 0, .10); yoke = soft(edge - z) * ~leg; lay(yoke, trim); lay(soft(np.abs(z - edge + .0032) - .0017) * ~leg, PALE)
    flank = soft(np.maximum(np.abs(x + .01) - .034, z - 1.19)) * trunk * (ay > .09) * ~top; lay(flank, trim)
    lay(soft(np.hypot((z - el[2]) / .065, (x + .045) / .042) - 1, .02) * sleeve * (x < el[0] + .005), trim)
    # seams: a dark line and a row of stitches beside it
    def seam(d, on): lay(soft(np.abs(d) - .0011) * on * ~top, c * .45); lay(soft(np.abs(np.abs(d) - .0045) - .0005) * ((z * 250 % 1) < .6) * on * ~top * .55, c * .55 + 70)
    mid = joints['ThighL'][1]; seam(y, trunk & (x < 0)); seam(y, leg & (z > .80)); seam(x + .005, leg & (ay > mid)); seam(x + .005, leg & (ay < mid) & (z < .80)); seam(x - .012, sleeve & (ay > sh[1] + .01) & False); seam(z - el[2] - .10, sleeve & False)
    # reflecting bands on the sleeves and below the knees
    for z0, on in ((1.088, sleeve), (.318, leg)): lay(soft(np.abs(z - z0) - .0205) * on, trim); lay(soft(np.abs(z - z0) - .0155) * on, SILVER, .32)
    # wear: bleached where cloth rubs, darker where hands and floors reach, oil
    w = noise(p, .11, seed) * .5 + noise(p, .035, seed + 1) * .35; fine = noise(p, .0035, seed + 2); light = .05 * w + .035 * fine; c *= (1 + light)[:, None]
    rub = np.exp(-((z - .49) / .10) ** 2) * leg * (x > .0) + .7 * np.exp(-((z - .74) / .09) ** 2) * leg * (x > .03) + .5 * np.exp(-((z - el[2]) / .07) ** 2) * sleeve; lay(np.clip(rub * (.16 + .2 * w), 0, .3) * (.5 + dirt / 2), c * .8 + 52)
    low = np.clip((.24 - z) / .2, 0, 1) * leg + np.clip((joints['HandL'][2] + .10 - z) / .10, 0, 1) * sleeve * .8 + .6 * np.exp(-((z - .80) / .06) ** 2) * leg * np.clip((ay - .07) / .07, 0, 1); lay(np.clip(low * (.55 + .5 * w) * dirt * .6, 0, .7), (52, 44, 37))
    wipe = np.clip(np.exp(-((z - .72) / .11) ** 2) * leg * np.clip((ay - .03) / .05, 0, 1) * (x > -.02) + np.exp(-((z - .90) / .06) ** 2) * sleeve + .8 * np.exp(-((z - 1.08) / .07) ** 2) * trunk * (x > 0), 0, 1)   # hands get wiped on thighs, and forearms and belly lean on machines
    smear = np.clip(noise(p * [1, 1, .45], .045, seed + 5) + .5 * noise(p * [1, 1, .3], .013, seed + 6) + .15, 0, 1); lay(wipe * smear * dirt * .55, (46, 39, 33)); spot = np.clip((noise(p, .030, seed + 7) - .80) * 9, 0, 1) * (z < 1.2) * dirt; lay(spot * .6, (40, 34, 29)); rough -= (wipe * smear + spot) * .2 * dirt
    # creases, drawn into the colour because the game's crew material has no relief
    for S, on in ((1, y > 0), (-1, y < 0)):
        for j, g, span in (('ForeL', sleeve, .085), ('CalfL', leg, .10)):
            J = joints[j]; h = z - J[2]; t = np.arctan2(y - S * J[1], x - J[0]); f = np.sin(h * 2 * math.pi / .034 + 1.6 * np.sin(t + seed + S) + 6 * noise(p, .06, seed + 9)); lay(np.clip(f - .35, 0, 1) * np.exp(-(h / span) ** 2) * on * g * .34, c * .55)
    f = np.sin(z * 2 * math.pi / .030 + 7 * noise(p * [1, 1, .6], .07, seed + 8)); lay(np.clip(f - .4, 0, 1) * (np.exp(-((z - 1.03) / .035) ** 2) * trunk + np.exp(-((z - .13) / .05) ** 2) * leg) * .32, c * .55)
    # belt, knee pads and zip once more, flat, for the far versions that have no such pieces
    lay(soft(np.abs(z - .992) - .022) * ~sleeve * ~top, (42, 44, 46)); lay(soft(np.maximum(np.abs(ay - .5 * (joints['CalfL'][1] + joints['ThighL'][1])) - .050, np.abs(z - .49) - .083)) * leg * (x > 0) * ~top, DARK); lay(soft(np.maximum(np.abs(y) - .008, np.abs(z - 1.147) - .135)) * trunk * (x > .03) * ~top, DARK)
    # marks
    big = text('SHILO', 1200, 260, .92); small = text(job, 1200, 150, .86); back = trunk & (x < -.02)
    for pic, z0, h, wide in ((big, 1.160, .052, .215), (small, 1.118, .027, .215)): u, v = .5 - y / wide, (z - z0) / h; lay(at(pic, u, v) * back * (u > 0) * (u < 1) * (v > 0) * (v < 1) * (.9 + .1 * w), PALE)
    def tag(pic, u, v, on):
        on = on & (u > 0) & (u < 1) & (v > 0) & (v < 1); q = at(pic, u, v); lay(q[:, 3] * on, q[:, :3] * 255, .7)
    strip = np.dstack([np.full((120, 560, 3), np.array(trim) / 255, 'f4'), np.ones((120, 560), 'f4')]); t = text(who, 560, 120, .7); strip[..., :3] += t[..., None] * (np.array(PALE) / 255 - strip[..., :3]); front = trunk & (x > .03); tag(strip, (y + .124) / .074, (z - 1.2475) / .017, front)
    pic = rank(mark); tag(pic, (y - .0665) / .040, (z - 1.2465) / .040, front)
    for S in (1, -1): tag(pic, .5 - S * (x - sh[0] * .5 - el[0] * .5) / .062, (z - 1.135) / .062, sleeve & (y * S > sh[1] - .005))
    C[k] = np.clip(c, 0, 255) / 255; return k, rough
