// ---------- sensors: the emitter scan and warning receiver state, the fused track list, radar range, the target camera gimbal,
// identification, and the fleet data link. Everything here reads the world and keeps state; the drawing is in 12_displays. Named to load before the displays, which read its state at start-up. ----------
function emitters() { const out = []; camera.getWorldPosition(_cv); _hq.copy(S.q).invert();
  for (const c of CONTACTS) { if (!c.kind || !c.obj.visible) continue; const p = worldPos(c.obj, new THREE.Vector3()).sub(craft.position); const d = p.length(); if (d > 60000) continue;
    const l = p.applyQuaternion(_hq); const brg = (Math.atan2(l.x, -l.z) / D2R + 360) % 360; const str = clamp(c.emit * (1 - Math.log10(1 + d / 400) / 2.4), 0.05, 0.95);
    const ph = (clockT % c.sweep) / c.sweep; const blink = ph < 0.12 ? 1 : 0.15; if (ph < 0.12 && !c._chirp && d < 30000 && !paused) { sound.chirp(c.kind, str); } c._chirp = ph < 0.12;
    const e = c.ent || (c === ZEV.contact ? ZEV.ent : null), hostile = !!(c.hostileShip || (e && e.fac === 'mid' && !e.dead && !e.gone)), fr = !hostile && ((c.sq && c.sq.fac === 'Israelite') || !!(e && (e.fac === 'isr' || e.fac === 'player'))); let lock = false;
    if (hostile && e.tgt && e.tgt.isPlayer && d < 3000 && e.obj) { _cv.set(0, 0, -1).applyQuaternion(e.obj.quaternion); lock = _cv.dot(_rwv.copy(S.pos).sub(e.obj.position).normalize()) > 0.94; }   /* its nose is within 20 degrees of you, inside gun range */
    out.push({ kind: c.kind, brg, str, rs: clamp(1 - Math.log10(1 + d / 400) / 2.4, 0.06, 1), d, blink, hostile, fr, lock, c }); }
  return out; }
// ----- warning receiver state and sounds -----
// Three levels. 1: nothing aimed at you. 2: a hostile has its guns on you; a warble every second. 3: a missile is homing on you; the klaxon.
// Touching the receiver mutes the sound for 20 seconds. The symbols stay.
let rwrMslN = 0; const RWR = { lvl: 0, mute: -99, beep: -99, msl: [], seen: new Map(), newT: -99 }, _rwv = new THREE.Vector3(), _rwq = new THREE.Quaternion();
function rwrScan(em) { let lvl = 0; RWR.msl.length = 0; _rwq.copy(S.q).invert();
  for (const h of homers) if (h.tgt && h.tgt.isPlayer) { lvl = 3; const l = _rwv.copy(h.p).sub(S.pos).applyQuaternion(_rwq); RWR.msl.push((Math.atan2(l.x, -l.z) / D2R + 360) % 360); }
  // A red or green strobe beeps once when it first appears, and again if it drops off and comes back or changes colour. One beep per scan, so a sky full of new radars does not stutter.
  { const now = new Map(); let fresh = false; for (const e of em) { if (!e.hostile && !e.fr) continue; const col = e.hostile ? 'R' : 'G'; now.set(e.c, col); if (RWR.seen.get(e.c) !== col) fresh = true; } RWR.seen = now;
    if (fresh && !S.docked && !paused && clockT > RWR.mute && clockT - RWR.newT > 0.25) { RWR.newT = clockT; sound.cue('rwrnew'); } }
  if (lvl < 3 && em.some(e => e.lock)) lvl = 2; RWR.lvl = S.dead || S.docked ? 0 : lvl;
  if (RWR.msl.length > rwrMslN && clockT > RWR.mute && !paused && !S.dead) sound.play('w_msl', 'warn');   /* a new missile homing on you: the warning voice calls it once, then the klaxon carries on */
  rwrMslN = RWR.msl.length;
  if (RWR.lvl >= 2 && clockT > RWR.mute && !paused && clockT - RWR.beep > (RWR.lvl === 3 ? 0.7 : 1.1)) { RWR.beep = clockT; sound.cue(RWR.lvl === 3 ? 'klaxon' : 'warble'); } }
function rwrMute() { RWR.mute = clockT + 20; say('Warning sound muted for 20 seconds'); }
// ----- tracks: what your sensors, the fleet link and squawks together know about each contact -----
// One list feeds the traffic list and the tactical plot, so the two can never disagree. src says which source holds the contact:
// RDR your radar, LNK the fleet's radars, SQK its own squawk, VIS your eyes, BRG a bearing from its emissions with no range.
const TRK = { t: -99, rows: [] };
function tracks() { if (clockT - TRK.t < 0.1 && TRK.rows.length) return TRK.rows; TRK.t = clockT; const radar = !S.emcon, link = fleetLink(), rows = TRK.rows = []; _lq.copy(S.q).invert();
  for (const c of CONTACTS) { if (!c.obj.visible) continue; const p = worldPos(c.obj, new THREE.Vector3()).sub(craft.position), d = p.length(); if (d > 60000) continue;
    const sq = c.sq || {}, mode = sq.mode || 'on', inRadar = radar && d < 40000;
    let src = null, rp = p, id = sq;
    const lnk = link && fleetSees(c.obj);   // the fleet's radars hold this contact and pass it to you
    if (mode === 'silent') { src = inRadar ? 'RDR' : d < 4000 ? 'VIS' : lnk ? 'LNK' : c.kind && c.emit > 0 ? 'BRG' : null; if (!src) continue; id = c.vox ? { code: '', call: sq.call, type: sq.type, fac: sq.fac, vox: true } : null; }   // a dark ship shows only what your sensors find
    else { if (mode === 'false' && sq.fake) { id = sq.fake; rp = p.clone().add(sq.fake.off || new THREE.Vector3()); } src = inRadar ? 'RDR' : lnk ? 'LNK' : 'SQK'; }
    const use = src === 'RDR' || src === 'VIS' || src === 'LNK' ? p : rp, rng = use.length(), l = use.clone().applyQuaternion(_lq), brg = Math.round((Math.atan2(l.x, -l.z) / D2R + 360) % 360);
    const now = clockT; let clos = null; if (c._lt != null && now - c._lt > 0.2) clos = -(rng - c._lr) / (now - c._lt); if (c._lt == null || now - c._lt > 0.2) { c._lr = rng; c._lt = now; c._cl = clos ?? c._cl; }
    const mismatch = (src === 'RDR' || src === 'LNK') && mode === 'false' && rp.distanceTo(p) > 300;
    const r = { c, id, src, rng, brg, l, clos: c._cl, mismatch, silent: mode === 'silent' }; r.grp = listGroup(r); const e = c.ent || (c === ZEV.contact ? ZEV.ent : null);
    r.onYou = !!(e && !e.dead && e.fac === 'mid' && e.tgt && e.tgt.isPlayer); r.fight = !!(e && !e.dead && ((e.tgt && !e.tgt.dead && !e.tgt.gone && e.st !== 'patrol') || clockT - (e.lastHit ?? -99) < 6)); rows.push(r); }
  return rows; }
// Radar range: 2, 5, 10, 20 or 40 km across the plot. AUTO picks the tightest step that still holds your target; with no target, the nearest raider; failing that, the four nearest contacts.
// N (gamepad right stick click) steps AUTO, then each fixed range. Passive radar still reaches 20 km at most.
const RSTEPS = [2000, 5000, 10000, 20000, 40000], radarZ = { mode: 'auto', i: 3 }, _rz = new THREE.Vector3();
function stepRadarRange() { if (radarZ.mode === 'auto') { radarZ.mode = 'fixed'; radarZ.i = 0; } else if (++radarZ.i >= RSTEPS.length) { radarZ.mode = 'auto'; radarZ.i = 3; } say('Radar range: ' + (radarZ.mode === 'auto' ? 'AUTO' : RSTEPS[radarZ.i] / 1000 + ' km')); }
function radarRange() { const cap = S.emcon ? 20000 : 40000; if (radarZ.mode === 'auto') { const dist = c => worldPos(c.obj, _rz).distanceTo(craft.position); let need = 0;
    if (target && target.obj.visible) need = dist(target) * 1.2;
    else { let h = 1e9; const ds = []; for (const c of CONTACTS) { if (!c.obj.visible) continue; const d = dist(c); if (d > cap) continue; ds.push(d); if (c.ent && c.ent.fac === 'mid' && !c.ent.dead && !c.ent.gone) h = Math.min(h, d); }
      ds.sort((a, b) => a - b); need = h < 1e9 ? h * 1.2 : (ds[Math.min(3, ds.length - 1)] || cap) * 1.1; }
    let j = RSTEPS.findIndex(s => s >= need); if (j < 0) j = RSTEPS.length - 1; if (j === radarZ.i - 1 && need > RSTEPS[j] * 0.85) j = radarZ.i; radarZ.i = j; }
  return Math.min(RSTEPS[radarZ.i], cap); }
// ---------- target camera: gimbal tracking, track breaks and reacquisition ----------
// The gimbal holds its aim in the craft's frame and slews at most POD_SLEW toward the target. Turn or pass faster than that
// and the target leaves the picture: the track breaks, the feed tears, and the gimbal keeps slewing until it can reacquire.
const pod = { loc: new THREE.Vector3(0, 0, -1), fov: 6, state: 'lost', t: 0, lost: 1, last: null, frame: 0 };
const POD_SLEW = 1.0, POD_LIMIT = 115 * D2R, _pp = new THREE.Vector3(), _pd = new THREE.Vector3(), _pq = new THREE.Quaternion();
// Rear camera: a wide view from the tail, shown on the target screen. In AUTO it cuts in when your target, or any hostile inside 5 km, is in your rear quadrant,
// and hands the screen back two seconds after the last one leaves. Z (gamepad left bumper) steps AUTO, ON, OFF. It uses the target camera's render, so it costs nothing extra.
const rearCam = { mode: 'auto', threat: null, hold: 0 }, _rf = new THREE.Vector3(), _rd = new THREE.Vector3();
function rearThreat() { _rf.set(0, 0, -1).applyQuaternion(S.q); let best = null, bd = 5000;
  const astern = o => { const d = _rd.copy(o.position).sub(S.pos), r = d.length(); return r > 30 && d.dot(_rf) / r < -0.6 ? r : -1; };
  for (const c of CONTACTS) { const e = c.ent; if (!e || e.dead || e.gone || e.fac !== 'mid' || !c.obj.visible) continue; const r = astern(c.obj); if (r > 0 && r < bd) { bd = r; best = c; } }
  if (!best && target && target.obj.visible && astern(target.obj) > 0) best = target; return best; }
function stepRearCam() { rearCam.mode = { auto: 'on', on: 'off', off: 'auto' }[rearCam.mode]; say('Rear camera: ' + rearCam.mode.toUpperCase()); }
function updatePod(dt) {
  { const th = rearCam.mode === 'off' ? null : rearThreat(); if (th) { rearCam.threat = th; rearCam.hold = 2; } else if ((rearCam.hold -= dt) < 0) rearCam.threat = null;
    pod.rear = rearCam.mode === 'on' || (rearCam.mode === 'auto' && !!rearCam.threat);
    if (pod.rear) { podMat.uniforms.uOn.value = 1; podMat.uniforms.uLost.value = 0.04; podMat.uniforms.uTime.value = performance.now() / 1000; pod.state = 'lost'; pod.lost = 1; pod.last = null;
      podCam.position.set(0, 1.3, 7.6).applyQuaternion(S.q).add(S.pos); podCam.up.set(0, 1, 0).applyQuaternion(S.q); podCam.lookAt(_rd.set(0, 0, 60).applyQuaternion(S.q).add(podCam.position)); podCam.fov = 78; podCam.updateProjectionMatrix(); return; } }
  if (!target || !target.obj.visible) { pod.state = 'lost'; pod.lost = 1; podMat.uniforms.uOn.value = 0; pod.last = null; return; }
  podMat.uniforms.uOn.value = 1;
  if (pod.last !== target) { pod.last = target; pod.state = 'lost'; pod.t = 0; }                  // a new target starts as a fresh acquisition
  _pp.set(0, -0.6, -7.8).applyQuaternion(S.q).add(craft.position);                                     // the pod sits under the nose
  const tp = worldPos(target.obj, new THREE.Vector3()), dist = tp.distanceTo(_pp);
  _pq.copy(S.q).invert(); _pd.copy(tp).sub(_pp).normalize().applyQuaternion(_pq);                     // where the target is, in the craft's frame
  const off = Math.acos(clamp(-_pd.z, -1, 1)), want = _pd.clone();
  if (off > POD_LIMIT) want.copy(pod.loc);                                                             // past the gimbal stops: hold
  const err0 = pod.loc.angleTo(want), step = POD_SLEW * dt;
  if (err0 > 1e-6) { const ax = new THREE.Vector3().crossVectors(pod.loc, want).normalize(); if (ax.lengthSq() > 0.5) pod.loc.applyAxisAngle(ax, Math.min(step, err0)); }
  const fovWant = clamp(2 * Math.atan(target.r / Math.max(dist, 1)) / D2R * 3, 0.5, 25); pod.fov += (fovWant - pod.fov) * Math.min(1, dt * 1.5);
  const err = pod.loc.angleTo(_pd) / D2R, half = pod.fov * 0.5;
  pod.t += dt;
  if (off > POD_LIMIT) { pod.state = 'limit'; pod.t = 0; }
  else if (pod.state === 'track') { if (err > half * 0.8) { pod.state = 'lost'; pod.t = 0; } }
  else if (pod.state === 'lost' || pod.state === 'limit') { if (err < half * 0.3) { pod.state = 'reacq'; pod.t = 0; } else pod.t = 0; }
  else if (pod.state === 'reacq') { if (err > half * 0.6) { pod.state = 'lost'; pod.t = 0; } else if (pod.t > 0.9) pod.state = 'track'; }
  const lostWant = pod.state === 'track' ? 0 : pod.state === 'reacq' ? 0.35 : 1; pod.lost += (lostWant - pod.lost) * Math.min(1, dt * (lostWant > pod.lost ? 12 : 3));
  podMat.uniforms.uLost.value = pod.lost; podMat.uniforms.uTime.value = performance.now() / 1000;
  // aim the camera: the gimbal line plus a little stabiliser jitter while tracking
  const j = pod.state === 'track' ? pod.fov * D2R * 0.012 : 0;
  _pd.copy(pod.loc).add(new THREE.Vector3((srnd() - 0.5) * j, (srnd() - 0.5) * j, 0)).normalize().applyQuaternion(S.q);
  podCam.position.copy(_pp); podCam.up.set(0, 1, 0).applyQuaternion(S.q); podCam.lookAt(_pp.clone().add(_pd)); podCam.fov = pod.fov; podCam.updateProjectionMatrix(); }
// what you actually know about a contact: a dark ship stays unknown until your camera holds it close or it answers a challenge
function known(c) { if (!c || !c.sq || c.sq.mode !== 'silent' || c.vox) return { name: c ? c.name : '', he: c ? c.he : '', cls: c ? c.cls : '', short: c ? c.name : '' };
  const d = worldPos(c.obj, new THREE.Vector3()).distanceTo(craft.position), seen = c === target && pod.state === 'track' && d < 6000;
  if (seen) c.seen = true; return c.seen ? { name: c.cls.split(',')[0] + ' (visual)', he: c.he, cls: c.cls, short: c.sq.type } : { name: 'Unknown contact', he: '', cls: 'No squawk', short: 'UNK' }; }
// Fleet data link: Shilo, Yehoshua and Yoav pass their radar tracks to friendly ships. A contact inside one of their radars shows on your list
// with its true position, tagged LNK, even when it is not squawking and your own radar is off. Turn on the fleet and the link is cut.
const LINK_SRC = [[station, 60000], [yehoshua, 45000], [yoav, 35000]], _lk = new THREE.Vector3(), _lk2 = new THREE.Vector3();
function fleetLink() { return !S.rogue; }
function fleetSees(o) { o.getWorldPosition(_lk); for (const [src, rng] of LINK_SRC) if (src.visible && src.getWorldPosition(_lk2).distanceTo(_lk) < rng) return true; return false; }
