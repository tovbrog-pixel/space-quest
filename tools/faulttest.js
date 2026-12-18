// Build CJ checks (18 Dec 2026): the crash-proof frame loop. A fault in one frame is logged with its module and line and the next frame still draws;
// a fault that repeats every frame writes 5 lines and then one line when it clears; a display fault or one bad fighter cannot skip the damage update.
// node tools/faulttest.js
const { chromium } = require('playwright'); const path = require('path');
(async () => { const b = await chromium.launch({ executablePath: process.env.CHROME || '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 640, height: 360 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + path.join(__dirname, '..', 'dist', 'index.html') + '?q=0&debug'); await p.waitForFunction(() => document.getElementById('menu').style.display === 'flex', null, { timeout: 300000 });
  await p.click('#fly'); await p.waitForTimeout(4000);
  const ev = src => p.evaluate(x => __yeh.run(x), src); let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
  const frame = () => ev('FAULT.frame'), lines = re => ev(`LOG.filter(l => ${re}.test(l))`);
  const waitFrames = async n => { const f0 = await frame(); for (let i = 0; i < 120 && (await frame()) < f0 + n; i++) await p.waitForTimeout(250); return (await frame()) - f0; };
  // 1. Ctrl+Alt+F: one fault in the screens; the log names it with a module and line; frames carry on
  await p.keyboard.press('Control+Alt+KeyF'); const d1 = await waitFrames(20); const l1 = await lines('/Frame error \\(recovered\\) in screens/');
  ok(l1.length === 1, 'one test fault writes one line: ' + (l1[0] || '').slice(0, 200)); ok(/\| at .*\d\d_\w+\.js:\d+/.test(l1[0] || ''), 'the line names the source module and line'); ok(d1 >= 20, 'frames carry on after the fault (' + d1 + ' more)');
  // 2. Ctrl+Alt+Shift+F: a fault on every screens draw; 5 lines then quiet, frames carry on; stopping it logs one cleared line
  await p.keyboard.press('Control+Alt+Shift+KeyF'); const d2 = await waitFrames(60); const l2 = await lines('/Frame error \\(recovered\\) in screens/');
  ok(l2.length === 1 + 5, 'a repeating fault writes 5 lines, then stays quiet (' + (l2.length - 1) + ' lines over ' + d2 + ' frames)'); ok(/quiet until it clears/.test(l2[l2.length - 1]), 'the fifth line says it goes quiet');
  await p.keyboard.press('Control+Alt+Shift+KeyF'); await waitFrames(30); const l3 = await lines('/Frame error cleared in screens/'); ok(l3.length === 1, 'stopping it logs: ' + (l3[0] || '-'));
  // 3. a display fault (HUD throws every frame) and one bad fighter cannot skip the damage update or the other fighters
  const r = JSON.parse(await ev(`(() => { window.__ft = { dmg: 0, ai: 0, bad: null }; const d0 = updateDamage, a0 = aiFighter, h0 = drawHud; window.__ftRestore = () => { updateDamage = d0; aiFighter = a0; drawHud = h0; };
    updateDamage = dt => { __ft.dmg++; d0(dt); }; aiFighter = (e, dt) => { if (!__ft.bad) __ft.bad = e; if (e === __ft.bad) throw new Error('bad fighter'); __ft.ai++; a0(e, dt); }; drawHud = () => { throw new Error('hud boom'); };
    return JSON.stringify({ fighters: ENTS.filter(e => e.kind === 'fighter').length, paused }); })()`));
  const n3 = await waitFrames(40); const c = JSON.parse(await ev(`JSON.stringify(__ft.bad ? { dmg: __ft.dmg, ai: __ft.ai } : { dmg: __ft.dmg, ai: -1 })`));
  ok(c.dmg >= n3 - 2, 'with the HUD and one fighter failing every frame, damage still ran ' + c.dmg + ' times in ' + n3 + ' frames');
  ok(r.fighters < 2 || c.ai > 0, 'the other ' + (r.fighters - 1) + ' fighters still ran their AI (' + c.ai + ' calls)');
  const hud = await lines('/Frame error \\(recovered\\) in hud/'), ai = await lines('/Frame error \\(recovered\\) in ai/'); ok(hud.length === 5 && ai.length === 5, 'hud and ai each wrote 5 lines (' + hud.length + ', ' + ai.length + ')');
  await ev('__ftRestore()');
  // 4. a fault in the scene draw falls to the outer catch, which still renders the frame
  await ev(`(() => { const d0 = drawScene; let n = 0; drawScene = c => { if (n++ < 3) throw new Error('draw boom'); drawScene = d0; d0(c); }; })()`); const d4 = await waitFrames(20);
  const fr = await lines('/Frame error \\(recovered\\) in frame: draw boom/'); ok(fr.length === 3 && d4 >= 20, 'a scene draw fault is caught by the outer guard (' + fr.length + ' lines), frames carry on');
  const perf = await lines('/faults caught/'); ok(perf.length > 0, 'the 5 s frame line counts faults: ' + (perf[0] || '').replace(/^.*(, \d+ faults caught).*$/, '$1'));
  ok(errs.length === 0, 'no uncaught page errors' + (errs.length ? ': ' + errs.slice(0, 3).join(' | ') : ''));
  console.log(bad ? bad + ' FAILED' : 'PASS'); await b.close(); process.exit(bad ? 1 : 0); })();
