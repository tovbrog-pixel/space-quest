const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  p.on('filechooser', fc => fc.setFiles('/tmp/wb/base.en-q5_1.bin'));
  await p.goto('file:///home/user/space-quest/dist/index.html'); await p.waitForTimeout(6000);
  await p.click('#whload'); 
  for (let i = 0; i < 60; i++) { await p.waitForTimeout(1000); const s = await p.evaluate(() => __wh.st().state); if (s !== 'loading' && s !== 'none') { console.log('state', s, await p.evaluate(() => __wh.st().err)); break; } }
  await p.waitForTimeout(1000);
  const clips = ['voice_05'].map(n => [n, fs.readFileSync('/tmp/f1902/' + n + '.webm').toString('base64')]);
  let id = 90;
  for (const [n, b64] of clips) { id++;
    await p.evaluate(([id, b64]) => __wh.clip(id, b64), [id, b64]);
    await p.waitForTimeout(6000); }
  await p.evaluate(() => __wh.press(99)); for (let i=0;i<6;i++){ await p.waitForTimeout(700); console.log(JSON.stringify(await p.evaluate(() => __wh.dbg()))); } await p.waitForTimeout(5000);
  console.log(await p.evaluate(() => __wh.log(/VOICE 9|whisper|mic light/)));
  console.log('mic light:', await p.evaluate(() => document.getElementById('micltext').textContent));
  console.log('errors', errs); await b.close(); })();
