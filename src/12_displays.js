// ---------- displays: projected flight display, radar, nav card, target readout, status, warning scope ----------
const _hv = new THREE.Vector3(), _hq = new THREE.Quaternion();
function hudPt(dirCraft) { // where a direction in craft space lands on the glass display, in canvas pixels
  const d = dirCraft.clone(); if (d.z > -0.05) return null; const t = 1.6 / -d.z; return [512 + d.x * t / 1.3 * 1024, 512 - d.y * t / 1.3 * 1024]; }
// Ground diagnostic (7 Dec 2026): while the diagnostic cart is hooked to your nose the four dash screens flash, then each steps through its own four systems,
// TESTING with a filling bar, then OK, and all show ALL SYSTEMS GO at the end. The hull reads REPAIR in amber while the repair cart still works on it.
// Between the flash and the tests (Tov's note of 7 Dec 2026) every screen, the traffic list too, runs two seconds of raw output: hex dumps and register lines scrolling past.
const DIAG_RUN = 3.4, _hex = n => { let s = ''; for (let i = 0; i < n; i++) s += '0123456789ABCDEF'[(Math.random() * 16) | 0]; return s; };
function diagNoise(g, W, H, t) { g.fillStyle = '#02070b'; g.fillRect(0, 0, W, H); g.textAlign = 'left'; g.font = '500 15px monospace'; const lh = 17, off = (t * 140) % lh;
  for (let y = H - off; y > -lh; y -= lh) { g.fillStyle = Math.random() < 0.1 ? AM : Math.random() < 0.5 ? CY : DIM; g.fillText(_hex(4) + ':' + _hex(4) + '  ' + _hex(8) + ' ' + _hex(8) + '  ' + (Math.random() < 0.3 ? 'CHK ' + _hex(2) : _hex(6)), 10, y); } }
const DIAG_SYS = [['FLEET LINK', 'DATA LINK', 'IFF', 'RADIO'], ['RADAR', 'WARNING RECEIVER', 'PLOT', 'JAMMER'], ['TARGET CAMERA', 'REAR CAMERA', 'GUNSIGHT', 'RANGER'], ['ENGINES', 'SHIELDS', 'GUNS', 'HULL']];
function drawDiag() { const d = CREW.diag; [SCR.nav, SCR.scope, SCR.tgt, SCR.stat].forEach((s, k) => { const { g, c, t } = s, W = c.width, H = c.height;
    if (d.t < 1.4) { g.fillStyle = ((d.t * 7) | 0) % 2 ? '#bfe2ff' : '#000000'; g.fillRect(0, 0, W, H); t.needsUpdate = true; return; }
    g.fillStyle = '#02070b'; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(111,200,255,0.05)'; for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1);
    const x0 = W / 2, top = k === 1 ? H * 0.22 : 30, run = d.t - DIAG_RUN; g.textAlign = 'center'; g.fillStyle = CY; g.font = '700 22px Oxanium'; g.fillText('DIAGNOSTIC', x0, top + 14); g.fillStyle = DIM; g.font = '500 15px Exo2'; g.fillText('Shilo ground link', x0, top + 34);
    if (d.t < DIAG_RUN) { diagNoise(g, W, H, d.t); g.textAlign = 'left'; t.needsUpdate = true; return; }
    if (d.t > d.end - 2.2) { g.fillStyle = '#5fe08a'; g.font = '700 30px Oxanium'; g.fillText('ALL SYSTEMS GO', x0, H / 2 + 20); g.textAlign = 'left'; t.needsUpdate = true; return; }
    DIAG_SYS[k].forEach((name, i) => { const y = top + 70 + i * (k === 1 ? 46 : 52), t0 = (i * 4 + k) * 0.65 * 0.75, len = 2.0, f = clamp((run - t0) / len, 0, 1);
      g.textAlign = 'left'; g.fillStyle = TXT; g.font = '600 17px Oxanium'; const lx = k === 1 ? x0 - 130 : 24; g.fillText(name, lx, y);
      g.textAlign = 'right'; const rx = k === 1 ? x0 + 130 : W - 24, hull = name === 'HULL' && S.armor < 0.999;
      if (f >= 1) { g.fillStyle = hull ? AM : '#5fe08a'; g.fillText(hull ? 'REPAIR ' + Math.round(S.armor * 100) + '%' : 'OK', rx, y); }
      else if (f > 0) { g.fillStyle = AM; g.fillText('TESTING', rx, y); g.fillStyle = '#16232c'; g.fillRect(lx, y + 6, rx - lx, 5); g.fillStyle = CY; g.fillRect(lx, y + 6, (rx - lx) * f, 5); } });
    g.textAlign = 'left'; t.needsUpdate = true; }); }   /* leave each screen left-aligned: the status screen assumes it, and its text slid out of its boxes after the first check (flight of 7 Dec 2026) */
// the traffic list during the check: the raw output, then a running log of what passed
function drawDiagList() { const g = listG, W = 768, H = 1024, d = CREW.diag; if (d.t < 1.4) { g.fillStyle = ((d.t * 7) | 0) % 2 ? '#bfe2ff' : '#000000'; g.fillRect(0, 0, W, H); listT.needsUpdate = true; return; }
  if (d.t < DIAG_RUN) { diagNoise(g, W, H, d.t); listT.needsUpdate = true; return; } g.fillStyle = 'rgba(3,10,16,0.9)'; g.fillRect(0, 0, W, H); g.textAlign = 'left'; g.fillStyle = CY; g.font = '700 34px Oxanium'; g.fillText('DIAGNOSTIC LOG', 30, 60);
  const all = DIAG_SYS.flat(), run = d.t - DIAG_RUN; g.font = '600 26px Oxanium'; all.forEach((n, j) => { const i = j % 4, k = (j / 4) | 0, t0 = (i * 4 + k) * 0.65 * 0.75; if (run < t0 + 2) return; g.fillStyle = TXT; g.fillText(n, 30, 110 + (i * 4 + k) * 52); g.fillStyle = n === 'HULL' && S.armor < 0.999 ? AM : '#5fe08a'; g.textAlign = 'right'; g.fillText(n === 'HULL' && S.armor < 0.999 ? 'REPAIR' : 'PASS', W - 30, 110 + (i * 4 + k) * 52); g.textAlign = 'left'; });
  listT.needsUpdate = true; }
// Docking cue (7 Dec 2026): once you are cleared to the bay, a diamond on the glass marks where to fly, the bay mouth from outside and your pad once you are in,
// with the distance, your speed and the speed allowed there (100 m/s to the mouth, 10 m/s over the pad). Green within the limit, amber up to half again over, red beyond.
const _dk1 = new THREE.Vector3(), _dk2 = new THREE.Vector3();
function drawDockCue(g) { if (!BAY.cleared || S.docked || BAY.phase) return; const pad = BAY.pad(), inB = insideBay(S.pos, 0);
  const aim = inB ? _dk1.set(pad.x, pad.y + 2.6, pad.z) : _dk1.set(BAY.c.x, BAY.c.y, BAY.mouth + 60), rel = _dk2.copy(aim).sub(S.pos), d = rel.length(); if (d > 8000) return;
  const v = S.lane ? S.spd : S.vel.length(), lim = inB ? 10 : 100, col = v <= lim ? '#5fe08a' : v <= lim * 1.5 ? '#ffb347' : '#ff5a4a';
  _hq.copy(S.q).invert(); const dc = rel.normalize().applyQuaternion(_hq), p = hudPt(dc); g.save(); g.strokeStyle = g.fillStyle = col; g.lineWidth = 4; g.textAlign = 'center';
  if (p && Math.abs(p[0] - 512) < 430 && Math.abs(p[1] - 512) < 430) { g.beginPath(); g.moveTo(p[0], p[1] - 22); g.lineTo(p[0] + 22, p[1]); g.lineTo(p[0], p[1] + 22); g.lineTo(p[0] - 22, p[1]); g.closePath(); g.stroke(); g.font = "700 24px Oxanium, sans-serif"; g.fillText(inB ? 'PAD ' + (BAY.my + 1) : 'BAY PAD ' + (BAY.my + 1), p[0], p[1] - 32); }
  else { let ax = dc.x, ay = -dc.y; if (Math.hypot(ax, ay) < 1e-3) ay = 1; const a = Math.atan2(ay, ax), px = 512 + Math.cos(a) * 360, py = 512 + Math.sin(a) * 360; g.translate(px, py); g.rotate(a); g.beginPath(); g.moveTo(26, 0); g.lineTo(-10, -18); g.lineTo(-2, 0); g.lineTo(-10, 18); g.closePath(); g.fill(); g.setTransform(1, 0, 0, 1, 0, 0); }
  const ty = p && Math.abs(p[0] - 512) < 430 && Math.abs(p[1] - 512) < 380 ? p[1] + 56 : 600; g.font = "600 26px Oxanium, sans-serif"; g.fillText((d < 1000 ? Math.round(d) + ' M' : (d / 1000).toFixed(1) + ' KM') + '   ' + Math.round(v) + ' M/S' + (v <= lim ? '' : '   SLOW TO ' + lim), p && ty !== 600 ? p[0] : 512, ty); g.restore(); }   /* the numbers sit under the diamond; with the diamond off the glass, under the boresight */
function tgtHome() { if (!target) return false; const e = target.ent || target.obj.userData.ent, big = target.obj === station || (e && (e.kind === 'station' || e.kind === 'capital')); if (!big) return false;
  return target.obj === station ? !!(S.docked || bayZone(S.pos)) && S.pos.distanceTo(BAY.c) < 400 : typeof yInside === 'function' && !!yInside(0, S.pos); }
function drawHud() { const g = hudG; g.clearRect(0, 0, 1024, 1024); g.strokeStyle = '#7fd0ff'; g.fillStyle = '#7fd0ff'; g.lineWidth = 3; g.font = "600 30px Oxanium, sans-serif"; g.textAlign = 'center';
  // boresight
  if (!gunDocking()) { g.beginPath(); g.moveTo(492, 512); g.lineTo(504, 512); g.moveTo(520, 512); g.lineTo(532, 512); g.moveTo(512, 492); g.lineTo(512, 504); g.moveTo(512, 520); g.lineTo(512, 532); g.stroke(); }   /* no boresight cross from docking clearance on (build BD) */
  // target off the glass: an arrow on the rim pointing the shortest way round to it
  if (target && target.obj.visible) { _hq.copy(S.q).invert(); const dc = worldPos(target.obj, new THREE.Vector3()).sub(craft.position).applyQuaternion(_hq).normalize(); const v = hudPt(dc);
    if (!v || Math.abs(v[0] - 512) > 430 || Math.abs(v[1] - 512) > 430) { let ax = dc.x, ay = -dc.y; if (Math.hypot(ax, ay) < 1e-3) ay = 1; const a = Math.atan2(ay, ax), r = 400, px = 512 + Math.cos(a) * r, py = 512 + Math.sin(a) * r;
      g.save(); g.translate(px, py); g.rotate(a); g.fillStyle = '#ffd27a'; g.beginPath(); g.moveTo(26, 0); g.lineTo(-10, -18); g.lineTo(-2, 0); g.lineTo(-10, 18); g.closePath(); g.fill(); g.restore(); } }
  // lead pipper: put it on the target and fire
  { const lp = leadPoint(target); if (lp) { _hq.copy(S.q).invert(); const v = hudPt(lp.sub(S.pos).normalize().applyQuaternion(_hq)); if (v && Math.abs(v[0] - 512) < 460 && Math.abs(v[1] - 512) < 460) {
    g.save(); g.strokeStyle = '#ffd27a'; g.lineWidth = 3; g.beginPath(); g.arc(v[0], v[1], 16, 0, 7); g.moveTo(v[0] - 4, v[1]); g.lineTo(v[0] + 4, v[1]); g.stroke(); g.restore(); } } }
  drawDockCue(g);
  if (clockT - S.hitT < 0.15) { g.save(); g.strokeStyle = '#ffffff'; g.lineWidth = 3; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.beginPath(); g.moveTo(512 + a * 10, 512 + b * 10); g.lineTo(512 + a * 22, 512 + b * 22); g.stroke(); } g.restore(); }
  // damage: a red arc on the side the hit came from
  if (clockT - S.hurtT < 0.6 && S.hurtDir) { const k = 1 - (clockT - S.hurtT) / 0.6, a0 = Math.atan2(-S.hurtDir.y, S.hurtDir.x); g.save(); g.strokeStyle = `rgba(255,80,50,${0.85 * k})`; g.lineWidth = 14;
    g.beginPath(); g.arc(512, 512, 170, a0 - 0.45, a0 + 0.45); g.stroke(); g.restore(); }
  if (S.dead) { g.save(); g.fillStyle = '#ff6b5a'; g.font = "700 46px Oxanium, sans-serif"; g.fillText('EJECTED', 512, 420); g.restore(); }
  if (S.match) { g.save(); g.fillStyle = '#9fe0a0'; g.font = "700 26px Oxanium, sans-serif"; g.fillText('INTERCEPT', 512, 640); g.restore(); }
  // gun energy arc, lower left of the boresight
  g.save(); g.strokeStyle = 'rgba(127,208,255,0.25)'; g.lineWidth = 6; g.beginPath(); g.arc(512, 512, 92, Math.PI * 0.62, Math.PI * 0.88); g.stroke();
  g.strokeStyle = S.gunE < 0.15 ? '#ff6b5a' : '#7fd0ff'; g.beginPath(); g.arc(512, 512, 92, Math.PI * 0.62, Math.PI * (0.62 + 0.26 * S.gunE)); g.stroke(); g.restore();
  // flight path marker from the velocity vector
  if (S.vel.lengthSq() > 4) { _hq.copy(S.q).invert(); const vp = hudPt(S.vel.clone().normalize().applyQuaternion(_hq)); if (vp && Math.abs(vp[0] - 512) < 440 && Math.abs(vp[1] - 512) < 440) {
    g.beginPath(); g.arc(vp[0], vp[1], 13, 0, 7); g.moveTo(vp[0] - 30, vp[1]); g.lineTo(vp[0] - 13, vp[1]); g.moveTo(vp[0] + 13, vp[1]); g.lineTo(vp[0] + 30, vp[1]); g.moveTo(vp[0], vp[1] - 13); g.lineTo(vp[0], vp[1] - 26); g.stroke(); } }
  // system-plane ladder: a horizon reference so the eye always has a level
  const f = new THREE.Vector3(0, 0, -1).applyQuaternion(S.q), u = new THREE.Vector3(0, 1, 0).applyQuaternion(S.q), r = new THREE.Vector3(1, 0, 0).applyQuaternion(S.q);
  const pitch = Math.asin(clamp(f.y, -1, 1)), bank = Math.atan2(-r.y, u.y);
  g.save(); g.translate(512, 512); g.rotate(-bank); g.globalAlpha = 0.55; g.lineWidth = 2; g.font = "500 20px Oxanium, sans-serif";
  for (let p = -90; p <= 90; p += 15) { const y = (pitch / D2R - p) * 9.5; if (Math.abs(y) > 300) continue; const w = p === 0 ? 260 : 90; g.setLineDash(p < 0 ? [10, 8] : []);
    g.beginPath(); g.moveTo(-w, y); g.lineTo(-40, y); g.moveTo(40, y); g.lineTo(w, y); g.stroke(); if (p) { g.fillText(String(p), -w - 26, y + 7); g.fillText(String(p), w + 26, y + 7); } }
  g.setLineDash([]); g.restore(); g.globalAlpha = 1;
  // speed tape (left) and throttle, boost and cruise (right)
  g.textAlign = 'right'; g.font = "600 34px Oxanium, sans-serif"; g.fillText(String(Math.round(S.lane ? S.spd : S.vel.length())), 250, 528); g.font = "500 18px Oxanium, sans-serif"; g.fillText('M/S', 250, 552);
  g.strokeRect(262, 380, 6, 270); g.fillRect(262, 650 - 270 * clamp(S.vel.length() / 520, 0, 1), 6, 270 * clamp(S.vel.length() / 520, 0, 1));
  g.textAlign = 'left'; g.strokeRect(756, 380, 10, 270); g.fillRect(756, 650 - 270 * S.thr, 10, 270 * S.thr); g.fillText('THR', 776, 400);
  g.strokeStyle = '#ffb347'; g.fillStyle = '#ffb347'; g.strokeRect(780, 420, 6, 230); g.fillRect(780, 650 - 230 * S.boost, 6, 230 * S.boost); g.fillText('BST', 794, 640);
  g.fillStyle = '#7fd0ff'; g.strokeStyle = '#7fd0ff'; g.textAlign = 'center'; g.font = "700 30px Oxanium, sans-serif";
  const mode = S.coast ? 'COAST  ENGINES COLD' + (S.trim ? '  TRIM' : '') : S.lane ? 'TRADE LANE' : S.cruise > 0.999 ? 'CRUISE' : S.cruiseOn ? 'CRUISE SPOOL ' + Math.round(S.cruise * 100) + '%' : !S.assist ? (S.boosting ? 'ASSIST OFF  BOOST' : 'ASSIST OFF  DRIFTING') : S.boosting ? 'BOOST' : '';
  // assist off: where you are actually going (ring with wings) and the point dead against it (ring with a cross), which is where to aim the nose to brake.
  // Either marker rides the edge of the display with a pointer when its direction is off the glass.
  if ((!S.assist || S.coast) && S.vel.lengthSq() > 25) { const v = _hv.copy(S.vel).applyQuaternion(_hq.copy(S.q).invert()); for (const sgn of [1, -1]) { const x = v.x * sgn, y = v.y * sgn, z = v.z * sgn;
      let px = Math.atan2(x, -z) / D2R * 9.5, py = -Math.atan2(y, Math.hypot(x, z)) / D2R * 9.5; const off = Math.hypot(px, py), LIM = 390, out = off > LIM; if (out) { px *= LIM / off; py *= LIM / off; }
      g.save(); g.translate(512 + px, 512 + py); g.strokeStyle = sgn > 0 ? '#9fe0a0' : '#ffb347'; g.fillStyle = g.strokeStyle; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 13, 0, 7); g.stroke();
      if (sgn > 0) { g.beginPath(); g.moveTo(-30, 0); g.lineTo(-13, 0); g.moveTo(13, 0); g.lineTo(30, 0); g.moveTo(0, -13); g.lineTo(0, -24); g.stroke(); } else { g.beginPath(); g.moveTo(-9, -9); g.lineTo(9, 9); g.moveTo(9, -9); g.lineTo(-9, 9); g.stroke(); }
      if (out) { const a = Math.atan2(py, px); g.beginPath(); g.moveTo(Math.cos(a) * 34, Math.sin(a) * 34); g.lineTo(Math.cos(a - 0.5) * 22, Math.sin(a - 0.5) * 22); g.lineTo(Math.cos(a + 0.5) * 22, Math.sin(a + 0.5) * 22); g.fill(); }
      g.font = "600 17px Oxanium, sans-serif"; g.fillText(sgn > 0 ? 'PATH' : 'BRAKE', 0, 36); g.restore(); } g.strokeStyle = '#7fd0ff'; g.fillStyle = '#7fd0ff'; g.lineWidth = 2; }
  if (mode) g.fillText(mode, 512, 336);
  // target box and readout
  const tHome = tgtHome();   /* BZ: in a bay with that bay's own ship selected (BY flight, Tov: "why is that tracking reticle on"): no readout, no arrow, no missile line */
  if (target && !tHome) { const tp = worldPos(target.obj, new THREE.Vector3()); camera.getWorldPosition(_hv); const rng = tp.distanceTo(_hv); _hq.copy(S.q).invert();
    const dc = tp.clone().sub(craft.position).applyQuaternion(_hq).normalize(); const p = hudPt(dc);
    g.font = "600 24px Oxanium, sans-serif"; g.fillText(known(target).name.toUpperCase() + '   ' + (rng > 2000 ? (rng / 1000).toFixed(1) + ' KM' : Math.round(rng) + ' M'), 512, 236);   /* the three text lines sit above the pitch ladder. They used to sit below it, where the centre scope hid them from the seat. */
    if (!p || Math.abs(p[0] - 512) > 470 || Math.abs(p[1] - 512) > 470) { const a = Math.atan2(-dc.y, dc.x); g.save(); g.translate(512 + Math.cos(a) * 200, 512 + Math.sin(a) * 200); g.rotate(a); g.beginPath(); g.moveTo(18, 0); g.lineTo(-10, -12); g.lineTo(-10, 12); g.closePath(); g.fill(); g.restore(); } }
  if (RWR.lvl >= 2 && !S.dead) { const m3 = RWR.lvl === 3; if (!m3 || (clockT * 5 | 0) % 2 === 0) { g.font = "700 " + (m3 ? 44 : 30) + "px Oxanium, sans-serif"; g.fillStyle = m3 ? '#ff3b30' : '#ffb347'; g.fillText(m3 ? 'MISSILE' : 'GUNS ON YOU', 512, 150); } g.fillStyle = '#7fd0ff'; }
  // missile status under the target readout: the pilot has to be able to see why a missile will or will not go
  if (target && !tHome && !S.docked && !S.dead) { const te = target.ent || target.obj.userData.ent, foe = te && !te.dead && (te.fac === 'mid' || S.rogue) && te.kind !== 'station', ok = foe && missileTarget(); g.font = "700 24px Oxanium, sans-serif"; let t, col = '#7fd0ff';
    if (!foe) { t = 'MSL ' + (S.msl ?? 0) + '   SAFE: NOT A HOSTILE'; col = 'rgba(127,208,255,0.55)'; } else if (!(S.msl > 0)) { { const r = rearmAt(); t = 'MSL 0   REARM AT ' + r.n.toUpperCase() + ' ' + Math.max(1, Math.round(r.d / 1000)) + ' KM'; } col = '#ffb347'; }
    else if (!ok) { t = 'MSL ' + S.msl + '   NO LOCK: NOSE ON TARGET, INSIDE 9 KM'; col = '#ffb347'; }
    else if (S.lock < 1) { t = 'MSL ' + S.msl + '   LOCKING'; col = '#ffb347'; g.strokeStyle = col; g.lineWidth = 3; g.strokeRect(412, 284, 200, 12); g.fillStyle = col; g.fillRect(412, 284, 200 * S.lock, 12); }
    else { t = 'MSL LOCK   ' + (renderer.xr.isPresenting ? 'CLICK RIGHT STICK' : 'Q OR ENTER') + ' TO FIRE'; col = '#ff3b30'; if ((clockT * 4 | 0) % 2 === 0) { g.strokeStyle = col; g.lineWidth = 3; g.strokeRect(290, 249, 444, 30); } }
    g.fillStyle = col; g.fillText(t, 512, 272); g.fillStyle = '#7fd0ff'; g.strokeStyle = '#7fd0ff'; }
  /* BL (Tov on the BK flight: "some indicator how many missiles are left"): the count stays up with no target too, and shows Shofar Two's when he is up */
  if (!S.docked && !S.dead) { g.font = "600 22px Oxanium, sans-serif"; g.fillStyle = S.msl > 0 ? 'rgba(127,208,255,0.8)' : '#ffb347'; const two = typeof pwUp === 'function' && pwUp() ? '      TWO MSL ' + (PW.msl || 0) : ''; if (!target) g.fillText('MSL ' + (S.msl ?? 0) + two, 512, 272); else if (two) g.fillText(two.trim(), 512, 326); g.fillStyle = '#7fd0ff'; }
  if (VOICE.rec) { const s = (performance.now() - VOICE.t0) / 1000; g.font = "700 30px Oxanium, sans-serif"; g.textAlign = 'left'; g.fillStyle = '#ff3b30'; g.fillText(((clockT * 2 | 0) % 2 ? '\u25cf ' : '    ') + 'REC ' + Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'), 136, 336); g.textAlign = 'center'; g.fillStyle = '#7fd0ff'; }   /* upper left of the glass, above the speed tape, where the canopy frame cannot hide it */   /* recording a voice note */
  if (msgT > 0) { g.font = "600 27px Exo2, sans-serif"; g.fillStyle = '#e8f4ff'; g.textAlign = 'center'; g.fillText(msg, 512, 196); }
  hudT.needsUpdate = true; }
// Lead sight. Solves where a laser bolt fired now would meet the target, from the target's velocity relative to yours. The ring sits on that point.
// It turns red when your guns are pointing close enough that the bolts would pass inside 60 percent of the target's radius, and the range is inside laser reach.
const _ld1 = new THREE.Vector3(), _ld2 = new THREE.Vector3(), _ld3 = new THREE.Vector3(), _ldq = new THREE.Quaternion();
// The lead allows for the target's turn: its acceleration, smoothed over a few frames, bends the predicted path (7 Dec 2026). A raider holding a hard turn no longer pulls the ring off by tens of metres at a kilometre.
function updateLead() { const e = target && (target.ent || target.obj.userData.ent); if (!e || e.dead || !target.obj.visible || S.docked || S.dead || !e.vel) { leadRing.visible = false; S.aimHit = false; S.aimD = 0; return; }
  const rel = world.worldToLocal(worldPos(target.obj, _ld1)).sub(S.pos), dist = rel.length(), reach = BOLT.gun.speed * BOLT.gun.life * 0.95; S.aimD = 0; if (dist > reach * 1.5) { leadRing.visible = false; S.aimHit = false; return; }
  const vr = _ld2.copy(e.vel).sub(S.vel), a = vr.lengthSq() - BOLT.gun.speed ** 2, b = 2 * rel.dot(vr), c = dist * dist, disc = b * b - 4 * a * c; let t = disc > 0 ? (-b - Math.sqrt(disc)) / (2 * a) : dist / BOLT.gun.speed; if (!(t > 0)) t = dist / BOLT.gun.speed;
  if (e._at != null && clockT > e._at + 1e-4) { const ia = _ld3.copy(e.vel).sub(e._av).divideScalar(clockT - e._at); if (ia.length() > 400) ia.setLength(400); e._ac.lerp(ia, 0.25); } else if (!e._ac) e._ac = new THREE.Vector3();
  if (!e._av) e._av = new THREE.Vector3(); e._av.copy(e.vel); e._at = clockT;
  for (let k = 0; k < 3; k++) t = _ld3.copy(rel).addScaledVector(vr, t).addScaledVector(e._ac, 0.5 * t * t).length() / BOLT.gun.speed;
  const lp = rel.addScaledVector(vr, t).addScaledVector(e._ac, 0.5 * t * t), ld = lp.length(), dc = lp.applyQuaternion(_ldq.copy(S.q).invert()).normalize(); if (dc.z > -0.2) { leadRing.visible = false; S.aimHit = false; return; }
  const r = e.r || target.r || 8, miss = ld * Math.sqrt(Math.max(0, 1 - dc.z * dc.z)), hit = ld < reach && miss < r; S.aimHit = hit; S.leadDir = (S.leadDir || new THREE.Vector3()).copy(dc).applyQuaternion(S.q); if (ld < reach) S.aimD = clamp(ld, 200, reach);   /* red: the lead point sits inside the hit zone (was 0.6 of it before 7 Dec 2026). The guns cross at the lead range */
  leadRing.position.copy(EYE).addScaledVector(dc, 6); leadRing.scale.setScalar(6 * Math.max(Math.atan(r / ld) * 1.5, 0.03)); leadRing.material.color.set(hit ? 0xff3b30 : 0x8fd0ff); leadRing.material.opacity = ld < reach ? 1 : 0.45; leadRing.visible = true; }
function updateBracket() { if (gunDocking()) { bracket.visible = leadRing.visible = false; S.aimHit = false; return; }   /* docking: no target box or lead ring (build BD) */
  updateLead(); if (!target || !target.obj.visible) { bracket.visible = false; return; } const tp = worldPos(target.obj, new THREE.Vector3()); const d = tp.sub(craft.position); const dist = d.length();
  _hq.copy(S.q).invert(); const dc = d.applyQuaternion(_hq).normalize(); if (dc.z > -0.2) { bracket.visible = false; return; }
  const R = 6; bracket.position.copy(EYE).addScaledVector(dc, R); const ang = Math.max(Math.atan(target.r / dist) * 2.6, 0.035); bracket.scale.setScalar(R * ang); bracket.visible = true; }
// ---------- dash screens ----------
function emitters() { const out = []; camera.getWorldPosition(_cv); _hq.copy(S.q).invert();
  for (const c of CONTACTS) { if (!c.kind || !c.obj.visible) continue; const p = worldPos(c.obj, new THREE.Vector3()).sub(craft.position); const d = p.length(); if (d > 60000) continue;
    const l = p.applyQuaternion(_hq); const brg = (Math.atan2(l.x, -l.z) / D2R + 360) % 360; const str = clamp(c.emit * (1 - Math.log10(1 + d / 400) / 2.4), 0.05, 0.95);
    const ph = (clockT % c.sweep) / c.sweep; const blink = ph < 0.12 ? 1 : 0.15; if (ph < 0.12 && !c._chirp && d < 30000 && !paused) { sound.chirp(c.kind, str); } c._chirp = ph < 0.12;
    const e = c.ent || (c === ZEV.contact ? ZEV.ent : null), hostile = !!(c.hostileShip || (e && e.fac === 'mid' && !e.dead && !e.gone)), fr = !hostile && ((c.sq && c.sq.fac === 'Israelite') || !!(e && (e.fac === 'isr' || e.fac === 'player'))); let lock = false;
    if (hostile && e.tgt && e.tgt.isPlayer && d < 3000 && e.obj) { _cv.set(0, 0, -1).applyQuaternion(e.obj.quaternion); lock = _cv.dot(_rwv.copy(S.pos).sub(e.obj.position).normalize()) > 0.94; }   /* its nose is within 20 degrees of you, inside gun range */
    out.push({ kind: c.kind, brg, str, rs: clamp(1 - Math.log10(1 + d / 400) / 2.4, 0.06, 1), d, blink, hostile, fr, lock, c }); }
  return out; }
// ----- warning receiver state and sounds -----
// Three levels. 1: nothing aimed at you. 2: a hostile has its guns on you; a warble every second. 3: a missile is homing on you; the klaxon.
// Touching the receiver mutes the sound for 20 seconds. The symbols stay.
let rwrMslN = 0; const RWR = { lvl: 0, mute: -99, beep: -99, msl: [], seen: new Map(), newT: -99 }, _rwv = new THREE.Vector3(), _rwq = new THREE.Quaternion();
function rwrScan(em) { let lvl = 0; RWR.msl.length = 0; _rwq.copy(S.q).invert();
  for (const h of homers) if (h.tgt && h.tgt.isPlayer) { lvl = 3; const l = _rwv.copy(h.p).sub(S.pos).applyQuaternion(_rwq); RWR.msl.push((Math.atan2(l.x, -l.z) / D2R + 360) % 360); }
  // A red or green strobe beeps once when it first appears, and again if it drops off and comes back or changes colour. One beep per scan, so a sky full of new radars does not stutter.
  { const now = new Map(); let fresh = false; for (const e of em) { if (!e.hostile && !e.fr) continue; const col = e.hostile ? 'R' : 'G'; now.set(e.c, col); if (RWR.seen.get(e.c) !== col) fresh = true; } RWR.seen = now;
    if (fresh && !S.docked && !paused && clockT > RWR.mute && clockT - RWR.newT > 0.25) { RWR.newT = clockT; sound.cue('rwrnew'); } }
  if (lvl < 3 && em.some(e => e.lock)) lvl = 2; RWR.lvl = S.dead || S.docked ? 0 : lvl;
  if (RWR.msl.length > rwrMslN && clockT > RWR.mute && !paused && !S.dead) sound.play('w_msl', 'warn');   /* a new missile homing on you: the warning voice calls it once, then the klaxon carries on */
  rwrMslN = RWR.msl.length;
  if (RWR.lvl >= 2 && clockT > RWR.mute && !paused && clockT - RWR.beep > (RWR.lvl === 3 ? 0.7 : 1.1)) { RWR.beep = clockT; sound.cue(RWR.lvl === 3 ? 'klaxon' : 'warble'); } }
function rwrMute() { RWR.mute = clockT + 20; say('Warning sound muted for 20 seconds'); }
// ----- tracks: what your sensors, the fleet link and squawks together know about each contact -----
// One list feeds the traffic list and the tactical plot, so the two can never disagree. src says which source holds the contact:
// RDR your radar, LNK the fleet's radars, SQK its own squawk, VIS your eyes, BRG a bearing from its emissions with no range.
const TRK = { t: -99, rows: [] };
function tracks() { if (clockT - TRK.t < 0.1 && TRK.rows.length) return TRK.rows; TRK.t = clockT; const radar = !S.emcon, link = fleetLink(), rows = TRK.rows = []; _lq.copy(S.q).invert();
  for (const c of CONTACTS) { if (!c.obj.visible) continue; let p = (c.obj === station ? station.localToWorld(BAY.c.clone()) : worldPos(c.obj, new THREE.Vector3())).sub(craft.position), d = p.length();   /* Shilo shows at her fighter bay (build BD: docked, the plot put her hub 1.4 km away) */ if (d > 60000) continue;
    const sq = c.sq || {}, mode = sq.mode || 'on', inRadar = radar && d < RDR_K.range && rdrHolds(c, p, d);   /* build BW: pulsed loses targets in clutter, Doppler in its notch (12_zzradar.js) */
    let src = null, rp = p, id = sq;
    let lnk = link && fleetSees(c.obj), lage = 0;   // the fleet's radars hold this contact and pass it to you
    let lp = null; if (EW.on && link) { const lt = ewLinkTrack(c, p, lnk && EW.link === 'up'); lnk = !!lt; if (lt && lt.age > 0) { lage = lt.age; lp = lt.p; } }   /* link jammed (11_xew.js): the last linked position, ageing */
    if (mode === 'silent') { src = inRadar ? 'RDR' : d < 4000 ? 'VIS' : lnk ? 'LNK' : c.kind && c.emit > 0 ? 'BRG' : null; if (!src) continue; id = c.vox ? { code: '', call: sq.call, type: sq.type, fac: sq.fac, vox: true } : null; }   // a dark ship shows only what your sensors find
    else { if (mode === 'false' && sq.fake) { id = sq.fake; rp = p.clone().add(sq.fake.off || new THREE.Vector3()); } src = inRadar ? 'RDR' : lnk ? 'LNK' : 'SQK'; }
    if (src === 'LNK' && lage > 0) p = lp; else lage = 0;
    const use = src === 'RDR' || src === 'VIS' || src === 'LNK' ? p : rp, rng = use.length(), l = use.clone().applyQuaternion(_lq), brg = Math.round((Math.atan2(l.x, -l.z) / D2R + 360) % 360);
    const now = clockT; let clos = null; if (c._lt != null && now - c._lt > 0.2) clos = -(rng - c._lr) / (now - c._lt); if (c._lt == null || now - c._lt > 0.2) { c._lr = rng; c._lt = now; c._cl = clos ?? c._cl; }
    const mismatch = (src === 'RDR' || src === 'LNK') && mode === 'false' && rp.distanceTo(p) > 300;
    const r = { c, id, src, rng, brg, l, clos: lage ? null : c._cl, mismatch, silent: mode === 'silent', age: lage }; r.grp = listGroup(r); const e = c.ent || (c === ZEV.contact ? ZEV.ent : null);
    r.onYou = !!(e && !e.dead && e.fac === 'mid' && e.tgt && e.tgt.isPlayer); r.fight = !!(e && !e.dead && ((e.tgt && !e.tgt.dead && !e.tgt.gone && e.st !== 'patrol') || clockT - (e.lastHit ?? -99) < 6)); rows.push(r); }
  return rows; }
// ----- the tactical plot: touch a symbol to track that ship -----
const PLOT = { pts: [], hov: null };
function plotAt(u, v) { const x = u * 512, y = (1 - v) * 512; let best = null, bd = 46; for (const p of PLOT.pts) { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = p; } } return best; }   /* the nearest symbol within about 3 cm of the fingertip */
// Radar range: 2, 5, 10, 20 or 40 km across the plot. AUTO picks the tightest step that still holds your target; with no target, the nearest raider; failing that, the four nearest contacts.
// N (gamepad right stick click) steps AUTO, then each fixed range. Passive radar still reaches 20 km at most.
const RSTEPS = [2000, 5000, 10000, 20000, 40000], radarZ = { mode: 'auto', i: 3 }, _rz = new THREE.Vector3();
function stepRadarRange() { if (radarZ.mode === 'auto') { radarZ.mode = 'fixed'; radarZ.i = 0; } else if (++radarZ.i >= RSTEPS.length) { radarZ.mode = 'auto'; radarZ.i = 3; } say('Radar range: ' + (radarZ.mode === 'auto' ? 'AUTO' : RSTEPS[radarZ.i] / 1000 + ' km')); }
function radarRange() { const cap = S.emcon ? 20000 : RSTEPS[RSTEPS.length - 1];   /* CC: 50 km once the sensor lens array is fitted */ if (radarZ.mode === 'auto') { const dist = c => worldPos(c.obj, _rz).distanceTo(craft.position); let need = 0;
    if (target && target.obj.visible) need = dist(target) * 1.2;
    else { let h = 1e9; const ds = []; for (const c of CONTACTS) { if (!c.obj.visible) continue; const d = dist(c); if (d > cap) continue; ds.push(d); if (c.ent && c.ent.fac === 'mid' && !c.ent.dead && !c.ent.gone) h = Math.min(h, d); }
      ds.sort((a, b) => a - b); need = h < 1e9 ? h * 1.2 : (ds[Math.min(3, ds.length - 1)] || cap) * 1.1; }
    let j = RSTEPS.findIndex(s => s >= need); if (j < 0) j = RSTEPS.length - 1; if (j === radarZ.i - 1 && need > RSTEPS[j] * 0.85) j = radarZ.i; radarZ.i = j; }
  return Math.min(RSTEPS[radarZ.i], cap); }
// Fleet status lives on the WING tab of the traffic list since build AK (drawWing in 12_ew_panel.js).
const FLEET_PH = { down: 'IN BAY', out: 'OUTBOUND', cap: 'ON STATION', rtb: 'RETURNING' };
function drawScreens() {
  { const em = emitters(); rwrScan(em); drawRwr(em, RWR); }
  // The tactical plot: a flat plan view, you at the centre, nose up the screen, rings as true circles. Every contact is drawn from the best source that holds it:
  // a known position is a symbol, solid above your wing plane and hollow below; a bearing with no range is a dashed strobe in from the rim.
  // Red hostile, green friendly fighter, blue other traffic, sand unknown, amber the ship you track. A hostile with you as its target wears a flashing ring.
  { const { g, c, t } = SCR.scope, W = c.width, H = c.height; g.fillStyle = '#04090d'; g.fillRect(0, 0, W, H); const cx = W / 2, cy = H / 2, R = W * 0.35, TILT = 1, RNG = radarRange(),   /* a flat plan view, so the range rings are true circles (Tov, 7 Dec 2026); it was a disc tilted to 0.62 */ labels = [], rows = tracks(), fl = (clockT * 4 | 0) % 2 === 0;
    PLOT.pts.length = 0; if (!Object.values(PT.hover).some(k => k && k.startsWith('plot'))) PLOT.hov = null;
    g.strokeStyle = 'rgba(111,200,255,.22)'; g.lineWidth = 1.5; for (const f of [0.33, 0.66, 1]) { g.beginPath(); g.ellipse(cx, cy, R * f, R * f * TILT, 0, 0, 7); g.stroke(); }
    g.beginPath(); g.moveTo(cx - R, cy); g.lineTo(cx + R, cy); g.moveTo(cx, cy - R * TILT); g.lineTo(cx, cy + R * TILT); g.stroke();
    g.font = '600 15px Exo2, sans-serif'; g.fillStyle = 'rgba(143,162,180,.8)'; for (const f of [0.33, 0.66]) g.fillText((RNG * f / 1000).toFixed(RNG * f < 10000 ? 1 : 0), cx + R * f + 4, cy - 4);
    g.fillStyle = TXT; g.beginPath(); g.moveTo(cx, cy - 9); g.lineTo(cx + 7, cy + 7); g.lineTo(cx - 7, cy + 7); g.fill();
    const head = (kind, x, y, col, solid) => { g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 2.4; g.beginPath();
      if (kind === 'H') { g.moveTo(x, y - 8); g.lineTo(x + 8, y); g.lineTo(x, y + 8); g.lineTo(x - 8, y); g.closePath(); } else if (kind === 'F') g.arc(x, y, 6, 0, 7); else if (kind === 'U') { g.moveTo(x, y - 8); g.lineTo(x + 7, y + 6); g.lineTo(x - 7, y + 6); g.closePath(); } else g.rect(x - (kind === 'B' ? 7 : 4.5), y - (kind === 'B' ? 7 : 4.5), kind === 'B' ? 14 : 9, kind === 'B' ? 14 : 9);
      solid ? g.fill() : g.stroke(); };
    const ftab = LISTV.tab === 4 ? 0 : LISTV.tab;   /* the WING tab filters nothing on the plot */
    for (const r of rows) { const tg = r.c === target; if (ftab && r.grp !== ftab && !tg) continue; g.globalAlpha = r.age ? Math.max(0.3, 1 - r.age / 40) : 1;   /* a stale link track fades as it ages */
      const col = tg ? AM : r.grp === 1 ? RD : r.grp === 3 ? '#e6c98a' : r.c.kind === 'F' ? '#9fe0a0' : CY, kind = r.grp === 1 ? 'H' : r.grp === 3 ? 'U' : r.c.kind === 'F' ? 'F' : r.c.kind ? 'B' : 'C', a = Math.atan2(r.l.x, -r.l.z), d = Math.hypot(r.l.x, r.l.z);
      let x, y;
      if (r.src === 'BRG' || d > RNG) { const far = r.src !== 'BRG'; if (far && !tg && r.grp !== 1) continue;   // bearing only: a strobe. Beyond the plot's range: only your target and hostiles get a mark on the rim.
        x = cx + Math.sin(a) * R; y = cy - Math.cos(a) * R * TILT; g.strokeStyle = col; g.lineWidth = 2; g.globalAlpha = 0.75; if (!far) g.setLineDash([6, 6]); g.beginPath(); g.moveTo(x, y); g.lineTo(cx + Math.sin(a) * R * (far ? 0.9 : 0.72), cy - Math.cos(a) * R * TILT * (far ? 0.9 : 0.72)); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; head(kind, x, y, col, false); }
      else { x = cx + r.l.x / RNG * R; y = cy + r.l.z / RNG * R;   /* plan position; height shows as a solid symbol above your wing plane, hollow below */
        head(kind, x, y, col, r.l.y >= 0);
        labels.push({ x: x + 11, y: y + 6, s: (r.id ? known(r.c).short : r.grp === 1 ? 'RAIDER' : 'UNK') + (r.age ? ' ' + Math.floor(r.age) + 's' : ''), col: tg ? AM : r.grp === 1 ? '#ffb0a6' : DIM, pri: (tg ? 0 : r.grp === 1 ? 1 : r.c.kind === 'F' ? 2 : 3) + d / RNG }); }
      if (r.onYou && fl) { g.strokeStyle = '#ff3b30'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 14, 0, 7); g.stroke(); }
      if (tg) { g.strokeStyle = AM; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 13, 0, 7); g.stroke(); }
      if (r.c === PLOT.hov) { g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 18, 0, 7); g.stroke(); }
      g.globalAlpha = 1; PLOT.pts.push({ c: r.c, x, y }); }
    // build AM (Tov's voice note of 8 Dec): a hostile radar on the air sends out expanding rings from its mark. Dashed rings: pulsed radar. Solid rings: Doppler radar.
    if (EW.on) for (const m of EW.em || []) { if (m.jam || !m.hostile) continue; const k = ewRadarKind(m.c), p = k && PLOT.pts.find(q => q.c === m.c); if (!p) continue;
      for (const o of [0, 0.5]) { const ph = (clockT / 1.4 + o) % 1; g.globalAlpha = 0.85 * (1 - ph); g.strokeStyle = RD; g.lineWidth = 2; if (k === 'pulse') g.setLineDash([4, 4]); g.beginPath(); g.arc(p.x, p.y, 9 + 22 * ph, 0, 7); g.stroke(); g.setLineDash([]); } g.globalAlpha = 1; }
    // names go on in order of importance; a name that would land on one already drawn is left off, so the plot stays readable
    { g.font = '600 18px Exo2, sans-serif'; const put = []; labels.sort((a, b) => a.pri - b.pri);
      for (const L of labels) { const w = g.measureText(L.s).width, x0 = Math.min(L.x, W - w - 6); if (put.some(p => x0 < p.x + p.w + 6 && x0 + w + 6 > p.x && Math.abs(L.y - p.y) < 20)) continue; put.push({ x: x0, y: L.y, w }); g.fillStyle = L.col; g.fillText(L.s, x0, L.y); } }
    const link = fleetLink(); g.textAlign = 'center';   /* the screen is round: titles sit centred at the top and bottom, inside the disc */
    g.font = "700 20px Oxanium, sans-serif"; g.fillStyle = S.emcon ? CY : AM; g.fillText(S.emcon ? 'RADAR PASSIVE' : 'RADAR ACTIVE ' + (RDR.mode === 'doppler' ? 'DOPPLER' : 'PULSED'), W / 2, 44); g.font = "700 17px Oxanium, sans-serif"; g.fillStyle = DIM; g.fillText((RNG / 1000) + ' KM' + (radarZ.mode === 'auto' ? '  AUTO' : '') + (S.emcon ? '  ' + (RDR.mode === 'doppler' ? 'DOP' : 'PLS') + ' SET' : ''), W / 2, 66);
    g.font = "700 18px Oxanium, sans-serif"; g.fillStyle = EW.link === 'up' ? '#9fe0a0' : EW.link === 'lost' ? RD : AM; g.fillText(ewLinkText(), W / 2, 458); if (ftab) { g.fillStyle = LISTV.tab === 1 ? RD : AM; g.fillText(LIST_TABS[LISTV.tab] + ' ONLY', W / 2, 481); } g.textAlign = 'left'; t.needsUpdate = true; }
  drawEW();   /* the left screen: the EW panel (12_ew_panel.js) since build AK, 8 Dec 2026. Fleet status moved to the WING tab of the traffic list. */
  { const { g, c, t } = SCR.tgt, W = c.width, H = c.height; g.clearRect(0, 0, W, H);      // overlay on the camera feed; the feed itself comes from the pod
    const band = (y, h) => { g.fillStyle = 'rgba(2,8,12,0.62)'; g.fillRect(0, y, W, h); };
    band(0, 34); g.font = "700 18px Oxanium"; g.fillStyle = DIM; g.fillText(pod.bay ? 'CAMERAS OFF IN BAY' : pod.rear ? 'REAR CAM' : 'TARGET CAM', 12, 24);
    if (pod.rear) { g.textAlign = 'right'; g.fillStyle = rearCam.mode === 'auto' ? AM : CY; g.fillText(rearCam.mode === 'auto' ? 'AUTO' : 'ON', W - 12, 24); g.textAlign = 'left';
      const c = rearCam.threat; if (c) { band(H - 62, 62); const K = known(c), r = worldPos(c.obj, new THREE.Vector3()).distanceTo(S.pos), hostile = c.ent && c.ent.fac === 'mid';
        g.fillStyle = hostile ? RD : TXT; g.font = "700 24px Oxanium"; g.fillText((hostile ? 'ON YOUR SIX  ' : 'ASTERN  ') + K.name, 12, H - 36);
        g.font = '16px Exo2'; g.fillStyle = CY; g.fillText(r > 2000 ? (r / 1000).toFixed(1) + ' km' : Math.round(r) + ' m', 12, H - 12); g.fillStyle = DIM; g.textAlign = 'right'; g.fillText(K.cls, W - 12, H - 12); g.textAlign = 'left'; } }
    else if (target) { const te = target.ent || target.obj.userData.ent;
      if (te && te.shMax) { // the target's shield and hull, so you can see your fire telling
        const bar = (x, lab, f, col) => { g.font = '13px Exo2, sans-serif'; g.fillStyle = DIM; g.fillText(lab, x, 46); g.strokeStyle = '#3a4a58'; g.strokeRect(x + 46, 36, 86, 11); g.fillStyle = col; g.fillRect(x + 47, 37, 84 * clamp(f, 0, 1), 9); };
        bar(12, 'SHIELD', te.sh / te.shMax, CY); bar(160, 'ARMOR', te.hl / te.hlMax, te.hl < te.hlMax * 0.4 ? RD : AM); if (clockT - (te.lastHit || -9) < 0.5) { g.fillStyle = AM; g.font = "700 15px Oxanium, sans-serif"; g.fillText('HIT', 306, 47); } }
      const tp = worldPos(target.obj, new THREE.Vector3()); camera.getWorldPosition(_hv); const rng = tp.distanceTo(_hv);
      const st = pod.state === 'track' ? ['TRACK', CY] : pod.state === 'reacq' ? ['REACQ', AM] : pod.state === 'limit' ? ['GIMBAL LIMIT', RD] : ['TRACK LOST', RD];
      g.textAlign = 'right'; g.fillStyle = st[1]; g.fillText(st[0], W - 12, 24); g.textAlign = 'left'; g.fillStyle = DIM; g.fillText(Math.round(60 / pod.fov) + 'x', 150, 24);
      band(H - 62, 62); const K = known(target); g.fillStyle = TXT; g.font = "700 24px Oxanium"; g.fillText(K.name, 12, H - 36);
      g.font = "600 24px 'Arial Hebrew', 'Noto Sans Hebrew', Arial"; g.textAlign = 'right'; g.fillText(K.he, W - 12, H - 36); g.textAlign = 'left';
      g.font = '16px Exo2'; g.fillStyle = CY; { _hq.copy(S.q).invert(); const l = tp.clone().sub(_hv).applyQuaternion(_hq), el = Math.round(Math.atan2(l.y, Math.hypot(l.x, l.z)) / D2R), brg = Math.round((Math.atan2(l.x, -l.z) / D2R + 360) % 360);
        const e = target.ent || target.obj.userData.ent, rv = e && e.vel ? e.vel.clone().sub(S.vel) : S.vel.clone().negate(), clo = -Math.round(rv.dot(l.clone().normalize()));
        g.fillText((rng > 2000 ? (rng / 1000).toFixed(1) + ' km' : Math.round(rng) + ' m') + '  brg ' + String(brg).padStart(3, '0') + '  el ' + (el >= 0 ? '+' : '') + el + '\u00b0  ' + (clo >= 0 ? 'clo ' : 'opn ') + Math.abs(clo), 12, H - 12); }
      g.fillStyle = DIM; g.textAlign = 'right'; g.fillText(K.cls, W - 12, H - 12); g.textAlign = 'left';
      /* build BD: the second, unlabelled pair of bars that sat over SHIELD/HULL is gone (the double bars) */
      if (pod.state === 'track') { g.strokeStyle = 'rgba(160,230,255,0.85)'; g.lineWidth = 2; const cx = W / 2, cy = H / 2 - 14, a = 46, b = 16;      // track gate
        for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { g.beginPath(); g.moveTo(cx + sx * a, cy + sy * (a - b)); g.lineTo(cx + sx * a, cy + sy * a); g.lineTo(cx + sx * (a - b), cy + sy * a); g.stroke(); } } }
    else { band(H / 2 - 40, 80); g.fillStyle = DIM; g.font = '19px Exo2'; const vr = renderer.xr.isPresenting; g.fillText(vr ? 'No target. Look at a ship and press A,' : 'No target. Press T,', 12, H / 2 - 6); g.fillText(vr ? 'or touch a row on the traffic list.' : 'or click a ship.', 12, H / 2 + 22); }
    t.needsUpdate = true; }
  { const { g, c, t } = SCR.stat, W = c.width, H = c.height; g.fillStyle = '#04090d'; g.fillRect(0, 0, W, H); g.font = "700 20px Oxanium"; g.fillStyle = DIM; g.fillText('SHOFAR 1  STATUS', 14, 28);
    const bars = [['Shield', S.shield, CY], ['Armor', S.armor, '#9fb0c0'], ['Guns', S.gunE, '#7fd4ff'], ['Boost', S.boost, AM]];
    bars.forEach(([n, v, col], i) => { const y = 64 + i * 66; g.fillStyle = DIM; g.font = '18px Exo2'; g.fillText(n, 14, y); g.fillStyle = '#13202a'; g.fillRect(14, y + 10, 300, 14); g.fillStyle = col; g.fillRect(14, y + 10, 300 * v, 14); if (n === 'Boost' && EW.heatLock) { g.fillStyle = (clockT % 1) < 0.6 ? '#ff5040' : '#7a2018'; g.font = '700 18px Oxanium'; g.fillText('HEAT LOCK', 208, y); g.fillRect(14, y + 10, 300, 3); } });   /* CB: why boost is dead, beside its bar */
    g.fillStyle = TXT; g.font = "700 20px Oxanium"; g.fillText('BALANCE  ' + (typeof SALV !== 'undefined' ? SALV.cr.toLocaleString('en-US') + ' credits' : '--'), 14, 340);   /* CK: one balance, the credits that bases bill (it showed the old shekel count) */ g.fillStyle = DIM; g.font = '16px Exo2'; g.fillText('Raiders downed: ' + S.kills + '    Missiles: ' + (S.msl ?? 0) + (S.rogue ? '   HOSTILE TO FLEET' : ''), 14, 368);
    g.font = "700 18px Oxanium"; // the first three tiles are touch buttons in the headset (12_point.js): radar on or off, radar range, jammer
    [['RADAR', S.emcon ? 'PASSIVE' : 'ACTIVE', !S.emcon], ['RANGE', radarRange() / 1000 + ' KM' + (radarZ.mode === 'auto' ? ' AUTO' : ''), false], ['JAMMER', S.jam ? (EW.mode === 'spot' ? 'SPOT ' + EW.band : 'BARRAGE') : 'OFF', S.jam], ['ASSIST', S.coast ? 'COAST' : S.assist ? 'ON' : 'OFF', !S.assist || S.coast], ['DECOYS', String(S.decoys), false]].forEach(([a, b, hot], i) => { const x = 340, y = 62 + i * 68, btn = i < 4;   /* five tiles at a 68 px pitch; the first four are touch buttons */
      if (btn) { g.fillStyle = 'rgba(111,200,255,0.08)'; g.fillRect(x, y - 24, 156, 56); } g.strokeStyle = btn ? '#6fc8ff' : '#3a4a58'; g.lineWidth = btn ? 2 : 1; g.strokeRect(x, y - 24, 156, 56); g.fillStyle = DIM; g.fillText(a, x + 10, y); g.fillStyle = hot ? AM : CY; g.fillText(b, x + 10, y + 24);
      if (i === 0) { const dop = RDR.mode === 'doppler'; g.fillStyle = 'rgba(255,190,90,0.12)'; g.fillRect(x + 104, y - 18, 46, 44); g.strokeStyle = '#ffbe5a'; g.lineWidth = 2; g.strokeRect(x + 104, y - 18, 46, 44); g.lineWidth = btn ? 2 : 1;   /* build BW: the radar mode switch, a box of its own on the RADAR tile */
        g.font = "700 15px Oxanium"; g.fillStyle = dop ? AM : CY; g.textAlign = 'center'; g.fillText(dop ? 'DOP' : 'PLS', x + 127, y + 2); g.font = "600 11px Oxanium"; g.fillStyle = DIM; g.fillText('MODE', x + 127, y + 18); g.textAlign = 'left'; g.font = "700 18px Oxanium"; } }); g.lineWidth = 1;
    t.needsUpdate = true; }
  if (CREW.diag) { drawDiag(); drawDiagList(); }
}

// ---------- target camera: gimbal tracking, track breaks and reacquisition ----------
// The gimbal holds its aim in the craft's frame and slews at most POD_SLEW toward the target. Turn or pass faster than that
// and the target leaves the picture: the track breaks, the feed tears, and the gimbal keeps slewing until it can reacquire.
const POD_SCALE = { near: 2000, pow: 0.6, max: 6, slow: 5000, slower: 20000 };   /* first-pass numbers */
const pod = { dist: 0, fill: 3, loc: new THREE.Vector3(0, 0, -1), fov: 6, state: 'lost', t: 0, lost: 1, last: null, frame: 0 };
const POD_SLEW = 1.0, POD_LIMIT = 115 * D2R, _pp = new THREE.Vector3(), _pd = new THREE.Vector3(), _pq = new THREE.Quaternion();
// Rear camera: a wide view from the tail, shown on the target screen. In AUTO it cuts in when your target, or any hostile inside 5 km, is in your rear quadrant,
// and hands the screen back two seconds after the last one leaves. Z (gamepad left bumper) steps AUTO, ON, OFF. It uses the target camera's render, so it costs nothing extra.
const rearCam = { mode: 'auto', threat: null, hold: 0 }, _rf = new THREE.Vector3(), _rd = new THREE.Vector3();
function rearThreat() { _rf.set(0, 0, -1).applyQuaternion(S.q); let best = null, bd = 5000;
  const astern = o => { const d = _rd.copy(o.position).sub(S.pos), r = d.length(); return r > 30 && d.dot(_rf) / r < -0.6 ? r : -1; };
  for (const c of CONTACTS) { const e = c.ent; if (!e || e.dead || e.gone || e.fac !== 'mid' || !c.obj.visible) continue; const r = astern(c.obj); if (r > 0 && r < bd) { bd = r; best = c; } }
  if (!best && target && target.obj.visible && astern(target.obj) > 0) best = target; return best; }
function stepRearCam() { rearCam.mode = { auto: 'on', on: 'off', off: 'auto' }[rearCam.mode]; say('Rear camera: ' + rearCam.mode.toUpperCase()); }
// in a bay (Shilo's or Yehoshua's) both cameras stand down: from inside a hull they saw straight through it (Tov, BC flight). Saves a render too.
function podInBay() { return !!(S.docked || insideBay(S.pos, 0) || (typeof yInside === 'function' && yInside(0))); }
function updatePod(dt) {
  pod.bay = podInBay(); if (pod.bay) { pod.rear = false; rearCam.threat = null; pod.state = 'lost'; pod.lost = 1; pod.last = null; podMat.uniforms.uOn.value = 0; return; }
  { const th = rearCam.mode === 'off' ? null : rearThreat(); if (th) { rearCam.threat = th; rearCam.hold = 2; } else if ((rearCam.hold -= dt) < 0) rearCam.threat = null;
    pod.rear = rearCam.mode === 'on' || (rearCam.mode === 'auto' && !!rearCam.threat);
    if (pod.rear) { podMat.uniforms.uOn.value = 1; podMat.uniforms.uLost.value = 0.04; podMat.uniforms.uTime.value = performance.now() / 1000; pod.state = 'lost'; pod.lost = 1; pod.last = null;
      podCam.position.set(0, 1.3, 7.6).applyQuaternion(S.q).add(S.pos); podCam.up.set(0, 1, 0).applyQuaternion(S.q); podCam.lookAt(_rd.set(0, 0, 60).applyQuaternion(S.q).add(podCam.position)); podCam.fov = 78; podCam.updateProjectionMatrix(); return; } }
  if (!target || !target.obj.visible) { pod.state = 'lost'; pod.lost = 1; podMat.uniforms.uOn.value = 0; pod.last = null; return; }
  podMat.uniforms.uOn.value = 1;
  if (pod.last !== target) { pod.last = target; pod.state = 'lost'; pod.t = 0; }                  // a new target starts as a fresh acquisition
  _pp.set(0, -0.6, -7.8).applyQuaternion(S.q).add(craft.position);                                     // the pod sits under the nose
  const tp = worldPos(target.obj, new THREE.Vector3()), dist = tp.distanceTo(_pp);
  _pq.copy(S.q).invert(); _pd.copy(tp).sub(_pp).normalize().applyQuaternion(_pq);                     // where the target is, in the craft's frame
  const off = Math.acos(clamp(-_pd.z, -1, 1)), want = _pd.clone();
  if (off > POD_LIMIT) want.copy(pod.loc);                                                             // past the gimbal stops: hold
  const err0 = pod.loc.angleTo(want), step = POD_SLEW * dt;
  if (err0 > 1e-6) { const ax = new THREE.Vector3().crossVectors(pod.loc, want).normalize(); if (ax.lengthSq() > 0.5) pod.loc.applyAxisAngle(ax, Math.min(step, err0)); }
  /* CC (Tov, 17 Dec: "when the camera tracks a target at long distance, show the target scaled to that distance"): inside POD_SCALE.near the target fills a third of the frame as before; beyond it the frame widens with range, so a far target looks small and grows as you close */
  pod.dist = dist; pod.fill = 3 * clamp(Math.pow(dist / POD_SCALE.near, POD_SCALE.pow), 1, POD_SCALE.max);
  const fovWant = clamp(2 * Math.atan(target.r / Math.max(dist, 1)) / D2R * pod.fill, 0.5, 25); pod.fov += (fovWant - pod.fov) * Math.min(1, dt * 1.5);
  const err = pod.loc.angleTo(_pd) / D2R, half = pod.fov * 0.5;
  pod.t += dt;
  if (off > POD_LIMIT) { pod.state = 'limit'; pod.t = 0; }
  else if (pod.state === 'track') { if (err > half * 0.8) { pod.state = 'lost'; pod.t = 0; } }
  else if (pod.state === 'lost' || pod.state === 'limit') { if (err < half * 0.3) { pod.state = 'reacq'; pod.t = 0; } else pod.t = 0; }
  else if (pod.state === 'reacq') { if (err > half * 0.6) { pod.state = 'lost'; pod.t = 0; } else if (pod.t > 0.9) pod.state = 'track'; }
  const lostWant = pod.state === 'track' ? 0 : pod.state === 'reacq' ? 0.35 : 1; pod.lost += (lostWant - pod.lost) * Math.min(1, dt * (lostWant > pod.lost ? 12 : 3));
  podMat.uniforms.uLost.value = pod.lost; podMat.uniforms.uTime.value = performance.now() / 1000;
  // aim the camera: the gimbal line plus a little stabiliser jitter while tracking
  const j = pod.state === 'track' ? pod.fov * D2R * 0.012 : 0;
  _pd.copy(pod.loc).add(new THREE.Vector3((Math.random() - 0.5) * j, (Math.random() - 0.5) * j, 0)).normalize().applyQuaternion(S.q);
  podCam.position.copy(_pp); podCam.up.set(0, 1, 0).applyQuaternion(S.q); podCam.lookAt(_pp.clone().add(_pd)); podCam.fov = pod.fov; podCam.updateProjectionMatrix(); }
const _pdT = new THREE.Vector3(), _pdC = new THREE.Vector3();   /* BX: the target camera's depth starts at 30% of the range to its target */
function renderPod(every) { // a second view of the scene into the small target; skipped on most frames to spare the headset
  if (!pod.rear && target) every *= pod.dist > POD_SCALE.slower ? 4 : pod.dist > POD_SCALE.slow ? 2 : 1;   /* CC: a far target is a few pixels, so its picture is redrawn less often */
  if (pod.bay || (!pod.rear && (!target || !target.obj.visible)) || (pod.frame++ % every)) return;
  const xr = renderer.xr.enabled, prev = renderer.getRenderTarget(), sh = renderer.shadowMap.autoUpdate, hv = [hud.visible, bracket.visible, listPanel.visible, capPanel.visible], lv = leadRing.visible;
  hud.visible = bracket.visible = listPanel.visible = capPanel.visible = leadRing.visible = false; renderer.xr.enabled = false; renderer.shadowMap.autoUpdate = false;
  renderer.setRenderTarget(podRT); drawScene(podCam, { flat: true, noShadow: true, pod: pod.rear || !target ? 1 : target.obj.getWorldPosition(_pdT).distanceTo(podCam.getWorldPosition(_pdC)) }); renderer.setRenderTarget(prev);
  renderer.xr.enabled = xr; renderer.shadowMap.autoUpdate = sh; [hud.visible, bracket.visible, listPanel.visible, capPanel.visible] = hv; leadRing.visible = lv; }
// what you actually know about a contact: a dark ship stays unknown until your camera holds it close or it answers a challenge
function known(c) { if (!c || !c.sq || c.sq.mode !== 'silent' || c.vox) return { name: c ? c.name : '', he: c ? c.he : '', cls: c ? c.cls : '', short: c ? c.name : '' };
  const d = worldPos(c.obj, new THREE.Vector3()).distanceTo(craft.position), seen = c === target && pod.state === 'track' && d < 6000;
  if (seen) c.seen = true; return c.seen ? { name: c.cls.split(',')[0] + ' (visual)', he: c.he, cls: c.cls, short: c.sq.type } : { name: 'Unknown contact', he: '', cls: 'No squawk', short: 'UNK' }; }
// ---------- local traffic list: squawk data checked against your own sensors ----------
const _lq = new THREE.Quaternion(); let LIST_ROWS = [];
// The list shows one group at a time, seven ships to a page. Tabs across the top pick the group; buttons at the foot turn the page.
// A raid switches the list to HOSTILE by itself and hands it back to ALL when the raid is over, unless you have picked a tab since.
const LIST_TABS = ['ALL', 'HOSTILE', 'FRIENDLY', 'UNKNOWN', 'WING'], LIST_TW = 768 / 5, LISTV = { tab: 0, page: 0, pages: 1, auto: false }, LIST_N = 7, LIST_TOP = 152, LIST_ROWH = 104, LIST_TABY = 62, LIST_TABH = 84, LIST_FOOT = 888;
function listAt(u, v) { const x = u * 768, y = (1 - v) * 1024;
  if (y >= LIST_TABY && y < LIST_TABY + LIST_TABH) return { tab: clamp(Math.floor(x / LIST_TW), 0, 4) };
  if (LISTV.tab === 4 && y < LIST_FOOT) return null;   /* WING rows are for reading only */
  if (y >= LIST_FOOT) return x < 230 ? { page: -1 } : x > 538 ? { page: 1 } : null;
  const i = Math.floor((y - LIST_TOP) / LIST_ROWH); return i >= 0 && i < LIST_N && LIST_ROWS[i] ? { i, row: LIST_ROWS[i] } : null; }
function listKey(h) { return 'list' + (h.row ? h.i : h.tab != null ? 'T' + h.tab : 'P' + h.page); }
function listSelect(c, keep) { if (c && c === target && !keep) { target = null; sound.cue('radar'); say('Target cleared'); drawList(); return; }   /* touch the tracked ship again to clear it (7 Dec 2026) */ target = c; sound.cue('lock'); say('Target: ' + known(c).name); lockCalls(); drawList(); }
function listAct(h, keep) { if (h.row) { listSelect(h.row, keep); return; } if (h.tab != null) { LISTV.tab = h.tab; LISTV.page = 0; LISTV.auto = false; say('Traffic list: ' + LIST_TABS[h.tab].toLowerCase()); }
  else LISTV.page = clamp(LISTV.page + h.page, 0, LISTV.pages - 1); sound.cue('radar'); drawList(); }
function listRaid(on) { if (on && LISTV.tab === 0) { LISTV.tab = 1; LISTV.page = 0; LISTV.auto = true; } else if (!on && LISTV.auto) { LISTV.tab = 0; LISTV.page = 0; LISTV.auto = false; } if (listOn) drawList(); }
function listGroup(r) { const e = r.c.ent || (r.c === ZEV.contact ? ZEV.ent : null); if (r.c.hostileShip || (e && e.fac === 'mid')) return 1; return !r.id || r.mismatch ? 3 : 2; }
function intentOf(c) { const F = c.F; if (c.hostileShip) return 'Hostile, closing on Shilo'; if (c.life) return c.life.note; if (c.note) return c.note; if (c.wing) return wingNote(c); if (c.flight) return 'Close patrol, ' + CONTACTS.find(x => x.obj === c.flight).name;
  if (F) return { docked: 'Berthed Shilo, berth ' + F.berthNo, request: 'Departure requested, berth ' + F.berthNo, depart: 'Departing berth ' + F.berthNo, toLane: 'Outbound for lane 1', lineUp: 'Lining up, lane 1',
    laneOut: 'In lane 1, outbound', laneIn: 'In lane 1, inbound', arrive: 'Inbound, berth ' + F.berthNo, turn: 'Holding off berth ' + F.berthNo, final: 'Docking, berth ' + F.berthNo, held: 'Stopped in lane 1, under attack' }[F.state] || '';
  if (c.obj === station) return 'Traffic control, lane 1 open'; if (c.kind === 'W') return 'Holding station off Shilo'; if (c.plan === 'gate') return 'Lane 1 open'; return ''; }
// Fleet data link: Shilo, Yehoshua and Yoav pass their radar tracks to friendly ships. A contact inside one of their radars shows on your list
// with its true position, tagged LNK, even when it is not squawking and your own radar is off. Turn on the fleet and the link is cut.
const LINK_SRC = [[station, 60000], [yehoshua, 45000], [yoav, 35000]], _lk = new THREE.Vector3(), _lk2 = new THREE.Vector3();
function fleetLink() { return !S.rogue; }
function fleetSees(o) { o.getWorldPosition(_lk); for (const [src, rng] of LINK_SRC) if (src.visible && src.getWorldPosition(_lk2).distanceTo(_lk) < rng) return true; return false; }
function drawList() { if (CREW.diag) { drawDiagList(); return; } const g = listG, W = 768, H = 1024; g.clearRect(0, 0, W, H); g.fillStyle = 'rgba(3,10,16,0.72)'; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(111,200,255,0.35)'; g.lineWidth = 2; g.strokeRect(1, 1, W - 2, H - 2);
  const radar = !S.emcon; g.font = "700 36px Oxanium"; g.fillStyle = TXT; g.textAlign = 'left'; g.fillText('LOCAL TRAFFIC', 20, 46);
  g.textAlign = 'right'; g.font = "700 24px Oxanium"; g.fillStyle = radar ? AM : CY; g.fillText(radar ? 'RDR ACTIVE' : 'RDR PASSIVE', 470, 44); g.textAlign = 'left';
  g.textAlign = 'right'; g.fillStyle = EW.link === 'up' ? '#9fe0a0' : EW.link === 'lost' ? RD : AM; g.font = EW.link === 'up' ? '700 24px Oxanium' : '700 21px Oxanium'; g.fillText(ewLinkText(), W - 20, 44); g.textAlign = 'left';
  const rows = tracks();
  const count = [rows.length, 0, 0, 0, WING.list.length]; for (const r of rows) count[r.grp]++;
  let view = LISTV.tab === 4 ? [] : LISTV.tab ? rows.filter(r => r.grp === LISTV.tab) : rows.slice();
  view.sort((a, b) => LISTV.tab === 1 ? (b.onYou - a.onYou) || (a.rng - b.rng) : a.rng - b.rng);   // hostiles: the ones after you first, then nearest
  LISTV.pages = Math.max(1, Math.ceil(view.length / LIST_N)); LISTV.page = clamp(LISTV.page, 0, LISTV.pages - 1); const page = view.slice(LISTV.page * LIST_N, LISTV.page * LIST_N + LIST_N);
  LIST_ROWS = page.map(r => r.c); const hov = Object.values(PT.hover);
  // tabs
  g.textAlign = 'center'; LIST_TABS.forEach((t, i) => { const x = i * LIST_TW + 5, on = LISTV.tab === i, hot = i === 1 && count[1] > 0, hv = hov.includes('listT' + i);
    g.fillStyle = on ? (i === 1 ? 'rgba(255,90,74,0.3)' : 'rgba(255,179,71,0.28)') : 'rgba(10,20,28,0.92)'; g.fillRect(x, LIST_TABY + 4, LIST_TW - 10, LIST_TABH - 10);
    g.strokeStyle = hv ? '#ffffff' : on ? (i === 1 ? RD : AM) : hot ? RD : 'rgba(111,200,255,0.7)'; g.lineWidth = hv ? 5 : 3; g.strokeRect(x, LIST_TABY + 4, LIST_TW - 10, LIST_TABH - 10);
    g.fillStyle = on ? (i === 1 ? '#ffb0a6' : AM) : hot ? RD : TXT; g.font = '700 25px Oxanium'; g.fillText(t, x + LIST_TW / 2 - 5, LIST_TABY + 38); g.font = '700 23px Oxanium'; g.fillStyle = hot && !on ? RD : DIM; g.fillText(String(count[i]), x + LIST_TW / 2 - 5, LIST_TABY + 66); });
  g.textAlign = 'left';
  let y = LIST_TOP + 4; for (const r of page) { const tgt = r.c === target, col = r.grp === 1 ? RD : r.mismatch ? RD : r.silent ? AM : CY;
    if (tgt) { g.fillStyle = 'rgba(111,200,255,0.3)'; g.fillRect(8, y - 4, W - 16, 100); g.fillStyle = '#bfe6ff'; g.fillRect(8, y - 4, 10, 100); }   // the ship you are tracking: a clear band of light across its row
    if (r.c === PT.list) { g.strokeStyle = AM; g.lineWidth = 4; g.strokeRect(8, y - 4, W - 16, 100); }   // the row your hand points at
    g.font = "700 28px 'Courier New', monospace"; g.fillStyle = col; g.fillText(r.id && r.id.code ? r.id.code : '----', 26, y + 28);
    g.font = "700 29px Oxanium"; g.fillStyle = TXT; g.fillText(r.id ? r.id.call : r.grp === 1 ? (r.c.hostileShip ? known(r.c).name : (r.c.sq && r.c.sq.type) || 'Raider').toUpperCase() : 'NO SQUAWK', 126, y + 28);
    g.textAlign = 'right'; g.font = '22px Exo2'; g.fillStyle = DIM; g.fillText(r.id ? r.id.type : (r.src === 'VIS' ? 'Unknown, ~' + Math.round(r.c.r * 2) + ' m' : 'Emitter'), W - 20, y + 28);
    if (r.onYou || r.fight || tgt) { g.font = '700 21px Oxanium'; g.fillStyle = r.onYou ? RD : r.fight ? AM : '#bfe6ff'; g.fillText(r.onYou ? 'ON YOU' : r.fight ? 'ENGAGED' : 'TRACKING', W - 20, y + 60); if (tgt && (r.onYou || r.fight)) { g.fillStyle = '#bfe6ff'; g.fillText('TRACKING', W - 20, y + 88); } }
    g.textAlign = 'left';
    g.font = "700 20px Oxanium"; g.fillStyle = r.age ? DIM : r.src === 'RDR' ? AM : r.src === 'LNK' ? '#9fe0a0' : r.src === 'SQK' ? CY : DIM; g.fillText(r.age ? 'LNK ' + Math.floor(r.age) + 'S' : r.src, 26, y + 60);
    g.font = '24px Exo2'; g.fillStyle = TXT; const rs = r.src === 'BRG' ? 'range ---' : r.rng > 2000 ? (r.rng / 1000).toFixed(1) + ' km' : Math.round(r.rng) + ' m';
    g.fillText(rs + '   brg ' + String(r.brg).padStart(3, '0') + '°' + (r.clos != null && r.src !== 'BRG' ? '   ' + (r.clos >= 0 ? 'clo ' : 'opn ') + Math.abs(Math.round(r.clos)) + ' m/s' : ''), 126, y + 60);
    g.font = '21px Exo2'; g.fillStyle = r.mismatch ? RD : DIM; g.fillText(r.mismatch ? 'MISMATCH: radar disagrees with squawk' : r.grp === 1 ? (r.c.hostileShip ? intentOf(r.c) : 'Hostile raider') : r.id ? (r.id.vox ? 'Identified by voice, not squawking' : intentOf(r.c)) : 'Not squawking', 126, y + 88);
    y += LIST_ROWH; }
  if (LISTV.tab === 4) drawWing(g, W);   /* fleet status, moved here from the left screen in build AK */
  else if (!page.length) { g.font = '26px Exo2'; g.fillStyle = DIM; g.fillText(LISTV.tab ? 'No ' + LIST_TABS[LISTV.tab].toLowerCase() + ' contacts.' : 'Nothing in range.', 26, LIST_TOP + 60); }
  // foot: page buttons, and the tracked ship's name wherever it sits
  g.textAlign = 'center'; for (const [x, t, d] of [[8, '◀ PREV', -1], [546, 'NEXT ▶', 1]]) { const can = d < 0 ? LISTV.page > 0 : LISTV.page < LISTV.pages - 1, hv = hov.includes('listP' + d);
    g.fillStyle = 'rgba(10,20,28,0.92)'; g.fillRect(x, LIST_FOOT + 6, 214, 84); g.strokeStyle = hv && can ? '#ffffff' : can ? 'rgba(111,200,255,0.8)' : 'rgba(111,200,255,0.2)'; g.lineWidth = hv && can ? 5 : 3; g.strokeRect(x, LIST_FOOT + 6, 214, 84);
    g.fillStyle = can ? TXT : 'rgba(143,162,180,0.35)'; g.font = '700 30px Oxanium'; g.fillText(t, x + 107, LIST_FOOT + 60); }
  g.fillStyle = TXT; g.font = '700 28px Oxanium'; g.fillText('PAGE ' + (LISTV.page + 1) + ' OF ' + LISTV.pages, W / 2, LIST_FOOT + 46); g.font = '21px Exo2'; g.fillStyle = DIM; g.fillText(LISTV.tab === 4 ? WING.list.length + ' flights' : view.length + ' contact' + (view.length === 1 ? '' : 's'), W / 2, LIST_FOOT + 76);
  g.font = '700 22px Oxanium'; g.fillStyle = target ? '#bfe6ff' : DIM; g.fillText(target ? 'TRACKING  ' + known(target).name.toUpperCase() : 'NO SHIP TRACKED', W / 2, LIST_FOOT + 122); g.textAlign = 'left';
  listT.needsUpdate = true; }

function drawComm() { const g = commG, W = 640, H = 400, o = comm.opts; g.clearRect(0, 0, W, H); g.fillStyle = 'rgba(3,10,16,0.55)'; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(111,200,255,0.45)'; g.lineWidth = 3; g.strokeRect(2, 2, W - 4, H - 4);
  g.font = "700 30px Oxanium"; g.fillStyle = DIM; g.fillText('COMM', 22, 44); g.fillStyle = TXT; g.fillText(o.who, 120, 44);
  const step = o.list.length > 4 ? 54 : 66;   /* five calls fit above the footer (build AZ) */
  o.list.forEach((x, i) => { const y = 100 + i * step, on = i === comm.sel;
    if (on) { g.fillStyle = 'rgba(111,200,255,0.16)'; g.fillRect(12, y - 40, W - 24, step - 8); g.fillStyle = CY; g.fillRect(12, y - 40, 6, step - 8); }
    g.font = "700 30px 'Courier New', monospace"; g.fillStyle = CY; g.fillText(String(i + 1), 34, y); g.font = "600 32px Exo2"; g.fillStyle = on ? TXT : DIM; g.fillText(x.label, 80, y); });
  g.font = '20px Exo2'; g.fillStyle = DIM; g.fillText(renderer.xr.isPresenting ? 'Point and pull the trigger  \u00b7  B next' : 'Number key sends  \u00b7  B closes', 22, H - 18);
  commT.needsUpdate = true; }
