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

Run at most two renders at once on four cores. `sheet.py`, `rangemap.py` and `syssheet.py` print OVERLAP or OFF PAGE when a label is badly placed.
