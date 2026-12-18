// Build BS: Shilo's orbit round Yerushalayim. Checks the sun's sweep, Shilo's time in Yerushalayim's shadow, the moon's path, riding along near the moon,
// its surface, and renders stills. node tools/orbittest.js [nostills]
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs');
const OUT = path.join(__dirname, '..', 'renders', 'orbit'); fs.mkdirSync(OUT, { recursive: true });
(async () => { const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.join(__dirname, '..', 'dist', 'index.html') + '?q=1&debug&shot=none'); await p.waitForFunction(() => window.__ready, null, { timeout: 300000 });
  const ev = src => p.evaluate(x => __yeh.run(x), src); let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
  console.log(await ev(`LOG.filter(l => /orbit:/.test(l)).join('\\n')`));
  // 1. the sun at Shilo across one orbit
  const sun = JSON.parse(await ev(`(() => { S.pos.set(0,0,0); const out = []; let inT = null, outT = null, prev = 1; for (let m = 0; m <= 90; m += 0.1) { updatePlanet(m * 60); const l = ORB.lit; if (prev > 0.5 && l <= 0.5) inT = m; if (prev <= 0.5 && l > 0.5) outT = m; prev = l; }
    updatePlanet(0); const a0 = SUN.angleTo(ORB.SUN0); updatePlanet(45 * 60); const a45 = SUN.angleTo(ORB.SUN0) / D2R; updatePlanet(90 * 60); const a90 = SUN.angleTo(ORB.SUN0) / D2R;
    return JSON.stringify({ inT, outT, a0, a45, a90 }); })()`));
  ok(sun.a0 < 1e-9, 'sun at orbit time 0 is the old fixed sun'); ok(Math.abs(sun.a45 - 180) < 0.5, 'sun turned ' + sun.a45.toFixed(1) + ' deg at 45 min'); ok(sun.a90 < 0.5, 'sun back home at 90 min');
  ok(sun.inT > 20 && sun.inT < 30 && sun.outT - sun.inT > 14 && sun.outT - sun.inT < 22, 'Shilo enters shadow at ' + sun.inT.toFixed(1) + ' min, leaves at ' + sun.outT.toFixed(1) + ' min');
  // 2. the moon: distance from Yerushalayim's centre stays fixed; speed across Shilo's frame
  const mo = JSON.parse(await ev(`(() => { const a = moonAt(0, new THREE.Vector3()), b = moonAt(1, new THREE.Vector3()); let mn = 1e9, mx = 0, cl = 1e9; for (let m = 0; m < 480; m += 1) { const v = moonAt(m * 60, new THREE.Vector3()); const r = v.distanceTo(PC); mn = Math.min(mn, r); mx = Math.max(mx, r); cl = Math.min(cl, v.length()); }
    return JSON.stringify({ spd: a.distanceTo(b), mn, mx, cl, a0: a.distanceTo(PC.clone().add(MOON0)) }); })()`));
  ok(mo.a0 < 1, 'moon at orbit time 0 is where it used to be'); ok(mx(mo), 'moon stays ' + (mo.mn / 1000).toFixed(0) + ' km from Yerushalayim'); ok(mo.cl > 250000, 'moon never closer than ' + (mo.cl / 1000).toFixed(0) + ' km to Shilo');
  console.log('     moon crosses Shilo\'s frame at ' + mo.spd.toFixed(0) + ' m/s');
  function mx(m) { return Math.abs(m.mx - m.mn) < 5; }
  const rz = JSON.parse(await ev(`(() => { let mx = 0; for (const p of [RNG.C, typeof TAC !== 'undefined' ? TAC.C : RNG.C]) for (let m = 0; m < 480 * 60; m += 30) { moonAt(m, ORB.moon); mx = Math.max(mx, 1 - THREE.MathUtils.smoothstep(p.distanceTo(ORB.moon) - MOON_R, 35000, 55000)); } return JSON.stringify(mx); })()`));
  ok(rz < 0.05, 'the EW and tactical ranges never ride with the moon (largest pull ' + rz + ')');
  // 3. riding with the moon: parked 40 km off its surface for 60 s, the gap holds; 110 km off, the moon moves away
  const ride = JSON.parse(await ev(`(() => { const res = {}; for (const off of [30000, 50000, 200000]) { clockT = 600; updatePlanet(clockT); const dir = new THREE.Vector3(0.3, 0.8, -0.5).normalize(); S.docked = false; S.pos.copy(ORB.moon).addScaledVector(dir, MOON_R + off); S.vel.set(0,0,0); ORB.prevMoon.copy(ORB.moon);
    /* CB: the ship rides with the moon's turning as well as its travel, so the gap is measured in the moon's own frame */ const loc = () => S.pos.clone().sub(ORB.moon).applyQuaternion(moon.quaternion.clone().invert()); updatePlanet(clockT); const rel0 = loc(); for (let i = 0; i < 1800; i++) { clockT += 1/30; updatePlanet(clockT); } res[off] = Math.round(loc().distanceTo(rel0)); }
    // surface: put the ship inside, it ends 35 m over the ground (CB: real terrain; was a flat 3 km floor)
    S.pos.copy(ORB.moon).add(new THREE.Vector3(0, MOON_R - 500, 0)); S.vel.set(0, -100, 0); updatePlanet(clockT); res.alt = Math.round(moonAlt(S.pos)); res.vy = Math.round(S.vel.y);
    clockT = 0; S.pos.set(0,0,0); S.vel.set(0,0,0); updatePlanet(0); return JSON.stringify(res); })()`));
  ok(ride[30000] < 50, 'parked 30 km off the moon for 60 s, drift ' + ride[30000] + ' m'); ok(ride[50000] > 3000, 'parked 50 km off, the moon moved ' + ride[50000] + ' m (partial ride)'); ok(ride[200000] > 30000, 'parked 200 km off, the moon moved ' + ride[200000] + ' m (no ride)');
  ok(ride.alt >= 34 && ride.alt < 60 && ride.vy >= 0, 'inside the moon, pushed out to ' + ride.alt + ' m over the ground with no inward speed');
  // 4. the baked sun glare in the stars turns with the sun sprite: hide the sprite and the light, look at SUN, the brightest pixel sits mid-frame
  const al = JSON.parse(await ev(`(() => { const out = []; for (const m of [0, 20, 50]) { clockT = m * 60; S.pos.set(0, 0, 0); updatePlanet(clockT); sunSprite.visible = false; for (const c of scene.children) if (c !== camera && c.isObject3D && c !== world && !c.isLight) c.userData._v = c.visible; world.visible = false; craft.visible = false;
    S.q.setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), SUN, new THREE.Vector3(0, 1, 0))); placeWorld(); camera.position.set(0,0,0); camera.quaternion.copy(S.q); camera.updateMatrixWorld(true);
    const rt = new THREE.WebGLRenderTarget(64, 64); const c0 = camera.clone(); c0.aspect = 1; c0.fov = 20; c0.updateProjectionMatrix(); c0.position.set(0,0,0); c0.quaternion.copy(S.q); c0.updateMatrixWorld(true); const bg = scene.background; renderer.setRenderTarget(rt); renderer.render(scene, c0); const px = new Uint8Array(64*64*4); renderer.readRenderTargetPixels(rt, 0, 0, 64, 64, px); renderer.setRenderTarget(null);
    let bi = 0, bv = -1; for (let i = 0; i < 64*64; i++) { const v = px[i*4] + px[i*4+1] + px[i*4+2]; if (v > bv) { bv = v; bi = i; } } out.push([m, bi % 64, Math.floor(bi / 64), bv]); world.visible = true; craft.visible = true; sunSprite.visible = true; }
    return JSON.stringify(out); })()`));
  for (const [m, x, y, v] of al) ok(Math.abs(x - 32) <= 3 && Math.abs(y - 32) <= 3, 'at ' + m + ' min the stars\' sun glare sits at pixel ' + x + ',' + y + ' of 64 (brightness ' + v + ')');
  // 5. the rings: a rock field builds round you in the ring layer, you ride with the ring, rocks are solid
  const rg = JSON.parse(await ev(`(() => { clockT = 300; ORB.prevMoon = null; updatePlanet(clockT); const q = ring.quaternion.clone(), r = 250000; S.docked = false; S.dead = false;
    S.pos.copy(PC).add(new THREE.Vector3(r, 0, 0).applyQuaternion(q)); S.vel.set(0,0,0); RING.prevAng = null; RING.cell = ''; updateRings(1/30);
    const n = RING.n, l0 = S.pos.clone().sub(PC).applyQuaternion(q.clone().invert());
    for (let i = 0; i < 900; i++) { clockT += 1/30; updatePlanet(clockT); updateRings(1/30); }
    const l1 = S.pos.clone().sub(PC).applyQuaternion(ring.quaternion.clone().invert()); const drift = l1.distanceTo(l0);
    // fly into the nearest rock at 120 m/s
    const rk = RING.rocks.reduce((a, b) => b.p.distanceTo(l1) < a.p.distanceTo(l1) ? b : a); const rq = ring.quaternion.clone(), wp = rk.p.clone().applyQuaternion(rq).add(PC);
    const dir = wp.clone().sub(S.pos).normalize(); S.pos.copy(wp).addScaledVector(dir, -(rk.r + 40)); S.vel.copy(dir).multiplyScalar(120); const a0 = S.armor, s0 = S.shield; let minD = 1e9;
    for (let i = 0; i < 60; i++) { S.pos.addScaledVector(S.vel, 1/30); clockT += 1/30; updatePlanet(clockT); updateRings(1/30); const lw = rk.p.clone().applyQuaternion(ring.quaternion).add(PC); minD = Math.min(minD, S.pos.distanceTo(lw) - rk.r); }
    const res = { n, drift: Math.round(drift), minD: Math.round(minD), hurt: +((a0 - S.armor) + (s0 - S.shield)).toFixed(3), rock: Math.round(rk.r) };
    // far above the ring, no rocks
    S.pos.copy(PC).add(new THREE.Vector3(r, 0, 20000).applyQuaternion(ring.quaternion)); updateRings(1/30); res.farN = RING.mesh.count;
    S.armor = 1; S.shield = 1; clockT = 0; S.pos.set(0,0,0); S.vel.set(0,0,0); updatePlanet(0); updateRings(0); return JSON.stringify(res); })()`));
  ok(rg.n > 300 && rg.n <= 2400, 'in the ring at 250 km: ' + rg.n + ' rocks round you'); ok(rg.drift < 20, 'parked in the ring for 30 s, drift against the rocks ' + rg.drift + ' m');
  ok(rg.minD > -3 && rg.hurt > 0, 'flew into a ' + rg.rock + ' m rock at 120 m/s: stopped ' + rg.minD + ' m from its surface, damage ' + rg.hurt); ok(rg.farN === 0, '20 km above the ring, no rocks drawn');
  console.log(errs.length ? 'page errors: ' + errs.slice(0, 3).join(' | ') : 'no page errors');
  if (process.argv[2] !== 'nostills') {
    const still = async (name, src) => { const d = await ev(`(() => { ORB.prevMoon = null; ${src}; ORB.prevMoon = null; updatePlanet(clockT); placeWorld(); camera.position.set(0,0,0); camera.quaternion.identity(); scene.updateMatrixWorld(true); renderer.render(scene, camera); return renderer.domElement.toDataURL('image/png'); })()`);
      fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(d.split(',')[1], 'base64')); console.log('still', name); };
    const look = (pos, at) => `S.pos.copy(${pos}); S.q.setFromRotationMatrix(new THREE.Matrix4().lookAt(S.pos, ${at}, new THREE.Vector3(0, 1, 0))); camera.fov = 70; camera.updateProjectionMatrix(); shadowCenter.set(0,0,0); cockpit.visible = false; gidon.visible = false; hud.visible = false;`;
    const station = 'new THREE.Vector3(600, 250, 900)', stn = 'new THREE.Vector3(0, 0, 0)';
    for (const m of [0, 15, 24, 27, 35, 44]) await still('shilo_' + m + 'min', `clockT = ${m} * 60; ${look(station, stn)}`);
    for (const m of [0, 24, 35]) await still('gilad_' + m + 'min', `clockT = ${m} * 60; ${look('new THREE.Vector3(-3000, 2500, 4000)', 'PC')}`);
    await still('moon_approach', `clockT = 600; updatePlanet(clockT); ${look('ORB.moon.clone().add(new THREE.Vector3(60000, 30000, 70000))', 'ORB.moon')}`);
    await still('moon_close', `clockT = 600; updatePlanet(clockT); ${look('ORB.moon.clone().add(new THREE.Vector3(0, 9000, 26000))', 'ORB.moon.clone().add(new THREE.Vector3(0,-6000,0))')}`);
    await still('ring_inside', `clockT = 300; updatePlanet(clockT); const q = ring.quaternion.clone(); S.pos.copy(PC).add(new THREE.Vector3(250000, 0, 40).applyQuaternion(q)); RING.cell = ''; RING.prevAng = null; updateRings(0); ${look('S.pos.clone()', 'S.pos.clone().add(new THREE.Vector3(0, 1, 0).applyQuaternion(q).multiplyScalar(1000)).add(new THREE.Vector3(0,0,-80).applyQuaternion(q))')}`);
    await still('ring_above', `clockT = 300; updatePlanet(clockT); const q = ring.quaternion.clone(); S.pos.copy(PC).add(new THREE.Vector3(250000, 0, 900).applyQuaternion(q)); RING.cell = ''; RING.prevAng = null; updateRings(0); ${look('S.pos.clone()', 'S.pos.clone().add(new THREE.Vector3(0, 1, 0).applyQuaternion(q).multiplyScalar(1500)).add(new THREE.Vector3(0,0,-900).applyQuaternion(q))')}`);
    await still('gilad_farside', `clockT = 600; ${look('PC.clone().addScaledVector(toPlanet, 220000).add(new THREE.Vector3(0, 30000, 0))', 'PC')}`);
  }
  console.log(bad ? 'FAILED ' + bad : 'PASS'); await b.close(); process.exit(bad ? 1 : 0); })();
