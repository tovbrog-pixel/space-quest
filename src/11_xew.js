// ===== ELECTRONIC WARFARE, first slice (build AK, 8 Dec 2026) =====
// Own signature (RDR, IR, EO), jammer bands and modes with burn-through, raider detection of you, data link jamming both ways,
// emitter types on the warning receiver, and emitter intel captured from kills. The EW panel and receiver drawing are in 12_ew_panel.js,
// the training flights in 11_xew_train.js.
// Rules for this file: its state lives in EW, never on S, RWR or raid, and it draws no random numbers. With the jammer off and nothing
// staged, the game plays exactly as before: a raider's own radar sees you out to 12 km, which covers every range at which it picks a target.
// Deferred to later slices: frequency hopping, purchasable signature upgrades and bought intel, home-on-jam and anti-radiation missiles,
// jamming decoys, sun angle and planet shadow in the IR and EO terms.

const EW_BANDS = ['S', 'T', 'L', 'M'], EW_BAND_NAME = { S: 'SEARCH', T: 'TRACK', L: 'LINK', M: 'SEEKER' };
// Burn-through: inside this distance the victim's own signal beats your noise. A barrage puts a quarter of the power on each band,
// so its burn-through distance is twice the spot distance (the square root of four), as in the combat doc.
const EW_BT = { S: 2400, T: 1000, L: 0, M: 1500 };
const EW_RADAR = 12000;      // a raider's search radar finds you out to here when nothing jams it
const EW_HEAR = { radar: 25000, jam: 35000 };   // hostile receivers hear your radar and your jammer out to here (a bearing, enough to come looking)
const EW_LINKJAM = 25000;    // an enemy link jammer cuts your fleet link inside this range of it
const EW_STALE = 30;         // seconds a link track stays on the list after the link goes, ageing, before it drops
const EW = { on: !Q.has('noew'), heat: 0, hullIr: 0, rad: false, radT: 0, heatLock: false, heatWarn: false, mode: 'spot', band: 'T', lk: new Map(), ir: 0.2, eo: 0.1, eoT: -99, sig: { rdr: 0, ir: 0.2, eo: 0.1 },
  link: 'up', linkT: 0, intel: new Set(['orev', 'orevp', 'zevach']), jammers: [] };
// ----- the jammer -----
function ewPow(b) { if (!EW.on || !S.jam) return 0; return EW.mode === 'barrage' ? 0.25 : EW.band === b ? 1 : 0; }
function ewBurn(b) { const p = ewPow(b); return p >= 1 ? EW_BT[b] : p > 0 ? EW_BT[b] * 2 : 0; }   // 0: that band is not jammed
function ewJammed(b, d) { const p = ewPow(b); return p > 0 && d > ewBurn(b); }
function ewCanEmit() { if (S.docked || insideBay(S.pos, 0)) { say('No emissions in the bay: jammer stays off'); return false; } return true; }
function ewSet(mode, band, why) { if (!ewCanEmit()) return; const was = S.jam ? EW.mode + EW.band : 'off';
  if (mode === 'off') S.jam = false; else { S.jam = true; EW.mode = mode; if (band) EW.band = band; }
  const now = S.jam ? EW.mode + EW.band : 'off'; if (now === was) return; sound.cue('jam');
  const t = !S.jam ? 'Jammer off' : EW.mode === 'barrage' ? 'Jammer: barrage, all four bands' : 'Jammer: spot ' + EW.band + ', ' + EW_BAND_NAME[EW.band].toLowerCase();
  say(t); log('EW: ' + t + (why ? ' (' + why + ')' : '')); ewNote(S.jam ? 'jam-' + EW.mode : 'jam-off', why || ''); }
// Touching a strobe spot-jams its band; touching it again while that band is spot-jammed moves the jammer to barrage.
function ewStrobeJam(b) { if (!b) { say('Nothing to jam on that strobe'); return; } if (S.jam && EW.mode === 'spot' && EW.band === b) ewSet('barrage', null, 'receiver touch'); else ewSet('spot', b, 'receiver touch'); }
addEventListener('keydown', e => { if (e.repeat || paused || comm.open) return; const m = /^Digit([1-5])$/.exec(e.code); if (!m) return;   /* 1 to 4 spot-jam S, T, L, M; 5 barrage. J still turns the jammer on and off. */
  if (m[1] === '5') ewSet('barrage', null, 'key'); else ewSet('spot', EW_BANDS[+m[1] - 1], 'key'); });
// ----- your signature: one number per sensor type, updated four times a second -----
// RDR: your radar and jammer on the air. IR: engine heat, which follows throttle and spikes with boost, and cools over a few seconds.
// EO: what an eye or camera picks out, a small base that flares for a moment with each gun burst or missile launch.
// Build BB (11 Dec 2026): every weight and range of your signature sits in EW_SIG, so a tuning pass edits one table. First-pass numbers, unreviewed:
// combat design has not started. The wake meter by the gunsight (12_zsig.js) reads ewRanges(), so it always shows what the raiders actually use.
const EW_SIG = {
  ir: { base: 0.12, thr: 0.5, boost: 0.38, rise: 1.2, fall: 4 },   // engine heat, 0 to 1: idle base, plus throttle share, plus boost/cruise/lane; seconds to heat up and to cool
  eo: { base: 0.1, fade: 1.2 },                                    // flash, 0 to 1: resting glint, and seconds for a gun burst or launch flash to fade
  rdr: { radar: 0.6, jam: 0.4 },                                   // emission bar share for your radar and your jammer
  km: { ir0: 1500, ir1: 6000, eo0: 1000, eo1: 3000 },              // metres: a raider sees your heat inside ir0 + ir1 * IR, your flash inside eo0 + eo1 * EO
  hear: EW_HEAR,                                                   // metres: a raider hears your radar, or your jammer, inside these
  // Build BR (Tov 13 Dec, "Proceed" on the burn-and-coast walkthrough): hull HEAT, 0 to 1, builds with thrust and drains through the radiators.
  // gain per second: thr * throttle (not while coasting), boost, cruise, the flight computer's sideways push (m/s2 * rcs, capped), and cold-gas trim.
  // drain per second: heat / tau; tau is long with radiators folded and short with them out; fast in a bay. Heat adds hull IR on top of the engine plume.
  // Radiators out glow (IR) and catch radar (ECHO x radEcho). At lock the boost is locked out until heat falls to unlock.
  heat: { thr: 0.004, boost: 0.03, cruise: 0.006, lane: 0.002, rcs: 0.00004, rcsMax: 0.015, trim: 0.006, tauIn: 150, tauOut: 25, tauBay: 10, ir: 0.5, radIr: 0.15, radIrHeat: 0.25, radEcho: 1.35, radMove: 3.5, warn: 0.8, lock: 0.97, unlock: 0.8 } };                                                 // metres: a raider hears your radar, or your jammer, inside these
function ewSignature(dt) { const sg = EW.sig, W = EW_SIG, boost = S.boosting || S.cruiseOn || !!S.lane;
  const irWant = S.dead || S.docked || S.coast ? 0 : clamp(W.ir.base + W.ir.thr * clamp(S.thr, 0, 1) + (boost ? W.ir.boost : 0), 0, 1);   /* BR: a coasting ship's engines are cold: no plume at all */
  EW.ir += (irWant - EW.ir) * Math.min(1, dt / (irWant > EW.ir ? W.ir.rise : W.ir.fall)); heatStep(dt);
  const H = W.heat, out = radOut(); EW.hullIr = S.dead || S.docked ? 0 : H.ir * EW.heat + out * (H.radIr + H.radIrHeat * EW.heat); sg.ir = clamp(EW.ir + EW.hullIr, 0, 1);
  sg.eo = S.dead || S.docked ? 0 : Math.max(W.eo.base, Math.exp(-(clockT - EW.eoT) / W.eo.fade));
  sg.rdr = clamp((S.emcon ? 0 : W.rdr.radar) + (S.jam ? W.rdr.jam : 0), 0, 1); }
function ewRanges() { const sg = EW.sig, W = EW_SIG; return { heard: (S.jam ? W.hear.jam : 0) || (!S.emcon ? W.hear.radar : 0), ir: W.km.ir0 + W.km.ir1 * sg.ir, eo: W.km.eo0 + W.km.eo1 * sg.eo }; }
// ----- what a raider knows about you -----
// own: how this raider finds you itself. RDR its radar (not when it flies dark), IR and EO passive, HEARD your emissions, HIT you just shot it.
// A raid shares what any one of its raiders finds over its own data link (CUE), unless you jam their link.
function ewGroup(e) { return raid.list.includes(e) ? raid.list : EWT.ents.includes(e) ? EWT.ents : null; }
// ----- radar types and your aspect (build AM, 9 Dec 2026, from Tov's voice notes of 8 Dec) -----
// A pulsed radar sees your cross-section: nose-on you are smallest, so it finds you at under a third of its range; side-on it sees you full size.
// A Doppler radar sorts targets by closing speed and throws away anything that is not moving toward or away from it, as clutter.
// Fly across its beam (beaming), or hold nearly still, so your speed along its line of sight stays under EW_NOTCH, and it finds you only at a quarter of its range.
// Speed here is measured in the fleet's frame, the background the radar filters against.
const EW_RT = { orev: 'doppler', orevp: 'pulse', zevach: 'pulse' }, EW_NOTCH = 25;
const _ewa = new THREE.Vector3(), _ewb = new THREE.Vector3();
function ewRadarKind(c) { return EW_RT[ewTypeOf(c)] || null; }
// Build BR (Tov 13 Dec: "add a radar cross section model for my fighter"): your Gidon's return depends on which face it shows the radar.
// EW_RCS holds the share of a radar's range at which it finds you, per face: the nose is the smallest, the tail shows the engine shroud and bells,
// top and bottom show the whole planform, and dead broadside the flat flank flashes for a few degrees. Faces blend by the squared direction cosines.
// Radiators out multiply it (EW_SIG.heat.radEcho). Both radar types see it; a Doppler radar also loses you in its notch. First-pass numbers.
const EW_RCS = { nose: 0.3, tail: 0.8, side: 1.0, top: 1.15, bottom: 1.1, flankSpike: 1.3, flankDeg: 6 };
const _ewr = new THREE.Vector3(), _ewq = new THREE.Quaternion();
function ewRcs(toRadar) { const d = _ewr.copy(toRadar).applyQuaternion(_ewq.copy(S.q).invert()), R = EW_RCS;   /* d in your frame: x right, y up, -z the nose */
  let v = d.x * d.x * R.side + d.y * d.y * (d.y > 0 ? R.top : R.bottom) + d.z * d.z * (d.z < 0 ? R.nose : R.tail);
  const fl = Math.abs(d.x), c = Math.cos(R.flankDeg * D2R); if (fl > c) v *= 1 + (R.flankSpike - 1) * (fl - c) / (1 - c);
  return v * radEcho(); }
function ewFace(toRadar) { const d = _ewr.copy(toRadar).applyQuaternion(_ewq.copy(S.q).invert()), a = [Math.abs(d.x), Math.abs(d.y), Math.abs(d.z)], m = Math.max(...a);
  return m === a[2] ? (d.z < 0 ? 'NOSE' : 'TAIL') : m === a[0] ? (a[0] > Math.cos(EW_RCS.flankDeg * D2R) ? 'BROADSIDE' : 'SIDE') : d.y > 0 ? 'TOP' : 'BELLY'; }
function ewAspect(e) { const c = e.contact, k = c ? ewRadarKind(c) : null; _ewa.copy(e.obj.position).sub(S.pos).normalize();   /* from you toward the radar */
  const rcs = ewRcs(_ewa); if (k !== 'doppler') return rcs;
  const vr = Math.abs(S.vel.dot(_ewa)); return rcs * (0.25 + 0.75 * clamp((vr - EW_NOTCH) / 20, 0, 1)); }
function ewOwn(e) { if (S.dead) return null; const d = e.obj.position.distanceTo(S.pos);
  if (clockT - (e.aggro ?? -99) < 20) return 'HIT';
  if (!e.dark && !(e.contact && e.contact.dark) && d < (ewPow('S') > 0 ? ewBurn('S') : EW_RADAR * ewAspect(e))) return 'RDR';
  const R = ewRanges(); if (d < R.ir) return 'IR'; if (d < R.eo) return 'EO'; if (d < R.heard) return 'HEARD'; return null; }
function ewTheirLink(e) { const p = ewPow('L'); if (!p) return true; return e.obj.position.distanceTo(S.pos) > (p >= 1 ? 20000 : 10000); }
// Sensor fusion over their link (build AM, Tov 9 Dec): linked raiders pool what they see. If any one of them has you on its own sensor (radar, heat, flash),
// all of them have you (CUE), so a pulsed raider off your nose and a Doppler raider off your beam cover each other's blind spots.
// Hearing your emissions gives a raider only a bearing (HEARD): it comes looking but cannot attack. Two or more linked raiders hearing you cross their
// bearings into a fix (FIX), which is as good as a track. Jam their link and each is back on its own sensor: the blind spots reopen and bearings stay bearings,
// but your jammer is loud, so every raider within 35 km hears you.
function ewOwnReal(x) { const o = ewOwn(x); return o && o !== 'HEARD' ? o : null; }
function ewKnows(e) { if (!EW.on || e.fac !== 'mid' || e.drone) return true; const o = ewOwn(e); if (o && o !== 'HEARD') return o;
  const G = ewGroup(e); if (!G || !ewTheirLink(e)) return o;
  let ears = o ? 1 : 0; for (const x of G) { if (x === e || x.dead || x.gone || !ewTheirLink(x)) continue; const k = ewOwn(x); if (!k) continue; if (k !== 'HEARD') return 'CUE'; ears++; }
  return ears >= 2 ? 'FIX' : o; }
// a CUE's source: the linked raider whose own sensor found you, and how. The call names it (AL flight, 8 Dec: the call named the cued raider and 'data link' instead).
function ewCueSrc(e) { const G = ewGroup(e) || []; for (const x of G) if (x !== e && !x.dead && !x.gone && ewTheirLink(x)) { const o = ewOwnReal(x); if (o) return { e: x, how: o }; } return null; }
// a raider that cannot find you does not count you among its targets
{ const f = enemiesOf; enemiesOf = function (e) { const L = f(e); if (EW.on && e.fac === 'mid' && !e.drone && L.length && L[L.length - 1] === PLAYER) { const k = ewKnows(e); if (!k || k === 'HEARD') L.pop(); } return L; }; }
// gun aim: with its fire-control band jammed beyond burn-through, a raider shoots three times wider on spot jamming, twice on barrage
function ewAimErr(e) { if (!EW.on || e.fac !== 'mid' || !e.tgt || !e.tgt.isPlayer) return 1; const d = e.obj.position.distanceTo(S.pos); return ewJammed('T', d) ? (ewPow('T') >= 1 ? 3 : 2) : 1; }
// ----- emitter types -----
// Each radiating contact has a type. The receiver shows it as a letter at the tip of its strobe: S search, T track (fire control on you),
// M missile guidance, J jammer. An emitter whose type you have no intel on shows U, unknown. Killing one captures its intel.
const EW_TYPES = { orev: 'Orev Doppler radar', orevp: 'Orev-B pulsed radar', zevach: 'Zevach pulsed search radar', mjam: 'Midianite link jammer' };
function ewTypeOf(c) { return c.ewType || (c.hostileShip ? 'zevach' : c.ent && c.ent.fac === 'mid' ? 'orev' : null); }
function ewLetter(c, e, d) { const ty = ewTypeOf(c); if (!ty) return ''; if (!EW.intel.has(ty)) return 'U'; if (c.ewJammer) return 'J';
  if (e && e.tgt && e.tgt.isPlayer && e.st === 'attack' && d < 6000) return 'T'; return 'S'; }
function ewBandOf(letter) { return letter === 'T' ? 'T' : letter === 'S' ? 'S' : letter === 'M' ? 'M' : null; }
{ const f = emitters; emitters = function () { const out = f(); if (!EW.on) return out; const keep = [];
    for (const m of out) { if (m.c.dark) continue; const e = m.c.ent; m.letter = m.hostile || m.c.ewType ? ewLetter(m.c, e, m.d) : ''; m.jam = !!m.c.ewJammer && !!m.c.jamOn;
      if (m.lock && ewJammed('T', m.d)) { m.lock = false; m.denied = true; EW.denied = clockT; }   /* your jamming holds its lock off */
      else if (m.lock && ewPow('T') > 0) EW.burnT = clockT;   /* it burned through your jamming */
      keep.push(m); }
    EW.em = keep; return keep; }; }
function ewIntel(c) { const ty = ewTypeOf(c); if (!ty || EW.intel.has(ty)) return; EW.intel.add(ty); say('Emitter intel captured: ' + EW_TYPES[ty]); log('EW: intel captured, ' + EW_TYPES[ty]); ewNote('intel', EW_TYPES[ty]); }
{ const f = kill; kill = function (e, by) { const r = f.apply(this, arguments); if (EW.on && by === 'player' && e.contact) ewIntel(e.contact); return r; }; }
// ----- flashes for the EO term -----
{ const f = shoot; shoot = function (kind, p, dir, baseVel, owner) { if (owner === 'player') EW.eoT = clockT; return f.apply(this, arguments); }; }
{ const f = launch; launch = function (kind, p, dir, baseVel, tgt, owner) { if (owner === 'player') EW.eoT = clockT; return f.apply(this, arguments); }; }
// ----- the fleet data link -----
// up: fresh tracks. own: you are jamming the link band yourself, so your own fleet's link goes too (the fratricide cost).
// jammed: an enemy link jammer is on the air within range of you. Either way linked tracks freeze where they were last reported, age, and drop after EW_STALE seconds.
function ewLinkState() { if (!EW.on || S.rogue) return S.rogue ? 'lost' : 'up'; if (ewPow('L') > 0) return 'own';
  for (const j of EW.jammers) if (j.c.jamOn && !j.e.dead && !j.e.gone && j.e.obj.position.distanceTo(S.pos) < EW_LINKJAM) return 'jammed'; return 'up'; }
function ewLinkText() { const s = EW.link; return s === 'up' ? 'LINK UP' : s === 'lost' ? 'LINK LOST' : (s === 'own' ? 'LINK: OWN JAM ' : 'LINK JAMMED ') + Math.floor(clockT - EW.linkT) + 'S'; }
// called from tracks(): returns the position to show for a linked contact (relative to you), with its age, or null when the link no longer holds it
const _ewl = new THREE.Vector3();
// The memory sits in EW.lk, keyed by contact, so the contacts themselves (and the replay dump that reads them) carry nothing new.
function ewLinkTrack(c, p, fresh) { let m = EW.lk.get(c); if (fresh) { if (!m) EW.lk.set(c, m = { a: new THREE.Vector3(), t: 0 }); m.a.copy(p).add(S.pos); m.t = clockT; return { p, age: 0 }; }
  if (!m || EW.link === 'up' || EW.link === 'lost' || clockT - m.t > EW_STALE || m.t < EW.linkT - 0.5) return null;
  return { p: _ewl.copy(m.a).sub(S.pos).clone(), age: clockT - m.t }; }
// ----- per-frame update, after the war update -----
let ewAcc = 0;
function ewUpdate(dt) { if (!EW.on || paused) return; ewSignature(dt);
  { const s = ewLinkState(); if (s !== EW.link) { if (s !== 'up' && EW.link === 'up') EW.linkT = clockT; log('EW: fleet link ' + s); if (s !== 'up') say(s === 'own' ? 'Your jammer is on the link band: fleet link down' : s === 'jammed' ? 'Fleet link jammed. Linked tracks are going stale' : 'Fleet link lost'); else say('Fleet link back up'); ewNote('link-' + s); EW.link = s; } }
  // the jammer draws about a quarter of ship power: gun energy and shields recharge a quarter slower while it runs
  if (S.jam && !S.dead) { if (S.gunE < 1) S.gunE = Math.max(0, S.gunE - dt * 0.22 * 0.25); if (S.shield < 1) S.shield = Math.max(0, S.shield - dt * 0.02 * 0.25); }
  if ((ewAcc += dt) < 0.25) return; ewAcc = 0;
  // raider awareness: a raider that has lost you for six seconds stops hunting you
  for (const e of ENTS) { if (e.fac !== 'mid' || e.kind !== 'fighter' || e.dead || e.gone || e.drone) continue; const k = ewKnows(e);
    if (k) { if (!e._ewK || (e._ewK === 'HEARD') !== (k === 'HEARD')) ewSeen(e, k); e._ewK = k; if (k !== 'HEARD') e._ewLost = 0; }
    else e._ewK = null;
    if (!k || k === 'HEARD') { if (e.tgt && e.tgt.isPlayer) { e._ewLost = (e._ewLost || 0) + 0.25; if (e._ewLost > 6) { e.tgt = null; e._ewLost = 0; log('EW: ' + e.contact.name + ' lost you'); } } } }
  // missile seekers: a seeker held under jamming beyond burn-through for 1.5 s loses you, and the missile flies on along its last line
  for (const h of homers) if (h.tgt && h.tgt.isPlayer && h.owner !== 'player') { const d = h.p.distanceTo(S.pos); h.ewJ = ewJammed('M', d) ? (h.ewJ || 0) + 0.25 : 0;
    if (h.ewJ >= 1.5) { h.tgt = null; h.ewLost = true; say('Missile seeker jammed: it has lost you'); log('EW: missile seeker jammed at ' + Math.round(d) + ' m (' + EW.mode + ')'); ewNote('seeker', Math.round(d) + ' m'); }
    else if (ewPow('M') > 0) EW.burnM = clockT; } }
{ const f = updateWar; updateWar = function (dt) { guard('war', f, dt); ewUpdate(dt); }; }
// ----- SEEN: who has you and how (build AM). Tov, 8 Dec: "How do I know that I've been seen by somebody when I'm on EMCON?" -----
// Each raider that finds you is listed in EW.seen with the way it found you. A CUE names the raider whose sensor found you.
// The receiver's strip shows SEEN in place of CLEAR, the EW panel names who and how, and the first sighting after a quiet spell is spoken.
const EW_HOW = { RDR: 'radar', IR: 'heat', EO: 'flash', HEARD: 'your emissions (bearing only)', CUE: 'link', FIX: 'crossed bearings', HIT: 'your fire' };
function ewSeen(e, k) { const src = k === 'CUE' ? ewCueSrc(e) : null, who = src ? src.e : e, how = src ? src.how : k, d = who.obj.position.distanceTo(S.pos);
  if (k === 'HEARD') { if (!(EW.heardL || []).length && !(EW.seenL || []).length && clockT - (EW.heardSay || -99) > 15 && !S.docked) { EW.heardSay = clockT; say('Heard: ' + e.contact.name + ' has a bearing on your emissions'); } ewNote('heard'); return; }
  const quiet = !EW.seenL || !EW.seenL.length; EW.seenLast = { name: who.contact.name, how, d, t: clockT, via: src ? e.contact.name : '' };
  if (quiet && clockT - (EW.seenSay || -99) > 8 && !S.docked) { EW.seenSay = clockT; say('Seen: ' + who.contact.name + ' has you by ' + EW_HOW[how] + ' at ' + (d / 1000).toFixed(1) + ' km'); }
  if (quiet || EWT.ents.includes(e) || (e.tgt && e.tgt.isPlayer)) log('EW: seen by ' + who.contact.name + ' (' + how + ') at ' + Math.round(d) + ' m' + (src ? ', ' + e.contact.name + ' cued over their link' : '')); ewNote('seen', how); }
function ewSeenList(heard) { const L = []; for (const e of ENTS) if (e.fac === 'mid' && e.kind === 'fighter' && !e.dead && !e.gone && !e.drone && e._ewK && (e._ewK === 'HEARD') === heard) L.push(e); return L; }
{ const f = ewUpdate; ewUpdate = function (dt) { guard('ew', f, dt); if (EW.on) { EW.seenL = ewSeenList(false); EW.heardL = ewSeenList(true); } }; }
// test-card and log hook: the card wraps this to tick its rows
function ewNote(k, d) { }
