// ===== HANDS-FREE VOICE (build BJ, 12 Dec 2026) =====
// Tov, 12 Dec: "could we do away with the X press and have an activation word?" With the start-page tick on, the game listens all the time:
// it cuts your speech at each pause and hands each phrase to Whisper. Only a phrase that opens with the wake word or a station name does anything:
//   "Computer, radar on"            a cockpit command (the wake word is stripped, then the normal grammar runs)
//   "Computer" ... "radar on"       the wake word alone arms the next phrase for 5 s
//   "Shilo Control, ..." / "Two, ..." / "Yehoshua, ..." / "Instructor, ..."   a radio call, routed as on the X press
// Anything else is ignored (logged as "VOICE HF ignored"), so you can talk to yourself. X keeps working as before.
// The game's own radio and instructor lines can leak from the Quest speakers into its mic, so a phrase that repeats a line the game spoke
// in the last 12 s is dropped as an echo. All numbers are first pass and live in HF_VAD.
const HF_VAD = { chunk: 2048, minLevel: 0.006, ratio: 3.2, startChunks: 2, endMs: 450, shortMs: 1100, endShortMs: 900, holdS: 6, padMs: 300, rereadMs: 1100,   /* BK: a phrase ends after 0.45 s of quiet (0.65 in BJ); after under 1.1 s of speech ("Computer," or a name alone) it waits 0.75 s, so the pause after the wake word does not split the command */ preMs: 300, minMs: 380, maxMs: 6500, noteMs: 40000, maxQueue: 4, noteGap: 8, armS: 5, echoS: 12, echoShare: 0.6 };
const HF = { on: false, node: null, src: null, stream: null, rate: 48000, floor: 0.003, speech: false, buf: [], pre: [], loud: 0, quiet: 0, len: 0, id: 900, armT: -99, busy: 0, n: 0, ign: 0, said: [] };
try { HF.on = localStorage.getItem('shofarHF') === '1'; } catch (e) {}
const HF_WAKE = /^(?:(?:ok|okay|hey|hi)\s+)?(?:computer|computers|compute|commuter|komputer|come pewter)\b[\s,.!?:-]*/i;
// a leading wake word works on the X press too; with it, a garbled command gets the miss tone and never a radio answer
{ const f = vcRun; vcRun = function (alts, why) { const a0 = alts && alts[0] ? String(alts[0]).trim() : ''; if (!HF_WAKE.test(a0)) return f(alts, why);
    const rest = a0.replace(HF_WAKE, '').trim(); if (!rest) return null; vcNoAsk = true; try { return f([rest, ...alts.slice(1).map(x => String(x).replace(HF_WAKE, ''))], why); } finally { vcNoAsk = false; } }; }
// what the game itself said lately, to spot its own voice coming back through the mic
{ const f = setCaption; setCaption = function (who, text) { if (text) hfHeardSay(text); return f.apply(this, arguments); }; }
{ const f = insSpeak; insSpeak = function (text, kind, cap) { hfHeardSay(cap || text); return f.apply(this, arguments); }; }
function hfHeardSay(t) { HF.said.push({ t: performance.now() / 1000, w: hfWords(t) }); if (HF.said.length > 12) HF.said.shift(); }
function hfWords(t) { return String(t).toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(w => w.length > 1); }
// CL: the name at the head of a call is left out of the count. "Shilo Control, request..." said just after Control spoke matched on the name alone and was thrown away.
const HF_NAMES = /^(?:computer |(?:shiloh?|yerushalayim|gilgal|range) (?:control|approach) |mitzpe (?:base )?|yehoshua |kinor |magen |(?:shofar )?(?:two|2) |shofar )+/;
function hfEcho(t) { const w = hfWords(t), now = performance.now() / 1000; if (w.length < 2) return false;
  const body = (w.join(' ') + ' ').replace(HF_NAMES, '').trim(), b = body ? body.split(' ') : w, share = (l, s) => l.filter(x => s.w.includes(x)).length / l.length;
  return HF.said.some(s => now - s.t < HF_VAD.echoS && share(w, s) >= HF_VAD.echoShare && share(b, s) >= HF_VAD.echoShare); }
// is this phrase for us: the wake word, or a station name at its head
function hfWake(t) { const n = vcNorm(t), raw = t.trim();
  if (HF_WAKE.test(raw) || HF_WAKE.test(n)) return { kind: 'cmd', rest: vcNorm(raw.replace(HF_WAKE, '')).replace(HF_WAKE, '').trim() };
  if (!n) return null;
  if (performance.now() / 1000 - HF.armT < HF_VAD.armS) return { kind: 'cmd', rest: n, armed: true };
  if (NOTE_TO.test(n)) return { kind: 'radio' };
  const A = aiAddr(n, t); if (AI_ADDR.test(n) || (A && A.to !== 'ins') || /^(?:\S+ )?(?:instructor|coach)\b/.test(n)) return { kind: 'radio' };
  const head = n.split(' ').slice(0, 4).join(' '); for (const s of Object.values(AI_SHIPS)) if (new RegExp('^(?:\\S+ ){0,1}' + s.re.source).test(head)) return { kind: 'radio' };
  const fu = pwFollow(n); if (fu) return { kind: 'radio', text: fu };
  const cv = aiConvOpen(n); if (cv) return { kind: 'radio', text: cv + raw, conv: cv };   /* BL: the talk with the station that just answered carries on with no name */   /* BK: the rest of an order to Shofar Two after a pause */
  return null; }
// the microphone tap: a level gate with a slow noise floor, a little audio kept from before the speech began
function hfAttach() { if (!HF.on || !VOICE.stream || WH.state !== 'ready') return; if (HF.stream === VOICE.stream && HF.node) return;
  try { if (HF.node) { HF.node.disconnect(); HF.src.disconnect(); }
    const ac = sound.ctx || new AudioContext(); HF.rate = ac.sampleRate; const src = ac.createMediaStreamSource(VOICE.stream), sp = ac.createScriptProcessor(HF_VAD.chunk, 1, 1), mute = ac.createGain(); mute.gain.value = 0;
    sp.onaudioprocess = e => hfChunk(new Float32Array(e.inputBuffer.getChannelData(0))); src.connect(sp); sp.connect(mute); mute.connect(ac.destination);
    HF.node = sp; HF.src = src; HF.stream = VOICE.stream; log('hands-free voice: listening to ' + VOICE.mic + ' (say Computer, or a station name)'); } catch (e) { log('hands-free voice: could not tap the microphone: ' + e.message); } }
function hfChunk(c) { if (!HF.on || !VC.on || WHC.on || VC.held || VOICE.rec) { if (HF.speech) hfReset(); return; }
  let s = 0; for (let i = 0; i < c.length; i++) s += c[i] * c[i]; const rms = Math.sqrt(s / c.length), V = HF_VAD, ms = c.length / HF.rate * 1000, thr = Math.max(V.minLevel, HF.floor * V.ratio);
  if (!HF.speech) { HF.pre.push(c); while (HF.pre.length * ms > V.preMs) HF.pre.shift();
    HF.floor = rms < HF.floor ? HF.floor * 0.9 + rms * 0.1 : HF.floor * 0.995 + rms * 0.005;
    if (rms > thr) { if (++HF.loud >= V.startChunks) { HF.speech = true; HF.buf = HF.pre.slice(); HF.pre = []; HF.len = HF.buf.length * ms; HF.quiet = 0; } } else HF.loud = 0; return; }
  HF.buf.push(c); HF.len += ms; HF.quiet = rms > thr * 0.7 ? 0 : HF.quiet + ms; HF.minR = Math.min(HF.minR, rms);
  if (HF.len > V.noteMs) { log('hands-free voice: over ' + (V.noteMs / 1000) + ' s of speech, cut here'); const L = HF.buf; HF.floor = Math.max(HF.floor, HF.minR);   /* 40 s with no pause is more likely steady noise than speech: lift the gate above it */ hfReset(); HF.skip = true; hfLong(L); return; }
  if (HF.quiet >= (HF.len - HF.quiet < V.shortMs ? V.endShortMs : V.endMs)) { const L = HF.buf, spoke = HF.len - HF.quiet; hfReset(); if (HF.skip) { HF.skip = false; return; } if (spoke < V.minMs) return; if (spoke > V.maxMs) hfLong(L); else hfSend(L, spoke); } }
function hfLong(L) { const n = L.reduce((a, c) => a + c.length, 0), pcm = new Float32Array(n); let o = 0; for (const c of L) { pcm.set(c, o); o += c.length; } whLong(++HF.id, pcm, HF.rate, 'hands-free', hfSpan(n)); }
function hfReset() { HF.minR = 1; HF.speech = false; HF.buf = []; HF.pre = []; HF.loud = 0; HF.quiet = 0; HF.len = 0; }
// one phrase to Whisper; the answer decides whether it was for us
function hfSend(L, spoke) { if (WH.state !== 'ready' || !WH.worker) return; if (HF.busy > HF_VAD.maxQueue) { log('hands-free voice: Whisper is behind, phrase skipped'); return; }
  const n = L.reduce((a, c) => a + c.length, 0), pad = Math.round(HF.rate * HF_VAD.padMs / 1000), pcm = new Float32Array(n + pad); let o = 0; for (const c of L) { pcm.set(c, o); o += c.length; }   /* BK: the shorter pause wait left Whisper too little quiet after the last word; the missing quiet is added here, which costs no waiting */
  hfJob(++HF.id, pcm, performance.now(), hfSpan(n), false, spoke || 0); }
// BK: now and then Whisper answers a whole command with the wake word alone, or the wake word in a loop. More than 1.1 s of speech that reads as
// "Computer" and nothing else is read a second time, shifted by a quarter second and with no hint text, before it is taken as the wake word alone.
function hfJob(id, pcm, t0, span, again, spoke) { const job = ++WH.job, keep = again ? null : pcm.slice(); HF.busy++;
  WH.cb[job] = d => { HF.busy--; if (d.err) { log('hands-free voice: ' + d.err); return; } WH.ms = d.ms; WH.n++; const t = whDedupe((d.text || '').replace(/\[[^\]]*\]|\([^)]*\)/g, ' ')).trim(); if (!t || !/[a-z]/i.test(t)) return;   /* Whisper tags like [Music] */
    if (keep && spoke > HF_VAD.rereadMs && HF_WAKE.test(t) && !t.replace(/\b(?:ok|okay|hey|hi|computers?|compute|commuter|komputer)\b/gi, '').replace(/[^a-z]/gi, '')) { log('VOICE HF ' + id + ': ' + (spoke / 1000).toFixed(1) + ' s of speech read as the wake word alone ("' + String(d.text).trim().slice(0, 60) + '"), reading it again');
      const p2 = new Float32Array(keep.length + Math.round(HF.rate * 0.25)); p2.set(keep, Math.round(HF.rate * 0.25)); hfJob(id, p2, t0, span, true, spoke); return; }
    HF.raw = d.text || ''; hfHeard(id, t, d.ms, t0, span); };
  WH.worker.postMessage({ kind: 'run', job, pcm, rate: HF.rate, prompt: again ? 'Computer, radar on.' : WH_PROMPT }, [pcm.buffer]); }
function hfSpan(n) { const end = performance.now() / 1000 - HF_VAD.endMs / 1000; return { start: end - n / HF.rate, end }; }
// BL (Tov, 12 Dec: "sometimes I hesitate while speaking a command"): a phrase that opens with the wake word or a station name and stops half way
// ("Computer, set radar range...", "Shilo Control, request...") is held for HF_VAD.holdS seconds. What you say next is joined to it, unless you start
// again with the wake word or a name; if nothing follows, the held words run as they are. "Uh" and "um" are dropped before anything is read.
const HF_OPEN = /\b(?:to|at|the|a|an|my|of|and|for|with|range|nearest|closest|is|then)$/, HF_OPENV = /^(?:\S+ ){1,2}(?:set|request|requesting|track|select|target|find|show|open|activate)$/;   /* a trailing joining word, or a bare verb right after the wake word or name ("jam track" is whole) */
function hfUnfinished(t) { const n = String(t).toLowerCase().replace(/[^a-z0-9. ]+/g, ' ').replace(/\s+/g, ' ').trim(); return /\.\.\.$|…\s*$/.test(String(t).trim()) || HF_OPEN.test(n.replace(/[. ]+$/, '')) || (HF_OPENV.test(n.replace(/[. ]+$/, '')) && !/\bjam \S+$/.test(n.replace(/[. ]+$/, ''))); }
function hfClean(t) { const c = String(t).replace(/(^|[\s,])(?:uh+|um+|uhm+|erm+|er|ah+|hmm+|mm+)(?=[\s,.!?]|$)[,.]?/gi, '$1').replace(/\s+/g, ' ').replace(/^[\s,]+/, '').trim(); return c || String(t).trim(); }
function hfHeard(id, t, ms, t0, span) { t = hfClean(t); const H = HF.hold, n = vcNorm(t);
  if (H) { HF.hold = null; clearTimeout(H.timer); const w0 = hfWake(t), own = HF_WAKE.test(t.trim()) || NOTE_TO.test(n) || (w0 && !w0.text && !w0.armed);
    if (own) log('VOICE HF ' + id + ': held words "' + H.text + '" dropped, you started again');
    else if (hfEcho(t)) { HF.hold = H; H.timer = setTimeout(() => hfHoldRun(H), 2500); }
    else { const j = H.text.replace(/[\s.…,]+$/, '') + ' ' + t.trim(); log('VOICE HF ' + id + ': "' + t + '" joined to the held words -> "' + j + '"'); t = j; } }
  if (!NOTE_TO.test(vcNorm(t)) && hfUnfinished(t)) { const w = hfWake(t), A = w && aiAddr(vcNorm(t), t);
    if (w && !w.text && !(w.kind === 'cmd' && !w.rest) && !(A && A.to === 'wing') && !hfEcho(t)) { const h = HF.hold = { id, text: t, ms, t0, span, n: (H && !H.done ? H.n : 0) + 1 };
      if (h.n <= 3) { h.timer = setTimeout(() => hfHoldRun(h), HF_VAD.holdS * 1000); HF.n++; sound.cue('squelchOn'); say('Listening: ' + t); log('VOICE HF ' + id + ': "' + t + '" sounds unfinished; waiting ' + HF_VAD.holdS + ' s for the rest'); return; } HF.hold = null; } }
  return hfHeard2(id, t, ms, t0, span); }
function hfHoldRun(h) { if (HF.hold !== h) return; HF.hold = null; log('VOICE HF ' + h.id + ': nothing followed; the held words run as they are'); hfHeard2(h.id, h.text, h.ms, h.t0, h.span); }
function hfHeard2(id, t, ms, t0, span) { HF.n++;
  if (hfEcho(t)) { log('VOICE HF ' + id + ' echo of the radio, ignored: "' + t + '"'); return; }
  const w = hfWake(t); if ((!w || w.conv) && noteMore(id, t, span)) return;   /* BM: a note to Claude carries on before the talk window gets the words (two BL notes lost their second half to Shofar Two) */   /* a note to Claude carries on after a short pause */
  if (w && span && NOTE_TO.test(vcNorm(t))) NOTES.hfEnd = span.end; else if (w) NOTES.hfEnd = 0;
  if (w && w.text) { log('VOICE HF ' + id + ': "' + t + '" carries on ' + (w.conv ? 'the talk with ' + w.conv.replace(/, $/, '') : 'the order to Shofar Two')); t = w.text; }
  if (!w) { HF.ign++; log('VOICE HF ' + id + ' ignored (no wake word): "' + t + '"'); return; }
  if (w.kind === 'cmd' && !w.rest) { HF.armT = performance.now() / 1000; sound.cue('squelchOn'); say('Computer: listening'); log('VOICE HF ' + id + ': wake word, listening ' + HF_VAD.armS + ' s (Whisper wrote "' + String(HF.raw).trim().slice(0, 80) + '", ' + (span ? (span.end - span.start).toFixed(1) : '?') + ' s of sound)'); return; }
  HF.armT = -99; const text = w.kind === 'cmd' && !HF_WAKE.test(t) ? 'computer ' + t : t;   /* an armed phrase is a cockpit command too */
  log('VOICE HF ' + id + ' (' + w.kind + ', Whisper ' + ms + ' ms, ' + ((performance.now() - t0) / 1000).toFixed(1) + ' s after you stopped): "' + t + '"');
  const tok = {}; VC.rec = tok; VC.id = id; VC.out[id] = 'wait'; VC.ev = { track: 'whisper', audio: true, sound: true, speech: true, n: 1, rel: t0 }; VC.segs = [w.kind === 'radio' ? [text, vcNorm(text).replace(AI_ADDR, '').replace(/^(?:this is )?(?:shofar )?(?:one|1)\b[ ,]*/, '').trim()].filter(Boolean) : [text]];   /* a radio call also tries the grammar without the station name */ VC.err = ''; VC.done = false;
  vcFinish(tok); const out = VC.out[id]; delete VC.out[id];
  if (out !== 'cmd' && w.kind === 'cmd') say('Computer: no command matched "' + w.rest + '"'); }
setInterval(hfAttach, 1000);
// start page: the tick sits under the Whisper status line
const hfUiT = setInterval(() => { const st = $('whstat'); if (st && !$('hfbox')) { clearInterval(hfUiT); const d = document.createElement('label'); d.style.cssText = 'display:block;margin-top:6px;font:14px Inter,sans-serif;color:#b8c7d6';
    d.innerHTML = '<input type="checkbox" id="hfbox"> Hands-free voice: no X press. Say "Computer, ..." for cockpit commands, or open with a station name ("Shilo Control, ...", "Two, ..."). Needs the Whisper model. X still works.'; st.after(d); $('hfbox').checked = HF.on;
    $('hfbox').onchange = e => { HF.on = e.target.checked; try { localStorage.setItem('shofarHF', HF.on ? '1' : '0'); } catch (x) {} if (!HF.on) hfReset(); log('hands-free voice ' + (HF.on ? 'on' : 'off')); hfAttach(); }; } }, 300);   /* the Whisper line is made by 14_main.js once the page has loaded */
{ const f = log; log = function (t) { if (typeof t === 'string' && (t === 'session ended' || /^flight ended from the cockpit/.test(t)) && HF.n) f('hands-free voice: ' + HF.n + ' phrases heard, ' + HF.ign + ' ignored'); return f.apply(this, arguments); }; }
if (Q.has('debug')) window.__hf = { HF, HF_VAD, wake: t => hfWake(t), echo: t => hfEcho(t), said: t => hfHeardSay(t), heard: (t, id) => hfHeard(id || 950, t, 0, performance.now()), clean: t => hfClean(t), unfinished: t => hfUnfinished(t),
  feed(b64, rate) { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); const f = new Float32Array(u.buffer); HF.rate = rate || 16000;
    for (let i = 0; i + HF_VAD.chunk <= f.length; i += HF_VAD.chunk) hfChunk(f.slice(i, i + HF_VAD.chunk)); return HF.n; } };
