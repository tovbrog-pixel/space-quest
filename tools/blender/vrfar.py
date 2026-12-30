"""python3 vrfar.py <out dir of vrparts.py> <Shilo|Shilo_Drum|Yehoshua> <picture size>   the far versions, LOD2 and LOD3, of every section
The bare hull with plates, windows, stripes and names baked into one set of pictures per ship (T_<ship>_Far_*). Lamps and engine glows stay real faces in their own slots."""
import bpy, sys, os, math, json, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, 'concepts')]; import gidon_paint as GP, vrparts as VP
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
OUT, SHIP, PX = sys.argv[1], sys.argv[2], int(sys.argv[3]); PAD = 3; TRI3 = dict(Shilo=9000, Shilo_Drum=1600, Yehoshua=5000, Mitzpe=5000).get(SHIP, 700); U = VP.UNIT.get(SHIP, 1.0)
def islands(T):
    """flat pieces: triangles that share an edge and face the same way"""
    n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); n /= np.maximum(1e-9, np.linalg.norm(n, axis=1))[:, None]; U, ix = np.unique(np.round(T.reshape(-1, 3), 2), axis=0, return_inverse=True); Q = ix.reshape(-1, 3); E = np.sort(np.r_[Q[:, [0, 1]], Q[:, [1, 2]], Q[:, [2, 0]]], 1); t = np.tile(np.arange(len(T)), 3); o = np.lexsort((E[:, 1], E[:, 0])); E, t = E[o], t[o]; m = (E[1:] == E[:-1]).all(1) & ((n[t[1:]] * n[t[:-1]]).sum(1) > 0.99); return connected_components(coo_matrix((np.ones(m.sum()), (t[1:][m], t[:-1][m])), shape=(len(T),) * 2), False)[1], n
def unwrap(T, dark):
    lab, n = islands(T); k = lab.max() + 1; o = np.argsort(lab, kind='stable'); st = np.searchsorted(lab[o], np.arange(k + 1)); P = np.zeros((len(T), 3, 2)); W = np.zeros((k, 2)); dk = np.zeros(k, bool)
    for i in range(k):
        t = o[st[i]:st[i + 1]]; q = T[t].reshape(-1, 3); e = (T[t][:, [1, 2, 0]] - T[t]).reshape(-1, 3); u = e[np.linalg.norm(e, axis=1).argmax()]; N = n[t[0]]; u = u - N * (u @ N); u /= max(1e-9, np.linalg.norm(u)); v = np.cross(N, u); p = np.c_[q @ u, q @ v]; p -= p.min(0); s = p.max(0)
        if s[1] > s[0]: p = np.c_[p[:, 1], s[0] - p[:, 0]]; s = s[::-1]
        P[t] = p.reshape(-1, 3, 2); W[i] = s; dk[i] = dark[t].mean() > 0.5
    order = np.lexsort((-W[:, 1], dk))   # pale plates together and dark plates together, so blurred copies of the picture mix like with like
    def shelf(d):
        x = y = h = PAD; at = np.zeros((k, 2)); w = np.minimum(np.ceil(W * d), PX - 2 * PAD); h = 0; x = PAD
        for i in order:
            if x + w[i, 0] + PAD > PX: x = PAD; y += h + PAD; h = 0
            at[i] = x, y; x += w[i, 0] + PAD; h = max(h, w[i, 1])
        return at, y + h + PAD
    lo, hi = 0.01, 40.0
    for _ in range(14): d = math.sqrt(lo * hi); (lo, hi) = (d, hi) if shelf(d)[1] <= PX else (lo, d)
    at, _ = shelf(lo); f = np.minimum(1, (PX - 2 * PAD) / np.maximum(1e-9, W[:, 0] * lo)); uv = (P * lo * np.c_[f, np.ones(k)][lab][:, None] + at[lab][:, None]) / PX; print(SHIP, 'flat pieces', k, 'pixels per metre %.2f' % lo, flush=True); return uv
def mesh(name, T, uv, slot):
    U, ix = np.unique(np.round(T.reshape(-1, 3), 3), axis=0, return_inverse=True); me = bpy.data.meshes.new(name); me.from_pydata(np.c_[U[:, 0], -U[:, 2], U[:, 1]].tolist(), [], ix.reshape(-1, 3).tolist()); ok = len(me.polygons) == len(T); assert ok; l = me.uv_layers.new(name='UVMap'); l.data.foreach_set('uv', uv.reshape(-1).astype('f4')); me.polygons.foreach_set('material_index', slot.astype('i4')); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def soup(o):
    me = o.data; me.calc_loop_triangles(); k = len(me.loop_triangles); g = lambda f, c, a: (me.__getattribute__(a).foreach_get(f, c), c)[1]; v = g('co', np.zeros(len(me.vertices) * 3, 'f4'), 'vertices').reshape(-1, 3)[g('vertices', np.zeros(k * 3, 'i4'), 'loop_triangles')].reshape(-1, 3, 3); li = g('loops', np.zeros(k * 3, 'i4'), 'loop_triangles'); uv = np.zeros(len(me.loops) * 2, 'f4'); me.uv_layers[0].data.foreach_get('uv', uv); T = v[..., [0, 2, 1]] * [1, 1, -1]; n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); a = np.linalg.norm(n, axis=1); n /= np.maximum(a, 1e-12)[:, None]; s = g('material_index', np.zeros(k, 'i4'), 'loop_triangles'); uv = uv.reshape(-1, 2)[li].reshape(-1, 3, 2); uv[..., 1] = 1 - uv[..., 1]; return np.concatenate([T, np.repeat(n[:, None], 3, 1), uv], 2)[a > 1e-6].astype('f4'), s[a > 1e-6]
def main():
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; D = np.load(f'{OUT}/tmp/{SHIP}_far.npz'); H = D['hull'][..., :3].astype(float); bpy.ops.import_scene.gltf(filepath=os.path.abspath(f'{OUT}/tmp/{SHIP}_near.glb')); src = [o for o in bpy.data.objects if o.type == 'MESH']
    a = np.linalg.norm(np.cross(H[:, 1] - H[:, 0], H[:, 2] - H[:, 0]), axis=1); H, sect, dark = H[a > 0.02 * U * U], D['hsect'][a > 0.02 * U * U], D['dark'][a > 0.02 * U * U]; key = np.sort(np.round(H, 2).view([('', float)] * 3)[..., 0], axis=1); _, i = np.unique(np.array([hash(x.tobytes()) for x in key]), return_index=True); i.sort(); H, sect, dark = H[i], sect[i], dark[i]
    S = sorted(set(sect.tolist())); o = mesh('far', H, unwrap(H, dark), np.array([S.index(x) for x in sect])); mats = []
    for s in S: m = bpy.data.materials.new('F_' + s); m.use_nodes = True; o.data.materials.append(m); mats.append(m)
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 4; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 0; b = sc.render.bake; b.use_selected_to_active = True; b.cage_extrusion = 3.0 * U; b.max_ray_distance = 7.0 * U; b.margin = 4; sc.render.threads_mode = 'FIXED'; sc.render.threads = int(os.environ.get('THREADS', 4)); imgs = {}
    for kind in ('BC', 'Emissive', 'ORM'):
        for x in src:
            for m in x.data.materials:   # show one input of the finished paint as pure light
                N, L = m.node_tree.nodes, m.node_tree.links; pb = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); e = N.get('BK') or N.new('ShaderNodeEmission'); e.name = 'BK'; [L.remove(l) for l in list(e.inputs[0].links)]; e.inputs[1].default_value = 1; val = lambda k: (pb.inputs[k].links[0].from_socket, None) if pb.inputs[k].links else (None, pb.inputs[k].default_value)
                if kind == 'ORM':
                    c = N.get('CK') or N.new('ShaderNodeCombineColor'); c.name = 'CK'; c.inputs[0].default_value = 1
                    for i, v in ((1, val('Roughness')), (2, val('Metallic'))): L.new(v[0], c.inputs[i]) if v[0] else setattr(c.inputs[i], 'default_value', v[1])
                    L.new(c.outputs[0], e.inputs[0])
                else:
                    v = val('Base Color' if kind == 'BC' else 'Emission Color'); L.new(v[0], e.inputs[0]) if v[0] else setattr(e.inputs[0], 'default_value', v[1])
                    if kind == 'Emissive': e.inputs[1].default_value = pb.inputs['Emission Strength'].default_value if m.name.startswith(('lit', 'room_')) or (m.name.startswith('emi') and pb.inputs['Emission Strength'].default_value * max(pb.inputs['Emission Color'].default_value[:3]) < 6) else 0   # lamps stay real, so they are left out of the picture
                L.new(e.outputs[0], next(n for n in N if n.type == 'OUTPUT_MATERIAL').inputs[0])
        sc.cycles.samples = 16 if kind == 'Emissive' else 4; px = PX // 2 if kind == 'ORM' else PX; im = bpy.data.images.new('far' + kind, px, px, float_buffer=True, is_data=True)
        for m in mats: nt = m.node_tree; tn = nt.nodes.get('T') or nt.nodes.new('ShaderNodeTexImage'); tn.name = 'T'; tn.image = im; nt.nodes.active = tn
        bpy.ops.object.select_all(action='DESELECT'); [x.select_set(True) for x in src]; o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='EMIT'); a = np.zeros(px * px * 4, 'f4'); im.pixels.foreach_get(a); a = a.reshape(px, px, 4)[::-1]; imgs[kind] = a[..., :3].copy()
        if kind == 'BC': hit = a[..., :3].max(2) > 0; print('picture filled %.0f%%' % (100 * hit.mean()), flush=True)
    from PIL import Image; os.makedirs(OUT + '/textures', exist_ok=True); em = imgs['Emissive']; top = min(8.0, max(1.0, float(em.max()))); bg = np.median(imgs['BC'][hit], axis=0); imgs['BC'][~hit] = bg
    for k, a in dict(BC=GP.srgb(np.clip(imgs['BC'], 0, 1)), Emissive=GP.srgb(np.clip(em / top, 0, 1)), ORM=np.clip(imgs['ORM'], 0, 1)).items(): Image.fromarray((a * 255 + 0.5).astype('u1')).save(f'{OUT}/textures/T_{SHIP}_Far_{k}.png', optimize=True)
    json.dump(dict(strength=top), open(f'{OUT}/tmp/{SHIP}_far.json', 'w')); gl, gs, gk = D['glow'], D['gslot'], D['gsect']; names = [f'M_{SHIP}_Far'] + sorted(set(gs.tolist())); total = {}
    for x in src: bpy.data.objects.remove(x)
    for lod in (2, 3):
        if lod == 3 and len(o.data.polygons) <= TRI3 * 1.1: break   # already as light as LOD3 would be
        if lod == 3: bpy.context.view_layer.objects.active = o; d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, TRI3 / len(o.data.polygons)); d.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d')
        A, s = soup(o)
        for i, k in enumerate(S):
            g = gk == k; V = np.concatenate([A[s == i], gl[g]]); M = np.r_[np.zeros((s == i).sum(), int), [names.index(q) for q in gs[g]]].astype(int); VP.write(f'{OUT}/SM_{SHIP}_VR_{k}_LOD{lod}.glb', V, M, names); total.setdefault(k, []).append((len(V), len(set(M.tolist()))))
    print(SHIP, 'far', {k: v for k, v in total.items()}, 'sum', [sum(v[min(i, len(v) - 1)][0] for v in total.values()) for i in (0, 1)], flush=True)
main()
