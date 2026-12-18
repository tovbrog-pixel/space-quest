// Build BH check: the Kokoro voice pack loads in the page, makes the ten radio voices, and an AI line plays through the radio path.
// Prints how long each line takes to make. node tools/kktest.js [pack]   (pack from: python3 tools/voicepack.py)
const { chromium } = require('playwright'); const path = require('path'); const fs = require('fs');
const pack = process.argv[2] || path.join(__dirname, '..', 'dist', 'Shofar voices.pack');
(async () => { const b = await chromium.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 640, height: 360 } }); const errs = []; p.on('worker', w => { w.on('console', m => console.log('W', m.text())); }); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/ERR_CONNECTION_REFUSED/.test(m.text())) errs.push('console: ' + m.text()); });   /* the mic helper ping to localhost is refused here */
  await p.goto('file://' + path.join(__dirname, '..', 'dist', 'index.html') + '?q=0&debug'); await p.waitForFunction(() => document.getElementById('menu').style.display === 'flex', null, { timeout: 200000 });
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), p.click('#kkload')]); await fc.setFiles(pack);
  await p.waitForFunction(() => __kk.KK.state === 'ready' || __kk.KK.state === 'failed', null, { timeout: +(process.env.KKWAIT || 300000) }).catch(async e => { console.log(await p.evaluate(() => __yeh.run('LOG.filter(l => /kokoro/.test(l))'))); throw e; });
  const st = await p.evaluate(() => [__kk.KK.state, __kk.KK.err, document.getElementById('kkstat').textContent]); console.log(st);
  const res = {}; const lines = { ctlA: "Shofar One, Shilo Control. Kibalti. Lane one is busy, three haulers on it. B'hatzlacha.", ctlB: 'Seven-two, Shilo Control, berth four is yours.', zev71: 'Shilo, Zevulun seven-one, clamps on at berth two. Todah.',
    zev72: 'Who left a crate of oranges on the ramp?', zev73: 'Running late again. Crew is tired.', kinor: 'Kinor two, close it up. Scope is clean out to forty kilometres.', benayahu: 'Shilo, Benayahu. Reactor warm.',
    yehoshua: 'All stations, Yehoshua. Range is cold.', yoav: 'Yehoshua, Yoav, keeping our interval.', exch: 'Shilo Exchange. Copper up two, Yerushalayim grain steady.' };
  for (const [s, t] of Object.entries(lines)) { const t0 = Date.now(); const r = await p.evaluate(([t, s]) => __kk.say(t, s), [t, s]); res[s] = { ms: Date.now() - t0, sec: r && +(r.n / 24000).toFixed(1), peak: r && +r.peak.toFixed(2) }; }
  console.log(JSON.stringify(res));
  // one line out through the radio path, saved for listening
  // one line saved as a wav, to listen to or transcribe (tools/kktest.js writes /tmp/kk_ctlA.wav)
  { const b64 = await p.evaluate(() => __kk.pcm("Shofar One, Shilo Control. Kibalti. Mind the debris near the outer ring, and keep it under one hundred.", 'ctlA')); if (b64) { const pcm = Buffer.from(b64, 'base64'), h = Buffer.alloc(44);
    h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(24000, 24); h.writeUInt32LE(48000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
    fs.writeFileSync('/tmp/kk_ctlA.wav', Buffer.concat([h, pcm])); } }
  await p.click('#fly'); await p.waitForTimeout(800);
  const played = await p.evaluate(() => __yeh.run(`(async () => { radioQ.length = 0; radioCur = null; aiLine('ctlB', 'Kinor, Shilo Control, kibalti. Logging it.'); for (let i = 0; i < 200 && radioQ[0] && radioQ[0].kk === 'wait'; i++) await new Promise(r => setTimeout(r, 100));
    for (let i = 0; i < 40; i++) { updateRadio(0.05); await new Promise(r => setTimeout(r, 20)); } return LOG.filter(l => /AI RADIO/.test(l)).slice(-1)[0]; })()`));
  console.log(played);
  // BL: a reply goes out in pieces, first words first; made pieces are kept; fixed acknowledgements are made ahead
  const cut = await p.evaluate(() => __yeh.run(`kkCut('Shofar One, Shilo Control, ken, you are cleared to pad four, call short final.')`)); console.log(JSON.stringify(cut));
  const stream = await p.evaluate(() => __yeh.run(`(async () => { radioQ.length = 0; radioCur = null; radioT = 0; aiLine('ctlA', 'Shofar One, Shilo Control, ken, you are cleared to pad four, call short final.', true); const it = radioQ[0];
    for (let i = 0; i < 300 && it.kk === 'wait'; i++) await new Promise(r => setTimeout(r, 100));
    for (let i = 0; i < 3000 && (radioQ.includes(it) || radioCur === it); i++) { updateRadio(0.02); await new Promise(r => setTimeout(r, 20)); }
    const h0 = KK.hits; await kkSay('Shofar One, Shilo Control, go ahead.', 'ctlA', true); await kkSay('Shofar One, Shilo Control, go ahead.', 'ctlA', true);
    return [LOG.filter(l => /AI RADIO Shilo Control .Kokoro, first words/.test(l)).slice(-1)[0] || '', it.more.length, it.moreI, KK.hits > h0, LOG.filter(l => /rest of that reply/.test(l)).length]; })()`));
  console.log(JSON.stringify(stream));
  const warm = await p.waitForFunction(() => __yeh.run(`LOG.filter(l => /fixed acknowledgements made ahead/.test(l))[0] || ''`), null, { timeout: 400000 }).then(h => h.jsonValue()).catch(() => ''); console.log(warm);
  const two = await p.evaluate(() => __yeh.run(`(async () => { const t0 = performance.now(); const ps = kkStream('Two, kibalti. Taking station 50 metres, astern.', 'wing'); await ps[0]; return Math.round(performance.now() - t0); })()`)); console.log('cached first words of a wingman acknowledgement: ' + two + ' ms');
  // BY: a line made ahead and asked for again at its turn shares one job; an exchange waits for its voices, then airs on Kokoro
  const by = await p.evaluate(() => __yeh.run(`(async () => { const j0 = KK.job, s0 = KK.shared, t = 'Shilo Control, Yoav. Galley reports the bread came out right today.'; const a = kkSay(t, 'yoav'), b = kkSay(t, 'yoav'); const jobs = KK.job - j0, shared = KK.shared - s0; const [x, y] = await Promise.all([a, b]);
    const gone = kkSay('Shilo Control, Benayahu. This line is dropped before it is made, twice over.', 'benayahu'); const forgot = kkForget('Shilo Control, Benayahu. This line is dropped before it is made, twice over.', 'benayahu'); const g = await gone;
    radioQ.length = 0; radioCur = null; radioT = 0; ambT = 0; AI.buf.length = 0; const lines = [{ speaker: 'zev71', text: 'Shilo Control, seven-one. Hatch seal on bay two is weeping again.' }, { speaker: 'ctlA', text: 'Seven-one, Shilo Control. Tech is on the way with a fresh ring.' }];
    const ex = { lines, raid: !!raid.active, t: clockT, kk: 'making', kkT: performance.now() }; AI.buf.push(ex); Promise.all(lines.map(l => kkSay(l.text, l.speaker))).then(ps => { ex.kk = ps.every(Boolean) ? 'ready' : 'fail'; ex.kkMs = performance.now() - ex.kkT; });
    const R = Math.random, on0 = AI.on, key0 = AI.key; AI.on = true; AI.key = 'test-no-call'; AI.nextT = performance.now() + 1e9; AI.bad = false; Math.random = () => 0; const n0 = LOG.length; ambT = 0; updateAmbient(0.02); const early = AI.buf.includes(ex) ? 0 : 1; radioQ.length = 0; radioCur = null;
    for (let i = 0; i < 6000 && ex.kk === 'making'; i++) await new Promise(r => setTimeout(r, 20));
    ambT = 0; radioQ.length = 0; radioCur = null; radioT = 0; updateAmbient(0.02); Math.random = R; AI.on = on0; AI.key = key0;
    for (let i = 0; i < 4000 && (radioQ.length || radioCur); i++) { updateRadio(0.02); await new Promise(r => setTimeout(r, 20)); }
    const L = LOG.slice(n0).filter(l => /AI RADIO|AI chatter: exchange/.test(l)); return { jobs, shared, same: !!x && !!y && x.length === y.length, forgot, gone: g === null, early, kokoro: L.filter(l => /Kokoro, made/.test(l)).length, edge: L.filter(l => /Edge/.test(l)).length, L }; })()`));
  console.log(JSON.stringify(by, null, 1)); const byOk = by.shared >= 1 && by.same && by.forgot >= 1 && by.gone && !by.early && by.kokoro === 2 && !by.edge;
  const blOk = cut.length >= 3 && /pieces/.test(stream[0]) && stream[1] >= 2 && stream[2] === stream[1] && stream[3] && !stream[4] && /made ahead/.test(warm) && two < 100;
  const ok = blOk && byOk && st[0] === 'ready' && Object.values(res).every(r => r.sec > 0.8 && r.peak > 0.05) && /Kokoro, made in/.test(played || '') && !errs.length;
  console.log(errs.join('\n')); console.log(ok ? 'PASS' : 'FAIL'); await b.close(); process.exit(ok ? 0 : 1); })();
