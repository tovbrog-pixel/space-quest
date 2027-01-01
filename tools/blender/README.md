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
| 15. Concept ships (shapes to pick from, in no game or Unreal file) | `python3 concepts/ships.py <out> <orevA...shB>`, `check_concepts.py`, then `scene.py <scenes.json> <name> <png>` for stills, `view.py` and `board.py` for boards, `far.py` and `farsheet.py` for the headset-size test |
| 16. Picked concept ships as .glb | `python3 concepts/export_concept.py <concept.blend> <SM_name.glb>`, then `concepts/check_concept_glb.py <out> <concept>=<file.glb>...` and `tools/unique_materials.py` from the shofar-unreal repository |
| 17. Points on the new hulls | `python3 concepts/points_csv.py <out> <csv dir> <concept>=<SM_name>...`, then `concepts/check_points.py <csv dir> <glb dir>`, `concepts/check_mooring.py <pack SourceAssets/> <Spear.glb>` and `concepts/points_view.py` for pictures |
| 18. Gidon in ivory | `python3 concepts/gidon_paint.py <pack SourceAssets/Models> <out>` |
| 19. Distance versions of the big ships | `python3 concepts/lod.py <concept.blend> <SM_x_HD.glb> <out> <Short> <atlas px> <smallest fitting kept, m>` (Trident 4096 13, Spear and Jackal 2048 6), then `concepts/check_lods.py <glb dir> <out> <SM_name>...`, `concepts/lod_view.py` for the switches and flicker, and `concepts/check_tables.py <glb dir> <pack SourceAssets/>` for the tables |
| VR 1. Painted metal instead of stone | `python3 metal.py make <tex>`, then `python3 metal.py swap <tex> <SM_x_HD.glb> <out.glb>` per ship. `vrsister.py` makes the two sister freighters |
| VR 2. The big and small models light enough for the headset | `vrbase.py <x.blend> <base>/<Ship>.npz`, `vrparts.py <hd> <base> <out> <Ship>` (sections, near and LOD1), `vrfar.py <out> <Ship> <px>` (LOD2, LOD3), then `vrlib.py <hd> <out>` (all paints once) and `vrtable.py <out> <VR_Sections.csv>` |
| VR 3. Check them | `check_vr.py <hd> <out> <Ship>`: floors to 1 cm, lanes, slots, outline, the turning drum |
| 15a. The bay crew's coveralls, before step 15 | `python3 coverall.py <San Francisco clone> <crew> [names]` writes BayA to BayF, BayChief, BayRating, BayOfficer and BayJunior. `coverpaint.py` draws rank, name, back print and wear when `crewlight.py` bakes |
| 15. Shilo's working bay for Unreal: people | `python3 crewlight.py <crew> <light> <names>`, `crewmotion.py <crew> <out.inl> <motion.npz>`, `bodyset.py <crew> <light> <motion.npz> <bay>` |
| 16. The bay's machines | `python3 machinelight.py <bay>`, then `machinehd.py <bay> [names]`; about 2 minutes a machine |
| 17. Who and what stands where | `python3 bayset.py` measures every sole, wheel and gap, then writes the three `Bay_*.csv` files |
| 17b. The gallery, gates and hatches | `python3 bayrooms.py <bay> [names]` (4 to 10 minutes for each big one; `SIZE=512` for a draft), then `bayroomset.py` after `bayset.py`. It adds the rooms, doors, officers and the tractor to the tables |
| 17c. The service on pad 3 | `python3 servicekit.py <bay>` (loader, round, coupling, hose, spark, shade), then `serviceset.py` after `bayroomset.py`. It writes the three `Bay_Service*.csv` files, plays the service with `tools/crew/service.cpp` of shofar-unreal and measures it against the ship |
| 18. A preview of the bay | `python3 baypic.py`, with motion from `tools/crew/play.cpp` in shofar-unreal |
| 19. The Contic Bros. repair crew: pictures, suit, motion | `conticart.py <fonts> <pictures>` (Lobster, Anton, Alfa Slab One, Reenie Beanie, Bebas Neue, Permanent Marker from Google Fonts), `conticsuit.py <crew> <suit.npz>`, `conticmotion.py <suit.npz> <m_quiet.npz> quiet`, then `conticmotion.py <suit.npz> <m_scene.npz> <m_quiet.npz> <scene>` for `orange_flies`, `white_flies`, `orange_punches`, `white_punches` and `stare`. `conticrope.py` moves the safety lines over both suits and checks them; it needs numba |
| 20. Their scene on Shilo, stills and film | `conticscene.py build <Shilo.blend> <pictures> <suit.npz> <motion.npz> <scene.blend>`, `conticscene.py sky <SourceAssets> <film> <shot>`, `conticscene.py shoot <scene.blend> <motion.npz> <suit.npz> <film> <shot> <first:step:count> <width> <samples>`. `FAST=1` with `BOX` and a `plate_<shot>.png` renders only the part that moves |
| 21. Their files for Unreal | build the scene with `VRWALL=1` (the lighter Shilo's wall lies 18 cm behind the panel), then `conticpack.py <scene.blend> <pictures> <suit.npz> <motions> <out> [van] [gear] [suits] [cousin]` and `check_contic.py <out> <suit.npz> <motions> <picture.png>`. `<motions>` is `m_quiet.npz`, the five scenes in the order above and the five gags of step 22, joined by commas; `suit3.npz` and the `c_<scene>.npz` files lie in the same folder |
| 22. Their gags and the cousin | `conticgags.py <suit.npz> <m_quiet.npz> <out> [smack shock bonk hotseat tap]` lays five gags over the quiet work and checks them; `DRAFT=1` leaves out the safety lines. `conticcousin.py art`, `suit` and `motion` make the third man in his denim vest, 8 cm taller and leaner than the brothers, with a commdevice; `DOES` lists what he does in each scene |

Steps 15 to 18 also need `pip install meshoptimizer scipy pillow`. Their files go to `Shofar/SourceAssets/Bay` in shofar-unreal.

Read `CHECKLIST.md` first: it lists past faults and the check that catches each one. `crewmake.py` prepares the people from the San Francisco project and writes them to the folder in `CREW`.

Run at most two renders at once on four cores. `sheet.py`, `rangemap.py` and `syssheet.py` print OVERLAP or OFF PAGE when a label is badly placed.
- Smooth Gidon stills: `concepts/smooth_gidon.py` (shape) and `concepts/smooth_gidon_view.py` (before and after pictures; paint is a shader, so the game mesh is made apart).
- Smooth Gidon game files: `concepts/gidon_vr.py` writes the player's ship in parts, the wingman and the patrol Gidon, and adds their 10 paints to `SM_VR_Materials.glb`; `concepts/gidon_vr_view.py` renders those files. A new hull shape also means new `Bay_Service_Points.csv` checks and a new `tools/flight/hull/SM_Gidon_VR_Own.glb` in shofar-unreal.
