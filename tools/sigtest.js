// Wake meter check (build BB): steps through quiet, radar on, jammer on, boost and a gun burst, then puts a raider 6 km out and checks the meter
// reads the same ranges the raiders use. Writes canvas and cockpit stills to the folder given (default /tmp/sig). node tools/sigtest.js [outdir]
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs'); const out = process.argv[2] || '/tmp/sig'; fs.mkdirSync(out, { recursive: true });
(async () => { const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.join(__dirname, '..', 'dist', 'index.html') + '?q=0&debug'); await p.waitForFunction(() => document.getElementById('menu').style.display === 'flex', null, { timeout: 200000 });
  await p.click('#fly'); await p.waitForTimeout(1500);
  const run = s => p.evaluate(s => __yeh.run(s), s);
  const snap = async n => { const d = await run('sigDraw(); SIG.key = ""; sigDraw(); sigC.toDataURL()'); fs.writeFileSync(path.join(out, n + '.png'), Buffer.from(d.split(',')[1], 'base64')); };
  const state = () => run('const R = ewRanges(), ec = sigEcho(); JSON.stringify({ emit: R.heard, echo: Math.round(ec), heat: Math.round(R.ir), flash: Math.round(R.eo), why: sigWhy(R, ec), raiders: sigRaiders().map(Math.round) })');
  const res = {};
  await run('__dbg.noRaid(); S.emcon = true; S.jam = false; S.thr = 0; S.boosting = false; S.cruiseOn = false; EW.ir = EW_SIG.ir.base; EW.eoT = -99; for (let i = 0; i < 8; i++) updateWar(0.05); 0');
  res.quiet = JSON.parse(await state()); await snap('1_quiet');
  await run('toggleEmcon(); for (let i = 0; i < 4; i++) updateWar(0.05); 0'); res.radar = JSON.parse(await state()); await snap('2_radar');
  await run('S.jam = true; for (let i = 0; i < 4; i++) updateWar(0.05); 0'); res.jam = JSON.parse(await state()); await snap('3_jam');
  await run('S.jam = false; S.emcon = true; S.thr = 1; S.boosting = true; for (let i = 0; i < 80; i++) { ewSignature(0.1); } for (let i = 0; i < 4; i++) updateWar(0.05); 0'); res.boost = JSON.parse(await state()); await snap('4_boost');
  await run('S.thr = 0; S.boosting = false; EW.ir = EW_SIG.ir.base; EW.eoT = clockT; for (let i = 0; i < 3; i++) updateWar(0.05); 0'); res.flash = JSON.parse(await state()); await snap('5_flash');
  // a raider 6 km out, radar on: the EMIT bar reaches past it
  await run('EW.eoT = -99; S.emcon = false; __dbg.spawnRaid(); { const L = ENTS.filter(x => x.fac === "mid" && x.kind === "fighter" && !x.dead && !x.drone); L.forEach((e, i) => { e.obj.position.copy(S.pos).add(new THREE.Vector3(i ? 9e5 : 0, 0, -6000).applyQuaternion(S.q)); e.vel.set(0, 0, 0); }); } for (let i = 0; i < 10; i++) updateWar(0.05); emitters(); 0');
  res.raider = JSON.parse(await state()); await snap('6_raider_radar'); res.raiderAgree = await run('const out = []; for (let k = 0; k < 6; k++) { S.vel.set(0, 0, -[0, 10, 30, 60, 90, 0][k]).applyQuaternion(S.q); S.emcon = k > 2; emitters(); const e = ENTS.find(x => x.fac === "mid" && x.kind === "fighter" && !x.dead && !x.drone && x.obj.position.distanceTo(S.pos) < 7000); const d = e.obj.position.distanceTo(S.pos), ec = sigEcho(); out.push([Math.round(ec), Math.round(d), ec > d, ewOwn(e) === "RDR"]); } S.vel.set(0, 0, 0); out');
  res.raiderKnows = await run('const e = ENTS.find(x => x.fac === "mid" && x.kind === "fighter" && !x.dead && !x.drone && x.obj.position.distanceTo(S.pos) < 7000); e ? String(ewKnows(e)) : "none"');
  await run('S.emcon = true; for (let i = 0; i < 4; i++) updateWar(0.05); emitters(); 0'); res.raiderQuiet = JSON.parse(await state());
  res.raiderKnowsQuiet = await run('const e = ENTS.find(x => x.fac === "mid" && x.kind === "fighter" && !x.dead && !x.drone && x.obj.position.distanceTo(S.pos) < 7000); e ? String(ewKnows(e)) : "none"'); await snap('7_raider_quiet');
  await run('for (let i = 0; i < 40; i++) { clockT += 0.1; updateWar(0.1); } 0');
  res.log = await run('LOG.filter(l => /wake:/.test(l)).slice(-6)');
  // cockpit still: turn the head to the meter, then a wide view from the seat
  await run('S.emcon = false; head.rotation.set(0, 0, 0); 0'); await p.waitForTimeout(500);
  await run('camera.fov = 30; camera.updateProjectionMatrix(); head.rotation.set(0.16, 17.5 * Math.PI / 180, 0, "YXZ"); 0'); await p.waitForTimeout(800); await p.screenshot({ path: path.join(out, '8_cockpit_meter.png') });
  await run('camera.fov = 72; camera.updateProjectionMatrix(); head.rotation.set(-0.08, 0, 0, "YXZ"); 0'); await p.waitForTimeout(800); await p.screenshot({ path: path.join(out, '9_cockpit_wide.png') });
  console.log(JSON.stringify(res, null, 1)); console.log('errors:', errs.slice(0, 5)); await b.close(); })();
