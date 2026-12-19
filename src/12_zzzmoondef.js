// ===== CA: Mitzpe's defences (Tov, 18 Dec 2026: "The moon should be defended, as well") =====
// Four defence batteries stand on towers round the base (the same turrets as the range's: twin energy mounts reach MD.reach.twin m, point defence MD.reach.pd m).
// A guard pair of Gidons, Shomer 1 and 2, flies a ring MD.ring m out at MD.alt m. Both engage Midianite craft only; the game's own code decides every shot.
// While you are within MD.near m of the base, two real raiders come in to probe it every 15 to 25 minutes (the first 4 to 7 minutes after you arrive).
// Mitzpe Base greets you and calls each probe on the radio. First pass numbers.
// Everything that flies near the moon rides with it, as your own ship does (the moon crosses Shilo's frame at about 600 m/s): fighters and rounds inside the
// ride-along zone are carried by the moon's movement each frame, so a fight over the base works as it does anywhere else.
const MD = { bats: [], guard: [], probe: { next: 0, list: [], n: 0 }, reach: { twin: 4500, pd: 1500 }, ring: 4000, alt: 1500, near: 30000, far: 70000, prev: null, engT: 0, hello: false, kills: 0, floor: 150 };
AI_SPK.mitzpe = 'Mitzpe Base'; AI_VPREF.mitzpe = ['Christopher', 'Eric', 'Guy', 'Roger']; KK_ALIAS.mitzpe = 'yoav';
function mdSay(text) { if (typeof aiLine === 'function') aiLine('mitzpe', text, true); else say(text); }
const _md1 = new THREE.Vector3(), _md2 = new THREE.Vector3(), _mdd = new THREE.Vector3();
function mdAt(x, y, z, out = new THREE.Vector3()) { return out.set(x, y, z).applyQuaternion(MB.obj.quaternion).add(MB.obj.position); }
function mdRing(r, alt, out) { for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; mdAt(Math.cos(a) * r, alt, Math.sin(a) * r, out[k]); } return out; }
{ [[690, 690], [-690, 690], [-690, -690], [690, -690]].forEach(([x, z], i) => { const o = buildBattery(); world.add(o);
    const c = { name: 'Mitzpe battery ' + (i + 1), he: 'סוללה', cls: 'Moon base defence battery (engages intruders only)', obj: o, kind: 'B', emit: 0.5, sweep: 2.6, r: 40, plan: 'mark', sq: { code: '081' + (i + 1), call: 'MITZPE BATTERY ' + (i + 1), type: 'Defence battery', fac: 'Israelite' } };
    CONTACTS.push(c); MD.bats.push({ o, c, l: [x, 44, z], ent: addEnt(o, { fac: 'isr', kind: 'station', drone: true, shMax: 8000, hlMax: 30000, r: 30, contact: c }) }); });
  for (let i = 0; i < 2; i++) { const g = buildGidon({ name: 'גדעון', num: String(81 + i), kills: false, emblem: 'navy' }); world.add(g);
    const c = { name: 'Shomer ' + (i + 1), he: 'שומר', cls: 'Gidon fighter, 14 m (Mitzpe guard pair)', sq: { code: String(2081 + i), call: 'SHOMER ' + (i + 1), type: 'Fighter', fac: 'Israelite' }, obj: g, kind: 'F', emit: 0.25, sweep: 2.3, r: 9, plan: 'fighter', note: 'Guarding Mitzpe' };
    CONTACTS.push(c); const e = makeFighter(g, 'isr', { contact: c, spd: 190, wp: i * 4 }); c.ent = e; e.md = true; e.loop = [...Array(8)].map(() => new THREE.Vector3()); MD.guard.push(e); } }
function mdPlace() { for (const B of MD.bats) { mdAt(...B.l, B.o.position); B.o.quaternion.copy(MB.obj.quaternion); }
  mdRing(MD.ring, MD.alt, MD.guard[0].loop); for (let k = 0; k < 8; k++) MD.guard[1].loop[k].copy(MD.guard[0].loop[k]);
  for (const e of MD.probe.list) if (e.loop) mdRing(2500, 1200, e.loop); }
// the ride: fighters and rounds inside the moon's ride-along zone move with it; nothing but your own ship may come below MD.floor m
function mdCarry() { const M = ORB.moon; if (!ORB.cOn) return;
  const k = p => 1 - THREE.MathUtils.smoothstep(p.distanceTo(M) - MOON_R, 35000, 55000);
  for (const e of ENTS) { if (e.kind !== 'fighter' || e.bay || e.down || !e.obj.visible) continue; if (e.pw && typeof PW !== 'undefined' && PW.locked && clockT - (PW.lockT ?? -9) < 0.5) continue;   /* CK (CJ flight: 150-270 m off his slot for 11 min over the moon): held on his slot he moves with it, and the slot already rides with you, so a second carry threw him out of the hold every frame */ const P = e.obj.position, c = k(P); if (c <= 0) continue; moonCarry(P, c);
    const al = moonAlt(P), fl = e.pw ? 60 : MD.floor;   /* CB: Shofar Two may follow you low along the Rift */ if (al < fl) { const r = _md1.copy(P).sub(M).normalize(); P.addScaledVector(r, fl - al); const vn = e.vel.dot(r); if (vn < 0) e.vel.addScaledVector(r, -vn); } }
  for (const b of bolts) { const c = k(b.p); if (c > 0) moonCarry(b.p, c); } }
// the batteries: on any Midianite craft that is not part of an exercise
function mdDefend(dt) { if (MB.d > 80000) return; const foes = ENTS.filter(e => e.fac === 'mid' && !e.dead && !e.gone && !e.drone && !e.range && e.obj.visible); if (!foes.length) return;
  for (const B of MD.bats) for (const m of B.o.userData.mounts) { if ((m.t -= dt) > 0) continue; const base = _md2.set(...m.p).applyQuaternion(B.o.quaternion).add(B.o.position).clone(); let T = null, bd = MD.reach[m.kind];
    for (const e of foes) { const d = e.obj.position.distanceTo(base); if (d < bd) { bd = d; T = e; } }
    if (!T) { m.t = 0.5; continue; } const kd = m.kind === 'twin' ? 'beam' : 'pd', tof = bd / BOLT[kd].speed, err = m.kind === 'twin' ? 0.012 : 0.03;
    const dir = T.obj.position.clone().addScaledVector(T.vel, tof).sub(base).normalize(); dir.x += (Math.random() - 0.5) * err; dir.y += (Math.random() - 0.5) * err; dir.normalize();
    shoot(kd, base.clone().addScaledVector(dir, m.s * 3), dir, new THREE.Vector3(), B.ent); if (clockT - MD.engT > 10) { MD.engT = clockT; log('MOON BASE: ' + B.c.name + ' engaging ' + T.contact.name + ' at ' + Math.round(bd) + ' m'); }
    if (m.kind === 'twin') { sound.cue('laser', base); m.t = 1.1; } else { m.b = (m.b + 1) % 14; m.t = m.b ? 0.07 : 0.9; } } }
// the probes
function mdProbe() { const P = MD.probe, near = MB.d < MD.near;
  P.list = P.list.filter(e => { if (e.dead || e.gone || MB.d > MD.far) { if (!e.dead) { const i = ENTS.indexOf(e); if (i >= 0) ENTS.splice(i, 1); e.obj.visible = false; } const ci = CONTACTS.indexOf(e.contact); if (ci >= 0) CONTACTS.splice(ci, 1); if (target === e.contact) target = null; if (!e.dead) world.remove(e.obj); return false; } return true; });
  if (!near) { P.next = 0; return; } if (!P.next) P.next = clockT + (240 + Math.random() * 180) * (MD.probeK || 1);
  if (P.list.length || S.dead || S.docked || clockT < P.next || (typeof TUT !== 'undefined' && TUT.on)) return;
  P.next = clockT + (900 + Math.random() * 600) * (MD.probeK || 1); P.n++; const a = Math.random() * Math.PI * 2, from = mdAt(Math.cos(a) * 16000, 3000, Math.sin(a) * 16000);
  for (let i = 0; i < 2; i++) { const o = buildOrev(); world.add(o); o.position.copy(from).add(new THREE.Vector3(i * 300, i * 80, 0)); ewtAim(o, o.position, MB.obj.position); o.updateMatrixWorld(true);
    const c = { name: 'Intruder ' + (i + 1), he: 'עורב', cls: 'Midianite raider, 12 m', obj: o, kind: 'F', emit: 0.35, sweep: 1.8, r: 7, plan: 'fighter', sq: { mode: 'silent', code: '', call: 'INTRUDER ' + (i + 1), type: 'Raider', fac: 'Midian' } }; CONTACTS.push(c);
    const e = makeFighter(o, 'mid', { contact: c, spd: 220, st: 'patrol' }); c.ent = e; e.mdProbe = true; e.loop = mdRing(2500, 1200, [...Array(8)].map(() => new THREE.Vector3())); e.wp = i * 4; e.vel.set(0, 0, -1).applyQuaternion(o.quaternion).multiplyScalar(e.spd); P.list.push(e); }
  mdSay('All stations, Mitzpe Base. Two unknown contacts inbound, 16 kilometres, high. Batteries free, Shomer flight engaging. Shofar One, you are cleared to engage.'); log('MOON BASE: intruder probe ' + P.n + ', 2 raiders from 16 km; you are ' + (MB.d / 1000).toFixed(1) + ' km from Mitzpe'); }
function mdHello() { if (MB.d < 20000 && !MD.hello && !S.docked) { MD.hello = true; mdSay('Shofar One, Mitzpe Base. We have you on the scope. Pad three is open if you want fuel or missiles: call for landing. Batteries and Shomer flight are live against intruders only.'); log('MOON BASE: Mitzpe hailed you at ' + (MB.d / 1000).toFixed(1) + ' km'); } if (MB.d > 45000) MD.hello = false; }
{ const f = moonBaseUpdate; moonBaseUpdate = function (dt) { guard('moonbase', f, dt); mdPlace(); if (!MD.placed) { MD.placed = true; MD.prev = null; MD.guard.forEach(e => { e.obj.position.copy(e.loop[e.wp]); ewtAim(e.obj, e.obj.position, e.loop[(e.wp + 1) % 8]); }); }   /* the guard pair starts on its ring */ mdCarry(); }; }
{ const f = updateWar; updateWar = function (dt) { guard('war', f, dt); if (paused) return; mdDefend(dt); mdHello(); mdProbe(); }; }
{ const f = kill; kill = function (e, by) { const was = !e.dead, r = f.apply(this, arguments); if (was && e.mdProbe) { MD.kills++; const who = by === 'player' ? 'Shofar One' : 'the Mitzpe defences'; log('MOON BASE: ' + e.contact.name + ' destroyed by ' + who + ' (' + MD.kills + ' killed this flight)'); if (!MD.probe.list.some(x => x !== e && !x.dead)) mdSay('All stations, Mitzpe Base. Scope is clear. Good shooting.'); } return r; }; }
if (Q.has('debug')) window.__md = MD;
