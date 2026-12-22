// ===== BUILD CL (22 Dec 2026): COMBAT FIXES =====
// Tov picked "Combat fixes (1 to 4)" from the CK analysis. Measured on CK: the fleet beat all three raiders in 8 raids of 8 with the player never firing; a missile hit
// and killed 36 times in 36; 60 tracer hits killed the player with the shield still at 71%; a raider paid 60 credits and a missile cost 40.
//   1. RAIDS: two to five raiders, from a gate or from deep space, stop a Zevulun hauler in lane one and strip its cargo pods. The fleet covers Shilo and gate three.
//   2. MISSILES: one hit strips a raider's shield and takes 60% of its hull. Regulars and veterans break hard and drop a decoy.
//   3. ENERGY GUNS: one raider in three (BOLT.pulse in 11_war.js). The shield soaks these up whole, so shield strength and the shield coil count.
//   4. PAY: 200 a raider, a share when somebody else finishes one you damaged, and 40 for each pod saved in a raid you fought in.
// Log lines start "RAID:" and "MISSILE:". All numbers are first pass, in CL.
const CL = { sizes: [[2, 0.35], [3, 0.35], [4, 0.2], [5, 0.1]], fromD: 10500, pods: 6, clampT: 22, near: 260, scare: 8, runSpd: 270, goneSite: 12000, goneYou: 6000, goneMax: 26000, guardR: 1500, guardSee: 8000, wait: 90,
  mslHull: 0.6, notice: 2600, closeShot: 2000, closeK: 0.5, breakT: 2.2, decoyLife: 4,
  decoy: xp => xp >= 0.8 ? { n: 2, p: 0.55 } : xp >= 0.4 ? { n: 1, p: 0.3 } : { n: 0, p: 0 }, shareMin: 40, n: { raids: 0, lost: 0, saved: 0, share: 0, decoyed: 0 } };
const _cl1 = new THREE.Vector3(), _cl2 = new THREE.Vector3(), _cl3 = new THREE.Vector3(), _clq = new THREE.Quaternion();
const CL_NUM = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'], clS = (n, w) => CL_NUM[n - 1] + ' ' + w + (n === 1 ? '' : 's');

// ----- 1. raids -----
// a hauler that can be stopped: down the lane and out of your sight, so nothing jumps in front of you
function raidHauler() { return freighters.find(F => F.state === 'away') || freighters.find(F => (F.state === 'laneOut' || F.state === 'laneIn') && F.pos.distanceTo(S.pos) > 9000) || null; }
// the raid clock has run out: hold the raid until there is a hauler to stop, CL.wait seconds at most
function raidReady(dt) { if (raidHauler()) { raid.wait = 0; return true; } return (raid.wait = (raid.wait || 0) + dt) > CL.wait; }
function raidPlan() { let r = Math.random(), n = 3; for (const [k, p] of CL.sizes) if ((r -= p) < 0) { n = k; break; }
  const F = raidHauler(), ks = [1, 2, 3].filter(k => gates[k].position.distanceTo(S.pos) > 7000), k = ks.length ? ks[Math.floor(Math.random() * ks.length)] : 2, across = _cl1.crossVectors(LANE_D, new THREE.Vector3(0, 1, 0)).normalize();
  const site = gates[k].position.clone().addScaledVector(across, Math.random() < 0.5 ? 700 : -700).addScaledVector(LANE_D, -900), deep = Math.random() < 0.5; let from;
  if (deep) { const a = Math.random() * Math.PI * 2, up = _cl2.crossVectors(across, LANE_D).normalize(); from = site.clone().addScaledVector(across, Math.cos(a) * CL.fromD * 0.95).addScaledVector(up, Math.sin(a) * CL.fromD * 0.5).addScaledVector(LANE_D, CL.fromD * 0.5); from.sub(site).setLength(CL.fromD).add(site); }
  else from = gates[k + 1].position.clone();
  return { n, F, k, site, from, fromName: deep ? 'deep space' : 'gate ' + CL_NUM[k + 1] }; }
function raidSet(R) { raid.plan = R; raid.rally = R.from; raid.F = R.F; raid.lost = 0; raid.back = 0; raid.wait = 0; raid.t0 = clockT; CL.n.raids++;
  if (R.F) { const F = R.F; F.state = 'held'; F.t = 0; F.pos.copy(R.site); F.q.setFromUnitVectors(FWD, LANE_D.clone().negate()); F.vel.copy(LANE_D).multiplyScalar(-15); F.spd = 0; F.acc = 0; F.w.set(0, 0, 0); F.obj.visible = true; F.obj.position.copy(F.pos); F.obj.quaternion.copy(F.q); raidPods(F);
    if (typeof navSet === 'function' && !NAV.cur) { navSet('ZEVULUN ' + F.num, () => F.pos, 1500); NAV.cur.raid = true; } }
  log('RAID: ' + R.n + ' raiders from ' + R.fromName + ', ' + (R.F ? 'Zevulun ' + R.F.num + ' stopped off gate ' + CL_NUM[R.k] : 'no hauler in the lane') + ', ' + Math.round(R.site.distanceTo(S.pos) / 1000) + ' km from you'); }
function raidWhere() { const R = raid.plan; if (!R) return 'near the lane'; const n = R.F ? R.F.pods.filter(p => p.on).length : 0;
  return 'from ' + R.fromName + (R.F ? ', stripping cargo pods from Zevulun ' + R.F.num + ', stopped off gate ' + CL_NUM[R.k] + ', ' + n + ' of ' + CL.pods + ' pods still aboard' : ', hunting near gate ' + CL_NUM[R.k]) + '; the player has been asked to take this raid'; }
function raidSay() { const R = raid.plan; aiLine('ctlA', R.F ? 'Shofar One, Shilo Control. ' + clS(R.n, 'raider').replace(/^./, c => c.toUpperCase()) + ' from ' + R.fromName + '. Zevulun seven ' + CL_NUM[R.F.num - 71] + ' is stopped off gate ' + CL_NUM[R.k] + '. Our alert pair must cover the station. The raid is yours.'
  : 'All stations, Shilo Control. ' + clS(R.n, 'raider').replace(/^./, c => c.toUpperCase()) + ' from ' + R.fromName + ', near gate ' + CL_NUM[R.k] + '. Shofar One, the raid is yours.', true);
  say('Raid: ' + clS(R.n, 'raider') + ' off gate ' + CL_NUM[R.k]); }
// the stopped hauler: the same hull without its six upper pods, and the six hung on as boxes that can leave
function raidPods(F) { const U = F.obj.userData; if (!F.bareHull) { F.bareHull = U.bare(); F.obj.add(F.bareHull); F.pods = U.pods.map(P => { const m = new Kit().add(P.col, bbox(6.6, 6.6, 12.4, 0.12)).build(); F.obj.add(m); return { m, p: P.p, on: true }; }); }
  for (const P of F.pods) { P.on = true; P.by = null; F.obj.add(P.m); P.m.position.set(...P.p); P.m.rotation.set(0, 0, 0); P.m.scale.setScalar(1); P.m.visible = true; } U.hull.visible = false; F.bareHull.visible = true; F.stripped = true; }
function raidWhole(F) { if (!F.stripped) return; F.stripped = false; F.obj.userData.hull.visible = true; F.bareHull.visible = false; for (const P of F.pods) { F.obj.add(P.m); P.m.visible = false; P.by = null; } }
const clLive = e => !e.dead && !e.gone, clHeld = () => raid.active && raid.F && raid.F.state === 'held' ? raid.F : null;
// a raider leaves the fight for good
function clGone(e) { e.gone = true; e.obj.visible = false; const i = CONTACTS.indexOf(e.contact); if (i >= 0) CONTACTS.splice(i, 1); if (target === e.contact) target = null;
  if (e.cargo) { e.cargo.m.visible = false; e.cargo = null; raid.lost++; log('RAID: ' + e.contact.name + ' got away with a pod'); } else log('RAID: ' + e.contact.name + ' ran, no cargo'); }
function clRun(e) { e.st = 'flee'; e.tgt = null; e.fleeDir = e.obj.position.clone().sub(station.position).normalize().addScaledVector(_cl1.copy(e.obj.position).sub(raid.plan.site).normalize(), 0.4).normalize(); }
// how many should be alongside: two, or one while a pair is all there is
function clJobs() { const F = clHeld(), L = raid.list.filter(e => clLive(e) && e.st !== 'flee'), left = F ? F.pods.filter(p => p.on && !p.by).length : 0; let g = L.filter(e => e.job === 'grab').length; const want = L.length > 2 ? 2 : 1;
  for (const e of L) if (g < want && e.job !== 'grab' && left > 0 && !(e.cmd && /player|fighters|regroup/.test(e.cmd.task))) { e.job = 'grab'; g++; }
  if (!F || !(left > 0 || F.pods.some(p => p.by && p.on))) for (const e of L) if (!(clockT - (e.aggro ?? -99) < CL.scare)) clRun(e); }
function clGrab(e, dt, F) { const P = e.obj.position; if (!e.pod || !e.pod.on) { e.pod = F.pods.find(p => p.on && !p.by); if (!e.pod) { e.job = 'guard'; return false; } e.pod.by = e; e.clamp = 0; }
  const slot = _cl1.set(e.pod.p[0] * 1.2, e.pod.p[1] + 8.5, e.pod.p[2]).applyQuaternion(F.obj.quaternion).add(F.pos), to = _cl2.copy(slot).sub(P), d = to.length(); e.tgt = null; e.st = 'hunt'; e.calm = false;
  if (d > CL.near) { flyFighter(e, dt, to.divideScalar(d).clone(), clamp(d * 0.35, 60, FIGHTER.max)); return true; }
  const step = Math.min(d, clamp(d * 0.8, 1, 80) * dt); if (d > 1e-3) P.addScaledVector(to, step / d); P.addScaledVector(F.vel, dt); e.vel.copy(F.vel); e.spd = Math.max(40, e.spd - 90 * dt); e.w.set(0, 0, 0); e.obj.quaternion.slerp(F.obj.quaternion, 1 - Math.exp(-dt * 1.5));
  if (d > 3) return true; e.clamp += dt; if (Math.random() < dt * 5) spark(_cl3.set(...e.pod.p).applyQuaternion(F.obj.quaternion).add(F.pos), 4, 14, 0xffd080, 0.5);   /* cutting the pod loose */
  if (e.clamp >= CL.clampT) { const pod = e.pod; pod.on = false; pod.by = null; e.pod = null; e.cargo = pod; e.obj.add(pod.m); pod.m.position.set(0, -4.6, 1); pod.m.rotation.set(0, 0, 0); pod.m.scale.setScalar(0.8); clRun(e);
    log('RAID: ' + e.contact.name + ' has a pod and is running, ' + Math.round(clockT - raid.t0) + ' s into the raid'); if (clockT - (raid.podSay ?? -99) > 12) { raid.podSay = clockT; aiLine(F.voice, 'Mayday, Zevulun seven ' + CL_NUM[F.num - 71] + '. They have a cargo pod and they are running with it.'); say(e.contact.name + ' is running with a cargo pod'); } }
  return true; }
function clDrop(e) { if (e.pod) { e.pod.by = null; e.pod = null; } e.clamp = 0; }
// a raider in a raid: true when this module flew it this frame
function clRaider(e, dt) { const F = clHeld(), P = e.obj.position; e.sh = Math.min(e.shMax, e.sh + dt * (clockT - e.lastHit > 6 ? e.shMax * 0.05 : 0));
  if (e.st !== 'flee' && e.hl < e.hlMax * 0.25) clRun(e);
  if (e.st === 'flee') { clDrop(e); e.calm = false; flyFighter(e, dt, raiderJink(e, dt, e.fleeDir || (clRun(e), e.fleeDir)), e.cargo ? CL.runSpd : FIGHTER.max); fighterAvoid(e, dt); const ds = P.distanceTo(raid.plan.site), dy = S.dead ? 1e9 : P.distanceTo(S.pos);
    if ((ds > CL.goneSite && dy > CL.goneYou) || ds > CL.goneMax) clGone(e); return true; }
  if (clockT - e.lastHit < 0.5) e.scare = clockT + CL.scare;
  const scared = clockT < (e.scare || 0), ordered = e.cmd && !/haulers/.test(e.cmd.task);
  if (e.job === 'grab' && F && !scared && !ordered) { if (clGrab(e, dt, F)) return true; } else clDrop(e);
  // everyone else guards: fighters and you first, never the hauler; with nobody near, a wide circle round it
  if (ordered) return false; if (e.tgt && (e.tgt.kind === 'freighter' || e.tgt.dead || e.tgt.down || e.tgt.gone || (e.tgt.isPlayer && S.dead))) e.tgt = null;
  if (!e.tgt || clockT > (e.look || 0)) { e.look = clockT + 3; let bd = CL.guardSee, best = null; for (const x of enemiesOf(e)) { if (x.kind === 'freighter') continue; let d = x.obj.position.distanceTo(P); if (x.isPlayer && clockT - (e.aggro ?? -99) < 20) d *= 0.3; if (d < bd) { bd = d; best = x; } } e.tgt = best; if (best && (e.st === 'hunt' || e.st === 'patrol')) { e.st = 'attack'; e.t = 0; } }
  if (e.tgt) { e.t = Math.max(e.t, -7); return false; }
  const c = F ? F.pos : raid.plan.site, r = _cl1.copy(P).sub(c), d = r.length() || 1; e.st = 'hunt'; e.calm = false; r.divideScalar(d); const w = d > CL.guardR * 2 ? r.negate().clone() : _cl2.crossVectors(r, new THREE.Vector3(0, 1, 0)).normalize().addScaledVector(r, (CL.guardR - d) / CL.guardR).normalize().clone(); flyFighter(e, dt, w, d > 4000 ? FIGHTER.max : 220); return true; }
{ const f = aiFighter; aiFighter = function (e, dt) { if (e.fac === 'mid' && clLive(e) && !e.drone && !e.down) { if (clEvade(e, dt)) return;
      if (e.raider && raid.active && raid.list.includes(e) && e.obj.position.distanceTo(raid.plan.site) < CL.goneMax + 4000 && clRaider(e, dt)) { for (const gl of e.obj.userData.glows || []) gl.material.opacity = 0.5 + 0.5 * clamp(e.spd / FIGHTER.max, 0, 1); return; } }
    return f.apply(this, arguments); }; }
{ const f = updateRaid; updateRaid = function (dt) { const F = clHeld(); if (F && !paused && !SHOT) { F.pos.addScaledVector(F.vel, dt); if (Math.random() < dt * 1.5) spark(_cl1.set(0, 0, 68).applyQuaternion(F.obj.quaternion).add(F.pos), 5, 12, 0xff8a4a, 1.2); }
    if (raid.active && !paused && !SHOT) clJobs(); f.apply(this, arguments); }; }
{ const f = updateTraffic; updateTraffic = function (dt) { f.apply(this, arguments); for (const F of freighters) if (F.stripped && (F.state === 'docked' || F.state === 'away' || !F.obj.visible)) raidWhole(F); }; }   /* reloaded at the berth */
// the raid is over: the hauler goes on its way, and you are paid for the pods that stayed
function raidOver() { const R = raid.plan, F = raid.F; if (!R) return; if (NAV.cur && NAV.cur.raid) navClear('raid over'); if (F && F.state === 'held') { F.state = 'laneIn'; F.spd = 20; F.acc = 0; }
  const fought = raid.list.some(e => (e.byPlayer || 0) > 0), dead = raid.list.filter(e => e.dead).length, risk = F ? Math.min(R.n, CL.pods) : 0, saved = F && F.state === 'laneIn' ? Math.max(0, risk - raid.lost) : 0; CL.n.lost += raid.lost; CL.n.saved += saved;
  log('RAID: over in ' + Math.round(clockT - raid.t0) + ' s, ' + dead + ' of ' + R.n + ' raiders destroyed, ' + raid.lost + ' pods lost, ' + saved + ' saved' + (fought ? '' : ', you did not fight'));
  if (F && fought && saved > 0) { shopCredit(saved * SHOP.pay.pod, clS(saved, 'cargo pod') + ' saved'); aiLine(F.voice, 'Shofar One, Zevulun seven ' + CL_NUM[F.num - 71] + '. ' + (raid.lost ? 'We lost ' + clS(raid.lost, 'pod') + ' and kept the rest.' : 'All our cargo is aboard.') + ' Thank you.'); }
  else if (F && raid.lost) aiLine(F.voice, 'Shilo, Zevulun seven ' + CL_NUM[F.num - 71] + '. The raiders took ' + clS(raid.lost, 'pod') + '. We are under way again.');
  raid.F = null; }

// ----- 2. missiles -----
// a missile hit on a raider: the shield goes, and 60% of a full hull with it. A second hit, or guns, finishes the job. Everything else keeps the CC rules.
{ const f = hurt; hurt = function (e, dmg, by, at) { if (hurtSrc !== 'msl' || !e || e.fac !== 'mid' || e.kind !== 'fighter' || e.dead || e.simOut || e.sim) return f.apply(this, arguments);
    const s = e.sh; e.sh = 0; const was = hurtCls; hurtCls = 'ram'; if (by === 'player') ARM.tally.out.ex++; try { f.call(this, e, e.hlMax * CL.mslHull, by, at); } finally { hurtCls = was; } if (!e.dead) armSurge(e, s, e.shMax); }; }
// each raider with a missile on it: it sees the missile inside CL.notice, breaks across its path, and a regular or veteran drops a decoy, once per missile
{ const f = updateHomers; updateHomers = function (dt) { for (const h of homers) { const e = h.tgt; if (!e || h.kind !== 'msl' || e.fac !== 'mid' || e.kind !== 'fighter' || !clLive(e) || e.drone || h.seen) continue; const to = _cl1.copy(h.p).sub(e.obj.position), d = to.length(); if (h.d0 == null) h.d0 = d; if (d > CL.notice) continue; h.seen = true;
      const xp = raiderXp(e), D = CL.decoy(xp); if (e.decoys == null) e.decoys = D.n; if (xp < 0.4) continue;   /* a rookie never looks behind him */
      const r = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5); to.normalize(); r.addScaledVector(to, -r.dot(to)).normalize(); e.evade = { dir: r, end: clockT + CL.breakT }; clDrop(e);
      if (e.decoys > 0) { e.decoys--; const o = { obj: { position: e.obj.position.clone(), visible: true }, vel: e.vel.clone().multiplyScalar(0.4), r: 6, decoy: true, dead: false, from: e.contact ? e.contact.name : 'raider', end: clockT + CL.decoyLife }; CL_DEC.push(o); flash(o.obj.position, 14, 0xffe6b0, 1.4);
        const p = D.p * (h.d0 < CL.closeShot ? CL.closeK : 1), took = Math.random() < p; if (took) { h.tgt = o; CL.n.decoyed++; } if (h.owner === 'player') { say(known(e.contact || { name: 'Raider' }).name + ' breaking, decoy out'); log('MISSILE: ' + o.from + ' broke and dropped a decoy, missile ' + (took ? 'took it' : 'stayed on')); } }
      else if (h.owner === 'player') log('MISSILE: ' + (e.contact ? e.contact.name : 'raider') + ' broke, no decoy left'); }
    for (let i = CL_DEC.length - 1; i >= 0; i--) { const o = CL_DEC[i]; if (o.dead || clockT > o.end) { o.dead = true; CL_DEC.splice(i, 1); continue; } o.obj.position.addScaledVector(o.vel, dt); if (Math.random() < dt * 25) spark(o.obj.position, 3, 16, 0xffe0a0, 0.6); }
    f.apply(this, arguments); }; }
const CL_DEC = [];
function clEvade(e, dt) { const v = e.evade; if (!v) return false; if (clockT > v.end) { e.evade = null; return false; } e.calm = false; flyFighter(e, dt, v.dir, FIGHTER.max); fighterAvoid(e, dt); return true; }

// ----- 4. pay -----
// yours pay the full bounty (12_zzzzzzzzzzshop.js). A raider somebody else finishes pays you the part you did, and a pod on a dead raider goes back to the hauler.
{ const f = kill; kill = function (e, by) { const was = !e.dead, r = f.apply(this, arguments); if (!was || e.fac !== 'mid') return r; clDrop(e);
    if (e.cargo) { e.cargo.m.visible = false; e.cargo = null; raid.back = (raid.back || 0) + 1; log('RAID: pod recovered from ' + e.contact.name); }
    if (by !== 'player' && e.raider && e.byPlayer > 0) { const n = Math.max(CL.shareMin, Math.round(SHOP.pay.raider * Math.min(1, e.byPlayer / (e.hlMax + e.shMax)) / 10) * 10); CL.n.share += n; SHOP.earned.bounty += n; shopCredit(n, 'share, ' + e.contact.name); } return r; }; }
{ const f = log; log = function (m) { if (m === 'session ended' || /^flight ended from the cockpit/.test(String(m))) { const N = CL.n; f('RAIDS: ' + N.raids + ' this flight, pods lost ' + N.lost + ', saved ' + N.saved + ', bounty shares ' + N.share + ' credits, missiles decoyed ' + N.decoyed); } return f(m); }; }
if (Q.has('debug')) window.__cl = { CL, raid, plan: () => raidPlan() };
