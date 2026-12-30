"""python3 export_concept.py <concept.blend> <SM_name.glb>   one mesh for Unreal, made by ../export_model.py: metres, bow along glb +X, y up"""
import bpy, sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); import export_model
bpy.ops.wm.open_mainfile(filepath=os.path.abspath(sys.argv[1])); root = next(o for o in bpy.data.objects if o.parent is None and o.type == 'EMPTY')
for o in [o for o in root.children if o.type == 'FONT']:   # names are lettering in the .blend and must become mesh
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); me.transform(o.matrix_local); me.uv_layers or me.uv_layers.new(name='UVMap'); me.uv_layers[0].name = 'UVMap'; n = bpy.data.objects.new(o.name + '_mesh', me); bpy.context.scene.collection.objects.link(n); n.parent = root; bpy.data.objects.remove(o)
export_model.write(root, os.path.abspath(sys.argv[2]))
