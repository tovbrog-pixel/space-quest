// ===== HULL HEAT, RADIATORS AND COAST (build BR, 13 Dec 2026) =====
// Tov said "Proceed" (13 Dec) on the burn-and-coast walkthrough: the first piece is a COAST flight mode and a HEAT that builds and drains.
// HEAT (EW.heat, 0 to 1) builds with thrust, boost, cruise, the flight computer's sideways pushes and cold-gas trim, and drains through the radiators:
// slowly with them folded, fast with them out. Hot hull adds IR on top of the engine plume; radiators out glow on IR and add radar return.
// COAST: engines cold (no plume), velocity held, the stick turns the ship on gyros at 70 % rate, the throttle trims with cold gas (a little heat).
// Boost, the ASSIST tile, intercept, cruise, the lane and docking end it. Every number sits in EW_SIG.heat (11_xew.js) and COAST (11_sim.js): first pass,
// combat design has not started. Voice (Tov 13 Dec): "Computer, coast", "dump / deploy / open radiators", "retract / close / fold radiators", and any
// other Computer phrase the game does not know goes to Claude, who picks the cockpit command it means (needs the API key).
function radOut() { return EW.radT; }   // 0 folded, 1 fully out
function radEcho() { return 1 + (EW_SIG.heat.radEcho - 1) * EW.radT; }
function heatLocked() { return EW.heatLock; }
const HEATP = { key: '', acc: 0, logT: 0, ai: false, aiN: 0 };
const pct = v => Math.round(v * 100) + ' percent';
function heatStep(dt) { const H = EW_SIG.heat; EW.radT = clamp(EW.radT + (EW.rad ? 1 : -1) * dt / H.radMove, 0, 1); if (S.dead) return;
  let g = 0; if (!S.docked) { if (!S.coast) g += H.thr * clamp(S.thr, 0, 1); if (S.boosting) g += H.boost; if (S.cruise > 0.5) g += H.cruise; if (S.lane) g += H.lane;
    g += Math.min(H.rcsMax, H.rcs * (S.rcsA || 0)); g += H.trim * Math.abs(S.trim || 0); }
  const k = (S.docked ? 1 / H.tauBay : (1 - EW.radT) / H.tauIn + EW.radT / H.tauOut) * (S.docked || !EW_BG.on ? 1 : 1 + EW_BG.heatShade * (1 - ORB.lit)); EW.heatG = g;   /* BT: the hull sheds heat faster in Yerushalayim's shadow */
  EW.heat = clamp(EW.heat + (g - EW.heat * k) * dt, 0, 1);
  if (!EW.heatWarn && EW.heat >= H.warn) { EW.heatWarn = true; sound.cue('diag'); say('Heat high, ' + pct(EW.heat) + '. Radiators out, or ease off the throttle.'); log('heat: high, ' + pct(EW.heat) + ', radiators ' + (EW.rad ? 'out' : 'in')); }
  else if (EW.heatWarn && EW.heat < H.warn - 0.1) EW.heatWarn = false;
  if (!EW.heatLock && EW.heat >= H.lock) { EW.heatLock = true; sound.cue('diag'); EW.lockT = clockT; say('Heat limit. Boost locked until heat is under ' + pct(H.unlock) + '.'); log('BOOST: locked by heat at ' + pct(EW.heat) + ', radiators ' + (EW.rad ? 'out' : 'in') + ', throttle ' + Math.round(S.thr * 100) + '%; unlocks under ' + pct(H.unlock)); }
  else if (EW.heatLock && EW.heat < H.unlock) { EW.heatLock = false; say('Heat under ' + pct(H.unlock) + '. Boost available.'); log('BOOST: unlocked after ' + Math.round(clockT - (EW.lockT ?? clockT)) + ' s, heat ' + pct(EW.heat) + ', pressed ' + (EW.lockN || 0) + ' times while locked'); EW.lockN = 0; } }
// CB (CA flight: boost locked for two minutes and Tov read it as broken): pressing boost while locked says why, once every 12 s, and each press is counted for the log
function boostDenied() { if (!EW.lockHeld) { EW.lockHeld = true; EW.lockN = (EW.lockN || 0) + 1; if (clockT - (EW.lockSaid ?? -99) > 12) { EW.lockSaid = clockT; const H = EW_SIG.heat; say('Boost locked by heat, ' + Math.round(EW.heat * 100) + ' percent. ' + (EW.rad ? 'Ease the throttle.' : 'Radiators out to cool faster.')); sound.cue('thunk'); log('BOOST: pressed while heat-locked, heat ' + Math.round(EW.heat * 100) + '%, radiators ' + (EW.rad ? 'out' : 'in')); } } EW.lockHeldT = performance.now(); }
setInterval(() => { if (EW.lockHeld && performance.now() - (EW.lockHeldT || 0) > 400) EW.lockHeld = false; }, 200);
function radSet(out, why) { if (out === EW.rad) { say('Radiators already ' + (out ? 'out' : 'in')); return; } EW.rad = out; sound.cue('radar');
  say(out ? 'Radiators out. Heat drains fast, but they glow and catch radar.' : 'Radiators in. Hull heat drains slowly.'); log('radiators: ' + (out ? 'out' : 'in') + ' at heat ' + pct(EW.heat) + (why ? ' (' + why + ')' : '')); HEATP.key = ''; }
function coastSet(on, why) { if (on === S.coast) { say(on ? 'Already coasting' : 'Not coasting'); return; }
  if (on) { if (S.dead) return; if (S.docked || BAY.phase) { say('No coast while docking'); return; } if (S.lane) { say('The lane has the ship'); return; }
    if (S.cruiseOn || S.cruise > 0.01) { say('Cruise engine still running. Coast once it has spooled down.'); return; }
    if (S.match) { S.match = false; say('Intercept off'); }
    S.coastWas = S.assist; S.coast = true; S.coastThr = S.thr; S.coastKeep = S.thr; sound.cue('thunk');
    say('Coasting at ' + Math.round(S.vel.length()) + ' metres per second. Engines cold. Throttle trims with cold gas.'); log('coast: on at ' + Math.round(S.vel.length()) + ' m/s, heat ' + pct(EW.heat) + (why ? ' (' + why + ')' : '')); }
  else { S.coast = false; S.assist = S.coastWas !== false; S.trim = 0; sound.cue('spool'); say('Coast off. Engines lit, flight assist ' + (S.assist ? 'on' : 'off') + '.'); log('coast: off at ' + Math.round(S.vel.length()) + ' m/s, heat ' + pct(EW.heat) + (why ? ' (' + why + ')' : '')); }
  HEATP.key = ''; }
function heatReport() { const R = ewRanges(); say('Heat ' + pct(EW.heat) + ', radiators ' + (EW.rad ? 'out' : 'in') + (S.coast ? ', coasting' : '') + '. Heat seen from ' + (R.ir / 1000).toFixed(1) + ' kilometres.'); }
addEventListener('keydown', e => { if (e.repeat || paused || comm.open || (typeof KB !== 'undefined' && KB.on)) return; if (e.code === 'Digit7') radSet(!EW.rad, 'key'); if (e.code === 'Digit8') coastSet(!S.coast, 'key'); });
{ const f = reset; reset = function () { const r = f.apply(this, arguments); EW.heat = 0; EW.rad = false; EW.radT = 0; EW.heatLock = false; EW.heatWarn = false; S.coast = false; S.trim = 0; HEATP.key = ''; return r; }; }

// ----- the HEAT plate: right of the gunsight, mirroring the GUNS plate. Two touch switches: RADIATORS and COAST -----
const heatC = document.createElement('canvas'); heatC.width = 256; heatC.height = 288; const heatG = heatC.getContext('2d'), heatT = new THREE.CanvasTexture(heatC); heatT.colorSpace = THREE.SRGBColorSpace;
const heatPanel = arcPlace(new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.1125), new THREE.MeshBasicMaterial({ map: heatT, transparent: true, toneMapped: false })), 17.5, -0.078, 0.8); heatPanel.renderOrder = 5; cockpit.add(heatPanel);
{ const plate = new THREE.Mesh(bbox(0.112, 0.124, 0.02, 0.006), M.pit); plate.quaternion.copy(heatPanel.quaternion); plate.position.copy(heatPanel.position).addScaledVector(new THREE.Vector3(0, 0, -1).applyQuaternion(heatPanel.quaternion), 0.012); cockpit.add(plate); }
function heatDraw() { const H = EW_SIG.heat, hv = (PT.hover.right || PT.hover.left || ''), R = ewRanges(), mv = EW.radT > 0 && EW.radT < 1;
  const key = [Math.round(EW.heat * 100), EW.rad, mv, S.coast, S.trim ? 1 : 0, EW.heatLock, Math.round(R.ir / 100), S.docked, hv].join('|'); if (key === HEATP.key) return; HEATP.key = key;
  const g = heatG, W = 256, Hh = 288, h = EW.heat, col = EW.heatLock ? RD : h >= H.warn ? RD : h >= 0.5 ? AM : '#9fe0a0';
  g.clearRect(0, 0, W, Hh); g.fillStyle = '#0a141c'; g.fillRect(0, 0, W, Hh); g.strokeStyle = '#6fc8ff'; g.lineWidth = 3; g.strokeRect(3, 3, W - 6, Hh - 6);
  g.textAlign = 'left'; g.font = '700 26px Oxanium, sans-serif'; g.fillStyle = DIM; g.fillText('HEAT', 14, 36); g.textAlign = 'right'; g.font = '700 30px Oxanium, sans-serif'; g.fillStyle = col; g.fillText(Math.round(h * 100) + '%', W - 14, 38);
  // the bar, with the warning and limit marks
  g.fillStyle = '#16232c'; g.fillRect(14, 50, W - 28, 20); g.fillStyle = col; g.fillRect(14, 50, (W - 28) * h, 20);
  for (const m of [H.warn, H.lock]) { const x = 14 + (W - 28) * m; g.strokeStyle = RD; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 46); g.lineTo(x, 74); g.stroke(); }
  g.textAlign = 'left'; g.font = '600 17px Oxanium, sans-serif'; g.fillStyle = DIM; g.fillText('IR SEEN ' + (S.docked ? '--' : (R.ir / 1000).toFixed(1) + ' KM'), 14, 94);
  if (EW.heatLock) { g.textAlign = 'right'; g.fillStyle = RD; g.fillText('BOOST LOCK', W - 14, 94); }
  // two switches: radiators and coast
  const btn = (y, label, state, lit, k) => { const hov = hv === k; g.fillStyle = 'rgba(111,200,255,0.08)'; g.fillRect(14, y, W - 28, 76); g.strokeStyle = hov ? '#ffffff' : '#6fc8ff'; g.lineWidth = hov ? 5 : 2; g.strokeRect(14, y, W - 28, 76);
    g.textAlign = 'left'; g.font = '700 20px Oxanium, sans-serif'; g.fillStyle = DIM; g.fillText(label, 26, y + 28); g.font = '700 28px Oxanium, sans-serif'; g.fillStyle = lit ? AM : CY; g.fillText(state, 26, y + 62); };
  btn(110, 'RADIATORS', mv ? (EW.rad ? 'OPENING' : 'CLOSING') : EW.rad ? 'OUT' : 'IN', EW.rad, 'heatrad');
  btn(196, 'COAST', S.coast ? (S.trim ? 'TRIM' : 'ENGINES COLD') : 'OFF', S.coast, 'heatcoast');
  heatT.needsUpdate = true; }
heatDraw();
{ const f = ptTargets; ptTargets = function () { const L = f(); L.push(heatPanel); return L; }; }
{ const f = ptWhat; ptWhat = function (hit) { if (hit.object === heatPanel && hit.uv) { const y = (1 - hit.uv.y) * 288;
    if (y >= 106 && y < 190) return { key: 'heatrad', enter: () => { HEATP.key = ''; }, act: () => radSet(!EW.rad, 'switch') };
    if (y >= 192) return { key: 'heatcoast', enter: () => { HEATP.key = ''; }, act: () => coastSet(!S.coast, 'switch') }; return null; } return f(hit); }; }
// every frame: the plate, your own radiators (folded or out, glowing with heat), and a heat line in the flight log every 20 s
{ const f = updateWar; updateWar = function (dt) { guard('war', f, dt); if (paused) return; if ((HEATP.acc += dt) >= 0.2) { HEATP.acc = 0; heatDraw(); }
    radPose(gidon.userData.rad, EW.radT);
    if (MATS.radLive) MATS.radLive.emissiveIntensity = 0.12 + 1.6 * EW.heat;
    if (!S.docked && !S.dead && clockT - HEATP.logT > 20) { HEATP.logT = clockT; const R = ewRanges(); log('heat: ' + Math.round(EW.heat * 100) + '%, gain ' + (EW.heatG || 0).toFixed(4) + '/s, radiators ' + (EW.rad ? 'out' : 'in') + ', ' + (S.coast ? 'coast' : S.assist ? 'assist on' : 'assist off') + ', ' + Math.round(S.vel.length()) + ' m/s, IR seen ' + (R.ir / 1000).toFixed(1) + ' km'); } }; }
// the wake meter names hull heat and radiators as the cause when they make the widest part of the IR
{ const f = sigWhy; sigWhy = function (R, echo) { const w = f(R, echo); if (!/HEAT$|^QUIET$/.test(w) || S.boosting) return w;
    if (EW.radT > 0.5 && EW.hullIr > 0.1) return 'RADIATORS OUT'; if (EW.hullIr > EW.ir && EW.heat > 0.15) return 'HULL HEAT'; return S.coast ? 'QUIET' : w; }; }

// ----- voice: fixed phrases first -----
const HEAT_RAD = '(?:the )?(?:radiators?|radiator panels?|rads|heat sinks?|radiating panels?)';
VC_CMDS.push(['EW', 'dump / deploy / open radiators', new RegExp('^(?:(?:dump|deploy|extend|open|spread|unfold|raise|pop|vent|put out|get out|run out|throw out|lower|unstow)(?: out)? ' + HEAT_RAD + '(?: out)?|' + HEAT_RAD + ' (?:out|open|deploy|deployed|extend|extended|on|down|unfold)|(?:dump|vent|shed|lose) (?:the )?heat|vent|venting|cool (?:me |us |the ship |her )?down)$'), () => radSet(true, 'voice')],
  ['EW', 'retract / close / fold radiators', new RegExp('^(?:(?:retract|close|fold|stow|withdraw|pull in|bring in|tuck in|tuck away|put away|seal|shut)(?: up| in| away)? ' + HEAT_RAD + '(?: in| away| up)?|' + HEAT_RAD + ' (?:in|closed?|fold|folded|stow|stowed|away|off|up|retract|retracted))$'), () => radSet(false, 'voice')],
  ['EW', 'coast', /^(?:(?:to |go to |switch to |set )?coast|coast mode|coast on|coasting|start coasting|begin coast(?:ing)?|engage coast(?: mode)?|go cold|engines cold|cold coast|go ballistic|ballistic|drift|cut (?:the )?engines?|kill (?:the )?engines?|engines? off|shut down (?:the )?engines?)$/, () => coastSet(true, 'voice')],
  ['EW', 'coast off', /^(?:coast off|end (?:the )?coast(?:ing)?|stop coast(?:ing)?|cancel coast(?:ing)?|exit coast(?: mode)?|engines? on|light (?:the )?engines?|relight(?: (?:the )?engines?)?|(?:re)?start (?:the |my )?engines?|engines? (?:back on|restart)|power up|go hot)$/, () => coastSet(false, 'voice')],
  ['EW', 'heat status', /^(?:heat|heat status|heat report|heat state|check heat|what is (?:my|the) heat|how hot am i|how hot is (?:she|the ship)|temperature|hull temperature|hull heat)$/, () => heatReport()]);
// BZ (BY flight, 15 Dec: "Computer, distance to the moon" matched nothing, and Tov could not tell whether the moon was in reach): distance and time to go for the big places
const DIST_TO = { moon: ['the moon', () => ORB.moonD], gilad: ['Yerushalayim', () => S.pos.distanceTo(PC) - PR], shilo: ['Shilo', () => S.pos.distanceTo(BAY.c)], yehoshua: ['Yehoshua', () => { const c = CONTACTS.find(x => x.name === 'Yehoshua'); return c ? c.obj.getWorldPosition(new THREE.Vector3()).distanceTo(S.pos) : NaN; }], gilgal: ['Gilgal', () => typeof GILGAL !== 'undefined' ? GILGAL.getWorldPosition(new THREE.Vector3()).distanceTo(S.pos) : NaN] };
function distReport(k) { const [name, fn] = DIST_TO[k], d = fn(); if (!isFinite(d)) { say('No distance to ' + name); return; } const v = S.vel.length(), km = d / 1000, t = v > 5 ? d / v : Infinity;
  const line = name + ', ' + (km >= 10 ? Math.round(km) : km.toFixed(1)) + ' kilometres. ' + (t < 36000 ? 'About ' + (t >= 90 ? Math.round(t / 60) + ' minutes' : Math.round(t) + ' seconds') + ' at ' + Math.round(v) + ' metres a second.' : 'You are not moving.'); say(line[0].toUpperCase() + line.slice(1)); log('distance: ' + line); }
VC_CMDS.push(['LIST', 'distance to the moon / Yerushalayim / Shilo / Yehoshua / Gilgal', /^(?:(?:what is |whats |compute |give me |say |tell me )?(?:the |my )?(?:distance|range|how far)(?: is it| am i)?(?: between me and| to| from| of)? ?(?:the )?(moon|gilad|shilo|shiloh|yehoshua|yoshua|gilgal)|how far (?:is|to) (?:the )?(moon|gilad|shilo|shiloh|yehoshua|yoshua|gilgal))$/, m => distReport({ shiloh: 'shilo', yoshua: 'yehoshua' }[m[1] || m[2]] || m[1] || m[2])]);
VC_FIXED.push('distance to the moon', 'distance to shilo', 'coast', 'coast off', 'dump radiators', 'deploy radiators', 'retract radiators', 'close radiators', 'radiators out', 'radiators in', 'heat status');

// ----- voice: a "Computer, ..." phrase the game does not know goes to Claude, who picks the command it means (Tov 13 Dec: "other commands Claude will understand") -----
// Only cockpit phrases from the fixed list can come back, never end flight, restart or confirm. Logged "VOICE AI CMD".
const HEAT_AI_NO = /^(end flight|restart|confirm|cancel)$/;
function heatAiList() { return [...new Set(VC_FIXED)].filter(p => !HEAT_AI_NO.test(p)); }
async function heatAiCmd(heard) { if (HEATP.ai) { say('Computer: still working on the last one'); return; } HEATP.ai = true; HEATP.aiN++; const t0 = performance.now(); say('Computer: thinking about "' + heard + '"');
  try { const L = heatAiList(), schema = { type: 'object', additionalProperties: false, required: ['command'], properties: { command: { type: 'string', enum: [...L, 'none'] } } };
    const sys = 'You are the flight computer of a space fighter. The pilot spoke a cockpit command that the fixed grammar did not match. Pick the one phrase from the list that means what the pilot asked for, or "none" if no phrase fits or the request is unclear. Never guess at a weapon or flight-ending action. Radiators out dumps heat; coast cuts the engines and drifts.';
    const out = await aiCall(sys, [{ role: 'user', content: 'Pilot said: "' + heard + '"' }], schema, 600, 'computer command');   /* BZ: 60 tokens left no room for the model's thinking, so "vent" and "restart engines" came back cut off on the BY flight */
    const c = out && out.command, s = ((performance.now() - t0) / 1000).toFixed(1);
    if (!c || c === 'none') { log('VOICE AI CMD: "' + heard + '" -> none (' + s + ' s)'); say('Computer: no command matched "' + heard + '"'); sound.cue('vcmiss'); return; }
    log('VOICE AI CMD: "' + heard + '" -> ' + c + ' (' + s + ' s)'); const m = vcRun([c], 'Claude read "' + heard + '"'); if (m && !m.refuse) say('Computer: ' + c); }
  finally { HEATP.ai = false; } }
{ const f = vcRun; vcRun = function (alts, why) { const r = f(alts, why); const a0 = alts && alts[0] ? String(alts[0]).trim() : '';
    if (!r && HF_WAKE.test(a0) && typeof aiReady === 'function' && aiReady()) { const rest = a0.replace(HF_WAKE, '').trim(); if (rest && rest.split(' ').length <= 12) heatAiCmd(rest); } return r; }; }

GUIDE.push(['Radiators out / in', '7', '', 'RADIATORS switch right of the gunsight, or say "Computer, dump radiators" / "retract radiators"'],
  ['Coast (engines cold)', '8', '', 'COAST switch right of the gunsight, or say "Computer, coast" / "coast off". Throttle trims, boost ends it']);
if (Q.has('debug')) window.__heat = { EW, S, H: EW_SIG.heat, COAST, heatStep, radSet, coastSet, heatDraw, heatPanel, heatAiList, R: () => ewRanges(), aiCmd: heatAiCmd, rad: () => gidon.userData.rad && [gidon.userData.rad.open.visible, gidon.userData.rad.fold.visible] };
