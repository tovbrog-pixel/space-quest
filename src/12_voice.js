// ===== VOICE NOTES =====
// Speak a note into the headset microphone. Hold X on the left controller (or P on the keyboard) and talk; let go to stop.
// Each clip gets a MARK line in the log with the game's state at that moment, the same snapshot a typed note takes.
// Nothing is turned into text during the flight. When you leave the headset, the game saves one file to Downloads holding the log and every clip,
// named "Shofar flight" with the date and time. Claude reads that file after the flight and transcribes the clips.
// If the note keyboard is open on a test card row when you speak, the clip is tied to that row.
// Voice notes are on unless the "Voice notes" box on the start screen is unticked. The flight record saves at the end of every flight either way; the microphone is asked for there, before flying, so the browser's permission prompt
// appears on the laptop screen where it can be answered.
const VOICE = { on: false, stream: null, mic: '', rec: null, chunks: [], clips: [], t0: 0, id: 0, held: 0, holdT: null, saved: 0, savedAt: -99, err: '' };
const VOICE_MAX = 60, VOICE_HOLD = 0.33;
// Choosing the microphone. Chrome's default can be a silent virtual device: on 7 Dec 2026 it was "Steam Streaming Microphone" and all five notes came back empty.
// Order of preference: the microphone picked on the start screen, then a headset microphone (Oculus, Quest, Meta, Rift, Headset), then any real microphone,
// skipping Steam streaming, stereo mix and virtual cables, and only then the default. The list is logged each time it is read, so the flight log shows what Chrome saw.
const MIC_BAD = /steam streaming|stereo mix|cable output|virtual cable|voicemeeter/i, MIC_HEADSET = /oculus|quest|meta|headset|rift/i;
async function voiceMics() { const devs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput' && d.deviceId !== 'default' && d.deviceId !== 'communications');
  log('voice notes: microphones seen: ' + (devs.map(d => d.label || '(unnamed)').join(' | ') || 'none')); return devs; }
function micPick(devs) { let saved = ''; try { saved = localStorage.getItem('shofarMic') || ''; } catch (e) {}
  return devs.find(d => saved && d.label === saved) || devs.find(d => MIC_HEADSET.test(d.label)) || devs.find(d => !MIC_BAD.test(d.label)) || devs[0] || null; }
async function micOpen(dev) {
  let s; try { s = await navigator.mediaDevices.getUserMedia({ audio: dev && dev.deviceId ? { deviceId: { exact: dev.deviceId }, echoCancellation: true, noiseSuppression: true } : true }); }
  catch (e) { log('voice notes: ' + e.name + (e.constraint ? ' on ' + e.constraint : '') + ' opening ' + (dev ? dev.label || 'a microphone' : 'the default') + '; trying it plainly');   /* some drivers refuse the exact form; ask more loosely */
    s = await navigator.mediaDevices.getUserMedia({ audio: dev && dev.deviceId ? { deviceId: { ideal: dev.deviceId } } : true }); }
  if (VOICE.stream && VOICE.stream !== s) VOICE.stream.getTracks().forEach(t => t.stop());
  VOICE.stream = s; VOICE.mic = s.getAudioTracks()[0].label || 'microphone'; VOICE.err = ''; micMeter(); return s; }
async function voiceInit() {
  if (VOICE.stream) return true;
  if (!navigator.mediaDevices || !window.MediaRecorder) { VOICE.err = 'this browser cannot record'; voiceStatus(); return false; }
  try {
    voiceStatus();   /* shows 'Asking for the microphone' until Chrome answers */
    // Chrome shows microphone names only while a microphone is open, so the first stream stays open until the list has been read.
    // A page opened from a file keeps no permission, and on 7 Dec 2026 stopping that stream first left one unnamed device with no id: OverconstrainedError.
    const s0 = await navigator.mediaDevices.getUserMedia({ audio: true }); VOICE.stream = s0;
    const devs = await voiceMics(), dev = micPick(devs); if (dev && dev.deviceId && dev.deviceId !== s0.getAudioTracks()[0].getSettings().deviceId) await micOpen(dev); else { VOICE.mic = s0.getAudioTracks()[0].label || 'microphone'; micMeter(); } micList(devs);
    log('voice notes: microphone ' + VOICE.mic + (MIC_HEADSET.test(VOICE.mic) ? '' : MIC_BAD.test(VOICE.mic) ? ' (a virtual device; it may record silence. Pick another on the start screen)' : ' (no headset microphone found)')); voiceStatus(); return true;
  } catch (e) { VOICE.err = e.name === 'NotAllowedError' ? 'microphone not allowed' : e.name || 'microphone failed'; log('voice notes: ' + VOICE.err); voiceStatus(); return false; } }
// The start screen lists every microphone, so you can pick the right one and see it hear you on the level bar before flying.
function micList(devs) { const sel = $('micsel'); if (!sel) return; sel.innerHTML = ''; for (const d of devs) { const o = document.createElement('option'); o.value = d.deviceId; o.textContent = d.label || 'microphone'; if (d.label === VOICE.mic) o.selected = true; sel.appendChild(o); }
  sel.style.display = devs.length ? 'inline-block' : 'none';
  sel.onchange = async () => { const d = devs.find(x => x.deviceId === sel.value); try { await micOpen(d); localStorage.setItem('shofarMic', d.label); log('voice notes: microphone chosen on the start screen: ' + VOICE.mic); } catch (e) { VOICE.err = e.name || 'microphone failed'; } voiceStatus(); }; }
let micAC = null, micAn = null, micBuf = null;
function micMeter() { try { micAC ||= new AudioContext(); micAn = micAC.createAnalyser(); micAn.fftSize = 512; micBuf = new Float32Array(micAn.fftSize); micAC.createMediaStreamSource(VOICE.stream).connect(micAn); micAC.resume().catch(() => {}); } catch (e) { micAn = null; } }
function micLevel() { if (!micAn) return 0; micAn.getFloatTimeDomainData(micBuf); let m = 0; for (const v of micBuf) m = Math.max(m, Math.abs(v)); return m; }
setInterval(() => { const bar = $('micbar'); if (!bar || $('menu')?.style.display !== 'flex') return; const l = micLevel(); bar.style.width = Math.min(100, Math.round(Math.sqrt(l) * 140)) + '%'; bar.style.background = l > 0.02 ? '#5fe08a' : '#55606a'; }, 100);
// When the headset session starts, look again: Link can bring the headset microphone in after the page has loaded. Switch to it unless you picked one yourself.
async function voiceRecheck(why) { if (!VOICE.on || !VOICE.stream || MIC_HEADSET.test(VOICE.mic)) return; if (VOICE.rec) { setTimeout(() => voiceRecheck(why), 3000); return; }   /* build BJ: never reopen the mic under a note being recorded */ let saved = ''; try { saved = localStorage.getItem('shofarMic') || ''; } catch (e) {} if (saved) return;
  try { const devs = await voiceMics(), h = devs.find(d => MIC_HEADSET.test(d.label)); if (h) { await micOpen(h); micList(devs); log('voice notes: switched to ' + VOICE.mic + ' (' + why + ')'); } } catch (e) {} }
if (navigator.mediaDevices) navigator.mediaDevices.addEventListener?.('devicechange', () => voiceRecheck('a microphone appeared'));
function voiceStatus() { const el = $('voicestat'); if (!el) return; el.textContent = !VOICE.on ? '' : VOICE.stream ? 'Microphone: ' + VOICE.mic : VOICE.err ? 'Microphone: ' + VOICE.err + '. Allow it in the browser and tick the box again.' : 'Asking for the microphone...'; el.style.color = VOICE.stream ? '#9fe0a0' : VOICE.err ? '#ff8a7a' : '#8fa2b4'; }
function voiceStart(aboutArg, latch) {
  if (VOICE.rec) return; if (!VOICE.on) { say('Voice notes are off. Tick Voice notes on the start screen.'); return; } if (!VOICE.stream) { say('Voice notes: no microphone. ' + (VOICE.err || 'Allow it on the start screen.')); return; }
  const type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'].find(t => MediaRecorder.isTypeSupported(t)) || '';
  const rec = new MediaRecorder(VOICE.stream, type ? { mimeType: type } : undefined), id = ++VOICE.id, about = aboutArg || (KB.on && KB.about ? KB.about : '');
  VOICE.rec = rec; VOICE.latch = !!latch; VOICE.about = about; VOICE.chunks = []; VOICE.t0 = performance.now();
  rec.ondataavailable = e => { if (e.data && e.data.size) VOICE.chunks.push(e.data); };
  rec.onstop = () => { const secs = (performance.now() - VOICE.t0) / 1000, blob = new Blob(VOICE.chunks, { type: rec.mimeType || 'audio/webm' }), name = 'voice_' + String(id).padStart(2, '0') + '.' + (/ogg/.test(blob.type) ? 'ogg' : 'webm');
    VOICE.rec = null; VOICE.latch = false; VOICE.about = ''; if (secs < 0.4 || !blob.size) { log('VOICE ' + id + ': too short, dropped'); return; }
    VOICE.clips.push({ name, blob }); frecClip(name, blob); log('VOICE ' + id + (about ? ' on ' + about : '') + ': ' + secs.toFixed(1) + ' s, ' + name);
    if (KB.on && KB.about && KB.text.length < 128) { KB.text = (KB.text + ' [VOICE ' + id + ']').trim(); KB.key = ''; kbDraw(); }   // a comment being written on a row picks up the clip's number
    vcClip(id); };   /* says 'Voice note n recorded' once the recogniser has ruled out a command */
  rec.start(250); log('MARK V' + id + ': ' + kbSnap()); sound.cue('vstart'); if (!latch) vcBegin(id); }   /* the same press listens for a voice command (12_xvoice.js) */
function voiceStop() { if (VOICE.rec && VOICE.rec.state !== 'inactive') { VOICE.rec.stop(); sound.cue('vstop'); } vcEnd(); }
// called every frame with whether the push-to-talk control is held; returns true while it has taken the press, so a long hold does not toggle cruise
function voiceHold(down, dt) {
  if (down) { VOICE.held += dt; if (VOICE.on && VOICE.held >= VOICE_HOLD && !VOICE.rec) voiceStart(); if (VOICE.rec && (performance.now() - VOICE.t0) / 1000 > VOICE_MAX) voiceStop(); return VOICE.held >= VOICE_HOLD && VOICE.on; }
  const was = VOICE.held >= VOICE_HOLD && VOICE.on; VOICE.held = 0; if (VOICE.rec && !VOICE.latch) voiceStop(); if (VOICE.rec && VOICE.latch && (performance.now() - VOICE.t0) / 1000 > VOICE_MAX) voiceStop(); return was; }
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
function voiceZipBlob(lines, clips) { return zipFiles([{ name: 'log.txt', data: new TextEncoder().encode(lines.join('\r\n')) }, ...clips.map(c => ({ name: c.name, data: c.blob }))]); }
function voiceDownload(blob, d, tag, manual) { const p = n => String(n).padStart(2, '0'), stamp = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + p(d.getMinutes()) + (tag ? ' ' + tag : '');
  // build BJ (Tov 12 Dec: "when I click save log, it should go into a Saved Logs subfolder in the Shofar folder"): a click on Save log writes into
  // "Saved Logs" inside the picked folder. When the picked folder is Shofar itself, end-of-flight records go to its "Flight records" subfolder.
  const sub = manual ? 'Saved Logs' : SAVEDIR.h && /^shofar$/i.test(SAVEDIR.h.name) ? 'Flight records' : '';
  const name = 'Shofar ' + (manual ? 'log ' : 'flight ') + stamp + '.zip'; return saveDirWrite(blob, name, sub).then(async ok => { if (ok) return true;
    // build AT (10 Dec 2026): on 10 Dec the Save flight record button only re-queued the record behind the start screen bar, twice, and nothing saved.
    // A button press is a click, so use it: renew the folder permission and write there, or else download straight to Downloads.
    if (manual) { if (SAVEDIR.h && await saveDirPerm(true) && await saveDirWrite(blob, name, sub)) return true; anchorSave(blob, name); return true; }
    if (window.showDirectoryPicker && !tag) { saveAsk(blob, name); return false; }   /* build AM: no folder yet, or no permission. Ask on the start screen rather than drop it in Downloads */
    anchorSave(blob, name); return true; }); }
function anchorSave(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); log('flight record downloaded to Downloads: ' + name); }
// ----- asking for the folder on landing (build AM, 9 Dec 2026). On 8 Dec no folder had been picked, so the record fell back to the Downloads root. -----
// A page may only write to a folder after a click, and the end of a flight has none. So when the record cannot go to the folder, the start screen shows a
// bar at the top: one click picks the folder (or renews permission for the one already picked) and saves there. The record also stays in the browser's
// storage until it is saved, so closing the page loses nothing: the next start offers it again.
const SAVEASK = { blob: null, name: '' };
function saveAsk(blob, name) { SAVEASK.blob = blob; SAVEASK.name = name; FREC.held = true; log('flight record waiting on the start screen: pick the folder to save ' + name);
  let bar = $('saveask'); if (!bar) { bar = document.createElement('div'); bar.id = 'saveask'; bar.style.cssText = 'margin:0 0 14px;padding:12px 14px;border:2px solid #ffb347;border-radius:6px;background:rgba(80,50,0,0.35);color:#ffd98a;font:15px/1.45 Inter,sans-serif';
    const card = $('menu').querySelector('.card'); card.insertBefore(bar, card.firstChild); }
  const known = SAVEDIR.h ? SAVEDIR.h.name : ''; bar.innerHTML = '<b>Save this flight record.</b> ' + (known ? 'The browser needs your click to write into ' + known + '. ' : 'Pick your Downloads\\Shofar folder once and every record saves there after this. ') + '<br>';
  const go = document.createElement('button'); go.className = 'go'; go.textContent = known ? 'Save to ' + known : 'Pick folder and save'; const dl = document.createElement('button'); dl.textContent = 'Download instead'; dl.style.marginLeft = '8px'; bar.append(go, dl); bar.style.display = 'block';
  go.onclick = async () => { try { if (!SAVEDIR.h) { const h = await showDirectoryPicker({ id: 'shofar-records', mode: 'readwrite', startIn: 'downloads' }); SAVEDIR.h = h; await saveDirDb('readwrite', st => st.put(h, 'recdir')); log('flight record folder set: ' + h.name); }
      await saveDirPerm(true); if (await saveDirWrite(SAVEASK.blob, SAVEASK.name)) saveAskDone('Saved to ' + SAVEDIR.h.name + ': ' + SAVEASK.name); }
    catch (e) { if (e.name !== 'AbortError') log('flight record folder: ' + e.message); } };
  dl.onclick = () => { anchorSave(SAVEASK.blob, SAVEASK.name); saveAskDone('Saved to Downloads: ' + SAVEASK.name); }; }
function saveAskDone(msg) { const bar = $('saveask'); if (bar) { bar.textContent = msg; bar.style.borderColor = '#5fe08a'; bar.style.color = '#bfeccd'; setTimeout(() => { bar.style.display = 'none'; }, 8000); }
  SAVEASK.blob = null; if (FREC.held) { FREC.held = false; frecForget(FREC.id); } }
// ----- save folder (build AL, 8 Dec 2026): flight records go straight into a folder you pick once on the start page, such as Downloads\Shofar -----
// Edge and Chrome let a page write into a folder the user chose (File System Access). The folder is remembered in IndexedDB. After a reload the
// browser may ask again: the Fly and Enter VR clicks renew the permission, since a write at the end of a flight has no click to ask with.
// With no folder, no permission, or an older browser, the record downloads to the Downloads root as before.
const SAVEDIR = { h: null, ok: false };
function saveDirDb(mode, fn) { return new Promise(res => { try { const r = indexedDB.open('shofar', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onerror = () => res(null);
  r.onsuccess = () => { try { const tx = r.result.transaction('kv', mode), q = fn(tx.objectStore('kv')); q.onsuccess = () => res(q.result); q.onerror = () => res(null); } catch (e) { res(null); } }; } catch (e) { res(null); } }); }
async function saveDirPerm(ask) { const h = SAVEDIR.h; if (!h) return false; try { let p = await h.queryPermission({ mode: 'readwrite' }); if (p === 'prompt' && ask) p = await h.requestPermission({ mode: 'readwrite' }); SAVEDIR.ok = p === 'granted'; } catch (e) { SAVEDIR.ok = false; } saveDirShow(); return SAVEDIR.ok; }
async function saveDirWrite(blob, name, sub) { if (!SAVEDIR.h) return false; if (!SAVEDIR.ok && !(await saveDirPerm(false))) { log('flight record: no permission for folder ' + SAVEDIR.h.name + ', downloading instead'); return false; }
  try { const dir = sub ? await SAVEDIR.h.getDirectoryHandle(sub, { create: true }) : SAVEDIR.h, f = await dir.getFileHandle(name, { create: true }), w = await f.createWritable(); await w.write(blob); await w.close(); log('flight record saved to folder ' + SAVEDIR.h.name + (sub ? '\\' + sub : '') + ': ' + name); return true; }
  catch (e) { log('flight record: folder write failed (' + e.message + '), downloading instead'); return false; } }
function saveDirShow() { const el = $('savedirst'); if (!el) return; el.textContent = !window.showDirectoryPicker ? 'This browser cannot pick a folder: records go to Downloads.' : !SAVEDIR.h ? 'Records go to Downloads. Pick a folder to save them there instead.' : SAVEDIR.ok ? 'Records save to: ' + SAVEDIR.h.name + (/^shofar$/i.test(SAVEDIR.h.name) ? '\\Flight records at the end of a flight, and ' + SAVEDIR.h.name + '\\Saved Logs when you click Save log' : '. Save log clicks go to its Saved Logs subfolder. Pick Downloads\\Shofar itself to get Shofar\\Saved Logs and Shofar\\Flight records') : 'Records save to: ' + SAVEDIR.h.name + ' (PERMISSION LAPSED: click Fly or Enter VR and answer the browser\'s question with Allow, or records go to plain Downloads)'; el.style.color = SAVEDIR.h && !SAVEDIR.ok ? '#ff8a7a' : ''; el.style.fontWeight = SAVEDIR.h && !SAVEDIR.ok ? '700' : ''; }
{ const lb = document.createElement('div'); lb.style.cssText = 'margin-top:8px'; lb.innerHTML = '<button id="savedirbtn">Flight record folder...</button> <span id="savedirst"></span>'; $('copylog').parentNode.parentNode.insertBefore(lb, $('copylog').parentNode);
  $('savedirbtn').onclick = async () => { if (!window.showDirectoryPicker) { saveDirShow(); return; } try { const h = await showDirectoryPicker({ id: 'shofar-records', mode: 'readwrite', startIn: 'downloads' }); SAVEDIR.h = h; await saveDirDb('readwrite', st => st.put(h, 'recdir')); await saveDirPerm(true); log('flight record folder set: ' + h.name); } catch (e) { if (e.name !== 'AbortError') log('flight record folder: ' + e.message); } };
  saveDirShow(); saveDirDb('readonly', st => st.get('recdir')).then(h => { if (h) { SAVEDIR.h = h; saveDirPerm(false); } }); }
for (const id of ['fly', 'vrbtn']) $(id).addEventListener('click', () => { if (SAVEDIR.h && !SAVEDIR.ok) saveDirPerm(true); });
async function voiceZip(lines, clips, d, tag, manual) { return voiceDownload(await voiceZipBlob(lines, clips), d, tag, manual); }
async function voiceSave(why, final, manual) {
  { const nv = VOICE.clips.filter(c => c.name.startsWith('voice')).length, ns = VOICE.clips.length - nv; log('flight record saved: ' + nv + ' voice clip' + (nv === 1 ? '' : 's') + (ns ? ', ' + ns + ' snapshot' + (ns === 1 ? '' : 's') : '') + ' (' + why + ')'); }
  const done = await voiceZip(LOG, VOICE.clips, new Date(), '', manual); if (done && SAVEASK.blob) saveAskDone('Saved'); VOICE.saved = VOICE.clips.length; VOICE.savedAt = LOG.length;
  if (!done) { FREC.flew = true; frecDo('flights', 'readwrite', st => st.put({ id: FREC.id, log: LOG.slice(-5000), clips: VOICE.clips.length, saved: false })); return; }   /* waiting on the start screen bar: keep it in storage until it saves */
  if (final) frecForget(FREC.id); else frecLog(true); }
// ----- making sure a flight record is never lost -----
// 1. END, a small striped handle at the top of the view on the canopy bow, out of the way of every other control: touch it twice within three seconds
//    to end the flight. The headset session closes and the record saves.
// 2. Each clip, and the log every five seconds, are also written to the browser's own storage (IndexedDB) as the flight goes on. If the tab is closed or
//    reloaded before the record saves, the start screen offers that flight's record the next time the game opens.
// 3. Taking the headset off for more than three seconds saves the record, if any clip has been recorded since the last save.
// Saves are cumulative: each file holds the whole log and every clip so far, so the newest file in Downloads is always complete.
const FREC = { id: Date.now(), db: null, flew: false, endArm: -99, hidT: null };
function frecDb() { return new Promise(res => { if (FREC.db) return res(FREC.db); let r; try { r = indexedDB.open('shofarFlights', 1); } catch (e) { return res(null); }
  r.onupgradeneeded = () => { const d = r.result; d.createObjectStore('flights', { keyPath: 'id' }); d.createObjectStore('clips', { autoIncrement: true }).createIndex('flight', 'flight'); };
  r.onsuccess = () => res(FREC.db = r.result); r.onerror = () => res(null); }); }
async function frecDo(store, mode, fn) { const db = await frecDb(); if (!db) return null; return new Promise(res => { try { const tx = db.transaction(store, mode), out = fn(tx.objectStore(store)); tx.oncomplete = () => res(out && out.result !== undefined ? out.result : true); tx.onerror = () => res(null); } catch (e) { res(null); } }); }
function frecLog(saved) { if (!FREC.flew) return; frecDo('flights', 'readwrite', s => s.put({ id: FREC.id, log: LOG.slice(-5000), clips: VOICE.clips.length, saved: !!saved })); }
function frecClip(name, blob) { frecDo('clips', 'readwrite', s => s.add({ flight: FREC.id, name, blob })); frecLog(false); }
async function frecForget(id) { await frecDo('flights', 'readwrite', s => s.delete(id)); const db = await frecDb(); if (!db) return;
  await new Promise(res => { const tx = db.transaction('clips', 'readwrite'), ix = tx.objectStore('clips').index('flight'), c = ix.openCursor(IDBKeyRange.only(id)); c.onsuccess = () => { const k = c.result; if (k) { k.delete(); k.continue(); } }; tx.oncomplete = res; tx.onerror = res; }); }
setInterval(() => frecLog(!FREC.held && VOICE.saved === VOICE.clips.length && VOICE.savedAt > LOG.length - 3), 5000);
// on the start screen: any earlier flight whose record was never saved
async function frecCheck(where) { const all = await frecDo('flights', 'readonly', s => s.getAll()); if (!all) return;
  for (const f of all) { if (f.id === FREC.id) continue; if (f.saved || Date.now() - f.id > 30 * 864e5) { if (Date.now() - f.id > 30 * 864e5 || f.saved) frecForget(f.id); continue; }
    const d = new Date(f.id), box = document.createElement('div'); box.style.cssText = 'margin:8px 0;padding:8px 10px;border:2px solid #ffb347;border-radius:6px;color:#ffd98a;font-size:14px';
    box.innerHTML = 'Unsaved flight record from ' + d.toLocaleDateString() + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ', ' + f.clips + ' voice clip' + (f.clips === 1 ? '' : 's') + '. ';
    const sv = document.createElement('button'), dc = document.createElement('button'); sv.textContent = SAVEDIR.h ? 'Save it to ' + SAVEDIR.h.name : 'Save it to Downloads'; dc.textContent = 'Discard'; dc.style.marginLeft = '6px'; box.append(sv, dc); where.appendChild(box);
    // the file is built as soon as the offer appears, so the click can hand it straight to the browser while the click still counts as yours
    let ready = null; frecDo('clips', 'readonly', s => s.index('flight').getAll(IDBKeyRange.only(f.id))).then(clips => voiceZipBlob(f.log || [], clips || [])).then(b => { ready = b; });
    sv.onclick = async () => { if (!ready) { box.append(' Still preparing; touch Save again in a moment.'); return; } if (SAVEDIR.h && !SAVEDIR.ok) await saveDirPerm(true);   /* CA (BZ flight: a recovered record went to plain Downloads because the folder permission had lapsed): this click renews the permission first */
      const inDir = SAVEDIR.h && SAVEDIR.ok; voiceDownload(ready, new Date(f.id), 'recovered'); frecForget(f.id); box.textContent = inDir ? 'Saved to ' + SAVEDIR.h.name + (/^shofar$/i.test(SAVEDIR.h.name) ? '\\Flight records.' : '.') : 'Saved to Downloads.'; };
    dc.onclick = async () => { await frecForget(f.id); box.remove(); }; } }
function voiceVis(state) { if (state === 'hidden') { voiceStop(); clearTimeout(FREC.hidT); FREC.hidT = setTimeout(() => { if (VOICE.clips.length > VOICE.saved) voiceSave('headset taken off'); }, 3000); } else clearTimeout(FREC.hidT); }
function endFlight() { const now = performance.now() / 1000; if (now - FREC.endArm > 3) { FREC.endArm = now; endDraw(); say('Touch CONFIRM to end the flight and save the flight record'); return; }
  FREC.endArm = -99; voiceStop(); log('flight ended from the cockpit'); const s = renderer.xr.getSession(); if (s) s.end(); else setTimeout(() => voiceSave('end flight', true), 400); }

// The END handle: yellow and black hazard stripes round a red face, like an ejection handle, hung under the canopy bow where no other touch lands.
// Armed by the first touch, it flashes CONFIRM for three seconds.
const endC = document.createElement('canvas'); endC.width = 320; endC.height = 200; const endG = endC.getContext('2d'), endT = new THREE.CanvasTexture(endC); endT.colorSpace = THREE.SRGBColorSpace; let endKey = '';
const endPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.05), new THREE.MeshBasicMaterial({ map: endT, toneMapped: false }));
endPanel.position.set(-0.22, 1.402, -2.298); endPanel.lookAt(EYE.x, EYE.y, EYE.z); cockpit.add(endPanel);   /* hung just under the canopy bow, left of the standby compass: inside the glass, 38 cm from the eye, above everything else you touch */
{ const br = new THREE.Mesh(bbox(0.09, 0.012, 0.03, 0.004), M.pit); br.position.set(-0.22, 1.434, -2.31); cockpit.add(br); }   /* its mounting bracket on the bow */
function endDraw() { const now = performance.now() / 1000, on = now - FREC.endArm < 3, fl = on && (now * 4 | 0) % 2 === 0, hov = Object.values(PT.hover).includes('end'), key = '' + on + fl + hov; if (key === endKey) return; endKey = key;
  const g = endG, W = 320, H = 200; g.fillStyle = '#ffcc00'; g.fillRect(0, 0, W, H); g.fillStyle = '#111111';
  for (let k = -H; k < W + H; k += 40) { g.beginPath(); g.moveTo(k, H); g.lineTo(k + 20, H); g.lineTo(k + 20 + H, 0); g.lineTo(k + H, 0); g.closePath(); g.fill(); }
  g.fillStyle = fl ? '#ff2a1a' : on ? '#6a0000' : '#a00000'; g.fillRect(26, 26, W - 52, H - 52); g.strokeStyle = hov ? '#ffffff' : '#200000'; g.lineWidth = hov ? 8 : 4; g.strokeRect(26, 26, W - 52, H - 52);
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.font = '800 ' + (on ? 46 : 60) + 'px Oxanium, sans-serif'; g.fillText(on ? 'CONFIRM' : 'END', W / 2, H / 2 + (on ? 16 : 21)); endT.needsUpdate = true; }
setInterval(() => { if (performance.now() / 1000 - FREC.endArm < 3.3) endDraw(); }, 120);
endDraw();
// ===== SNAPSHOTS =====
// Hold Y on the left controller (I on the keyboard): a dashed frame appears in front of you, fixed to your view. Let go and the game takes a picture of
// exactly what the frame holds, 1600 x 1000, and adds it to the flight record with a MARK line carrying the game state. The frame itself is not in the picture.
const SNAP = { n: 0, held: false, rt: null, W: 1600, H: 1000, HFOV: 60 };
SNAP.VFOV = 2 * Math.atan(Math.tan(SNAP.HFOV / 2 * D2R) / (SNAP.W / SNAP.H)) / D2R;
SNAP.cam = new THREE.PerspectiveCamera(SNAP.VFOV, SNAP.W / SNAP.H, 0.05, 3e6);
{ const c = document.createElement('canvas'); c.width = 800; c.height = 500; const g = c.getContext('2d'); g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 6; g.setLineDash([28, 18]); g.strokeRect(4, 4, 792, 492);
  g.setLineDash([]); g.lineWidth = 4; for (const [x, y, dx, dy] of [[4, 4, 1, 1], [796, 4, -1, 1], [4, 496, 1, -1], [796, 496, -1, -1]]) { g.beginPath(); g.moveTo(x, y + dy * 60); g.lineTo(x, y); g.lineTo(x + dx * 60, y); g.stroke(); }
  g.fillStyle = 'rgba(255,255,255,0.85)'; g.font = '700 26px Oxanium, sans-serif'; g.textAlign = 'center'; g.fillText('RELEASE TO SNAP', 400, 470);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const D = 1.0, w = 2 * D * Math.tan(SNAP.HFOV / 2 * D2R), h = w * SNAP.H / SNAP.W;
  SNAP.frame = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
  SNAP.D = D; SNAP.frame.renderOrder = 50; SNAP.frame.visible = false; SNAP.frame.frustumCulled = false; scene.add(SNAP.frame); }
// The frame is placed each frame from your eye's pose, in the headset or on screen, one metre ahead and square to your view.
const _snp = new THREE.Vector3(), _snq = new THREE.Quaternion(), _sns = new THREE.Vector3();
function snapEye() { const xrc = renderer.xr.isPresenting ? renderer.xr.getCamera() : null, src = xrc && xrc.cameras && xrc.cameras[0] ? xrc : camera; if (src === camera) camera.updateMatrixWorld(true); src.matrixWorld.decompose(_snp, _snq, _sns); }
function snapPlace() { if (!SNAP.held) return; snapEye(); SNAP.frame.position.copy(_snp).add(_sns.set(0, 0, -SNAP.D).applyQuaternion(_snq)); SNAP.frame.quaternion.copy(_snq); }
function snapHold(down) { if (down && !SNAP.held) { SNAP.held = true; SNAP.frame.visible = true; snapPlace(); } else if (!down && SNAP.held) { SNAP.held = false; SNAP.frame.visible = false; snapTake(); } }
function snapTake() {
  const W = SNAP.W, H = SNAP.H; if (!SNAP.rt) { SNAP.rt = new THREE.WebGLRenderTarget(W, H, { depthBuffer: true, samples: 4 }); SNAP.rt.texture.colorSpace = THREE.SRGBColorSpace; }
  snapEye(); SNAP.cam.position.copy(_snp); SNAP.cam.quaternion.copy(_snq); SNAP.cam.updateMatrixWorld(true);
  const xr = renderer.xr.enabled, prev = renderer.getRenderTarget(), sh = renderer.shadowMap.autoUpdate; renderer.xr.enabled = false; renderer.shadowMap.autoUpdate = false;
  renderer.setRenderTarget(SNAP.rt); drawScene(SNAP.cam, { flat: true, noShadow: true }); const px = new Uint8Array(W * H * 4); renderer.readRenderTargetPixels(SNAP.rt, 0, 0, W, H, px); renderer.setRenderTarget(prev);
  renderer.xr.enabled = xr; renderer.shadowMap.autoUpdate = sh;
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), img = g.createImageData(W, H);
  for (let y = 0; y < H; y++) img.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);   // the GPU's rows run bottom up
  g.putImageData(img, 0, 0); const id = ++SNAP.n, name = 'snap_' + String(id).padStart(2, '0') + '.jpg'; log('MARK S' + id + ': ' + kbSnap()); sound.cue('snap'); say('Snapshot ' + id + ' saved');
  c.toBlob(b => { if (!b) return; VOICE.clips.push({ name, blob: b }); frecClip(name, b); log('SNAP ' + id + ': ' + name); }, 'image/jpeg', 0.88); }
