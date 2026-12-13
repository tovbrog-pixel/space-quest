// ---------- sound: engine, boost, cruise, lane, recorded radio voices placed by direction, a light radio filter, scope tones ----------
// Over Link the headset plays through a Windows sound device of its own. A sound context opened before the headset session can stay tied to the PC speakers,
// so the page rebuilds its sound two seconds after the headset session starts and whenever Windows reports a change of sound devices. Each step goes in the log.
function audioCheck(why) { const C = sound.ctx; if (!C) { log('audio ' + why + ': not started'); return; } if (C.state !== 'running') C.resume(); log('audio ' + why + ': ' + C.state + ', ' + C.sampleRate + ' Hz, output ' + (C.sinkId && typeof C.sinkId === 'string' ? C.sinkId : 'system default')); }
function restartAudio(why) { const old = sound.ctx; if (!old) return; sound.ctx = null; startAudio(); try { old.close(); } catch (e) {} audioCheck('rebuilt, ' + why); }
if (navigator.mediaDevices && navigator.mediaDevices.addEventListener) { let t = 0; navigator.mediaDevices.addEventListener('devicechange', () => { clearTimeout(t); t = setTimeout(() => restartAudio('sound devices changed'), 1200); }); }
// build BJ: radio static by distance. First pass numbers (Tov: "a bit of static; more distant transmissions fainter, with more noise").
const RADIO_FX = { near: 1500, far: 150000,   // metres: clean inside near, full effect at far, log scale between
  voiceDrop: 0.55, fadeDepth: 0.25,           // the voice loses this share of its level at far, and wavers by this share
  hiss: 0.018, hissFar: 0.11,                 // hiss under every line, and what distance adds
  crackle: 0.25, crackleFar: 1.6 };           // crackles per second of speech, near and added at far
const sound = { ctx: null, cue() {}, chirp() {}, update() {}, play() { return 0; }, playPcm() { return 0; }, listen() {}, waiting() { return false; }, bay() {}, klaxon() {}, clamp() {}, door() {}, field() {} };
function startAudio() { if (sound.ctx) { sound.ctx.resume(); return; } try {
  const C = new (window.AudioContext || window.webkitAudioContext)(); sound.ctx = C;
  const comp = C.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.connect(C.destination);
  const master = C.createGain(); master.gain.value = 0.8; master.connect(comp);
  // the gun bus: its own soft clipper, straight to the output
  const gunIn = C.createGain(); gunIn.gain.value = 1.5; const gunSh = C.createWaveShaper(), gcv = new Float32Array(2048); for (let i = 0; i < 2048; i++) gcv[i] = Math.tanh((i / 1023.5 - 1) * 2.6); gunSh.curve = gcv; gunSh.oversample = '2x';
  const gunOut = C.createGain(); gunOut.gain.value = 0.9; gunIn.connect(gunSh); gunSh.connect(gunOut); gunOut.connect(C.destination);
  const sr = C.sampleRate, nb = C.createBuffer(1, sr * 2, sr), nd = nb.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const noise = () => { const s = C.createBufferSource(); s.buffer = nb; s.loop = true; s.start(0, Math.random() * 1.5); return s; };
  // engine: low rumble plus a turbine tone that follows throttle
  const rum = noise(), rlp = C.createBiquadFilter(); rlp.type = 'lowpass'; rlp.frequency.value = 160; const rg = C.createGain(); rg.gain.value = 0; rum.connect(rlp); rlp.connect(rg); rg.connect(master);
  const tur = C.createOscillator(); tur.type = 'sawtooth'; tur.frequency.value = 90; const tlp = C.createBiquadFilter(); tlp.type = 'lowpass'; tlp.frequency.value = 600; const tg = C.createGain(); tg.gain.value = 0; tur.connect(tlp); tlp.connect(tg); tg.connect(master); tur.start();
  const whine = C.createOscillator(); whine.type = 'sine'; whine.frequency.value = 400; const wg = C.createGain(); wg.gain.value = 0; whine.connect(wg); wg.connect(master); whine.start();
  const rush = noise(), rbp = C.createBiquadFilter(); rbp.type = 'bandpass'; rbp.frequency.value = 500; rbp.Q.value = 0.6; const rsg = C.createGain(); rsg.gain.value = 0; rush.connect(rbp); rbp.connect(rsg); rsg.connect(master);
  // radio bus: band-limited, lightly driven, with squelch bursts
  const rbus = C.createGain(); rbus.gain.value = 0.9; const hp = C.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 300; const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3600;
  const sh = C.createWaveShaper(); const cv = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 128 - 1; cv[i] = Math.tanh(x * 1.4) / Math.tanh(1.4); } sh.curve = cv;
  rbus.connect(hp); hp.connect(lp); lp.connect(sh); sh.connect(master); sound.radioBus = rbus;
  const burst = (len, g0) => { const s = C.createBufferSource(); s.buffer = nb; const g = C.createGain(); const t = C.currentTime; g.gain.setValueAtTime(g0, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); s.connect(g); g.connect(rbus); s.start(t, Math.random()); s.stop(t + len + 0.05); };
  const tone = (f0, f1, len, g0, type = 'sine', bus = master, delay = 0) => { const o = C.createOscillator(); o.type = type; const g = C.createGain(); const t = C.currentTime + delay; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(g0, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g); g.connect(bus); o.start(t); o.stop(t + len + 0.05); };
  // a filtered noise thump for gunfire, hits and explosions
  const thump = (len, g0, f) => { const s = C.createBufferSource(); s.buffer = nb; const lp = C.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = f; const g = C.createGain(); const t = C.currentTime;
    g.gain.setValueAtTime(g0, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); s.connect(lp); lp.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + len + 0.05); };
  sound.cue = (n, pos) => { const vol = pos ? clamp(1 - pos.distanceTo(S.pos) / 3000, 0, 1) : 1; if (pos && vol <= 0) return; if (n === 'squelchOn') { burst(0.12, 0.25); tone(1200, 1200, 0.06, 0.05, 'square', rbus); } else if (n === 'squelchOff') burst(0.18, 0.3);
    else if (n === 'radar') tone(660, 990, 0.1, 0.12); else if (n === 'jam') tone(240, 180, 0.14, 0.14, 'square');
    else if (n === 'lock') { tone(880, 880, 0.08, 0.12); setTimeout(() => tone(1320, 1320, 0.12, 0.12), 90); } else if (n === 'bump') tone(90, 40, 0.4, 0.5, 'triangle');
    else if (n === 'spool') tone(200, 900, 2.8, 0.06, 'sawtooth'); else if (n === 'thunk') tone(140, 60, 0.3, 0.2, 'triangle'); else if (n === 'diag') tone(1500, 1500, 0.05, 0.03, 'sine'); else if (n === 'diagOn') { tone(700, 1400, 0.25, 0.05, 'sine'); } else if (n === 'diagOk') { tone(880, 880, 0.12, 0.05, 'sine'); setTimeout(() => tone(1320, 1320, 0.25, 0.05, 'sine'), 140); }
    else if (n === 'cannon') { // your own guns: a capacitor bank dumping. A hard crack, a ragged tearing roar, a growling body and a chest thump, all driven into a clipper for grit.
      // This bus skips the master compressor, which was squeezing the shot down to the level of everything else.
      const k = 0.92 + Math.random() * 0.16, t = C.currentTime, nz = (len, g0, type, f, q, rip) => { const s = C.createBufferSource(); s.buffer = nb; const fl = C.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = C.createGain();
        g.gain.setValueAtTime(g0, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); s.connect(fl); fl.connect(g); let out = g;
        if (rip) { const am = C.createGain(); am.gain.value = 0.55; const o = C.createOscillator(); o.type = 'square'; o.frequency.setValueAtTime(rip, t); o.frequency.exponentialRampToValueAtTime(rip * 0.45, t + len); const og = C.createGain(); og.gain.value = 0.45; o.connect(og); og.connect(am.gain); o.start(t); o.stop(t + len + 0.05); g.connect(am); out = am; }
        out.connect(gunIn); s.start(t, Math.random()); s.stop(t + len + 0.05); };
      nz(0.07, 2.2, 'highpass', 1600, 0.7); nz(0.55, 1.7, 'bandpass', 520 * k, 0.6, 62 * k); nz(0.4, 1.2, 'lowpass', 300, 0.7);
      tone(900 * k, 110, 0.2, 0.5, 'square', gunIn); tone(250 * k, 40, 0.46, 1.1, 'sawtooth', gunIn); tone(95, 27, 0.55, 1.3, 'sine', gunIn); }
    else if (n === 'mlock') tone(1480, 1480, 0.07, 0.1, 'square');
    else if (n === 'vstart') { tone(880, 880, 0.06, 0.14); tone(1320, 1320, 0.08, 0.12); }   // microphone open
    else if (n === 'vstop') tone(1320, 660, 0.12, 0.12);
    else if (n === 'vcok') { tone(1050, 1050, 0.05, 0.12); setTimeout(() => tone(1575, 1575, 0.07, 0.12), 70); }   // a voice command was understood
    else if (n === 'vcmiss') tone(330, 260, 0.22, 0.12, 'triangle');   // a short phrase matched no command
    else if (n === 'snap') { tone(2400, 1800, 0.03, 0.12, 'square'); tone(1500, 900, 0.06, 0.1, 'square'); }   // a camera shutter   // microphone closed
    else if (n === 'rwrnew') tone(1250, 1250, 0.09, 0.1, 'square');   // the warning receiver has picked up a new radar
    else if (n === 'warble') { tone(980, 1500, 0.16, 0.13, 'square'); tone(1500, 980, 0.16, 0.0001, 'square'); }   // a hostile has its guns on you
    else if (n === 'klaxon') { for (let i = 0; i < 6; i++) { const f = i % 2 ? 760 : 1180, o = C.createOscillator(), g = C.createGain(), t = C.currentTime + i * 0.09; o.type = 'square'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.42, t + 0.006); g.gain.setValueAtTime(0.42, t + 0.08); g.gain.linearRampToValueAtTime(0.0001, t + 0.088); o.connect(g); g.connect(gunIn); o.start(t); o.stop(t + 0.1); } }   // a missile is homing on you: a fast high two-tone hi-lo, through the gun bus so nothing squeezes it. Before 7 Dec 2026 it was a low falling sweep, lost under full throttle
    else if (n === 'laser') tone(1900 * (0.9 + Math.random() * 0.2), 240, 0.13, 0.05 * vol, 'sawtooth');
    else if (n === 'tracer') { thump(0.07, 0.25 * vol, 900); }
    else if (n === 'hitOut') tone(2600, 1800, 0.05, 0.05, 'square');
    else if (n === 'shieldHit') { tone(700, 1400, 0.25, 0.12, 'sine'); thump(0.08, 0.2, 2400); }
    else if (n === 'hitIn') { thump(0.25, 0.6, 500); tone(120, 50, 0.3, 0.3, 'triangle'); }
    else if (n === 'boom') { thump(1.6, 0.9 * vol, 260); tone(70, 30, 1.2, 0.4 * vol, 'triangle'); }
    else if (n === 'laneIn') tone(120, 1600, 1.6, 0.12, 'sawtooth'); else if (n === 'laneOut') tone(1400, 100, 1.4, 0.12, 'sawtooth'); };
  sound.chirp = (kind, str) => { const f = kind === 'S' ? 2300 : kind === 'W' ? 1900 : 2900; tone(f, f * 1.08, 0.07, 0.015 + 0.05 * str); };
  sound.update = (dt) => { const t = C.currentTime, sp = Math.min(1, (S.lane ? 520 : S.vel.length()) / 520);
    rg.gain.setTargetAtTime(paused ? 0 : (S.coast ? 0.05 : 0.12) + 0.2 * (S.coast ? 0 : S.thr) + (S.boosting ? 0.25 : 0), t, 0.2); rlp.frequency.setTargetAtTime(140 + 220 * (S.coast ? 0 : S.thr) + (S.boosting ? 300 : 0), t, 0.2);
    tg.gain.setTargetAtTime(paused ? 0 : 0.02 + 0.05 * (S.coast ? 0 : S.thr), t, 0.2); tur.frequency.setTargetAtTime(70 + 90 * (S.coast ? 0 : S.thr) + (S.boosting ? 60 : 0), t, 0.2);
    wg.gain.setTargetAtTime(paused ? 0 : 0.03 * S.cruise, t, 0.3); whine.frequency.setTargetAtTime(300 + 900 * S.cruise, t, 0.3);
    rsg.gain.setTargetAtTime(paused ? 0 : (S.lane ? 0.35 : 0.04 * sp), t, 0.3); };
  // ----- fighter bay ambience (7 Dec 2026). The bay holds air, so it carries sound: a hall echo over air handling, the PA, cart motors, clanks and tools.
  // Only heard inside the bay or docked; sound.bay() is called each frame with how many carts move and how many are working.
  const bayG = C.createGain(); bayG.gain.value = 0; bayG.connect(master); const hall = C.createGain(); hall.connect(bayG);
  { const wet = C.createGain(), wlp = C.createBiquadFilter(); wlp.type = 'lowpass'; wlp.frequency.value = 2200; wet.gain.value = 0.5; wlp.connect(wet); wet.connect(bayG);
    for (const [dt0, fb0] of [[0.13, 0.45], [0.23, 0.4], [0.37, 0.3]]) { const d = C.createDelay(1), fb = C.createGain(); d.delayTime.value = dt0; fb.gain.value = fb0; hall.connect(d); d.connect(fb); fb.connect(d); d.connect(wlp); } }
  { const hum = noise(), hlp = C.createBiquadFilter(), hg = C.createGain(); hlp.type = 'lowpass'; hlp.frequency.value = 110; hg.gain.value = 0.3; hum.connect(hlp); hlp.connect(hg); hg.connect(bayG);
    const mains = C.createOscillator(), mg = C.createGain(); mains.frequency.value = 60; mg.gain.value = 0.03; mains.connect(mg); mg.connect(bayG); mains.start(); }
  const motor = C.createOscillator(), mlp = C.createBiquadFilter(), motG = C.createGain(); motor.type = 'sawtooth'; motor.frequency.value = 140; mlp.type = 'lowpass'; mlp.frequency.value = 650; motG.gain.value = 0; motor.connect(mlp); mlp.connect(motG); motG.connect(hall); motor.start();
  const pan = () => { const p = C.createStereoPanner(); p.pan.value = Math.random() * 1.4 - 0.7; p.connect(hall); return p; };
  const nhit = (t, len, f, q, g0, out) => { const s = C.createBufferSource(); s.buffer = nb; const bp = C.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; const g = C.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(g0, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(bp); bp.connect(g); g.connect(out); s.start(t, Math.random() * 1.5); s.stop(t + len + 0.05); };
  const clank = () => { const out = pan(), t = C.currentTime, f = 300 + Math.random() * 700; nhit(t, 0.12, 1800 + Math.random() * 1500, 5, 0.18, out); tone(f, f * 0.97, 0.35, 0.05, 'triangle', out); if (Math.random() < 0.5) tone(f * 2.7, f * 2.6, 0.2, 0.025, 'square', out); };
  const tool = () => { const out = pan(), t = C.currentTime, k = Math.random();
    if (k < 0.4) { const n = 8 + (Math.random() * 10 | 0); for (let i = 0; i < n; i++) { nhit(t + i * 0.045, 0.03, 2600, 3, 0.12, out); } tone(120, 110, n * 0.045, 0.03, 'square', out); }   // impact wrench
    else if (k < 0.75) { for (let i = 0; i < 10; i++) nhit(t + i * 0.08, 0.012, 3800, 8, 0.1, out); }   // ratchet
    else nhit(t, 1.0 + Math.random(), 4200, 0.9, 0.05, out); };   // air hiss
  let milNow = false;
  const babble = () => { const ids = Object.keys(bufs).filter(id => LINES[id] && (milNow ? LINES[id].v === 'yehoshua' : /^ctl/.test(LINES[id].v)));   /* on Yehoshua her own deck voice */   /* Shilo's own controllers, slowed and muffled */ const pool = ids.length ? ids : Object.keys(bufs); if (!pool.length) return; const t = C.currentTime + 0.9, out = pan();
    if (milNow) { for (let i = 0; i < 3; i++) tone(880, 880, 0.12, 0.05, 'square', out, i * 0.18); } else { tone(660, 660, 0.3, 0.04, 'sine', out); setTimeout(() => tone(520, 520, 0.4, 0.04, 'sine', out), 330); }   // Yehoshua: three hard pips; Shilo: the two-note chime   // the PA chime, then a voice too muffled to make out
    for (const [rate, off] of [[0.9, 0], [0.84, 0.35]]) { const b = bufs[pool[(Math.random() * pool.length) | 0]]; const s = C.createBufferSource(); s.buffer = b; s.playbackRate.value = rate;
      const bp = C.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 650; bp.Q.value = 0.9; const lp2 = C.createBiquadFilter(); lp2.type = 'lowpass'; lp2.frequency.value = 850; const g = C.createGain(); g.gain.value = 0.55;
      s.connect(bp); bp.connect(lp2); lp2.connect(g); g.connect(out); s.start(t + off); s.stop(t + off + Math.min(3.5, b.duration)); } };
  const BAYT = { pa: 6, clank: 2, tool: 3 };
  // Yehoshua's deck klaxon (build AZ): a two-tone square horn, harder than anything on Shilo, when you are cleared, clamped and released
  sound.klaxon = (n = 3) => { const out = pan(); for (let i = 0; i < n; i++) { tone(420, 420, 0.32, 0.07, 'square', out, i * 0.7); tone(330, 330, 0.32, 0.07, 'square', out, i * 0.7 + 0.35); } };
  // the clamps closing: a deep metal slam with a ring after it
  sound.clamp = () => { const out = pan(), t = C.currentTime; nhit(t, 0.25, 600, 2, 0.4, out); tone(70, 45, 0.6, 0.18, 'triangle', out); tone(1240, 1210, 0.9, 0.03, 'sine', out); };
  // Yehoshua's blast doors running: a long low grind (heard outside the hangar too, through the hull and your own)
  sound.door = () => { tone(52, 46, 6.5, 0.09, 'sawtooth'); tone(104, 92, 6.5, 0.03, 'square'); };
  // Shilo's bay field: a falling crackle as it drops, a rising hum as it comes back
  sound.field = up => { tone(up ? 180 : 900, up ? 900 : 160, up ? 0.9 : 0.4, 0.035, 'sawtooth'); };
  sound.bay = (level, moving, work, dt, mil) => { milNow = !!mil; if (mil) { BAYT.clank = Math.min(BAYT.clank, 2.5); } const t = C.currentTime; bayG.gain.setTargetAtTime(paused ? 0 : level * 0.8, t, 0.6); motG.gain.setTargetAtTime(level * Math.min(2, moving) * 0.035, t, 0.3); motor.frequency.setTargetAtTime(120 + moving * 25, t, 0.4);
    if (!level || paused) return; if ((BAYT.pa -= dt) < 0) { BAYT.pa = 14 + Math.random() * 18; babble(); } if ((BAYT.clank -= dt) < 0) { BAYT.clank = 1.5 + Math.random() * 4; clank(); }
    if ((BAYT.tool -= dt) < 0) { BAYT.tool = work ? 0.8 + Math.random() * 1.8 : 6 + Math.random() * 7; tool(); } };
  // recorded radio voices: decoded once, each played from the direction of the ship or station that speaks it
  const bufs = {}, t0 = performance.now(); let pending = 0;
  const b64 = s => { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer; };
  for (const id of Object.keys(LINES)) { pending++;
    const get = VOICE_DATA[id] ? Promise.resolve(b64(VOICE_DATA[id])) : fetch('audio/' + id + '.mp3').then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); });
    get.then(ab => C.decodeAudioData(ab)).then(b => { bufs[id] = b; }).catch(e => log('voice ' + id + ': ' + e.message)).finally(() => pending--); }
  sound.waiting = id => !bufs[id] && pending > 0 && performance.now() - t0 < 6000;
  const _sp = new THREE.Vector3(), _sf = new THREE.Vector3(), _su = new THREE.Vector3(), _sq = new THREE.Quaternion(), TOWER = new THREE.Vector3(40, 640, 0);
  const speaker = v => v === 'ctlA' || v === 'ctlB' || v === 'exch' ? station.localToWorld(_sp.copy(TOWER)) : v.startsWith('zev') ? freighters[+v.slice(3) - 71].obj.getWorldPosition(_sp)
    : v === 'kinor' ? patrol[0].getWorldPosition(_sp) : v === 'benayahu' ? benayahu.getWorldPosition(_sp) : v === 'yoav' ? yoav.getWorldPosition(_sp) : v === 'yehoshua' ? yehoshua.getWorldPosition(_sp) : v === 'wing' && typeof PW !== 'undefined' && PW.e && !PW.e.gone ? _sp.copy(PW.e.obj.position) : null;
  const setP = (pn, p) => { if (pn.positionX) { pn.positionX.value = p.x; pn.positionY.value = p.y; pn.positionZ.value = p.z; } else pn.setPosition(p.x, p.y, p.z); };
  let live = null;
  // build BH: a line made in the page by the Kokoro engine (24 kHz mono) plays exactly like a recorded one
  sound.playPcm = (pcm, v) => { const b = C.createBuffer(1, pcm.length, 24000); b.copyToChannel(pcm, 0); return playBuf(b, v); };
  sound.play = (id, v) => { const b = bufs[id]; if (!b) return 0; return playBuf(b, v); };
  const playBuf = (b, v) => { const s = C.createBufferSource(); s.buffer = b; const g = C.createGain(); g.gain.value = 1.6;
    const pn = C.createPanner(); pn.panningModel = 'HRTF'; pn.distanceModel = 'linear'; pn.rolloffFactor = 0; pn.refDistance = 1;     // direction only; every voice arrives at radio level
    s.connect(g); if (v === 'warn') { g.gain.value = 1.4; g.connect(gunIn); s.start(); return b.duration; }   // the cockpit's warning voice: dry, centred, no radio filter, no delay
    if (v === 'pilot' || v === 'tutor') { g.connect(rbus); live = null; s.start(C.currentTime + 0.12); return b.duration + 0.12; }   // your own voice sits in the middle of your head
    g.connect(pn); pn.connect(rbus); live = { pn, v }; sound.radioSrc = s; const p = speaker(v); if (p) setP(pn, p); radioFx(g, p, b.duration); s.onended = () => { if (live && live.pn === pn) live = null; };
    s.start(C.currentTime + 0.12); return b.duration + 0.12; };
  // build BJ (Tov 12 Dec: "radio traffic with a bit of static; more distant transmissions fainter, with more noise"): each line gets hiss under it and a few
  // crackles; both grow, and the voice drops and fades in and out, with the speaker's distance on a log scale between RADIO_FX.near and RADIO_FX.far.
  const radioFx = (g, p, dur) => { const F = RADIO_FX, d = p ? p.distanceTo(S.pos) : F.near, f = clamp(Math.log(Math.max(d, F.near) / F.near) / Math.log(F.far / F.near), 0, 1), t = C.currentTime + 0.12, end = t + dur;
    g.gain.value = 1.6 * (1 - F.voiceDrop * f);
    if (f > 0.25) { const lfo = C.createOscillator(), lg = C.createGain(); lfo.frequency.value = 0.4 + Math.random() * 0.8; lg.gain.value = 1.6 * F.fadeDepth * f; lfo.connect(lg); lg.connect(g.gain); lfo.start(t); lfo.stop(end + 0.1); }
    const h = C.createBufferSource(); h.buffer = nb; h.loop = true; const hb = C.createBiquadFilter(); hb.type = 'bandpass'; hb.frequency.value = 1800; hb.Q.value = 0.5; const hg = C.createGain(), a = F.hiss + F.hissFar * f;
    hg.gain.setValueAtTime(0.0001, t - 0.05); hg.gain.exponentialRampToValueAtTime(a, t + 0.03); hg.gain.setValueAtTime(a, end); hg.gain.exponentialRampToValueAtTime(0.0001, end + 0.15);
    h.connect(hb); hb.connect(hg); hg.connect(rbus); h.start(t - 0.05, Math.random() * 1.5); h.stop(end + 0.2);
    const n = Math.round(dur * (F.crackle + F.crackleFar * f)); for (let i = 0; i < n; i++) { const c = C.createBufferSource(); c.buffer = nb; const cg = C.createGain(), ct = t + Math.random() * dur, cl = 0.01 + Math.random() * 0.04, ca = (0.05 + 0.25 * f) * (0.5 + Math.random());
      cg.gain.setValueAtTime(ca, ct); cg.gain.exponentialRampToValueAtTime(0.001, ct + cl); c.connect(cg); cg.connect(rbus); c.start(ct, Math.random() * 1.5); c.stop(ct + cl + 0.02); }
    sound.lastFx = { d: Math.round(d), f: +f.toFixed(2), hiss: +a.toFixed(3), crackles: n }; };
  sound.listen = () => { const L = C.listener; camera.getWorldPosition(_sp); camera.getWorldQuaternion(_sq); _sf.set(0, 0, -1).applyQuaternion(_sq); _su.set(0, 1, 0).applyQuaternion(_sq);
    if (L.positionX) { L.positionX.value = _sp.x; L.positionY.value = _sp.y; L.positionZ.value = _sp.z; L.forwardX.value = _sf.x; L.forwardY.value = _sf.y; L.forwardZ.value = _sf.z; L.upX.value = _su.x; L.upY.value = _su.y; L.upZ.value = _su.z; }
    else { L.setPosition(_sp.x, _sp.y, _sp.z); L.setOrientation(_sf.x, _sf.y, _sf.z, _su.x, _su.y, _su.z); }
    if (live) { const p = speaker(live.v); if (p) setP(live.pn, p); } };
  log('audio started');
} catch (e) { log('audio failed: ' + e.message); } }
