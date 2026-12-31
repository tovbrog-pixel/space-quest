"""python3 servicekit.py <out folder> [names]   What the 70-second service on Shilo's pad needs beyond gse.py: a missile loader with a telescoping lift, the round, the fuel coupling, the torch, a length of hose and a spark.
The loader is three models: Loader stands on the deck, Loader_Cradle rises by as much as the lift does, Loader_Mid by half of it. The rounds are models of their own, two on each of two tiers.
LOADER holds the sizes that serviceset.py and Unreal need: metres in the loader's axes, ahead and up."""
import sys, os, math
import numpy as np
LOADER = dict(ahead=0.45, side=0.35, low=1.25, tier=0.50, most=1.10, seat=(-2.10, 0.0, 0.93), front=1.98, back=2.52, half=1.02)
ROUND = dict(long=2.6, r=0.13, fin=0.22)


def kit():
    import machinehd, machinelight
    from gse import Part
    L, R = LOADER, ROUND
    def box(p, k, x0, x1, y0, y1, z0, z1, top=1.0): return p.box(k, ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (x1 - x0, y1 - y0, z1 - z0), top=top)

    def base():
        p = Part('Loader', bevel=0.014)
        for i in (-1, 1):
            box(p, 'yellow', *sorted((i * 0.56, i * 0.80)), -1.2, 1.98, 0.30, 0.52); p.wheel(i * 0.70, 1.55, 0.20, 0.20); p.wheel(i * 0.86, -1.72, 0.42, 0.28); box(p, 'black', *sorted((i * 0.58, i * 0.78)), -1.0, 1.9, 0.52, 0.532)
            box(p, 'yellow', *sorted((i * 0.60, i * 0.70)), -1.90, -1.12, 0.45, 1.16); box(p, 'lamp', *sorted((i * 0.60, i * 0.76)), 1.975, 1.995, 0.36, 0.46); box(p, 'warn', *sorted((i * 0.52, i * 0.66)), -2.52, -2.505, 0.92, 1.02)
            p.rod('steel', (i * 0.62, -2.44, 1.16), (i * 0.62, -2.44, 2.35), 0.026, n=10); p.rod('steel', (i * 0.62, -1.16, 1.14), (i * 0.62, -1.16, 1.50), 0.018, n=8)
        box(p, 'yellow', -0.70, 0.70, -2.50, -1.88, 0.42, 1.18, 0.95); box(p, 'dark', -0.62, 0.62, -1.90, -1.10, 0.40, 0.93); box(p, 'yellow', -0.62, 0.62, -1.14, -1.06, 0.42, 1.18); box(p, 'dark', -0.56, 0.56, -1.1, -0.36, 0.30, 0.42); box(p, 'dark', -0.56, 0.56, 1.24, 1.40, 0.30, 0.46)
        box(p, 'black', -0.27, 0.27, -2.32, -1.82, 1.18, 1.35); box(p, 'black', -0.27, 0.27, -2.42, -2.31, 1.35, 1.92, 0.92); [box(p, 'black', -0.55 + 0.1 * j, -0.50 + 0.1 * j, -2.512, -2.50, 0.55, 0.85) for j in range(12)]
        box(p, 'dark', -0.24, 0.24, -1.24, -1.06, 1.18, 1.42); box(p, 'scr', 0.30, 0.54, -1.20, -1.18, 1.30, 1.46); box(p, 'grey', 0.29, 0.55, -1.18, -1.15, 1.29, 1.47); p.rod('steel', (0.42, -1.12, 1.18), (0.42, -1.16, 1.32), 0.02, n=8); p.rod('dark', (0, -1.24, 1.38), (0, -1.36, 1.50), 0.022, n=10).rod('black', (0, -1.35, 1.49), (0, -1.375, 1.515), 0.18, n=24)
        p.rod('steel', (-0.62, -2.44, 2.35), (0.62, -2.44, 2.35), 0.026, n=10).rod('amber', (0, -2.44, 2.37), (0, -2.44, 2.52), 0.07, n=16)
        box(p, 'yellow', -0.34, 0.34, 0.11, 0.79, 0.28, 0.93); box(p, 'steel', -0.36, 0.36, 0.09, 0.81, 0.90, 0.95); [box(p, 'yellow', -0.60, 0.60, y - 0.07, y + 0.07, 0.32, 0.50) for y in (0.0, 0.9)]
        [p.hose('black', [(s * 0.40, -0.40, 0.40), (s * 0.46, -0.05, 0.62), (s * 0.40, 0.30, 0.70), (s * 0.34, 0.40, 0.66)], 0.022) for s in (-1, 1)]; p.done()

    def mid():   # rises by half the lift
        p = Part('Loader_Mid', bevel=0.008); box(p, 'steel', -0.27, 0.27, 0.18, 0.72, 0.30, 0.97); box(p, 'dark', -0.29, 0.29, 0.16, 0.74, 0.952, 0.985); p.done()

    def cradle():
        p = Part('Loader_Cradle', bevel=0.008); a, s, lo, t = L['ahead'], L['side'], L['low'], L['tier']; under = R['r'] + 0.03
        box(p, 'steel', -0.20, 0.20, a - 0.20, a + 0.20, 0.32, 1.0); box(p, 'grey', -0.52, 0.52, -0.62, 1.50, 1.00, 1.05)
        for i in (-1, 1): box(p, 'yellow', *sorted((i * 0.52, i * 0.56)), -0.62, 1.50, 0.97, 1.07)
        for y in (-0.42, 1.30):
            box(p, 'yellow', -0.05, 0.05, y - 0.05, y + 0.05, 1.05, lo + t - under); box(p, 'yellow', -0.48, 0.48, y - 0.05, y + 0.05, lo + t - under - 0.055, lo + t - under - 0.015)
            for i in (-1, 1):
                for z in (lo, lo + t): box(p, 'dark', i * s - 0.07, i * s + 0.07, y - 0.09, y + 0.09, (1.05 if z == lo else z - under - 0.02), z - R['r'] + 0.004)
        box(p, 'yellow', -0.03, 0.03, -0.42, 1.30, 1.40, 1.46); p.done()

    def missile():
        p = Part('Missile', bevel=0.004); h, r = R['long'] / 2, R['r']; rod = lambda k, a, b, q=r, q2=None, n=32: p.rod(k, (0, a, 0), (0, b, 0), q, q2 if q2 is not None else q, n=n)
        rod('dark', -h, -h + 0.05, 0.085, 0.10); rod('white', -h + 0.05, 0.52); rod('blue', 0.20, 0.30, r + 0.0015); rod('yellow', 0.40, 0.44, r + 0.0015); rod('steel', 0.52, 0.55, r - 0.004); rod('grey', 0.55, 0.92, r, 0.105); rod('grey', 0.92, 1.16, 0.105, 0.062); rod('glass', 1.16, h, 0.062, 0.012)
        for k in range(4):
            a = math.pi / 4 + k * math.pi / 2; c, s = math.cos(a), math.sin(a)
            for y0, y1, y2, y3 in ((-1.24, -0.86, -0.98, -1.24), (0.60, 0.86, 0.78, 0.64)):
                r0, r1 = r - 0.02, R['fin']; Q = [(y0, r0), (y1, r0), (y2, r1), (y3, r1)]; V = [(c * q - s * t, y, s * q + c * t) for t in (0.006, -0.006) for y, q in Q]; p.add('grey', V, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
        p.done()

    def nozzle():   # the coupling on the hose: ahead is the end that goes on the ship; the hands hold it 0.18 m apart round the middle
        p = Part('Nozzle', bevel=0.004); p.rod('steel', (0, 0.12, 0), (0, 0.30, 0), 0.062, 0.062, n=28).rod('dark', (0, 0.27, 0), (0, 0.33, 0), 0.075, 0.075, n=28).rod('red', (0, 0.10, 0), (0, 0.13, 0), 0.072, 0.072, n=28).rod('grey', (0, -0.16, 0), (0, 0.11, 0), 0.034, 0.045, n=24).rod('black', (0, -0.30, 0), (0, -0.15, 0), 0.040, 0.036, n=20)
        p.rod('red', (0, 0.02, 0.04), (0, -0.10, 0.10), 0.010, n=10).rod('steel', (-0.075, 0.115, 0), (-0.13, 0.05, 0), 0.010, n=8).rod('steel', (0.075, 0.115, 0), (0.13, 0.05, 0), 0.010, n=8); p.done()

    def torch():   # the welder's torch: the hand holds the middle, the tip points ahead and down
        p = Part('Torch', bevel=0.003); p.rod('black', (0, -0.11, 0), (0, 0.06, 0), 0.017, n=16).rod('copper', (0, 0.06, 0), (0, 0.15, -0.045), 0.011, n=14).rod('steel', (0, 0.15, -0.045), (0, 0.19, -0.072), 0.013, 0.006, n=14).rod('red', (0, 0.0, 0.015), (0, 0.035, 0.024), 0.006, n=8); p.done()
    machinehd.SIGNS.update(Loader=[('SHILO 12', (0.803, 0.35, 0.41), 0.12, 'x', 'dark'), ('SHILO 12', (-0.803, 0.35, 0.41), 0.12, '-x', 'dark')])
    machinehd.SIZE.update(Loader_Mid=512, Loader_Cradle=1024, Missile=1024, Nozzle=512, Torch=256)
    return dict(Loader=base, Loader_Mid=mid, Loader_Cradle=cradle, Missile=missile, Nozzle=nozzle, Torch=torch)


def plain(out):   # a metre of hose along x, of which Unreal lays short pieces, a flat metre for the shade under people, and a spark: a streak a metre long that Unreal scales
    import glb
    n, m = 12, 2; a = np.linspace(0, 2 * math.pi, n, endpoint=False); V = np.array([[x, 0.5 * math.cos(t), 0.5 * math.sin(t)] for x in np.linspace(0, 1, m) for t in a]); F = np.array([f for i in range(m - 1) for j in range(n) for f in ((i * n + j, i * n + n + j, i * n + n + (j + 1) % n), (i * n + j, i * n + n + (j + 1) % n, i * n + (j + 1) % n))])[:, ::-1]
    glb.write(f'{out}/SM_Bay_Hose.glb', V, F, np.zeros((len(F), 3, 2)), np.zeros(len(F), int), ['Bay_Hose'], 60)
    V = np.array([[-0.5, -0.5, 0], [0.5, -0.5, 0], [0.5, 0.5, 0], [-0.5, 0.5, 0]], float); F = np.array([(0, 1, 2), (0, 2, 3)]); glb.write(f'{out}/SM_Bay_Shade.glb', V, F, (V[F][:, :, :2] + 0.5), np.zeros(2, int), ['Bay_Shade'], 60)
    V = np.array([[0, 0, 0], [0.8, 0.5, 0], [0.8, -0.25, 0.43], [0.8, -0.25, -0.43], [1.0, 0, 0]], float); F = np.array([(0, 2, 1), (0, 3, 2), (0, 1, 3), (4, 1, 2), (4, 2, 3), (4, 3, 1)]); glb.write(f'{out}/SM_Bay_Spark.glb', V, F, np.zeros((len(F), 3, 2)), np.zeros(len(F), int), ['Bay_Spark'], 20)


def main():
    out = os.path.abspath(sys.argv[1]); os.makedirs(out, exist_ok=True); names = sys.argv[2:]; keep = sys.argv; sys.argv = ['x', out]
    import machinehd, machinelight; sys.argv = keep; k = kit(); machinelight.KIT.update(k); machinehd.WEAR = 0.35; plain(out)
    for n in names or k:
        if os.environ.get('ONLY') != 'light': machinehd.make(n)
        if os.environ.get('ONLY') != 'hd': machinelight.make(n)


if __name__ == '__main__': main()
