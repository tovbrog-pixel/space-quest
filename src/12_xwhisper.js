// ===== WHISPER VOICE COMMANDS (build AV) =====
// On 10 Dec 2026 Edge's online recogniser heard 0 of 17 commands on the first voice flight, and on the AU flight it heard "I want to" for "Track nearest friendly"
// with the headset mic as the Windows default. Whisper base.en heard every clip from both flights correctly. So the X press now runs Whisper inside the page:
// whisper.cpp compiled to WebAssembly (12_xwhisper_wasm.js, built by tools/whisper-wasm/build.sh), run in a worker so the frame rate does not drop while it thinks.
// It works offline. The model (ggml-base.en-q5_1.bin, 60 MB, in Downloads\Shofar\Tools) is picked once on the start screen and kept in the browser's storage.
// Whisper hears the press as soon as X is released (plus 0.35 s for the last word), so a command lands about 1 to 2 s after you let go. Edge's recogniser stays as the fallback until the model is loaded.
const WH = { state: 'none', worker: null, err: '', ms: 0, n: 0, job: 0, cb: {} };
// BK (Tov 12 Dec: "a better job of recognizing shofar"): the hint never held the word Shofar, so Whisper spelled what it heard ("so far two", "show far 2").
// With it in the hint, 18 of 28 synthetic test calls came back spelled Shofar against 0 of 28 before; the sound-alike list in 12_zcrew.js (PW_SOUND) catches the rest.
const WH_PROMPT = 'Computer, radar on. Shilo Control, Shofar One, request docking. Shofar Two, join on me. Shofar Two, cover me. Track nearest threat. Jam link. Comms on. Radar passive. Yerushalayim Approach. Open guide. Activate jammer. Show hostile. Tick row 4.';
const WH_WORKER = `
let mem, ex; const dec = new TextDecoder();
const W = { fd_close: () => 0, fd_fdstat_get: () => 0, fd_seek: () => 0, sched_yield: () => 0, proc_exit: c => { throw new Error('exit ' + c); },
  environ_get: () => 0, environ_sizes_get: (a, b) => { const v = new DataView(mem.buffer); v.setUint32(a, 0, true); v.setUint32(b, 0, true); return 0; },
  clock_time_get: (id, p, out) => { new DataView(mem.buffer).setBigUint64(out, BigInt(Math.round(performance.now() * 1e6)), true); return 0; },
  fd_write: (fd, iov, n, out) => { const v = new DataView(mem.buffer); let t = 0; for (let i = 0; i < n; i++) t += v.getUint32(iov + 8 * i + 4, true); v.setUint32(out, t, true); return 0; } };
function put(bytes) { const p = ex.sw_alloc(bytes.length); new Uint8Array(mem.buffer, p, bytes.length).set(bytes); return p; }
onmessage = async e => { const d = e.data;
  try {
    if (d.kind === 'init') { const { instance } = await WebAssembly.instantiate(d.wasm, { wasi_snapshot_preview1: W }); ex = instance.exports; mem = ex.memory; ex._initialize();
      const m = new Uint8Array(d.model), p = put(m), ok = ex.sw_init(p, m.length); ex.sw_free(p); postMessage({ kind: 'init', ok: !!ok }); return; }
    if (d.kind === 'run') { const t0 = performance.now(); let f = d.pcm;
      if (d.rate && d.rate !== 16000) { const r = d.rate / 16000, n = Math.floor(f.length / r), o = new Float32Array(n);   /* box filter then pick: enough for speech */
        for (let i = 0; i < n; i++) { const a0 = Math.floor(i * r), a1 = Math.max(a0 + 1, Math.floor((i + 1) * r)); let s = 0; for (let j = a0; j < a1; j++) s += f[j]; o[i] = s / (a1 - a0); } f = o; }
      const pcm = new Uint8Array(f.buffer, f.byteOffset, f.byteLength), a = put(pcm), pr = put(new TextEncoder().encode(d.prompt + '\\0'));
      const ctx = Math.min(1500, Math.max(256, Math.ceil(f.length / 16000 * 50) + 64)), r = ex.sw_run(a, f.length, ctx, pr, d.maxTok === 0 ? 0 : (d.maxTok || Math.max(12, Math.ceil(f.length / 16000 * 4.5) + 6))), u =   /* build BJ: the token limit grows with the clip (it was 12 for every press, which cut a long sentence to Shilo after about nine words) */ new Uint8Array(mem.buffer); let z = r; while (u[z]) z++; const text = dec.decode(u.slice(r, z)); ex.sw_free(a); ex.sw_free(pr);
      postMessage({ kind: 'run', job: d.job, text, ms: Math.round(performance.now() - t0) }); } }
  catch (err) { postMessage({ kind: d.kind, job: d.job, err: String(err && err.message || err) }); } };`;
function whDb(mode, fn) { return new Promise(res => { let r; try { r = indexedDB.open('shofarWhisper', 1); } catch (e) { return res(null); }
  r.onupgradeneeded = () => r.result.createObjectStore('m'); r.onerror = () => res(null);
  r.onsuccess = () => { try { const tx = r.result.transaction('m', mode), q = fn(tx.objectStore('m')); tx.oncomplete = () => res(q && q.result); tx.onerror = () => res(null); } catch (e) { res(null); } }; }); }
async function whStart(model, from) {
  WH.state = 'loading'; WH.err = ''; whStatus();
  try { const bin = atob(WH_WASM_B64), wasm = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) wasm[i] = bin.charCodeAt(i);
    if (WH.worker) WH.worker.terminate();
    const w = new Worker(URL.createObjectURL(new Blob([WH_WORKER], { type: 'text/javascript' }))); WH.worker = w;
    w.onmessage = e => { const d = e.data;
      if (d.kind === 'init') { WH.state = d.ok && !d.err ? 'ready' : 'failed'; WH.err = d.err || (d.ok ? '' : 'the model did not load'); log('whisper: ' + (WH.state === 'ready' ? 'ready (' + from + ')' : 'failed: ' + WH.err)); whStatus(); return; }
      const cb = WH.cb[d.job]; delete WH.cb[d.job]; if (cb) cb(d); };
    w.onerror = e => { WH.state = 'failed'; WH.err = e.message || 'worker error'; log('whisper: worker error ' + WH.err); whStatus(); };
    w.postMessage({ kind: 'init', wasm: wasm.buffer, model }, [wasm.buffer]);
  } catch (e) { WH.state = 'failed'; WH.err = e.message; log('whisper: ' + e.message); whStatus(); } }
// The start screen asks for the model file once; after that it comes from the browser's storage.
function whPick() { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.bin';
  inp.onchange = async () => { const f = inp.files[0]; if (!f) return; const buf = await f.arrayBuffer(); log('whisper: model picked, ' + f.name + ', ' + (buf.byteLength / 1e6).toFixed(0) + ' MB');
    const saved = await whDb('readwrite', s => s.put(buf.slice(0), 'model')); if (saved === null) log('whisper: could not keep the model in the browser, pick it again next time');
    whStart(buf, f.name); };
  inp.click(); }
async function whBoot() { const m = await whDb('readonly', s => s.get('model')); if (m && m.byteLength) whStart(m, 'kept model, ' + (m.byteLength / 1e6).toFixed(0) + ' MB'); else whStatus(); }
function whStatus() { const el = $('whstat'); if (!el) return;
  const t = { none: 'Whisper: no model yet. Click Load Whisper model and pick ggml-base.en-q5_1.bin in Downloads\\Shofar\\Tools. Until then the browser\'s recogniser listens.',
    loading: 'Whisper: loading the model...', ready: 'Whisper: ready, works offline. Commands land about 1 to 2 s after you let go of X.',
    failed: 'Whisper: failed (' + WH.err + '). The browser\'s recogniser listens instead.' }[WH.state];
  el.textContent = t; el.style.color = WH.state === 'ready' ? '#9fe0a0' : WH.state === 'failed' ? '#ff8a7a' : '#e0c070'; }
// Whisper sometimes repeats a short clip ("jam link jam link jam"). Keep the first copy.
function whDedupe(t) { const w = t.trim().split(/\s+/), k = x => x.toLowerCase().replace(/[^a-z0-9]/g, '');
  for (let p = 1; p <= w.length / 2; p++) { let rep = true; for (let i = p; i < w.length && rep; i++) { const a = k(w[i]), b = k(w[i % p]); if (a !== b && !(i === w.length - 1 && a && b.startsWith(a))) rep = false; }   /* the last copy is often cut short: "jammer on jammer on jam" */ if (rep) return w.slice(0, p).join(' '); }
  return t.trim(); }
// The mic is tapped straight from the open voice-note stream while X is held, so Whisper starts the moment the press ends (plus a short tail for the last word).
const WHC = { ctx: null, node: null, on: false, buf: [], rate: 48000 };
function whCapInit() { if (WHC.node || !VOICE.stream) return; try {
  const ac = sound.ctx || new AudioContext(); WHC.ctx = ac; WHC.rate = ac.sampleRate;
  const src = ac.createMediaStreamSource(VOICE.stream), sp = ac.createScriptProcessor(4096, 1, 1), mute = ac.createGain(); mute.gain.value = 0;
  sp.onaudioprocess = e => { if (WHC.on) WHC.buf.push(new Float32Array(e.inputBuffer.getChannelData(0))); };
  src.connect(sp); sp.connect(mute); mute.connect(ac.destination); WHC.node = sp; WHC.src = src; WHC.stream = VOICE.stream; log('whisper: listening to ' + VOICE.mic + ' at ' + WHC.rate + ' Hz');
} catch (e) { log('whisper: could not tap the microphone: ' + e.message); } }
// Each job carries its own press number and log fields: on 10 Dec a 12 s note was still being heard when the next press began, and its words were logged under the next press.
function whRun(id, pcm, rate, fin, ev0) { const ev = ev0 || VC.ev;
  const job = ++WH.job; WH.cb[job] = d => { let segs = [], err = '';
    if (d.err) { err = d.err; log('whisper: ' + d.err); } else { WH.ms = d.ms; WH.n++; const t = whDedupe(d.text); if (t) { segs = [[t]]; ev.n = 1; } }
    if (VC.wh === id) VC.wh = 0; whFin(id, ev, segs, err, fin); };
  WH.worker.postMessage({ kind: 'run', job, pcm, rate, prompt: WH_PROMPT }, [pcm.buffer]); }
function whFin(id, ev, segs, err, fin) { const tok = {}; VC.rec = tok; VC.id = id; VC.ev = ev; VC.segs = segs; VC.err = err; VC.done = false; fin(tok); }
// ----- on the X press: hold the instructor while speaking, run Whisper the moment the press ends -----
{ const begin = vcBegin, end = vcEnd, fin = vcFinish;
  vcBegin = function (id) { if (WH.state !== 'ready') return begin(id); if (!VC.on || !VOICE.stream) return;
    if (WHC.stream !== VOICE.stream) { WHC.node = null; } whCapInit(); if (WHC.ctx && WHC.ctx.state === 'suspended') WHC.ctx.resume();
    vcHold(true); VC.wh = id; VC.id = id; VC.out[id] = 'wait'; VC.done = false; VC.err = ''; VC.ev = { track: 'whisper', audio: true, sound: true, speech: true, n: 0, rel: 0 }; WHC.buf = []; WHC.on = true; };
  vcEnd = function () { if (!VC.wh) return end(); const id = VC.wh, ev = VC.ev; if (VC.ev) VC.ev.rel = performance.now();
    setTimeout(() => { WHC.on = false; vcHold(false); const n = WHC.buf.reduce((a, c) => a + c.length, 0), pcm = new Float32Array(n); let o = 0; for (const c of WHC.buf) { pcm.set(c, o); o += c.length; } WHC.buf = [];
      if (n < WHC.rate * 0.3 || n > WHC.rate * 6.5) { if (n > WHC.rate * 6.5) { log('VOICE ' + id + ': longer than 6 s, kept as a voice note; Whisper writes its words into the log'); whLong(id, pcm, WHC.rate, 'note'); } VC.wh = 0; whFin(id, ev, [], '', fin); return; }   /* commands are short; a long press is a note */
      whRun(id, pcm, WHC.rate, fin, ev); }, 350); }; }
// debug hook for the headless test: feed a recorded clip through the X-press path
window.__wh = { press(id) { VC.on = true; vcBegin(id); setTimeout(vcEnd, 1500); }, dbg: () => ({ wh: VC.wh, on: WHC.on, buf: WHC.buf.length, ctx: WHC.ctx && WHC.ctx.state, held: VC.held, rec: !!VC.rec, done: VC.done }), st: () => ({ state: WH.state, err: WH.err, ms: WH.ms }), log: re => LOG.filter(l => re.test(l)).join('\n'), dedupe: whDedupe,
  clip(id, b64) { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    VC.on = true; VC.id = id; VC.out[id] = 'wait'; VC.done = false; VC.err = ''; VC.ev = { track: 'whisper', audio: true, sound: true, speech: true, n: 0, rel: performance.now() };
    new OfflineAudioContext(1, 16000, 16000).decodeAudioData(u.buffer).then(ab => { VC.wh = id; whRun(id, new Float32Array(ab.getChannelData(0)), 16000, vcFinish); }); } };
