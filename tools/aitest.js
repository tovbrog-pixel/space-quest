// Build BG check: live AI radio with a mocked Claude API. Chatter is fetched, queued and captioned; free speech to Shilo Control gets a reply;
// an action picked by the model runs the game's own clearance; grammar commands and voice notes are untouched; a refused key falls back to the
// recorded radio; the key never reaches the log. node tools/aitest.js
const { chromium } = require('playwright'); const path = require('path');
(async () => { const b = await chromium.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 640, height: 360 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const reqs = []; let mode = 'ok', talk = { reply: 'Shofar One, Shilo Control. Lane one is busy, three haulers on it. Keep your speed down near the ring.', action: 'none' };
  await p.route('https://api.anthropic.com/**', async r => { const q = r.request(); if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } });
    const body = JSON.parse(q.postData()); reqs.push({ h: q.headers(), body });
    if (mode === 'bad') return r.fulfill({ status: 401, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } }) });
    const chat = /background radio/.test(body.system[0].text), n = reqs.length;
    const out = chat ? { exchanges: [{ lines: [{ speaker: 'zev72', text: 'Shilo, seven-two, request number ' + n + '. Berth four is warm.' }, { speaker: 'ctlB', text: 'Seven-two, kibalti, call ' + n + '.' }] },
      { lines: [{ speaker: 'exch', text: 'Shilo Exchange board ' + n + ': copper steady.' }] }, { lines: [{ speaker: 'zev72', text: 'Shilo, seven-two, request number ' + n + '. Berth four is warm.' }] }] } : talk;
    r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ id: 'msg_x', type: 'message', role: 'assistant', model: body.model, stop_reason: 'end_turn',
      content: [{ type: 'text', text: JSON.stringify(out) }], usage: { input_tokens: 900, output_tokens: 120, cache_read_input_tokens: 0, cache_creation_input_tokens: 0 } }) }); });
  await p.goto('file://' + path.join(__dirname, '..', 'dist', 'index.html') + '?q=0&debug'); await p.waitForFunction(() => document.getElementById('menu').style.display === 'flex', null, { timeout: 200000 });
  const res = {}, fail = [];
  res.noKey = await p.evaluate(() => __ai.AI.key === '' && document.getElementById('aistat').textContent);
  await p.fill('#aikey', 'sk-ant-test-SECRET123'); await p.click('#aisave');
  res.saved = await p.evaluate(() => [localStorage.getItem('shofarAiKey'), document.getElementById('aikey').value]);
  await p.click('#fly'); await p.waitForTimeout(1200);
  // chatter: run the radio for 3 minutes of game time
  const run = s => p.evaluate(s => __yeh.run(`(async () => { const dt = 1 / 10; for (let i = 0; i < ${s} * 10; i++) { clockT += dt; updateAmbient(dt); updateRadio(dt); if (i % 50 === 0) await new Promise(r => setTimeout(r, 30)); } })()`), s);
  await p.evaluate(() => __yeh.run(`(radioQ.length = 0, radioCur = null, ambT = 0.5, 0)`));
  await run(180);
  res.chat = await p.evaluate(() => __yeh.run(`({ heard: LOG.filter(l => /AI RADIO /.test(l)), calls: LOG.filter(l => /^.*AI chatter:/.test(l)).length, said: __ai.AI.said.length })`));
  const r0 = reqs[0];
  res.req = r0 && { model: r0.body.model, v: r0.h['anthropic-version'], dz: r0.h['anthropic-dangerous-direct-browser-access'], key: r0.h['x-api-key'], beta: r0.h['anthropic-beta'], fb: r0.body.fallbacks, fmt: r0.body.output_config.format.type, eff: r0.body.output_config.effort };
  // free speech
  await p.evaluate(() => __yeh.run(`(radioQ.length = 0, radioCur = null, ambT = 999, 0)`));
  res.talkOut = await p.evaluate(() => __vc.finish(['Shalom Control, Shofar One, how busy is the lane right now?'], 201));
  await p.waitForTimeout(3500); res.talkQ = await p.evaluate(() => __yeh.run(`LOG.filter(l => /AI RADIO Shilo Control/.test(l)).concat(radioQ.map(x => x.text || x.id))`));
  const tr = [...reqs].reverse().find(r => /answering the pilot/.test(r.body.system[0].text)) || reqs[reqs.length - 1];   /* a chatter refill can land after the talk request */ res.talkReq = { sys: /answering the pilot/.test(tr.body.system[0].text), acts: (tr.body.messages.slice(-1)[0].content.match(/Actions the game offers right now: (.*)/) || [])[1] };
  // the model picks an action: the game clears and answers with its own line
  talk = { reply: '', action: 'Request docking' }; await p.evaluate(() => __yeh.run(`(radioQ.length = 0, radioCur = null, BAY.cleared = false, 0)`));
  res.actOut = await p.evaluate(() => __vc.finish(['Shilo Control, Shofar One, I would like to come in and land please'], 202)); await p.waitForTimeout(3500);
  res.act = await p.evaluate(() => __yeh.run(`({ cleared: BAY.cleared, pad: BAY.my + 1, q: radioQ.map(x => x.id || x.text).concat(heard.slice(-3)) })`));
  // grammar and notes untouched
  const n0 = reqs.length;
  res.grammar = await p.evaluate(() => __vc.finish(['radar on'], 203));
  res.note = await p.evaluate(() => __vc.finish(['the nose looks too low when I look over my shoulder at the missiles'], 204));
  res.noCall = reqs.length === n0;
  // a refused key: recorded radio carries on
  mode = 'bad'; await p.evaluate(() => __yeh.run(`(__ai.AI.buf = [], __ai.AI.bad = false, __ai.AI.fails = 0, radioQ.length = 0, radioCur = null, ambT = 0.5, 0)`)); await run(120);
  res.bad = await p.evaluate(() => ({ bad: __ai.AI.bad, stat: document.getElementById('aistat').textContent }));
  res.recorded = await p.evaluate(() => __yeh.run(`heard.slice(-4)`));
  res.leak = await p.evaluate(() => __yeh.run(`LOG.some(l => l.includes('SECRET123'))`));
  res.log = await p.evaluate(() => __yeh.run(`LOG.filter(l => /AI|VOICE|raid|Raid/.test(l)).slice(-60)`)); console.log(JSON.stringify(res, null, 1));
  const ex = (c, m) => { if (!c) fail.push(m); };
  ex(/No key saved/.test(res.noKey), 'no-key status'); ex(res.saved[0] === 'sk-ant-test-SECRET123' && res.saved[1] === '', 'key saved and field cleared');
  ex(res.chat.heard.length >= 4, 'chatter lines spoken'); ex(new Set(res.chat.heard.map(l => l.replace(/^\S+\s+/, ''))).size === res.chat.heard.length, 'no repeated chatter line');
  ex(res.req && res.req.model === 'claude-opus-5-5' && res.req.v === '2026-10-21' && res.req.dz === 'true' && res.req.fb === 'default' && res.req.fmt === 'json_schema' && res.req.eff === 'low', 'request shape');
  ex(res.talkOut === 'cmd' && res.talkQ.some(t => /Lane one is busy/.test(t)), 'free speech answered'); ex(res.talkReq.sys && /Request docking/.test(res.talkReq.acts), 'talk request carries actions');
  ex(res.act.cleared && [2, 3, 4].includes(res.act.pad) && res.act.q.some(x => /^r_dockOK/.test(x)), 'action runs the game clearance');
  ex(res.grammar === 'cmd' && res.note === 'note' && res.noCall, 'grammar and notes untouched'); ex(res.bad.bad && /refused/.test(res.bad.stat), 'refused key flagged');
  ex(res.recorded.length > 0, 'recorded chatter after refusal'); ex(!res.leak, 'key not in log'); ex(!errs.length, 'page errors: ' + errs.join(' | '));
  console.log(fail.length ? 'FAIL: ' + fail.join('; ') : 'PASS'); await b.close(); process.exit(fail.length ? 1 : 0); })();
