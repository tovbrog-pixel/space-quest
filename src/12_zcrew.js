// ===== MORE AI ON THE RADIO (build BI, 12 Dec 2026) =====
// Tov, 12 Dec ("Do them all"), four more roles on the live AI link of build BG:
//  1. Ships answer by name: open with Yehoshua, Benayahu, Yoav, Zevulun seven-one/two/three or Kinor and that ship answers in its own voice.
//  2. The EW instructor answers questions during training flights ("Instructor, why did they see me?").
//  3. A wingman, Shofar Two. Tick "Fly with a wingman" on the start page and he follows you out of the bay, or say "Two, join on me".
//     Urgent orders act at once through fixed phrases (no AI wait): join on me, cover me, engage / jam <target>, hold here, weapons free, go home.
//     Anything else you say to him goes to the AI, which answers and may pick one of the same orders.
//  4. The raider squadron commander: during a raid the AI reads what the raiders' fused sensors see and gives each raider a task
//     (go for you, the haulers or the fighters, regroup, withdraw) and a radar setting. Without a key the raiders fight as before.
// Game code stays in charge: every AI choice is picked from the game's own list and checked before it runs.
// Combat design has not started (Tov), so every number below is first pass and lives in this one table.
const AI_TAC = {
  wing: { stopA: 120,   /* BM "stop": braking, m/s2 */ right: 120, back: 160, up: 10,      // formation slot off your right wing, metres
    maxSpd: 520, catchUp: 8000, catchTo: 1500, // fastest he flies to keep up; past catchUp metres he is moved to catchTo behind you (he followed you through the lane)
    coverR: 6000,                             // "cover me": he takes raiders inside this distance of you, those on your tail first
    jamR: 12000, jamAim: 3, jamBlindRadar: true, // his jammer works inside jamR of the raider: its aim error x jamAim, and its radar cannot hold you
    spawnFar: 20000, spawnBack: 6000, spawnOut: 12000, inboundR: 600, radMove: 3.5,   // BZ: called up more than spawnFar from Shilo he comes in from Shilo's side, starting spawnOut away (about 40 s at rejoin speed); nearer, from the bay mouth. He counts as inbound until inside inboundR. spawnBack is no longer used. radMove: seconds his radiators take
    planEvery: 8, planMax: 900,                 // a general order ("protect Yehoshua"): the AI looks again every planEvery s and may change his move; the order lapses after planMax s
    lockR: 150, lockK: 2, lockV: 120, lockTurn: 4, // BK formation hold: inside lockR of his slot he flies your velocity plus a closing term (lockK per s, at most lockV m/s) and rolls to your attitude (lockTurn per s)
    followS: 8, msl: 4, mslR: 9000,            // a pause inside an order: words within followS s still go to him; he carries msl missiles, fired inside mslR metres
    rejoinK: 0.6, rejoinV: 320, rejoinA: 220, rejoinTurn: 2.5, // BL rejoin from outside the hold: closing speed rejoinK per s of the gap, at most rejoinV m/s on top of your own speed; he changes velocity by at most rejoinA m/s2 and turns his nose at rejoinTurn per s
    keepOut: 18, passR: 120,                    // CK: on his way to a slot his path never passes nearer than passR metres to you (see pwHold)
                                  // the two hulls touch at 15 m between centres (11_sim.js ship to ship): he never comes inside keepOut of you
    escortR: 300, scoutR: 3000, stationMin: 20, stationMax: 5000, stackShare: 0.2, // "take station": distance limits in metres; "high" / "low" puts him this share of the distance above or below
    recall: 90 },                             // seconds after he is lost before Shilo sends another
  raid: { every: 10, rallyR: 4000, rallyDone: 1500, farKm: 60 } };   // commander re-plans every N s; regroup point within rallyR of their gate
// ----- 3. the wingman -----
AI_SPK.wing = 'Shofar Two'; AI_VPREF.wing = ['Christopher', 'Eric', 'Guy', 'Davis'];
const PW = { e: null, c: null, order: 'join', tgt: null, auto: false, lostT: -999, said: {}, holdAt: null, waitOut: false };
try { PW.auto = localStorage.getItem('shofarWing') === '1'; } catch (e) {}
const PW_ACK = { join: ['Two, on your wing.', 'Two, rejoining.', 'Kibalti, Two, coming up on your right.'], cover: ["Two, I've got your six.", 'Two, covering you.', 'Kibalti, Two, watching your back.'],
  engage: ['Two, engaging. {t} is mine.', 'Two, tally. In on {t}.', 'Kibalti, Two. Engaging {t}.'], jam: ['Two, music on. Jamming {t}.', 'Kibalti, Two. Jammer on {t}.'],
  escort: ['Two, kibalti. Escorting {t}.', 'Two, on my way. Staying with {t}.'], scout: ['Two, kibalti. Heading for {t}.', 'Two, on my way. Going to look at {t}.'], noplace: ['Two, I have nothing by that name.'], dark: ['Two, radar off. Running dark.'], radar: ['Two, radar on.'],
  there: ['Two, on station at {t}.'], unable: ['Two, unable.'], station: ['Two, kibalti. Taking station {t}.', 'Two, moving. {t}.', 'Kibalti, Two. {t}.'], hold: ['Two, holding here.', 'Two, orbiting this point.'], free: ['Two, weapons free.', 'Two, free to engage.'], rtb: ['Two, heading home. Shalom.', 'Two, returning to Shilo.'],
  launch: ['Shofar One, Shilo Control. Two is launching to you.', 'Shofar One, Shilo. Sending Shofar Two your way.'], none: ['Two, no target like that on my scope.', 'Two, I have no bandit by that name.'], again: ['Two, say again?', 'Two, you were broken. Say again.', 'Two, go ahead.'],
  ack: ['Two, loud and clear.', 'Two, I read you.', 'Two, go ahead.'], steady: ['Two, holding steady.', 'Two, straight and level. Go around.'], stop: ['Two, stopping. Holding here.', 'Two, all stop.', 'Kibalti, Two. Stopped.'], gunsonly: ['Two, guns only.', 'Kibalti, Two. Missiles stay on the rails.'], mslfree: ['Two, missiles free.'], gunsref: ['Two, unable. You have me on guns only.'], radin: ['Two, radiators in.', 'Kibalti, Two. Folding radiators.'], radout: ['Two, radiators out.', 'Kibalti, Two. Radiators coming out.'], notgt: ['Two, no target. Call one.'],
  fox: ['Two, fox two. Missile away on {t}.', 'Two, missile away. Target {t}.'], winchester: ['Two, winchester. No missiles left.'], mslfar: ['Two, unable. {t} is out of missile range.'],
  splash: ['Two, splash one.', 'Two, splash one. {t} is down.'], lost: ['Two is hit. Ejecting!', 'Two, I am going down!'], far: ['Two, closing. {t} is out of jammer range.'] };
function pwSay(kind, t, voice) { const L = PW_ACK[kind]; const i = (PW.said[kind] = ((PW.said[kind] || 0) + 1)) % L.length; aiLine(voice || 'wing', L[i].replace('{t}', pwSpoken(t) || 'the bandit'), true); }
const pwSpoken = t => String(t || '').replace(/ \(visual\)/, '').replace(/^Unknown contact$/, 'the contact').replace(/^Midianite raider$/, 'the raider');   /* BK flight: he said "Unknown contact is mine" */
// CB: where an object is in the world group's own coordinates (the frame S.pos and every fighter's position use). getWorldPosition alone is relative to the
// pilot, because the world group is moved by -S.pos each frame; stations on a ship and scouting went wrong by the pilot's distance from the origin.
function pwWP(o, out) { return o.getWorldPosition(out).sub(world.position); }
function pwUp() { return PW.e && !PW.e.dead && !PW.e.gone; }
function pwSpawn(how) { if (pwUp()) return true; if (clockT - PW.lostT < AI_TAC.wing.recall && PW.lostT > 0) { say('Shilo has no fighter for you yet: ' + Math.ceil(AI_TAC.wing.recall - (clockT - PW.lostT)) + ' s'); return false; }
  if (!PW.e) { const e = wingGidon('Shofar', 'שופר', '2', 2, 4102, true); e.pw = true; PW.rails = (e.obj.userData.rails || []).map(p => { const m = homerMesh('msl'); m.userData.flame.visible = false; m.position.set(...p); e.obj.add(m); return m; }); PW.e = e; PW.c = e.contact; e.contact.cls = 'Gidon fighter, 14 m, your wingman'; }
  const e = PW.e, W = AI_TAC.wing, P = e.obj.position; e.dead = false; e.gone = false; e.down = false; e.hl = e.hlMax; e.sh = e.shMax; e.obj.visible = true; if (!CONTACTS.includes(e.contact)) CONTACTS.push(e.contact); if (!ENTS.includes(e)) ENTS.push(e);
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(S.q);
  if (how === 'follow') P.copy(S.pos).addScaledVector(fwd, -300).add(new THREE.Vector3(60, 10, 0).applyQuaternion(S.q));
  else if (S.pos.distanceTo(BAY.c) > W.spawnFar) P.copy(S.pos).addScaledVector(_pwp.copy(BAY.c).sub(S.pos).normalize(), W.spawnOut);   /* BZ (Tov, BY flight: "Shofar Two just appeared right behind me. It should fly out from Shilo and join me") */
  else P.set(BAY.c.x, BAY.c.y, BAY.mouth + 150);
  e.obj.quaternion.copy(S.q); e.vel.copy(S.vel); e.spd = S.vel.length(); e.w.set(0, 0, 0); e.st = 'patrol'; e.tgt = null; PW.order = 'join'; PW.tgt = null; PW.slot = null; PW.anchor = null; PW.scout = null; e.contact.dark = false; PW.msl = W.msl; (PW.rails || []).forEach(m => { m.visible = true; }); PW.mslLast = 0; PW.pend = null; PW.radOrd = null; PW.inbound = how !== 'follow'; PW.eta = Math.round(P.distanceTo(S.pos) / W.rejoinV);
  log('WINGMAN: Shofar Two up (' + how + '), ' + Math.round(P.distanceTo(S.pos)) + ' m from you' + (PW.inbound ? ', inbound from Shilo, about ' + PW.eta + ' s' : '')); return true; }
// what the pilot means by a target phrase: my target, the lead raider, the nearest raider, Orev 2
function pwHostiles(drone) { return ENTS.filter(x => x.fac === 'mid' && x.kind === 'fighter' && !x.dead && !x.gone && !x.down && (drone || !x.drone) && x.obj.visible !== false); }
function pwTarget(p) { p = (p || '').trim(); const H = pwHostiles(true), near = L => L.slice().sort((a, b) => a.obj.position.distanceTo(S.pos) - b.obj.position.distanceTo(S.pos))[0] || null;
  if (/my target|that one|my lock|this one/.test(p)) { const e = target && target.ent; return e && H.includes(e) ? e : null; }
  const m = p.match(/(?:orev|raider|bandit|hostile|number)\s*(\d)/); if (m) return H.find(x => x.contact && new RegExp('\\b' + m[1] + '$').test(x.contact.name)) || null;
  if (/lead|leader|first/.test(p)) { const R = H.filter(x => !x.drone); return near(R.filter(x => x.tgt && x.tgt.isPlayer)) || near(R) || near(H); }
  if (/near|close|bandit|raider|hostile|drone|him|it\b|them|one/.test(p) || !p) return near(H.filter(x => !x.drone)) || near(H);
  return null; }
const pwName = e => e && e.contact ? known(e.contact).name || e.contact.name : 'the bandit';
// run an order; returns false when it cannot be done now
function pwOrder(o, tgtPhrase, quiet) { let slot = null;
  // BK (BJ flight, 12 Dec): a pause in the middle of an order. "Shofar Two, take station..." waits for "...to my port beam" (pwFollow) in place of guessing
  if (o === 'pend') { PW.pend = String(tgtPhrase || ''); PW.heardT = performance.now(); if (pwUp()) { say('Shofar Two: go ahead'); sound.cue('squelchOn'); } log('WINGMAN: waiting for the rest of the order' + (PW.pend ? ' ("' + PW.pend + '")' : '')); return true; }
  if (o === 'guns_only' || o === 'missiles_free') { if (!pwUp()) return false; PW.gunsOnly = o === 'guns_only'; log('WINGMAN order: ' + (PW.gunsOnly ? 'guns only, missile orders refused until "missiles free"' : 'missiles free')); if (!quiet) pwSay(PW.gunsOnly ? 'gunsonly' : 'mslfree'); return true; }   /* BM (BL flight: "use guns only" was unable) */
  if (o === 'rad_in' || o === 'rad_out') { if (!pwUp()) return false; PW.radOrd = o === 'rad_out'; log('WINGMAN order: radiators ' + (PW.radOrd ? 'out' : 'in')); if (!quiet) pwSay(PW.radOrd ? 'radout' : 'radin'); return true; }   /* BZ (BY flight: "Shofar Two, radiators in" came back as a join and his radiators stayed out) */
  if (o === 'resume') { if (!pwUp()) return pwOrder('join', '', quiet); if (!PW.planning && PW.plan) { log('WINGMAN plan: "' + PW.plan.goal + '" ended by a new order'); PW.plan = null; } PW.anchor = null; PW.scout = null; PW.order = 'join'; PW.tgt = null; PW.holdAt = null; PW.stopSaid = false;
    log('WINGMAN order: resume station' + (PW.slot ? ' ' + PW.slot.say : ', close on the right wing')); if (!quiet) { if (PW.slot) pwSay('station', PW.slot.say); else pwSay('join'); } return true; }   /* BZ (BY flight: "resume station" waited for more words twice): back to the station he last held */
  if (o === 'ack') { if (!pwUp()) return false; log('WINGMAN: radio check answered'); if (!quiet) pwSay('ack'); return true; }
  if (o === 'status') { if (!pwUp()) return false; const e = PW.e, d = Math.round(e.obj.position.distanceTo(S.pos)), hp = Math.round(100 * Math.max(0, e.hl) / e.hlMax);   /* CL: read e.hp, which no ship has, so he always reported 100 percent */
    const line = 'Two, hull ' + (isFinite(hp) ? Math.min(100, hp) : 100) + ' percent, ' + (PW.msl > 0 ? PW.msl + (PW.msl === 1 ? ' missile' : ' missiles') : 'no missiles') + ', ' + (PW.plan ? 'working your order' : PW.order === 'join' ? (d < 1000 ? d + ' metres off you' : (d / 1000).toFixed(1) + ' kilometres off you') : PW.order === 'engage' ? 'engaged' : PW.order === 'cover' ? 'covering you' : PW.order === 'steady' ? 'holding steady' : PW.order === 'stop' ? 'stopped' : PW.order) + (PW.gunsOnly ? ', guns only' : '') + '.';
    log('WINGMAN status: ' + line); if (!quiet) aiLine('wing', line, true); return true; }
  if (o === 'missile') { if (!pwUp()) return false; const e = PW.e, W = AI_TAC.wing, t = (tgtPhrase && pwTarget(String(tgtPhrase))) || (PW.tgt && !PW.tgt.dead && !PW.tgt.gone ? PW.tgt : null) || pwTarget('my target') || pwTarget('lead') || pwHostiles(false).filter(x => x.obj.position.distanceTo(e.obj.position) < W.mslR).sort((a, b) => a.obj.position.distanceTo(e.obj.position) - b.obj.position.distanceTo(e.obj.position))[0] || null;   /* BL: no target named: yours, then the nearest hostile in range */
    if (!t) { if (!quiet) pwSay(tgtPhrase ? 'none' : 'notgt'); return false; } if (PW.gunsOnly) { log('WINGMAN: missile refused, he is on guns only'); if (!quiet) pwSay('gunsref'); return false; } if (!(PW.msl > 0)) { if (!quiet) pwSay('winchester'); return false; }
    const d = e.obj.position.distanceTo(t.obj.position); if (d > W.mslR) { if (!quiet) pwSay('mslfar', pwName(t)); return false; }
    PW.msl--; let off = new THREE.Vector3(0, -1.5, 0); { const hung = (PW.rails || []).filter(m => m.visible), r = hung.find(m => Math.sign(m.position.x) !== (PW.mslLast || 1)) || hung[0]; if (r) { r.visible = false; PW.mslLast = Math.sign(r.position.x); off = r.position.clone(); } }
    launch('msl', e.obj.position.clone().add(off.applyQuaternion(e.obj.quaternion)), new THREE.Vector3(0, 0, -1).applyQuaternion(e.obj.quaternion), e.vel, t, 'wing', 0.4);
    log('WINGMAN order: missile at ' + pwName(t) + ', ' + Math.round(d) + ' m, ' + PW.msl + ' left'); if (!quiet) pwSay('fox', pwName(t)); return true; }
  if (o === 'station') { slot = tgtPhrase && typeof tgtPhrase === 'object' ? tgtPhrase : pwStation(String(tgtPhrase || '')); if (!slot) { if (!quiet && pwUp()) pwSay('again'); return false; } o = 'join'; if (!pwUp() && !pwSpawn('call')) return false; }
  if (o === 'emcon_on' || o === 'emcon_off') { if (!pwUp()) return false; PW.e.contact.dark = o === 'emcon_on'; log('WINGMAN order: radar ' + (PW.e.contact.dark ? 'off' : 'on')); if (!quiet) pwSay(PW.e.contact.dark ? 'dark' : 'radar'); return true; }
  if (o === 'escort' || o === 'scout') { if (!pwUp()) return false; if (!PW.planning && PW.plan) { log('WINGMAN plan: "' + PW.plan.goal + '" ended by a new order'); PW.plan = null; } const c = pwPlace(tgtPhrase && tgtPhrase.name !== undefined ? tgtPhrase.name : tgtPhrase); if (!c) { if (!quiet) pwSay('noplace'); return false; }
    const opt = tgtPhrase && typeof tgtPhrase === 'object' ? tgtPhrase : {}, W = AI_TAC.wing; PW.tgt = null; PW.holdAt = null;
    if (o === 'escort') { PW.order = 'join'; PW.anchor = c; PW.slot = pwMakeSlot(opt.brg || 90, opt.dist || W.escortR, opt.h || 0); }
    else { PW.order = 'scout'; PW.anchor = null; PW.scout = { c, r: clamp(+opt.dist || W.scoutR, 500, 20000), there: false }; }
    log('WINGMAN order: ' + o + ' ' + c.name); if (!quiet) pwSay(o, c.name.replace(/ (\d)(\d)$/, ' $1-$2')); return true; }
  if (!PW.planning && PW.plan) { log('WINGMAN plan: "' + PW.plan.goal + '" ended by a new order'); PW.plan = null; }
  const needT = o === 'engage' || o === 'jam';
  if (o === 'join' && !pwUp()) { if (!pwSpawn('call')) return false; if (!quiet) aiLine('ctlA', 'Shofar One, Shilo Control. Two is launching to you. ' + (PW.eta > 15 ? 'With you in about ' + Math.round(PW.eta / 10) * 10 + ' seconds.' : 'He is right behind you.'), true); return true; }
  if (!pwUp()) { if (!quiet) aiLine('ctlA', 'Shofar One, Shilo. You have no wingman up. Say Shofar Two, join on me.', true); return false; }
  let t = null; if (needT) { t = pwTarget(tgtPhrase); if (!t) { if (!quiet) pwSay('none'); return false; } }
  PW.anchor = null; PW.scout = null;   /* any other order ends an escort or a scout */
  if (o === 'join') PW.slot = slot;   /* plain "join on me" brings him back to the close slot */
  if (slot) { PW.order = 'join'; PW.tgt = null; PW.holdAt = null; log('WINGMAN order: station ' + slot.say + ' (bearing ' + Math.round(slot.b) + ', ' + Math.round(slot.d) + ' m)'); if (!quiet) pwSay('station', slot.say); return true; }
  PW.stopSaid = false; PW.order = o; PW.tgt = t; PW.holdAt = o === 'hold' ? PW.e.obj.position.clone() : null; if (o === 'engage') { PW.e.tgt = t; PW.e.st = 'attack'; PW.e.t = 0; }
  log('WINGMAN order: ' + o + (t ? ' ' + pwName(t) : '')); if (!quiet) pwSay(o, pwName(t)); return true; }
// fixed phrases: they act the moment Whisper hands over the words
// Tov 12 Dec: callsigns are Shofar One (you) and Shofar Two (wingman). A bare "Two, ..." counts only when an order follows (see aiAddr).
// The voice grammar's own tidy-up drops the word Shofar, so the address is read from the words as Whisper wrote them (lower case, no punctuation).
const PW_ADDR = /^(?:(?:shofar|show far|sho far|shoffar|chauffeur|so far|shofer) (?:two|2|to|too)|wingman|wing|shofar(?= (?:take|move|join|engage|cover|close|hold|fire|break|go|form|station|report|respond|acknowledge|maintain|stay)\b))\b[ ,]*(?:a (?=move\b))?/;   /* BL: "Shofar, take station..." with the number dropped is still him (you are One) */
const PW_SOUND = /\b(?:so far|show far|sho far|show for|show our|show bar|show fire|show fur|chop our|chofar|shofa|shoffar|schofar|schofer|shofer|chauffeur|sofar|so for|sh of are|shafar|shaffar|surfar|sirfar|shufar|shofar|chauffer|shilo(?= (?:two|2|ii)\b)|go far(?= (?:to|too|two|2)\b))\b/g;   /* BJ flight: Whisper wrote all of these for "Shofar" (Tov: anything that sounds like shofar is shofar) */
const pwLight = t => String(t).toLowerCase().replace(/[.,!?;:"]/g, ' ').replace(/-/g, ' ').replace(/\s+/g, ' ').trim().replace(PW_SOUND, 'shofar').replace(/\bshofar (?:to|too|tu|ii|2)\b/g, 'shofar two').replace(/^the (?=shofar two\b|wingman\b)/, '')   /* BM: "the show far two" (BL flight) */.replace(/^(?:wing man|wigman|we man|we men|wing men|wingmen|wigmen|women)\b/, 'wingman').replace(/\ba ?stern+(?:n?er)?\b/g, 'astern').replace(/\b(do|does|is|are|ca) ?n[' ]?t\b/g, '$1 not').replace(/\bdon t\b/g, 'do not');
const PW_FAST = [[/^(?:escort|stay with|go with|protect|guard) (.+)$/, 'escort'], [/^(?:scout|recon|check out|go (?:and )?(?:look at|check(?: out)?|scout)) (.+)$/, 'scout'], [/^(?:radar off|go dark|run dark|lights out)$/, 'emcon_on'], [/^(?:radar on|go active|light up)$/, 'emcon_off'],
  [/^(?:join(?: up)?(?: on me)?|form up(?: on me)?|rejoin|on me|come with me|launch|join me|close on me|form on me|break contact|break off|disengage|knock it off|return to formation|come back|cease fire|hold (?:your )?fire|weapons hold|weapons tight|stop (?:shooting|firing|attacking))$/, 'join'], [/^(?:fire|launch|shoot|loose)(?: (?:a|one|1|your|the))? missiles?(?: (?:at|on) (.+))?$/, 'missile'], [/^fox (?:two|2|three|3)$/, 'missile'], [/^(?:cover me|check my six|watch my (?:six|back|tail)|get (?:him|them) off me|help me)\b/, 'cover']   /* the urgent one: extra words after it ("watch my six, I'm going in") still act at once */,
  [/^(?:resume|return to|back to|go back to|take up|retake)(?: your| the| my)? (?:station|position|formation|slot|post)$|^(?:resume|as you were|carry on)$/, 'resume'],
  [/^(?:(?:retract|close|fold|stow|pull in|bring in|tuck in|shut) (?:your |the )?(?:radiators?|rads|panels)(?: in| up)?|(?:radiators?|rads|panels) (?:in|closed?|folded?|stowed|away|up|retracted))$/, 'rad_in'], [/^(?:(?:deploy|extend|open|dump|unfold|spread|put out|pop) (?:your |the )?(?:radiators?|rads|panels)(?: out)?|(?:radiators?|rads|panels) (?:out|open|deployed|extended|unfolded))$/, 'rad_out'],
  [/^(?:(?:use )?guns only|(?:use )?(?:only )?(?:your )?guns|no missiles|save your missiles|hold your missiles)$/, 'guns_only'], [/^(?:missiles free|missiles are free|you may use missiles|use (?:your )?missiles)$/, 'missiles_free'],
  [/^(?:engage|attack|take|hit|kill|shoot|go for|splash)\s*(.*)$/, 'engage'], [/^jam\s+(.+)$/, 'jam'], [/^(?:hold|hold here|orbit|orbit here)$/, 'hold'],
  [/^(?:stop|halt|freeze|full stop|all stop)$|^(?:stop (?:here|there|moving|now|following|your (?:ship|engines?))|come to a (?:full |complete )?stop|stand still|stay still|hold still|stay put|stay (?:where you are|there|here)|hold position|do not move|cut (?:your )?(?:speed|engines?|throttle)|kill (?:your )?(?:speed|engines?)|zero (?:speed|throttle)|park (?:it|here)|do not (?:keep|hold) station|do not follow|wait (?:here|there))\b/, 'stop'],   /* BM (BL flight: hold-still asked seven ways) */
  [/^(?:maintain (?:your )?(?:position|station|course|heading|speed)|stay steady|hold (?:steady|your (?:course|heading)|course|heading)|steady|fly straight|straight and level|do not (?:maneuver|manoeuvre|turn)|stop (?:maneuvering|manoeuvring|turning)|no (?:maneuvering|manoeuvring|maneuvers))\b/, 'steady'],
  [/^(?:respond|acknowledge|radio check|comm check|do you (?:read|copy)(?: me)?|are you (?:there|with me|up)|how (?:do you )?(?:copy|read)(?: me)?|say something|check in|you there|copy)$/, 'ack'], [/^(?:report|say|what is your|give me(?: a| your)?) ?(?:your )?(?:status|state|fuel state|condition)(?: report)?$|^status(?: report)?$|^how are you(?: doing)?$/, 'status'],
  [/^(?:weapons free|free hunt|clear to engage|engage at will|you are free|go hunting)$/, 'free'], [/^(?:go home|rtb|return to base|head (?:home|back)|go back to shilo|land|recover|bingo|land at shilo|return to shilo|commence landing|proceed home|proceed to shilo|go land|you are dismissed|dismissed|return home|break off (?:and )?(?:return|go|head) (?:home|to base|to shilo)|break off return home|go back home|back to base|back to shilo|head for home|you can go home|go on home)$/, 'rtb']];
const PW_REMARK = /^(?:you are|you re|youre|you were|you seem|why|i am|i m|i see|i think|that is|that was|good|nice|thanks|thank you|todah|finally|well done|there you are)\b/;
const PW_STEADY_I = PW_FAST.findIndex(x => x[1] === 'steady'), PW_STOP_I = PW_FAST.findIndex(x => x[1] === 'stop');
function pwFast(t, addressed) { if (addressed && aiReady() && !AI.bad && /^(?:protect|guard|defend|clear|sweep|patrol|keep|make sure|find|hunt|deal with|handle|take care of|look after)\b/.test(t)) return null;   /* a general order: the AI plans it (pwReplan) */
  if (addressed) { if (!t) return { o: 'pend', tp: '' };   /* his name alone: wait for the order */
    if (PW_REMARK.test(t)) return null;   /* BL: a remark to him ("you are still in front of me") is talk for the AI, never a station order */
    for (const o of ['resume', 'rad_in', 'rad_out', 'rtb']) if (PW_FAST.find(x => x[1] === o)[0].test(t)) return { o, tp: '' };   /* BZ: read before the station words, so "resume station" is never a half-said station order */
    if (PW_FAST[PW_STOP_I][0].test(t)) return { o: 'stop', tp: '' };
    { const m = t.match(PW_FAST[PW_STEADY_I][0]); if (m) return { o: 'steady', tp: '' }; }   /* "maintain position": before the station words are read */
    if ((/\b(?:wingman|wing|normal|usual|default) (?:position|station)\b/.test(t) || /\b(?:station|position) on my wing\b/.test(t)) && !/\d|\b(?:aft|astern|behind|ahead|front|port|starboard|left|right|high|low|above|below)\b/.test(t)) return { o: 'join', tp: '' };
    const st = pwStation(t); if (st) return { o: 'station', tp: st };
    if (/\b(?:station|position|formation)\b/.test(t) || /\b(?:to|at|off|on) my$/.test(t)) { if (aiReady() && !AI.bad && !/\b(?:station|position|formation|my|at|to|off|on|the|a)$/.test(t)) return null;   /* BL: a whole sentence the parser cannot place goes to the AI in place of waiting ("take station a stern of me") */
      return { o: 'pend', tp: t }; } }   /* "take station" with no place yet: never an engage */
  for (const [re, o] of PW_FAST) { const m = t.match(re); if (!m) continue; if (o === 'jam' && !addressed && !/raider|bandit|orev|lead|my target|hostile/.test(m[1])) return null;   /* "jam track" and friends stay yours */
    if ((o === 'escort' || o === 'scout' || o === 'missile' || o === 'steady' || o === 'stop' || o === 'guns_only' || o === 'missiles_free' || o === 'ack' || o === 'status' || o === 'resume' || o.startsWith('rad_') || o.startsWith('emcon')) && !addressed) return null;
    return { o, tp: m[1] || '' }; } return null; }
// his flying: orders above, the fighter AI below for the fighting
const _pwq = new THREE.Quaternion(), _pwp = new THREE.Vector3();
function pwSlot(out) { const W = PW.slot || AI_TAC.wing, a = PW.anchor && PW.anchor.obj; if (!a) return out.set(W.right, W.up, W.back).applyQuaternion(S.q).add(S.pos);
  pwWP(a, _pwp); a.getWorldQuaternion(_pwq); return out.set(W.right, W.up, W.back).applyQuaternion(_pwq).add(_pwp); }
// a ship, station or gate by name, for escort and scout ("Zevulun 72", "gate three", "Yehoshua")
function pwPlace(name) { let n = String(name || '').toLowerCase().replace(/-/g, ' ').replace(/\b(one|two|three|four|five|six|seven|eight|nine)\b/g, w => PW_NUM[w]).replace(/(\d) (\d)\b/g, '$1$2').replace(/\s+/g, ' ').trim(); if (!n) return null;
  const gm = n.match(/\bgate (\d)\b/); if (gm && gates[+gm[1] - 1]) return { name: 'Lane gate ' + gm[1], obj: gates[+gm[1] - 1] };   /* only gate 1 is on the contact list; the lane has nine */
  const ok = c => c.obj && c.obj.visible !== false && !(c.ent && (c.ent.dead || c.ent.gone || c.ent.pw)), nm = c => c.name.toLowerCase();
  return CONTACTS.find(c => ok(c) && nm(c) === n) || CONTACTS.find(c => ok(c) && (nm(c).includes(n) || n.includes(nm(c)))) || (/gate (\d)/.test(n) ? CONTACTS.find(c => ok(c) && nm(c) === 'lane gate ' + n.match(/gate (\d)/)[1]) : null) || (/shilo|station/.test(n) ? CONTACTS.find(c => /shilo station/i.test(c.name)) : null) || null; }
// "take station 1000 metres off my starboard rear quarter" (Tov, 12 Dec): a slot at any bearing, distance and height, held as you manoeuvre.
// Bearing is clockwise from your nose: 0 ahead, 90 starboard beam, 135 starboard quarter, 180 astern, 270 port beam.
const PW_DIRS = ['ahead', 'starboard bow', 'starboard beam', 'starboard quarter', 'astern', 'port quarter', 'port beam', 'port bow'];
function pwMakeSlot(brg, dist, h) { const W = AI_TAC.wing, d = clamp(+dist || 0, W.stationMin, W.stationMax), b = (((+brg || 0) % 360) + 360) % 360, r = b * Math.PI / 180, up = clamp(+h || 0, -d, d);
  return { right: Math.sin(r) * d, back: -Math.cos(r) * d, up: up || (b === 180 || b === 0 ? 0 : W.up), d, b,
    say: (d >= 1000 ? +(d / 1000).toFixed(1) + (d === 1000 ? ' kilometre' : ' kilometres') : Math.round(d) + ' metres') + ', ' + PW_DIRS[Math.round(b / 45) % 8] + (up > 0 ? ', high' : up < 0 ? ', low' : '') }; }
const PW_NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };
function pwStation(t, loose) { const strong = /\b(station|position|formation|echelon|trail|abeam|astern|o ?clock|close up|closer|tighten up|tuck in|spread out|loosen up|open up|take the lead|lead me|in front of me)\b/.test(t), weak = /\b(off my|on my|to my|behind me|ahead of me|below me|above me)\b/.test(t) && (/\b(starboard|port|left|right|rear|six|nose)\b/.test(t) || /\d/.test(t));
  if (!strong && !weak && !loose) return null;
  const W = AI_TAC.wing, cur = PW.slot || W, curD = Math.hypot(cur.right, cur.back, cur.up), curB = (Math.atan2(cur.right, -cur.back) * 180 / Math.PI + 360) % 360;
  let x = t.replace(/(\d) (\d{3})\b/g, '$1$2').replace(/\bhalf a (?:kilometer|kilometre|klick|k)\b/, '500 m').replace(/\b(?:a|one) (?:kilometer|kilometre|klick)\b/, '1000 m')
    .replace(/\b(a|one|two|three|four|five|six|seven|eight|nine) thousand\b/, (m, w) => (PW_NUM[w] || 1) * 1000 + ' m').replace(/\b(a|one|two|three|four|five|six|seven|eight|nine) hundred\b/, (m, w) => (PW_NUM[w] || 1) * 100 + ' m')
    .replace(/\b(ten|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety) (met|m\b)/, (m, w, u) => ({ ten: 10, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 })[w] + ' ' + u);
  // BK: every "N o'clock" comes out before the distance is read (Whisper repeated a sentence on the BJ flight and the second "12" became 12 km)
  let b = null; const CK = /\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve) o ?clock\b/g, ck = CK.exec(x); if (ck) { b = ((+ck[1] || PW_NUM[ck[1]]) % 12) * 30; x = x.replace(CK, ' '); }
  const side = /\b(starboard|right)\b/.test(x) ? 1 : /\b(port|left)\b/.test(x) ? -1 : 0;
  if (b === null) b = side && /\b(bow|forward|front|ahead)\b/.test(x) ? (360 + side * 45) % 360 : side && /\b(quarter|quarters|corridor|rear|aft|behind|back)\b/.test(x) ? 180 - side * 45 : side ? (360 + side * 90) % 360
    : /\b(astern|behind|trail|aft|rear|my six)\b/.test(x) ? 180 : /\b(ahead|in front|take the lead|lead me|nose)\b/.test(x) ? 0 : null;
  const dm = x.match(/\b(\d+(?:\.\d+)?) ?(km|kilometers?|kilometres?|klicks?|k|m|meters?|metres?)?\b/); let d = null; if (dm) { d = +dm[1]; if (/^k/.test(dm[2] || '') || (!dm[2] && d < 10)) d *= 1000; }
  if (/\b(close up|closer|tighten up|tuck in)\b/.test(t)) return pwMakeSlot(b === null ? curB : b, d === null ? Math.max(W.stationMin, Math.min(Math.hypot(W.right, W.back), curD * 0.5)) : d, 0);   /* "close up to 50 metres" keeps the 50 */
  if (/\b(spread out|loosen up|open up)\b/.test(t)) return pwMakeSlot(b === null ? curB : b, d === null ? curD * 3 : d, 0);
  if (b === null && d === null) return null;
  const up = /\b(high|above|over me)\b/.test(x) ? 1 : /\b(low|below|under me)\b/.test(x) ? -1 : 0, dist = d === null ? Math.min(curD, 300) : d;   /* no distance spoken: stay as near as now, never farther than 300 m */
  return pwMakeSlot(b === null ? curB : b, dist, up * dist * W.stackShare); }
// words that follow a call to him inside followS seconds belong to the same order
function pwFollow(n) { if ((!pwUp() && PW.pend == null) || !PW.heardT || performance.now() - PW.heardT > AI_TAC.wing.followS * 1000) return null;
  if (PW.pend != null) return ('Shofar Two, ' + PW.pend + ' ' + n).replace(/\s+/g, ' ');
  if (PW_REMARK.test(n)) return null;   /* BL: a remark after an order is talk, never the rest of the order */
  if (pwStation(n, true)) return 'Shofar Two, take station ' + n;
  const fp = pwFast(n, true); return fp && /^(join|cover|hold|free|rtb|missile|station|steady|stop|guns_only|missiles_free|resume|rad_in|rad_out)$/.test(fp.o) ? 'Shofar Two, ' + n : null; }
// BK formation hold (Tov on the BJ flight: "he should stay tight", "he's upside down"): near his slot he stops flying like a separate aircraft.
// He takes your velocity plus the slot's own motion and a closing term, and rolls to your attitude, so he turns, rolls and pulls with you.
const _pwS = new THREE.Vector3();
function pwHold(e, dt) { const W = AI_TAC.wing, P = e.obj.position, s = pwSlot(_pw1), d = P.distanceTo(s), lock = Math.max(W.lockR, (PW.slot ? PW.slot.d : 200) * 0.3);
  if (d > lock) { PW.locked = false;   /* BL (BK flight: he never reached his slot behind a lead at 260 m/s, and flew wings-level to the world while the lead was rolled): outside the hold he flies your velocity plus a closing speed straight at the slot, with your "up" */
    /* CK (CJ flight, 2023 s: "station 20 m ahead" then "5 km ahead" while you coasted at 1,101 m/s; he flew straight at the new slot, through you, and the hit killed you both;
       BY had the same death after a 22 m order). Seen from your ship he moves along the line to his slot, so when that line passes within passR of you he aims first
       for a point passR out to the side, and goes on to the slot once he is past you. */
    { const a = _pw3.copy(P).sub(S.pos), b = _pw4.copy(s).sub(S.pos), ab = b.sub(a), L2 = ab.lengthSq(); if (L2 > 1) { const k = -a.dot(ab) / L2;
      if (k > 0 && k < 1) { const c = a.addScaledVector(ab, k), cl = c.length(); if (cl < W.passR) { if (cl < 0.5) c.set(0, 1, 0).applyQuaternion(S.q); else c.divideScalar(cl); s.copy(S.pos).addScaledVector(c, W.passR * 1.3); if (!PW.passSaid || clockT - PW.passSaid > 10) { PW.passSaid = clockT; log('WINGMAN: going round you to reach his slot (his straight path passed ' + Math.round(cl) + ' m from you)'); } } } } }
    const cv = Math.min(d * W.rejoinK, W.rejoinV), tv = _pw2.copy(s).sub(P).multiplyScalar(cv / Math.max(1, P.distanceTo(s))).add(S.vel), dv = tv.sub(e.vel), a = W.rejoinA * dt; if (dv.length() > a) dv.setLength(a); e.vel.add(dv); P.addScaledVector(e.vel, dt);
    { const r = _pw2.copy(P).sub(S.pos), rl = r.length(); if (rl < W.keepOut && rl > 0.1) P.copy(S.pos).addScaledVector(r, W.keepOut / rl); }
    e.spd = e.vel.length(); if (e.spd > 5) { _pwm.lookAt(_pw2.set(0, 0, 0), _pw3.copy(e.vel), _pw4.set(0, 1, 0).applyQuaternion(S.q)); _pwq2.setFromRotationMatrix(_pwm); e.obj.quaternion.slerp(_pwq2, 1 - Math.exp(-dt * W.rejoinTurn)); }
    e.w.set(0, 0, 0); e.calm = true; fighterAvoid(e, dt);
    if ((PW.formT = (PW.formT || 0) - dt) < 0) { PW.formT = 10; log('WINGMAN rejoin: ' + Math.round(d) + ' m from his slot, closing at ' + Math.round(cv) + ' m/s'); }
    return true; }
  const sv = _pw2.set(0, 0, 0); if (PW.locked && dt > 1e-4) { sv.copy(s).sub(_pwS).divideScalar(dt); const m = S.vel.length() + 250; if (sv.length() > m) sv.setLength(m); } else sv.copy(S.vel); _pwS.copy(s);
  /* BZ (BY headset flight, 15 Dec: "Shofar Two is stuttering back and forth", and he rammed the lead twice from a 20 m slot): the closing term used to measure his gap from where he stood LAST frame to where the slot is THIS frame,
     so one frame of the lead's travel (15 to 25 m at 513 m/s, changing with the frame time) counted as a gap and he sat that far ahead of his slot, shaking. Now he is first carried with the slot, and only what is left is closed. */
  P.addScaledVector(sv, dt); const to = s.sub(P), d2 = to.length(), stp = Math.min(d2 * W.lockK * dt, W.lockV * dt, d2); e.vel.copy(sv); if (d2 > 1e-3) { P.addScaledVector(to, stp / d2); if (dt > 1e-4) e.vel.addScaledVector(to, stp / d2 / dt); } { const r = _pw3.copy(P).sub(S.pos), rl = r.length(); if (rl < W.keepOut && rl > 0.1) P.copy(S.pos).addScaledVector(r, W.keepOut / rl); }   /* a slot that swings across the lead (a snap roll) takes him round the lead, never through */   /* never past the slot in one step, however long the frame */
  { const r = _pw2.copy(P).sub(S.pos), rl = r.length(); if (rl < W.keepOut) { if (rl < 0.1) r.set(0, 1, 0).applyQuaternion(S.q); else r.divideScalar(rl); P.copy(S.pos).addScaledVector(r, W.keepOut); } }   /* a slot that swings to your other side takes him round you, never through you */
  e.obj.quaternion.slerp(S.q, 1 - Math.exp(-dt * W.lockTurn)); e.spd = e.vel.length(); e.w.set(0, 0, 0); e.calm = true; PW.locked = true; PW.lockT = clockT;
  if ((PW.formT = (PW.formT || 0) - dt) < 0) { PW.formT = 10; log('WINGMAN formation: ' + Math.round(pwSlot(_pw3).distanceTo(P)) + ' m off his slot, attitude ' + Math.round(e.obj.quaternion.angleTo(S.q) * 180 / Math.PI) + ' deg off yours'); }
  return true; }
const _pw1 = new THREE.Vector3(), _pw2 = new THREE.Vector3(), _pw3 = new THREE.Vector3(), _pw4 = new THREE.Vector3(), _pwm = new THREE.Matrix4(), _pwq2 = new THREE.Quaternion();
function pwFly(e, dt) { const W = AI_TAC.wing, P = e.obj.position;
  if ((S.docked && !PW.plan) || S.dead) { if (PW.order !== 'rtb') { PW.order = 'rtb'; log('WINGMAN: you are down, Shofar Two recovers'); } }
  if (PW.inbound && P.distanceTo(S.pos) < W.inboundR) { PW.inbound = false; log('WINGMAN: Shofar Two joined from Shilo'); }
  if (PW.order === 'join' && !PW.anchor && !PW.inbound && P.distanceTo(S.pos) > W.catchUp && !raid.active) { P.copy(S.pos).addScaledVector(_pw1.set(0, 0, 1).applyQuaternion(S.q), W.catchTo); e.vel.copy(S.vel); e.spd = S.vel.length(); e.obj.quaternion.copy(S.q); }
  if (PW.tgt && (PW.tgt.dead || PW.tgt.gone)) { if (PW.tgt.dead && (PW.order === 'engage' || e.lastKill === PW.tgt)) pwSay('splash', pwName(PW.tgt)); log('WINGMAN: ' + pwName(PW.tgt) + ' gone, back to cover'); PW.order = 'cover'; PW.tgt = null; }
  if (PW.anchor && (PW.anchor.obj.visible === false || (PW.anchor.ent && (PW.anchor.ent.dead || PW.anchor.ent.gone)))) { log('WINGMAN: ' + PW.anchor.name + ' is gone, rejoining'); PW.anchor = null; PW.slot = null; pwSay('join'); }
  if (PW.order === 'scout' && PW.scout) { const sc = PW.scout; pwWP(sc.c.obj, _pwp); const d = P.distanceTo(_pwp);
    if (!sc.there && d < sc.r) { sc.there = true; PW.holdAt = P.clone(); const n = pwHostiles(false).filter(x => x.obj.position.distanceTo(P) < EW_RADAR).length;
      log('WINGMAN: on station at ' + sc.c.name + ', ' + n + ' hostile' + (n === 1 ? '' : 's') + ' inside ' + EW_RADAR / 1000 + ' km'); aiLine('wing', 'Two, on station at ' + sc.c.name.replace(/ (\d)(\d)$/, ' $1-$2') + '. ' + (n ? n + (n === 1 ? ' hostile' : ' hostiles') + ' in sight.' : 'Scope is clear.'), true); }
    if (!sc.there) { e.tgt = null; e.st = 'patrol'; e.calm = true; flyFighter(e, dt, _pw2.copy(_pwp).sub(P).normalize(), W.maxSpd); fighterAvoid(e, dt); return true; } }
  let fight = null;
  if (PW.order === 'engage') fight = PW.tgt;
  else if (PW.order === 'cover') { const H = pwHostiles(false).filter(x => x.obj.position.distanceTo(S.pos) < W.coverR); fight = H.find(x => x.tgt && x.tgt.isPlayer) || H.sort((a, b) => a.obj.position.distanceTo(S.pos) - b.obj.position.distanceTo(S.pos))[0] || null; }
  else if (PW.order === 'free') { const H = pwHostiles(false); fight = H.sort((a, b) => a.obj.position.distanceTo(P) - b.obj.position.distanceTo(P))[0] || null; }
  if (fight) { e.tgt = fight; if (e.st === 'patrol') e.st = 'attack'; e.t = 0; return false; }   // the normal fighter AI flies the fight
  e.tgt = null; e.st = 'patrol';
  let want, spd;
  if (PW.order === 'rtb') { const m = _pw1.set(BAY.c.x, BAY.c.y, BAY.mouth + 200); want = _pw2.copy(m).sub(P); const d = want.length(); want.normalize(); spd = 300;
    if (d < 400 || (S.docked && P.distanceTo(S.pos) > 3000)) { e.obj.visible = false; e.gone = true; e.down = true; const i = CONTACTS.indexOf(e.contact); if (i >= 0) CONTACTS.splice(i, 1); if (target === e.contact) target = null; log('WINGMAN: Shofar Two recovered at Shilo'); } }
  else if (PW.order === 'stop') { PW.locked = false; const v = e.vel.length(); if (v > 0.5) e.vel.multiplyScalar(Math.max(0, 1 - W.stopA * dt / v)); else e.vel.set(0, 0, 0); P.addScaledVector(e.vel, dt); e.spd = e.vel.length(); e.w.multiplyScalar(Math.exp(-dt * 3)); e.calm = true;
    if (!PW.stopSaid && e.spd < 0.5) { PW.stopSaid = true; log('WINGMAN stopped: at rest ' + Math.round(P.distanceTo(S.pos)) + ' m from you'); } return true; }   /* BM "stop": brakes to rest and keeps his attitude until the next order */
  else if (PW.order === 'steady') { PW.locked = false; if (e.vel.length() < 60) e.vel.copy(_pw1.set(0, 0, -1).applyQuaternion(e.obj.quaternion)).multiplyScalar(60); P.addScaledVector(e.vel, dt); e.spd = e.vel.length(); e.w.multiplyScalar(Math.exp(-dt * 3)); e.calm = true; fighterAvoid(e, dt); return true; }   /* BL "maintain position, I will go around you": straight line, constant speed, no turning, so you can fly round him */
  else if (PW.order === 'hold' || PW.order === 'scout') { const c = PW.holdAt || P, r = _pw2.copy(P).sub(c); r.y = 0; const d = r.length() || 1; r.divideScalar(d); want = _pw1.set(-r.z, 0, r.x).addScaledVector(r, (1200 - d) / 800).normalize(); spd = 200; }
  else { // join, and jam (he jams from formation, closing only when out of range)
    if (PW.order === 'jam' && PW.tgt && P.distanceTo(PW.tgt.obj.position) > W.jamR) { want = _pw2.copy(PW.tgt.obj.position).sub(P).normalize(); spd = W.maxSpd; if (!PW.farSaid) { PW.farSaid = true; pwSay('far', pwName(PW.tgt)); } }
    else if ((PW.order === 'join' || PW.order === 'cover') && !PW.anchor && pwHold(e, dt)) return true;
    else { PW.locked = false; const anc = PW.anchor, s = pwSlot(_pw1); let av = S.vel, aq = S.q;
      if (anc) { pwWP(anc.obj, _pwp); if (!PW.aPrev || PW.aFor !== anc) { PW.aPrev = _pwp.clone(); PW.aVel = new THREE.Vector3(); PW.aFor = anc; } PW.aVel.lerp(_pw2.copy(_pwp).sub(PW.aPrev).divideScalar(Math.max(dt, 1e-3)), 0.1); PW.aPrev.copy(_pwp); av = PW.aVel; aq = anc.obj.getWorldQuaternion(_pwq); }
      s.addScaledVector(av, 0.8); const to = _pw2.copy(s).sub(P), d = to.length(), va = av.length(), near = PW.slot ? Math.max(60, PW.slot.d * 0.05) : 60;
      if (d < near) { want = _pw2.set(0, 0, -1).applyQuaternion(aq); spd = Math.max(va, anc ? 20 : 0); }
      else { const c = to.multiplyScalar(Math.min(d * 0.35, 260) / d);   // closing velocity toward the slot
        if (va > 80) { const vh = _pw1.copy(av).divideScalar(va), ca = c.dot(vh); if (ca < -0.6 * va) c.addScaledVector(vh, -0.6 * va - ca); }   // a slot behind: slow down and let it come, no turning back
        want = c.add(av); spd = clamp(want.length(), anc ? 20 : 60, W.maxSpd); want.normalize(); } } }
  e.calm = PW.order !== 'jam'; flyFighter(e, dt, want, spd); fighterAvoid(e, dt); return true; }
/* BM: his thruster blocks flash with turning and with changes of speed */
function pwPuff(e, dt) { const P = e.obj.userData.puffs; if (!P) return; const sp = e.vel.length(), acc = Math.abs(sp - (e.puffV ?? sp)) / Math.max(dt, 1e-3); e.puffV = sp;
  const k = clamp((e.w ? e.w.length() : 0) * 1.6 + acc / 60, 0, 1), on = k > 0.08 ? k * (0.55 + 0.45 * Math.random()) : 0; for (const g of P) g.material.opacity += (on - g.material.opacity) * Math.min(1, dt * 14); }
{ const f = aiFighter; aiFighter = function (e, dt) { if (e.pw && !e.dead && !e.gone) { pwPuff(e, dt); PW.radT = clamp((PW.radT ?? 0) + ((PW.radOrd ?? EW.rad) ? 1 : -1) * dt / AI_TAC.wing.radMove, 0, 1); radPose(e.obj.userData.rad, PW.radT); }   /* BZ: his radiators follow yours until he is told otherwise */ if (e.pw) { if (e.dead) { if (!e.deadSaid) { e.deadSaid = true; pwSay('lost'); PW.lostT = clockT; PW.tgt = null; log('WINGMAN: Shofar Two shot down'); } return; } e.deadSaid = false; if (e.gone) return; if (pwFly(e, dt)) return; }
    if (e.cmd && e.fac === 'mid') { if (rcFly(e, dt)) return; }
    return f(e, dt); }; }
// his jammer, against the raider he was told to jam
function pwJamming(x) { return pwUp() && PW.order === 'jam' && PW.tgt === x && PW.e.obj.position.distanceTo(x.obj.position) < AI_TAC.wing.jamR; }
{ const f = ewAimErr; ewAimErr = function (e) { const v = f(e); return pwJamming(e) ? v * AI_TAC.wing.jamAim : v; }; }
{ const f = ewOwn; ewOwn = function (e) { const k = f(e); if (k === 'RDR' && AI_TAC.wing.jamBlindRadar && pwJamming(e)) { const R = ewRanges(), d = e.obj.position.distanceTo(S.pos); return d < R.ir ? 'IR' : d < R.eo ? 'EO' : d < R.heard ? 'HEARD' : null; } return k; }; }
// the start-page tick: he follows you out of the bay; after you land he comes home with you, and follows you out again next time
let pwWas = true; function pwAuto() { const inBay = S.docked || insideBay(S.pos, 0) || !!BAY.phase || (typeof YB !== 'undefined' && (YB.phase || yInside(0)));
  if (PW.auto && pwWas && !inBay && !S.dead && !TUT.on && !pwUp() && clockT - PW.lostT > AI_TAC.wing.recall) { if (pwSpawn('follow')) { log('WINGMAN: followed you out'); setTimeout(() => pwSay('join'), 1500); } }
  pwWas = inBay; }
// BK: cockpit phrases the BJ flight missed. Either the game acts here, or the words are re-spelled the way the grammar knows them.
const pwShipFix = t => String(t).replace(/\b(?:zevulan|zevulin|zevulon|zebulun|zebulon|zebulan|zevalon|zevelon|evulon|evulun|evulan|the vulon|zev ulun)\b/g, 'zevulun').replace(/\b(?:yoshua|yoshuah|yahshua|yehosua|yeshuah|joshua)\b/g, 'yehoshua');
function pwCockpit(heard) { const l = String(heard).toLowerCase().replace(/[,!?;:"]/g, ' ').replace(/\.(?!\d)/g, ' ').replace(/\s+/g, ' ').trim(); let m;
  if ((m = l.match(/^(?:track|select|find|target|lock on|lock)\s+(.+)$/)) && /^(?:my )?(?:shofar two|wingman)$/.test(pwLight(m[1]))) return { label: 'target Shofar Two', run() { if (!pwUp()) { say('Shofar Two is not up'); return; } target = PW.e.contact; sound.cue('radar'); say('Target: Shofar Two'); drawList(); } };
  if (/^lock(?: on)?$|^(?:engage|attack|lock on|lock)(?: the)?(?: nearest| closest)? (?:threat|hostile|bandit|raider)$/.test(l)) return { alt: 'track nearest threat' };   /* BL: "Computer lock", "Computer engage threat" (BK flight). The computer tracks; you fire. */ if ((m = l.match(/^lock on (.+)$/))) return { alt: 'track ' + m[1].replace(/\b(?:shilop|shiloh|shylo|see[- ]?lope|sea[- ]?lope|she[- ]?lo)\b/, 'shilo') };
  if (/^(?:attract|a track|at track|track|attack|target)(?: the)? (?:nearest|closest) (?:enemy|enemies|hostile|bandit|threat|raider)$/.test(l)) return { alt: 'track nearest threat' };   /* BM: "attract nearest enemy" (BL flight) */
  if ((m = l.match(/^(?:track|select|finds?|find the|target|lock on|lock) (.+)$/))) { const nm = pwShipFix(m[1]); if (/zevulun|benayahu|yoav|kinor/.test(nm)) { const c = pwPlace(nm); if (c && CONTACTS.includes(c)) return { label: 'target ' + c.name, run() { target = c; sound.cue('radar'); say('Target: ' + c.name); drawList(); } }; } }   /* BM: "finds Evulon" (BL flight): ships by name */
  if (/^(?:tracking|track|target|targeting) off$|^stop track(?:ing)?$|^untrack$/.test(l)) return { alt: 'drop target' };
  if (/^(?:stop|cancel|end|break off) intercept$|^intercept off$/.test(l)) return { label: 'intercept off', run() { if (S.match) toggleMatch(); else say('Intercept is off'); } };
  if ((m = l.match(/^(?:set )?radar (?:range )?(?:to )?(\d+)(?:\.0)? ?(?:km|k|kilometers?|kilometres?)?(?: range)?$/))) return { alt: 'radar range ' + m[1] };
  if ((m = l.match(/^(jam (?:track|seeker|link|radar)) on$/))) return { alt: m[1] };
  if (/\b(?:shilop|shiloh|shylo|see[- ]?lope|sea[- ]?lope|she[- ]?lo)\b/.test(l)) return { alt: l.replace(/\b(?:shilop|shiloh|shylo|see[- ]?lope|sea[- ]?lope|she[- ]?lo)\b/g, 'shilo') };
  return null; }
// ----- 1 and 2: who are you talking to -----
const AI_SHIPS = { yehoshua: { re: /(yehoshua|yoshua|yoshuah|yahshua|yehosua)/, name: 'Yehoshua', voice: 'yehoshua', who: 'the battleship Yehoshua (deck and bridge; holds station east of Shilo; refit bay on the middle deck for Shofar One)' },
  benayahu: { re: /(benayahu|benaiah|ben a yahu|ben ayahu|benny yahoo)/, name: 'Benayahu', voice: 'benayahu', who: 'the frigate Benayahu, moored at Shilo\'s arm' },
  yoav: { re: /(yoav|joab|yo av|yoab)/, name: 'Yoav', voice: 'yoav', who: 'the cruiser Yoav, Yehoshua\'s escort' },
  zev71: { re: /((?:zevulun|zebulun|zevulon|zevulan|zevulin|zebulon|evulon|evulun) )?(seven one|7 1|71)\b/, name: 'Zevulun 71', voice: 'zev71', who: 'the hauler Zevulun seven-one, a civilian cargo crew' },
  zev72: { re: /((?:zevulun|zebulun|zevulon|zevulan|zevulin|zebulon|evulon|evulun) )?(seven two|7 2|72)\b/, name: 'Zevulun 72', voice: 'zev72', who: 'the hauler Zevulun seven-two, a civilian cargo crew' },
  zev73: { re: /((?:zevulun|zebulun|zevulon|zevulan|zevulin|zebulon|evulon|evulun) )?(seven three|7 3|73)\b/, name: 'Zevulun 73', voice: 'zev73', who: 'the hauler Zevulun seven-three, a civilian cargo crew' },
  kinor: { re: /(kinor|keener|kino|kenor|kinnor)/, name: 'Kinor 1', voice: 'kinor', who: 'Kinor flight lead, two Gidons on patrol (they fly dark and prefer quiet radio)' } };
function aiAddr(n, raw) { const head = n.split(' ').slice(0, 4).join(' ');
  const lr = pwLight(raw), me = /^(?:this is )?(?:(?:shofar|show far|sho far) )?(?:one|1|won)\b[ ,]*/;
  if (PW_ADDR.test(lr)) return { to: 'wing', rest: vcNorm(lr.replace(PW_ADDR, '').replace(me, '')).replace(me, '').trim() };
  if (/^(?:two|2) /.test(n) && !/^(?:two|2) o ?'? ?clock/.test(n)) { const rest = n.replace(/^(?:two|2) /, '').replace(me, '').trim(); if (pwFast(rest, true)) return { to: 'wing', rest }; }
  if (/^(?:\S+ )?(?:instructor|coach|teacher)\b/.test(n)) return { to: 'ins' };
  for (const [k, s] of Object.entries(AI_SHIPS)) if (new RegExp('^(?:\\S+ ){0,1}' + s.re.source).test(head)) return { to: k };
  if (typeof INS !== 'undefined' && INS.id && /\?\s*$/.test(raw) && n.split(' ').length >= 3) return { to: 'ins' };   // a question during a training flight
  return null; }
function aiContacts() { const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(S.q), up = new THREE.Vector3(0, 1, 0).applyQuaternion(S.q), L = [];
  for (const c of CONTACTS) { if (!c.obj || c.obj.visible === false || c.plan === 'gate') continue; const p = c.obj.getWorldPosition ? pwWP(c.obj, new THREE.Vector3()) : c.obj.position, v = p.clone().sub(S.pos), d = v.length(); if (d > 60000 || d < 1) continue;
    const e = c.ent, h = v.clone().addScaledVector(up, -v.dot(up)), clock = ((Math.round(Math.atan2(h.clone().cross(fwd).dot(up), h.dot(fwd)) / (Math.PI / 6)) + 12) % 12) || 12;
    L.push({ d, s: (c.name) + (e && e.fac === 'mid' ? ' (hostile' + (e.hl < e.hlMax ? ', hull ' + Math.round(100 * e.hl / e.hlMax) + '%' : '') + (e.tgt && e.tgt.isPlayer ? ', on you' : '') + ')' : '') + ': ' + (d / 1000).toFixed(1) + ' km, ' + clock + " o'clock" }); }
  return L.sort((a, b) => a.d - b.d).slice(0, 14).map(x => x.s).join('; '); }
const AI_ACT_SCHEMA = { type: 'object', additionalProperties: false, required: ['reply', 'action'], properties: { reply: { type: 'string' }, action: { type: 'string' } } };
function aiOptsFor(name) { const c = CONTACTS.find(x => x.name === name); if (!c) return { list: [] }; const t = target; target = c; try { return commOptions(); } finally { target = t; } }
async function aiTalkShip(k, heard) { const s = AI_SHIPS[k]; if (AI.talkBusy) { say('Still waiting on the last answer'); return; } AI.talkBusy = true; aiConv(k); say('To ' + s.name + ': ' + heard); sound.cue('squelchOn');
  try { const opts = aiOptsFor(s.name).list, labels = opts.map(o => o.label);
    const sys = AI_WORLD + '\nYour job now: you are ' + s.who + ', answering Shofar One on the radio. The words come from speech recognition and may be misheard.\nRules:\n- One or two short radio sentences, opening with "Shofar One, ' + s.name.replace(/ (\d)(\d)$/, ' $1-$2') + '" or similar.\n- Stay in character; use only the facts in the live picture.\n- If the pilot asks for something one of the listed actions does, set action to that label exactly and leave reply empty: the game runs it. Never grant clearances yourself.\n- Otherwise action is "none".' + AI_UNCLEAR;
    const user = 'Live picture now:\n' + aiState() + '\nContacts from the pilot: ' + aiContacts() + '\n\nActions the game offers right now: ' + (labels.join(' | ') || 'none') + '\n\nThe pilot said: "' + heard.replace(/"/g, "'") + '"';
    const out = await aiCall(sys, [...(AI.histS[k] || []).slice(-6), { role: 'user', content: user }], AI_ACT_SCHEMA, 800, s.name);
    if (!out) { aiLine(s.voice, 'Shofar One, say again, you are broken.', true); return; }
    (AI.histS[k] = AI.histS[k] || []).push({ role: 'user', content: 'Pilot: ' + heard }, { role: 'assistant', content: JSON.stringify(out) });
    const i = labels.findIndex(l => l.toLowerCase() === String(out.action || '').trim().toLowerCase()); log('AI TALK ' + s.name + ': "' + heard + '" -> ' + (i >= 0 ? 'action ' + labels[i] : 'reply'));
    if (i >= 0) { const o = opts[i]; radioQ.length = 0; radioId(typeof o.r === 'function' ? o.r() : o.r); if (o.p === 'p_ident' && target) target.vox = true; return; }
    if (out.reply) aiLine(s.voice, out.reply.slice(0, 300), true);
  } finally { AI.talkBusy = false; } }
AI.histS = {};
// the wingman by AI: what the fixed phrases did not catch
const PW_ACTS = ['none', 'unable', 'join', 'station', 'missile', 'escort', 'scout', 'radar_off', 'radar_on', 'cover', 'engage', 'jam', 'hold', 'free', 'rtb', 'steady', 'stop', 'guns_only', 'missiles_free', 'resume', 'radiators_in', 'radiators_out', 'guard_cargo', 'split', 'break_away', 'route'];   /* BM: steady was missing in BL, so the AI could never pick it */
// CB (Tov, 17 Dec 2026: "I want Claude to control the wingman and obey my orders, even if spoken in plain english. I asked for him to fly a racetrack and he refused"):
// order "route" carries a flight plan the AI writes from building blocks; the game flies it (12_zcrew_route.js). An empty plan goes with every other order.
const RT_DO = ['goto', 'leg', 'orbit', 'follow_rift', 'wait', 'report', 'engage', 'missile', 'radiators_in', 'radiators_out', 'radar_on', 'radar_off', 'join', 'station', 'cover', 'rtb'];
const RT_SCHEMA = { type: 'object', additionalProperties: false, required: ['steps', 'repeat', 'speed', 'on_hostile', 'hull_abort_pct'], properties: { repeat: { type: 'number' }, speed: { type: 'number' }, on_hostile: { type: 'string', enum: ['ignore', 'report', 'engage', 'rejoin'] }, hull_abort_pct: { type: 'number' },
  steps: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['do', 'place', 'bearing_deg', 'distance_m', 'height_m', 'count'], properties: { do: { type: 'string', enum: RT_DO }, place: { type: 'string' }, bearing_deg: { type: 'number' }, distance_m: { type: 'number' }, height_m: { type: 'number' }, count: { type: 'number' } } } } } };
const PW_SCHEMA = { type: 'object', additionalProperties: false, required: ['reply', 'order', 'target', 'bearing_deg', 'distance_m', 'height_m', 'standing', 'route'], properties: { reply: { type: 'string' }, standing: { type: 'string' }, order: { type: 'string', enum: PW_ACTS }, target: { type: 'string' }, bearing_deg: { type: 'number' }, distance_m: { type: 'number' }, height_m: { type: 'number' }, route: RT_SCHEMA } };
// one move from the AI, handed to the game; false when the game refused it
function pwApply(out, heard) { const tn = String(out.target || '');
  if (out.order === 'unable') { log('WINGMAN unable: "' + (heard || '') + '" -> ' + (out.reply || out.say || '')); return true; }   /* read after the flight: each one is a move the game lacks */
  if (out.order === 'route') return rtStart(out.route, heard);
  if (out.order === 'station') return pwOrder('station', pwMakeSlot(out.bearing_deg, out.distance_m, out.height_m), true);
  if (out.order === 'escort' || out.order === 'scout') return pwOrder(out.order, { name: tn, brg: out.bearing_deg, dist: out.distance_m, h: out.height_m }, true);
  if (out.order === 'radiators_in' || out.order === 'radiators_out') return pwOrder(out.order === 'radiators_in' ? 'rad_in' : 'rad_out', '', true);
  if (out.order === 'radar_off' || out.order === 'radar_on') return pwOrder(out.order === 'radar_off' ? 'emcon_on' : 'emcon_off', '', true);
  if (out.order && out.order !== 'none' && out.order !== 'keep') return pwOrder(out.order, tn.toLowerCase(), true);
  return true; }
const pwState = () => pwUp() ? 'Shofar Two is up: order ' + PW.order + (PW.route ? ' (flight plan, step ' + (PW.route.i + 1) + ' of ' + PW.route.steps.length + ': ' + PW.route.steps[Math.min(PW.route.i, PW.route.steps.length - 1)].do + ')' : '') + (PW.tgt ? ' on ' + pwName(PW.tgt) : '') + (PW.anchor ? ', escorting ' + PW.anchor.name : '') + (PW.scout ? ', scouting ' + PW.scout.c.name + (PW.scout.there ? ' (on station)' : ' (on the way)') : '') + (PW.slot ? ', station ' + PW.slot.say : ', close on the right wing') + ', radar ' + (PW.e.contact.dark ? 'off' : 'on') + ', ' + (PW.e.obj.position.distanceTo(S.pos) / 1000).toFixed(1) + ' km from the pilot, hull ' + Math.round(100 * PW.e.hl / PW.e.hlMax) + '%' : 'Two is not up (on the deck at Shilo). An order other than join cannot be flown; join launches him.';
// ----- a general order: the AI keeps choosing his next move (Tov 12 Dec: "shouldn't the AI be able to decide what to do and have him do it?") -----
const PW_PLAN_SCHEMA = { type: 'object', additionalProperties: false, required: ['order', 'target', 'bearing_deg', 'distance_m', 'height_m', 'say', 'why', 'done'], properties: { order: { type: 'string', enum: ['keep', ...PW_ACTS.filter(a => a !== 'none' && a !== 'unable' && a !== 'route')] }, target: { type: 'string' }, bearing_deg: { type: 'number' }, distance_m: { type: 'number' }, height_m: { type: 'number' }, say: { type: 'string' }, why: { type: 'string' }, done: { type: 'boolean' } } };
const PW_PLAN_SYS = AI_WORLD + `
Your job now: you are Shofar Two, the player's wingman. He gave you a standing order and trusts you to carry it out on your own judgement. Every few seconds the game shows you the picture and you choose your next move.
Moves the game can fly: join (close on his right wing), station (bearing_deg clockwise from his nose, distance_m 20 to 5000, height_m), missile (one missile at a named hostile; you carry four, reach 9 km), steady (fly straight at constant speed, no turns), stop (brake to rest and stay there, attitude held), guns_only (missile orders refused until missiles_free), missiles_free, cover (take whoever threatens the pilot), engage (attack one named hostile), jam (jam one named hostile), hold (orbit where you are), free (hunt the nearest hostile on your own), rtb (fly home to Shilo and land), escort (hold station on a named friendly ship: target is its name), scout (fly to a named ship, station or lane gate and orbit there: target is its name, distance_m the standoff), radar_off, radar_on, guard_cargo (go to the hauler the raiders have stopped and fight them, any raider running with a pod first), split (hunt raiders the pilot is not on), break_away (a hard evasive turn), and keep (carry on with the present move).
Rules:
- Answer keep unless the picture calls for a change. A move needs time to work: do not swap back and forth.
- For engage or jam, target is a hostile's name from the list exactly. For every move but station, escort and scout, the three numbers are 0.
- Protecting a ship: escort it while no hostile is near it; engage the hostile that threatens it most when one closes; go back to escort when the threat is dead or has left.
- say is one short radio sentence starting "Two", twelve words at most, only when you change your move or the order is finished; otherwise say is empty. Use only facts in the picture.
- why is a few words for the flight log.
- done is true when the standing order is met or can no longer be met (say which). With done true, choose the move you end on: join unless he told you otherwise.`;
function pwHostPic() { if (!pwUp()) return ''; const P = PW.e.obj.position, a = PW.anchor && pwWP(PW.anchor.obj, new THREE.Vector3());
  const L = pwHostiles(false).map(x => { const q = x.obj.position; return { d: q.distanceTo(P), s: pwName(x) + ': ' + (q.distanceTo(P) / 1000).toFixed(1) + ' km from you, ' + (q.distanceTo(S.pos) / 1000).toFixed(1) + ' km from the pilot' + (a ? ', ' + (q.distanceTo(a) / 1000).toFixed(1) + ' km from ' + PW.anchor.name : '') + ', hull ' + Math.round(100 * x.hl / x.hlMax) + '%' + (x.st === 'flee' ? ', running' : x.tgt ? ', attacking ' + (x.tgt.isPlayer ? 'the pilot' : x.tgt === PW.e ? 'you' : x.tgt.contact ? x.tgt.contact.name : 'someone') : '') }; });
  return L.length ? L.sort((x, y) => x.d - y.d).slice(0, 8).map(x => x.s).join('; ') : 'none in sight'; }
async function pwReplan() { const p = PW.plan; if (!p || p.busy) return; p.busy = true;
  try { const user = 'Standing order: ' + p.goal + '\nHis words: "' + p.heard.replace(/"/g, "'") + '"\nGiven ' + Math.round(clockT - p.t0) + ' s ago. Your moves so far: ' + p.moves.slice(-6).join(' > ') + '\n\nLive picture now:\n' + aiState() + '\n' + pwState() + '\nHostiles: ' + pwHostPic() + '\nContacts from the pilot: ' + aiContacts() + '\nPlaces: Shilo Station, Lane gate 1 to Lane gate 9 (raids come from different gates and from deep space: the Raid line in the picture says where).\n\nYour next move?';
    const out = await aiCall(PW_PLAN_SYS, [{ role: 'user', content: user }], PW_PLAN_SCHEMA, 600, 'Shofar Two plan'); if (!out || PW.plan !== p || !pwUp()) return; p.n++;
    let ok = true; const mv = out.order + (out.target ? ' ' + out.target : ''); if (out.order !== 'keep') { PW.planning = true; try { ok = pwApply(out, p.heard); } finally { PW.planning = false; } if (ok) p.moves.push(mv); }
    log('WINGMAN plan ' + p.n + ' ("' + p.goal + '"): ' + mv + (ok ? '' : ' (the game refused it)') + (out.done ? ', order finished' : '') + ' | ' + String(out.why || '').slice(0, 120));
    if (out.done) PW.plan = null; if (out.say && ok) aiLine('wing', String(out.say).slice(0, 200), true);
  } finally { p.busy = false; } }
function pwPlanTick(dt) { const p = PW.plan; if (!p) return; if (!pwUp()) { log('WINGMAN plan: "' + p.goal + '" ended, Shofar Two is ' + (PW.e && PW.e.dead ? 'lost' : 'down')); PW.plan = null; return; }
  if (clockT - p.t0 > AI_TAC.wing.planMax) { log('WINGMAN plan: "' + p.goal + '" lapsed after ' + AI_TAC.wing.planMax + ' s'); PW.plan = null; pwOrder('join', '', true); aiLine('wing', 'Two, nothing more out here. Rejoining.', true); return; }
  if (!aiReady() || AI.bad || paused || p.busy) return; if ((p.t -= dt) > 0) return; p.t = AI_TAC.wing.planEvery; pwReplan(); }
async function aiTalkWing(heard, unclear) { if (AI.talkBusy) { say('Still waiting on the last answer'); return; } AI.talkBusy = true; aiConv('wing'); say('To Shofar Two: ' + heard);
  try { const sys = AI_WORLD + `
Your job now: you are Shofar Two, the player's wingman, flying a Gidon on his right wing. You answer him on the radio and may take an order.
Orders the game can fly: join (form close on his right wing), station (hold a set position relative to him: bearing_deg clockwise from his nose, so 90 is his starboard beam, 135 his starboard quarter, 180 astern, 225 his port quarter, 270 his port beam; distance_m from 20 to 5000; height_m above him, negative for below; in station and join you match his attitude and roll with him), missile (fire one missile at a named hostile, or with an empty target at his tracked contact or the nearest hostile; they reach 9 km), steady (fly straight at constant speed with no turns, so he can fly around you or look you over: for "maintain heading", "do not maneuver"), stop (brake to rest and hold your attitude until his next order: for "stop", "hold still", "stand still", "cut speed", "stop following me"), guns_only (you refuse missile orders until missiles_free), missiles_free, cover (take whoever threatens him), engage (attack one named hostile), jam (jam one named hostile from formation), hold (orbit where you are), free (hunt on your own), rtb (fly home to Shilo), escort (hold station on a named friendly ship in place of the pilot: target is its name; bearing_deg and distance_m optional, 0 for the default 300 m off its starboard beam), scout (fly to a named ship, station or lane gate, orbit there and report: target is its name, distance_m the standoff, 0 for 3 km), radar_off and radar_on (your own radar), radiators_in and radiators_out (fold or deploy your own radiator panels; left alone they follow his), resume (go back to the station you last held: for "resume station", "as you were"), guard_cargo (go to the hauler the raiders have stopped and fight them, any raider running with a cargo pod first), split (hunt raiders the pilot is not on), break_away (a hard evasive turn, then back to what you were doing), none (he is only talking), unable (he wants something these orders cannot do).
Rules:
- For an order, reply in one short radio sentence starting "Two", twelve words at most: he waits for every word. When he is only talking, two short sentences are fine. Use only the facts in the picture.
- You carry four missiles; your state line says how many are left.
- For every order but station, set bearing_deg, distance_m and height_m to 0. For every order but route, route is { steps: [], repeat: 0, speed: 0, on_hostile: "ignore", hull_abort_pct: 0 }.
- route is for anything he asks you to FLY that the named orders do not cover: a racetrack, a figure eight, a sweep ahead and back, circling a place, going somewhere and reporting, a string of tasks one after another. You write the flight plan as steps and the game flies them in turn. Each step has do, place, bearing_deg, distance_m, height_m, count (0 where unused):
  goto: fly to place, offset distance_m on bearing_deg (clockwise from where the pilot's nose pointed when he gave the order) and height_m above it (over the moon, height above the ground). place is a name from the contacts or places lists, or "pilot" (his ship, followed as it moves), or "here" (where you are now), or on the moon "Mitzpe Base", "the Rift", "the wreck", "the mass driver".
  leg: fly distance_m straight on a course turned bearing_deg clockwise from your course when the step starts (0 straight on, 90 right, 180 back the way you came).
  orbit: circle place at radius distance_m and height_m, count laps (count 0 circles until he says otherwise, so nothing after it runs).
  follow_rift: fly along the Rift on the moon for distance_m, height_m above its floor.
  wait: brake to rest and hold for count seconds. report: radio what you see where you are (the game writes the words from its sensors).
  engage: attack the hostile named in place ("nearest", "lead" and "my target" work) until it is dead or gone, then go on. missile: one missile at the hostile in place.
  radiators_in, radiators_out, radar_on, radar_off: done at once. join, station (bearing_deg, distance_m, height_m), cover and rtb end the plan on that order.
  repeat: 0 flies the steps once, N flies them N more times, -1 repeats until he gives another order. speed in m/s from 60 to 520 (0 means 260). on_hostile says what you do when a hostile comes within 8 km of you: ignore, report (call it and carry on), engage (fight it, then pick the plan up again), rejoin (drop the plan and join him). hull_abort_pct: rejoin him when your hull falls below this percent (0 for never).
  A racetrack is two legs: leg distance 0 degrees, leg distance 180 degrees, repeat -1; the turns at the ends fly themselves. A figure eight is two orbits of one lap each side by side, repeat -1. "Sweep ahead 20 km and come back" is goto pilot bearing 0 distance 20000, report, join.
- End a plan with join unless he said where to finish or it repeats for ever. Never answer unable for a pattern or a trip: build it from these steps. unable is only for what no step can do (land somewhere other than Shilo, dock, tow, leave the map), and then name the limit.
- For engage or jam, target is a hostile's name from the contacts list exactly, or "my target" for the pilot's tracked contact, or "lead" for the raider most dangerous to him.
- Pick the order, or the closest fit, that does what he asked; when two would be needed, do the more urgent one and say what you will do next.
- A general order is one that needs judgement over time or more than one move (protect a ship, clear the area, keep the raiders off the haulers, go find trouble, look after things while he docks). For it, write the goal in a few plain words in standing, and set order to the first move. The game will ask you again every few seconds to pick the next move until the goal is met or he gives a new order. For a plain single order, or when he is only talking, standing is empty.
- If nothing here can do what he wants, order is unable: say so in character, briefly, with the reason, and offer the nearest thing you can do. Never claim to be doing something the orders cannot fly.
- If he is only talking, order is none: answer as a wingman would, from the picture. If you are not sure what he wants, order is none and you ask.` + AI_UNCLEAR;
    const st = pwState() + (PW.plan ? '\nHis standing order to you: ' + PW.plan.goal : '');
    const user = 'Live picture now:\n' + aiState() + '\n' + st + '\nContacts from the pilot: ' + aiContacts() + '\nPlaces he may name: Shilo Station, Lane gate 1 to Lane gate 9 (raids come from different gates and from deep space: the Raid line in the picture says where).\n\nThe pilot said: "' + heard.replace(/"/g, "'") + '"' + (unclear ? '\n(These words matched no command. Speech recognition may have garbled them. Ask him naturally, or stay silent with an empty reply if he plainly is not talking to anyone.)' : '');
    const out = await aiCall(sys, [...(AI.histS.wing || []).slice(-6), { role: 'user', content: user }], PW_SCHEMA, 1600, 'Shofar Two');
    if (!out) { if (pwUp()) aiLine('wing', 'Two, say again.', true); return; }
    (AI.histS.wing = AI.histS.wing || []).push({ role: 'user', content: 'Pilot: ' + heard }, { role: 'assistant', content: JSON.stringify(out) });
    log('AI TALK Shofar Two: "' + heard + '" -> ' + out.order + (out.target ? ' ' + out.target : ''));
    PW.planning = !!out.standing; let ok = true; const tn = String(out.target || ''); try { ok = pwApply(out, heard); } finally { PW.planning = false; }
    if (out.standing && ok && pwUp() && out.order !== 'none' && out.order !== 'unable') { PW.plan = { goal: String(out.standing).slice(0, 120), heard, t0: clockT, t: AI_TAC.wing.planEvery, n: 0, moves: [out.order + (tn ? ' ' + tn : '')], busy: false }; log('WINGMAN plan: standing order "' + PW.plan.goal + '", first move ' + PW.plan.moves[0]); }
    else if (out.standing && PW.plan && out.order !== 'none') { PW.plan = null; }
    if (!ok && pwUp()) { log('WINGMAN: could not fly "' + out.order + (tn ? ' ' + tn : '') + '"'); pwSay(out.order === 'escort' || out.order === 'scout' ? 'noplace' : out.order === 'engage' || out.order === 'jam' ? 'none' : 'unable'); }   /* never let him say he is doing what the game refused */
    else if (out.reply && pwUp()) aiLine('wing', out.reply.slice(0, 240), true); else if (out.order === 'join' && ok) pwSay('launch', '', 'ctlA'); else if (out.reply) aiLine('ctlA', 'Shofar One, Shilo. Shofar Two is on the deck. Say Shofar Two, join on me.', true);
  } finally { AI.talkBusy = false; } }
// the instructor answers in his own (Edge) voice, on his caption strip
async function aiTalkIns(heard, unclear) { if (AI.talkBusy) return; AI.talkBusy = true; say('To the instructor: ' + heard);
  try { const sys = AI_WORLD + `
Your job now: you are the EW instructor flying with the pilot on a training flight. He just asked you something. Answer like a calm instructor in one to three short spoken sentences, with numbers where they help. Use only the facts and rules below and in the picture.
EW rules of this sim: bands S (search radar), T (track / fire control), L (data link), M (missile seeker). Spot jamming puts full power on one band; barrage spreads a quarter on each, so burn-through doubles. Burn-through (inside it the victim sees through your noise): search ${EW_BT.S} m, track ${EW_BT.T} m, seeker ${EW_BT.M} m. A raider's radar finds you out to ${EW_RADAR / 1000} km when not jammed; Doppler radars (Orev) lose you when you fly across their line of sight (the notch), pulsed radars (Orev-B, Zevach) see you best nose-on. Hostile receivers hear your radar out to ${EW_HEAR.radar / 1000} km and your jammer out to ${EW_HEAR.jam / 1000} km, a bearing only; two raiders hearing you cross bearings into a fix. Linked raiders share what any one of them sees (a cue); jamming their link breaks that. Your heat (throttle, boost) and flash (guns, lights) give you away at close range. EMCON means your radar is off. The pilot's own radar (40 km) has two modes he switches: PULSED ranges everything, parked and slow craft included, but Yerushalayim behind a target cuts it to 0.45 of its range, the moon 0.6, thick rings 0.5, the sun 0.6; DOPPLER keeps 0.9 against Yerushalayim but drops to a quarter range on any target moving under 25 m/s along his line of sight (beaming him or sitting still). Raider receivers tell the modes apart: regular and veteran raiders crank onto his beam against Doppler and slide in front of Yerushalayim against pulsed.
Do not use the response JSON for anything but the spoken answer; action is always "none".` + AI_UNCLEAR.replace('Shofar One, say again', 'Say again?');
    const R = ewRanges(), ins = 'Training: ' + (EWT.id ? ewtName(EWT.id) : 'none') + '. Instructor last said: ' + (INS.text || 'nothing') + '. Faults so far: ' + (INS.faults.slice(-5).map(f => f.f).join(', ') || 'none') + '.\nPilot EW: radar ' + (S.emcon ? 'off (EMCON)' : 'on') + ', radar mode ' + RDR_NAME[RDR.mode] + ', jammer ' + (S.jam ? EW.mode + (EW.mode === 'spot' ? ' ' + EW.band : '') : 'off') + ', throttle ' + Math.round(S.thr * 100) + '%' + (S.boosting ? ', boosting' : '') + '. Hull heat ' + Math.round(EW.heat * 100) + '%, radiators ' + (EW.rad ? 'out' : 'in') + (S.coast ? ', coasting with engines cold' : '') + '. Own signature now: heat ' + (R.ir / 1000).toFixed(1) + ' km, flash ' + (R.eo / 1000).toFixed(1) + ' km, heard ' + (R.heard / 1000).toFixed(1) + ' km.\nWho has him: ' + ((EW.seenL || []).map(x => x.name + ' by ' + x.how).join(', ') || (EW.seenLast && clockT - EW.seenLast.t < 30 ? 'lately ' + EW.seenLast.name + ' by ' + EW.seenLast.how : 'nobody')) + '.';
    const user = 'Live picture now:\n' + aiState() + '\n' + ins + '\nContacts from the pilot: ' + aiContacts() + '\n\nThe pilot ' + (unclear ? 'said (these words matched no command and speech recognition may have garbled them; ask him naturally what he meant, or leave reply empty if he plainly is not talking to you)' : 'asked') + ': "' + heard.replace(/"/g, "'") + '"';
    const out = await aiCall(sys, [...(AI.histS.ins || []).slice(-6), { role: 'user', content: user }], AI_ACT_SCHEMA, 900, 'instructor');
    if (!out) { insSpeak('Say again?', 'step'); return; } if (!out.reply) { log('AI TALK instructor: "' + heard + '" -> no answer'); return; }
    (AI.histS.ins = AI.histS.ins || []).push({ role: 'user', content: 'Pilot: ' + heard }, { role: 'assistant', content: JSON.stringify(out) });
    log('AI TALK instructor: "' + heard + '"'); insSpeak(out.reply.slice(0, 400), 'step');
  } finally { AI.talkBusy = false; } }
// the router on the X press: the wingman's fixed phrases first (no wait), then the grammar and Shilo, then ships and the instructor by AI
{ const f = vcRun; vcRun = function (alts, why) { const heard = alts && alts[0] ? String(alts[0]) : '', n = vcNorm(heard), A = n ? aiAddr(n, heard) : null;
    const done = (label, run) => { run(); log('VOICE CMD: "' + heard + '" -> ' + label); sound.cue('vcok'); return { t: n, g: 'COMMS', label, run() {} }; };
    if (A && A.to === 'wing') { PW.heardT = performance.now(); PW.pend = null; const fp = pwFast(A.rest, true); if (fp) return done(fp.o === 'pend' ? 'Shofar Two waits for the rest' : 'Shofar Two ' + fp.o, () => pwOrder(fp.o, fp.tp));
      if (aiReady() && !AI.bad) return done('Shofar Two (live AI)', () => aiTalkWing(heard)); if (/join/.test(A.rest)) return done('Shofar Two join', () => pwOrder('join')); if (pwUp()) return done('Shofar Two say again', () => pwSay('again')); }
    { const z = !A || A.to !== 'wing' ? pwCockpit(heard) : null; if (z && z.run) return done(z.label, z.run); if (z && z.alt) alts = [z.alt, ...alts]; }
    const m = f(alts, why); if (m && !m.refuse) return m;
    if (pwUp()) { const fp = pwFast(n, false); if (fp && fp.o !== 'join' && fp.o !== 'engage') return done('Shofar Two ' + fp.o, () => pwOrder(fp.o, fp.tp)); }
    if (A && aiReady() && !AI.bad) { if (A.to === 'ins') return done('instructor (live AI)', () => aiTalkIns(heard)); if (AI_SHIPS[A.to]) return done(AI_SHIPS[A.to].name + ' (live AI)', () => aiTalkShip(A.to, heard)); }
    // nothing understood (Tov 12 Dec): the station you are most likely calling answers like a real operator in place of the miss tone
    if (!m && why !== 'test' && !vcNoAsk && aiUnclearOk(n)) { const to = typeof INS !== 'undefined' && INS.id ? 'ins' : pwUp() && raid.active ? 'wing' : 'ctl';
      const label = 'not understood, ' + ({ ins: 'instructor', wing: 'Shofar Two', ctl: 'Shilo Control' })[to] + ' asks (live AI)';
      log('VOICE CMD: "' + heard + '" -> ' + label); if (to === 'ins') aiTalkIns(heard, true); else if (to === 'wing') aiTalkWing(heard, true); else aiTalk(heard, true);
      return { t: n, g: 'AI', label, run() {} }; }
    return m; }; }
let vcNoAsk = false;   /* build BJ: set while a hands-free cockpit command runs, so a garbled one gets the miss tone, never Shilo Control */
// Whisper writes these on a press with no speech; they get the miss tone, never a radio answer
const AI_NOISE = /^(you|thank you|thanks|thanks for watching|bye|okay|ok|um+|uh+|hmm+|so|the|a|i)$/;
function aiUnclearOk(n) { return aiReady() && !AI.bad && n && n.length > 2 && !AI_NOISE.test(n) && n.split(' ').length <= 12; }
// ----- 4. the raider squadron commander -----
const RC = { t: 4, busy: false, plan: null, n: 0 };
const RC_TASKS = ['attack_player', 'attack_haulers', 'attack_fighters', 'regroup', 'withdraw'];
const RC_SCHEMA = { type: 'object', additionalProperties: false, required: ['intent', 'orders'], properties: { intent: { type: 'string' }, orders: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['raider', 'task', 'radar'],
  properties: { raider: { type: 'string' }, task: { type: 'string', enum: RC_TASKS }, radar: { type: 'string', enum: ['on', 'off'] } } } } } };
const RC_SYS = AI_WORLD + `
Your job now: you are the Midianite raid commander, leading a small group of Orev raiders against Shilo's traffic. You see only what your raiders' sensors see (listed per raider, fused over your data link while it works). Every few seconds you give each raider a task and a radar setting.
Tasks: attack_player (the Israelite fighter that is hunting you; only if someone has him on a sensor), attack_haulers (go alongside the stopped Zevulun cargo ship, strip a cargo pod and run with it: your real prize), attack_fighters (patrol fighters), regroup (pull back to your gate and gather), withdraw (run for deep space; use when badly hurt or outnumbered).
Radar off makes a raider hard to find (no emissions) but it then sees only by heat and flash at short range; radar on finds targets out to 12 km but warns your enemies.
Think like a cunning raider: prefer the haulers, avoid even fights, use the dark, gang up on a lone fighter, run when the odds turn. Intent is one short sentence for the debrief.`;
function rcPicture() { const R = raid.list.filter(e => !e.dead && !e.gone), L = [];
  for (const e of R) { const k = ewKnows(e), P = e.obj.position, fr = ENTS.filter(x => x.fac === 'isr' && x.kind === 'fighter' && !x.dead && !x.down && x.obj.visible !== false && x.obj.position.distanceTo(P) < 12000).length;
    const hz = freighters.filter(F => F.obj.visible).map(F => F.obj.position.distanceTo(P)).sort((a, b) => a - b)[0];
    L.push(e.contact.name + ': hull ' + Math.round(100 * e.hl / e.hlMax) + '%, shield ' + Math.round(100 * e.sh / e.shMax) + '%, radar ' + (e.dark ? 'off' : 'on') + ', task ' + (e.cmd ? e.cmd.task : 'free') + ', now ' + (e.st === 'flee' ? 'fleeing' : e.tgt ? (e.tgt.isPlayer ? 'attacking the fighter' : e.tgt.kind === 'freighter' ? 'attacking a hauler' : 'fighting a patrol fighter') : 'searching') +
      '; the hunting fighter: ' + (k === true || k === 'RDR' || k === 'IR' || k === 'EO' || k === 'CUE' || k === 'FIX' || k === 'HIT' ? 'held by ' + ({ RDR: 'own radar', IR: 'heat', EO: 'flash', CUE: 'link cue', FIX: 'crossed bearings', HIT: 'his fire' }[k] || 'sensor') + ' at ' + (P.distanceTo(S.pos) / 1000).toFixed(1) + ' km' : k === 'HEARD' ? 'heard, bearing only' : 'not seen') +
      '; enemy fighters within 12 km: ' + fr + '; nearest hauler ' + (hz ? (hz / 1000).toFixed(1) + ' km' : 'none in sight')); }
  return 'Raid time ' + Math.round(clockT - (RC.t0 || clockT)) + ' s. Your data link ' + (EW.on && ewPow('L') > 0 ? 'jammed by the enemy' : 'working') + '.\n' + L.join('\n'); }
async function rcPlan() { if (RC.busy) return; RC.busy = true;
  try { const out = await aiCall(RC_SYS, [{ role: 'user', content: rcPicture() + '\nGive your orders.' }], RC_SCHEMA, 1200, 'raid commander'); if (!out || !raid.active) return; RC.n++;
    const done = []; for (const o of out.orders || []) { const e = raid.list.find(x => x.contact && x.contact.name.toLowerCase() === String(o.raider).toLowerCase().trim()); if (!e || e.dead || e.gone || !RC_TASKS.includes(o.task)) continue;
      e.cmd = { task: o.task, t: clockT }; e.dark = o.radar === 'off'; if (o.task === 'withdraw' && e.st !== 'flee') { e.st = 'flee'; e.fleeDir = e.obj.position.clone().sub(station.position).normalize(); } if (o.task.startsWith('attack')) { e.tgt = null; e.t = 0; } done.push(e.contact.name + ' ' + o.task + (e.dark ? ' dark' : '')); }
    log('RAID CMD ' + RC.n + ': ' + (out.intent || '') + ' [' + done.join('; ') + ']');
  } finally { RC.busy = false; } }
function rcUpdate(dt) { if (!raid.active) { if (RC.plan) { RC.plan = null; } RC.t0 = 0; return; } if (!RC.t0) { RC.t0 = clockT; RC.t = 3; }
  if (!aiReady() || AI.bad || paused) return; if ((RC.t -= dt) > 0) return; RC.t = AI_TAC.raid.every;
  /* CA (BZ flight, 17 Dec: 40 commander plans, most of the flight's $0.66, for raids 50 to 250 km from Tov): with every raider beyond farKm of you the raid runs on the game's own raid code and the commander stays silent */
  { let near = 1e12; for (const e of raid.list) if (!e.dead && !e.gone) near = Math.min(near, e.obj.position.distanceTo(S.pos)); if (near > AI_TAC.raid.farKm * 1000) { if (RC.farT0 !== RC.t0) { RC.farT0 = RC.t0; log('RAID CMD: commander silent, nearest raider ' + Math.round(near / 1000) + ' km from you (over ' + AI_TAC.raid.farKm + ' km)'); } RC.plan = null; return; } }
  rcPlan(); }
// a raider under orders: pick targets of the kind it was told, or fly to the rally point
function rcFly(e, dt) { const c = e.cmd; if (!raid.list.includes(e) || e.st === 'flee' || e.dead || e.gone) return false;
  if (c.task === 'regroup') { const g = raid.rally || gates[2].position, P = e.obj.position, d = P.distanceTo(g); if (d < AI_TAC.raid.rallyDone) { e.tgt = null; e.calm = true; flyFighter(e, dt, _pw1.copy(g).sub(P).normalize().cross(_pw2.set(0, 1, 0)).normalize(), 180); return true; }
    e.tgt = null; e.calm = false; flyFighter(e, dt, _pw1.copy(g).sub(P).normalize(), FIGHTER.max); fighterAvoid(e, dt); return true; }
  const want = c.task === 'attack_player' ? 'player' : c.task === 'attack_haulers' ? 'freighter' : c.task === 'attack_fighters' ? 'fighter' : null; if (!want) return false;
  const ok = x => want === 'player' ? x && x.isPlayer : x && x.kind === want && !x.isPlayer;
  if (!ok(e.tgt) || e.tgt.dead || e.tgt.gone) { const L = enemiesOf(e).filter(ok); let best = null, bd = 1e12; for (const x of L) { const d = x.obj.position.distanceTo(e.obj.position); if (d < bd) { bd = d; best = x; } } if (best) { e.tgt = best; e.t = 0; if (e.st === 'patrol') e.st = 'attack'; } }
  else e.t = Math.max(e.t, -6);   // keep the ordered target (the brain re-picks after 8 s otherwise)
  return false; }
{ const f = updateRaid; updateRaid = function (dt) { const was = raid.active; f(dt); if (was && !raid.active) { RC.t0 = 0; } if (!paused && !SHOT) { rcUpdate(dt); pwAuto(); pwPlanTick(dt); } }; }
// ----- start page -----
{ const st = $('aistat'); if (st) { const d = document.createElement('label'); d.style.cssText = 'display:block;margin-top:6px;font:14px Inter,sans-serif;color:#b8c7d6';
    d.innerHTML = '<input type="checkbox" id="pwbox"> Fly with a wingman: Shofar Two follows you out of the bay. Without the tick, say "Two, join on me" in flight.'; st.after(d); $('pwbox').checked = PW.auto;
    $('pwbox').onchange = e => { PW.auto = e.target.checked; try { localStorage.setItem('shofarWing', PW.auto ? '1' : '0'); } catch (x) {} log('wingman ' + (PW.auto ? 'on' : 'off') + ' at launch'); }; } }
if (Q.has('debug')) window.__crew = { PW, RC, AI_TAC, replan: () => pwReplan(), att: () => PW.e.obj.quaternion.angleTo(S.q) * 180 / Math.PI, follow: t => pwFollow(vcNorm(t)), cockpit: t => { const z = pwCockpit(t); return z && (z.alt || z.label); }, light: t => pwLight(t), hostPic: () => pwHostPic(), station: t => { const x = pwStation(vcNorm(t)); return x && [Math.round(x.b), Math.round(x.d), Math.round(x.up), x.say]; }, place: n => { const c = pwPlace(n); return c && c.name; }, slotErr: () => PW.e.obj.position.distanceTo(pwSlot(new THREE.Vector3())), order: (o, t) => pwOrder(o, t), spawn: h => pwSpawn(h || 'call'), addr: t => aiAddr(vcNorm(t), t), fast: (t, a) => pwFast(vcNorm(t), a), pic: () => rcPicture(), plan: () => rcPlan(), tgt: p => pwName(pwTarget(p)) };
