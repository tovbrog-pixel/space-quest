"""python3 smooth_gidon_view.py <out.png> <w> <h> <samples> <view> <before|after> <shape.npz> <folder with the ivory Gidon .glb files>   one still; both ships stand in the same place under the same light. View: name in VIEWS."""
import bpy, sys, os, math, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from mathutils import Vector
import smooth_gidon as SG; from smooth_view import flat, Nd, ENV
O, W, H, SPP, VIEW, WHAT, NPZ, DIR = sys.argv[1], *map(int, sys.argv[2:5]), *sys.argv[5:9]
VIEWS = dict(front=(38, 24, 26, (-.3, 0, 0), 55), below=(48, -24, 26, (-.3, 0, 0), 55), rear=(146, 24, 28, (-.6, 0, -.25), 55), side=(90, 3, 27, (0, 0, .15), 55), top=(89.9, 89, 27, (0, 0, 0), 55), canopy=(48, 26, 12, (3.0, -.3, .5), 50))
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; BX = lambda x, y, z: (x, -z, y)
def load(f): old = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{DIR}/{f}'); return [o for o in bpy.data.objects if o not in old]
ship, tur = load('SM_Gidon_Wingman_Ivory.glb'), load('SM_Gidon_NoseTurret_Ivory.glb')
if WHAT == 'before':
    for o in tur: o.location = BX(5.9, .20, 0)
else:
    white, blue, dark = (.60, .632, .688), (.014, .075, .33), (.05, .058, .074); D = flat('dark', dark, .38, .5); WH = flat('white', white, .34, 0, 0, .35); RED = flat('red', (.45, .03, .02), .4); BL = flat('blue', blue, .34, 0, 0, .35)
    def keep(objs, names, loose=None):   # a copy of only some paints of a .glb
        import bmesh
        for o in objs:
            if o.type != 'MESH': continue
            b = bmesh.new(); b.from_mesh(o.data); q = o.data.materials; bad = [f for f in b.faces if not any(q[f.material_index].name.startswith(n) for n in names) or (loose and not loose(f.calc_center_median()))]; bmesh.ops.delete(b, geom=bad, context='FACES'); b.to_mesh(o.data); b.free()
    def put(name, V, T, N, mat): me = bpy.data.meshes.new(name); me.from_pydata([BX(*v) for v in V.tolist()], [], T.tolist()); me.normals_split_custom_set_from_vertices([BX(*n) for n in N.tolist()]); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); me.materials.append(mat); return o
    z = np.load(NPZ); m = bpy.data.materials.new('skin'); m.use_nodes = True; k = Nd(m); b = m.node_tree.nodes['Principled BSDF']; L = k.t.links; ge = k.t.nodes.new('ShaderNodeNewGeometry'); sp = k.t.nodes.new('ShaderNodeSeparateXYZ'); L.new(ge.outputs['Position'], sp.inputs[0]); X, Z, Y = sp.outputs[0], k.m('ABSOLUTE', sp.outputs[1]), sp.outputs[2]
    def mix(f, a, c): q = k.t.nodes.new('ShaderNodeMix'); q.data_type = 'RGBA'; [L.new(v, q.inputs[i]) if hasattr(v, 'is_linked') else setattr(q.inputs[i], 'default_value', (*v, 1)) for i, v in ((0, f), (6, a), (7, c))]; return q.outputs[2]
    AND = lambda *a: a[0] if len(a) == 1 else k.m('MULTIPLY', a[0], AND(*a[1:])); lt = lambda a, c: k.m('LESS_THAN', a, c); gt = lambda a, c: k.m('GREATER_THAN', a, c)
    xs = np.linspace(-8.2, 8, 33); ys = SG.PC(*SG.SPLIT)(xs); cv = k.t.nodes.new('ShaderNodeFloatCurve'); c = cv.mapping.curves[0]; [c.points.new(.5, .5) for _ in range(31)]
    for p, u, v in zip(c.points, (xs + 8.2) / 16.2, ys + 1): p.location = (u, v)
    cv.mapping.update(); L.new(k.m('DIVIDE', k.m('ADD', X, 8.2), 16.2), cv.inputs[1]); off = k.m('SUBTRACT', k.m('ADD', Y, 1.0), cv.outputs[0]); col = mix(lt(off, 0.0), white, blue)
    ch = k.m('ADD', X, k.m('MULTIPLY', Z, .9))
    for c0, w in ((5.75, .30), (-3.9, .32)): col = mix(lt(k.m('ABSOLUTE', k.m('SUBTRACT', ch, c0)), w), col, blue)
    seam = lt(k.m('ABSOLUTE', off), .008)
    for x in (-6.25, -5.05, -1.35, 1.75, 6.75): seam = k.m('MAXIMUM', seam, lt(k.m('ABSOLUTE', k.m('SUBTRACT', X, x)), .007))
    col = mix(k.m('MULTIPLY', seam, .6), col, (.10, .11, .13)); d2 = lambda x, y, z, r: lt(k.m('ADD', k.m('ADD', k.m('POWER', k.m('ABSOLUTE', k.m('SUBTRACT', X, x)), 2.0), k.m('POWER', k.m('ABSOLUTE', k.m('SUBTRACT', Y, y)), 2.0)), k.m('POWER', k.m('ABSOLUTE', k.m('SUBTRACT', Z, z)), 2.0)), r * r)
    cn = k.t.nodes.new('ShaderNodeAttribute'); cn.attribute_name = 'cone'
    dk = [AND(gt(X, .55), lt(X, 1.75), lt(cn.outputs['Fac'], .0)), gt(X, 7.72), AND(lt(X, 4.33), gt(X, 0.0), gt(Y, .45), lt(Z, .8), k.m('ADD', 0.0, 0.0))]
    # inside of the shroud and the missile troughs, by distance
    q = k.m('SQRT', k.m('ADD', k.m('POWER', k.m('ABSOLUTE', k.m('DIVIDE', k.m('SUBTRACT', Y, .3), 1.36)), 2.0), k.m('POWER', k.m('DIVIDE', Z, 2.0), 2.0))); dk.append(AND(lt(X, -6.55), lt(q, .985)))
    for y, z_ in SG.MIS: dk.append(AND(gt(X, -4.6), lt(X, -1.54), lt(k.m('SQRT', k.m('ADD', k.m('POWER', k.m('ABSOLUTE', k.m('SUBTRACT', Y, y)), 2.0), k.m('POWER', k.m('ABSOLUTE', k.m('SUBTRACT', Z, z_ + .03)), 2.0))), .172)))
    for a in ((-4.7, -.20, 3.45), (-4.7, -.82, 3.45), (5.5, .08, .69)): dk += [d2(a[0] + s * .11, a[1], a[2], .042) for s in (-1, 1)]
    at = k.t.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'tub'; dk.append(lt(at.outputs['Fac'], .035)); dkm = k.any(dk); col = mix(dkm, col, dark); L.new(col, b.inputs['Base Color']); b.inputs['Roughness'].default_value = .34; b.inputs['Coat Weight'].default_value = .2; b.inputs['Coat Roughness'].default_value = .12
    hull = put('hull', z['V'], z['T'], z['N'], m); g = SG.glass([z['V'][:, 0], z['V'][:, 1], z['V'][:, 2]]); a = hull.data.attributes.new('tub', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.where(z['V'][:, 1] > .4, g, 1).astype('f4')); p = [z['V'][:, 0], z['V'][:, 1], np.abs(z['V'][:, 2])]; a = hull.data.attributes.new('cone', 'FLOAT', 'POINT'); a.data.foreach_set('value', (SG.nacelles(p) - SG.fuselage(p)).astype('f4'))
    gl = bpy.data.materials.new('glass'); gl.use_nodes = True; t = gl.node_tree; [t.nodes.remove(n) for n in list(t.nodes) if n.type != 'OUTPUT_MATERIAL']; out = next(n for n in t.nodes if n.type == 'OUTPUT_MATERIAL'); fr = t.nodes.new('ShaderNodeFresnel'); fr.inputs[0].default_value = 1.5; tr = t.nodes.new('ShaderNodeBsdfTransparent'); tr.inputs[0].default_value = (.62, .72, .80, 1); go = t.nodes.new('ShaderNodeBsdfGlossy'); go.inputs['Roughness'].default_value = .03; ms = t.nodes.new('ShaderNodeMixShader'); t.links.new(fr.outputs[0], ms.inputs[0]); t.links.new(tr.outputs[0], ms.inputs[1]); t.links.new(go.outputs[0], ms.inputs[2]); t.links.new(ms.outputs[0], out.inputs[0]); put('glass', z['G'], z['S'], z['GN'], gl)
    def turn(p, d, prof, mat, n=40):   # turned part along d (glb axes)
        d = np.array(d, float); d /= np.linalg.norm(d); a = np.cross(d, [0, 1, 0] if abs(d[1]) < .9 else [1, 0, 0]); a /= np.linalg.norm(a); c = np.cross(d, a); t = np.linspace(0, 2 * np.pi, n, endpoint=False); V = [np.array(p) + d * l + (np.cos(t)[:, None] * a + np.sin(t)[:, None] * c) * r for l, r in prof]; V = np.concatenate(V); T = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(prof) - 1) for j in range(n)]
        me = bpy.data.meshes.new('t'); me.from_pydata([BX(*v) for v in V], [], T); me.update(); o = bpy.data.objects.new('t', me); sc.collection.objects.link(o); me.materials.append(mat); [setattr(f, 'use_smooth', True) for f in me.polygons]; e = o.modifiers.new('e', 'EDGE_SPLIT'); e.split_angle = math.radians(35); return o
    plasma = flat('plasma', (.35, .68, 1), .5, 0, 9); amber = flat('amber', (1, .4, .08), .4, 0, 3); lens = flat('lens', (.45, .8, 1), .2, 0, 2.5)
    for y, zz, r in ((0, 1.2, .74), (0, -1.2, .74), (1.0, 0, .66)):
        turn((-6.85, y, zz), (-1, 0, 0), [(0, r * .80), (.25, r * .90), (.7, r), (1.02, r * .97), (1.05, r * .93), (1.02, r * .89), (.6, r * .78), (.55, 0)], D); turn((-7.42, y, zz), (-1, 0, 0), [(0, r * .70), (.02, r * .5), (.03, 0)], plasma); [turn((-6.85 - f, y, zz), (-1, 0, 0), [(0, r * .9), (.02, r * 1.02), (.06, r * 1.02), (.08, r * .9)], D) for f in (.35, .55, .75)]
    for s in (-1, 1):
        turn((-.9, -.5, 3.35 * s), (1, 0, 0), [(0, .10), (.9, .075), (1.55, .07), (1.6, .10), (1.9, .10), (1.95, .07), (2.85, .065), (2.88, .095), (3.28, .095), (3.3, .06), (3.1, .05), (3.1, 0)], D); turn((4.6, -.46, .95 * s), (1, 0, 0), [(0, .075), (1.25, .06), (1.27, .08), (1.58, .08), (1.6, .05), (1.4, .04), (1.4, 0)], D)
        turn((4.79, -.18, 1.42 * s), (1, 0, 0), [(0, .115), (.04, .10), (.06, 0)], lens); turn((.72, 0, 1.76 * s), (.35, 0, s), [(-.05, .10), (.03, .085), (.05, 0)], amber)
        for y, zz in SG.MIS: turn((-4.35, y, (zz + .03) * s), (1, 0, 0), [(0, 0), (0, .085), (.06, .105), (1.95, .105)], WH); turn((-2.4, y, (zz + .03) * s), (1, 0, 0), [(0, .105), (.12, .105)], RED); turn((-2.28, y, (zz + .03) * s), (1, 0, 0), [(0, .105), (.25, .10), (.42, .075), (.52, .035), (.54, 0)], D)
        # radiators: four rounded panels, out and hot, as in the before picture
    hot = flat('hot', (.42, .028, .008), .5, 0, .25)
    for s in (-1, 1):
        for y0, z0, y1, z1 in ((.36, 1.66, 1.62, 2.84), (-.40, 1.62, -1.34, 2.55)):
            u = np.array([0, y1 - y0, z1 - z0]); ln = np.linalg.norm(u); u /= ln; nn = np.cross([1, 0, 0], u); cc = np.array([-5.35, (y0 + y1) / 2, (z0 + z1) / 2])
            for th, inset, mat, r in ((.022, 0, D, .22), (.028, .10, hot, .12)):
                a, b_ = .95 - inset, ln / 2 - inset; t = np.linspace(0, 2 * np.pi, 48, endpoint=False); r0 = r; px = np.sign(np.cos(t)) * (a - r0) + np.cos(t) * r0; pu = np.sign(np.sin(t)) * (b_ - r0) + np.sin(t) * r0; sh = lambda q: -.28 * q
                P = [cc + np.array([1, 0, 0]) * (x + sh(q)) + u * q + nn * g * th for g in (-1, 1) for x, q in zip(px, pu)]; P = [(p[0], p[1], p[2] * s) for p in P]; me = bpy.data.meshes.new('r'); me.from_pydata([BX(*p) for p in P], [], [list(range(48)), list(range(48, 96))] + [(i, (i + 1) % 48, 48 + (i + 1) % 48, 48 + i) for i in range(48)]); o = bpy.data.objects.new('r', me); sc.collection.objects.link(o); me.materials.append(mat)
            for f in (0.0,): P = [cc + np.array([1, 0, 0]) * x + u * q + nn * g * .034 for g in (-1, 1) for x, q in ((-.03 - .28 * -ln / 2.3, -ln / 2.3), (.03 - .28 * -ln / 2.3, -ln / 2.3), (.03 - .28 * ln / 2.3, ln / 2.3), (-.03 - .28 * ln / 2.3, ln / 2.3))]; P = [(p[0], p[1], p[2] * s) for p in P]; me = bpy.data.meshes.new('r'); me.from_pydata([BX(*p) for p in P], [], [(0, 1, 2, 3), (4, 5, 6, 7)]); o = bpy.data.objects.new('r', me); sc.collection.objects.link(o); me.materials.append(D)
    # nose turret: same guns, rounded house
    turn((4.9, .60, 0), (0, 1, 0), [(0, .34), (.05, .33), (.08, .27), (.08, 0)], D); turn((4.9, .66, 0), (0, 1, 0), [(0, .23), (.08, .225), (.15, .19), (.20, .12), (.22, 0)], WH); [turn((5.0, .77, .085 * s), (1, 0, 0), [(0, .05), (.35, .045), (.36, .032), (1.18, .032), (1.2, .045), (1.32, .045), (1.32, .02)], D) for s in (-1, 1)]; turn((5.11, .73, 0), (1, .1, 0), [(0, .05), (.02, .04), (.025, 0)], amber)
    for o in tur: bpy.data.objects.remove(o)
    # the pilot, the lettering and the badges come from the game's own model
    dec = load('SM_Gidon_Wingman_Ivory.glb'); keep(ship, ('M_FlightSuit', 'M_OrdnanceWhite', 'M_Black', 'M_Glass_Canopy'), lambda c: 1.9 < c[0] < 2.95 and abs(c[1]) < .45 and .8 < c[2] < 1.425 and not (c[0] > 2.6)); keep(dec, ('M_Decal',))
    for o in dec:
        if o.type != 'MESH': continue
        for v in o.data.vertices:
            if v.co.z > -.24: v.co.z = (v.co.z - .045) * .72
        s_ = o.modifiers.new('s', 'SUBSURF'); s_.subdivision_type = 'SIMPLE'; s_.levels = s_.render_levels = 5; w_ = o.modifiers.new('w', 'SHRINKWRAP'); w_.target = hull; w_.offset = .006; w_.wrap_method = 'NEAREST_SURFACEPOINT'
    bx = lambda c, s, mat: (bpy.ops.mesh.primitive_cube_add(size=1, location=BX(*c)), setattr(bpy.context.object, 'scale', (s[0], s[2], s[1])), bpy.context.object.data.materials.append(mat), (lambda q: setattr(q, 'width', .05))(bpy.context.object.modifiers.new('b', 'BEVEL')))
    bx((2.1, .66, 0), (.42, .4, .5), D); bx((1.72, .92, 0), (.14, .72, .42), D); bx((3.05, .78, 0), (.35, .3, .7), D); [bx((2.86, .90, q), (.02, .13, .2), lens) for q in (-.2, .2)]
AZ, EL, dist, at_, lensmm = VIEWS[VIEW]; a, e = math.radians(AZ), math.radians(EL); d = Vector((math.cos(a) * math.cos(e), -math.sin(a) * math.cos(e), math.sin(e))); q = d.to_track_quat('Z', 'Y'); r, u = q @ Vector((1, 0, 0)), q @ Vector((0, 1, 0))
cd = bpy.data.cameras.new('c'); cd.lens = lensmm; co = bpy.data.objects.new('c', cd); sc.collection.objects.link(co); sc.camera = co; co.location = Vector(at_) + d * dist; co.rotation_mode = 'QUATERNION'; co.rotation_quaternion = q
for v, en, c in ((r * .6 + u * .8 + d * .55, 4.2, (1, .98, .95)), (r * -.9 - u * .25 + d * .1, 1.1, (.6, .75, 1))): l = bpy.data.lights.new('s', 'SUN'); l.energy = en; l.color = c; l.angle = .03; o = bpy.data.objects.new('s', l); sc.collection.objects.link(o); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = v.to_track_quat('Z', 'Y')
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; N, K = w.node_tree.nodes, w.node_tree.links; bg = next((n for n in N if n.type == 'BACKGROUND'), None) or N.new('ShaderNodeBackground'); ow = next((n for n in N if n.type == 'OUTPUT_WORLD'), None) or N.new('ShaderNodeOutputWorld'); K.new(bg.outputs[0], ow.inputs[0])
tx = N.new('ShaderNodeTexEnvironment'); tx.image = bpy.data.images.load(ENV); lp = N.new('ShaderNodeLightPath'); mx, ad = N.new('ShaderNodeMixRGB'), N.new('ShaderNodeMixRGB'); ad.blend_type = 'ADD'; ad.inputs[0].default_value = 1; K.new(tx.outputs[0], ad.inputs[1]); ad.inputs[2].default_value = (.10, .12, .16, 1); K.new(lp.outputs['Is Camera Ray'], mx.inputs[0]); K.new(ad.outputs[0], mx.inputs[1]); mx.inputs[2].default_value = (.012, .016, .026, 1); K.new(mx.outputs[0], bg.inputs[0])
sc.render.engine = 'CYCLES'; c = sc.cycles; c.samples = SPP; c.use_denoising = True; c.max_bounces = 4; c.transparent_max_bounces = 8; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .1; sc.render.resolution_x, sc.render.resolution_y = W, H; sc.render.filepath = os.path.abspath(O); bpy.ops.render.render(write_still=True)
