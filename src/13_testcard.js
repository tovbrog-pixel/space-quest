// ===== FLIGHT TEST CARD =====
// Lives on the flight-test-card branch only; no part of the game. The rows are rewritten for each test flight to cover what is new in that build.
// This set: build AS of 10 December 2026 (voice grammar: verb, adjective, object, number, first page; AR added voice commands on the X press; before that build AN of 9 December 2026: the EW test range, 320 km out, with seven cases on the two RANGE pages; before that build AM: Tov's adds from the AL flight: tooltips, waveform screen, pulsed and Doppler radars with aspect, the SEEN light, a record button on each row, the folder asked for on landing, and EW 4; before that build AL flight records save into a folder picked on the start page; from AK: the first EW slice: EW panel, jammer bands and modes, signature, receiver letters and touch-to-jam, link jamming both ways, emitter intel, the WING tab, and three EW training flights; AJ's rows carried over on the last page since AJ has not flown).
// The card hangs on the right of the cockpit. A row ticks itself when the game sees the thing happen; rows marked TOUCH need the pilot's eye.
// Hold a row for TC_HOLD seconds (point and hold A, or keep a fingertip pressed in) to step it: tick, fault, clear. A ring fills as you hold; a brush past changes nothing. Touch the title to fold the card away. PAGE turns to the other page.
// It hooks the game by wrapping existing functions, so no other source file changes.
const TC = { s: {}, c: {}, hold: null, cid: null, thrT: -99, fn: new Set(), st: new Set(), page: 0, key: '', min: false, quiet: null, raid: null, lt: false, lp: false, coastT: 0, vmax: 0, wasAssist: true, msl0: null, conv: null, park: null,
  // each page: title, rows, and its button [label, what it does, action]. Row: [id, text, 1 if it needs the pilot's eye (TOUCH)]
  // each page: title, rows, its button [label, what it does (text or a function), action], and for an EW training page the flight's id. Row: [id, text, 1 if it needs the pilot's eye (TOUCH)]
  // Build AM: the AL rows that passed on 8 Dec are gone; WING and the frame rows carry on. An EW page's rows stay locked until its flight has started.
  pages: [['VOICE GRAMMAR (AS)', [['vEW', 'EW BY VOICE: JAM, EMCON'], ['vCom', 'COMMS CALL SENT BY VOICE'], ['vList', 'TRACK NEAREST THREAT BY VOICE'], ['vAdj', 'LOCKING, HIGHEST PICK RIGHT SHIP', 1], ['vCard', 'CARD ROW TICKED BY VOICE'],
      ['vConf', 'END, RESTART ASK FOR CONFIRM', 1], ['vDuck', 'INSTRUCTOR WAITS WHILE X HELD', 1], ['vNote', 'OTHER SPEECH STAYS A NOTE'], ['vLag', 'DELAY AFTER LETTING GO OK', 1]], ['VOICE', 'COMMAND LIST', () => vcGuide('voice')]],
    ['NEW IN AM', [['tips', 'TIPS SAY WHAT S, T, L, M DO', 1], ['wave', 'WAVEFORM: PULSED VS DOPPLER', 1], ['rings', 'PLOT RINGS: DASHED, SOLID', 1], ['seen', 'SEEN LIGHT: WHO AND HOW'], ['rowrec', 'RECORD BUTTON TIES A CLIP'],
      ['wing', 'WING TAB: FLIGHTS, LINK AGE', 1], ['res', 'VR 50%: FRAMES, SHARPNESS', 1], ['perf', 'FRAME RATE']], ['THREAT', 'LOCK + MISSILE', () => tcThreat()]],
    ['EW 1: STAY DARK', [['e1go', 'EW 1 STARTS, RAIDERS ON LINK', 1], ['e1heard', 'RADAR ON: THEY HEAR YOU'], ['e1ir', 'THROTTLE UP: SEEN ON INFRARED'], ['e1eo', 'GUNFIRE GIVES YOU AWAY'], ['e1why', 'SPOTTED CALL NAMES WHO SAW YOU', 1], ['e1done', 'WAYPOINT REACHED UNSEEN']], ['START', () => tcEwSub('ew1'), () => ewtStart('ew1')], 'ew1'],
    ['EW 2: JAM THE LOCK', [['e2T', 'S TURNS TO T AS THEY CLOSE'], ['e2deny', 'SPOT T: LOCK HELD OFF'], ['e2burn', 'BURN-THROUGH: LOCK RETURNS'], ['e2barr', 'BARRAGE: WEAKER, ALL BANDS', 1], ['e2msl', 'JAMMED MISSILE GOES WIDE'], ['e2aim', 'THEIR GUNS MISS MORE, JAMMED', 1]], ['START', () => tcEwSub('ew2'), () => ewtStart('ew2')], 'ew2'],
    ['EW 3: LINK JAMMED', [['e3age', 'LINKED TRACKS AGE, THEN DROP'], ['e3grey', 'STALE TRACKS FADE ON PLOT', 1], ['e3U', 'JAMMER SHOWS U ON RECEIVER'], ['e3rdr', 'RADAR ON BRINGS PICTURE BACK'], ['e3their', 'JAM THEIR LINK: SINGLES'],
      ['e3intel', 'KILL JAMMER: INTEL CAPTURED'], ['e3back', 'LINK BACK UP AFTER KILL'], ['e3J', 'RESTART: JAMMER NOW SHOWS J']], ['START', () => tcEwSub('ew3'), () => ewtStart('ew3')], 'ew3'],
    ['EW 4: BEAM AND NOSE', [['e4go', 'EW 4 STARTS, TWO RADARS ON', 1], ['e4nose', 'NOSE-ON: PULSED STAYS SHORT'], ['e4beam', 'BEAM OR SLOW: DOPPLER BLIND'], ['e4a', 'SETUP 1, BUNCHED: UNSEEN'], ['e4b', 'SETUP 2, 90 APART: UNSEEN'], ['e4split', 'JAM THEIR LINK: HEARD ONLY']], ['START', () => tcEwSub('ew4'), () => ewtStart('ew4')], 'ew4'],
    ['RANGE 1-3', [['r1p', 'PULSED BUOY: NOSE-ON RANGE'], ['r1d', 'DOPPLER BUOY: BEAM OR SLOW'], ['r2ir', 'IR BUOY CALLS YOUR HEAT'], ['r2eo', 'EO BUOY CATCHES GUN FLASH'], ['r3deny', 'AGGRESSOR LOCK HELD OFF'], ['r3burn', 'BURN-THROUGH RANGE CALLED'], ['rinert', 'INERT ROUNDS: NO DAMAGE']], ['START', () => tcRngSub('rngA'), () => tcRngGo('rngA')], 'rngA'],
    ['RANGE 4-7', [['r4a', '30 APART: WAYPOINT UNSEEN'], ['r4b', '90 APART: WAYPOINT UNSEEN'], ['r4c', '180 APART: WAYPOINT UNSEEN'], ['r5jam', 'PLATFORM JAMS YOUR LINK'], ['r5back', 'LINK BACK BEYOND 25 KM'], ['r6far', 'SEEKER JAMMED: MISSILE WIDE'], ['r6near', 'CLOSE SHOT BURNS THROUGH', 1], ['r7eng', 'BATTERIES ENGAGE RAIDERS'], ['r7kill', 'RANGE DEFENCE KILLS ONE']], ['START', () => tcRngSub('rngB'), () => tcRngGo('rngB')], 'rngB'],
    ['CARRIED FROM AJ', [['afire', 'TRIGGER FIRES, A PRESSES', 1], ['mslfx', 'MISSILE LAUNCH: SHUDDER, TRAIL', 1], ['chase', 'CHASE: FIND DRONE, GUNS', 1], ['gkill', 'GUN KILL TIME FEELS RIGHT']], ['CHASE', 'TARGET DRONE', () => tcChase()]]] };
// the RANGE pages: START flies the page's next case. Each press moves on to the case after it; case 4 steps its angle each time.
const TC_RNG = { rngA: ['r1', 'r2', 'r3'], rngB: ['r4', 'r4', 'r4', 'r5', 'r6', 'r7'] }, TC_RNGI = { rngA: 0, rngB: 0 };
function tcRngNext(pg) { return TC_RNG[pg][TC_RNGI[pg] % TC_RNG[pg].length]; }
function tcRngSub(pg) { const id = tcRngNext(pg); return 'CASE ' + id.slice(1) + (id === 'r4' ? ', ' + RNG.angs[RNG.angI % 3] + ' DEG' : '') + ' NOW'; }
function tcRngGo(pg) { const id = tcRngNext(pg); TC_RNGI[pg]++; ewtStart(id); }
function tcEwSub(id) { return EWT.id === id ? 'RESTART ' + id.toUpperCase().replace('EW', 'EW ') : id.toUpperCase().replace('EW', 'EW ') + ' NOW'; }
TC.rows = TC.pages.flatMap(p => p[1]);
const TC_PG2 = 664;   /* left edge of NEXT; BACK runs from TC_BTN to just short of it */
function tcTurn(d) { TC.page = (TC.page + d + TC.pages.length) % TC.pages.length; TC.min = false; TC.key = ''; tcDraw(); }
const TC_W = 768, TC_H = 1024, TC_HEAD = 100, TC_ROW = 74, TC_BTN = 562, TC_THR = 376, TC_CX = 676, TC_HOLD = 0.4;   /* TC_CX: left edge of each row's comment button. TC_THR to TC_BTN: the THREAT button */
const tcC = document.createElement('canvas'); tcC.width = TC_W; tcC.height = TC_H; const tcG = tcC.getContext('2d'), tcT = new THREE.CanvasTexture(tcC); tcT.colorSpace = THREE.SRGBColorSpace;
const tcPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.373), new THREE.MeshBasicMaterial({ map: tcT, transparent: true, depthWrite: false, toneMapped: false }));
tcPanel.position.set(0.38, 1.235, -2.5); tcPanel.rotation.set(-0.15, -0.62, 0); tcPanel.scale.setScalar(0.8); tcPanel.renderOrder = 6; cockpit.add(tcPanel);
tcPanel.visible = false;   /* Build BZ (Tov, 15 Dec 2026: "Let's remove the test list"): the card is never shown, ticks nothing in the log and writes no result line. The CHASE drone and THREAT drill it carried are on the TRAIN menu and on voice. */
const _tcLog = log, tcNow = () => performance.now() / 1000;   /* clockT is not yet defined while the card first draws at load */
function tcMark(id, v) { if (TC.s[id] === v || !TC.rows.some(r => r[0] === id)) return;   /* a hook may report a row this card no longer carries */ TC.s[id] = v; }
function tcSet(id) { if (!TC.s[id]) tcMark(id, 1); }
function tcHoldP() { return TC.hold ? clamp((tcNow() - TC.hold.t) / TC_HOLD, 0, 1) : 0; }
// Each frame: the hold survives while a hand stays on the same row with its trigger held or its finger still pressed in. It steps the mark once the ring closes.
function tcHoldStep() { const h = TC.hold; if (!h) return; const on = Object.keys(PT.hover).some(k => PT.hover[k] === h.key && (PT.down[k] || PT.touch[k]));
  if (!on || TC.min || TC.pages[TC.page][1][h.i]?.[0] !== h.id) { TC.hold = null; tcDraw(); return; }
  if (tcHoldP() >= 1) { TC.hold = null; tcMark(h.id, ((TC.s[h.id] || 0) + 1) % 3); } tcDraw(); }
function tcClr() { let m = 1e9; for (const so of SOLIDS) if (so.o.visible) m = Math.min(m, hullSd(so, S.pos)); return m; }
function tcPerf(p) { return p ? p.ms.toFixed(1) + ' ms ' + p.draws + ' d' : '...'; }
function tcDetail(id) { if (id === 'fnrow') return TC.fn.size + '/' + FN.length; if (id === 'tiles') return TC.st.size + '/4'; if (id === 'tabs') return (TC.lt ? 'TAB ' : '') + (TC.lp ? 'PAGE' : '');
  if (id === 'gkill' && TC.gk) return TC.gk + ' S'; if (id === 'perf') return TC.fpsN ? Math.round(TC.fpsSum / TC.fpsN) + ' FPS, ' + TC.miss + ' MISSED' : '...'; if (id === 'brake' && !S.assist) return Math.round(S.vel.length()) + ' M/S'; return ''; }
function tcDraw() { if (!tcPanel.visible) return; const hv = Object.values(PT.hover), hov = hv.map(k => k && /^tc\d/.test(k) ? +k.slice(2) : -1).find(i => i >= 0) ?? -1, hh = hv.includes('tcH'), hp = hv.includes('tcP'), rows = TC.pages[TC.page][1];
  const hc = hv.map(k => k && /^tcC\d/.test(k) ? +k.slice(3) : -1).find(i => i >= 0) ?? -1, key = (tcNow() - TC.thrT < 12) + '' + hv.includes('tcT') + TC.page + rows.map(r => (TC.s[r[0]] || 0) + tcDetail(r[0]) + (TC.c[r[0]] || '')).join('|') + hov + hc + hh + hp + hv.includes('tcB') + TC.min + TC.cid + tcEwStatus(TC.page).join('|') + (VOICE.rec ? 'r' + VOICE.about + ((tcNow() * 2) | 0) % 2 : '') + (TC.hold ? 'h' + TC.hold.i + Math.round(tcHoldP() * 12) : ''); if (key === TC.key) return; TC.key = key;
  const g = tcG, bh = TC.min ? TC_HEAD : TC_H; g.clearRect(0, 0, TC_W, TC_H); g.fillStyle = 'rgba(6,14,20,0.55)'; g.fillRect(0, 0, TC_W, bh); g.strokeStyle = hh ? '#ffffff' : '#6fc8ff'; g.lineWidth = 4; g.strokeRect(2, 2, TC_W - 4, bh - 4);
  const done = TC.rows.filter(r => TC.s[r[0]] === 1).length, bad = TC.rows.filter(r => TC.s[r[0]] === 2).length; g.textAlign = 'left';
  g.fillStyle = '#ffb347'; g.font = '700 34px Oxanium, sans-serif'; g.fillText('TEST ' + done + '/' + TC.rows.length + (bad ? '  ' + bad + ' FLT' : ''), 24, 50);
  { const ht = hv.includes('tcT'), arm = tcNow() - TC.thrT < 12, cx = (TC_THR + TC_BTN - 10) / 2; g.fillStyle = arm ? 'rgba(255,90,74,0.45)' : 'rgba(255,90,74,0.18)'; g.fillRect(TC_THR, 10, TC_BTN - TC_THR - 10, 80); g.strokeStyle = ht ? '#ffffff' : '#ff8a7a'; g.lineWidth = ht ? 5 : 3; g.strokeRect(TC_THR, 10, TC_BTN - TC_THR - 10, 80);
    g.fillStyle = '#ffd0c8'; g.textAlign = 'center'; g.font = '700 28px Oxanium, sans-serif'; const bt = TC.pages[TC.page][2]; g.fillText(bt[0], cx, 46); g.font = '600 17px Exo2, sans-serif'; g.fillText(arm ? 'STAGED' : typeof bt[1] === 'function' ? bt[1]() : bt[1], cx, 74); g.textAlign = 'left'; }
  g.fillStyle = '#8fa2b4'; g.font = '500 24px Exo2, sans-serif'; { let t = TC.min ? 'Touch to open' : TC.pages[TC.page][0]; while (t.length > 4 && g.measureText(t).width > TC_THR - 90) t = t.slice(0, -1); g.fillText(t, 24, 84); }
  // BACK and NEXT (Tov, AY flight 10 Dec 2026: "we need forward and back buttons"). Until build AZ the one PAGE button only went forward, so page 8 to page 7 took eight touches.
  for (const [x0, k, arrow, word] of [[TC_BTN, 'tcB', -1, 'BACK'], [TC_PG2, 'tcP', 1, 'NEXT']]) { const hot = hv.includes(k), w = (TC_W - 12 - TC_BTN - 10) / 2, cx = x0 + w / 2;
    g.fillStyle = hot ? 'rgba(111,200,255,0.32)' : 'rgba(111,200,255,0.15)'; g.fillRect(x0, 10, w, 80); g.strokeStyle = hot ? '#ffffff' : '#6fc8ff'; g.lineWidth = hot ? 5 : 3; g.strokeRect(x0, 10, w, 80);
    g.fillStyle = '#e3eef6'; g.beginPath(); g.moveTo(cx + arrow * 16, 36); g.lineTo(cx - arrow * 12, 20); g.lineTo(cx - arrow * 12, 52); g.closePath(); g.fill();
    g.textAlign = 'center'; g.font = '700 20px Oxanium, sans-serif'; g.fillText(word, cx, 80); }
  g.textAlign = 'right'; g.fillStyle = '#8fd0f5'; g.font = '700 24px Oxanium, sans-serif'; g.fillText((TC.page + 1) + '/' + TC.pages.length, TC_THR - 10, 84); g.textAlign = 'left';   /* page number, at the right end of the title line */
  if (TC.min) { tcT.needsUpdate = true; return; }
  rows.forEach((r, i) => { const y = TC_HEAD + i * TC_ROW, st = TC.s[r[0]] || 0;
    if (i === hov) { g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(8, y, TC_W - 16, TC_ROW); }
    if (TC.hold && TC.hold.i === i) { g.strokeStyle = '#ffb347'; g.lineWidth = 6; g.beginPath(); g.arc(44, y + 36, 30, -Math.PI / 2, -Math.PI / 2 + tcHoldP() * Math.PI * 2); g.stroke(); }   /* the hold ring: the mark steps when it closes */
    g.strokeStyle = st === 1 ? '#5fe08a' : st === 2 ? '#ff5a4a' : '#6f8394'; g.lineWidth = 4; g.strokeRect(24, y + 16, 40, 40);
    if (st === 1) { g.lineWidth = 7; g.beginPath(); g.moveTo(30, y + 37); g.lineTo(42, y + 49); g.lineTo(60, y + 21); g.stroke(); }
    if (st === 2) { g.lineWidth = 7; g.beginPath(); g.moveTo(31, y + 23); g.lineTo(57, y + 49); g.moveTo(57, y + 23); g.lineTo(31, y + 49); g.stroke(); }
    const d = tcDetail(r[0]) || (r[2] && !st ? 'TOUCH' : ''), cm = TC.c[r[0]], two = cm || (d && r[0] === 'perf'); g.fillStyle = st === 1 ? '#bfeccd' : st === 2 ? '#ffb0a6' : '#e3eef6'; g.font = '600 31px Exo2, sans-serif'; g.fillText(r[1], 82, y + (two ? 36 : 47));
    if (cm) { g.fillStyle = '#ffd98a'; g.font = '500 22px Exo2, sans-serif'; let t = cm; while (t.length > 4 && g.measureText(t).width > TC_CX - 96) t = t.slice(0, -2); g.fillText(t === cm ? t : t + '...', 82, y + 64); }   /* your comment, under the row's name */
    { const hot = i === hc, recNow = VOICE.rec && VOICE.about === r[1], blink = ((tcNow() * 2) | 0) % 2; g.fillStyle = recNow ? 'rgba(255,59,48,0.35)' : cm ? 'rgba(255,217,138,0.22)' : 'rgba(111,200,255,0.1)'; g.fillRect(TC_CX, y + 10, 76, 54); g.strokeStyle = hot ? '#ffffff' : recNow ? '#ff3b30' : cm ? '#ffd98a' : '#6fc8ff'; g.lineWidth = hot ? 5 : 3; g.strokeRect(TC_CX, y + 10, 76, 54);
      g.fillStyle = recNow ? (blink ? '#ff3b30' : '#ffffff') : '#ff5a4a'; if (recNow) g.fillRect(TC_CX + 26, y + 25, 24, 24); else { g.beginPath(); g.arc(TC_CX + 38, y + 37, 13, 0, 7); g.fill(); } }   /* record: touch to talk about this row, touch again to stop (build AM; it was a pencil for the keyboard) */
    if (d) { if (r[0] === 'perf') { if (!cm) { g.fillStyle = '#8fd0f5'; g.font = '600 23px Exo2, sans-serif'; g.fillText(d, 82, y + 66); } } else { g.textAlign = 'right'; g.fillStyle = r[2] && !st ? '#ffb347' : '#8fd0f5'; g.font = '700 23px Oxanium, sans-serif'; g.fillText(d, TC_CX - 10, y + (cm ? 34 : 46)); g.textAlign = 'left'; } } });
  { const id = TC.pages[TC.page][3]; if (id) { const st = tcEwStatus(TC.page), y0 = TC_HEAD + rows.length * TC_ROW + 18, ok = st[0] === 'ok', run = st[0] === 'run';
      g.fillStyle = run ? 'rgba(95,224,138,0.14)' : ok ? 'rgba(111,200,255,0.1)' : 'rgba(255,179,71,0.18)'; g.fillRect(16, y0, TC_W - 32, TC_H - y0 - 16); g.strokeStyle = run ? '#5fe08a' : ok ? '#6fc8ff' : '#ffb347'; g.lineWidth = 3; g.strokeRect(16, y0, TC_W - 32, TC_H - y0 - 16);
      g.fillStyle = run ? '#9fe0a0' : ok ? '#cfe6f5' : '#ffb347'; g.font = '700 30px Oxanium, sans-serif'; g.fillText(st[1], 34, y0 + 44);
      g.fillStyle = '#cfe6f5'; g.font = '500 24px Exo2, sans-serif'; const words = EWT_GOAL[tcGoalId(id)].split(' '), lines = ['']; for (const w of words) { const t = (lines[lines.length - 1] + ' ' + w).trim(); if (g.measureText(t).width > TC_W - 80) lines.push(w); else lines[lines.length - 1] = t; }
      lines.forEach((l, k) => { if (y0 + 84 + k * 31 < TC_H - 24) g.fillText(l, 34, y0 + 84 + k * 31); }); } }
  tcT.needsUpdate = true; }
// The status line under an EW page: has its flight started, is it running, and has anyone seen you
function tcPageFlown(id) { return TC_RNG[id] ? TC_RNG[id].some(x => EWT.flown.has(x)) : EWT.flown.has(id); }
function tcGoalId(id) { return TC_RNG[id] ? (EWT.id && TC_RNG[id].includes(EWT.id) ? EWT.id : tcRngNext(id)) : id; }
function tcEwStatus(p) { const id0 = TC.pages[p][3]; if (!id0) return ['', '']; const id = tcGoalId(id0);
  if (TC_RNG[id0] && EWT.id !== id) return ['wait', 'NEXT: CASE ' + id.slice(1) + (id === 'r4' ? ' AT ' + RNG.angs[RNG.angI % 3] + ' DEG' : '') + '. TOUCH START'];
  if (TC_RNG[id0]) { const t = EWT.t | 0; return ['run', 'RANGE CASE ' + id.slice(1) + (id === 'r4' ? ', ' + RNG.ang + ' DEG' : '') + ' ' + ((t / 60) | 0) + ':' + String(t % 60).padStart(2, '0')]; } const n = id.toUpperCase().replace('EW', 'EW ');
  if (EWT.id === id) { const t = EWT.t | 0; return ['run', n + ' RUNNING ' + ((t / 60) | 0) + ':' + String(t % 60).padStart(2, '0') + (EWT.done ? ', DONE' : EWT.spotted ? ', SEEN (' + EWT.spotted + ')' : ', UNSEEN')]; }
  if (!EWT.flown.has(id)) return ['wait', 'NOT STARTED: TOUCH START ABOVE']; return ['ok', n + ' FLOWN. START FLIES IT AGAIN']; }
// THREAT stages both warning-receiver alarms on demand. A raider is brought 1.5 km ahead, nose on, with you as its target: the LOCK warble.
// Four seconds later a dummy missile is fired at you from about 6 km. The klaxon sounds for its six seconds of flight, and it burns out about 2 km short of you. The raider is real and will shoot.
function tcThreat() { const live = () => ENTS.find(x => x.fac === 'mid' && !x.dead && x.kind === 'fighter'); let e = live(); if (!e) { spawnRaid(); e = live(); } if (!e) { say('No raider available to stage'); return; }
  TC.thrT = tcNow(); e.tgt = PLAYER; e.obj.position.copy(S.pos).add(new THREE.Vector3(0, 0, -1500).applyQuaternion(S.q)); e.obj.lookAt(S.pos); e.obj.rotateY(Math.PI); e.obj.updateMatrixWorld(true);
  say('Threat staged: raider locking on. Dummy missile in four seconds'); _tcLog('drill: THREAT staged');
  setTimeout(() => { const from = S.pos.clone().add(new THREE.Vector3(2500, 600, -5400).applyQuaternion(S.q)); launch('smsl', from, S.pos.clone().sub(from).normalize(), new THREE.Vector3(), PLAYER, 'ai'); homers[homers.length - 1].life = 6; _tcLog('drill: dummy missile fired'); }, 4000); TC.key = ''; tcDraw(); }
// CHASE (page 2): a target drone at about your speed (800 m dead ahead until build BE; random spot from BF, see tcChaseSpot) (Tov's note of 7 Dec 2026: practice chasing, closing and shooting
// without the fleet shooting it first). The fleet leaves drones alone and they never shoot back. It weaves, gently at first and harder each minute, and paces you:
// it speeds up when you close inside 700 m and eases off past 1.5 km. From build BC it also flies random manoeuvres (tcDroneJink). Press CHASE again for a fresh drone; a kill logs the gun kill time and pays nothing.
const TCD = { d: null };
function tcDroneOff() { const d = TCD.d; if (!d) return; TCD.d = null; world.remove(d.o); let i = ENTS.indexOf(d.e); if (i >= 0) ENTS.splice(i, 1); i = CONTACTS.indexOf(d.ct); if (i >= 0) CONTACTS.splice(i, 1); if (target === d.ct) target = null; }
// Random start (Tov, 12 Dec 2026: "appear at a random location, not directly in front"): from build BF the drone starts 1.2 to 2.5 km out on a random bearing
// and elevation around you, anywhere outside a 45 deg cone off your nose (so beside, above, below or behind), on a random heading at about your speed.
// It stays your selected target, so the target pointer leads you to it; the caption gives its clock bearing, high or low.
function tcChaseSpot() { const fw = new THREE.Vector3(0, 0, -1), v = new THREE.Vector3(); do { v.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1); } while (v.lengthSq() > 1 || v.lengthSq() < 0.01 || v.clone().normalize().dot(fw) > Math.cos(Math.PI / 4));
  v.normalize(); const rng = 1200 + Math.random() * 1300, clk = ((Math.round(Math.atan2(v.x, -v.z) / (Math.PI / 6)) + 12) % 12) || 12, el = Math.asin(v.y) * 180 / Math.PI;
  return { dir: v.applyQuaternion(S.q), rng, clk, hl: el > 20 ? ' high' : el < -20 ? ' low' : ' level' }; }
function tcChase() { tcDroneOff(); const o = buildOrev(); world.add(o); const sp = clamp(S.vel.length(), 120, 230), at = tcChaseSpot();
  const ct = { name: 'Target drone', he: 'מטרה', cls: 'Target drone, 12 m', obj: o, kind: 'F', emit: 0.35, sweep: 2, r: 7, plan: 'fighter', sq: { code: '0041', call: 'DRONE', type: 'Target drone', fac: 'Israelite' } };
  CONTACTS.push(ct); const e = makeFighter(o, 'mid', { contact: ct, drone: true, st: 'drone' }); ct.ent = e; o.position.copy(S.pos).addScaledVector(at.dir, at.rng);
  o.quaternion.setFromEuler(new THREE.Euler((Math.random() - 0.5) * Math.PI, Math.random() * Math.PI * 2, (Math.random() - 0.5) * Math.PI, 'YXZ')); o.updateMatrixWorld(true);
  e.vel.set(0, 0, -1).applyQuaternion(o.quaternion).multiplyScalar(sp);
  TCD.d = { o, ct, e, t: 0, sp }; target = ct; TC.thrT = tcNow(); const km = (at.rng / 1000).toFixed(1);
  say('Target drone ' + km + ' km, ' + at.clk + " o'clock" + at.hl + '. Find it. Guns.'); _tcLog('drill: CHASE staged, target drone ' + Math.round(at.rng) + ' m at ' + at.clk + " o'clock" + at.hl + ', ' + Math.round(sp) + ' m/s'); TC.key = ''; tcDraw(); }
// Random manoeuvres (Tov's BA flight, 11 Dec 2026): every 2 to 5 s the drone picks a break, jink, climb, dive, roll, burst or brake at random, 1.2 to 3 s long,
// turning at 20 to 40 deg/s at first and up to 60 deg/s after two minutes. The log counts them when the drone goes down.
const TCD_MOVES = ['break', 'jink', 'climb', 'dive', 'roll', 'burst', 'brake'];
function tcDroneJink(d, dt, A) { if (d.t < (d.next ?? 2.5)) return; const r = (a, b) => a + Math.random() * (b - a), sg = () => Math.random() < 0.5 ? -1 : 1, k = TCD_MOVES[Math.floor(Math.random() * TCD_MOVES.length)];
  const w = (0.35 + Math.min(0.7, d.t / 170)) * r(1, 1.15), dur = k === 'jink' ? r(1.2, 1.8) : r(1.6, 3);
  const m = { k, t0: d.t, end: d.t + dur, yaw: 0, pitch: 0, roll: 0, dv: 0 };
  if (k === 'break') { m.yaw = sg() * w; m.pitch = r(-0.3, 0.3) * w; } else if (k === 'jink') { m.yaw = sg() * w * 1.2; m.pitch = sg() * w * 0.8; }
  else if (k === 'climb') m.pitch = w; else if (k === 'dive') m.pitch = -w; else if (k === 'roll') { m.roll = sg() * 2.5; m.yaw = sg() * w * 0.4; }
  else if (k === 'burst') m.dv = 70; else m.dv = -60;
  d.m = m; d.n = (d.n || 0) + 1; d.next = m.end + r(1, 2.5) * (1.3 - Math.min(0.5, A)); }
function tcDroneStep(dt) { const d = TCD.d; if (!d) return; if (d.e.dead) { _tcLog('drill: CHASE drone down after ' + d.t.toFixed(1) + ' s, ' + (d.n || 0) + ' random manoeuvres'); TCD.d = null; return; }
  d.t += dt; const A = 0.25 + Math.min(0.6, d.t / 100), dist = d.o.position.distanceTo(S.pos), want = clamp(S.vel.length() + (dist < 700 ? 30 : dist > 1500 ? -40 : 0), 100, 300);
  tcDroneJink(d, dt, A); const m = d.m, on = m && d.t < m.end ? Math.sin(Math.PI * (d.t - m.t0) / (m.end - m.t0)) : 0;   /* each manoeuvre eases in and out */
  d.sp += clamp(want + (on ? m.dv * on : 0) - d.sp, -dt * 40, dt * 40); d.o.rotateY((A * 0.5 * Math.sin(d.t * Math.PI / 3) + (on ? m.yaw * on : 0)) * dt); d.o.rotateX((A * 0.3 * Math.sin(d.t * Math.PI / 4.5) + (on ? m.pitch * on : 0)) * dt);
  if (on) d.o.rotateZ(m.roll * on * dt); d.o.updateMatrixWorld(true);
  d.e.vel.set(0, 0, -1).applyQuaternion(d.o.quaternion).multiplyScalar(d.sp); d.o.position.addScaledVector(d.e.vel, dt); }
// ----- hooks: each wraps a game function, calls it unchanged, and notes what happened -----
{ const f = vcRun, row = { EW: 'vEW', COMMS: 'vCom', LIST: 'vList', DISPLAYS: 'vDisp', CARD: 'vCard' }; vcRun = function (alts, why) { const m = f(alts, why); if (m && row[m.g] && why !== 'test') tcMark(row[m.g], 1); return m; }; }
{ const f = vcClipSay; vcClipSay = function (id) { const o = VC.out[id]; f(id); if (o === 'note' && VC.heard) tcMark('vNote', 1); }; }
{ const f = ptTargets; ptTargets = function () { const L = f(); if (tcPanel.visible) L.push(tcPanel); return L; }; }
{ const f = ptWhat; ptWhat = function (hit) { const m = hit.object, u = hit.uv;
    if (m === tcPanel) { if (!u) return null; const rows = TC.pages[TC.page][1], i = Math.floor(((1 - u.y) * TC_H - TC_HEAD) / TC_ROW);
      if (i < 0 && u.x * TC_W >= TC_THR && u.x * TC_W < TC_BTN - 10) return { key: 'tcT', enter: tcDraw, act: () => { TC.pages[TC.page][2][2](); TC.thrT = tcNow(); TC.key = ''; tcDraw(); } };
      if (i < 0) return u.x * TC_W >= TC_BTN ? (u.x * TC_W >= TC_PG2 - 5 ? { key: 'tcP', enter: tcDraw, act: () => tcTurn(1) } : { key: 'tcB', enter: tcDraw, act: () => tcTurn(-1) }) : { key: 'tcH', enter: tcDraw, act: () => { TC.min = !TC.min; tcDraw(); } };
      if (TC.min || i >= rows.length) return null;
      if (u.x * TC_W >= TC_CX - 6) return { key: 'tcC' + i, enter: tcDraw, act: () => { const r = rows[i]; if (VOICE.rec) { const same = VOICE.about === r[1]; voiceStop(); if (same) { TC.key = ''; tcDraw(); return; } }
        if (VOICE.rec) { setTimeout(() => voiceStart(r[1], true), 300); } else voiceStart(r[1], true); if (VOICE.rec || VOICE.on) say('Recording on ' + r[1].toLowerCase() + '. Touch the button again to stop'); TC.key = ''; tcDraw(); } };   /* record: a voice note tied to this row */
      const ew = TC.pages[TC.page][3]; if (ew && !tcPageFlown(ew)) return { key: 'tc' + i, enter: tcDraw, act: () => say('Start ' + (TC_RNG[ew] ? 'a range case' : ew.toUpperCase().replace('EW', 'EW ')) + ' first: touch START at the top of the card') };   /* an EW page's rows wait for its flight */
      return { key: 'tc' + i, enter: tcDraw, act: () => { TC.hold = { i, id: rows[i][0], key: 'tc' + i, t: tcNow() }; tcDraw(); } }; }   /* pressing starts the hold; tcHoldStep finishes it */
    const w = f(hit); if (!w || w.tc) return w; const finger = hit.z !== undefined && hit.distance === undefined, act = w.act, k = w.key; w.tc = true;
    w.act = function () { if (k === 'rwr') { tcSet('mute'); tcSet('rwrmute'); } if (/^ew[MB]/.test(k)) tcSet('ewbtn'); if (k.startsWith('plot')) tcSet('plot');
      if (finger) { if (w.row) tcSet('row'); if (k.startsWith('listT')) TC.lt = true; if (k.startsWith('listP')) TC.lp = true; if (TC.lt && TC.lp) tcSet('tabs');
        if (w.fn != null) { TC.fn.add(w.fn); if (TC.fn.size >= FN.length) tcSet('fnrow'); } if (k.startsWith('stat')) { TC.st.add(k); if (TC.st.size >= 4) tcSet('tiles'); } }
      return act.apply(this, arguments); }; return w; }; }
{ const f = pointHand; pointHand = function () { const r = f.apply(this, arguments); tcHoldStep(); return r; }; }   /* runs the hold ring every frame, paused or not */
{ const f = shoot; shoot = function (kind, p, dir, baseVel, owner) { if (owner === 'player') tcSet('guns'); return f.apply(this, arguments); }; }
{ const f = kbSave; kbSave = function () { if (KB.on) { const t = KB.text.trim(); if (TC.cid) { if (t) TC.c[TC.cid] = t; else delete TC.c[TC.cid]; TC.key = ''; } else if (t) tcSet('note'); } return f.apply(this, arguments); }; }   /* SAVE, or the X with unsaved text: a row comment shows on its row; a plain note ticks NOTE */
{ const f = kbClose; kbClose = function (save) { const r = f.apply(this, arguments); TC.cid = null; TC.key = ''; return r; }; }
{ const f = toggleMatch; toggleMatch = function () { const r = f.apply(this, arguments); if (S.match && S.vel.length() < 15 && tcClr() < 120) TC.park = { t: clockT, sh: S.shield, ar: S.armor }; return r; }; }
{ const f = updateTutor; updateTutor = function (dt) { guard('tutor', f, dt); tcUpdate(dt); }; }
log = function (m) { _tcLog(m); { const v = /^VOICE (\d+) on (.+): [\d.]+ s/.exec(m), r = v && TC.rows.find(x => x[1] === v[2]); if (r) { TC.c[r[0]] = ((TC.c[r[0]] || '') + ' VOICE ' + v[1]).trim(); TC.key = ''; tcSet('rowrec'); } } if (/^flight record saved to folder/.test(m)) tcSet('recdir'); if (/^ground crew done/.test(m)) tcSet('crew'); if (/^missile (hit|missed)/.test(m)) tcSet('mslres');
  { const f = /, VR, .* at (\d+) per s, (\d+) gaps over/.exec(m); if (f) { TC.fpsSum = (TC.fpsSum || 0) + +f[1]; TC.fpsN = (TC.fpsN || 0) + 1; TC.miss = (TC.miss || 0) + +f[2]; } }   /* FRAME RATE row: mean frames a second in the headset and the gaps over 25 ms */ { const k = /^gun kill: .* in ([\d.]+) s from first hit/.exec(m); if (k) { TC.gk = k[1]; tcSet('gkill'); } } const p = /^frame ([\d.]+) ms cpu, (\d+) draws/.exec(m); if (p && (/, VR/.test(m) || Q.has('debug'))) { const k = raid.active ? 'raid' : 'quiet', ms = +p[1];
    if (!TC[k] || ms > TC[k].ms) TC[k] = { ms, draws: +p[2] }; if (TC.quiet && TC.raid) tcSet('perf'); }
  if (m === 'session ended' && tcPanel.visible) _tcLog('test card result: ' + TC.rows.map(r => r[1] + ' = ' + ['open', 'ok', 'FAULT'][TC.s[r[0]] || 0]).join('; ') + '; quiet ' + tcPerf(TC.quiet) + '; raid ' + tcPerf(TC.raid) + (Object.keys(TC.c).length ? '; COMMENTS: ' + TC.rows.filter(r => TC.c[r[0]]).map(r => r[1] + ' = "' + TC.c[r[0]] + '"').join('; ') : '')); };
const _tcn = new THREE.Vector3();
function tcUpdate(dt) { const v = S.vel.length(); tcHoldStep(); tcDroneStep(dt);
  if (EW.sig.ir > 0.7) TC.irHi = true; if (TC.irHi && EW.sig.ir < 0.35) tcSet('sigbar'); if (EWT.id === 'ew3' && (EW.em || []).some(m => m.letter === 'J')) tcSet('e3J');
  if (VOICE.clips.some(c => c.name.startsWith('voice'))) tcSet('voice'); if (SNAP.n) tcSet('snap');
  if (raid.active && LISTV.auto && LISTV.tab === 1) tcSet('raid'); if (RWR.lvl >= 2) tcSet('lock');
  if (!S.assist) { TC.vmax = Math.max(TC.vmax, v); if (v > 50 && _tcn.set(0, 0, -1).applyQuaternion(S.q).angleTo(S.vel) > 1.05) { TC.coastT += dt; if (TC.coastT > 2) tcSet('coast'); } if (TC.vmax > 150 && v < 20) tcSet('brake'); } else TC.vmax = 0;
  if (!TC.wasAssist && S.assist && S.match) tcSet('back'); TC.wasAssist = S.assist;
  if (TC.msl0 != null && S.msl < TC.msl0) tcSet('msl'); TC.msl0 = S.msl;
  if (S.conv) TC.conv = target; else if (TC.conv && TC.conv === target && S.match && S.followD < 150) tcSet('conv'); if (!S.match) TC.conv = null;
  if (TC.park) { const p = TC.park; if (S.armor < p.ar - 0.001 || S.shield < p.sh - 0.02) { tcMark('park', 2); TC.park = null; } else if (clockT - p.t > 12 && tcClr() > 200) { tcSet('park'); TC.park = null; } else if (clockT - p.t > 60 || !S.match) TC.park = null; }
  tcDraw(); }
// EW hooks (11_xew.js, 11_xew_train.js): each note the game makes ticks its row
{ const f = ewNote; ewNote = function (k, d) { f(k, d); const ew1 = EWT.id === 'ew1';
    if (k === 'seen') tcSet('seen');
    { const r = { 'r1-pulse': 'r1p', 'r1-doppler': 'r1d', 'r2-ir': 'r2ir', 'r2-eo': 'r2eo', 'r3-deny': 'r3deny', 'r3-burn': 'r3burn', 'r-inert': 'rinert', 'r4-30': 'r4a', 'r4-90': 'r4b', 'r4-180': 'r4c', 'r5-jam': 'r5jam', 'r5-back': 'r5back', 'r7-eng': 'r7eng', 'r7-kill': 'r7kill' }[k]; if (r) tcSet(r); }
    if (k === 'seeker' && EWT.id === 'r6') tcSet('r6far');
    const m = { 'start-ew4': 'e4go', 'ew4-done1': 'e4a', 'ew4-done2': 'e4b', 'ew4-split': 'e4split', 'ew4-beam': 'e4beam', 'ew4-nose': 'e4nose', 'start-ew1': 'e1go', 'ew1-done': 'e1done', 'ew2-T': 'e2T', 'ew2-denied': 'e2deny', 'ew2-burn': 'e2burn', 'ew3-age': 'e3age', 'ew3-U': 'e3U', 'ew3-radar': 'e3rdr', 'ew3-their': 'e3their', rwrtouch: 'rwrjam' }[k];
    if (m) tcSet(m); if (ew1 && (k === 'heard' || k === 'spotted-FIX')) tcSet('e1heard'); if (ew1 && k === 'spotted-IR') tcSet('e1ir'); if (ew1 && k === 'spotted-EO') tcSet('e1eo');
    if (k === 'seeker' && EWT.id === 'ew2') tcSet('e2msl'); if (k === 'intel' && d === EW_TYPES.mjam) { tcSet('e3intel'); TC.intelT = clockT; } if (k === 'link-up' && TC.intelT && EWT.id === 'ew3') tcSet('e3back'); }; }
tcDraw();
if (Q.has('debug')) window.__tc = { TC, PT, step: () => tcHoldStep(), log: () => LOG.slice(), R: RWR, hm: () => homers.map(h => [h.kind, +h.life.toFixed(1), h.owner, Math.round(h.p.distanceTo(S.pos))]), hit: (name, x, y, ray) => { const m = { list: listPanel, fn: fnPanel, stat: SCR.stat.m, nav: SCR.nav.m, tc: tcPanel, plot: SCR.scope.m, rwr: rwrM, kb: kbPanel }[name], w = ptWhat(ray ? { object: m, uv: { x, y }, distance: 1 } : { object: m, uv: { x, y }, z: 0 }); if (w) w.act(); return w ? w.key : null; },
  tick: dt => tcUpdate(dt), type: str => { for (const ch of str.toUpperCase()) kbPress(ch === ' ' ? { id: 'SPACE', cmd: 'SPACE' } : { id: ch, ch }); return KB.text; }, log: m => log(m), state: () => ({ s: { ...TC.s }, fn: TC.fn.size, st: TC.st.size, page: TC.page, quiet: TC.quiet, raid: TC.raid }) };
