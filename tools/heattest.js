// Heat and coast check (build BR): heat builds with throttle and boost, drains through the radiators, coast holds velocity with cold engines,
// trim pushes a little and warms a little, boost ends a coast, the heat limit locks boost, radiators add radar return, the voice phrases land,
// and an unknown "Computer, ..." phrase goes to Claude (stubbed here). Writes stills to the folder given. node tools/heattest.js [outdir]
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs'); const out = process.argv[2] || '/tmp/heat'; fs.mkdirSync(out, { recursive: true });
(async () => { const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.join(__dirname, '..', 'dist', 'index.html') + '?q=0&debug'); await p.waitForFunction(() => document.getElementById('menu').style.display === 'flex', null, { timeout: 200000 });
  await p.click('#fly'); await p.waitForTimeout(1500);
  const run = s => p.evaluate(s => __yeh.run(s), s);
  // fly n seconds of game time far from everything
  await run('window.__fly = (sec, fn) => { for (let t = 0; t < sec; t += 0.1) { clockT += 0.1; if (fn) fn(t); flight(0.1); updateWar(0.1); } }; __dbg.noRaid(); S.pos.set(0, 60000, 300000); S.vel.set(0, 0, -91); S.thr = 0.35; S.emcon = true; S.jam = false; 0');
  const st = () => run('JSON.stringify({ heat: +EW.heat.toFixed(3), plume: +EW.ir.toFixed(2), hullIr: +EW.hullIr.toFixed(2), irKm: +(ewRanges().ir / 1000).toFixed(2), rad: EW.rad, radT: +EW.radT.toFixed(2), coast: S.coast, assist: S.assist, v: Math.round(S.vel.length()), lock: EW.heatLock, echoK: +radEcho().toFixed(2) })').then(JSON.parse);
  const res = {}, fail = [], ok = (c, m) => { if (!c) fail.push(m); };
  await run('__fly(300); 0'); res.cruise35 = await st(); ok(res.cruise35.heat > 0.15 && res.cruise35.heat < 0.3, 'assist 35% equilibrium heat');
  await run('S.thr = 1; __fly(300); 0'); res.cruise100 = await st(); ok(res.cruise100.heat > 0.5 && res.cruise100.heat < 0.75, 'assist 100% equilibrium heat');
  await run('keys.Tab = true; __fly(7); keys.Tab = false; 0'); res.afterBoost = await st(); ok(res.afterBoost.heat > res.cruise100.heat + 0.12, 'boost heats');
  // coast: plume gone, speed held while turning, heat drains slowly with radiators in
  await run('coastSet(true, "test"); 0'); const v0 = (await st()).v;
  await run('__fly(60, () => { keys.ArrowUp = true; }); keys.ArrowUp = false; 0'); res.coast60 = await st();
  ok(res.coast60.coast && Math.abs(res.coast60.v - v0) < 2, 'coast holds speed while pitching'); ok(res.coast60.plume < 0.02, 'coast plume cold'); ok(res.coast60.heat < res.afterBoost.heat, 'heat drains in coast');
  await run('radSet(true, "test"); __fly(60); 0'); res.radOut60 = await st(); ok(res.radOut60.radT === 1 && res.radOut60.heat < res.coast60.heat * 0.2, 'radiators out drain fast'); ok(res.radOut60.echoK > 1.3, 'radiators add radar return');
  res.model = await run('JSON.stringify(__heat.rad())');
  await run('radSet(false, "test"); __fly(5); 0'); res.radIn = await st(); ok(res.radIn.radT === 0 && res.radIn.echoK === 1, 'radiators fold');
  // trim: the throttle pushes with cold gas, warming a little
  const h0 = res.radIn.heat; await run('S.q.setFromUnitVectors(new THREE.Vector3(0, 0, -1), S.vel.clone().normalize()); S.w.set(0, 0, 0); 0'); await run('keys.KeyW = true; __fly(3); keys.KeyW = false; 0'); res.trim = await st(); ok(res.trim.v > res.radIn.v + 12 && res.trim.v < res.radIn.v + 18, 'trim pushes about 15 m/s in 3 s'); res.trimHeat = +(res.trim.heat - h0 * Math.exp(-3 / 150)).toFixed(4);
  // boost ends a coast and restores assist
  await run('keys.Tab = true; __fly(0.3); keys.Tab = false; 0'); res.boostEnds = await st(); ok(!res.boostEnds.coast && res.boostEnds.assist, 'boost ends coast, assist back');
  // heat limit locks boost
  await run('EW.heat = 0.99; __fly(0.2); keys.Tab = true; __fly(1); keys.Tab = false; 0'); res.limit = await st(); res.limitBoosting = await run('S.boosting'); ok(res.limit.lock && !res.limitBoosting, 'heat limit locks boost');
  await run('S.thr = 0; radSet(true, "t"); __fly(60); 0'); res.unlock = await st(); ok(!res.unlock.lock, 'boost unlocks when cool');
  await run('radSet(false, "t"); EW.heat = 0; 0');
  // radar cross-section by face (ship pointing along -z, radiators in), and the same with radiators out
  res.rcs = JSON.parse(await run('S.q.identity(); EW.radT = 0; const f = v => +ewRcs(new THREE.Vector3(...v).normalize()).toFixed(2); const o = { nose: f([0, 0, -1]), nose30: f([0.5, 0, -0.866]), broadside: f([1, 0, 0]), side80: f([0.985, 0, 0.17]), top: f([0, 1, 0]), belly: f([0, -1, 0]), tail: f([0, 0, 1]), faces: [ewFace(new THREE.Vector3(1, 0, 0)), ewFace(new THREE.Vector3(0.9, 0, -0.43)), ewFace(new THREE.Vector3(0, 0, 1))] }; EW.radT = 1; o.broadsideRadOut = f([1, 0, 0]); EW.radT = 0; JSON.stringify(o)'));
  ok(res.rcs.nose === 0.3 && res.rcs.broadside === 1.3 && Math.abs(res.rcs.side80 - 1) < 0.03 && res.rcs.tail === 0.8 && res.rcs.top === 1.15, 'rcs table'); ok(res.rcs.broadsideRadOut > 1.7, 'rcs radiators out');
  // voice phrases, as hands-free would send them
  const phrases = { 'computer dump radiators': true, 'computer retract radiators': false, 'computer deploy the radiators': true, 'computer close radiators': false, 'computer radiators out': true, 'computer fold radiators': false, 'computer open radiators': true, 'computer stow the radiators': false, 'computer vent heat': true, 'computer radiators in': false };
  res.voice = {}; for (const [ph, want] of Object.entries(phrases)) { const lab = await run('__vc.run(' + JSON.stringify(ph) + ')'); await run('__fly(0.1); 0'); const s = await st(); res.voice[ph] = lab + ' -> ' + s.rad; ok(s.rad === want, 'voice: ' + ph); }
  for (const [ph, want] of [['computer coast', true], ['computer coast off', false], ['computer go cold', true], ['computer engines on', false], ['computer cut engines', true], ['computer end coast', false]]) { const lab = await run('__vc.run(' + JSON.stringify(ph) + ')'); const s = await st(); res.voice[ph] = lab + ' -> ' + s.coast; ok(s.coast === want, 'voice: ' + ph); }
  res.voice['computer heat status'] = await run('__vc.run("computer heat status"); msg');
  res.noWake = await run('String(__vc.match("radiators out"))');
  // Claude reads a phrase the grammar does not know (aiCall stubbed: no network in the test)
  res.ai = await run('AI.on = true; AI.key = "test"; AI.bad = false; window.__aiSeen = null; aiCall = async (sys, msgs, schema) => { if (!schema.properties || !schema.properties.command) return null; __aiSeen = { n: schema.properties.command.enum.length, said: msgs[0].content, hasEnd: schema.properties.command.enum.includes("end flight") }; return { command: "radiators out" }; }; __vc.run("computer get rid of some of this heat please"); 0');
  await p.waitForTimeout(300); res.aiSeen = await run('JSON.stringify(__aiSeen)'); res.aiRad = (await st()).rad; ok(res.aiRad === true, 'AI fallback ran the command'); ok(!JSON.parse(res.aiSeen).hasEnd, 'AI list has no end flight');
  res.aiLog = await run('LOG.filter(l => /VOICE AI CMD/.test(l)).slice(-2)');
  res.log = await run('LOG.filter(l => / (heat|coast|radiators): /.test(l)).slice(-12)');
  // stills: the plate, the cockpit, and the ship from outside with radiators out and in
  await run('S.pos.set(0, 60000, 300000); S.vel.set(0, 0, -150); EW.heat = 0.62; S.coast = false; coastSet(true, "still"); radSet(true, "still"); EW.radT = 1; HEATP.key = ""; heatDraw(); 0');
  fs.writeFileSync(path.join(out, 'heat_plate.png'), Buffer.from((await run('heatC.toDataURL()')).split(',')[1], 'base64'));
  await run('updateWar(0.05); camera.fov = 34; camera.updateProjectionMatrix(); head.rotation.set(0.1, -17.5 * Math.PI / 180, 0, "YXZ"); 0'); await p.waitForTimeout(800); await p.screenshot({ path: path.join(out, 'cockpit_heat.png') });
  await run('camera.fov = 72; camera.updateProjectionMatrix(); head.rotation.set(-0.08, 0, 0, "YXZ"); 0'); await p.waitForTimeout(800); await p.screenshot({ path: path.join(out, 'cockpit_wide.png') });
  await run('head.rotation.set(-0.35, 2.55, 0, "YXZ"); 0'); await p.waitForTimeout(800); await p.screenshot({ path: path.join(out, 'over_shoulder_out.png') });
  await run('radSet(false, "still"); EW.radT = 0; updateWar(0.05); 0'); await p.waitForTimeout(800); await p.screenshot({ path: path.join(out, 'over_shoulder_in.png') });
  console.log(JSON.stringify(res, null, 1)); console.log('errors:', errs.slice(0, 5)); console.log(fail.length ? 'FAIL: ' + fail.join('; ') : 'PASS'); await b.close(); process.exit(fail.length ? 1 : 0); })();
