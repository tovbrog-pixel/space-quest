// ---------- fleet weapons: homing missiles and torpedoes, warship gunnery, and the Midianite raider frigate Zevach ----------
// Runs after 11_war.js. Bolts fly straight (11_war.js); the things here steer.
Object.assign(BOLT, {
  shell: { speed: 950, life: 16, dmg: 260, len: 34, w: 3.2, col: 0xffe2a8, cls: 'ki' },      // main-battery round
  beam: { speed: 1500, life: 3.4, dmg: 130, len: 46, w: 1.3, col: 0x7fd4ff, cls: 'en' },     // twin energy turret
  pd: { speed: 950, life: 1.9, dmg: 14, len: 9, w: 0.8, col: 0xffd890, cls: 'ki' } });        // point-defence cannon
for (const k of ['shell', 'beam', 'pd']) boltKind(k);

// ----- homing rounds -----
const HOMER = {
  msl: { v0: 140, acc: 430, vmax: 980, turn: 2.3, life: 11, dmg: 720, fuse: 14, len: 2.5, r: 0.11, glow: 7, col: 0xffc890 },   /* glow 3.2 until 7 Dec 2026: too small to follow from the cockpit */      // your wing missile
  smsl: { v0: 90, acc: 300, vmax: 820, turn: 1.3, life: 26, dmg: 450, fuse: 40, len: 6, r: 0.4, glow: 9, col: 0xffc890 },          // ship battery missile
  torp: { v0: 70, acc: 80, vmax: 430, turn: 0.45, life: 70, dmg: 1200, fuse: 60, len: 10, r: 1.0, glow: 16, col: 0x9fd0ff } };       // ship torpedo
const homers = [], homerPool = { msl: [], smsl: [], torp: [] };
function homerMesh(kind) { const K = HOMER[kind], g = new THREE.Group(), k = new Kit();
  k.add('ord', cylZ(K.r, K.r, K.len, 10)); k.add('red', new THREE.SphereGeometry(K.r, 10, 8), [0, 0, -K.len / 2]); for (const a of [0, 1]) k.add('gunDark', box(K.r * 5, K.r * 0.2, K.len * 0.14), [0, 0, K.len * 0.42], [0, 0, a * Math.PI / 2]);
  g.add(k.build(false)); g.userData.flame = glow(K.col, K.glow, [0, 0, K.len / 2 + K.glow * 0.2], g, 0.95); return g; }
function launch(kind, p, dir, baseVel, tgt, owner, free = 0) { const K = HOMER[kind], mesh = homerPool[kind].pop() || homerMesh(kind); mesh.visible = true; world.add(mesh);
  homers.push({ kind, p: p.clone(), d: dir.clone().normalize(), spd: K.v0 + baseVel.dot(dir), tgt, owner, life: K.life, mesh, smoke: 0, free }); }   /* free: seconds it flies its launch line before it starts to steer */
const _fhv = new THREE.Vector3(), _fhw = new THREE.Vector3();
function updateHomers(dt) {
  for (let i = homers.length - 1; i >= 0; i--) { const h = homers[i], K = HOMER[h.kind], T = h.tgt; h.life -= dt;
    const live = T && !T.dead && !T.gone, tp = live ? T.obj.position : null; let boom = false;
    if (h.free > 0) h.free -= dt; if (live) { const dist = tp.distanceTo(h.p), tof = dist / Math.max(60, h.spd); _fhv.copy(tp).addScaledVector(T.vel || _fhw.set(0, 0, 0), tof * 0.9).sub(h.p).normalize();
      const ang = Math.acos(clamp(h.d.dot(_fhv), -1, 1)), k = h.free > 0 ? 0 : ang < 1e-4 ? 1 : Math.min(1, K.turn * dt / ang); h.d.lerp(_fhv, k).normalize();
      if (T.decoy && dist < K.fuse + T.r) { boom = true; T.dead = true; if (h.owner === 'player') { say('Missile took a decoy'); log('missile took a decoy from ' + T.from); } }   /* CL */
      else if (dist < K.fuse + (T.r || 0) * 0.6) { hurtSrc = 'msl'; hurtCls = 'ex'; hurt(T, K.dmg, h.owner === 'player' ? 'player' : 'ai', h.p.clone()); hurtSrc = 'gun'; hurtCls = 'ram'; boom = true; if (h.owner === 'player') { say('Missile hit: ' + known(T.contact || { name: 'target' }).name); log('missile hit: ' + ((T.contact && T.contact.name) || T.kind)); } } }
    h.spd = Math.min(K.vmax, h.spd + K.acc * dt); h.p.addScaledVector(h.d, h.spd * dt);
    if (!boom && h.life <= 0 && h.owner === 'player') { say('Missile missed'); log('missile missed'); }
    if (boom || h.life <= 0) { if (boom) { flash(h.p, K.fuse * 5, 0xffb060, 0.9); flash(h.p, K.fuse * 2, 0xffffff, 0.3); spark(h.p, 40, K.fuse * 4, 0xff9a4a, 1.2); sound.cue('boom', h.p); }
      h.mesh.visible = false; world.remove(h.mesh); homerPool[h.kind].push(h.mesh); homers.splice(i, 1); continue; }
    h.mesh.position.copy(h.p); h.mesh.lookAt(_fhv.copy(h.p).addScaledVector(h.d, -10)); h.mesh.userData.flame.material.opacity = 0.7 + Math.random() * 0.3;
    if ((h.smoke -= dt) < 0) { const me = h.owner === 'player'; h.smoke = me ? 0.02 : 0.05; spark(_fhv.copy(h.p).addScaledVector(h.d, -K.len), me ? 2 : 1, me ? 9 : 5, h.kind === 'torp' ? 0x7fb8ff : 0xffb070, me ? 1.8 : 0.7); } } }   /* your own missiles leave a thicker, longer trail you can follow to the target */

// ----- your missiles: four on rails on top of the wings (two until build AZ), re-hung whenever you dock -----
S.msl = 4; S.lock = 0;
const RAILS = (gidon.userData.rails || []).map(p => { const m = homerMesh('msl'); m.userData.flame.visible = false; m.position.set(...p); gidon.add(m); return m; }); S.msl = RAILS.length;
function missileTarget() { const e = target && (target.ent || target.obj.userData.ent); if (!e || e.dead || e.gone || !(e.fac === 'mid' || S.rogue) || e.kind === 'station') return null;
  const d = _fhv.copy(e.obj.position).sub(S.pos), dist = d.length(); if (dist > 9000 || dist < 150) return null; _fhw.set(0, 0, -1).applyQuaternion(S.q); return d.normalize().dot(_fhw) > 0.86 ? e : null; }
function updateLock(dt) { const e = missileTarget(), was = S.lock >= 1; S.lock = e && S.msl > 0 ? Math.min(1, S.lock + dt / 1.1) : 0;
  if (S.lock >= 1 && !was) { sound.cue('lock'); say('Missile lock: ' + known(target).name); }
  if (S.lock >= 1 && clockT - (S.lockBeep || 0) > 0.45) { S.lockBeep = clockT; sound.cue('mlock'); }   /* a steady beep for as long as the lock holds */
}   /* rearming moved to the ground crew (10_world_life_crew.js), 7 Dec 2026 */
function fireMissile() { if (S.dead || S.docked || S.lane) return;
  if (S.msl <= 0) { { const r = rearmAt(); say('No missiles left. Nearest rearm is ' + r.n + ', ' + (r.d < 2000 ? Math.round(r.d / 100) * 100 + ' metres' : Math.round(r.d / 1000) + ' kilometres') + '.'); }; return; } const e = missileTarget(); if (!e || S.lock < 1) { say(e ? 'No lock yet' : 'No lock. Target a hostile ahead of you, inside 9 km.'); return; }
  // Rounds alternate wings (Tov, AY flight 10 Dec 2026): each shot leaves from the wing opposite the last one, whatever the reload order, and the alternation carries on across reloads.
  const hung = RAILS.filter(m => m.visible), rail = hung.find(m => Math.sign(m.position.x) !== (S.mslLast || 1)) || hung[0]; if (rail) S.mslLast = Math.sign(rail.position.x); S.msl--; buzz(1, 300, true); S.kick = Math.max(S.kick || 0, 1.6);   /* a hard shudder as the missile leaves, stronger than a gun shot (was 0.7 until 7 Dec 2026, too light to notice) */ if (rail) rail.visible = false; const p = (rail ? rail.position.clone() : new THREE.Vector3(0, -1, 0)).applyQuaternion(S.q).add(S.pos);
  flash(p, 5, 0xffd9a0, 0.25); spark(p, 30, 16, 0xffb070, 1.2);   /* a flash and a puff of smoke at the rail, on the side it left from */ const side = rail && rail.position.x < 0 ? 'left' : 'right';
  /* it lifts off its rail and kicks out from its own wing for 0.7 s before it turns for the target, so from the seat you see it go out left or right; until build AZ both met at the centreline at once and looked the same */
  launch('msl', p, _fhv.set(rail ? Math.sign(rail.position.x) * 0.13 : 0, 0.03, -1).applyQuaternion(S.q).clone(), S.vel, e, 'player', 0.7); S.lock = 0; sound.cue('spool'); say('Missile away, ' + side + ' wing. ' + S.msl + ' left.'); log('missile fired from the ' + side + ' wing at ' + ((e.contact && e.contact.name) || e.kind) + ', ' + Math.round(e.obj.position.distanceTo(S.pos)) + ' m'); }
addEventListener('keydown', e => { if (!e.repeat && (e.code === 'KeyQ' || e.code === 'Enter') && !paused) fireMissile(); });

// ----- warship gunnery -----
// Mounts come from each ship's userData.guns. Turrets are fixed models, so a mount fires only at what lies inside its arc.
const _fgm = new THREE.Vector3(), _fgt = new THREE.Vector3(), _fgl = new THREE.Vector3(), _fgq = new THREE.Quaternion(), _fgy = new THREE.Vector3(0, 1, 0);
const GUNNERY = [benayahu, yoav, yehoshua].map(ship => ({ ship, ent: CONTACTS.find(c => c.obj === ship).ent, mounts: (ship.userData.guns || []).map(g => ({ ...g, t: 2 + Math.random() * 4, left: g.kind === 'torp' ? g.n : g.kind === 'smsl' ? 8 : 0, b: 0 })) }));
const ARC = { heavy: 0.5, twin: 1.0, pd: 2.4, torp: 1.3, smsl: 3.2 }, RANGE = { heavy: 11500, twin: 4500, pd: 1500, torp: 9500, smsl: 9500 };
function muzzle(G, m, lx, ly, lz) { _fgm.set(lx, ly, lz).applyAxisAngle(_fgy, m.yaw || 0).add(_fgl.set(...m.p)); return G.ship.localToWorld(_fgm).sub(world.position); }
function fleetFire(dt) { const foes = ENTS.filter(e => e.fac === 'mid' && !e.dead && !e.gone && !e.drone && e.obj.visible); if (!foes.length) return;
  for (const G of GUNNERY) { _fgq.copy(G.ship.quaternion).invert();
    for (const m of G.mounts) { if ((m.t -= dt) > 0) continue; const big = m.kind === 'heavy' || m.kind === 'torp' || m.kind === 'smsl';
      // heavy guns, torpedoes and battery missiles are for ships; twin turrets and point defence take anything
      let T = null, best = RANGE[m.kind]; const base = _fgl.set(...m.p).applyQuaternion(G.ship.quaternion).add(G.ship.position).clone();
      for (const e of foes) { if (big && e.kind !== 'corvette') continue; const d = e.obj.position.distanceTo(base); if (d > best) continue;
        _fgt.copy(e.obj.position).sub(base).applyQuaternion(_fgq).normalize(); const fwd = m.kind === 'torp' ? _fgm.set(m.side * 0.66, 0, -0.75) : m.kind === 'pd' ? _fgm.set(0, m.down ? -1 : 1, 0) : _fgm.set(0, 0, -1).applyAxisAngle(_fgy, m.yaw || 0);
        if (Math.acos(clamp(_fgt.dot(fwd), -1, 1)) > ARC[m.kind]) continue; best = d; T = e; }
      if (!T) { m.t = 0.4 + Math.random() * 0.6; continue; }
      const tp = T.obj.position, tv = T.vel || new THREE.Vector3(), aimAt = (from, speed, err) => { const tof = from.distanceTo(tp) / speed; return _fgt.copy(tp).addScaledVector(tv, tof).sub(from).normalize().add(_fgl.set((Math.random() - 0.5) * err, (Math.random() - 0.5) * err, (Math.random() - 0.5) * err)).normalize().clone(); };
      if (m.kind === 'heavy') { for (const x of [-0.62, 0, 0.62]) { const p = muzzle(G, m, x * m.s, 1.35 * m.s, -8.9 * m.s).clone(); shoot('shell', p, aimAt(p, BOLT.shell.speed, 0.006), new THREE.Vector3(), G.ent); flash(p, m.s * 6, 0xffd9a0, 0.25); } sound.cue('boom', base); m.t = 6.5 + Math.random() * 2.5; }
      else if (m.kind === 'twin') { for (const x of [-0.32, 0.32]) { const p = muzzle(G, m, x * m.s, m.s, -4.6 * m.s).clone(); shoot('beam', p, aimAt(p, BOLT.beam.speed, 0.014), new THREE.Vector3(), G.ent); } sound.cue('laser', base); m.t = 1.0 + Math.random() * 0.8; }
      else if (m.kind === 'pd') { const p = muzzle(G, m, 0, (m.down ? -1 : 1) * 0.75 * m.s, -1.8 * m.s).clone(); shoot('pd', p, aimAt(p, BOLT.pd.speed, 0.035), new THREE.Vector3(), G.ent); m.b = (m.b + 1) % 14; m.t = m.b ? 0.07 : 0.9 + Math.random(); }
      else if (m.kind === 'torp') { const dir = _fgm.set(m.side * 0.66, 0, -0.75).applyQuaternion(G.ship.quaternion).clone(), p = base.clone().addScaledVector(dir, m.s * 5); launch('torp', p, dir, new THREE.Vector3(), T, G.ent); sound.cue('spool', p);
        if (--m.left > 0) m.t = 2.2 + Math.random(); else { m.left = m.n; m.t = 55 + Math.random() * 15; } if (ZEV.active && !ZEV.called) { ZEV.called = true; radioId('w_zevY'); } }
      else { const dir = _fgm.set(0, 0.5, -0.87).applyAxisAngle(_fgy, m.yaw || 0).applyQuaternion(G.ship.quaternion).clone(), p = base.clone().addScaledVector(dir, m.s * 3); launch('smsl', p, dir, new THREE.Vector3(), T, G.ent);
        if (--m.left > 0) m.t = 3 + Math.random() * 2; else { m.left = 8; m.t = 45 + Math.random() * 15; } } } } }

// ----- Zevach: a Midianite raider frigate that comes in against the gun line every so often -----
// Zevach was a king of Midian (Judges 8). The hull is the frigate pattern in Midianite rust.
const ZEV = { active: false, next: 240, obj: null, ent: null, called: false, hold: new THREE.Vector3(6500, 1300, -4600), from: new THREE.Vector3(13500, 1500, -5200), fireT: 0, gun: 0, hitByPlayer: 0 };
// the ship is built once at load, so its arrival causes no hitch, and waits out of sight until its turn
{ const o = ZEV.obj = buildCapital('frigate', 200, 'זבח', '7'); o.traverse(x => { if (x.material === M.capHull || x.material === M.capTek) x.material = M.orev; else if (x.material === M.capDark) x.material = M.orevDark; });
  for (const g of o.userData.glows) g.material.color.set(0xffa060); o.visible = false; o.position.copy(ZEV.from); world.add(o);
  ZEV.contact = { name: 'Zevach', he: 'זבח', cls: 'Midianite raider frigate, 200 m', hostileShip: true, sq: { mode: 'silent', code: '', call: 'ZEVACH', type: 'Frigate', fac: 'Midian' }, obj: o, kind: 'W', emit: 0.75, sweep: 3.4, r: 110, plan: 'frigate' };
  ZEV.ent = ZEV.contact.ent = addEnt(o, { fac: 'mid', kind: 'corvette', contact: ZEV.contact, shMax: 30000, hlMax: 140000, r: 80, dead: true, onKill: by => { ZEV.active = false; ZEV.next = 480 + Math.random() * 240;
    for (let i = 0; i < 5; i++) { const p = o.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * 160, (Math.random() - 0.5) * 50, (Math.random() - 0.5) * 60)); flash(p, 500 + Math.random() * 500, 0xffb060, 1.6 + Math.random()); spark(p, 120, 220, 0xff8a3a, 2.4); }
    radioQ.length = 0; radioId('w_zevD'); if ((ZEV.ent.byPlayer || 0) > 600) { S.money += 1500; say('Zevach destroyed.'); } else say('Zevach destroyed by the fleet'); } }); }
function spawnZevach() { if (ZEV.active) return; const o = ZEV.obj, e = ZEV.ent; ZEV.mounts ||= (o.userData.guns || []).filter(m => m.kind === 'heavy' || m.kind === 'twin').slice(0, 4).map(m => ({ p: m.p, s: m.s, yaw: m.yaw })); damageReset(e);
  o.visible = true; o.position.copy(ZEV.from); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), ZEV.hold.clone().sub(ZEV.from).normalize());
  if (!CONTACTS.includes(ZEV.contact)) CONTACTS.push(ZEV.contact);
  e.dead = false; e.sh = e.shMax; e.hl = e.hlMax; e.byPlayer = 0; ZEV.active = true; ZEV.called = false; ZEV.spd = 75;
  radioQ.length = 0; radioId('w_zev'); say('Midianite frigate inbound from the east. Stay clear of the gun line.'); }
function updateZevach(dt) { if (paused || SHOT) return;
  if (!ZEV.active) { if (!TUT.on && (ZEV.next -= dt) < 0 && !raid.active) spawnZevach(); return; }
  const e = ZEV.ent, o = ZEV.obj, d = _fgt.copy(ZEV.hold).sub(o.position), dist = d.length(); ZEV.spd += clamp((dist > 900 ? 75 : dist * 0.08) - ZEV.spd, -6 * dt, 6 * dt);
  e.vel.copy(d.normalize()).multiplyScalar(ZEV.spd); o.position.addScaledVector(e.vel, dt); for (const g of o.userData.glows) g.material.opacity = 0.3 + 0.5 * ZEV.spd / 75;
  // its own guns: tracer bursts at the nearest fighter, shuttle, freighter or you, inside 3.2 km
  if ((ZEV.fireT -= dt) < 0) { let T = null, best = 3200; for (const x of ENTS) { if (x.dead || x.fac !== 'isr' || !x.obj.visible || !['fighter', 'freighter', 'shuttle'].includes(x.kind)) continue; const r = x.obj.position.distanceTo(o.position); if (r < best) { best = r; T = x; } }
    const pd = S.pos.distanceTo(o.position); let tp = T && T.obj.position, tv = T && T.vel; if (!S.dead && pd < best) { tp = S.pos; tv = S.vel; best = pd; }
    const live = ZEV.mounts.filter(m => !m.out); if (tp && !live.length) { ZEV.fireT = 1; tp = null; }   // every mount knocked out: she cannot shoot
    if (tp) { ZEV.gun = (ZEV.gun + 1) % live.length; const gm = live[ZEV.gun], p = _fgm.set(gm.p[0], gm.p[1] + 3, gm.p[2]).applyQuaternion(o.quaternion).add(o.position).clone(), tof = best / BOLT.tracer.speed;
      const dir = _fgt.copy(tp).addScaledVector(tv || _fgl.set(0, 0, 0), tof).sub(p).normalize().add(_fgl.set((Math.random() - 0.5) * 0.03, (Math.random() - 0.5) * 0.03, (Math.random() - 0.5) * 0.03)).normalize().clone();
      shoot('tracer', p, dir, new THREE.Vector3(), e); sound.cue('tracer', p); ZEV.fireT = 0.12 + (Math.random() < 0.12 ? 0.9 : 0); } else ZEV.fireT = 0.5; } }
function updateFleet(dt) { updateLock(dt); updateHomers(dt); fleetFire(dt); updateZevach(dt); }
