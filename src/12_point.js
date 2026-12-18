// ---------- point and trigger: in the headset, aim either hand at a panel and pull that hand's trigger ----------
// Traffic list: pick the row. Comms menu: send the option. Radar plot: step the range. Target camera: step the rear camera.
// Status screen: the RADAR, RANGE and JAMMER tiles are buttons. Control guide: close it. Check-ride card: skip the step.
// Since 8 Dec 2026 the right hand presses with A, so its trigger fires the guns even while it points at a panel. The left hand still presses with its trigger, which then does not boost.
// Each glove also has an index finger, 10 cm long. Push the fingertip into any of the same panels and it acts as a press, no trigger needed.
const FINGER = 0.1;
const PT = { fn: null, tip: new THREE.Vector3(), loc: new THREE.Vector3(), touch: {}, ray: new THREE.Raycaster(), o: new THREE.Vector3(), d: new THREE.Vector3(), hover: {}, down: {}, list: null, beam: {} };
PT.ray.far = 1.6;
function ptBeam(h) { if (PT.beam[h]) return PT.beam[h]; const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]);
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0x6fc8ff, transparent: true, opacity: 0.75, depthTest: false })); line.renderOrder = 40; line.frustumCulled = false;
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.006, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, toneMapped: false })); dot.renderOrder = 41; scene.add(line); scene.add(dot); return (PT.beam[h] = { line, dot }); }
// Function row: six touch buttons on a strip under the centre scope. Each opens and closes one thing; a lit button means it is open or on.
const FN = [['COMMS', () => openComm(!comm.open), () => comm.open], ['GUIDE', () => toggleGuide(), () => guideOn],
  ['REAR ' , () => stepRearCam(), () => rearCam.mode !== 'off', () => 'REAR ' + rearCam.mode.toUpperCase()], ['INTERCEPT', () => toggleMatch(), () => S.match], ['CAPTIONS', () => toggleCaps(), () => capsOn], ['NOTE', () => noteToggle(), () => KB.on]];
const fnC = document.createElement('canvas'); fnC.width = 1200; fnC.height = 150; const fnG = fnC.getContext('2d'), fnT = new THREE.CanvasTexture(fnC); fnT.colorSpace = THREE.SRGBColorSpace; let fnKey = '';
const fnPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.0525), new THREE.MeshBasicMaterial({ map: fnT, transparent: true, toneMapped: false })); fnPanel.position.set(0, -0.192, 0.006);   /* tucked up under the round plot: its top edge just overlaps the disc's empty lower rim (was -0.216) */ fnPanel.renderOrder = 8; SCR.scope.m.add(fnPanel);
function fnDraw() { const key = FN.map(b => (b[2]() ? 1 : 0) + (b[3] ? b[3]() : '')).join('|') + (PT.fn ?? ''); if (key === fnKey) return; fnKey = key; const g = fnG, W = 1200, H = 150, bw = W / FN.length; g.clearRect(0, 0, W, H);
  FN.forEach((b, i) => { const on = b[2](), x = i * bw + 6, hov = PT.fn === i;
 g.fillStyle = on ? 'rgba(255,179,71,0.28)' : 'rgba(10,20,28,0.92)'; g.fillRect(x, 6, bw - 12, H - 12); g.strokeStyle = hov ? '#ffffff' : on ? '#ffb347' : '#6fc8ff'; g.lineWidth = hov ? 6 : 3; g.strokeRect(x, 6, bw - 12, H - 12);
    const t = b[3] ? b[3]() : b[0]; g.fillStyle = on ? '#ffb347' : '#cfe6f5'; g.textAlign = 'center'; let fs = 40; g.font = '700 ' + fs + 'px Oxanium, sans-serif'; while (g.measureText(t).width > bw - 30 && fs > 20) { fs -= 2; g.font = '700 ' + fs + 'px Oxanium, sans-serif'; } g.fillText(t, x + (bw - 12) / 2, H / 2 + fs * 0.36); }); g.textAlign = 'left'; fnT.needsUpdate = true; }
fnDraw();
function ptTargets() { fnDraw(); if (KB.on) kbDraw(); const L = [fnPanel, endPanel]; endDraw(); if (kbPanel.visible) L.push(kbPanel); if (listPanel.visible) L.push(listPanel); if (commPanel.visible) L.push(commPanel); if (guidePanel.visible) L.push(guidePanel); if (tutPanel.visible) L.push(tutPanel); L.push(SCR.scope.m, rwrM, SCR.tgt.m, SCR.stat.m, SCR.nav.m); return L; }
// what the hit means: a key that names the thing under the finger, and what the trigger does to it
function ptWhat(hit) { const m = hit.object, u = hit.uv; if (!u) return null;
  if (m === listPanel) { const h = listAt(u.x, u.y); return h ? { key: listKey(h), row: h.row || null, enter: h.row ? null : drawList, act: () => listAct(h) } : null; }
  if (m === commPanel) { const o = comm.opts, i = o ? Math.floor(((1 - u.y) * 400 - 60) / (o.list.length > 4 ? 54 : 66)) : -1; return o && i >= 0 && i < o.list.length ? { key: 'comm' + i, enter: () => { comm.sel = i; comm.idle = 0; drawComm(); }, act: () => commSend(i) } : null; }
  if (m === kbPanel) { const k = kbAt(u.x, u.y); return k ? { key: 'kb' + k.id, enter: kbDraw, act: () => kbPress(k) } : null; }
  if (m === endPanel) return { key: 'end', enter: endDraw, act: endFlight };
  if (m === fnPanel) { const i = clamp(Math.floor(u.x * FN.length), 0, FN.length - 1); return { key: 'fn' + i, fn: i, act: FN[i][1] }; }
  if (m === guidePanel) return { key: 'guide', act: () => { if (typeof VCG !== 'undefined' && VCG.page === 'voice') { toggleGuide(false); return; } if (guidePg === 0) { guidePg = 1; drawGuide(); } else { guidePg = 0; toggleGuide(false); } } };   /* CA: a touch turns the page, then puts the card away */
  if (m === tutPanel) return { key: 'tut', act: () => tutSkip() };
  if (m === SCR.scope.m) { const p = plotAt(u.x, u.y); return p ? { key: 'plot' + CONTACTS.indexOf(p.c), enter: () => { PLOT.hov = p.c; }, act: () => listSelect(p.c) } : null; }   /* the tactical plot: touch a symbol to track that ship */
  if (m === rwrM) return ewRwrAt(u.x, u.y);   /* a strobe jams its band; the MUTE button on the strip below mutes (build AK) */
  if (m === SCR.nav.m) return ewPanelAt(u.x, u.y);   /* the EW panel's mode and band buttons */
  if (m === SCR.tgt.m) return { key: 'tgt', act: stepRearCam };
  if (m === SCR.stat.m) { const x = u.x * 512, y = (1 - u.y) * 410, i = Math.floor((y - 38) / 68); return x > 330 && x < 506 && i >= 0 && i <= 3 && (y - 38) % 68 < 56 ? { key: 'stat' + i, act: i === 0 && x > 440 ? () => rdrSet(null, 'switch') : [toggleEmcon, stepRadarRange, toggleJam, toggleAssist][i], ...(i === 0 && x > 440 ? { key: 'rdrmode' } : {}) } : null; }   /* build BW: the PLS / DOP box on the RADAR tile switches the radar mode */
  return null; }
// called once per hand per frame from the headset input loop; returns true while that hand is on a panel
function ptTouch(ctrl, h) { ctrl.localToWorld(PT.tip.set(0, 0, -FINGER)); let best = null;
  for (const m of ptTargets()) { const g = m.geometry.parameters; if (!g || !g.width) continue; const l = m.worldToLocal(PT.loc.copy(PT.tip)), z = l.z * m.scale.x;
    if (Math.abs(l.x) > g.width / 2 || Math.abs(l.y) > g.height / 2 || z > 0.07 || z < -0.05) continue; if (!best || z < best.z) best = { object: m, uv: { x: l.x / g.width + 0.5, y: l.y / g.height + 0.5 }, z, point: PT.tip.clone() }; }
  return best; }
function pointHand(h, ctrl, pressed, gp) { const b = ptBeam(h); let what = null, hit = null; const near = ctrl ? ptTouch(ctrl, h) : null;
  if (near) { const w = ptWhat(near), touching = near.z < 0.006, was = PT.touch[h]; if (near.z > 0.02) PT.touch[h] = false; b.line.visible = false; b.dot.visible = true; b.dot.position.copy(near.point); b.dot.material.color.set(w ? 0xffb347 : 0xffffff);
    const key = w ? w.key : ''; if (key !== PT.hover[h]) { PT.hover[h] = key; PT.fn = w && w.fn != null ? w.fn : null; if (w && w.enter) w.enter(); PT.list = w && w.row ? w.row : null; if (listPanel.visible) drawList(); }
    if (w && ((touching && !was) || (pressed && !PT.down[h]))) { PT.touch[h] = true; w.act(); const a = gp && gp.hapticActuators && gp.hapticActuators[0]; if (a && a.pulse) a.pulse(0.7, 40); }
    PT.down[h] = pressed; return true; }
  PT.touch[h] = false;
  if (ctrl) { ctrl.getWorldPosition(PT.o); PT.d.set(0, 0, -1).transformDirection(ctrl.matrixWorld); PT.ray.set(PT.o, PT.d); hit = PT.ray.intersectObjects(ptTargets(), false)[0]; if (hit) what = ptWhat(hit); }
  const on = !!hit; b.line.visible = b.dot.visible = on;
  if (on) { const p = b.line.geometry.attributes.position; p.setXYZ(0, PT.o.x, PT.o.y, PT.o.z); p.setXYZ(1, hit.point.x, hit.point.y, hit.point.z); p.needsUpdate = true; b.dot.position.copy(hit.point); b.dot.material.color.set(what ? 0xffb347 : 0xffffff); }
  const key = what ? what.key : '';
  if (key !== PT.hover[h]) { PT.hover[h] = key; PT.fn = what && what.fn != null ? what.fn : null; if (what) { if (what.enter) what.enter(); const a = gp && gp.hapticActuators && gp.hapticActuators[0]; if (a && a.pulse) a.pulse(0.25, 20); }
    const row = what && what.row ? what.row : null; if (row !== PT.list || !what) { PT.list = Object.values(PT.hover).some(k => k && /^list\d/.test(k)) ? row || PT.list : null; if (listPanel.visible) drawList(); } }
  if (pressed && !PT.down[h] && what) { what.act(); const a = gp && gp.hapticActuators && gp.hapticActuators[0]; if (a && a.pulse) a.pulse(0.6, 45); }
  PT.down[h] = pressed; return on; }
function pointOff() { for (const h in PT.beam) PT.beam[h].line.visible = PT.beam[h].dot.visible = false; }
