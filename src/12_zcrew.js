// ===== MORE AI ON THE RADIO (build BI, 12 Dec 2026) =====
// Tov, 12 Dec ("Do them all"), four more roles on the live AI link of build BG:
//  1. Ships answer by name: open with Yehoshua, Benayahu, Yoav, Zevulun seven-one/two/three or Kinor and that ship answers in its own voice.
//  2. The EW instructor answers questions during training flights ("Instructor, why did they see me?").
//  3. A wingman, Shofar four-two. Tick "Fly with a wingman" on the start page and he follows you out of the bay, or say "Four-two, join on me".
//     Urgent orders act at once through fixed phrases (no AI wait): join on me, cover me, engage / jam <target>, hold here, weapons free, go home.
//     Anything else you say to him goes to the AI, which answers and may pick one of the same orders.
//  4. The raider squadron commander: during a raid the AI reads what the raiders' fused sensors see and gives each raider a task
//     (go for you, the haulers or the fighters, regroup, withdraw) and a radar setting. Without a key the raiders fight as before.
// Game code stays in charge: every AI choice is picked from the game's own list and checked before it runs.
// Combat design has not started (Tov), so every number below is first pass and lives in this one table.
const AI_TAC = {
  wing: { right: 120, back: 160, up: 10,      // formation slot off your right wing, metres
    maxSpd: 520, catchUp: 8000, catchTo: 1500, // fastest he flies to keep up; past catchUp metres he is moved to catchTo behind you (he followed you through the lane)
    coverR: 6000,                             // "cover me": he takes raiders inside this distance of you, those on your tail first
    jamR: 12000, jamAim: 3, jamBlindRadar: true, // his jammer works inside jamR of the raider: its aim error x jamAim, and its radar cannot hold you
    spawnFar: 20000, spawnBack: 6000,         // called up more than spawnFar from Shilo: he arrives spawnBack behind you, else from Shilo's bay mouth
    recall: 90 },                             // seconds after he is lost before Shilo sends another
  raid: { every: 10, rallyR: 4000, rallyDone: 1500 } };   // commander re-plans every N s; regroup point within rallyR of their gate
// ----- 3. the wingman -----
AI_SPK.wing = 'Shofar four-two'; AI_VPREF.wing = ['Christopher', 'Eric', 'Guy', 'Davis'];
const PW = { e: null, c: null, order: 'join', tgt: null, auto: false, lostT: -999, said: {}, holdAt: null, waitOut: false };
try { PW.auto = localStorage.getItem('shofarWing') === '1'; } catch (e) {}
const PW_ACK = { join: ['Four-two, on your wing.', 'Four-two, rejoining.', 'Kibalti, four-two, coming up on your right.'], cover: ["Four-two, I've got your six.", 'Four-two, covering you.', 'Kibalti, four-two, watching your back.'],
  engage: ['Four-two, engaging {t}.', 'Four-two, {t} is mine.', 'Kibalti, four-two in on {t}.'], jam: ['Four-two, jamming {t}.', 'Four-two, music on {t}.', 'Kibalti, four-two, jammer on {t}.'],
  hold: ['Four-two, holding here.', 'Four-two, orbiting this point.'], free: ['Four-two, weapons free.', 'Four-two, free to engage.'], rtb: ['Four-two, heading home. Shalom.', 'Four-two, returning to Shilo.'],
  launch: ['Shofar four-one, Shilo Control. Four-two is launching to you.', 'Four-one, Shilo. Sending four-two your way.'], none: ['Four-two, no target like that on my scope.', 'Four-two, I have no bandit by that name.'], again: ['Four-two, say again?', 'Four-two, you were broken. Say again.', 'Four-two, go ahead.'],
  splash: ['Four-two, splash one.', 'Four-two, {t} is down.'], lost: ['Four-two is hit. Ejecting!', 'Four-two, I am going down!'], far: ['Four-two, {t} is out of jammer range. Closing.'] };
function pwSay(kind, t, voice) { const L = PW_ACK[kind]; const i = (PW.said[kind] = ((PW.said[kind] || 0) + 1)) % L.length; aiLine(voice || 'wing', L[i].replace('{t}', t || 'the bandit'), true); }
function pwUp() { return PW.e && !PW.e.dead && !PW.e.gone; }
function pwSpawn(how) { if (pwUp()) return true; if (clockT - PW.lostT < AI_TAC.wing.recall && PW.lostT > 0) { say('Shilo has no fighter for you yet: ' + Math.ceil(AI_TAC.wing.recall - (clockT - PW.lostT)) + ' s'); return false; }
  if (!PW.e) { const e = wingGidon('Shofar', 'שופר', '4-2', 42, 4142); e.pw = true; PW.e = e; PW.c = e.contact; e.contact.cls = 'Gidon fighter, 14 m, your wingman'; }
  const e = PW.e, W = AI_TAC.wing, P = e.obj.position; e.dead = false; e.gone = false; e.down = false; e.hl = e.hlMax; e.sh = e.shMax; e.obj.visible = true; if (!CONTACTS.includes(e.contact)) CONTACTS.push(e.contact); if (!ENTS.includes(e)) ENTS.push(e);
  const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(S.q);
  if (how === 'follow') P.copy(S.pos).addScaledVector(fwd, -300).add(new THREE.Vector3(60, 10, 0).applyQuaternion(S.q));
  else if (S.pos.distanceTo(BAY.c) > W.spawnFar) P.copy(S.pos).addScaledVector(fwd, -W.spawnBack);
  else P.set(BAY.c.x, BAY.c.y, BAY.mouth + 150);
  e.obj.quaternion.copy(S.q); e.vel.copy(S.vel); e.spd = S.vel.length(); e.w.set(0, 0, 0); e.st = 'patrol'; e.tgt = null; PW.order = 'join'; PW.tgt = null;
  log('WINGMAN: Shofar 4-2 up (' + how + '), ' + Math.round(P.distanceTo(S.pos)) + ' m from you'); return true; }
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
function pwOrder(o, tgtPhrase, quiet) { const needT = o === 'engage' || o === 'jam';
  if (o === 'join' && !pwUp()) { if (!pwSpawn('call')) return false; if (!quiet) pwSay('launch', '', 'ctlA'); return true; }
  if (!pwUp()) { if (!quiet) aiLine('ctlA', 'Four-one, Shilo. You have no wingman up. Say four-two, join on me.', true); return false; }
  let t = null; if (needT) { t = pwTarget(tgtPhrase); if (!t) { if (!quiet) pwSay('none'); return false; } }
  PW.order = o; PW.tgt = t; PW.holdAt = o === 'hold' ? PW.e.obj.position.clone() : null; if (o === 'engage') { PW.e.tgt = t; PW.e.st = 'attack'; PW.e.t = 0; }
  log('WINGMAN order: ' + o + (t ? ' ' + pwName(t) : '')); if (!quiet) pwSay(o, pwName(t)); return true; }
// fixed phrases: they act the moment Whisper hands over the words
const PW_ADDR = /^(?:(?:shofar )?(?:four two|4 2|42|4 two|for two|forty two)|wingman|wing)\b[ ,]*/;
const PW_FAST = [[/^(?:join(?: up)?(?: on me)?|form up(?: on me)?|rejoin|on me|come with me|launch|join me)$/, 'join'], [/^(?:cover me|check my six|watch my (?:six|back|tail)|get (?:him|them) off me|help me)$/, 'cover'],
  [/^(?:engage|attack|take|hit|kill|shoot|go for|splash)\s*(.*)$/, 'engage'], [/^jam\s+(.+)$/, 'jam'], [/^(?:hold|hold here|hold position|orbit|orbit here|stay here|wait here)$/, 'hold'],
  [/^(?:weapons free|free hunt|clear to engage|engage at will|you are free|go hunting)$/, 'free'], [/^(?:go home|rtb|return to base|head home|go back to shilo|land|recover|bingo)$/, 'rtb']];
function pwFast(t, addressed) { for (const [re, o] of PW_FAST) { const m = t.match(re); if (!m) continue; if (o === 'jam' && !addressed && !/raider|bandit|orev|lead|my target|hostile/.test(m[1])) return null;   /* "jam track" and friends stay yours */
    return { o, tp: m[1] || '' }; } return null; }
// his flying: orders above, the fighter AI below for the fighting
function pwSlot(out) { const W = AI_TAC.wing; return out.set(W.right, W.up, W.back).applyQuaternion(S.q).add(S.pos); }
const _pw1 = new THREE.Vector3(), _pw2 = new THREE.Vector3();
function pwFly(e, dt) { const W = AI_TAC.wing, P = e.obj.position;
  if (S.docked || S.dead) { if (PW.order !== 'rtb') { PW.order = 'rtb'; log('WINGMAN: you are down, four-two recovers'); } }
  if (PW.order !== 'rtb' && P.distanceTo(S.pos) > W.catchUp && !raid.active) { P.copy(S.pos).addScaledVector(_pw1.set(0, 0, 1).applyQuaternion(S.q), W.catchTo); e.vel.copy(S.vel); e.spd = S.vel.length(); e.obj.quaternion.copy(S.q); }
  if (PW.tgt && (PW.tgt.dead || PW.tgt.gone)) { if (PW.tgt.dead && (PW.order === 'engage' || e.lastKill === PW.tgt)) pwSay('splash', pwName(PW.tgt)); log('WINGMAN: ' + pwName(PW.tgt) + ' gone, back to cover'); PW.order = 'cover'; PW.tgt = null; }
  let fight = null;
  if (PW.order === 'engage') fight = PW.tgt;
  else if (PW.order === 'cover') { const H = pwHostiles(false).filter(x => x.obj.position.distanceTo(S.pos) < W.coverR); fight = H.find(x => x.tgt && x.tgt.isPlayer) || H.sort((a, b) => a.obj.position.distanceTo(S.pos) - b.obj.position.distanceTo(S.pos))[0] || null; }
  else if (PW.order === 'free') { const H = pwHostiles(false); fight = H.sort((a, b) => a.obj.position.distanceTo(P) - b.obj.position.distanceTo(P))[0] || null; }
  if (fight) { e.tgt = fight; if (e.st === 'patrol') e.st = 'attack'; e.t = 0; return false; }   // the normal fighter AI flies the fight
  e.tgt = null; e.st = 'patrol';
  let want, spd;
  if (PW.order === 'rtb') { const m = _pw1.set(BAY.c.x, BAY.c.y, BAY.mouth + 200); want = _pw2.copy(m).sub(P); const d = want.length(); want.normalize(); spd = 300;
    if (d < 400 || (S.docked && P.distanceTo(S.pos) > 3000)) { e.obj.visible = false; e.gone = true; e.down = true; const i = CONTACTS.indexOf(e.contact); if (i >= 0) CONTACTS.splice(i, 1); if (target === e.contact) target = null; log('WINGMAN: four-two recovered at Shilo'); } }
  else if (PW.order === 'hold') { const c = PW.holdAt || P, r = _pw2.copy(P).sub(c); r.y = 0; const d = r.length() || 1; r.divideScalar(d); want = _pw1.set(-r.z, 0, r.x).addScaledVector(r, (1200 - d) / 800).normalize(); spd = 200; }
  else { // join, and jam (he jams from formation, closing only when out of range)
    if (PW.order === 'jam' && PW.tgt && P.distanceTo(PW.tgt.obj.position) > W.jamR) { want = _pw2.copy(PW.tgt.obj.position).sub(P).normalize(); spd = W.maxSpd; if (!PW.farSaid) { PW.farSaid = true; pwSay('far', pwName(PW.tgt)); } }
    else { const s = pwSlot(_pw1).addScaledVector(S.vel, 0.8), to = _pw2.copy(s).sub(P), d = to.length(); want = to.normalize(); const ahead = _pw1.set(0, 0, -1).applyQuaternion(S.q).dot(want);
      spd = clamp(S.vel.length() + clamp(d * 0.35, -120, 260) * Math.sign(ahead || 1), 60, W.maxSpd); if (d < 60) { want = _pw2.set(0, 0, -1).applyQuaternion(S.q); spd = S.vel.length(); } } }
  e.calm = PW.order !== 'jam'; flyFighter(e, dt, want, spd); fighterAvoid(e, dt); return true; }
{ const f = aiFighter; aiFighter = function (e, dt) { if (e.pw) { if (e.dead) { if (!e.deadSaid) { e.deadSaid = true; pwSay('lost'); PW.lostT = clockT; PW.tgt = null; log('WINGMAN: four-two shot down'); } return; } e.deadSaid = false; if (e.gone) return; if (pwFly(e, dt)) return; }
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
// ----- 1 and 2: who are you talking to -----
const AI_SHIPS = { yehoshua: { re: /(yehoshua)/, name: 'Yehoshua', voice: 'yehoshua', who: 'the battleship Yehoshua (deck and bridge; holds station east of Shilo; refit bay on the middle deck for Shofar four-one)' },
  benayahu: { re: /(benayahu|benaiah|ben a yahu|ben ayahu|benny yahoo)/, name: 'Benayahu', voice: 'benayahu', who: 'the frigate Benayahu, moored at Shilo\'s arm' },
  yoav: { re: /(yoav|joab|yo av|yoab)/, name: 'Yoav', voice: 'yoav', who: 'the cruiser Yoav, Yehoshua\'s escort' },
  zev71: { re: /((?:zevulun|zebulun|zevulon) )?(seven one|7 1|71)\b/, name: 'Zevulun 71', voice: 'zev71', who: 'the hauler Zevulun seven-one, a civilian cargo crew' },
  zev72: { re: /((?:zevulun|zebulun|zevulon) )?(seven two|7 2|72)\b/, name: 'Zevulun 72', voice: 'zev72', who: 'the hauler Zevulun seven-two, a civilian cargo crew' },
  zev73: { re: /((?:zevulun|zebulun|zevulon) )?(seven three|7 3|73)\b/, name: 'Zevulun 73', voice: 'zev73', who: 'the hauler Zevulun seven-three, a civilian cargo crew' },
  kinor: { re: /(kinor|keener|kino|kenor|kinnor)/, name: 'Kinor 1', voice: 'kinor', who: 'Kinor flight lead, two Gidons on patrol (they fly dark and prefer quiet radio)' } };
function aiAddr(n, raw) { const head = n.split(' ').slice(0, 4).join(' ');
  if (PW_ADDR.test(n)) return { to: 'wing', rest: n.replace(PW_ADDR, '').replace(/^(?:this is )?(?:shofar )?(?:four one|4 1|41)\b[ ,]*/, '').trim() };
  if (/^(?:\S+ )?(?:instructor|coach|teacher)\b/.test(n)) return { to: 'ins' };
  for (const [k, s] of Object.entries(AI_SHIPS)) if (new RegExp('^(?:\\S+ ){0,1}' + s.re.source).test(head)) return { to: k };
  if (typeof INS !== 'undefined' && INS.id && /\?\s*$/.test(raw) && n.split(' ').length >= 3) return { to: 'ins' };   // a question during a training flight
  return null; }
function aiContacts() { const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(S.q), up = new THREE.Vector3(0, 1, 0).applyQuaternion(S.q), L = [];
  for (const c of CONTACTS) { if (!c.obj || c.obj.visible === false || c.plan === 'gate') continue; const p = c.obj.getWorldPosition ? c.obj.getWorldPosition(new THREE.Vector3()) : c.obj.position, v = p.clone().sub(S.pos), d = v.length(); if (d > 60000 || d < 1) continue;
    const e = c.ent, h = v.clone().addScaledVector(up, -v.dot(up)), clock = ((Math.round(Math.atan2(h.clone().cross(fwd).dot(up), h.dot(fwd)) / (Math.PI / 6)) + 12) % 12) || 12;
    L.push({ d, s: (c.name) + (e && e.fac === 'mid' ? ' (hostile' + (e.hl < e.hlMax ? ', hull ' + Math.round(100 * e.hl / e.hlMax) + '%' : '') + (e.tgt && e.tgt.isPlayer ? ', on you' : '') + ')' : '') + ': ' + (d / 1000).toFixed(1) + ' km, ' + clock + " o'clock" }); }
  return L.sort((a, b) => a.d - b.d).slice(0, 14).map(x => x.s).join('; '); }
const AI_ACT_SCHEMA = { type: 'object', additionalProperties: false, required: ['reply', 'action'], properties: { reply: { type: 'string' }, action: { type: 'string' } } };
function aiOptsFor(name) { const c = CONTACTS.find(x => x.name === name); if (!c) return { list: [] }; const t = target; target = c; try { return commOptions(); } finally { target = t; } }
async function aiTalkShip(k, heard) { const s = AI_SHIPS[k]; if (AI.talkBusy) { say('Still waiting on the last answer'); return; } AI.talkBusy = true; say('To ' + s.name + ': ' + heard); sound.cue('squelchOn');
  try { const opts = aiOptsFor(s.name).list, labels = opts.map(o => o.label);
    const sys = AI_WORLD + '\nYour job now: you are ' + s.who + ', answering Shofar four-one on the radio. The words come from speech recognition and may be misheard.\nRules:\n- One or two short radio sentences, opening with "Four-one, ' + s.name.replace(/ (\d)(\d)$/, ' $1-$2') + '" or similar.\n- Stay in character; use only the facts in the live picture.\n- If the pilot asks for something one of the listed actions does, set action to that label exactly and leave reply empty: the game runs it. Never grant clearances yourself.\n- Otherwise action is "none".' + AI_UNCLEAR;
    const user = 'Live picture now:\n' + aiState() + '\nContacts from the pilot: ' + aiContacts() + '\n\nActions the game offers right now: ' + (labels.join(' | ') || 'none') + '\n\nThe pilot said: "' + heard.replace(/"/g, "'") + '"';
    const out = await aiCall(sys, [...(AI.histS[k] || []).slice(-6), { role: 'user', content: user }], AI_ACT_SCHEMA, 800, s.name);
    if (!out) { aiLine(s.voice, 'Four-one, say again, you are broken.', true); return; }
    (AI.histS[k] = AI.histS[k] || []).push({ role: 'user', content: 'Pilot: ' + heard }, { role: 'assistant', content: JSON.stringify(out) });
    const i = labels.findIndex(l => l.toLowerCase() === String(out.action || '').trim().toLowerCase()); log('AI TALK ' + s.name + ': "' + heard + '" -> ' + (i >= 0 ? 'action ' + labels[i] : 'reply'));
    if (i >= 0) { const o = opts[i]; radioQ.length = 0; radioId(typeof o.r === 'function' ? o.r() : o.r); if (o.p === 'p_ident' && target) target.vox = true; return; }
    if (out.reply) aiLine(s.voice, out.reply.slice(0, 300), true);
  } finally { AI.talkBusy = false; } }
AI.histS = {};
// the wingman by AI: what the fixed phrases did not catch
const PW_ACTS = ['none', 'join', 'cover', 'engage', 'jam', 'hold', 'free', 'rtb'];
const PW_SCHEMA = { type: 'object', additionalProperties: false, required: ['reply', 'order', 'target'], properties: { reply: { type: 'string' }, order: { type: 'string', enum: PW_ACTS }, target: { type: 'string' } } };
async function aiTalkWing(heard, unclear) { if (AI.talkBusy) { say('Still waiting on the last answer'); return; } AI.talkBusy = true; say('To four-two: ' + heard);
  try { const sys = AI_WORLD + `
Your job now: you are Shofar four-two, the player's wingman, flying a Gidon on his right wing. You answer him on the radio and may take an order.
Orders the game can fly: join (form on his wing), cover (take whoever threatens him), engage (attack one named hostile), jam (jam one named hostile from formation), hold (orbit where you are), free (hunt on your own), rtb (fly home to Shilo), none.
Rules:
- Reply in one short radio sentence starting "Four-two". Use only the facts in the picture.
- For engage or jam, target is a hostile's name from the contacts list exactly, or "my target" for the pilot's tracked contact, or "lead" for the raider most dangerous to him.
- If he is only talking, order is none. If you are not sure what he wants, order is none and you ask.` + AI_UNCLEAR;
    const st = pwUp() ? 'Four-two is up: order ' + PW.order + (PW.tgt ? ' on ' + pwName(PW.tgt) : '') + ', ' + (PW.e.obj.position.distanceTo(S.pos) / 1000).toFixed(1) + ' km from the pilot, hull ' + Math.round(100 * PW.e.hl / PW.e.hlMax) + '%' : 'Four-two is not up (on the deck at Shilo). An order other than join cannot be flown; join launches him.';
    const user = 'Live picture now:\n' + aiState() + '\n' + st + '\nContacts from the pilot: ' + aiContacts() + '\n\nThe pilot said: "' + heard.replace(/"/g, "'") + '"' + (unclear ? '\n(These words matched no command. Speech recognition may have garbled them. Ask him naturally, or stay silent with an empty reply if he plainly is not talking to anyone.)' : '');
    const out = await aiCall(sys, [...(AI.histS.wing || []).slice(-6), { role: 'user', content: user }], PW_SCHEMA, 800, 'four-two');
    if (!out) { if (pwUp()) aiLine('wing', 'Four-two, say again.', true); return; }
    (AI.histS.wing = AI.histS.wing || []).push({ role: 'user', content: 'Pilot: ' + heard }, { role: 'assistant', content: JSON.stringify(out) });
    log('AI TALK four-two: "' + heard + '" -> ' + out.order + (out.target ? ' ' + out.target : ''));
    let ok = true; if (out.order && out.order !== 'none') ok = pwOrder(out.order, String(out.target || '').toLowerCase().replace(/^orev (\d)$/, 'orev $1'), true);
    if (out.reply && (pwUp() || !ok)) aiLine(pwUp() ? 'wing' : 'ctlA', out.reply.slice(0, 240), true); else if (out.order === 'join' && ok) pwSay('launch', '', 'ctlA');
  } finally { AI.talkBusy = false; } }
// the instructor answers in his own (Edge) voice, on his caption strip
async function aiTalkIns(heard, unclear) { if (AI.talkBusy) return; AI.talkBusy = true; say('To the instructor: ' + heard);
  try { const sys = AI_WORLD + `
Your job now: you are the EW instructor flying with the pilot on a training flight. He just asked you something. Answer like a calm instructor in one to three short spoken sentences, with numbers where they help. Use only the facts and rules below and in the picture.
EW rules of this sim: bands S (search radar), T (track / fire control), L (data link), M (missile seeker). Spot jamming puts full power on one band; barrage spreads a quarter on each, so burn-through doubles. Burn-through (inside it the victim sees through your noise): search ${EW_BT.S} m, track ${EW_BT.T} m, seeker ${EW_BT.M} m. A raider's radar finds you out to ${EW_RADAR / 1000} km when not jammed; Doppler radars (Orev) lose you when you fly across their line of sight (the notch), pulsed radars (Orev-B, Zevach) see you best nose-on. Hostile receivers hear your radar out to ${EW_HEAR.radar / 1000} km and your jammer out to ${EW_HEAR.jam / 1000} km, a bearing only; two raiders hearing you cross bearings into a fix. Linked raiders share what any one of them sees (a cue); jamming their link breaks that. Your heat (throttle, boost) and flash (guns, lights) give you away at close range. EMCON means your radar is off.
Do not use the response JSON for anything but the spoken answer; action is always "none".` + AI_UNCLEAR.replace('Four-one, say again', 'Say again?');
    const R = ewRanges(), ins = 'Training: ' + (EWT.id ? ewtName(EWT.id) : 'none') + '. Instructor last said: ' + (INS.text || 'nothing') + '. Faults so far: ' + (INS.faults.slice(-5).map(f => f.f).join(', ') || 'none') + '.\nPilot EW: radar ' + (S.emcon ? 'off (EMCON)' : 'on') + ', jammer ' + (S.jam ? EW.mode + (EW.mode === 'spot' ? ' ' + EW.band : '') : 'off') + ', throttle ' + Math.round(S.thr * 100) + '%' + (S.boosting ? ', boosting' : '') + '. Own signature now: heat ' + (R.ir / 1000).toFixed(1) + ' km, flash ' + (R.eo / 1000).toFixed(1) + ' km, heard ' + (R.heard / 1000).toFixed(1) + ' km.\nWho has him: ' + ((EW.seenL || []).map(x => x.name + ' by ' + x.how).join(', ') || (EW.seenLast && clockT - EW.seenLast.t < 30 ? 'lately ' + EW.seenLast.name + ' by ' + EW.seenLast.how : 'nobody')) + '.';
    const user = 'Live picture now:\n' + aiState() + '\n' + ins + '\nContacts from the pilot: ' + aiContacts() + '\n\nThe pilot ' + (unclear ? 'said (these words matched no command and speech recognition may have garbled them; ask him naturally what he meant, or leave reply empty if he plainly is not talking to you)' : 'asked') + ': "' + heard.replace(/"/g, "'") + '"';
    const out = await aiCall(sys, [...(AI.histS.ins || []).slice(-6), { role: 'user', content: user }], AI_ACT_SCHEMA, 900, 'instructor');
    if (!out) { insSpeak('Say again?', 'step'); return; } if (!out.reply) { log('AI TALK instructor: "' + heard + '" -> no answer'); return; }
    (AI.histS.ins = AI.histS.ins || []).push({ role: 'user', content: 'Pilot: ' + heard }, { role: 'assistant', content: JSON.stringify(out) });
    log('AI TALK instructor: "' + heard + '"'); insSpeak(out.reply.slice(0, 400), 'step');
  } finally { AI.talkBusy = false; } }
// the router on the X press: the wingman's fixed phrases first (no wait), then the grammar and Shilo, then ships and the instructor by AI
{ const f = vcRun; vcRun = function (alts, why) { const heard = alts && alts[0] ? String(alts[0]) : '', n = vcNorm(heard), A = n ? aiAddr(n, heard) : null;
    const done = (label, run) => { run(); log('VOICE CMD: "' + heard + '" -> ' + label); sound.cue('vcok'); return { t: n, g: 'COMMS', label, run() {} }; };
    if (A && A.to === 'wing') { const fp = pwFast(A.rest, true); if (fp) return done('four-two ' + fp.o, () => pwOrder(fp.o, fp.tp));
      if (aiReady() && !AI.bad) return done('four-two (live AI)', () => aiTalkWing(heard)); if (/join/.test(A.rest)) return done('four-two join', () => pwOrder('join')); if (pwUp()) return done('four-two say again', () => pwSay('again')); }
    const m = f(alts, why); if (m && !m.refuse) return m;
    if (pwUp()) { const fp = pwFast(n, false); if (fp && fp.o !== 'join' && fp.o !== 'engage') return done('four-two ' + fp.o, () => pwOrder(fp.o, fp.tp)); }
    if (A && aiReady() && !AI.bad) { if (A.to === 'ins') return done('instructor (live AI)', () => aiTalkIns(heard)); if (AI_SHIPS[A.to]) return done(AI_SHIPS[A.to].name + ' (live AI)', () => aiTalkShip(A.to, heard)); }
    // nothing understood (Tov 12 Dec): the station you are most likely calling answers like a real operator in place of the miss tone
    if (!m && why !== 'test' && aiUnclearOk(n)) { const to = typeof INS !== 'undefined' && INS.id ? 'ins' : pwUp() && raid.active ? 'wing' : 'ctl';
      const label = 'not understood, ' + ({ ins: 'instructor', wing: 'four-two', ctl: 'Shilo Control' })[to] + ' asks (live AI)';
      log('VOICE CMD: "' + heard + '" -> ' + label); if (to === 'ins') aiTalkIns(heard, true); else if (to === 'wing') aiTalkWing(heard, true); else aiTalk(heard, true);
      return { t: n, g: 'AI', label, run() {} }; }
    return m; }; }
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
Tasks: attack_player (the Israelite fighter that is hunting you; only if someone has him on a sensor), attack_haulers (Zevulun cargo ships: your real prize), attack_fighters (patrol fighters), regroup (pull back to your gate and gather), withdraw (run for deep space; use when badly hurt or outnumbered).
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
  if (!aiReady() || AI.bad || paused) return; if ((RC.t -= dt) > 0) return; RC.t = AI_TAC.raid.every; rcPlan(); }
// a raider under orders: pick targets of the kind it was told, or fly to the rally point
function rcFly(e, dt) { const c = e.cmd; if (!raid.list.includes(e) || e.st === 'flee' || e.dead || e.gone) return false;
  if (c.task === 'regroup') { const g = gates[2].position, P = e.obj.position, d = P.distanceTo(g); if (d < AI_TAC.raid.rallyDone) { e.tgt = null; e.calm = true; flyFighter(e, dt, _pw1.copy(g).sub(P).normalize().cross(_pw2.set(0, 1, 0)).normalize(), 180); return true; }
    e.tgt = null; e.calm = false; flyFighter(e, dt, _pw1.copy(g).sub(P).normalize(), FIGHTER.max); fighterAvoid(e, dt); return true; }
  const want = c.task === 'attack_player' ? 'player' : c.task === 'attack_haulers' ? 'freighter' : c.task === 'attack_fighters' ? 'fighter' : null; if (!want) return false;
  const ok = x => want === 'player' ? x && x.isPlayer : x && x.kind === want && !x.isPlayer;
  if (!ok(e.tgt) || e.tgt.dead || e.tgt.gone) { const L = enemiesOf(e).filter(ok); let best = null, bd = 1e12; for (const x of L) { const d = x.obj.position.distanceTo(e.obj.position); if (d < bd) { bd = d; best = x; } } if (best) { e.tgt = best; e.t = 0; if (e.st === 'patrol') e.st = 'attack'; } }
  else e.t = Math.max(e.t, -6);   // keep the ordered target (the brain re-picks after 8 s otherwise)
  return false; }
{ const f = updateRaid; updateRaid = function (dt) { const was = raid.active; f(dt); if (was && !raid.active) { RC.t0 = 0; } if (!paused && !SHOT) { rcUpdate(dt); pwAuto(); } }; }
// ----- start page -----
{ const st = $('aistat'); if (st) { const d = document.createElement('label'); d.style.cssText = 'display:block;margin-top:6px;font:14px Inter,sans-serif;color:#b8c7d6';
    d.innerHTML = '<input type="checkbox" id="pwbox"> Fly with a wingman: Shofar four-two follows you out of the bay. Without the tick, say "Four-two, join on me" in flight.'; st.after(d); $('pwbox').checked = PW.auto;
    $('pwbox').onchange = e => { PW.auto = e.target.checked; try { localStorage.setItem('shofarWing', PW.auto ? '1' : '0'); } catch (x) {} log('wingman ' + (PW.auto ? 'on' : 'off') + ' at launch'); }; } }
if (Q.has('debug')) window.__crew = { PW, RC, AI_TAC, order: (o, t) => pwOrder(o, t), spawn: h => pwSpawn(h || 'call'), addr: t => aiAddr(vcNorm(t), t), fast: (t, a) => pwFast(vcNorm(t), a), pic: () => rcPicture(), plan: () => rcPlan(), tgt: p => pwName(pwTarget(p)) };
