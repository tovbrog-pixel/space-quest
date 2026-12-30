"""python3 sheet.py <out dir> <ship> [samples]   three measured views with every part named, for the handover pack. Labels live in sheets.json, in the ship's own game coordinates."""
import sys, os, json, math, time
import numpy as np
from PIL import Image, ImageDraw, ImageFont
HERE = os.path.dirname(os.path.abspath(__file__)); OUT, SHIP = os.path.abspath(sys.argv[1]), sys.argv[2]; SPP = int(sys.argv[3]) if len(sys.argv) > 3 else 24; D = json.load(open(f'{HERE}/sheets.json'))[SHIP]
b2 = lambda p: np.array([p[0], -p[2], p[1]], float); VIEW = {v['id']: v for v in D['views']}
def frame(v):   # ortho frame: camera axis, right and up in Blender axes
    d, up = b2(v['dir']), b2(v['up']); return d, np.cross(d, up), up
def render():
    import bpy; from mathutils import Vector, Matrix
    bpy.ops.wm.open_mainfile(filepath=f'{OUT}/{SHIP}.blend'); sc = bpy.context.scene; r = next(o for o in bpy.data.objects if o.name == D['root']); inv = r.matrix_world.inverted()
    for o in bpy.data.objects:
        if o.parent is None: o.matrix_world = inv @ o.matrix_world
    [setattr(n, 'samples', 1) for m in bpy.data.materials if m.use_nodes for n in m.node_tree.nodes if n.type == 'AMBIENT_OCCLUSION']   # one ray is enough: many passes and the denoiser smooth it
    bpy.context.view_layer.update(); P = [np.array(r.matrix_world.inverted() @ o.matrix_world @ Vector(c)) for o in r.children if o.type == 'MESH' and 'lamp' not in o.name for c in o.bound_box]; lo, hi = np.min(P, 0), np.max(P, 0); json.dump({'size': (hi - lo).tolist(), 'lo': lo.tolist(), 'hi': hi.tolist()}, open(f'{OUT}/{SHIP}.size.json', 'w')); print('size', hi - lo)
    sc.render.engine = 'CYCLES'; c = sc.cycles; c.samples = SPP; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.05; c.use_denoising = True; c.max_bounces = 2; sc.render.film_transparent = True; w = bpy.data.worlds.new('Studio'); sc.world = w; w.use_nodes = True; bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (0.62, 0.68, 0.76, 1); bg.inputs[1].default_value = 0.75
    sun = bpy.data.lights.new('Key', 'SUN'); sun.energy = 3.4; sun.angle = 0.05; so = bpy.data.objects.new('Key', sun); sc.collection.objects.link(so); so.rotation_mode = 'QUATERNION'; cd = bpy.data.cameras.new('Sheet'); cd.type = 'ORTHO'; cd.clip_end = 1e5; co = bpy.data.objects.new('Sheet', cd); sc.collection.objects.link(co); sc.camera = co
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = 0.3; f = sc.render.image_settings; f.file_format = 'PNG'; f.color_mode = 'RGBA'
    for v in D['views']:
        d, rt, up = frame(v); s = v['w'] / v['px']; h = round(v['h'] / s); co.matrix_world = Matrix([[*(rt[i], up[i], -d[i]), 0] for i in range(3)] + [[0, 0, 0, 1]]); co.location = b2(v['at']) - d * D.get('back', 8000); cd.ortho_scale = max(v['w'], v['h']); cd.sensor_fit = 'AUTO'; sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = v['px'], h, 100
        so.rotation_quaternion = Vector(-d * 1.0 + up * 0.9 - rt * 0.7).to_track_quat('Z', 'Y'); sc.render.filepath = f'{OUT}/sheet_{SHIP}_{v["id"]}.png'; t0 = time.time(); bpy.ops.render.render(write_still=True); print('view', v['id'], f'{time.time() - t0:.0f} s', flush=True)
F = lambda n, b=False: ImageFont.truetype(f'/usr/share/fonts/truetype/liberation/LiberationSans-{"Bold" if b else "Regular"}.ttf', n)
def draw():
    W, H = D['page']; im = Image.new('RGB', (W, H), (17, 23, 31)); g = ImageDraw.Draw(im); INK, DIM, TEK = (232, 236, 240), (150, 163, 176), (94, 158, 232); boxes = []
    g.text((90, 66), D['title'], font=F(104, True), fill=INK); g.text((94, 190), D['sub'], font=F(46), fill=DIM); size = json.load(open(f'{OUT}/{SHIP}.size.json'))['size']
    for v in D['views']:
        a = Image.open(f'{OUT}/sheet_{SHIP}_{v["id"]}.png'); X, Y = v['xy']; im.paste(a, (X, Y), a); s = v['px'] / v['w']; d, rt, up = frame(v); at = b2(v['at']); pr = lambda p: (X + v['px'] / 2 + (b2(p) - at) @ rt * s, Y + a.height / 2 - (b2(p) - at) @ up * s)
        if os.environ.get('GRID'):   # working aid: game coordinates over the view
            import math as M_; st = 10 ** M_.floor(M_.log10(v['w'] / 4)); st *= 5 if v['w'] / st > 40 else 2 if v['w'] / st > 16 else 1; gx = np.array(v['at'], float); R_ = np.cross(np.array(v['dir'], float), np.array(v['up'], float)); U_ = np.array(v['up'], float)
            for ax_, nm in ((R_, 'v'), (U_, 'h')):
                k_ = int(np.abs(ax_).argmax()); half = (v['w'] if nm == 'v' else v['h']) / 2
                for q_ in range(M_.ceil((gx[k_] - half) / st), M_.floor((gx[k_] + half) / st) + 1):
                    p_ = gx.copy(); p_[k_] = q_ * st; e_, f_ = p_ + (U_ * v['h'] / 2 if nm == 'v' else -R_ * v['w'] / 2), p_ - (U_ * v['h'] / 2 if nm == 'v' else -R_ * v['w'] / 2); g.line([tuple(pr(e_)), tuple(pr(f_))], fill=(150, 90, 40), width=2); g.text(tuple(pr(e_)), f'{"xyz"[k_]}{q_ * st:g}', font=F(32), fill=(255, 190, 90))
        g.text((X, Y + v.get('ty', -20)), v['name'].upper(), font=F(38, True), fill=TEK)
        for side in ('up', 'down'):
            L = sorted([(pr(l[1]), l[0]) for l in v['labels'] if l[2] == side]); n = len(L)
            if not n: continue
            f = F(v.get('font', 36)); wd = [max(g.textlength(q, font=f) for q in t.split('\n')) for _, t in L]; x0, x1 = v.get('span', [X, X + v['px']]); xs = [min(max(p[0], x0 + w_ / 2), x1 - w_ / 2) for (p, _), w_ in zip(L, wd)]
            for _ in range(400):   # push neighbours apart until no two labels touch
                for i in range(n - 1):
                    need = (wd[i] + wd[i + 1]) / 2 + 34 - (xs[i + 1] - xs[i])
                    if need > 0: xs[i] -= need / 2; xs[i + 1] += need / 2
                xs = [min(max(x, x0 + w_ / 2), x1 - w_ / 2) for x, w_ in zip(xs, wd)]
            for ((px, py), t), x, w_ in zip(L, xs, wd):
                hh = 44 * (t.count('\n') + 1); ty = v['yu' if side == 'up' else 'yd']; y0 = ty - hh if side == 'up' else ty; ly = ty + 6 if side == 'up' else ty - 6; knee = ly + (26 if side == 'up' else -26); g.line([(x, ly), (x, knee), (px, py)], fill=TEK, width=3, joint='curve'); g.ellipse([px - 8, py - 8, px + 8, py + 8], fill=TEK, outline=INK, width=2); g.multiline_text((x, y0), t, font=f, fill=INK, anchor='ma', align='center', spacing=6); boxes.append((x - w_ / 2, y0, x + w_ / 2, y0 + hh, t))
        for p, q, t, off in v.get('dims', []):   # dimension lines
            (ax, ay), (bx, by) = pr(p), pr(q); 
            if abs(ax - bx) > abs(ay - by): ay = by = Y + off; g.line([(ax, ay), (bx, by)], fill=DIM, width=3); [g.line([(x, ay - 16), (x, ay + 16)], fill=DIM, width=3) for x in (ax, bx)]; tw = g.textlength(t, font=F(38, True)); c = (ax + bx) / 2; wide = abs(ax - bx) > tw + 60; wide and g.rectangle([c - tw / 2 - 14, ay - 24, c + tw / 2 + 14, ay + 24], fill=(17, 23, 31)); g.text((c, ay) if wide else (min(ax, bx), ay + 52), t, font=F(38, True), fill=INK, anchor='mm' if wide else 'lm')
            else: ax = bx = X + off; g.line([(ax, ay), (bx, by)], fill=DIM, width=3); [g.line([(ax - 16, y), (ax + 16, y)], fill=DIM, width=3) for y in (ay, by)]; g.text((ax + 22, (ay + by) / 2), t, font=F(38, True), fill=INK, anchor='lm')
        if v.get('bow'): (x, y), t = v['bow'][0], v['bow'][1]; s_ = v['bow'][2] if len(v['bow']) > 2 else 1; g.line([(x, y), (x + 150 * s_, y)], fill=TEK, width=8); g.polygon([(x + 190 * s_, y), (x + 140 * s_, y - 24), (x + 140 * s_, y + 24)], fill=TEK); g.text((x + 75 * s_, y - 26), t, font=F(36, True), fill=TEK, anchor='mb')
    x, y = D['spec']['xy']; g.text((x, y), D['spec']['title'].upper(), font=F(38, True), fill=TEK); y += 64
    for a, b in D['spec']['rows']:
        out = ['']; x2 = x + D['spec']['col']
        for wd_ in b.split(' '):   # wrap at the page edge
            if out[-1] and g.textlength((out[-1] + ' ' + wd_).split('\n')[-1], font=F(36)) > W - 90 - x2: out.append(wd_)
            else: out[-1] = (out[-1] + ' ' + wd_).strip(' ')
        b = '\n'.join(out); bb = g.multiline_textbbox((x2, y), b, font=F(36), spacing=8); boxes.append((*bb, b))
        g.text((x, y), a, font=F(36, True), fill=DIM); g.multiline_text((x + D['spec']['col'], y), b, font=F(36), fill=INK, spacing=8); y += 50 * (b.count('\n') + 1) + 12
    for i, a in enumerate(boxes):   # a sheet whose labels collide or leave the page is a fault
        for b in boxes[i + 1:]:
            if a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]: print('OVERLAP', a[4], '|', b[4])
        if a[0] < 0 or a[2] > W or a[1] < 0 or a[3] > H: print('OFF PAGE', a[4])
    im.save(f'{OUT}/{SHIP}_sheet.png'); print('sheet', SHIP)
if os.environ.get('POST') != '1': render()
draw()
