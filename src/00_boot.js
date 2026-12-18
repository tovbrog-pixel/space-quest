// Shofar: Look Test. By Tov Binyamin Brog. Build 1.
// THREE comes from the build: three.js sits in the same script, wrapped in its own scope, so no blob or module import is needed.
const $ = id => document.getElementById(id);
// cockpit typefaces must be ready before any screen or label is drawn to a canvas
await Promise.all(['500 16px Oxanium', '600 16px Oxanium', '700 16px Oxanium', '16px Exo2', '600 16px Exo2', '700 16px Exo2'].map(f => document.fonts.load(f))).catch(() => {});
const Q = new URLSearchParams(location.search);
const SHOT = Q.get('shot');            // still-render mode for concept renders
const LOG = [];
// every log line is saved at once, so the log survives a frozen page; the next load shows the previous run under the menu
let PREV_LOG = ''; try { PREV_LOG = localStorage.getItem('shofarLog') || ''; } catch (e) {}
function log(m) { const t = (performance.now() / 1000).toFixed(1); LOG.push(t + ' s  ' + m); try { localStorage.setItem('shofarLog', LOG.join('\n')); } catch (e) {} const el = $('vrlog'); if (el) el.textContent = LOG.slice(-80).join('\n'); }
addEventListener('error', e => log('error: ' + e.message));
// CJ: crash-proof frame loop. A fault inside one frame is caught, logged with where it happened, and the next frame still draws. Each part of the frame
// (flight, traffic, war, damage, each fighter's AI, the screens, the HUD, the scene draw) runs under its own guard, so a fault in one never skips the others:
// a display fault cannot cost a damage update. A fault that repeats every frame writes at most 5 lines per run, then one line when it clears.
const FAULT = { frame: 0, total: 0, runs: new Map(), throwIn: '', once: false };
function faultWhere(e) {   // stack frames as file:line in the source modules (build.js appends SHOFAR_SRC, the page line where each module starts)
  const map = window.SHOFAR_SRC || [], out = [];
  for (const ln of String((e && e.stack) || '').split('\n').slice(1)) { const m = ln.match(/^\s*at\s+(?:(\S+)\s+\()?.*?:(\d+):(\d+)\)?\s*$/) || ln.match(/^(\S*)@.*?:(\d+):(\d+)$/); if (!m) continue;
    const line = +m[2]; let f = null; for (const x of map) { if (x[0] <= line) f = x; else break; } out.push((m[1] ? m[1] + ' ' : '') + (f ? f[1] + ':' + (line - f[0]) : 'page line ' + line)); if (out.length >= 4) break; }
  return out.length ? ' | at ' + out.join(' < ') : ''; }
function fault(name, e) { FAULT.total++; let r = FAULT.runs.get(name); if (!r) FAULT.runs.set(name, r = { frames: 0, lines: 0, seen: -1, ok: -1, msg: '' });
  if (r.seen !== FAULT.frame) { r.seen = FAULT.frame; r.frames++; }
  const msg = (e && e.message) || String(e); if (r.lines < 5) { r.lines++; r.msg = msg; log('Frame error (recovered) in ' + name + ': ' + msg + faultWhere(e) + (r.lines === 5 ? ' [5 lines; quiet until it clears]' : '')); } }
function faultTick() {   // once a frame: a part that ran clean in the last frame, with no failure, ends its run (a part that did not run at all, such as the screens
  // drawn 8 times a second, keeps its run open; a part called many times a frame, such as each fighter's AI, needs a whole frame with no failure)
  for (const [name, r] of FAULT.runs) if (r.ok === FAULT.frame && r.seen !== FAULT.frame) { if (r.frames > 1 || r.lines > 1) log('Frame error cleared in ' + name + ' after ' + r.frames + ' frame' + (r.frames > 1 ? 's' : '')); FAULT.runs.delete(name); }
  FAULT.frame++; }
function guard(name, fn, a, b) { try { if (FAULT.throwIn === name) { if (FAULT.once) FAULT.throwIn = ''; throw new Error('test fault in ' + name); } const v = fn(a, b); if (FAULT.runs.size) { const r = FAULT.runs.get(name); if (r) r.ok = FAULT.frame; } return v; } catch (e) { fault(name, e); } }
// test keys: Ctrl+Alt+F throws one fault in the screens; Ctrl+Alt+Shift+F starts or stops a fault in the screens on every frame
addEventListener('keydown', e => { if (e.code !== 'KeyF' || !e.ctrlKey || !e.altKey || e.repeat) return; e.preventDefault();
  if (e.shiftKey) { const on = FAULT.throwIn !== 'screens' || FAULT.once; FAULT.throwIn = on ? 'screens' : ''; FAULT.once = false; log('test fault: every frame in screens ' + (on ? 'started' : 'stopped')); }
  else { FAULT.throwIn = 'screens'; FAULT.once = true; log('test fault: one frame in screens'); } });
const D2R = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
let quality = +(Q.get('q') ?? (() => { try { return localStorage.getItem('shofarQ') ?? 1; } catch (e) { return 1; } })());
const TEX = [512, 1024, 2048][quality] || 1024;

// ask for a headset-compatible graphics context at page load, so the browser settles on the headset's GPU before anything is built
const glCanvas = document.createElement('canvas');
let glCtx = null; try { glCtx = glCanvas.getContext('webgl2', { alpha: true, depth: true, stencil: false, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: !!SHOT, powerPreference: 'high-performance', xrCompatible: true }); } catch (e) {}
const LOGZ = Q.has('logdepth');   // BX: depth is drawn in passes (13_zdepth.js); ?logdepth brings back the logarithmic depth buffer
const renderer = new THREE.WebGLRenderer(Object.assign({ antialias: true, logarithmicDepthBuffer: LOGZ, powerPreference: 'high-performance', preserveDrawingBuffer: !!SHOT }, glCtx ? { canvas: glCanvas, context: glCtx } : {}));
{ const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); log('graphics card: ' + (x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER))); }   /* names the GPU the browser picked: the laptop's NVIDIA or its Intel */
log('graphics context: ' + (glCtx ? 'headset-compatible requested, got ' + !!(glCtx.getContextAttributes() || {}).xrCompatible : 'default'));
let glBusy = false, glLostAt = 0;   // true while the scene is rebuilt after the browser replaces the graphics context
renderer.setPixelRatio(SHOT ? 1 : Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local');
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.03, 3e6);
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

// floating origin: the player sits at the scene origin; the world group moves round it (positions kept in doubles)
const world = new THREE.Group(); scene.add(world);
const SUN = new THREE.Vector3(0.55, 0.38, 0.74).normalize();   // direction toward the star
const sunLight = new THREE.DirectionalLight(0xfff1dc, 4.2); scene.add(sunLight); scene.add(sunLight.target);
sunLight.castShadow = true; sunLight.shadow.mapSize.set(quality ? 2048 : 1024, quality ? 2048 : 1024);
const SC = sunLight.shadow.camera; SC.left = -60; SC.right = 60; SC.top = 60; SC.bottom = -60; SC.near = 1; SC.far = 4000;
sunLight.shadow.bias = -0.0004; sunLight.shadow.normalBias = 0.04;
const fill = new THREE.HemisphereLight(0x3a4a66, 0x22242a, 0.75); scene.add(fill);   // faint planetshine and nebula fill
const progress = (f, msg) => { $('loadbar').firstChild.style.width = (f * 100) + '%'; if (msg) $('loadmsg').textContent = msg; };
const nextFrame = () => new Promise(r => setTimeout(r, 0));
