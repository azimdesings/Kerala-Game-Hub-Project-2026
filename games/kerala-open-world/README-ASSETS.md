# Kerala Open World 2.0 — asset folder

Place licensed model files in this directory structure:

- `assets/vehicles/suzuki_grand_vitara.glb` — the user's supplied Grand Vitara model.
- `assets/vehicles/ksrtc_kerala_bus.glb` — preferred KSRTC bus model.
- `assets/vehicles/taxi.glb` — taxi model.
- `assets/vehicles/motorcycle.glb` — motorcycle model.
- `assets/buildings/*.glb` — optional building props.

The runtime intentionally does not replace a missing vehicle model with a box or a fake placeholder car. The first game milestone still starts on foot if the Grand Vitara file has not been copied into the repository.

## Vehicle model source notes

- Suzuki Grand Vitara: user-provided GLB, originally credited to BHP3D on Sketchfab. Preserve its embedded materials and follow the source model's CC BY 4.0 attribution.
- Kerala Bus 3D Model: https://sketchfab.com/3d-models/kerala-bus-3d-model-a1f06445141d4e68b500440570a72dbf — CC BY; attribution to rmxdesignz required. Download the model and save as `vehicles/ksrtc_kerala_bus.glb`.
- Cartoonic KSRTC Bus: https://sketchfab.com/3d-models/cartoonic-ksrtc-bus-b96583589373404394474501d49d742b — CC BY; attribution to abhimanieusaji required. It is stylised rather than realistic.
- For placeholder traffic testing only (not an exact KSRTC livery), a CC0 low-floor city bus model is available at https://tevy.dev/models/non-step-city-bus/v1/lod0.glb.

Do not remove model credits or redistribute assets under a different licence.
