"""python3 vrlib.py <hd dir> <out dir of vrparts.py>   SM_VR_Materials.glb: every paint the section files name, once, with its pictures
The mesh is a strip of 1 m squares, one per slot. Unreal imports it first, and every section then borrows its paints by slot name."""
import sys, os, copy, glob, json, io, struct, numpy as np; from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, 'concepts')]; import gidon_paint as GP, vrparts as VP
HD, OUT = sys.argv[1:3]; need = {}
for f in sorted(glob.glob(f'{OUT}/SM_*_VR_*.glb')):
    for m in GP.read(f)[0]['materials']: need.setdefault(m['name'].replace('_stripes', '_decal'), f)
J = dict(asset=dict(version='2.0', generator='vrlib'), scene=0, scenes=[dict(nodes=[0])], nodes=[dict(name='SM_VR_Materials', mesh=0)], meshes=[], accessors=[], bufferViews=[], materials=[], textures=[], images=[], samplers=[dict(magFilter=9729, minFilter=9987)], extensionsUsed=['KHR_materials_emissive_strength']); B = bytearray(); img = {}; low = {}; stripes = {}
def picture(name, data):
    if name not in img: J['images'].append(dict(name=name, mimeType='image/png', bufferView=GP.view(J, B, data))); J['textures'].append(dict(sampler=0, source=len(J['images']) - 1, name=name)); img[name] = len(J['textures']) - 1
    return img[name]
def refs(m): p = m.get('pbrMetallicRoughness', {}); return [r for r in (m.get('normalTexture'), m.get('emissiveTexture'), m.get('occlusionTexture'), p.get('baseColorTexture'), p.get('metallicRoughnessTexture')) if r]
def add(m): assert m['name'].lower() not in low, m['name']; low[m['name'].lower()] = 1; J['materials'].append(m)
for ship in [k for k in VP.SHIPS if os.path.exists(f'{OUT}/tmp/{k}_far.json')]:
    j, b = GP.read(f'{HD}/SM_{ship}_HD.glb')
    for m in j['materials']:
        m['name'] = VP.clean(m['name'])
        if m['name'] not in need or stripes.get(m['name'], m['name']).lower() in low: continue
        solid = False
        for r in refs(m):
            i = j['images'][j['textures'][r['index']]['source']]; v = j['bufferViews'][i['bufferView']]; data = bytes(b[v.get('byteOffset', 0):][:v['byteLength']]); name = i['name']
            if m.get('alphaMode') == 'BLEND' and 'decal' in m['name']:   # stripes painted over the whole strip: see-through paint turns grey in Unreal when the lamps move (30 Dec 2026)
                im = Image.open(io.BytesIO(data)).convert('RGBA')
                if np.asarray(im)[..., 3].mean() > 180: q = io.BytesIO(); im.convert('RGB').save(q, 'PNG'); data = q.getvalue(); name += '_solid'; solid = True
            r['index'] = picture(name, data)
        if solid: m['alphaMode'] = 'OPAQUE'; stripes[m['name']] = m['name'] = m['name'].replace('_decal', '_stripes')   # a new name, so Unreal makes a new paint and cannot keep the see-through one
        for e in m.get('extensions', {}): e in J['extensionsUsed'] or J['extensionsUsed'].append(e)
        if m['name'] == 'glass': m['pbrMetallicRoughness']['baseColorFactor'][3] = 0.16   # a pane has two faces, and people stand behind it
        add(m)
    t = {k: picture(f'T_{ship}_Far_{k}', open(f'{OUT}/textures/T_{ship}_Far_{k}.png', 'rb').read()) for k in ('BC', 'Emissive', 'ORM')}; add(dict(name=f'M_{ship}_Far', pbrMetallicRoughness=dict(baseColorTexture=dict(index=t['BC']), metallicRoughnessTexture=dict(index=t['ORM'])), emissiveTexture=dict(index=t['Emissive']), emissiveFactor=[1, 1, 1], extensions=dict(KHR_materials_emissive_strength=dict(emissiveStrength=json.load(open(f'{OUT}/tmp/{ship}_far.json'))['strength']))))
import shilo_command as SC
[add(copy.deepcopy(m)) for k, m in SC.PAINT.items() if k in need]
lost = [n for n in need if stripes.get(n, n).lower() not in low]; assert not lost, lost; P = []
for i, m in enumerate(J['materials']): q = np.array([[i, 0, 0, 0, 0, 1, 0, 1], [i + .9, 0, 0, 0, 0, 1, 1, 1], [i + .9, .9, 0, 0, 0, 1, 1, 0], [i, .9, 0, 0, 0, 1, 0, 0]], 'f4'); P.append(GP.prim(J, B, q[[0, 1, 2, 0, 2, 3]], i))
J['meshes'] = [dict(name='SM_VR_Materials', primitives=P)]; GP.write(f'{OUT}/SM_VR_Materials.glb', J, B); print(len(need), 'slots used', len(P), 'in the library', len(img), 'pictures', os.path.getsize(f'{OUT}/SM_VR_Materials.glb') // 1000000, 'MB')
for f in sorted(glob.glob(f'{OUT}/SM_*_VR_*.glb')):   # the sections call the solid stripes by the same new name
    d = open(f, 'rb').read(); n = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + n]); old = [m['name'] for m in j['materials']]
    for m in j['materials']: m['name'] = stripes.get(m['name'], m['name'])
    if old != [m['name'] for m in j['materials']]: t = json.dumps(j, separators=(',', ':')).encode(); t += b' ' * (-len(t) % 4); rest = d[20 + n:]; open(f, 'wb').write(struct.pack('<4sIIII', b'glTF', 2, 20 + len(t) + len(rest), len(t), 0x4E4F534A) + t + rest)
print('solid stripes', sorted(stripes.values()))
