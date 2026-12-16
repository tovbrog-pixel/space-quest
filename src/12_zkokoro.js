// ===== KOKORO VOICES IN THE PAGE (build BH, 12 Dec 2026) =====
// Tov, 12 Dec, after the first live AI radio test: "any way to make the voice more human?" He picked Kokoro in the page: the live AI lines are now spoken
// by the same Kokoro voices that recorded the radio (tools/voices.py), and they go through the radio filter and come from the speaker's direction like
// every recorded line. Edge's natural voices stay as the fallback until the pack is loaded, or if a line takes too long to make.
// The engine: Kokoro 82M (int8 ONNX) on onnxruntime-web, single thread, in a worker so the frame rate holds while it speaks; espeak-ng (wasm) turns the
// words into phonemes, with the same hand-written Hebrew phonemes as the recorded lines. Everything comes from one file, Shofar voices.pack (110 MB, built
// by tools/voicepack.py), picked once on the start page and kept in the browser's storage, like the Whisper model.
const KK = { state: 'none', workers: [], q: [], err: '', job: 0, cb: {}, ms: [], meta: null, cache: new Map(), pend: new Map(), shared: 0, hits: 0, warm: [], warmN: 0, warmDone: 0 };
const KK_WORKER = `
let ORT, phon, sess, V, vocab, ipa, pat, meta;
const PUNCT = /(\\s*[;:,.!?\\u2014\\u2026"()]+\\s*)+/g;
async function espeak(text, lang) { const out = await phon.phonemize(text, lang); return out.join(' '); }
async function phonemes(text, lang) {
  // the Hebrew words first, by hand; then punctuation kept as it is; the rest through espeak-ng
  const segs = []; let pos = 0; for (const m of text.matchAll(pat)) { if (m.index > pos) segs.push([0, text.slice(pos, m.index)]); segs.push([1, ipa[m[1]]]); pos = m.index + m[0].length; } if (pos < text.length) segs.push([0, text.slice(pos)]);
  let s = ''; for (const [isIpa, t] of segs) { if (isIpa) { s += t; continue; } let p = 0; for (const m of t.matchAll(PUNCT)) { if (m.index > p) s += await espeak(t.slice(p, m.index), lang); s += m[0]; p = m.index + m[0].length; } if (p < t.length) s += await espeak(t.slice(p), lang); }
  s = s.replace(/\u02b2/g, 'j').replace(/r/g, '\\u0279').replace(/x/g, 'k').replace(/\\u026c/g, 'l').replace(/ z(?=[;:,.!?\\u2014\\u2026" ]|$)/g, 'z');
  if (lang === 'en-us') s = s.replace(/(?<=n\\u02c8a\\u026a)ti(?!\\u02d0)/g, 'di');
  return s.trim(); }
async function say(text, spk, speed) { const v = meta[spk]; const ph = await phonemes(text, v.lang); const ids = []; for (const c of ph) { const i = vocab[c]; if (i !== undefined) ids.push(i); }
  const out = []; for (let a = 0; a < ids.length; a += 500) { const part = ids.slice(a, a + 500), n = part.length, row = Math.min(n, 509);
    const style = new Float32Array(V.buffer, V.byteOffset + (v.i * 510 + row) * 256 * 4, 256);
    const feeds = { tokens: new ORT.Tensor('int64', BigInt64Array.from([0, ...part, 0].map(BigInt)), [1, n + 2]), style: new ORT.Tensor('float32', style.slice(), [1, 256]), speed: new ORT.Tensor('float32', [speed], [1]) };
    const r = await sess.run(feeds); out.push(r.audio.data); }
  const pad0 = Math.round(24000 * 0.08), pad1 = Math.round(24000 * 0.12), len = out.reduce((s, a) => s + a.length, 0), pcm = new Float32Array(pad0 + len + pad1); let o = pad0; for (const a of out) { pcm.set(a, o); o += a.length; }
  return { pcm, ph }; }
onmessage = async e => { const d = e.data;
  try {
    if (d.kind === 'init') { const st = m => postMessage({ kind: 'step', m }); st('start'); ORT = self.ort; self.__ortWasm = d.wasm; st('ort'); phon = await self.__phon; st('phonemizer'); ORT.env.wasm.numThreads = 1; ORT.env.wasm.proxy = false;
      sess = await ORT.InferenceSession.create(new Uint8Array(d.model), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
      st('model'); V = new Float32Array(d.voices); vocab = d.vocab; ipa = d.ipa; meta = d.meta;
      pat = new RegExp("(?<![\\\\w'])(" + Object.keys(ipa).sort((a, b) => b.length - a.length).map(w => w.replace(/[.*+?^\${}()|[\\]\\\\]/g, '\\\\$&')).join('|') + ")(?![\\\\w-])", 'g');
      const t0 = performance.now(); st('ph ' + await phonemes('Shilo Control, kibalti.', 'en-us')); await say('Shilo Control, kibalti.', 'ctlA', 1.08); postMessage({ kind: 'init', ok: true, warm: Math.round(performance.now() - t0) }); return; }
    if (d.kind === 'say') { const t0 = performance.now(), r = await say(d.text, d.spk, d.speed || 1.08); postMessage({ kind: 'say', job: d.job, pcm: r.pcm, ph: r.ph, ms: Math.round(performance.now() - t0) }, [r.pcm.buffer]); } }
  catch (err) { postMessage({ kind: d.kind, job: d.job, err: String(err && err.message || err) }); } };`;
function kkDb(mode, fn) { return new Promise(res => { let r; try { r = indexedDB.open('shofarKokoro', 1); } catch (e) { return res(null); }
  r.onupgradeneeded = () => r.result.createObjectStore('m'); r.onerror = () => res(null);
  r.onsuccess = () => { try { const tx = r.result.transaction('m', mode), q = fn(tx.objectStore('m')); tx.oncomplete = () => res(q && q.result); tx.onerror = () => res(null); } catch (e) { res(null); } }; }); }
function kkParse(buf) { const u = new Uint8Array(buf), magic = new TextDecoder().decode(u.subarray(0, 10)); if (magic !== 'SHOFARVP1\n') throw new Error('this file is not a Shofar voice pack');
  const hl = new DataView(buf).getUint32(10, true), hdr = JSON.parse(new TextDecoder().decode(u.subarray(14, 14 + hl))), base = 14 + hl, part = n => buf.slice(base + hdr.parts[n][0], base + hdr.parts[n][0] + hdr.parts[n][1]);
  return { hdr, part }; }
// Two engines, each in its own worker on its own core. A line is cut into sentences and the sentences are made side by side, so a two-sentence answer
// takes about as long as its longer sentence. Shilo Control's answers to you go ahead of background chatter in the queue.
const KK_N = 2;
async function kkStart(buf, from) { KK.state = 'loading'; KK.err = ''; kkStatus();
  try { const { hdr, part } = kkParse(buf); KK.meta = hdr.voices; if (hdr.v < 4) throw new Error('old voice pack, build it again');
    (KK.workers || []).forEach(x => x.w.terminate()); KK.workers = []; KK.q = []; KK.cb = {}; KK.pend.clear(); let up = 0;
    const src = URL.createObjectURL(new Blob([part('ort'), '\n', part('phon'), '\n', KK_WORKER], { type: 'text/javascript' }));   /* one classic worker holding all three scripts: from file:// the browser refuses module workers, import() and importScripts of blob URLs */
    for (let i = 0; i < KK_N; i++) { const w = new Worker(src), x = { w, busy: false, ok: false }; KK.workers.push(x);
      w.onmessage = e => { const d = e.data;
        if (d.kind === 'init') { if (d.ok && !d.err) { x.ok = true; up++; if (up === 1) { KK.state = 'ready'; setTimeout(() => kkWarm([]), 500); log('kokoro voices: ready (' + from + '), first line made in ' + (d.warm / 1000).toFixed(1) + ' s'); kkStatus(); } else { log('kokoro voices: engine ' + (i + 1) + ' ready'); kkStatus(); } kkNext(); }
          else if (!up && KK.workers.every(y => !y.ok)) { KK.state = 'failed'; KK.err = d.err || 'the engine did not start'; log('kokoro voices: failed: ' + KK.err); kkStatus(); } return; }
        if (d.kind === 'step') return;
        x.busy = false; const cb = KK.cb[d.job]; delete KK.cb[d.job]; if (cb) cb(d); kkNext(); };
      w.onerror = e => { x.ok = false; log('kokoro voices: engine ' + (i + 1) + ' error ' + (e.message || '')); if (!KK.workers.some(y => y.ok)) { KK.state = 'failed'; KK.err = e.message || 'worker error'; kkStatus(); } };
      const wasm = part('wasm'), model = part('model'), voices = part('voices');
      w.postMessage({ kind: 'init', wasm, model, voices, vocab: hdr.vocab, ipa: hdr.ipa, meta: hdr.voices }, [wasm, model, voices]); }
  } catch (e) { KK.state = 'failed'; KK.err = e.message; log('kokoro voices: ' + e.message); kkStatus(); } }
// BL (BK flight: a line took a median 7.3 s to make, Shilo's replies 13.2 s, because replies waited behind chatter pieces on both engines):
// engine 1 makes only replies to the pilot; the other engines make chatter, and warm-up pieces when nothing else waits. Every piece made is kept
// (KK.cache), and the wingman's fixed acknowledgements are made once at start (kkWarm), so "Two, kibalti." plays with no wait at all.
function kkNext() { const W = KK.workers || [], many = W.filter(x => x.ok).length > 1;
  for (let i = 0; i < W.length; i++) { const x = W[i]; if (!x.ok || x.busy || !KK.q.length) continue;
    let k = KK.q.findIndex(y => y.first); if (k < 0 && !(many && i === 0)) { k = KK.q.findIndex(y => !y.warm); if (k < 0) k = 0; } if (k < 0) continue;
    const j = KK.q.splice(k, 1)[0]; x.busy = true; x.w.postMessage({ kind: 'say', job: j.job, text: j.text, spk: j.spk }); } }
/* BY (BX screen flight: 24 of 30 chatter lines fell back to the Edge voice): a line made ahead and then asked for again at its turn was queued a second time,
   so every chatter line cost the engine double. A piece still being made is now shared (KK.pend), and a reply that asks for one moves it to the front. */
function kkPiece(text, spk, first) { const key = spk + '|' + text, hit = KK.cache.get(key); if (hit) { KK.hits++; return Promise.resolve(hit); }
  const pd = KK.pend.get(key); if (pd) { KK.shared++; if (first && first !== 'warm') { const k = KK.q.indexOf(pd.j); if (k >= 0) { KK.q.splice(k, 1); pd.j.first = true; pd.j.warm = false; const i = KK.q.findIndex(y => !y.first); KK.q.splice(i < 0 ? KK.q.length : i, 0, pd.j); kkNext(); } }
    else if (!first && pd.j.warm) { const k = KK.q.indexOf(pd.j); if (k >= 0) { KK.q.splice(k, 1); pd.j.warm = false; const i = KK.q.findIndex(y => y.warm); KK.q.splice(i < 0 ? KK.q.length : i, 0, pd.j); } } return pd.p; }
  let jRef = null; const pr = new Promise(res0 => { const job = ++KK.job, res = p => { KK.pend.delete(key); if (p) { KK.cache.set(key, p); if (KK.cache.size > 400) KK.cache.delete(KK.cache.keys().next().value); } res0(p); };
  KK.cb[job] = d => { if (d.err) { log('kokoro voices: ' + d.err); res(null); return; } KK.ms.push(d.ms); if (KK.ms.length > 30) KK.ms.shift(); res(d.pcm); };
  const j = { job, text, spk, key, res }; jRef = j; if (first === 'warm') { j.warm = true; KK.q.push(j); } else if (first) { const k = KK.q.findIndex(y => !y.first); j.first = true; KK.q.splice(k < 0 ? KK.q.length : k, 0, j); } else { const k = KK.q.findIndex(y => y.warm); KK.q.splice(k < 0 ? KK.q.length : k, 0, j); } }); KK.pend.set(key, { p: pr, j: jRef }); kkNext(); return pr; }
// chatter that will never be aired (its batch was dropped): its pieces still waiting in the queue are taken out
function kkForget(text, spk) { spk = kkSpk(spk); let n = 0; for (let i = KK.q.length - 1; i >= 0; i--) { const j = KK.q[i]; if (j.spk === spk && !j.first && !j.warm && text.includes(j.text)) { KK.q.splice(i, 1); delete KK.cb[j.job]; j.res(null); n++; } } return n; }
const kkSpk = spk => (KK.meta && !KK.meta[spk] && KK_ALIAS[spk]) ? KK_ALIAS[spk] : spk;
// a reply is cut at sentence ends and at commas into short pieces (10 letters or more), each made on its own, so the first words can go on the air
// while the rest is still being made
function kkCut(text) { const parts = []; for (const p of text.match(/[^.!?,;]+[.!?,;]*["']?\s*|[.!?,;]+/g) || [text]) { const t = p.trim(); if (!t) continue; const L = parts.length && parts[parts.length - 1];
    if (L && (L.length < 10 || (t.length < 10 && /[,;]$/.test(L)) || (/[,;]$/.test(L) && L.length < 22))) parts[parts.length - 1] += ' ' + t; else parts.push(t); }
  if (parts.length > 1 && parts[parts.length - 1].length < 6) { const t = parts.pop(); parts[parts.length - 1] += ' ' + t; } return parts; }
function kkStream(text, spk) { spk = kkSpk(spk); if (KK.state !== 'ready' || !KK.meta || !KK.meta[spk]) return null; return kkCut(text).map(t => kkPiece(t, spk, true)); }
function kkWarm(list) { KK.warm = KK.warm.concat(list); if (KK.state !== 'ready') return; const L = KK.warm; KK.warm = []; let n = 0; const t0 = performance.now();
  const all = []; for (const [spk0, text] of L) { const spk = kkSpk(spk0); if (!KK.meta[spk]) continue; for (const t of kkCut(text)) { if (/\{t\}/.test(t) || KK.cache.has(spk + '|' + t)) continue; n++; all.push(kkPiece(t, spk, 'warm').then(x => { KK.warmDone++; kkStatus(); return x; })); } }
  KK.warmN += n; kkStatus();
  if (n) Promise.all(all).then(() => log('kokoro voices: ' + n + ' fixed acknowledgements made ahead in ' + ((performance.now() - t0) / 1000).toFixed(0) + ' s; they now play with no wait')); }
// Make one line. Resolves to a Float32Array at 24 kHz, or null if the engine is not ready or a piece fails. first: an answer to the pilot, made before chatter.
const KK_ALIAS = { wing: 'exch' };   /* build BI: two borrows the exchange voice until a pack holds his own */
async function kkSay(text, spk, first) { spk = kkSpk(spk); if (KK.state !== 'ready' || !KK.meta || !KK.meta[spk]) return null;
  const parts = []; for (const p of text.match(/[^.!?]+[.!?]*["']?\s*|[.!?]+/g) || [text]) { const t = p.trim(); if (!t) continue; if (parts.length && (parts[parts.length - 1].length < 14 || t.length < 8)) parts[parts.length - 1] += ' ' + t; else parts.push(t); }
  const pcs = await Promise.all(parts.map(t => kkPiece(t, spk, first))); if (pcs.some(x => !x)) return null;
  const pcm = new Float32Array(pcs.reduce((a, x) => a + x.length, 0)); let o = 0; for (const x of pcs) { pcm.set(x, o); o += x.length; } return pcm; }
function kkPick() { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.pack';
  inp.onchange = async () => { const f = inp.files[0]; if (!f) return; const buf = await f.arrayBuffer(); log('kokoro voices: pack picked, ' + f.name + ', ' + (buf.byteLength / 1e6).toFixed(0) + ' MB');
    try { kkParse(buf); } catch (e) { KK.state = 'failed'; KK.err = e.message; kkStatus(); return; }
    const saved = await kkDb('readwrite', s => s.put(buf.slice(0), 'pack')); if (saved === null) log('kokoro voices: could not keep the pack in the browser, pick it again next time');
    kkStart(buf, f.name); };
  inp.click(); }
async function kkBoot() { const m = await kkDb('readonly', s => s.get('pack')); if (m && m.byteLength) kkStart(m, 'kept pack, ' + (m.byteLength / 1e6).toFixed(0) + ' MB'); else { log('kokoro voices: no pack kept in this browser; AI lines use Edge voices, with no static. Load "Shofar voices.pack" on the start page'); kkStatus(); } }
/* BM (Tov 12 Dec: "show status of the voice pack load"): pack, engines and the stock answers made ahead, so he knows when to enter VR */
function kkAllUp() { return KK.state === 'ready' && KK.workers.filter(x => x.ok).length >= KK_N && KK.warmN > 0 && KK.warmDone >= KK.warmN; }
function kkReadyText() { const up = KK.workers.filter(x => x.ok).length, w = KK.warmN ? KK.warmDone + ' of ' + KK.warmN : 'waiting';
  if (kkAllUp()) { if (!KK.allSaid) { KK.allSaid = true; log('kokoro voices: all up, ' + up + ' engines, ' + KK.warmDone + ' stock answers made'); } return 'Voice pack: READY FOR VR. Pack loaded, engines ' + up + ' of ' + KK_N + ' up, stock answers ' + w + ' made.'; }
  return 'Voice pack: loaded, engines ' + up + ' of ' + KK_N + ' up, stock answers ' + w + ' made. You can fly now; Shofar Two answers at once when all are made.'; }
function kkStatus() { const el = $('kkstat'); if (!el) return; const avg = KK.ms.length ? ' Last lines took ' + (KK.ms.reduce((a, b) => a + b, 0) / KK.ms.length / 1000).toFixed(1) + ' s each to make.' : '';
  el.textContent = { none: 'Kokoro voices: no pack yet. Click Load voice pack and pick "Shofar voices.pack" in Downloads\\Shofar\\Tools. Until then Edge voices speak the AI lines.',
    loading: 'Voice pack: loading, engines 0 of ' + KK_N + ' up. Wait before entering VR.', ready: kkReadyText() + avg,
    failed: 'Kokoro voices: failed (' + KK.err + '). Edge voices speak the AI lines.' }[KK.state];
  el.style.color = KK.state === 'ready' ? (kkAllUp() ? '#9fe0a0' : '#e0c070') : KK.state === 'failed' ? '#ff8a7a' : '#e0c070'; }
{ const st = $('aistat'); if (st) { const d = document.createElement('div'); d.style.cssText = 'margin-top:6px;font:13px Inter,sans-serif'; d.innerHTML = '<button id="kkload">Load voice pack</button> <span id="kkstat"></span>'; st.after(d);
    $('kkload').onclick = e => { e.preventDefault(); kkPick(); }; } kkBoot(); }
if (Q.has('debug')) window.__kk = { KK, start: (buf, from) => kkStart(buf, from || 'test'), say: async (t, s) => { const p = await kkSay(t, s); return p && { n: p.length, peak: p.reduce((m, x) => Math.max(m, Math.abs(x)), 0) }; },
  pcm: async (t, s) => { const p = await kkSay(t, s); if (!p) return null; const i = new Int16Array(p.length); for (let k = 0; k < p.length; k++) i[k] = Math.max(-32767, Math.min(32767, p[k] * 32767)); let b = ''; const u = new Uint8Array(i.buffer); for (let k = 0; k < u.length; k += 8192) b += String.fromCharCode.apply(null, u.subarray(k, k + 8192)); return btoa(b); } };
/* BL: each acknowledgement opens with a fixed sentence. Those are made once when the voice pack is ready, so he answers the instant the order is read */
kkWarm(Object.entries(PW_ACK).flatMap(([k, L]) => L.map(x => [k === 'launch' ? 'ctlA' : 'wing', x])).concat([['wing', 'Two, stand by.'], ['ctlA', 'Shofar One, Shilo Control, go ahead.'], ['ctlA', 'Shofar One, Shilo Control.']]));
