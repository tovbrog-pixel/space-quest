// ===== CC: MOON GRAVITY AND ORBIT (Tov, BY flight 15 Dec: "include some gravity effects, and a way to take up an orbit round the moon"; 17 Dec: "Let's put all in CC") =====
// The moon pulls at GRV.g0 m/s2 at its mean surface and falls off with the square of the distance from its centre. The pull acts inside the ride-along zone
// (full under 35 km over the surface, fading to nothing at 55 km), in the moon's own frame, which is the frame the ride already keeps you in.
// - Flight assist ON (the default): the flight computer holds the ship against the pull, so flying, hovering and landing at Mitzpe work as before. The glass shows "G HELD".
// - COAST, or flight assist OFF: nothing holds you. You fall, and with enough sideways speed you orbit. The glass shows FREE FALL with the low and high points of the path.
// - "Computer, orbit the moon" (or the [ key): the computer burns to the circular speed for your height, level with the ground, then goes to COAST. Stick input cancels it.
// Circular speed is 310 m/s at the mean surface, 287 at 10 km, 268 at 20 km; one lap at 10 km takes about 26 minutes, so TIME compression is allowed in a clear orbit
// (lowest point over GRV.safe m) and the compressed coast follows the curve. First-pass numbers; ?nograv turns it all off. Log lines start "ORBIT".
const GRV = { on: !Q.has('nograv'), g0: 1.6, mu: 1.6 * MOON_R * MOON_R, safe: 5000, top: 32000, a: 0, free: false, el: null, ap: null, sayT: -99, was: false, lapA: 0, laps: 0, secs: 0, lastN: null };
const _gvn = new THREE.Vector3(), _gvh = new THREE.Vector3(), _gvw = new THREE.Vector3(), _gvq = new THREE.Quaternion(), _gvm = new THREE.Matrix4(), _gvu = new THREE.Vector3();
function gravAt(p) { if (!GRV.on || !(ORB.carry > 0) || !ORB.moon) return 0; const r = p.distanceTo(ORB.moon); return GRV.mu / (r * r) * ORB.carry; }
// free fall: called from flight() in COAST and with assist off
function gravStep(dt) { GRV.free = false; const a = GRV.a = gravAt(S.pos); if (a <= 0 || S.docked || S.lane) return; _gvn.copy(S.pos).sub(ORB.moon).normalize(); S.vel.addScaledVector(_gvn, -a * dt); GRV.free = true; }
// the rest of a time-compressed frame: a curved coast in free fall, a straight one otherwise
function gravCoast(T) { if (!GRV.free || !(T > 0)) { S.pos.addScaledVector(S.vel, T); return; } const n = Math.max(1, Math.ceil(T / 0.1)), h = T / n;
  for (let i = 0; i < n; i++) { const a = gravAt(S.pos); _gvn.copy(S.pos).sub(ORB.moon).normalize(); S.vel.addScaledVector(_gvn, -a * h); S.pos.addScaledVector(S.vel, h); } }
// the path you are on round the moon: lowest and highest points over the mean surface (m), lap time (s), and the speed a circle at this height needs
function gravPath() { if (!GRV.on || !ORB.moon || !(ORB.carry > 0)) return null; _gvn.copy(S.pos).sub(ORB.moon); const r = _gvn.length(), v2 = S.vel.lengthSq(), E = v2 / 2 - GRV.mu / r, h2 = _gvh.crossVectors(_gvn, S.vel).lengthSq();
  const vc = Math.sqrt(GRV.mu / r), out = { r, alt: r - MOON_R, vc, esc: E >= 0, pe: 0, ap: Infinity, T: Infinity, vr: S.vel.dot(_gvn) / r };
  if (E < 0) { const a = -GRV.mu / (2 * E), e = Math.sqrt(Math.max(0, 1 + 2 * E * h2 / (GRV.mu * GRV.mu))); out.pe = a * (1 - e) - MOON_R; out.ap = a * (1 + e) - MOON_R; out.T = 2 * Math.PI * Math.sqrt(a * a * a / GRV.mu); out.e = e; } else out.pe = h2 / (2 * GRV.mu) - MOON_R;   /* an open path: closest pass, near enough */
  out.clear = !out.esc && out.pe > GRV.safe && out.ap < GRV.top; return out; }
function gravStable() { return GRV.free && GRV.el && GRV.el.clear; }
// ----- the orbit autopilot -----
function gravOrbit(how) { if (!GRV.on) { say('Gravity is switched off in this flight'); return false; } if (GRV.ap) { gravOff('cancelled'); return true; }
  if (S.dead || S.docked || BAY.phase || S.lane) { say('No orbit burn while docked'); return false; } const p = gravPath();
  if (!p || ORB.carry < 0.999) { say('Too far from the moon to orbit. Close to within 35 kilometres of the surface.'); log('ORBIT: refused, ' + Math.round((ORB.moonD ?? 1e9) / 1000) + ' km from the surface'); return false; }
  if (p.alt < GRV.safe) { say('Too low to orbit. Climb above ' + GRV.safe / 1000 + ' kilometres.'); log('ORBIT: refused, ' + Math.round(p.alt) + ' m over the mean surface'); return false; }
  if (p.alt > GRV.top - 2000) { say('Too high to orbit. Descend below ' + (GRV.top - 2000) / 1000 + ' kilometres.'); log('ORBIT: refused, ' + Math.round(p.alt / 1000) + ' km up'); return false; }
  if (S.cruiseOn || S.cruise > 0.01) { S.cruiseOn = false; } if (S.match) S.match = false; if (S.coast) coastSet(false, 'orbit burn'); S.assist = true;
  GRV.ap = { t: 0, v0: S.vel.length(), alt: p.alt }; say('Orbit burn: ' + Math.round(p.vc) + ' metres a second at ' + (p.alt / 1000).toFixed(1) + ' kilometres. Hands off.'); log('ORBIT: burn started (' + (how || 'switch') + ') at ' + Math.round(p.alt) + ' m, speed ' + Math.round(GRV.ap.v0) + ', needs ' + Math.round(p.vc) + ' m/s'); sound.cue('lock'); return true; }
function gravOff(why) { if (!GRV.ap) return; GRV.ap = null; say('Orbit burn off: ' + why); log('ORBIT: burn ended (' + why + ')'); sound.cue('thunk'); }
// called from flight() in place of the usual engine step while the burn runs; returns false to hand the frame back
function gravAuto(dt) { const A = GRV.ap; if (!A) return false; if (Math.abs(input.pitch) > 0.5 || Math.abs(input.yaw) > 0.5 || Math.abs(input.roll) > 0.5) { gravOff('stick moved'); return false; }
  if (S.docked || BAY.phase || S.lane || S.dead || ORB.carry < 0.9) { gravOff('left the moon'); return false; } A.t += dt; GRV.free = false; GRV.a = gravAt(S.pos);
  _gvn.copy(S.pos).sub(ORB.moon); const r = _gvn.length(); _gvn.divideScalar(r); const vc = Math.sqrt(GRV.mu / r);
  _gvh.copy(S.vel).addScaledVector(_gvn, -S.vel.dot(_gvn)); if (_gvh.lengthSq() < 25) { _gvh.set(0, 0, -1).applyQuaternion(S.q); _gvh.addScaledVector(_gvn, -_gvh.dot(_gvn)); if (_gvh.lengthSq() < 0.01) _gvh.set(1, 0, 0).applyQuaternion(S.q).addScaledVector(_gvn, 0); }
  _gvh.normalize(); _gvw.copy(_gvh).multiplyScalar(vc).sub(S.vel); const need = _gvw.length(), step = Math.min(need, 60 * dt); if (need > 1e-6) S.vel.addScaledVector(_gvw, step / need);
  // nose along the path, belly to the moon
  _gvm.lookAt(_gvu.set(0, 0, 0), _gvh, _gvn); _gvq.setFromRotationMatrix(_gvm); S.q.slerp(_gvq, 1 - Math.exp(-dt * 1.6)); S.w.set(0, 0, 0); S.spd = S.vel.length(); S.thr = clamp(S.spd / 260, 0, 1); S.boosting = false;
  if (need < 1.5 || A.t > 90) { GRV.ap = null; if (need < 1.5) { coastSet(true, 'orbit'); S.coast = true; const p = gravPath(); GRV.free = true; GRV.el = p;
      say('Orbit established: ' + (p.alt / 1000).toFixed(1) + ' kilometres, ' + Math.round(S.vel.length()) + ' metres a second, one lap in ' + Math.round(p.T / 60) + ' minutes. Coasting.');
      log('ORBIT: established at ' + Math.round(p.alt) + ' m, ' + Math.round(S.vel.length()) + ' m/s, low point ' + Math.round(p.pe) + ' m, high point ' + Math.round(p.ap) + ' m, lap ' + Math.round(p.T) + ' s, burn took ' + A.t.toFixed(0) + ' s'); }
    else { say('Orbit burn timed out'); log('ORBIT: burn timed out, ' + Math.round(need) + ' m/s short'); } }
  return true; }
// once a frame: the path numbers for the glass, lap counting, and the calls when free fall starts, ends or will hit the ground
{ const f = updateRings; updateRings = function (dt) { guard('rings', f, dt); if (!GRV.on) return; const near = ORB.carry > 0 && !S.docked;
    if (!near) { GRV.el = null; if (GRV.was) { GRV.was = false; log('ORBIT: free fall ended (left the moon)'); } GRV.free = false; return; }
    if (S.assist && !S.coast && !GRV.ap) GRV.free = false; GRV.a = gravAt(S.pos); const p = GRV.el = gravPath(); if (!p) return;
    if (GRV.free !== GRV.was) { GRV.was = GRV.free; if (GRV.free) { GRV.lastN = null; GRV.lapA = 0; log('ORBIT: free fall began at ' + Math.round(p.alt) + ' m, ' + Math.round(S.vel.length()) + ' m/s (' + (S.coast ? 'coast' : 'assist off') + '); low point ' + Math.round(p.pe) + ' m, high point ' + (isFinite(p.ap) ? Math.round(p.ap) + ' m' : 'none (escape)'));
        if (clockT - GRV.sayT > 20) { GRV.sayT = clockT; say(p.clear ? 'Free fall. Orbit clear: low point ' + (p.pe / 1000).toFixed(1) + ' kilometres.' : p.esc || p.ap > GRV.top ? 'Free fall. This path leaves the moon.' : 'Free fall. This path meets the ground: low point ' + (p.pe / 1000).toFixed(1) + ' kilometres.'); } }
      else log('ORBIT: free fall ended at ' + Math.round(p.alt) + ' m after ' + Math.round(GRV.secs) + ' s and ' + GRV.laps.toFixed(2) + ' laps (flight computer holding)'); if (!GRV.free) { GRV.secs = 0; GRV.laps = 0; } }
    if (GRV.free) { const tf = typeof TMC !== 'undefined' ? TMC.f : 1; GRV.secs += dt * tf; _gvn.copy(S.pos).sub(ORB.moon).normalize(); if (GRV.lastN) { GRV.lapA += GRV.lastN.angleTo(_gvn); const l = GRV.lapA / (2 * Math.PI); if (Math.floor(l) > Math.floor(GRV.laps)) { say('Lap ' + Math.floor(l) + ' round the moon'); log('ORBIT: lap ' + Math.floor(l) + ' complete, ' + Math.round(GRV.secs) + ' s in free fall, height ' + Math.round(p.alt) + ' m'); } GRV.laps = l; } (GRV.lastN ||= new THREE.Vector3()).copy(_gvn);
      if (!p.esc && p.pe < 2500 && p.vr < -5 && ORB.moonD < 6000 && clockT - GRV.sayT > 12) { GRV.sayT = clockT; say('Falling: ' + Math.round(ORB.moonD) + ' metres over the ground. Flight assist on to hold.'); } } }; }
// time compression: allowed low over the moon while the orbit is clear, and its coast follows the curve (the call sits in the main loop)
// ----- the glass: height, pull and path, under the boresight while the moon has you -----
{ const f = drawHud; drawHud = function () { guard('hud', f); const p = GRV.el; if (!GRV.on || !p || S.dead || S.docked || !(ORB.moonD < 40000)) return; const g = hudG; g.save(); g.textAlign = 'center'; const km = v => (v / 1000).toFixed(1);
    g.font = '600 20px Oxanium, sans-serif'; g.fillStyle = GRV.free ? '#ffd27a' : '#7fd0ff';
    g.fillText('ALT ' + (ORB.moonD < 3000 ? Math.round(ORB.moonD) + ' m' : km(ORB.moonD) + ' km') + '   G ' + GRV.a.toFixed(1) + (GRV.ap ? '  ORBIT BURN ' + Math.round(S.vel.length()) + ' / ' + Math.round(p.vc) : GRV.free ? '  FREE FALL' : '  HELD'), 512, 672);
    if (GRV.free) { const bad = !p.clear; g.fillStyle = bad && (clockT % 1) < 0.6 ? '#ff6b5a' : '#ffd27a';
      g.fillText(p.esc ? 'ESCAPE PATH  low ' + km(p.pe) + ' km' : 'LOW ' + km(p.pe) + '  HIGH ' + km(p.ap) + ' km   LAP ' + Math.round(p.T / 60) + ' min' + (p.pe < GRV.safe ? '   IMPACT PATH' : p.ap >= GRV.top ? '   LEAVES THE MOON' : '   ORBIT'), 512, 694); }
    else if (ORB.moonD < 34000 && ORB.moonD > GRV.safe) { g.fillStyle = '#5a6c7a'; g.font = '17px Exo2, sans-serif'; g.fillText('circular speed here ' + Math.round(p.vc) + ' m/s', 512, 694); }
    g.restore(); hudT.needsUpdate = true; }; }
addEventListener('keydown', e => { if (!e.repeat && e.code === 'BracketLeft' && !paused && !(typeof comm !== 'undefined' && comm.open)) gravOrbit('key'); });
VC_CMDS.push(['FLIGHT', 'orbit the moon (burn to a circular orbit, then coast)', /^(?:orbit(?: the)? moon|take up(?: an)? orbit|enter orbit|go into orbit|establish(?: an)? orbit|orbit burn|circulari[sz]e(?: (?:the|my) orbit)?|orbit autopilot)$/, () => gravOrbit('voice')],
  ['FLIGHT', 'orbit status (height, low and high point, lap time)', /^(?:orbit status|orbit report|what is my orbit|orbit)$/, () => { const p = GRV.el; if (!p) { say('The moon is too far to pull on you'); return; } say(GRV.free ? (p.esc ? 'Free fall on an escape path.' : 'Free fall. Low point ' + (p.pe / 1000).toFixed(1) + ', high point ' + (p.ap / 1000).toFixed(1) + ' kilometres, lap ' + Math.round(p.T / 60) + ' minutes. ' + (p.clear ? 'Orbit clear.' : p.pe < GRV.safe ? 'Impact path.' : 'This path leaves the moon.')) : 'The computer is holding against ' + GRV.a.toFixed(1) + ' metres a second squared. Circular speed here is ' + Math.round(p.vc) + '.'); }]);
GUIDE.push(['Orbit the moon (burn, then coast)', '[', '', 'Say "Computer, orbit the moon"']); { const pg = GUIDE_PAGES.find(x => x[0] === 'FLYING'); if (pg) pg[1].push('Orbit the moon (burn, then coast)'); }
if (Q.has('debug')) window.__grv = GRV;
