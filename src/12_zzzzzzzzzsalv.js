// ===== CC: SALVAGE SCANNER AND DERELICTS (Tov's idea of 14 Dec, into CC on 17 Dec: "a purchasable scanner that detects residual energy so the player can
// salvage technology and energy sources from derelicts found on adventures") =====
// CREDITS: you start with SALV.cr0 credits. The scanner costs SALV.price and is bought once, docked at any base (comm menu, or "Computer, buy the scanner").
// Credits, the scanner, what is in the hold and which derelicts are stripped are kept in this browser between flights (?newsalvage starts over).
// SCANNER (the SCAN button it adds to the strip, the ] key, or "Computer, scanner on"): a passive receiver for the residual energy of dead ships. For each derelict
// that still holds something it gives a strength, 0 to 100 %, on a log scale of distance, and a bearing that wanders more the weaker the signal. The glass shows a
// teal diamond on the strongest signal (an arrow on the rim when it is off the glass). At SALV.fix strength the scanner fixes the hulk: it gets a name, a range,
// and a place on the traffic list, and "Computer, track the derelict" targets it so INTERCEPT can fly you there.
// SALVAGE: hold within SALV.grab m of a fixed hulk at under SALV.slow m/s and the salvage arm works through what it holds, SALV.secs s an item. Items are
// energy sources or technology, each worth credits. Docked at any base, "Sell salvage" turns the hold into credits.
// DERELICTS: five in this first pass. Two sit on the moon (the old hauler by Mitzpe, a lander on the floor of the Rift), three drift in the fleet's frame 76 to
// 310 km from Shilo. What credits buy beyond the scanner, and what recovered technology does, are open design questions. Log lines start "SALVAGE".
const SALV = { on: false, has: false, cr0: 500, cr: 500, price: 300, hold: [], gone: [], fix: 0.45, grab: 250, slow: 8, secs: 12, near: 300, t: 0, best: null, s: 0, dir: new THREE.Vector3(), work: 0, sites: [], scanS: 0, sayT: -99, btn: false, sold: 0, got: 0,
  key: 'shofarSalvage' };
const _sv1 = new THREE.Vector3(), _sv2 = new THREE.Vector3(), _svq = new THREE.Quaternion();
function salvSave() { try { localStorage.setItem(SALV.key, JSON.stringify({ has: SALV.has, cr: SALV.cr, hold: SALV.hold, gone: SALV.gone })); } catch (e) {} }
{ let d = null; try { if (Q.has('newsalvage')) localStorage.removeItem(SALV.key); d = JSON.parse(localStorage.getItem(SALV.key) || 'null'); } catch (e) {}
  if (d) { SALV.has = !!d.has; SALV.cr = +d.cr || 0; SALV.hold = Array.isArray(d.hold) ? d.hold : []; SALV.gone = Array.isArray(d.gone) ? d.gone : []; } }
// a dead hull: plates, a broken spine and a cold engine bell, dark and tumbling slowly
function buildDerelict(len) { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x2b2f33, roughness: 0.9, metalness: 0.35 }), m2 = new THREE.MeshStandardMaterial({ color: 0x141618, roughness: 1, metalness: 0.1 });
  const add = (geo, mat, p, r) => { const x = new THREE.Mesh(geo, mat); x.position.set(...p); if (r) x.rotation.set(...r); g.add(x); return x; }, L = len;
  add(new THREE.CylinderGeometry(L * 0.11, L * 0.13, L * 0.55, 10, 1, true), m, [0, 0, L * 0.1], [Math.PI / 2, 0, 0]).material.side = THREE.DoubleSide; add(new THREE.BoxGeometry(L * 0.07, L * 0.07, L * 0.5), m2, [0, 0, -L * 0.3], [0.05, 0.12, 0]);
  add(new THREE.CylinderGeometry(L * 0.14, L * 0.09, L * 0.14, 10), m2, [0, 0, L * 0.44], [Math.PI / 2, 0, 0]); add(new THREE.BoxGeometry(L * 0.34, L * 0.015, L * 0.2), m, [L * 0.2, L * 0.03, L * 0.05], [0, 0, 0.5]);
  add(new THREE.BoxGeometry(L * 0.22, L * 0.012, L * 0.16), m, [-L * 0.17, -L * 0.05, -L * 0.12], [0.3, 0.2, -0.7]); add(new THREE.BoxGeometry(L * 0.1, L * 0.09, L * 0.12), m, [L * 0.03, L * 0.07, -L * 0.52], [0.4, 0.3, 0.2]);
  g.userData.L = L; return g; }
const SALV_ITEMS = { cell: ['fuel cell bank', 'energy', 120], core: ['reactor core, still warm', 'energy', 420], cap: ['capacitor ring', 'energy', 200], nav: ['navigation core', 'tech', 260], lens: ['sensor lens array', 'tech', 340], coil: ['shield coil', 'tech', 380], log: ["ship's log memory", 'tech', 150] };
// id, name, what the scanner hears it out to (m), what it holds, and where: adrift in the fleet's frame, or fixed to the moon
const SALV_DEF = [
  { id: 'hauler', name: 'Hauler wreck at Mitzpe', hear: 60000, items: ['cell', 'log'], moon: 'base', at: [820, 60, 420], model: false },
  { id: 'lander', name: 'Lander in the Rift', hear: 90000, items: ['cap', 'nav'], moon: 'rift', a: 0.6, len: 34 },
  { id: 'courier', name: 'Derelict courier', hear: 160000, items: ['cell', 'nav', 'log'], p: [60000, 14000, -45000], len: 48 },
  { id: 'frigate', name: 'Derelict frigate', hear: 260000, items: ['core', 'coil', 'lens'], p: [-150000, -30000, 120000], len: 150 },
  { id: 'tanker', name: 'Derelict tanker', hear: 320000, items: ['core', 'cap', 'cell', 'cell'], p: [210000, 40000, 230000], len: 210 }];
for (const D of SALV_DEF) { const s = { D, id: D.id, items: SALV.gone.includes(D.id) ? [] : D.items.slice(), fixed: false, c: null, obj: null, p: new THREE.Vector3(), ph: Math.random() * 9 };
  if (D.model !== false) { s.obj = buildDerelict(D.len); s.obj.rotation.set(s.ph, s.ph * 1.7, s.ph * 0.6); world.add(s.obj); if (D.p) s.obj.position.set(...D.p); }
  if (D.p) s.p.set(...D.p); SALV.sites.push(s); }
// where a site is now, in the world group's frame (the moon's two ride with her)
function salvAt(s) { const D = s.D; if (D.p) return s.p; if (D.moon === 'base') return s.p.set(...D.at).applyQuaternion(MB.obj.quaternion).add(MB.obj.position);
  if (!s.loc) { s.loc = mtRift(mtRiftAngle(MT.B) + D.a, new THREE.Vector3()); s.h = mtH(s.loc.x, s.loc.y, s.loc.z); s.loc.multiplyScalar(MOON_R + s.h + 6); }
  s.p.copy(s.loc).applyQuaternion(moon.quaternion).add(ORB.moon); if (s.obj) { s.obj.position.copy(s.p); if (!s.q0) s.q0 = new THREE.Quaternion().setFromUnitVectors(_sv1.set(0, 1, 0), _sv2.copy(s.loc).normalize()).multiply(_svq.setFromAxisAngle(_sv1.set(0, 0, 1), 0.5)); s.obj.quaternion.copy(moon.quaternion).multiply(s.q0); } return s.p; }
function salvStrength(s, d) { return clamp(1 - Math.log(Math.max(d, SALV.near) / SALV.near) / Math.log(s.D.hear / SALV.near), 0, 1); }
function salvHoldValue() { return SALV.hold.reduce((a, k) => a + (SALV_ITEMS[k] ? SALV_ITEMS[k][2] : 0), 0); }
function salvButton() { if (SALV.btn || !SALV.has) return; SALV.btn = true; FN.push(['SCAN', () => salvSet(!SALV.on, 'switch'), () => SALV.on, () => SALV.on ? 'SCAN ' + Math.round(SALV.s * 100) + '%' : 'SCAN']); fnKey = ''; fnDraw(); }
function salvSet(on, how) { if (!SALV.has) { say('No salvage scanner fitted. Buy one docked at any base: ' + SALV.price + ' credits, you have ' + SALV.cr + '.'); log('SALVAGE: scanner asked for, none fitted (' + how + ')'); return false; }
  if (on === SALV.on) { say('Scanner already ' + (on ? 'on' : 'off')); return true; } SALV.on = on; SALV.t = 0; SALV.best = null; SALV.s = 0; sound.cue(on ? 'lock' : 'thunk'); say(on ? 'Salvage scanner on. Listening for residual energy.' : 'Salvage scanner off'); log('SALVAGE: scanner ' + (on ? 'on' : 'off') + ' (' + how + ')'); fnKey = ''; fnDraw(); return true; }
function salvBuy(how) { if (SALV.has) { say('The scanner is already fitted'); return false; } if (!S.docked) { say('Dock at a base to buy the scanner'); log('SALVAGE: buy refused, not docked (' + how + ')'); return false; }
  if (SALV.cr < SALV.price) { say('The scanner costs ' + SALV.price + ' credits. You have ' + SALV.cr + '.'); log('SALVAGE: buy refused, ' + SALV.cr + ' credits'); return false; }
  SALV.cr -= SALV.price; SALV.has = true; salvSave(); salvButton(); sound.cue('lock'); say('Salvage scanner fitted for ' + SALV.price + ' credits. ' + SALV.cr + ' left. SCAN is on the strip.'); log('SALVAGE: scanner bought for ' + SALV.price + ' credits at ' + (S.dockAt || 'Shilo') + ' (' + how + '), ' + SALV.cr + ' left'); return true; }
function salvSell(how) { if (!S.docked) { say('Dock at a base to sell salvage'); return false; } if (!SALV.hold.length) { say('The hold is empty'); return false; } const v = salvHoldValue(), n = SALV.hold.length;
  log('SALVAGE: sold ' + n + ' items for ' + v + ' credits at ' + (S.dockAt || 'Shilo') + ' (' + how + '): ' + SALV.hold.map(k => SALV_ITEMS[k][0]).join(', ') + '; balance ' + (SALV.cr + v)); SALV.cr += v; SALV.sold += v; SALV.hold = []; salvSave(); sound.cue('lock'); say('Sold ' + n + ' items for ' + v + ' credits. Balance ' + SALV.cr + '.'); return true; }
function salvReport() { const fx = SALV.sites.filter(s => s.fixed && s.items.length); say((SALV.has ? 'Scanner ' + (SALV.on ? 'on' + (SALV.best ? ', signal ' + Math.round(SALV.s * 100) + ' percent' : ', no signal') : 'off') : 'No scanner') + '. Hold: ' + (SALV.hold.length ? SALV.hold.length + ' items worth ' + salvHoldValue() : 'empty') + '. ' + SALV.cr + ' credits.' + (fx.length ? ' Fixed: ' + fx.map(s => s.D.name).join(', ') + '.' : '')); }
function salvFix(s, d) { s.fixed = true; const c = s.c = { name: s.D.name, he: 'שלד', cls: 'Derelict, residual energy', obj: s.obj || MB.obj, kind: 'B', emit: 0, r: (s.D.len || 80) * 0.5, plan: 'mark', derelict: s, vox: true, sq: { mode: 'silent', code: '', call: s.D.name.toUpperCase(), type: 'Derelict hull', fac: 'None' } };   /* cold and silent: on the list by radar, or inside 4 km by eye */
  if (s.obj && !CONTACTS.includes(c)) CONTACTS.push(c); sound.cue('lock'); say('Scanner fix: ' + s.D.name + ', ' + (d / 1000).toFixed(1) + ' kilometres. ' + s.items.length + ' energy traces aboard.'); log('SALVAGE: fix on ' + s.D.name + ' at ' + (d / 1000).toFixed(1) + ' km, strength ' + Math.round(SALV.s * 100) + '%, ' + s.items.length + ' items aboard'); if (!target && s.obj) target = c; }
function salvTrack() { const s = SALV.sites.filter(x => x.fixed && x.items.length && x.c && x.obj).sort((a, b) => salvAt(a).distanceTo(S.pos) - salvAt(b).distanceTo(S.pos))[0]; if (!s) { say(SALV.has ? 'No derelict fixed yet. Follow the scanner diamond.' : 'No derelict known'); return false; } target = s.c; sound.cue('lock'); say('Target: ' + s.D.name); return true; }
// once a frame
{ const f = updateRings; updateRings = function (dt) { f(dt); for (const s of SALV.sites) { if (s.D.moon) salvAt(s); else if (s.obj) { s.obj.rotation.x += dt * 0.02; s.obj.rotation.y += dt * 0.013; } }
    if (!SALV.on || S.dead) { SALV.best = null; SALV.work = 0; return; } SALV.scanS += dt; let best = null, bs = 0, bd = 0;
    for (const s of SALV.sites) { if (!s.items.length) continue; const d = salvAt(s).distanceTo(S.pos), k = salvStrength(s, d); if (k > bs) { bs = k; best = s; bd = d; } }
    if (best && !SALV.best && clockT - SALV.sayT > 20) { SALV.sayT = clockT; say('Residual energy, ' + Math.round(bs * 100) + ' percent. Follow the diamond.'); log('SALVAGE: signal picked up, ' + Math.round(bs * 100) + '%, ' + Math.round(bd / 1000) + ' km from its source'); }
    SALV.best = best; SALV.s = bs; SALV.d = bd; if (!best) { SALV.work = 0; return; }
    // the bearing: true, plus a slow wander that shrinks as the signal grows; none once fixed
    const err = best.fixed ? 0 : (1 - bs) * (1 - bs) * 0.45, t = clockT * 0.13 + best.ph; _sv1.copy(best.p).sub(S.pos).normalize(); _sv2.set(Math.sin(t * 1.7), Math.sin(t * 2.3 + 1), Math.sin(t * 1.1 + 2)).multiplyScalar(err); SALV.dir.copy(_sv1).add(_sv2).normalize();
    if (!best.fixed && bs >= SALV.fix) salvFix(best, bd);
    // the salvage arm
    if (best.fixed && bd < SALV.grab && !S.docked) { const slow = S.vel.length() < SALV.slow || best.D.moon && S.vel.length() < SALV.slow * 1.5;
      if (slow) { if (!SALV.work && dt > 0) { say('Salvage arm out: ' + SALV_ITEMS[best.items[0]][0]); log('SALVAGE: arm working on ' + best.D.name + ', ' + Math.round(bd) + ' m'); } SALV.work += dt;
        if (SALV.work >= SALV.secs) { SALV.work = 0.001; const k = best.items.shift(), I = SALV_ITEMS[k]; SALV.hold.push(k); SALV.got++; sound.cue('lock'); if (!best.items.length) { SALV.gone.push(best.id); if (best.c && target === best.c) target = null; const i = CONTACTS.indexOf(best.c); if (i >= 0) CONTACTS.splice(i, 1); }
          salvSave(); say('Aboard: ' + I[0] + ', ' + (I[1] === 'tech' ? 'technology' : 'energy source') + ', ' + I[2] + ' credits. ' + (best.items.length ? best.items.length + ' more here.' : 'This hulk is stripped.')); log('SALVAGE: took ' + I[0] + ' (' + I[1] + ', ' + I[2] + ' cr) from ' + best.D.name + '; ' + best.items.length + ' left there; hold ' + SALV.hold.length + ' items, ' + salvHoldValue() + ' cr'); if (!best.items.length) SALV.work = 0; } }
      else { if (SALV.work > 0 && clockT - SALV.sayT > 10) { SALV.sayT = clockT; say('Too fast for the salvage arm. Hold under ' + SALV.slow + ' metres a second.'); } SALV.work = 0; } }
    else SALV.work = 0; }; }
// the glass: a teal diamond on the signal, an arrow on the rim when it is off the glass, strength beside it; a bar while the arm works
{ const f = drawHud; drawHud = function () { f(); if (!SALV.on || !SALV.best || S.dead || S.docked) return; const g = hudG, s = SALV.best, col = '#5fe0c8'; _svq.copy(S.q).invert(); const dc = _sv1.copy(SALV.dir).applyQuaternion(_svq), v = hudPt(dc);
    const lab = s.fixed ? s.D.name.toUpperCase() + '  ' + (SALV.d > 2000 ? (SALV.d / 1000).toFixed(1) + ' km' : Math.round(SALV.d) + ' m') : 'RESIDUAL ' + Math.round(SALV.s * 100) + '%'; g.save(); g.strokeStyle = g.fillStyle = col; g.lineWidth = 3; g.textAlign = 'center'; g.font = '600 20px Oxanium, sans-serif';
    if (v && Math.abs(v[0] - 512) < 430 && Math.abs(v[1] - 512) < 430) { const r = s.fixed ? 20 : 14 + (1 - SALV.s) * 26; g.beginPath(); g.moveTo(v[0], v[1] - r); g.lineTo(v[0] + r, v[1]); g.lineTo(v[0], v[1] + r); g.lineTo(v[0] - r, v[1]); g.closePath(); g.stroke(); g.fillText(lab, v[0], v[1] + r + 24); }
    else { let ax = dc.x, ay = -dc.y; if (Math.hypot(ax, ay) < 1e-3) ay = 1; const a = Math.atan2(ay, ax), px = 512 + Math.cos(a) * 360, py = 512 + Math.sin(a) * 360; g.save(); g.translate(px, py); g.rotate(a); g.beginPath(); g.moveTo(24, 0); g.lineTo(-8, -15); g.lineTo(-8, 15); g.closePath(); g.stroke(); g.restore(); g.fillText(lab, clamp(px, 180, 844), py + (py > 512 ? -24 : 36)); }
    if (SALV.work > 0) { g.strokeRect(392, 600, 240, 16); g.fillRect(394, 602, 236 * clamp(SALV.work / SALV.secs, 0, 1), 12); g.fillText('SALVAGE ARM  ' + SALV_ITEMS[s.items[0]][0].toUpperCase(), 512, 590); }
    else if (s.fixed && SALV.d < SALV.grab * 4) g.fillText(SALV.d < SALV.grab ? 'SLOW UNDER ' + SALV.slow + ' m/s' : 'CLOSE TO ' + SALV.grab + ' m', 512, 590);
    g.restore(); hudT.needsUpdate = true; }; }
// docked at any base: buy the scanner, sell the hold
{ const f = commOptions; commOptions = function () { const o = f(); if (!S.docked || !o || !o.list) return o; const X = (label, act) => ({ label, p: 'p_radio', r: 'r_radio', act }), add = [];
    if (!SALV.has) add.push(X('Buy salvage scanner (' + SALV.price + ' of your ' + SALV.cr + ' credits)', () => salvBuy('comm'))); if (SALV.hold.length) add.push(X('Sell salvage (' + SALV.hold.length + ' items, ' + salvHoldValue() + ' credits)', () => salvSell('comm')));
    return add.length ? { who: o.who, list: o.list.filter(x => !/^Radio check$/.test(x.label)).concat(add).slice(0, 4) } : o; }; }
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
