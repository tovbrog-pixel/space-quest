// ---------- flight: the player's flight model, collisions, cruise and the trade lane ----------
// Collision damage. Below 3 m/s you only bump. Above that, damage rises with the speed you hit at: about 150 at 20 m/s (a quarter of your shield),
// 650 at 60 m/s (shield gone, armour scratched) and 1,450 at 125 m/s, which is the whole ship. share scales it for what you hit.
const crashDmg = v => Math.max(0, v - 6) * (10 + v * 0.02);
function crash(v, at, share, what) { const dmg = crashDmg(v) * share; if (dmg <= 0) return; playerHurt(dmg, at); buzz(clamp(v / 60, 0.3, 1), 180, true);
  if (!S.dead) say('Collision' + (what ? ' with ' + what : '') + ' at ' + Math.round(v) + ' m/s. ' + (S.shield > 0.02 ? 'Shield ' + Math.round(S.shield * 100) + '%' : 'Shield down, armour ' + Math.round(S.armor * 100) + '%')); }
function toggleCruise() { if (S.lane) return; S.cruiseOn = !S.cruiseOn; say(S.cruiseOn ? 'Cruise engine spooling' : 'Cruise off'); sound.cue(S.cruiseOn ? 'spool' : 'thunk'); }
// ----- flight -----
const _f = new THREE.Vector3(), _u = new THREE.Vector3(), _r = new THREE.Vector3(), _w = new THREE.Vector3(), _sp = new THREE.Vector3();
const input = { pitch: 0, roll: 0, yaw: 0 }, FOLLOW_SIGN = [1, 1];
let collideT = 0, laneMsg = 0, zoneT = 0;
function flight(dt) {
  const vr = renderer.xr.isPresenting; const inp = { pitch: 0, roll: 0, yaw: 0 }; let thrD = 0, thrAbs = null, boost = false;
  const k = (a, b) => (keys[a] ? 1 : 0) - (keys[b] ? 1 : 0);
  inp.pitch = k('ArrowDown', 'ArrowUp'); inp.yaw = k('ArrowRight', 'ArrowLeft'); inp.roll = k('KeyD', 'KeyA'); thrD = k('KeyW', 'KeyS'); boost = !!keys.Tab; let fire = !!keys.Space || mouseFire;
  if (mouseFlight && !freeLook && mouse.in && !vr && !extView) { const dz = v => Math.abs(v) < 0.05 ? 0 : (v - Math.sign(v) * 0.05) / 0.95; inp.pitch += clamp(-dz(mouse.y) * 1.6, -1, 1); inp.yaw += clamp(dz(mouse.x) * 1.6, -1, 1); }
  const pad = readPad(); if (pad) { inp.pitch += pad.pitch; inp.roll += pad.roll; inp.yaw += pad.yaw; thrD += pad.thrD; boost ||= pad.boost; fire ||= pad.fire; }
  const x = vr ? readXR(dt) : null; if (x) { inp.pitch += x.pitch; inp.roll += x.roll; inp.yaw += x.yaw; thrD += x.thrD; thrAbs = x.thrAbs; boost ||= x.boost; fire ||= x.fire; }
  playerFire(dt, fire && !paused);
  if (S.match && S.follow && target && target === S.matchT) { const ap = followSteer(dt); if (ap === 'atmo') { S.match = false; S.thr = 0; say('Intercept off: ' + known(target).name + ' is entering the atmosphere. Your Gidon stays in space.'); } else if (ap) { /* the autopilot moves the stick like a calm pilot: three quarters of full travel at most, and it takes a quarter second to get there */ const sl = dt * (S.apSlew || 4), cp = S.apCap || 0.75; S.apP += clamp(clamp(ap.pitch, -cp, cp) - S.apP, -sl, sl); S.apY += clamp(clamp(ap.yaw, -cp, cp) - S.apY, -sl, sl); inp.pitch = S.apP * FOLLOW_SIGN[0]; inp.yaw = S.apY * FOLLOW_SIGN[1]; inp.roll = 0; } else { S.match = false; say('Intercept off: target lost'); } }
  for (const a of ['pitch', 'roll', 'yaw']) { inp[a] = clamp(inp[a], -1, 1); input[a] += (inp[a] - input[a]) * Math.min(1, dt * 8); }
  S.thr = thrAbs !== null ? thrAbs : clamp(S.thr + thrD * dt * 0.45, 0, 1);
  // match speed: hold the throttle at the target's speed until the pilot moves the throttle, drops the target or goes to cruise
  if (S.match) { if (thrD !== 0 || thrAbs !== null || !target || target !== S.matchT || S.cruiseOn || S.lane) { S.match = false; say('Intercept off'); }
    else { const e = target.ent || target.obj.userData.ent, v = S.follow ? S.followSpd : e && e.vel ? e.vel.length() : 0; S.thr = clamp(v / 260, 0, 1); if (v > 262 && S.boost > 0.05 && S.vel.length() < v - 8) boost = true;   /* boost only until the wanted speed is reached. It used to stay lit for any speed over 262, which sent the ship in at 500 m/s whatever the autopilot asked for and carried it through the slot. */ } }
  S.boosting = boost && S.boost > 0.02 && !S.lane && !S.cruiseOn; S.boost = clamp(S.boost + (S.boosting ? -dt / 7 : dt / 14), 0, 1);
  _f.set(0, 0, -1).applyQuaternion(S.q); _u.set(0, 1, 0).applyQuaternion(S.q); _r.set(1, 0, 0).applyQuaternion(S.q);
  if (S.lane) { S.assist = true; // carried along the lane
    S.lane.t += dt; const sp = Math.min(3000, S.spd + dt * 600); S.spd = sp; _qq.setFromUnitVectors(FWD, LANE_D); S.q.slerp(_qq, 1 - Math.exp(-dt * 2.5));
    S.vel.copy(LANE_D).multiplyScalar(sp); S.pos.addScaledVector(S.vel, dt);
    const along = S.pos.clone().sub(LANE_S).dot(LANE_D); _sp.copy(LANE_S).addScaledVector(LANE_D, along); S.pos.lerp(_sp, 1 - Math.exp(-dt * 1.5));
    if (along > LANE_LEN * 0.97) { S.lane = null; S.spd = 400; say('Lane exit. Gilad below.'); radioId('laneOut'); sound.cue('laneOut'); }
    return; }
  const rateP = 1.15, rateY = 0.55, rateR = 2.3, cruiseLimit = S.cruise > 0.5 ? 0.35 : 1;
  _w.set(input.pitch * rateP * cruiseLimit, -input.yaw * rateY * cruiseLimit, -input.roll * rateR * cruiseLimit);
  S.w.lerp(_w, 1 - Math.exp(-dt * 5));
  _qq.setFromEuler(new THREE.Euler(S.w.x * dt, S.w.y * dt, S.w.z * dt, 'XYZ')); S.q.multiply(_qq).normalize();
  S.cruise = clamp(S.cruise + (S.cruiseOn ? dt / 3 : -dt / 1.5), 0, 1);
  const tgt = S.cruise > 0.999 ? 1400 : S.boosting ? 520 : S.thr * 260;
  const acc = S.cruise > 0.999 ? 500 : S.boosting ? 120 : 70;
  _f.set(0, 0, -1).applyQuaternion(S.q);
  // Flight assist. ON (the default): a flight computer fires thrusters so the ship flies where its nose points, like an aircraft. Everything else in the game assumes this.
  // OFF: Newton. Your velocity stays as it is until you thrust. The throttle is thrust along the nose and nothing else; turning the nose does not turn your path.
  // To slow down, point back along your path and burn. A 700 m/s limit stands in for the fuel you do not have to manage.
  // The autopilot, cruise, the lane and docking all need the computer, so each of them switches assist back on.
  if (!S.assist && (S.match || S.cruiseOn || S.cruise > 0.01 || BAY.phase || S.docked)) { S.assist = true; say('Flight assist on'); }
  if (!S.assist) { S.vel.addScaledVector(_f, (S.boosting ? 120 : S.thr * 70) * dt); const v = S.vel.length(); if (v > ASSIST_CAP) S.vel.multiplyScalar(ASSIST_CAP / v); S.spd = Math.max(0, S.vel.dot(_f)); }
  else { S.spd += clamp(tgt - S.spd, -acc * dt * 1.4, acc * dt); S.vel.lerp(_f.multiplyScalar(S.spd), 1 - Math.exp(-dt * 2.2)); }     // flight model 2: mostly aircraft, a little drift
  S.pos.addScaledVector(S.vel, dt);
  // enter the lane through gate one, nose along the lane
  const rel = S.pos.clone().sub(LANE_S), ax = rel.dot(LANE_D), radial = rel.clone().addScaledVector(LANE_D, -ax).length();
  if (Math.abs(ax) < 60 && radial < 140 && S.vel.dot(LANE_D) > S.vel.length() * 0.6 && S.vel.length() > 20) { S.lane = { t: 0 }; S.cruiseOn = false; say('Lane engaged. Hands off; the lane flies you.'); sound.cue('laneIn');
    radioId('laneIn'); }
  // collisions
  collideT -= dt; for (const so of SOLIDS) { if (!so.o.visible) continue; if (so.o === station && (S.docked || BAY.phase)) continue; /* on the pad the bay has you */ const lp = so.o.worldToLocal(S.pos.clone().add(world.position)); const d = so.sd(lp);
    if (d < 12) { const e = 2; const g = new THREE.Vector3(so.sd(lp.clone().add(new THREE.Vector3(e, 0, 0))) - so.sd(lp.clone().add(new THREE.Vector3(-e, 0, 0))),
        so.sd(lp.clone().add(new THREE.Vector3(0, e, 0))) - so.sd(lp.clone().add(new THREE.Vector3(0, -e, 0))), so.sd(lp.clone().add(new THREE.Vector3(0, 0, e))) - so.sd(lp.clone().add(new THREE.Vector3(0, 0, -e)))).normalize();
      g.transformDirection(so.o.matrixWorld); S.pos.addScaledVector(g, 12 - d); const vn = S.vel.dot(g); if (vn < 0) S.vel.addScaledVector(g, -vn * 1.4); S.spd *= 0.5;
      if (vn < -3) crash(-vn, S.pos.clone().addScaledVector(g, -10), 1);   // damage grows with how hard you hit: see crash()
      if (collideT < 0) { sound.cue('bump'); collideT = 2; if (so.o === station && !(callT.bump > clockT)) { callT.bump = clockT + 60; radioId('bump'); } } } }
  // ship to ship: every craft is a ball of its own radius. Both take damage by closing speed; the lighter one takes more of it and is thrown further.
  if (!S.docked && !S.dead) for (const e of ENTS) { if (e.dead || e.down || e.gone || !e.obj.visible || e.kind === 'station' || e.kind === 'capital') continue; const n = _sp.copy(S.pos).sub(e.obj.position), d = n.length(), R = e.r + 7; if (d >= R || d < 0.01) continue;
    n.divideScalar(d); const big = e.kind === 'fighter' || e.kind === 'shuttle' ? 0.5 : 1, vr = _w.copy(S.vel).sub(e.vel || _w.set(0, 0, 0)).dot(n); S.pos.addScaledVector(n, (R - d) * big); if (big < 1) e.obj.position.addScaledVector(n, -(R - d) * 0.5);
    if (vr < 0) { S.vel.addScaledVector(n, -vr * (0.6 + big * 0.8)); if (big < 1 && e.vel) e.vel.addScaledVector(n, vr * 0.7); S.spd = S.vel.length();
      if (vr < -3) { const at = S.pos.clone().addScaledVector(n, -7); crash(-vr, at, big * 2, known(e.contact || { name: 'a ship' }).name); if (big < 1) hurt(e, crashDmg(-vr), 'collision', at); else if (e.hl) hurt(e, crashDmg(-vr) * 0.3, 'collision', at); sound.cue('bump'); } } }
  const pd = S.pos.distanceTo(PC) - PR; if (pd < 4000) { const n = S.pos.clone().sub(PC).normalize(); S.pos.copy(PC).addScaledVector(n, PR + 4000); const vn = S.vel.dot(n); if (vn < 0) S.vel.addScaledVector(n, -vn); if (collideT < 0) { say('Atmosphere warning. Pull up.'); collideT = 3; } }
  S.shield = Math.min(1, S.shield + dt * 0.02);
  // traffic zone call when you fly in close
  zoneT -= dt; if (zoneT < 0 && sdStation(station.worldToLocal(S.pos.clone().add(world.position))) < 220 && S.spd > 60) { zoneT = 40; radioId('zone'); }
}
