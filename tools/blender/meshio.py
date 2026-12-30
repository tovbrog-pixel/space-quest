"""Reads .glb files into plain arrays in Unreal's axes: X ahead, Y right, Z up, cm. No Blender needed."""
import json, struct
import numpy as np


def _mat(n):
    if 'matrix' in n: return np.array(n['matrix'], float).reshape(4, 4).T
    x, y, z, w = n.get('rotation', (0, 0, 0, 1)); s = np.array(n.get('scale', (1, 1, 1)), float); M = np.eye(4)
    M[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * s; M[:3, 3] = n.get('translation', (0, 0, 0)); return M


def read(path):
    d = open(path, 'rb').read(); size = struct.unpack('<I', d[12:16])[0]; g = json.loads(d[20:20 + size]); body = d[28 + size:]; V, F, o = [], [], 0
    def arr(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; t = {5126: 'f4', 5125: 'u4', 5123: 'u2', 5121: 'u1'}[a['componentType']]; n = {'VEC3': 3, 'SCALAR': 1}[a['type']]; st = v.get('byteStride') or n * np.dtype(t).itemsize; b = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        return np.ndarray((a['count'], n), t, body, b, (st, np.dtype(t).itemsize)).astype(float if t == 'f4' else int)
    def walk(i, M):
        nonlocal o
        n = g['nodes'][i]; M = M @ _mat(n)
        for p in g['meshes'][n['mesh']]['primitives'] if 'mesh' in n else ():
            v = arr(p['attributes']['POSITION']); V.append(v @ M[:3, :3].T + M[:3, 3]); F.append(arr(p['indices']).reshape(-1, 3) + o); o += len(v)
        for c in n.get('children', ()): walk(c, M)
    [walk(i, np.eye(4)) for i in g['scenes'][g.get('scene', 0)]['nodes']]; V = np.concatenate(V) * 100; return V[:, [0, 2, 1]], np.concatenate(F)
