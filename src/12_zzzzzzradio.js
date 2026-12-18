// ===== CB: three radio channels (Tov, 17 Dec 2026: "a general radio channel for all comms. But that gets crowded. So there should be a second channel for
// Traffic, and a third for Tactical. Tactical is between me and my wingman, or warships during combat. Nothing else would be on there. Traffic is for landing
// and take-off permissions, and other traffic control issues. General is for all the general chatter.") =====
// GENERAL carries the chatter between ships. TRAFFIC carries the controllers: Shilo Control, Range Control, Mitzpe and the deck at Yehoshua, with the haulers
// they clear in and out. TACTICAL carries Shofar Two, and the warships while a raid is on. You listen on one channel (RADIO on the dash strip, the - key, or
// "Computer, traffic channel"). Three things reach you on any channel: a call addressed to you, an answer to your own call, and Tactical, which the second
// receiver always monitors so no threat call is missed. Naming a station tunes the radio for you: a landing call goes out on Traffic, an order to Two on Tactical.
// While you sit on Tactical no new chatter is ordered from the live AI. Log lines start "RADIO:".
const CH = { sel: 'gen', names: { gen: 'GENERAL', tfc: 'TRAFFIC', tac: 'TACTICAL' }, order: ['gen', 'tfc', 'tac'], pass: { gen: 0, tfc: 0, tac: 0 }, heard: { gen: 0, tfc: 0, tac: 0 }, amb: {}, t: 0 };
const CH_CTL = /^(Shilo Control|Yerushalayim Approach|Yehoshua Deck|Range Control|Mitzpe Base)$/, CH_WAR = /^(yoav|benayahu|yehoshua|kinor)$/;
for (const g of AMBIENT) { const c = g.some(id => LINES[id] && CH_CTL.test(LINES[id].who)) ? 'tfc' : 'gen'; for (const id of g) CH.amb[id] = c; }
// which channel a line is on, and whether it is for you whatever you listen to
function chOf(n) { if (n.ch) return n.ch; if (n.id) { if (/^(w_|f_)/.test(n.id) || /^[pr]_(esc|con)_/.test(n.id)) return 'tac'; if (CH.amb[n.id]) return CH.amb[n.id]; if (/^\d\d_/.test(n.id)) return 'tfc'; if (/^(k|b|y|z|x|m|c|h|r)\d/.test(n.id)) return 'gen'; return 'tfc'; }
  if (n.voice === 'wing') return 'tac'; if (n.voice === 'mitzpe' && /^All stations/.test(n.text || '')) return 'tac'; if (/^(ctlA|ctlB|range|mitzpe)$/.test(n.voice)) return 'tfc'; if (CH_WAR.test(n.voice) && raid.active) return 'tac'; return 'gen'; }
function chMine(n) { if (n.first || n.voice === 'claude') return true; if (n.id) return !CH.amb[n.id] && !/^\d\d_/.test(n.id); return /\bShofar (One|1|Two|2|flight)\b/.test(n.text || ''); }
function chSet(c, how) { if (!CH.names[c] || c === CH.sel) return false; CH.sel = c; log('RADIO: channel ' + CH.names[c] + ' (' + how + ')'); if (how !== 'auto') say('Radio: ' + CH.names[c].toLowerCase() + ' channel'); sound.cue('radar'); if (typeof fnDraw === 'function') { fnKey = ''; fnDraw(); } return true; }
function chCycle(how = 'switch') { return chSet(CH.order[(CH.order.indexOf(CH.sel) + 1) % 3], how); }
// the head of the queue: lines on a channel you are not listening to pass unheard
{ const f = updateRadio; updateRadio = function (dt) { if (!radioCur) while (radioQ.length) { const n = radioQ[0]; if (n.chOk) break; const c = chOf(n); n.ch = c;
      if (c === CH.sel || c === 'tac' || chMine(n) || (typeof TUT !== 'undefined' && TUT.on)) { n.chOk = true; break; }
      radioQ.shift(); CH.pass[c]++; if (n.kk && typeof kkForget === 'function') kkForget(n.text, n.voice); }
    const was = radioCur; f(dt); const n = radioCur; if (n && n !== was) { const c = n.ch || chOf(n); CH.heard[c]++; if (capText) setCaption((c === 'tac' ? 'TAC' : c === 'tfc' ? 'TFC' : 'GEN') + ' · ' + capWho, capText); } }; }
// an AI chatter exchange is on Traffic when a controller speaks in it, on Tactical when it is warships talking during a raid, else on General
{ const f = aiQueue; aiQueue = function (lines) { const n0 = radioQ.length, c = lines.some(l => /^ctl/.test(l.speaker)) ? 'tfc' : raid.active && lines.every(l => CH_WAR.test(l.speaker)) ? 'tac' : 'gen'; f(lines); for (let i = n0; i < radioQ.length; i++) if (!radioQ[i].ch) radioQ[i].ch = c; }; }
// no new chatter is ordered while you listen on Tactical: nothing of it would be heard
{ const f = aiRefill; aiRefill = function () { if (CH.sel === 'tac') return; return f.apply(this, arguments); }; }
// naming a station tunes the radio
function chFor(heard) { const n = vcNorm(heard); if (!n || NOTE_TO.test(String(heard).trim())) return null; const A = aiAddr(n, heard);
  if (PW_ADDR.test(pwLight(heard)) || (A && A.to === 'wing')) return 'tac'; if (DOCK_RE.test(n) || (MZ_RE.test(n) && !MZ_VERB.test(n)) || RNG_RE.test(n) || AI_ADDR.test(n)) return 'tfc';
  if (A && AI_SHIPS[A.to]) return raid.active && CH_WAR.test(A.to) ? 'tac' : 'gen'; return null; }
{ const f = vcRun; vcRun = function (alts, why) { const heard = alts && alts[0] ? String(alts[0]) : ''; if (heard && why !== 'test') { const c = chFor(heard); if (c) chSet(c, 'auto'); } return f(alts, why); }; }
{ const f = commSend; commSend = function (i) { const who = comm.opts && comm.opts.who || ''; chSet(/CONTROL|BASE|DECK|APPROACH/.test(who) || !target ? 'tfc' : raid.active ? 'tac' : 'gen', 'auto'); return f.apply(this, arguments); }; }
FN.push(['RADIO', () => chCycle(), () => CH.sel !== 'gen', () => 'RADIO ' + ({ gen: 'GEN', tfc: 'TFC', tac: 'TAC' })[CH.sel]]); fnKey = ''; fnDraw();
addEventListener('keydown', e => { if (!e.repeat && e.code === 'Minus' && !paused && !(typeof comm !== 'undefined' && comm.open)) chCycle('key'); });
VC_CMDS.push(['COMMS', 'general channel / traffic channel / tactical channel', /^(?:radio |switch to |select |go to |channel )(general|traffic|tactical)(?: channel| radio| frequency| net)?$|^(general|traffic|tactical) (?:channel|radio|frequency|net)$/, m => chSet({ general: 'gen', traffic: 'tfc', tactical: 'tac' }[m[1] || m[2]], 'voice') || say('Radio is on ' + CH.names[CH.sel].toLowerCase())],
  ['COMMS', 'channel 1, 2 or 3', /^(?:radio |switch to |select |go to )?channel (one|two|three|1|2|3)$/, m => { const c = CH.order[({ one: 1, two: 2, three: 3 }[m[1]] || +m[1]) - 1]; chSet(c, 'voice') || say('Radio is on ' + CH.names[CH.sel].toLowerCase()); }],
  ['COMMS', 'next channel', /^(?:next|change|switch) (?:radio )?channel$/, () => chCycle('voice')]);
GUIDE.push(['Radio channel', '-', '', 'RADIO button under the scope: GEN, TFC, TAC']); GUIDE_PAGES[3][1].splice(1, 0, 'Radio channel');
// a tally for the log and the review
{ const f = log; log = function (m) { if (m === 'session ended' || /^flight ended from the cockpit/.test(String(m))) f('RADIO: heard ' + Object.entries(CH.heard).map(([k, v]) => CH.names[k].toLowerCase() + ' ' + v).join(', ') + '; passed unheard on other channels ' + Object.entries(CH.pass).map(([k, v]) => CH.names[k].toLowerCase() + ' ' + v).join(', ') + '; listening on ' + CH.names[CH.sel].toLowerCase() + ' at the end'); return f.apply(this, arguments); }; }
if (Q.has('debug')) window.__ch = { CH, chSet, chOf, chMine };
