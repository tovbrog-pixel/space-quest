# Blender checklist: faults found before, and how each is caught

Read this before starting a scene. Add a line whenever someone finds a new fault.

| Fault | Found by | Cause | Check |
|---|---|---|---|
| Fins and other parts float beside the hull | Tov, 29 Dec 2026 | The game leaves gaps between parts | `check_attached.py` on every ship |
| A bright flat rectangle where the bridge should be | Tov, 29 Dec 2026 | The game draws the bridge as a glowing picture | Zoom in on every bridge before delivery |
| Crew and tires sunk into the deck | Tov, 30 Dec 2026 | Things on a raised pad were placed at deck height | `check_feet.py` on every scene with people |
| Crew floating above the deck | Tov, 30 Dec 2026 | Only the toe tip touched, because part of each heel followed the shin | `crew.py` plants both soles; `check_feet.py` measures toe and heel of each foot |
| Work site stuck out past the hull edge | Claude, 30 Dec 2026 | Placed by one measurement near a corner | Measure the hull at each end of the site |
| A rating looked asleep on the desk | Claude, 30 Dec 2026 | A frame picked at random from a motion clip tipped the head 50 degrees | `crew.py` holds every head within 25 degrees forward and 6 sideways |
| Black specks on Mitzpe's yard | Claude, 30 Dec 2026 | Loose floor plates overlapped at exactly the same height | `newbase.py` skips any plate that would touch one already laid |
| Blank bright rectangle on a hull (Yehoshua's bridge, then Yoav's side bays) | Tov, 29 Dec 2026; came back on Yoav, found by Claude 30 Dec | The game paints lit areas as one flat glowing face | `build.py` puts panes or a blast door there; `check_glow.py` lists lit faces over 400 m2 |
| Lettering hovered off the hull | Claude, 30 Dec 2026 | The hull is stepped there and the text used one depth | `eva.py` sets it on a plate |
| Running lights hung in space beside the hulls, up to 69 m off | Claude, 30 Dec 2026; same family as Tov's "Don't these look detached?" | The game places glows by hand; `check_attached.py` looked at solid parts only | `build.py` moves each lamp to the nearest surface; `check_lamps.py` measures every one |
| Zevulun's name ran off the side of her command module | Claude, 30 Dec 2026 | The game's name plate is wider than the module | `build.py` slides and shrinks the name until every letter has plate behind it; `check_decals.py` lists markings that reach past their plate |
| A lamp seemed to float before the tugs' cabs | Claude, 30 Dec 2026 | It sat on a window drawn as almost clear glass | Tug windows are dark glass in `build.py` |
| People sunk into the floor again: 11 on Yehoshua's refit pad, 13 on Shilo's pads, one in a desk on Yoav's bridge, one in a pad's slope at Mitzpe | Tov, 30 Dec 2026 (first time); came back, found by Claude 30 Dec | Hull plates up to a metre thick were laid over the landing pads. `check_feet.py` began its ray 35 cm above the feet, so anyone sunk deeper than that passed | Landing pads stay bare in `build.py` (`PADS`). `check_feet.py` looks down from chest height. Look at a picture of every scene as well as its number |
| Thinning a body grew cloth between arm and chest | Claude, 2026-12-30 | At rest the sleeve touches the jacket, and the thinner merged both | `crewlight.py` thins the body with its arms spread; compare near and far version in one picture |
| Holes in big panels of the power cart | Claude, 2026-12-30 | The test for hidden faces looked only at the middle of each face | Ten spots per face, and small trim counts as see-through |
| Machines and routes ran through the pad's edge lights | Claude, 2026-12-30 | A ring of light, 71 cm high, runs round each pad 15 to 16 m from its middle | `bayset.py` tests each piece and each route against Shilo's own mesh |
| Every finger of the crew bent over the back of the hand, in all crew pictures so far | Claude, 2026-12-30 | `crew.py` turned the finger bones the wrong way round | `crewmotion.py` stops on a wrong sign; look at each held thing from 1 m, from the palm side too. Older stills keep the fault until they are rendered again |
| The woman with the wrench moved "like a monkey" | Tov, 2026-12-30 | Recorded clips that step about and bow by 40 degrees, with the feet held still, and eyes that never met the work | `crewmotion.py` builds work on calm clips, turns the eyes to the hands, and stops when a chest bows over 16 degrees |
| Small dark holes in the palms | Claude, 2026-12-30 | The search for hidden skin ran on a resting hand, which covers its own palm | `crewlight.py` keeps every face of the hands |
| Standing people leaned up to 50 degrees while their feet stayed put | Claude, 2026-12-30 | The recorded clip takes a step of 0.6 m, and only the feet were held still | `crewmotion.py` moves the hips with the recorded feet and stops when hips or head lean too far |
| A shelf of cloth up to 5 cm deep across the small of the back, on 9 of 15 crew | Claude, 2026-12-30 | The jacket cut in San Francisco's `figures.py` bulges 97 to 101 cm up | `crewmake.py` presses it flat and stops when 1.2 cm is left. Look at each body from the side. Older stills keep the shelf, and San Francisco's bellhops may have it too |

`python3 check_feet.py <scene.blend>` lists everyone off the floor by more than 3 cm. For scenes built in one go: `CHECK=1 python3 hangar.py ...`.
