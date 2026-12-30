"""python3 planet.py <pack SourceAssets dir> <out dir> <shot|all|sheet> [scale] [spp]   Yerushalayim, her rings and the moon in Blender, from the 8K surface maps of the Unreal pack.
1 unit = 1 km, planet at the origin, time 0 of the orbit clock. Writes <out>/yerushalayim.blend and one PNG a shot."""
import bpy, sys, os, math, time
import numpy as np
from mathutils import Vector, Quaternion, Matrix
A = sys.argv; SRC, OUT, WHAT = os.path.abspath(A[1]), os.path.abspath(A[2]), A[3]; SCALE = float(A[4]) if len(A) > 4 else 1; SPP = int(A[5]) if len(A) > 5 else 48
b2 = lambda p: Vector((p[0], -p[2], p[1])); SUN = Vector((0.5515, 0.3810, 0.7420)); PCU = __import__('json').loads(os.environ.get('PCUSTOM', 'null')); SUN = Vector(PCU['sun']) if PCU else SUN; PR, MR, RI, RO = 120.0, 60.0, 215.0, 340.0; MOON = Vector((-478.8, 182.4, -296.4)); tp = Vector((0.1205, -0.45197, -0.88385)).normalized(); AX = (-tp + Vector((0, 0.6, -0.4))).normalized()
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
def img(f, data=False): i = bpy.data.images.load(f'{SRC}/{f}'); i.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; return i
NEW = os.environ.get('PLANET_NEW')   # a folder with the maps of planetmap.py: use the proposed planet
def new(f, data=False): i = bpy.data.images.load(f'{NEW}/T_Planet_New_{f}'); i.colorspace_settings.name = 'Non-Color' if data else 'sRGB'; return i
class N:   # short hand for shader nodes
    def __init__(s, name): s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear(); s.out = s.t.nodes.new('ShaderNodeOutputMaterial')
    def n(s, k, **kw): x = s.t.nodes.new('ShaderNode' + k); [setattr(x, a, b) for a, b in kw.items()]; return x
    def put(s, v, sock): s.t.links.new(v, sock) if hasattr(v, 'node') else setattr(sock, 'default_value', v)
    def op(s, o, a, b=0.0, c=None, clamp=False): x = s.n('Math', operation=o, use_clamp=clamp); s.put(a, x.inputs[0]); s.put(b, x.inputs[1]); c is None or s.put(c, x.inputs[2]); return x.outputs[0]
    def tex(s, f, data=False): x = s.n('TexImage'); x.image = new(f[4:], data) if f.startswith('new:') else img(f, data); x.interpolation = 'Cubic'; return x
    def sep(s, v): x = s.n('SeparateColor'); s.put(v, x.inputs[0]); return x.outputs
    def mix(s, f, a, b, mode='MIX'): x = s.n('Mix', data_type='RGBA', blend_type=mode); s.put(f, x.inputs[0]); s.put(a, x.inputs[6]); s.put(b, x.inputs[7]); return x.outputs[2]
    def rng(s, v, a, b, c, d): x = s.n('MapRange', interpolation_type='SMOOTHSTEP'); s.put(v, x.inputs[0]); [setattr(x.inputs[i + 1], 'default_value', q) for i, q in enumerate((a, b, c, d))]; return x.outputs[0]
    def dot(s, a, b): x = s.n('VectorMath', operation='DOT_PRODUCT'); s.put(a, x.inputs[0]); s.put(b, x.inputs[1]); return x.outputs[1]
def sphere(name, R, mat, nu=720, nv=360):
    u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1)); th = (u - 0.5) * 2 * math.pi; la = (0.5 - v) * math.pi; x, y, z = np.cos(la) * np.cos(th), np.sin(la), np.cos(la) * np.sin(th); P = np.stack([x, -z, y], -1).reshape(-1, 3) * R
    i = (np.arange(nv)[:, None] * (nu + 1) + np.arange(nu)).ravel(); F = np.stack([i, i + 1, i + nu + 2, i + nu + 1], 1); a, b, c = P[F[nu * nv // 2, 0]], P[F[nu * nv // 2, 1]], P[F[nu * nv // 2, 2]]
    if np.cross(b - a, c - a) @ a < 0: F = F[:, ::-1]
    me = bpy.data.meshes.new(name); me.from_pydata(P.tolist(), [], F.tolist()); uv = me.uv_layers.new(name='UVMap'); uv.data.foreach_set('uv', np.stack([u, 1 - v], -1).reshape(-1, 2)[F.ravel()].astype('f4').ravel()); me.polygons.foreach_set('use_smooth', np.ones(len(F), bool)); me.normals_split_custom_set_from_vertices((P / R).tolist()); me.materials.append(mat); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o
q_ = Vector((0, 0, 1)).rotation_difference(b2(AX)); SUNB = tuple(b2(SUN))
def planet_new():   # one height map with a flat sea, so the star's reflection is a clean, soft glint; forest and snow come from the colour map
    s = N('Yerushalayim_Surface_New'); p = s.n('BsdfPrincipled'); col = s.tex('new:BaseColor.png').outputs[0]; k = s.sep(s.tex('new:Masks_Land_Snow_Forest.png', True).outputs[0]); geo = s.n('NewGeometry'); s.put(col, p.inputs['Base Color']); dry = s.op('MAXIMUM', k[0], k[1]); s.put(s.op('MULTIPLY_ADD', dry, 0.62, 0.30), p.inputs['Roughness']); s.put(s.op('MULTIPLY_ADD', dry, -0.38, 0.5), p.inputs['Specular IOR Level'])
    b = s.n('Bump'); b.inputs['Strength'].default_value = 0.5; b.inputs['Distance'].default_value = 1.5; s.put(s.tex('new:Height16.png', True).outputs[0], b.inputs['Height']); s.put(b.outputs[0], p.inputs['Normal'])
    night = s.rng(s.dot(geo.outputs['Normal'], SUNB), 0.02, -0.08, 0, 1); s.put(s.tex('Planet/T_Planet_NightLights.jpg').outputs[0], p.inputs['Emission Color']); s.put(s.op('MULTIPLY', night, 1.5), p.inputs['Emission Strength']); s.put(p.outputs[0], s.out.inputs[0]); return s.m
def planet_mat():
    if NEW: return planet_new()
    s = N('Yerushalayim_Surface'); p = s.n('BsdfPrincipled'); col = s.tex('Planet/T_Planet_BaseColor.jpg').outputs[0]; ice = s.sep(s.tex('Planet/T_Planet_IceSnow_Equinox.png', True).outputs[0]); msk = s.sep(s.tex('Planet/T_Planet_Masks_Land_Mountain_Rough.png', True).outputs[0]); geo = s.n('NewGeometry')
    w = s.op('MAXIMUM', ice[0], ice[1]); col = s.mix(w, col, (0.78, 0.82, 0.86, 1)); s.put(col, p.inputs['Base Color']); land = s.rng(msk[0], 0.45, 0.55, 0, 1); s.put(s.op('MAXIMUM', s.op('MULTIPLY_ADD', land, 0.5, 0.32), s.op('MULTIPLY', w, 0.7)), p.inputs['Roughness']); p.inputs['Specular IOR Level'].default_value = 0.35
    b = s.n('Bump'); b.inputs['Strength'].default_value = 0.55; b.inputs['Distance'].default_value = 1.6; s.put(s.tex('Planet/T_Planet_Height16.png', True).outputs[0], b.inputs['Height']); s.put(b.outputs[0], p.inputs['Normal'])
    night = s.rng(s.dot(geo.outputs['Normal'], SUNB), 0.04, -0.12, 0, 1); s.put(s.tex('Planet/T_Planet_NightLights.jpg').outputs[0], p.inputs['Emission Color']); s.put(s.op('MULTIPLY', night, 1.5), p.inputs['Emission Strength']); s.put(p.outputs[0], s.out.inputs[0]); return s.m
def cloud_mat():
    s = N('Yerushalayim_Clouds'); d = s.n('BsdfDiffuse'); d.inputs[0].default_value = (0.86, 0.88, 0.9, 1); t = s.n('BsdfTransparent'); c = s.tex('new:Clouds.png' if NEW else 'Planet/T_Planet_Clouds_Minute0000.png', True).outputs[0]; b = s.n('Bump'); b.inputs['Strength'].default_value = 0.6; b.inputs['Distance'].default_value = 1.2; s.put(c, b.inputs['Height']); s.put(b.outputs[0], d.inputs['Normal'])
    m = s.n('MixShader'); s.put(s.op('MULTIPLY', c, 1.15, clamp=True), m.inputs[0]); s.put(t.outputs[0], m.inputs[1]); s.put(d.outputs[0], m.inputs[2]); s.put(m.outputs[0], s.out.inputs[0]); return s.m
RS = PR + 5.0; HH = 1.1
def air_mat():   # haze by the length of the sight line through the air, thinning with height; blue by day, a warm line at dusk
    s = N('Yerushalayim_Air'); g = s.n('NewGeometry'); mu = s.dot(g.outputs['Normal'], g.outputs['Incoming']); bb = s.op('MULTIPLY', s.op('SQRT', s.op('MAXIMUM', s.op('SUBTRACT', 1.0, s.op('MULTIPLY', mu, mu)), 0.0)), RS)
    over = s.op('SUBTRACT', bb, PR); limb = s.op('EXPONENT', s.op('DIVIDE', s.op('MULTIPLY', s.op('MAXIMUM', over, 0.0), -1.0), HH)); disc = s.op('EXPONENT', s.op('DIVIDE', s.op('MINIMUM', over, 0.0), 9.0)); path = s.op('MULTIPLY', limb, s.op('MULTIPLY_ADD', disc, 0.92, 0.08))
    lit = s.dot(g.outputs['Normal'], SUNB); day = s.rng(lit, -0.16, 0.25, 0, 1); dusk = s.op('MULTIPLY', s.rng(lit, -0.2, 0.0, 0, 1), s.rng(lit, 0.22, 0.03, 0, 1)); col = s.mix(dusk, (0.16, 0.38, 1.0, 1), (0.75, 0.42, 0.36, 1)); e = s.n('Emission'); s.put(col, e.inputs[0]); s.put(s.op('MULTIPLY', s.op('MULTIPLY', path, day), 0.95), e.inputs[1])
    if NEW:   # dusk as a thin line: a narrow band of amber, then deep blue
        day = s.rng(lit, -0.10, 0.22, 0, 1); dusk = s.op('MULTIPLY', s.rng(lit, -0.07, -0.025, 0, 1), s.rng(lit, 0.03, -0.01, 0, 1)); col = s.mix(s.op('MULTIPLY', dusk, 0.75), (0.13, 0.34, 1.0, 1), (1.0, 0.40, 0.16, 1)); s.put(col, e.inputs[0]); s.put(s.op('MULTIPLY', path, s.op('MULTIPLY_ADD', dusk, 0.05, s.op('MULTIPLY', day, 0.85))), e.inputs[1])
    t = s.n('BsdfTransparent'); k = s.op('SUBTRACT', 1.0, s.op('MULTIPLY', path, 0.45)); cc = s.n('CombineColor'); [s.put(k, cc.inputs[i]) for i in range(3)]; s.put(cc.outputs[0], t.inputs[0]); a = s.n('AddShader'); s.put(e.outputs[0], a.inputs[0]); s.put(t.outputs[0], a.inputs[1])
    lp = s.n('LightPath'); clear = s.n('BsdfTransparent'); m = s.n('MixShader'); s.put(s.op('MULTIPLY', lp.outputs['Is Camera Ray'], s.op('SUBTRACT', 1.0, g.outputs['Backfacing'])), m.inputs[0]); s.put(clear.outputs[0], m.inputs[1]); s.put(a.outputs[0], m.inputs[2]); s.put(m.outputs[0], s.out.inputs[0]); return s.m
def ring_mat():
    s = N('Yerushalayim_Rings'); t = s.tex('Planet/T_Rings_ColorAlpha.png'); t.image.alpha_mode = 'CHANNEL_PACKED'; t.extension = 'EXTEND'; d = s.n('BsdfDiffuse'); r = s.n('BsdfTranslucent'); s.put(t.outputs[0], d.inputs[0]); s.put(t.outputs[0], r.inputs[0]); a = s.n('MixShader'); a.inputs[0].default_value = 0.45; s.put(d.outputs[0], a.inputs[1]); s.put(r.outputs[0], a.inputs[2]); c = s.n('BsdfTransparent'); m = s.n('MixShader')
    s.put(s.op('MULTIPLY', t.outputs[1], 2.5, clamp=True), m.inputs[0]); s.put(c.outputs[0], m.inputs[1]); s.put(a.outputs[0], m.inputs[2]); s.put(m.outputs[0], s.out.inputs[0]); return s.m
def moon_tex(s, g, d): x = s.n('TexImage'); x.image = bpy.data.images.load(f"{os.environ['MOON_NEW']}/T_Moon_New_{g}.png"); x.image.colorspace_settings.name = 'Non-Color' if d else 'sRGB'; x.interpolation = 'Cubic'; return x
def moon_mat():
    MN = os.environ.get('MOON_NEW'); s = N('Moon_Surface'); p = s.n('BsdfPrincipled'); p.inputs['Roughness'].default_value = 0.95; p.inputs['Specular IOR Level'].default_value = 0.1; c = s.n('HueSaturation'); c.inputs['Value'].default_value = 0.62; c.inputs['Value'].default_value = 1.0 if MN else 0.62; tx = lambda f, g, d=False: s.tex(f, d) if not MN else moon_tex(s, g, d); s.put(tx('Moon/T_Moon_BaseColor.jpg', 'BaseColor').outputs[0], c.inputs['Color']); s.put(c.outputs[0], p.inputs['Base Color'])
    n = s.n('NormalMap'); n.inputs['Strength'].default_value = 1.0 if MN else 0.55; s.put(tx('Moon/T_Moon_Normal.jpg', 'Normal', True).outputs[0], n.inputs['Color']); n.name = 'Relief'; s.put(n.outputs[0], p.inputs['Normal']); s.put(p.outputs[0], s.out.inputs[0]); return s.m
P = [sphere('Yerushalayim', PR, planet_mat()), sphere('Clouds', PR + 0.7, cloud_mat()), sphere('Air', RS, air_mat(), 360, 180)]; P[2].visible_shadow = False
rad, ang = np.meshgrid(np.linspace(RI, RO, 3), np.linspace(0, 2 * math.pi, 721)); V = np.stack([rad * np.cos(ang), rad * np.sin(ang), rad * 0], -1).reshape(-1, 3); i = (np.arange(720)[:, None] * 3 + np.arange(2)).ravel(); F = np.stack([i, i + 1, i + 4, i + 3], 1); me = bpy.data.meshes.new('Rings'); me.from_pydata(V.tolist(), [], F.tolist()); me.uv_layers.new(name='UVMap').data.foreach_set('uv', np.stack([(rad - RI) / (RO - RI), rad * 0 + 0.5], -1).reshape(-1, 2)[F.ravel()].astype('f4').ravel()); me.materials.append(ring_mat()); ring = bpy.data.objects.new('Rings', me); sc.collection.objects.link(ring)
for o in P + [ring]: o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = q_
moon = sphere('Moon', MR, moon_mat()); moon.location = b2(MOON)
sun = bpy.data.lights.new('Star', 'SUN'); sun.energy = 4.6; sun.color = (1, 0.96, 0.905); sun.angle = math.radians(0.6); so = bpy.data.objects.new('Star', sun); sc.collection.objects.link(so); so.rotation_mode = 'QUATERNION'; so.rotation_quaternion = b2(SUN).to_track_quat('Z', 'Y')
w = bpy.data.worlds.new('Sky'); sc.world = w; w.use_nodes = True; nt = w.node_tree; bg = next(n for n in nt.nodes if n.type == 'BACKGROUND'); et = nt.nodes.new('ShaderNodeTexEnvironment'); et.image = img('Sky/T_Sky_LongLat.jpg'); mp = nt.nodes.new('ShaderNodeMapping'); tc = nt.nodes.new('ShaderNodeTexCoord'); mp.inputs['Scale'].default_value = (1, 1, 1); nt.links.new(tc.outputs['Generated'], mp.inputs[0]); nt.links.new(mp.outputs[0], et.inputs[0])
lp = nt.nodes.new('ShaderNodeLightPath'); mu = nt.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.operation = 'MULTIPLY_ADD'; mu.inputs[1].default_value = 0.68; mu.inputs[2].default_value = 0.12; nt.links.new(lp.outputs['Is Camera Ray'], mu.inputs[0]); nt.links.new(mu.outputs[0], bg.inputs[1]); nt.links.new(et.outputs[0], bg.inputs[0])
sc.render.engine = 'CYCLES'; c = sc.cycles; c.samples = SPP; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.03; c.use_denoising = True; c.max_bounces = 3; c.transparent_max_bounces = 12; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = 0.35; sc.render.image_settings.file_format = 'PNG'
cd = bpy.data.cameras.new('Camera'); cd.clip_end = 1e5; cd.clip_start = 1; co = bpy.data.objects.new('Camera', cd); sc.collection.objects.link(co); sc.camera = co; co.rotation_mode = 'QUATERNION'
side = SUN.cross(AX).normalized()
LA = (SUN * 0.62 + side * 0.72 + AX * 0.22).normalized(); Mn = MOON.normalized(); PM = Mn * -250 + AX * 130 + Mn.cross(AX).normalized() * 275
SH = {'yerushalayim_hero': (SUN * 330 + side * 430 + AX * 130, side * -40 + AX * -10, 36), 'yerushalayim_night': (SUN * -300 + side * 230 + AX * 60, side * 20 + SUN * 0, 40), 'yerushalayim_limb': (LA * 178, LA * 55 + AX * 106 + SUN * -20, 44),
      'moon_hero': (MOON + SUN * 95 + side * 150 + AX * 35, MOON + side * -6, 40), 'planet_and_moon': (PM, PM + ((-PM).normalized() + (MOON - PM).normalized() * 0.8) * 100, 40)}
def aim(p, t, up=AX): d = b2(t - p); z = -d.normalized(); x = b2(up).cross(z).normalized(); y = z.cross(x); co.location = b2(p); co.rotation_quaternion = Matrix((x, y, z)).transposed().to_quaternion()
def shoot(name, W, H, path): sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = W, H, 100; sc.render.filepath = path; t0 = time.time(); bpy.ops.render.render(write_still=True); print('rendered', name, f'{time.time() - t0:.0f} s', flush=True)
if WHAT == 'sheet':   # flat views for the labelled sheet
    sc.render.film_transparent = True; cd.type = 'ORTHO'; moon.hide_render = True
    n = SUN * 0.8 + side * 0.6; n = (n - AX * n.dot(AX)).normalized() * 0.906 + AX * 0.423; cd.ortho_scale = 720; aim(n * 1500, Vector((0, 0, 0))); shoot('sheet planet', 3400, 1500, f'{OUT}/sheet_sys_planet.png')
    moon.hide_render = False; ring.hide_render = True; [setattr(o, 'hide_render', True) for o in P]; m = (SUN * 0.75 + side * 0.66).normalized(); cd.ortho_scale = 126; aim(MOON + m * 400, MOON); shoot('sheet moon', 1000, 1000, f'{OUT}/sheet_sys_moon.png')
elif PCU: moon.hide_render = True; cd.clip_start = 0.01; cd.sensor_fit = 'VERTICAL'; cd.angle = math.radians(PCU['fov']); aim(Vector(PCU['p']), Vector(PCU['t']), Vector(PCU['up'])); shoot('custom', round(3840 * SCALE), round(2160 * SCALE), PCU['out'])
else:
    for k, (p, t, fov) in SH.items():
        if WHAT != 'all' and k not in WHAT.split(','): continue
        cd.sensor_fit = 'VERTICAL'; cd.angle = math.radians(fov); aim(p, t); shoot(k, round(3840 * SCALE), round(2160 * SCALE), f'{OUT}/{k}{"" if SCALE == 1 else "_test"}.png')
    if WHAT in ('all', 'blend') and SCALE == 1: bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/yerushalayim.blend', compress=True)
