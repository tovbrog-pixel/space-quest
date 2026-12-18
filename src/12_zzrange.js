// ===== GILGAL RANGE STATION (build BV, 13 Dec 2026) =====
// Tov, 13 Dec, on the tactical range: "Yes, with a range control I can talk to, range systems distributed. Defensive systems to protect the range,
// range aircraft for certain types of scenarios, and a station that comprises its base, with hangars I can use during prolonged exercises."
// His standing rule (BU): exercise threats can be hurt only by him and Shofar Two, and threaten only the two of them. So the range defences engage
// real intruders only (never a craft flagged e.range), and the instrumentation masts score the exercise without firing.
// Layout, in the tactical frame (F away from Shilo, RT to its right; TAC.C is where an exercise from the TRAIN panel starts you):
//   Gilgal station 20 km short of TAC.C (340 km from Shilo): a hub tower with Range Control's windows, and a hangar whose mouth faces F, so you launch
//   straight into the box. Inside: pad one, two parked range Gidons, a service crew (the same carts as Shilo's).
//   Eight defence batteries: four on a 3 km ring round the station, four at the box corners. Four instrumentation masts at the box corners.
// Fly into the area (inside 45 km of the station) and Range Control calls you and waits for a request. Talk to it as "Range Control" or "Range".
const RB = { cleared: false, clrT: 0, phase: null, t: 0, warned: false, door: 0, doorWant: 0, lead: [], padLights: [], clamps: [], beacons: [], bats: [], masts: [], hello: false, helloT: -1e9, area: 45000,
  hx: 40, hy: 14, hz: 90, w: 3, hubZ: 140 };
{ const up = new THREE.Vector3(0, 1, 0); RB.c = TAC.C.clone().addScaledVector(RNG.F, -20000); }
RB.floor = -RB.hy; RB.pad = new THREE.Vector3(0, RB.floor, 0); RB.Q = new THREE.Quaternion();
// ----- the station -----
function buildGilgal() { const k = new Kit(), { hx, hy, hz, w } = RB, X = hx + w, Y = hy + w;
  k.add('stn', box(2 * X, w, 2 * hz), [0, hy + w / 2, 0]); k.add('stnDark', box(2 * X, w, 2 * hz), [0, -hy - w / 2, 0]);   /* roof and deck */
  for (const s of [-1, 1]) k.add('stn', box(w, 2 * Y, 2 * hz), [s * (hx + w / 2), 0, 0]);                                     /* side walls */
  k.add('stnDark', box(2 * X, 2 * Y, w), [0, 0, hz + w / 2]);                                                                    /* back wall */
  k.add('hangar', box(2 * hx - 2, 0.4, 2 * hz - 4), [0, -hy + 0.2, 0]);                                                        /* lit deck plating */
  k.add('hazard', box(2 * hx, 0.3, 3), [0, -hy + 0.5, -hz + 5]); k.add('capDark', bbox(2 * X + 6, 6, 8, 1), [0, Y + 3, -hz]);   /* stripe inside the mouth; the door housing on the roof */
  for (const s of [-1, 1]) k.add('capDark', bbox(6, 2 * Y + 6, 8, 1), [s * (X + 3), 0, -hz]);
  for (let z = -hz + 20; z < hz; z += 30) for (const s of [-1, 1]) k.add('stnDark', box(2, 2 * Y + 1, 4), [s * (X + 1), 0, z]); /* ribs along the walls */
  // the hub: a tower behind the hangar with Range Control's glazed ring near its top, and a radome
  k.add('stn', cylZ(45, 45, 170, 40).rotateX(Math.PI / 2), [0, 25, RB.hubZ]); k.add('stnDark', cylZ(60, 60, 10, 48).rotateX(Math.PI / 2), [0, -55, RB.hubZ]);
  k.add('glass', cylZ(47, 47, 9, 40, true).rotateX(Math.PI / 2), [0, 92, RB.hubZ]); k.add('stnDark', cylZ(50, 50, 4, 40).rotateX(Math.PI / 2), [0, 98, RB.hubZ]);
  k.add('capDark', new THREE.SphereGeometry(22, 24, 16), [0, 120, RB.hubZ]); k.add('stn', cylZ(1.5, 1.5, 70, 8).rotateX(Math.PI / 2), [0, 160, RB.hubZ]);
  // two arms with radiator panels and a docking light each
  for (const s of [-1, 1]) { k.add('stn', bbox(160, 8, 10, 1), [s * 125, 10, RB.hubZ]); for (const x of [90, 135, 180]) k.add('stnDark', box(30, 1, 60), [s * x, 10, RB.hubZ + 40]); }
  const g = k.build(true);
  glow(0x9fd0ff, 120, [0, 165, RB.hubZ], g, 0.8); glow(0xffd9a0, 60, [0, 92, RB.hubZ], g, 0.5); for (const s of [-1, 1]) glow(s < 0 ? 0xff4040 : 0x40ff70, 14, [s * 205, 10, RB.hubZ], g, 0.9);
  // parked range Gidons inside, noses to the mouth
  for (const s of [-1, 1]) { const p = buildGidon({ name: 'גלגל', num: String(s < 0 ? 81 : 82), kills: false, emblem: 'navy' }); p.position.set(s * 24, RB.floor + 2.6, 50); g.add(p); }
  decal(textTex(['1'], 128, 128, { size: 110, color: '#e8e2d4' }), 9, 9, [0, RB.floor + 0.6, -23], [-Math.PI / 2, 0, Math.PI], g);
  decal(textTex(['GILGAL'], 512, 128, { size: 90, color: '#e8e2d4' }), 24, 6, [0, hy + w + 3, -RB.hz - 4.2], [0, Math.PI, 0], g);
  return g; }
const GILGAL = buildGilgal(); world.add(GILGAL); GILGAL.position.copy(RB.c);
GILGAL.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(RB.c, RB.c.clone().add(RNG.F), new THREE.Vector3(0, 1, 0))); GILGAL.updateMatrix(); GILGAL.updateMatrixWorld(true);
RB.M = GILGAL.matrix.clone(); RB.Mi = RB.M.clone().invert(); RB.DQ = GILGAL.quaternion.clone();
const _rbl = new THREE.Vector3(), _rbw = new THREE.Vector3(), _rbv = new THREE.Vector3();
const rLocal = (p, out = _rbl) => out.copy(p).applyMatrix4(RB.Mi), rSim = (p, out = _rbw) => out.copy(p).applyMatrix4(RB.M);
RB.padS = rSim(RB.pad.clone().setY(RB.floor + 2.6), new THREE.Vector3()); RB.mouthS = rSim(new THREE.Vector3(0, 0, -RB.hz), new THREE.Vector3());
function rInside(m = 0, p = S.pos) { const l = rLocal(p); return Math.abs(l.x) < RB.hx - m && l.y > RB.floor + m && l.y < RB.hy - m && l.z < RB.hz - m && l.z > -RB.hz + m; }
// the door: one armoured slab that rises into the housing on the roof
RB.doorM = new THREE.Mesh(bbox(2 * RB.hx, 2 * RB.hy, 2, 0.3), M.hangar); GILGAL.add(RB.doorM);
function rDoorPose(k) { RB.doorM.position.set(0, k * 2 * RB.hy + 1, -RB.hz - 1); RB.doorM.scale.y = Math.max(0.02, 1 - k * 0.95); }
rDoorPose(0);
{ const g = GILGAL, p = RB.pad, f = RB.floor;
  const ring = new THREE.InstancedMesh(box(4.2, 0.35, 1.4), emissive(0xffffff, 1), 16), m4 = new THREE.Matrix4(), col = new THREE.Color();
  for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; m4.makeRotationY(-a).setPosition(p.x + Math.cos(a) * 15.2, f + 0.55, p.z + Math.sin(a) * 15.2); ring.setMatrixAt(i, m4); ring.setColorAt(i, col.setHex(i % 2 ? 0xffffff : 0x40a0ff)); } g.add(ring);
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, m = new THREE.Mesh(bbox(5, 1.6, 2.4, 0.3), MATS.steel); m.rotation.y = -a; g.add(m); RB.clamps.push({ m, a }); }
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; RB.padLights.push(glow(0xffffff, 5, [p.x + Math.cos(a) * 17.5, f + 1.4, p.z + Math.sin(a) * 17.5], g, 0)); }
  for (let z = -RB.hz - 600; z < -RB.hz - 10; z += 60) for (const s of [-1, 1]) RB.lead.push(glow(0xffffff, 12, [s * (RB.hx - 6), 0, z], g, 0));
  for (const s of [-1, 1]) RB.beacons.push(glow(0x40a0ff, 7, [s * 22, f + 6, p.z - 24], g, 0));
  for (const s of [-1, 1]) for (const y of [-RB.hy + 3, RB.hy - 3]) glow(0x40a0ff, 8, [s * (RB.hx - 4), y, -RB.hz - 3], g, 0.85);
  for (const s of [-1, 1]) for (const dz of [-50, 0, 50]) glow(0xfff0d0, 9, [s * (RB.hx - 1.5), f + 12, dz], g, 0.6);
  for (const x of [-20, 0, 20]) for (let z = -70; z <= 70; z += 35) glow(0xfff4e0, 7, [x, RB.hy - 1, z], g, 0.75);   /* ceiling lamps */
  glow(0xfff0d0, 120, [0, 0, 0], g, 0.12); }
// collisions: a hollow hangar open at the mouth, the door when shut, and the hub tower
SOLIDS.push({ o: GILGAL, sd: p => { const { hx, hy, hz, w } = RB;
  const outer = Math.max(Math.abs(p.x) - hx - w, Math.abs(p.y) - hy - w, Math.abs(p.z) - hz - w), inner = Math.max(Math.abs(p.x) - hx, Math.abs(p.y) - hy, p.z - hz);
  let d = Math.max(outer, -inner); const gap = RB.door * 2 * hy, hh = (2 * hy - gap) / 2; if (hh > 0.2) d = Math.min(d, Math.max(Math.abs(p.x) - hx, Math.abs(p.y - (gap + hh - hy) ) - hh, Math.abs(p.z + hz + 1) - 1.5));
  const hub = Math.max(Math.hypot(p.x, p.z - RB.hubZ) - 45, Math.abs(p.y - 25) - 85); return Math.min(d, hub); } });
GILGAL.userData.dockHeld = () => (S.docked && S.dockAt === 'rng') || !!RB.phase;
CONTACTS.push(RB.contact = { name: 'Gilgal', he: 'גלגל', cls: 'Range station, base of the tactical range', obj: GILGAL, kind: 'S', emit: 0.5, sweep: 4, r: 200, plan: 'station', sq: { code: '0701', call: 'GILGAL', type: 'Range station', fac: 'Israelite' } });
// ----- clearance, docking and departure (as Yehoshua's refit bay) -----
function rClear() { RB.cleared = true; RB.clrT = clockT; RB.warned = false; rSay('Shofar One, Range Control. Cleared Gilgal, pad one. Enter through the hangar mouth under one hundred. Door coming up.'); log('Gilgal: docking clearance given'); return null; }
function rDepart() { if (S.docked && S.dockAt === 'rng') { S.docked = false; RB.phase = 'out'; RB.t = 0; RB.cleared = false; sound.klaxon(2); rSay('Shofar One, clamps off. Door coming up. Cleared out into the range.'); log('Gilgal: departure'); } return null; }
function rDock(dt) { const rest = RB.padS;
  if (S.dead) { if (S.dockAt === 'rng') { S.docked = false; S.dockAt = null; } RB.phase = null; return; }
  if (S.docked && S.dockAt === 'rng') { S.pos.copy(rest); S.q.copy(RB.DQ); S.vel.set(0, 0, 0); S.w.set(0, 0, 0); S.spd = 0; S.thr = 0; S.cruiseOn = false; return; }
  if (RB.phase === 'settle') { RB.t += dt; const k = Math.min(1, dt * 1.6); S.pos.lerp(rest, k); S.q.slerp(RB.DQ, k); S.vel.set(0, 0, 0); S.w.set(0, 0, 0); S.spd = 0; S.thr = 0;
    if (RB.t > 3.2) { RB.phase = null; S.docked = true; S.dockAt = 'rng'; S.shield = 1; S.gunE = 1; RB.cleared = false; sound.clamp(); say('Clamped on Gilgal, pad one. Shields and guns recharged. Range crew out for missiles, fuel and the hull.'); log('Gilgal: docked on pad one'); } return; }
  if (RB.phase === 'out') { const l = rLocal(S.pos); if (l.y < RB.floor + 15) { l.y += dt * 4.5; rSim(l, S.pos); } else { RB.phase = null; S.dockAt = null; } return; }
  if (RB.cleared && clockT - RB.clrT > 600) { RB.cleared = false; say('Range Control: docking clearance expired'); }
  if (rInside(4)) { const v = S.lane ? S.spd : S.vel.length(), l = rLocal(S.pos), dx = Math.abs(l.x - RB.pad.x), dz = Math.abs(l.z - RB.pad.z);
    if (!RB.cleared && !RB.warned) { RB.warned = true; say('Range Control: no docking clearance. Comms: Request docking.'); }
    if (RB.cleared && v < 10 && dx < 24 && dz < 32) { RB.phase = 'settle'; RB.t = 0; sound.cue('lock'); say('Pad one has you. Hands off.'); } } else RB.warned = false; }
{ const f = updateDock; updateDock = function (dt) { rDock(dt); rLights(dt); if (S.dockAt === 'rng' || RB.phase) return; f(dt); }; }
function rLights(dt) { const t = LIFE.t, d = S.pos.distanceTo(RB.padS), l = rLocal(S.pos).clone(), here = S.docked && S.dockAt === 'rng';
  const atMouth = l.z < -RB.hz && l.z > -RB.hz - 300 && Math.abs(l.x) < RB.hx && Math.abs(l.y) < RB.hy;
  RB.doorWant = RB.phase === 'out' || (RB.cleared && d < 4000) || (!S.docked && (rInside(-20) || atMouth)) ? 1 : 0; if (here && !RB.phase) RB.doorWant = 0;
  if (RB.door !== RB.doorWant) { if (!RB.doorRun) { RB.doorRun = true; if (d < 2500) sound.door(); } RB.door = RB.doorWant ? Math.min(1, RB.door + dt / 6) : Math.max(0, RB.door - dt / 6); rDoorPose(RB.door); } else RB.doorRun = false;
  if (d > 20000) return; const on = RB.cleared || RB.phase === 'settle';
  RB.lead.forEach((g, i) => { const j = (i / 2) | 0; if (on) { g.material.color.setHex(0x30ff5a); g.material.opacity = ((t * 9 + 10 - j) % 10) < 2.5 ? 1 : 0.15; } else g.material.opacity = 0; });
  const v = S.lane ? S.spd : S.vel.length(), col = here || RB.phase === 'settle' ? 0x30ff5a : v < 10 ? 0x30ff5a : v < 20 ? 0xffb347 : 0xff3020;
  for (const g of RB.padLights) { g.material.color.setHex(col); g.material.opacity = here ? 0.5 : (RB.cleared && d < 900) || RB.phase === 'settle' ? 1 : 0; }
  const shut = here || RB.phase === 'settle' ? 1 : 0; RB.clampK = (RB.clampK || 0) + clamp(shut - (RB.clampK || 0), -dt * 0.8, dt * 0.8);
  for (const c of RB.clamps) { const r = 12.5 - 4.5 * RB.clampK; c.m.position.set(RB.pad.x + Math.cos(c.a) * r, RB.floor + 0.8, RB.pad.z + Math.sin(c.a) * r); }
  const busy = RB.phase || RB.door !== RB.doorWant || (CREW.svc && CREW.svcAt === SITE_RNG); RB.beacons.forEach((b, i) => { b.material.opacity = busy ? (Math.sin(t * 7 + i * Math.PI) > 0.3 ? 1 : 0.1) : 0; }); }
// the range crew: Shilo's yellow carts, in Gilgal's frame
const SITE_RNG = { id: 'rng', name: 'Gilgal', par: GILGAL, pad: () => RB.pad, floor: () => RB.floor, q: RB.Q, back: () => RB.pad.z + 40, mil: false,
  inside: () => rInside(0), here: () => (S.docked && S.dockAt === 'rng') || !!RB.phase, near: () => S.pos.distanceTo(RB.padS) < 2000, phase: () => RB.phase, hauler: false, crew: { carts: [], hauler: null, cable: null } };
SITES.push(SITE_RNG);
// Shilo's own checks read "docked and not at Yehoshua" as "docked at Shilo"; Gilgal is a third place
SITE_SHILO.here = () => (S.docked && !S.dockAt) || !!BAY.phase;
{ const f = dockHeld; dockHeld = function (o) { if (o === station && S.dockAt === 'rng') return !!BAY.phase; return f(o); }; }
// ----- Range Control on the radio: fixed lines for the game's own calls, the live AI for what you say -----
AI_SPK.range = 'Range Control'; AI_VPREF.range = ['Brian', 'Roger', 'Guy', 'Eric']; KK_ALIAS.range = 'benayahu';
function rSay(text) { if (typeof aiLine === 'function') aiLine('range', text, true); else say(text); }
{ const f = commOptions; commOptions = function () { const X = (label, p, r) => ({ label, p, r }), here = S.docked && S.dockAt === 'rng';
    const dock = here ? X('Request departure', null, rDepart) : X('Request docking', null, rClear), chk = X('Radio check', null, () => { rSay('Shofar One, Range Control, loud and clear.'); return null; });
    if (here || RB.phase || rInside(0)) return { who: 'RANGE CONTROL', list: [dock, chk] };
    const o = f(); if (S.docked) return o;
    if (target && target.obj === GILGAL) return { who: 'RANGE CONTROL', list: [dock, chk] };
    if (!target && S.pos.distanceTo(RB.padS) < 8000) return { who: 'RANGE CONTROL', list: [dock, chk] };
    return o; }; }
// fly-in: inside the area with no exercise running, Range Control calls you once (again after you have been out of the area)
function rHello() { const d = S.pos.distanceTo(RB.c); if (d > RB.area + 5000) RB.hello = false;
  if (RB.hello || d > RB.area || S.lane || S.dead || EWT.id || clockT - RB.helloT < 30) return; RB.hello = true; RB.helloT = clockT;
  rSay('Shofar One, Range Control. Welcome to the range. Gilgal is ' + (S.pos.distanceTo(RB.padS) / 1000).toFixed(0) + ' kilometres. Say which exercise you want: duel, linked pair, site strike, waves, aggressor or escort.'); log('Range Control: fly-in call at ' + Math.round(d) + ' m from Gilgal'); }
// the live AI: Range Control reads the picture and picks one action from the game's list, with its settings
const RNG_ACTS = ['none', 't1', 't2', 't3', 't4', 't5', 't6', 'again', 'end', 'dock', 'depart', 'status'];
const RNG_SCHEMA = { type: 'object', additionalProperties: false, required: ['reply', 'action', 'pilots', 'damage', 'wingman'], properties: { reply: { type: 'string' }, action: { type: 'string', enum: RNG_ACTS },
  pilots: { type: 'string', enum: ['same', 'mixed', 'rookie', 'regular', 'veteran'] }, damage: { type: 'string', enum: ['same', 'live', 'practice'] }, wingman: { type: 'string', enum: ['same', 'on', 'off'] } } };
const RNG_RE = /^(?:\S+ ){0,1}(?:range control|range|ranch|rain control|rangecontrol|gilgal|gil gal|gilgul)\b/;
function rngState() { const R = TAC.run; return 'Exercise: ' + (EWT.id && EWT.id[0] === 't' ? ewtName(EWT.id) + ', ' + Math.round(EWT.t) + ' s in, ' + EWT.ents.filter(e => !e.dead && !e.gone).length + ' threats left' + (R ? ', his kills ' + R.kills + ', damage taken ' + Math.round(R.dmg) : '') + (EWT.id === 't4' ? ', wave ' + TAC.wave : '') : 'none running') +
  '. Settings: pilots ' + TAC.pil + ', damage ' + (TAC.practice ? 'practice' : 'live') + ', wingman ' + (TAC.wing ? 'on' : 'off') + (pwUp() ? ' (Shofar Two is up)' : '') + '. Last exercise: ' + (TAC.last ? ewtName(TAC.last) : 'none') +
  '. Player ' + (S.docked && S.dockAt === 'rng' ? 'docked at Gilgal' : (S.pos.distanceTo(RB.padS) / 1000).toFixed(1) + ' km from Gilgal') + ', hull ' + Math.round(S.armor * 100) + '%, missiles ' + S.msl + '. Last results: ' + (LOG.filter(l => /TACTICAL RESULT/.test(l)).slice(-2).join(' | ') || 'none'); }
async function aiTalkRange(heard, unclear) { if (AI.talkBusy) { say('Still waiting on the last answer'); return; } AI.talkBusy = true; aiConv('range'); say('To Range Control: ' + heard); sound.cue('squelchOn');
  try { const sys = AI_WORLD + `
Your job now: you are Range Control at Gilgal, the range station 340 km from Shilo. You run the tactical range for Shofar One (the player) and his wingman Shofar Two. You never fire; your batteries guard the range against real intruders only.
Exercises you can run (action id: what it is): t1 Duel: one raider 1v1 from 8 km. t2 Linked pair: pulsed and Doppler raiders on patrol, unaware of him. t3 Site strike: radar mast and missile launcher with two raiders on cover. t4 Waves: drones and raiders, one more each wave. t5 Aggressor: a range Gidon flies Midianite tactics, simulated rounds, hits scored, nobody hurt. t6 Escort: an unarmed range tug crosses the box, raiders go for it, he keeps it alive.
Other actions: again (repeat the last exercise, same start), end (end the running exercise; he stays where he is), dock (docking clearance at Gilgal), depart (clearance out of the hangar), status (you answer from the picture), none.
Rules:
- The words come from speech recognition and may be misheard. Map what he asks to one action. Set pilots, damage and wingman only when he asks to change them, else "same".
- When you pick an action other than none or status, your reply is the short range call that starts it ("Shofar One, Range Control, duel, veteran pilot, live. Fight's on in ten."). The game runs the action.
- One or two short radio sentences, opening "Shofar One, Range Control". Use only facts from the picture.` + AI_UNCLEAR;
    const user = 'Live picture now:\n' + aiState() + '\nRange: ' + rngState() + '\nContacts from the pilot: ' + aiContacts() + '\n\nThe pilot ' + (unclear ? 'said (no command matched; speech recognition may have garbled it)' : 'said') + ': "' + heard.replace(/"/g, "'") + '"';
    const out = await aiCall(sys, [...(AI.histS.range || []).slice(-6), { role: 'user', content: user }], RNG_SCHEMA, 800, 'Range Control');
    if (!out) { rSay('Shofar One, Range Control, say again, you are broken.'); return; }
    (AI.histS.range = AI.histS.range || []).push({ role: 'user', content: 'Pilot: ' + heard }, { role: 'assistant', content: JSON.stringify(out) });
    log('AI TALK Range Control: "' + heard + '" -> ' + out.action + (out.pilots !== 'same' ? ' pilots ' + out.pilots : '') + (out.damage !== 'same' ? ' damage ' + out.damage : '') + (out.wingman !== 'same' ? ' wingman ' + out.wingman : ''));
    rngApply(out);
  } finally { AI.talkBusy = false; } }
function rngApply(out) { if (out.pilots && out.pilots !== 'same') TAC.pil = out.pilots; if (out.damage && out.damage !== 'same') TAC.practice = out.damage === 'practice'; if (out.wingman && out.wingman !== 'same') TAC.wing = out.wingman === 'on'; tacSave();
  const a = out.action, reply = String(out.reply || '').slice(0, 300);
  if (/^t[1-6]$/.test(a)) { if (reply) rSay(reply); TAC.quiet = !!reply; setTimeout(() => { ewtStart(a); TAC.quiet = false; }, reply ? 2500 : 0); return; }
  if (a === 'again') { if (!TAC.last) { rSay('Shofar One, Range Control, nothing to repeat yet. Name an exercise.'); return; } if (reply) rSay(reply); TAC.quiet = !!reply; setTimeout(() => { TAC.again = true; ewtStart(TAC.last); TAC.quiet = false; }, reply ? 2500 : 0); return; }
  if (a === 'end') { if (!tacLive()) { rSay('Shofar One, Range Control, no exercise running.'); return; } if (reply) rSay(reply); ewtEnd('ended by Range Control'); return; }
  if (a === 'dock') { if (S.docked && S.dockAt === 'rng') { rSay('Shofar One, you are on the pad already.'); return; } rClear(); return; }
  if (a === 'depart') { if (!(S.docked && S.dockAt === 'rng')) { rSay('Shofar One, Range Control, you are not on my pad.'); return; } rDepart(); return; }
  if (reply) rSay(reply); }
// the router: "Range Control, ..." (or the talk window after Range Control answered) goes to Range Control, ahead of Shilo
{ const f = vcRun; vcRun = function (alts, why) { const heard = alts && alts[0] ? String(alts[0]) : '', n = vcNorm(heard); const conv = AI.conv && AI.conv.to === 'range' && performance.now() - AI.conv.t < AI_CONV_S * 1000 && n.split(' ').length >= 2;
    const mine = RNG_RE.test(n) || (conv && !(typeof aiAddr === 'function' && aiAddr(n, heard)) && !/^computer\b/.test(n));
    if (n && mine && why !== 'test') { if (aiReady() && !AI.bad) { log('VOICE CMD: "' + heard + '" -> Range Control (live AI)'); sound.cue('vcok'); aiTalkRange(heard); return { t: n, g: 'COMMS', label: 'Range Control (live AI)', run() {} }; }
      const m = n.replace(RNG_RE, '').replace(/^(?:shofar )?(?:one|1) /, '').trim(), sc = /duel/.test(m) ? 't1' : /pair/.test(m) ? 't2' : /site|strike/.test(m) ? 't3' : /wave/.test(m) ? 't4' : /aggressor/.test(m) ? 't5' : /escort|tug/.test(m) ? 't6' : /again|repeat/.test(m) ? 'again' : /dock/.test(m) ? 'dock' : /depart|launch/.test(m) ? 'depart' : /end|knock it off|terminate/.test(m) ? 'end' : null;
      if (sc) { log('VOICE CMD: "' + heard + '" -> Range Control ' + sc + ' (no AI)'); rngApply({ action: sc, reply: '', pilots: 'same', damage: 'same', wingman: 'same' }); return { t: n, g: 'COMMS', label: 'Range Control ' + sc, run() {} }; } }
    return f(alts, why); }; }
{ const f = hfWake; hfWake = function (t) { const n = vcNorm(t); if (n && RNG_RE.test(n)) return { kind: 'radio' };
    const c = AI.conv; if (c && c.to === 'range' && aiReady() && !AI.bad && performance.now() - c.t < AI_CONV_S * 1000 && n && n.split(' ').length >= 2 && !(typeof AI_NOISE !== 'undefined' && AI_NOISE.test(n)) && !aiAddr(n, t)) return { kind: 'radio', text: 'Range Control, ' + t.trim(), conv: 'Range Control, ' };
    return f(t); }; }
{ const f = aiConvOpen; aiConvOpen = function (n) { const c = AI.conv; if (c && c.to === 'range') return null; return f(n); }; }
// ----- range systems: defence batteries (intruders only) and instrumentation masts (scoring) -----
function buildMast() { const k = new Kit(); k.add('stnDark', cylZ(4, 4, 6, 16).rotateX(Math.PI / 2)); k.add('stn', cylZ(1.2, 1.2, 60, 8).rotateX(Math.PI / 2), [0, 33, 0]);
  k.add('lensA', new THREE.SphereGeometry(3, 14, 10), [0, 64, 0]); k.add('ord', new THREE.CylinderGeometry(5, 0.6, 1.6, 18, 1, true), [0, 52, 0], [0.5, 0, 0]);
  const g = k.build(false); glow(0x40a0ff, 14, [0, 68, 0], g, 0.9); return g; }
{ const at = (f, r, u = 0) => TAC.C.clone().addScaledVector(RNG.F, f).addScaledVector(RNG.RT, r).add(new THREE.Vector3(0, u, 0)), aim = (o, p, q) => { o.position.copy(p); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().lookAt(p, q, new THREE.Vector3(0, 1, 0))); o.updateMatrixWorld(true); };
  const spots = [[-20000 + 3000, 0], [-20000, 3000], [-20000 - 3000, 0], [-20000, -3000], [-6000, -16000], [-6000, 16000], [26000, -16000], [26000, 16000]];
  spots.forEach(([f, r], i) => { const o = buildBattery(), p = at(f, r); world.add(o); aim(o, p, at(f * 1.2 + 4000, r * 1.2)); const c = { name: 'Gilgal battery ' + (i + 1), he: 'סוללה', cls: 'Range defence battery (engages intruders only)', obj: o, kind: 'B', emit: 0.5, sweep: 2.6, r: 40, plan: 'mark', sq: { code: '072' + (i + 1), call: 'GILGAL BATTERY ' + (i + 1), type: 'Defence battery', fac: 'Israelite' } };
    CONTACTS.push(c); RB.bats.push({ o, c, ent: addEnt(o, { fac: 'isr', kind: 'station', drone: true, shMax: 8000, hlMax: 30000, r: 30, contact: c }) }); });
  [[-6000, -16000], [-6000, 16000], [26000, -16000], [26000, 16000]].forEach(([f, r], i) => { const o = buildMast(), p = at(f + 1500, r * 0.92, 200); world.add(o); aim(o, p, TAC.C); const c = { name: 'Range mast ' + (i + 1), he: 'תורן', cls: 'Range instrumentation mast (tracks shots and hits)', obj: o, kind: undefined, emit: 0, r: 8, plan: 'mark', sq: { code: '073' + (i + 1), call: 'MAST ' + (i + 1), type: 'Range instrumentation', fac: 'Israelite' } };
    CONTACTS.push(c); RB.masts.push({ o, c }); }); }
// the batteries: the same turrets as the EW range's, on any Midianite craft that is not part of an exercise
function rDefend(dt) { if (S.pos.distanceTo(RB.c) > 80000) return; const foes = ENTS.filter(e => e.fac === 'mid' && !e.dead && !e.gone && !e.drone && !e.range && e.obj.visible); if (!foes.length) return;
  for (const B of RB.bats) for (const m of B.o.userData.mounts) { if ((m.t -= dt) > 0) continue; const base = _rbv.set(...m.p).applyQuaternion(B.o.quaternion).add(B.o.position).clone(); let T = null, bd = RNG_REACH[m.kind];
    for (const e of foes) { const d = e.obj.position.distanceTo(base); if (d < bd) { bd = d; T = e; } }
    if (!T) { m.t = 0.5; continue; } const k = m.kind === 'twin' ? 'beam' : 'pd', tof = bd / BOLT[k].speed, err = m.kind === 'twin' ? 0.012 : 0.03;
    const dir = T.obj.position.clone().addScaledVector(T.vel, tof).sub(base).normalize(); dir.x += (dt * 997 % 1 - 0.5) * err; dir.y += (dt * 571 % 1 - 0.5) * err; dir.normalize();
    shoot(k, base.clone().addScaledVector(dir, m.s * 3), dir, new THREE.Vector3(), B.ent); if (!RB.engT || clockT - RB.engT > 10) { RB.engT = clockT; log('Gilgal: ' + B.c.name + ' engaging ' + T.contact.name + ' at ' + Math.round(bd) + ' m'); }
    if (m.kind === 'twin') { sound.cue('laser', base); m.t = 1.1; } else { m.b = (m.b + 1) % 14; m.t = m.b ? 0.07 : 0.9; } } }
// the masts call each exercise kill ("splash"), so the score comes from the range, never from you
{ const f = kill; kill = function (e, by) { const was = !e.dead, r = f.apply(this, arguments); if (was && e.tac && tacLive()) { const who = by === 'player' ? 'Shofar One' : 'Shofar Two';
      if (RB.masts.some(m => m.o.position.distanceTo(e.obj.position) < 60000)) rSay('Splash ' + e.contact.name.replace(/ (\d)-(\d)$/, ' $1 $2') + ', ' + who + '.'); } return r; }; }
// ----- intruder probes (Tov's pick pending; default: between exercises only) -----
// Every 20 to 30 minutes of free time on the range, two real Midianite raiders come in to probe Gilgal. They are real (not e.range): the batteries engage
// them, they fight you like any raid, and Range Control warns you. Never during an exercise.
RB.probe = { mode: 'between', next: 0, list: [] };
function rProbe(dt) { const P = RB.probe; if (P.mode === 'off') return; const near = S.pos.distanceTo(RB.c) < 60000;
  P.list = P.list.filter(e => { if (e.dead || (!near && e.obj.position.distanceTo(S.pos) > 90000)) { const i = ENTS.indexOf(e); if (i >= 0 && !e.dead) { ENTS.splice(i, 1); e.obj.visible = false; } const ci = CONTACTS.indexOf(e.contact); if (ci >= 0) CONTACTS.splice(ci, 1); world.remove(e.obj); return false; } return true; });
  if (!near) { P.next = 0; return; } if (!P.next) P.next = clockT + (1200 + Math.random() * 600) * (RB.probeK || 1);
  if ((tacLive() && P.mode === 'between') || P.list.length || S.dead || clockT < P.next) { if (tacLive() && P.mode === 'between') P.next = Math.max(P.next, clockT + 300); return; }
  P.next = clockT + (1200 + Math.random() * 600) * (RB.probeK || 1); const brg = Math.random() * Math.PI * 2, from = RB.c.clone().add(new THREE.Vector3(Math.cos(brg) * 22000, 500, Math.sin(brg) * 22000));
  for (let i = 0; i < 2; i++) { const o = buildOrev(); world.add(o); o.position.copy(from).add(new THREE.Vector3(i * 300, i * 80, 0)); ewtAim(o, o.position, RB.c); o.updateMatrixWorld(true);
    const c = { name: 'Intruder ' + (i + 1), he: 'עורב', cls: 'Midianite raider, 12 m', obj: o, kind: 'F', emit: 0.35, sweep: 1.8, r: 7, plan: 'fighter', sq: { mode: 'silent', code: '', call: 'INTRUDER ' + (i + 1), type: 'Raider', fac: 'Midian' } }; CONTACTS.push(c);
    const e = makeFighter(o, 'mid', { contact: c, spd: 220, st: 'patrol' }); c.ent = e; e.loop = ewtRing(RB.c.clone(), 2500, RNG.F, RNG.RT); e.wp = i * 4; e.vel.set(0, 0, -1).applyQuaternion(o.quaternion).multiplyScalar(e.spd); P.list.push(e); }
  rSay('All stations, Range Control. Two unknown contacts inbound to Gilgal, bearing ' + Math.round(((brg / D2R) + 360) % 360) + ', 22 kilometres. Batteries free. Shofar One, you are cleared to engage.'); log('Gilgal: intruder probe of 2 raiders from 22 km (' + P.mode + ')'); }
{ const f = updateWar; updateWar = function (dt) { guard('war', f, dt); if (paused) return; rDefend(dt); rHello(); rProbe(dt); }; }
if (Q.has('debug')) window.__rng = { RB, rClear, rDepart, rInside, rngApply, rngState, site: SITE_RNG,
  approach: (d = 600) => { rSim(new THREE.Vector3(0, 0, -RB.hz - d), S.pos); S.q.copy(RB.DQ).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI)); S.vel.set(0, 0, 0); S.thr = 0; S.spd = 0; },
  overPad: (h = 8) => { rSim(RB.pad.clone().setY(RB.floor + h), S.pos); S.q.copy(RB.DQ); S.vel.set(0, 0, 0); S.thr = 0; S.spd = 0; },
  state: () => ({ cleared: RB.cleared, phase: RB.phase, door: +RB.door.toFixed(2), docked: S.docked, at: S.dockAt, inside: rInside(0), local: rLocal(S.pos).toArray().map(Math.round), msl: S.msl, armor: S.armor, svc: !!CREW.svc, svcAt: CREW.svcAt && CREW.svcAt.id }) };
