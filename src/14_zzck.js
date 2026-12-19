// ===== CK: fixes from the CJ headset flight (Tov, 18 Dec 2026, 33 min; he picked "All CJ fixes" on 19 Dec) =====
// Loaded last, so its log wrapper is the outermost one. In-place fixes live where the code they change lives, each marked "CK":
//   13_zdepth.js / 12_zztime.js  time compression no longer counts Shofar Two as a hull
//   12_zcrew.js pwHold           on his way to a new slot his path goes round you (the CJ and BY deaths)
//   12_zzzmoondef.js mdCarry     no double moon carry while he is held on his slot (11 min stuck 150-270 m off over the moon)
//   11_sim.js / 11_war.js        every hard collision is logged; a loss names its cause and the recovery says why you are at Shilo
//   04_planet.js                 night city lights only where the ground is fully land
//   12_znotes.js voiceSave       the record is written before the review starts, then again with it
// This file: end-of-flight summary lines once, wingman order words, short answers to a question, bare "so far", the range by name,
// the live picture for every station, and a CREDITS strip on the cockpit.

// ----- 1. the end-of-flight summaries once (CJ log: every summary line twice, for "flight ended from the cockpit" and again for "session ended") -----
const CK = { endT: -99 };
{ const f = log; log = function (m) { const s = String(m);
    if (/^flight ended from the cockpit/.test(s)) CK.endT = performance.now();
    else if (s === 'session ended' && performance.now() - CK.endT < 5000) m = 'session ended (after END)';   /* the summary wrappers match the exact words, so they stay quiet the second time */
    else if (/^session opened after/.test(s)) CK.endT = -99;
    return f.call(this, m); }; }

// ----- 2. Shofar Two's order words (CJ flight) -----
// "do not get in front of me" was read as "station ahead"; "move out 20 meters" went to the AI and came back 42 m ahead
const CK_NOTAHEAD = /\b(?:do not|never|stop|quit|stay out of|get out of|keep out of|not)\b(?: \w+){0,3}? ?(?:in front|ahead|my nose|in my way|front of me)\b/;
const CK_OUT = /\b(?:move out|step out|spread out|open up|widen out|move away|back off|give me (?:some |more )?room)\b/;
{ const f = pwStation; pwStation = function (t, loose) { const W = AI_TAC.wing, cur = PW.slot || W, curD = cur.d || Math.hypot(cur.right, cur.back), curB = (Math.atan2(cur.right, -cur.back) * 180 / Math.PI + 360) % 360;
    const nearNose = curB < 50 || curB > 310;
    if (CK_NOTAHEAD.test(t)) return pwMakeSlot(nearNose ? (curB > 180 ? 270 : 90) : curB, Math.max(curD, 40), 0);   /* out of your nose: abeam on the side he was nearer, else stay where he is */
    if (CK_OUT.test(t) && !/\b(?:o ?clock|ahead|front|behind|astern|left|right|port|starboard|above|below|high|low)\b/.test(t)) {
      const dm = t.match(/\b(\d+(?:\.\d+)?) ?(km|kilometers?|kilometres?|k|m|meters?|metres?)?\b/); let add = null; if (dm) { add = +dm[1]; if (/^k/.test(dm[2] || '')) add *= 1000; }
      return pwMakeSlot(nearNose ? (curB > 180 ? 315 : 45) : curB, add === null ? Math.max(curD * 2, 60) : curD + add, 0); }   /* "move out 20 m": 20 m farther out on the same bearing, never onto your nose */
    return f(t, loose); }; }
// "fly around me" became "steady"; "fly around me but stay within 5 km" split into two station orders and the second sent him 5 km ahead
const CK_AROUND = /^(?:just )?(?:fly|circle|orbit|go|wander|roam|weave|keep)(?: loose| free)?(?: a)? ?(?:around|round|about|circles round|circles around) me\b(.*)$/;
{ const f = pwFast; pwFast = function (t, addressed) { if (addressed && pwUp()) { const m = CK_AROUND.exec(t); if (m) { const dm = m[1].match(/\b(\d+(?:\.\d+)?) ?(km|kilometers?|kilometres?|k|m|meters?|metres?)?\b/); let r = 1500;
      if (dm) { r = +dm[1]; if (/^k/.test(dm[2] || '') || (!dm[2] && r < 10)) r *= 1000; r = /within|inside|under|no more than|less than/.test(m[1]) ? r * 0.6 : r; }
      return { o: 'aroundme', tp: String(Math.round(clamp(r, 300, 20000))) }; } } return f(t, addressed); }; }
{ const f = pwOrder; pwOrder = function (o, tp, quiet) { if (o !== 'aroundme') return f(o, tp, quiet); if (!pwUp()) return false; const r = +tp || 1500;
    const ok = rtStart({ steps: [{ do: 'orbit', place: 'me', bearing_deg: 0, distance_m: r, height_m: 0, count: 0 }], repeat: -1, speed: 260, on_hostile: 'report', hull_abort_pct: 0 }, 'fly around me, ' + r + ' m');
    if (ok && !quiet) aiLine('wing', 'Two, circling you at ' + (r >= 1000 ? +(r / 1000).toFixed(1) + ' kilometres' : r + ' metres') + '.', true); return ok; }; }
// "go to the training range" had no place: the range is Gilgal, and the EW test range station is the Range Setter
{ const f = pwPlace; pwPlace = function (name) { const n = String(name || '').toLowerCase();
    if (/\b(?:ew|test|electronic)\b.*\brange\b/.test(n)) { const c = CONTACTS.find(x => x.name === 'Range Setter'); if (c) return c; }
    if (/\b(?:training|tactical|gunnery|firing|weapons|practice)? ?range\b|\bgilgal\b/.test(n)) { const c = CONTACTS.find(x => x.name === 'Gilgal'); if (c) return c; }
    return f(name); }; }

// ----- 3. hearing -----
// a bare "so far" (Whisper's "Shofar" with the "two" lost) was dropped four times, and the order that followed went with it
{ const f = hfWake; hfWake = function (t) { const w = f(t); if (w) return w; const l = pwLight(t); if (pwUp() && /^(?:shofar|wingman)(?: two)?$/.test(l)) return { kind: 'radio', text: 'Shofar Two.' }; return null; }; }
// a station's question opens the talk window afresh, and a one-word answer ("Yes.") counts: Shofar Two asked "Shall I join your right wing?" twice and both yeses were dropped
const CK_YESNO = /^(?:yes|yeah|yep|affirmative|affirm|correct|that s right|please|yes please|do it|go ahead|roger|negative|no|nope|no thanks|not now|wilco|sure)$/;
const CK_VOICE_TO = { wing: 'wing', ctlA: 'shilo', ctlB: 'shilo' };
{ const f = aiLine; aiLine = function (voice, text, first) { const r = f.apply(this, arguments); const to = CK_VOICE_TO[voice] || (AI_SHIPS[voice] ? voice : null);
    if (to && /\?\s*$/.test(String(text || ''))) AI.conv = { to, t: performance.now(), q: true }; return r; }; }
{ const f = aiConvOpen; aiConvOpen = function (n) { const v = f(n); if (v) return v; const c = AI.conv;
    if (c && c.q && n && CK_YESNO.test(n) && performance.now() - c.t < AI_CONV_S * 1000 && aiReady() && !AI.bad) return c.to === 'wing' ? (pwUp() ? 'Shofar Two, ' : null) : c.to === 'shilo' ? 'Shilo Control, ' : AI_SHIPS[c.to] ? AI_SHIPS[c.to].name + ', ' : null;
    return null; }; }

// ----- 4. the live picture every station reads -----
// Shilo Control said "I have no Shofar Two on my board", and Shofar Two made up an answer about the money ("the Exchange board keeps the balance")
{ const f = aiState; aiState = function () { const t = (g, d = '') => { try { return g(); } catch (e) { return d; } };
    return f() + '\nWingman: ' + t(() => pwUp() ? pwState() : 'Shofar Two is not up (call him with "Shofar Two, join on me")', '?') +
      '\nPlayer account: ' + t(() => SALV.cr + ' credits, shown on the CREDITS strip above the HEAT plate; Mitzpe and Shilo bill services from it', '?'); }; }

// ----- 5. CREDITS on the cockpit (Tov, CJ flight: "How come I don't show a balance of money?") -----
// A strip above the HEAT plate, where the WAKE meter sits above GUNS on the left. It shows the balance and, for 8 s, the last change.
const ckC = document.createElement('canvas'); ckC.width = 256; ckC.height = 72; const ckG = ckC.getContext('2d'), ckT = new THREE.CanvasTexture(ckC); ckT.colorSpace = THREE.SRGBColorSpace;
const ckPanel = arcPlace(new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.028), new THREE.MeshBasicMaterial({ map: ckT, transparent: true, toneMapped: false })), 17.5, -0.183, 0.8); ckPanel.renderOrder = 5; cockpit.add(ckPanel);
{ const plate = new THREE.Mesh(bbox(0.112, 0.04, 0.02, 0.006), M.pit); plate.quaternion.copy(ckPanel.quaternion); plate.position.copy(ckPanel.position).addScaledVector(new THREE.Vector3(0, 0, -1).applyQuaternion(ckPanel.quaternion), 0.012); cockpit.add(plate); }
const CKCR = { key: '', last: null, d: 0, dT: -99 };
function ckDraw() { const cr = typeof SALV !== 'undefined' ? SALV.cr : 0; if (CKCR.last !== null && cr !== CKCR.last) { CKCR.d = cr - CKCR.last; CKCR.dT = clockT; } CKCR.last = cr;
  const show = clockT - CKCR.dT < 8, key = cr + '|' + (show ? CKCR.d : ''); if (key === CKCR.key) return; CKCR.key = key;
  const g = ckG, W = 256, H = 72; g.clearRect(0, 0, W, H); g.fillStyle = '#0a141c'; g.fillRect(0, 0, W, H); g.strokeStyle = '#6fc8ff'; g.lineWidth = 3; g.strokeRect(3, 3, W - 6, H - 6);
  g.textAlign = 'left'; g.font = '700 22px Oxanium, sans-serif'; g.fillStyle = DIM; g.fillText('CREDITS', 14, 45);
  g.textAlign = 'right'; g.font = '700 30px Oxanium, sans-serif'; g.fillStyle = '#ffd98a'; g.fillText(String(cr), W - 14, 47);
  if (show && CKCR.d) { g.font = '600 18px Oxanium, sans-serif'; g.fillStyle = CKCR.d < 0 ? '#ffb347' : '#9fe0a0'; g.textAlign = 'center'; g.fillText((CKCR.d > 0 ? '+' : '') + CKCR.d, 148, 45); }
  ckT.needsUpdate = true; }
ckDraw();
{ let acc = 0; const f = heatDraw; heatDraw = function () { f.apply(this, arguments); if ((acc += 1) % 15 === 0) ckDraw(); }; }
if (Q.has('debug')) window.__ck = { CK, CKCR, ckDraw, ckPanel, station: t => { const x = pwStation(vcNorm(t)); return x && [Math.round(x.b), Math.round(x.d), Math.round(x.up)]; }, fast: t => pwFast(pwLight(t), true), wake: t => hfWake(t), conv: n => aiConvOpen(n), place: n => { const c = pwPlace(n); return c && c.name; }, state: () => aiState() };
