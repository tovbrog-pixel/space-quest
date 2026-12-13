// ===== YEHOSHUA REFIT BAY (build AZ, 11 Dec 2026) =====
// Tov, AY flight notes 25-28: make the battleship a place to refit and rearm, with the same services as Shilo, a bay like Shilo's
// but more military in look and sound. Tov picked the bow hangar (11 Dec): her middle hangar deck, entered down the forked bow.
// Tov, 11 Dec: blast doors that split at the centre and open up and down, corrugated like garage doors, sliding into slots.
// Track Yehoshua (or fly into her hangar) and open comms: Request docking. The middle deck's doors open, the lead-in lights run green
// down the fork, pad one takes you under 10 m/s, the clamps close and the deck crew (grey carts, 10_world_life_crew.js) rearm, fuel and repair.
// Everything here is built in Yehoshua's own frame (her bow is local -z) and parented to her; YB.M turns that frame into the sim's.
const YB = { cleared: false, clrT: 0, phase: null, t: 0, warned: false, door: 0, doorWant: 0, lead: [], padLights: [], clamps: [], beacons: [] };
{ const L = yehoshua.userData.L, H = yehoshua.userData.H, zOf = u => -(u - 0.5) * L;
  YB.XI = L * 0.032; YB.floor = -0.12 * H + 0.015 * H; YB.ceil = -YB.floor;        // the middle level: deck top to the deck above
  YB.doorZ = zOf(0.664); YB.inZ = zOf(0.55); YB.tip = zOf(1);
  YB.pad = new THREE.Vector3(0, YB.floor, zOf(0.62));                                 // 81 m inside the doors, clear of the parked Gidons
  YB.Q = new THREE.Quaternion();                                                       // parked nose to the bow (-z), as you leave
  YB.levels = [[-H * 0.36, -0.12 * H - 0.015 * H], [YB.floor, YB.ceil], [0.12 * H + 0.015 * H, H * 0.36]];
  yehoshua.updateMatrix(); YB.M = yehoshua.matrix.clone(); YB.Mi = YB.M.clone().invert(); }
const _yc = new THREE.Vector3(), _yl = new THREE.Vector3(), _yw = new THREE.Vector3(), _yq = new THREE.Quaternion();
const yLocal = (p, out = _yl) => out.copy(p).applyMatrix4(YB.Mi), ySim = (p, out = _yw) => out.copy(p).applyMatrix4(YB.M);
YB.padS = ySim(YB.pad.clone().setY(YB.floor + 2.6), new THREE.Vector3());
YB.DQ = yehoshua.quaternion.clone().multiply(YB.Q);                                    // parked heading in the sim's frame
function yInside(m = 0, p = S.pos) { const l = yLocal(p); return Math.abs(l.x) < YB.XI - 4 - m && l.y > YB.floor + m && l.y < YB.ceil - m && l.z < YB.inZ && l.z > YB.doorZ + m; }

const YB_RIBS = [[-0.56, 0.42, 1.7], [0, 0.3, 1.3], [0.56, 0.42, 1.7]];   /* corrugation: offset up the slat, rib height, rib depth (m) */
// ----- the pad, clamps, blast deflector, lights and doors -----
{ const k = new Kit(), p = YB.pad, f = YB.floor, XI = YB.XI;
  k.add('capDark', cylZ(17, 17, 0.5, 40), [p.x, f + 0.25, p.z], [Math.PI / 2, 0, 0]);
  k.add('capDark', bbox(40, 10, 1.6, 0.3), [p.x, f + 4.2, p.z + 30], [-0.55, 0, 0]);                         // blast deflector behind the pad
  for (const s of [-1, 1]) k.add('steel', bbox(3, 7, 3, 0.3), [p.x + s * 18, f + 3.5, p.z + 28]);            // its rams
  k.add('hazard', box(2 * XI - 4, 0.3, 3), [0, f + 0.2, YB.doorZ + 6]);                                        // stripe inside the doors
  // slot housings for the doors in the deck above and below the middle level, and frames each side
  for (const y of [YB.ceil - 1.4, f + 1.0]) k.add('capDark', bbox(2 * XI, y > 0 ? 2.8 : 2.0, 6, 0.3), [0, y, YB.doorZ]);
  for (const s of [-1, 1]) k.add('capDark', bbox(4, YB.ceil - f, 7, 0.3), [s * (XI - 2), 0, YB.doorZ]);
  // the upper and lower levels keep their doors shut: one rigid corrugated sheet each
  for (const i of [0, 2]) { const [a, b] = YB.levels[i]; for (let y = a + 1; y < b - 0.5; y += 1.9) { k.add('hangar', box(2 * XI - 8, 1.96, 0.8), [0, y, YB.doorZ]); for (const [dy, hh, dd] of YB_RIBS) k.add('hangar', box(2 * XI - 8, hh, dd), [0, y + dy, YB.doorZ]); }   /* BM (Tov on the BL flight: see-through lines, wants more corrugated): each sheet overlaps the next, three ribs a sheet */
    k.add('hazard', box(2 * XI - 8, 1.2, 1.7), [0, (a + b) / 2, YB.doorZ]); }
  const g = k.build(); yehoshua.add(g);
  // pad ring: red and white blocks, a warship's deck marking
  const ring = new THREE.InstancedMesh(box(4.2, 0.35, 1.4), emissive(0xffffff, 1), 16), m4 = new THREE.Matrix4(), col = new THREE.Color();
  for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; m4.makeRotationY(-a).setPosition(p.x + Math.cos(a) * 15.2, f + 0.55, p.z + Math.sin(a) * 15.2); ring.setMatrixAt(i, m4); ring.setColorAt(i, col.setHex(i % 2 ? 0xffffff : 0xff2414).multiplyScalar(i % 2 ? 1 : 1.6)); }
  yehoshua.add(ring);
  decal(textTex(['1'], 128, 128, { size: 110, color: '#e8e2d4' }), 9, 9, [p.x, f + 0.6, p.z - 23], [-Math.PI / 2, 0, 0], yehoshua);
  // four clamp jaws round the pad: they close on your skids when the pad has you
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, m = new THREE.Mesh(bbox(5, 1.6, 2.4, 0.3), MATS.steel); m.rotation.y = -a; yehoshua.add(m); YB.clamps.push({ m, a }); }
  // red battle lamps on the hangar walls, and two beacons that turn while the deck is working
  for (const s of [-1, 1]) for (const dz of [-40, 0, 40]) glow(0xff2010, 9, [s * (XI - 1.5), f + 13, p.z + dz], yehoshua, 0.7);
  for (const s of [-1, 1]) YB.beacons.push(glow(0xff2a10, 7, [s * 22, f + 6, p.z - 24], yehoshua, 0));
  glow(0xff6a50, 150, [0, 0, p.z], yehoshua, 0.18);
  // door lamps: a red lamp at each corner of every door, so the doors read from down the fork
  for (const [a0, b0] of YB.levels) for (const sx of [-1, 1]) for (const y of [a0 + 3, b0 - 3]) glow(0xff2a14, 8, [sx * (XI - 7), y, YB.doorZ - 3], yehoshua, 0.85);
  // pad speed lamps, as Shilo's: green under 10 m/s, amber to 20, red above
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; YB.padLights.push(glow(0xffffff, 5, [p.x + Math.cos(a) * 17.5, f + 1.4, p.z + Math.sin(a) * 17.5], yehoshua, 0)); }
  // lead-in: two rows of lamps down the inside of the fork and 600 m beyond the prong tips
  for (let z = YB.tip - 600; z < YB.doorZ - 20; z += 60) for (const s of [-1, 1]) YB.lead.push(glow(0xffffff, 12, [s * (XI - 8), 0, z], yehoshua, 0));
  // the middle doors: corrugated slats, top half rises into the slot above, bottom half sinks into the slot below
  const N = Math.ceil(YB.ceil / 1.9); YB.slatH = YB.ceil / N; YB.N = N;
  const sk0 = new Kit().add('hangar', box(2 * XI - 8, YB.slatH + 0.08, 0.8)); for (const [dy, hh, dd] of YB_RIBS) sk0.add('hangar', box(2 * XI - 8, hh, dd), [0, dy, 0]); const sk = sk0.build(false);   /* BM: slats overlap by 8 cm, so no line of light shows between them */
  YB.slats = new THREE.InstancedMesh(sk.children[0].geometry, M.hangar, 2 * N);   /* the self-lit deck plating, so the doors read in the ship's shadow */ YB.slats.position.z = YB.doorZ; yehoshua.add(YB.slats);
  YB.edges = new THREE.InstancedMesh(box(2 * XI - 8, 1.2, 1.7), MATS.hazard, 2); YB.edges.position.z = YB.doorZ; yehoshua.add(YB.edges); }
// the door's place: k = 0 shut, 1 open. A slat that has passed into its slot is hidden (scaled to nothing).
const _ym = new THREE.Matrix4(), _y0 = new THREE.Matrix4().makeScale(0, 0, 0);
function yDoorPose(k) { const h = YB.ceil, off = k * h, N = YB.N;
  for (const s of [1, -1]) for (let i = 0; i < N; i++) { const y0 = s * ((i + 0.5) * YB.slatH + off), idx = (s > 0 ? 0 : N) + i;
    YB.slats.setMatrixAt(idx, Math.abs(y0) > h - 1.0 ? _y0 : _ym.makeTranslation(0, y0, 0)); }
  for (const [i, s] of [[0, 1], [1, -1]]) { const y0 = s * (0.6 + off); YB.edges.setMatrixAt(i, Math.abs(y0) > h - 1.0 ? _y0 : _ym.makeTranslation(0, y0, 0)); }
  YB.slats.instanceMatrix.needsUpdate = true; YB.edges.instanceMatrix.needsUpdate = true; }
yDoorPose(0);

// ----- collisions: the hangar stays open as before; shut doors are solid, and the pad holds you while you are on it -----
{ const so = SOLIDS.find(x => x.o === yehoshua), f0 = so.sd, XI = YB.XI;
  const bx = (p, cy, hy) => Math.max(Math.abs(p.x) - XI, Math.abs(p.y - cy) - hy, Math.abs(p.z - YB.doorZ) - 1);
  so.sd = p => { let d = f0(p); if (Math.abs(p.z - YB.doorZ) > 80) return d;
    for (const i of [0, 2]) { const [a, b] = YB.levels[i]; d = Math.min(d, bx(p, (a + b) / 2, (b - a) / 2)); }
    const gap = YB.door * YB.ceil, hh = (YB.ceil - gap) / 2; if (hh > 0.1) for (const s of [-1, 1]) d = Math.min(d, bx(p, s * (gap + hh), hh));
    return d; };
  yehoshua.userData.dockHeld = () => (S.docked && S.dockAt === 'yeh') || !!YB.phase; }

// ----- clearance, docking and departure -----
function yClear() { YB.cleared = true; YB.clrT = clockT; YB.warned = false; say('Cleared to Yehoshua, middle deck, pad one. Enter down her bow under 100. Doors opening.'); log('Yehoshua: docking clearance given'); return 'y_dockOK'; }
function yDepart() { if (S.docked && S.dockAt === 'yeh') { S.docked = false; YB.phase = 'out'; YB.t = 0; YB.cleared = false; sound.klaxon(3); say('Clamps off. Doors opening. Throttle up and fly out down the bow.'); log('Yehoshua: departure'); } return 'y_depart'; }
function yDock(dt) { const rest = YB.padS;
  if (S.dead) { if (S.dockAt === 'yeh') { S.docked = false; S.dockAt = null; } YB.phase = null; return; }
  if (S.docked && S.dockAt === 'yeh') { S.pos.copy(rest); S.q.copy(YB.DQ); S.vel.set(0, 0, 0); S.w.set(0, 0, 0); S.spd = 0; S.thr = 0; S.cruiseOn = false; return; }
  if (YB.phase === 'settle') { YB.t += dt; const k = Math.min(1, dt * 1.6); S.pos.lerp(rest, k); S.q.slerp(YB.DQ, k); S.vel.set(0, 0, 0); S.w.set(0, 0, 0); S.spd = 0; S.thr = 0;
    if (YB.t > 3.2) { YB.phase = null; S.docked = true; S.dockAt = 'yeh'; S.shield = 1; S.gunE = 1; YB.cleared = false; sound.clamp(); sound.klaxon(2);
      say('Clamped on Yehoshua, pad one. Shields and guns recharged. Deck crew out for missiles, fuel and the hull.'); radioQ.length = 0; radioId('y_docked'); log('Yehoshua: docked on pad one'); } return; }
  if (YB.phase === 'out') { const l = yLocal(S.pos); if (l.y < YB.floor + 15) { l.y += dt * 4.5; ySim(l, S.pos); } else { YB.phase = null; S.dockAt = null; } return; }
  if (YB.cleared && clockT - YB.clrT > 600) { YB.cleared = false; say('Yehoshua: docking clearance expired'); }
  if (yInside(4)) { const v = S.lane ? S.spd : S.vel.length(), l = yLocal(S.pos), dx = Math.abs(l.x - YB.pad.x), dz = Math.abs(l.z - YB.pad.z);
    if (!YB.cleared && !YB.warned) { YB.warned = true; say('Yehoshua: no docking clearance. Comms: Request docking.'); }
    if (YB.cleared && v < 10 && dx < 24 && dz < 32) { YB.phase = 'settle'; YB.t = 0; sound.cue('lock'); sound.klaxon(1); say('Pad one has you. Hands off.'); } } else YB.warned = false; }
{ const f = updateDock; updateDock = function (dt) { yDock(dt); yLights(dt); if (S.dockAt === 'yeh' || YB.phase) return; f(dt); }; }

// ----- doors, lamps, clamps and beacons, each frame -----
function yLights(dt) { const t = LIFE.t, near = S.pos.distanceTo(YB.padS) < 20000;
  // doors open for a cleared ship inside 4 km, for a departure, and stay open until you are 300 m clear of them; shut while you are clamped
  const dS = yLocal(S.pos).clone(), out = dS.z < YB.doorZ - 300 || Math.abs(dS.x) > 400 || Math.abs(dS.y) > 300;
  YB.doorWant = YB.phase === 'out' || (YB.cleared && S.pos.distanceTo(YB.padS) < 4000) || (!S.docked && !out && (yInside(-30) || dS.z < YB.doorZ && dS.z > YB.doorZ - 300 && Math.abs(dS.x) < YB.XI && Math.abs(dS.y) < YB.ceil)) ? 1 : 0;
  if (S.docked && S.dockAt === 'yeh' && !YB.phase) YB.doorWant = 0;
  /* BM (Tov on the BL flight: a shuttle came through the shut blast door): Yehoshua's shuttles stand at the back of this deck and leave down the bow,
     so the doors now open for them, and a shuttle waits at 3 m/s until the doors are nearly open */
  if (!YB.noShuttleDoor) { let pass = null; const mine = (S.docked && S.dockAt === 'yeh') || !!YB.phase || yInside(-30);   /* while your ship is on this deck her shuttles hold where they are and the doors follow you alone */
    for (const c of LIFE.craft) { if (!c.path || c.dead || (c.pad !== 'yeh' && c.to !== 'yeh')) continue; const l = yLocal(c.pos, _yc);
      if (Math.abs(l.x) < YB.XI && Math.abs(l.y) < YB.ceil && l.z < YB.inZ + 40 && l.z > YB.doorZ - 650) { if (mine) { c.spd = 0; c.hold = true; continue; } pass = pass || c; if (YB.door < 0.92 && l.z > YB.doorZ - 120) c.spd = Math.min(c.spd, 3); } }
    if (pass) { YB.doorWant = 1; if (YB.passFor !== pass) log('blast doors: Yehoshua middle deck opening for ' + pass.contact.name); } YB.passFor = pass; }
  if (YB.door !== YB.doorWant) { if (!YB.doorRun) { YB.doorRun = true; if (S.pos.distanceTo(YB.padS) < 2500) sound.door(); } YB.door = YB.doorWant ? Math.min(1, YB.door + dt / 7) : Math.max(0, YB.door - dt / 7); yDoorPose(YB.door); }
  else YB.doorRun = false;
  if (!near) return;
  const on = YB.cleared || YB.phase === 'settle';
  YB.lead.forEach((g, i) => { const j = (i / 2) | 0, n = YB.lead.length / 2; if (on) { g.material.color.setHex(0x30ff5a); g.material.opacity = ((t * 9 + j) % 14) < 3.5 ? 1 : 0.15; } else { g.material.color.setHex(0xff3020); g.material.opacity = j > n - 4 ? 0.5 : 0; } });
  const v = S.lane ? S.spd : S.vel.length(), here = S.docked && S.dockAt === 'yeh', l = yLocal(S.pos), over = yInside(0) && Math.abs(l.x - YB.pad.x) < 24 && Math.abs(l.z - YB.pad.z) < 32;
  const col = here || YB.phase === 'settle' ? 0x30ff5a : v < 10 ? 0x30ff5a : v < 20 ? 0xffb347 : 0xff3020, blink = over && v >= 10 ? (((t * 4) | 0) % 2 ? 1 : 0.15) : 1;
  for (const g of YB.padLights) { g.material.color.setHex(col); g.material.opacity = here ? 0.5 : (YB.cleared && S.pos.distanceTo(YB.padS) < 900) || YB.phase === 'settle' ? blink : 0; }
  const shut = here || YB.phase === 'settle' ? 1 : 0; YB.clampK = (YB.clampK || 0) + clamp(shut - (YB.clampK || 0), -dt * 0.8, dt * 0.8);
  for (const c of YB.clamps) { const r = 12.5 - 4.5 * YB.clampK; c.m.position.set(YB.pad.x + Math.cos(c.a) * r, YB.floor + 0.8, YB.pad.z + Math.sin(c.a) * r); }
  const busy = YB.phase || YB.door !== YB.doorWant || (CREW.svc && CREW.svcAt === SITE_YEH); YB.beacons.forEach((b, i) => { b.material.opacity = busy ? (Math.sin(t * 7 + i * Math.PI) > 0.3 ? 1 : 0.1) : 0; }); }

// ----- the deck crew's site -----
const SITE_YEH = { id: 'yeh', name: 'Yehoshua', par: yehoshua, pad: () => YB.pad, floor: () => YB.floor, q: YB.Q, back: () => YB.pad.z + 40, mil: true,
  inside: () => yInside(0), here: () => (S.docked && S.dockAt === 'yeh') || !!YB.phase, near: () => S.pos.distanceTo(YB.padS) < 2000, phase: () => YB.phase, hauler: false, crew: { carts: [], hauler: null, cable: null } };
SITES.push(SITE_YEH);

// ----- comms: Yehoshua Deck answers when you have her tracked, are in her hangar, or are closer to her than to Shilo's bay with nothing tracked -----
{ const f = commOptions; commOptions = function () { const X = (label, p, r) => ({ label, p, r }), here = S.docked && S.dockAt === 'yeh';
    const dock = here ? X('Request departure', 'p_ydep', yDepart) : X('Request docking', 'p_ydock', yClear);
    if (here || YB.phase || yInside(0)) return { who: 'YEHOSHUA DECK', list: [dock, X('Radio check', 'p_yradio', 'y_radio')] };
    const o = f(); if (S.docked) return o;
    if (target && target.obj === yehoshua) return { who: o.who, list: [dock, ...o.list] };
    if (!target && S.pos.distanceTo(YB.padS) < 6000 && S.pos.distanceTo(YB.padS) < S.pos.distanceTo(BAY.pad())) return { who: 'YEHOSHUA DECK', list: [dock, X('Radio check', 'p_yradio', 'y_radio')] };
    return o; }; }

if (Q.has('debug')) window.__yeh = { YB, yInside, yClear, yDepart, site: SITE_YEH, run: src => eval(src),   /* debug only: tools/yehtest.js reads module state with it */
  // put the ship in front of the hangar doors, d metres out down the bow, nose in
  approach: (d = 600) => { const l = new THREE.Vector3(0, 0, YB.doorZ - d); ySim(l, S.pos); S.q.copy(yehoshua.quaternion).multiply(_yq.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI)); S.vel.set(0, 0, 0); S.thr = 0; S.spd = 0; },
  overPad: (h = 8) => { const l = YB.pad.clone(); l.y = YB.floor + h; ySim(l, S.pos); S.q.copy(YB.DQ); S.vel.set(0, 0, 0); S.thr = 0; S.spd = 0; },
  state: () => ({ cleared: YB.cleared, phase: YB.phase, door: +YB.door.toFixed(2), docked: S.docked, at: S.dockAt, inside: yInside(0), local: yLocal(S.pos).toArray().map(Math.round), msl: S.msl, armor: S.armor, svc: !!CREW.svc, svcAt: CREW.svcAt && CREW.svcAt.id, carts: SITE_YEH.crew.carts.map(c => c.kind + ':' + c.task) }) };
