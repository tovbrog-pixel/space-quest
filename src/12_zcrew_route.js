// ===== CB: Shofar Two flies flight plans the AI writes (Tov, 17 Dec 2026: "Can Claude be my wingman?", "And more complicated commands?") =====
// The AI answers a plain-English order with a list of steps (see RT_DO and the wingman prompt in 12_zcrew.js). This file flies them: the game steers the
// ship, keeps it off the ground and off hulls, and fires only through the same engage and missile orders as before. A new order from Tov ends the plan.
// Log lines start "WINGMAN route".
const RT = { arrive: 250, hostR: 8000, minAlt: 200, maxSteps: 16, wp: 600 };
const _rt1 = new THREE.Vector3(), _rt2 = new THREE.Vector3(), _rt3 = new THREE.Vector3(), _rtq = new THREE.Quaternion();
const rtNearMoon = p => p.distanceTo(ORB.moon) - MOON_R < 55000;
// a fixed point that rides with the moon when it is near it: returns a function giving where it is now
function rtFix(p) { if (!rtNearMoon(p)) { const c = p.clone(); return () => c; } const l = p.clone().sub(ORB.moon).applyQuaternion(_rtq.copy(moon.quaternion).invert()), o = new THREE.Vector3(); return () => o.copy(l).applyQuaternion(moon.quaternion).add(ORB.moon); }
// put a point height h over the moon's ground (only near the moon)
function rtOverGround(p, h) { if (!rtNearMoon(p)) return p; const al = moonAlt(p), up = _rt3.copy(p).sub(ORB.moon).normalize(); return p.addScaledVector(up, Math.max(RT.minAlt, h || 0) - al); }
function rtPlace(name, R) { const n = String(name || '').toLowerCase().trim();
  if (!n || /^(pilot|lead|leader|me|you|shofar one|shofar 1|the pilot)$/.test(n)) return { name: 'you', live: true, at: () => S.pos };
  if (/^(here|start|my position|current position)$/.test(n)) return { name: 'his start point', at: R.here };
  if (/rift|canyon|valley/.test(n)) { const P = PW.e.obj.position, d = _rt1.copy(P).sub(ORB.moon).normalize().applyQuaternion(_rtq.copy(moon.quaternion).invert()), a = mtRiftAngle(d), v = mtRift(a, new THREE.Vector3()), h = mtH(v.x, v.y, v.z); return { name: 'the Rift', at: rtFix(v.multiplyScalar(MOON_R + h + 300).applyQuaternion(moon.quaternion).add(ORB.moon)) }; }
  if (/wreck/.test(n) && typeof MB !== 'undefined') return { name: 'the wreck', at: () => _rt2.set(820, 60, 420).applyQuaternion(MB.obj.quaternion).add(MB.obj.position) };
  if (/mass driver|launch rail|rail/.test(n) && typeof MB !== 'undefined') return { name: 'the mass driver', at: () => _rt2.set(...MB.rail.at(MB.rail.L, 60)).applyQuaternion(MB.obj.quaternion).add(MB.obj.position) };
  const c = pwPlace(/moon ?base|mitzp/.test(n) ? 'mitzpe base' : n); if (c) return { name: c.name, live: true, at: () => pwWP(c.obj, _rt2) };
  return null; }
function rtStart(route, heard) { if (!pwUp()) return false; const st = (route && route.steps || []).slice(0, RT.maxSteps); if (!st.length) { log('WINGMAN route: empty plan for "' + heard + '"'); return false; }
  const e = PW.e, here = rtFix(e.obj.position);
  const R = { steps: st, i: 0, lap: 0, repeat: Math.round(+route.repeat || 0), speed: clamp(+route.speed || 260, 60, AI_TAC.wing.maxSpd), onH: route.on_hostile || 'ignore', abort: clamp(+route.hull_abort_pct || 0, 0, 95), heard, t0: clockT, q: S.q.clone(), here, s: null, seen: new Set(), fight: null };
  for (const x of st) if ((x.do === 'goto' || x.do === 'orbit') && !rtPlace(x.place, R)) { log('WINGMAN route: no such place "' + x.place + '" in "' + heard + '"'); return false; }
  if (!PW.planning && PW.plan) { log('WINGMAN plan: "' + PW.plan.goal + '" ended by a new order'); PW.plan = null; }
  PW.anchor = null; PW.scout = null; PW.tgt = null; PW.holdAt = null; PW.locked = false; PW.order = 'route'; PW.route = R;
  log('WINGMAN route: "' + heard + '" -> ' + st.map(x => x.do + (x.place ? ' ' + x.place : '') + (x.distance_m ? ' ' + Math.round(x.distance_m) + ' m' : '') + (x.bearing_deg ? ' brg ' + Math.round(x.bearing_deg) : '') + (x.height_m ? ' h ' + Math.round(x.height_m) : '') + (x.count ? ' x' + x.count : '')).join(' > ') + ' | repeat ' + R.repeat + ', ' + Math.round(R.speed) + ' m/s, hostiles: ' + R.onH + (R.abort ? ', rejoin under ' + R.abort + '% hull' : ''));
  return true; }
function rtEnd(why, order) { const R = PW.route; if (!R) return; PW.route = null; log('WINGMAN route: ended (' + why + ') after ' + Math.round(clockT - R.t0) + ' s, step ' + Math.min(R.i + 1, R.steps.length) + ' of ' + R.steps.length + ', lap ' + (R.lap + 1)); if (order) pwOrder(order, '', true); }
function rtNext(R) { R.i++; R.s = null; if (R.i >= R.steps.length) { if (R.repeat === -1 || R.lap < R.repeat) { R.lap++; R.i = 0; } else { rtEnd('plan flown', 'join'); aiLine('wing', 'Two, plan complete. Rejoining.', true); return false; } } return true; }
function rtSteer(e, dt, to, spd, floor) { const MA = floor ? Math.min(RT.minAlt, floor * 0.6) : RT.minAlt; const P = e.obj.position, d = _rt1.copy(to).sub(P), len = d.length(); if (len > 1) d.multiplyScalar(1 / len);
  if (rtNearMoon(P)) { const al = moonAlt(P), up = _rt3.copy(P).sub(ORB.moon).normalize(); if (al < MA * 1.5) d.addScaledVector(up, (MA * 1.5 - al) / MA).normalize();   /* climb away from rising ground */
    _rt2.copy(P).addScaledVector(d, Math.max(600, spd * 4)); const ahead = moonAlt(_rt2); if (ahead < MA) d.addScaledVector(up, clamp((MA - ahead) / 600, 0, 1.2)).normalize(); }
  e.tgt = null; e.st = 'patrol'; e.calm = true; flyFighter(e, dt, d, spd); fighterAvoid(e, dt); return len; }
function rtFly(e, dt) { const R = PW.route, P = e.obj.position, W = AI_TAC.wing;
  if (S.dead) { rtEnd('you are down', 'rtb'); return true; }
  if (R.abort && 100 * e.hl / e.hlMax < R.abort) { rtEnd('hull under ' + R.abort + '%', 'join'); aiLine('wing', 'Two, hull is down to ' + Math.round(100 * e.hl / e.hlMax) + ' percent. Breaking off, rejoining.', true); return true; }
  // hostiles
  if (R.fight) { if (R.fight.dead || R.fight.gone || R.fight.obj.position.distanceTo(P) > RT.hostR * 2) { log('WINGMAN route: ' + pwName(R.fight) + (R.fight.dead ? ' destroyed' : ' gone') + ', back to the plan'); if (R.fight.dead) pwSay('splash', pwName(R.fight)); const wasStep = R.s && R.s.engage; R.fight = null; if (wasStep && !rtNext(R)) return true; } else { e.tgt = R.fight; if (e.st === 'patrol') e.st = 'attack'; e.t = 0; return false; } }
  if (R.onH !== 'ignore' && (R.hT = (R.hT || 0) - dt) <= 0) { R.hT = 1; const H = pwHostiles(false).filter(x => x.obj.position.distanceTo(P) < RT.hostR).sort((a, b) => a.obj.position.distanceTo(P) - b.obj.position.distanceTo(P))[0];
    if (H && R.onH === 'rejoin') { rtEnd('hostile ' + pwName(H) + ' within 8 km', 'join'); aiLine('wing', 'Two, hostile ' + pwName(H) + ' out here. Coming back to you.', true); return true; }
    if (H && R.onH === 'engage') { R.fight = H; log('WINGMAN route: engaging ' + pwName(H) + ' at ' + Math.round(H.obj.position.distanceTo(P)) + ' m, plan held'); aiLine('wing', 'Two, engaging ' + pwName(H) + '.', true); return false; }
    if (H && R.onH === 'report' && !R.seen.has(H)) { R.seen.add(H); log('WINGMAN route: reported ' + pwName(H)); aiLine('wing', 'Two, contact. ' + pwName(H) + ', ' + (H.obj.position.distanceTo(P) / 1000).toFixed(1) + ' kilometres from me.', true); } }
  const x = R.steps[R.i]; let s = R.s;
  if (!s) { s = R.s = { t: 0 }; const D = x.do; log('WINGMAN route: step ' + (R.i + 1) + ' of ' + R.steps.length + (R.lap ? ' (lap ' + (R.lap + 1) + ')' : '') + ': ' + D + (x.place ? ' ' + x.place : ''));
    if (D === 'goto' || D === 'orbit') { s.pl = rtPlace(x.place, R); if (!s.pl) { rtNext(R); return true; } const b = (+x.bearing_deg || 0) * Math.PI / 180, dd = D === 'goto' ? (+x.distance_m || 0) : 0; s.off = new THREE.Vector3(Math.sin(b) * dd, 0, -Math.cos(b) * dd).applyQuaternion(R.q); s.up = new THREE.Vector3(0, 1, 0).applyQuaternion(R.q); s.h = +x.height_m || 0; s.r = clamp(+x.distance_m || 1500, 300, 40000); s.ang = 0; s.laps = Math.max(0, +x.count || 0); }
    else if (D === 'leg') { const v = e.vel.lengthSq() > 100 ? _rt1.copy(e.vel).normalize() : _rt1.set(0, 0, -1).applyQuaternion(e.obj.quaternion), up = rtNearMoon(P) ? _rt2.copy(P).sub(ORB.moon).normalize() : _rt2.set(0, 1, 0).applyQuaternion(R.q);
      v.addScaledVector(up, -v.dot(up)).normalize().applyAxisAngle(up, -(+x.bearing_deg || 0) * Math.PI / 180); const end = P.clone().addScaledVector(v, Math.max(200, +x.distance_m || 2000)); s.fix = rtFix(rtNearMoon(P) ? rtOverGround(end, Math.max(moonAlt(P), RT.minAlt)) : end); }
    else if (D === 'follow_rift') { if (!rtNearMoon(P)) { log('WINGMAN route: follow_rift skipped, he is not at the moon'); rtNext(R); return true; } const qi = _rtq.copy(moon.quaternion).invert(), d = _rt1.copy(P).sub(ORB.moon).normalize().applyQuaternion(qi), a0 = mtRiftAngle(d), n = Math.max(2, Math.round(Math.max(1000, +x.distance_m || 10000) / RT.wp)), da = RT.wp / MOON_R;
      const f = _rt2.copy(e.vel).applyQuaternion(qi), t0 = mtRift(a0, new THREE.Vector3()), t1 = mtRift(a0 + da, new THREE.Vector3()), sg = f.dot(t1.sub(t0)) >= 0 ? 1 : -1, h = Math.max(150, +x.height_m || 250); s.wps = [];
      for (let k = 0; k <= n; k++) { const v = mtRift(a0 + sg * da * k, new THREE.Vector3()); s.wps.push(v.multiplyScalar(MOON_R + mtH(v.x, v.y, v.z) + h)); } s.k = 0; s.low = h; }
    else if (D === 'engage') { const t = pwTarget(String(x.place || 'nearest').toLowerCase()) || pwHostiles(false).sort((a, b) => a.obj.position.distanceTo(P) - b.obj.position.distanceTo(P))[0]; if (!t) { log('WINGMAN route: engage, no hostile'); aiLine('wing', 'Two, no hostile to engage. Carrying on.', true); rtNext(R); return true; } s.engage = true; R.fight = t; aiLine('wing', 'Two, engaging ' + pwName(t) + '.', true); return false; }
    else if (D === 'report') { const n = pwHostiles(false).filter(h => h.obj.position.distanceTo(P) < EW_RADAR).length, near = CONTACTS.filter(c => c.obj && c.obj.visible !== false && c.ent !== e && c.obj.parent === world).map(c => [c.obj.position.distanceTo(P), c.name]).sort((a, b) => a[0] - b[0])[0];
      const line = 'Two, ' + (near && near[0] < 6000 ? 'at ' + near[1].replace(/ (\d)(\d)$/, ' $1-$2') : (P.distanceTo(S.pos) / 1000).toFixed(0) + ' kilometres from you') + (rtNearMoon(P) ? ', ' + Math.round(moonAlt(P)) + ' metres over the ground' : '') + '. ' + (n ? n + (n === 1 ? ' hostile' : ' hostiles') + ' in sight.' : 'Scope is clear.'); log('WINGMAN route report: ' + line); aiLine('wing', line, true); rtNext(R); return true; }
    else if (D === 'missile') { pwOrder('missile', String(x.place || ''), false); rtNext(R); return true; }
    else if (D === 'radiators_in' || D === 'radiators_out') { pwOrder(D === 'radiators_in' ? 'rad_in' : 'rad_out', '', true); rtNext(R); return true; }
    else if (D === 'radar_on' || D === 'radar_off') { pwOrder(D === 'radar_off' ? 'emcon_on' : 'emcon_off', '', true); rtNext(R); return true; }
    else if (D === 'join' || D === 'cover' || D === 'rtb') { rtEnd('plan ends on ' + D, D); if (D === 'join') aiLine('wing', 'Two, rejoining.', true); return true; }
    else if (D === 'station') { rtEnd('plan ends on station'); pwOrder('station', pwMakeSlot(x.bearing_deg, x.distance_m, x.height_m), true); return true; }
    else if (D === 'wait') { s.wait = Math.max(1, +x.count || 10); } }
  s.t += dt; const D = x.do;
  if (D === 'goto') { const tg = _rt2.copy(s.pl.at()).add(s.off); if (rtNearMoon(tg)) rtOverGround(tg, Math.max(s.h, RT.minAlt)); else tg.addScaledVector(s.up, s.h); const to = tg.clone(), d = rtSteer(e, dt, to, d0spd(R, P.distanceTo(to)));
    if (d < (s.pl.live ? 400 : RT.arrive) || rtPassed(s, d) || s.t > 1200) rtNext(R); return true; }
  if (D === 'leg') { const to = s.fix(), d = rtSteer(e, dt, to, R.speed); if (d < RT.arrive || rtPassed(s, d) || s.t > 900) rtNext(R); return true; }
  if (D === 'orbit') { const c = _rt2.copy(s.pl.at()).clone(), moonish = rtNearMoon(c), up = moonish ? c.clone().sub(ORB.moon).normalize() : s.up; if (moonish) rtOverGround(c, Math.max(s.h, RT.minAlt)); else c.addScaledVector(up, s.h);
    const r = P.clone().sub(c), hgt = r.dot(up); r.addScaledVector(up, -hgt); const d = r.length() || 1; r.multiplyScalar(1 / d); const tan = new THREE.Vector3().crossVectors(up, r), want = tan.addScaledVector(r, clamp((s.r - d) / Math.max(300, s.r * 0.5), -1.5, 1.5)).addScaledVector(up, clamp(-hgt / 400, -0.6, 0.6)).normalize();
    const spd = Math.min(R.speed, Math.max(60, Math.sqrt(s.r * 24))); rtSteer(e, dt, P.clone().addScaledVector(want, 2000), spd); if (Math.abs(d - s.r) < s.r * 0.4) s.ang += spd * dt / s.r;
    if (s.laps > 0 && s.ang >= s.laps * 2 * Math.PI) rtNext(R); return true; }
  if (D === 'follow_rift') { const W = k => _rt2.copy(s.wps[k]).applyQuaternion(moon.quaternion).add(ORB.moon).clone(); let to = W(s.k);
    while (s.k < s.wps.length - 1) { const nx = W(s.k + 1); if (P.distanceTo(to) < 500 || _rt1.copy(to).sub(P).dot(_rt3.copy(nx).sub(to)) < 0) { s.k++; to = nx; } else break; }   /* skip points he is abeam of or past */
    const d = rtSteer(e, dt, to, Math.min(R.speed, 200), s.low); if ((s.k >= s.wps.length - 1 && (d < 400 || rtPassed(s, d))) || s.t > 1500) rtNext(R); return true; }
  if (D === 'wait') { const v = e.vel.length(); if (v > 0.5) e.vel.multiplyScalar(Math.max(0, 1 - W.stopA * dt / v)); else e.vel.set(0, 0, 0); P.addScaledVector(e.vel, dt); e.spd = e.vel.length(); e.w.multiplyScalar(Math.exp(-dt * 3)); e.calm = true; e.tgt = null; e.st = 'patrol'; if (s.t > s.wait) rtNext(R); return true; }
  rtNext(R); return true; }
// a fast ship cannot touch a point inside its own turning circle: the point counts as reached once he has come within 1.5 km and the range opens again
function rtPassed(s, d) { s.best = Math.min(s.best ?? 1e12, d); return s.best < 1500 && d > s.best + 120; }
function d0spd(R, d) { return d < 1500 ? Math.min(R.speed, Math.max(80, d * 0.25)) : R.speed; }
{ const f = pwFly; pwFly = function (e, dt) { if (PW.order === 'route' && PW.route) return rtFly(e, dt); return f(e, dt); }; }
// any other flying order ends the plan; "stop" in formation holds his offset from you (CA flight: he braked to rest and fell 8 km behind in 12 s)
const RT_KEEP = /^(pend|guns_only|missiles_free|rad_in|rad_out|ack|status|missile|emcon_on|emcon_off)$/;
{ const f = pwOrder; pwOrder = function (o, tgtPhrase, quiet) {
    if (o === 'stop' && pwUp() && PW.order === 'join' && !PW.anchor && S.vel.length() > 30 && PW.e.obj.position.distanceTo(S.pos) < 3000) { const rel = _rt1.copy(PW.e.obj.position).sub(S.pos).applyQuaternion(_rtq.copy(S.q).invert()), d = Math.hypot(rel.x, rel.z), slot = pwMakeSlot(Math.atan2(rel.x, -rel.z) * 180 / Math.PI, Math.max(20, d), rel.y);
      log('WINGMAN order: stop while you fly at ' + Math.round(S.vel.length()) + ' m/s, read as hold this offset (' + slot.say + ', ' + Math.round(PW.e.obj.position.distanceTo(S.pos)) + ' m from you)'); const r = f('station', slot, true); if (!quiet) aiLine('wing', 'Two, holding here on you.', true); return r; }
    const had = PW.route, r = f(o, tgtPhrase, quiet); if (had && PW.route === had && r && !RT_KEEP.test(o) && PW.order !== 'route') rtEnd('new order: ' + o); return r; }; }
if (Q.has('debug')) window.__rt = { RT, rtStart, get route() { return PW.route; } };
