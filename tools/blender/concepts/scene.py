"""python3 scene.py <scenes.json> <name> <out.png> [scale] [samples]   ships placed by screen position, distance and the side they show; laid over a backdrop picture.
item: blend, at [x, y] (-1..1 across and up the picture), dist (m), az, el (which side faces the camera), roll"""
import bpy, sys, os, math, json, numpy as np
os.environ['OPENCV_IO_ENABLE_OPENEXR'] = '1'; import cv2
from mathutils import Vector, Matrix
J = json.load(open(sys.argv[1])); S = J[sys.argv[2]]; OUT = os.path.abspath(sys.argv[3]); SC = float(sys.argv[4]) if len(sys.argv) > 4 else 1; SPP = int(sys.argv[5]) if len(sys.argv) > 5 else 64; W, H = round(2560 * SC), round(1440 * SC); HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; fov = math.radians(S.get('fov', 34)); tx = math.tan(fov / 2); ty = tx * H / W
for it in S['items']:
    with bpy.data.libraries.load(it['blend']) as (a, b): b.objects = [n for n in a.objects if not n.startswith('Crew')]
    obs = [o for o in b.objects if o]; [sc.collection.objects.link(o) for o in obs]; r = next(o for o in obs if o.parent is None); r.matrix_world = Matrix.Identity(4); bpy.context.view_layer.update()
    P = np.concatenate([np.array([o.matrix_world @ Vector(c) for c in o.bound_box]) for o in obs if o.type == 'MESH' and 'lamp' not in o.name]); mid = Vector((P.min(0) + P.max(0)) / 2)
    if it.get('mark'): import gidonmark; gidonmark.mark(bpy, obs, r)
    a, e = math.radians(it['az']), math.radians(it['el']); d = Vector((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e))); q = d.to_track_quat('Z', 'Y'); loc = Vector((it['at'][0] * tx, it['at'][1] * ty, -1)) * it['dist']; r.matrix_world = Matrix.Translation(loc) @ Matrix.Rotation(math.radians(it.get('roll', 0)), 4, 'Z') @ q.to_matrix().to_4x4().inverted() @ Matrix.Translation(-mid)
[setattr(q, 'samples', 1) for m in bpy.data.materials if m.use_nodes for q in m.node_tree.nodes if q.type == 'AMBIENT_OCCLUSION']
sc.render.engine = 'CYCLES'; c = sc.cycles; c.samples = SPP; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.04; c.use_denoising = True; c.max_bounces = 5; c.sample_clamp_indirect = 4; c.use_light_tree = True; c.caustics_reflective = c.caustics_refractive = False; sc.render.film_transparent = True; sc.render.threads_mode = 'FIXED'; sc.render.threads = int(os.environ.get('THREADS', 4)); sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = W, H, 100
w = bpy.data.worlds.new('S'); sc.world = w; w.use_nodes = True; nt = w.node_tree; bg = next(q for q in nt.nodes if q.type == 'BACKGROUND')
fill = S.get('fill', [0.10, 0.16, 0.30]); tc = nt.nodes.new('ShaderNodeTexCoord'); sp = nt.nodes.new('ShaderNodeSeparateXYZ'); mr = nt.nodes.new('ShaderNodeMapRange'); mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; nt.links.new(tc.outputs['Generated'], sp.inputs[0]); nt.links.new(sp.outputs[1], mr.inputs[0]); mr.inputs[1].default_value = -0.8; mr.inputs[2].default_value = 0.3; nt.links.new(mr.outputs[0], mx.inputs[0]); cols = [i for i in mx.inputs if i.type == 'RGBA']; cols[0].default_value = (*[x * S.get('up', 4) for x in fill], 1); cols[1].default_value = (*[x * 0.5 for x in fill], 1); nt.links.new(next(o for o in mx.outputs if o.type == 'RGBA'), bg.inputs[0]); bg.inputs[1].default_value = 1   # light thrown up from the planet below
for v, en, col in [(S.get('sun', [0.7, 0.75, 0.55]), 4.6, (1, .96, .9))] + ([(S['rim'], 1.6, (.65, .8, 1))] if S.get('rim') else []): l = bpy.data.lights.new('K', 'SUN'); l.energy = en; l.color = col; l.angle = 0.01; lo = bpy.data.objects.new('K', l); sc.collection.objects.link(lo); lo.rotation_mode = 'QUATERNION'; lo.rotation_quaternion = Vector(v).to_track_quat('Z', 'Y')
cd = bpy.data.cameras.new('V'); cd.angle = fov; cd.clip_start = 0.5; cd.clip_end = 1e5; co = bpy.data.objects.new('V', cd); sc.collection.objects.link(co); sc.camera = co
sc.render.image_settings.file_format = 'OPEN_EXR'; sc.render.image_settings.color_mode = 'RGBA'; raw = OUT[:-4] + '_raw.exr'; sc.render.filepath = raw; bpy.ops.render.render(write_still=True)
import exr; im = exr.read(raw); al = np.clip(im[..., 3:], 0, 1); im = im[..., :3][..., ::-1]; k = H / 1440; hot = np.minimum(np.maximum(im - 1.6, 0), 14); glow = sum(a * cv2.GaussianBlur(hot, (0, 0), s * k) for a, s in ((0.3, 2.2), (0.12, 8), (0.04, 26)))
def film(x):   # soft shoulder; bright lights lose their colour as film does
    m = x.max(2, keepdims=True); x = (x + (m - x) * np.clip((m - 1.2) / 9, 0, 0.75)) * S.get('exp', 0.95); x = np.clip(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), 0, 1); return np.where(x <= .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-9) ** (1 / 2.4) - .055)
im = film(im / np.maximum(al, 1e-3) * (al > 0) + glow) * al + film(glow) * (1 - al)   # the curve runs before the cut-out edge is mixed, so no pale rim shows
if S.get('bg'):
    b = cv2.imread(S['bg'])[..., ::-1].astype('f4') / 255; x0, y0, x1, y1 = S.get('crop', [0, 0, 1, 1]); bh, bw = b.shape[:2]; b = b[int(y0 * bh):int(y1 * bh), int(x0 * bw):int(x1 * bw)]; b = b[:, ::-1] if S.get('mirror') else b; b = cv2.resize(b, (W, H), interpolation=cv2.INTER_AREA if b.shape[1] > W else cv2.INTER_CUBIC) * S.get('dim', 0.85); b = cv2.GaussianBlur(b, (0, 0), 0.8 * k)
else: b = np.zeros_like(im)
cv2.imwrite(OUT, (np.clip(im + b * (1 - al), 0, 1) * 255 + .5).astype('u1')[..., ::-1]); os.remove(raw); print('done', sys.argv[2])
