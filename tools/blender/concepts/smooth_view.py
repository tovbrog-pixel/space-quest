"""Shared by the smooth concepts: paints, mesh to Blender, light and camera."""
import bpy, math, os, numpy as np
from mathutils import Vector
ENV = '/home/user/shofar-unreal/Shofar/SourceAssets/Sky/T_Space_Env.hdr'
def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)
def g(p): return (p[0], -p[2], p[1])
def put(name, m, mat):
    V, T, N = m; me = bpy.data.meshes.new(name); W = np.c_[V[:, 0], -V[:, 2], V[:, 1]]; me.vertices.add(len(W)); me.vertices.foreach_set('co', W.ravel()); me.loops.add(T.size); me.loops.foreach_set('vertex_index', T.ravel()); me.polygons.add(len(T)); me.polygons.foreach_set('loop_start', np.arange(len(T), dtype='i4') * 3)
    me.polygons.foreach_set('use_smooth', np.ones(len(T), bool)); me.update(); me.validate(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); me.materials.append(mat)
    e = [bpy.data.objects.new(name, me)] if False else None; v = np.cross(W[T[:, 1]] - W[T[:, 0]], W[T[:, 2]] - W[T[:, 0]]); s = np.einsum('ij,ij->', W[T[:, 0]].astype(float), v.astype(float))
    if s < 0: me.flip_normals()
    return o
def flat(name, c, rough=.4, metal=0, emit=0, coat=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat
    if emit: b.inputs['Emission Color'].default_value = (*c, 1); b.inputs['Emission Strength'].default_value = emit
    return m
class Nd:   # tiny node calculator
    def __init__(s, m): s.t = m.node_tree
    def n(s, k, *a, **kw):
        q = s.t.nodes.new('ShaderNode' + k)
        for x, y in kw.items(): setattr(q, x, y)
        for i, v in enumerate(a):
            if v is None: continue
            if hasattr(v, 'links') or hasattr(v, 'is_linked'): s.t.links.new(v, q.inputs[i])
            else: q.inputs[i].default_value = v
        return q.outputs[0]
    def m(s, op, *a): return s.n('Math', *a, operation=op)
    def band(s, x, a, b): return s.m('MULTIPLY', s.m('GREATER_THAN', x, a), s.m('LESS_THAN', x, b))
    def any(s, l):
        o = l[0]
        for q in l[1:]: o = s.m('MAXIMUM', o, q)
        return o
def skin(name, along, paint=(), rows=(), seam=(72, 36), radial=False, base=(.68, .70, .73), blue=(.035, .14, .50), side=None, cell=5.0, on=.55, dark=(), glow=6.0, pads=()):
    """white satin skin. along: long axis (0 x, 1 y, 2 z, glb frame). seams run right round the hull and along it, never staggered (staggered plates read as masonry).
    paint: list of (from, to, slant) blue bands along the hull; rows: heights of window rows; dark: bands of dark grey"""
    m = bpy.data.materials.new(name); m.use_nodes = True; k = Nd(m); b = m.node_tree.nodes['Principled BSDF']; geo = k.t.nodes.new('ShaderNodeNewGeometry'); sp = k.t.nodes.new('ShaderNodeSeparateXYZ'); k.t.links.new(geo.outputs['Position'], sp.inputs[0]); sn = k.t.nodes.new('ShaderNodeSeparateXYZ'); k.t.links.new(geo.outputs['Normal'], sn.inputs[0])
    X, Y, Z = sp.outputs[0], sp.outputs[2], k.m('MULTIPLY', sp.outputs[1], -1.0); NX, NY, NZ = sn.outputs[0], sn.outputs[2], sn.outputs[1]; A = (X, Y, Z)[along]; NA = (NX, NY, NZ)[along]; side = side if side is not None else (2 if along == 0 else 0); S = (X, Y, Z)[side]
    def line(v, step, w): f = k.m('FRACT', k.m('DIVIDE', v, step)); return k.m('LESS_THAN', k.m('MULTIPLY', k.m('MINIMUM', f, k.m('SUBTRACT', 1.0, f)), step), w / 2)
    if radial: ang = k.m('ARCTAN2', Y, S); l2 = line(ang, 2 * math.pi / seam[1], .010)
    else: up = k.m('GREATER_THAN', k.m('ABSOLUTE', NY), .72); l2 = k.m('ADD', k.m('MULTIPLY', line(S, seam[1], 1.1), up), k.m('MULTIPLY', line(Y, seam[1], 1.1), k.m('SUBTRACT', 1.0, up)))
    flatA = k.m('LESS_THAN', k.m('ABSOLUTE', NA), .85); sm = k.m('MULTIPLY', k.m('MAXIMUM', line(A, seam[0], 1.5), l2), flatA)
    pl = k.n('CombineXYZ', k.m('FLOOR', k.m('DIVIDE', A, seam[0])), 3.0, 0.0); wn = k.t.nodes.new('ShaderNodeTexWhiteNoise'); k.t.links.new(pl, wn.inputs[0]); tone = k.m('ADD', .965, k.m('MULTIPLY', wn.outputs[0], .05))
    def mix(f, a, c): q = k.t.nodes.new('ShaderNodeMix'); q.data_type = 'RGBA'; [k.t.links.new(v, q.inputs[i]) if hasattr(v, 'is_linked') else setattr(q.inputs[i], 'default_value', (*v, 1) if i else v) for i, v in ((0, f), (6, a), (7, c))]; return q.outputs[2]
    col = mix(0.0, base, base)
    for a, c, s in dark: col = mix(k.band(k.m('ADD', A, k.m('MULTIPLY', Y, s)), a, c), col, (.07, .08, .10))
    for a0, a1, s0, s1 in pads:   # flush radiator panels: dark, finely ribbed
        ab = k.m('ABSOLUTE', S); f = k.m('MULTIPLY', k.m('MULTIPLY', k.band(A, a0, a1), k.band(ab, s0, s1)), k.m('GREATER_THAN', NY, .55)); rib = k.m('LESS_THAN', k.m('FRACT', k.m('DIVIDE', A, 9.0)), .22)
        col = mix(f, col, mix(rib, (.075, .085, .105), (.30, .32, .35)))
    for a, c, s in paint: col = mix(k.band(k.m('ADD', A, k.m('MULTIPLY', Y, s)), a, c), col, blue)
    col = mix(k.m('MULTIPLY', sm, .55), col, (.10, .11, .13)); hsv = k.t.nodes.new('ShaderNodeHueSaturation'); k.t.links.new(tone, hsv.inputs['Value']); k.t.links.new(col, hsv.inputs['Color']); k.t.links.new(hsv.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .34; b.inputs['Coat Weight'].default_value = .35; b.inputs['Coat Roughness'].default_value = .12
    if rows:
        fy = k.any([k.band(Y, r - 1.3, r + 1.3) for r in rows]) if not radial else k.any([k.band(A, r - 1.3, r + 1.3) for r in rows]); run = A if not radial else k.m('MULTIPLY', ang, seam[2] if len(seam) > 2 else 300.0)
        c1 = k.m('FLOOR', k.m('DIVIDE', run, cell)); w1 = k.t.nodes.new('ShaderNodeTexWhiteNoise'); k.t.links.new(k.n('CombineXYZ', c1, k.m('FLOOR', k.m('DIVIDE', Y if not radial else A, 6.0)), k.m('SIGN', S)), w1.inputs[0]); fr = k.m('FRACT', k.m('DIVIDE', run, cell))
        ww = k.any([k.m('MULTIPLY', k.band(fr, .2, .8), k.m('GREATER_THAN', w1.outputs[0], 1 - on))]); w2 = k.t.nodes.new('ShaderNodeTexNoise'); k.t.links.new(k.n('CombineXYZ', k.m('MULTIPLY', run, .012), k.m('MULTIPLY', Y, .1), 0.0), w2.inputs[0]); ww = k.m('MULTIPLY', ww, k.m('GREATER_THAN', w2.outputs[0], .47))
        win = k.m('MULTIPLY', k.m('MULTIPLY', fy, ww), k.m('LESS_THAN', k.m('ABSOLUTE', NY), .75) if not radial else 1.0); b.inputs['Emission Color'].default_value = (1, .78, .48, 1); k.t.links.new(k.m('MULTIPLY', win, glow), b.inputs['Emission Strength'])
    return m
def prim(kind, c, r, mat, rot=(0, 0, 0), **kw):
    f = dict(disc=lambda: bpy.ops.mesh.primitive_circle_add(vertices=64, radius=r, fill_type='NGON'), torus=lambda: bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=kw['m'], major_segments=96, minor_segments=20), cone=lambda: bpy.ops.mesh.primitive_cone_add(vertices=72, radius1=r, radius2=kw['r2'], depth=kw['d'], end_fill_type=kw.get('fill', 'NGON')), sphere=lambda: bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=24, ring_count=12))[kind]; f(); o = bpy.context.object; o.location = g(c); o.rotation_euler = rot
    [setattr(p, 'use_smooth', True) for p in o.data.polygons]; o.data.materials.append(mat); return o
def shoot(out, eye, tgt, fov, wh=(1600, 900), spp=24, sun=(.75, .8, .42), energy=4.6, fill=.3, threads=2, ground=(.004, .005, .008), bounces=3):
    sc = bpy.context.scene; l = bpy.data.lights.new('s', 'SUN'); l.energy = energy; l.color = (1, .98, .94); l.angle = .02; q = bpy.data.objects.new('s', l); q.rotation_euler = Vector(g(sun)).to_track_quat('Z', 'Y').to_euler(); sc.collection.objects.link(q)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; N = w.node_tree.nodes; L = w.node_tree.links; t = N.new('ShaderNodeTexEnvironment'); t.image = bpy.data.images.load(ENV); lp = N.new('ShaderNodeLightPath'); mx = N.new('ShaderNodeMixRGB'); L.new(lp.outputs['Is Camera Ray'], mx.inputs[0]); L.new(t.outputs[0], mx.inputs[1]); mx.inputs[2].default_value = (*ground, 1); L.new(mx.outputs[0], N['Background'].inputs[0]); N['Background'].inputs[1].default_value = fill
    c = bpy.data.cameras.new('c'); o = bpy.data.objects.new('c', c); sc.collection.objects.link(o); sc.camera = o; e, h = Vector(g(eye)), Vector(g(tgt)); o.location = e; o.rotation_euler = (h - e).to_track_quat('-Z', 'Y').to_euler(); c.angle = math.radians(fov); c.clip_end = 40000; c.clip_start = .1
    sc.render.engine = 'CYCLES'; sc.cycles.samples = spp; sc.cycles.use_denoising = True; sc.cycles.max_bounces = bounces; sc.render.threads_mode = 'FIXED'; sc.render.threads = threads; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .35; sc.render.resolution_x, sc.render.resolution_y = wh; sc.render.filepath = os.path.abspath(out); bpy.ops.render.render(write_still=True)
