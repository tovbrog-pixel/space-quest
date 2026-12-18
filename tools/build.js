// Builds dist/index.html: one self-contained page. three.js is wrapped in a function scope inside the same module script,
// so the page needs no blob: URLs or module imports and opens anywhere: from disk, in a preview pane, or as a hosted artifact.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), src = path.join(root, 'src');
let three = fs.readFileSync(path.join(root, 'node_modules/three/build/three.module.min.js'), 'utf8');
const m = three.match(/export\s*\{([^}]*)\}\s*;?\s*$/); if (!m) throw new Error('no export list found in three.js');
const map = m[1].split(',').map(x => x.trim()).filter(Boolean).map(x => { const p = x.split(/\s+as\s+/); return `${p[1] || p[0]}:${p[0]}`; }).join(',');
if (/^\s*import[\s{*]/m.test(three.slice(0, 2000))) throw new Error('three.js bundle has imports; use the standalone build');
three = 'const THREE=(()=>{' + three.slice(0, m.index) + '\nreturn Object.freeze({' + map + '});})();';
// Headset route: three.js r170 hands the headset a WebXR projection layer whenever the browser offers the Layers interface. On Edge and Chrome over
// Meta Horizon Link (Quest 3S, Dec 2026) that route never delivers a frame: the session opens, the headset shows its loading circle, and the page hangs.
// r128, which the SPAD sim uses, has only the classic XRWebGLLayer route, and that one works. Force the classic route in the bundled copy.
{ const re = /void 0===(\w+)\.renderState\.layers/g, hits = three.match(re) || []; if (hits.length !== 1) throw new Error('headset route patch: expected 1 match in three.js, found ' + hits.length);
  three = three.replace(re, '!0'); }
const parts = fs.readdirSync(src).filter(f => /^\d\d_.*\.js$/.test(f)).sort();
const main = parts.map(f => `// ===== ${f} =====\n` + fs.readFileSync(path.join(src, f), 'utf8')).join('\n');
for (const [n, s] of [['three', three], ['main', main]]) if (/<\/script/i.test(s)) throw new Error(n + ' contains a closing script tag');
// radio lines and voices: the offline page carries every mp3 inside it; the hosted copy fetches them from audio/ beside index.html
const L = JSON.parse(fs.readFileSync(path.join(src, 'lines.json'), 'utf8')), adir = path.join(root, 'audio');
const ids = Object.keys(L.lines), missing = ids.filter(id => !fs.existsSync(path.join(adir, id + '.mp3'))); if (missing.length) throw new Error('missing voices: ' + missing.join(' '));
const data = (v, tour = false) => `const TOUR_BUILD=${tour};\nconst LINES=${JSON.stringify(L.lines)};\nconst AMBIENT=${JSON.stringify(L.ambient)};\nconst VOICE_DATA=${v};`;
const embed = JSON.stringify(Object.fromEntries(ids.map(id => [id, fs.readFileSync(path.join(adir, id + '.mp3')).toString('base64')])));
// Cockpit typefaces ride inside the page so the screens read the same offline, in the headset, and in the test renders. Exo2 regular uses the 500 cut for legibility on small text.
const face = (fam, w, file) => `@font-face{font-family:${fam};font-weight:${w};font-style:normal;font-display:block;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(root, 'fonts', file)).toString('base64')}) format('woff2')}`;
const fonts = [['Oxanium', 500, 'oxanium-latin-500'], ['Oxanium', 600, 'oxanium-latin-600'], ['Oxanium', 700, 'oxanium-latin-700'], ['Exo2', 400, 'exo-2-latin-500'], ['Exo2', 600, 'exo-2-latin-600'], ['Exo2', 700, 'exo-2-latin-700']].map(f => face(f[0], f[1], f[2] + '-normal.woff2')).join('\n');
const page0 = d => fs.readFileSync(path.join(src, 'shell.html'), 'utf8').replace('%%FONTS%%', () => fonts).replace('%%THREE%%', () => three).replace('%%DATA%%', () => d).replace('%%MAIN%%', () => main);
// CJ: the page line where each source module starts, in a small script after the main one (so no line above it moves). A caught frame fault names its
// module and line from this (faultWhere in src/00_boot.js), so the flight record says 11_war.js:162 where the stack alone says index.html:48210.
const page = d => { const h = page0(d), at = [], lines = h.split('\n'); for (let i = 0; i < lines.length; i++) { const m = /^\/\/ ===== (\S+\.js) =====$/.exec(lines[i]); if (m && m[1] === parts[at.length]) at.push([i + 2, m[1]]); }
  if (at.length !== parts.length) throw new Error('source map: found ' + at.length + ' module markers for ' + parts.length + ' modules');
  return h.replace(/<\/body><\/html>\s*$/, () => '<script>window.SHOFAR_SRC=' + JSON.stringify(at) + ';</script>\n</body></html>\n'); };
for (const d of ['dist', 'dist/artifact/audio']) fs.mkdirSync(path.join(root, d), { recursive: true });
const html = page(data(embed)); fs.writeFileSync(path.join(root, 'dist/index.html'), html);
// the guided tour (src/14_ztour.js): the same game in one page of its own, with its own title, that flies a guest round the sights on autopilot
{ const t = page(data(embed, true)).replace(/<title>[^<]*<\/title>/, '<title>Shofar: The Tour</title>'); fs.writeFileSync(path.join(root, 'dist/tour.html'), t); console.log('built dist/tour.html', (t.length / 1024).toFixed(0) + ' KB'); }
fs.writeFileSync(path.join(root, 'dist/artifact/index.html'), page(data('{}')));
for (const id of ids) fs.copyFileSync(path.join(adir, id + '.mp3'), path.join(root, 'dist/artifact/audio', id + '.mp3'));
console.log('built dist/index.html', (html.length / 1024).toFixed(0) + ' KB from', parts.length, 'modules');
