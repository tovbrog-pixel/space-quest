// Fighter bay check: steps the sim with a raid (the alert pair scrambles from the bay and recovers) and without one (patrols and single ships
// come and go), and counts fighter frames inside the bay's walls, fighters popping into view inside the bay, and position jumps.
const { chromium } = require('playwright'); const path = require('path');
(async () => { const b = await chromium.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 480, height: 270 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.join(__dirname, '..', 'dist', 'index.html') + '?q=0&debug'); await p.waitForFunction(() => document.getElementById('menu').style.display === 'flex', null, { timeout: 180000 });
  await p.click('#fly'); await p.waitForTimeout(1500);
  const runs = [['raid: scramble and recover', { raidAt: 2, endRaidAt: +(process.env.END || 150) }, +(process.env.SECS || 420)], ['quiet: patrols and singles', {}, +(process.env.QUIET || 1500)]];
  let bad = 0;
  for (const [label, opt, sec] of runs) { const r = await p.evaluate(([s, o]) => { if (o.raidAt == null) __dbg.noRaid(); const t = __bayTrace(s, o); t.wingNow = __dbg.wing(); return t; }, [sec, opt]);
    console.log('== ' + label + ' (' + sec + ' s)'); console.log('  in the steel:', JSON.stringify(r.wall)); console.log('  popped in inside the bay:', JSON.stringify(r.pop)); console.log('  jumps:', JSON.stringify(r.jump)); console.log('  frames inside the bay:', JSON.stringify(r.inBay));
    for (const e of r.ev.slice(0, 25)) console.log('   ', e); for (const w of r.wingNow) console.log('  ', w.join(' '));
    bad += Object.values(r.wall).reduce((a, x) => a + x, 0) + Object.values(r.pop).reduce((a, x) => a + x, 0); }
  console.log(bad ? 'FAIL ' + bad : 'PASS'); console.log('errors:', errs.slice(0, 5)); await b.close(); process.exit(bad ? 1 : 0); })();
