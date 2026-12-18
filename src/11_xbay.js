// ===== FIGHTER BAY TRAFFIC: no more fighters through the walls (build AY, 11 December 2026) =====
// Tov, flight of 10 Dec 20:34: "aircraft are suddenly appearing in the hangar and flying through walls".
// Debug only for now: a trace that steps the sim and counts every fighter frame spent inside the bay's walls.
function bayWallAt(p) { const { c, hx, hy, hz, wall: w } = BAY, dx = Math.abs(p.x - c.x), dy = Math.abs(p.y - c.y), dz = p.z - c.z;
  if (dx >= hx || dy >= hy || dz <= -hz || dz >= hz) return false;   // outside the shell
  if (BAY.lifts && BAY.lifts.some(l => Math.abs(p.x - l.p.x) < 10 && Math.abs(p.z - l.p.z) < 10 && p.y > BAY.floor - 9)) return false;   // in a lift well
  return !(dx < hx - w && dy < hy - w && dz > -hz + w); }             // inside the shell and outside the hollow: in the steel
if (Q.has('debug')) window.__bayTrace = (sec, opt = {}) => { const out = { wall: {}, pop: {}, jump: {}, inBay: {}, ev: [] }, prev = new Map(), _p = new THREE.Vector3(), dt = 1 / 30;
  const name = e => (e.contact && e.contact.name) || 'fighter';
  const add = (k, n, t, p) => { out[k][n] = (out[k][n] || 0) + 1; if (out.ev.length < 60 && (k !== 'inBay')) out.ev.push(k + ' ' + n + ' t' + Math.round(t) + ' ' + p.toArray().map(v => Math.round(v - 0)).join(',')); };
  for (let t = 0; t < sec; t += dt) { if (opt.raidAt != null && t <= opt.raidAt && t + dt > opt.raidAt) spawnRaid(); if (opt.endRaidAt != null && t <= opt.endRaidAt && t + dt > opt.endRaidAt) { for (const e of raid.list) { e.dead = true; e.obj.visible = false; } }
    clockT += dt; flight(dt); updateTraffic(dt); updateWar(dt); updateFleet(dt); updateLife(dt);
    for (const e of ENTS) { if (e.kind !== 'fighter' || e.fac !== 'isr') continue; const n = name(e), vis = e.obj.visible && !e.dead, p = e.obj.position, q = prev.get(e);
      if (e.bayFresh) { e.bayFresh = false; prev.set(e, { p: p.clone(), vis }); continue; }   // just put on a lift or pad for launch: no path from where it was
      if (vis && q) { for (let k = 1; k <= 4; k++) { _p.copy(q.p).lerp(p, k / 4); if (bayWallAt(_p)) { add('wall', n, t, _p); if (out.ev.length < 60) out.ev.push('   from ' + q.p.toArray().map(Math.round) + ' rail ' + (e.bay ? e.bay.i + '/' + e.bay.pts.length + (e.bay.out ? ' out' : ' in') + ' ' + e.bay.pts.map(r => r.p.toArray().map(Math.round).join(',')).join(' ') : 'none') + ' down ' + e.down + ' vis ' + e.obj.visible); break; } }
        if (!q.vis && insideBay(p, -40) && !(BAY.lifts && BAY.lifts.some(l => l.p.distanceTo(p) < 8))) add('pop', n, t, p); else if (q.vis && p.distanceTo(q.p) > Math.max(5, e.spd * dt * 2.5)) add('jump', n, t, p);
        if (insideBay(p, 0)) add('inBay', n, t, p); }
      prev.set(e, { p: p.clone(), vis }); } }
  return out; };

// ----- what was wrong (found 11 Dec 2026 with tools/baytest.js) -----
// 1. Fighters kept off big hulls by a push along the line from the hull's centre. Inside the hollow bay every point is within 60 m of a wall,
//    so any fighter in the bay was shoved sideways, mostly toward +x, up to 30 m a frame: straight through the side wall.
// 2. The alert pair (Magen) scrambled and picked a raider while still on their pads, so they fought from inside the bay.
// 3. Wingmen flew formation on a lead inside the bay; the slot could sit outside the walls. When the lead parked, the wingman turned round in the bay.
// 4. Patrol fighters (Kinor, Dror) appeared and vanished in the open 60 m off the mouth, the second ship of a pair inside the mouth.
// The fix: avoidance pushes along the hull's own surface normal and never inside the bay; in the bay fighters fly fixed lanes ("rails"),
// the alert pair to and from their pads, the others to two lift plates near the mouth that take them below decks.
const _xa = new THREE.Vector3(), _xb = new THREE.Vector3(), _xc = new THREE.Vector3(), _xm = new THREE.Matrix4(), _xq = new THREE.Quaternion(), _xUp = new THREE.Vector3(0, 1, 0);
const PARK_Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI, 0));   // parked: nose to the mouth (+z), as the pads hold them
// two lift plates near the mouth, port and starboard, clear of your pad's lane, the alert pads' lanes and the shuttle spot.
// Build BP (Tov, 13 Dec 2026: "there should be some walls visible from outside that would mark a space to accommodate the aircraft"):
// each plate is its own mesh and rides its well with the fighter, 22 m down to the stowage deck under the bay.
const LIFT = { drop: STOW.clear + BAY.wall, spd: 3, idle: 5, rest: 2.2, near: 900 };   // drop: deck top to stowage floor; rest: a parked Gidon's height over the plate
BAY.lifts = BAY.wellX.map(dx =>   // x +-100 until build BE; +-72 keeps them between the alert lanes (pads 1 and 5) and your outer pads' lanes (2 and 4)
   ({ p: new THREE.Vector3(BAY.c.x + dx, BAY.floor, BAY.c.z + BAY.wellZ), by: null, y: 0 }));
MATS.stowLamp ||= new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe2b0).multiplyScalar(1.6), toneMapped: false });
{ const k = new Kit(), c = BAY.c, f = BAY.floor, Y0 = c.y - BAY.hy, FL = f - LIFT.drop, H = STOW.clear + STOW.slab, zc = c.z + (STOW.z0 + STOW.z1) / 2, D = STOW.z1 - STOW.z0, W = 2 * STOW.hx, t = STOW.wall, zf = c.z + STOW.z1 - t / 2, zb = c.z + STOW.z0 + t / 2;
  for (const L of BAY.lifts) { const p = L.p, pk = new Kit();
    for (const s of [-1, 1]) { k.add('hazard', box(22, 0.6, 1.5), [p.x, p.y + 0.3, p.z + s * 10.25]); k.add('hazard', box(1.5, 0.6, 22), [p.x + s * 10.25, p.y + 0.3, p.z]); }
    pk.add('stnDark', box(19, 1.2, 19), [0, -0.35, 0]); pk.add('stnRust', box(19.3, 0.5, 19.3), [0, -1.2, 0]);
    for (const s of [-1, 1]) pk.add('hazard', box(13, 0.06, 0.7), [0, 0.28, s * 6.5]);
    L.g = pk.build(); L.g.position.copy(p); station.add(L.g);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { k.add('stnRust', box(0.9, STOW.clear, 0.9), [p.x + sx * 10.6, Y0 - STOW.clear / 2, p.z + sz * 10.6]);   // guide columns under the deck
      k.add('stowLamp', box(0.25, BAY.wall - 1.5, 0.25), [p.x + sx * (BAY.wellH - 0.1), f - BAY.wall / 2, p.z + sz * (BAY.wellH - 0.1)]); }   // lamp strips down the corners of the well
    glow(0xffd9a0, 46, [p.x, Y0 - 5, p.z], station, 0.4); }
  // the stowage deck: floor, back and side walls, a front wall with a glazed strip, ribs outside
  k.add('hangar', box(W, STOW.slab, D), [c.x, FL - STOW.slab / 2, zc]);
  k.add('stnDark', box(W, H, t), [c.x, Y0 - H / 2, zb]); for (const s of [-1, 1]) k.add('stnDark', box(t, H, D), [c.x + s * (STOW.hx - t / 2), Y0 - H / 2, zc]);
  k.add('hangar', box(W - 2 * t - 0.4, STOW.clear, 0.3), [c.x, Y0 - STOW.clear / 2, zb + t / 2 + 0.2]); for (const s of [-1, 1]) k.add('hangar', box(0.3, STOW.clear, D - 2 * t), [c.x + s * (STOW.hx - t - 0.2), Y0 - STOW.clear / 2, zc]);   // lit liners
  { const wy0 = FL + 0.6, wy1 = FL + 5.2, ww = 156;   // the window: a Gidon's whole height shows through it, under the bay's sill
    k.add('stnDark', box(W, wy0 - (FL - STOW.slab), t), [c.x, (wy0 + FL - STOW.slab) / 2, zf]); k.add('stnDark', box(W, Y0 - wy1, t), [c.x, (Y0 + wy1) / 2, zf]);
    for (const s of [-1, 1]) k.add('stnDark', box((W - ww) / 2, wy1 - wy0, t), [c.x + s * (ww / 2 + (W - ww) / 4), (wy0 + wy1) / 2, zf]);
    k.add('glass', box(ww, wy1 - wy0, 0.25), [c.x, (wy0 + wy1) / 2, zf]);
    for (let x = -ww / 2 + 26; x < ww / 2 - 1; x += 26) k.add('stnDark', box(1, wy1 - wy0, t + 0.6), [c.x + x, (wy0 + wy1) / 2, zf]);
    k.add('stnRust', box(ww + 4, 0.7, t + 1.2), [c.x, wy0 - 0.35, zf]); k.add('stnRust', box(ww + 4, 0.7, t + 1.2), [c.x, wy1 + 0.35, zf]);
    decal(textTex(['FIGHTER STOWAGE  ' + 'מחסן'], 1024, 64, { size: 46, color: '#f1e9d2' }), 44, 2.75, [c.x, FL - 1.3, c.z + STOW.z1 + 0.06], [0, 0, 0], station); }
  for (let x = -STOW.hx + 13; x <= STOW.hx - 12; x += 26) { k.add('stnDark', bbox(2.4, H + 1.5, 1.6, 0.3), [c.x + x, Y0 - H / 2 - 0.75, zb - t / 2 - 0.6]); k.add('stnDark', bbox(2.4, 1.6, D + 2, 0.3), [c.x + x, FL - STOW.slab - 0.6, zc]); }   // back ribs, belly ribs
  for (const s of [-1, 1]) for (let z = STOW.z0 + 10; z < STOW.z1; z += 21) k.add('stnDark', bbox(1.6, H + 1.5, 2.4, 0.3), [c.x + s * (STOW.hx + 0.6), Y0 - H / 2 - 0.75, c.z + z]);   // side ribs
  for (const z of [-12, 12]) k.add('stowLamp', box(W - 30, 0.25, 0.7), [c.x, Y0 - 0.2, c.z + BAY.wellZ + z]);   // two lamp strips on the stowage ceiling
  for (const x of [-45, 15]) k.add('hazard', box(0.5, 0.06, 16), [c.x + x - 6, FL + 0.05, c.z + BAY.wellZ]);
  station.add(k.build());
  for (const x of [-40, 40]) glow(0xffd9a0, 60, [c.x + x, Y0 - 5, c.z + BAY.wellZ], station, 0.3);
  // two Gidons in stowage, seen through the window and down the wells; drawn only when you are near
  BAY.stowed = [[-45, '61', 'cap'], [15, '62', 'strike']].map(([x, num, stores]) => { const g = buildGidon({ name: 'גדעון', num, kills: false, emblem: 'navy', stores }); g.position.set(c.x + x, FL + LIFT.rest, c.z + BAY.wellZ); g.rotation.y = Math.PI; g.visible = false; station.add(g); return g; }); }
// each frame: a plate follows the ship it carries; an empty plate goes to fetch a ship waiting below, or back up flush with the deck
function liftStep(dt) { const f = BAY.floor, near = S.pos.distanceTo(BAY.c) < LIFT.near; for (const g of BAY.stowed) g.visible = near;
  for (const L of BAY.lifts) { const e = L.by && L.by.bay && L.by.bay.lift === L && !L.by.dead ? L.by : null; let want = 0;
    if (e) { const R = e.bay, P = e.obj.position, on = Math.abs(P.x - L.p.x) < 1.5 && Math.abs(P.z - L.p.z) < 1.5, py = clamp(P.y - LIFT.rest - f, -LIFT.drop, 0);
      if (R.out && R.i === 0 && on && L.y > py + 0.05) { want = py; P.y = f - LIFT.drop + LIFT.rest; e.spd = 0; e.vel.set(0, 0, 0); }   // the ship waits on the stowage floor until its plate comes down for it
      else if (on) { L.y = py; want = py; } }
    if (L.y !== want) L.y += clamp(want - L.y, -LIFT.idle * dt, LIFT.idle * dt);
    L.g.position.y = f + L.y; } }
{ const fn = updateLife; updateLife = function (dt) { guard('life', fn, dt); liftStep(dt); }; }
// the bay and the 150 m in front of its mouth: no hull push here; fighters are held inside the hollow instead
function bayZone(p) { const { c, hx, hy, hz, wall: w } = BAY; return Math.abs(p.x - c.x) < hx - w && Math.abs(p.y - c.y) < hy - w && p.z - c.z > -hz + w && p.z - c.z < hz + 150; }
function bayClamp(e) { const P = e.obj.position, { c, hx, hy, hz, wall: w } = BAY, mx = hx - w - 8, my = hy - w - 3;
  const x = clamp(P.x - c.x, -mx, mx), y = clamp(P.y - c.y, -my, my), z = Math.max(P.z - c.z, -hz + w + 8);
  if (x !== P.x - c.x) e.vel.x = 0; if (y !== P.y - c.y) e.vel.y = 0; if (z !== P.z - c.z) e.vel.z = Math.max(0, e.vel.z); P.set(c.x + x, c.y + y, c.z + z); }
// keep a fighter off the big hulls: push out along the surface normal (the sd gradient), as hard as before
// Build BQ: a fighter flying free (a chase, a formation slot on you while you are docked) is kept out of the bay as if it were a closed box; only the lanes of the rails go in.
function bayShut(e, dt) { const P = e.obj.position, { c, hx, hy, hz } = BAY, dx = P.x - c.x, dy = P.y - c.y, dz = P.z - c.z, d = Math.max(Math.abs(dx) - hx, Math.abs(dy) - hy, Math.abs(dz) - hz); if (d >= 60) return false;
  const n = _xc.set(0, 0, 0); if (dz > 0 && Math.abs(dx) < hx + 30 && Math.abs(dy) < hy + 30) n.z = 1; else if (Math.abs(dx) - hx >= Math.abs(dy) - hy && Math.abs(dx) - hx >= Math.abs(dz) - hz) n.x = Math.sign(dx) || 1; else if (Math.abs(dy) - hy >= Math.abs(dz) - hz) n.y = Math.sign(dy) || 1; else n.z = Math.sign(dz) || 1;
  P.addScaledVector(n, Math.min((60 - d) * 0.5, 220 * dt)); const vn = e.vel.dot(n); if (vn < 0) e.vel.addScaledVector(n, -vn); e.vel.addScaledVector(n, 40 * dt); return true; }
function fighterAvoid(e, dt) { const P = e.obj.position; if (bayShut(e, dt)) return; if (bayZone(P)) { bayClamp(e); return; }
  for (const so of SOLIDS) { if (!so.o.visible) continue; const d = hullSd(so, P); if (d >= 60) continue; const h = 2;
    const n = _xc.set(hullSd(so, _xb.copy(P).setX(P.x + h)) - hullSd(so, _xb.copy(P).setX(P.x - h)), hullSd(so, _xb.copy(P).setY(P.y + h)) - hullSd(so, _xb.copy(P).setY(P.y - h)), hullSd(so, _xb.copy(P).setZ(P.z + h)) - hullSd(so, _xb.copy(P).setZ(P.z - h)));
    if (n.lengthSq() < 1e-8) n.copy(P).sub(so.o.position); n.normalize(); P.addScaledVector(n, (60 - d) * 0.5); e.vel.addScaledVector(n, 40 * dt); } }
// a flight member in the bay flies its flight's steering, never a fight
function bayHeld(e) { return !!(e.flt && (e.bay || bayZone(e.obj.position))); }
// ----- rails: a fixed path flown exactly, speed set so the ship slows smoothly to each point's speed -----
function lookQ(dir, out) { _xm.lookAt(_xb.set(0, 0, 0), dir, _xUp); return out.setFromRotationMatrix(_xm); }
const railPt = (x, y, z, v, o = {}) => Object.assign({ p: new THREE.Vector3(x, y, z), v }, o);
function railStart(e, pts, o) { e.bay = Object.assign({ pts, i: 0, dir: new THREE.Vector3(0, 0, -1).applyQuaternion(e.obj.quaternion) }, o); e.tgt = null; e.st = 'patrol'; e.w.set(0, 0, 0); e.noAvoid = true; }
function railStep(e, dt) { const R = e.bay, P = e.obj.position, n = R.pts[R.i], last = R.i === R.pts.length - 1;
  const to = _xa.copy(n.p).sub(P), dist = to.length(), cap = Math.min(n.vmax || 400, Math.sqrt(n.v * n.v + 20 * dist));
  e.spd = Math.max(Math.min(cap, e.spd + 25 * dt), dist > 0.05 ? 0.8 : 0); const step = e.spd * dt;
  if (R.steer && R.i === 0) {   // the first leg from wherever the ship is: turn onto it at no more than 0.6 rad/s, so there is no snap
    const want = to.multiplyScalar(1 / Math.max(dist, 1e-3)), ang = R.dir.angleTo(want); if (ang > 1e-4) R.dir.lerp(want, Math.min(1, 0.6 * dt / ang)).normalize();
    P.addScaledVector(R.dir, step); if (dist < Math.max(25, e.spd * 0.6)) R.i++; }
  else if (step >= dist) { P.copy(n.p); if (!last) R.i++; else if (!n.q || e.obj.quaternion.angleTo(n.q) < 0.03) { railEnd(e); return; } }
  else { R.dir.copy(to).multiplyScalar(1 / dist); P.addScaledVector(R.dir, step); }
  e.obj.quaternion.slerp(n.q || lookQ(R.dir, _xq), 1 - Math.exp(-dt * (n.q ? 1.6 : 2.5)));
  e.vel.copy(R.dir).multiplyScalar(e.spd);
  for (const gl of e.obj.userData.glows || []) gl.material.opacity = 0.5 + 0.5 * clamp(e.spd / FIGHTER.max, 0, 1); }
function railEnd(e) { const R = e.bay; e.bay = null; if (R.lift && R.lift.by === e) R.lift.by = null;
  if (R.out) { e.spd = R.pts[R.pts.length - 1].v; e.vel.set(0, 0, -1).applyQuaternion(e.obj.quaternion).multiplyScalar(e.spd); e.w.set(0, 0, 0); e.launchT = clockT - 8; e.noAvoid = false; return; }   // launched: the ship is yours again
  wingPark(e.flt, e); }   // recovered: on the pad, or gone below decks on the lift
// the lane a member uses: the alert pair their own pads, everyone else a lift plate
function bayLane(F, e, reserve) { if (F.alert) { const p = BAY.pads[BAY.alert[F.members.indexOf(e) ? 1 : 0]]; return { x: p.x, z: p.z, deck: 2.2 }; }
  const free = l => !l.by || l.by === e || l.by.dead || !l.by.bay;   // a lift is held only while its ship is on the rail
  const pref = BAY.lifts[F.members.indexOf(e) ? 1 : 0], L = free(pref) ? pref : BAY.lifts.find(free);
  if (!L) return null; if (reserve) L.by = e; return { x: L.p.x, z: L.p.z, deck: LIFT.rest - LIFT.drop, lift: L }; }   // on the stowage floor under the bay (-4.5, inside the deck slab, until build BP)
// launch: up off the pad (or up out of the deck on the lift), out along the lane, released 400 m past the mouth at 150 m/s
function bayLaunchOK(F) { if (F.alert) return true; const n = F.members.filter(e => !e.dead).length; return BAY.lifts.filter(l => !l.by || l.by.dead || !l.by.bay).length >= n; }
function bayLaunch(F, e) { const f = BAY.floor, c = BAY.c, pts = [], L = BAY.lifts[F.members.indexOf(e) ? 1 : 0];
  const ln = F.alert && !e.obj.visible ? { x: L.p.x, z: L.p.z, deck: LIFT.rest - LIFT.drop, lift: L } : bayLane(F, e, true);   // a replacement for a lost alert ship was never on its pad: it comes up the lift
  e.bayFresh = true; e.obj.position.set(ln.x, f + ln.deck, ln.z); e.obj.quaternion.copy(PARK_Q); e.spd = 0; e.vel.set(0, 0, 0); e.obj.visible = true;
  if (ln.deck < 0) pts.push(railPt(ln.x, f + 2.2, ln.z, 0, { vmax: LIFT.spd, q: PARK_Q }));
  pts.push(railPt(ln.x, f + 10, ln.z, 0, { vmax: 3, q: PARK_Q }), railPt(ln.x, f + 12, BAY.mouth + 20, 70), railPt(ln.x, c.y - 10, BAY.mouth + 400, 150));
  if (ln.lift && !ln.lift.by) ln.lift.by = e;   // a replacement alert ship holds the plate it comes up on
  railStart(e, pts, { out: true, lift: ln.lift }); }
// recovery: line up 1.8 km out on your lane, fly it in, hover over the spot, turn to face the mouth, settle (and on a lift, sink below decks)
function bayRecover(F, e) { const P = e.obj.position, ln = bayLane(F, e, false), c = BAY.c, f = BAY.floor;
  const A0 = _xa.set(ln ? ln.x : c.x, c.y - 10, BAY.mouth + 1800);
  if (ln && P.distanceTo(A0) < 1500 && P.z > BAY.mouth + 900) { const L = bayLane(F, e, true), pts = [railPt(L.x, c.y - 10, BAY.mouth + 700, 70), railPt(L.x, f + 12, BAY.mouth + 20, 25), railPt(L.x, f + 10, L.z, 0, { vmax: 25 }), railPt(L.x, f + 2.2, L.z, 0, { vmax: 2.5, q: PARK_Q })];
    if (L.deck < 0) pts.push(railPt(L.x, f + L.deck, L.z, 0, { vmax: LIFT.spd, q: PARK_Q }));
    railStart(e, pts, { steer: true, lift: L.lift }); return null; }
  return { want: A0.clone().sub(P).normalize(), spd: P.distanceTo(A0) < 2500 ? 110 : WING.OUT, calm: true }; }   // no free lift: hold off the mouth until one is
if (Q.has('debug')) window.__doors = () => WING.homes.map(h => { const d = h.door(new THREE.Vector3()); let m = 1e9; for (const so of SOLIDS) m = Math.min(m, hullSd(so, d)); return h.name + ' ' + Math.round(m); });
if (Q.has('debug')) window.__bayView = (sec) => { spawnRaid(); for (let t = 0; t < sec; t += 1 / 30) { clockT += 1 / 30; flight(1 / 30); updateTraffic(1 / 30); updateWar(1 / 30); updateFleet(1 / 30); updateLife(1 / 30); }
  const p = BAY.pad(); S.pos.set(p.x, BAY.floor + 14, p.z - 40); S.q.setFromEuler(new THREE.Euler(-0.08, Math.PI, 0)); S.vel.set(0, 0, 0); S.spd = 0; S.thr = 0; paused = true;
  return WING.list.filter(F => F.home.bay).map(F => F.name + ' ' + F.members.map(e => e.obj.position.toArray().map(Math.round) + (e.bay ? ' rail' + e.bay.i : '')).join(' | ')); };
