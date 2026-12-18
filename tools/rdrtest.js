// Build BW: your radar's PULSED / DOPPLER modes. Puts a raider in front of Yerushalayim, in plain space, beaming you and parked, and checks the share
// of your 40 km radar range each mode keeps, the tracks source on the plot, the raiders' reading of your mode (crank and dive), voice phrases,
// the RADAR tile's mode box, Shift+E, and a short live raid with no page errors. node tools/rdrtest.js
const { chromium } = require('playwright'); const path = require('path');
(async () => { const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
  const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.join(__dirname, '..', 'dist', 'index.html') + '?q=0&debug&shot=none'); await p.waitForFunction(() => window.__ready, null, { timeout: 300000 });
  const ev = src => p.evaluate(x => __yeh.run(x), src);
  const R = JSON.parse(await ev(`(() => { clockT = 0; updatePlanet(0); spawnRaid(); const e = raid.list[0], c = e.contact; e.dark = false; S.docked = false; S.dead = false; S.emcon = false; S.jam = false; S.q.identity(); S.vel.set(0, 0, 0);
    const out = {}, n = SUN.clone();
    const put = (name, me, them, vel, mode) => { S.pos.copy(me); world.position.copy(S.pos).negate(); world.updateMatrixWorld(true); ORB.prevMoon = null; updatePlanet(clockT); updateRings(0);
      e.obj.position.copy(them); e.obj.updateMatrixWorld(true); e.vel.copy(vel); RDR.mode = mode; RDR.c.clear(); RDR.h.clear(); clockT += 1; TRK.t = -99;
      const rel = them.clone().sub(me), d = rel.length(), F = rdrFactor(c, rel, d), row = tracks().find(r => r.c === c);
      out[name] = { key: F.key, f: +F.f.toFixed(2), notch: F.notch, vr: Math.round(F.vr), d: Math.round(d), src: row ? row.src : null }; };
    // over Yerushalayim's day side, looking down at a raider 25 km below you: Yerushalayim behind it
    const hi = PC.clone().addScaledVector(n, PR + 60000), low = hi.clone().addScaledVector(n, -25000), side = new THREE.Vector3().crossVectors(n, new THREE.Vector3(0, 1, 0)).normalize();
    put('giladPulseClosing', hi, low, n.clone().multiplyScalar(150), 'pulse');
    put('giladDopClosing', hi, low, n.clone().multiplyScalar(150), 'doppler');
    put('giladDopBeam', hi, low, side.clone().multiplyScalar(190), 'doppler');
    // far out in plain space, raider 25 km off to the side of the sun line
    const far = PC.clone().addScaledVector(n, 400000), fr = far.clone().addScaledVector(side, 25000);
    put('spacePulseParked', far, fr, new THREE.Vector3(), 'pulse');
    put('spaceDopParked', far, fr, new THREE.Vector3(), 'doppler');
    put('spaceDopClosing', far, fr, side.clone().multiplyScalar(-150), 'doppler');
    put('spaceDopBeam', far, fr, n.clone().multiplyScalar(190), 'doppler');
    // a big ship (Yehoshua's contact) parked: Doppler still holds it beyond the notch floor
    { const yc = CONTACTS.find(k => k.obj === yehoshua); S.pos.set(0, 0, 0); RDR.mode = 'doppler'; RDR.c.clear(); const rel = worldPos(yehoshua, new THREE.Vector3()).sub(craft.position); world.position.set(0, 0, 0); world.updateMatrixWorld(true);
      const r2 = yehoshua.position.clone().sub(S.pos); out.bigDop = yc ? +rdrFactor(yc, r2, r2.length()).f.toFixed(2) : null; }
    // raider tactics: a veteran attacking you from 15 km reads your mode
    { S.pos.copy(hi); const P = hi.clone().addScaledVector(side, 12000).addScaledVector(n, -9000); e.obj.position.copy(P); e.xp = 0.9; e.tgt = PLAYER; e.st = 'attack'; e._rdrDone = null; e._rdrT = null; RDR.mode = 'doppler';
      const want = S.pos.clone().sub(P).normalize(), w = rdrTac(e, want, 190), toYou = want.clone(); out.crank = w ? +w.dot(toYou).toFixed(3) : null;
      RDR.mode = 'pulse'; e._rdrT = null; const w2 = rdrTac(e, want, 190), g = PC.clone().sub(S.pos).normalize(); out.dive = w2 ? +w2.dot(g).toFixed(2) : null; out.diveBase = +want.dot(g).toFixed(2);
      e.xp = 0.2; e._rdrT = null; e._rdrDone = null; out.rookie = rdrTac(e, want, 190) === null;
      e.xp = 0.9; e._rdrDone = null; e._rdrT = { mode: 'doppler', t: clockT - 30, said: true }; RDR.mode = 'doppler'; out.pressIn = rdrTac(e, want, 190) === null && !!e._rdrDone.doppler; }
    return JSON.stringify(out); })()`));
  for (const [k, v] of Object.entries(R)) console.log('     ' + k.padEnd(18), JSON.stringify(v));
  ok(R.giladPulseClosing.key.startsWith('YERUSHALAYIM') && R.giladPulseClosing.f === 0.45 && R.giladPulseClosing.src !== 'RDR', 'pulsed, Yerushalayim behind the raider at 25 km: x0.45 (18 km), off your radar (' + R.giladPulseClosing.src + ')');
  ok(R.giladDopClosing.f === 0.9 && R.giladDopClosing.src === 'RDR', 'Doppler, same raider closing at 150 m/s: x0.9, on your radar');
  ok(R.giladDopBeam.notch && R.giladDopBeam.f < 0.3 && R.giladDopBeam.src !== 'RDR', 'Doppler, raider beaming you: in the notch, x' + R.giladDopBeam.f);
  ok(R.spacePulseParked.f === 1 && R.spacePulseParked.src === 'RDR', 'pulsed, parked raider in plain space: full range');
  ok(R.spaceDopParked.f === 0.25 && R.spaceDopParked.src !== 'RDR', 'Doppler, parked raider: x0.25, off your radar at 25 km');
  ok(R.spaceDopClosing.f === 1, 'Doppler, raider closing in plain space: full range');
  ok(R.spaceDopBeam.f === 0.25, 'Doppler, raider beaming in plain space: x0.25');
  ok(R.bigDop != null && R.bigDop >= 0.5, 'big ship parked, Doppler: x' + R.bigDop + ' (size lifts it)');
  ok(R.crank != null && R.crank > 0 && R.crank < 0.2, 'veteran against Doppler cranks: closing share ' + R.crank + ' of its speed');
  ok(R.dive != null && R.dive > R.diveBase, 'veteran against pulsed slides toward Yerushalayim: ' + R.dive + ' toward Yerushalayim against ' + R.diveBase + ' flying straight in');
  ok(R.rookie, 'a rookie does not read your mode');
  ok(R.pressIn, 'after its crank time the raider presses in');
  // voice phrases
  const V = JSON.parse(await ev(`(() => { const o = {}; for (const t of ['computer radar doppler', 'switch radar to pulsed', 'Doppler mode', 'go pulse', 'set the radar to dopler', 'radar mode', 'doppler radar on', 'radar pulsed please', 'what is the radar mode', 'radar on', 'radar off']) { const m = vcMatch([t]); o[t] = m ? m.label : null; } return JSON.stringify(o); })()`));
  for (const [k, v] of Object.entries(V)) console.log('     voice ' + JSON.stringify(k).padEnd(30), v);
  ok(['computer radar doppler', 'switch radar to pulsed', 'Doppler mode', 'go pulse', 'set the radar to dopler', 'doppler radar on', 'radar pulsed please'].every(t => V[t] === 'radar Doppler / pulsed'), 'mode phrases match');
  ok(V['radar mode'] === 'radar mode (switch)' && V['what is the radar mode'] === 'radar status', 'toggle and status phrases');
  ok(V['radar on'] === 'radar on' && V['radar off'] === 'radar off', 'radar on / off unchanged: ' + V['radar on'] + ', ' + V['radar off']);
  const A = JSON.parse(await ev(`(() => { S.emcon = true; RDR.mode = 'pulse'; vcRun(['doppler radar on']); const a = [RDR.mode, S.emcon]; vcRun(['radar pulsed']); a.push(RDR.mode); return JSON.stringify(a); })()`).catch(e => '["err"]'));
  ok(A[0] === 'doppler' && A[1] === false && A[2] === 'pulse', '"doppler radar on" sets Doppler and turns the radar on; "radar pulsed" switches back: ' + A.join(', '));
  await p.keyboard.down('Shift'); await p.keyboard.press('KeyE'); await p.keyboard.up('Shift');
  const K = JSON.parse(await ev(`JSON.stringify([RDR.mode, S.emcon])`)); ok(K[0] === 'doppler' && K[1] === false, 'Shift+E switches mode and leaves the radar on: ' + K.join(', '));
  // a live minute near a raid, radar on in Doppler: no errors, log lines present
  const L = JSON.parse(await ev(`(() => { paused = false; reset(); S.emcon = false; RDR.mode = 'doppler'; spawnRaid(); for (let i = 0; i < 1200; i++) { clockT += 0.05; updateWar(0.05); tracks(); } endFlight && 0; return JSON.stringify({ sum: rdrSummary(), secs: RDR.secs, log: LOG.filter(l => /RADAR|reads your|presses in/.test(l)).slice(-12) }); })()`));
  console.log('     live', JSON.stringify(L)); ok(L.secs.doppler > 50, 'live minute: ' + Math.round(L.secs.doppler) + ' s logged in Doppler');
  await p.screenshot({ path: '/tmp/rdr_screen.png' });
  ok(!errs.length, 'page errors: ' + errs.slice(0, 3).join(' | '));
  console.log(bad ? 'FAILED ' + bad : 'PASS'); await b.close(); process.exit(bad ? 1 : 0); })();
