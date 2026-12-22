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
  res.msl = await fin('Shofar Two, fire one missile', 330); res.mslLog = await R(`[LOG.filter(l => /WINGMAN order: missile/.test(l)).length, __crew.PW.msl, homers.filter(h => h.owner === 'wing').length]`);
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
  await R(`(raid.list.forEach(e => { e.raider = false; e.obj.position.set(4e5, 0, 0); }), 0)`);   /* the raid has served its purpose: out of gun range for the rest. raider = false: from CL a raider that far from the hauler has left the fight for good, and the later steps still need these three */
  // BK (BJ flight fixes): sound-alikes, split orders, distances, cockpit phrases, formation hold
  res.bkSt = await R(`[__crew.station('close up to 50 meters'), __crew.station('take position at my 12 o clock take position at my 12 o clock'), __crew.station('take station to my starboard forward quarter'), __crew.station('take station 20 meters off of my 10 o clock'), __crew.station('take station to my port rear corridor')]`);
  res.bkAddr = await R(`[__crew.light('So far too. Join me.'), (__crew.addr('Shilo 2, engage threat') || {}).to, (__crew.addr('We man, break contact') || {}).to, (__crew.addr('Show far 2. Take up station') || {}).to, (__crew.addr('Shilo, request docking') || {}).to || null]`);
  res.bkPend = await fin('Show far 2. Take up station to my...', 340); res.bkPendSt = await R(`[__crew.PW.pend, __crew.PW.order, __crew.follow('Starboard forward quarter.'), __crew.follow('I wonder what is for lunch')]`);
  await fin(res.bkPendSt[2] || 'x', 341); res.bkJoined = await R(`__crew.PW.slot && [Math.round(__crew.PW.slot.b), __crew.PW.pend]`);
  res.bkFrag = await R(`[__crew.follow('50 meters.'), __crew.follow('Ten o clock.'), __crew.follow('Jammer off.')]`);
  res.bkBare = await fin('Shofar 2.', 342); res.bkBareSt = await R(`[__crew.PW.pend, __crew.follow('take station to my port beam')]`);
  res.bkCk = await R(`['lock on', 'tracking off', 'set radar to 2.0 km range', 'track so far to', 'stop intercept', 'jam track on', 'track shilop', 'radar on'].map(t => __crew.cockpit(t))`);
  res.bkTrk = await fin('track so far to', 343); res.bkTrkSt = await R(`target && target.name`);
  res.bkBreak = await fin('We man, break contact', 344); res.bkBreakSt = await R(`__crew.PW.order`);
  // formation hold: 40 m off the port beam, then the lead rolls inverted and flies on; he must stay on the slot and roll with him
  await R(`(__crew.PW.e.shMax = __crew.PW.e.sh = 1e9, 0)`);   /* the raid is still on: keep him alive while he flies formation */
  const simWait = async sec => { const t0 = await R(`clockT`); for (let i = 0; i < 240; i++) { await wait(250); if ((await R(`clockT`)) - t0 >= sec) return; } };   /* the headless page runs slower than the clock on the wall */
  await R(`(S.vel.set(0, 0, 150), 0)`); await fin('Shofar Two, take station 40 metres at my 9 o clock', 345); await R(`(__crew.PW.e.obj.position.copy(S.pos).add(new THREE.Vector3(-60, 0, 20)), 0)`); await simWait(3);
  await R(`(S.q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI)), 0)`); await simWait(5);
  res.bkForm = await R(`[Math.round(__crew.slotErr()), Math.round(__crew.att()), __crew.PW.locked, LOG.filter(l => /WINGMAN formation/.test(l)).length]`); await R(`(S.vel.set(0, 0, 0), __crew.order('join'), 0)`);
  // BL (BK flight fixes): remarks are not orders, steady, radio check, status, sound-alikes, rejoin behind a fast lead, talk carries on, recommendations file
  res.blFast = await R(`['you are still in front of me', 'maintain position i will go around you', 'do not move', 'take wing station', 'respond', 'report status', 'fire one missile', 'take station astern of me'].map(t => { const x = __crew.fast(t, true); return x ? x.o : null; })`);
  res.blLight = await R(`[__crew.light('Shofar Two, take station, a sternner.'), __crew.light('Shafar to move to my right'), (__crew.addr('Go far to a move to my starboard side') || {}).to, (__crew.addr('Two o clock, 50 meters') || {}).to || null, (__crew.addr('Shofar, take station at my two o clock') || {}).to, __crew.station('move to my starboard side'), __crew.cockpit('lock'), __crew.cockpit('engage threat'), __crew.cockpit('find see-lope')]`);
  res.blRails = await R(`[(__crew.PW.rails || []).length, (__crew.PW.rails || []).filter(m => m.visible).length, __crew.PW.msl]`);
  await R(`(S.vel.set(0, 0, 260), 0)`); await fin('Shofar Two, take station 50 metres behind me', 346); await R(`(__crew.PW.e.obj.position.copy(S.pos).add(new THREE.Vector3(300, 100, 1500)), __crew.PW.e.vel.set(0, 0, 0), 0)`); await simWait(12);
  res.blRejoin = await R(`[Math.round(__crew.slotErr()), Math.round(__crew.att()), LOG.filter(l => /WINGMAN rejoin/.test(l)).length]`);
  res.blSteady = await fin('Shofar Two, maintain position. I will go around you.', 347); res.blSteadySt = await R(`__crew.PW.order`); await simWait(2); res.blSteadyV = await R(`Math.round(__crew.PW.e.vel.length())`);
  // ----- BM -----
  res.bmFast = await R(`['stop', 'hold still', 'stand still', 'cut speed', 'stop following me', 'do not keep station', 'hold position', 'maintain heading', 'do not maneuver', 'land at shilo', 'commence landing', 'proceed home', 'use guns only', 'missiles free', 'cease fire', 'stop jamming'].map(t => { const x = __crew.fast(t, true); return x ? x.o : null; })`);
  res.bmBare = await R(`[__crew.fast('stop', false), __crew.fast('guns only', false)]`);
  res.bmStop = await fin('Shofar Two, stop.', 371); res.bmStopSt = await R(`PW.order`); await simWait(5); res.bmStopV = await R(`[Math.round(PW.e.vel.length() * 10) / 10, LOG.filter(l => /WINGMAN stopped: at rest/.test(l)).length]`);
  res.bmGuns = await fin('Shofar Two, use guns only', 372); res.bmGunsSt = await R(`((() => { if (raid.active && raid.list.some(e => !e.dead && !e.gone)) return; spawnRaid(); raid.list.forEach((e, i) => { e.raider = false; e.obj.position.copy(S.pos).add(new THREE.Vector3(9000 + i * 300, 0, -9000)); }); })(), target = raid.list.find(e => !e.dead && !e.gone).contact, [PW.gunsOnly, pwOrder('missile', '', true), LOG.filter(l => /missile refused/.test(l)).length])`);
  res.bmFree = await fin('Shofar Two, missiles free', 373); res.bmFreeSt = await R(`PW.gunsOnly`);
  res.bmAi = await R(`[PW_ACTS.includes('steady') && PW_ACTS.includes('stop'), pwApply({ order: 'steady' }, 'x') && PW.order, pwApply({ order: 'stop' }, 'x') && PW.order]`);
  res.bmClip = await R(`(() => { const e = PW.e, keep = e.obj.position.clone(), n0 = CLIP.near; CLIP.near = 1e9; e.obj.position.copy(station.position); const o = clipScan(); e.obj.position.copy(keep); CLIP.near = n0; return (o || []).filter(l => /Shofar/.test(l)); })()`);
  res.bmFollow = await R(`(() => { const f = pwUp; pwUp = () => false; PW.pend = 'take station'; PW.heardT = performance.now(); const r = pwFollow('to my port beam'); pwUp = f; PW.pend = null; return r; })()`);
  res.bmNames = await R(`[pwLight('The show far two, join on me'), !!hfWake('Yoshua, Shofar One requesting landing'), !!hfWake('Zevulan seven two, say your cargo'), __crew.cockpit('attract nearest enemy'), __crew.cockpit('finds evulon')]`);
  res.bmNote = await R(`(hfHeard2(981, 'Claude, the wingman drifts wide.', 0, performance.now(), { start: 100, end: 103 }), aiConv('shilo'), hfHeard2(982, 'and he is upside down again', 0, performance.now(), { start: 105, end: 107 }), [LOG.filter(l => /DESIGNER NOTE \\d+ \\(carries on, 982\\)/.test(l)).length, LOG.filter(l => /982.*carries on the talk/.test(l)).length, AI_CONV_S])`);
  res.bmPin = await R(`[aiPin('ctlA', 'Zevulun 72, Yerushalayim Approach, descend when ready.'), aiPin('ctlA', 'Zevulun 72, contact Yerushalayim Approach on two.'), aiPin('ctlA', 'Kinor, Shilo Control, say state.')]`);
  res.bmDigest = await R(`(() => { const d = noteDigest(); return [/Counts from the whole log/.test(d), /test lines, kept from the whole flight/.test(d), /WINGMAN stopped/.test(d), d.length < 46000]; })()`);
  res.bmDoor = await R(`(() => { const c = CRAFT.yeh2, w0 = (yLights(0.1), YB.doorWant), l = yLocal(c.pos).clone(); c.path = [c.pos.clone(), c.pos.clone()]; c.i = 0; yLights(0.1); const w1 = YB.doorWant; c.path = null; yLights(0.1); return [w0, w1, YB.doorWant, Math.abs(l.y) < YB.ceil, LOG.filter(x => /blast doors: Yehoshua middle deck opening for/.test(x)).length]; })()`);
  res.bmFlee = await R(`(() => { let n = 0; const f = radioId; radioId = id => { if (id === 'w_flee') n++; }; const mk = () => ({ fac: 'mid', st: 'flee', fleeDir: new THREE.Vector3(1, 0, 0), obj: { position: S.pos.clone().add(new THREE.Vector3(20000, 0, 0)), visible: true, quaternion: new THREE.Quaternion(), userData: {} }, t: 0, fireT: 0, sh: 0, shMax: 1, hl: 1, hlMax: 1, lastHit: 0, vel: new THREE.Vector3(), w: new THREE.Vector3(), contact: {} }); raid.fleeCalled = false; const a = mk(), b = mk(); try { aiFighter(a, 0.016); aiFighter(b, 0.016); } catch (e) { n = 'threw ' + e.message; } radioId = f; return [n, a.gone, b.gone]; })()`);
  res.bmIntent = await R(`(() => { const k = [LIVE.intent, LIVE.intentOn]; LIVE.intent = 'X1 goal'; LIVE.intentOn = true; const on = /^DESIGN INTENT[\\s\\S]*X1 goal[\\s\\S]*DESIGN BRIEF/.test(noteBrief()); LIVE.intentOn = false; const off = !/X1 goal/.test(noteBrief()); [LIVE.intent, LIVE.intentOn] = k; return [on, off, !!document.getElementById('aiintent')]; })()`);
  await R(`(pwOrder('join', '', true), 0)`);
  res.blStatus = await fin('Shofar Two, report status', 348); res.blStatusLog = await R(`LOG.filter(l => /WINGMAN status/.test(l)).slice(-1)[0] || ''`);
  res.blAck = await fin('Shofar Two, respond', 349); res.blAckLog = await R(`LOG.filter(l => /radio check answered/.test(l)).length`);
  res.blConv = await R(`(aiConv('shilo'), [(hfWake('how is the weather down there') || {}).text || null, (aiConv('wing'), (hfWake('you are still in front of me') || {}).text || null), (AI.conv.t = -1e9, hfWake('how is the weather down there'))])`);
  // hesitation: an unfinished command is held and joined to what follows; fillers are dropped
  res.blClean = await R(`[__hf.clean('Computer, uh, radar on'), __hf.unfinished('Computer, set radar range...'), __hf.unfinished('Computer, radar on'), __hf.unfinished('Shilo Control, request')]`);
  await R(`(__hf.heard('Computer, set radar range...', 961), 0)`); res.blHold1 = await R(`!!__hf.HF.hold`); await R(`(__hf.heard('10 kilometers.', 962), 0)`); await wait(300);
  /* both phrases in one call: the held words run out on a real clock, and a slow frame between two calls could outlast it */ await R(`(__hf.heard('Shilo Control, request...', 963), __hf.heard('Computer, radar on', 964), 0)`); await wait(300);
  res.blHold = await R(`[!!__hf.HF.hold, LOG.filter(l => /joined to the held words/.test(l)).length, LOG.filter(l => /VOICE CMD: .*radar range/.test(l)).length, LOG.filter(l => /dropped, you started again/.test(l)).length]`);
  /* CL: a call that opens with the name of the station that just spoke is yours; its line coming back through the mic is still dropped */ res.clEcho = await R(`(__hf.said('Shofar One, Shilo Control. Kibalti, lane one is open.'), __hf.said('Shofar Two, defending you.'), ['Shilo Control, request landing', 'Shofar Two, engage', 'Shilo Control, Kibalti, lane one is open', 'Shofar Two, defending you'].map(t => __hf.echo(t)))`);
  // the brief file and the live notebook, with a stand-in for the picked folder
  res.blLive = await R(`(async () => { const files = { 'brief.md': 'Watch the rejoin at speed.' }, wrote = {}; const fh = (store, n) => ({ getFile: async () => ({ text: async () => store[n] }), createWritable: async () => ({ write: async t => { wrote[n] = String(t); }, close: async () => {} }) });
    const live = { 'claude says.md': '- old line from an earlier flight' }; const dirL = { getFileHandle: async (n, o) => { if (!(n in live) && !(o && o.create)) throw new Error('none'); return fh(live, n); } };
    const sd = [SAVEDIR.h, SAVEDIR.ok]; SAVEDIR.h = { name: 'Shofar', getFileHandle: async n => { if (!(n in files)) throw new Error('none'); return fh(files, n); }, getDirectoryHandle: async () => dirL }; SAVEDIR.ok = true;
    const L = __live.LIVE; L.briefT = L.saysT = L.writeT = -1e9; L.first = true; await __live.tick(); const b1 = /LATEST NOTES FROM THE DESIGNER[^]*Watch the rejoin at speed/.test(__live.brief());
    live['claude says.md'] += '\\n- Tov, your wingman rejoined in nine seconds.'; files['brief.md'] = 'New note.'; L.briefT = L.saysT = L.writeT = -1e9; await __live.tick();
    const out = [b1, /New note/.test(__live.brief()), LOG.filter(l => /DESIGNER LIVE NOTE/.test(l)).length, LOG.some(l => /DESIGNER LIVE NOTE: Tov, your wingman/.test(l)), /Lines: \\d+/.test(wrote['flight log.txt'] || ''), L.writes >= 1];
    SAVEDIR.h = sd[0]; SAVEDIR.ok = sd[1]; return out; })()`);
  res.blRec = await R(`(NOTES.recs = [{ priority: 'high', title: 'T1', evidence: 'E1', fix: 'F1' }], noteRecFile() || '')`); await R(`(NOTES.recs = null, S.vel.set(0, 0, 0), __crew.order('join'), 0)`);
  // 2c. a general order: the AI plans, the game asks again, a new order from the pilot ends it (Tov 12 Dec)
  n0 = reqs.length; res.gen = await fin('Shofar Two, protect Benayahu', 316); await wait(2500); res.genCalled = reqs.length > n0; res.plan0 = await R(`__crew.PW.plan && [__crew.PW.plan.goal, __crew.PW.order, __crew.PW.anchor && __crew.PW.anchor.name]`);
  if (process.env.DBG) console.log((await R(`LOG.slice(-30)`)).join('\n'), errs);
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
  /* from CL a raid waits for a hauler to stop, so one may not be up yet when this step comes: start it here */ await R(`if (!raid.active || !raid.list.some(e => !e.dead && !e.gone)) { spawnRaid(); raid.list.forEach((e, i) => { e.raider = false; e.obj.position.copy(S.pos).add(new THREE.Vector3(9000 + i * 300, 0, -9000)); }); } 0`);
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
  const J = JSON.stringify;
  ex(res.msl === 'cmd' && res.mslLog[0] === 1 && res.mslLog[1] === 3, 'wingman fires one missile of four: ' + J(res.mslLog));
  ex(res.bkSt[0] && res.bkSt[0][1] === 50, 'close up to 50 metres keeps 50: ' + J(res.bkSt[0])); ex(res.bkSt[1] && res.bkSt[1][0] === 0 && res.bkSt[1][1] <= 300, 'repeated 12 o clock stays near: ' + J(res.bkSt[1]));
  ex(res.bkSt[2] && res.bkSt[2][0] === 45, 'starboard forward quarter is the bow: ' + J(res.bkSt[2])); ex(res.bkSt[3] && res.bkSt[3][0] === 300 && res.bkSt[3][1] === 20, '20 m at 10 o clock: ' + J(res.bkSt[3])); ex(res.bkSt[4] && res.bkSt[4][0] === 225, 'port rear corridor = quarter');
  ex(/^shofar two/.test(res.bkAddr[0]) && res.bkAddr[1] === 'wing' && res.bkAddr[2] === 'wing' && res.bkAddr[3] === 'wing' && res.bkAddr[4] !== 'wing', 'callsign sound-alikes reach Shofar Two: ' + J(res.bkAddr));
  ex(res.bkPend === 'cmd' && typeof res.bkPendSt[0] === 'string' && res.bkPendSt[1] !== 'engage' && /starboard forward quarter/i.test(res.bkPendSt[2] || '') && res.bkPendSt[3] !== null, 'half an order waits for the rest: ' + J(res.bkPendSt));
  ex(res.bkJoined && res.bkJoined[0] === 45 && res.bkJoined[1] === null, 'the two halves make one station order: ' + J(res.bkJoined));
  ex(res.bkFrag[0] && res.bkFrag[1] && res.bkFrag[2] === null, 'bare distance or clock amends the station, other talk does not: ' + J(res.bkFrag)); ex(res.bkBare === 'cmd' && res.bkBareSt[0] === '' && res.bkBareSt[1], 'his name alone waits for the order');
  ex(J(res.bkCk) === J(['track nearest threat', 'drop target', 'radar range 2', 'target Shofar Two', 'intercept off', 'jam track', 'track shilo', null]), 'cockpit phrases: ' + J(res.bkCk)); ex(res.bkTrk === 'cmd' && res.bkTrkSt === 'Shofar 2' || /Shofar/.test(res.bkTrkSt || ''), 'track Shofar Two: ' + res.bkTrkSt);
  ex(J(res.blFast) === J([null, 'steady', 'stop', 'join', 'ack', 'status', 'missile', 'station']), 'BL order words: ' + J(res.blFast));
  ex(J(res.bmFast) === J(['stop', 'stop', 'stop', 'stop', 'stop', 'stop', 'stop', 'steady', 'steady', 'rtb', 'rtb', 'rtb', 'guns_only', 'missiles_free', 'tight', null]), 'BM order words: ' + J(res.bmFast)); ex(res.bmBare[0] === null && res.bmBare[1] === null, 'stop and guns only need his name');
  ex(res.bmStop === 'cmd' && res.bmStopSt === 'stop' && res.bmStopV[0] < 1 && res.bmStopV[1] === 1, 'stop brakes him to rest: ' + J([res.bmStopSt, res.bmStopV]));
  ex(res.bmGuns === 'cmd' && res.bmGunsSt[0] === true && res.bmGunsSt[1] === false && res.bmGunsSt[2] === 1 && res.bmFree === 'cmd' && res.bmFreeSt === false, 'guns only refuses a missile until missiles free: ' + J(res.bmGunsSt));
  ex(res.bmAi[0] && res.bmAi[1] === 'steady' && res.bmAi[2] === 'stop', 'the AI can pick steady and stop: ' + J(res.bmAi));
  ex(res.bmClip.length === 1 && /CLIP \d+: Shofar.* is \d+ m inside Shilo/.test(res.bmClip[0]), 'wall clip logged with names: ' + J(res.bmClip));
  ex(res.bmFollow === 'Shofar Two, take station to my port beam', 'second half of an order counts before he is up: ' + res.bmFollow);
  ex(/^shofar two/.test(res.bmNames[0]) && res.bmNames[1] && res.bmNames[2] && res.bmNames[3] === 'track nearest threat' && /target Zevulun/.test(res.bmNames[4] || ''), 'BM names and phrases: ' + J(res.bmNames));
  ex(res.bmNote[0] === 1 && res.bmNote[1] === 0 && res.bmNote[2] === 12, 'a note carries on ahead of the talk window: ' + J(res.bmNote));
  ex(/^Zevulun 72, Shilo Control, descend/.test(res.bmPin[0]) && /contact Yerushalayim Approach/.test(res.bmPin[1]) && /Kinor, Shilo Control/.test(res.bmPin[2]), 'chatter speaker names pinned: ' + J(res.bmPin));
  ex(res.bmDigest.every(Boolean), 'digest has the count block and test lines: ' + J(res.bmDigest));
  ex(res.bmDoor[0] === 0 && res.bmDoor[1] === 1 && res.bmDoor[2] === 0 && res.bmDoor[3] && res.bmDoor[4] >= 1, 'Yehoshua doors open for her shuttle: ' + J(res.bmDoor));
  ex(res.bmIntent.every(Boolean), 'design intent leads the brief and can be switched off: ' + J(res.bmIntent));
  ex(res.bmFlee[0] === 1 && res.bmFlee[1] && res.bmFlee[2], 'Kinor calls one runner a raid: ' + J(res.bmFlee));
  ex(/astern/.test(res.blLight[0]) && /^shofar two/.test(res.blLight[1]) && res.blLight[2] === 'wing' && res.blLight[3] === null && res.blLight[4] === 'wing' && res.blLight[5] && res.blLight[5][0] === 90 && res.blLight[6] === 'track nearest threat' && res.blLight[7] === 'track nearest threat' && /shilo/.test(res.blLight[8] || ''), 'BL sound-alikes and cockpit phrases: ' + J(res.blLight));
  ex(res.blRails[0] === 4 && res.blRails[1] === res.blRails[2], 'his missiles leave the pylons: ' + J(res.blRails));
  ex(res.blRejoin[0] < 25 && res.blRejoin[1] < 15 && res.blRejoin[2] >= 1, 'rejoin behind a lead at 260 m/s: ' + J(res.blRejoin));
  ex(res.blSteady === 'cmd' && res.blSteadySt === 'steady' && res.blSteadyV > 50, 'maintain position flies steady: ' + J([res.blSteadySt, res.blSteadyV]));
  ex(/hull \d+ percent/.test(res.blStatusLog) && res.blAckLog === 1, 'status and radio check with no AI call: ' + res.blStatusLog);
  ex(/^Shilo Control, /.test(res.blConv[0] || '') && res.blConv[1] === 'Shofar Two, you are still in front of me' && !res.blConv[2], 'talk carries on with no name, then lapses: ' + J(res.blConv));
  ex(res.blClean[0] === 'Computer, radar on' && res.blClean[1] && !res.blClean[2] && res.blClean[3], 'fillers dropped, unfinished phrases spotted: ' + J(res.blClean));
  ex(res.blHold1 && !res.blHold[0] && res.blHold[1] === 1 && res.blHold[2] >= 1 && res.blHold[3] === 1, 'held command joined; a fresh start drops the held words: ' + J(res.blHold));
  ex(J(res.clEcho) === '[false,false,true,true]', 'a call to the station that just spoke is heard, its echo is dropped: ' + J(res.clEcho));
  ex(J(res.blLive) === J([true, true, 1, true, true, true]), 'brief.md read, live note spoken once, log written: ' + J(res.blLive));
  ex(/1\. \[high\] T1/.test(res.blRec) && /Evidence: E1/.test(res.blRec), 'recommendations file');
  ex(res.bkBreak === 'cmd' && res.bkBreakSt === 'join', 'break contact rejoins'); ex(res.bkForm[0] < 25 && res.bkForm[1] < 15 && res.bkForm[2], 'formation hold: on the slot and rolled with the lead: ' + J(res.bkForm));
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
