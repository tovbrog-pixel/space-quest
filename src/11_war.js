// ---------- combat: guns and bolts, damage, explosions, fighter AI for the Kinor patrol and Midianite Orev raiders ----------
// Everything that can be shot is an entity: { obj, fac: 'isr' | 'mid', kind, sh, shMax, hl, hlMax, r, ... }. The player is S.
// Positions are world coordinates (the world group is shifted by -S.pos), so bolts live in the world group too.
// gun: the player's guns, faster than the AI lasers since 7 Dec 2026 (1600 m/s, 3.5 km reach) and lighter per shot, so a raider takes 5 to 10 s of good shooting
const BOLT = { gun: { speed: 1600, life: 2.2, dmg: 45, len: 26, col: 0x7fd4ff, cls: 'en' }, laser: { speed: 1100, life: 2.2, dmg: 60, len: 22, col: 0x7fd4ff, cls: 'en' }, tracer: { speed: 760, life: 2.6, dmg: 24, len: 10, col: 0xffb35a, cls: 'ki' },
  pulse: { speed: 900, life: 2.4, dmg: 34, len: 16, col: 0xff5a9a, cls: 'en' } };   /* pulse (CL): the energy gun one raider in three carries. CC: cls is the damage class, energy or kinetic (12_zzzzzzzzarm.js) */
const bolts = []; const boltMesh = {};
const boltHalo = {};
function boltKind(k) { const m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.5, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(BOLT[k].col).multiplyScalar(5), toneMapped: false }), 400);
  m.count = 0; m.frustumCulled = false; world.add(m); boltMesh[k] = m;
  // a soft halo round each bolt so it still reads at a few hundred metres
  const h = new THREE.InstancedMesh(new THREE.BoxGeometry(1.8, 1.8, 1.15), new THREE.MeshBasicMaterial({ color: new THREE.Color(BOLT[k].col).multiplyScalar(1.4), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), 400);
  h.count = 0; h.frustumCulled = false; world.add(h); boltHalo[k] = h; }
for (const k of Object.keys(BOLT)) boltKind(k);
// sparks and debris: one additive point cloud
const SPARKS = 600, spPos = new Float32Array(SPARKS * 3), spVel = new Float32Array(SPARKS * 3), spLife = new Float32Array(SPARKS), spCol = new Float32Array(SPARKS * 3);
const spGeo = new THREE.BufferGeometry(); spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3)); spGeo.setAttribute('color', new THREE.BufferAttribute(spCol, 3));
const sparks = new THREE.Points(spGeo, new THREE.PointsMaterial({ size: 1.6, vertexColors: true, map: glowTex(0xffffff), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
sparks.frustumCulled = false; world.add(sparks); let spNext = 0;
function spark(p, n, speed, col, life = 0.8) { const c = new THREE.Color(col); for (let i = 0; i < n; i++) { const j = spNext = (spNext + 1) % SPARKS;
  spPos[j * 3] = p.x; spPos[j * 3 + 1] = p.y; spPos[j * 3 + 2] = p.z; const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(speed * (0.3 + Math.random()));
  spVel[j * 3] = v.x; spVel[j * 3 + 1] = v.y; spVel[j * 3 + 2] = v.z; spLife[j] = life * (0.5 + Math.random() * 0.8); spCol[j * 3] = c.r * 3; spCol[j * 3 + 1] = c.g * 3; spCol[j * 3 + 2] = c.b * 3; } }
const flashes = [];
function flash(p, size, col, life) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(col), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
  s.position.copy(p); s.scale.setScalar(size * 0.3); world.add(s); flashes.push({ s, t: 0, life, size }); }
// ----- entities -----
const ENTS = [];
function addEnt(obj, o) { const e = Object.assign({ obj, sh: 0, shMax: 0, hl: 1000, hlMax: 1000, r: 10, vel: new THREE.Vector3(), lastHit: -99, dead: false }, o); e.sh = e.shMax; e.hl = e.hlMax; ENTS.push(e); obj.userData.ent = e; return e; }
// shields and hull: fighters can die; freighters can be shot up; capital ships and the station only register hits (for now)
for (const c of CONTACTS) { if (c.plan === 'gate') continue;
  const big = c.obj === station ? { shMax: 1e9, hlMax: 1e9, kind: 'station' } : c.kind === 'W' ? { shMax: 4e4, hlMax: 1.5e5, kind: 'capital' } : c.F ? { shMax: 1500, hlMax: 3000, kind: 'freighter', r: 45 } : null;
  if (big) c.ent = addEnt(c.obj, Object.assign({ fac: 'isr', contact: c, r: c.r, F: c.F }, big)); }
// ----- fighter flight and AI -----
const FIGHTER = { rate: 1.25, angAcc: 3.2, acc: 70, cruise: 210, max: 330,
  // raiders (build BC, Tov 11 Dec 2026: "very difficult to get a fighter in front of me"): top rate 1.05 rad/s (60 deg/s, was 72), and a turn limited by
  // sideways acceleration, so rate = midG / speed: 60 deg/s up to 180 m/s, 52 at cruise 210, 33 at 330. A fast raider turns wide; your pitch is 66 deg/s at any speed. First pass.
  midRate: 1.05, midG: 190 };
const _fa = new THREE.Vector3(), _ff = new THREE.Vector3(), _fu = new THREE.Vector3(), _fw = new THREE.Vector3(), _fq = new THREE.Quaternion();
function flyFighter(e, dt, want, spdWant) { const q = e.obj.quaternion; _ff.set(0, 0, -1).applyQuaternion(q); _fu.set(0, 1, 0).applyQuaternion(q);
  _fa.crossVectors(_ff, want); let sn = _fa.length(); const cs = _ff.dot(want); if (sn < 1e-6) { if (cs > 0) _fa.set(0, 0, 0); else { _fa.copy(_fu); sn = 1; } }
  const ang = Math.atan2(sn, cs); const RATE = e.calm ? e.calmRate || 0.16 : e.fac === 'mid' ? Math.min(FIGHTER.midRate, FIGHTER.midG / Math.max(60, e.spd || 0)) : FIGHTER.rate, AACC = e.calm ? 0.6 : FIGHTER.angAcc; /* a flight that is not fighting flies smoothly: 2 g turns, no snap */ _fw.copy(_fa).normalize().multiplyScalar(Math.min(RATE, Math.sqrt(2 * AACC * ang) * 0.9));
  // bank into the turn like an aircraft: roll so the lift vector points into the turn
  const side = _fa.lengthSq() > 1e-8 ? _fa.clone().cross(_ff).normalize() : null;
  const upWant = side && ang > 0.05 ? _fu.clone().lerp(side.negate(), Math.min(1, ang * 1.5)).normalize() : new THREE.Vector3(0, 1, 0).addScaledVector(_ff, -_ff.y).normalize();
  const roll = Math.atan2(new THREE.Vector3().crossVectors(_fu, upWant).dot(_ff), _fu.dot(upWant)); _fw.addScaledVector(_ff, clamp(roll * 2.5, -2.2, 2.2));
  _fa.copy(_fw).sub(e.w); const st = AACC * dt * 1.6; if (_fa.length() > st) _fa.setLength(st); e.w.add(_fa);
  const wl = e.w.length(); if (wl > 1e-7) { _fq.setFromAxisAngle(_fa.copy(e.w).divideScalar(wl), wl * dt); q.premultiply(_fq).normalize(); }
  e.spd += clamp(spdWant - e.spd, -FIGHTER.acc * dt * 1.5, FIGHTER.acc * dt); _ff.set(0, 0, -1).applyQuaternion(q);
  e.vel.lerp(_ff.clone().multiplyScalar(e.spd), 1 - Math.exp(-dt * 2.5)); e.obj.position.addScaledVector(e.vel, dt); return ang; }
function makeFighter(obj, fac, o = {}) { return addEnt(obj, Object.assign({ fac, kind: 'fighter', shMax: fac === 'mid' ? 260 : 400, hlMax: fac === 'mid' ? 380 : 500, r: 8, w: new THREE.Vector3(), spd: 150,
  st: 'patrol', t: 0, tgt: null, fireT: 0, burst: 0, breakDir: null, gun: 0 }, o)); }
// Kinor patrol: now flown by the AI, still on its outer loop until something needs fighting
const LOOP = [...Array(8)].map((_, k) => { const a = k * Math.PI / 4; return new THREE.Vector3(Math.cos(a) * 5040, 600 + Math.sin(2 * a) * 300, Math.sin(a) * 4200 - 300); });
patrol.forEach((p, i) => { const e = makeFighter(p, 'isr', { contact: CONTACTS.find(c => c.obj === p), wp: i * 4, spd: 190 }); p.position.copy(LOOP[e.wp]).add(new THREE.Vector3(i * 40, i * 30, 0)); p.lookAt(LOOP[(e.wp + 1) % 8]); p.rotateY(Math.PI); });
// player state for combat
Object.assign(S, { gunE: 1, gunT: 0, gunSide: 0, ff: 0, ffT: -99, rogue: false, dead: 0, money: 0, kills: 0, hitT: -99, hurtT: -99 });
// The trigger fires the guns in pairs: both wingtip cannons together, then both chin guns, and round again. Each pair flashes at its muzzles.
// (Before, one gun fired at a time in rotation, so the outboard cannons were easy to miss.) Rate and energy per bolt are unchanged.
function playerFire(dt, trigger) { S.gunT -= dt; S.gunE = Math.min(1, S.gunE + dt * 0.22); for (const m of MUZZLES) m.material.opacity *= Math.exp(-dt * 26);
  if (!trigger || S.gunT > 0 || S.gunE < 0.1 || S.dead || S.lane || S.docked) return; S.gunT = 0.22; S.gunE -= 0.1; S.kick = 1; buzz(1, 170, 0.55);   /* one call: a hard kick in the gun hand, a lighter one in the other. Two calls in a row let the second, weaker pulse replace the first on the gun hand, which is why the kick went missing. */
  const mounts = [[3.35, -0.6, -2.6], [-3.35, -0.6, -2.6], [0.95, -0.52, -6.3], [-0.95, -0.52, -6.3]], pair = (S.gunSide = (S.gunSide + 1) % 2) * 2;
  const f = new THREE.Vector3(0, 0, -1).applyQuaternion(S.q);
  for (const i of [pair, pair + 1]) { const p = new THREE.Vector3(...mounts[i]).applyQuaternion(S.q).add(S.pos);
    // the guns cross at the tracked target's lead range, or 700 m ahead with no target in reach
    const aim = S.pos.clone().addScaledVector(f, S.aimD || 700).sub(p).normalize(); shoot('gun', p, aim, S.vel, 'player'); S.shots = (S.shots || 0) + 1; MUZZLES[i].material.opacity = 1; }
  sound.cue('cannon'); }
function shoot(kind, p, dir, baseVel, owner) { if (bolts.length > 380) bolts.shift(); const B = BOLT[kind]; bolts.push({ kind, p: p.clone(), v: dir.clone().multiplyScalar(B.speed).add(baseVel), life: B.life, owner, dmg: B.dmg }); }
// ----- damage -----
let hurtSrc = 'gun';   /* what the next hurt() comes from: 'gun', or 'msl' while a missile hits, so the log can tell gun kills from missile kills */
function hurt(e, dmg, by, at) { if (e.dead) return; e.lastHit = clockT; if (by === 'player') { S.hitT = clockT; e.aggro = clockT; e.byPlayer = (e.byPlayer || 0) + dmg; if (hurtSrc === 'gun') { if (e.gT0 == null) { e.gT0 = clockT; e.gS0 = (S.shots || 0) - 1; } e.gHits = (e.gHits || 0) + 1; } }   /* gT0, gS0, gHits: the kill-time line in the log */
  const sp = armSplit(e.sh, dmg, hurtCls), s = sp.s; e.sh -= s; dmg = sp.h; e.hl -= dmg; armSurge(e, s, e.shMax); if (by === 'player' && ARM.tally.out[hurtCls] != null) ARM.tally.out[hurtCls]++;   /* CC: energy loads the shield, kinetic mostly passes it */ spark(at, dmg > 0 ? 10 : 6, dmg > 0 ? 60 : 30, dmg > 0 ? 0xffa040 : 0x8fd8ff, 0.5); damageFx(e, s, dmg, by, at);
  if (by === 'player' && e.fac === 'isr') friendlyFire(e, s + dmg);
  if (e.hl <= 0 && e.kind !== 'station' && e.kind !== 'capital') kill(e, by); }
function friendlyFire(e, dmg) { S.ff += dmg; if (clockT - S.ffT > 20) { S.ffT = clockT; radioQ.length = 0; radioId('w_check'); say('Check fire: friendly ship hit'); }
  if (!S.rogue && (S.ff > 1500 || e.hl <= 0)) { S.rogue = true; radioId('w_rogue'); say('You are now hostile to the Israelite fleet'); } }
function kill(e, by) { if (by === 'player' && hurtSrc === 'msl') log('missile kill: ' + ((e.contact && e.contact.name) || e.kind) + (e.gHits ? ', after ' + e.gHits + ' gun hits' : '')); else if (by === 'player' && e.gT0 != null) log('gun kill: ' + ((e.contact && e.contact.name) || e.kind) + ' in ' + (clockT - e.gT0).toFixed(1) + ' s from first hit, ' + e.gHits + ' hits of ' + ((S.shots || 0) - e.gS0) + ' shots'); e.gT0 = null; e.gHits = 0; e.dead = true; const p = e.obj.position.clone(); flash(p, e.r * 9, 0xffb060, 1.2); flash(p, e.r * 4, 0xffffff, 0.35); spark(p, 90, e.r * 6, 0xff8a3a, 1.6); spark(p, 40, e.r * 3, 0x9a9a9a, 2.5);
  sound.cue('boom', p); e.obj.visible = false; if (e.F) { e.F.state = 'away'; e.F.t = 120; e.hl = e.hlMax; e.sh = e.shMax; e.dead = false; }
  if (e.contact) { const i = CONTACTS.indexOf(e.contact); if (e.fac === 'mid' && i >= 0) CONTACTS.splice(i, 1); if (target === e.contact) target = null; }
  if (by === 'player' && e.fac === 'mid' && e.kind === 'fighter' && !e.drone) { S.kills++; S.money += 400; say('Raider destroyed.'); }
  if (e.onKill) e.onKill(by);
  if (e.fac === 'isr' && e.kind === 'fighter') { e.respawn = clockT + 90; } }
function playerHurt(dmg, at) { if (S.dead) return; S.hurtT = clockT; S.hurtDir = at.clone().sub(S.pos).applyQuaternion(S.q.clone().invert()).normalize(); const cap = shopShield(), sh = S.shield * cap, sp = armSplit(sh, dmg, hurtCls), s = sp.s; S.shield = (sh - s) / cap; dmg = sp.h; armSurge(S, s, cap);   /* CC: 600, or 750 with the shield coil fitted */ { const T = ARM.tally[hurtCls]; if (T) { T.n++; T.sh += s; T.hl += dmg; } }
  S.armor = Math.max(0, S.armor - dmg / 800); spark(at, 8, 25, dmg > 0 ? 0xffa040 : 0x8fd8ff, 0.4); sound.cue(dmg > 0 ? 'hitIn' : 'shieldHit');
  if (S.armor <= 0) eject(); }
function eject() { const why = S.lastHurt && clockT - S.lastHurt.t < 2 ? S.lastHurt.why : 'hit by ' + ({ en: 'energy fire', ki: 'kinetic rounds', ex: 'an explosion', th: 'heat' }[hurtCls] || 'fire'); S.lostWhy = why; S.lostAt = S.pos.clone();
  log('YOU: Gidon lost, ' + why + ', at ' + (S.pos.distanceTo(BAY.c) / 1000).toFixed(1) + ' km from Shilo; escape pod away, recovery to Shilo in 4 s');   /* CK (CJ flight: Tov died with no line in the log and found himself beside Yehoshua: "How did I suddenly end up right next to the battleship?") */
  S.dead = Math.max(clockT, 0.001); flash(S.pos.clone(), 60, 0xffb060, 1.2); spark(S.pos.clone(), 80, 50, 0xff8a3a, 1.6); sound.cue('boom'); say('EJECT. ' + S.lostWhy.charAt(0).toUpperCase() + S.lostWhy.slice(1) + '. Your Gidon is lost. Recovery to Shilo.');
  radioQ.length = 0; radioId('w_eject'); S.spd = 0; S.vel.multiplyScalar(0.1); S.thr = 0; }
// ----- raids -----
const raid = { next: 75, active: false, list: [], called: false };
// CL (Tov, 22 Dec: "Combat fixes"): raidPlan() in 14_zzcl.js picks how many raiders come, from where, and which hauler they stop. Until CK it was always three raiders at gate three.
function spawnRaid() { const R = raidPlan(), n = R.n; raid.active = true; raid.fleeCalled = false; raid.list = []; raidSet(R); raidCalls(); scrambleAlert(); listRaid(true);
  const off = Math.floor(Math.random() * 3);   /* which of each three raiders carries the energy gun */
  for (let i = 0; i < n; i++) { const o = buildOrev(); world.add(o); const p = R.from.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2000, (Math.random() - 0.5) * 900, (Math.random() - 0.5) * 2000)), en = (i + off) % 3 === 0;
    o.position.copy(p); o.lookAt(R.site); o.rotateY(Math.PI);
    const c = { name: 'Orev ' + (i + 1), he: 'עורב', cls: en ? 'Midianite raider with energy guns, 12 m' : 'Midianite raider, 12 m', obj: o, kind: 'F', emit: 0.35, sweep: 1.8 + i * 0.3, r: 7, plan: 'fighter', sq: { mode: 'silent', code: '', call: 'OREV', type: 'Raider', fac: 'Midian' } };
    CONTACTS.push(c); const e = makeFighter(o, 'mid', { contact: c, spd: 240, st: 'hunt', en, raider: true }); c.ent = e; raid.list.push(e); } }
function raidCalls() { radioQ.length = 0; raidSay(); }   /* the recorded lines all said "gate three"; 14_zzcl.js names the place */
function updateRaid(dt) { if (paused || SHOT) return;
  if (!raid.active) { if (!TUT.on) raid.next -= dt; if (raid.next <= 0 && raidReady(dt)) spawnRaid(); return; }
  if (raid.list.every(e => e.dead || e.gone)) { raid.active = false; raid.next = 150 + Math.random() * 120; listRaid(false); radioId('w_clear'); raidOver();
    raid.list.forEach(e => world.remove(e.obj)); for (let i = ENTS.length - 1; i >= 0; i--) if (raid.list.includes(ENTS[i])) ENTS.splice(i, 1); } }   /* only this raid's own ships: clearing every Midianite here used to drop the Zevach from play, so nothing could hit her */
// ----- AI brain -----
const _ap = new THREE.Vector3(), _ad = new THREE.Vector3();
function enemiesOf(e) { const out = [];
  if (e.fac === 'mid') { for (const x of ENTS) if (!x.dead && !x.down && x.fac === 'isr' && (x.kind === 'fighter' || x.kind === 'freighter') && x.obj.visible) out.push(x); if (!S.dead) out.push(PLAYER); }
  else { for (const x of ENTS) if (!x.dead && !x.gone && !x.drone && x.fac === 'mid') out.push(x); if (S.rogue && !S.dead) out.push(PLAYER); }
  return out; }
const PLAYER = { isPlayer: true, get obj() { return { position: S.pos, visible: true }; }, get vel() { return S.vel; }, r: 8, fac: 'player' };
function aiFighter(e, dt) {
  if (e.gone || e.drone || e.down) return;   // the check-ride drone is flown by the tutorial; a raider that ran for deep space is out of the fight; without this its departure call repeated every frame
  if (e.dead) { if (e.respawn && clockT > e.respawn) { e.dead = false; e.respawn = 0; e.hl = e.hlMax; e.sh = e.shMax; if (e.flt) { e.down = true; e.obj.visible = false; } else { e.obj.visible = true; e.obj.position.copy((e.loop || LOOP)[0]); } e.st = 'patrol'; } return; }
  if (e.bay) { railStep(e, dt); return; }   // flying a fixed lane in or out of the fighter bay (11_xbay.js)
  e.t -= dt; e.fireT -= dt; e.sh = Math.min(e.shMax, e.sh + dt * (clockT - e.lastHit > 6 ? e.shMax * 0.05 : 0));
  const P = e.obj.position; let want = null, spd = FIGHTER.cruise; e.calm = false; e.noAvoid = false;
  // choose a target: raiders prefer freighters unless the player is close or has shot them; the patrol hunts raiders (and you, if you turn)
  if (!e.tgt || e.tgt.dead || e.tgt.gone || (e.tgt.isPlayer && S.dead) || e.t < -8) { const list = enemiesOf(e); let best = null, bd = e.fac === 'mid' ? 12000 : e.flt ? flightReach(e) : e.leash ? (e.obj.position.distanceTo(e.home.position) < e.leash ? 5000 : 0) : raid.active ? 25000 : 9000;   // a ship's own flight stays in its sector     // Shilo vectors the patrol onto a reported raid
    for (const x of list) { let d = x.obj.position.distanceTo(P); if (x.isPlayer && e.fac === 'mid') d *= (clockT - (e.aggro || -99) < 20) ? 0.3 : 1.3; if (x.kind === 'freighter') d *= 0.8; if (d < bd) { bd = d; best = x; } }
    if (e.flt && e.flt.wing === e && wingUp(e.flt.lead)) best = bd > 0 || e.flt.phase === 'rtb' ? wingTarget(e, list) : null;
    e.tgt = best; e.t = 0; if (best && e.st === 'patrol') e.st = 'attack'; if (!best && e.fac === 'isr') e.st = 'patrol'; }
  if (e.fac === 'mid' && e.hl < e.hlMax * 0.25 && e.st !== 'flee') { e.st = 'flee'; e.fleeDir = P.clone().sub(station.position).normalize(); }
  if (e.st === 'flee') { want = e.fleeDir; spd = FIGHTER.max; if (P.distanceTo(S.pos) > 14000) { e.gone = true; e.obj.visible = false; const i = CONTACTS.indexOf(e.contact); if (i >= 0) CONTACTS.splice(i, 1); if (target === e.contact) target = null; if (!raid.fleeCalled) { raid.fleeCalled = true; radioId('w_flee'); }   /* BM: Kinor calls the first runner of a raid only; in BL the same line played for every raider that ran */ } }
  else if ((e.st === 'patrol' || !e.tgt || bayHeld(e)) && e.flt) { const fs = flightSteer(e, dt); if (!fs) return; want = fs.want; spd = fs.spd; e.calm = fs.calm; }
  else if (e.st === 'patrol' || !e.tgt) { const LP = e.loop || LOOP; e.wp = e.wp || 0; if (P.distanceTo(LP[e.wp]) < 400) e.wp = (e.wp + 1) % 8; want = _ad.copy(LP[e.wp]).sub(P).normalize().clone(); spd = 190; }
  else if (e.st === 'break') { want = e.breakDir; spd = FIGHTER.max; if (e.t < -2.6) { e.st = 'attack'; e.t = 0; } }
  else { // attack: lead the target, fire in bursts when the nose is on
    const T = e.tgt, tp = T.obj.position, d = tp.distanceTo(P), gunK = e.fac === 'mid' ? (e.en ? 'pulse' : 'tracer') : 'laser', B = BOLT[gunK], tof = d / B.speed;
    _ap.copy(tp).addScaledVector(T.vel || new THREE.Vector3(), tof).sub(e.vel.clone().multiplyScalar(tof)); want = _ad.copy(_ap).sub(P).normalize().clone();
    spd = d > 1800 ? FIGHTER.max : clamp(((T.vel && T.vel.length()) || 0) + 60, 140, FIGHTER.max);
    const f = new THREE.Vector3(0, 0, -1).applyQuaternion(e.obj.quaternion), off = Math.acos(clamp(f.dot(want), -1, 1));
    if (d < (e.fac === 'isr' ? 1700 : 1400) && off < (e.fac === 'isr' ? 0.1 : 0.07) && e.fireT <= 0)   /* fleet gunnery is a little better than a raider's, so a pair wins its fights in a few minutes */
    { if (e.burst <= 0) e.burst = 0.9; }
    if (e.burst > 0) { e.burst -= dt; if (e.fireT <= 0) { e.fireT = e.fac === 'mid' ? 0.13 : 0.16; e.gun = 1 - e.gun;
      const m = e.fac === 'mid' ? [e.gun ? 0.45 : -0.45, -0.25, -6.8] : [e.gun ? 3.35 : -3.35, -0.6, -2.6];
      const p = new THREE.Vector3(...m).applyQuaternion(e.obj.quaternion).add(P), err = (e.fac === 'mid' ? 0.016 : 0.01) * ewAimErr(e);   /* ewAimErr: your jamming on its fire-control band (11_xew.js); 1 when not jammed */
      const dir = want.clone().add(new THREE.Vector3((Math.random() - 0.5) * err, (Math.random() - 0.5) * err, (Math.random() - 0.5) * err)).normalize();
      shoot(gunK, p, dir, e.vel, e); sound.cue(gunK === 'tracer' ? 'tracer' : 'laser', p); }
      if (e.burst <= 0) e.fireT = 0.5 + Math.random() * 0.5; }
    if (d < 260 || (clockT - e.lastHit < 0.6 && Math.random() < dt * 2)) { e.st = 'break'; e.t = 0; const r = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5);
      e.breakDir = r.addScaledVector(want, -r.dot(want)).normalize().addScaledVector(want, 0.3).normalize(); } }
  if (e.fac === 'mid' && want && e.st !== 'patrol' && e.st !== 'flee' && !e.calm) want = raiderJink(e, dt, want);
  flyFighter(e, dt, want, spd);
  // keep fighters out of the big hulls
  if (!e.noAvoid) fighterAvoid(e, dt);   // along the hull's surface normal; inside the fighter bay, held off the walls (11_xbay.js)
  for (const gl of e.obj.userData.glows || []) gl.material.opacity = 0.5 + 0.5 * clamp(e.spd / FIGHTER.max, 0, 1); }
// ----- raider jinks (build BC, Tov 11 Dec 2026): random jinks within the turn limits, more often the more experienced the pilot -----
// Each raider gets an experience at first sight: rookie 0.2, regular 0.5 or veteran 0.9 (40/40/20). A jink throws its heading 15 to 45 deg off for 0.5 to 1.4 s;
// flyFighter's turn limit (midRate, midG) still caps how hard it can follow that. With you inside 3 km and your nose within 25 deg of it, a veteran jinks about
// every 1.4 s and a rookie about every 3.5 s; otherwise a third as often.
const RXP = [[0.2, 'rookie'], [0.5, 'regular'], [0.9, 'veteran']];
function raiderXp(e) { if (e.xp == null) { const r = Math.random(); e.xp = r < 0.4 ? 0.2 : r < 0.8 ? 0.5 : 0.9; } return e.xp; }
function raiderJink(e, dt, want) { const xp = raiderXp(e), P = e.obj.position, rel = _ad.copy(P).sub(S.pos), d = rel.length();
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(S.q), threat = !S.dead && d < 3000 && fwd.dot(rel.divideScalar(d || 1)) > Math.cos(25 * Math.PI / 180);
  if (e.jk && clockT < e.jk.end) return want.clone().addScaledVector(e.jk.v, e.jk.k).normalize();
  const every = (4.2 - 3.1 * xp) * (threat ? 1 : 3); if (Math.random() < dt / every) {
    const r = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5); r.addScaledVector(want, -r.dot(want)).normalize();
    const a = (15 + Math.random() * 30) * Math.PI / 180; e.jk = { v: r, k: Math.tan(a), end: clockT + 0.5 + Math.random() * 0.9 }; e.jinks = (e.jinks || 0) + 1; }
  return want; }
{ const f = spawnRaid; spawnRaid = function () { const r = f.apply(this, arguments); try { const n = { rookie: 0, regular: 0, veteran: 0 }; for (const e of raid.list) n[RXP.find(x => x[0] === raiderXp(e))[1]]++;
  log('raid pilots: ' + n.veteran + ' veteran, ' + n.regular + ' regular, ' + n.rookie + ' rookie'); } catch (err) {} return r; }; }
// ----- per-frame update -----
const _bm = new THREE.Matrix4(), _bq = new THREE.Quaternion(), _bs = new THREE.Vector3(), _bz = new THREE.Vector3(0, 0, 1), _seg = new THREE.Vector3(), _rel = new THREE.Vector3();
function segHit(p0, d, len, c, r) { _rel.copy(c).sub(p0); const t = clamp(_rel.dot(d), 0, len); return _rel.addScaledVector(d, -t).lengthSq() < r * r ? t : -1; }
function updateWar(dt) {
  if (paused && !SHOT) return;
  guard('flights', updateFlights, dt); guard('damage', updateDamage, dt);   /* CJ: own guards, so a fault in one fighter or flight cannot skip damage or the rest */
  for (const e of ENTS) if (e.kind === 'fighter') guard('ai', aiFighter, e, dt); else if (e.F) e.vel.copy(e.F.vel);
  guard('raid', updateRaid, dt);
  if (S.dead && clockT - S.dead > 4) { S.dead = 0; S.shield = S.armor = 1; S.gunE = 1; S.rogue = false; S.ff = 0; reset(); say('Recovered to Shilo after the loss (' + (S.lostWhy || 'unknown cause') + '). A replacement Gidon is waiting.'); msgT = 10; log('YOU: recovered to Shilo in a replacement Gidon'); }
  // bolts: move, test along the path, draw
  const counts = {}; for (const k in BOLT) counts[k] = 0;
  for (let i = bolts.length - 1; i >= 0; i--) { const b = bolts[i]; b.life -= dt; if (b.life <= 0) { bolts.splice(i, 1); continue; }
    const len = b.v.length() * dt; _seg.copy(b.v).normalize(); let hit = false;
    for (const e of ENTS) { if (e.dead || e === b.owner || !e.obj.visible || e.kind === 'station' || e.kind === 'capital') continue; if (b.owner !== 'player' && b.owner.fac === e.fac) continue;
      const t = segHit(b.p, _seg, len, e.obj.position, e.r); if (t >= 0) { hurtCls = armCls(b.kind); hurt(e, b.dmg, b.owner === 'player' ? 'player' : 'ai', b.p.clone().addScaledVector(_seg, t)); hurtCls = 'ram'; if (b.owner === 'player') sound.cue('hitOut'); hit = true; break; } }
    if (!hit && b.owner !== 'player' && !S.dead && (b.owner.fac === 'mid' || S.rogue)) { const t = segHit(b.p, _seg, len, S.pos, 7); if (t >= 0) { hurtCls = armCls(b.kind); playerHurt(b.dmg, b.p.clone().addScaledVector(_seg, t)); hurtCls = 'ram'; hit = true; } }
    if (!hit) for (const so of SOLIDS) { const end = b.p.clone().addScaledVector(_seg, len); if (end.distanceTo(so.o.position) > 3500) continue; const lp = so.o.worldToLocal(end.clone().add(world.position));
      if (so.sd(lp) < 0) { spark(end, 6, 30, 0xffc080, 0.5); const e = so.o.userData.ent; if (e && b.owner === 'player') { hurtCls = armCls(b.kind); hurt(e, b.dmg, 'player', end); hurtCls = 'ram'; } hit = true; break; } }
    if (hit) { bolts.splice(i, 1); continue; }
    b.p.addScaledVector(b.v, dt); const B = BOLT[b.kind], m = boltMesh[b.kind];
    _bq.setFromUnitVectors(_bz, _seg); _bs.set(B.w || 1, B.w || 1, B.len); _bm.compose(b.p, _bq, _bs); boltHalo[b.kind].setMatrixAt(counts[b.kind], _bm); m.setMatrixAt(counts[b.kind]++, _bm); }
  for (const k in counts) { for (const M of [boltMesh[k], boltHalo[k]]) { M.count = counts[k]; M.instanceMatrix.needsUpdate = true; } }
  for (let j = 0; j < SPARKS; j++) { if (spLife[j] <= 0) continue; spLife[j] -= dt; const f = spLife[j] <= 0 ? 0 : 1;
    spPos[j * 3] += spVel[j * 3] * dt; spPos[j * 3 + 1] += spVel[j * 3 + 1] * dt; spPos[j * 3 + 2] += spVel[j * 3 + 2] * dt; if (!f) { spCol[j * 3] = spCol[j * 3 + 1] = spCol[j * 3 + 2] = 0; } else { spCol[j * 3] *= 0.985; spCol[j * 3 + 1] *= 0.975; spCol[j * 3 + 2] *= 0.97; } }
  spGeo.attributes.position.needsUpdate = true; spGeo.attributes.color.needsUpdate = true;
  for (let i = flashes.length - 1; i >= 0; i--) { const f = flashes[i]; f.t += dt; const k = f.t / f.life; if (k >= 1) { world.remove(f.s); flashes.splice(i, 1); continue; }
    f.s.scale.setScalar(f.size * (0.3 + 0.7 * Math.sqrt(k))); f.s.material.opacity = 1 - k; } }
// lead pipper for the HUD: where to aim so the lasers meet the target
function leadPoint(c) { const e = c && (c.ent || c.obj.userData.ent); if (!e) return null; const tp = c.obj.position, d = tp.distanceTo(S.pos); if (d > BOLT.gun.speed * BOLT.gun.life) return null;
  const tof = d / BOLT.gun.speed; return tp.clone().addScaledVector(e.vel || new THREE.Vector3(), tof).addScaledVector(S.vel, -tof).addScaledVector(e._ac || new THREE.Vector3(), 0.5 * tof * tof); }   /* e._ac: the target's turn, from updateLead */
