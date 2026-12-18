// ---------- CB: the terrain patch. Tov, 17 Dec 2026: "We can limit graphics load by just generating what is in my field of view" ----------
// The far moon stays one round ball with the mountains painted on by its shader. Within MTP.on m of the ground a single sheet of real ground is built
// round the point under your ship, out to the horizon: 89 by 89 points, 52 m apart under you and wider with distance (each step 11.5% longer), about
// 15,500 triangles in one draw. It is rebuilt at most 12 times a second as you move; nothing exists anywhere else on the moon. The ball's shader cuts
// a hole where the sheet lies. Heights fade in between MTP.on and MTP.full m up, and fade to the ball's own level at the sheet's far edge.
const MTP = { n: 44, a: 450, g: 1.115, on: 45000, full: 25000, every: 0.08, t: 0, c: new THREE.Vector3(), built: false, alt: 1e9, regen: 0 };
{ const n = MTP.n, N = 2 * n + 1; MTP.N = N; MTP.u = new Float64Array(N); for (let i = -n; i <= n; i++) MTP.u[i + n] = Math.sign(i) * MTP.a * (Math.pow(MTP.g, Math.abs(i)) - 1); MTP.L = MTP.u[N - 1];
  const geo = new THREE.BufferGeometry(); MTP.pos = new Float32Array(N * N * 3); MTP.nor = new Float32Array(N * N * 3); MTP.h = new Float32Array(N * N);
  geo.setAttribute('position', new THREE.BufferAttribute(MTP.pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(MTP.nor, 3)); geo.setAttribute('aH', new THREE.BufferAttribute(MTP.h, 1));
  const idx = new Uint32Array((N - 1) * (N - 1) * 6); let k = 0; for (let j = 0; j < N - 1; j++) for (let i = 0; i < N - 1; i++) { const a = j * N + i, b = a + 1, c = a + N, d = c + 1; idx[k++] = a; idx[k++] = b; idx[k++] = c; idx[k++] = b; idx[k++] = d; idx[k++] = c; }
  geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), MOON_R * 1.2);
  const mat = moon.material.clone(); mat.uniforms.uSun = moon.material.uniforms.uSun; mat.uniforms.uMoonC = moon.material.uniforms.uMoonC; mat.uniforms.uMoonM = moon.material.uniforms.uMoonM; mat.uniforms.uHoleL = { value: 0 }; mat.uniforms.uMacro = { value: 0 };
  MTP.mesh = new THREE.Mesh(geo, mat); MTP.mesh.frustumCulled = false; MTP.mesh.visible = false; moon.add(MTP.mesh); MTP.geo = geo; }
const _mt1 = new THREE.Vector3(), _mt2 = new THREE.Vector3(), _mt3 = new THREE.Vector3();
// build the sheet round the moon-space direction C (unit), heights scaled by af
function mtpBuild(C, af) { const N = MTP.N, R = MOON_R, u = MTP.u, P = MTP.pos, Hh = MTP.h, L = MTP.L;
  const T1 = _mt1.set(0, 1, 0); if (Math.abs(C.y) > 0.9) T1.set(1, 0, 0); T1.addScaledVector(C, -T1.dot(C)).normalize(); const T2 = _mt2.crossVectors(C, T1).normalize();
  for (let j = 0, q = 0; j < N; j++) { const v = u[j]; for (let i = 0; i < N; i++, q++) { const w = u[i]; let x = C.x + (w * T1.x + v * T2.x) / R, y = C.y + (w * T1.y + v * T2.y) / R, z = C.z + (w * T1.z + v * T2.z) / R; const il = 1 / Math.sqrt(x * x + y * y + z * z); x *= il; y *= il; z *= il;
      const e = Math.max(Math.abs(w), Math.abs(v)) / L, edge = i === 0 || j === 0 || i === N - 1 || j === N - 1, m = af * (1 - mtSS(e, 0.72, 0.94)), h = mtH(x, y, z) * m - (edge ? 500 : 0), r = R + h; Hh[q] = h; P[q * 3] = x * r; P[q * 3 + 1] = y * r; P[q * 3 + 2] = z * r; } }
  // normals from the neighbours on the sheet
  const Nn = MTP.nor; for (let j = 0, q = 0; j < N; j++) for (let i = 0; i < N; i++, q++) { const a = (j * N + Math.max(0, i - 1)) * 3, b = (j * N + Math.min(N - 1, i + 1)) * 3, c = (Math.max(0, j - 1) * N + i) * 3, d = (Math.min(N - 1, j + 1) * N + i) * 3;
      const ax = P[b] - P[a], ay = P[b + 1] - P[a + 1], az = P[b + 2] - P[a + 2], bx = P[d] - P[c], by = P[d + 1] - P[c + 1], bz = P[d + 2] - P[c + 2]; let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
      if (nx * P[q * 3] + ny * P[q * 3 + 1] + nz * P[q * 3 + 2] < 0) { nx = -nx; ny = -ny; nz = -nz; } const il = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz); Nn[q * 3] = nx * il; Nn[q * 3 + 1] = ny * il; Nn[q * 3 + 2] = nz * il; }
  MTP.geo.attributes.position.needsUpdate = true; MTP.geo.attributes.normal.needsUpdate = true; MTP.geo.attributes.aH.needsUpdate = true;
  const U = moon.material.uniforms; U.uHoleC.value.copy(C); U.uHoleT1.value.copy(T1); U.uHoleT2.value.copy(T2); U.uHoleL.value = u[N - 2] / R * 0.985; MTP.c.copy(C); MTP.af = af; MTP.built = true; MTP.regen++; }
// once a frame, after the moon has moved (ORB.moonDir and ORB.moonD are this frame's)
function mtpUpdate(dt) { const alt = ORB.moonD, on = alt < MTP.on && !!ORB.moonDir && !Q.has('noterrain');
  if (!on) { if (MTP.mesh.visible) { MTP.mesh.visible = false; moon.material.uniforms.uHoleL.value = 0; MTP.built = false; log('MOON: terrain sheet off, ' + Math.round(alt / 1000) + ' km up'); } return; }
  const af = 1 - mtSS(alt, MTP.full, MTP.on); MTP.t -= dt;
  const moved = MTP.built ? Math.acos(Math.min(1, MTP.c.dot(ORB.moonDir))) * MOON_R : 1e9;
  if (!MTP.built || (MTP.t <= 0 && (moved > Math.max(12, alt * 0.01) || Math.abs(af - MTP.af) > 0.004))) { MTP.t = MTP.every; mtpBuild(_mt3.copy(ORB.moonDir), af); }
  if (!MTP.mesh.visible) { MTP.mesh.visible = true; log('MOON: terrain sheet on, ' + Math.round(alt / 1000) + ' km up, ' + (MTP.N - 1) * (MTP.N - 1) * 2 + ' triangles out to ' + Math.round(MTP.L / 1000) + ' km'); } }
{ const f = updatePlanet; updatePlanet = function (t) { const r = f(t); mtpUpdate(1 / 60); return r; }; }
// height of the ground (m over the datum) under a point in Shilo's frame, and that point's height over it
function moonAlt(p) { _mt1.copy(p).sub(ORB.moon); const len = _mt1.length(); _mt1.multiplyScalar(1 / len).applyQuaternion(_mt2q.copy(moon.quaternion).invert()); return len - MOON_R - mtH(_mt1.x, _mt1.y, _mt1.z); }
const _mt2q = new THREE.Quaternion();
if (Q.has('debug')) window.__mt = { MTP, MT, mtH };
