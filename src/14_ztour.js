// ===== THE TOUR (Tov, 18 Dec 2026: "I would like to show this game off to people. But no one is going to have time to learn how to play it.") =====
// A page of its own, "Shofar: The Tour" (dist/tour.html, built by tools/build.js with TOUR_BUILD on; ?tour in the address does the same on the game page).
// The guest only looks round: the autopilot flies Shofar One along a fixed route, Shofar Two flies formation beside them, and a narrator speaks at each stop.
// The tour runs inside the full game, so every new model, shader and place in a later build shows up in it by itself.
//
// TO CHANGE THE ROUTE: edit TOUR_STOPS below. Each stop is one leg:
//   id, title          the name on the HUD while the leg runs
//   frame              whose frame the points are in: 'fleet' (Shilo's frame, metres), 'gilad' (Yerushalayim's centre), 'ring' (the ring's own frame,
//                      z = 0 is the ring plane), 'moon' (the moon's own frame, turning with her), 'wreck' (centred on a derelict)
//   pts()              the points of the path in that frame, worked out when the leg starts. The ship flies a smooth curve through them.
//   v0, v1             speed at the start and the end of the leg, m/s. The leg lasts as long as the curve takes at those speeds.
//   fade               true: the screen goes black for a moment between the last leg and this one (a jump across the system)
//   say                [seconds into the leg, who, line]. who: 'n' narrator, 'two' the wingman (a second voice), 'radio' a recorded radio line by its id
//   wing               the wingman's slot through the leg: [seconds, right, up, back, roll, orbit] in metres off your ship and radians.
//                      roll spins him about his nose (2 * PI for an aileron roll); orbit swings his slot round your nose (2 * PI for a barrel roll round you).
//   nose               optional: degrees the nose sits above (+) or below (-) the path, to frame a view
//   up                 optional: which way is up in that frame for a point p (default: radial for Yerushalayim and the moon, the ring's pole, else +y)
//   dur, step(dt)      a leg flown by its own code in place of a curve (the fight, the pad service): how long it lasts, and what moves each frame
//   docked             true: the ship counts as clamped on its pad, so the pad crew services it (missiles, boost, hull) and the bill is charged
//   a line in say may be a function that returns the text, read when the line comes up (the service bill)
// Keys on screen: N or Page Down skips to the next stop. In the headset: B skips, hold A to recentre the seat.
const TOUR = { on: (typeof TOUR_BUILD !== 'undefined' && TOUR_BUILD) || Q.has('tour'), run: false, i: -1, t: 0, T: 0, L: 0, cv: null, leg: null, alpha: 1, done: false, began: false,
  fo: new THREE.Vector3(), fq: new THREE.Quaternion(), p: new THREE.Vector3(), q: new THREE.Quaternion(), prev: new THREE.Vector3(), snap: true, said: 0, cap: '', capWho: '', capT: 0,
  wing: null, foes: [], fight: null, voice: null, voice2: null, bQ: false, kQ: 0, logT: 0, fps: [], allow: false };
const _trv1 = new THREE.Vector3(), _trv2 = new THREE.Vector3(), _trv3 = new THREE.Vector3(), _trv4 = new THREE.Vector3(), _trq1 = new THREE.Quaternion(), _trq2 = new THREE.Quaternion(), _trm = new THREE.Matrix4();
const TRV = (x, y, z) => new THREE.Vector3(x, y, z);
// a point on the moon in her own frame: a direction and a height over her ground
const tourMoonPt = (d, alt) => { const n = d.clone().normalize(); return n.multiplyScalar(MOON_R + mtH(n.x, n.y, n.z) + alt); };
// turn a unit vector a toward b by the angle k (radians) on the sphere
const tourTurn = (a, b, k) => { const ax = _trv1.crossVectors(a, b).normalize(); return a.clone().applyAxisAngle(ax, k); };

const TOUR_STOPS = [
  { id: 'hangar', title: "SHILO STATION: THE FIGHTER BAY", frame: 'fleet', v0: 2, v1: 14,
    pts: () => [TRV(1360, -184.5, -2), TRV(1360, -181, 10), TRV(1360, -176, 45), TRV(1360, -172, 90), TRV(1360, -170, 126)],
    say: [[1.5, 'n', 'Welcome to Shofar. You sit in a Gidon fighter in the hangar of Shilo Station. Just look around. The ship flies itself today.'],
      [11, 'radio', 'r_depart'], [19, 'n', 'Off your right wing is Shofar Two, your wingman, who launches with you and stays with you all the way.']],
    wing: [[0, 48, 0, 0, 0, 0], [9, 48, 0, 0, 0, 0], [24, 30, 0, 6, 0, 0]] },
  { id: 'launch', title: 'SHILO STATION', frame: 'fleet', v0: 14, v1: 190,
    pts: () => [TRV(1360, -170, 126), TRV(1365, -168, 300), TRV(1450, -230, 700), TRV(1800, -420, 950), TRV(2350, -560, 700), TRV(2700, -520, 250)],
    say: [[3, 'two', 'Two is with you. Clear of the bay.'], [7, 'n', 'Shilo Station orbits Yerushalayim, the capital world of the Judean system. Freighters, tugs and shuttles work her docking ring all day long.']],
    wing: [[0, 30, 0, 6, 0, 0], [8, 22, 0, 10, 0, 0]] },
  { id: 'fleet', title: 'THE FLEET AT SHILO', frame: 'fleet', v0: 190, v1: 230,
    pts: () => [TRV(2700, -520, 250), TRV(3250, -350, -300), TRV(3700, 150, -1500), TRV(3850, 900, -3300), TRV(3700, 1650, -4700), TRV(2600, 1700, -4870), TRV(1000, 1700, -4880),
      TRV(-200, 1650, -4600), TRV(-1100, 1500, -3600), TRV(-1900, 1380, -2720), TRV(-2800, 1250, -1900), TRV(-3900, 800, -600), TRV(-4300, 200, 1200), TRV(-3200, -200, 3200)],
    say: [[2, 'n', 'Below you, the frigate Benayahu rides at the docking arm. Ahead and high is the battleship Yehoshua, eighteen hundred metres from bow to stern.'],
      [18, 'radio', 'y1'], [30, 'n', 'We fly down her side now. Her guns and her fighters guard the whole anchorage.'],
      [47, 'n', 'Next, the cruiser Yoav. Her torpedo tubes face out toward the lanes.'], [62, 'two', 'Two, moving to your left side.'],
      [70, 'n', 'Turn your head and look back. Shilo and her fleet hang over Yerushalayim and circle her once every ninety minutes.']],
    wing: [[0, 22, 0, 10, 0, 0], [24, 22, 0, 10, 0, 0], [30, 14, 2, 8, 0, 0], [44, 14, 2, 8, 0, 0], [60, 0, -14, 16, 0, 0], [66, -24, 0, 10, 0, 0], [76, -24, 0, 10, 0, 0], [80, -24, 0, 10, 6.283, 0]] },
  { id: 'gilad', title: 'GILAD', frame: 'gilad', fade: true, v0: 2300, v1: 2300, nose: -16,
    pts: () => { const e1 = SUN.clone(), e2 = _trv1.crossVectors(SUN, ORB.axis).normalize().clone(), out = [];
      for (let k = 0; k <= 12; k++) { const th = (48 + k * 3.4) * D2R, alt = 24000 - 16000 * Math.sin(Math.min(1, k / 8) * Math.PI / 2); out.push(e1.clone().multiplyScalar(Math.cos(th)).addScaledVector(e2, Math.sin(th)).multiplyScalar(PR + alt)); } return out; },
    say: [[2, 'n', 'Now we drop down to Yerushalayim, two kilometres a second over her cloud tops. Her rings arch across the sky above you.'],
      [20, 'two', 'Two, coming round you.'], [30, 'n', 'Ahead lies the line between day and night. Night on Yerushalayim lasts forty minutes, and raiders hunt in the dark.']],
    wing: [[0, 20, -2, 10, 0, 0], [19, 20, -2, 10, 0, 0], [21, 22, 0, 6, 0, 0], [29, 22, 0, 6, 0, 6.283], [33, 20, -2, 10, 0, 6.283]] },
  { id: 'rings', title: "GILAD'S RINGS", frame: 'ring', fade: true, v0: 200, v1: 170,
    pts: () => { const sp = SUN.clone().applyQuaternion(_trq1.copy(ring.quaternion).invert()), r = TOUR.ringR, ph = Math.atan2(sp.y, sp.x) + 0.6, out = [];
      const at = (s, z) => { const a = ph + s / r; return TRV(Math.cos(a) * r, Math.sin(a) * r, z); };
      for (const [s, z] of [[0, 2400], [900, 1500], [1800, 500], [2600, 160], [3400, 60], [4200, 20], [5000, -40], [5800, -10], [6400, 120], [7000, 600]]) out.push(at(s, z)); return out; },
    say: [[2, 'n', "These are Yerushalayim's rings, one hundred and twenty five kilometres of ice and rock. Shofar Two drops in behind us."],
      [20, 'n', 'Every rock here can hurt a fighter. Pilots hide in the rings, because rock confuses radar.']],
    wing: [[0, 24, 0, 14, 0, 0], [10, 0, 6, 45, 0, 0], [26, 6, 6, 45, 0, 0], [32, 24, 0, 14, 0, 0]] },
  { id: 'mitzpe', title: 'THE MOON AND MITZPE BASE', frame: 'moon', fade: true, v0: 900, v1: 400,
    pts: () => { const B = MT.B.clone(), r0 = mtRift(TOUR.riftA, new THREE.Vector3()), away = tourTurn(B, r0, -0.32), side = new THREE.Vector3().crossVectors(B, r0).normalize(), Bs = B.clone().addScaledVector(side, TOUR.baseSide / MOON_R).normalize(), out = [];
      out.push(tourMoonPt(away, 9000), tourMoonPt(tourTurn(B, r0, -0.2), 5000), tourMoonPt(tourTurn(Bs, r0, -0.1), 1800), tourMoonPt(tourTurn(Bs, r0, -0.035), 600), tourMoonPt(Bs, 380), tourMoonPt(tourTurn(B, r0, 0.05), 650)); return out; },
    say: [[2, 'n', 'This moon is sixty kilometres in radius. Ahead lies Mitzpe, a mining base with landing pads, shuttles and its own gun batteries.'],
      [24, 'n', 'Look down to your right as we pass. The mass driver there throws ore up to orbit every forty seconds.']],
    wing: [[0, 26, 0, 12, 0, 0], [20, 40, 8, 25, 0, 0]] },
  { id: 'rift', title: 'THE RIFT', frame: 'moon', v0: 400, v1: 330,
    pts: () => { const B = MT.B.clone(), r0 = mtRift(TOUR.riftA, new THREE.Vector3()), st = tourTurn(B, r0, 0.05), s0 = TOUR.riftA + 0.1, e0 = mtRift(s0, new THREE.Vector3()), out = [tourMoonPt(st, 650)];
      // across the plain at 500 m over the ground, over the rim, then down the wall at about 20 degrees to 200 m over the floor
      const rad = d => MOON_R + mtH(d.x, d.y, d.z), off = d => Math.abs(Math.asin(THREE.MathUtils.clamp(d.dot(MT.N1), -1, 1))) * MOON_R, floorR = d => rad(d) + 200;
      for (let f = 0.12; f < 0.97; f += 0.12) { const d = st.clone().lerp(e0, f).normalize(); if (off(d) < 1900) break; out.push(d.clone().multiplyScalar(rad(d) + 500)); }
      let r = out[out.length - 1].length(); for (let k = 0; k <= 11; k++) { const d = mtRift(s0 + k * 0.012, new THREE.Vector3()); out.push(d.clone().multiplyScalar(Math.max(floorR(d), r))); r -= 720 * 0.3; }
      out.push(tourMoonPt(mtRift(s0 + 0.165, new THREE.Vector3()), 1800), tourMoonPt(mtRift(s0 + 0.195, new THREE.Vector3()), 5000)); return out; },
    say: [[3, 'n', 'Now the Rift, a canyon fourteen hundred metres deep. Shofar Two follows you in.'], [16, 'two', 'Two, in trail. Walls on both sides.'],
      [30, 'n', 'The walls rise fourteen hundred metres on both sides. Now we climb out.']],
    wing: [[0, 40, 8, 25, 0, 0], [8, 0, 10, 70, 0, 0], [40, 0, 10, 70, 0, 0], [46, 30, 0, 14, 0, 0]] },
  { id: 'wreck', title: 'A DERELICT FRIGATE', frame: 'wreck', fade: true, v0: 55, v1: 55,
    pts: () => { const out = [], R = 420; for (let k = 0; k <= 12; k++) { const a = -0.4 + k * 0.28; out.push(TRV(Math.cos(a) * R, 70 - k * 6, Math.sin(a) * R)); } return out; },
    say: [[2, 'n', 'Deep space, a hundred and ninety kilometres from Shilo. Wrecks of old fights drift out here, and pilots strip them for parts.'],
      [17, 'n', 'Salvage work is noisy. Every minute here draws raiders closer.']],
    wing: [[0, 60, 10, 40, 0, 0]] },
  { id: 'fight', title: 'AMBUSH', frame: 'wreck', dur: 34, step: tourFight, start: tourFightStart,
    say: [[0.5, 'n', 'Contacts! Three Midianite raiders, coming for the wreck.'], [4, 'two', 'Two has the one on the right. Engaging.'], [15.5, 'n', 'Now the lead raider. Your guns track him on their own. Watch them work.'],
      [27, 'n', 'All three raiders down. Shofar Two rejoins, and we head home.']],
    wing: [[0, 60, 10, 40, 0, 0]] },
  { id: 'home', title: 'HOME TO SHILO', frame: 'fleet', fade: true, v0: 160, v1: 4,
    pts: () => [TRV(2600, 300, 5200), TRV(2100, 50, 3400), TRV(1550, -120, 1400), TRV(1385, -160, 520), TRV(1362, -168, 200), TRV(1360, -172, 110), TRV(1360, -178, 40), TRV(1360, -183, 8), TRV(1360, -184.5, -2)],
    say: [[1, 'radio', 'p_appr'], [6, 'radio', 'r_dockOK3'], [16, 'n', 'Home again. Everything you saw today can be flown by hand in the full game, with your own voice on the radio.'],
      [40, 'radio', 'r_docked3']],
    wing: [[0, 22, 0, 10, 0, 0], [30, 22, 0, 10, 0, 0], [38, 48, 0, 0, 0, 0]] },
  { id: 'service', title: 'SERVICE ON PAD THREE', frame: 'fleet', dur: 46, docked: true, step: tourService, start: () => { BAY.my = 2; sound.clamp && sound.clamp(); },
    say: [[2, 'n', 'Clamps on. The pad crew drives out. Look down on both sides: one cart reloads the missile you fired, one tops up the boost tank.'],
      [16, 'n', () => (S.armor < 0.995 ? 'The repair cart welds the hull where that raider hit you, ' : 'The repair cart looks the hull over, ') + 'and the diagnostic cart in front of your nose checks every system.'],
      [31, 'n', () => tourBill()], [40, 'n', 'Thank you for flying Shofar. Built by Tov Binyamin Brog.']],
    wing: [[0, 48, 0, 0, 0, 0]] }];
TOUR.baseSide = 900;   // Mitzpe passes this far off to one side, m, so the guest sees it beside the nose
TOUR.ringR = 252000;   // where in the ring the leg flies, m from Yerushalayim's centre (a dense band)
TOUR.riftA = mtRiftAngle(MT.B);   // the point of the Rift nearest Mitzpe

if (TOUR.on) {
  log('TOUR: guided tour mode, ' + TOUR_STOPS.length + ' stops');
  // ----- the start page: a short card with two buttons -----
  { document.title = 'Shofar: The Tour'; const card = $('menu').querySelector('.card'), keep = new Set([card.querySelector('h1'), $('fly').parentNode, $('vrstatus'), card.querySelector('details')]);
    for (const c of [...card.children]) if (!keep.has(c)) c.style.display = 'none';
    card.querySelector('h1').textContent = 'Shofar: The Tour';
    const p = document.createElement('p'); p.innerHTML = 'A guided flight round the Shilo system, about nine minutes long. The autopilot flies, your wingman flies with you, and a narrator tells you what you see. Put the headset on and look around.<br><br>' +
      'In the headset, press B to skip to the next stop and hold A to recentre your seat. On screen, hold the right mouse button to look around and press N to skip.';
    card.querySelector('h1').after(p); $('fly').textContent = 'Watch on screen'; $('vrbtn').textContent = 'Start in VR (V)';
    const rr = $('vrres') && $('vrres').parentNode; if (rr) { rr.style.display = 'block'; p.after(rr); } }
  // ----- quiet the game around the tour -----
  AI.on = false; VC.on = false; VOICE.on = false; if (TUT.on) tutQuit();   /* no live AI calls, no microphone, no check ride */
  SVC.skip = 1e9; CREW.served = true; SALV.key = 'shofarTourSalvage'; SALV.cr = 800; SALV.hold = []; SALV.has = false;   /* the tour's own wallet: the game's saved credits are never touched */
  voiceSave = async () => {};   /* no flight records from a demo */
  friendlyFire = () => {};   /* a stray round into Shofar Two never turns the fleet on the guest */
  playerHurt = (dmg, at) => { S.hurtT = clockT; S.hurtDir = at.clone().sub(S.pos).applyQuaternion(_trq1.copy(S.q).invert()).normalize(); spark(at, 8, 25, 0x8fd8ff, 0.4); sound.cue('shieldHit'); S.armor = Math.max(0.84, S.armor - dmg / 1500); };   /* hits flash the shield and scratch the hull a little, never more than 16%, so the pad crew has a repair to show */
  { const f = say; say = t => { if (!TOUR.run) f(t); }; } helpOn = false;   /* the game's own prompts (docking, comms) mean nothing to a guest */
  if (typeof aiLine === 'function') { const f = aiLine; aiLine = (...a) => { if (!TOUR.run) return f(...a); }; }   /* stations' spoken hails (Mitzpe) would talk over the narrator */
  { const f = radioId; radioId = id => { if (!TOUR.run || TOUR.allow) f(id); }; }   /* the radio plays only the lines the tour picks; the narrator needs the air */
  // ----- voices: the narrator and Shofar Two speak through the browser's own voices (Edge's natural voices when online) -----
  const tourVoices = () => { const all = typeof insVoices === 'function' ? insVoices() : []; TOUR.voice = all[0] || null; TOUR.voice2 = all.find(v => v !== TOUR.voice && /natural/i.test(v.name)) || all[1] || TOUR.voice; };
  if (window.speechSynthesis) { speechSynthesis.addEventListener?.('voiceschanged', tourVoices); setTimeout(tourVoices, 400); }
  TOUR.speak = (who, text) => { TOUR.cap = text; TOUR.capWho = who === 'two' ? 'SHOFAR TWO' : ''; TOUR.capT = 4 + text.split(' ').length / 2.6; log('TOUR ' + (who === 'two' ? 'Shofar Two' : 'narrator') + ': ' + text);
    tourCapDom();
    if (!window.speechSynthesis || !TOUR.voice) return; const u = new SpeechSynthesisUtterance(text), v = who === 'two' ? TOUR.voice2 : TOUR.voice; u.voice = v; u.lang = v.lang; u.rate = who === 'two' ? 1.08 : 1.0; u.pitch = who === 'two' ? 0.9 : 1; u.volume = 1;
    TOUR.u = u; if (speechSynthesis.paused) speechSynthesis.resume(); speechSynthesis.speak(u); };
  // captions on screen (the HUD glass carries them in the headset)
  const capEl = document.createElement('div'); capEl.style.cssText = 'position:fixed;left:50%;bottom:7%;transform:translateX(-50%);max-width:70%;padding:10px 16px;background:rgba(6,12,18,0.72);color:#e8edf2;font:600 19px Exo2,sans-serif;border-radius:6px;display:none;text-align:center;z-index:5';
  document.body.appendChild(capEl);
  function tourCapDom() { const key = TOUR.cap + (TOUR.capT > 0) + renderer.xr.isPresenting + TOUR.run; if (key === TOUR.capKey) return; TOUR.capKey = key; const show = TOUR.cap && TOUR.capT > 0 && !renderer.xr.isPresenting && TOUR.run; capEl.style.display = show ? 'block' : 'none'; if (show) capEl.innerHTML = (TOUR.capWho ? '<b style="color:#7fd0ff">' + TOUR.capWho + ':</b> ' : '') + TOUR.cap; }
  TOUR.capDom = tourCapDom;
  // the fade: a small black ball round your eyes, drawn over everything
  const fadeBall = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide, transparent: true, opacity: 1, depthTest: false, depthWrite: false, toneMapped: false }));
  fadeBall.renderOrder = 1e6; fadeBall.frustumCulled = false; camera.add(fadeBall); TOUR.fadeBall = fadeBall;
  // ----- the wingman: a Gidon flown by the tour -----
  { const e = wingGidon('Shofar', 'שופר', '2', 2, 4102, true); e.drone = true; e.st = 'drone'; e.contact.cls = 'Gidon fighter, 14 m, your wingman'; TOUR.wing = e; e.slot = new THREE.Vector3(48, 0, 0); e.roll = 0; e.orb = 0; e.free = false; }
  // ----- skip: B on the right controller, N or Page Down on the keyboard -----
  addEventListener('keydown', e => { if (!TOUR.run || e.repeat) return; if (e.code === 'KeyN' || e.code === 'PageDown') tourSkip(); });
  // ----- the autopilot takes the place of the flight model -----
  { const f = flight; flight = function (dt) { if (!TOUR.on) return f(dt); tourTick(dt); }; }
  // and places the ship after the moon and the rings have moved this frame, so the path rides with them exactly
  { const f = updateRings; updateRings = function (dt) { guard('rings', f, dt); if (TOUR.on) tourPlace(dt); }; }
  { const f = drawHud; drawHud = function () { guard('hud', f); if (TOUR.on) tourHud(); }; }
  // ring rocks: none within reach of the path, so no rock passes through the cockpit (rocks are rebuilt each time you cross a 200 m cell)
  { const f = ringBuild; ringBuild = function (ci, cj, ck) { f(ci, cj, ck); const P = TOUR.run && TOUR.leg && TOUR.leg.frame === 'ring' && TOUR.ringPath; if (!P) return; let n = 0;
      const cx = (ci + 0.5) * RING.C, cy = (cj + 0.5) * RING.C, near = P.filter(q => Math.abs(q.x - cx) < RING.R + 300 && Math.abs(q.y - cy) < RING.R + 300);
      RING.rocks.forEach((k, i) => { for (const q of near) { const dx = q.x - k.p.x, dy = q.y - k.p.y, dz = q.z - k.p.z, R = k.r + 55; if (dx * dx + dy * dy + dz * dz < R * R) { RING.mesh.setMatrixAt(i, _trm.makeScale(0, 0, 0)); k.p.set(1e9, 1e9, 1e9); n++; return; } } });
      if (n) RING.mesh.instanceMatrix.needsUpdate = true; }; }
  tourLeg(0); TOUR.t = 0; tourPlace(0); placeWorld(); TOUR.alpha = 0;
}

function tourButtons(dt) { const ses = renderer.xr.getSession && renderer.xr.getSession(); if (!ses) return; let b = false;
  for (const src of ses.inputSources) { const gp = src.gamepad; if (gp && src.handedness === 'right' && gp.buttons[5] && gp.buttons[5].pressed) b = true; }
  if (b && !TOUR.bQ) tourSkip(); TOUR.bQ = b; }
function tourSkip() { if (TOUR.done) { tourBegin(); return; } const nx = TOUR.i + 1; if (nx >= TOUR_STOPS.length) return; log('TOUR: skipped to ' + TOUR_STOPS[nx].id); if (window.speechSynthesis) speechSynthesis.cancel(); TOUR.skipTo = nx; TOUR.skipT = 0; }
function tourBegin() { TOUR.run = true; TOUR.done = false; TOUR.began = true; log('TOUR: started'); tourCleanFight(); S.armor = S.shield = 1; S.boost = 1; RAILS.forEach(m => m.visible = true); S.msl = RAILS.length; SALV.cr = 800; S.docked = false; CREW.served = true; if (CREW.svc) serviceEnd(true); SVC.bill = null; SVC.wasDocked = false; SVC.skip = 0; tourLeg(0); TOUR.leg.fadeNow = true; }
// start leg i: its frame, its curve, and its length in time
function tourFps() { if (TOUR.run && TOUR.leg && TOUR.fr && TOUR.fr.n > 5) { const ms = performance.now() - TOUR.fr.t0, f = TOUR.fr.n, sl = TOUR.fr.dt.sort((a, b) => a - b), med = sl.length ? 1000 / sl[sl.length >> 1] : 0, low = sl.length ? 1000 / sl[Math.floor(sl.length * 0.9)] : 0;
    log('TOUR fps: ' + TOUR.leg.id + ' ' + (f * 1000 / Math.max(1, ms)).toFixed(0) + ' average, ' + med.toFixed(0) + ' median, ' + low.toFixed(0) + ' at the slowest tenth, over ' + (ms / 1000).toFixed(0) + ' s' + (renderer.xr.isPresenting ? ' in VR' : ' on screen')); }
  TOUR.fr = { t0: performance.now(), n: 0, dt: [], last: 0 }; }
function tourLeg(i) { tourFps();
  const L = TOUR_STOPS[i]; L.fadeNow = false; TOUR.i = i; TOUR.leg = L; TOUR.t = 0; TOUR.said = 0; TOUR.snap = true; TOUR.skipTo = null;
  tourFrame(L.frame); if (L.pts) { const pts = L.pts(); TOUR.cv = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); TOUR.L = TOUR.cv.getLength(); TOUR.T = 2 * TOUR.L / (L.v0 + L.v1); TOUR.ringPath = L.frame === 'ring' ? TOUR.cv.getSpacedPoints(Math.ceil(TOUR.L / 25)) : null; if (TOUR.ringPath && typeof RING !== 'undefined') RING.cell = ''; }
  else { TOUR.cv = null; TOUR.T = L.dur; } const W = TOUR.wing; if (W) { W.k = 0; W.free = false; } if (L.start) L.start();
  if (TOUR.run) log('TOUR: stop ' + (i + 1) + ' of ' + TOUR_STOPS.length + ', ' + L.id + ', ' + TOUR.T.toFixed(0) + ' s' + (TOUR.cv ? ', ' + (TOUR.L / 1000).toFixed(1) + ' km' : '')); }
// the frame a leg's points are in, as it stands this frame
function tourFrame(kind) { const o = TOUR.fo, q = TOUR.fq;
  if (kind === 'gilad') { o.copy(PC); q.identity(); } else if (kind === 'ring') { o.copy(ring.position); q.copy(ring.quaternion); } else if (kind === 'moon') { o.copy(ORB.moon); q.copy(moon.quaternion); }
  else if (kind === 'wreck') { const s = SALV.sites.find(x => x.id === 'frigate') || SALV.sites.find(x => x.D.p); o.copy(s ? salvAt(s) : TRV(-150000, -30000, 120000)); q.identity(); } else { o.set(0, 0, 0); q.identity(); } }
// once a frame, in place of flight(): the clock, the lines, the buttons
function tourTick(dt) { if (renderer.xr.isPresenting) { readXR(dt); tourButtons(dt); }
  raid.next = 1e9; if (typeof MD !== 'undefined') MD.probe.next = 1e12; if (typeof TMC !== 'undefined') TMC.f = 1;   /* no raids or moon probes but the tour's own */
  if (!TOUR.run) { if (!TOUR.began && !paused) tourBegin(); else { S.vel.set(0, 0, 0); return; } }
  if (TOUR.done) { S.vel.set(0, 0, 0); TOUR.alpha = Math.max(0, TOUR.alpha - dt); return; }
  TOUR.capT -= dt; TOUR.capDom(); if (TOUR.fr) { const now = performance.now(); if (TOUR.fr.last) TOUR.fr.dt.push(now - TOUR.fr.last); TOUR.fr.last = now; TOUR.fr.n++; }
  const L = TOUR.leg; TOUR.t += dt;
  while (L.say && TOUR.said < L.say.length && TOUR.t >= L.say[TOUR.said][0]) { const [, who, tx] = L.say[TOUR.said++], text = typeof tx === 'function' ? tx() : tx; if (who === 'radio') { TOUR.allow = true; radioId(text); TOUR.allow = false; } else TOUR.speak(who, text); }
  // fading: out over the last 1.2 s before a jump, in over the first 1.5 s after it
  const nx = TOUR_STOPS[TOUR.i + 1], skipping = TOUR.skipTo != null; if (skipping) TOUR.skipT += dt;
  const out = skipping ? Math.min(1, TOUR.skipT / 0.6) : nx && nx.fade ? THREE.MathUtils.clamp(1 - (TOUR.T - TOUR.t) / 1.2, 0, 1) : 0, inn = L.fade ? THREE.MathUtils.clamp(1 - TOUR.t / 1.5, 0, 1) : 0;
  TOUR.alpha = Math.max(out, inn);
  if (skipping && TOUR.skipT >= 0.6) { const k = TOUR.skipTo; tourCleanFight(); tourLeg(k); TOUR.leg.fadeNow = true; return; }
  if (TOUR.t >= TOUR.T) { if (nx) tourLeg(TOUR.i + 1); else { tourFps(); TOUR.done = true; TOUR.alpha = 0; log('TOUR: finished'); TOUR.speak('n', 'The tour is over. Press B, or N on the keyboard, to fly it again.'); } }
  if (TOUR.leg.fadeNow && TOUR.t < 1.5) TOUR.alpha = Math.max(TOUR.alpha, 1 - TOUR.t / 1.5); }
// where the ship is: on the leg's curve (or flown by the fight), banked into its turns; then the wingman
function tourPlace(dt) { if (!TOUR.leg) return; const L = TOUR.leg; tourFrame(L.frame);
  if (TOUR.fadeBall) { TOUR.fadeBall.material.opacity = TOUR.alpha; TOUR.fadeBall.visible = TOUR.alpha > 0.002; }
  const fq = TOUR.fq, fo = TOUR.fo;
  if (TOUR.cv) { const T = TOUR.T, t = Math.min(TOUR.t, T), s = L.v0 * t + (L.v1 - L.v0) * t * t / (2 * T), u = THREE.MathUtils.clamp(s / TOUR.L, 0, 1), v = L.v0 + (L.v1 - L.v0) * t / T;
    const p = TOUR.cv.getPointAt(u, _trv1), tg = TOUR.cv.getTangentAt(u, _trv2).clone(), du = Math.min(0.02, 40 / TOUR.L);
    const ta = TOUR.cv.getTangentAt(Math.min(1, u + du), _trv3), tb = TOUR.cv.getTangentAt(Math.max(0, u - du), _trv4), ds = Math.max(1e-3, (Math.min(1, u + du) - Math.max(0, u - du)) * TOUR.L);
    const acc = ta.clone().sub(tb).multiplyScalar(v * v / ds);   /* sideways pull of the turn, m/s2 */
    const up = L.up ? L.up(p) : L.frame === 'gilad' || L.frame === 'moon' ? p.clone().normalize() : L.frame === 'ring' ? TRV(0, 0, Math.sign(p.z || 1) || 1) : TRV(0, 1, 0);
    acc.addScaledVector(tg, -acc.dot(tg)); acc.addScaledVector(up, -acc.dot(up)); if (acc.length() > 30) acc.setLength(30);   /* bank for the sideways part only: following a planet's curve is no turn */
    const upB = up.clone().multiplyScalar(22).add(acc).normalize();   /* bank into the turn: 22 m/s2 against the pull */
    if (L.nose) { const rt = _trv4.crossVectors(tg, upB).normalize(); tg.applyAxisAngle(rt, L.nose * D2R); upB.applyAxisAngle(rt, L.nose * D2R); }   /* nose up or down from the path, degrees */
    _trm.lookAt(_trv3.set(0, 0, 0), tg, upB); _trq2.setFromRotationMatrix(_trm);
    TOUR.p.copy(p).applyQuaternion(fq).add(fo); TOUR.q.copy(fq).multiply(_trq2); }
  else if (L.step) L.step(dt);
  if (TOUR.snap || !dt) { S.q.copy(TOUR.q); TOUR.prev.copy(TOUR.p); S.vel.set(0, 0, 0); TOUR.snap = false; }
  else { S.q.slerp(TOUR.q, 1 - Math.exp(-dt * 4)); S.vel.copy(TOUR.p).sub(TOUR.prev).multiplyScalar(1 / dt); if (S.vel.length() > 5000) S.vel.set(0, 0, 0); TOUR.prev.copy(TOUR.p); }
  S.pos.copy(TOUR.p); S.spd = S.vel.length(); S.thr = THREE.MathUtils.clamp(S.spd / 260, 0.05, 1); S.boosting = S.spd > 400 && S.spd < 3000; S.docked = !!L.docked; S.dead = 0;
  tourWing(dt); }
// Shofar Two: his slot through the leg, eased between the keys; free in the fight
function tourWing(dt) { const W = TOUR.wing, L = TOUR.leg; if (!W) return; W.obj.visible = true; W.dead = false; W.hl = W.hlMax; W.sh = W.shMax;
  if (W.free) return;
  const K = L.wing || [[0, 22, 0, 10, 0, 0]], t = TOUR.t; let a = K[0], b = K[0]; for (let i = 0; i < K.length; i++) { if (K[i][0] <= t) { a = K[i]; b = K[i + 1] || K[i]; } }
  const k = b === a ? 0 : THREE.MathUtils.smoothstep(t, a[0], b[0]), m = j => a[j] + (b[j] - a[j]) * k;
  const off = _trv1.set(m(1), m(2), m(3)); off.applyAxisAngle(_trv2.set(0, 0, 1), m(5));
  const pos = _trv3.copy(off).applyQuaternion(S.q).add(S.pos), prev = W.obj.position.clone();
  W.obj.position.copy(pos); W.obj.quaternion.copy(S.q).multiply(_trq1.setFromAxisAngle(_trv2.set(0, 0, 1), m(4)));
  if (dt > 0 && !TOUR.snap) W.vel.copy(pos).sub(prev).multiplyScalar(1 / dt); if (W.vel.length() > 5000) W.vel.set(0, 0, 0); }
// ----- the fight at the wreck: three raiders flown on curves, you and Shofar Two in pursuit -----
// Raider paths are laid out from where you are when the leg starts: x right, y up, z ahead, metres. Kill times are fixed so the show always ends the same
// way; a raider your guns bring down sooner goes down sooner.
const TOUR_FIGHT = { killA: 22, killB: 24, msl: 9.5, killC: 18,
  A: [[-1700, 260, 3600], [-700, 160, 2900], [400, 90, 2800], [1300, 40, 3500], [1700, -60, 4700], [1300, -140, 6100], [300, -80, 7200], [-700, 60, 8300], [-1100, 200, 9800], [-500, 300, 11300], [600, 200, 12600], [1200, 80, 14200]], vA: 205,
  B: null, offB: [320, -80, -260], vB: 205,   /* B flies abreast of A, off his right and a little behind, so both fights stay in front of you */
  C: [[300, 70, 7000], [80, 30, 2500], [30, 20, 200], [-40, 40, -900], [-600, 200, -3500], [-2000, 600, -9000]], vC: 260 };
function tourFightStart() { const F = TOUR.fight = { t: 0, P: TOUR.p.clone(), q: TOUR.q.clone(), v: 200, fwd: TRV(0, 0, -1).applyQuaternion(TOUR.q), list: [] };
  const Rr = TRV(1, 0, 0).applyQuaternion(F.q), U = TRV(0, 1, 0).applyQuaternion(F.q), Fw = F.fwd.clone();
  const cur = pts => new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => F.P.clone().addScaledVector(Rr, x).addScaledVector(U, y).addScaledVector(Fw, z)), false, 'centripetal');
  for (const [id, n] of [['A', 1], ['B', 2], ['C', 3]]) { let e = TOUR.foes[n - 1];
    if (!e) { const o = buildOrev(); world.add(o); const c = { name: 'Orev ' + n, he: 'עורב', cls: 'Midianite raider, 12 m', obj: o, kind: 'F', emit: 0.35, sweep: 2, r: 7, plan: 'fighter', sq: { mode: 'silent', code: '', call: 'OREV', type: 'Raider', fac: 'Midian' } };
      e = makeFighter(o, 'mid', { contact: c, drone: true, st: 'drone', spd: 200 }); c.ent = e; TOUR.foes[n - 1] = e; }
    e.dead = false; e.gone = false; e.hl = e.hlMax; e.sh = e.shMax; e.obj.visible = true; if (!CONTACTS.includes(e.contact)) CONTACTS.push(e.contact);
    e.cv = cur(TOUR_FIGHT[id] || TOUR_FIGHT.A.map(([x, y, z]) => [x + TOUR_FIGHT.offB[0], y + TOUR_FIGHT.offB[1], z + TOUR_FIGHT.offB[2]])); e.cvL = e.cv.getLength(); e.v = TOUR_FIGHT['v' + id]; e.s = 0; e.id = id; F.list.push(e); e.cv.getPointAt(0, e.obj.position); }
  F.A = F.list[0]; F.B = F.list[1]; F.C = F.list[2]; F.B.hl = F.B.hlMax * 3; F.B.sh = F.B.shMax * 2; F.C.hl = 120; F.C.sh = 0;   /* one missile is enough for C */   /* B takes Two about ten seconds of shooting */ target = F.A.contact; F.wP = TOUR.wing.obj.position.clone(); F.wF = TRV(0, 0, -1).applyQuaternion(TOUR.wing.obj.quaternion); F.wV = 200;
  TOUR.wing.free = true; F.gunT = 0; F.wGunT = 0; F.cGunT = 0; }
function tourCleanFight() { for (const e of TOUR.foes) { if (!e) continue; e.obj.visible = false; e.gone = true; const i = CONTACTS.indexOf(e.contact); if (i >= 0) CONTACTS.splice(i, 1); }
  if (TOUR.fight && target && TOUR.foes.some(e => e && e.contact === target)) target = null; TOUR.fight = null; if (TOUR.wing) TOUR.wing.free = false; }
// one raider along its curve; it banks into its turns
function tourFoeStep(e, dt) { if (e.dead || e.gone) return; e.s += e.v * dt; const u = Math.min(1, e.s / e.cvL), p = e.cv.getPointAt(u, _trv1), tg = e.cv.getTangentAt(u, _trv2).clone();
  const prev = e.obj.position.clone(); e.obj.position.copy(p); if (dt > 0) e.vel.copy(p).sub(prev).multiplyScalar(1 / dt);
  const ta = e.cv.getTangentAt(Math.min(1, u + 0.01), _trv3), acc = ta.sub(tg).multiplyScalar(e.v * e.v / Math.max(1, e.cvL * 0.01)); acc.addScaledVector(tg, -acc.dot(tg)); if (acc.length() > 40) acc.setLength(40);
  const up = TRV(0, 1, 0).multiplyScalar(18).add(acc).normalize(); _trm.lookAt(_trv3.set(0, 0, 0), tg, up); _trq1.setFromRotationMatrix(_trm);
  e.obj.quaternion.slerp(_trq1, 1 - Math.exp(-dt * 6)); e.obj.rotateY(0); if (u >= 1) { e.gone = true; e.obj.visible = false; const i = CONTACTS.indexOf(e.contact); if (i >= 0) CONTACTS.splice(i, 1); } }
// a pursuer: turns toward a point at a capped rate, holds a speed; returns the new forward
function tourChase(P, fwd, v, aim, rate, dt) { const want = _trv1.copy(aim).sub(P).normalize(), ang = fwd.angleTo(want);
  if (ang > 1e-4) { const ax = _trv2.crossVectors(fwd, want); if (ax.lengthSq() < 1e-8) ax.set(0, 1, 0); fwd.applyAxisAngle(ax.normalize(), Math.min(ang, rate * dt)).normalize(); }   /* turn, never shrink: a target dead astern still gets a turn */
  P.addScaledVector(fwd, v * dt); return fwd; }
function tourFight(dt) { const F = TOUR.fight; if (!F) return; F.t += dt; const t = F.t, A = F.A, B = F.B, C = F.C;
  for (const e of F.list) tourFoeStep(e, dt);
  // C makes one firing pass at you and runs; A leads you on; B turns into Shofar Two
  if (!C.dead && !C.gone && C.obj.position.distanceTo(S.pos) < 3200 && C.obj.position.distanceTo(S.pos) > 250 && (F.cGunT -= dt) < 0 && t > 4 && t < 14) { F.cGunT = 0.18;
    const d = _trv1.copy(S.pos).sub(C.obj.position).normalize().add(_trv2.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(0.004)).normalize(); shoot('laser', C.obj.position, d, C.vel, C); }
  if (!F.msl && t > TOUR_FIGHT.msl && !C.dead && !C.gone && C.obj.position.distanceTo(S.pos) < 4000) { F.msl = true; const hung = RAILS.filter(m => m.visible), rail = hung.find(m => m.position.x < 0) || hung[0];
    if (rail) { rail.visible = false; S.msl = RAILS.filter(m => m.visible).length; const p = rail.position.clone().applyQuaternion(S.q).add(S.pos); flash(p, 5, 0xffd9a0, 0.25); spark(p, 30, 16, 0xffb070, 1.2); S.kick = 1.6;
      launch('msl', p, _trv1.set(-0.13, 0.03, -1).applyQuaternion(S.q).clone(), S.vel, C, 'player', 0.7); sound.cue('spool'); TOUR.speak('n', 'Missile away, left wing, at the raider coming head on.'); log('TOUR: missile fired at ' + C.contact.name); F.homer = homers[homers.length - 1]; } }
  { const h = F.homer; if (h && homers.includes(h) && !C.dead && !C.gone) { const cp = C.obj.position, dist = cp.distanceTo(h.p); h.d.copy(cp).sub(h.p).normalize(); if (dist < Math.max(40, h.spd * dt * 1.5)) h.p.copy(cp); } }   /* the tour's missile always finds its raider: pure pursuit, and no fly-through between frames */
  if (!F.scratch && t > 13 && S.armor > 0.95) { F.scratch = true; playerHurt(120, C.obj.position.clone()); log('TOUR: raider pass scratched the hull, ' + Math.round(S.armor * 100) + '%'); }   /* a guaranteed scratch, so the pad crew has a repair to show */
  if (!C.dead && !C.gone && t > TOUR_FIGHT.killC) kill(C, 'player');
  if (C.dead && !F.saidC) { F.saidC = true; TOUR.speak('two', 'Good kill! That one is down.'); }
  // you: lead pursuit of A, holding about 350 m behind him
  const aliveA = !A.dead && !A.gone, aim = aliveA ? A.obj.position.clone().addScaledVector(A.vel, 0.8) : F.P.clone().addScaledVector(F.fwd, 1000);
  const dA = A.obj.position.distanceTo(F.P); F.v = aliveA ? THREE.MathUtils.clamp(A.v + (dA - 350) * 0.5, 150, t < 6 ? 260 : 360) : Math.max(160, F.v - dt * 20);
  const prevF = F.fwd.clone(); tourChase(F.P, F.fwd, F.v, aim, 0.6, dt);
  const turn = dt > 0 ? _trv2.copy(F.fwd).sub(prevF).multiplyScalar(F.v / dt) : _trv2.set(0, 0, 0); if (turn.length() > 35) turn.setLength(35);
  const up = TRV(0, 1, 0).multiplyScalar(20).add(turn).normalize(); _trm.lookAt(_trv3.set(0, 0, 0), F.fwd, up); TOUR.q.setFromRotationMatrix(_trm); TOUR.p.copy(F.P);
  // guns: fire when A is in front of the nose and in reach
  const toA = _trv3.copy(A.obj.position).sub(F.P), off = toA.angleTo(F.fwd); S.aimD = THREE.MathUtils.clamp(toA.length(), 300, 1500);
  TOUR.fire = aliveA && t > 8 && off < 5 * D2R && toA.length() < 1300; playerFire(dt, TOUR.fire);
  if (aliveA && t > TOUR_FIGHT.killA) kill(A, 'player');
  if (A.dead && !F.saidA) { F.saidA = true; TOUR.speak('two', 'Splash one! Nice shooting, lead.'); target = B.dead ? null : B.contact; }
  // Shofar Two: off after B from 4 s, guns on him, down at killB
  const W = TOUR.wing, aliveB = !B.dead && !B.gone;
  if (t < 4) { const slot = _trv1.set(60, 10, 40).applyQuaternion(TOUR.q).add(TOUR.p); F.wP.lerp(slot, 1 - Math.exp(-dt * 3)); F.wF.copy(F.fwd); }
  else { const slot = _trv4.set(30, 0, 25).applyQuaternion(TOUR.q).add(TOUR.p).clone(), wAim = aliveB ? B.obj.position.clone().addScaledVector(B.vel, 0.8) : slot;
    const dB = aliveB ? B.obj.position.distanceTo(F.wP) : F.wP.distanceTo(slot); F.wV = aliveB ? THREE.MathUtils.clamp(B.v + (dB - 320) * 0.5, 150, 360) : THREE.MathUtils.clamp(F.v + dB * 0.4, 120, 380);
    tourChase(F.wP, F.wF, F.wV, wAim, 0.65, dt); if (!aliveB && dB < 120) { const k = 1 - Math.exp(-dt * 1.5); F.wP.lerp(slot, k); F.wF.lerp(F.fwd, k).normalize(); }   /* Two slides back into his slot */
    if (aliveB && (F.wGunT -= dt) < 0) { const to = _trv1.copy(B.obj.position).sub(F.wP); if (to.length() < 1300 && to.angleTo(F.wF) < 6 * D2R) { F.wGunT = 0.22; shoot('gun', F.wP.clone().addScaledVector(F.wF, 8), to.normalize(), W.vel, W); } } }
  const wPrev = W.obj.position.clone(); W.obj.position.copy(F.wP); _trm.lookAt(_trv3.set(0, 0, 0), F.wF, _trv2.set(0, 1, 0)); _trq1.setFromRotationMatrix(_trm); W.obj.quaternion.slerp(_trq1, 1 - Math.exp(-dt * 5)); if (dt > 0) W.vel.copy(F.wP).sub(wPrev).multiplyScalar(1 / dt);
  if (aliveB && t > TOUR_FIGHT.killB) kill(B, 'ai');
  if (B.dead && !F.saidB) { F.saidB = true; setTimeout(() => TOUR.speak('two', 'Splash two. Rejoining on your right.'), F.saidA && t - F.tA < 3 ? 2500 : 0); }
  if (A.dead && F.tA == null) F.tA = t;
  if (TOUR.t >= TOUR.T - 0.05) tourCleanFight(); }
// on the pad: the ship holds still in the clamps while the crew works (10_world_life_crew.js runs the carts; 12_zzzzzzzzzzzmini.js bills the credits)
function tourService(dt) { const rest = _trv1.copy(BAY.pad()); rest.y += 2.6; const k = dt > 0 ? Math.min(1, dt * 1.5) : 1; TOUR.p.lerp(rest, TOUR.t < 0.05 && dt === 0 ? 1 : k); TOUR.q.slerp(DOCK_Q, k);   /* settle onto the clamps at the game's own rest height, so the carts sit in view */ S.boost = Math.min(1, S.boost); if (SVC.bill && !SVC.bill.said && TOUR.t < 28) SVC.bill.t = clockT; }   /* one bill at the end, after the carts finish */
function tourBill() { const B = SVC.bill, parts = []; if (!B) return 'In the full game, every missile and every repair costs credits.';
  if (B.mslN) parts.push((B.mslN > 1 ? B.mslN + ' missiles, ' : 'one missile, ') + B.msl + ' credits'); if (B.hull) parts.push('hull repair, ' + B.hull); if (B.fee) parts.push('the bay fee, ' + B.fee);
  return 'Here comes the bill: ' + parts.join('; ') + '. In the full game you earn those credits with bounties and salvage.'; }
// the HUD glass: the stop's name at the top, the line being spoken at the bottom
function tourHud() { if (!TOUR.run && TOUR.began) return; const g = hudG; g.save(); g.textAlign = 'center';
  if (TOUR.leg && TOUR.alpha < 0.9) { g.fillStyle = '#9fdcff'; g.font = '700 30px Oxanium, sans-serif'; g.fillText(TOUR.done ? 'TOUR COMPLETE' : TOUR.leg.title, 512, 150); g.font = '600 20px Oxanium, sans-serif'; g.fillStyle = '#6f9fbf';
    g.fillText(TOUR.done ? 'PRESS B TO FLY IT AGAIN' : 'STOP ' + (TOUR.i + 1) + ' OF ' + TOUR_STOPS.length + (renderer.xr.isPresenting ? '   B SKIPS' : '   N SKIPS'), 512, 180); }
  if (TOUR.cap && TOUR.capT > 0 && renderer.xr.isPresenting) { g.font = '600 30px Exo2, sans-serif'; const words = ((TOUR.capWho ? TOUR.capWho + ': ' : '') + TOUR.cap).split(' '), lines = []; let ln = '';
    for (const w of words) { const tr = ln ? ln + ' ' + w : w; if (g.measureText(tr).width > 820) { lines.push(ln); ln = w; } else ln = tr; } if (ln) lines.push(ln);
    const y0 = 868 - (lines.length - 1) * 36; g.fillStyle = TOUR.capWho ? '#9fdcff' : '#ffe2a8'; lines.forEach((l, i) => g.fillText(l, 512, y0 + i * 36)); }
  g.restore(); hudT.needsUpdate = true; }
if (Q.has('debug')) window.__tour = { TOUR, TOUR_STOPS, go: (i, t) => { TOUR.run = true; TOUR.began = true; TOUR.done = false; tourCleanFight(); tourLeg(i); TOUR.t = 0; tourPlace(0); const step = 1 / 15; while (TOUR.t < t - 1e-6) { const d = Math.min(step, t - TOUR.t); clockT += d; TOUR.t += d; updatePlanet(clockT); tourPlace(d); } TOUR.alpha = 0; tourPlace(0); } };
