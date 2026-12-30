"""Painted metal in place of the web game's cloudy plate pictures, which read as stone (Tov, 30 Dec 2026).
python3 metal.py make <dir>                          the picture sets, 2,048 px and seamless: paint_*, bare_*, fit_*
python3 metal.py swap <dir> <in.glb> <out.glb>       a finished ship with the new sets and new sheen in every slot that used the old ones
paint: panels with seams, rivets, hatches, a slight buckle in each sheet, chips to bare metal, grime only along joints. bare: the same panels as dark bare plating. fit: machined parts."""
import sys, os, json, numpy as np
from scipy.ndimage import gaussian_filter as G
N = 2048
def blur(a, s): return G(a, s, mode='wrap')
def noise(rg, s, stretch=1.0): a = blur(rg.normal(size=(N, N)).astype('f4'), (s * stretch, s)); return a / a.std()
def panels(rg, lo, hi):
    """rectangles that fill the tile: x0, y0, x1, y1"""
    out, todo = [], [(0, 0, N, N)]
    while todo:
        x0, y0, x1, y1 = todo.pop(); w, h = x1 - x0, y1 - y0
        if max(w, h) <= hi and (max(w, h) < 2 * lo or rg.random() < 0.55): out.append((x0, y0, x1, y1)); continue
        if (w > h * rg.uniform(0.8, 1.5) and w >= 2 * lo) or h < 2 * lo: c = int(x0 + w * rg.uniform(0.35, 0.65)); todo += [(x0, y0, c, y1), (c, y0, x1, y1)]
        else: c = int(y0 + h * rg.uniform(0.35, 0.65)); todo += [(x0, y0, x1, c), (x0, c, x1, y1)]
    return out
def strakes(rg):
    """aircraft skin: long runs whose seams go straight through, and frames that line up across them. Staggered rectangles are how masons lay stone (30 Dec 2026)"""
    ys = [0, 330, 560, 1010, 1270, 1730, N]; frames = [0, 760, 1500, N]; out = []
    for i, (a, b) in enumerate(zip(ys, ys[1:])):
        xs = frames if i % 3 == 0 else [0, 1500, N] if i % 3 == 1 else [0, 760, N]
        out += [(x0, a, x1, b) for x0, x1 in zip(xs, xs[1:])]
    return out
def ramp(d, w): return np.clip(d / w, 0, 1)
def plates(seed=7):
    rg = np.random.default_rng(seed); P = strakes(rg); H = np.zeros((N, N), 'f4'); tone = np.ones((N, N, 3), 'f4'); rough = np.zeros((N, N), 'f4'); seam = np.zeros((N, N), 'f4'); chip = np.zeros((N, N), 'f4'); drip = np.zeros((N, N), 'f4'); yy, xx = np.mgrid[0:N, 0:N].astype('f4'); riv = np.zeros((N, N), 'f4')
    for x0, y0, x1, y1 in P:
        s = np.s_[y0:y1, x0:x1]; X, Y = xx[s], yy[s]; w, h = x1 - x0, y1 - y0; e = np.minimum(np.minimum(X - x0, x1 - 1 - X), np.minimum(Y - y0, y1 - 1 - Y)) + 0.5; H[s] = -3.2 * (1 - ramp(e - 0.6, 2.0)); seam[s] = np.exp(-e / 3.0)
        u, v = (X - x0) / w * 2 - 1, (Y - y0) / h * 2 - 1; H[s] += rg.uniform(-1, 1) * 3.0 * (1 - u ** 2) * (1 - v ** 2) + (u * rg.normal() * w + v * rg.normal() * h) * 0.0024   # each sheet buckles and leans a touch, so the sun slides over it
        k = rg.normal(0, 0.006) if rg.random() < 0.96 else rg.uniform(-0.03, -0.015); tone[s] *= (1 + k) * (1 + np.array([1, 0, -1]) * rg.normal(0, 0.006)); rough[s] = rg.normal(0, 0.045)
        if rg.random() < 0.7:   # rivets along the edge
            m, step = 9, rg.integers(17, 25); xs, ys = np.linspace(x0 + m, x1 - m, max(2, (w - 2 * m) // step)), np.linspace(y0 + m, y1 - m, max(2, (h - 2 * m) // step))
            for a, b in [(x, y) for x in xs for y in (y0 + m, y1 - m)] + [(x, y) for y in ys for x in (x0 + m, x1 - m)]: i, j = int(b), int(a); q = np.s_[i - 4:i + 5, j - 4:j + 5]; r = np.hypot(xx[q] - a, yy[q] - b); riv[q] = np.maximum(riv[q], np.sqrt(np.clip(1 - (r / 2.7) ** 2, 0, 1)))
        for _h in range(2):
            if min(w, h) < 200 or rg.random() > 0.55: continue   # an access hatch with rounded corners and four screws
            a, b = rg.integers(46, 100, 2); cx, cy = rg.integers(x0 + a // 2 + 24, x1 - a // 2 - 24), rg.integers(y0 + b // 2 + 24, y1 - b // 2 - 24); d = np.hypot(np.maximum(np.abs(X - cx) - a / 2 + 9, 0), np.maximum(np.abs(Y - cy) - b / 2 + 9, 0)) - 9; H[s] -= 2.4 * np.exp(-(d / 1.5) ** 2); H[s] += 0.9 * (d < 0); seam[s] = np.maximum(seam[s], 0.7 * np.exp(-np.abs(d) / 2.5)); tone[s] *= np.where(d < 0, 1 + rg.normal(0, 0.03), 1)[..., None]
            for i in (-1, 1):
                for j in (-1, 1): r = np.hypot(X - cx - i * (a / 2 - 9), Y - cy - j * (b / 2 - 9)); riv[s] = np.maximum(riv[s], 0.8 * np.sqrt(np.clip(1 - (r / 3.2) ** 2, 0, 1)))
        for _ in range(rg.poisson(5)):   # thin run-off below the top seam
            cx, L, wd = rg.uniform(x0 + 6, x1 - 6), rg.uniform(30, 170), rg.uniform(1.0, 3.2); drip[s] = np.maximum(drip[s], np.exp(-((X - cx) / wd) ** 2) * np.clip(1 - (Y - y0) / L, 0, 1) * rg.uniform(0.3, 1))
    f = noise(rg, 5); wear = np.clip(noise(rg, 26) - 0.9, 0, 1); chip = ((seam > 0.33) & (f * 0.6 + noise(rg, 2) * 0.5 > 1.25 - 0.9 * wear)).astype('f4'); chip = np.clip(blur(chip, 0.7) * 1.3, 0, 1); scr = np.zeros((N, N), 'f4')
    import cv2
    for _ in range(150): a, c = rg.uniform(0, np.pi), rg.uniform(0, N, 2); L = rg.uniform(20, 150); e = c + L * np.array([np.cos(a), np.sin(a)]); cv2.line(scr, tuple(int(x * 16) for x in c), tuple(int(x * 16) for x in e), float(rg.uniform(0.2, 0.8)), 1, cv2.LINE_AA, 4)
    grime = np.clip(seam * (0.55 + 0.3 * noise(rg, 40)), 0, 1); H += riv * 2.4 - chip * 0.5 - scr * 0.3; return H, tone, rough, seam, grime, np.clip(drip, 0, 1), chip, scr, riv, rg
def normal(H, k): gx, gy = (np.roll(H, -1, 1) - np.roll(H, 1, 1)) * k, (np.roll(H, 1, 0) - np.roll(H, -1, 0)) * k; n = np.dstack([-gx, -gy, np.ones_like(gx)]); return n / np.linalg.norm(n, axis=2, keepdims=True)
def make(D):
    from PIL import Image; os.makedirs(D, exist_ok=True); save = lambda n, a: Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype('u1')).save(f'{D}/{n}.png')
    H, tone, rough, seam, grime, drip, chip, scr, riv, rg = plates(); fine = noise(rg, 1.0) * 0.5 + noise(rg, 2.5) * 0.5; smear = noise(rg, 18, 3.0); bare = np.clip(chip + scr * 0.7, 0, 1); n = normal(H + blur(rg.normal(size=(N, N)).astype('f4'), 1.2) * 0.12, 0.34); save('paint_normal', n * 0.5 + 0.5)
    dirt = np.clip(0.17 * grime + 0.06 * drip, 0, 0.7); c = 0.955 * tone * (1 + 0.006 * fine)[..., None]; c = c * (1 - dirt[..., None] * np.array([0.52, 0.57, 0.62])); c = c * (1 - bare[..., None]) + bare[..., None] * np.array([0.80, 0.81, 0.83]); save('paint_colour', c)
    r = np.clip(0.31 + rough + 0.035 * smear + 0.02 * fine + 0.32 * dirt, 0.24, 0.9) * (1 - bare) + bare * 0.30; m = 0.16 + 0.84 * bare - 0.08 * dirt; save('paint_orm', np.dstack([1 - 0.55 * seam ** 2, r, m]))
    r = np.clip(0.44 + 1.3 * rough + 0.05 * smear + 0.03 * fine + 0.30 * dirt, 0.26, 0.9) * (1 - bare) + bare * 0.27; m = np.clip(0.78 + 0.22 * bare - 0.45 * dirt, 0, 1); save('bare_orm', np.dstack([1 - 0.55 * seam ** 2, r, m]))
    rg = np.random.default_rng(3); P = panels(rg, 260, 900); H = np.zeros((N, N), 'f4'); t = np.ones((N, N), 'f4'); yy, xx = np.mgrid[0:N, 0:N].astype('f4')   # machined parts: long brushing, few joints
    for x0, y0, x1, y1 in P: s = np.s_[y0:y1, x0:x1]; e = np.minimum(np.minimum(xx[s] - x0, x1 - 1 - xx[s]), np.minimum(yy[s] - y0, y1 - 1 - yy[s])) + 0.5; H[s] = -4 * (1 - ramp(e - 1, 3)); t[s] = 1 + rg.normal(0, 0.05)
    br = blur(rg.normal(size=(N, N)).astype('f4'), (0.6, 40)); br /= br.std(); g = np.exp(H / 1.2) * 0; oil = np.clip(noise(rg, 45) - 0.8, 0, 1.2); save('fit_normal', normal(H + br * 0.10, 0.34) * 0.5 + 0.5); save('fit_colour', np.repeat((0.93 * t * (1 + 0.02 * br) * (1 - 0.30 * oil) * (1 + H * 0.10))[..., None], 3, 2)); save('fit_orm', np.dstack([1 + H * 0.12, np.clip(0.36 + 0.04 * br + 0.25 * oil, 0.2, 0.85), np.clip(0.92 - 0.35 * oil, 0, 1)]))
PAINT, NAVY = (0.52, 0.55, 0.605), (0.060, 0.072, 0.092)   # white satin and blue-black, linear. Set from Unreal: 0.40, 0.425, 0.455 came out beige there (30 Dec 2026)
SETS = dict(plate_normal='paint_normal', plate_shade='paint_colour', plate_orm='paint_orm', hull_normal='fit_normal', hull_shade='fit_colour', hull_orm='fit_orm')
def swap(D, src, dst):
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'concepts')); import gidon_paint as GP
    j, B = GP.read(src); at = {}
    for i, im in enumerate(j['images']):
        k = im.get('name', '').split('.')[0]
        if k in SETS: im.update(name=SETS[k], mimeType='image/png', bufferView=GP.view(j, B, open(f'{D}/{SETS[k]}.png', 'rb').read())); at[k] = i
    if 'plate_orm' in at: j['images'].append(dict(name='bare_orm', mimeType='image/png', bufferView=GP.view(j, B, open(f'{D}/bare_orm.png', 'rb').read()))); q = dict(j['textures'][next(i for i, t in enumerate(j['textures']) if t['source'] == at['plate_orm'])]); q['source'] = len(j['images']) - 1; j['textures'].append(q); bare = len(j['textures']) - 1
    inv = {v: k for k, v in at.items()}; n = 0
    for m in j['materials']:
        p = m.get('pbrMetallicRoughness', {}); t = p.get('metallicRoughnessTexture'); k = t and inv.get(j['textures'][t['index']]['source'])
        if not k: continue
        n += 1; p['metallicFactor'] = 1.0; p['roughnessFactor'] = 1.0; m['normalTexture']['scale'] = 1.0; name = m['name'].lower(); c = np.array(p['baseColorFactor'][:3])
        if k == 'plate_orm' and any(x in name for x in ('dark', 'worn', 'under', 'gun', 'steel')): t['index'] = bare
        if k == 'plate_orm' and (c.max() > 0.25 or name == 'fpa') and np.ptp(c) / c.max() < 0.42 and 'rust' not in name and 'yel' not in name: g = c.mean(); c = g + (c - g) * 0.2; c *= 1.35 if name == 'fpa' else 1.10   # clean ivory: the yellow cast is what made it sandstone
        if t['index'] == (bare if 'plate_orm' in at else -1): c = np.minimum(c * 1.45, 0.9)   # bare plating shows only what it mirrors, so it starts lighter
        if name.endswith(('_hulla', '_hullb', '_hullc')): c = np.array(PAINT) * dict(a=1.0, b=0.985, c=1.012)[name[-1]]   # one paint: three greys side by side read as a castle wall (Tov, 30 Dec 2026)
        if name.endswith(('_dark', '_darkb')): c = np.array(NAVY) * (0.96 if name[-1] == 'b' else 1)
        if name.endswith('_hangar'): c = np.array([0.30, 0.335, 0.37])   # painted steel: plain mid grey walls read as poured concrete in Unreal (30 Dec 2026)
        if name.endswith('under'): c = np.array([0.125, 0.128, 0.13])   # the skin below the plates: nearly black joints read as mortar between bricks
        p['baseColorFactor'] = [*[float(x) for x in c], 1]
    GP.compact(j, B, dst); print(os.path.basename(dst), n, 'slots in new metal', os.path.getsize(dst) // 1000000, 'MB')
if __name__ == '__main__': make(sys.argv[2]) if sys.argv[1] == 'make' else swap(*sys.argv[2:5])
