// ---------- traffic: freighters and their routes ----------
// ----- traffic -----
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _qq = new THREE.Quaternion(), FWD = new THREE.Vector3(0, 0, -1), UPV = new THREE.Vector3(0, 1, 0);
// NPC flight: a ship turns at a limited rate that builds up and eases off, changes speed with limited acceleration and jerk,
// banks into turns and always moves along its nose (negative speed backs it up). Nothing snaps.
const FR = { rate: 0.065, angAcc: 0.022, acc: 5 };     // freighter: about 3.7 deg/s at most, 5 m/s2 outside the lane
const _nf = new THREE.Vector3(), _nu = new THREE.Vector3(), _ax = new THREE.Vector3(), _wd = new THREE.Vector3(), _ud = new THREE.Vector3(), _dq = new THREE.Quaternion();
function fly(F, dt, want, spdWant, accMax = FR.acc) {
  _nf.copy(FWD).applyQuaternion(F.q); _nu.copy(UPV).applyQuaternion(F.q);
  _ax.crossVectors(_nf, want); let sn = _ax.length(); const cs = _nf.dot(want); if (sn < 1e-6) { if (cs > 0) _ax.set(0, 0, 0); else { _ax.copy(_nu); sn = 1; } }
  const ang = Math.atan2(sn, cs); _wd.copy(_ax).normalize().multiplyScalar(Math.min(FR.rate, Math.sqrt(2 * FR.angAcc * ang) * 0.9));
  // bank into the turn, level out after it
  const yawRate = F.w.dot(_nu), bank = clamp(-yawRate * 5, -0.32, 0.32);
  _ud.copy(UPV).addScaledVector(_nf, -_nf.dot(UPV)).normalize().applyAxisAngle(_nf, bank);
  const rollErr = Math.atan2(_a.crossVectors(_nu, _ud).dot(_nf), _nu.dot(_ud)); _wd.addScaledVector(_nf, clamp(rollErr * 0.3, -0.035, 0.035));
  _a.copy(_wd).sub(F.w); const step = FR.angAcc * dt; if (_a.length() > step) _a.setLength(step); F.w.add(_a);
  const wl = F.w.length(); if (wl > 1e-7) { _dq.setFromAxisAngle(_a.copy(F.w).divideScalar(wl), wl * dt); F.q.premultiply(_dq).normalize(); }
  const accWant = clamp((spdWant - F.spd) * 0.4, -accMax, accMax), jerk = accMax * 0.6 * dt;
  F.acc += clamp(accWant - F.acc, -jerk, jerk); const before = F.spd - spdWant; F.spd += F.acc * dt; if (before * (F.spd - spdWant) < 0) { F.spd = spdWant; F.acc = 0; }
  F.vel.copy(_nf).multiplyScalar(F.spd); F.pos.addScaledVector(F.vel, dt); return ang; }
const toward = (F, p) => _b.copy(p).sub(F.pos).normalize().clone();
const arriveSpd = (d, cruise, decel) => Math.min(cruise, Math.sqrt(2 * decel * Math.max(0, d)) * 0.85);
const LANE_A = LANE_S.clone().addScaledVector(LANE_D, -1800);                 // line-up point behind gate one
function updateTraffic(dt) {
  for (const F of freighters) { F.t -= dt; const o = F.obj;
    switch (F.state) {
      case 'docked': F.vel.set(0, 0, 0); F.w.set(0, 0, 0); F.spd = F.acc = 0;
        if (F.t < 0) { F.state = 'request'; F.t = 9; radioId(F.num + '_depReq'); radioId(F.num + '_depOk'); radioId(F.num + '_depAck'); } break;
      case 'request': if (F.t < 0) F.state = 'depart'; break;
      case 'depart': { const d = F.pos.distanceTo(F.out), ang = fly(F, dt, toward(F, F.out), arriveSpd(d, 60, 0.8) + 20, FR.acc); if (d < 150) F.state = 'toLane'; break; }
      case 'toLane': { const d = F.pos.distanceTo(LANE_A), ang = fly(F, dt, toward(F, LANE_A), Math.max(30, arriveSpd(d, 170, 1.5) * Math.max(0.2, Math.cos(F.ang || 0)))); F.ang = ang; if (d < 260) F.state = 'lineUp'; break; }
      case 'lineUp': { fly(F, dt, toward(F, LANE_S), 170); if (_a.copy(F.pos).sub(LANE_S).dot(LANE_D) > -60) { F.state = 'laneOut'; radioId(F.num + '_lane'); } break; }
      case 'laneOut': { const along = _a.copy(F.pos).sub(LANE_S).dot(LANE_D); const onLine = LANE_S.clone().addScaledVector(LANE_D, along + 400);
        fly(F, dt, toward(F, onLine), 3000, 320);
        if (along > 30000) { F.state = 'away'; F.t = 50 + srnd() * 40; o.visible = false; } break; }
      case 'away': if (F.t < 0) { F.state = 'laneIn'; o.visible = true; F.pos.copy(LANE_S).addScaledVector(LANE_D, 30000); F.q.setFromUnitVectors(FWD, LANE_D.clone().negate());
        F.spd = 3000; F.acc = 0; F.w.set(0, 0, 0); } break;
      case 'laneIn': { const d = F.pos.distanceTo(LANE_S); const onLine = LANE_S.clone().addScaledVector(LANE_D, Math.max(0, d - 400));
        fly(F, dt, toward(F, onLine), clamp(d * 0.12, 140, 3000), 450);
        if (d < 1500) { F.state = 'arrive'; F.acc = clamp(F.acc, -FR.acc, FR.acc); radioId(F.num + '_arrReq'); radioId(F.num + '_arrOk'); radioId(F.num + '_arrAck'); } break; }
      case 'arrive': { const d = F.pos.distanceTo(F.out), ang = fly(F, dt, toward(F, F.out), Math.max(4, arriveSpd(d, 140, 1.2) * Math.max(0.15, Math.cos(F.ang || 0)))); F.ang = ang;
        if (d < 150) F.state = 'turn'; break; }
      case 'turn': { const ang = fly(F, dt, F.out.clone().sub(F.berth).normalize(), 0, 1.2);        // stop off the berth and pivot to face out
        if (ang < 0.03 && F.w.length() < 0.004 && Math.abs(F.spd) < 0.6) F.state = 'final'; break; }
      case 'final': { const d = F.pos.distanceTo(F.berth);                                              // back in, nose pointed away from the berth
        fly(F, dt, F.pos.clone().sub(F.berth).normalize(), -Math.min(12, Math.sqrt(0.8 * d) * 0.8), 0.8);
        if (d < 2.5) { F.state = 'docked'; F.t = 45 + srnd() * 40; radioId(F.num + '_dock'); } break; } }
    o.position.copy(F.pos); o.quaternion.copy(F.q);
    const thrust = Math.abs(F.acc) > 0.2 || Math.abs(F.spd) > 30 ? 1 : 0.15; for (const gl of o.userData.glows) gl.material.opacity += ((0.25 + 0.7 * thrust) - gl.material.opacity) * Math.min(1, dt * 2); }
  // the Kinor patrol is flown by the fighter AI in 11_war.js
}
const ctlFor = F => F.num === 72 ? 'ctlB' : 'ctlA';
