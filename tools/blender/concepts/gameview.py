"""python3 gameview.py <out.png> <eye> <tgt> <fov> <WxH> <spp> <file.glb> ...   section files as they are, with the fleet's paints; other slots take the color and glow of SM_VR_Materials.glb (LIB)"""
import sys, os, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); sys.path.insert(1, os.path.dirname(sys.path[0]))
import bpy, tempfile, smooth_view as W, gidon_paint as GP, fleetpaint as FP, cicroom as CR
LIB = os.environ.get('LIB', '/work/out2/SM_VR_Materials.glb')
def scene(files, tint={}):
    W.reset(); lib = {m['name']: m for m in GP.read(LIB)[0]['materials']}; tmp = tempfile.mkdtemp(); pics = {**FP.PICTURES(), **CR.card()}; names = list(pics); own = {m['name']: m for m in FP.mats(names.index) + CR.MAT(names.index)}; ims = {}
    for k, v in pics.items(): open(f'{tmp}/{k}.png', 'wb').write(v); ims[k] = bpy.data.images.load(f'{tmp}/{k}.png'); ims[k].colorspace_settings.name = 'sRGB' if k.endswith(('BC', 'Emissive')) else 'Non-Color'
    made = {}
    def mat(n):
        if n in made: return made[n]
        d = own.get(n) or lib.get(n) or dict(name=n, pbrMetallicRoughness=dict(baseColorFactor=[1, 0, 1, 1])); p = d.get('pbrMetallicRoughness', {}); m = bpy.data.materials.new(n); m.use_nodes = True; T = m.node_tree; b = T.nodes['Principled BSDF']; c = p.get('baseColorFactor', [1, 1, 1, 1]); b.inputs['Base Color'].default_value = (*c[:3], 1); b.inputs['Roughness'].default_value = p.get('roughnessFactor', .5) if 'metallicRoughnessTexture' not in p else .42; b.inputs['Metallic'].default_value = p.get('metallicFactor', 0) if 'metallicRoughnessTexture' not in p else .3
        if d.get('alphaMode') == 'BLEND': b.inputs['Alpha'].default_value = c[3]
        e = d.get('emissiveFactor', [0, 0, 0]); s = d.get('extensions', {}).get('KHR_materials_emissive_strength', {}).get('emissiveStrength', 1); b.inputs['Emission Color'].default_value = (*e, 1); b.inputs['Emission Strength'].default_value = s if max(e) else 0
        if n in own:
            def tex(i): t = T.nodes.new('ShaderNodeTexImage'); t.image = ims[names[i]]; return t
            if 'baseColorTexture' in p: t = tex(p['baseColorTexture']['index']); x = T.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs[0].default_value = 1; T.links.new(t.outputs[0], x.inputs[6]); x.inputs[7].default_value = (*c[:3], 1); T.links.new(x.outputs[2], b.inputs['Base Color'])
            if 'metallicRoughnessTexture' in p: t = tex(p['metallicRoughnessTexture']['index']); q = T.nodes.new('ShaderNodeSeparateColor'); T.links.new(t.outputs[0], q.inputs[0]); T.links.new(q.outputs[1], b.inputs['Roughness'])
            if 'normalTexture' in d: t = tex(d['normalTexture']['index']); q = T.nodes.new('ShaderNodeNormalMap'); T.links.new(t.outputs[0], q.inputs[1]); T.links.new(q.outputs[0], b.inputs['Normal'])
            if 'emissiveTexture' in d: t = tex(d['emissiveTexture']['index']); T.links.new(t.outputs[0], b.inputs['Emission Color'])
        made[n] = m; return m
    n = 0
    for f in files:
        j, B = GP.read(f)
        for p in j['meshes'][0]['primitives']:
            A = p['attributes']; P, N, U = (GP.acc(j, B, A[k]).astype('f4') for k in ('POSITION', 'NORMAL', 'TEXCOORD_0')); I = GP.acc(j, B, p['indices']).reshape(-1).astype('i4'); g = lambda V: np.c_[V[:, 0], -V[:, 2], V[:, 1]].astype('f4'); me = bpy.data.meshes.new('m'); me.vertices.add(len(P)); me.vertices.foreach_set('co', g(P).ravel()); me.loops.add(len(I)); me.loops.foreach_set('vertex_index', I); me.polygons.add(len(I) // 3); me.polygons.foreach_set('loop_start', np.arange(0, len(I), 3, dtype='i4')); me.update(calc_edges=True)
            u = me.uv_layers.new(); q = U[I].copy(); q[:, 1] = 1 - q[:, 1]; u.data.foreach_set('uv', q.ravel()); me.polygons.foreach_set('use_smooth', np.ones(len(I) // 3, bool)); me.normals_split_custom_set_from_vertices(g(N)); me.materials.append(mat(j['materials'][p['material']]['name'])); o = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(o); n += len(I) // 3
    print('triangles', n, 'objects', len(bpy.data.objects)); return mat
def crew(table, lamps=None, power=float(os.environ.get("LAMP", 60)), reach=16):   # the people of a crew table, posed at their start; and its lamps
    import csv; KIT = '/work/kit3'; os.environ['CREW'] = KIT + '/full'; keep, sys.argv = sys.argv, ['x', KIT + '/full', KIT + '/light', KIT + '/motion2.npz', '/tmp']; import bodyset as BS, crewfaction as CF; sys.argv = keep; BAY = os.environ.get('BAY', '/work/sc/Bay'); made = {}
    def bmat(b, h):
        if (b, h) not in made:
            m = bpy.data.materials.new(f'{b}{h}'); m.use_nodes = True; bs = m.node_tree.nodes['Principled BSDF']; im = m.node_tree.nodes.new('ShaderNodeTexImage'); im.image = bpy.data.images.load(f'{BAY}/T_Crew_{b}{"_Hair" if h else ""}_BC.png'); m.node_tree.links.new(im.outputs[0], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = .75; h and m.node_tree.links.new(im.outputs[1], bs.inputs['Alpha']); made[b, h] = m
        return made[b, h]
    for r in csv.DictReader(open(table)):
        b, _, held = r['Body'].partition('_'); new = r['Body'] in CF.WHO; rows = BS.clip(r['Walk'] or r['Rest'])[0]; V, T, U, M, w = CF.geom(r['Body'], int(os.environ.get('BODY', 1))) if new else BS.body('DeckE' if b == 'RatingE' else b, held, 1)[:5]; b = r['Body'] if new else b; P = BS.bend(V, w, rows[int(float(r['Start']) * 15) % len(rows)]); a = np.radians(float(r['Yaw'])); x, y = P[:, 0], -P[:, 1]; X, Y, Z = (float(r[k]) / 100 for k in 'XYZ'); G = np.c_[x * np.cos(a) - y * np.sin(a) + X, -(x * np.sin(a) + y * np.cos(a) + Y), P[:, 2] + Z]
        for h in (0, 1):
            s = np.asarray(M) == h; f = np.asarray(T)[s]
            if len(f): q = G[f].reshape(-1, 3); me = bpy.data.meshes.new('p'); me.from_pydata(q.tolist(), [], np.arange(len(q)).reshape(-1, 3).tolist()); me.uv_layers.new().data.foreach_set('uv', (np.asarray(U)[s].reshape(-1, 2) * [1, -1] + [0, 1]).astype('f4').ravel()); me.materials.append(bmat(b, h)); o = bpy.data.objects.new('p', me); bpy.context.scene.collection.objects.link(o); o.modifiers.new('w', 'WELD').merge_threshold = 1e-4; me.polygons.foreach_set('use_smooth', np.ones(len(f), bool))
    for r in csv.DictReader(open(lamps)) if lamps else (): l = bpy.data.lights.new('l', 'POINT'); l.energy = power * 4 * np.pi; l.shadow_soft_size = .4; l.color = (1, .93, .84); o = bpy.data.objects.new('l', l); o.location = (float(r['X']) / 100, -float(r['Y']) / 100, float(r['Z']) / 100); bpy.context.scene.collection.objects.link(o)
if __name__ == '__main__':
    out, eye, tgt, fov, wh, spp = sys.argv[1:7]; v = lambda s: [float(x) for x in s.split(',')]; scene([f for f in sys.argv[7:] if f.endswith('.glb')]); [crew(f, f.replace('People', 'Lamps')) for f in sys.argv[7:] if f.endswith('.csv')]; W.shoot(out, v(eye), v(tgt), float(fov), [int(x) for x in wh.split('x')], int(spp))
