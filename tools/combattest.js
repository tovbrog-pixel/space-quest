// Combat check: spawn a raid, fast-forward the fight with the player chasing and shooting the nearest raider, and report what happened.
const { chromium } = require('playwright'); const path = require('path');
(async () => { const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 480, height: 270 } }); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('file://' + path.join(__dirname, '..', 'dist', 'index.html') + '?q=0&debug'); await p.waitForFunction(() => document.getElementById('menu').style.display === 'flex', null, { timeout: 120000 });
  await p.click('#fly'); await p.waitForTimeout(2000);
  const r = await p.evaluate(() => { const d = __dbg, S = d.S, log = []; d.spawnRaid(); const V = S.pos.constructor;
    const raiders = () => d.ENTS.filter(e => e.fac === 'mid'); S.pos.copy(raiders()[0].obj.position).add(new V(0, 300, 2500)); S.vel.set(0, 0, 0);
    let shots = 0, steps = 0; const dt = 0.05;
    for (let t = 0; t < 90; t += dt) { steps++;
      const live = raiders().filter(e => !e.dead && !e.gone); if (!live.length) break;
      const tg = live.sort((a, b) => a.obj.position.distanceTo(S.pos) - b.obj.position.distanceTo(S.pos))[0];
      const dir = tg.obj.position.clone().addScaledVector(tg.vel, tg.obj.position.distanceTo(S.pos) / 1100).sub(S.pos).normalize();
      S.q.setFromUnitVectors(new V(0, 0, -1), dir); const dist = tg.obj.position.distanceTo(S.pos); S.vel.copy(dir).multiplyScalar(dist > 500 ? 200 : 60); S.pos.addScaledVector(S.vel, dt);
      if (dist < 1500) { d.playerFire(dt, true); shots++; } else d.playerFire(dt, false);
      d.updateWar(dt); d.updateTraffic(dt);
      if (Math.round(t * 20) % 200 === 0) log.push(`t${t.toFixed(0)} raiders ${live.length} hp ${live.map(e => Math.round(e.hl)).join('/')} me sh ${S.shield.toFixed(2)} ar ${S.armor.toFixed(2)} kinor ${d.ENTS.filter(e => e.fac === 'isr' && e.kind === 'fighter').map(e => e.st + (e.tgt ? '>' + (e.tgt.isPlayer ? 'me' : e.tgt.contact && e.tgt.contact.name) : '')).join(',')}`); }
    log.push(`end: kills ${S.kills} money ${S.money} shots ${shots} raiders left ${raiders().filter(e => !e.dead && !e.gone).length} fled ${raiders().filter(e => e.gone).length} dead ${S.dead ? 'yes' : 'no'} bolts ${d.bolts.length}`);
    return log; });
  console.log(r.join('\n')); console.log('errors:', errs.slice(0, 5)); await b.close(); })();
