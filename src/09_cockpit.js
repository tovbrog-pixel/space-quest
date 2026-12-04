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
  for (const s of [-1, 1]) { k.add('pit', bbox(0.2, 0.14, 1.7, 0.03), [s * 0.6, 0.93, -2.0]); k.add('pit', box(0.03, 0.1, 1.7), [s * 0.71, 0.94, -2.0]); for (let i = 0; i < 6; i++) k.add('gunDark', box(0.03, 0.02, 0.05), [s * 0.6 + (i % 2 ? 0.04 : -0.04), 1.005, -2.5 + i * 0.12]); }
  k.add('pit', bbox(0.62, 0.9, 0.16, 0.05), [0, 1.36, -1.42]); k.add('pit', bbox(0.34, 0.26, 0.16, 0.05), [0, 1.86, -1.44]);   // seat back and headrest
  k.add('pit', bbox(0.6, 0.12, 0.55, 0.04), [0, 1.0, -1.72]);                                        // seat pan
  k.add('pit', bbox(1.6, 0.22, 0.42, 0.04), [0, 0.84, -2.98], [-0.7, 0, 0]);                         // low dash under the wide glass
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
const SCR = { radar: screen(0.34, 0.27, 512, 410, [-0.6, 1.0, -2.86], [-0.7, 0.25, 0]), nav: screen(0.27, 0.22, 400, 330, [-0.3, 0.98, -2.9], tilt),
  scope: screen(0.3, 0.3, 512, 512, [0, 0.99, -2.88], tilt), tgt: screen(0.27, 0.22, 400, 330, [0.3, 0.98, -2.9], tilt), stat: screen(0.34, 0.27, 512, 410, [0.6, 1.0, -2.86], [-0.7, -0.25, 0]) };
// projected display on the glass: drawn on a transparent plane that sits ahead of the eye
const hudC = document.createElement('canvas'); hudC.width = 1024; hudC.height = 1024; const hudG = hudC.getContext('2d'); const hudT = new THREE.CanvasTexture(hudC);
const hud = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), new THREE.MeshBasicMaterial({ map: hudT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
hud.position.set(0, 1.32, -3.6); hud.renderOrder = 5; cockpit.add(hud);
const brTex = canvasTex(128, 128, (g, w) => { g.strokeStyle = '#8fd0ff'; g.lineWidth = 5; const a = 30, b = 98; for (const [x, y, dx, dy] of [[a, a, 1, 1], [b, a, -1, 1], [a, b, 1, -1], [b, b, -1, -1]]) { g.beginPath(); g.moveTo(x, y + dy * 22); g.lineTo(x, y); g.lineTo(x + dx * 22, y); g.stroke(); } });
const bracket = new THREE.Sprite(new THREE.SpriteMaterial({ map: brTex, depthTest: false, transparent: true, toneMapped: false, blending: THREE.AdditiveBlending })); bracket.renderOrder = 6; bracket.visible = false; craft.add(bracket);
const capC = document.createElement('canvas'); capC.width = 1024; capC.height = 160; const capT = new THREE.CanvasTexture(capC);
const capPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.097), new THREE.MeshBasicMaterial({ map: capT, transparent: true, toneMapped: false, depthWrite: false }));
capPanel.position.set(0, 1.1, -3.0); capPanel.rotation.x = -0.45; capPanel.renderOrder = 6; cockpit.add(capPanel);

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
