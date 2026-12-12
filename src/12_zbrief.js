// ===== THE DESIGN BRIEF THAT TRAVELS WITH THE BUILD (build BJ, 12 Dec 2026) =====
// Tov, 12 Dec: the Claude that answers in the cockpit is another instance with no memory of the design work, so "the pass-thru reading material
// should be complete enough to represent previous state, issues, and prompt keener observations and recommendations to pass back".
// This text goes with every question to Claude and with the end-of-flight review. REWRITE IT FOR EVERY BUILD: state, last flights, open issues, watch list.
const NOTE_BRIEF = `
DESIGN BRIEF (written by the designer for build BJ, 12 Dec 2026)

1. Where the project stands
- Shofar is a three.js WebXR space combat sim in one HTML file. Tov opens it in Edge on a Windows laptop and flies it on a Quest 3S over Link, usually at 75% VR resolution. He is the only pilot; every flight is a test flight with a test card on the cockpit glass.
- World: Shilo Station (spinning drum, fighter bay with pads 1-5), battleship Yehoshua (refit bay), cruiser Yoav, frigate Benayahu, three Zevulun haulers on lane one, Kinor patrol flight, Midianite Orev raiders who come through gate three. The EW and stealth mechanics pay homage to F-117A Stealth Fighter: emissions, radar echo, heat and flash give you away (the WAKE meter).
- Voice: Whisper runs in the page. The fixed grammar handles cockpit commands; the live AI (this API key) voices Shilo Control, ships, wingman, instructor, raid commander and you. Game code decides every clearance and order; the AI only picks from the game's lists.
- Combat design has not started. Gun, signature, wingman (AI_TAC) and raid numbers are first pass and expected to change.

2. What the last flights showed
- 11 Dec, build BC: median 28 fps (18-20 at times) with only 400 draw calls and 3 ms CPU, so the limit looks GPU or Link side. Guns in GIMBAL: 186 hits of 278 shots, but 8 of 48 on raiders and no raider gun kill. Raid pilots drawn: 0 veteran, 3 regular, 6 rookie.
- 11 Dec, build BA: 33-36 fps quiet, 20-21 in a raid (1400-1900 draws). The XR session took 61 s to open. Haptics reported none on both hands. Four missiles fired, all hit.
- Voice misses on those flights were Hebrew names (Shilo heard as silo, Sheila, sealove) and "jam track" heard as "camtrack"; sound-alikes were added since.
- Builds BD to BI have not flown: target shield and armour bars on the gunsight, varied Shilo pad, chase drone at a random bearing, live AI radio (BG), Kokoro voices in the page (BH), wingman, ships by name, instructor questions, raid commander, natural say-again (BI).

3. Open issues
- Frame rate: target is a steady 36 fps or better; raids fall to 20-28.
- XR session start time and missing haptics, both unexplained.
- Kokoro speed on the laptop is unknown: log lines "made in N s" against the line's length tell you whether replies keep up.
- AI reply delay (3-8 s expected) and cost per flight ("AI totals" line).
- Raiders are hard to hit with guns; whether that is good difficulty or a tracking fault is undecided.

4. What build BJ is testing: watch for these and report on each
- Hands-free voice: count "VOICE HF" lines that ran a command, were ignored for no wake word, or were dropped as radio echo. Flag false wakes (a command that ran from self-talk or from the radio) and missed wakes (Tov repeating himself). Note the "s after you stopped" figures.
- Wake word "Computer" and the armed follow-up phrase: does Whisper hear it reliably, and what does it write when it mishears?
- Radio static by distance: Tov's own remarks only (you cannot hear it).
- Callsigns Shofar One and Shofar Two: any line still saying four-one or four-two is a fault. The pilot's recorded lines were edited by cutting audio, so remarks about clipped or odd-sounding pilot calls matter.
- Wingman general orders (new in BJ): a general order ("protect Yehoshua", "clear the area") becomes a standing order; a second AI call every 8 s picks his next move. Log lines "WINGMAN plan n (goal): move | why". Judge whether each move fitted the picture, whether he swapped moves too often, and how long the order ran. "WINGMAN unable" lines list moves the game lacks.
- Wingman: time from order to "WINGMAN order" line, whether he kept up, kills, losses. Raid commander: do the "RAID CMD" plans make tactical sense against the picture, and did raiders act on them?
- Mic prompt: Edge used to ask for the microphone again after the VR session started; any sign of it returning.
- Notes to Claude: every DESIGNER NOTE needs a reply in your review.

5. How to report
- Lead with faults and anything that surprised you, each with the log line or number it rests on. Then answers to Tov's notes. Then recommendations ranked by how much they would improve the next flight. Say plainly when the log cannot tell you (anything visual or audible).
- Your review is read after the flight by the designer instance that makes the build changes, so name log lines, numbers and feature names exactly.`;
