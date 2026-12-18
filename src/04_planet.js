// ---------- Gilad: planet, atmosphere, rings, moon. Game scale: 240 km across, station in orbit 80 km up ----------
progress(0.45, 'Spinning up Gilad...');
await nextFrame();
const PR = 120000;                                                 // planet radius, m
const toPlanet = new THREE.Vector3(0.12, -0.45, -0.88).normalize();
const PC = toPlanet.clone().multiplyScalar(200000);                // planet centre in world metres (station at origin)
const AXIS = toPlanet.clone().negate().add(new THREE.Vector3(0, 0.6, -0.4)).normalize();
const RING_IN = 215000, RING_OUT = 340000;   // BS: Shilo's inclined orbit crosses the ring plane at 200 km, so the rings start outside it
const RING_GLSL = `float ringA(float r){ float t = (r - ${RING_IN}.0) / (${RING_OUT - RING_IN}.0); if (t < 0.0 || t > 1.0) return 0.0;
  float b = 0.45 + 0.55*vnoise(vec3(t*9.0, 0.5, 0.5)) * (0.7 + 0.3*vnoise(vec3(t*38.0, 2.0, 1.0)));
  float gap = smoothstep(0.012,0.0,abs(t-0.58)) + smoothstep(0.02,0.0,abs(t-0.81))*0.8;
  return clamp(b*0.75*(1.0-gap)*smoothstep(0.0,0.05,t)*smoothstep(1.0,0.9,t), 0.0, 0.92); }`;
const LOGV = '#include <common>\n#include <logdepthbuf_pars_vertex>\n', LOGF = '#include <logdepthbuf_pars_fragment>\n';
const planetMat = new THREE.ShaderMaterial({
  uniforms: { uSun: { value: SUN }, uAxis: { value: AXIS }, uC: { value: new THREE.Vector3() }, uT: { value: 0 } },
  vertexShader: LOGV + `varying vec3 vW; varying vec3 vN; varying vec3 vO;
    void main(){ vO = normalize(position); vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal);
      gl_Position = projectionMatrix*viewMatrix*w;
      #include <logdepthbuf_vertex>
    }`,
  fragmentShader: LOGF + NOISE_GLSL + RING_GLSL + `varying vec3 vW; varying vec3 vN; varying vec3 vO; uniform vec3 uSun; uniform vec3 uAxis; uniform vec3 uC; uniform float uT;
    void main(){
      #include <logdepthbuf_fragment>
      vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
      float h = fbm(vO*3.1) + 0.5*fbm(vO*11.0+4.0) - 0.42;
      float land = smoothstep(0.30, 0.37, h + (fbm(vO*90.0)-0.5)*0.03);
      float lat = abs(vO.y);
      vec3 sea = mix(vec3(0.004,0.014,0.03), vec3(0.012,0.04,0.06), smoothstep(0.2,0.3,h));
      float rough = fbm(vO*40.0+2.0);
      vec3 ground = mix(vec3(0.16,0.13,0.08), vec3(0.07,0.09,0.05), smoothstep(0.4,0.65,fbm(vO*7.0+9.0)));
      ground = mix(ground, vec3(0.24,0.21,0.16), smoothstep(0.45,0.8,h + (rough-0.5)*0.2)) * (0.7+0.6*rough);
      ground = mix(ground, vec3(0.05,0.07,0.035), smoothstep(0.55,0.75,fbm(vO*25.0+3.0))*0.6);
      ground = mix(ground, vec3(0.8,0.82,0.85), smoothstep(0.82,0.9,lat));
      vec3 alb = mix(sea, ground, land);
      vec3 cp = vO*4.0 + vec3(uT*0.002, 0.0, 0.0);
      float cl = smoothstep(0.5, 0.85, fbm(cp + vec3(fbm(cp*2.0), fbm(cp*2.3+5.0), 0.0)*0.9)) * 0.8 * (0.6 + 0.4*fbm(cp*6.0));
      float ndl = dot(n, uSun), lit = smoothstep(-0.05, 0.25, ndl);
      // ring shadow on the planet: march toward the sun to the ring plane
      vec3 p = vW - uC; float dn = dot(uSun, uAxis); float rs = 1.0;
      if (abs(dn) > 1e-3) { float t = -dot(p, uAxis)/dn; if (t > 0.0) rs = 1.0 - ringA(length(p + uSun*t))*0.85; }
      vec3 col = alb*(1.0-cl) + vec3(0.6,0.61,0.63)*cl; col *= 1.0 - 0.35*smoothstep(0.5,0.8,fbm(cp*1.02+vec3(0.02,0.0,0.0)))*(1.0-cl);
      float spec = pow(max(dot(reflect(-uSun, n), v), 0.0), 60.0)*(1.0-land)*(1.0-cl)*0.6;
      col = col*max(ndl,0.0)*1.25*rs + spec*rs*lit;
      float night = (1.0 - smoothstep(-0.15, 0.05, ndl));
      float city = land*(1.0-cl)*smoothstep(0.62,0.78, fbm(vO*60.0))*smoothstep(0.35,0.5,h);
      col += vec3(1.0,0.72,0.35)*city*night*0.9;
      col = mix(col, vec3(0.07,0.12,0.22)*max(ndl+0.2,0.0), 0.18);
      float fr = pow(1.0 - max(dot(n, v), 0.0), 3.0);
      col += vec3(0.22,0.42,0.8)*fr*smoothstep(-0.25,0.35,ndl)*0.5;
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
const planet = new THREE.Mesh(new THREE.SphereGeometry(PR, 256, 128), planetMat); planet.position.copy(PC); world.add(planet);
const atmo = new THREE.Mesh(new THREE.SphereGeometry(PR * 1.03, 128, 64), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide,
  uniforms: { uSun: { value: SUN } },
  vertexShader: LOGV + 'varying vec3 vW; varying vec3 vN; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*w;\n#include <logdepthbuf_vertex>\n}',
  fragmentShader: LOGF + `varying vec3 vW; varying vec3 vN; uniform vec3 uSun; void main(){
    #include <logdepthbuf_fragment>
    vec3 n = normalize(vN), v = normalize(cameraPosition - vW); float f = 1.0 - max(dot(n, v), 0.0);
    float glow = pow(f, 3.5) * smoothstep(-0.3, 0.4, dot(n, uSun)); gl_FragColor = vec4(vec3(0.30,0.52,0.95)*glow*0.65, 1.0); }` }));
atmo.position.copy(PC); world.add(atmo);
const ringGeo = new THREE.RingGeometry(RING_IN, RING_OUT, 512, 1);
const ring = new THREE.Mesh(ringGeo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide,
  uniforms: { uSun: { value: SUN }, uC: { value: new THREE.Vector3() } },
  vertexShader: LOGV + 'varying vec3 vW; varying float vR; void main(){ vR = length(position.xy); vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w;\n#include <logdepthbuf_vertex>\n}',
  fragmentShader: LOGF + NOISE_GLSL + RING_GLSL + `varying vec3 vW; varying float vR; uniform vec3 uSun; uniform vec3 uC; void main(){
    #include <logdepthbuf_fragment>
    float a = ringA(vR) * smoothstep(1500.0, 20000.0, length(vW - cameraPosition)); if (a < 0.01) discard;   // BS: the painted disc thins out round you; inside the ring the rock field carries the look
    vec3 p = vW - uC; float b = dot(p, uSun); vec3 q = p - uSun*b; float sh = (b < 0.0 && length(q) < ${PR}.0) ? 0.22 : 1.0;
    float grain = 0.8 + 0.4*vnoise(vec3(vR*0.002, 0.0, 0.0));
    vec3 col = mix(vec3(0.42,0.37,0.30), vec3(0.58,0.53,0.46), vnoise(vec3(vR*0.00012, 1.0, 2.0)))*grain*sh*0.9;
    gl_FragColor = vec4(col, a*0.6);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` }));
ring.position.copy(PC); ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), AXIS); world.add(ring);
// BS: the moon is a place you fly to now, so its surface carries detail down to a few hundred metres: maria, craters with bright rims, and shading from the slope
const moon = new THREE.Mesh(new THREE.SphereGeometry(22000, 192, 96), new THREE.ShaderMaterial({ uniforms: { uSun: { value: SUN } },
  vertexShader: LOGV + 'varying vec3 vO; varying vec3 vN; varying vec3 vW; void main(){ vO = normalize(position); vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w;\n#include <logdepthbuf_vertex>\n}',
  fragmentShader: LOGF + NOISE_GLSL + `varying vec3 vO; varying vec3 vN; varying vec3 vW; uniform vec3 uSun;
  float crat(vec3 p){ vec3 i = floor(p), f = fract(p); float h = 0.0; for (int k = 0; k < 8; k++) { vec3 o = vec3(float(k&1), float((k>>1)&1), float((k>>2)&1));
      vec3 c = o + vec3(hash3(i+o), hash3(i+o+7.1), hash3(i+o+3.3)); float r = 0.18 + 0.3*hash3(i+o+1.9); float d = length(f - c) / r;
      h += (d < 1.0 ? (d*d - 1.0)*0.6 : 0.0) + smoothstep(1.3, 1.0, d)*smoothstep(0.8, 1.0, d)*0.35; } return h; }
  // CA (BZ flight, 17 Dec: 19 to 20 frames a second at the moon with the graphics card at 25 to 28 ms and only 162 draws): the height was worked out three times a pixel
  // to get the slope. It is now worked out once and the slope comes from the neighbouring pixels (screen derivatives); the night side is skipped.
  float hgt(vec3 o, float lod, out float c31){ c31 = crat(o*31.0); float h = fbm(o*5.0)*0.6 + crat(o*9.0)*0.35 + c31*0.18;
    if (lod > 0.01) h += lod*(crat(o*110.0)*0.07 + crat(o*380.0)*0.03 + vnoise(o*900.0)*0.02); return h; }
  void main(){
    #include <logdepthbuf_fragment>
    vec3 n0 = normalize(vN); float day = dot(n0, uSun);
    float dist = length(cameraPosition - vW), lod = 1.0 - smoothstep(30000.0, 90000.0, dist);
    float c31, h0 = hgt(vO, lod, c31);
    vec3 dpx = dFdx(vO), dpy = dFdy(vO); float dhx = dFdx(h0), dhy = dFdy(h0);
    if (day < -0.08) { gl_FragColor = vec4(vec3(0.0035), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
      return; }
    vec3 r1 = cross(dpy, vO), r2 = cross(vO, dpx); float det = dot(dpx, r1);
    vec3 g = abs(det) > 1e-14 ? (dhx*r1 + dhy*r2) / det : vec3(0.0); float gl = length(g); if (gl > 60.0) g *= 60.0 / gl;
    vec3 n = normalize(n0 - g * 0.012);
    float mare = smoothstep(0.52, 0.6, fbm(vO*2.2 + 5.0)); vec3 alb = mix(vec3(0.46,0.44,0.41), vec3(0.24,0.235,0.23), mare) * (0.8 + 0.35*fbm(vO*40.0));
    alb += vec3(0.08) * smoothstep(0.1, 0.3, c31);
    float l = max(dot(n, uSun), 0.0) * smoothstep(-0.05, 0.1, day);
    gl_FragColor = vec4(alb*l*1.6 + alb*0.012, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` }));
const MOON_R = 22000, MOON0 = new THREE.Vector3(-420000, 160000, -260000);   // moon offset from Gilad's centre at orbit time 0
moon.position.copy(PC).add(MOON0); world.add(moon);
const qPlanet = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), AXIS), qSpin = new THREE.Quaternion(), _pc = new THREE.Vector3();
// ---------- BS: orbits. Shilo, her fleet and everything built round her ride one orbit of Gilad, so the game keeps Shilo's frame fixed:
// Gilad's centre stays put below, and whatever does not share the orbit (the sun, the stars, the rings' tilt, Gilad's surface, the moon) turns round
// Gilad's centre once per Shilo orbit. Everything follows from the orbit clock ORB.t, so a replay with the same flight clock sees the same sky.
// Periods are game scale, first pass: Shilo 90 min, the moon 8 h, Gilad's day about 4.4 h. ?orbit=<min> sets Shilo's period (0 stops all motion), ?orbitat=<min> starts part way round.
const ORB = { per: (Q.has('orbit') ? +Q.get('orbit') : 90) * 60, at: (+Q.get('orbitat') || 0) * 60, moonPer: 8 * 3600, spin: 0.0004, t: 0, ang: 0, lit: 1, carry: 0, moonD: 1e9, prevMoon: null, warnT: 0 };
ORB.SUN0 = SUN.clone();
ORB.N = toPlanet.clone().negate().cross(ORB.SUN0).normalize();     // orbit pole: the orbit plane holds Shilo and the sun, so Shilo passes behind Gilad each orbit
ORB.NM = AXIS.clone().addScaledVector(MOON0.clone().normalize(), -AXIS.dot(MOON0.clone().normalize())).normalize();   // the moon orbits close to Gilad's equator, through its old spot
ORB.R = new THREE.Quaternion(); ORB.Ri = new THREE.Quaternion(); ORB.qM = new THREE.Quaternion(); ORB.ringQ0 = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), AXIS);
ORB.axis = AXIS.clone(); ORB.moon = new THREE.Vector3(); ORB.e = new THREE.Euler();
// where the moon's centre is at orbit time t, in Shilo's frame
function moonAt(t, out) { const w = ORB.per > 0 ? 2 * Math.PI / ORB.per : 0, wm = ORB.per > 0 ? 2 * Math.PI / ORB.moonPer : 0;
  ORB.qM.setFromAxisAngle(ORB.NM, wm * t); const r = _mq.setFromAxisAngle(ORB.N, w * t);
  return out.copy(MOON0).applyQuaternion(ORB.qM).applyQuaternion(r).add(PC); }
const _mq = new THREE.Quaternion(), _mv = new THREE.Vector3(), _mn = new THREE.Vector3();
// 1 in full sun, 0 in Gilad's shadow, between in the penumbra; a point in Shilo's frame
function sunLitAt(p) { _mv.copy(p).sub(PC); const b = _mv.dot(SUN); if (b > 0) return 1; const q = Math.sqrt(Math.max(0, _mv.lengthSq() - b * b));
  return THREE.MathUtils.smoothstep(q, PR + 300, PR + 5000); }
const SUN_COL = new THREE.Color(0xfff1dc), SUN_DUSK = new THREE.Color(0xff9a5a);
function updatePlanet(t) { planetMat.uniforms.uT.value = t; planet.getWorldPosition(_pc); planetMat.uniforms.uC.value.copy(_pc); ring.material.uniforms.uC.value.copy(_pc);
  ORB.t = t + ORB.at; const w = ORB.per > 0 ? 2 * Math.PI / ORB.per : 0; ORB.ang = w * ORB.t;
  ORB.R.setFromAxisAngle(ORB.N, ORB.ang); ORB.Ri.copy(ORB.R).invert();
  SUN.copy(ORB.SUN0).applyQuaternion(ORB.R);                                       // every shader and the EW code hold this same vector
  ORB.axis.copy(AXIS).applyQuaternion(ORB.R); planetMat.uniforms.uAxis.value = ORB.axis;
  ring.quaternion.copy(ORB.R).multiply(ORB.ringQ0);
  planet.quaternion.copy(ORB.R).multiply(qPlanet).multiply(qSpin.setFromAxisAngle(new THREE.Vector3(0, 1, 0), t * ORB.spin));
  // the baked stars turn with the sun. three.js samples the sky along Euler(-x,-y,-z) in the Euler's own order, which is the inverse of the same angles taken
  // in reverse order: read R as ZYX angles and hand them over as XYZ, and the sky turns by exactly R
  ORB.e.setFromQuaternion(ORB.R, 'ZYX'); scene.backgroundRotation.set(ORB.e.x, ORB.e.y, ORB.e.z, 'XYZ'); scene.environmentRotation.copy(scene.backgroundRotation);
  // the moon: moves along its orbit; near it your ship rides along, so it holds still round you and you can circle it at normal speeds
  moonAt(ORB.t, ORB.moon); moon.position.copy(ORB.moon); moon.quaternion.copy(ORB.R).multiply(ORB.qM);
  { const d = S.pos.distanceTo(ORB.moon) - MOON_R; ORB.moonD = d;
    ORB.carry = 1 - THREE.MathUtils.smoothstep(d, 35000, 55000);   /* the moon passes 73 km from the tactical range and 98 km from the EW range: keep them out of the ride */
    if (ORB.prevMoon && ORB.carry > 0 && !S.docked) S.pos.addScaledVector(_mv.copy(ORB.moon).sub(ORB.prevMoon), ORB.carry);
    const fl = ORB.floor ?? 3000;   /* CA: 3,000 m everywhere but near the moon base (11_xzmoonbase.js) */ if (d < fl && !S.docked) { _mn.copy(S.pos).sub(ORB.moon).normalize(); S.pos.copy(ORB.moon).addScaledVector(_mn, MOON_R + fl); const vn = S.vel.dot(_mn); if (vn < 0) S.vel.addScaledVector(_mn, -vn);
      if (t - ORB.warnT > 4) { ORB.warnT = t; say('Terrain. Pull up.'); } }
    ORB.lit = sunLitAt(S.pos); }
  ORB.prevMoon = (ORB.prevMoon || new THREE.Vector3()).copy(ORB.moon);
  // sunlight on your ship and the ships near you: off in Gilad's shadow, warmer as the sun sinks into her atmosphere
  const lit = ORB.lit; sunLight.intensity = 4.2 * lit;   // the light stays switched on at zero: turning it off would rebuild every shader mid-flight
  { _mv.copy(S.pos).sub(PC); const b = _mv.dot(SUN), q = b > 0 ? 1e9 : Math.sqrt(Math.max(0, _mv.lengthSq() - b * b));
    sunLight.color.copy(SUN_COL).lerp(SUN_DUSK, 1 - THREE.MathUtils.smoothstep(q, PR + 3000, PR + 30000)); }
  fill.intensity = 0.4 + 0.35 * lit; }
// Shilo's day and night: orbit-time minutes when she enters and leaves Gilad's shadow, a line in the log at load so a debrief can place the sunsets,
// and a plain sentence for the radio crew and the in-game Claude
{ const per = ORB.per / 60, a0 = ORB.SUN0.angleTo(toPlanet) / D2R, half = Math.asin(PR / 200000) / D2R; ORB.inM = (a0 - half) / 360 * per; ORB.outM = (a0 + half) / 360 * per;
  if (per > 0) { const f = m => ((m % per) + per) % per;
    log('orbit: Shilo ' + per.toFixed(0) + ' min round Gilad, moon ' + (ORB.moonPer / 3600) + ' h; Shilo in Gilad\'s shadow from ' + f(ORB.inM - ORB.at / 60).toFixed(1) + ' to ' + f(ORB.outM - ORB.at / 60).toFixed(1) + ' min, then every ' + per.toFixed(0) + ' min'); }
  else log('orbit: stopped (?orbit=0)'); }
function orbitStatus() { const per = ORB.per / 60; if (!(per > 0)) return 'orbit stopped for this test: fixed sun'; const m = ((ORB.t / 60) % per + per) % per, night = m >= ORB.inM && m < ORB.outM;
  const to = x => Math.round(((x - m) % per + per) % per);
  let s = night ? 'Shilo is in Gilad\'s shadow (night), sunrise in ' + to(ORB.outM) + ' min' : 'Shilo is in sunlight, sunset in ' + to(ORB.inM) + ' min';
  if (ORB.lit < 0.5 && !night) s += '; the player is in Gilad\'s shadow'; if (ORB.lit > 0.5 && night) s += '; the player is out in sunlight';
  if (ORB.moonD < 150000) s += '; the player is ' + Math.round(ORB.moonD / 1000) + ' km off the moon\'s surface';
  if (typeof RING !== 'undefined' && RING.dens > 0 && Math.abs(RING.h) < 5000) s += '; the player is in Gilad\'s rings among the rocks';
  return s; }
