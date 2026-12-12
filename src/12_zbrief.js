// ===== THE DESIGN BRIEF THAT TRAVELS WITH THE BUILD (build BK, 12 Dec 2026) =====
// Tov, 12 Dec: the Claude that answers in the cockpit is another instance with no memory of the design work, so "the pass-thru reading material
// should be complete enough to represent previous state, issues, and prompt keener observations and recommendations to pass back".
// This text goes with every question to Claude and with the end-of-flight review. REWRITE IT FOR EVERY BUILD: state, last flights, open issues, watch list.
const NOTE_BRIEF = `
DESIGN BRIEF (written by the designer for build BK, 12 Dec 2026)

1. Where the project stands
- Shofar is a three.js WebXR space combat sim in one HTML file. Tov opens it in Edge on a Windows laptop and flies it on a Quest 3S over Link, usually at 75% VR resolution. He is the only pilot; every flight is a test flight with a test card on the cockpit glass.
- World: Shilo Station (spinning drum, fighter bay with pads 1-5), battleship Yehoshua (refit bay), cruiser Yoav, frigate Benayahu, three Zevulun haulers on lane one, Kinor patrol flight, Midianite Orev raiders who come through gate three. The EW and stealth mechanics pay homage to F-117A Stealth Fighter: emissions, radar echo, heat and flash give you away (the WAKE meter).
- Voice: Whisper runs in the page. The fixed grammar handles cockpit commands; the live AI (this API key) voices Shilo Control, ships, the wingman Shofar Two, instructor, raid commander and you. Tov is Shofar One. He speaks hands-free: "Computer, ..." for the cockpit, a station name for the radio. Game code decides every clearance and order; the AI only picks from the game's lists.
- Combat design has not started. Gun, signature, wingman (AI_TAC) and raid numbers are first pass and expected to change.

2. What the last flights showed
- 12 Dec, build BJ (33 min, first flight with hands-free voice, live AI crew and Claude the designer): 110 phrases heard, Whisper 1.4-2.6 s each; median 32 fps (20-37), so always-on Whisper showed no cost. AI: 90 calls, $0.85, of which 54 were raid commander plans; Shofar Two replies took 2.1-4.6 s. The Kokoro voice pack was not loaded, so AI lines used Edge voices and 25 of them were skipped ("voice stalled").
- BJ wingman faults, from Tov's own notes: he ignored the lead's roll (seen upside down) and wandered in manoeuvres; "close up to 50 metres" gave 200 m; a station with no distance gave 5 km; 20 m and 5 m were clamped to 30 m. Whisper wrote Shofar Two as "so far two", "show far 2", "Shilo 2", "wigman", "we man", and about half his calls never reached the wingman. Orders spoken with a pause lost their second half 15 times; "take station" alone was read as engage four times.
- BJ cockpit misses: "lock on", "tracking off", "stop intercept", "track Shofar Two" (4 tries), "set radar to 2 km range", "jam track on". Moves the wingman lacked: fire one missile, break contact, take the lead.
- BJ: Edge asked for the microphone again in flight (the headset view blurred 55 s into the first session; the page logged no mic request then). General orders to the wingman were never tried.
- 11 Dec, build BC: median 28 fps with only 400 draw calls and 3 ms CPU, so the limit looks GPU or Link side. Guns in GIMBAL: 186 hits of 278 shots, but 8 of 48 on raiders and no raider gun kill.
- Builds BD to BI flew only as part of BJ; their own features (shield bars on the gunsight, varied Shilo pad, chase drone at a random bearing) still lack remarks from Tov.

3. Open issues
- Frame rate: target is a steady 36 fps or better; raids fall to 20-28.
- Voice delay: Tov wants "voice reading and response" faster. The chain is 0.45 s pause wait (0.65 in BJ), about 1.5 s Whisper, 2-5 s AI for anything the fixed phrases miss, then speech. Whisper's 1.5 s is the floor on one thread.
- The mic prompt in flight: cause unknown.
- XR session start time (37-61 s) and missing haptics, both unexplained.
- Kokoro speed on the laptop is still unknown ("made in N s" lines).
- Raiders are hard to hit with guns; whether that is good difficulty or a tracking fault is undecided.
- Tov's BJ note 1, "I'm not seeing the radar even though I'm supposed to be tracking him" (7:09), is unresolved: he no longer recalls which screen.

4. What build BK is testing: watch for these and report on each
- Formation hold: inside 150 m of his slot Shofar Two takes the lead's velocity and rolls to his attitude. Log line every 10 s: "WINGMAN formation: N m off his slot, attitude N deg off yours". Report the worst figures and any note from Tov about him drifting, lagging in turns or sitting at the wrong angle. Minimum station distance is 20 m (hulls touch at 15 m).
- Station distances: compare each distance Tov spoke with the "WINGMAN order: station" line that followed.
- Callsign hearing: the word Shofar is now in Whisper's hint text and a sound-alike list maps the rest. Count calls meant for Shofar Two that reached him against those logged "ignored (no wake word)" or sent to another station. Quote every new spelling Whisper invents.
- Split orders: "WINGMAN: waiting for the rest of the order" then "carries on the order to Shofar Two". Count orders completed that way and any stray talk wrongly sent to him.
- New wingman moves: "WINGMAN order: missile" (he carries two), break contact, take the lead. New cockpit phrases: lock on, tracking off, stop intercept, track Shofar Two, set radar to N km range.
- Speed: "s after you stopped" figures, AI call times per station, "AI RADIO: chatter cut for a reply" lines. If "fast replies on (Claude Haiku 5.5)" is logged, compare reply times and judge whether the quicker model picked sensible orders.
- Voices: "kokoro voices" lines at the start say whether the pack was loaded; count "voice did not start" and "voice stalled" lines.
- Mic prompt: "mic request n by ..." lines name every microphone request and whether the headset session was on; "mic permission changed" and "microphone track is now ..." lines catch causes outside the page. Tie any of these to a "headset visible-blurred" line.
- General orders, still untested: "WINGMAN plan n (goal): move | why" lines. Judge whether each move fitted the picture and whether he swapped moves too often. "WINGMAN unable" lines list moves the game lacks.
- Notes to Claude: every DESIGNER NOTE needs a reply in your review.

5. How to report
- Lead with faults and anything that surprised you, each with the log line or number it rests on. Then answers to Tov's notes. Then recommendations ranked by how much they would improve the next flight. Say plainly when the log cannot tell you (anything visual or audible).
- Your review is read after the flight by the designer instance that makes the build changes, so name log lines, numbers and feature names exactly.`;
