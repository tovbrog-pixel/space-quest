// ---------- BS: the rings you can fly through. Tov 13 Dec: "I was never able to fly through the rings": the ring was a flat painted disc with nothing in it.
// Near the ring plane a field of rocks now builds round you, cell by cell, from a hash of the cell, so the same rocks sit in the same place every time.
// The ring turns through Shilo's frame at about 300 m/s (Shilo's orbit), so inside the ring layer your ship rides with the ring, the way it rides with the moon.
// Rocks are solid: a strike costs shield and armour by closing speed (crash() in 11_sim.js). Numbers are first pass.
const RING = { C: 200, H: 300, R: 2000, MAX: 2400, cell: '', rocks: [], carry: 0, h: 1e9, r: 0, dens: 0, prevAng: null, warnT: 0, hitT: 0, n: 0 };
// BZ (Tov, BY flight: "ring rocks look jagged, smooth them"): the rock was a 80-face ball with every corner of every face pushed its own random way, so faces tore apart
// into shards. It is now a 320-face ball shaped by one smooth lump function, with smooth shading: a worn potato. Size and the strike radius are unchanged.
{ const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, nrm = g.attributes.normal, S3 = Math.sin;
  const lump = v => 0.86 + 0.15 * S3(3.1 * v.x + 1.3) * S3(2.7 * v.y + 0.4) + 0.11 * S3(4.3 * v.z + 2.1) * S3(3.7 * v.x) + 0.05 * S3(7 * v.y + 5 * v.z), at = (v, o) => { const k = lump(v); return o.set(v.x * k, v.y * k * 0.8, v.z * k); };
  const v = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); t1.set(v.y, -v.x, 0); if (t1.lengthSq() < 0.01) t1.set(0, v.z, -v.y); t1.normalize(); t2.crossVectors(v, t1);
    at(v, a); at(b.copy(v).addScaledVector(t1, 0.02).normalize(), b); at(c.copy(v).addScaledVector(t2, 0.02).normalize(), c); b.sub(a); c.sub(a); b.cross(c).normalize(); if (b.dot(v) < 0) b.negate();
    p.setXYZ(i, a.x, a.y, a.z); nrm.setXYZ(i, b.x, b.y, b.z); }
  RING.mesh = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: 0x8c8274, roughness: 0.95, metalness: 0 }), RING.MAX);
  RING.mesh.count = 0; RING.mesh.frustumCulled = false;   /* stays visible at count 0, so the shader warm-up compiles it before the flight */ world.add(RING.mesh); }
const _rq = new THREE.Quaternion(), _rqi = new THREE.Quaternion(), _rl = new THREE.Vector3(), _rv = new THREE.Vector3(), _rm = new THREE.Matrix4(), _rs = new THREE.Vector3(), _rr = new THREE.Quaternion(), _re = new THREE.Euler();
const rHash = (a, b, c, s) => { let h = (a * 374761393 + b * 668265263 + c * 2147483647 + s * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
// how thick the ring is at a radius from Yerushalayim's centre, 0 to 1: the same bands and gaps the painted ring shows
function ringDens(r) { const t = (r - RING_IN) / (RING_OUT - RING_IN); if (t < 0 || t > 1) return 0; const ss = THREE.MathUtils.smoothstep;
  const gap = Math.max(0, 1 - Math.abs(t - 0.58) / 0.012) + Math.max(0, 1 - Math.abs(t - 0.81) / 0.02) * 0.8;
  return clamp(ss(t, 0, 0.05) * (1 - ss(t, 0.9, 1)) * (1 - gap) * (0.6 + 0.4 * Math.sin(t * 57) * Math.sin(t * 13)), 0, 1); }
function ringBuild(ci, cj, ck) { const C = RING.C, n = Math.ceil(RING.R / C); RING.rocks.length = 0; let k = 0;
  for (let i = ci - n; i <= ci + n; i++) for (let j = cj - n; j <= cj + n; j++) { if ((i - ci) * (i - ci) + (j - cj) * (j - cj) > n * n) continue;
    const dens = ringDens(Math.hypot((i + 0.5) * C, (j + 0.5) * C)); if (dens <= 0) continue;
    for (let l = -Math.ceil(RING.H / C); l < Math.ceil(RING.H / C); l++) { const cnt = Math.floor(rHash(i, j, l, 1) * dens * 2.4); 
      for (let m = 0; m < cnt && k < RING.MAX; m++) { const big = rHash(i, j, l, 10 + m) < 0.06, r = big ? 25 + rHash(i, j, l, 20 + m) * 35 : 2 + Math.pow(rHash(i, j, l, 30 + m), 2) * 12;
        const x = (i + rHash(i, j, l, 40 + m)) * C, y = (j + rHash(i, j, l, 50 + m)) * C, z = (l + rHash(i, j, l, 60 + m)) * C * (RING.H / (Math.ceil(RING.H / C) * C)); if (Math.abs(z) > RING.H) continue;
        _rr.setFromEuler(_re.set(rHash(i, j, l, 70 + m) * 6.3, rHash(i, j, l, 80 + m) * 6.3, rHash(i, j, l, 90 + m) * 6.3)); _rs.set(r, r * (0.7 + 0.5 * rHash(i, j, l, 99 + m)), r);
        RING.rocks.push({ p: new THREE.Vector3(x, y, z), r }); RING.mesh.setMatrixAt(k++, _rm.compose(_rl.set(x, y, z), _rr, _rs)); } } }
  RING.mesh.count = k; RING.mesh.instanceMatrix.needsUpdate = true; RING.n = k; }
function updateRings(dt) {
  _rq.copy(ring.quaternion); _rqi.copy(_rq).invert(); _rl.copy(S.pos).sub(PC).applyQuaternion(_rqi);   // you, in the ring's own frame (z along Yerushalayim's pole)
  RING.h = _rl.z; RING.r = Math.hypot(_rl.x, _rl.y); RING.dens = ringDens(RING.r);
  // ride with the ring inside its layer: turn your position, heading and velocity about Shilo's orbit pole by the angle the ring turned this frame
  const band = THREE.MathUtils.smoothstep(RING.r, RING_IN - 4000, RING_IN) * (1 - THREE.MathUtils.smoothstep(RING.r, RING_OUT, RING_OUT + 4000));
  RING.carry = band * (1 - THREE.MathUtils.smoothstep(Math.abs(RING.h), 3000, 8000));
  if (RING.prevAng !== null && RING.carry > 0 && !S.docked) { const da = (ORB.ang - RING.prevAng) * RING.carry; if (da) { _rr.setFromAxisAngle(ORB.N, da);
    S.pos.sub(PC).applyQuaternion(_rr).add(PC); S.vel.applyQuaternion(_rr); S.q.premultiply(_rr); } }
  RING.prevAng = ORB.ang;
  const near = band > 0 && Math.abs(RING.h) < RING.H + RING.R;
  if (!near) { if (RING.cell) { RING.cell = ''; RING.mesh.count = 0; RING.rocks.length = 0; RING.n = 0; } return; }
  RING.mesh.position.copy(PC); RING.mesh.quaternion.copy(_rq);
  _rl.copy(S.pos).sub(PC).applyQuaternion(_rqi); const ci = Math.floor(_rl.x / RING.C), cj = Math.floor(_rl.y / RING.C), key = ci + ',' + cj;
  if (key !== RING.cell) { RING.cell = key; ringBuild(ci, cj, 0); }
  if (S.docked || S.dead) return;
  // strikes: you are a ball of 6 m; a rock pushes you out along the line between you, and hurts by closing speed
  for (const k of RING.rocks) { const d = _rv.copy(_rl).sub(k.p), dd = d.length(), R = k.r + 6; if (dd >= R || dd < 0.01) continue;
    d.divideScalar(dd).applyQuaternion(_rq); S.pos.addScaledVector(d, R - dd); const vn = S.vel.dot(d);
    if (vn < 0) { S.vel.addScaledVector(d, -vn * 1.5); S.spd = S.vel.length(); if (vn < -3 && clockT - RING.hitT > 0.5) { RING.hitT = clockT; crash(-vn, S.pos.clone().addScaledVector(d, -6), clamp(k.r / 15, 0.3, 2), 'a ring rock'); sound.cue('bump'); log('ring rock strike: ' + Math.round(-vn) + ' m/s, rock ' + Math.round(k.r) + ' m'); } }
    _rl.copy(S.pos).sub(PC).applyQuaternion(_rqi); }
  if (RING.dens > 0.2 && Math.abs(RING.h) < RING.H + 200 && S.vel.length() > 400 && clockT - RING.warnT > 8) { RING.warnT = clockT; say('Ring debris. Slow down.'); }
}
// log lines for the debrief: when Shilo's sun sets and rises, when you go into and out of Yerushalayim's shadow, the rings and the moon's ride-along zone
const SKY = { night: null, shade: null, ring: null, moon: null };
function skyLog() { const per = ORB.per / 60; if (per > 0) { const m = ((ORB.t / 60) % per + per) % per, n = m >= ORB.inM && m < ORB.outM; if (SKY.night !== null && n !== SKY.night) log('SKY ' + (n ? 'sunset' : 'sunrise') + ' at Shilo'); SKY.night = n; }
  const sh = ORB.lit < 0.5; if (SKY.shade !== null && sh !== SKY.shade) log('SKY you ' + (sh ? 'entered' : 'left') + ' Yerushalayim\'s shadow, ' + (S.pos.distanceTo(BAY.c) / 1000).toFixed(0) + ' km from Shilo'); SKY.shade = sh;
  const rg = RING.n > 0 && Math.abs(RING.h) < RING.H + 500; if (SKY.ring !== null && rg !== SKY.ring) log('SKY you ' + (rg ? 'entered' : 'left') + ' the ring rocks at ' + (RING.r / 1000).toFixed(0) + ' km from Yerushalayim, ' + RING.n + ' rocks round you, ' + Math.round(S.vel.length()) + ' m/s'); SKY.ring = rg;
  const mo = ORB.carry > 0.5; if (SKY.moon !== null && mo !== SKY.moon) log('SKY you ' + (mo ? 'are riding with the moon' : 'left the moon\'s ride-along zone') + ', ' + Math.round(ORB.moonD / 1000) + ' km off its surface'); SKY.moon = mo; }
