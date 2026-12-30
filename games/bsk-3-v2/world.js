/**
 * Kerala Bus Simulator — NH-66 Kozhikode → Wayanad Ghat World Builder
 * Builds a rich, scenic 2.6 km closed-loop Kerala highway with:
 * - Elevation hills, ghat bends, and a backwater river bridge
 * - Procedural worn asphalt with wet-monsoon roughness response
 * - 6 authentic named Kerala bus stops with animated waiting passengers
 * - Traditional clay-tile houses, laterite walls, Malayalam shops & swaying palms
 * - Streetlights, reflector bollards, speed breakers, Western Ghats hills
 * - Monsoon rain particle box around the player
 * - A gameplay-scale Kozhikode-to-Kunnamangalam town route with named passenger stops
 */

import * as THREE from './vendor/three.module.min.js';
import {
  createRoadTextures,
  createGrassTexture,
  createClayRoofTexture,
  createLateriteTexture,
  createSignTexture,
  createSpeedBreakerTexture
} from './textures.js';

const KOZHIKODE_ROUTE_WAYPOINTS = [
  { lat: 11.2588, lon: 75.7804, elevation: 12 },
  { lat: 11.2602, lon: 75.7862, elevation: 15 },
  { lat: 11.2625, lon: 75.7931, elevation: 18 },
  { lat: 11.2641, lon: 75.8028, elevation: 25 },
  { lat: 11.2657, lon: 75.8146, elevation: 17 },
  { lat: 11.2704, lon: 75.8277, elevation: 23 },
  { lat: 11.2787, lon: 75.8417, elevation: 32 },
  { lat: 11.2886, lon: 75.8554, elevation: 27 },
  { lat: 11.3045, lon: 75.8766, elevation: 39 }
];

const KOZHIKODE_CITY_STOPS = [
  { t: 0.025, name: 'Kozhikode New Bus Stand', mal: 'കോഴിക്കോട്', fare: 20, waitCount: 5 },
  { t: 0.19, name: 'Mavoor Road', mal: 'മാവൂർ റോഡ്', fare: 15, waitCount: 3 },
  { t: 0.37, name: 'Nellikode', mal: 'നെല്ലിക്കോട്', fare: 20, waitCount: 4 },
  { t: 0.56, name: 'Chevayur Junction', mal: 'ചേവായൂർ', fare: 20, waitCount: 3 },
  { t: 0.79, name: 'Karanthur', mal: 'കരന്തൂർ', fare: 25, waitCount: 4 },
  { t: 0.975, name: 'Kunnamangalam', mal: 'കുന്നമംഗലം', fare: 25, waitCount: 5 }
];

// Full-size geographic coordinates; never shrink the route to gameplay scale.
const CITY_ROUTE_SCALE = 1.0;
// Elevation samples are not yet imported. Keep this at zero rather than drawing
// invented hills from the old placeholder heights. DEM-backed heights are next.
const CITY_ROUTE_ELEVATION_SCALE = 0.0;

export const BUS_STOP_DEFS = [
  { t: 0.04, name: 'Kozhikode Stand', mal: 'കോഴിക്കോട്', fare: 20, waitCount: 5 },
  { t: 0.21, name: 'Kunnamangalam', mal: 'കുന്നമംഗലം', fare: 25, waitCount: 4 },
  { t: 0.39, name: 'Thamarassery', mal: 'താമരശ്ശേരി', fare: 35, waitCount: 5 },
  { t: 0.56, name: 'Adivaram', mal: 'അടിവാരം', fare: 40, waitCount: 4 },
  { t: 0.74, name: 'Lakkidi View', mal: 'ലക്കിടി', fare: 50, waitCount: 5 },
  { t: 0.91, name: 'Kalpetta Depot', mal: 'കൽപ്പറ്റ', fare: 60, waitCount: 4 }
];

export const WEATHER_TIMES = {
  morning: {
    label: 'Morning Mist',
    sky: 0x8dc2d4,
    fog: 0xaad0d8,
    fogDensity: 0.0032,
    sunColor: 0xffe4b5,
    sunIntensity: 2.1,
    sunPos: [90, 62, 70],
    hemiSky: 0x9ed7ee,
    hemiGround: 0x3b5832,
    hemiIntensity: 1.05,
    exposure: 1.08,
    nightFactor: 0.08
  },
  noon: {
    label: 'Bright Noon',
    sky: 0x5aaef2,
    fog: 0x98cef2,
    fogDensity: 0.0019,
    sunColor: 0xfff8ea,
    sunIntensity: 2.8,
    sunPos: [60, 140, 45],
    hemiSky: 0xb9e0ff,
    hemiGround: 0x3a642e,
    hemiIntensity: 1.15,
    exposure: 1.04,
    nightFactor: 0.0
  },
  sunset: {
    label: 'Golden Sunset',
    sky: 0xe37c47,
    fog: 0xc97b52,
    fogDensity: 0.0029,
    sunColor: 0xffa65e,
    sunIntensity: 2.35,
    sunPos: [-120, 30, -70],
    hemiSky: 0xffb38a,
    hemiGround: 0x3d2a22,
    hemiIntensity: 0.85,
    exposure: 1.02,
    nightFactor: 0.45
  },
  night: {
    label: 'Kerala Night',
    sky: 0x060d1c,
    fog: 0x081122,
    fogDensity: 0.0044,
    sunColor: 0x6f90c8,
    sunIntensity: 0.42,
    sunPos: [-60, 95, 60],
    hemiSky: 0x1d2d52,
    hemiGround: 0x0b1410,
    hemiIntensity: 0.42,
    exposure: 0.96,
    nightFactor: 1.0
  }
};

export class KeralaWorld {
  constructor(scene, initialRouteMode = 'kozhikode') {
    this.scene = scene;
    // BSK 3 V2 is dedicated to the Kozhikode city route. Never initialise the legacy highway builder here.
    this.routeMode = 'kozhikode';
    this.highwayGroup = new THREE.Group();
    this.cityGroup = new THREE.Group();
    this.cityGroup.visible = false;
    this.scene.add(this.highwayGroup);
    this.scene.add(this.cityGroup);

    // routeMode is selected by the constructor so unused world geometry is skipped.
    this.cityLoaded = false;
    this.cityRouteLoaded = false;

    this.roadWidth = 10.6;
    this.roadSamples = [];
    this.cityRoadWidth = 9.6;
    this.cityRoadSamples = [];
    this.cityRouteBounds = null;
    this.cityRoute = null;
    this.cityStops = [];
    this.cityElevationValues = null;
    this.cityElevationAvailable = false;
    this.cityRouteCoordinates = null;
    this.cityRouteDistanceMeters = 0;
    this.cityReady = Promise.resolve(false);
    this.curve = null;
    this.totalLength = 0;

    this.roadMat = null;
    this.stops = [];
    this.speedBreakers = [];
    this.palms = [];
    this.streetLampMats = [];
    this.shopWindowMats = [];
    this.rainSystem = null;
    this.rainGeo = null;
    this.rainPositions = null;
    this.rainIntensity = 0;
    this.timePreset = 'morning';

    // Scene lighting handles
    this.hemiLight = new THREE.HemisphereLight(0x9ed7ee, 0x3b5832, 1.05);
    this.sunLight = new THREE.DirectionalLight(0xffe4b5, 2.2);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 260;
    const d = 68;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.hemiLight);
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // V2 city-route mode must not build the unused legacy NH-66 world first.
    // Building both complete worlds was doing thousands of unnecessary meshes
    // before the Start button could even receive its click handler.
    // V2 only: create shared road material. Legacy NH-66 scenery is deliberately not built.
    const { map, roughnessMap } = createRoadTextures();
    this.roadMat = new THREE.MeshStandardMaterial({
      map, roughnessMap, roughness: 0.88, metalness: 0.06
    });
    this._buildRainSystem();
    this.setTimePreset('morning');
  }

  _buildCurve() {
    // Graceful 2.6 km closed-loop Kerala NH-66 highway with gentle Wayanad curves & hills
    const pts = [
      new THREE.Vector3(0, 0.0, 0),
      new THREE.Vector3(0, 0.2, -160),
      new THREE.Vector3(42, 2.4, -300),
      new THREE.Vector3(140, 4.8, -390),
      new THREE.Vector3(270, 8.2, -370),
      new THREE.Vector3(365, 11.4, -270),
      new THREE.Vector3(395, 9.5, -135),
      new THREE.Vector3(340, 6.2, -15),
      new THREE.Vector3(250, 3.0, 80),
      new THREE.Vector3(200, 1.5, 200),
      new THREE.Vector3(105, 0.0, 250),
      new THREE.Vector3(15, 0.0, 165)
    ];
    this.curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.45);
    this.totalLength = this.curve.getLength();

    // Pre-sample lookup table for super-fast physics, ground height & minimap queries
    const count = 480;
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < count; i++) {
      const t = i / count;
      const point = this.curve.getPointAt(t);
      const tangent = this.curve.getTangentAt(t).normalize();
      const right = new THREE.Vector3().crossVectors(tangent, up).normalize();
      this.roadSamples.push({ t, point, tangent, right });
    }
  }

  getSampleAtT(t) {
    const wrapped = ((t % 1) + 1) % 1;
    const point = this.curve.getPointAt(wrapped);
    const tangent = this.curve.getTangentAt(wrapped).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, new THREE.Vector3(0, 1, 0)).normalize();
    return { t: wrapped, point, tangent, right };
  }

  findNearestRoadPoint(pos) {
    let bestIdx = 0;
    let bestDistSq = Infinity;
    for (let i = 0; i < this.roadSamples.length; i++) {
      const p = this.roadSamples[i].point;
      const dx = pos.x - p.x;
      const dz = pos.z - p.z;
      const dsq = dx * dx + dz * dz;
      if (dsq < bestDistSq) {
        bestDistSq = dsq;
        bestIdx = i;
      }
    }
    const sample = this.roadSamples[bestIdx];
    const diffX = pos.x - sample.point.x;
    const diffZ = pos.z - sample.point.z;
    const lateral = diffX * sample.right.x + diffZ * sample.right.z;
    return {
      t: sample.t,
      point: sample.point,
      tangent: sample.tangent,
      right: sample.right,
      lateral,
      distance: Math.sqrt(bestDistSq)
    };
  }

  getGroundHeight(x, z) {
    if (this.routeMode === 'kozhikode') {
      // During startup, scenery can ask for ground height before city route
      // samples exist (for example when an older cached main.js calls setRouteMode).
      if (!this.cityRoadSamples || this.cityRoadSamples.length === 0) return -0.12;
      const nearest = this.findNearestCityRoadPoint({ x, z });
      return Number.isFinite(nearest?.point?.y) ? nearest.point.y : -0.12;
    }
    const info = this.findNearestRoadPoint({ x, z });
    // Smooth blend from road deck elevation to surrounding flat terrain (-0.4m)
    if (Math.abs(info.lateral) <= this.roadWidth * 0.65) {
      return info.point.y;
    }
    const blend = THREE.MathUtils.clamp((Math.abs(info.lateral) - this.roadWidth * 0.65) / 14, 0, 1);
    return THREE.MathUtils.lerp(info.point.y, -0.35, blend);
  }

  getActiveStops() {
    return this.routeMode === 'kozhikode' ? this.cityStops : this.stops;
  }

  getCityRouteSampleAtT(t) {
    const clamped = THREE.MathUtils.clamp(t, 0, 1);
    const point = this.cityRoute.getPointAt(clamped);
    const tangent = this.cityRoute.getTangentAt(clamped).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, new THREE.Vector3(0, 1, 0)).normalize();
    return { t: clamped, point, tangent, right };
  }

  findNearestCityRoadPoint(pos) {
    const validSamples = (this.cityRoadSamples || []).filter((sample) =>
      sample?.point && sample?.right &&
      Number.isFinite(sample.point.x) && Number.isFinite(sample.point.y) &&
      Number.isFinite(sample.point.z) && Number.isFinite(sample.right.x) &&
      Number.isFinite(sample.right.z)
    );
    if (validSamples.length === 0) return null;
    let bestSample = validSamples[0];
    let bestDistSq = Infinity;
    for (const sample of validSamples) {
      const dx = pos.x - sample.point.x;
      const dz = pos.z - sample.point.z;
      const distSq = dx * dx + dz * dz;
      if (distSq < bestDistSq) {
        bestDistSq = distSq;
        bestSample = sample;
      }
    }
    const diffX = pos.x - bestSample.point.x;
    const diffZ = pos.z - bestSample.point.z;
    const lateral = diffX * bestSample.right.x + diffZ * bestSample.right.z;
    return {
      ...bestSample,
      lateral,
      distance: Math.sqrt(bestDistSq)
    };
  }

  _buildTerrainAndWater() {
    const grassTex = createGrassTexture();
    const groundMat = new THREE.MeshStandardMaterial({
      map: grassTex,
      roughness: 0.96,
      metalness: 0.0
    });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(170, -0.45, -60);
    ground.receiveShadow = true;
    this.highwayGroup.add(ground);

    // Sparkling Kerala Backwater River crossing beneath the south highway bend!
    const waterMat = new THREE.MeshStandardMaterial({
      color: 0x0f6a72,
      roughness: 0.14,
      metalness: 0.35,
      transparent: true,
      opacity: 0.88
    });
    const river = new THREE.Mesh(new THREE.PlaneGeometry(420, 62), waterMat);
    river.rotation.x = -Math.PI / 2;
    river.rotation.z = 0.25;
    river.position.set(195, -0.25, -368);
    this.highwayGroup.add(river);
  }

  _buildRoadRibbon() {
    const segments = 520;
    const hw = this.roadWidth / 2;
    const positions = [];
    const normals = [];
    const uvs = [];
    const indices = [];
    const up = new THREE.Vector3(0, 1, 0);

    // Skirt embankments so elevated road sections blend organically into Kerala hills
    const skirtPositions = [];
    const skirtIndices = [];

    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const p = this.curve.getPointAt(t % 1);
      const tan = this.curve.getTangentAt(t % 1).normalize();
      const right = new THREE.Vector3().crossVectors(tan, up).normalize();
      const leftPt = p.clone().addScaledVector(right, -hw);
      const rightPt = p.clone().addScaledVector(right, hw);

      positions.push(leftPt.x, leftPt.y + 0.02, leftPt.z);
      positions.push(rightPt.x, rightPt.y + 0.02, rightPt.z);
      normals.push(0, 1, 0, 0, 1, 0);

      const v = t * (this.totalLength / 18);
      uvs.push(0, v, 1, v);

      // Embankment shoulders extending 6m down & outward
      const lOut = p.clone().addScaledVector(right, -(hw + 8.5));
      const rOut = p.clone().addScaledVector(right, hw + 8.5);
      skirtPositions.push(leftPt.x, leftPt.y - 0.04, leftPt.z);
      skirtPositions.push(lOut.x, -0.5, lOut.z);
      skirtPositions.push(rightPt.x, rightPt.y - 0.04, rightPt.z);
      skirtPositions.push(rOut.x, -0.5, rOut.z);

      if (i < segments) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, c, b, b, c, d);

        const s = i * 4;
        skirtIndices.push(s, s + 4, s + 1, s + 1, s + 4, s + 5);
        skirtIndices.push(s + 2, s + 3, s + 6, s + 3, s + 7, s + 6);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);

    const { map, roughnessMap } = createRoadTextures();
    this.roadMat = new THREE.MeshStandardMaterial({
      map,
      roughnessMap,
      roughness: 0.88,
      metalness: 0.06
    });
    const road = new THREE.Mesh(geo, this.roadMat);
    road.receiveShadow = true;
    this.highwayGroup.add(road);

    // Laterite green-brown embankment edges
    const skirtGeo = new THREE.BufferGeometry();
    skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtPositions, 3));
    skirtGeo.setIndex(skirtIndices);
    skirtGeo.computeVertexNormals();
    const skirtMat = new THREE.MeshStandardMaterial({
      color: 0x4b422a,
      roughness: 0.96,
      side: THREE.DoubleSide
    });
    const skirt = new THREE.Mesh(skirtGeo, skirtMat);
    skirt.receiveShadow = true;
    this.highwayGroup.add(skirt);
  }

  _buildMountains() {
    // Misty Western Ghats mountain silhouette ring around Kerala valley
    const mMat = new THREE.MeshStandardMaterial({
      color: 0x264835,
      roughness: 0.95,
      flatShading: true
    });
    const center = new THREE.Vector3(175, 0, -65);
    for (let i = 0; i < 26; i++) {
      const ang = (i / 26) * Math.PI * 2;
      const dist = 500 + Math.sin(i * 3.1) * 95;
      const h = 55 + Math.abs(Math.sin(i * 1.9)) * 95;
      const r = 80 + Math.abs(Math.cos(i * 2.3)) * 75;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), mMat);
      cone.position.set(center.x + Math.cos(ang) * dist, h * 0.42 - 8, center.z + Math.sin(ang) * dist);
      cone.rotation.y = i * 0.7;
      this.highwayGroup.add(cone);
    }
  }

  _buildBusStops() {
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x1a4f78, roughness: 0.45, metalness: 0.35 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0xd9d2c4, roughness: 0.85 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x37474f, roughness: 0.5, metalness: 0.6 });
    const shirtColors = [0xe53935, 0x1e88e5, 0xfdd835, 0x43a047, 0xfb8c00, 0xec407a, 0xffffff];

    BUS_STOP_DEFS.forEach((def) => {
      const { point, tangent, right } = this.getSampleAtT(def.t);
      const heading = Math.atan2(tangent.x, tangent.z);

      const stopGroup = new THREE.Group();
      stopGroup.position.copy(point);
      stopGroup.rotation.y = heading;

      // Kerbside left bay marker (-X in heading space? Note: right = tangent × up)
      // Wait: if forward is +Z in stopGroup local, right is -X. Let's place using world right vector directly!
      stopGroup.rotation.set(0, 0, 0);

      // Shelter sits just off the LEFT edge (-right) for Indian left-hand driving
      const shelterPos = point.clone().addScaledVector(right, -(this.roadWidth / 2 + 2.8));
      const shelter = new THREE.Group();
      shelter.position.copy(shelterPos);
      shelter.lookAt(shelterPos.clone().add(tangent));

      // Platform slab
      const slab = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.28, 7.6), concreteMat);
      slab.position.set(0, 0.14, 0);
      slab.receiveShadow = true;
      shelter.add(slab);

      // Back wall
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.5, 6.8), concreteMat);
      back.position.set(-1.3, 1.35, 0);
      back.castShadow = true;
      shelter.add(back);

      // Roof canopy
      const roof = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.18, 7.8), roofMat);
      roof.position.set(0.1, 2.75, 0);
      roof.rotation.z = -0.09;
      roof.castShadow = true;
      shelter.add(roof);

      // Poles
      [-3.1, 3.1].forEach((z) => {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 8), steelMat);
        pole.position.set(1.2, 1.4, z);
        shelter.add(pole);
      });

      // Stop signboard facing approaching traffic
      const signTex = createSignTexture(def.name.toUpperCase(), `${def.mal}  •  STOP`, '#0c4f3d', '#ffffff', '#ffca28');
      const signBoard = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.88, 0.12),
        new THREE.MeshBasicMaterial({ map: signTex })
      );
      signBoard.position.set(0.35, 3.35, -3.5);
      shelter.add(signBoard);

      // Glowing boarding zone rectangle painted on left lane asphalt
      const bayMat = new THREE.MeshBasicMaterial({
        color: 0xffd54f,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide
      });
      const bayMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 13.5), bayMat);
      const bayPos = point.clone().addScaledVector(right, -2.9);
      bayMesh.position.set(bayPos.x, point.y + 0.08, bayPos.z);
      bayMesh.rotation.order = 'YXZ';
      bayMesh.rotation.x = -Math.PI / 2;
      bayMesh.rotation.y = Math.atan2(tangent.x, tangent.z);
      this.highwayGroup.add(bayMesh);

      // Tall glowing route beacon column (easy to spot from far down NH-66!)
      const beaconMat = new THREE.MeshBasicMaterial({
        color: 0x4ef5b8,
        transparent: true,
        opacity: 0.22,
        depthWrite: false
      });
      const beacon = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 18, 12, 1, true), beaconMat);
      beacon.position.set(bayPos.x, point.y + 9, bayPos.z);
      this.highwayGroup.add(beacon);

      // Animated 3D waiting passengers!
      const passengers = [];
      for (let i = 0; i < def.waitCount; i++) {
        const pg = new THREE.Group();
        const color = shirtColors[(i + def.fare) % shirtColors.length];
        const torso = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.22, 0.68, 8),
          new THREE.MeshStandardMaterial({ color, roughness: 0.8 })
        );
        torso.position.y = 1.05;
        pg.add(torso);
        const legs = new THREE.Mesh(
          new THREE.CylinderGeometry(0.16, 0.14, 0.72, 8),
          new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0xf5f5f5 : 0x263238, roughness: 0.9 })
        );
        legs.position.y = 0.36;
        pg.add(legs);
        const head = new THREE.Mesh(
          new THREE.SphereGeometry(0.16, 10, 10),
          new THREE.MeshStandardMaterial({ color: 0x8d5b3c, roughness: 0.85 })
        );
        head.position.y = 1.56;
        pg.add(head);

        pg.position.set(0.4 + (i % 2) * 0.55, 0.28, -2.4 + i * 1.15);
        shelter.add(pg);
        passengers.push(pg);
      }

      this.highwayGroup.add(shelter);

      this.stops.push({
        ...def,
        point: bayPos,
        roadY: point.y,
        bayMesh,
        bayMat,
        beacon,
        beaconMat,
        passengers,
        boarded: 0,
        completed: false
      });
    });
  }

  _buildSpeedBreakers() {
    const sbTex = createSpeedBreakerTexture();
    const sbMat = new THREE.MeshStandardMaterial({ map: sbTex, roughness: 0.8 });
    const positions = [0.12, 0.31, 0.48, 0.66, 0.83];

    positions.forEach((t) => {
      const { point, tangent } = this.getSampleAtT(t);
      const bump = new THREE.Mesh(new THREE.BoxGeometry(this.roadWidth - 0.5, 0.14, 1.35), sbMat);
      bump.position.set(point.x, point.y + 0.05, point.z);
      bump.rotation.y = Math.atan2(tangent.x, tangent.z);
      bump.receiveShadow = true;
      this.highwayGroup.add(bump);
      this.speedBreakers.push({ t, point: point.clone() });
    });
  }

  _buildScenery() {
    // This builder belongs to the legacy highway world and must never run in V2.
    if (this.routeMode === 'kozhikode') return;
    const clayTex = createClayRoofTexture();
    const latTex = createLateriteTexture();
    const roofMat = new THREE.MeshStandardMaterial({ map: clayTex, roughness: 0.88 });
    const latMat = new THREE.MeshStandardMaterial({ map: latTex, roughness: 0.94 });
    const wallColors = [0xf2e8d5, 0xe8d5b7, 0xd8e6d1, 0xf2c9a0, 0xdfe8ee];
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4f36, roughness: 0.95 });
    const frondMat = new THREE.MeshStandardMaterial({ color: 0x2d7a31, roughness: 0.78, side: THREE.DoubleSide });
    const bushMat = new THREE.MeshStandardMaterial({ color: 0x24622a, roughness: 0.92 });
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x8b9296, roughness: 0.85 });

    const shopDefs = [
      { t: 'CHAYA KADA', s: 'ചായക്കട • TEA & SNACKS', bg: '#7b2cbf', fg: '#ffffff', bd: '#ffd54f' },
      { t: 'MALABAR BAKERY', s: 'ബേക്കറി • COOLBAR', bg: '#b71c1c', fg: '#fff8e1', bd: '#ffca28' },
      { t: 'NH-66 SUPERMARKET', s: 'സൂപ്പർമാർക്കറ്റ്', bg: '#0d47a1', fg: '#ffffff', bd: '#4fc3f7' },
      { t: 'KERALA TEXTILES', s: 'വസ്ത്രാലയം', bg: '#00695c', fg: '#ffffff', bd: '#ffab40' }
    ];

    // Helper: swaying Kerala coconut palm tree
    const addPalm = (x, y, z, scale = 1) => {
      const palm = new THREE.Group();
      palm.position.set(x, y, z);

      const lean = (Math.random() - 0.5) * 0.28;
      const h = (7.5 + Math.random() * 4.5) * scale;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14 * scale, 0.28 * scale, h, 7), trunkMat);
      trunk.position.y = h / 2;
      trunk.rotation.z = lean;
      trunk.castShadow = true;
      palm.add(trunk);

      const crown = new THREE.Group();
      crown.position.set(-Math.sin(lean) * h, Math.cos(lean) * h, 0);
      for (let f = 0; f < 7; f++) {
        const ang = (f / 7) * Math.PI * 2;
        const frond = new THREE.Mesh(new THREE.PlaneGeometry(0.85 * scale, 3.8 * scale), frondMat);
        frond.position.set(Math.cos(ang) * 1.45 * scale, -0.35 * scale, Math.sin(ang) * 1.45 * scale);
        frond.rotation.order = 'YXZ';
        frond.rotation.y = -ang + Math.PI / 2;
        frond.rotation.x = 1.05;
        crown.add(frond);
      }
      palm.add(crown);
      palm.userData.phase = Math.random() * Math.PI * 2;
      this.highwayGroup.add(palm);
      this.palms.push(crown);
    };

    // Place roadside coconut palms, leafy trees, Kerala houses, shops & streetlights
    const totalDecorSteps = 110;
    for (let i = 0; i < totalDecorSteps; i++) {
      const t = i / totalDecorSteps;
      // Avoid blocking bus stops
      const nearStop = BUS_STOP_DEFS.some((s) => Math.abs(s.t - t) < 0.025 || Math.abs(s.t - t) > 0.975);
      const { point, tangent, right } = this.getSampleAtT(t);

      // Streetlights every 3rd step alternating sides
      if (i % 3 === 0) {
        const side = i % 6 === 0 ? -1 : 1;
        const pPos = point.clone().addScaledVector(right, side * (this.roadWidth / 2 + 1.35));
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 7.2, 6), poleMat);
        pole.position.set(pPos.x, point.y + 3.6, pPos.z);
        this.highwayGroup.add(pole);

        const arm = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.12, 0.12), poleMat);
        arm.position.set(pPos.x - right.x * side * 0.75, point.y + 7.1, pPos.z - right.z * side * 0.75);
        arm.rotation.y = Math.atan2(right.x, right.z) + Math.PI / 2;
        this.highwayGroup.add(arm);

        const lampMat = new THREE.MeshBasicMaterial({ color: 0xffe6a3 });
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.14, 0.28), lampMat);
        lamp.position.set(pPos.x - right.x * side * 1.45, point.y + 6.96, pPos.z - right.z * side * 1.45);
        this.highwayGroup.add(lamp);
        this.streetLampMats.push(lampMat);
      }

      // Highway reflector bollards on curves
      if (i % 2 === 0) {
        [-1, 1].forEach((side) => {
          const bp = point.clone().addScaledVector(right, side * (this.roadWidth / 2 + 0.55));
          const bollard = new THREE.Mesh(
            new THREE.BoxGeometry(0.14, 0.72, 0.14),
            new THREE.MeshBasicMaterial({ color: side < 0 ? 0xf5f5f5 : 0xffb300 })
          );
          bollard.position.set(bp.x, point.y + 0.36, bp.z);
          this.highwayGroup.add(bollard);
        });
      }

      // Dense swaying coconut palms both sides!
      [-1, 1].forEach((side) => {
        const dist = this.roadWidth / 2 + 6 + Math.random() * 14;
        const pos = point.clone().addScaledVector(right, side * dist);
        if (pos.z < -335 && pos.z > -400 && pos.x > 110 && pos.x < 280) return; // keep river channel clear
        addPalm(pos.x, this.getGroundHeight(pos.x, pos.z), pos.z, 0.9 + Math.random() * 0.45);

        if (i % 2 === 0) {
          const bushPos = point.clone().addScaledVector(right, side * (this.roadWidth / 2 + 12 + Math.random() * 18));
          const tree = new THREE.Mesh(
            new THREE.DodecahedronGeometry(2.6 + Math.random() * 1.8, 1),
            bushMat
          );
          tree.position.set(bushPos.x, this.getGroundHeight(bushPos.x, bushPos.z) + 2.2, bushPos.z);
          this.highwayGroup.add(tree);
        }
      });

      // Traditional Kerala houses & colorful roadside shops!
      if (!nearStop && i % 4 === 1) {
        const side = (i % 8 === 1) ? -1 : 1;
        const dist = this.roadWidth / 2 + 10.5;
        const hPos = point.clone().addScaledVector(right, side * dist);
        const heading = Math.atan2(tangent.x, tangent.z);

        const building = new THREE.Group();
        building.position.set(hPos.x, this.getGroundHeight(hPos.x, hPos.z), hPos.z);
        building.rotation.y = heading + (side > 0 ? Math.PI : 0);

        if (i % 8 === 1) {
          // Colorful Kerala roadside shop (Chaya Kada / Bakery / Supermarket)
          const shop = shopDefs[(i >> 3) % shopDefs.length];
          const wMat = new THREE.MeshStandardMaterial({ color: wallColors[i % wallColors.length], roughness: 0.88 });
          const body = new THREE.Mesh(new THREE.BoxGeometry(6.8, 4.4, 8.8), wMat);
          body.position.y = 2.2;
          body.castShadow = true;
          body.receiveShadow = true;
          building.add(body);

          const signTex = createSignTexture(shop.t, shop.s, shop.bg, shop.fg, shop.bd);
          const sign = new THREE.Mesh(
            new THREE.BoxGeometry(0.18, 1.35, 7.6),
            new THREE.MeshBasicMaterial({ map: signTex })
          );
          sign.position.set(3.48, 3.65, 0);
          building.add(sign);

          const winMat = new THREE.MeshStandardMaterial({
            color: 0xffe4a0,
            emissive: 0xffb347,
            emissiveIntensity: 0.15
          });
          const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.3, 5.2), winMat);
          shutter.position.set(3.42, 1.25, 0);
          building.add(shutter);
          this.shopWindowMats.push(winMat);
        } else {
          // Traditional Kerala Nalukettu clay-tile sloping roof house + laterite wall
          const wMat = new THREE.MeshStandardMaterial({ color: wallColors[i % wallColors.length], roughness: 0.86 });
          const body = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.8, 9.2), wMat);
          body.position.y = 1.9;
          body.castShadow = true;
          body.receiveShadow = true;
          building.add(body);

          const roof = new THREE.Mesh(new THREE.ConeGeometry(7.2, 2.8, 4), roofMat);
          roof.position.y = 5.1;
          roof.rotation.y = Math.PI / 4;
          roof.scale.set(0.95, 1, 1.25);
          roof.castShadow = true;
          building.add(roof);

          // Red-laterite compound wall facing highway
          const wall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.35, 10.6), latMat);
          wall.position.set(4.5, 0.68, 0);
          building.add(wall);
        }

        this.highwayGroup.add(building);
      }
    }
  }

  _buildRainSystem() {
    const count = 1600;
    const positions = new Float32Array(count * 6); // line segment start/end per drop
    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * 90;
      const y = Math.random() * 38;
      const z = (Math.random() - 0.5) * 90;
      const idx = i * 6;
      positions[idx] = x;
      positions[idx + 1] = y;
      positions[idx + 2] = z;
      positions[idx + 3] = x - 0.14;
      positions[idx + 4] = y - 1.45;
      positions[idx + 5] = z + 0.1;
    }
    this.rainGeo = new THREE.BufferGeometry();
    this.rainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.rainPositions = positions;
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xcfe8ff,
      transparent: true,
      opacity: 0.42
    });
    this.rainSystem = new THREE.LineSegments(this.rainGeo, rainMat);
    this.rainSystem.visible = false;
    this.scene.add(this.rainSystem);
  }

  setRouteMode(mode) {
    this.routeMode = mode;
    this.sunLight.castShadow = mode !== 'kozhikode';
    if (mode === 'kozhikode') {
      this.highwayGroup.visible = false;
      this.cityGroup.visible = true;
      if (!this.cityLoaded) {
        this.cityReady = this._fetchCityElevation()
          .catch((error) => {
            console.warn('Terrain elevation unavailable; using safe flat fallback:', error);
            this.cityElevationAvailable = false;
            return false;
          })
          .then(() => this._loadKozhikodeCity());
      }
      return this.cityReady;
    }
    this.highwayGroup.visible = true;
    this.cityGroup.visible = false;
    return Promise.resolve(true);
  }

  async _fetchCityElevation() {
    const fetchWithTimeout = async (url, timeoutMs = 9000) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetch(url, { signal: controller.signal, cache: 'force-cache' });
        if (!response.ok) throw new Error(`Request returned HTTP ${response.status}`);
        return response.json();
      } finally {
        clearTimeout(timer);
      }
    };

    // Get a real drivable road trace between the two route endpoints.
    // If the routing service is unavailable, retain the authored fallback trace.
    let routeCoordinates = KOZHIKODE_ROUTE_WAYPOINTS.map((p) => ({ lat: p.lat, lon: p.lon }));
    try {
      const start = KOZHIKODE_ROUTE_WAYPOINTS[0];
      const end = KOZHIKODE_ROUTE_WAYPOINTS[KOZHIKODE_ROUTE_WAYPOINTS.length - 1];
      const routeUrl = `https://router.project-osrm.org/route/v1/driving/${start.lon},${start.lat};${end.lon},${end.lat}?overview=full&geometries=geojson&steps=false`;
      const routeData = await fetchWithTimeout(routeUrl);
      const route = routeData.routes?.[0];
      const raw = route?.geometry?.coordinates;
      if (routeData.code === 'Ok' && Array.isArray(raw) && raw.length > 10) {
        const points = raw.map(([lon, lat]) => ({ lat, lon }));
        const distance = (a, b) => {
          const rad = Math.PI / 180;
          const dLat = (b.lat - a.lat) * rad;
          const dLon = (b.lon - a.lon) * rad;
          const meanLat = (a.lat + b.lat) * 0.5 * rad;
          return 6371000 * Math.hypot(dLat, dLon * Math.cos(meanLat));
        };
        const cumulative = [0];
        for (let i = 1; i < points.length; i++) {
          cumulative.push(cumulative[i - 1] + distance(points[i - 1], points[i]));
        }
        const total = cumulative[cumulative.length - 1];
        const count = 90;
        const sampled = [];
        let segment = 1;
        for (let i = 0; i < count; i++) {
          const target = total * i / (count - 1);
          while (segment < cumulative.length - 1 && cumulative[segment] < target) segment++;
          const before = cumulative[segment - 1];
          const span = Math.max(0.001, cumulative[segment] - before);
          const mix = THREE.MathUtils.clamp((target - before) / span, 0, 1);
          sampled.push({
            lat: THREE.MathUtils.lerp(points[segment - 1].lat, points[segment].lat, mix),
            lon: THREE.MathUtils.lerp(points[segment - 1].lon, points[segment].lon, mix)
          });
        }
        routeCoordinates = sampled;
        this.cityRouteDistanceMeters = route.distance || total;
      }
    } catch (error) {
      console.warn('Road routing service unavailable; using fallback route trace:', error);
    }

    this.cityRouteCoordinates = routeCoordinates;
    const latitudes = routeCoordinates.map((p) => p.lat);
    const longitudes = routeCoordinates.map((p) => p.lon);
    const query = new URLSearchParams({
      latitude: latitudes.join(','),
      longitude: longitudes.join(',')
    });
    try {
      const data = await fetchWithTimeout(`https://api.open-meteo.com/v1/elevation?${query.toString()}`);
      if (!Array.isArray(data.elevation) || data.elevation.length !== routeCoordinates.length ||
          !data.elevation.every((value) => Number.isFinite(value))) {
        throw new Error('Elevation API returned an incomplete profile');
      }
      this.cityElevationValues = data.elevation;
      this.cityElevationAvailable = true;
    } catch (error) {
      this.cityElevationValues = null;
      this.cityElevationAvailable = false;
      console.warn('Copernicus elevation profile unavailable; road will use a flat fallback:', error);
    }
    return true;
  }

  _loadKozhikodeCity() {
    this.cityLoaded = true;
    // Keep this route independent of the malformed, upside-down imported city mesh.
    const deck = new THREE.Mesh(
      new THREE.PlaneGeometry(16000, 10000),
      new THREE.MeshStandardMaterial({ map: createGrassTexture(), roughness: 0.98 })
    );
    deck.rotation.x = -Math.PI / 2;
    deck.position.set(5200, -0.12, -2550);
    deck.receiveShadow = true;
    this.cityGroup.add(deck);

    this._buildKozhikodeRoute();
    this._buildKozhikodeRoadside();
  }

  _buildKozhikodeRoute() {
    if (this.cityRouteLoaded) return;
    this.cityRouteLoaded = true;

    const routeCoordinates = this.cityRouteCoordinates || KOZHIKODE_ROUTE_WAYPOINTS;
    const origin = routeCoordinates[0];
    const metersPerDegree = 111320;
    const eastScale = Math.cos(THREE.MathUtils.degToRad(origin.lat)) * metersPerDegree * CITY_ROUTE_SCALE;
    const northScale = metersPerDegree * CITY_ROUTE_SCALE;
    const routePoints = routeCoordinates.map(({ lat, lon }, index) => {
      const measuredElevation = this.cityElevationValues?.[index];
      const baseElevation = this.cityElevationValues?.[0];
      const roadY = this.cityElevationAvailable && Number.isFinite(measuredElevation) && Number.isFinite(baseElevation)
        ? 0.55 + (measuredElevation - baseElevation)
        : 0.55;
      return new THREE.Vector3(
        (lon - origin.lon) * eastScale,
        roadY,
        -(lat - origin.lat) * northScale
      );
    });

    this.cityRoute = new THREE.CatmullRomCurve3(routePoints, false, 'centripetal');
    // Sample the centreline at approximately 5 m intervals for road mesh and physics.
    const sampleCount = Math.max(2, Math.ceil(this.cityRoute.getLength() / 5));
    for (let i = 0; i <= sampleCount; i++) {
      this.cityRoadSamples.push(this.getCityRouteSampleAtT(i / sampleCount));
    }
    this.cityRouteBounds = this.cityRoadSamples.reduce((bounds, sample) => ({
      minX: Math.min(bounds.minX, sample.point.x),
      maxX: Math.max(bounds.maxX, sample.point.x),
      minZ: Math.min(bounds.minZ, sample.point.z),
      maxZ: Math.max(bounds.maxZ, sample.point.z)
    }), { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity });

    const terrainOffsets = [-900, -650, -430, -270, -150, -64, -12, 12, 64, 150, 270, 430, 650, 900];
    const terrainPositions = [];
    const terrainUvs = [];
    const terrainIndices = [];
    for (let i = 0; i < this.cityRoadSamples.length; i++) {
      const { point, right } = this.cityRoadSamples[i];
      terrainOffsets.forEach((offset, column) => {
        const lateral = Math.abs(offset);
        const hillBlend = THREE.MathUtils.clamp((lateral - 64) / 520, 0, 1);
        const ridgeWave = 0.5 + 0.5 * Math.sin(i * 0.012 + lateral * 0.008);
        const crossWave = 0.5 + 0.5 * Math.cos(i * 0.0045 - lateral * 0.015);
        const rollingHill = hillBlend * (3.5 + ridgeWave * 17 + crossWave * 8);
        const height = lateral <= 12
          ? point.y - 0.62
          : lateral <= 64
            ? point.y - 1.5
            : point.y - 1.5 + rollingHill;
        terrainPositions.push(
          point.x + right.x * offset,
          height,
          point.z + right.z * offset
        );
        terrainUvs.push(column / (terrainOffsets.length - 1), i / 12);
        if (i < this.cityRoadSamples.length - 1 && column < terrainOffsets.length - 1) {
          const base = i * terrainOffsets.length + column;
          const nextRow = base + terrainOffsets.length;
          terrainIndices.push(base, base + 1, nextRow, base + 1, nextRow + 1, nextRow);
        }
      });
    }
    const terrainGeometry = new THREE.BufferGeometry();
    terrainGeometry.setAttribute('position', new THREE.Float32BufferAttribute(terrainPositions, 3));
    terrainGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(terrainUvs, 2));
    terrainGeometry.setIndex(terrainIndices);
    terrainGeometry.computeVertexNormals();
    const routeTerrain = new THREE.Mesh(
      terrainGeometry,
      new THREE.MeshStandardMaterial({ map: createGrassTexture(), roughness: 0.98, side: THREE.DoubleSide })
    );
    routeTerrain.receiveShadow = true;
    this.cityGroup.add(routeTerrain);

    const roadPositions = [];
    const roadUvs = [];
    const roadIndices = [];
    for (let i = 0; i < this.cityRoadSamples.length; i++) {
      const { point, right } = this.cityRoadSamples[i];
      const halfWidth = this.cityRoadWidth / 2;
      roadPositions.push(
        point.x - right.x * halfWidth, point.y, point.z - right.z * halfWidth,
        point.x + right.x * halfWidth, point.y, point.z + right.z * halfWidth
      );
      roadUvs.push(0, i / 12, 1, i / 12);
      if (i < this.cityRoadSamples.length - 1) {
        const base = i * 2;
        roadIndices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
      }
    }

    const roadGeometry = new THREE.BufferGeometry();
    roadGeometry.setAttribute('position', new THREE.Float32BufferAttribute(roadPositions, 3));
    roadGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(roadUvs, 2));
    roadGeometry.setIndex(roadIndices);
    roadGeometry.computeVertexNormals();
    const road = new THREE.Mesh(roadGeometry, this.roadMat);
    road.receiveShadow = true;
    road.castShadow = false;
    this.cityGroup.add(road);

    const edgeLineMat = new THREE.MeshStandardMaterial({ color: 0xe9e5d7, roughness: 0.75 });
    const leftEdge = [];
    const rightEdge = [];
    for (const sample of this.cityRoadSamples) {
      const { point, right } = sample;
      leftEdge.push(new THREE.Vector3(
        point.x - right.x * (this.cityRoadWidth / 2 - 0.35),
        point.y + 0.035,
        point.z - right.z * (this.cityRoadWidth / 2 - 0.35)
      ));
      rightEdge.push(new THREE.Vector3(
        point.x + right.x * (this.cityRoadWidth / 2 - 0.35),
        point.y + 0.035,
        point.z + right.z * (this.cityRoadWidth / 2 - 0.35)
      ));
    }
    this.cityGroup.add(
      new THREE.Line(new THREE.BufferGeometry().setFromPoints(leftEdge), edgeLineMat),
      new THREE.Line(new THREE.BufferGeometry().setFromPoints(rightEdge), edgeLineMat)
    );

    const junctionMat = new THREE.MeshStandardMaterial({ color: 0x343a3b, roughness: 0.94 });
    [0.2, 0.4, 0.61, 0.82].forEach((t, i) => {
      const sample = this.getCityRouteSampleAtT(t);
      const side = i % 2 === 0 ? 1 : -1;
      const branch = new THREE.Mesh(
        new THREE.BoxGeometry(6.2, 0.06, 42),
        junctionMat
      );
      branch.position.copy(sample.point).addScaledVector(sample.right, side * 21);
      branch.position.y = sample.point.y - 0.025;
      branch.rotation.y = Math.atan2(sample.tangent.x, sample.tangent.z) + Math.PI / 2;
      branch.receiveShadow = true;
      this.cityGroup.add(branch);
    });

    const dashGeometry = new THREE.BoxGeometry(0.16, 0.045, 3.2);
    const dashMaterial = new THREE.MeshStandardMaterial({ color: 0xffd24a, roughness: 0.7 });
    const dashStep = Math.max(1, Math.round(14 / (this.cityRoute.getLength() / sampleCount)));
    const dashCount = Math.ceil(this.cityRoadSamples.length / dashStep);
    const dashInstances = new THREE.InstancedMesh(dashGeometry, dashMaterial, dashCount);
    const dashTransform = new THREE.Object3D();
    let dashIndex = 0;
    for (let i = 0; i < this.cityRoadSamples.length; i += dashStep) {
      const sample = this.cityRoadSamples[i];
      dashTransform.position.copy(sample.point);
      dashTransform.position.y += 0.07;
      dashTransform.rotation.y = Math.atan2(sample.tangent.x, sample.tangent.z);
      dashTransform.updateMatrix();
      dashInstances.setMatrixAt(dashIndex++, dashTransform.matrix);
    }
    dashInstances.count = dashIndex;
    dashInstances.instanceMatrix.needsUpdate = true;
    this.cityGroup.add(dashInstances);

    this._buildCityStops();
    this._buildCityTerminal();
  }

  _buildCityTerminal() {
    if (!this.cityRoadSamples.length) return;
    const sample = this.getCityRouteSampleAtT(0.012);
    const terminal = new THREE.Group();
    terminal.position.copy(sample.point).addScaledVector(sample.right, -15);
    terminal.position.y = sample.point.y - 0.55;
    terminal.rotation.y = Math.atan2(sample.tangent.x, sample.tangent.z);

    const concrete = new THREE.MeshStandardMaterial({ color: 0xaaa99f, roughness: 0.94 });
    const green = new THREE.MeshStandardMaterial({ color: 0x126447, roughness: 0.82 });
    const cream = new THREE.MeshStandardMaterial({ color: 0xe8dfc8, roughness: 0.9 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x26302e, roughness: 0.72 });

    const platform = new THREE.Mesh(new THREE.BoxGeometry(19, 0.22, 13), concrete);
    platform.position.y = 0.11;
    platform.receiveShadow = true;
    terminal.add(platform);

    const office = new THREE.Mesh(new THREE.BoxGeometry(7.5, 3.2, 4.4), cream);
    office.position.set(-5.3, 1.72, 1.1);
    office.castShadow = true;
    office.receiveShadow = true;
    terminal.add(office);
    const officeRoof = new THREE.Mesh(new THREE.BoxGeometry(8.2, 0.22, 5.1), green);
    officeRoof.position.set(-5.3, 3.42, 1.1);
    terminal.add(officeRoof);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.15, 0.12), dark);
    door.position.set(-5.3, 1.2, -1.16);
    terminal.add(door);

    const canopy = new THREE.Group();
    const roof = new THREE.Mesh(new THREE.BoxGeometry(13, 0.28, 7.2), green);
    roof.position.y = 4.15;
    canopy.add(roof);
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(13.1, 0.16, 0.22),
      new THREE.MeshStandardMaterial({ color: 0xf2bd35, roughness: 0.6 })
    );
    trim.position.set(0, 4.0, -3.55);
    canopy.add(trim);
    [-5.7, 5.7].forEach((x) => {
      [-2.8, 2.8].forEach((z) => {
        const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 4.0, 8), dark);
        pillar.position.set(x, 2.0, z);
        pillar.castShadow = true;
        canopy.add(pillar);
      });
    });
    terminal.add(canopy);

    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(10.5, 1.15, 0.18),
      new THREE.MeshBasicMaterial({
        map: createSignTexture('KOZHIKODE NEW BUS STAND', 'കോഴിക്കോട്', '#07543d', '#ffffff', '#ffcf36')
      })
    );
    sign.position.set(0, 3.45, -3.72);
    terminal.add(sign);

    const benchMat = new THREE.MeshStandardMaterial({ color: 0x8a5635, roughness: 0.82 });
    const bench = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.16, 0.48), benchMat);
    bench.position.set(2.1, 0.85, 2.5);
    terminal.add(bench);
    [-1.2, 1.2].forEach((x) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.8, 0.12), dark);
      leg.position.set(2.1 + x, 0.45, 2.5);
      terminal.add(leg);
    });
    this.cityGroup.add(terminal);
  }

  _buildCityStops() {
    const shelterMat = new THREE.MeshStandardMaterial({ color: 0x176c50, roughness: 0.7 });
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0xd4d0c5, roughness: 0.9 });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x424d4b, metalness: 0.35, roughness: 0.6 });
    const shirtColors = [0xe53935, 0x1e88e5, 0xfdd835, 0x43a047, 0xfb8c00, 0xec407a];

    KOZHIKODE_CITY_STOPS.forEach((def) => {
      const { point, tangent, right } = this.getCityRouteSampleAtT(def.t);
      const bayPoint = point.clone().addScaledVector(right, -2.4);
      const bayMat = new THREE.MeshBasicMaterial({
        color: 0xffd54f,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide
      });
      const bay = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 9.5), bayMat);
      bay.position.set(bayPoint.x, point.y + 0.045, bayPoint.z);
      bay.rotation.set(-Math.PI / 2, Math.atan2(tangent.x, tangent.z), 0, 'YXZ');
      this.cityGroup.add(bay);

      const shelter = new THREE.Group();
      shelter.position.copy(point).addScaledVector(right, -(this.cityRoadWidth / 2 + 3.3));
      shelter.position.y = point.y - 0.55;
      const platform = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.2, 5.4), concreteMat);
      platform.position.y = 0.1;
      shelter.add(platform);
      [-2.2, 2.2].forEach((z) => {
        const pole = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.3, 0.14), postMat);
        pole.position.set(0, 1.25, z);
        shelter.add(pole);
      });
      const roof = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.2, 5.8), shelterMat);
      roof.position.y = 2.45;
      roof.castShadow = true;
      shelter.add(roof);
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(2.6, 0.75, 0.12),
        new THREE.MeshBasicMaterial({
          map: createSignTexture(def.name.toUpperCase(), `${def.mal}  •  STOP`, '#0c4f3d', '#ffffff', '#ffca28')
        })
      );
      sign.position.set(0, 3.05, -2.3);
      shelter.add(sign);

      const passengers = [];
      for (let i = 0; i < def.waitCount; i++) {
        const passenger = new THREE.Group();
        const shirt = new THREE.MeshStandardMaterial({ color: shirtColors[(i + def.fare) % shirtColors.length] });
        const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.68, 8), shirt);
        torso.position.y = 1.02;
        const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.13, 0.7, 7), postMat);
        legs.position.y = 0.36;
        const head = new THREE.Mesh(
          new THREE.SphereGeometry(0.16, 8, 7),
          new THREE.MeshStandardMaterial({ color: 0x8d5b3c, roughness: 0.85 })
        );
        head.position.y = 1.49;
        passenger.add(torso, legs, head);
        passenger.position.set(0.25 + (i % 2) * 0.48, 0.2, -1.7 + i * 0.7);
        shelter.add(passenger);
        passengers.push(passenger);
      }
      this.cityGroup.add(shelter);

      const beaconMat = new THREE.MeshBasicMaterial({
        color: 0x4ef5b8,
        transparent: true,
        opacity: 0.18,
        depthWrite: false
      });
      const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 8, 10, 1, true), beaconMat);
      beacon.position.set(bayPoint.x, point.y + 4, bayPoint.z);
      this.cityGroup.add(beacon);

      this.cityStops.push({
        ...def,
        point: bayPoint,
        roadY: point.y,
        bayMat,
        beacon,
        beaconMat,
        passengers,
        boarded: 0,
        completed: false
      });
    });
  }

  _buildKozhikodeRoadside() {
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.95 });
    const frondMat = new THREE.MeshStandardMaterial({
      color: 0x2d7a31,
      roughness: 0.8,
      side: THREE.DoubleSide
    });
    const houseMats = [
      new THREE.MeshStandardMaterial({ color: 0xe9d9b2, roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ color: 0xf0eee4, roughness: 0.9 }),
      new THREE.MeshStandardMaterial({ color: 0xd5c4a4, roughness: 0.9 })
    ];
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x8c4031, roughness: 0.88 });
    const streetlightMat = new THREE.MeshStandardMaterial({ color: 0x3e4945, metalness: 0.5, roughness: 0.55 });
    const decorCount = Math.ceil((this.cityRoadSamples.length - 4) / 14) * 2;
    const trunkInstances = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.16, 0.3, 1, 7),
      trunkMat,
      decorCount
    );
    const frondInstances = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(0.9, 4.2),
      frondMat,
      decorCount * 7
    );
    const transform = new THREE.Object3D();
    let trunkIndex = 0;
    let frondIndex = 0;

    for (let i = 2; i < this.cityRoadSamples.length - 2; i += 14) {
      const sample = this.cityRoadSamples[i];
      [-1, 1].forEach((side) => {
        const offset = this.cityRoadWidth / 2 + 10 + (i % 3) * 2;
        const position = sample.point.clone().addScaledVector(sample.right, side * offset);
        const lean = Math.sin(i * 2.3 + side) * 0.14;
        const height = 8.5 + (i % 4) * 0.65;
        const baseY = sample.point.y - 0.55;
        transform.position.set(position.x, baseY + height / 2, position.z);
        transform.rotation.set(0, 0, lean);
        transform.scale.set(1, height, 1);
        transform.updateMatrix();
        trunkInstances.setMatrixAt(trunkIndex++, transform.matrix);

        const crownX = position.x - Math.sin(lean) * height;
        const crownY = baseY + Math.cos(lean) * height;
        for (let frondIdx = 0; frondIdx < 7; frondIdx++) {
          const angle = (frondIdx / 7) * Math.PI * 2;
          transform.position.set(
            crownX + Math.cos(angle) * 1.3,
            crownY - 0.3,
            position.z + Math.sin(angle) * 1.3
          );
          transform.rotation.order = 'YXZ';
          transform.rotation.y = -angle + Math.PI / 2;
          transform.rotation.x = 1.02;
          transform.rotation.z = 0;
          transform.scale.set(1, 1, 1);
          transform.updateMatrix();
          frondInstances.setMatrixAt(frondIndex++, transform.matrix);
        }

        if (i % 56 === 2) {
          const building = new THREE.Group();
          building.position.copy(position).addScaledVector(sample.right, side * 10);
          building.position.y -= 0.55;
          // Turn the frontage toward the road instead of leaving every building facing one world axis.
          building.rotation.y = Math.atan2(sample.tangent.x, sample.tangent.z) + (side > 0 ? Math.PI / 2 : -Math.PI / 2);

          const isShop = Math.floor(i / 56) % 3 === 0;
          const bodyMat = isShop
            ? new THREE.MeshStandardMaterial({ color: 0xe7d9bd, roughness: 0.9 })
            : houseMats[Math.floor(i / 56) % houseMats.length];
          const body = new THREE.Mesh(new THREE.BoxGeometry(isShop ? 8.8 : 8, 3.8, 7), bodyMat);
          body.position.y = 1.9;
          body.castShadow = true;
          body.receiveShadow = true;
          building.add(body);

          if (isShop) {
            const fascia = new THREE.Mesh(
              new THREE.BoxGeometry(7.5, 0.9, 0.18),
              new THREE.MeshBasicMaterial({
                map: createSignTexture(
                  ['CHAYA KADA', 'MALABAR BAKERY', 'KERALA STORES'][Math.floor(i / 56) % 3],
                  ['ചായക്കട', 'ബേക്കറി', 'സ്റ്റോർ'][Math.floor(i / 56) % 3],
                  '#07543d', '#ffffff', '#ffca28'
                )
              })
            );
            fascia.position.set(0, 3.25, -3.58);
            building.add(fascia);
            const shutter = new THREE.Mesh(
              new THREE.BoxGeometry(3.4, 2.1, 0.12),
              new THREE.MeshStandardMaterial({ color: 0x66716c, metalness: 0.35, roughness: 0.62 })
            );
            shutter.position.set(0, 1.15, -3.58);
            building.add(shutter);
            [-2.65, 2.65].forEach((x) => {
              const window = new THREE.Mesh(
                new THREE.BoxGeometry(1.35, 1.25, 0.12),
                new THREE.MeshStandardMaterial({ color: 0x7bb2bd, roughness: 0.18, metalness: 0.12, transparent: true, opacity: 0.78 })
              );
              window.position.set(x, 2.0, -3.58);
              building.add(window);
            });
          } else {
            const roof = new THREE.Mesh(new THREE.ConeGeometry(6.6, 2.8, 4), roofMat);
            roof.position.y = 5.2;
            roof.rotation.y = Math.PI / 4;
            roof.scale.set(1, 1, 1.15);
            roof.castShadow = true;
            building.add(roof);
            const door = new THREE.Mesh(
              new THREE.BoxGeometry(1.15, 2.2, 0.14),
              new THREE.MeshStandardMaterial({ color: 0x76513a, roughness: 0.8 })
            );
            door.position.set(0, 1.1, -3.58);
            building.add(door);
            [-2.45, 2.45].forEach((x) => {
              const window = new THREE.Mesh(
                new THREE.BoxGeometry(1.35, 1.15, 0.12),
                new THREE.MeshStandardMaterial({ color: 0x8eb9c4, roughness: 0.2, transparent: true, opacity: 0.72 })
              );
              window.position.set(x, 2.25, -3.58);
              building.add(window);
            });
          }
          this.cityGroup.add(building);
        }

        if (i % 42 === 2) {
          const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 7, 6), streetlightMat);
          lamp.position.set(position.x, sample.point.y - 0.55 + 3.5, position.z);
          this.cityGroup.add(lamp);
        }
      });
    }
    trunkInstances.count = trunkIndex;
    trunkInstances.instanceMatrix.needsUpdate = true;
    trunkInstances.castShadow = true;
    frondInstances.count = frondIndex;
    frondInstances.instanceMatrix.needsUpdate = true;
    this.cityGroup.add(trunkInstances, frondInstances);
  }

  setTimePreset(presetId) {
    const p = WEATHER_TIMES[presetId] || WEATHER_TIMES.morning;
    this.timePreset = presetId;
    this.nightFactor = p.nightFactor;

    const skyCol = new THREE.Color(p.sky);
    const fogCol = new THREE.Color(p.fog);
    this.scene.background = skyCol;
    this.scene.fog = new THREE.FogExp2(fogCol.getHex(), p.fogDensity + this.rainIntensity * 0.0028);

    this.sunLight.color.setHex(p.sunColor);
    this.sunLight.intensity = p.sunIntensity * (1 - this.rainIntensity * 0.45);
    this.sunLight.position.set(p.sunPos[0], p.sunPos[1], p.sunPos[2]);

    this.hemiLight.color.setHex(p.hemiSky);
    this.hemiLight.groundColor.setHex(p.hemiGround);
    this.hemiLight.intensity = p.hemiIntensity * (1 - this.rainIntensity * 0.25);

    // Streetlamps & warm shop windows ignite at dusk & night
    const lampColor = p.nightFactor > 0.35 ? 0xffd27a : 0x5c5b55;
    this.streetLampMats.forEach((m) => m.color.setHex(lampColor));
    this.shopWindowMats.forEach((m) => { m.emissiveIntensity = p.nightFactor > 0.3 ? 1.4 : 0.12; });
  }

  setRainIntensity(level) {
    // 0: Dry, 0.5: Drizzle, 1.0: Heavy Kerala Monsoon
    this.rainIntensity = level;
    this.rainSystem.visible = level > 0.01;
    if (this.rainSystem.material) {
      this.rainSystem.material.opacity = 0.22 + level * 0.36;
    }
    if (this.roadMat) {
      // Wet glossy Kerala asphalt when raining!
      this.roadMat.roughness = THREE.MathUtils.lerp(0.88, 0.20, level);
      this.roadMat.metalness = THREE.MathUtils.lerp(0.06, 0.36, level);
    }
    this.setTimePreset(this.timePreset);
  }

  update(dt, timeSec, focusPos, nextStopIdx) {
    // Keep shadow camera tightly centered on the player bus for crisp shadows everywhere
    this.sunLight.target.position.copy(focusPos);
    const p = WEATHER_TIMES[this.timePreset] || WEATHER_TIMES.morning;
    this.sunLight.position.set(
      focusPos.x + p.sunPos[0] * 0.65,
      focusPos.y + p.sunPos[1] * 0.75,
      focusPos.z + p.sunPos[2] * 0.65
    );

    // Gentle tropical breeze swaying coconut palm crowns
    for (let i = 0; i < this.palms.length; i++) {
      const c = this.palms[i];
      c.rotation.z = Math.sin(timeSec * 1.15 + i * 0.7) * 0.055;
    }

    // Highlight active target bus stop beacon
    this.getActiveStops().forEach((s, idx) => {
      const active = idx === nextStopIdx && !s.completed;
      s.beacon.visible = active;
      if (active) {
        const pulse = 0.16 + Math.sin(timeSec * 3.8) * 0.09;
        s.beaconMat.opacity = pulse;
        s.bayMat.color.setHex(0x52f2b8);
        s.bayMat.opacity = 0.36 + Math.sin(timeSec * 4.5) * 0.14;
      } else {
        s.bayMat.color.setHex(s.completed ? 0x607d8b : 0xffd54f);
        s.bayMat.opacity = s.completed ? 0.15 : 0.28;
      }
      // Subtle idle bob for waiting passengers
      s.passengers.forEach((pg, pi) => {
        if (pg.visible) {
          pg.position.y = 0.28 + Math.abs(Math.sin(timeSec * 2.2 + pi)) * 0.04;
        }
      });
    });

    // Update rain particles around the player
    if (this.rainIntensity > 0.01 && this.rainPositions) {
      this.rainSystem.position.set(focusPos.x, focusPos.y, focusPos.z);
      const speed = 26 + this.rainIntensity * 18;
      const arr = this.rainPositions;
      for (let i = 0; i < arr.length; i += 6) {
        arr[i + 1] -= speed * dt;
        arr[i + 4] -= speed * dt;
        arr[i] -= 2.2 * dt;
        arr[i + 3] -= 2.2 * dt;
        if (arr[i + 1] < -4) {
          const x = (Math.random() - 0.5) * 90;
          const y = 26 + Math.random() * 14;
          const z = (Math.random() - 0.5) * 90;
          arr[i] = x;
          arr[i + 1] = y;
          arr[i + 2] = z;
          arr[i + 3] = x - 0.14;
          arr[i + 4] = y - 1.45;
          arr[i + 5] = z + 0.1;
        }
      }
      this.rainGeo.attributes.position.needsUpdate = true;
    }
  }
}
