// Flight check: starts at lane gate one at full throttle and confirms the lane engages and carries the ship.
const { chromium } = require('playwright'); const path = require('path');
(async () => { const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 640, height: 360 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.join(__dirname, '..', 'dist', 'index.html') + '?q=0&debug'); await p.waitForFunction(() => document.getElementById('menu').style.display === 'flex', null, { timeout: 120000 });
  await p.click('#fly'); await p.evaluate(() => { __dbg.setStart('gate'); __dbg.S.thr = 1; });
  for (let i = 0; i < 20; i++) { await p.waitForTimeout(5000); const r = await p.evaluate(() => ({ lane: __dbg.lane(), spd: Math.round(__dbg.S.spd), d: Math.round(__dbg.S.pos.distanceTo(__dbg.LANE_S)), fr: __dbg.freighters.map(f => f.state).join(',') })); console.log(JSON.stringify(r)); if (r.lane && r.spd > 2500) break; }
  const log = await p.evaluate(() => document.getElementById('vrlog').textContent); console.log(log.split('\n').slice(-4).join('\n')); console.log('errors:', errs.slice(0, 5));
  await b.close(); })();
