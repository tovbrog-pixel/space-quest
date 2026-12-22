// ---------- fighter doctrine: flights of two, racetrack patrols, relief on station, an alert pair, and singles that avoid a fight ----------
// A flight is a lead and a wingman. It launches from its home, transits to a station, flies a racetrack there (two 40 km legs joined by
// 2 g turns of 1.8 km radius), and comes home when its time is up. Flying is smooth unless the flight is fighting. The wingman holds 200 m
// out and 30 degrees aft; in a fight he drops back to a supporting position and takes whoever attacks his lead.
//   Kinor 1-2 and Kinor 3-4 share the gate-three station off Shilo: the fresh pair arrives before the old pair leaves.
//   Magen 1-2 sit on alert in Shilo's fighter bay and scramble when a raid is called.
//   Nevel 1-2 (Yehoshua) and Tof 1-2 (Yoav) patrol near their ships, recover, rest and launch again.
//   Dror 7 is a single ship on a training run: it does not look for a fight and turns for home when raiders come near.
const WING = { list: [], homes: [], ready: false, R: 1800, LEG: 40000, CAP: 190, OUT: 210,
  alertReach: 9000, raidReach: 14000 }   /* CL (Tov, 22 Dec): the alert pair covers Shilo and the gate patrol keeps to its own ground, so a raid elsewhere is the player's. Until CK: 30000 and 26000, and the fleet beat 8 raids of 8 with the player not firing */;
const _wga = new THREE.Vector3(), _wgb = new THREE.Vector3(), _wgc = new THREE.Vector3(), _wgd = new THREE.Vector3(), _wgq = new THREE.Quaternion(), _wUp = new THREE.Vector3(0, 1, 0);
// racetrack geometry: centre c, axis a (unit, level), side b. s is distance along the track, 0 at the start of the outbound leg.
function trackAt(F, s, out, tan) { const L = F.leg, R = WING.R, arc = Math.PI * R, P = 2 * L + 2 * arc; s = ((s % P) + P) % P; const a = F.a, b = F.b, c = F.c;
  if (s < L) { out.copy(c).addScaledVector(a, s - L / 2).addScaledVector(b, R); if (tan) tan.copy(a); }
  else if (s < L + arc) { const t = (s - L) / R; out.copy(c).addScaledVector(a, L / 2 + Math.sin(t) * R).addScaledVector(b, Math.cos(t) * R); if (tan) tan.copy(a).multiplyScalar(Math.cos(t)).addScaledVector(b, -Math.sin(t)); }
  else if (s < 2 * L + arc) { out.copy(c).addScaledVector(a, L / 2 - (s - L - arc)).addScaledVector(b, -R); if (tan) tan.copy(a).negate(); }
  else { const t = (s - 2 * L - arc) / R; out.copy(c).addScaledVector(a, -L / 2 - Math.sin(t) * R).addScaledVector(b, -Math.cos(t) * R); if (tan) tan.copy(a).multiplyScalar(-Math.cos(t)).addScaledVector(b, Math.sin(t)); }
  return out; }
function trackNearest(F, p) { const P = 2 * F.leg + 2 * Math.PI * WING.R; let bs = 0, bd = 1e18; for (let i = 0; i < 96; i++) { const s = P * i / 96, d = trackAt(F, s, _wgc).distanceToSquared(p); if (d < bd) { bd = d; bs = s; } } return bs; }
const wingUp = e => !e.dead && !e.down;
function makeFlight(o) { const F = Object.assign({ phase: 'down', t: 0, vul: 720, vulT: 0, rest: 240, leg: WING.LEG, partner: null, alert: false, single: false, go: false }, o);
  F.a = o.axis.clone().setY(0).normalize(); F.b = new THREE.Vector3().crossVectors(_wUp, F.a).normalize(); F.members = [F.lead, F.wing].filter(Boolean);
  for (const e of F.members) { e.flt = F; e.leash = null; e.loop = null; e.contact.wing = F; } WING.list.push(F); return F; }
function wingGidon(call, he, n, num, code, loose) { const g = buildGidon({ name: 'גדעון', num: String(num), kills: false, emblem: 'navy', loose: !!loose }); world.add(g);
  const contact = { name: call + ' ' + n, he, cls: 'Gidon fighter, 14 m', sq: { code: String(code), call: call.toUpperCase() + ' ' + n, type: 'Fighter', fac: 'Israelite' }, obj: g, kind: 'F', emit: 0.25, sweep: 2.3, r: 9, plan: 'fighter' };
  CONTACTS.push(contact); return (contact.ent = makeFighter(g, 'isr', { contact, spd: 190 })); }
// put a flight on its racetrack, already flying: used at the start so the sector is not empty
function flightOnStation(F, frac, vulLeft) { const P = 2 * F.leg + 2 * Math.PI * WING.R; F.phase = 'cap'; F.vulT = vulLeft; const L = F.lead; L.s = P * frac; trackAt(F, L.s, L.obj.position, _wga);
  L.obj.lookAt(_wgb.copy(L.obj.position).sub(_wga)); L.vel.copy(_wga).multiplyScalar(WING.CAP); L.spd = WING.CAP; L.down = false; L.obj.visible = true; L.st = 'patrol'; L.tgt = null;
  if (F.wing) { const W = F.wing; W.obj.quaternion.copy(L.obj.quaternion); W.obj.position.copy(_wgb.set(170, 0, 100).applyQuaternion(L.obj.quaternion).add(L.obj.position)); W.vel.copy(L.vel); W.spd = WING.CAP; W.down = false; W.obj.visible = true; W.st = 'patrol'; W.tgt = null; } }
function flightDown(F, rest) { F.phase = 'down'; F.t = F.single && WING.ready2 ? 40 + Math.random() * 520 : rest; F.go = false; F.ferry = null; for (const e of F.members) if (!e.dead) wingPark(F, e); }
function wingPark(F, e) { e.down = true; e.tgt = null; e.st = 'patrol'; e.vel.set(0, 0, 0); e.spd = 0; e.w.set(0, 0, 0); e.hl = e.hlMax; e.sh = e.shMax; e.obj.visible = !!F.alert && e.obj.visible;   /* a replacement stays below decks: no ship pops onto a pad (11_xbay.js) */
  if (F.alert) { const i = F.members.indexOf(e); e.obj.position.copy(BAY.pads[BAY.alert[i ? 1 : 0]]).add(_wga.set(0, 2.2, 0)); e.obj.rotation.set(0, Math.PI, 0); } }
// a single ship picks its own errand each time it goes out: a training racetrack somewhere in the sector, or a ferry run to another deck
function singleErrand(F) { const others = WING.homes.filter(h => h !== F.home);
  if (Math.random() < 0.45) { F.ferry = others[Math.floor(Math.random() * others.length)]; F.note = 'Ferry flight to ' + F.ferry.name + ', single ship'; return; }
  const a = Math.random() * Math.PI * 2, r = 7000 + Math.random() * 16000, door = F.home.door(_wga); F.ferry = null; F.note = 'Training flight, single ship';
  F.c = new THREE.Vector3(door.x + Math.cos(a) * r, door.y + (Math.random() - 0.3) * 4000, door.z + Math.sin(a) * r); const ax = Math.random() * Math.PI; F.a.set(Math.cos(ax), 0, Math.sin(ax)); F.b.crossVectors(_wUp, F.a).normalize();
  F.leg = 8000 + Math.random() * 14000; F.vul = 240 + Math.random() * 480; }
function flightLaunch(F) { if (F.home.bay && !bayLaunchOK(F)) return;   // both lift plates busy: wait
  if (F.single) singleErrand(F); const door = F.home.door(_wga).clone(), out = F.home.out(_wgb).clone().sub(door).normalize(); F.phase = 'out'; F.go = false; let k = 0;
  for (const e of F.members) { if (e.dead) continue; e.down = false; e.s = 0;
    if (F.home.bay) { bayLaunch(F, e); continue; }   // off the pads or up the lifts and out along the lanes (11_xbay.js)
    e.obj.visible = true; e.st = 'patrol'; e.tgt = null;
    if (!F.alert) { e.obj.position.copy(door).addScaledVector(out, -70 * k); e.obj.lookAt(_wgc.copy(e.obj.position).sub(out)); }
    e.spd = F.alert ? 20 : 120; e.vel.copy(out).multiplyScalar(e.spd); e.launchT = clockT + k * 2.5; k++; }
  log(F.name + ' ' + (F.single ? F.lead.contact.name.split(' ')[1] + ': ' + F.note : 'flight') + ' launched'); if (F.onLaunch) F.onLaunch(); }
function wingInit() { WING.ready = true; const gate = gates[2].position, toGate = gate.clone().sub(station.position).setY(0).normalize(), across = new THREE.Vector3().crossVectors(_wUp, toGate).normalize();
  const bayHome = { name: 'Shilo', bay: true, door: v => v.set(BAY.c.x, BAY.c.y, BAY.mouth + 60), out: v => v.set(BAY.c.x, BAY.c.y, BAY.mouth + 1800) };
  const shipHome = (ship, side) => ({ name: CONTACTS.find(c => c.obj === ship).name, door: v => v.set(side * 160, ship === yehoshua ? -170 : -90, 0) /* Yehoshua: -90 sat 18 m inside her hull; -170 is 60 m under the keel (11 Dec 2026) */.applyQuaternion(ship.quaternion).add(ship.position), out: v => v.set(side * 1700, -200, 0).applyQuaternion(ship.quaternion).add(ship.position) });
  WING.homes.push(bayHome);
  const ent = o => { const c = CONTACTS.find(x => x.obj === o); return (c.ent = o.userData.ent); };
  // Shilo's gate patrol: two pairs sharing one station 6 km short of gate three, flying across the raiders' way in
  const capC = gate.clone().addScaledVector(toGate, -6000).setY(gate.y + 400), k1 = ent(patrol[0]), k2 = ent(patrol[1]);
  for (const [e, n] of [[k1, 1], [k2, 2]]) { e.contact.sq = { code: String(2040 + n), call: 'KINOR ' + n, type: 'Fighter', fac: 'Israelite' }; }
  const A = makeFlight({ name: 'Kinor', lead: k1, wing: k2, c: capC, axis: across, home: bayHome, note: 'Gate three patrol' });
  const B = makeFlight({ name: 'Kinor', lead: wingGidon('Kinor', 'כינור', 3, 47, 2043), wing: wingGidon('Kinor', 'כינור', 4, 48, 2044), c: capC, axis: across, home: bayHome, note: 'Gate three patrol' });
  A.partner = B; B.partner = A; A.transit = B.transit = capC.distanceTo(bayHome.door(_wga)) / WING.OUT + 60;
  A.onRelief = B.onRelief = () => radioId('f_relief'); flightOnStation(A, 0.42, 300); flightDown(B, 0);
  // the alert pair: the two fighters parked in the bay, flown off their pads when a raid is called
  { const m = BAY.parked.map((g, i) => { world.attach(g); const contact = { name: 'Magen ' + (i + 1), he: 'מגן', cls: 'Gidon fighter, 14 m', sq: { code: String(2071 + i), call: 'MAGEN ' + (i + 1), type: 'Fighter', fac: 'Israelite' }, obj: g, kind: 'F', emit: 0.25, sweep: 2.3, r: 9, plan: 'fighter' };
      CONTACTS.push(contact); return (contact.ent = makeFighter(g, 'isr', { contact, spd: 0 })); });
    const M = makeFlight({ name: 'Magen', lead: m[0], wing: m[1], c: station.position.clone().addScaledVector(toGate, 5000).add(new THREE.Vector3(0, 900, 0)), leg: 7000, axis: across, home: bayHome, alert: true, note: 'Alert pair', onLaunch: () => aiLine('ctlA', 'Magen flight, Shilo Control. Scramble, scramble. Cover the station.') }); flightDown(M, 0); WING.alert = M; }
  // the warships' own flights: a racetrack 4 km off the ship, then recover, rest and launch again
  for (const [ship, call, frac, vul] of [[yehoshua, 'Nevel', 0.1, 560], [yoav, 'Tof', 0.6, 820]]) { const f = FLIGHTS.filter(x => x.ship === ship).map(x => x.contact.ent), ax = new THREE.Vector3(1, 0, 0).applyQuaternion(ship.quaternion);
    const sh = shipHome(ship, ship === yoav ? 1 : -1); WING.homes.push(sh);
    const F = makeFlight({ name: call, lead: f[0], wing: f[1], c: ship.position.clone().add(new THREE.Vector3(0, 900, 0)).addScaledVector(new THREE.Vector3().crossVectors(_wUp, ax), 4000), axis: ax, home: sh, vul: 960, rest: 200, note: 'Patrol, ' + CONTACTS.find(c => c.obj === ship).name });
    flightOnStation(F, frac, vul); }
  // two single ships: each goes out at a time of its own choosing, on an errand picked at random (see singleErrand)
  for (const [n, num, code, first] of [[7, 52, 2057, 30 + Math.random() * 90], [9, 53, 2059, 150 + Math.random() * 300]]) { const d = wingGidon('Dror', 'דרור', n, num, code), S1 = makeFlight({ name: 'Dror', lead: d, c: station.position.clone(), axis: across, leg: 12000, home: bayHome, single: true, note: 'Single ship' }); flightDown(S1, first); }
  WING.ready2 = true; }
function wingNote(c) { const F = c.wing, e = c.ent, own = F.lead === e ? 'lead' : 'wingman'; if (!e || e.dead) return '';
  const ph = e.st !== 'patrol' && e.tgt ? 'Engaged' : F.phase === 'out' ? 'Outbound to station' : F.phase === 'cap' ? (F.alert ? 'Scrambled' : 'On station') : F.phase === 'rtb' ? 'Returning to base' : 'On alert in the bay';
  return F.note + (F.single ? '' : ', ' + own) + '. ' + ph; }
// how far a flight member will go for a fight; 0 means it will not pick one
function flightReach(e) { const F = e.flt; if (!wingUp(e)) return 0; if (F.single) return clockT - e.lastHit < 12 ? 2500 : 0; if (F.phase === 'rtb') return clockT - e.lastHit < 12 ? 3000 : 0; if (clockT < (F.recallT || 0)) return 0; if (F.alert) return WING.alertReach;
  return F.partner ? (raid.active ? WING.raidReach : 9000) : 5000; }   // the gate patrol is vectored onto a raid; a ship's flight fights only what comes to it
// the wingman's target: whoever is attacking his lead; failing that, his lead's target once it is close
function wingTarget(e, list) { const L = e.flt.lead; let best = null, bd = 1e9; for (const x of list) if (x.tgt === L) { const d = x.obj.position.distanceTo(e.obj.position); if (d < bd) { bd = d; best = x; } }
  if (!best && L.tgt && !L.tgt.dead && L.st !== 'patrol' && L.tgt.obj.position.distanceTo(e.obj.position) < 2200) best = L.tgt; return best; }
// steering for a flight member that is not shooting at anything: returns the direction to fly and the speed to hold
function flightSteer(e, dt) { const F = e.flt, P = e.obj.position, L = F.lead; e.calmRate = 0.16; e.noAvoid = false;
  if (e !== L && wingUp(L) && !L.bay) {   // no formation while the lead flies a bay lane: each ship flies its own // wingman: hold the slot on the lead. Cruising: 200 m out, 30 degrees aft. Lead fighting: supporting position, 650 m back and 250 m out
    const fight = L.st !== 'patrol' && !!L.tgt, lq = L.obj.quaternion, slot = _wga.set(fight ? 250 : 170, fight ? 40 : 0, fight ? 650 : 100).applyQuaternion(lq).add(L.obj.position), tf = _wgb.set(0, 0, -1).applyQuaternion(lq);
    const to = _wgc.copy(slot).sub(P), d = to.length(), along = to.dot(tf), want = new THREE.Vector3(); e.calmRate = fight ? 0.9 : 0.45; e.noAvoid = L.noAvoid;
    if (d > 500) want.copy(to).normalize(); else { want.copy(to).addScaledVector(tf, -along).multiplyScalar(1 / 140); if (want.length() > 0.6) want.setLength(0.6); want.add(tf).normalize(); }
    return { want, spd: clamp(L.spd + clamp(along * 0.4, -60, 110), 60, FIGHTER.max), calm: !fight }; }
  if (F.phase === 'out') { if (F.alert && raid.active) { const r = raid.list.find(x => !x.dead && !x.gone && x.obj.position.distanceTo(station.position) < WING.alertReach); if (r) return { want: _wga.copy(r.obj.position).sub(P).normalize().clone(), spd: FIGHTER.max, calm: true }; }
    if (clockT < (e.launchT || 0) + 14) { e.noAvoid = true; return { want: F.home.out(_wga).clone().sub(P).normalize(), spd: 150, calm: true }; }   // straight out of the door first
    if (F.ferry) { F.home = F.ferry; F.ferry = null; F.phase = 'rtb'; return { want: F.home.out(_wga).clone().sub(P).normalize(), spd: WING.OUT, calm: true }; }   // a ferry run: straight to the other deck
    const entry = trackAt(F, 0, _wga); if (P.distanceTo(entry) < 1500) { F.phase = 'cap'; F.vulT = F.vul; e.s = 0; if (F.partner && F.partner.phase === 'cap' && F.onRelief) F.onRelief(); }
    return { want: entry.clone().sub(P).normalize(), spd: WING.OUT, calm: true }; }
  if (F.phase === 'cap') { if (e.s == null || trackAt(F, e.s, _wga).distanceTo(P) > 2500) e.s = trackNearest(F, P); e.s += WING.CAP * dt; return { want: trackAt(F, e.s + 900, _wga).clone().sub(P).normalize(), spd: WING.CAP, calm: true }; }
  // rtb: to the approach point, then down the line to the door, and you are home
  // the alert pair flies right in to its own pads; the others are taken aboard at the door
  if (F.home.bay) return bayRecover(F, e);   // Shilo: in along a lane to a pad or a lift (11_xbay.js)
  const door = F.alert ? BAY.pads[BAY.alert[F.members.indexOf(e) ? 1 : 0]].clone().add(_wga.set(0, 8, 0)) : F.home.door(_wga).clone(), app = F.home.out(_wgb).clone(), near = P.distanceTo(app) < 900 || e.onFinal; if (near) e.onFinal = true; e.noAvoid = !!e.onFinal;
  const dd = P.distanceTo(door); if (e.onFinal && dd < (F.alert ? 35 : 130)) { e.onFinal = false; wingPark(F, e); return null; }
  return { want: (e.onFinal ? door : app).sub(P).normalize(), spd: e.onFinal ? (dd < 500 ? 45 : 110) : WING.OUT, calm: true }; }
function updateFlights(dt) { if (!WING.ready) { if (!LIFE.ready) return; wingInit(); }
  for (const F of WING.list) { const up = F.members.filter(wingUp), alive = F.members.filter(e => !e.dead), busy = up.some(e => e.st !== 'patrol' && e.tgt);
    if (F.phase === 'down') { F.t -= dt; if (F.members.some(e => e.dead)) continue;   // wait for a lost ship's replacement
      const P2 = F.partner, want = F.alert ? F.go : P2 ? (P2.phase === 'cap' && P2.vulT < F.transit) || (P2.phase !== 'cap' && P2.phase !== 'out' && F.t <= 0) : F.t <= 0 && !(F.single && raid.active);
      if (want) flightLaunch(F); continue; }
    if (!up.length) { if (F.members.every(e => e.dead || e.down)) flightDown(F, F.rest); continue; }
    if (!wingUp(F.lead) && F.wing && wingUp(F.wing) && F.phase !== 'rtb') F.phase = 'rtb';                    // lead lost: the wingman goes home
    if (F.lead.dead && F.wing && wingUp(F.wing)) { const w = F.wing; F.wing = F.lead; F.lead = w; }            // and flies as lead on the way
    if (F.phase === 'cap') { F.vulT -= dt; const hurtOne = up.some(e => e.hl < e.hlMax * 0.5);
      if (F.alert) { if (!raid.active && !busy) F.phase = 'rtb'; }
      else if (F.single) { if (F.vulT <= 0 || raid.active) F.phase = 'rtb'; }
      else if ((!busy && (hurtOne || (F.vulT <= 0 && (!F.partner || F.partner.phase === 'cap')))) || F.vulT < -240) { F.phase = 'rtb'; for (const e of up) { e.tgt = null; e.st = 'patrol'; } }   // out of time: break off and go home, fight or no fight
      else if (busy && (F.chk = (F.chk || 0) - dt) < 0) { F.chk = 1; const L = F.lead; if (wingUp(L) && trackAt(F, trackNearest(F, L.obj.position), _wgd).distanceTo(L.obj.position) > 14000) { F.recallT = clockT + 45; for (const e of up) { e.tgt = null; e.st = 'patrol'; } } } }   // chased too far from the station: come back
    else if (F.phase === 'out' && F.alert && !raid.active && !busy && clockT > (F.lead.launchT || 0) + 20) F.phase = 'rtb';
    if (F.phase === 'rtb' && F.members.every(e => e.dead || e.down)) flightDown(F, F.rest); } }
function scrambleAlert() { const M = WING.alert; if (M && M.phase === 'down') M.go = true; }
