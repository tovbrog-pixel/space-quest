"""python3 farsheet.py <far dir> <out.png> <title> <zoom> <cell px> <km,km,...> <label=model=view>...   what each ship covers in a Quest 3S (20 pixels per degree), enlarged"""
import os; os.environ['OPENCV_IO_ENABLE_OPENEXR'] = '1'
import exr, sys, json, math, numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
D, OUT, TITLE, Z, CW = *sys.argv[1:4], int(sys.argv[4]), int(sys.argv[5]); KM = [float(x) for x in sys.argv[6].split(',')]; CH = int(CW * 0.62); PPD = 20
F = lambda s, b=0: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf' % ('-Bold' if b else ''), s)
rows = [a.split('=') for a in sys.argv[7:]]; LW = 420; cw, ch = CW * Z, CH * Z; W = LW + (cw + 14) * len(KM) + 30; Hh = 200 + (ch + 14) * len(rows) + 80; im = Image.new('RGB', (W, Hh), (17, 23, 30)); dr = ImageDraw.Draw(im)
dr.text((30, 26), TITLE, font=F(44, 1), fill=(240, 243, 246)); dr.text((30, 88), f'Each cell is a patch of the Quest 3S picture at 20 pixels per degree, enlarged {Z} times. One block is one headset pixel.', font=F(23), fill=(160, 172, 184))
for i, k in enumerate(KM): dr.text((LW + i * (cw + 14) + 8, 146), f'{k:g} km', font=F(32, 1), fill=(120, 180, 245))
for j, (lab, mod, view) in enumerate(rows):
    y = 196 + j * (ch + 14); a = exr.read(os.path.abspath(f'{D}/{mod}_{view}.exr')); span = json.load(open(f'{D}/{mod}.json')); a[..., :3] = np.minimum(a[..., :3], 6)
    for q, t in enumerate(lab.split('|')): dr.text((30, y + ch // 2 - 40 + q * 38), t, font=F(30 if q == 0 else 23, q == 0), fill=(240, 243, 246) if q == 0 else (160, 172, 184))
    for i, k in enumerate(KM):
        n = 2 * math.degrees(math.atan(span / 2 / (k * 1000))) * PPD; sub = 8; m = max(1, round(n * sub)); s = cv2.resize(a, (m, m), interpolation=cv2.INTER_AREA if m < 512 else cv2.INTER_LINEAR); big = np.zeros((CH * sub, CW * sub, 4), 'f4'); big[..., :3] = 0.0035; big[..., 3] = 0
        oy, ox = (CH * sub - m) // 2 + 3, (CW * sub - m) // 2 + 3; y0, x0, y1, x1 = max(0, oy), max(0, ox), min(CH * sub, oy + m), min(CW * sub, ox + m); p = s[y0 - oy:y1 - oy, x0 - ox:x1 - ox]; big[y0:y1, x0:x1, :3] = p[..., :3] + big[y0:y1, x0:x1, :3] * (1 - p[..., 3:]); g = cv2.resize(big[..., :3], (CW, CH), interpolation=cv2.INTER_AREA) * 1.15; g = np.clip(g, 0, 1); g = np.where(g <= .0031308, g * 12.92, 1.055 * np.maximum(g, 1e-9) ** (1 / 2.4) - .055); g = cv2.resize((g * 255).astype('u1'), (cw, ch), interpolation=cv2.INTER_NEAREST); im.paste(Image.fromarray(g[..., ::-1]), (LW + i * (cw + 14), y))
im.save(OUT)
