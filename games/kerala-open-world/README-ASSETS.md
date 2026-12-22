# Kerala Open World 2.0 — environment assets

The runtime asset root is `games/kerala-open-world/assets/`.

## Uploaded assets now present

- `assets/vehicles/suzuki_grand_vitara.glb` — supplied vehicle model.
- `assets/vehicles/kerala-style-house.glb` and `traditional-kerala-house.glb` — loaded into the western residential district.
- `assets/vehicles/nature-countryside-low-poly-3d-models-full.zip` — the world loader reads selected GLB vegetation models from this archive at runtime (palm, tropical tree, broadleaf tree, banana plant and green bush). A small, quality-dependent number of instances is created for mobile performance.
- `assets/vehicles/indian-city-houses-pack.zip` — archived Indian house pack, retained for a later selective import after its combined model and texture references are validated.
- `assets/vehicles/city-roads-glb-pack-72-free-cc0-3d-models-glb.zip` — modular road/prop pack. Its stylised road tiles are not substituted over the current Kerala road network because doing so would create a mismatched visual style and collision seams.
- `assets/vehicles/pngwing.com.png` — steering wheel UI image.

## Runtime notes

The nature archive is fetched and unpacked in the browser with JSZip. Babylon.js GLB loading is used for the extracted models. If the archive reader or network request is unavailable, the world falls back to its existing procedural Kerala vegetation and imported house models rather than failing to start.

The two standalone Kerala house GLBs are imported from `assets/vehicles/` and placed around the western district. Keep their embedded materials and textures intact.

## Attribution and licences

Keep each downloaded asset's original licence and creator attribution in the game credits. Do not relicense third-party models as original work. The Kenney City Roads pack is CC0; check the included source files for the precise terms of each other pack before redistributing the project.
