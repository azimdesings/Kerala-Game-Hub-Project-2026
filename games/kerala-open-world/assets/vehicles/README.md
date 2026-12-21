# Vehicle model drop folder

Upload the user's supplied file here as:

`suzuki_grand_vitara.glb`

The full repository path must be:

`games/kerala-open-world/assets/vehicles/suzuki_grand_vitara.glb`

The game loads it from this exact path. Preserve the GLB's embedded textures and materials.

For traffic, add:
- `ksrtc_kerala_bus.glb`
- `taxi.glb`
- `motorcycle.glb`

The game deliberately does not spawn fake box vehicles if a real GLB is absent.

## KSRTC source

Preferred realistic Kerala bus download page:
https://sketchfab.com/3d-models/kerala-bus-3d-model-a1f06445141d4e68b500440570a72dbf

Creator: rmxdesignz. Licence: CC BY. Keep creator attribution in the game credits. Its listing reports approximately 485k triangles, so create an optimised LOD for mobile before shipping.

Smaller stylised alternative:
https://sketchfab.com/3d-models/cartoonic-ksrtc-bus-b96583589373404394474501d49d742b

Creator: abhimanieusaji. Licence: CC BY. The style is cartoon-like rather than realistic.

A separate CC0 low-floor city-bus GLB is available at:
https://tevy.dev/models/non-step-city-bus/v1/lod0.glb

That CC0 model is useful for testing traffic and scale, but it is not an authentic KSRTC model.
