"""python3 conticpack.py <scene.blend> <pictures> <suit.npz> <m_quiet.npz>,<m_scene.npz>,... <out> [van] [gear] [suits] [cousin]   The Contic Bros. for Unreal, from the scene conticscene.py built.
SM_Contic_Van_L0..2, SM_Contic_Site_L0..2 (panel, rail, lamps, booms; its origin is the middle of the panel), SK_Contic_Gear (tools, hose, spark, both lines), SK_Contic_1 and _2 _L0..2, and Contic_Plan.json with the places.
Each _L0 and the gear hold one motion in rounds of 26 s: quiet work, then each scene of conticmotion.py and conticgags.py. The cousin's suit3.npz lies beside suit.npz, and his motions c_<scene>.npz beside theirs. All rounds start and end in the same pose.
All flat colours share one small picture, and each suit has one set of pictures, so a suit is one draw and the van seven."""
import sys, os, json, math, struct, time
import numpy as np, bpy
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); A = [','.join(os.path.abspath(b) for b in a.split(',')) for a in sys.argv[1:6]]; WHAT = sys.argv[6:] or ['van', 'suits']; BL, D, SUIT, MO, OUT = A; _a = sys.argv; sys.argv = ['x', OUT, OUT]; import gse, glb, crewlight, conticvan; sys.argv = _a
import meshoptimizer
GLOW = 16.0; os.makedirs(OUT, exist_ok=True)
gse.COL['copper'] = ((0.42, 0.17, 0.075), 0.42, 0.75); gse.EMI['arc'] = ((0.75, 0.88, 1.0), 140); KEYS = list(gse.COL) + list(gse.EMI); COLS = 64
place = lambda k: ((KEYS.index(k) * 8 + 4) / (COLS * 8), 0.5)
def flat_pictures():
    bc, orm, em = np.zeros((8, COLS * 8, 3)), np.zeros((8, COLS * 8, 3)), np.zeros((8, COLS * 8, 3)); assert len(KEYS) <= COLS; orm[:] = (1, 0.6, 0)
    for i, k in enumerate(KEYS):
        x = slice(i * 8, i * 8 + 8)
        if k in gse.EMI: em[:, x] = np.minimum(np.array(gse.EMI[k][0]) * gse.EMI[k][1] / GLOW, 1)
        else: c, r, m = gse.COL[k]; bc[:, x] = c; orm[:, x] = (1, r, m)
    save('Paint', bc, orm, em)
def save(n, bc, orm, em=None, N=None):
    from PIL import Image
    for k, a in (('BC', crewlight.srgb(bc)), ('ORM', orm), ('E', None if em is None else crewlight.srgb(em)), ('N', N)):
        if a is not None: Image.fromarray((np.clip(a, 0, 1) * 255 + 0.5).astype('u1')).save(f'{OUT}/T_Contic_{n}_{k}.png')
def thin(V, F, U, w, want, prune=True):
    """As crewlight.thin, for bodies without its bones. Points stay where they are, so weights stay exact."""
    if len(F) <= want: return V, F, U, w
    _, back, inv = np.unique(np.column_stack([F.ravel(), np.round(U.reshape(-1, 2) * 8192).astype('i8')]), axis=0, return_index=True, return_inverse=True); v = F.ravel()[back]; uv = U.reshape(-1, 2)[back].astype('f4'); f = inv.ravel().astype('u4'); P = V[v].astype('f4').copy(order='C'); t = V[F]; n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); N = np.zeros((len(V), 3)); [np.add.at(N, F[:, k], n) for k in range(3)]; N = (N / np.maximum(np.linalg.norm(N, axis=1), 1e-12)[:, None])[v]
    out = np.zeros(len(f), 'u4'); att = np.column_stack([uv, N]).astype('f4').copy(order='C'); got = meshoptimizer.simplify_with_attributes(out, f, P, att, np.array([0.6, 0.6, 0.08, 0.08, 0.08], 'f4'), target_index_count=want * 3, target_error=1.0, options=meshoptimizer.SIMPLIFY_PRUNE if prune else 0, vertex_lock=np.zeros(len(P), 'u1'), result_error=np.zeros(1, 'f4')); g = out[:got].reshape(-1, 3)
    b = v[g]; used, inv = np.unique(b, return_inverse=True); return V[used], inv.reshape(-1, 3), uv[g], None if w is None else w[used]
def weld(V, F):
    k, inv = np.unique(np.round(V * 2e4).astype('i8'), axis=0, return_inverse=True); back = np.zeros(len(k), int); back[inv.ravel()] = np.arange(len(V)); F = inv.ravel()[F]; ok = (F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 2] != F[:, 0]); return V[back], F[ok], ok
def gather(objs, inv):
    """All meshes as one: points, faces, UVs with v down, slot names."""
    dg = bpy.context.evaluated_depsgraph_get(); Vs, Fs, Us, Ms, names, o0 = [], [], [], [], ['Contic_Paint'], 0
    for o in objs:
        e = o.evaluated_get(dg); me = bpy.data.meshes.new_from_object(e); me.calc_loop_triangles(); n = len(me.loop_triangles)
        if not n: continue
        V = np.empty(len(me.vertices) * 3, 'f4'); me.vertices.foreach_get('co', V); M4 = np.array(inv @ o.matrix_world); V = V.reshape(-1, 3) @ M4[:3, :3].T + M4[:3, 3]; F = np.empty(n * 3, 'i4'); me.loop_triangles.foreach_get('vertices', F); LL = np.empty(n * 3, 'i4'); me.loop_triangles.foreach_get('loops', LL); mi = np.empty(n, 'i4'); me.loop_triangles.foreach_get('material_index', mi); U = np.zeros((n * 3, 2))
        if me.uv_layers: u = np.empty(len(me.loops) * 2, 'f4'); me.uv_layers[0].data.foreach_get('uv', u); U = u.reshape(-1, 2)[LL].astype(float); U[:, 1] = 1 - U[:, 1]
        U = U.reshape(-1, 3, 2); M = np.zeros(n, int)
        for i, m in enumerate(me.materials):
            j = mi == i; k = m.name if m else 'H_dark'
            if not j.any(): continue
            if k.startswith('Contic_') and bpy.data.materials[k].node_tree.nodes.get('Image Texture'):
                if k not in names: names.append(k)
                M[j] = names.index(k)
            else: k = k.split('.')[0]; k = k[2:] if k.startswith('H_') else k; assert k in KEYS, (o.name, k); U[j] = place(k)
        F = F.reshape(-1, 3); F = F[:, ::-1] if np.linalg.det(M4[:3, :3]) < 0 else F; Vs.append(V); Fs.append(F + o0); Us.append(U); Ms.append(M); o0 += len(V)
    V, F, ok = weld(np.concatenate(Vs), np.concatenate(Fs)); return V, F, np.concatenate(Us)[ok], np.concatenate(Ms)[ok], names
def still(name, objs, inv, lods):
    V, F, U, M, names = gather(objs, inv); out = []
    for i, want in enumerate(lods):
        a = M == 0; v, f, u, _ = thin(V, F[a], U[a], None, max(want - int((~a).sum()), 50)); glb.write(f'{OUT}/SM_Contic_{name}_L{i}.glb', np.concatenate([v, V]), np.concatenate([f, F[~a] + len(v)]), np.concatenate([u, U[~a]]), np.r_[np.zeros(len(f), int), M[~a]], names, hard=38); out.append(len(f) + int((~a).sum()))
    print(name, 'triangles', out, 'draws', len(names), 'size', np.round(np.ptp(V, 0), 2)); return V
def suit(who, Z):   # 1 and 2 the brothers, 3 the cousin of conticcousin.py
    """One skin, one picture set: the full suit's colours, shine, glow and folds are baked onto its 40,000-triangle version."""
    t0 = time.time(); import conticmat
    if who == 3: bpy.context.scene.collection.objects.link(bpy.data.objects.new('Brother3', conticmat.mesh(bpy, D, Z, 3)))
    hi = next(o for o in bpy.data.objects if o.name == f'Brother{who}'); hi.data = hi.data.copy(); hi.data.vertices.foreach_set('co', Z['v'].astype('f4').ravel()); hi.data.update(); hi.parent = None; hi.matrix_world.identity(); S = Z['s']; F, V, w = Z['f'], Z['v'], Z['w']; U = np.zeros((len(F), 3, 2)); x = Z['x']; U[:, :, 0] = S[:, None] * 0.2 + np.round(np.maximum(x[F][:, :, :4], 0)) @ [0.05, 0.05, 0.05, 0.05]
    v, f, _, wl = thin(V, F, U, w, 40000); me = bpy.data.meshes.new('lo'); me.from_pydata(v.tolist(), [], f.tolist()); lo = bpy.data.objects.new('lo', me); sc = bpy.context.scene; sc.collection.objects.link(lo); me.polygons.foreach_set('use_smooth', np.ones(len(f), bool)); crewlight.only(lo); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(70), island_margin=0.0); bpy.ops.object.mode_set(mode='OBJECT')
    u = np.empty(len(f) * 6, 'f4'); me.uv_layers[0].data.foreach_get('uv', u); u = u.reshape(-1, 3, 2); c = v[f].mean(1); logo = (c[:, 0] < -0.35) & (abs(c[:, 1]) < 0.19) & (c[:, 2] > 1.07) & (c[:, 2] < 1.43) & (np.abs(np.cross(v[f][:, 1] - v[f][:, 0], v[f][:, 2] - v[f][:, 0])[:, 0]) > 1e-3); grow = [(logo, 2.6)]
    if who == 3:   # the patches on the vest, the small ones in front, and the screen
        nx = np.cross(v[f][:, 1] - v[f][:, 0], v[f][:, 2] - v[f][:, 0]); nx = nx[:, 0] / np.maximum(np.linalg.norm(nx, axis=1), 1e-12); scr = Z['bindT'][list(Z['bones']).index('Comm')]; near = np.linalg.norm(c - scr, axis=1) < 0.2; grow = [((nx < -0.45) & (c[:, 0] < -0.2) & (abs(c[:, 1]) < 0.24) & (c[:, 2] > 1.02) & (c[:, 2] < 1.5) & ~near, 1.9), ((nx > 0.45) & (c[:, 0] > 0.02) & (abs(c[:, 1]) > 0.10) & (abs(c[:, 1]) < 0.21) & (c[:, 2] > 1.10) & (c[:, 2] < 1.39) & ~near, 1.7), (near & (nx < -0.9), 2.2)]
    print('faces with writing', [int(g.sum()) for g, _ in grow])
    for g, k in grow: u[g] = u[g] * k + 3 * k
    me.uv_layers[0].data.foreach_set('uv', u.ravel())
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(margin=0.0015, rotate=True); bpy.ops.object.mode_set(mode='OBJECT'); me.uv_layers[0].data.foreach_get('uv', q := np.empty(len(f) * 6, 'f4')); u = q.reshape(-1, 3, 2).astype(float); assert u.min() > -0.01 and u.max() < 1.01
    for o in list(sc.objects):
        if o not in (hi, lo): o.hide_render = True
    m = bpy.data.materials.new('bake'); m.use_nodes = True; im = bpy.data.images.new('b', 2048, 2048, float_buffer=True); im.colorspace_settings.name = 'Non-Color'; t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = im; m.node_tree.nodes.active = t; me.materials.append(m); sc.render.engine = 'CYCLES'; sc.render.threads_mode = 'FIXED'; sc.render.threads = 2; sc.cycles.samples = 4; sc.world = None; hi.select_set(True); lo.select_set(True); bpy.context.view_layer.objects.active = lo
    def bake(kind): bpy.ops.object.bake(type=kind, use_selected_to_active=True, cage_extrusion=0.012, max_ray_distance=0.03, margin=8, use_clear=True); a = np.empty(2048 * 2048 * 4, 'f4'); im.pixels.foreach_get(a); return a.reshape(2048, 2048, 4)[::-1, :, :3].copy()
    N = bake('NORMAL'); N = np.stack([N[..., 0], 1 - N[..., 1], N[..., 2]], -1)   # Unreal reads green the other way up
    def lit(pick):   # each paint's own value as light, so that no shading gets in
        undo = []
        for mt in hi.data.materials:
            nt = mt.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); e = nt.nodes.new('ShaderNodeEmission'); o = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL'); was = o.inputs[0].links[0].from_socket; pick(nt, b, e); nt.links.new(e.outputs[0], o.inputs[0]); undo.append((nt, e, o, was))
        a = bake('EMIT'); [(nt.links.new(was, o.inputs[0]), nt.nodes.remove(e)) for nt, e, o, was in undo]; return a
    def feed(nt, b, name, sock):
        s = b.inputs[name]
        if s.links: nt.links.new(s.links[0].from_socket, sock)
        else: d = s.default_value; sock.default_value = tuple(d) if hasattr(d, '__len__') else ((d,) * 3 + (1,))
    bc = lit(lambda nt, b, e: feed(nt, b, 'Base Color', e.inputs[0])); rough = lit(lambda nt, b, e: feed(nt, b, 'Roughness', e.inputs[0]))[..., :1]; metal = lit(lambda nt, b, e: feed(nt, b, 'Metallic', e.inputs[0]))[..., :1]; k = {mt.name: b.inputs['Emission Strength'].default_value for mt in hi.data.materials for b in mt.node_tree.nodes if b.type == 'BSDF_PRINCIPLED'}
    def glow(nt, b, e): s = b.inputs['Emission Strength'].default_value; feed(nt, b, 'Emission Color', e.inputs[0]); e.inputs[1].default_value = s / GLOW
    em = lit(glow); em[~np.isfinite(em)] = 0; save(f'Suit{who}', np.where(em.max(-1, keepdims=True) > 0.02, 0, bc), np.concatenate([np.ones_like(rough), rough, metal], -1), em, N)
    B = [str(b) for b in Z['bones']]; bones = {b: (B[p] if (p := Z['parent'][i]) >= 0 else None, Z['bindT'][i]) for i, b in enumerate(B)}; u[:, :, 1] = 1 - u[:, :, 1]; out = []
    # the far one goes without pruning, which took its helmet, hands and logo off
    for i, want in enumerate((40000, 12000, 4000)): v2, f2, u2, w2 = thin(v, f, u, wl, want, i < 2); p = f'{OUT}/SK_Contic_{who}_L{i}.glb'; glb.skin(p, v2, f2, u2, np.zeros(len(f2), int), [f'Contic_Suit{who}'], bones, w2); out.append(len(f2)); hi.hide_render = lo.hide_render = True
    move(f'{OUT}/SK_Contic_{who}_L0.glb', Z, who, B); print('suit', who, 'triangles', out, '%.0f s' % (time.time() - t0), flush=True); bpy.data.objects.remove(lo)
def quat(R):
    from scipy.spatial.transform import Rotation; q = Rotation.from_matrix(R).as_quat(); [q.__setitem__(i, -q[i]) for i in range(1, len(q)) if (q[i] * q[i - 1]).sum() < 0]; return q
def animate(path, name, par, G, T, fps, S=None):
    """Adds a motion to the file: each bone's turn against its parent (G as change from the rest), and its place. S: sizes, where a bone shrinks away."""
    C = np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0]], float); n = len(G); G = np.concatenate([G, G[:1]]); T = np.concatenate([T, T[:1]])
    raw = open(path, 'rb').read(); nj = struct.unpack('<I', raw[12:16])[0]; j = json.loads(raw[20:20 + nj]); blob = raw[28 + nj:]
    def put(a, typ, box=False):
        nonlocal blob
        a = a.astype('<f4'); blob += b'\0' * (-len(blob) % 4); j['bufferViews'].append(dict(buffer=0, byteOffset=len(blob), byteLength=a.nbytes)); blob += a.tobytes(); d = dict(bufferView=len(j['bufferViews']) - 1, componentType=5126, count=len(a), type=typ); d.update(dict(min=[float(a.min())], max=[float(a.max())]) if box else {}); j['accessors'].append(d); return len(j['accessors']) - 1
    t = put(np.arange(n + 1) / float(fps), 'SCALAR', True); sam, ch = [], []
    for i, p in enumerate(par):
        R = G[:, i] if p < 0 else np.transpose(G[:, p], (0, 2, 1)) @ G[:, i]; o = T[:, i] if p < 0 else np.einsum('nji,nj->ni', G[:, p], T[:, i] - T[:, p]); tracks = [('rotation', quat(C @ R @ C.T), 'VEC4'), ('translation', o @ C.T, 'VEC3')]
        if S and i in S: q = np.append(S[i], S[i][0]); tracks.append(('scale', np.repeat(q[:, None], 3, 1), 'VEC3'))
        for path_, a, typ in tracks: sam.append(dict(input=t, output=put(a, typ), interpolation='LINEAR')); ch.append(dict(sampler=len(sam) - 1, target=dict(node=i, path=path_)))
    j['animations'] = [dict(name=name, samplers=sam, channels=ch)]; blob += b'\0' * (-len(blob) % 4); j['buffers'][0]['byteLength'] = len(blob); js = json.dumps(j).encode(); js += b' ' * (-len(js) % 4); open(path, 'wb').write(struct.pack('<4sIIII', b'glTF', 2, 28 + len(js) + len(blob), len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + blob)
def move(path, Z, who, B):
    M = motion()
    if who == 3: R = [np.load(os.path.join(os.path.dirname(f), 'c' + os.path.basename(f)[1:])) for f in MO.split(',')]; M = dict(G=np.concatenate([r['G'] for r in R])[:, None], T=np.concatenate([r['T'] for r in R])[:, None], fps=R[0]['fps']); animate(path, 'Contic_3', Z['parent'], M['G'][:, 0] @ np.transpose(Z['bindG'], (0, 2, 1)), M['T'][:, 0], M['fps']); return
    animate(path, f'Contic_{who}', Z['parent'], M['G'][:, who - 1] @ np.transpose(Z['bindG'], (0, 2, 1)), M['T'][:, who - 1], M['fps'])
def motion():   # rounds of 26 s, one after the other: quiet work first, then each scene
    R = [dict(np.load(f)) for f in MO.split(',')]
    for r in R: [r.setdefault(k, np.tile(p, (len(r['T']), 1))) for k, p in (('tip', (0.60, -0.215, 0.30)), ('arc', (0.60, -0.215, 0.30)), ('pivot', (-0.55, -0.215, 0.36)))]   # where the torch points, where it sparks, and what the wrench turns on: only the gags move them
    return {k: R[0][k] if k == 'fps' else np.concatenate([r[k] for r in R]) for k in R[0]}
def frames(P):   # a turn for every ring of a line: along it, and without a twist
    D = np.gradient(P, axis=0); D /= np.maximum(np.linalg.norm(D, axis=1), 1e-9)[:, None]; u = np.cross(D[0], [0.3, 0.2, 1]); out = []
    for d in D: u = u - d * (u @ d); u /= np.linalg.norm(u); out.append(np.stack([u, np.cross(d, u), d], 1))
    return np.array(out)
def gear():
    """The wrench, the torch with its hose and spark, and both safety lines, as one skin with a bone for each piece and each ring of a line."""
    import conticscene; from mathutils import Matrix; M = motion(); n = len(M['wrench']); names, par, V, F, U, W, o = ['Root'], [-1], [], [], [], [], 0; G = [np.tile(np.eye(3), (n, 1, 1))]; T = [np.zeros((n, 3))]
    def bone(name, g, t): names.append(name); par.append(0); G.append(g); T.append(t); return len(names) - 1
    def piece(v, f, u, b):   # v in the bone's own axes; b: one bone, or one for each point
        nonlocal o
        b = np.broadcast_to(b, len(v)); V.append(np.array([G[k][0] @ q + T[k][0] for k, q in zip(b, v)])); F.append(np.asarray(f) + o); U.append(u); W.append(b); o += len(v)
    def own(name): v, f, u, m, _ = gather([bpy.data.objects[name]], bpy.data.objects[name].matrix_world.inverted()); return v, f, u
    a = M['wrench'][:, 3]; c, s, z = np.cos(-a), np.sin(-a), 0 * a; piece(*own('Wrench'), bone('Wrench', np.stack([np.stack([c, z, s], -1), np.stack([z, z + 1, z], -1), np.stack([-s, z, c], -1)], 1), M['pivot']))
    tip = M['tip']; d = tip - (M['torch'] + [0, 0.075, 0.03]); d /= np.linalg.norm(d, axis=1)[:, None]; R = []
    for q in d: x = np.cross([0, 0, 1.0], q); x /= np.linalg.norm(x); R.append(np.stack([x, np.cross(q, x), q], 1))
    piece(*own('Torch'), bone('Torch', np.array(R), tip - d * 0.215)); v, f, u = own('Arc'); size = {bone('Arc', np.tile(np.eye(3), (n, 1, 1)), M['arc']): np.maximum(M['fire'], 0.001)}; piece(v, f, u, len(names) - 1)
    def line(name, P, r, k):   # P: pictures by rings by 3
        N = P.shape[1]; g = np.array([frames(p) for p in P]); b = [bone(f'{name}{i:02d}', g[:, i], P[:, i]) for i in range(N)]; q = np.arange(8) * 2 * math.pi / 8; ring = np.column_stack([np.cos(q), np.sin(q), 0 * q]) * r; f = np.array([t for i in range(N - 1) for j in range(8) for t in ((i * 8 + j, i * 8 + (j + 1) % 8, (i + 1) * 8 + (j + 1) % 8), (i * 8 + j, (i + 1) * 8 + (j + 1) % 8, (i + 1) * 8 + j))]); u = np.zeros((len(f), 3, 2)); u[:] = place(k); piece(np.tile(ring, (N, 1)), f, u, np.repeat(b, 8))
    base = tip - d * 0.37; sp = conticscene.spline; line('Hose', np.array([sp([p, p - e * 0.12, (0.95, -0.55, -0.45), (1.35, -0.75, -0.95), (1.5, -0.62, -1.2)], 3) for p, e in zip(base, d)]), 0.009, 'black'); [line('AB'[w], M['lines'][:, w], 0.011, 'orange') for w in (0, 1)]
    V, F, U, b = map(np.concatenate, (V, F, U, W)); w = np.zeros((len(V), len(names))); w[np.arange(len(V)), b] = 1; G, T = np.stack(G, 1), np.stack(T, 1); p = f'{OUT}/SK_Contic_Gear.glb'
    glb.skin(p, V, F, U, np.zeros(len(F), int), ['Contic_Paint'], {k: (None if i == 0 else 'Root', T[0, i]) for i, k in enumerate(names)}, w); animate(p, 'Contic_Gear', par, np.einsum('nbij,bkj->nbik', G, G[0]), T, M['fps'], size); print('gear triangles', len(F), 'bones', len(names))
if __name__ == '__main__':
    bpy.ops.wm.open_mainfile(filepath=BL); sc = bpy.context.scene; site = bpy.data.objects['Contic_Site']; van = bpy.data.objects['Contic_Van']; bpy.context.view_layer.update()
    if 'van' in WHAT:
        from mathutils import Matrix
        flat_pictures(); kids = lambda r: [o for o in r.children if o.type in ('MESH', 'FONT')]; loose = ('Brother', 'Wrench', 'Torch', 'Arc', 'Line', 'Sparks'); still('Van', kids(van), van.matrix_world.inverted(), (50000, 16000, 5000)); still('Site', [o for o in kids(site) if not o.name.startswith(loose)], site.matrix_world.inverted(), (24000, 8000, 2500)); None
        import cv2
        for k in ('SideL', 'SideR', 'Tail', 'Front', 'Roof', 'Signs'):
            for c in ('BC', 'ORM', 'N'): im = cv2.imread(f'{D}/T_Contic_{k}_{c}.png'); im[..., 1] = 255 - im[..., 1] if c == 'N' else im[..., 1]; cv2.imwrite(f'{OUT}/T_Contic_{k}_{c}.png', im)   # Unreal reads a normal map's green the other way up
    if 'van' in WHAT or 'gear' in WHAT:
        gear(); M = motion(); u = lambda q: [round(float(v) * 100, 2) for v in (q[0], -q[1], q[2])]   # Unreal's axes, cm
        json.dump(dict(note='Unreal axes and cm, counted from the middle of the panel', fps=float(M['fps']), round_seconds=26.0, rounds=[os.path.basename(f)[2:-4] for f in MO.split(',')], van_at=u(van.location), van_yaw=round(-math.degrees(van.rotation_euler.z), 3), hips_at_start=[u(M['T'][0, w, 0]) for w in (0, 1)] + [u(np.load(os.path.join(os.path.dirname(MO.split(',')[0]), 'c_quiet.npz'))['T'][0, 0])], lamps=[u(o.location) for o in site.children if o.type == 'LIGHT' and o.data.type == 'AREA']), open(f'{OUT}/Contic_Plan.json', 'w'), indent=1)
    if 'suits' in WHAT: Z = dict(np.load(SUIT)); [suit(w, Z) for w in (1, 2)]
    if 'cousin' in WHAT: suit(3, dict(np.load(SUIT.replace('suit.npz', 'suit3.npz'))))
