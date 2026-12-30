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
| Turrets, masts and a neck rib hung 5 cm to 1.6 m off the concept ships | Claude, 30 Dec 2026; same family as Tov's "Don't these look detached?" | Each part was placed by numbers and stopped just short of the hull | `concepts/check_concepts.py` on every concept |
| Concept ships wore invented hull numbers | Claude, 30 Dec 2026 | Typed from memory; the game has Benayahu 12 and Yoav 31 (`src/10_world.js`) | Look names and numbers up in `src/10_world.js` before lettering a ship |
| A name lay across lit cabin windows, and another sank into a slanted plate | Claude, 30 Dec 2026 | The name and the window band shared a height; the letters assumed an upright wall | `concepts/finish.py` lays each name along the plate it lands on; zoom in on every name |
| A pale rim round ships laid over a backdrop | Claude, 30 Dec 2026 | The film curve ran on half-covered edge pixels | `concepts/scene.py` runs the curve first, then mixes the edge |
| Near-black raiders faded into space at 2 km, dimmer than the brown they replaced | Claude, 30 Dec 2026 | Lamps were sized for a close view; at 2 km a headset pixel is 1.7 m wide | `concepts/far.py` and `farsheet.py` on every new paint; `finish.py` enlarges raider lamps |
| Spear's tower stood inside Shilo's clamp, and the jaws held nothing | Claude, 30 Dec 2026; the same fault as Tov's AY flight, 10 Dec 2026 | A new hull went to an old berth without a look at what grips it there | `concepts/check_mooring.py`; run the like for every ship that swaps in at a berth |
| Seven turrets on the new hulls had a hull or another turret straight ahead of the barrel | Claude, 30 Dec 2026 | Turrets stood in line at one height | `concepts/check_points.py` looks down every barrel |
| Trident had no bay, though Yoav's shuttles fly to one | Claude, 30 Dec 2026 | The new shape was drawn from the outline alone | List what the game does with a ship (guns, bays, clamps, pads) before you redraw her |
| Slot names with dots came out of Unreal with underscores, on six of the new ships | Claude, 30 Dec 2026 | Slots were named after the glow numbers, such as `emi_2.2_6.5_12` | `export_model.py` writes names from letters, digits and underscores; `concepts/check_concept_glb.py` fails on any other sign |
| Trident went to Unreal with 738,083 triangles, no LODs and sparkling plates | Claude, 30 Dec 2026 | The export stopped at one mesh, and Nanite was assumed | `concepts/lod.py` makes three lighter versions; `concepts/check_lods.py` checks size, surface, lamps and slots; `concepts/lod_view.py` measures flicker |
| Lamps baked into a picture lost their brightness in the far versions | Claude, 30 Dec 2026 | An 8-bit picture cannot hold a glow of 56 | Keep lamps and engine glows as real faces in their own slots; `concepts/check_lods.py` fails when one is lost |
| Spear's blue bands faded in Unreal beyond 1.9 km | Laptop test, 30 Dec 2026 | The bands were only in the far picture, and mipmaps blur a 34-pixel band away. The check looked at the full-size picture | `concepts/lod.py` cuts the bands out as real faces in the ship's `_trim` slot; `concepts/check_bands.py` compares colour with pictures shrunk 8 times |
| LOD1 showed dark patches on the tower | Claude, 30 Dec 2026 | The size limit for hull plates was 2.7 m on Spear and 5.9 m on Trident | The limit is now 1.2 m and 2.6 m; view LOD1 from four sides |
| The README told Unreal to match slots by name | Laptop test, 30 Dec 2026 | The step came from the reference page and nobody had run it | Mark untested steps as untested; follow `shofar_ships.py` |

`python3 check_feet.py <scene.blend>` lists everyone off the floor by more than 3 cm. For scenes built in one go: `CHECK=1 python3 hangar.py ...`.
