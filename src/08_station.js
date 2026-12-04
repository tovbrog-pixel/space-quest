// ---------- Shilo Station: about 5 km of working hardware along a truss spine (spine on local x) ----------
progress(0.7, 'Bolting Shilo Station together...');
await nextFrame();
function buildStation() {
  const grp = new THREE.Group(), k = new Kit(), Lh = 2500;
  for (const [y, z] of [[14, 14], [14, -14], [-14, 14], [-14, -14]]) k.add('stnDark', box(Lh * 2, 7, 7), [0, y, z]);   // spine chords
  // truss bracing, instanced: diagonals on all four faces
  { const geo = new THREE.BoxGeometry(4, 4, 44); const n = 8 * Math.ceil(Lh * 2 / 40); const im = new THREE.InstancedMesh(geo, M.stnDark, n); let i = 0; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion();
    const Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
    for (let x = -Lh; x < Lh; x += 40) for (const d of [-1, 1]) {
      for (const z of [-14, 14]) { q.setFromAxisAngle(Y, Math.PI / 2); q2.setFromAxisAngle(Z, d * 0.62); q.premultiply(q2); m.compose(new THREE.Vector3(x + 20, 0, z), q, _s.set(1, 1, 1)); im.setMatrixAt(i++, m); }
      for (const y of [-14, 14]) { q.setFromAxisAngle(Y, Math.PI / 2 + d * 0.62); m.compose(new THREE.Vector3(x + 20, y, 0), q, _s.set(1, 1, 1)); im.setMatrixAt(i++, m); } }
    im.count = i; im.castShadow = im.receiveShadow = true; grp.add(im); }
  // habitat drum with ribs and window rows
  k.add('stn', cylZ(220, 220, 820, 64).rotateY(Math.PI / 2), [0, 0, 0]);
  for (const x of [-430, 430]) k.add('stnDark', cylZ(236, 236, 40, 64).rotateY(Math.PI / 2), [x, 0, 0]);
  for (let x = -330; x <= 330; x += 110) k.add('stnDark', cylZ(226, 226, 14, 64).rotateY(Math.PI / 2), [x, 0, 0]);
  for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; k.add('stnDark', box(780, 6, 10), [0, Math.cos(a) * 222, Math.sin(a) * 222], [a, 0, 0]); }
  { const P = [], N = []; SEED = 5; for (let x = -390; x <= 390; x += 9) if (Math.abs(((x + 330) % 110)) > 12) for (let i = 0; i < 64; i++) { if (rnd() < 0.35) continue; const a = (i + 0.5) / 64 * Math.PI * 2;
      for (const r of [0]) { P.push(new THREE.Vector3(x, Math.cos(a) * 221, Math.sin(a) * 221)); N.push(new THREE.Vector3(0, Math.cos(a), Math.sin(a))); } }
    windowsInst(P, N, [4.5, 3], 0xffd9a0, grp); }
  // command tower on top of the drum
  k.add('stn', bbox(170, 140, 130, 8), [40, 280, 0]); k.add('stn', bbox(110, 80, 90, 6), [40, 380, 0]); k.add('stnDark', bbox(60, 40, 60, 4), [40, 440, 0]);
  k.add('stnDark', box(6, 260, 6), [40, 590, 0]); k.add('stnDark', box(70, 4, 4), [40, 640, 0]); k.add('stnDark', cylZ(36, 34, 4, 24), [80, 470, 0], [Math.PI / 2.4, 0, 0]);
  { const P = [], N = []; for (let x = -45; x <= 125; x += 6) for (const y of [250, 270, 290, 310]) { P.push(new THREE.Vector3(x, y, -65.5)); N.push(new THREE.Vector3(0, 0, -1)); P.push(new THREE.Vector3(x, y, 65.5)); N.push(new THREE.Vector3(0, 0, 1)); }
    for (let x = -5; x <= 85; x += 5) { P.push(new THREE.Vector3(x, 392, -45.5)); N.push(new THREE.Vector3(0, 0, -1)); } windowsInst(P, N, [3.6, 2.6], 0xd8ecff, grp); }
  // cargo tank racks, above and below the spine
  SEED = 9; for (let x = -2300; x <= -900; x += 100) for (const s of [-1, 1]) for (const z of [-42, 42]) { const mat = rnd() < 0.5 ? 'stnRust' : 'stn';
    k.add(mat, cylZ(30, 30, 210, 24).rotateX(Math.PI / 2), [x, s * 128, z]); k.add('stnDark', cylZ(31, 31, 8, 24).rotateX(Math.PI / 2), [x, s * 70, z]); k.add('stnDark', cylZ(31, 31, 8, 24).rotateX(Math.PI / 2), [x, s * 186, z]);
    k.add('stnDark', new THREE.SphereGeometry(30, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), [x, s * 233, z], [s < 0 ? Math.PI : 0, 0, 0]); }
  for (let x = -2300; x <= -900; x += 100) k.add('stnDark', box(8, 470, 8), [x, 0, 0]);
  // radiator panels
  for (let x = 700; x <= 1150; x += 90) for (const s of [-1, 1]) { k.add('stnDark', box(70, 3, 420), [x, 0, s * 230]); for (let z = 40; z < 430; z += 30) k.add('stn', box(72, 5, 3), [x, 0, s * z]); }
  // segmented docking ring with hazard band, berth lights and spokes
  const RR = 430, RX = 1650, NS = 14;
  for (let i = 0; i < NS; i++) { const a = (i + 0.5) / NS * Math.PI * 2; const seg = bbox(70, 60, 2 * Math.PI * RR / NS * 0.82, 6);
    k.add('stn', seg, [RX, Math.cos(a) * RR, Math.sin(a) * RR], [a, 0, 0]);
    k.add('stnDark', bbox(90, 30, 30, 3), [RX, Math.cos(a) * (RR - 40), Math.sin(a) * (RR - 40)], [a, 0, 0]); }
  { const hz = new THREE.CylinderGeometry(RR - 31, RR - 31, 16, 96, 1, true); hz.rotateZ(Math.PI / 2); const uv = hz.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 60);
    k.add('hazard', hz, [RX - 26, 0, 0]); k.add('hazard', hz, [RX + 26, 0, 0]); }
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + Math.PI / 4; k.add('stnDark', box(24, RR, 24), [RX, Math.cos(a) * RR / 2, Math.sin(a) * RR / 2], [a, 0, 0]); }
  // docking arm reaching down, with a clamp for the frigate
  k.add('stnDark', box(26, 640, 26), [2150, -340, 0]); k.add('stnDark', box(40, 26, 26), [2150, -660, 0]); k.add('stn', bbox(80, 40, 70, 4), [2150, -690, 0]);
  // aft reactor and fore blocks
  k.add('stn', bbox(180, 200, 200, 10), [2580, 0, 0]); k.add('stnDark', cylZ(70, 90, 80, 32).rotateY(Math.PI / 2), [2710, 0, 0]);
  k.add('stn', bbox(150, 160, 160, 8), [-2560, 0, 0]); k.add('stnDark', box(260, 10, 10), [-2700, 40, 0]);
  grp.add(k.build());
  // beacons and running lights
  const lights = [];
  for (let x = -2400; x <= 2400; x += 120) for (const [y, z] of [[22, 22], [-22, -22]]) glow(0x5f9fff, 7, [x, y, z], grp, 0.9);
  for (let i = 0; i < NS; i++) { const a = i / NS * Math.PI * 2; lights.push(glow(0x7fb8ff, 16, [RX - 40, Math.cos(a) * (RR - 34), Math.sin(a) * (RR - 34)], grp)); }
  const beacons = [glow(0xff3020, 30, [40, 722, 0], grp), glow(0xff3020, 30, [2800, 0, 0], grp), glow(0xff3020, 30, [-2650, 0, 0], grp), glow(0xff3020, 24, [2150, -715, 0], grp)];
  const reactor = glow(0x9fd0ff, 140, [2760, 0, 0], grp, 0.6);
  grp.userData = { beacons, reactor, ringX: RX, ringR: RR, armTip: new THREE.Vector3(2150, -715, 0) };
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
