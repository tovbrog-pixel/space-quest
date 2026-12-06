// ---------- menu, VR session, main loop, still renders ----------
progress(0.95, 'Final checks...');
await nextFrame();
const gloveGeo = bbox(0.08, 0.04, 0.12, 0.015), gloveMat = new THREE.MeshStandardMaterial({ color: 0x2b2722, roughness: 0.85 });
grips = [0, 1].map(i => { const g = renderer.xr.getControllerGrip(i); head.add(g); g.add(new THREE.Mesh(gloveGeo, gloveMat)); return g; });
// an index finger on each glove, along the controller's pointing line; its tip presses panels (12_point.js)
const fingerGeo = bbox(0.017, 0.017, 0.135, 0.006).translate(0, 0, -0.0325), tipGeo = new THREE.SphereGeometry(0.0095, 12, 8).translate(0, 0, -0.1), tipMat = new THREE.MeshStandardMaterial({ color: 0x8a7f72, roughness: 0.7 });
ctrls = [0, 1].map(i => renderer.xr.getController(i));
[0, 1].forEach(i => { for (const [o, kind] of [[ctrls[i], 'pointer'], [grips[i], 'grip']]) { o.addEventListener('connected', e => { o.userData.hand = e.data && e.data.handedness; if (kind === 'grip') log('controller connected: ' + o.userData.hand + ' hand in slot ' + i); }); o.addEventListener('disconnected', () => { if (kind === 'grip') log('controller lost: ' + o.userData.hand + ' hand, slot ' + i); o.userData.hand = null; }); } });
[0, 1].forEach(i => { const c = renderer.xr.getController(i); head.add(c); c.add(new THREE.Mesh(fingerGeo, gloveMat)); c.add(new THREE.Mesh(tipGeo, tipMat)); });
function showMenu(v) { $('menu').style.display = v ? 'flex' : 'none'; $('hud').style.display = v ? 'none' : 'block'; }
{ const sel = $('start'); sel.innerHTML = START.map(p => `<option value="${p.id}">${p.name}</option>`).join(''); sel.value = startId;
  sel.onchange = e => { startId = e.target.value; try { localStorage.setItem('shofarStart', startId); } catch (er) {} reset(); }; }
$('quality').value = String(quality); $('quality').onchange = e => { try { localStorage.setItem('shofarQ', e.target.value); } catch (er) {} location.reload(); };
$('fly').onclick = () => { startAudio(); paused = false; showMenu(false); if ($('tutbox').checked) tutStart(); else { if (TUT.on) tutQuit(); radioId('start'); } };
$('vrbtn').onclick = () => enterVR();
{ const lb = document.createElement('label'); lb.innerHTML = '<input type="checkbox" id="capsbox"> Radio captions'; $('quality').parentNode.parentNode.appendChild(lb); $('capsbox').onchange = () => toggleCaps();
  const tb = document.createElement('label'); tb.innerHTML = '<input type="checkbox" id="tutbox"> Start with the tutorial (check ride with Shofar Lead). Untick to fly without it.'; tb.style.cssText = 'display:block;margin-top:8px;padding:6px 8px;border:1px solid #2f6f96;border-radius:4px'; lb.parentNode.appendChild(tb); let done = false; try { done = localStorage.getItem('shofarTut') === 'done'; } catch (e) {} $('tutbox').checked = !done && !SHOT && !Q.has('debug'); }
$('copylog').onclick = () => { navigator.clipboard?.writeText(LOG.join('\n')).catch(() => {}); };
if (PREV_LOG) { const d = document.createElement('details'); d.innerHTML = '<summary>Log of the previous run</summary><pre id="prevlog"></pre>'; $('copylog').parentNode.after(d); $('prevlog').textContent = PREV_LOG; }
let xrOK = null, vrPending = false, vrStart = 0, xrErr = false, xrBlocked = false;
function setStatus(t) { $('vrstatus').textContent = t; }
async function pollXR() { if (!navigator.xr) { setStatus('This browser has no WebXR. Use Edge or Chrome with Meta Horizon Link running.'); return; }
  try { const ok = await navigator.xr.isSessionSupported('immersive-vr'); if (ok !== xrOK) { xrOK = ok; log('headset check: ' + (ok ? 'found' : 'not found')); }
    if (!renderer.xr.isPresenting && !vrPending) setStatus(ok ? 'Headset found. Press Enter VR (or V). Opening the session can take about a minute.' : 'No headset yet. Checking again every 3 s; start Link and the page will find it.'); } catch (e) { if (!xrErr) log('check failed: ' + e.message);   // logged once: this check repeats every 3 s and used to fill the log
    if (/permissions policy/i.test(e.message)) { xrBlocked = true; if (!xrErr) log('this page is inside a preview frame that blocks VR; open the downloaded file directly in Chrome or Edge'); setStatus('VR is blocked here: this page is running inside a preview frame. Download the file and open it directly in Chrome or Edge.'); } xrErr = true; } }
if (navigator.xr) navigator.xr.addEventListener('devicechange', pollXR); if (!SHOT) { setInterval(pollXR, 3000); pollXR(); }
async function enterVR() { if (renderer.xr.isPresenting || vrPending) return; if (!navigator.xr) { setStatus('No WebXR in this browser.'); return; }
  vrPending = true; vrStart = performance.now(); startAudio(); log('requesting immersive-vr session');
  const tick = setInterval(() => { if (vrPending) setStatus(`Opening the headset session: ${((performance.now() - vrStart) / 1000) | 0} s. Put the headset on.`); }, 1000);
  try { const ses = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor'] }); log('session opened after ' + ((performance.now() - vrStart) / 1000).toFixed(1) + ' s');
    ses.addEventListener('end', () => { log('session ended'); pointOff(); head.position.copy(EYE); head.rotation.set(0, 0, 0); camera.position.set(0, 0, 0); setStatus('VR ended. Press Enter VR to go back in.'); showMenu(true); paused = true; });
    // three.js r170 resizes the page canvas to the headset buffer when a session starts; r128 (the SPAD) leaves it alone. Keep it as it is.
    const sz = renderer.setSize, pr = renderer.setPixelRatio; renderer.setSize = () => {}; renderer.setPixelRatio = () => {};
    try { renderer.xr.setFoveation(1); log('handing the session to three.js'); await renderer.xr.setSession(ses); } finally { renderer.setSize = sz; renderer.setPixelRatio = pr; }
    { const bl = ses.renderState.baseLayer; log('three.js took the session; headset buffer ' + (bl ? bl.framebufferWidth + ' x ' + bl.framebufferHeight : 'unknown') + ', page canvas ' + renderer.domElement.width + ' x ' + renderer.domElement.height); }
    paused = false; showMenu(false); extView = false; setTimeout(recenter, 800); audioCheck('at headset start'); if ($('tutbox').checked) tutStart(); else if (TUT.on) tutQuit(); setTimeout(() => { if (renderer.xr.isPresenting) restartAudio('headset session running'); }, 2000); say('In VR. A recenters your seat.'); }
  catch (e) { log('VR failed: ' + e.message); setStatus('The headset did not open (' + e.message + '). Press Enter VR to try again.'); }
  finally { vrPending = false; clearInterval(tick); } }
// ---------- loop ----------
// compile every shader off the main thread before the first frame; the target camera draws without tone mapping, so it has its own set
async function warmShaders() { const t0 = performance.now(), rt = renderer.getRenderTarget();
  await renderer.compileAsync(scene, camera);
  renderer.setRenderTarget(podRT); try { await renderer.compileAsync(scene, podCam); } finally { renderer.setRenderTarget(rt); }
  log('shaders compiled: ' + renderer.info.programs.length + ' programs in ' + ((performance.now() - t0) / 1000).toFixed(1) + ' s'); }
// a graphics context loss empties the baked sky and every shader: hold the frames, rebuild, then carry on
renderer.domElement.addEventListener('webglcontextlost', () => { glBusy = true; glLostAt = performance.now(); log('graphics context lost' + (vrPending ? ' while opening the headset session' : '')); });
renderer.domElement.addEventListener('webglcontextrestored', async () => { log('graphics context restored; rebuilding sky and shaders');
  try { bakeSky(); await warmShaders(); } catch (e) { log('rebuild failed: ' + e.message); }
  glBusy = false; clock.getDelta(); log('rebuild done ' + ((performance.now() - glLostAt) / 1000).toFixed(1) + ' s after the loss'); });
let vrFrames = 0;
const clock = new THREE.Clock(); let clockT = 0, scrT = 0, hudT0 = 0, perfT = 0, frames = 0, ftSum = 0, lastErr = '';
reset();
function placeWorld() {
  world.position.copy(S.pos).negate(); craft.quaternion.copy(S.q); craft.position.set(0, 0, 0);
  sunSprite.position.copy(SUN).multiplyScalar(1.5e6);
  sunLight.position.copy(SUN).multiplyScalar(2000).add(shadowCenter); sunLight.target.position.copy(shadowCenter); }
const shadowCenter = new THREE.Vector3();
function frame() { if (glBusy) return; const t0 = performance.now(); try { frameBody(); } catch (e) { if (e.message !== lastErr) { lastErr = e.message; log('error: ' + e.message + ' ' + (e.stack || '').split('\n')[1]); } try { renderer.render(scene, camera); } catch (e2) {} }
  frames++; ftSum += performance.now() - t0;
  if (renderer.xr.isPresenting) { if (vrFrames++ < 3) log('VR frame ' + vrFrames + ': ' + (performance.now() - t0).toFixed(0) + ' ms, ' + renderer.info.programs.length + ' programs'); } else vrFrames = 0; }
let listT0 = 0;
function frameBody() {
  const raw = clock.getDelta(), dt = Math.min(raw, 0.05), rt = Math.min(raw, 1); const vr = renderer.xr.isPresenting;
  // the radio runs on wall-clock time so a recorded voice never gets cut off or overlapped by a slow frame
  if (!paused && !SHOT) { clockT += dt; flight(dt); updateTraffic(dt); updateAmbient(rt); updateRadio(rt); updateComm(rt); updateWar(dt); updateFleet(dt); updateLife(dt); updateTutor(dt); }
  if (msgT > 0) msgT -= dt;
  placeWorld(); updatePlanet(clockT); laneDiscMat.uniforms.uT.value = clockT;
  for (const b of station.userData.beacons) b.material.opacity = (clockT % 2) < 0.25 ? 1 : 0.15;
  for (const gt of gates) for (let i = 0; i < gt.userData.lights.length; i++) gt.userData.lights[i].material.opacity = ((clockT * 3 - i * 0.25) % 3) < 0.5 ? 1 : 0.25;
  const thrG = S.boosting ? 1.4 : 0.35 + S.thr * 0.8; for (const gl of gidon.userData.glows) { gl.material.opacity = Math.min(1, thrG); gl.scale.setScalar(2 + thrG * 1.4); }
  // cameras: cockpit, outside view, or free look on screen
  if (!vr && !SHOT) { if (extView) { head.position.set(0, 5.5, 26); head.rotation.set(-0.12, 0, 0); camera.rotation.set(0, 0, 0); cockpit.visible = false; }
    else { head.position.copy(EYE); head.rotation.set(0, 0, 0); camera.rotation.set(lookPitch, lookYaw, 0, 'YXZ'); cockpit.visible = true; } }
  stick.rotation.set(-input.pitch * 0.3, 0, -input.roll * 0.3); throttle.rotation.x = 0.5 - S.thr * 1.0;
  if (!paused || SHOT) { scrT -= dt; if (scrT < 0) { scrT = 0.12; drawScreens(); } if (listOn) { listT0 -= dt; if (listT0 < 0) { listT0 = 0.4; drawList(); } } hudT0 -= dt; if (hudT0 < 0) { hudT0 = 0.05; drawHud(); } updateBracket(); }
  sound.update(dt); sound.listen();
  if (!vr) { const sp = Math.round(S.lane ? S.spd : S.vel.length()); $('hud').innerHTML = helpOn ? `${sp} m/s &middot; throttle ${Math.round(S.thr * 100)}% &middot; ${target ? 'target ' + known(target).name : 'no target'}<br><span style="color:#8fa2b4">Mouse steers &middot; W/S throttle &middot; A/D roll &middot; Tab boost &middot; C cruise &middot; T target &middot; K controls &middot; H hides this</span>${msgT > 0 ? '<br><span style="color:#ffd88a">' + msg + '</span>' : ''}` : ''; }
  updatePod(dt); renderPod(vr ? 3 : 2);
  renderer.render(scene, camera);
  perfT += dt; if (perfT > 5 && !paused) { log(`frame ${(ftSum / frames).toFixed(1)} ms cpu, ${renderer.info.render.calls} draws, ${(renderer.info.render.triangles / 1000) | 0}k tris${vr ? ', VR' : ''}`); perfT = 0; frames = 0; ftSum = 0; }
}
// ---------- still renders for the concept boards (page opened with ?shot=name) ----------
const showGidon = buildGidon({ stores: 'ew' }), showOrev = buildOrev(); world.add(showGidon); world.add(showOrev); showGidon.visible = showOrev.visible = false;
function hero(obj, P, dist, front, bias) { // camera on the sunlit side; ship turned three-quarters toward or away from it
  const c = SUN.clone().add(new THREE.Vector3(...bias)).normalize(); const side = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), c).normalize();
  const f = side.clone().multiplyScalar(1 - Math.abs(front)).addScaledVector(c, front).normalize(); obj.visible = true; obj.position.copy(P); yaw(obj, f); obj.updateMatrixWorld(true);
  shotSet(P.clone().addScaledVector(c, dist).add(new THREE.Vector3(0, dist * 0.12, 0)), P, P, dist * 0.9); }
let shotSet;
function shot(name) { cockpit.visible = name === 'cockpit'; gidon.visible = name === 'cockpit'; hud.visible = name === 'cockpit'; capPanel.visible = false;
  const set = (camPos, look, shadowAt, half = 60) => { S.pos.copy(camPos); const m = new THREE.Matrix4().lookAt(camPos, look, new THREE.Vector3(0, 1, 0)); S.q.setFromRotationMatrix(m); head.position.set(0, 0, 0);
    camera.rotation.set(0, 0, 0); shadowCenter.copy(shadowAt).sub(camPos); SC.left = SC.bottom = -half; SC.right = SC.top = half; SC.far = half * 6; SC.updateProjectionMatrix(); sunLight.shadow.camera.near = 1; };
  shotSet = set;
  const at = (o, local) => o.localToWorld(new THREE.Vector3(...local)).sub(world.position);   // world metres of a point given in an object's own frame
  world.position.set(0, 0, 0); world.updateMatrixWorld(true); camera.fov = 50; camera.updateProjectionMatrix();
  switch (name) {
    case 'gidon': hero(showGidon, new THREE.Vector3(500, 200, 3000), 19, 0.45, [-0.7, -0.4, -0.1]); break;
    case 'gidon_rear': hero(showGidon, new THREE.Vector3(400, 300, 3200), 21, -0.55, [-0.4, -0.3, -0.5]); break;
    case 'orev': hero(showOrev, new THREE.Vector3(-3000, -2500, -1000), 17, 0.4, [0.5, -0.35, -0.5]); break;
    case 'gidon_pit': { const P = new THREE.Vector3(500, 200, 3000); hero(showGidon, P, 19, 0.45, [-0.7, -0.4, -0.1]); const q = showGidon.quaternion, L = v => P.clone().add(new THREE.Vector3(...v).applyQuaternion(q)); shotSet(L([2.6, 1.9, -5.8]), L([0, 1.1, -2.2]), P, 20); break; }
    case 'orev_front': case 'orev_under': case 'orev_pit': case 'orev_side': { const P = new THREE.Vector3(-3000, -2500, -1000); hero(showOrev, P, 17, 0.4, [0.5, -0.35, -0.5]); const q = showOrev.quaternion, L = v => P.clone().add(new THREE.Vector3(...v).applyQuaternion(q));
      const V = { orev_front: [[6, 3, -17], [0, 0, 0]], orev_under: [[7, -9, 8], [0, 0, 0]], orev_pit: [[2.4, 1.5, -5.6], [0, 0.9, -2.4]], orev_side: [[-16, 1.5, 2], [0, 0, 0]] }[name]; shotSet(L(V[0]), L(V[1]), P, 20); break; }
    case 'emblem': { const P = new THREE.Vector3(500, 200, 3000); hero(showGidon, P, 19, 0.45, [-0.7, -0.4, -0.1]); const q = showGidon.quaternion, L = v => P.clone().add(new THREE.Vector3(...v).applyQuaternion(q));
      shotSet(L([3.3, 3.6, 5.8]), L([3.7, -0.4, 4.3]), P, 20); break; }
    case 'names': set(at(benayahu, [95, 8, 84]), at(benayahu, [0, 4, 84]), benayahu.position, 160); break;
    // weapon close-ups, all from the sunlit starboard side
    case 'guns_main': camera.fov = 40; camera.updateProjectionMatrix(); set(at(benayahu, [34, 40, -168]), at(benayahu, [0, 27, -112]), benayahu.position, 160); break;
    case 'guns_muzzle': camera.fov = 30; camera.updateProjectionMatrix(); set(at(benayahu, [16, 33, -160]), at(benayahu, [0, 28.5, -137]), benayahu.position, 160); break;
    case 'guns_energy': camera.fov = 36; camera.updateProjectionMatrix(); set(at(benayahu, [52, 40, -22]), at(benayahu, [13, 24, 4]), benayahu.position, 160); break;
    case 'guns_broadside': camera.fov = 36; camera.updateProjectionMatrix(); set(at(benayahu, [58, 8, -2]), at(benayahu, [20, -2, 22]), benayahu.position, 160); break;
    case 'guns_pd': camera.fov = 32; camera.updateProjectionMatrix(); set(at(benayahu, [30, 30, 104]), at(benayahu, [12, 21, 91]), benayahu.position, 160); break;
    case 'torpedoes': camera.fov = 34; camera.updateProjectionMatrix(); set(at(yoav, [150, 6, -260]), at(yoav, [60, -26, -198]), yoav.position, 520); break;
    case 'pylons': hero(showGidon, new THREE.Vector3(500, 200, 3000), 12, 0.7, [-0.5, -0.42, 0.1]); break;
    case 'missiles': camera.fov = 34; camera.updateProjectionMatrix(); set(at(benayahu, [44, 46, -64]), at(benayahu, [5, 23, -24]), benayahu.position, 160); break;
    case 'guns_cruiser': camera.fov = 42; camera.updateProjectionMatrix(); set(at(yoav, [120, 130, -520]), at(yoav, [0, 75, -360]), yoav.position, 520); break;
    case 'frigate': set(benayahu.position.clone().add(new THREE.Vector3(-170, 70, 300)), benayahu.position.clone().add(new THREE.Vector3(10, 10, 0)), benayahu.position, 160); break;
    case 'cruiser': set(yoav.position.clone().add(new THREE.Vector3(820, -260, 760)), yoav.position.clone().add(new THREE.Vector3(120, 30, 0)), yoav.position, 520); break;
    case 'battleship': set(yehoshua.position.clone().add(new THREE.Vector3(1500, -520, 1300)), yehoshua.position.clone().add(new THREE.Vector3(250, 80, 0)), yehoshua.position, 1000); break;
    case 'battleship_bow': { const Lb = yehoshua.userData.L; set(at(yehoshua, [Lb * 0.22, Lb * 0.07, -Lb * 1.0]), at(yehoshua, [0, -Lb * 0.01, -Lb * 0.15]), yehoshua.position, 1000); break; }
    case 'hangar': { camera.fov = 70; camera.updateProjectionMatrix(); const Lb = yehoshua.userData.L; set(at(yehoshua, [Lb * 0.006, Lb * 0.001, -Lb * 0.24]), at(yehoshua, [-Lb * 0.002, -Lb * 0.003, Lb * 0.05]), yehoshua.position, 400); break; }
    case 'freighter': { const F = freighters[0]; set(F.pos.clone().add(new THREE.Vector3(150, 45, 175)), F.pos.clone().add(new THREE.Vector3(-25, 0, 0)), F.pos, 120); break; }
    case 'station': camera.fov = 60; camera.updateProjectionMatrix(); set(new THREE.Vector3(1700, 620, 2900), new THREE.Vector3(150, -200, 0), new THREE.Vector3(), 2800); break;
    case 'gate': set(LANE_S.clone().addScaledVector(LANE_D, -900).add(new THREE.Vector3(260, 140, 0)), LANE_S.clone().addScaledVector(LANE_D, 3000), LANE_S, 300); break;
    case 'planet': { camera.fov = 70; camera.updateProjectionMatrix(); const n = LANE_E.clone().sub(PC).normalize(), tg = new THREE.Vector3().crossVectors(n, AXIS).normalize(); const cp = LANE_E.clone().addScaledVector(n, 30000); set(cp, cp.clone().addScaledVector(tg, 100000).addScaledVector(n, -60000), LANE_E, 60); break; }
    case 'cockpit': { camera.fov = 75; camera.updateProjectionMatrix(); startId = 'off'; reset(); head.position.copy(EYE); target = CONTACTS[3]; shadowCenter.set(0, 0, 0); SC.left = SC.bottom = -60; SC.right = SC.top = 60; SC.updateProjectionMatrix();
      radioId('start'); updateRadio(0.1); capsOn = true; capPanel.visible = true; setCaption(radioCur.who, radioCur.text); break; }
  }
  updateTraffic(0.001); placeWorld(); drawScreens(); drawHud(); updateBracket();
  for (let i = 0; i < 120; i++) updatePod(0.05); renderPod(1); if (name === 'cockpit') { listOn = true; listPanel.visible = true; drawList(); drawScreens(); }
  for (let i = 0; i < 3; i++) renderer.render(scene, camera); }
if (Q.has('debug')) window.__dbg = { fview: (off, fov) => { const e = ENTS.find(x => x.fac === 'isr' && x.kind === 'fighter' && !x.dead && !x.down && !x.gone && x.obj.visible && x.flt); if (!e) return null; for (const o of [cockpit, gidon, hud]) Object.defineProperty(o, 'visible', { get: () => false, set() {}, configurable: true }); paused = true; const o = e.obj; o.updateMatrixWorld(true); const tp = world.worldToLocal(o.getWorldPosition(new THREE.Vector3())), q = o.getWorldQuaternion(new THREE.Quaternion()); S.pos.copy(new THREE.Vector3(...off).applyQuaternion(q).add(tp)).sub(new THREE.Vector3().copy(EYE).applyQuaternion(S.q)); S.q.setFromRotationMatrix(new THREE.Matrix4().lookAt(S.pos, tp, new THREE.Vector3(0, 1, 0).applyQuaternion(q))); S.pos.copy(new THREE.Vector3(...off).applyQuaternion(q).add(tp)).sub(new THREE.Vector3().copy(EYE).applyQuaternion(S.q)); lookYaw = 0; lookPitch = 0; camera.fov = fov || 2 * Math.atan(11 / new THREE.Vector3(...off).length()) / D2R; camera.updateProjectionMatrix(); placeWorld(); return [e.name || e.call, e.flt && e.flt.name, e.pilot ? 'pilot' : '']; }, turnTrace: sec => { const f0 = new THREE.Vector3(0, 0, -1).applyQuaternion(S.q), pf = f0.clone(), pw = new THREE.Vector3(), w = new THREE.Vector3(), f = new THREE.Vector3(); let total = 0, maxRate = 0, flips = 0, minClr = 1e9, acc = 0, n = 0; const ser = []; for (let t = 0; t < sec; t += 1 / 30) { clockT += 1 / 30; flight(1 / 30); updateTraffic(1 / 30); updateWar(1 / 30); updateFleet(1 / 30); updateLife(1 / 30); f.set(0, 0, -1).applyQuaternion(S.q); const a = pf.angleTo(f) / D2R; total += a; maxRate = Math.max(maxRate, a * 30); w.crossVectors(pf, f); if (a * 30 > 4 && pw.lengthSq() > 0 && w.dot(pw) < 0) flips++; if (a * 30 > 4) pw.copy(w); pf.copy(f); if (S.followClr < minClr) minClr = S.followClr; acc += a; if (++n % 60 === 0) { ser.push(Math.round(acc / 2) + (S.followClr < 1e8 ? '!' + Math.round(S.followClr) : '') + '@' + Math.round(S.followD) + 'v' + Math.round(S.vel.length())); acc = 0; } } return { total: Math.round(total), net: Math.round(f0.angleTo(pf) / D2R), maxRate: Math.round(maxRate), flips, minClr: Math.round(minClr), d: Math.round(S.followD), on: S.match, ser: ser.join(' ') }; }, guide: vr => { const g = guideG, rows = GUIDE.map(r => [r[0], vr ? r[3] : r[1]]).filter(r => r[1]), out = []; for (const [f, k] of rows) { g.font = '600 29px Oxanium, sans-serif'; const a = g.measureText(f).width; g.font = '500 29px Oxanium, sans-serif'; const b = g.measureText(k).width; out.push([f, Math.round(a), k, Math.round(b)]); } return { rows: out, dy: Math.min(44, 720 / rows.length) }; }, guideImg: vr => { const p = renderer.xr; const was = p.isPresenting; try { Object.defineProperty(p, 'isPresenting', { value: vr, configurable: true, writable: true }); drawGuide(); } finally { p.isPresenting = was; } return guideC.toDataURL('image/png'); }, gfx: () => ({ draws: renderer.info.render.calls, tris: renderer.info.render.triangles, programs: renderer.info.programs.length, geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures }), ff: sec => { for (let t = 0; t < sec; t += 1 / 30) { clockT += 1 / 30; flight(1 / 30); updateTraffic(1 / 30); updateWar(1 / 30); updateFleet(1 / 30); updateLife(1 / 30); } }, zevach: () => spawnZevach(), tinfo: () => target && [target.name, target.obj.visible, target.ent && [target.ent.dead, target.ent.gone, target.ent.down], target.F && target.F.state, S.match, msg], wing: () => WING.list.map(F => [F.name, F.phase, Math.round(F.vulT), Math.round(F.t), F.members.map(e => (e.dead ? 'dead' : e.down ? 'down' : e.st) + ' ' + e.obj.position.toArray().map(v => Math.round(v / 100) / 10).join(',') + ' ' + Math.round(e.spd)).join(' | ')]), spawnRaid, zevPos: () => ZEV.obj.position.toArray(), zevDmg: () => [(ZEV.ent.scars || []).length, ZEV.mounts && ZEV.mounts.map(m => m.out ? 'out' : Math.round(m.hp ?? -1))], alt: () => Math.round(S.pos.distanceTo(PC) - PR), wingPos: n => { const L = WING.list[n].lead; return { p: L.obj.position.toArray(), f: new THREE.Vector3(0, 0, -1).applyQuaternion(L.obj.quaternion).toArray() }; }, wingHl: n => { const L = WING.list[n].lead; return [Math.round(L.sh), Math.round(L.hl), L.dead]; }, raidState: () => [raid.active, Math.round(raid.next), raid.list.map(e => (e.dead ? 'D' : e.gone ? 'G' : e.st) + Math.round(e.hl) + '@' + e.obj.position.toArray().map(v => Math.round(v / 1000)).join(','))], wingGap: () => WING.list.filter(F => F.wing && wingUp(F.wing) && wingUp(F.lead)).map(F => F.name + ' ' + Math.round(F.lead.obj.position.distanceTo(F.wing.obj.position))), wingW: n => { const F = WING.list[n]; return +F.lead.w.length().toFixed(3); }, ptTest: row => { if (!listPanel.visible) toggleList(); drawList(); scene.updateMatrixWorld(true); const o = new THREE.Object3D(); scene.add(o); const out = [LIST_ROWS.map(c => c.name)];
    const at = (z, back) => { const p = listPanel.localToWorld(new THREE.Vector3(0, (0.5 - (100 + row * 114 + 57) / 1024) * 0.373, z)), n = new THREE.Vector3(0, 0, 1).transformDirection(listPanel.matrixWorld); o.position.copy(p).addScaledVector(n, back); o.lookAt(o.position.clone().add(n)); o.updateMatrixWorld(true); };
    target = null; at(0.04, 0.1); out.push(['hover', pointHand('right', o, false, null), PT.hover.right, target && target.name]); at(0.0, 0.1); out.push(['touch', pointHand('right', o, false, null), target && target.name]);
    target = null; at(0.3, 0.1); pointHand('right', o, false, null); out.push(['ray hover', PT.hover.right, target && target.name]); out.push(['ray trigger', pointHand('right', o, true, null), target && target.name]); pointHand('right', null, false, null); scene.remove(o); return out; }, tut: () => [TUT.on, TUT.i, TUT_STEPS[TUT.i] && TUT_STEPS[TUT.i].id, radioQ.length], tutStart, tutSkip, tstate: () => [TUT.msl0, +TUT.hold.toFixed(2), +TUT.t.toFixed(1)], tutGo: i => { TUT.on = true; TUT.i = i - 1; radioQ.length = 0; tutNext(false); }, tutDrone: () => TUT.drone && { d: Math.round(TUT.drone.o.position.distanceTo(S.pos)), p: TUT.drone.o.position.toArray(), e: TUT.drone.e }, S, toggleEmcon, toggleJam, toggleList, dockClear2: dockClear, nextFriendly, stepRadarRange, toggleMatch, fstat: () => [S.match, !!S.follow, Math.round(S.followD || 0), Math.round(S.vel.length()), target && target.name], radar: () => [radarZ.mode, radarZ.i, radarRange()], sign: (p, y) => { FOLLOW_SIGN[0] = p; FOLLOW_SIGN[1] = y; }, rear: m => { if (m) rearCam.mode = m; return [rearCam.mode, pod.rear, rearCam.threat && rearCam.threat.name, +rearCam.hold.toFixed(2), rearCam.threat && Math.round(rearCam.threat.obj.position.distanceTo(S.pos))]; }, zev: () => ({ active: ZEV.active, sh: Math.round(ZEV.ent.sh), hl: Math.round(ZEV.ent.hl), d: Math.round(ZEV.obj.position.distanceTo(ZEV.hold)), homers: homers.length, bolts: bolts.length, msl: S.msl, lock: S.lock, money: S.money }), fireMissile, pick: n => { target = CONTACTS.find(c => c.name === n) || null; return !!target; }, life: () => LIFE.craft.map(c => [c.contact.name, c.pad, c.note, Math.round(c.spd), c.pos.toArray().map(Math.round).join(',')]), run: i => RUNS[i].go(), tp: (p, look) => { S.pos.set(...p); if (look) S.q.setFromRotationMatrix(new THREE.Matrix4().lookAt(S.pos, new THREE.Vector3(...look), new THREE.Vector3(0, 1, 0))); S.vel.set(0, 0, 0); S.spd = 0; S.thr = 0; S.w.set(0, 0, 0); }, dockClear, dockDepart, BAY, flights: () => FLIGHTS.map(f => [f.contact.name, f.contact.ent && f.contact.ent.st, f.g.position.toArray().map(Math.round).join(',')]), look: (y, p, fov) => { lookYaw = y; lookPitch = p; if (fov) { camera.fov = fov; camera.updateProjectionMatrix(); } }, S, freighters, setStart: id => { startId = id; reset(); }, lane: () => !!S.lane, LANE_S, LANE_D, get target() { return target && target.name; }, heard, pickTarget, setEmcon: v => { S.emcon = v; }, skipAmbient: () => { ambT = 0; }, get caps() { return capsOn; }, yehoshua, gidon, cockpit, updateTraffic, pod, updatePod, raid, spawnRaid, updateWar, ENTS, bolts, playerFire, flight, setTarget: i => { target = typeof i === 'number' ? CONTACTS[i] : i; }, listPanel, camera, get tgt() { return target; }, get msg() { return msgT > 0 ? msg : ''; } };
if (SHOT) { $('loading').style.display = 'none'; $('hud').style.display = 'none'; clockT = 37; shot(SHOT); window.__ready = true; }
else { progress(0.98, 'Compiling shaders...'); try { await warmShaders(); } catch (e) { log('shader warm-up failed: ' + e.message); }
  $('loading').style.display = 'none'; showMenu(true); renderer.setAnimationLoop(frame); log('ready: ' + renderer.info.programs.length + ' shader programs'); }