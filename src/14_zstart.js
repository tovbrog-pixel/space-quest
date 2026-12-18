// ===== CD: a simpler start page (Tov, 18 Dec 2026: "on the start page we can get rid of all those training session options. It just muddies up
// the page." and "go through the page and simplify. By removing unused options.") =====
// The training picker (EW 1-4, Range 1-7, Tactical 1-6 and their switches) and the EW instructor's voice row come off the page: the TRAIN button in the
// cockpit flies all of them, with the instructor switch. The long intro becomes one line, the control tables fold under CONTROLS, and the settings
// that are set once (quality, captions, invert pitch, tutorial, AI model and its options) fold under SETTINGS. The things you use each flight stay
// in view: where to start, Load saved game, voice and Whisper, the voice pack, the AI key, the wingman tick, Fly and Enter VR.
// The old elements stay in the page (hidden or moved), so every module that reads them works as before. ?oldstart keeps the CC page.
if (!TOUR_BUILD && !Q.has('oldstart')) {
  const card = $('menu').querySelector('.card'), ps = card.querySelectorAll(':scope > p');
  card.querySelector('h1').textContent = 'Shofar';
  if (ps[0]) ps[0].textContent = 'Shilo Station over Yerushalayim, capital world of the Judean system. You fly a Gidon fighter, callsign Shofar One. By Tov Binyamin Brog.';
  if (ps[1]) ps[1].remove();
  const fold = (title, id) => { const d = document.createElement('details'); d.id = id; d.style.cssText = 'margin:10px 0'; d.innerHTML = '<summary style="cursor:pointer;font:600 15px Inter,sans-serif">' + title + '</summary>'; return d; };
  const flyRow = $('fly').parentNode, set = fold('Settings', 'setbox'), ctl = fold('Controls', 'ctlbox');
  // the AI radio block and the wingman tick lived inside the training box: lift them out before it is hidden
  const ewt = $('ewtrow'), ai = $('aistat') && $('aistat').parentNode, wing = [...ewt.querySelectorAll('label')].find(l => /Fly with a wingman/.test(l.textContent));
  const keep = document.createElement('div'); keep.id = 'startkeep'; keep.style.cssText = 'margin:10px 0';
  ewt.parentNode.insertBefore(keep, ewt); if (ai) keep.appendChild(ai); if (wing) keep.appendChild(wing);
  ewt.style.display = 'none'; if (typeof EWT !== 'undefined') EWT.pending = '';
  // set-once settings into SETTINGS
  const lab = id => $(id) && $(id).closest('label');
  for (const id of ['quality', 'capsbox', 'vrres', 'invbox', 'tutbox']) { const l = lab(id); if (l) { l.style.display = 'block'; l.style.margin = '6px 0'; set.appendChild(l); } }
  if (ai) for (const l of [...ai.querySelectorAll(':scope > label')]) if (/Fast replies|Design intent/.test(l.textContent)) set.appendChild(l);
  if ($('aimodel')) { const m = document.createElement('label'); m.style.cssText = 'display:block;margin:6px 0'; m.append('AI model for the radio '); m.appendChild($('aimodel')); set.appendChild(m); }
  keep.after(set); { const sr = $('start').closest('.row'), nr = document.createElement('div'); nr.className = 'row'; nr.appendChild($('start').closest('label')); sr.before(nr);
    nr.after(flyRow, ...[$('loadrow'), $('vrstatus')].filter(Boolean)); }   // Start, Fly, VR and Load at the top; voice and AI below them
  // the long control tables into CONTROLS (the cockpit's two-page CONTROLS card has the same)
  const tbl = card.querySelector(':scope > table'); if (tbl) { tbl.parentNode.insertBefore(ctl, tbl); ctl.appendChild(tbl); }
  log('START PAGE: simple layout (CD); training flights are on the cockpit TRAIN button'); }
