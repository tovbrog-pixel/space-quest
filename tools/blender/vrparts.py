"""python3 vrparts.py <hd dir> <base dir> <out dir> <Shilo|Shilo_Drum|Yehoshua>   the lighter ship for VR, cut into sections that each have their own distance versions
Writes SM_<ship>_VR_<section>.glb (near) and ..._LOD1.glb, plus <out>/tmp/<ship>_near.glb for the far pictures (vrfar.py).
Section files hold no pictures: their slots carry the names in SM_VR_Materials.glb (vrlib.py), which holds every paint once.
Parts inside a KEEP box (bays, pads, lifts, clamp) stay exactly as in the high-detail file. Elsewhere small fittings go, window frames become plain boxes and buried faces are dropped."""
import sys, os, re, copy, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, 'concepts')]; import gidon_paint as GP
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components; from scipy.spatial import cKDTree
ang = lambda c: np.degrees(np.arctan2(c[:, 1], c[:, 0])) % 360
quad = lambda c, z, r=0: ((ang(c) + 45) // 90 % 4).astype(int)
def shilo(c):
    x, y, z = c.T; s = np.full(len(c), 'Spine', 'U12'); s[z < 420] = 'Hub'; s[z < -690] = 'HoldFore'; s[z < -1520] = 'HoldAft'; s[z < -2337] = 'Stern'; s[z > 1840] = 'Arm'; r = np.hypot(x, y)
    ring = (z > 1510) & (z <= 1840); s[ring] = 'Arm'; q = quad(c, z); m = ring & (r > 90); s[m] = np.array(['RingPort', 'RingTop', 'RingStar', 'RingLow'])[q[m]]; m = z > 2290; s[m] = np.array(['BowPort', 'BowTop', 'BowStar', 'BowLow'])[q[m]]; return s
def drum(c): return np.array(['AftLeft', 'AftRight', 'ForeLeft', 'ForeRight'])[(c[:, 2] > 0) * 2 + (c[:, 0] > 0)]
def yeh(c):
    x, y, z = c.T; s = np.full(len(c), 'Mid', 'U12'); s[x < -180] = 'Aft'; s[x < -560] = 'Stern'; s[(x < -180) & (x > -620) & (y > 168)] = 'Tower'; s[x > 180] = 'Bow'; return s
PLANES = dict(Shilo=(2, (-2337, -1520, -690, 420, 1510, 1840, 2290)), Shilo_Drum=(2, (0,)), Yehoshua=(0, (-560, -180, 180)))
def slice_long(V, M, L, long, ship):
    """beams that run through several sections are cut at the borders, so no section reaches farther than its own piece"""
    ax, at = PLANES.get(ship, (0, ()))
    for p in at:
        z = V[..., ax] - p; t = np.where(long[L] & (z.min(1) < -0.01) & (z.max(1) > 0.01))[0]; new, src = [], []
        for i in t:
            for q in GP.cut(V[i].astype(float), z[i].astype(float)):
                if q is not None: f = GP.fan(q); new += f; src += [i] * len(f)
        if new: stay = np.ones(len(V), bool); stay[t] = False; V, M, L = np.concatenate([V[stay], np.array(new, 'f4')]), np.r_[M[stay], M[src]], np.r_[L[stay], L[src]]
    a = np.linalg.norm(np.cross(V[:, 1, :3] - V[:, 0, :3], V[:, 2, :3] - V[:, 0, :3]), axis=1); return V[a > 1e-5], M[a > 1e-5], L[a > 1e-5]
SHIPS = dict(Shilo=dict(cut=shilo, bay=((-127, -219, 1224), (86, -82, 1497)), keep=[((-60, -760, 2060), (60, -690, 2270))]), Shilo_Drum=dict(cut=drum, bay=None, keep=[]), Yehoshua=dict(cut=yeh, bay=((-545, -80, -60), (366, 80, 60)), keep=[((60, -80, -110), (420, 80, 110))], room=((-322, 302, -31), (-297, 319, 31))))
# the smaller pieces come whole: triangles near and at LOD1, and u, which scales the sizes below which a part goes
SMALL_ONES = dict(Zevulun=(80000, 16000, .4), Freighter_B=(80000, 16000, .4), Freighter_C=(80000, 16000, .4), YardTug=(40000, 7000, .15), SalvageTug=(65000, 11000, .15), LaneGate=(120000, 24000, .6), Gilgal=(150000, 32000, .5), Range_Battery=(30000, 6000, .2), Range_Platform=(35000, 6000, .15), Range_Setter=(120000, 26000, .7))
SHIPS.update({k: dict(cut=lambda c: np.full(len(c), 'Hull', 'U12'), bay=None, keep=[]) for k in SMALL_ONES})
SHIPS['Gilgal']['keep'] = [((-90.2, -14.2, -40.2), (100, 14.2, 40.2))]   # her hangar
UNIT = {k: v[2] for k, v in SMALL_ONES.items()}
FINER = dict(YardTug=2, SalvageTug=2, Range_Battery=0.7, Range_Platform=0.7, Zevulun=0.8, Freighter_B=0.8, Freighter_C=0.8, LaneGate=0.5, Range_Setter=0.5, Gilgal=0.4, Yehoshua=0.36, Shilo=0.36, Shilo_Drum=0.36, Mitzpe=0.6)   # how much finer the panel picture is drawn
PANE = ('litW', 'litC', 'glassOff'); SMALL = ('mech', 'copper', 'rail', 'white')
NEAR, FAR = dict(Shilo=145000, Shilo_Drum=110000, Yehoshua=165000), dict(Shilo=38000, Shilo_Drum=40000, Yehoshua=45000)   # triangles a section may spend, before buried faces go
def mitzpe(c): x, y, z = c.T; s = np.array(['CoreA', 'CoreB', 'CoreC', 'CoreD'])[(x > 0) * 2 + (z > 0)]; return np.where((np.abs(x) > 480) | (np.abs(z) > 620), 'Rail', s)
import shilo_command as SC; SHIPS['Shilo']['rooms'] = SC.ROOMS   # sections of their own, so desks and screens draw only when you are near
SHIPS['Yehoshua']['rooms'] = dict(Bridge=SHIPS['Yehoshua']['room'])
SHIPS['Mitzpe'] = dict(cut=mitzpe, bay=None, keep=[((-262, -2, 128), (-138, 30, 252))]); NEAR['Mitzpe'], FAR['Mitzpe'] = 130000, 36000   # pad three stays at full shape
NEAR.update({k: v[0] for k, v in SMALL_ONES.items()}); FAR.update({k: v[1] for k, v in SMALL_ONES.items()})
clean = lambda n: re.sub(r'[^A-Za-z0-9_]', '_', re.sub(r'(?<=\d)\.(?=\d)', 'p', n))   # as in export_model.py: Unreal keeps letters, digits and underscores only
def comps(T):
    U, ix = np.unique(np.round(T.reshape(-1, 3), 3), axis=0, return_inverse=True); Q = ix.reshape(-1, 3); k, lab = connected_components(coo_matrix((np.ones(2 * len(Q)), (np.r_[Q[:, 0], Q[:, 1]], np.r_[Q[:, 1], Q[:, 2]])), shape=(len(U),) * 2), False); l = lab[Q[:, 0]]
    lo, hi = np.full((k, 3), 1e9), np.full((k, 3), -1e9); np.minimum.at(lo, lab, U); np.maximum.at(hi, lab, U); return l, lo, hi, np.bincount(l, minlength=k)
def load(f):
    """every triangle corner as position, normal, uv; the slot of each triangle; and its loose part with that part's box"""
    j, B = GP.read(f); V, M, L, lo, hi, n, o = [], [], [], [], [], [], 0
    for p in j['meshes'][0]['primitives']:
        A = p['attributes']; v = np.concatenate([GP.acc(j, B, A[k]) for k in ('POSITION', 'NORMAL', 'TEXCOORD_0')], 1)[GP.acc(j, B, p['indices']).reshape(-1, 3).astype(int)]; l, a, b, c = comps(v[..., :3]); V.append(v); M += [p['material']] * len(v); L.append(l + o); lo.append(a); hi.append(b); n.append(c); o += len(c)
    return j, B, np.concatenate(V).astype('f4'), np.array(M), np.concatenate(L), np.concatenate(lo), np.concatenate(hi), np.concatenate(n)
def write(path, V, M, names, mats=None, src=None):
    """mats None: slots are names only. Otherwise the high-detail file's own materials with their pictures"""
    if src: j, B = copy.deepcopy(src[0]), bytearray(src[1])
    else: j, B = dict(asset=dict(version='2.0', generator='vrparts'), scene=0, scenes=[dict(nodes=[0])], nodes=[{}], meshes=[{}], accessors=[], bufferViews=[], materials=[dict(name=n) for n in names]), bytearray()
    n = os.path.basename(path)[:-4]; j['nodes'] = [dict(name=n, mesh=0)]; j['scenes'] = [dict(nodes=[0])]; used = sorted(set(M.tolist())); P = [GP.prim(j, B, V[M == u].reshape(-1, 8), k) for k, u in enumerate(used)]; j['materials'] = [j['materials'][u] for u in used]; j['meshes'] = [dict(name=n, primitives=P)]
    if src: GP.compact(j, B, path)
    else: GP.write(path, j, B)
def box(lo, hi, B): return (lo > np.array(B[0])).all(1) & (hi < np.array(B[1])).all(1)
def unswept(ship, V, M, L, k):
    """the drum turns inside a fixed band that starts 264 m from the axis (glb Z -135..215): masts that would sweep through it go"""
    if ship != 'Shilo_Drum': return V, M, L, np.bincount(L, minlength=k)
    z, r = V[..., 2], np.hypot(V[..., 0], V[..., 1]); hit = np.zeros(k, bool); hit[L[((z > -145) & (z < 225) & (r > 263)).any(1)]] = True; print('drum: %d parts would sweep through the fixed band, taken off' % hit.sum()); t = ~hit[L]; return V[t], M[t], L[t], np.bincount(L[t], minlength=k)
def bay_shell(ship, V, M, L, lo, hi, n, names):
    """Shilo's bay was a bare liner with open slits along its roof and floor; three plated walls close it. The mouth, at -X, stays open"""
    if ship != 'Shilo': return V, M, L, lo, hi, n
    F = np.array([[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]); W = [((82.3, -201, 1226), (84, -83.9, 1494)), ((-107, -201, 1226), (82.3, -83.9, 1227.7)), ((-107, -201, 1492.3), (82.3, -83.9, 1494))]; dark = len(W); X = []
    W += [((82.5, -202, z - 2), (86, -83, z + 2)) for z in (1228, 1294, 1360, 1426, 1492)] + [((x - 2, -202, z), (x + 2, -83, z + 3.4)) for x in (-104, -42, 20) for z in (1224.4, 1492.2)]   # dark walls with white posts: a plain white wall of staggered panels reads as cut stone
    for a, b in W:
        a, b = np.array(a, float), np.array(b, float); c = np.array([[(a, b)[i >> 2 & 1][0], (a, b)[i >> 1 & 1][1], (a, b)[i & 1][2]] for i in range(8)])
        for q in F:
            p = c[q]; m = np.cross(p[1] - p[0], p[2] - p[0]); m /= np.linalg.norm(m); out_ = (p.mean(0) - (a + b) / 2) @ m
            if out_ < 0: p, m = p[::-1], -m
            ax = np.abs(m).argmax(); uv = np.c_[p[:, 2 if ax != 2 else 0], p[:, 1 if ax != 1 else 0]] * 0.36 / 40.96 / 1.5; X += [np.c_[p[t], np.tile(m, (3, 1)), uv[t]] for t in ([0, 1, 2], [0, 2, 3])]
    q = len(W); c = np.where(np.arange(q) < dark, names.index('Shilo_dark'), names.index('Shilo_hullA')); return np.concatenate([V, np.array(X, 'f4')]), np.r_[M, c.repeat(12)], np.r_[L, np.repeat(np.arange(q) + len(n), 12)], np.concatenate([lo, np.array([w[0] for w in W], lo.dtype)]), np.concatenate([hi, np.array([w[1] for w in W], hi.dtype)]), np.r_[n, [12] * q]
def one_skin(V, M, L, names):
    """the skin seen in the joints takes the paint of the plates round it. Dark joints and pale rims round every plate read as mortar between bricks (30 Dec 2026)"""
    under = np.array([x.endswith(('_under', '_worn', '_wornD')) for x in names])[M]; plate = np.array([x.endswith(('_hullA', '_hullB', '_hullC', '_dark', '_darkB', '_rust')) or x.startswith('fp') for x in names])[M]
    if not under.any() or not plate.any(): return M
    P, N = V[..., :3], V[:, 0, 3:6]; ar = np.linalg.norm(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]), axis=1) / 2; rg = np.random.default_rng(5)
    def spots(i): r = np.sort(rg.random((len(i), 2)), 1); return P[i, 0] * r[:, :1] + P[i, 1] * (r[:, 1:] - r[:, :1]) + P[i, 2] * (1 - r[:, 1:])   # an even spread over the plates, so a big one counts for more than a bolt
    pi = np.where(plate)[0]; i = rg.choice(pi, 1200000, p=ar[pi] / ar[pi].sum()); ui = np.where(under)[0]; g = np.round(np.c_[N[ui] * 20, (P[ui, 0] * N[ui]).sum(1) * 4]); g = np.unique(np.c_[L[ui], g], axis=0, return_inverse=True)[1].reshape(-1)   # one flat face, one paint
    u = np.concatenate([np.arange(len(ui)), rg.choice(len(ui), 600000, p=ar[ui] / ar[ui].sum())]); d, q = cKDTree(np.c_[spots(i), N[i] * 6]).query(np.c_[spots(ui[u]), N[ui[u]] * 6], workers=-1); votes = np.zeros((g.max() + 1, len(names)), 'f4'); np.add.at(votes, (g[u], M[i[q]]), 1 / (1 + d)); M = M.copy(); M[ui] = votes.argmax(1)[g]; return M
PAINTED = lambda x: x.startswith('fp') or x.endswith(('_hullA', '_hullB', '_hullC', '_dark', '_darkB', '_rust'))
def bare_skin(ship, V, M, L, n, names, based):
    """every ship loses the rows of thin plates, which look like courses of brick. The picture's own panels, seams and rivets do that work, drawn finer"""
    k = FINER.get(ship)
    if not k: return V, M, L, n
    m = np.zeros(len(n), int); m[L[::-1]] = M[::-1]; own = np.bincount(L, cKDTree(based).query(V[..., :3].mean(1), distance_upper_bound=0.02)[0] < 0.02, len(n)) > 0.5 * n
    plate = np.isin(n, (2, 8, 3, 10)) & ~own & np.array([PAINTED(x) or x.endswith(('_worn', '_wornD')) for x in names])[m]; t = ~plate[L]   # a plate is a top of 2 triangles, walls of 8 and a rim of 8
    u = UNIT.get(ship, 1.0)   # the strewn small boxes, which read as arrow slits, go too; bays and bridge keep every plate
    lo, hi = np.full((len(n), 3), 1e9), np.full((len(n), 3), -1e9); np.minimum.at(lo, L, V[..., :3].min(1)); np.maximum.at(hi, L, V[..., :3].max(1)); C = SHIPS[ship]; stay = np.zeros(len(n), bool)
    for q in [C['bay']] * bool(C['bay']) + list(C['keep']) + list(C.get('rooms', {}).values()): stay |= box(lo, hi, q)
    hull = np.array([PAINTED(x) or x.endswith(('_worn', '_wornD')) for x in names])[m]; plate |= (n == 12) & ~own & hull & ((hi - lo).max(1) < 40 * u); cell = np.floor((lo + hi) / 2 / (130 * u)).astype(int); busy = np.random.default_rng(11).random(4096)[(cell @ [73, 179, 283]) % 4096] < 0.04; few = np.array([x in ('mech', 'copper', 'black', 'white', 'rail') or x.endswith('_hullC') for x in names])[m]; plate |= few & np.isin(n, (12, 16, 28, 60, 132)) & ~own & ~busy; plate &= ~stay;   # pipes and vents gather in a few machinery fields; spread evenly they pepper the hull
    t = ~plate[L]; skin = np.array([PAINTED(x) for x in names])[M] & ~stay[L]
    band = np.array([x.endswith('_trim') for x in names])[m] & ~own & ~stay; b_ = band[L]; c = ((lo + hi) / 2)[L[b_]][:, None]; N = V[b_][..., 3:6][:, :1]; V = V.copy(); r = V[b_][..., :3] - c   # painted bands: the plates grow over their gaps, or blue bricks stay
    if (band & np.isin(n, (2, 3))).any(): q = np.where(b_)[0]; top = np.isin(n[L[q]], (2, 3)); up = np.zeros((len(n), 3)); up[L[q[top]]] = V[q[top], 0, 3:6]; near = cKDTree(((lo + hi) / 2)[band & np.isin(n, (2, 3))]); ids = np.where(band & np.isin(n, (2, 3)))[0]; up = up[ids[near.query(((lo + hi) / 2)[L[q]])[1]]][:, None]; r -= (r * up).sum(2, keepdims=True) * up; V[q, :, :3] += r / np.maximum(np.linalg.norm(r, axis=2, keepdims=True), 1e-6) * 1.1 * u
    print(ship, 'thin plates taken off', int(plate.sum()), flush=True); V = V.copy(); V[skin, :, 6:8] *= k; return V[t], M[t], L[t], np.bincount(L[t], minlength=len(n))
def octa(c, r):
    E = np.array([[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], 'f4'); F = [(0, 2, 4), (2, 1, 4), (1, 3, 4), (3, 0, 4), (2, 0, 5), (1, 2, 5), (3, 1, 5), (0, 3, 5)]; T = E[np.array(F)]; return np.concatenate([np.concatenate([c + T * r, T, np.zeros((8, 3, 2))], 2)]).astype('f4')
def main(hd, based, out, ship):
    import vrcull; from embreex import rtcore_scene as rs; from embreex.mesh_construction import TriangleMesh
    C = SHIPS[ship]; u_ = UNIT.get(ship, 1.0); j, B, V, M, L, lo, hi, n = load(f'{hd}/SM_{ship}_HD.glb'); V, M, L, n = unswept(ship, V, M, L, len(n)); [m.update(name=clean(m['name'])) for m in j['materials']]; names = [m['name'] for m in j['materials']]; V, M, L, lo, hi, n = bay_shell(ship, V, M, L, lo, hi, n, names); fresh = len(n)
    if ship == 'Shilo':
        old = len(names); V, M, L, lo, hi, n, fresh = SC.add(V, M, L, lo, hi, n, names); more = {VP_['name']: VP_ for VP_ in GP.read(f'{hd}/SM_Yehoshua_HD.glb')[0]['materials']}; more = {**{clean(k): v for k, v in more.items()}, **SC.PAINT}   # screens and lamps borrow the paint of Yehoshua's bridge
        for k in names[old:]: assert 'baseColorTexture' not in more[k].get('pbrMetallicRoughness', {}) and 'emissiveTexture' not in more[k], k; j['materials'].append(dict(more[k], name=k))
    M = one_skin(V, M, L, names); b = np.load(f'{based}/{ship.replace("_Drum", "")}.npz'); V, M, L, n = bare_skin(ship, V, M, L, n, names, b['T'].mean(1)); assert len({x.lower() for x in names}) == len(names); first = np.zeros(len(n), int); first[L[::-1]] = np.arange(len(L))[::-1]; mat = M[first]; nm = np.array(names)[mat]; d = np.sort(hi - lo, 1); s = np.sqrt(d[:, 2] * d[:, 1]); mid = (lo + hi) / 2
    b = np.load(f'{based}/{ship.replace("_Drum", "")}.npz'); bt = cKDTree(b['T'].mean(1)); base = np.zeros(len(n), bool); hit = bt.query(V[..., :3].mean(1), distance_upper_bound=0.02)[0] < 0.02; base[np.bincount(L, hit, len(n)) > 0.5 * n] = True
    V, M, L = slice_long(V, M, L, (hi - lo).max(1) > 260, ship); n = np.bincount(L, minlength=len(n)); first = np.zeros(len(n), int); first[L[::-1]] = np.arange(len(L))[::-1]
    fn = np.cross(V[:, 1, :3] - V[:, 0, :3], V[:, 2, :3] - V[:, 0, :3]); fa = np.linalg.norm(fn, axis=1); fn /= np.maximum(fa, 1e-12)[:, None]; o_ = np.lexsort((-fa, L)); big1 = o_[np.r_[True, L[o_][1:] != L[o_][:-1]]]; face = np.zeros((len(n), 3), 'f4'); face[L[big1]] = fn[big1]; front = (fn * face[L]).sum(1) > 0.8   # the side of each part that shows most
    keep = np.zeros(len(n), bool); inbay = np.zeros(len(n), bool)
    if C['bay']: inbay = box(lo, hi, C['bay']); keep |= inbay
    for k in C['keep']: keep |= box(lo, hi, k)
    decks = np.zeros(len(n), bool)
    if ship == 'Yehoshua': decks = inbay & (hi[:, 0] < 296.3) & ((lo[:, 1] > 23.0) | (hi[:, 1] < -23.0)); inbay &= ~decks   # her upper and lower decks lie behind shut doors: a section of their own, to load when a door opens
    room_ = np.zeros(len(n), int); rname = np.array(['', *C.get('rooms', {})])
    for i, k in enumerate(rname[1:]): room_[box(lo, hi, C['rooms'][k])] = i + 1
    keep |= room_ > 0   # the bridge: a small section of its own, so its desks and screens draw only when you are near
    slim = (room_ > 0) & (np.sort(hi - lo, 1)[:, 0] < 1.2) & np.array([PAINTED(x) or x.endswith('_trim') for x in nm]); V = V.copy(); V[slim[L], :, 6:8] *= 6   # window frames and deck edges: the hull's picture is drawn for a kilometre of plate, and its rivets came out 35 cm wide beside people (Unreal still, 30 Dec 2026)
    area = np.bincount(L, np.linalg.norm(np.cross(V[:, 1, :3] - V[:, 0, :3], V[:, 2, :3] - V[:, 0, :3]), axis=1) / 2, len(n)); sect = C['cut'](mid); tsect = sect[L]; big = (hi - lo).max(1)[L] > 260; tsect[big] = C['cut'](V[big][..., :3].mean(1)); sect_bay = inbay[L]; tsect = np.where(sect_bay, 'Bay', np.where(decks[L], 'Decks', np.where(room_[L] > 0, rname[room_[L]], tsect))); sect = np.where(inbay, 'Bay', np.where(decks, 'Decks', np.where(room_ > 0, rname[room_], sect)))
    is_ = lambda *p: np.array([x.startswith(p) for x in nm]); pane, small, emi, lampp = is_(*PANE), np.isin(nm, SMALL), is_('emi'), is_('lamp'); hullish = np.array([x.endswith(('hullA', 'hullB', 'hullC', 'dark', 'darkB', 'worn', 'wornD', 'trim')) for x in nm]); wear = np.array([x.endswith(('_worn', '_wornD')) for x in nm]); ball = ((emi & (n >= 48)) | lampp) & (n >= 12) & ((hi - lo).max(1) < 6) & (np.ptp(hi - lo, axis=1) < 0.35 * (hi - lo).max(1))
    # window frames: 24 triangles round a pane
    pt = cKDTree(mid[pane & (n == 2)]) if (pane & (n == 2)).any() else None; frame = np.array([x.endswith('_dark') for x in nm]) & (n >= 18) & (n <= 24) & (s < 8) & ~base
    if pt: frame &= pt.query(mid)[0] < 0.6
    bars = np.zeros(len(n), bool); wide = pane & ((hi - lo).max(1) > 40)   # the bars before a wide lit bay stay in every version, or the bay turns into one flat bright square
    for i in np.where(wide)[0]: bars |= np.array([x.endswith('_dark') for x in nm]) & (lo < hi[i] + 3).all(1) & (hi > lo[i] - 3).all(1) & ((hi - lo).max(1) > 8) & (n <= 24) & ~base
    frame &= ~keep & ~bars; dark = next(i for i, x in enumerate(names) if x.endswith('_dark')); report = {}; hang = vrcull.loose(V[..., :3], np.zeros(len(V)))[2]; hang = cKDTree(hang) if len(hang) else None
    for lod, (fit, hull) in enumerate(((2.4, 1.6), (6.0, 3.0))):
        fit, hull = fit * u_, hull * u_; ok = np.ones(len(n), bool); ok[small & (s < fit)] = False; ok[hullish & ~base & (s < hull)] = False
        if lod: ok[wear] = False; ok[emi & (s < 1.0 * u_) & ~ball] = False; ok[base & small & (s < 3 * u_)] = False; ok[base & (s < 1.2 * u_) & ~emi] = False; ok[is_('bore', 'ord', 'red') & (s < 4 * u_)] = False; ok[pane & (s < 1.4 * u_)] = False; keepl = inbay & (~small | (s > 3)) & (s > 2.0) & ~wear; ok |= keepl & ~ball
        else: ok |= keep
        ok |= bars; ok[frame] = False
        lamp_ = ((lampp | ball) & (ok | ball)); held = np.zeros(len(n), bool); frontier = np.where(lamp_)[0]; can = np.where((small | hullish) & ~base & ((hi - lo).max(1) < 60))[0]; ct = cKDTree(mid[can])
        for hop in range(2):   # a lamp keeps the mast or bracket it stands on
            nxt = [c for i, near_ in zip(frontier, ct.query_ball_point(mid[frontier], 40)) for c in can[near_] if (lo[c] - 0.5 <= hi[i]).all() and (hi[c] + 0.5 >= lo[i]).all() and s[c] < 12]; frontier = np.array([c for c in set(nxt) if not held[c]], int); held[frontier] = True
            if not len(frontier): break
        thin = hullish & ~base & ~keep & ~held & ~bars & ~decks & (lod > 0); cost = np.where(thin, np.bincount(L, front, len(n)), n); ok |= held & ~frame; free = ok & ~base & (hullish | small) & ~keep & ~held & ~decks & ~bars
        for k in set(sect.tolist()) - {'Bay', 'Decks'}:   # most visible area for each triangle spent, until the section's share is used up
            m = np.where(free & (sect == k))[0]; m = m[np.argsort(-(area[m] / np.maximum(cost[m], 1)))]; room = (FAR if lod else NEAR)[ship] - n[ok & (sect == k) & ~free].sum() - n[frame & (sect == k)].sum() * (0.1 if lod else 0.45); ok[m[np.cumsum(cost[m]) > room]] = False
        if lod: ok[ball] = False
        t = ok[L] & (front | ~thin[L]); Vs, Ms, Ss, Ks = [V[t]], [M[t]], [tsect[t]], [(keep | bars)[L][t]]
        # the pane moves to the front of its frame, and the frame becomes a plain box (near) or one flat plate (farther off)
        fr = np.where(frame)[0]; p_ok = np.where(pane & (n == 2) & ok)[0]
        if len(fr) and len(p_ok):
            q, ip = cKDTree(mid[p_ok]).query(mid[fr], distance_upper_bound=0.8); good = q < 0.8; fr, ip = fr[good], p_ok[ip[good]]; order = np.argsort(L, kind='stable'); st = np.searchsorted(L[order], np.arange(len(n))); nv, box_ = [], []
            for f, p in zip(fr, ip):
                a, c = V[order[st[p]]], V[order[st[p] + 1]]; W = np.concatenate([a, c])[:, :3]; N = a[0, 3:6] / np.linalg.norm(a[0, 3:6]); F = V[order[st[f]:st[f] + n[f]]].reshape(-1, 8)[:, :3]; top = (F @ N).max(); u = a[1, :3] - a[0, :3]; u -= N * (u @ N); u /= np.linalg.norm(u); v = np.cross(N, u); fu, fv = F @ u, F @ v; top = min(top, (W @ N).mean() + 0.6); lift = top - (W @ N).mean() + 0.02; nv.append((p, N * lift)); cr = lambda x, y, z: u * x + v * y + N * z
                z1, z0 = top - 0.06, (F @ N).min(); R = [cr(x, y, z1) for x, y in ((fu.min(), fv.min()), (fu.max(), fv.min()), (fu.max(), fv.max()), (fu.min(), fv.max()))]; Z = [r - N * (z1 - z0) for r in R]; faces = [(R, N)] + ([] if lod else [([Z[i], Z[(i + 1) % 4], R[(i + 1) % 4], R[i]], None) for i in range(4)])
                for f4, nn in faces:
                    nn = np.cross(f4[1] - f4[0], f4[2] - f4[0]) if nn is None else nn; nn = nn / np.linalg.norm(nn)
                    for tri in ((0, 1, 2), (0, 2, 3)): box_.append([np.r_[f4[i], nn, (f4[i] @ u) / 38, (f4[i] @ v) / 38] for i in tri])
            for p in np.setdiff1d(p_ok[~keep[p_ok] & ~inbay[p_ok]], ip):   # a pane whose own frame was welded to the next one gets a new frame
                W = V[order[st[p]:st[p] + 2]].reshape(-1, 8); N = W[0, 3:6] / np.linalg.norm(W[0, 3:6]); W = W[:, :3]; u = W[1] - W[0]; u -= N * (u @ N); u /= np.linalg.norm(u); v = np.cross(N, u); a_, b_ = W @ u, W @ v; nv.append((p, N * 0.35)); z1 = (W @ N).mean() + 0.27; R = [u * x + v * y + N * z1 for x, y in ((a_.min() - .3, b_.min() - .3), (a_.max() + .3, b_.min() - .3), (a_.max() + .3, b_.max() + .3), (a_.min() - .3, b_.max() + .3))]; Z = [r - N * 0.5 for r in R]
                for f4 in [R] + ([] if lod else [[Z[i], Z[(i + 1) % 4], R[(i + 1) % 4], R[i]] for i in range(4)]):
                    nn = np.cross(f4[1] - f4[0], f4[2] - f4[0]); nn /= np.linalg.norm(nn)
                    for tri in ((0, 1, 2), (0, 2, 3)): box_.append([np.r_[f4[i], nn, (f4[i] @ u) / 38, (f4[i] @ v) / 38] for i in tri])
                fr = np.r_[fr, p]
            shift = np.zeros((len(n), 3), 'f4'); shift[[p for p, _ in nv]] = [x for _, x in nv]; Vs[0] = Vs[0].copy(); Vs[0][..., :3] += shift[L[t]][:, None]; X = np.array(box_, 'f4'); per = len(X) // len(fr); Vs.append(X); Ms.append(np.full(len(X), dark)); Ss.append(sect[fr].repeat(per)); Ks.append(np.zeros(len(X), bool))
        o = np.where(ball)[0]
        if lod and len(o):
            X = O_ = np.concatenate([octa(mid[i], (hi - lo)[i].max() * 0.5) for i in o]); Vs.append(X); Ms.append(mat[o].repeat(8)); Ss.append(sect[o].repeat(8)); Ks.append(np.zeros(len(X), bool))
        A, Am, As, Ak = (np.concatenate(x) for x in (Vs, Ms, Ss, Ks))
        for _ in range(2):   # what lost its support goes too, so nothing hangs in space that did not hang there before
            i_, _, c_, _, l_ = vrcull.loose(A[..., :3], np.zeros(len(A))); i_ = i_[hang.query(c_)[0] > 0.5] if hang and len(i_) else i_; gone = np.isin(l_, i_) & ~Ak
            if not gone.any(): break
            A, Am, As, Ak = A[~gone], Am[~gone], As[~gone], Ak[~gone]
        i_, _, c_, _, l_ = vrcull.loose(A[..., :3], np.zeros(len(A))); m_ = np.zeros(l_.max() + 1, bool); m_[l_[Ak]] = True; left_ = int((~m_[i_] & (hang.query(c_)[0] > 0.5 if hang and len(i_) else True)).sum()); print(ship, 'LOD%d' % lod, 'loose parts left', left_, flush=True); assert left_ < 3, left_
        fine = np.isin(As, ('Bay', 'Decks')) & np.array([PAINTED(x) or x.endswith(('_hangar', '_worn', '_wornD', '_under', '_trim')) for x in names])[Am]; A[fine, :, 6:8] *= 1.5   # panels of deck size; at 3 the odd-toned ones crowd together and read as bricks (30 Dec 2026)
        glow = np.array([names[m].startswith(('emi', 'lit', 'glass', 'lamp')) or 'decal' in names[m] for m in Am])
        sc = rs.EmbreeScene(); solid = A[~glow][..., :3]; TriangleMesh(sc, solid.astype('f4')); pane_ = np.array([names[m].startswith(PANE) for m in Am]); cand = np.where((~glow | pane_) & ~Ak)[0]; gone = cand[vrcull.hidden(A[cand][..., :3].astype('f4'), sc)]; see = np.ones(len(A), bool); see[gone] = False; A, Am, As = A[see], Am[see], As[see]
        if lod:   # what vrfar.py starts from: the bare hull, and the lamps and engine glows
            g_ = (((emi & ~ball & (s > 4 * u_)) | wide) & ok & ~decks)[L]; o = o[~decks[o]]; O_ = np.concatenate([octa(mid[i], (hi - lo)[i].max() * 0.5) for i in o] + [np.zeros((0, 3, 8), 'f4')]); f_ = (bars | base & (s > 4 * u_) & ~np.array([x.startswith(('emi', 'lit', 'glass', 'lamp', 'letter', 'suit')) or 'decal' in x for x in nm]) & ~decks | (np.arange(len(n)) >= fresh) & np.array([PAINTED(x) or x.startswith('room_') or x.endswith(('_trim', '_hangar')) for x in nm]) & (s > 3) & ~small)[L]; F = V[f_]; sc = rs.EmbreeScene(); TriangleMesh(sc, F[..., :3].copy()); see = np.ones(len(F), bool); see[vrcull.hidden(F[..., :3].copy(), sc)] = False
            np.savez(f'{out}/tmp/{ship}_far.npz', hull=F[see], hsect=tsect[f_][see], dark=np.array(['dark' in names[m] or 'under' in names[m] for m in M[f_][see]]), glow=np.concatenate([V[g_], O_]), gslot=np.r_[np.array(names)[M[g_]], nm[o].repeat(8)], gsect=np.r_[tsect[g_], sect[o].repeat(8)])
        for k in sorted(set(As.tolist())):
            m = As == k; write(f'{out}/SM_{ship}_VR_{k}' + ('_LOD1' if lod else '') + '.glb', A[m], Am[m], names); report.setdefault(k, []).append((int(m.sum()), len(set(Am[m].tolist()))))
        write(f'{out}/tmp/{ship}_' + ('lod1' if lod else 'near') + '.glb', A, Am, names, src=(j, B))
        print(ship, 'LOD%d' % lod, 'triangles', len(A), 'buried', len(gone), flush=True)
    for k, r in report.items(): print('  %-10s near %7d in %2d slots   LOD1 %6d in %2d slots' % (k, *r[0], *r[1]))
if __name__ == '__main__': os.makedirs(sys.argv[3] + '/tmp', exist_ok=True); main(*sys.argv[1:5])
