// ---------- BM: wall clips in the log (in-game Claude's recommendation after the BL flight; Tov's note: "a fighter flew through a wall") ----------
// Once a second every fighter and moving shuttle inside 8 km of you is tested against the big hulls. One that is more than CLIP.deep metres
// inside a hull gets a log line with its name, the hull's name, the depth and what it was doing, so a debrief can find the cause.
const CLIP = { deep: 4, near: 8000, every: 1, quiet: 30, max: 60, n: 0, last: new Map() };
const _cp = new THREE.Vector3();
function clipName(so) { const c = CONTACTS.find(x => x.obj === so.o); return c ? c.name : so.o === station ? 'Shilo Station' : 'a hull'; }
function clipScan() { if (paused || CLIP.n >= CLIP.max || !S || S.dead) return; const out = [];
  const test = (name, P, what, key) => { if (P.distanceTo(S.pos) > CLIP.near) return; if (bayZone(P) || (typeof yInside === 'function' && yInside(0, P))) return;
    for (const so of SOLIDS) { if (!so.o.visible) continue; const d = hullSd(so, P); if (d > -CLIP.deep) continue; const k = key + '|' + clipName(so); if (clockT - (CLIP.last.get(k) || -99) < CLIP.quiet) continue; CLIP.last.set(k, clockT);
      out.push('CLIP ' + (++CLIP.n) + ': ' + name + ' is ' + Math.round(-d) + ' m inside ' + clipName(so) + ', ' + (P.distanceTo(S.pos) / 1000).toFixed(1) + ' km from you (' + what + ')'); } };
  for (const e of ENTS) { if (e.kind !== 'fighter' || e.dead || e.gone || e.down || !e.obj.visible || e.isPlayer) continue;
    if (e.flt && e.flt.home && e.flt.home.door && e.obj.position.distanceTo(e.flt.home.door(_cp)) < 120) continue;   /* BZ: a flight leaving or entering its carrier's hangar door, which sits inside the carrier's coarse box */
    if (e.bay) { const q = e.obj.position, B = BAY; if (Math.abs(q.x - B.c.x) < B.hx + 4 && Math.abs(q.z - B.c.z) < B.hz + 150 && q.y > B.c.y - B.hy - 34 && q.y < B.c.y + B.hy) continue; }   /* BZ: a fighter on a bay rail rides the lift wells to the stowage deck, 22 m under the bay floor and inside the station's coarse box (BY flight: 8 false lines) */
    test(e.contact ? e.contact.name : 'a fighter', e.obj.position, e.pw ? 'wingman, order ' + PW.order : e.bay ? 'on a bay lane' : e.flt ? 'flight phase ' + e.flt.phase : e.fac === 'mid' ? 'raider, ' + e.st : e.st || 'fighter', 'f' + ENTS.indexOf(e)); }
  for (const c of LIFE.craft) { if (!c.path || c.dead || !c.obj.visible) continue; if ([c.pad, c.to].some(k => PADS[k] && c.pos.distanceTo(PADS[k].p) < 260)) continue;   /* BY: pads sit inside the station's coarse collision boxes (BX flight: false line for a lighter at the tank farm) */ test(c.contact.name, c.pos, 'shuttle, ' + (c.note || 'under way'), 's' + c.contact.name); }
  for (const l of out) log(l); if (CLIP.n >= CLIP.max) log('CLIP: ' + CLIP.max + ' lines written, no more this flight'); return out; }
setInterval(clipScan, CLIP.every * 1000);
if (Q.has('debug')) window.__clip = { CLIP, scan: () => clipScan() };
