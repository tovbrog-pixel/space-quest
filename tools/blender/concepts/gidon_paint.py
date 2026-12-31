"""python3 gidon_paint.py <pack SourceAssets/Models> <out dir> [render]   the Gidon files of the pack in ivory with two tekhelet chevrons. Paint only.
Works on the .glb arrays: hull triangles that a chevron's edge crosses are cut along it, so every surface stays where it was. The check at the end compares box, area and the untouched parts."""
import json, struct, io, os, sys, numpy as np
from PIL import Image
BANDS = ((5.75, 0.30), (-3.9, 0.32)); SLOPE = 0.9   # chevron centre along the ship (m), half width, sweep: the numbers of gidonmark.py
IVORY = np.array([2.0, 1.75, 1.42]); INK = (22, 44, 92)
lin = lambda c: np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4); srgb = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)
DT = {5126: '<f4', 5125: '<u4', 5123: '<u2', 5121: 'u1'}; NC = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4)
def read(f): b = open(f, 'rb').read(); l, = struct.unpack('<I', b[12:16]); return json.loads(b[20:20 + l]), bytearray(b[28 + l:])
def write(f, j, B):
    while len(B) % 4: B += b'\0'
    j['buffers'] = [{'byteLength': len(B)}]; J = json.dumps(j, separators=(',', ':')).encode(); J += b' ' * (-len(J) % 4); open(f, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(J) + len(B)) + struct.pack('<II', len(J), 0x4E4F534A) + J + struct.pack('<II', len(B), 0x004E4942) + B)
def acc(j, B, i): a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; n = NC[a['type']]; t = np.dtype(DT[a['componentType']]); assert v.get('byteStride', t.itemsize * n) == t.itemsize * n; return np.frombuffer(bytes(B), t, a['count'] * n, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, n)
def view(j, B, data, target=None):
    while len(B) % 4: B += b'\0'
    j['bufferViews'].append(dict(buffer=0, byteOffset=len(B), byteLength=len(data), **({'target': target} if target else {}))); B += data; return len(j['bufferViews']) - 1
def prim(j, B, V, mat):   # V: (n, 8) position, normal, uv
    U, ix = np.unique(np.round(V, 6).astype('<f4'), axis=0, return_inverse=True); A = {}; ix = ix.reshape(-1, 3); ix = ix[(ix[:, 0] != ix[:, 1]) & (ix[:, 1] != ix[:, 2]) & (ix[:, 0] != ix[:, 2])]   # a triangle that names one corner twice crashes Blender
    for k, s, t in (('POSITION', slice(0, 3), 'VEC3'), ('NORMAL', slice(3, 6), 'VEC3'), ('TEXCOORD_0', slice(6, 8), 'VEC2')):
        x = U[:, s]; a = dict(bufferView=view(j, B, x.tobytes(), 34962), componentType=5126, count=len(x), type=t); k == 'POSITION' and a.update(min=x.min(0).tolist(), max=x.max(0).tolist()); j['accessors'].append(a); A[k] = len(j['accessors']) - 1
    j['accessors'].append(dict(bufferView=view(j, B, ix.reshape(-1).astype('<u4').tobytes(), 34963), componentType=5125, count=ix.size, type='SCALAR')); return dict(attributes=A, indices=len(j['accessors']) - 1, material=mat)
def cut(P, d):   # polygon (k, 8) by signed distance d at its corners: part with d<=0, part with d>=0
    lo, hi = [], []
    for i in range(len(P)):
        k = (i + 1) % len(P); a, b = d[i], d[k]; a <= 0 and lo.append(P[i]); a >= 0 and hi.append(P[i])
        if a * b < 0: q = P[i] + (P[k] - P[i]) * (a / (a - b)); lo.append(q); hi.append(q)
    return [np.array(x) if len(x) > 2 else None for x in (lo, hi)]
def fan(P): return [np.stack([P[0], P[i], P[i + 1]]) for i in range(1, len(P) - 1)]
def area(T): return np.linalg.norm(np.cross(T[:, 1, :3] - T[:, 0, :3], T[:, 2, :3] - T[:, 0, :3]), axis=1).sum() / 2
def paint(src, dst):
    j, B = read(src); me = j['meshes'][0]; mats = {m['name']: i for i, m in enumerate(j['materials'])}; pr = next(p for p in me['primitives'] if p['material'] == mats['M_Hull_Gunmetal']); A = pr['attributes']; assert set(A) == {'POSITION', 'NORMAL', 'TEXCOORD_0'}
    V = np.concatenate([acc(j, B, A[k]) for k in ('POSITION', 'NORMAL', 'TEXCOORD_0')], 1).astype(float); T = V[acc(j, B, pr['indices'])[:, 0].astype(int)].reshape(-1, 3, 8); ivory, blue = [], []; f = lambda P: P[:, 0] + SLOPE * np.abs(P[:, 2]); edges = sorted(c + s * w for c, w in BANDS for s in (-1, 1))
    for t in T:
        todo = [q for q in cut(t, t[:, 2]) if q is not None] if t[:, 2].min() < -1e-9 and t[:, 2].max() > 1e-9 else [t]   # the chevron folds on the centre line
        if f(t).max() < edges[0] or f(t).min() > edges[-1]: ivory.append(t); continue
        for e in edges: todo = [q for P in todo for q in cut(P, f(P) - e) if q is not None]
        parts = [(P, any(abs(f(P).mean() - c) < w for c, w in BANDS)) for P in todo]
        if len({b for _, b in parts}) == 1: (blue if parts[0][1] else ivory).append(t); continue
        for P, b in parts: (blue if b else ivory).extend(x for x in fan(P) if np.linalg.norm(np.cross(x[1, :3] - x[0, :3], x[2, :3] - x[0, :3])) > 1e-9)
    I, K = np.array(ivory).reshape(-1, 3, 8), np.array(blue).reshape(-1, 3, 8); a0, a1 = area(T), area(I) + area(K); assert abs(a0 - a1) < 1e-4 * a0, (a0, a1)
    def tex(name, im): b = io.BytesIO(); im.save(b, 'PNG'); j['images'].append(dict(name=name, mimeType='image/png', bufferView=view(j, B, b.getvalue()))); return len(j['images']) - 1
    im = lambda i: Image.open(io.BytesIO(bytes(B[j['bufferViews'][j['images'][i]['bufferView']].get('byteOffset', 0):][:j['bufferViews'][j['images'][i]['bufferView']]['byteLength']])))
    m = j['materials'][mats['M_Hull_Gunmetal']]; t = m['pbrMetallicRoughness']['baseColorTexture']['index']; c = np.asarray(im(j['textures'][t]['source']).convert('RGB')) / 255.0; iv = Image.fromarray((srgb(np.clip(lin(c) * IVORY, 0, 1)) * 255 + 0.5).astype('u1')); i = tex('T_Hull_Ivory_BC', iv); j['textures'].append(dict(j['textures'][t], source=i, **({'name': 'T_Hull_Ivory_BC'} if 'name' in j['textures'][t] else {}))); m['name'] = 'M_Hull_Ivory'; m['pbrMetallicRoughness']['baseColorTexture'] = dict(m['pbrMetallicRoughness']['baseColorTexture'], index=len(j['textures']) - 1)
    extra = {'T_Hull_Ivory_BC': iv}
    for q in j['materials']:   # white lettering vanishes on ivory: same letters in dark blue
        if not q['name'].startswith('M_Decal'): continue
        t = q['pbrMetallicRoughness']['baseColorTexture']['index']; d = im(j['textures'][t]['source']).convert('RGBA'); 
        if d.size[0] < 2 * d.size[1]: continue   # badges keep their colours
        x = np.array(d); x[..., :3] = INK; n = q['name'].replace('M_', 'T_', 1) + '_Dark'; extra[n] = Image.fromarray(x); j['textures'].append(dict(j['textures'][t], source=tex(n, extra[n]))); q['pbrMetallicRoughness']['baseColorTexture']['index'] = len(j['textures']) - 1; q['name'] += '_Dark'
    k = me['primitives'].index(pr); me['primitives'][k] = prim(j, B, I.reshape(-1, 8), mats['M_Hull_Gunmetal'])
    if len(K): me['primitives'].append(prim(j, B, K.reshape(-1, 8), mats['M_Hull_Tekhelet']))   # joins the trim colour below
    te = [p for p in me['primitives'] if p['material'] == mats['M_Hull_Tekhelet']]
    if len(te) > 1:   # one slot per material
        W = [np.concatenate([acc(j, B, p['attributes'][a]) for a in ('POSITION', 'NORMAL', 'TEXCOORD_0')], 1)[acc(j, B, p['indices'])[:, 0].astype(int)] for p in te]; q = prim(j, B, np.concatenate(W), mats['M_Hull_Tekhelet']); i0 = me['primitives'].index(te[0]); me['primitives'] = [p for p in me['primitives'] if p not in te]; me['primitives'].insert(i0, q)
    n = os.path.basename(dst)[:-4]; me['name'] = n; [x.update(name=n) for x in j['nodes'] if 'mesh' in x]; compact(j, B, dst); check(src, dst); return extra
def compact(j, B, dst):   # drop the bytes nothing points at any more
    ut = sorted({v['index'] for m in j['materials'] for v in [m.get('normalTexture'), m.get('emissiveTexture'), m.get('occlusionTexture'), *[m.get('pbrMetallicRoughness', {}).get(k) for k in ('baseColorTexture', 'metallicRoughnessTexture')]] if v})
    for m in j['materials']:
        for v in [m.get('normalTexture'), m.get('emissiveTexture'), m.get('occlusionTexture'), *[m.get('pbrMetallicRoughness', {}).get(k) for k in ('baseColorTexture', 'metallicRoughnessTexture')]]:
            if v and not v.get('_'): v['index'] = ut.index(v['index']); v['_'] = 1
    for m in j['materials']:
        for v in [m.get('normalTexture'), m.get('emissiveTexture'), m.get('occlusionTexture'), *[m.get('pbrMetallicRoughness', {}).get(k) for k in ('baseColorTexture', 'metallicRoughnessTexture')]]: v and v.pop('_', None)
    j['textures'] = [j['textures'][i] for i in ut]; ui = sorted({t['source'] for t in j['textures']}); [t.update(source=ui.index(t['source'])) for t in j['textures']]; j['images'] = [j['images'][i] for i in ui]; P = [p for m in j['meshes'] for p in m['primitives']]; ua = sorted({i for p in P for i in [*p['attributes'].values(), p['indices']]})
    for p in P: p['attributes'] = {k: ua.index(i) for k, i in p['attributes'].items()}; p['indices'] = ua.index(p['indices'])
    j['accessors'] = [j['accessors'][i] for i in ua]; N, views = bytearray(), []
    for o in j['accessors'] + j['images']:
        v = dict(j['bufferViews'][o['bufferView']]); d = B[v.get('byteOffset', 0):][:v['byteLength']]
        while len(N) % 4: N += b'\0'
        v['byteOffset'] = len(N); N += d; views.append(v); o['bufferView'] = len(views) - 1
    j['bufferViews'] = views; write(dst, j, N)
def check(a, b):
    def soup(f):
        j, B = read(f); o = {}
        for p in j['meshes'][0]['primitives']: o[j['materials'][p['material']]['name']] = acc(j, B, p['attributes']['POSITION'])[acc(j, B, p['indices'])[:, 0].astype(int)].reshape(-1, 3, 3).astype(float)
        return o, j
    (A, ja), (C, jc) = soup(a), soup(b); al = lambda S: np.concatenate(list(S.values())); x, y = al(A), al(C); box = np.abs(np.r_[x.min((0, 1)) - y.min((0, 1)), x.max((0, 1)) - y.max((0, 1))]).max(); same = all(np.array_equal(A[k], C[k if k in C else k + '_Dark']) for k in A if k not in ('M_Hull_Gunmetal', 'M_Hull_Tekhelet')); vol = lambda T: np.einsum('ij,ij->i', T[:, 0], np.cross(T[:, 1], T[:, 2])).sum() / 6
    ok = box < 1e-6 and same and abs(area(x) - area(y)) < 1e-4 * area(x) and abs(vol(x) - vol(y)) < 1e-4 * abs(vol(x)) and len({p['material'] for p in jc['meshes'][0]['primitives']}) == len(jc['meshes'][0]['primitives'])
    print('ok ' if ok else 'BAD', os.path.basename(b), 'tris %d -> %d' % (len(x), len(y)), 'box moved %.6f m' % box, 'area %.4f -> %.4f' % (area(x), area(y)), 'other parts identical', same, 'chevron area %.2f m2' % (area(C['M_Hull_Tekhelet']) - area(A['M_Hull_Tekhelet'])), 'slots', len(jc['meshes'][0]['primitives'])); assert ok
if __name__ == '__main__':
    S, D = sys.argv[1:3]; os.makedirs(D + '/textures', exist_ok=True)
    for n in ('SM_Gidon', 'SM_Gidon_Navy', 'SM_Gidon_Strike', 'SM_Gidon_Wingman'):
        for k, im in paint(f'{S}/{n}.glb', f'{D}/{n}_Ivory.glb').items(): im.save(f'{D}/textures/{k}.png')
    # the nose turret is a file of its own and turns, so it takes ivory and no chevron
    BANDS = ((99, 0.1),); [im.save(f'{D}/textures/{k}.png') for k, im in paint(f'{S}/SM_Gidon_NoseTurret.glb', f'{D}/SM_Gidon_NoseTurret_Ivory.glb').items()]
