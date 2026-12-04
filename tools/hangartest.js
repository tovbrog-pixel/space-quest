// Fly-in check: start ahead of the Yehoshua's bow on the middle hangar level, fly aft into the hangar, report position and any collision.
const { chromium } = require('playwright'); const path = require('path');
(async () => { const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 640, height: 360 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.join(__dirname, '..', 'dist', 'index.html') + '?q=0&debug'); await p.waitForFunction(() => document.getElementById('menu').style.display === 'flex', null, { timeout: 120000 });
  await p.click('#fly');
  const lane = +(process.env.LEVEL || 0);   // local y of the line to fly
  await p.evaluate(y => { const d = __dbg, Y = d.yehoshua, L = Y.userData.L, T = window.THREE_ || null;
    const loc = (x, yy, z) => Y.localToWorld(new d.S.pos.constructor(x, yy, z)).sub(Y.parent.position);
    d.S.pos.copy(loc(0, y, -L * 0.21)); const fwd = loc(0, y, 0).sub(d.S.pos).normalize();
    d.S.q.setFromUnitVectors(new d.S.pos.constructor(0, 0, -1), fwd); d.S.vel.copy(fwd).multiplyScalar(90); d.S.spd = 90; d.S.thr = 0.35; }, lane);
  const report = () => p.evaluate(() => { const d = __dbg, Y = d.yehoshua, L = Y.userData.L; const w = d.S.pos.clone().add(Y.parent.position); const lp = Y.worldToLocal(w);
    return { u: +(0.5 - lp.z / L).toFixed(3), x: Math.round(lp.x), y: Math.round(lp.y), spd: Math.round(d.S.vel.length()), msg: d.msg }; });
  for (let i = 0; i < 10; i++) { await p.waitForTimeout(6000); console.log(JSON.stringify(await report())); }
  console.log('errors:', errs.slice(0, 5)); await b.close(); })();
