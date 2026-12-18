// ===== EW INSTRUCTOR (build AO, 9 Dec 2026) =====
// Tov, 9 Dec: a reactive instructor that guides you through an EW scenario. When you do the wrong thing it says what that affects, in numbers,
// and repeats the right thing to do. It speaks with a natural voice: Edge's "Online (Natural)" neural voices through the browser's speech synthesis
// (Tov's pick; Chatterbox stays the fallback if these fall short). Those voices stream from Microsoft, so they need the laptop online; without them
// the best local voice speaks instead. The voice is picked on the start page.
// Each scenario is a script of steps (what to do, a check that it is done, the line to say) plus fault rules that watch your state. A fault speaks
// once, then holds for ten seconds before it may speak again. The words also show on a strip under the gunsight. After the flight a debrief lists
// every fault with its log time, in the log and as debrief.txt in the flight record.
// Scripts: EW 1 and EW 4 first, then EW 2 and EW 3, and range cases 1 and 4.
const INS = { on: true, voice: null, voices: [], q: [], cur: null, faultT: {}, faults: [], step: -1, id: null, stepT: 0, text: '', textT: -99, kind: 'step', okT: -99, was: {} };
try { INS.on = localStorage.getItem('shofarIns') !== '0'; } catch (e) {}
// ----- the voice -----
function insVoices() { if (!window.speechSynthesis) return []; const all = speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang));
  const score = v => (/natural/i.test(v.name) ? 100 : 0) + (/online/i.test(v.name) ? 20 : 0) + (/en-(US|GB)/i.test(v.lang) ? 10 : 0) + (/guy|ryan|andrew|christopher|eric|brian|davis|thomas/i.test(v.name) ? 5 : 0) - (/zira|david|mark|hazel|google/i.test(v.name) ? 10 : 0);
  return all.sort((a, b) => score(b) - score(a)); }
function insPickVoice() { INS.voices = insVoices(); let saved = ''; try { saved = localStorage.getItem('shofarInsVoice') || ''; } catch (e) {}
  INS.voice = INS.voices.find(v => v.name === saved) || INS.voices[0] || null; insVoiceList(); }
if (window.speechSynthesis) { speechSynthesis.addEventListener?.('voiceschanged', insPickVoice); setTimeout(insPickVoice, 300); }
// speak a line: one at a time; a fault cuts in ahead of a step line, and a newer line of the same kind replaces one still waiting
function insSpeak(text, kind = 'step', caption) { text = text.replace(/(\d+)\.0\b/g, '$1'); INS.text = caption || text; INS.textT = performance.now() / 1000; INS.kind = kind; insDraw(); log('INSTRUCTOR' + (kind === 'fault' ? ' (fault)' : '') + ': ' + (caption || text));
  if (!window.speechSynthesis || !INS.voice) { say(text); return; }
  if (kind === 'fault' && INS.cur && INS.cur.kind !== 'fault') speechSynthesis.cancel();
  INS.q = INS.q.filter(x => x.kind !== kind); INS.q.push({ text, kind }); insNext(); }
function insNext() { if (INS.cur || !INS.q.length || !window.speechSynthesis || (VC && VC.held)) return; const it = INS.q.shift(), u = new SpeechSynthesisUtterance(it.text); u.voice = INS.voice; u.lang = INS.voice.lang; u.rate = 1.04; u.pitch = 1; u.volume = 1;
  // Edge's online voices can hang: no start, or no end. Keep the utterance referenced, log errors, and a watchdog below frees the queue.
  it.u = u; it.t0 = performance.now(); it.started = false; INS.cur = it;
  u.onstart = () => { it.started = true; INS.stalls = 0; };
  u.onend = () => { if (INS.cur === it) { INS.cur = null; setTimeout(insNext, 250); } };
  u.onerror = (e) => { if (e.error !== 'interrupted' && e.error !== 'canceled') log('INSTRUCTOR voice error: ' + e.error + ' (' + INS.voice.name + ')'); if (INS.cur === it) { INS.cur = null; setTimeout(insNext, 250); } };
  if (speechSynthesis.paused) speechSynthesis.resume(); speechSynthesis.speak(u); }
INS.stalls = 0;
function insLocalVoice() { return INS.voices.find(v => v.localService && /^en/i.test(v.lang)) || null; }
setInterval(() => { insDraw(); const it = INS.cur; if (!it || !window.speechSynthesis) return; const age = performance.now() - it.t0;
  const stuck = (!it.started && age > 4000) || age > 6000 + it.text.length * 120; if (!stuck) return;
  insStall(it); setTimeout(insNext, 300); }, 500);
function insStall(it) {
  log('INSTRUCTOR voice stalled (' + (it.started ? 'no end' : 'never started') + ', ' + INS.voice.name + '); reset speech');
  INS.cur = null; speechSynthesis.cancel(); INS.stalls++;
  if (INS.stalls >= 2 && !INS.voice.localService) { const lv = insLocalVoice(); if (lv) { log('INSTRUCTOR voice: ' + INS.voice.name + ' stalled twice, using ' + lv.name + ' for now'); INS.voice = lv; insVoiceList(); const n = $('insnote'); if (n) { n.textContent = 'The natural voice stopped answering (Edge online voice). Switched to ' + lv.name.replace(/^Microsoft /, '') + '. Reload the page to try the natural voice again.'; n.style.color = '#ffb347'; } } INS.stalls = 0; }
}
// ----- the strip under the gunsight -----
const insC = document.createElement('canvas'); insC.width = 1024; insC.height = 150; const insG = insC.getContext('2d'), insT = new THREE.CanvasTexture(insC); insT.colorSpace = THREE.SRGBColorSpace;
const insPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.0615), new THREE.MeshBasicMaterial({ map: insT, transparent: true, depthWrite: false, depthTest: false, toneMapped: false }));
insPanel.position.set(0, EYE.y - 0.075, EYE.z - 0.85); insPanel.lookAt(EYE); insPanel.renderOrder = 28; insPanel.visible = false; cockpit.add(insPanel);
const insEl = document.createElement('div'); insEl.style.cssText = 'position:fixed;left:50%;top:62%;transform:translateX(-50%);max-width:60vw;font:600 17px/1.4 Inter,sans-serif;padding:8px 14px;border-radius:6px;background:rgba(6,9,14,.75);display:none;pointer-events:none;text-align:center'; document.body.appendChild(insEl);
let insKey = '';
function insDraw() { const show = (INS.id || performance.now() / 1000 < (INS.testUntil || 0)) && INS.text && performance.now() / 1000 - INS.textT < 14, fault = INS.kind === 'fault', col = fault ? '#ffb347' : INS.kind === 'good' ? '#9fe0a0' : '#cfe6f5', key = show + INS.text + INS.kind;
  insPanel.visible = !!show && renderer.xr.isPresenting; insEl.style.display = show && !renderer.xr.isPresenting ? 'block' : 'none'; if (key === insKey) return; insKey = key;
  insEl.textContent = 'Instructor: ' + INS.text; insEl.style.color = col; insEl.style.border = '2px solid ' + col;
  const g = insG; g.clearRect(0, 0, 1024, 150); if (!show) { insT.needsUpdate = true; return; } g.fillStyle = 'rgba(4,9,13,0.82)'; g.fillRect(0, 0, 1024, 150); g.strokeStyle = col; g.lineWidth = 4; g.strokeRect(2, 2, 1020, 146);
  g.font = '600 30px Exo2, sans-serif'; const words = INS.text.split(' '), lines = ['']; for (const w of words) { const t = (lines[lines.length - 1] + ' ' + w).trim(); if (g.measureText(t).width > 980) lines.push(w); else lines[lines.length - 1] = t; }
  g.fillStyle = col; lines.slice(0, 3).forEach((l, i) => g.fillText(l, 22, 42 + i * 38)); insT.needsUpdate = true; }
// ----- shared checks -----
const insD = (e) => e && !e.dead && !e.gone ? e.obj.position.distanceTo(S.pos) : 1e9;
const km = d => (d / 1000).toFixed(1) + ' kilometres';
function insIrKm(thr, boost) { return (1500 + 6000 * clamp(0.12 + 0.5 * thr + (boost ? 0.38 : 0), 0, 1)) / 1000; }
// fault rules shared by the stay-dark scripts. Each: [id, test, what it affects (said), the correct action (said)]
const INS_DARK = [
  ['boost', () => S.boosting || S.cruiseOn, () => 'No boost. Boost puts your heat out to ' + insIrKm(1, true).toFixed(1) + ' kilometres within seconds.', 'Throttle back to thirty percent.'],
  ['thr', () => S.thr > 0.45, () => 'Throttle is at ' + Math.round(S.thr * 100) + ' percent. In a few seconds your engine heat shows from ' + insIrKm(S.thr).toFixed(1) + ' kilometres' + (EWT.ents.some(e => insD(e) < insIrKm(S.thr) * 1000 + 1500) ? ', and a raider is inside that.' : '.'), 'Bring it back to thirty percent.'],
  ['radar', () => !S.emcon, () => 'Your radar is on. Every raider within twenty-five kilometres hears it, and two linked raiders cross their bearings into a fix.', 'Set the radar to passive.'],
  ['jam', () => S.jam && !(EWT.id === 'ew4' || EWT.id === 'r4') , () => 'Your jammer is on. It is heard out to thirty-five kilometres.', 'Turn the jammer off.'],
  ['guns', () => clockT - EW.eoT < 0.4, () => 'Hold your fire. Each burst flashes, and their eyes see it from ' + ((1000 + 3000) / 1000).toFixed(0) + ' kilometres.', 'Stay off the trigger.'] ];
// ----- the scripts -----
// step: [line, done check, optional enter]. A step's line is said when it starts. faults: rules checked every quarter second.
const INS_SCRIPTS = {
  ew1: { steps: [
      ['EW one. Two raiders patrol ahead with radars off. They can only find you by your heat, your gun flash, or your emissions. Radar passive, jammer off, throttle thirty percent.', () => S.emcon && !S.jam && S.thr <= 0.35, 'Radar passive, jammer off, throttle 30%'],
      ['Good. Hold that. Fly to the green waypoint, and watch the IR bar on your left screen. Its number is how close a raider must come to see your heat.', () => EWT.wp && insD(EWT.wp.ent || { obj: EWT.wp.obj }) < 6500, 'Fly to the waypoint; watch the IR bar'],
      ['You are crossing their patrol line now. Keep the throttle low and stay off the trigger.', () => EWT.done, 'Crossing the patrol line: low throttle, no guns'] ],
    faults: INS_DARK, done: () => EWT.spotted ? 'Waypoint reached, but they saw you. Pick it on TRAIN to fly it again.' : 'Waypoint reached unseen. Low heat, no emissions, no flash. That is the lesson.' },
  ew4: { steps: [
      ['EW four, setup one. A pulsed and a Doppler raider sit together, far ahead, sharing what they see. Keep your nose on them. For the last two kilometres to the waypoint, slow below twenty-five metres a second.', () => S.emcon && !S.jam, 'Radar passive. Nose on them. Slow near the end'],
      ['The Doppler raider can reach you from here. Slow down now, under twenty-five metres a second.', () => insD(EWT.d4) < 12500 && S.vel.length() < 25, 'Slow under 25 m/s', () => insD(EWT.d4) < 13500],
      ['Hold that speed to the waypoint.', () => EWT.ph === 2, 'Hold speed to the waypoint'],
      ['Setup two. Pulsed raider dead ahead beyond the waypoint, Doppler raider off your right. Keep your nose on the pulsed one. The Doppler one is blind only while it sits on your beam, so keep your speed low until it is abeam.', () => EWT.done && EWT.ph === 2, 'Nose on the pulsed raider; Doppler on your beam'] ],
    faults: [...INS_DARK,
      ['nose', () => insD(EWT.p4) < EW_RADAR && ewAspect(EWT.p4) > 0.6, () => 'Your nose is off the pulsed raider. Side-on, its radar sees you at ' + (EW_RADAR * ewAspect(EWT.p4) / 1000).toFixed(1) + ' kilometres, against ' + (EW_RADAR * 0.3 / 1000).toFixed(1) + ' nose-on.', 'Put your nose back on it.'],
      ['dop', () => insD(EWT.d4) < EW_RADAR && ewAspect(EWT.d4) > 0.5, () => { _insv.copy(EWT.d4.obj.position).sub(S.pos).normalize(); return 'You are closing on the Doppler radar at ' + Math.round(Math.abs(S.vel.dot(_insv))) + ' metres a second. Above twenty-five, it sees you from twelve kilometres.'; }, 'Slow down, or turn to put it on your beam.'],
      ['ljam', () => ewPow('L') > 0, () => 'You are jamming their link. They lose the shared picture, but every raider within thirty-five kilometres now hears you.', 'Use it only once one of them already has you.'] ],
    done: () => EWT.spotted ? 'Waypoint reached, but they saw you. Touch start to fly it again.' : 'Both setups flown. Nose on pulsed, beam or slow for Doppler.' },
  ew2: { steps: [
      ['EW two. Two raiders are coming at you with radars on. Watch their strobes on the receiver change from S to T as they close.', () => (EW.em || []).some(m => m.letter === 'T'), 'Watch for T on the receiver'],
      ['T means fire control is on you. Spot-jam track now: press two, or touch the T strobe.', () => S.jam && EW.mode === 'spot' && EW.band === 'T', 'Spot-jam T'],
      ['Their lock is held off. Inside one kilometre they burn through your jamming. Keep your distance. A missile follows at thirty-five seconds: when it comes, jam the seeker band.', () => EWT.msl, 'Keep distance; jam M when the missile comes'],
      ['Missile inbound. Jam the seeker: press four, or touch the M cross.', () => !EWT.msl || (S.jam && EW.band === 'M' && EW.mode === 'spot'), 'Spot-jam M'] ],
    faults: [
      ['barr', () => S.jam && EW.mode === 'barrage', () => 'Barrage puts a quarter power on each band. They burn through at ' + (EW_BT.T * 2 / 1000).toFixed(1) + ' kilometres in place of ' + (EW_BT.T / 1000).toFixed(1) + ', and your own fleet link drops.', 'Use spot on T unless a missile is up.'],
      ['wrongT', () => S.jam && EW.mode === 'spot' && EW.band !== 'T' && EW.band !== 'M' && (EW.em || []).some(m => m.letter === 'T'), () => 'You are jamming ' + EW_BAND_NAME[EW.band].toLowerCase() + ', and their fire control is on track. Their lock is free.', 'Spot-jam T: press two.'],
      ['close', () => S.jam && EWT.ents.some(e => insD(e) < EW_BT.T), () => 'A raider is inside ' + (EW_BT.T / 1000).toFixed(1) + ' kilometres. That is burn-through range: its lock comes back through your jamming.', 'Turn away and open the range.'] ],
    done: () => 'EW two done.' },
  ew3: { steps: [
      ['EW three. A link jammer and two escorts, fourteen kilometres ahead. In a few seconds it comes on the air. Watch your traffic list and plot.', () => EW.link === 'jammed', 'Watch the link'],
      ['Your fleet link is jammed. Linked tracks freeze and age, then drop after thirty seconds. The jammer shows as U on the receiver: you have no intel on it.', () => !S.emcon && EW.link === 'jammed', 'Radar on to see the picture yourself', () => clockT - INS.stepT > 6],
      ['Your own radar brings the picture back, at the cost of being heard. Now kill the jammer to capture its intel and restore the link.', () => EW.link === 'up' && EWT.jam && EWT.jam.e.dead, 'Kill the jammer'] ],
    faults: [['ownL', () => ewPow('L') > 0, () => 'You are jamming the link band yourself. That cuts their link, and yours with it.', 'Spot another band, or turn the jammer off.']],
    done: () => 'Jammer down, intel captured, link restored.' },
  r1: { steps: [['Range case one. Fly the lane. The buoys call out when they find you. Try nose-on to the pulsed buoy, and slow or beaming past the Doppler buoy.', () => RNG.buoys.some(b => b.has.r), 'Fly the lane past the buoys'],
      ['Note that range against your aspect. Fly the lane again from start, and change one thing.', () => false, 'Fly it again, change one thing']], faults: [INS_DARK[2], INS_DARK[3]], done: () => '' },
  r4: { steps: [['Range case four. A pulsed and a Doppler aggressor, ' + '%A degrees apart, sharing what they see. Nose on the pulsed one, the Doppler one on your beam or slow. Reach the waypoint unseen.', () => EWT.done, 'Reach the waypoint unseen']],
    faults: null, done: () => EWT.spotted ? 'They saw you. Touch start for the next angle.' : 'Waypoint reached unseen. Touch start for the next angle.' } };
INS_SCRIPTS.r4.faults = INS_SCRIPTS.ew4.faults.filter(f => f[0] !== 'nose' && f[0] !== 'dop').concat([
  ['nose', () => { const p = EWT.ents.find(e => e.contact.ewType === 'orevp'); return insD(p) < EW_RADAR && ewAspect(p) > 0.6; }, () => 'Your nose is off the pulsed aggressor. Side-on its radar range more than triples.', 'Put your nose back on it.'],
  ['dop', () => { const d = EWT.ents.find(e => e.contact.ewType === 'orev'); return insD(d) < EW_RADAR && ewAspect(d) > 0.5; }, () => 'You are closing on the Doppler aggressor faster than twenty-five metres a second. It sees you at full range.', 'Slow down, or put it on your beam.'] ]);
const _insv = new THREE.Vector3();
// ----- running a script -----
function insStart(id) { INS.id = INS.on && INS_SCRIPTS[id] ? id : null; INS.step = -1; INS.faultT = {}; INS.was = {}; INS.q = []; if (window.speechSynthesis) speechSynthesis.cancel(); INS.cur = null; INS.doneSaid = false;
  if (!INS.id) { insDraw(); return; } INS.t0 = clockT; insStep(0); }
function insStep(i) { const sc = INS_SCRIPTS[INS.id]; INS.step = i; INS.stepT = clockT; const s = sc.steps[i]; if (!s) return; INS.task = s[2]; if (s[3]) { INS.waitEnter = true; return; } INS.waitEnter = false; insSpeak(s[0].replace('%A', RNG.ang)); }
let insAcc = 0;
function insUpdate(dt) { insDraw(); if (!INS.id || paused) return; if (EWT.id !== INS.id) { insEnd('flight ended'); return; } if ((insAcc += dt) < 0.25) return; insAcc = 0;
  const sc = INS_SCRIPTS[INS.id], s = sc.steps[INS.step];
  if (s) { if (INS.waitEnter) { if (s[3]()) { INS.waitEnter = false; INS.stepT = clockT; insSpeak(s[0]); } }
    else if (clockT - INS.stepT > 2 && s[1]()) { if (INS.step + 1 < sc.steps.length) insStep(INS.step + 1); else INS.step++; } }
  // faults: say what it affects and the right action. The same fault holds ten seconds; a fault that clears gets a short "that's it"
  for (const [fid, test, what, fix] of sc.faults || []) { let on = false; try { on = !!test(); } catch (e) {} const w = INS.was[fid];
    if (on && !w && clockT - (INS.faultT[fid] ?? -99) > 10) { INS.faultT[fid] = clockT; const t = (typeof what === 'function' ? what() : what) + ' ' + fix; insSpeak(t, 'fault'); insFault(fid, t); }
    if (!on && w && clockT - (INS.okT) > 15 && clockT - (INS.faultT[fid] ?? -99) < 30) { INS.okT = clockT; insSpeak("That's it.", 'good'); }
    INS.was[fid] = on; }
  if (EWT.done && !INS.doneSaid && (INS.id !== 'ew4' || EWT.ph === 2)) { INS.doneSaid = true; const t = sc.done(); if (t) insSpeak(t, 'good'); }
  if (!EWT.spotted) INS.spotSaid = false;
  if (EWT.spotted && !INS.spotSaid) { INS.spotSaid = true; const why = { IR: 'Your engine heat gave you away.', EO: 'Your gun flash gave you away.', HEARD: 'Your emissions gave you away.', FIX: 'Two of them crossed bearings on your emissions.', RDR: 'Radar found you: check your aspect and your speed.', CUE: 'One of them saw you and passed it over their link.', HIT: 'You fired on them.' }[EWT.spotted] || '';
    insSpeak('They have you. ' + why + ' Turn away, cut your throttle, and fly it again from the TRAIN menu.', 'fault'); insFault('spotted', 'Spotted: ' + why); } }
function insFault(f, text) { const last = LOG.length ? LOG[LOG.length - 1].split('  ')[0] : ''; INS.faults.push({ at: last, id: INS.id, f, text: text.replace(/(\d+)\.0\b/g, '$1') }); }
function insEnd(why) { if (!INS.id) return; log('INSTRUCTOR: ' + INS.id + ' script ended (' + why + '), ' + INS.faults.filter(f => f.id === INS.id).length + ' faults'); INS.id = null; INS.spotSaid = false; insDraw(); }
// the debrief: every fault this session with its time, in the log and as debrief.txt in the flight record
function insDebrief() { if (!INS.faults.length) return ''; const L = ['EW INSTRUCTOR DEBRIEF', '', ...INS.faults.map(f => f.at.padEnd(9) + ' ' + ewtName(f.id).split(':')[0].padEnd(8) + ' ' + f.f.padEnd(8) + ' ' + f.text)];
  const by = {}; for (const f of INS.faults) by[f.f] = (by[f.f] || 0) + 1; L.push('', 'Totals: ' + Object.entries(by).map(([k, n]) => k + ' ' + n).join(', ')); return L.join('\r\n'); }
{ const f = ewtStart; ewtStart = function (id) { const r = f.apply(this, arguments); insStart(id); return r; }; }
{ const f = updateWar; updateWar = function (dt) { guard('war', f, dt); insUpdate(dt); }; }
{ const f = log; log = function (m) { if (m === 'session ended' || /^flight ended from the cockpit/.test(m)) { const d = insDebrief(); if (d && !VOICE.clips.some(c => c.name === 'debrief.txt')) { f('INSTRUCTOR DEBRIEF: ' + INS.faults.length + ' faults; see debrief.txt'); VOICE.clips.push({ name: 'debrief.txt', blob: new Blob([d], { type: 'text/plain' }) }); } } return f.apply(this, arguments); }; }
// ----- start page: instructor on or off, and the voice -----
{ const row = document.createElement('div'); row.style.cssText = 'margin-top:10px;font:14px Inter,sans-serif;color:#b8c7d6';
  row.innerHTML = '<label><input type="checkbox" id="insbox"> EW instructor talks you through EW 1 to 4 and range cases 1 and 4</label> <select id="insvoice" style="margin-left:8px"></select> <button id="instest" style="margin-left:6px">Test voice</button><div id="insnote" style="margin-top:4px;font-size:13px"></div>';
  $('ewtdesc').parentNode.appendChild(row); $('insbox').checked = INS.on;
  $('insbox').onchange = e => { INS.on = e.target.checked; try { localStorage.setItem('shofarIns', INS.on ? '1' : '0'); } catch (x) {} log('EW instructor ' + (INS.on ? 'on' : 'off')); };
  $('insvoice').onchange = e => { INS.voice = INS.voices.find(v => v.name === e.target.value) || INS.voice; try { localStorage.setItem('shofarInsVoice', INS.voice.name); } catch (x) {} log('EW instructor voice: ' + INS.voice.name); insVoiceNote(); };
  $('instest').onclick = () => { if (INS.cur && !INS.cur.started && performance.now() - INS.cur.t0 > 1500) insStall(INS.cur); INS.q = []; INS.cur = null; if (window.speechSynthesis) { speechSynthesis.cancel(); speechSynthesis.resume(); }
    INS.testUntil = performance.now() / 1000 + 14; const t = 'Shofar One, this is your EW instructor. Radar passive, jammer off, throttle thirty percent.';
    setTimeout(() => insSpeak(t), 200); }; }
function insVoiceList() { const sel = $('insvoice'); if (!sel) return; sel.innerHTML = ''; for (const v of INS.voices) { const o = document.createElement('option'); o.value = v.name; o.textContent = v.name.replace(/^Microsoft /, '').replace(/ - English/, ','); if (INS.voice && v.name === INS.voice.name) o.selected = true; sel.appendChild(o); } insVoiceNote(); }
function insVoiceNote() { const el = $('insnote'); if (!el) return; const v = INS.voice; el.textContent = !window.speechSynthesis ? 'This browser has no speech: the instructor shows captions only.' : !v ? 'No English voice found yet.' : /natural/i.test(v.name) ? 'Natural voice: needs the laptop online.' : 'No natural voice here. Open the game in Microsoft Edge for the natural voices.'; el.style.color = v && /natural/i.test(v.name) ? '#9fe0a0' : '#ffb347'; }
if (Q.has('debug')) window.__ins = { INS, start: id => insStart(id), debrief: () => insDebrief(), say: t => insSpeak(t, 'fault') };
