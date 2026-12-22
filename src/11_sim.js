// ---------- simulation: flight model, input, traffic, lane, collisions, targeting, radio ----------
const S = { pos: new THREE.Vector3(), q: new THREE.Quaternion(), vel: new THREE.Vector3(), w: new THREE.Vector3(), thr: 0.35, spd: 0, boost: 1, boosting: false,
  cruise: 0, cruiseOn: false, lane: null, emcon: true, jam: false, decoys: 6, shield: 1, armor: 1, assist: true, coast: false, coastWas: true, coastThr: 0, trim: 0, rcsA: 0 };
const START = [
  { id: 'off', name: 'Off Shilo Station', pos: [300, 250, 3800], look: [0, 0, 0], thr: 0.3 },
  { id: 'arm', name: 'Benayahu at the docking arm', pos: [2350, -560, 420], look: [2162, -768, 0], thr: 0.1 },
  { id: 'bs', name: 'Beside the Yehoshua', pos: [800, 1650, -4700], look: [2600, 1500, -5400], thr: 0.4 },
  { id: 'gate', name: 'Lane gate one', pos: [LANE_S.x - LANE_D.x * 1500, LANE_S.y - LANE_D.y * 1500 + 60, LANE_S.z - LANE_D.z * 1500], look: [LANE_S.x, LANE_S.y, LANE_S.z], thr: 0.5 },
  { id: 'gilad', name: 'Above Yerushalayim, lane end', pos: [LANE_E.x, LANE_E.y, LANE_E.z], look: [PC.x, PC.y, PC.z], thr: 0.4 } ];
// VR resolution: the share of Link's requested picture size the game draws, per side. 0.75 since 7 Dec 2026: at 100% (4160 x 2096) the RTX 4060 drew about 30 frames a second.
let vrRes = (() => { try { if (!localStorage.getItem('shofarVR88')) { localStorage.setItem('shofarVR88', '1'); if (localStorage.getItem('shofarVRres') === '1') localStorage.removeItem('shofarVRres'); }   /* CL: a saved 100% goes to 88% once (CJ flew at 100% and a median of 28 fps); pick 100% again on the start page and it stays */
  const v = +localStorage.getItem('shofarVRres'); return [1, 0.88, 0.75, 0.5].includes(v) ? v : 0.88; } catch (e) { return 0.88; } })();   /* BX: 88% matches the Quest 3S panel; the headset buffer at 100% holds 24% more pixels than the panel shows */
let pitchInv = (() => { try { return localStorage.getItem('shofarInv') === '1'; } catch (e) { return false; } })();   /* INVERT PITCH, right stick only */
let startId = (() => { try { return localStorage.getItem('shofarStart') || 'off'; } catch (e) { return 'off'; } })();
function reset() { const st = START.find(s => s.id === startId) || START[0]; S.pos.set(...st.pos); const m = new THREE.Matrix4().lookAt(S.pos, new THREE.Vector3(...st.look), new THREE.Vector3(0, 1, 0));
  S.q.setFromRotationMatrix(m); S.thr = st.thr; S.spd = st.thr * 260; S.vel.set(0, 0, -1).applyQuaternion(S.q).multiplyScalar(S.spd); S.w.set(0, 0, 0); S.assist = true; S.lane = null; S.cruiseOn = false; S.cruise = 0; S.boost = 1; }
// ----- input -----
const keys = {}; let mouseFire = false, mouseFlight = true, freeLook = false, extView = false, helpOn = true, capsOn = false, paused = true, listOn = true;
const mouse = { x: 0, y: 0, in: false }; let lookYaw = 0, lookPitch = 0;
addEventListener('keydown', e => { keys[e.code] = true; if (['Tab', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'KeyC') toggleCruise(); if (e.code === 'KeyT') pickTarget(null); if (e.code === 'KeyF') extView = !extView; if (e.code === 'KeyM') { mouseFlight = !mouseFlight; say('Mouse flight ' + (mouseFlight ? 'on' : 'off')); }
  if (e.code === 'KeyH') helpOn = !helpOn; if (e.code === 'KeyR') reset(); if (e.code === 'KeyV') enterVR(); if (e.code === 'Escape') { paused = true; showMenu(true); }
  if (e.code === 'KeyE') toggleEmcon(); if (e.code === 'KeyK') toggleGuide();
  if (e.code === 'KeyB') openComm(!comm.open);
  if (comm.open && /^Digit[1-5]$/.test(e.code)) commSend(+e.code.slice(5) - 1);
  if (e.code === 'KeyX') toggleMatch();
  if (e.code === 'KeyP' && !e.repeat) voiceStart(); if (e.code === 'KeyI' && !e.repeat) snapHold(true); if (e.code === 'KeyL') toggleList(); if (e.code === 'KeyU') toggleAssist(); if (e.code === 'KeyN') stepRadarRange(); if (e.code === 'KeyO') tutSkip(); if (e.code === 'KeyY') nextFriendly(); if (e.code === 'KeyZ') stepRearCam();
  if (e.code === 'KeyG') toggleCaps();
  if (e.code === 'KeyJ') toggleJam(); });
// one function per switch, so keyboard, gamepad and headset all do exactly the same thing
function toggleEmcon() { if (S.docked || insideBay(S.pos, 0)) { say('No emissions in the bay: radar stays off'); return; } S.emcon = !S.emcon; say(S.emcon ? 'Emissions control: passive' : 'Emissions control: active, your radar is on'); sound.cue('radar'); lockCalls(); }
function toggleJam() { if (S.docked || insideBay(S.pos, 0)) { say('No emissions in the bay: jammer stays off'); return; } S.jam = !S.jam; say(S.jam ? 'Jammer on' : 'Jammer off'); sound.cue('jam'); }
const ASSIST_CAP = 700;
function toggleAssist() { if (S.coast) { coastSet(false, 'assist switch'); return; } if (S.assist && (S.match || S.cruiseOn || S.lane || BAY.phase || S.docked)) { say('Flight assist stays on while the autopilot, cruise or docking has the ship'); return; }
  S.assist = !S.assist; sound.cue('radar'); say(S.assist ? 'Flight assist on. The ship flies where it points.' : 'Flight assist off. You coast. Burn against your path to slow.'); }
function toggleList() { listAct({ tab: (LISTV.tab + 1) % LIST_TABS.length }); }   /* the list is a fixed screen now and always lit; its key and button step through its groups */
function toggleCaps() { capsOn = !capsOn; say(capsOn ? 'Captions on' : 'Captions off'); setCaption(capWho, capText); const cb = $('capsbox'); if (cb) cb.checked = capsOn; }
// ----- control guide -----
// [function, keyboard, gamepad, headset]. R and L are the right and left controllers.
const GUIDE = [['Pitch and roll', 'Mouse, or up and down arrows; A D roll', 'Right stick', 'Pitch: R stick up and down. Roll: L stick sideways'], ['Yaw', 'Mouse, or left and right arrows', 'Left stick', 'R stick sideways, or R grip and move'],
  ['Throttle', 'W  S', 'Left stick', 'L grip and slide, or L stick'], ['Boost', 'Tab', 'Left trigger', 'L trigger'], ['Fire', 'Space', 'Right trigger', 'R trigger, wherever you point'], ['Press a panel', '', '', 'Point the right hand and press A, or touch with a fingertip'],
  ['Missile', 'Q or Enter', 'Right bumper', 'Click R stick'], ['Target', 'T, or click the ship', 'A', 'Touch a list row or a plot symbol'], ['Intercept the target', 'X', 'Y', 'INTERCEPT button'], ['Next friendly fighter', 'Y', 'Start', 'Touch its row on the traffic list'], ['Cruise engine', 'C', 'B', 'Click L stick'],
  ['Comms', 'B, then 1 to 4', 'X steps, A sends', 'COMMS button, then touch an option'], ['Radar on or off', 'E', 'D-pad left', 'Touch the RADAR tile, status screen'], ['Radar range', 'N', 'Click right stick', 'Touch the RANGE tile, status screen'], ['Jammer on or off', 'J', 'D-pad right', 'Touch the JAMMER tile'],
  ['Traffic list group', 'L', 'D-pad up', 'Touch a tab on the list'], ['Flight assist', 'U', '', 'Touch ASSIST tile on the status screen'], ['Voice note (hold)', 'P', '', 'Hold X'], ['Voice command', 'Hold P, speak, let go', '', 'Say "Computer" and the command, or hold X'], ['Snapshot (hold, release)', 'I', '', 'Hold Y, let go'], ['End flight, save record', '', '', 'Touch END overhead, then CONFIRM'], ['Rear camera', 'Z', 'Left bumper', 'REAR button, or touch target camera'], ['This guide', 'K', 'Back', 'GUIDE button'], ['Radio captions', 'G', 'D-pad down', 'CAPTIONS button under the scope'], ['Skip a check-ride step', 'O', '', 'Touch the task card'], ['Touch controls', '', '', 'Finger, or point and pull the trigger'],
  ['Look round', 'Hold right mouse button', '', 'Your head'], ['Mouse steering', 'M', '', ''], ['Outside view', 'F', '', ''], ['Recentre seat', '', '', 'Hold A'], ['Restart', 'R', '', 'Hold B'], ['Menu', 'Esc', '', '']];
// CA (Tov, BZ flight 17 Dec: "controls panel is jammed up": "the text is vertically very tight. Maybe add a second page to the controls list and also organize the controls by category and function").
// The card has two pages, each in named groups. Touch the card for the next page; a touch on the last page puts it away.
GUIDE.push(['Time compression', '=', '', 'TIME button under the scope'], ['Radiators out or in', '', '', 'Touch the RADIATORS box by the HEAT bar'], ['Coast (engines cold)', '', '', 'Touch the COAST box by the HEAT bar'], ['Gun mode FIXED or GIMBAL', '6', '', 'Touch the GUNS plate'], ['Training menu', '', '', 'TRAIN button under the scope']);
const GUIDE_PAGES = [['FLYING', ['Pitch and roll', 'Yaw', 'Throttle', 'Boost', 'Cruise engine', 'Flight assist', 'Time compression', 'Coast (engines cold)', 'Radiators out or in']],
  ['WEAPONS AND TARGETS', ['Fire', 'Missile', 'Gun mode FIXED or GIMBAL', 'Target', 'Intercept the target', 'Next friendly fighter']],
  ['SENSORS AND JAMMER', ['Radar on or off', 'Radar range', 'Jammer on or off', 'Traffic list group', 'Rear camera']],
  ['RADIO AND VOICE', ['Comms', 'Voice command', 'Voice note (hold)', 'Radio captions']],
  ['COCKPIT AND RECORDS', ['Press a panel', 'Touch controls', 'Snapshot (hold, release)', 'End flight, save record', 'Training menu', 'This guide', 'Skip a check-ride step', 'Look round', 'Mouse steering', 'Outside view', 'Recentre seat', 'Restart', 'Menu']]];
const GUIDE_SPLIT = 2;   /* groups on page 1; the rest are on page 2 */
let guidePg = 0;
const GUIDE_DOCK = 'Docking at Shilo: target the station, open comms, send Request docking. Fly the green lights in under 100 m/s, then slow below 10 m/s over a pad. To leave, send Request departure and throttle up.';
let guideOn = false, guideFit = 29;
function drawGuide() { const g = guideG, W = 1024, vr = renderer.xr.isPresenting; g.clearRect(0, 0, W, W); g.fillStyle = 'rgba(6,12,18,0.55)'; g.fillRect(0, 0, W, W); g.strokeStyle = CY; g.lineWidth = 4; g.strokeRect(4, 4, W - 8, W - 8);
  g.fillStyle = CY; g.font = "700 44px Oxanium, sans-serif"; g.textAlign = 'left'; g.fillText('CONTROLS', 36, 62); g.font = "500 26px Oxanium, sans-serif"; g.fillStyle = DIM; g.fillText(vr ? 'Headset   R right hand, L left hand' : 'Keyboard and mouse', 300, 60);
  const col = vr ? 3 : 1, groups = (guidePg ? GUIDE_PAGES.slice(GUIDE_SPLIT) : GUIDE_PAGES.slice(0, GUIDE_SPLIT)).map(([h, names]) => [h, names.map(n => GUIDE.find(r => r[0] === n)).filter(r => r && r[col]).map(r => [r[0], r[col]])]).filter(x => x[1].length);
  g.textAlign = 'right'; g.fillStyle = AM; g.font = "700 26px Oxanium, sans-serif"; g.fillText('PAGE ' + (guidePg + 1) + ' OF 2', W - 36, 60); g.textAlign = 'left';
  const nRows = groups.reduce((a, x) => a + x[1].length, 0); let y = 104; const dy = Math.min(46, ((guidePg ? 850 : 760) - groups.length * 62) / Math.max(1, nRows));
  /* each text is drawn in its own column and shrinks to fit it, so a long name can never run under the control beside it */
  const fit = (t, wgt, x, max) => { let fs = 29; g.font = wgt + ' ' + fs + 'px Oxanium, sans-serif'; while (g.measureText(t).width > max && fs > 18) { fs--; g.font = wgt + ' ' + fs + 'px Oxanium, sans-serif'; } g.fillText(t, x, y); return fs; }; guideFit = 29;
  for (const [h, rows] of groups) { y += 26; g.fillStyle = CY; g.font = "700 27px Oxanium, sans-serif"; g.fillText(h, 36, y); g.fillRect(36, y + 9, W - 72, 2); y += 36 + (dy - 30) * 0.5;
    for (const [f, k] of rows) { g.fillStyle = TXT; guideFit = Math.min(guideFit, fit(f, 600, 52, 320)); g.fillStyle = AM; guideFit = Math.min(guideFit, fit(k, 500, 400, 590)); y += dy; } }
  g.fillStyle = CY; g.font = "600 25px Oxanium, sans-serif"; g.fillText(guidePg ? 'Touch this card to put it away.' : 'Touch this card for page 2.', 36, 992);
  if (guidePg) { guideT.needsUpdate = true; return; }
  g.fillStyle = DIM; g.font = "500 25px Oxanium, sans-serif"; let line = '', yy = Math.max(y + 16, 870); for (const w of GUIDE_DOCK.split(' ')) { if (g.measureText(line + w).width > W - 80) { g.fillText(line, 36, yy); yy += 32; line = ''; } line += w + ' '; } g.fillText(line, 36, yy);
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
  if (edge(2)) { if (comm.open) commNext(); else openComm(true); } if (edge(8)) toggleGuide(); if (edge(5)) fireMissile(); if (edge(4)) stepRearCam(); if (edge(11)) stepRadarRange(); if (edge(9)) nextFriendly(); if (edge(10)) twoButton('left stick click');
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
      else { if (aHold.t0 != null && !aHold.panel && !aHold.fired && performance.now() - aHold.t0 < 400) nextHostile(1); aHold.t0 = null; }   /* CL: a tap of A picks the next hostile (14_zzcm.js). A: hold to recentre the seat. Targeting moved to touch (list rows and plot symbols) on 7 Dec 2026. */
      if (pressed(5)) { if (bHold.t0 == null) { bHold.t0 = performance.now(); bHold.fired = false; } else if (!bHold.fired && performance.now() - bHold.t0 > 2000) { bHold.fired = true; openComm(false); reset(); say('Restarted'); } }
      else { if (bHold.t0 != null && !bHold.fired && performance.now() - bHold.t0 < 400) twoButton('B'); bHold.t0 = null; } }   /* CL: a tap of B gives Shofar Two his next order (14_zzcm.js). B: hold to restart. Comms moved to the COMMS button and touch. */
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
// Intercept: the autopilot turns you onto your target, speeds up to reach it, then falls in behind it and holds you there.
// It works on anything you can target. Move the throttle, drop the target or press the control again to break off.
function toggleMatch() { if (S.match) { S.match = false; say('Intercept off'); return; } if (!target) { say('Intercept needs a target'); return; }
  S.follow = true; S.fT = null; S.avA = null; S.avT = null; S.avOn = -99; S.apP = 0; S.apY = 0; S.fHold = false; S.fBest = 1e9; S.fBestT = clockT; S.conv = null; S.convDone = null; S.match = true; S.matchT = target; S.cruiseOn = false; sound.cue('lock'); say('Intercepting ' + known(target).name + '. Move the throttle to break off.'); }
// step through the friendly fighters on the scope: the station patrol and the flights from Yehoshua and Yoav
function nextFriendly() { const L = CONTACTS.filter(c => c.kind === 'F' && c.ent && c.ent.fac === 'isr' && !c.ent.dead && !c.ent.gone && c.obj.visible);
  if (!L.length) { say('No friendly fighters on the scope'); return; } target = L[(L.indexOf(target) + 1) % L.length]; sound.cue('lock'); say('Target: ' + known(target).name + '. Intercept to follow.'); lockCalls(); }
// follow: with a friendly fighter matched, the autopilot flies you into trail, 70 m behind it and 25 m to its right, and holds you there
const _ga = new THREE.Vector3(), _gb = new THREE.Vector3(), _gc = new THREE.Vector3(), _gd = new THREE.Vector3(), _gq = new THREE.Quaternion();
// The intercept autopilot looks ahead along its course. Where a hull lies in the way it turns along the surface and slows down, so it flies round
// stations and ships to reach a target on the far side. aim is the wanted direction (world frame) and is changed in place; dGoal is the distance left to run.
const _ah = new THREE.Vector3(), _ag = new THREE.Vector3(), _al = new THREE.Vector3(), _at = new THREE.Vector3(), _af = new THREE.Vector3();
// clearance from one obstacle at a point in your own frame; null stands for the planet, which you keep 5.5 km above (1.5 km over where the atmosphere stops you)
function hullSd(so, p) { return so ? so.sd(so.o.worldToLocal(_al.copy(p).add(world.position))) : p.distanceTo(PC) - PR - 5500; }
// The joining point is never left inside a hull's keep-out zone. A target that hugs a structure (a freighter leaving its dock, a shuttle on a pad) gets you a point
// 150 m clear of that structure, abeam of where you would have sat; you wait there and close up once the target flies clear. Returns true if the point moved.
const _hn1 = new THREE.Vector3(), _hn2 = new THREE.Vector3();
function hullN(so, p, out) { const e = 6, f = (x, y, z) => hullSd(so, _hn2.set(p.x + x, p.y + y, p.z + z)); out.set(f(e, 0, 0) - f(-e, 0, 0), f(0, e, 0) - f(0, -e, 0), f(0, 0, e) - f(0, 0, -e)); return out.lengthSq() > 1e-9 ? out.normalize() : null; }
function goalClear(p) { let moved = false; for (let it = 0; it < 2; it++) for (const so of SOLIDS) { if (!so.o.visible || (target && so.o === target.obj) || (so.o === station && (S.docked || BAY.phase))) continue;
    const sd = hullSd(so, p); if (sd < 150 && hullN(so, p, _hn1)) { p.addScaledVector(_hn1, 150 - sd); moved = true; } } return moved; }
/* How it steers, and why it no longer thrashes:
   1. It takes the FIRST place along the course that comes too close to a hull, so the surface it reads is the near side. The old code took the deepest point, where the surface direction is unreliable.
   2. It slides along that surface toward the goal. Head-on, where no side is better, it picks one side and keeps it.
   3. The turn-away grows gradually with nearness; the old code switched fully on at a threshold and fully off just past it.
   4. The commanded course is eased over about half a second while a hull is near, so the nose swings and never snaps. */
const HM = { so: null, L: 0, sd: 0 };
// the first place along a course that comes within 'keep' of a hull (the margin widens with distance); null when the way is clear
function hullMarch(aim, dGoal, keep, look) { const N = 8; let hL = 1e9, found = false;
  for (let i = 0; i <= SOLIDS.length; i++) { const so = SOLIDS[i] || null; if (so) { if (!so.o.visible) continue; if (dockHeld(so.o)) continue; if (target && so.o === target.obj) continue; /* the ship you are joining is no obstacle: your slot beside it sets that distance */ }
    const reach = so ? look : look * 2;
    for (let k = 0; k <= N; k++) { const L = reach * k / N; if (L > dGoal || L >= hL) break; const sd = hullSd(so, _ah.copy(S.pos).addScaledVector(aim, L)); if (sd < keep + L * 0.12) { HM.so = so; HM.L = hL = L; HM.sd = sd - L * 0.12; found = true; break; } } }
  return found ? HM : null; }
function avoidHulls(aim, dGoal, dt) { const look = clamp(S.vel.length() * 6, 300, 1800), keep = Math.min(140, dGoal * 0.5), m = hullMarch(aim, dGoal, keep, look); let found = !!m; const hit = m && m.so, hL = m ? m.L : 1e9, hSd = m ? m.sd : 1e9;
  S.followClr = found ? hSd : 1e9;
  if (found) { _ah.copy(S.pos).addScaledVector(aim, hL); const e = 6, f = (x, y, z) => hullSd(hit, _at.set(_ah.x + x, _ah.y + y, _ah.z + z)), n = _ag.set(f(e, 0, 0) - f(-e, 0, 0), f(0, e, 0) - f(0, -e, 0), f(0, 0, e) - f(0, 0, -e));
    if (n.lengthSq() < 1e-9) found = false; else { n.normalize(); const sd0 = hullSd(hit, S.pos), into = aim.dot(n), t = _at.copy(aim); if (into < 0) t.addScaledVector(n, -into);   // the course with the part that runs into the hull taken out
      if (t.length() < 0.5) { const fb = _af;                                                                                                     // nearly head-on: keep the side already chosen, else the side you are drifting toward
        if (S.avT && clockT - S.avTt < 4) fb.copy(S.avT); else if (S.vel.lengthSq() > 100) fb.copy(S.vel).normalize(); else fb.set(1, 0, 0).applyQuaternion(S.q);
        fb.addScaledVector(n, -fb.dot(n)); if (fb.lengthSq() < 0.02) { fb.set(0, 1, 0).applyQuaternion(S.q).cross(n); if (fb.lengthSq() < 0.02) fb.set(1, 0, 0).applyQuaternion(S.q).cross(n); }
        t.addScaledVector(fb.normalize(), 0.7); }
      t.normalize(); (S.avT ||= new THREE.Vector3()).copy(t); S.avTt = clockT;
      t.addScaledVector(n, clamp((keep - sd0) / keep, 0, 1) * 0.9 + 0.12).normalize();                                                           // lean away from the hull, harder the closer you are to it
      let w = clamp(1.2 - hL / look, 0.2, 1); w = w * w * (3 - 2 * w); _af.copy(aim).lerp(t, w); aim.copy(_af.lengthSq() < 0.05 ? t : _af).normalize();
      S.followSpd = Math.min(S.followSpd, 40 + hL * 0.35 + Math.max(0, sd0) * 0.5); } }
  /* Nose guard. The ship flies where its nose points, which during a turn is somewhere else than the course it wants. Starting an intercept while parked beside a hull,
     the old speed floor of 80 m/s drove the ship into the wall before the nose came round. Now speed is held by what lies along the nose: a crawl until the nose is clear. */
  { const nose = _af.set(0, 0, -1).applyQuaternion(S.q), g = hullMarch(nose, 1e9, 70, Math.max(450, S.vel.length() * 5));
    if (g) { const gL = g.L, gso = g.so; let cap = 14 + gL * 0.3; if (gL === 0) { const n = hullN(gso, S.pos, _hn1); cap = n && n.dot(nose) > 0.25 ? 14 + hullSd(gso, S.pos) * 1.2 + 60 * n.dot(nose) : 12; }
      S.followSpd = Math.min(S.followSpd, Math.max(10, cap)); S.avOn = clockT; S.followClr = Math.min(S.followClr, g.sd); } }
  if (found) S.avOn = clockT; if (!S.avA) S.avA = aim.clone();
  if (clockT - (S.avOn ?? -99) < 2.5 && dt > 0) { S.avA.lerp(aim, Math.min(1, dt * 2.5)); if (S.avA.lengthSq() < 1e-4) S.avA.copy(aim); S.avA.normalize(); aim.copy(S.avA); } else S.avA.copy(aim); }
const _gt = new THREE.Vector3(), _gv = new THREE.Vector3(), _gq2 = new THREE.Quaternion(), _gup = new THREE.Vector3(0, 1, 0);
// Stuck check. Some places cannot be reached by sliding along a hull: a target inside the bay, or behind the ring and its spokes. If the autopilot has been steering
// round a structure for 6 seconds without getting closer, it stops the ship, keeps the nose on the target and waits. It goes again when the straight line to the target is clear
// or the target has moved 250 m. A stopped ship beats one circling beside a station.
function followSteer(dt) { const o = target.obj;
  if (S.fHold) { if (!o.visible) return null; const tp = world.worldToLocal(worldPos(o, _gt)); if (tp.distanceTo(PC) < PR + 5200) return 'atmo'; const dir = _gd.copy(tp).sub(S.pos), d = dir.length(); dir.normalize(); S.followSpd = 0; S.followD = d; S.followClr = 1e9;
    if (clockT - S.fHoldT > 4 && (!hullMarch(dir, d, 60, Math.min(d, 1800)) || Math.abs(d - S.fHoldD) > 250 || clockT - S.fHoldT > 25)) {   /* and it tries again every 25 seconds regardless */ S.fHold = false; S.fBest = 1e9; S.fBestT = clockT; S.avA = null; S.avOn = -99; say('Intercept resuming: the way to ' + known(target).name + ' is clear'); }
    dir.applyQuaternion(_gq.copy(S.q).invert()); return { yaw: clamp(dir.z > 0 ? Math.sign(dir.x || 1) : dir.x * 3, -1, 1), pitch: clamp(dir.y * 3, -1, 1), roll: 0 }; }
  const r = followSteer0(dt); if (!r || r === 'atmo') return r;
  if (!(clockT - S.avOn < 1.5)) { S.fBest = S.followD; S.fBestT = clockT; } else if (S.followD < (S.fBest ?? 1e9) * 0.93) { S.fBest = S.followD; S.fBestT = clockT; }
  else if (S.followD > 900) S.fBestT = clockT;   /* far out, slow progress is normal: the ship may be easing its nose clear of a hull. Only circling close to the goal counts as stuck. */
  else if (clockT - (S.fBestT ?? clockT) > 6) { S.fHold = true; S.fHoldT = clockT; S.fHoldD = world.worldToLocal(worldPos(o, _gt)).distanceTo(S.pos); say('Intercept holding: a structure is in the way of ' + known(target).name + '. It resumes when the way is clear.'); }
  return r; }
// Stern conversion. Told to join a target that is coming toward you, a pilot does not stop and wait for it. He turns off its line to open about two turn radii of sideways room,
// keeps his speed as it comes down the other side, starts his turn a little before it passes, and rolls out behind it. Three phases here: 'offset' flies to the point
// abeam the target's track where the turn must start; 'turn' hands over to the ordinary joining logic with a floor under the speed so the turn stays wide and brisk.
const _sc1 = new THREE.Vector3(), _sc2 = new THREE.Vector3(), _sc3 = new THREE.Vector3(), _sc4 = new THREE.Vector3(), CONV_W = 0.9;   /* CONV_W: the autopilot's turn rate in radians a second */
function convSide(tp, tf, lat, latD, off, lead) { const up = _sc3.set(0, 1, 0).applyQuaternion(S.q), a = new THREE.Vector3().crossVectors(tf, up); if (a.lengthSq() < 0.01) a.crossVectors(tf, _sc4.set(1, 0, 0)); a.normalize(); const b = new THREE.Vector3().crossVectors(tf, a).normalize();
  const cands = [a, a.clone().negate(), b, b.clone().negate()]; if (latD > 60) cands.unshift(lat.clone().divideScalar(latD)); let best = cands[0], bs = -1e9;
  cands.forEach((c, i) => { const Q = _sc4.copy(tp).addScaledVector(c, off).addScaledVector(tf, lead); let clr = 3000; for (let k = 0; k <= SOLIDS.length; k++) { const so = SOLIDS[k] || null; if (so && (!so.o.visible || (target && so.o === target.obj))) continue; clr = Math.min(clr, hullSd(so, Q)); }
    const sc = clr + (latD > 60 && i === 0 ? 400 : 0); if (sc > bs) { bs = sc; best = c; } }); return best.clone(); }   // the side you already lean toward, unless a hull or the planet crowds it
function sternConv(tp, tf, v, dt) { const turnSpd = Math.max(v, 150), R = turnSpd / CONV_W, off = 2 * R, tT = Math.PI / CONV_W, lead = Math.max(0, v * tT - 150);
  const rel = _sc1.copy(S.pos).sub(tp), ahead = rel.dot(tf), lat = _sc2.copy(rel).addScaledVector(tf, -ahead), latD = lat.length(); let c = S.conv; if (c && c.t !== target) c = S.conv = null;
  if (!c) { if ((S.convDone === target && clockT - S.convT < 25) || v < 30 || ahead < Math.max(lead + 250, 450) || ahead < latD * 0.7) return null;   // only from the target's front quarter, and only if it is moving
    c = S.conv = { t: target, side: convSide(tp, tf, lat, latD, off, lead), phase: 'offset', spd: turnSpd }; say('Intercept: ' + known(target).name + ' is closing. Offsetting to come round behind it.'); }
  c.spd = turnSpd; c.side.addScaledVector(tf, -c.side.dot(tf)); if (c.side.lengthSq() < 1e-4) c.side.copy(convSide(tp, tf, lat, latD, off, lead)); c.side.normalize();
  if (c.phase === 'offset') { if (ahead <= lead + 20) { c.phase = 'turn'; c.t0 = clockT; return null; }
    const to = _sc3.copy(tp).addScaledVector(c.side, off).addScaledVector(tf, lead).sub(S.pos), d = to.length(); S.followD = rel.length(); S.followSpd = Math.max(turnSpd, d > 2500 ? 260 : 220);
    const aim = _gd.copy(to).normalize(); avoidHulls(aim, d, dt); aim.applyQuaternion(_gq.copy(S.q).invert()); return { yaw: clamp(aim.z > 0 ? Math.sign(aim.x || 1) : aim.x * 3, -1, 1), pitch: clamp(aim.y * 3, -1, 1), roll: 0 }; }
  const nose = _sc3.set(0, 0, -1).applyQuaternion(S.q); if (clockT - c.t0 > tT * 2.2 || (ahead < -40 && nose.dot(tf) > 0.75)) { S.conv = null; S.convDone = target; S.convT = clockT; }   // rolled out behind it: the conversion is done
  return null; }
function followSteer0(dt) { const o = target.obj, e = target.ent || o.userData.ent; if (!o.visible) return null;
  const tp = world.worldToLocal(worldPos(o, _gt)); if (tp.distanceTo(PC) < PR + 5200) return 'atmo';   // it is going down to the planet, and you cannot follow                                             // where the target is, in the same frame as your own position
  // its velocity, measured from how it moves: works for every kind of craft, and for things that do not move at all
  if (S.fT !== target) { S.fT = target; S.fP = tp.clone(); S.fV = (e && e.vel ? e.vel.clone() : new THREE.Vector3()); }
  else if (dt > 0) { _gv.copy(tp).sub(S.fP).divideScalar(dt); if (_gv.length() < 3000) S.fV.lerp(_gv, Math.min(1, dt * 3)); S.fP.copy(tp); }
  const v = S.fV.length(), moving = v > 4, r = (e && e.r) || target.r || 30, fl = e && e.flt, fighter = !!e && e.kind === 'fighter', three = fl && fl.lead === e && fl.wing && wingUp(fl.wing);
  let tf, slot;
  if (!moving) { tf = _gc.copy(tp).sub(S.pos).normalize(); const mv = goalClear(_gb.copy(tp).addScaledVector(tf, -(r + 250))), to0 = _gb.sub(S.pos), d0 = to0.length(), ahead = mv ? d0 > 40 : to0.dot(tf) > 0;   // a still target: fly to a point 250 m short of it and stop there, facing it
    S.followSpd = ahead ? clamp(d0 * 0.2, 0, 330) : 0; S.followD = ahead ? d0 : 0; const am = _gd.copy(ahead && d0 > 40 ? to0.normalize() : tf); if (ahead && d0 > 40) avoidHulls(am, d0, dt); am.applyQuaternion(_gq.copy(S.q).invert());
    return { yaw: clamp(am.z > 0 ? Math.sign(am.x || 1) : am.x * 3, -1, 1), pitch: clamp(am.y * 3, -1, 1), roll: 0 }; }
  else if (fighter) { o.getWorldQuaternion(_gq2); tf = _gc.set(0, 0, -1).applyQuaternion(_gq2); slot = _gb.copy(_ga.set(three ? -30 : 25, 6, three ? 90 : 70)).applyQuaternion(_gq2).add(tp); }   // in trail: 70 m behind and a little to the right; behind a lead with a wingman, 90 m back and a little to the left, clear of the wingman on the right
  else { tf = _gc.copy(S.fV).normalize(); slot = _gb.copy(tp).addScaledVector(tf, -(r * 2.5 + 80)).addScaledVector(_gup, r * 0.4 + 6); }  // any other craft: astern and a little above
  { const cv = sternConv(tp, tf, v, dt); if (cv) return cv; }
  goalClear(slot); const to = slot.sub(S.pos), d = to.length(), along = to.dot(tf);
  S.followSpd = moving ? clamp(v + clamp(along * 0.22, -70, d > 3000 ? 260 : 140), 0, 430) : clamp(along * 0.2, 0, 330); S.followD = d; if (S.conv && S.conv.phase === 'turn') S.followSpd = clamp(S.followSpd, S.conv.spd, S.conv.spd + 25);   /* through the turn: no slower than planned, and no sprint that would swing it wide */
  const aim = _gd; if (d > 350) aim.copy(to).normalize(); else { aim.copy(to).addScaledVector(tf, -along).multiplyScalar(0.6 / Math.max(S.vel.length(), 80)); if (aim.length() > 0.5) aim.setLength(0.5); aim.add(tf).normalize(); }   /* close in: point along the target's course plus a sideways lean that closes the gap at 0.6 of it per second. The old lean was three times as stiff and made the ship weave across the slot. */
  avoidHulls(aim, d, dt); aim.applyQuaternion(_gq.copy(S.q).invert()); const back = aim.z > 0;
  return { yaw: clamp(back ? Math.sign(aim.x || 1) : aim.x * 3, -1, 1), pitch: clamp(aim.y * 3, -1, 1), roll: 0 }; }
// trigger feel: a pulse in the right hand for guns, both hands for a missile; a standard gamepad rumbles
buzz.said = {};
function buzz(strength, ms, both) { try { const ses = renderer.xr.isPresenting && renderer.xr.getSession();
    if (ses) { for (const src of ses.inputSources) { const gp = src.gamepad; if (!gp) continue; const right = src.handedness === 'right'; if (!both && !right) continue;
        /* strength is for the right hand; with both set, the left hand gets the lighter second value. Two routes, since browsers differ on which one a headset controller offers. */
        const st = right || typeof both !== 'number' ? strength : both, h = gp.hapticActuators && gp.hapticActuators[0], v = gp.vibrationActuator; let via = 'none';
        if (h && h.pulse) { h.pulse(st, ms); via = 'pulse'; } else if (v && v.playEffect) { v.playEffect('dual-rumble', { duration: ms, strongMagnitude: st, weakMagnitude: st }); via = 'playEffect'; }
        if (!buzz.said[src.handedness]) { buzz.said[src.handedness] = true; log('haptics ' + src.handedness + ' hand: ' + via + (h ? ', hapticActuators' : '') + (v ? ', vibrationActuator' : '')); } } return; }
    const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(g => g && g.mapping === 'standard') : null, v = gp && gp.vibrationActuator; if (v && v.playEffect) v.playEffect('dual-rumble', { duration: ms, strongMagnitude: strength, weakMagnitude: strength * 0.6 }); } catch (e) {} }
// Collision damage. Below 3 m/s you only bump. Above that, damage rises with the speed you hit at: about 150 at 20 m/s (a quarter of your shield),
// 650 at 60 m/s (shield gone, armour scratched) and 1,450 at 125 m/s, which is the whole ship. share scales it for what you hit.
const crashDmg = v => Math.max(0, v - 6) * (10 + v * 0.02);
function crash(v, at, share, what) { const dmg = crashDmg(v) * share; if (dmg <= 0) return; S.lastHurt = { t: clockT, why: 'collision with ' + (what || 'something') + ' at ' + Math.round(v) + ' m/s' }; if (v > 20) log('COLLISION: ' + S.lastHurt.why + ', damage ' + Math.round(dmg));   /* CK: every hard hit is in the log, and the cause of a loss is named */ playerHurt(dmg, at); buzz(clamp(v / 60, 0.3, 1), 180, true);
  if (!S.dead) say('Collision' + (what ? ' with ' + what : '') + ' at ' + Math.round(v) + ' m/s. ' + (S.shield > 0.02 ? 'Shield ' + Math.round(S.shield * 100) + '%' : 'Shield down, armour ' + Math.round(S.armor * 100) + '%')); }
function toggleCruise() { if (S.lane) return; S.cruiseOn = !S.cruiseOn; say(S.cruiseOn ? 'Cruise engine spooling' : 'Cruise off'); sound.cue(S.cruiseOn ? 'spool' : 'thunk'); }
// ----- targeting -----
let target = null; const _tv = new THREE.Vector3(), _cv = new THREE.Vector3();
function worldPos(o, out) { return o.getWorldPosition(out); }
// ----- comms: canned calls to the targeted ship, chosen by who it is and what it is doing -----
const bHold = { t0: null, fired: false }, aHold = { t0: null, fired: false }; let trigLock = false;
const comm = { open: false, sel: 0, idle: 0, opts: [] };
function commOptions() { const c = target, X = (label, p, r) => ({ label, p, r });
  if (c && c.F) { const n = c.F.num, st = c.F.state;
    const intent = () => ['docked', 'request'].includes(st) ? `r_int${n}_dock` : ['laneIn', 'arrive', 'turn', 'final'].includes(st) ? `r_int${n}_in` : `r_int${n}_out`;
    return { who: 'ZEVULUN ' + n, list: [X('Say intentions', 'p_int' + n, intent), X('Check your squawk', 'p_sqk' + n, 'r_sqk' + n), X('Radio check', 'p_hail' + n, 'r_hail' + n)] }; }
  if (c && c.sq && c.sq.mode === 'silent') return { who: 'UNKNOWN SHIP', list: [X('Identify yourself', 'p_ident', 'r_ident')] };
  if (c && c.kind === 'W') { const k = c.obj === benayahu ? 'ben' : c.obj === yoav ? 'yoav' : 'yeh';
    return { who: c.name.toUpperCase(), list: [X('Request escort', 'p_esc_' + k, 'r_esc_' + k), X('Contact report', 'p_con_' + k, 'r_con_' + k)] }; }
  if (S.docked || insideBay(S.pos, 0)) return { who: 'SHILO CONTROL, FIGHTER BAY', list: [S.docked ? X('Request departure', 'p_lane', dockDepart) : X('Request docking', 'p_dock', dockClear), X('Radio check', 'p_radio', 'r_radio')] };   /* in the bay you always talk to Shilo, whatever ship you have tracked */
  return { who: 'SHILO CONTROL', list: [X('Radio check', 'p_radio', 'r_radio'), X('Request lane clearance', 'p_lane', 'r_lane'), X('Request approach', 'p_appr', 'r_appr'), S.docked ? X('Request departure', 'p_lane', dockDepart) : X('Request docking', 'p_dock', dockClear)] }; }
function openComm(v) { comm.open = v; comm.sel = 0; comm.idle = 0; commPanel.visible = v; if (v) { comm.opts = commOptions(); drawComm(); sound.cue('lock'); } }
function commNext() { comm.sel = (comm.sel + 1) % comm.opts.list.length; comm.idle = 0; drawComm(); }
function commSend(i) { const o = comm.opts.list[i]; if (!o) return; openComm(false);
  radioQ.length = 0; radioId(o.p); radioId(typeof o.r === 'function' ? o.r() : o.r);       // the reply follows after the usual radio pause
  if (o.p === 'p_ident' && target) target.vox = true; }                                // a voice reply identifies a dark ship on the traffic list
function updateComm(dt) { if (comm.open && (comm.idle += dt) > 9) openComm(false); }
function pickTarget(mode) { if (mode === 'gaze' && tutGazed()) { tutSkip(); return; } let best = null, bestA = mode === 'gaze' ? 7 * D2R : mode ? 4 * D2R : 16 * D2R; const ray = new THREE.Raycaster();
  let dir = new THREE.Vector3(); if (mode && mode !== 'gaze') { ray.setFromCamera(new THREE.Vector2(mode.x, mode.y), camera); dir.copy(ray.ray.direction); } else camera.getWorldDirection(dir);
  camera.getWorldPosition(_cv);
  // the traffic list: click a row, or look at it and press A in VR
  if (listPanel.visible) { if (mode === 'gaze' || !mode) ray.set(_cv, dir); const hit = ray.intersectObject(listPanel)[0];
    if (hit && hit.uv) { const h = listAt(hit.uv.x, hit.uv.y); if (h) { listAct(h, true); return; } } }   /* T, or A on a gamepad, only picks; a touch on the tracked row clears it */
  for (const c of CONTACTS) { if (!c.obj.visible) continue; worldPos(c.obj, _tv).sub(_cv); const d = _tv.length(); const ang = Math.max(0, _tv.angleTo(dir) - Math.atan(c.r / d)); if (ang < bestA) { bestA = ang; best = c; } }
  if (best) { target = best; sound.cue('lock'); say('Target: ' + known(best).name); lockCalls(); } else if (!mode || mode === 'gaze') { target = null; } }
// ----- traffic -----
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _qq = new THREE.Quaternion(), FWD = new THREE.Vector3(0, 0, -1), UPV = new THREE.Vector3(0, 1, 0);
// NPC flight: a ship turns at a limited rate that builds up and eases off, changes speed with limited acceleration and jerk,
// banks into turns and always moves along its nose (negative speed backs it up). Nothing snaps.
const FR = { rate: 0.065, angAcc: 0.022, acc: 5 };     // freighter: about 3.7 deg/s at most, 5 m/s2 outside the lane
const _nf = new THREE.Vector3(), _nu = new THREE.Vector3(), _ax = new THREE.Vector3(), _wd = new THREE.Vector3(), _ud = new THREE.Vector3(), _dq = new THREE.Quaternion();
function fly(F, dt, want, spdWant, accMax = FR.acc) {
  _nf.copy(FWD).applyQuaternion(F.q); _nu.copy(UPV).applyQuaternion(F.q);
  _ax.crossVectors(_nf, want); let sn = _ax.length(); const cs = _nf.dot(want); if (sn < 1e-6) { if (cs > 0) _ax.set(0, 0, 0); else { _ax.copy(_nu); sn = 1; } }
  const ang = Math.atan2(sn, cs); _wd.copy(_ax).normalize().multiplyScalar(Math.min(FR.rate, Math.sqrt(2 * FR.angAcc * ang) * 0.9));
  // bank into the turn, level out after it
  const yawRate = F.w.dot(_nu), bank = clamp(-yawRate * 5, -0.32, 0.32);
  _ud.copy(UPV).addScaledVector(_nf, -_nf.dot(UPV)).normalize().applyAxisAngle(_nf, bank);
  const rollErr = Math.atan2(_a.crossVectors(_nu, _ud).dot(_nf), _nu.dot(_ud)); _wd.addScaledVector(_nf, clamp(rollErr * 0.3, -0.035, 0.035));
  _a.copy(_wd).sub(F.w); const step = FR.angAcc * dt; if (_a.length() > step) _a.setLength(step); F.w.add(_a);
  const wl = F.w.length(); if (wl > 1e-7) { _dq.setFromAxisAngle(_a.copy(F.w).divideScalar(wl), wl * dt); F.q.premultiply(_dq).normalize(); }
  const accWant = clamp((spdWant - F.spd) * 0.4, -accMax, accMax), jerk = accMax * 0.6 * dt;
  F.acc += clamp(accWant - F.acc, -jerk, jerk); const before = F.spd - spdWant; F.spd += F.acc * dt; if (before * (F.spd - spdWant) < 0) { F.spd = spdWant; F.acc = 0; }
  F.vel.copy(_nf).multiplyScalar(F.spd); F.pos.addScaledVector(F.vel, dt); return ang; }
const toward = (F, p) => _b.copy(p).sub(F.pos).normalize().clone();
const arriveSpd = (d, cruise, decel) => Math.min(cruise, Math.sqrt(2 * decel * Math.max(0, d)) * 0.85);
const LANE_A = LANE_S.clone().addScaledVector(LANE_D, -1800);                 // line-up point behind gate one
function updateTraffic(dt) {
  for (const F of freighters) { F.t -= dt; const o = F.obj;
    switch (F.state) {
      case 'docked': F.vel.set(0, 0, 0); F.w.set(0, 0, 0); F.spd = F.acc = 0;
        if (F.t < 0) { F.state = 'request'; F.t = 9; radioId(F.num + '_depReq'); radioId(F.num + '_depOk'); radioId(F.num + '_depAck'); } break;
      case 'request': if (F.t < 0) F.state = 'depart'; break;
      case 'depart': { const d = F.pos.distanceTo(F.out), ang = fly(F, dt, toward(F, F.out), arriveSpd(d, 60, 0.8) + 20, FR.acc); if (d < 150) F.state = 'toLane'; break; }
      case 'toLane': { const d = F.pos.distanceTo(LANE_A), ang = fly(F, dt, toward(F, LANE_A), Math.max(30, arriveSpd(d, 170, 1.5) * Math.max(0.2, Math.cos(F.ang || 0)))); F.ang = ang; if (d < 260) F.state = 'lineUp'; break; }
      case 'lineUp': { fly(F, dt, toward(F, LANE_S), 170); if (_a.copy(F.pos).sub(LANE_S).dot(LANE_D) > -60) { F.state = 'laneOut'; radioId(F.num + '_lane'); } break; }
      case 'laneOut': { const along = _a.copy(F.pos).sub(LANE_S).dot(LANE_D); const onLine = LANE_S.clone().addScaledVector(LANE_D, along + 400);
        fly(F, dt, toward(F, onLine), 3000, 320);
        if (along > 30000) { F.state = 'away'; F.t = 50 + Math.random() * 40; o.visible = false; } break; }
      case 'away': if (F.t < 0) { F.state = 'laneIn'; o.visible = true; F.pos.copy(LANE_S).addScaledVector(LANE_D, 30000); F.q.setFromUnitVectors(FWD, LANE_D.clone().negate());
        F.spd = 3000; F.acc = 0; F.w.set(0, 0, 0); } break;
      case 'laneIn': { const d = F.pos.distanceTo(LANE_S); const onLine = LANE_S.clone().addScaledVector(LANE_D, Math.max(0, d - 400));
        fly(F, dt, toward(F, onLine), clamp(d * 0.12, 140, 3000), 450);
        if (d < 1500) { F.state = 'arrive'; F.acc = clamp(F.acc, -FR.acc, FR.acc); radioId(F.num + '_arrReq'); radioId(F.num + '_arrOk'); radioId(F.num + '_arrAck'); } break; }
      case 'arrive': { const d = F.pos.distanceTo(F.out), ang = fly(F, dt, toward(F, F.out), Math.max(4, arriveSpd(d, 140, 1.2) * Math.max(0.15, Math.cos(F.ang || 0)))); F.ang = ang;
        if (d < 150) F.state = 'turn'; break; }
      case 'turn': { const ang = fly(F, dt, F.out.clone().sub(F.berth).normalize(), 0, 1.2);        // stop off the berth and pivot to face out
        if (ang < 0.03 && F.w.length() < 0.004 && Math.abs(F.spd) < 0.6) F.state = 'final'; break; }
      case 'final': { const d = F.pos.distanceTo(F.berth);                                              // back in, nose pointed away from the berth
        fly(F, dt, F.pos.clone().sub(F.berth).normalize(), -Math.min(12, Math.sqrt(0.8 * d) * 0.8), 0.8);
        if (d < 2.5) { F.state = 'docked'; F.t = 45 + Math.random() * 40; radioId(F.num + '_dock'); } break; } }
    o.position.copy(F.pos); o.quaternion.copy(F.q);
    const thrust = Math.abs(F.acc) > 0.2 || Math.abs(F.spd) > 30 ? 1 : 0.15; for (const gl of o.userData.glows) gl.material.opacity += ((0.25 + 0.7 * thrust) - gl.material.opacity) * Math.min(1, dt * 2); }
  // the Kinor patrol is flown by the fighter AI in 11_war.js
}
const ctlFor = F => F.num === 72 ? 'ctlB' : 'ctlA';
// ----- radio: recorded voices, each from its own ship; captions only when asked for -----
const radioQ = [], heard = []; let radioCur = null, radioT = 0, radioGap = 0, capText = '', capWho = '';
function radioId(id) { const L = LINES[id]; if (L && radioQ.length < 12) radioQ.push({ id, voice: L.v, who: L.who, text: L.t }); }
// ambient exchanges keep the place alive: one every half minute or so, never the same one twice in a short while
let ambT = 20, ambLast = []; const callT = {};
function updateAmbient(dt) { if (TUT.on) return; ambT -= dt; if (ambT > 0 || radioQ.length || radioCur) return; ambT = 28 + Math.random() * 30;
  const pool = AMBIENT.filter(x => !ambLast.includes(x[0])); const pick = pool[(Math.random() * pool.length) | 0]; if (!pick) return;
  if (RUN_IDS.includes(pick[0])) { if (clockT - (LIFE.last[pick[0]] || -999) < 150 || !lifeRadio(pick[0])) return; LIFE.last[pick[0]] = clockT; }   // a call about shuttles goes out only with the shuttles it describes
  ambLast.push(pick[0]); if (ambLast.length > 12) ambLast.shift(); pick.forEach(radioId); }
// paint a capital ship with your radar and it answers
function lockCalls() { if (S.emcon || !target) return; const id = target.obj === yehoshua ? 'tYeh' : target.obj === benayahu ? 'tBen' : null;
  if (id && !(callT[id] > clockT)) { callT[id] = clockT + 90; radioId(id); } }
function updateRadio(dt) { if (radioCur) { radioT -= dt; if (radioT <= 0) { radioCur = null; radioGap = radioQ[0] && radioQ[0].first ? 0.15 : 1.2;   /* BK: an answer to the pilot does not wait out the pause between lines */  sound.cue('squelchOff'); setCaption('', ''); } return; }
  if (radioGap > 0) { radioGap -= dt; return; }
  if (VC && VC.held) return;     // the pilot is talking on X: the next line waits
  if (radioQ.length && sound.waiting(radioQ[0].id)) return;     // the first voices may still be decoding
  const n = radioQ.shift(); if (!n) return; radioCur = n; const dur = sound.play(n.id, n.voice); heard.push(n.id + (dur ? ' ' + dur.toFixed(1) + 's' : ' silent')); if (heard.length > 30) heard.shift(); radioT = dur ? dur + 0.2 : 2.2 + n.text.length / 15; sound.cue('squelchOn'); setCaption(n.who, n.text); }
function setCaption(who, text) { capWho = who; capText = text; const el = $('cap'); el.style.display = text && capsOn && !renderer.xr.isPresenting ? 'block' : 'none'; el.innerHTML = text ? `<b>${who}:</b> ${text}` : '';
  const g = capC.getContext('2d'); g.clearRect(0, 0, 1024, 160); if (text && capsOn) { g.fillStyle = 'rgba(4,8,12,0.82)'; g.fillRect(0, 0, 1024, 160); g.fillStyle = '#9cc8ff'; g.font = "600 30px Exo2, sans-serif"; g.fillText(who, 20, 40);
    g.fillStyle = '#e8edf2'; g.font = "28px Exo2, sans-serif"; wrap(g, text, 20, 82, 984, 34); } capT.needsUpdate = true; }
function wrap(g, t, x, y, w, lh) { const words = t.split(' '); let line = ''; for (const wd of words) { const tst = line ? line + ' ' + wd : wd; if (g.measureText(tst).width > w) { g.fillText(line, x, y); y += lh; line = wd; } else line = tst; } if (line) g.fillText(line, x, y); }
let msg = '', msgT = 0; function say(t) { msg = t; msgT = 4; }
// ----- flight -----
const _pv = new THREE.Vector3(), _dv = new THREE.Vector3();
// COAST numbers (build BR, first pass): gyro turn rate share, and the cold-gas trim's push in m/s2
const COAST = { gyro: 0.7, trimA: 5 };
const _f = new THREE.Vector3(), _u = new THREE.Vector3(), _r = new THREE.Vector3(), _w = new THREE.Vector3(), _sp = new THREE.Vector3();
const input = { pitch: 0, roll: 0, yaw: 0 }, FOLLOW_SIGN = [1, 1];
let collideT = 0, laneMsg = 0, zoneT = 0;
function flight(dt) {
  const vr = renderer.xr.isPresenting; const inp = { pitch: 0, roll: 0, yaw: 0 }; let thrD = 0, thrAbs = null, boost = false;
  const k = (a, b) => (keys[a] ? 1 : 0) - (keys[b] ? 1 : 0);
  inp.pitch = k('ArrowDown', 'ArrowUp'); inp.yaw = k('ArrowRight', 'ArrowLeft'); inp.roll = k('KeyD', 'KeyA'); thrD = k('KeyW', 'KeyS'); boost = !!keys.Tab; let fire = !!keys.Space || mouseFire;
  if (mouseFlight && !freeLook && mouse.in && !vr && !extView) { const dz = v => Math.abs(v) < 0.05 ? 0 : (v - Math.sign(v) * 0.05) / 0.95; inp.pitch += clamp(-dz(mouse.y) * 1.6, -1, 1); inp.yaw += clamp(dz(mouse.x) * 1.6, -1, 1); }
  const pad = readPad(); if (pad) { inp.pitch += pad.pitch; inp.roll += pad.roll; inp.yaw += pad.yaw; thrD += pad.thrD; boost ||= pad.boost; fire ||= pad.fire; }
  const x = vr ? readXR(dt) : null; if (x) { inp.pitch += x.pitch; inp.roll += x.roll; inp.yaw += x.yaw; thrD += x.thrD; thrAbs = x.thrAbs; boost ||= x.boost; fire ||= x.fire; }
  playerFire(dt, fire && !paused);
  if (S.match && S.follow && target && target === S.matchT) { const ap = followSteer(dt); if (ap === 'atmo') { S.match = false; S.thr = 0; say('Intercept off: ' + known(target).name + ' is entering the atmosphere. Your Gidon stays in space.'); } else if (ap) { /* the autopilot moves the stick like a calm pilot: three quarters of full travel at most, and it takes a quarter second to get there */ const sl = dt * (S.apSlew || 4), cp = S.apCap || 0.75; S.apP += clamp(clamp(ap.pitch, -cp, cp) - S.apP, -sl, sl); S.apY += clamp(clamp(ap.yaw, -cp, cp) - S.apY, -sl, sl); inp.pitch = S.apP * FOLLOW_SIGN[0]; inp.yaw = S.apY * FOLLOW_SIGN[1]; inp.roll = 0; } else { S.match = false; say('Intercept off: target lost'); } }
  for (const a of ['pitch', 'roll', 'yaw']) { inp[a] = clamp(inp[a], -1, 1); input[a] += (inp[a] - input[a]) * Math.min(1, dt * 8); }
  S.thr = thrAbs !== null ? thrAbs : clamp(S.thr + thrD * dt * 0.45, 0, 1);
  // match speed: hold the throttle at the target's speed until the pilot moves the throttle, drops the target or goes to cruise
  if (S.match) { if (thrD !== 0 || thrAbs !== null || !target || target !== S.matchT || S.cruiseOn || S.lane) { S.match = false; say('Intercept off'); }
    else { const e = target.ent || target.obj.userData.ent, v = S.follow ? S.followSpd : e && e.vel ? e.vel.length() : 0; S.thr = clamp(v / 260, 0, 1); if (v > 262 && S.boost > 0.05 && S.vel.length() < v - 8) boost = true;   /* boost only until the wanted speed is reached. It used to stay lit for any speed over 262, which sent the ship in at 500 m/s whatever the autopilot asked for and carried it through the slot. */ } }
  // COAST (build BR): engines cold, the stick turns the ship on gyros, the throttle becomes a cold-gas trim along the nose. Boost ends the coast with a burn.
  S.trim = 0; if (S.coast) { if (boost && !(typeof heatLocked === 'function' && heatLocked())) coastSet(false, 'boost'); else { boost = false; S.trim = thrAbs !== null ? (Math.abs(thrAbs - S.coastThr) > 0.08 ? clamp((thrAbs - S.coastThr) * 4, -1, 1) : 0) : thrD; S.thr = thrAbs !== null ? S.thr : S.coastKeep; } }
  if (boost && typeof heatLocked === 'function' && heatLocked()) { boost = false; if (typeof boostDenied === 'function') boostDenied(); }   /* BR: no boost at the heat limit */
  S.boosting = boost && S.boost > 0.02 && !S.lane && !S.cruiseOn; S.boost = clamp(S.boost + (S.boosting ? -dt / shopBoost() : dt / 14), 0, 1);
  _f.set(0, 0, -1).applyQuaternion(S.q); _u.set(0, 1, 0).applyQuaternion(S.q); _r.set(1, 0, 0).applyQuaternion(S.q);
  if (S.lane) { S.assist = true; // carried along the lane
    S.lane.t += dt; const sp = Math.min(3000, S.spd + dt * 600); S.spd = sp; _qq.setFromUnitVectors(FWD, LANE_D); S.q.slerp(_qq, 1 - Math.exp(-dt * 2.5));
    S.vel.copy(LANE_D).multiplyScalar(sp); S.pos.addScaledVector(S.vel, dt);
    const along = S.pos.clone().sub(LANE_S).dot(LANE_D); _sp.copy(LANE_S).addScaledVector(LANE_D, along); S.pos.lerp(_sp, 1 - Math.exp(-dt * 1.5));
    if (along > LANE_LEN * 0.97) { S.lane = null; S.spd = 400; say('Lane exit. Yerushalayim below.'); radioId('laneOut'); sound.cue('laneOut'); }
    return; }
  const rateP = 1.15, rateY = 0.55, rateR = 2.3, cruiseLimit = S.cruise > 0.5 ? 0.35 : S.coast ? COAST.gyro : 1;
  _w.set(input.pitch * rateP * cruiseLimit, -input.yaw * rateY * cruiseLimit, -input.roll * rateR * cruiseLimit);
  S.w.lerp(_w, 1 - Math.exp(-dt * 5));
  _qq.setFromEuler(new THREE.Euler(S.w.x * dt, S.w.y * dt, S.w.z * dt, 'XYZ')); S.q.multiply(_qq).normalize();
  S.cruise = clamp(S.cruise + (S.cruiseOn ? dt / 3 : -dt / 1.5), 0, 1);
  const tgt = S.cruise > 0.999 ? 1400 : S.boosting ? 520 : S.thr * 260;
  const acc = S.cruise > 0.999 ? 500 : S.boosting ? 120 : 70;
  _f.set(0, 0, -1).applyQuaternion(S.q);
  // Flight assist. ON (the default): a flight computer fires thrusters so the ship flies where its nose points, like an aircraft. Everything else in the game assumes this.
  // OFF: Newton. Your velocity stays as it is until you thrust. The throttle is thrust along the nose and nothing else; turning the nose does not turn your path.
  // To slow down, point back along your path and burn. A 700 m/s limit stands in for the fuel you do not have to manage.
  // The autopilot, cruise, the lane and docking all need the computer, so each of them switches assist back on.
  if (S.coast && (S.match || S.cruiseOn || S.cruise > 0.01 || BAY.phase || S.docked)) coastSet(false, S.docked || BAY.phase ? 'docking' : S.match ? 'intercept' : 'cruise');
  if (!S.assist && (S.match || S.cruiseOn || S.cruise > 0.01 || BAY.phase || S.docked)) { S.assist = true; say('Flight assist on'); }
  _pv.copy(S.vel); S.rcsA = 0;
  if (GRV.ap && gravAuto(dt)) { /* CC: the orbit burn has the engines (12_zzzzzzzgrav.js) */ }
  else if (S.coast) { gravStep(dt);   /* CC: nothing holds a coasting ship against the moon's pull */ if (S.trim) S.vel.addScaledVector(_f, S.trim * COAST.trimA * dt); S.spd = Math.max(0, S.vel.dot(_f)); }
  else if (!S.assist) { gravStep(dt); S.vel.addScaledVector(_f, (S.boosting ? 120 : S.thr * 70) * dt); const v = S.vel.length(); if (v > ASSIST_CAP) S.vel.multiplyScalar(ASSIST_CAP / v); S.spd = Math.max(0, S.vel.dot(_f)); }
  else { S.spd += clamp(tgt - S.spd, -acc * dt * 1.4, acc * dt); S.vel.lerp(_f.multiplyScalar(S.spd), 1 - Math.exp(-dt * 2.2)); }     // flight model 2: mostly aircraft, a little drift
  if (S.assist && !S.coast && dt > 0) { const sp = _pv.length(); _dv.copy(S.vel).sub(_pv); if (sp > 1) _dv.addScaledVector(_pv, -_dv.dot(_pv) / (sp * sp)); S.rcsA = _dv.length() / dt; }   /* BR: sideways push the flight computer made this frame, which warms the hull */
  S.pos.addScaledVector(S.vel, dt);
  // enter the lane through gate one, nose along the lane
  const rel = S.pos.clone().sub(LANE_S), ax = rel.dot(LANE_D), radial = rel.clone().addScaledVector(LANE_D, -ax).length();
  if (Math.abs(ax) < 60 && radial < 140 && S.vel.dot(LANE_D) > S.vel.length() * 0.6 && S.vel.length() > 20) { S.lane = { t: 0 }; S.cruiseOn = false; if (S.coast) coastSet(false, 'lane'); say('Lane engaged. Hands off; the lane flies you.'); sound.cue('laneIn');
    radioId('laneIn'); }
  // collisions
  collideT -= dt; for (const so of SOLIDS) { if (!so.o.visible) continue; if (dockHeld(so.o)) continue; /* on the pad the bay has you */ const lp = so.o.worldToLocal(S.pos.clone().add(world.position)); const d = so.sd(lp);
    if (d < 12) { const e = 2; const g = new THREE.Vector3(so.sd(lp.clone().add(new THREE.Vector3(e, 0, 0))) - so.sd(lp.clone().add(new THREE.Vector3(-e, 0, 0))),
        so.sd(lp.clone().add(new THREE.Vector3(0, e, 0))) - so.sd(lp.clone().add(new THREE.Vector3(0, -e, 0))), so.sd(lp.clone().add(new THREE.Vector3(0, 0, e))) - so.sd(lp.clone().add(new THREE.Vector3(0, 0, -e)))).normalize();
      g.transformDirection(so.o.matrixWorld); S.pos.addScaledVector(g, 12 - d); const vn = S.vel.dot(g); if (vn < 0) S.vel.addScaledVector(g, -vn * 1.4); S.spd *= 0.5;
      if (vn < -3) crash(-vn, S.pos.clone().addScaledVector(g, -10), 1);   // damage grows with how hard you hit: see crash()
      if (collideT < 0) { sound.cue('bump'); collideT = 2; if (so.o === station && !(callT.bump > clockT)) { callT.bump = clockT + 60; radioId('bump'); } } } }
  // ship to ship: every craft is a ball of its own radius. Both take damage by closing speed; the lighter one takes more of it and is thrown further.
  if (!S.docked && !S.dead) for (const e of ENTS) { if (e.dead || e.down || e.gone || !e.obj.visible || e.kind === 'station' || e.kind === 'capital') continue; if (e.pw && typeof PW !== 'undefined' && clockT - (PW.lockT ?? -9) < 0.5) continue;   /* BZ: Shofar Two held on his slot is placed by the formation code, which keeps him 18 m clear of you */ const n = _sp.copy(S.pos).sub(e.obj.position); if (e.kind === 'fighter' && e.vel) n.addScaledVector(e.vel, -dt);   /* BZ: you have already moved this frame and the fighters have not, so a craft flying beside you at 500 m/s was tested 15 to 25 m behind where it is. Test it where its own step will put it. */
    const d = n.length(), R = e.r + 7; if (d >= R || d < 0.01) continue;
    n.divideScalar(d); const big = e.kind === 'fighter' || e.kind === 'shuttle' ? 0.5 : 1, vr = _w.copy(S.vel).sub(e.vel || _w.set(0, 0, 0)).dot(n); S.pos.addScaledVector(n, (R - d) * big); if (big < 1) e.obj.position.addScaledVector(n, -(R - d) * 0.5);
    if (vr < 0) { S.vel.addScaledVector(n, -vr * (0.6 + big * 0.8)); if (big < 1 && e.vel) e.vel.addScaledVector(n, vr * 0.7); S.spd = S.vel.length();
      if (vr < -3) { const at = S.pos.clone().addScaledVector(n, -7); crash(-vr, at, big * 2, known(e.contact || { name: 'a ship' }).name); if (big < 1 && !e.pw) hurt(e, crashDmg(-vr), 'collision', at);   /* BZ: contact with the lead no longer destroys Shofar Two */ else if (e.hl) hurt(e, crashDmg(-vr) * 0.3, 'collision', at); sound.cue('bump'); } } }
  const pd = S.pos.distanceTo(PC) - PR; if (pd < 4000) { const n = S.pos.clone().sub(PC).normalize(); S.pos.copy(PC).addScaledVector(n, PR + 4000); const vn = S.vel.dot(n); if (vn < 0) S.vel.addScaledVector(n, -vn); if (collideT < 0) { say('Atmosphere warning. Pull up.'); collideT = 3; } }
  S.shield = Math.min(1, S.shield + dt * 0.02);
  // traffic zone call when you fly in close
  zoneT -= dt; if (zoneT < 0 && sdStation(station.worldToLocal(S.pos.clone().add(world.position))) < 220 && S.spd > 60) { zoneT = 40; radioId('zone'); }
}
