// ---------- Yerushalayim: planet, atmosphere, rings, moon. Game scale: 240 km across, station in orbit 80 km up ----------
progress(0.45, 'Spinning up Yerushalayim...');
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
const CITY_GLSL = `
// CD2 (Tov 18 Dec, with a night photograph of the eastern United States: "redo the cities from space to resemble this photograph ... but less dense"):
// lights are points. Metros: one may sit in each 17 km cell (4 in 10 do), a white-hot core 0.5 to 2 km across with a soft glow round it and 4 to 7
// roads running out of it. Towns: small dots in 3 km cells, villages in 1.3 km cells, thick round a metro and thin far from one. x: light, y: built-up ground by day.
vec3 h3(vec3 c){ return vec3(hash3(c), hash3(c + 17.3), hash3(c + 41.7)); }
vec2 cityLights(vec3 o, float px, bool lights){
  float L = 0.0, core = 0.0, near = 0.0; vec3 c0 = floor(o*7.0 - 0.5);
  for (int i = 0; i < 8; i++) { vec3 c = c0 + vec3(float(i & 1), float((i >> 1) & 1), float((i >> 2) & 1)), r = h3(c); if (r.x > 0.4) continue;
    /* CI (Tov, 18 Dec: "the cities look too uniform"): no two metros alike. Size follows a long tail (most are small, about one in eight is a giant), each core is
       stretched along its own axis with a ragged edge, brightness varies, big metros carry two to four satellite districts, and roads leave at uneven angles, run to
       different lengths and number from none (small towns) to eight. */
    vec3 pt = normalize((c + 0.25 + 0.5*h3(c + 7.1))/7.0), dv = o - pt, r2 = h3(c + 23.9); float big = r.y*r.y*r.y, sz = 0.0025 + 0.02*big, w = max(sz, px);
    vec3 t1 = normalize(cross(pt, vec3(0.31, 0.89, 0.33))), t2 = cross(pt, t1); float ax = r2.x*6.2832, x1 = dot(dv, t1), x2 = dot(dv, t2), ca = cos(ax), sa = sin(ax), el = 1.0 + 0.6*r2.y;
    float d0 = length(dv), d = length(vec2((ca*x1 + sa*x2)/el, (ca*x2 - sa*x1)*el*0.8))*(0.7 + 0.6*vnoise(o*(260.0 + 500.0*r2.z) + c)), br = 0.45 + 0.75*r2.z + 0.5*big;
    float k = smoothstep(w*1.6, w*0.2, d)*min(1.0, sz/w + 0.35)*min(1.0, br); near = max(near, smoothstep(0.03 + 0.09*r.y, 0.01, d0)*(0.3 + 0.7*r.y));
    for (int m = 0; m < 4; m++) { if (float(m) > 1.0 + big*3.0 - 0.6 || big < 0.05) break; vec3 hs = h3(c + 31.0 + float(m)*3.7); vec3 sp = pt + (t1*(hs.x - 0.5) + t2*(hs.y - 0.5))*sz*(3.0 + 5.0*hs.z); float ss = sz*(0.2 + 0.35*hs.z), sw = max(ss, px);
      k = max(k, smoothstep(sw*1.6, sw*0.2, length(o - sp)*(0.7 + 0.6*vnoise(o*700.0 + hs)))*min(1.0, ss/sw + 0.3)*(0.4 + 0.5*hs.x)); }
    core = max(core, k);
    if (lights) { float N = floor(r.z*3.0 + big*7.0 + step(0.02, big)*1.0), road = 0.0;
      if (N > 0.5) { float an = atan(x2, x1)*N/6.2832 + r.y, ri = floor(an), rh = hash3(vec3(ri, c.x + c.y*3.0, c.z)), da = (an - ri - 0.5 - (rh - 0.5)*0.55)*6.2832/N, rw = max(0.0005, px*0.8);
        road = smoothstep(rw, rw*0.3, d0*abs(sin(da)))*step(abs(da), 1.3)*smoothstep((sz*6.0 + 0.04)*(0.35 + 1.1*fract(rh*17.0)), sz*1.5, d0)*min(1.0, 0.0007/rw)*step(0.2, rh); }
      L += k*1.3*br + exp(-d*d/(sz*sz*(5.0 - 2.5*big)))*0.22*br*(1.0 - 0.45*big) + road*0.2; } }
  if (lights) { for (int j = 0; j < 2; j++) { float sc = j == 0 ? 40.0 : 95.0; vec3 c = floor(o*sc), r = h3(c + float(j)*5.0);
      if (r.x < (j == 0 ? 0.22 : 0.14) + (j == 0 ? 0.6 : 0.45)*near) { vec3 pt = normalize((c + 0.2 + 0.6*h3(c + 3.3))/sc); float ts = (j == 0 ? 0.0012 : 0.0007)*(0.6 + r.y), w = max(ts, px*0.7);
        L += smoothstep(w, w*0.3, length(o - pt))*sqrt(min(1.0, ts/w))*(0.45 + 0.55*r.z)*(j == 0 ? 1.0 : 0.75); } } }
  return vec2(L, core); }
`;
// CL (Tov, 22 Dec 2026: "improving the look"): the ground and the clouds are painted once into three cube maps at load, and the planet reads them each frame.
// Until CK every planet pixel worked out some 90 layers of noise again on every frame, which cost four fifths of the picture's drawing time.
//   A: summer ground colour (square root), height.   B: roughness, mountain height with ridges (what snow lies on), settled regions, city cores.   C: cloud, cloud detail.
const PB_N = [512, 1536, 2048][quality];
const PB = { a: null, b: null, c: null, scene: new THREE.Scene(), mats: [] };
{ const vs = 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }';
  const GROUND = `vec3 vO = normalize(vD); float h = fbm(vO*3.1) + 0.5*fbm(vO*11.0+4.0) - 0.42; float hj = h + (fbm(vO*90.0)-0.5)*0.03; float land = smoothstep(0.30, 0.37, hj); float rough = fbm(vO*40.0+2.0);
    float mtn = 0.0, ridge = 0.0, soft = 0.0;
    if (land > 0.0) { float chain = 1.0 - abs(2.0*vnoise(vO*vec3(5.0,6.0,5.0)+21.0) - 1.0); mtn = smoothstep(0.62, 0.95, chain + (rough-0.5)*0.12)*smoothstep(0.34, 0.42, h)*land; }
    if (mtn > 0.0) { float rw = 1.0, ra = 0.55; vec3 rp = vO*28.0 + 5.0 + (rough-0.5)*0.9;   // ridged noise, five octaves: broad crests that branch into spurs, with valleys between
      for (int i = 0; i < 5; i++) { float r = 1.0 - abs(2.0*vnoise(rp) - 1.0); r = r*r*(0.4 + 0.6*r); ridge += r*rw*ra; rw = 0.35 + 0.65*r; rp = rp*2.17 + vec3(3.1, 7.7, 1.3); ra *= 0.58; } ridge = clamp(ridge*1.15, 0.0, 1.0); }`;
  const mk = main => { const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, vertexShader: vs, fragmentShader: NOISE_GLSL + CITY_GLSL + 'varying vec3 vD; void main(){' + main + '}' }); PB.mats.push(m); return m; };
  PB.mA = mk(GROUND + `
    vec3 ground = mix(vec3(0.19,0.155,0.10), vec3(0.075,0.10,0.05), smoothstep(0.4,0.65,fbm(vO*7.0+9.0)));
    ground = mix(ground, vec3(0.27,0.225,0.155), smoothstep(0.45,0.8,h + (rough-0.5)*0.2)) * (0.7+0.6*rough);
    ground = mix(ground, vec3(0.045,0.07,0.032), smoothstep(0.55,0.75,fbm(vO*25.0+3.0))*0.65);
    ground = mix(ground, mix(vec3(0.075,0.068,0.05), vec3(0.25,0.235,0.22), smoothstep(0.15, 0.85, ridge))*(0.75+0.5*rough), mtn*0.85);
    gl_FragColor = vec4(sqrt(ground), clamp((hj + 0.1)/0.9, 0.0, 1.0));`);
  PB.mB = mk(GROUND + `
    float settle = max(smoothstep(0.38, 0.6, vnoise(vO*4.0+9.0)), 0.55*smoothstep(0.42, 0.36, h))*smoothstep(0.31, 0.36, h)*smoothstep(0.55, 0.9, land);
    float core = settle > 0.0 ? cityLights(vO, ${(1.6 / PB_N).toFixed(6)}, false).y : 0.0;
    gl_FragColor = vec4(rough, mtn*(0.3 + 0.7*ridge), settle, core);`);
  PB.mC = mk(`vec3 cp = normalize(vD)*vec3(4.0, 5.5, 4.0); float w = fbm(cp + vec3(fbm(cp*2.0), fbm(cp*2.3+5.0), 0.0)*0.9), d = fbm(cp*6.0), f = fbm(cp*24.0); gl_FragColor = vec4(w, d, f, 1.0);`);
  PB.ball = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 24), PB.mA); PB.scene.add(PB.ball); }
function bakePlanet() { for (const [k, m, n] of [['a', PB.mA, PB_N], ['b', PB.mB, PB_N], ['c', PB.mC, PB_N >> 1]]) {
    PB[k] ||= new THREE.WebGLCubeRenderTarget(n, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false, anisotropy: 4 });
    PB.ball.material = m; const cam = new THREE.CubeCamera(1, 1000, PB[k]); cam.update(renderer, PB.scene); } }
bakePlanet();
// the colour of sunlit air by the sun's height over the ground below it: blue by day, a thin orange band at sunset, dark at night
const AIR_GLSL = `vec3 airCol(float s){ float day = smoothstep(-0.12, 0.3, s), dusk = smoothstep(-0.2, -0.02, s)*smoothstep(0.22, 0.02, s); return vec3(0.17,0.36,0.74)*day*0.85 + vec3(0.75,0.30,0.10)*dusk*0.28; }\n`;
const planetMat = new THREE.ShaderMaterial({
  uniforms: { tA: { value: PB.a.texture }, tB: { value: PB.b.texture }, tC: { value: PB.c.texture }, uSun: { value: SUN }, uSunO: { value: new THREE.Vector3(1, 0, 0) }, uAxis: { value: AXIS }, uC: { value: new THREE.Vector3() }, uT: { value: 0 }, uSeason: { value: 0 }, uStorm: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 1, 0, 0)) }, uStormS: { value: [0, 0, 0, 0] } },
  vertexShader: LOGV + `varying vec3 vW; varying vec3 vN; varying vec3 vO;
    void main(){ vO = normalize(position); vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal);
      gl_Position = projectionMatrix*viewMatrix*w;
      #include <logdepthbuf_vertex>
    }`,
  fragmentShader: LOGF + NOISE_GLSL + RING_GLSL + CITY_GLSL + AIR_GLSL + `varying vec3 vW; varying vec3 vN; varying vec3 vO; uniform vec3 uSun; uniform vec3 uAxis; uniform vec3 uC; uniform float uT; uniform float uSeason; uniform vec4 uStorm[4]; uniform float uStormS[4]; uniform samplerCube tA; uniform samplerCube tB; uniform samplerCube tC; uniform vec3 uSunO;
    void main(){
      #include <logdepthbuf_fragment>
      vec3 n = normalize(vN), v = normalize(cameraPosition - vW);
      vec4 A = textureCube(tA, vO), B = textureCube(tB, vO); vec3 fwO = fwidth(vO);   // fwO: the pixel's footprint
      float h = A.a*0.9 - 0.1, land = smoothstep(0.30, 0.37, h), rough = B.r, lat = abs(vO.y);
      float sg = uSeason * (vO.y > 0.0 ? 1.0 : -1.0);   // CD seasons: see the ice cap below
      float fine = vnoise(vO*2600.0)*0.6 + vnoise(vO*6100.0)*0.4;   // two cheap layers for detail finer than the painted maps, seen from low passes
      vec3 sea = mix(vec3(0.0035,0.012,0.028), vec3(0.012,0.045,0.062), smoothstep(0.18,0.31,h));
      vec3 ground = A.rgb*A.rgb*(0.82 + 0.36*fine);
      // CL: the land has relief. The height a short way toward the sun is compared with the height here, so slopes that face the light brighten and the far sides darken
      vec3 st = normalize(uSunO - vO*dot(uSunO, vO) + 1e-5); vec4 B2 = textureCube(tB, normalize(vO + st*0.0045)); float slope = (B.g - B2.g)*2.4 + (B.r - B2.r)*0.35;
      ground *= clamp(1.0 + slope*land, 0.35, 1.8);
      // CD mountains with snow (Tov 18 Dec), CL (the CK stills: "snow looks like cracks"): snow lies over the whole high ground and thins down the slopes; the snow line
      // falls toward the poles and drops in each hemisphere's winter (sg)
      float snowLine = 0.66 - 0.3*smoothstep(0.15, 0.8, lat) - 4.0*sg;
      float snow = 0.9*smoothstep(snowLine - 0.1, snowLine + 0.2, B.g + (rough-0.5)*0.22 + (fine-0.5)*0.08);
      // CB (Tov, CA flight: "ice caps for the planet"): a cap over each pole, on sea and land alike, with a ragged edge and loose pack ice on the sea below it
      // CD (Tov 18 Dec, of the CC cap: "Cap looks pretty big. Can we shrink it down some?"): edge moved 0.13 poleward, about half the area it had
      // CD (Tov 18 Dec: seasons, "Yes"): each cap creeps out in its winter and pulls back in its summer, the two poles opposite; uSeason is the north's
      // growth (+ in northern winter), so the edge moves 0.03 either way and a cap's area swings about 2 to 1, as Earth's Arctic sea ice does
      float ice = smoothstep(0.89 - sg, 0.94 - sg, lat + h*0.10 + (rough-0.5)*0.06);
      ice = max(ice, 0.6*smoothstep(0.58,0.66,rough)*smoothstep(0.82 - sg,0.89 - sg,lat)*(1.0-land));
      vec3 alb = mix(sea, ground, land);
      // CD (Tov 18 Dec, "on the day side? Do any of those show?"): by day a city shows as a faint grey-brown smudge on the ground, no lights, no roads
      float settle = 0.0; vec2 cityL = vec2(0.0, B.a);
      if (land > 0.0) { settle = B.b; if (settle > 0.004 && dot(n, uSun) < 0.05) cityL.x = cityLights(vO, length(fwO), true).x; }   // no lights on the soft shore band (CK)
      float cityN = cityL.y*settle;
      alb = mix(alb, vec3(0.20,0.18,0.15)*(0.8+0.4*rough), cityN*0.5);
      alb = mix(alb, vec3(0.74,0.79,0.86)*clamp(0.72 + 0.25*rough + slope*1.5, 0.28, 1.05), snow*land);
      alb = mix(alb, vec3(0.74,0.80,0.86)*(0.82+0.3*rough), ice); land = max(land, ice);
      // CD weather (Tov 18 Dec, "Yes, for the whole planet"). No extra noise calls: the CC cloud noise is sampled through a moved and twisted point.
      // Bands: the tropics drift one way and the middle latitudes the other, and the pattern is stretched east-west. Climate: a cloudy belt at the
      // equator, clearer dry belts near 25 deg, a stormy front near 50 deg, more cloud over the winter pole. Storms: four systems from JS (SKYWX), each
      // twisting the cloud into spiral arms round a clear eye, thicker cloud, and lightning in the eyewall on the night side.
      vec3 q = vO; float ba = uT*0.00015*(1.0 - 4.0*q.y*q.y), cb = cos(ba), sb = sin(ba); q = vec3(cb*q.x - sb*q.z, q.y, sb*q.x + cb*q.z);
      float sto = 0.0, eye = 0.0, bolt = 0.0, core = 0.0, arm = 0.0;
      for (int i = 0; i < 4; i++) { float st = uStormS[i]; vec4 sm = uStorm[i]; float r = 1.0 - dot(vO, sm.xyz);
        if (st > 0.0 && r < sm.w) { float u = sqrt(r/sm.w), a = st*8.0*(1.0-u)*(1.0-u)*(sm.y > 0.0 ? 1.0 : -1.0), ca = cos(a);
          q = q*ca + cross(sm.xyz, q)*sin(a) + sm.xyz*dot(sm.xyz, q)*(1.0-ca);
          vec3 t1 = normalize(cross(sm.xyz, vec3(0.0, 0.0, 1.0))), t2 = cross(sm.xyz, t1); float ph = atan(dot(vO, t2), dot(vO, t1));
          arm = max(arm, st*smoothstep(1.0, 0.5, u)*(0.5 + 0.5*sin(2.0*ph + (sm.y > 0.0 ? 1.0 : -1.0)*16.0*u)));   // two spiral arms
          sto = max(sto, st*smoothstep(1.0, 0.35, u)); eye = max(eye, st*smoothstep(0.11, 0.05, u));
          { /* CG: lightning. In CD-CF a whole ring of the storm flashed at once, and neighbouring rings one after another: Tov's "white circle on the dark side that flashed
               and expanded in three stages" (Tour flight, 18 Dec). CG2 follows the orbit photographs he sent the same day: each flash is a white-hot core a few km wide inside a
               blue-white glow that lights the cloud round it, several flicker at once in a storm's rain bands, and each one strikes twice inside a third of a second. */
            vec2 lc = vec2(ph*1.5915494, u*5.0), li = floor(lc), lf = lc - li; float slot = floor(uT*3.0), lh = hash3(vec3(li, float(i)*7.0 + slot));
            vec2 lo = vec2(hash3(vec3(li.yx, 3.0 + float(i) + slot)), hash3(vec3(li, 9.0 + float(i) + slot)))*0.36 + 0.32; float ld = length(lf - lo)*(0.5 + 1.0*vnoise(vO*260.0 + 3.0)), lg = smoothstep(0.3, 0.0, ld);
            float lm = st*smoothstep(0.08,0.16,u)*smoothstep(0.75,0.4,u)*step(0.84, lh)*(0.45 + 0.55*fract(lh*37.0));
            bolt = max(bolt, lm*lg*lg); core = max(core, lm*smoothstep(0.07, 0.0, ld)); } } }
      vec3 cp = q*vec3(4.0, 5.5, 4.0); vec4 C = textureCube(tC, q);
      float winter = max(sg, 0.0)/0.03*smoothstep(0.68, 0.9, lat);
      float c0 = 0.5 - 0.08*smoothstep(0.2, 0.0, lat) + 0.07*exp(-pow((lat-0.42)/0.11, 2.0)) - 0.03*exp(-pow((lat-0.75)/0.08, 2.0)) - 0.025*winter - 0.12*sto - 0.3*arm + 0.12*(sto - arm);
      float cl = smoothstep(c0, c0 + 0.35, C.r + (C.b - 0.5)*0.10) * (0.8 + 0.15*sto) * (0.5 + 0.5*C.g + 0.25*(C.b - 0.5));
      cl *= 1.0 - 0.95*eye;
      float ndl = dot(n, uSun), lit = smoothstep(-0.05, 0.25, ndl);
      // ring shadow on the planet: march toward the sun to the ring plane
      vec3 p = vW - uC; float dn = dot(uSun, uAxis); float rs = 1.0;
      if (abs(dn) > 1e-3) { float t = -dot(p, uAxis)/dn; if (t > 0.0) rs = 1.0 - ringA(length(p + uSun*t))*0.85; }
      vec3 col = alb*(1.0-cl) + vec3(0.6,0.61,0.63)*cl; { float cs = textureCube(tC, normalize(q + st*0.006)).r; col *= 1.0 - 0.55*smoothstep(c0 + 0.03, c0 + 0.3, cs)*(1.0-cl); col *= 1.0 + 0.5*cl*clamp((C.r - cs)*5.0, -0.5, 0.5); }   // CL: each cloud's shadow falls away from the sun, and its sunlit edge is brighter
      // CL: sun on water (it was one white disc). A small bright core inside a wide low sheen, broken by wind lanes and cloud, warm where the sun is low
      float gl = max(dot(reflect(-uSun, n), v), 0.0), wind = 0.45 + 1.1*smoothstep(0.35, 0.7, C.g)*(0.6 + 0.8*fine), fz = 0.35 + 0.65*pow(1.0 - max(dot(n, v), 0.0), 2.0);
      vec3 spec = mix(vec3(1.0,0.74,0.48), vec3(1.0,0.95,0.86), smoothstep(0.05, 0.6, dot(n, uSun)))*(pow(gl, 1400.0)*0.5*(0.5 + fine) + pow(gl, 170.0)*0.5*wind + pow(gl, 26.0)*0.10*wind)*fz*(1.0-land)*pow(1.0-cl, 2.0);
      col = col*max(ndl,0.0)*1.25*rs + spec*rs*lit;
      float night = (1.0 - smoothstep(-0.15, 0.05, ndl));
      if (night > 0.0) {   /* CG2: thunderstorms away from the four big systems flash too, wherever the cloud is thick, about one cell in 60 at any moment */
        if (cl > 0.55) { vec3 gc = vO*46.0, gi = floor(gc), gf = gc - gi; float gs = floor(uT*3.0 + hash3(gi)*3.0), gh = hash3(gi + gs*0.37 + 5.0);
          if (gh > 0.976) { float gd = length(gf - (h3(gi + gs)*0.36 + 0.32))*(0.5 + 1.0*vnoise(vO*260.0 + 3.0)), gg = smoothstep(0.3, 0.0, gd), gm = smoothstep(0.55, 0.8, cl)*(0.4 + 0.6*fract(gh*91.0)); bolt = max(bolt, gm*gg*gg); core = max(core, gm*smoothstep(0.06, 0.0, gd)); } }
        float lfz = fract(uT*3.0), env = max(exp(-lfz*10.0), 0.75*exp(-abs(lfz - 0.5)*16.0));   /* the strike and its restrike */
        bolt *= env*(0.55 + 0.45*C.b); core *= env; }
      float city = (1.0-ice)*(1.0-cl*0.85)*cityL.x*settle;
      // CD (Tov 18 Dec, highways at night, "Yes, please"): faint lit threads that wind between the cities in the settled regions. Each is the 0.5 contour
      // of a one-octave noise, drawn about 1.5 pixels wide at any range and faded out when the planet is too far for a thread to read
      float hw = 0.0, wpx = length(fwO)*11.0;   // about how far the road noise changes across one pixel
      if (night > 0.0 && land*(1.0-ice)*(1.0-cl) > 0.0 && h > 0.33 && wpx < 0.03) { float reg = smoothstep(0.55, 0.75, vnoise(vO*14.0+7.0))*smoothstep(0.33, 0.45, h)*land*(1.0-ice)*(1.0-cl);
        if (reg > 0.0) { float r1 = vnoise(vO*vec3(9.0,13.0,9.0)+3.0) - 0.5, r2 = vnoise(vO*vec3(13.0,8.0,11.0)+11.0) - 0.5;
          hw = max(1.0 - smoothstep(0.0, 1.2*wpx, abs(r1)), 1.0 - smoothstep(0.0, 1.2*wpx, abs(r2))) * smoothstep(0.03, 0.008, wpx) * reg; } }
      col += (mix(mix(vec3(1.0,0.66,0.28), vec3(0.95,0.9,0.8), smoothstep(0.35, 0.7, vnoise(vO*23.0 + 40.0))), vec3(1.0,0.93,0.72), clamp(city - 0.5, 0.0, 1.0))*city*0.95 + vec3(1.0,0.72,0.35)*hw*0.05)*night + (vec3(0.42,0.52,1.0)*bolt*1.1 + vec3(0.9,0.94,1.0)*core*2.4)*(0.2 + 0.8*cl)*night;
      col = mix(col, vec3(0.07,0.12,0.22)*max(ndl+0.2,0.0), 0.14);
      // CL: the air over the ground thickens toward the edge of the disc and hands over at the same brightness to the shell outside it (AIR_GLSL), so the edge has no line
      float mu = max(dot(n, v), 0.0); col = mix(col, airCol(ndl), (1.0 - exp(-0.055/(mu + 0.05)))*0.62);
      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
const planet = new THREE.Mesh(new THREE.SphereGeometry(PR, 256, 128), planetMat); planet.position.copy(PC); world.add(planet);
const AIR_H = 950;   // metres for the air to thin to a third, at game scale
const atmo = new THREE.Mesh(new THREE.SphereGeometry(PR * 1.03, 128, 64), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide,
  uniforms: { uSun: { value: SUN } },
  vertexShader: LOGV + 'varying vec3 vW; varying vec3 vK; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; vK = modelMatrix[3].xyz; gl_Position = projectionMatrix*viewMatrix*w;\n#include <logdepthbuf_vertex>\n}',
  // CL: the air outside the planet's edge, by how high the line of sight passes over the ground: brightest at the ground, half as bright each ${(AIR_H * 0.69).toFixed(0)} m up, nothing at the shell
  fragmentShader: LOGF + AIR_GLSL + `varying vec3 vW; varying vec3 vK; uniform vec3 uSun; void main(){
    #include <logdepthbuf_fragment>
    vec3 d = normalize(vW - cameraPosition), o = cameraPosition - vK; float t = -dot(o, d); vec3 p = o + d*t; float alt = length(p) - ${PR}.0; if (t < 0.0 || alt < -300.0) discard;
    float a = exp(-max(alt, 0.0)/${AIR_H}.0)*smoothstep(${(PR * 0.03).toFixed(1)}, ${(PR * 0.012).toFixed(1)}, alt), s = dot(normalize(p), uSun);
    vec3 c = airCol(s)*a*0.36 + vec3(0.10,0.20,0.55)*pow(a, 0.4)*0.13*smoothstep(-0.1, 0.3, s); gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` }));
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
// ---------- CB: the moon's ground (Tov, 17 Dec 2026: "Should the moon be larger? I should be able to fly along the surface", "I want a few mountains and valleys") ----------
// One height function, in metres over the moon's round datum, used three ways: the shader shades the far moon with it, the terrain patch round your
// ship is built from it (04_planet_terrain.js), and the ground you can hit is read from it. It is the same arithmetic in JavaScript and in GLSL.
// Parts: rolling ground (seven sine swells, 40 km down to 1.2 km long), two mountain ranges of sharp parallel ridges 5 to 6 km apart (to 2,600 m and
// 1,700 m) that cover about a third of the moon, and the Rift: one canyon right round the moon, 1,400 m deep and about 2 km wide on its floor, that
// winds a little. Round Mitzpe (MT.B) the ground is a level plain out to 4 km and the mountains stay 11 km clear.
const MOON_R = 60000;
const MT = { R: MOON_R, B: new THREE.Vector3(0.3, 0.25, 0.92).normalize(),
  roll: [[260, 7.1, 3.3, -5.2, 0.4], [190, -11.3, 6.1, 8.7, 1.9], [120, 17.9, -13.1, 9.5, 4.1], [70, -29, 23, 31, 2.2], [45, 47, 53, -41, 0.7], [25, 96, -88, 74, 3.0], [12, -170, 190, 160, 5.1]],
  range: [{ h: 2600, m: [4.3, -3.1, 2.7, 1.0], lo: 0.1, hi: 0.7, r: [21, 17, -19, 0.0], w: [9, 0, -8, 1.3] }, { h: 1700, m: [-2.9, 4.4, 3.6, 2.5], lo: 0.2, hi: 0.8, r: [-16, 24, 20, 1.1], w: [0, 7, 10, 1.0] }],
  rift: { depth: 1400, in: 0.006, out: 0.026 } };
{ const B = MT.B, u = new THREE.Vector3(0, 1, 0).addScaledVector(B, -B.y).normalize(), a = 0.2;   /* the Rift's plane passes 12 km from Mitzpe */
  MT.N1 = B.clone().multiplyScalar(a).addScaledVector(u, Math.sqrt(1 - a * a)).normalize(); MT.T1 = new THREE.Vector3().crossVectors(MT.N1, B).normalize(); MT.T2 = new THREE.Vector3().crossVectors(MT.N1, MT.T1).normalize(); }
function mtSS(x, a, b) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
function mtH(x, y, z) { const B = MT.B, gb = Math.acos(Math.min(1, Math.max(-1, x * B.x + y * B.y + z * B.z))) * MT.R, b = mtSS(gb, 4000, 11000), b2 = mtSS(gb, 11000, 28000);
  if (b <= 0) return 0; let h = 0; for (const k of MT.roll) h += k[0] * Math.sin(k[1] * x + k[2] * y + k[3] * z + k[4]);
  const N = MT.N1, T1 = MT.T1, T2 = MT.T2, c = x * N.x + y * N.y + z * N.z + 0.012 * Math.sin(40 * (x * T1.x + y * T1.y + z * T1.z)) + 0.005 * Math.sin(95 * (x * T2.x + y * T2.y + z * T2.z));
  const rift = 1 - mtSS(Math.abs(c), MT.rift.in, MT.rift.out); let mt = 0;
  if (b2 > 0) for (const g of MT.range) { const m = mtSS(Math.sin(g.m[0] * x + g.m[1] * y + g.m[2] * z + g.m[3]), g.lo, g.hi); if (m <= 0) continue;
    const sn = Math.sin(g.r[0] * x + g.r[1] * y + g.r[2] * z + g.r[3] + g.w[3] * Math.sin(g.w[0] * x + g.w[1] * y + g.w[2] * z)), r = Math.max(0, 1 - Math.sqrt(sn * sn + 0.012)); mt += g.h * m * r * r; }
  return b * (h - MT.rift.depth * rift) + b2 * mt * (1 - rift); }
// the Rift's centre line: a = angle round the moon along it; returns the moon-space direction of the point on its floor
function mtRift(a, out) { const T1 = MT.T1, T2 = MT.T2, N = MT.N1, ca = Math.cos(a), sa = Math.sin(a), w = 0.012 * Math.sin(40 * ca) + 0.005 * Math.sin(95 * sa); return out.set(ca * T1.x + sa * T2.x - w * N.x, ca * T1.y + sa * T2.y - w * N.y, ca * T1.z + sa * T2.z - w * N.z).normalize(); }
function mtRiftAngle(d) { return Math.atan2(d.dot(MT.T2), d.dot(MT.T1)); }
const MT_GLSL = (() => { const f = v => (Math.round(v * 1e6) / 1e6).toFixed(6), v3 = v => 'vec3(' + f(v.x) + ',' + f(v.y) + ',' + f(v.z) + ')', a3 = a => 'vec3(' + f(a[0]) + ',' + f(a[1]) + ',' + f(a[2]) + ')';
  let g = 'const float MT_R = ' + f(MT.R) + ';\nfloat mtH(vec3 d, float fine){ float gb = acos(clamp(dot(d, ' + v3(MT.B) + '), -1.0, 1.0)) * MT_R, b = smoothstep(4000.0, 11000.0, gb), b2 = smoothstep(11000.0, 28000.0, gb); if (b <= 0.0) return 0.0; float h = 0.0;\n';
  MT.roll.forEach((k, i) => { g += '  h += ' + (i >= 4 ? 'fine * ' : '') + f(k[0]) + ' * sin(dot(d, ' + a3(k.slice(1, 4)) + ') + ' + f(k[4]) + ');\n'; });
  g += '  float c = dot(d, ' + v3(MT.N1) + ') + 0.012 * sin(40.0 * dot(d, ' + v3(MT.T1) + ')) + 0.005 * sin(95.0 * dot(d, ' + v3(MT.T2) + '));\n  float rift = 1.0 - smoothstep(' + f(MT.rift.in) + ', ' + f(MT.rift.out) + ', abs(c)); float mt = 0.0, m, sn, r;\n';
  for (const q of MT.range) g += '  m = smoothstep(' + f(q.lo) + ', ' + f(q.hi) + ', sin(dot(d, ' + a3(q.m) + ') + ' + f(q.m[3]) + ')); sn = sin(dot(d, ' + a3(q.r) + ') + ' + f(q.r[3]) + ' + ' + f(q.w[3]) + ' * sin(dot(d, ' + a3(q.w) + '))); r = max(0.0, 1.0 - sqrt(sn*sn + 0.012)); mt += ' + f(q.h) + ' * m * r * r;\n';
  g += '  return b * (h - ' + f(MT.rift.depth) + ' * rift) + b2 * mt * (1.0 - rift); }\n';
  // CG: how far into the Rift a point lies (0 on the plain, 1 on the floor) and its angle along the Rift, for the rock of the walls
  g += 'vec3 mtRiftA(vec3 d){ vec3 n = ' + v3(MT.N1) + '; return normalize(d - n * dot(d, n)); }\n';   /* the point of the Rift's centre circle abreast of d: the same all the way down a wall, so noise read there runs in streaks down the fall line */
  return g + 'vec2 mtRiftF(vec3 d){ float gb = acos(clamp(dot(d, ' + v3(MT.B) + '), -1.0, 1.0)) * MT_R, b = smoothstep(4000.0, 11000.0, gb); float t1 = dot(d, ' + v3(MT.T1) + '), t2 = dot(d, ' + v3(MT.T2) + ');\n  float c = dot(d, ' + v3(MT.N1) + ') + 0.012 * sin(40.0 * t1) + 0.005 * sin(95.0 * t2);\n  return vec2(b * (1.0 - smoothstep(' + f(MT.rift.in) + ', ' + f(MT.rift.out) + ', abs(c))), atan(t2, t1)); }\n'; })();
// BS: the moon is a place you fly to now, so its surface carries detail down to a few hundred metres: maria, craters with bright rims, and shading from the slope
const moon = new THREE.Mesh(new THREE.SphereGeometry(60000, 192, 96), new THREE.ShaderMaterial({ uniforms: { uSun: { value: SUN }, uHoleC: { value: new THREE.Vector3(0, 1, 0) }, uHoleT1: { value: new THREE.Vector3(1, 0, 0) }, uHoleT2: { value: new THREE.Vector3(0, 0, 1) }, uHoleL: { value: 0 }, uMacro: { value: 1 }, uMoonC: { value: new THREE.Vector3() }, uMoonM: { value: new THREE.Matrix4() } },
  vertexShader: LOGV + 'attribute float aH; varying float vH; varying vec3 vS; varying vec3 vO; varying vec3 vN; varying vec3 vW; void main(){ vH = aH; vO = normalize(position); vS = normalize(mat3(modelMatrix)*vO); vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w;\n#include <logdepthbuf_vertex>\n}',
  fragmentShader: LOGF + NOISE_GLSL + MT_GLSL + `varying float vH; varying vec3 vS; varying vec3 vO; varying vec3 vN; varying vec3 vW; uniform vec3 uSun; uniform vec3 uHoleC; uniform vec3 uHoleT1; uniform vec3 uHoleT2; uniform float uHoleL; uniform float uMacro; uniform vec3 uMoonC; uniform mat4 uMoonM;
  float crat(vec3 p){ vec3 i = floor(p), f = fract(p); float h = 0.0; for (int k = 0; k < 8; k++) { vec3 o = vec3(float(k&1), float((k>>1)&1), float((k>>2)&1));
      vec3 c = o + vec3(hash3(i+o), hash3(i+o+7.1), hash3(i+o+3.3)); float r = 0.18 + 0.3*hash3(i+o+1.9); float d = length(f - c) / r;
      h += (d < 1.0 ? (d*d - 1.0)*0.6 : 0.0) + smoothstep(1.3, 1.0, d)*smoothstep(0.8, 1.0, d)*0.35; } return h; }
  // CA (BZ flight, 17 Dec: 19 to 20 frames a second at the moon with the graphics card at 25 to 28 ms and only 162 draws): the height was worked out three times a pixel
  // to get the slope. It is now worked out once and the slope comes from the neighbouring pixels (screen derivatives); the night side is skipped.
  // CB: each layer of detail fades out before a pixel grows wider than its craters (dist in m), or the slope taken from neighbouring pixels turns to grain
  // CG: cw is 1 on open ground and falls to 0 on the Rift's walls, where the crater layers fade out (Tov, Tour flight 18 Dec: craters may lie along the bottom, the walls should be rock)
  float hgt(vec3 o, float dist, out float c31, float cw){ float f0 = (1.0 - smoothstep(50000.0, 140000.0, dist))*cw; c31 = f0 > 0.0 ? crat(o*31.0)*f0 : 0.0; float h = fbm(o*5.0)*0.6 + crat(o*9.0)*0.35*(0.4 + 0.6*cw) + c31*0.18;
    float f1 = (1.0 - smoothstep(9000.0, 30000.0, dist))*cw, f2 = (1.0 - smoothstep(2500.0, 8000.0, dist))*cw, f3 = 1.0 - smoothstep(800.0, 3000.0, dist);
    if (f1 > 0.0) h += f1*crat(o*110.0)*0.07; if (f2 > 0.0) h += f2*crat(o*380.0)*0.03; if (f3 > 0.0) h += f3*vnoise(o*900.0)*0.02; return h; }
  void main(){
    vec3 oN = normalize(vO);   /* CB: the direction is interpolated across each triangle and comes out a little short inside it; left as it was, every triangle edge drew a dotted line from afar */
    if (uHoleL > 0.0) { float hc = dot(oN, uHoleC); if (hc > 0.0 && abs(dot(oN, uHoleT1)) < uHoleL*hc && abs(dot(oN, uHoleT2)) < uHoleL*hc) discard; }   // CB: the terrain patch round you covers this part
    #include <logdepthbuf_fragment>
    vec3 n0 = normalize(vN); float day = dot(normalize(vS), uSun);
    float dist = length(cameraPosition - vW), lod = 1.0 - smoothstep(30000.0, 90000.0, dist);
    float hm = uMacro > 0.5 ? mtH(oN, lod) : vH;
    /* CG, the Rift's walls (Tov, Tour flight 18 Dec: "the walls of the canyon should look more rocky and canyon-like"): layered rock in beds about 42 m thick with a ledge at the
       foot of each bed, broad benches every 280 m, gullies running down the fall line, and a pale fan of scree where the wall meets the floor. The floor keeps its craters.
       The beds fade to one rock tone before a pixel grows as tall as a bed, so the walls do not shimmer from afar. */
    vec2 rfa = mtRiftF(oN); float rf = rfa.x, wall = smoothstep(0.03, 0.2, rf)*(1.0 - smoothstep(0.82, 0.97, rf)), scree = smoothstep(0.6, 0.88, rf)*(1.0 - smoothstep(0.93, 1.0, rf));
    float hw = fwidth(hm), sF = 1.0 - smoothstep(0.3, 0.85, hw/42.0), bF = 1.0 - smoothstep(0.3, 0.85, hw/280.0);
    float c31, h0 = hgt(oN*2.2, dist / max(0.15, dot(n0, normalize(cameraPosition - vW))), c31, 1.0 - wall);
    float sTone = 0.5, sTint = 0.0, gul = 0.5;
    if (wall > 0.01) { vec3 ra = mtRiftA(oN); float wob = (vnoise(ra*50.0 + 6.3) - 0.5)*4.0 + (vnoise(ra*260.0 + 1.7) - 0.5)*1.6 + (vnoise(ra*1900.0 + 9.1) - 0.5)*0.5, s = hm/42.0 + wob, si = floor(s), sf = s - si;
      float nx = smoothstep(0.84, 1.0, sf); sTone = mix(hash3(vec3(si, 3.0, 11.0)), hash3(vec3(si + 1.0, 3.0, 11.0)), nx); sTint = mix(step(0.78, hash3(vec3(si, 8.0, 5.0))), step(0.78, hash3(vec3(si + 1.0, 8.0, 5.0))), nx);
      float g1 = 1.0 - smoothstep(2500.0, 7000.0, dist), g2 = 1.0 - smoothstep(700.0, 2200.0, dist);
      gul = 0.5 + (vnoise(ra*5200.0 + oN*hm*0.006) - 0.5)*0.6*g1 + (vnoise(ra*17000.0 + oN*hm*0.02) - 0.5)*0.4*g2;
      float bs = fract(hm/280.0 + wob*0.12);   /* every bump below returns to zero at both ends of its bed, so the slope taken from neighbouring pixels has no step to turn into grain */
      h0 += wall*(sF*((0.3 + 0.7*hash3(vec3(si, 5.0, 2.0)))*smoothstep(0.0, 0.22, sf)*(1.0 - smoothstep(0.7, 1.0, sf))*0.004 + (gul - 0.5)*0.006) + bF*smoothstep(0.0, 0.16, bs)*(1.0 - smoothstep(0.55, 1.0, bs))*0.008); }
    vec3 dpx = dFdx(oN), dpy = dFdy(oN); float dhx = dFdx(h0), dhy = dFdy(h0), dmx = dFdx(hm), dmy = dFdy(hm);
    if (day < -0.08) { gl_FragColor = vec4(vec3(0.0035), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
      return; }
    vec3 r1 = cross(dpy, oN), r2 = cross(oN, dpx); float det = dot(dpx, r1);
    vec3 g = abs(det) > 1e-14 ? (dhx*r1 + dhy*r2) / det : vec3(0.0); float gl = length(g); if (gl > 22.0) g *= 22.0 / gl;
    vec3 g2 = (uMacro > 0.5 && abs(det) > 1e-14) ? (dmx*r1 + dmy*r2) / det : vec3(0.0); float g2l = length(g2) / MT_R; if (g2l > 1.5) g2 *= 1.5 / g2l; g2 *= smoothstep(0.08, 0.3, dot(n0, normalize(cameraPosition - vW))) * (1.0 - 0.85*smoothstep(110000.0, 320000.0, dist));   /* CB: from hundreds of km a ridge is a pixel wide and its shaded side drew dotted lines; far off the ranges show by their paler colour */   /* at the limb a pixel spans whole ridges: no slope from them there */
    vec3 n = normalize(n0 - g * 0.012 - mat3(uMoonM) * g2 / MT_R);
    float mare = smoothstep(0.52, 0.6, fbm(oN*2.2 + 5.0)); vec3 alb = mix(vec3(0.46,0.44,0.41), vec3(0.24,0.235,0.23), mare) * (0.8 + 0.35*mix(0.5, fbm(oN*40.0), 1.0 - smoothstep(40000.0, 120000.0, dist)));
    alb += vec3(0.08) * smoothstep(0.1, 0.3, c31);
    if (wall > 0.01) { vec3 rock = mix(mix(vec3(0.2,0.19,0.185), vec3(0.47,0.43,0.38), sTone), vec3(0.4,0.31,0.24), sTint*0.55) * (0.76 + 0.48*gul);
      alb = mix(alb, mix(vec3(0.3,0.275,0.25), rock, sF), wall*0.92); }
    alb = mix(alb, alb*1.1 + 0.025, scree*(0.35 + 0.65*gul));
    alb *= 0.72 + 0.4 * smoothstep(-1400.0, 2600.0, hm);
    float l = max(dot(n, uSun), 0.0) * smoothstep(-0.05, 0.1, day);
    gl_FragColor = vec4(alb*l*1.25 + alb*0.012, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` }));
const MOON0 = new THREE.Vector3(-420000, 160000, -260000).multiplyScalar(1.14);   // CB: the moon is 60 km in radius (was 22), so its orbit moved out 14% to 592 km: it passes no nearer than 131 km (centre) to the tactical range   // moon offset from Yerushalayim's centre at orbit time 0
moon.position.copy(PC).add(MOON0); world.add(moon);
const qPlanet = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), AXIS), qSpin = new THREE.Quaternion(), _pc = new THREE.Vector3();
// ---------- BS: orbits. Shilo, her fleet and everything built round her ride one orbit of Yerushalayim, so the game keeps Shilo's frame fixed:
// Yerushalayim's centre stays put below, and whatever does not share the orbit (the sun, the stars, the rings' tilt, Yerushalayim's surface, the moon) turns round
// Yerushalayim's centre once per Shilo orbit. Everything follows from the orbit clock ORB.t, so a replay with the same flight clock sees the same sky.
// Periods are game scale, first pass: Shilo 90 min, the moon 8 h, Yerushalayim's day about 4.4 h. ?orbit=<min> sets Shilo's period (0 stops all motion), ?orbitat=<min> starts part way round.
const ORB = { per: (Q.has('orbit') ? +Q.get('orbit') : 90) * 60, at: (+Q.get('orbitat') || 0) * 60, moonPer: 8 * 3600, spin: 0.0004, t: 0, ang: 0, lit: 1, carry: 0, moonD: 1e9, prevMoon: null, warnT: 0 };
ORB.SUN0 = SUN.clone();
ORB.N = toPlanet.clone().negate().cross(ORB.SUN0).normalize();     // orbit pole: the orbit plane holds Shilo and the sun, so Shilo passes behind Yerushalayim each orbit
ORB.NM = AXIS.clone().addScaledVector(MOON0.clone().normalize(), -AXIS.dot(MOON0.clone().normalize())).normalize();   // the moon orbits close to Yerushalayim's equator, through its old spot
ORB.R = new THREE.Quaternion(); ORB.Ri = new THREE.Quaternion(); ORB.qM = new THREE.Quaternion(); ORB.ringQ0 = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), AXIS);
ORB.axis = AXIS.clone(); ORB.moon = new THREE.Vector3(); ORB.e = new THREE.Euler();
// where the moon's centre is at orbit time t, in Shilo's frame
function moonAt(t, out) { const w = ORB.per > 0 ? 2 * Math.PI / ORB.per : 0, wm = ORB.per > 0 ? 2 * Math.PI / ORB.moonPer : 0;
  ORB.qM.setFromAxisAngle(ORB.NM, wm * t); const r = _mq.setFromAxisAngle(ORB.N, w * t);
  return out.copy(MOON0).applyQuaternion(ORB.qM).applyQuaternion(r).add(PC); }
const _mq = new THREE.Quaternion(), _mv = new THREE.Vector3(), _mn = new THREE.Vector3(), _mc = new THREE.Vector3();
ORB.cDq = new THREE.Quaternion(); ORB.cPrev = new THREE.Vector3(); ORB.cOn = false;
// move a point with the moon's motion this frame (travel and turn), by the share k (0 to 1)
function moonCarry(p, k) { if (!ORB.cOn || k <= 0) return p; _mc.copy(p).sub(ORB.cPrev).applyQuaternion(ORB.cDq).add(ORB.moon).sub(p); return p.addScaledVector(_mc, k); }
// 1 in full sun, 0 in Yerushalayim's shadow, between in the penumbra; a point in Shilo's frame
function sunLitAt(p) { _mv.copy(p).sub(PC); const b = _mv.dot(SUN); if (b > 0) return 1; const q = Math.sqrt(Math.max(0, _mv.lengthSq() - b * b));
  return THREE.MathUtils.smoothstep(q, PR + 300, PR + 5000); }
const SUN_COL = new THREE.Color(0xfff1dc), SUN_DUSK = new THREE.Color(0xff9a5a);
// CD: Yerushalayim's seasons. A Yerushalayim year is an Earth year and its calendar is the laptop's, so the caps match the date you fly: the north cap is at its largest
// in mid-March and smallest in mid-September (as the Arctic's sea ice is), the south the other way round. ?season=N sets the day of the year for a test.
const SEASON = { amp: 0.03, peak: 72, day: Q.has('season') ? +Q.get('season') : (Date.now() - new Date(new Date().getFullYear(), 0, 1)) / 864e5 };
SEASON.at = d => SEASON.amp * Math.cos(2 * Math.PI * (d - SEASON.peak) / 365.25);
SEASON.say = () => { const g = SEASON.at(SEASON.day) / SEASON.amp; return g > 0.5 ? 'northern winter: north cap large, south cap small' : g < -0.5 ? 'northern summer: north cap small, south cap large' : 'between seasons: caps near middle size'; };
// CD: Yerushalayim's storm systems, four at a time, a pure function of the clock so a replay sees the same weather. Slots 0 and 1 are tropical storms (small,
// tight, from 8 to 28 deg, drifting west and curving poleward, 2.5 h lives); 2 and 3 are mid-latitude lows (broad, loose, 35 to 60 deg, drifting east,
// 3.5 h lives). Each grows, peaks halfway and fades, then the slot starts a new storm somewhere else. The date seeds them, so each day's sky differs.
const SKYWX = { life: [9000, 9000, 12600, 12600], off: [0, 4500, 2000, 8300], seed: Math.floor(SEASON.day) * 86400,
  rnd: (k, i, j) => { const x = Math.sin(k * 12.9898 + i * 78.233 + j * 37.719) * 43758.5453; return x - Math.floor(x); },
  list: [0, 1, 2, 3].map(() => ({ lat: 0, lon: 0, s: 0, deg: 0 })) };
function skyWx(t) { const U = planetMat.uniforms;
  for (let i = 0; i < 4; i++) { const L = SKYWX.life[i], T = t + SKYWX.seed + SKYWX.off[i], k = Math.floor(T / L), f = T / L - k, trop = i < 2, R = SKYWX.rnd;
    const hemi = R(k, i, 1) < 0.5 ? -1 : 1, lat0 = trop ? 0.14 + 0.35 * R(k, i, 2) : 0.61 + 0.43 * R(k, i, 2), lon0 = 6.283 * R(k, i, 3);
    const lat = hemi * (lat0 + (trop ? 0.2 : 0.1) * f * f), lon = lon0 + (trop ? -0.35 : 0.5) * f, ang = (trop ? 0.28 + 0.1 * R(k, i, 4) : 0.4 + 0.12 * R(k, i, 4)) * (0.7 + 0.3 * Math.sin(Math.PI * f));
    const s = Math.pow(Math.sin(Math.PI * f), 0.7) * (trop ? 1 : 0.55), w = SKYWX.list[i]; w.lat = lat; w.lon = lon; w.s = s; w.deg = ang * 57.3;
    U.uStorm.value[i].set(Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon), 1 - Math.cos(ang)); U.uStormS.value[i] = s; } }
const _plq = new THREE.Quaternion();
function updatePlanet(t) { planetMat.uniforms.uSunO.value.copy(SUN).applyQuaternion(planet.getWorldQuaternion(_plq).invert()); planetMat.uniforms.uT.value = t; planetMat.uniforms.uSeason.value = SEASON.at(SEASON.day + (t + ORB.at) / 86400); skyWx(t + ORB.at); planet.getWorldPosition(_pc); planetMat.uniforms.uC.value.copy(_pc); ring.material.uniforms.uC.value.copy(_pc);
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
  moon.material.uniforms.uMoonC.value.copy(ORB.moon); moon.updateMatrixWorld(true); moon.material.uniforms.uMoonM.value.makeRotationFromQuaternion(moon.quaternion);
  { const d0 = S.pos.distanceTo(ORB.moon) - MOON_R;
    ORB.carry = 1 - THREE.MathUtils.smoothstep(d0, 35000, 55000);   /* the ride-along zone; the moon passes no nearer than 71 km (surface) to the tactical range */
    // CB: the ride is the moon's whole motion, turn included, so the ground holds still under a hovering ship (in CA only the moon's travel was shared and the surface slid past at up to 70 m/s)
    ORB.cOn = false; if (ORB.prevMoon && ORB.prevQ) { ORB.cDq.copy(moon.quaternion).multiply(_mq.copy(ORB.prevQ).invert()); ORB.cPrev.copy(ORB.prevMoon); ORB.cOn = true;
      if (ORB.carry > 0 && !S.docked) { moonCarry(S.pos, ORB.carry); _mq.identity().slerp(ORB.cDq, ORB.carry); S.q.premultiply(_mq).normalize(); S.vel.applyQuaternion(_mq); } }
    _mn.copy(S.pos).sub(ORB.moon); const len = _mn.length(); _mn.multiplyScalar(1 / len); _mv.copy(_mn).applyQuaternion(_mq.copy(moon.quaternion).invert());
    const H = mtH(_mv.x, _mv.y, _mv.z), alt = len - MOON_R - H; ORB.moonD = alt; ORB.moonH = H; ORB.moonDir = (ORB.moonDir || new THREE.Vector3()).copy(_mv);
    const fl = ORB.floor ?? 35;   /* CB: the clearance kept over the ground, m */ if (alt < fl && !S.docked && !(ORB.landing && ORB.landing())) { const vn = S.vel.dot(_mn); S.pos.copy(ORB.moon).addScaledVector(_mn, MOON_R + H + fl); if (vn < 0) S.vel.addScaledVector(_mn, -vn);
      if (vn < -45 && t - (ORB.hitT || -9) > 1 && typeof playerHurt === 'function') { ORB.hitT = t; log('MOON: terrain strike at ' + Math.round(-vn) + ' m/s into the ground, ' + Math.round(S.vel.length()) + ' m/s along it'); playerHurt(Math.min(400, -vn * 2), S.pos); }
      if (t - ORB.warnT > 4) { ORB.warnT = t; say('Terrain. Pull up.'); } }
    ORB.lit = sunLitAt(S.pos); }
  ORB.prevMoon = (ORB.prevMoon || new THREE.Vector3()).copy(ORB.moon); ORB.prevQ = (ORB.prevQ || new THREE.Quaternion()).copy(moon.quaternion);
  // sunlight on your ship and the ships near you: off in Yerushalayim's shadow, warmer as the sun sinks into her atmosphere
  const lit = ORB.lit; sunLight.intensity = 4.2 * lit;   // the light stays switched on at zero: turning it off would rebuild every shader mid-flight
  { _mv.copy(S.pos).sub(PC); const b = _mv.dot(SUN), q = b > 0 ? 1e9 : Math.sqrt(Math.max(0, _mv.lengthSq() - b * b));
    sunLight.color.copy(SUN_COL).lerp(SUN_DUSK, 1 - THREE.MathUtils.smoothstep(q, PR + 3000, PR + 30000)); }
  // CL: light off the planet. The faint fill light now comes from Yerushalayim's side, blue, and as strong as the sunlit part of her that you can see, so the dark side of every hull near her has a colour and a shape
  { _mv.copy(PC).sub(S.pos); const d = _mv.length(); _mv.multiplyScalar(1 / d); const ph = 0.5 - 0.5 * _mv.dot(SUN), k = ph * Math.min(1, 2.2 * (PR / d) ** 2); fill.position.copy(_mv);
    fill.color.setRGB(0.045 + 0.10 * k, 0.07 + 0.24 * k, 0.13 + 0.56 * k); fill.intensity = 0.4 + 0.25 * lit + 1.5 * k; } }
// Shilo's day and night: orbit-time minutes when she enters and leaves Yerushalayim's shadow, a line in the log at load so a debrief can place the sunsets,
// and a plain sentence for the radio crew and the in-game Claude
{ const per = ORB.per / 60, a0 = ORB.SUN0.angleTo(toPlanet) / D2R, half = Math.asin(PR / 200000) / D2R; ORB.inM = (a0 - half) / 360 * per; ORB.outM = (a0 + half) / 360 * per;
  if (per > 0) { const f = m => ((m % per) + per) % per;
    log('orbit: Shilo ' + per.toFixed(0) + ' min round Yerushalayim, moon ' + (ORB.moonPer / 3600) + ' h; Shilo in Yerushalayim\'s shadow from ' + f(ORB.inM - ORB.at / 60).toFixed(1) + ' to ' + f(ORB.outM - ORB.at / 60).toFixed(1) + ' min, then every ' + per.toFixed(0) + ' min'); }
  else log('orbit: stopped (?orbit=0)'); }
function orbitStatus() { const per = ORB.per / 60; if (!(per > 0)) return 'orbit stopped for this test: fixed sun'; const m = ((ORB.t / 60) % per + per) % per, night = m >= ORB.inM && m < ORB.outM;
  const to = x => Math.round(((x - m) % per + per) % per);
  let s = night ? 'Shilo is in Yerushalayim\'s shadow (night), sunrise in ' + to(ORB.outM) + ' min' : 'Shilo is in sunlight, sunset in ' + to(ORB.inM) + ' min';
  if (ORB.lit < 0.5 && !night) s += '; the player is in Yerushalayim\'s shadow'; if (ORB.lit > 0.5 && night) s += '; the player is out in sunlight';
  if (ORB.moonD < 150000) s += '; the player is ' + Math.round(ORB.moonD / 1000) + ' km off the moon\'s surface';
  if (typeof RING !== 'undefined' && RING.dens > 0 && Math.abs(RING.h) < 5000) s += '; the player is in Yerushalayim\'s rings among the rocks';
  return s; }
