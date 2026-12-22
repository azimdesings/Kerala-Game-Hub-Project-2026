# Kerala Open World 2.0 — environment assets

Runtime asset root: `games/kerala-open-world/assets/`.

## Uploaded packs integrated by the world loader

- `vehicles/nature-countryside-low-poly-3d-models-full.zip`: palm, tropical, broadleaf, banana and bush GLBs are extracted and placed around the map. Instance count is limited by graphics quality for mobile performance.
- `vehicles/indian-city-houses-pack.zip`: imports the combined 20-house GLB and resolves its external image textures from the ZIP when the model references them.
- `vehicles/city-roads-glb-pack-72-free-cc0-3d-models-glb.zip`: imports selected road junction, roundabout, crossing, bend, bridge, streetlight, sign and barrier models at map landmarks. The complete archive remains in the project; unused variants are not stacked on top of one another because that would create visual clutter and overlapping road geometry.
- `vehicles/kerala-style-house.glb` and `traditional-kerala-house.glb`: standalone Kerala house models remain placed in the western residential area.
- `vehicles/suzuki_grand_vitara.glb`: existing player vehicle.
- `vehicles/pngwing.com.png`: existing steering-wheel UI image.

## Runtime behavior

The loader fetches ZIP archives from the project asset directory and uses JSZip to extract selected GLB files in the browser. Babylon.js loads the extracted GLBs. External images referenced by the combined Indian house model are converted to temporary browser object URLs. If a pack cannot load, the world keeps its procedural roads, buildings and Kerala vegetation instead of failing the entire scene.

The current procedural road grid is retained as the collision/gameplay foundation. Selected road-pack pieces are visual landmarks; they are not used to replace the entire road grid.

## Reference screenshots

The repository currently contains `Bugs/Screenshot_20261221-210836_ChatGPT.png` and `assets/vehicles/image.png`. The former is kept as a bug reference. Any additional reference screenshots should remain in the project so the visual target can be compared during the final browser review.

## Attribution and licences

Preserve the original creator and licence information for each downloaded asset in the game credits. The Kenney City Roads pack is CC0. Check the original licence files for the other packs before redistribution.
