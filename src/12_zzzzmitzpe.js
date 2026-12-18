// ===== CB: Mitzpe as a place to talk to and land at (Tov, CA flight 17 Dec 2026: "Mitzpe, request landing" three times, nothing answered) =====
// Pad three is the visitors' pad on the apron by the tank farm. Mitzpe clears you by radio (live AI when the key is in, fixed lines otherwise), the pad takes you
// under 10 m/s, the ground crew loads missiles and patches the hull, and "request departure" lifts you off. Shofar Two circles overhead while you are down.
// Log lines start "MITZPE:".
const MZ = { pad: new THREE.Vector3(190, 6.6, 200), rest: 2.6, r: 46, cleared: false, clrT: 0, phase: null, t: 0, svc: null, w: new THREE.Vector3(), l: new THREE.Vector3(), lights: [], strobe: null, conv: 0 };
{ const k = new Kit(), [x, y, z] = MZ.pad.toArray();
  k.add('hangar', new THREE.CylinderGeometry(MZ.r, MZ.r, 1.2, 36), [x, y, z]); k.add('hazard', new THREE.TorusGeometry(MZ.r + 1, 1.6, 6, 44).rotateX(Math.PI / 2), [x, y + 0.4, z]);
  k.add('hazard', box(3, 0.3, 40), [x, y + 0.7, z]); k.add('hazard', box(26, 0.3, 3), [x, y + 0.7, z - 12]);                                   // a "T" to line up on, its top toward the domes
  k.add('frtYel', bbox(9, 5, 16, 1), [x + 58, y + 2, z - 8]); k.add('steel', new THREE.CylinderGeometry(3.2, 3.2, 14, 14).rotateX(Math.PI / 2), [x + 58, y + 7.5, z - 8]);   // a fuel bowser
  k.add('stnDark', box(8, 3, 14), [x - 58, y + 1, z + 10]); for (const dx of [-2.4, 0, 2.4]) k.add('ord', new THREE.CylinderGeometry(0.7, 0.7, 11, 8).rotateX(Math.PI / 2), [x - 58 + dx, y + 3.4, z + 10]);   // a missile cart
  k.add('steel', new THREE.CylinderGeometry(0.8, 1.2, 30, 6), [x + 40, y + 15, z + 40]);                                                        // the pad mast
  const g = k.build(true); MB.obj.add(g); MZ.g = g;
  for (let a = 0; a < 12; a++) MZ.lights.push(glow(0x30ff5a, 10, [x + Math.cos(a * Math.PI / 6) * (MZ.r + 1), y + 2, z + Math.sin(a * Math.PI / 6) * (MZ.r + 1)], g, 0));
  MZ.strobe = glow(0xffffff, 60, [x + 40, y + 32, z + 40], g, 0); }
// the pad's rest point in the world group's frame, and your position in the base's own frame
function mzRest(out) { return out.copy(MZ.pad).setY(MZ.pad.y + MZ.rest).applyQuaternion(MB.obj.quaternion).add(MB.obj.position); }
function mzLocal(p, out) { return out.copy(p).sub(MB.obj.position).applyQuaternion(_mzq.copy(MB.obj.quaternion).invert()); }
const _mzq = new THREE.Quaternion(), _mz1 = new THREE.Vector3(), _mz2 = new THREE.Vector3();
const mzHere = () => S.docked && S.dockAt === 'mzp';
function mzSay(text) { mdSay(text); }
function mzClear() { if (mzHere()) { mzSay('Shofar One, Mitzpe, you are on my pad already.'); return null; } if (MB.d > 60000) { mzSay('Shofar One, Mitzpe. You are ' + Math.round(MB.d / 1000) + ' kilometres out. Call again inside sixty.'); log('MITZPE: landing asked from ' + Math.round(MB.d / 1000) + ' km, told to call inside 60 km'); return null; }
  if (MD.probe.list.some(e => !e.dead && !e.gone)) { mzSay('Shofar One, Mitzpe. Negative, the pad is closed while intruders are on the scope.'); log('MITZPE: landing refused, intruders on the scope'); return null; }
  MZ.cleared = true; MZ.clrT = clockT; mzSay('Shofar One, Mitzpe. Cleared to land, pad three, the lit pad by the tank farm. Come down on the green ring under ten metres a second.'); log('MITZPE: landing clearance given, you are ' + (MB.d / 1000).toFixed(1) + ' km out'); return null; }
function mzDepart() { if (!mzHere()) { mzSay('Shofar One, Mitzpe, you are not on my pad.'); return null; } S.docked = false; MZ.phase = 'out'; MZ.t = 0; MZ.cleared = false; MZ.svc = null; sound.klaxon(2); mzSay('Shofar One, Mitzpe. Clamps off, lifting you clear. Good hunting.'); log('MITZPE: departure, missiles ' + S.msl + ', hull ' + Math.round(S.armor * 100) + '%');
  if (pwUp() && PW.route && PW.route.mz) { rtEnd('you lifted off', 'join'); aiLine('wing', 'Two, coming down to join.', true); } return null; }
function mzDock(dt) { const rest = mzRest(_mz1);
  if (S.dead) { if (S.dockAt === 'mzp') { S.docked = false; S.dockAt = null; } MZ.phase = null; MZ.cleared = false; MZ.svc = null; return; }
  if (mzHere()) { S.pos.copy(rest); S.q.copy(MB.obj.quaternion); S.vel.set(0, 0, 0); S.w.set(0, 0, 0); S.spd = 0; S.thr = 0; S.cruiseOn = false;
    const v = MZ.svc; if (v) { v.t += dt; if (!v.m1 && v.t > 6) { v.m1 = true; railsOn(-1); sound.cue('thunk'); } if (!v.m2 && v.t > 11) { v.m2 = true; railsOn(1); sound.cue('thunk'); } if (v.t > 4 && S.armor < 0.999 && !svcBroke()) S.armor = Math.min(1, S.armor + dt / 14);
      if (!v.done && v.t > 14 && (S.armor >= 0.999 || svcBroke())) { v.done = true; mzSay('Shofar One, Mitzpe. ' + (S.msl === 4 ? 'Four' : S.msl) + ' missiles on the rails, tanks full, hull ' + (S.armor >= 0.999 ? 'is good' : 'at ' + Math.round(S.armor * 100) + ' percent, your credit ran out') + '. Call for departure when you are ready.'); log('MITZPE: service done in ' + Math.round(v.t) + ' s, missiles ' + S.msl + ', hull 100%'); } } return; }
  if (MZ.phase === 'settle') { MZ.t += dt; const k = Math.min(1, dt * 1.6); S.pos.lerp(rest, k); S.q.slerp(MB.obj.quaternion, k); S.vel.set(0, 0, 0); S.w.set(0, 0, 0); S.spd = 0; S.thr = 0;
    if (MZ.t > 3.2) { MZ.phase = null; S.docked = true; S.dockAt = 'mzp'; S.shield = 1; S.gunE = 1; MZ.cleared = false; MZ.svc = { t: 0 }; sound.clamp(); say('Down on Mitzpe, pad three. Ground crew out for missiles, fuel and the hull.'); log('MITZPE: landed on pad three, missiles ' + S.msl + ' of ' + RAILS.length + ', hull ' + Math.round(S.armor * 100) + '%');
      if (pwUp() && !PW.route && rtStart({ steps: [{ do: 'orbit', place: 'mitzpe', bearing_deg: 0, distance_m: 2500, height_m: 900, count: 0 }], repeat: 0, speed: 200, on_hostile: 'engage', hull_abort_pct: 0 }, 'cover the pad while Shofar One is down')) { PW.route.mz = true; aiLine('wing', 'Two, holding overhead while you are down.', true); } } return; }
  if (MZ.phase === 'out') { MZ.t += dt; const l = mzLocal(S.pos, MZ.l); l.x = MZ.pad.x; l.z = MZ.pad.z; l.y = MZ.pad.y + MZ.rest + Math.min(80, MZ.t * MZ.t * 1.5); S.pos.copy(l).applyQuaternion(MB.obj.quaternion).add(MB.obj.position); S.q.copy(MB.obj.quaternion); S.vel.set(0, 0, 0); S.w.set(0, 0, 0); S.spd = 0;
    if (l.y > MZ.pad.y + 70) { MZ.phase = null; S.dockAt = null; say('Clear of the pad. You have the ship.'); } return; }
  if (MZ.cleared && clockT - MZ.clrT > 900) { MZ.cleared = false; mzSay('Shofar One, Mitzpe. Landing clearance has lapsed. Call again.'); log('MITZPE: clearance lapsed'); }
  if (MB.d > 3000) return; const l = mzLocal(S.pos, MZ.l), dx = Math.hypot(l.x - MZ.pad.x, l.z - MZ.pad.z), h = l.y - MZ.pad.y - MZ.rest, v = S.vel.length();
  if (MZ.cleared && dx < 120 && h < 90) { if (h < 0) { l.y = MZ.pad.y + MZ.rest; S.pos.copy(l).applyQuaternion(MB.obj.quaternion).add(MB.obj.position); const up = _mz2.set(0, 1, 0).applyQuaternion(MB.obj.quaternion), vn = S.vel.dot(up); if (vn < 0) S.vel.addScaledVector(up, -vn); }   /* the apron holds you up inside the landing zone */
    if (dx < 30 && h < 16 && v < 10) { MZ.phase = 'settle'; MZ.t = 0; sound.cue('lock'); say('Pad three has you. Hands off.'); }
    else if (dx < 30 && h < 16 && !MZ.fast && v >= 10) { MZ.fast = true; say('Too fast for the pad. Under ten.'); } } else MZ.fast = false; }
ORB.landing = () => !!MZ.phase || mzHere() || (MZ.cleared && MB.d < 3000 && (() => { const l = mzLocal(S.pos, _mz2); return Math.hypot(l.x - MZ.pad.x, l.z - MZ.pad.z) < 120; })());
function mzLights() { const on = MZ.cleared || MZ.phase === 'settle', here = mzHere(), v = S.vel.length(), col = here || MZ.phase ? 0x30ff5a : v < 10 ? 0x30ff5a : v < 25 ? 0xffb347 : 0xff3020;
  MZ.lights.forEach((g, i) => { g.material.color.setHex(col); g.material.opacity = here ? 0.5 : on ? (((clockT * 6 + i) % 12) < 3 ? 1 : 0.35) : 0.12; }); MZ.strobe.material.opacity = on && (clockT % 1) < 0.12 ? 1 : 0; }
// the pin runs straight after the base has moved for this frame, so the ship never trails the moon by a frame
{ const f = moonBaseUpdate; moonBaseUpdate = function (dt) { guard('moonbase', f, dt); if (mzHere() || MZ.phase) mzDock(0); mzLights(); }; }
{ const f = updateDock; updateDock = function (dt) { mzDock(dt); if (S.dockAt === 'mzp' || MZ.phase) return; f(dt); }; }
{ const f = dockHeld; dockHeld = function (o) { if (S.dockAt === 'mzp') return false; return f(o); }; }
{ const f = commOptions; commOptions = function () { const X = (label, p, r) => ({ label, p, r }), here = mzHere();
    const dock = here ? X('Request departure', null, mzDepart) : X('Request docking (landing, pad three)', null, mzClear), chk = X('Radio check', null, () => { mzSay('Shofar One, Mitzpe Base, loud and clear.'); return null; });
    if (here || MZ.phase) return { who: 'MITZPE BASE', list: [dock, chk] };
    const o = f(); if (S.docked) return o;
    if (target && target.obj === MB.obj) return { who: 'MITZPE BASE', list: [dock, chk] };
    if (!target && MB.d < 30000) return { who: 'MITZPE BASE', list: [dock, chk] };
    return o; }; }
// the wingman does not go home to Shilo when you land here: he waits overhead
{ const f = pwFly; pwFly = function (e, dt) { if (S.docked && S.dockAt === 'mzp' && !S.dead && PW.order !== 'rtb') { const d = S.docked; S.docked = false; try { return f(e, dt); } finally { S.docked = d; } } return f(e, dt); }; }
// ----- where to rearm: the nearest of the four places with a ground crew (Tov, CA flight: "it should say nearest of Shilo, Yehoshua, range control") -----
function rearmAt() { const L = [['Shilo', BAY.c], ['Yehoshua', YB.padS], ['Gilgal', RB.padS], ['Mitzpe', mzRest(_mz2)]].map(([n, p]) => ({ n, d: S.pos.distanceTo(p) })).sort((a, b) => a.d - b.d); return L[0]; }
// ----- Mitzpe on the radio -----
const MZ_ALIAS = /\b(mitzpah|mitzpa|mitzpere|mitzpeh|mitzpe|mitspe|mitspa|mitspah|mizpah|mizpeh|mizpe|mispa|mispah|mitz pay|mits pay|mitz pah|mits pah|mit spa|mit spay|mitzvah|mitsva|misspa|miss pay|midspa|mitzper)\b/g;
{ const f = vcNorm; vcNorm = function (t) { return f(String(t || '').replace(/\b(yulgau|yul gau|yulgal|gilgau|gill gal|gil gull|gilgall|geel gal|gilgad|gilgo)\b/gi, 'gilgal').replace(/\byo ?shua\b/gi, 'yehoshua')).replace(MZ_ALIAS, 'mitzpe').replace(/\bmoon ?base\b/g, 'mitzpe'); }; }
const MZ_RE = /^(?:(?:\S+ ){0,1}mitzpe(?: base| control| tower)?|moon(?: control| tower)?)\b/;
const MZ_VERB = /^(track|select|find|target|lock|jam|distance|range|show|set|next|previous|drop)\b/;   /* a cockpit command that names the base is no radio call */
const MZ_ACTS = ['none', 'land', 'depart', 'status'];
const MZ_SCHEMA = { type: 'object', additionalProperties: false, required: ['reply', 'action'], properties: { reply: { type: 'string' }, action: { type: 'string', enum: MZ_ACTS } } };
function mzState() { const g = MD.guard.filter(e => !e.dead && !e.gone).length, pr = MD.probe.list.filter(e => !e.dead && !e.gone), l = mzLocal(S.pos, _mz2);
  return 'Player ' + (mzHere() ? 'landed on pad three' + (MZ.svc && !MZ.svc.done ? ', ground crew working' : ', serviced') : MZ.phase ? 'on the pad, ' + (MZ.phase === 'out' ? 'lifting off' : 'settling') : (MB.d / 1000).toFixed(1) + ' km from the base, ' + Math.round(ORB.moonD ?? 0) + ' m over the ground, ' + Math.round(S.vel.length()) + ' m/s') +
    '. Landing clearance: ' + (MZ.cleared ? 'given ' + Math.round(clockT - MZ.clrT) + ' s ago' : 'none') + '. His missiles ' + S.msl + ', hull ' + Math.round(S.armor * 100) + '%. Shomer flight: ' + g + ' of 2 Gidons up. Batteries: 4. Intruders on the scope: ' + (pr.length ? pr.length + ', nearest ' + (Math.min(...pr.map(e => e.obj.position.distanceTo(MB.p))) / 1000).toFixed(1) + ' km from the base' : 'none') + '. Intruders killed this flight: ' + MD.kills +
    '. Shuttles: ' + MB.sh.map(s => s.c.name + ' ' + (s.c.note || '').toLowerCase()).join('; ') + '. Mass driver fires every ' + MB.shot + ' s. Shofar Two: ' + (pwUp() ? (PW.route && PW.route.mz ? 'circling overhead' : 'up, order ' + PW.order) : 'not up') + '.'; }
async function aiTalkMitzpe(heard, unclear) { if (AI.talkBusy) { say('Still waiting on the last answer'); return; } AI.talkBusy = true; aiConv('mitzpe'); say('To Mitzpe: ' + heard); sound.cue('squelchOn');
  try { const sys = AI_WORLD + `
Your job now: you are the duty controller at Mitzpe Base ("Mitzpe" means lookout), a small Israelite base on the moon of Yerushalayim. The moon is 60 km in radius with craters, two mountain ranges and a canyon the crews call the Rift, 12 km from the base. The base stands on a level plain: domes, a shuttle hangar and two shuttle pads, a tank farm, a 1.6 km mass driver that throws ore pods north-east, an open-cast mine with a refinery to the south, three radio dishes to the west, and the stern of an old hauler wreck half buried to the east. Four gun batteries and Shomer flight (two Gidons) defend it against intruders only. Pad three, by the tank farm, is the visitors' pad: missiles, fuel and hull repair.
Actions (the game runs them and speaks the clearance itself): land (landing clearance for pad three, when he asks to land, dock or come in), depart (lift-off clearance, only when he is on the pad), status (you answer from the picture), none.
Rules:
- The words come from speech recognition and may be misheard. Map what he asks to one action.
- For land and depart leave reply empty. For status and none, answer in one or two short radio sentences opening "Shofar One, Mitzpe". Use only facts from the picture and from this description.
- You are a small outpost crew, glad of visitors, dry and brief.` + AI_UNCLEAR;
    const user = 'Live picture now:\n' + aiState() + '\nMitzpe: ' + mzState() + '\nContacts from the pilot: ' + aiContacts() + '\n\nThe pilot ' + (unclear ? 'said (no command matched; speech recognition may have garbled it)' : 'said') + ': "' + heard.replace(/"/g, "'") + '"';
    const out = await aiCall(sys, [...(AI.histS.mitzpe || []).slice(-6), { role: 'user', content: user }], MZ_SCHEMA, 600, 'Mitzpe Base');
    if (!out) { mzSay('Shofar One, Mitzpe, say again, you are broken.'); return; }
    (AI.histS.mitzpe = AI.histS.mitzpe || []).push({ role: 'user', content: 'Pilot: ' + heard }, { role: 'assistant', content: JSON.stringify(out) });
    log('AI TALK Mitzpe Base: "' + heard + '" -> ' + out.action); mzApply(out);
  } finally { AI.talkBusy = false; } }
function mzApply(out) { const a = out.action, reply = String(out.reply || '').slice(0, 300); if (a === 'land') { mzClear(); return; } if (a === 'depart') { mzDepart(); return; } if (reply) { mzSay(reply); aiConv('mitzpe'); } }
// ----- landing and departure calls go to the station he names; with no name, to the nearest place with a pad (CA flight: "Shilo, request landing" got a Gilgal clearance) -----
const DOCK_RE = /\b(request|requesting)\b.*\b(landing|land|docking|dock|departure|depart|clearance|launch|take ?off|lift ?off)\b/;
function dockCall(where, dep) { const viaTarget = obj => { const c = CONTACTS.find(x => x.obj === obj); if (!c) return false; const t = target; target = c; let o; try { o = commOptions(); } finally { target = t; } const i = o.list.findIndex(x => (dep ? /depart/i : /dock/i).test(x.label)); if (i < 0) return false; const r = o.list[i].r; radioQ.length = 0; const id = typeof r === 'function' ? r() : r; if (id) radioId(id); return true; };
  if (where === 'mitzpe') { dep ? mzDepart() : mzClear(); return true; } if (where === 'gilgal') { dep ? rDepart() : (S.docked && S.dockAt === 'rng' ? rSay('Shofar One, you are on the pad already.') : rClear()); return true; }
  return viaTarget(where === 'yehoshua' ? yehoshua : station); }
{ const f = vcRun; vcRun = function (alts, why) { const heard = alts && alts[0] ? String(alts[0]) : '', n = vcNorm(heard);
    if (n && why !== 'test' && !/^computer\b/.test(n)) {
      // a landing or departure call: named station first, else where he sits, else the nearest pad
      if (DOCK_RE.test(n) && n.split(' ').length <= 9 && !PW_ADDR.test(pwLight(heard))) { const dep = /\b(departure|depart|launch|take ?off|lift ?off)\b/.test(n) || (S.docked && /\bclearance\b/.test(n) && !/\b(land|dock)/.test(n));
        let where = /\bmitzpe\b|^moon\b/.test(n) ? 'mitzpe' : /\b(gilgal|range)\b/.test(n) ? 'gilgal' : /\byehoshua\b/.test(n) ? 'yehoshua' : /\b(shilo|control)\b/.test(n) ? 'shilo' : null, named = !!where;
        if (!where) where = S.docked ? (S.dockAt === 'mzp' ? 'mitzpe' : S.dockAt === 'rng' ? 'gilgal' : S.dockAt === 'yeh' ? 'yehoshua' : 'shilo') : target && target.obj === MB.obj ? 'mitzpe' : target && target.obj === GILGAL ? 'gilgal' : target && target.obj === yehoshua ? 'yehoshua' : target && target.obj === station ? 'shilo' : rearmAt().n.toLowerCase();
        if (dockCall(where, dep)) { log('VOICE CMD: "' + heard + '" -> ' + (dep ? 'departure' : 'landing') + ' call to ' + where[0].toUpperCase() + where.slice(1) + (named ? ' (named)' : ' (nearest pad or where you sit)')); sound.cue('vcok'); return { t: n, g: 'COMMS', label: (dep ? 'Request departure, ' : 'Request docking, ') + where, run() {} }; } }
      const conv = AI.conv && AI.conv.to === 'mitzpe' && performance.now() - AI.conv.t < AI_CONV_S * 1000 && n.split(' ').length >= 2;
      if ((MZ_RE.test(n) && !MZ_VERB.test(n)) || (conv && !MZ_VERB.test(n) && !RNG_RE.test(n) && !AI_ADDR.test(n) && !(typeof aiAddr === 'function' && aiAddr(n, heard)))) {
        if (/^(?:\S+ )?(?:mitzpe|moon)(?: base| control| tower)?$/.test(n)) { mzSay('Shofar One, Mitzpe Base, go ahead.'); aiConv('mitzpe'); log('VOICE CMD: "' + heard + '" -> Mitzpe answers the call (no AI call)'); sound.cue('vcok'); return { t: n, g: 'COMMS', label: 'Mitzpe, go ahead', run() {} }; }
        if (aiReady() && !AI.bad) { log('VOICE CMD: "' + heard + '" -> Mitzpe Base (live AI)'); sound.cue('vcok'); aiTalkMitzpe(heard); return { t: n, g: 'COMMS', label: 'Mitzpe Base (live AI)', run() {} }; }
        const sc = /\b(land|landing|dock|docking)\b/.test(n) ? 'land' : /\b(depart|departure|launch|lift)\b/.test(n) ? 'depart' : null;
        if (sc) { log('VOICE CMD: "' + heard + '" -> Mitzpe ' + sc + ' (no AI)'); mzApply({ action: sc, reply: '' }); return { t: n, g: 'COMMS', label: 'Mitzpe ' + sc, run() {} }; }
        mzSay('Shofar One, Mitzpe Base, loud and clear. Say landing or departure.'); log('VOICE CMD: "' + heard + '" -> Mitzpe (no AI, fixed answer)'); return { t: n, g: 'COMMS', label: 'Mitzpe (fixed answer)', run() {} }; } }
    return f(alts, why); }; }
{ const f = hfWake; hfWake = function (t) { const n = vcNorm(t); if (n && ((MZ_RE.test(n) && !MZ_VERB.test(n)) || (DOCK_RE.test(n) && n.split(' ').length <= 9))) return { kind: 'radio' };
    const c = AI.conv; if (c && c.to === 'mitzpe' && aiReady() && !AI.bad && performance.now() - c.t < AI_CONV_S * 1000 && n && n.split(' ').length >= 2 && !(typeof AI_NOISE !== 'undefined' && AI_NOISE.test(n)) && !aiAddr(n, t) && !RNG_RE.test(n) && !AI_ADDR.test(n)) return { kind: 'radio', text: 'Mitzpe, ' + t.trim(), conv: 'Mitzpe, ' };
    return f(t); }; }
{ const f = aiConvOpen; aiConvOpen = function (n) { const c = AI.conv; if (c && c.to === 'mitzpe') return null; return f(n); }; }
if (Q.has('debug')) window.__mz = { MZ, mzClear, mzDepart, mzRest, mzState, rearmAt };
