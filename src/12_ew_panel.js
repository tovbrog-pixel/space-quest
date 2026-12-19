// ---------- EW panel (left screen), the WING tab of the traffic list, and touch on the warning receiver. Build AK, 8 Dec 2026. ----------
// The left screen, 54 degrees out, takes setup work you turn your head for: jammer mode and band, what each band is hearing, and your own signature.
// Reflex warnings stay on the receiver by the gunsight. Fleet status moved from this screen to the WING tab of the traffic list.
// Panel layout, in canvas pixels (400 x 330, about 1 mm each): mode buttons, band buttons, the spectrum scope, then the signature bars.
const EWP = { modeY: 36, modeH: 44, bandY: 88, bandH: 50, specY: 146, specH: 74, sigY: 226, key: '', tip: null, tipT: -99 };
function ewPanelAt(u, v) { const x = u * 400, y = (1 - v) * 330;
  if (y >= EWP.modeY && y < EWP.modeY + EWP.modeH) { const i = Math.floor((x - 10) / 127); return i >= 0 && i < 3 ? { key: 'ewM' + i, act: () => { ewTipShow('ewM' + i); ewSet(['off', 'spot', 'barrage'][i], null, 'panel'); } } : null; }
  if (y >= EWP.bandY && y < EWP.bandY + EWP.bandH) { const i = Math.floor((x - 10) / 96); return i >= 0 && i < 4 ? { key: 'ewB' + i, act: () => { ewTipShow('ewB' + i); ewSet('spot', EW_BANDS[i], 'panel'); } } : null; }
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
    g.strokeStyle = 'rgba(111,200,255,0.3)'; g.lineWidth = 1; g.strokeRect(10, y0, 216, h); g.textAlign = 'center';   /* build AM: the spectrum takes the left part of the row, the waveform screen the right */
    EW_BANDS.forEach((b, i) => { const x = 10 + i * 54, cx = x + 27, p = ewPow(b), bh = h - 22;
      if (hear[b] > 0) { g.fillStyle = 'rgba(255,74,58,0.8)'; g.fillRect(cx - 11, y0 + 4 + bh * (1 - hear[b]), 22, bh * hear[b]); }
      if (noise[b] > 0) { g.strokeStyle = 'rgba(232,238,242,0.75)'; g.lineWidth = 1.5; const top = y0 + 4 + bh * (1 - Math.min(1, noise[b])); for (let yy = y0 + 4 + bh; yy > top; yy -= 5) { g.beginPath(); g.moveTo(x + 4, yy); g.lineTo(x + 50, yy - 3); g.stroke(); } }
      if (p) { g.strokeStyle = AM; g.lineWidth = 3; const ph = bh * (p >= 1 ? 1 : 0.4); g.strokeRect(x + 5, y0 + 4 + bh - ph, 44, ph); }
      g.font = '700 15px Oxanium'; g.fillStyle = p ? AM : DIM; g.fillText(b, cx, y0 + h - 5); if (p) { g.font = '700 11px Oxanium'; g.fillText(EW_BT[b] ? (ewBurn(b) / 1000).toFixed(1) + ' KM' : 'JAM', cx, y0 + 16); } }); }
  ewWave(g, 234, EWP.specY, 156, EWP.specH);
  // signature: one bar per sensor type, and the range at which a raider picks you up on it
  // build AM: the text reads SEEN INSIDE, a range (Tov read SEEN 2.4 KM as "you have been seen")
  [['RDR', sg.rdr, R.heard ? 'HEARD INSIDE ' + Math.round(R.heard / 1000) + ' KM' : 'SILENT', R.heard ? AM : '#9fe0a0'], ['IR', sg.ir, 'SEEN INSIDE ' + (R.ir / 1000).toFixed(1) + ' KM', sg.ir > 0.6 ? AM : CY], ['EO', sg.eo, 'SEEN INSIDE ' + (R.eo / 1000).toFixed(1) + ' KM', sg.eo > 0.5 ? AM : CY]].forEach(([n, v, txt, col], i) => {
    const y = EWP.sigY + i * 24; g.textAlign = 'left'; g.font = '700 15px Oxanium'; g.fillStyle = DIM; g.fillText(n, 24, y + 14); g.fillStyle = '#16232c'; g.fillRect(62, y + 4, 138, 11); g.fillStyle = col; g.fillRect(62, y + 4, 138 * clamp(v, 0, 1), 11);
    g.textAlign = 'right'; g.font = '700 14px Oxanium'; g.fillStyle = col; g.fillText(txt, W - 24, y + 15); });   /* CK (CJ flight, snapshot 8, Tov: "The word is blocked on the panel"): the screen's frame covered RDR and the right ends of SEEN INSIDE; both moved 12-14 px in */
  // the bottom line: who has you and how, else the running training flight, else what the bars mean
  { const L = EW.seenL || [], y = H - 10; g.textAlign = 'left'; g.font = '700 15px Oxanium';
    if (L.length) { const e = L[0], src = e._ewK === 'CUE' ? ewCueSrc(e) : null, who = src ? src.e : e, how = src ? src.how : e._ewK, fl = clockT - (EW.seenLast?.t ?? -99) < 3 && (clockT * 4 | 0) % 2 === 0;
      g.fillStyle = fl ? '#ffffff' : RD; g.fillRect(10, y - 15, 62, 20); g.fillStyle = '#04090d'; g.fillText('SEEN', 17, y); g.fillStyle = RD;
      g.fillText((who.contact.name + ' BY ' + EW_HOW[how] + ' ' + (who.obj.position.distanceTo(S.pos) / 1000).toFixed(1) + ' KM' + (L.length > 1 ? ' +' + (L.length - 1) : '')).toUpperCase(), 80, y); }
    else if ((EW.heardL || []).length) { const e = EW.heardL[0]; g.fillStyle = AM; g.fillRect(10, y - 15, 70, 20); g.fillStyle = '#04090d'; g.fillText('HEARD', 15, y); g.fillStyle = AM; g.fillText((e.contact.name + ' HAS A BEARING' + (EW.heardL.length > 1 ? ' +' + (EW.heardL.length - 1) : '')).toUpperCase(), 88, y); }
    else if (EWT.id) { g.fillStyle = '#9fe0a0'; g.fillText(ewtName(EWT.id).split(':')[0] + ' RUNNING ' + Math.floor(EWT.t / 60) + ':' + String(Math.floor(EWT.t % 60)).padStart(2, '0') + (EWT.spotted ? '  (SEEN)' : '  UNSEEN'), 12, y); }
    else { g.font = '600 13px Exo2'; g.fillStyle = DIM; g.fillText(ewPow('L') ? 'Their link cut within ' + (ewPow('L') >= 1 ? 20 : 10) + ' km: raiders fight as singles' : 'Not seen. Bars: how close a raider must come to find you', 24, y); } }
  ewTip(g, W, hv);
  t.needsUpdate = true; }
// ----- tooltips (build AM): point at or touch a mode or band button and a short note says what it does, then fades after three seconds -----
const EW_TIPS = { ewM0: 'OFF: no jamming. You make no noise.', ewM1: 'SPOT: all jammer power on one band. Strong, short burn-through.', ewM2: 'BARRAGE: a quarter power on all four bands. Burn-through twice as far.',
  ewB0: 'S, SEARCH: their sweep radar looking for you. Jam it to hide from search.', ewB1: 'T, TRACK: fire control locked on you. Jam it to break the lock.',
  ewB2: 'L, LINK: their data link. Jam it and they fight alone. It cuts your own link too.', ewB3: 'M, SEEKER: missile guidance. Jam it and the missile goes wide.' };
function ewTipShow(k) { EWP.tip = k; EWP.tipT = clockT; EWP.tipHold = true; ewNote('tip', k); }   /* a touch shows the tip even after the finger leaves */
function ewTip(g, W, hv) { const k = hv.find(x => x && EW_TIPS[x]) || null; if (k && k !== EWP.tip) { EWP.tip = k; EWP.tipT = clockT; EWP.tipHold = false; ewNote('tip', k); } if (!k && !EWP.tipHold) EWP.tip = null;
  const show = EWP.tip ? EWP.tip : null, age = clockT - EWP.tipT; if (!show || age > 3) return; g.globalAlpha = age > 2.4 ? (3 - age) / 0.6 : 1;
  const y = EWP.specY + 4, txt = EW_TIPS[show]; g.font = '600 16px Exo2'; const words = txt.split(' '), lines = ['']; for (const w of words) { const t = (lines[lines.length - 1] + ' ' + w).trim(); if (g.measureText(t).width > W - 44) lines.push(w); else lines[lines.length - 1] = t; }
  g.fillStyle = 'rgba(8,18,26,0.96)'; g.fillRect(12, y, W - 24, 16 + lines.length * 21); g.strokeStyle = CY; g.lineWidth = 2; g.strokeRect(12, y, W - 24, 16 + lines.length * 21);
  g.fillStyle = TXT; g.textAlign = 'left'; lines.forEach((l, i) => g.fillText(l, 22, y + 24 + i * 21)); g.globalAlpha = 1; }
// ----- waveform screen (build AM, Tov's voice note of 8 Dec): the strongest hostile emitter's signal as a scrolling trace -----
// Pulsed radar: sharp spikes with long quiet gaps between them. Doppler radar: a dense, unbroken train at a high pulse rate. Jammer: noise. Nothing on the air: a flat line.
function ewWave(g, x0, y0, w, h) { g.strokeStyle = 'rgba(111,200,255,0.3)'; g.lineWidth = 1; g.strokeRect(x0, y0, w, h);
  let best = null; for (const m of EW.em || []) if ((m.hostile || m.c.ewType) && m.letter !== 'U' && (!best || m.str > best.str)) best = m;
  const kind = !best ? null : best.jam ? 'jam' : ewRadarKind(best.c) || 'pulse', mid = y0 + h / 2 + 4, amp = best ? (h / 2 - 12) * clamp(0.35 + best.str, 0, 1) : 0;
  g.font = '700 11px Oxanium'; g.textAlign = 'left'; g.fillStyle = kind ? (kind === 'jam' ? TXT : '#ff8a7a') : DIM; g.fillText(!best ? 'QUIET' : (new RegExp(kind, 'i').test(best.c.name) ? '' : kind === 'jam' ? 'NOISE ' : kind === 'pulse' ? 'PULSED ' : 'DOPPLER ') + best.c.name.toUpperCase(), x0 + 4, y0 + 12);
  g.save(); g.beginPath(); g.rect(x0 + 1, y0 + 15, w - 2, h - 16); g.clip(); g.strokeStyle = kind === 'jam' ? 'rgba(232,238,242,0.85)' : kind ? '#ff5a4a' : 'rgba(111,200,255,0.4)'; g.lineWidth = 1.5; g.beginPath();
  const sh = clockT * 60; for (let i = 0; i <= w - 4; i++) { const ph = i + sh; let v = 0;
    if (kind === 'pulse') { const k = ph % 46; v = k < 3 ? (k < 1.5 ? 1 : -0.6) : 0; }
    else if (kind === 'doppler') { v = Math.sin(ph * 1.3) * (0.55 + 0.45 * Math.sin(ph * 0.09)); }
    else if (kind === 'jam') { v = Math.sin(ph * 12.9898) * 43758.5453 % 1; }
    const y = mid - v * amp; i ? g.lineTo(x0 + 2 + i, y) : g.moveTo(x0 + 2 + i, y); }
  g.stroke(); g.restore(); }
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
