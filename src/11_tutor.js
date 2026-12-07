// ---------- check ride: a guided first flight. Shofar Lead talks you through the ship one step at a time; each step waits until you do it. ----------
// Tick "Guided first flight" on the menu. Raids, the Zevach and the background radio traffic hold off until the ride ends.
// Skip a step: O on the keyboard; in the headset, look at the task card and press A.
const TUT = { on: false, i: -1, t: 0, hold: 0, nudged: false, okN: 0, drone: null, q0: new THREE.Quaternion(), jamOn: false, msl0: 0, shown: '' };
const tutCtl = name => { const r = GUIDE.find(g => g[0].startsWith(name)); if (!r) return ''; const vr = renderer.xr.isPresenting; return vr ? r[3] : (readPad() && r[2]) || r[1]; };
const tutFriend = () => !!target && target.kind === 'F' && !!target.ent && target.ent.fac === 'isr';
const tutDroneHit = () => { const e = TUT.drone && TUT.drone.e; return !e || e.dead || e.sh < e.shMax - 1 || e.hl < e.hlMax; };
const TUT_STEPS = [
  { id: 't_intro', auto: true, task: () => ['Listen to Shofar Lead', ''] },
  { id: 't_look', auto: true, task: () => ['Look around the cockpit', 'Navigation, traffic list, tactical plot, target camera, status'] },
  { id: 't_thr', task: () => ['Throttle past half power', tutCtl('Throttle')], done: () => S.thr > 0.5 },
  { id: 't_steer', enter: () => TUT.q0.copy(S.q), task: () => ['Swing the nose around', tutCtl('Pitch and roll') + '   Yaw: ' + tutCtl('Yaw')], done: () => S.q.angleTo(TUT.q0) > 0.6 },
  { id: 't_boost', task: () => ['Hold boost for one second', tutCtl('Boost')], done: () => S.boosting, holdT: 0.8 },
  { id: 't_target', enter: () => { target = null; }, task: () => ['Select Shilo Station', tutCtl('Target')], done: () => !!target },
  { id: 't_list', enter: () => { TUT.tab0 = LISTV.tab; }, task: () => ['Change the traffic list to another group', tutCtl('Traffic list group')], done: () => LISTV.tab !== TUT.tab0 },
  { id: 't_touch', enter: () => { TUT.tgt0 = target; LISTV.tab = 0; LISTV.page = 0; }, task: () => ['Pick a ship from the list', renderer.xr.isPresenting ? 'Touch its row with your fingertip' : 'Click its row'], done: () => !!target && target !== TUT.tgt0 },
  { id: 't_friend', enter: () => { LISTV.tab = 2; LISTV.page = 0; }, task: () => ['Select a friendly fighter', tutCtl('Next friendly fighter')], done: tutFriend },
  { id: 't_follow', enter: () => { LISTV.tab = 0; LISTV.page = 0; }, task: () => ['Intercept it, hands off the throttle', tutCtl('Intercept')], done: () => S.match && S.follow && S.followD < 220, holdT: 4 },
  { id: 't_break', task: () => ['Move the throttle to break off', tutCtl('Throttle')], done: () => !S.match },
  { id: 't_radar', task: () => ['Switch the radar to active', tutCtl('Radar on or off')], done: () => !S.emcon },
  { id: 't_passive', task: () => ['Switch the radar back to passive', tutCtl('Radar on or off')], done: () => S.emcon },
  { id: 't_jam', enter: () => { TUT.jamOn = false; }, task: () => ['Jammer on, then off', tutCtl('Jammer')], done: () => { TUT.jamOn ||= S.jam; return TUT.jamOn && !S.jam; } },
  { id: 't_range', auto: true, task: () => ['Radar range and rear camera run themselves', tutCtl('Radar range') + '   ' + tutCtl('Rear camera')] },
  { id: 't_drone', enter: tutDrone, task: () => ['Select the target drone and close inside 1 km', tutCtl('Target')], done: () => { const d = TUT.drone; return !d || d.e.dead || (target === d.ct && d.o.position.distanceTo(S.pos) < 1000); } },
  { id: 't_guns', task: () => ['Hit the drone with guns', tutCtl('Fire')], done: tutDroneHit },
  { id: 't_msl', enter: () => { TUT.msl0 = S.msl; }, task: () => ['Hold it ahead until LOCK, then launch a missile', tutCtl('Missile')], done: () => S.msl < TUT.msl0 || TUT.msl0 <= 0 || !TUT.drone || TUT.drone.e.dead, holdT: 2.5 },
  { id: 't_kill', auto: true, enter: tutDroneOff, task: () => ['Weapons check complete', ''] },
  { id: 't_comms', task: () => ['Select Shilo, open comms, request docking', tutCtl('Comms')], done: () => BAY.cleared || S.docked },
  { id: 't_dock', task: () => ['Land on pad two: under 100 m/s in, under 10 m/s over the pad', 'Follow the green lights'], done: () => S.docked },
  { id: 't_depart', task: () => ['Open comms, request departure, throttle up', tutCtl('Comms')], done: () => !S.docked },
  { id: 't_done', auto: true, task: () => ['Check ride complete', ''] } ];

// the target drone: a raider hull on a slow 600 m circle, 3 km ahead of where you were when it was called. It never shoots, and the fleet leaves it to you.
function tutDrone() { const o = buildOrev(); world.add(o); const c = new THREE.Vector3(0, 0, -1).applyQuaternion(S.q).multiplyScalar(3000).add(S.pos);
  const ct = { name: 'Target drone', he: 'מטרה', cls: 'Target drone, 12 m', obj: o, kind: 'F', emit: 0.35, sweep: 2, r: 7, plan: 'fighter', sq: { code: '0041', call: 'DRONE', type: 'Target drone', fac: 'Israelite' } };
  CONTACTS.push(ct); const e = makeFighter(o, 'mid', { contact: ct, drone: true, st: 'drone' }); ct.ent = e; TUT.drone = { o, c, ct, e, a: 0 }; tutDroneMove(0); }
function tutDroneMove(dt) { const d = TUT.drone; if (!d || d.e.dead) return; d.a += dt * 90 / 600; const o = d.o;
  o.position.set(d.c.x + Math.cos(d.a) * 600, d.c.y, d.c.z + Math.sin(d.a) * 600); d.e.vel.set(-Math.sin(d.a) * 90, 0, Math.cos(d.a) * 90); o.lookAt(_tu1.copy(o.position).add(d.e.vel)); o.rotateY(Math.PI); }
function tutDroneOff() { const d = TUT.drone; if (!d) return; TUT.drone = null; world.remove(d.o); let i = ENTS.indexOf(d.e); if (i >= 0) ENTS.splice(i, 1); i = CONTACTS.indexOf(d.ct); if (i >= 0) CONTACTS.splice(i, 1); if (target === d.ct) target = null; }
const _tu1 = new THREE.Vector3(), _tu2 = new THREE.Vector3();

// task card: a small panel up and to the left of the gunsight in the headset, a box at the top left of the flat screen
const tutC = document.createElement('canvas'); tutC.width = 1024; tutC.height = 288; const tutG = tutC.getContext('2d'), tutT = new THREE.CanvasTexture(tutC); tutT.colorSpace = THREE.SRGBColorSpace;
const tutPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.14), new THREE.MeshBasicMaterial({ map: tutT, transparent: true, depthWrite: false, depthTest: false, toneMapped: false }));
tutPanel.position.set(-0.3, EYE.y + 0.02, EYE.z - 0.75);   /* under the glass, which is 1.42 m high here */ tutPanel.lookAt(EYE); tutPanel.renderOrder = 29; tutPanel.visible = false; cockpit.add(tutPanel);
const tutEl = document.createElement('div'); tutEl.style.cssText = 'position:fixed;left:14px;top:14px;max-width:min(520px,80vw);background:rgba(6,12,18,.88);border:1px solid #2f6f96;padding:10px 14px;font:15px/1.4 Exo2,system-ui,sans-serif;color:#e8edf2;z-index:4;display:none'; document.body.appendChild(tutEl);
function tutDraw() { const s = TUT_STEPS[TUT.i]; if (!s) return; const [task, ctl] = s.task(), vr = renderer.xr.isPresenting, key = TUT.i + task + ctl + vr; if (key === TUT.shown) return; TUT.shown = key;
  const head = 'CHECK RIDE   ' + (TUT.i + 1) + ' / ' + TUT_STEPS.length, skip = vr ? 'Skip: point here, pull the trigger' : 'Skip this step: O';
  const g = tutG; g.clearRect(0, 0, 1024, 288); g.fillStyle = 'rgba(6,12,18,0.9)'; g.fillRect(0, 0, 1024, 288); g.strokeStyle = '#6fc8ff'; g.lineWidth = 4; g.strokeRect(3, 3, 1018, 282);
  g.textAlign = 'left'; g.fillStyle = '#6fc8ff'; g.font = '700 34px Oxanium, sans-serif'; g.fillText(head, 28, 52); g.fillStyle = '#8fa2b4'; g.font = '500 26px Exo2, sans-serif'; g.textAlign = 'right'; g.fillText(skip, 996, 50); g.textAlign = 'left';
  g.fillStyle = '#e8edf2'; g.font = '600 44px Exo2, sans-serif'; let fs = 44; while (g.measureText(task).width > 968 && fs > 26) { fs -= 2; g.font = '600 ' + fs + 'px Exo2, sans-serif'; } g.fillText(task, 28, 138);
  g.fillStyle = '#ffb347'; g.font = '600 40px Exo2, sans-serif'; fs = 40; while (g.measureText(ctl).width > 968 && fs > 24) { fs -= 2; g.font = '600 ' + fs + 'px Exo2, sans-serif'; } g.fillText(ctl, 28, 222); tutT.needsUpdate = true;
  tutEl.innerHTML = `<div style="font:700 14px Oxanium,sans-serif;color:#6fc8ff">${head} <span style="font:500 12px Exo2,sans-serif;color:#8fa2b4">&nbsp; ${skip}</span></div><div style="font-weight:600;font-size:17px;margin-top:4px">${task}</div><div style="color:#ffb347;font-weight:600">${ctl}</div>`; }

function tutStart() { if (TUT.on) return; TUT.on = true; TUT.i = -1; TUT.okN = 0; radioQ.length = 0; log('check ride started'); tutNext(false); }
function tutEnd() { TUT.on = false; tutDroneOff(); tutPanel.visible = false; tutEl.style.display = 'none'; TUT.shown = ''; raid.next = Math.max(raid.next, 90); log('check ride ended');
  try { localStorage.setItem('shofarTut', 'done'); } catch (e) {} const b = $('tutbox'); if (b) b.checked = false; }
// leave the ride part-way: untick the box on the menu and start again
function tutQuit() { radioQ.length = 0; tutEnd(); say('Check ride ended'); }
function tutNext(praise) { if (praise) radioId('t_ok' + (1 + TUT.okN++ % 4)); TUT.i++; const s = TUT_STEPS[TUT.i]; if (!s) { tutEnd(); return; }
  TUT.t = 0; TUT.hold = 0; TUT.nudged = false; if (s.enter) s.enter(); radioId(s.id); tutDraw(); }
function tutSkip() { if (!TUT.on) return; radioQ.length = 0; if (TUT.i < TUT_STEPS.length - 1) radioId('t_skip'); tutNext(false); }
// in the headset: are you looking at the task card?
function tutGazed() { if (!TUT.on || !tutPanel.visible) return false; camera.getWorldDirection(_tu1); camera.getWorldPosition(_tu2); const d = tutPanel.getWorldPosition(new THREE.Vector3()).sub(_tu2).normalize(); return d.dot(_tu1) > Math.cos(11 * D2R); }
function updateTutor(dt) { if (!TUT.on) return; const s = TUT_STEPS[TUT.i], vr = renderer.xr.isPresenting, talking = !!radioCur || radioQ.length > 0; TUT.t += dt; tutDroneMove(dt);
  tutPanel.visible = vr; tutEl.style.display = vr || extView ? 'none' : 'block'; tutDraw();
  if (s.auto) { if (TUT.t > 2.5 && !talking) tutNext(false); return; }
  if (s.done()) { TUT.hold += dt; if (TUT.hold > (s.holdT || 0.5)) tutNext(true); }
  else { TUT.hold = 0; if (TUT.t > 80 && !TUT.nudged && !talking) { TUT.nudged = true; radioId('t_nudge'); } } }
