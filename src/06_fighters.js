// ---------- fighters: Gidon (Israelite, 14 m) and Orev (Midianite raider, 12 m). Forward is -z, up is +y ----------
progress(0.55, 'Riveting the Gidon...');
await nextFrame();
const nameTex = {};
function hebrewName(name, num) { const k = name + num; return nameTex[k] ||= textTex([{ t: name, rtl: true, y: 46, size: 64 }, { t: num, y: 112, size: 50 }], 256, 150, { color: '#dfe3e6' }); }
const menasheTex = canvasTex(256, 256, (g, w) => { // tribal roundel: Menashe, horns of the wild ox (Deut. 33:17)
  g.translate(w / 2, w / 2); g.fillStyle = '#2f5f9e'; g.beginPath(); g.arc(0, 0, 118, 0, 7); g.fill(); g.strokeStyle = '#d9dde1'; g.lineWidth = 10; g.beginPath(); g.arc(0, 0, 104, 0, 7); g.stroke();
  g.strokeStyle = '#e8e3d4'; g.lineWidth = 16; g.lineCap = 'round';
  g.beginPath(); g.moveTo(-14, 30); g.bezierCurveTo(-60, 20, -78, -20, -56, -62); g.stroke(); g.beginPath(); g.moveTo(14, 30); g.bezierCurveTo(60, 20, 78, -20, 56, -62); g.stroke();
  g.fillStyle = '#e8e3d4'; g.font = "700 46px 'Arial Hebrew', Arial"; g.textAlign = 'center'; g.direction = 'rtl'; g.fillText('מנשה', 0, 78); g.setTransform(1, 0, 0, 1, 0, 0); wornAlpha(g, w, w, 0.25); });
// personal emblem for a freelance Israelite pilot: a shofar crossed with a torch (Judges 7:20), hand-painted on a rough patch, "שופר" on a banner
const shofarTex = canvasTex(256, 256, (g, w) => {
  SEED = 4141; const j = (v, a = 2.2) => v + (rnd() - 0.5) * a;                 // brush wobble
  g.translate(w / 2, w / 2);
  g.fillStyle = '#2b2620'; g.beginPath(); for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, r = 112 + (rnd() - 0.5) * 9; g.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.96); } g.closePath(); g.fill();   // rough patch
  g.strokeStyle = '#c8a24a'; g.lineWidth = 7; g.beginPath(); for (let i = 0; i <= 28; i++) { const a = i / 28 * Math.PI * 2, r = 101 + (rnd() - 0.5) * 6; g.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.96); } g.stroke();
  // torch: shaft and flame, leaning right
  g.save(); g.rotate(0.45); g.fillStyle = '#6b4a2b'; g.fillRect(-7, -20, 14, 92); g.fillStyle = '#3a2a1a'; g.fillRect(-10, -26, 20, 12);
  g.fillStyle = '#e8732c'; g.beginPath(); g.moveTo(0, -28); g.bezierCurveTo(j(-30), -48, j(-14), -78, j(2), -98); g.bezierCurveTo(j(8), -80, j(30), -60, 0, -28); g.fill();
  g.fillStyle = '#f6c34a'; g.beginPath(); g.moveTo(0, -30); g.bezierCurveTo(j(-14), -46, j(-6), -62, j(2), -76); g.bezierCurveTo(j(6), -62, j(14), -48, 0, -30); g.fill(); g.restore();
  // shofar: a ram's horn sweeping across, bell to the left, ridged
  g.save(); g.rotate(-0.25); g.lineCap = 'round';
  const horn = t => { const x = -78 + t * 150, y = 30 - Math.sin(t * Math.PI) * 46 + t * t * 18; return [x, y]; };
  for (let i = 0; i < 40; i++) { const t0 = i / 40, t1 = (i + 1) / 40, [x0, y0] = horn(t0), [x1, y1] = horn(t1); g.strokeStyle = i % 4 === 0 ? '#9c7a4c' : '#e3cfa0'; g.lineWidth = 30 * (1 - t0 * 0.82) + 3; g.beginPath(); g.moveTo(j(x0, 1), j(y0, 1)); g.lineTo(x1, y1); g.stroke(); }
  g.fillStyle = '#2b2620'; g.beginPath(); g.ellipse(-80, 31, 6, 13, 0.3, 0, 7); g.fill(); g.restore();
  // banner with the callsign in Hebrew
  g.fillStyle = '#3a6fb4'; g.beginPath(); g.moveTo(-86, 62); g.lineTo(86, 58); g.lineTo(80, 94); g.lineTo(-80, 98); g.closePath(); g.fill();
  g.fillStyle = '#efe6cf'; g.font = "700 34px 'Arial Hebrew', 'Noto Sans Hebrew', Arial"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText('שופר', 0, 79);
  g.setTransform(1, 0, 0, 1, 0, 0); wornAlpha(g, w, w, 0.35); });
const killTex = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#c9c3b6'; for (let i = 0; i < 4; i++) { const x = 28 + i * 58; g.beginPath(); g.moveTo(x, 12); g.lineTo(x + 8, 30); g.lineTo(x + 24, 18); g.lineTo(x + 20, 44); g.lineTo(x - 20, 44); g.lineTo(x - 24, 18); g.lineTo(x - 8, 30); g.closePath(); g.fill(); } wornAlpha(g, w, h, 0.3); });
// BZ (Tov on the BY headset flight, 15 Dec 2026: "when the radiators go in and out, I should see them slowly, not just disappear"): t runs 0 (folded) to 1 (out).
// Each panel slides out of its engine pod along its own length, eased at both ends; the flat folded covers show only while the panels are home.
function radPose(rad, t) { if (!rad) return; const home = t < 0.03, k = t * t * (3 - 2 * t); rad.fold.visible = home; rad.open.visible = !home; if (!home) for (const p of rad.panels) p.scale.y = Math.max(0.03, k); }
function buildGidon(o = {}) {
  // Faceted armour throughout: a low wedge nose, blended engine nacelles, a cranked delta with drooping tips and wingtip cannons.
  // The cockpit opening keeps its old size and height, so the interior in 09_cockpit.js still fits.
  /* Build BO (Tov, 12 Dec 23:19 local, from stills: "Go with this design"): engines pulled in and shrouded, booms cut to 3.5 m, missiles recessed in the pods; radiators can be drawn folded (o.fold). o.v2 === false gives the BN shape */
  const V2 = o.v2 !== false, NX = V2 ? 1.2 : 1.6, TIP = V2 ? 3.5 : 5.4, BR = V2 ? 0.8 : 1, SY = V2 ? 1.0 : 1.15, CX = TIP - 0.15;
  const k = new Kit(), kMain = k, RADK = o.live || o.loose ? { open: new Kit(), fold: new Kit(), panels: [] } : null,   /* BZ: the wingman's radiators move too */ grp = new THREE.Group(), loft = secs => facetLoft(secs), hullLoft = secs => facetLoft(secs, o.pit);   /* only the main fuselage keeps the old winding on your own ship: the cockpit sits inside it. Nacelles, spine and pods face outward like everyone else's, so you see them from your seat. */
  const FUS = [[-7.9, 0.1, 0.05, 0.1, -0.3, 0.03], [-6.7, 0.5, 0.26, 0.3, -0.22, 0.12], [-5.1, 0.92, 0.5, 0.48, -0.1, 0.24], [-3.6, 1.14, 0.78, 0.6, 0.0, 0.32],
    [-1.0, 1.24, 0.88, 0.7, 0.04, 0.36], [1.4, 1.28, 0.9, 0.74, 0.06, 0.38], [4.6, 1.12, 0.8, 0.62, 0.08, 0.34], [6.9, 0.78, 0.52, 0.42, 0.1, 0.22]];
  { const secs = FUS.map(([z, w, top, bot, y, c]) => ({ z, w, top, bot, y, c }));
    if (o.pit) { k.add('gun', loft(secs.slice(0, 4))); k.add('gun', hullLoft(secs.slice(3))); }   /* your own ship: the nose ahead of the cockpit (from 3.6 m forward) faces outward, so you see it from the seat (7 Dec 2026); the old winding stays round the cockpit */
    else { /* Tov, 12 Dec: "the bodies should be more cylindrical". Every Gidon but your own (whose cockpit is built into the faceted hull) gets a round hull through the same stations, grown downward so the canopy sits as before */
      const R = FUS.map(([z, w, top, bot, y]) => { const h = (top + bot) / 2, rx = w * 0.9, ry = Math.max(h, rx * 0.82); return { z, rx, ry, y: y + (top - bot) / 2 - (ry - h) * 0.6 }; });
      k.add('gun', roundLoft(R)); grp.userData.round = R;
      for (const z of [-4.6, 0.4, 2.6, 4.8]) { let a = R[0], b = R[1]; for (let j = 0; j < R.length - 1; j++) if (z >= R[j].z) { a = R[j]; b = R[j + 1]; } const t = clamp((z - a.z) / (b.z - a.z), 0, 1);
        k.add('gunDark', roundLoft([{ z: z - 0.09, rx: lerp(a.rx, b.rx, t) + 0.03, ry: lerp(a.ry, b.ry, t) + 0.03, y: lerp(a.y, b.y, t) }, { z: z + 0.09, rx: lerp(a.rx, b.rx, t) + 0.03, ry: lerp(a.ry, b.ry, t) + 0.03, y: lerp(a.y, b.y, t) }])); } } }   // section joint bands
  k.add('gunDark', loft([{ z: -7.95, w: 0.06, top: 0.03, bot: 0.06, y: -0.33, c: 0.02 }, { z: -6.9, w: 0.42, top: 0.06, bot: 0.12, y: -0.4, c: 0.05 }, { z: -4.8, w: 0.82, top: 0.08, bot: 0.16, y: -0.5, c: 0.06 }]));   // chin plate
  // dorsal spine and sensor hump behind the canopy
  k.add('gun', loft([{ z: -0.2, w: 0.2, top: 0.04, bot: 0.04, y: 0.92, c: 0.03 }, { z: 0.8, w: 0.46, top: 0.24, bot: 0.04, y: 0.94, c: 0.12 }, { z: 4.2, w: 0.5, top: 0.26, bot: 0.04, y: 0.86, c: 0.14 }, { z: 6.4, w: 0.26, top: 0.1, bot: 0.04, y: 0.6, c: 0.06 }]));
  k.add('gunDark', bbox(0.5, 0.16, 1.1, 0.06), [0, 1.24, 2.6]); k.add('gunDark', box(0.04, 0.6, 0.04), [0.18, 1.5, 3.4]); k.add('gunDark', box(0.04, 0.42, 0.04), [-0.18, 1.42, 3.8]);
  for (const s of [-1, 1]) {
    // engine nacelles blended into the rear hull, angular intakes with hazard lips
    const nx = s * NX;
    k.add('gun', roundLoft([{ z: -0.4, rx: 0.5, x: nx, y: -0.02 }, { z: 0.6, rx: 0.64, x: nx }, { z: 5.6, rx: 0.66, x: nx }, { z: 6.9, rx: 0.58, x: nx }], 16));   /* engine pods are true cylinders now */
    for (const z of [1.4, 5.2]) k.add('tek', roundLoft([{ z: z - 0.14, rx: 0.685, x: nx }, { z: z + 0.14, rx: 0.685, x: nx }], 16));
    /* BM refit (Tov, 12 Dec: "less F-18 and more spaceship"): no air to breathe, so the intake mouths are sealed with armoured caps that carry a sensor window; the engine bells are 1.4 times wider */
    k.add('gunDark', roundLoft([{ z: -1.7, rx: 0.12, x: nx, y: -0.02 }, { z: -0.95, rx: 0.38, x: nx, y: -0.02 }, { z: -0.38, rx: 0.5, x: nx, y: -0.02 }], 16));
    k.add('lensA', box(0.05, 0.16, 0.5), [nx + s * 0.42, 0.0, -0.75], [0, -s * 0.3, 0]); 
    k.add('nozzle', latheZ([[0.56 * BR, 6.85], [0.68 * BR, 7.3], [0.92 * BR, 7.95], [0.8 * BR, 7.95], [0.5 * BR, 7.2]], 12), [nx, 0, 0]);   // engine bell
    // cranked delta, set low, tips drooping
    /* BM refit: the cranked delta is gone. A short, thick weapon boom with square ends carries the cannon, the pylons and the rails in the same places as before */
    const wing = plan([[s * 1.0, 1.45], [s * (TIP - 0.4), 1.45], [s * TIP, 1.9], [s * TIP, 5.35], [s * (TIP - 0.4), 5.75], [s * 1.0, 5.75]], 0.4, 0.06);
    k.add('gun', wing, [0, -0.36, 0], [0, 0, -s * 0.07]);
    k.add('tek', plan([[s * 1.5, 1.4], [s * (TIP - 0.5), 1.4], [s * (TIP - 0.5), 1.62], [s * 1.5, 1.62]], 0.42, 0.0), [0, -0.36, 0], [0, 0, -s * 0.07]);   // stripe on the boom's front face
    for (const bx of [2.2, 3.1, 4.0]) if (bx < TIP - 0.6) k.add('gunDark', box(0.14, 0.42, 4.1), [s * bx, -0.36 - 0.07 * bx, 3.6], [0, 0, -s * 0.07]);   // structural frames across the boom
    k.add('gunDark', bbox(0.5, 0.5, 2.6, 0.08), [s * (NX - 0.15), -0.42, 3.2]);   // root block where the boom meets the nacelle
    k.add('gunDark', bbox(0.4, 0.3, 0.9, 0.04), [s * 2.9, -0.62, 3.0]);                                               // actuator fairing
    // wingtip cannon: housing and long barrel
    const tx = s * CX, ty = -0.36 - 0.07 * (CX - 1.0);
    k.add('gunDark', loft([{ z: 5.6, w: 0.2, top: 0.22, bot: 0.22, x: tx, y: ty, c: 0.07 }, { z: 2.4, w: 0.26, top: 0.26, bot: 0.26, x: tx, y: ty, c: 0.08 }, { z: 1.2, w: 0.18, top: 0.18, bot: 0.18, x: tx, y: ty, c: 0.06 }]));
    k.add('gunDark', cylZ(0.07, 0.09, 3.6, 8), [tx, ty, -0.6]); k.add('gunDark', cylZ(0.12, 0.12, 0.4, 8), [tx, ty, -2.3]);
    // The cannon is carried on the wing, and has to look it. Its housing ran forward of the swept leading edge with nothing between, and the barrel stood 3.6 m ahead of that,
    // so from the cockpit the gun seemed to hang in space. A fairing now fills the gap from the leading edge to the housing, and a brace runs from the wing out to the barrel.
    if (!V2) k.add('gunDark', box(0.09, 0.09, 2.95), [s * 4.3, -0.64, 0.45], [0, Math.atan2(1.9 * s, -2.3), 0]); k.add('gunDark', bbox(0.3, 0.2, 0.3, 0.04), [tx, ty, -0.75]); k.add('gunDark', bbox(0.26, 0.2, 0.34, 0.04), [s * 3.42, -0.6, 1.62]);
    // canards
    /* BM refit (Tov: "replace canard with sensor hard points"): a stub pylon each side of the nose with a faceted sensor head and a lit window */
    k.add('gunDark', bbox(0.5, 0.14, 0.7, 0.03), [s * 1.12, -0.18, -4.3]); k.add('gun', bbox(0.34, 0.3, 0.95, 0.06), [s * 1.42, -0.18, -4.35]);
    k.add('lensB', box(0.3, 0.12, 0.04), [s * 1.42, -0.18, -4.84]); k.add('steel', box(0.02, 0.26, 0.2), [s * 1.42, -0.44, -4.2]);
    // chin guns
    { const gx = o.pit ? 0.95 : 0.8; k.add('gunDark', bbox(0.32, 0.28, 1.4, 0.05), [s * gx, -0.52, -3.4]); k.add('gunDark', cylZ(0.07, 0.09, 2.2, 8), [s * gx, -0.52, -5.1]); }
    // fins canted out on the nacelles, ventral strakes
    /* BM refit: fins and strakes are gone. Four square radiator panels stand in an X on the engine pods, dull red with engine heat */
    /* BR: your own ship builds both shapes, each its own group, and HEAT (11_xew.js) shows one: folded or out. Its panels glow with hull heat (MATS.radLive) */
    for (const fold of RADK ? [true, false] : [!!o.fold]) { const k = RADK ? RADK[fold ? 'fold' : 'open'] : kMain, RM = o.live ? 'radLive' : 'radiator';
    if (fold) for (const a of [0.78, -0.78]) { const R = [nx, 0, 0], rot = [0, 0, -s * a - (a < 0 ? Math.PI : 0) * 0]; const yy = a > 0 ? [0.68, 0.76] : [-0.76, -0.68];   /* folded: each panel lies flat against its pod */
      k.add(RM, profile([[4.5, yy[0]], [7.0, yy[0]], [7.0, yy[1]], [4.5, yy[1]]], 0.95, 0.0), R, rot); k.add('gunDark', profile([[4.4, yy[0] - 0.02], [4.56, yy[0] - 0.02], [4.56, yy[1] + 0.02], [4.4, yy[1] + 0.02]], 1.0, 0.0), R, rot); }
    else for (const [y0, y1, rz] of [[0.55, 2.35, -s * 0.78], [-0.5, -1.85, s * 0.78]]) { const pk = RADK ? new Kit() : null, k = pk || kMain, R = pk ? [0, 0, 0] : [nx, 0, 0], rot = pk ? [0, 0, 0] : [0, 0, rz]; if (pk) RADK.panels.push([pk, nx, rz]);   /* BZ: on a ship whose radiators move, each panel is its own group, turned and placed after it is built, so it can slide in and out of its pod */
      k.add(RM, profile([[4.5, y0], [7.0, y0], [7.0, y1], [4.5, y1]], 0.07, 0.0), R, rot);
      for (const [z0, z1] of [[4.4, 4.56], [5.68, 5.82], [6.94, 7.1]]) k.add('gunDark', profile([[z0, y0], [z1, y0], [z1, y1], [z0, y1]], 0.13, 0.0), R, rot);
      k.add('gunDark', profile([[4.4, y1], [7.1, y1], [7.1, y1 + Math.sign(y1) * 0.1], [4.4, y1 + Math.sign(y1) * 0.1]], 0.13, 0.0), R, rot); } }
    /* thruster blocks: four small nozzles each, at the nose flank and above and below the boom tip */
    for (const [bx, by, bz] of [[s * (o.pit ? 0.9 : 0.74), -0.1, -5.5], [s * CX, -0.36 - 0.07 * CX + 0.38, 4.7], [s * CX, -0.36 - 0.07 * CX - 0.38, 4.7]]) { k.add('gunDark', bbox(0.3, 0.26, 0.4, 0.04), [bx, by, bz]);
      for (const dz of [-0.26, 0.26]) k.add('nozzle', cylZ(0.07, 0.05, 0.14, 8), [bx, by, bz + dz], dz > 0 ? [0, Math.PI, 0] : [0, 0, 0]);
      k.add('nozzle', cylZ(0.07, 0.05, 0.14, 8), [bx + s * 0.2, by, bz], [0, -s * Math.PI / 2, 0]); k.add('nozzle', cylZ(0.07, 0.05, 0.14, 8), [bx, by + Math.sign(by + 0.5 || 1) * 0.18, bz], [Math.sign(by + 0.5 || 1) * Math.PI / 2, 0, 0]); }
    // missiles under the wings
    // wing pylons, two a side, with whatever this ship is carrying. o.stores picks the load:
    //   'cap' four missiles; 'ew' two missiles inboard, a jammer pod to port and a sensor pod to starboard; 'strike' two torpedoes inboard, two missiles outboard
    const load = o.stores || 'cap', inb = load === 'strike' ? 'torp' : 'msl', outb = load === 'ew' ? (s < 0 ? 'jam' : 'eye') : 'msl';
    // Your own ship (o.live) carries four missiles on rails on top of the wings, two a side, where you can see them from the seat (Tov, 11 Dec 2026).
    // Before build AZ it carried two on the inboard pylons under the wings, out of sight. The pods stay on the outboard pylons underneath.
    if (o.live) for (const [mx, mz] of (V2 ? [[2.95, 4.0], [2.25, 4.3]] : [[4.6, 4.0], [3.6, 4.3]])) { const x = s * mx, yt = -0.23 - 0.07 * mx;   /* top of the drooping wing here. Outboard on purpose: the hull top sits only 0.4 m under your eye, so rails nearer the root stay hidden behind it; these show when you lean toward that wing */
      k.add('gunDark', profile([[mz - 0.85, 0], [mz + 0.75, 0], [mz + 0.55, 0.51], [mz - 0.6, 0.51]], 0.07, 0.015), [x, yt - 0.02, 0]);   // dorsal pylon blade: lifts the round half a metre so it shows over your own hull: look back over your shoulder and lean a little toward that wing
      k.add('steel', box(0.06, 0.04, 1.9), [x, yt + 0.51, mz]);   // launch rail
      grp.userData.rails ||= []; grp.userData.rails.push([x, yt + 0.64, mz]); }
    for (const [mx, st] of (V2 ? [[2.0, inb], [2.9, outb]] : [[2.9, inb], [4.15, outb]])) { if (o.live && st === 'msl') continue;
      if (V2 && st === 'msl') { const yy = mx < 2.5 ? 0.34 : -0.34, a = Math.atan2(yy, 0.6), px = nx + s * Math.cos(a) * 0.64, py = Math.sin(a) * 0.64; k.add('black', bbox(0.3, 0.3, 2.9, 0.04), [nx + s * Math.cos(a) * 0.56, Math.sin(a) * 0.56, 3.1], [0, 0, s * a]);
        if (o.loose) { grp.userData.rails ||= []; grp.userData.rails.push([px, py, 3.1]); } else { k.add('ord', cylZ(0.105, 0.105, 2.5, 10), [px, py, 3.1]); k.add('red', cylZ(0.11, 0.11, 0.12, 10), [px, py, 2.3]); k.add('glass', new THREE.SphereGeometry(0.105, 10, 8), [px, py, 1.85]); } continue; }   /* v2: rounds sunk into the pod's flank */   /* your missiles ride on top (above) */
      const x = s * mx, y = -0.62 - 0.07 * (mx - 1), put = (m, g, p, r) => k.add(m, g, [x + p[0], y + p[1], 2.6 + p[2]], r);
      put('gunDark', profile([[-1.1, 0.12], [1.0, 0.12], [0.7, -0.22], [-0.9, -0.22]], 0.09, 0.02), [0, 0, 0]);                                      // pylon blade
      put('steel', box(0.07, 0.05, 1.5), [0, -0.25, 0]);                                                                                             // rail
      if (st === 'msl' && o.loose) { grp.userData.rails ||= []; grp.userData.rails.push([x, y - 0.4, 2.6]); }   /* BL: the wingman's rounds are separate meshes, so a fired one leaves the pylon (Tov on the BK flight: "I still see full missiles under her") */
      else if (st === 'msl') { put('ord', cylZ(0.105, 0.105, 2.5, 10), [0, -0.4, 0]); put('glass', new THREE.SphereGeometry(0.105, 10, 8), [0, -0.4, -1.25]); put('red', cylZ(0.11, 0.11, 0.12, 10), [0, -0.4, -0.8]);
        put('nozzle', cylZ(0.085, 0.105, 0.14, 10), [0, -0.4, 1.3]); for (const a of [0, 1, 2, 3]) put('gunDark', box(0.5, 0.02, 0.34), [0, -0.4, 1.0], [0, 0, a * Math.PI / 2 + Math.PI / 4]);
        for (const a of [0, 1]) put('gunDark', box(0.34, 0.02, 0.2), [0, -0.4, -0.5], [0, 0, a * Math.PI / 2 + Math.PI / 4]); }
      else if (st === 'torp') { put('ord', cylZ(0.19, 0.19, 3.3, 12), [0, -0.5, 0.1]); put('red', new THREE.SphereGeometry(0.19, 12, 8), [0, -0.5, -1.55]); put('red', cylZ(0.195, 0.195, 0.16, 12), [0, -0.5, 0.6]);
        put('nozzle', cylZ(0.13, 0.19, 0.3, 12), [0, -0.5, 1.9]); for (const a of [0, 1, 2, 3]) put('gunDark', box(0.62, 0.025, 0.4), [0, -0.5, 1.5], [0, 0, a * Math.PI / 2]); }
      else if (st === 'jam') { put('gunDark', cylZ(0.2, 0.2, 2.2, 12), [0, -0.5, 0]); put('gunDark', new THREE.SphereGeometry(0.2, 12, 8), [0, -0.5, -1.1]); put('gunDark', new THREE.SphereGeometry(0.2, 12, 8), [0, -0.5, 1.1]);
        put('lensA', cylZ(0.205, 0.205, 0.1, 12), [0, -0.5, -0.55]); put('lensA', cylZ(0.205, 0.205, 0.1, 12), [0, -0.5, 0.55]);                    // emitter bands
        for (const z of [-0.8, 0, 0.8]) put('steel', box(0.02, 0.34, 0.22), [0, -0.82, z]); }                                                       // blade aerials
      else { put('gun', cylZ(0.19, 0.19, 1.9, 12), [0, -0.48, 0.15]); put('gunDark', new THREE.SphereGeometry(0.19, 12, 8), [0, -0.48, 1.1]);
        put('black', new THREE.SphereGeometry(0.2, 14, 10), [0, -0.5, -0.86]); put('glass', new THREE.SphereGeometry(0.215, 14, 10), [0, -0.5, -0.86]); put('lensB', cylZ(0.07, 0.07, 0.03, 10), [0, -0.5, -1.07]); } }   // sensor ball with a lit optic
  }
  /* BM (Tov, 12 Dec: "three exhaust visible in a triangle setup"): a third engine rides on the spine, so the three bells make a triangle from astern */
  k.add('gun', roundLoft([{ z: 3.0, rx: 0.2, y: 0.95 }, { z: 4.4, rx: 0.54, y: SY - 0.03 }, { z: 6.0, rx: 0.6, y: SY }, { z: 6.9, rx: 0.54, y: SY }], 16)); k.add('tek', roundLoft([{ z: 5.06, rx: 0.61, y: SY - 0.01 }, { z: 5.34, rx: 0.61, y: SY }], 16));
  k.add('nozzle', latheZ([[0.52 * BR, 6.85], [0.64 * BR, 7.3], [0.86 * BR, 7.95], [0.75 * BR, 7.95], [0.46 * BR, 7.2]], 12), [0, SY, 0]);
  if (V2) { const g = cylZ(1, 1, 1.5, 28, true); g.scale(NX + 0.86, 1.42, 1); k.add('gunDark', g, [0, 0.3, 7.35]); const g2 = cylZ(1, 1, 0.12, 28, true); g2.scale(NX + 0.9, 1.46, 1); k.add('tek', g2, [0, 0.3, 6.66]); }   /* v2: one shroud round the three bells hides them from the side */ 
  /* BM (Tov: "add the turret to others"): every other Gidon carries the nose turret too, fixed forward; yours is the live one in 12_zgun.js */
  if (!o.pit) { k.add('gunDark', cylZ(0.26, 0.3, 0.1, 16).rotateX(Math.PI / 2), [0, 0.22, -5.9]); k.add('gun', bbox(0.32, 0.2, 0.38, 0.06), [0, 0.41, -5.9]); k.add('tek', box(0.33, 0.03, 0.2), [0, 0.48, -5.86]);
    for (const sx of [-1, 1]) k.add('gunDark', cylZ(0.035, 0.045, 0.9, 8), [sx * 0.08, 0.41, -6.5]); }
  for (const y of [1.82, -0.82]) { k.add('gunDark', bbox(0.34, 0.24, 0.44, 0.04), [0, y, 6.1]); for (const sx of [-1, 1]) k.add('nozzle', cylZ(0.07, 0.05, 0.14, 8), [sx * 0.22, y, 6.1], [0, -sx * Math.PI / 2, 0]); }   /* BM: tail thruster blocks, above and below */
  k.add('gunDark', profile([[4.3, -0.6], [6.7, -0.6], [6.4, -1.25], [4.7, -1.25]], 0.16, 0.03));   /* BM: a ventral keel, so the ship carries as much below as above */
  // ventral jammer pod (EW), armour plates and vents
  k.add('gunDark', loft([{ z: 0.2, w: 0.2, top: 0.2, bot: 0.2, y: -0.98, c: 0.08 }, { z: 0.9, w: 0.3, top: 0.28, bot: 0.28, y: -1.0, c: 0.1 }, { z: 3.4, w: 0.3, top: 0.28, bot: 0.28, y: -1.0, c: 0.1 }, { z: 4.1, w: 0.18, top: 0.18, bot: 0.18, y: -0.98, c: 0.07 }]));
  // Armour plates lie on the fuselage's top face. Until 11 Dec 2026 they sat at two fixed heights (0.81 and 0.94 m), so ahead of the canopy they hung
  // up to 18 cm over the sloping nose (Tov's "objects in front of my cockpit"), over the tail they floated clear of the hull, and on other Gidons some sat inside the canopy.
  // Each plate now takes the hull's top height and slope at its own station, stays inside the flat of the top face, and none goes under the glass.
  const topAt = z => { let a = FUS[0], b = FUS[1]; for (let j = 0; j < FUS.length - 1; j++) if (z >= FUS[j][0]) { a = FUS[j]; b = FUS[j + 1]; } const t = clamp((z - a[0]) / (b[0] - a[0]), 0, 1);
    const yt = lerp(a[4] + a[2], b[4] + b[2], t), flat = lerp(a[1] - a[5], b[1] - b[5], t); return { y: yt, flat, slope: (b[4] + b[2] - a[4] - a[2]) / (b[0] - a[0]) }; };
  SEED = 77; if (o.pit) for (let i = 0; i < 34; i++) {   /* armour plates lie on the flat top of the faceted hull: yours only */ const z = -4.5 + rnd() * 10.5, s = rnd() < 0.5 ? -1 : 1, w = rnd() < 0.5;
    if (w && z > -1.5 && z < -0.2) continue;
    if (z > -4.35 && z < -0.05) continue;   // under the canopy glass, on every Gidon: nothing there to bolt to
    const mat = rnd() < 0.55 ? 'gunDark' : 'gun', pw = 0.18 + rnd() * 0.4, pl = Math.min(0.25 + rnd() * 0.7, z < -3.6 ? 0.4 : 9), xo = 0.15 + rnd() * 0.55, T = topAt(z);
    if (T.flat < pw / 2 + 0.05) continue; const x = s * Math.min(xo, T.flat - pw / 2 - 0.03);
    k.add(mat, box(pw, 0.05, pl), [x, T.y + 0.02, z], [-Math.atan(T.slope), 0, 0]); }
  if (o.pit) for (const s of [-1, 1]) for (let i = 0; i < 5; i++) k.add('black', box(0.03, 0.08, 0.32), [s * 1.29, 0.36, 1.2 + i * 0.42]);   // side vents
  // canopy: same shape and seat as before
  const canopyGeo = new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2); canopyGeo.scale(0.98, 0.62, 2.1);
  const rim = new THREE.TorusGeometry(1, 0.035, 6, 48); rim.scale(0.98, 2.1, 1); rim.rotateX(Math.PI / 2);
  /* CG (Tov, Tour flight 18 Dec, of Shofar Two: "the front of the canopy extended over the lip of the cockpit"): on the round hulls the glass ran 40 cm past the front of the
     cockpit tub, over a nose that had already dropped 20 cm below its rim. Their windscreen now ends at 3.75 m (front half 1.55 m long), the tub floor tapers inside the glass,
     and a cowl fairs the hull crown up to the sill. Your own ship keeps its canopy. */
  if (!o.pit) { for (const g of [canopyGeo, rim]) { const P = g.attributes.position; for (let i = 0; i < P.count; i++) if (P.getZ(i) < 0) P.setZ(i, P.getZ(i) * 1.55 / 2.1); P.needsUpdate = true; g.computeVertexNormals(); }
    k.add('gun', loft([{ z: -4.55, w: 0.14, top: 0.02, bot: 0.05, y: 0.64, c: 0.02 }, { z: -4.1, w: 0.46, top: 0.04, bot: 0.2, y: 0.79, c: 0.03 }, { z: -3.68, w: 0.6, top: 0.03, bot: 0.26, y: 0.855, c: 0.03 }])); }
  k.add('glass', canopyGeo, [0, 0.86, -2.2]);
  k.add('gunDark', rim, [0, 0.87, -2.2]);
  const hoop = new THREE.TorusGeometry(1, 0.04, 6, 32, Math.PI); hoop.scale(0.98, 0.62, 1); k.add('gunDark', hoop, [0, 0.87, -0.9]);
  // a pilot in every Gidon but your own, where you are the pilot: helmet with a dark visor, shoulders, a seat back and an instrument hood. Merged into the hull meshes, so it costs two draw calls a ship.
  if (!o.pit) { k.add('gunDark', bbox(0.52, 0.62, 0.1, 0.03), [0, 1.0, -1.82], [0.12, 0, 0]); k.add('gunDark', bbox(0.3, 0.2, 0.08, 0.03), [0, 1.33, -1.78]);
    k.add('suit', bbox(0.5, 0.36, 0.3, 0.08), [0, 0.98, -2.08]); k.add('suit', bbox(0.2, 0.12, 0.2, 0.04), [0, 1.1, -2.1]);
    k.add('ord', new THREE.SphereGeometry(0.17, 14, 10), [0, 1.25, -2.12]);
    k.add('black', new THREE.SphereGeometry(0.176, 12, 6, Math.PI * 1.16, Math.PI * 0.68, Math.PI * 0.34, Math.PI * 0.24), [0, 1.25, -2.12]);
    k.add('gunDark', bbox(0.7, 0.1, 0.34, 0.03), [0, 1.0, -2.9], [-0.5, 0, 0]);
    /* CB (Tov, CA flight, looking across at Shofar Two: "more detail inside his cockpit"): a floor, side consoles with lit screens and lamps, an instrument panel with three displays
       and a sight glass, stick and throttle with the pilot's arms on them, seat rails and an avionics shelf behind the seat. All in materials the hull already uses, so no new draw calls. */
    k.add('gunDark', bbox(1.5, 0.05, 2.3, 0.02), [0, 0.875, -1.75]); k.add('gunDark', bbox(0.8, 0.05, 0.62, 0.02), [0, 0.875, -3.2]);
    for (const sx of [-1, 1]) { k.add('gunDark', bbox(0.2, 0.15, 1.5, 0.03), [sx * 0.62, 0.96, -2.3]); k.add('lensB', box(0.13, 0.012, 0.3), [sx * 0.62, 1.042, -2.62]); k.add('lensA', box(0.1, 0.012, 0.1), [sx * 0.62, 1.042, -2.3]);
      for (let i = 0; i < 4; i++) k.add('steel', box(0.03, 0.03, 0.03), [sx * 0.62 + (i % 2 ? 0.04 : -0.04), 1.05, -2.02 + (i >> 1) * 0.08]);
      k.add('steel', box(0.035, 0.56, 0.035), [sx * 0.2, 1.16, -1.74], [0.12, 0, 0]); k.add('suit', bbox(0.1, 0.1, 0.4, 0.03), [sx * 0.3, 1.02, -2.3], [0.25, sx * -0.35, 0]); }
    k.add('gunDark', bbox(0.86, 0.32, 0.05, 0.02), [0, 1.0, -2.76], [0.18, 0, 0]);
    for (const dx of [-0.27, 0, 0.27]) k.add(dx ? 'lensB' : 'lensA', box(0.2, 0.14, 0.012), [dx, 1.03, -2.728], [0.18, 0, 0]);
    k.add('glass', box(0.26, 0.2, 0.012), [0, 1.27, -2.86], [-0.35, 0, 0]); k.add('gunDark', box(0.03, 0.12, 0.03), [0, 1.14, -2.86]);
    k.add('black', new THREE.CylinderGeometry(0.018, 0.022, 0.2, 8), [0.06, 1.0, -2.46], [0.2, 0, 0]); k.add('black', bbox(0.07, 0.1, 0.12, 0.02), [-0.56, 1.08, -2.42]);
    k.add('gunDark', bbox(0.74, 0.16, 0.5, 0.03), [0, 0.97, -1.36]); k.add('tek', bbox(0.24, 0.1, 0.3, 0.02), [-0.2, 1.08, -1.36]); k.add('lensA', box(0.05, 0.03, 0.012), [0.2, 1.0, -1.61]); k.add('lensB', box(0.05, 0.03, 0.012), [0.3, 1.0, -1.61]); }
  grp.add(k.build());
  if (RADK) { if (!MATS.radLive) MATS.radLive = M.radiator.clone(); const open = new THREE.Group(), panels = RADK.panels.map(([pk, px, rz]) => { const g = pk.build(); g.position.set(px, 0, 0); g.rotation.z = rz; open.add(g); return g; });
    grp.userData.rad = { open, fold: RADK.fold.build(), panels }; grp.add(open, grp.userData.rad.fold); radPose(grp.userData.rad, 0); }
  // markings: Hebrew name and hull number on the nacelles, Menashe roundels on the wings, kill marks under the canopy
  const nm = hullTex(o.name || 'גדעון', o.en || 'GIDON', o.num || '41', { color: '#dfe3e6' });
  decal(nm, 2.6, 0.41, [NX + 0.67, 0.05, 3.2], [0, Math.PI / 2, 0], grp); decal(nm, 2.6, 0.41, [-NX - 0.67, 0.05, 3.2], [0, -Math.PI / 2, 0], grp);
  for (const s of [-1, 1]) { const g = new THREE.Group(); g.rotation.z = -s * 0.07; g.position.set(0, -0.36, 0); grp.add(g); decal(o.emblem === 'navy' ? menasheTex : shofarTex, o.emblem === 'navy' ? 0.95 : 1.35, o.emblem === 'navy' ? 0.95 : 1.35, [s * (V2 ? 2.6 : 3.55), 0.225, 3.9], [-Math.PI / 2, 0, 0], g); }
  if (o.kills !== false) decal(killTex, 0.9, 0.22, [-1.215, 0.3, -2.6], [0, -Math.PI / 2 - 0.05, 0], grp);
  // engines and running lights
  const glows = [];
  for (const s of [-1, 1]) { const d = new THREE.Mesh(new THREE.CircleGeometry(0.66 * BR, 12), emissive(0x9fd4ff, 2.2)); d.position.set(s * NX, 0, 7.6); grp.add(d);
    glows.push(glow(0x7fc4ff, 3.4 * BR, [s * NX, 0, 8.2], grp, 0.9));
    if (o.loose) { grp.userData.puffs ||= []; grp.userData.puffs.push(glow(0xcfe8ff, 1.1, [s * CX, -0.36 - 0.07 * CX, 4.7], grp, 0), glow(0xcfe8ff, 0.9, [s * 0.9, -0.1, -5.5], grp, 0)); }   /* BM: the wingman's thruster blocks flash when he manoeuvres (four sprites, his ship only, to spare the frame rate) */ glow(s < 0 ? 0xff4a3a : 0x4aff8a, 0.45, [s * (TIP + 0.05), -0.68, 5.6], grp); }
  { const d = new THREE.Mesh(new THREE.CircleGeometry(0.62 * BR, 12), emissive(0x9fd4ff, 2.2)); d.position.set(0, SY, 7.6); grp.add(d); glows.push(glow(0x7fc4ff, 3.2 * BR, [0, SY, 8.2], grp, 0.9)); }
  glow(0xffffff, 0.35, [0, 1.95, 5.6], grp, 0.8);
  grp.userData.glows = glows;
  return grp;
}
function buildOrev() {
  const k = new Kit(), grp = new THREE.Group(); const sc = 0.08;
  const R = [[110, 66], [134, 58], [160, 40], [182, 24], [180, 46], [170, 74], [154, 104], [124, 126], [114, 168], [100, 168]];
  const pts = [[100, 18], ...R, ...R.slice(0, -1).reverse().map(p => [200 - p[0], p[1]])].map(p => [(p[0] - 100) * sc, (p[1] - 100) * sc]);
  k.add('orev', plan(pts, 0.5, 0.12));
  k.add('orevDark', bbox(1.5, 1.0, 9.0, 0.15), [0, 0.3, -0.4]);
  k.add('orev', cylZ(1.05, 1.0, 3.4, 20), [0, 0.1, 5.0]); k.add('nozzle', cylZ(0.8, 1.0, 1.0, 20, true), [0, 0.1, 7.1]);
  for (const s of [-1, 1]) { k.add('orevDark', cylZ(0.09, 0.11, 2.4, 8), [s * 0.45, -0.25, -5.6]); k.add('orev', bbox(0.9, 0.5, 2.2, 0.1), [s * 4.2, 0.1, -1.6], [0, -s * 0.5, 0]); }
  for (let i = 0; i < 14; i++) k.add('orevDark', box(0.2 + Math.random() * 0.5, 0.1, 0.3 + Math.random() * 0.8), [(Math.random() - 0.5) * 7, 0.3, (Math.random() - 0.3) * 6]);
  const cg = new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2); cg.scale(0.55, 0.45, 1.1); k.add('glass', cg, [0, 0.8, -2.4]);
  // the raider's pilot: black helmet, red visor, under a framed canopy with a dark cockpit floor so the figure reads against the hull
  k.add('black', box(0.86, 0.03, 1.8), [0, 0.815, -2.4]); const rim = new THREE.TorusGeometry(1, 0.045, 6, 36); rim.scale(0.55, 1.1, 1); rim.rotateX(Math.PI / 2); k.add('orevDark', rim, [0, 0.82, -2.4]);
  k.add('orevDark', bbox(0.3, 0.34, 0.08, 0.02), [0, 0.99, -2.02]); k.add('suit', bbox(0.44, 0.2, 0.26, 0.05), [0, 0.9, -2.28]);
  k.add('black', new THREE.SphereGeometry(0.15, 14, 10), [0, 1.04, -2.3]);
  k.add('red', new THREE.SphereGeometry(0.156, 12, 6, Math.PI * 1.18, Math.PI * 0.64, Math.PI * 0.36, Math.PI * 0.22), [0, 1.04, -2.3]);   /* a visor patch across the front of the helmet; the nose is at -z */
  k.add('orevDark', bbox(0.5, 0.08, 0.26, 0.02), [0, 0.9, -2.95], [-0.45, 0, 0]);
  grp.add(k.build());
  const d = new THREE.Mesh(new THREE.CircleGeometry(0.78, 20), emissive(0xff9a50, 2)); d.position.set(0, 0.1, 7.6); grp.add(d);
  grp.userData.glows = [glow(0xff8a3a, 3.6, [0, 0.1, 7.9], grp, 0.9)]; glow(0xff4030, 0.4, [6.6, 0.1, -6.2], grp); glow(0xff4030, 0.4, [-6.6, 0.1, -6.2], grp);
  return grp;
}
