// Build BQ: every moving craft against every hull, door and bay wall, with you in three places. node tools/cliptest.js [seconds]
const { chromium } = require('playwright');
const SEC = +(process.argv[2] || 1200);
const SCEN = { yeh: `S.pos.copy(YB.padS); S.q.copy(yehoshua.quaternion); S.docked = true; S.dockAt = 'yeh'; S.vel.set(0,0,0); S.spd = 0; S.thr = 0;`,
  shilo: `S.pos.copy(BAY.pad()).add(new THREE.Vector3(0, 2.6, 0)); S.docked = true; S.dockAt = 'shilo'; S.vel.set(0,0,0); S.spd = 0; S.thr = 0;`,
  away: `S.pos.set(9000, 3000, 9000); S.vel.set(0,0,0); S.spd = 0; S.thr = 0;` };
// A craft "passes through" something when the straight line between two of its positions, 0.1 s apart, crosses a drawn, opaque surface of a hull.
const RUN = (setup, sec) => `(() => { ${setup} const dt = 1 / 30, hits = {}, _p = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), prev = new Map(), rc = new THREE.Raycaster(); rc.camera = camera; const hulls = new Set(SOLIDS.map(s => s.o));
  const nameOf = so => { const c = CONTACTS.find(x => x.obj === so.o); return c ? c.name : so.o === station ? 'Shilo Station' : 'hull'; };
  const movers = () => { const m = new Map(); for (const c of CONTACTS) if (c.obj && !hulls.has(c.obj)) m.set(c.obj, c.name); for (const e of ENTS) if (e.obj && !hulls.has(e.obj) && !m.has(e.obj) && e.kind !== 'missile') m.set(e.obj, (e.kind || 'ent') + (e.fac ? ' ' + e.fac : '')); return m; };
  const under = (x, root) => { for (; x; x = x.parent) if (x === root) return true; return false; };
  const matName = m => Object.keys(M).find(k => M[k] === m) || Object.keys(MATS).find(k => MATS[k] === m) || m.type;
  let raidT = 120, rays = 0;
  for (let t = 0; t < ${sec}; t += dt) { clockT += dt; flight(dt); updateTraffic(dt); updateWar(dt); updateFleet(dt); updateLife(dt); if (t > raidT) { raidT += 400; try { spawnRaid(); } catch (e) {} }
    if (Math.round(t * 30) % 3) continue; scene.updateMatrixWorld(true);
    for (const [o, name] of movers()) { const ent = o.userData.ent || ENTS.find(e => e.obj === o); let vis = !(ent && (ent.dead || ent.gone)); for (let x = o; x; x = x.parent) if (!x.visible) vis = false;
      world.worldToLocal(o.getWorldPosition(_p)); const q = prev.get(o); if (!vis) { prev.delete(o); continue; } prev.set(o, _p.clone()); if (!q) continue; const len = q.distanceTo(_p); if (len < 0.004 || len > 150) continue;
      const cr = LIFE.craft.find(c => c.obj === o), tag = cr ? (cr.pad || '?') + '>' + (cr.to || '?') + ' leg ' + (cr.i ?? '') + (cr.tow ? ' towing' : '') : ent ? (ent.bay ? 'bay lane' : ent.st || '') + (ent.flt ? ' ' + ent.flt.name + '/' + ent.flt.phase : '') : '';
      for (const so of SOLIDS) { if (!so.o.visible || under(o, so.o)) continue; if (hullSd(so, _p) > 60) continue; rays++;
        world.localToWorld(_a.copy(q)); world.localToWorld(_b.copy(_p)); rc.set(_a, _b.clone().sub(_a).normalize()); rc.far = len; rc.near = 0;
        const hs = rc.intersectObject(so.o, true).filter(h => h.object.isMesh && h.object.visible && !h.object.material.transparent && h.object.material.opacity !== 0 && !(typeof BAYF !== 'undefined' && h.object === BAYF.m) && !BAY.lifts.some(L => under(h.object, L.g)));
        if (!hs.length) continue; const h = hs[0], loc = so.o.worldToLocal(h.point.clone()).toArray().map(Math.round), k = name + ' through ' + nameOf(so) + ' (' + matName(h.object.material) + ')';
        const r = hits[k] ||= { n: 0, t0: Math.round(t), at: loc.join(','), tag, spd: Math.round(len * 10) }; r.n++; r.last = Math.round(t); } } }
  hits._rays = rays; return JSON.stringify(hits); })()`;
(async () => { const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); let bad = 0;
  for (const k of (process.env.ONLY ? [process.env.ONLY] : Object.keys(SCEN))) { const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto('file://' + require('path').join(__dirname, '..', 'dist', 'index.html') + '?q=2&debug&shot=none'); await p.waitForFunction(() => window.__ready, null, { timeout: 300000 });
    const r = JSON.parse(await p.evaluate(x => __yeh.run(x), RUN(SCEN[k], SEC))); console.log('== ' + k + ' ==', errs.slice(0, 2).join(' | ')); console.log('  rays', r._rays); delete r._rays; for (const [n, h] of Object.entries(r)) { bad++; console.log(' ', n, '| crossings', h.n, '| first', h.t0, 's, last', h.last, 's | at', h.at, '|', h.tag, '|', h.spd, 'm/s'); } await p.close(); }
  console.log(bad ? 'FOUND ' + bad : 'PASS'); await b.close(); })();
