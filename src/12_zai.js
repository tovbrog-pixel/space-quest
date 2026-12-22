// ===== LIVE AI RADIO (build BG, 12 Dec 2026) =====
// Tov, 12 Dec: link the sim to live AI with his own API key. First role: Shilo Control. Two jobs:
//  1. Free speech. Hold X and talk to Shilo ("Shilo Control, Shofar One, how busy is the lane?"). When the voice grammar has no command for it
//     and the phrase opens with Shilo or Control, the transcript goes to Claude, and Shilo Control answers in a natural voice.
//  2. Background chatter that never repeats: Claude writes fresh radio exchanges between the ships and stations around Shilo, a few at a time,
//     from the live picture (who is docked, who is on the lane, whether raiders are about). Each flight sends the last lines heard so none come back.
// The game stays in charge. Clearances, pads and docking run in game code only: Claude may pick one of the comms options the game offers right now
// (radio check, lane clearance, approach, docking, departure), and the game then runs it and plays its own recorded answer, as if picked on the panel.
// No key, no network or a failed call: the fixed grammar and the recorded chatter carry on as before.
// The key is typed once on the start page and kept in this browser (localStorage). It is never written into the build file or the flight record.
// Calls go straight from the page to the Claude API (no server); the page is a single file with no bundler, so it uses fetch.
// Speech: Edge's "Online (Natural)" voices (Tov's pick, 9 Dec), one per speaker. Those voices bypass the page's sound graph, so they get the squelch
// clicks but not the radio filter or the direction the recorded voices have.
const AI = { on: true, key: '', model: 'claude-opus-5-5', buf: [], busy: false, talkBusy: false, hist: [], said: [], calls: 0, inTok: 0, outTok: 0, cost: 0, fails: 0, lastErr: '', cur: null, voices: {}, ms: [] };
const AI_MODELS = { 'claude-opus-5-5': ['Claude Opus 5.5', 4, 20], 'claude-sonnet-5-5': ['Claude Sonnet 5.5', 2, 10], 'claude-haiku-5-5': ['Claude Haiku 5.5', 0.1, 0.5] };
try { AI.on = localStorage.getItem('shofarAiOn') !== '0'; AI.key = localStorage.getItem('shofarAiKey') || ''; AI.model = AI_MODELS[localStorage.getItem('shofarAiModel')] ? localStorage.getItem('shofarAiModel') : AI.model;
  AI.said = JSON.parse(localStorage.getItem('shofarAiSaid') || '[]').slice(-80); } catch (e) {}
const aiReady = () => AI.on && !!AI.key;
// the radio voices Claude may write for; who is the caption name, as on the recorded lines
const AI_SPK = { ctlA: 'Shilo Control', ctlB: 'Shilo Control', zev71: 'Zevulun sheva-echad', zev72: 'Zevulun sheva-shtayim', zev73: 'Zevulun sheva-shalosh', kinor: 'Kinor',
  benayahu: 'Benayahu', yehoshua: 'Yehoshua', yoav: 'Yoav', exch: 'Shilo Exchange' };
// Edge natural voices per speaker, best first; any natural English voice not taken is the fallback.
// Build BH (Tov, 12 Dec: "any way to make the voice more human?"): Edge's Multilingual Natural voices (Andrew, Ava, Brian, Emma) are its most
// human sounding, so the speakers heard most (both controllers, Kinor, a hauler) get those first.
const AI_VPREF = { ctlA: ['AndrewMultilingual', 'Andrew', 'Guy', 'Christopher'], ctlB: ['AvaMultilingual', 'Ava', 'Sonia', 'Libby'], kinor: ['EmmaMultilingual', 'Emma', 'Michelle'],
  zev73: ['BrianMultilingual', 'Brian', 'Davis', 'Roger'], zev71: ['Ryan', 'Thomas'], zev72: ['Jenny', 'Aria', 'Michelle'], benayahu: ['Thomas', 'Ryan'], yehoshua: ['Sonia', 'Libby', 'Maisie'],
  yoav: ['William', 'Steffan', 'Roger'], exch: ['Steffan', 'Eric', 'Christopher'] };
function aiPickVoices() { if (!window.speechSynthesis) return; const all = speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang)); if (!all.length) return;
  const nat = all.filter(v => /natural/i.test(v.name)), used = new Set(), ins = typeof INS !== 'undefined' && INS.voice ? INS.voice.name : '';
  const has = (x, n) => new RegExp('\\b' + n + '(?![a-z])', 'i').test(x.name.replace(/^Microsoft /, ''));
  for (const k of ['ctlA', 'ctlB', 'kinor', 'zev73', 'zev71', 'zev72', 'benayahu', 'yehoshua', 'yoav', 'exch', 'wing', 'claude']) { let v = null;
    for (const n of AI_VPREF[k]) { v = nat.find(x => has(x, n) && !used.has(x.name) && x.name !== ins) || nat.find(x => has(x, n) && !used.has(x.name)); if (v) break; }
    if (!v) v = nat.find(x => !used.has(x.name) && x.name !== ins) || nat[0] || all.find(x => x.localService) || all[0]; AI.voices[k] = v; used.add(v.name); }
  const list = Object.entries(AI.voices).map(([k, v]) => AI_SPK[k] + (k === 'ctlA' ? ' 1' : k === 'ctlB' ? ' 2' : '') + ': ' + v.name.replace(/^Microsoft /, '').replace(/ Online \(Natural\).*/, '')).join(', ');
  if (list !== AI.vlist) { AI.vlist = list; log('AI radio voices: ' + list); } }
// radio cadence: a short pause after the callsigns at the head of a call, the way controllers key up and then speak
function aiCadence(t) { return t.replace(/^([^,.?!]{2,40}),\s*([^,.?!]{2,40}),\s*(\S)/, (m, a, b, c) => a + ', ' + b + '. ' + c.toUpperCase()); }
if (window.speechSynthesis) { speechSynthesis.addEventListener?.('voiceschanged', aiPickVoices); setTimeout(aiPickVoices, 400); }
// spoken forms of the Hebrew words; the caption keeps the written form
const AI_SAY = [[/\bkibalti\b/gi, 'kee-BAHL-tee'], [/\bb'?hatzlacha\b/gi, "b'hahts-lah-KHAH"], [/\btodah\b/gi, 'toe-DAH'], [/\bShilo\b/g, 'Sheeloh'], [/\bZevulun\b/g, 'Zevoo-loon'],
  [/\bYehoshua\b/g, 'Yeh-ho-SHOO-ah'], [/\bBenayahu\b/g, 'Beh-nah-YAH-hoo'], [/\bKinor\b/g, 'Kee-nor'], [/\bGidons?\b/g, m => m.endsWith('s') ? 'Gee-dones' : 'Gee-done'], [/\bMagen\b/g, 'Mah-GEN'],
  [/\bShofar\b/g, 'Show-far'], [/\bYoav\b/g, 'Yo-ahv'], [/\bYerushalayim\b/g, 'Yeh-roo-shah-LAH-yeem'], [/\brega\b/gi, 'REH-gah'], [/\bshalom\b/gi, 'shah-LOHM'], [/\bMidianite/g, 'Midd-ee-an-ite'], [/\bOrev\b/g, 'Oh-rev']];
const aiSpoken = t => AI_SAY.reduce((s, [re, w]) => s.replace(re, w), t);
// ----- what Claude knows about the place: fixed, so it can be cached -----
const AI_WORLD = `You voice the radio around Shilo Station in a VR space combat sim. The player is a fighter pilot, callsign Shofar One (Hebrew: Shofar Echad), flying a Gidon fighter.
The place:
- Shilo Station: a spinning habitat drum with a traffic ring, a control tower and a fighter bay with five pads in a row. The Magen alert pair sits on pads one and five. Shilo Control works the radio (two controllers).
- Yerushalayim: the planet below, capital world of the Judean system (renamed from Gilad in build CD; Whisper may still hear the old name). Shilo, her ships and her traffic orbit Yerushalayim together once every 90 minutes, so the sun rises and sets over the station; about 18 minutes of each orbit Shilo is in Yerushalayim's shadow and runs on her own lights. Yerushalayim Approach handles the rings: a field of ice and rock that pilots can fly into, risky at speed. Lane one is the fast transit lane, entered at gate one. Gate three is far out. Yerushalayim's moon orbits every 8 hours about 520 km from Yerushalayim; pilots fly out to it on cruise.
- Zevulun seven-one, seven-two and seven-three: civilian cargo haulers that dock at berths 2, 4 and 6 on the ring and run lane one.
- Kinor flight: two Gidons on patrol on the outer loop. They fly dark (transponders off).
- Yehoshua: a warship holding station east of Shilo, with the EW test range; her own refit bay. Benayahu: a ship moored at Shilo's arm. Yoav: Yehoshua's escort.
- Shilo Exchange: the station market board (water ice, copper, Yerushalayim grain, medical stores, lane fees, insurance).
- The enemy: Midianite raiders, Orev class, fast and stealthy, come in small groups.
Voice: real radio procedure. Short calls, callsign of the station called first, then who is calling. Plain spoken English with a little Hebrew: kibalti (copy, received), ken (yes), todah (thanks), rega (wait), b'hatzlacha (good luck), shalom, mazal tov. Numbers spoken as words ("seven-one", "pad three", "one hundred"). No sound effects, no stage directions, no emoji, no quotation marks.`;
const AI_CHAT_SYS = AI_WORLD + `
Your job now: write background radio exchanges that the pilot overhears. Each exchange is one to three lines between the speakers listed. Mostly routine: traffic, cargo, maintenance, the market, shift changes, crew banter, small human moments. Keep each line under twenty-five words.
Rules:
- Match the live picture you are given. Only mention raiders when the picture says a raid is on; then the talk is tense and short. Ships that are docked talk about the berth, ships on the lane talk about the lane.
- Never address Shofar One and never clear anyone to the fighter bay; the pilot's own calls are handled elsewhere.
- Only the listed speakers have voices. A speaker names itself by its own callsign; Yerushalayim Approach and other stations outside the list may be mentioned in passing, but never speak and are never called: every call goes to a listed speaker, who answers it.
- Every exchange new: no line may repeat or closely paraphrase a line in the list of lines already heard. Vary speakers, topics and openings.`;
// build BI (Tov 12 Dec: "If it isn't understood, can the AI respond naturally?"): every station asks back like a real radio operator
// BL (Tov after the BK flight: "how come I can't have a conversation with any of the stations?", "maybe it should be more banter too"):
// after a station answers, what you say in the next AI_CONV_S seconds goes to that same station with no name and no wake word, and every station may chat.
const AI_CONV_S = 12;   /* BM: 20 s in BL caught four stray phrases */ AI.conv = null;
function aiConv(to) { AI.conv = { to, t: performance.now() }; }
function aiConvOpen(n) { const c = AI.conv; if (!c || !aiReady() || AI.bad || performance.now() - c.t > AI_CONV_S * 1000 || !n || n.split(' ').length < 2 || (typeof AI_NOISE !== 'undefined' && AI_NOISE.test(n))) return null;
  return c.to === 'wing' ? (pwUp() ? 'Shofar Two, ' : null) : c.to === 'shilo' ? 'Shilo Control, ' : AI_SHIPS[c.to] ? AI_SHIPS[c.to].name + ', ' : null; }
const AI_UNCLEAR = `
- The pilot enjoys talking on the net. When he chats, jokes, grumbles or asks how things are, talk back in character: one or two short sentences, warm, with dry humour where it fits, and now and then a question back to him. Remember what the two of you said earlier in this conversation and build on it. A follow-up with no callsign in it is still meant for you.
- If the words are garbled, cut off or make no sense, answer like a real radio operator: ask for a say-again ("Shofar One, say again"), or name the part you did not get and ask about it ("Shofar One, say again the ship's name"), or offer your best guess and ask him to confirm. Never act on a guess.`;
const AI_TALK_SYS = AI_WORLD + `
Your job now: you are Shilo Control answering the pilot, Shofar One, who just keyed the radio. The pilot's words come from speech recognition and may be misheard (Shilo can come out as Shalom, silo or Sheila).
Rules:
- Answer in one or two short radio sentences, starting "Shofar One, Shilo Control" or just "Shofar One" once you are already talking.
- Use only the facts in the live picture. If you do not know, say you will check or say unable.
- The game decides every clearance. If the pilot asks for something one of the listed actions does, set action to that label exactly and leave reply empty: the game runs it and plays its own answer. Never grant a clearance, a pad or a vector in your own words.
- If the pilot asks for something you cannot give (no action fits), say so briefly.
- Stay in the world. Friendly, brisk, professional.` + AI_UNCLEAR;
// ----- the live picture -----
function aiState() { const L = []; const t = (f, d = '') => { try { return f(); } catch (e) { return d; } };
  L.push('Flight time: ' + t(() => Math.round(clockT / 60) + ' min', '?'));
  L.push('Player: ' + t(() => S.dead ? 'shot down, respawning' : S.docked ? (S.dockAt === 'yeh' ? 'docked in Yehoshua refit bay' : S.dockAt === 'rng' ? 'docked at Gilgal range station, pad one' : S.dockAt === 'mzp' ? 'landed at Mitzpe Base on the moon, pad three' : 'docked in Shilo fighter bay, pad ' + PAD_WORD[BAY.my]) : insideBay(S.pos, 0) ? 'inside Shilo fighter bay, flying' :
    'flying, ' + (S.pos.distanceTo(BAY.c) / 1000).toFixed(1) + ' km from Shilo, ' + Math.round(S.vel.length()) + ' m/s', '?'));
  L.push('Player docking clearance at Shilo: ' + t(() => BAY.cleared ? 'cleared, pad ' + PAD_WORD[BAY.my] : 'none', '?'));
  L.push('Player target: ' + t(() => target ? known(target).name : 'none', 'none') + '. Shields ' + t(() => Math.round(S.shield * 100) + '%', '?'));
  L.push('Raid: ' + t(() => raid.active ? raid.list.filter(e => !e.dead && !e.gone).length + ' Midianite raiders ' + raidWhere() + '; Magen flight covers Shilo, Kinor flight holds the gate three patrol' : 'none, sector quiet', 'none'));
  const fs = { docked: 'docked at berth', request: 'docked, asking to leave', depart: 'leaving the berth', toLane: 'heading out to the lane', lane: 'on lane one, outbound', away: 'away down the lane', laneIn: 'on lane one, inbound', arrive: 'arriving at Shilo', turn: 'turning in at its berth', final: 'backing onto its berth', held: 'STOPPED by raiders in the lane and calling for help' };
  L.push('Haulers: ' + t(() => freighters.map(F => 'Zevulun ' + F.callEn + ' ' + (fs[F.state] || F.state) + (/dock|berth|request/.test(F.state) ? ' ' + F.berthNo : '')).join('; '), '?'));
  L.push('Sky: ' + t(() => orbitStatus(), '?'));
  L.push('Training: ' + t(() => EWT.id ? 'player flying EW range case ' + EWT.id : 'none', 'none'));
  return L.join('\n'); }
// ----- the call -----
// BK (Tov 12 Dec: "we need to speed up voice reading and response"): with the Fast replies tick, the stations you talk to answer on the quickest model
const AI_FAST = /^(?:Shilo Control|Shofar Two|instructor|Yehoshua|Benayahu|Yoav|Kinor|Zevulun.*)$/;
async function aiCall(system, messages, schema, maxTok, why) { if (typeof TMC !== 'undefined' && TMC.f > 1 && /chatter|raid commander/.test(why)) return null;   /* CA: no chatter batches or raid plans while time is compressed */ const model = AI.fast && AI_FAST.test(why) ? 'claude-haiku-5-5' : AI.model;
  const body = { model, max_tokens: maxTok, system: Array.isArray(system) ? [{ type: 'text', text: system[0], cache_control: { type: 'ephemeral' } }, { type: 'text', text: system[1] }] : [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }], messages,   /* BM: [stable, tail]: the stable part (designer brief and intent) is cached, so a second question inside five minutes pays a tenth for it */
    output_config: { effort: 'low', format: { type: 'json_schema', schema } } };
  const hdr = { 'content-type': 'application/json', 'x-api-key': AI.key, 'anthropic-version': '2026-10-21', 'anthropic-dangerous-direct-browser-access': 'true' };
  if (model !== 'claude-haiku-5-5') { body.fallbacks = 'default'; hdr['anthropic-beta'] = 'server-side-fallback-2026-07-01'; }   // a declined request is re-run on a fallback model inside the same call
  const t0 = performance.now(); AI.calls++;
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 30000);
  let r, j; try { r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: hdr, body: JSON.stringify(body), signal: ctl.signal }); j = await r.json().catch(() => ({})); }
  catch (e) { clearTimeout(to); aiFail(why, e.name === 'AbortError' ? 'no answer in 30 s' : 'network: ' + e.message); return null; } clearTimeout(to);
  const ms = performance.now() - t0; AI.ms.push(Math.round(ms)); if (AI.ms.length > 20) AI.ms.shift();
  if (!r.ok) { aiFail(why, 'HTTP ' + r.status + ' ' + ((j.error && j.error.type) || '') + ': ' + ((j.error && j.error.message) || '').slice(0, 160), r.status); return null; }
  const u = j.usage || {}, pr = AI_MODELS[model], inT = (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) * 1.25 + (u.cache_read_input_tokens || 0) * 0.1;
  AI.inTok += (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0); AI.outTok += u.output_tokens || 0; AI.cost += (inT * pr[1] + (u.output_tokens || 0) * pr[2]) / 1e6;
  if (j.stop_reason === 'refusal') { aiFail(why, 'declined (' + ((j.stop_details && j.stop_details.category) || 'no category') + ')'); return null; }
  if (j.stop_reason === 'max_tokens') { aiFail(why, 'answer cut off at max_tokens'); return null; }
  const txt = (j.content || []).filter(b => b.type === 'text').map(b => b.text).join(''); let out = null; try { out = JSON.parse(txt); } catch (e) { aiFail(why, 'unreadable answer'); return null; }
  AI.fails = 0; AI.lastErr = ''; log('AI ' + why + ': ' + (ms / 1000).toFixed(1) + ' s, ' + (j.model || model) + ', in ' + (u.input_tokens || 0) + '+' + (u.cache_read_input_tokens || 0) + ' cached, out ' + (u.output_tokens || 0) + ' tok, flight total $' + AI.cost.toFixed(3));
  aiStatus(); return out; }
function aiFail(why, err, code) { AI.fails++; AI.lastErr = err; log('AI ' + why + ' failed: ' + err); if (code === 401 || code === 403) { AI.bad = true; say('Live AI radio: the API key was refused. Recorded radio only.'); } aiStatus(); }
// ----- background chatter -----
const AI_CHAT_SCHEMA = { type: 'object', additionalProperties: false, required: ['exchanges'], properties: { exchanges: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['lines'],
  properties: { lines: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['speaker', 'text'], properties: { speaker: { type: 'string', enum: Object.keys(AI_SPK) }, text: { type: 'string' } } } } } } } } };
const aiNorm = s => s.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
// at most one chatter call every 20 s of real time, and a batch that brought nothing new waits two minutes: a stuck loop can never run up the bill
async function aiRefill() { const now = performance.now(); if (!aiReady() || AI.bad || AI.busy || AI.buf.length >= 2 || AI.fails >= 4 || now < (AI.nextT || 0)) return; AI.busy = true; AI.nextT = now + 20000;
  try { const recent = AI.said.slice(-40).map(s => '- ' + s).join('\n') || '(none yet)';
    const user = 'Live picture now:\n' + aiState() + '\n\nLines already heard (never repeat or paraphrase these):\n' + recent + '\n\nWrite 4 new exchanges.';
    const out = await aiCall(AI_CHAT_SYS, [{ role: 'user', content: user }], AI_CHAT_SCHEMA, 2000, 'chatter');
    if (out && Array.isArray(out.exchanges)) { let got = 0; const seen = new Set(AI.said.map(aiNorm));
      for (const ex of out.exchanges) { const lines = (ex.lines || []).filter(l => AI_SPK[l.speaker] && l.text && l.text.length < 260 && !seen.has(aiNorm(l.text))); if (!lines.length) continue;
        lines.forEach(l => { seen.add(aiNorm(l.text)); l.text = aiPin(l.speaker, l.text); }); AI.buf.push({ lines, raid: !!raid.active, t: clockT }); got++;
        /* BM (BL flight: chatter took a median 13.2 s to make at its turn, 12 lines fell back to Edge voices): the voice is made now, while the exchange waits its turn, and kept */
        if (typeof KK !== 'undefined' && KK.state === 'ready') { const ex = AI.buf[AI.buf.length - 1]; ex.kk = 'making'; ex.kkT = performance.now();
          Promise.all(lines.map(l => kkSay(l.text, l.speaker))).then(ps => { ex.kk = ps.every(Boolean) ? 'ready' : 'fail'; ex.kkMs = performance.now() - ex.kkT; }); } }
      if (!got) { AI.nextT = performance.now() + 120000; log('AI chatter: nothing new in that batch, next try in 2 min'); } }
  } finally { AI.busy = false; } }
function aiHeard(text) { AI.said.push(text); if (AI.said.length > 80) AI.said.splice(0, AI.said.length - 80); try { localStorage.setItem('shofarAiSaid', JSON.stringify(AI.said)); } catch (e) {} }
// a generated line joins the radio queue; with the Kokoro pack loaded (build BH) its audio starts being made at once, so it is usually ready by its turn
function aiLine(voice, text, first) { if (radioQ.length >= 12) return; const it = { tts: true, voice, who: AI_SPK[voice], text };
  if (typeof KK !== 'undefined' && KK.state === 'ready') { it.kk = 'wait'; it.kkT = performance.now();
    const ps = first ? kkStream(text, voice) : null;   /* BL: a reply goes on the air as soon as its first words are made; the rest follows piece by piece */
    if (ps && ps.length) { it.more = ps.slice(1).map(p => { const m = { done: false, pcm: null }; p.then(x => { m.pcm = x; m.done = true; }); return m; }); it.moreI = 0; ps[0].then(p => { it.pcm = p; it.kk = p ? 'ok' : 'fail'; it.kkDone = performance.now(); }); }
    else kkSay(text, voice, first).then(p => { it.pcm = p; it.kk = p ? 'ok' : 'fail'; it.kkDone = performance.now(); }); }
  if (!first) { radioQ.push(it); return; }
  // BK: an answer to you goes to the head of the queue and cuts a background chatter line that is on the air (on the BJ flight one reply waited 6.8 s behind chatter)
  it.first = true; let i = 0; while (i < radioQ.length && radioQ[i].first) i++; radioQ.splice(i, 0, it); radioGap = 0;
  const c = radioCur; if (c && c.tts && !c.first) { if (c.u && window.speechSynthesis) { c.u = null; speechSynthesis.cancel(); } else if (c.pcm && sound.radioSrc) { try { sound.radioSrc.stop(); } catch (e) {} } radioT = 0.05; log('AI RADIO: chatter cut for a reply'); } }
// BM (in-game Claude after the BL flight: Shilo Control spoke a line as "Yerushalayim Approach"): a speaker who opens by naming a station that has no voice here gets its own callsign back
const AI_NOVOICE = /\b(?:Yerushalayim|Lane|Gate|Sector|Shilo) (?:Approach|Departure|Tower|Ground|Traffic|Centre|Center)\b/;
function aiPin(sp, text) { const own = AI_SPK[sp]; if (!own) return text; const head = text.split(/[.!?]/)[0], m = AI_NOVOICE.exec(head);
  if (m && m.index === 0 && sp !== 'ctlA' && sp !== 'ctlB' && AI_SPK.ctlA) { log('AI chatter: call to "' + m[0] + '" by ' + own + ' sent to ' + AI_SPK.ctlA + ' (BY: no such station answers)'); return text.replace(m[0], AI_SPK.ctlA); }
  if (!m || /\b(?:contact|call|for|to|with|from|switch to|over to)\s+$/i.test(head.slice(0, m.index)) || m.index === 0) return text;   /* "contact Yerushalayim Approach" stays */
  log('AI chatter: "' + m[0] + '" spoken by ' + own + ' changed to its own callsign'); return text.replace(m[0], own); }
const AI_KKHOLD = 90;
function aiQueue(lines) { for (const l of lines) aiLine(l.speaker, l.text); }
{ const f = updateAmbient; updateAmbient = function (dt) {
    if (aiReady() && !AI.bad && !TUT.on) { if (AI.buf.length < 2) aiRefill();
      // a chatter batch written before a raid started (or ended) no longer fits the picture
      AI.buf = AI.buf.filter(x => { const keep = x.raid === !!raid.active && clockT - x.t < 600; if (!keep && x.kk === 'making' && typeof kkForget === 'function') x.lines.forEach(l => kkForget(l.text, l.speaker)); return keep; });
      /* BY: an exchange goes on the air once all its voices are made (or after AI_KKHOLD s, when the Edge voices take it); until then the recorded chatter carries on */
      if (ambT - dt <= 0 && !radioQ.length && !radioCur && AI.buf.length) { const now = performance.now(), i = AI.buf.findIndex(x => x.kk !== 'making' || now - x.kkT > AI_KKHOLD * 1000);
        if (i >= 0 && Math.random() < 0.8) { const ex = AI.buf.splice(i, 1)[0]; ambT = 28 + Math.random() * 30; if (ex.kk) log('AI chatter: exchange of ' + ex.lines.length + ' lines on the air, voices ' + (ex.kk === 'ready' ? 'made in ' + (ex.kkMs / 1000).toFixed(1) + ' s' : ex.kk === 'making' ? 'not made in ' + AI_KKHOLD + ' s' : 'failed')); aiQueue(ex.lines); return; } } }
    f(dt); }; }
// ----- speaking a line: the radio queue's turn order, an Edge voice, squelch either side -----
function aiSpeak(n) { n.spoken = true; if (n.first && AI.conv) AI.conv.t = performance.now() + Math.min(8000, n.text.length * 60);   /* the talk window opens when the answer ends */ let v = AI.voices[n.voice]; if ((n.retried || (AI.badVoice && AI.badVoice[n.voice])) && window.speechSynthesis) v = speechSynthesis.getVoices().find(x => x.localService && /^en/i.test(x.lang)) || v;   /* BK: an online voice that never started gets one try on a voice built into Windows */ else aiHeard(n.text);
  if (n.pcm && sound.ctx) { const d = sound.playPcm(n.pcm, n.voice); if (d) { radioT = d + 0.2; log('AI RADIO ' + n.who + ' (Kokoro, ' + (n.more ? 'first words' : 'made') + ' in ' + (((n.kkDone || performance.now()) - n.kkT) / 1000).toFixed(1) + ' s' + (n.more && n.more.length ? ', ' + (n.more.length + 1) + ' pieces' : '') + '): ' + n.text); return; } }
  if (!n.retried) log('AI RADIO ' + n.who + (n.kk ? ' (Edge, Kokoro ' + n.kk + ')' : '') + ': ' + n.text);   /* BY: the second try of a line is no longer logged as a second line */
  if (!window.speechSynthesis || !v) { radioT = 2.2 + n.text.length / 15; return; }
  const u = new SpeechSynthesisUtterance(aiCadence(aiSpoken(n.text))); u.voice = v; u.lang = v.lang; u.rate = 1.04; u.pitch = 1; u.volume = 1;
  n.u = u; n.t0 = performance.now(); n.started = false; radioT = 99;
  u.onstart = () => { n.started = true; }; const done = () => { if (radioCur === n) radioT = 0.15; setTimeout(() => insNext(), 400); };
  u.onend = done; u.onerror = e => { if (e.error !== 'interrupted' && e.error !== 'canceled') log('AI RADIO voice error: ' + e.error + ' (' + v.name + ')'); done(); };
  if (speechSynthesis.paused) speechSynthesis.resume(); speechSynthesis.speak(u); }
{ const f = updateRadio; updateRadio = function (dt) {
    const nx = radioQ[0]; if (!radioCur && nx && nx.tts && !nx.pcm && typeof INS !== 'undefined' && INS.cur) return;   // the instructor is talking on Edge's voice: an Edge line waits its turn
    if (!radioCur && nx && nx.kk === 'wait') { nx.kkTurn ||= performance.now(); if (performance.now() - nx.kkTurn < 12000 && performance.now() - nx.kkT < 30000) return; }   /* BY: the wait is counted from the line's own turn; lines two and three of an exchange used to arrive with theirs spent */
    { const c = radioCur; if (c && c.tts && c.spoken && c.pcm && c.more && c.moreI < c.more.length && radioT - dt < 0.22) { const m = c.more[c.moreI];   /* the next piece of a reply follows the one on the air */
        if (m.done) { c.moreI++; c.moreW = 0; const d = m.pcm ? sound.playPcm(m.pcm, c.voice) : 0; radioT = d ? d + 0.1 + dt : 0.22 + dt; }
        else if ((c.moreW = (c.moreW || 0) + dt) > 8) { log('AI RADIO: the rest of that reply was not made in 8 s; dropped'); c.moreI = c.more.length; } else radioT = 0.22 + dt; } }   // a Kokoro line still being made holds the radio up to 12 s, then Edge speaks it
    f(dt);
    const n = radioCur; if (n && n.tts) { if (!n.spoken) { if (heard[heard.length - 1] === 'undefined silent') heard[heard.length - 1] = 'AI ' + n.voice; aiSpeak(n); }
      else if (n.u) { const age = performance.now() - n.t0; if (!n.started && age > 2500 && !n.retried) { n.retried = true; AI.stalls = (AI.stalls || 0) + 1; (AI.badVoice ||= {})[n.voice] = true; log('AI RADIO ' + n.who + ': voice did not start in 2.5 s; a Windows voice speaks this line and this station for the rest of the flight'); n.u = null; speechSynthesis.cancel(); n.spoken = false; }
      else if ((!n.started && age > 4000) || age > 6000 + n.text.length * 110) { log('AI RADIO voice stalled (' + (n.started ? 'no end' : 'never started') + '); line skipped'); n.u = null; speechSynthesis.cancel(); radioT = 0.1; } } } }; }
// the instructor waits while a chatter line is speaking (both use the browser's one speech queue)
{ const f = insNext; insNext = function () { if (radioCur && radioCur.tts && radioCur.u) return; return f.apply(this, arguments); }; }
// pressing X cuts a spoken chatter line, like it ducks the recorded radio
{ const f = vcHold; vcHold = function (on) { if (on && !VC.held && radioCur && radioCur.tts && radioCur.u && window.speechSynthesis) { radioCur.u = null; speechSynthesis.cancel(); radioT = 0.1; } return f.apply(this, arguments); }; }
// ----- talking to Shilo Control -----
const AI_ADDR = /^(\S+ ){0,2}(shilo|shiloh|silo|sheila|sealove|shalom|shiloe|control)\b/;
const AI_TALK_SCHEMA = { type: 'object', additionalProperties: false, required: ['reply', 'action'], properties: { reply: { type: 'string' }, action: { type: 'string' } } };
function aiShiloOptions() { const t = target; target = null; try { return commOptions(); } finally { target = t; } }   /* the panel's Shilo list, whatever ship is tracked */
async function aiTalk(heard, unclear) { if (AI.talkBusy) { say('Shilo Control is still answering'); return; } AI.talkBusy = true; aiConv('shilo'); say('To Shilo Control: ' + heard); sound.cue('squelchOn');
  try { const opts = aiShiloOptions().list, labels = opts.map(o => o.label);
    const user = 'Live picture now:\n' + aiState() + '\n\nActions the game offers right now: ' + labels.join(' | ') + ' (or none)\n\nThe pilot said: "' + heard.replace(/"/g, "'") + '"';
    const ask = unclear ? user + '\n\n(These words matched no command and named no station. They may be misheard speech, or the pilot thinking aloud or noting something for his debrief. If they sound like a call to you or to anyone on the net, answer naturally as Shilo Control: ask for a say-again, ask about the unclear part, or offer your best guess and ask him to confirm. If they plainly sound like him talking to himself, leave reply empty and action none.)' : user;
    const msgs = [...AI.hist.slice(-8), { role: 'user', content: ask }];
    const out = await aiCall(AI_TALK_SYS, msgs, AI_TALK_SCHEMA, 800, 'Shilo Control');
    if (!out) { aiLine('ctlA', 'Shofar One, Shilo Control, say again, you are broken.', true); say('Live AI did not answer: ' + AI.lastErr); return; }
    const act = (out.action || '').trim().toLowerCase(), i = labels.findIndex(l => l.toLowerCase() === act);
    AI.hist.push({ role: 'user', content: 'Pilot: ' + heard }, { role: 'assistant', content: JSON.stringify(out) }); if (AI.hist.length > 12) AI.hist.splice(0, AI.hist.length - 12);
    log('AI TALK' + (unclear ? ' (not understood)' : '') + ': "' + heard + '" -> ' + (i >= 0 ? 'action ' + labels[i] : out.reply ? 'reply' : 'no answer'));
    if (i >= 0) { const o = opts[i]; radioQ.length = 0; radioId(typeof o.r === 'function' ? o.r() : o.r); return; }   /* the game's own clearance and recorded answer */
    if (unclear && !out.reply && typeof noteSave === 'function') { noteSave(950 + (AI.unN = (AI.unN || 0) + 1), heard, 'no station could use it'); return; }   /* CB: a phrase nobody could use is kept for Claude */
    if (out.reply) { aiLine('ctlA', out.reply.slice(0, 300), true); aiConv('shilo'); }
  } finally { AI.talkBusy = false; } }
{ const f = vcRun; vcRun = function (alts, why) { const m = f(alts, why); if (m && !m.refuse) return m;
    const heard = alts && alts[0] ? String(alts[0]) : '', n = vcNorm(heard);
    if (aiReady() && !AI.bad && heard && AI_ADDR.test(n) && n.split(' ').length < 3 && /^(?:\S+ )?(?:shilo|shiloh|silo|sheila|shiloe)(?: control)?$/.test(n)) { aiLine('ctlA', 'Shofar One, Shilo Control, go ahead.', true); aiConv('shilo'); log('VOICE CMD: "' + heard + '" -> Shilo Control answers the call (no AI call)'); sound.cue('vcok'); return { t: n, g: 'COMMS', label: 'Shilo Control, go ahead', run() {} }; }   /* BL: his name alone used to wait 8 s on the AI for a "go ahead" */
    if (aiReady() && !AI.bad && heard && AI_ADDR.test(n) && n.split(' ').length >= 2) { aiTalk(heard); log('VOICE CMD: "' + heard + '" -> Shilo Control (live AI)'); sound.cue('vcok'); return { t: n, g: 'COMMS', label: 'Shilo Control (live AI)', run() {} }; }
    return m; }; }
// ----- start page: key, model, test -----
function aiStatus() { const el = $('aistat'); if (!el) return; const avg = AI.ms.length ? (AI.ms.reduce((a, b) => a + b, 0) / AI.ms.length / 1000).toFixed(1) + ' s a call' : '';
  el.textContent = !AI.key ? 'No key saved: the radio uses recorded lines only.' : AI.bad ? 'The API refused this key. Check it and save it again.' : !AI.on ? 'Live AI radio is off.' :
    AI.lastErr ? 'Last call failed: ' + AI.lastErr : 'Key saved in this browser only. ' + AI.calls + ' calls this run' + (avg ? ', ' + avg : '') + ', about $' + AI.cost.toFixed(3) + '.';
  el.style.color = !AI.key || AI.bad || AI.lastErr ? '#ffb347' : '#9fe0a0'; }
{ const host = $('ewtdesc') ? $('ewtdesc').parentNode : document.body, row = document.createElement('div'); row.style.cssText = 'margin-top:10px;font:14px Inter,sans-serif;color:#b8c7d6';
  row.innerHTML = '<label><input type="checkbox" id="aibox"> Live AI radio: Shilo Control answers free speech (say "Shilo Control, ..." on X) and the background chatter is new every time</label>' +
    '<div style="margin-top:4px">Anthropic API key <input id="aikey" type="password" autocomplete="off" placeholder="sk-ant-..." style="width:220px"> <button id="aisave">Save key</button> <button id="aiforget">Forget key</button>' +
    ' <select id="aimodel"></select> <button id="aitest">Test</button></div><label style="display:block;margin-top:4px"><input type="checkbox" id="aifast"> Fast replies: Shilo Control, Shofar Two, the ships and the instructor answer on Claude Haiku 5.5. Chatter, the raid commander and Claude the designer keep the model above.</label><div id="aistat" style="margin-top:4px;font-size:13px"></div>';
  host.appendChild(row); $('aibox').checked = AI.on; try { AI.fast = localStorage.getItem('shofarAiFast') === '1'; } catch (e) {} $('aifast').checked = !!AI.fast; $('aifast').onchange = e => { AI.fast = e.target.checked; try { localStorage.setItem('shofarAiFast', AI.fast ? '1' : '0'); } catch (x) {} log('live AI radio: fast replies ' + (AI.fast ? 'on (Claude Haiku 5.5)' : 'off')); };
  for (const [id, m] of Object.entries(AI_MODELS)) { const o = document.createElement('option'); o.value = id; o.textContent = m[0] + ' ($' + m[1] + ' / $' + m[2] + ' per M tokens)'; if (id === AI.model) o.selected = true; $('aimodel').appendChild(o); }
  if (AI.key) $('aikey').placeholder = 'saved (' + AI.key.slice(0, 10) + '...)';
  $('aibox').onchange = e => { AI.on = e.target.checked; try { localStorage.setItem('shofarAiOn', AI.on ? '1' : '0'); } catch (x) {} log('live AI radio ' + (AI.on ? 'on' : 'off')); aiStatus(); };
  $('aisave').onclick = e => { e.preventDefault(); const k = $('aikey').value.trim(); if (!k) return; AI.key = k; AI.bad = false; AI.fails = 0; AI.lastErr = ''; $('aikey').value = ''; $('aikey').placeholder = 'saved (' + k.slice(0, 10) + '...)';
    try { localStorage.setItem('shofarAiKey', k); } catch (x) {} log('live AI radio: key saved in this browser'); aiStatus(); };
  $('aiforget').onclick = e => { e.preventDefault(); AI.key = ''; AI.buf = []; AI.nextT = 0; $('aikey').placeholder = 'sk-ant-...'; try { localStorage.removeItem('shofarAiKey'); } catch (x) {} log('live AI radio: key removed'); aiStatus(); };
  $('aimodel').onchange = e => { AI.model = e.target.value; AI.buf = []; try { localStorage.setItem('shofarAiModel', AI.model); } catch (x) {} log('live AI radio model: ' + AI.model); aiStatus(); };
  $('aitest').onclick = async e => { e.preventDefault(); if (!AI.key) { aiStatus(); return; } startAudio(); AI.bad = false; AI.fails = 0; $('aistat').textContent = 'Calling Shilo Control...'; $('aistat').style.color = '#b8c7d6';
    const out = await aiCall(AI_TALK_SYS, [{ role: 'user', content: 'Live picture now:\n' + aiState() + '\n\nActions the game offers right now: none\n\nThe pilot said: "Shilo Control, Shofar One, radio check, how do you hear me?"' }], AI_TALK_SCHEMA, 800, 'test');
    if (out && out.reply) { aiStatus(); $('aistat').textContent += ' Test reply: ' + out.reply; const v = AI.voices.ctlA; if (window.speechSynthesis && v) { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(aiCadence(aiSpoken(out.reply))); u.voice = v; u.lang = v.lang; u.rate = 1.04; speechSynthesis.speak(u); } } }; aiStatus(); }
// the flight record: totals at the end, never the key
{ const f = log; log = function (m) { if ((m === 'session ended' || /^flight ended from the cockpit/.test(m)) && AI.calls) f('AI totals: ' + AI.calls + ' calls, ' + AI.inTok + ' in / ' + AI.outTok + ' out tokens, about $' + AI.cost.toFixed(3) + ', model ' + AI.model + (AI.ms.length ? ', median ' + (AI.ms.slice().sort((a, b) => a - b)[AI.ms.length >> 1] / 1000).toFixed(1) + ' s' : ''));
    return f.apply(this, arguments); }; }
if (Q.has('debug')) window.__ai = { AI, state: () => aiState(), refill: () => aiRefill(), talk: t => aiTalk(t), opts: () => aiShiloOptions().list.map(o => o.label), radio: () => ({ q: radioQ.map(x => x.text || x.id), cur: radioCur && (radioCur.text || radioCur.id) }) };
