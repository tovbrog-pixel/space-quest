"""python3 check_contic.py <pack folder> <suit.npz> <m_quiet.npz>,<m_scene.npz>,... <picture.png>   Loads the Contic Bros. files back as any other program would.
Fails when a suit's motion strays from the source by over 1 cm, when a van part hangs loose by over 3 cm, or when the far versions shrink. Draws near and far versions side by side."""
import sys, os, math, numpy as np, bpy
from mathutils import Vector
from mathutils.kdtree import KDTree
P, SUIT, MO, PIC = [','.join(os.path.abspath(b) for b in a.split(',')) for a in sys.argv[1:5]]; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import conticsuit; bad = []
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.fps = 24; Z = dict(np.load(SUIT)); _m = [dict(np.load(f)) for f in MO.split(',')]; [m.setdefault(k, np.tile(p, (len(m['T']), 1))) for m in _m for k, p in (('arc', (0.60, -0.215, 0.30)), ('pivot', (-0.55, -0.215, 0.36)))]; M = {k: np.concatenate([m[k] for m in _m]) for k in _m[0] if k != 'fps'}; LONG = len(M['T'])
Z3 = dict(np.load(SUIT.replace('suit.npz', 'suit3.npz'))); _c = [np.load(os.path.join(os.path.dirname(f), 'c' + os.path.basename(f)[1:])) for f in MO.split(',')]; M3 = {k: np.concatenate([m[k] for m in _c]) for k in 'GT'}   # the cousin
def load(n): a = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{P}/{n}.glb'); return [o for o in bpy.data.objects if o not in a]
def paint():
    for m in bpy.data.materials:
        if m.get('ok') or not m.name.startswith('Contic_'): continue
        m['ok'] = 1; k = m.name.split('.')[0][7:]; nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
        def t(c, cs='Non-Color'):
            f = f'{P}/T_Contic_{k}_{c}.png'
            if not os.path.exists(f): return None
            x = nt.nodes.new('ShaderNodeTexImage'); x.image = bpy.data.images.load(f, check_existing=True); x.image.colorspace_settings.name = cs; return x.outputs[0]
        nt.links.new(t('BC', 'sRGB'), b.inputs['Base Color']); s = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(t('ORM'), s.inputs[0]); nt.links.new(s.outputs[1], b.inputs['Roughness']); nt.links.new(s.outputs[2], b.inputs['Metallic']); e = t('E', 'sRGB')
        if e: nt.links.new(e, b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = 16
        n = t('N')
        if n: q = nt.nodes.new('ShaderNodeSeparateColor'); c = nt.nodes.new('ShaderNodeCombineColor'); i = nt.nodes.new('ShaderNodeMath'); i.operation = 'SUBTRACT'; i.inputs[0].default_value = 1; nm = nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(n, q.inputs[0]); nt.links.new(q.outputs[0], c.inputs[0]); nt.links.new(q.outputs[1], i.inputs[1]); nt.links.new(i.outputs[0], c.inputs[1]); nt.links.new(q.outputs[2], c.inputs[2]); nt.links.new(c.outputs[0], nm.inputs[1]); nt.links.new(nm.outputs[0], b.inputs['Normal'])
def points(o): e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = e.to_mesh(); V = np.empty(len(me.vertices) * 3, 'f4'); me.vertices.foreach_get('co', V); m = np.array(o.matrix_world); e.to_mesh_clear(); return V.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]
fight = []
SEEN = sorted({0, 300, 620, 624, 828, 858, 924, 1002, 1104, 1224} | set(range(1648, LONG, 397)) | {LONG - 1})
for w in (1, 2, 3):
    a = load(f'SK_Contic_{w}_L0'); o = next(x for x in a if x.type == 'MESH' and x.find_armature()); fight += a; worst = 0
    for i in SEEN:
        sc.frame_set(i + int(round(o.find_armature().animation_data.action.frame_range[0]))); q = points(o); t = conticsuit.skin(Z, M['G'][i, w - 1], M['T'][i, w - 1]) if w < 3 else conticsuit.skin(Z3, M3['G'][i], M3['T'][i]); k = KDTree(len(t)); [k.insert(p, n) for n, p in enumerate(t)]; k.balance(); d = max(k.find(p)[2] for p in q[::37]); worst = max(worst, d)
    print('suit', w, 'bones', len(o.find_armature().data.bones), 'motion', o.find_armature().animation_data.action.name, 'furthest from the source %.4f m' % worst); worst > 0.01 and bad.append(f'suit {w} motion')
a = load('SK_Contic_Gear'); o = next(x for x in a if x.type == 'MESH' and x.find_armature()); arm = o.find_armature(); fight += a; worst = 0
for i in SEEN:   # the tools and lines: each ring's bone against the source
    sc.frame_set(i + int(round(arm.animation_data.action.frame_range[0]))); W4 = arm.matrix_world
    for b, k in (('Wrench', 'pivot'), ('Arc', 'arc')): worst = max(worst, np.linalg.norm(np.array(W4 @ arm.pose.bones[b].head) - M[k][i])) if k in M else worst
    for w in (0, 1): worst = max(worst, max((np.linalg.norm(np.array(W4 @ arm.pose.bones[f"{'AB'[w]}{k:02d}"].head) - M['lines'][i, w, k])) for k in range(M['lines'].shape[2])))
print('gear bones', len(arm.data.bones), 'furthest from the source %.4f m' % worst); worst > 0.01 and bad.append('lines stray')
size = {}
for n in ('Van', 'Site'):
    for l in range(3): a = load(f'SM_Contic_{n}_L{l}'); o = next(x for x in a if x.type == 'MESH'); size[n, l] = np.ptp(points(o), 0); o.location = (0, 60 + 20 * l + 100 * (n == 'Site'), 0); o.name = f'{n}{l}'
    for l in (1, 2): (abs(size[n, l] - size[n, 0]) > 0.15).any() and bad.append(f'{n} L{l} size {size[n, l]} against {size[n, 0]}')
# loose parts of the van: every island must come within 3 cm of the others, starting from the shell
o = bpy.data.objects['Van0']; me = o.data; V = np.array([v.co for v in me.vertices]); F = np.array([p.vertices[:] for p in me.polygons]); key = np.unique(np.round(V * 1e4).astype(int), axis=0, return_inverse=True)[1].ravel()
import scipy.sparse as sp; from scipy.sparse.csgraph import connected_components; from mathutils.bvhtree import BVHTree
K = key[F]; g = sp.coo_matrix((np.ones(len(K) * 2), (np.r_[K[:, 0], K[:, 1]], np.r_[K[:, 1], K[:, 2]])), (key.max() + 1,) * 2); n, lab = connected_components(g, False); L = lab[K[:, 0]]; trees = []; samples = []
for i in range(n): f = F[L == i]; trees.append(BVHTree.FromPolygons(V.tolist(), f.tolist())); t = V[f]; R = np.random.default_rng(i); ar = np.linalg.norm(np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]), axis=1) + 1e-9; b = R.dirichlet((1, 1, 1), 3000); samples.append(np.concatenate([np.einsum('ij,ijk->ik', b, t[R.choice(len(t), 3000, p=ar / ar.sum())]), t.reshape(-1, 3)]))   # spread over the area: a long bar has corners only at its ends
lo = np.array([V[F[L == i]].reshape(-1, 3).min(0) for i in range(n)]); hi = np.array([V[F[L == i]].reshape(-1, 3).max(0) for i in range(n)]); big = int(np.argmax(np.prod(hi - lo, 1))); done, todo = {big}, [big]
while todo:
    i = todo.pop()
    for j in range(n):
        if j in done or (lo[j] > hi[i] + 0.03).any() or (hi[j] < lo[i] - 0.03).any(): continue
        near = lambda q, o: q[((q > lo[o] - 0.03) & (q < hi[o] + 0.03)).all(1)][:1500]
        if trees[i].overlap(trees[j]) or any(trees[i].find_nearest(Vector(p), 0.03)[0] for p in near(samples[j], i)) or any(trees[j].find_nearest(Vector(p), 0.03)[0] for p in near(samples[i], j)): done.add(j); todo.append(j)
loose = [i for i in range(n) if i not in done]; print('van islands', n, 'loose', len(loose)); [print('  loose at', np.round((lo[i] + hi[i]) / 2, 2), 'size', np.round(hi[i] - lo[i], 3)) for i in loose[:12]]; loose and bad.append('loose van parts')
# the picture
sc.frame_set(858); paint(); [setattr(o, 'hide_render', True) for o in fight if o.type == 'MESH' and not o.find_armature()]
for w in (1, 2, 3):
    for l in range(3): a = load(f'SK_Contic_{w}_L{l}'); sk = next(x for x in a if x.type == 'MESH' and x.find_armature()); size[w, l] = np.ptp(np.array([v.co for v in sk.data.vertices]), 0); (abs(size[w, l] - size[w, 0]) > 0.05).any() and bad.append(f'suit {w} L{l} size {size[w, l].round(2)} against {size[w, 0].round(2)}'); r = next(x for x in a if x.type == 'ARMATURE'); r.animation_data_clear(); [setattr(b, 'matrix_basis', b.matrix_basis.Identity(4)) for b in r.pose.bones]; r.rotation_mode = 'XYZ'; r.rotation_euler = (0, 0, {1: math.pi / 2, 2: math.radians(120), 3: math.radians(130 if l else 40)}[w]); r.location = (1.1 + 1.25 * l + 4 * (w == 2), 0, -1 - 2.2 * (w > 1)) if w < 3 else (-3.3 + 1.35 * l, 0, -2.4); [setattr(x, 'hide_render', True) for x in a if x.type == 'MESH' and not x.find_armature()]
paint()
for l, z in ((0, 4.2), (1, 4.2), (2, 4.2)): o = bpy.data.objects[f'Van{l}']; o.rotation_mode = 'XYZ'; o.rotation_euler = (0, 0, math.radians(25)); o.scale = (0.42,) * 3; o.location = (-1.5 + 3.9 * l, 0, 1.8)
for n, d, e in (('K', (0.5, -0.8, 0.5), 4), ('F', (-0.7, -0.5, 0.1), 1.5)): l = bpy.data.lights.new(n, 'SUN'); l.energy = e; o = bpy.data.objects.new(n, l); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector(d).to_track_quat('Z', 'Y'); sc.collection.objects.link(o)
sc.world = bpy.data.worlds.new('W'); sc.world.color = (0.12, 0.12, 0.13); c = bpy.data.cameras.new('C'); c.type = 'ORTHO'; c.ortho_scale = 12.5; o = bpy.data.objects.new('C', c); sc.collection.objects.link(o); o.location = (2.6, -30, 0); o.rotation_euler = (math.pi / 2, 0, 0); sc.camera = o; sc.render.engine = 'CYCLES'; sc.cycles.samples = 12; sc.cycles.use_denoising = True; sc.render.threads_mode = 'FIXED'; sc.render.threads = 3; sc.render.resolution_x, sc.render.resolution_y = 1600, 1000; sc.render.filepath = PIC; bpy.ops.render.render(write_still=True)
print('FAILED: ' + '; '.join(map(str, bad)) if bad else 'all good'); sys.exit(bool(bad))
