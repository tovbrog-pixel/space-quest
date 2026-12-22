// Build BC checks (11 Dec 2026, after the BA flight): ship names by voice, no EO/IR lock on friendlies, head off while docking,
// chase drone manoeuvres, the gun shot and hit tally. node tools/bctest.js
const { chromium } = require('playwright'); const path = require('path');
(async () => { const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 640, height: 360 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.join(__dirname, '..', 'dist', 'index.html') + '?q=0&debug'); await p.waitForFunction(() => document.getElementById('menu').style.display === 'flex', null, { timeout: 200000 });
  await p.click('#fly'); await p.waitForTimeout(1500);
  const r = await p.evaluate(() => __yeh.run(`(() => { const out = {}, ok = {};
    // voice: what each phrase parses to (BA flight misses first)
    const ph = ['Find sealove.', 'Find silo.', 'Find Sheila.', 'Find Shiloh.', 'Select Shilo', 'Select Yehoshua', 'Select Yehoshuah', 'find Joshua', 'target Yehoshua', 'Request knocking Sheila.', 'request docking Yehoshua', 'request docking at Shilo', 'request docking', 'return to Shilo', 'Open con'];
    out.voice = ph.map(t => [t, __vc.match([t])]);
    target = null; __vc.run(['Find sealove.']); out.findShilo = target && target.name; __vc.run(['select yehoshua']); out.selYeh = target && target.name;
    ok.voice = out.voice.every(([t, m]) => m && !/^Can't/.test(m)) && /^Shilo/.test(out.findShilo) && out.selYeh === 'Yehoshua';
    // friendly: point the nose at Yehoshua from 3 km with her selected; the head must not lock
    const yc = CONTACTS.find(c => c.obj === yehoshua); target = yc; const yp = yehoshua.getWorldPosition(new THREE.Vector3()).sub(world.position);
    const dir = new THREE.Vector3(0, 0, 1); S.pos.copy(world.worldToLocal(yehoshua.getWorldPosition(new THREE.Vector3())).add(dir.clone().multiplyScalar(3000)));
    S.q.setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir.clone().negate()); for (let i = 0; i < 60; i++) { gunTrack(1 / 30); clockT += 1 / 30; }
    out.friendly = [GUN.st, GUN.c && GUN.c.name]; ok.friendly = GUN.st === 'search';
    // docking: a drone ahead locks, then clearance turns the head off
    tcChase(); TCD.d.o.position.copy(S.pos).add(new THREE.Vector3(0, 0, -800).applyQuaternion(S.q)); TCD.d.o.updateMatrixWorld(true); for (let i = 0; i < 40; i++) { gunTrack(1 / 30); clockT += 1 / 30; } out.chaseLock = [GUN.st, GUN.c && GUN.c.name];
    yClear(); for (let i = 0; i < 5; i++) { gunTrack(1 / 30); clockT += 1 / 30; } out.docking = [GUN.st, gunDocking()]; ok.docking = out.chaseLock[0] === 'lock' && GUN.st === 'search';
    YB.cleared = false; for (let i = 0; i < 40; i++) { gunTrack(1 / 30); clockT += 1 / 30; } out.after = GUN.st;
    // build BF: 40 fresh drones start 1.2-2.5 km out, never inside 45 deg of the nose, spread all round
    { const fw = new THREE.Vector3(0, 0, -1).applyQuaternion(S.q), sp = []; for (let i = 0; i < 40; i++) { tcChase(); const v = TCD.d.o.position.clone().sub(S.pos); sp.push([Math.round(v.length()), Math.round(Math.acos(v.normalize().dot(fw)) * 180 / Math.PI)]); }
      out.bfSpawn = { rng: [Math.min(...sp.map(x => x[0])), Math.max(...sp.map(x => x[0]))], offNose: [Math.min(...sp.map(x => x[1])), Math.max(...sp.map(x => x[1]))], behind: sp.filter(x => x[1] > 90).length, caption: msg };
      ok.bfSpawn = out.bfSpawn.rng[0] >= 1200 && out.bfSpawn.rng[1] <= 2500 && out.bfSpawn.offNose[0] >= 45 && out.bfSpawn.behind >= 5; }
    // the drone's manoeuvres over 40 s
    const d = TCD.d, seen = new Set(); let turn = 0; const q0 = d.o.quaternion.clone(); for (let i = 0; i < 1200; i++) { tcDroneStep(1 / 30); if (d.m) seen.add(d.m.k); }
    out.moves = [d.n, [...seen]]; ok.moves = d.n >= 6 && seen.size >= 3;
    // tally: fire a burst at the drone and close the flight
    GUN.c = null; GUN.st = 'search'; d.o.position.copy(S.pos).add(new THREE.Vector3(0, 0, -600).applyQuaternion(S.q)); d.e.vel.copy(S.vel); d.sp = S.vel.length();
    for (let i = 0; i < 150; i++) { playerFire(1 / 30, i > 30 && i < 120); updateWar(1 / 30); clockT += 1 / 30; }
    clockT += 3; gunBurstLog(); log('session ended'); out.tally = LOG.filter(l => /guns: burst|guns total/.test(l)).slice(-3); ok.tally = out.tally.some(l => /guns total/.test(l));
    // raiders: turn limit by speed, jinks by experience with you sat behind them
    spawnRaid(); const rs = raid.list.slice(); out.pilots = LOG.filter(l => /raid pilots/.test(l)).slice(-1); let wMax = 0;
    for (let i = 0; i < 900; i++) { const e0 = rs[0]; S.pos.copy(e0.obj.position).add(new THREE.Vector3(0, 0, 800).applyQuaternion(e0.obj.quaternion)); S.q.copy(e0.obj.quaternion);
      updateWar(1 / 30); clockT += 1 / 30; for (const e of rs) if (!e.dead && e.w) wMax = Math.max(wMax, e.w.length()); }
    out.raiders = rs.map(e => [e.xp, e.jinks || 0, Math.round(e.spd), e.st, e.tgt && (e.tgt.isPlayer ? "you" : e.tgt.kind)]); out.wMaxDeg = +(wMax * 180 / Math.PI).toFixed(1);
    ok.raiders = rs.some(e => e.jinks > 0) && wMax < FIGHTER.midRate + 2.5;   /* w includes the banking roll, so allow for it */
    // build BD: BC-flight phrasings, docking HUD, cameras in the bay, Shilo on the plot at her bay
    out.bdVoice = ['Camtrack.', 'Request launch.'].map(t => [t, __vc.match([t])]); ok.bdVoice = out.bdVoice[0][1] === 'jam track' && /departure/.test(out.bdVoice[1][1]);
    const sc = CONTACTS.find(c => c.obj === station); target = sc; S.pos.copy(BAY.pad()).add(new THREE.Vector3(0, 3, 0)); S.docked = true; placeWorld(); updateBracket(); updatePod(0.05); TRK.t = -1;
    const row = tracks().find(r => r.c === sc); out.bdDocked = { bracket: bracket.visible, bay: pod.bay, rear: pod.rear, shiloKm: row && +(row.rng / 1000).toFixed(2) };
    S.docked = false; S.q.identity(); /* face Shilo: before CL this took its heading from wherever the last raider flew */ BAY.cleared = true; S.pos.copy(BAY.c).add(new THREE.Vector3(0, 0, 2500)); placeWorld(); updateBracket(); updatePod(0.05); out.bdCleared = { bracket: bracket.visible, bay: pod.bay, docking: gunDocking() };
    BAY.cleared = false; updateBracket(); out.bdAfter = bracket.visible; target = null;
    ok.bd = !out.bdDocked.bracket && out.bdDocked.bay && out.bdDocked.shiloKm < 0.2 && !out.bdCleared.bracket && out.bdAfter;
    // build BD: shield and armour bars under a tracked raider on the glass
    { const e = raid.list.find(x => !x.dead) || rs[0]; e.dead = false; e.obj.visible = true; S.docked = false; BAY.cleared = false; S.pos.set(20000, 0, 0); S.q.identity(); e.obj.position.copy(S.pos).add(new THREE.Vector3(30, 0, -600)); e.sh = e.shMax * 0.5; e.hl = e.hlMax * 0.25;
      placeWorld(); target = e.contact; drawHud(); const v = hudPt(gunRel(e.contact, new THREE.Vector3()).normalize()); const px = (x, y) => Array.from(hudG.getImageData(x, y, 1, 1).data);
      out.bars = { at: v && v.map(Math.round), shield: v && px(Math.round(v[0] - 40 + 20), Math.round(v[1] + 44)), armor: v && px(Math.round(v[0] - 40 + 10), Math.round(v[1] + 56)) };
      ok.bars = !!v && out.bars.shield[2] > 200 && out.bars.armor[0] > 200; target = null; }
    out.ok = ok; return out; })()`));
  console.log(JSON.stringify(r, null, 1)); console.log('errors:', errs.slice(0, 5)); console.log(r && Object.values(r.ok).every(x => x) && !errs.length ? 'PASS' : 'FAIL'); await b.close(); })();
