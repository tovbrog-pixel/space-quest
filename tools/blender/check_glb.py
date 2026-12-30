"""python3 check_glb.py <DT_Models.csv> <file.glb>...   size and place of each game-ready file against the pack's own box for that ship"""
import sys, json, struct, csv, re, os
T = {r['Name']: r for r in csv.DictReader(open(sys.argv[1]))}; bad = 0
for f in sys.argv[2:]:
    with open(f, 'rb') as h: h.read(12); l, = struct.unpack('<I', h.read(4)); h.read(4); j = json.loads(h.read(l))
    ps = [p for m in j['meshes'] for p in m['primitives']]; A = [j['accessors'][p['attributes']['POSITION']] for p in ps]; lo, hi = [[g(a[k][i] for a in A) for i in range(3)] for g, k in ((min, 'min'), (max, 'max'))]
    n = os.path.basename(f)[:-4]; r = T[re.sub('_HD$', '', n)]; box = lambda s: [float(x) / 100 for x in re.findall(r'=([-\d.]+)', s)]; a, b = box(r['Min']), box(r['Max']); a, b = [a[0], a[2], a[1]], [b[0], b[2], b[1]]
    d = max(abs(x - y) for x, y in zip(lo + hi, a + b)); size = max(y - x for x, y in zip(a, b)); ok = d < max(0.06 * size, 1); bad += not ok; tri = sum(j['accessors'][p['indices']]['count'] for p in ps) // 3
    print('ok ' if ok else 'BAD', n, 'tris', tri, 'slots', len(ps), 'MB', os.path.getsize(f) // 1000000, 'largest box difference %.1f m of %.0f m' % (d, size), [round(x, 1) for x in lo + hi] if not ok else '')
sys.exit(bad > 0)
