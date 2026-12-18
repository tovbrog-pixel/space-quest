// Build BE check: Shilo Control varies your pad. Five clearances in a row, each flown onto its pad; the pad must change each time,
// the lights, cue, pip and service must follow it, and the alert pair must still sit on pads 1 and 5. node tools/padtest.js
const { chromium } = require('playwright'); const path = require('path');
(async () => { const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 640, height: 360 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.join(__dirname, '..', 'dist', 'index.html') + '?q=0&debug'); await p.waitForFunction(() => document.getElementById('menu').style.display === 'flex', null, { timeout: 200000 });
  await p.click('#fly'); await p.waitForTimeout(1500);
  const r = await p.evaluate(() => __yeh.run(`(() => { const out = { runs: [] }, dt = 1 / 30, step = n => { for (let i = 0; i < n; i++) { clockT += dt; updateLife(dt); } };
    for (let k = 0; k < 6; k++) { const id = dockClear(), pad = BAY.pad(); step(2); const pip = __nav.PIPS().slice(0, 3).map(x => x[0]);
      const lamp = BAY.padLights[0].position.clone().sub(pad); S.pos.set(pad.x, BAY.floor + 12, pad.z); S.vel.set(0, 0, 0); S.spd = 0; step(5 * 30);
      const docked = S.docked, at = S.pos.clone().sub(pad); if (typeof SALV !== 'undefined') SALV.cr = 99999;   /* CC: missiles cost credits */ S.msl = 0; RAILS.forEach(m => m.visible = false); step(28 * 30); const carts = SITE_SHILO.crew.carts.map(c => Math.round(c.g.position.distanceTo(pad))); step(45 * 30); const crewOut = CREW.served;
      out.runs.push({ pad: BAY.my + 1, id, docked, crewOut, rest: [at.x, at.z].map(Math.round), lampR: Math.round(Math.hypot(lamp.x, lamp.z)), pip, msl: S.msl, carts, haul: SITE_SHILO.crew.hauler.pad + 1, say: LOG.filter(l => /docking clearance/.test(l)).slice(-1)[0] });
      dockDepart(); step(30); S.pos.set(BAY.c.x, BAY.c.y, BAY.mouth + 500); step(30); S.pos.set(BAY.c.x, BAY.c.y, BAY.mouth + 3000); step(30); }
    out.magen = WING.alert.members.map(e => e.obj.position.clone().sub(BAY.c)).map(v => [v.x, v.z].map(Math.round));
    return out; })()`));
  console.log(r.runs.map(x => JSON.stringify(x)).join('\n'), JSON.stringify(r.magen));
  const pads = r.runs.map(x => x.pad), ok = r.runs.every(x => x.docked && x.msl === 4 && Math.max(...x.carts) < 30 && x.lampR === 16 && x.pip.filter(Boolean).length === 1 && Math.abs(x.rest[0]) < 1 && [2, 3, 4].includes(x.pad)) && pads.every((x, i) => !i || x !== pads[i - 1]) && new Set(pads).size >= 2
    && JSON.stringify(r.magen) === JSON.stringify([[-96, -22], [96, -22]]);
  console.log('pads', pads.join(' '), 'errors:', errs); console.log(ok && !errs.length ? 'PASS' : 'FAIL'); await b.close(); })();
