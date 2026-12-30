"""python3 kit.py <out dir> [crew|machines|mitzpe ...]   .glb files for Unreal of what the scenes added: posed crew, hangar machinery and the proposed new Mitzpe.
Metres, y up, front along +X as in the pack. Noise-painted materials become one plain colour each. Every file is checked: people and wheeled machines must stand on zero."""
import bpy, sys, os, math
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); OUT = os.path.abspath(sys.argv[1]); os.makedirs(OUT, exist_ok=True); WHAT = sys.argv[2:] or ['crew', 'machines', 'mitzpe']; bad = 0
import crew, gse, newbase
def fresh(): bpy.ops.wm.read_factory_settings(use_empty=True); gse.MC.clear(); crew._C.pop('made', None); gse.sc = bpy.context.scene; return bpy.context.scene
def plain():
    for m in bpy.data.materials:
        k = m.name.split('.')[0]; C = gse.COL.get(k[2:]) if k.startswith('H_') else (newbase.COL.get(k[3:]) if k.startswith('MZ_') else None)
        if m.name.startswith('MZ_glass'):
            m.node_tree.nodes.clear(); b = m.node_tree.nodes.new('ShaderNodeBsdfPrincipled'); o = m.node_tree.nodes.new('ShaderNodeOutputMaterial'); m.node_tree.links.new(b.outputs[0], o.inputs[0]); b.inputs['Base Color'].default_value = (0.75, 0.9, 0.95, 1); b.inputs['Roughness'].default_value = 0.05; b.inputs['Alpha'].default_value = 0.18
        if C is None: continue
        b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
        for l in list(m.node_tree.links):
            if l.to_node == b: m.node_tree.links.remove(l)
        c = C[0] if hasattr(C[0], '__len__') else C[:3]; b.inputs['Base Color'].default_value = (*c, 1)
        b.inputs['Roughness'].default_value = C[1] if hasattr(C[0], '__len__') else 0.7
def save(sc, name, zero=True):
    global bad
    plain(); bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); lo = 1e9; tri = 0
    for o in sc.objects:
        if o.type in ('MESH', 'FONT'):
            e = o.evaluated_get(dg); me = e.to_mesh(); me.calc_loop_triangles(); tri += len(me.loop_triangles); a = np.zeros(len(me.vertices) * 3); me.vertices.foreach_get('co', a); M = np.array(o.matrix_world); lo = min(lo, (a.reshape(-1, 3) @ M[2, :3] + M[2, 3]).min()) if len(a) else lo; e.to_mesh_clear()
    off = zero and abs(lo) > 0.03; bad += off; f = f'{OUT}/SM_{name}.glb'
    bpy.ops.export_scene.gltf(filepath=f, export_format='GLB', export_yup=True, export_apply=True, export_lights=False, export_cameras=False, export_image_format='AUTO'); print('BAD' if off else 'ok ', name, 'tris', tri, 'lowest %.3f' % lo, 'MB %.1f' % (os.path.getsize(f) / 1e6), flush=True)
if 'crew' in WHAT:
    for who, act in () if os.environ.get('SUITS') else (('Captain', 'stand'), ('Exec', 'hips'), ('OfficerA', 'talk'), ('OfficerB', 'listen'), ('OfficerC', 'tablet'), ('RatingA', 'sit'), ('RatingB', 'walk'), ('RatingC', 'desk'), ('RatingD', 'point'), ('RatingE', 'ear'), ('DeckA', 'lean'), ('DeckB', 'walk2')):
        sc = fresh(); crew.put(bpy, sc.collection, who, act, (0, 0, 0), 0, 0); save(sc, f'Crew_{who}_{act.title()}')
    for col, act in (('white', 'walk'), ('white', 'point'), ('orange', 'desk'), ('orange', 'tablet')): sc = fresh(); crew.put_suit(bpy, sc.collection, act, (0, 0, 0), 0, 0, col); save(sc, f'Suit_{col.title()}_{act.title()}')
if 'machines' in WHAT:
    A = -math.pi / 2   # the library builds ahead along +y; the pack wants +X
    for n, f in dict(Tow_Tractor=lambda: gse.tug(0, 0, A), Missile_Loader=lambda: gse.loader(0, 0, A), Fuel_Cart=lambda: gse.bowser(0, 0, A), Power_Cart=lambda: gse.power(0, 0, A), Engine_On_Stand=lambda: gse.engine(0, 0, A), Tool_Chest=lambda: gse.chest(0, 0, A), Crate=lambda: gse.crate(0, 0, A), Access_Stand=lambda: gse.stand(0, 0, A), Service_Arm=lambda: gse.arm(0, 0, 0, (3.2, 0, 2.2)), Work_Light=lambda: gse.tower(0, 0, (5, 0, 1)), Cone=lambda: gse.cone(0, 0)).items(): sc = fresh(); f(); save(sc, 'GSE_' + n)
if 'mitzpe' in WHAT:
    sc = fresh(); r = newbase.build(bpy, sc)
    for o in list(sc.objects):
        if o.name.startswith(('Crew_', 'MZ_Lamp')): bpy.data.objects.remove(o)
    r.rotation_euler = (0, 0, -math.pi / 2); save(sc, 'Mitzpe_New_HD', zero=False)
sys.exit(min(bad, 1))
