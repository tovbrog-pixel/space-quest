// ===== GROUND CREW IN THE FIGHTER BAY (7 December 2026) =====
// Three service carts stand by the back wall. When you dock on pad two they drive out: the munitions cart reloads the left rails, then the right;
// the fuel cart tops up your boost tank; the repair cart mends the hull, with sparks and tool noise, or looks it over if you are unhurt.
// Missiles, fuel and hull come back as the carts finish, so leaving early leaves you short. Shields and guns recharge from station power on contact.
// A fourth cart hauls crates between the back wall and pad three while you are near, so the bay is never still. Nothing here runs when you are 2 km away or more.
// In the bay your radar and jammer stay off: the bay is a no-emission zone.
const CREW = { carts: [], hauler: null, svc: null, near: false, work: 0, moving: 0 };
const _cw1 = new THREE.Vector3(), _cw2 = new THREE.Vector3(), _cwQ = new THREE.Quaternion();
function buildCart(kind) { const k = new Kit(), g = new THREE.Group();
  k.add('frtYel', bbox(2.4, 1.0, 3.6, 0.15), [0, 0.75, 0]); k.add('stnDark', bbox(2.0, 1.1, 1.1, 0.12), [0, 1.65, -1.1]); k.add('glass', bbox(1.8, 0.55, 0.08, 0.02), [0, 1.85, -1.66]);
  for (const x of [-1.15, 1.15]) for (const z of [-1.2, 1.2]) k.add('black', cylZ(0.38, 0.38, 0.3, 12), [x, 0.38, z], [0, Math.PI / 2, 0]);
  k.add('hazard', new THREE.BoxGeometry(2.45, 0.22, 0.2), [0, 0.5, 1.85]);
  if (kind === 'msl') { k.add('stnDark', bbox(1.8, 0.2, 2.2, 0.05), [0, 1.35, 0.6]); for (const x of [-0.45, 0.45]) { k.add('ord', cylZ(0.11, 0.11, 2.4, 10), [x, 1.6, 0.6]); k.add('red', new THREE.SphereGeometry(0.11, 8, 6), [x, 1.6, -0.6]); } k.add('steel', bbox(0.3, 1.6, 0.3, 0.05), [0.9, 2.0, 1.5]); }
  if (kind === 'fuel') { k.add('stnRust', cylZ(0.75, 0.75, 2.4, 16), [0, 1.75, 0.6]); k.add('black', cylZ(0.12, 0.12, 0.8, 8), [0.9, 1.4, 1.7], [0, Math.PI / 2, 0]); }
  if (kind === 'fix') { k.add('stnDark', bbox(1.9, 0.9, 1.8, 0.1), [0, 1.7, 0.7]); k.add('steel', bbox(0.25, 2.2, 0.25, 0.05), [0.7, 2.6, 1.3]); k.add('steel', bbox(0.2, 0.2, 1.8, 0.05), [0.7, 3.6, 0.5]); }
  if (kind === 'haul') { k.add('stnDark', bbox(2.2, 0.15, 2.4, 0.05), [0, 1.3, 0.5]); g.userData.load = new THREE.Mesh(bbox(1.8, 1.4, 1.8, 0.1), MATS.stnRust); g.userData.load.position.set(0, 2.1, 0.5); g.add(g.userData.load); }
  g.add(k.build(false)); g.userData.beacon = glow(0xffa020, 1.6, [0, 2.35, -1.1], g, 0); return g; }
function crewInit() { const { c, hz, wall } = BAY, back = c.z - hz + wall + 14, pad = BAY.pads[1];
  [['msl', -14], ['fuel', 10], ['fix', 24]].forEach(([kind, dx]) => { const g = buildCart(kind), home = new THREE.Vector3(pad.x + dx, BAY.floor, back); g.position.copy(home); station.add(g);
    CREW.carts.push({ kind, g, home, path: [], task: null, t: 0, spd: 0 }); });
  const hg = buildCart('haul'), hh = new THREE.Vector3(c.x + 60, BAY.floor, back); hg.position.copy(hh); station.add(hg); CREW.hauler = { kind: 'haul', g: hg, home: hh, path: [], t: 6, spd: 0, out: false }; }
// a service spot beside the docked ship: x right, z aft, in the ship's own frame, turned into the bay's frame
function crewSpot(x, z) { const p = BAY.pads[1]; return _cw1.set(x, 0, z).applyQuaternion(DOCK_Q).add(p).setY(BAY.floor).clone(); }
function cartGo(cart, pts) { cart.path = pts.map(p => p.clone()); }
function cartStep(cart, dt) { if (!cart.path.length) { cart.spd = Math.max(0, cart.spd - dt * 4); return true; }
  const tgt = cart.path[0], to = _cw2.copy(tgt).sub(cart.g.position); to.y = 0; const d = to.length();
  if (d < 0.4) { cart.path.shift(); return !cart.path.length; }
  cart.spd = Math.min(5, cart.spd + dt * 3, d * 1.2); to.normalize(); const yaw = Math.atan2(-to.x, -to.z); let dy = yaw - cart.g.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  cart.g.rotation.y += clamp(dy, -dt * 1.8, dt * 1.8); if (Math.abs(dy) < 0.6) cart.g.position.addScaledVector(to, cart.spd * dt); return false; }
function railsOn(side) { const n0 = S.msl; RAILS.forEach(m => { if (Math.sign(m.position.x) === side) m.visible = true; }); S.msl = RAILS.filter(m => m.visible).length; if (S.msl > n0) worldEvent('rearm', { n: S.msl - n0 }); }
function serviceStart() { if (!CREW.carts.length) return; const lane = (x) => crewSpot(x, 11), L = crewSpot(-8.5, 1), R = crewSpot(8.5, 1);   /* spots far enough out to see from the seat */
  CREW.svc = { t: 0, done: { msl: false, fuel: false, fix: false } }; log('ground crew out: missiles ' + S.msl + ' of ' + RAILS.length + ', hull ' + Math.round(S.armor * 100) + '%');
  for (const c of CREW.carts) { c.t = 0; c.task = 'out';
    if (c.kind === 'msl') { c.stops = [{ at: L, side: -1 }, { at: R, side: 1 }]; cartGo(c, [lane(-9), L]); }
    if (c.kind === 'fuel') cartGo(c, [lane(9), crewSpot(9, -4), crewSpot(5, -10)]);   /* ahead and to your right */
    if (c.kind === 'fix') cartGo(c, [lane(-12), crewSpot(-12, -4), crewSpot(-5, -10)]); } }   /* ahead and to your left */
function serviceEnd(early) { for (const c of CREW.carts) { c.task = 'home'; const sx = Math.sign(_cw1.copy(c.g.position).sub(BAY.pads[1]).applyQuaternion(_cwQ.copy(DOCK_Q).invert()).x) || 1; cartGo(c, [crewSpot(sx * 12, c.g.position.distanceTo(crewSpot(0, -10)) < 9 ? -4 : 1), crewSpot(sx * 12, 11), c.home]); }
  if (CREW.svc) worldEvent('repair', { at: 'Shilo', armor: +S.armor.toFixed(2), msl: S.msl, early: !!early });
  if (CREW.svc && !early) { say('Service complete: missiles ' + S.msl + ' of ' + RAILS.length + ', fuel full, hull ' + Math.round(S.armor * 100) + '%. Comms: Request departure.'); log('ground crew done: missiles ' + S.msl + ', hull ' + Math.round(S.armor * 100) + '%'); }
  if (early && CREW.svc) log('ground crew called back: you left with missiles ' + S.msl + ', hull ' + Math.round(S.armor * 100) + '%'); CREW.svc = null; }
function updateCrew(dt) { if (!CREW.carts.length) { if (!LIFE.ready) return; crewInit(); }
  const inB = insideBay(S.pos, 0), near = S.docked || BAY.phase || S.pos.distanceTo(BAY.c) < 2000; CREW.near = near; CREW.work = 0; CREW.moving = 0;
  if (inB || S.docked || BAY.phase === 'settle') { if (!S.emcon || S.jam) { S.emcon = true; S.jam = false; say('Radar and jammer off: no emissions in the bay'); } }
  if (!near) return;
  // service: starts when you are on the pad, ends when every cart is done or you leave
  if (S.docked && !CREW.svc && !CREW.served) { CREW.served = true; serviceStart(); } if (!S.docked && !BAY.phase) CREW.served = false;
  if (CREW.svc && !S.docked) serviceEnd(true);
  const sv = CREW.svc;
  for (const c of CREW.carts) { const arrived = cartStep(c, dt); if (c.spd > 0.3) CREW.moving++;
    const beacon = c.g.userData.beacon; beacon.material.opacity = c.task && c.task !== 'idle' ? (((LIFE.t * 2.5) | 0) % 2 ? 0.9 : 0.1) : 0;
    if (!sv || c.task !== 'out' || !arrived) { if (c.task === 'home' && arrived) c.task = 'idle'; continue; }
    c.t += dt; CREW.work++;
    if (c.kind === 'msl') { const st = c.stops[0]; if (c.t > 5) { railsOn(st.side); sound.cue('thunk', c.g.position.clone().applyMatrix4(station.matrix)); c.stops.shift(); c.t = 0;
        if (c.stops.length) cartGo(c, [crewSpot(-8.5, 11), crewSpot(8.5, 11), c.stops[0].at]); else { sv.done.msl = true; c.task = 'wait'; } } }
    if (c.kind === 'fuel') { S.boost = Math.min(1, S.boost + dt / 8); if (c.t > 8) { S.boost = 1; sv.done.fuel = true; c.task = 'wait'; } }
    if (c.kind === 'fix') { const need = S.armor < 0.999; if (need) { S.armor = Math.min(1, S.armor + dt / 14); if (Math.random() < dt * 9) spark(c.g.position.clone().add(_cw1.set(0.7, 3.4, -0.6).applyQuaternion(c.g.quaternion)).applyMatrix4(station.matrix), 6, 4, 0xffe0a0, 0.4); }
      if ((!need && c.t > 4) || S.armor >= 0.999 && c.t > 4) { sv.done.fix = true; c.task = 'wait'; } } }
  if (sv && sv.done.msl && sv.done.fuel && sv.done.fix) serviceEnd(false);
  // the crate hauler: out to pad three and back, a crate on the way out, empty on the way home
  const h = CREW.hauler; if (h) { h.t -= dt; const arrived = cartStep(h, dt); if (h.spd > 0.3) CREW.moving++; h.g.userData.beacon.material.opacity = h.path.length ? (((LIFE.t * 2.5) | 0) % 2 ? 0.9 : 0.1) : 0;
    if (arrived && h.t < 0) { h.out = !h.out; const p3 = BAY.pads[2]; cartGo(h, h.out ? [_cw1.set(p3.x - 10, BAY.floor, BAY.pads[1].z - 30), _cw2.set(p3.x - 22, BAY.floor, p3.z + 4)] : [_cw1.set(p3.x - 10, BAY.floor, BAY.pads[1].z - 30), h.home]); h.g.userData.load.visible = h.out; h.t = 12 + Math.random() * 20; } }
  sound.bay(S.docked || inB ? 1 : 0, CREW.moving, CREW.work, dt); }
