# Tov, 12 Dec 2026: callsigns are Shofar One (the player) and Shofar Two (the wingman), in place of four-one / four-two.
# The pilot lines (Tov's Chatterbox voice) and Shofar Lead's lines cannot be re-made here, so this cuts "four-" out of the recorded mp3s:
# Whisper gives token times, the cut snaps to the quietest 10 ms near each edge, and 15 ms crossfades hide the joins.
# t_done says "check ride, four-one": there "four-" becomes Shofar Lead's own "Shofar" taken from t_intro.
# usage: python3 tools/callsign_splice.py <whisper ggml model>   (rewrites audio/*.mp3 in place; keeps the old ones in /tmp/callsign_old)
import os, re, shutil, subprocess, sys, numpy as np, soundfile as sf
from pywhispercpp.model import Model
root = os.path.join(os.path.dirname(__file__), '..'); SR = 24000
m = Model(sys.argv[1], print_progress=False, print_realtime=False, initial_prompt='Shilo Control, Shofar four-one, request docking. Zevulun seven-one.')
def load(i):
    w = f'/tmp/cs_{i}.wav'; subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', f'{root}/audio/{i}.mp3', '-ac', '1', '-ar', str(SR), w], check=True)
    a, _ = sf.read(w, dtype='float32'); return a, w
def w16(w):
    o = w.replace('.wav', '_16.wav'); subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', w, '-ac', '1', '-ar', '16000', o], check=True); return o
def toks(w): w = w16(w); return [(s.t0 / 100, s.t1 / 100, s.text.strip().lower()) for s in m.transcribe(w, token_timestamps=True, max_len=1, split_on_word=False)]
def quiet(a, t, lo, hi):   # time of the quietest 10 ms window in [t+lo, t+hi]
    best, bt = 1e9, t
    for c in np.arange(t + lo, t + hi, 0.005):
        i = int(c * SR); seg = a[max(0, i - 120):i + 120]
        if len(seg) and (e := float(np.sqrt(np.mean(seg ** 2)))) < best: best, bt = e, c
    return bt
def xjoin(x, y, n=int(0.015 * SR)):
    if len(x) < n or len(y) < n: return np.concatenate([x, y])
    f = np.linspace(0, 1, n, dtype=np.float32); return np.concatenate([x[:-n], x[-n:] * (1 - f) + y[:n] * f, y[n:]])
def four_span(T):
    for k, (t0, t1, s) in enumerate(T):
        if s in ('four', '4') and k + 2 < len(T) and T[k + 1][2] in ('-', '') and T[k + 2][2] in ('one', '1', 'two', '2'): return t0, T[k + 2][0]
        if s in ('four', '4') and k + 1 < len(T) and T[k + 1][2] in ('-one', 'one', '-1'): return t0, T[k + 1][0]
    return None
def save(i, a):
    w = f'/tmp/cs_new_{i}.wav'; sf.write(w, a, SR)
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', w, '-ac', '1', '-ar', str(SR), '-b:a', '48k', f'{root}/audio/{i}.mp3'], check=True)
import json
L = json.load(open(f'{root}/src/lines.json'))['lines']
ids = [i for i, v in L.items() if v['v'] in ('pilot', 'tutor') and re.search(r'Shofar One', v['t'])]
if len(sys.argv) > 2: ids = [i for i in ids if i in sys.argv[2:]]
os.makedirs('/tmp/callsign_old', exist_ok=True); shofar = None
a, w = load('t_intro'); T = toks(w)
for k, (t0, t1, s) in enumerate(T):
    if s.startswith('sho') and shofar is None:
        e = T[k + 1][1] if k + 1 < len(T) and T[k + 1][2] in ('far', 'far,') else t1
        shofar = a[int(quiet(a, t0, -0.05, 0.03) * SR):int(quiet(a, e, -0.02, 0.05) * SR)]
# Whisper's token times are only a first guess (they were off by a word on several lines), so try cuts around the guess and keep one that Whisper,
# with no hint of the old callsign, hears as "Shofar one" with no "four": the middle one of all that pass.
v = Model(sys.argv[1], print_progress=False, print_realtime=False, initial_prompt='Shilo Control. Zevulun. Benayahu. Yoav. Yehoshua. Shofar.')
def heard(a):
    sf.write('/tmp/cs_try.wav', a, SR); return ' '.join(x.text for x in v.transcribe(w16('/tmp/cs_try.wav'))).lower()
ok = lambda t: re.search(r'(sho ?far|show ?far|chauffeur|shofar)[ ,.]*(one|1)\b', re.sub(r'\s+', ' ', t).replace('sho far', 'shofar')) and not re.search(r'four|4|for one', t)
for i in ids:
    if not os.path.exists(f'/tmp/callsign_old/{i}.mp3'): shutil.copy(f'{root}/audio/{i}.mp3', f'/tmp/callsign_old/{i}.mp3')
    shutil.copy(f'/tmp/callsign_old/{i}.mp3', f'{root}/audio/{i}.mp3')
    a, w = load(i); T = toks(w); est = next((t0 for t0, t1, s in T if 'four' in s or '4' in s), None)
    if est is None: print(i, 'NO four FOUND', T); continue
    mid = shofar if i == 't_done' else None; good = []
    for d0 in np.arange(-0.25, 0.26, 0.05):
        for ln in np.arange(0.2, 0.46, 0.05):
            c0 = quiet(a, est + d0, -0.02, 0.02); c1 = quiet(a, c0 + ln, -0.02, 0.02)
            out = xjoin(xjoin(a[:int(c0 * SR)], mid), a[int(c1 * SR):]) if mid is not None else xjoin(a[:int(c0 * SR)], a[int(c1 * SR):])
            if ok(heard(out)): good.append((c0, c1, out))
    if not good: print(i, 'NO CUT PASSED; left as recorded'); continue
    good.sort(key=lambda g: (g[0] + g[1])); c0, c1, out = good[len(good) // 2]
    save(i, out); print(i, f'{len(good)} cuts passed, used {c0:.2f}-{c1:.2f} s, heard:', re.sub(r'\s+', ' ', heard(out)))
