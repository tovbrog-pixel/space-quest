"""Game-ready file for Unreal. Run through build.py:  PART=body python3 build.py <export> <out> <ship> <file.glb>   (PART=drum for Shilo's drum)
One mesh, metres, origin and axes as in the pack's SM_ files: glb +X is the bow (game -Z), +Y up, +Z starboard (game +X). No lights."""
import bpy, os, math
import numpy as np
from mathutils import Matrix
def flatten_materials():   # texture times paint, the form every importer reads; Blender's dirt and stains stay in the .blend
    for m in bpy.data.materials:
        if not m.use_nodes: continue
        nt = m.node_tree; bs = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None); sc = next((n for n in nt.nodes if n.type == 'VECT_MATH' and n.operation == 'SCALE' and not n.inputs[0].is_linked), None)
        if not sc: continue
        col = tuple(sc.inputs[0].default_value); sh = next(n for n in nt.nodes if n.type == 'TEX_IMAGE' and '_shade' in n.image.filepath); mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1
        nt.links.new(sh.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (*col, 1); nt.links.new(mx.outputs[2], bs.inputs['Base Color'])
        for l in list(bs.inputs['Roughness'].links): nt.links.remove(l)
        sep = next(n for n in nt.nodes if n.type == 'SEPARATE_COLOR'); nt.links.new(sep.outputs[1], bs.inputs['Roughness'])
def merge_lamps(o):   # lamps of nearly the same colour and strength share one material slot
    me = o.data; first = {}; lut = np.arange(len(me.materials)); keep = []
    for i, m in enumerate(me.materials):
        k = m.name
        if k.startswith('emi_'):
            c = np.maximum([float(x) for x in k[4:].split('_')], 1e-3); v = c.max(); k = ('emi', round(math.log2(v)), *np.round(c / v * 3).astype(int).tolist())
        if k not in first: first[k] = len(keep); keep.append(m)
        lut[i] = first[k]
    ix = np.zeros(len(me.polygons), 'i4'); me.polygons.foreach_get('material_index', ix); ix = lut[ix].astype('i4'); me.materials.clear()
    for m in keep: me.materials.append(m)
    me.polygons.foreach_set('material_index', ix); me.update()
def clean_names(o):   # Unreal turns every sign but letters, digits and _ into _, so a slot name must hold nothing else: emi_2.2_6.5_12 becomes emi_2p2_6p5_12
    import re; seen = set()
    for m in o.data.materials:
        n = re.sub(r'[^A-Za-z0-9_]', '_', re.sub(r'(?<=\d)\.(?=\d)', 'p', m.name)); assert n.lower() not in seen, ('two slots named', n); seen.add(n.lower()); m.name = n; assert m.name == n, (n, m.name)
def write(root, path):
    obs = [o for o in root.children if o.type == 'MESH' and not o.name.startswith('Crew_')]; name = os.path.splitext(os.path.basename(path))[0]
    for o in list(bpy.data.objects):
        if o.type in ('LIGHT', 'CAMERA'): bpy.data.objects.remove(o)
    for o in obs: o.parent = None; o.matrix_world = Matrix(); o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.join(); o = bpy.context.view_layer.objects.active; o.name = o.data.name = name
    o.data.transform(Matrix.Rotation(-math.pi / 2, 4, 'Z')); merge_lamps(o); flatten_materials(); clean_names(o); bpy.data.objects.remove(root)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, use_selection=True, export_image_format='AUTO', export_materials='EXPORT', export_animations=False)
    print('wrote', name, os.path.getsize(path) // 1000000, 'MB', 'slots', len(o.data.materials), flush=True)
