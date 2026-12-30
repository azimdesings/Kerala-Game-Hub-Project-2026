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
