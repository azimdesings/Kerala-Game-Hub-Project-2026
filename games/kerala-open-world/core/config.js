export const CONFIG = {
  title: "KERALA OPEN WORLD 2.0",
  mapHalfSize: 360,
  assetRoot: "./kerala-open-world/assets/",
  vehicleAssets: {
    grandVitara: "vehicles/suzuki_grand_vitara.glb",
    ksrtc: "vehicles/ksrtc_kerala_bus.glb",
    taxi: "vehicles/taxi.glb",
    bike: "vehicles/motorcycle.glb"
  },
  player: { walkSpeed: 7.2, runSpeed: 11.5, jumpSpeed: 6.5, radius: 0.38, height: 1.85 },
  graphics: {
    low: { scale: 0.78, shadows: false, foliage: 0.45 },
    medium: { scale: 0.68, shadows: true, foliage: 0.72 },
    high: { scale: 0.58, shadows: true, foliage: 1.0 }
  }
};

export const COLORS = {
  asphalt: "#343b3d",
  lane: "#f2e8c8",
  grass: "#60834b",
  village: ["#e8d1ad", "#d5bba0", "#d7d7be", "#c6d8c4", "#e3b9a2"],
  modern: ["#d5d9dc", "#c5d1d7", "#e3ded2", "#c7c8c6", "#b9c8cf"]
};
