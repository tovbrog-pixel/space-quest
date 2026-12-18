// ---------- life round the ships and the station: running lights, working lights, shuttles and tugs, ship flights, the fighter bay ----------
// Everything here is dressing and traffic on top of 10_world.js. Positions are in the world group's frame; Shilo sits at its origin with the spine on x.
progress(0.88, 'Lighting the watch...');
await nextFrame();
const LIFE = { strobes: [], welds: [], pods: [], craft: [], leadIn: [], t: 0, next: 14, last: {} };
world.updateMatrixWorld(true);
const atL = (obj, v) => obj.localToWorld(new THREE.Vector3(...v)).sub(world.position);        // ship-local point to world-group frame
const dirL = (obj, v) => new THREE.Vector3(...v).applyQuaternion(obj.quaternion).normalize();

// ----- running lights: red to port, green to starboard, white astern, and white anti-collision strobes above and below -----
// Ships point their nose along -z, so port is -x.
function navLights(obj, hw, hl, top, bot, sz) {
  glowS(0xff2a1e, sz, [-hw, 0, -hl * 0.15], obj); glowS(0xff2a1e, sz * 0.7, [-hw * 0.9, 0, hl * 0.6], obj);
  glowS(0x30ff5a, sz, [hw, 0, -hl * 0.15], obj); glowS(0x30ff5a, sz * 0.7, [hw * 0.9, 0, hl * 0.6], obj);
  glowS(0xffffff, sz * 0.8, [0, top * 0.5, hl], obj, 0.8);
  LIFE.strobes.push({ s: glow(0xffffff, sz * 1.5, [0, top, -hl * 0.2], obj, 0), ph: Math.random() * 1.6, per: 1.6 }, { s: glow(0xff4030, sz * 1.3, [0, bot, hl * 0.2], obj, 0), ph: Math.random() * 2.2, per: 2.2 }); }
for (const ship of [benayahu, yoav, yehoshua]) { const u = ship.userData, L = u.L;
  navLights(ship, u.hw + L * 0.012, L * 0.5, u.bridge[1] + u.H * 0.9, -u.H * 0.62, L * 0.045); }
for (const F of freighters) navLights(F.obj, 15.5, 66, 14, -13, 7);

// ----- Shilo: working lights, welding, cargo pods on the spine, crews outside -----
{ const flood = (p, sz = 70, col = 0xfff0d0, op = 0.5) => glowS(col, sz, p, station, op);
  for (let x = -2250; x <= -950; x += 260) for (const s of [-1, 1]) flood([x, s * 262, 0], 90);                         // tank farm gantry lamps
  for (const p of [[-720, 190, 150], [-720, 190, -150], [-850, 60, 0], [-590, -165, 0]]) flood(p, 80);                   // refinery
  for (const p of [[2150, -420, 50], [2150, -640, 50], [2150, -90, 80]]) flood(p, 70);                                   // docking arm
  for (const p of [[2400, 200, 200], [2400, -200, -200], [-2560, 160, 160]]) flood(p, 90, 0xdfe8ff, 0.4);               // reactor and fore blocks
  for (let i = 0; i < 14; i += 2) { const a = (i + 0.5) / 14 * Math.PI * 2; flood([1650 + 70, Math.cos(a) * 430, Math.sin(a) * 430], 60, 0xfff0d0, 0.45); }   // berth work lamps
  // welding parties: a hard blue-white point that stutters, with two suited figures and their helmet lamps
  const k = new Kit(); MATS.eva ||= new THREE.MeshStandardMaterial({ color: 0xd9dcdf, roughness: 0.7, metalness: 0.1 });
  for (const [x, y, z] of [[-1840, 58, 58], [620, -58, 58], [1420, 58, -58], [-320, 292, 40], [2300, 58, 30]]) {
    LIFE.welds.push({ s: glow(0xbfe0ff, 26, [x, y, z], station, 0), t: Math.random() * 4, on: 0 });
    for (const dx of [-3.2, 3.6]) { const up = Math.sign(y) || 1; k.add('eva', bbox(0.9, 1.9, 0.7, 0.2), [x + dx, y + up * 1.3, z + 1.2]); k.add('eva', new THREE.SphereGeometry(0.42, 10, 8), [x + dx, y + up * 2.5, z + 1.2]);
      glowS(0xfff4d8, 3.2, [x + dx * 0.8, y + up * 2.5, z + 0.6], station, 0.9); } }
  station.add(k.build(false));
  // cargo pods ride the top chord between the tank farm and the refinery, and between the radiators and the ring
  const podGeo = bbox(26, 18, 18, 2), mats = [M.frtRed, M.frtYel, M.frtBlu, M.stnRust];
  for (const [x0, x1, n] of [[-2280, -900, 5], [600, 1540, 4]]) for (let i = 0; i < n; i++) { const m = new THREE.Mesh(podGeo, mats[(i + (x0 > 0 ? 1 : 0)) % 4]); m.castShadow = true; station.add(m);
    glow(0xffb040, 9, [0, 12, 0], m, 0.9); LIFE.pods.push({ m, x0, x1, u: i / n, v: (i % 2 ? 1 : -1) * (14 + i * 2) / (x1 - x0), y: 66, z: i % 2 ? 46 : -46 }); } }   /* pods sit on the chord: chord top 57, pod half-height 9 */

// ----- the fighter bay: a fly-in hangar slung under the spine between the radiators and the ring, mouth open to +z -----
const BAY = { c: new THREE.Vector3(1360, -142, 20), hx: 132, hy: 56, hz: 102, wall: 8, pads: [], cleared: false, phase: null, t: 0 };
BAY.floor = BAY.c.y - BAY.hy + BAY.wall; BAY.mouth = BAY.c.z + BAY.hz;
// your pad (build BE): BAY.my indexes BAY.pads; pad two (index 1) until Shilo Control gives you another. BAY.alert: the alert pair's pads, 1 and 5.
BAY.my = 1; BAY.alert = [0, 4]; BAY.mine = [1, 2, 3]; BAY.pad = () => BAY.pads[BAY.my];
const PAD_WORD = ['one', 'two', 'three', 'four', 'five'];
{ const k = new Kit(), { c, hx, hy, hz, wall: w } = BAY;
  k.add('hangar', bbox(2 * hx, w, 2 * hz, 2), [c.x, c.y + hy - w / 2, c.z]); BAY.wellX = [-72, 72]; BAY.wellZ = 58; BAY.wellH = 9.75;   // two lift wells through the deck (build BP): the plates of 11_xbay.js ride in them
  { const y = c.y - hy + w / 2, z0 = BAY.wellZ - BAY.wellH, z1 = BAY.wellZ + BAY.wellH, xs = [-hx, BAY.wellX[0] - BAY.wellH, BAY.wellX[0] + BAY.wellH, BAY.wellX[1] - BAY.wellH, BAY.wellX[1] + BAY.wellH, hx];
    k.add('hangar', box(2 * hx, w, hz + z0), [c.x, y, c.z + (z0 - hz) / 2]); k.add('hangar', box(2 * hx, w, hz - z1), [c.x, y, c.z + (z1 + hz) / 2]);
    for (let i = 0; i < 6; i += 2) k.add('hangar', box(xs[i + 1] - xs[i], w, z1 - z0), [c.x + (xs[i] + xs[i + 1]) / 2, y, c.z + BAY.wellZ]); }          // roof, deck (in five pieces round the wells)
  for (const s of [-1, 1]) k.add('hangar', bbox(w, 2 * hy, 2 * hz, 2), [c.x + s * (hx - w / 2), c.y, c.z]);                                                      // side walls
  k.add('hangar', bbox(2 * hx, 2 * hy, w, 2), [c.x, c.y, c.z - hz + w / 2]);                                                                                  // back wall
  for (const s of [-1, 1]) { k.add('stnDark', bbox(30, 30, 60, 4), [c.x + s * 80, c.y + hy + 12, c.z]); k.add('stnDark', bbox(14, 2 * hy + 16, 14, 2), [c.x + s * (hx + 5), c.y, BAY.mouth - 8]); }   // hangers to the spine, mouth posts
  k.add('stnDark', bbox(2 * hx + 24, 12, 12, 2), [c.x, c.y + hy + 4, BAY.mouth - 8]); k.add('stnDark', bbox(2 * hx + 24, 10, 16, 2), [c.x, c.y - hy - 3, BAY.mouth - 6]);   // lintel and sill
  { const hz2 = new THREE.BoxGeometry(2 * hx - 2 * w, 0.4, 7); const uv = hz2.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 22); k.add('hazard', hz2, [c.x, BAY.floor + 0.25, BAY.mouth - 10]); }   // threshold stripe
  for (let x = -hx + 26; x <= hx - 26; x += 32) k.add('stnDark', bbox(3, 3, 2 * hz - 20, 0.5), [c.x + x, c.y + hy - w - 2, c.z]);                              // roof beams
  for (const s of [-1, 1]) for (let z = -hz + 30; z < hz - 20; z += 44) k.add('stnDark', bbox(5, 2 * hy - 2 * w, 5, 1), [c.x + s * (hx - w - 3), c.y, c.z + z]);   // wall frames
  // five pads in a row, numbered 1 to 5 from the left as you fly in (build BE, 12 Dec 2026; three pads at -78, 0, 78 until then).
  // The alert pair (Magen) holds the outer two, 1 and 5. Shilo Control gives you one of 2, 3 or 4 with each clearance (Tov: "when landing at Shilo, vary the pad").
  for (const [i, px] of [[0, -96], [1, -48], [2, 0], [3, 48], [4, 96]]) { const p = new THREE.Vector3(c.x + px, BAY.floor, c.z - 22); BAY.pads.push(p);
    k.add('stnDark', cylZ(17, 17, 0.5, 40), [p.x, p.y + 0.25, p.z], [Math.PI / 2, 0, 0]); k.add('hazard', new THREE.TorusGeometry(15.5, 0.7, 6, 48).rotateX(Math.PI / 2), [p.x, p.y + 0.6, p.z]); }
  // service gear along the back wall: tool carts, fuel bowser, crates
  SEED = 23; for (let i = 0; i < 12; i++) { const x = c.x - hx + 24 + rnd() * (2 * hx - 48), s = 3 + rnd() * 5; k.add(rnd() < 0.5 ? 'stnRust' : 'stnDark', bbox(s * 1.6, s, s, 0.4), [x, BAY.floor + s / 2, c.z - hz + w + 6 + rnd() * 8]); }
  k.add('stnRust', cylZ(3.2, 3.2, 12, 16), [c.x + 40, BAY.floor + 4, c.z - hz + 26], [0, Math.PI / 2, 0]); k.add('black', bbox(11, 2, 6, 0.4), [c.x + 40, BAY.floor + 1, c.z - hz + 26]);
  station.add(k.build());
  // light inside: roof strips and a warm glow you can see from across the system
  for (let x = -hx + 40; x <= hx - 40; x += 64) { const strip = new THREE.Mesh(new THREE.BoxGeometry(5, 0.8, 2 * hz - 44), emissive(0xfff0d8, 1.5)); strip.position.set(c.x + x, c.y + hy - w - 4.5, c.z); station.add(strip); }
  // no real lamp here: a real light makes every lit surface in the scene cost more. The bay is built from the self-lit hangar material instead.
  glow(0xffd9a0, 300, [c.x, c.y, BAY.mouth - 30], station, 0.35);
  const sign = decal(textTex(['FIGHTER BAY  ' + 'מוסך'], 1024, 128, { size: 84, color: '#f1e9d2' }), 150, 18, [c.x, c.y + hy + 5, BAY.mouth - 1.6], [0, 0, 0], station);
  // pad-number plates on the back wall
  BAY.pads.forEach((p, i) => decal(textTex([String(i + 1)], 128, 128, { size: 100, color: '#f1e9d2' }), 12, 12, [p.x, c.y + 6, c.z - hz + w + 0.4], [0, 0, 0], station));
  // lead-in lights: a line of lamps out from the mouth, red while the bay is closed to you, running green once you are cleared
  for (let i = 0; i < 24; i++) LIFE.leadIn.push(glow(0xff3020, 16, [c.x, c.y, BAY.mouth + 40 + i * 62], station, 0.5));   /* 24 lamps, 1.5 km (16 lamps, 1 km and size 13 until 7 Dec 2026) */
  // approach funnel (7 Dec 2026): two rows of steady lamps that close in toward the mouth, 200 m out each side at 1.5 km to 70 m at the mouth. Keep between them and you arrive on the centre line.
  BAY.funnel = []; for (let i = 0; i < 12; i++) { const z = BAY.mouth + 60 + i * 125, w = 70 + (z - BAY.mouth) / 1500 * 130; for (const s of [-1, 1]) BAY.funnel.push(glow(0xff3020, 14, [c.x + s * w, c.y, z], station, 0)); }
  // your pad's speed lights (7 Dec 2026): eight lamps round the pad. Once you are cleared they show your speed in the bay: green under 10 m/s (the pad takes you), amber to 20, red above.
  // From build BE they move to whichever pad Shilo Control gives you (padLightsTo below).
  BAY.padLights = []; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, p = BAY.pads[1]; BAY.padLights.push(glow(0x30ff5a, 5, [p.x + Math.cos(a) * 15.5, p.y + 1.4, p.z + Math.sin(a) * 15.5], station, 0)); }
  BAY.rim = [0, 1, 2, 3].map(i => glow(0xff3020, 20, [c.x + (i % 2 ? 1 : -1) * (hx + 5), c.y + (i < 2 ? 1 : -1) * (hy + 4), BAY.mouth - 6], station, 0.9));
  // two Gidons of the station flight stand on the outer pads
  BAY.parked = BAY.alert.map((pi, i) => { const g = buildGidon({ name: 'גדעון', num: String(45 + i), kills: false, emblem: 'navy', stores: i ? 'strike' : 'cap' }); g.position.copy(BAY.pads[pi]).add(new THREE.Vector3(0, 2.2, 0)); g.rotation.y = Math.PI; station.add(g); return g; }); }
// the bay is hollow: inside it the nearest solid is a wall, the deck or the roof; outside it is the box
flushGlows();
function sdBay(p) { const { c, hx, hy, hz, wall: w } = BAY, dx = Math.abs(p.x - c.x), dy = p.y - c.y, dz = p.z - c.z;
  if (dx < hx - w && Math.abs(dy) < hy - w && dz > -hz + w && dz < hz + 40) return Math.min(hx - w - dx, hy - w - Math.abs(dy), dz + hz - w) + (dz > hz ? dz - hz : 0);
  return Math.max(dx - hx, Math.abs(dy) - hy, Math.abs(dz) - hz); }
// the fighter stowage deck that hangs under the forward half of the bay (build BP; built in 11_xbay.js)
const STOW = { hx: 104, z0: 20, z1: 103, clear: 14, slab: 3, wall: 3 };
function sdStow(p) { const c = BAY.c, top = c.y - BAY.hy, h = (STOW.clear + STOW.slab) / 2; return Math.max(Math.abs(p.x - c.x) - STOW.hx, Math.abs(p.y - (top - h)) - h, Math.abs(p.z - c.z - (STOW.z0 + STOW.z1) / 2) - (STOW.z1 - STOW.z0) / 2); }
{ const base = SOLIDS[0].sd; SOLIDS[0].sd = p => Math.min(base(p), sdBay(p), sdStow(p)); }

// ----- shuttles and tugs -----
MATS.shWhite ||= new THREE.MeshStandardMaterial({ color: 0xd9dcde, roughness: 0.55, metalness: 0.45 }); MATS.shRed ||= new THREE.MeshStandardMaterial({ color: 0xb3261a, roughness: 0.6, metalness: 0.3 });
function buildShuttle(kind) { const k = new Kit(), grp = new THREE.Group(), body = kind === 'med' ? 'shWhite' : kind === 'navy' ? 'capHull' : 'stn', trim = kind === 'med' ? 'shRed' : kind === 'navy' ? 'capTek' : 'stnRust';
  if (kind === 'tug') { k.add('frtYel', bbox(7, 5.5, 8, 0.8), [0, 0, 0]); k.add('stnDark', bbox(8.4, 4, 5, 0.6), [0, 0, 5]); k.add('glass', bbox(4.4, 1.8, 1.6, 0.3), [0, 1.2, -4.2]);
    for (const s of [-1, 1]) { k.add('stnDark', bbox(1.1, 1.1, 9, 0.2), [s * 3.2, -1.6, -7.5]); k.add('steel', bbox(1.6, 2.4, 1.2, 0.2), [s * 3.2, -1.6, -12]); k.add('nozzle', cylZ(1.5, 1.9, 2.4, 16), [s * 2.6, 0, 8.4]); }
    k.add('hazard', new THREE.BoxGeometry(7.1, 0.9, 8.1), [0, -2.2, 0]); }
  else { k.add(body, bbox(4.6, 3.6, 12, 0.7), [0, 0, 0]); k.add(body, bbox(3.8, 2.6, 3.4, 0.9), [0, -0.2, -7.2]); k.add('glass', bbox(3.5, 1.4, 2.6, 0.4), [0, 0.95, -7.0]);
    k.add(trim, box(4.7, 0.5, 9), [0, 0.2, 0.6]); k.add('stnDark', bbox(5.4, 1.2, 4.5, 0.3), [0, -1.5, 2]);
    for (const s of [-1, 1]) { k.add('stnDark', bbox(1.5, 1.7, 6, 0.4), [s * 3.0, 0.2, 3.4]); k.add('nozzle', cylZ(0.75, 0.95, 1.6, 14), [s * 3.0, 0.2, 6.9]); k.add('stnDark', box(0.25, 1.3, 7), [s * 1.8, -2.3, 0]); k.add('stnDark', box(0.5, 0.25, 8), [s * 1.8, -3.0, 0]); } }
  grp.add(k.build());
  const zN = kind === 'tug' ? 9.8 : 7.8, xN = kind === 'tug' ? 2.6 : 3.0;
  grp.userData.glows = [-1, 1].map(s => glow(0x8fc8ff, 5, [s * xN, kind === 'tug' ? 0 : 0.2, zN], grp, 0.8));
  glowS(0xff2a1e, 2.2, [-(kind === 'tug' ? 3.7 : 2.5), 0.4, 0], grp); glowS(0x30ff5a, 2.2, [kind === 'tug' ? 3.7 : 2.5, 0.4, 0], grp);
  glowS(0xfff4d8, kind === 'tug' ? 9 : 6, [0, -0.6, kind === 'tug' ? -5 : -9], grp, 0.85);                                              // work lamp forward
  LIFE.strobes.push({ s: glow(kind === 'med' ? 0xff4030 : 0xffffff, 4.5, [0, kind === 'tug' ? 3.2 : 2.2, 1], grp, 0), ph: Math.random(), per: kind === 'med' ? 0.7 : 1.3 });
  return grp; }
// pads: where a craft stands (p), and which way it leaves (n). lift is how far it backs out along n before turning.
const PADS = {
  // the drum pads sit on the drum's fixed band (BAND, radius 270), since the drum itself spins
  drumA: { p: new THREE.Vector3(-15, 0, -316), n: new THREE.Vector3(0, 0, -1), lift: 150 }, drumB: { p: new THREE.Vector3(165, 0, -316), n: new THREE.Vector3(0, 0, -1), lift: 150 },
  drumC: { p: new THREE.Vector3(75, 0, -316), n: new THREE.Vector3(0, 0, -1), lift: 150 }, drumLow: { p: new THREE.Vector3(60, -316, 0), n: new THREE.Vector3(0, -1, 0), lift: 170 },
  tanks: { p: new THREE.Vector3(-1500, -292, 60), n: new THREE.Vector3(0, -1, 0), lift: 160 }, ring: { p: new THREE.Vector3(1810, 0, -545), n: new THREE.Vector3(0.3, 0, -1).normalize(), lift: 140 },
  drumD: { p: new THREE.Vector3(-105, 0, -316), n: new THREE.Vector3(0, 0, -1), lift: 150 },
  bay: { p: BAY.c.clone().add(new THREE.Vector3(-24, -BAY.hy + BAY.wall + 5, 40)), n: new THREE.Vector3(0, 0, 1), lift: 240 },   // forward of pads two and three, between their lanes (x -39 until build BE)
  arm: { p: atL(benayahu, [0, benayahu.userData.H * 0.62 + 5, benayahu.userData.L * 0.12]).add(new THREE.Vector3(0, 0, -60)), n: new THREE.Vector3(0, 0, -1), lift: 140 },
  yoav: { p: atL(yoav, yoav.userData.bay).add(dirL(yoav, [1, 0, 0]).multiplyScalar(9)), n: dirL(yoav, [1, 0, 0]), lift: 220 },
  yeh: { p: atL(yehoshua, yehoshua.userData.deck), n: dirL(yehoshua, [0, 0, -1]), lift: yehoshua.userData.L * 0.56 },
  // Yerushalayim: the point where a shuttle drops into the atmosphere, 1.5 km above the surface under the station. Craft that reach it are on the planet until they come back up.
  gilad: (() => { const up = PC.clone().negate().normalize(); return { p: PC.clone().addScaledVector(up, PR + 1500), n: up, lift: 1200 }; })() };
// routes fly pad, lift point, any via points, approach point, pad. Via points keep craft clear of the spine, the ring and the radiators.
const VIA = { 'drumLow>arm': [[1100, -640, -620], [1900, -700, -520]], 'arm>drumLow': [[1900, -700, -520], [1100, -640, -620]], 'tanks>ring': [[-600, -560, -700], [1300, -420, -900]], 'ring>tanks': [[1300, -420, -900], [-600, -560, -700]],
  'bay>drumD': [[1360, -430, 520], [600, -560, -300]], 'drumD>bay': [[600, -560, -300], [1360, -430, 560]], 'bay>drumB': [[1360, -430, 520], [640, -560, -300]], 'drumB>bay': [[640, -560, -300], [1360, -430, 560]] };
// Build BQ (Tov, 13 Dec 2026: check every path for craft through doors and walls): a craft bound for Yehoshua's middle deck, or leaving it, used to turn for the deck
// from wherever it was and cut her bow or flank. It now rounds a point 800 m off her beam on its own side, then lines up 700 m ahead of her bow on the deck's axis.
function yehVias(other) { const L = yehoshua.userData.L, dk = yehoshua.userData.deck, l = yehoshua.worldToLocal(other.clone().add(world.position)), tip = -L / 2, out = [];
  if (l.z > tip - 300) out.push(atL(yehoshua, [(l.x < 0 ? -1 : 1) * 800, dk[1] + clamp(l.y, -200, 200), tip - 500]));
  out.push(atL(yehoshua, [0, dk[1], tip - 700])); return out; }
function route(a, b) { const A = PADS[a], B = PADS[b], pts = [A.p.clone().addScaledVector(A.n, A.lift)], bl = B.p.clone().addScaledVector(B.n, B.lift);
  if (a === 'yeh') pts.push(...yehVias(bl).reverse()); for (const v of VIA[a + '>' + b] || []) pts.push(new THREE.Vector3(...v)); if (b === 'yeh') pts.push(...yehVias(pts[pts.length - 1]));
  pts.push(bl); routeClear(pts); pts.push(B.p.clone()); return pts; }
// any leg that passes within 40 m of a hull gets a detour point 220 m off that hull, up to six of them a route (the ends near their own pads excepted)
function routeClear(pts) { const p = new THREE.Vector3(), g = new THREE.Vector3(), q = new THREE.Vector3(), a0 = pts[0], b0 = pts[pts.length - 1];
  const sdAll = v => { let m = 1e9, w = null; for (const so of SOLIDS) { if (!so.o.visible) continue; const d = hullSd(so, v); if (d < m) { m = d; w = so; } } return [m, w]; };
  for (let n = 0; n < 6; n++) { let worst = 40, at = -1, wp = null, wso = null;
    for (let i = 0; i < pts.length - 1; i++) { const A = pts[i], B = pts[i + 1], len = A.distanceTo(B), N = Math.ceil(len / 30);
      for (let k = 1; k < N; k++) { p.lerpVectors(A, B, k / N); if (p.distanceTo(a0) < 160 || p.distanceTo(b0) < 160) continue; const [d, so] = sdAll(p); if (d < worst) { worst = d; at = i; wp = p.clone(); wso = so; } } }
    if (at < 0) return pts;
    for (let k = 0; k < 40 && hullSd(wso, wp) < 220; k++) { const h = 4; g.set(hullSd(wso, q.copy(wp).setX(wp.x + h)) - hullSd(wso, q.copy(wp).setX(wp.x - h)), hullSd(wso, q.copy(wp).setY(wp.y + h)) - hullSd(wso, q.copy(wp).setY(wp.y - h)), hullSd(wso, q.copy(wp).setZ(wp.z + h)) - hullSd(wso, q.copy(wp).setZ(wp.z - h)));
      if (g.lengthSq() < 1e-8) g.set(0, 1, 0); wp.addScaledVector(g.normalize(), 30); }
    pts.splice(at + 1, 0, wp); }
  return pts; }
function makeCraft(kind, name, code, pad, o = {}) { const obj = buildShuttle(kind); world.add(obj); const P = PADS[pad];
  const c = { kind, obj, pad, pos: P.p.clone(), dir: P.n.clone(), spd: 0, path: null, i: 0, idle: 5 + Math.random() * 30, vmax: kind === 'tug' ? 45 : 85, acc: kind === 'tug' ? 6 : 9, turn: 0.9, note: 'On the pad', ...o };
  c.contact = { name, he: kind === 'tug' ? 'גוררת' : 'מעבורת', cls: kind === 'tug' ? 'Tug, 20 m' : kind === 'med' ? 'Medical shuttle, 17 m' : 'Shuttle, 17 m', minor: true, life: c,
    sq: { code, call: name.toUpperCase(), type: kind === 'tug' ? 'Tug' : 'Shuttle', fac: kind === 'navy' ? 'Israelite' : 'Shilo traffic' }, obj, kind: null, r: 11, plan: 'fighter' };
  CONTACTS.push(c.contact); obj.position.copy(c.pos); LIFE.craft.push(c); return c; }
const CRAFT = {
  yeh1: makeCraft('navy', 'Yehoshua shuttle 1', '5101', 'yeh'), yeh2: makeCraft('navy', 'Yehoshua shuttle 2', '5102', 'yeh', { off: new THREE.Vector3(0, 9, 0) }),
  med: makeCraft('med', 'Shilo medical', '5190', 'drumA'), yoav: makeCraft('navy', 'Yoav shuttle', '5131', 'yoav'), crew: makeCraft('std', 'Shilo shuttle 3', '5203', 'drumLow'),
  cargo: makeCraft('std', 'Shilo lighter 5', '5205', 'tanks'), shiftA: makeCraft('std', 'Shilo shuttle 6', '5206', 'drumB'), shiftB: makeCraft('std', 'Shilo shuttle 7', '5207', 'bay'),
  tug1: makeCraft('tug', 'Shilo tug 1', '5301', 'ring'), tug2: makeCraft('tug', 'Shilo tug 2', '5302', 'ring', { off: new THREE.Vector3(0, 40, 0) }),
  // longer hauls: ship to ship, and up and down from Yerushalayim. These cruise at several times pad speed once clear of the pads.
  yoav2: makeCraft('navy', 'Yoav shuttle 2', '5132', 'yoav', { off: new THREE.Vector3(0, 14, 0), cruise: 3.5 }),
  gil1: makeCraft('std', 'Yerushalayim lighter 1', '5401', 'tanks', { off: new THREE.Vector3(34, 0, 0), cruise: 6 }), gil2: makeCraft('std', 'Yerushalayim lighter 2', '5402', 'gilad', { off: new THREE.Vector3(60, 0, 40), cruise: 6 }) };
CRAFT.gil2.obj.visible = false; CRAFT.gil2.note = 'On the surface at Yerushalayim';
for (const c of LIFE.craft) if (c.off) { c.pos.add(c.off); c.obj.position.copy(c.pos); }
flushGlows();   // the shuttles' own lamps
function sendCraft(c, to, note) { if (!c || c.path || c.dead || c.pad === to) return false; c.obj.visible = true; c.path = route(c.pad, to); if (c.off) c.path.forEach((p, i) => { if (i) p.add(c.off); }); c.i = 0; c.to = to; c.note = note || 'Under way'; return true; }
// scheduled runs. Each names the radio exchange that goes with it, so a call about shuttles always has shuttles behind it.
const RUNS = [
  { id: 'y3', go: () => { const a = CRAFT.yeh1, b = CRAFT.yeh2; if (a.pad !== b.pad || a.path || b.path || a.dead || b.dead) return false;
      if (a.pad === 'yeh') { sendCraft(a, 'drumA', 'Yehoshua to the habitat drum'); LIFE.later = { t: 7, f: () => sendCraft(b, 'drumA', 'Yehoshua to the habitat drum') }; return true; }
      sendCraft(a, 'yeh', 'Returning to Yehoshua'); LIFE.later = { t: 7, f: () => sendCraft(b, 'yeh', 'Returning to Yehoshua') }; return false; } },
  { id: 'h1', go: () => CRAFT.med.pad === 'drumA' ? sendCraft(CRAFT.med, 'yeh', 'Medical run to Yehoshua') : (sendCraft(CRAFT.med, 'drumA', 'Returning to the drum'), false) },
  { id: 'c2', go: () => { const a = sendCraft(CRAFT.shiftA, CRAFT.shiftA.pad === 'drumB' ? 'bay' : 'drumB', 'Shift change'), b = sendCraft(CRAFT.shiftB, CRAFT.shiftB.pad === 'bay' ? 'drumD' : 'bay', 'Shift change'); return a || b; } },
  { id: 'b1', go: () => CRAFT.crew.pad === 'drumLow' ? sendCraft(CRAFT.crew, 'arm', 'Crew rotation, Benayahu') : (sendCraft(CRAFT.crew, 'drumLow', 'Returning to the drum'), false) },
  { id: null, go: () => sendCraft(CRAFT.yoav, CRAFT.yoav.pad === 'yoav' ? 'drumC' : 'yoav', CRAFT.yoav.pad === 'yoav' ? 'Yoav to the habitat drum' : 'Returning to Yoav') },
  { id: null, go: () => sendCraft(CRAFT.cargo, CRAFT.cargo.pad === 'tanks' ? 'ring' : 'tanks', 'Stores run') },
  { id: null, go: () => sendCraft(CRAFT.yoav2, CRAFT.yoav2.pad === 'yoav' ? 'yeh' : 'yoav', CRAFT.yoav2.pad === 'yoav' ? 'Staff transfer, Yoav to Yehoshua' : 'Staff transfer, Yehoshua to Yoav') },
  { id: null, go: () => sendCraft(CRAFT.gil1, CRAFT.gil1.pad === 'tanks' ? 'gilad' : 'tanks', CRAFT.gil1.pad === 'tanks' ? 'Down to Yerushalayim' : 'Up from Yerushalayim with stores for Shilo') },
  { id: null, go: () => { const c = CRAFT.gil2; if (c.pad === 'gilad') { const to = Math.random() < 0.5 ? 'yeh' : 'yoav'; return sendCraft(c, to, 'Up from Yerushalayim for ' + (to === 'yeh' ? 'Yehoshua' : 'Yoav')); } return sendCraft(c, 'gilad', 'Down to Yerushalayim'); } } ];
const RUN_IDS = RUNS.map(r => r.id).filter(Boolean);
// the ambient picker in 11_sim.js calls this when it chooses one of the shuttle exchanges; false means "not now", and the call is skipped
function lifeRadio(id) { const r = RUNS.find(x => x.id === id); return r ? !!r.go() : true; }
const _lt = new THREE.Vector3(), _lv = new THREE.Vector3(), _lm = new THREE.Matrix4(), _lq2 = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0);
function stepCraft(c, dt) {
  if (c.ent && c.ent.dead) { c.dead = true; c.path = null; if ((c.back = (c.back || 150) - dt) < 0) { c.dead = false; c.back = 0; c.ent.dead = false; c.ent.hl = c.ent.hlMax; c.ent.sh = c.ent.shMax; c.pos.copy(PADS[c.pad].p); if (c.off) c.pos.add(c.off); c.dir.copy(PADS[c.pad].n); c.spd = 0; c.obj.visible = true; } return; }
  if (c.tow) { const F = c.tow; if (!['final', 'turn', 'depart', 'request'].includes(F.state) || !F.obj.visible) { c.tow = null; c.path = [c.pos.clone().add(_lv.set(0, 70, 0).applyQuaternion(F.obj.quaternion)), PADS.ring.p.clone().addScaledVector(PADS.ring.n, 140).add(c.off || _lv.set(0, 0, 0)), PADS.ring.p.clone().add(c.off || _lv.set(0, 0, 0))]; c.noBack = true;   /* up and clear of the hauler first (build BQ) */ c.i = 0; c.to = 'ring'; c.note = 'Returning to the ring'; }
    else { c.goal = _lv.set(c === CRAFT.tug1 ? 34 : -34, 6, -30).applyQuaternion(F.obj.quaternion).add(F.pos).clone(); } }
  if (c.hold) { c.hold = false; c.spd = 0; if (c.ent) c.ent.vel.set(0, 0, 0); return; }   // held this frame (Yehoshua's doors are shut to it): no creep (build BQ)
  if (c.tow) { const F = c.tow, l = _lt.copy(c.pos).sub(F.pos).applyQuaternion(_lq2.copy(F.obj.quaternion).invert()), gx = c === CRAFT.tug1 ? 34 : -34;   // on the far side of its hauler a tug climbs over it (build BQ)
    if (l.x * gx < 0 && Math.abs(l.z) < 110 && Math.abs(l.y) < 30) c.goal = _lv.set(gx, 48, -30).applyQuaternion(F.obj.quaternion).add(F.pos).clone(); }
  let goal = c.tow ? c.goal : c.path ? c.path[c.i] : null;
  if (!goal) { c.spd = 0; if (c.ent) c.ent.vel.set(0, 0, 0); return; }
  const d = _lv.copy(goal).sub(c.pos), dist = d.length(), last = c.tow || c.i === c.path.length - 1, backing = !c.tow && c.i === 0 && c.path.length > 2 && !c.noBack;
  if (dist > 0.5) d.multiplyScalar(1 / dist);
  // leave a pad tail-first along its normal, then turn; arrive nose-first and slow to a stop
  const want = backing ? PADS[c.pad].n : d; if (!backing || c.dir.dot(want) < 0.999) { const k = Math.min(1, dt * c.turn * (c.spd < 12 ? 2.2 : 1)); c.dir.lerp(backing ? c.dir : want, k).normalize(); }
  // clear of the pads a long-haul craft opens up to its cruise speed, and slows again before the next turn
  const far = c.cruise && !c.tow && !backing && !last && c.pos.distanceTo(c.path[0]) > 600 ? c.cruise : 1, vm = c.vmax * far;
  const appr = !c.tow && !last && c.i === c.path.length - 2;   /* the approach point off the pad: reached slowly and exactly, so the last leg runs down the pad's own axis (build BQ) */
  const vWant = Math.min(c.vmax * (backing ? 0.3 : 1) * far, appr ? Math.sqrt(2 * c.acc * 0.6 * dist) + 14 : 1e9, last ? Math.sqrt(2 * c.acc * 0.6 * Math.max(0, dist - 1)) + 1.5 : far > 1 ? Math.sqrt(2 * c.acc * far * 0.5 * dist) + c.vmax : c.vmax, 12 + (vm - 15) * Math.max(0, backing ? 1 : c.dir.dot(d)));
  c.spd += clamp(vWant - c.spd, -c.acc * far * dt, c.acc * far * dt);
  if (backing) c.pos.addScaledVector(d, c.spd * dt); else c.pos.addScaledVector(c.dir, c.spd * dt * (dist < 60 && last ? 0.4 : 1)).addScaledVector(d, dist < 60 && last ? c.spd * dt * 0.6 : 0);
  if (!c.tow && dist < (last ? 2 : appr ? 12 : Math.max(30, c.spd * 1.1))) { if (last) { c.pad = c.to; c.path = null; c.noBack = false; c.spd = 0; c.idle = 25 + Math.random() * 40; c.note = 'On the pad'; if (c.pad === 'gilad') { c.obj.visible = false; c.note = 'On the surface at Yerushalayim'; } } else c.i++; }
  // safety net (build BQ): between its pads a craft is pushed off any hull it comes within 40 m of, along the hull's surface normal
  if (c.tow ? dist > 200 : !backing && !last && c.i > 0) for (const so of SOLIDS) { if (!so.o.visible || (c.tow && so.o === c.tow.obj)) continue; const sd = hullSd(so, c.pos); if (sd >= 40) continue; const h = 2;
    _lt.set(hullSd(so, _lv.copy(c.pos).setX(c.pos.x + h)) - hullSd(so, _lv.copy(c.pos).setX(c.pos.x - h)), hullSd(so, _lv.copy(c.pos).setY(c.pos.y + h)) - hullSd(so, _lv.copy(c.pos).setY(c.pos.y - h)), hullSd(so, _lv.copy(c.pos).setZ(c.pos.z + h)) - hullSd(so, _lv.copy(c.pos).setZ(c.pos.z - h)));
    if (_lt.lengthSq() > 1e-8) c.pos.addScaledVector(_lt.normalize(), Math.min((40 - sd) * 0.5, 60 * dt + Math.max(0, -sd))); }
  c.obj.position.copy(c.pos); _lm.lookAt(_lv.set(0, 0, 0), c.dir, _up); c.obj.quaternion.slerp(_lq2.setFromRotationMatrix(_lm), Math.min(1, dt * 3));
  for (const g of c.obj.userData.glows) g.material.opacity = 0.25 + 0.6 * Math.min(1, c.spd / 40);
  if (c.ent) c.ent.vel.copy(c.dir).multiplyScalar(c.spd); }

// ----- ship flights: each capital ship keeps its own Gidons on a close patrol; they fight only inside their ship's sector -----
const FLIGHTS = [];
function shipFlight(ship, call, he, n, R, num0) { const c0 = ship.position, loop = [...Array(8)].map((_, k) => { const a = k * Math.PI / 4; return new THREE.Vector3(c0.x + Math.cos(a) * R, c0.y + 260 + Math.sin(2 * a) * 120, c0.z + Math.sin(a) * R); });
  for (let i = 0; i < n; i++) { const g = buildGidon({ name: 'גדעון', num: String(num0 + i), kills: false, emblem: 'navy' }); world.add(g); const wp = (i * 4) % 8; g.position.copy(loop[wp]).add(new THREE.Vector3(i * 30, i * 22, 0)); g.lookAt(loop[(wp + 1) % 8]); g.rotateY(Math.PI);
    const contact = { name: call + ' ' + (i + 1), he, cls: 'Gidon fighter, 14 m', sq: { code: String(2000 + num0 + i), call: call.toUpperCase() + ' ' + (i + 1), type: 'Fighter', fac: 'Israelite' }, obj: g, kind: 'F', emit: 0.25, sweep: 2.4, r: 9, plan: 'fighter', flight: ship };
    CONTACTS.push(contact); FLIGHTS.push({ g, contact, loop, wp, ship, leash: R + 5200 }); } }
shipFlight(yehoshua, 'Nevel', 'נבל', 2, 1500, 51); shipFlight(yoav, 'Tof', 'תוף', 2, 900, 61);

// ----- docking at the fighter bay -----
const DOCK_Q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);   // on the pad you face the mouth (+z)
// Shilo Control picks your pad with each clearance (build BE): one of pads 2, 3 and 4, never the one you had last time, and never the one the crate hauler is working.
// The check ride keeps pad two, since the instructor's recorded line names it. Asking again while still cleared keeps the pad you were given.
function padPick() { if (typeof TUT !== 'undefined' && TUT.on) return 1;
  const h = SITE_SHILO.crew.hauler, busy = h && h.out ? h.pad : -1, opts = BAY.mine.filter(i => i !== BAY.my && i !== busy);
  return opts.length ? opts[(Math.random() * opts.length) | 0] : BAY.my; }
function padLightsTo(i) { const p = BAY.pads[i]; BAY.padLights.forEach((g, k) => { const a = k * Math.PI / 4; g.position.set(p.x + Math.cos(a) * 15.5, p.y + 1.4, p.z + Math.sin(a) * 15.5); }); }
function dockClear() { if (!BAY.cleared) { BAY.my = padPick(); padLightsTo(BAY.my); log('docking clearance: Shilo pad ' + (BAY.my + 1)); }
  BAY.cleared = true; BAY.clrT = clockT; say('Cleared to the fighter bay, pad ' + PAD_WORD[BAY.my] + '. Follow the green lights.'); return BAY.my === 1 ? 'r_dockOK' : 'r_dockOK' + (BAY.my + 1); }
function dockDepart() { if (S.docked) { S.docked = false; BAY.phase = 'out'; BAY.t = 0; BAY.cleared = false; say('Released. Throttle up and fly out through the mouth.'); } return 'r_depart'; }
function insideBay(p, m = 0) { const { c, hx, hy, hz, wall: w } = BAY; return Math.abs(p.x - c.x) < hx - w - m && Math.abs(p.y - c.y) < hy - w - m && p.z - c.z > -hz + w + m && p.z - c.z < hz; }
function updateDock(dt) { const pad = BAY.pad(), rest = _lv.copy(pad).add(new THREE.Vector3(0, 2.6, 0)).clone();
  if (S.dead) { S.docked = false; BAY.phase = null; return; }
  if (S.docked) { S.pos.copy(rest); S.q.copy(DOCK_Q); S.vel.set(0, 0, 0); S.w.set(0, 0, 0); S.spd = 0; S.thr = 0; S.cruiseOn = false; return; }
  if (BAY.phase === 'settle') { BAY.t += dt; const k = Math.min(1, dt * 1.6); S.pos.lerp(rest, k); S.q.slerp(DOCK_Q, k); S.vel.set(0, 0, 0); S.w.set(0, 0, 0); S.spd = 0; S.thr = 0;
    if (BAY.t > 3.2) { BAY.phase = null; S.docked = true; S.shield = 1; S.gunE = 1; sound.cue('thunk'); say('Docked at Shilo, pad ' + PAD_WORD[BAY.my] + '. Shields and guns recharged. Ground crew coming out for missiles, fuel and the hull.'); radioQ.length = 0; radioId(BAY.my === 1 ? 'r_docked' : 'r_docked' + (BAY.my + 1)); } return; }
  if (BAY.phase === 'out') { if (S.pos.y < BAY.floor + 15) S.pos.y += dt * 4.5; else BAY.phase = null; return; }   // the pad lifts you clear of the deck, then you have the ship
  if (BAY.cleared && clockT - BAY.clrT > 600) { BAY.cleared = false; say('Docking clearance expired'); }
  if (insideBay(S.pos, 4)) { const v = S.lane ? S.spd : S.vel.length(), dx = Math.abs(S.pos.x - pad.x), dz = Math.abs(S.pos.z - pad.z);
    if (!BAY.cleared && !BAY.warned) { BAY.warned = true; say('No docking clearance. Comms: Request docking.'); }
    if (BAY.cleared && v < 10 && dx < 24 && dz < 44) { BAY.phase = 'settle'; BAY.t = 0; sound.cue('lock'); say('Pad ' + PAD_WORD[BAY.my] + ' has you. Hands off.'); } } else BAY.warned = false; }
// a ship whose pad holds you (or is settling you) is no solid to you; Yehoshua's hangar (11_xyeh.js) sets its own test in userData.dockHeld
function dockHeld(o) { return o === station ? !!((S.docked && S.dockAt !== 'yeh') || BAY.phase) : !!(o.userData.dockHeld && o.userData.dockHeld()); }
const DOCK_RANGE = () => Math.round(S.pos.distanceTo(_lv.set(BAY.c.x, BAY.c.y, BAY.mouth)));

// ----- once the combat module is up: give the craft hit points and hand the ship flights to the fighter AI -----
function lifeInit() { LIFE.ready = true;
  for (const c of LIFE.craft) c.ent = c.contact.ent = addEnt(c.obj, { fac: 'isr', kind: 'shuttle', contact: c.contact, shMax: 150, hlMax: 320, r: 11 });
  for (const f of FLIGHTS) f.contact.ent = makeFighter(f.g, 'isr', { contact: f.contact, wp: f.wp, spd: 190, loop: f.loop, leash: f.leash, home: f.ship }); }
function updateLife(dt) { if (!LIFE.ready) lifeInit(); LIFE.t += dt; const t = LIFE.t;
  for (const s of LIFE.strobes) { const p = (t + s.ph) % s.per; s.s.material.opacity = p < 0.07 || (p > 0.18 && p < 0.24) ? 1 : 0; }
  for (const w of LIFE.welds) { w.t -= dt; if (w.t < 0) { w.on = w.on ? 0 : 1; w.t = w.on ? 0.6 + Math.random() * 2.2 : 1.5 + Math.random() * 7; } w.s.material.opacity = w.on ? (Math.random() < 0.7 ? 0.6 + Math.random() * 0.4 : 0.05) : 0; if (w.on) w.s.scale.setScalar(18 + Math.random() * 22); }
  for (const p of LIFE.pods) { p.u += p.v * dt; if (p.u > 1 || p.u < 0) { p.v = -p.v; p.u = clamp(p.u, 0, 1); } p.m.position.set(lerp(p.x0, p.x1, p.u), p.y, p.z); }
  // lead-in lights: red and steady while closed; green and running toward the mouth once cleared
  LIFE.leadIn.forEach((g, i) => { if (BAY.cleared || S.docked) { g.material.color.setHex(0x30ff5a); g.material.opacity = ((t * 9 + i) % 16) < 4 ? 1 : 0.18; } else { g.material.color.setHex(0xff3020); g.material.opacity = i < 3 ? 0.5 : 0; } });
  for (const g of BAY.rim) { g.material.color.setHex(BAY.cleared || S.docked ? 0x30ff5a : 0xff3020); }
  for (const g of BAY.funnel) { if (BAY.cleared && !S.docked) { g.material.color.setHex(0x30ff5a); g.material.opacity = 0.85; } else g.material.opacity = 0; }
  { const v = S.lane ? S.spd : S.vel.length(), pad = BAY.pad(), near = BAY.cleared && !S.docked && S.pos.distanceTo(pad) < 900, inB = insideBay(S.pos, 0), over = inB && Math.abs(S.pos.x - pad.x) < 24 && Math.abs(S.pos.z - pad.z) < 44;
    const col = S.docked || BAY.phase === 'settle' ? 0x30ff5a : v < 10 ? 0x30ff5a : v < 20 ? 0xffb347 : 0xff3020, blink = over && v >= 10 ? (((t * 4) | 0) % 2 ? 1 : 0.15) : 1;
    for (const g of BAY.padLights) { g.material.color.setHex(col); g.material.opacity = S.docked ? 0.5 : near || BAY.phase === 'settle' ? blink : 0; } }   /* over the pad but too fast: the lamps blink */
  // tugs go out to a freighter that is berthing or leaving and ride its bow quarters
  for (const tg of [CRAFT.tug1, CRAFT.tug2]) if (!tg.tow && !tg.path && !tg.dead) { const F = freighters.find(F => ['final', 'turn', 'depart'].includes(F.state) && F.obj.visible && F.pos.distanceTo(PADS.ring.p) < 2600); if (F) { tg.tow = F; tg.note = 'Handling Zevulun ' + F.num; } }
  // other runs start on their own every half minute or so; a run that has a radio exchange also puts it on the air
  LIFE.next -= dt; if (LIFE.next < 0) { LIFE.next = 22 + Math.random() * 26; const r = RUNS[(Math.random() * RUNS.length) | 0], quiet = !radioQ.length && !radioCur;
    if (r.go() && r.id && quiet && !(clockT - (LIFE.last[r.id] || -999) < 150)) { LIFE.last[r.id] = clockT; (AMBIENT.find(x => x[0] === r.id) || [r.id]).forEach(radioId); } }
  if (LIFE.later && (LIFE.later.t -= dt) < 0) { const f = LIFE.later.f; LIFE.later = null; f(); }
  for (const c of LIFE.craft) stepCraft(c, dt);
  updateDock(dt); updateCrew(dt); }
