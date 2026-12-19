// ===== CA: TIME COMPRESSION (Tov, BZ flight 17 Dec: "is there a way to speed up time?", "I want the next build to have the time compression capability, maybe a button on the panel") =====
// TIME on the dash strip (or the = key, or "Computer, time compression") steps 1x, 2x, 4x, 8x and back to 1x. The world's clock, every ship, the orbits and your own
// travel run that much faster; your stick, the ship's turning, heat and the radio stay in real time, so the ship handles the same. It drops back to 1x by itself
// when something needs you: a hull or ship within TMC.hull m, a raider within TMC.foe m, the moon's surface within TMC.moon m, ring rocks, a missile or guns warning,
// docking, a lane, the tutorial. While it runs the live AI writes no chatter and no raid plans (their clocks would run 8 times as fast and so would the bill).
const TMC = { f: 1, steps: [1, 2, 4, 8], hull: 5000, foe: 40000, foeNear: 15000, moon: 12000, t: 0, used: 0 };
function tmcBlock() { if (S.docked || S.dead) return 'docked'; if (S.lane) return 'in a lane'; if (typeof gunDocking === 'function' && gunDocking()) return 'docking';
  if (typeof TUT !== 'undefined' && TUT.on) return 'the tutorial is running'; if (RWR.lvl >= 2) return 'weapons warning'; if (RING.n > 0 && Math.abs(RING.h) < RING.H + 500) return 'ring rocks';
  if (ORB.moonD < TMC.moon && !gravStable()) return 'the moon is ' + Math.round(ORB.moonD / 1000) + ' km below';
  if (dpClear(true) < TMC.hull)   /* CK (CJ flight: refused 20 times for "a hull within 5 km" with the nearest ship 98 km off: Shofar Two on your wing counted as a hull) */ return 'a hull within ' + TMC.hull / 1000 + ' km';
  for (const c of CONTACTS) { const o = c.obj; if (!o || o.parent !== world || !o.visible || o === gidon) continue; const e = c.ent || o.userData.ent, d = o.position.distanceTo(S.pos); if (d < TMC.hull && !(e && e.pw)) return (c.name || 'a ship') + ' within ' + TMC.hull / 1000 + ' km'; if (e && e.fac === 'mid' && !e.dead && !e.gone) { const hunt = e.tgt && e.tgt.isPlayer; if (d < TMC.foeNear || (hunt && d < TMC.foe)) return (c.name || 'a raider') + ' at ' + Math.round(d / 1000) + ' km' + (hunt ? ', hunting you' : ''); } }   /* CB: a raider blocks only inside 15 km, or inside 40 km while it hunts you, and the message names it */
  return ''; }
function tmcSet(f, how) { const why = f > 1 ? tmcBlock() : ''; if (why) { const k = why.replace(/\d+/g, ''); if (TMC.saidWhy !== k || clockT - (TMC.saidT ?? -99) > 30) { TMC.saidWhy = k; TMC.saidT = clockT; say('Time compression unavailable: ' + why); } log('TIME: refused (' + why + ')'); sound.cue('thunk'); return false; }
  if (f === TMC.f) return true; TMC.f = f; log('TIME: ' + f + 'x (' + how + ')' + (f > 1 ? ', ' + Math.round(S.vel.length()) + ' m/s' : ', ' + Math.round(TMC.used) + ' s of flight saved so far')); say(f > 1 ? 'Time compression ' + f + ' times' : 'Time compression off'); sound.cue(f > 1 ? 'lock' : 'thunk'); if (typeof fnDraw === 'function') { fnKey = ''; fnDraw(); } return true; }
function tmcCycle(how = 'switch') { const i = TMC.steps.indexOf(TMC.f); return tmcSet(TMC.steps[(i + 1) % TMC.steps.length], how); }
// called once a frame by the main loop: the factor for this frame, back to 1 when something needs the pilot
function tmcFactor(dt) { if (TMC.f === 1) return 1; if ((TMC.t -= dt) < 0) { TMC.t = 0.5; const why = tmcBlock(); if (why) { TMC.f = 1; log('TIME: back to 1x (' + why + ')'); say('Time compression off: ' + why); sound.cue('thunk'); fnKey = ''; fnDraw(); return 1; } } TMC.used += dt * (TMC.f - 1); return TMC.f; }
FN.push(['TIME', () => tmcCycle(), () => TMC.f > 1, () => 'TIME ' + TMC.f + 'x']); fnKey = ''; fnDraw();
addEventListener('keydown', e => { if (!e.repeat && e.code === 'Equal' && !paused && !(typeof comm !== 'undefined' && comm.open)) tmcCycle('key'); });
VC_CMDS.push(['FLIGHT', 'time compression (2, 4 or 8 times) / normal time', /^(?:time compression|compress time|speed up time|time warp|faster time)(?: on| up)?$/, () => tmcCycle('voice')],
  ['FLIGHT', 'time compression N times', /^(?:time compression|time|compress time|time warp)(?: to| times| by| at)? ?(two|four|eight|2|4|8)(?: times| x)?$/, m => tmcSet({ two: 2, four: 4, eight: 8 }[m[1]] || +m[1], 'voice')],
  ['FLIGHT', 'normal time', /^(?:normal time|real time|time compression off|stop time compression|end time compression|time normal|slow time)$/, () => tmcSet(1, 'voice')]);
if (Q.has('debug')) window.__tmc = TMC;
