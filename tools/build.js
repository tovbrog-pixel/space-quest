// Builds dist/index.html: one self-contained page. three.js is wrapped in a function scope inside the same module script,
// so the page needs no blob: URLs or module imports and opens anywhere: from disk, in a preview pane, or as a hosted artifact.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), src = path.join(root, 'src');
let three = fs.readFileSync(path.join(root, 'node_modules/three/build/three.module.min.js'), 'utf8');
const m = three.match(/export\s*\{([^}]*)\}\s*;?\s*$/); if (!m) throw new Error('no export list found in three.js');
const map = m[1].split(',').map(x => x.trim()).filter(Boolean).map(x => { const p = x.split(/\s+as\s+/); return `${p[1] || p[0]}:${p[0]}`; }).join(',');
if (/^\s*import[\s{*]/m.test(three.slice(0, 2000))) throw new Error('three.js bundle has imports; use the standalone build');
three = 'const THREE=(()=>{' + three.slice(0, m.index) + '\nreturn Object.freeze({' + map + '});})();';
const parts = fs.readdirSync(src).filter(f => /^\d\d_.*\.js$/.test(f)).sort();
const main = parts.map(f => `// ===== ${f} =====\n` + fs.readFileSync(path.join(src, f), 'utf8')).join('\n');
for (const [n, s] of [['three', three], ['main', main]]) if (/<\/script/i.test(s)) throw new Error(n + ' contains a closing script tag');
// radio lines and voices: the offline page carries every mp3 inside it; the hosted copy fetches them from audio/ beside index.html
const L = JSON.parse(fs.readFileSync(path.join(src, 'lines.json'), 'utf8')), adir = path.join(root, 'audio');
const ids = Object.keys(L.lines), missing = ids.filter(id => !fs.existsSync(path.join(adir, id + '.mp3'))); if (missing.length) throw new Error('missing voices: ' + missing.join(' '));
const data = v => `const LINES=${JSON.stringify(L.lines)};\nconst AMBIENT=${JSON.stringify(L.ambient)};\nconst VOICE_DATA=${v};`;
const embed = JSON.stringify(Object.fromEntries(ids.map(id => [id, fs.readFileSync(path.join(adir, id + '.mp3')).toString('base64')])));
const page = d => fs.readFileSync(path.join(src, 'shell.html'), 'utf8').replace('%%THREE%%', () => three).replace('%%DATA%%', () => d).replace('%%MAIN%%', () => main);
for (const d of ['dist', 'dist/artifact/audio']) fs.mkdirSync(path.join(root, d), { recursive: true });
const html = page(data(embed)); fs.writeFileSync(path.join(root, 'dist/index.html'), html);
fs.writeFileSync(path.join(root, 'dist/artifact/index.html'), page(data('{}')));
for (const id of ids) fs.copyFileSync(path.join(adir, id + '.mp3'), path.join(root, 'dist/artifact/audio', id + '.mp3'));
console.log('built dist/index.html', (html.length / 1024).toFixed(0) + ' KB from', parts.length, 'modules');
