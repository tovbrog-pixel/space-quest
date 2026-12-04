// Builds dist/index.html: one self-contained page with three.js inlined, so it runs offline and as an artifact.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), src = path.join(root, 'src');
const three = fs.readFileSync(path.join(root, 'node_modules/three/build/three.module.min.js'), 'utf8');
const parts = fs.readdirSync(src).filter(f => /^\d\d_.*\.js$/.test(f)).sort();
const main = parts.map(f => `// ===== ${f} =====\n` + fs.readFileSync(path.join(src, f), 'utf8')).join('\n');
for (const [n, s] of [['three', three], ['main', main]]) if (/<\/script/i.test(s)) throw new Error(n + ' contains a closing script tag');
const html = fs.readFileSync(path.join(src, 'shell.html'), 'utf8').replace('%%THREE%%', () => three).replace('%%MAIN%%', () => main);
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist/index.html'), html);
// artifact build: three.js beside the page as its own file, since the hosted frame loads a page's own files but not blob: scripts
const shell = fs.readFileSync(path.join(src, 'shell.html'), 'utf8').replace('<script type="text/plain" id="three-src">%%THREE%%</script>\n', '').replace('%%MAIN%%', () => main);
fs.mkdirSync(path.join(root, 'dist/artifact'), { recursive: true }); fs.writeFileSync(path.join(root, 'dist/artifact/index.html'), shell);
fs.copyFileSync(path.join(root, 'node_modules/three/build/three.module.min.js'), path.join(root, 'dist/artifact/three.module.min.js'));
console.log('built dist/index.html', (html.length / 1024).toFixed(0) + ' KB from', parts.length, 'modules');
