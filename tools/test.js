// Headless load test: opens the built page in software WebGL, flies for a few seconds, reports errors and frame times.
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const exe = process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
  const b = await chromium.launch({ executablePath: exe, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = []; p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); }); p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  const url = 'file://' + path.join(__dirname, '..', 'dist', 'index.html') + (process.argv[2] ? '?' + process.argv[2] : '');
  const t0 = Date.now(); await p.goto(url);
  await p.waitForFunction(() => document.getElementById('menu').style.display === 'flex' || window.__ready, null, { timeout: 240000 });
  console.log('loaded in', ((Date.now() - t0) / 1000).toFixed(1), 's');
  if (!process.argv[2]) { await p.click('#fly'); await p.waitForTimeout(8000); }
  await p.screenshot({ path: path.join(__dirname, '..', 'renders', '_test.png') });
  const log = await p.evaluate(() => document.getElementById('vrlog').textContent);
  console.log('--- page log ---\n' + log); console.log('--- console ---\n' + errs.filter(e => !/fonts\.g|ERR_|GPU stall|Automatic fallback/.test(e)).slice(0, 30).join('\n'));
  await b.close();
})();
