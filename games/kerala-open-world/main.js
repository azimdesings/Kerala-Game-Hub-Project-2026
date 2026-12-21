import { CONFIG } from "./core/config.js";
import { buildWorld } from "./world/world.js";
import { createPlayer, updatePlayerAnimation } from "./player/player.js";
import { loadVehicle, driveVehicle } from "./vehicles/vehicle.js";
import { createPedestrians, updatePedestrians, updateTraffic } from "./traffic/traffic.js";
import { createControls } from "./ui/mobile.js";

const B = window.BABYLON;
const canvas = document.getElementById("renderCanvas");
const statusEl = document.getElementById("assetStatus");
const loadingEl = document.getElementById("loadingStatus");
const menuEl = document.getElementById("mainMenu");
const hudEl = document.getElementById("gameHud");
const pauseEl = document.getElementById("pauseMenu");
const orientationEl = document.getElementById("orientationHint");
const speedEl = document.getElementById("speedValue");
const districtEl = document.getElementById("districtName");
const toastEl = document.getElementById("toast");
const controls = createControls();

let engine, scene, player, car = null, people = [], started = false, paused = true;
let yaw = Math.PI, pitch = 0.22, currentQuality = "medium", lastToast = 0;
const cameraTarget = new B.Vector3(0, 1.3, 0);

function toast(message) {
  toastEl.textContent = message;
  toastEl.classList.add("visible");
  clearTimeout(lastToast);
  lastToast = setTimeout(() => toastEl.classList.remove("visible"), 2300);
}
function updateOrientation() {
  orientationEl.classList.toggle("show", innerWidth < innerHeight && matchMedia("(pointer: coarse)").matches);
}
addEventListener("resize", updateOrientation);
updateOrientation();

function setQuality(level) {
  currentQuality = level;
  const settings = CONFIG.graphics[level] || CONFIG.graphics.medium;
  if (engine) engine.setHardwareScalingLevel(settings.scale);
  if (scene) {
    scene.shadowsEnabled = settings.shadows;
    const shadow = scene.getLightByName("sun-light")?.getShadowGenerator?.();
    if (shadow) shadow.setDarkness(level === "high" ? 0.28 : 0.48);
  }
  toast("Graphics: " + level.toUpperCase());
}
document.querySelectorAll("[data-quality]").forEach(button => {
  button.addEventListener("click", () => setQuality(button.dataset.quality));
});

for (const id of ["settingsPanel", "controlsPanel", "aboutPanel"]) {
  document.getElementById("open" + id.replace("Panel", "").replace(/^./, c => c.toUpperCase()))
    ?.addEventListener("click", () => {
      const panel = document.getElementById(id);
      const willOpen = panel.classList.contains("hidden");
      for (const other of ["settingsPanel", "controlsPanel", "aboutPanel"]) document.getElementById(other).classList.add("hidden");
      if (willOpen) panel.classList.remove("hidden");
    });
}

function updateDistrict(position) {
  const label = position.x < -25 ? "OLD KERALA TOWN" : position.x > 25 ? "MODERN DISTRICT" : "CENTRAL JUNCTION";
  districtEl.textContent = label;
}

function updateMiniMap(position) {
  const map = document.getElementById("miniMap");
  const ctx = map.getContext("2d");
  const w = map.width, h = map.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#172a25"; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "#6d786c"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h); ctx.stroke();
  ctx.strokeStyle = "#9f9d88"; ctx.lineWidth = 2;
  for (let i = 1; i < 6; i++) {
    const p = i * w / 6;
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, h); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(w, p); ctx.stroke();
  }
  const px = w / 2 + B.Scalar.Clamp(position.x / 740, -0.45, 0.45) * w;
  const py = h / 2 + B.Scalar.Clamp(position.z / 740, -0.45, 0.45) * h;
  ctx.fillStyle = "#5ff0bd"; ctx.beginPath(); ctx.arc(px, py, 5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2; ctx.stroke();
}

function updateCamera(dt) {
  const input = controls.consumeCamera();
  yaw -= input.x * 0.004;
  pitch = B.Scalar.Clamp(pitch + input.y * 0.003, -0.05, 0.75);
  const focus = car?.entered ? car.mesh.position : player.mesh.position;
  cameraTarget.set(focus.x, focus.y + (car?.entered ? 1.4 : 1.25), focus.z);
  const distance = car?.entered ? 8.8 : 7.2;
  const offset = new B.Vector3(
    -Math.sin(yaw) * Math.cos(pitch) * distance,
    2.1 + Math.sin(pitch) * distance,
    -Math.cos(yaw) * Math.cos(pitch) * distance
  );
  scene.activeCamera.position = B.Vector3.Lerp(scene.activeCamera.position, cameraTarget.add(offset), 1 - Math.exp(-7 * dt));
  scene.activeCamera.setTarget(cameraTarget);
}

function toggleDrivingUI(value) {
  document.getElementById("walkControls").classList.toggle("hidden", value);
  document.getElementById("driveControls").classList.toggle("hidden", !value);
}
function findCanEnter(position) {
  return car && B.Vector3.Distance(position, car.mesh.position) < 7.5;
}
function enterExitVehicle() {
  if (!car) { toast("Grand Vitara model not installed yet. See asset status."); return; }
  if (!car.entered && findCanEnter(player.mesh.position)) {
    car.entered = true; player.mesh.setEnabled(false); player.visual.setEnabled(false);
    toggleDrivingUI(true); toast("Grand Vitara ready — drive carefully!");
  } else if (car.entered) {
    const p = car.mesh.position.add(new B.Vector3(3.2, 0.4, 0));
    player.mesh.position.copyFrom(p);
    car.body.setLinearVelocity(B.Vector3.Zero());
    car.body.setAngularVelocity(B.Vector3.Zero());
    car.speed = 0; car.entered = false;
    player.mesh.setEnabled(true); player.visual.setEnabled(true);
    toggleDrivingUI(false); toast("You left the vehicle.");
  } else toast("Move closer to the Grand Vitara.");
}

async function startGame() {
  if (started) {
    paused = false;
    menuEl.classList.add("hidden"); hudEl.classList.remove("hidden");
    loadingEl.classList.add("hidden");
    return;
  }
  started = true; paused = false;
  menuEl.classList.add("hidden");
  hudEl.classList.remove("hidden");
  loadingEl.textContent = "Preparing the Kerala world...";
  loadingEl.classList.remove("hidden");
  try {
    if (!window.HavokPhysics) throw new Error("Havok physics library did not load. Check your internet connection and reload.");
    const havok = await window.HavokPhysics();
    scene = new B.Scene(engine);
    scene.clearColor = new B.Color4(0.66, 0.82, 0.88, 1);
    scene.fogMode = B.Scene.FOGMODE_EXP;
    scene.fogDensity = 0.00085;
    scene.fogColor = new B.Color3(0.66, 0.82, 0.88);
    scene.collisionsEnabled = true;
    scene.enablePhysics(new B.Vector3(0, -9.81, 0), new B.HavokPlugin(true, havok));

    const hemi = new B.HemisphericLight("sky-light", new B.Vector3(0, 1, 0), scene);
    hemi.intensity = 0.85;
    const sun = new B.DirectionalLight("sun-light", new B.Vector3(-0.45, -1, 0.28), scene);
    sun.position = new B.Vector3(-80, 130, -40);
    sun.intensity = 2.0;
    const shadow = new B.ShadowGenerator(1024, sun);
    shadow.usePercentageCloserFiltering = true;
    shadow.bias = 0.0004;

    buildWorld(scene, currentQuality);
    player = createPlayer(scene, new B.Vector3(5, 2.2, 20), CONFIG.player);
    people = createPedestrians(scene, currentQuality === "low" ? 8 : 18);

    scene.activeCamera = new B.FreeCamera("third-person-camera", new B.Vector3(0, 5, -9), scene);
    scene.activeCamera.fov = 0.85;
    scene.activeCamera.minZ = 0.1;
    scene.activeCamera.maxZ = 850;
    scene.activeCamera.inputs.clear();

    loadingEl.textContent = "Loading supplied Grand Vitara GLB...";
    try {
      car = await loadVehicle(scene, "grandVitara", new B.Vector3(13, 1.1, 20));
      for (const mesh of [car.visual, ...car.visual.getChildMeshes(false)]) shadow.addShadowCaster(mesh, true);
      statusEl.textContent = "Grand Vitara GLB loaded";
      statusEl.className = "asset-ok";
    } catch (assetError) {
      statusEl.textContent = "Vehicle asset missing: add assets/vehicles/suzuki_grand_vitara.glb";
      statusEl.className = "asset-warn";
      console.warn(assetError);
    }

    loadingEl.textContent = "World ready";
    toast("Welcome to Kerala. Explore the two connected districts.");
    updateDistrict(player.mesh.position);
    setTimeout(() => { loadingEl.classList.add("hidden"); }, 900);
  } catch (error) {
    console.error(error);
    loadingEl.textContent = "Could not start: " + (error.message || error);
    loadingEl.classList.remove("hidden");
    started = false;
    menuEl.classList.remove("hidden");
    hudEl.classList.add("hidden");
    return;
  }
}

document.getElementById("playButton").addEventListener("click", startGame);
document.getElementById("pauseButton").addEventListener("click", () => {
  paused = true; pauseEl.classList.remove("hidden");
});
document.getElementById("resumeButton").addEventListener("click", () => {
  paused = false; pauseEl.classList.add("hidden");
});
document.getElementById("exitButton").addEventListener("click", () => {
  paused = true; pauseEl.classList.add("hidden"); hudEl.classList.add("hidden"); menuEl.classList.remove("hidden");
});
document.getElementById("enterButton").addEventListener("click", enterExitVehicle);
document.getElementById("exitDriveButton").addEventListener("click", enterExitVehicle);
document.getElementById("jumpButton").addEventListener("click", () => {
  controls.jump = true; setTimeout(() => controls.jump = false, 140);
});
document.addEventListener("keydown", e => {
  if (e.key.toLowerCase() === "e" && !e.repeat && started && !paused) enterExitVehicle();
  if (e.key === "Escape" && started && !paused) { paused = true; pauseEl.classList.remove("hidden"); }
});
canvas.addEventListener("click", () => {
  if (started && !paused && innerWidth > 760 && canvas.requestPointerLock) canvas.requestPointerLock();
});

engine = new B.Engine(canvas, true, {
  preserveDrawingBuffer: false, stencil: false, adaptToDeviceRatio: true,
  powerPreference: "high-performance"
});
engine.setHardwareScalingLevel(CONFIG.graphics.medium.scale);

engine.runRenderLoop(() => {
  if (!scene) return;
  const dt = Math.min(engine.getDeltaTime() / 1000, 0.04);
  if (!paused && started) {
    const input = controls.getMove();
    if (car?.entered) {
      driveVehicle(car, {
        ...input,
        brake: input.brake || input.run,
        handbrake: input.handbrake || input.jump
      }, dt);
      speedEl.textContent = Math.round(Math.abs(car.speed) * 3.6) + " km/h";
    } else {
      const forward = (input.forward ? 1 : 0) - (input.reverse ? 1 : 0);
      const side = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      const speed = input.run ? CONFIG.player.runSpeed : CONFIG.player.walkSpeed;
      const wish = new B.Vector3(
        Math.sin(yaw) * forward + Math.cos(yaw) * side,
        0,
        Math.cos(yaw) * forward - Math.sin(yaw) * side
      );
      if (wish.lengthSquared() > 1) wish.normalize();
      const current = player.body.getLinearVelocity();
      player.body.setLinearVelocity(new B.Vector3(wish.x * speed, current.y, wish.z * speed));
      if (input.jump && player.grounded) {
        player.body.applyImpulse(new B.Vector3(0, CONFIG.player.jumpSpeed * 75, 0), player.mesh.getAbsolutePosition());
        player.grounded = false;
      }
      if (player.mesh.position.y < 1.2) player.grounded = true;
      if (wish.lengthSquared() > 0.02) player.mesh.rotation.y = Math.atan2(wish.x, wish.z);
      updatePlayerAnimation(player, dt, wish.length());
      speedEl.textContent = input.run ? "RUN" : "WALK";
      const dx = player.mesh.position.x, dz = player.mesh.position.z;
      if (Math.abs(dx) > 345 || Math.abs(dz) > 345) {
        player.mesh.position.x = B.Scalar.Clamp(dx, -345, 345);
        player.mesh.position.z = B.Scalar.Clamp(dz, -345, 345);
      }
    }
    updatePedestrians(people, dt, player.mesh.position);
    updateTraffic([], dt);
    updateCamera(dt);
    updateDistrict(car?.entered ? car.mesh.position : player.mesh.position);
    updateMiniMap(car?.entered ? car.mesh.position : player.mesh.position);
  }
  scene.render();
});

addEventListener("resize", () => engine.resize());
document.addEventListener("visibilitychange", () => { if (document.hidden && started) { paused = true; pauseEl.classList.remove("hidden"); } });
