// ===== VOICE NOTES =====
// Speak a note into the headset microphone. Hold the left thumbstick down (or P on the keyboard) and talk; let go to stop.
// A short tap of the left stick still toggles cruise as before: recording starts only after the stick has been held for a third of a second.
// Each clip gets a MARK line in the log with the game's state at that moment, the same snapshot a typed note takes.
// Nothing is turned into text during the flight. When you leave the headset, the game saves one file to Downloads holding the log and every clip,
// named "Shofar flight" with the date and time. Claude reads that file after the flight and transcribes the clips.
// If the note keyboard is open on a test card row when you speak, the clip is tied to that row.
// Switched on by the "Voice notes" box on the start screen; the microphone is asked for there, before flying, so the browser's permission prompt
// appears on the laptop screen where it can be answered.
const VOICE = { on: false, stream: null, mic: '', rec: null, chunks: [], clips: [], t0: 0, id: 0, held: 0, holdT: null, saved: 0, err: '' };
const VOICE_MAX = 60, VOICE_HOLD = 0.33;
async function voiceInit() {
  if (VOICE.stream) return true;
  if (!navigator.mediaDevices || !window.MediaRecorder) { VOICE.err = 'this browser cannot record'; voiceStatus(); return false; }
  try {
    let s = await navigator.mediaDevices.getUserMedia({ audio: true });
    // the device names are only readable once permission is given; pick the headset's microphone if it is there
    const devs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput'), want = devs.find(d => /oculus|quest|meta|headset|rift/i.test(d.label));
    if (want && s.getAudioTracks()[0].getSettings().deviceId !== want.deviceId) { s.getTracks().forEach(t => t.stop()); s = await navigator.mediaDevices.getUserMedia({ audio: { deviceId: { exact: want.deviceId }, echoCancellation: true, noiseSuppression: true } }); }
    VOICE.stream = s; VOICE.mic = s.getAudioTracks()[0].label || 'microphone'; VOICE.err = ''; log('voice notes: microphone ' + VOICE.mic + (want ? '' : ' (no headset microphone found; using the default)')); voiceStatus(); return true;
  } catch (e) { VOICE.err = e.name === 'NotAllowedError' ? 'microphone not allowed' : e.name || 'microphone failed'; log('voice notes: ' + VOICE.err); voiceStatus(); return false; } }
function voiceStatus() { const el = $('voicestat'); if (!el) return; el.textContent = !VOICE.on ? '' : VOICE.stream ? 'Microphone: ' + VOICE.mic : VOICE.err ? 'Microphone: ' + VOICE.err + '. Allow it in the browser and tick the box again.' : 'Asking for the microphone...'; el.style.color = VOICE.stream ? '#9fe0a0' : VOICE.err ? '#ff8a7a' : '#8fa2b4'; }
function voiceStart() {
  if (!VOICE.on || VOICE.rec || !VOICE.stream) { if (VOICE.on && !VOICE.stream) say('Voice notes: no microphone. ' + (VOICE.err || '')); return; }
  const type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'].find(t => MediaRecorder.isTypeSupported(t)) || '';
  const rec = new MediaRecorder(VOICE.stream, type ? { mimeType: type } : undefined), id = ++VOICE.id, about = KB.on && KB.about ? KB.about : '';
  VOICE.rec = rec; VOICE.chunks = []; VOICE.t0 = performance.now();
  rec.ondataavailable = e => { if (e.data && e.data.size) VOICE.chunks.push(e.data); };
  rec.onstop = () => { const secs = (performance.now() - VOICE.t0) / 1000, blob = new Blob(VOICE.chunks, { type: rec.mimeType || 'audio/webm' }), name = 'voice_' + String(id).padStart(2, '0') + '.' + (/ogg/.test(blob.type) ? 'ogg' : 'webm');
    VOICE.rec = null; if (secs < 0.4 || !blob.size) { log('VOICE ' + id + ': too short, dropped'); return; }
    VOICE.clips.push({ name, blob }); log('VOICE ' + id + (about ? ' on ' + about : '') + ': ' + secs.toFixed(1) + ' s, ' + name);
    if (KB.on && KB.about && KB.text.length < 128) { KB.text = (KB.text + ' [VOICE ' + id + ']').trim(); KB.key = ''; kbDraw(); }   // a comment being written on a row picks up the clip's number
    say('Voice note ' + id + ' recorded'); };
  rec.start(250); log('MARK V' + id + ': ' + kbSnap()); sound.cue('vstart'); }
function voiceStop() { if (VOICE.rec && VOICE.rec.state !== 'inactive') { VOICE.rec.stop(); sound.cue('vstop'); } }
// called every frame with whether the push-to-talk control is held; returns true while it has taken the press, so a long hold does not toggle cruise
function voiceHold(down, dt) {
  if (down) { VOICE.held += dt; if (VOICE.on && VOICE.held >= VOICE_HOLD && !VOICE.rec) voiceStart(); if (VOICE.rec && (performance.now() - VOICE.t0) / 1000 > VOICE_MAX) voiceStop(); return VOICE.held >= VOICE_HOLD && VOICE.on; }
  const was = VOICE.held >= VOICE_HOLD && VOICE.on; VOICE.held = 0; if (VOICE.rec) voiceStop(); return was; }
// ----- the flight record: one zip file holding the log and the clips -----
// Store-only zip, written by hand: no compression, which suits audio that is already compressed.
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8) { let c = 0xffffffff; for (let i = 0; i < u8.length; i++) c = CRC_T[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
async function zipFiles(files) { const parts = [], central = []; let off = 0; const d = new Date(), dt = ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xffff, dd = (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xffff;
  for (const f of files) { const data = f.data instanceof Uint8Array ? f.data : new Uint8Array(await f.data.arrayBuffer()), nm = new TextEncoder().encode(f.name), crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30)); h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(10, dt, true); h.setUint16(12, dd, true); h.setUint32(14, crc, true); h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nm.length, true);
    parts.push(h.buffer, nm, data);
    const c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(12, dt, true); c.setUint16(14, dd, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
    central.push(c.buffer, nm); off += 30 + nm.length + data.length; }
  const cs = central.reduce((a, b) => a + b.byteLength, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...central, e.buffer], { type: 'application/zip' }); }
async function voiceSave(why) {
  if (!VOICE.on && !VOICE.clips.length) return; const d = new Date(), p = n => String(n).padStart(2, '0'), stamp = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + p(d.getMinutes());
  log('flight record saved: ' + VOICE.clips.length + ' voice clip' + (VOICE.clips.length === 1 ? '' : 's') + ' (' + why + ')');
  const files = [{ name: 'log.txt', data: new TextEncoder().encode(LOG.join('\r\n')) }, ...VOICE.clips.map(c => ({ name: c.name, data: c.blob }))];
  const blob = await zipFiles(files), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'Shofar flight ' + stamp + '.zip'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); VOICE.saved = VOICE.clips.length; }
