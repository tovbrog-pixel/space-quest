// ---------- geometry helpers: merged parts per material keep draw calls low ----------
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
function mergeGeos(list) { // list of non-indexed geometries with position + normal
  let n = 0; for (const g of list) n += g.attributes.position.count;
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3); let o = 0;
  for (const g of list) { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(P, 3)); out.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  if (list.every(g => g.attributes.uv)) { const U = new Float32Array(n * 2); let q = 0; for (const g of list) { U.set(g.attributes.uv.array, q * 2); q += g.attributes.uv.count; } out.setAttribute('uv', new THREE.BufferAttribute(U, 2)); }
  out.computeBoundingSphere(); return out; }
function prep(g, uv) { let x = g.index ? g.toNonIndexed() : g.clone(); for (const k of Object.keys(x.attributes)) if (k !== 'position' && k !== 'normal' && !(uv && k === 'uv')) x.deleteAttribute(k); if (!x.attributes.normal) x.computeVertexNormals(); return x; }
class Kit { // collects parts by material key, then builds one mesh per material
  constructor() { this.parts = {}; }
  add(mat, geo, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) {
    const g = prep(geo, mat === 'hazard'); _e.set(rot[0], rot[1], rot[2]); _q.setFromEuler(_e); _m4.compose(_v.set(...pos), _q, _s.set(...scl)); g.applyMatrix4(_m4);
    (this.parts[mat] ||= []).push(g); return this; }
  build(shadows = true) { const grp = new THREE.Group();
    for (const [k, list] of Object.entries(this.parts)) { const mat = typeof k === 'string' && M[k] ? M[k] : MATS[k]; const mesh = new THREE.Mesh(mergeGeos(list), mat);
      mesh.castShadow = shadows && !mat.transparent; mesh.receiveShadow = shadows; grp.add(mesh); }
    return grp; }
}
const MATS = { glass, black: blackMat, nozzle: nozzleMat, hazard: hazardMat, steel: steelMat, suit: suitMat, red: warnRed, ord: ordWhite, coil: coilMat, bore: boreMat, lensB: lensBlue, lensA: lensAmber };
function bbox(w, h, d, b = Math.min(w, h, d) * 0.08) { // bevelled box centred on the origin, depth along z
  b = Math.min(b, w / 2.2, h / 2.2, d / 2.2); const s = new THREE.Shape(); const x = w / 2 - b, y = h / 2 - b;
  s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.lineTo(-x, -y);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 1, steps: 1 }); g.translate(0, 0, -(d - 2 * b) / 2); return g; }
function box(w, h, d) { return new THREE.BoxGeometry(w, h, d); }
function cylZ(r1, r2, len, seg = 24, open = false) { const g = new THREE.CylinderGeometry(r1, r2, len, seg, 1, open); g.rotateX(Math.PI / 2); return g; } // axis along z, r1 at +z
function plan(pts, depth, bevel) { // outline in (x, z) top view, extruded up along y, centred on y = 0
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
  const g = new THREE.ExtrudeGeometry(s, { depth: depth - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, steps: 1 });
  g.rotateX(Math.PI / 2); g.translate(0, depth / 2 - bevel, 0); return g; }
function profile(pts, width, bevel) { // outline in (z, y) side view, extruded across x, centred on x = 0
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
  const g = new THREE.ExtrudeGeometry(s, { depth: width - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, steps: 1 });
  g.rotateY(-Math.PI / 2); g.translate((width - 2 * bevel) / 2, 0, 0); return g; }
const GLOW = {};
function glowTex(col) { return GLOW[col] ||= canvasTex(128, 128, (g, w) => { const c = new THREE.Color(col); const r = c.r * 255 | 0, gg = c.g * 255 | 0, b = c.b * 255 | 0;
  const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, `rgba(${r},${gg},${b},0.9)`); gr.addColorStop(0.5, `rgba(${r},${gg},${b},0.18)`); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, w); }); }
function glow(col, size, pos, parent, opacity = 1) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(col), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity, toneMapped: false }));
  s.scale.setScalar(size); s.position.set(...pos); parent.add(s); return s; }
// fixed lights in bulk: glowS() queues a light, and flushGlows() turns each parent's queue into one point cloud, so a hundred lamps cost one draw call.
// Use glow() only for lights that blink, move alone, or grow large on screen.
const GLOW_Q = new Map(), _vp = new THREE.Vector4();
const glowPtsMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uH: { value: 800 } },
  vertexShader: LOGV + `attribute float aSize; attribute vec4 aCol; varying vec4 vCol; uniform float uH;
    void main(){ vCol = aCol; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = min(aSize * projectionMatrix[1][1] * uH * 0.5 / max(0.01, -mv.z), 900.0);
    #include <logdepthbuf_vertex>
    }`,
  fragmentShader: LOGF + `varying vec4 vCol; void main(){
    #include <logdepthbuf_fragment>
    float r = length(gl_PointCoord - 0.5) * 2.0; if (r > 1.0) discard;
    float a = r < 0.18 ? mix(1.0, 0.9, r / 0.18) : r < 0.5 ? mix(0.9, 0.18, (r - 0.18) / 0.32) : mix(0.18, 0.0, (r - 0.5) / 0.5);
    gl_FragColor = vec4(mix(vec3(1.0), vCol.rgb, smoothstep(0.0, 0.18, r)), a * vCol.a);
    #include <colorspace_fragment>
    }` });
function glowS(col, size, pos, parent, opacity = 1) { let q = GLOW_Q.get(parent); if (!q) GLOW_Q.set(parent, q = []); q.push([col, size, pos, opacity]); }
function flushGlows() { const c = new THREE.Color();
  for (const [parent, q] of GLOW_Q) { const n = q.length, P = new Float32Array(n * 3), Sz = new Float32Array(n), C = new Float32Array(n * 4);
    q.forEach(([col, size, pos, op], i) => { P.set(pos, i * 3); Sz[i] = size; c.set(col); C.set([c.r, c.g, c.b, op], i * 4); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(Sz, 1)); g.setAttribute('aCol', new THREE.BufferAttribute(C, 4));
    const m = new THREE.Points(g, glowPtsMat); m.frustumCulled = false; m.renderOrder = 2; m.onBeforeRender = r => { r.getCurrentViewport(_vp); glowPtsMat.uniforms.uH.value = _vp.w; }; parent.add(m); }
  GLOW_Q.clear(); }
function emissive(col, i = 3) { return new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(i), toneMapped: false }); }
function decal(tex, w, h, pos, rot, parent, opts = {}) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.7, metalness: 0.1,
  polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false, envMapIntensity: 0.6, ...opts })); m.position.set(...pos); m.rotation.set(...rot); m.receiveShadow = true; parent.add(m); return m; }
function textTex(lines, w, h, o = {}) { return canvasTex(w, h, (g) => { g.clearRect(0, 0, w, h); g.fillStyle = o.color || '#e8e6e0'; g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((l, i) => { g.font = `${o.weight || 700} ${l.size || o.size || h * 0.6}px ${o.font || "'Arial Hebrew', 'Noto Sans Hebrew', Arial, sans-serif"}`; g.direction = l.rtl ? 'rtl' : 'ltr'; g.fillText(l.t ?? l, w / 2, l.y ?? h / 2); });
  wornAlpha(g, w, h, o.wear ?? 0.22); }); }
// Israelite hull names: Hebrew and English on one line, with the hull number after the English (1024 x 160, aspect 6.4)
const hullTexCache = {};
function hullTex(he, en, num, o = {}) { const key = he + en + num + (o.color || ''); return hullTexCache[key] ||= canvasTex(1024, 160, (g) => {
  g.clearRect(0, 0, 1024, 160); g.fillStyle = o.color || '#e3e6e8'; g.textBaseline = 'middle'; g.textAlign = 'left';
  const fh = "700 104px 'Arial Hebrew', 'Noto Sans Hebrew', Arial, sans-serif", fe = "700 88px Arial, sans-serif", en2 = (en + ' ' + num).trim();
  g.font = fh; g.direction = 'rtl'; const wh = g.measureText(he).width; g.font = fe; g.direction = 'ltr'; const we = g.measureText(en2).width;
  const gap = 70, x0 = Math.max(10, (1024 - wh - gap - we) / 2);
  g.font = fh; g.direction = 'rtl'; g.textAlign = 'right'; g.fillText(he, x0 + wh, 84);
  g.fillRect(x0 + wh + gap / 2 - 4, 40, 8, 84);
  g.font = fe; g.direction = 'ltr'; g.textAlign = 'left'; g.fillText(en2, x0 + wh + gap, 84);
  wornAlpha(g, 1024, 160, o.wear ?? 0.25); }); }
function windowsInst(positions, normals, size, col, parent) { // lit ports as one instanced mesh
  const geo = new THREE.PlaneGeometry(size[0], size[1]); const im = new THREE.InstancedMesh(geo, emissive(0xffffff, 1), positions.length);
  const up = new THREE.Vector3(0, 1, 0), z = new THREE.Vector3(0, 0, 1), m = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color();
  positions.forEach((p, i) => { q.setFromUnitVectors(z, normals[i]); m.compose(p, q, _s.set(1, 1, 1)); im.setMatrixAt(i, m); const k = 0.55 + Math.random() * 0.6; im.setColorAt(i, c.set(col).multiplyScalar(k * 1.6)); });
  im.frustumCulled = false; parent.add(im); return im; }
// a lit bridge: one wide window band showing the deck inside (warm light, frames, consoles, a few of the watch standing at them), plus the glow it throws
let _bridgeTex = null;
function bridgeBand(parent, w, h, pos) {
  _bridgeTex ||= canvasTex(1024, 128, (g, W, H) => { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#fff0c8'); gr.addColorStop(0.55, '#f2c477'); gr.addColorStop(1, '#6a4a22'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    SEED = 41; g.fillStyle = 'rgba(40,26,10,0.55)'; g.fillRect(0, H * 0.72, W, H * 0.28);                                           // console line
    for (let i = 0; i < 46; i++) { g.fillStyle = ['#8fe0ff', '#ff8a5a', '#a8ffb0', '#ffe08a'][i % 4]; g.fillRect(rnd() * W, H * (0.76 + rnd() * 0.16), 5 + rnd() * 9, 4); }   // console lamps
    g.fillStyle = 'rgba(18,14,10,0.9)'; for (let i = 0; i < 9; i++) { const x = 40 + rnd() * (W - 80), s = 0.8 + rnd() * 0.3; g.beginPath(); g.arc(x, H * 0.42, 9 * s, 0, 7); g.fill(); g.fillRect(x - 14 * s, H * 0.5, 28 * s, H * 0.5); }   // the watch
    g.fillStyle = '#0b0d10'; for (let x = 0; x <= W; x += 64) g.fillRect(x - 3, 0, 6, H); g.fillRect(0, 0, W, 7); g.fillRect(0, H - 7, W, 7); });   // frames
  const mat = new THREE.MeshBasicMaterial({ map: _bridgeTex, toneMapped: false }); mat.color.setScalar(1.7);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(...pos); m.rotation.y = Math.PI; parent.add(m);
  glow(0xffd9a0, h * 7, [pos[0], pos[1], pos[2] - h * 0.6], parent, 0.5); return m; }
function loft(secs, n = 3.2, seg = 40) { // smooth hull through super-ellipse sections {z, w, top, bot, y}
  const pos = [], idx = []; const ring = s => { const pts = []; for (let i = 0; i < seg; i++) { const t = i / seg * Math.PI * 2, c = Math.cos(t), sn = Math.sin(t);
    const x = s.w * Math.sign(c) * Math.pow(Math.abs(c), 2 / n), yy = (sn > 0 ? s.top : s.bot) * Math.sign(sn) * Math.pow(Math.abs(sn), 2 / n); pts.push([x, (s.y || 0) + yy, s.z]); } return pts; };
  const rings = secs.map(ring); rings.forEach(r => r.forEach(p => pos.push(...p)));
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + (i + 1) % seg, c = (j + 1) * seg + i, d = (j + 1) * seg + (i + 1) % seg; idx.push(a, c, b, b, c, d); }
  const cap = (j, flip) => { const ci = pos.length / 3; const s = secs[j]; pos.push(0, s.y || 0, s.z); for (let i = 0; i < seg; i++) { const a = j * seg + i, b = j * seg + (i + 1) % seg; flip ? idx.push(ci, b, a) : idx.push(ci, a, b); } };
  cap(0, secs[0].z > secs[1].z); cap(rings.length - 1, !(secs[0].z > secs[1].z));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; }
function latheZ(profile, seg = 32) { // profile of [radius, z] pairs, revolved round the z axis
  const g = new THREE.LatheGeometry(profile.map(([r, z]) => new THREE.Vector2(r, z)), seg); g.rotateX(Math.PI / 2); return g; }
function facetLoft(secs, legacy) { // hard-edged hull through chamfered-rectangle sections {z, w, top, bot, x, y, c}; flat shaded
  // Faces point outward whichever way the sections run. Before 6 Dec 2026 a loft listed nose-to-tail came out inside-out, so from outside you saw through its near wall. 'legacy' keeps that old winding for the player's own hull, whose cockpit view was built around it.
  const desc = secs[0].z > secs[1].z, out = desc || legacy;
  const pos = [], idx = [], N = 8;
  const ring = s => { const c = Math.min(s.c ?? Math.min(s.w, s.top, s.bot) * 0.3, s.w * 0.9, s.top * 0.9, s.bot * 0.9), y = s.y || 0;
    return [[s.w, s.top - c], [s.w - c, s.top], [-s.w + c, s.top], [-s.w, s.top - c], [-s.w, -s.bot + c], [-s.w + c, -s.bot], [s.w - c, -s.bot], [s.w, -s.bot + c]].map(([x, yy]) => [x + (s.x || 0), y + yy, s.z]); };
  secs.map(ring).forEach(r => r.forEach(p => pos.push(...p)));
  for (let j = 0; j < secs.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * N + i, b = j * N + (i + 1) % N, c = (j + 1) * N + i, d = (j + 1) * N + (i + 1) % N; out ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c); }
  const cap = (j, flip) => { const ci = pos.length / 3; pos.push(secs[j].x || 0, secs[j].y || 0, secs[j].z); for (let i = 0; i < N; i++) { const a = j * N + i, b = j * N + (i + 1) % N; flip ? idx.push(ci, b, a) : idx.push(ci, a, b); } };
  legacy ? (cap(0, desc), cap(secs.length - 1, !desc)) : (cap(0, !desc), cap(secs.length - 1, desc));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const f = g.toNonIndexed(); f.computeVertexNormals(); return f; }
function roundLoft(secs, N = 20) { // BM+: a hull through elliptical sections {z, rx, ry, x, y}; same winding rules as facetLoft
  const desc = secs[0].z > secs[1].z, pos = [], idx = [];
  for (const s of secs) for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; pos.push((s.x || 0) + Math.cos(a) * s.rx, (s.y || 0) + Math.sin(a) * (s.ry ?? s.rx), s.z); }
  for (let j = 0; j < secs.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * N + i, b = j * N + (i + 1) % N, c = (j + 1) * N + i, d = (j + 1) * N + (i + 1) % N; desc ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c); }
  const cap = (j, flip) => { const ci = pos.length / 3; pos.push(secs[j].x || 0, secs[j].y || 0, secs[j].z); for (let i = 0; i < N; i++) { const a = j * N + i, b = j * N + (i + 1) % N; flip ? idx.push(ci, b, a) : idx.push(ci, a, b); } };
  cap(0, !desc); cap(secs.length - 1, desc);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const f = g.toNonIndexed(); f.computeVertexNormals(); return f; }
Kit.prototype.addM = function (mat, geo, m) { const g = prep(geo, mat === 'hazard'); g.applyMatrix4(m); (this.parts[mat] ||= []).push(g); return this; };
const _tm = new THREE.Matrix4(), _tq = new THREE.Quaternion(), _te = new THREE.Euler();
function mtx(pos, rot = [0, 0, 0], scl = [1, 1, 1]) { _te.set(rot[0], rot[1], rot[2]); _tq.setFromEuler(_te); return new THREE.Matrix4().compose(new THREE.Vector3(...pos), _tq.clone(), new THREE.Vector3(...scl)); }
