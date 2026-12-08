// ---------- input: keyboard, mouse, gamepad and headset controllers, the control guide, and controller feel ----------
// ----- input -----
const keys = {}; let mouseFire = false, mouseFlight = true, freeLook = false, extView = false, helpOn = true, capsOn = false, paused = true, listOn = true;
const mouse = { x: 0, y: 0, in: false }; let lookYaw = 0, lookPitch = 0;
addEventListener('keydown', e => { keys[e.code] = true; if (['Tab', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'KeyC') toggleCruise(); if (e.code === 'KeyT') pickTarget(null); if (e.code === 'KeyF') extView = !extView; if (e.code === 'KeyM') { mouseFlight = !mouseFlight; say('Mouse flight ' + (mouseFlight ? 'on' : 'off')); }
  if (e.code === 'KeyH') helpOn = !helpOn; if (e.code === 'KeyR') reset(); if (e.code === 'KeyV') enterVR(); if (e.code === 'Escape') { paused = true; showMenu(true); }
  if (e.code === 'KeyE') toggleEmcon(); if (e.code === 'KeyK') toggleGuide();
  if (e.code === 'KeyB') openComm(!comm.open);
  if (comm.open && /^Digit[1-4]$/.test(e.code)) commSend(+e.code.slice(5) - 1);
  if (e.code === 'KeyX') toggleMatch();
  if (e.code === 'KeyP' && !e.repeat) voiceStart(); if (e.code === 'KeyI' && !e.repeat) snapHold(true); if (e.code === 'KeyL') toggleList(); if (e.code === 'KeyU') toggleAssist(); if (e.code === 'KeyN') stepRadarRange(); if (e.code === 'KeyO') tutSkip(); if (e.code === 'KeyY') nextFriendly(); if (e.code === 'KeyZ') stepRearCam();
  if (e.code === 'KeyG') toggleCaps();
  if (e.code === 'KeyJ') toggleJam(); });
// one function per switch, so keyboard, gamepad and headset all do exactly the same thing
function toggleEmcon() { if (S.docked || insideBay(S.pos, 0)) { say('No emissions in the bay: radar stays off'); return; } S.emcon = !S.emcon; say(S.emcon ? 'Emissions control: passive' : 'Emissions control: active, your radar is on'); sound.cue('radar'); lockCalls(); }
function toggleJam() { if (S.docked || insideBay(S.pos, 0)) { say('No emissions in the bay: jammer stays off'); return; } S.jam = !S.jam; say(S.jam ? 'Jammer on' : 'Jammer off'); sound.cue('jam'); }
const ASSIST_CAP = 700;
function toggleAssist() { if (S.assist && (S.match || S.cruiseOn || S.lane || BAY.phase || S.docked)) { say('Flight assist stays on while the autopilot, cruise or docking has the ship'); return; }
  S.assist = !S.assist; sound.cue('radar'); say(S.assist ? 'Flight assist on. The ship flies where it points.' : 'Flight assist off. You coast. Burn against your path to slow.'); }
function toggleList() { listAct({ tab: (LISTV.tab + 1) % LIST_TABS.length }); }   /* the list is a fixed screen now and always lit; its key and button step through its groups */
function toggleCaps() { capsOn = !capsOn; say(capsOn ? 'Captions on' : 'Captions off'); setCaption(capWho, capText); const cb = $('capsbox'); if (cb) cb.checked = capsOn; }
// ----- control guide -----
// [function, keyboard, gamepad, headset]. R and L are the right and left controllers.
const GUIDE = [['Pitch and roll', 'Mouse, or up and down arrows; A D roll', 'Right stick', 'Pitch: R stick up and down. Roll: L stick sideways'], ['Yaw', 'Mouse, or left and right arrows', 'Left stick', 'R stick sideways, or R grip and move'],
  ['Throttle', 'W  S', 'Left stick', 'L grip and slide, or L stick'], ['Boost', 'Tab', 'Left trigger', 'L trigger'], ['Fire', 'Space', 'Right trigger', 'R trigger, wherever you point'], ['Press a panel', '', '', 'Point the right hand and press A, or touch with a fingertip'],
  ['Missile', 'Q or Enter', 'Right bumper', 'Click R stick'], ['Target', 'T, or click the ship', 'A', 'Touch a list row or a plot symbol'], ['Intercept the target', 'X', 'Y', 'INTERCEPT button'], ['Next friendly fighter', 'Y', 'Start', 'Touch its row on the traffic list'], ['Cruise engine', 'C', 'B', 'Click L stick'],
  ['Comms', 'B, then 1 to 4', 'X steps, A sends', 'COMMS button, then touch an option'], ['Radar on or off', 'E', 'D-pad left', 'Touch the RADAR tile, status screen'], ['Radar range', 'N', 'Click right stick', 'Touch the RANGE tile, status screen'], ['Jammer on or off', 'J', 'D-pad right', 'Touch the JAMMER tile'],
  ['Traffic list group', 'L', 'D-pad up', 'Touch a tab on the list'], ['Flight assist', 'U', '', 'Touch ASSIST tile on the status screen'], ['Voice note (hold)', 'P', '', 'Hold X'], ['Snapshot (hold, release)', 'I', '', 'Hold Y, let go'], ['End flight, save record', '', '', 'Touch END overhead, then CONFIRM'], ['Rear camera', 'Z', 'Left bumper', 'REAR button, or touch target camera'], ['This guide', 'K', 'Back', 'GUIDE button'], ['Radio captions', 'G', 'D-pad down', 'CAPTIONS button under the scope'], ['Skip a check-ride step', 'O', '', 'Touch the task card'], ['Touch controls', '', '', 'Finger, or point and pull the trigger'],
  ['Look round', 'Hold right mouse button', '', 'Your head'], ['Mouse steering', 'M', '', ''], ['Outside view', 'F', '', ''], ['Recentre seat', '', '', 'Hold A'], ['Restart', 'R', '', 'Hold B'], ['Menu', 'Esc', '', '']];
const GUIDE_DOCK = 'Docking at Shilo: target the station, open comms, send Request docking. Fly the green lights in under 100 m/s, then slow below 10 m/s over a pad. To leave, send Request departure and throttle up.';
let guideOn = false, guideFit = 29;
function drawGuide() { const g = guideG, W = 1024, vr = renderer.xr.isPresenting; g.clearRect(0, 0, W, W); g.fillStyle = 'rgba(6,12,18,0.55)'; g.fillRect(0, 0, W, W); g.strokeStyle = CY; g.lineWidth = 4; g.strokeRect(4, 4, W - 8, W - 8);
  g.fillStyle = CY; g.font = "700 44px Oxanium, sans-serif"; g.textAlign = 'left'; g.fillText('CONTROLS', 36, 62); g.font = "500 26px Oxanium, sans-serif"; g.fillStyle = DIM; g.fillText(vr ? 'Headset   R right hand, L left hand' : 'Keyboard and mouse', 300, 60);
  const rows = GUIDE.map(r => [r[0], vr ? r[3] : r[1]]).filter(r => r[1]); let y = 112; const dy = Math.min(44, 720 / rows.length);
  /* each text is drawn in its own column and shrinks to fit it, so a long name can never run under the control beside it */
  const fit = (t, wgt, x, max) => { let fs = 29; g.font = wgt + ' ' + fs + 'px Oxanium, sans-serif'; while (g.measureText(t).width > max && fs > 18) { fs--; g.font = wgt + ' ' + fs + 'px Oxanium, sans-serif'; } g.fillText(t, x, y); return fs; }; guideFit = 29;
  for (const [f, k] of rows) { g.fillStyle = TXT; guideFit = Math.min(guideFit, fit(f, 600, 36, 330)); g.fillStyle = AM; guideFit = Math.min(guideFit, fit(k, 500, 390, 600)); y += dy; }
  g.fillStyle = DIM; g.font = "500 25px Oxanium, sans-serif"; let line = '', yy = Math.max(y + 16, 880); for (const w of GUIDE_DOCK.split(' ')) { if (g.measureText(line + w).width > W - 80) { g.fillText(line, 36, yy); yy += 32; line = ''; } line += w + ' '; } g.fillText(line, 36, yy);
  guideT.needsUpdate = true; }
function toggleGuide(v) { guideOn = v ?? !guideOn; const vr = renderer.xr.isPresenting; guidePanel.visible = guideOn && vr;
  if (guidePanel.visible) { // hang the card at the height of your eyes, 0.6 m ahead of where you are looking, wherever your head is
    const xc = renderer.xr.getCamera(), hp = new THREE.Vector3().setFromMatrixPosition(xc.matrixWorld), hd = new THREE.Vector3(0, 0, -1).transformDirection(xc.matrixWorld);
    craft.worldToLocal(hp); hd.applyQuaternion(craft.getWorldQuaternion(new THREE.Quaternion()).invert()); hd.y = 0; if (hd.lengthSq() < 0.01) hd.set(0, 0, -1); hd.normalize();
    guidePanel.position.copy(hp).addScaledVector(hd, 0.6); guidePanel.position.y = hp.y - 0.02; guidePanel.rotation.set(0, Math.atan2(-hd.x, -hd.z), 0); guidePanel.scale.setScalar(0.78); drawGuide(); }
  let el = $('guide'); if (!el) { el = document.createElement('div'); el.id = 'guide'; el.style.cssText = 'position:fixed;right:14px;top:14px;max-width:min(560px,92vw);max-height:92vh;overflow:auto;background:rgba(6,12,18,.93);border:1px solid #2f6f96;padding:14px 18px;font:14px/1.45 Exo2,system-ui,sans-serif;color:#e8edf2;z-index:5;display:none';
    const pad = navigator.getGamepads && [...navigator.getGamepads()].some(g => g && g.mapping === 'standard');
    el.innerHTML = '<div style="font:700 18px Oxanium,sans-serif;color:#6fc8ff;margin-bottom:6px">CONTROLS <span style="font:500 13px Exo2,sans-serif;color:#8fa2b4">K closes this card</span></div><table style="border-collapse:collapse;width:100%"><tr style="color:#8fa2b4;text-align:left"><th></th><th>Keyboard</th><th>Gamepad</th></tr>' +
      GUIDE.filter(r => r[1] || r[2]).map(r => `<tr><td style="padding:2px 14px 2px 0;font-weight:600">${r[0]}</td><td style="padding:2px 14px 2px 0;color:#ffb347">${r[1]}</td><td style="padding:2px 0;color:#ffb347">${r[2]}</td></tr>`).join('') + `</table><p style="color:#8fa2b4;margin:8px 0 0">${GUIDE_DOCK}</p>`;
    document.body.appendChild(el); }
  el.style.display = guideOn && !vr ? 'block' : 'none'; }
addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'KeyP') voiceStop(); if (e.code === 'KeyI') snapHold(false); });
renderer.domElement.addEventListener('mousemove', e => { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1; mouse.in = true;
  if (freeLook) { lookYaw -= e.movementX * 0.004; lookPitch = clamp(lookPitch - e.movementY * 0.004, -1.4, 1.4); } });
renderer.domElement.addEventListener('mouseleave', () => { mouse.in = false; });
renderer.domElement.addEventListener('contextmenu', e => e.preventDefault());
renderer.domElement.addEventListener('mousedown', e => { if (e.button === 2) freeLook = true; if (e.button === 0) pickTarget({ x: e.clientX / innerWidth * 2 - 1, y: -(e.clientY / innerHeight * 2 - 1) }); });
addEventListener('mouseup', e => { if (e.button === 2) { freeLook = false; } });
renderer.domElement.addEventListener('dblclick', () => { lookYaw = 0; lookPitch = 0; });
function readPad() { const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(g => g && g.mapping === 'standard') : null; if (!gp) return null;
  const dz = v => Math.abs(v) < 0.1 ? 0 : v, b = i => !!(gp.buttons[i] && gp.buttons[i].pressed);
  const o = { pitch: dz(gp.axes[3]), roll: dz(gp.axes[2]), yaw: dz(gp.axes[0]), thrD: -dz(gp.axes[1]), boost: (gp.buttons[6]?.value || 0) > 0.5, fire: (gp.buttons[7]?.value || 0) > 0.5 };
  const edge = i => { const p = b(i), was = readPad['b' + i]; readPad['b' + i] = p; return p && !was; };
  if (edge(0)) { if (comm.open) commSend(comm.sel); else pickTarget(null); } if (edge(1)) toggleCruise(); if (edge(3)) toggleMatch();
  if (edge(2)) { if (comm.open) commNext(); else openComm(true); } if (edge(8)) toggleGuide(); if (edge(5)) fireMissile(); if (edge(4)) stepRearCam(); if (edge(11)) stepRadarRange(); if (edge(9)) nextFriendly();
  if (edge(12)) toggleList(); if (edge(13)) toggleCaps(); if (edge(14)) toggleEmcon(); if (edge(15)) toggleJam(); return o; }
// VR: grip-and-move stick and throttle as in the SPAD
const grab = { stick: null, thr: null }; let seatYaw = 0; const lastBtn = {}; let grips = [], ctrls = [];
// The scene object that carries a hand's pose, found by which hand it says it is. Looking it up by its place in the session's list of controllers went wrong
// as soon as one controller dropped out and came back: the list closes the gap, the scene objects keep their slots, and the right hand ended up reading
// the left hand's object. That killed right-hand touch and let its trigger fire the guns at a panel.
function xrObj(list, h, i) { return list.find(o => o.userData.hand === h) || (list.some(o => o.userData.hand) ? null : list[i]); }
function handInCraft(grip) { return grip.position.clone().applyMatrix4(head.matrix); }
function readXR(dt) { const ses = renderer.xr.getSession(); if (!ses) return null; const out = { pitch: 0, roll: 0, yaw: 0, thrD: 0, thrAbs: null, boost: false, fire: false };
  const srcs = [...ses.inputSources];
  for (const src of srcs) { const gp = src.gamepad; if (!gp) continue; const grip = xrObj(grips, src.handedness, srcs.indexOf(src)); const ax = gp.axes, btn = gp.buttons, h = src.handedness, sx = ax[2] || 0, sy = ax[3] || 0, dz = v => { const a = Math.abs(v); if (a < 0.1) return 0; const t = (a - 0.1) / 0.9; return Math.sign(v) * (0.35 * t + 0.65 * t * t * t); };   // thumbsticks: dead zone plus a curve, fine near centre, full at the stops
    const pressed = k => btn[k] && btn[k].pressed, edge = k => { const id = h + k, p = !!pressed(k), was = lastBtn[id]; lastBtn[id] = p; return p && !was; };
    // Since 8 Dec 2026 the right hand presses panels with A and its trigger always fires the guns, wherever it points; the left hand still presses with its trigger
    const pt = pointHand(h, xrObj(ctrls, h, srcs.indexOf(src)), !!pressed(h === 'right' ? 4 : 0), gp);
    // Since 7 Dec 2026: the right stick flies pitch (up and down) and yaw (sideways); the left stick rolls (sideways) and sets the throttle (up and down).
    // INVERT PITCH on the start page reverses the right stick's pitch only; the right grip, held and moved, still pitches like a real stick.
    if (h === 'right') { out.pitch += (pitchInv ? -1 : 1) * dz(sy); out.yaw += dz(sx);
      if (pressed(1) && grip) { const p = handInCraft(grip); if (!grab.stick) grab.stick = p; out.pitch += clamp(-(p.z - grab.stick.z) / 0.08, -1, 1) * -1; out.yaw += clamp((p.x - grab.stick.x) / 0.08, -1, 1); } else grab.stick = null;
      if (edge(3)) fireMissile(); out.fire = !!pressed(0);   /* the trigger always fires: panels take A (8 Dec 2026) */   /* the trigger fires, unless the hand is pointed at a panel; comms options are sent by touch */
      if (pressed(4)) { if (aHold.t0 == null) { aHold.t0 = performance.now(); aHold.fired = false; aHold.panel = !!pt; } else if (!aHold.fired && !aHold.panel && performance.now() - aHold.t0 > 1500) { aHold.fired = true; recenter(); say('Seat recentred'); } }   /* a hold that starts on a panel never recentres */
      else aHold.t0 = null;   /* A: hold to recentre the seat. Targeting moved to touch (list rows and plot symbols) on 7 Dec 2026. */
      if (pressed(5)) { if (bHold.t0 == null) { bHold.t0 = performance.now(); bHold.fired = false; } else if (!bHold.fired && performance.now() - bHold.t0 > 2000) { bHold.fired = true; openComm(false); reset(); say('Restarted'); } }
      else bHold.t0 = null; }   /* B: hold to restart. Comms moved to the COMMS button and touch. */
    if (h === 'left') { out.roll += dz(sx); out.thrD += -dz(sy); out.boost = !!pressed(0) && !pt;
      if (pressed(1) && grip) { const p = handInCraft(grip); if (!grab.thr) grab.thr = { p, t0: S.thr }; out.thrAbs = clamp(grab.thr.t0 - (p.z - grab.thr.p.z) / 0.12, 0, 1); } else grab.thr = null;
      if (edge(3)) toggleCruise();
      { const px = !!pressed(4), wx = !!lastBtn.leftXv; lastBtn.leftXv = px; if (px && !wx) voiceStart(); else if (!px && wx) voiceStop(); else if (px && VOICE.rec && (performance.now() - VOICE.t0) / 1000 > VOICE_MAX) voiceStop(); }   /* X: hold to record a voice note, let go to stop */
      snapHold(!!pressed(5));   /* Y: hold to frame a snapshot, let go to take it */
      // left hand: X records voice notes; Y takes snapshots. X and Y's old jobs (traffic list, guide, jammer, intercept) moved to touch on 7 Dec 2026.
    } }
  return out; }
function recenter() { const e = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ'); const yawA = e.y; head.rotation.y = -yawA + seatYaw;
  const v = camera.position.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -yawA + seatYaw); head.position.copy(EYE).sub(v); }
// trigger feel: a pulse in the right hand for guns, both hands for a missile; a standard gamepad rumbles
buzz.said = {};
function buzz(strength, ms, both) { try { const ses = renderer.xr.isPresenting && renderer.xr.getSession();
    if (ses) { for (const src of ses.inputSources) { const gp = src.gamepad; if (!gp) continue; const right = src.handedness === 'right'; if (!both && !right) continue;
        /* strength is for the right hand; with both set, the left hand gets the lighter second value. Two routes, since browsers differ on which one a headset controller offers. */
        const st = right || typeof both !== 'number' ? strength : both, h = gp.hapticActuators && gp.hapticActuators[0], v = gp.vibrationActuator; let via = 'none';
        if (h && h.pulse) { h.pulse(st, ms); via = 'pulse'; } else if (v && v.playEffect) { v.playEffect('dual-rumble', { duration: ms, strongMagnitude: st, weakMagnitude: st }); via = 'playEffect'; }
        if (!buzz.said[src.handedness]) { buzz.said[src.handedness] = true; log('haptics ' + src.handedness + ' hand: ' + via + (h ? ', hapticActuators' : '') + (v ? ', vibrationActuator' : '')); } } return; }
    const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(g => g && g.mapping === 'standard') : null, v = gp && gp.vibrationActuator; if (v && v.playEffect) v.playEffect('dual-rumble', { duration: ms, strongMagnitude: strength, weakMagnitude: strength * 0.6 }); } catch (e) {} }
