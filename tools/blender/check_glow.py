"""python3 check_glow.py <scene.blend> [square metres]   lists every flat lit face larger than the limit (default 400; engine nozzles and framed window panes are smaller): from outside it reads as a blank bright rectangle"""
import bpy, sys, warnings; warnings.filterwarnings('ignore'); bpy.ops.wm.open_mainfile(filepath=sys.argv[1]); L = float(sys.argv[2]) if len(sys.argv) > 2 else 400; bad = 0
for o in bpy.data.objects:
    if o.type != 'MESH': continue
    for i, m in enumerate(o.data.materials):
        b = next((n for n in m.node_tree.nodes if n.type in ('BSDF_PRINCIPLED', 'EMISSION')), None) if m and m.node_tree else None
        if not b: continue
        e = b.inputs.get('Emission Strength') or b.inputs.get('Strength'); c = b.inputs.get('Emission Color') or b.inputs.get('Color')
        if not e.is_linked and (e.default_value <= 0.2 or (not c.is_linked and max(c.default_value[:3]) < 0.02)): continue
        for p in o.data.polygons:
            if p.material_index == i and p.area > L: bad += 1; print('  lit face', round(p.area), 'm2', o.name, [round(v, 1) for v in p.center])
print(f'glow: {bad} lit faces over {L:.0f} m2 in', sys.argv[1]); sys.exit(min(bad, 1))
