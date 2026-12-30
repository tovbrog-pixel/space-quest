"""A plain .glb writer: points, normals, one UV channel and named slots, with no pictures inside. In: metres, front along +X, z up. Out: front along +X, y up, as the Unreal pack uses."""
import json, struct
import numpy as np


def smooth(V, F, hard=None):
    """Corner normals. With 'hard' in degrees, edges sharper than that stay sharp."""
    q = np.unique(np.round(V * 1e4).astype('i8'), axis=0, return_inverse=True)[1].ravel()[F]; t = V[F]; n = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); u = n / np.maximum(np.linalg.norm(n, axis=1), 1e-12)[:, None]
    N = np.zeros((q.max() + 1, 3)); [np.add.at(N, q[:, k], n) for k in range(3)]; C = N[q]
    if hard:
        c = np.cos(np.radians(hard)); at = [[] for _ in range(q.max() + 1)]; [at[q[i, k]].append(i) for i in range(len(F)) for k in range(3)]
        for i in range(len(F)):
            for k in range(3): j = np.array(at[q[i, k]]); C[i, k] = n[j[u[j] @ u[i] > c]].sum(0) if len(j) > 1 else n[i]
    return C / np.maximum(np.linalg.norm(C, axis=2), 1e-12)[:, :, None]


def write(path, V, F, U, M, names, hard=None):
    """V points, F faces, U face-corner UVs with v down as in glTF, M slot of each face."""
    N = smooth(V, F, hard); bad = np.linalg.norm(N, axis=2) < 0.5; N[bad] = (0, 0, 1); ax = lambda a: np.column_stack([a[:, 0], a[:, 2], -a[:, 1]]); blob, views, acc, prims = b'', [], [], []
    def put(a, target, typ, comp, box=False):
        nonlocal blob
        blob += b'\0' * (-len(blob) % 4); views.append(dict(buffer=0, byteOffset=len(blob), byteLength=a.nbytes, target=target)); blob += a.tobytes(); d = dict(bufferView=len(views) - 1, componentType=comp, count=a.size if typ == 'SCALAR' else len(a), type=typ)
        if box: d.update(min=a.min(0).tolist(), max=a.max(0).tolist())
        acc.append(d); return len(acc) - 1
    slots = [i for i in range(len(names)) if (M == i).any()]
    for s in slots:
        k = M == s; c = np.column_stack([V[F[k]].reshape(-1, 3), N[k].reshape(-1, 3), U[k].reshape(-1, 2)]).astype('f4'); u, i = np.unique(c, axis=0, return_inverse=True)
        prims.append(dict(attributes=dict(POSITION=put(ax(u[:, :3]).astype('f4'), 34962, 'VEC3', 5126, True), NORMAL=put(ax(u[:, 3:6]).astype('f4'), 34962, 'VEC3', 5126), TEXCOORD_0=put(u[:, 6:].astype('f4'), 34962, 'VEC2', 5126)), indices=put(i.ravel().astype('u4'), 34963, 'SCALAR', 5125), material=slots.index(s)))
    blob += b'\0' * (-len(blob) % 4); name = path.rsplit('/', 1)[-1][:-4]
    j = json.dumps(dict(asset=dict(version='2.0', generator='shofar glb.py'), scene=0, scenes=[dict(nodes=[0])], nodes=[dict(mesh=0, name=name)], meshes=[dict(name=name, primitives=prims)], materials=[dict(name=names[s], pbrMetallicRoughness=dict(metallicFactor=0.0, roughnessFactor=0.7)) for s in slots], buffers=[dict(byteLength=len(blob))], bufferViews=views, accessors=acc)).encode(); j += b' ' * (-len(j) % 4)
    open(path, 'wb').write(struct.pack('<4sIIII', b'glTF', 2, 12 + 8 + len(j) + 8 + len(blob), len(j), 0x4E4F534A) + j + struct.pack('<II', len(blob), 0x004E4942) + blob); return len(F)


def skin(path, V, F, U, M, names, bones, w):
    """The same with bones: bones is {name: (parent or None, place at rest)} with parents first, w the weights in that order. At most four bones a point."""
    N = smooth(V, F); N[np.linalg.norm(N, axis=2) < 0.5] = (0, 0, 1); ax = lambda a: np.column_stack([a[:, 0], a[:, 2], -a[:, 1]]); blob, views, acc, prims = b'', [], [], []; order = np.argsort(-w, 1)[:, :4]; top = np.take_along_axis(w, order, 1); top = top / np.maximum(top.sum(1), 1e-9)[:, None]; order = np.where(top > 0, order, 0)
    def put(a, target, typ, comp, box=False):
        nonlocal blob
        blob += b'\0' * (-len(blob) % 4); v = dict(buffer=0, byteOffset=len(blob), byteLength=a.nbytes); v.update(dict(target=target) if target else {}); views.append(v); blob += a.tobytes(); d = dict(bufferView=len(views) - 1, componentType=comp, count=a.size if typ == 'SCALAR' else len(a), type=typ); d.update(dict(min=a.min(0).tolist(), max=a.max(0).tolist()) if box else {}); acc.append(d); return len(acc) - 1
    slots = [i for i in range(len(names)) if (M == i).any()]
    for s in slots:
        k = M == s; c = np.column_stack([N[k].reshape(-1, 3).round(4), U[k].reshape(-1, 2).round(6), F[k].ravel()]); u, i = np.unique(c, axis=0, return_inverse=True); p = u[:, 5].astype(int); n = u[:, :3] / np.linalg.norm(u[:, :3], axis=1)[:, None]
        prims.append(dict(attributes=dict(POSITION=put(ax(V[p]).astype('f4'), 34962, 'VEC3', 5126, True), NORMAL=put(ax(n).astype('f4'), 34962, 'VEC3', 5126), TEXCOORD_0=put(u[:, 3:5].astype('f4'), 34962, 'VEC2', 5126), JOINTS_0=put(order[p].astype('u2'), 34962, 'VEC4', 5123), WEIGHTS_0=put(top[p].astype('f4'), 34962, 'VEC4', 5126)), indices=put(i.ravel().astype('u4'), 34963, 'SCALAR', 5125), material=slots.index(s)))
    B = list(bones); at = {b: ax(np.array([bones[b][1]], float))[0] for b in B}; inv = np.tile(np.eye(4, dtype='f4'), (len(B), 1, 1)); inv[:, 3, :3] = [-at[b] for b in B]; ib = put(inv.reshape(len(B), 16), None, 'MAT4', 5126); name = path.rsplit('/', 1)[-1][:-4]
    nodes = [dict(name=b, translation=(at[b] - (at[bones[b][0]] if bones[b][0] else 0)).tolist(), **({'children': c} if (c := [B.index(q) for q in B if bones[q][0] == b]) else {})) for b in B] + [dict(name=name, mesh=0, skin=0)]; blob += b'\0' * (-len(blob) % 4)
    j = json.dumps(dict(asset=dict(version='2.0', generator='shofar glb.py'), scene=0, scenes=[dict(nodes=[0, len(B)])], nodes=nodes, skins=[dict(joints=list(range(len(B))), skeleton=0, inverseBindMatrices=ib)], meshes=[dict(name=name, primitives=prims)], materials=[dict(name=names[s], pbrMetallicRoughness=dict(metallicFactor=0.0, roughnessFactor=0.7)) for s in slots], buffers=[dict(byteLength=len(blob))], bufferViews=views, accessors=acc)).encode(); j += b' ' * (-len(j) % 4)
    open(path, 'wb').write(struct.pack('<4sIIII', b'glTF', 2, 12 + 8 + len(j) + 8 + len(blob), len(j), 0x4E4F534A) + j + struct.pack('<II', len(blob), 0x004E4942) + blob); return len(F)
