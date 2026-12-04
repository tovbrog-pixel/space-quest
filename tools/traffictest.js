// Traffic check: fast-forwards the freighters for simulated time and reports their legs, top turn rate, top acceleration and any jumps.
const { chromium } = require('playwright'); const path = require('path');
(async () => { const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 480, height: 270 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.join(__dirname, '..', 'dist', 'index.html') + '?q=0&debug'); await p.waitForFunction(() => document.getElementById('menu').style.display === 'flex', null, { timeout: 120000 });
  const r = await p.evaluate(secs => { const d = __dbg, dt = 0.05, out = d.freighters.map(F => ({ n: F.num, legs: [[0, F.state]], wMax: 0, aMax: 0, jump: 0 }));
    const prev = d.freighters.map(F => F.pos.clone());
    for (let i = 0; i < secs / dt; i++) { d.updateTraffic(dt);
      d.freighters.forEach((F, k) => { const o = out[k]; if (o.legs[o.legs.length - 1][1] !== F.state) o.legs.push([Math.round(i * dt), F.state]);
        o.wMax = Math.max(o.wMax, F.w.length()); if (F.state !== 'laneOut' && F.state !== 'laneIn') o.aMax = Math.max(o.aMax, Math.abs(F.acc));
        const mv = F.pos.distanceTo(prev[k]); if (F.obj.visible && F.state !== 'laneIn' && mv > Math.abs(F.spd) * dt * 1.5 + 0.5) o.jump++; prev[k].copy(F.pos); }); }
    return out.map(o => ({ ...o, wMaxDeg: +(o.wMax * 57.3).toFixed(2), aMax: +o.aMax.toFixed(2), legs: o.legs.map(l => l.join(' ')).join(' > ') })); }, +(process.env.SECS || 1500));
  for (const o of r) console.log(o.n, 'turn max', o.wMaxDeg, 'deg/s  acc max', o.aMax, 'm/s2  jumps', o.jump, '\n   ', o.legs);
  console.log('errors:', errs.slice(0, 5)); await b.close(); })();
