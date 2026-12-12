// ===== MICROPHONE WATCH (build BK, 12 Dec 2026) =====
// Tov on the BJ flight: Edge asked for the microphone again after the headset session had opened. The BJ log shows the headset view blur 55 s into the
// first session with no microphone request written by the page, so the cause is still unknown. This module does two things:
// 1. every microphone request is logged with who made it, and one made while the headset session is on is answered with the microphone that is
//    already open, so the page itself can no longer bring Edge's prompt up in flight;
// 2. the log notes when Edge changes the permission and when the open microphone ends or goes silent, to catch a cause outside the page.
if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) { const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); let n = 0;
  navigator.mediaDevices.getUserMedia = function (c) { let vr = false; try { vr = renderer.xr.isPresenting || vrPending; } catch (e) {}
    const live = !!(VOICE.stream && VOICE.stream.getAudioTracks().some(t => t.readyState === 'live'));
    const who = (new Error().stack || '').split('\n').slice(2, 4).map(x => x.trim().replace(/^at /, '').split(' ')[0]).join(' < ');
    log('mic request ' + (++n) + ' by ' + who + (vr ? ', headset session on' : '') + (live ? ', a microphone is already open' : ''));
    if (vr && live && c && c.audio && !c.video) { log('mic request ' + n + ': answered with the open microphone, Edge was not asked'); return Promise.resolve(VOICE.stream.clone()); }
    return g(c); };
  try { navigator.permissions.query({ name: 'microphone' }).then(p => { log('mic permission: ' + p.state); p.onchange = () => { let vr = false; try { vr = renderer.xr.isPresenting; } catch (e) {} log('mic permission changed to ' + p.state + (vr ? ' (headset session on)' : '')); }; }).catch(() => {}); } catch (e) {}
  let seen = null, st = ''; setInterval(() => { const t = VOICE.stream && VOICE.stream.getAudioTracks()[0]; if (!t) return; const now = t.readyState + (t.muted ? ', silent' : '');
    if (t !== seen) { seen = t; st = now; return; } if (now !== st) { st = now; log('microphone track is now ' + now + ' (' + (t.label || 'unnamed') + ')'); } }, 1000); }
