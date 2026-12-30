"""python3 check_tables.py <delivered glb folder> <pack SourceAssets/>   point, light and Ivory rows against the files they name and the pack's own columns"""
import sys, os, csv, re, glob; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import gidon_paint as GP
G, P = sys.argv[1:3]; bad = []; rows = lambda f: list(csv.DictReader(open(f, encoding='utf-8-sig'))); head = lambda f: next(csv.reader(open(f, encoding='utf-8-sig')))
J = {os.path.basename(f)[:-4]: GP.read(f)[0] for f in glob.glob(G + '/*.glb') + glob.glob(G + '/gidon/*.glb')}; box = {}
for n, j in J.items(): a = [j['accessors'][p['attributes']['POSITION']] for m in j['meshes'] for p in m['primitives']]; box[n] = [(min(x['min'][k] for x in a) * 100, max(x['max'][k] for x in a) * 100) for k in (0, 2, 1)]
for f, ref in (('DT_ShipPoints_NewHulls', None), ('DT_Lights_NewHulls', 'DT_Lights'), ('DT_Materials_Gidon_Ivory', 'DT_Materials')):
    R = rows(f'{G}/data/{f}.csv'); names = [r['Name'] for r in R]; n0 = len(bad)
    if len(set(names)) != len(names): bad.append(f + ': repeated row names')
    if ref:
        if head(f'{G}/data/{f}.csv') != head(f'{P}/Data/{ref}.csv'): bad.append(f + ': columns differ from ' + ref)
        bad += [f'{f}: {n} is already in {ref}' for n in names if n in {r["Name"] for r in rows(f'{P}/Data/{ref}.csv')}]
    for r in R:
        if 'Mesh' in r:
            if r['Mesh'] not in J: bad.append(f"{f} {r['Name']}: no file {r['Mesh']}"); continue
            v = [float(x) for x in re.findall(r'=(-?[\d.]+)', r['Location'])]
            if any(not lo - 300 <= x <= hi + 300 for x, (lo, hi) in zip(v, box[r['Mesh']])): bad.append(f"{f} {r['Name']}: outside the hull's box")
        else:
            use = [m for m in r['UsedBy'].split(';') if m]; has = [n for n, j in J.items() if r['Name'] in [m['name'] for m in j['materials']]]
            if sorted(use) != sorted(has): bad.append(f"{f} {r['Name']}: UsedBy {use}, found in {has}")
            for t in r['Textures'].split(';'):
                if not (os.path.exists(f'{G}/gidon/textures/{t}.png') or glob.glob(f'{P}/**/{t}.*', recursive=True)): bad.append(f"{f} {r['Name']}: no picture {t}")
            for n in has:
                m = next(m for m in J[n]['materials'] if m['name'] == r['Name']).get('pbrMetallicRoughness', {})
                for c, k in (('Metallic', 'metallicFactor'), ('Roughness', 'roughnessFactor')):
                    if r[c] and abs(float(r[c]) - m.get(k, 1)) > .01: bad.append(f"{f} {r['Name']}: {c} {r[c]}, file {m.get(k, 1)}")
    print(f, len(R), 'rows', len(bad) - n0, 'bad')
known = {r['Name'] for t in ('DT_Materials_Gidon_Ivory',) for r in rows(f'{G}/data/{t}.csv')} | {r['Name'] for r in rows(f'{P}/Data/DT_Materials.csv')}
for n, j in J.items():
    if 'Gidon' in n: bad += [f"{n}: slot {m['name']} has no row in either table" for m in j['materials'] if m['name'] not in known]
print(*bad, sep='\n'); sys.exit(bool(bad))
