// ---------- capital ships: Benayahu frigate 240 m, Yoav cruiser 900 m, Yehoshua battleship 1,800 m (Israelite, kept clean) ----------
progress(0.62, 'Laying keels...');
await nextFrame();
const OUTLINE = { // top-view outlines from the concept boards, nose at u = 1, stern at u = 0; v is half-width as a fraction of length
  frigate: [[1, 0], [0.88, 0.027], [0.68, 0.087], [0.38, 0.131], [0.065, 0.151], [0, 0.10]],
  cruiser: [[1, 0], [0.955, 0.05], [0.88, 0.085], [0.75, 0.095], [0.05, 0.11], [0, 0.07]],
  battle: [[1, 0], [0.975, 0.035], [0.93, 0.06], [0.85, 0.07], [0.04, 0.124], [0, 0.09]] };
function halfW(ol, u) { for (let i = 0; i < ol.length - 1; i++) { const a = ol[i], b = ol[i + 1]; if (u <= a[0] && u >= b[0]) return lerp(b[1], a[1], (u - b[0]) / (a[0] - b[0] || 1)); } return ol[ol.length - 1][1]; }
function outlinePts(ol, L, sc = 1) { const R = ol.map(([u, v]) => [v * L * sc, -(u - 0.5) * L]); return [...R, [-R[R.length - 1][0], R[R.length - 1][1]], ...R.slice(1, -1).reverse().map(p => [-p[0], p[1]])].filter((p, i, a) => i === 0 || p[0] !== a[i - 1][0] || p[1] !== a[i - 1][1]); }
function turret(k, x, y, z, s, mat = 'capDark', flip = 1) {
  k.add(mat, cylZ(1.6 * s, 1.8 * s, 0.7 * s, 20), [x, y + 0.35 * s * flip, z], [Math.PI / 2, 0, 0]);
  k.add('capHull', bbox(2.6 * s, 1.2 * s, 3.2 * s, 0.2 * s), [x, y + 1.2 * s * flip, z]);
  for (const o of [-0.5, 0.5]) k.add('capDark', cylZ(0.18 * s, 0.24 * s, 4.2 * s, 10), [x + o * s, y + 1.25 * s * flip, z - 3.4 * s]);
}
function buildCapital(type, L, name, num) {
  const ol = OUTLINE[type], k = new Kit(), grp = new THREE.Group(); const H = L * (type === 'frigate' ? 0.11 : 0.09), BV = L * 0.008;   // BV: hull bevel, the skin sits this far outside the outline
  // hull: lofted sections, flat-ish deck and keel with rounded chines, tapering into the prow
  const NX = 2.8, secs = []; for (let i = 0; i <= 18; i++) { const u = 0.005 + 0.99 * i / 18, w = Math.max(halfW(ol, u) * L, L * 0.004); const nose = 1 - sstep(0.8, 1.0, u) * 0.75;
    secs.push({ z: -(u - 0.5) * L, w, top: H * 0.5 * nose, bot: H * 0.5 * (0.6 + 0.4 * nose), y: -H * 0.08 * (1 - nose) }); }
  k.add('capHull', loft(secs, NX, 56));
  k.add('capHull', loft(secs.filter((_, i) => i > 1 && i < 16).map(c => ({ z: c.z * 0.92 + L * 0.03, w: c.w * 0.62, top: H * 0.28, bot: H * 0.05, y: c.top * 0.95 })), 3.2, 40));   // raised deck
  k.add('capDark', loft(secs.filter((_, i) => i > 0 && i < 17).map(c => ({ z: c.z * 0.95 + L * 0.01, w: c.w * 0.7, top: H * 0.05, bot: H * 0.2, y: -c.bot * 0.92 })), 3.0, 40)); // keel
  const skinX = (u, yAbs) => { const w = halfW(ol, u) * L, f = clamp(Math.abs(yAbs) / (H * 0.5), 0, 0.98); return w * Math.pow(1 - Math.pow(f, NX), 1 / NX); };
  // tekhelet flank stripe along the upper edge
  for (const s of [-1, 1]) for (let u = 0.08; u < 0.78; u += 0.02) { const w = skinX(u + 0.01, H * 0.28), z = -(u + 0.01 - 0.5) * L;
    k.add('capTek', box(L * 0.004, H * 0.08, L * 0.02 * 1.02), [s * (w + L * 0.0008), H * 0.28, z], [0, -s * Math.atan2(skinX(u + 0.02, H * 0.28) - skinX(u, H * 0.28), L * 0.02), 0]); }
  // turrets along the deck edges
  const nT = { frigate: 2, cruiser: 6, battle: 8 }[type], ts = L / ({ frigate: 26, cruiser: 70, battle: 95 }[type]);
  for (let i = 0; i < nT; i++) { const u = 0.22 + 0.6 * i / Math.max(1, nT - 1); const w = halfW(ol, u) * L * 0.6;
    for (const s of [-1, 1]) turret(k, s * w, H * 0.47, -(u - 0.5) * L, ts); }
  if (type === 'frigate') { turret(k, 0, H * 0.87, -0.28 * L, ts * 1.3); turret(k, 0, -H * 0.82, -0.2 * L, ts * 1.1, 'capDark', -1); }
  // superstructure
  const zb = type === 'frigate' ? 0.05 * L : 0.14 * L, hs = type === 'battle' ? 1.3 : 1;
  k.add('capHull', bbox(L * 0.07 * hs, H * 0.55, L * 0.11, L * 0.004), [0, H * 1.0, zb]);
  k.add('capHull', bbox(L * 0.045 * hs, H * 0.45, L * 0.06, L * 0.003), [0, H * 1.45, zb + L * 0.005]);
  if (type === 'battle') k.add('capHull', bbox(L * 0.03, H * 0.35, L * 0.035, L * 0.002), [0, H * 1.82, zb + L * 0.01]);
  k.add('capDark', box(L * 0.04 * hs, H * 0.06, L * 0.004), [0, H * 1.5, zb - L * 0.025]);              // bridge window band (lit below)
  k.add('capDark', box(L * 0.002, H * 0.9, L * 0.002), [0, H * 2.0, zb + L * 0.02]);                  // mast
  if (type === 'frigate') { k.add('capDark', cylZ(L * 0.022, L * 0.02, L * 0.004, 24), [0, H * 2.35, zb + L * 0.02], [Math.PI / 2.6, 0, 0]); }
  // stern engine block and nozzles
  const sternW = halfW(ol, 0.02) * L * 1.6, nN = { frigate: 4, cruiser: 3, battle: 5 }[type], nr = sternW / (nN * 1.15);
  k.add('capDark', bbox(sternW * 2.1, H * 0.9, L * 0.05, L * 0.004), [0, 0, L * 0.5]);
  const glows = [];
  for (let i = 0; i < nN; i++) { const x = (i - (nN - 1) / 2) * nr * 2.2; k.add('nozzle', cylZ(nr * 0.85, nr, L * 0.04, 24, true), [x, 0, L * 0.54]);
    const d = new THREE.Mesh(new THREE.CircleGeometry(nr * 0.82, 24), emissive(0x9fd4ff, 1.6)); d.position.set(x, 0, L * 0.56); grp.add(d);
    glows.push(glow(0x6fb4ff, nr * 4.5, [x, 0, L * 0.565], grp, 0.75)); }
  // hangar mouth on cruiser and battleship flanks
  if (type !== 'frigate') for (const s of [-1, 1]) { const u = 0.42, w = skinX(u, H * 0.1) - BV; const z0 = -(u - 0.5) * L; const lit = new THREE.Mesh(new THREE.PlaneGeometry(L * 0.085, H * 0.28), emissive(0xd9b880, 0.45)); lit.position.set(s * (w + BV + L * 0.001), -H * 0.08, z0); lit.rotation.y = s * Math.PI / 2; grp.add(lit);
    for (let i = -3; i <= 3; i++) k.add('capDark', box(L * 0.004, H * 0.3, L * 0.0025), [s * (w + BV + L * 0.0015), -H * 0.08, z0 + i * L * 0.013]);
    k.add('capDark', box(L * 0.005, H * 0.035, L * 0.095), [s * (w + BV + L * 0.0015), H * 0.075, z0]); k.add('capDark', box(L * 0.005, H * 0.035, L * 0.095), [s * (w + BV + L * 0.0015), -H * 0.235, z0]); }
  // deck clutter
  SEED = L | 0; for (let i = 0; i < (type === 'frigate' ? 120 : 260); i++) { const u = 0.08 + rnd() * 0.8, w = halfW(ol, u) * L * 0.7 * (rnd() * 2 - 1), sz = L * (0.004 + rnd() * 0.012);
    k.add(rnd() < 0.5 ? 'capDark' : 'capHull', box(sz, sz * (0.3 + rnd() * 0.6), sz * (1 + rnd() * 2)), [w, H * 0.5 + sz * 0.2, -(u - 0.5) * L]); }
  grp.add(k.build());
  // lit ports along both flanks, several decks
  const P = [], Nn = []; const decks = type === 'frigate' ? [0.05, -0.12] : type === 'cruiser' ? [0.12, 0.0, -0.14] : [0.16, 0.06, -0.04, -0.15];
  const step = L / (type === 'frigate' ? 70 : type === 'cruiser' ? 160 : 260);
  for (const dy of decks) for (let u = 0.06; u < 0.8; u += step / L) { if (rnd() < 0.3) continue; const w = skinX(u, dy * H * 2);
    for (const s of [-1, 1]) { P.push(new THREE.Vector3(s * (w + 0.25), dy * H * 2, -(u - 0.5) * L)); Nn.push(new THREE.Vector3(s, 0, 0)); } }
  windowsInst(P, Nn, [step * 0.45, step * 0.25], 0xffd9a0, grp);
  { const bw = []; const bn = []; for (let x = -L * 0.018 * hs; x <= L * 0.018 * hs; x += L * 0.0025) { bw.push(new THREE.Vector3(x, H * 1.5, zb - L * 0.0275)); bn.push(new THREE.Vector3(0, 0, -1)); }
    windowsInst(bw, bn, [L * 0.0018, H * 0.04], 0xcfe6ff, grp); }
  // name in Hebrew and hull number on the flank
  const nt = textTex([{ t: name, rtl: true, y: 70, size: 92 }, { t: num, y: 150, size: 54 }], 512, 190, { color: '#e3e6e8', wear: 0.3 });
  for (const s of [-1, 1]) { const u = 0.62, w = skinX(u, H * 0.05); decal(nt, L * 0.09, L * 0.033, [s * (w + 0.4), H * 0.05, -(u - 0.5) * L], [0, s * Math.PI / 2, 0], grp); }
  // running lights
  glow(0xff4a3a, L * 0.006, [-(skinX(0.5, 0) + 2), 0, 0], grp); glow(0x4aff8a, L * 0.006, [skinX(0.5, 0) + 2, 0, 0], grp);
  grp.userData = { glows, L, H, radius: L * 0.55 };
  return grp;
}
// ---------- Zevulun container freighter, 130 m ----------
function buildFreighter(seed) {
  SEED = seed * 31 + 7; const k = new Kit(), grp = new THREE.Group(), L = 130;
  k.add('frt', bbox(5, 5, 96, 0.4), [0, 0, 6]); k.add('frt', bbox(7, 2, 96, 0.3), [0, -4.5, 6]);       // spine
  const cm = ['frtRed', 'frtYel', 'frtBlu', 'frt'];
  for (let z = -36; z <= 48; z += 13) for (const [x, y] of [[-7, 0], [7, 0], [-7, 7], [7, 7], [0, 9]]) if (rnd() > 0.15) k.add(cm[(rnd() * 4) | 0], bbox(6.6, 6.6, 12.4, 0.12), [x, y, z]);
  k.add('frt', bbox(16, 12, 20, 1.2), [0, 2, -56]); k.add('frt', bbox(10, 6, 8, 0.8), [0, 9, -60]);   // command module
  k.add('hazard', box(16.2, 1.2, 20.2), [0, -3.8, -56]);
  k.add('frt', bbox(22, 14, 14, 1.2), [0, 0, 60]);
  const glows = [];
  for (const x of [-6, 0, 6]) { k.add('nozzle', cylZ(2.4, 3.1, 6, 20, true), [x, 0, 70]); const d = new THREE.Mesh(new THREE.CircleGeometry(2.3, 20), emissive(0xffb070, 1.8)); d.position.set(x, 0, 73); grp.add(d);
    glows.push(glow(0xff9a50, 14, [x, 0, 74], grp, 0.85)); }
  for (const s of [-1, 1]) k.add('frt', box(0.6, 18, 10), [s * 12, 0, 58]);
  grp.add(k.build());
  const bw = [], bn = []; for (let x = -6; x <= 6; x += 1.2) { bw.push(new THREE.Vector3(x, 4, -66.05)); bn.push(new THREE.Vector3(0, 0, -1)); } windowsInst(bw, bn, [0.8, 1.2], 0xffe0b0, grp);
  const nt = textTex([{ t: 'זבולון', rtl: true, y: 64, size: 84 }, { t: '7' + (seed + 1), y: 140, size: 50 }], 512, 180, { color: '#e8e2d0', wear: 0.35 });
  for (const s of [-1, 1]) decal(nt, 14, 5, [s * 8.05, 2, -56], [0, s * Math.PI / 2, 0], grp);
  glow(0xff4a3a, 1.6, [-11, 0, 0], grp); glow(0x4aff8a, 1.6, [11, 0, 0], grp); glow(0xffffff, 1.4, [0, 12, -60], grp);
  grp.userData = { glows, L, radius: 80 };
  return grp;
}
