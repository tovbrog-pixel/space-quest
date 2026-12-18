// ---------- CA: Mitzpe, a small base on the moon, with two shuttles (Tov, 17 Dec 2026: "add a small moon base with a couple of shuttles") ----------
// The base sits on the moon's surface and turns and travels with it. Two shuttles fly circuits from its pads: straight up, out over the plain, round and back down.
// Near the base the moon's "Terrain. Pull up." floor comes down from 3,000 m to MB.low m, so you can fly in over it. No landing, fuel or arms here yet (first pass).
const MB = { dir: new THREE.Vector3(0.3, 0.25, 0.92).normalize(), low: 250, near: 3000, far: 12000, lap: 300, park: 45, shot: 40, obj: null, sh: [], q: new THREE.Quaternion(), p: new THREE.Vector3(), d: 1e9, said: false };
function buildMoonBase() { const k = new Kit();
  k.add('stnDark', new THREE.CylinderGeometry(330, 340, 6, 48), [0, 3, 0]);                                   // the apron
  for (const x of [-120, 120]) { k.add('hangar', new THREE.CylinderGeometry(46, 46, 1.2, 32), [x, 6.6, 0]); k.add('hazard', new THREE.TorusGeometry(47, 1.6, 6, 40).rotateX(Math.PI / 2), [x, 7, 0]); }   // two pads
  for (const [x, z, r] of [[0, -170, 70], [-150, -200, 46], [150, -200, 46], [0, 190, 54]]) { k.add('stn', new THREE.SphereGeometry(r, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), [x, 6, z]); k.add('stnRust', new THREE.CylinderGeometry(r + 2, r + 4, 5, 28), [x, 8, z]); }   // pressure domes
  k.add('stn', box(22, 14, 150), [-75, 13, -185]); k.add('stn', box(22, 14, 150), [75, 13, -185]); k.add('stn', box(16, 12, 300), [0, 12, 10]);   // tubes between them
  k.add('capHull', bbox(120, 36, 70, 4), [-235, 24, 60]); k.add('capDark', box(90, 26, 2), [-235, 20, 96]);                                           // shuttle hangar and its door
  for (let i = 0; i < 4; i++) k.add('frtYel', new THREE.CylinderGeometry(14, 14, 44, 20), [215 + (i % 2) * 34, 28, 40 + (i >> 1) * 36]);            // tank farm
  k.add('steel', new THREE.CylinderGeometry(2.5, 5, 170, 10), [250, 91, -110]); k.add('ord', new THREE.CylinderGeometry(26, 3, 9, 24, 1, true), [250, 150, -98], [0.9, 0, 0]);   // mast and dish
  for (let i = 0; i < 6; i++) k.add('glass', box(60, 1, 24), [-60 + (i % 3) * 60, 2, 268 + (i >> 1) * 30], [-0.5, 0, 0]);                           // solar field
  // --- CA, Tov 17 Dec: "I'm excited about the moon base. Put some cool stuff around it." ---
  // a mass driver: a 1.6 km launch rail on trestles running north-east off the apron, climbing 9 degrees, with coil rings and a loading shed
  { const A = 0.16, L = 1600, yaw = -0.6, at = (d, h = 0) => { const x = 420 + d * Math.cos(A), y = 14 + d * Math.sin(A) + h; return [x * Math.cos(yaw), y, x * Math.sin(yaw)]; };
    k.add('capHull', box(L, 5, 9), at(L / 2), [0, -yaw, A]); k.add('steel', box(L, 1.2, 3), at(L / 2, 4), [0, -yaw, A]);
    for (let d = 60; d < L; d += 110) { k.add('coil', new THREE.TorusGeometry(13, 1.8, 6, 18).rotateY(Math.PI / 2), at(d, 5), [0, -yaw, A]); const h = 14 + d * Math.sin(A); k.add('stnDark', box(4, h, 4), [at(d)[0], h / 2, at(d)[2]]); }
    k.add('stn', bbox(110, 34, 60, 4), at(-40, 6), [0, -yaw, 0]); k.add('hazard', box(112, 4, 62), at(-40, -8), [0, -yaw, 0]); MB.rail = { at, L }; }
  // three radio dishes on a rise to the west
  for (const [x, z, r, t] of [[-760, -260, 70, 0.5], [-930, -60, 55, 0.9], [-700, 40, 55, 0.2]]) { k.add('stn', new THREE.CylinderGeometry(9, 14, 60, 12), [x, 30, z]); k.add('ord', new THREE.SphereGeometry(r, 28, 10, 0, Math.PI * 2, Math.PI * 0.72, Math.PI * 0.28), [x, 60 + r * 0.95, z], [t, 0.6, 0]); k.add('steel', new THREE.CylinderGeometry(1.2, 1.2, r * 0.9, 6), [x, 62 + r * 0.3, z], [t, 0.6, 0]); }
  // an open-cast mine to the south: a stepped pit, a bucket excavator on its rim, a conveyor back to a refinery with two stacks
  for (let i = 0; i < 4; i++) k.add('stnRust', new THREE.TorusGeometry(210 - i * 42, 20, 4, 36).rotateX(Math.PI / 2), [-80, 1 - i * 1.5, 900], [0, i * 0.3, 0], [1, 0.25, 1]);
  k.add('stnDark', new THREE.CylinderGeometry(60, 60, 1, 24), [-80, 0.5, 900]);
  k.add('frtYel', bbox(46, 22, 30, 3), [150, 16, 860]); k.add('frtYel', box(8, 8, 120), [110, 44, 880], [0.35, 0.9, 0]); k.add('steel', new THREE.TorusGeometry(26, 5, 6, 14), [62, 62, 918], [0, 0.9, 0]); k.add('stnDark', box(60, 6, 44), [150, 3, 860]);
  k.add('steel', box(6, 3, 560), [70, 14, 590]); for (let z = 340; z < 860; z += 65) k.add('stnDark', box(3, 12, 3), [70, 6, z]);
  k.add('capDark', bbox(120, 46, 80, 4), [70, 26, 300]); for (const x of [40, 100]) k.add('stnRust', new THREE.CylinderGeometry(7, 9, 130, 12), [x, 95, 285]);
  // an old wreck half sunk in the dust to the east: the stern third of a hauler, there since before the base
  k.add('orevDark', new THREE.CylinderGeometry(42, 50, 260, 14, 1, true), [820, 18, 420], [1.32, 0.5, 0.25]); k.add('orev', new THREE.CylinderGeometry(50, 30, 60, 14), [912, 40, 560], [1.32, 0.5, 0.25]);
  for (let i = 0; i < 5; i++) k.add('orevDark', box(4, 70, 4), [760 + i * 26, 22, 330 + i * 30], [0.5 + i * 0.3, i, 0.4]);
  // a perimeter road ring and the approach light masts
  k.add('stnDark', new THREE.TorusGeometry(470, 7, 3, 64).rotateX(Math.PI / 2), [0, 0.6, 0], [0, 0, 0], [1, 0.12, 1]);
  for (let i = 1; i <= 6; i++) for (const s of [-1, 1]) k.add('steel', new THREE.CylinderGeometry(1, 1.4, 22, 6), [s * 120, 11, 330 + i * 180]);
  const g = k.build(true);
  for (let i = 1; i <= 6; i++) for (const s of [-1, 1]) glow(0x70ff90, 14, [s * 120, 24, 330 + i * 180], g, 0.9);
  for (const [x, z] of [[-760, -260], [-930, -60], [-700, 40]]) glow(0xff5040, 18, [x, 150, z], g, 0.8);
  glow(0xffb060, 90, [70, 60, 300], g, 0.5); glow(0xff7030, 30, [40, 165, 285], g, 0.9); glow(0xff7030, 30, [100, 165, 285], g, 0.9); glow(0xfff0c0, 40, [150, 40, 860], g, 0.7); MB.wreck = glow(0x60ffd0, 22, [820, 60, 420], g, 0.0);
  MB.pulse = glow(0x9fd8ff, 70, MB.rail.at(0, 6), g, 0); MB.rov = [];
  for (let i = 0; i < 3; i++) { const rk = new Kit(); rk.add('frtYel', bbox(7, 3.4, 11, 0.6), [0, 3.4, 0]); rk.add('glass', bbox(5.6, 2, 3.4, 0.4), [0, 5.2, -3]); for (const [x, z] of [[-4, -4], [4, -4], [-4, 0], [4, 0], [-4, 4], [4, 4]]) rk.add('black', new THREE.CylinderGeometry(1.7, 1.7, 1.6, 10).rotateZ(Math.PI / 2), [x, 1.7, z]);
    const r = rk.build(true); r.scale.setScalar(2); glow(0xfff4d0, 16, [0, 4, -7], r, 0.9); g.add(r); MB.rov.push(r); }
  for (const x of [-120, 120]) for (let a = 0; a < 8; a++) glow(0x66ccff, 9, [x + Math.cos(a * Math.PI / 4) * 47, 9, Math.sin(a * Math.PI / 4) * 47], g, 0.9);
  for (const [x, z] of [[0, -170], [-150, -200], [150, -200], [0, 190]]) glow(0xffd9a0, 60, [x, 30, z], g, 0.55);
  MB.beacon = glow(0xff4030, 46, [250, 180, -110], g, 1); glow(0xffffff, 26, [-235, 46, 98], g, 0.8); return g; }
{ const g = buildMoonBase(); world.add(g); MB.obj = g; MB.q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), MB.dir);
  CONTACTS.push({ name: 'Mitzpe Base', he: 'מצפה', cls: 'Moon base with a mass driver, mine and dishes', obj: g, kind: 'S', emit: 0.4, sweep: 6, r: 900, plan: 'station', sq: { code: '0800', call: 'MITZPE BASE', type: 'Moon base', fac: 'Israelite' } });
  for (let i = 0; i < 2; i++) { const o = buildShuttle('navy'); o.scale.setScalar(1.5); world.add(o); const s = i ? -1 : 1, x = s * 120;
    const curve = new THREE.CatmullRomCurve3([[x, 12, 0], [x, 380, 0], [x + s * 900, 900, -600], [s * 4200, 1700, -2600], [s * 8200, 2200, 400], [s * 6200, 1900, 4200], [s * 1800, 1200, 3400], [x + s * 200, 520, 700], [x, 380, 0], [x, 12, 0]].map(p => new THREE.Vector3(...p)), false, 'catmullrom', 0.3);
    const c = { name: 'Mitzpe shuttle ' + (i + 1), he: 'מעבורת', cls: 'Shuttle, 25 m', minor: true, sq: { code: String(5401 + i), call: 'MITZPE SHUTTLE ' + (i + 1), type: 'Shuttle', fac: 'Israelite' }, obj: o, kind: null, r: 16, plan: 'fighter' };
    CONTACTS.push(c); MB.sh.push({ o, curve, t: i * MB.lap * 0.5, c, l: new THREE.Vector3(), l2: new THREE.Vector3(), q: new THREE.Quaternion() }); } }
const _mb1 = new THREE.Vector3(), _mb2 = new THREE.Vector3(), _mbm = new THREE.Matrix4(), _mbq = new THREE.Quaternion(), _mbUp = new THREE.Vector3(0, 1, 0);
function moonBaseUpdate(dt) { const g = MB.obj, mq = moon.quaternion;
  MB.p.copy(MB.dir).multiplyScalar(MOON_R - 2).applyQuaternion(mq).add(moon.position); g.position.copy(MB.p); g.quaternion.copy(mq).multiply(MB.q);
  MB.beacon.material.opacity = (clockT % 2) < 0.25 ? 1 : 0.12;
  // the mass driver throws a cargo pod every MB.shot s: a light runs up the rail in 2.5 s and flashes off the end; rovers drive the ring road and the mine track; the wreck's beacon ticks
  { const ph = (clockT % MB.shot), u = ph / 2.5; if (u < 1) { const d = MB.rail.L * u * u; MB.pulse.position.set(...MB.rail.at(d, 6)); MB.pulse.material.opacity = 0.9; MB.pulse.scale.setScalar(50 + 90 * u); } else MB.pulse.material.opacity = Math.max(0, 0.9 - (u - 1) * 3);
    if (ph < 0.1 && MB.d < 15000 && clockT - (MB.shotT || -99) > 5) { MB.shotT = clockT; if (!MB.shotSaid) { MB.shotSaid = true; log('MOON BASE: mass driver shot seen from ' + (MB.d / 1000).toFixed(1) + ' km'); } }
    MB.rov.forEach((r, i) => { if (i < 2) { const a = clockT * 0.012 * (i ? -1 : 1) + i * 2; r.position.set(Math.cos(a) * 470, 1.5, Math.sin(a) * 470); r.rotation.y = -a + (i ? Math.PI : 0); } else { const t = (clockT * 0.02) % 2, z = 330 + (t < 1 ? t : 2 - t) * 500; r.position.set(40, 1.5, z); r.rotation.y = t < 1 ? Math.PI : 0; } });
    MB.wreck.material.opacity = (clockT % 5) < 0.15 ? 0.9 : 0; }
  for (const s of MB.sh) { s.t = (s.t + dt) % MB.lap; const fly = MB.lap - MB.park, u = s.t < fly ? s.t / fly : 1, e = u * u * (3 - 2 * u);   /* eased, so it lifts and settles slowly; parked on the pad for the rest of the lap */
    s.curve.getPoint(e, s.l); s.curve.getPoint(Math.min(1, e + 0.004), s.l2); const dir = _mb1.copy(s.l2).sub(s.l); dir.y *= 0.25;
    if (dir.lengthSq() > 1e-4 && e > 0.03 && e < 0.97) { _mbm.lookAt(_mb2.set(0, 0, 0), dir.normalize().negate(), _mbUp); _mbq.setFromRotationMatrix(_mbm); s.q.slerp(_mbq, Math.min(1, dt * 1.5)); }   /* nose (-z) along the track, kept near level */
    s.o.position.copy(s.l).applyQuaternion(g.quaternion).add(g.position); s.o.quaternion.copy(g.quaternion).multiply(s.q); s.c.note = s.t >= fly ? 'On the pad at Mitzpe' : e < 0.5 ? 'Outbound from Mitzpe' : 'Returning to Mitzpe'; }
  // the terrain floor comes down as you near the base
  const up = _mb1.copy(S.pos).sub(moon.position), alt = up.length() - MOON_R; MB.d = S.pos.distanceTo(MB.p);
  const ground = Math.sqrt(Math.max(0, MB.d * MB.d - alt * alt)); ORB.floor = MB.low + (3000 - MB.low) * THREE.MathUtils.smoothstep(ground, MB.near, MB.far);
  if (MB.d < 20000 && !MB.said) { MB.said = true; log('MOON BASE: Mitzpe in sight, ' + (MB.d / 1000).toFixed(1) + ' km; terrain floor ' + Math.round(ORB.floor) + ' m here'); } if (MB.d > 40000) MB.said = false; }
{ const f = updateRings; updateRings = function (dt) { f(dt); moonBaseUpdate(dt); }; }
