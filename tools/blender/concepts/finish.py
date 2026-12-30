"""Turns a ckit.Ship into Blender objects and saves <out>/<name>.blend"""
import sys, os, math, json, numpy as np
import ckit as C; K = C.K
RAID = {'rAsh': (0.052, 0.047, 0.045), 'rRust': (0.17, 0.060, 0.028), 'rOx': (0.105, 0.028, 0.020), 'rSoot': (0.022, 0.021, 0.021), 'rYel': (0.23, 0.14, 0.035), 'rBlu': (0.05, 0.10, 0.165), 'rPale': (0.27, 0.27, 0.25), 'rSteel': (0.15, 0.155, 0.16), 'rGrn': (0.075, 0.095, 0.06)}
def finish(sh, out):
    src = open(os.path.join(os.path.dirname(C.HERE), 'build.py')).read(); src = src[:src.index('\n# game-ready files keep moving parts apart')]; src = src.replace("for s_ in ('hull', 'plate'): tex_files(s_)", ''); argv = sys.argv; sys.argv = ['build.py', '.', out, 'orev' if sh.up > 1 else 'benayahu']
    G = {'__name__': 'x', '__file__': os.path.join(os.path.dirname(C.HERE), 'build.py')}; exec(compile(src, 'build.py', 'exec'), G); sys.argv = argv; bpy, scn, make, weld, mat, Vector, BVHTree = [G[k] for k in ('bpy', 'scn', 'make', 'weld', 'mat', 'Vector', 'BVHTree')]; G['UP'] = UP = sh.up; G['FP'].update(RAID)
    G['FP'].update({'jIvory': (0.50, 0.49, 0.44), 'jTek': (0.030, 0.125, 0.40), 'tile': (0.035, 0.036, 0.04), 'tileW': (0.55, 0.55, 0.53)}); glow = dict(amber='emi_14_4.2_0.8', blue='emi_2.2_6.5_12', red='emi_9_0.5_0.25', soft='emi_1.6_2.0_2.4'); pal = dict(sh.pal, name=sh.name); c = sh.cfg; R = np.random.default_rng(c['seed'])
    root = bpy.data.objects.new(sh.name, None); scn.collection.objects.link(root); acc = K.Acc(); raw = {}; solids = []; key_ = lambda k: glow.get(k, k)
    if sh.raider:   # patchwork: each run of plates takes the paint of the ship it was cut from
        sites = R.uniform(-1, 1, (sh.raider['n'], 3)); allv = np.concatenate([p[1] for p in sh.parts]).reshape(-1, 3) * UP; mid, ext = (allv.min(0) + allv.max(0)) / 2, np.ptp(allv, axis=0) / 2; keys = list(sh.raider['mix']); pr = np.array([sh.raider['mix'][k] for k in keys]); who = R.choice(len(keys), len(sites), p=pr / pr.sum())
        def patch(P): q = (P - mid) / ext * [1, 1, 1.6]; return keys[who[np.linalg.norm(sites * [1, 1, 1.6] - q, axis=1).argmin()]]
        class Det(K.Detail):
            def paint(s, P): return patch(P) if s.R.random() < 0.9 else 'rSoot'
    else: Det = K.Detail
    D = Det(acc, sh.liv, 0, c['rows'], c['widths'], c['k'], c['seed'], np.array(sh.keep, float).reshape(-1, 3) * UP)
    for key, T, plate in sh.parts:
        T = T * UP; key = key_(key); solids.append(T); done = False
        if plate:
            N = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); N /= np.maximum(1e-9, np.linalg.norm(N, axis=1))[:, None]; D.key = key if key in G['FP'] and not (sh.raider and key == 'rAsh') else None; used = np.zeros(len(T), bool); idx = {t.tobytes(): i for i, t in enumerate(T)}
            for n, g, area, sm in K.patches(T, np.repeat(N[:, None], 3, 1), c['minA'], c['minW']):
                n0 = sum(x[3] for x in acc.d.values()); D.face(n, g, area, key in ('dark', 'darkB'))
                if sum(x[3] for x in acc.d.values()) > n0:
                    for t in g: used[idx[t.tobytes()]] = True
            raw.setdefault('under', []).append(T[used]); T = T[~used]
        if len(T): raw.setdefault(patch(T.reshape(-1, 3).mean(0)) if sh.raider and key in ('hullA', 'hullC') else key, []).append(T)
    if sh.raider:   # plates from other ships, laid over the hull at any angle and bolted down
        H = np.concatenate([t[1] * UP for t in sh.parts if t[2]]); n = np.cross(H[:, 1] - H[:, 0], H[:, 2] - H[:, 0]); ar = np.linalg.norm(n, axis=1); n = n / np.maximum(ar, 1e-9)[:, None]; b_ = sh.raider['scab']; tree = BVHTree.FromPolygons(np.concatenate(solids).reshape(-1, 3).tolist(), np.arange(len(np.concatenate(solids)) * 3).reshape(-1, 3).tolist())
        for i in R.choice(len(H), b_['n'] * 3, p=ar / ar.sum()):
            u_ = R.dirichlet((2, 2, 2)); P = u_ @ H[i]; nn = n[i]; a = H[i][1] - H[i][0]; a = a / np.linalg.norm(a); t = R.normal(0, 0.35); b = np.cross(nn, a); u = a * math.cos(t) + b * math.sin(t); v = np.cross(nn, u); w, d = R.uniform(*b_['size'], 2) * UP * [1.5, 0.85]; hits = [tree.ray_cast(Vector(P + u * x * w * 0.46 + v * y * d * 0.46 + nn * w * 0.3), Vector(-nn), w * 0.6) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1), (0, 0))]
            if any(h[0] is None or abs((np.array(h[0]) - P) @ nn) > 0.02 * w for h in hits): continue   # an overhanging plate would float
            F = np.stack([u, v, nn]); th = 0.035 * min(w, d) + 0.75 * c['k']; k2 = keys[R.choice(len(keys), p=np.sqrt(pr) / np.sqrt(pr).sum())]; V, S, L = K.gbox((0, 0, -0.4 * c['k']), (w, d, th + 0.4 * c['k']), 0.97); acc.add(k2, V @ F + P, S, L)
            for x in np.linspace(-0.44, 0.44, 5):
                for y in (-0.42, 0.42): V, S, L = K.gcyl((x * w, y * d, th), (x * w, y * d, th * 1.35), 0.018 * min(w, d) + 0.05 * c['k'], 6); acc.add('wornD', V @ F + P, S, L)
    A = np.concatenate(solids + [t[1] * UP for t in sh.smooth]).reshape(-1, 3); Vb, Fb, o = [A], np.arange(len(A)).reshape(-1, 3).tolist(), len(A)
    for (k, s), (V, S, L) in acc.merged().items():
        if k.startswith(('worn', 'lit')) or k == 'glassOff': continue
        Vb.append(V); st = np.r_[0, np.cumsum(S)]; L2 = (L + o).tolist(); Fb += [L2[a:b] for a, b in zip(st[:-1], st[1:])]; o += len(V)
    bvh = BVHTree.FromPolygons(np.vstack(Vb).tolist(), Fb); D.hardware(bvh, c['dens'], c['lamps'])
    for key, Ts in raw.items():
        T = np.concatenate(Ts)
        if len(T): make(f'{sh.name}_{key}_base', *weld(T), mat(key, pal), root, texm=c['tex'], angle=32)
    for i, (key, T) in enumerate(sh.smooth): make(f'{sh.name}_{key}_soft{i}', *weld(T * UP), mat(key_(key), pal), root, texm=c['tex'], angle=50)
    for (key, sm), (V, S, L) in acc.merged().items(): make(f'{sh.name}_{key}_{"round" if sm else "detail"}', V, S, L, mat(key, pal), root, texm=c['tex'], angle=40 if sm else None)
    b2 = lambda p: Vector((p[0], -p[2], p[1])); font = bpy.data.fonts.load('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf')
    for txt, P, n, u, h, key in sh.text:   # names on their own plate, set on the hull by a ray
        hit = bvh.ray_cast(Vector((P + n * 0.4 * np.ptp(A[:, 0]) / UP) * UP), Vector(-n), np.ptp(A[:, 0]) * 2); assert hit[0] is not None, ('no hull behind', txt); P = np.array(hit[0]) / UP; n1 = np.array(hit[1]); n = n1 if n1 @ n > 0 else -n1; u = u - n * (u @ n); u /= np.linalg.norm(u)   # lies along the plate it lands on
        cu = bpy.data.curves.new('Name', 'FONT'); cu.body = txt; cu.font = font; cu.size = h; cu.extrude = 0.02 * h; cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; ob = bpy.data.objects.new(f'{sh.name}_name', cu); scn.collection.objects.link(ob); ob.parent = root; cu.materials.append(mat(key, pal)); from mathutils import Matrix
        v = np.cross(n, u); M = Matrix((b2(u), b2(v), b2(n))).transposed().to_4x4(); M.translation = b2(P + n * (0.9 * c['k'] / UP + 0.03 * h)); ob.matrix_local = M
    for E, r in sh.eng: l = bpy.data.lights.new('engine', 'POINT'); l.color = (1, 0.42, 0.12) if sh.raider else (0.45, 0.72, 1.0); l.energy = 260 * r * r; l.shadow_soft_size = r * 0.5; ob = bpy.data.objects.new('engine', l); scn.collection.objects.link(ob); ob.parent = root; ob.location = b2(E + [0, 0, r * 0.6])
    big = 2.8 if sh.up > 1 else 1.7   # raider lamps must still show at 2 km, where a headset pixel is 1.7 m wide
    for P, col, r in [(P, tuple(3.5 * c for c in col), r * big) if sh.raider and col[0] > 10 else (P, col, r) for P, col, r in sh.lamps]: V, S, L = K.gdome((0, 0, 0), r * UP, 10, 4); q = np.array(bvh.find_nearest(Vector((P * UP).tolist()))[0]); V = np.vstack([V, V * [1, 1, -1]]); S, L = list(S) * 2, list(L) + [x + len(V) // 2 for x in L]; make(f'{sh.name}_lamp', V + q, S, L, mat('emi_%.3g_%.3g_%.3g' % col, pal), root)
    for o_, d_ in D.lamps: l = bpy.data.lights.new('flood', 'SPOT'); l.energy = 26000 * c['k'] ** 2; l.color = (1, 0.88, 0.7); l.spot_size = 2; l.spot_blend = 0.7; l.shadow_soft_size = 0.4 * c['k']; ob = bpy.data.objects.new('flood', l); scn.collection.objects.link(ob); ob.parent = root; ob.location = b2(np.array(o_) / UP); ob.rotation_mode = 'QUATERNION'; ob.rotation_quaternion = b2(d_).to_track_quat('-Z', 'Y')
    lo, hi = A.min(0) / UP, A.max(0) / UP; bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=f'{out}/{sh.name}.blend', compress=True); json.dump(sh.points, open(f'{out}/{sh.name}_points.json', 'w'), indent=1); np.savez(f'{out}/{sh.name}_solids.npz', *[t[1] for t in sh.parts], *[t[1] for t in sh.smooth]); print(sh.name, 'size x y z', np.round(hi - lo, 1), 'tris', sum(sum(len(p.vertices) - 2 for p in ob.data.polygons) for ob in scn.objects if ob.type == 'MESH'), flush=True)
