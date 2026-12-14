// ===== BX: depth in passes, in place of three.js's logarithmic depth buffer =====
// BW profile (14 Dec 2026): the logarithmic depth buffer writes depth from every pixel's shader, so the graphics card can no longer skip pixels hidden
// behind nearer ones. Behind the cockpit and inside the bays it shaded every hidden wall: switching it off cut the frame cost by 44% at the start, 50% on
// Shilo's pad and 59% on Yehoshua's pad. Plain 24-bit depth cannot span 3 cm to 3,000 km in one go, so the frame is drawn in passes, each with its own near
// and far limits, the depth cleared between them:
//   1 SKY: Gilad, its atmosphere and ring, the moon, the sun, and any ship or station over 30 km away (depth 100 m to 4,000 km)
//   2 WORLD: everything else outside your craft (near limit half the gap to the nearest hull or ship, 0.3 to 10 m)
//   3 CRAFT: your cockpit, your Gidon, the HUD and your hands (3 cm to 200 m)
// Close to a hull (docked, on a pad, in a bay) the craft joins the world pass with a 3 cm near limit, so clamps and pad gear in front of your hull still
// hide it; ships and stations over 2 km away then go in a pass of their own first, so their depth stays fine.
// ?logdepth in the address brings back the old single pass with the logarithmic depth buffer, for comparison.
const DEPTH = { on: !LOGZ, sky: 3e4, frame: 0, merged: false, nearW: 1, shadowEvery: 1, sh: 0, gpu: null, gpuMs: [], vis: new Map() };
const _dpv = new THREE.Vector3(), _dpq = new THREE.Vector3();
// the cockpit lamp lives at the scene root, so every pass sees the same lights and no shader is rebuilt when the craft is hidden
if (DEPTH.on) { cockpit.remove(pitLight); scene.add(pitLight); }
const DP_SHCAM = new THREE.PerspectiveCamera(1, 1, 1e9, 2e9), DP_RT = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: true });   // sees nothing: used only to redraw the sun's shadow map with every caster in place
function dpRing(p) { const l = _dpv.copy(p).sub(ring.position).applyQuaternion(_dpqI.copy(ring.quaternion).invert()), r = Math.hypot(l.x, l.y);
  return Math.hypot(l.z, Math.max(0, RING_IN - r, r - RING_OUT)); }
const _dpqI = new THREE.Quaternion();
// distance from you to the nearest surface of each far body
function dpFarBodies() { const p = S.pos; return [[planet, p.distanceTo(planet.position) - PR], [atmo, p.distanceTo(atmo.position) - PR * 1.03], [ring, dpRing(p)], [moon, p.distanceTo(moon.position) - MOON_R], [sunSprite, 1e6]]; }
// the gap to the nearest thing outside your craft: hulls, ships, the moon's ground
function dpClear() { let c = 1e9; for (const so of SOLIDS) if (so.o.visible) c = Math.min(c, hullSd(so, S.pos));
  for (const e of ENTS) if (!e.dead && e.obj.visible && e.obj !== gidon) c = Math.min(c, e.obj.position.distanceTo(S.pos) - 16);
  c = Math.min(c, S.pos.distanceTo(moon.position) - MOON_R, S.pos.distanceTo(planet.position) - PR); return c; }
// a perspective matrix keeps its field of view; only the two depth terms change
function dpNF(cam, n, f) { const e = cam.projectionMatrix.elements; e[10] = -(f + n) / (f - n); e[14] = -2 * f * n / (f - n); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); }
function dpSetCam(cam, vr, n, f) { if (vr) { const ac = renderer.xr.getCamera(); dpNF(ac, n, f); for (const c of ac.cameras) dpNF(c, n, f); } else dpNF(cam, n, f); }
function drawScene(cam, opt = {}) {
  if (!DEPTH.on) { renderer.render(scene, cam); return; }
  if (pitLight.parent === scene) pitLight.position.set(0, 1.75, -2.6).add(cockpit.position).applyQuaternion(craft.quaternion).add(craft.position);
  const vr = !opt.flat && renderer.xr.isPresenting, xr = renderer.xr, bg = scene.background, ac = renderer.autoClear, sa = renderer.shadowMap.autoUpdate;
  // remember what the game itself shows and hides, and give it back exactly
  const kids = [...world.children, ...scene.children], was = kids.map(o => o.visible);
  const sky = new Set(), cp = cam.getWorldPosition(_dpq);
  for (const [o, d] of dpFarBodies()) if (o.visible && d > DEPTH.sky) sky.add(o);
  for (const c of CONTACTS) { const o = c.obj; if (o.parent === world && o.visible && o.position.distanceTo(S.pos) - (c.r || 0) > DEPTH.sky) sky.add(o); }
  const clr = dpClear(), merged = !opt.pod && clr < 25;   /* the target camera: depth starts at half the gap to the nearest hull or 30% of the range to its target, whichever is nearer */
  const nearW = opt.pod ? Math.min(2000, Math.max(0.5, Math.min(clr * 0.5, opt.pod * 0.3))) : merged ? 0.03 : Math.min(10, Math.max(0.3, clr * 0.5));
  DEPTH.merged = merged; DEPTH.nearW = nearW;
  // in a bay the world pass reaches in to 3 cm, so ships and stations over 2 km away get their own pass first
  const mid = new Set(); if (merged) for (const c of CONTACTS) { const o = c.obj; if (o.parent === world && o.visible && !sky.has(o) && o.position.distanceTo(S.pos) - (c.r || 0) > 2000) mid.add(o); }
  // the sun's shadow map: redrawn with every caster in place, before any pass hides anything (every frame, or 15 times a second when docked or slow)
  renderer.shadowMap.autoUpdate = false;
  if (!opt.noShadow && (DEPTH.sh++ % DEPTH.shadowEvery) === 0) { const prev = renderer.getRenderTarget(), xe = xr.enabled; xr.enabled = false; renderer.setRenderTarget(DP_RT); scene.background = null;
    renderer.shadowMap.needsUpdate = true; renderer.render(scene, DP_SHCAM); renderer.setRenderTarget(prev); xr.enabled = xe; scene.background = bg; }
  if (vr) { xr.cameraAutoUpdate = false; xr.updateCamera(cam); }
  const lights = o => o.isLight || o === world, show = test => { for (let i = 0; i < kids.length; i++) kids[i].visible = was[i] && test(kids[i]); world.visible = true; };
  const isWorld = o => o.parent === world, extra = o => o.parent === scene && !lights(o) && o !== sunSprite;
  let calls = 0, tris = 0; const pass = (test, n, f, clearAll) => { show(test); dpSetCam(cam, vr, n, f); renderer.autoClear = clearAll; if (!clearAll) renderer.clearDepth(); renderer.render(scene, cam); scene.background = null; calls += renderer.info.render.calls; tris += renderer.info.render.triangles; };
  try {
    pass(o => lights(o) || sky.has(o), 100, 4e6, true);
    if (mid.size) pass(o => lights(o) || mid.has(o), 1500, 3e6, false);
    pass(o => lights(o) || (isWorld(o) && !sky.has(o) && !mid.has(o)) || (merged && extra(o)), nearW, 3e6, false);
    if (!merged && !opt.pod) pass(o => lights(o) || extra(o), 0.03, 200, false);
  } finally { for (let i = 0; i < kids.length; i++) kids[i].visible = was[i]; scene.background = bg; renderer.autoClear = ac; renderer.shadowMap.autoUpdate = sa; if (vr) xr.cameraAutoUpdate = true; if (!vr) cam.updateProjectionMatrix(); }
  renderer.info.render.calls = calls; renderer.info.render.triangles = tris; }
// ---- GPU time per frame, for the 5 s performance line (BX fix 5). Uses the browser's GPU timer where it is offered. ----
{ const gl = renderer.getContext(), x = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  DEPTH.gpu = x ? { x, q: [], live: null } : null; log('GPU timer: ' + (x ? 'offered' : 'not offered by this browser') + '; depth ' + (DEPTH.on ? 'in passes' : 'logarithmic (?logdepth)')); }
function gpuBegin() { const G = DEPTH.gpu; if (!G || G.live) return; const gl = renderer.getContext(); G.live = gl.createQuery(); gl.beginQuery(G.x.TIME_ELAPSED_EXT, G.live); }
function gpuEnd() { const G = DEPTH.gpu; if (!G || !G.live) return; const gl = renderer.getContext(); gl.endQuery(G.x.TIME_ELAPSED_EXT); G.q.push(G.live); G.live = null;
  while (G.q.length) { const q = G.q[0]; if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) break; const bad = gl.getParameter(G.x.GPU_DISJOINT_EXT); const ns = gl.getQueryParameter(q, gl.QUERY_RESULT); gl.deleteQuery(q); G.q.shift(); if (!bad) DEPTH.gpuMs.push(ns / 1e6); }
  if (G.q.length > 8) { gl.deleteQuery(G.q.shift()); } }
function gpuTake() { const a = DEPTH.gpuMs.splice(0); if (!a.length) return ''; a.sort((p, q) => p - q); return `, GPU ${(a.reduce((s, v) => s + v, 0) / a.length).toFixed(1)} ms (slowest tenth ${a[Math.floor(a.length * 0.9)].toFixed(1)})`; }
