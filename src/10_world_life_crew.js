// ===== GROUND CREW IN THE FIGHTER BAY (7 December 2026) =====
// Three service carts stand by the back wall. When you dock (on whichever pad Shilo gave you, from build BE) they drive out: the munitions cart reloads the left rails, then the right;
// the fuel cart tops up your boost tank; the repair cart mends the hull, with sparks and tool noise, or looks it over if you are unhurt.
// Missiles, fuel and hull come back as the carts finish, so leaving early leaves you short. Shields and guns recharge from station power on contact.
// A fourth cart hauls crates between the back wall and pad three while you are near, so the bay is never still. Nothing here runs when you are 2 km away or more.
// In the bay your radar and jammer stay off: the bay is a no-emission zone.
// A fourth service cart, the diagnostic cart (added later on 7 Dec 2026), rolls round to stand ahead of your nose where you can see it, runs a cable to the nose and
// tests every system while you wait: the cockpit screens flash, then each one steps through its own checks (12_displays.js, drawDiag).
const CREW = { carts: [], hauler: null, svc: null, near: false, work: 0, moving: 0, diag: null };
// Service sites (11 Dec 2026): Shilo's bay and, from build AZ, Yehoshua's hangar (11_xyeh.js). Each site has its own carts in its own frame (par),
// with its pad, deck height and parked heading (q) given in that frame. CS is the site the crew code is working on this frame.
const SITE_SHILO = { id: 'shilo', name: 'Shilo', par: station, pad: () => BAY.pad(), floor: () => BAY.floor, q: DOCK_Q, back: () => BAY.c.z - BAY.hz + BAY.wall + 14,
  inside: () => insideBay(S.pos, 0), here: () => (S.docked && S.dockAt !== 'yeh') || !!BAY.phase, near: () => S.pos.distanceTo(BAY.c) < 2000, hauler: true, crew: { carts: [], hauler: null, cable: null } };
const SITES = [SITE_SHILO]; let CS = SITE_SHILO;
const _cw1 = new THREE.Vector3(), _cw2 = new THREE.Vector3(), _cwQ = new THREE.Quaternion();
// mil (Yehoshua's hangar, build BC): Tov on the BA flight wanted them to look military, not like Shilo's. Olive drab armour, a low cab with vision slits,
// six wheels behind side skirts, a push bar, a whip aerial and a hull number; payloads in drab or gunmetal. Shilo's yellow carts are unchanged.
function buildCart(kind, mil) { const k = new Kit(), g = new THREE.Group(), body = mil ? 'milDrab' : 'frtYel';
  if (!mil) { k.add('frtYel', bbox(2.4, 1.0, 3.6, 0.15), [0, 0.75, 0]); k.add('stnDark', bbox(2.0, 1.1, 1.1, 0.12), [0, 1.65, -1.1]); k.add('glass', bbox(1.8, 0.55, 0.08, 0.02), [0, 1.85, -1.66]);
    for (const x of [-1.15, 1.15]) for (const z of [-1.2, 1.2]) k.add('black', cylZ(0.38, 0.38, 0.3, 12), [x, 0.38, z], [0, Math.PI / 2, 0]);
    k.add('hazard', new THREE.BoxGeometry(2.45, 0.22, 0.2), [0, 0.5, 1.85]); }
  else { k.add('milDrab', bbox(2.7, 0.95, 4.0, 0.06), [0, 0.85, 0]);   /* hull: wider and lower, hard edges */
    k.add('milDrab', box(2.6, 0.12, 0.9), [0, 1.12, -2.25], [-0.55, 0, 0]);   /* sloped glacis at the nose */
    k.add('milDrab', bbox(2.1, 0.75, 1.3, 0.05), [0, 1.68, -1.15]); k.add('milDrab', box(2.0, 0.1, 0.5), [0, 1.62, -1.95], [-0.7, 0, 0]);   /* low armoured cab, raked front */
    k.add('black', box(1.5, 0.12, 0.06), [0, 1.82, -1.82]); for (const x of [-1.07, 1.07]) k.add('black', box(0.06, 0.12, 0.7), [x, 1.82, -1.15]);   /* vision slits */
    for (const x of [-1.32, 1.32]) for (const z of [-1.35, 0, 1.35]) { k.add('black', cylZ(0.44, 0.44, 0.36, 12), [x, 0.44, z], [0, Math.PI / 2, 0]); k.add('gunDark', cylZ(0.2, 0.2, 0.38, 8), [x, 0.44, z], [0, Math.PI / 2, 0]); }
    for (const x of [-1.42, 1.42]) k.add('gunDark', box(0.06, 0.4, 3.9), [x, 0.95, 0]);   /* side skirts over the wheel tops */
    k.add('gunDark', box(2.4, 0.16, 0.16), [0, 0.6, -2.35]); for (const x of [-0.9, 0.9]) k.add('gunDark', box(0.16, 0.5, 0.16), [x, 0.75, -2.3]);   /* push bar */
    k.add('gunDark', box(2.7, 0.2, 0.25), [0, 0.5, 2.05]); k.add('steel', cylZ(0.015, 0.025, 2.2, 5).rotateX(Math.PI / 2), [-0.85, 3.15, -0.7]);   /* rear bumper, whip aerial */
    for (const x of [-1.37, 1.37]) k.add('milDrab', box(0.2, 0.5, 0.36), [x * 1.0, 1.55, 1.75]);   /* stowage boxes */
    const nc = document.createElement('canvas'); nc.width = 128; nc.height = 64; const ng = nc.getContext('2d'); ng.fillStyle = '#e8e4d2'; ng.font = '700 46px Oxanium, sans-serif'; ng.textAlign = 'center';
    ng.fillText({ msl: '1-04', fuel: '1-07', fix: '1-11', diag: '1-02', haul: '1-15' }[kind] || '1-00', 64, 48); const nt = new THREE.CanvasTexture(nc); nt.colorSpace = THREE.SRGBColorSpace;
    for (const s of [-1, 1]) { const n = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.45), new THREE.MeshBasicMaterial({ map: nt, transparent: true, toneMapped: false })); n.position.set(s * 1.36, 1.0, 0.6); n.rotation.y = s * Math.PI / 2; g.add(n); } }
  if (kind === 'msl') { k.add('stnDark', bbox(1.8, 0.2, 2.2, 0.05), [0, 1.35, 0.6]); for (const x of [-0.45, 0.45]) { k.add('ord', cylZ(0.11, 0.11, 2.4, 10), [x, 1.6, 0.6]); k.add('red', new THREE.SphereGeometry(0.11, 8, 6), [x, 1.6, -0.6]); } k.add('steel', bbox(0.3, 1.6, 0.3, 0.05), [0.9, 2.0, 1.5]); }
  if (kind === 'fuel') { k.add(mil ? 'milDrab' : 'stnRust', cylZ(0.75, 0.75, 2.4, 16), [0, 1.75, 0.6]); k.add('black', cylZ(0.12, 0.12, 0.8, 8), [0.9, 1.4, 1.7], [0, Math.PI / 2, 0]); }
  if (kind === 'fix') { k.add('stnDark', bbox(1.9, 0.9, 1.8, 0.1), [0, 1.7, 0.7]); k.add('steel', bbox(0.25, 2.2, 0.25, 0.05), [0.7, 2.6, 1.3]); k.add('steel', bbox(0.2, 0.2, 1.8, 0.05), [0.7, 3.6, 0.5]); }
  if (kind === 'diag') { const sh = mil ? 'milDrab' : 'shWhite'; if (!mil) { k.add(sh, bbox(2.6, 1.1, 3.0, 0.3), [0, 0.8, 0]); k.add('capTek', box(2.66, 0.25, 3.05), [0, 1.05, 0]); } k.add(sh, bbox(2.0, 0.9, 1.4, mil ? 0.05 : 0.3), [0, mil ? 1.75 : 1.75, 0.6]);
    k.add('steel', bbox(0.24, 3.4, 0.24, 0.05), [0, 3.6, 0.9]);   /* a tall mast, so the screen shows over your nose */ k.add('steel', bbox(0.2, 0.2, 1.6, 0.05), [0, 1.6, -1.9]); k.add('stnDark', bbox(0.5, 0.5, 0.4, 0.1), [0, 1.6, -2.7]);
    const sc = document.createElement('canvas'); sc.width = 256; sc.height = 128; const st = new THREE.CanvasTexture(sc); st.colorSpace = THREE.SRGBColorSpace;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3), new THREE.MeshBasicMaterial({ map: st, toneMapped: false })); scr.position.set(0, 5.0, 0.95); scr.rotation.set(-0.15, Math.PI, 0); g.add(scr);   // faces the ship it serves
    k.add('stnDark', bbox(2.75, 1.45, 0.12, 0.04), [0, 5.0, 1.02]); g.userData.screen = { c: sc, g: sc.getContext('2d'), t: st, k: '' }; for (const x of [-1.15, 1.15]) glow(0x5ab8ff, 1.1, [x, 1.4, -1.5], g, 0.9); glow(0x5ab8ff, 1.6, [0, 5.85, 0.9], g, 0.8); }
  if (kind === 'haul') { k.add('stnDark', bbox(2.2, 0.15, 2.4, 0.05), [0, 1.3, 0.5]); g.userData.load = new THREE.Mesh(bbox(1.8, 1.4, 1.8, 0.1), MATS.stnRust); g.userData.load.position.set(0, 2.1, 0.5); g.add(g.userData.load); }
  g.add(k.build(false)); g.userData.beacon = glow(0xffa020, 1.6, [0, 2.35, -1.1], g, 0); return g; }
// a warship's cart: built military (buildCart's mil branch), with a red beacon where Shilo's is amber
function cartMil(g) { if (g.userData.beacon) g.userData.beacon.material.color.setHex(0xff3a2a); }
function crewInit() { const K = CS.crew, back = CS.back(), pad = CS.pad(), P = CS.par, mil = !!CS.mil;
  [['msl', -14], ['fuel', 10], ['fix', 24], ['diag', -30]].forEach(([kind, dx]) => { const g = buildCart(kind, mil), home = new THREE.Vector3(pad.x + dx, CS.floor(), back); if (mil) cartMil(g); g.position.copy(home); P.add(g);
    K.carts.push({ kind, g, home, path: [], task: null, t: 0, spd: 0 }); });
  K.cable = new THREE.Mesh(new THREE.BufferGeometry(), MATS.black || new THREE.MeshStandardMaterial({ color: 0x111111 })); K.cable.visible = false; P.add(K.cable); diagScreen(K.carts.find(x => x.kind === 'diag'), 0); if (!CS.hauler) return;
  const hg = buildCart('haul'), hh = new THREE.Vector3(BAY.c.x + 60, BAY.floor, back); hg.position.copy(hh); station.add(hg); K.hauler = { kind: 'haul', g: hg, home: hh, path: [], t: 6, spd: 0, out: false }; }
// a service spot beside the docked ship: x right, z aft, in the ship's own frame, turned into the bay's frame
function crewSpot(x, z) { const p = CS.pad(); return _cw1.set(x, 0, z).applyQuaternion(CS.q).add(p).setY(CS.floor()).clone(); }
function cartGo(cart, pts) { cart.path = pts.map(p => p.clone()); }
function cartStep(cart, dt) { if (!cart.path.length) { cart.spd = Math.max(0, cart.spd - dt * 4); return true; }
  const tgt = cart.path[0], to = _cw2.copy(tgt).sub(cart.g.position); to.y = 0; const d = to.length();
  if (d < 0.4) { cart.path.shift(); return !cart.path.length; }
  cart.spd = Math.min(5, cart.spd + dt * 3, d * 1.2); to.normalize(); const yaw = Math.atan2(-to.x, -to.z); let dy = yaw - cart.g.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  cart.g.rotation.y += clamp(dy, -dt * 1.8, dt * 1.8); if (Math.abs(dy) < 0.6) cart.g.position.addScaledVector(to, cart.spd * dt); return false; }
function railsOn(side) { RAILS.forEach(m => { if (Math.sign(m.position.x) === side) m.visible = true; }); S.msl = RAILS.filter(m => m.visible).length; }
function serviceStart() { if (!CS.crew.carts.length) return; const lane = (x) => crewSpot(x, 11), L = crewSpot(-8.5, 1), R = crewSpot(8.5, 1);   /* spots far enough out to see from the seat */
  CREW.svcAt = CS; CREW.svc = { t: 0, done: { msl: false, fuel: false, fix: false, diag: false } }; log('ground crew out: missiles ' + S.msl + ' of ' + RAILS.length + ', hull ' + Math.round(S.armor * 100) + '%');
  for (const c of CS.crew.carts) { c.t = 0; c.task = 'out';
    if (c.kind === 'msl') { c.stops = [{ at: L, side: -1 }, { at: R, side: 1 }]; cartGo(c, [lane(-9), L]); }
    if (c.kind === 'fuel') cartGo(c, [lane(9), crewSpot(9, -4), crewSpot(5, -10)]);   /* ahead and to your right */
    if (c.kind === 'fix') cartGo(c, [lane(-12), crewSpot(-12, -4), crewSpot(-5, -10)]);
    if (c.kind === 'diag') cartGo(c, [lane(-16), crewSpot(-16, -4), crewSpot(-16, -18), crewSpot(0, -18), crewSpot(0, -15)]); } }   /* round the left side to stand ahead of the nose */
function serviceEnd(early) { diagStop(); for (const c of CS.crew.carts) { c.task = 'home'; if (c.kind === 'diag') { cartGo(c, [crewSpot(0, -18), crewSpot(-16, -18), crewSpot(-16, 11), c.home]); continue; } const sx = Math.sign(_cw1.copy(c.g.position).sub(CS.pad()).applyQuaternion(_cwQ.copy(CS.q).invert()).x) || 1; cartGo(c, [crewSpot(sx * 12, c.g.position.distanceTo(crewSpot(0, -10)) < 9 ? -4 : 1), crewSpot(sx * 12, 11), c.home]); }
  if (CREW.svc && !early) { say('Service complete: missiles ' + S.msl + ' of ' + RAILS.length + ', fuel full, hull ' + Math.round(S.armor * 100) + '%. Comms: Request departure.'); log('ground crew done: missiles ' + S.msl + ', hull ' + Math.round(S.armor * 100) + '%'); }
  if (early && CREW.svc) log('ground crew called back: you left with missiles ' + S.msl + ', hull ' + Math.round(S.armor * 100) + '%'); CREW.svc = null; }
function updateCrew(dt) { if (!LIFE.ready) return; CREW.work = 0; CREW.moving = 0; CREW.near = false; let lvl = 0;
  for (const st of SITES) { CS = st; const l = crewSite(dt); if (l > lvl) lvl = l; } CS = SITES.find(st => st.here()) || SITE_SHILO;
  sound.bay(lvl, CREW.moving, CREW.work, dt, SITES.some(st => st.mil && (st.here() || st.inside()))); }
function crewSite(dt) { const K = CS.crew; if (!K.carts.length) crewInit();
  const inB = CS.inside(), here = CS.here(), near = here || CS.near(); if (near) CREW.near = true;
  if (inB || here) { if (!S.emcon || S.jam) { S.emcon = true; S.jam = false; say('Radar and jammer off: no emissions in the bay'); } }
  if (!near) return 0;
  // service: starts when you are on the pad, ends when every cart is done or you leave
  const dk = S.docked && here; if (dk && !CREW.svc && !CREW.served) { CREW.served = true; serviceStart(); } if (!S.docked && !BAY.phase && !(CS.phase && CS.phase())) CREW.served = false;
  if (CREW.svc && CREW.svcAt === CS && !S.docked) serviceEnd(true);
  const sv = CREW.svcAt === CS ? CREW.svc : null;
  for (const c of K.carts) { const arrived = cartStep(c, dt); if (c.spd > 0.3) CREW.moving++;
    const beacon = c.g.userData.beacon; beacon.material.opacity = c.task && c.task !== 'idle' ? (((LIFE.t * 2.5) | 0) % 2 ? 0.9 : 0.1) : 0;
    if (!sv || c.task !== 'out' || !arrived) { if (c.task === 'home' && arrived) c.task = 'idle'; continue; }
    c.t += dt; CREW.work++;
    if (c.kind === 'msl') { const st = c.stops[0]; if (c.t > 5) { railsOn(st.side); sound.cue('thunk', c.g.position.clone().applyMatrix4(CS.par.matrix)); c.stops.shift(); c.t = 0;
        if (c.stops.length) cartGo(c, [crewSpot(-8.5, 11), crewSpot(8.5, 11), c.stops[0].at]); else { sv.done.msl = true; c.task = 'wait'; } } }
    if (c.kind === 'fuel') { S.boost = Math.min(1, S.boost + dt / 8); if (c.t > 8) { S.boost = 1; sv.done.fuel = true; c.task = 'wait'; } }
    if (c.kind === 'fix') { const need = S.armor < 0.999; if (need) { S.armor = Math.min(1, S.armor + dt / 14); if (Math.random() < dt * 9) spark(c.g.position.clone().add(_cw1.set(0.7, 3.4, -0.6).applyQuaternion(c.g.quaternion)).applyMatrix4(CS.par.matrix), 6, 4, 0xffe0a0, 0.4); }
      if ((!need && c.t > 4) || S.armor >= 0.999 && c.t > 4) { sv.done.fix = true; c.task = 'wait'; } }
    if (c.kind === 'diag') { if (!CREW.diag) diagStart(c); const d = CREW.diag; d.t += dt; diagScreen(c, d.t);
      const ok = Math.floor(Math.max(0, d.t - DIAG_RUN) / 0.65); if (ok > d.ok && ok <= 16) { d.ok = ok; sound.cue('diag'); }
      if (d.t > d.end) { sv.done.diag = true; c.task = 'wait'; say('Diagnostic complete: all systems go' + (S.armor < 0.999 ? ', hull repair still running' : '') + '.'); log('diagnostic complete: all systems go, hull ' + Math.round(S.armor * 100) + '%'); sound.cue('diagOk'); diagStop(); } } }
  if (sv && sv.done.msl && sv.done.fuel && sv.done.fix && sv.done.diag) serviceEnd(false);
  // the crate hauler: out to a free pad and back, a crate on the way out, empty on the way home. From build BE the pad it works is one of 2, 3 and 4
  // that is not yours (nearest its home), and Shilo Control will not give you the one it is on.
  const h = K.hauler; if (h) { h.t -= dt; const arrived = cartStep(h, dt); if (h.spd > 0.3) CREW.moving++; h.g.userData.beacon.material.opacity = h.path.length ? (((LIFE.t * 2.5) | 0) % 2 ? 0.9 : 0.1) : 0;
    if (arrived && h.t < 0) { h.out = !h.out; if (h.out) h.pad = BAY.mine.filter(i => i !== BAY.my).sort((a, b) => Math.abs(BAY.pads[a].x - h.home.x) - Math.abs(BAY.pads[b].x - h.home.x))[0];
      const p = BAY.pads[h.pad]; cartGo(h, h.out ? [_cw1.set(p.x + 10, BAY.floor, p.z - 30), _cw2.set(p.x + 10, BAY.floor, p.z + 4)] : [_cw1.set(p.x + 10, BAY.floor, p.z - 30), h.home]); h.g.userData.load.visible = h.out; h.t = 12 + Math.random() * 20; } }
  return here || inB ? 1 : 0; }
// the diagnostic cart: it turns to face your nose, runs a cable to it and starts the test; the cable comes off when the test ends or you leave
function diagStart(c) { const pad = CS.pad(), nose = _cw1.set(0, 0, -7).applyQuaternion(CS.q).add(pad); const K = CS.crew; nose.y = pad.y + 2.5; const n = nose.clone();
  c.g.rotation.y = Math.atan2(-(n.x - c.g.position.x), -(n.z - c.g.position.z)); c.g.updateMatrixWorld(true); const a = c.g.localToWorld(new THREE.Vector3(0, 1.6, -2.9)); CS.par.worldToLocal(a);
  const mid = a.clone().lerp(n, 0.5); mid.y = Math.min(a.y, n.y) - 1.2; K.cable.geometry.dispose(); K.cable.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, mid, n]), 24, 0.07, 6); K.cable.visible = true;
  CREW.diag = { t: 0, end: 17.5, ok: 0 }; sound.cue('diagOn'); say('Diagnostic cart connected. Running a full systems check.'); log('diagnostic started'); }
function diagStop() { CREW.diag = null; const K = CS.crew; if (K.cable) K.cable.visible = false; drawList(); const c = K.carts.find(x => x.kind === 'diag'); if (c) diagScreen(c, 0); }
function diagScreen(c, t) { if (!c) return; const s = c.g.userData.screen, k = CREW.diag ? 'r' + Math.floor(t * 6) : 'idle'; if (k === s.k) return; s.k = k; const g = s.g;
  g.fillStyle = '#04111c'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#5ab8ff'; g.font = '700 22px Oxanium, sans-serif'; g.textAlign = 'left'; g.fillText(CREW.diag ? 'SYSTEM TEST' : 'DIAG READY', 12, 28);
  if (CREW.diag) { for (let i = 0; i < 6; i++) { const w = 40 + ((Math.sin(t * 3 + i * 1.7) + 1) * 0.5) * 180; g.fillStyle = i % 2 ? '#2a6f9e' : '#5ab8ff'; g.fillRect(12, 42 + i * 13, w, 8); }
    g.fillStyle = '#5fe08a'; g.font = '700 18px Oxanium, sans-serif'; g.textAlign = 'right'; g.fillText(Math.min(100, Math.round(t / 17.5 * 100)) + '%', 244, 28); }
  s.t.needsUpdate = true; }
