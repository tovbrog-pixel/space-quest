// ===== CB: fixes from the CA flight of 17 Dec 2026 and from the in-game review of it =====
// ----- where you are, on every frame line, so the review can give frame rate by place (the CA review said the moon was never reached) -----
function placeNow() { if (S.dead) return 'down'; if (S.docked) return 'docked at ' + (S.dockAt === 'yeh' ? 'Yehoshua' : S.dockAt === 'rng' ? 'Gilgal' : S.dockAt === 'mzp' ? 'Mitzpe' : 'Shilo');
  if (MB.d < 15000) return 'over Mitzpe'; if ((ORB.moonD ?? 1e9) < 12000) return 'low over the moon'; if ((ORB.moonD ?? 1e9) < 60000) return 'near the moon';
  if (typeof RING !== 'undefined' && RING.n > 0 && Math.abs(RING.h) < RING.H + 500) return 'ring rocks'; const s = S.pos.distanceTo(BAY.c); if (s < 3000) return 'Shilo close'; if (s < 20000) return 'near Shilo';
  if (S.pos.distanceTo(YB.padS) < 15000) return 'near Yehoshua'; if (S.pos.distanceTo(RB.padS) < 8000) return 'Gilgal close'; if (typeof TAC !== 'undefined' && S.pos.distanceTo(TAC.C) < 45000) return 'tactical range'; return 'open space'; }
function placeStats() { const by = {}; let lowM = 1e9, lowB = 1e9;
  for (const l of LOG) { const m = /frames at (\d+) per s.*?(?:GPU ([\d.]+) ms.*?)?, place ([^,]+?)(?:, |$)/.exec(l); if (m) { const b = by[m[3]] = by[m[3]] || { f: [], g: [] }; b.f.push(+m[1]); if (m[2]) b.g.push(+m[2]); } }
  const med = a => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)], out = [' frame rate by place (5 s samples): ' + (Object.entries(by).map(([k, b]) => k + ' ' + med(b.f) + ' fps' + (b.g.length ? ', GPU ' + med(b.g).toFixed(1) + ' ms' : '') + ' (' + b.f.length + ')').join('; ') || 'none')];
  out.push(' moon: ' + (CBS.moonLow < 1e8 ? 'lowest ' + Math.round(CBS.moonLow) + ' m over the ground, ' + Math.round(CBS.moonS) + ' s within 60 km of it' : 'never within 60 km') + '; Mitzpe: ' + (CBS.baseNear < 1e8 ? 'nearest ' + Math.round(CBS.baseNear) + ' m, landings ' + LOG.filter(l => /MITZPE: landed/.test(l)).length : 'never within 60 km') +
    '; time compression: set ' + LOG.filter(l => /TIME: \d+x/.test(l)).length + ' times, refused ' + LOG.filter(l => /TIME: refused/.test(l)).length + ', dropped by the game ' + LOG.filter(l => /TIME: back to 1x/.test(l)).length + '; boost heat locks ' + LOG.filter(l => /BOOST: locked/.test(l)).length + '; terrain strikes ' + LOG.filter(l => /terrain strike/.test(l)).length + '; wingman flight plans ' + LOG.filter(l => /WINGMAN route: "/.test(l)).length);
  return out; }
const CBS = { moonLow: 1e9, moonS: 0, baseNear: 1e9 };
{ const f = updateRings; updateRings = function (dt) { guard('rings', f, dt); const d = ORB.moonD ?? 1e9; if (d < 60000 && !S.docked) { CBS.moonLow = Math.min(CBS.moonLow, d); CBS.moonS += dt; } if (MB.d < 60000) CBS.baseNear = Math.min(CBS.baseNear, MB.d); }; }
// ----- a save by hand waits for the review that is being written (CA: the hand save 19 s after the flight left the review out of the zip) -----
{ const f = noteReview; noteReview = function () { const p = f.apply(this, arguments); NOTES.revP = p; p.finally(() => { if (NOTES.revP === p) NOTES.revP = null; }); return p; }; }
{ const f = voiceSave; voiceSave = async function (why, final, manual) { if (NOTES.revP) { say('Claude is still writing the review. The log saves when it is done, 60 s at most.'); log('flight record: save (' + why + ') waits for the review'); try { await Promise.race([NOTES.revP, new Promise(r => setTimeout(r, 60000))]); } catch (e) {} }
    return f.call(this, why, final, manual); }; }
// ----- "track <any contact>" by sound; never sent to the radio (CA: "track see low", "track shield up", "track yoga", "track go go", "track moonbase") -----
const TRK_RE = /^(?:track|tracking|select|target|find|lock(?: on(?: to)?)?)\s+(?:the |on |to )?(.+)$/;
const TRK_ALIAS = [[/^(see low|sea low|she low|c low|shield up|shallow|steel|chilo|shy lo|shilo|shilo station|the station|station|home)$/, 'shilo station'], [/^(yoga|yo of|yo av|yo have|you of|joe av|joab|yo ab|yov|yoav)$/, 'yoav'],
  [/^(go go|gogo|gil go|gilgal|the range|range station|range control|range)$/, 'gilgal'], [/^(mitzpe|mitzpe base|the base|moon|the moon)$/, 'mitzpe base'], [/^(yehoshua|the battleship|battleship)$/, 'yehoshua'], [/^(two|shofar two|shofar 2|my wingman|wingman|wing man)$/, 'shofar 2']];
function trkKey(s) { return String(s).toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/ph/g, 'f').replace(/ck|q|c/g, 'k').replace(/z/g, 's').replace(/v/g, 'f').replace(/w/g, '').replace(/y/g, 'i').replace(/(?!^)[aeiou]/g, '').replace(/(.)\1+/g, '$1').replace(/ /g, ''); }
function trkDist(a, b) { const m = a.length, n = b.length, d = Array.from({ length: m + 1 }, (_, i) => [i]); for (let j = 1; j <= n; j++) d[0][j] = j; for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[m][n]; }
function trkFind(rest) { let r = rest.trim(); for (const [re, to] of TRK_ALIAS) if (re.test(r)) { r = to; break; }
  const ok = c => c.obj && c.obj.visible !== false && c.plan !== 'gate' && !(c.ent && (c.ent.dead || c.ent.gone)), L = CONTACTS.filter(ok), nm = c => known(c).name.toLowerCase().replace(/-/g, ' ');
  const num = r.replace(/\b(one|two|three|four|five|six|seven|eight|nine)\b/g, w => VC_NUM[w]).replace(/(\d) (\d)\b/g, '$1$2');
  let c = L.find(x => nm(x) === r || nm(x) === num) || L.find(x => nm(x).includes(num) || (num.length > 3 && num.includes(nm(x)))); if (c) return { c, how: 'by name' };
  const k = trkKey(num); if (k.length < 2) return null; let best = null, bd = 9;
  const dg = t => (t.match(/\d+/g) || []).join(''); for (const x of L) { if (dg(num) && dg(nm(x)) && dg(num) !== dg(nm(x))) continue;   /* Zevulun 72 is never Zevulun 71 */ const full = trkKey(nm(x)), first = trkKey(nm(x).split(' ')[0]); for (const kk of [full, first]) { if (!kk) continue; const d = trkDist(k, kk) / Math.max(k.length, kk.length); if (d < bd) { bd = d; best = x; } } }
  return best && bd <= 0.34 ? { c: best, how: 'by sound, ' + Math.round((1 - bd) * 100) + '% alike' } : null; }
const TRK_GRAMMAR = w => VG_ADJ.has(w) || VG_CON.has(w) || w in VG_SAME || w in VC_NUM || /^\d+$/.test(w) || /^(row|number|contact|target|it|that|one|ship|fighter|nearest)$/.test(w);
// ----- a remark with no "Claude" in it is kept as a design note in place of a call to Shilo (CA: his notes on the X button went to Shilo Control as unclear commands) -----
const NOTE_CUE = /\b(should|shouldn't|needs?|wish|would be (?:nice|good|better|cool)|looks?|seems?|feels?|lopsided|too (?:small|big|dark|bright|tight|fast|slow|loud|quiet|close|far|high|low)|not working|isn't working|doesn't work|does not work|not recognized|not recognised|broken|a bug|next build|more detail|i want|i'd like|we need|let's|design note|am i|working again|stopped working|not sure)\b/;
{ const f = vcRun; vcRun = function (alts, why) { const heard = alts && alts[0] ? String(alts[0]) : '', n = vcNorm(heard); if (!n || why === 'test') return f(alts, why);
    const tm = TRK_RE.exec(n);
    if (tm && !PW_ADDR.test(pwLight(heard)) && !tm[1].split(' ').every(TRK_GRAMMAR) && !pwCockpit(heard)) {   /* pwCockpit already knows "track so far to" as Shofar Two */ const r = trkFind(tm[1]);
      if (r) { log('VOICE CMD: "' + heard + '" -> track ' + r.c.name + ' (' + r.how + ')'); listSelect(r.c, true); sound.cue('vcok'); return { t: n, g: 'LIST', label: 'target ' + r.c.name, run() {} }; }
      log('VOICE TRACK: "' + heard + '" matched no contact on the list (kept in the cockpit, not sent to the radio)'); say('No contact sounds like ' + tm[1] + '. Say its name as the list shows it.'); sound.cue('vcmiss'); return { t: n, g: 'LIST', label: 'track: no such contact', refuse: true, run() {} }; }
    const addressed = NOTE_TO.test(heard.trim()) || AI_ADDR.test(n) || RNG_RE.test(n) || MZ_RE.test(n) || PW_ADDR.test(pwLight(heard)) || !!aiAddr(n, heard) || DOCK_RE.test(n);
    const talking = AI.conv && performance.now() - AI.conv.t < AI_CONV_S * 1000;
    if (!addressed && !talking && n.split(' ').length >= 6 && NOTE_CUE.test(heard.toLowerCase()) && !vcMatch(alts) && !(typeof pwCockpit === 'function' && pwCockpit(heard))) { CBS.noteN = (CBS.noteN || 0) + 1; log('VOICE CMD: "' + heard + '" -> kept as a design note (no command, no station named)'); noteSave(900 + CBS.noteN, heard, 'heard without "Claude"'); return { t: n, g: 'NOTE', label: 'design note', run() {} }; }
    return f(alts, why); }; }
if (Q.has('debug')) window.__cb = { trkFind, trkKey, placeNow, placeStats, CBS };
// ----- the range buoys take gun hits (CA: 258 shots at the radar buoy, "Am I hitting the target?"). They are armoured sensors: a hit sparks, rings and flashes the buoy, and is counted -----
const BUOYHIT = { n: 0, by: {}, said: false, t: -99 };
for (const b of RNG.buoys) b.flash = glow(0xfff2c0, 60, [0, 4, 0], b.o, 0);
{ const f = updateWar, _bh = new THREE.Vector3(); updateWar = function (dt) { guard('buoys', () => {   /* CJ: a fault here cannot skip the war update below */
    for (const b of RNG.buoys) if (b.flash.material.opacity > 0) b.flash.material.opacity = Math.max(0, b.flash.material.opacity - dt * 3);
    if (S.pos.distanceTo(RNG.buoys[0].p) < 60000) for (let i = bolts.length - 1; i >= 0; i--) { const s = bolts[i]; if (s.owner !== 'player') continue; const len = s.v.length() * dt; _bh.copy(s.v).normalize();
      for (const b of RNG.buoys) { const t = segHit(s.p, _bh, len, b.o.position, 12); if (t < 0) continue; const at = s.p.clone().addScaledVector(_bh, t); spark(at, 10, 30, 0xffe0a0, 0.5); sound.cue('hitOut'); b.flash.material.opacity = 1; bolts.splice(i, 1);
        BUOYHIT.n++; BUOYHIT.by[b.c.name] = (BUOYHIT.by[b.c.name] || 0) + 1; if (clockT - BUOYHIT.t > 8) { BUOYHIT.t = clockT; log('RANGE: gun hits on buoys ' + BUOYHIT.n + ' this flight (' + Object.entries(BUOYHIT.by).map(([k, v]) => k + ' ' + v).join(', ') + '), last from ' + Math.round(S.pos.distanceTo(b.o.position)) + ' m'); }
        if (!BUOYHIT.said) { BUOYHIT.said = true; say('Hit on the ' + b.c.name.toLowerCase() + '. Buoys are armoured: they flash and ring, and take no damage.'); } break; } }
    }); return guard('war', f, dt); }; }
