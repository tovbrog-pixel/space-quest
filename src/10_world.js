// ---------- placing the world: station, capital ships, lane, traffic, patrol ----------
progress(0.86, 'Moving ships into position...');
await nextFrame();
const station = buildStation(); world.add(station);
const yaw = (obj, dir) => { obj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir.clone().normalize()); };
const benayahu = buildCapital('frigate', 240, 'בניהו', '12'); benayahu.position.set(2162, -768, 0); yaw(benayahu, new THREE.Vector3(1, 0, 0)); world.add(benayahu);
const yoav = buildCapital('cruiser', 900, 'יואב', '31'); yoav.position.set(-1900, 900, -2700); yaw(yoav, new THREE.Vector3(1, 0, 0.08)); world.add(yoav);
const yehoshua = buildBattleship(1800, 'יהושע', '1'); yehoshua.position.set(1700, 1500, -5400); yaw(yehoshua, new THREE.Vector3(1, 0, 0.05)); world.add(yehoshua);
// trade lane from beside the station to the sunlit side of Yerushalayim
const LANE_S = new THREE.Vector3(-600, -900, 1800);
const LANE_E = PC.clone().add(toPlanet.clone().negate().multiplyScalar(0.5).add(SUN.clone().multiplyScalar(0.8)).normalize().multiplyScalar(PR + 25000));
const LANE_D = LANE_E.clone().sub(LANE_S).normalize(), LANE_LEN = LANE_E.distanceTo(LANE_S);
const gates = []; for (let i = 0; i <= 8; i++) { const g = buildGate(); g.position.copy(LANE_S).addScaledVector(LANE_D, LANE_LEN * i / 8 * 0.97); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), LANE_D); world.add(g); gates.push(g); }
// Zevulun freighters work the ring and the lane; each runs a loop of legs
const RX = station.userData.ringX, RRg = station.userData.ringR;
const freighters = [0, 1, 2].map(i => { const f = buildFreighter(i); world.add(f); const a = [0.4, 2.3, 4.2][i];
  const berth = new THREE.Vector3(RX + 330, Math.cos(a) * RRg * 0.6, Math.sin(a) * RRg * 0.6), out = new THREE.Vector3(RX + 1600, Math.cos(a) * 420, Math.sin(a) * 420);
  return { obj: f, berth, out, call: ['שבע-אחת', 'שבע-שתיים', 'שבע-שלוש'][i], callEn: ['seven-one', 'seven-two', 'seven-three'][i], num: 71 + i,
    voice: ['zev71', 'zev72', 'zev73'][i], berthNo: [2, 4, 6][i], state: i === 0 ? 'docked' : i === 1 ? 'away' : 'toLane', t: [10, 25, 0][i], pos: new THREE.Vector3(), vel: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(), spd: 0, acc: 0, ang: 0 }; });
freighters.forEach((F, i) => { if (F.state === 'toLane') F.pos.copy(F.out); else F.pos.copy(F.berth); F.q.setFromUnitVectors(new THREE.Vector3(0, 0, -1), F.out.clone().sub(F.berth).normalize()); F.obj.position.copy(F.pos); F.obj.quaternion.copy(F.q); F.obj.visible = F.state !== 'away'; });
// Kinor patrol: two Gidons on the outer loop
const patrol = [0, 1].map(i => { const p = buildGidon({ name: 'גדעון', num: String(43 + i), kills: false, emblem: 'navy' }); world.add(p); return p; });
// everything a pilot can target or see on the scope. sq is the transponder squawk: what the ship says about itself.
// sq.mode: 'on' (default) tells the truth; 'silent' sends nothing (the Kinor patrol flies dark); 'false' sends sq.fake and a
// reported position offset by sq.fake.off, for raiders posing as traders later. Your radar is the only check on a squawk.
const CONTACTS = [
  { name: 'Shilo Station', he: 'שילה', cls: 'Station', sq: { code: '0100', call: 'SHILO CONTROL', type: 'Station', fac: 'Israelite' }, obj: station, kind: 'S', emit: 0.9, sweep: 4.0, r: 2800, plan: 'station' },
  { name: 'Benayahu', he: 'בניהו', cls: 'Frigate, 240 m', sq: { code: '1012', call: 'BENAYAHU 12', type: 'Frigate', fac: 'Israelite' }, obj: benayahu, kind: 'W', emit: 0.6, sweep: 3.0, r: 140, plan: 'frigate' },
  { name: 'Yoav', he: 'יואב', cls: 'Cruiser, 900 m', sq: { code: '1031', call: 'YOAV 31', type: 'Cruiser', fac: 'Israelite' }, obj: yoav, kind: 'W', emit: 0.7, sweep: 5.0, r: 500, plan: 'cruiser' },
  { name: 'Yehoshua', he: 'יהושע', cls: 'Battleship, 1.8 km', sq: { code: '1001', call: 'YEHOSHUA 1', type: 'Battleship', fac: 'Israelite' }, obj: yehoshua, kind: 'W', emit: 0.8, sweep: 6.0, r: 1000, plan: 'battle' },
  ...freighters.map(F => ({ name: 'Zevulun ' + F.num, he: 'זבולון', cls: 'Freighter, 130 m', F, sq: { code: '42' + F.num, call: 'ZEVULUN ' + F.num, type: 'Freighter', fac: 'Zevulun Line' }, obj: F.obj, kind: null, r: 80, plan: 'freighter' })),
  ...patrol.map((p, i) => ({ name: 'Kinor ' + (i + 1), he: 'כינור', cls: 'Gidon fighter, 14 m', sq: { mode: 'silent', code: '', call: 'KINOR ' + (i + 1), type: 'Fighter', fac: 'Israelite' }, obj: p, kind: 'F', emit: 0.25, sweep: 2.2, r: 9, plan: 'fighter' })),
  { name: 'Lane gate 1', he: 'שער', cls: 'Trade lane gate', sq: { code: '7701', call: 'LANE 1 GATE', type: 'Beacon', fac: 'Shilo traffic' }, obj: gates[0], kind: null, r: 200, plan: 'gate' } ];
// collisions: simple solids for the big things
function sdStation(p) { // p in station-local metres; returns distance to the nearest solid
  const sp = Math.max(Math.abs(p.x) - 2900, Math.max(Math.abs(p.y), Math.abs(p.z)) - 80);
  const drum = Math.max(Math.abs(p.x) - 500, Math.hypot(p.y, p.z) - 330);
  const tanks = Math.max(Math.max(Math.abs(p.x + 1500) - 900, Math.abs(p.y) - 400), Math.abs(p.z) - 160);
  const tower = Math.max(Math.max(Math.abs(p.x - 40) - 140, Math.abs(p.y - 420) - 180), Math.abs(p.z) - 110);
  const rad = Math.max(Math.max(Math.abs(p.x - 925) - 270, Math.abs(p.y) - 6), Math.abs(p.z) - 450);
  const q = Math.hypot(p.y, p.z) - RRg; const ringD = Math.hypot(Math.max(Math.abs(p.x - RX) - 60, 0), q) - 90;
  const arm = Math.max(Math.max(Math.abs(p.x - 2150) - 45, Math.abs(p.y + 360) - 360), Math.abs(p.z) - 40);
  const aft = Math.max(Math.max(Math.abs(p.x - 2650) - 260, Math.abs(p.y) - 340), Math.abs(p.z) - 340);
  return Math.min(sp, drum, tanks, tower, rad, ringD, arm, aft); }
const SOLIDS = [ { o: station, sd: sdStation },
  ...[benayahu, yoav, yehoshua].map(o => ({ o, sd: o.userData.sd || (p => { const L = o.userData.L, H = o.userData.H; const e = new THREE.Vector3(p.x / (L * 0.13), p.y / (H * 1.1), p.z / (L * 0.5)); return (e.length() - 1) * Math.min(L * 0.13, H * 1.1); }) })),
  ...freighters.map(F => ({ o: F.obj, sd: p => Math.max(Math.abs(p.x) - 14, Math.abs(p.y) - 12, Math.abs(p.z) - 76) })) ];
