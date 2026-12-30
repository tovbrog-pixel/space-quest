"""python3 check_concepts.py <out dir> <name>...   lists every solid part of a concept that touches nothing (same test as ../check_attached.py)"""
import sys, os, numpy as np, bpy
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__)))); import check_attached as CA
bad = 0
for n in sys.argv[2:]:
    z = np.load(f'{sys.argv[1]}/{n}_solids.npz'); S = [(z[k], 'part') for k in z.files]; L = CA.loose(S, 'concept'); bad += len(L); print(n, 'loose', len(L))
    for b in L[:8]: print('   gap %.2f' % b['gap'], np.round(b['lo'], 1), np.round(b['hi'], 1))
sys.exit(bad > 0)
