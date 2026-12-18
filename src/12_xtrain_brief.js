// ===== BRIEFING CARDS (build AQ, 9 Dec 2026) =====
// Tov, 9 Dec: a briefing card for every EW flight and range case, in the cockpit and on the start page. Each card has a map of the threats and
// where they sit, the objective, what counts as a pass, and one key tip. In the cockpit, picking a flight in the TRAIN menu opens its card,
// with FLY to start it and BACK to the list. On the start page, picking a flight shows the same card; Fly or Enter VR then starts it.
// Map coordinates are kilometres from where you start: x to your right, y ahead along your heading. Kinds: raider, wp (waypoint), buoy, plat
// (test platform), bat (battery), setter, jam (enemy jammer). radar: 'pulse' or 'doppler' draws its rings; loop draws its patrol circle.
const BRIEF = {
  ew1: { items: [{ k: 'raider', x: -3.6, y: 6, n: 'Orev 1, dark', loop: 0.5 }, { k: 'raider', x: 3.6, y: 6, n: 'Orev 2, dark', loop: 0.5 }, { k: 'wp', x: 0, y: 11, n: 'Waypoint' }],
    threats: ['Two Orev raiders with radars off, on patrol loops 3.6 km either side of your track, 6 km out', 'They see by heat, flash and emissions, and share what they see'],
    obj: 'Reach the green waypoint 11 km ahead without being seen.', pass: 'Waypoint reached with no spotted call.',
    tip: 'At 30% throttle your heat shows from 3.1 km, just inside their loops. Every 10% more throttle adds 0.3 km. No boost, no guns, radar passive.' },
  ew2: { items: [{ k: 'raider', x: -0.8, y: 9, n: 'Orev 1', radar: 'doppler' }, { k: 'raider', x: 0.8, y: 9, n: 'Orev 2', radar: 'doppler' }, { k: 'msl', x: 4, y: 5.7, n: 'Missile at 35 s' }],
    threats: ['Two Orev raiders, radars on, attacking from 9 km', 'A training missile from ahead right at 35 seconds'],
    obj: 'Hold their lock off with your jammer, then make the missile miss.', pass: 'Lock held off (dashed amber ring on the receiver) and the missile goes wide.',
    tip: 'Spot-jam T (press 2). Spot burns through at 1.0 km; barrage at 2.0 km. When the missile comes, switch to M (press 4).' },
  ew3: { items: [{ k: 'jam', x: 0, y: 14, n: 'Link jammer', loop: 0.9 }, { k: 'raider', x: -1.2, y: 14, n: 'Escort', loop: 1.8, radar: 'doppler' }, { k: 'raider', x: 1.2, y: 14, n: 'Escort', loop: 1.8, radar: 'doppler' }],
    threats: ['A Midianite link jammer 14 km ahead, on the air after 8 seconds', 'Two Orev escorts circling it'],
    obj: 'Watch your linked tracks freeze and age, then kill the jammer.', pass: 'Jammer destroyed, its intel captured, LINK UP again.',
    tip: 'Radar on brings the picture back, but every raider within 25 km hears it. Kill the jammer and the link returns.' },
  ew4: { items: [{ k: 'wp', x: 0, y: 10, n: 'Waypoint' }, { k: 'raider', x: 0, y: 18, n: 'Pulsed Orev', radar: 'pulse', loop: 0.6 }, { k: 'raider', x: 9, y: 5, n: 'Doppler Orev', radar: 'doppler', loop: 0.6 }],
    threats: ['Setup 1: a pulsed and a Doppler raider together, 19 km ahead', 'Setup 2 (map): pulsed raider 18 km ahead, Doppler raider 9 km right at the halfway mark', 'Linked: one sees you, both have you'],
    obj: 'Reach the waypoint unseen in both setups.', pass: 'Both waypoints reached with no spotted call.',
    tip: 'Nose-on cuts the pulsed radar to 3.6 km. The Doppler radar goes blind under 25 m/s along its line of sight: beam it, or fly slow.' },
  r1: { items: [{ k: 'buoy', x: -0.5, y: 14, n: 'Pulsed buoy', radar: 'pulse' }, { k: 'buoy', x: 5.5, y: 14, n: 'Doppler buoy', radar: 'doppler' }],
    threats: ['Two fixed radar buoys, 14 km ahead: pulsed on your lane, Doppler 6 km right of it'],
    obj: 'Fly the lane past both buoys and read each call.', pass: 'Both buoys call a range. Fly it again and change one thing.',
    tip: 'Keep your nose on the pulsed buoy and it calls late, near 3.6 km. Pass the Doppler buoy slow or on your beam and it calls near 3 km.' },
  r2: { items: [{ k: 'buoy', x: 0, y: 9, n: 'IR and EO buoy' }],
    threats: ['One fixed IR and EO buoy, 9 km ahead'],
    obj: 'Fly at the buoy and hear when it picks up your heat, then your gun flash.', pass: 'The buoy calls IR, then EO.',
    tip: 'IR range is 1.5 km plus 6 km times your IR level. Boost adds 0.38 to the level. A gun burst shows from 4 km for a second.' },
  r3: { items: [{ k: 'raider', x: 0, y: 10, n: 'Aggressor 1', radar: 'doppler' }],
    threats: ['One aggressor on a Gidon airframe, fire control on, inbound from 10 km', 'Inert rounds'],
    obj: 'Hold its lock off with spot T, then find where it burns through.', pass: 'Lock held off, and the burn-through range called.',
    tip: 'Spot T burns through at 1.0 km, barrage at 2.0 km. Turn away before it closes inside that.' },
  r4: { items: null, threats: ['Two linked aggressors beyond the waypoint: one pulsed, one Doppler', 'Each START spreads them: 30, then 90, then 180 degrees apart', 'Inert rounds'],
    obj: 'Reach the waypoint 9 km ahead unseen.', pass: 'Waypoint reached with no spotted call, at each angle.',
    tip: 'Find a heading that keeps your nose on the pulsed one and the Doppler one near your beam. Wide apart, slow down.' },
  r5: { items: [{ k: 'plat', x: 0, y: 12, n: 'Test platform', loop: 1.2 }],
    threats: ['The range test platform, 12 km ahead, jamming your fleet link after 6 seconds'],
    obj: 'See your link go and your linked tracks age, then fly out of its reach.', pass: 'LINK JAMMED, then LINK UP once you are 25 km from it.',
    tip: 'The jam reaches 25 km. Open the range and the link comes back.' },
  r6: { items: [{ k: 'plat', x: 0, y: 9, n: 'Test platform', loop: 1.2, radar: 'pulse' }],
    threats: ['The range test platform, 9 km ahead, firing inert training missiles every 20 seconds'],
    obj: 'Jam the seeker band and make the missiles miss.', pass: 'A jammed missile goes wide. A close one burns through.',
    tip: 'Spot-jam M (press 4) before the missile closes. Inside 1.5 km its seeker burns through your jamming.' },
  r7: { items: [{ k: 'setter', x: 0, y: 3.5, n: 'Range setter' }, { k: 'bat', x: 0, y: 6, n: 'Battery' }, { k: 'bat', x: 2.5, y: 3.5, n: 'Battery' }, { k: 'bat', x: 0, y: 1, n: 'Battery' }, { k: 'bat', x: -2.5, y: 3.5, n: 'Battery' },
      { k: 'raider', x: -1.5, y: 17.5, n: 'Orev 1', radar: 'doppler' }, { k: 'raider', x: 1.5, y: 17.5, n: 'Orev 2', radar: 'doppler' }],
    threats: ['Two real Midianite raiders, inbound from 14 km beyond the setter', 'LIVE: their rounds hurt'],
    obj: 'Draw the raiders onto the range defences.', pass: 'A battery engages and the defences kill one.',
    tip: 'Batteries reach 4.5 km, point defence 1.5 km. Turn back toward the setter and let them follow you in.' } };
function briefItems(id) { if (id !== 'r4') return BRIEF[id].items; const a = RNG.angs[RNG.angI % 3] * D2R / 2, L = [{ k: 'wp', x: 0, y: 9, n: 'Waypoint' }];
  [[-1, 'Aggressor P', 'pulse'], [1, 'Aggressor D', 'doppler']].forEach(([s, n, r]) => L.push({ k: 'raider', x: Math.sin(s * a) * 8, y: 9 + Math.cos(a) * 8, n: n + ' (' + RNG.angs[RNG.angI % 3] + ' deg)', radar: r, loop: 0.6 })); return L; }
// the map: you at the foot, heading up; range rings every 5 km
function briefMap(g, x0, y0, S0, id) { const L = briefItems(id) || []; let ext = 6; for (const it of L) ext = Math.max(ext, Math.abs(it.x) + 1.5, it.y + 1.5); const sc = (S0 - 40) / (ext * 1.15), cx = x0 + S0 / 2, cy = y0 + S0 - 30;
  const P = (x, y) => [cx + x * sc, cy - y * sc]; g.fillStyle = '#06101a'; g.fillRect(x0, y0, S0, S0); g.strokeStyle = 'rgba(111,200,255,0.35)'; g.lineWidth = 2; g.strokeRect(x0, y0, S0, S0);
  g.save(); g.beginPath(); g.rect(x0, y0, S0, S0); g.clip(); g.strokeStyle = 'rgba(111,200,255,0.16)'; g.lineWidth = 1.5; g.font = '600 15px Exo2, sans-serif'; g.fillStyle = 'rgba(143,162,180,0.8)';
  for (let r = 5; r < ext * 1.3; r += 5) { g.beginPath(); g.arc(cx, cy, r * sc, 0, 7); g.stroke(); g.fillText(r + ' km', cx + 4, cy - r * sc + 16); }
  g.setLineDash([6, 6]); g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx, y0); g.stroke(); g.setLineDash([]);
  const boxes = L.map(it => { const [x, y] = P(it.x, it.y); return [x - 10, y - 10, 20, 20]; }); boxes.push([cx - 10, cy - 14, 60, 24]);
  for (const it of L) { const [x, y] = P(it.x, it.y); const col = { raider: '#ff6b5a', jam: '#e8eef2', wp: '#5fe08a', buoy: '#ffb347', plat: '#ff8a7a', bat: '#6fc8ff', setter: '#6fc8ff', msl: '#ff3b30' }[it.k];
    if (it.loop) { g.strokeStyle = col; g.globalAlpha = 0.35; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, Math.max(6, it.loop * sc), 0, 7); g.stroke(); g.globalAlpha = 1; }
    if (it.radar) { g.strokeStyle = col; g.lineWidth = 1.8; if (it.radar === 'pulse') g.setLineDash([4, 4]); for (const r of [14, 22]) { g.globalAlpha = r === 14 ? 0.8 : 0.45; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); } g.setLineDash([]); g.globalAlpha = 1; }
    g.fillStyle = col; g.strokeStyle = col; g.lineWidth = 3; g.beginPath();
    if (it.k === 'raider' || it.k === 'plat') { g.moveTo(x, y - 9); g.lineTo(x + 9, y); g.lineTo(x, y + 9); g.lineTo(x - 9, y); g.closePath(); g.fill(); }
    else if (it.k === 'wp') { g.arc(x, y, 9, 0, 7); g.stroke(); g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
    else if (it.k === 'msl') { g.moveTo(x - 8, y - 8); g.lineTo(x + 8, y + 8); g.moveTo(x + 8, y - 8); g.lineTo(x - 8, y + 8); g.stroke(); }
    else if (it.k === 'jam') { for (let k = -2; k <= 2; k++) { g.moveTo(x, y); g.lineTo(x + Math.sin(k * 0.4) * 14, y - Math.cos(k * 0.4) * 14); } g.stroke(); }
    else g.fillRect(x - (it.k === 'setter' ? 9 : 6), y - (it.k === 'setter' ? 9 : 6), it.k === 'setter' ? 18 : 12, it.k === 'setter' ? 18 : 12);
    g.font = '600 16px Exo2, sans-serif'; g.fillStyle = col; const w = g.measureText(it.n).width, pref = x < cx - 4 ? 'L' : x > cx + 4 ? 'R' : x < cx + S0 * 0.25 ? 'R' : 'L';
    // labels never sit on top of each other: try the preferred side, the other side, under, then above; skip a label that fits nowhere
    const tries = [pref, pref === 'R' ? 'L' : 'R', 'D', 'U'].map(d => d === 'R' ? [x + 14, y - 8] : d === 'L' ? [x - 14 - w, y - 8] : d === 'D' ? [x - w / 2, y + 12] : [x - w / 2, y - 30]);
    const ok = tries.find(([lx, ly]) => lx >= x0 + 2 && lx + w <= x0 + S0 - 2 && !boxes.some(b => lx < b[0] + b[2] && lx + w > b[0] && ly < b[1] + b[3] && ly + 18 > b[1]));
    if (ok) { boxes.push([ok[0], ok[1], w, 18]); g.fillText(it.n, ok[0], ok[1] + 13); } }
  g.fillStyle = '#e8eef2'; g.beginPath(); g.moveTo(cx, cy - 12); g.lineTo(cx + 9, cy + 8); g.lineTo(cx - 9, cy + 8); g.closePath(); g.fill(); g.font = '700 16px Oxanium, sans-serif'; g.fillText('YOU', cx + 12, cy + 8); g.restore(); }
// the text column: headed blocks, wrapped to width; returns the y it ended at
function briefText(g, x, y, w, id, big) { const B = BRIEF[id], fs = big ? 24 : 18, lh = fs + 6, wrap = (t, f) => { g.font = f; const out = ['']; for (const wd of t.split(' ')) { const s = (out[out.length - 1] + ' ' + wd).trim(); if (g.measureText(s).width > w) out.push(wd); else out[out.length - 1] = s; } return out; };
  const block = (head, col, lines) => { g.font = '700 ' + (fs - 2) + 'px Oxanium, sans-serif'; g.fillStyle = col; g.fillText(head, x, y); y += lh; g.fillStyle = '#dfe9f2'; for (const t of lines) for (const l of wrap(t, '500 ' + fs + 'px Exo2, sans-serif')) { g.fillText(l, x, y); y += lh; } y += 8; };
  g.textAlign = 'left'; block('THREATS', '#ff8a7a', B.threats.map(t => '- ' + t)); block('OBJECTIVE', '#ffb347', [B.obj]); block('PASS', '#9fe0a0', [B.pass]); block('KEY TIP', '#6fc8ff', [B.tip]); return y; }
// ----- cockpit: the TRAIN menu opens a flight's card in place of the list -----
const TRN_BB = [['fly', 470, 800, 200, 80, 'FLY'], ['back', 680, 800, 200, 80, 'BACK']];
{ const f = trnDraw; trnDraw = function () { if (!TRN.brief) return f(); const hv = Object.values(PT.hover), hk = (hv.find(k => k && k.startsWith('trn:')) || '').slice(4) || null, key = 'B' + TRN.brief + hk + RNG.angI; if (key === TRN.key) return; TRN.key = key;
    const g = trnG, id = TRN.brief; g.clearRect(0, 0, 900, 900); g.fillStyle = 'rgba(4,10,16,0.95)'; g.fillRect(0, 0, 900, 900); g.strokeStyle = '#6fc8ff'; g.lineWidth = 4; g.strokeRect(2, 2, 896, 896);
    g.fillStyle = '#ffb347'; g.font = '700 36px Oxanium, sans-serif'; g.textAlign = 'left'; g.fillText('BRIEF: ' + ewtName(id).toUpperCase(), 22, 50);
    briefMap(g, 20, 70, 430, id); briefText(g, 470, 96, 410, id, false);
    g.fillStyle = '#8fa2b4'; g.font = '500 20px Exo2, sans-serif'; g.fillText(id[0] === 'r' ? 'You start on station at the range, 320 km out.' : 'You start 24 km out from Shilo, away from Yerushalayim.', 22, 540); g.fillText(INS.on ? 'The instructor talks you through it.' : 'Instructor off.', 22, 568);
    for (const [k, x, y, w, h, lab] of TRN_BB) { const hot = hk === k; g.fillStyle = k === 'fly' ? 'rgba(95,224,138,0.25)' : 'rgba(14,26,36,0.95)'; g.fillRect(x, y, w, h); g.strokeStyle = hot ? '#ffffff' : k === 'fly' ? '#5fe08a' : '#6fc8ff'; g.lineWidth = hot ? 6 : 3; g.strokeRect(x, y, w, h);
      g.textAlign = 'center'; g.fillStyle = k === 'fly' ? '#9fe0a0' : '#e3eef6'; g.font = '700 36px Oxanium, sans-serif'; g.fillText(lab, x + w / 2, y + 53); g.textAlign = 'left'; }
    trnT.needsUpdate = true; }; }
{ const f = trnAct; trnAct = function (k) { if (BRIEF[k] && !TRN.brief) { TRN.brief = k; TRN.key = ''; trnDraw(); log('training brief opened: ' + k); return; } return f(k); }; }
{ const f = trnToggle; trnToggle = function (v) { TRN.brief = null; return f(v); }; }
{ const f = ptWhat; ptWhat = function (hit) { if (hit.object === trnPanel && TRN.brief) { const u = hit.uv; if (!u) return null; const x = u.x * 900, y = (1 - u.y) * 900, b = TRN_BB.find(([, bx, by, w, h]) => x >= bx && x < bx + w && y >= by && y < by + h);
      if (!b) return { key: 'trn:', enter: trnDraw, act: () => {} };
      return { key: 'trn:' + b[0], enter: trnDraw, act: () => { const id = TRN.brief; if (b[0] === 'back') { TRN.brief = null; TRN.key = ''; trnDraw(); return; } TRN.brief = null; trnToggle(false); log('training picked in the cockpit: ' + id); ewtStart(id); } }; }
    return f(hit); }; }
// ----- start page: the card shows under the flight buttons when one is picked -----
const briefC = document.createElement('canvas'); briefC.width = 940; briefC.height = 470; briefC.style.cssText = 'width:100%;max-width:760px;margin-top:8px;border-radius:6px;display:none';
$('ewtdesc').parentNode.insertBefore(briefC, $('ewtdesc').nextSibling);
function briefPage(id) { if (!BRIEF[id]) { briefC.style.display = 'none'; return; } const g = briefC.getContext('2d'); g.clearRect(0, 0, 940, 470); g.fillStyle = '#06101a'; g.fillRect(0, 0, 940, 470);
  briefMap(g, 10, 10, 450, id); briefText(g, 480, 30, 445, id, false); briefC.style.display = 'block'; }
{ const f = ewtPickShow; ewtPickShow = function (v) { f(v); briefPage(v); }; }
if (Q.has('debug')) window.__brief = { page: id => { briefPage(id); return briefC.toDataURL(); }, BRIEF };
