// ===== EW TEST RANGE (build AN, 9 Dec 2026) =====
// Tov, 9 Dec: a range out of traffic, far from Shilo because it is sensitive, with its own static defences against raiders, a small range-setter
// station where the friendly test aircraft base, test fighters and a larger test platform, and stationary sensors, with several test cases.
// The range sits 320 km from Shilo, away from Yerushalayim and the trade lane. There is no lane to it: every case starts you on station at the range,
// picked from the start page (EW range buttons) or from the RANGE pages of the test card, which has a START button on each.
// Everything on the range is friendly. The aggressors fly Midianite tactics for training and their rounds and missiles are inert: a hit is logged and
// does no damage. Case 7 is the exception: two real raiders probe the range and its batteries fight them.
// Layout (F points away from Shilo, RT to its right): the range setter at the centre, four defence batteries 2.5 km out round it, the buoy field
// 16 km out along F (pulsed buoy left, Doppler buoy right), and the IR and EO buoy 16 km out and 12 km right.
const RNG_LIST = [['r1', 'Range 1: Buoy lanes (pulsed and Doppler buoys)'], ['r2', 'Range 2: IR and EO gate'], ['r3', 'Range 3: Burn-through ladder'], ['r4', 'Range 4: Fused pair (30, 90, 180 degrees apart)'],
  ['r5', 'Range 5: Friendly link jam'], ['r6', 'Range 6: Seeker jam'], ['r7', 'Range 7: Raider probe (live)']];
Object.assign(EWT_GOAL, {
  r1: 'Fly the lane past two fixed radar buoys. The pulsed buoy dead ahead finds you late while your nose is on it. The Doppler buoy off your right finds you unless you keep it on your beam or fly slow. Each buoy calls the range at which it found you.',
  r2: 'Fly at the IR and EO buoy. It calls your heat when it picks you up, with your IR level. Try throttle steps and boost, then fire a burst to see the EO buoy catch the flash.',
  r3: 'An aggressor comes at you from 10 km with fire control on. Spot-jam T and note where its lock comes back through your jamming. Then try barrage. Its rounds are inert.',
  r4: 'Two linked aggressors, one pulsed and one Doppler, sit beyond a waypoint. Each START moves them further apart: 30, then 90, then 180 degrees. Reach the waypoint unseen.',
  r5: 'The test platform jams your fleet link from 12 km. Watch the link go and your linked tracks age. Fly out past 25 km from it and the link comes back.',
  r6: 'The test platform fires inert training missiles at you from 9 km, one every 20 seconds. Jam the seeker band (M) and see which miss. Inside 1.5 km the seeker burns through.',
  r7: 'Two real raiders probe the range. The range batteries engage anything inside 4.5 km. This one is live: their rounds hurt.' });
const RNG = { d: 320000, ang: 0, angI: 0, angs: [30, 90, 180], buoys: [], bats: [], hits: 0, crashing: false, next: { rngA: 0, rngB: 0 }, mslN: 0 };
{ const out = toPlanet.clone().negate().setY(0).normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), 70 * D2R);
  RNG.F = out; RNG.RT = new THREE.Vector3().crossVectors(out, new THREE.Vector3(0, 1, 0)).normalize(); RNG.C = out.clone().multiplyScalar(RNG.d).add(new THREE.Vector3(0, 2000, 0)); }
const rngAt = (f, r, u = 0) => RNG.C.clone().addScaledVector(RNG.F, f).addScaledVector(RNG.RT, r).add(new THREE.Vector3(0, u, 0));
// ----- the range setter: a small station with four pads where the test aircraft base -----
function buildSetter() { const k = new Kit();
  k.add('stn', cylZ(34, 34, 150, 32).rotateX(Math.PI / 2)); k.add('stnDark', cylZ(60, 60, 26, 48).rotateX(Math.PI / 2), [0, 30, 0]); k.add('stnDark', cylZ(60, 60, 26, 48).rotateX(Math.PI / 2), [0, -30, 0]);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, c = Math.cos(a), sn = Math.sin(a); k.add('stn', bbox(190, 12, 14, 2), [c * 150, 0, sn * 150], [0, -a, 0]);
    k.add('stnDark', bbox(70, 6, 70, 2), [c * 270, -4, sn * 270], [0, -a, 0]); k.add('hazard', box(72, 1, 6), [c * 270, -0.4, sn * 270 + 0], [0, -a, 0]); }
  k.add('capDark', new THREE.SphereGeometry(16, 20, 14), [0, 88, 0]); k.add('stn', cylZ(2, 2, 60, 8).rotateX(Math.PI / 2), [0, 120, 0]);   /* the range radar dome and its mast */
  const g = k.build(true); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; glow(0xff5040, 18, [Math.cos(a) * 305, 2, Math.sin(a) * 305], g, 0.9); }
  glow(0x9fd0ff, 90, [0, 150, 0], g, 0.8); return g; }
// ----- a defence battery: a girder platform with two twin energy turrets and two point-defence mounts -----
function buildBattery() { const k = new Kit(); k.add('stnDark', bbox(46, 12, 46, 3)); k.add('stn', bbox(12, 30, 12, 2), [0, -20, 0]);
  const mounts = [{ kind: 'twin', p: [-12, 6, 0], yaw: 0, s: 4 }, { kind: 'twin', p: [12, 6, 0], yaw: Math.PI, s: 4 }, { kind: 'pd', p: [0, 6, 14], s: 3 }, { kind: 'pd', p: [0, 6, -14], s: 3 }];
  for (const m of mounts) (m.kind === 'twin' ? twinTurret : pdMount)(k, mtx(m.p, [0, m.yaw || 0, 0]), m.s);
  const g = k.build(true); glow(0xff5040, 10, [0, 12, 0], g, 0.9); g.userData.mounts = mounts.map((m, i) => ({ ...m, t: 0.5 * i, b: 0 }));   /* no random numbers: the replay harness counts them */ return g; }
// ----- the test platform: a 40 m craft with a nose radome and two jammer pods -----
function buildPlatform() { const k = new Kit(); k.add('capHull', bbox(7, 6, 40, 1)); k.add('capDark', bbox(34, 1.2, 9, 0.4), [0, -0.5, 4]); k.add('capHull', bbox(1.2, 8, 7, 0.3), [0, 5, 15]);
  k.add('ord', new THREE.SphereGeometry(3.4, 16, 12), [0, 0, -21]); for (const x of [-12, 12]) k.add('capDark', cylZ(1.3, 1.3, 9, 12), [x, -2.2, 3]); for (const x of [-2.2, 2.2]) k.add('nozzle', cylZ(1.6, 1.3, 2.4, 14), [x, 0, 21]);
  const g = k.build(true); for (const x of [-17, 17]) glow(x < 0 ? 0xff4040 : 0x40ff70, 4, [x, -0.5, 4], g, 0.9); return g; }
// ----- stationary sensor buoys: a float with a dish (radar) or a sensor ball (IR and EO) -----
function buildBuoy(kind) { const k = new Kit(); k.add('capDark', cylZ(3, 3, 10, 16).rotateX(Math.PI / 2)); k.add('hazard', cylZ(3.1, 3.1, 1.4, 16).rotateX(Math.PI / 2), [0, 3, 0]);
  if (kind === 'ir') k.add('lensA', new THREE.SphereGeometry(2.2, 14, 10), [0, 7, 0]); else k.add('ord', new THREE.CylinderGeometry(4.5, 0.6, 1.6, 18, 1, true), [0, 8, 0], [0.5, 0, 0]);
  const g = k.build(false); glow(kind === 'ir' ? 0xffb347 : 0xff5040, 12, [0, 12, 0], g, 0.9); return g; }
// ----- placing the range in the world, once at load -----
{ const aim = (o, p, q) => { o.position.copy(p); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(p, q, new THREE.Vector3(0, 1, 0))); o.updateMatrixWorld(true); };
  const st = buildSetter(); world.add(st); aim(st, RNG.C, rngAt(1000, 0)); RNG.setter = st;
  CONTACTS.push({ name: 'Range Setter', he: 'מטווח', cls: 'EW test range station', obj: st, kind: 'S', emit: 0.6, sweep: 5, r: 320, plan: 'station', sq: { code: '0700', call: 'RANGE CONTROL', type: 'Range station', fac: 'Israelite' } });
  [[2500, 0], [0, 2500], [-2500, 0], [0, -2500]].forEach(([f, r], i) => { const o = buildBattery(), p = rngAt(f, r); world.add(o); aim(o, p, rngAt(f * 2, r * 2)); const c = { name: 'Range battery ' + (i + 1), he: 'סוללה', cls: 'Range defence battery', obj: o, kind: 'B', emit: 0.5, sweep: 2.6, r: 40, plan: 'mark', sq: { code: '071' + (i + 1), call: 'BATTERY ' + (i + 1), type: 'Defence battery', fac: 'Israelite' } };
    CONTACTS.push(c); RNG.bats.push({ o, c, ent: addEnt(o, { fac: 'isr', kind: 'station', drone: true, shMax: 8000, hlMax: 30000, r: 30, contact: c }) }); });
  // a fixed buoy is a sensor, never a target: it gets a stand-in record in place of a real entity, which the receiver and the traffic list read as an aggressor
  const buoy = (name, kind, p, call) => { const o = buildBuoy(kind); world.add(o); aim(o, p, RNG.C); const radar = kind !== 'ir';
    const c = { name, he: 'מצוף', cls: radar ? 'Range ' + (kind === 'pulse' ? 'pulsed' : 'Doppler') + ' radar buoy' : 'Range IR and EO buoy', obj: o, kind: radar ? 'B' : undefined, emit: radar ? 0.5 : 0, sweep: kind === 'pulse' ? 3.0 : 1.4, r: 8, plan: 'mark', ewType: kind === 'pulse' ? 'orevp' : kind === 'doppler' ? 'orev' : undefined,
      sq: { code: '', mode: 'silent', call, type: 'Sensor buoy', fac: 'Israelite' } };
    if (radar) c.ent = { fac: 'mid', obj: o, dead: false, gone: false, vel: new THREE.Vector3(), contact: c, buoy: true };
    CONTACTS.push(c); RNG.buoys.push({ c, o, kind, p, has: {} }); };
  buoy('Pulsed buoy', 'pulse', rngAt(16000, -3000), 'BUOY P'); buoy('Doppler buoy', 'doppler', rngAt(16000, 3000), 'BUOY D'); buoy('IR buoy', 'ir', rngAt(16000, 12000), 'BUOY IR'); }
// ----- where each case starts you, and what it stages -----
function rngBase(id) { const F = RNG.F;
  const B = id === 'r1' ? rngAt(2000, -2500) : id === 'r2' ? rngAt(7000, 12000) : id === 'r7' ? rngAt(-3500, 0, 300) : rngAt(-6000, -9000, 400);
  const f = id === 'r1' || id === 'r2' || id === 'r7' ? F.clone() : RNG.RT.clone();   /* cases 3 to 6 run across the range behind the setter, clear of the buoys */
  return { B, f }; }
function rngAggr(name, pos, look, opt = {}, eopt = {}) { const o = buildGidon({ name: 'ניסוי', num: String(91 + EWT.ents.length), kills: false, emblem: 'navy' }); world.add(o); o.position.copy(pos); ewtAim(o, pos, look); o.updateMatrixWorld(true); EWT.objs.push(o);
  const c = ewtContact(o, name, Object.assign({ he: 'תוקף', cls: 'Range aggressor, Gidon test airframe', sq: { mode: 'squawk', code: '07' + (40 + EWT.cts.length), call: name.toUpperCase(), type: 'Aggressor', fac: 'Israelite' } }, opt));
  const e = makeFighter(o, 'mid', Object.assign({ contact: c, spd: 200, st: 'patrol', range: true }, eopt)); c.ent = e; e.vel.set(0, 0, -1).applyQuaternion(o.quaternion).multiplyScalar(e.spd); EWT.ents.push(e); return e; }
function rngPlatform(pos, look, opt) { const o = buildPlatform(); world.add(o); o.position.copy(pos); ewtAim(o, pos, look); o.updateMatrixWorld(true); EWT.objs.push(o);
  const c = ewtContact(o, 'Test platform', Object.assign({ he: 'במה', cls: 'Range test platform, 40 m', emit: 0.6, sweep: 1.6, r: 22, plan: 'fighter', ewType: 'tplat', sq: { mode: 'squawk', code: '0760', call: 'PLATFORM', type: 'Test platform', fac: 'Israelite' } }, opt));
  const e = makeFighter(o, 'mid', { contact: c, drone: true, st: 'drone', spd: 120, range: true, r: 20 }); c.ent = e; EWT.ents.push(e); EWT.plat = { c, e, ctr: pos.clone(), a: 0 }; return EWT.plat; }
function rngStage(id, B, f, rt, up) { for (const b of RNG.buoys) b.has = {};
  for (let i = homers.length - 1; i >= 0; i--) if (homers[i].rng) { const h = homers[i]; h.mesh.visible = false; world.remove(h.mesh); homerPool[h.kind].push(h.mesh); homers.splice(i, 1); }   /* training missiles from an earlier case go */ EWT.plat = null; RNG.mslN = 0; RNG.hits = 0; RNG.bt = null;
  if (id === 'r1') say('Range case 1, buoy lanes. Pulsed buoy dead ahead, Doppler buoy off your right. Each calls the range it finds you at.');
  if (id === 'r2') say('Range case 2, IR and EO gate. The buoy is 9 kilometres ahead. Try throttle steps, then a gun burst.');
  if (id === 'r3') { const e = rngAggr('Aggressor 1', B.clone().addScaledVector(f, 10000).addScaledVector(up, 100), B, { ewType: 'orev' }, { spd: 220, st: 'attack' }); e.tgt = PLAYER; say('Range case 3, burn-through ladder. Aggressor 1 inbound from 10 kilometres with fire control on. Press 2 to spot-jam T. Its rounds are inert.'); }
  if (id === 'r4') { const a = RNG.angs[RNG.angI % 3]; RNG.ang = a; RNG.angI++; const W = B.clone().addScaledVector(f, 9000), o = new THREE.Group(); o.position.copy(W); glow(0x5fe08a, 260, [0, 0, 0], o, 0.9); world.add(o); EWT.objs.push(o);
    EWT.wp = ewtContact(o, 'Waypoint', { he: '', cls: 'Range waypoint', kind: undefined, emit: 0, r: 60, plan: 'mark', sq: { code: '0001', call: 'WAYPOINT', type: 'Training mark', fac: 'Israelite' } }); target = EWT.wp;
    [[-1, 'Aggressor P', 'orevp'], [1, 'Aggressor D', 'orev']].forEach(([s, n, ty], i) => { const dir = f.clone().applyAxisAngle(up, s * a / 2 * D2R), P = W.clone().addScaledVector(dir, 8000); const e = rngAggr(n, P.clone().addScaledVector(f, 500), P, { ewType: ty }, { spd: 150 }); e.loop = ewtRing(P, 600, f, rt); e.wp = i * 4; });
    say('Range case 4, fused pair, ' + a + ' degrees apart. Aggressor P has pulsed radar, Aggressor D Doppler. They share what they see. Reach the waypoint unseen.'); }
  if (id === 'r5') { const p = rngPlatform(B.clone().addScaledVector(f, 12000), B, { ewJammer: true, jamOn: false }); EW.jammers.push({ c: p.c, e: p.e }); say('Range case 5, friendly link jam. The test platform comes on in a few seconds, 12 kilometres ahead. Watch your link.'); }
  if (id === 'r6') { rngPlatform(B.clone().addScaledVector(f, 9000), B); RNG.mslT = 8; say('Range case 6, seeker jam. Training missiles from the test platform every 20 seconds, the first in 8. Press 4 to jam the seeker band.'); }
  if (id === 'r7') { [-1, 1].forEach((s, i) => { const p = RNG.C.clone().addScaledVector(f, 14000).addScaledVector(rt, s * 1500); const e = ewtRaider('Orev ' + (i + 1), p, RNG.C, {}, { spd: 220, st: 'attack' }); e.tgt = PLAYER; });
    say('Range case 7, raider probe. Two raiders inbound from 14 kilometres. The range batteries reach 4.5 kilometres. This one is live.'); }
  log('EW range: case ' + id.slice(1) + ' staged' + (id === 'r4' ? ' at ' + RNG.ang + ' degrees' : '') + ', ' + Math.round(RNG.C.length() / 1000) + ' km from Shilo'); }
// ----- each frame -----
let rngAcc = 0; const _rga = new THREE.Vector3(), _rgb = new THREE.Vector3();
function rngUpdate(dt) { if (paused) return; rngDefend(dt); const id = EWT.id; if (!id || id[0] !== 'r') return;
  const P = EWT.plat; if (P && !P.e.dead && !P.e.gone) { P.a += dt * 0.08; const o = P.e.obj; _rga.copy(P.ctr).addScaledVector(EWT.f, Math.cos(P.a) * 1200).addScaledVector(EWT.rt, Math.sin(P.a) * 1200); P.e.vel.copy(_rga).sub(o.position).divideScalar(Math.max(dt, 1e-3)); ewtAim(o, o.position, _rga); o.position.copy(_rga); o.updateMatrixWorld(true);
    if (id === 'r5' && !P.c.jamOn && EWT.t > 6) { P.c.jamOn = true; say('Test platform jamming your link'); log('EW range: platform link jammer on'); }
    if (id === 'r6' && EWT.t > RNG.mslT) { RNG.mslT = EWT.t + 20; const d = o.position.distanceTo(S.pos); launch('smsl', o.position.clone(), S.pos.clone().sub(o.position).normalize(), new THREE.Vector3(), PLAYER, P.e); const h = homers[homers.length - 1]; h.life = 16; h.rng = { d: Math.round(d), n: ++RNG.mslN };
      say('Training missile ' + RNG.mslN + ' away from ' + (d / 1000).toFixed(1) + ' kilometres'); log('EW range: training missile ' + RNG.mslN + ' fired from ' + Math.round(d) + ' m'); } }
  if (id === 'r6') for (const h of homers) if (h.rng && !h.rng.done && (!h.tgt || !homers.includes(h) || h.life < 0.2)) { h.rng.done = true; }
  if (id === 'r5') { if (EW.link === 'jammed') ewNote('r5-jam'); if (EW.link === 'up' && EWT.t > 10 && P && P.e.obj.position.distanceTo(S.pos) > 25000) ewNote('r5-back'); }
  if (id === 'r3') { if (EW.denied && clockT - EW.denied < 0.5) ewNote('r3-deny'); if (EW.burnT && clockT - EW.burnT < 0.5 && !RNG.bt) { const e = EWT.ents[0]; RNG.bt = e ? Math.round(e.obj.position.distanceTo(S.pos)) : 0; say('Burn-through at ' + RNG.bt + ' metres'); log('EW range: aggressor lock burned through at ' + RNG.bt + ' m (' + EW.mode + (EW.mode === 'spot' ? ' ' + EW.band : '') + ')'); ewNote('r3-burn'); } }
  if ((rngAcc += dt) < 0.25) return; rngAcc = 0;
  // the buoys: each calls once when it finds you, and again after it has lost you by a kilometre
  const R = ewRanges();
  for (const b of RNG.buoys) { const d = b.p.distanceTo(S.pos); if (d > 30000) continue;
    if (b.kind === 'ir') { for (const [k, r, txt] of [['ir', R.ir, 'heat'], ['eo', R.eo, 'visual']]) { if (!b.has[k] && d < r) { b.has[k] = true; const lv = k === 'ir' ? EW.sig.ir : EW.sig.eo;
          say('IR buoy: ' + txt + ' contact at ' + (d / 1000).toFixed(1) + ' km, your ' + k.toUpperCase() + ' ' + Math.round(lv * 100) + '%'); log('EW range: IR buoy ' + k.toUpperCase() + ' contact at ' + Math.round(d) + ' m; IR ' + EW.sig.ir.toFixed(2) + ', EO ' + EW.sig.eo.toFixed(2) + ', throttle ' + Math.round(S.thr * 100) + '%' + (S.boosting ? ', boost' : '')); ewNote('r2-' + k); }
        else if (b.has[k] && d > r + 1000) b.has[k] = false; } continue; }
    const fake = { contact: b.c, obj: b.o }, asp = ewAspect(fake), r = ewPow('S') > 0 ? ewBurn('S') : EW_RADAR * asp;
    if (!b.has.r && d < r) { b.has.r = true; _rgb.copy(b.p).sub(S.pos).normalize(); const nose = Math.round(Math.acos(clamp(_rga.set(0, 0, -1).applyQuaternion(S.q).dot(_rgb), -1, 1)) / D2R), vr = Math.round(Math.abs(S.vel.dot(_rgb)));
      say(b.c.name + ': contact at ' + (d / 1000).toFixed(1) + ' km. ' + (b.kind === 'pulse' ? 'It was ' + nose + ' degrees off your nose' : 'Your closing speed on it ' + vr + ' metres a second'));
      log('EW range: ' + b.c.name + ' found you at ' + Math.round(d) + ' m; aspect ' + asp.toFixed(2) + ', off nose ' + nose + ' deg, line-of-sight speed ' + vr + ' m/s, speed ' + Math.round(S.vel.length()) + ' m/s'); ewNote('r1-' + b.kind, Math.round(d)); }
    else if (b.has.r && d > r + 1000) b.has.r = false; } }
// ----- the range's static defences: each battery's turrets fire at any raider in reach. Aggressors and the platform are friendly and never engaged. -----
const RNG_REACH = { twin: 4500, pd: 1500 }, _rgq = new THREE.Quaternion(), _rgm = new THREE.Vector3();
function rngDefend(dt) { if (S.pos.distanceTo(RNG.C) > 60000) return; const foes = ENTS.filter(e => e.fac === 'mid' && !e.dead && !e.gone && !e.drone && !e.range && e.obj.visible); if (!foes.length) return;
  for (const B of RNG.bats) { const mounts = B.o.userData.mounts;
    for (const m of mounts) { if ((m.t -= dt) > 0) continue; const base = _rgm.set(...m.p).applyQuaternion(B.o.quaternion).add(B.o.position).clone(); let T = null, bd = RNG_REACH[m.kind];
      for (const e of foes) { const d = e.obj.position.distanceTo(base); if (d < bd) { bd = d; T = e; } }
      if (!T) { m.t = 0.5; continue; } const k = m.kind === 'twin' ? 'beam' : 'pd', sp = BOLT[k].speed, tof = bd / sp, err = m.kind === 'twin' ? 0.012 : 0.03;
      const dir = T.obj.position.clone().addScaledVector(T.vel || _rgb.set(0, 0, 0), tof).sub(base).normalize(); dir.x += (dt * 997 % 1 - 0.5) * err; dir.y += (dt * 571 % 1 - 0.5) * err; dir.normalize();
      shoot(k, base.clone().addScaledVector(dir, m.s * 3), dir, new THREE.Vector3(), B.ent); if (!RNG.engT || clockT - RNG.engT > 10) { RNG.engT = clockT; log('EW range: ' + B.c.name + ' engaging ' + T.contact.name + ' at ' + Math.round(bd) + ' m'); ewNote('r7-eng'); }
      if (m.kind === 'twin') { sound.cue('laser', base); m.t = 1.1; } else { m.b = (m.b + 1) % 14; m.t = m.b ? 0.07 : 0.9; } } } }
{ const f = updateWar; updateWar = function (dt) { guard('war', f, dt); rngUpdate(dt); }; }
// a range kill by a battery ticks the card
{ const f = kill; kill = function (e, by) { const r = f.apply(this, arguments); if (EWT.id === 'r7' && EWT.ents.includes(e) && by !== 'player') { log('EW range: ' + e.contact.name + ' destroyed by the range defences'); ewNote('r7-kill'); } return r; }; }
// ----- inert rounds: on a range case other than 7, nothing from the range hurts you. Collisions still do. -----
{ const f = crash; crash = function () { RNG.crashing = true; try { return f.apply(this, arguments); } finally { RNG.crashing = false; } }; }
{ const f = playerHurt; playerHurt = function (dmg, at) { if (EWT.id && EWT.id[0] === 'r' && EWT.id !== 'r7' && !RNG.crashing) { RNG.hits++; if (RNG.hits === 1 || RNG.hits % 10 === 0) log('EW range: inert hit ' + RNG.hits + ' (' + Math.round(dmg) + ' would have landed)'); ewNote('r-inert'); S.hurtT = clockT; return; } return f.apply(this, arguments); }; }
// the test platform's radar type
Object.assign(EW_TYPES, { tplat: 'Range test platform' }); EW.intel.add('tplat'); EW_RT.tplat = 'pulse';
// start page: the range cases sit in their own row under the EW training buttons
{ const row = document.createElement('div'); row.style.cssText = 'margin-top:10px'; row.innerHTML = '<div style="font:600 14px Inter,sans-serif;margin-bottom:6px;color:#b8c7d6">EW range, 320 km out (you start on station)</div><div id="rngbtns" style="display:flex;flex-wrap:wrap;gap:6px"></div>';
  $('ewtdesc').parentNode.insertBefore(row, $('ewtdesc'));
  for (const [v, n] of RNG_LIST) { const b = document.createElement('button'); b.dataset.ewt = v; b.textContent = 'Range ' + v.slice(1); b.title = n; b.onclick = () => ewtPick(v); $('rngbtns').appendChild(b); } }
if (Q.has('debug')) Object.assign(window.__ew, { RNG, rng: () => ({ id: EWT.id, d: Math.round(S.pos.distanceTo(RNG.C)), hits: RNG.hits, buoys: RNG.buoys.map(b => [b.c.name, Math.round(b.p.distanceTo(S.pos)), JSON.stringify(b.has)]) }), look: (f, r, u, d) => { const T = rngAt(f, r, u); S.pos.copy(T).add(new THREE.Vector3(d, d * 0.4, d)); S.q.setFromRotationMatrix(new THREE.Matrix4().lookAt(S.pos, T, new THREE.Vector3(0, 1, 0))); S.vel.set(0, 0, 0); S.thr = 0; }, toBuoy: (i, d) => { const b = RNG.buoys[i]; S.pos.copy(b.p).addScaledVector(new THREE.Vector3(0, 0, -1).applyQuaternion(S.q), -d); } });
