// Comm check: open the menu with B, send calls to Shilo, a freighter and a dark Kinor, and confirm both sides play and the list learns the Kinor's name.
const { chromium } = require('playwright'); const path = require('path');
(async () => { const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 640, height: 360 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('file://' + path.join(__dirname, '..', 'dist', 'index.html') + '?q=0&debug'); await p.waitForFunction(() => document.getElementById('menu').style.display === 'flex', null, { timeout: 120000 });
  await p.click('#fly'); await p.waitForTimeout(14000);
  const send = async (ti, key) => { await p.evaluate(i => __dbg.setTarget(i), ti); await p.keyboard.press('KeyB'); await p.waitForTimeout(400); await p.keyboard.press(key); await p.waitForTimeout(16000); };
  await send(0, 'Digit2'); await send(4, 'Digit1'); await send(7, 'Digit1');
  console.log('heard:', (await p.evaluate(() => __dbg.heard)).join(' | '));
  console.log('errors:', errs.filter(e => !/fonts\.g|ERR_/.test(e)).join('\n') || 'none'); await b.close(); })();
