// Shofar: Look Test. By Tov Binyamin Brog. Build 1.
// THREE comes from the build: three.js sits in the same script, wrapped in its own scope, so no blob or module import is needed.
const $ = id => document.getElementById(id);
// cockpit typefaces must be ready before any screen or label is drawn to a canvas
await Promise.all(['500 16px Oxanium', '600 16px Oxanium', '700 16px Oxanium', '16px Exo2', '600 16px Exo2', '700 16px Exo2'].map(f => document.fonts.load(f))).catch(() => {});
const Q = new URLSearchParams(location.search);
const SHOT = Q.get('shot');            // still-render mode for concept renders
// Replay mode (?replay=<seed>) runs the game deterministically for regression checks: seeded random numbers, a fixed time step stepped by the test,
// no rendering, and log times taken from the game clock. Two random streams, so model building and the simulation cannot shift each other:
// grnd for building ships and stations, srnd for everything that happens in flight. Outside replay mode both are plain Math.random.
const REP = { on: Q.has('replay'), t: 0, dt: 1 / 72 };
function mulberry(s) { s >>>= 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const srnd = REP.on ? mulberry(+Q.get('replay') || 1) : Math.random, grnd = REP.on ? mulberry((+Q.get('replay') || 1) ^ 0x9E3779B9) : Math.random, vrnd = REP.on ? mulberry((+Q.get('replay') || 1) ^ 0x51ED270B) : Math.random;   /* vrnd: sparks and other looks only, so effects never shift the flight (7 Dec 2026) */
const LOG = [];
// every log line is saved at once, so the log survives a frozen page; the next load shows the previous run under the menu
let PREV_LOG = ''; try { PREV_LOG = localStorage.getItem('shofarLog') || ''; } catch (e) {}
function log(m) { const t = (REP.on ? REP.t : performance.now() / 1000).toFixed(1); LOG.push(t + ' s  ' + m); try { localStorage.setItem('shofarLog', LOG.join('\n')); } catch (e) {} const el = $('vrlog'); if (el) el.textContent = LOG.slice(-80).join('\n'); }
addEventListener('error', e => log('error: ' + e.message));
const D2R = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
let quality = +(Q.get('q') ?? (() => { try { return localStorage.getItem('shofarQ') ?? 1; } catch (e) { return 1; } })());
const TEX = [512, 1024, 2048][quality] || 1024;

// ask for a headset-compatible graphics context at page load, so the browser settles on the headset's GPU before anything is built
const glCanvas = document.createElement('canvas');
let glCtx = null; try { glCtx = glCanvas.getContext('webgl2', { alpha: true, depth: true, stencil: false, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: !!SHOT, powerPreference: 'high-performance', xrCompatible: true }); } catch (e) {}
const renderer = new THREE.WebGLRenderer(Object.assign({ antialias: true, logarithmicDepthBuffer: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!SHOT }, glCtx ? { canvas: glCanvas, context: glCtx } : {}));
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
