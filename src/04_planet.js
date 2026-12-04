// ---------- Gilad: planet, atmosphere, rings, moon. Game scale: 240 km across, station in orbit 80 km up ----------
progress(0.45, 'Spinning up Gilad...');
await nextFrame();
const PR = 120000;                                                 // planet radius, m
const toPlanet = new THREE.Vector3(0.12, -0.45, -0.88).normalize();
const PC = toPlanet.clone().multiplyScalar(200000);                // planet centre in world metres (station at origin)
const AXIS = toPlanet.clone().negate().add(new THREE.Vector3(0, 0.6, -0.4)).normalize();
const RING_IN = 160000, RING_OUT = 285000;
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
    float a = ringA(vR); if (a < 0.01) discard;
    vec3 p = vW - uC; float b = dot(p, uSun); vec3 q = p - uSun*b; float sh = (b < 0.0 && length(q) < ${PR}.0) ? 0.22 : 1.0;
    float grain = 0.8 + 0.4*vnoise(vec3(vR*0.002, 0.0, 0.0));
    vec3 col = mix(vec3(0.42,0.37,0.30), vec3(0.58,0.53,0.46), vnoise(vec3(vR*0.00012, 1.0, 2.0)))*grain*sh*0.9;
    gl_FragColor = vec4(col, a*0.6);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` }));
ring.position.copy(PC); ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), AXIS); world.add(ring);
const moon = new THREE.Mesh(new THREE.SphereGeometry(22000, 96, 48), new THREE.ShaderMaterial({ uniforms: { uSun: { value: SUN } },
  vertexShader: LOGV + 'varying vec3 vO; varying vec3 vN; void main(){ vO = normalize(position); vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);\n#include <logdepthbuf_vertex>\n}',
  fragmentShader: LOGF + NOISE_GLSL + `varying vec3 vO; varying vec3 vN; uniform vec3 uSun; void main(){
    #include <logdepthbuf_fragment>
    float c = fbm(vO*6.0), cr = smoothstep(0.55,0.6,fbm(vO*14.0+3.0)); vec3 alb = vec3(0.42,0.40,0.37)*(0.7+0.5*c) - cr*0.08;
    gl_FragColor = vec4(alb*max(dot(normalize(vN), uSun),0.0)*1.5, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` }));
moon.position.copy(PC).add(new THREE.Vector3(-420000, 160000, -260000)); world.add(moon);
const qPlanet = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), AXIS), qSpin = new THREE.Quaternion(), _pc = new THREE.Vector3();
function updatePlanet(t) { planetMat.uniforms.uT.value = t; planet.getWorldPosition(_pc); planetMat.uniforms.uC.value.copy(_pc); ring.material.uniforms.uC.value.copy(_pc);
  planet.quaternion.copy(qPlanet).multiply(qSpin.setFromAxisAngle(new THREE.Vector3(0, 1, 0), t * 0.0004)); }
