# Shofar (working title)

A space combat game for the Quest 3S over Link, with a PC screen mode. It runs as a single browser page built on three.js.

You fly a Gidon fighter, callsign Shofar four-one, out of Shilo Station over the planet Gilad. Israelite ships face Midianite raiders first, with Philistine and Canaanite enemies to follow. The hardware looks worn and industrial.

By Tov Binyamin Brog.

## Build 1: look test

Free flight with no combat. It includes:

- **Your Gidon:** chunky, industrial and gunmetal with tekhelet blue, marked with its Hebrew name and hull number, the Menashe roundel and kill marks.
- **Cockpit:** wide glass with a projected flight display, a live warning scope, and radar, nav, target and status screens. The target screen is a live camera feed from a stabilised gimbal in the nose: grainy monochrome, zoomed to the target. The gimbal slews at 57 degrees a second; turn harder and the track breaks, the picture tears, and it reacquires about a second after you steady up. L (left Y in VR) brings up the local traffic list on the left of the glass.
- **Shilo Station:** about 5 km long, with a truss spine, a habitat drum, a command tower, cargo tank racks, radiators, a segmented docking ring with hazard striping, and a docking arm.
- **Israelite capital ships:** the frigate Benayahu (240 m) at the arm, with the cruiser Yoav (900 m) and the battleship Yehoshua (1.8 km) holding station. The Yehoshua has a split hull: two armoured hulls end in a forked bow, and between them three lit hangar decks open at the bow. You can fly in and back out; the deck edges, walls and roof are solid. Hit zones for each turret, the tower, the engines and the hangar sit in the ship's data for the combat build.
- **Traffic:** Zevulun freighters working the ring and the trade lane, and the Kinor patrol of two Gidons. Freighters fly a rate-limited model: about 3.7 degrees a second of turn that builds up and eases off, jerk-limited speed changes, a bank into each turn, and motion along the nose only. They stop off the berth, pivot and back in.
- **Squawks:** every contact carries a transponder squawk (code, callsign, type, owner) that the traffic list shows next to what your own sensors find: RDR for your radar track, SQK for the position the ship reports, BRG for an emitter bearing with no range, VIS for eyes only. A squawk can be honest, silent (the Kinor patrol flies dark) or false; a false squawk that your radar contradicts shows MISMATCH. Nobody sends a false squawk yet.
- **Gilad:** the planet, 240 km across at game scale, with clouds, night lights, rings that cast shadows and a moon.
- **Trade lane:** nine gates. Fly through gate one and the lane carries you to Gilad at 3 km/s.
- **Comms:** B opens a menu of canned calls to your target or Shilo Control; replies depend on who you call and what they are doing. Your pilot speaks in Tov's own voice, cloned with Chatterbox (Resemble AI) from his sample and processed by tools/pilot.sh.
- **Radio:** 64 recorded lines in nine voices, American and British, men and women. Freighter calls follow each Zevulun's real departures and arrivals; control answers your lane entry, lane exit, speeding in the traffic zone and bumping the station; Yehoshua and Benayahu answer when your radar paints them; ambient exchanges play every 30 to 60 seconds. Each voice arrives from the direction of the ship or station that speaks it, through a light radio filter. Captions stay off; G on the keyboard or X on the left controller shows them.
- **Controls:** keyboard and mouse flight, gamepad, and WebXR grip-and-move stick and throttle.

## Run it

Open `dist/index.html` in Edge or Chrome. For VR, start Meta Horizon Link first, then press Enter VR.

## Build 2, life pass (5 December 2026)

- **Fighter bay and docking:** a fly-in bay under the spine between the radiators and the ring. Target Shilo, send "Request docking" on comms, fly the green lights in under 100 m/s, slow below 10 m/s over pad two. Docking restores shields, armor and guns. "Request departure" releases you.
- **Shuttles and tugs:** ten small craft on real routes between the drum, the ring, the tank farm, the bay and the warships. The radio exchanges about shuttles go out only together with the craft they describe. Tugs ride out to freighters that are berthing or leaving.
- **Ship flights:** Nevel (two Gidons) flies close patrol on Yehoshua and Tof (two Gidons) on Yoav. They fight only inside their ship's sector.
- **Lights:** red and green running lights, white stern lights and strobes on the warships and freighters; lit bridge windows; work lamps, welding parties and cargo pods on Shilo.
- **Ships:** hulls are metallic; main guns are projectile weapons with muzzle brakes, secondary and broadside guns are energy weapons with coils and lit lenses.
- **Cockpit:** floor, seat and consoles at true heights under the eye; the pilot's legs and boots; five screens on an arc facing the eye with no overlap.
- **Controls:** K (gamepad Back, hold left X in VR) shows a control guide during play. In VR the left hand is the EW hand: tap X for radar, tap Y for jammer, hold Y for the traffic list. Gamepad gains comms on X and the D-pad switches.
- **Fix:** a raider that fled no longer repeats Kinor's departure call.

## Build 2, weapons pass (5 December 2026)

- **Your missiles:** two on the inboard wing rails. Target a hostile ahead of you inside 9 km, wait about a second for the lock tone, then fire with Q or Enter (gamepad right bumper, right thumbstick click in VR). Docking rearms.
- **Guns in pairs:** the trigger fires both wingtip cannons, then both chin guns, with muzzle flashes.
- **Warship gunnery:** twin energy turrets and point defence engage any raider inside their arcs (4.5 km and 1.5 km). Main batteries, torpedo banks and missile batteries engage ships only.
- **Zevach:** a Midianite raider frigate comes in from the east about four minutes into a flight and every eight to twelve minutes after. Yoav and Yehoshua engage it with main guns, torpedoes and missiles. Hitting it yourself earns an assist bounty.
- **Models:** torpedo banks, missile batteries, wing pylons with missiles, torpedoes, a jammer pod and a sensor pod.
- **Cost control:** fixed lights on the station and ships are drawn as one batch per object.

## Build 2, EW first slice (build AK, 8 December 2026)

- **EW panel:** the left screen now holds the jammer (OFF, SPOT, BARRAGE and the four bands S search, T track, L link, M seeker), a spectrum scope of what each band hears, and your own signature: RDR, IR and EO bars with the range at which a raider finds you. Keys 1 to 4 spot-jam a band, 5 barrages, J still turns the jammer on and off.
- **Jamming:** inside the burn-through distance the victim wins. Spot T holds a raider's lock off beyond 1 km and widens its gunfire threefold; spot S hides you from its radar beyond 2.4 km; spot M breaks a missile seeker beyond 1.5 km after 1.5 s; barrage doubles each distance and halves the effect. The jammer draws a quarter of ship power, so guns and shields recharge a quarter slower.
- **Signature:** raiders find you by radar (12 km), by your engine heat (1.5 to 7.5 km with throttle and boost), by gun and missile flashes (up to 4 km), or by hearing your radar (25 km) or jammer (35 km). A raid shares what one raider finds over its own link; jamming L cuts that link and also your own fleet link.
- **Link jamming:** when the fleet link goes, linked tracks freeze at their last report, show their age, fade on the plot and drop after 30 s.
- **Warning receiver:** 13 cm across, with S, T, J or U letters at the strobe tips, CLEAR, LOCK or MISSILE on a strip below, and a MUTE button. Touch a strobe to spot-jam its band; touch it again for barrage. U marks an emitter you hold no intel on; killing one captures its intel.
- **WING tab:** fleet status moved from the left screen to a fifth tab on the traffic list, with the link age when the link is down.
- **EW training flights:** pick one on the start page. EW 1 Stay dark, EW 2 Jam the lock, EW 3 Link jammed. Code in `src/11_xew.js`, `src/11_xew_train.js` and `src/12_ew_panel.js`; `?noew` switches the EW model off.
- **Flight record folder (build AL):** "Flight record folder..." on the start page picks where flight records save, such as Downloads\Shofar. The browser remembers it; after a reload it may ask once more when you press Fly or Enter VR. Without a folder the record downloads to Downloads as before.
- **Build AM (9 Dec 2026), from the AL flight review:**
  - Linked raiders fuse their sensors. One raider that sees you by radar, heat or flash puts you on all of them (CUE). Two that only hear your emissions cross bearings into a fix (FIX). Hearing alone gives a bearing: the raider comes looking but cannot attack. Jamming their link (L) splits them back to their own sensors, and your jammer is heard out to 35 km.
  - Radar types: Orev fighters carry Doppler radar, Orev-B and the Zevach frigate pulsed radar. Pulsed radar sees you at 30% range nose-on. Doppler radar sees you at 25% range when your speed along its line of sight is under 25 m/s (beaming, or slow).
  - The plot shows a hostile radar as expanding rings: dashed for pulsed, solid for Doppler. The EW panel has a waveform screen and tooltips for the mode and band buttons.
  - SEEN light: the receiver strip reads SEEN (or HEARD) and the EW panel names who has you and how. The signature bars read SEEN INSIDE, a range.
  - The spotted call names the raider whose own sensor found you, then the one it cued.
  - EW training: buttons under the Start row on the start page. EW 4, Beam and nose, flies two setups back to back. On the test card, an EW page's rows stay locked until its flight starts, and a box under the rows says whether it is running.
  - Test card rows carry a record button in place of the pencil: touch to talk about that row, touch again to stop.
  - When a flight record cannot go to the folder, the start screen shows a bar to pick the folder (or renew permission) and save. The record stays in browser storage until then.
- **Build AN (9 Dec 2026): EW test range.** 320 km from Shilo, away from Gilad and the lane. A range-setter station with four pads, four defence batteries 2.5 km round it (twin energy turrets to 4.5 km, point defence to 1.5 km), a buoy field 16 km out (pulsed and Doppler radar buoys, an IR and EO buoy), Gidon-airframe aggressors and a 40 m test platform with jammer pods. Seven cases start you on station, from the EW range buttons on the start page or the RANGE pages of the card: buoy lanes, IR and EO gate, burn-through ladder, fused pair (30, 90, 180 degrees apart), friendly link jam, seeker jam, and a live raider probe. Aggressor rounds and training missiles are inert on cases 1 to 6.
- **Build AO (9 Dec 2026): EW instructor.** A reactive instructor (src/11_xinstr.js) talks you through EW 1 to 4 and range cases 1 and 4. Each script is a list of steps, each said when it starts and passed when its check holds. Fault rules watch your state: a fault says what it affects, in numbers from the model, then repeats the right action, and the same fault waits ten seconds before it speaks again. It speaks with Edge's "Online (Natural)" voices through speech synthesis (the laptop must be online), picked on the start page, and shows on a strip under the gunsight. At the end of the flight, debrief.txt in the flight record lists every fault with its log time.
- **Build AP (9 Dec 2026): training menu in the cockpit.** TRAIN, the seventh button on the dash strip under the centre scope, pops up a menu in front of you: EW 1 to 4, the seven range cases, the instructor on or off, END TRAINING (flies you home to Shilo from the range) and CLOSE. Point at a flight to read its brief at the foot. TRAIN again puts it away.
- **Build AQ (9 Dec 2026): briefing cards.** Picking a flight in the TRAIN menu opens its brief: a map of the threats and where they sit, the objective, the pass condition and one key tip, with FLY and BACK. The start page shows the same card under the training buttons. src/12_xtrain_brief.js holds the briefs. The instructor voice now has a watchdog: a line that never starts within 4 s, or never ends, resets speech; two such stalls switch to a local voice and the start page says so. Voice errors go to the log, and captions time out on wall-clock time, so they clear on the start page too.
- **Build AR (10 Dec 2026): voice commands.** The X press (P on the keyboard) that records a voice note also listens for a cockpit command through the browser's speech recognition: jammer modes and bands, EMCON, RWR mute, comms (any option the panel shows), traffic list groups, pages and targets, radar range, rear camera, captions, guide, training menu and briefs, test card rows, snapshots, typed notes, recentre, and end flight or restart with "confirm". Weapons, flight controls, intercept, cruise and flight assist stay off voice. Speech that matches no command stays a voice note, and the log records what was heard. While X is held the instructor and radio wait. "What can I say" shows the VOICE page of the GUIDE card. src/12_xvoice.js holds it; ?debug exposes __vc.
- **Build AS (10 Dec 2026): voice grammar.** Tov's order: verb, optional adjective, object, optional number; the last slot also takes on, off, auto, active or passive, and the verb may drop ("radar off"). 100 words: 25 verbs (activate, start, stop, open and close among them), 4 control words, 22 systems, 9 contact words, 8 adjectives (nearest, farthest, highest, fastest, locking, attacking, closing, newest), the jammer bands and modes, 5 states, 12 numbers and 10 comms words. "Track nearest threat", "jam locking fighter", "set radar range twenty", "tick row four". No callsigns. AR's fixed phrases stay as the fallback. Nonsense such as "jam Shilo" is refused out loud. The VOICE page of the GUIDE card lists the words.
- **Build AT (10 Dec 2026): after the first voice flight.** Save flight record now saves on the click (folder, or straight to Downloads); on 10 Dec it only re-queued the record. Each voice press logs what the recogniser did (audio, sound, speech, results, error), and it listens 0.45 s past the release. The grammar takes "turn on", "turn off", "switch", "coms" and "track ship number 3" (row 3). Of the 17 commands Tov spoke on 10 Dec, 16 parse; Edge's online recogniser heard none of them, while Whisper base.en heard all of them from the same clips.
- **Later slices:** frequency hopping, bought signature upgrades and bought intel, home-on-jam and anti-radiation missiles, jamming decoys, sun and shadow terms.

## Headset route (Quest 3S over Link)

`tools/build.js` patches the bundled three.js r170 so a headset session always uses the classic `XRWebGLLayer`. On 4 December 2026, on Edge and Chrome over Meta Horizon Link, r170's projection-layer route opened the session and never delivered a frame: the headset showed its loading circle and the page stopped responding. The SPAD sim runs three.js r128, which has only the classic route. The build fails with a clear error if a future three.js release no longer contains the line it patches.

The page also asks for a headset-compatible graphics context at load, compiles all shaders before the menu appears, rebuilds the sky and shaders after a graphics context loss, and saves its log on every line. After a freeze, reload: the menu shows "Log of the previous run".

## Build and test

```
npm install
npm run build      # writes dist/index.html with three.js inlined
npm test           # headless load test
node tools/flytest.js
npm run render     # concept stills into renders/
```

## The guided tour (18 December 2026)

`npm run build` also writes `dist/tour.html`, titled "Shofar: The Tour": the same game in a page of its own for guests with no time to learn it. The autopilot flies Shofar One out of Shilo's bay, past Benayahu, down the side of the Yehoshua and over the Yoav, low over Gilad toward the terminator, through the ring rocks, over Mitzpe and down the Rift, to a derelict frigate where three raiders attack, then home to pad three. Shofar Two flies formation the whole way, with a crossover and two rolls, and takes a raider of his own in the fight. A narrator speaks at each stop through the browser's voices, with captions on the HUD glass. The guest only looks around: B (or N on the keyboard) skips a stop, A held recentres the seat. The route lives in `TOUR_STOPS` in `src/14_ztour.js`; the comment at the top says how to add or change a stop. `node tools/tourtest.js` checks hull and ground clearance on every leg and runs the whole tour headless. `?tour` on the game page gives the same mode.

## Layout

- `src/shell.html`: the page shell and menu
- `src/00_boot.js` to `src/14_main.js`: engine, materials, sky, planet, ships, station, cockpit, flight, displays, sound, loop
- `src/lines.json`: every radio line, its speaker and the ambient exchanges
- `audio/`: one mp3 per line, made by `tools/voices.py`
- `tools/`: build, test, radio test, hangar fly-in test, voice and render scripts

## What is documented and what is invented

- **Biblical sources:** Gidon, Orev, Ze'ev and the shofar come from Judges 6 to 8. Sisra is the Canaanite commander in Judges 4. Golyat and Ashdod are Philistine. Benayahu and Yoav served David. Yehoshua led Israel after Moses. The Tabernacle stood at Shilo. Genesis 49:13 calls Zevulun a haven for ships. The horns on the Menashe roundel follow Deuteronomy 33:17.
- **Invented for the game:** every ship design, size and class assignment; the Kinor callsign; the planet Gilad; the station layout; the radio phrasing; the Hebrew pronunciations given to the speech model (hand-written phonemes); and using everyday Hebrew words (kibalti, ken, b'hatzlacha, todah) as brevity words. These are not documented IAF usage.

## Check ride (guided first flight)

Tick "Guided first flight" on the menu. Shofar Lead talks the pilot through 22 steps, from throttle to docking; each step waits until the pilot does it, and a task card shows the control for the current input device. O skips a step; in the headset, look at the card and press A. Raids, the Zevach and background radio hold off until the ride ends. Code in `src/11_tutor.js`, lines `t_*` in `src/lines.json`. The instructor's voice comes from Chatterbox; raw takes sit in `tools/tutor_raw/`, and `TUTOR=1 python3 tools/voices.py <ids>` makes Kokoro stand-ins for testing.

## Fighter doctrine

`src/11_wing.js`. Fighters fly as flights of two: a lead and a wingman. A flight launches from its home, transits to a station, flies a racetrack (40 km legs, 1.8 km turns) and comes home when its time is up. Flying is rate-limited and smooth unless the flight is fighting. The wingman holds 200 m out and 30 degrees aft, and in a fight drops to a supporting position and takes whoever attacks his lead. Kinor 1-2 and 3-4 relieve each other at the gate-three station; Magen 1-2 sit on alert in Shilo's bay and scramble on a raid call; Nevel and Tof patrol near their ships; Dror 7 is a single on a training run that avoids a fight. Not yet built: lead and wingman swapping roles when the lead goes defensive.

## Collision damage

`crash()` in `src/11_sim.js`. Hitting a structure or another craft costs shield and then armour by closing speed: about 14% of the shield at 15 m/s, most of it at 40 m/s, armour damage at 80 m/s, and the ship at 160 m/s. The other craft is damaged too. Fleet fighters do not yet take collision damage from each other or from hulls.

## Touch controls and headset buttons

`src/12_point.js`. Each glove has an index finger whose tip presses panels; pointing a hand and pulling its trigger does the same. Buttons: tap X traffic list, hold X control guide, tap Y jammer, hold Y match speed and follow, right stick click missile. Radar on or off and radar range are tiles on the status screen.

## Fleet data link, Intercept, single ships

- Fleet data link (`fleetSees()` in `src/12_displays.js`): Shilo (60 km), Yehoshua (45 km) and Yoav (35 km) pass their radar tracks to friendly ships. A contact inside one of those radars shows on the traffic list with its true position, tagged LNK, even when it is silent and your own radar is off. A false squawk shows as a mismatch through the link. Firing on the fleet cuts the link.
- Intercept (`followSteer()` and `avoidHulls()` in `src/11_sim.js`): turns onto any target, catches it and falls in behind; looks ahead along its course and steers along a hull that lies in the way.
- Long-haul shuttles (`src/10_world_life.js`): Yoav shuttle 2 runs between Yoav and Yehoshua; Gilad lighter 1 runs between Shilo and the planet; Gilad lighter 2 runs between the planet and the warships. A craft that reaches the planet is off the scope until it comes back up. Intercept breaks off and closes the throttle when its target enters the atmosphere.
- Single ships (`singleErrand()` in `src/11_wing.js`): Dror 7 and Dror 9 launch at random intervals on a random errand, either a training racetrack somewhere in the sector or a ferry run to another deck.

## Damage you can see, lead sight, gun feel

- `src/11_xdamage.js`: every hit flashes; a hit through the shield throws fragments and leaves a burnt, glowing scar on the real hull surface (found by a ray cast). A ship under half hull trails flame and smoke. Each of the Zevach's four gun mounts has 650 points of its own; knocked out, it becomes a blackened wreck sitting askew and stops firing.
- Lead sight (`updateLead()` in `src/12_displays.js`): a ring on the point where a laser bolt fired now would meet the target. Red when the guns point inside 60 percent of the target's radius and the range is inside laser reach.
- Target camera shows the target's shield and hull.
- Function row under the centre scope (`FN` in `src/12_point.js`): LIST, COMMS, GUIDE, REAR, INTERCEPT, CAPTIONS.
- Fixed: raid clean-up removed every Midianite ship from play, the Zevach included, so after the first raid nothing could hit her and the fleet never engaged.

## Backlog (asked for, not yet built)

- Own-ship damage seen from the cockpit: sparks and flashes inside, an instrument that smokes with a thin wisp (never enough to fill the cabin), shot damage on the wings and nose visible through the canopy, and smoke streaks trailing outside.
- Warships and Shilo as targets: shield and hull values, and turrets, torpedo banks and missile batteries that can be knocked out one by one.
- Lead and wingman swapping roles when the lead goes defensive.
- Fleet craft taking collision damage from each other and from hulls.
- Turrets that turn to track.
- The combat model design document, then jobs, pay and loadouts.


## Build AU: headset mic light (10 December 2026)

- The start screen shows a light beside the voice settings: green when the Windows default input is the Quest headset mic, red when it is anything else. Edge's speech recogniser listens to the Windows default, so red means voice commands will not hear you.
- Clicking a red light opens a `shofar-mic:` link. Windows runs `tools/shofar-mic/ShofarMic.ps1`, which saves the current default, makes the headset mic the default for all three roles, and restores the old one when the game closes (goodbye beacon on tab close, or 90 s without the 3 s ping on 127.0.0.1:47321; if pings never arrive, 60 s with no browser window titled Shofar).
- Install once per Windows user with `Install Shofar mic.cmd` (writes HKCU\Software\Classes\shofar-mic, no admin). `Uninstall Shofar mic.cmd` restores the mic and removes the link. Helper log: %LOCALAPPDATA%\Shofar\mic-helper.log.

## Build AV: Whisper voice commands (10 December 2026)

- The X press now runs Whisper inside the page: whisper.cpp compiled to WebAssembly (`src/12_xwhisper_wasm.js`, built by `tools/whisper-wasm/build.sh` with zig), single-threaded with SIMD, in a worker. It works offline. Edge's online recogniser heard none of the commands on the 10 Dec flights; Whisper base.en heard all of them.
- The model is `ggml-base.en-q5_1.bin` (60 MB, quantized from base.en). Pick it once with Load Whisper model on the start screen; the browser keeps it (IndexedDB `shofarWhisper`). Until a model is loaded, Edge's recogniser is the fallback.
- The mic is tapped from the voice-note stream while X is held; Whisper runs 0.35 s after release. Repeats Whisper sometimes produces on short clips ("jam link jam link") are cut to the first copy. Logs read `VOICE n recogniser (whisper, N ms)`.
- Mic light: when Edge lists microphones without names (file pages), the light reads the default device's own track name instead.
- **Build AX (11 Dec 2026), after the first Whisper flight (AV, 10 Dec 20:34):** 9 of 13 short presses ran a command, about 1.7 s after release. Fixes: a repeat whose last copy is cut short ("jammer on jammer on jam") now reduces to one copy; presses over 6.5 s are notes only and skip Whisper; each Whisper job keeps its own press number (a 12 s note's words were logged under the next press); "open con" means open comms.

## Build AZ: fixes from the AY flight (11 December 2026)
Combined build: AY plus the cockpit and model fixes, the voice picks, and the Yehoshua and navigation work.
- **Canopy stop:** your view stays about 9 cm inside the canopy glass, so lifting or leaning your head out stops at the glass. The log notes each stop (`canopy: stopped your head`).
- **Four missiles:** two a side on half-metre pylons on top of the wings. Look back over your shoulder and lean toward a wing to see them. Shots alternate left and right across reloads; each round lifts and kicks out from its own wing for 0.7 s before it turns, and its rail stays empty until the ground crew re-hangs it.
- **Test card:** BACK and NEXT buttons; the page number sits on the title line. "Previous card page" works by voice.
- **Hull plates:** the armour plates on every Gidon lie on the hull. They hung up to 18 cm over the nose (the "objects in front of my cockpit").
- **Shilo docking clamp:** a yoke and two jaws now reach Benayahu's deck; the clamp hung 30 m above her.
- **Voice:** comm/count, jammer on barrage or spot, request clearance, clear RWR, intercept, return to Shilo, card row N.
- **Yehoshua refit bay:** bow hangar with corrugated blast doors that split at the centre; pad, clamps, deck crew, klaxon; rearm and repair as at Shilo. Comms: Yehoshua Deck.
- **Shilo bay field:** a shimmering force field across the bay mouth that drops while a ship passes.
- **Bay pips:** after landing clearance, a pip marks the bay you were cleared to.
- **EW range vector:** Shilo Control comms, "Request vector to the range", puts a marker on the EW test range.
