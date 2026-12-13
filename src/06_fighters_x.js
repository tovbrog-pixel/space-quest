// ---------- CONCEPT ONLY (13 Dec 2026): a fighter shaped by physics and the mission, for stills. Tov: "putting all aesthetics aside and just
// considering physics and effectiveness". Shown with ?concept in shot mode; no ship in the game flies it yet. ----------
// Compact mass round the thrust axis, armoured faceted nose cap, pilot near the centre, three engines clustered and shrouded, thruster blocks on
// eight short arms, cannons on swivel mounts with turrets above and below, missiles sunk into the flanks, radiators that fold flat (o.fold).
function buildGidonX(o = {}) { const k = new Kit(), grp = new THREE.Group(), R = 1.25;
  k.add('gun', roundLoft([{ z: -3.4, rx: R }, { z: 4.4, rx: R }], 24));                                                    // the pressure hull and tanks: one short cylinder
  for (const z of [-3.3, -1.0, 1.6, 4.3]) k.add('gunDark', roundLoft([{ z: z - 0.1, rx: R + 0.03 }, { z: z + 0.1, rx: R + 0.03 }], 24));
  k.add('gunDark', facetLoft([{ z: -5.9, w: 0.3, top: 0.3, bot: 0.3, c: 0.12 }, { z: -4.9, w: 0.85, top: 0.85, bot: 0.85, c: 0.34 }, { z: -3.4, w: R + 0.04, top: R + 0.04, bot: R + 0.04, c: 0.5 }]));   // blunt faceted armour cap
  k.add('tek', roundLoft([{ z: -3.62, rx: R + 0.06 }, { z: -3.42, rx: R + 0.06 }], 24));
  // a small canopy kept for the pilot's eyes (a real one would be armoured ports); set back toward the centre of mass
  { const g = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(0.62, 0.42, 1.25); k.add('glass', g, [0, R - 0.12, -1.6]); const rim = new THREE.TorusGeometry(1, 0.04, 6, 36); rim.scale(0.62, 1.25, 1); rim.rotateX(Math.PI / 2); k.add('gunDark', rim, [0, R - 0.1, -1.6]); }
  // three engines close on the axis, inside a shroud that hides the bells from the side and the front
  const glows = [];
  k.add('gunDark', cylZ(R + 0.1, R + 0.02, 1.7, 24, true), [0, 0, 5.2]); k.add('gunDark', roundLoft([{ z: 4.4, rx: R + 0.02 }, { z: 4.6, rx: 0.9 }], 24));
  for (const [ex, ey] of [[0, 0.56], [-0.5, -0.3], [0.5, -0.3]]) { k.add('nozzle', latheZ([[0.3, 4.5], [0.36, 5.0], [0.5, 5.75], [0.43, 5.75], [0.26, 4.9]], 12), [ex, ey, 0]);
    const d = new THREE.Mesh(new THREE.CircleGeometry(0.36, 12), emissive(0x9fd4ff, 2.2)); d.position.set(ex, ey, 5.5); grp.add(d); glows.push(glow(0x7fc4ff, 2.2, [ex, ey, 6.0], grp, 0.9)); }
  // thruster blocks on eight short arms, at the corners fore and aft, where leverage is greatest
  for (const z of [-2.9, 3.9]) for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, cx = Math.cos(a), cy = Math.sin(a);
    k.add('gunDark', box(0.16, 0.16, 0.3), [cx * (R + 0.35), cy * (R + 0.35), z], [0, 0, a]); k.add('gunDark', box(0.9, 0.14, 0.2), [cx * (R + 0.3), cy * (R + 0.3), z], [0, 0, a]);
    k.add('gun', bbox(0.34, 0.34, 0.44, 0.05), [cx * (R + 0.85), cy * (R + 0.85), z], [0, 0, a]);
    for (const dz of [-0.28, 0.28]) k.add('nozzle', cylZ(0.08, 0.05, 0.14, 8), [cx * (R + 0.85), cy * (R + 0.85), z + dz]);
    k.add('nozzle', cylZ(0.08, 0.05, 0.14, 8), [cx * (R + 1.08), cy * (R + 1.08), z], [0, Math.PI / 2, 0]); }
  // cannons on swivel mounts each side, close in; turrets above and below the nose, so fire reaches every direction
  for (const s of [-1, 1]) { k.add('gunDark', bbox(0.7, 0.4, 0.8, 0.08), [s * (R + 0.3), 0, 0.3]); k.add('steel', new THREE.SphereGeometry(0.34, 16, 12), [s * (R + 0.8), 0, 0.3]);
    k.add('gunDark', bbox(0.3, 0.3, 1.5, 0.06), [s * (R + 0.8), 0, -0.3]); k.add('gunDark', cylZ(0.07, 0.09, 3.0, 8), [s * (R + 0.8), 0, -2.4]); k.add('gunDark', cylZ(0.12, 0.12, 0.3, 8), [s * (R + 0.8), 0, -3.8]); }
  for (const s of [-1, 1]) { const y = s * (R + 0.02); k.add('gunDark', cylZ(0.3, 0.34, 0.12, 16).rotateX(Math.PI / 2), [0, y, -2.9 - (s < 0 ? 0 : 0.5)]); k.add('gun', bbox(0.36, 0.24, 0.44, 0.06), [0, y + s * 0.18, -2.9 - (s < 0 ? 0 : 0.5)]);
    for (const sx of [-1, 1]) k.add('steel', cylZ(0.035, 0.045, 1.1, 8), [sx * 0.09, y + s * 0.18, -3.65 - (s < 0 ? 0 : 0.5)]); }
  // four missiles sunk into troughs on the flanks: only the upper half of each round shows
  for (const s of [-1, 1]) for (const yy of [-0.62, 0.62]) { const a = Math.atan2(yy, s), x = Math.cos(a) * (R - 0.02), y = Math.sin(a) * (R - 0.02);
    k.add('black', bbox(0.34, 0.34, 2.9, 0.04), [x * 0.97, y * 0.97, 2.4], [0, 0, a]); k.add('ord', cylZ(0.105, 0.105, 2.5, 10), [x * 1.03, y * 1.03, 2.4]); k.add('red', cylZ(0.11, 0.11, 0.12, 10), [x * 1.03, y * 1.03, 1.5]); k.add('glass', new THREE.SphereGeometry(0.105, 10, 8), [x * 1.03, y * 1.03, 1.15]); }
  // radiators: two panels hinged on the hull. Open (cruise) they stand out in a plus; folded (fight or hide) they lie along the hull
  for (const a of [0, Math.PI]) { const m = new THREE.Matrix4().makeRotationZ(a);   /* two panels, above and below, clear of the side cannons */
    const panel = o.fold ? [[0.4, R + 0.06], [3.4, R + 0.06], [3.4, R + 0.14], [0.4, R + 0.14]] : [[0.6, R], [3.2, R], [3.2, R + 2.3], [0.6, R + 2.3]];
    const w = o.fold ? 1.5 : 0.07; k.addM('radiator', profile(panel, w, 0).translate(-w / 2 + (o.fold ? 0 : 0), 0, 0), m);
    if (!o.fold) for (const [z0, z1] of [[0.5, 0.66], [1.82, 1.96], [3.14, 3.3]]) k.addM('gunDark', profile([[z0, R], [z1, R], [z1, R + 2.4], [z0, R + 2.4]], 0.13, 0).translate(-0.065, 0, 0), m); }
  // sensor masts forward, wide apart for a cross-bearing
  for (const s of [-1, 1]) { k.add('steel', box(0.05, 0.05, 1.6), [s * 0.95, -0.75, -4.1]); k.add('lensB', box(0.14, 0.14, 0.2), [s * 0.95, -0.75, -4.95]); }
  grp.add(k.build());
  const nm = hullTex(o.name || 'גדעון', o.en || 'GIDON', o.num || '41', { color: '#dfe3e6' }); decal(nm, 2.4, 0.38, [0, R + 0.012, 1.6], [-Math.PI / 2, 0, Math.PI / 2], grp);
  glow(0xff4a3a, 0.45, [-(R + 1.0), 0, 0.9], grp); glow(0x4aff8a, 0.45, [R + 1.0, 0, 0.9], grp);
  grp.userData.glows = glows; return grp; }
