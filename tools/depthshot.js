// Reversed-depth check (BX prep): same spots drawn with the build as is and with a variant file; saves stills and says if EXT_clip_control is there.
// node tools/depthshot.js variant.html outdir
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
const BASE = process.env.BASE || path.join(__dirname, '..', 'dist', 'index.html'), VAR = process.argv[2], OUT = process.argv[3] || '/tmp/depth';
fs.mkdirSync(OUT, { recursive: true });
const SPOTS = { start: `reset();`, yeh_pad: `YB.door = 1; yDoorPose(1); const A = v => yehoshua.localToWorld(new THREE.Vector3(...v)).sub(world.position); S.pos.copy(A([0, YB.floor + 3.4, YB.pad.z])); look(A([0, YB.floor + 3.4, YB.doorZ]));`,
  planet: `S.pos.copy(LANE_E); look(PC);`,
  shilo_pad: `const p = BAY.pads[2]; S.pos.set(p.x, BAY.floor + 3.4, p.z); look(new THREE.Vector3(p.x, BAY.floor + 3.4, BAY.mouth + 200));`,
  shilo_out: `S.pos.set(BAY.c.x + 600, BAY.c.y + 400, BAY.mouth + 3000); look(new THREE.Vector3(0, 0, 0));`,
  yeh_far: `S.pos.copy(yehoshua.position).add(new THREE.Vector3(2500, 600, 6000)); look(yehoshua.position);`,
  moon: `S.pos.copy(moon.position).add(new THREE.Vector3(0, 0, MOON_R + 800)); look(moon.position.clone().add(new THREE.Vector3(30000, 0, 0)));` };
(async () => { const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const [tag, file] of [['base', BASE], ['var', VAR]]) {
    const p = await b.newPage({ viewport: { width: 960, height: 540 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
    await p.goto('file://' + file + '?q=1&debug'); await p.waitForFunction(() => document.getElementById('menu').style.display === 'flex', null, { timeout: 300000 });
    await p.click('#fly'); await p.waitForTimeout(2000);
    const ext = await p.evaluate(() => __yeh.run(`renderer.setAnimationLoop(null); renderer.setPixelRatio(1); renderer.setSize(innerWidth, innerHeight); window.__look = to => { const m = new THREE.Matrix4().lookAt(S.pos, to, new THREE.Vector3(0, 1, 0)); S.q.setFromRotationMatrix(m); S.vel.set(0, 0, 0); S.spd = 0; S.thr = 0; lookYaw = lookPitch = 0; }; [!!renderer.getContext().getExtension('EXT_clip_control'), renderer.capabilities.reverseDepthBuffer, renderer.capabilities.logarithmicDepthBuffer]`));
    for (const s in SPOTS) { await p.evaluate(src => __yeh.run(src), `(() => { const look = window.__look; ${SPOTS[s]} paused = false; for (let i = 0; i < 3; i++) frame(); paused = true; return 0; })()`); await p.screenshot({ path: path.join(OUT, tag + '_' + s + '.png') }); }
    console.log(tag, 'clip_control/reverse/log', JSON.stringify(ext), 'errors', errs.slice(0, 3)); await p.close(); }
  await b.close(); })();
