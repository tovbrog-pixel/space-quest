// ===== CC: SHIELDS AGAINST ENERGY, ARMOUR AGAINST PROJECTILES (Tov's combat idea of 11 Dec, into CC on 17 Dec: "Let's put all in CC") =====
// "Shields mostly stop energy weapons; armour stops shrapnel and projectiles. Heavy simultaneous shield hits briefly weaken other power systems (radar, jamming, comms)."
// Every weapon now has a class. ENERGY: your guns, raider lasers, the twin beam turrets. KINETIC: tracers, main-battery shells, point defence, and the fragments of
// every missile and torpedo. Collisions and terrain strikes keep the old rule (shield first, then hull).
// - ENERGY meets the shield first and is soaked up whole while any shield is left; what is left over reaches the hull at ARM.enHull:
//   the armour soaks a quarter of an energy shot that gets through (Tov, 17 Dec: "armor can absorb energy shots").
// - KINETIC mostly passes the shield: the shield stops ARM.kiShield of it (Tov, 17 Dec: shields "steal energy" from projectiles and slow them), and the armour takes the rest at ARM.kiHull.
// So guns strip a shield, and a missile reaches the hull whether the shield is up or down. One missile still kills a light raider; a shielded target dies to
// fewer gun hits after a missile than before it. The same rules apply to you: raider lasers load your shield, tracers and missile fragments chew the armour through it.
// SURGE: a shield that soaks up more than ARM.surge of its capacity inside about ARM.win seconds surges for ARM.dur seconds. On your ship the radar reaches half as far,
// the jammer's burn-through distances double, and the radio fills with static. On an enemy, its search radar reaches half as far.
// First-pass numbers, all in ARM. ?oldarmour restores the old rule. Log lines start "SHIELD"; the flight ends with an "ARMOUR:" tally.
// CC, later the same night (Tov, 17 Dec, on how other games do it: he liked two separate layers, each with its own resistances to four damage types, and each
// repaired its own way; mechanics only). FOUR TYPES: energy 'en', kinetic 'ki', explosive 'ex' (missile and torpedo warheads), thermal 'th' (reactor vents, burning wrecks).
// For each type: ARM.catch is the share of a hit the shield intercepts, ARM.shRes the share of that the shield shrugs off for free, ARM.arRes the share of what
// reaches the hull that the armour shrugs off. The shield is weakest to energy and best against explosions; the armour is the other way round.
// One all-round shield and one all-round armour: a fighter is too small for facings (Tov: "shields are 360 and armor's 360").
// REPAIR: the shield recharges by itself in flight; armour comes back only at a base, for credits (12_zzzzzzzzzzzmini.js).
const ARM = { on: !Q.has('oldarmour'), kiShield: 0.2, kiHull: 0.7, enHull: 0.75, catch: { en: 1, th: 0.7, ex: 0.35, ki: 0.2 }, shRes: { en: 0, th: 0.2, ex: 0.5, ki: 0.4 }, arRes: { en: 0.25, th: 0.4, ex: 0.1, ki: 0.3 }, names: { en: 'energy', ki: 'kinetic', ex: 'explosive', th: 'thermal' }, win: 1.5, surge: 0.3, dur: 6, rdr: 0.5, burn: 2, hiss: 0.09, crackle: 2.4,
  tally: { en: { n: 0, sh: 0, hl: 0 }, ki: { n: 0, sh: 0, hl: 0 }, ex: { n: 0, sh: 0, hl: 0 }, th: { n: 0, sh: 0, hl: 0 }, out: { en: 0, ki: 0, ex: 0, th: 0 }, surges: 0, foeSurges: 0 }, base: null, live: false };
let hurtCls = 'ram';   /* what the next hurt() or playerHurt() is: 'en', 'ki', or 'ram' for a collision; set by the bolt and missile code round each call */
function armCls(kind) { return (BOLT[kind] && BOLT[kind].cls) || 'en'; }
// how a hit of this class divides: s is what the shield soaks up (and loses), h what the hull takes
function armSplit(sh, dmg, cls) { if (!ARM.on || cls === 'ram' || !cls) { const s = Math.min(sh, dmg); return { s, h: dmg - s }; }
  const c = ARM.catch[cls] ?? 1, k = 1 - (ARM.shRes[cls] ?? 0), s = Math.min(sh, dmg * c * k); return { s, h: (dmg - s / k) * (1 - (ARM.arRes[cls] ?? 0)) }; }
// who: an entity, or S for your own ship. s: shield points just soaked up; max: the shield's capacity
function armSurge(who, s, max) { if (!ARM.on || !(s > 0) || !(max > 0) || max > 1e6) return; who.sgA = (who.sgA || 0) * Math.exp(-(clockT - (who.sgT ?? clockT)) / ARM.win) + s; who.sgT = clockT;
  if (who.sgA < ARM.surge * max || clockT < (who.surgeT || 0)) return; who.surgeT = clockT + ARM.dur; who.sgA = 0;
  if (who === S) { ARM.tally.surges++; say('Shield surge. Radar, jammer and radio weak for ' + ARM.dur + ' seconds.'); sound.cue('diag'); log('SHIELD: surge on your ship, shield ' + Math.round(S.shield * 100) + '%: radar range halved, jammer burn-through doubled, radio static for ' + ARM.dur + ' s'); }
  else if (who.fac === 'mid') { ARM.tally.foeSurges++; const n = (who.contact && who.contact.name) || who.kind; log('SHIELD: surge on ' + n + ', shield ' + Math.round(100 * who.sh / who.shMax) + '%: its radar reaches half as far for ' + ARM.dur + ' s'); if (clockT - (ARM.sayT ?? -99) > 8) { ARM.sayT = clockT; say('Shield surge on ' + known(who.contact || { name: 'the target' }).name + ': its radar is weak'); } } }
function armSurged(who) { return ARM.on && (who.surgeT || 0) > clockT; }
{ const f = ewBurn; ewBurn = function (b) { const d = f(b); return armSurged(S) ? d * ARM.burn : d; }; }
{ const f = ewAspect; ewAspect = function (e) { const k = f(e); return armSurged(e) ? k * ARM.rdr : k; }; }
// once a frame: the surge on your own systems comes on and goes off
{ const f = updateRings; updateRings = function (dt) { guard('rings', f, dt); const on = armSurged(S); if (on === ARM.live) return; ARM.live = on;
    if (on) { ARM.base = { range: RDR_K.range, hiss: RADIO_FX.hiss, crackle: RADIO_FX.crackle }; RDR_K.range *= ARM.rdr; RADIO_FX.hiss = ARM.hiss; RADIO_FX.crackle = ARM.crackle; }
    else if (ARM.base) { RDR_K.range = ARM.base.range; RADIO_FX.hiss = ARM.base.hiss; RADIO_FX.crackle = ARM.base.crackle; ARM.base = null; if (!S.dead) { say('Shield steady. Radar, jammer and radio back.'); log('SHIELD: surge over'); } } }; }
// the status screen: a SURGE flag beside the shield bar while it lasts
{ const f = drawHud; drawHud = function () { guard('hud', f); if (!armSurged(S) || S.dead) return; const g = hudG; g.save(); g.textAlign = 'center'; g.font = '700 24px Oxanium, sans-serif'; g.fillStyle = (clockT * 3 % 1) < 0.6 ? '#ff6b5a' : '#7a2018';
    g.fillText('SHIELD SURGE  RADAR / JAM / RADIO WEAK  ' + Math.ceil(S.surgeT - clockT) + ' s', 512, 112);   /* CL: its own line above the missile warning; at 236 it printed over the target's name */ g.restore(); hudT.needsUpdate = true; }; }
{ const f = log; log = function (m) { if (m === 'session ended' || /^flight ended from the cockpit/.test(String(m))) { const T = ARM.tally, r = v => Math.round(v);
    f('ARMOUR: hits on you: ' + ['en', 'ki', 'ex', 'th'].map(k => ARM.names[k] + ' ' + T[k].n + ' (shield took ' + r(T[k].sh) + ', armour ' + r(T[k].hl) + ')').join(', ') + '; your hits: ' + ['en', 'ki', 'ex'].map(k => ARM.names[k] + ' ' + T.out[k]).join(', ') + '; shield surges: yours ' + T.surges + ', enemy ' + T.foeSurges); } return f(m); }; }
if (Q.has('debug')) window.__arm = { ARM, armSplit, set: c => { hurtCls = c; } };
