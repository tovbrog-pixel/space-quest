// ===== VOICE COMMANDS (build AR, 10 Dec 2026) =====
// Tov asked for voice options on every cockpit action except weapons fire and flight controls; intercept, cruise and flight assist stay off voice too (10 Dec 2026).
// The same X press that records a voice note also listens for a command. Hold X, speak, let go. If the words match a command, the game does it and logs it;
// otherwise the clip stays a voice note, as before. Recognition is the browser's own (Web Speech API): on-device where the browser has a local model,
// otherwise the browser's online service (Edge: Microsoft, Chrome: Google). It hears the microphone picked for voice notes, so voice notes must be on.
// While X is held the instructor and the radio wait, so the microphone hears only the pilot. Commands that end or restart the flight ask "say confirm" first.
// Every action calls the same function the touch control calls, so the log and the test card read the same whichever way it was done.
var VC = { on: true, held: false, rec: null, id: 0, segs: [], done: true, timer: null, local: false, net: 0, err: '', arm: null, armT: 0, out: {}, waitClip: 0, row: null };
const VC_SR = window.SpeechRecognition || window.webkitSpeechRecognition || null;
const VC_NUM = { zero: 0, oh: 0, one: 1, won: 1, two: 2, to: 2, too: 2, three: 3, four: 4, for: 4, five: 5, six: 6, seven: 7, eight: 8, ate: 8, nine: 9, ten: 10, twenty: 20, forty: 40, fourty: 40 };
const VC_NUMCTX = /^(row|range|ew|page|radar range)$/;
// spoken words to the form the patterns below expect; numbers become digits only after a word that takes a number, so "go to" stays words
function vcNorm(t) { let s = (' ' + String(t).toLowerCase() + ' ').replace(/[.,!?;:"']/g, ' ').replace(/-/g, ' ')
    .replace(/\b(e ?w|e\.w\.|eew|ee double you)\b/g, 'ew').replace(/\b(m ?con|em ?con|emcon|m com|em com|emcom|income|in con)\b/g, 'emcon')
    .replace(/\b(garage|bar rage|barrage|barrel)\b/g, 'barrage').replace(/\b(re ?cent(er|re)|recenter|recentre|re center)\b/g, 'recentre')
    .replace(/\b(comes|coms|calms|com)\b/g, 'comms').replace(/\b(seeker|seekers|sika|seeka)\b/g, 'seeker').replace(/\b(jammed|jamb|gem|jan)\b/g, 'jam')
    .replace(/\b(minimise|minimize|minimised|minimized)\b/g, 'minimise').replace(/\b(kilometers|kilometres|km|k|clicks|klicks)\b/g, '')
    .replace(/^\s*(uh|um|er|ok|okay|please|shofar|computer|so)\s+/, ' ').replace(/\s+please\s*$/, ' ').replace(/\s+/g, ' ').trim();
  const w = s.split(' '); for (let i = 1; i < w.length; i++) { const prev = w[i - 1] === 'range' && w[i - 2] === 'radar' ? 'radar range' : w[i - 1]; if (VC_NUMCTX.test(prev) && w[i] in VC_NUM) w[i] = String(VC_NUM[w[i]]); }
  return w.join(' ').replace(/\bew (\d)/g, 'ew $1'); }
function vcLev(a, b) { const m = a.length, n = b.length; if (!m || !n) return m + n; let p = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) { const q = [i]; for (let j = 1; j <= n; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } return p[n]; }
function vcNear(a, b) { return vcLev(a, b) <= Math.max(1, Math.floor(b.length * 0.2)); }
// ----- what each command does -----
const VC_BAND = { search: 'S', track: 'T', link: 'L', seeker: 'M' };
function vcTarget(c, how) { if (!c) { say('No ' + how + ' on the list'); return; } listSelect(c, true); }
function vcNearest(grp) { const rows = tracks().filter(r => r.grp === grp && r.c.plan !== 'gate').sort((a, b) => a.rng - b.rng); return rows[0] ? rows[0].c : null; }
function vcByName(name) { let best = null, bd = 1e9; for (const r of tracks()) { const n = known(r.c).name.toLowerCase(); if (!n) continue; const d = vcLev(name, n); if (d < bd) { bd = d; best = r.c; } }
  return best && bd <= Math.max(2, Math.floor(name.length * 0.35)) ? best : null; }
function vcRowOf(n) { const rows = TC.pages[TC.page][1], r = rows[n - 1]; if (!r) { say('No row ' + n + ' on this card page'); return null; }
  const ew = TC.pages[TC.page][3]; if (ew && !tcPageFlown(ew)) { say('Start ' + (TC_RNG[ew] ? 'a range case' : ew.toUpperCase().replace('EW', 'EW ')) + ' first: say start, or touch START on the card'); return null; } return r; }
function vcArm(what, text) { VC.arm = what; VC.armT = performance.now(); say(text + ': say confirm, or cancel'); }
function vcConfirm() { const a = VC.arm; VC.arm = null; if (!a || performance.now() - VC.armT > 8000) { say('Nothing to confirm'); return; }
  if (a === 'end') { FREC.endArm = performance.now() / 1000; endFlight(); } else if (a === 'restart') { openComm(false); reset(); say('Restarted'); } }
function vcClose() { if (TRN.open) { TRN.brief = null; trnToggle(false); } else if (KB.on) kbClose(true); else if (comm.open) openComm(false); else if (guideOn) toggleGuide(false); else say('Nothing open to close'); }
function vcNote(text) { if (!KB.on) kbOpen(); KB.text = text.toUpperCase().slice(0, 140); KB.dirty = true; KB.fresh = false; kbSave(); }
function vcGuide(page) { VCG.page = page; if (guideOn) drawGuide(); else toggleGuide(true); if (!renderer.xr.isPresenting && page === 'voice') say('Voice command list: in the headset GUIDE card'); }
function vcRadar(km) { const i = RSTEPS.indexOf(km * 1000); if (i < 0) { say('Radar ranges: 2, 5, 10, 20 or 40'); return; } radarZ.mode = 'fixed'; radarZ.i = i; say('Radar range: ' + km + ' km'); }
function vcRear(m) { if (!m) { stepRearCam(); return; } if (m === 'on' || m === 'off' || m === 'auto') { rearCam.mode = m; say('Rear camera: ' + m.toUpperCase()); } }
// [group, help text, pattern, action(match)]. Patterns run on the normalised words and must match the whole of what was said.
const VC_CMDS = [
  ['EW', 'jammer off', /^(jammer|jam|jamming|jammers) off$/, () => ewSet('off', null, 'voice')],
  ['EW', 'spot jam', /^(spot|spot jam|jam spot|jammer on|jammer spot|spot jammer)$/, () => ewSet('spot', null, 'voice')],
  ['EW', 'barrage', /^(jam )?barrage( jam| jammer)?$|^jammer barrage$/, () => ewSet('barrage', null, 'voice')],
  ['EW', 'jam search / track / link / seeker', /^(jam|spot|spot jam|jammer) (search|track|link|seeker)$/, m => ewSet('spot', VC_BAND[m[2]], 'voice')],
  ['EW', 'emcon on / off', /^emcon (on|off)$/, m => { if (S.emcon !== (m[1] === 'on')) toggleEmcon(); else say('Emissions control already ' + (S.emcon ? 'passive' : 'active')); }],
  ['EW', 'radar on / off', /^radar (on|off)$/, m => { if (S.emcon !== (m[1] === 'off')) toggleEmcon(); else say('Radar already ' + m[1]); }],
  ['EW', 'mute warning', /^(mute|mute warning|mute the warning|mute rwr|silence|silence warning)$/, () => rwrMute()],
  ['COMMS', 'comms', /^(comms|open comms|radio|comms panel)$/, () => openComm(!comm.open)],
  ['COMMS', 'close comms', /^close comms$/, () => openComm(false)],
  ['COMMS', '(any option the comms panel shows)', null, null],
  ['LIST', 'target / track nearest hostile (or threat)', /^((target|track|select) )?(the )?nearest (hostile|bandit|enemy|raider|threat)$/, () => vcTarget(vcNearest(1), 'hostile')],
  ['LIST', 'target nearest friendly', /^((target|track|select) )?(the )?nearest (friendly|friend)$/, () => vcTarget(vcNearest(2), 'friendly')],
  ['LIST', 'next friendly', /^next friendly$/, () => nextFriendly()],
  ['LIST', 'drop target', /^(drop|clear|cancel) target$/, () => { if (!target) { say('No target'); return; } target = null; sound.cue('radar'); say('Target cleared'); drawList(); }],
  ['LIST', 'track row 1 to 7', /^(track|target|select) row (\d)$/, m => { if (LISTV.tab === 4) { say('Show a list group first: the WING tab has no rows to track'); return; } vcTarget(LIST_ROWS[+m[2] - 1], 'row ' + m[2]); }],
  ['LIST', 'show all / hostile / friendly / unknown / wing', /^(show|list) (all|hostiles?|threats?|friendly|friendlies|unknowns?|wing)$/, m => listAct({ tab: { all: 0, hostile: 1, hostiles: 1, threat: 1, threats: 1, friendly: 2, friendlies: 2, unknown: 3, unknowns: 3, wing: 4 }[m[2]] })],
  ['LIST', 'next page / previous page', /^(next|previous|last|prev) page$/, m => listAct({ page: m[1] === 'next' ? 1 : -1 })],
  ['LIST', 'traffic list (next group)', /^(traffic list|next group)$/, () => toggleList()],
  ['DISPLAYS', 'radar range 2 / 5 / 10 / 20 / 40', /^(radar )?range (\d+)$/, m => vcRadar(+m[2])],
  ['DISPLAYS', 'radar auto', /^(radar|range|radar range) auto$/, () => { radarZ.mode = 'auto'; radarZ.i = 3; say('Radar range: AUTO'); }],
  ['DISPLAYS', 'rear camera (on / off / auto)', /^rear (camera|cam|view)( on| off| auto)?$/, m => vcRear(m[2] && m[2].trim())],
  ['DISPLAYS', 'captions (on / off)', /^captions?( on| off)?$/, m => { const want = m[1] ? m[1].trim() === 'on' : !capsOn; if (want !== capsOn) toggleCaps(); }],
  ['DISPLAYS', 'guide / close guide', /^(guide|controls|show guide|open guide)$/, () => vcGuide('controls')],
  ['DISPLAYS', '', /^(close|hide) guide$/, () => toggleGuide(false)],
  ['DISPLAYS', 'what can I say', /^(what can i say|voice commands|voice help|commands|help)$/, () => vcGuide('voice')],
  ['DISPLAYS', 'skip (tutor step)', /^skip( step| that)?$/, () => { if (!TUT.on) say('No tutor step to skip'); tutSkip(); }],
  ['TRAINING', 'training', /^(training|train|training menu)$/, () => trnToggle(true)],
  ['TRAINING', 'train EW 1 to 4 / train range 1 to 7', /^(train|training|brief) (ew|range) ?(\d)$/, m => { const id = (m[2] === 'ew' ? 'ew' : 'r') + m[3]; if (!ewtName(id)) { say('No training flight ' + m[2].toUpperCase() + ' ' + m[3]); return; } TRN.brief = null; trnToggle(true); trnAct(id); }],
  ['TRAINING', 'fly / back (on the brief)', /^(fly|go|fly it)$|^(back|go back)$/, m => { if (!TRN.open || !TRN.brief) { say('No brief open'); return; } const id = TRN.brief; TRN.brief = null; if (m[2]) { TRN.key = ''; trnDraw(); return; } trnToggle(false); log('training picked in the cockpit: ' + id); ewtStart(id); }],
  ['TRAINING', 'instructor on / off', /^instructor (on|off)$/, m => { if (INS.on !== (m[1] === 'on')) trnAct('ins'); else say('EW instructor already ' + m[1]); }],
  ['TRAINING', 'end training', /^(end|stop) training$/, () => trnAct('end')],
  ['TRAINING', 'close (whatever is open)', /^(close|close menu|close training|close it)$/, () => vcClose()],
  ['CARD', 'start (the card\'s START)', /^(start|start card|start case|start ew)$/, () => { const b = TC.pages[TC.page][2]; if (!b || typeof b[2] !== 'function') { say('This card page has no START'); return; } b[2](); TC.thrT = tcNow(); TC.key = ''; tcDraw(); }],
  ['CARD', 'card page', /^(card page|next card|card next page|next card page)$/, () => { TC.page = (TC.page + 1) % TC.pages.length; TC.min = false; TC.key = ''; tcDraw(); say('Card page ' + (TC.page + 1)); }],
  ['CARD', 'minimise card / show card', /^(minimise|hide|show|open) (the )?card$/, m => { TC.min = m[1] === 'minimise' || m[1] === 'hide'; TC.key = ''; tcDraw(); }],
  ['CARD', 'row 4 tick / fault / clear', /^row (\d) (done|tick|ticked|check|checked|ok|good|pass|passed|fault|faulty|failed|fail|clear|cleared)$/, m => { const r = vcRowOf(+m[1]); if (!r) return;
      const v = /fault|fail/.test(m[2]) ? 2 : /clear/.test(m[2]) ? 0 : 1; tcMark(r[0], v); TC.key = ''; tcDraw(); say('Row ' + m[1] + ' ' + ['cleared', 'ticked', 'fault'][v]); }],
  ['CARD', 'record row 4 (X ends it)', /^record row (\d)$/, m => { const r = vcRowOf(+m[1]); if (r) VC.row = r[1]; }],
  ['RECORDS', 'snapshot', /^(snapshot|snap|take snapshot|take a snapshot|picture|take a picture)$/, () => { snapHold(true); setTimeout(() => snapHold(false), 700); }],
  ['RECORDS', 'note (then your words)', /^(take )?(a )?note (.+)$/, m => vcNote(m[3])],
  ['RECORDS', 'keyboard', /^(keyboard|open keyboard|note pad|notepad)$/, () => noteToggle()],
  ['RECORDS', 'end flight (then confirm)', /^end (the )?flight$/, () => vcArm('end', 'End the flight and save the record')],
  ['SEAT', 'recentre seat', /^recentre( seat| me| view)?$|^cent(er|re) seat$/, () => { recenter(); say('Seat recentred'); }],
  ['SEAT', 'restart (then confirm)', /^restart( flight)?$/, () => vcArm('restart', 'Restart')],
  ['SEAT', 'confirm / cancel', /^(confirm|confirmed|affirm|affirmative)$/, () => vcConfirm()],
  ['SEAT', '', /^(cancel|negative|abort|never mind)$/, () => { if (VC.arm) { VC.arm = null; say('Cancelled'); } else say('Nothing to cancel'); }]];
// One phrase per command for on-device biasing, and the fixed phrases a near miss can snap to.
const VC_FIXED = ['jammer off', 'spot jam', 'barrage', 'jam search', 'jam track', 'jam link', 'jam seeker', 'emcon on', 'emcon off', 'radar on', 'radar off', 'mute warning', 'comms', 'close comms',
  'target nearest hostile', 'target nearest friendly', 'next friendly', 'drop target', 'show all', 'show hostile', 'show friendly', 'show unknown', 'show wing', 'next page', 'previous page', 'traffic list',
  'radar auto', 'rear camera', 'rear camera off', 'captions', 'guide', 'close guide', 'what can i say', 'skip', 'training', 'fly', 'back', 'instructor on', 'instructor off', 'end training', 'close',
  'start', 'card page', 'minimise card', 'show card', 'snapshot', 'keyboard', 'end flight', 'recentre seat', 'restart', 'confirm', 'cancel'];
// Try every alternative the recogniser offered, best first: an exact pattern, then a comms option, then a near miss on a fixed phrase.
function vcMatch(alts) {
  const opts = commOptions().list.map((o, i) => [o.label.toLowerCase().replace(/[.,]/g, ''), i]);
  for (const raw of alts) { const t = vcNorm(raw); if (!t) continue;
    for (const c of VC_CMDS) { if (!c[2]) continue; const m = t.match(c[2]); if (m) return { t, g: c[0], label: c[1] || t, run: () => c[3](m) }; }
    for (const [lab, i] of opts) if (t === lab || vcNear(t, lab) || t === 'send ' + lab) return { t, g: 'COMMS', label: lab, run: () => { comm.opts = commOptions(); commSend(i); say('Sent: ' + comm.opts.list[i].label); } }; }
  for (const raw of alts) { const t = vcNorm(raw); if (!t || t.length < 4) continue;
    for (const f of VC_FIXED) if (vcNear(t, f)) return vcMatch([f]) && { ...vcMatch([f]), t }; }
  const t0 = vcNorm(alts[0] || ''), nm = t0.match(/^(target|track) (.+)$/); if (nm) { const c = vcByName(nm[2]); if (c) return { t: t0, g: 'LIST', label: 'target ' + known(c).name, run: () => listSelect(c, true) }; }
  return null; }
function vcRun(alts, why) { const m = vcMatch(alts); if (!m) return null; const was = msg; VC.lastCmd = m.label;
  try { m.run(); } catch (e) { log('VOICE CMD error on "' + m.t + '": ' + e.message); say('Voice command failed: ' + m.label); return m; }
  log('VOICE CMD: "' + alts[0] + '" -> ' + m.label + (why ? ' (' + why + ')' : '')); sound.cue('vcok'); if (msg === was) say('Voice: ' + m.t); return m; }
// ----- listening on the X press -----
function vcBegin(id) { if (!VC.on || !VC_SR || !VOICE.stream) return; vcHold(true);
  const r = new VC_SR(); VC.rec = r; VC.id = id; VC.segs = []; VC.done = false; VC.err = ''; VC.out[id] = 'wait';
  r.lang = 'en-US'; r.continuous = true; r.interimResults = false; r.maxAlternatives = 5;
  if (VC.local) { try { r.processLocally = true; } catch (e) {} try { if ('phrases' in r && window.SpeechRecognitionPhrase) r.phrases = VC_FIXED.map(p => new SpeechRecognitionPhrase(p, 3)); } catch (e) {} }
  r.onresult = e => { for (let i = e.resultIndex; i < e.results.length; i++) { const res = e.results[i]; if (!res.isFinal) continue; const a = []; for (let j = 0; j < res.length; j++) a.push(res[j].transcript.trim()); VC.segs.push(a); } };
  r.onerror = e => { VC.err = e.error; if (e.error !== 'no-speech' && e.error !== 'aborted') log('voice commands: recogniser error ' + e.error + (VC.local ? ' (on-device)' : ' (online)'));
    if (e.error === 'network' && VC.net++ < 2) say('Voice commands: the speech service did not answer. The clip is kept as a voice note.'); if (e.error === 'not-allowed') say('Voice commands: microphone not allowed for speech'); };
  r.onend = () => vcFinish(r);
  const tr = VOICE.stream.getAudioTracks()[0]; try { r.start(tr); } catch (e) { try { r.start(); } catch (e2) { log('voice commands: could not start the recogniser: ' + e2.message); VC.rec = null; VC.done = true; VC.out[id] = 'note'; vcHold(false); } } }
function vcEnd() { if (!VC.held) return; vcHold(false); const r = VC.rec; if (!r) return; try { r.stop(); } catch (e) {} clearTimeout(VC.timer); VC.timer = setTimeout(() => { if (VC.rec === r && !VC.done) { log('voice commands: no answer from the recogniser in 6 s'); try { r.abort(); } catch (e) {} vcFinish(r); } }, 6000); }
function vcFinish(r) { if (VC.rec !== r || VC.done) return; VC.done = true; VC.rec = null; clearTimeout(VC.timer); vcHold(false);
  const id = VC.id, segs = VC.segs; let alts = [];
  if (segs.length === 1) alts = segs[0]; else if (segs.length > 1) alts = [segs.map(a => a[0]).join(' '), ...segs[segs.length - 1]];   /* several pauses: the whole run first, then the last phrase's own guesses */
  const heard = alts[0] || ''; let m = null; if (heard) m = vcRun(alts);
  VC.out[id] = m ? 'cmd' : 'note'; VC.heard = heard;
  if (heard) log('VOICE ' + id + ' heard: "' + heard + '"' + (m ? ' (command: ' + m.label + ')' : ''));
  if (!m && heard && heard.split(' ').length <= 4) { sound.cue('vcmiss'); VC.miss = heard; }
  if (VC.waitClip === id) vcClipSay(id);
  if (m && VC.row) { const row = VC.row; VC.row = null; setTimeout(() => { voiceStart(row, true); if (VOICE.rec) say('Recording on ' + row.toLowerCase() + '. Press X to stop.'); }, 600); } }
// called by the voice note when its clip is saved; holds the "recorded" line until the recogniser has decided whether it was a command
function vcClip(id) { if (VC.out[id] === 'wait') { VC.waitClip = id; return; } vcClipSay(id); }
function vcClipSay(id) { VC.waitClip = 0; const o = VC.out[id]; delete VC.out[id]; if (o === 'cmd') { log('VOICE ' + id + ': was a command, clip kept in the record'); return; }
  say(VC.miss ? 'Voice note ' + id + ' recorded. No command matched "' + VC.miss + '"' : 'Voice note ' + id + ' recorded'); VC.miss = ''; }
// while X is held the instructor's line is cut and put back at the head of its queue, and the radio holds its next line and sits low
function vcHold(on) { if (VC.held === on) return; VC.held = on;
  if (on && INS.cur && window.speechSynthesis) { const it = INS.cur; INS.cur = null; speechSynthesis.cancel(); INS.q.unshift({ text: it.text, kind: it.kind }); }
  if (!on) setTimeout(() => { if (!VC.held) insNext(); }, 700);
  const b = sound.radioBus; if (b && sound.ctx) { const t = sound.ctx.currentTime; b.gain.cancelScheduledValues(t); b.gain.setTargetAtTime(on ? 0.1 : 1, t, 0.05); } }
// on-device speech: use it when the browser has the English model. Install needs a click, so it is offered on the first click of the page.
async function vcLocalCheck(install) { if (!VC_SR || !VC_SR.available) return; try { let a = await VC_SR.available({ langs: ['en-US'], processLocally: true });
    if (install && (a === 'downloadable' || a === 'downloading') && VC_SR.install) { log('voice commands: installing the on-device English speech model'); if (await VC_SR.install({ langs: ['en-US'], processLocally: true })) a = 'available'; }
    VC.local = a === 'available'; VC.localState = a; log('voice commands: on-device speech ' + a + (VC.local ? ', using it' : ', using the online service')); vcStatus(); } catch (e) { log('voice commands: on-device check failed: ' + e.message); } }
vcLocalCheck(false); addEventListener('pointerdown', () => vcLocalCheck(true), { once: true });
function vcStatus() { const el = $('vcstat'); if (!el) return; el.textContent = !VC_SR ? 'This browser has no speech recognition: voice commands are off. Use Edge or Chrome.' : !VC.on ? '' : VC.local ? 'Speech recognition: on this laptop (offline).' : 'Speech recognition: the browser\'s online service (needs internet).'; el.style.color = VC_SR ? '#9fe0a0' : '#ff8a7a'; }
// ----- the VOICE page on the GUIDE card -----
const VCG = { page: 'controls' };
{ const f = drawGuide; drawGuide = function () { if (VCG.page !== 'voice') { f(); return; } const g = guideG, W = 1024; g.clearRect(0, 0, W, W); g.fillStyle = 'rgba(6,12,18,0.8)'; g.fillRect(0, 0, W, W); g.strokeStyle = CY; g.lineWidth = 4; g.strokeRect(4, 4, W - 8, W - 8);
    g.textAlign = 'left'; g.fillStyle = CY; g.font = '700 44px Oxanium, sans-serif'; g.fillText('VOICE COMMANDS', 36, 62); g.font = '500 24px Oxanium, sans-serif'; g.fillStyle = DIM; g.fillText('Hold X, speak, let go. Anything else stays a voice note. "Next page" turns the traffic list.', 36, 98);
    const groups = []; for (const c of VC_CMDS) { if (!c[1]) continue; let gr = groups.find(x => x[0] === c[0]); if (!gr) groups.push(gr = [c[0], []]); gr[1].push(c[1]); }
    let col = 0, y = 146; const colX = [36, 536], lh = 27, bottom = 990;
    for (const [name, items] of groups) { const need = (items.length + 1) * lh + 10; if (y + need > bottom && col === 0) { col = 1; y = 146; }
      g.fillStyle = AM; g.font = '700 25px Oxanium, sans-serif'; g.fillText(name, colX[col], y); y += lh;
      g.fillStyle = TXT; g.font = '500 22px Oxanium, sans-serif'; for (const it of items) { let s = it; while (g.measureText(s).width > 470 && s.length > 8) s = s.slice(0, -2); g.fillText(s, colX[col] + 12, y); y += lh; } y += 10; }
    guideT.needsUpdate = true; }; }
{ const f = toggleGuide; toggleGuide = function (v) { const was = guideOn; f(v); if (was && !guideOn) VCG.page = 'controls'; }; }
if (Q.has('debug')) window.__vc = { VC, norm: vcNorm, match: a => { const m = vcMatch([].concat(a)); return m && m.label; }, run: a => { const m = vcRun([].concat(a), 'test'); return m && m.label; },
  finish: (alts, id) => { const r = {}; VC.rec = r; VC.done = false; VC.id = id || 99; VC.out[VC.id] = 'wait'; VC.segs = [[].concat(alts)]; vcFinish(r); return VC.out[VC.id]; }, hold: on => vcHold(on), st: () => ({ jam: S.jam, mode: EW.mode, band: EW.band, emcon: S.emcon, rr: [radarZ.mode, radarZ.i], tab: LISTV.tab, comm: comm.open, radio: radioQ.map(x => x.id), arm: VC.arm, held: VC.held, card: TC.s, msg, tgt: target && target.name, trn: [TRN.open, TRN.brief], ewt: EWT.id }), guide: () => { VCG.page = 'voice'; drawGuide(); return guideC.toDataURL('image/png'); } };
