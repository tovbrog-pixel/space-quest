// ---------- Yehoshua battleship, 1,800 m: split hull, hangar decks between the hulls ----------
// Two armoured hulls run the length of the ship and end in a forked bow. A roof and a keel join them over the middle,
// and between them lies the hangar channel: three lit decks, open at the bow, deep enough to fly a Gidon in and out.
// Hit zones go in userData.zones so a later combat build can damage turrets, tower, engines and hangar.
function buildBattleship(L, name, num) {
  const k = new Kit(), grp = new THREE.Group(), H = L * 0.12, XI = L * 0.032;           // XI: half the gap between the hulls
  const zOf = u => -(u - 0.5) * L, HW0 = L * 0.05, GN = [];
  const hw = u => u < 0.64 ? HW0 : HW0 * Math.pow(Math.max(0, (1 - u) / 0.36), 0.9) + L * 0.003;   // hull half-width; inner face stays straight
  const top = u => H * (u < 0.7 ? 0.5 : lerp(0.5, 0.14, Math.pow((u - 0.7) / 0.3, 1.2)));
  const bot = u => H * (u < 0.62 ? 0.5 : lerp(0.5, 0.22, (u - 0.62) / 0.38));
  const xc = u => XI + hw(u), xo = u => XI + 2 * hw(u);                                    // hull centre and outer face (starboard side)
  const zones = [], zone = (id, kind, pos, r) => zones.push({ id, kind, pos: new THREE.Vector3(...pos), r });
  SEED = 1801;
  // ----- the two hulls -----
  const US = [0, 0.03, 0.1, 0.25, 0.4, 0.55, 0.64, 0.72, 0.8, 0.88, 0.94, 0.98, 1];
  for (const s of [-1, 1]) {
    k.add('capHull', facetLoft(US.map(u => ({ z: zOf(u), x: s * xc(u), w: hw(u), top: top(u), bot: bot(u), c: Math.min(hw(u), H * 0.5) * 0.34 }))));
    zone(s < 0 ? 'hullP' : 'hullS', 'hull', [s * xc(0.4), 0, zOf(0.4)], L * 0.3); }
  // ----- roof, keel and the solid core behind the hangar -----
  const RW = XI + L * 0.02, ROOF0 = H * 0.36, ROOF1 = H * 0.58, KEEL = H * 0.36;
  k.add('capHull', facetLoft([0.13, 0.16, 0.67, 0.7].map((u, i) => ({ z: zOf(u), w: RW * (i === 0 ? 0.92 : 1), top: (ROOF1 - ROOF0) / 2, bot: (ROOF1 - ROOF0) / 2, y: (ROOF0 + ROOF1) / 2, c: H * 0.05 }))));
  k.add('capHull', facetLoft([0.1, 0.13, 0.63, 0.66].map((u, i) => ({ z: zOf(u), w: RW * (i === 0 ? 0.92 : 1), top: (H * 0.5 - KEEL) / 2, bot: (H * 0.5 - KEEL) / 2, y: -(H * 0.5 + KEEL) / 2, c: H * 0.04 }))));
  k.add('capHull', bbox(2 * (XI + L * 0.01), H * 0.98, L * 0.18, L * 0.004), [0, 0, zOf(0.11)]);
  zone('core', 'reactor', [0, 0, zOf(0.11)], L * 0.08);
  // armoured brow over the hangar mouth and the keel lip under it
  k.add('capDark', bbox(2 * RW + L * 0.004, H * 0.25, L * 0.018, L * 0.004), [0, (ROOF0 + ROOF1) / 2, zOf(0.706)]);
  k.add('capDark', bbox(2 * RW + L * 0.004, H * 0.16, L * 0.014, L * 0.003), [0, -(H * 0.5 + KEEL) / 2, zOf(0.664)]);
  for (const s of [-1, 1]) k.add('capDark', bbox(L * 0.007, H * 0.74, L * 0.012, L * 0.002), [s * (XI - L * 0.0035), 0, zOf(0.69)]);   // mouth frame
  zone('hangar', 'hangar', [0, 0, zOf(0.68)], L * 0.06);
  // ----- hangar decks: three levels between the hulls -----
  const DECK = [-0.12 * H, 0.12 * H], DT = H * 0.03, U0 = 0.2, U1 = 0.685, dz = (U1 - U0) * L, zm = zOf((U0 + U1) / 2);
  for (const y of DECK) { k.add('hangar', box(2 * XI + 2, DT, dz), [0, y, zm]); k.add('hazard', box(2 * XI, DT * 0.9, L * 0.003), [0, y, zOf(U1) - L * 0.0015]); }
  const LEVELS = [[-KEEL, DECK[0] - DT / 2], [DECK[0] + DT / 2, DECK[1] - DT / 2], [DECK[1] + DT / 2, ROOF0]];   // floor, ceiling of each level
  for (let u = 0.24; u < 0.67; u += 0.04) { const z = zOf(u);
    for (const s of [-1, 1]) k.add('hangar', box(L * 0.004, 2 * KEEL, L * 0.006), [s * (XI - L * 0.004), 0, z]);         // frames against the hull walls
    for (const [, c] of LEVELS) k.add('hangar', box(2 * XI, L * 0.004, L * 0.005), [0, c - L * 0.002, z]); }               // beams under each ceiling
  for (const [f, c] of LEVELS) for (const s of [-1, 1]) {                                                                // catwalk along each wall
    k.add('hangar', box(L * 0.006, L * 0.0012, dz), [s * (XI - L * 0.009), f + (c - f) * 0.55, zm]);
    k.add('hangar', box(L * 0.0008, L * 0.004, dz), [s * (XI - L * 0.0118), f + (c - f) * 0.55 + L * 0.0025, zm]); }
  // liners: inner walls, floor and ceiling of the channel, so the whole hangar carries the deck lighting
  const dzl = (0.7 - U0) * L, zl = zOf((U0 + 0.7) / 2);
  for (const s of [-1, 1]) k.add('hangar', box(L * 0.002, 2 * KEEL, dzl), [s * (XI - L * 0.001), 0, zl]);
  k.add('hangar', box(2 * XI, L * 0.002, dzl), [0, -KEEL + L * 0.001, zl]); k.add('hangar', box(2 * XI, L * 0.002, dzl), [0, ROOF0 - L * 0.001, zl]);
  // parked Gidons, 14 m, nose out toward the mouth
  const gidonShape = plan([[0, -7], [1.6, -3], [6.2, 3.4], [6.2, 5.2], [1.8, 5.6], [-1.8, 5.6], [-6.2, 5.2], [-6.2, 3.4], [-1.6, -3]], 0.8, 0.15);
  for (const [f] of LEVELS) for (const u of [0.48, 0.53, 0.58, 0.63]) for (const x of [-0.55, 0.55]) { if (rnd() < 0.2) continue;
    const z = zOf(u), y = f + 2.2; k.add('hangar', gidonShape, [x * XI, y, z]); k.add('hangar', bbox(2.6, 2.4, 12, 0.3), [x * XI, y + 0.8, z]);
    for (const sx of [-1, 1]) k.add('hangar', cylZ(0.9, 1.1, 6, 10), [x * XI + sx * 2.4, y + 0.6, z + 3]); }
  // ----- weapons -----
  const hs = L / 68, ts = L / 150;
  const heavy = [[-1, 0.78, top(0.78), 0.12], [1, 0.78, top(0.78), -0.12], [0, 0.64, ROOF1 + H * 0.16, 0], [0, 0.55, ROOF1, 0], [0, 0.17, ROOF1, Math.PI]];
  heavy.forEach(([s, u, y, r], i) => { const x = s * xc(u);
    if (i === 2) k.add('capDark', cylZ(1.9 * hs, 2.1 * hs, H * 0.17, 24), [0, ROOF1 + H * 0.08, zOf(u)], [Math.PI / 2, 0, 0]);   // barbette for the superfiring turret
    heavyTurret(k, mtx([x, y, zOf(u)], [0, r, 0]), hs); GN.push({ kind: 'heavy', p: [x, y, zOf(u)], yaw: r, s: hs }); zone('heavy' + (i + 1), 'turret', [x, y + hs, zOf(u)], hs * 2.2); });
  const TW = [0.3, 0.38, 0.46, 0.54, 0.6];
  for (const s of [-1, 1]) TW.forEach((u, i) => { const x = s * (xo(u) - L * 0.014);
    k.add('capHull', bbox(L * 0.03, H * 0.14, L * 0.04, L * 0.003), [x, top(u) + H * 0.03, zOf(u)]);
    twinTurret(k, mtx([x, top(u) + H * 0.1, zOf(u)], [0, s * (i % 2 ? -0.9 : -0.4), 0]), ts); GN.push({ kind: 'twin', p: [x, top(u) + H * 0.1, zOf(u)], yaw: s * (i % 2 ? -0.9 : -0.4), s: ts }); zone('twin' + (s < 0 ? 'P' : 'S') + (i + 1), 'turret', [x, top(u) + H * 0.12, zOf(u)], ts * 1.6); });
  for (let i = 0; i < 20; i++) { const s = i % 2 ? 1 : -1, j = Math.floor(i / 2), u = 0.12 + 0.6 * j / 9;
    const p = j % 2 ? [s * (XI + hw(u) * 0.25), top(u), zOf(u)] : [s * (xo(u) - hw(u) * 0.2), -bot(u), zOf(u)];
    pdMount(k, j % 2 ? mtx(p) : mtx(p, [Math.PI, 0, 0]), ts * 0.7); GN.push({ kind: 'pd', p, yaw: 0, s: ts * 0.7, down: !(j % 2) }); zone('pd' + (i + 1), 'turret', p, ts); }
  for (const s of [-1, 1]) for (const u of [0.74, 0.66, 0.1]) { torpedoBank(k, mtx([s * (xo(u) + L * 0.004), -H * 0.24, zOf(u)], [0, s > 0 ? 0 : Math.PI, 0]), 3.2, s > 0 ? -1 : 1, 6); GN.push({ kind: 'torp', p: [s * (xo(u) + L * 0.004), -H * 0.24, zOf(u)], side: s, s: 3.2, n: 6 }); }   // torpedo tubes: two banks on each bow quarter, one aft
  for (const s of [-1, 1]) [0.16, 0.22, 0.28, 0.34, 0.4, 0.46, 0.52, 0.58].forEach(u => casemate(k, mtx([s * (xo(u) + L * 0.006), -H * 0.04, zOf(u)], [0, s > 0 ? 0 : Math.PI, 0]), L / 230));
  for (const s of [-1, 1]) for (const u of [0.38, 0.6]) { missileBattery(k, mtx([s * xc(u), top(u), zOf(u)], [0, s * -0.55, 0]), L / 260); GN.push({ kind: 'smsl', p: [s * xc(u), top(u) + L / 260 * 3, zOf(u)], yaw: s * -0.55, s: L / 260 }); }   // missile batteries on both hulls
  for (const s of [-1, 1]) for (const u of [0.34, 0.42]) vlsBlock(k, mtx([s * xc(u), top(u), zOf(u)]), hw(u) * 0.8, L * 0.035, L * 0.004);
  // ----- armour belt and tekhelet band on the outer flanks -----
  const step = 0.045;
  for (const s of [-1, 1]) for (let u = 0.05; u < 0.68; u += step) { const o0 = xo(u), o1 = xo(u + step), ang = Math.atan2(o1 - o0, L * step), xm = (o0 + o1) / 2;
    k.add(rnd() < 0.2 ? 'capDark' : 'capHull', bbox(L * 0.007, H * 0.46, L * step * 0.96, L * 0.0015), [s * (xm + L * 0.0025), -H * 0.04, zOf(u + step / 2)], [0, -s * ang, 0]);
    k.add('capTek', box(L * 0.003, H * 0.05, L * step), [s * (xm + L * 0.006), H * 0.215, zOf(u + step / 2)], [0, -s * ang, 0]); }
  // ----- citadel and bridge tower on the roof -----
  const CT = ROOF1 + H * 0.16, zt = zOf(0.3), tw = XI * 0.9;
  k.add('capHull', facetLoft([0.21, 0.25, 0.46, 0.5].map((u, i) => ({ z: zOf(u), w: XI * (i === 0 || i === 3 ? 0.7 : 0.95), top: H * 0.08, bot: H * 0.08, y: ROOF1 + H * 0.08, c: H * 0.06 }))));
  k.add('capHull', bbox(tw * 1.5, H * 0.5, L * 0.09, L * 0.004), [0, CT + H * 0.22, zt]);
  k.add('capHull', bbox(tw * 1.15, H * 0.42, L * 0.065, L * 0.003), [0, CT + H * 0.65, zt + L * 0.008]);
  k.add('capDark', bbox(tw * 0.8, H * 0.3, L * 0.045, L * 0.003), [0, CT + H * 1.0, zt + L * 0.015]);
  for (const s of [-1, 1]) k.add('capDark', profile([[zt + L * 0.05, CT + H * 0.45], [zt - L * 0.02, CT + H * 0.55], [zt + L * 0.07, CT + H * 1.4], [zt + L * 0.085, CT + H * 1.35]], L * 0.003, 0), [s * tw * 0.42, 0, 0], [0, 0, -s * 0.18]);
  k.add('capDark', box(L * 0.0025, H * 1.1, L * 0.0025), [0, CT + H * 1.55, zt + L * 0.02]); k.add('capDark', box(tw * 0.9, L * 0.002, L * 0.002), [0, CT + H * 1.8, zt + L * 0.02]);
  zone('tower', 'bridge', [0, CT + H * 0.6, zt], H * 0.7);
  // ----- keel blades under the prongs, dorsal fin on the core -----
  for (const s of [-1, 1]) k.add('capDark', profile([[zOf(0.6), -H * 0.45], [zOf(0.82), -H * 0.9], [zOf(0.97), -H * 0.24], [zOf(0.97), -H * 0.18], [zOf(0.6), -H * 0.36]], L * 0.01, L * 0.002), [s * xc(0.8), 0, 0]);
  k.add('capDark', profile([[zOf(0.03), H * 0.49], [zOf(0.03), H * 0.95], [zOf(0.13), H * 0.58], [zOf(0.13), H * 0.49]], L * 0.006, L * 0.001));
  // ----- engines: one block per hull and one in the core -----
  const glows = [], nozzle = (x, y, nr) => { k.add('nozzle', latheZ([[nr, L * 0.555], [nr * 1.05, L * 0.58], [nr * 0.9, L * 0.58], [nr * 0.8, L * 0.56]], 28), [x, y, 0]);
    const d = new THREE.Mesh(new THREE.CircleGeometry(nr * 0.82, 24), emissive(0x9fd4ff, 1.6)); d.position.set(x, y, L * 0.57); grp.add(d); glows.push(glow(0x6fb4ff, nr * 4.2, [x, y, L * 0.575], grp, 0.75)); };
  for (const s of [-1, 1]) { const ew = HW0 * 1.1, x0 = s * xc(0.03);
    k.add('capDark', facetLoft([{ z: L * 0.555, w: ew * 0.9, top: H * 0.48, bot: H * 0.48, c: H * 0.15 }, { z: L * 0.5, w: ew, top: H * 0.55, bot: H * 0.55, c: H * 0.18 }, { z: L * 0.44, w: ew * 0.98, top: H * 0.53, bot: H * 0.53, c: H * 0.18 }].map(q => ({ ...q, x: x0 }))));
    const nr = ew / 3.2; for (let i = 0; i < 3; i++) nozzle(x0 + (i - 1) * nr * 2.05, 0, nr);
    for (let i = 0; i < 3; i++) k.add('capDark', profile([[L * 0.53 - i * L * 0.03, H * 0.1], [L * 0.45 - i * L * 0.03, H * 0.1], [L * 0.5 - i * L * 0.03, H * 0.5], [L * 0.545 - i * L * 0.03, H * 0.5]], L * 0.002, 0), [s * (xo(0.03) + HW0 * 0.1 + L * 0.004), -H * 0.3, 0], [0, 0, s * Math.PI / 2]);
    zone(s < 0 ? 'engineP' : 'engineS', 'engine', [x0, 0, L * 0.5], HW0 * 1.2); }
  k.add('capDark', bbox(2 * XI, H * 0.7, L * 0.08, L * 0.004), [0, 0, L * 0.5]);
  for (const s of [-1, 1]) nozzle(s * XI * 0.48, 0, XI * 0.44);
  zone('engineC', 'engine', [0, 0, L * 0.5], XI);
  // side bays for small craft on the outer flanks
  for (const s of [-1, 1]) { const u = 0.44, w = xo(u) + L * 0.007;
    const lit = new THREE.Mesh(new THREE.PlaneGeometry(L * 0.07, H * 0.24), emissive(0xd9b880, 0.4)); lit.position.set(s * (w + L * 0.0015), -H * 0.05, zOf(u)); lit.rotation.y = s * Math.PI / 2; grp.add(lit);
    k.add('capDark', box(L * 0.004, H * 0.05, L * 0.08), [s * (w + L * 0.002), H * 0.1, zOf(u)]); k.add('capDark', box(L * 0.004, H * 0.05, L * 0.08), [s * (w + L * 0.002), -H * 0.2, zOf(u)]); }
  grp.add(k.build());
  // ----- lights -----
  // back wall of each hangar level: a dim warm glow behind the parked craft
  for (const [f, c] of LEVELS) { const m = new THREE.Mesh(new THREE.PlaneGeometry(2 * XI * 0.96, (c - f) * 0.9), emissive(0xffc98a, 0.22)); m.position.set(0, (f + c) / 2, zOf(U0) - 1.5); m.rotation.y = Math.PI; grp.add(m); }
  const PC = [], NC = [], PF = [], NF = [], PA = [], NA = [];
  for (const [f, c] of LEVELS) for (let u = U0 + 0.01; u < U1; u += 0.012) { const z = zOf(u);
    for (const x of [-0.6, -0.2, 0.2, 0.6]) { PC.push(new THREE.Vector3(x * XI, c - L * 0.0045, z)); NC.push(new THREE.Vector3(0, -1, 0)); }         // ceiling lights
    PF.push(new THREE.Vector3(0, f + L * 0.0011 + 0.3, z)); NF.push(new THREE.Vector3(0, 1, 0)); }                                                                // centreline lead-out lights
  windowsInst(PC, NC, [L * 0.006, L * 0.0025], 0xe8f0ff, grp);
  // pools of light on each floor under the ceiling rows: the cheap stand-in for real lamps, which would cost every mesh in VR
  const pools = []; for (const [f] of LEVELS) for (let u = U0 + 0.02; u < U1; u += 0.024) for (const x of [-0.4, 0.4]) pools.push(new THREE.Vector3(x * XI, f + L * 0.0011 + 0.6, zOf(u)));
  const pm = new THREE.InstancedMesh(new THREE.PlaneGeometry(L * 0.026, L * 0.026), new THREE.MeshBasicMaterial({ map: glowTex(0xfff1d8), transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), pools.length);
  const pq = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), pmx = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1);
  pools.forEach((p, i) => pm.setMatrixAt(i, pmx.compose(p, pq, one))); pm.frustumCulled = false; grp.add(pm);
  windowsInst(PF, NF, [L * 0.0016, L * 0.0016], 0x7fd8ff, grp);
  for (const [f] of LEVELS) for (let u = 0.71; u < 0.975; u += 0.02) for (const s of [-1, 1]) { PA.push(new THREE.Vector3(s * (XI - 0.4), f + 1.5, zOf(u))); NA.push(new THREE.Vector3(-s, 0, 0)); }   // approach lights down the fork
  windowsInst(PA, NA, [L * 0.0012, L * 0.0012], 0x9fe0ff, grp);
  const PK = [], NK = []; for (let u = 0.3; u < 0.46; u += 0.006) for (const x of [-0.5, 0.5]) { PK.push(new THREE.Vector3(x * XI, -H * 0.5 - 0.5, zOf(u))); NK.push(new THREE.Vector3(0, -1, 0)); }   // ventral recovery slot
  windowsInst(PK, NK, [L * 0.002, L * 0.002], 0xffb35a, grp);
  for (const s of [-1, 1]) glow(s < 0 ? 0xff4a3a : 0x4aff8a, L * 0.008, [s * xc(1), top(1) * 0.3, zOf(1) - L * 0.004], grp);    // prong tips
  // slit windows: tower and a row along each outer flank
  const P1 = [], N1 = []; for (let x = -tw * 0.5; x <= tw * 0.5; x += L * 0.0022) { P1.push(new THREE.Vector3(x, CT + H * 0.82, zt + L * 0.008 - L * 0.0326)); N1.push(new THREE.Vector3(0, 0, -1)); }
  windowsInst(P1, N1, [L * 0.0015, H * 0.035], 0xcfe6ff, grp);
  const BR = [0, CT + H * 0.7, zt + L * 0.008 - L * 0.0331]; bridgeBand(grp, tw * 1.05, H * 0.11, BR);   // the flag bridge, lit
  const P2 = [], N2 = []; for (let u = 0.08; u < 0.66; u += 1 / 140) { if (rnd() < 0.35) continue; for (const s of [-1, 1]) { P2.push(new THREE.Vector3(s * (xo(u) + L * 0.0062), H * 0.3, zOf(u))); N2.push(new THREE.Vector3(s, 0, 0)); } }
  windowsInst(P2, N2, [L * 0.0035, H * 0.02], 0xffd9a0, grp);
  // Hebrew name and hull number on each outer flank, aft
  const nt = hullTex(name, 'YEHOSHUA', num, { wear: 0.3 });
  for (const s of [-1, 1]) decal(nt, L * 0.12, L * 0.01875, [s * (xo(0.15) + L * 0.0075), H * 0.02, zOf(0.15)], [0, s * Math.PI / 2, 0], grp);
  glow(0xff4a3a, L * 0.006, [-(xo(0.5) + L * 0.01), H * 0.25, zOf(0.5)], grp); glow(0x4aff8a, L * 0.006, [xo(0.5) + L * 0.01, H * 0.25, zOf(0.5)], grp);
  // ----- collision shape: solid hulls, roof, keel, decks and core; the hangar channel stays open -----
  const bx = (p, cx, cy, cz, hx, hy, hz) => Math.max(Math.abs(p.x - cx) - hx, Math.abs(p.y - cy) - hy, Math.abs(p.z - cz) - hz);
  const span = (u0, u1) => [(zOf(u0) + zOf(u1)) / 2, Math.abs(zOf(u0) - zOf(u1)) / 2];
  const [zh, hh] = span(0, 0.68), [zp, hp] = span(0.68, 1), [zr, hr] = span(0.13, 0.71), [zk, hk] = span(0.1, 0.67), [zd, hd] = span(U0, U1), [zc, hc] = span(-0.08, 0.2);
  const sd = p => { const ax = Math.abs(p.x); let d = Math.min(
      bx({ x: ax, y: p.y, z: p.z }, XI + HW0, 0, zh, HW0, H * 0.5, hh), bx({ x: ax, y: p.y, z: p.z }, XI + HW0 * 0.55, 0, zp, HW0 * 0.55, H * 0.4, hp),
      bx(p, 0, (ROOF0 + ROOF1) / 2, zr, RW, (ROOF1 - ROOF0) / 2, hr), bx(p, 0, -(H * 0.5 + KEEL) / 2, zk, RW, (H * 0.5 - KEEL) / 2, hk),
      bx(p, 0, 0, zc, XI + L * 0.01, H * 0.5, hc), bx(p, 0, CT + H * 0.5, zt, tw * 0.75, H * 0.75, L * 0.05), bx(p, 0, ROOF1 + H * 0.08, zOf(0.355), XI, H * 0.08, L * 0.15));
    for (const y of DECK) d = Math.min(d, bx(p, 0, y, zd, XI, DT / 2, hd));
    return d; };
  grp.userData = { glows, L, H, radius: L * 0.55, zones, sd, guns: GN, hw: RW, bridge: BR, deck: [0, 0, -L * 0.05] };
  return grp;
}
