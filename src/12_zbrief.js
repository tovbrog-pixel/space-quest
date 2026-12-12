// ===== THE DESIGN BRIEF THAT TRAVELS WITH THE BUILD (build BK, 12 Dec 2026; rewritten for BL) =====
// Tov, 12 Dec: the Claude that answers in the cockpit is another instance with no memory of the design work, so "the pass-thru reading material
// should be complete enough to represent previous state, issues, and prompt keener observations and recommendations to pass back".
// This text goes with every question to Claude and with the end-of-flight review. REWRITE IT FOR EVERY BUILD: state, last flights, open issues, watch list.
const NOTE_BRIEF = `
DESIGN BRIEF (written by the designer for build BL, 12 Dec 2026)

1. Where the project stands
- Shofar is a three.js WebXR space combat sim in one HTML file. Tov opens it in Edge on a Windows laptop and flies it on a Quest 3S over Link, usually at 75% VR resolution. He is the only pilot; every flight is a test flight with a test card on the cockpit glass.
- World: Shilo Station (spinning drum, fighter bay with pads 1-5), battleship Yehoshua (refit bay), cruiser Yoav, frigate Benayahu, three Zevulun haulers on lane one, Kinor patrol flight, Midianite Orev raiders who come through gate three. The EW and stealth mechanics pay homage to F-117A Stealth Fighter: emissions, radar echo, heat and flash give you away (the WAKE meter).
- Voice: Whisper runs in the page. The fixed grammar handles cockpit commands; the live AI (this API key) voices Shilo Control, ships, the wingman Shofar Two, instructor, raid commander and you. Tov is Shofar One. He speaks hands-free: "Computer, ..." for the cockpit, a station name for the radio. Game code decides every clearance and order; the AI only picks from the game's lists.
- Combat design has not started. Gun, signature, wingman (AI_TAC) and raid numbers are first pass and expected to change.

2. What the last flights showed
- 12 Dec, build BK (23 min, Kokoro voice pack loaded for the first time): Tov called it "much improved" and asked for more wingman work and faster, more talkative stations. 74 phrases heard, 17 ignored, Whisper median 1.7 s. Median 33 fps (low 20). 47 AI calls, $0.48, median 4.1 s. Kokoro made 56 lines at a median 7.3 s each: Shofar Two 4.4 s, Shilo Control 13.2 s, worst 17 s, because replies queued behind chatter. One reply reached Tov 16.6 s after he spoke. No voice stalls.
- BK formation hold: 40 of 42 samples within 6 m and 6 degrees of the lead. But from 804 s to 1259 s there were no hold lines through four station orders while Tov flew 260 m/s at full throttle: the wingman never got inside 150 m of his slot. Tov's notes: "Shofar Two is not responding", "you are still in front of me", "my wingman is upside down again".
- BK order faults: "Two o'clock, 50 meters" as a follow-on became dead ahead; "you are still in front of me" was read as an order; "maintain position", "take wing station" and "astern of me" (Whisper: "a sternner") left him waiting; "fire one missile" with no target named drew "no bandit by that name"; "respond" and "acknowledge" went to the AI and took 9 s. Unheard: "Shafar to", "Surfar Two", "Go far to", "Shofar" alone, "Claw it", "Flaw". Misses: "Computer lock", "Computer engage threat", "find see-lope".
- BK notes from Tov: wants a missile count indicator; the wingman's missiles still showed after he fired; stations should hold a conversation and banter; "Claude, talk to me" got no spoken answer. Pad four worked. The end-of-flight review was lost to the length cap.
- BK mic prompt: cause found. Edge keeps no microphone permission for a page opened from a file, and the start-page mic light asked again after the headset session ("mic request 7 by miclRead").
- 12 Dec, build BJ (33 min): first flight with hands-free voice and the live AI crew; its wingman and voice faults were fixed in BK. General orders to the wingman have never been tried in any flight.
- 11 Dec, build BC: median 28 fps with only 400 draw calls and 3 ms CPU, so the limit looks GPU or Link side. Guns in GIMBAL: 186 hits of 278 shots, but 8 of 48 on raiders and no raider gun kill.

3. Open issues
- Frame rate: target is a steady 36 fps or better; raids fall to 20-28.
- Voice delay is Tov's first complaint. Chain: pause wait 0.45 s, Whisper about 1.7 s, the AI 2-5 s for anything the fixed phrases miss, then Kokoro. Whisper's time is the floor on one thread.
- Wingman behaviour is Tov's second complaint: "needs to be even more responsive, but it's better".
- XR session start time (37-61 s) and missing haptics, both unexplained.
- Raiders are hard to hit with guns; whether that is good difficulty or a tracking fault is undecided.
- General orders (AI planner) are unflown.
- Combat design has not started.

4. What build BL is testing: watch for these and report on each
- Rejoin: outside the hold the wingman now flies the lead's velocity plus up to 320 m/s of closing speed straight at his slot, with the lead's "up". Log every 10 s: "WINGMAN rejoin: N m from his slot, closing at N m/s", then "WINGMAN formation: ..." once inside 150 m. Report how long each station order took to reach the hold, the lead's speed at the time, and any note about him lagging, overshooting or sitting at the wrong angle. The hold now also applies on a cover order with no raider near.
- New wingman words: steady ("maintain position", "do not move": he flies straight so Tov can fly round him), radio check ("respond", "acknowledge") and "report status", all answered with no AI call; a remark ("you are still in front of me") goes to the AI as talk; a missile with no target named goes to Tov's target, then the nearest hostile in range. He carries four missiles and each fired round leaves his pylon. Count "WINGMAN: waiting for the rest of the order" lines that never completed.
- Voice speed: Kokoro lines now log "first words in N s, K pieces" for replies (sent piece by piece) and "made in N s" for chatter. One voice engine makes only replies. "kokoro voices: N fixed acknowledgements made ahead in N s" says when the wingman's stock answers became instant. Report the time from "VOICE HF ... after you stopped" to the "AI RADIO" line for each reply, and compare with BK (Shofar Two 4.4 s, Shilo 13.2 s to make). Count "the rest of that reply was not made in 8 s" lines.
- Conversation: for 20 s after a station answers, speech with no name goes to that station ("carries on the talk with ..."). Count those, and count any that were plainly Tov talking to himself. Judge from the text whether stations chatted back in character. A bare "Shilo" now gets an instant "go ahead".
- Hesitation: "sounds unfinished; waiting 6 s for the rest", then "joined to the held words" or "nothing followed" or "dropped, you started again". Count each and say whether the joined command was right.
- Claude on the radio: a plain note is answered "Noted."; "Claude, talk to me" and questions get a spoken answer. New sound-alikes: Claw it, Flaw.
- Brief as a file and the live notebook: "design brief: brief.md read from the folder" and "live notebook: on" at the start; "DESIGNER LIVE NOTE: ..." is a line the designer wrote into the folder during the flight and the game spoke. Any "live notebook:" error line matters.
- The saved zip now holds recommendations.txt with your recommendations and Tov's notes. Keep each recommendation short and concrete: Tov picks from them as a list.
- Missile count: "MSL n" stays on the gunsight glass with no target, with "TWO MSL n" for the wingman. Only Tov can say whether it reads well.
- Mic prompt: after BL the mic light reads the open microphone. Any "mic request" line after the first two, without "answered with the open microphone", is a fault.
- New cockpit phrases: "lock", "engage threat" (both track the nearest threat), "find see-lope" (Shilo).
- General orders, still untested: "WINGMAN plan n (goal): move | why" lines. Judge whether each move fitted the picture and whether he swapped moves too often. "WINGMAN unable" lines list moves the game lacks.
- Notes to Claude: every DESIGNER NOTE needs a reply in your review.

5. How to report
- Lead with faults and anything that surprised you, each with the log line or number it rests on. Then answers to Tov's notes. Then recommendations ranked by how much they would improve the next flight. Say plainly when the log cannot tell you (anything visual or audible).
- Your review is read after the flight by the designer instance that makes the build changes, so name log lines, numbers and feature names exactly.`;
