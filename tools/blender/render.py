"""Step 3: python3 render.py <export dir> <out dir> <shot> [scale] [samples]   renders one shot of shots.json, then finish() lays it over the game's own planet and sky"""
import sys, os, json, math, time
os.environ['OPENCV_IO_ENABLE_OPENEXR'] = '1'; import numpy as np, cv2
HERE = os.path.dirname(os.path.abspath(__file__)); SRC, OUT, SHOT = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2]), sys.argv[3]; SCALE = float(sys.argv[4]) if len(sys.argv) > 4 else 1.0; SPP = int(sys.argv[5]) if len(sys.argv) > 5 else 96
J = json.load(open(f'{HERE}/shots.json')); S = next(s for s in J['shots'] if s['name'] == SHOT); W, H = round(J['w'] * SCALE), round(J['h'] * SCALE); b2 = lambda p: (p[0], -p[2], p[1])
FACES = [('px', (1, 0, 0), (0, 1, 0)), ('nx', (-1, 0, 0), (0, 1, 0)), ('py', (0, 1, 0), (0, 0, 1)), ('ny', (0, -1, 0), (0, 0, -1)), ('pz', (0, 0, 1), (0, 1, 0)), ('nz', (0, 0, -1), (0, 1, 0))]
def equirect(ship, w=2048):
    h = w // 2; u, v = np.meshgrid((np.arange(w) + 0.5) / w, 1 - (np.arange(h) + 0.5) / h); ph, th = -(u - 0.5) * 2 * math.pi, (v - 0.5) * math.pi; D = np.dstack([np.cos(th) * np.cos(ph), np.sin(th), -np.cos(th) * np.sin(ph)]); out = np.zeros((h, w, 3), 'f4')
    for f, d, up in FACES:
        im = np.fromfile(f'{SRC}/sky_{ship}_{f}.f32', 'f4').reshape(768, 768, 3); r = np.cross(d, up); z = D @ np.array(d, float); ok = z >= np.abs(D).max(2) - 1e-6; x, y = D @ r / np.maximum(z, 1e-6), D @ np.array(up, float) / np.maximum(z, 1e-6)
        s = cv2.remap(im, ((x + 1) * 384 - 0.5).astype('f4'), ((1 - y) * 384 - 0.5).astype('f4'), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE); out[ok] = s[ok]
    return np.minimum(out, 1.2)   # the star itself comes from the sun lamp
def render():
    import bpy; from mathutils import Vector
    bpy.ops.wm.open_mainfile(filepath=f'{OUT}/{S["ship"]}.blend'); sc = bpy.context.scene; [setattr(n, 'samples', 1) for m in bpy.data.materials if m.use_nodes for n in m.node_tree.nodes if n.type == 'AMBIENT_OCCLUSION']; sc.render.engine = 'CYCLES'; c = sc.cycles; c.samples = SPP; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.035; c.use_denoising = True; c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    if S.get('place'):   # x, y, z in game metres and a turn about the vertical
        from mathutils import Matrix; r = next(o for o in bpy.data.objects if o.parent is None); x, y, z, a = S['place']; r.matrix_world = Matrix.Translation(b2((x, y, z))) @ Matrix.Rotation(a, 4, 'Z')
    if S.get('ground'): sys.path.insert(0, HERE); import moonground; moonground.ground(bpy, sc)
    c.max_bounces = 5; c.diffuse_bounces = 3; c.glossy_bounces = 3; c.transmission_bounces = 2; c.transparent_max_bounces = 6; c.sample_clamp_indirect = 4; c.caustics_reflective = c.caustics_refractive = False; c.use_light_tree = True
    sc.render.film_transparent = True; sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = W, H, 100; sc.render.use_persistent_data = False; sc.render.threads_mode = 'FIXED'; sc.render.threads = int(os.environ.get('THREADS', os.cpu_count()))
    e = equirect(S.get('env', S['ship'])); im = bpy.data.images.new('env', e.shape[1], e.shape[0], float_buffer=True, alpha=False); im.colorspace_settings.name = 'Linear Rec.709'; im.pixels.foreach_set(np.dstack([e, np.ones(e.shape[:2], 'f4')])[::-1].astype('f4').ravel()); im.pack()
    w = sc.world or bpy.data.worlds.new('Space'); sc.world = w; w.use_nodes = True; nt = w.node_tree; t = nt.nodes.new('ShaderNodeTexEnvironment'); t.image = im; bg = next(n for n in nt.nodes if n.type == 'BACKGROUND'); nt.links.new(t.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = S.get('fill', 1.5)
    sun = bpy.data.lights.new('Star', 'SUN'); sun.energy = 4.4; sun.color = (1, 0.96, 0.905); sun.angle = math.radians(0.6); so = bpy.data.objects.new('Star', sun); sc.collection.objects.link(so); so.rotation_mode = 'QUATERNION'; so.rotation_quaternion = Vector(b2(S.get('sun', (0.55, 0.38, 0.74)))).to_track_quat('Z', 'Y')
    cd = bpy.data.cameras.new(SHOT); cd.sensor_fit = 'VERTICAL'; cd.angle = math.radians(S['fov']); cd.clip_start = 0.1; cd.clip_end = 1e5; co = bpy.data.objects.new(SHOT, cd); sc.collection.objects.link(co); sc.camera = co; co.location = b2(S['pos']); d = Vector(b2(S['look'])) - Vector(b2(S['pos'])); co.rotation_mode = 'QUATERNION'; co.rotation_quaternion = d.to_track_quat('-Z', 'Y')
    f = sc.render.image_settings; f.file_format = 'OPEN_EXR'; f.color_mode = 'RGBA'; f.color_depth = '32'; sc.render.filepath = f'{OUT}/raw_{SHOT}.exr'; t0 = time.time(); bpy.ops.render.render(write_still=True); print('rendered', SHOT, W, H, SPP, f'{time.time() - t0:.0f} s', flush=True)
def curve(x):   # a film curve: soft shoulder, slight toe, bright lights lose their colour as film does
    m = x.max(2, keepdims=True); x = x + (m - x) * np.clip((m - 1.2) / 9, 0, 0.75); a, b, c, d, e = 2.51, 0.03, 2.43, 0.59, 0.14; return np.clip(x * (a * x + b) / (x * (c * x + d) + e), 0, 1)
def finish():
    import bpy; ri = bpy.data.images.load(f'{OUT}/raw_{SHOT}.exr'); w, h = ri.size; r = np.zeros(w * h * 4, 'f4'); ri.pixels.foreach_get(r); r = r.reshape(h, w, 4)[::-1]; n = os.path.getsize(f'{SRC}/bg_{SHOT}.f32') // 12; bw = round(math.sqrt(n * J['w'] / J['h'])); bg = np.fromfile(f'{SRC}/bg_{SHOT}.f32', 'f4').reshape(-1, bw, 3)
    if bw != w: bg = cv2.resize(bg, (w, h), interpolation=cv2.INTER_AREA if bw > w else cv2.INTER_CUBIC)
    lum = bg.mean(2, keepdims=True); bg = np.maximum(0, bg - 0.012 * np.exp(-(lum / 0.05) ** 2)) * S.get('bg', 1.0); im = r[..., :3] + bg * (1 - np.clip(r[..., 3:], 0, 1)); k = h / 2160
    hot = np.minimum(np.maximum(r[..., :3] - 1.6, 0), 14); glow = sum(a * cv2.GaussianBlur(hot, (0, 0), s * k) for a, s in ((0.30, 3), (0.13, 10), (0.05, 36), (0.02, 110))); im = im + glow
    im = curve(im * S.get('exp', 0.95)); yy, xx = np.mgrid[0:h, 0:w]; vg = 1 - 0.16 * (((xx / w - 0.5) ** 2 + (yy / h - 0.5) ** 2) / 0.5); im = np.where(im <= 0.0031308, im * 12.92, 1.055 * np.power(np.maximum(im, 1e-9), 1 / 2.4) - 0.055) * vg[..., None]
    im += np.random.default_rng(1).normal(0, 0.0035, (h, w, 1)); cv2.imwrite(f'{OUT}/{SHOT}{"" if SCALE == 1 else "_test"}.png', (np.clip(im, 0, 1) * 255 + 0.5).astype('u1')[..., ::-1])
if os.environ.get('POST') != '1': render()
finish()
