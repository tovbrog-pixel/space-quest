// ===== NAV MARKERS (build AZ, 11 Dec 2026) =====
// Tov, AY flight notes: "when one requests the landing clearance, there should be a pip on the location of the landing bay" (clip 34),
// and "we need a marker to get to the electronic warfare range" (clip 18).
// 1. Bay pip: once Shilo or Yehoshua clears you, a green diamond sits on the bay itself, out in the world, at any range, seen through
//    everything and the same size on your eye however far off. The glass cue (drawDockCue) now covers Yehoshua as well.
// 2. Steering cue: navSet(name, posFn, arriveM, onArrive) puts a cyan diamond on the glass with the name, distance and time to go at your
//    speed, and a rim arrow when it is off the glass. navClear() takes it off. Shilo Control's comms list has "Request vector to the range".
//    Other work (a "return to Shilo" voice command) can call navSet too.
const NAV = { cur: null };
function navSet(name, at, arrive = 1000, onArrive = null) { NAV.cur = { name, at, arrive, onArrive }; log('NAV: steering to ' + name + ', ' + Math.round(at().distanceTo(S.pos) / 1000) + ' km'); }
function navClear(why) { if (NAV.cur) log('NAV: ' + NAV.cur.name + ' cleared' + (why ? ' (' + why + ')' : '')); NAV.cur = null; }
const _nv1 = new THREE.Vector3(), _nv2 = new THREE.Vector3();
const navDist = d => d < 1000 ? Math.round(d) + ' M' : d < 100000 ? (d / 1000).toFixed(1) + ' KM' : Math.round(d / 1000) + ' KM';
function navEta(d) { const v = Math.max(0, S.vel.dot(_nv2.copy(_nv1).normalize())); if (v < 5) return ''; const s = d / v; return s < 60 ? Math.round(s) + ' S' : s < 3600 ? Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0') : ''; }
// a diamond on the glass (or an arrow on the rim) toward a point in the sim's frame, with two lines of text
function navMark(g, P, col, label, sub, below) { const rel = _nv1.copy(P).sub(S.pos), d = rel.length(); _hq.copy(S.q).invert(); const dc = rel.clone().normalize().applyQuaternion(_hq), p = hudPt(dc);
  g.save(); g.strokeStyle = g.fillStyle = col; g.lineWidth = 4; g.textAlign = 'center';
  if (p && Math.abs(p[0] - 512) < 430 && Math.abs(p[1] - 512) < 430) { g.beginPath(); g.moveTo(p[0], p[1] - 20); g.lineTo(p[0] + 20, p[1]); g.lineTo(p[0], p[1] + 20); g.lineTo(p[0] - 20, p[1]); g.closePath(); g.stroke();
    g.beginPath(); g.arc(p[0], p[1], 3, 0, 7); g.fill(); g.font = "700 22px Oxanium, sans-serif"; g.fillText(label, p[0], p[1] - 30); g.font = "600 22px Oxanium, sans-serif"; g.fillText(sub, p[0], p[1] + 44); }
  else { let ax = dc.x, ay = -dc.y; if (Math.hypot(ax, ay) < 1e-3) ay = 1; const a = Math.atan2(ay, ax), px = 512 + Math.cos(a) * 340, py = 512 + Math.sin(a) * 340; g.save(); g.translate(px, py); g.rotate(a);
    g.beginPath(); g.moveTo(24, 0); g.lineTo(-10, -16); g.lineTo(-2, 0); g.lineTo(-10, 16); g.closePath(); g.fill(); g.restore(); g.font = "600 22px Oxanium, sans-serif"; g.fillText(label + '  ' + sub, 512, below); }
  g.restore(); return d; }
// the steering cue, each HUD frame
function drawNav(g) { const N = NAV.cur; if (!N) return; const P = N.at(), d = P.distanceTo(S.pos);
  if (d < N.arrive) { const f = N.onArrive; navClear('arrived'); if (f) f(); return; }
  navMark(g, P, '#7fe3ff', N.name, navDist(d) + (navEta(d) ? '   ' + navEta(d) : ''), 680); }
// Yehoshua's glass cue, as Shilo's: the point 300 m out from her doors until you are inside, then pad one; speed limit 100 outside, 10 inside
function drawYehCue(g) { if (!YB.cleared || (S.docked && S.dockAt === 'yeh') || YB.phase) return; const inB = yInside(0), l = yLocal(S.pos).clone();
  const aim = inB || (l.z > YB.doorZ - 120 && Math.abs(l.x) < YB.XI) ? ySim(YB.pad.clone().setY(YB.floor + 2.6), new THREE.Vector3()) : ySim(new THREE.Vector3(0, 0, YB.doorZ - 300), new THREE.Vector3());
  const v = S.lane ? S.spd : S.vel.length(), lim = inB ? 10 : 100, col = v <= lim ? '#5fe08a' : v <= lim * 1.5 ? '#ffb347' : '#ff5a4a', d = aim.distanceTo(S.pos);
  navMark(g, aim, col, inB ? 'PAD 1' : 'YEHOSHUA', navDist(d) + '   ' + Math.round(v) + ' M/S' + (v <= lim ? '' : '   SLOW TO ' + lim), 600); }
{ const f = drawDockCue; drawDockCue = function (g) { f(g); drawYehCue(g); drawNav(g); }; }

// ----- the bay pips: a sprite out in the world on each bay mouth, shown while you hold that bay's clearance -----
function pipSprite(label) { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.strokeStyle = g.fillStyle = '#5fff8a'; g.lineWidth = 9; g.beginPath(); g.moveTo(128, 40); g.lineTo(200, 112); g.lineTo(128, 184); g.lineTo(56, 112); g.closePath(); g.stroke();
  g.beginPath(); g.arc(128, 112, 7, 0, 7); g.fill(); g.font = '700 34px Oxanium, sans-serif'; g.textAlign = 'center'; g.fillText(label, 128, 232);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, depthWrite: false, transparent: true, toneMapped: false })); s.renderOrder = 20; s.visible = false; world.add(s); return s; }
const PIPS = [
  // Shilo's pip names the pad you were given (build BE): one sprite per pad you can be given, shown at the bay mouth
  { s: pipSprite('SHILO PAD 2'), on: () => BAY.my === 1 && BAY.cleared && !S.docked && !BAY.phase && !insideBay(S.pos, 0), at: v => v.set(BAY.c.x, BAY.c.y, BAY.mouth + 20) },
  { s: pipSprite('SHILO PAD 3'), on: () => BAY.my === 2 && BAY.cleared && !S.docked && !BAY.phase && !insideBay(S.pos, 0), at: v => v.set(BAY.c.x, BAY.c.y, BAY.mouth + 20) },
  { s: pipSprite('SHILO PAD 4'), on: () => BAY.my === 3 && BAY.cleared && !S.docked && !BAY.phase && !insideBay(S.pos, 0), at: v => v.set(BAY.c.x, BAY.c.y, BAY.mouth + 20) },
  { s: pipSprite('YEHOSHUA'), on: () => YB.cleared && !S.docked && !YB.phase && !yInside(0), at: v => ySim(new THREE.Vector3(0, 0, YB.doorZ - 10), v) },
  { ew: true, s: pipSprite('EW RANGE'), on: () => NAV.cur && NAV.cur.name === 'EW RANGE', at: v => v.copy(RNG.C) } ];
PIPS.find(P => P.ew).s.material.color.setHex(0x8fdcff);
function updatePips() { for (const P of PIPS) { const on = !!P.on(); P.s.visible = on; if (!on) continue; P.at(P.s.position); const d = P.s.position.distanceTo(S.pos);
    if (d < 250) { P.s.visible = false; continue; } P.s.scale.setScalar(d * 0.06); } }   /* about 3.4 degrees across at any range */
{ const f = updateLife; updateLife = function (dt) { guard('life', f, dt); updatePips(); }; }

// ----- the EW range vector: Shilo Control gives it; Range Control welcomes you when you are 20 km from the range setter -----
function navRange() { navSet('EW RANGE', () => RNG.C, 20000, () => { radioId('v_onrange'); say('On the EW range. Pick a case on the TRAIN menu.'); }); say('Vector to the EW range on your glass, ' + Math.round(RNG.C.distanceTo(S.pos) / 1000) + ' km. Cruise is approved.'); return 'v_vector'; }
function navCancel() { navClear('cancelled'); say('Vector cleared'); return 'v_cancel'; }
{ const f = commOptions; commOptions = function () { const o = f(); if (!/^SHILO CONTROL$/.test(o.who)) return o; const X = (label, p, r) => ({ label, p, r });
    return { who: o.who, list: [...o.list, NAV.cur && NAV.cur.name === 'EW RANGE' ? X('Cancel vector', 'p_vcancel', navCancel) : X('Request vector to the range', 'p_vector', navRange)] }; }; }
if (Q.has('debug')) window.__nav = { NAV, navSet, navClear, navRange, PIPS: () => PIPS.map(P => [P.s.visible, Math.round(P.s.position.distanceTo(S.pos))]) };
