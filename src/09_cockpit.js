// ---------- player craft, cockpit interior, projected display on the glass, live scope and screens ----------
progress(0.78, 'Wiring the cockpit...');
await nextFrame();
const craft = new THREE.Group(); scene.add(craft);
const gidon = buildGidon({ pit: true, stores: 'ew', live: true }); craft.add(gidon);   // your ship carries the jammer pod and the target-camera pod it uses
// muzzle flashes at the wingtip cannons and the chin guns
const MUZZLES = [[3.35, -0.53, -2.55], [-3.35, -0.53, -2.55], [0.95, -0.52, -6.3], [-0.95, -0.52, -6.3]].map(p => glow(0x9fd8ff, 2.4, p, gidon, 0));
const head = new THREE.Group(); craft.add(head);
// headPush sits between the seat frame (head) and the headset camera. It carries only the canopy stop below, so the hands and the recentre maths never see it.
const headPush = new THREE.Group(); head.add(headPush); headPush.add(camera);
const EYE = new THREE.Vector3(0, 1.32, -2.0); head.position.copy(EYE);
const cockpit = new THREE.Group(); craft.add(cockpit);
const pitLight = new THREE.PointLight(0xa8c0dc, 1.2, 3.5, 1.5); pitLight.position.set(0, 1.75, -2.6); cockpit.add(pitLight);
suitMat.emissive.set(0x0e120c);   // the legs carry a little of their own light so they read in the foot well, without a second lamp
{ const k = new Kit();
  // A seated pilot's eye is about 0.78 m above the seat pan and 1.05 m above his heels. The first tub put the floor 0.48 m below the eye,
  // which read as waist height in the headset. Floor, seat and consoles now sit at their true heights under EYE (y 1.32).
  const FLOOR = 0.27, PAN = 0.54, CON = 0.82, NOSE_COAM = 0.74;   /* coaming was at 0.86 until 11 Dec 2026 and hid the nose, which sits 15 to 19 deg below the eye line */
  k.add('pit', box(1.5, 0.04, 2.9), [0, FLOOR - 0.02, -2.3]);                                       // tub floor, top at FLOOR
  for (let z = -3.4; z <= -1.2; z += 0.22) k.add('gunDark', box(1.1, 0.012, 0.03), [0, FLOOR + 0.006, z]);   // tread strips
  for (const s of [-1, 1]) { k.add('pit', bbox(0.22, CON - FLOOR, 1.9, 0.03), [s * 0.62, (CON + FLOOR) / 2, -2.05]);   // side consoles, floor to elbow height
    k.add('pit', box(0.03, 0.14, 2.3), [s * 0.74, CON + 0.07, -2.2]);                               // cockpit sill, kept low so you can see your wings and the outboard guns
    for (let i = 0; i < 8; i++) k.add('gunDark', box(0.03, 0.02, 0.05), [s * 0.62 + (i % 2 ? 0.04 : -0.04), CON + 0.008, -2.75 + i * 0.12]);   // switch rows
    k.add('gunDark', bbox(0.16, 0.05, 0.3, 0.015), [s * 0.34, FLOOR + 0.04, -3.05], [0.35, 0, 0]); }   // footrests
  k.add('pit', bbox(0.62, 0.84, 0.16, 0.05), [0, 0.93, -1.42]); k.add('pit', bbox(0.3, 0.22, 0.14, 0.05), [0, 1.33, -1.43]);   // seat back and headrest, both under the glass
  for (const s of [-1, 1]) k.add('steel', box(0.03, 1.02, 0.04), [s * 0.2, FLOOR + 0.51, -1.32]);   // seat rails, floor to the top of the seat back
  // rear deck: closes the tub behind the seat and carries the canopy hoop, so nothing behind you hangs in space
  k.add('pit', box(1.5, CON - FLOOR, 0.05), [0, (CON + FLOOR) / 2, -1.28]);                           // bulkhead behind the seat
  for (const [z0, z1, w] of [[-1.3, -0.95, 1.52], [-0.95, -0.6, 1.3], [-0.6, -0.3, 0.98], [-0.3, -0.12, 0.6]]) k.add('pit', bbox(w, 0.16, z1 - z0, 0.02), [0, CON + 0.06, (z0 + z1) / 2]);
  k.add('gunDark', bbox(0.42, 0.14, 0.3, 0.02), [-0.3, CON + 0.2, -1.0]); k.add('gunDark', bbox(0.3, 0.1, 0.26, 0.02), [0.34, CON + 0.18, -0.98]); k.add('steel', cylZ(0.035, 0.035, 0.5, 10), [0.05, CON + 0.17, -0.62]);   // avionics boxes and an oxygen bottle bolted to the deck
  for (const s of [-1, 1]) k.add('pit', box(0.03, 0.14, 0.3), [s * 0.74, CON + 0.07, -1.18]);         // sill carried back to the rear deck
  k.add('pit', bbox(0.6, 0.12, 0.6, 0.04), [0, PAN - 0.06, -1.78]); k.add('pit', bbox(0.5, PAN - FLOOR - 0.12, 0.4, 0.03), [0, (PAN - 0.12 + FLOOR) / 2, -1.7]);   // seat pan on its pedestal
  k.add('pit', bbox(1.7, 0.2, 0.3, 0.04), [0, NOSE_COAM, -3.1], [-0.5, 0, 0]);                      // coaming behind the screens, its top below your sight line to the nose
  k.add('pit', bbox(1.5, 0.55, 0.06, 0.02), [0, 0.56, -3.25]);                                      // forward bulkhead under the coaming
  k.add('pit', cylZ(0.04, 0.04, 0.05, 12), [0.6, CON, -2.25], [Math.PI / 2, 0, 0]);                 // side-stick base on the right console
  // no pilot's legs or lap in the cockpit: Tov found them distracting (7 December 2026)
  // ----- canopy structure, kept light: one slim bow just ahead of your head, one hoop behind it, nothing along the centreline -----
  // The glass is the half-ellipsoid built in 06_fighters.js: centre (0, 0.86, -2.2), radii 0.98 x 0.62 x 2.1. The frames follow its inside face.
  MATS.frame ||= new THREE.MeshStandardMaterial({ color: 0x2b3037, roughness: 0.48, metalness: 0.65, envMapIntensity: 1.2 });   // painted canopy frame, plain so no hull plating shows on it
  const arch = (z, rad, mat = 'frame') => { const f = Math.sqrt(1 - ((z + 2.2) / 2.1) ** 2) * 0.985, pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40 * Math.PI; pts.push(new THREE.Vector3(0.98 * f * Math.cos(t), 0.86 + 0.62 * f * Math.sin(t), z)); }
    k.add(mat, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, rad, 8)); return (t, in_ = 0) => new THREE.Vector3((0.98 * f - in_) * Math.cos(t), 0.86 + (0.62 * f - in_) * Math.sin(t), z); };
  const bow = arch(-2.32, 0.012), hoop = arch(-1.52, 0.015);                // the bow is a third of a metre from your eyes, so 2.4 cm of tube reads as a slim bar
  for (const s of [-1, 1]) { k.add('gunDark', bbox(0.05, 0.035, 0.09, 0.008), bow(Math.PI / 2 - s * 1.42, 0.01).toArray()); k.add('gunDark', bbox(0.06, 0.04, 0.1, 0.008), hoop(Math.PI / 2 - s * 1.42, 0.012).toArray());   // foot fittings on the sill
    // canopy latch levers on the rear hoop, striped
    k.add('hazard', new THREE.BoxGeometry(0.03, 0.11, 0.03), hoop(Math.PI / 2 - s * 1.0, 0.035).toArray(), [0, 0, s * 0.9]); }
  { const top = bow(Math.PI / 2, 0.034);                                     // standby compass under the middle of the bow
    k.add('black', box(0.008, 0.03, 0.008), [top.x, top.y + 0.018, top.z]); k.add('black', new THREE.SphereGeometry(0.02, 14, 10), top.toArray()); k.add('glass', new THREE.SphereGeometry(0.023, 14, 10), top.toArray()); k.add('steel', new THREE.TorusGeometry(0.021, 0.003, 6, 20), top.toArray());
    const hp = bow(Math.PI / 2 - 0.95, 0.03), hpts = [[-0.05, 0], [-0.035, -0.045], [0.035, -0.045], [0.05, 0]].map(([a, b]) => new THREE.Vector3(hp.x + a * 0.6, hp.y + b + a * 0.8, hp.z));   // grab handle, right of centre
    k.add('steel', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hpts), 16, 0.007, 6)); }
  cockpit.add(k.build(false));
  // data plate, brass, stamped in Hebrew and English, rubbed by years of gloves
  { const t = canvasTex(256, 128, (g, W, H) => { g.fillStyle = '#8a744a'; g.fillRect(0, 0, W, H); SEED = 77; for (let i = 0; i < 260; i++) { g.strokeStyle = `rgba(${rnd() < 0.5 ? '40,30,15' : '200,180,130'},${0.1 + rnd() * 0.2})`; g.beginPath(); const x = rnd() * W, y = rnd() * H; g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 40, y + (rnd() - 0.5) * 8); g.stroke(); }
      g.strokeStyle = '#2a2114'; g.lineWidth = 3; g.strokeRect(5, 5, W - 10, H - 10); g.fillStyle = '#1e170c'; g.textAlign = 'center'; g.font = '700 30px "Noto Sans Hebrew", Oxanium, sans-serif'; g.fillText('גדעון 41  GIDON 41', W / 2, 44);
      g.font = '600 17px Oxanium, sans-serif'; g.fillText('SHILO YARD  מספנת שילה', W / 2, 74); g.fillText('FREE COMPANY REG. 041', W / 2, 100); for (const [x, y] of [[14, 14], [W - 14, 14], [14, H - 14], [W - 14, H - 14]]) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); } }); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.055), new THREE.MeshStandardMaterial({ map: t, roughness: 0.45, metalness: 0.7 })); /* CA (Tov, BZ flight 17 Dec: the gold name plate "should not be on the canopy"; "bolted to the panel right behind the throttle"): it lay on the left leg of the canopy bow. It now lies flat on the left console just aft of the throttle, with a bolt at each corner. */
    m.position.set(-0.62, 0.8235, -2.0); m.rotation.set(-Math.PI / 2, 0, 0); cockpit.add(m);
    for (const [bx, bz] of [[-0.049, -0.0215], [0.049, -0.0215], [-0.049, 0.0215], [0.049, 0.0215]]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0032, 0.003, 6), steelMat); b.position.set(-0.62 + bx, 0.825, -2.0 + bz); cockpit.add(b); } }
  // the glass itself, made faintly visible from inside: a touch of tint where you look along it, fine scratches, and a glint that swings round as you turn toward the sun
  // CL: the tint and the standing scratches are a fifth of what they were. They lifted black sky to a mid grey from your seat; the glint toward the sun is unchanged
  { const scr = canvasTex(1024, 512, (g, W, H) => { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); SEED = 91; g.lineWidth = 1; for (let i = 0; i < 900; i++) { g.strokeStyle = `rgba(255,255,255,${0.12 + rnd() * 0.5})`; const x = rnd() * W, y = rnd() * H, r = 20 + rnd() * 260, a0 = rnd() * 7; g.beginPath(); g.arc(x, y, r, a0, a0 + 0.04 + rnd() * 0.22); g.stroke(); } });
    scr.wrapS = scr.wrapT = THREE.RepeatWrapping;
    const geo = new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2); geo.scale(0.965, 0.61, 2.07);
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uScr: { value: scr }, uSun: { value: SUN } },
      vertexShader: LOGV + `varying vec3 vW; varying vec3 vN; varying vec2 vU; void main(){ vU = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w;
        #include <logdepthbuf_vertex>
        }`,
      fragmentShader: LOGF + `uniform sampler2D uScr; uniform vec3 uSun; varying vec3 vW; varying vec3 vN; varying vec2 vU; void main(){
        #include <logdepthbuf_fragment>
        vec3 V = normalize(vW - cameraPosition); float edge = 1.0 - abs(dot(normalize(vN), V)), d = max(dot(V, uSun), 0.0), s = texture2D(uScr, vU * vec2(3.0, 1.5)).r;
        vec3 c = vec3(0.5, 0.7, 0.86) * (0.010 * edge * edge * edge) + vec3(1.0, 0.95, 0.86) * (0.2 * pow(d, 28.0) + s * (0.55 * pow(d, 7.0) + 0.0025));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
        }` });
    const shell = new THREE.Mesh(geo, mat); shell.position.set(0, 0.86, -2.2); shell.renderOrder = 4; cockpit.add(shell); } }
const stick = new THREE.Group(); stick.position.set(0.6, 0.82, -2.25); cockpit.add(stick);
{ const s1 = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.2, 10), M.pit); s1.position.y = 0.07; s1.scale.y = 0.7; stick.add(s1);
  const s2 = new THREE.Mesh(bbox(0.045, 0.1, 0.045, 0.014), blackMat); s2.position.y = 0.17; stick.add(s2); }
const throttle = new THREE.Group(); throttle.position.set(-0.62, 0.82, -2.15); cockpit.add(throttle);
{ const t1 = new THREE.Mesh(bbox(0.03, 0.14, 0.03, 0.008), M.pit); t1.position.y = 0.07; throttle.add(t1); const t2 = new THREE.Mesh(bbox(0.07, 0.05, 0.09, 0.015), blackMat); t2.position.y = 0.15; throttle.add(t2); }
// screens: canvas textures drawn a few times a second
function screen(w, h, cw, ch, pos, rot) { const c = document.createElement('canvas'); c.width = cw; c.height = ch; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); m.position.set(...pos); m.rotation.set(...rot); cockpit.add(m);
  const bez = new THREE.Mesh(bbox(w + 0.03, h + 0.03, 0.02, 0.006), M.pit); bez.position.copy(m.position); bez.rotation.copy(m.rotation); bez.translateZ(-0.012); cockpit.add(bez);
  return { c, g: c.getContext('2d'), t, m }; }
const tilt = [-0.7, 0, 0];
// screens 20% larger than the first cut, brought in front of the dash edge and curved round the pilot
// Layout: the five screens sit on an arc centred on the pilot's eye, each turned square to it, with a gap between neighbours.
// The first layout overlapped: the nav and target screens covered the inner edges of the radar and status screens.
const ARC_R = 0.84, ARC_DOWN = 0.36, SCOPE_DOWN = 0.56;   /* the centre plot sits lower than the side screens (11 Dec 2026): at 0.36 its disc covered 8 to 33 deg below the eye line straight ahead, the band where your own nose shows over the dash. Its top edge is now under 20 deg, so the nose (15 to 19 deg down) shows above it. */   // metres from the eye; radians below the horizon to the screen centres
function arcPlace(m, yawDeg, down = ARC_DOWN, R = ARC_R) { const a = yawDeg * D2R, hd = R * Math.cos(down); m.position.set(EYE.x + Math.sin(a) * hd, EYE.y - R * Math.sin(down), EYE.z - Math.cos(a) * hd); m.lookAt(EYE); return m; }
function arcScreen(w, h, cw, ch, yawDeg, down = ARC_DOWN) { const s = screen(w, h, cw, ch, [0, 0, 0], [0, 0, 0]), bez = cockpit.children[cockpit.children.length - 1]; arcPlace(s.m, yawDeg, down);
  bez.quaternion.copy(s.m.quaternion); bez.position.copy(s.m.position).addScaledVector(new THREE.Vector3(0, 0, -1).applyQuaternion(s.m.quaternion), 0.012); s.bez = bez; return s; }
// Left to right from 6 Dec 2026: navigation (outboard), the traffic list on its own tall screen, the fused tactical plot (centre), target camera, status.
// The old left radar screen is gone: its picture and the warning scope's were merged into the centre plot, and the warning job moved to a small receiver on the coaming.
const SCR = { nav: arcScreen(0.408, 0.336, 400, 330, -54.5), scope: arcScreen(0.36, 0.36, 512, 512, 0, SCOPE_DOWN), tgt: arcScreen(0.324, 0.264, 400, 330, 25.5), stat: arcScreen(0.408, 0.324, 512, 410, 53.5) };
// The centre plot is round (Tov, 7 Dec 2026): a disc screen in a round bezel, 36 cm across as before. Its square canvas maps onto the disc,
// so touch positions on the plot are unchanged; the canvas corners simply fall outside the glass.
SCR.scope.m.geometry.dispose(); SCR.scope.m.geometry = new THREE.CircleGeometry(0.18, 96); SCR.scope.bez.geometry.dispose(); SCR.scope.bez.geometry = new THREE.CylinderGeometry(0.196, 0.196, 0.02, 96).rotateX(Math.PI / 2);
// warning receiver: a round scope high on the coaming, right of the centre screen and close to the eye line, so a glance costs nothing.
// Build AK: 13 cm across (was 9.4), with a strip below for the LOCK and MISSILE words and the MUTE button, so no word sits on the strobes.
const rwrC = document.createElement('canvas'); rwrC.width = 256; rwrC.height = 320; const rwrG = rwrC.getContext('2d'), rwrT = new THREE.CanvasTexture(rwrC); rwrT.colorSpace = THREE.SRGBColorSpace;
const rwrM = arcPlace(new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.1625), new THREE.MeshBasicMaterial({ map: rwrT, transparent: true, toneMapped: false })), 17.5, 0.112, 0.8); rwrM.renderOrder = 5; cockpit.add(rwrM);
{ const can = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.076, 0.06, 32), M.pit); can.quaternion.copy(rwrM.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0))); can.position.copy(rwrM.position).addScaledVector(new THREE.Vector3(0, 1, 0).applyQuaternion(rwrM.quaternion), 0.01625).addScaledVector(new THREE.Vector3(0, 0, -1).applyQuaternion(rwrM.quaternion), 0.032); cockpit.add(can);
  const strip = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.034, 0.02), M.pit); strip.quaternion.copy(rwrM.quaternion); strip.position.copy(rwrM.position).addScaledVector(new THREE.Vector3(0, 1, 0).applyQuaternion(rwrM.quaternion), -0.064).addScaledVector(new THREE.Vector3(0, 0, -1).applyQuaternion(rwrM.quaternion), 0.012); cockpit.add(strip); }
// projected display on the glass: drawn on a transparent plane that sits ahead of the eye
const hudC = document.createElement('canvas'); hudC.width = 1024; hudC.height = 1024; const hudG = hudC.getContext('2d'); const hudT = new THREE.CanvasTexture(hudC);
const hud = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), new THREE.MeshBasicMaterial({ map: hudT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
hud.position.set(0, 1.32, -3.6); hud.renderOrder = 5; cockpit.add(hud);
const brTex = canvasTex(128, 128, (g, w) => { g.strokeStyle = '#8fd0ff'; g.lineWidth = 5; const a = 30, b = 98; for (const [x, y, dx, dy] of [[a, a, 1, 1], [b, a, -1, 1], [a, b, 1, -1], [b, b, -1, -1]]) { g.beginPath(); g.moveTo(x, y + dy * 22); g.lineTo(x, y); g.lineTo(x + dx * 22, y); g.stroke(); } });
// lead sight: a ring drawn where to aim so your shots meet the target. Blue while the guns would miss, red when they would hit.
const leadTex = canvasTex(128, 128, (g, w) => { g.strokeStyle = '#ffffff'; g.lineWidth = 7; g.beginPath(); g.arc(64, 64, 46, 0, 7); g.stroke(); g.lineWidth = 5; for (const a of [0, 1.571, 3.142, 4.712]) { g.beginPath(); g.moveTo(64 + Math.cos(a) * 46, 64 + Math.sin(a) * 46); g.lineTo(64 + Math.cos(a) * 60, 64 + Math.sin(a) * 60); g.stroke(); } g.beginPath(); g.arc(64, 64, 4, 0, 7); g.fillStyle = '#ffffff'; g.fill(); });
const leadRing = new THREE.Sprite(new THREE.SpriteMaterial({ map: leadTex, depthTest: false, transparent: true, toneMapped: false })); leadRing.renderOrder = 7; leadRing.visible = false;
const bracket = new THREE.Sprite(new THREE.SpriteMaterial({ map: brTex, depthTest: false, transparent: true, toneMapped: false, blending: THREE.AdditiveBlending })); bracket.renderOrder = 6; bracket.visible = false; craft.add(bracket); craft.add(leadRing);
const capC = document.createElement('canvas'); capC.width = 1024; capC.height = 160; const capT = new THREE.CanvasTexture(capC);
const capPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.097), new THREE.MeshBasicMaterial({ map: capT, transparent: true, toneMapped: false, depthWrite: false }));
capPanel.position.set(0, 1.245, -2.86); capPanel.rotation.x = -0.2; capPanel.renderOrder = 6; cockpit.add(capPanel);

const CY = '#6fc8ff', AM = '#ffb347', RD = '#ff6b5a', TXT = '#e8edf2', DIM = '#8fa2b4';
function glyphG(g, kind, x, y, col, s = 1) { s *= 11; g.strokeStyle = col; g.lineWidth = 2.4; g.beginPath();
  if (kind === 'F') { g.moveTo(x, y - s); g.lineTo(x + s, y); g.lineTo(x, y + s); g.lineTo(x - s, y); g.closePath(); }
  else if (kind === 'W') g.rect(x - s * 0.85, y - s * 0.85, s * 1.7, s * 1.7);
  else if (kind === 'S') for (let i = 0; i <= 6; i++) { const a = i * Math.PI / 3; i ? g.lineTo(x + s * Math.cos(a), y + s * Math.sin(a)) : g.moveTo(x + s, y); }
  else { g.moveTo(x, y - s); g.lineTo(x + s, y + s * 0.8); g.lineTo(x - s, y + s * 0.8); g.closePath(); }
  g.stroke(); }
// The warning receiver shows who is radiating, by bearing; a stronger signal sits nearer the centre. Friendly sets are dim and steady. A hostile is red.
// Each hostile strobe carries its type letter at the tip (build AK): S search, T track (fire control on you), J jammer, U an emitter you hold no intel on.
// A hostile with its guns on you is ringed and tied to the centre by a line; a lock your jamming holds off shows a dashed amber ring. A missile homing on you is a flashing cross marked M.
// The strip below the scope carries CLEAR, LOCK or MISSILE, and the MUTE button.
function drawRwr(emitters, st) { const g = rwrG, W = 256, cx = W / 2, cy = W / 2, R = W * 0.47, fl = (clockT * 5 | 0) % 2 === 0; g.clearRect(0, 0, W, 320);
  g.fillStyle = '#04090d'; g.beginPath(); g.arc(cx, cy, R + 4, 0, 7); g.fill(); g.strokeStyle = st.lvl === 3 && fl ? '#ff3b30' : st.lvl === 2 ? AM : 'rgba(111,200,255,.7)'; g.lineWidth = st.lvl >= 2 ? 6 : 3; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke();
  g.strokeStyle = 'rgba(111,200,255,.25)'; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy, R * 0.5, 0, 7); g.stroke();
  g.strokeStyle = 'rgba(111,200,255,.6)'; g.lineWidth = 2; for (let a = 0; a < 360; a += 90) { const t = (a - 90) * D2R; g.beginPath(); g.moveTo(cx + R * 0.86 * Math.cos(t), cy + R * 0.86 * Math.sin(t)); g.lineTo(cx + R * Math.cos(t), cy + R * Math.sin(t)); g.stroke(); }
  // Every radar in range shows as a strobe on its bearing from the nose: red hostile, green friendly, white for an emitter the IFF cannot place.
  // A nearer radar draws a longer, brighter strobe: 1.5 km fills about three quarters of the radius, 10 km about two fifths, 60 km a stub. Each strobe flares as that radar's beam sweeps across you.
  const tags = [];
  for (const e of emitters) { const t = (e.brg - 90) * D2R, ct = Math.cos(t), sn = Math.sin(t), r0 = 16, r1 = r0 + (R * 0.94 - r0) * e.rs, col = e.letter === 'U' ? '#e6c98a' : e.hostile ? '#ff4a3a' : e.fr ? '#5ee07a' : '#e8eef2';
    if (e.jam) { g.globalAlpha = 0.55; g.strokeStyle = col; g.lineWidth = 2; for (let k = -3; k <= 3; k++) { const tk = t + k * 0.05, rr = r1 * (0.75 + 0.25 * (((clockT * 9 + k * 3) | 0) % 2)); g.beginPath(); g.moveTo(cx + r0 * Math.cos(tk), cy + r0 * Math.sin(tk)); g.lineTo(cx + rr * Math.cos(tk), cy + rr * Math.sin(tk)); g.stroke(); } g.globalAlpha = 1; }   /* a jammer: a fan of noise on its bearing */
    else { g.globalAlpha = (0.35 + 0.65 * e.rs) * (e.lock ? 1 : 0.55 + 0.45 * e.blink); g.strokeStyle = col; g.lineCap = 'round'; g.lineWidth = e.lock ? 7 : e.hostile ? 5 : 4;
      g.beginPath(); g.moveTo(cx + r0 * ct, cy + r0 * sn); g.lineTo(cx + r1 * ct, cy + r1 * sn); g.stroke(); g.lineCap = 'butt';
      if (e.lock) { g.lineWidth = 3; g.beginPath(); g.arc(cx + r1 * ct, cy + r1 * sn, 12, 0, 7); g.stroke(); }
      if (e.denied) { g.globalAlpha = 1; g.strokeStyle = AM; g.lineWidth = 3; g.setLineDash([5, 4]); g.beginPath(); g.arc(cx + r1 * ct, cy + r1 * sn, 13, 0, 7); g.stroke(); g.setLineDash([]); } g.globalAlpha = 1; }
    if (e.letter) { let rl = Math.min(r1 + 15, R - 13); for (let k = 0; k < 4 && tags.some(([x, y]) => Math.hypot(x - cx - rl * ct, y - cy - rl * sn) < 20); k++) rl -= 21;   /* two letters on one bearing: step the second one in along its strobe */
      tags.push([cx + rl * ct, cy + rl * sn, e.letter, col]); } }
  g.font = "700 21px Oxanium, sans-serif"; g.textAlign = 'center'; for (const [x, y, l, col] of tags) { g.fillStyle = 'rgba(4,9,13,0.85)'; g.fillRect(x - 10, y - 11, 20, 22); g.fillStyle = col; g.fillText(l, x, y + 8); }
  for (const b of st.msl) { const t = (b - 90) * D2R, x = cx + R * 0.7 * Math.cos(t), y = cy + R * 0.7 * Math.sin(t); g.strokeStyle = fl ? '#ffffff' : '#ff3b30'; g.lineWidth = 5; g.beginPath(); g.moveTo(x - 11, y - 11); g.lineTo(x + 11, y + 11); g.moveTo(x + 11, y - 11); g.lineTo(x - 11, y + 11); g.stroke(); g.fillStyle = '#ff3b30'; g.fillText('M', x + 20 * (Math.cos(t) >= 0 ? -1 : 1), y - 14); }
  g.fillStyle = TXT; g.beginPath(); g.moveTo(cx, cy - 9); g.lineTo(cx + 7, cy + 6); g.lineTo(cx, cy + 3); g.lineTo(cx - 7, cy + 6); g.fill();
  // the strip: status word on the left, MUTE on the right
  const muted = clockT < st.mute, hm = Object.values(PT.hover).includes('rwr'); g.fillStyle = '#04090d'; g.fillRect(2, 264, W - 4, 54); g.strokeStyle = 'rgba(111,200,255,.5)'; g.lineWidth = 2; g.strokeRect(2, 264, W - 4, 54);
  g.font = "700 27px Oxanium, sans-serif"; g.textAlign = 'left'; g.fillStyle = st.lvl === 3 ? (fl ? '#ff3b30' : '#ffffff') : st.lvl === 2 ? AM : CY; const seen = st.lvl < 2 && EW.on && (EW.seenL || []).length; if (seen) g.fillStyle = (clockT - (EW.seenLast?.t ?? -99) < 3 && fl) ? '#ffffff' : RD;   /* build AM: SEEN when a raider has you but nothing is locked */
  const heard = !seen && st.lvl < 2 && EW.on && (EW.heardL || []).length; if (heard) g.fillStyle = AM;
  g.fillText(st.lvl === 3 ? 'MISSILE' : st.lvl === 2 ? 'LOCK' : seen ? 'SEEN' : heard ? 'HEARD' : 'CLEAR', 12, 301);
  g.fillStyle = muted ? 'rgba(255,179,71,0.3)' : 'rgba(10,20,28,0.92)'; g.fillRect(152, 270, 96, 42); g.strokeStyle = hm ? '#ffffff' : muted ? AM : 'rgba(111,200,255,.8)'; g.lineWidth = hm ? 4 : 2; g.strokeRect(152, 270, 96, 42);
  g.font = "700 19px Oxanium, sans-serif"; g.textAlign = 'center'; g.fillStyle = muted ? AM : TXT; g.fillText(muted ? 'MUTED' : 'MUTE', 200, 298); g.textAlign = 'left'; rwrT.needsUpdate = true; }

// local traffic list: projected on the left of the glass, toggled with L (left Y in VR); drawn from squawks and your own sensors
const listC = document.createElement('canvas'); listC.width = 768; listC.height = 1024; const listG = listC.getContext('2d'); const listT = new THREE.CanvasTexture(listC); listT.colorSpace = THREE.SRGBColorSpace;
const listPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.33, 0.44), new THREE.MeshBasicMaterial({ map: listT, toneMapped: false }));
// about half the earlier area
// The list is a fixed screen now, between navigation and the centre plot: 0.84 m from the eye like the others, taller than they are, its rows 4.5 cm high for the fingertip.
arcPlace(listPanel, -26.5, 0.30); cockpit.add(listPanel);
{ const bez = new THREE.Mesh(bbox(0.36, 0.47, 0.02, 0.006), M.pit); bez.quaternion.copy(listPanel.quaternion); bez.position.copy(listPanel.position).addScaledVector(new THREE.Vector3(0, 0, -1).applyQuaternion(listPanel.quaternion), 0.012); cockpit.add(bez); }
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

// control guide: a card that pops up in front of the pilot (K, gamepad Back, hold left X in VR) and stays up during play
const guideC = document.createElement('canvas'); guideC.width = 1024; guideC.height = 1024; const guideG = guideC.getContext('2d'); const guideT = new THREE.CanvasTexture(guideC); guideT.colorSpace = THREE.SRGBColorSpace;
const guidePanel = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.66), new THREE.MeshBasicMaterial({ map: guideT, transparent: true, depthWrite: false, depthTest: false, toneMapped: false }));   // drawn over the consoles so no part of the card is hidden
guidePanel.position.set(0.02, 1.4, -2.82); guidePanel.lookAt(EYE); guidePanel.renderOrder = 30; guidePanel.visible = false; cockpit.add(guidePanel);
// comm menu: a small panel on the glass, low and left of centre, open only while choosing a call
const commC = document.createElement('canvas'); commC.width = 640; commC.height = 400; const commG = commC.getContext('2d'); const commT = new THREE.CanvasTexture(commC); commT.colorSpace = THREE.SRGBColorSpace;
const commPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.15), new THREE.MeshBasicMaterial({ map: commT, transparent: true, depthWrite: false, toneMapped: false }));
commPanel.position.set(-0.19, 1.3, -2.7); commPanel.rotation.set(-0.15, 0.3, 0); commPanel.renderOrder = 6; commPanel.visible = false; cockpit.add(commPanel);
// ----- canopy stop (Tov, AY flight 10 Dec 2026: "if I lift my head above where the canopy is, it should stop me") -----
// The headset still moves freely; the picture stops. Each frame the eye is held inside the canopy glass, shrunk by a head's half-height (9 cm),
// so standing up or leaning out puts your view against the inside of the glass the way a helmet meets it. Below the sill the tub walls bound you sideways only.
// The glass: centre (0, 0.86, -2.2), radii 0.98 x 0.62 x 2.1. The seated eye (0, 1.32, -2.0) has about 6.5 cm of headroom.
const CANOPY = { c: new THREE.Vector3(0, 0.86, -2.2), r: new THREE.Vector3(0.98 - 0.09, 0.62 - 0.09, 2.1 - 0.09), on: false, t: -99, n: 0, max: 0 };
const _cse = new THREE.Vector3(), _csq = new THREE.Vector3(), _csi = new THREE.Quaternion();
function canopyStop(vr) { if (!vr) { headPush.position.set(0, 0, 0); return 0; }
  head.updateMatrix(); _cse.copy(camera.position).applyMatrix4(head.matrix);   // where the headset puts your eye, in the craft frame
  const d = _csq.copy(_cse).sub(CANOPY.c), R = CANOPY.r, low = d.y < 0; if (low) d.y = 0;
  const f = (d.x / R.x) ** 2 + (d.y / R.y) ** 2 + (d.z / R.z) ** 2;
  if (f <= 1) { headPush.position.set(0, 0, 0); if (CANOPY.on) { CANOPY.on = false; log('canopy: head back inside, held up to ' + Math.round(CANOPY.max * 100) + ' cm'); } return 0; }
  d.multiplyScalar(1 / Math.sqrt(f)); if (low) d.y = _cse.y - CANOPY.c.y; d.add(CANOPY.c);   // nearest point on the stop, along the line from the canopy's centre
  const push = d.sub(_cse), cm = push.length(); _csi.copy(head.quaternion).invert(); headPush.position.copy(push.applyQuaternion(_csi));
  if (!CANOPY.on) { CANOPY.on = true; CANOPY.max = 0; CANOPY.n++; if (clockT - CANOPY.t > 5) { CANOPY.t = clockT; log('canopy: stopped your head at the glass (' + CANOPY.n + ')'); } }
  CANOPY.max = Math.max(CANOPY.max, cm); return cm; }
