// Stills of the two bay entrances (build AZ): Yehoshua's blast doors shut and open, Shilo's bay field. node tools/bayshots.js
const { chromium } = require('playwright'); const path = require('path');
const SHOTS = {
  yeh_doors_shut: `YB.door = 0; yDoorPose(0); const A = v => yehoshua.localToWorld(new THREE.Vector3(...v)).sub(world.position); shotSet(A([26, 10, YB.doorZ - 260]), A([0, -2, YB.doorZ]), yehoshua.position, 900);`,
  yeh_doors_open: `YB.door = 0.62; yDoorPose(0.62); const A = v => yehoshua.localToWorld(new THREE.Vector3(...v)).sub(world.position); shotSet(A([26, 10, YB.doorZ - 260]), A([0, -2, YB.doorZ]), yehoshua.position, 900);`,
  yeh_pad: `YB.door = 1; yDoorPose(1); YB.cleared = true; const A = v => yehoshua.localToWorld(new THREE.Vector3(...v)).sub(world.position); shotSet(A([0, 6, YB.doorZ - 140]), A([0, -14, YB.pad.z]), yehoshua.position, 400);`,
  yeh_carts: `YB.door = 1; yDoorPose(1); CS = SITE_YEH; if (!SITE_YEH.crew.carts.length) crewInit(); const P = YB.pad, F = YB.floor, A = v => yehoshua.localToWorld(new THREE.Vector3(...v)).sub(world.position); shotSet(A([P.x + 4, F + 9, P.z + 72]), A([P.x - 4, F + 1, P.z + 40]), yehoshua.position, 120);`,
  shilo_pads: `BAYF.k = 0; BAYF.m.visible = false; BAY.my = 3; padLightsTo(3); BAY.cleared = true; for (const g of BAY.padLights) { g.material.color.setHex(0x30ff5a); g.material.opacity = 1; } shotSet(new THREE.Vector3(BAY.c.x + 10, BAY.floor + 40, BAY.mouth - 6), new THREE.Vector3(BAY.c.x + 10, BAY.floor, BAY.c.z - 30), BAY.c, 400);`,
  shilo_field: `BAYF.k = 1; BAYF.m.visible = true; BAYF.mat.uniforms.a.value = 1; BAYF.mat.uniforms.t.value = 3.3; shotSet(new THREE.Vector3(BAY.c.x + 170, BAY.c.y + 45, BAY.mouth + 330), new THREE.Vector3(BAY.c.x, BAY.c.y - 10, BAY.mouth), BAY.c, 400);` };
(async () => { const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const want = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SHOTS);
  for (const s of want) { const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && /Shader|THREE/.test(m.text())) errs.push(m.text().slice(0, 600)); });
    await p.goto('file://' + path.join(__dirname, '..', 'dist', 'index.html') + '?q=' + (process.env.Q || 2) + '&debug&shot=none'); await p.waitForFunction(() => window.__ready, null, { timeout: 300000 });
    await p.evaluate(x => __yeh.run(x), '(() => {' + SHOTS[s] + ' placeWorld(); for (let i = 0; i < 3; i++) renderer.render(scene, camera); })()'); await p.waitForTimeout(4000);
    await p.screenshot({ path: path.join(__dirname, '..', 'renders', s + '.png') }); console.log(s, errs.slice(0, 3).join(' | ')); await p.close(); }
  await b.close(); })();
