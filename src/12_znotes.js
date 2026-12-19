// ===== THE LOG KEEPS EVERYTHING SAID; NOTES FOR CLAUDE (build BJ, 12 Dec 2026) =====
// Tov, 12 Dec: "I want the log file to retain records of all recorded voice, radio and notes. Let's treat Claude as the designer and I can radio
// Claude like any other recipient. Those transmissions will serve as development notes and observations."
//  - Every radio line the game plays goes into the log as "RADIO who: text" (AI lines already log as "AI RADIO").
//  - Long voice notes (over 6.5 s) are now written out by Whisper too: "VOICE n note text: ...". Up to 28 s a piece; longer notes in pieces.
//  - A call that opens with "Claude" is a designer note: "DESIGNER NOTE n: ...", on the X press or hands-free, short or long. No answer on the radio,
//    a soft cue and "Noted for Claude" on the caption. At the end of the flight the log lists all of them together under "DESIGNER NOTES".
const NOTES = { list: [], q: [], busy: false };
const NOTE_TO = /^(?:hey |ok |okay )?(?:claude|claud|clawed|clawd|claw it|claw|clod|clot|klaud|klod|clyde|clide|clade|flawd|flawed|flaw|cloud|quad|quod|glod)\b[\s,.:!-]*/i;   /* BK flight: Whisper wrote "Claw it" and "Flaw" */
const noteSnap = () => NOTES.snap && clockT - NOTES.snap.t < 90 ? ' [snapshot ' + NOTES.snap.name + ', taken ' + Math.round(clockT - NOTES.snap.t) + ' s earlier]' : '';   /* BM: a note made soon after a snapshot names the picture, so the review can say which file to open */
function noteSave(id, text, how) { const t = text.replace(NOTE_TO, '').trim(); if (!t) { say('Claude is listening: say your note'); return; } if (typeof AI !== 'undefined') AI.conv = null;   /* a note ends any talk with a station */
  NOTES.list.push({ id, t: t + noteSnap(), at: Math.round(clockT) }); log('DESIGNER NOTE ' + id + ' (' + how + '): ' + t + noteSnap()); say('Noted for Claude'); sound.cue('vcok');
  if (typeof KK !== 'undefined' && KK.state === 'ready') aiLine('claude', 'Noted.', true); }   /* BL: you hear him take the note (made once, then kept) */
// hands-free: speech that starts within HF_VAD.noteGap seconds of the end of a note to Claude is the same note carrying on
function noteMore(id, t, span) { const last = NOTES.list[NOTES.list.length - 1]; if (!last || !span || !NOTES.hfEnd || span.start - NOTES.hfEnd > HF_VAD.noteGap) return false;
  NOTES.hfEnd = span.end; last.t += ' ' + t; log('DESIGNER NOTE ' + last.id + ' (carries on, ' + id + '): ' + t); return true; }
// a short call to Claude, on the X press or hands-free
{ const f = vcRun; vcRun = function (alts, why) { const a0 = alts && alts[0] ? String(alts[0]).trim() : ''; if (!NOTE_TO.test(a0) || why === 'test') return f(alts, why);
    const q = a0.replace(NOTE_TO, '').trim(), ask = q && NOTE_Q.test(q) && aiReady() && !AI.bad;
    if (ask) { AI.conv = null; NOTES.list.push({ id: VC.id, t: q + noteSnap(), at: Math.round(clockT) }); log('DESIGNER NOTE ' + VC.id + ' (question): ' + q + noteSnap()); sound.cue('vcok'); noteAsk(VC.id, a0); } else noteSave(VC.id, a0, 'short');
    return { t: vcNorm(a0), g: 'NOTE', label: ask ? 'question for Claude (live AI)' : 'note for Claude', run() {} }; }; }
// long speech: Whisper writes it out in 28 s pieces, one job at a time behind the commands
function whLong(id, pcm, rate, how, span) { if (WH.state !== 'ready' || !WH.worker) return; const step = Math.floor(rate * 28), parts = [];
  for (let i = 0; i < pcm.length; i += step) parts.push(pcm.slice(i, Math.min(pcm.length, i + step)));
  NOTES.q.push({ id, parts, rate, how, span, out: [] }); noteNext(); }
function noteNext() { if (NOTES.busy) return; const j = NOTES.q[0]; if (!j) return; const p = j.parts.shift(); if (!p) { NOTES.q.shift(); noteDone(j); noteNext(); return; }
  NOTES.busy = true; const job = ++WH.job;
  WH.cb[job] = d => { NOTES.busy = false; if (d.err) log('whisper (long note ' + j.id + '): ' + d.err); else j.out.push(whDedupe((d.text || '').replace(/\[[^\]]*\]/g, ' ')).trim()); noteNext(); };
  WH.worker.postMessage({ kind: 'run', job, maxTok: 0, pcm: p, rate: j.rate, prompt: 'Claude, note for the designer. Shilo Control. Shofar One. Shofar Two. Yehoshua. Orev raider. Jammer. Gidon.' }, [p.buffer]); }
function noteDone(j) { const t = j.out.join(' ').replace(/\s+/g, ' ').trim(); if (!t) { log('VOICE ' + j.id + ' note text: (nothing heard)'); return; }
  if (NOTE_TO.test(t)) { noteSave(j.id, t, j.how === 'note' ? 'long note' : 'hands-free, long'); if (j.span) NOTES.hfEnd = j.span.end; return; }
  if (j.how !== 'note' && noteMore(j.id, t, j.span)) return;
  log((j.how === 'note' ? 'VOICE ' : 'VOICE HF ') + j.id + ' note text: "' + t + '"'); }
// every radio line in the log (the AI ones log themselves when they play)
{ const f = setCaption; setCaption = function (who, text) { if (text && !(radioCur && radioCur.tts) && text !== NOTES.lastCap) { NOTES.lastCap = text; log('RADIO ' + (who || '?') + ': ' + text); } else if (!text) NOTES.lastCap = ''; return f.apply(this, arguments); }; }
// the flight's notes for Claude, together at the end of the log
{ const f = log; log = function (m) { { const sm = /^SNAP \d+: (\S+)/.exec(String(m)); if (sm) NOTES.snap = { name: sm[1], t: clockT }; }
    /* BZ (BY flight: two headset sessions in one page, and only the first got its notes block and review): each new headset session is reviewed afresh. Long phrases said with no wake word are kept for the recommendations file, in case they were notes. */
    if (/^session opened after/.test(String(m)) && (NOTES.reviewed || NOTES.done)) { NOTES.reviewed = false; NOTES.done = false; NOTES.session = (NOTES.session || 1) + 1; }
    { const ig = /^VOICE HF \d+ ignored \(no wake word\): "(.+)"$/.exec(String(m)); if (ig && ig[1].split(/\s+/).length >= 8) (NOTES.heard = NOTES.heard || []).push({ at: Math.round(clockT), t: ig[1] }); }
    if ((m === 'session ended' || /^flight ended from the cockpit/.test(m)) && NOTES.list.length && !NOTES.done) { NOTES.done = true;
      f('DESIGNER NOTES (' + NOTES.list.length + '):\n' + NOTES.list.map((n, i) => '  ' + (i + 1) + '. [' + Math.floor(n.at / 60) + ':' + String(n.at % 60).padStart(2, '0') + '] ' + n.t).join('\n')); }
    return f.apply(this, arguments); }; }
if (Q.has('debug')) window.__notes = { NOTES, save: (t, id) => noteSave(id || 970, t, 'test'), long: (b64, rate, id) => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); whLong(id || 980, new Float32Array(u.buffer), rate || 16000, 'note'); } };
// ----- Claude the designer reads the flight (Tov, 12 Dec: "Will the AI be able to make its own recommendations for improvements and fixes?") -----
// With the live AI key on: a question to Claude ("Claude, what have you noticed?") is answered on the radio from a digest of this flight's log,
// and when the flight ends one call writes "DESIGNER REVIEW" into the log before the record is saved. The AI reads only what the log holds
// (numbers and words); it has no view of the picture in the headset.
AI_SPK.claude = 'Claude'; AI_VPREF.claude = ['Andrew', 'Brian', 'Guy']; KK_ALIAS.claude = 'yoav';
const NOTE_KEEP = /fps|VOICE (MISS|REFUSED|CMD|HF)|note text|DESIGNER NOTE|INSTRUCTOR|guns|[Rr]aid|RAID CMD|WINGMAN|wake:|canopy|AI TALK|stalled|fail|error|dock|drill: |hands-free|whisper|kokoro|session|XR|haptic|shot down|kill|missile|EW |jam|SEEN|RADIO /;
/* BM (in-game Claude, BL review: the digest kept 226 of 1880 lines, newest only, so the build's test lines from early in the flight were lost):
   test lines are always kept (up to 60% of the space), the rest fills with the newest other lines, and a count block made from the whole log leads. */
const NOTE_TEST = /CREDITS:|WORKSHOP:|ORBIT:|SHIELD:|ARMOUR:|SALVAGE:|WINGMAN (rejoin|plan|unable|status|route)|MOON BASE|MOON:|MITZPE|TIME:|BOOST:|SKY you|TACTICAL RESULT|Gilgal: |DESIGNER (NOTE|LIVE NOTE|ANSWER)|VOICE (MISS|REFUSED)|live notebook|design brief|mic request|joined to the held|kokoro voices|live AI radio|CLIP|blast door|SNAP|note text|guns total|raid pilots|AI totals|ignored \(no wake/;
function noteStats() { const med = a => { if (!a.length) return null; const b = a.slice().sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; }, p10 = a => a.length ? a.slice().sort((x, y) => x - y)[Math.floor(a.length / 10)] : null;
  const num = (re, i = 1) => LOG.map(l => re.exec(l)).filter(Boolean).map(m => +m[i]), cnt = re => LOG.filter(l => re.test(l)).length;
  const fps = num(/, VR, .* frames at (\d+) per s/), form = LOG.map(l => /WINGMAN formation: (\d+) m off his slot, attitude (\d+) deg/.exec(l)).filter(Boolean), made = num(/\(Kokoro, made in ([\d.]+) s/), first = num(/\(Kokoro, first words in ([\d.]+) s/);
  const f1 = x => x == null ? 'none' : (+x).toFixed(1);
  return ['Counts from the whole log (' + LOG.length + ' lines):',
    ' fps samples ' + fps.length + ', median ' + f1(med(fps)) + ', lowest tenth ' + f1(p10(fps)),
    ' wingman formation samples ' + form.length + ', within 6 m and 6 deg ' + form.filter(m => +m[1] <= 6 && +m[2] <= 6).length + '; rejoin lines ' + cnt(/WINGMAN rejoin/) + '; plan lines ' + cnt(/WINGMAN plan/) + '; unable ' + cnt(/WINGMAN unable/),
    ' Kokoro lines made at their turn ' + made.length + ' (median ' + f1(med(made)) + ' s, longest ' + f1(made.length ? Math.max(...made) : null) + ' s); streamed replies ' + first.length + ' (first words median ' + f1(med(first)) + ' s); Edge fallbacks ' + cnt(/AI RADIO [^(]*\(Edge, Kokoro/) + '; voices stalled ' + cnt(/voice stalled/),
    ' voice: phrases ' + cnt(/^\S+ s {2}VOICE HF \d+/) + ', ignored without a wake word ' + cnt(/ignored \(no wake/) + ', misses ' + cnt(/VOICE MISS/) + ', refused ' + cnt(/VOICE REFUSED/) + ', hesitation joins ' + cnt(/joined to the held/),
    ...placeStats(),
    ' designer notes ' + cnt(/DESIGNER NOTE/) + ', live notes ' + cnt(/DESIGNER LIVE NOTE/) + ', snapshots ' + cnt(/SNAP \d+/) + ', mic requests ' + cnt(/mic request \d+ by/) + ', wall clips ' + cnt(/CLIP /) + ', AI calls ' + cnt(/^\S+ s {2}AI (TALK|CALL)|RAID CMD \d+|WINGMAN plan/)].join('\n'); }
function noteDigest(max = 40000) { const cut = l => l.length > 260 ? l.slice(0, 260) + '...' : l, ok = l => !/recogniser \(|^\S+ s {2}MARK /.test(l);
  const keep = new Set(); let n = 0;
  for (let i = LOG.length - 1; i >= 0; i--) { const l = LOG[i]; if (!ok(l) || !NOTE_TEST.test(l)) continue; const c = Math.min(l.length, 263) + 1; if (n + c > max * 0.6) break; keep.add(i); n += c; }
  const test = keep.size;
  for (let i = LOG.length - 1; i >= 0; i--) { if (keep.has(i)) continue; const l = LOG[i]; if (!ok(l) || !NOTE_KEEP.test(l)) continue; const c = Math.min(l.length, 263) + 1; if (n + c > max) break; keep.add(i); n += c; }
  const out = [...keep].sort((a, b) => a - b).map(i => cut(LOG[i]));
  return 'Build: ' + document.title + '. Flight time ' + Math.round(clockT / 60) + ' min. Log lines kept: ' + out.length + ' of ' + LOG.length + ' (' + test + ' are test lines, kept from the whole flight; the rest are the newest).\n' + noteStats() + '\n\n' + out.join('\n'); }
const NOTE_SYS = `You are Claude, the designer of Shofar, a browser VR space combat sim flown by its owner and only test pilot, Tov (callsign Shofar One), on a Quest headset over Link from a Windows laptop. Builds are single HTML files; Tov flies a build, and its flight log comes back to you to decide what to fix.
You are given a digest of this flight's log: frame rate lines, voice commands with misses, radio traffic, instructor faults, gun and raid tallies, wingman and raid-commander lines, and Tov's own notes to you ("DESIGNER NOTE"). You see no picture, only this text. Say so when a finding would need eyes.
Be specific and honest: quote the numbers and the log wording you rely on, separate what the log shows from what you infer, and never invent an event that is absent from the digest.`;
const NOTE_ASK_SCHEMA = { type: 'object', additionalProperties: false, required: ['reply'], properties: { reply: { type: 'string' } } };
const NOTE_REV_SCHEMA = { type: 'object', additionalProperties: false, required: ['observations', 'recommendations'], properties: { observations: { type: 'array', items: { type: 'string' } },
  recommendations: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['title', 'evidence', 'fix', 'priority'], properties: { title: { type: 'string' }, evidence: { type: 'string' }, fix: { type: 'string' }, priority: { type: 'string', enum: ['high', 'medium', 'low'] } } } } } };
const NOTE_Q = /\?\s*$|^(?:what|why|how|do|does|did|can|could|should|would|is|are|any|which|tell me|give me|recommend|suggest|review|summari[sz]e|talk to me|say something|answer me|respond|speak|are you there|you there|your (?:view|thoughts|opinion|take))\b/i;   /* BL: "Claude, talk to me" gets a spoken answer */
async function noteAsk(id, text) { const q = text.replace(NOTE_TO, '').trim(); if (NOTES.asking) { say('Claude is still answering'); return; } NOTES.asking = true; say('To Claude: ' + q);
  try { const out = await aiCall([NOTE_SYS + '\n' + noteBrief(), 'Tov is asking you a question from the cockpit, by voice, in flight. Answer in two or three short spoken sentences, most useful point first. No lists.'],
      [{ role: 'user', content: 'Flight log digest so far:\n' + noteDigest(16000)  + '\n\nTov asks: "' + q.replace(/"/g, "'") + '"' }], NOTE_ASK_SCHEMA, 700, 'Claude (designer)');
    if (!out || !out.reply) { say('Claude did not answer: ' + (AI.lastErr || 'no reply')); return; }
    log('DESIGNER ANSWER ' + id + ': ' + out.reply); aiLine('claude', out.reply.slice(0, 420), true);
  } finally { NOTES.asking = false; } }
async function noteReview() { if (NOTES.reviewed || !aiReady() || AI.bad || clockT < 60) return; NOTES.reviewed = true; say('Claude is reviewing the flight...');
  const out = await aiCall([NOTE_SYS + '\n' + noteBrief(), 'The flight has ended. Write your review for the build log: up to six observations (what happened, with numbers), then up to six recommended fixes or improvements, each with a short title, its evidence from the log in a sentence or two, the change you would make in a sentence or two, and a priority. Keep every observation to two sentences. Put Tov\'s own notes first: each one deserves an answer.'],
    [{ role: 'user', content: 'Flight log digest:\n' + noteDigest()  }], NOTE_REV_SCHEMA, 8000, 'Claude (flight review)');
  /* BL (the BK review was lost to the length cap; Tov: "make space for Claude in-game recommendations"): three times the room, and a second, shorter ask for the recommendations alone */
  if (!out) { log('DESIGNER REVIEW: first answer lost (' + (AI.lastErr || '?') + '); asking for the recommendations alone');
    const o2 = await aiCall([NOTE_SYS + '\n' + noteBrief(), 'The flight has ended. Give up to six recommended fixes or improvements, most important first. Each: a short title, one sentence of evidence from the log, one or two sentences on the change, and a priority. Answer Tov\'s own notes first. Leave observations empty.'],
      [{ role: 'user', content: 'Flight log digest:\n' + noteDigest(16000)  }], NOTE_REV_SCHEMA, 8000, 'Claude (flight review, short)');
    if (!o2) { log('DESIGNER REVIEW: no answer from the AI (' + (AI.lastErr || '?') + ')'); return; }
    NOTES.recs = o2.recommendations || [];
    log('DESIGNER REVIEW (recommendations only, written by the AI from this log; it saw no picture):\n  Recommendations:\n' + (o2.recommendations || []).map((r, i) => '   ' + (i + 1) + '. [' + r.priority + '] ' + r.title + '\n      evidence: ' + r.evidence + '\n      fix: ' + r.fix).join('\n')); return; }
  NOTES.recs = out.recommendations || []; NOTES.obs = out.observations || [];
  log('DESIGNER REVIEW (written by the AI from this log; it saw no picture):\n  Observations:\n' + (out.observations || []).map(o => '   - ' + o).join('\n') + '\n  Recommendations:\n' +
    (out.recommendations || []).map((r, i) => '   ' + (i + 1) + '. [' + r.priority + '] ' + r.title + '\n      evidence: ' + r.evidence + '\n      fix: ' + r.fix).join('\n')); }
// the record waits for the review (25 s at most), so the review is inside the saved log
{ const f = voiceSave; voiceSave = async function (why, final, manual) { if (final && !NOTES.reviewed) { if (aiReady() && !AI.bad && clockT >= 60) { await f.call(this, why + ', saved before the review', false, manual); say('Flight record saved. Claude is writing the review: keep the page open for up to a minute.'); msgT = 60; }   /* CK (CJ flight: the record waited up to 60 s for the review and was never written; the page closed first) */ try { await Promise.race([noteReview(), new Promise(r => setTimeout(r, 60000))]); } catch (e) { log('DESIGNER REVIEW failed: ' + e.message); } }
    return f.call(this, why, final, manual); }; }
if (window.__notes) Object.assign(window.__notes, { digest: () => noteDigest(), review: () => noteReview(), ask: (t, id) => noteAsk(id || 975, t) });
// BL (Tov, 12 Dec: "a separate doc with just the recommendations as part of the whole log"): the saved zip holds recommendations.txt beside log.txt.
// It carries the in-game Claude's recommendations and Tov's own notes to Claude, and nothing else; the debrief's pick list is built from it.
function noteRecFile() { const R = NOTES.recs || [], N = NOTES.list, H = NOTES.heard || []; if (!R.length && !N.length && !H.length) return null; const L = [];
  L.push('SHOFAR: RECOMMENDATIONS FROM THE IN-GAME CLAUDE', 'Build: ' + document.title, 'Saved: ' + new Date().toString(), 'Flight time: ' + Math.round(clockT / 60) + ' min', 'Written by the AI from the flight log alone; it saw no picture.', '');
  if (R.length) R.forEach((r, i) => L.push((i + 1) + '. [' + r.priority + '] ' + r.title, '   Evidence: ' + r.evidence, '   Fix: ' + r.fix, ''));
  else L.push(NOTES.reviewed ? '(The review gave no recommendations: ' + (AI.lastErr || 'no answer') + ')' : '(No review was written: it needs the live AI key and a flight over 60 s.)', '');
  if (N.length) { L.push('YOUR NOTES TO CLAUDE THIS FLIGHT'); N.forEach((n, i) => L.push((i + 1) + '. [' + Math.floor(n.at / 60) + ':' + String(n.at % 60).padStart(2, '0') + '] ' + n.t)); }
  if (H.length) { L.push('', 'SAID WITH NO WAKE WORD (8 words or more, kept in case they were notes)'); H.forEach((n, i) => L.push((i + 1) + '. [' + Math.floor(n.at / 60) + ':' + String(n.at % 60).padStart(2, '0') + '] ' + n.t)); }
  return L.join('\r\n'); }
voiceZipBlob = function (lines, clips) { const enc = t => new TextEncoder().encode(t), files = [{ name: 'log.txt', data: enc(lines.join('\r\n')) }], r = noteRecFile(); if (r) files.push({ name: 'recommendations.txt', data: enc(r) });
  return zipFiles([...files, ...clips.map(c => ({ name: c.name, data: c.blob }))]); };
if (window.__notes) window.__notes.recFile = noteRecFile;
