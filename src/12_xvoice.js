// ===== VOICE COMMANDS (build AR, 10 Dec 2026) =====
// Tov asked for voice options on every cockpit action except weapons fire and flight controls; cruise and flight assist stay off voice (10 Dec 2026). Intercept joined on 11 Dec.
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
    .replace(/\b(garage|bar rage|barrage|barrel|baroque|baraz|barra)\b/g, 'barrage')
    .replace(/\b(?:(?:spot|search|track|link|seeker) )?(?:jammer|jam) (?:on )?(barrage|spot)\b/g, 'jammer $1')   /* Tov 11 Dec: "link jammer on barrage", "jammer on spot" switch the mode */.replace(/\b(re ?cent(er|re)|recenter|recentre|re center)\b/g, 'recentre')
    .replace(/\b(comes|coms|calms|comm|com)\b/g, 'comms').replace(/\b(open|close|show|hide) (con|cons|khan|calm|count|counts)\b/g, '$1 comms').replace(/\b(seeker|seekers|sika|seeka)\b/g, 'seeker').replace(/\b(jammed|jamb|gem|jan)\b/g, 'jam')
    .replace(/\b(minimise|minimize|minimised|minimized)\b/g, 'minimise')
    /* Tov's BA flight (11 Dec 2026): Whisper heard Shilo as sealove, silo and Sheila, and docking as knocking */
    .replace(/\b(sheila|shiloh|shila|sheela|shilow|silo|sealove|sea love|see love|she love|shy lo|shy low|shi lo|she lo|she low)\b/g, 'shilo')
    .replace(/\b(yehoshuah|yehoshuwa|yehoshwa|yahoshua|yahushua|yehushua|yeshua|joshua|yoshua|yoshuah|yahshua|yehosua|yeho shua|ye hoshua|yo shua|yah shua)\b/g, 'yehoshua').replace(/\b(knocking|knock)\b/g, 'docking').replace(/\b(camtrack|cam track|jamtrack|gem track)\b/g, 'jam track')   /* BC flight: "jam track" came out as Camtrack */.replace(/\b(kilometers|kilometres|km|k|clicks|klicks)\b/g, '')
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
  if (a === 'end') { FREC.endArm = performance.now() / 1000; endFlight(); } else if (a === 'restart') { openComm(false); reset(); say('Restarted'); } else if (a === 'endtrn') trnAct('end'); }
function vcClose() { if (TRN.open) { TRN.brief = null; trnToggle(false); } else if (KB.on) kbClose(true); else if (comm.open) openComm(false); else if (guideOn) toggleGuide(false); else say('Nothing open to close'); }
function vcNote(text) { if (!KB.on) kbOpen(); KB.text = text.toUpperCase().slice(0, 140); KB.dirty = true; KB.fresh = false; kbSave(); }
function vcGuide(page) { VCG.page = page; if (guideOn) drawGuide(); else toggleGuide(true); if (!renderer.xr.isPresenting && page === 'voice') say('Voice command list: in the headset GUIDE card'); }
function vcRadar(km) { const i = RSTEPS.indexOf(km * 1000); if (i < 0) { say('Radar ranges: 2, 5, 10, 20 or 40'); return; } radarZ.mode = 'fixed'; radarZ.i = i; say('Radar range: ' + km + ' km'); }
function vcRear(m) { if (!m) { stepRearCam(); return; } if (m === 'on' || m === 'off' || m === 'auto') { rearCam.mode = m; say('Rear camera: ' + m.toUpperCase()); } }
// [group, help text, pattern, action(match)]. Patterns run on the normalised words and must match the whole of what was said.
const VC_CMDS = [
  // Tov's picks after the AY flight (11 Dec 2026). Intercept joins voice; "return to Shilo" is the one ship name voice takes.
  ['FLIGHT', 'intercept', /^intercept( (.+))?$/, m => { if (m[2]) { const t = vcMatch(['target ' + m[2]]); if (!t || t.refuse) { say('No ' + m[2] + ' to intercept'); return; } t.run(); } if (!S.match) toggleMatch(); else say('Intercept on'); }],
  ['FLIGHT', 'return to Shilo', /^(return|go|head|fly|take me) (back )?(to )?(shilo|shiloh|sheila|home|base)$|^return home$/, () => { const c = vgPick(null, 'shilo'); if (!c) { say('Shilo is not on the list'); return; } listSelect(c, true); if (!S.match) toggleMatch(); else say('Heading for Shilo'); }],
  ['EW', 'clear warning', /^clear( the)? (rwr|warning|warnings|radar warning|radar warning receiver|receiver)$/, () => { RWR.mute = clockT + 20; RWR.seen = new Map(); RWR.newT = clockT; say('Warning cleared: sound muted for 20 seconds, new-contact beeps reset'); }],
  ['COMMS', 'request clearance', /^request (docking |landing |departure )?clearance$/, m => vgComm(m[1] ? (m[1].trim() === 'departure' ? 'departure' : 'docking') : S.docked ? 'departure' : 'docking')],
  ['CARD', 'select card row', /^((select|track|target|pick|open|choose) )?card row (\d+)$/, m => { const r = vcRowOf(+m[3]); if (!r) return; kbOpen(r[1]); say('Row ' + m[3] + ' selected. Hold X to record a note on it.'); }],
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
// ===== VOICE GRAMMAR (build AS, 10 Dec 2026) =====
// Tov's order: verb, optional adjective, object, optional number. The last slot also takes a state (on, off, auto, active, passive), and the verb may drop
// when object and state already say it ("radar off"). 100 words in all (proposal doc, 10 Dec 2026). No callsigns (Tov). AR's fixed phrases stay as the fallback.
// No weapon or flight word is in the list: fire, missile, cruise, boost, assist and throttle can never be reached by voice. Intercept has its own fixed phrase (11 Dec).
const VG_W = s => new Set(s.split(' '));
const VG_VERB = VG_W('target track activate drop show stop open close jam mute set request check next previous start end restart record tick fault skip recentre fly back');
const VG_CTRL = VG_W('confirm cancel repeat help');
const VG_SYS = VG_W('jammer radar emcon warning comms list page guide captions camera card row note snapshot keyboard training instructor brief seat flight range ew');
const VG_CON = VG_W('hostile threat friendly unknown wing all shilo yehoshua fighter ship');   /* yehoshua joined after the BA flight (Tov, 11 Dec 2026) */
const VG_ADJ = VG_W('nearest farthest highest fastest locking attacking closing newest');
const VG_JAM = VG_W('spot barrage search track link seeker');
const VG_STATE = VG_W('on off auto active passive');
const VG_COMMS = VG_W('docking departure lane approach escort intentions squawk radio report identity');
// sound-alikes and plurals onto the 100 words; they do not count toward the list
const VG_SAME = { bandit: 'hostile', bandits: 'hostile', enemy: 'hostile', enemies: 'hostile', raider: 'hostile', raiders: 'hostile', hostiles: 'hostile', threats: 'threat', friendlies: 'friendly', friends: 'friendly', friend: 'friendly',
  unknowns: 'unknown', fighters: 'fighter', ships: 'ship', shiloh: 'shilo', closest: 'nearest', furthest: 'farthest', prev: 'previous', last: 'previous', cam: 'camera', caption: 'captions', jamming: 'jam', jammers: 'jammer',
  rwr: 'warning', alarm: 'warning', notes: 'note', snap: 'snapshot', picture: 'snapshot', briefing: 'brief', pages: 'page', rows: 'row', targets: 'target', tracking: 'track', tracks: 'track', dock: 'docking', depart: 'departure', launch: 'departure', takeoff: 'departure',
  intention: 'intentions', identify: 'identity', identification: 'identity', squak: 'squawk', escorts: 'escort', done: 'tick', ticked: 'tick', faulty: 'fault', failed: 'fault', biggest: 'highest', select: 'target', find: 'target', hide: 'close', deactivate: 'stop', enable: 'activate', disable: 'stop', engage: 'activate', quickest: 'fastest', latest: 'newest' };
const VG_FILL = VG_W('the a an please my me to of');
const VG = { seen: new Map(), last: null };
setInterval(() => { if (typeof paused !== 'undefined' && paused) return; try { for (const r of tracks()) if (!VG.seen.has(r.c)) VG.seen.set(r.c, clockT); } catch (e) {} }, 1000);   /* first time each contact showed on the list, for "newest" */
function vgParse(t) { const w = t.replace(/\b(turn|switch|power|put) on\b/g, 'activate').replace(/\b(turn|switch|power|shut) off\b/g, 'stop').replace(/^(turn|switch|put) /, 'set ').replace(/\b(turn|switch) (\w+) (on|off)\b/g, '$2 $3').replace(/\bnumber\b/g, '').replace(/\bcoms\b/g, 'comms').replace(/\b(shy low|shi lo|she low)\b/g, 'shilo').replace(/\brear (camera|cam|view)\b/g, 'camera').split(' ').map(x => x in VG_SAME ? VG_SAME[x] : x).filter(x => x && !VG_FILL.has(x));
  if (!w.length) return null; const P = { verb: null, adj: null, obj: null, band: null, num: null, state: null, ship: null }; let i = 0;
  if (VG_VERB.has(w[0]) || VG_CTRL.has(w[0])) P.verb = w[i++];
  if (i < w.length && VG_ADJ.has(w[i])) P.adj = w[i++];
  if (i + 1 < w.length && VG_JAM.has(w[i]) && w[i + 1] === 'jammer') { P.obj = 'jammer'; P.band = w[i]; i += 2; }   /* "activate link jammer": a band in front of jammer sets it (Tov, 10 Dec 2026) */
  else if (i < w.length && (VG_SYS.has(w[i]) || VG_CON.has(w[i]) || VG_JAM.has(w[i]) || VG_COMMS.has(w[i]) || w[i] === 'target')) P.obj = w[i++];
  if (P.obj === 'radar' && w[i] === 'range') { P.obj = 'radar range'; i++; }
  if (VG_COMMS.has(P.obj)) { if (w[i] === 'clearance') i++; if (['at', 'with', 'on', 'from', 'aboard'].includes(w[i])) i++; if (VG_SHIP[w[i]]) P.ship = w[i++]; }   /* "request docking Shilo" (BA flight) */
  if (P.obj === 'jammer' && i < w.length && VG_JAM.has(w[i])) P.band = w[i++];
  if (i < w.length && /^\d+$/.test(w[i])) P.num = +w[i++]; else if (i < w.length && VG_STATE.has(w[i])) P.state = w[i++];
  if (i !== w.length || (!P.verb && !P.obj)) return null; return P; }
// which ship an adjective and a contact word name
function vgIs(r, cls) { const c = r.c, e = c.ent, ftr = c.kind === 'F' || !!(e && e.kind === 'fighter'); if (c.plan === 'gate') return false;
  return { hostile: r.grp === 1, threat: r.grp === 1, friendly: r.grp === 2, unknown: r.grp === 3, wing: r.grp === 2 && ftr, fighter: ftr, ship: !ftr, all: true }[cls] ?? true; }
function vgLocking() { const s = new Set(); try { for (const m of emitters()) if (m.lock) s.add(m.c); for (const m of EW.em || []) if (m.hostile && m.letter === 'T') s.add(m.c); } catch (e) {} return s; }
function vgSpeed(c) { const e = c.ent; return e && e.vel ? e.vel.length() : (e && e.spd) || 0; }
function vgRows(adj, cls) { let rows = tracks().filter(r => vgIs(r, cls)); const L = vgLocking();
  if (adj === 'locking') rows = rows.filter(r => L.has(r.c)); else if (adj === 'attacking') rows = rows.filter(r => r.onYou); else if (adj === 'closing') rows = rows.filter(r => (r.clos ?? 0) > 1);
  const k = { farthest: r => -r.rng, fastest: r => -vgSpeed(r.c), closing: r => -r.clos, newest: r => -(VG.seen.get(r.c) ?? 0), highest: r => (L.has(r.c) ? 0 : r.onYou ? 1e6 : (r.clos ?? 0) > 1 ? 2e6 : 3e6) + r.rng }[adj] || (r => r.rng);
  return rows.sort((a, b) => k(a) - k(b) || a.rng - b.rng); }
const VG_SHIP = { shilo: () => station, yehoshua: () => yehoshua };   /* the ships voice names: select / find / target / track Shilo or Yehoshua */
function vgPick(adj, cls) { if (VG_SHIP[cls]) { const o = VG_SHIP[cls](); return CONTACTS.find(c => c.obj === o && c.obj.visible) || null; } const r = vgRows(adj, cls)[0]; return r ? r.c : null; }
function vgStep(cls, dir) { const rows = vgRows(null, cls); if (!rows.length) { say('No ' + cls + ' on the list'); return; } const i = rows.findIndex(r => r.c === target); listSelect(rows[((i < 0 ? (dir > 0 ? -1 : 0) : i) + dir + rows.length) % rows.length].c, true); }
function vgJamAt(c) { if (!c) { say('No such ship on the list'); return; } const m = (EW.em || []).find(x => x.c === c), b = m ? ewBandOf(m.letter) : null; if (!b) { say('No radar heard from ' + known(c).name + ' to jam'); return; } ewSet('spot', b, 'voice: ' + known(c).name); }
const VG_COMRE = { docking: /dock/i, departure: /depart/i, lane: /lane/i, approach: /approach/i, escort: /escort/i, intentions: /intentions/i, squawk: /squawk/i, radio: /radio check/i, report: /report/i, identity: /identify/i };
function vgComm(word) { const L = commOptions().list, i = L.findIndex(o => VG_COMRE[word].test(o.label)); if (i < 0) { say('No ' + word + ' call to this ' + (target ? 'ship' : 'station')); return; } comm.opts = commOptions(); commSend(i); say('Sent: ' + L[i].label); }
function vgState(s, cur, fn) { const want = s === 'on' || s === 'active' ? true : s === 'off' || s === 'passive' ? false : !cur; if (want !== cur) fn(); }
// the grammar's answer: { label, g (test card group), run } ; refuse marks a parsed phrase that makes no sense, said out loud only if no AR phrase matches either
function vgRun(P) { const { verb: v, adj, obj: o, band, num: n, state: s, ship } = P, A = (label, g, run) => ({ label, g, run }), R = t => ({ label: t, refuse: true, run: () => { say(t); sound.cue('vcmiss'); } });
  const no = () => R("Can't " + [v, adj, o, n, s].filter(x => x != null).join(' '));
  if (!o) { switch (v) {   /* a verb alone */
    case 'confirm': return A('confirm', 'SEAT', vcConfirm); case 'cancel': return A('cancel', 'SEAT', () => { if (VC.arm) { VC.arm = null; say('Cancelled'); } else say('Nothing to cancel'); });
    case 'help': return A('help', 'DISPLAYS', () => vcGuide('voice')); case 'repeat': return A('repeat', null, vgRepeat);
    case 'skip': return A('skip', 'DISPLAYS', () => { if (!TUT.on) say('No tutor step to skip'); tutSkip(); });
    case 'fly': case 'back': return A(v, 'TRAINING', () => { if (!TRN.open || !TRN.brief) { say('No brief open'); return; } const id = TRN.brief; TRN.brief = null; if (v === 'back') { TRN.key = ''; trnDraw(); return; } trnToggle(false); log('training picked in the cockpit: ' + id); ewtStart(id); });
    case 'restart': return A('restart', 'SEAT', () => vcArm('restart', 'Restart')); case 'recentre': return A('recentre seat', 'SEAT', () => { recenter(); say('Seat recentred'); });
    case 'close': return A('close', 'TRAINING', vcClose); case 'mute': return A('mute warning', 'EW', rwrMute);
    case 'start': return A('start', 'CARD', () => { const b = TC.pages[TC.page][2]; if (!b || typeof b[2] !== 'function') { say('This card page has no START'); return; } b[2](); TC.thrT = tcNow(); TC.key = ''; tcDraw(); });
    case 'stop': case 'activate': return R(v === 'stop' ? 'Stop what? Say stop jammer or stop radar' : 'Activate what? Say activate jammer or activate radar');
    default: return null; } }
  if (VG_CON.has(o)) { const named = !!VG_SHIP[o], what = named ? o[0].toUpperCase() + o.slice(1) : (adj || 'nearest') + ' ' + o;   /* a contact word */
    if (n != null && !s && !adj && !named && (!v || ['target', 'track', 'select'].includes(v))) return vgRun({ verb: 'track', obj: 'row', num: n });   /* "track ship number 3" (10 Dec flight): row 3 of the list */
    if (n != null || s || (named && (adj || (v && !['target', 'track', 'select'].includes(v))))) return no();
    if (!v || v === 'target' || v === 'track' || v === 'select') { if (!v && !adj) return null; return A('target ' + what, 'LIST', () => vcTarget(vgPick(adj, o), what)); }
    if (v === 'jam') return A('jam ' + what, 'EW', () => vgJamAt(vgPick(adj, o)));
    if ((v === 'show' || v === 'open') && !adj) { const tab = { all: 0, hostile: 1, threat: 1, friendly: 2, unknown: 3, wing: 4 }[o]; return tab == null ? no() : A('show ' + o, 'LIST', () => listAct({ tab })); }
    if (v === 'next' && o === 'friendly' && !adj) return A('next friendly', 'LIST', () => nextFriendly());   /* AR's meaning: the next friendly fighter */
    if ((v === 'next' || v === 'previous') && !adj) return A(v + ' ' + o, 'LIST', () => vgStep(o, v === 'next' ? 1 : -1));
    return no(); }
  if (o === 'target') return v === 'drop' && !adj ? A('drop target', 'LIST', () => { if (!target) { say('No target'); return; } target = null; sound.cue('radar'); say('Target cleared'); drawList(); }) : no();
  if (VG_JAM.has(o)) { if (v !== 'jam' && v !== 'set' || adj || n != null || s) return no(); return A('jam ' + o, 'EW', () => o === 'spot' || o === 'barrage' ? ewSet(o, null, 'voice') : ewSet('spot', VC_BAND[o], 'voice')); }
  if (VG_COMMS.has(o)) { if (v && v !== 'request' && v !== 'check' || adj || n != null || s) return no();
    if (ship) return A((v || 'request') + ' ' + o + ' ' + ship, 'COMMS', () => { const c = vgPick(null, ship); if (!c) { say(ship[0].toUpperCase() + ship.slice(1) + ' is not on the list'); return; } listSelect(c, true); vgComm(o); });
    return A((v || 'request') + ' ' + o, 'COMMS', () => vgComm(o)); }
  if (adj) return no();
  const on = s || (v === 'show' || v === 'open' || v === 'activate' || v === 'start' ? 'on' : v === 'hide' || v === 'close' || v === 'stop' ? 'off' : null);
  switch (o) {   /* a system or panel */
    case 'jammer': if (band && on === 'off') return A('jammer off', 'EW', () => ewSet('off', null, 'voice'));
      if (band) return v && !['set', 'jam', 'activate', 'start', 'open'].includes(v) ? no() : A('jammer ' + band, 'EW', () => band === 'spot' || band === 'barrage' ? ewSet(band, null, 'voice') : ewSet('spot', VC_BAND[band], 'voice'));
      if (on === 'off') return A('jammer off', 'EW', () => ewSet('off', null, 'voice')); if (on === 'on') return A('jammer on', 'EW', () => ewSet('spot', null, 'voice')); return no();
    case 'radar': if (s === 'auto') return A('radar auto', 'DISPLAYS', () => { radarZ.mode = 'auto'; radarZ.i = 3; say('Radar range: AUTO'); });
      if (!on || s && v && v !== 'set') return no(); return A('radar ' + on, 'EW', () => { const want = on === 'on' || on === 'active'; if (S.emcon === want) toggleEmcon(); else say('Radar already ' + (want ? 'on' : 'off')); });
    case 'radar range': case 'range': if (v === 'start' && o === 'range' && n) return A('start range ' + n, 'TRAINING', () => vgBrief('r' + n));
      if (v && v !== 'set') return no(); if (n) return A('radar range ' + n, 'DISPLAYS', () => vcRadar(n)); if (s === 'auto') return A('radar auto', 'DISPLAYS', () => { radarZ.mode = 'auto'; radarZ.i = 3; say('Radar range: AUTO'); }); return no();
    case 'ew': return v === 'start' && n ? A('start EW ' + n, 'TRAINING', () => vgBrief('ew' + n)) : no();
    case 'emcon': if (!on || s && v && v !== 'set') return no(); return A('emcon ' + on, 'EW', () => { const want = on === 'on' || on === 'passive'; if (S.emcon !== want) toggleEmcon(); else say('Emissions control already ' + (S.emcon ? 'passive' : 'active')); });
    case 'warning': return v === 'mute' ? A('mute warning', 'EW', rwrMute) : no();
    case 'comms': if (on === 'on') return A('open comms', 'COMMS', () => openComm(true)); if (on === 'off') return A('close comms', 'COMMS', () => openComm(false)); return v ? no() : A('comms', 'COMMS', () => openComm(!comm.open));
    case 'list': return !v || v === 'next' || v === 'show' ? A('next list group', 'LIST', toggleList) : no();
    case 'page': if (v === 'next' || v === 'previous') return A(v + ' page', 'LIST', () => listAct({ page: v === 'next' ? 1 : -1 })); return no();
    case 'guide': if (on === 'off') return A('close guide', 'DISPLAYS', () => toggleGuide(false)); return !v || on === 'on' ? A('guide', 'DISPLAYS', () => vcGuide('controls')) : no();
    case 'captions': if (v && !on && v !== 'set') return no(); return A('captions ' + (on || 'toggle'), 'DISPLAYS', () => vgState(on, capsOn, toggleCaps));
    case 'camera': if (v && !on && v !== 'set') return no(); return A('rear camera ' + (on || 'next'), 'DISPLAYS', () => vcRear(on));
    case 'card': if (v === 'next' || v === 'previous') return A(v + ' card page', 'CARD', () => { TC.page = (TC.page + (v === 'next' ? 1 : TC.pages.length - 1)) % TC.pages.length; TC.min = false; TC.key = ''; tcDraw(); say('Card page ' + (TC.page + 1)); });
      if (v === 'start') return vgRun({ verb: 'start' }); if (on) return A((on === 'on' ? 'show' : 'hide') + ' card', 'CARD', () => { TC.min = on === 'off'; TC.key = ''; tcDraw(); }); return no();
    case 'row': if (!n) return no();
      if (v === 'track' || v === 'target' || v === 'select') return A('track row ' + n, 'LIST', () => { if (LISTV.tab === 4) { say('Show a list group first: the WING tab has no rows to track'); return; } vcTarget(LIST_ROWS[n - 1], 'row ' + n); });
      if (v === 'tick' || v === 'fault') return A(v + ' row ' + n, 'CARD', () => { const r = vcRowOf(n); if (!r) return; const val = v === 'fault' ? 2 : 1; tcMark(r[0], val); TC.key = ''; tcDraw(); say('Row ' + n + ' ' + (val === 2 ? 'fault' : 'ticked')); });
      if (v === 'record') return A('record row ' + n, 'CARD', () => { const r = vcRowOf(n); if (r) VC.row = r[1]; }); return no();
    case 'note': case 'keyboard': if (on === 'off') return A('close keyboard', 'RECORDS', () => kbClose(true)); return !v || on === 'on' ? A('keyboard', 'RECORDS', () => { if (!KB.on) noteToggle(); }) : no();
    case 'snapshot': return v ? no() : A('snapshot', 'RECORDS', () => { snapHold(true); setTimeout(() => snapHold(false), 700); });
    case 'training': if (v === 'end' || v === 'stop') return A('end training', 'TRAINING', () => vcArm('endtrn', 'End training'));
      if (on === 'off') return A('close training', 'TRAINING', () => { TRN.brief = null; trnToggle(false); }); return !v || on === 'on' ? A('training', 'TRAINING', () => trnToggle(true)) : no();
    case 'instructor': if (!on || s && v && v !== 'set') return no(); return A('instructor ' + on, 'TRAINING', () => { const want = on === 'on' || on === 'active'; if (INS.on !== want) trnAct('ins'); else say('EW instructor already ' + (want ? 'on' : 'off')); });
    case 'brief': if (v === 'close' || v === 'back' || v === 'hide') return vgRun({ verb: 'back' }); return no();
    case 'seat': return v === 'recentre' ? vgRun({ verb: 'recentre' }) : no();
    case 'flight': if (v === 'end' || v === 'stop') return A('end flight', 'SEAT', () => vcArm('end', 'End the flight and save the record')); if (v === 'restart') return vgRun({ verb: 'restart' }); return no(); }
  return no(); }
function vgBrief(id) { if (!ewtName(id)) { say('No training flight ' + id.toUpperCase().replace(/^R/, 'RANGE ').replace(/^EW/, 'EW ')); return; } TRN.brief = null; trnToggle(true); trnAct(id); }
function vgRepeat() { const l = VG.last; if (!l) { say('Nothing to repeat'); return; } const m = vcMatch(l); if (m) { m.run(); say('Again: ' + m.label); } }
// One phrase per command for on-device biasing, and the fixed phrases a near miss can snap to.
const VC_FIXED = ['jammer off', 'spot jam', 'barrage', 'jam search', 'jam track', 'jam link', 'jam seeker', 'emcon on', 'emcon off', 'radar on', 'radar off', 'mute warning', 'comms', 'close comms',
  'target nearest hostile', 'target nearest friendly', 'select shilo', 'select yehoshua', 'find shilo', 'find yehoshua', 'next friendly', 'drop target', 'show all', 'show hostile', 'show friendly', 'show unknown', 'show wing', 'next page', 'previous page', 'traffic list',
  'radar auto', 'rear camera', 'rear camera off', 'captions', 'guide', 'close guide', 'what can i say', 'skip', 'training', 'fly', 'back', 'instructor on', 'instructor off', 'end training', 'close',
  'start', 'card page', 'minimise card', 'show card', 'snapshot', 'keyboard', 'end flight', 'recentre seat', 'restart', 'confirm', 'cancel'];
const VC_BIAS = () => [...VC_FIXED, ...VG_VERB, ...VG_CTRL, ...VG_SYS, ...VG_CON, ...VG_ADJ, ...VG_JAM, ...VG_COMMS];
// Try every alternative the recogniser offered, best first: an exact pattern, then a comms option, then a near miss on a fixed phrase.
function vcMatch(alts) {
  const opts = commOptions().list.map((o, i) => [o.label.toLowerCase().replace(/[.,]/g, ''), i]);
  let refuse = null;
  for (const raw of alts) { const t = vcNorm(raw); if (!t) continue;
    const P = vgParse(t), G = P && vgRun(P); if (G && !G.refuse) return { t, ...G }; if (G && !refuse) refuse = { t, ...G };
    for (const c of VC_CMDS) { if (!c[2]) continue; const m = t.match(c[2]); if (m) return { t, g: c[0], label: c[1] || t, run: () => c[3](m) }; }
    for (const [lab, i] of opts) if (t === lab || vcNear(t, lab) || t === 'send ' + lab) return { t, g: 'COMMS', label: lab, run: () => { comm.opts = commOptions(); commSend(i); say('Sent: ' + comm.opts.list[i].label); } }; }
  for (const raw of alts) { const t = vcNorm(raw); if (!t || t.length < 4) continue;
    for (const f of VC_FIXED) if (vcNear(t, f)) return vcMatch([f]) && { ...vcMatch([f]), t }; }
  return refuse; }
function vcRun(alts, why) { const m = vcMatch(alts); if (!m) return null; const was = msg; VC.lastCmd = m.label; if (!m.refuse && !/^(repeat|confirm|cancel|end flight|end training|restart)/.test(m.label)) VG.last = [m.t];
  try { m.run(); } catch (e) { log('VOICE CMD error on "' + m.t + '": ' + e.message); say('Voice command failed: ' + m.label); return m; }
  log('VOICE CMD: "' + alts[0] + '" -> ' + m.label + (why ? ' (' + why + ')' : '')); if (!m.refuse) sound.cue('vcok'); if (msg === was) say('Voice: ' + m.t); return m; }
// ----- listening on the X press -----
function vcBegin(id) { if (!VC.on || !VC_SR || !VOICE.stream) return; vcHold(true);
  const r = new VC_SR(); VC.rec = r; VC.id = id; VC.segs = []; VC.done = false; VC.err = ''; VC.out[id] = 'wait'; VC.ev = { track: false, audio: false, sound: false, speech: false, n: 0, rel: 0 };
  /* build AT: on 10 Dec most presses came back blank. Each press now logs what the recogniser did, to tell a dead mic feed from a deaf service. */
  r.onaudiostart = () => { VC.ev.audio = true; }; r.onsoundstart = () => { VC.ev.sound = true; }; r.onspeechstart = () => { VC.ev.speech = true; };
  r.lang = 'en-US'; r.continuous = true; r.interimResults = false; r.maxAlternatives = 5;
  if (VC.local) { try { r.processLocally = true; } catch (e) {} try { if ('phrases' in r && window.SpeechRecognitionPhrase) r.phrases = [...new Set(VC_BIAS())].map(p => new SpeechRecognitionPhrase(p, 3)); } catch (e) {} }
  r.onresult = e => { for (let i = e.resultIndex; i < e.results.length; i++) { const res = e.results[i]; if (!res.isFinal) continue; VC.ev.n++; const a = []; for (let j = 0; j < res.length; j++) a.push(res[j].transcript.trim()); VC.segs.push(a); } };
  r.onerror = e => { VC.err = e.error; if (e.error !== 'no-speech' && e.error !== 'aborted') log('voice commands: recogniser error ' + e.error + (VC.local ? ' (on-device)' : ' (online)'));
    if (e.error === 'network' && VC.net++ < 2) say('Voice commands: the speech service did not answer. The clip is kept as a voice note.'); if (e.error === 'not-allowed') say('Voice commands: microphone not allowed for speech'); };
  r.onend = () => vcFinish(r);
  const tr = VOICE.stream.getAudioTracks()[0]; try { r.start(tr); VC.ev.track = 'given'; } catch (e) { try { r.start(); VC.ev.track = 'refused, default mic'; } catch (e2) { log('voice commands: could not start the recogniser: ' + e2.message); VC.rec = null; VC.done = true; VC.out[id] = 'note'; vcHold(false); } } }
function vcEnd() { if (!VC.held) return; const r = VC.rec; if (!r) { vcHold(false); return; } if (VC.ev) VC.ev.rel = performance.now();
  setTimeout(() => { try { r.stop(); } catch (e) {} if (VC.rec === r || !VC.rec) vcHold(false); }, 450);   /* build AT: keep listening 0.45 s past the release, so the last word is not clipped */ clearTimeout(VC.timer); VC.timer = setTimeout(() => { if (VC.rec === r && !VC.done) { log('voice commands: no answer from the recogniser in 6 s'); try { r.abort(); } catch (e) {} vcFinish(r); } }, 6000); }
function vcFinish(r) { if (VC.rec !== r || VC.done) return; VC.done = true; VC.rec = null; clearTimeout(VC.timer); vcHold(false);
  const id = VC.id, segs = VC.segs; let alts = []; { const v = VC.ev || {}, yn = b => b ? 'yes' : 'no'; log('VOICE ' + id + ' recogniser (' + (v.track === 'whisper' ? 'whisper, ' + WH.ms + ' ms' : VC.local ? 'on-device' : 'online') + '): mic track ' + v.track + ', audio ' + yn(v.audio) + ', sound ' + yn(v.sound) + ', speech ' + yn(v.speech) + ', results ' + v.n + (VC.err ? ', error ' + VC.err : '') + (v.rel ? ', ended ' + ((performance.now() - v.rel) / 1000).toFixed(1) + ' s after release' : '')); }
  if (segs.length === 1) alts = segs[0]; else if (segs.length > 1) alts = [segs.map(a => a[0]).join(' '), ...segs[segs.length - 1]];   /* several pauses: the whole run first, then the last phrase's own guesses */
  const heard = alts[0] || ''; let m = null; if (heard) m = vcRun(alts);
  VC.out[id] = m ? 'cmd' : 'note'; VC.heard = heard;
  if (heard) log('VOICE ' + id + ' heard: "' + heard + '"' + (m ? ' (command: ' + m.label + ')' : ''));
  // Tov, 10 Dec 2026: every phrase the game would not take is reviewed after the flight, to decide whether the grammar should take it. MISS and REFUSED lines carry all the recogniser's guesses.
  if (heard && (!m || m.refuse) && heard.split(' ').length <= 6) log('VOICE ' + (m ? 'REFUSED' : 'MISS') + ' ' + id + ': "' + heard + '"' + (alts.length > 1 ? ' (other guesses: ' + alts.slice(1).join(' | ') + ')' : '') + (m ? ' -> ' + m.label : ''));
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
{ const f = drawGuide; drawGuide = function () { if (VCG.page !== 'voice') { f(); return; } const g = guideG, W = 1024; g.clearRect(0, 0, W, W); g.fillStyle = 'rgba(6,12,18,0.85)'; g.fillRect(0, 0, W, W); g.strokeStyle = CY; g.lineWidth = 4; g.strokeRect(4, 4, W - 8, W - 8);
    g.textAlign = 'left'; g.fillStyle = CY; g.font = '700 44px Oxanium, sans-serif'; g.fillText('VOICE COMMANDS', 36, 62); g.font = '500 24px Oxanium, sans-serif'; g.fillStyle = DIM; g.fillText('Hold X, speak, let go. Anything else stays a voice note.', 36, 98);
    g.fillStyle = AM; g.font = '700 30px Oxanium, sans-serif'; g.fillText('VERB + ADJECTIVE + OBJECT + NUMBER OR STATE', 36, 146);
    const sec = [['VERBS', [...VG_VERB, ...VG_CTRL].join('  ')], ['ADJECTIVES', [...VG_ADJ].join('  ')], ['CONTACTS', [...VG_CON].join('  ')], ['SYSTEMS', [...VG_SYS].join('  ')], ['JAMMER', [...VG_JAM].join('  ')],
      ['STATES AND NUMBERS', [...VG_STATE].join('  ') + '   1 to 10, 20, 40'], ['COMMS', [...VG_COMMS].join('  ')],
      ['EXAMPLES', 'track nearest threat  /  jam locking fighter  /  radar passive  /  set radar range 20  /  activate link jammer  /  stop radar  /  tick row 4  /  request docking  /  select Yehoshua  /  find Shilo  /  start EW 2  /  show threats  /  end flight, then confirm']];
    let y = 196; for (const [h, txt] of sec) { g.fillStyle = AM; g.font = '700 24px Oxanium, sans-serif'; g.fillText(h, 36, y); y += 32; g.fillStyle = TXT; g.font = '500 23px Oxanium, sans-serif';
      let line = ''; for (const w of txt.split(' ')) { const tryL = line ? line + ' ' + w : w; if (g.measureText(tryL).width > W - 100) { g.fillText(line, 52, y); y += 29; line = w; } else line = tryL; } if (line) g.fillText(line, 52, y); y += 40; }
    g.fillStyle = DIM; g.font = '500 22px Oxanium, sans-serif'; g.fillText('The fixed phrases of build AR still work, such as "mute warning" and "card page".', 36, Math.min(y + 4, 1000));
    guideT.needsUpdate = true; }; }
{ const f = toggleGuide; toggleGuide = function (v) { const was = guideOn; f(v); if (was && !guideOn) VCG.page = 'controls'; }; }
if (Q.has('debug')) window.__vc = { VC, norm: vcNorm, match: a => { const m = vcMatch([].concat(a)); return m && m.label; }, run: a => { const m = vcRun([].concat(a), 'test'); return m && m.label; },
  finish: (alts, id) => { const r = {}; VC.rec = r; VC.done = false; VC.id = id || 99; VC.out[VC.id] = 'wait'; VC.segs = [[].concat(alts)]; vcFinish(r); return VC.out[VC.id]; }, hold: on => vcHold(on), st: () => ({ jam: S.jam, mode: EW.mode, band: EW.band, emcon: S.emcon, rr: [radarZ.mode, radarZ.i], tab: LISTV.tab, comm: comm.open, radio: radioQ.map(x => x.id), arm: VC.arm, held: VC.held, card: TC.s, msg, tgt: target && target.name, trn: [TRN.open, TRN.brief], ewt: EWT.id }), guide: () => { VCG.page = 'voice'; drawGuide(); return guideC.toDataURL('image/png'); } };
