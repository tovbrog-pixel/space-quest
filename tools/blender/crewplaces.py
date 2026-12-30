"""python3 crewplaces.py <out.csv> <name>=<scene.blend>...   where every crew member stands on each ship, in Unreal centimetres and degrees, measured from the ship's own origin"""
import bpy, sys, csv, math, re
W = csv.writer(open(sys.argv[1], 'w', newline='')); W.writerow(['Name', 'Ship', 'Who', 'Pose', 'X', 'Y', 'Z', 'Yaw']); from mathutils import Vector
for a in sys.argv[2:]:
    ship, f = a.split('='); bpy.ops.wm.open_mainfile(filepath=f); n = 0; skipped = set()
    for o in sorted(bpy.data.objects, key=lambda o: o.name):
        m = re.match(r'Crew_(Captain|Exec|Officer\w|Rating\w|Deck\w)_(\w+?)(\.\d+)?$', o.name)
        if not m: continue
        r = o.parent
        while r and r.parent: r = r.parent
        if r and ship.lower() not in r.name.lower(): skipped.add(r.name); continue   # a docked ship has rows of her own
        M = (r.matrix_world.inverted() @ o.matrix_world) if r else o.matrix_world; p = M.translation; d = M.to_3x3() @ Vector((1, 0, 0)); n += 1
        W.writerow([f'{ship}_{n:03d}', ship, m[1], m[2], round(p.y * 100, 1), round(p.x * 100, 1), round(p.z * 100, 1), round(math.degrees(math.atan2(d.x, d.y)), 1)])
    print(ship, n, 'skipped', skipped)
