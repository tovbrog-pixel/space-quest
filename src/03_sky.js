// ---------- sky: nebula and stars baked once into a cube map, used as background and as reflections ----------
progress(0.3, 'Painting the nebula...');
await nextFrame();
const NOISE_GLSL = `
float hash3(vec3 p){ p = fract(p*0.3183099+.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vnoise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(hash3(i+vec3(0,0,0)),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float f=0.0, a=0.5; for(int i=0;i<6;i++){ f+=a*vnoise(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=0.5; } return f; }`;
const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uSun: { value: SUN.clone() } },   /* baked once at orbit time 0; the bake turns with the stars */
  vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: NOISE_GLSL + `varying vec3 vD; uniform vec3 uSun;
  void main(){ vec3 d = normalize(vD);
    float band = exp(-pow(dot(d, normalize(vec3(0.25,0.9,0.35)))*2.2, 2.0));          // a faint galactic band
    float n1 = fbm(d*2.2 + 3.0), n2 = fbm(d*4.5 + vec3(5.0,1.0,2.0)), dust = fbm(d*9.0+11.0);
    vec3 neb = vec3(0.034,0.021,0.042)*smoothstep(0.42,0.9,n1) + vec3(0.012,0.028,0.036)*smoothstep(0.5,0.95,n2);   // CL: a third of CK's strength, and nearer grey, so hulls and stars carry the picture
    neb *= 0.14 + band*0.5; neb *= 1.0 - smoothstep(0.45,0.75,dust)*0.7;
    vec3 col = neb + vec3(0.024,0.022,0.021)*band*(1.0 - 0.85*smoothstep(0.42,0.66,dust))*(0.6 + 0.8*n2);   // the galactic band, warm and split by dust lanes
    float s = max(dot(d, uSun), 0.0); col += vec3(1.0,0.85,0.6)*pow(s,350.0)*1.5 + vec3(0.25,0.18,0.12)*pow(s,8.0)*0.08;
    gl_FragColor = vec4(col, 1.0); }` });
const skyScene = new THREE.Scene();
skyScene.add(new THREE.Mesh(new THREE.SphereGeometry(100, 64, 32), skyMat));
{ // stars: magnitude-weighted points, a few bright ones with tint
  const N = [12000, 26000, 26000][quality], k0 = quality ? 1 : 0.55, p = new Float32Array(N * 3), c = new Float32Array(N * 3), s = new Float32Array(N); SEED = 42;
  for (let i = 0; i < N; i++) { let u = rnd() * 2 - 1, t = rnd() * Math.PI * 2; if (i % 5 < 2) { const a = rnd() * 6.2832, w = (rnd() + rnd() + rnd() - 1.5) * 0.34, q = Math.sqrt(1 - w * w), n = new THREE.Vector3(0.25, 0.9, 0.35).normalize(), e1 = new THREE.Vector3(1, 0, 0).cross(n).normalize(), e2 = n.clone().cross(e1); const d = e1.multiplyScalar(Math.cos(a) * q).addScaledVector(e2, Math.sin(a) * q).addScaledVector(n, w).normalize(); u = d.y; t = Math.atan2(d.z, d.x); }   /* CL: two in five crowd the galactic band */ const r = Math.sqrt(1 - u * u);
    p.set([r * Math.cos(t) * 90, u * 90, r * Math.sin(t) * 90], i * 3);
    const m = Math.pow(rnd(), 22), tint = rnd(); const b = 0.10 + 0.5 * Math.pow(rnd(), 5) + m * 3.2;   /* CL: many faint points, and about one in fifty bright (CK drew 9,000 of much the same size) */
    c.set(tint < 0.2 ? [b, b * 0.85, b * 0.7] : tint > 0.85 ? [b * 0.8, b * 0.9, b] : [b, b, b], i * 3); s[i] = (1.9 + m * 3.4) * k0; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('size', new THREE.BufferAttribute(s, 1));
  skyScene.add(new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true,
    vertexShader: 'attribute float size; varying vec3 vC; void main(){ vC = color; gl_PointSize = size; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'varying vec3 vC; void main(){ float d = length(gl_PointCoord-0.5); float a = smoothstep(0.5,0.0,d); gl_FragColor = vec4(vC*a*a*1.5, 1.0); }' })));
}
const cubeRT = new THREE.WebGLCubeRenderTarget([1024, 2048, 2048][quality], { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
const cubeCam = new THREE.CubeCamera(1, 1000, cubeRT); skyScene.add(cubeCam);
// the bake is a function so it can run again after a graphics context loss, which empties both maps
function bakeSky() { cubeCam.update(renderer, skyScene); scene.background = cubeRT.texture;
  const pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromCubemap(cubeRT.texture).texture; }
bakeSky();
scene.environmentIntensity = 1.7;
// the star itself: a hot disc with a soft corona that tracks the sun direction at infinity
const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(256, 256, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  gr.addColorStop(0, 'rgba(255,255,250,1)'); gr.addColorStop(0.06, 'rgba(255,246,220,1)'); gr.addColorStop(0.12, 'rgba(255,200,140,0.45)'); gr.addColorStop(0.4, 'rgba(255,170,110,0.08)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, w); }), blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
sunSprite.scale.setScalar(160000); sunSprite.renderOrder = -1; scene.add(sunSprite);
