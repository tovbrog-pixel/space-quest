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
const killTex = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#c9c3b6'; for (let i = 0; i < 4; i++) { const x = 28 + i * 58; g.beginPath(); g.moveTo(x, 12); g.lineTo(x + 8, 30); g.lineTo(x + 24, 18); g.lineTo(x + 20, 44); g.lineTo(x - 20, 44); g.lineTo(x - 24, 18); g.lineTo(x - 8, 30); g.closePath(); g.fill(); } wornAlpha(g, w, h, 0.3); });
function buildGidon(o = {}) {
  const k = new Kit(), grp = new THREE.Group();
  // fuselage: lofted, boxy-rounded sections from tail to nose
  k.add('gun', loft([{ z: 7.0, w: 0.9, top: 0.5, bot: 0.5, y: 0.08 }, { z: 5.6, w: 1.18, top: 0.82, bot: 0.68, y: 0.1 }, { z: 2.2, w: 1.24, top: 0.92, bot: 0.74, y: 0.1 },
    { z: -0.6, w: 1.2, top: 0.86, bot: 0.76, y: 0.06 }, { z: -3.4, w: 1.04, top: 0.76, bot: 0.72, y: 0.02 }, { z: -5.4, w: 0.76, top: 0.52, bot: 0.56, y: -0.08 },
    { z: -6.8, w: 0.46, top: 0.3, bot: 0.36, y: -0.14 }, { z: -7.6, w: 0.16, top: 0.1, bot: 0.14, y: -0.16 }], 3.4, 44));
  k.add('gun', loft([{ z: 6.4, w: 0.25, top: 0.12, bot: 0.05, y: 0.9 }, { z: 4.0, w: 0.45, top: 0.3, bot: 0.05, y: 0.92 }, { z: 0.2, w: 0.5, top: 0.28, bot: 0.05, y: 0.86 }, { z: -0.7, w: 0.3, top: 0.08, bot: 0.05, y: 0.86 }], 2.6, 24)); // dorsal spine
  for (const s of [-1, 1]) k.add('gunDark', loft([{ z: 1.5, w: 0.3, top: 0.24, bot: 0.24 }, { z: -1.2, w: 0.42, top: 0.3, bot: 0.3 }, { z: -2.4, w: 0.3, top: 0.24, bot: 0.24 }], 3, 20), [s * 1.12, -0.25, 0]); // cheek fairings
  SEED = 77; for (let i = 0; i < 30; i++) { const z = 0.6 + rnd() * 5.2, x = (rnd() - 0.5) * 1.7, top = 0.92 + 0.1 * (1 - Math.abs(x) / 1.2); if (Math.abs(x) < 0.55) continue; k.add(rnd() < 0.5 ? 'gunDark' : 'gun', box(0.12 + rnd() * 0.3, 0.05 + rnd() * 0.08, 0.2 + rnd() * 0.5), [x, top, z]); }
  for (const s of [-1, 1]) {
    k.add('gun', bbox(1.6, 0.42, 3.4, 0.1), [s * 1.75, -0.2, 1.6]);                         // pylons
    k.add('gun', latheZ([[0.62, -1.15], [0.74, -0.85], [0.76, 0.2], [0.76, 4.6], [0.7, 5.5], [0.62, 5.7]], 32), [s * 2.6, -0.15, 0]);   // engine pods
    k.add('gunDark', latheZ([[0.5, -1.0], [0.62, -1.2], [0.66, -1.1]], 32), [s * 2.6, -0.15, 0]);                                         // intake lip
    k.add('black', cylZ(0.52, 0.52, 0.2, 24), [s * 2.6, -0.15, -0.95]); k.add('gunDark', new THREE.ConeGeometry(0.22, 0.7, 20).rotateX(-Math.PI / 2), [s * 2.6, -0.15, -1.2]); // spike
    k.add('nozzle', latheZ([[0.6, 5.6], [0.56, 6.2], [0.6, 6.6], [0.5, 6.6], [0.46, 6.0]], 28), [s * 2.6, -0.15, 0]);
    k.add('tek', cylZ(0.735, 0.735, 0.55, 28), [s * 2.6, -0.15, 0.4]);                       // tekhelet bands
    k.add('tek', cylZ(0.735, 0.735, 0.3, 28), [s * 2.6, -0.15, 4.9]);
    k.add('gun', plan([[s * 1.0, -0.8], [s * 5.4, 3.5], [s * 5.7, 5.8], [s * 1.0, 5.6]].map(p => [p[0], p[1]]), 0.3, 0.06), [0, -0.3, 0]); // stub delta
    k.add('tek', bbox(0.32, 0.36, 2.3, 0.05), [s * 5.55, -0.3, 4.65]);                        // wingtip caps
    k.add('gun', profile([[5.6, 0.6], [3.4, 0.6], [5.0, 2.2], [6.2, 2.2]], 0.16, 0.03), [s * 2.6, 0, 0], [0, 0, -s * 0.25]); // canted fins
    k.add('tek', profile([[6.25, 2.2], [5.0, 2.2], [5.1, 2.32], [6.3, 2.32]], 0.17, 0.0), [s * 2.6, 0, 0], [0, 0, -s * 0.25]);
    k.add('gunDark', cylZ(0.08, 0.1, 2.6, 10), [s * 1.35, -0.45, -2.6]);                     // laser cannon barrels
    k.add('gunDark', bbox(0.34, 0.3, 1.2, 0.05), [s * 1.35, -0.45, -1.0]);
    k.add('gunDark', bbox(0.12, 0.14, 2.8, 0.03), [s * 3.7, -0.55, 2.6]);                    // missile rails
    k.add('gun', cylZ(0.12, 0.12, 2.4, 12), [s * 3.7, -0.75, 2.4]); k.add('gunDark', new THREE.ConeGeometry(0.12, 0.4, 12).rotateX(-Math.PI / 2), [s * 3.7, -0.75, 1.0]);
  }
  k.add('gunDark', cylZ(0.3, 0.3, 2.4, 16), [0, -1.05, 1.8]);                                  // jammer pod
  k.add('gunDark', new THREE.SphereGeometry(0.3, 16, 8), [0, -1.05, 0.6]); k.add('gunDark', new THREE.SphereGeometry(0.3, 16, 8), [0, -1.05, 3.0]);
  k.add('gunDark', box(0.04, 0.5, 0.04), [0.4, 1.25, 3.4]); k.add('gunDark', box(0.04, 0.35, 0.04), [-0.4, 1.17, 3.9]);   // antennas
  const canopyGeo = new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2); canopyGeo.scale(0.98, 0.62, 2.1);
  k.add('glass', canopyGeo, [0, 0.86, -2.2]);
  const rim = new THREE.TorusGeometry(1, 0.03, 6, 48); rim.scale(0.98, 2.1, 1); rim.rotateX(Math.PI / 2); k.add('gunDark', rim, [0, 0.87, -2.2]);
  const hoop = new THREE.TorusGeometry(1, 0.035, 6, 32, Math.PI); hoop.scale(0.98, 0.62, 1); k.add('gunDark', hoop, [0, 0.87, -0.9]);
  const g = k.build(); grp.add(g);
  // markings: Hebrew name and hull number, Menashe roundels, kill marks
  const nm = hebrewName(o.name || 'גדעון', o.num || '41');
  decal(nm, 1.5, 0.88, [1.255, 0.12, 3.2], [0, Math.PI / 2, 0], grp); decal(nm, 1.5, 0.88, [-1.255, 0.12, 3.2], [0, -Math.PI / 2, 0], grp);
  for (const s of [-1, 1]) decal(menasheTex, 1.0, 1.0, [s * 4.25, -0.13, 4.45], [-Math.PI / 2, 0, 0], grp);
  if (o.kills !== false) decal(killTex, 0.9, 0.22, [-1.17, 0.45, -2.6], [0, -Math.PI / 2 - 0.05, 0], grp);
  // engines and running lights
  const glows = [];
  for (const s of [-1, 1]) { const d = new THREE.Mesh(new THREE.CircleGeometry(0.47, 24), emissive(0x9fd4ff, 2.2)); d.position.set(s * 2.6, -0.15, 6.6); grp.add(d);
    glows.push(glow(0x7fc4ff, 2.4, [s * 2.6, -0.15, 6.9], grp, 0.9)); glow(0x4f9bff, 0.5, [s * 5.75, -0.3, 5.8], grp); }
  glow(0xffffff, 0.35, [0, 1.0, 6.7], grp, 0.8);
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
  grp.add(k.build());
  const d = new THREE.Mesh(new THREE.CircleGeometry(0.78, 20), emissive(0xff9a50, 2)); d.position.set(0, 0.1, 7.6); grp.add(d);
  grp.userData.glows = [glow(0xff8a3a, 3.6, [0, 0.1, 7.9], grp, 0.9)]; glow(0xff4030, 0.4, [6.6, 0.1, -6.2], grp); glow(0xff4030, 0.4, [-6.6, 0.1, -6.2], grp);
  return grp;
}
