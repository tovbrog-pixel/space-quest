// ---------- player craft, cockpit interior, projected display on the glass, live scope and screens ----------
progress(0.78, 'Wiring the cockpit...');
await nextFrame();
const craft = new THREE.Group(); scene.add(craft);
const gidon = buildGidon(); craft.add(gidon);
const head = new THREE.Group(); craft.add(head); head.add(camera);
const EYE = new THREE.Vector3(0, 1.32, -2.0); head.position.copy(EYE);
const cockpit = new THREE.Group(); craft.add(cockpit);
const pitLight = new THREE.PointLight(0xa8c0dc, 1.2, 3.5, 1.5); pitLight.position.set(0, 1.75, -2.6); cockpit.add(pitLight);
{ const k = new Kit();
  k.add('pit', box(1.2, 0.04, 2.6), [0, 0.84, -2.25]);                                             // tub floor
  for (const s of [-1, 1]) { k.add('pit', bbox(0.2, 0.14, 1.3, 0.03), [s * 0.6, 0.93, -1.8]); k.add('pit', box(0.03, 0.1, 1.3), [s * 0.71, 0.94, -1.8]); for (let i = 0; i < 6; i++) k.add('gunDark', box(0.03, 0.02, 0.05), [s * 0.6 + (i % 2 ? 0.04 : -0.04), 1.005, -2.5 + i * 0.12]); }
  k.add('pit', bbox(0.62, 0.9, 0.16, 0.05), [0, 1.36, -1.42]); k.add('pit', bbox(0.34, 0.26, 0.16, 0.05), [0, 1.86, -1.44]);   // seat back and headrest
  k.add('pit', bbox(0.6, 0.12, 0.55, 0.04), [0, 1.0, -1.72]);                                        // seat pan
  k.add('pit', bbox(1.6, 0.22, 0.42, 0.04), [0, 0.74, -3.02], [-0.7, 0, 0]);                         // low dash under the wide glass, set down behind the screens
  k.add('pit', cylZ(0.04, 0.04, 0.05, 12), [0.58, 1.0, -2.2], [Math.PI / 2, 0, 0]);                   // side-stick base on the right console
  cockpit.add(k.build(false)); }
const stick = new THREE.Group(); stick.position.set(0.58, 1.0, -2.2); cockpit.add(stick);
{ const s1 = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.2, 10), M.pit); s1.position.y = 0.07; s1.scale.y = 0.7; stick.add(s1);
  const s2 = new THREE.Mesh(bbox(0.045, 0.1, 0.045, 0.014), blackMat); s2.position.y = 0.17; stick.add(s2); }
const throttle = new THREE.Group(); throttle.position.set(-0.6, 1.0, -2.1); cockpit.add(throttle);
{ const t1 = new THREE.Mesh(bbox(0.03, 0.14, 0.03, 0.008), M.pit); t1.position.y = 0.07; throttle.add(t1); const t2 = new THREE.Mesh(bbox(0.07, 0.05, 0.09, 0.015), blackMat); t2.position.y = 0.15; throttle.add(t2); }
// screens: canvas textures drawn a few times a second
function screen(w, h, cw, ch, pos, rot) { const c = document.createElement('canvas'); c.width = cw; c.height = ch; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); m.position.set(...pos); m.rotation.set(...rot); cockpit.add(m);
  const bez = new THREE.Mesh(bbox(w + 0.03, h + 0.03, 0.02, 0.006), M.pit); bez.position.copy(m.position); bez.rotation.copy(m.rotation); bez.translateZ(-0.012); cockpit.add(bez);
  return { c, g: c.getContext('2d'), t, m }; }
const tilt = [-0.7, 0, 0];
// screens 20% larger than the first cut, brought in front of the dash edge and curved round the pilot
const SCR = { radar: screen(0.408, 0.324, 512, 410, [-0.66, 1.05, -2.6], [-0.62, 0.55, 0]), nav: screen(0.324, 0.264, 400, 330, [-0.345, 1.02, -2.65], [-0.66, 0.16, 0]),
  scope: screen(0.36, 0.36, 512, 512, [0, 1.03, -2.68], tilt), tgt: screen(0.324, 0.264, 400, 330, [0.345, 1.02, -2.65], [-0.66, -0.16, 0]), stat: screen(0.408, 0.324, 512, 410, [0.66, 1.05, -2.6], [-0.62, -0.55, 0]) };
// projected display on the glass: drawn on a transparent plane that sits ahead of the eye
const hudC = document.createElement('canvas'); hudC.width = 1024; hudC.height = 1024; const hudG = hudC.getContext('2d'); const hudT = new THREE.CanvasTexture(hudC);
const hud = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), new THREE.MeshBasicMaterial({ map: hudT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
hud.position.set(0, 1.32, -3.6); hud.renderOrder = 5; cockpit.add(hud);
const brTex = canvasTex(128, 128, (g, w) => { g.strokeStyle = '#8fd0ff'; g.lineWidth = 5; const a = 30, b = 98; for (const [x, y, dx, dy] of [[a, a, 1, 1], [b, a, -1, 1], [a, b, 1, -1], [b, b, -1, -1]]) { g.beginPath(); g.moveTo(x, y + dy * 22); g.lineTo(x, y); g.lineTo(x + dx * 22, y); g.stroke(); } });
const bracket = new THREE.Sprite(new THREE.SpriteMaterial({ map: brTex, depthTest: false, transparent: true, toneMapped: false, blending: THREE.AdditiveBlending })); bracket.renderOrder = 6; bracket.visible = false; craft.add(bracket);
const capC = document.createElement('canvas'); capC.width = 1024; capC.height = 160; const capT = new THREE.CanvasTexture(capC);
const capPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.097), new THREE.MeshBasicMaterial({ map: capT, transparent: true, toneMapped: false, depthWrite: false }));
capPanel.position.set(0, 1.19, -2.74); capPanel.rotation.x = -0.5; capPanel.renderOrder = 6; cockpit.add(capPanel);

const CY = '#6fc8ff', AM = '#ffb347', RD = '#ff6b5a', TXT = '#e8edf2', DIM = '#8fa2b4';
function glyphG(g, kind, x, y, col, s = 1) { s *= 11; g.strokeStyle = col; g.lineWidth = 2.4; g.beginPath();
  if (kind === 'F') { g.moveTo(x, y - s); g.lineTo(x + s, y); g.lineTo(x, y + s); g.lineTo(x - s, y); g.closePath(); }
  else if (kind === 'W') g.rect(x - s * 0.85, y - s * 0.85, s * 1.7, s * 1.7);
  else if (kind === 'S') for (let i = 0; i <= 6; i++) { const a = i * Math.PI / 3; i ? g.lineTo(x + s * Math.cos(a), y + s * Math.sin(a)) : g.moveTo(x + s, y); }
  else { g.moveTo(x, y - s); g.lineTo(x + s, y + s * 0.8); g.lineTo(x - s, y + s * 0.8); g.closePath(); }
  g.stroke(); }
function drawScope(emitters, jam) { const { g, c } = SCR.scope, W = c.width, cx = W / 2, cy = W / 2, R = W * 0.44;
  g.fillStyle = '#04090d'; g.fillRect(0, 0, W, W);
  const gr = g.createRadialGradient(cx, cy, 0, cx, cy, R); gr.addColorStop(0, '#0b1a24'); gr.addColorStop(1, '#050b10'); g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
  g.strokeStyle = 'rgba(111,200,255,.25)'; g.lineWidth = 1.5; for (const f of [0.33, 0.66]) { g.beginPath(); g.arc(cx, cy, R * f, 0, 7); g.stroke(); }
  g.strokeStyle = 'rgba(111,200,255,.6)'; for (let a = 0; a < 360; a += 30) { const t = (a - 90) * D2R, r1 = R * (a % 90 ? 0.9 : 0.84); g.beginPath(); g.moveTo(cx + r1 * Math.cos(t), cy + r1 * Math.sin(t)); g.lineTo(cx + R * Math.cos(t), cy + R * Math.sin(t)); g.stroke(); }
  for (const e of emitters) { const t = (e.brg - 90) * D2R, d = R * (1 - e.str * 0.8), x = cx + d * Math.cos(t), y = cy + d * Math.sin(t);
    g.globalAlpha = 0.45 + 0.55 * e.blink; g.strokeStyle = e.col; g.beginPath(); g.moveTo(cx + R * 0.97 * Math.cos(t), cy + R * 0.97 * Math.sin(t)); g.lineTo(x + 14 * Math.cos(t), y + 14 * Math.sin(t)); g.stroke();
    glyphG(g, e.kind, x, y, e.col); g.globalAlpha = 1; }
  g.fillStyle = TXT; g.beginPath(); g.moveTo(cx, cy - 10); g.lineTo(cx + 8, cy + 7); g.lineTo(cx, cy + 3); g.lineTo(cx - 8, cy + 7); g.fill();
  g.font = "700 22px 'Space Grotesk', sans-serif"; g.textAlign = 'center'; g.fillStyle = jam ? AM : CY; g.fillText(jam ? 'JAMMED' : 'CLEAR', cx, W - 12);
  SCR.scope.t.needsUpdate = true; }

// local traffic list: projected on the left of the glass, toggled with L (left Y in VR); drawn from squawks and your own sensors
const listC = document.createElement('canvas'); listC.width = 768; listC.height = 1024; const listG = listC.getContext('2d'); const listT = new THREE.CanvasTexture(listC); listT.colorSpace = THREE.SRGBColorSpace;
const listPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.373), new THREE.MeshBasicMaterial({ map: listT, transparent: true, depthWrite: false, toneMapped: false }));
// about half the earlier area
listPanel.position.set(-0.4, 1.38, -2.56); listPanel.rotation.set(-0.05, 0.62, 0); listPanel.renderOrder = 6; listPanel.visible = false; cockpit.add(listPanel);
// target camera: a stabilised gimbal in the nose renders the target into a small texture; the target screen shows it as grainy monochrome
const podRT = new THREE.WebGLRenderTarget(320, 256, { depthBuffer: true });
const podCam = new THREE.PerspectiveCamera(5, 320 / 256, 0.5, 3e6); scene.add(podCam);
const podMat = new THREE.ShaderMaterial({ toneMapped: false,
  uniforms: { tCam: { value: podRT.texture }, tOver: { value: SCR.tgt.t }, uTime: { value: 0 }, uLost: { value: 0 }, uOn: { value: 0 } },
  vertexShader: '#include <common>\n#include <logdepthbuf_pars_vertex>\nvarying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);\n#include <logdepthbuf_vertex>\n}',
  fragmentShader: `#include <logdepthbuf_pars_fragment>
    uniform sampler2D tCam, tOver; uniform float uTime, uLost, uOn; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      #include <logdepthbuf_fragment>
      vec2 uv = vUv; float row = floor(uv.y * 128.0);
      uv.x += (h(vec2(row, floor(uTime * 24.0))) - 0.5) * 0.06 * uLost;                         // torn lines while the track is broken
      vec3 c = texture2D(tCam, uv).rgb; float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); l = l / (1.0 + l) * 1.5; l = pow(clamp(l, 0.0, 1.0), 0.5);
      l += (h(floor(vUv * vec2(320.0, 256.0)) + fract(uTime * 7.3) * 91.0) - 0.5) * 0.14;      // sensor grain
      l *= 0.9 + 0.1 * sin(vUv.y * 256.0 * 3.14159);                                             // scan lines
      float st = h(floor(vUv * vec2(160.0, 128.0)) + floor(uTime * 30.0) * 7.0);
      l = mix(l, st * 0.8, clamp(uLost, 0.0, 1.0) * 0.85); l = mix(st * 0.08, l, uOn);
      vec2 q = vUv - 0.5; l *= 1.0 - dot(q, q) * 0.9;
      vec3 col = vec3(0.80, 0.94, 0.86) * l; vec4 ov = texture2D(tOver, vUv); col = mix(col, ov.rgb, ov.a);
      gl_FragColor = vec4(col, 1.0);
      #include <colorspace_fragment>
    }` });
SCR.tgt.m.material = podMat;

// comm menu: a small panel on the glass, low and left of centre, open only while choosing a call
const commC = document.createElement('canvas'); commC.width = 640; commC.height = 400; const commG = commC.getContext('2d'); const commT = new THREE.CanvasTexture(commC); commT.colorSpace = THREE.SRGBColorSpace;
const commPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.15), new THREE.MeshBasicMaterial({ map: commT, transparent: true, depthWrite: false, toneMapped: false }));
commPanel.position.set(-0.19, 1.27, -2.62); commPanel.rotation.set(-0.15, 0.3, 0); commPanel.renderOrder = 6; commPanel.visible = false; cockpit.add(commPanel);
