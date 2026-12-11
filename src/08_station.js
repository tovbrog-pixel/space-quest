// ---------- Shilo Station: about 5 km of working hardware along a truss spine (spine on local x) ----------
progress(0.7, 'Bolting Shilo Station together...');
await nextFrame();
const BAND = [-130, 210];   // the fixed band round the drum's middle, x in station metres
const DRUM_SPIN = Math.sqrt(9.81 / 250);   // rad/s for 1 g at the 250 m hull: 0.198 rad/s, 1.9 rpm, one turn in 32 s
function buildStation() {
  const grp = new THREE.Group(), k = new Kit(), Lh = 2500;
  k.add('stnDark', bbox(Lh * 2, 64, 64, 6), [0, 0, 0]);                                                            // box-girder core
  for (const [y, z] of [[46, 46], [46, -46], [-46, 46], [-46, -46]]) k.add('stn', bbox(Lh * 2, 22, 22, 3), [0, y, z]);   // heavy chords
  for (let x = -Lh + 150; x < Lh; x += 300) if (Math.abs(x) > 520 && Math.abs(x - 1650) > 120) { k.add('stn', bbox(60, 150, 150, 8), [x, 0, 0]); k.add('stnDark', bbox(20, 170, 170, 4), [x - 34, 0, 0]); }  // armoured collars
  // truss bracing, instanced: diagonals on all four faces
  { const geo = new THREE.BoxGeometry(10, 10, 118); const n = 8 * Math.ceil(Lh * 2 / 80); const im = new THREE.InstancedMesh(geo, M.stnDark, n); let i = 0; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion();
    const Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
    for (let x = -Lh; x < Lh; x += 80) for (const d of [-1, 1]) {
      for (const z of [-46, 46]) { q.setFromAxisAngle(Y, Math.PI / 2); q2.setFromAxisAngle(Z, d * 0.86); q.premultiply(q2); m.compose(new THREE.Vector3(x + 40, 0, z), q, _s.set(1, 1, 1)); im.setMatrixAt(i++, m); }
      for (const y of [-46, 46]) { q.setFromAxisAngle(Y, Math.PI / 2 + d * 0.86); m.compose(new THREE.Vector3(x + 40, y, 0), q, _s.set(1, 1, 1)); im.setMatrixAt(i++, m); } }
    im.count = i; im.castShadow = im.receiveShadow = true; grp.add(im); }
  // habitat drum with ribs and window rows. It spins about the spine for 1 g at the hull (see DRUM_SPIN), so it builds into its own group.
  // A fixed band round its middle (x -130 to 210) carries the command tower, the drum turrets and the shuttle pads, the way a real spin habitat carries a despun section.
  const kd = new Kit(), drumG = new THREE.Group();
  kd.add('stn', cylZ(250, 250, 860, 64).rotateY(Math.PI / 2), [0, 0, 0]);
  for (const x of [-450, 450]) { kd.add('stnDark', cylZ(290, 290, 80, 64).rotateY(Math.PI / 2), [x, 0, 0]); kd.add('stn', cylZ(250, 290, 40, 64).rotateY(Math.PI / 2), [x - Math.sign(x) * 55, 0, 0]);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; kd.add('stn', bbox(130, 70, 80, 8), [x, Math.cos(a) * 300, Math.sin(a) * 300], [a, 0, 0]); } }
  for (let x = -330; x <= 330; x += 110) if (x < BAND[0] - 20 || x > BAND[1] + 20) kd.add('stnDark', cylZ(262, 262, 26, 64).rotateY(Math.PI / 2), [x, 0, 0]);
  for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; kd.add('stnDark', box(820, 10, 14), [0, Math.cos(a) * 252, Math.sin(a) * 252], [a, 0, 0]); }
  { const P = [], N = []; SEED = 5; for (let x = -390; x <= 390; x += 9) if (Math.abs(((x + 330) % 110)) > 12) for (let i = 0; i < 64; i++) { if (rnd() < 0.35) continue; const a = (i + 0.5) / 64 * Math.PI * 2;
      if (x > BAND[0] - 6 && x < BAND[1] + 6) continue;   // hidden under the fixed band
      P.push(new THREE.Vector3(x, Math.cos(a) * 251, Math.sin(a) * 251)); N.push(new THREE.Vector3(0, Math.cos(a), Math.sin(a))); }
    windowsInst(P, N, [4.5, 3], 0xffd9a0, drumG); }
  drumG.add(kd.build()); grp.add(drumG);
  // the fixed band: plain hull with a bearing ring at each edge, where the spinning drum runs past it
  { const bc = (BAND[0] + BAND[1]) / 2, bl = BAND[1] - BAND[0];
    k.add('stn', cylZ(270, 270, bl, 64).rotateY(Math.PI / 2), [bc, 0, 0]);
    for (const x of BAND) { k.add('stnDark', cylZ(282, 282, 18, 64).rotateY(Math.PI / 2), [x, 0, 0]); const hz = new THREE.CylinderGeometry(283, 283, 6, 96, 1, true).rotateZ(Math.PI / 2), uv = hz.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 60); k.add('hazard', hz, [x, 0, 0]); }
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; k.add('stnDark', box(bl - 30, 6, 10), [bc, Math.cos(a) * 271, Math.sin(a) * 271], [a, 0, 0]); } }
  // command tower on top of the drum
  k.add('stn', bbox(240, 170, 190, 10), [40, 320, 0]); k.add('stn', bbox(170, 110, 140, 8), [40, 455, 0]); k.add('stnDark', bbox(90, 60, 90, 6), [40, 540, 0]); k.add('stnDark', bbox(280, 30, 210, 4), [40, 245, 0]);
  k.add('stnDark', box(10, 240, 10), [40, 690, 0]); k.add('stnDark', box(90, 6, 6), [40, 740, 0]); k.add('stnDark', cylZ(50, 46, 6, 24), [100, 580, 0], [Math.PI / 2.4, 0, 0]);
  { const P = [], N = []; for (let x = -70; x <= 150; x += 6) for (const y of [280, 305, 330, 355]) { P.push(new THREE.Vector3(x, y, -95.5)); N.push(new THREE.Vector3(0, 0, -1)); P.push(new THREE.Vector3(x, y, 95.5)); N.push(new THREE.Vector3(0, 0, 1)); }
    for (let x = -35; x <= 115; x += 5) { P.push(new THREE.Vector3(x, 470, -70.5)); N.push(new THREE.Vector3(0, 0, -1)); } windowsInst(P, N, [3.6, 2.6], 0xd8ecff, grp); }
  // cargo tank racks, above and below the spine
  SEED = 9; for (let x = -2300; x <= -900; x += 100) for (const s of [-1, 1]) for (const z of [-42, 42]) { const mat = rnd() < 0.5 ? 'stnRust' : 'stn';
    k.add(mat, cylZ(30, 30, 210, 24).rotateX(Math.PI / 2), [x, s * 128, z]); k.add('stnDark', cylZ(31, 31, 8, 24).rotateX(Math.PI / 2), [x, s * 70, z]); k.add('stnDark', cylZ(31, 31, 8, 24).rotateX(Math.PI / 2), [x, s * 186, z]);
    k.add('stnDark', new THREE.SphereGeometry(30, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), [x, s * 233, z], [s < 0 ? Math.PI : 0, 0, 0]); }
  for (let x = -2300; x <= -900; x += 100) { k.add('stnDark', bbox(16, 480, 16, 2), [x - 42, 0, 60]); k.add('stnDark', bbox(16, 480, 16, 2), [x - 42, 0, -60]);
    for (const y of [-240, -60, 60, 240]) k.add('stnDark', bbox(18, 16, 140, 2), [x - 42, y, 0]); }
  for (const y of [-250, 250]) k.add('stn', bbox(1480, 20, 150, 3), [-1600, y, 0]);
  k.add('stn', bbox(260, 320, 300, 12), [-720, 0, 0]); k.add('stnDark', bbox(280, 40, 320, 4), [-720, 120, 0]);       // refinery block
  for (const [x, z] of [[-790, -80], [-700, -80], [-790, 80], [-650, 70]]) { k.add('stnRust', cylZ(26, 30, 220, 20).rotateX(Math.PI / 2), [x, 270, z]); k.add('stnDark', cylZ(32, 32, 14, 20).rotateX(Math.PI / 2), [x, 380, z]); }
  for (const z of [-150, 150]) k.add('stnDark', cylZ(14, 14, 900, 12).rotateY(Math.PI / 2), [-1200, -40, z]);   // pipe runs
  // radiator panels, each bank carried on three booms that run back to the truss collars
  for (const s of [-1, 1]) { for (const z of [62, 235, 436]) k.add('stn', bbox(540, 9, 9, 2), [925, 0, s * z]); for (const x of [660, 925, 1190]) k.add('stn', bbox(9, 9, 400, 2), [x, 0, s * 245]); }
  for (let x = 700; x <= 1150; x += 90) for (const s of [-1, 1]) { k.add('stnDark', box(70, 3, 420), [x, 0, s * 230]); for (let z = 40; z < 430; z += 30) k.add('stn', box(72, 5, 3), [x, 0, s * z]); }
  // segmented docking ring with hazard band, berth lights and spokes
  const RR = 430, RX = 1650, NS = 14;
  for (let i = 0; i < NS; i++) { const a = (i + 0.5) / NS * Math.PI * 2; const seg = bbox(120, 100, 2 * Math.PI * RR / NS * 0.86, 10);
    k.add('stn', seg, [RX, Math.cos(a) * RR, Math.sin(a) * RR], [a, 0, 0]);
    k.add('stnDark', bbox(150, 46, 60, 4), [RX, Math.cos(a) * (RR - 60), Math.sin(a) * (RR - 60)], [a, 0, 0]); k.add('stnDark', bbox(140, 30, 50, 3), [RX, Math.cos(a) * (RR + 58), Math.sin(a) * (RR + 58)], [a, 0, 0]); }
  { const hz = new THREE.CylinderGeometry(RR - 51, RR - 51, 20, 96, 1, true); hz.rotateZ(Math.PI / 2); const uv = hz.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 60);
    k.add('hazard', hz, [RX - 45, 0, 0]); k.add('hazard', hz, [RX + 45, 0, 0]); }
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + Math.PI / 4; k.add('stnDark', bbox(50, RR, 50, 4), [RX, Math.cos(a) * RR / 2, Math.sin(a) * RR / 2], [a, 0, 0]); }
  // docking arm reaching down, with a clamp for the frigate
  k.add('stnDark', bbox(46, 640, 46, 4), [2150, -340, 0]); k.add('stn', bbox(70, 120, 70, 6), [2150, -90, 0]); k.add('stnDark', box(40, 26, 26), [2150, -660, 0]); k.add('stn', bbox(80, 40, 70, 4), [2150, -690, 0]);
  // The clamp head stopped at y -710 while Benayahu's citadel deck lies at -740, so the frigate hung 30 m under a clamp that held nothing (Tov, AY flight 10 Dec 2026).
  // A yoke now runs down from the head, and two jaws close on the citadel's sides. Numbers follow Benayahu at (2162, -768, 0), H 36 m, citadel 0.6 of the hull's 33.6 m half-beam.
  k.add('stnDark', bbox(36, 32, 36, 3), [2150, -724, 0]); for (const z of [-1, 1]) { k.add('stn', bbox(52, 38, 8, 2), [2150, -726, z * 24]); k.add('stnDark', box(44, 6, 12), [2150, -743, z * 22]); }
  // aft reactor and fore blocks
  k.add('stn', bbox(340, 380, 380, 16), [2580, 0, 0]); k.add('stnDark', bbox(360, 60, 400, 6), [2580, 0, 0]); k.add('stnDark', cylZ(110, 150, 120, 32).rotateY(Math.PI / 2), [2800, 0, 0]);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + Math.PI / 8; k.add('stnDark', box(260, 10, 220), [2560, Math.cos(a) * 310, Math.sin(a) * 310], [a, 0, 0]); }
  k.add('stn', bbox(280, 300, 300, 14), [-2560, 0, 0]); k.add('stnDark', bbox(120, 200, 200, 8), [-2760, 0, 0]); k.add('stnDark', box(360, 14, 14), [-2900, 60, 0]);
  { const ts = 16; for (const [x, y, z, ry] of [[2580, 196, 0, 0], [2580, -196, 0, Math.PI], [-2560, 156, 0, Math.PI]])
      heavyTurret(k, mtx([x, y, z], [y < 0 ? Math.PI : 0, ry, 0]), ts, 'stn');
    // the drum's four turrets ride the fixed band: x, angle round the spine from the top, yaw
    for (const [x, a, ry] of [[-75, 0.85, 0], [-75, -0.85, Math.PI], [150, Math.PI - 0.6, 0.6], [-75, Math.PI, Math.PI]])
      heavyTurret(k, mtx([x, Math.cos(a) * 270, Math.sin(a) * 270], [a, ry, 0]), ts, 'stn'); }
  grp.add(k.build());
  // beacons and running lights
  const lights = [];
  for (let x = -2400; x <= 2400; x += 120) for (const [y, z] of [[60, 60], [-60, -60]]) glowS(0x5f9fff, 10, [x, y, z], grp, 0.9);
  for (let i = 0; i < NS; i++) { const a = i / NS * Math.PI * 2; glowS(0x7fb8ff, 16, [RX - 40, Math.cos(a) * (RR - 34), Math.sin(a) * (RR - 34)], grp); }
  const beacons = [glow(0xff3020, 34, [40, 815, 0], grp), glow(0xff3020, 34, [2880, 0, 0], grp), glow(0xff3020, 34, [-2840, 0, 0], grp), glow(0xff3020, 24, [2150, -715, 0], grp)];
  const reactor = glow(0x9fd0ff, 240, [2870, 0, 0], grp, 0.6);
  grp.userData = { drum: drumG, beacons, reactor, ringX: RX, ringR: RR, armTip: new THREE.Vector3(2150, -715, 0) };
  return grp;
}
// ---------- trade lane gate: segmented ring 330 m across ----------
const laneDiscMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uT: { value: 0 } },
  vertexShader: LOGV + 'varying vec2 vU; void main(){ vU = uv*2.0-1.0; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);\n#include <logdepthbuf_vertex>\n}',
  fragmentShader: LOGF + NOISE_GLSL + `varying vec2 vU; uniform float uT; void main(){
    #include <logdepthbuf_fragment>
    float r = length(vU); if (r > 1.0) discard; float n = fbm(vec3(vU*3.0, uT*0.2));
    float a = (0.05 + 0.10*n) * smoothstep(1.0, 0.75, r) + 0.12*smoothstep(0.9,1.0,r)*smoothstep(1.0,0.97,r);
    gl_FragColor = vec4(vec3(0.35,0.6,1.0)*a, 1.0); }` });
function buildGate() {
  const grp = new THREE.Group(), k2 = new Kit(), R = 165, NS = 12, m = new THREE.Matrix4();
  for (let i = 0; i < NS; i++) { const a = (i + 0.5) / NS * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    m.makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(ca, sa, 0), new THREE.Vector3(-sa, ca, 0)); const e = new THREE.Euler().setFromRotationMatrix(m);
    k2.add('stn', bbox(40, 34, 2 * Math.PI * R / NS * 0.8, 4), [ca * R, sa * R, 0], [e.x, e.y, e.z]);
    k2.add('stnDark', bbox(24, 54, 30, 3), [ca * (R + 22), sa * (R + 22), 0], [0, 0, a + Math.PI / 2]); }
  { const hz = new THREE.CylinderGeometry(R - 19, R - 19, 10, 96, 1, true); hz.rotateX(Math.PI / 2); const uv = hz.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 24); k2.add('hazard', hz); }
  grp.add(k2.build());
  const disc = new THREE.Mesh(new THREE.CircleGeometry(R - 20, 64), laneDiscMat); grp.add(disc);
  const lights = []; for (let i = 0; i < NS; i++) { const a = i / NS * Math.PI * 2; lights.push(glow(0x7fb8ff, 22, [Math.cos(a) * (R + 30), Math.sin(a) * (R + 30), 0], grp)); }
  grp.userData = { lights, R };
  return grp;
}
