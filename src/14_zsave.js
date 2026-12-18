// ===== CD: FULL SAVE FILE (Tov, 18 Dec 2026: a Load button on the start page for a full save file in Downloads\Shofar; "Both": build it into CD) =====
// SAVING: the game writes "Shofar save.json" into the flight record folder (Downloads\Shofar once picked) at the end of every flight, each time you
// dock or land, on F9, and on "Computer, save game". A dated copy goes into its Saves subfolder, so an older one can be loaded. With no folder picked,
// F9 and the voice command download the file instead (the automatic saves only write into the folder, so Downloads does not fill up).
// WHAT IT HOLDS: credits, the scanner, the hold and the base store, fitted upgrades, charted and stripped wrecks, beacon tags (all of SALV); your
// ship's place, heading and speed; missiles, decoys, shield, armour and gun charge; which base you were docked at; the sky clock (where Shilo is in
// her orbit and the moon in hers, so the sun and the season come back the same).
// WHAT IT DOES NOT HOLD: other ships (traffic and raids start fresh), a tug job under way, a training flight, the AI key and your page settings.
// LOADING: "Load saved game..." on the start page. Docked saves come back parked just outside that base (Shilo, Yehoshua, Gilgal) or 3 km over
// Mitzpe: ask for clearance and land as usual. In-flight saves come back exactly where you were.
const SAVE = { v: 1, name: 'Shofar save.json', last: 0, dockWas: false, loaded: null,
  ship: ['msl', 'decoys', 'shield', 'armor', 'gunE'] };
function saveState(why) {
  const at = S.docked ? (S.dockAt || 'shilo') : '';
  return { kind: 'shofar-save', v: SAVE.v, build: 'CF', saved: new Date().toISOString(), why, flightS: Math.round(clockT),
    orbitT: clockT + ORB.at, docked: at, pos: S.pos.toArray().map(x => Math.round(x * 10) / 10), q: S.q.toArray(), vel: S.vel.toArray().map(x => Math.round(x * 100) / 100), thr: S.thr,
    ship: Object.fromEntries(SAVE.ship.filter(k => typeof S[k] === 'number').map(k => [k, S[k]])),
    salv: { has: SALV.has, cr: SALV.cr, hold: SALV.hold, gone: SALV.gone, fits: SALV.fits, charted: SALV.charted, done: SALV.done, tags: SALV.tags, store: SALV.store } }; }
function saveSummary(d) { const w = { shilo: 'docked at Shilo', yeh: 'docked on the Yehoshua', rng: 'docked at Gilgal', mzp: 'down at Mitzpe' }[d.docked] || 'in flight, ' + (new THREE.Vector3(...d.pos).length() / 1000).toFixed(0) + ' km from Shilo';
  return new Date(d.saved).toLocaleString() + ': ' + d.salv.cr + ' credits, ' + (d.salv.fits.length ? d.salv.fits.length + ' upgrades, ' : '') + (d.salv.has ? 'scanner fitted, ' : '') + w; }
async function saveGame(why, manual) {
  if (TOUR_BUILD || (typeof EWT !== 'undefined' && EWT.id)) { if (manual) say('No saving during a training flight.'); return false; }
  const d = saveState(why), txt = JSON.stringify(d, null, 1), blob = new Blob([txt], { type: 'application/json' });
  const stamp = d.saved.slice(0, 16).replace('T', ' ').replace(':', '');
  let ok = false; if (SAVEDIR.h) { ok = await saveDirWrite(blob, SAVE.name); if (ok) await saveDirWrite(blob, 'Shofar save ' + stamp + '.json', 'Saves'); }
  if (!ok && manual) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = SAVE.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); ok = true; }
  SAVE.last = clockT; log('SAVE: ' + (ok ? 'saved' : 'not saved (no folder)') + ' (' + why + '): ' + saveSummary(d)); if (manual) say(ok ? 'Game saved.' : 'Save failed.'); return ok; }
function saveApply(d) {
  if (!d || d.kind !== 'shofar-save') throw new Error('not a Shofar save file');
  const s = d.salv || {}, newFits = (s.fits || []).filter(k => !SALV.fits.includes(k));
  SALV.has = !!s.has; SALV.cr = +s.cr || 0; for (const k of ['hold', 'gone', 'fits', 'charted', 'done', 'tags', 'store']) SALV[k] = Array.isArray(s[k]) ? s[k] : [];
  salvSave(); if (typeof shopApply === 'function') newFits.forEach(shopApply); if (typeof salvButton === 'function') salvButton();
  ORB.at = (+d.orbitT || 0) - clockT; updatePlanet(clockT);
  reset(); S.docked = false;
  const W = o => o.getWorldPosition(new THREE.Vector3()).sub(world.position), face = (p, look) => { S.pos.copy(p); S.q.setFromRotationMatrix(new THREE.Matrix4().lookAt(p, look, new THREE.Vector3(0, 1, 0))); S.vel.set(0, 0, 0); S.thr = 0; S.spd = 0; };
  if (d.docked === 'yeh') { startId = 'bs'; reset(); }
  else if (d.docked === 'rng') { const c = W(GILGAL); face(c.clone().add(new THREE.Vector3(0, 300, 2500)), c); }
  else if (d.docked === 'mzp') { const up = MB.dir.clone().applyQuaternion(moon.quaternion), c = moon.position.clone().addScaledVector(up, MOON_R); face(c.clone().addScaledVector(up, 3000), c.clone().addScaledVector(up, 3000).add(new THREE.Vector3(0, 0, -1000))); }
  else if (d.docked) { startId = 'off'; reset(); }
  else { S.pos.fromArray(d.pos); S.q.fromArray(d.q); S.vel.fromArray(d.vel); S.thr = +d.thr || 0; S.spd = S.vel.length(); }
  for (const k of SAVE.ship) if (typeof (d.ship || {})[k] === 'number') S[k] = d.ship[k];
  SAVE.loaded = d; log('SAVE: loaded ' + saveSummary(d)); return saveSummary(d); }
// docking or landing anywhere saves, at most once a minute
{ const f = updatePlanet; updatePlanet = function (t) { f(t); if (S.docked && !SAVE.dockWas && !paused && clockT - SAVE.last > 60) saveGame('docked at ' + (S.dockAt || 'Shilo')); SAVE.dockWas = !!S.docked; }; }
{ const f = log; log = function (m) { if (m === 'session ended' || /^flight ended from the cockpit/.test(String(m))) saveGame('flight ended'); return f.apply(this, arguments); }; }
addEventListener('keydown', e => { if (e.code === 'F9' && !e.repeat) { e.preventDefault(); if (!paused) saveGame('F9', true); } });
VC_CMDS.push(['FLIGHT', 'save game', /^(?:save(?: the)? game|save game now|save progress|save)$/, () => saveGame('voice', true)]);
// the start page: Load saved game...
if (!TOUR_BUILD) { const row = document.createElement('div'); row.id = 'loadrow'; row.className = 'row';
  row.innerHTML = '<button id="loadbtn">Load saved game...</button> <span id="loadst" style="font:14px Inter,sans-serif;color:#b8c7d6">Saves go to Shofar save.json in your flight record folder when a flight ends, when you dock, and on F9.</span><input type="file" id="loadfile" accept=".json,application/json" style="display:none">';
  $('fly').parentNode.after(row);
  const take = async file => { try { const msg = saveApply(JSON.parse(await file.text())); $('loadst').textContent = 'Loaded ' + file.name + ' (' + msg + '). Press Fly or Enter VR.'; }
    catch (e) { $('loadst').textContent = 'Could not load ' + file.name + ': ' + e.message; log('SAVE: load failed: ' + e.message); } };
  $('loadfile').onchange = e => { if (e.target.files[0]) take(e.target.files[0]); };
  $('loadbtn').onclick = async () => { if (window.showOpenFilePicker) { try { const [h] = await showOpenFilePicker({ id: 'shofar-save', startIn: SAVEDIR.h || 'downloads', types: [{ description: 'Shofar save', accept: { 'application/json': ['.json'] } }] }); take(await h.getFile()); } catch (e) { if (e.name !== 'AbortError') $('loadfile').click(); } } else $('loadfile').click(); }; }
if (Q.has('debug')) window.__save = { saveState, saveApply, saveGame, SAVE };
