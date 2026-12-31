# Blender pipeline

Turns the game's own meshes into detailed Blender models, 4K renders, labelled sheets and .glb files for Unreal. Needs `pip install bpy shapely opencv-python-headless pillow` and Node with Playwright.

| Step | Command |
| --- | --- |
| 1. Export meshes, places and backdrops from the page | `node export_page.js <export> ships` (also `more`, `more2`, `places`, `sky`, `backdrops`) |
| 2. Build a model | `python3 build.py <export> <out> <ship>` |
| 3. Build a .glb for Unreal | `PART=body python3 build.py <export> <out> <ship> <file.glb>` (`PART=drum` for Shilo's drum) |
| 4. Check .glb sizes against the pack | `python3 check_glb.py <DT_Models.csv> <files>` |
| 5. Place cameras | `python3 mkshots.py <out>`; edit `shots.json` by hand for special views |
| 6. Render | `python3 render.py <export> <out> <shot> [scale] [samples]` |
| 7. Labelled sheets | labels in `fleet.json`, then `mksheets.py <out>` and `sheet.py <out> <ship> 8` (`POST=1` redraws the labels only) |
| 8. Planet, rings, moon | `python3 planet.py <pack SourceAssets> <out> all`, `... sheet`, then `syssheet.py` |
| 9. Range map | `python3 rangemap.py <places.json> <out.png>` |
| 10. New planet and moon maps | `python3 planetmap.py <pack SourceAssets/Planet> <out>`, `python3 moon.py maps <out>`; `PLANET_NEW` and `MOON_NEW` point the other scripts at them |
| 11. Mitzpe and moon views | `python3 moonview.py <pack SourceAssets> new <out> <shot>` |
| 12. Shilo's hangar, the hull crew | `python3 hangar.py <gidon.blend> <out> <shot>`, `python3 eva.py <shilo.blend> <out> <shot> <pack SourceAssets>` |
| 13. Files of crew, machinery and new Mitzpe | `python3 kit.py <out>`, `python3 crewplaces.py <out.csv> <Ship>=<scene.blend>...` |
| 14. Check the finished scenes | `python3 check_feet.py <scene.blend>`, `python3 check_attached.py <export>/<ship>...` |
| 15. Shilo's working bay for Unreal: people | `python3 crewlight.py <crew> <light> <names>`, `crewmotion.py <crew> <out.inl> <motion.npz>`, `bodyset.py <crew> <light> <motion.npz> <bay>` |
| 16. The bay's machines | `python3 machinelight.py <bay>`, then `machinehd.py <bay> [names]`; about 2 minutes a machine |
| 17. Who and what stands where | `python3 bayset.py` measures every sole, wheel and gap, then writes the three `Bay_*.csv` files |
| 17b. The gallery, gates and hatches | `python3 bayrooms.py <bay> [names]` (4 to 10 minutes for each big one; `SIZE=512` for a draft), then `bayroomset.py` after `bayset.py`. It adds the rooms, doors, officers and the tractor to the tables |
| 17c. The service on pad 3 | `python3 servicekit.py <bay>` (loader, round, coupling, hose, spark, shade), then `serviceset.py` after `bayroomset.py`. It writes the three `Bay_Service*.csv` files, plays the service with `tools/crew/service.cpp` of shofar-unreal and measures it against the ship |
| 18. A preview of the bay | `python3 baypic.py`, with motion from `tools/crew/play.cpp` in shofar-unreal |

Steps 15 to 18 also need `pip install meshoptimizer scipy pillow`. Their files go to `Shofar/SourceAssets/Bay` in shofar-unreal.

Read `CHECKLIST.md` first: it lists past faults and the check that catches each one. `crewmake.py` prepares the people from the San Francisco project and writes them to the folder in `CREW`.

Run at most two renders at once on four cores. `sheet.py`, `rangemap.py` and `syssheet.py` print OVERLAP or OFF PAGE when a label is badly placed.
