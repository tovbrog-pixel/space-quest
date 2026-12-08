// ---------- EW training flights, picked on the start page (build AK, 8 Dec 2026) ----------
// Each flight is staged 24 km out from Shilo on the side away from Gilad, beyond the fleet's guns and the Kinor patrol, and holds off the normal raids while it runs.
// EW 1, Stay dark: two radar-silent raiders patrol across your path to a waypoint 11 km out. They find you only by your heat, your gun flashes
//   or your emissions. Reach the waypoint unseen. Every sighting names its cause.
// EW 2, Jam the lock: two raiders come at you with radars on. Watch S turn to T as they close, spot-jam T to hold their lock off,
//   and see them burn through inside a kilometre. A training missile follows at 35 s: jam the seeker band and it loses you.
// EW 3, Link jammed: a Midianite link jammer with two escorts. Eight seconds in it comes on the air: your linked tracks freeze, age and drop,
//   and its strobe shows U. Your radar brings the picture back at the cost of being heard. Kill the jammer to capture its intel and restore the link.
// Training raiders that pick you up by any means come for you; normal raiders still only pick targets inside their usual reach.
const EWT_LIST = [['', 'None: normal flight'], ['ew1', 'EW 1: Stay dark (signature)'], ['ew2', 'EW 2: Jam the lock (jammer, burn-through)'], ['ew3', 'EW 3: Link jammed (data link, intel)']];
const EWT = { id: null, pending: '', ents: [], cts: [], objs: [], t: 0, spotted: null, done: false, msl: null, mslT: 0, jam: null, wp: null, base: null, f: null, stale: false };
const _ewtA = new THREE.Vector3(), _ewtB = new THREE.Vector3(), _ewtM = new THREE.Matrix4(), _ewtU = new THREE.Vector3(0, 1, 0);
// point an object's nose (-z) from p toward q, in world-group coordinates (Object3D.lookAt would mix in the world group's shift)
function ewtAim(o, p, q) { o.quaternion.setFromRotationMatrix(_ewtM.lookAt(p, q, _ewtU)); }
{ const lb = document.createElement('label'); lb.htmlFor = 'ewtsel'; lb.style.cssText = 'display:block;margin-top:8px';
  lb.innerHTML = 'EW training flight <select id="ewtsel">' + EWT_LIST.map(([v, n]) => `<option value="${v}">${n}</option>`).join('') + '</select>';
  $('start').parentNode.parentNode.appendChild(lb); $('ewtsel').onchange = e => { EWT.pending = e.target.value; log('EW training flight picked: ' + (EWT.pending || 'none')); }; }
function ewtName(id) { return (EWT_LIST.find(x => x[0] === id) || ['', ''])[1].split(' (')[0]; }
function ewtContact(o, name, opt) { const c = Object.assign({ name, he: 'עורב', cls: 'Midianite raider, 12 m', obj: o, kind: 'F', emit: 0.35, sweep: 1.8 + EWT.cts.length * 0.3, r: 7, plan: 'fighter', sq: { mode: 'silent', code: '', call: name.toUpperCase(), type: 'Raider', fac: 'Midian' } }, opt); CONTACTS.push(c); EWT.cts.push(c); return c; }
function ewtRaider(name, pos, look, opt = {}, eopt = {}) { const o = buildOrev(); world.add(o); o.position.copy(pos); ewtAim(o, pos, look); o.updateMatrixWorld(true); EWT.objs.push(o);
  const c = ewtContact(o, name, opt), e = makeFighter(o, 'mid', Object.assign({ contact: c, spd: 200, st: 'patrol' }, eopt)); c.ent = e; e.vel.set(0, 0, -1).applyQuaternion(o.quaternion).multiplyScalar(e.spd); EWT.ents.push(e); return e; }
function ewtRing(ctr, r, f, rt) { return [...Array(8)].map((_, k) => { const a = k * Math.PI / 4; return ctr.clone().addScaledVector(f, Math.cos(a) * r).addScaledVector(rt, Math.sin(a) * r); }); }
function ewtEnd(why) { if (!EWT.id) return; for (const e of EWT.ents) { const i = ENTS.indexOf(e); if (i >= 0) ENTS.splice(i, 1); }
  for (const c of EWT.cts) { const i = CONTACTS.indexOf(c); if (i >= 0) CONTACTS.splice(i, 1); if (target === c) target = null; } for (const o of EWT.objs) world.remove(o);
  for (let i = homers.length - 1; i >= 0; i--) if (homers[i] === EWT.msl) { const h = homers[i]; h.mesh.visible = false; world.remove(h.mesh); homerPool[h.kind].push(h.mesh); homers.splice(i, 1); }
  log('EW training: ' + ewtName(EWT.id) + ' ended (' + why + ')'); EWT.id = null; EWT.ents = []; EWT.cts = []; EWT.objs = []; EWT.msl = null; EW.jammers = []; raid.next = Math.max(60, Math.min(raid.next, 150)); }
function ewtStart(id) { if (EWT.id) ewtEnd('restart'); if (!id) return; EWT.busy = true; reset(); EWT.busy = false;
  const f = toPlanet.clone().negate().setY(0).normalize(), up = new THREE.Vector3(0, 1, 0), rt = new THREE.Vector3().crossVectors(f, up).normalize(), B = f.clone().multiplyScalar(24000).add(new THREE.Vector3(0, 1500, 0));
  Object.assign(EWT, { id, t: 0, spotted: null, done: false, msl: null, mslT: 35, jam: null, wp: null, base: B, f, rt, stale: false, ents: [], cts: [], objs: [] });
  S.pos.copy(B); S.q.setFromRotationMatrix(new THREE.Matrix4().lookAt(B, B.clone().add(f), up)); S.thr = id === 'ew1' ? 0.3 : 0.45; S.spd = S.thr * 260; S.vel.set(0, 0, -1).applyQuaternion(S.q).multiplyScalar(S.spd);
  S.emcon = true; S.jam = false; EW.mode = 'spot'; EW.band = 'T'; EW.ir = 0.25; EW.jammers = []; raid.next = Math.max(raid.next, 1200); target = null;
  if (id === 'ew1') { const wpP = B.clone().addScaledVector(f, 11000), o = new THREE.Group(); o.position.copy(wpP); glow(0x5fe08a, 260, [0, 0, 0], o, 0.9); world.add(o); EWT.objs.push(o);
    EWT.wp = ewtContact(o, 'Waypoint', { he: '', cls: 'Training waypoint', kind: undefined, emit: 0, r: 60, plan: 'mark', sq: { code: '0001', call: 'WAYPOINT', type: 'Training mark', fac: 'Israelite' } }); target = EWT.wp;
    [-1, 1].forEach((s, i) => { const ctr = B.clone().addScaledVector(f, 6000).addScaledVector(rt, s * 3600).addScaledVector(up, 100 * s); const e = ewtRaider('Orev ' + (i + 1), ctr.clone().addScaledVector(f, 500), ctr, { dark: true, emit: 0 }, { spd: 170 }); e.loop = ewtRing(ctr, 500, f, rt); e.wp = 0; });
    say('EW 1, Stay dark. Two radar-silent raiders patrol across your path. Reach the waypoint unseen: radar and jammer off, throttle low, no boost, no guns.'); }
  if (id === 'ew2') { [-1, 1].forEach((s, i) => { const p = B.clone().addScaledVector(f, 9000).addScaledVector(rt, s * 800).addScaledVector(up, 150 * i); const e = ewtRaider('Orev ' + (i + 1), p, B, {}, { spd: 220, st: 'attack' }); e.tgt = PLAYER; });
    say('EW 2, Jam the lock. Two raiders ahead with radars on. Watch S turn to T, then touch the T strobe or press 2 to spot-jam it. A training missile follows at 35 seconds: jam M.'); }
  if (id === 'ew3') { const J = B.clone().addScaledVector(f, 14000).addScaledVector(up, 300), o = buildOrev(); world.add(o); o.position.copy(J).addScaledVector(rt, 900); ewtAim(o, o.position, J); o.updateMatrixWorld(true); EWT.objs.push(o);
    const c = ewtContact(o, 'Midianite jammer', { cls: 'Midianite EW craft, 12 m', emit: 0.6, sweep: 1.1, ewType: 'mjam', ewJammer: true, jamOn: false, sq: { mode: 'silent', code: '', call: 'JAMMER', type: 'EW craft', fac: 'Midian' } });
    const e = makeFighter(o, 'mid', { contact: c, drone: true, st: 'drone', spd: 160 }); c.ent = e; EWT.ents.push(e); EWT.jam = { c, e, ctr: J, a: 0 }; EW.jammers.push(EWT.jam);
    [-1, 1].forEach((s, i) => { const ctr = J.clone().addScaledVector(rt, s * 1200); const x = ewtRaider('Orev ' + (i + 1), ctr.clone().addScaledVector(f, -1800), J); x.loop = ewtRing(ctr, 1800, f, rt); x.wp = i * 4; });
    say('EW 3, Link jammed. A Midianite jammer and two escorts 14 km ahead. Watch your linked tracks when it comes on the air. Kill the jammer to restore the link.'); }
  log('EW training: ' + ewtName(id) + ' started'); ewNote('start-' + id); }
// ----- each frame while a training flight runs -----
const EWT_WHY = { RDR: 'its radar', IR: 'your engine heat', EO: 'your gun or missile flash', HEARD: 'your radar or jammer emissions', CUE: "its wingman's data link", HIT: 'your fire' };
function ewtUpdate(dt) { if (EWT.pending !== null && EWT.pending !== undefined && EWT.pending !== '__done') { const id = EWT.pending; EWT.pending = '__done'; if (id) ewtStart(id); }
  if (!EWT.id || paused) return; EWT.t += dt; const id = EWT.id;
  // any training raider that picks you up comes for you, and the first sighting is named with its cause
  for (const e of EWT.ents) { if (e.drone || e.dead || e.gone) continue; const k = ewKnows(e); if (!k || k === true) continue;
    if (!(e.tgt && e.tgt.isPlayer)) { e.tgt = PLAYER; e.st = 'attack'; e.t = 0; }
    if (!EWT.spotted && id !== 'ew2') { EWT.spotted = k; const d = e.obj.position.distanceTo(S.pos); say('Spotted: ' + e.contact.name + ' picked you up by ' + EWT_WHY[k] + ' at ' + (d / 1000).toFixed(1) + ' km');
      log('EW training: spotted by ' + e.contact.name + ' via ' + k + ' at ' + Math.round(d) + ' m; IR ' + EW.sig.ir.toFixed(2) + ', EO ' + EW.sig.eo.toFixed(2) + ', radar ' + (S.emcon ? 'off' : 'on') + ', jammer ' + (S.jam ? EW.mode : 'off'));
      ewNote('spotted-' + k, id); if (k === 'IR' && (S.boosting || EW.sig.ir > 0.6)) ewNote('spotted-boost', id); } }
  if (id === 'ew1' && !EWT.done && EWT.wp && EWT.wp.obj.position.distanceTo(S.pos) < 800) { EWT.done = true; const ok = !EWT.spotted; say(ok ? 'Waypoint reached unseen. EW 1 complete.' : 'Waypoint reached, but they saw you. Fly it again from the card for a clean run.'); log('EW training: EW 1 waypoint reached ' + (ok ? 'unseen' : 'after being spotted via ' + EWT.spotted) + ' in ' + EWT.t.toFixed(0) + ' s'); if (ok) ewNote('ew1-done'); }
  if (id === 'ew2') { if ((EW.em || []).some(m => m.letter === 'T')) ewNote('ew2-T');
    if (EW.denied && clockT - EW.denied < 0.5) ewNote('ew2-denied'); if (EW.burnT && clockT - EW.burnT < 0.5) ewNote('ew2-burn');
    if (!EWT.msl && EWT.t > EWT.mslT) ewtMissile();
    if (EWT.msl && !homers.includes(EWT.msl)) { log('EW training: training missile ' + (EWT.msl.ewLost ? 'lost you to jamming and flew wide' : 'reached you (a training round: no damage)')); EWT.msl = null; EWT.mslT = 1e9; } }
  if (id === 'ew3') { const J = EWT.jam;
    if (J && !J.e.dead && !J.e.gone) { J.a += dt * 0.12; const o = J.e.obj; _ewtA.copy(J.ctr).addScaledVector(EWT.f, Math.cos(J.a) * 900).addScaledVector(EWT.rt, Math.sin(J.a) * 900); _ewtB.copy(_ewtA).sub(o.position); J.e.vel.copy(_ewtB).divideScalar(Math.max(dt, 1e-3)); ewtAim(o, o.position, _ewtA); o.position.copy(_ewtA); o.updateMatrixWorld(true);
      if (!J.c.jamOn && EWT.t > 8) { J.c.jamOn = true; say('Midianite jammer on the air: fleet link jammed'); log('EW training: link jammer on'); } }
    if (!EWT.stale && tracks().some(r => r.age > 10)) { EWT.stale = true; ewNote('ew3-age'); }
    if ((EW.em || []).some(m => m.letter === 'U')) ewNote('ew3-U');
    if (EW.link === 'jammed' && !S.emcon && tracks().some(r => r.src === 'RDR' && EWT.cts.includes(r.c))) ewNote('ew3-radar');
    if (ewPow('L') > 0 && EWT.ents.some(e => !e.drone && !e.dead && !e.gone && !ewTheirLink(e))) ewNote('ew3-their'); } }
// the EW 2 training missile: from about 7 km, 35 degrees right of your nose. The card's MISSILE button fires another.
function ewtMissile() { const from = S.pos.clone().add(new THREE.Vector3(4000, 400, -5700).applyQuaternion(S.q)); launch('smsl', from, S.pos.clone().sub(from).normalize(), new THREE.Vector3(), PLAYER, 'ai');
  EWT.msl = homers[homers.length - 1]; EWT.msl.life = 14; log('EW training: training missile fired at you from ' + Math.round(from.distanceTo(S.pos)) + ' m'); say('Missile launch, right of the nose. Jam the seeker: press 4, or touch the M cross.'); }
{ const f = updateWar; updateWar = function (dt) { f(dt); ewtUpdate(dt); }; }
{ const f = reset; reset = function () { if (EWT.id && !EWT.busy) ewtEnd('reset'); return f.apply(this, arguments); }; }
if (Q.has('debug')) window.__ew = { EW, EWT, start: id => ewtStart(id), set: (m, b) => ewSet(m, b, 'test'), radar: () => toggleEmcon(), knows: () => EWT.ents.map(e => [e.contact.name, ewKnows(e), e.tgt && e.tgt.isPlayer ? 'P' : '-', Math.round(e.obj.position.distanceTo(S.pos))]),
  em: () => (EW.em || []).map(m => [m.c.name, m.letter, m.lock, !!m.denied, Math.round(m.d)]), trk: () => tracks().map(r => [r.c.name, r.src, Math.round(r.age || 0)]), log: () => LOG.slice(-40), rwr: () => RWR.lvl, msl: () => homers.map(h => [h.kind, h.owner, !!h.tgt, Math.round(h.p.distanceTo(S.pos))]),
  thr: v => { S.thr = v; }, fire: () => { EW.eoT = clockT; }, kill: name => { const e = EWT.ents.find(x => x.contact.name === name); if (e) hurt(e, 1e5, 'player', e.obj.position.clone()); }, cv: () => ({ nav: SCR.nav.c.toDataURL(), rwr: rwrC.toDataURL(), list: (drawList(), listC.toDataURL()), plot: SCR.scope.c.toDataURL(), stat: SCR.stat.c.toDataURL(), tc: tcC.toDataURL() }), tab: i => listAct({ tab: i }), page: i => { TC.page = i; TC.key = ''; tcDraw(); }, tc: () => TC.rows.filter(r => TC.s[r[0]] === 1).map(r => r[0]),
  near: d => EWT.ents.forEach((e, i) => { if (e.drone) return; const p = S.pos.clone().add(new THREE.Vector3((i - 0.5) * 120, 0, -d).applyQuaternion(S.q)); e.obj.position.copy(p); ewtAim(e.obj, p, S.pos); e.obj.updateMatrixWorld(true); e.vel.set(0, 0, -1).applyQuaternion(e.obj.quaternion).multiplyScalar(e.spd); }), missile: () => ewtMissile(), t: () => EWT.t, skip: s => { EWT.t += s; },
  s: () => ({ jam: S.jam, mode: EW.mode, band: EW.band, sig: EW.sig, link: EW.link, gunE: S.gunE, pos: S.pos.toArray().map(Math.round) }) };
