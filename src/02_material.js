// ---------- worn hull material: triplanar plating, grime, chipped paint, bump from seams ----------
progress(0.05, 'Forging hull plates...');
await nextFrame();
const HT = hullTextures(TEX, 3);                                 // one seamless plate set shared by every hull
const HT2 = hullTextures(TEX, 11, { rowsMin: 3, rowsMax: 6, grime: 1.2, chips: 1.3 }); // larger, rougher plates
const HTP = hullTextures(TEX, 3, { seam: 0.35 });   // the cockpit: the same plates with seams a third as strong, since they are seen from arm's length
const TRI_VS_PARS = 'varying vec3 vObjP; varying vec3 vObjN;';
const TRI_VS = '#include <begin_vertex>\n vObjP = position; vObjN = normal;';
const TRI_FS_PARS = `varying vec3 vObjP; varying vec3 vObjN;
uniform sampler2D tAlb; uniform sampler2D tDet; uniform float uScale; uniform float uMacro;
uniform vec3 uPaint; uniform vec3 uBare; uniform vec3 uGrimeCol; uniform float uGrime; uniform float uChip; uniform float uMetal; uniform float uRough; uniform float uBump;
vec4 triS(sampler2D t, vec3 p, vec3 w){ return texture2D(t,p.zy)*w.x + texture2D(t,p.xz)*w.y + texture2D(t,p.xy)*w.z; }`;
const TRI_FS_PRE = `
vec3 tw = pow(abs(normalize(vObjN)), vec3(4.0)); tw /= (tw.x+tw.y+tw.z);
vec3 tp = vObjP / uScale;
vec4 tA = triS(tAlb, tp, tw); vec4 tD = triS(tDet, tp, tw);
vec4 tM = triS(tDet, tp * uMacro + 0.37, tw);                 // macro pass breaks up tiling on big hulls
float tGrime = clamp(max(tD.b, tM.b * 0.8) * uGrime, 0.0, 1.0);
float tChip = clamp(tD.a * uChip, 0.0, 1.0);
float tH = tD.g;
`;
function hullMat(o = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 1, envMapIntensity: o.env ?? 0.9 });
  const set = o.big ? HT2 : o.set || HT;
  const U = { tAlb: { value: set.alb }, tDet: { value: set.det }, uScale: { value: o.scale ?? 3 }, uMacro: { value: o.macro ?? 0.13 },
    uPaint: { value: new THREE.Color(o.paint ?? 0x5d646b) }, uBare: { value: new THREE.Color(o.bare ?? 0x9aa0a6) }, uGrimeCol: { value: new THREE.Color(o.grimeCol ?? 0x231d16) },
    uGrime: { value: o.grime ?? 0.8 }, uChip: { value: o.chip ?? 0.8 }, uMetal: { value: o.metal ?? 0.06 }, uRough: { value: o.rough ?? 1 }, uBump: { value: o.bump ?? 0.0035 } };
  m.userData.U = U;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + TRI_VS_PARS).replace('#include <begin_vertex>', TRI_VS);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + TRI_FS_PARS)
      .replace('#include <map_fragment>', TRI_FS_PRE + `
        vec3 base = uPaint * tA.rgb;
        base = mix(base, uBare * (0.85 + 0.3 * tA.r), tChip);
        base = mix(base, uGrimeCol, tGrime * 0.85);
        diffuseColor.rgb *= base;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(tD.r * uRough + tGrime * 0.15, 0.06, 1.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(uMetal, 0.95, tChip) * (1.0 - tGrime * 0.6);')
      .replace('#include <normal_fragment_maps>', `
        { vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition); float hx = dFdx(tH), hy = dFdy(tH);
          vec3 R1 = cross(dpy, normal), R2 = cross(normal, dpx); float det = dot(dpx, R1) * faceDirection;
          vec3 grad = sign(det) * (hx * R1 + hy * R2); normal = normalize(abs(det) * normal - grad * uBump * 6.0); }`);
  };
  m.customProgramCacheKey = () => 'hull';
  return m;
}
// palette: Israelite gunmetal with tekhelet; Midianite rust; civilian freight colours
const TEKHELET = 0x3a6fb4;
const M = {
  gun: hullMat({ paint: 0x8d949b, scale: 5.5, grime: 0.55, chip: 0.7, metal: 0.5, rough: 0.7, env: 1.2 }),                                  // fighter gunmetal
  radiator: new THREE.MeshStandardMaterial({ color: 0x241410, emissive: 0xb82a0c, emissiveIntensity: 0.3, roughness: 0.85, metalness: 0.2, side: THREE.DoubleSide }),   /* BM: radiator panels on the Gidon */
  gunDark: hullMat({ paint: 0x4c5258, scale: 5.5, metal: 0.6, rough: 0.64, grime: 0.5, env: 1.2 }),
  milDrab: hullMat({ paint: 0x4d5436, scale: 5.5, metal: 0.3, rough: 0.78, grime: 0.6, env: 0.9 }),   // olive drab for Yehoshua's hangar carts (build BC)
  pit: hullMat({ paint: 0x3a3f44, scale: 1.6, grime: 0.25, chip: 0.25, metal: 0.3, bump: 0.0015, env: 0.5, set: HTP }),   /* finer seams and a shallower bump than the hulls (bump was 0.004) */
  tek: hullMat({ paint: TEKHELET, scale: 5.5, grime: 0.5, chip: 1.0, metal: 0.45, rough: 0.7 }),
  orev: hullMat({ paint: 0x5b5048, scale: 4.5, grime: 1.7, chip: 1.6, grimeCol: 0x5a2810, bare: 0x8a8a86, }),
  orevDark: hullMat({ paint: 0x463a31, scale: 4.5, grime: 1.2, chip: 1.2, grimeCol: 0x22140a }),
  // hulls are bare and painted steel: metalness well up and grime down, so plates catch the sun and the sky
  capHull: hullMat({ paint: 0x7b838b, scale: 42, big: true, macro: 0.05, grime: 0.32, chip: 0.3, bump: 0.014, metal: 0.5, rough: 0.66, env: 1.3 }),
  capDark: hullMat({ paint: 0x4a5056, scale: 42, big: true, macro: 0.05, grime: 0.4, metal: 0.62, rough: 0.6, bump: 0.014, env: 1.3 }),
  capTek: hullMat({ paint: TEKHELET, scale: 42, big: true, grime: 0.4, chip: 0.6, metal: 0.45, rough: 0.66 }),
  stn: hullMat({ paint: 0x959ba1, scale: 70, big: true, macro: 0.045, grime: 0.42, chip: 0.35, bump: 0.016, metal: 0.5, rough: 0.7, env: 1.2 }),
  stnDark: hullMat({ paint: 0x4a5056, chip: 0.3, scale: 70, big: true, macro: 0.045, grime: 0.5, metal: 0.65, rough: 0.62, bump: 0.016, env: 1.2 }),
  stnRust: hullMat({ paint: 0x8e7656, scale: 70, big: true, macro: 0.05, grime: 0.8, chip: 0.6, grimeCol: 0x2a1a0e, metal: 0.4, rough: 0.8 }),
  hangar: hullMat({ paint: 0x5d646a, scale: 12, grime: 0.9, chip: 0.4, metal: 0.2, bump: 0.008, env: 0.6 }),        // hangar decks and liners, lit from inside
  frt: hullMat({ paint: 0x857f74, scale: 8, big: true, grime: 0.9, chip: 1.2, grimeCol: 0x261a10, metal: 0.5, rough: 0.76 }),
  frtRed: hullMat({ paint: 0x8e4636, scale: 8, big: true, grime: 1.1, chip: 1.3 }),
  frtYel: hullMat({ paint: 0xa8853a, scale: 8, big: true, grime: 1.1, chip: 1.3 }),
  frtBlu: hullMat({ paint: 0x4a6a88, scale: 8, big: true, grime: 1.1, chip: 1.3 }),
};
M.hangar.emissive.set(0x1e1c18);   // the decks carry their own light, so they read inside the shadow of the roof
const glass = new THREE.MeshPhysicalMaterial({ color: 0x9fb6c8, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.16, envMapIntensity: 1.4, side: THREE.DoubleSide, depthWrite: false });
const blackMat = new THREE.MeshStandardMaterial({ color: 0x0a0c0f, roughness: 0.6, metalness: 0.4 });
const nozzleMat = new THREE.MeshStandardMaterial({ color: 0x2a2826, roughness: 0.45, metalness: 0.9 });
// weapons: blued gun steel for barrels, copper for energy-weapon coils, a black bore, and lit emitter lenses
const steelMat = new THREE.MeshStandardMaterial({ color: 0x5b6067, roughness: 0.34, metalness: 0.95, envMapIntensity: 1.4 });
const coilMat = new THREE.MeshStandardMaterial({ color: 0xa8643a, roughness: 0.38, metalness: 1, envMapIntensity: 1.3 });
const suitMat = new THREE.MeshStandardMaterial({ color: 0x4d5645, roughness: 0.92, metalness: 0 });   // pilot's flight suit
const warnRed = new THREE.MeshStandardMaterial({ color: 0xb3261a, roughness: 0.6, metalness: 0.3 }), ordWhite = new THREE.MeshStandardMaterial({ color: 0xd6d8da, roughness: 0.5, metalness: 0.5 });   // ordnance bands and bodies
const boreMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
const lensBlue = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x7fd0ff).multiplyScalar(2.6), toneMapped: false }), lensAmber = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb060).multiplyScalar(2.2), toneMapped: false });
const hazardTex = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#c99a1e'; g.fillRect(0, 0, w, h); g.fillStyle = '#16140f';
  for (let x = -h; x < w + h; x += 48) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 24, 0); g.lineTo(x + 24 + h, h); g.lineTo(x + h, h); g.fill(); } wornAlpha(g, w, h, 0.3); });
hazardTex.wrapS = hazardTex.wrapT = THREE.RepeatWrapping;
const hazardMat = new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.75, metalness: 0.2, transparent: true, alphaTest: 0.05 });
