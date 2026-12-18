// ===== GIMBALLED GUNS WITH EO/IR TRACKING (build BA, 11 Dec 2026, Tov's design) =====
// A passive electro-optical and infrared head in the nose finds and holds a target on its own: no radar emission, so jamming radar never breaks it.
// The guns ride on gimbals and swing up to GUN_CONE off the nose onto the tracked target's lead point. A nose turret on top of the hull slews with them,
// so you see where the guns point.
// Mode is a manual cockpit switch, FIXED or GIMBAL, left of the gunsight (touch it, press 6, or say "guns fixed" / "guns gimbal"). GIMBAL at every spawn.
// The game never changes the mode itself: if the track drops in GIMBAL, the guns come back to boresight and stay in GIMBAL.
// The gunsight shows the lock: the cone ring turns green, a green box sits on the target, and a small cross marks where the guns point.
// Rules for this file (as 11_xew.js): state lives in GUN, never on S, and nothing here draws random numbers, so the replay dump reads the same.

const GUN_CONE = 8 * D2R;        // how far the guns swing off the nose
const GUN_FOR = 15 * D2R;        // the EO/IR head's field of regard: it holds a target this far off the nose, so you see the lock before the guns can bear
const GUN_SLEW = 60 * D2R;       // gimbal and turret slew, radians a second
const GUN_EO = 2500;             // EO picks out a fighter-sized hull to here (scaled up for bigger hulls)
const GUN_IR = [1500, 4500];     // IR range: base plus this much more at full engine heat
const GUN_ACQ = 0.5, GUN_ACQ_CUE = 0.2;   // seconds from first sight to lock; shorter when your own radar already holds it (radar cue)
const GUN = { mode: 'gimbal', st: 'search', c: null, e: null, t: 0, how: '', d: 0, ld: 0, on: false,
  aim: new THREE.Vector3(0, 0, -1), want: new THREE.Vector3(0, 0, -1), lead: new THREE.Vector3(0, 0, -1), seen: 0 };
const _gn1 = new THREE.Vector3(), _gn2 = new THREE.Vector3(), _gn3 = new THREE.Vector3(), _gnq = new THREE.Quaternion();

// ----- the nose turret: a low dorsal ball turret with twin barrels, ahead of the canopy where you can see it over the coaming -----
const GUN_TUR = (() => { const T = new THREE.Group(); T.position.set(0, 0.2, -5.9); gidon.add(T);
  const base = new Kit(); base.add('gunDark', cylZ(0.26, 0.3, 0.1, 16).rotateX(Math.PI / 2), [0, 0.02, 0]); base.add('black', cylZ(0.23, 0.23, 0.02, 16).rotateX(Math.PI / 2), [0, 0.075, 0]); T.add(base.build());
  const yawG = new THREE.Group(); yawG.position.set(0, 0.08, 0); T.add(yawG);
  const pitG = new THREE.Group(); pitG.position.set(0, 0.13, 0); yawG.add(pitG);
  const k = new Kit(); k.add('gunDark', bbox(0.24, 0.06, 0.3, 0.02), [0, -0.08, 0.02]);   // yoke
  k.add('gun', bbox(0.32, 0.2, 0.38, 0.06), [0, 0, 0]); k.add('tek', box(0.33, 0.03, 0.2), [0, 0.07, 0.04]);   // housing, with a light band across its back so you can read its turn from the seat
  k.add('lensA', bbox(0.1, 0.06, 0.02, 0.01), [0, 0.03, -0.172]);                         // the EO/IR window on the housing face
  for (const s of [-1, 1]) { k.add('steel', cylZ(0.035, 0.045, 1.15, 8), [s * 0.085, 0.0, -0.74]); k.add('gunDark', cylZ(0.06, 0.06, 0.2, 8), [s * 0.085, 0.0, -0.24]); k.add('black', cylZ(0.044, 0.044, 0.07, 8), [s * 0.085, 0.0, -1.32]); }
  pitG.add(k.build());
  const mz = [-1, 1].map(s => glow(0x9fd8ff, 1.6, [s * 0.085, 0.0, -1.38], pitG, 0));
  return { T, yawG, pitG, mz }; })();
MUZZLES.push(...GUN_TUR.mz);   /* indices 4 and 5: they fade with the others in playerFire */

// ----- the tracker -----
function gunHeat(e) { if (!e) return 0.5; if (e.kind !== 'fighter') return 0.8; const v = e.vel ? e.vel.length() : e.spd || 0; return clamp(0.25 + 0.75 * v / 260, 0.25, 1); }
function gunSize(c, e) { const r = (e && e.r) || (c && c.r) || 8; return clamp(Math.sqrt(r / 8), 1, 5); }
function gunRel(c, out) { return world.worldToLocal(worldPos(c.obj, out)).sub(S.pos); }   // target relative to you, sim frame
function gunEnt(c) { return c && (c.ent || c.obj.userData.ent || (typeof ZEV !== 'undefined' && c === ZEV.contact ? ZEV.ent : null)); }
// can the head see this contact now? returns the sensor that holds it, 'IR' or 'EO', or '' if neither
function gunSees(c, lim) { if (!c || !c.obj || !c.obj.visible) return ''; const e = gunEnt(c); if (e && (e.dead || e.gone || e.down)) return '';
  const rel = gunRel(c, _gn1), d = rel.length(); if (d < 1) return ''; _gnq.copy(S.q).invert(); rel.applyQuaternion(_gnq).divideScalar(d);
  if (Math.acos(clamp(-rel.z, -1, 1)) > lim) return ''; const k = gunSize(c, e);
  if (d < (GUN_IR[0] + GUN_IR[1] * gunHeat(e)) * k) return 'IR'; if (d < GUN_EO * k) return 'EO'; return ''; }
// which contact the head works on: your selected target if it can see it, else the hostile nearest the nose that it can see
function gunPick() { if (target && gunFoe(target) && gunSees(target, GUN_FOR)) return target; let best = null, bs = 1e9;
  for (const e of ENTS) { if (e.fac !== 'mid' || e.dead || e.gone || e.down || !e.contact || !e.obj.visible) continue; const c = e.contact; if (!gunSees(c, GUN_FOR)) continue;
    const rel = gunRel(c, _gn1), d = rel.length(); _gnq.copy(S.q).invert(); rel.applyQuaternion(_gnq).divideScalar(d); const sc = Math.acos(clamp(-rel.z, -1, 1)) * 4000 + d; if (sc < bs) { bs = sc; best = c; } }
  return best; }
// only Midianite hulls: the head never tracks a friendly ship, a station or civilian traffic (Tov's BA flight, 11 Dec 2026: it locked Yehoshua on approach)
function gunFoe(c) { const e = gunEnt(c); return !!(e && e.fac === 'mid'); }
// docking: from clearance (Shilo or Yehoshua) until you are back out, the head is off and the gunsight shows no ring, box or lock (Tov, same flight)
function gunDocking() { return !!(S.docked || S.lane || BAY.cleared || BAY.phase || (typeof YB !== 'undefined' && (YB.cleared || YB.phase))); }
function gunRadarHas(c) { return !S.emcon && gunRel(c, _gn1).length() < 12000; }
// lead point for the bolts, relative to you in craft space; sets GUN.ld (metres to the lead point)
function gunLeadDir(c, out) { const e = gunEnt(c), rel = gunRel(c, _gn2), vr = _gn3.copy(e && e.vel ? e.vel : _gn3.set(0, 0, 0)).sub(S.vel), sp = BOLT.gun.speed;
  const a = vr.lengthSq() - sp * sp, b = 2 * rel.dot(vr), cc = rel.lengthSq(), disc = b * b - 4 * a * cc; let t = disc > 0 ? (-b - Math.sqrt(disc)) / (2 * a) : rel.length() / sp; if (!(t > 0)) t = rel.length() / sp;
  if (e && e._ac) rel.addScaledVector(e._ac, 0.5 * t * t); rel.addScaledVector(vr, t); GUN.ld = rel.length(); _gnq.copy(S.q).invert(); return out.copy(rel).applyQuaternion(_gnq).normalize(); }
function gunClamp(v, lim) { const a = Math.acos(clamp(-v.z, -1, 1)); if (a <= lim) return v; const h = Math.hypot(v.x, v.y) || 1; return v.set(v.x / h * Math.sin(lim), v.y / h * Math.sin(lim), -Math.cos(lim)); }
function gunSay(t) { say(t); log('guns: ' + t); }
function gunTrack(dt) {
  if (S.dead || gunDocking()) { if (GUN.st !== 'search') { if (GUN.st === 'lock' && GUN.c) log('EO/IR: off for docking, dropped ' + known(GUN.c).name); GUN.st = 'search'; GUN.c = null; } GUN.on = false; GUN.want.set(0, 0, -1); }
  else {
    // hold what it has while the head still sees it (a little past the field of regard, so a jink at the edge does not drop it); else look again
    const keep = GUN.c && gunFoe(GUN.c) && gunSees(GUN.c, GUN_FOR + 3 * D2R) && (!target || GUN.c === target || !gunFoe(target) || !gunSees(target, GUN_FOR));
    if (!keep) { const was = GUN.st === 'lock' ? GUN.c : null, c = gunPick();
      if (was && c !== was) log('EO/IR: lost ' + known(was).name);
      GUN.c = c; GUN.st = c ? 'track' : 'search'; GUN.t = 0; }
    if (GUN.c) { GUN.how = gunSees(GUN.c, GUN_FOR + 3 * D2R); GUN.d = gunRel(GUN.c, _gn1).length(); GUN.t += dt;
      if (GUN.st === 'track' && GUN.t >= (gunRadarHas(GUN.c) ? GUN_ACQ_CUE : GUN_ACQ)) { GUN.st = 'lock'; sound.cue('lock'); log('EO/IR: ' + GUN.how + ' lock on ' + known(GUN.c).name + ' at ' + Math.round(GUN.d) + ' m'); } }
    GUN.on = false;
    if (GUN.st === 'lock') { gunLeadDir(GUN.c, GUN.lead); if (GUN.mode === 'gimbal') { GUN.want.copy(GUN.lead); gunClamp(GUN.want, GUN_CONE); GUN.on = GUN.want.angleTo(GUN.lead) < 0.002; } else GUN.want.set(0, 0, -1); }
    else GUN.want.set(0, 0, -1); }
  // slew the guns and the turret toward where they want to be
  const a = GUN.aim.angleTo(GUN.want), st = GUN_SLEW * dt; if (a > 1e-5) { GUN.aim.lerp(GUN.want, Math.min(1, st / a)).normalize(); }
  if (GUN.on && GUN.aim.angleTo(GUN.want) > 0.004) GUN.on = false;
  const d = GUN.aim; GUN_TUR.yawG.rotation.y = Math.atan2(-d.x, -d.z); GUN_TUR.pitG.rotation.x = Math.asin(clamp(d.y, -1, 1)); }

// ----- firing: the same rate and energy per bolt, now three stations in turn: wingtip cannons, chin guns, nose turret -----
const GUN_MOUNTS = [[3.35, -0.6, -2.6], [-3.35, -0.6, -2.6], [0.95, -0.52, -6.3], [-0.95, -0.52, -6.3]];
playerFire = function (dt, trigger) { gunTrack(dt); S.gunT -= dt; S.gunE = Math.min(1, S.gunE + dt * 0.22); for (const m of MUZZLES) m.material.opacity *= Math.exp(-dt * 26);
  if (!trigger || S.gunT > 0 || S.gunE < 0.1 || S.dead || S.lane || S.docked) return; S.gunT = 0.22; S.gunE -= shopGunCost();   /* CC: less with the capacitor ring fitted */ S.kick = 1; buzz(1, 170, 0.55);
  const step = GUN.step = ((GUN.step ?? -1) + 1) % 3, aimW = _gn1.copy(GUN.aim).applyQuaternion(S.q), R = GUN.st === 'lock' && GUN.mode === 'gimbal' ? clamp(GUN.ld, 200, 3400) : (S.aimD || 700);
  const tgt = _gn2.copy(S.pos).addScaledVector(aimW, R);   /* every gun converges on one point: the lead point when the gimbals are on, else the fixed crossing range */
  const fire = (p, mi) => { const dir = tgt.clone().sub(p).normalize(); shoot('gun', p, dir, S.vel, 'player'); S.shots = (S.shots || 0) + 1; MUZZLES[mi].material.opacity = 1; GUN_TAL.shots[GUN.mode]++; GUN_TAL.b.shots++; GUN_TAL.b.mode = GUN.mode; GUN_TAL.lastT = clockT; };
  if (step < 2) for (const i of [step * 2, step * 2 + 1]) fire(new THREE.Vector3(...GUN_MOUNTS[i]).applyQuaternion(S.q).add(S.pos), i);
  else { GUN_TUR.pitG.updateWorldMatrix(true, false); for (let j = 0; j < 2; j++) { const p = world.worldToLocal(GUN_TUR.mz[j].getWorldPosition(new THREE.Vector3())); fire(p, 4 + j); } }
  sound.cue('cannon'); };

// ----- shot and hit tally for the flight log (build BC; Tov asked after BA how many of his shots hit raiders, and the log only counted on kills) -----
// A burst line once the guns have been quiet for 2 s: shots, mode and hits by target. A total line when the flight ends.
const GUN_TAL = { shots: { gimbal: 0, fixed: 0 }, hits: { drone: 0, raider: 0, ship: 0, friendly: 0 }, b: { shots: 0, mode: '', on: new Map() }, lastT: -1e9 };
function gunKind(e) { return e.drone ? 'drone' : e.fac !== 'mid' ? 'friendly' : e.kind === 'fighter' ? 'raider' : 'ship'; }
{ const f = hurt; hurt = function (e, dmg, by, at) { if (!e.dead && by === 'player' && hurtSrc === 'gun') { GUN_TAL.hits[gunKind(e)]++; const n = (e.contact && known(e.contact).name) || e.kind; GUN_TAL.b.on.set(n, (GUN_TAL.b.on.get(n) || 0) + 1); } return f.apply(this, arguments); }; }
function gunBurstLog() { const b = GUN_TAL.b; if (!b.shots || clockT - GUN_TAL.lastT < 2) return; let h = 0; const on = []; for (const [n, k] of b.on) { h += k; on.push(n + ' ' + k); }
  log('guns: burst ' + b.shots + ' shots (' + b.mode.toUpperCase() + '), ' + h + ' hits' + (on.length ? ': ' + on.join(', ') : '')); b.shots = 0; b.on.clear(); }
{ const f = log; log = function (m) { if (m === 'session ended' || /^flight ended from the cockpit/.test(m)) { if (!GUN_TAL.done) { GUN_TAL.lastT = -1e9; gunBurstLog(); const T = GUN_TAL.shots, H = GUN_TAL.hits; GUN_TAL.done = true;
      f('guns total: ' + (T.gimbal + T.fixed) + ' shots (' + T.gimbal + ' GIMBAL, ' + T.fixed + ' FIXED), ' + (H.drone + H.raider + H.ship + H.friendly) + ' hits: drones ' + H.drone + ', raiders ' + H.raider + ', ships ' + H.ship + ', friendly ' + H.friendly); } }
    return f.apply(this, arguments); }; }
setInterval(() => { try { gunBurstLog(); } catch (e) {} }, 500);

// ----- the switch -----
function gunSet(mode, why) { if (mode === GUN.mode) { say('Guns already ' + mode.toUpperCase()); return; } GUN.mode = mode; sound.cue('thunk'); gunSay(mode === 'gimbal' ? 'Guns GIMBAL: auto-track on EO/IR' : 'Guns FIXED: boresight'); if (why) log('guns: switched by ' + why); gunPanelDraw(); }
function gunToggle(why) { gunSet(GUN.mode === 'gimbal' ? 'fixed' : 'gimbal', why); }
{ const f = reset; reset = function () { const r = f.apply(this, arguments); GUN.mode = 'gimbal'; GUN.st = 'search'; GUN.c = null; GUN.aim.set(0, 0, -1); GUN.want.set(0, 0, -1); GUN.step = -1; gunPanelDraw(); return r; }; }   /* GIMBAL at every spawn (Tov, 11 Dec 2026) */
addEventListener('keydown', e => { if (e.repeat || paused || comm.open || (typeof KB !== 'undefined' && KB.on)) return; if (e.code === 'Digit6') gunToggle('key'); });

// a switch plate on the coaming left of the gunsight, mirroring the warning receiver on the right: a two-way lever and the EO/IR lamp
const gunC = document.createElement('canvas'); gunC.width = 256; gunC.height = 288; const gunG = gunC.getContext('2d'), gunT = new THREE.CanvasTexture(gunC); gunT.colorSpace = THREE.SRGBColorSpace;
const gunPanel = arcPlace(new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.1125), new THREE.MeshBasicMaterial({ map: gunT, transparent: true, toneMapped: false })), -17.5, -0.05, 0.8); gunPanel.renderOrder = 5; cockpit.add(gunPanel);
{ const plate = new THREE.Mesh(bbox(0.112, 0.124, 0.02, 0.006), M.pit); plate.quaternion.copy(gunPanel.quaternion); plate.position.copy(gunPanel.position).addScaledVector(new THREE.Vector3(0, 0, -1).applyQuaternion(gunPanel.quaternion), 0.012); cockpit.add(plate); }
let gunKey = '';
function gunPanelDraw() { const dk = gunDocking(), key = GUN.mode + (dk ? 'dock' : GUN.st) + (GUN.st === 'lock' ? GUN.how : '') + (GUN.on ? 1 : 0) + (PT.hover.right === 'gunsw' || PT.hover.left === 'gunsw' ? 'h' : ''); if (key === gunKey) return; gunKey = key;
  const g = gunG, W = 256, H = 288, gim = GUN.mode === 'gimbal', hov = key.endsWith('h'); g.clearRect(0, 0, W, H); g.fillStyle = '#0a141c'; g.fillRect(0, 0, W, H); g.strokeStyle = hov ? '#ffffff' : '#6fc8ff'; g.lineWidth = hov ? 6 : 3; g.strokeRect(3, 3, W - 6, H - 6);
  g.textAlign = 'center'; g.fillStyle = '#8fa2b4'; g.font = '700 26px Oxanium, sans-serif'; g.fillText('GUNS', W / 2, 36);
  // the two positions, the lit one in amber
  g.font = '700 28px Oxanium, sans-serif'; g.fillStyle = gim ? '#ffb347' : '#4a5a68'; g.fillText('GIMBAL', W / 2 + 44, 82); g.fillStyle = gim ? '#4a5a68' : '#ffb347'; g.fillText('FIXED', W / 2 + 44, 168);
  // the lever: a slot and a bat handle thrown up or down
  g.fillStyle = '#1b2a36'; g.fillRect(48, 58, 26, 120); g.strokeStyle = '#3a4a58'; g.lineWidth = 2; g.strokeRect(48, 58, 26, 120);
  g.fillStyle = '#c9d3dc'; g.beginPath(); g.arc(61, 118, 13, 0, 7); g.fill(); g.strokeStyle = '#c9d3dc'; g.lineWidth = 10; g.lineCap = 'round'; g.beginPath(); g.moveTo(61, 118); g.lineTo(61, gim ? 66 : 170); g.stroke(); g.lineCap = 'butt';
  // the EO/IR lamp
  const lamp = GUN.st === 'lock' ? (GUN.on ? '#ff3b30' : '#5fe08a') : GUN.st === 'track' ? '#ffb347' : '#2a3a46', txt = dk ? 'EO/IR OFF' : GUN.st === 'lock' ? (GUN.on ? 'ON TARGET' : GUN.how + ' LOCK') : GUN.st === 'track' ? 'TRACKING' : 'EO/IR SEARCH';
  g.fillStyle = lamp; g.beginPath(); g.arc(40, 230, 16, 0, 7); g.fill(); g.textAlign = 'left'; g.font = '700 24px Oxanium, sans-serif'; g.fillStyle = GUN.st === 'search' ? '#8fa2b4' : lamp; g.fillText(txt, 66, 239);
  gunT.needsUpdate = true; }
gunPanelDraw();
{ const f = ptTargets; ptTargets = function () { const L = f(); gunPanelDraw(); L.push(gunPanel); return L; }; }
{ const f = ptWhat; ptWhat = function (hit) { if (hit.object === gunPanel) return { key: 'gunsw', enter: () => { gunKey = ''; }, act: () => gunToggle('switch') }; return f(hit); }; }

// ----- the gunsight shows the lock -----
const GUN_RING = Math.tan(GUN_CONE) * 1.6 / 1.3 * 1024;   // the cone's radius on the glass, in canvas pixels (hudPt's projection)
{ const f = drawHud; drawHud = function () { guard('hud', f); const g = hudG; gunPanelDraw(); if (S.dead || S.docked) { hudT.needsUpdate = true; return; }
  if (gunDocking()) { g.save(); g.textAlign = 'center'; g.font = '700 20px Oxanium, sans-serif'; g.fillStyle = '#5a6c7a'; g.fillText('EO/IR OFF  DOCKING', 512, 512 + GUN_RING + 30); g.restore(); hudT.needsUpdate = true; return; }
  const gim = GUN.mode === 'gimbal', lock = GUN.st === 'lock', col = lock ? (GUN.on ? '#ff3b30' : '#5fe08a') : GUN.st === 'track' ? '#ffb347' : '#7fd0ff', blink = (clockT * 4 % 1) < 0.6;
  g.save(); g.textAlign = 'center';
  if (gim) { g.strokeStyle = col; g.globalAlpha = lock ? 0.95 : 0.45; g.lineWidth = lock ? 4 : 2; g.setLineDash(lock ? [] : [14, 12]); g.beginPath(); g.arc(512, 512, GUN_RING, 0, 7); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
  if (lock) { g.strokeStyle = col; g.lineWidth = 4; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { g.beginPath(); g.moveTo(512 + a * 8, 512 + b * 8); g.lineTo(512 + a * 22, 512 + b * 22); g.stroke(); } }   /* the boresight cross itself goes green on lock */
  // the box on the tracked target
  if (GUN.c && GUN.st !== 'search' && (lock || blink)) { const rel = gunRel(GUN.c, _gn3); _gnq.copy(S.q).invert(); const v = hudPt(rel.normalize().applyQuaternion(_gnq));
    if (v && Math.abs(v[0] - 512) < 450 && Math.abs(v[1] - 512) < 450) { const s = 30; g.strokeStyle = col; g.lineWidth = 3;
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.beginPath(); g.moveTo(v[0] + a * s, v[1] + b * (s - 12)); g.lineTo(v[0] + a * s, v[1] + b * s); g.lineTo(v[0] + a * (s - 12), v[1] + b * s); g.stroke(); }
      g.fillStyle = col; g.font = '700 20px Oxanium, sans-serif'; g.fillText(lock ? GUN.how + ' LOCK' : 'TRACK', v[0], v[1] - s - 8); } }
  // shield and armour bars under each tracked enemy, on the glass where you are looking (Tov, BD): your target and the EO/IR head's track
  for (const c of new Set([target, GUN.c])) { const e = c && gunEnt(c); if (!e || e.dead || e.fac !== 'mid' || !e.shMax || !c.obj.visible) continue;
    const rel = gunRel(c, _gn3); _gnq.copy(S.q).invert(); const v = hudPt(rel.normalize().applyQuaternion(_gnq)); if (!v || Math.abs(v[0] - 512) > 430 || Math.abs(v[1] - 512) > 400) continue;
    const x = v[0] - 40, y = v[1] + 40, hit = clockT - (e.lastHit || -9) < 0.4;
    for (const [i, f, cl] of [[0, e.sh / e.shMax, '#7fd0ff'], [1, e.hl / e.hlMax, e.hl < e.hlMax * 0.4 ? '#ff3b30' : '#ffb347']]) { g.fillStyle = 'rgba(10,20,28,0.7)'; g.fillRect(x, y + i * 12, 80, 8);
      g.fillStyle = cl; g.fillRect(x, y + i * 12, 80 * clamp(f, 0, 1), 8); g.strokeStyle = hit ? '#ffffff' : 'rgba(160,200,230,0.6)'; g.lineWidth = 1; g.strokeRect(x, y + i * 12, 80, 8); } }
  // where the guns point, when the gimbals have moved them off the nose
  if (gim && GUN.aim.angleTo(_gn3.set(0, 0, -1)) > 0.004) { const v = hudPt(GUN.aim); if (v) { g.strokeStyle = col; g.lineWidth = 3; g.beginPath(); g.moveTo(v[0] - 10, v[1] - 10); g.lineTo(v[0] + 10, v[1] + 10); g.moveTo(v[0] + 10, v[1] - 10); g.lineTo(v[0] - 10, v[1] + 10); g.stroke(); } }
  // the mode and the head's state, under the ring
  g.font = '700 22px Oxanium, sans-serif'; g.fillStyle = gim ? col : '#7fd0ff'; g.fillText(gim ? 'GIMBAL  ' + (lock ? (GUN.on ? 'ON TARGET' : GUN.how + ' LOCK') : GUN.st === 'track' ? 'TRACKING' : 'EO/IR SEARCH') : 'FIXED' + (lock ? '  ' + GUN.how + ' LOCK' : ''), 512, 512 + GUN_RING + 30);
  g.restore(); hudT.needsUpdate = true; }; }

// ----- the guide and voice -----
GUIDE.push(['Guns FIXED / GIMBAL', '6', '', 'GUNS switch left of the gunsight, or say "guns fixed"']);
VC_CMDS.push(['WEAPONS', 'guns gimbal / guns fixed', /^((set|switch|select) )?(the )?(guns?|cannons?) (to )?(gimbal|gimbals|gimballed|gimble|gimbaled|auto|fixed|fix|boresight)$|^(gimbal|gimballed|gimbaled|gimble|fixed|boresight) (guns?|cannons?)$/,
  m => { const w = m[6] || m[7]; gunSet(/^(fixed|fix|boresight)$/.test(w) ? 'fixed' : 'gimbal', 'voice'); }]);
VC_FIXED.push('guns gimbal', 'guns fixed');
if (Q.has('debug')) window.__gun = { GUN, GUN_TUR, gunSet, gunToggle, gunTrack, gunPanel, gunPanelDraw, cone: GUN_CONE / D2R, ring: GUN_RING };
