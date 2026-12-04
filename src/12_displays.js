// ---------- displays: projected flight display, radar, nav card, target readout, status, warning scope ----------
const _hv = new THREE.Vector3(), _hq = new THREE.Quaternion();
function hudPt(dirCraft) { // where a direction in craft space lands on the glass display, in canvas pixels
  const d = dirCraft.clone(); if (d.z > -0.05) return null; const t = 1.6 / -d.z; return [512 + d.x * t / 1.3 * 1024, 512 - d.y * t / 1.3 * 1024]; }
function drawHud() { const g = hudG; g.clearRect(0, 0, 1024, 1024); g.strokeStyle = '#7fd0ff'; g.fillStyle = '#7fd0ff'; g.lineWidth = 3; g.font = "600 30px 'Space Grotesk', sans-serif"; g.textAlign = 'center';
  // boresight
  g.beginPath(); g.moveTo(492, 512); g.lineTo(504, 512); g.moveTo(520, 512); g.lineTo(532, 512); g.moveTo(512, 492); g.lineTo(512, 504); g.moveTo(512, 520); g.lineTo(512, 532); g.stroke();
  // flight path marker from the velocity vector
  if (S.vel.lengthSq() > 4) { _hq.copy(S.q).invert(); const vp = hudPt(S.vel.clone().normalize().applyQuaternion(_hq)); if (vp && Math.abs(vp[0] - 512) < 440 && Math.abs(vp[1] - 512) < 440) {
    g.beginPath(); g.arc(vp[0], vp[1], 13, 0, 7); g.moveTo(vp[0] - 30, vp[1]); g.lineTo(vp[0] - 13, vp[1]); g.moveTo(vp[0] + 13, vp[1]); g.lineTo(vp[0] + 30, vp[1]); g.moveTo(vp[0], vp[1] - 13); g.lineTo(vp[0], vp[1] - 26); g.stroke(); } }
  // system-plane ladder: a horizon reference so the eye always has a level
  const f = new THREE.Vector3(0, 0, -1).applyQuaternion(S.q), u = new THREE.Vector3(0, 1, 0).applyQuaternion(S.q), r = new THREE.Vector3(1, 0, 0).applyQuaternion(S.q);
  const pitch = Math.asin(clamp(f.y, -1, 1)), bank = Math.atan2(-r.y, u.y);
  g.save(); g.translate(512, 512); g.rotate(-bank); g.globalAlpha = 0.55; g.lineWidth = 2; g.font = "500 20px 'Space Grotesk', sans-serif";
  for (let p = -90; p <= 90; p += 15) { const y = (pitch / D2R - p) * 9.5; if (Math.abs(y) > 300) continue; const w = p === 0 ? 260 : 90; g.setLineDash(p < 0 ? [10, 8] : []);
    g.beginPath(); g.moveTo(-w, y); g.lineTo(-40, y); g.moveTo(40, y); g.lineTo(w, y); g.stroke(); if (p) { g.fillText(String(p), -w - 26, y + 7); g.fillText(String(p), w + 26, y + 7); } }
  g.setLineDash([]); g.restore(); g.globalAlpha = 1;
  // speed tape (left) and throttle, boost and cruise (right)
  g.textAlign = 'right'; g.font = "600 34px 'Space Grotesk', sans-serif"; g.fillText(String(Math.round(S.lane ? S.spd : S.vel.length())), 250, 528); g.font = "500 18px 'Space Grotesk', sans-serif"; g.fillText('M/S', 250, 552);
  g.strokeRect(262, 380, 6, 270); g.fillRect(262, 650 - 270 * clamp(S.vel.length() / 520, 0, 1), 6, 270 * clamp(S.vel.length() / 520, 0, 1));
  g.textAlign = 'left'; g.strokeRect(756, 380, 10, 270); g.fillRect(756, 650 - 270 * S.thr, 10, 270 * S.thr); g.fillText('THR', 776, 400);
  g.strokeStyle = '#ffb347'; g.fillStyle = '#ffb347'; g.strokeRect(780, 420, 6, 230); g.fillRect(780, 650 - 230 * S.boost, 6, 230 * S.boost); g.fillText('BST', 794, 640);
  g.fillStyle = '#7fd0ff'; g.strokeStyle = '#7fd0ff'; g.textAlign = 'center'; g.font = "700 30px 'Space Grotesk', sans-serif";
  const mode = S.lane ? 'TRADE LANE' : S.cruise > 0.999 ? 'CRUISE' : S.cruiseOn ? 'CRUISE SPOOL ' + Math.round(S.cruise * 100) + '%' : S.boosting ? 'BOOST' : '';
  if (mode) g.fillText(mode, 512, 330);
  // target box and readout
  if (target) { const tp = worldPos(target.obj, new THREE.Vector3()); camera.getWorldPosition(_hv); const rng = tp.distanceTo(_hv); _hq.copy(S.q).invert();
    const dc = tp.clone().sub(craft.position).applyQuaternion(_hq).normalize(); const p = hudPt(dc);
    g.font = "600 24px 'Space Grotesk', sans-serif"; g.fillText(target.name.toUpperCase() + '   ' + (rng > 2000 ? (rng / 1000).toFixed(1) + ' KM' : Math.round(rng) + ' M'), 512, 780);
    if (!p || Math.abs(p[0] - 512) > 470 || Math.abs(p[1] - 512) > 470) { const a = Math.atan2(-dc.y, dc.x); g.save(); g.translate(512 + Math.cos(a) * 200, 512 + Math.sin(a) * 200); g.rotate(a); g.beginPath(); g.moveTo(18, 0); g.lineTo(-10, -12); g.lineTo(-10, 12); g.closePath(); g.fill(); g.restore(); } }
  if (msgT > 0) { g.font = "600 24px Inter, sans-serif"; g.fillStyle = '#e8f4ff'; g.fillText(msg, 512, 860); }
  hudT.needsUpdate = true; }
function updateBracket() { if (!target || !target.obj.visible) { bracket.visible = false; return; } const tp = worldPos(target.obj, new THREE.Vector3()); const d = tp.sub(craft.position); const dist = d.length();
  _hq.copy(S.q).invert(); const dc = d.applyQuaternion(_hq).normalize(); if (dc.z > -0.2) { bracket.visible = false; return; }
  const R = 6; bracket.position.copy(EYE).addScaledVector(dc, R); const ang = Math.max(Math.atan(target.r / dist) * 2.6, 0.035); bracket.scale.setScalar(R * ang); bracket.visible = true; }
// ---------- dash screens ----------
function emitters() { const out = []; camera.getWorldPosition(_cv); _hq.copy(S.q).invert();
  for (const c of CONTACTS) { if (!c.kind || !c.obj.visible) continue; const p = worldPos(c.obj, new THREE.Vector3()).sub(craft.position); const d = p.length(); if (d > 60000) continue;
    const l = p.applyQuaternion(_hq); const brg = (Math.atan2(l.x, -l.z) / D2R + 360) % 360; const str = clamp(c.emit * (1 - Math.log10(1 + d / 400) / 2.4), 0.05, 0.95);
    const ph = (clockT % c.sweep) / c.sweep; const blink = ph < 0.12 ? 1 : 0.15; if (ph < 0.12 && !c._chirp && d < 30000 && !paused) { sound.chirp(c.kind, str); } c._chirp = ph < 0.12;
    out.push({ kind: c.kind, brg, str, col: c.kind === 'F' ? '#9fe0a0' : '#6fc8ff', blink }); }
  return out; }
function drawScreens() {
  drawScope(emitters(), false);
  { const { g, c, t } = SCR.radar, W = c.width, H = c.height; g.fillStyle = '#04090d'; g.fillRect(0, 0, W, H); const cx = W / 2, cy = H * 0.56, R = H * 0.42, RNG = S.emcon ? 20000 : 40000;
    g.strokeStyle = 'rgba(111,200,255,.22)'; for (const f of [0.33, 0.66, 1]) { g.beginPath(); g.arc(cx, cy, R * f, 0, 7); g.stroke(); }
    g.fillStyle = TXT; g.beginPath(); g.moveTo(cx, cy - 8); g.lineTo(cx + 6, cy + 6); g.lineTo(cx - 6, cy + 6); g.fill(); _hq.copy(S.q).invert();
    for (const ct of CONTACTS) { if (!ct.obj.visible) continue; const p = worldPos(ct.obj, new THREE.Vector3()).sub(craft.position).applyQuaternion(_hq); const d = Math.hypot(p.x, p.z); if (d > RNG) continue;
      const x = cx + p.x / RNG * R, y = cy + p.z / RNG * R; g.fillStyle = ct === target ? AM : ct.kind === 'F' ? '#9fe0a0' : CY; g.fillRect(x - 4, y - 4, 8, 8);
      g.fillStyle = DIM; g.font = '15px Inter, sans-serif'; g.fillText(ct.name, x + 8, y + 4); }
    g.font = "700 20px 'Space Grotesk', sans-serif"; g.fillStyle = S.emcon ? AM : CY; g.fillText(S.emcon ? 'RADAR PASSIVE' : 'RADAR ACTIVE', 14, 28); g.fillStyle = DIM; g.fillText((RNG / 1000) + ' KM', W - 80, 28); t.needsUpdate = true; }
  { const { g, c, t } = SCR.nav, W = c.width, H = c.height; g.fillStyle = '#04090d'; g.fillRect(0, 0, W, H); const sc = 0.0011, ox = W * 0.32, oy = H * 0.3;
    const P = v => [ox + v.x * sc, oy + v.z * sc];
    g.strokeStyle = '#5a7a8a'; g.beginPath(); const pc = P(PC); g.arc(pc[0], pc[1], PR * sc, 0, 7); g.stroke(); g.fillStyle = DIM; g.font = '15px Inter'; g.fillText('Gilad', pc[0] - 18, pc[1]);
    g.strokeStyle = CY; g.setLineDash([5, 5]); g.beginPath(); g.moveTo(...P(LANE_S)); g.lineTo(...P(LANE_E)); g.stroke(); g.setLineDash([]);
    g.strokeStyle = TXT; const sp = P(new THREE.Vector3()); g.strokeRect(sp[0] - 5, sp[1] - 5, 10, 10); g.fillStyle = TXT; g.fillText('Shilo', sp[0] + 8, sp[1] - 6);
    const me = P(S.pos), f = new THREE.Vector3(0, 0, -1).applyQuaternion(S.q); g.fillStyle = AM; g.save(); g.translate(me[0], me[1]); g.rotate(Math.atan2(f.x, -f.z)); g.beginPath(); g.moveTo(0, -9); g.lineTo(6, 6); g.lineTo(-6, 6); g.fill(); g.restore();
    g.font = "700 18px 'Space Grotesk'"; g.fillStyle = DIM; g.fillText('NAV  LANE 1', 12, 24); t.needsUpdate = true; }
  { const { g, c, t } = SCR.tgt, W = c.width, H = c.height; g.fillStyle = '#04090d'; g.fillRect(0, 0, W, H); g.font = "700 18px 'Space Grotesk'"; g.fillStyle = DIM; g.fillText('TARGET', 12, 24);
    if (target) { const tp = worldPos(target.obj, new THREE.Vector3()); camera.getWorldPosition(_hv); const rng = tp.distanceTo(_hv);
      g.fillStyle = TXT; g.font = "700 30px 'Space Grotesk'"; g.fillText(target.name, 12, 64); g.font = "600 30px 'Arial Hebrew', 'Noto Sans Hebrew', Arial"; g.textAlign = 'right'; g.fillText(target.he, W - 12, 64); g.textAlign = 'left';
      g.font = '19px Inter'; g.fillStyle = DIM; g.fillText(target.cls, 12, 94); g.fillStyle = CY; g.fillText('Range ' + (rng > 2000 ? (rng / 1000).toFixed(1) + ' km' : Math.round(rng) + ' m'), 12, 130);
      g.strokeStyle = CY; g.lineWidth = 2; g.beginPath(); g.moveTo(W / 2 + 120, 230); g.lineTo(W / 2 - 100, 205); g.lineTo(W / 2 - 120, 230); g.lineTo(W / 2 - 100, 255); g.closePath(); g.stroke(); }
    else { g.fillStyle = DIM; g.font = '19px Inter'; g.fillText('No target. Press T, click a ship,', 12, 70); g.fillText('or look and pull the trigger in VR.', 12, 96); }
    t.needsUpdate = true; }
  { const { g, c, t } = SCR.stat, W = c.width, H = c.height; g.fillStyle = '#04090d'; g.fillRect(0, 0, W, H); g.font = "700 20px 'Space Grotesk'"; g.fillStyle = DIM; g.fillText('SHOFAR 41  STATUS', 14, 28);
    const bars = [['Shield', S.shield, CY], ['Armor', S.armor, '#9fb0c0'], ['Boost', S.boost, AM], ['Cruise', S.cruise, CY]];
    bars.forEach(([n, v, col], i) => { const y = 64 + i * 66; g.fillStyle = DIM; g.font = '18px Inter'; g.fillText(n, 14, y); g.fillStyle = '#13202a'; g.fillRect(14, y + 10, 300, 14); g.fillStyle = col; g.fillRect(14, y + 10, 300 * v, 14); });
    g.font = "700 18px 'Space Grotesk'"; [['EMCON', S.emcon ? 'PASSIVE' : 'ACTIVE'], ['JAMMER', S.jam ? 'NOISE' : 'OFF'], ['DECOYS', String(S.decoys)]].forEach(([a, b], i) => { const x = 340, y = 64 + i * 80; g.strokeStyle = '#3a4a58'; g.strokeRect(x, y - 24, 156, 60); g.fillStyle = DIM; g.fillText(a, x + 10, y); g.fillStyle = CY; g.fillText(b, x + 10, y + 26); });
    t.needsUpdate = true; }
}
