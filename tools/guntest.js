// Gimballed guns check (build BA): spawns a raider 1.5 km ahead and 5 deg off the nose, then checks the EO/IR lock, the gimbal swing, hits in GIMBAL,
// that FIXED holds boresight, that jamming leaves the lock alone, and that the mode never changes by itself. node tools/guntest.js
const { chromium } = require('playwright'); const path = require('path');
(async () => { const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 640, height: 360 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.join(__dirname, '..', 'dist', 'index.html') + '?q=0&debug'); await p.waitForFunction(() => document.getElementById('menu').style.display === 'flex', null, { timeout: 200000 });
  await p.click('#fly'); await p.waitForTimeout(1500);
  const r = await p.evaluate(() => { const ptWhatHook = () => { const before = __gun.GUN.mode; const w = __yeh.run('ptWhat({ object: gunPanel, uv: { x: 0.5, y: 0.5 } })'); w.act(); const after = __gun.GUN.mode; w.act(); return [w.key, before, after, __gun.GUN.mode]; }; const D = __dbg, G = __gun.GUN, out = {}, V = D.S.pos.constructor; D.noRaid(); D.S.thr = 0; D.S.vel.set(0, 0, 0); D.S.spd = 0; out.spawnMode = G.mode;
    D.spawnRaid(); const e = D.ENTS.find(x => x.fac === 'mid' && x.kind === 'fighter' && !x.dead && !x.drone); if (!e) return 'no raider';
    for (const x of D.ENTS) if (x !== e && x.fac === 'mid') { x.obj.position.set(9e5, 9e5, 9e5); x.obj.visible = false; }
    const place = (deg, dist) => { const off = new V(Math.sin(deg * Math.PI / 180), 0, -Math.cos(deg * Math.PI / 180)).multiplyScalar(dist).applyQuaternion(D.S.q); e.obj.position.copy(D.S.pos).add(off); e.vel.set(0, 0, 0); e.spd = 0; e.tgt = null; e.st = 'patrol'; };
    const step = (n, trig) => { for (let i = 0; i < n; i++) { D.updateWar && 0; D.playerFire(1 / 30, trig); __dbg.gun.tick(1 / 30); } };
    D.setTarget(null); place(5, 1500); step(30, false); out.lock5 = [G.st, G.how, G.c && G.c.name, Math.round(G.d)];
    out.aimDeg = +(G.aim.angleTo(new V(0, 0, -1)) * 180 / Math.PI).toFixed(2); out.on = G.on; out.turYaw = +(__gun.GUN_TUR.yawG.rotation.y * 180 / Math.PI).toFixed(2);
    place(12, 1500); step(40, false); out.lock12 = [G.st, +(G.aim.angleTo(new V(0, 0, -1)) * 180 / Math.PI).toFixed(2), G.on];
    place(25, 1500); step(30, false); out.lost25 = [G.st, +(G.aim.angleTo(new V(0, 0, -1)) * 180 / Math.PI).toFixed(2), G.mode];
    place(5, 6000); step(30, false); out.far6km = [G.st, G.how];
    // hits in GIMBAL on a target 5 deg off: compare with FIXED
    const hits = mode => { __gun.GUN.mode = mode; place(5, 800); e.sh = e.shMax; e.hl = 1e6; e.dead = false; const h0 = e.gHits || 0; step(30, false); for (let i = 0; i < 150; i++) { D.playerFire(1 / 30, true); D.updateWar(1 / 30); place(5, 800); } return (e.gHits || 0) - h0; };
    out.hitsGimbal = hits('gimbal'); out.hitsFixed = hits('fixed'); out.fixedAim = +(G.aim.angleTo(new V(0, 0, -1)) * 180 / Math.PI).toFixed(2);
    __gun.GUN.mode = 'gimbal'; D.S.gunE = 1;
    D.toggleJam(); place(5, 1500); step(30, false); out.jammed = [D.S.jam, G.st, G.how]; D.toggleJam();
    __gun.gunToggle('test'); out.toggled = G.mode; __gun.gunToggle('test'); out.back = G.mode;
    // the switch plate: a press through the pointer code toggles it; voice phrases
    const w = ptWhatHook(); out.switchPress = w; out.voice = ['guns fixed', 'fixed guns', 'set guns to gimbal'].map(t => { const m = __vc.finish([t], 90 + t.length); return [t, G.mode]; });
    out.resetMode = __yeh.run('GUN.mode = "fixed"; reset(); GUN.mode'); out.log = D.gun.log().filter(l => /EO\/IR|guns:/.test(l)).slice(-6); return out; });
  console.log(JSON.stringify(r, null, 1)); console.log('errors:', errs.slice(0, 5)); await b.close(); })();
