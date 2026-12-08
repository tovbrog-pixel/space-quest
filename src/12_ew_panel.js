// ---------- EW panel (left screen), the WING tab of the traffic list, and touch on the warning receiver. Build AK, 8 Dec 2026. ----------
// The left screen, 54 degrees out, takes setup work you turn your head for: jammer mode and band, what each band is hearing, and your own signature.
// Reflex warnings stay on the receiver by the gunsight. Fleet status moved from this screen to the WING tab of the traffic list.
// Panel layout, in canvas pixels (400 x 330, about 1 mm each): mode buttons, band buttons, the spectrum scope, then the signature bars.
const EWP = { modeY: 36, modeH: 44, bandY: 88, bandH: 50, specY: 150, specH: 78, sigY: 236, key: '' };
function ewPanelAt(u, v) { const x = u * 400, y = (1 - v) * 330;
  if (y >= EWP.modeY && y < EWP.modeY + EWP.modeH) { const i = Math.floor((x - 10) / 127); return i >= 0 && i < 3 ? { key: 'ewM' + i, act: () => ewSet(['off', 'spot', 'barrage'][i], null, 'panel') } : null; }
  if (y >= EWP.bandY && y < EWP.bandY + EWP.bandH) { const i = Math.floor((x - 10) / 96); return i >= 0 && i < 4 ? { key: 'ewB' + i, act: () => ewSet('spot', EW_BANDS[i], 'panel') } : null; }
  return null; }
function drawEW() { const { g, c, t } = SCR.nav, W = c.width, H = c.height, hv = Object.values(PT.hover), sg = EW.sig, R = ewRanges(), on = S.jam && EW.on;
  g.fillStyle = '#04090d'; g.fillRect(0, 0, W, H); g.textAlign = 'left'; g.font = '700 18px Oxanium'; g.fillStyle = DIM; g.fillText('EW', 12, 24);
  g.textAlign = 'right'; g.font = '700 15px Oxanium'; const lk = EW.link; g.fillStyle = lk === 'up' ? '#9fe0a0' : lk === 'lost' ? RD : AM; g.fillText(ewLinkText(), W - 12, 24);
  if (on) { g.fillStyle = AM; g.textAlign = 'left'; g.fillText('JAM 25% SHIP PWR', 52, 24); }
  if (!EW.on) { g.textAlign = 'left'; g.fillStyle = DIM; g.font = '600 16px Exo2'; g.fillText('EW model switched off (?noew)', 12, 60); t.needsUpdate = true; return; }
  // mode buttons: OFF, SPOT, BARRAGE
  ['OFF', 'SPOT', 'BARRAGE'].forEach((lab, i) => { const x = 10 + i * 127, sel = i === 0 ? !on : on && EW.mode === ['', 'spot', 'barrage'][i], hot = hv.includes('ewM' + i);
    g.fillStyle = sel ? (i ? 'rgba(255,179,71,0.3)' : 'rgba(111,200,255,0.16)') : 'rgba(10,20,28,0.92)'; g.fillRect(x, EWP.modeY, 119, EWP.modeH);
    g.strokeStyle = hot ? '#ffffff' : sel ? (i ? AM : CY) : 'rgba(111,200,255,0.6)'; g.lineWidth = hot ? 4 : 2; g.strokeRect(x, EWP.modeY, 119, EWP.modeH);
    g.textAlign = 'center'; g.font = '700 19px Oxanium'; g.fillStyle = sel ? (i ? AM : CY) : TXT; g.fillText(lab, x + 60, EWP.modeY + 29); });
  // band buttons: the letter, its name, and a bar for the share of jammer power on it
  EW_BANDS.forEach((b, i) => { const x = 10 + i * 96, p = ewPow(b), hot = hv.includes('ewB' + i), sel = on && EW.mode === 'spot' && EW.band === b;
    g.fillStyle = sel ? 'rgba(255,179,71,0.3)' : 'rgba(10,20,28,0.92)'; g.fillRect(x, EWP.bandY, 88, EWP.bandH); g.strokeStyle = hot ? '#ffffff' : p ? AM : 'rgba(111,200,255,0.6)'; g.lineWidth = hot ? 4 : 2; g.strokeRect(x, EWP.bandY, 88, EWP.bandH);
    g.textAlign = 'left'; g.font = '700 26px Oxanium'; g.fillStyle = p ? AM : TXT; g.fillText(b, x + 8, EWP.bandY + 30); g.font = '600 11px Oxanium'; g.fillStyle = DIM; g.fillText(EW_BAND_NAME[b], x + 34, EWP.bandY + 27);
    g.fillStyle = '#16232c'; g.fillRect(x + 8, EWP.bandY + 38, 72, 6); g.fillStyle = AM; g.fillRect(x + 8, EWP.bandY + 38, 72 * p, 6); });
  // spectrum scope: what each band hears (red: hostile radars and missile seekers, white hatch: enemy jamming), your jamming as an amber frame, and the burn-through distance
  { const y0 = EWP.specY, h = EWP.specH, hear = { S: 0, T: 0, L: 0, M: Math.min(1, RWR.msl.length * 0.7) }, noise = { S: 0, T: 0, L: 0, M: 0 };
    for (const m of EW.em || []) { if (m.jam) { noise.L = Math.max(noise.L, 0.4 + m.str); continue; } if (!m.hostile) continue; const b = ewBandOf(m.letter); if (b) hear[b] = Math.min(1, hear[b] + m.str * 1.4); }
    g.strokeStyle = 'rgba(111,200,255,0.3)'; g.lineWidth = 1; g.strokeRect(10, y0, 380, h); g.textAlign = 'center';
    EW_BANDS.forEach((b, i) => { const x = 10 + i * 95, cx = x + 47, p = ewPow(b), bh = h - 22;
      if (hear[b] > 0) { g.fillStyle = 'rgba(255,74,58,0.8)'; g.fillRect(cx - 14, y0 + 4 + bh * (1 - hear[b]), 28, bh * hear[b]); }
      if (noise[b] > 0) { g.strokeStyle = 'rgba(232,238,242,0.75)'; g.lineWidth = 1.5; const top = y0 + 4 + bh * (1 - Math.min(1, noise[b])); for (let yy = y0 + 4 + bh; yy > top; yy -= 5) { g.beginPath(); g.moveTo(x + 6, yy); g.lineTo(x + 89, yy - 3); g.stroke(); } }
      if (p) { g.strokeStyle = AM; g.lineWidth = 3; const ph = bh * (p >= 1 ? 1 : 0.4); g.strokeRect(x + 8, y0 + 4 + bh - ph, 79, ph); }
      g.font = '700 15px Oxanium'; g.fillStyle = p ? AM : DIM; g.fillText(b, cx, y0 + h - 5); if (p) { g.font = '700 12px Oxanium'; g.fillText(EW_BT[b] ? 'BT ' + (ewBurn(b) / 1000).toFixed(1) + ' KM' : 'JAMMED', cx, y0 + 16); } }); }
  // signature: one bar per sensor type, and the range at which a raider picks you up on it
  [['RDR', sg.rdr, R.heard ? 'HEARD ' + Math.round(R.heard / 1000) + ' KM' : 'SILENT', R.heard ? AM : '#9fe0a0'], ['IR', sg.ir, 'SEEN ' + (R.ir / 1000).toFixed(1) + ' KM', sg.ir > 0.6 ? AM : CY], ['EO', sg.eo, 'SEEN ' + (R.eo / 1000).toFixed(1) + ' KM', sg.eo > 0.5 ? AM : CY]].forEach(([n, v, txt, col], i) => {
    const y = EWP.sigY + i * 28; g.textAlign = 'left'; g.font = '700 16px Oxanium'; g.fillStyle = DIM; g.fillText(n, 12, y + 15); g.fillStyle = '#16232c'; g.fillRect(52, y + 4, 190, 12); g.fillStyle = col; g.fillRect(52, y + 4, 190 * clamp(v, 0, 1), 12);
    g.textAlign = 'right'; g.font = '700 15px Oxanium'; g.fillStyle = col; g.fillText(txt, W - 12, y + 16); });
  g.textAlign = 'left'; g.font = '600 13px Exo2'; g.fillStyle = DIM; g.fillText(ewPow('L') ? 'Their link cut within ' + (ewPow('L') >= 1 ? 20 : 10) + ' km: raiders fight as singles' : 'SIGNATURE: how far a raider finds you', 12, H - 7);
  t.needsUpdate = true; }
// ----- WING tab: one row per friendly flight. When the link is down the rows freeze at their last report, grey out, and show its age. -----
const WCACHE = new Map();
function drawWing(g, W) { const L = WING.list, fresh = EW.link === 'up', top = LIST_TOP + 4, rh = Math.min(104, (LIST_FOOT - top - 8) / Math.max(1, L.length)), age = Math.floor(clockT - EW.linkT);
  g.textAlign = 'left';
  L.forEach((F, i) => { const y = top + i * rh, M = F.members, nums = M.map(e => e.contact.name.split(' ').pop());
    let s = WCACHE.get(F); if (fresh || !s) { s = { fight: M.some(e => wingUp(e) && (e.st === 'attack' || e.st === 'break')), phase: F.phase, alert: F.alert, vul: F.vulT, m: M.map(e => ({ dead: e.dead, down: e.down, sf: clamp(e.sh / e.shMax, 0, 1), hf: clamp(e.hl / e.hlMax, 0, 1) })) }; WCACHE.set(F, s); }
    const ph = s.fight ? 'ENGAGED' : s.phase === 'down' && s.alert ? 'ALERT' : FLEET_PH[s.phase] || String(s.phase).toUpperCase(), allLost = s.m.every(m => m.dead);
    g.globalAlpha = fresh ? 1 : 0.5; g.textAlign = 'left'; g.font = '700 27px Oxanium'; g.fillStyle = allLost ? DIM : TXT; g.fillText((F.name + ' ' + nums.join('-')).toUpperCase(), 26, y + 30);
    g.textAlign = 'right'; g.fillStyle = s.fight ? RD : s.phase === 'cap' ? '#5fe08a' : s.phase === 'down' ? DIM : CY; g.fillText(ph, W - 20, y + 30);
    s.m.forEach((m, k) => { const x = 26 + k * 250, bw = 190; g.textAlign = 'left';
      if (m.dead) { g.fillStyle = RD; g.font = '700 21px Oxanium'; g.fillText(nums[k] + ' LOST', x, y + 62); return; }
      g.fillStyle = DIM; g.font = '600 20px Oxanium'; g.fillText(nums[k], x, y + 64); const bx = x + 30; g.fillStyle = '#16232c'; g.fillRect(bx, y + 46, bw, 18);
      g.fillStyle = m.down ? '#3a5566' : CY; g.fillRect(bx, y + 46, bw * m.sf, 7); g.fillStyle = m.down ? '#4a5a4f' : m.hf > 0.6 ? '#5fe08a' : m.hf > 0.3 ? AM : RD; g.fillRect(bx, y + 54, bw * m.hf, 10); });
    const lead = M.find(e => wingUp(e)); let r = '';
    if (s.phase === 'cap' && s.vul > 0) { const sc = Math.ceil(s.vul); r = Math.floor(sc / 60) + ':' + String(sc % 60).padStart(2, '0') + ' LEFT'; }
    else if (lead) { const d = lead.obj.position.distanceTo(S.pos); r = (d < 9950 ? (d / 1000).toFixed(1) : Math.round(d / 1000)) + ' KM'; }
    g.globalAlpha = 1; g.textAlign = 'right'; g.font = '700 20px Oxanium'; g.fillStyle = fresh ? DIM : AM; g.fillText(fresh ? r : 'LINK ' + age + 'S OLD', W - 20, y + 64);
    g.strokeStyle = 'rgba(111,200,255,0.15)'; g.lineWidth = 1; g.beginPath(); g.moveTo(20, y + rh - 6); g.lineTo(W - 20, y + rh - 6); g.stroke(); });
  if (!L.length) { g.font = '26px Exo2'; g.fillStyle = DIM; g.fillText('No flights yet.', 26, LIST_TOP + 60); }
  g.textAlign = 'left'; }
// ----- warning receiver touch: a strobe spot-jams its band, a missile cross jams the seeker band, the MUTE button on the strip below mutes -----
function ewRwrAt(u, v) { const x = u * 256, y = (1 - v) * 320; if (y > 262) return x > 150 ? { key: 'rwr', act: rwrMute } : null;
  const cx = 128, cy = 128, R = 256 * 0.47; let best = null, bd = 34;
  for (const m of EW.em || []) { if (!m.hostile && !m.c.ewType) continue; const tt = (m.brg - 90) * D2R, r1 = 16 + (R * 0.94 - 16) * m.rs;
    for (const f of [0.5, 1]) { const d = Math.hypot(cx + r1 * f * Math.cos(tt) - x, cy + r1 * f * Math.sin(tt) - y); if (d < bd) { bd = d; best = ewBandOf(m.letter); } } }
  for (const b of RWR.msl) { const tt = (b - 90) * D2R, d = Math.hypot(cx + R * 0.7 * Math.cos(tt) - x, cy + R * 0.7 * Math.sin(tt) - y); if (d < bd) { bd = d; best = 'M'; } }
  if (bd >= 34) return null; const band = best; return { key: 'rwrJ', act: () => { ewNote('rwrtouch', band || ''); ewStrobeJam(band); } }; }
