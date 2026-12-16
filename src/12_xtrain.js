// ===== TRAINING SELECTOR in the cockpit (build AP, 9 Dec 2026) =====
// Tov, 9 Dec: pick the EW training flights from inside the game. A TRAIN button on the function row under the centre scope opens a panel in
// front of you listing EW 1 to 4 and the seven range cases, with the instructor on or off and END TRAINING, which flies you home to Shilo.
// Point and pull the trigger, or touch with a fingertip. Pointing at a flight shows what it is about at the foot of the panel.
const TRN = { open: false, hov: null, key: '' };
const TRN_ITEMS = [...EWT_LIST.filter(x => x[0]), ...RNG_LIST];
const trnC = document.createElement('canvas'); trnC.width = 900; trnC.height = 900;   /* the foot holds up to seven lines of the flight's brief */ const trnG = trnC.getContext('2d'), trnT = new THREE.CanvasTexture(trnC); trnT.colorSpace = THREE.SRGBColorSpace;
const trnPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.56), new THREE.MeshBasicMaterial({ map: trnT, transparent: true, depthWrite: false, depthTest: false, toneMapped: false }));
trnPanel.position.set(0, 1.42, -2.78); trnPanel.lookAt(EYE); trnPanel.renderOrder = 31; trnPanel.visible = false; cockpit.add(trnPanel);
// layout in canvas pixels: buttons as [key, x, y, w, h, label, sub]
function trnLayout() { const B = [], bw = 205, bh = 92;
  EWT_LIST.filter(x => x[0]).forEach(([id, n], i) => B.push([id, 20 + i * 217, 120, bw, bh, n.split(':')[0], n.split(': ')[1].split(' (')[0]]));
  RNG_LIST.forEach(([id, n], i) => B.push([id, 20 + (i % 4) * 217, 300 + Math.floor(i / 4) * 104, bw, bh, 'RANGE ' + id.slice(1), n.split(': ')[1].split(' (')[0]]));
  B.push(['ins', 20, 530, 280, 80, 'INSTRUCTOR', ''], ['end', 312, 530, 280, 80, 'END TRAINING', 'BACK TO SHILO'], ['close', 604, 530, 276, 80, 'CLOSE', '']); return B; }
const TRN_B = trnLayout();
function trnDraw() { const hv = Object.values(PT.hover), hk = (hv.find(k => k && k.startsWith('trn:')) || '').slice(4) || null; TRN.hov = hk; const key = hk + '|' + EWT.id + '|' + INS.on + '|' + TRN.open; if (key === TRN.key) return; TRN.key = key;
  const g = trnG; g.clearRect(0, 0, 900, 900); g.fillStyle = 'rgba(4,10,16,0.93)'; g.fillRect(0, 0, 900, 900); g.strokeStyle = '#6fc8ff'; g.lineWidth = 4; g.strokeRect(2, 2, 896, 896);
  g.textAlign = 'left'; g.fillStyle = '#ffb347'; g.font = '700 44px Oxanium, sans-serif'; g.fillText('TRAINING', 22, 58);
  g.fillStyle = '#8fa2b4'; g.font = '600 22px Exo2, sans-serif'; g.fillText(EWT.id ? 'Flying: ' + ewtName(EWT.id) : 'Pick a flight. It starts at once.', 250, 54);
  g.fillStyle = '#cfe6f5'; g.font = '700 26px Oxanium, sans-serif'; g.fillText('EW TRAINING, NEAR SHILO', 22, 104); g.fillText('EW RANGE, 320 KM OUT: YOU START ON STATION', 22, 284);
  for (const [k, x, y, w, h, lab, sub] of TRN_B) { const hot = hk === k, cur = EWT.id === k, on = k === 'ins' ? INS.on : cur;
    g.fillStyle = on ? (k === 'ins' ? 'rgba(95,224,138,0.22)' : 'rgba(255,179,71,0.3)') : 'rgba(14,26,36,0.95)'; g.fillRect(x, y, w, h); g.strokeStyle = hot ? '#ffffff' : on ? (k === 'ins' ? '#5fe08a' : '#ffb347') : k === 'end' ? '#ff8a7a' : '#6fc8ff'; g.lineWidth = hot ? 6 : 3; g.strokeRect(x, y, w, h);
    g.textAlign = 'center'; g.fillStyle = on ? (k === 'ins' ? '#9fe0a0' : '#ffb347') : '#e3eef6'; g.font = '700 30px Oxanium, sans-serif'; g.fillText(k === 'ins' ? 'INSTRUCTOR ' + (INS.on ? 'ON' : 'OFF') : lab, x + w / 2, y + (sub ? 40 : 52));
    if (sub) { g.font = '600 19px Exo2, sans-serif'; g.fillStyle = '#8fa2b4'; let t = sub; while (g.measureText(t).width > w - 16 && t.length > 4) t = t.slice(0, -2); g.fillText(t === sub ? t : t + '...', x + w / 2, y + 72); } }
  // the foot: what the flight under your pointer is about
  const gid = hk && EWT_GOAL[hk] ? hk : EWT.id && EWT_GOAL[EWT.id] ? EWT.id : null; g.textAlign = 'left';
  if (gid) { g.fillStyle = '#ffb347'; g.font = '700 26px Oxanium, sans-serif'; g.fillText(ewtName(gid).toUpperCase(), 22, 660); g.fillStyle = '#cfe6f5'; g.font = '500 24px Exo2, sans-serif';
    const words = EWT_GOAL[gid].split(' '), lines = ['']; for (const w of words) { const t = (lines[lines.length - 1] + ' ' + w).trim(); if (g.measureText(t).width > 850) lines.push(w); else lines[lines.length - 1] = t; }
    lines.slice(0, 7).forEach((l, i) => g.fillText(l, 22, 698 + i * 30)); }
  else { g.fillStyle = '#8fa2b4'; g.font = '500 24px Exo2, sans-serif'; g.fillText('Point at a flight to read what it is about.', 22, 680); g.fillText('TRAIN on the dash strip under the scope puts this away.', 22, 712); }
  trnT.needsUpdate = true; }
function trnToggle(v) { TRN.open = v ?? !TRN.open; trnPanel.visible = TRN.open; if (TRN.open) { trnPanel.position.set(0, 1.42, -2.78); trnPanel.lookAt(EYE); } TRN.key = ''; trnDraw(); log('training selector ' + (TRN.open ? 'opened' : 'closed')); }
function trnAct(k) { if (k === 'close') { trnToggle(false); return; }
  if (k === 'ins') { INS.on = !INS.on; try { localStorage.setItem('shofarIns', INS.on ? '1' : '0'); } catch (e) {} if ($('insbox')) $('insbox').checked = INS.on; say('EW instructor ' + (INS.on ? 'on' : 'off')); log('EW instructor ' + (INS.on ? 'on' : 'off') + ' (cockpit)'); if (!INS.on) insEnd('switched off'); else if (EWT.id) insStart(EWT.id); TRN.key = ''; trnDraw(); return; }
  if (k === 'end') { trnToggle(false); if (!EWT.id) { say('No training flight running'); return; } const far = S.pos.distanceTo(RNG.C) < 60000; ewtEnd('ended from the cockpit'); if (far) { reset(); say('Training ended. Back off Shilo.'); } else say('Training ended'); return; }
  if (k === 'dchase' || k === 'dthreat') { trnToggle(false); log('drill picked in the cockpit: ' + k.slice(1)); if (k === 'dchase') tcChase(); else tcThreat(); return; }   /* the two drills that lived on the test card until build BZ; their buttons are laid out in 12_xtrain_tac.js */
  trnToggle(false); log('training picked in the cockpit: ' + k); ewtStart(k); }
FN.push(['TRAIN', () => trnToggle(), () => TRN.open]); fnKey = ''; fnDraw();   /* the seventh button on the dash strip under the scope */
{ const f = ptTargets; ptTargets = function () { const L = f(); if (trnPanel.visible) { trnDraw(); L.unshift(trnPanel); } return L; }; }
{ const f = ptWhat; ptWhat = function (hit) { if (hit.object === trnPanel) { const u = hit.uv; if (!u) return null; const x = u.x * 900, y = (1 - u.y) * 900, b = TRN_B.find(([, bx, by, w, h]) => x >= bx && x < bx + w && y >= by && y < by + h);
      return b ? { key: 'trn:' + b[0], enter: trnDraw, act: () => trnAct(b[0]) } : { key: 'trn:', enter: trnDraw, act: () => {} }; }
    return f(hit); }; }
if (Q.has('debug')) window.__trn = { TRN, toggle: v => trnToggle(v), act: k => trnAct(k), img: () => { TRN.key = ''; trnDraw(); return trnC.toDataURL(); } };
