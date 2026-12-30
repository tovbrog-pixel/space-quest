"""python3 points_view.py <glb dir> <csv dir> <png> points <SM_name>      the finished file with every point of the finished table marked
   python3 points_view.py <glb dir> <csv dir> <png> bay                 Delta on her legs in both decks of Trident's bay
   python3 points_view.py <glb dir> <csv dir> <png> clamp <SM_Shilo.glb>   Spear in Shilo's clamp
red muzzle, orange spare gun, yellow launch tube, blue engine, green dock or mooring, purple tool or pod"""
import bpy, sys, csv, re, math, numpy as np
from mathutils import Vector, Matrix
G, D, O, W = sys.argv[1:5]; num = lambda s: np.array([float(x) for x in re.findall(r'=(-?[\d.]+)', s)][:3]); b = lambda p: Vector((p[0], -p[1], p[2])); R = [r for r in csv.DictReader(open(f'{D}/DT_ShipPoints_NewHulls.csv'))]
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
def load(f, M=Matrix()): old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f); o = [x for x in bpy.data.objects if x not in old]; [setattr(x, 'matrix_world', M @ x.matrix_world) for x in o if x.parent is None]; return o
def mat(c): m = bpy.data.materials.new('mk'); m.use_nodes = True; n = m.node_tree.nodes['Principled BSDF']; n.inputs['Base Color'].default_value = (0, 0, 0, 1); n.inputs['Emission Color'].default_value = (*c, 1); n.inputs['Emission Strength'].default_value = 1.6; return m
def cam(at, d, dist, lens, near=0.1): cd = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cd); sc.collection.objects.link(co); sc.camera = co; d = Vector(d).normalized(); co.location = Vector(at) + d * dist; co.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); cd.lens = lens; cd.clip_start = near; cd.clip_end = dist * 20
if W == 'points':
    sm = sys.argv[5]; o = load(f'{G}/{sm}.glb'); P = [x.matrix_world @ Vector(c) for x in o for c in x.bound_box]; lo, hi = [Vector([f(p[i] for p in P) for i in range(3)]) for f in (min, max)]; L = (hi - lo).length; C = dict(Muzzle=(1, .02, .02), spare=(1, .35, 0), Launch=(1, .9, 0), Engine=(0, .3, 1), Dock=(0, 1, .1), Tool=(.7, 0, 1), Carry=(.7, 0, 1)); M = {k: mat(c) for k, c in C.items()}
    for r in R:
        if r['Mesh'] != sm or r['Kind'] == 'Pivot': continue
        p, d = b(num(r['Location']) / 100), b(num(r['Direction'])).normalized(); m = M['spare' if r['Kind'] == 'Muzzle' and r['UseInGame'] != 'True' else r['Kind']]; s = L * 0.0032
        bpy.ops.mesh.primitive_uv_sphere_add(radius=s, location=p); bpy.context.object.data.materials.append(m); bpy.ops.mesh.primitive_cylinder_add(radius=s * 0.35, depth=L * 0.035, location=p + d * L * 0.0175); q = bpy.context.object; q.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); q.data.materials.append(m)
    cam((lo + hi) / 2, (.7, -1, .75), L * 1.35, 50)
elif W == 'bay':
    load(f'{G}/SM_Yoav_Trident_HD.glb')
    for r in R:
        if 'StarboardBay' in r['Name']:
            for f in ('SM_Shuttle_Delta_HD', 'SM_Shuttle_Delta_Gear_HD'): load(f'{G}/{f}.glb', Matrix.Translation(b(num(r['Location']) / 100)) @ Matrix.Rotation(math.pi / 2, 4, 'Z'))   # nose into the bay
    cam((-90, -190, -8), (.35, -1, .12), 95, 50)
else:
    load(f'{G}/SM_Benayahu_Spear_HD.glb'); load(sys.argv[5], Matrix.Rotation(math.pi / 2, 4, 'Z') @ Matrix.Translation(-b((0, 2162, -768)))); cam((-12, 0, 26), (.9, -1, .28), 190, 50, 1)
l = bpy.data.lights.new('s', 'SUN'); l.energy = 4; q = bpy.data.objects.new('s', l); q.rotation_euler = (.75, .25, .4); sc.collection.objects.link(q); w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.16, .19, .25, 1)
sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.use_denoising = True; sc.render.threads_mode = 'FIXED'; sc.render.threads = 2; sc.render.resolution_x, sc.render.resolution_y = 1200, 750; sc.view_settings.view_transform = 'Standard' if W == 'points' else 'AgX'; sc.render.filepath = O; bpy.ops.render.render(write_still=True)
