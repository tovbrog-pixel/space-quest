// Build BI checks (12 Dec 2026): the crew on the live AI link, with a mocked Claude API.
// Wingman fixed orders act at once with no API call; the AI wingman order is checked and flown; ships answer by name in their own voice;
// the instructor answers a question during training; the raid commander's orders land on the raiders; an unclear call gets a natural
// say-again; Whisper silence noise and long notes stay off the radio. node tools/crewtest.js
const { chromium } = require('playwright'); const path = require('path');
(async () => { const b = await chromium.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 640, height: 360 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const reqs = []; let rcOrders = [];
  let planN = 0; const planSeen = [];
  await p.route('https://api.anthropic.com/**', async r => { const q = r.request(); if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' } });
    const body = JSON.parse(q.postData()), sys = body.system[0].text, last = body.messages.slice(-1)[0].content; reqs.push({ sys, last });
    let out;
    if (/background radio/.test(sys)) out = { exchanges: [] };
    else if (/raid commander/.test(sys)) out = { intent: 'Go dark and take the haulers while the fighter hunts.', orders: rcOrders };
    else if (/He gave you a standing order/.test(sys)) { planN++; planSeen.push(last); out = planN === 1 ? { order: 'keep', target: '', bearing_deg: 0, distance_m: 0, height_m: 0, say: '', why: 'no threat near her', done: false } : planN === 2 ? { order: 'hold', target: '', bearing_deg: 0, distance_m: 0, height_m: 0, say: 'Two, holding between her and the gate.', why: 'block the gate side', done: false } : { order: 'join', target: '', bearing_deg: 0, distance_m: 0, height_m: 0, say: 'Two, she is safe. Rejoining.', why: 'threat gone', done: true }; }
    else if (/Shofar Two, the player's wingman/.test(sys) && /protect Benayahu/.test(last)) out = { reply: 'Two, I have Benayahu.', order: 'escort', target: 'benayahu', bearing_deg: 0, distance_m: 0, height_m: 0, standing: 'protect Benayahu from raiders' };
    else if (/Shofar Two, the player's wingman/.test(sys) && /keep an eye on Benayahu/.test(last)) out = { reply: 'Two, staying with Benayahu.', order: 'escort', target: 'benayahu', bearing_deg: 0, distance_m: 0, height_m: 0 };
    else if (/Shofar Two, the player's wingman/.test(sys) && /barrel roll/.test(last)) out = { reply: 'Two, unable, I only fly the orders on the card. I can take station off your wing.', order: 'unable', target: '', bearing_deg: 0, distance_m: 0, height_m: 0 };
    else if (/Shofar Two, the player's wingman/.test(sys) && /drop back a bit and go high/.test(last)) out = { reply: 'Two, dropping back, high.', order: 'station', target: '', bearing_deg: 180, distance_m: 600, height_m: 150 };
    else if (/Shofar Two, the player's wingman/.test(sys)) out = /stay on my wing and watch the lead/.test(last) ? { reply: 'Two, music on the lead.', order: 'jam', target: 'lead' } : { reply: 'Two, say again?', order: 'none', target: '' };
    else if (/the battleship Yehoshua/.test(sys)) out = { reply: 'Shofar One, Yehoshua. Refit bay is warm, come when ready.', action: 'none' };
    else if (/EW instructor/.test(sys)) out = { reply: /matched no command/.test(last) ? 'Say again, I missed that.' : 'Orev two heard your jammer at thirty kilometres and crossed bearings with Orev one.', action: 'none' };
    else if (/matched no command/.test(last)) out = { reply: 'Shofar One, Shilo Control, say again, you were broken.', action: 'none' };
    else out = { reply: 'Shofar One, Shilo Control, go ahead.', action: 'none' };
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
  let n0 = reqs.length; res.join = await fin('Shofar Two, join on me.', 301); res.joinUp = await R(`__crew.PW.e && !__crew.PW.e.dead && !__crew.PW.e.gone`);
  await R(`spawnRaid(); for (const e of raid.list) e.obj.position.copy(S.pos).add(new THREE.Vector3(0, 0, -5000)); 0`);
  res.cover = await fin('Two, cover me', 302); res.jam = await fin('Shofar Two, jam the lead raider', 303);
  res.wOrder = await R(`[__crew.PW.order, __crew.PW.tgt && __crew.PW.tgt.contact.name]`); res.fastNoCall = reqs.length === n0;
  res.jamEff = await R(`(() => { const e = __crew.PW.tgt; __crew.PW.e.obj.position.copy(S.pos).add(new THREE.Vector3(120, 10, 160)); return e ? [pwJamming(e), ewAimErr(e)] : null; })()`);
  res.unaddressedJamTrack = await R(`__crew.fast('jam track', false)`);
  // 2. wingman by AI: a free order checked against the game list
  await R(`__crew.order('join')`); n0 = reqs.length; await fin('Shofar Two, stay on my wing and watch the lead for me', 304); await wait(2500);
  res.wAi = await R(`[__crew.PW.order, LOG.filter(l => /AI TALK Shofar Two/.test(l)).slice(-1)[0]]`); res.wAiCalled = reqs.length > n0;
  // 2b. stations, escort, scout, unable (Tov 12 Dec: "take station 1000m off my starboard rear quarter"; "tell him anything")
  res.parse = await p.evaluate(() => ['take station 1000m off my starboard rear quarter', 'Take station 1,000 meters off my starboard rear quarter.', 'take station one kilometer on my port beam', 'trail me at 500 meters', 'hold position at my four o clock high, 800 metres', 'take station two thousand metres ahead of me', 'close up', 'cover me'].map(t => __crew.station(t)));
  await R(`(raid.active = false, raid.list.forEach(e => { e.dead = true; e.obj.visible = false; }), __crew.order('join'), S.vel.set(0, 0, -150), 0)`); n0 = reqs.length;
  res.stFast = await fin('Shofar Two, take station 1000 metres off my starboard rear quarter', 310); res.stSlot = await R(`__crew.PW.slot && [Math.round(__crew.PW.slot.right), Math.round(__crew.PW.slot.back), __crew.PW.slot.say]`); res.stNoCall = reqs.length === n0;
  await R(`(() => { for (let i = 0; i < 1600; i++) { S.pos.addScaledVector(S.vel, 0.05); updateWar(0.05); } return 0; })()`); res.stErr = await R(`Math.round(__crew.slotErr())`);
  await fin('Shofar Two, drop back a bit and go high', 311); await wait(2500); res.stAi = await R(`__crew.PW.slot && [Math.round(__crew.PW.slot.b), Math.round(__crew.PW.slot.d), Math.round(__crew.PW.slot.up)]`);
  await fin('Shofar Two, keep an eye on Benayahu for me', 312); await wait(2500); res.escort = await R(`[__crew.PW.order, __crew.PW.anchor && __crew.PW.anchor.name]`);
  res.scout = await fin('Shofar Two, scout gate three', 313); res.scoutSt = await R(`[__crew.PW.order, __crew.PW.scout && __crew.PW.scout.c.name, !!__crew.PW.anchor, __crew.place('gate three'), CONTACTS.filter(c => /gate/i.test(c.name)).map(c => c.name + (c.obj.visible === false ? ' hidden' : '')).join('|')]`);
  await fin('Shofar Two, do a barrel roll for me', 314); await wait(2500); res.unable = await R(`LOG.filter(l => /WINGMAN unable/.test(l))`);
  // 2c. a general order: the AI plans, the game asks again, a new order from the pilot ends it (Tov 12 Dec)
  n0 = reqs.length; res.gen = await fin('Shofar Two, protect Benayahu', 316); await wait(2500); res.genCalled = reqs.length > n0; res.plan0 = await R(`__crew.PW.plan && [__crew.PW.plan.goal, __crew.PW.order, __crew.PW.anchor && __crew.PW.anchor.name]`);
  await R(`(__crew.replan(), 0)`); await wait(1500); res.plan1 = await R(`[__crew.PW.plan && __crew.PW.plan.n, __crew.PW.order, !!__crew.PW.anchor]`);
  await R(`(__crew.replan(), 0)`); await wait(1500); res.plan2 = await R(`[__crew.PW.plan && __crew.PW.plan.n, __crew.PW.order, !!__crew.PW.plan]`);
  await R(`(__crew.replan(), 0)`); await wait(1500); res.plan3 = await R(`[__crew.PW.plan, __crew.PW.order]`); res.planLog = await R(`LOG.filter(l => /WINGMAN plan/.test(l))`); res.planSeen = planSeen.length && /Standing order: protect Benayahu[\s\S]*Hostiles:/.test(planSeen[0]);
  await fin('Shofar Two, protect Benayahu', 317); await wait(2500); await fin('Two, cover me', 318); res.planEnd = await R(`[__crew.PW.plan, __crew.PW.order]`);
  res.dark = await fin('Shofar Two, go dark', 315); res.darkSt = await R(`__crew.PW.e.contact.dark`); await R(`(__crew.order('join'), S.vel.set(0, 0, 0), 0)`);
  await fin('Shilo Control, how busy is the lane right now?', 316); await wait(2000);
  // 3. a ship by name
  await R(`(radioQ.length = 0, radioCur = null, 0)`); await fin('Yehoshua, Shofar One, is your refit bay open?', 305); await wait(2500);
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
  ex(res.gen === 'cmd' && res.genCalled && res.plan0 && res.plan0[1] === 'join' && res.plan0[2] === 'Benayahu', 'general order goes to the AI and starts a standing order: ' + JSON.stringify(res.plan0));
  ex(res.plan1[0] === 1 && res.plan1[2] === true, 'planner keep leaves the move alone'); ex(res.plan2[0] === 2 && res.plan2[1] === 'hold' && res.plan2[2], 'planner changes the move, order stands');
  ex(res.plan3[0] === null && res.plan3[1] === 'join', 'planner finishes the order'); ex(res.planLog.length >= 4 && res.planSeen, 'plan decisions logged, picture sent: ' + res.planLog.length); ex(res.planEnd[0] === null && res.planEnd[1] === 'cover', 'a new order from the pilot ends the standing order');
  ex(res.tick, 'wingman tick on start page'); ex(res.join === 'cmd' && res.joinUp, 'join launches Shofar Two');
  ex(res.cover === 'cmd' && res.jam === 'cmd' && res.wOrder[0] === 'jam' && res.wOrder[1], 'fixed orders'); ex(res.fastNoCall, 'fixed orders make no API call');
  ex(res.jamEff && res.jamEff[0], 'his jammer works on the target'); ex(res.unaddressedJamTrack === null, '"jam track" stays the pilot\'s');
  ex(res.wAiCalled && res.wAi[0] === 'jam', 'AI wingman order flown');
  ex(JSON.stringify(res.parse.slice(0, 2).map(x => x && x.slice(0, 2))) === '[[135,1000],[135,1000]]' && res.parse[2] && res.parse[2][0] === 270 && res.parse[2][1] === 1000 && res.parse[3] && res.parse[3][0] === 180 && res.parse[3][1] === 500
    && res.parse[4] && res.parse[4][0] === 120 && res.parse[4][1] === 800 && res.parse[4][2] > 0 && res.parse[5] && res.parse[5][0] === 0 && res.parse[5][1] === 2000 && res.parse[6] && res.parse[7] === null, 'station phrases parse');
  ex(res.stFast === 'cmd' && res.stSlot && Math.abs(res.stSlot[0] - 707) < 3 && Math.abs(res.stSlot[1] - 707) < 3 && res.stNoCall, 'station order acts at once'); ex(res.stErr < 250, 'he reaches and holds the station (' + res.stErr + ' m off)');
  ex(res.stAi && res.stAi[0] === 180 && res.stAi[1] === 600 && res.stAi[2] === 150, 'AI station order'); ex(res.escort[0] === 'join' && res.escort[1] === 'Benayahu', 'AI escort order');
  ex(res.scout === 'cmd' && res.scoutSt[0] === 'scout' && res.scoutSt[1] === 'Lane gate 3', 'scout order'); ex(res.unable.length === 1, 'unable is logged'); ex(res.dark === 'cmd' && res.darkSt === true, 'radar off order');
  ex(res.ship.some(t => /^yehoshua: .*Refit bay is warm/.test(t) || /AI RADIO Yehoshua.*Refit bay is warm/.test(t)), 'Yehoshua answers in his voice');
  ex(res.rc.log.length && res.rc.cmd.some(c => c[1] === 'regroup' && c[2]) && res.rc.cmd.some(c => c[1] === 'attack_haulers'), 'raid commander orders applied');
  ex(res.unclear === 'cmd' && res.unclearQ.some(t => /^(ctlA|wing): .*say again/.test(t) || /AI RADIO (Shilo Control|Shofar Two).*say again/.test(t)), 'unclear call gets a say-again');
  ex(res.noise === 'note' && res.longNote === 'note' && res.noiseNoCall, 'noise and long notes stay off the radio');
  ex(res.ins.some(l => /AI TALK instructor/.test(l)) && res.insReq, 'instructor answers'); ex(res.allPromptsUnclear.every(Boolean), 'every station prompt asks back when unclear');
  ex(!res.leak, 'key not in log'); ex(!errs.length, 'page errors: ' + errs.join(' | '));
  console.log(fail.length ? 'FAIL: ' + fail.join('; ') : 'PASS'); await b.close(); process.exit(fail.length ? 1 : 0); })();
