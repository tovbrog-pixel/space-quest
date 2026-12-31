"""python3 gidon_vr_view.py <out.png> <w> <h> <samples> <view> <SM_VR_Materials.glb> <section.glb[@x,y,z]>...   the game's own files in the game's own paints. View: a name of smooth_gidon_view.VIEWS, or eye=az,el (from the pilot's seat), or az,el,dist,x,y,z,lens (Blender axes)"""
import bpy, sys, os, math; from mathutils import Vector
O, W, H, SPP, VIEW, LIB = sys.argv[1], *map(int, sys.argv[2:5]), *sys.argv[5:7]; bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
def load(f): old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f); return [o for o in bpy.data.objects if o not in old]
lib = {}; L = load(LIB)
for o in L: lib.update({m.name: m for m in o.data.materials if m}); o.hide_render = True
for a in sys.argv[7:]:
    f, _, p = a.partition('@')
    for o in load(f):
        if p: x, y, z = map(float, p.split(',')); o.location = (x, -z, y)
        for i, m in enumerate(o.data.materials if o.type == 'MESH' else []):
            k = m.name if m.name in lib and m.name.count('.') == 0 and not any(m is v for v in lib.values()) else m.name.rsplit('.', 1)[0]
            if k in lib and '_VR_' in f: o.data.materials[i] = lib[k]
if VIEW.startswith('eye'):   # the panes that Unreal draws clear come in solid here
    clear = bpy.data.materials.new('clear'); clear.use_nodes = True; t = clear.node_tree; t.links.new(t.nodes.new('ShaderNodeBsdfTransparent').outputs[0], next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL').inputs[0])
    for o in bpy.data.objects:
        for i, m in enumerate(o.data.materials if o.type == 'MESH' else []):
            if m and any(k in m.name for k in ('Glass', 'Sheen', 'glass')): o.data.materials[i] = clear
cd = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cd); sc.collection.objects.link(co); sc.camera = co; co.rotation_mode = 'QUATERNION'; cd.clip_start = .02
if VIEW.startswith('eye='): a, e = (math.radians(float(v)) for v in VIEW[4:].split(',')); d = -Vector((math.cos(a) * math.cos(e), -math.sin(a) * math.cos(e), math.sin(e))); co.location = (2, 0, 1.32); cd.angle = math.radians(95)
else:
    V = dict(front=(38, 24, 26, (-.3, 0, 0), 55), below=(48, -24, 26, (-.3, 0, 0), 55), rear=(146, 24, 28, (-.6, 0, -.25), 55), side=(90, 3, 27, (0, 0, .15), 55), canopy=(48, 26, 12, (3.0, -.3, .5), 50)); z = V.get(VIEW) or (lambda v: (*v[:3], v[3:6], v[6]))([float(q) for q in VIEW.split(',')]); a, e = math.radians(z[0]), math.radians(z[1]); d = Vector((math.cos(a) * math.cos(e), -math.sin(a) * math.cos(e), math.sin(e))); co.location = Vector(z[3]) + d * z[2]; cd.lens = z[4]
q = d.to_track_quat('Z', 'Y'); co.rotation_quaternion = q; r, u = q @ Vector((1, 0, 0)), q @ Vector((0, 1, 0)); K = (r * .6 + u * .8 + d * .55, r * -.9 - u * .25 + d * .1) if not VIEW.startswith('eye') else (Vector((.3, .6, .8)), Vector((-.2, -.8, .4)))
for v, en, c in ((K[0], 4.2, (1, .98, .95)), (K[1], 1.1, (.6, .75, 1))): l = bpy.data.lights.new('s', 'SUN'); l.energy = en; l.color = c; l.angle = .03; o = bpy.data.objects.new('s', l); sc.collection.objects.link(o); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = v.to_track_quat('Z', 'Y')
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; b = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); b.inputs[0].default_value = (.05, .06, .085, 1)
sc.render.engine = 'CYCLES'; c = sc.cycles; c.samples = SPP; c.use_denoising = True; c.max_bounces = 4; c.transparent_max_bounces = 12; sc.render.threads_mode = 'FIXED'; sc.render.threads = int(os.environ.get('THREADS', 4)); sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .1; sc.render.resolution_x, sc.render.resolution_y = W, H; sc.render.filepath = os.path.abspath(O); bpy.ops.render.render(write_still=True)
