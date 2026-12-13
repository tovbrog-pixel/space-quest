// Tactical range checks (13 Dec 2026): where it sits, nobody else near, live and practice damage, the launcher, waves, the wingman, AGAIN,
// the result line, and the TRAIN panel. node tools/tactest.js   (writes tac_panel.png and tac_brief_t3.png to /tmp)
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs');
(async () => { const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 640, height: 360 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.join(__dirname, '..', 'dist', 'index.html') + '?q=0&debug'); await p.waitForFunction(() => document.getElementById('menu').style.display === 'flex', null, { timeout: 200000 });
  await p.click('#fly'); await p.waitForTimeout(1500);
  const r = await p.evaluate(() => __yeh.run(`(() => { const out = {}, ok = {}; const step = (s, fn) => { for (let i = 0; i < s * 30; i++) { updateWar(1 / 30); clockT += 1 / 30; if (fn && fn()) return true; } return false; };
    const others = () => ENTS.filter(e => !e.dead && !e.gone && e.kind !== 'station' && e.obj.visible && !EWT.ents.includes(e) && !(typeof PW !== 'undefined' && e === PW.e) && e.obj.position.distanceTo(S.pos) < 30000).map(e => (e.contact && e.contact.name) || e.kind);
    TAC.wing = false; TAC.practice = false; TAC.pil = 'veteran';
    // T1, live
    ewtStart('t1'); out.t1 = __tac.state(); out.t1others = others(); ok.where = out.t1.shilo > 340000 && Math.abs(out.t1.d - 40000) < 3000 && out.t1others.length === 0 && out.t1.ents.length === 1 && out.t1.ents[0][4] === 0.9;
    const e1 = EWT.ents[0], seed1 = TAC.seed, p1 = e1.obj.position.clone();
    S.vel.set(0, 0, 0); step(90, () => TAC.run.dmg > 0); out.t1dmg = [Math.round(TAC.run.dmg), +S.armor.toFixed(3), +S.shield.toFixed(3), Math.round(e1.obj.position.distanceTo(S.pos))]; ok.live = TAC.run.dmg > 0 && (S.shield < 1 || S.armor < 1);
    hurt(e1, 1e5, 'player', e1.obj.position.clone()); step(1); out.t1done = LOG.filter(l => /TACTICAL RESULT/.test(l)).slice(-1)[0]; ok.result = /all targets down/.test(out.t1done || '') && /kills 1/.test(out.t1done);
    // AGAIN: same seed, same start
    trnAct('tagain'); out.again = [TAC.seed === seed1, Math.round(EWT.ents[0].obj.position.distanceTo(p1))]; ok.again = out.again[0] && out.again[1] < 1;
    // practice
    TAC.practice = true; S.shield = S.armor = 1; ewtStart('t1'); S.vel.set(0, 0, 0); step(90, () => TAC.run.inert > 2); out.prac = [TAC.run.inert, Math.round(TAC.run.dmg), S.shield, S.armor]; ok.practice = TAC.run.inert > 0 && S.shield === 1 && S.armor === 1; TAC.practice = false;
    // T2: unaware on patrol
    ewtStart('t2'); S.emcon = true; S.thr = 0.1; out.t2 = __tac.state().ents; ok.t2 = out.t2.length === 2 && out.t2.every(x => x[5] === '-' && x[3] > 12000);
    // T3: a site, a launcher and cover; fly in with radar on and get a missile
    ewtStart('t3'); out.t3 = __tac.state().ents; const L = TAC.sites.l; S.shield = S.armor = 1;
    S.pos.copy(L.obj.position).addScaledVector(EWT.f, -9000); S.vel.set(0, 0, 0); S.emcon = false;
    step(40, () => TAC.run.dmg > 0); out.t3run = { msl: TAC.run.msl, dmg: Math.round(TAC.run.dmg), seen: TAC.run.seenHow, armor: S.armor };
    ok.t3 = out.t3.length === 4 && TAC.run.msl > 0 && TAC.run.dmg > 0;
    for (const e of EWT.ents) hurt(e, 1e6, 'player', e.obj.position.clone()); step(1); out.t3done = LOG.filter(l => /TACTICAL RESULT/.test(l)).slice(-1)[0]; ok.t3done = /Site strike \\(all targets down\\).*kills 4/.test(out.t3done || '');
    // T4: waves grow
    S.shield = S.armor = 1; ewtStart('t4'); S.vel.set(0, 0, 0); step(4); const w1 = EWT.ents.length; for (const e of EWT.ents) hurt(e, 1e6, 'player', e.obj.position.clone()); step(8); const w2 = EWT.ents.filter(e => !e.dead).length;
    out.waves = [w1, w2, TAC.wave, EWT.ents.filter(e => e.tacDrone).length]; ok.waves = w1 === 1 && w2 === 2 && TAC.wave === 2;
    // the wingman comes along only when asked, and stays out of a range run otherwise
    TAC.wing = true; ewtStart('t1'); out.wing = [pwUp(), pwUp() && Math.round(PW.e.obj.position.distanceTo(S.pos))]; ok.wing = out.wing[0] && out.wing[1] < 1000;
    TAC.wing = false; ewtStart('t2'); ok.noWing = !pwUp();
    // END TRAINING: home to Shilo, result logged
    TAC.wing = true; ewtStart('t1'); trnAct('end'); out.end = [EWT.id, Math.round(S.pos.length()), pwUp(), LOG.filter(l => /TACTICAL RESULT/.test(l)).slice(-1)[0]]; ok.end = !EWT.id && out.end[1] < 50000 && !out.end[2] && /ended from the cockpit/.test(out.end[3]);
    // the batteries never engage a tactical craft
    ewtStart('t1'); EWT.ents[0].obj.position.copy(RNG.bats[0].o.position).add(new THREE.Vector3(0, 0, 1000)); const nb = bolts.length; rngDefend(1); ok.batteries = bolts.length === nb;
    ewtEnd('test'); TAC.pil = 'mixed';
    out.ok = ok; return out; })()`));
  const img = await p.evaluate(() => __yeh.run(`(() => { trnToggle(true); TRN.key = ''; trnDraw(); const a = trnC.toDataURL(); trnAct('t3'); TRN.key = ''; trnDraw(); const c = trnC.toDataURL(); trnToggle(false); return [a, c]; })()`));
  fs.writeFileSync('/tmp/tac_panel.png', Buffer.from(img[0].split(',')[1], 'base64')); fs.writeFileSync('/tmp/tac_brief_t3.png', Buffer.from(img[1].split(',')[1], 'base64'));
  console.log(JSON.stringify(r, null, 1)); console.log('errors:', errs.slice(0, 5)); console.log(r && Object.values(r.ok).every(x => x) && !errs.length ? 'PASS' : 'FAIL'); await b.close(); })();
