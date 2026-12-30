"""python3 board.py <out.png> <title> <sub> <picture=heading=line|line>...   options side by side, same angle and light"""
import sys
from PIL import Image, ImageDraw, ImageFont
F = lambda s, b=0: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf' % ('-Bold' if b else ''), s)
OUT, T, SUB = sys.argv[1:4]; C = [a.split('=') for a in sys.argv[4:]]; n = len(C); cols = 2 if n in (3, 4) else n; w, h, tx = 1180, 700, 170; rows = -(-n // cols); W = 40 + cols * (w + 30); H = 170 + rows * (h + tx + 20); im = Image.new('RGB', (W, H), (17, 23, 30)); d = ImageDraw.Draw(im); d.text((40, 28), T, font=F(52, 1), fill=(240, 243, 246)); d.text((40, 100), SUB, font=F(26), fill=(160, 172, 184))
for i, (p, hd, tt) in enumerate(C):
    x, y = 40 + (i % cols) * (w + 30), 160 + (i // cols) * (h + tx + 20); c = Image.new('RGBA', (w, h), (44, 52, 62, 255)); a = Image.open(p).convert('RGBA').resize((w, h), Image.LANCZOS); c.alpha_composite(a); im.paste(c.convert('RGB'), (x, y)); d.text((x, y + h + 12), hd, font=F(34, 1), fill=(120, 180, 245)); L = tt.split('|')
    for j, l in enumerate(L):
        if d.textlength(l, font=F(25)) > w: print('TOO WIDE', l)
        d.text((x, y + h + 62 + j * 36), l, font=F(25), fill=(214, 221, 228))
im.save(OUT)
