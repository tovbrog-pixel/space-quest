// Renders the concept stills: node tools/render.js [shot ...]
const { chromium } = require('playwright'); const path = require('path');
const ALL = ['station', 'gidon', 'gidon_rear', 'orev', 'frigate', 'cruiser', 'battleship', 'battleship_bow', 'hangar', 'freighter', 'gate', 'planet', 'cockpit'];
(async () => { const shots = process.argv.slice(2).length ? process.argv.slice(2) : ALL;
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const s of shots) { const p = await b.newPage({ viewport: { width: 1600, height: 900 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    const t0 = Date.now(); await p.goto('file://' + path.join(__dirname, '..', 'dist', 'index.html') + '?q=' + (process.env.Q || 2) + '&shot=' + s + (process.env.X ? '&' + process.env.X : ''));
    await p.waitForFunction(() => window.__ready, null, { timeout: 300000 }); await p.waitForTimeout(500);
    await p.screenshot({ path: path.join(__dirname, '..', 'renders', s + (process.env.TAG || '') + '.png') }); console.log(s, ((Date.now() - t0) / 1000).toFixed(0) + ' s', errs.filter(e => !/fonts|ERR_/.test(e)).slice(0, 3).join(' | ')); await p.close(); }
  await b.close(); })();
