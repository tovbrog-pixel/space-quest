// Regression replay for the core-cleanup branch.
// Usage: node tools/replay/rep.mjs <tag> [seed] [page]. Runs a scripted flight in replay mode (fixed random numbers, fixed time step)
// and writes every state dump to tools/replay/out/<tag>.txt. check.sh runs seeds 7 and 11 and compares them with tools/replay/baseline/.
// Needs Playwright (npm i -D playwright, or set PLAYWRIGHT to its index.mjs) and a Chrome (set CHROME, default /usr/bin/google-chrome).
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..');
const { chromium } = await import(process.env.PLAYWRIGHT || 'playwright').catch(() => import('/opt/npm-tools/node_modules/playwright/index.mjs'));
const tag = process.argv[2] || 'run', seed = process.argv[3] || '7', file = process.argv[4] || path.join(root, 'dist/index.html');
fs.mkdirSync(path.join(here, 'out'), { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1000, height: 640 } });
await page.route(/^https?:/, r => r.abort()); const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.addInitScript(() => { try { localStorage.clear(); } catch (e) {} });
await page.goto('file://' + file + '?q=0&debug&replay=' + seed, { waitUntil: 'commit' });
await page.waitForFunction(() => document.getElementById('menu')?.style.display === 'flex' && window.__rep, null, { timeout: 240000 });
await page.evaluate(() => { document.getElementById('tutbox').checked = false; const v = document.getElementById('voicebox'); if (v) v.checked = false; });
const out = []; let tick = 0; const t0 = Date.now();
const ev = (f, a) => page.evaluate(f, a);
const run = async n => { while (n > 0) { const k = Math.min(36, n); await ev(k => __rep.step(k), k); tick += k; n -= k; out.push('#' + tick + '\n' + await ev(() => __rep.dump())); } };
const key = async (c, d) => ev(([c, d]) => __rep.key(c, d), [c, d]);
const hold = async (c, n) => { await key(c, true); await run(n); await key(c, false); };
const tap = async c => { await key(c, true); await key(c, false); };
const call = async n => ev(n => __rep.call(n), n);
const S = 72;
await ev(() => __rep.start()); await run(2 * S);
await hold('KeyW', 2 * S); await run(3 * S);                         // throttle up and fly out of the bay
await hold('ArrowUp', S); await hold('ArrowRight', S); await hold('KeyD', S / 2); await run(2 * S);
await tap('KeyT'); await tap('KeyX'); await run(20 * S);               // target nearest, intercept
await tap('KeyX'); await call('raid'); await run(4 * S);               // raid
for (let i = 0; i < 5; i++) { await call('stage'); await call('hostile'); await call('missile'); await run(S); await call('stage'); await hold('Space', 3 * S); await run(4 * S); }
await tap('KeyX'); await tap('KeyU'); await hold('KeyW', S); await hold('ArrowLeft', S); await run(4 * S); await hold('KeyS', 4 * S); await tap('KeyU'); await run(2 * S);   // assist off: coast, turn, brake
await tap('KeyJ'); await tap('KeyE'); await tap('KeyN'); await run(3 * S); await tap('KeyJ'); await tap('KeyE');
await tap('KeyC'); await run(6 * S); await tap('KeyC'); await run(2 * S);   // cruise
await call('friendly'); await tap('KeyX'); await run(25 * S);         // join a friendly
await hold('Tab', 3 * S); await run(10 * S);
out.push('LOG\n' + await ev(() => __rep.log()));
fs.writeFileSync(path.join(here, 'out', tag + '.txt'), out.join('\n'));
console.log(tag, 'ticks', tick, 'secs', ((Date.now() - t0) / 1000).toFixed(0), 'errors', errs.length, errs.slice(0, 3).join(' | '));
await browser.close();
