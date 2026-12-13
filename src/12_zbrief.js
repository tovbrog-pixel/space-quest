// ===== THE DESIGN BRIEF THAT TRAVELS WITH THE BUILD (build BK, 12 Dec 2026; rewritten for BL and BM) =====
// Tov, 12 Dec: the Claude that answers in the cockpit is another instance with no memory of the design work, so "the pass-thru reading material
// should be complete enough to represent previous state, issues, and prompt keener observations and recommendations to pass back".
// This text goes with every question to Claude and with the end-of-flight review. REWRITE IT FOR EVERY BUILD: state, last flights, open issues, watch list.
const NOTE_BRIEF = `
DESIGN BRIEF (written by the designer for builds BM, BN, BO and BP, 13 Dec 2026)

1. Where the project stands
- Shofar is a three.js WebXR space combat sim in one HTML file. Tov opens it in Edge on a Windows laptop and flies it on a Quest 3S over Link, usually at 75% VR resolution. He is the only pilot; every flight is a test flight with a test card on the cockpit glass.
- World: Shilo Station (spinning drum, fighter bay with pads 1-5), battleship Yehoshua (refit bay), cruiser Yoav, frigate Benayahu, three Zevulun haulers on lane one, Kinor patrol flight, Midianite Orev raiders who come through gate three. The EW and stealth mechanics pay homage to F-117A Stealth Fighter: emissions, radar echo, heat and flash give you away (the WAKE meter).
- Voice: Whisper runs in the page. The fixed grammar handles cockpit commands; the live AI (this API key) voices Shilo Control, ships, the wingman Shofar Two, instructor, raid commander and you. Tov is Shofar One. He speaks hands-free: "Computer, ..." for the cockpit, a station name for the radio. Game code decides every clearance and order; the AI only picks from the game's lists.
- Combat design has not started. Gun, signature, wingman (AI_TAC) and raid numbers are first pass and expected to change.

2. What the last flights showed
- 12 Dec, build BL (39 min, Fast replies on): 103 phrases heard, 23 ignored, Whisper median 1.6 s. Median 32 fps (lowest tenth 21). 115 AI calls, $0.72; Haiku replies 2.0-2.3 s. 23 of 37 Shofar Two replies played at once from the stock answers; the rest gave first words in 2.1-5.2 s. Formation: 134 of 149 samples within 6 m and 6 degrees. He rejoined from 11.6 km. First general order flown ("scout gate 3", 13 plan looks, all keep). One hesitation join. The mic was asked for twice at load and never again. brief.md was read and the live log written.
- BL faults: Tov asked the wingman to hold still seven ways and only "maintain heading" worked (the AI had no steady move in its list and no stop move existed). The talk window after a station's answer took four stray phrases, two of them the second halves of Tov's notes to Claude. Chatter lines took a median 13.2 s to make (worst 42.8 s) and 12 fell back to Edge voices, because one voice engine was reserved for replies. "land at Shilo" and "use guns only" were unable. Unheard: "Yoshua requesting landing" three times, "Zevulan", "the show far two". Misses: "attract nearest enemy", "finds Evulon". Shilo Control was voiced once as "Gilad Approach". Kinor's "letting him go" call played for every raider that ran. The review digest kept 226 of 1880 log lines.
- BL notes from Tov: wants a hold-still mode; a fighter flew through a wall; a shuttle came through a shut blast door on Yehoshua; Yehoshua's blast doors show see-through lines and should look more corrugated; the fighters look too much like F-18s (he wants more spaceship; no change made yet).
- 12 Dec, build BK (23 min): Kokoro lines made at a median 7.3 s; formation 40 of 42 samples good but no hold at 260 m/s; several order phrasings missed. All addressed in BL.
- 12 Dec, build BJ (33 min): first flight with hands-free voice and the live AI crew; its wingman and voice faults were fixed in BK. General orders to the wingman have never been tried in any flight.
- 11 Dec, build BC: median 28 fps with only 400 draw calls and 3 ms CPU, so the limit looks GPU or Link side. Guns in GIMBAL: 186 hits of 278 shots, but 8 of 48 on raiders and no raider gun kill.

3. Open issues
- Frame rate: target is a steady 36 fps or better; raids fall to 20-28.
- Voice delay: pause wait 0.45 s, Whisper about 1.6 s, the AI 2-5 s for anything the fixed phrases miss, then Kokoro.
- Wingman behaviour is still Tov's main interest: he wants to tell him anything and see a fitting move.
- Fighter look: first refit is in BM; the raider Orev is unchanged.
- XR session start time (37-61 s) and missing haptics, both unexplained.
- Raiders are hard to hit with guns; whether that is good difficulty or a tracking fault is undecided.
- Combat design has not started.
- The live notebook has not carried a designer note in flight yet (Tov has to write "flying now" in the thread first).

4. What build BM is testing: watch for these and report on each
- Stop and steady: "Shofar Two, stop" (also hold still, stand still, stay put, hold position, cut speed, stop following, do not keep station) brakes him to rest with his attitude held; the log says "WINGMAN order: stop" and then "WINGMAN stopped: at rest N m from you". "maintain heading", "do not maneuver", "fly straight" give steady. Both are in the AI's list now. Report every hold-still request and whether the first try worked.
- Other new wingman words: "land at Shilo", "commence landing", "proceed home" (rtb); "guns only" (log "guns only, missile orders refused", then "missile refused" if Tov orders one) and "missiles free"; "cease fire", "hold fire" (back to formation); an order's second half now counts even when it arrives before he has launched; "the Shofar Two" is heard as his name.
- Notes to Claude: a note that carries on after a pause now joins the note (8 s window) before any station's talk window can take it. The talk window is 12 s (was 20) and the wingman's stock answers no longer open one. Count "carries on the talk with" lines and say how many were plainly Tov talking to himself or finishing a note. A snapshot taken within 90 s before a note is named in the note line ("[snapshot ...]").
- Chatter voice: each chatter batch has its voices made when the batch arrives, so "made in N s" for chatter should be near 0. Report the median and worst "made in" time and the count of "(Edge, Kokoro ...)" fallbacks against BL's 13.2 s, 42.8 s and 12.
- Station names: chatter may only use speakers that have a voice; a line that names another station as the speaker is re-voiced or dropped. Report any AI RADIO line where the speaker's name and the words disagree.
- Kinor's runner call plays once per raid.
- Wall clips: "CLIP n: name is N m inside hull, K km from you (what it was doing)". Each one is a craft inside a hull within 8 km of Tov. Group them by cause (flight phase, bay lane, wingman order) and say which Tov could have seen.
- Yehoshua blast doors: slats overlap and carry three ribs each. Her shuttles leave through the middle deck, so the doors now open for them: "blast doors: Yehoshua middle deck opening for NAME". Only Tov can say how the doors look.
- Voice pack status: the start page shows engines up and stock answers made, and says READY FOR VR; the log line "kokoro voices: all up" marks it. Report how long after page load that came and whether Tov entered VR before it.
- Gidon refit (Tov asked for less F-18, more spaceship): fins and strakes replaced by four radiator panels in an X, the delta wing by a short weapon boom, intakes sealed, wider engine bells, thruster blocks at nose, tail and boom tips, sensor hardpoints where the canards were, a ventral keel. Guns, rails and cockpit are where they were. Shofar Two's thruster blocks flash when he manoeuvres. Build BO (the design Tov chose from stills): on every Gidon, his own included, the engines sit closer together inside one shroud, the booms are 3.5 m (span 7 m, was 10.8), the gun muzzles moved in with them, and other Gidons carry their missiles in troughs on the engine pods. His own four missiles are on rails nearer the hull and are harder to see over the shoulder: report anything he says about that. From BN every Gidon but Tov's own also has a round hull and cylindrical engine pods (his cockpit keeps the faceted hull). Only Tov can judge the look: collect every note about it. Watch fps against BL's median 32.
- New in BP, Shilo fighter bay: the two lift plates near the mouth now ride 22 m down open wells with the Kinor and Dror fighters, to a stowage deck that hangs under the forward half of the bay (208 m wide, 14 m clear height, glazed strip in its front wall, two Gidons parked inside). Tov asked on 13 Dec whether the bay had an elevator and wanted walls visible from outside that mark where the fighters go. Collect what he says about it, and report any CLIP line near the bay floor or under the bay.
- New names and phrases: Yoshua (Yehoshua), Zevulan and Evulon (Zevulun), "track nearest enemy", "find Zevulun" (targets a ship by name).
- Design intent: when the log says "design intent: intent.md read from the folder", a DESIGN INTENT section leads this brief. Test each recommendation against it and say which of Tov's goals it serves.
- Your digest: it now opens with a count block from the whole log and keeps every test line from the whole flight. Say if a number you needed was missing from it.
- General orders: one flown so far. Judge each "WINGMAN plan" move against the picture.
- Notes to Claude: every DESIGNER NOTE needs a reply in your review.

5. How to report
- Lead with faults and anything that surprised you, each with the log line or number it rests on. Then answers to Tov's notes. Then recommendations ranked by how much they would improve the next flight. Say plainly when the log cannot tell you (anything visual or audible).
- Your review is read after the flight by the designer instance that makes the build changes, so name log lines, numbers and feature names exactly.`;
