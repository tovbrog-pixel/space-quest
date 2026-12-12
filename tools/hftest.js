// Build BJ check: hands-free voice. Feeds a recorded run of five phrases (Kokoro, 16 kHz, light noise) through the level gate and Whisper:
// "Computer, radar on" runs, self-talk is ignored, "Shilo Control, request docking" clears, "Computer." arms the next phrase "Jam track".
// A phrase that repeats a radio line just spoken is dropped as an echo. node tools/hftest.js <whisper model> <f32 clip>
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
(async () => { const model = process.argv[2], clip = process.argv[3]; const b = await chromium.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 640, height: 360 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.join(__dirname, '..', 'dist', 'index.html') + '?q=0&debug'); await p.waitForFunction(() => document.getElementById('menu').style.display === 'flex', null, { timeout: 200000 });
  const fc = p.waitForEvent('filechooser'); await p.click('#whload'); (await fc).setFiles(model);
  await p.waitForFunction(() => __wh.st().state === 'ready', null, { timeout: 120000 });
  await p.click('#hfbox'); await p.click('#fly'); await p.waitForTimeout(1500);
  const R = s => p.evaluate(s => __yeh.run(s), s);
  await R(`(S.docked = false, S.pos.set(BAY.c.x + 2000, BAY.c.y, BAY.mouth + 4000), BAY.cleared = false, S.emcon = true, S.jam = false, 0)`);
  await p.evaluate(() => { __hf.HF_VAD.maxQueue = 99; }); const b64 = fs.readFileSync(clip).toString('base64'); await p.evaluate(b => __hf.feed(b, 16000), b64);
  await p.waitForFunction(() => __hf.HF.busy === 0 && __hf.HF.n >= 6 && !__notes.NOTES.busy && !__notes.NOTES.q.length && __notes.NOTES.list.length >= 2, null, { timeout: 90000 }).catch(() => {});
  await p.waitForTimeout(500);
  const res = await R(`({ log: LOG.filter(l => /VOICE|hands-free/.test(l)), emcon: S.emcon, cleared: BAY.cleared, jam: S.jam })`);
  await R(`(radioQ.length = 0, radioCur = null, radioGap = 0, radioId('r_radio'), 0)`); await p.waitForTimeout(6000); res.radioLog = await R(`LOG.filter(l => /RADIO /.test(l)).slice(-3).concat([JSON.stringify({ q: radioQ.map(x => x.id), cur: radioCur && radioCur.id, heard: heard.slice(-4), fx: sound.lastFx, paused })])`);
  await R(`(log('flight ended from the cockpit'), 0)`); res.notes = await R(`LOG.filter(l => /DESIGNER/.test(l))`);
  await R(`(__hf.said('Shofar One, Shilo Control, cleared to pad three, keep it slow'), 0)`); const n0 = await R(`LOG.length`);
  await p.evaluate(() => __hf.heard('Shilo Control, cleared to pad three', 960)); res.echo = await R(`LOG.slice(${n0}).filter(l => /HF 960/.test(l))`);
  res.wake = await p.evaluate(() => ['computer radar on', 'Commuter, comms', 'Shofar Two, cover me', 'Yehoshua, are you there?', 'the nose is low', 'Instructor, why?'].map(t => [t, (__hf.wake(t) || {}).kind || null]));
  res.xPress = await p.evaluate(() => __vc.run(['Computer, show hostile']));
  console.log(JSON.stringify(res, null, 1)); const fail = [], ex = (c, m) => { if (!c) fail.push(m); }, L = res.log.join('\n');
  ex(res.emcon === false, '"Computer, radar on" ran'); ex(/ignored \(no wake word\): "I think/.test(L), 'self-talk ignored'); ex(res.cleared, 'Shilo docking call ran');
  ex(/wake word, listening/.test(L) && res.jam, 'wake word alone arms "Jam track"'); ex(/echo of the radio/.test(res.echo.join(' ')), 'radio echo dropped');
  ex(res.wake.map(x => x[1]).join() === 'cmd,cmd,radio,radio,,radio', 'wake rules'); ex(res.xPress, 'wake word on the X press'); ex(res.notes.some(l => /DESIGNER NOTE \d+ \(short\): the chase drone/i.test(l)) && res.notes.some(l => /DESIGNER NOTE \d+ \([^)]*\): a longer note/i.test(l)) && res.notes.some(l => /carries on.*pad/i.test(l) || /a longer note.*pad/i.test(l)) && res.notes.some(l => /DESIGNER NOTES \(2\)/.test(l)), 'notes for Claude, short and long');
  ex(res.radioLog.some(l => /RADIO Shilo Control: Shofar One, Shilo Control, loud and clear/.test(l)), 'radio line in the log'); ex(!errs.length, 'page errors: ' + errs.join(' | '));
  console.log(fail.length ? 'FAIL: ' + fail.join('; ') : 'PASS'); await b.close(); process.exit(fail.length ? 1 : 0); })();
