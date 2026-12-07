// ===== FLIGHT TEST CARD =====
// A one-off aid for the headset flight of 5 December 2026. It lives on the flight-test-card branch only and is no part of the game.
// The card hangs on the right of the cockpit and ticks each item as the game sees it happen. Touch a row to step it: tick, fault, clear.
// It hooks the game by wrapping existing functions, so no other source file changes.
const TC = { s: {}, fn: new Set(), st: new Set(), redT: -99, clrT: 0, trailT: 0, fleetShot: false, alertUp: false, quiet: null, raid: null, key: '', hov: -1, min: false,
  rows: [['finger', 'FINGER PICKS A LIST ROW'], ['fnrow', 'FUNCTION ROW BY FINGER'], ['tiles', 'STATUS TILES BY FINGER'], ['canopy', 'LIST SCREEN IN REACH', 1], ['guns', 'GUNS: SOUND AND JOLT'],
    ['lead', 'RING RED, THEN A HIT'], ['dmg', 'RAIDER HULL DAMAGE'], ['mount', 'BIG RAIDER GUN OUT'], ['fleet', 'FLEET FIRES BACK'], ['icept', 'INTERCEPT INTO TRAIL'],
    ['hull', 'INTERCEPT ROUND A HULL'], ['pairs', 'PLOT: TOUCH A SYMBOL'], ['crash', 'COLLISION DAMAGE'], ['perf', 'FRAME TIME']] };
const TC_W = 768, TC_H = 1024, TC_HEAD = 100, TC_ROW = 62;
const tcC = document.createElement('canvas'); tcC.width = TC_W; tcC.height = TC_H; const tcG = tcC.getContext('2d'), tcT = new THREE.CanvasTexture(tcC); tcT.colorSpace = THREE.SRGBColorSpace;
const tcPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.373), new THREE.MeshBasicMaterial({ map: tcT, transparent: true, depthWrite: false, toneMapped: false }));
/* the mirror image of the traffic list: same size, same height under the glass, on the right */
tcPanel.position.set(0.38, 1.235, -2.5); tcPanel.rotation.set(-0.15, -0.62, 0); tcPanel.scale.setScalar(0.8); tcPanel.renderOrder = 6; cockpit.add(tcPanel);
const _tcLog = log;
function tcMark(id, v) { if (TC.s[id] === v) return; TC.s[id] = v; _tcLog('test card: ' + TC.rows.find(r => r[0] === id)[1] + ' ' + ['cleared', 'TICKED', 'FAULT'][v]); }
function tcSet(id) { if (!TC.s[id]) tcMark(id, 1); }
function tcDetail(id) { if (id === 'fnrow') return TC.fn.size + '/' + FN.length; if (id === 'tiles') return TC.st.size + '/4';
  if (id === 'fleet') return (TC.fleetShot ? 'GUNS ' : '') + (TC.alertUp ? 'PAIR' : ''); return ''; }
function tcPerfText(p) { return p ? p.ms.toFixed(1) + ' ms  ' + p.draws + ' draws' : 'waiting'; }
function tcDraw() { const hv = Object.values(PT.hover), hov = hv.map(k => k && /^tc\d/.test(k) ? +k.slice(2) : -1).find(i => i >= 0) ?? -1, hh = hv.includes('tcH');
  const key = TC.rows.map(r => (TC.s[r[0]] || 0) + tcDetail(r[0])).join('|') + hov + hh + TC.min + tcPerfText(TC.quiet) + tcPerfText(TC.raid); if (key === TC.key) return; TC.key = key;
  const g = tcG; const bh = TC.min ? TC_HEAD : TC_H; g.clearRect(0, 0, TC_W, TC_H); g.fillStyle = 'rgba(6,14,20,0.9)'; g.fillRect(0, 0, TC_W, bh); g.strokeStyle = hh ? '#ffffff' : '#6fc8ff'; g.lineWidth = 4; g.strokeRect(2, 2, TC_W - 4, bh - 4);
  const done = TC.rows.filter(r => TC.s[r[0]] === 1).length, bad = TC.rows.filter(r => TC.s[r[0]] === 2).length;
  g.fillStyle = '#ffb347'; g.font = '700 46px Oxanium, sans-serif'; g.fillText('FLIGHT TEST CARD', 24, 54); g.textAlign = 'right'; g.fillText(done + '/' + TC.rows.length, TC_W - 24, 54); g.textAlign = 'left';
  g.fillStyle = '#8fa2b4'; g.font = '500 26px Exo2, sans-serif'; g.fillText((TC.min ? 'Touch here to open' : 'Row: tick, fault, clear.  Title: fold away') + (bad ? '    ' + bad + ' fault' + (bad > 1 ? 's' : '') : ''), 24, 88); if (TC.min) { tcT.needsUpdate = true; return; }
  TC.rows.forEach((r, i) => { const y = TC_HEAD + i * TC_ROW, st = TC.s[r[0]] || 0, last = r[0] === 'perf';
    if (i === hov) { g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(8, y, TC_W - 16, last ? TC_H - y - 8 : TC_ROW); }
    g.strokeStyle = st === 1 ? '#5fe08a' : st === 2 ? '#ff5a4a' : '#6f8394'; g.lineWidth = 4; g.strokeRect(24, y + 12, 38, 38);
    if (st === 1) { g.lineWidth = 7; g.beginPath(); g.moveTo(30, y + 32); g.lineTo(41, y + 43); g.lineTo(58, y + 17); g.stroke(); }
    if (st === 2) { g.lineWidth = 7; g.beginPath(); g.moveTo(31, y + 19); g.lineTo(55, y + 43); g.moveTo(55, y + 19); g.lineTo(31, y + 43); g.stroke(); }
    g.fillStyle = st === 1 ? '#bfeccd' : st === 2 ? '#ffb0a6' : '#e3eef6'; g.font = '600 34px Exo2, sans-serif'; g.fillText(r[1], 80, y + 43);
    const d = tcDetail(r[0]) || (r[2] && !st ? 'TOUCH' : ''); if (d) { g.textAlign = 'right'; g.fillStyle = r[2] && !st ? '#ffb347' : '#8fd0f5'; g.font = '700 28px Oxanium, sans-serif'; g.fillText(d, TC_W - 24, y + 42); g.textAlign = 'left'; }
    if (last) { g.font = '600 26px Exo2, sans-serif'; g.fillStyle = '#8fd0f5'; g.fillText('QUIET  ' + tcPerfText(TC.quiet), 80, y + 74); g.fillText('RAID   ' + tcPerfText(TC.raid), 80, y + 104); } });
  tcT.needsUpdate = true; }
// ----- hooks: each wraps a game function, calls it unchanged, and notes what happened -----
{ const f = ptTargets; ptTargets = function () { const L = f(); if (tcPanel.visible) L.push(tcPanel); return L; }; }
{ const f = ptWhat; ptWhat = function (hit) { const m = hit.object, u = hit.uv;
    if (m === tcPanel) { if (!u) return null; const i = Math.min(TC.rows.length - 1, Math.floor(((1 - u.y) * TC_H - TC_HEAD) / TC_ROW)); if (i < 0) return { key: 'tcH', enter: tcDraw, act: () => { TC.min = !TC.min; tcDraw(); } }; if (TC.min) return null;
      return { key: 'tc' + i, enter: tcDraw, act: () => { const id = TC.rows[i][0]; tcMark(id, ((TC.s[id] || 0) + 1) % 3); tcDraw(); } }; }
    const w = f(hit); if (!w || w.tc) return w; const finger = hit.z !== undefined && hit.distance === undefined, act = w.act; w.tc = true;
    w.act = function () { if (finger) { if (w.row) tcSet('finger'); if (w.fn != null) { TC.fn.add(w.fn); if (TC.fn.size >= FN.length) tcSet('fnrow'); } if (w.key.startsWith('plot')) tcSet('pairs'); if (w.key.startsWith('stat')) { TC.st.add(w.key); if (TC.st.size >= 4) tcSet('tiles'); } }
      return act.apply(this, arguments); }; return w; }; }
{ const f = shoot; shoot = function (kind, p, dir, baseVel, owner) { if (owner === 'player') tcSet('guns'); else if (kind === 'shell' || kind === 'beam' || kind === 'pd') TC.fleetShot = true; return f.apply(this, arguments); }; }
{ const f = hurt; hurt = function (e, dmg, by, at) { const hl = e.hl; f.apply(this, arguments);
    if (by === 'player' && e.fac === 'mid' && !e.drone) { if (clockT - TC.redT < 2.6) tcSet('lead'); if (e.hl < hl) tcSet('dmg'); } }; }
{ const f = crash; crash = function (v) { if (crashDmg(v) > 0) tcSet('crash'); return f.apply(this, arguments); }; }
{ const f = updateTutor; updateTutor = function (dt) { f(dt); tcUpdate(dt); }; }
log = function (m) { _tcLog(m); const p = /^frame ([\d.]+) ms cpu, (\d+) draws/.exec(m); if (p && (/VR$/.test(m) || Q.has('debug'))) { const k = raid.active ? 'raid' : 'quiet', ms = +p[1];
    if (!TC[k] || ms > TC[k].ms) TC[k] = { ms, draws: +p[2] }; if (TC.quiet && TC.raid) tcSet('perf'); }
  if (m === 'session ended') _tcLog('test card result: ' + TC.rows.map(r => r[1] + ' = ' + ['open', 'ok', 'FAULT'][TC.s[r[0]] || 0]).join('; ') + '; quiet ' + tcPerfText(TC.quiet) + '; raid ' + tcPerfText(TC.raid)); };
function tcUpdate(dt) { if (S.aimHit) TC.redT = clockT;
  if (ZEV.mounts && ZEV.mounts.some(m => m.out)) tcSet('mount');
  if (raid.active && WING.alert && WING.alert.phase !== 'down') TC.alertUp = true; if (TC.fleetShot && TC.alertUp) tcSet('fleet');
  if (S.match && target) { TC.trailT = S.followD < 150 ? TC.trailT + dt : 0; if (TC.trailT > 3) tcSet('icept'); if (S.followClr < 140) { TC.clrT += dt; if (TC.clrT > 1) tcSet('hull'); } } else TC.trailT = 0;
  tcDraw(); }
tcDraw();
if (Q.has('debug')) window.__tc = { TC, hit: (name, x, y) => { const m = { list: listPanel, fn: fnPanel, stat: SCR.stat.m, tc: tcPanel }[name], w = ptWhat({ object: m, uv: { x, y }, z: 0 }); if (w) w.act(); return w ? w.key : null; },
  list: () => { if (!listPanel.visible) toggleList(); return LIST_ROWS.length; }, hurtRaider: big => { const e = big ? ZEV.ent : ENTS.find(x => x.fac === 'mid' && !x.dead && !x.drone && x !== ZEV.ent); if (!e) return 'none'; S.aimHit = true; tcUpdate(0); e.sh = 0; hurt(e, 80, 'player', e.obj.position.clone()); return e.kind; },
  log: m => log(m), crash: () => crash(40, S.pos.clone(), 1, 'test'), state: () => ({ s: { ...TC.s }, fn: TC.fn.size, st: TC.st.size, quiet: TC.quiet, raid: TC.raid, fleetShot: TC.fleetShot, alertUp: TC.alertUp }) };
