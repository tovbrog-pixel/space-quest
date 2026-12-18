// Build BT: backdrop clutter. A raider looks at you against space, Yerushalayim's day and night sides, the sun, the rings and home; checks the
// share of each sensor's range, which sensor finds you, shadow cooling, sun glare on your own EO/IR head, and ?nobg. node tools/bgtest.js
const { chromium } = require('playwright'); const path = require('path');
(async () => { const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
  for (const q of ['', '&nobg']) { const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('file://' + path.join(__dirname, '..', 'dist', 'index.html') + '?q=0&debug&shot=none' + q); await p.waitForFunction(() => window.__ready, null, { timeout: 300000 });
    const ev = src => p.evaluate(x => __yeh.run(x), src);
    const R = JSON.parse(await ev(`(() => { clockT = 0; updatePlanet(0); spawnRaid(); const e = raid.list[0]; e.dark = false; S.docked = false; S.dead = false; S.emcon = true; S.jam = false; S.thr = 0.35; S.boosting = false; S.coast = false; S.q.identity();
      const out = {}, put = (name, pos, from, type) => { S.pos.copy(pos); ORB.prevMoon = null; updatePlanet(clockT); updateRings(0); e.contact.ewType = type; e.aggro = -99; e.obj.position.copy(from); e._bg = null; ewSignature(1);
        const B = ewBg(e), Rg = ewRangesBg(B), d = e.obj.position.distanceTo(S.pos); out[name] = { key: B.key, r: +B.r.toFixed(2), i: +B.i.toFixed(2), o: +B.o.toFixed(2), f: +B.f.toFixed(2), h: +B.h.toFixed(2), lit: +ORB.lit.toFixed(2), rdr: Math.round(EW_RADAR * ewAspect(e) * B.r), ir: Math.round(Rg.ir), eo: Math.round(Rg.eo), own: ewOwn(e) }; };
      const n = SUN.clone(), up = n.clone().multiplyScalar(6000);
      // space with the raider off to one side of the sun line
      { const side = new THREE.Vector3().crossVectors(n, new THREE.Vector3(0, 1, 0)).normalize(); const P = PC.clone().addScaledVector(n, 400000); put('space', P, P.clone().addScaledVector(side, 6000), 'orevp'); }
      { const P = PC.clone().addScaledVector(n, PR + 30000); put('giladDayPulse', P, P.clone().add(up), 'orevp'); put('giladDayDoppler', P, P.clone().add(up), 'orev'); }
      { const P = PC.clone().addScaledVector(n, -(PR + 30000)); put('giladNight', P, P.clone().addScaledVector(n, -6000), 'orevp'); }
      { const P = PC.clone().addScaledVector(n, 400000); put('sun', P, P.clone().addScaledVector(n, -6000), 'orevp'); }
      { const q = ring.quaternion.clone(), ax = ORB.axis.clone(), P = PC.clone().add(new THREE.Vector3(270000, 0, 0).applyQuaternion(q)).addScaledVector(ax, 20000); put('rings', P, P.clone().addScaledVector(ax, 6000), 'orevp'); }
      { const q = ring.quaternion.clone(), P = PC.clone().add(new THREE.Vector3(250000, 0, 50).applyQuaternion(q)); RING.cell = ''; put('inRocks', P, P.clone().add(new THREE.Vector3(6000, 0, 0).applyQuaternion(q)), 'orevp'); }
      { const P = new THREE.Vector3(3000, 2000, 3000); put('home', P, P.clone().add(new THREE.Vector3(-6000, 0, 0)), 'orevp'); }
      // shadow cooling: hull heat from 60 % for 60 s, sunlit and in shadow, radiators in
      const cool = P => { S.pos.copy(P); updatePlanet(clockT); EW.heat = 0.6; EW.rad = false; EW.radT = 0; S.thr = 0; for (let i = 0; i < 60; i++) heatStep(1); return +EW.heat.toFixed(3); };
      out.coolSun = cool(PC.clone().addScaledVector(n, PR + 30000)); out.coolShade = cool(PC.clone().addScaledVector(n, -(PR + 30000)));
      // your own head: a raider 1.5 km ahead, then 1.5 km ahead along the sun line
      { const P = PC.clone().addScaledVector(n, 400000); S.pos.copy(P); updatePlanet(clockT); const side = new THREE.Vector3().crossVectors(n, new THREE.Vector3(0, 1, 0)).normalize();
        const look = dir => { S.q.setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), dir, new THREE.Vector3(0, 1, 0))); e.obj.position.copy(P).addScaledVector(dir, 1500); placeWorld(); scene.updateMatrixWorld(true); return gunSees(e.contact, 0.3); };
        out.headSide = look(side.clone().multiplyScalar(0.8).addScaledVector(n, 0.6).normalize()); out.headSun = look(n.clone()); }
      S.pos.set(0, 0, 0); return JSON.stringify(out); })()`));
    const tag = q ? '[nobg] ' : ''; for (const [k, v] of Object.entries(R)) console.log('     ' + tag + k.padEnd(16), JSON.stringify(v));
    if (!q) {
      ok(R.space.key === 'SPACE' && R.space.r === 1 && R.space.i === 1, 'space behind you: full ranges');
      ok(R.giladDayPulse.key === 'YERUSHALAYIM DAY' && R.giladDayPulse.r === 0.45 && R.giladDayPulse.i < 1, 'Yerushalayim day side behind you: pulsed radar x0.45, heat x' + R.giladDayPulse.i);
      ok(R.giladDayDoppler.r === 0.9, 'Yerushalayim day side, Doppler radar x0.9');
      ok(R.giladNight.key === 'YERUSHALAYIM NIGHT' && R.giladNight.i > 1 && R.giladNight.lit < 0.5 && R.giladNight.o < 0.5, 'Yerushalayim night side, you in shadow: heat x' + R.giladNight.i + ', sight x' + R.giladNight.o);
      ok(R.sun.key === 'SUN' && R.sun.i === 0 && R.sun.eo === 0, 'sun behind you: heat and sight blind, radar x' + R.sun.r);
      ok(R.rings.key === 'RINGS' && R.rings.r < 1, 'rings behind you: radar x' + R.rings.r);
      ok(R.inRocks.r < R.space.r, 'among the ring rocks: radar x' + R.inRocks.r);
      ok(R.home.h === 0.7 && R.home.r < 1, 'near Shilo: hearing x0.7, radar x' + R.home.r);
      ok(R.coolShade < R.coolSun, 'hull cools faster in shadow: ' + R.coolShade + ' against ' + R.coolSun + ' after 60 s');
      ok(R.headSide && !R.headSun, 'your EO/IR head: sees a raider off the sun (' + R.headSide + '), blind with it in front of the sun');
    } else ok(Object.keys(R).filter(k => typeof R[k] === 'object').every(k => R[k].r === 1 && R[k].i === 1 && R[k].f === 1) && R.coolShade === R.coolSun && R.headSun, '?nobg: every factor 1, no shadow cooling, no glare');
    ok(!errs.length, tag + 'page errors: ' + errs.slice(0, 2).join(' | ')); await p.close(); }
  console.log(bad ? 'FAILED ' + bad : 'PASS'); await b.close(); process.exit(bad ? 1 : 0); })();
