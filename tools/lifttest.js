// Build BP: 25 minutes of bay traffic; every ship in a lift well must sit on its plate (the wait on the stowage floor excepted). node tools/lifttest.js
const { chromium } = require('playwright'); const path = require('path');
(async () => { const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file:///home/user/space-quest/dist/index.html?q=2&debug&shot=none'); await p.waitForFunction(() => window.__ready, null, { timeout: 300000 });
  const r = await p.evaluate(() => __yeh.run(`(() => { const out = { minY: [0, 0], gap: 0, through: 0, ev: [] }, dt = 1 / 30; let was = [0, 0];
    for (let t = 0; t < 1500; t += dt) { clockT += dt; flight(dt); updateTraffic(dt); updateWar(dt); updateFleet(dt); updateLife(dt);
      BAY.lifts.forEach((L, i) => { out.minY[i] = Math.min(out.minY[i], L.y); if ((L.y < -0.1) !== (was[i] < -0.1)) out.ev.push(Math.round(t) + (L.y < -0.1 ? ' down ' : ' up ') + i); was[i] = L.y;
        for (const e of ENTS) { if (!e.obj.visible || !e.flt) continue; const P = e.obj.position; if (Math.abs(P.x - L.p.x) < 8 && Math.abs(P.z - L.p.z) < 8 && P.y < BAY.floor + 2.1 && P.y > BAY.floor - LIFT.drop + LIFT.rest + 0.1) { const g = Math.abs(P.y - LIFT.rest - (BAY.floor + L.y)); out.gap = Math.max(out.gap, g); if (g > 0.3) out.through++; } } }); }
    return JSON.stringify(out); })()`));
  const o = JSON.parse(r); console.log(r, errs.slice(0, 3)); console.log(o.through === 0 && o.minY[0] < -21 && !errs.length ? 'PASS' : 'FAIL'); await b.close(); })();
