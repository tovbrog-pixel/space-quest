// The guided tour (src/14_ztour.js): checks every stop's path and runs the whole tour headless. Run after any change to the route or to the places it visits.
// node tools/tourtest.js   (build first: node tools/build.js)
// 1 clearance: on Shilo's legs the path stays clear of every hull; on the moon's legs it stays above the ground; Yerushalayim's leg stays above the planet
// 2 a full run at 15 steps a second with drawing switched off: every stop starts and ends, the fight ends with both raiders down, nothing errors
const { chromium } = require('playwright'); const path = require('path');
(async () => { const b = await chromium.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 320, height: 180 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.join(__dirname, '..', 'dist', 'tour.html') + '?q=0&debug'); await p.waitForFunction(() => document.getElementById('menu').style.display === 'flex', null, { timeout: 300000 });
  let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
  const ev = src => p.evaluate(x => __yeh.run(x), src);
  const clr = JSON.parse(await ev(`(() => { const T = __tour, out = [];
    for (let i = 0; i < T.TOUR_STOPS.length; i++) { const L = T.TOUR_STOPS[i]; if (!L.pts) continue; T.go(i, 0); const tt = T.TOUR; let hull = 1e9, moonA = 1e9, gil = 1e9;
      for (let t = 0; t <= tt.T; t += 0.25) { if (t > 0) { clockT += 0.25; tt.t += 0.25; updatePlanet(clockT); tourPlace(0.25); } const q = S.pos;
        if (L.frame === 'fleet' && L.id !== 'hangar') for (const so of SOLIDS) if (so.o.visible) hull = Math.min(hull, hullSd(so, q));
        if (L.frame === 'moon') moonA = Math.min(moonA, moonAlt(q)); if (L.frame === 'gilad') gil = Math.min(gil, q.distanceTo(PC) - PR); }
      out.push({ id: L.id, T: Math.round(tt.T), frame: L.frame, hull: Math.round(hull), moon: Math.round(moonA), gil: Math.round(gil) }); } return JSON.stringify(out); })()`));
  let total = 0; for (const c of clr) { total += c.T;
    if (c.frame === 'fleet' && c.id !== 'hangar' && c.id !== 'home') ok(c.hull > 15, `${c.id}: ${c.T} s, nearest hull ${c.hull} m`);
    else if (c.frame === 'moon') ok(c.moon > 100, `${c.id}: ${c.T} s, lowest ${c.moon} m over the ground`);
    else if (c.frame === 'gilad') ok(c.gil > 3600, `${c.id}: ${c.T} s, lowest ${(c.gil / 1000).toFixed(1)} km over Yerushalayim`);
    else console.log(`     ${c.id}: ${c.T} s`); }
  await p.click('#fly'); await p.waitForTimeout(300);
  await ev(`renderer.setAnimationLoop(null); clock.getDelta = () => 1 / 15; drawScene = () => {}; renderPod = () => {}; drawScreens = () => {}; drawList = () => {}; LOG.length = 0; tourBegin(); 0`);
  let done = false, n = 0; while (!done && n++ < 200) done = await ev(`(() => { for (let k = 0; k < 150; k++) { frame(); if (__tour.TOUR.done) break; } return __tour.TOUR.done; })()`);
  const log = await ev(`LOG.filter(l => /TOUR|error|strike|kill|CREDITS|missile/i.test(l)).join('\\n')`);
  const svc = JSON.parse(await ev(`JSON.stringify({ msl: S.msl, rails: RAILS.length, armor: S.armor, bill: SVC.bill, cr: SALV.cr, key: SALV.key })`));
  ok(svc.msl === svc.rails && svc.armor > 0.999, 'pad service: ' + svc.msl + ' missiles on the rails, hull ' + Math.round(svc.armor * 100) + '%'); ok(/CREDITS: service bill/.test(log) && svc.key === 'shofarTourSalvage', 'service bill charged to the tour wallet: ' + (log.match(/CREDITS: service bill[^\n]*/) || [''])[0]);
  const stops = (log.match(/TOUR: stop \d+ of/g) || []).length, fight = await ev(`__tour.TOUR.foes.slice(0, 2).every(e => e && e.dead)`);
  ok(done, 'the tour finished'); ok(stops >= clr.length + 1, stops + ' stops started'); ok(fight, 'both raiders in the fight went down');
  if (process.env.V) console.log(log, errs);
  ok(/missile hit/.test(log) && !/missile missed/.test(log), 'the tour missile hits its raider'); ok(/ground crew out: missiles 3 of 4, hull 9\d%/.test(log) && (log.match(/ground crew out/g) || []).length === 1, 'one pad service, with a missile and a hull scratch to fix'); ok(/hull repair/.test(log), 'the bill has a hull repair line');
  ok(!/ring rock strike/.test(log), 'no ring rock touched the ship'); ok(!/\berror: /i.test(log) && !errs.length, 'no errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  console.log('     tour length about ' + (total / 60).toFixed(1) + ' min plus the fight');
  await b.close(); process.exit(bad ? 1 : 0); })();
