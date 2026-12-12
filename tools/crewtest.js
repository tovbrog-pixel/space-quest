// Build BI checks (12 Dec 2026): the crew on the live AI link, with a mocked Claude API.
// Wingman fixed orders act at once with no API call; the AI wingman order is checked and flown; ships answer by name in their own voice;
// the instructor answers a question during training; the raid commander's orders land on the raiders; an unclear call gets a natural
// say-again; Whisper silence noise and long notes stay off the radio. node tools/crewtest.js
const { chromium } = require('playwright'); const path = require('path');
(async () => { const b = await chromium.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 640, height: 360 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const reqs = []; let rcOrders = [];
  await p.route('https://api.anthropic.com/**', async r => { const q = r.request(); if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } });
    const body = JSON.parse(q.postData()), sys = body.system[0].text, last = body.messages.slice(-1)[0].content; reqs.push({ sys, last });
    let out;
    if (/background radio/.test(sys)) out = { exchanges: [] };
    else if (/raid commander/.test(sys)) out = { intent: 'Go dark and take the haulers while the fighter hunts.', orders: rcOrders };
    else if (/Shofar four-two, the player's wingman/.test(sys)) out = /stay on my wing and watch the lead/.test(last) ? { reply: 'Four-two, music on the lead.', order: 'jam', target: 'lead' } : { reply: 'Four-two, say again?', order: 'none', target: '' };
    else if (/the battleship Yehoshua/.test(sys)) out = { reply: 'Four-one, Yehoshua. Refit bay is warm, come when ready.', action: 'none' };
    else if (/EW instructor/.test(sys)) out = { reply: /matched no command/.test(last) ? 'Say again, I missed that.' : 'Orev two heard your jammer at thirty kilometres and crossed bearings with Orev one.', action: 'none' };
    else if (/matched no command/.test(last)) out = { reply: 'Shofar four-one, Shilo Control, say again, you were broken.', action: 'none' };
    else out = { reply: 'Four-one, Shilo Control, go ahead.', action: 'none' };
    r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ id: 'msg_x', type: 'message', role: 'assistant', model: body.model, stop_reason: 'end_turn',
      content: [{ type: 'text', text: JSON.stringify(out) }], usage: { input_tokens: 900, output_tokens: 80, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 } }) }); });
  await p.goto('file://' + path.join(__dirname, '..', 'dist', 'index.html') + '?q=0&debug'); await p.waitForFunction(() => document.getElementById('menu').style.display === 'flex', null, { timeout: 200000 });
  const res = {}, fail = [], ex = (c, m) => { if (!c) fail.push(m); };
  res.tick = await p.evaluate(() => !!document.getElementById('pwbox'));
  await p.fill('#aikey', 'sk-ant-test-SECRET123'); await p.click('#aisave');
  await p.click('#fly'); await p.waitForTimeout(1200);
  const R = s => p.evaluate(s => __yeh.run(s), s), fin = (t, id) => p.evaluate(([t, id]) => __vc.finish([t], id), [t, id]), wait = ms => p.waitForTimeout(ms);
  await R(`(radioQ.length = 0, radioCur = null, ambT = 9999, S.docked = false, S.pos.set(BAY.c.x + 3000, BAY.c.y, BAY.mouth + 6000), 0)`);
  // 1. wingman by fixed phrase: no API call, instant
  let n0 = reqs.length; res.join = await fin('Four-two, join on me.', 301); res.joinUp = await R(`__crew.PW.e && !__crew.PW.e.dead && !__crew.PW.e.gone`);
  await R(`spawnRaid(); for (const e of raid.list) e.obj.position.copy(S.pos).add(new THREE.Vector3(0, 0, -5000)); 0`);
  res.cover = await fin('four two cover me', 302); res.jam = await fin('Four-two, jam the lead raider', 303);
  res.wOrder = await R(`[__crew.PW.order, __crew.PW.tgt && __crew.PW.tgt.contact.name]`); res.fastNoCall = reqs.length === n0;
  res.jamEff = await R(`(() => { const e = __crew.PW.tgt; __crew.PW.e.obj.position.copy(S.pos).add(new THREE.Vector3(120, 10, 160)); return e ? [pwJamming(e), ewAimErr(e)] : null; })()`);
  res.unaddressedJamTrack = await R(`__crew.fast('jam track', false)`);
  // 2. wingman by AI: a free order checked against the game list
  await R(`__crew.order('join')`); n0 = reqs.length; await fin('Four-two, stay on my wing and watch the lead for me', 304); await wait(2500);
  res.wAi = await R(`[__crew.PW.order, LOG.filter(l => /AI TALK four-two/.test(l)).slice(-1)[0]]`); res.wAiCalled = reqs.length > n0;
  // 3. a ship by name
  await R(`(radioQ.length = 0, radioCur = null, 0)`); await fin('Yehoshua, Shofar four-one, is your refit bay open?', 305); await wait(2500);
  res.ship = await R(`radioQ.concat(radioCur ? [radioCur] : []).filter(x => x.tts).map(x => x.voice + ': ' + x.text).concat(LOG.filter(l => /AI TALK Yehoshua|AI RADIO/.test(l)))`);
  // 4. raid commander
  rcOrders = await R(`raid.list.filter(e => !e.dead).map((e, i) => ({ raider: e.contact.name, task: i ? 'attack_haulers' : 'regroup', radar: 'off' }))`);
  await R(`(__crew.plan(), 0)`); await wait(2500);
  res.rc = await R(`({ log: LOG.filter(l => /RAID CMD/.test(l)), cmd: raid.list.map(e => [e.contact.name, e.cmd && e.cmd.task, e.dark]) })`);
  res.rcPic = reqs.filter(q => /raid commander/.test(q.sys)).slice(-1).map(q => q.last.slice(0, 300))[0];
  await R(`for (let i = 0; i < 40; i++) updateWar(0.05); 0`);
  // 5. not understood: Shilo asks back; noise and long notes stay off the radio
  await R(`(radioQ.length = 0, radioCur = null, raid.active = false, 0)`); n0 = reqs.length;
  res.unclear = await fin('Bravo ninety the uh lane over', 306); await wait(2500);
  res.unclearQ = await R(`radioQ.concat(radioCur ? [radioCur] : []).filter(x => x.tts).map(x => x.voice + ': ' + x.text).concat(LOG.filter(l => /not understood|AI RADIO/.test(l)))`);
  const n1 = reqs.length; res.noise = await fin('Thank you.', 307); res.longNote = await fin('the nose looks too low when I look over my shoulder at the missiles on the wing', 308); res.noiseNoCall = reqs.length === n1;
  // 6. the instructor during training
  await R(`(INS.on = true, ewtStart('ew1'), 0)`); await wait(600); const ins = await R(`INS.id`);
  if (!ins) await R(`(INS.id = Object.keys(INS_SCRIPTS)[0], 0)`);
  await fin('Instructor, why did they see me?', 309); await wait(2500);
  res.ins = await R(`LOG.filter(l => /AI TALK instructor/.test(l)).concat([INS.text || '', (INS.q || []).map(x => x.text).join(' / ')])`);
  res.insReq = /Burn-through/.test((reqs.filter(q => /EW instructor/.test(q.sys)).slice(-1)[0] || {}).sys || '');
  res.allPromptsUnclear = ['answering the pilot', 'battleship Yehoshua', "player's wingman", 'EW instructor'].map(k => (reqs.find(q => q.sys.includes(k)) || {}).sys).map(s => !!s && /garbled, cut off/.test(s));
  res.leak = await R(`LOG.some(l => l.includes('SECRET123'))`);
  console.log(JSON.stringify(res, null, 1));
  ex(res.tick, 'wingman tick on start page'); ex(res.join === 'cmd' && res.joinUp, 'join launches four-two');
  ex(res.cover === 'cmd' && res.jam === 'cmd' && res.wOrder[0] === 'jam' && res.wOrder[1], 'fixed orders'); ex(res.fastNoCall, 'fixed orders make no API call');
  ex(res.jamEff && res.jamEff[0], 'his jammer works on the target'); ex(res.unaddressedJamTrack === null, '"jam track" stays the pilot\'s');
  ex(res.wAiCalled && res.wAi[0] === 'jam', 'AI wingman order flown');
  ex(res.ship.some(t => /^yehoshua: .*Refit bay is warm/.test(t) || /AI RADIO Yehoshua.*Refit bay is warm/.test(t)), 'Yehoshua answers in his voice');
  ex(res.rc.log.length && res.rc.cmd.some(c => c[1] === 'regroup' && c[2]) && res.rc.cmd.some(c => c[1] === 'attack_haulers'), 'raid commander orders applied');
  ex(res.unclear === 'cmd' && res.unclearQ.some(t => /^ctlA: .*say again/.test(t) || /AI RADIO Shilo Control.*say again/.test(t)), 'unclear call gets a say-again');
  ex(res.noise === 'note' && res.longNote === 'note' && res.noiseNoCall, 'noise and long notes stay off the radio');
  ex(res.ins.some(l => /AI TALK instructor/.test(l)) && res.insReq, 'instructor answers'); ex(res.allPromptsUnclear.every(Boolean), 'every station prompt asks back when unclear');
  ex(!res.leak, 'key not in log'); ex(!errs.length, 'page errors: ' + errs.join(' | '));
  console.log(fail.length ? 'FAIL: ' + fail.join('; ') : 'PASS'); await b.close(); process.exit(fail.length ? 1 : 0); })();
