# BSK 3 V2 — isolated rebuild

This is the separate working copy. The original `games/bsk-3/` folder is unchanged.

## Vehicle
- Uses only `assets/prakash.glb`, loaded from this folder.
- The previous procedural bus and alternate livery choices are disabled.
- The imported GLB's original mesh/material hierarchy is retained and normalized to a 10.4 m length at runtime.
- No replacement bus is used if the GLB fails to load; the browser console reports the asset error.

## Build status
- The old copied APK has been removed. No APK is included or claimed to be rebuilt.
- This folder currently remains a browser-based Three.js project.
- The Kozhikode route is still a placeholder and must be replaced with measured road geometry and sampled terrain elevation before it can be called accurate.

## Map accuracy
Google Maps can help verify road alignment and junction order, but it does not provide a survey-grade, point-by-point road elevation profile. Terrain elevation must be sampled from a DEM and checked against road-level observations. Public DEMs are approximate, not centimetre-accurate road surveys.


## Rebuild phase 1 — route isolation
- The V2 game now starts on Kozhikode → Kunnamangalam only; the unrelated Wayanad loop is no longer selectable.
- The copied game's old 7.5% horizontal shrink has been removed. Geographic coordinates are now converted at full scale.
- Road geometry is sampled at approximately 5 m intervals rather than a few hundred broad samples.
- The old hand-entered elevation guesses are deliberately not used as terrain heights. The route remains vertically level until a real DEM elevation profile is imported; this avoids presenting invented uphill/downhill sections as accurate.
- The supplied Google Maps directions URL is retained in the game as the route reference.
- This is a foundation commit, not a completed accurate map. The existing sparse GPS markers still need to be replaced by a dense road-centreline trace, and DEM heights still need to be sampled and checked.
