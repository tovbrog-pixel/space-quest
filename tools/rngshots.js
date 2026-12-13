// Stills of Gilgal (build BV): outside from the box, the hangar mouth, and inside on the pad. node tools/rngshots.js -> renders/rng/
const { chromium } = require('playwright'); const path = require('path'), fs = require('fs');
const OUT = path.join(__dirname, '..', 'renders', 'rng'); fs.mkdirSync(OUT, { recursive: true });
(async () => { const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.join(__dirname, '..', 'dist', 'index.html') + '?q=1&debug&shot=none'); await p.waitForFunction(() => window.__ready, null, { timeout: 300000 });
  const ev = src => p.evaluate(x => __yeh.run(x), src);
  const still = async (name, src) => { const d = await ev(`(() => { ${src}; placeWorld(); camera.position.set(0,0,0); camera.quaternion.identity(); scene.updateMatrixWorld(true); renderer.render(scene, camera); return renderer.domElement.toDataURL('image/png'); })()`);
    fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(d.split(',')[1], 'base64')); console.log('still', name); };
  const look = (pos, at) => `clockT = 600; updatePlanet(clockT); S.pos.copy(${pos}); S.q.setFromRotationMatrix(new THREE.Matrix4().lookAt(S.pos, ${at}, new THREE.Vector3(0, 1, 0))); camera.fov = 70; camera.updateProjectionMatrix(); cockpit.visible = false; gidon.visible = false; hud.visible = false;`;
  const L = (x, y, z) => `rSim(new THREE.Vector3(${x}, ${y}, ${z}), new THREE.Vector3())`;
  await still('gilgal_outside', look(L(-260, 120, -520), L(0, 20, 60)));
  await still('gilgal_mouth_open', `RB.door = 1; rDoorPose(1); ` + look(L(30, 8, -420), L(0, -6, 0)));
  await still('gilgal_inside', `RB.door = 0; rDoorPose(0); ` + look(L(-30, 0, -70), L(10, -10, 60)));
  console.log('errors:', errs.slice(0, 3)); await b.close(); })();
