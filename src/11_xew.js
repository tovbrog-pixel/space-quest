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
const EW = { on: !Q.has('noew'), mode: 'spot', band: 'T', lk: new Map(), ir: 0.2, eo: 0.1, eoT: -99, sig: { rdr: 0, ir: 0.2, eo: 0.1 },
  link: 'up', linkT: 0, intel: new Set(['orev', 'zevach']), jammers: [] };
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
function ewSignature(dt) { const sg = EW.sig, boost = S.boosting || S.cruiseOn || !!S.lane;
  const irWant = S.dead || S.docked ? 0 : clamp(0.12 + 0.5 * clamp(S.thr, 0, 1) + (boost ? 0.38 : 0), 0, 1);
  EW.ir += (irWant - EW.ir) * Math.min(1, dt / (irWant > EW.ir ? 1.2 : 4)); sg.ir = EW.ir;
  sg.eo = S.dead || S.docked ? 0 : Math.max(0.1, Math.exp(-(clockT - EW.eoT) / 1.2));
  sg.rdr = clamp((S.emcon ? 0 : 0.6) + (S.jam ? 0.4 : 0), 0, 1); }
function ewRanges() { const sg = EW.sig; return { heard: (S.jam ? EW_HEAR.jam : 0) || (!S.emcon ? EW_HEAR.radar : 0), ir: 1500 + 6000 * sg.ir, eo: 1000 + 3000 * sg.eo }; }
// ----- what a raider knows about you -----
// own: how this raider finds you itself. RDR its radar (not when it flies dark), IR and EO passive, HEARD your emissions, HIT you just shot it.
// A raid shares what any one of its raiders finds over its own data link (CUE), unless you jam their link.
function ewGroup(e) { return raid.list.includes(e) ? raid.list : EWT.ents.includes(e) ? EWT.ents : null; }
function ewOwn(e) { if (S.dead) return null; const d = e.obj.position.distanceTo(S.pos);
  if (clockT - (e.aggro ?? -99) < 20) return 'HIT';
  if (!e.dark && !(e.contact && e.contact.dark) && d < (ewPow('S') > 0 ? ewBurn('S') : EW_RADAR)) return 'RDR';
  const R = ewRanges(); if (d < R.ir) return 'IR'; if (d < R.eo) return 'EO'; if (d < R.heard) return 'HEARD'; return null; }
function ewTheirLink(e) { const p = ewPow('L'); if (!p) return true; return e.obj.position.distanceTo(S.pos) > (p >= 1 ? 20000 : 10000); }
function ewKnows(e) { if (!EW.on || e.fac !== 'mid' || e.drone) return true; const o = ewOwn(e); if (o) return o;
  const G = ewGroup(e); if (!G || !ewTheirLink(e)) return null;
  for (const x of G) if (x !== e && !x.dead && !x.gone && ewTheirLink(x) && ewOwn(x)) return 'CUE';
  return null; }
// a raider that cannot find you does not count you among its targets
{ const f = enemiesOf; enemiesOf = function (e) { const L = f(e); if (EW.on && e.fac === 'mid' && !e.drone && L.length && L[L.length - 1] === PLAYER && !ewKnows(e)) L.pop(); return L; }; }
// gun aim: with its fire-control band jammed beyond burn-through, a raider shoots three times wider on spot jamming, twice on barrage
function ewAimErr(e) { if (!EW.on || e.fac !== 'mid' || !e.tgt || !e.tgt.isPlayer) return 1; const d = e.obj.position.distanceTo(S.pos); return ewJammed('T', d) ? (ewPow('T') >= 1 ? 3 : 2) : 1; }
// ----- emitter types -----
// Each radiating contact has a type. The receiver shows it as a letter at the tip of its strobe: S search, T track (fire control on you),
// M missile guidance, J jammer. An emitter whose type you have no intel on shows U, unknown. Killing one captures its intel.
const EW_TYPES = { orev: 'Orev fighter radar', zevach: 'Zevach search radar', mjam: 'Midianite link jammer' };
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
    if (k) { if (!e._ewK) { e._ewK = k; if (e.tgt && e.tgt.isPlayer || EWT.ents.includes(e)) log('EW: ' + e.contact.name + ' has you (' + k + ') at ' + (e.obj.position.distanceTo(S.pos) / 1000).toFixed(1) + ' km'); } e._ewLost = 0; e._ewK = k; }
    else { e._ewK = null; if (e.tgt && e.tgt.isPlayer) { e._ewLost = (e._ewLost || 0) + 0.25; if (e._ewLost > 6) { e.tgt = null; e._ewLost = 0; log('EW: ' + e.contact.name + ' lost you'); } } } }
  // missile seekers: a seeker held under jamming beyond burn-through for 1.5 s loses you, and the missile flies on along its last line
  for (const h of homers) if (h.tgt && h.tgt.isPlayer && h.owner !== 'player') { const d = h.p.distanceTo(S.pos); h.ewJ = ewJammed('M', d) ? (h.ewJ || 0) + 0.25 : 0;
    if (h.ewJ >= 1.5) { h.tgt = null; h.ewLost = true; say('Missile seeker jammed: it has lost you'); log('EW: missile seeker jammed at ' + Math.round(d) + ' m (' + EW.mode + ')'); ewNote('seeker', Math.round(d) + ' m'); }
    else if (ewPow('M') > 0) EW.burnM = clockT; } }
{ const f = updateWar; updateWar = function (dt) { f(dt); ewUpdate(dt); }; }
// test-card and log hook: the card wraps this to tick its rows
function ewNote(k, d) { }
