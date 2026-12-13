// ===== TACTICAL RANGE (build BR-T, 13 Dec 2026) =====
// Tov, 13 Dec: "all the friendly fighters and ships shoot them down fast. That's why I want a tactical training range far away from Shilo."
// Tov's rule: threats of all kinds (drones, manned craft, weapons, sensors) can be attacked only by him or his wingman, and they threaten only the two of them.
// The tactical box sits 40 km past the EW range setter (360 km from Shilo), out of reach of the range batteries, which also never engage a tactical
// craft (e.range). No fleet, no patrols. Shofar Two comes only when WINGMAN is on. Range Control calls the run and keeps score; it never fires.
// Four scenarios, run as training flights t1 to t4 from the TRAIN panel's TACTICAL row or the start page:
//   T1 Duel: one raider, 1v1 from 8 km, its pilot set by PILOTS.
//   T2 Linked pair: a pulsed and a Doppler raider sharing tracks on patrol 15 km out, unaware of you.
//   T3 Site strike: a radar sensor mast and a missile launcher 18 km out, two raiders flying cover. The launcher fires once the site has you.
//   T4 Waves: wave n brings n craft, attack drones and raiders mixed, until you break off or die.
// Damage is live by default; PRACTICE makes their hits inert. AGAIN re-runs the last scenario with the same start (same seed).
// Each run logs a TACTICAL RESULT line: time, kills (yours and Two's), shots and hits, damage taken, when you were first seen, missiles at you.
const TAC_LIST = [['t1', 'Tactical 1: Duel (one raider, 1v1)'], ['t2', 'Tactical 2: Linked pair (pulsed and Doppler raiders)'], ['t3', 'Tactical 3: Site strike (sensor, launcher, cover)'], ['t4', 'Tactical 4: Waves (until you break off)']];
Object.assign(EWT_GOAL, {
  t1: 'One Midianite raider comes at you from 8 km, radar on. A straight fight with live rounds. PILOTS sets how good he is.',
  t2: 'Two raiders on patrol 15 km ahead, one pulsed and one Doppler, sharing what they see. They do not know you are there. Get to gun range unseen, or fight it out once they find you.',
  t3: 'A Midianite radar mast and a missile launcher 18 km ahead, two raiders flying cover in front. Once any of them has you, the launcher fires every 18 seconds. Kill the mast and the launcher.',
  t4: 'Waves of attack drones and raiders, one more craft each wave. Range Control calls each wave and your tally. Break off with END TRAINING.' });
const TAC = { wing: false, practice: false, pil: 'mixed', last: null, seed: 1, again: false, run: null, wave: 0, nextWave: 0, mslT: 0, sites: null };
try { const s = JSON.parse(localStorage.getItem('shofarTac') || '{}'); Object.assign(TAC, { wing: !!s.wing, practice: !!s.practice, pil: s.pil || 'mixed' }); } catch (e) {}
const tacSave = () => { try { localStorage.setItem('shofarTac', JSON.stringify({ wing: TAC.wing, practice: TAC.practice, pil: TAC.pil })); } catch (e) {} };
const TAC_PIL = ['mixed', 'rookie', 'regular', 'veteran'], TAC_XP = { rookie: 0.2, regular: 0.5, veteran: 0.9 };
TAC.C = rngAt(40000, 0, 0);   /* 40 km past the range setter, along the line away from Shilo */
// a small seeded random source, so AGAIN gives the same start
let tacR = () => 0.5; const tacSeed = s => { let a = s >>> 0; tacR = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const tacXp = () => TAC.pil !== 'mixed' ? TAC_XP[TAC.pil] : (r => r < 0.4 ? 0.2 : r < 0.8 ? 0.5 : 0.9)(tacR());
const tacLive = () => !!(EWT.id && EWT.id[0] === 't');
{ const f = ewtName; ewtName = function (id) { const t = TAC_LIST.find(x => x[0] === id); return t ? t[1].split(' (')[0] : f(id); }; }
// ----- the craft -----
function tacRaider(name, pos, look, ewType, drone) { const e = ewtRaider(name, pos, look, drone ? { he: 'כטב"ם', cls: 'Midianite attack drone, 8 m', emit: 0.3, ewType: 'orev', sq: { mode: 'silent', code: '', call: name.toUpperCase(), type: 'Drone', fac: 'Midian' } } : { ewType }, { spd: drone ? 230 : 200 });
  e.range = true; e.tac = true; e.xp = drone ? 0.2 : tacXp();
  if (drone) { e.obj.scale.setScalar(0.68); e.r = 6; e.hlMax = e.hl = 200; e.shMax = e.sh = 110; e.tacDrone = true; }
  return e; }
// a fixed Midianite site: a radar mast with a dish, or a launcher with four tubes. Static, so it gets a plain entity, never a fighter brain.
function buildTacSite(kind) { const k = new Kit(); k.add('capDark', bbox(30, 8, 30, 2)); k.add('hazard', box(31, 1, 3), [0, 4.2, 14]);
  if (kind === 'radar') { k.add('capHull', cylZ(2.2, 2.2, 34, 10).rotateX(Math.PI / 2), [0, 20, 0]); k.add('ord', new THREE.CylinderGeometry(9, 1, 3, 22, 1, true), [0, 38, 0], [0.6, 0, 0]); }
  else for (const x of [-7, -2.4, 2.4, 7]) k.add('capHull', cylZ(1.6, 1.6, 14, 12), [x, 9, 0], [-0.6, 0, 0]);
  const g = k.build(true); glow(0xff4030, 14, [0, kind === 'radar' ? 42 : 14, 0], g, 0.9); return g; }
function tacSite(name, kind, pos, look) { const o = buildTacSite(kind); world.add(o); o.position.copy(pos); ewtAim(o, pos, look); o.updateMatrixWorld(true); EWT.objs.push(o);
  const radar = kind === 'radar', c = ewtContact(o, name, { he: radar ? 'מכ"ם' : 'משגר', cls: radar ? 'Midianite radar site, Zevach search radar' : 'Midianite missile launcher', kind: 'B', emit: radar ? 0.75 : 0, sweep: 3.4, r: 20, plan: 'mark', ewType: radar ? 'zevach' : undefined, dark: !radar,
    sq: { mode: 'silent', code: '', call: name.toUpperCase(), type: radar ? 'Radar site' : 'Launcher', fac: 'Midian' } });
  const e = addEnt(o, { fac: 'mid', kind: 'site', shMax: 500, hlMax: 2200, r: 18, contact: c, range: true, tac: true, dark: !radar, st: 'site' }); c.ent = e; EWT.ents.push(e); return e; }
// ----- staging each scenario -----
function tacStage(id, B, f, rt, up) { TAC.sites = null; TAC.wave = 0; TAC.nextWave = 0; TAC.mslT = 0;
  if (id === 't1') { const p = B.clone().addScaledVector(f, 8000).addScaledVector(rt, (tacR() - 0.5) * 3000).addScaledVector(up, (tacR() - 0.5) * 800); const e = tacRaider('Orev 1', p, B, 'orev'); e.st = 'attack'; e.tgt = PLAYER;
    say('Range Control: Tactical 1, duel. One raider inbound from 8 kilometres, ' + RXP.find(x => x[0] === e.xp)[1] + ' pilot. Live rounds' + (TAC.practice ? ', practice hits' : '') + '. Fight\'s on.'); }
  if (id === 't2') { const ctr = B.clone().addScaledVector(f, 15000).addScaledVector(rt, (tacR() - 0.5) * 4000);
    [[-1, 'Pulsed Orev', 'orevp'], [1, 'Doppler Orev', 'orev']].forEach(([s, n, ty], i) => { const P = ctr.clone().addScaledVector(rt, s * 1500).addScaledVector(up, s * 150); const e = tacRaider(n, P.clone().addScaledVector(f, 600), P, ty); e.loop = ewtRing(P, 700, f, rt); e.wp = i * 4; });
    say('Range Control: Tactical 2, linked pair. Two raiders on patrol about 15 kilometres ahead, one pulsed, one Doppler. They don\'t know you\'re there.'); }
  if (id === 't3') { const S0 = B.clone().addScaledVector(f, 18000).addScaledVector(rt, (tacR() - 0.5) * 3000);
    const r = tacSite('Radar mast', 'radar', S0, B), l = tacSite('Launcher', 'launcher', S0.clone().addScaledVector(rt, 1200).addScaledVector(f, 300), B); TAC.sites = { r, l, n: 0 };
    const cap = S0.clone().addScaledVector(f, -4000);
    [-1, 1].forEach((s, i) => { const P = cap.clone().addScaledVector(rt, s * 1200).addScaledVector(up, 200); const e = tacRaider('Orev ' + (i + 1), P.clone().addScaledVector(f, 1500), P, 'orev'); e.loop = ewtRing(P, 1500, f, rt); e.wp = i * 4; });
    say('Range Control: Tactical 3, site strike. Radar mast and missile launcher 18 kilometres ahead, two raiders on cover in front. Once they have you, the launcher fires.'); }
  if (id === 't4') { TAC.nextWave = 2; say('Range Control: Tactical 4, waves. First wave in a few seconds. Each wave brings one more. END TRAINING to break off.'); }
  log('TACTICAL: ' + ewtName(id) + ' staged, seed ' + TAC.seed + ', pilots ' + TAC.pil + ', damage ' + (TAC.practice ? 'practice' : 'live') + ', wingman ' + (TAC.wing ? 'on' : 'off') + ', ' + Math.round(B.length() / 1000) + ' km from Shilo'); }
function tacWave() { const n = ++TAC.wave, f = new THREE.Vector3(0, 0, -1).applyQuaternion(S.q).setY(0).normalize(), up = new THREE.Vector3(0, 1, 0), rt = new THREE.Vector3().crossVectors(f, up).normalize();
  const brg = (tacR() - 0.5) * 120 * D2R, dir = f.clone().applyAxisAngle(up, brg), ctr = S.pos.clone().addScaledVector(dir, 9000 + tacR() * 3000); let dr = 0, rd = 0;
  for (let i = 0; i < n; i++) { const drone = i % 2 === 0, P = ctr.clone().addScaledVector(rt, (i - (n - 1) / 2) * 700).addScaledVector(up, (tacR() - 0.5) * 600);
    const e = tacRaider((drone ? 'Drone ' : 'Orev ') + n + '-' + (i + 1), P, S.pos, tacR() < 0.5 ? 'orev' : 'orevp', drone); e.st = 'attack'; e.tgt = PLAYER; drone ? dr++ : rd++; }
  const clock = Math.round(((brg / D2R) + 360) % 360 / 30) || 12;
  say('Range Control: wave ' + n + ', ' + [dr && dr + (dr > 1 ? ' drones' : ' drone'), rd && rd + (rd > 1 ? ' raiders' : ' raider')].filter(Boolean).join(' and ') + ', ' + (clock === 12 ? 'dead ahead' : 'your ' + (12 - clock || 12) + ' o\'clock') + ', ' + (ctr.distanceTo(S.pos) / 1000).toFixed(0) + ' kilometres');
  log('TACTICAL: wave ' + n + ' of ' + dr + ' drones and ' + rd + ' raiders at ' + Math.round(ctr.distanceTo(S.pos)) + ' m'); }
// ----- the run's tally -----
function tacRunStart(id) { TAC.run = { id, t0: clockT, shots0: S.shots || 0, kills: 0, wingKills: 0, hits: 0, dmg: 0, inert: 0, seenT: null, seenHow: null, msl: 0, done: false, reported: false }; }
function tacReport(why) { const R = TAC.run; if (!R || R.reported) return; R.reported = true; const t = clockT - R.t0, shots = (S.shots || 0) - R.shots0;
  const line = 'TACTICAL RESULT ' + ewtName(R.id) + ' (' + why + '): ' + t.toFixed(0) + ' s, kills ' + R.kills + (TAC.wing ? ' (Two ' + R.wingKills + ')' : '') + (R.id === 't4' ? ', reached wave ' + TAC.wave : '') + ', shots ' + shots + ', hits ' + R.hits + ', damage taken ' + Math.round(R.dmg) + (TAC.practice ? ' (practice, ' + R.inert + ' inert hits)' : '') + ', first seen ' + (R.seenT == null ? 'never' : 'at ' + R.seenT.toFixed(0) + ' s via ' + R.seenHow) + (R.id === 't3' ? ', missiles at you ' + R.msl : '') + ', pilots ' + TAC.pil + ', seed ' + TAC.seed;
  log(line); ewNote('tac-' + R.id); return line; }
// ----- each frame -----
const _tca = new THREE.Vector3();
function tacUpdate(dt) { if (paused || !tacLive()) return; const R = TAC.run; if (!R) return;
  if (EWT.spotted && R.seenT == null) { R.seenT = EWT.t; R.seenHow = EWT.spotted; }
  // they threaten only you and your wingman
  for (const e of EWT.ents) if (!e.dead && !e.gone && e.kind === 'fighter' && e.tgt && !e.tgt.isPlayer && !(e.tgt.pw)) { e.tgt = S.dead ? null : PLAYER; }
  // the launcher: once the site (or its cover, over their link) has you, a missile every 18 s inside 14 km
  const L = TAC.sites && TAC.sites.l; if (L && !L.dead && !S.dead) { const k = ewKnows(L), d = L.obj.position.distanceTo(S.pos);
    if (k && k !== true && k !== 'HEARD' && d < 14000 && EWT.t > TAC.mslT) { TAC.mslT = EWT.t + 18; const p = L.obj.position.clone().add(new THREE.Vector3(0, 16, 0));
      launch('smsl', p, S.pos.clone().sub(p).normalize(), new THREE.Vector3(), PLAYER, L); R.msl++; say('Missile launch from the site, ' + (d / 1000).toFixed(1) + ' kilometres'); log('TACTICAL: launcher fired missile ' + R.msl + ' at ' + Math.round(d) + ' m (' + k + ')'); } }
  // waves
  if (R.id === 't4' && TAC.nextWave && EWT.t > TAC.nextWave && !S.dead) { TAC.nextWave = 0; tacWave(); }
  const left = EWT.ents.filter(e => !e.dead && !e.gone).length;
  if (R.id === 't4') { if (!left && !TAC.nextWave && TAC.wave) { say('Range Control: wave ' + TAC.wave + ' down. Your tally ' + R.kills + (TAC.wing ? ', Two ' + R.wingKills : '') + '. Next wave in six seconds.'); log('TACTICAL: wave ' + TAC.wave + ' cleared at ' + EWT.t.toFixed(0) + ' s'); TAC.nextWave = EWT.t + 6; } return; }
  if (!left && !R.done) { R.done = true; const t = clockT - R.t0; say('Range Control: all targets down in ' + Math.round(t) + ' seconds. ' + (R.seenT == null ? 'They never saw you. ' : '') + 'AGAIN on the TRAIN panel flies it again.'); tacReport('all targets down'); } }
{ const f = updateWar; updateWar = function (dt) { f(dt); tacUpdate(dt); }; }
// kills, hits and damage for the tally
{ const f = kill; kill = function (e, by) { const r = f.apply(this, arguments); if (tacLive() && TAC.run && e.tac && EWT.ents.includes(e)) { if (by === 'player') TAC.run.kills++; else TAC.run.wingKills++; log('TACTICAL: ' + e.contact.name + ' destroyed by ' + (by === 'player' ? 'you' : 'Shofar Two') + ' at ' + EWT.t.toFixed(0) + ' s'); } return r; }; }
{ const f = hurt; hurt = function (e, dmg, by, at) {
    if (e === PLAYER) { if (tacLive()) playerHurt(dmg, at || S.pos.clone()); return; }   /* a missile on you: hurt() has no player branch, so tactical missiles land through playerHurt */
    if (tacLive() && e.tac && by === 'player' && TAC.run && !e.dead) TAC.run.hits++;
    if (tacLive() && TAC.practice && typeof PW !== 'undefined' && e === PW.e && by === 'ai') return;   /* practice: Two's hits are inert too */
    return f.apply(this, arguments); }; }
{ const f = playerHurt; playerHurt = function (dmg, at) { if (tacLive() && TAC.run && !S.dead) { TAC.run.dmg += dmg; if (TAC.practice && !RNG.crashing) { TAC.run.inert++; S.hurtT = clockT; if (TAC.run.inert === 1 || TAC.run.inert % 10 === 0) log('TACTICAL: practice hit ' + TAC.run.inert + ' (' + Math.round(dmg) + ' would have landed)'); return; } } return f.apply(this, arguments); }; }
// ----- start, end and the wingman -----
const pwHome = why => { if (typeof PW === 'undefined' || !pwUp()) return; const e = PW.e; e.obj.visible = false; e.gone = true; e.down = true; const i = CONTACTS.indexOf(e.contact); if (i >= 0) CONTACTS.splice(i, 1); if (target === e.contact) target = null; log('WINGMAN: Shofar Two ' + why); };
{ const f = ewtStart; ewtStart = function (id) { if (!id || id[0] !== 't') return f.apply(this, arguments);
    if (!TAC.again) TAC.seed = (Math.random() * 1e9) >>> 0; TAC.again = false; tacSeed(TAC.seed); TAC.last = id;
    const r = f.apply(this, arguments); const up = new THREE.Vector3(0, 1, 0), F = RNG.F.clone(), rt = new THREE.Vector3().crossVectors(F, up).normalize(), B = TAC.C.clone();
    Object.assign(EWT, { base: B, f: F, rt }); S.pos.copy(B); S.q.setFromRotationMatrix(new THREE.Matrix4().lookAt(B, B.clone().add(F), up)); S.thr = 0.45; S.spd = S.thr * 260; S.vel.set(0, 0, -1).applyQuaternion(S.q).multiplyScalar(S.spd);
    tacRunStart(id); tacStage(id, B, F, rt, up);
    if (typeof PW !== 'undefined') { if (TAC.wing) { pwHome('reset for the range'); pwSpawn('follow'); say('Shofar Two, on your wing'); } else pwHome('stays at Shilo (wingman off on the range)'); }
    return r; }; }
{ const f = ewtEnd; ewtEnd = function (why) { if (tacLive()) tacReport(why); return f.apply(this, arguments); }; }
{ const f = reset; reset = function () { const r = f.apply(this, arguments); if (typeof PW !== 'undefined' && pwUp() && PW.e.obj.position.distanceTo(S.pos) > 30000) pwHome('recovered at Shilo with you'); return r; }; }
// ----- the TRAIN panel: a TACTICAL row and its settings. The list is redrawn here; the brief card (12_xtrain_brief.js) still draws over it. -----
const TRN_T = (() => { const B = [], bw = 205;
  EWT_LIST.filter(x => x[0]).forEach(([id, n], i) => B.push([id, 20 + i * 217, 108, bw, 76, n.split(':')[0], n.split(': ')[1].split(' (')[0]]));
  RNG_LIST.forEach(([id, n], i) => B.push([id, 20 + (i % 4) * 217, 226 + Math.floor(i / 4) * 86, bw, 76, 'RANGE ' + id.slice(1), n.split(': ')[1].split(' (')[0]]));
  TAC_LIST.forEach(([id, n], i) => B.push([id, 20 + i * 217, 438, bw, 76, 'TACTICAL ' + id.slice(1), n.split(': ')[1].split(' (')[0]]));
  B.push(['twing', 20, 524, bw, 64, '', ''], ['tdmg', 237, 524, bw, 64, '', ''], ['tpil', 454, 524, bw, 64, '', ''], ['tagain', 671, 524, bw, 64, 'AGAIN', '']);
  B.push(['ins', 20, 598, 280, 64, 'INSTRUCTOR', ''], ['end', 312, 598, 280, 64, 'END TRAINING', 'BACK TO SHILO'], ['close', 604, 598, 276, 64, 'CLOSE', '']); return B; })();
const tacLabel = k => k === 'twing' ? 'WINGMAN ' + (TAC.wing ? 'ON' : 'OFF') : k === 'tdmg' ? (TAC.practice ? 'PRACTICE' : 'LIVE DAMAGE') : k === 'tpil' ? 'PILOTS ' + TAC.pil.toUpperCase() : k === 'ins' ? 'INSTRUCTOR ' + (INS.on ? 'ON' : 'OFF') : null;
const TAC_FOOT = { twing: 'Shofar Two flies the tactical range with you when this is on. Off, you go alone.', tdmg: 'LIVE: their rounds and missiles hurt. PRACTICE: their hits are logged and do no damage, to you or to Two.',
  tpil: 'Raider pilots: MIXED is 40% rookie, 40% regular, 20% veteran. Or pick one level for every raider. Drones always fly like rookies.', tagain: 'Fly the last tactical scenario again with the same start.' };
{ const fb = trnDraw; trnDraw = function () { if (TRN.brief) { fb(); if (TRN.brief[0] === 't') { const g = trnG; g.clearRect(6, 518, 880, 60); g.fillStyle = 'rgba(4,10,16,0.95)'; g.fillRect(6, 518, 880, 60); g.fillStyle = '#8fa2b4'; g.font = '500 20px Exo2, sans-serif'; g.textAlign = 'left';
        g.fillText('Tactical range, 360 km out. ' + (TAC.practice ? 'PRACTICE hits.' : 'LIVE damage.') + ' Wingman ' + (TAC.wing ? 'on.' : 'off.') + ' Pilots ' + TAC.pil + '.', 22, 540); g.fillText('Range Control calls the run. AGAIN on the list flies it again.', 22, 568); trnT.needsUpdate = true; } return; }
    const hv = Object.values(PT.hover), hk = (hv.find(k => k && k.startsWith('trn:')) || '').slice(4) || null; TRN.hov = hk;
    const key = 'T' + hk + '|' + EWT.id + '|' + INS.on + '|' + TRN.open + '|' + TAC.wing + TAC.practice + TAC.pil + TAC.last; if (key === TRN.key) return; TRN.key = key;
    const g = trnG; g.clearRect(0, 0, 900, 900); g.fillStyle = 'rgba(4,10,16,0.93)'; g.fillRect(0, 0, 900, 900); g.strokeStyle = '#6fc8ff'; g.lineWidth = 4; g.strokeRect(2, 2, 896, 896);
    g.textAlign = 'left'; g.fillStyle = '#ffb347'; g.font = '700 40px Oxanium, sans-serif'; g.fillText('TRAINING', 22, 52);
    g.fillStyle = '#8fa2b4'; g.font = '600 22px Exo2, sans-serif'; g.fillText(EWT.id ? 'Flying: ' + ewtName(EWT.id) : 'Pick a flight to read its brief.', 250, 48);
    g.fillStyle = '#cfe6f5'; g.font = '700 22px Oxanium, sans-serif'; g.fillText('EW TRAINING, NEAR SHILO', 22, 98); g.fillText('EW RANGE, 320 KM OUT', 22, 216); g.fillText('TACTICAL RANGE, 360 KM OUT: NO FRIENDLIES', 22, 428);
    for (const [k, x, y, w, h, lab0, sub] of TRN_T) { const hot = hk === k, cur = EWT.id === k, tog = k === 'ins' ? INS.on : k === 'twing' ? TAC.wing : k === 'tdmg' ? TAC.practice : k === 'tpil' ? TAC.pil !== 'mixed' : false, on = cur || tog, lab = tacLabel(k) || lab0;
      const dim = k === 'tagain' && !TAC.last; g.globalAlpha = dim ? 0.4 : 1;
      g.fillStyle = on ? (cur ? 'rgba(255,179,71,0.3)' : 'rgba(95,224,138,0.22)') : 'rgba(14,26,36,0.95)'; g.fillRect(x, y, w, h); g.strokeStyle = hot ? '#ffffff' : on ? (cur ? '#ffb347' : '#5fe08a') : k === 'end' ? '#ff8a7a' : k[0] === 't' && k.length > 2 ? '#c9a2ff' : '#6fc8ff'; g.lineWidth = hot ? 6 : 3; g.strokeRect(x, y, w, h);
      const s2 = k === 'tagain' ? (TAC.last ? ewtName(TAC.last).replace('Tactical', 'T') : 'nothing flown yet') : sub;
      g.textAlign = 'center'; g.fillStyle = on ? (cur ? '#ffb347' : '#9fe0a0') : '#e3eef6'; g.font = '700 ' + (lab.length > 13 ? 23 : 27) + 'px Oxanium, sans-serif'; g.fillText(lab, x + w / 2, y + (s2 ? 34 : 42));
      if (s2) { g.font = '600 18px Exo2, sans-serif'; g.fillStyle = '#8fa2b4'; let t = s2; while (g.measureText(t).width > w - 16 && t.length > 4) t = t.slice(0, -2); g.fillText(t === s2 ? t : t + '...', x + w / 2, y + 58); } g.globalAlpha = 1; }
    const gid = hk && (EWT_GOAL[hk] || TAC_FOOT[hk]) ? hk : EWT.id && EWT_GOAL[EWT.id] ? EWT.id : null; g.textAlign = 'left';
    if (gid) { g.fillStyle = '#ffb347'; g.font = '700 24px Oxanium, sans-serif'; g.fillText(TAC_FOOT[gid] ? (tacLabel(gid) || 'AGAIN') : ewtName(gid).toUpperCase(), 22, 702); g.fillStyle = '#cfe6f5'; g.font = '500 23px Exo2, sans-serif';
      const words = (TAC_FOOT[gid] || EWT_GOAL[gid]).split(' '), lines = ['']; for (const w of words) { const t = (lines[lines.length - 1] + ' ' + w).trim(); if (g.measureText(t).width > 850) lines.push(w); else lines[lines.length - 1] = t; }
      lines.slice(0, 6).forEach((l, i) => g.fillText(l, 22, 736 + i * 29)); }
    else { g.fillStyle = '#8fa2b4'; g.font = '500 23px Exo2, sans-serif'; g.fillText('Point at a flight to read what it is about.', 22, 716); g.fillText('TRAIN on the dash strip under the scope puts this away.', 22, 746); }
    trnT.needsUpdate = true; }; }
{ const f = trnAct; trnAct = function (k) {
    if (k === 'twing') { TAC.wing = !TAC.wing; tacSave(); say('Range wingman ' + (TAC.wing ? 'on' : 'off')); log('TACTICAL: wingman ' + (TAC.wing ? 'on' : 'off')); TRN.key = ''; trnDraw(); return; }
    if (k === 'tdmg') { TAC.practice = !TAC.practice; tacSave(); say(TAC.practice ? 'Practice: their hits are inert' : 'Live damage'); log('TACTICAL: damage ' + (TAC.practice ? 'practice' : 'live')); TRN.key = ''; trnDraw(); return; }
    if (k === 'tpil') { TAC.pil = TAC_PIL[(TAC_PIL.indexOf(TAC.pil) + 1) % 4]; tacSave(); say('Raider pilots ' + TAC.pil); log('TACTICAL: pilots ' + TAC.pil); TRN.key = ''; trnDraw(); return; }
    if (k === 'tagain') { if (!TAC.last) { say('No tactical run to repeat yet'); return; } trnToggle(false); TAC.again = true; log('TACTICAL: again, ' + TAC.last + ' seed ' + TAC.seed); ewtStart(TAC.last); return; }
    return f(k); }; }
{ const f = ptWhat; ptWhat = function (hit) { if (hit.object === trnPanel && !TRN.brief) { const u = hit.uv; if (!u) return null; const x = u.x * 900, y = (1 - u.y) * 900, b = TRN_T.find(([, bx, by, w, h]) => x >= bx && x < bx + w && y >= by && y < by + h);
      return b ? { key: 'trn:' + b[0], enter: trnDraw, act: () => trnAct(b[0]) } : { key: 'trn:', enter: trnDraw, act: () => {} }; }
    return f(hit); }; }
// the brief cards for the tactical scenarios (map in km from your start: x right, y ahead)
Object.assign(BRIEF, {
  t1: { items: [{ k: 'raider', x: 0, y: 8, n: 'Orev 1', radar: 'doppler' }], threats: ['One Midianite raider, radar on, inbound from 8 km (up to 1.5 km either side)', 'Pilot level from PILOTS; LIVE rounds unless PRACTICE'],
    obj: 'Kill the raider.', pass: 'Raider down. Range Control calls your time; the log holds shots, hits and damage taken.', tip: 'He turns at most 60 degrees a second, less when fast. Make him overshoot, then take the shot.' },
  t2: { items: [{ k: 'raider', x: -1.5, y: 15, n: 'Pulsed Orev', radar: 'pulse', loop: 0.7 }, { k: 'raider', x: 1.5, y: 15, n: 'Doppler Orev', radar: 'doppler', loop: 0.7 }],
    threats: ['Two raiders on patrol loops 15 km ahead, 3 km apart', 'Linked: one sees you, both have you'], obj: 'Kill both. Best: first shot before they see you.', pass: 'Both down. The log says when they first saw you, and how.',
    tip: 'Radar off and throttle low on the way in. Nose on the pulsed one; the Doppler one is blind under 25 m/s closing speed.' },
  t3: { items: [{ k: 'jam', x: 0, y: 18, n: 'Radar mast', radar: 'pulse' }, { k: 'plat', x: 1.2, y: 18.3, n: 'Launcher' }, { k: 'raider', x: -1.2, y: 14, n: 'Orev 1', loop: 1.5 }, { k: 'raider', x: 1.2, y: 14, n: 'Orev 2', loop: 1.5 }],
    threats: ['A radar mast (Zevach search radar) and a missile launcher 18 km ahead', 'Two raiders on cover 4 km in front of them', 'Once any of them has you, a missile every 18 s inside 14 km'],
    obj: 'Destroy the mast and the launcher.', pass: 'Both sites down. Raiders optional.', tip: 'Jam M against the missiles. Kill the mast first and the cover loses its long eyes.' },
  t4: { items: [{ k: 'raider', x: 0, y: 10, n: 'Wave 1' }], threats: ['Wave n brings n craft: attack drones and raiders, mixed', 'Each wave starts 9 to 12 km out, within 60 degrees of your nose'],
    obj: 'Last as many waves as you can.', pass: 'Range Control calls each wave cleared and your tally.', tip: 'Drones are small and weak but fast. Keep energy and keep moving; END TRAINING breaks off.' } });
// ----- start page: a TACTICAL row under the range row, with its settings -----
{ const row = document.createElement('div'); row.style.cssText = 'margin-top:10px'; row.innerHTML = '<div style="font:600 14px Inter,sans-serif;margin-bottom:6px;color:#c9a2ff">Tactical range, 360 km out: live enemies, no friendlies (you start on station)</div><div id="tacbtns" style="display:flex;flex-wrap:wrap;gap:6px"></div><div id="tacset" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:6px"></div>';
  $('ewtdesc').parentNode.insertBefore(row, $('ewtdesc'));
  for (const [v, n] of TAC_LIST) { const b = document.createElement('button'); b.dataset.ewt = v; b.textContent = 'Tactical ' + v.slice(1); b.title = n; b.onclick = () => ewtPick(v); $('tacbtns').appendChild(b); }
  const sb = (k, fn) => { const b = document.createElement('button'); b.id = 'tac_' + k; const draw = () => { b.textContent = tacLabel(k).replace('LIVE DAMAGE', 'Damage: live').replace('PRACTICE', 'Damage: practice').replace(/^WINGMAN/, 'Wingman:').replace(/^PILOTS/, 'Pilots:'); };
    b.onclick = () => { fn(); tacSave(); draw(); }; draw(); $('tacset').appendChild(b); };
  sb('twing', () => { TAC.wing = !TAC.wing; }); sb('tdmg', () => { TAC.practice = !TAC.practice; }); sb('tpil', () => { TAC.pil = TAC_PIL[(TAC_PIL.indexOf(TAC.pil) + 1) % 4]; }); }
{ const f = ewtPickShow; ewtPickShow = function (v) { f(v); if (v && v[0] === 't') $('ewtdesc').innerHTML = '<b>' + ewtName(v) + '.</b> ' + EWT_GOAL[v] + '<br>It is set up now: press Fly or Enter VR. In the headset, TRAIN on the dash strip has a TACTICAL row and AGAIN to fly it again.'; }; }
if (Q.has('debug')) window.__tac = { TAC, start: id => ewtStart(id), again: () => trnAct('tagain'), act: k => trnAct(k), wave: () => tacWave(), report: () => tacReport('test'),
  state: () => ({ id: EWT.id, t: EWT.t, d: Math.round(S.pos.distanceTo(RNG.C)), shilo: Math.round(S.pos.length()), ents: EWT.ents.map(e => [e.contact.name, e.kind, e.dead, Math.round(e.obj.position.distanceTo(S.pos)), e.xp, e.tgt && e.tgt.isPlayer ? 'P' : e.tgt ? 'x' : '-']), run: TAC.run, wave: TAC.wave }) };
