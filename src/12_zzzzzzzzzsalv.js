// ===== CC: SALVAGE SCANNER AND DERELICTS (Tov's idea of 14 Dec, into CC on 17 Dec: "a purchasable scanner that detects residual energy so the player can
// salvage technology and energy sources from derelicts found on adventures") =====
// CREDITS: you start with SALV.cr0 credits. The scanner costs SALV.price and is bought once, docked at any base (comm menu, or "Computer, buy the scanner").
// Credits, the scanner, what is in the hold and which derelicts are stripped are kept in this browser between flights (?newsalvage starts over).
// SCANNER (the SCAN button it adds to the strip, the ] key, or "Computer, scanner on"): a passive receiver for the residual energy of dead ships. For each derelict
// that still holds something it gives a strength, 0 to 100 %, on a log scale of distance, and a bearing that wanders more the weaker the signal. The glass shows a
// teal diamond on the strongest signal (an arrow on the rim when it is off the glass). At SALV.fix strength the scanner fixes the hulk: it gets a name, a range,
// and a place on the traffic list, and "Computer, track the derelict" targets it so INTERCEPT can fly you there.
// SALVAGE: each hulk has three to five salvage points; working them is the mini-game in 12_zzzzzzzzzzzmini.js. Items are energy sources or technology, each worth
// credits. Docked at any base, "Sell salvage" turns the hold and the base store into credits.
// DERELICTS: four in this first pass, all adrift in deep space 76 to 314 km from Shilo (Tov, 17 Dec: wrecks float in deep space; none on the moon). What credits buy beyond the scanner, and what recovered technology does, are open design questions. Log lines start "SALVAGE".
const SALV = { fits: [], charted: [], done: [], tags: [], store: [], on: false, has: false, cr0: 800, cr: 800, price: 300, hold: [], gone: [], fix: 0.45, grab: 250, slow: 8, secs: 12, near: 300, t: 0, best: null, s: 0, dir: new THREE.Vector3(), work: 0, sites: [], scanS: 0, sayT: -99, btn: false, sold: 0, got: 0,
  key: 'shofarSalvage' };
const _sv1 = new THREE.Vector3(), _sv2 = new THREE.Vector3(), _svq = new THREE.Quaternion();
function salvSave() { try { localStorage.setItem(SALV.key, JSON.stringify({ has: SALV.has, cr: SALV.cr, hold: SALV.hold, gone: SALV.gone, fits: SALV.fits, charted: SALV.charted, done: SALV.done, tags: SALV.tags, store: SALV.store })); } catch (e) {} }
{ let d = null; try { if (Q.has('newsalvage')) localStorage.removeItem(SALV.key); d = JSON.parse(localStorage.getItem(SALV.key) || 'null'); } catch (e) {}
  if (d) { SALV.has = !!d.has; SALV.cr = +d.cr || 0; SALV.hold = Array.isArray(d.hold) ? d.hold : []; SALV.gone = Array.isArray(d.gone) ? d.gone : []; SALV.fits = Array.isArray(d.fits) ? d.fits : []; SALV.charted = Array.isArray(d.charted) ? d.charted : []; for (const k of ['done', 'tags', 'store']) SALV[k] = Array.isArray(d[k]) ? d[k] : []; } }
// A WRECK IS ONE OF THE GAME'S OWN SHIPS, BROKEN (Tov, 17 Dec: new things get "the kind of interesting milieu that we have for Shiloh and Mitzpe ... nicely detailed and
// interesting and consistent"). The builder takes a finished ship model, makes a bow half and a stern half of it with clipping planes, sets the stern adrift at an
// angle, darkens every surface, kills the lights and windows, and dresses the break: the plating, the frames and the fittings tear at slightly different places,
// spars and cable runs hang out of both stumps, and a slow cloud of hull plates fills the gap. Deep in the stern a faint teal glow marks what the scanner hears.
// Cost: a wreck is hidden beyond SALV.see m, and there are four in the whole system.
renderer.localClippingEnabled = true;
const WRK = { soot: new THREE.Color(0x121416), spar: new THREE.MeshStandardMaterial({ color: 0x1d2024, roughness: 0.9, metalness: 0.5 }), cable: new THREE.MeshStandardMaterial({ color: 0x0c0d0e, roughness: 1, metalness: 0.1 }), plate: new THREE.MeshStandardMaterial({ color: 0x3a3f45, roughness: 0.85, metalness: 0.45 }), seed: 1 };
const wrnd = () => { WRK.seed = (WRK.seed * 1664525 + 1013904223) >>> 0; return WRK.seed / 4294967296; }, wr2 = a => (wrnd() * 2 - 1) * a;
function wreckHalf(src, n, pt, L, dark) { const root = src.clone(true), mats = new Map(), drop = []; let mi = 0;
  const mat = m => { let w = mats.get(m); if (w) return w; const lp = new THREE.Plane().setFromNormalAndCoplanarPoint(n.clone().add(new THREE.Vector3(wr2(0.12), wr2(0.12), 0)).normalize(), pt.clone().addScaledVector(n, -(mi++ % 4) * L * 0.012 - wrnd() * L * 0.01));
    const U = m.userData && m.userData.U;
    if (U && U.uPaint) { /* a hull material: the same plating, sooted, chipped to bare metal and streaked */ const pc = U.uPaint.value.clone().multiplyScalar(dark).lerp(WRK.soot, 0.25);
      w = hullMat({ scale: U.uScale.value, macro: U.uMacro.value, paint: pc.getHex(), bare: U.uBare.value.clone().multiplyScalar(0.55).getHex(), grimeCol: 0x0b0a09, grime: U.uGrime.value * 1.6 + 0.9, chip: U.uChip.value * 1.5 + 0.7, metal: U.uMetal.value, rough: 1, bump: U.uBump.value, env: 0.5 }); w.userData.U.tAlb.value = U.tAlb.value; w.userData.U.tDet.value = U.tDet.value; }
    else if (m.isShaderMaterial || !m.color || m.isMeshBasicMaterial || (m.emissive && m.emissive.r + m.emissive.g + m.emissive.b > 0.05)) { w = new THREE.MeshStandardMaterial({ color: 0x0b0c0d, roughness: 0.9, metalness: 0.4 }); }   /* lamps, windows and engine throats: dead */ else { w = m.clone(); w.color.multiplyScalar(dark).lerp(WRK.soot, 0.3); if (w.emissive) w.emissive.setScalar(0); w.emissiveMap = null; w.roughness = Math.max(w.roughness ?? 0.8, 0.82); w.metalness = (w.metalness ?? 0.3) * 0.7; }
    w.side = THREE.DoubleSide; w.clippingPlanes = [new THREE.Plane()]; w.userData.lp = lp; mats.set(m, w); return w; };
  root.traverse(x => { if (x.isSprite || x.isLight || x.isPoints || x.isLine) { drop.push(x); return; } if (!x.isMesh) return; x.material = Array.isArray(x.material) ? x.material.map(mat) : mat(x.material); x.castShadow = x.receiveShadow = false;
    x.onBeforeRender = function () { const ms = Array.isArray(this.material) ? this.material : [this.material]; for (const w of ms) if (w.userData.lp) w.clippingPlanes[0].copy(w.userData.lp).applyMatrix4(root.matrixWorld); }; });
  for (const x of drop) if (x.parent) x.parent.remove(x); root.userData.ent = null; return root; }
// src: a ship model with its long axis on z. Returns a group about L long, centred on the break.
function buildWreck(src, seed, o = {}) { WRK.seed = seed * 7919 + 13; src.position.set(0, 0, 0); src.rotation.set(0, 0, 0); src.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(src), sz = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3()), L = sz.z, W = sz.x, H = sz.y;
  const g = new THREE.Group(), cut = new THREE.Vector3(c.x, c.y, c.z + L * (o.cut ?? 0.07)), dark = o.dark ?? 0.42;
  const bow = wreckHalf(src, new THREE.Vector3(0, 0, -1), cut, L, dark), stern = wreckHalf(src, new THREE.Vector3(0, 0, 1), cut.clone().add(new THREE.Vector3(0, 0, L * 0.015)), L, dark * 0.9);
  const A = new THREE.Group(), B = new THREE.Group(); A.add(bow); B.add(stern); bow.position.copy(cut).negate(); stern.position.copy(cut).negate();   /* each half turns about the break */
  A.position.set(0, 0, -L * 0.03); A.rotation.set(0.05, -0.08, 0.1); B.position.set(L * 0.07, -L * 0.05, L * 0.11); B.rotation.set(0.22, 0.34, -0.5); g.add(A, B);
  // the stumps: frames and spars poking out of both halves, and cable runs trailing off them
  const rr = Math.min(W, H) * 0.3, t = Math.max(0.12, L * 0.004);
  for (const [P, dir] of [[A, 1], [B, -1]]) { for (let i = 0; i < 9; i++) { const len = L * (0.03 + wrnd() * 0.08), m = new THREE.Mesh(new THREE.BoxGeometry(t * (1 + wrnd() * 1.5), t * (1 + wrnd()), len), WRK.spar); m.position.set(wr2(rr), wr2(rr), dir * len * 0.3); m.rotation.set(wr2(0.5), wr2(0.5), wr2(1.5)); P.add(m); }
    for (let i = 0; i < 5; i++) { const a = new THREE.Vector3(wr2(rr), wr2(rr), 0), e = a.clone().add(new THREE.Vector3(wr2(L * 0.08), wr2(L * 0.08), dir * L * (0.05 + wrnd() * 0.09))), mid = a.clone().lerp(e, 0.5).add(new THREE.Vector3(wr2(L * 0.05), wr2(L * 0.05), dir * L * 0.03));
      P.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, e), 10, t * 0.22, 5), WRK.cable)); }
    for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(rr * (0.35 + wrnd() * 0.5), t * 0.5, rr * (0.3 + wrnd() * 0.4)), WRK.hull ||= hullMat({ paint: 0x2b2e31, scale: 5, grime: 2.2, chip: 2, grimeCol: 0x0b0a09, rough: 1, env: 0.4 })); m.position.set(wr2(rr * 0.9), wr2(rr * 0.9), dir * L * 0.012); m.rotation.set(wr2(0.9), wr2(0.4), wr2(0.9)); P.add(m); } }   /* peeled deck plates */
  // the debris: hull plates and scraps drifting in and round the gap, one draw call
  { const N = o.debris ?? 70, im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.07, 0.72), WRK.hull ||= hullMat({ paint: 0x2b2e31, scale: 5, grime: 2.2, chip: 2, grimeCol: 0x0b0a09, rough: 1, env: 0.4 }), N), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3(), M4 = new THREE.Matrix4();
    for (let i = 0; i < N; i++) { const far = wrnd() < 0.25 ? 2.4 : 1, k = L * (0.006 + wrnd() * wrnd() * 0.03); p.set(L * 0.035 + wr2(L * 0.13 * far), -L * 0.025 + wr2(L * 0.11 * far), L * 0.04 + wr2(L * 0.2 * far)); e.set(wr2(3.1), wr2(3.1), wr2(3.1)); q.setFromEuler(e); sc.set(k * (0.6 + wrnd()), k * (0.4 + wrnd() * 3), k * (0.5 + wrnd())); im.setMatrixAt(i, M4.compose(p, q, sc)); }
    im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; g.add(im); }
  // what is left alive: a faint glow deep in the stern
  g.userData.ember = glow(0x5fe0c8, Math.max(3, L * 0.035), [0, 0, L * 0.16], B, 0.35); g.userData.L = L; g.userData.W = W; g.userData.H = H; g.userData.halves = [A, B]; return g; }
// name, kind, credits, size: hold units (1 or 2), or 'big' for a part no fighter can carry: tag it with a beacon and send the tug (12_zzzzzzzzzzzmini.js)
const SALV_ITEMS = { cell: ['fuel cell bank', 'energy', 120, 1], cap: ['capacitor ring', 'energy', 200, 1], nav: ['navigation core', 'tech', 260, 1], log: ["ship's log memory", 'tech', 150, 1], lens: ['sensor lens array', 'tech', 340, 2], coil: ['shield coil', 'tech', 380, 2],
  core: ['reactor core, still warm', 'energy', 900, 'big'], drive: ['main drive coil', 'tech', 800, 'big'], tank: ['fuel bladder, half full', 'energy', 700, 'big'], gunm: ['raider gun mount', 'tech', 1000, 'big'] };
// id, name, what the scanner hears it out to (m), what it holds, where it drifts in the fleet's frame, and the ship it was.
// Why nobody has stripped them: each went dark in the first Midianite raids, well off the lanes. A cold hull with no transponder returns almost nothing on radar
// at these ranges, and the fleet has had no time to search. The residual-energy scanner is the first instrument that can find them.
// pts: the salvage points of each wreck: id, name, what is there, its hazard ('rad' a leaking reactor, 'arc' live capacitors, 'deb' loose plates, '' none),
// which half (0 bow, 1 stern), and where on that half: across and up as shares of the half-beam and half-height, along as a share of the half's length from the break.
const SALV_DEF = [
  { id: 'courier', name: 'Derelict courier', hear: 160000, p: [60000, 14000, -45000], make: () => { const o = buildShuttle('navy'); o.scale.setScalar(2.2); const g = new THREE.Group(); g.add(o); return g; }, debris: 36,
    pts: [['pit', 'Flight deck', 'nav', '', 0, 0, 0.7, 0.75], ['cab', 'Passenger cabin', 'log', 'deb', 0, 0.6, 0.2, 0.25], ['pwr', 'Power bay', 'cell', 'arc', 1, -0.5, 0.3, 0.55]] },
  { id: 'hauler', name: 'Derelict hauler', hear: 200000, p: [-95000, 22000, -70000], make: () => buildFreighter(7),
    pts: [['brg', 'Bridge', 'log', '', 0, 0, 0.9, 0.8], ['hold', 'Number two hold', 'cap', 'deb', 0, 0.8, 0.1, 0.35], ['aux', 'Auxiliary power room', 'cell', 'arc', 1, -0.7, 0.3, 0.3], ['eng', 'Engine room', 'drive', 'rad', 1, 0.2, -0.6, 0.8]] },
  { id: 'frigate', name: 'Derelict raider frigate', hear: 260000, p: [-150000, -30000, 120000], make: () => { const o = buildCapital('frigate', 200, '\u05d7\u05e8\u05d1', '4'); o.traverse(x => { if (x.material === M.capHull || x.material === M.capTek) x.material = M.orev; }); return o; }, dark: 0.6,
    pts: [['mast', 'Sensor mast', 'lens', 'arc', 0, 0.1, 0.9, 0.6], ['shd', 'Shield room', 'coil', 'arc', 0, -0.7, 0, 0.25], ['gun', 'Forward gun deck', 'gunm', 'deb', 0, 0.6, 0.5, 0.85], ['rx', 'Reactor room', 'core', 'rad', 1, 0, -0.5, 0.6]] },
  { id: 'tanker', name: 'Derelict tanker', hear: 320000, p: [210000, 40000, 230000], make: () => { const o = buildFreighter(11); o.scale.setScalar(1.5); const g = new THREE.Group(); g.add(o); return g; },
    pts: [['crew', 'Crew deck', 'cell', '', 0, 0, 0.9, 0.8], ['pump', 'Pump room', 'cap', 'arc', 0, 0.7, -0.2, 0.3], ['farm', 'Tank farm', 'tank', 'deb', 1, -0.8, 0.2, 0.25], ['store', 'Aft store', 'cell', 'deb', 1, 0.7, 0.5, 0.6], ['rx', 'Reactor room', 'core', 'rad', 1, 0, -0.6, 0.85]] }];
SALV.see = 45000;
for (const D of SALV_DEF) { const s = { D, id: D.id, items: [], wake: 0, pts: D.pts.map(([id, name, item, hz, half, u, v, w]) => ({ id, name, item, hz, half, u, v, w, done: SALV.gone.includes(D.id) || SALV.done.includes(D.id + ':' + id), tag: SALV.tags.includes(D.id + ':' + id), work: 0, hot: -99, ch: 0, ph: 'quiet', hzT: 6, d: 1e9, w3: new THREE.Vector3() })), fixed: false, c: null, obj: null, p: new THREE.Vector3(...D.p), ph: D.p[0] * 1e-4 % 9 };
  s.obj = buildWreck(D.make(), SALV_DEF.indexOf(D) + 3, D); D.len = s.obj.userData.L; s.items = s.pts.filter(p => !p.done).map(p => p.item); s.obj.rotation.set(s.ph, s.ph * 1.7, s.ph * 0.6); s.obj.position.copy(s.p); world.add(s.obj); SALV.sites.push(s); }
function salvAt(s) { return s.p; }
function salvStrength(s, d) { return clamp(1 - Math.log(Math.max(d, SALV.near) / SALV.near) / Math.log(s.D.hear / SALV.near), 0, 1); }
function salvHoldValue() { return SALV.hold.concat(SALV.store).reduce((a, k) => a + (SALV_ITEMS[k] ? SALV_ITEMS[k][2] : 0), 0); }
function salvButton() { if (SALV.btn || !SALV.has) return; SALV.btn = true; FN.push(['SCAN', () => salvSet(!SALV.on, 'switch'), () => SALV.on, () => SALV.on ? 'SCAN ' + Math.round(SALV.s * 100) + '%' : 'SCAN']); fnKey = ''; fnDraw(); }
function salvSet(on, how) { if (!SALV.has) { say('No salvage scanner fitted. Buy one docked at any base: ' + SALV.price + ' credits, you have ' + SALV.cr + '.'); log('SALVAGE: scanner asked for, none fitted (' + how + ')'); return false; }
  if (on === SALV.on) { say('Scanner already ' + (on ? 'on' : 'off')); return true; } SALV.on = on; SALV.t = 0; SALV.best = null; SALV.s = 0; sound.cue(on ? 'lock' : 'thunk'); say(on ? 'Salvage scanner on. Listening for residual energy.' : 'Salvage scanner off'); log('SALVAGE: scanner ' + (on ? 'on' : 'off') + ' (' + how + ')'); fnKey = ''; fnDraw(); return true; }
function salvBuy(how) { if (SALV.has) { say('The scanner is already fitted'); return false; } if (!S.docked) { say('Dock at a base to buy the scanner'); log('SALVAGE: buy refused, not docked (' + how + ')'); return false; }
  if (SALV.cr < SALV.price) { say('The scanner costs ' + SALV.price + ' credits. You have ' + SALV.cr + '.'); log('SALVAGE: buy refused, ' + SALV.cr + ' credits'); return false; }
  SALV.cr -= SALV.price; SALV.has = true; salvSave(); salvButton(); sound.cue('lock'); say('Salvage scanner fitted for ' + SALV.price + ' credits. ' + SALV.cr + ' left. SCAN is on the strip.'); log('SALVAGE: scanner bought for ' + SALV.price + ' credits at ' + (S.dockAt || 'Shilo') + ' (' + how + '), ' + SALV.cr + ' left'); return true; }
function salvSell(how) { if (!S.docked) { say('Dock at a base to sell salvage'); return false; } if (!SALV.hold.length && !SALV.store.length) { say('The hold is empty'); return false; } const v = salvHoldValue(), all = SALV.hold.concat(SALV.store), n = all.length;
  log('SALVAGE: sold ' + n + ' items for ' + v + ' credits at ' + (S.dockAt || 'Shilo') + ' (' + how + '): ' + all.map(k => SALV_ITEMS[k][0]).join(', ') + '; balance ' + (SALV.cr + v)); SALV.cr += v; SALV.sold += v; SALV.hold = []; SALV.store = []; salvSave(); sound.cue('lock'); say('Sold ' + n + ' items for ' + v + ' credits. Balance ' + SALV.cr + '.'); return true; }
function salvReport() { const fx = SALV.sites.filter(s => s.fixed && s.items.length); say((SALV.has ? 'Scanner ' + (SALV.on ? 'on' + (SALV.best ? ', signal ' + Math.round(SALV.s * 100) + ' percent' : ', no signal') : 'off') : 'No scanner') + '. Hold: ' + (SALV.hold.length ? SALV.hold.length + ' items worth ' + salvHoldValue() : 'empty') + '. ' + SALV.cr + ' credits.' + (fx.length ? ' Fixed: ' + fx.map(s => s.D.name).join(', ') + '.' : '')); }
function salvFix(s, d) { s.fixed = true; const c = s.c = { name: s.D.name, he: 'שלד', cls: 'Derelict, residual energy', obj: s.obj, kind: 'B', emit: 0, r: Math.max(20, (s.D.len || 80) * 0.5), plan: 'mark', derelict: s, vox: true, sq: { mode: 'silent', code: '', call: s.D.name.toUpperCase(), type: 'Derelict hull', fac: 'None' } };   /* cold and silent: on the list by radar, or inside 4 km by eye */
  if (s.obj && !CONTACTS.includes(c)) CONTACTS.push(c); sound.cue('lock'); say('Scanner fix: ' + s.D.name + ', ' + (d / 1000).toFixed(1) + ' kilometres. ' + s.items.length + ' energy traces aboard.'); log('SALVAGE: fix on ' + s.D.name + ' at ' + (d / 1000).toFixed(1) + ' km, strength ' + Math.round(SALV.s * 100) + '%, ' + s.items.length + ' items aboard'); if (!target && s.obj) target = c; }
function salvTrack() { const s = SALV.sites.filter(x => x.fixed && x.items.length && x.c && x.obj).sort((a, b) => salvAt(a).distanceTo(S.pos) - salvAt(b).distanceTo(S.pos))[0]; if (!s) { say(SALV.has ? 'No derelict fixed yet. Follow the scanner diamond.' : 'No derelict known'); return false; } target = s.c; sound.cue('lock'); say('Target: ' + s.D.name); return true; }
// once a frame
{ const f = updateRings; updateRings = function (dt) { guard('rings', f, dt); for (const s of SALV.sites) { const d = s.p.distanceTo(S.pos); s.obj.visible = d < SALV.see; if (!s.obj.visible) continue; s.obj.rotation.x += dt * 0.006; s.obj.rotation.y += dt * 0.004; const h = s.obj.userData.halves; h[1].rotation.z -= dt * 0.003; s.obj.userData.ember.material.opacity = s.items.length ? 0.22 + 0.16 * Math.sin(clockT * 1.3 + s.ph) : 0; }
    if (!SALV.on || S.dead) { SALV.best = null; SALV.work = 0; return; } SALV.scanS += dt; let best = null, bs = 0, bd = 0;
    for (const s of SALV.sites) { if (!s.items.length) continue; const d = salvAt(s).distanceTo(S.pos), k = salvStrength(s, d); if (k > bs) { bs = k; best = s; bd = d; } }
    if (best && !SALV.best && clockT - SALV.sayT > 20) { SALV.sayT = clockT; say('Residual energy, ' + Math.round(bs * 100) + ' percent. Follow the diamond.'); log('SALVAGE: signal picked up, ' + Math.round(bs * 100) + '%, ' + Math.round(bd / 1000) + ' km from its source'); }
    SALV.best = best; SALV.s = bs; SALV.d = bd; if (!best) { SALV.work = 0; return; }
    // the bearing: true, plus a slow wander that shrinks as the signal grows; none once fixed
    const err = best.fixed ? 0 : (1 - bs) * (1 - bs) * 0.45, t = clockT * 0.13 + best.ph; _sv1.copy(best.p).sub(S.pos).normalize(); _sv2.set(Math.sin(t * 1.7), Math.sin(t * 2.3 + 1), Math.sin(t * 1.1 + 2)).multiplyScalar(err); SALV.dir.copy(_sv1).add(_sv2).normalize();
    if (!best.fixed && bs >= SALV.fix) salvFix(best, bd);
    /* the salvage arm, the hazards, the raiders and the tug: 12_zzzzzzzzzzzmini.js */ }; }
// the glass: a teal diamond on the signal, an arrow on the rim when it is off the glass, strength beside it; a bar while the arm works
{ const f = drawHud; drawHud = function () { guard('hud', f); if (!SALV.on || !SALV.best || S.dead || S.docked) return; const g = hudG, s = SALV.best, col = '#5fe0c8'; _svq.copy(S.q).invert(); const dc = _sv1.copy(SALV.dir).applyQuaternion(_svq), v = hudPt(dc);
    const lab = s.fixed ? s.D.name.toUpperCase() + '  ' + (SALV.d > 2000 ? (SALV.d / 1000).toFixed(1) + ' km' : Math.round(SALV.d) + ' m') : 'RESIDUAL ' + Math.round(SALV.s * 100) + '%'; g.save(); g.strokeStyle = g.fillStyle = col; g.lineWidth = 3; g.textAlign = 'center'; g.font = '600 20px Oxanium, sans-serif';
    if (s.fixed && SALV.d < 1500) { /* close in, the salvage points take over from the diamond */ }
    else if (v && Math.abs(v[0] - 512) < 430 && Math.abs(v[1] - 512) < 430) { const r = s.fixed ? 20 : 14 + (1 - SALV.s) * 26; g.beginPath(); g.moveTo(v[0], v[1] - r); g.lineTo(v[0] + r, v[1]); g.lineTo(v[0], v[1] + r); g.lineTo(v[0] - r, v[1]); g.closePath(); g.stroke(); g.fillText(lab, v[0], v[1] + r + 24); }
    else { let ax = dc.x, ay = -dc.y; if (Math.hypot(ax, ay) < 1e-3) ay = 1; const a = Math.atan2(ay, ax), px = 512 + Math.cos(a) * 360, py = 512 + Math.sin(a) * 360; g.save(); g.translate(px, py); g.rotate(a); g.beginPath(); g.moveTo(24, 0); g.lineTo(-8, -15); g.lineTo(-8, 15); g.closePath(); g.stroke(); g.restore(); g.fillText(lab, clamp(px, 180, 844), py + (py > 512 ? -24 : 36)); }
    miniHud(g, s);
    g.restore(); hudT.needsUpdate = true; }; }
// docked at any base: buy the scanner, sell the hold
{ const f = commOptions; commOptions = function () { const o = f(); if (!S.docked || !o || !o.list) return o; const X = (label, act) => ({ label, p: 'p_radio', r: 'r_radio', act }), add = [];
    if (!SALV.has) add.push(X('Buy salvage scanner (' + SALV.price + ' of your ' + SALV.cr + ' credits)', () => salvBuy('comm'))); if (SALV.hold.length + SALV.store.length) add.push(X('Sell salvage (' + (SALV.hold.length + SALV.store.length) + ' items, ' + salvHoldValue() + ' credits)', () => salvSell('comm')));
    return add.length ? { who: o.who, list: o.list.filter(x => !/^Radio check$/.test(x.label)).concat(add).slice(0, 5) } : o; }; }
{ const f = commSend; commSend = function (i) { const o = comm.opts && comm.opts.list[i]; if (o && o.act) { openComm(false); o.act(); return; } return f.apply(this, arguments); }; }
addEventListener('keydown', e => { if (!e.repeat && e.code === 'BracketRight' && !paused && !(typeof comm !== 'undefined' && comm.open)) salvSet(!SALV.on, 'key'); });
VC_CMDS.push(['SENSORS', 'scanner on / off (salvage scanner)', /^(?:salvage )?scanner (on|off)$|^(start|stop) (?:the )?scan(?:ner|ning)?$|^scan(?: for (?:salvage|derelicts|residual energy))?$/, m => salvSet(m[1] ? m[1] === 'on' : m[2] ? m[2] === 'start' : true, 'voice')],
  ['SENSORS', 'buy the scanner (docked)', /^buy (?:the |a )?(?:salvage )?scanner$/, () => salvBuy('voice')], ['SENSORS', 'sell salvage (docked)', /^sell (?:the |my )?(?:salvage|hold|cargo)$/, () => salvSell('voice')],
  ['SENSORS', 'track the derelict (nearest fixed hulk)', /^(?:track|target|lock)(?: the| nearest)? (?:derelict|hulk|wreck|signal|salvage)$/, () => salvTrack()],
  ['SENSORS', 'salvage report (scanner, hold, credits)', /^(?:salvage (?:report|status)|cargo|hold status|credits|how many credits(?: do i have)?|what is in (?:the|my) hold)$/, () => salvReport()]);
GUIDE.push(['Salvage scanner on or off', ']', '', 'SCAN button under the scope (once bought)']); { const pg = GUIDE_PAGES.find(x => x[0] === 'SENSORS AND JAMMER'); if (pg) pg[1].push('Salvage scanner on or off'); }
salvButton();
{ const f = log; log = function (m) { if (m === 'session ended' || /^flight ended from the cockpit/.test(String(m))) f('SALVAGE: scanner ' + (SALV.has ? 'fitted, on for ' + Math.round(SALV.scanS) + ' s' : 'not fitted') + '; fixed ' + SALV.sites.filter(s => s.fixed).map(s => s.D.name).join(', ') + (SALV.sites.some(s => s.fixed) ? '' : 'nothing') + '; taken ' + SALV.got + ' items this flight; sold for ' + SALV.sold + '; hold ' + SALV.hold.length + ' items; ' + SALV.cr + ' credits'); return f(m); }; }
if (Q.has('debug')) window.__salv = SALV;
