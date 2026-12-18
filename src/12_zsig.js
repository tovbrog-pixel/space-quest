// ===== WAKE METER (build BB, 11 Dec 2026) =====
// Tov asked for a signature readout in the cockpit that grows when he emits and shrinks when he goes quiet. It pays homage to the
// signature meter in MicroProse's F-117A Stealth Fighter: the idea only, with its own name and look.
// The meter reads ewRanges() in 11_xew.js, the same ranges the raiders use to find you, so it never shows a number the game does not use.
// Rows, on one log scale from 0.5 to 40 km: EMIT (your radar or jammer, heard as a bearing), ECHO (how far the nearest raider's radar paints you,
// which shrinks nose-on to a pulsed radar or beaming a Doppler one, and to burn-through when you jam S), HEAT (engine IR), FLASH (gun and missile flash).
// Each raider the receiver hears draws a red tick at its distance. A bar that reaches past a tick turns red: that raider can find you that way.
// Weights and ranges live in EW_SIG (11_xew.js). This file only draws and logs.
const SIG_MIN = 500, SIG_MAX = 40000, SIG_GRID = [1000, 5000, 10000, 25000];
const SIG = { key: '', acc: 0, why: '', whyT: -99, reach: 0 };
const sigC = document.createElement('canvas'); sigC.width = 256; sigC.height = 256; const sigG = sigC.getContext('2d'), sigT = new THREE.CanvasTexture(sigC); sigT.colorSpace = THREE.SRGBColorSpace;
// above the GUNS plate, left of the gunsight. Below it the plate covered the top corner of the traffic list.
const sigPanel = arcPlace(new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.1), new THREE.MeshBasicMaterial({ map: sigT, transparent: true, toneMapped: false })), -17.5, -0.195, 0.8); sigPanel.renderOrder = 5; cockpit.add(sigPanel);
{ const plate = new THREE.Mesh(bbox(0.112, 0.112, 0.02, 0.006), M.pit); plate.quaternion.copy(sigPanel.quaternion); plate.position.copy(sigPanel.position).addScaledVector(new THREE.Vector3(0, 0, -1).applyQuaternion(sigPanel.quaternion), 0.012); cockpit.add(plate); }
function sigX(d, x0, w) { return x0 + w * clamp(Math.log(Math.max(d, SIG_MIN) / SIG_MIN) / Math.log(SIG_MAX / SIG_MIN), 0, 1); }
// what makes the widest part of your wake, in words, for the meter's bottom line and the flight log
function sigWhy(R, echo = 0) { const boost = S.boosting || S.cruiseOn || !!S.lane, top = Math.max(R.heard, R.ir, R.eo);
  if (R.heard && top === R.heard) return S.jam ? 'JAMMER ON AIR' : 'RADAR ACTIVE';
  if (echo > top) return SIG.face ? 'ECHO: ' + SIG.face : 'RADAR ECHO';
  if (top === R.eo) return 'GUN FLASH';
  return boost ? 'BOOST HEAT' : S.thr > 0.35 ? 'THROTTLE HEAT' : 'QUIET'; }
// raiders the receiver hears, nearest first, as distances in metres
function sigRaiders() { const seen = new Set(), L = []; for (const m of EW.em || []) { if (!m.hostile || m.jam || seen.has(m.c)) continue; seen.add(m.c); if (m.d < SIG_MAX) L.push(m.d); } return L.sort((a, b) => a - b); }
// BT: the backdrop the nearest raider the receiver hears sees you against, and the ranges it uses with it (ewBg in 11_xewbg.js)
function sigBg() { let best = null, bd = SIG_MAX; for (const m of EW.em || []) { const e = m.c.ent; if (!m.hostile || m.jam || !e || e.dead || e.gone || m.d >= bd) continue; bd = m.d; best = e; }
  SIG.bg = best ? ewBg(best) : null; return SIG.bg; }
const sigR = () => { const B = sigBg(); return B ? ewRangesBg(B) : ewRanges(); };
// ECHO: the nearest raider whose radar the receiver hears, and how far that radar paints you at your present aspect (ewOwn's RDR test)
function sigEcho() { let best = null, bd = SIG_MAX; for (const m of EW.em || []) { const e = m.c.ent; if (!m.hostile || m.jam || !e || e.dead || e.gone || e.dark || m.c.dark || m.d >= bd) continue; bd = m.d; best = e; }
  if (!best) { SIG.face = ''; return 0; } SIG.face = ewFace(_ewa.copy(best.obj.position).sub(S.pos).normalize()); return ewPow('S') > 0 ? ewBurn('S') : EW_RADAR * ewAspect(best) * ewBg(best).r; }   /* BR: which face of your ship that radar sees */
function sigDraw() { const g = sigG, W = 256, H = 256, R = sigR(), rd = sigRaiders(), dock = S.docked || S.dead, near = rd.length ? rd[0] : Infinity;
  const echo = sigEcho(), rows = [['EMIT', R.heard], ['ECHO', echo], ['HEAT', R.ir], ['FLASH', R.eo]], reach = dock ? 0 : Math.max(R.heard, echo, R.ir, R.eo), why = dock ? (S.dead ? '' : 'IN BAY') : sigWhy(R, echo);
  const bgK = !dock && SIG.bg ? SIG.bg.key : '';
  const key = [dock, bgK, rows.map(r => Math.round(r[1] / 50)).join(','), rd.map(d => Math.round(d / 100)).join(','), why].join('|'); if (key === SIG.key) return; SIG.key = key;
  g.clearRect(0, 0, W, H); g.fillStyle = '#0a141c'; g.fillRect(0, 0, W, H); g.strokeStyle = '#6fc8ff'; g.lineWidth = 3; g.strokeRect(3, 3, W - 6, H - 6);
  const inside = !dock && reach > near; g.textAlign = 'left'; g.font = '700 26px Oxanium, sans-serif'; g.fillStyle = DIM; g.fillText('WAKE', 14, 36);
  if (bgK) { g.font = '600 14px Oxanium, sans-serif'; g.fillStyle = bgK === 'SPACE' ? DIM : '#9fe0a0'; g.fillText(bgK, 92, 34); g.font = '700 26px Oxanium, sans-serif'; }   /* BT: what the nearest raider sees behind you */
  g.textAlign = 'right'; g.font = '700 30px Oxanium, sans-serif'; g.fillStyle = dock ? DIM : inside ? RD : reach > 10000 ? AM : '#9fe0a0';
  g.fillText(dock ? '--' : (reach < 9950 ? (reach / 1000).toFixed(1) : Math.round(reach / 1000)) + ' KM', W - 14, 38);
  // the scale: grid lines and their labels
  const x0 = 76, w = W - x0 - 14, y0 = 58, rh = 37, NR = rows.length;
  g.font = '600 13px Oxanium, sans-serif'; g.textAlign = 'center';
  for (const d of SIG_GRID) { const x = sigX(d, x0, w); g.strokeStyle = 'rgba(111,200,255,0.18)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y0 - 4); g.lineTo(x, y0 + rh * NR - 6); g.stroke(); g.fillStyle = DIM; g.fillText(d / 1000 + '', x, y0 + rh * NR + 8); }
  // one bar per source, red where it reaches past the nearest raider
  rows.forEach(([n, d], i) => { const y = y0 + i * rh, on = !dock && d > 0, hot = on && d > near;
    g.textAlign = 'left'; g.font = '700 17px Oxanium, sans-serif'; g.fillStyle = hot ? RD : on ? TXT : '#4a5a68'; g.fillText(n, 12, y + 22);
    g.fillStyle = '#16232c'; g.fillRect(x0, y + 8, w, 19);
    if (on) { g.fillStyle = hot ? RD : i === 0 ? AM : d > 5000 ? AM : CY; g.fillRect(x0, y + 8, sigX(d, x0, w) - x0, 19); } });
  // raider ticks, through every row
  for (const d of rd) { const x = sigX(d, x0, w); g.strokeStyle = RD; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y0 + 2); g.lineTo(x, y0 + rh * NR - 8); g.stroke();
    g.fillStyle = RD; g.beginPath(); g.moveTo(x - 6, y0 - 6); g.lineTo(x + 6, y0 - 6); g.lineTo(x, y0 + 3); g.closePath(); g.fill(); }
  // bottom line: what is making the wake
  g.textAlign = 'left'; g.font = '700 17px Oxanium, sans-serif'; g.fillStyle = why === 'QUIET' ? '#9fe0a0' : why === 'IN BAY' || !why ? DIM : AM; g.fillText(why, 14, H - 14);
  if (rd.length && !dock) { const t = (near / 1000).toFixed(1), tw = g.measureText(t).width; g.textAlign = 'right'; g.fillStyle = inside ? RD : DIM; g.fillText(t, W - 14, H - 14);
    g.beginPath(); g.moveTo(W - 30 - tw, H - 27); g.lineTo(W - 18 - tw, H - 27); g.lineTo(W - 24 - tw, H - 17); g.closePath(); g.fill(); }
  sigT.needsUpdate = true; }
// eight times a second; the flight log gets a line when the cause of the widest wake changes and holds for two seconds
function sigUpdate(dt) { if ((SIG.acc += dt) < 0.125) return; SIG.acc = 0; if (!EW.on) return; sigDraw();
  const R = sigR(), echo = sigEcho(), why = S.docked || S.dead ? '' : sigWhy(R, echo), reach = Math.max(R.heard, echo, R.ir, R.eo);
  if (why !== SIG.why) { SIG.why = why; SIG.whyT = clockT; SIG.logged = false; }
  else if (!SIG.logged && clockT - SIG.whyT > 2 && why) { SIG.logged = true; log('wake: ' + (reach / 1000).toFixed(1) + ' km, ' + why.toLowerCase()); } SIG.reach = reach; }
{ const f = updateWar; updateWar = function (dt) { guard('war', f, dt); if (!paused) sigUpdate(dt); }; }
sigDraw();
GUIDE.push(['Wake meter', '', '', 'Above the GUNS plate: how far raiders hear your radar or jammer, paint you on radar, see your heat and your gun flash. Red ticks are raiders.']);
if (Q.has('debug')) window.__sig = { SIG, sigDraw, sigPanel, sigRaiders, sigEcho, sigWhy: () => sigWhy(ewRanges(), sigEcho()), R: () => sigR(), EW_SIG };
