"""python3 fleetlib.py <old SM_VR_Materials.glb> <folder with all sections>   SM_VR_Materials.glb for the streamlined set: the paints the section files name, once each. Old ones are taken over with their pictures; the fleet's and the command centers' are made here."""
import sys, os, glob, copy, numpy as np; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.dirname(HERE)]
import gidon_paint as GP, fleetpaint as FP, cicroom as CR
OLD, OUT = sys.argv[1:3]; need = sorted({m['name'] for f in glob.glob(f'{OUT}/SM_*_VR_*.glb') if 'SM_VR_Materials' not in f for m in GP.read(f)[0]['materials']}); j, b = GP.read(OLD); old = {m['name']: m for m in j['materials']}; pics = {**FP.PICTURES(), **CR.card()}
J = dict(asset=dict(version='2.0', generator='fleetlib'), scene=0, scenes=[dict(nodes=[0])], nodes=[dict(name='SM_VR_Materials', mesh=0)], meshes=[], accessors=[], bufferViews=[], materials=[], textures=[], images=[], samplers=[dict(magFilter=9729, minFilter=9987)], extensionsUsed=['KHR_materials_emissive_strength']); B = bytearray(); img = {}
def picture(name, data=None):
    if name not in img: J['images'].append(dict(name=name, mimeType='image/png', bufferView=GP.view(J, B, data or pics[name]))); J['textures'].append(dict(sampler=0, source=len(J['images']) - 1, name=name)); img[name] = len(J['textures']) - 1
    return img[name]
new = {}
class Lazy(dict): pass
made = {m['name']: m for m in FP.mats(lambda n: n) + CR.MAT(lambda n: n)}   # picture names now, numbers when used
def refs(m): p = m.get('pbrMetallicRoughness', {}); return [r for r in (m.get('normalTexture'), m.get('emissiveTexture'), m.get('occlusionTexture'), p.get('baseColorTexture'), p.get('metallicRoughnessTexture')) if r]
lost = [n for n in need if n not in made and n not in old]; assert not lost, lost
for n in need:
    if n in made: m = copy.deepcopy(made[n]); [r.update(index=picture(r['index'])) for r in refs(m)]
    else:
        m = copy.deepcopy(old[n])
        for r in refs(m): i = j['images'][j['textures'][r['index']]['source']]; v = j['bufferViews'][i['bufferView']]; r['index'] = picture(i['name'], bytes(b[v.get('byteOffset', 0):][:v['byteLength']]))
    [J['extensionsUsed'].append(e) for e in m.get('extensions', {}) if e not in J['extensionsUsed']]; J['materials'].append(m)
P = []
for i in range(len(need)): q = np.array([[i, 0, 0, 0, 0, 1, 0, 1], [i + .9, 0, 0, 0, 0, 1, 1, 1], [i + .9, .9, 0, 0, 0, 1, 1, 0], [i, .9, 0, 0, 0, 1, 0, 0]], 'f4'); P.append(GP.prim(J, B, q[[0, 1, 2, 0, 2, 3]], i))
J['meshes'] = [dict(name='SM_VR_Materials', primitives=P)]; GP.write(f'{OUT}/SM_VR_Materials.glb', J, B); print(len(need), 'paints', len(img), 'pictures', os.path.getsize(f'{OUT}/SM_VR_Materials.glb') / 1e6, 'MB; gone:', len(set(old) - set(need)))
