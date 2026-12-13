// Gilgal range station checks (build BV): docking and service in the hangar, the door as a solid, Range Control's fly-in call, exercises that start
// where you are, the voice route to Range Control, T5 simulated rounds, T6 escort, intruder probes and the batteries' rule. node tools/rngtest.js
const { chromium } = require('playwright'); const path = require('path');
(async () => { const b = await chromium.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 480, height: 270 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.join(__dirname, '..', 'dist', 'index.html') + '?q=0&debug'); await p.waitForFunction(() => document.getElementById('menu').style.display === 'flex', null, { timeout: 180000 });
  await p.click('#fly'); await p.waitForTimeout(1500);
  let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
  const R = (src) => p.evaluate(x => __yeh.run(x), '(() => {' + src + '})()');
  const step = (sec) => R(`for (let t = 0; t < ${sec}; t += 1 / 30) { clockT += 1 / 30; flight(1 / 30); updateTraffic(1 / 30); updateWar(1 / 30); updateFleet(1 / 30); updateLife(1 / 30); } return __rng.state();`);
  const g = await R(`return [Math.round(RB.c.length() / 1000), Math.round(RB.c.distanceTo(RNG.C) / 1000), Math.round(RB.c.distanceTo(TAC.C) / 1000), RB.bats.length, RB.masts.length];`);
  ok(g[0] > 330 && g[0] < 350 && g[1] === 20 && g[2] === 20 && g[3] === 8 && g[4] === 4, 'Gilgal 340 km out, 8 batteries, 4 masts: ' + g);
  // fly-in call
  await R(`TAC.wing = false; RB.probe.mode = 'off'; paused = true; S.pos.copy(RB.c).add(new THREE.Vector3(0, 0, 40000)); S.vel.set(0, 0, 0); S.thr = 0;`);
  await R(`rHello();`); let L = await R(`return LOG.filter(l => /fly-in call/.test(l)).length;`); ok(L === 1, 'Range Control calls on arrival: ' + L);
  // docking and service
  await R(`S.msl = 0; RAILS.forEach(m => m.visible = false); S.armor = 0.6; __rng.approach(900);`); let s = await step(1); ok(s.door === 0 && !s.cleared, 'door shut before clearance: ' + JSON.stringify(s));
  const sd0 = await R(`const so = SOLIDS.find(x => x.o === GILGAL); return so.sd(new THREE.Vector3(0, 0, -RB.hz - 1));`); ok(sd0 < 1, 'shut door is solid: ' + sd0.toFixed(1));
  const co0 = await R(`target = null; const o = commOptions(); return [o.who, o.list.map(x => x.label)];`); ok(co0[0] === 'RANGE CONTROL' && co0[1][0] === 'Request docking', 'comms near Gilgal: ' + co0);
  await R(`commOptions().list[0].r();`); s = await step(8); ok(s.cleared && s.door === 1, 'door up 8 s after clearance: ' + JSON.stringify(s));
  const sd1 = await R(`const so = SOLIDS.find(x => x.o === GILGAL); return [so.sd(new THREE.Vector3(0, 0, -RB.hz - 1)), so.sd(new THREE.Vector3(0, 0, 0)), so.sd(new THREE.Vector3(0, 0, -RB.hz - 50))];`); ok(sd1.every(x => x > 5), 'open mouth and hangar are clear: ' + sd1.map(Math.round));
  await p.evaluate(() => __rng.overPad(8)); s = await step(5); ok(s.docked && s.at === 'rng', 'pad one takes the ship: ' + JSON.stringify(s));
  s = await step(8); ok(s.door === 0 && s.svc && s.svcAt === 'rng', 'door shut and range crew out: ' + JSON.stringify(s));
  const refuse = await R(`ewtStart('t1'); return EWT.id;`); ok(!refuse, 'no exercise while docked: ' + refuse);
  s = await step(80); ok(s.msl === 4 && s.armor > 0.99 && !s.svc, 'rearmed and repaired at Gilgal: ' + JSON.stringify(s));
  const co1 = await R(`const o = commOptions(); return [o.who, o.list.map(x => x.label)];`); ok(co1[1][0] === 'Request departure', 'comms docked: ' + co1);
  await R(`__rng.rDepart();`); s = await step(10); ok(!s.docked && s.at === null && s.door === 1, 'released and lifted, door up: ' + JSON.stringify(s));
  // an exercise started on the range starts where you are and keeps your state
  await R(`S.pos.copy(RB.c).addScaledVector(RNG.F, 5000); S.armor = 0.7; S.vel.set(0, 0, -50);`); const ip = await R(`const p0 = S.pos.clone(); __tac.start('t1'); return [EWT.id, Math.round(S.pos.distanceTo(p0)), S.armor, Math.round(EWT.ents[0].obj.position.distanceTo(S.pos))];`);
  ok(ip[0] === 't1' && ip[1] === 0 && ip[2] === 0.7 && Math.abs(ip[3] - 8000) < 1600, 'exercise starts in place, hull kept: ' + ip);
  // voice route without a key: "Range Control, request waves, rookie"
  await R(`paused = false; vcRun(['Range control, Shofar one, request waves.']);`); await p.waitForTimeout(300); const v = await R(`return [EWT.id, LOG.filter(l => /Range Control/.test(l)).slice(-1)[0]];`); ok(v[0] === 't4', 'voice to Range Control starts waves: ' + v);
  const hf = await R(`return [hfWake('Range, Shofar One, request a duel'), hfWake('Gilgal, request docking')].map(x => x && x.kind);`); ok(hf.every(k => k === 'radio'), 'hands-free hears Range and Gilgal as radio: ' + hf);
  const ap = await R(`__rng.rngApply({ action: 't2', reply: '', pilots: 'rookie', damage: 'practice', wingman: 'same' }); return new Promise(r => setTimeout(() => r([EWT.id, TAC.pil, TAC.practice]), 200));`); ok(ap[0] === 't2' && ap[1] === 'rookie' && ap[2] === true, 'Range Control action with settings: ' + ap);
  await R(`TAC.practice = false; TAC.pil = 'mixed';`);
  // T5: simulated rounds both ways
  const t5 = await R(`__tac.start('t5'); const a = EWT.ents[0], arm = S.armor; for (let i = 0; i < 4; i++) playerHurt(100, S.pos.clone()); const mid = [S.armor === arm, TAC.run.simOnYou];
    for (let i = 0; i < 10; i++) hurt(a, 50, 'player', a.obj.position.clone()); return [mid, a.dead, !!a.simOut, a.hl === a.hlMax, TAC.run.done, LOG.filter(l => /TACTICAL RESULT/.test(l)).slice(-1)[0]];`);
  ok(t5[0][0] && t5[0][1] === 4 && !t5[1] && t5[2] && t5[3] && t5[4] && /aggressor killed/.test(t5[5]), 'T5 scores hits, nobody hurt: ' + JSON.stringify(t5));
  // T6: the tug crosses, raiders go for it, your rounds never land on it
  const t6 = await R(`__tac.start('t6'); const T = TAC.tug; hurt(T.e, 500, 'player', T.o.position.clone()); const ff = [T.e.hl === T.e.hlMax, TAC.run.tugFF]; const tg = EWT.ents.map(e => e.tgt === T.e);
    const k0 = T.k; for (let i = 0; i < 300; i++) { updateWar(1 / 30); clockT += 1 / 30; } return [ff, tg, +(T.k - k0).toFixed(3), S.rogue];`);
  ok(t6[0][0] && t6[0][1] === 1 && t6[1].length === 2 && t6[1].every(Boolean) && t6[2] > 0.01 && !t6[3], 'T6 tug moves, raiders on it, no friendly fire: ' + JSON.stringify(t6));
  const t6b = await R(`const T = TAC.tug; hurt(T.e, 1e6, 'ai', T.o.position.clone()); updateWar(1 / 30); return [TAC.run.outcome, LOG.filter(l => /TACTICAL RESULT/.test(l)).slice(-1)[0]];`); ok(t6b[0] === 'tug lost', 'T6 tug lost ends the run: ' + t6b[1]);
  const t6c = await R(`__tac.start('t6'); TAC.tug.k = 0.999; for (let i = 0; i < 30; i++) { updateWar(1 / 30); clockT += 1 / 30; } return TAC.run.outcome;`); ok(t6c === 'tug through', 'T6 tug through: ' + t6c);
  await R(`ewtEnd('test');`); const gone = await R(`return [!!TAC.tug, CONTACTS.some(c => c.name === 'Range tug')];`); ok(!gone[0] && !gone[1], 'tug cleared at the end: ' + gone);
  // intruder probe: real raiders, the batteries fire on them, never on exercise craft
  const pr = await R(`RB.probe.mode = 'between'; RB.probe.next = clockT - 1; S.pos.copy(RB.c).addScaledVector(RNG.F, 3000); rProbe(0.1); const L2 = RB.probe.list; const n = L2.length;
    L2[0].obj.position.copy(RB.bats[0].o.position).add(new THREE.Vector3(0, 0, 2000)); const b0 = bolts.length; rDefend(1); const fired = bolts.length > b0;
    for (const e of L2) hurt(e, 1e6, 'ai', e.obj.position.clone()); rProbe(0.1);
    __tac.start('t1'); const x = EWT.ents[0]; x.obj.position.copy(RB.bats[0].o.position).add(new THREE.Vector3(0, 0, 2000)); const b1 = bolts.length; rDefend(1); const quiet = bolts.length === b1; ewtEnd('test');
    return [n, fired, RB.probe.list.length, quiet];`);
  ok(pr[0] === 2 && pr[1] && pr[2] === 0 && pr[3], 'probe of 2, batteries fire on intruders only: ' + pr);
  const pr2 = await R(`RB.probe.next = clockT - 1; __tac.start('t1'); rProbe(0.1); const n = RB.probe.list.length; ewtEnd('test'); return n;`); ok(pr2 === 0, 'no probe during an exercise: ' + pr2);
  console.log('errors:', errs.slice(0, 5)); console.log(!bad && !errs.length ? 'PASS' : 'FAIL'); await b.close(); })();
