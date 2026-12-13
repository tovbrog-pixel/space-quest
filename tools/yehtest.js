// Yehoshua refit bay check (build AZ): clearance opens the doors, pad one takes the ship, the grey crew rearm it, departure lifts it out.
// Also checks the range vector cue and the bay pips. Run after npm run build: node tools/yehtest.js
const { chromium } = require('playwright'); const path = require('path');
(async () => { const b = await chromium.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 480, height: 270 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.join(__dirname, '..', 'dist', 'index.html') + '?q=0&debug'); await p.waitForFunction(() => document.getElementById('menu').style.display === 'flex', null, { timeout: 180000 });
  await p.click('#fly'); await p.waitForTimeout(1500);
  let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
  // step the sim by hand, quickly, as the bay test does
  const R = (src) => p.evaluate(x => __yeh.run(x), '(() => {' + src + '})()');
  await R('YB.noShuttleDoor = true;');   /* BM: the doors also open for Yehoshua's shuttles; that traffic is random, so it is switched off here and checked in crewtest */
  const step = (sec) => R(`for (let t = 0; t < ${sec}; t += 1 / 30) { clockT += 1 / 30; flight(1 / 30); updateTraffic(1 / 30); updateWar(1 / 30); updateFleet(1 / 30); updateLife(1 / 30); } return __yeh.state();`);
  await R(` __dbg.noRaid && __dbg.noRaid(); paused = true; __dbg.S.msl = 0; __dbg.S.armor = 0.6; __yeh.approach(900); `);
  let s = await step(1); ok(s.door === 0 && !s.cleared, 'doors shut before clearance: ' + JSON.stringify(s));
  await p.evaluate(() => __yeh.yClear()); s = await step(8); ok(s.door === 1, 'doors open 8 s after clearance: ' + s.door);
  await p.evaluate(() => __yeh.overPad(8)); s = await step(5); ok(s.docked && s.at === 'yeh', 'pad one takes the ship: ' + JSON.stringify(s));
  s = await step(9); ok(s.door === 0, 'doors shut while clamped: ' + s.door);
  ok(s.svc && s.svcAt === 'yeh', 'crew out at Yehoshua: ' + s.carts.join(' '));
  const shiloCarts = await R(`return SITE_SHILO.crew.carts.map(c => c.kind + ':' + c.task);`); ok(!shiloCarts.some(c => /out/.test(c)), 'Shilo crew stays home: ' + shiloCarts.join(' '));
  const co = await R(`return commOptions();`); ok(co.who === 'YEHOSHUA DECK' && co.list[0].label === 'Request departure', 'comms: ' + co.who + ' / ' + co.list.map(x => x.label).join(', '));
  s = await step(80); ok(s.msl === 4 && s.armor > 0.99 && !s.svc, 'rearmed and repaired: ' + JSON.stringify(s));
  await p.evaluate(() => __yeh.yDepart()); s = await step(10); ok(!s.docked && s.at === null && s.door === 1, 'released and lifted, doors open: ' + JSON.stringify(s));
  // fly out down the bow at 60 m/s and check the doors close behind
  s = await R(` const S = __dbg.S; for (let t = 0; t < 20; t += 1 / 30) { S.pos.addScaledVector(new THREE.Vector3(0, 0, -1).applyQuaternion(S.q), 60 / 30); clockT += 1 / 30; updateLife(1 / 30); } return __yeh.state(); `);
  s = await step(9); ok(s.door === 0, 'doors shut after you leave: ' + JSON.stringify(s));
  // shut doors are solid
  const sd = await R(` const so = SOLIDS.find(x => x.o === yehoshua); return [so.sd(new THREE.Vector3(0, 0, __yeh.YB.doorZ)), so.sd(new THREE.Vector3(0, 50, __yeh.YB.doorZ))]; `); ok(sd[0] < 1 && sd[1] < 1, 'shut doors are solid: ' + sd.map(Math.round));
  // range vector from Shilo Control
  const r = await R(` __dbg.setTarget && __dbg.setTarget(null); target = null; S.pos.set(0, 600, 3000); const o = commOptions(); return [o.who, o.list.map(x => x.label)]; `);
  ok(r[1].includes('Request vector to the range'), 'Shilo comms has the range vector: ' + r[1].join(', '));
  const n = await R(` __nav.navRange(); updateLife(1 / 30); return [__nav.NAV.cur && __nav.NAV.cur.name, __nav.PIPS()]; `); ok(n[0] === 'EW RANGE' && n[1][4][0], 'range cue and pip on: ' + JSON.stringify(n));
  const pip = await R(` dockClear(); updateLife(1 / 30); return __nav.PIPS(); `); ok(pip.slice(0, 3).filter(x => x[0]).length === 1, 'one Shilo pad pip on after clearance: ' + JSON.stringify(pip));
  const f = await R(` const B = BAY; S.pos.set(B.c.x, B.c.y, B.mouth + 40); for (let i = 0; i < 30; i++) updateLife(1 / 30); const a = BAYF.k; S.pos.set(B.c.x, B.c.y, B.mouth + 1500); let top = 0; for (let i = 0; i < 900; i++) { updateLife(1 / 30); top = Math.max(top, BAYF.k); } return [a, top];   /* traffic may hold it open a while: it must come back within 30 s */ `);
  ok(f[0] < 0.05 && f[1] > 0.95, 'Shilo field drops at the mouth and comes back: ' + f.map(x => x.toFixed(2)));
  ok(!errs.length, 'page errors: ' + JSON.stringify(errs.slice(0, 5)));
  console.log(bad ? 'FAIL ' + bad : 'PASS'); await b.close(); process.exit(bad ? 1 : 0); })();
