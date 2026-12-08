// ---------- targeting by pointing, canned calls to other ships, and the radio ----------
// ----- comms: canned calls to the targeted ship, chosen by who it is and what it is doing -----
const bHold = { t0: null, fired: false }, aHold = { t0: null, fired: false }; let trigLock = false;
const comm = { open: false, sel: 0, idle: 0, opts: [] };
function commOptions() { const c = target, X = (label, p, r) => ({ label, p, r });
  if (c && c.F) { const n = c.F.num, st = c.F.state;
    const intent = () => ['docked', 'request'].includes(st) ? `r_int${n}_dock` : ['laneIn', 'arrive', 'turn', 'final'].includes(st) ? `r_int${n}_in` : `r_int${n}_out`;
    return { who: 'ZEVULUN ' + n, list: [X('Say intentions', 'p_int' + n, intent), X('Check your squawk', 'p_sqk' + n, 'r_sqk' + n), X('Radio check', 'p_hail' + n, 'r_hail' + n)] }; }
  if (c && c.sq && c.sq.mode === 'silent') return { who: 'UNKNOWN SHIP', list: [X('Identify yourself', 'p_ident', 'r_ident')] };
  if (c && c.kind === 'W') { const k = c.obj === benayahu ? 'ben' : c.obj === yoav ? 'yoav' : 'yeh';
    return { who: c.name.toUpperCase(), list: [X('Request escort', 'p_esc_' + k, 'r_esc_' + k), X('Contact report', 'p_con_' + k, 'r_con_' + k)] }; }
  if (S.docked || insideBay(S.pos, 0)) return { who: 'SHILO CONTROL, FIGHTER BAY', list: [S.docked ? X('Request departure', 'p_lane', dockDepart) : X('Request docking', 'p_dock', dockClear), X('Radio check', 'p_radio', 'r_radio')] };   /* in the bay you always talk to Shilo, whatever ship you have tracked */
  return { who: 'SHILO CONTROL', list: [X('Radio check', 'p_radio', 'r_radio'), X('Request lane clearance', 'p_lane', 'r_lane'), X('Request approach', 'p_appr', 'r_appr'), S.docked ? X('Request departure', 'p_lane', dockDepart) : X('Request docking', 'p_dock', dockClear)] }; }
function openComm(v) { comm.open = v; comm.sel = 0; comm.idle = 0; commPanel.visible = v; if (v) { comm.opts = commOptions(); drawComm(); sound.cue('lock'); } }
function commNext() { comm.sel = (comm.sel + 1) % comm.opts.list.length; comm.idle = 0; drawComm(); }
function commSend(i) { const o = comm.opts.list[i]; if (!o) return; openComm(false);
  radioQ.length = 0; radioId(o.p); radioId(typeof o.r === 'function' ? o.r() : o.r);       // the reply follows after the usual radio pause
  if (o.p === 'p_ident' && target) target.vox = true; }                                // a voice reply identifies a dark ship on the traffic list
function updateComm(dt) { if (comm.open && (comm.idle += dt) > 9) openComm(false); }
function pickTarget(mode) { if (mode === 'gaze' && tutGazed()) { tutSkip(); return; } let best = null, bestA = mode === 'gaze' ? 7 * D2R : mode ? 4 * D2R : 16 * D2R; const ray = new THREE.Raycaster();
  let dir = new THREE.Vector3(); if (mode && mode !== 'gaze') { ray.setFromCamera(new THREE.Vector2(mode.x, mode.y), camera); dir.copy(ray.ray.direction); } else camera.getWorldDirection(dir);
  camera.getWorldPosition(_cv);
  // the traffic list: click a row, or look at it and press A in VR
  if (listPanel.visible) { if (mode === 'gaze' || !mode) ray.set(_cv, dir); const hit = ray.intersectObject(listPanel)[0];
    if (hit && hit.uv) { const h = listAt(hit.uv.x, hit.uv.y); if (h) { listAct(h, true); return; } } }   /* T, or A on a gamepad, only picks; a touch on the tracked row clears it */
  for (const c of CONTACTS) { if (!c.obj.visible) continue; worldPos(c.obj, _tv).sub(_cv); const d = _tv.length(); const ang = Math.max(0, _tv.angleTo(dir) - Math.atan(c.r / d)); if (ang < bestA) { bestA = ang; best = c; } }
  if (best) { target = best; sound.cue('lock'); say('Target: ' + known(best).name); lockCalls(); } else if (!mode || mode === 'gaze') { target = null; } }
// ----- radio: recorded voices, each from its own ship; captions only when asked for -----
const radioQ = [], heard = []; let radioCur = null, radioT = 0, radioGap = 0, capText = '', capWho = '';
function radioId(id) { const L = LINES[id]; if (L && radioQ.length < 12) radioQ.push({ id, voice: L.v, who: L.who, text: L.t }); }
// ambient exchanges keep the place alive: one every half minute or so, never the same one twice in a short while
let ambT = 20, ambLast = []; const callT = {};
function updateAmbient(dt) { if (TUT.on) return; ambT -= dt; if (ambT > 0 || radioQ.length || radioCur) return; ambT = 28 + srnd() * 30;
  const pool = AMBIENT.filter(x => !ambLast.includes(x[0])); const pick = pool[(srnd() * pool.length) | 0]; if (!pick) return;
  if (RUN_IDS.includes(pick[0])) { if (clockT - (LIFE.last[pick[0]] || -999) < 150 || !lifeRadio(pick[0])) return; LIFE.last[pick[0]] = clockT; }   // a call about shuttles goes out only with the shuttles it describes
  ambLast.push(pick[0]); if (ambLast.length > 12) ambLast.shift(); pick.forEach(radioId); }
// paint a capital ship with your radar and it answers
function lockCalls() { if (S.emcon || !target) return; const id = target.obj === yehoshua ? 'tYeh' : target.obj === benayahu ? 'tBen' : null;
  if (id && !(callT[id] > clockT)) { callT[id] = clockT + 90; radioId(id); } }
function updateRadio(dt) { if (radioCur) { radioT -= dt; if (radioT <= 0) { radioCur = null; radioGap = 1.2; sound.cue('squelchOff'); setCaption('', ''); } return; }
  if (radioGap > 0) { radioGap -= dt; return; }
  if (radioQ.length && sound.waiting(radioQ[0].id)) return;     // the first voices may still be decoding
  const n = radioQ.shift(); if (!n) return; radioCur = n; const dur = sound.play(n.id, n.voice); heard.push(n.id + (dur ? ' ' + dur.toFixed(1) + 's' : ' silent')); if (heard.length > 30) heard.shift(); radioT = dur ? dur + 0.2 : 2.2 + n.text.length / 15; sound.cue('squelchOn'); setCaption(n.who, n.text); }
function setCaption(who, text) { capWho = who; capText = text; const el = $('cap'); el.style.display = text && capsOn && !renderer.xr.isPresenting ? 'block' : 'none'; el.innerHTML = text ? `<b>${who}:</b> ${text}` : '';
  const g = capC.getContext('2d'); g.clearRect(0, 0, 1024, 160); if (text && capsOn) { g.fillStyle = 'rgba(4,8,12,0.82)'; g.fillRect(0, 0, 1024, 160); g.fillStyle = '#9cc8ff'; g.font = "600 30px Exo2, sans-serif"; g.fillText(who, 20, 40);
    g.fillStyle = '#e8edf2'; g.font = "28px Exo2, sans-serif"; wrap(g, text, 20, 82, 984, 34); } capT.needsUpdate = true; }
function wrap(g, t, x, y, w, lh) { const words = t.split(' '); let line = ''; for (const wd of words) { const tst = line ? line + ' ' + wd : wd; if (g.measureText(tst).width > w) { g.fillText(line, x, y); y += lh; line = wd; } else line = tst; } if (line) g.fillText(line, x, y); }
