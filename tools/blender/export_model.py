"""Step 4: python3 export_model.py <out dir> <ship>   writes <out>/<ship>.glb for Unreal: real scale in metres, materials as plain textured paint"""
import bpy, sys, os
OUT, SHIP = os.path.abspath(sys.argv[1]), sys.argv[2]; bpy.ops.wm.open_mainfile(filepath=f'{OUT}/{SHIP}.blend')
for o in list(bpy.data.objects):
    if o.type in ('LIGHT', 'CAMERA'): bpy.data.objects.remove(o)
root = {'shilo': 'Shilo', 'yehoshua': 'Yehoshua'}.get(SHIP, SHIP.capitalize()); r = bpy.data.objects[root]
from mathutils import Matrix
base = r.matrix_world.copy()
for o in bpy.data.objects:   # the ship's own centre becomes the origin; a docked ship keeps its place beside it
    if o.parent is None: o.matrix_world = base.inverted() @ o.matrix_world
for m in bpy.data.materials:   # texture times paint, the form every importer reads
    if not m.use_nodes: continue
    nt = m.node_tree; bs = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None); sc = next((n for n in nt.nodes if n.type == 'VECT_MATH' and n.operation == 'SCALE' and not n.inputs[0].is_linked), None)
    if not sc: continue
    col = tuple(sc.inputs[0].default_value); sh = next(n for n in nt.nodes if n.type == 'TEX_IMAGE' and '_shade' in n.image.filepath); orm = next(n for n in nt.nodes if n.type == 'TEX_IMAGE' and '_orm' in n.image.filepath); mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1
    nt.links.new(sh.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (*col, 1); nt.links.new(mx.outputs[2], bs.inputs['Base Color'])
    for l in list(bs.inputs['Roughness'].links): nt.links.remove(l)
    sep = next(n for n in nt.nodes if n.type == 'SEPARATE_COLOR'); nt.links.new(sep.outputs[1], bs.inputs['Roughness'])
bpy.ops.export_scene.gltf(filepath=f'{OUT}/{SHIP}.glb', export_format='GLB', export_yup=True, export_apply=False, export_image_format='AUTO', export_materials='EXPORT', export_animations=False)
print('wrote', SHIP, os.path.getsize(f'{OUT}/{SHIP}.glb') // 1000000, 'MB')
