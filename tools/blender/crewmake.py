"""python3 crewmake.py <san-fran-1939 clone> <out dir> [name ...]   The fleet's crew: the San Francisco project's people (MakeHuman bodies, CC0, by way of figures.py) in a uniform of our own.
Writes <name>.npz per person (points, faces, uv, materials, bone weights), materials.json, clips.npz (the same project's motion capture poses) and the pictures the materials use.
Uniform: close jacket with a standing collar and one off-centre row of buttons, piping, shoulder boards by rank, a flash on the left breast. White for command, midnight for officers, slate for ratings, flight orange for deck crew."""
import sys, os, re, json, shutil, math
from pathlib import Path
SF, OUT = Path(sys.argv[1]).resolve(), Path(sys.argv[2]).resolve(); want = sys.argv[3:]; sys.argv = sys.argv[:1]; OUT.mkdir(parents=True, exist_ok=True); sys.path.insert(0, str(SF / 'SF1939/Workshop/people'))
import bpy, numpy as np, figures as F
from mathutils import Vector
from mathutils.bvhtree import BVHTree
bpy.ops.wm.read_factory_settings(use_empty=True); F.prepare(); bare = lambda s: []
RANK = {'command': (4, 'd9a441'), 'officer': (3, 'c9983a'), 'junior': (1, 'c9983a'), 'rating': (0, 'b9c4cf'), 'deck': (0, 'd8d2c4')}
CLOTH = {'command': ('e4e0d4', '1a2133', 'c9983a'), 'officer': ('1c2540', '161d31', 'c9983a'), 'junior': ('1c2540', '161d31', 'aeb9c4'), 'rating': ('42546c', '28344a', 'aeb9c4'), 'deck': ('a8481c', '2b2f38', 'd8d2c4')}
def badges(role, phones=False):
    bars, metal = RANK[role]; board = F.stuff('Board', '10141f' if role != 'command' else '1a2133', 'Fk16Linen.jpg', .6); lace = F.stuff('Lace', metal, '', .35, metal=.6); flash = F.stuff('Flash', {'command': 'c9983a', 'officer': '2f7fd0', 'junior': '2f7fd0', 'rating': '3aa07a', 'deck': 'e6c23a'}[role], '', .4)
    def f(s, parts):
        g = parts[0]; tree = BVHTree.FromPolygons([Vector(v) for v in g.v], g.f); res = []
        def slab(quad, mat, lift):   # a small patch laid on the cloth, grid 5 x 5, taking the cloth's weights
            v, w = [], []
            for h in (lift, lift * .2):
                for a in np.linspace(0, 1, 5):
                    for b in np.linspace(0, 1, 5):
                        q, d = quad(a, b); c, n, j, _ = tree.ray_cast(Vector(q), Vector(d))
                        if not c: return
                        n = Vector(n) if Vector(n).dot(Vector(d)) < 0 else -Vector(n); v.append(tuple(c + n * h)); k = g.f[j]; w.append(g.w[k].mean(0))
            f_ = [[i * 5 + j, i * 5 + j + 1, i * 5 + j + 6, i * 5 + j + 5] for i in range(4) for j in range(4)]; rim = [0, 1, 2, 3, 4, 9, 14, 19, 24, 23, 22, 21, 20, 15, 10, 5]; f_ += [[a, b, b + 25, a + 25] for a, b in zip(rim, rim[1:] + rim[:1])]
            res.append(F.Piece(np.array(v), f_, [np.array([(.1, .1)] * 4)] * len(f_), [mat] * len(f_), np.array(w)))
        for S in (1, -1):
            slab(lambda a, b, S=S: ((-.028 + .056 * a, S * (.075 + .085 * b), 1.6), (0, 0, -1)), board, .006)
            for k in range(bars): slab(lambda a, b, S=S, k=k: ((-.024 + .048 * a, S * (.143 - .015 * k + .007 * b), 1.6), (0, 0, -1)), lace, .0085)
        slab(lambda a, b: ((.6, .065 + .050 * a, 1.262 + .016 * b), (-1, 0, 0)), flash, .003)
        if role == 'command': [slab(lambda a, b, k=k: ((.6, .062 + .056 * a, 1.232 - k * .013 + .010 * b), (-1, 0, 0)), F.stuff('Ribbon', c, '', .7), .003) for k, c in enumerate(('8a2430', '2f5f9a'))]
        return res + (F.headset(s) if phones else [])
    return f
CREW = dict(  # role, look, sex, headset, face
 Captain=('command', 'White', 'm', 0, dict(age=.66, build=.5, shade='grey', hair='part')), Exec=('officer', 'Black', 'f', 0, dict(age=.56, build=.38, hair='bun', shade='raven')),
 OfficerA=('officer', 'White', 'm', 0, dict(age=.52, build=.48, shade='dark', hair='back')), OfficerB=('junior', 'Asian', 'f', 1, dict(age=.5, build=.34, hair='updo', shade='raven')), OfficerC=('junior', 'Mexican', 'm', 1, dict(age=.5, build=.5, hair='wavy', shade='raven')),
 RatingA=('rating', 'White', 'f', 1, dict(age=.5, build=.36, hair='updo', shade='auburn')), RatingB=('rating', 'Black', 'm', 1, dict(age=.52, build=.52, hair='')), RatingC=('rating', 'White', 'm', 0, dict(age=.5, build=.44, hair='part', shade='sand')),
 RatingD=('rating', 'Mexican', 'f', 0, dict(age=.52, build=.4, hair='chignon', shade='dark')), RatingE=('rating', 'Asian', 'm', 1, dict(age=.5, build=.42, hair='part', shade='raven')), DeckA=('deck', 'White', 'm', 0, dict(age=.6, build=.62, hair='back', shade='chestnut')), DeckB=('deck', 'Black', 'f', 0, dict(age=.52, build=.42, hair='bun', shade='raven')),
 DeckC=('deck', 'Asian', 'm', 1, dict(age=.5, build=.46, hair='part', shade='raven')), DeckD=('deck', 'Mexican', 'f', 0, dict(age=.5, build=.4, hair='bun', shade='dark')),
 DeckE=('deck', 'White', 'f', 1, dict(age=.54, build=.4, hair='bun', shade='sand')), DeckF=('deck', 'Black', 'm', 0, dict(age=.56, build=.56, hair='')))
if __name__ == '__main__':
    for n, (role, look, sex, ph, face) in CREW.items():
        if want and n not in want: continue
        c, l, t = CLOTH[role]; P = [p for p in F.bellhop('Fleet' + n, look, colour=c, legs=l, trim=t, hem=.90, rows=(1,) if role != 'command' else (-1, 1), cap=bare, sex=sex, worn=badges(role, ph), **face) if p and len(p.f)]; P = F.beneath(P)
        V = np.concatenate([p.v for p in P]).astype('f4'); W = np.concatenate([p.w for p in P]).astype('f4'); f, uv, m, k = [], [], [], 0
        for p in P:
            for q, u, a in zip(p.f, p.uv, p.m):
                for i in range(1, len(q) - 1): f.append([q[0] + k, q[i] + k, q[i + 1] + k]); uv.append([u[0], u[i], u[i + 1]]); m.append(a)
            k += len(p.v)
        names = sorted(set(m)); np.savez_compressed(OUT / f'{n}.npz', v=V, w=W / W.sum(1)[:, None], f=np.array(f, 'i4'), uv=np.array(uv, 'f4'), m=np.array([names.index(a) for a in m], 'i2'), names=np.array(names), bones=np.array(F.BONES)); print(n, len(V), len(f), names, flush=True)
    plan = {**F.bodies.NEW, **json.loads((SF / 'SF1939/Studio/People/people.json').read_text())['materials'], **F.STUFF}; old = json.loads((OUT / 'materials.json').read_text()) if (OUT / 'materials.json').exists() else {}
    used = {str(a) for z in OUT.glob('*.npz') if z.stem != 'clips' for a in np.load(z)['names']}; mats = {k: plan.get(k) or old.get(k) for k in sorted(used)}; (OUT / 'materials.json').write_text(json.dumps(mats, indent=1)); print('no recipe:', [k for k, v in mats.items() if not v])
    for v in mats.values():
        for pic in (v[3], v[5]) if v else ():
            s = SF / 'SF1939/Studio' / str(pic)
            if pic and s.is_file(): shutil.copyfile(s, OUT / pic)
            elif pic: print('no picture', pic)
    (OUT / 'skeleton.json').write_text(json.dumps({b: [p, list(h)] for b, (p, h, t) in F.SKELETON.items()})); T = (SF / 'Windows/Source/SF1939/Clips39.inl').read_text(); C = re.findall(r'\{(\d+),(\d+),[\d.]+,([\d.]+),\w+\}, // (\w+)', T)
    body = T[T.index('};', T.index('Clips39[]')) + 2:]; body = body[body.index('{') + 1:]; X = np.array([int(q) if '.' not in q else float(q) for q in re.findall(r'-?\d+(?:\.\d+)?', re.sub(r'//.*', '', body))], 'f8'); n = max(int(a) + int(b) for a, b, _, _ in C); print('clip numbers', len(X), 'frames', n, 'per row', len(X) / n); np.savez_compressed(OUT / 'clips.npz', rows=X, table=json.dumps({c: [int(a), int(b)] for a, b, _, c in C}))
