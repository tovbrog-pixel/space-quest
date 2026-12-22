// ---------- build CL: a livery for each large hull (the shader part is in 02_material.js) ----------
// Tov, 22 Dec 2026: "What about improving the look of the game?", "Go-ahead and put it all in cl". Until CK, Shilo and every warship shared one grey, with plates sized for a
// 1,800 m ship on a 240 m one. Each hull now has its own paint, trim colour, plate size and cabin windows:
//   Shilo: warm limestone and slate blocks, blue bands.   Benayahu (240 m): pale blue-grey, tekhelet bow bands.   Yoav (900 m): dark olive slate with gold.   Yehoshua (1,800 m): ivory, wide tekhelet with a gold edge.
const LIVERY = {
  frigate: L => { const H = L * 0.15; return { scale: 13, hull: 0x8b9aa7, dark: 0x3b4650, trim: 0x2f63ad, band: 0x2f63ad, lv: { paint2: 0x71808d, plate: 11, share: 0.16, deck: 0.74, win: [1.5, 2.2, 0.62, 2.0],
    bands: [[-0.33 * L, 3.2, 0.9, 1], [-0.295 * L, 1.1, 0.9, 1], [0.40 * L, 2.4, 0, 1]], boxes: [[H * 0.25, H * 0.46, -0.16 * L, 0.42 * L], [H * 0.52, H * 1.3, 0.13 * L, 0.27 * L], [-H * 0.44, -H * 0.30, -0.05 * L, 0.36 * L]] } }; },
  cruiser: L => { const H = L * 0.125; return { scale: 26, hull: 0x6d756b, dark: 0x30363a, trim: 0xc08a2e, band: 0xc08a2e, lv: { paint2: 0x565f5c, plate: 26, share: 0.24, deck: 0.7, win: [2.6, 3.6, 0.6, 2.0],
    bands: [[-0.30 * L, 7, 0.7, 1], [-0.275 * L, 2.4, 0.7, 1], [0.41 * L, 6, 0, 1]], boxes: [[H * 0.25, H * 0.47, -0.18 * L, 0.42 * L], [H * 0.52, H * 1.36, 0.15 * L, 0.28 * L], [-H * 0.45, -H * 0.30, -0.12 * L, 0.38 * L]] } }; },
  battle: L => { const H = L * 0.12; return { scale: 40, hull: 0xada99c, dark: 0x434a55, trim: 0x2f63ad, band: 0x2f63ad, lv: { paint2: 0x8b8e8d, plate: 44, share: 0.2, deck: 0.72, win: [3.4, 4.4, 0.6, 2.1],
    bands: [[-0.27 * L, 17, 0.5, 1], [-0.248 * L, 3.5, 0.5, 0.75], [0.42 * L, 14, 0, 1]], boxes: [[H * 0.25, H * 0.47, -0.2 * L, 0.43 * L], [H * 0.8, H * 1.62, 0.14 * L, 0.26 * L], [-H * 0.46, -H * 0.29, -0.16 * L, 0.40 * L]] } }; } };
function livMats(c, ax = 0) { const f = c.scale / 42, mk = (paint, o, lv) => hullMat({ paint, scale: c.scale, big: true, macro: 0.05, grime: 0.36, chip: 0.32, bump: 0.014 * f, metal: 0.42, rough: 0.68, env: 1.25, ...o, livery: lv && { ...c.lv, ax, trim: c.band, ...lv } });
  // the dark parts and the trim are plain paint at the ship's own plate size, so they cost no more than before
  return { hull: mk(c.hull, {}, {}), dark: mk(c.dark, { metal: 0.6, rough: 0.6, grime: 0.42 }), trim: mk(c.trim, { chip: 0.6, metal: 0.4 }) }; }
function livApply(o, c) { const m = livMats(c), map = new Map([[M.capHull, m.hull], [M.capDark, m.dark], [M.capTek, m.trim]]); o.traverse(x => { if (x.isMesh && map.has(x.material)) x.material = map.get(x.material); }); }
livApply(benayahu, LIVERY.frigate(240)); livApply(yoav, LIVERY.cruiser(900)); livApply(yehoshua, LIVERY.battle(1800));
// Shilo: only her own large parts change; shuttles and carts parked aboard keep the plain station paint
{ const c = { scale: 58, hull: 0xaea798, dark: 0x474d55, trim: 0x2f63ad, band: 0x2f63ad, lv: { paint2: 0x74828d, plate: 74, share: 0.26, deck: 0.86, win: [4.2, 5.2, 0.58, 2.0],
    bands: [[-640, 9, 0, 1], [-2480, 12, 0, 1], [2470, 14, 0, 1]], boxes: [[-140, 140, -2692, -2430], [-500, 500, 1586, 1714], [-150, 150, 2420, 2744]] } };
  const m = livMats(c, 1), map = new Map([[M.stn, m.hull], [M.stnDark, m.dark]]);
  station.traverse(x => { if (!x.isMesh || !map.has(x.material)) return; x.geometry.boundingSphere || x.geometry.computeBoundingSphere(); if (x.geometry.boundingSphere.radius > 60) x.material = map.get(x.material); }); }
