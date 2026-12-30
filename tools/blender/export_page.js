// Step 1 of the Blender renders: opens the built game page, writes every mesh of Shilo and Yehoshua (geometry, material, instances, lamps) to disk,
// with the seamless hull textures, the painted decals, the sky as six linear faces and the planet backdrop for each camera in shots.json.
// node tools/blender/export_page.js <outdir> [ships|sky|backdrops ...]
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const out = path.resolve(process.argv[2]), want = process.argv.slice(3); fs.mkdirSync(out, { recursive: true });
const all = !want.length, root = path.join(__dirname, '..', '..');
let html = fs.readFileSync(path.join(root, 'dist/index.html'), 'utf8');
const swap = (a, b) => { if (html.split(a).length !== 2) throw new Error('expected one match for ' + a); html = html.replace(a, () => b); };
swap("if (SHOT) { $('loading')", "window.__E = { THREE, station, yehoshua, benayahu, world, renderer, scene, camera, M, MATS, YB, yDoorPose, HT, HT2, hullTextures, planet, atmo, ring, moon, SUN, PC, hud, cockpit, gidon, sunLight, sunSprite, CONTACTS, LIFE, yoav, GILGAL, MB, RB, RNG, TAC, gates, freighters, buildGidon, buildOrev, buildShuttle, buildFreighter, buildBattery, buildMast, buildBuoy, buildSetter, buildPlatform, buildSalvTug, ZEV, ORB, MT, BAY, flushGlows, PR, RING_IN, RING_OUT, MOON_R, LANE_S, LANE_E };\nif (SHOT) { $('loading')");
if (process.env.PB) swap('const PB_N = [512, 1536, 2048][quality];', `const PB_N = ${+process.env.PB};`);
fs.writeFileSync(path.join(out, 'page.html'), html);
(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--disable-dev-shm-usage', '--js-flags=--max-old-space-size=6000', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 640, height: 360 } }); p.on('pageerror', e => console.log('ERR', e.message)); p.setDefaultTimeout(900000); p.on('console', m => { if (!/GL Driver/.test(m.text())) console.log(m.text().slice(0, 900)); });
  await p.exposeFunction('__save', (n, b64) => { fs.writeFileSync(path.join(out, n), Buffer.from(b64, 'base64')); });
  await p.goto('file://' + path.join(out, 'page.html') + '?q=2&shot=station&orbit=0'); await p.waitForFunction(() => window.__ready, null, { timeout: 900000 }); console.log('page ready');
  await p.evaluate(() => { window.__put = async (name, arr) => { const u = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength); let s = ''; const C = 0x8000;
      const parts = []; for (let i = 0; i < u.length; i += C * 3) { s = ''; for (let j = i; j < Math.min(u.length, i + C * 3); j += C) s += String.fromCharCode.apply(null, u.subarray(j, Math.min(u.length, j + C, i + C * 3))); parts.push(btoa(s)); }
      await __save(name, parts.join('')); }; });
  if (want.includes('more2')) await p.evaluate(() => { window.__MORE2 = 1; });
  if (want.includes('more')) await p.evaluate(() => { window.__MORE = 1; });
  if (all || want.includes('ships') || want.includes('more') || want.includes('more2')) await p.evaluate(async () => { const E = __E, T = E.THREE, V = new T.Vector3();
    E.yDoorPose(1);
    const names = new Map(); for (const [k, m] of [...Object.entries(E.M), ...Object.entries(E.MATS)]) names.set(m, k);
    const texs = new Map(); const texId = async t => { if (texs.has(t)) return texs.get(t); const id = 'decal' + texs.size + '.png'; texs.set(t, id); const c = t.image; if (!c || !c.toDataURL) { texs.set(t, null); return null; } await __save(id, c.toDataURL('image/png').split(',')[1]); return id; };
    const grab = async (rootObj, name) => { rootObj.updateMatrixWorld(true); const inv = rootObj.matrixWorld.clone().invert(), list = [], lamps = [], bufs = []; let off = 0, todo = [];
      rootObj.traverse(o => todo.push(o));
      for (const o of todo) { const rel = inv.clone().multiply(o.matrixWorld);
        if (o.isSprite) { const s = new T.Vector3().setFromMatrixPosition(rel), e = o.matrixWorld.elements; lamps.push([s.x, s.y, s.z, Math.hypot(e[0], e[1], e[2]), 0, 0, 0, o.material.opacity]); lamps[lamps.length - 1].key = o.material.map.uuid; lamps[lamps.length - 1].img = o.material.map.image; continue; }
        if (o.isPoints && o.geometry.attributes.aCol) { const P = o.geometry.attributes.position, S = o.geometry.attributes.aSize, C = o.geometry.attributes.aCol; for (let i = 0; i < P.count; i++) { V.fromBufferAttribute(P, i).applyMatrix4(rel); lamps.push([V.x, V.y, V.z, S.getX(i), C.getX(i), C.getY(i), C.getZ(i), C.getW(i)]); } continue; }
        if (!o.isMesh || !o.geometry.attributes.position) continue;
        let vis = true; for (let q = o; q; q = q.parent) if (!q.visible) vis = false;
        const mats = Array.isArray(o.material) ? o.material : [o.material]; const m = mats[0];
        let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry; const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
        const rec = { vis, n: P.count, mat: names.get(m) || null, type: m.type, col: m.color ? m.color.toArray() : null, emi: m.emissive ? m.emissive.toArray().map(x => x * m.emissiveIntensity) : null, rough: m.roughness, metal: m.metalness, op: m.opacity, tr: m.transparent, add: m.blending === T.AdditiveBlending, map: m.map ? await texId(m.map) : null, m: rel.elements.slice(), path: [] };
        for (let q = o; q && q !== rootObj; q = q.parent) rec.path.push(q.id);
        if (m.userData.U) { const u = m.userData.U; rec.hull = { paint: u.uPaint.value.toArray(), scale: u.uScale.value, metal: u.uMetal.value, rough: u.uRough.value, big: u.tAlb.value === E.HT2.alb, liv: u.uLiv ? { paint2: u.uPaint2.value.toArray(), trim: u.uTrim.value.toArray(), band: u.uBand.value.map(x => x.toArray()), box: u.uWinBox.value.map(x => x.toArray()), win: u.uWinK.value.toArray(), liv: u.uLiv.value.toArray() } : null }; }
        const push = a => { const f = new Float32Array(a); bufs.push(f); const at = off; off += f.length; return at; };
        rec.P = push(P.array.subarray(0, P.count * 3)); if (N) rec.N = push(N.array.subarray(0, P.count * 3)); if (U) rec.U = push(U.array.subarray(0, P.count * 2));
        if (o.isInstancedMesh) { rec.inst = o.count; rec.I = push(o.instanceMatrix.array.subarray(0, o.count * 16)); if (o.instanceColor) rec.C = push(o.instanceColor.array.subarray(0, o.count * 3)); }
        list.push(rec); }
      // a sprite's colour is read from its glow picture a third of the way out
      const seen = {}; for (const l of lamps) if (l.key) { if (!seen[l.key]) { const c = l.img, d = c.getContext('2d').getImageData(Math.round(c.width * 0.62), c.height / 2, 1, 1).data, m = Math.max(d[0], d[1], d[2], 1), t = new T.Color(d[0] / m, d[1] / m, d[2] / m).convertSRGBToLinear(); seen[l.key] = [t.r, t.g, t.b]; } [l[4], l[5], l[6]] = seen[l.key]; delete l.key; delete l.img; }
      const whole = new Float32Array(off); let q = 0; for (const f of bufs) { whole.set(f, q); q += f.length; } await __put(name + '.f32', whole);
      await __save(name + '.json', btoa(unescape(encodeURIComponent(JSON.stringify({ list, lamps, world: E.world.matrixWorld.clone().invert().multiply(rootObj.matrixWorld).elements, sun: E.SUN.toArray() }))))); return [name, list.length, off, lamps.length]; };
    if (window.__MORE2) { const mk = f => { const o = f(); E.world.add(o); E.flushGlows(); return o; }; E.ZEV.obj.visible = true; const L = { zevach: E.ZEV.obj, setter: mk(() => E.buildSetter()), platform: mk(() => E.buildPlatform()), irbuoy: mk(() => E.buildBuoy('ir')), salvagetug: mk(() => E.buildSalvTug()) }; const out = []; for (const [k, o] of Object.entries(L)) out.push(await grab(o, k)); console.log(JSON.stringify(out)); return; }
    if (window.__MORE) { const mk = f => { const o = f(); E.world.add(o); E.flushGlows(); return o; }; const L = { yoav: E.yoav, gilgal: E.GILGAL, mitzpe: E.MB.obj, gate: E.gates[0], freighter: E.freighters[0].obj, gidon: mk(() => E.buildGidon({ stores: 'strike', kills: false, emblem: 'navy' })), orev: mk(() => E.buildOrev()), shuttle: mk(() => E.buildShuttle('std')), tug: mk(() => E.buildShuttle('tug')), battery: mk(() => E.buildBattery()), mast: mk(() => E.buildMast()), radarbuoy: mk(() => E.buildBuoy('radar')) }; const out = []; for (const [k, o] of Object.entries(L)) out.push(await grab(o, k)); console.log(JSON.stringify(out)); return; }
    console.log(JSON.stringify([await grab(E.station, 'shilo'), await grab(E.yehoshua, 'yehoshua'), await grab(E.benayahu, 'benayahu')]));
    for (const [n, seed, o] of [['hull', 3, {}], ['plate', 11, { rowsMin: 3, rowsMax: 6, grime: 1.2, chips: 1.3 }]]) { const t = E.hullTextures(2048, seed, o); await __put(n + '_alb.u8', t.alb.image.data); await __put(n + '_det.u8', t.det.image.data); } });
  // where everything stands, in metres from Shilo, for the maps
  if (want.includes('places')) fs.writeFileSync(path.join(out, 'places.json'), JSON.stringify(await p.evaluate(() => { const E = __E, v = q => { const w = q.getWorldPosition(new E.THREE.Vector3()).sub(E.world.position); return [w.x, w.y, w.z]; }, a = q => [q.x, q.y, q.z];
    return { PC: a(E.PC), PR: E.PR, ring: [E.RING_IN, E.RING_OUT], moon: v(E.moon), moonR: E.MOON_R, moonQ: E.moon.quaternion.toArray(), mtB: a(E.MT.B), lane: [a(E.LANE_S), a(E.LANE_E)], sun: a(E.SUN), rngC: a(E.RNG.C), rngF: a(E.RNG.F), rngRT: a(E.RNG.RT), tacC: a(E.TAC.C), rbC: a(E.RB.c), area: E.RB.area, mitzpe: v(E.MB.obj), mitzpeQ: E.MB.obj.quaternion.toArray(), gates: E.gates.map(v), contacts: E.CONTACTS.map(c => [c.name, c.cls, v(c.obj)]) }; }), null, 1));
  // linear light, no tone curve: what the planet, sky and moon send toward a camera
  const shoot = (name, pos, look, fov, w, h, up) => p.evaluate(async ([name, pos, look, fov, w, h, up]) => { const { THREE: T, renderer: R, scene, camera, world, planet, atmo, ring, moon, sunSprite } = __E;
    window.__SK ||= (() => { const keep = new Set([planet, atmo, ring, moon]); for (const c of world.children) if (!keep.has(c)) c.visible = false; for (const c of scene.children) if (c !== world && c !== sunSprite && !c.isLight) c.visible = false; return 1; })();
    const cam = new T.PerspectiveCamera(fov, w / h, 50, 3e6); cam.position.set(0, 0, 0); cam.up.set(...up); cam.lookAt(new T.Vector3(...look).sub(new T.Vector3(...pos)));
    world.position.set(-pos[0], -pos[1], -pos[2]); world.updateMatrixWorld(true); scene.updateMatrixWorld(true); planet.material.uniforms.uC.value.copy(planet.getWorldPosition(new T.Vector3())); ring.material.uniforms.uC.value.copy(planet.material.uniforms.uC.value);
    const TW = 1280, TH = 720, img = new Float32Array(w * h * 3), rt = new T.WebGLRenderTarget(TW, TH, { type: T.FloatType, samples: 4 });
    for (let y = 0; y < h; y += TH) for (let x = 0; x < w; x += TW) { cam.setViewOffset(w, h, x, y, TW, TH); cam.updateProjectionMatrix(); R.setRenderTarget(rt); R.clear(); R.render(scene, cam); const d = new Float32Array(TW * TH * 4); R.readRenderTargetPixels(rt, 0, 0, TW, TH, d);
      for (let j = 0; j < TH; j++) { const yy = y + TH - 1 - j; if (yy >= h) continue; for (let i = 0; i < TW; i++) { const xx = x + i; if (xx >= w) continue; const a = (yy * w + xx) * 3, c = (j * TW + i) * 4; img[a] = d[c]; img[a + 1] = d[c + 1]; img[a + 2] = d[c + 2]; } } }
    R.setRenderTarget(null); rt.dispose(); await __put(name, img); }, [name, pos, look, fov, w, h, up]);
  const S = JSON.parse(fs.readFileSync(path.join(__dirname, 'shots.json'), 'utf8'));
  if (all || want.includes('sky')) for (const [t, c] of Object.entries(S.sky)) for (const [n, d, u] of [['px', [1, 0, 0], [0, 1, 0]], ['nx', [-1, 0, 0], [0, 1, 0]], ['py', [0, 1, 0], [0, 0, 1]], ['ny', [0, -1, 0], [0, 0, -1]], ['pz', [0, 0, 1], [0, 1, 0]], ['nz', [0, 0, -1], [0, 1, 0]]]) await shoot(`sky_${t}_${n}.f32`, c, c.map((v, i) => v + d[i] * 1000), 90, 768, 768, u);
  if (all || want.includes('backdrops')) for (const s of S.shots) { if (process.env.ONLY && !process.env.ONLY.split(',').includes(s.name)) continue; const k = +(process.env.K || 1); await shoot(`bg_${s.name}.f32`, s.bg_pos || s.pos, s.bg_look || s.look, s.fov, Math.round(S.w * k), Math.round(S.h * k), s.up || [0, 1, 0]); console.log('backdrop', s.name); }
  await b.close(); })();
