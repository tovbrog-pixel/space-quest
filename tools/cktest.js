// Build CK checks (19 Dec 2026): the fixes from Tov's CJ headset flight. node tools/cktest.js
// Order words, the bare "so far", one-word answers, the range by name, the stations' picture, time compression beside Shofar Two,
// his path round you to a far slot at 1,100 m/s, the loss log line, end-of-flight lines once, and the CREDITS strip (screenshot dist/ck_credits.png).
const { chromium } = require('playwright'); const path = require('path');
(async () => { const b = await chromium.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('https://api.anthropic.com/**', r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' },
    body: JSON.stringify({ id: 'm', type: 'message', role: 'assistant', model: 'x', stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify({ reply: 'Two, say again?', order: 'none', target: '', bearing_deg: 0, distance_m: 0, height_m: 0, standing: '', route: { steps: [], repeat: 0, speed: 0, on_hostile: 'ignore', hull_abort_pct: 0 }, action: 'none' }) }], usage: { input_tokens: 10, output_tokens: 10 } }) }));
  await p.goto('file://' + path.join(__dirname, '..', 'dist', 'index.html') + '?q=0&debug'); await p.waitForFunction(() => document.getElementById('menu').style.display === 'flex', null, { timeout: 200000 });
  await p.fill('#aikey', 'sk-ant-test-X'); await p.click('#aisave'); await p.click('#fly'); await p.waitForTimeout(1500);
  const R = s => p.evaluate(s => __yeh.run(s), s), fin = (t, id) => p.evaluate(([t, id]) => __vc.finish([t], id), [t, id]);
  const res = {}, fail = [], ex = (c, m) => { if (!c) fail.push(m); };
  await R(`(radioQ.length = 0, S.docked = false, S.pos.set(BAY.c.x + 30000, BAY.c.y, BAY.mouth + 60000), S.vel.set(0, 0, 0), 0)`);
  await fin('Shofar Two, join on me.', 901); await p.waitForTimeout(300); res.up = await R(`pwUp()`); ex(res.up, 'wingman up');
  // order words
  await R(`(PW.slot = pwMakeSlot(0, 22, 0), 0)`); res.notAhead = await p.evaluate(() => __ck.station('Shofar Two do not get in front of me move move')); ex(res.notAhead && res.notAhead[0] === 90, 'not ahead -> abeam');
  await R(`(PW.slot = pwMakeSlot(90, 20, 0), 0)`); res.moveOut = await p.evaluate(() => __ck.station('move out 20 meters')); ex(res.moveOut && res.moveOut[0] === 90 && res.moveOut[1] === 40, 'move out adds 20 m');
  res.ahead = await p.evaluate(() => __ck.station('take station 20 meters ahead')); ex(res.ahead && res.ahead[0] === 0, 'plain ahead still ahead');
  res.around = await p.evaluate(() => __ck.fast('fly around me, but stay within 5 kilometers')); ex(res.around && res.around.o === 'aroundme' && res.around.tp === '3000', 'around within 5 km');
  res.around2 = await p.evaluate(() => __ck.fast('just fly around me')); ex(res.around2 && res.around2.tp === '1500', 'around default');
  await fin('Shofar Two, just fly around me.', 902); res.route = await R(`[PW.order, PW.route && PW.route.steps[0].do]`); ex(res.route[0] === 'route' && res.route[1] === 'orbit', 'around flies an orbit plan');
  res.range = await p.evaluate(() => [__ck.place('the training range'), __ck.place('the EW range'), __ck.place('Gilgal')]); ex(res.range[0] === 'Gilgal' && res.range[1] === 'Range Setter', 'range names');
  // hearing
  res.sofar = await p.evaluate(() => __ck.wake('So far.')); ex(res.sofar && res.sofar.text === 'Shofar Two.', 'bare so far calls Two');
  await R(`(aiLine('wing', 'Two, I am on station. Shall I join your right wing?', true), 0)`); res.yes = await p.evaluate(() => __ck.conv('yes')); ex(res.yes === 'Shofar Two, ', 'yes after a question');
  await R(`(AI.conv = { to: 'wing', t: performance.now(), q: false }, 0)`); res.yesNoQ = await p.evaluate(() => __ck.conv('yes')); ex(res.yesNoQ === null, 'yes with no question stays ignored');
  // the stations' picture
  res.state = await p.evaluate(() => __ck.state()); ex(/Wingman: Shofar Two is up/.test(res.state) && /Player account: \d+ credits/.test(res.state) && /Player radar:/.test(res.state), 'picture lines');
  // time compression beside Shofar Two
  res.tmc = await R(`(PW.e.obj.position.copy(S.pos).add(new THREE.Vector3(25, 0, 0)), [tmcBlock(), dpClear() < 100])`); ex(!/hull within/.test(res.tmc[0]) && res.tmc[1], 'time compression ignores Two, depth still counts him');
  // the CJ death: you at 1,101 m/s, Two 60 m behind you, ordered to a slot 5 km ahead
  res.pass = await R(`(() => { pwOrder('station', pwMakeSlot(0, 5000, 0), true); PW.locked = false; const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(S.q); S.vel.copy(dir).multiplyScalar(1101); const e = PW.e; e.obj.position.copy(S.pos).addScaledVector(dir, -60); e.vel.copy(S.vel); let min = 1e9, passed = false;
    for (let i = 0; i < 900; i++) { const dt = 1 / 30; S.pos.addScaledVector(S.vel, dt); pwHold(e, dt); const r = e.obj.position.clone().sub(S.pos); min = Math.min(min, r.length()); if (r.dot(dir) > 200) passed = true; }
    S.vel.set(0, 0, 0); return [Math.round(min), passed, LOG.filter(l => /going round you/.test(l)).length]; })()`); ex(res.pass[0] > 40 && res.pass[1], 'passes round you, never within 40 m');
  // loss log
  res.lost = await R(`(() => { const a = S.armor; crash(400, S.pos.clone(), 1, 'Shofar Two'); return [S.dead > 0, LOG.filter(l => /^[\\d.]+ s  YOU: Gidon lost, collision with Shofar Two/.test(l)).length, LOG.filter(l => /COLLISION: collision with Shofar Two/.test(l)).length]; })()`);
  ex(res.lost[0] && res.lost[1] === 1 && res.lost[2] === 1, 'loss logged with cause');
  await R(`(S.dead = 0, S.shield = S.armor = 1, 0)`);
  // end lines once
  res.endOnce = await R(`(() => { log('flight ended from the cockpit'); log('session ended'); return [LOG.filter(l => /CREDITS: earned this flight/.test(l)).length, LOG.filter(l => /session ended \\(after END\\)/.test(l)).length]; })()`); ex(res.endOnce[0] === 1 && res.endOnce[1] === 1, 'end summaries once');
  // credits strip
  res.cr = await R(`(SALV.cr -= 20, ckDraw(), [SALV.cr, __ck.CKCR.d])`); ex(res.cr[1] === -20, 'credits change shown');
  await R(`(paused = false, S.docked = true, 0)`); await p.waitForTimeout(400);
  const cv = await R(`(() => { const v = new THREE.Vector3(); ckPanel.getWorldPosition(v); v.project(camera); return [v.x, v.y]; })()`); res.onScreen = cv.map(x => +x.toFixed(2));
  await R(`(camera.parent.rotation.y = -0.30, camera.parent.rotation.x = 0.12, 0)`); await p.waitForTimeout(400); await p.screenshot({ path: path.join(__dirname, '..', 'dist', 'ck_credits.png') });
  res.errs = errs; ex(!errs.length, 'page errors'); console.log(JSON.stringify(res, null, 1)); console.log(fail.length ? 'FAIL: ' + fail.join('; ') : 'PASS'); await b.close(); process.exit(fail.length ? 1 : 0); })();
