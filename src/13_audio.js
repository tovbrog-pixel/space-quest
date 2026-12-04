// ---------- sound: engine, boost, cruise, lane, radio squelch with a light radio filter, scope tones ----------
const sound = { ctx: null, cue() {}, chirp() {}, voice() {}, update() {} };
function startAudio() { if (sound.ctx) { sound.ctx.resume(); return; } try {
  const C = new (window.AudioContext || window.webkitAudioContext)(); sound.ctx = C;
  const comp = C.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.connect(C.destination);
  const master = C.createGain(); master.gain.value = 0.8; master.connect(comp);
  const sr = C.sampleRate, nb = C.createBuffer(1, sr * 2, sr), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const noise = () => { const s = C.createBufferSource(); s.buffer = nb; s.loop = true; s.start(0, Math.random() * 1.5); return s; };
  // engine: low rumble plus a turbine tone that follows throttle
  const rum = noise(), rlp = C.createBiquadFilter(); rlp.type = 'lowpass'; rlp.frequency.value = 160; const rg = C.createGain(); rg.gain.value = 0; rum.connect(rlp); rlp.connect(rg); rg.connect(master);
  const tur = C.createOscillator(); tur.type = 'sawtooth'; tur.frequency.value = 90; const tlp = C.createBiquadFilter(); tlp.type = 'lowpass'; tlp.frequency.value = 600; const tg = C.createGain(); tg.gain.value = 0; tur.connect(tlp); tlp.connect(tg); tg.connect(master); tur.start();
  const whine = C.createOscillator(); whine.type = 'sine'; whine.frequency.value = 400; const wg = C.createGain(); wg.gain.value = 0; whine.connect(wg); wg.connect(master); whine.start();
  const rush = noise(), rbp = C.createBiquadFilter(); rbp.type = 'bandpass'; rbp.frequency.value = 500; rbp.Q.value = 0.6; const rsg = C.createGain(); rsg.gain.value = 0; rush.connect(rbp); rbp.connect(rsg); rsg.connect(master);
  // radio bus: band-limited, lightly driven, with squelch bursts
  const rbus = C.createGain(); rbus.gain.value = 0.9; const hp = C.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 320; const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200;
  const sh = C.createWaveShaper(); const cv = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; cv[i] = Math.tanh(x * 1.8); } sh.curve = cv;
  rbus.connect(hp); hp.connect(lp); lp.connect(sh); sh.connect(master); sound.radioBus = rbus;
  const burst = (len, g0) => { const s = C.createBufferSource(); s.buffer = nb; const g = C.createGain(); const t = C.currentTime; g.gain.setValueAtTime(g0, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); s.connect(g); g.connect(rbus); s.start(t, Math.random()); s.stop(t + len + 0.05); };
  const tone = (f0, f1, len, g0, type = 'sine', bus = master) => { const o = C.createOscillator(); o.type = type; const g = C.createGain(); const t = C.currentTime; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(g0, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g); g.connect(bus); o.start(t); o.stop(t + len + 0.05); };
  sound.cue = n => { if (n === 'squelchOn') { burst(0.12, 0.25); tone(1200, 1200, 0.06, 0.05, 'square', rbus); } else if (n === 'squelchOff') burst(0.18, 0.3);
    else if (n === 'lock') { tone(880, 880, 0.08, 0.12); setTimeout(() => tone(1320, 1320, 0.12, 0.12), 90); } else if (n === 'bump') tone(90, 40, 0.4, 0.5, 'triangle');
    else if (n === 'spool') tone(200, 900, 2.8, 0.06, 'sawtooth'); else if (n === 'thunk') tone(140, 60, 0.3, 0.2, 'triangle');
    else if (n === 'laneIn') tone(120, 1600, 1.6, 0.12, 'sawtooth'); else if (n === 'laneOut') tone(1400, 100, 1.4, 0.12, 'sawtooth'); };
  sound.chirp = (kind, str) => { const f = kind === 'S' ? 2300 : kind === 'W' ? 1900 : 2900; tone(f, f * 1.08, 0.07, 0.015 + 0.05 * str); };
  sound.update = (dt) => { const t = C.currentTime, sp = Math.min(1, (S.lane ? 520 : S.vel.length()) / 520);
    rg.gain.setTargetAtTime(paused ? 0 : 0.12 + 0.2 * S.thr + (S.boosting ? 0.25 : 0), t, 0.2); rlp.frequency.setTargetAtTime(140 + 220 * S.thr + (S.boosting ? 300 : 0), t, 0.2);
    tg.gain.setTargetAtTime(paused ? 0 : 0.02 + 0.05 * S.thr, t, 0.2); tur.frequency.setTargetAtTime(70 + 90 * S.thr + (S.boosting ? 60 : 0), t, 0.2);
    wg.gain.setTargetAtTime(paused ? 0 : 0.03 * S.cruise, t, 0.3); whine.frequency.setTargetAtTime(300 + 900 * S.cruise, t, 0.3);
    rsg.gain.setTargetAtTime(paused ? 0 : (S.lane ? 0.35 : 0.04 * sp), t, 0.3); };
  log('audio started');
} catch (e) { log('audio failed: ' + e.message); } }
