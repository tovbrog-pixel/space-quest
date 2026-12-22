// ===== BUILD CL: SHOFAR TWO, VOICE AND CONTROLS (22 Dec 2026) =====
// Tov, 22 Dec: "You should also look at controls, voice commends, and improving AI integration, especially re my wingman." His own priorities (design record): responsiveness, a competent wingman.
//   1. TWO ACTS ON HIS OWN: he defends you when you are hit in formation, splits targets with you, goes for raiders that carry cargo, and fires his own missiles.
//      "Hold fire" stops the first of these until you give a fighting order; "guns only" keeps his missiles on the rails.
//   2. TWO TALKS FIRST: a raider on your tail, the raid when it starts, a runner with a pod, his own hull. At least CM.gap seconds apart.
//   3. INSTANT ORDERS: 40 more phrases act with no AI wait, and a target can be "the one on my tail", "the runner", "the other one", "the one on the left".
//   4. THE AI SEES MORE: every station's picture carries your own fight state and the last events, and a standing order is looked at again the moment something happens.
//   5. COCKPIT VOICE: next target, the raider on me, the raid's place, a vector to any ship or gate, radar zoom, a status report.
//   6. BUTTONS: tap A for the next hostile, tap B for Shofar Two (attack my target, cover me, rejoin). Holding A or B still does what it did.
const CM = { gap: 9, hurtS: 5, defR: 4500, defS: 12, mslMin: 1500, mslMax: 5000, mslEvery: 14, mslNose: 0.34, far: 7000, tailR: 2500, avoid: 6000, sayT: -99, said: {}, ev: [], n: { def: 0, msl: 0, call: 0, btn: 0 } };
const _cm1 = new THREE.Vector3(), _cm2 = new THREE.Vector3(), _cmq = new THREE.Quaternion();
const cmNum = n => n >= 1 && n <= 9 ? CL_NUM[n - 1] : String(n);
const cmKm = d => d < 950 ? Math.max(1, Math.round(d / 100)) * 100 + ' metres' : d < 9500 ? String(+(d / 1000).toFixed(1)).replace('.', ' point ') + (d < 1050 ? ' kilometre' : ' kilometres') : Math.round(d / 1000) + ' kilometres';
// where a point sits from your seat: "two o'clock high"
function cmClock(P) { const v = _cm1.copy(P).sub(S.pos).applyQuaternion(_cmq.copy(S.q).invert()), h = ((Math.round(Math.atan2(v.x, -v.z) / (Math.PI / 6)) + 12) % 12) || 12, el = Math.atan2(v.y, Math.hypot(v.x, v.z));
  return ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'][h - 1] + " o'clock" + (el > 0.35 ? ' high' : el < -0.35 ? ' low' : ''); }
const cmBehind = P => _cm1.copy(P).sub(S.pos).normalize().dot(_cm2.set(0, 0, -1).applyQuaternion(S.q)) < -0.35;
const cmFoes = () => pwHostiles(false);
const cmMine = () => { const e = target && target.ent; return e && e.fac === 'mid' && !e.dead && !e.gone ? e : null; };

// ----- which one do you mean -----
{ const f = pwTarget; pwTarget = function (p) { const t = String(p || '').toLowerCase().trim(), H = cmFoes(), near = L => L.slice().sort((a, b) => a.obj.position.distanceTo(S.pos) - b.obj.position.distanceTo(S.pos))[0] || null;
    if (t && H.length) { let L = null;
      if (/\b(?:tail|six|behind me|chasing me|on me|shooting (?:at )?me|attacking me|hitting me)\b/.test(t)) L = near(H.filter(x => x.tgt && x.tgt.isPlayer && cmBehind(x.obj.position))) || near(H.filter(x => x.tgt && x.tgt.isPlayer)) || near(H.filter(x => cmBehind(x.obj.position)));
      else if (/\b(?:runner|running|cargo|pods?|thief|carrying|carrier)\b/.test(t)) L = near(H.filter(x => x.cargo)) || near(H.filter(x => x.job === 'grab')) || near(H.filter(x => x.st === 'flee'));
      else if (/\b(?:hauler|freighter|zevulun|stripping|alongside)\b/.test(t)) L = near(H.filter(x => x.job === 'grab')) || near(H.filter(x => x.raider));
      else if (/\b(?:other|another|second)\b/.test(t)) L = near(H.filter(x => x !== cmMine() && x !== (PW.e && PW.e.tgt))) || near(H.filter(x => x !== cmMine()));
      else if (/\b(?:left|right|high|low|top|bottom)\b/.test(t)) { const s = /left|low|bottom/.test(t) ? -1 : 1, ax = /left|right/.test(t) ? 'x' : 'y'; L = near(H.filter(x => _cm1.copy(x.obj.position).sub(S.pos).applyQuaternion(_cmq.copy(S.q).invert())[ax] * s > 0)); }
      if (L) return L; }
    return f(p); }; }

// ----- orders that act at once -----
Object.assign(PW_ACK, { guard_cargo: ['Two, on the cargo thieves.', 'Two, going for the hauler.'], split: ['Two, splitting. You take yours, I take mine.', 'Two, kibalti. Taking the other one.'], break_away: ['Two, breaking!', 'Two, breaking hard!'],
  tight: ['Two, holding fire. On your wing.', 'Two, weapons tight.'], defend: ['Two, I see him. Coming in on {t}!', 'Hang on, One. I am on {t}.', 'Two, taking {t} off you.'], back: ['Two, you are clear. Back on your wing.', 'Two, rejoining. You are clean.'] });
const CM_FIGHT = /^(?:cover|engage|free|missile|guard_cargo|split)$/, CM_SIDE = /^(?:ack|status|report|missile|guns_only|missiles_free|rad_in|rad_out|emcon_on|emcon_off|break_away|pend)$/;
{ const f = pwOrder; pwOrder = function (o, tp, quiet) {
    if (CM_FIGHT.test(o)) PW.tight = false; if (!CM_SIDE.test(o)) { PW.focus = null; PW.def = null; }
    if (o === 'report') { if (!pwUp()) return false; const t = cmReport(); log('WINGMAN report: ' + t); if (!quiet) aiLine('wing', t, true); return true; }
    if (o === 'tight') { const ok = f('join', '', true); if (ok) { PW.tight = true; log('WINGMAN: weapons tight, he will not defend you on his own'); if (!quiet) pwSay('tight'); } return ok; }
    if (o === 'break_away') { if (!pwUp()) return false; const s = /left/.test(tp) ? -1 : /right/.test(tp) ? 1 : Math.random() < 0.5 ? -1 : 1; PW.brk = { end: clockT + 3, dir: new THREE.Vector3(s, 0.35, -0.25).normalize().applyQuaternion(PW.e.obj.quaternion) }; PW.locked = false; log('WINGMAN order: break ' + (s < 0 ? 'left' : 'right')); if (!quiet) pwSay('break_away'); return true; }
    if (o === 'guard_cargo' || o === 'split') { if (!pwUp()) return f('cover', '', quiet); if (!cmFoes().length) { if (!quiet) pwSay('none'); return false; } const ok = f('free', '', true); if (ok) { PW.focus = o === 'split' ? 'split' : 'cargo'; log('WINGMAN: hunting ' + (o === 'split' ? 'raiders you are not on' : 'the raiders at the hauler')); if (!quiet) pwSay(o); } return ok; }
    return f(o, tp, quiet); }; }
const CM_FAST = [[/^(?:get|knock|shake|take|clear|pull) (?:this|that|him|them|these|those|it)(?: (?:guy|guys|one|raider|raiders|bandit|bandits))? off(?: of)?(?: me| my (?:tail|six|back))?$|^(?:defend|protect|save|cover) (?:me|my (?:six|tail|back))$|^(?:i need (?:some )?help|help|i am (?:hit|in trouble)|they are on me|he is on (?:me|my tail|my six))$/, 'cover'],
  [/^break(?: away)?(?: (?:hard ))?(?: ?(left|right))?(?: now)?$|^evade$/, 'break_away'], [/^(?:weapons (?:hold|tight)|hold (?:your )?fire|cease fire|stop (?:shooting|firing|attacking)|do not (?:shoot|fire|engage))$/, 'tight'],
  [/^(?:cover|protect|guard|defend|save|help|go (?:to|help)) (?:the )?(?:hauler|freighter|cargo(?: ship)?|zevulun)\b|^(?:stop|get|kill|chase|catch|engage|take|attack) (?:the )?(?:runners?|thief|thieves|cargo thieves|raiders? (?:on|at) the hauler)\b|^(?:get|stop|kill|engage) the one (?:with|carrying) (?:the |a )?(?:cargo|pod)|^save the (?:cargo|pods?)/, 'guard_cargo'],
  [/^(?:split(?: up)?|split (?:them|targets)|pick your own(?: target)?|take (?:the )?(?:others?|other ones?|rest)|you take the (?:others?|other one|rest)|press(?: the)? attack|go get (?:them|one))$/, 'split'],
  [/^(?:what do you (?:see|have)|what is (?:out )?there|how many(?: are there| raiders| bandits| hostiles)?|where are (?:they|the (?:raiders?|bandits?|hostiles?))|where is (?:the raid|he|the hauler)|picture|give me (?:a |the )?picture|sitrep|situation(?: report)?|report (?:contacts|threats|hostiles)|any(?: (?:hostiles|raiders|bandits|contacts|threats))|talk to me)$/, 'report'],
  [/^(?:how many missiles(?: do you have| have you got)?(?: left)?|(?:what is your )?(?:fuel|weapons?|ammo|missile|hull)(?: state| status)?|are you (?:hit|damaged|ok|okay|all right|alright))$/, 'status'], [/^(?:stop jamming|jammer off|music off|regroup|follow me|with me|stay with me|on my wing|back to me|abort|never mind|cancel(?: that| my last)?|forget it|belay that)$/, 'join'],
  [/^(?:go cold|radar silent|go silent|silent running|emcon)$/, 'emcon_on'], [/^(?:anchor(?: here)?|orbit(?: here| this point)|circle here)$/, 'hold']];
{ const f = pwFast; pwFast = function (t, addressed) { if (addressed && t && !PW_REMARK.test(t)) { for (const [re, o] of CM_FAST) { const m = t.match(re); if (m && (o !== 'guard_cargo' || cmFoes().length)) return { o, tp: m[1] || '' }; }
      // moves relative to where he already flies
      const W = PW.slot || AI_TAC.wing, d = Math.hypot(W.right, W.back, W.up), b = (Math.atan2(W.right, -W.back) * 180 / Math.PI + 360) % 360, up = Math.abs(W.up) > 20 ? W.up : 0, st = (B, D, H) => ({ o: 'station', tp: pwMakeSlot(B, D, H) }); let m;
      if (/^(?:switch|change|swap) sides?$|^(?:cross|go|move) (?:over|across)(?: to the other side)?$|^other (?:side|wing)$/.test(t)) return st(360 - b, d, up);
      if ((m = t.match(/^(?:cross(?: over)?|move|go|slide|come)(?: over)? to (?:the |my )?(left|right|port|starboard)(?: side| wing)?$/))) return st(/left|port/.test(m[1]) ? 270 - (b > 100 && b < 260 ? 45 : 0) : 90 + (b > 100 && b < 260 ? 45 : 0), d, up);
      if ((m = t.match(/^(?:fall|drop|move|slide) back(?: (?:by )?(\d+)(?: ?(?:m|meters?|metres?))?)?$/))) return st(180, Math.max(d, 60) + (+m[1] || 100), up);
      if ((m = t.match(/^(?:go|move|stay|stack|get) (high|low|up|down|higher|lower)(?: (\d+)(?: ?(?:m|meters?|metres?))?)?$/))) return st(b, d, (/high|up/.test(m[1]) ? 1 : -1) * (+m[2] || Math.max(40, d * 0.3)));
      if (/^(?:lead the way|go on ahead|go ahead of me|take point|get in front)$/.test(t)) return st(0, 300, 0); if (/^(?:scout|sweep|look|check) (?:up )?ahead(?: of me)?$/.test(t)) return st(0, 4000, 0);
      if ((m = t.match(/^(?:you|two) (?:take|get|have|engage) (.+)$/))) return { o: 'engage', tp: m[1] }; }
    return f(t, addressed); }; }
// what he sees, in one breath
function cmReport() { const H = cmFoes().filter(x => x.st !== 'flee' || x.cargo).sort((a, b) => a.obj.position.distanceTo(S.pos) - b.obj.position.distanceTo(S.pos)), near = H.filter(x => x.obj.position.distanceTo(S.pos) < 60000); if (!near.length) return 'Two, scope is clear.';
  const x = near[0], on = near.filter(y => y.tgt && y.tgt.isPlayer).length, car = near.filter(y => y.cargo).length, grab = near.filter(y => y.job === 'grab' && !y.cargo).length;
  return 'Two. ' + clS(near.length, 'raider').replace(/^./, c => c.toUpperCase()) + ', nearest ' + cmClock(x.obj.position) + ', ' + cmKm(x.obj.position.distanceTo(S.pos)) + '.' + (on ? ' ' + cmNum(on).replace(/^./, c => c.toUpperCase()) + ' on you.' : '') + (car ? ' ' + cmNum(car).replace(/^./, c => c.toUpperCase()) + ' running with cargo.' : grab ? ' ' + cmNum(grab).replace(/^./, c => c.toUpperCase()) + ' at the hauler.' : ''); }

// ----- he flies his own fight -----
function cmPick(e) { const P = e.obj.position, mine = cmMine(), cur = e.tgt && !e.tgt.dead && !e.tgt.gone && e.tgt.fac === 'mid' ? e.tgt : null; let best = null, bd = 1e12;
  for (const x of cmFoes()) { let d = x.obj.position.distanceTo(P); if (x === mine) d += CM.avoid; if (x.st === 'flee' && !x.cargo) d += 15000; if (PW.focus === 'cargo') { if (x.cargo) d -= 30000; else if (x.job === 'grab') d -= 15000; } else if (x.cargo) d -= 3000; if (x.tgt && x.tgt.isPlayer) d -= 2000; if (x === cur) d -= 1500; if (d < bd) { bd = d; best = x; } } return best; }
function cmMissile(e) { const T = e.tgt; if (!T || T.fac !== 'mid' || T.dead || T.gone || PW.gunsOnly || !(PW.msl > 0) || clockT < (PW.mslNext || 0) || T.drone || (typeof TAC !== 'undefined' && T.tac)) return; const to = _cm1.copy(T.obj.position).sub(e.obj.position), d = to.length(); if (d < CM.mslMin || d > CM.mslMax) return;
  if (to.divideScalar(d).angleTo(_cm2.set(0, 0, -1).applyQuaternion(e.obj.quaternion)) > CM.mslNose || homers.some(h => h.tgt === T || (h.tgt && h.tgt.decoy))) return; PW.mslNext = clockT + CM.mslEvery; const was = PW.tgt; PW.tgt = T; try { if (pwOrder('missile', '')) CM.n.msl++; } finally { PW.tgt = was; } if (!PW.msl) setTimeout(() => cmCall('winch', 'Two, that was my last missile. Guns only.', 60), 2500); }
{ const f = pwFly; pwFly = function (e, dt) { if (PW.brk) { if (clockT < PW.brk.end) { e.calm = false; flyFighter(e, dt, PW.brk.dir, FIGHTER.max); fighterAvoid(e, dt); return true; } PW.brk = null; }
    if (S.docked || S.dead) { PW.def = null; return f(e, dt); }
    // you are being hit while he sits on your wing: he goes for whoever is doing it, then comes back
    if (PW.order === 'join' && !PW.anchor && !PW.route && !PW.tight && !PW.inbound) { const D = PW.def;
      if (!D && clockT - S.hurtT < CM.hurtS && clockT > (PW.defNext || 0)) { const x = cmFoes().filter(y => y.st !== 'flee' && y.tgt && y.tgt.isPlayer && y.obj.position.distanceTo(S.pos) < CM.defR).sort((a, b) => a.obj.position.distanceTo(S.pos) - b.obj.position.distanceTo(S.pos))[0]; if (x) { PW.def = { x, end: clockT + CM.defS }; PW.locked = false; CM.n.def++; log('WINGMAN: defending you from ' + pwName(x)); if (clockT - (CM.said.def ?? -99) > 20) { CM.said.def = clockT; pwSay('defend', pwName(x)); } } }
      if (PW.def) { const d = PW.def; if (clockT - S.hurtT < 1) d.end = clockT + CM.defS; if (d.x.dead || d.x.gone || d.x.st === 'flee' || clockT > d.end || e.obj.position.distanceTo(S.pos) > CM.defR * 1.6) { PW.def = null; PW.defNext = clockT + 3; e.tgt = null; e.st = 'patrol'; if (clockT - (CM.said.back ?? -99) > 20) { CM.said.back = clockT; pwSay('back'); } }
        else { e.tgt = d.x; if (e.st === 'patrol') e.st = 'attack'; e.t = 0; cmMissile(e); return false; } } }
    if (PW.order === 'free') { const x = cmPick(e); if (x) { const d = _cm1.copy(x.obj.position).sub(e.obj.position), L = d.length(); e.tgt = x; if (L > CM.far) { e.st = 'patrol'; e.calm = true; e.calmRate = 0.9; flyFighter(e, dt, d.divideScalar(L).clone(), AI_TAC.wing.maxSpd); fighterAvoid(e, dt); return true; } if (e.st === 'patrol') e.st = 'attack'; e.t = 0; cmMissile(e); return false; }
      if (PW.focus) { PW.focus = null; log('WINGMAN: no raiders left, rejoining'); PW.order = 'join'; pwSay('back'); } }
    const r = f(e, dt); if (!r && (PW.order === 'engage' || PW.order === 'cover')) cmMissile(e); return r; }; }

// ----- he speaks first -----
function cmCall(key, text, every) { if (!pwUp() || clockT - (CM.said[key] ?? -999) < every) return false; if (key !== 'tail' && (clockT - CM.sayT < CM.gap || radioQ.length > 2 || AI.talkBusy)) return false; CM.said[key] = CM.sayT = clockT; CM.n.call++; log('WINGMAN calls: ' + text); aiLine('wing', text, key === 'tail'); return true; }
let cmT = 0; function cmWatch(dt) { if ((cmT -= dt) > 0) return; cmT = 0.5; if (!pwUp() || S.docked || S.dead || PW.inbound) return; const H = cmFoes(), e = PW.e;
  const tail = H.find(x => x.tgt && x.tgt.isPlayer && x.st !== 'flee' && x.obj.position.distanceTo(S.pos) < CM.tailR && cmBehind(x.obj.position)); if (tail && cmCall('tail', 'One, break! Raider on your six, ' + cmKm(tail.obj.position.distanceTo(S.pos)) + '.', 25)) return;
  if (raid.active && raid.plan && CM.raidT !== raid.t0 && clockT - raid.t0 > 6) { const d = raid.plan.site.distanceTo(S.pos); CM.raidT = raid.t0; if (d < 60000 && cmCall('raid', 'Two. ' + clS(raid.plan.n, 'raider').replace(/^./, c => c.toUpperCase()) + ' off gate ' + CL_NUM[raid.plan.k] + ', ' + cmClock(raid.plan.site) + ', ' + cmKm(d) + '. Your lead, One.', 30)) return; }
  const run = H.find(x => x.cargo && x.obj.position.distanceTo(S.pos) < 20000); if (run && cmCall('run', 'Runner with a cargo pod, ' + cmClock(run.obj.position) + ', ' + cmKm(run.obj.position.distanceTo(S.pos)) + '.', 40)) return;
  if (H.length && S.armor < 0.4 && cmCall('you', 'One, you are trailing smoke. Break off and I will cover you.', 90)) return;
  const h = e.hl / e.hlMax; if (h < 0.5 && !CM.hullSaid) { if (cmCall('hull', 'Two is hit. Hull ' + Math.round(h * 10) * 10 + ' percent. Still with you.', 60)) CM.hullSaid = true; } else if (h > 0.9) CM.hullSaid = false; }
{ const f = updateRaid; updateRaid = function (dt) { f.apply(this, arguments); if (!paused && !SHOT) guard('wingman calls', cmWatch, dt); }; }

// ----- what every AI voice knows -----
// The picture held no sign of the fight, so an answer could miss a kill made ten seconds before. These lines go to Shofar Two, the ships and both controllers.
const CM_EV = /^(?:RAID: |MISSILE: |WINGMAN order: |WINGMAN: (?:defending|Shofar Two shot)|missile (?:hit|fired|missed|took)|missile kill|gun kill|YOU: |CREDITS: \+)/, CM_NOW = /^(?:RAID: |missile kill|gun kill|YOU: |WINGMAN: Shofar Two shot)/;
{ const f = log; log = function (m) { const s = String(m); if (CM_EV.test(s)) { CM.ev.push([clockT, s.replace(/; balance.*/, '').slice(0, 130)]); if (CM.ev.length > 8) CM.ev.shift(); if (CM_NOW.test(s) && PW.plan) PW.plan.t = Math.min(PW.plan.t, 0.5); }   /* a standing order is looked at again at once */
    if (m === 'session ended' || /^flight ended from the cockpit/.test(s)) f('WINGMAN TALLY: defended you ' + CM.n.def + ' times, ' + CM.n.msl + ' missiles on his own, ' + CM.n.call + ' calls, ' + CM.n.btn + ' button orders'); return f(m); }; }
{ const f = aiState; aiState = function () { const t = (g, d = '') => { try { return g(); } catch (e) { return d; } }; return f() +
    '\nPlayer in the fight: ' + t(() => 'shield ' + Math.round(S.shield * 100) + '%, armour ' + Math.round(S.armor * 100) + '%, ' + (S.msl ?? 0) + ' missiles, ' + (cmMine() ? 'attacking ' + pwName(cmMine()) : 'no hostile targeted') + ', ' + cmFoes().filter(x => x.tgt && x.tgt.isPlayer).length + ' raiders after him' + (clockT - S.hurtT < 6 ? ', being hit now' : ''), '?') +
    (CM.ev.length ? '\nLast events: ' + CM.ev.map(([a, s]) => Math.round(clockT - a) + ' s ago ' + s).join(' | ') : ''); }; }

// ----- 5. cockpit voice -----
function cmVector(name) { const n = String(name).replace(/^the /, ''); let P = null, label = ''; if (/^(?:raid|raiders?|fight|hostiles?)$/.test(n)) { if (raid.active && raid.plan) { P = () => (clHeld() ? clHeld().pos : raid.plan ? raid.plan.site : S.pos); label = 'RAID'; } else { say('No raid on'); return; } }
  else if (/^(?:hauler|freighter|cargo ship)$/.test(n) && clHeld()) { const F = clHeld(); P = () => F.pos; label = 'ZEVULUN ' + F.num; }
  else if (/^(?:ew range|range setter)$/.test(n)) { navRange(); return; }
  else { const c = pwPlace(pwShipFix(n)); if (c) { const o = c.obj; P = () => pwWP(o, _cm2).clone(); label = c.name.toUpperCase(); } }
  if (!P) { say('Nothing called ' + n + ' to steer to'); return; } navSet(label, P, 1500); say('Vector to ' + label + ', ' + cmKm(P().distanceTo(S.pos))); }
function cmTargetFoe(p, how) { const e = pwTarget(p); if (!e || !e.contact) { say('No ' + how + ' in sight'); return; } listSelect(e.contact, true); }
function cmZoom(d) { const i = clamp(radarZ.i + d, 0, RSTEPS.length - 1); radarZ.mode = 'fixed'; radarZ.i = i; say('Radar range: ' + RSTEPS[i] / 1000 + ' km'); }
function cmStatus() { say('Shield ' + Math.round(S.shield * 100) + '%. Armour ' + Math.round(S.armor * 100) + '%. Missiles ' + (S.msl ?? 0) + '. Boost ' + Math.round(S.boost * 100) + '%. ' + SALV.cr + ' credits.'); msgT = Math.max(msgT, 7); }
VC_CMDS.push(['LIST', 'next target / previous target', /^(next|previous|other|another) (?:target|hostile|raider|bandit|enemy)$|^(?:target|track|select) (?:the )?(next|previous|other) (?:one|target|hostile|raider|bandit|enemy)$/, m => nextHostile((m[1] || m[2]) === 'previous' ? -1 : 1)],
  ['LIST', 'target the raider on me / the runner', /^(?:target|track|select|find|lock|show me) (?:the )?(?:(?:raider|bandit|hostile|one|guy) )?(on me|on my tail|on my six|behind me|attacking me|shooting me|shooting at me|runner|with the cargo|with the pod|carrying the pod|at the hauler|on the left|on the right)$/, m => cmTargetFoe(m[1], 'raider like that')],
  ['LIST', 'target the leader', /^(?:target|track|select|lock) (?:the )?(?:lead|leader|lead raider)$/, () => cmTargetFoe('lead', 'raider')],
  ['LIST', 'target the hauler', /^(?:target|track|select|find) (?:the )?(?:hauler|freighter|cargo ship)$/, () => { const F = clHeld() || freighters.find(x => x.obj.visible), c = F && CONTACTS.find(x => x.F === F); if (c) listSelect(c, true); else say('No hauler in sight'); }],
  ['DISPLAYS', 'zoom in / zoom out (radar)', /^(?:radar )?zoom (?:the )?(?:radar )?(in|out)(?: (?:the )?radar| on (?:the )?radar)?$/, m => cmZoom(m[1] === 'in' ? -1 : 1)],
  ['DISPLAYS', 'status report (shield, armour, missiles)', /^(?:status|status report|damage report|ship status|damage|how am i doing|how many missiles(?: do i have)?(?: left)?|(?:what is |what s )?my (?:shield|shields|armor|armour|hull|status|boost)|shields?|missiles?)$/, () => cmStatus()],
  ['FLIGHT', 'where is the raid', /^where(?: is| s)? (?:the )?(?:raid|raiders?|fight|hostiles?|bandits?)$|^where are (?:the )?(?:raiders?|bandits?|hostiles?)$/, () => { const x = pwTarget('near'); if (x) say('Nearest raider: ' + cmClock(x.obj.position) + ', ' + cmKm(x.obj.position.distanceTo(S.pos))); else say('No raid on'); }],
  ['FLIGHT', 'vector to the raid / any ship / gate N', /^(?:vector|steer|navigate|take me|set (?:a )?course|course|mark|give me (?:a )?vector)(?: me)?(?: to| for)? (?:the )?(.+)$/, m => cmVector(m[1])],
  ['LIST', 'distance to target', /^(?:distance|range|how far)(?: is it)?(?: to)? (?:my |the )?target$/, () => { if (!target) { say('No target'); return; } const P = pwWP(target.obj, new THREE.Vector3()); say(known(target).name + ': ' + cmClock(P) + ', ' + cmKm(P.distanceTo(S.pos))); }],
  ['FLIGHT', 'cancel vector', /^(?:cancel|clear|drop|stop) (?:the )?(?:vector|course|navigation|marker)$/, () => navCancel()], ['FLIGHT', 'match speed', /^match (?:its |his |target )?speed$/, () => { if (S.match) say('Intercept on'); else toggleMatch(); }],
  ['EW', 'jam everything', /^jam (?:everything|everyone|all|them all|all bands)$/, () => ewSet('barrage', null, 'voice')], ['EW', 'stop jamming', /^(?:stop|cease|quit) jam(?:ming|mer)?$/, () => ewSet('off', null, 'voice')], ['LIST', 'show everything', /^show (?:everything|everyone|me everything)$/, () => listAct({ tab: 0 })],
  ['COMMS', 'request landing at Shilo / Yehoshua', /^request(?:ing)? (?:a )?(?:landing|docking|clearance)(?: clearance)? (?:at|on|to|with) (shilo|yehoshua)$/, m => { const c = m[1] === 'shilo' ? CONTACTS.find(x => x.obj === station) : CONTACTS.find(x => x.obj === yehoshua); listSelect(c, true); vgComm('docking'); }],
  ['COMMS', 'say again (last radio call)', /^(?:say again|say that again|what did (?:he|they|she) say|repeat (?:that|the last (?:call|message)|last (?:call|message)))$/, () => { const l = CM.last; if (l) { radioQ.unshift(Object.assign({}, l)); say(l.who + ': ' + l.text); } else say('No radio call to repeat'); }]);
{ const f = aiLine; aiLine = function (voice, text) { const r = f.apply(this, arguments); if (text) CM.last = { voice, who: AI_SPK[voice] || voice, text: String(text), tts: true }; return r; }; }
{ const f = radioId; radioId = function (id) { const L = LINES[id]; if (L) CM.last = { id, voice: L.v, who: L.who, text: L.t }; return f.apply(this, arguments); }; }

// ----- 6. buttons -----
// the next hostile on your sensors: the one nearest your nose first, then outward; the ring starts again after 4 s or at the end
const NH = { t: -99, seen: [] };
function nextHostile(dir) { let rows = []; try { rows = tracks().filter(r => r.grp === 1).map(r => r.c); } catch (e) {} if (!rows.length) { say('No hostiles on your sensors'); sound.cue('vcmiss'); return; }
  const fwd = _cm2.set(0, 0, -1).applyQuaternion(S.q).clone(), off = c => worldPos(c.obj, new THREE.Vector3()).sub(craft.position).normalize().angleTo(fwd); rows.sort((a, b) => off(a) - off(b));
  if (clockT - NH.t > 4) NH.seen = target && rows.includes(target) ? [target] : []; NH.t = clockT; let c;
  if (dir < 0 && NH.seen.length > 1) { NH.seen.pop(); c = NH.seen[NH.seen.length - 1]; if (!rows.includes(c)) c = rows[0]; } else { c = rows.find(x => !NH.seen.includes(x)); if (!c) { NH.seen = []; c = rows[0]; } NH.seen.push(c); } if (c === target) { say('Only one hostile: ' + known(c).name); return; } listSelect(c, true); }
// one button for Shofar Two: attack what you have targeted, else cover you, else come back; not up yet, it calls him
function twoButton(how) { if (typeof TOUR !== 'undefined' && TOUR.run) return; if (S.dead || paused) return; CM.n.btn++; let o; const mine = cmMine(); if (!pwUp()) o = 'join'; else if (PW.order === 'cover') o = 'join'; else if (mine && !(PW.order === 'engage' && PW.tgt === mine)) o = 'engage'; else if (cmFoes().some(x => x.obj.position.distanceTo(S.pos) < 15000) ) o = 'cover'; else o = 'join';
  log('WINGMAN button (' + how + '): ' + o); say('Shofar Two: ' + { join: 'on my wing', engage: 'attack my target', cover: 'cover me' }[o]); sound.cue('squelchOn'); pwOrder(o, o === 'engage' ? 'my target' : ''); }
addEventListener('keydown', e => { if (e.repeat || paused || (typeof comm !== 'undefined' && comm.open) || (typeof KB !== 'undefined' && KB.on)) return; if (e.code === 'Digit0') twoButton('0 key'); if (e.code === 'Period') nextHostile(1); if (e.code === 'Comma') nextHostile(-1); });
GUIDE.push(['Next hostile', '. (comma goes back)', '', 'Tap A, hand off the panels'], ['Shofar Two', '0', 'Click left stick', 'Tap B: attack my target, cover me, rejoin']); GUIDE_PAGES[1][1].splice(4, 0, 'Next hostile', 'Shofar Two');
if (Q.has('debug')) window.__cm = { CM, cmReport, cmClock, nextHostile, twoButton, cmPick };
