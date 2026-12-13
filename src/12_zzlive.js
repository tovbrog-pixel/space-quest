// ===== BRIEF AS A FILE, AND THE LIVE NOTEBOOK (build BL, 12 Dec 2026) =====
// Tov, 12 Dec ("so, do both"):
//  1. The game reads brief.md from the picked record folder (Downloads\Shofar) when it starts and again every minute. The designer keeps that file
//     current through the laptop folder, so the in-game Claude gets the latest notes with no new build. The brief built into this file stays as the base.
//  2. A shared notebook in flight. The game writes its log to "Live\flight log.txt" in that folder every LIVE_T.write seconds. The designer, watching
//     that file, writes lines into "Live\claude says.md"; each new line there is spoken once on the radio in Claude's voice and goes into the log.
// Everything here runs off a timer, away from the frame loop, one file job at a time, and every failure is swallowed: a slow or missing folder can
// never stall the game. With no folder picked, or no permission, nothing here runs and the built-in brief is used.
const LIVE_T = { tick: 5, brief: 60, says: 20, write: 15, briefMax: 12000, intentMax: 16000, sayMax: 320 };
const LIVE = { intent: '', intentOn: true, brief: '', briefAt: 0, briefT: -1e9, saysT: -1e9, writeT: -1e9, wrote: 0, said: new Set(), first: true, busy: false, on: false, writes: 0, err: '' };
/* BM (Tov, 12 Dec: let the in-game Claude know the game's intent from the design talks): intent.md, beside brief.md, holds his goals, decisions and rules,
   distilled by the designer from the project notes. It goes at the head of the brief, in the cached system text. The start-page tick "Design intent" turns it off. */
function noteBrief() { return (LIVE.intentOn && LIVE.intent ? 'DESIGN INTENT (file intent.md: what Tov wants from Shofar, what he decided and ruled out; measure every recommendation against it)\n' + LIVE.intent + '\n\n' : '') + NOTE_BRIEF + (LIVE.brief ? '\n\nLATEST NOTES FROM THE DESIGNER (file brief.md; where they differ from the brief above, these win)\n' + LIVE.brief : ''); }
async function liveText(dir, name) { try { const f = await dir.getFileHandle(name), file = await f.getFile(); return await file.text(); } catch (e) { return null; } }
async function liveTick() { if (LIVE.busy || !SAVEDIR.h || !SAVEDIR.ok) return; LIVE.busy = true; const now = performance.now() / 1000;
  try { const root = SAVEDIR.h;
    if (!LIVE.on) { LIVE.on = true; log('live notebook: on, folder ' + root.name + ' (brief.md, Live\\flight log.txt, Live\\claude says.md)'); }
    if (now - LIVE.briefT > LIVE_T.brief) { LIVE.briefT = now; const t = await liveText(root, 'brief.md');
      if (t !== null) { const b = t.trim().slice(0, LIVE_T.briefMax); if (b !== LIVE.brief) { LIVE.brief = b; log('design brief: brief.md read from the folder, ' + b.length + ' characters' + (LIVE.briefAt ? ' (changed since the last read)' : '')); } LIVE.briefAt = performance.now(); }
      else if (LIVE.first) log('design brief: no brief.md in folder ' + root.name + '; using the brief built into this build');
      const it = await liveText(root, 'intent.md'); if (it !== null) { const b = it.trim().slice(0, LIVE_T.intentMax); if (b !== LIVE.intent) { LIVE.intent = b; log('design intent: intent.md read from the folder, ' + b.length + ' characters' + (LIVE.intentOn ? '' : ' (switched off on the start page)')); } }
      else if (LIVE.first) log('design intent: no intent.md in folder ' + root.name); }
    if (now - LIVE.saysT > LIVE_T.says) { LIVE.saysT = now; let dir = null; try { dir = await root.getDirectoryHandle('Live', { create: true }); } catch (e) {}
      const t = dir && await liveText(dir, 'claude says.md');
      if (t) { const lines = t.split(/\r?\n/).map(x => x.replace(/^[-*\d.\s]+/, '').trim()).filter(x => x.length > 2 && !/^#/.test(x));
        for (const l of lines) { if (LIVE.said.has(l)) continue; LIVE.said.add(l); if (LIVE.first) continue;   /* lines already there when the game started belong to an earlier flight */
          log('DESIGNER LIVE NOTE: ' + l); say('Claude: ' + l.slice(0, 120)); if (typeof aiLine === 'function') aiLine('claude', l.slice(0, LIVE_T.sayMax), true); } } }
    if (now - LIVE.writeT > LIVE_T.write && LOG.length !== LIVE.wrote) { LIVE.writeT = now; const n = LOG.length;
      const dir = await root.getDirectoryHandle('Live', { create: true }), f = await dir.getFileHandle('flight log.txt', { create: true }), w = await f.createWritable();
      await w.write('Build: ' + document.title + '\r\nWritten: ' + new Date().toString() + '\r\nLines: ' + n + '\r\n\r\n' + LOG.join('\r\n')); await w.close(); LIVE.wrote = n; LIVE.writes++; }
    LIVE.first = false; LIVE.err = '';
  } catch (e) { const m = String(e && e.message || e); if (m !== LIVE.err) { LIVE.err = m; log('live notebook: ' + m); } }
  finally { LIVE.busy = false; } }
setInterval(liveTick, LIVE_T.tick * 1000);
if (Q.has('debug')) window.__live = { LIVE, LIVE_T, tick: () => liveTick(), brief: () => noteBrief() };

try { LIVE.intentOn = localStorage.getItem('shofarIntent') !== '0'; } catch (e) {}
{ const st = $('aistat'); if (st) { const l = document.createElement('label'); l.style.cssText = 'display:block;margin-top:4px'; l.innerHTML = '<input type="checkbox" id="aiintent"> Design intent: Claude the designer reads intent.md from the Shofar folder (your goals and decisions) with every answer and review.'; st.before(l);
    $('aiintent').checked = LIVE.intentOn; $('aiintent').onchange = e => { LIVE.intentOn = e.target.checked; try { localStorage.setItem('shofarIntent', LIVE.intentOn ? '1' : '0'); } catch (x) {} log('design intent: ' + (LIVE.intentOn ? 'on' : 'off')); }; } }
