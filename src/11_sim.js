// ---------- simulation: the player's ship state, start points, the current target and the head-up message line ----------
const S = { pos: new THREE.Vector3(), q: new THREE.Quaternion(), vel: new THREE.Vector3(), w: new THREE.Vector3(), thr: 0.35, spd: 0, boost: 1, boosting: false,
  cruise: 0, cruiseOn: false, lane: null, emcon: true, jam: false, decoys: 6, shield: 1, armor: 1, assist: true };
const START = [
  { id: 'off', name: 'Off Shilo Station', pos: [300, 250, 3800], look: [0, 0, 0], thr: 0.3 },
  { id: 'arm', name: 'Benayahu at the docking arm', pos: [2350, -560, 420], look: [2162, -768, 0], thr: 0.1 },
  { id: 'bs', name: 'Beside the Yehoshua', pos: [800, 1650, -4700], look: [2600, 1500, -5400], thr: 0.4 },
  { id: 'gate', name: 'Lane gate one', pos: [LANE_S.x - LANE_D.x * 1500, LANE_S.y - LANE_D.y * 1500 + 60, LANE_S.z - LANE_D.z * 1500], look: [LANE_S.x, LANE_S.y, LANE_S.z], thr: 0.5 },
  { id: 'gilad', name: 'Above Gilad, lane end', pos: [LANE_E.x, LANE_E.y, LANE_E.z], look: [PC.x, PC.y, PC.z], thr: 0.4 } ];
// VR resolution: the share of Link's requested picture size the game draws, per side. 0.75 since 7 Dec 2026: at 100% (4160 x 2096) the RTX 4060 drew about 30 frames a second.
let vrRes = (() => { try { const v = +localStorage.getItem('shofarVRres'); return [1, 0.75, 0.5].includes(v) ? v : 0.75; } catch (e) { return 0.75; } })();
let pitchInv = (() => { try { return localStorage.getItem('shofarInv') === '1'; } catch (e) { return false; } })();   /* INVERT PITCH, right stick only */
let startId = (() => { try { return localStorage.getItem('shofarStart') || 'off'; } catch (e) { return 'off'; } })();
function reset() { const st = START.find(s => s.id === startId) || START[0]; S.pos.set(...st.pos); const m = new THREE.Matrix4().lookAt(S.pos, new THREE.Vector3(...st.look), new THREE.Vector3(0, 1, 0));
  S.q.setFromRotationMatrix(m); S.thr = st.thr; S.spd = st.thr * 260; S.vel.set(0, 0, -1).applyQuaternion(S.q).multiplyScalar(S.spd); S.w.set(0, 0, 0); S.assist = true; S.lane = null; S.cruiseOn = false; S.cruise = 0; S.boost = 1; }
// ----- targeting -----
let target = null; const _tv = new THREE.Vector3(), _cv = new THREE.Vector3();
function worldPos(o, out) { return o.getWorldPosition(out); }
let msg = '', msgT = 0; function say(t) { msg = t; msgT = 4; }
