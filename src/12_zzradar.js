// ===== YOUR RADAR: PULSED OR DOPPLER (build BW, 14 Dec 2026) =====
// Tov asked on 14 Dec whether he should be able to switch his own radar between pulsed and Doppler, and said yes to the proposal:
// - PULSED: ranges every target, slow and parked ones included, but loses them against Yerushalayim's ground, the moon, the rings and the sun.
// - DOPPLER: sorts movers out of the ground return, so Yerushalayim barely hurts it, but drops anything whose speed along your line of sight is under
//   25 m/s (the notch), the same rule the raiders' Orev Doppler radars use on you. A raider that beams you, or sits still, fades to a quarter range.
// - Enemy receivers tell the two apart. A regular or veteran raider attacking you from beyond 6 km reads your mode: against Doppler it cranks onto
//   your beam for up to 20 s; against pulsed it slides across so Yerushalayim sits behind it as you see it, for up to 25 s. Then it presses in.
// The backdrop factors are BT's (EW_BG.rdr in 11_xewbg.js), read from your side: the ray runs from you through the target and on. First-pass numbers.
// Switch: the small PLS / DOP box on the RADAR tile (status screen), Shift+E, or voice "Computer, radar Doppler" / "radar pulsed" / "radar mode".
// The mode holds while the radar is passive and across restarts. Log lines start "RADAR". ?noew turns it off with the rest of EW.
const RDR = { mode: 'pulse', secs: { pulse: 0, doppler: 0 }, acc: 0, st: new Map(), h: new Map(), v: new Map(), c: new Map(), lost: { clutter: 0, notch: 0 }, sw: 0, crank: 0, dive: 0, sayT: -99 };
const RDR_K = { range: 40000, coast: 3, big: 2.5, notchFloor: 0.25, notchSpan: 20, inRing: 0.6, ringH: 500,
  tac: { xp: 0.5, near: 6000, crank: 20, dive: 25, closing: 18, giladMin: 8, diveMax: 70 } };
const RDR_NAME = { pulse: 'pulsed', doppler: 'Doppler' };
const _ru = new THREE.Vector3(), _rt = new THREE.Vector3(), _rp = new THREE.Vector3();
// the target's velocity in the fleet frame (the background a Doppler radar filters against): its own, or measured from its track
function rdrVel(c, tp) { const e = c.ent || c.obj.userData.ent; if (e && e.vel && !e.dead) return e.vel;
  let m = RDR.v.get(c); if (!m) { RDR.v.set(c, m = { p: tp.clone(), t: clockT, v: new THREE.Vector3() }); return m.v; }
  if (clockT - m.t > 0.25) { m.v.copy(tp).sub(m.p).divideScalar(clockT - m.t); m.p.copy(tp); m.t = clockT; } return m.v; }
// The share of your radar's range at which it holds this contact, with what cost it: { f, key (backdrop behind it), notch, vr }.
// rel: the contact relative to you; d: its distance.
function rdrFactor(c, rel, d) { const now = c && RDR.c.get(c); if (now && clockT - now.t < 0.2 && now.mode === RDR.mode) return now;
  const R = { f: 1, key: 'SPACE', notch: false, vr: 0, t: clockT, mode: RDR.mode }; if (c) RDR.c.set(c, R); if (!EW.on || d < 1) return R;
  const G = EW_BG.rdr, dop = RDR.mode === 'doppler', u = _ru.copy(rel).divideScalar(d), tp = _rt.copy(rel).add(S.pos), e = c && (c.ent || c.obj.userData.ent);
  let f = 1;
  if (EW_BG.on) { const tg = bgSphere(tp, u, PC, PR * 1.03), tm = bgSphere(tp, u, ORB.moon, MOON_R), tb = Math.min(tg, tm);
    const ax = ORB.axis, den = u.dot(ax); let dens = 0;
    if (Math.abs(den) > 1e-4) { const t = _rp.copy(PC).sub(tp).dot(ax) / den; if (t > 0 && t < tb) { dens = ringDens(_rp.copy(tp).addScaledVector(u, t).distanceTo(PC)); } }
    if (dens > 0.05) { R.key = 'RINGS'; f = 1 - G.ring * dens; }
    else if (tb < Infinity) { const gil = tg <= tm; R.key = gil ? 'YERUSHALAYIM' : 'MOON'; f = gil ? (dop ? G.groundDoppler : G.groundPulse) : (dop ? G.moonDoppler : G.moonPulse); }
    else if (u.angleTo(SUN) / D2R < G.sunDeg) { R.key = 'SUN'; f = G.sun; }
    // a target among the ring rocks hides in them; one near Shilo or Yehoshua hides in the busy band
    { const h = _rp.copy(tp).sub(PC).dot(ax); if (Math.abs(h) < RDR_K.ringH) { const rd = ringDens(_rp.copy(tp).sub(PC).addScaledVector(ax, -h).length()); if (rd > 0.05) { f *= 1 - RDR_K.inRing * rd; R.key += ' +ROCKS'; } } }
    if (tp.length() < EW_BG.homeR || tp.distanceTo(yehoshua.position) < EW_BG.homeR) { f *= G.home; R.key += ' +HOME'; } }
  if (dop) { R.vr = Math.abs(rdrVel(c, tp).dot(u)); const k = clamp((R.vr - EW_NOTCH) / RDR_K.notchSpan, 0, 1); if (k < 1) R.notch = true; f *= RDR_K.notchFloor + (1 - RDR_K.notchFloor) * k; }
  else if (c) rdrVel(c, tp);   /* keep the measured track warm, so a switch to Doppler reads a fresh speed */
  const small = e ? e.kind === 'fighter' || !!e.drone : c.kind === 'F'; R.f = Math.min(1, f * (small ? 1 : RDR_K.big)); return R; }
function rdrRange(c, rel, d) { return RDR_K.range * rdrFactor(c, rel, d).f; }
// Does your radar hold this contact? One it holds keeps it until it falls 15 % further out, and the track coasts for 3 s after that
// (a raider jinking through the notch edge would otherwise blink on and off several times a second).
function rdrHolds(c, rel, d) { const last = RDR.h.get(c), held = last != null && clockT - last < RDR_K.coast;
  if (d < rdrRange(c, rel, d) * (held ? 1.15 : 1)) { RDR.h.set(c, clockT); return true; } return held; }
// ----- the switch -----
function rdrSet(mode, why) { if (!mode) mode = RDR.mode === 'pulse' ? 'doppler' : 'pulse'; if (mode === RDR.mode) { say('Radar already ' + RDR_NAME[mode]); return; }
  RDR.mode = mode; RDR.sw++; RDR.c.clear(); RDR.h.clear(); sound.cue('radar'); TRK.t = -99;
  say('Radar mode: ' + RDR_NAME[mode] + (mode === 'doppler' ? '. Movers stand out of the ground; anything beaming you or sitting still fades.' : '. Ranges everything, but loses targets against Yerushalayim, the rings and the sun.') + (S.emcon ? ' Radar is passive.' : ''));
  log('RADAR mode: ' + RDR_NAME[mode] + (why ? ' (' + why + ')' : '') + ', radar ' + (S.emcon ? 'passive' : 'active')); }
addEventListener('keydown', e => { if (e.code !== 'KeyE' || !e.shiftKey) return; e.stopImmediatePropagation(); if (e.repeat || comm.open || (typeof KB !== 'undefined' && KB.on)) return; rdrSet(null, 'key'); }, true);   /* plain E still turns the radar on and off */
// ----- every quarter second: time in each mode, and hostiles that drop off or come back, with the reason -----
{ const f = ewUpdate; ewUpdate = function (dt) { guard('ew', f, dt); if (!EW.on || paused) return; if ((RDR.acc += dt) < 0.25) return; RDR.acc = 0;
    if (!S.emcon && !S.docked && !S.dead) RDR.secs[RDR.mode] += 0.25;
    for (const c of CONTACTS) { const e = c.ent; if (!e || e.fac !== 'mid' || e.dead || e.gone || !c.obj.visible) { RDR.st.delete(c); continue; }
      const rel = worldPos(c.obj, _rp).sub(craft.position), d = rel.length(); if (S.emcon || S.docked || d > RDR_K.range) { RDR.st.delete(c); continue; }
      const F = rdrFactor(c, rel, d), held = rdrHolds(c, rel, d), was = RDR.st.get(c); RDR.st.set(c, held); if (was === undefined || was === held) continue;
      const nm = c.name, why = F.notch && F.f < 0.9 ? 'Doppler notch, ' + Math.round(F.vr) + ' m/s along your line' : F.key.split(' ')[0] + ' clutter, ' + RDR_NAME[RDR.mode] + ' x' + F.f.toFixed(2);
      if (!held) { RDR.lost[F.notch && RDR.mode === 'doppler' ? 'notch' : 'clutter']++;
        log('RADAR: lost ' + nm + ' at ' + (d / 1000).toFixed(1) + ' km, ' + why + ' (' + RDR_NAME[RDR.mode] + ')');
        if (clockT - RDR.sayT > 6 && d < 30000) { RDR.sayT = clockT; say('Radar lost ' + nm + (F.notch && RDR.mode === 'doppler' ? ' in the notch' : ' against ' + F.key.split(' ')[0].toLowerCase() + ' clutter')); } }
      else log('RADAR: ' + nm + ' back at ' + (d / 1000).toFixed(1) + ' km (' + RDR_NAME[RDR.mode] + ', x' + F.f.toFixed(2) + ', ' + F.key + ')'); } }; }
// ----- raiders read your mode off their receivers -----
const _rk = new THREE.Vector3(), _rw = new THREE.Vector3(), _rg = new THREE.Vector3();
function rdrTac(e, want, spd) { if (!EW.on || e.fac !== 'mid' || e.kind !== 'fighter' || e.drone || e.dead || !e.tgt || !e.tgt.isPlayer || e.st !== 'attack' || S.emcon || S.dead || S.docked) return null;
  const P = e.obj.position, d = P.distanceTo(S.pos), T = RDR_K.tac; if (d < T.near || d > EW_HEAR.radar || raiderXp(e) < T.xp) return null;
  const done = e._rdrDone || (e._rdrDone = {}); if (done[RDR.mode]) return null;
  if (!e._rdrT || e._rdrT.mode !== RDR.mode) { e._rdrT = { mode: RDR.mode, t: clockT, said: false }; }
  const K = e._rdrT; if (clockT - K.t > (RDR.mode === 'doppler' ? T.crank : T.dive)) { done[RDR.mode] = true; log('EW: ' + e.contact.name + ' presses in at ' + (d / 1000).toFixed(1) + ' km'); return null; }
  const toYou = _rk.copy(S.pos).sub(P).divideScalar(d); let out = null, act = '';
  if (RDR.mode === 'doppler') {   /* crank: put you on its beam, closing slowly enough to sit in your notch */
    _rw.copy(want).addScaledVector(toYou, -want.dot(toYou)); if (_rw.lengthSq() < 1e-4) _rw.crossVectors(toYou, _rg.set(0, 1, 0)); _rw.normalize();
    const s = clamp(T.closing / Math.max(spd || 150, 60), 0, 0.5); out = _rw.multiplyScalar(Math.sqrt(1 - s * s)).addScaledVector(toYou, s).normalize().clone(); act = 'cranking onto your beam'; }
  else {   /* dive: slide across until Yerushalayim sits behind it as you see it */
    const pd = PC.distanceTo(S.pos), a = Math.asin(Math.min(1, PR / pd)) / D2R; if (a < T.giladMin) { done.pulse = true; return null; }
    const g = _rg.copy(PC).sub(S.pos).divideScalar(pd), fromYou = _rw.copy(toYou).negate(), ang = fromYou.angleTo(g) / D2R;
    if (ang > T.diveMax) { done.pulse = true; return null; }
    if (ang < a * 0.7) return null;   /* already in front of the ground: fly in as normal */
    out = _rw.copy(S.pos).addScaledVector(g, d * 0.9).sub(P).normalize().clone(); act = 'sliding across to put Yerushalayim behind it'; }
  if (!K.said) { K.said = true; RDR[RDR.mode === 'doppler' ? 'crank' : 'dive']++; log('EW: ' + e.contact.name + ' reads your ' + RDR_NAME[RDR.mode] + ' radar at ' + (d / 1000).toFixed(1) + ' km: ' + act); }
  return out; }
{ const f = flyFighter; flyFighter = function (e, dt, want, spd) { if (want) { const w = rdrTac(e, want, spd); if (w) want = w; } return f.call(this, e, dt, want, spd); }; }
// a gun cue from your radar needs the radar to hold the target in this mode
{ const f = gunRadarHas; gunRadarHas = function (c) { if (!f(c)) return false; const rel = worldPos(c.obj, _rp).sub(craft.position), d = rel.length(); return rdrHolds(c, rel, d); }; }
// flight end: time in each mode and what each cost
function rdrSummary() { const s = RDR.secs; if (!s.pulse && !s.doppler && !RDR.sw) return '';
  return 'RADAR summary: active ' + Math.round(s.pulse) + ' s pulsed, ' + Math.round(s.doppler) + ' s Doppler; ' + RDR.sw + ' mode switches; hostiles lost ' + RDR.lost.clutter + ' times to clutter, ' + RDR.lost.notch + ' to the notch; raiders read your mode ' + RDR.crank + ' times cranking, ' + RDR.dive + ' times diving for Yerushalayim'; }
{ let last = ''; const f = endFlight; endFlight = function () { const s = rdrSummary(); if (s && s !== last) { last = s; log(s); } return f.apply(this, arguments); }; }
// ----- voice: "Computer, radar Doppler", "switch to pulsed", "Doppler mode", "radar mode" (toggles), "what mode is the radar in" -----
const RDR_DOP = '(?:doppler|dopler|doppla|dopple|doppel|dobbler|doppelr|toppler|dahpler)', RDR_PLS = '(?:pulsed|pulse|pulses|pulsing|pulsar|palsed|pulst)';
const RDR_ON = m => { if (S.emcon && m) toggleEmcon(); };
VC_CMDS.unshift(['EW', 'radar Doppler / pulsed', new RegExp('^(?:(?:set|switch|change|put|select|go|turn|make)(?: the)?(?: radar)?(?: mode)?(?: to| on| into)? |radar(?: mode)?(?: to)? |radar on )?(' + RDR_DOP + '|' + RDR_PLS + ')(?: radar)?(?: mode)?( on| active)?(?: please)?$'),
    m => { const want = new RegExp('^' + RDR_DOP + '$').test(m[1]) ? 'doppler' : 'pulse'; if (want !== RDR.mode) rdrSet(want, 'voice'); else say('Radar already ' + RDR_NAME[want]); RDR_ON(!!m[2] || /radar on/.test(m.input)); }],
  ['EW', 'radar mode (switch)', /^(?:radar mode|switch radar mode|toggle radar mode|change radar mode|flip radar mode|other radar mode|swap radar mode|radar mode switch)$/, () => rdrSet(null, 'voice')],
  ['EW', 'radar status', /^(?:radar status|radar mode status|what(?: s| is) (?:the |my )?radar(?: mode)?(?: in| on| set to)?|which radar mode|radar report)$/, () => say('Radar ' + (S.emcon ? 'passive' : 'active') + ', ' + RDR_NAME[RDR.mode] + ' mode. ' + (S.emcon ? '' : 'Holding ' + tracks().filter(r => r.src === 'RDR' && r.grp === 1).length + ' hostiles.'))]);
VC_FIXED.push('radar doppler', 'radar pulsed', 'radar mode', 'radar status');
GUIDE.push(['Radar PULSED / DOPPLER', 'Shift+E', '', 'PLS / DOP box on the RADAR tile, or say "Computer, radar Doppler" / "radar pulsed". Pulsed loses targets against Yerushalayim and the rings; Doppler loses anything beaming you or sitting still']);
if (Q.has('debug')) window.__rdr = { RDR, RDR_K, rdrSet, rdrFactor, rdrRange, rdrHolds, rdrTac, rdrSummary, tracks: () => tracks().map(r => [r.c.name, r.src, Math.round(r.rng)]) };
// the live AI's picture of the cockpit carries the radar state, so a station or Claude can answer "what mode am I in"
{ const f = aiState; aiState = function () { let s = f.apply(this, arguments); try { s += '\nPlayer radar: ' + (S.emcon ? 'passive (EMCON)' : 'active') + ', ' + RDR_NAME[RDR.mode] + ' mode'; } catch (e) { } return s; }; }
