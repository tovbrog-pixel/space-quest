"""python3 crewlight.py <crew folder> <out folder> <name> ...   Light bodies for VR from what crewmake.py wrote.
Each person gets one 2048 picture of colour and one of occlusion, roughness and metal, a 1024 hair picture, and four versions:
the full body, then 8,000, 2,500 and 1,200 triangles by distance. The versions keep the bone weights, so crew.py can pose them and step 2 can move them.
Slots: 0 Body, 1 Hair. The bottom strip of the body picture holds plain colours for what people carry (STRIP)."""
import sys, os, json, math, time, ctypes
import numpy as np, bpy, meshoptimizer
HERE, OUT, NAMES = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2]), sys.argv[3:]
os.environ['CREW'] = HERE
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import crew
import meshoptimizer.simplifier as _ms
_z, _p = ctypes.c_size_t, ctypes.c_void_p; _c = _ms.lib.meshopt_simplifyWithAttributes; _c.restype = _z; _c.argtypes = [_p, _p, _z, _p, _z, _z, _p, _z, _p, _z, _p, _z, ctypes.c_float, ctypes.c_uint, _p]   # the Python package leaves these out, and sizes on the stack then arrive broken
SIZE, LODS = 2048, (10 ** 9, 8000, 2500, 1200)   # the first is the full body: what stands near the cockpit has to look real
from crewlight_uv import STRIP, STRIP_H, strip_uv
SEWN = ('Coverallsewn', 'Coverdark', 'Coverweb')   # pockets, pads and belt of a coverall: painted on the cloth under them too, so the far versions go without
FACE = 2.0   # a face gets this much more of the picture, by length
HARD = ('Board', 'Lace', 'Braid', 'Flash', 'Nickel', 'Onyx', 'Steel', 'Ribbon')


def size(t): a, b = t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]; return np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0])


def mesh(W, faces, tag):
    """The faces given, as a Blender mesh with the first UV layer."""
    f = W['f'][faces]; used, inv = np.unique(f, return_inverse=True); f = inv.reshape(-1, 3); me = bpy.data.meshes.new(tag)
    me.from_pydata(W['v'][used].astype(float).tolist(), [], f.tolist()); me.polygons.foreach_set('use_smooth', np.ones(len(f), bool))
    me.uv_layers.new(name='From').data.foreach_set('uv', W['uv'][faces].astype('f4').ravel()); o = bpy.data.objects.new(tag, me); bpy.context.scene.collection.objects.link(o)
    names = [str(n) for n in W['names']]; mine = sorted(set(W['m'][faces].tolist())); [me.materials.append(paint(names[i])) for i in mine]
    me.polygons.foreach_set('material_index', np.array([mine.index(i) for i in W['m'][faces]], 'i4')); o['used'] = used.tolist(); return o


def paint(k):   # colour and ORM as light, so that baking copies them without any shading
    m = bpy.data.materials.get(k)
    if m: return m
    crew.load(); col, rough, metal, pic, kind, _ = crew._C['mats'].get(k) or ['141518', 0.35, 0, '', '', '']; m = bpy.data.materials.new(k); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N = nt.nodes.new
    e = N('ShaderNodeEmission'); out = N('ShaderNodeOutputMaterial'); nt.links.new(e.outputs[0], out.inputs[0]); c = crew.lin(col); m['orm'] = (1.0, float(rough), float(metal or 0)); src = N('ShaderNodeRGB'); src.outputs[0].default_value = (*c, 1); res = src.outputs[0]
    if pic and os.path.exists(f'{HERE}/{pic}'):
        t = N('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{HERE}/{pic}', check_existing=True); u = N('ShaderNodeUVMap'); u.uv_map = 'From'; nt.links.new(u.outputs[0], t.inputs[0]); x = N('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; nt.links.new(t.outputs[0], x.inputs[6]); x.inputs[7].default_value = (*c, 1); res = x.outputs[2]
    nt.links.new(res, e.inputs[0]); e.name = 'E'; return m


def only(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o


def charts(o):
    """A second UV layer without overlaps: the bought patterns for skin and cloth, fresh ones for badges, all packed."""
    me = o.data; me.uv_layers.new(name='Atlas'); me.uv_layers['Atlas'].active = True; me.uv_layers['Atlas'].active_render = True; hard = np.array([m.name.startswith(HARD) for m in me.materials]); ix = np.zeros(len(me.polygons), 'i4'); me.polygons.foreach_get('material_index', ix)
    uv = np.zeros(len(me.loops) * 2, 'f4'); me.uv_layers['From'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 3, 2); area = size(uv); redo = hard[ix] | (area < 1e-9)
    # patterns of different materials lie on top of each other; move each to a square of its own so that islands stay separate
    uv[:, :, 0] += ix[:, None] * 2.0; me.uv_layers['Atlas'].data.foreach_set('uv', uv.ravel()); only(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='DESELECT'); bpy.ops.object.mode_set(mode='OBJECT'); me.polygons.foreach_set('select', redo); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_mode(type='FACE')
    if redo.any(): bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.0)
    bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    grow(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(margin=0.004, rotate=True, shape_method='CONCAVE' if len(me.polygons) < 40000 else 'AABB'); bpy.ops.object.mode_set(mode='OBJECT')
    me.uv_layers['Atlas'].data.foreach_get('uv', q := np.zeros(len(me.loops) * 2, 'f4')); q = q.reshape(-1, 2); q[:, 1] = STRIP_H + q[:, 1] * (1 - STRIP_H) * 0.998; me.uv_layers['Atlas'].data.foreach_set('uv', q.ravel()); q = q.reshape(-1, 3, 2); return float(size(q).sum() / 2)


def grow(o):   # islands that lie mostly on the head get FACE times the length
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    me = o.data; n = len(me.polygons); uv = np.zeros(len(me.loops) * 2, 'f4'); me.uv_layers['Atlas'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); vi = np.zeros(len(me.loops), 'i4'); me.loops.foreach_get('vertex_index', vi)
    _, key = np.unique(np.column_stack([vi, np.round(uv * 1e4).astype('i8')]), axis=0, return_inverse=True); key = key.ravel().reshape(-1, 3); k = key.max() + 1
    c, lab = connected_components(coo_matrix((np.ones(2 * n), (np.r_[key[:, 0], key[:, 0]], np.r_[key[:, 1], key[:, 2]])), (k, k)), directed=False); lab = lab[key[:, 0]]; co = np.zeros(len(me.vertices) * 3, 'f4'); me.vertices.foreach_get('co', co); top = co.reshape(-1, 3)[vi].reshape(-1, 3, 3)[:, :, 2].mean(1); neck = json.load(open(f'{HERE}/skeleton.json'))['Head'][1][2]
    high = np.bincount(lab, top > neck - 0.03, c) / np.maximum(1, np.bincount(lab, minlength=c)) > 0.5; uv = uv.reshape(-1, 3, 2)
    for i in np.nonzero(high)[0]: s = lab == i; mid = uv[s].reshape(-1, 2).mean(0); uv[s] = mid + (uv[s] - mid) * FACE
    me.uv_layers['Atlas'].data.foreach_set('uv', uv.ravel())


def bake(o, what, size):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = 24 if what == 'AO' else 1; sc.render.bake.margin = 6; im = bpy.data.images.new(what, size, size, float_buffer=True); im.colorspace_settings.name = 'Non-Color'
    for m in o.data.materials:
        nt = m.node_tree; e = nt.nodes['E']; t = nt.nodes.new('ShaderNodeTexImage'); t.name = 'Bake'; t.image = im; nt.nodes.active = t
        if what in ('PLACE', 'KIND'):   # where on the body each point of the picture lies, and what it is made of, for coverpaint.py
            for l in list(e.inputs[0].links): nt.links.remove(l)
            if what == 'KIND': a = nt.nodes.get('Arm') or nt.nodes.new('ShaderNodeVertexColor'); a.name = 'Arm'; a.layer_name = 'Arm'; x = nt.nodes.new('ShaderNodeCombineColor'); nt.links.new(a.outputs[0], x.inputs[0]); x.inputs[1].default_value = m.name.startswith('Coverall'); x.inputs[2].default_value = m.name.startswith('Coverallsewn'); nt.links.new(x.outputs[0], e.inputs[0])
            else: g = nt.nodes.new('ShaderNodeNewGeometry'); x = nt.nodes.new('ShaderNodeVectorMath'); x.inputs[1].default_value = (2, 2, 2); nt.links.new(g.outputs['Position'], x.inputs[0]); nt.links.new(x.outputs[0], e.inputs[0])
        if what == 'ORM':
            for l in list(e.inputs[0].links): nt.links.remove(l)
            e.inputs[0].default_value = (*m['orm'], 1)
    only(o); bpy.ops.object.bake(type='AO' if what == 'AO' else 'EMIT', use_clear=True); a = np.array(im.pixels[:], 'f4').reshape(size, size, 4)[::-1, :, :3]
    for m in o.data.materials: m.node_tree.nodes.remove(m.node_tree.nodes['Bake'])
    return a


def srgb(a): a = np.clip(a, 0, 1); return np.where(a <= 0.0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - 0.055)


def bent(V, w, bones):
    """The body with arms out, elbows and knees bent and the head and hands enlarged. Thinning is judged on this shape, so joints keep their points and sleeves stay apart from the jacket."""
    crew.load(); sk = {b: (p, np.array(h, float)) for b, (p, h) in crew._C['sk'].items()}; loc = {}
    for S, q in (('L', 1), ('R', -1)): loc['Upper' + S] = crew.ax((1, 0, 0), q * 0.7); loc['Fore' + S] = crew.ax((0, 1, 0), -1.3); loc['Thigh' + S] = crew.ax((1, 0, 0), q * 0.25) @ crew.ax((0, 1, 0), -0.6); loc['Calf' + S] = crew.ax((0, 1, 0), 1.0)
    G, T, P = {}, {}, np.zeros_like(V)
    for b, (p, h) in sk.items(): G[b] = (G[p] if p else np.eye(3)) @ loc.get(b, np.eye(3)); T[b] = T[p] + G[p] @ (h - sk[p][1]) if p else h * 0
    for i, b in enumerate(bones):
        k = w[:, i]; big = 1.7 if b[:4] in ('Head', 'Hand', 'Grip', 'Thum') or b[:3] in ('Jaw', 'Lid', 'Tip') else 1.0
        if k.any(): P += k[:, None] * (((V - sk[b][1]) * big) @ G[b].T + T[b])
    return P


def thin(V, F, U, w, bones, want, prune=0):
    """Fewer triangles, on points the body already has, so bone weights and picture places stay exact. Returns the same four, smaller."""
    if len(F) <= want: return V, F, U, w
    key, back, inv = np.unique(np.column_stack([F.ravel(), np.round(U.reshape(-1, 2) * 8192).astype('i8')]), axis=0, return_index=True, return_inverse=True); v = F.ravel()[back]; uv = U.reshape(-1, 2)[back].astype('f4'); f = inv.ravel().astype('u4'); P = bent(V, w, bones)[v].astype('f4').copy(order='C'); t = P[f.reshape(-1, 3)]; n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); N = np.zeros((len(V), 3)); [np.add.at(N, F[:, k], n) for k in range(3)]; N = (N / np.maximum(np.linalg.norm(N, axis=1), 1e-12)[:, None])[v]
    out = np.zeros(len(f), 'u4'); att = np.column_stack([uv, N]).astype('f4').copy(order='C'); got = meshoptimizer.simplify_with_attributes(out, f, P, att, np.array([0.6, 0.6, 0.08, 0.08, 0.08], 'f4'), target_index_count=want * 3, target_error=1.0, options=prune, vertex_lock=np.zeros(len(P), 'u1'), result_error=np.zeros(1, 'f4')); g = out[:got].reshape(-1, 3)
    b = v[g]; used, inv = np.unique(b, return_inverse=True); return V[used], inv.reshape(-1, 3), uv[g], w[used]


SPOTS = np.array([(1, 1, 1), (4, 1, 1), (1, 4, 1), (1, 1, 4), (4, 4, 1), (1, 4, 4), (4, 1, 4), (28, 1, 1), (1, 28, 1), (1, 1, 28)], float); SPOTS /= SPOTS.sum(1)[:, None]


def seen(V, F, shapes, only, n=14, block=None):   # block: the faces that can hide others
    """True for each face that some ray leaves without hitting the body, at rest or bent. Only the faces in 'only' are tested; the rest count as seen."""
    from mathutils.bvhtree import BVHTree
    from mathutils import Vector
    ok = ~only; g = np.arange(n) + 0.5; z = 1 - g / n * 0.9; a = g * 2.39996; r = np.sqrt(1 - z * z); D = np.column_stack([r * np.cos(a), r * np.sin(a), z])
    for P in shapes:
        tree = BVHTree.FromPolygons(P.tolist(), (F if block is None else F[block]).tolist()); t = P[F]; c = t.mean(1); m = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); m /= np.maximum(np.linalg.norm(m, axis=1), 1e-12)[:, None]
        h = np.where(np.abs(m[:, :1]) < 0.9, [[1.0, 0, 0]], [[0, 1.0, 0]]); x = np.cross(m, h); x /= np.maximum(np.linalg.norm(x, axis=1), 1e-12)[:, None]; y = np.cross(m, x)
        for i in np.nonzero(~ok)[0]:
            for w in SPOTS:   # the middle alone is not enough: a small panel on a big face covers just that
                o = Vector(w @ t[i] + m[i] * 5e-4)
                for d in D:
                    if tree.ray_cast(o, Vector(x[i] * d[0] + y[i] * d[1] + m[i] * d[2]), 1.0)[0] is None: ok[i] = True; break
                if ok[i]: break
    return ok


def read(o, W, layer):
    me = o.data; v = np.zeros(len(me.vertices) * 3, 'f4'); me.vertices.foreach_get('co', v); f = np.zeros(len(me.polygons) * 3, 'i4'); me.polygons.foreach_get('vertices', f); uv = np.zeros(len(me.loops) * 2, 'f4'); me.uv_layers[layer].data.foreach_get('uv', uv); ix = np.zeros(len(me.polygons), 'i4'); me.polygons.foreach_get('material_index', ix)
    w = W['w'][o['used'].to_list() if hasattr(o['used'], 'to_list') else list(o['used'])]; top = np.sort(w, 1)[:, -4][:, None]; w = np.where(w >= top, w, 0); w = w / np.maximum(w.sum(1), 1e-6)[:, None]   # four bones a point, as Unreal draws them
    return v.reshape(-1, 3), f.reshape(-1, 3), uv.reshape(-1, 3, 2), w, np.array([m.name.startswith(HARD + SEWN) for m in me.materials])[ix]


def light(name):
    from PIL import Image
    t0 = time.time(); bpy.ops.wm.read_factory_settings(use_empty=True); W = crew.who(name); crew.shoes(W); names = [str(n) for n in W['names']]; hair = np.isin(W['m'], [i for i, n in enumerate(names) if n.startswith('Hair')]); trim = np.isin(W['m'], [i for i, n in enumerate(names) if n.startswith(HARD + SEWN)]); o = mesh(W, ~hair, 'Body'); full = charts(o)
    col = srgb(bake(o, 'COLOUR', SIZE)); ao = bake(o, 'AO', SIZE // 2); orm = bake(o, 'ORM', SIZE // 2); orm[:, :, 0] = np.clip(ao[:, :, 0], 0, 1) * 0.9 + 0.1
    if any(n.startswith('Coverall') for n in names):
        import coverpaint; B = [str(b) for b in W['bones']]; arm = W['w'][:, [i for i, b in enumerate(B) if b.startswith(('Upper', 'Fore', 'Hand'))]].sum(1)[list(o['used'])]; q = o.data.color_attributes.new('Arm', 'FLOAT_COLOR', 'POINT'); q.data.foreach_set('color', np.repeat(arm[:, None], 4, 1).astype('f4').ravel())
        place, kind = bake(o, 'PLACE', SIZE) - 2, bake(o, 'KIND', SIZE); k, rough = coverpaint.paint(name, col, place, kind[:, :, 0], kind[:, :, 1] > .5, {b: np.array(h) for b, (p, h) in crew._C['sk'].items()}, kind[:, :, 2] > .5)
        r = np.repeat(np.repeat(orm[:, :, 1], 2, 0), 2, 1); r.ravel()[k] = rough; orm[:, :, 1] = (r[::2, ::2] + r[1::2, ::2] + r[::2, 1::2] + r[1::2, 1::2]) / 4
    h0 = int(SIZE * STRIP_H * 0.8); wd = SIZE // len(STRIP)
    for i, c in enumerate(STRIP.values()): col[SIZE - h0:, i * wd:(i + 1) * wd] = srgb(np.array(c)); orm[SIZE // 2 - h0 // 2:, i * wd // 2:(i + 1) * wd // 2] = (1, 0.5, 0)
    Image.fromarray((col * 255 + 0.5).astype('u1')).save(f'{OUT}/T_Crew_{name}_BC.png'); Image.fromarray((np.clip(orm, 0, 1) * 255 + 0.5).astype('u1')).save(f'{OUT}/T_Crew_{name}_ORM.png')
    k = names[W['m'][hair][0]]; c, *_, = crew._C['mats'][k][:1]; pic = Image.open(f"{HERE}/{crew._C['mats'][k][3]}").convert('RGBA').resize((1024, 1024), Image.LANCZOS); a = np.asarray(pic, 'f4') / 255; lin = np.where(a[:, :, :3] <= 0.04045, a[:, :, :3] / 12.92, ((a[:, :, :3] + 0.055) / 1.055) ** 2.4) * np.array(crew.lin(c)); Image.fromarray(np.dstack([srgb(lin) * 255, a[:, :, 3] * 255]).astype('u1')).save(f'{OUT}/T_Crew_{name}_Hair_BC.png')
    h = mesh(W, hair, 'Hair'); B = [str(b) for b in W['bones']]; said = []; hand = W['w'][:, [i for i, b in enumerate(B) if b.startswith(('Hand', 'Grip', 'Tip', 'Thum'))]].sum(1)[W['f']].max(1) > 0.3   # a resting hand hides its own palm, and an opened one shows it
    vis = seen(W['v'].astype(float), W['f'], [W['v'].astype(float), bent(W['v'].astype(float), W['w'], B)], np.isin(W['m'], [i for i, n in enumerate(names) if n.startswith('Skin')]) & ~hand, block=~hair & ~trim); bv, bf, bu, bw, hard = read(o, W, 'Atlas'); hv, hf, hu, hw, _ = read(h, W, 'From'); vis = vis[~hair]; bf, bu, hard = bf[vis], bu[vis], hard[vis]; share = (1, 0.3, 0.3, 0.3) if len(hf) > 3000 else (1, 0.18, 0.18, 0.18)
    for lod, want in enumerate(LODS):
        n = min(len(hf), int(want * share[lod])); v2, f2, u2, w2 = thin(hv, hf, hu, hw, B, n, meshoptimizer.SIMPLIFY_PRUNE); keep = ~hard if lod > 1 else np.ones(len(bf), bool); v1, f1, u1, w1 = thin(bv, bf[keep], bu[keep], bw, B, want - len(f2))   # badges and piping are gone from the second version on
        V, F, U, w = np.concatenate([v1, v2]), np.concatenate([f1, f2 + len(v1)]), np.concatenate([u1, u2]), np.concatenate([w1, w2]); M = np.r_[np.zeros(len(f1), 'i2'), np.ones(len(f2), 'i2')]; foot = np.nonzero(w[:, [B.index('FootL'), B.index('FootR')]].sum(1) > 0.99)[0]; foot = foot[V[foot, 2] < 0.12]
        np.savez_compressed(f'{OUT}/{name}_L{lod}.npz', v=V, f=F, uv=U, w=w, m=M, names=np.array(['Body', 'Hair']), bones=W['bones'], shod=foot); said.append(len(F))
    print(name, 'was', len(W['f']), 'hidden', int((~vis).sum()), 'now', said, 'hair', len(hf), 'picture used %.0f%%' % (full * 100), 'sole points', len(foot), '%.0f s' % (time.time() - t0), flush=True)


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); [light(n) for n in NAMES]
