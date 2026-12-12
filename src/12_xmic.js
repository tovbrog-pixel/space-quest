// ===== HEADSET MIC LIGHT (build AU) =====
// Edge's speech recogniser listens to the Windows default microphone, whatever microphone the page opened. On 10 Dec 2026 that default was the laptop's
// "Microphone Array (Realtek)" and the recogniser heard none of 17 commands, while the voice notes (opened on the Oculus headset mic) were clear.
// The start screen shows a light: green when the Windows default input is the headset mic, red when it is anything else.
// A web page cannot change Windows settings, so clicking the light asks Windows to run the Shofar mic helper (Tools\Shofar mic, installed once with
// "Install Shofar mic.cmd"). The helper makes the headset mic the default, remembers the old default, and puts it back when the game closes:
// the page pings the helper every 3 s and says goodbye when the tab closes; 90 s without a ping also counts as closed.
const MICL = { def: '', lastLab: '', probeT: 0, ok: null, helper: false, asked: 0, timer: null, ping: null };
const MICL_PORT = 47321, MICL_URL = 'http://127.0.0.1:' + MICL_PORT + '/';
// build BJ (Tov 12 Dec: Edge kept asking for the mic right after the VR session started): a page opened from a file keeps no mic permission,
// so every fresh microphone request can bring Edge's prompt back. Link adds sound devices when the headset session starts, and that fired this read,
// whose probe opened a new stream. The light only shows on the start screen, so it now reads only there, and probes at most once a minute.
function miclOnMenu() { const m = $('menu'); return !!m && m.style.display !== 'none'; }
async function miclRead() { if (!miclOnMenu() || (navigator.xr && renderer.xr.isPresenting)) return;
  try { const d = (await navigator.mediaDevices.enumerateDevices()).find(x => x.kind === 'audioinput' && x.deviceId === 'default');
    let lab = d ? d.label.replace(/^Default\s*-\s*/i, '') : '';
    // build AV: on the AU flight Edge listed the microphones without names (a page opened from a file), so the light never knew. The default device's own
    // track carries its name: open it briefly. Only when the list has no names, and not more often than every 10 s.
    /* BL (BK flight: Edge asked again on the start menu after the headset session, log 'mic request 7 by miclRead'): the open microphone already carries the name */
    if (!lab) { const lt = VOICE.stream && VOICE.stream.getAudioTracks().find(t => t.readyState === 'live'); if (lt && lt.label) lab = MICL.lastLab = lt.label; }
    if (!lab && !MICL.lastLab && (!MICL.probeT || performance.now() - MICL.probeT > 60000)) { MICL.probeT = performance.now();
      try { const s = await navigator.mediaDevices.getUserMedia({ audio: true }), t = s.getAudioTracks()[0]; lab = t ? t.label : ''; s.getTracks().forEach(x => x.stop()); MICL.lastLab = lab; } catch (e) {} }
    else if (!lab) lab = MICL.lastLab || '';
    if (lab !== MICL.def) { MICL.def = lab; if (lab) log('mic light: Windows default input is ' + lab); }
    MICL.ok = lab ? /oculus|quest|meta|headset|rift/i.test(lab) && !MIC_BAD.test(lab) : null;
  } catch (e) { MICL.ok = null; }
  miclShow(); }
function miclShow() { const b = $('micl'), t = $('micltext'); if (!b) return;
  b.style.background = MICL.ok ? '#1f9d3a' : MICL.ok === false ? '#c62828' : '#555';
  b.title = MICL.ok ? 'Windows uses the headset mic' : 'Click to make the headset mic the Windows default';
  t.textContent = MICL.ok ? 'Headset mic is the Windows default' + (MICL.helper ? '. It goes back to your usual mic when the game closes.' : '.')
    : MICL.ok === false ? 'Windows default mic is ' + MICL.def + '. Voice commands need the headset mic: click the light.'
    : 'Mic light waits for the microphone permission (tick Voice notes).';
  if (!MICL.ok && MICL.asked && performance.now() - MICL.asked > 6000) t.textContent += ' Nothing changed: run "Install Shofar mic.cmd" in Downloads\\Shofar\\Tools\\Shofar mic once, then click again.'; }
function miclClick() {
  if (MICL.ok) { miclRead(); return; }
  MICL.asked = performance.now(); log('mic light: asked the helper to switch to the headset mic');
  const a = document.createElement('a'); a.href = 'shofar-mic:set'; document.body.appendChild(a); a.click(); a.remove();   /* Windows runs the helper; Edge may ask once */
  setTimeout(miclProbe, 2500); setTimeout(miclProbe, 6000); setTimeout(() => { MICL.probeT = 0; MICL.lastLab = ''; miclRead(); }, 3000); setTimeout(() => { MICL.probeT = 0; miclRead(); }, 7000); setTimeout(miclShow, 6500); }
// Is the helper running? A refused connection rejects the fetch; any answer resolves it (the response itself is opaque).
function miclProbe() { fetch(MICL_URL + 'hello', { mode: 'no-cors', cache: 'no-store' }).then(() => { if (!MICL.helper) { MICL.helper = true; log('mic light: helper running, pinging it'); }
    if (!MICL.ping) MICL.ping = setInterval(() => fetch(MICL_URL + 'ping', { mode: 'no-cors', cache: 'no-store' }).catch(() => {}), 3000); miclShow(); }).catch(() => {}); }
function miclInit() {
  const vb = ($('vcbox') || $('voicebox')) && ($('vcbox') || $('voicebox')).parentNode; if (!vb || $('micl')) return;
  const row = document.createElement('div'); row.style.cssText = 'display:flex;align-items:center;gap:8px;margin-top:8px;padding:6px 8px;border:1px solid #2f6f96;border-radius:4px';
  row.innerHTML = '<button id="micl" style="width:22px;height:22px;border-radius:50%;border:2px solid #ddd;cursor:pointer;flex:none;background:#555"></button><span id="micltext"></span>';
  vb.parentNode.insertBefore(row, vb.nextSibling); $('micl').onclick = miclClick;
  if (navigator.mediaDevices) navigator.mediaDevices.addEventListener('devicechange', miclRead);
  MICL.timer = setInterval(miclRead, 3000); miclRead(); miclProbe();
  addEventListener('pagehide', () => { if (MICL.helper) try { navigator.sendBeacon(MICL_URL + 'bye', 'bye'); } catch (e) {} }); }
