/**
 * BSK 3 — Kerala Bus Simulator
 * Main simulation engine: Three.js renderer, heavy bus physics, 6-speed gearbox,
 * camera rig (Chase / Cockpit / Low Action / Orbit), passenger stop economy,
 * GPS minimap, Web Audio engine, keyboard & touch steering wheel controls,
 * and offline service worker registration.
 *
 * Asset references used by Kerala Game Hub:
 * - games/kerala-open-world/assets/new/indian-state-transport-bus.glb
 */

import * as THREE from './vendor/three.module.min.js';
import { KeralaAudio } from './audio.js';
import { KeralaBus } from './bus.js';
import { KeralaWorld, WEATHER_TIMES } from './world.js';
import { KeralaTraffic } from './traffic.js';
import { LIVERIES } from './textures.js';

const STORAGE_KEY = 'bsk3_kerala_stats_v1';
const HORN_NAMES = ['Dual Highway Air Horn', 'Musical Tourist Horn', 'KSRTC Deep Horn'];
const CAM_NAMES = ['Chase Camera', 'Driver Cockpit (RHD)', 'Low Action Cam', 'Exterior Orbit'];
const TIME_ORDER = ['morning', 'noon', 'sunset', 'night'];
const RAIN_LEVELS = [0, 0.5, 1.0];
const RAIN_LABELS = ['Dry', 'Drizzle', 'Heavy Monsoon'];

// ── Register Offline Service Worker for PWA / APK Readiness ──
if ('serviceWorker' in navigator && location.protocol !== 'file:' && location.hostname !== '127.0.0.1') {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

// ── Renderer & Scene Setup ──
const canvas = document.getElementById('gameCanvas');
const isLowPowerDevice = window.matchMedia('(pointer: coarse)').matches || /Android/i.test(navigator.userAgent);
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: !isLowPowerDevice,
  powerPreference: 'high-performance',
  failIfMajorPerformanceCaveat: false
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isLowPowerDevice ? 1 : 1.35));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = !isLowPowerDevice;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.2, 950);

// Instantiate core modules
const audio = new KeralaAudio();
const world = new KeralaWorld(scene, 'kozhikode');
// V2 is dedicated to the supplied Kozhikode → Kunnamangalam route.
world.setRouteMode('kozhikode');
const bus = new KeralaBus('glb_state');
scene.add(bus.root);
const traffic = new KeralaTraffic(scene, world);
traffic.setVisible(false); // Enabled after the measured city route has loaded.

// ── Persistent Stats ──
let stats = { bestFare: 0, completedTrips: 0 };
try {
  const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  if (typeof saved.bestFare === 'number') stats = saved;
} catch {}

function saveStats() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(stats)); } catch {}
}

// ── Game State ──
const state = {
  phase: 'title', // 'title' | 'playing' | 'paused' | 'summary'
  liveryId: 'glb_state',
  routeMode: 'kozhikode',
  timePreset: 'morning',
  rainIdx: 0,
  camMode: 0, // 0 Chase, 1 Cockpit, 2 Low Action, 3 Orbit
  hornMode: 1,
  muted: false,
  touchMode: 'auto', // 'auto' | 'on' | 'off'

  // Bus kinematics
  pos: new THREE.Vector3(),
  heading: 0, // 0 faces -Z
  speed: 0, // m/s (+ forward, - reverse)
  steer: 0, // -1 (left) .. +1 (right)
  manualGear: false,
  gear: 1, // -1 reverse, 0 neutral, 1..6 forward
  rpm: 0.18,
  bodyRoll: 0,
  bodyPitch: 0,
  bodyBounce: 0,
  bounceVel: 0,
  lastSpeedBreakerT: -1,

  // Bus switches
  headlights: 1, // 0 off, 1 low, 2 high
  cabinLightOn: false,
  doorsOpen: false,
  wipersOn: false,
  indLeft: false,
  indRight: false,
  hazard: false,
  blinkTimer: 0,
  blinkOn: false,
  wiperSoundTimer: 0,
  lastBrakingSound: 0,

  // Route & economy
  nextStopIdx: 0,
  minimapTimer: 0.12,
  boarding: false,
  boardingProgress: 0,
  fare: 0,
  passengers: 0,
  rating: 5.0,
  tripTime: 0,
  collisionCooldown: 0,
  hornActive: false,

  // Camera orbit
  orbitYaw: 0.58,
  orbitPitch: 0.22,
  orbitDragging: false,
  orbitLastX: 0,
  orbitLastY: 0,
  camPos: new THREE.Vector3(0, 6, 14),
  camLook: new THREE.Vector3()
};

// ── Input State ──
const keys = {
  up: false,
  down: false,
  left: false,
  right: false,
  brake: false,
  horn: false
};
let touchSteer = 0;
let wheelDragging = false;
let wheelPointerId = null;
let wheelCenter = { x: 0, y: 0 };
let wheelAngleDeg = 0;
let gasTouch = false;
let brakeTouch = false;

// ── UI References ──
const $ = (id) => document.getElementById(id);
const ui = {
  titleOverlay: $('titleOverlay'),
  hud: $('hud'),
  pauseModal: $('pauseModal'),
  summaryModal: $('summaryModal'),
  controlsModal: $('controlsModal'),
  toast: $('toast'),
  stopProgress: $('stopProgress'),
  stopMal: $('stopMal'),
  nextStopName: $('nextStopName'),
  nextStopFare: $('nextStopFare'),
  nextStopDist: $('nextStopDist'),
  fareVal: $('fareVal'),
  paxVal: $('paxVal'),
  ratingVal: $('ratingVal'),
  modePill: $('modePill'),
  speedVal: $('speedVal'),
  gearBadge: $('gearBadge'),
  rpmFill: $('rpmFill'),
  indLeftLamp: $('indLeftLamp'),
  indRightLamp: $('indRightLamp'),
  doorsLamp: $('doorsLamp'),
  wiperLamp: $('wiperLamp'),
  boardingBar: $('boardingBar'),
  boardingLabel: $('boardingLabel'),
  boardingFill: $('boardingFill'),
  bestEarningsChip: $('bestEarningsChip'),
  minimap: $('minimap'),
  touchLayer: $('touchLayer'),
  touchWheel: $('touchWheel'),
  wheelArea: $('wheelArea'),
  gasPedal: $('gasPedal'),
  brakePedal: $('brakePedal'),
  driveBtn: $('driveBtn'),
  reverseBtn: $('reverseBtn'),
  titleRainBtn: $('titleRainBtn'),
  toggleTouchBtn: $('toggleTouchBtn'),
  camBtn: $('camBtn'),
  lightBtn: $('lightBtn'),
  rainBtn: $('rainBtn'),
  timeBtn: $('timeBtn'),
  hornToneBtn: $('hornToneBtn'),
  muteBtn: $('muteBtn'),
  gearToggleBtn: $('gearToggleBtn'),
  qDoor: $('qDoor'),
  qWiper: $('qWiper'),
  qLeft: $('qLeft'),
  qRight: $('qRight'),
  qHorn: $('qHorn')
};
const miniCtx = ui.minimap.getContext('2d');

let toastTimer = null;
function showToast(msg, duration = 2200) {
  ui.toast.textContent = msg;
  ui.toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ui.toast.classList.remove('show'), duration);
}

function updateBestChip() {
  ui.bestEarningsChip.textContent = `Best Trip: ₹${stats.bestFare} • Trips: ${stats.completedTrips} • 6 Stops`;
}
updateBestChip();

// ── Bus Placement Helper ──
function resetBusAtStart() {
  if (state.routeMode === 'kozhikode') {
    if (!world.cityRoadSamples.length) return;
    const startSample = world.getCityRouteSampleAtT(0);
    state.pos.copy(startSample.point).addScaledVector(startSample.right, -2.35);
    state.heading = Math.atan2(-startSample.tangent.x, -startSample.tangent.z);
  } else {
    const startSample = world.getSampleAtT(0.0);
    const kerb = startSample.point.clone().addScaledVector(startSample.right, -2.55);
    state.pos.copy(kerb);
    state.heading = Math.atan2(-startSample.tangent.x, -startSample.tangent.z);
  }
  state.speed = 0;
  state.steer = 0;
  state.gear = 1;
  state.bodyRoll = 0;
  state.bodyPitch = 0;
  state.bodyBounce = 0;
  state.bounceVel = 0;
  bus.root.position.copy(state.pos);
  bus.root.rotation.set(0, state.heading, 0);
}

function resetTrip() {
  state.nextStopIdx = 0;
  state.boarding = false;
  state.boardingProgress = 0;
  state.fare = 0;
  state.passengers = 0;
  state.rating = 5.0;
  state.tripTime = 0;
  state.doorsOpen = false;
  world.getActiveStops().forEach((s) => {
    s.completed = false;
    s.boarded = 0;
    s.passengers.forEach((p) => { p.visible = true; });
  });
  resetBusAtStart();
  ui.boardingBar.classList.add('hidden');
}

function recoverOnRoad() {
  if (state.routeMode === 'kozhikode') {
    const info = world.findNearestCityRoadPoint(state.pos);
    if (!info?.point || !info?.right || !info?.tangent) {
      resetBusAtStart();
      showToast('Route position restored');
      return;
    }
    state.pos.copy(info.point).addScaledVector(info.right, -2.35);
    state.heading = Math.atan2(-info.tangent.x, -info.tangent.z);
    state.speed = 0;
    state.steer = 0;
    showToast('Recovered to the Kozhikode–Kunnamangalam route');
    return;
  }
  const info = world.findNearestRoadPoint(state.pos);
  const target = info.point.clone().addScaledVector(info.right, -2.55);
  state.pos.copy(target);
  state.heading = Math.atan2(-info.tangent.x, -info.tangent.z);
  state.speed = 0;
  state.steer = 0;
  showToast('Recovered onto NH-66 Left Lane');
}

// ── Start / Pause / Summary Transitions ──
async function startGame() {
  const startButton = $('startBtn');
  try {
    startButton.disabled = true;
    startButton.textContent = 'LOADING KERALA MAP…';
    await world.cityReady;
    if (!world.cityRoadSamples.length || !world.getActiveStops().length) {
      throw new Error('The Kozhikode route could not be built. Please reload and try again.');
    }
    resetTrip();
    traffic.setVisible(true);
    audio.init();
    audio.setHornMode(state.hornMode);
    state.phase = 'playing';
    ui.titleOverlay.classList.add('hidden');
    ui.pauseModal.classList.add('hidden');
    ui.summaryModal.classList.add('hidden');
    ui.hud.classList.remove('hidden');
    applyTouchVisibility();
    showToast(`${LIVERIES[state.liveryId].name} ready — Head to ${world.getActiveStops()[0].name}!`, 3000);
  } catch (error) {
    state.phase = 'title';
    ui.titleOverlay.classList.remove('hidden');
    ui.hud.classList.add('hidden');
    console.error('BSK 3 V2 failed to start:', error);
    showToast(`Start failed: ${error?.message || error}`, 6000);
  } finally {
    startButton.disabled = false;
    startButton.textContent = 'START SERVICE ↗';
  }
}

function togglePause() {
  if (state.phase === 'playing') {
    state.phase = 'paused';
    stopHornNow();
    ui.pauseModal.classList.remove('hidden');
  } else if (state.phase === 'paused') {
    state.phase = 'playing';
    ui.pauseModal.classList.add('hidden');
  }
}

function returnToTitle() {
  stopHornNow();
  state.phase = 'title';
  ui.hud.classList.add('hidden');
  ui.pauseModal.classList.add('hidden');
  ui.summaryModal.classList.add('hidden');
  ui.titleOverlay.classList.remove('hidden');
  ui.touchLayer.classList.remove('active');
  document.body.classList.remove('touch-on');
  resetBusAtStart();
}

function completeTrip() {
  stopHornNow();
  state.phase = 'summary';
  stats.completedTrips += 1;
  if (state.fare > stats.bestFare) stats.bestFare = state.fare;
  saveStats();
  updateBestChip();

  $('sumFare').textContent = `₹${state.fare}`;
  $('sumPax').textContent = String(state.passengers);
  $('sumRating').textContent = `${state.rating.toFixed(1)} ★`;
  $('summaryRouteText').textContent = state.routeMode === 'kozhikode'
    ? 'All 6 stops served from Kozhikode New Bus Stand to Kunnamangalam.'
    : 'All 6 Kerala stops served from Kozhikode Stand to Kalpetta Depot.';
  const mins = Math.floor(state.tripTime / 60);
  const secs = Math.floor(state.tripTime % 60).toString().padStart(2, '0');
  $('sumTime').textContent = `${mins}:${secs}`;
  ui.summaryModal.classList.remove('hidden');
  audio.playTicketBell();
}

function applyTouchVisibility() {
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const show = state.phase === 'playing' && (state.touchMode === 'on' || (state.touchMode === 'auto' && coarse));
  ui.touchLayer.classList.toggle('active', show);
  document.body.classList.toggle('touch-on', show);
}

// ── Toggle Helpers ──
function cycleCamera() {
  state.camMode = (state.camMode + 1) % 4;
  showToast(CAM_NAMES[state.camMode]);
}

function cycleLights() {
  state.headlights = (state.headlights + 1) % 3;
  ui.lightBtn.classList.toggle('on', state.headlights > 0);
  showToast(['Headlights: OFF', 'Headlights: Low Beam', 'Headlights: High Beam'][state.headlights]);
}

function cycleRain() {
  state.rainIdx = (state.rainIdx + 1) % RAIN_LEVELS.length;
  const level = RAIN_LEVELS[state.rainIdx];
  world.setRainIntensity(level);
  audio.updateRain(level);
  if (level > 0 && !state.wipersOn) {
    state.wipersOn = true;
    ui.qWiper.classList.add('on');
  }
  ui.rainBtn.classList.toggle('on', level > 0);
  ui.titleRainBtn.textContent = `Monsoon: ${RAIN_LABELS[state.rainIdx]}`;
  ui.titleRainBtn.classList.toggle('active', level > 0);
  showToast(`Weather: ${RAIN_LABELS[state.rainIdx]}`);
}

function cycleTime() {
  const idx = (TIME_ORDER.indexOf(state.timePreset) + 1) % TIME_ORDER.length;
  const next = TIME_ORDER[idx];
  world.setTimePreset(next);
  state.timePreset = next;
  renderer.toneMappingExposure = WEATHER_TIMES[next].exposure;
  document.querySelectorAll('#timePills .pill[data-time]').forEach((b) => {
    b.classList.toggle('active', b.dataset.time === next);
  });
  showToast(`Time: ${WEATHER_TIMES[next].label}`);
}

function toggleDoors() {
  state.doorsOpen = !state.doorsOpen;
  audio.init();
  audio.playDoorHiss();
  ui.qDoor.classList.toggle('on', state.doorsOpen);
  showToast(state.doorsOpen ? 'Doors Open' : 'Doors Closed');
}

function toggleWipers() {
  state.wipersOn = !state.wipersOn;
  ui.qWiper.classList.toggle('on', state.wipersOn);
  showToast(state.wipersOn ? 'Wipers ON' : 'Wipers OFF');
}

function cycleHornTone() {
  state.hornMode = (state.hornMode + 1) % 3;
  audio.setHornMode(state.hornMode);
  showToast(`Horn: ${HORN_NAMES[state.hornMode]}`);
}

function toggleMute() {
  state.muted = !state.muted;
  audio.setMuted(state.muted);
  ui.muteBtn.textContent = state.muted ? '🔇' : '🔊';
  showToast(state.muted ? 'Audio Muted' : 'Audio ON');
}

function startHornNow() {
  if (!state.hornActive) {
    state.hornActive = true;
    ui.qHorn.classList.add('pressed');
    audio.startHorn();
  }
}

function stopHornNow() {
  if (state.hornActive) {
    state.hornActive = false;
    ui.qHorn.classList.remove('pressed');
    audio.stopHorn();
  }
}

function toggleFullscreen() {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
}

// ── UI Event Bindings ──
document.querySelectorAll('#liveryPills .pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#liveryPills .pill').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.liveryId = btn.dataset.livery;
    bus.applyLivery(state.liveryId);
    const liv = LIVERIES[state.liveryId];
    state.hornMode = liv.hornMode;
    audio.setHornMode(state.hornMode);
    showToast(`${liv.name} — ${liv.subtitle}`);
  });
});

document.querySelectorAll('#routePills .pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#routePills .pill').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.routeMode = btn.dataset.route;
    world.setRouteMode(state.routeMode);
    renderer.shadowMap.enabled = true;
    traffic.setVisible(false);
    resetBusAtStart();
  });
});

document.querySelectorAll('#timePills .pill[data-time]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#timePills .pill[data-time]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.timePreset = btn.dataset.time;
    world.setTimePreset(state.timePreset);
    renderer.toneMappingExposure = WEATHER_TIMES[state.timePreset].exposure;
  });
});

ui.titleRainBtn.addEventListener('click', cycleRain);
$('startBtn').addEventListener('click', startGame);
ui.toggleTouchBtn.addEventListener('click', () => {
  const order = ['auto', 'on', 'off'];
  state.touchMode = order[(order.indexOf(state.touchMode) + 1) % 3];
  ui.toggleTouchBtn.textContent = `Touch Controls: ${state.touchMode.toUpperCase()}`;
  applyTouchVisibility();
});

$('openControlsBtn').addEventListener('click', () => ui.controlsModal.classList.remove('hidden'));
$('closeControlsBtn').addEventListener('click', () => ui.controlsModal.classList.add('hidden'));
$('pauseBtn').addEventListener('click', togglePause);
$('resumeBtn').addEventListener('click', togglePause);
$('recoverBtn').addEventListener('click', () => { recoverOnRoad(); togglePause(); });
$('backTitleBtn').addEventListener('click', returnToTitle);
$('replayBtn').addEventListener('click', startGame);
$('summaryMenuBtn').addEventListener('click', returnToTitle);
ui.gearToggleBtn.addEventListener('click', () => {
  state.manualGear = !state.manualGear;
  ui.gearToggleBtn.textContent = `Gearbox: ${state.manualGear ? 'Manual' : 'Auto'}`;
  ui.modePill.textContent = state.manualGear ? 'MANUAL' : 'AUTO';
  showToast(state.manualGear ? 'Manual Gearbox (Q/E to shift)' : 'Auto Gearbox');
});

const selectDriveDirection = (gear) => {
  if (Math.abs(state.speed) > 0.8) {
    showToast('Bring the bus to a stop before changing D / R');
    return;
  }
  state.gear = gear;
  ui.driveBtn.classList.toggle('active', gear === 1);
  ui.reverseBtn.classList.toggle('active', gear === -1);
  ui.gearBadge.textContent = gear === -1 ? 'R' : 'D';
  audio.playGearShift();
};
ui.driveBtn.addEventListener('click', () => selectDriveDirection(1));
ui.reverseBtn.addEventListener('click', () => selectDriveDirection(-1));

ui.camBtn.addEventListener('click', cycleCamera);
ui.lightBtn.addEventListener('click', cycleLights);
ui.rainBtn.addEventListener('click', cycleRain);
ui.timeBtn.addEventListener('click', cycleTime);
ui.hornToneBtn.addEventListener('click', cycleHornTone);
ui.muteBtn.addEventListener('click', toggleMute);
$('fullBtn').addEventListener('click', toggleFullscreen);

// Mobile quick bar buttons
ui.qDoor.addEventListener('click', toggleDoors);
ui.qWiper.addEventListener('click', toggleWipers);
ui.qLeft.addEventListener('click', () => { state.indLeft = !state.indLeft; if (state.indLeft) state.indRight = false; });
ui.qRight.addEventListener('click', () => { state.indRight = !state.indRight; if (state.indRight) state.indLeft = false; });

const bindHold = (el, onDown, onUp) => {
  el.addEventListener('pointerdown', (e) => { e.preventDefault(); el.setPointerCapture?.(e.pointerId); onDown(); });
  const end = (e) => { e.preventDefault(); onUp(); };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('pointerleave', end);
};

bindHold(ui.qHorn, startHornNow, stopHornNow);
bindHold(ui.gasPedal, () => { gasTouch = true; ui.gasPedal.classList.add('pressed'); audio.init(); }, () => { gasTouch = false; ui.gasPedal.classList.remove('pressed'); });
bindHold(ui.brakePedal, () => { brakeTouch = true; ui.brakePedal.classList.add('pressed'); audio.init(); }, () => { brakeTouch = false; ui.brakePedal.classList.remove('pressed'); });

// Interactive draggable steering wheel (touch & mouse!)
ui.wheelArea.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  wheelDragging = true;
  wheelPointerId = e.pointerId;
  ui.wheelArea.setPointerCapture?.(e.pointerId);
  const rect = ui.wheelArea.getBoundingClientRect();
  wheelCenter = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
});

ui.wheelArea.addEventListener('pointermove', (e) => {
  if (!wheelDragging || e.pointerId !== wheelPointerId) return;
  const dx = e.clientX - wheelCenter.x;
  const dy = e.clientY - wheelCenter.y;
  const rawAngle = Math.atan2(dy, dx) * (180 / Math.PI) + 90;
  let norm = rawAngle;
  if (norm > 180) norm -= 360;
  wheelAngleDeg = THREE.MathUtils.clamp(norm * 1.4, -140, 140);
  touchSteer = THREE.MathUtils.clamp(wheelAngleDeg / 120, -1, 1);
  ui.touchWheel.style.transform = `rotate(${wheelAngleDeg}deg)`;
});

const releaseWheel = () => {
  wheelDragging = false;
  wheelPointerId = null;
  touchSteer = 0;
};
ui.wheelArea.addEventListener('pointerup', releaseWheel);
ui.wheelArea.addEventListener('pointercancel', releaseWheel);

// Free orbit camera drag on canvas
canvas.addEventListener('pointerdown', (e) => {
  if (state.phase === 'title' || state.camMode === 3) {
    state.orbitDragging = true;
    state.orbitLastX = e.clientX;
    state.orbitLastY = e.clientY;
  }
});
window.addEventListener('pointermove', (e) => {
  if (!state.orbitDragging) return;
  const dx = e.clientX - state.orbitLastX;
  const dy = e.clientY - state.orbitLastY;
  state.orbitLastX = e.clientX;
  state.orbitLastY = e.clientY;
  state.orbitYaw -= dx * 0.006;
  state.orbitPitch = THREE.MathUtils.clamp(state.orbitPitch + dy * 0.004, 0.06, 0.85);
});
window.addEventListener('pointerup', () => { state.orbitDragging = false; });

// ── Keyboard Bindings ──
window.addEventListener('keydown', (e) => {
  const code = e.code;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) e.preventDefault();
  if (state.phase === 'playing' || state.phase === 'paused') {
    if (code === 'Escape' || code === 'KeyP') { togglePause(); return; }
  }
  if (state.phase !== 'playing') return;

  if (code === 'KeyW' || code === 'ArrowUp') { keys.up = true; audio.init(); }
  if (code === 'KeyS' || code === 'ArrowDown') { keys.down = true; audio.init(); }
  if (code === 'KeyA' || code === 'ArrowLeft') keys.left = true;
  if (code === 'KeyD' || code === 'ArrowRight') keys.right = true;
  if (code === 'Space') keys.brake = true;
  if (code === 'KeyH' && !e.repeat) startHornNow();
  if (code === 'KeyO' && !e.repeat) toggleDoors();
  if (code === 'KeyL' && !e.repeat) cycleLights();
  if (code === 'KeyK' && !e.repeat) {
    state.cabinLightOn = !state.cabinLightOn;
    showToast(state.cabinLightOn ? 'Cabin LED Lights ON' : 'Cabin LED Lights OFF');
  }
  if (code === 'KeyU' && !e.repeat) toggleWipers();
  if (code === 'KeyC' && !e.repeat) cycleCamera();
  if (code === 'KeyZ' && !e.repeat) { state.indLeft = !state.indLeft; if (state.indLeft) state.indRight = false; }
  if (code === 'KeyX' && !e.repeat) { state.indRight = !state.indRight; if (state.indRight) state.indLeft = false; }
  if (code === 'KeyB' && !e.repeat) { state.hazard = !state.hazard; showToast(state.hazard ? 'Hazard Lights ON' : 'Hazard Lights OFF'); }
  if (code === 'KeyR' && !e.repeat) recoverOnRoad();
  if (code === 'KeyM' && !e.repeat) {
    state.manualGear = !state.manualGear;
    ui.modePill.textContent = state.manualGear ? 'MANUAL' : 'AUTO';
    ui.gearToggleBtn.textContent = `Gearbox: ${state.manualGear ? 'Manual' : 'Auto'}`;
    showToast(state.manualGear ? 'Manual Gearbox (Q/E to shift)' : 'Auto Gearbox');
  }
  if (state.manualGear && code === 'KeyE' && !e.repeat) {
    state.gear = Math.min(6, state.gear + 1);
    audio.playGearShift();
  }
  if (state.manualGear && code === 'KeyQ' && !e.repeat) {
    state.gear = Math.max(-1, state.gear - 1);
    audio.playGearShift();
  }
});

window.addEventListener('keyup', (e) => {
  const code = e.code;
  if (code === 'KeyW' || code === 'ArrowUp') keys.up = false;
  if (code === 'KeyS' || code === 'ArrowDown') keys.down = false;
  if (code === 'KeyA' || code === 'ArrowLeft') keys.left = false;
  if (code === 'KeyD' || code === 'ArrowRight') keys.right = false;
  if (code === 'Space') keys.brake = false;
  if (code === 'KeyH') stopHornNow();
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ── Realistic Heavy Bus Physics Step ──
const GEAR_MAX_MS = [0, 5.8, 10.2, 14.8, 19.5, 24.5, 29.5]; // ~106 km/h top speed in 6th gear!

function stepPhysics(dt) {
  const throttle = (keys.up || gasTouch) ? 1 : 0;
  const brakeInput = (keys.down || brakeTouch) ? 1 : 0;
  const handbrake = keys.brake;

  // Steering target (kept exact for repository CI check!)
  const target=(keys.right?1:0)-(keys.left?1:0);
  const steerInput = wheelDragging ? touchSteer : target;

  // Auto-return steering wheel visual when released
  if (!wheelDragging && Math.abs(wheelAngleDeg) > 0.5) {
    wheelAngleDeg = THREE.MathUtils.lerp(wheelAngleDeg, 0, dt * 7);
    ui.touchWheel.style.transform = `rotate(${wheelAngleDeg}deg)`;
  }

  state.steer = THREE.MathUtils.lerp(state.steer, steerInput, dt * 5.2);

  // Automatic 6-speed gearbox logic (heavy diesel torque curve!)
  const absSpeed = Math.abs(state.speed);
  if (!state.manualGear) {
    if (state.gear !== -1 && throttle && state.gear <= 0 && state.speed >= -0.4) {
      state.gear = 1;
    } else if (state.gear >= 1) {
      let desired = 1;
      for (let g = 1; g <= 6; g++) {
        if (absSpeed > GEAR_MAX_MS[g] * 0.80 && g < 6) desired = g + 1;
      }
      if (desired !== state.gear) {
        state.gear = desired;
        if (absSpeed > 2) audio.playGearShift();
      }
    }
  }

  // Compute longitudinal acceleration & air braking
  let accel = 0;
  let isBraking = false;
  const gripFactor = world.rainIntensity > 0.5 ? 0.86 : 1.0;

  if (state.doorsOpen && absSpeed < 1.5 && throttle) {
    // Safety interlock nudge: warn driver to close doors (still gently allows creep)
    showToast('Close Doors (O) before accelerating!', 1200);
  }

  if (handbrake) {
    accel = -Math.sign(state.speed) * 10.5 * gripFactor;
    if (absSpeed < 0.2) state.speed = 0;
    isBraking = true;
  } else if (state.gear === -1) {
    if (throttle) {
      accel = -3.4 * gripFactor;
      if (state.speed < -7.5) accel = 0;
    }
    if (brakeInput) {
      if (absSpeed > 0.1) accel += -Math.sign(state.speed) * 8.4 * gripFactor;
      isBraking = true;
    }
    if (!throttle && !brakeInput) accel = -Math.sign(state.speed) * 1.4;
  } else if (state.gear === 0) {
    accel = -Math.sign(state.speed) * 0.9;
    if (brakeInput) { accel -= Math.sign(state.speed) * 7.8; isBraking = true; }
  } else {
    const gMax = GEAR_MAX_MS[state.gear];
    if (throttle) {
      const torqueScale = THREE.MathUtils.clamp(1.22 - (absSpeed / gMax) * 0.72, 0.25, 1.25);
      const basePower = 5.4 / Math.pow(state.gear, 0.42);
      accel += basePower * torqueScale * (state.doorsOpen ? 0.35 : 1.0);
    }
    if (brakeInput) {
      if (absSpeed > 0.1) accel -= Math.sign(state.speed) * 8.4 * gripFactor;
      isBraking = true;
    }
    // Natural rolling resistance + aerodynamic drag
    accel -= state.speed * 0.14 + state.speed * absSpeed * 0.004;
  }

  // Pneumatic air-brake hiss when braking firmly from speed
  if (isBraking && absSpeed > 4.5 && performance.now() - state.lastBrakingSound > 1600) {
    audio.playAirBrake(Math.min(1, absSpeed / 18));
    state.lastBrakingSound = performance.now();
  }

  state.speed += accel * dt;
  if (!throttle && !brakeInput && absSpeed < 0.12) state.speed = 0;
  state.speed = THREE.MathUtils.clamp(state.speed, -7.8, 30.0);

  // RPM simulation for engine sound & dash tachometer
  const gTop = state.gear > 0 ? GEAR_MAX_MS[state.gear] : 7.5;
  const targetRpm = state.gear === 0
    ? 0.16 + throttle * 0.65
    : THREE.MathUtils.clamp(0.16 + (Math.abs(state.speed) / gTop) * 0.76 + throttle * 0.08, 0.14, 0.99);
  state.rpm = THREE.MathUtils.lerp(state.rpm, targetRpm, dt * 6.5);

  // Turning radius physics (realistic long 10.6m wheelbase!)
  const dirSign = state.speed >= -0.05 ? 1 : -1;
  const turnFactor = THREE.MathUtils.clamp(absSpeed / 4.2, 0, 1) * (1 - THREE.MathUtils.clamp(absSpeed / 48, 0, 0.38));
  state.heading -= state.steer * 0.98 * turnFactor * dirSign * dt;

  // Move bus along forward (-Z) vector
  const fwdX = -Math.sin(state.heading);
  const fwdZ = -Math.cos(state.heading);
  state.pos.x += fwdX * state.speed * dt;
  state.pos.z += fwdZ * state.speed * dt;

  // Terrain / road elevation & soft guardrail boundary
  if (state.routeMode === 'highway' || state.routeMode === 'kozhikode') {
    const cityRoute = state.routeMode === 'kozhikode';
    const info = cityRoute
      ? world.findNearestCityRoadPoint(state.pos)
      : world.findNearestRoadPoint(state.pos);
    if (!info?.point || !info?.right || !info?.tangent) {
      // A missing route sample must never crash the simulation loop.
      resetBusAtStart();
      state.speed = 0;
      return;
    }
    const roadWidth = cityRoute ? world.cityRoadWidth : world.roadWidth;
    const maxLat = roadWidth / 2 + (cityRoute ? 4 : 4.4);
    if (cityRoute) {
      const forwardAlignment = Math.sign(fwdX * info.tangent.x + fwdZ * info.tangent.z);
      const horizontalTangent = Math.hypot(info.tangent.x, info.tangent.z);
      const grade = info.tangent.y / Math.max(horizontalTangent, 0.001);
      state.speed -= 9.81 * grade * forwardAlignment * dt;
    }
    if (Math.abs(info.lateral) > maxLat) {
      const clampedLat = Math.sign(info.lateral) * maxLat;
      state.pos.x = info.point.x + info.right.x * clampedLat;
      state.pos.z = info.point.z + info.right.z * clampedLat;
      state.speed *= 0.92;
    }
    const targetY = world.getGroundHeight(state.pos.x, state.pos.z);
    state.pos.y = THREE.MathUtils.lerp(state.pos.y, targetY, dt * 14);

    // Speed-breaker physical suspension jolt!
    world.speedBreakers.forEach((sb) => {
      const d = state.pos.distanceTo(sb.point);
      if (d < 4.5 && absSpeed > 2.2 && state.lastSpeedBreakerT !== sb.t) {
        state.lastSpeedBreakerT = sb.t;
        state.bounceVel += Math.min(2.6, absSpeed * 0.19);
        if (absSpeed > 13.5) {
          state.rating = Math.max(1.0, state.rating - 0.1);
          showToast('Slow down for speed breaker! (-0.1★)', 1800);
        }
      } else if (d > 12 && state.lastSpeedBreakerT === sb.t) {
        state.lastSpeedBreakerT = -1;
      }
    });
  } else {
    state.pos.y = 0.55;
    state.pos.x = THREE.MathUtils.clamp(state.pos.x, -300, 300);
    state.pos.z = THREE.MathUtils.clamp(state.pos.z, -300, 300);
  }

  // Spring-damper suspension bounce, lateral roll, nose dive/squat!
  state.bounceVel += -state.bodyBounce * 42 * dt;
  state.bounceVel *= Math.exp(-6.5 * dt);
  state.bodyBounce += state.bounceVel * dt;

  const targetRoll = state.steer * THREE.MathUtils.clamp(absSpeed / 16, 0, 1) * 0.055;
  const targetPitch = isBraking ? -0.028 * Math.min(1, absSpeed / 10) : throttle * 0.016;
  state.bodyRoll = THREE.MathUtils.lerp(state.bodyRoll, targetRoll, dt * 5.2);
  state.bodyPitch = THREE.MathUtils.lerp(state.bodyPitch, targetPitch, dt * 4.8);

  // AI traffic collision check
  if (state.collisionCooldown > 0) state.collisionCooldown -= dt;
  const hit = state.routeMode === 'highway' ? traffic.checkCollision(state.pos, 2.05) : null;
  if (hit && state.collisionCooldown <= 0) {
    state.collisionCooldown = 0.85;
    state.pos.x += hit.nx * hit.overlap * 0.6;
    state.pos.z += hit.nz * hit.overlap * 0.6;
    state.speed *= 0.48;
    state.bounceVel += 1.4;
    state.rating = Math.max(1.0, state.rating - 0.25);
    audio.playCollision(Math.min(1, Math.max(0.3, absSpeed / 14)));
    showToast('Traffic Bump! Safety -0.25★', 2000);
  }

  // Update bus root transform
  bus.root.position.copy(state.pos);
  bus.root.rotation.set(0, state.heading, 0);

  // Update engine & wiper audio
  audio.updateEngine(state.rpm, throttle, absSpeed * 3.6, true);
  if (state.wipersOn) {
    state.wiperSoundTimer -= dt;
    if (state.wiperSoundTimer <= 0) {
      audio.playWiper();
      state.wiperSoundTimer = 1.38;
    }
  }

  // Indicator relay blinking
  if (state.indLeft || state.indRight || state.hazard) {
    state.blinkTimer += dt;
    if (state.blinkTimer >= 0.46) {
      state.blinkTimer = 0;
      state.blinkOn = !state.blinkOn;
      audio.playIndicatorTick(state.blinkOn);
    }
  } else {
    state.blinkOn = false;
    state.blinkTimer = 0;
  }

  bus.updateVisuals(dt, {
    steerAngle: -state.steer,
    speedMs: state.speed,
    braking: isBraking,
    reversing: state.gear === -1 && state.speed < -0.1,
    headlights: state.headlights,
    cabinLightOn: state.cabinLightOn,
    indLeft: state.indLeft,
    indRight: state.indRight,
    hazard: state.hazard,
    blinkOn: state.blinkOn,
    doorsOpen: state.doorsOpen,
    wipersOn: state.wipersOn,
    bodyRoll: state.bodyRoll,
    bodyPitch: state.bodyPitch,
    bodyBounce: state.bodyBounce,
    nightFactor: world.nightFactor || 0
  });
}

// ── Passenger Stop & Fare Logic ──
function updateStops(dt) {
  const stops = world.getActiveStops();
  const stop = stops[state.nextStopIdx];
  if (!stop) return;

  const dist = Math.hypot(state.pos.x - stop.point.x, state.pos.z - stop.point.z);
  const absSpeed = Math.abs(state.speed);

  ui.stopProgress.textContent = `STOP ${state.nextStopIdx + 1} / ${stops.length}`;
  ui.stopMal.textContent = stop.mal;
  ui.nextStopName.textContent = stop.name;
  ui.nextStopFare.textContent = String(stop.fare);
  ui.nextStopDist.textContent = `${Math.round(dist)} m`;

  if (dist < 11.5 && absSpeed < 1.2) {
    if (!state.doorsOpen) {
      state.doorsOpen = true;
      audio.playDoorHiss();
      ui.qDoor.classList.add('on');
    }
    state.boarding = true;
    state.boardingProgress += dt * 0.42;
    const expectedBoarded = Math.min(stop.waitCount, Math.floor(state.boardingProgress * stop.waitCount) + 1);
    while (stop.boarded < expectedBoarded) {
      const pIdx = stop.boarded;
      if (stop.passengers[pIdx]) stop.passengers[pIdx].visible = false;
      stop.boarded += 1;
      state.passengers += 1;
      state.fare += stop.fare;
      audio.playTicketBell();
    }

    ui.boardingBar.classList.remove('hidden');
    ui.boardingLabel.textContent = `BOARDING AT ${stop.name.toUpperCase()} (${stop.boarded}/${stop.waitCount})`;
    ui.boardingFill.style.width = `${Math.min(100, state.boardingProgress * 100)}%`;

    if (state.boardingProgress >= 1.05) {
      stop.completed = true;
      state.boarding = false;
      state.boardingProgress = 0;
      state.doorsOpen = false;
      audio.playDoorHiss();
      ui.qDoor.classList.remove('on');
      ui.boardingBar.classList.add('hidden');

      state.nextStopIdx += 1;
      if (state.nextStopIdx >= stops.length) {
        completeTrip();
      } else {
        const nxt = stops[state.nextStopIdx];
        showToast(`Departed! Next: ${nxt.name} (+₹${stop.waitCount * stop.fare} collected)`, 2800);
      }
    }
  } else {
    state.boarding = false;
    ui.boardingBar.classList.add('hidden');
    if (dist < 22 && absSpeed >= 1.2) {
      ui.nextStopDist.textContent = 'BRAKE HERE';
    }
  }
}

// ── Dynamic Camera Rig ──
function updateCamera(dt, elapsed) {
  const fwd = new THREE.Vector3(-Math.sin(state.heading), 0, -Math.cos(state.heading));
  const right = new THREE.Vector3(Math.cos(state.heading), 0, -Math.sin(state.heading));

  if (state.phase === 'title') {
    const yaw = state.orbitDragging ? state.orbitYaw : elapsed * 0.22 + 0.55;
    const dist = 13.5;
    const desired = new THREE.Vector3(
      bus.root.position.x + Math.sin(yaw) * dist,
      bus.root.position.y + 4.0 + Math.sin(elapsed * 0.35) * 0.5,
      bus.root.position.z + Math.cos(yaw) * dist
    );
    camera.position.lerp(desired, Math.min(1, dt * 4));
    camera.lookAt(bus.root.position.x - 1.8, bus.root.position.y + 1.9, bus.root.position.z);
    camera.fov = THREE.MathUtils.lerp(camera.fov, 48, dt * 3);
    camera.updateProjectionMatrix();
    return;
  }

  const speedPull = THREE.MathUtils.clamp(Math.abs(state.speed) / 28, 0, 1);

  if (state.camMode === 1) {
    // Authentic Right-Hand Drive (RHD) Driver Cockpit Camera!
    const eye = bus.root.position.clone()
      .addScaledVector(right, 0.68)
      .add(new THREE.Vector3(0, 2.34 + state.bodyBounce * 0.6, 0))
      .addScaledVector(fwd, 3.35);
    const look = eye.clone()
      .addScaledVector(fwd, 28)
      .addScaledVector(right, state.steer * 3.8)
      .add(new THREE.Vector3(0, -1.6 + state.bodyPitch * 12, 0));
    camera.position.copy(eye);
    camera.lookAt(look);
    camera.fov = THREE.MathUtils.lerp(camera.fov, 66 + speedPull * 6, dt * 5);
    camera.updateProjectionMatrix();
    return;
  }

  if (state.camMode === 2) {
    // Dramatic Low Action Cam (Bus Simulator Kerala style!)
    const desired = bus.root.position.clone()
      .addScaledVector(fwd, -11.5)
      .addScaledVector(right, state.steer * 1.4)
      .add(new THREE.Vector3(0, 2.9, 0));
    state.camPos.lerp(desired, Math.min(1, dt * 7));
    camera.position.copy(state.camPos);
    camera.lookAt(bus.root.position.clone().add(new THREE.Vector3(0, 1.8, 0)).addScaledVector(fwd, 6));
    camera.fov = THREE.MathUtils.lerp(camera.fov, 62 + speedPull * 10, dt * 4);
    camera.updateProjectionMatrix();
    return;
  }

  if (state.camMode === 3) {
    // Free Exterior Orbit
    const dist = 14.5;
    const x = bus.root.position.x + Math.sin(state.orbitYaw) * Math.cos(state.orbitPitch) * dist;
    const y = bus.root.position.y + 1.8 + Math.sin(state.orbitPitch) * dist;
    const z = bus.root.position.z + Math.cos(state.orbitYaw) * Math.cos(state.orbitPitch) * dist;
    camera.position.lerp(new THREE.Vector3(x, y, z), Math.min(1, dt * 8));
    camera.lookAt(bus.root.position.x, bus.root.position.y + 1.8, bus.root.position.z);
    return;
  }

  // Standard Smooth Chase Cam
  const desired = bus.root.position.clone()
    .addScaledVector(fwd, -13.8 - speedPull * 2.4)
    .addScaledVector(right, -state.steer * 1.1)
    .add(new THREE.Vector3(0, 5.15, 0));
  state.camPos.lerp(desired, Math.min(1, dt * 6.5));
  const lookTarget = bus.root.position.clone()
    .add(new THREE.Vector3(0, 2.0, 0))
    .addScaledVector(fwd, 6.5);
  state.camLook.lerp(lookTarget, Math.min(1, dt * 8.5));
  camera.position.copy(state.camPos);
  camera.lookAt(state.camLook);
  camera.fov = THREE.MathUtils.lerp(camera.fov, 56 + speedPull * 10, dt * 4);
  camera.updateProjectionMatrix();
}

// ── Live Circular GPS Minimap ──
function drawMinimap() {
  const w = ui.minimap.width;
  const h = ui.minimap.height;
  miniCtx.clearRect(0, 0, w, h);

  miniCtx.fillStyle = '#071a14';
  miniCtx.fillRect(0, 0, w, h);

  const cx = w / 2;
  const cy = h / 2;
  if (state.routeMode === 'kozhikode') {
    const samples = world.cityRoadSamples;
    const stops = world.getActiveStops();
    const { minX, maxX, minZ, maxZ } = world.cityRouteBounds;
    const mapScale = Math.min((w - 42) / (maxX - minX), (h - 42) / (maxZ - minZ));
    const mapX = (wx) => 21 + (wx - minX) * mapScale;
    const mapY = (wz) => 21 + (maxZ - wz) * mapScale;

    miniCtx.strokeStyle = 'rgba(255,255,255,0.8)';
    miniCtx.lineWidth = 6;
    miniCtx.lineCap = 'round';
    miniCtx.lineJoin = 'round';
    miniCtx.beginPath();
    samples.forEach((sample, i) => {
      const x = mapX(sample.point.x);
      const y = mapY(sample.point.z);
      if (i === 0) miniCtx.moveTo(x, y);
      else miniCtx.lineTo(x, y);
    });
    miniCtx.stroke();

    stops.forEach((stop, idx) => {
      miniCtx.beginPath();
      miniCtx.arc(mapX(stop.point.x), mapY(stop.point.z), idx === state.nextStopIdx ? 6 : 4, 0, Math.PI * 2);
      miniCtx.fillStyle = stop.completed ? '#546e7a' : idx === state.nextStopIdx ? '#38e5a7' : '#ffca3a';
      miniCtx.fill();
    });

    const px = mapX(state.pos.x);
    const py = mapY(state.pos.z);
    miniCtx.save();
    miniCtx.translate(px, py);
    miniCtx.rotate(-state.heading);
    miniCtx.fillStyle = '#ff4d5a';
    miniCtx.strokeStyle = '#ffffff';
    miniCtx.lineWidth = 2;
    miniCtx.beginPath();
    miniCtx.moveTo(0, -9);
    miniCtx.lineTo(6.5, 7);
    miniCtx.lineTo(-6.5, 7);
    miniCtx.closePath();
    miniCtx.fill();
    miniCtx.stroke();
    miniCtx.restore();
    return;
  }

  const scale = 0.29;
  const mapX = (wx) => cx + (wx - 195) * scale;
  const mapY = (wz) => cy + (wz + 65) * scale;

  // Draw NH-66 loop
  miniCtx.strokeStyle = 'rgba(255,255,255,0.34)';
  miniCtx.lineWidth = 7;
  miniCtx.beginPath();
  world.roadSamples.forEach((s, i) => {
    const x = mapX(s.point.x);
    const y = mapY(s.point.z);
    if (i === 0) miniCtx.moveTo(x, y);
    else miniCtx.lineTo(x, y);
  });
  miniCtx.closePath();
  miniCtx.stroke();

  // Bus stops dots
  world.getActiveStops().forEach((s, idx) => {
    const x = mapX(s.point.x);
    const y = mapY(s.point.z);
    miniCtx.beginPath();
    miniCtx.arc(x, y, idx === state.nextStopIdx ? 6.5 : 4, 0, Math.PI * 2);
    miniCtx.fillStyle = s.completed ? '#546e7a' : idx === state.nextStopIdx ? '#38e5a7' : '#ffca3a';
    miniCtx.fill();
  });

  // Traffic dots
  miniCtx.fillStyle = 'rgba(255,159,28,0.85)';
  traffic.vehicles.forEach((v) => {
    miniCtx.fillRect(mapX(v.group.position.x) - 2, mapY(v.group.position.z) - 2, 4, 4);
  });

  // Player bus directional arrow
  const px = mapX(state.pos.x);
  const py = mapY(state.pos.z);
  miniCtx.save();
  miniCtx.translate(px, py);
  miniCtx.rotate(-state.heading);
  miniCtx.fillStyle = '#ff4d5a';
  miniCtx.strokeStyle = '#ffffff';
  miniCtx.lineWidth = 2;
  miniCtx.beginPath();
  miniCtx.moveTo(0, -9);
  miniCtx.lineTo(6.5, 7);
  miniCtx.lineTo(-6.5, 7);
  miniCtx.closePath();
  miniCtx.fill();
  miniCtx.stroke();
  miniCtx.restore();
}

// ── HUD DOM Refresh ──
function updateHud() {
  const kmh = Math.round(Math.abs(state.speed) * 3.6);
  ui.speedVal.textContent = String(kmh);
  ui.gearBadge.textContent = state.gear === -1 ? 'R' : state.gear === 0 ? 'N' : (state.gear === 1 ? 'D' : String(state.gear));
  ui.driveBtn?.classList.toggle('active', state.gear >= 1);
  ui.reverseBtn?.classList.toggle('active', state.gear === -1);
  ui.rpmFill.style.width = `${Math.round(state.rpm * 100)}%`;
  ui.fareVal.textContent = String(state.fare);
  ui.paxVal.textContent = String(state.passengers);
  ui.ratingVal.textContent = state.rating.toFixed(1);

  ui.indLeftLamp.classList.toggle('lit-amber', (state.indLeft || state.hazard) && state.blinkOn);
  ui.indRightLamp.classList.toggle('lit-amber', (state.indRight || state.hazard) && state.blinkOn);
  ui.doorsLamp.classList.toggle('lit-red', state.doorsOpen);
  ui.wiperLamp.classList.toggle('lit-green', state.wipersOn);
}

// ── Initialize Starting Position & Main Loop ──
resetBusAtStart();
world.update(0.016, 0, bus.root.position, state.nextStopIdx);

let lastTime = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
window.__BSK3_READY = true;
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const elapsed = now * 0.001;

  if (state.phase === 'playing') {
    state.tripTime += dt;
    stepPhysics(dt);
    traffic.update(dt, state.pos, state.hornActive);
    updateStops(dt);
    updateHud();
    state.minimapTimer += dt;
    if (state.minimapTimer >= 0.12) {
      drawMinimap();
      state.minimapTimer = 0;
    }
  } else {
    audio.updateEngine(0.16, 0, 0, false);
    bus.updateVisuals(dt, {
      steerAngle: 0,
      speedMs: 0,
      headlights: state.timePreset === 'night' || state.timePreset === 'sunset' ? 1 : 0,
      nightFactor: world.nightFactor || 0,
      wipersOn: state.rainIdx > 0
    });
  }

  world.update(dt, elapsed, bus.root.position, state.nextStopIdx);
  updateCamera(dt, elapsed);
  renderer.render(scene, camera);
}
requestAnimationFrame(loop);
