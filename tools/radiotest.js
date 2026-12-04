// Radio test: fly, then check that recorded voices decode and play in order, with captions off by default.
const { chromium } = require('playwright'); const path = require('path');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto((process.env.URL || 'file://' + path.join(__dirname, '..', 'dist', 'index.html')) + '?debug&q=low');
  await p.waitForFunction(() => document.getElementById('menu').style.display === 'flex', null, { timeout: 240000 });
  await p.click('#fly'); await p.waitForTimeout(15000);
  console.log('captions on:', await p.evaluate(() => __dbg.caps), ' caption box shown:', await p.evaluate(() => getComputedStyle(document.getElementById('cap')).display));
  await p.evaluate(() => { __dbg.setEmcon(true); __dbg.skipAmbient(); }); await p.keyboard.press('KeyE'); for (let i = 0; i < 6; i++) { await p.waitForTimeout(15000); console.log(i, (await p.evaluate(() => __dbg.heard)).join(' | ')); }
  console.log('heard:', (await p.evaluate(() => __dbg.heard)).join(' | '));
  console.log('log:', (await p.evaluate(() => document.getElementById('vrlog').textContent)).split('\n').filter(l => /voice|audio/.test(l)).join(' / '));
  console.log('errors:', errs.filter(e => !/fonts\.g|ERR_/.test(e)).join('\n') || 'none'); await b.close();
})();
