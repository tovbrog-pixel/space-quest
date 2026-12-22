// ---------- build CL: engine trails, shield flashes, wreckage ----------
// Tov, 22 Dec 2026: "What about improving the look of the game?", then "Go-ahead and put it all in cl". Three effects, all pooled at load so a fight allocates nothing big:
//   trails: a thin ribbon behind every fighter within 14 km, blue for ours and amber for raiders, never thinner than about a pixel and a half, so you can see where a fighter has been and which way it turns.
//   shield flashes: a curved patch of cells lights where the shot lands, on your ship too, so you can see which side you are being hit from.
//   wreckage: a killed fighter tumbles on, burning, for two to four seconds, then breaks into pieces that drift and turn.
const FX = { trailN: 22, trailDt: 0.045, crafts: 16, reach: 14000, shellMax: 14, bits: 120, on: true, tr: new Map(), t: 0, hulks: [], shells: [], bit: [], next: 0 };
{ const V = FX.crafts * FX.trailN * 2, g = new THREE.BufferGeometry(); FX.pos = new Float32Array(V * 3); FX.col = new Float32Array(V * 3); g.setAttribute('position', new THREE.BufferAttribute(FX.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(FX.col, 3).setUsage(THREE.DynamicDrawUsage));
  const ix = []; for (let c = 0; c < FX.crafts; c++) for (let i = 0; i < FX.trailN - 1; i++) { const a = (c * FX.trailN + i) * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(ix);
  FX.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); FX.mesh.frustumCulled = false; FX.mesh.renderOrder = 2; scene.add(FX.mesh);   /* in the scene, whose origin is your ship: small numbers, so no jitter far from Shilo */
  // shield shell: a sphere that shows only a patch of hexagon-like cells round the point of impact, spreading and fading
  const sg = new THREE.SphereGeometry(1, 32, 20); FX.shellMat = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uD: { value: new THREE.Vector3(0, 0, 1) }, uK: { value: 0 }, uC: { value: new THREE.Color(0x6fc8ff) }, uW: { value: 0.5 } },
    vertexShader: LOGV + 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);\n#include <logdepthbuf_vertex>\n}',
    fragmentShader: LOGF + `varying vec3 vP; uniform vec3 uD; uniform float uK; uniform vec3 uC; uniform float uW; void main(){
      #include <logdepthbuf_fragment>
      vec3 p = normalize(vP), t = normalize(cross(uD, vec3(0.31,0.89,0.33))), b = cross(uD, t); float c = dot(p, uD), a = acos(clamp(c, -1.0, 1.0)); if (a > uW*2.2) discard;
      vec2 q = vec2(dot(p,t), dot(p,b))*9.0; vec2 r = vec2(1.0,1.732), h = r*0.5, u = mod(q,r)-h, w = mod(q-h,r)-h; vec2 g = dot(u,u) < dot(w,w) ? u : w; g = abs(g); float e = max(dot(g, normalize(r)), g.x), cell = smoothstep(0.36,0.5,e);
      float ring = exp(-pow((a - uW*(1.0-uK)*1.7)/(uW*0.28), 2.0)), core = exp(-a*a/(uW*uW*0.35)); float k = (ring*0.55 + core*uK)*(0.25 + 1.1*cell)*uK; gl_FragColor = vec4(uC*k*2.2, 1.0); }` });
  for (let i = 0; i < FX.shellMax; i++) { const m = new THREE.Mesh(sg, FX.shellMat()); m.visible = false; m.frustumCulled = false; m.renderOrder = 3; scene.add(m); FX.shells.push({ m, t: 9, life: 0.45, src: null, off: new THREE.Vector3() }); }
  // wreckage: torn plates, spars and a broken engine drum, drawn as two instanced sets in the raiders' rust and our gunmetal
  const plate = plan([[-1.2, -0.9], [0.3, -1.3], [1.4, -0.2], [0.8, 0.9], [-0.5, 0.6], [-1.0, 1.1]], 0.14, 0.03), spar = mergeGeos([bbox(0.22, 0.22, 3.4, 0.04), bbox(0.9, 0.12, 0.5, 0.03).translate(0.3, 0, 1.1), bbox(0.5, 0.5, 0.3, 0.05).translate(0, 0, -1.4)].map(g => prep(g, false)));
  FX.im = {}; for (const [k, mat] of [['mid', M.orev], ['isr', M.gun]]) { const G = [plate, spar].map(g => { const m = new THREE.InstancedMesh(g, mat, FX.bits / 2); m.count = 0; m.frustumCulled = false; scene.add(m); return m; }); FX.im[k] = G; }
  FX.ring = canvasTex(128, 128, (c, w) => { const r = c.createRadialGradient(w / 2, w / 2, w * 0.3, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(255,180,110,0)'); r.addColorStop(0.7, 'rgba(255,190,120,0.35)'); r.addColorStop(0.86, 'rgba(255,240,215,0.9)'); r.addColorStop(1, 'rgba(255,180,110,0)'); c.fillStyle = r; c.fillRect(0, 0, w, w); }); }
const _fx1 = new THREE.Vector3(), _fx2 = new THREE.Vector3(), _fx3 = new THREE.Vector3(), _fxq = new THREE.Quaternion(), _fxm = new THREE.Matrix4(), _fxs = new THREE.Vector3();
function fxShell(src, at, r, col, w = 0.55, life = 0.45) { let s = FX.shells[0]; for (const x of FX.shells) if (x.t >= x.life) { s = x; break; } else if (x.t > s.t) s = x;
  const c = src.isPlayer ? S.pos : src.obj.position, d = _fx1.copy(at).sub(c); if (d.lengthSq() < 1e-4) d.set(0, 0, 1); d.normalize(); const big = r > 60; s.src = src; s.t = 0; s.life = life; const R = big ? 45 : r;
  s.off.copy(at).sub(c).addScaledVector(d, -R); if (!big) s.off.set(0, 0, 0); s.m.material.uniforms.uD.value.copy(d); s.m.material.uniforms.uC.value.set(col); s.m.material.uniforms.uW.value = w; s.m.scale.setScalar(R); s.m.visible = true; }
// one trail: a ring of past engine positions in world metres, newest first when drawn
function fxTrails(dt) { FX.t += dt; const step = FX.t >= FX.trailDt; if (step) FX.t %= FX.trailDt; let c = 0; const seen = new Set();
  for (const e of ENTS) { if (c >= FX.crafts) break; if (e.kind !== 'fighter' || e.dead || e.gone || e.down || e.bay || !e.obj.visible || !e.obj.userData.glows || !e.obj.userData.glows.length || S.docked) continue; const P = e.obj.position, dist = P.distanceTo(S.pos); if (dist > FX.reach) continue; seen.add(e);
    let T = FX.tr.get(e); if (!T) FX.tr.set(e, T = { p: [], n: 0 }); const g = e.obj.userData.glows[0].position, tail = _fx1.set(0, g.y * 0.5, g.z).applyQuaternion(e.obj.quaternion).add(P);
    if (T.p.length && T.p[0].distanceTo(tail) > 900) T.p.length = 0;   /* a jump (respawn, launch): start afresh */
    if (step || !T.p.length) { const v = T.p.length >= FX.trailN ? T.p.pop() : new THREE.Vector3(); T.p.unshift(v.copy(tail)); } else T.p[0].copy(tail);
    const mid = e.fac === 'mid', hot = clamp((e.spd - 60) / 200, 0.12, 1), n = FX.trailN; let j = c * n * 6;
    for (let i = 0; i < n; i++) { const a = T.p[Math.min(i, T.p.length - 1)], b = T.p[Math.min(i + 1, T.p.length - 1)], z = T.p[Math.max(0, Math.min(i, T.p.length) - 1)]; _fx2.copy(z).sub(b); _fx3.copy(a).sub(S.pos); const d = _fx3.length(); _fx2.cross(_fx3); const l = _fx2.length(), f = 1 - i / (n - 1);
      const w = Math.max(0.55 * f + 0.05, d * 0.0009 * (0.4 + 0.6 * f)); if (l > 1e-6) _fx2.multiplyScalar(w / l); else _fx2.set(0, 0, 0); const k = 0.26 * f * f * hot * (d < 60 ? d / 60 : 1) * (0.55 + 0.45 * clamp(1 - d / FX.reach, 0, 1)) * (i === 0 ? 0.7 : 1);
      for (const s of [-1, 1]) { FX.pos[j] = _fx3.x + s * _fx2.x; FX.pos[j + 1] = _fx3.y + s * _fx2.y; FX.pos[j + 2] = _fx3.z + s * _fx2.z; FX.col[j] = k * (mid ? 1.5 : 0.35); FX.col[j + 1] = k * (mid ? 0.62 : 0.85); FX.col[j + 2] = k * (mid ? 0.2 : 1.6); j += 3; } }
    c++; }
  for (const k of FX.tr.keys()) if (!seen.has(k)) FX.tr.delete(k);
  const G = FX.mesh.geometry; G.setDrawRange(0, c * (FX.trailN - 1) * 6); FX.mesh.visible = c > 0; if (c) { G.attributes.position.needsUpdate = true; G.attributes.color.needsUpdate = true; } }
function fxBits(p, vel, r, fac, n) { for (let i = 0; i < n; i++) { const b = { fac: fac === 'mid' ? 'mid' : 'isr', g: i % 2, p: p.clone(), v: vel.clone().multiplyScalar(0.8), q: new THREE.Quaternion().random(), ax: new THREE.Vector3().randomDirection(), w: 0.8 + Math.random() * 5, s: (0.35 + Math.random() * 0.75) * clamp(r / 8, 0.8, 4), t: 0, life: 9 + Math.random() * 7, hot: Math.random() < 0.35 };
    b.v.addScaledVector(_fx1.randomDirection(), (6 + Math.random() * 26) * clamp(r / 8, 1, 2)); if (FX.bit.length >= FX.bits) FX.bit.shift(); FX.bit.push(b); } }
function fxBlast(p, r, ring = true) { flash(p, r * 7, 0xffa050, 0.9); flash(p, r * 3, 0xffffff, 0.3); spark(p, 46, r * 6, 0xff8a3a, 1.6); if (!ring) return;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: FX.ring, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false })); s.position.copy(p); s.scale.setScalar(r); world.add(s); flashes.push({ s, t: 0, life: 0.8, size: r * 16 }); }
// the dead fighter's own hull, meshes only: no lights, glows or links back to the ship (three.js cannot copy an object whose notes point back at itself)
function fxHulk(src) { const o = new THREE.Group(); src.updateMatrixWorld(true); const inv = src.matrixWorld.clone().invert();
  const walk = x => { if (x !== src && !x.visible) return; if (x.isMesh && !x.isInstancedMesh && x.material !== undefined && !(x.material.toneMapped === false)) { const m = new THREE.Mesh(x.geometry, x.material); m.matrixAutoUpdate = false; m.matrix.multiplyMatrices(inv, x.matrixWorld); o.add(m); } x.children.forEach(walk); };
  walk(src); o.position.copy(src.position); o.quaternion.copy(src.quaternion); return o; }
function fxKill(e) { const p = e.obj.position; if (e.kind !== 'fighter') { fxBits(p, e.vel || _fx2.set(0, 0, 0), Math.min(e.r || 10, 40), e.fac, 14); return; }
  if (FX.hulks.length > 5 || p.distanceTo(S.pos) > 9000) { fxBits(p, e.vel, e.r, e.fac, 6); return; }
  const o = fxHulk(e.obj); world.add(o);
  FX.hulks.push({ o, v: e.vel.clone(), ax: new THREE.Vector3().randomDirection(), w: 1.5 + Math.random() * 3, t: 0, end: 1.6 + Math.random() * 2.2, r: e.r, fac: e.fac, f: 0 }); }
function fxTick(dt) { if (!FX.on) return; fxTrails(dt);
  for (const s of FX.shells) { if (s.t >= s.life) { s.m.visible = false; continue; } s.t += dt; const gone = !s.src.isPlayer && s.src.dead; s.m.position.copy(s.src.isPlayer ? S.pos : s.src.obj.position).add(s.off).sub(S.pos); s.m.material.uniforms.uK.value = gone ? 0 : Math.max(0, 1 - s.t / s.life); }
  for (let i = FX.hulks.length - 1; i >= 0; i--) { const h = FX.hulks[i]; h.t += dt; h.o.position.addScaledVector(h.v, dt); h.o.quaternion.premultiply(_fxq.setFromAxisAngle(h.ax, h.w * dt)); h.f -= dt;
    if (h.f <= 0) { h.f = 0.07; _fx1.randomDirection().multiplyScalar(h.r * 0.35).add(h.o.position); spark(_fx1, 3, 9, 0xff7a2a, 0.9); if (Math.random() < 0.3) flash(_fx1.clone(), h.r * 1.1, 0xff8a3a, 0.35); }
    if (h.t >= h.end) { world.remove(h.o); FX.hulks.splice(i, 1); const p = h.o.position.clone(); fxBlast(p, h.r * 0.9); fxBits(p, h.v, h.r, h.fac, 10); if (typeof sound !== 'undefined') sound.cue('boom', p); } }
  const N = { mid: [0, 0], isr: [0, 0] }; for (let i = FX.bit.length - 1; i >= 0; i--) { const b = FX.bit[i]; b.t += dt; if (b.t > b.life || b.p.distanceTo(S.pos) > 12000) { FX.bit.splice(i, 1); continue; }
    b.p.addScaledVector(b.v, dt); b.q.premultiply(_fxq.setFromAxisAngle(b.ax, b.w * dt)); const j = N[b.fac][b.g]; if (j >= FX.bits / 2) continue; N[b.fac][b.g]++; const k = b.s * Math.min(1, (b.life - b.t) / 1.5);
    FX.im[b.fac][b.g].setMatrixAt(j, _fxm.compose(_fx1.copy(b.p).sub(S.pos), b.q, _fxs.setScalar(Math.max(k, 0.001)))); if (b.hot && b.t < 3 && Math.random() < dt * 14) spark(b.p, 1, 3, 0xff6a22, 1.1); }
  for (const f of ['mid', 'isr']) for (const g of [0, 1]) { const m = FX.im[f][g]; if (m.count || N[f][g]) m.instanceMatrix.needsUpdate = true; m.count = N[f][g]; m.visible = m.count > 0; } }
{ const f = hurt; hurt = function (e, dmg, by, at) { const s0 = e.sh || 0, r = f.apply(this, arguments); if (at && s0 - (e.sh || 0) > 0.5 && !e.dead && e.obj.visible && at.distanceTo(S.pos) < 9000) fxShell(e, at, e.kind === 'fighter' ? 9.5 : (e.r || 20) * 1.1, e.fac === 'mid' ? 0xff9a5a : 0x6fc8ff); return r; }; }
{ const f = playerHurt; playerHurt = function (dmg, at) { const s0 = S.shield, r = f.apply(this, arguments); if (at && S.shield < s0 && !S.dead) fxShell(PLAYER, at, 9, 0x6fc8ff, 0.42, 0.35); return r; }; }
{ const f = kill; kill = function (e, by) { const was = !e.dead && e.obj.visible, r = f.apply(this, arguments); if (was) guard('wreckage', fxKill, e); return r; }; }
{ const f = updateWar; updateWar = function (dt) { f(dt); guard('effects', fxTick, dt); }; }
window.__fx = FX;
