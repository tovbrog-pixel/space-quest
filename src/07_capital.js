// ---------- capital ships: blocky, armoured and menacing, with sleek prows and fins ----------
// Benayahu frigate 240 m and Yoav cruiser 900 m (Israelite, kept clean); the Yehoshua has its own builder in 07_yehoshua.js
progress(0.62, 'Laying keels...');
await nextFrame();
// weapons, built in a local frame (forward -z) and placed with a matrix: base * local
function partsTo(k, base, list) { for (const [mat, geo, m] of list) k.addM(mat, geo, base.clone().multiply(m)); }
function heavyTurret(k, base, s, mat = 'capHull') { // three long guns in a faceted house on a barbette
  const L = [['capDark', cylZ(1.7 * s, 1.9 * s, 0.9 * s, 24), mtx([0, 0.45 * s, 0], [Math.PI / 2, 0, 0])],
    [mat, plan([[-1.05 * s, -1.9 * s], [1.05 * s, -1.9 * s], [1.75 * s, 0.4 * s], [1.6 * s, 1.7 * s], [-1.6 * s, 1.7 * s], [-1.75 * s, 0.4 * s]], 1.15 * s, 0.12 * s), mtx([0, 1.45 * s, 0])],
    [mat, plan([[-0.8 * s, -1.2 * s], [0.8 * s, -1.2 * s], [1.1 * s, 1.3 * s], [-1.1 * s, 1.3 * s]], 0.35 * s, 0.08 * s), mtx([0, 2.15 * s, 0.2 * s])],      // sloped roof plate
    ['capDark', bbox(2.3 * s, 0.75 * s, 0.6 * s, 0.1 * s), mtx([0, 1.35 * s, -1.95 * s])]];                                                        // mantlet
  // projectile guns: stepped steel tube, recoil sleeve at the mantlet, fume extractor, slotted muzzle brake and an open bore
  for (const x of [-0.62, 0, 0.62]) { const at = (g, z, m = 'steel') => L.push([m, g, mtx([x * s, 1.35 * s, z * s])]);
    at(cylZ(0.3 * s, 0.34 * s, 1.5 * s, 14), -2.6, 'capDark');                         // recoil sleeve
    at(cylZ(0.2 * s, 0.25 * s, 2.6 * s, 14), -4.4); at(cylZ(0.16 * s, 0.2 * s, 2.6 * s, 14), -6.9);   // reinforce and chase
    at(cylZ(0.27 * s, 0.27 * s, 0.7 * s, 14), -5.5, 'capDark');                        // fume extractor
    at(bbox(0.62 * s, 0.34 * s, 0.75 * s, 0.05 * s), -8.45, 'capDark'); at(box(0.66 * s, 0.1 * s, 0.14 * s), -8.3, 'bore'); at(box(0.66 * s, 0.1 * s, 0.14 * s), -8.6, 'bore');   // muzzle brake with two gas ports
    at(cylZ(0.105 * s, 0.105 * s, 0.06 * s, 12), -8.83, 'bore'); }
  L.push(['capDark', box(0.12 * s, 0.7 * s, 0.12 * s), mtx([0.9 * s, 2.5 * s, 1.0 * s])]);                                                     // rangefinder post
  partsTo(k, base, L); }
function twinTurret(k, base, s, mat = 'capHull') {
  const L = [['capDark', cylZ(1.0 * s, 1.1 * s, 0.6 * s, 18), mtx([0, 0.3 * s, 0], [Math.PI / 2, 0, 0])],
    [mat, plan([[-0.7 * s, -1.1 * s], [0.7 * s, -1.1 * s], [1.05 * s, 0.9 * s], [-1.05 * s, 0.9 * s]], 0.85 * s, 0.1 * s), mtx([0, 1.0 * s, 0])]];
  // energy guns: a short emitter tube wound with copper coils, cooling fins behind, and a lit lens at the mouth
  for (const x of [-0.32, 0.32]) { const at = (g, z, m = 'steel') => L.push([m, g, mtx([x * s, 1.0 * s, z * s])]);
    at(cylZ(0.13 * s, 0.16 * s, 3.2 * s, 12), -2.6); for (const z of [-1.7, -2.3, -2.9, -3.5]) at(cylZ(0.2 * s, 0.2 * s, 0.16 * s, 12), z, 'coil');
    at(bbox(0.5 * s, 0.5 * s, 0.7 * s, 0.05 * s), -1.25, 'capDark'); for (const z of [-1.05, -1.25, -1.45]) at(box(0.58 * s, 0.58 * s, 0.05 * s), z, 'capDark');
    at(cylZ(0.21 * s, 0.17 * s, 0.4 * s, 12), -4.3, 'capDark'); at(cylZ(0.13 * s, 0.13 * s, 0.05 * s, 12), -4.5, 'lensB'); }
  partsTo(k, base, L); }
function pdMount(k, base, s) { // point defence: small faceted ball with four fine barrels
  const L = [['capDark', cylZ(0.5 * s, 0.6 * s, 0.4 * s, 12), mtx([0, 0.2 * s, 0], [Math.PI / 2, 0, 0])], ['capHull', new THREE.IcosahedronGeometry(0.5 * s, 0), mtx([0, 0.75 * s, 0])]];
  // rotary cannon: four steel barrels in clamps, with a flash ring and open bores
  for (const [x, y] of [[-0.12, -0.12], [0.12, -0.12], [-0.12, 0.12], [0.12, 0.12]]) { L.push(['steel', cylZ(0.04 * s, 0.05 * s, 1.5 * s, 8), mtx([x * s, 0.75 * s + y * s, -1.0 * s])]); L.push(['bore', cylZ(0.026 * s, 0.026 * s, 0.03 * s, 8), mtx([x * s, 0.75 * s + y * s, -1.76 * s])]); }
  for (const z of [-0.9, -1.5]) L.push(['capDark', cylZ(0.24 * s, 0.24 * s, 0.1 * s, 12), mtx([0, 0.75 * s, z * s])]);
  partsTo(k, base, L); }
function casemate(k, base, s) { // broadside weapon station set into the armour belt, guns pointing outboard (+x)
  partsTo(k, base, [['capDark', bbox(1.0 * s, 1.6 * s, 3.0 * s, 0.15 * s), mtx([0.3 * s, 0, 0])],
    // broadside lances, energy: steel tube, copper coils, amber lens
    ...[[0.35, -0.5], [-0.35, 0.5]].flatMap(([y, z]) => [['steel', cylZ(0.12 * s, 0.16 * s, 2.6 * s, 10), mtx([1.9 * s, y * s, z * s], [0, -Math.PI / 2, 0])],
      ...[1.5, 2.0, 2.5].map(x => ['coil', cylZ(0.2 * s, 0.2 * s, 0.14 * s, 10), mtx([x * s, y * s, z * s], [0, -Math.PI / 2, 0])]),
      ['capDark', cylZ(0.2 * s, 0.16 * s, 0.3 * s, 10), mtx([3.1 * s, y * s, z * s], [0, -Math.PI / 2, 0])], ['lensA', cylZ(0.12 * s, 0.12 * s, 0.05 * s, 10), mtx([3.26 * s, y * s, z * s], [0, -Math.PI / 2, 0])]])]); }
function torpedoBank(k, base, s, fz, n = 4) { // flank launcher: n tubes in an armoured box, angled out and forward. fz is -1 when forward is -z in the bank's frame.
  const L = [['capDark', bbox(2.2 * s, 2.0 * s, (n * 1.3 + 0.8) * s, 0.2 * s), mtx([0.6 * s, 0, 0])], ['capHull', bbox(0.5 * s, 2.3 * s, (n * 1.3 + 1.2) * s, 0.12 * s), mtx([-0.1 * s, 0, 0])]];
  const ang = fz < 0 ? Math.PI - 0.72 : 0.72, dx = Math.sin(0.72), dz = fz * Math.cos(0.72);
  for (let i = 0; i < n; i++) { const z = (i - (n - 1) / 2) * 1.3 * s, at = (m, g, d) => L.push([m, g, mtx([(1.2 + dx * d) * s, 0, z + dz * d * s], [0, ang, 0])]);
    at('steel', cylZ(0.5 * s, 0.5 * s, 3.4 * s, 16), 1.2); at('capDark', cylZ(0.6 * s, 0.6 * s, 0.4 * s, 16), 2.75); at('bore', cylZ(0.4 * s, 0.4 * s, 0.06 * s, 16), 2.94);
    at('red', cylZ(0.52 * s, 0.52 * s, 0.25 * s, 16), 1.9); if (i % 2 === 0) at('ord', new THREE.SphereGeometry(0.36 * s, 12, 8), 2.86); }   // a warhead shows in every other tube: loaded
  partsTo(k, base, L); }
function missileBattery(k, base, s) { // trainable box launcher: eight canisters on a pedestal, raised 30 degrees; every other cell shows a missile nose
  const L = [['capDark', cylZ(1.3 * s, 1.5 * s, 0.7 * s, 16), mtx([0, 0.35 * s, 0], [Math.PI / 2, 0, 0])], ['capDark', bbox(1.0 * s, 1.6 * s, 1.2 * s, 0.1 * s), mtx([0, 1.4 * s, 0.3 * s])]];
  const tilt = 0.52, cy = 2.5 * s, c = Math.cos(tilt), sn = Math.sin(tilt), at = (m, g, x, y, z) => L.push([m, g, mtx([x * s, cy + (y * c - z * sn) * s, (y * sn + z * c) * s], [tilt, 0, 0])]);
  at('capHull', bbox(4.6 * s, 2.4 * s, 4.4 * s, 0.12 * s), 0, 0, 0); at('capDark', bbox(4.8 * s, 0.3 * s, 4.6 * s, 0.06 * s), 0, 0, 0);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const x = (i - 1.5) * 1.08, y = (j - 0.5) * 1.08; at('bore', bbox(0.9 * s, 0.9 * s, 0.1 * s, 0.02 * s), x, y, -2.21);
    if ((i + j) % 2 === 0) { at('ord', cylZ(0.36 * s, 0.36 * s, 0.5 * s, 12), x, y, -2.1); at('red', new THREE.SphereGeometry(0.36 * s, 12, 8), x, y, -2.36); }
    else at('capDark', bbox(0.96 * s, 0.96 * s, 0.12 * s, 0.03 * s), x, y, -2.26); }                                        // a closed blast door
  at('steel', box(0.2 * s, 0.2 * s, 4.8 * s), -2.45, 0, 0); at('steel', box(0.2 * s, 0.2 * s, 4.8 * s), 2.45, 0, 0);
  partsTo(k, base, L); }
function vlsBlock(k, base, w, d, cell) { // missile cells: armoured plate with a grid of hatches
  partsTo(k, base, [['capDark', bbox(w, cell * 0.5, d, cell * 0.1), mtx([0, cell * 0.25, 0])]]);
  for (let x = -w / 2 + cell * 0.7; x < w / 2 - cell * 0.5; x += cell * 1.15) for (let z = -d / 2 + cell * 0.7; z < d / 2 - cell * 0.5; z += cell * 1.15) partsTo(k, base, [['capHull', box(cell * 0.9, cell * 0.12, cell * 0.9), mtx([x, cell * 0.55, z])]]); }
const SHIP = {
  frigate: { H: 0.15, W: 0.14, heavy: [0.78], heavyS: 1 / 30, twin: [0.45, 0.62], twinS: 1 / 60, pd: 6, cas: [0.25, 0.4, 0.55], vls: [[0.66, 0.5]], tower: 0.3, nozzles: 3 },
  cruiser: { H: 0.125, W: 0.12, heavy: [0.83, 0.745, 0.16], heavyS: 1 / 55, twin: [0.32, 0.44, 0.56, 0.66], twinS: 1 / 120, pd: 10, cas: [0.2, 0.28, 0.36, 0.44, 0.52, 0.6], vls: [[0.66, 0.45], [0.5, 0.4]], tower: 0.28, nozzles: 4 },
  battle: { H: 0.12, W: 0.125, heavy: [0.86, 0.79, 0.72, 0.15], heavyS: 1 / 68, twin: [0.3, 0.38, 0.46, 0.54, 0.6, 0.66], twinS: 1 / 150, pd: 16, cas: [0.16, 0.22, 0.28, 0.34, 0.4, 0.46, 0.52, 0.58], vls: [[0.64, 0.45], [0.5, 0.4], [0.4, 0.35]], tower: 0.27, nozzles: 5 } };
function buildCapital(type, L, name, num) {
  const P = SHIP[type], k = new Kit(), grp = new THREE.Group(), H = L * P.H;
  const wF = u => L * (u < 0.62 ? P.W * (0.92 + 0.08 * Math.min(1, u / 0.1)) * (1 - (u - 0.1) * 0.06) : P.W * 0.95 * Math.pow(Math.max(0, (1 - u) / 0.38), 0.85) + 0.0005);
  const topF = u => H * (u < 0.7 ? 0.5 : lerp(0.5, 0.1, Math.pow((u - 0.7) / 0.3, 1.2)));
  const botF = u => H * (u < 0.6 ? 0.5 : lerp(0.5, 0.25, (u - 0.6) / 0.4));
  const zOf = u => -(u - 0.5) * L, GN = [];   // GN: weapon mounts, for the gunnery code
  const US = [0, 0.04, 0.12, 0.25, 0.4, 0.55, 0.62, 0.7, 0.78, 0.86, 0.93, 0.98, 1];
  const secs = US.map(u => ({ z: zOf(u), w: Math.max(wF(u), L * 0.002), top: Math.max(topF(u), L * 0.002), bot: Math.max(botF(u), L * 0.002), c: Math.min(wF(u), H * 0.5) * 0.32 }));
  k.add('capHull', facetLoft(secs));
  // armour belt: separate overlapping plates along both flanks, some dark replacements
  SEED = (L | 0) + 3; const step = 0.045;
  for (const s of [-1, 1]) for (let u = 0.06; u < 0.68; u += step) { const w0 = wF(u), w1 = wF(u + step), ang = Math.atan2(w1 - w0, L * step);
    k.add(rnd() < 0.2 ? 'capDark' : 'capHull', bbox(L * 0.007, H * 0.46, L * step * 0.96, L * 0.0015), [s * ((w0 + w1) / 2 + L * 0.0025), -H * 0.04, zOf(u + step / 2)], [0, -s * ang, 0]); }
  // tekhelet band along the top of the belt
  for (const s of [-1, 1]) for (let u = 0.06; u < 0.68; u += step) { const w0 = wF(u), w1 = wF(u + step), ang = Math.atan2(w1 - w0, L * step);
    k.add('capTek', box(L * 0.003, H * 0.05, L * step), [s * ((w0 + w1) / 2 + L * 0.006), H * 0.215, zOf(u + step / 2)], [0, -s * ang, 0]); }
  // raised citadel and deck sponsons
  k.add('capHull', facetLoft([0.2, 0.3, 0.55, 0.64].map((u, i) => ({ z: zOf(u), w: wF(u) * (i === 0 || i === 3 ? 0.45 : 0.6), top: H * 0.26, bot: H * 0.02, y: topF(u) + H * 0.01, c: H * 0.09 }))));
  for (const s of [-1, 1]) for (const u of P.twin) k.add('capHull', bbox(L * 0.03, H * 0.14, L * 0.04, L * 0.003), [s * (wF(u) - L * 0.012), topF(u) + H * 0.03, zOf(u)]);
  // the bridge tower: stepped blocks with slit windows and swept sensor fins
  const zt = zOf(P.tower), tw = wF(P.tower) * 0.5;
  k.add('capHull', bbox(tw * 1.5, H * 0.5, L * 0.09, L * 0.004), [0, H * 0.72, zt]);
  k.add('capHull', bbox(tw * 1.15, H * 0.42, L * 0.065, L * 0.003), [0, H * 1.15, zt + L * 0.008]);
  k.add('capDark', bbox(tw * 0.8, H * 0.3, L * 0.045, L * 0.003), [0, H * 1.5, zt + L * 0.015]);
  for (const s of [-1, 1]) k.add('capDark', profile([[zt + L * 0.05, H * 0.95], [zt - L * 0.02, H * 1.05], [zt + L * 0.07, H * 1.9], [zt + L * 0.085, H * 1.85]], L * 0.003, 0), [s * tw * 0.42, 0, 0], [0, 0, -s * 0.18]);
  k.add('capDark', box(L * 0.0025, H * 1.1, L * 0.0025), [0, H * 2.05, zt + L * 0.02]); k.add('capDark', box(tw * 0.9, L * 0.002, L * 0.002), [0, H * 2.3, zt + L * 0.02]);
  // keel blade under the bow and a dorsal fin aft: the sleek, menacing lines
  k.add('capDark', profile([[zOf(0.55), -H * 0.45], [zOf(0.8), -H * 0.98], [zOf(0.97), -H * 0.3], [zOf(0.97), -H * 0.22], [zOf(0.55), -H * 0.35]], L * 0.012, L * 0.002));
  k.add('capDark', profile([[zOf(0.03), H * 0.5], [zOf(0.03), H * 0.9], [zOf(0.12), H * 0.5]], L * 0.006, L * 0.001));
  // weapons
  const hs = L * P.heavyS;
  P.heavy.forEach((u, i) => { const aft = u < 0.3, sup = !aft && i === 1; const y = topF(u) + (sup ? H * 0.18 : 0);
    if (sup) k.add('capDark', cylZ(1.9 * hs, 2.1 * hs, H * 0.2, 24), [0, topF(u) + H * 0.1, zOf(u)], [Math.PI / 2, 0, 0]);
    heavyTurret(k, mtx([0, y, zOf(u)], [0, aft ? Math.PI : (i === 0 ? 0.0 : 0.35), 0]), hs); GN.push({ kind: 'heavy', p: [0, y, zOf(u)], yaw: aft ? Math.PI : (i === 0 ? 0.0 : 0.35), s: hs }); });
  const ts = L * P.twinS;
  for (const s of [-1, 1]) P.twin.forEach((u, i) => { twinTurret(k, mtx([s * (wF(u) - L * 0.012), topF(u) + H * 0.1, zOf(u)], [0, s * (i % 2 ? -0.9 : -0.4), 0]), ts); GN.push({ kind: 'twin', p: [s * (wF(u) - L * 0.012), topF(u) + H * 0.1, zOf(u)], yaw: s * (i % 2 ? -0.9 : -0.4), s: ts }); });
  for (let i = 0; i < P.pd; i++) { const s = i % 2 ? 1 : -1, u = 0.12 + 0.62 * Math.floor(i / 2) / Math.max(1, P.pd / 2 - 1); pdMount(k, mtx([s * wF(u) * 0.78, topF(u), zOf(u)]), ts * 0.7); GN.push({ kind: 'pd', p: [s * wF(u) * 0.78, topF(u), zOf(u)], yaw: 0, s: ts * 0.7 }); }
  for (const s of [-1, 1]) P.cas.forEach(u => casemate(k, mtx([s * (wF(u) + L * 0.006), -H * 0.04, zOf(u)], [0, s > 0 ? 0 : Math.PI, 0]), L / (type === 'frigate' ? 90 : 230)));
  if (type !== 'frigate') for (const s of [-1, 1]) for (const u of type === 'battle' ? [0.7, 0.62] : [0.72]) { torpedoBank(k, mtx([s * (wF(u) + L * 0.004), -H * 0.22, zOf(u)], [0, s > 0 ? 0 : Math.PI, 0]), 2.6, s > 0 ? -1 : 1); GN.push({ kind: 'torp', p: [s * (wF(u) + L * 0.004), -H * 0.22, zOf(u)], side: s, s: 2.6, n: 4 }); }   // torpedo tubes on the bow quarters
  for (const s of [-1, 1]) P.vls.forEach(([u]) => { missileBattery(k, mtx([s * wF(u - 0.06) * 0.42, topF(u - 0.06), zOf(u - 0.06)], [0, s * -0.55, 0]), L / (type === 'frigate' ? 110 : 190)); GN.push({ kind: 'smsl', p: [s * wF(u - 0.06) * 0.42, topF(u - 0.06) + L / (type === 'frigate' ? 110 : 190) * 3, zOf(u - 0.06)], yaw: s * -0.55, s: L / (type === 'frigate' ? 110 : 190) }); });   // missile batteries ahead of the cell blocks
  P.vls.forEach(([u, f]) => vlsBlock(k, mtx([0, topF(u), zOf(u)]), wF(u) * f * 2 * 0.5, L * 0.035, L * (type === 'frigate' ? 0.006 : 0.004)));
  // armoured engine block, nozzles, swept radiator fins
  const ew = wF(0.04) * 1.12; k.add('capDark', facetLoft([{ z: L * 0.56, w: ew * 0.9, top: H * 0.48, bot: H * 0.48, c: H * 0.15 }, { z: L * 0.5, w: ew, top: H * 0.56, bot: H * 0.56, c: H * 0.18 }, { z: L * 0.44, w: ew * 0.98, top: H * 0.54, bot: H * 0.54, c: H * 0.18 }]));
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.add('capDark', profile([[L * 0.53 - i * L * 0.03, H * 0.1], [L * 0.45 - i * L * 0.03, H * 0.1], [L * 0.5 - i * L * 0.03, H * 0.5], [L * 0.545 - i * L * 0.03, H * 0.5]], L * 0.002, 0), [s * (ew + L * 0.004), -H * 0.3, 0], [0, 0, s * Math.PI / 2]);
  const glows = []; const nn = P.nozzles, nr = ew / (nn * 1.05);
  for (let i = 0; i < nn; i++) { const x = (i - (nn - 1) / 2) * nr * 2.05; k.add('nozzle', latheZ([[nr, L * 0.56], [nr * 1.05, L * 0.585], [nr * 0.9, L * 0.585], [nr * 0.8, L * 0.565]], 28), [x, 0, 0]);
    const d = new THREE.Mesh(new THREE.CircleGeometry(nr * 0.82, 24), emissive(0x9fd4ff, 1.6)); d.position.set(x, 0, L * 0.575); grp.add(d); glows.push(glow(0x6fb4ff, nr * 4.2, [x, 0, L * 0.58], grp, 0.75)); }
  // hangar bays on the cruiser and battleship
  if (type !== 'frigate') for (const s of [-1, 1]) { const u = 0.44, z0 = zOf(u), w = wF(u) + L * 0.007;
    const lit = new THREE.Mesh(new THREE.PlaneGeometry(L * 0.07, H * 0.24), emissive(0xd9b880, 0.4)); lit.position.set(s * (w + L * 0.0015), -H * 0.05, z0); lit.rotation.y = s * Math.PI / 2; grp.add(lit);
    k.add('capDark', box(L * 0.004, H * 0.05, L * 0.08), [s * (w + L * 0.002), H * 0.1, z0]); k.add('capDark', box(L * 0.004, H * 0.05, L * 0.08), [s * (w + L * 0.002), -H * 0.2, z0]); }
  grp.add(k.build());
  // slit windows: few, narrow, on the tower and a single row along each flank
  const P1 = [], N1 = []; for (let x = -tw * 0.5; x <= tw * 0.5; x += L * 0.0022) { P1.push(new THREE.Vector3(x, H * 1.32, zt + L * 0.008 - L * 0.0326)); N1.push(new THREE.Vector3(0, 0, -1)); }
  windowsInst(P1, N1, [L * 0.0015, H * 0.035], 0xcfe6ff, grp);
  const BR = [0, H * 1.2, zt + L * 0.008 - L * 0.0331]; bridgeBand(grp, tw * 0.92, H * 0.11, BR);   // the bridge, lit, one deck below the slit row
  const P2 = [], N2 = []; for (let u = 0.08; u < 0.66; u += 1 / (type === 'frigate' ? 60 : 140)) { if (rnd() < 0.35) continue; for (const s of [-1, 1]) { P2.push(new THREE.Vector3(s * (wF(u) + L * 0.0062), H * 0.3, zOf(u))); N2.push(new THREE.Vector3(s, 0, 0)); } }
  windowsInst(P2, N2, [L * 0.0035, H * 0.02], 0xffd9a0, grp);
  // Hebrew name and hull number on the flank, above the belt aft
  const nt = hullTex(name, { 'בניהו': 'BENAYAHU', 'יואב': 'YOAV' }[name] || '', num, { wear: 0.3 });
  for (const s of [-1, 1]) { const u = 0.15; decal(nt, L * 0.12, L * 0.01875, [s * (wF(u) + L * 0.0075), H * 0.02, zOf(u)], [0, s * Math.PI / 2, 0], grp); }
  glow(0xff4a3a, L * 0.006, [-(wF(0.5) + L * 0.01), H * 0.25, zOf(0.5)], grp); glow(0x4aff8a, L * 0.006, [wF(0.5) + L * 0.01, H * 0.25, zOf(0.5)], grp);
  grp.userData = { glows, L, H, radius: L * 0.55, guns: GN, hw: wF(0.4), bridge: BR, bay: type !== 'frigate' ? [wF(0.44) + L * 0.012, -H * 0.05, zOf(0.44)] : null };
  return grp;
}
function buildFreighter(seed) {
  const k = new Kit(), grp = new THREE.Group(), L = 130;
  /* CL: six pods on the upper deck are the ones raiders can strip. The hull is drawn whole until a raid stops this hauler; then raidPods() (14_zzcl.js) swaps in the
     same hull without those six and hangs them on as separate boxes */
  const podAt = (x, y, z) => y === 7 && z > -12 && z < 20, pods = [], fill = (k, bare) => { SEED = seed * 31 + 7;
  k.add('frt', bbox(5, 5, 96, 0.4), [0, 0, 6]); k.add('frt', bbox(7, 2, 96, 0.3), [0, -4.5, 6]);       // spine
  const cm = ['frtRed', 'frtYel', 'frtBlu', 'frt'];
  for (let z = -36; z <= 48; z += 13) for (const [x, y] of [[-7, 0], [7, 0], [-7, 7], [7, 7], [0, 9]]) { const on = rnd() > 0.15, pod = podAt(x, y, z); if (!on && !pod) continue; const col = cm[on ? (rnd() * 4) | 0 : (z + 40) & 3];
    if (pod && !bare) pods.push({ col, p: [x, y, z] }); if (!(pod && bare)) k.add(col, bbox(6.6, 6.6, 12.4, 0.12), [x, y, z]); }
  k.add('frt', bbox(16, 12, 20, 1.2), [0, 2, -56]); k.add('frt', bbox(10, 6, 8, 0.8), [0, 9, -60]);   // command module
  k.add('hazard', box(16.2, 1.2, 20.2), [0, -3.8, -56]);
  k.add('frt', bbox(22, 14, 14, 1.2), [0, 0, 60]);
  for (const x of [-6, 0, 6]) k.add('nozzle', cylZ(2.4, 3.1, 6, 20, true), [x, 0, 70]);
  for (const s of [-1, 1]) k.add('frt', box(0.6, 18, 10), [s * 12, 0, 58]); return k; };
  fill(k, false); const glows = [];
  for (const x of [-6, 0, 6]) { const d = new THREE.Mesh(new THREE.CircleGeometry(2.3, 20), emissive(0xffb070, 1.8)); d.position.set(x, 0, 73); grp.add(d);
    glows.push(glow(0xff9a50, 14, [x, 0, 74], grp, 0.85)); }
  const hull = k.build(); grp.add(hull);
  const bw = [], bn = []; for (let x = -6; x <= 6; x += 1.2) { bw.push(new THREE.Vector3(x, 4, -66.05)); bn.push(new THREE.Vector3(0, 0, -1)); } windowsInst(bw, bn, [0.8, 1.2], 0xffe0b0, grp);
  const nt = hullTex('זבולון', 'ZEVULUN', '7' + (seed + 1), { color: '#e8e2d0', wear: 0.35 });
  for (const s of [-1, 1]) decal(nt, 22, 3.44, [s * 8.05, 2, -52], [0, s * Math.PI / 2, 0], grp);
  glow(0xff4a3a, 1.6, [-11, 0, 0], grp); glow(0x4aff8a, 1.6, [11, 0, 0], grp); glow(0xffffff, 1.4, [0, 12, -60], grp);
  grp.userData = { glows, L, radius: 80, hull, pods, bare: () => { const s0 = SEED, g = fill(new Kit(), true).build(); SEED = s0; return g; } };
  return grp;
}
