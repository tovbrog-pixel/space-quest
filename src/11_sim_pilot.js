// ---------- the intercept autopilot: joining, following, stern conversion and hull avoidance ----------
// Intercept: the autopilot turns you onto your target, speeds up to reach it, then falls in behind it and holds you there.
// It works on anything you can target. Move the throttle, drop the target or press the control again to break off.
function toggleMatch() { if (S.match) { S.match = false; say('Intercept off'); return; } if (!target) { say('Intercept needs a target'); return; }
  S.follow = true; S.fT = null; S.avA = null; S.avT = null; S.avOn = -99; S.apP = 0; S.apY = 0; S.fHold = false; S.fBest = 1e9; S.fBestT = clockT; S.conv = null; S.convDone = null; S.match = true; S.matchT = target; S.cruiseOn = false; sound.cue('lock'); say('Intercepting ' + known(target).name + '. Move the throttle to break off.'); }
// step through the friendly fighters on the scope: the station patrol and the flights from Yehoshua and Yoav
function nextFriendly() { const L = CONTACTS.filter(c => c.kind === 'F' && c.ent && c.ent.fac === 'isr' && !c.ent.dead && !c.ent.gone && c.obj.visible);
  if (!L.length) { say('No friendly fighters on the scope'); return; } target = L[(L.indexOf(target) + 1) % L.length]; sound.cue('lock'); say('Target: ' + known(target).name + '. Intercept to follow.'); lockCalls(); }
// follow: with a friendly fighter matched, the autopilot flies you into trail, 70 m behind it and 25 m to its right, and holds you there
const _ga = new THREE.Vector3(), _gb = new THREE.Vector3(), _gc = new THREE.Vector3(), _gd = new THREE.Vector3(), _gq = new THREE.Quaternion();
// The intercept autopilot looks ahead along its course. Where a hull lies in the way it turns along the surface and slows down, so it flies round
// stations and ships to reach a target on the far side. aim is the wanted direction (world frame) and is changed in place; dGoal is the distance left to run.
const _ah = new THREE.Vector3(), _ag = new THREE.Vector3(), _al = new THREE.Vector3(), _at = new THREE.Vector3(), _af = new THREE.Vector3();
// clearance from one obstacle at a point in your own frame; null stands for the planet, which you keep 5.5 km above (1.5 km over where the atmosphere stops you)
function hullSd(so, p) { return so ? so.sd(so.o.worldToLocal(_al.copy(p).add(world.position))) : p.distanceTo(PC) - PR - 5500; }
// The joining point is never left inside a hull's keep-out zone. A target that hugs a structure (a freighter leaving its dock, a shuttle on a pad) gets you a point
// 150 m clear of that structure, abeam of where you would have sat; you wait there and close up once the target flies clear. Returns true if the point moved.
const _hn1 = new THREE.Vector3(), _hn2 = new THREE.Vector3();
function hullN(so, p, out) { const e = 6, f = (x, y, z) => hullSd(so, _hn2.set(p.x + x, p.y + y, p.z + z)); out.set(f(e, 0, 0) - f(-e, 0, 0), f(0, e, 0) - f(0, -e, 0), f(0, 0, e) - f(0, 0, -e)); return out.lengthSq() > 1e-9 ? out.normalize() : null; }
function goalClear(p) { let moved = false; for (let it = 0; it < 2; it++) for (const so of SOLIDS) { if (!so.o.visible || (target && so.o === target.obj) || (so.o === station && (S.docked || BAY.phase))) continue;
    const sd = hullSd(so, p); if (sd < 150 && hullN(so, p, _hn1)) { p.addScaledVector(_hn1, 150 - sd); moved = true; } } return moved; }
/* How it steers, and why it no longer thrashes:
   1. It takes the FIRST place along the course that comes too close to a hull, so the surface it reads is the near side. The old code took the deepest point, where the surface direction is unreliable.
   2. It slides along that surface toward the goal. Head-on, where no side is better, it picks one side and keeps it.
   3. The turn-away grows gradually with nearness; the old code switched fully on at a threshold and fully off just past it.
   4. The commanded course is eased over about half a second while a hull is near, so the nose swings and never snaps. */
const HM = { so: null, L: 0, sd: 0 };
// the first place along a course that comes within 'keep' of a hull (the margin widens with distance); null when the way is clear
function hullMarch(aim, dGoal, keep, look) { const N = 8; let hL = 1e9, found = false;
  for (let i = 0; i <= SOLIDS.length; i++) { const so = SOLIDS[i] || null; if (so) { if (!so.o.visible) continue; if (so.o === station && (S.docked || BAY.phase)) continue; if (target && so.o === target.obj) continue; /* the ship you are joining is no obstacle: your slot beside it sets that distance */ }
    const reach = so ? look : look * 2;
    for (let k = 0; k <= N; k++) { const L = reach * k / N; if (L > dGoal || L >= hL) break; const sd = hullSd(so, _ah.copy(S.pos).addScaledVector(aim, L)); if (sd < keep + L * 0.12) { HM.so = so; HM.L = hL = L; HM.sd = sd - L * 0.12; found = true; break; } } }
  return found ? HM : null; }
function avoidHulls(aim, dGoal, dt) { const look = clamp(S.vel.length() * 6, 300, 1800), keep = Math.min(140, dGoal * 0.5), m = hullMarch(aim, dGoal, keep, look); let found = !!m; const hit = m && m.so, hL = m ? m.L : 1e9, hSd = m ? m.sd : 1e9;
  S.followClr = found ? hSd : 1e9;
  if (found) { _ah.copy(S.pos).addScaledVector(aim, hL); const e = 6, f = (x, y, z) => hullSd(hit, _at.set(_ah.x + x, _ah.y + y, _ah.z + z)), n = _ag.set(f(e, 0, 0) - f(-e, 0, 0), f(0, e, 0) - f(0, -e, 0), f(0, 0, e) - f(0, 0, -e));
    if (n.lengthSq() < 1e-9) found = false; else { n.normalize(); const sd0 = hullSd(hit, S.pos), into = aim.dot(n), t = _at.copy(aim); if (into < 0) t.addScaledVector(n, -into);   // the course with the part that runs into the hull taken out
      if (t.length() < 0.5) { const fb = _af;                                                                                                     // nearly head-on: keep the side already chosen, else the side you are drifting toward
        if (S.avT && clockT - S.avTt < 4) fb.copy(S.avT); else if (S.vel.lengthSq() > 100) fb.copy(S.vel).normalize(); else fb.set(1, 0, 0).applyQuaternion(S.q);
        fb.addScaledVector(n, -fb.dot(n)); if (fb.lengthSq() < 0.02) { fb.set(0, 1, 0).applyQuaternion(S.q).cross(n); if (fb.lengthSq() < 0.02) fb.set(1, 0, 0).applyQuaternion(S.q).cross(n); }
        t.addScaledVector(fb.normalize(), 0.7); }
      t.normalize(); (S.avT ||= new THREE.Vector3()).copy(t); S.avTt = clockT;
      t.addScaledVector(n, clamp((keep - sd0) / keep, 0, 1) * 0.9 + 0.12).normalize();                                                           // lean away from the hull, harder the closer you are to it
      let w = clamp(1.2 - hL / look, 0.2, 1); w = w * w * (3 - 2 * w); _af.copy(aim).lerp(t, w); aim.copy(_af.lengthSq() < 0.05 ? t : _af).normalize();
      S.followSpd = Math.min(S.followSpd, 40 + hL * 0.35 + Math.max(0, sd0) * 0.5); } }
  /* Nose guard. The ship flies where its nose points, which during a turn is somewhere else than the course it wants. Starting an intercept while parked beside a hull,
     the old speed floor of 80 m/s drove the ship into the wall before the nose came round. Now speed is held by what lies along the nose: a crawl until the nose is clear. */
  { const nose = _af.set(0, 0, -1).applyQuaternion(S.q), g = hullMarch(nose, 1e9, 70, Math.max(450, S.vel.length() * 5));
    if (g) { const gL = g.L, gso = g.so; let cap = 14 + gL * 0.3; if (gL === 0) { const n = hullN(gso, S.pos, _hn1); cap = n && n.dot(nose) > 0.25 ? 14 + hullSd(gso, S.pos) * 1.2 + 60 * n.dot(nose) : 12; }
      S.followSpd = Math.min(S.followSpd, Math.max(10, cap)); S.avOn = clockT; S.followClr = Math.min(S.followClr, g.sd); } }
  if (found) S.avOn = clockT; if (!S.avA) S.avA = aim.clone();
  if (clockT - (S.avOn ?? -99) < 2.5 && dt > 0) { S.avA.lerp(aim, Math.min(1, dt * 2.5)); if (S.avA.lengthSq() < 1e-4) S.avA.copy(aim); S.avA.normalize(); aim.copy(S.avA); } else S.avA.copy(aim); }
const _gt = new THREE.Vector3(), _gv = new THREE.Vector3(), _gq2 = new THREE.Quaternion(), _gup = new THREE.Vector3(0, 1, 0);
// Stuck check. Some places cannot be reached by sliding along a hull: a target inside the bay, or behind the ring and its spokes. If the autopilot has been steering
// round a structure for 6 seconds without getting closer, it stops the ship, keeps the nose on the target and waits. It goes again when the straight line to the target is clear
// or the target has moved 250 m. A stopped ship beats one circling beside a station.
function followSteer(dt) { const o = target.obj;
  if (S.fHold) { if (!o.visible) return null; const tp = world.worldToLocal(worldPos(o, _gt)); if (tp.distanceTo(PC) < PR + 5200) return 'atmo'; const dir = _gd.copy(tp).sub(S.pos), d = dir.length(); dir.normalize(); S.followSpd = 0; S.followD = d; S.followClr = 1e9;
    if (clockT - S.fHoldT > 4 && (!hullMarch(dir, d, 60, Math.min(d, 1800)) || Math.abs(d - S.fHoldD) > 250 || clockT - S.fHoldT > 25)) {   /* and it tries again every 25 seconds regardless */ S.fHold = false; S.fBest = 1e9; S.fBestT = clockT; S.avA = null; S.avOn = -99; say('Intercept resuming: the way to ' + known(target).name + ' is clear'); }
    dir.applyQuaternion(_gq.copy(S.q).invert()); return { yaw: clamp(dir.z > 0 ? Math.sign(dir.x || 1) : dir.x * 3, -1, 1), pitch: clamp(dir.y * 3, -1, 1), roll: 0 }; }
  const r = followSteer0(dt); if (!r || r === 'atmo') return r;
  if (!(clockT - S.avOn < 1.5)) { S.fBest = S.followD; S.fBestT = clockT; } else if (S.followD < (S.fBest ?? 1e9) * 0.93) { S.fBest = S.followD; S.fBestT = clockT; }
  else if (S.followD > 900) S.fBestT = clockT;   /* far out, slow progress is normal: the ship may be easing its nose clear of a hull. Only circling close to the goal counts as stuck. */
  else if (clockT - (S.fBestT ?? clockT) > 6) { S.fHold = true; S.fHoldT = clockT; S.fHoldD = world.worldToLocal(worldPos(o, _gt)).distanceTo(S.pos); say('Intercept holding: a structure is in the way of ' + known(target).name + '. It resumes when the way is clear.'); }
  return r; }
// Stern conversion. Told to join a target that is coming toward you, a pilot does not stop and wait for it. He turns off its line to open about two turn radii of sideways room,
// keeps his speed as it comes down the other side, starts his turn a little before it passes, and rolls out behind it. Three phases here: 'offset' flies to the point
// abeam the target's track where the turn must start; 'turn' hands over to the ordinary joining logic with a floor under the speed so the turn stays wide and brisk.
const _sc1 = new THREE.Vector3(), _sc2 = new THREE.Vector3(), _sc3 = new THREE.Vector3(), _sc4 = new THREE.Vector3(), CONV_W = 0.9;   /* CONV_W: the autopilot's turn rate in radians a second */
function convSide(tp, tf, lat, latD, off, lead) { const up = _sc3.set(0, 1, 0).applyQuaternion(S.q), a = new THREE.Vector3().crossVectors(tf, up); if (a.lengthSq() < 0.01) a.crossVectors(tf, _sc4.set(1, 0, 0)); a.normalize(); const b = new THREE.Vector3().crossVectors(tf, a).normalize();
  const cands = [a, a.clone().negate(), b, b.clone().negate()]; if (latD > 60) cands.unshift(lat.clone().divideScalar(latD)); let best = cands[0], bs = -1e9;
  cands.forEach((c, i) => { const Q = _sc4.copy(tp).addScaledVector(c, off).addScaledVector(tf, lead); let clr = 3000; for (let k = 0; k <= SOLIDS.length; k++) { const so = SOLIDS[k] || null; if (so && (!so.o.visible || (target && so.o === target.obj))) continue; clr = Math.min(clr, hullSd(so, Q)); }
    const sc = clr + (latD > 60 && i === 0 ? 400 : 0); if (sc > bs) { bs = sc; best = c; } }); return best.clone(); }   // the side you already lean toward, unless a hull or the planet crowds it
function sternConv(tp, tf, v, dt) { const turnSpd = Math.max(v, 150), R = turnSpd / CONV_W, off = 2 * R, tT = Math.PI / CONV_W, lead = Math.max(0, v * tT - 150);
  const rel = _sc1.copy(S.pos).sub(tp), ahead = rel.dot(tf), lat = _sc2.copy(rel).addScaledVector(tf, -ahead), latD = lat.length(); let c = S.conv; if (c && c.t !== target) c = S.conv = null;
  if (!c) { if ((S.convDone === target && clockT - S.convT < 25) || v < 30 || ahead < Math.max(lead + 250, 450) || ahead < latD * 0.7) return null;   // only from the target's front quarter, and only if it is moving
    c = S.conv = { t: target, side: convSide(tp, tf, lat, latD, off, lead), phase: 'offset', spd: turnSpd }; say('Intercept: ' + known(target).name + ' is closing. Offsetting to come round behind it.'); }
  c.spd = turnSpd; c.side.addScaledVector(tf, -c.side.dot(tf)); if (c.side.lengthSq() < 1e-4) c.side.copy(convSide(tp, tf, lat, latD, off, lead)); c.side.normalize();
  if (c.phase === 'offset') { if (ahead <= lead + 20) { c.phase = 'turn'; c.t0 = clockT; return null; }
    const to = _sc3.copy(tp).addScaledVector(c.side, off).addScaledVector(tf, lead).sub(S.pos), d = to.length(); S.followD = rel.length(); S.followSpd = Math.max(turnSpd, d > 2500 ? 260 : 220);
    const aim = _gd.copy(to).normalize(); avoidHulls(aim, d, dt); aim.applyQuaternion(_gq.copy(S.q).invert()); return { yaw: clamp(aim.z > 0 ? Math.sign(aim.x || 1) : aim.x * 3, -1, 1), pitch: clamp(aim.y * 3, -1, 1), roll: 0 }; }
  const nose = _sc3.set(0, 0, -1).applyQuaternion(S.q); if (clockT - c.t0 > tT * 2.2 || (ahead < -40 && nose.dot(tf) > 0.75)) { S.conv = null; S.convDone = target; S.convT = clockT; }   // rolled out behind it: the conversion is done
  return null; }
function followSteer0(dt) { const o = target.obj, e = target.ent || o.userData.ent; if (!o.visible) return null;
  const tp = world.worldToLocal(worldPos(o, _gt)); if (tp.distanceTo(PC) < PR + 5200) return 'atmo';   // it is going down to the planet, and you cannot follow                                             // where the target is, in the same frame as your own position
  // its velocity, measured from how it moves: works for every kind of craft, and for things that do not move at all
  if (S.fT !== target) { S.fT = target; S.fP = tp.clone(); S.fV = (e && e.vel ? e.vel.clone() : new THREE.Vector3()); }
  else if (dt > 0) { _gv.copy(tp).sub(S.fP).divideScalar(dt); if (_gv.length() < 3000) S.fV.lerp(_gv, Math.min(1, dt * 3)); S.fP.copy(tp); }
  const v = S.fV.length(), moving = v > 4, r = (e && e.r) || target.r || 30, fl = e && e.flt, fighter = !!e && e.kind === 'fighter', three = fl && fl.lead === e && fl.wing && wingUp(fl.wing);
  let tf, slot;
  if (!moving) { tf = _gc.copy(tp).sub(S.pos).normalize(); const mv = goalClear(_gb.copy(tp).addScaledVector(tf, -(r + 250))), to0 = _gb.sub(S.pos), d0 = to0.length(), ahead = mv ? d0 > 40 : to0.dot(tf) > 0;   // a still target: fly to a point 250 m short of it and stop there, facing it
    S.followSpd = ahead ? clamp(d0 * 0.2, 0, 330) : 0; S.followD = ahead ? d0 : 0; const am = _gd.copy(ahead && d0 > 40 ? to0.normalize() : tf); if (ahead && d0 > 40) avoidHulls(am, d0, dt); am.applyQuaternion(_gq.copy(S.q).invert());
    return { yaw: clamp(am.z > 0 ? Math.sign(am.x || 1) : am.x * 3, -1, 1), pitch: clamp(am.y * 3, -1, 1), roll: 0 }; }
  else if (fighter) { o.getWorldQuaternion(_gq2); tf = _gc.set(0, 0, -1).applyQuaternion(_gq2); slot = _gb.copy(_ga.set(three ? -30 : 25, 6, three ? 90 : 70)).applyQuaternion(_gq2).add(tp); }   // in trail: 70 m behind and a little to the right; behind a lead with a wingman, 90 m back and a little to the left, clear of the wingman on the right
  else { tf = _gc.copy(S.fV).normalize(); slot = _gb.copy(tp).addScaledVector(tf, -(r * 2.5 + 80)).addScaledVector(_gup, r * 0.4 + 6); }  // any other craft: astern and a little above
  { const cv = sternConv(tp, tf, v, dt); if (cv) return cv; }
  goalClear(slot); const to = slot.sub(S.pos), d = to.length(), along = to.dot(tf);
  S.followSpd = moving ? clamp(v + clamp(along * 0.22, -70, d > 3000 ? 260 : 140), 0, 430) : clamp(along * 0.2, 0, 330); S.followD = d; if (S.conv && S.conv.phase === 'turn') S.followSpd = clamp(S.followSpd, S.conv.spd, S.conv.spd + 25);   /* through the turn: no slower than planned, and no sprint that would swing it wide */
  const aim = _gd; if (d > 350) aim.copy(to).normalize(); else { aim.copy(to).addScaledVector(tf, -along).multiplyScalar(0.6 / Math.max(S.vel.length(), 80)); if (aim.length() > 0.5) aim.setLength(0.5); aim.add(tf).normalize(); }   /* close in: point along the target's course plus a sideways lean that closes the gap at 0.6 of it per second. The old lean was three times as stiff and made the ship weave across the slot. */
  avoidHulls(aim, d, dt); aim.applyQuaternion(_gq.copy(S.q).invert()); const back = aim.z > 0;
  return { yaw: clamp(back ? Math.sign(aim.x || 1) : aim.x * 3, -1, 1), pitch: clamp(aim.y * 3, -1, 1), roll: 0 }; }
