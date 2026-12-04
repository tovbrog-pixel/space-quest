// Target camera check: lock the Yehoshua, whip the nose round faster than the gimbal can slew, then hold still and watch it reacquire.
const { chromium } = require('playwright'); const path = require('path');
(async () => { const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 480, height: 270 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.join(__dirname, '..', 'dist', 'index.html') + '?q=0&debug'); await p.waitForFunction(() => document.getElementById('menu').style.display === 'flex', null, { timeout: 120000 });
  const r = await p.evaluate(() => { const d = __dbg, log = []; d.setTarget(3); const Q = d.S.q, q0 = Q.clone();
    const run = (secs, rate) => { for (let t = 0; t < secs; t += 0.02) { if (rate) { const dq = Q.clone().setFromAxisAngle({ x: 0, y: 1, z: 0, isVector3: true }, rate * 0.02); Q.multiply(dq); } d.updatePod(0.02); } return d.pod.state; };
    log.push('settle ' + run(4, 0)); log.push('slow turn 0.3 rad/s ' + run(1, 0.3)); log.push('settle ' + run(2, 0));
    log.push('hard turn 1.6 rad/s ' + run(0.6, 1.6)); log.push('hold 0.5 s ' + run(0.5, 0)); log.push('hold 1.5 s more ' + run(1.5, 0)); log.push('hold 2 s more ' + run(2, 0)); return log; });
  console.log(r.join('\n')); console.log('errors:', errs.slice(0, 5)); await b.close(); })();
