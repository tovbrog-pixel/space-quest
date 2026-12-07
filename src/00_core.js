// ===== CORE: system switches and the world-event path =====
// SYS holds an on/off switch for each system that runs in flight. All are on by default. Turn some off for a test flight with ?off=life,ambient
// in the address, or from the debug hooks. A system switched off is simply not updated; its state stays where it was.
const SYS = { traffic: true, ambient: true, radio: true, comm: true, war: true, fleet: true, life: true, tutor: true, sensors: true, list: true, pod: true };
for (const k of (Q.get('off') || '').split(',')) if (k in SYS) SYS[k] = false;
// worldEvent: every change to the world that matters to the combat model is reported here: a hit, a kill, a launch, a loss, a repair, a rearm,
// a raid, friendly fire. Today it keeps a record (EVENTS) for the flight log and the debrief replay to come. Co-op and the controller console
// will send these same events across the link, so nothing that changes the world should bypass this path.
const EVENTS = [], EVENTS_MAX = 5000;
function evName(o) { return !o ? '-' : o.isPlayer || o === S ? 'player' : o.contact && o.contact.name ? o.contact.name : o.name || (o.obj && o.obj.name) || '?'; }
function worldEvent(type, d) { EVENTS.push(Object.assign({ t: +clockT.toFixed(2), type }, d)); if (EVENTS.length > EVENTS_MAX) EVENTS.splice(0, EVENTS.length - EVENTS_MAX); }
// SENS holds what the sensors found on their last scan, for the screens to draw: the emitters in range (bearing, strength, side, lock).
const SENS = { em: [] };
