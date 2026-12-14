// Frame-cost probe (BX prep): places you in six spots, then times each part of a frame in software rendering.
// Software GPU timings are relative only: they show which part of the picture costs most, never headset fps.
// node tools/perfprobe.js [file.html] [WxH]   -> JSON per spot on stdout
const { chromium } = require('playwright'); const path = require('path');
const FILE = process.argv[2] || path.join(__dirname, '..', 'dist', 'index.html');
const [W, H] = (process.argv[3] || '1280x720').split('x').map(Number);
const SPOTS = {
  // the opening start, nose toward Shilo
  start: `reset();`,
  // 3 km off Shilo, whole station in view
  shilo_out: `S.pos.set(BAY.c.x + 600, BAY.c.y + 400, BAY.mouth + 3000); look(new THREE.Vector3(0, 0, 0));`,
  // parked on pad 3 in Shilo's bay, facing out of the mouth (where the BL flight ran at 18-25 fps)
  shilo_pad: `const p = BAY.pads[2]; S.pos.set(p.x, BAY.floor + 3.4, p.z); look(new THREE.Vector3(p.x, BAY.floor + 3.4, BAY.mouth + 200));`,
  // facing the bay's back wall from the pad
  shilo_pad_back: `const p = BAY.pads[2]; S.pos.set(p.x, BAY.floor + 3.4, p.z + 30); look(new THREE.Vector3(p.x, BAY.floor + 3.4, BAY.c.z - 500));`,
  // Yehoshua middle-deck pad, doors open, facing the doors (BL flight: 16-18 fps here)
  yeh_pad: `YB.door = 1; yDoorPose(1); const A = v => yehoshua.localToWorld(new THREE.Vector3(...v)).sub(world.position); S.pos.copy(A([0, YB.floor + 3.4, YB.pad.z])); look(A([0, YB.floor + 3.4, YB.doorZ]));`,
  // raid at gate three: 900 m behind the lead raider, Magen flight in
  raid: `spawnRaid(); for (let i = 0; i < 300; i++) { clockT += 1 / 30; updateTraffic(1 / 30); updateWar(1 / 30); updateFleet(1 / 30); updateLife(1 / 30); }
    const e = raid.list.find(x => !x.dead) || raid.list[0], tp = e.obj.position.clone(), f = new THREE.Vector3(0, 0, -1).applyQuaternion(e.obj.quaternion);
    S.pos.copy(tp).addScaledVector(f, -900); look(tp);`,
  // planet ahead, 30 km off the lane end
  planet: `S.pos.copy(LANE_E).add(new THREE.Vector3(0, 0, 0)); look(PC);` };
const PROBE = `(() => {
  const gl = renderer.getContext(), fin = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  const time = (fn, n = 3) => { fn(); fin(); const t = []; for (let i = 0; i < n; i++) { const t0 = performance.now(); fn(); fin(); t.push(performance.now() - t0); } t.sort((a, b) => a - b); return +t[n >> 1].toFixed(1); };
  const R = () => (typeof drawScene === 'function' ? drawScene(camera) : renderer.render(scene, camera));   /* BX and later draw in depth passes */
  const out = {};
  out.draws = (R(), renderer.info.render.calls); out.tris = Math.round(renderer.info.render.triangles / 1000) + 'k';
  out.full = time(R);
  // shadow pass alone: the same frame with the sun's shadow map frozen
  renderer.shadowMap.autoUpdate = false; R(); out.noShadowUpdate = time(R); renderer.shadowMap.autoUpdate = true;
  // the screens and HUD canvases redrawn and sent to the GPU
  out.screensHud = time(() => { drawScreens(); drawHud(); R(); }) - out.full;
  out.pod = time(() => renderPod(1));
  // each big group hidden in turn
  const names = { station, yehoshua, benayahu, yoav, planet, cockpit, gidon, hud, craft };
  const label = o => { for (const k in names) if (names[k] === o) return k; return (o.name || o.type) + ':' + o.children.length; };
  const groups = [...world.children, ...scene.children.filter(o => o !== world)].filter(o => o.visible && (o.isMesh || o.isGroup || o.isPoints || o.isSprite || o.isInstancedMesh));
  const per = [];
  if (!window.__noGroups) for (const o of groups) { o.visible = false; R(); const d = out.draws - renderer.info.render.calls; const ms = time(R, 1); o.visible = true; per.push([label(o), +(out.full - ms).toFixed(1), d]); }
  per.sort((a, b) => b[1] - a[1]); out.groups = per.filter(x => x[1] > 0.5 || x[2] > 20).slice(0, 12);
  // transparent and additive draws: overdraw suspects
  let tr = 0, add = 0; scene.traverseVisible(o => { if (o.material && o.isMesh) { const m = Array.isArray(o.material) ? o.material[0] : o.material; if (m.transparent) tr++; if (m.blending === THREE.AdditiveBlending) add++; } }); out.transparentMeshes = tr; out.additive = add;
  // CPU: each system for 30 steps of a 30 Hz frame, ms per step
  const cpu = (fn) => { const t0 = performance.now(); for (let i = 0; i < 30; i++) fn(1 / 30); return +((performance.now() - t0) / 30).toFixed(2); };
  out.cpu = { flight: cpu(flight), traffic: cpu(updateTraffic), war: cpu(updateWar), fleet: cpu(updateFleet), life: cpu(updateLife), tutor: cpu(updateTutor), screens: cpu(() => drawScreens()), hud: cpu(() => drawHud()), list: cpu(() => drawList()) };
  return out; })()`;
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: W, height: H } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + FILE + '?q=1&debug'); await p.waitForFunction(() => document.getElementById('menu').style.display === 'flex', null, { timeout: 300000 });
  await p.click('#fly'); await p.waitForTimeout(2000); if (process.env.NOGROUPS) await p.evaluate(() => { window.__noGroups = true; });
  await p.evaluate(() => __yeh.run(`renderer.setAnimationLoop(null); renderer.setPixelRatio(1); renderer.setSize(innerWidth, innerHeight); window.__look = to => { const m = new THREE.Matrix4().lookAt(S.pos, to, new THREE.Vector3(0, 1, 0)); S.q.setFromRotationMatrix(m); S.vel.set(0, 0, 0); S.spd = 0; S.thr = 0; lookYaw = lookPitch = 0; }; 0`));
  const want = process.argv[4] ? process.argv[4].split(',') : Object.keys(SPOTS); const res = {};
  for (const s of want) {
    const r = await p.evaluate(src => __yeh.run(src), `(() => { const look = window.__look; ${SPOTS[s]} paused = false; for (let i = 0; i < 4; i++) frame(); paused = true; return 0; })()`).catch(e => 'setup error ' + e.message);
    if (r !== 0) { res[s] = r; continue; }
    res[s] = await p.evaluate(src => __yeh.run(src), PROBE).catch(e => 'probe error ' + e.message);
    console.error(s, JSON.stringify(res[s]));
  }
  console.log(JSON.stringify({ file: path.basename(FILE), size: W + 'x' + H, res, errs: errs.slice(0, 5) }, null, 1)); await b.close(); })();
