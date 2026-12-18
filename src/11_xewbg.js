// ===== BACKDROP CLUTTER (build BT, 13 Dec 2026) =====
// Tov approved on 13 Dec: every enemy sensor checks what sits behind you along its line of sight, and each kind of background helps some sensors
// and hurts others, so the pilot picks a backdrop to suit the threat, the way F-117A pilots picked valleys. Needs BS's moving sun, Yerushalayim's shadow,
// the moon and the rings. All numbers sit in EW_BG and are first pass: combat design has not started. ?nobg turns the whole layer off.
// Radar: Yerushalayim's ground return swamps a pulsed radar looking down at you; a Doppler radar still sees you if you move along its line of sight.
//   Ring returns fill the picture; inside the ring rocks you hide in them. A radar pointed near the sun hears its noise. The fleet's own radars,
//   link and radio crowd the band near Shilo and Yehoshua.
// Heat and sight: an IR or EO sensor looking within a few degrees of the sun is blind. A lit planet or moon behind you hides your heat and your
//   hull; a dark one makes your plume pop and hides your hull unless the sun is on it. In Yerushalayim's shadow your hull is dark (and cools faster:
//   12_zzheat.js). Station lights and glints near home give false targets.
const EW_BG = { on: !Q.has('nobg'),
  rdr: { groundPulse: 0.45, groundDoppler: 0.9, moonPulse: 0.6, moonDoppler: 0.95, ring: 0.5, sunDeg: 5, sun: 0.6, inRing: 0.6, home: 0.85 },
  ir: { sun0: 4, sun1: 12, lit: 0.6, dark: 1.25, ring: 0.85, home: 0.75 },
  // EO base sighting by backdrop and whether the sun is on your hull: [sunlit hull, dark hull]. Gun and missile flash ignore the backdrop, but not the sun.
  eo: { space: [1, 0.35], lit: [0.5, 0.9], dark: [1.2, 0.25], ring: [0.7, 0.4], inRing: 0.5, home: 0.7 },
  hear: { home: 0.7 }, homeR: 20000, heatShade: 0.4 };
const _bgu = new THREE.Vector3(), _bgo = new THREE.Vector3(), _bgp = new THREE.Vector3();
// how far along the ray from p in direction u it meets a sphere, or Infinity
function bgSphere(p, u, c, R) { _bgo.copy(p).sub(c); const b = _bgo.dot(u), cc = _bgo.lengthSq() - R * R, disc = b * b - cc; if (disc < 0) return Infinity; const t = -b - Math.sqrt(disc); return t > 0 ? t : Infinity; }
// what lies behind you seen from point v (a sensor), and the share of each sensor's range that leaves. kind: 'pulse', 'doppler' or null
function ewBgFrom(v, kind) { const B = { key: 'SPACE', r: 1, i: 1, o: 1, f: 1, h: 1, dens: 0 };
  if (!EW_BG.on || S.docked) return B; const G = EW_BG, u = _bgu.copy(S.pos).sub(v); if (u.lengthSq() < 1) return B; u.normalize();
  const tp = bgSphere(S.pos, u, PC, PR * 1.03), tm = bgSphere(S.pos, u, ORB.moon, MOON_R); let body = null, lit = 0;
  if (tp < Infinity || tm < Infinity) { const isP = tp <= tm, t = isP ? tp : tm, c = isP ? PC : ORB.moon; _bgp.copy(S.pos).addScaledVector(u, t).sub(c).normalize();
    lit = _bgp.dot(SUN); body = isP ? 'YERUSHALAYIM' : 'MOON'; B.key = body + (lit > 0.05 ? ' DAY' : lit < -0.05 ? ' NIGHT' : ' DUSK'); B.tBody = t; }
  // rings: the ring plane between you and anything behind you
  const ax = ORB.axis, den = u.dot(ax); if (Math.abs(den) > 1e-4) { const t = _bgo.copy(PC).sub(S.pos).dot(ax) / den;
    if (t > 0 && t < (B.tBody ?? Infinity)) { const r = _bgp.copy(S.pos).addScaledVector(u, t).distanceTo(PC), dn = ringDens(r); if (dn > 0.05) { B.key = 'RINGS'; B.dens = dn; } } }
  const ship = ORB.lit > 0.5 ? 0 : 1;   /* index into the EO table: is the sun on your hull */
  if (B.key === 'RINGS') { B.r = 1 - G.rdr.ring * B.dens; B.i = 1 - (1 - G.ir.ring) * B.dens; B.o = G.eo.ring[ship]; }
  else if (body) { const day = lit > 0.05 ? 1 : lit < -0.05 ? 0 : 0.5;
    B.r = body === 'YERUSHALAYIM' ? (kind === 'pulse' ? G.rdr.groundPulse : kind === 'doppler' ? G.rdr.groundDoppler : 1) : (kind === 'pulse' ? G.rdr.moonPulse : kind === 'doppler' ? G.rdr.moonDoppler : 1);
    B.i = day * G.ir.lit + (1 - day) * G.ir.dark; B.o = day * G.eo.lit[ship] + (1 - day) * G.eo.dark[ship]; }
  else { const sa = u.angleTo(SUN) / D2R; B.o = G.eo.space[ship];
    if (sa < G.ir.sun1) { const gl = clamp((sa - G.ir.sun0) / (G.ir.sun1 - G.ir.sun0), 0, 1); B.i *= gl; B.o *= gl; B.f = gl; if (gl < 1) B.key = 'SUN'; }
    if (sa < G.rdr.sunDeg) { B.r *= G.rdr.sun; B.key = 'SUN'; } }
  // where you are: among the ring rocks, or in the busy band near home
  if (typeof RING !== 'undefined' && RING.dens > 0 && Math.abs(RING.h) < RING.H + 200) { B.r *= 1 - G.rdr.inRing * RING.dens; B.o *= 1 - G.eo.inRing * RING.dens; B.inRing = true; }
  if (S.pos.length() < G.homeR || S.pos.distanceTo(yehoshua.position) < G.homeR) { B.r *= G.rdr.home; B.i *= G.ir.home; B.o *= G.eo.home; B.h *= G.hear.home; B.home = true; }
  return B; }
// per raider, refreshed five times a second
function ewBg(e) { const c = e._bg; if (c && Math.abs(clockT - c.t) < 0.2 && c.ok === EW_BG.on) return c;
  const B = ewBgFrom(e.obj.position, e.contact ? ewRadarKind(e.contact) : null); B.t = clockT; B.ok = EW_BG.on; e._bg = B; return B; }
const bgTag = B => B.key + (B.inRing ? ' +ROCKS' : '') + (B.home ? ' +HOME' : '');
// ranges as a raider with this backdrop uses them
function ewRangesBg(B) { const R = ewRanges(), W = EW_SIG.km; return { heard: R.heard * B.h, ir: R.ir * B.i, eo: (W.eo0 * B.o + W.eo1 * EW.sig.eo) * B.f }; }
// a raider's own sensors now read the backdrop (replaces ewOwn in 11_xew.js; the wingman's jam-blind wrapper in 12_zcrew.js wraps this one)
ewOwn = function (e) { if (S.dead) return null; const d = e.obj.position.distanceTo(S.pos);
  if (clockT - (e.aggro ?? -99) < 20) return 'HIT'; const B = ewBg(e);
  if (!e.dark && !(e.contact && e.contact.dark) && d < (ewPow('S') > 0 ? ewBurn('S') : EW_RADAR * ewAspect(e) * B.r)) return 'RDR';
  const R = ewRangesBg(B); if (d < R.ir) return 'IR'; if (d < R.eo) return 'EO'; if (d < R.heard) return 'HEARD'; return null; };
// debrief lines: which backdrop a raider saw you against when it found you, and when it lost you; seconds tracked per backdrop
const BGLOG = { secs: {}, acc: 0 };
{ const f = ewUpdate; ewUpdate = function (dt) { guard('ew', f, dt); if (!EW.on || paused || !EW_BG.on) return; if ((BGLOG.acc += dt) < 0.25) return; BGLOG.acc = 0;
    for (const e of ENTS) { if (e.fac !== 'mid' || e.kind !== 'fighter' || e.dead || e.gone || e.drone) { e._bgK = undefined; continue; }
      const k = e._ewK && e._ewK !== 'HEARD' ? e._ewK : null, B = ewBg(e), tag = bgTag(B);
      if (k && (k === 'RDR' || k === 'IR' || k === 'EO')) BGLOG.secs[tag] = (BGLOG.secs[tag] || 0) + 0.25;
      if (e._bgK !== undefined && !!k !== !!e._bgK) log('EW backdrop: ' + e.contact.name + (k ? ' found you by ' + k : ' lost you') + ' against ' + tag + ' at ' + Math.round(e.obj.position.distanceTo(S.pos)) + ' m (radar x' + B.r.toFixed(2) + ', heat x' + B.i.toFixed(2) + ', sight x' + B.o.toFixed(2) + ')');
      e._bgK = k; } }; }
function bgSummary() { const s = Object.entries(BGLOG.secs).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + Math.round(v) + ' s'); return s.length ? 'EW backdrop: raider-seconds holding you by backdrop: ' + s.join(', ') : ''; }
