// ---------- procedural worn-metal textures (seamless tiles) ----------
let SEED = 1;
function rnd() { SEED = (SEED * 16807) % 2147483647; return (SEED - 1) / 2147483646; }
function h2(x, y, s) { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function pnoise(x, y, px, py, s) { // periodic value noise
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const X0 = ((xi % px) + px) % px, Y0 = ((yi % py) + py) % py, X1 = (X0 + 1) % px, Y1 = (Y0 + 1) % py;
  const a = h2(X0, Y0, s), b = h2(X1, Y0, s), c = h2(X0, Y1, s), d = h2(X1, Y1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
function pfbm(x, y, px, py, oct, s) { let f = 0, a = 0.5, n = 0; for (let i = 0; i < oct; i++) { f += a * pnoise(x, y, px, py, s + i * 17); n += a; x *= 2; y *= 2; px *= 2; py *= 2; a *= 0.5; } return f / n; }
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function hullTextures(N, seed, opt = {}) {
  SEED = seed * 7919 + 13;
  const plate = new Int32Array(N * N), edge = new Float32Array(N * N).fill(99);
  // rows of plates with random heights and widths; every row wraps, so the tile is seamless
  const rows = []; let y = 0; const minH = N / (opt.rowsMax || 10), maxH = N / (opt.rowsMin || 5);
  while (y < N) { let h = Math.round(minH + rnd() * (maxH - minH)); if (N - (y + h) < minH) h = N - y; rows.push([y, h]); y += h; }
  let id = 0; const plateVal = [], plateRough = [], hatch = [];
  for (const [ry, rh] of rows) {
    const off = Math.floor(rnd() * N); let x = 0; const minW = N / 7, maxW = N / 2.6;
    while (x < N) { let w = Math.round(minW + rnd() * (maxW - minW)); if (N - (x + w) < minW) w = N - x;
      { const r = rnd(); plateVal[id] = r < 0.05 ? 0.84 : r > 0.96 ? 1.06 : 0.94 + rnd() * 0.06; } plateRough[id] = 0.45 + rnd() * 0.15;
      hatch[id] = rnd() < 0.22 ? [x + off + w * 0.2, ry + rh * 0.25, w * (0.25 + rnd() * 0.3), rh * (0.3 + rnd() * 0.3)] : null;
      for (let yy = ry; yy < ry + rh; yy++) for (let xx = x; xx < x + w; xx++) {
        const X = (xx + off) % N, i = yy * N + X; plate[i] = id;
        edge[i] = Math.min(xx - x, x + w - 1 - xx, yy - ry, ry + rh - 1 - yy);
      }
      id++; x += w; }
  }
  const alb = new Uint8Array(N * N * 4), det = new Uint8Array(N * N * 4);
  const P = 8, gs = opt.grime ?? 1, cs = opt.chips ?? 1, rv = 18;   // rivet spacing in px
  const sd = opt.seam ?? 1;   // seam strength: groove depth, dark line and seam dirt all scale with it. 1 for the hulls; the cockpit uses a fainter set
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = j * N + i, u = i / N * P, v = j / N * P, pid = plate[k], e = edge[k];
    let hgt = 1 - 0.55 * sd * (1 - sstep(0, 1.0, e));                                   // seams: a fine scribed line. Before 6 Dec 2026 the groove was 3.2 px a side, two and a half times this.
    const hc = hatch[pid]; if (hc) { const hx = ((i - hc[0]) % N + N) % N, hy = j - hc[1]; const he = Math.min(hx, hc[2] - hx, hy, hc[3] - hy); if (he > -1 && he < 1.6 && hx < hc[2] + 1 && hy < hc[3] + 1) hgt *= 1 - 0.65 * sd; }
    if (e > 2.4 && e < 3.6 && ((i + j) % rv) < 1) hgt += 0.14; // rivet heads: single dots, half as proud
    const big = pfbm(u * 0.5, v * 0.5, P * 0.5, P * 0.5, 3, seed + 3);
    const streak = pfbm(u * 3, v * 0.75, 24, 6, 4, seed + 9);
    const fine = pfbm(u * 6, v * 6, P * 6, P * 6, 3, seed + 21);
    const seamG = 1 - sstep(0, 2.5, e);   /* dirt hugs the seam in a narrow line; it used to spread 9 px either side and made every joint a dark band */
    let grime = clamp((sstep(0.52, 0.8, streak) * 0.6 + seamG * 0.12 * sd + sstep(0.62, 0.9, big) * 0.2) * gs, 0, 1);
    const chipN = pfbm(u * 3, v * 3, P * 3, P * 3, 4, seed + 31);
    const nearE = 1 - sstep(1, 3.5, e); let chip = cs > 0 ? sstep(0.6, 0.7, chipN) * nearE * cs + sstep(0.8, 0.84, chipN) * 0.5 * cs : 0;
    let a = plateVal[pid] * (0.97 + 0.06 * fine) * (0.93 + 0.14 * big);
    if (e < 0.6) a *= 1 - 0.2 * sd;   /* the seam's dark line: thinner and lighter */
    const rough = clamp(plateRough[pid] + (fine - 0.5) * 0.12 + grime * 0.18 - chip * 0.22, 0.12, 1);
    const p = k * 4; const g = clamp(a, 0, 1) * 255;
    alb[p] = g; alb[p + 1] = g * 0.99; alb[p + 2] = g * 0.97; alb[p + 3] = 255;
    det[p] = rough * 255; det[p + 1] = clamp(hgt * 0.94 + fine * 0.06, 0, 1) * 255; det[p + 2] = grime * 255; det[p + 3] = clamp(chip, 0, 1) * 255;
  }
  const mk = (d, srgb) => { const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  return { alb: mk(alb, true), det: mk(det, false) };
}

// small canvas helpers for stripes, windows and decals
function canvasTex(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function wornAlpha(g, w, h, amt = 0.18) { // scuffs paint decals so they never look new
  const id = g.getImageData(0, 0, w, h), d = id.data; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4;
    const n = pfbm(x / w * 12, y / h * 12, 12, 12, 3, 77); if (n > 1 - amt) d[i + 3] *= sstep(1, 1 - amt, n) * 0.6; d[i + 3] *= 0.88; }
  g.putImageData(id, 0, 0); }
