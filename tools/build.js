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
const html = fs.readFileSync(path.join(src, 'shell.html'), 'utf8').replace('%%THREE%%', () => three).replace('%%MAIN%%', () => main);
for (const d of ['dist', 'dist/artifact']) fs.mkdirSync(path.join(root, d), { recursive: true });
fs.writeFileSync(path.join(root, 'dist/index.html'), html);
fs.writeFileSync(path.join(root, 'dist/artifact/index.html'), html);      // the hosted copy is the same single file now
console.log('built dist/index.html', (html.length / 1024).toFixed(0) + ' KB from', parts.length, 'modules');
