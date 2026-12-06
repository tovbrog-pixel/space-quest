// ---------- battle damage you can see ----------
// Every hit flashes. A hit that gets through the shield throws metal fragments and leaves a burnt, glowing scar on the hull where it struck.
// A ship below half hull burns: flame and smoke trail from its scars. On the Zevach each gun mount has its own strength; shoot one enough and it is
// knocked out, a blackened wreck sitting askew on its base, and it stops firing. Damage is cleared when a ship is repaired or replaced.
const DMG = { flash: [], fi: 0, ray: new THREE.Raycaster(), scarGeo: new THREE.SphereGeometry(1, 12, 8), scarMat: new THREE.MeshBasicMaterial({ color: 0x060606 }), rimMat: new THREE.MeshBasicMaterial({ color: 0x3a1408 }),
  wreckMat: new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.95, metalness: 0.2 }), t: 0, MOUNT_HP: 650 };
for (let i = 0; i < 14; i++) { const s = glow(0xffe2b0, 1, [0, 0, 0], world, 0); s.visible = false; s.renderOrder = 9; DMG.flash.push({ s, t: 0, life: 0.2, size: 1 }); }
const _dm1 = new THREE.Vector3(), _dm2 = new THREE.Vector3(), _dm3 = new THREE.Vector3(), _dmq = new THREE.Quaternion(), _dmZ = new THREE.Vector3(0, 0, 1);
DMG.ray.camera = camera;
function flashAt(p, size) { const f = DMG.flash[DMG.fi = (DMG.fi + 1) % DMG.flash.length]; f.s.position.copy(p); f.t = f.life; f.size = size; f.s.visible = true; }
// where on the real hull did it strike? Shots are scored against a ball round the ship, so cast a line from the strike point in to the hull's centre line
function hullPoint(e, at) { const o = e.obj; o.updateWorldMatrix(true, true); const from = world.localToWorld(_dm1.copy(at)), loc = o.worldToLocal(_dm2.copy(from)), L = (o.userData.L || e.r * 1.6) * 0.45;
  const aim = o.localToWorld(_dm3.set(0, 0, clamp(loc.z, -L, L))), dir = aim.sub(from); const len = dir.length(); if (len < 0.01) return null; dir.divideScalar(len);
  DMG.ray.set(from.addScaledVector(dir, -e.r * 0.3), dir); DMG.ray.far = len + e.r; const h = DMG.ray.intersectObject(o, true).find(x => x.object.isMesh && x.face && !x.object.userData.dmg); if (!h) return null;
  const n = h.face.normal.clone().transformDirection(h.object.matrixWorld).applyQuaternion(o.getWorldQuaternion(_dmq).invert()); return { p: o.worldToLocal(h.point.clone()), n }; }
function addScar(e, hp, size) { const g = new THREE.Group(), burn = new THREE.Mesh(DMG.scarGeo, DMG.scarMat), rim = new THREE.Mesh(DMG.scarGeo, DMG.rimMat); burn.scale.set(size, size, size * 0.16); rim.scale.set(size * 1.35, size * 1.35, size * 0.1);
  burn.userData.dmg = rim.userData.dmg = true; g.add(rim, burn); const em = glow(0xff7a2a, size * 2.2, [0, 0, size * 0.25], g, 0.85); em.userData.dmg = true; g.userData.ember = em; g.userData.dmg = true;
  g.position.copy(hp.p); g.quaternion.setFromUnitVectors(_dmZ, hp.n.lengthSq() > 0.5 ? hp.n : _dm3.copy(hp.p).normalize()); e.obj.add(g); (e.scars ||= []).push(g); return g; }
function wreckMount(e, m, n) { const s = m.s || 1, g = new THREE.Group(), base = new THREE.Mesh(new THREE.BoxGeometry(7 * s, 3.2 * s, 8 * s), DMG.wreckMat), a = new THREE.Mesh(new THREE.BoxGeometry(1.1 * s, 1.1 * s, 12 * s), DMG.wreckMat), b = a.clone();
  a.position.set(-1.6 * s, 1.2 * s, -7 * s); a.rotation.set(0.5, 0.25, 0); b.position.set(1.7 * s, 0.2 * s, -6 * s); b.rotation.set(-0.35, -0.5, 0.3); g.add(base, a, b); g.traverse(x => { x.userData.dmg = true; });
  g.position.set(m.p[0], m.p[1] + 1.2 * s, m.p[2]); g.rotation.set(0.22, (m.yaw || 0) + 0.5, 0.3); glow(0xff7a2a, 9 * s, [0, 2 * s, 0], g, 0.9).userData.dmg = true; e.obj.add(g); (e.scars ||= []).push(g); m.wreck = g; }
// called from hurt(): shield is what the shield soaked up, hull what got through
function damageFx(e, shield, hull, by, at) { if (!at || !e.obj.visible) return; flashAt(at, hull > 0 ? clamp(e.r * 0.3, 4, 26) : clamp(e.r * 0.16, 2.5, 12)); if (hull <= 0) return;
  spark(at, 5, 34, 0x9aa0a8, 1.5); spark(at, 3, 16, 0x4a4a4a, 2.2);                                       // metal fragments, and darker scraps that drift
  const big = e.kind !== 'fighter' && e.kind !== 'shuttle', cap = big ? 14 : 3; let hp = null;
  if ((e.scars ? e.scars.length : 0) < cap && (big || hull > 20) && clockT - (e.scarT || -9) > (big ? 0.35 : 0.8)) { e.scarT = clockT; hp = hullPoint(e, at); if (hp) addScar(e, hp, big ? clamp(e.r * 0.05, 2.5, 6) * (0.7 + Math.random() * 0.7) : 0.55 + Math.random() * 0.4); }
  if (e === ZEV.ent && ZEV.mounts) { const loc = hp ? hp.p : e.obj.worldToLocal(world.localToWorld(_dm1.copy(at))); let bm = null, bd = 1e9; for (const m of ZEV.mounts) { if (m.out) continue; const d = _dm2.set(...m.p).distanceTo(loc); if (d < bd) { bd = d; bm = m; } }
    if (bm && bd < 30) { bm.hp = (bm.hp ?? DMG.MOUNT_HP) - hull - shield * 0.25; if (bm.hp <= 0) { bm.out = true; wreckMount(e, bm); spark(at, 26, 70, 0xffb060, 1.4); sound.cue('boom', at); const left = ZEV.mounts.filter(x => !x.out).length;
        if (by === 'player') say('Zevach gun mount knocked out. ' + (left ? left + ' still firing.' : 'Her guns are silent.')); } } } }
function damageReset(e) { if (e.scars) { for (const g of e.scars) e.obj.remove(g); e.scars.length = 0; } if (e === ZEV.ent && ZEV.mounts) for (const m of ZEV.mounts) { m.out = false; m.hp = DMG.MOUNT_HP; m.wreck = null; } }
function updateDamage(dt) { for (const f of DMG.flash) if (f.t > 0) { f.t -= dt; const k = Math.max(0, f.t / f.life); f.s.scale.setScalar(f.size * (2.2 - k * 1.2)); f.s.material.opacity = k; if (f.t <= 0) f.s.visible = false; }
  if ((DMG.t -= dt) > 0) return; DMG.t = 0.22;
  for (const e of ENTS) { if (!e.scars || !e.scars.length) continue; if (!e.dead && e.hl >= e.hlMax && e !== ZEV.ent) { damageReset(e); continue; } if (e.dead || !e.obj.visible) continue;
    for (const g of e.scars) if (g.userData.ember) g.userData.ember.material.opacity = 0.55 + Math.random() * 0.45;                // embers flicker
    if (e.hl < e.hlMax * 0.5) { const g = e.scars[(Math.random() * e.scars.length) | 0], p = world.worldToLocal(g.getWorldPosition(_dm1)); spark(p, 2, 9, 0xff8030, 1.0); spark(p, 1, 5, 0x2a2a2a, 2.4); } } }
