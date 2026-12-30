"""python3 vrsister.py <SM_Zevulun_HD.glb> <out dir>   the sister freighters Zevulun 72 and 73: the same hull with the container colours moved round and her own number on the side"""
import sys, os, io, json, copy, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, 'concepts')]; import gidon_paint as GP
from PIL import Image, ImageDraw, ImageFont
FONT = '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'; ROUND = ('fpYel', 'fpBlu', 'fpRed')
for ship, number, step in (('Freighter_B', '72', 1), ('Freighter_C', '73', 2)):
    j, B = GP.read(sys.argv[1]); B = bytearray(B); names = [m['name'] for m in j['materials']]; at = [names.index(k) for k in ROUND]; P = j['meshes'][0]['primitives']; go = {a: at[(i + step) % 3] for i, a in enumerate(at)}
    for p in P: p['material'] = go.get(p['material'], p['material'])
    m = j['materials'][names.index('Freighter_decal8')]; m['name'] = f'{ship}_decal8'; i = j['images'][j['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]; v = j['bufferViews'][i['bufferView']]
    im = np.array(Image.open(io.BytesIO(bytes(B[v.get('byteOffset', 0):][:v['byteLength']]))).convert('RGBA')); a = im[..., 3] > 128; cols = np.where(a.any(0))[0]; gap = np.where(np.diff(cols) > 12)[0]; x0 = cols[gap[-1] + 1]; x1 = cols[-1]; rows = np.where(a[:, x0:x1 + 1].any(1))[0]; ink = np.median(im[a][:, :3], axis=0).astype(int); high = rows[-1] - rows[0] + 1
    s = high; f = ImageFont.truetype(FONT, s)
    while f.getbbox('7')[3] - f.getbbox('7')[1] < high: s += 1; f = ImageFont.truetype(FONT, s)
    im[:, x0 - 4:, 3] = 0; new = Image.new('L', (im.shape[1], im.shape[0]), 0); b = f.getbbox(number); ImageDraw.Draw(new).text((x0 - b[0], rows[0] - b[1]), number, 255, font=f); new = np.array(new); t = new > 0; im[t, :3] = ink; im[t, 3] = new[t]
    out = io.BytesIO(); Image.fromarray(im).save(out, 'PNG'); i.update(name=f'{ship.lower()}_decal8', bufferView=GP.view(j, B, out.getvalue()))
    n = f'SM_{ship}_HD'; j['nodes'] = [dict(name=n, mesh=0)]; j['scenes'] = [dict(nodes=[0])]; j['meshes'][0]['name'] = n; GP.write(f'{sys.argv[2]}/{n}.glb', j, B); print(n, number, 'digits', high, 'px')
