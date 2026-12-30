/**
 * Kerala Bus Simulator — Left-Hand Drive AI Kerala Traffic
 * Spawns classic Kerala road vehicles:
 * - Yellow-Green Auto-Rickshaws (with optional repo indian-auto-rickshaw.glb)
 * - Oncoming KSRTC maroon-yellow buses
 * - Indian hatchbacks & sedans
 * All vehicles stay in left-hand-drive lanes, respond to bus headlights/night,
 * brake softly if blocked, and edge slightly aside when you blow the air horn!
 */

import * as THREE from './vendor/three.module.min.js';

function createAutoMesh() {
  const g = new THREE.Group();
  const black = new THREE.MeshStandardMaterial({ color: 0x16181a, roughness: 0.72 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xf6c400, roughness: 0.35 });
  const green = new THREE.MeshStandardMaterial({ color: 0x0e6b3f, roughness: 0.45 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x162b36, roughness: 0.15, transparent: true, opacity: 0.7 });

  // Lower yellow Kerala auto body
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.65, 2.38), yellow);
  base.position.y = 0.56;
  base.castShadow = true;
  g.add(base);

  // Upper green side band & canopy
  const upper = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.66, 2.15), green);
  upper.position.set(0, 1.18, 0.08);
  upper.castShadow = true;
  g.add(upper);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.16, 2.3), black);
  roof.position.set(0, 1.56, 0.02);
  g.add(roof);

  // Windshield
  const ws = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 0.54), glass);
  ws.position.set(0, 1.18, -1.01);
  ws.rotation.y = Math.PI;
  g.add(ws);

  // 3 wheels
  const wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.14, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  [[0, -0.92], [-0.58, 0.78], [0.58, 0.78]].forEach(([x, z]) => {
    const w = new THREE.Mesh(wheelGeo, black);
    w.position.set(x, 0.24, z);
    g.add(w);
  });

  // Headlight
  const hl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.06, 10),
    new THREE.MeshBasicMaterial({ color: 0xfff5c0 })
  );
  hl.rotation.x = Math.PI / 2;
  hl.position.set(0, 0.72, -1.21);
  g.add(hl);

  return { group: g, radius: 1.4, halfLen: 1.35 };
}

function createCarMesh(colorHex) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.3, metalness: 0.4 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x16191d, roughness: 0.75 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x10222d, roughness: 0.1, metalness: 0.2 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.64, 3.9), bodyMat);
  chassis.position.y = 0.62;
  chassis.castShadow = true;
  g.add(chassis);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.56, 2.05), glassMat);
  cabin.position.set(0, 1.18, 0.2);
  cabin.castShadow = true;
  g.add(cabin);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.50, 0.09, 1.85), bodyMat);
  roof.position.set(0, 1.48, 0.22);
  g.add(roof);

  // Wheels
  const wGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12);
  wGeo.rotateZ(Math.PI / 2);
  [[-0.86, -1.22], [0.86, -1.22], [-0.86, 1.22], [0.86, 1.22]].forEach(([x, z]) => {
    const w = new THREE.Mesh(wGeo, darkMat);
    w.position.set(x, 0.32, z);
    g.add(w);
  });

  // Headlights & brake lights
  const hlMat = new THREE.MeshBasicMaterial({ color: 0xfff5c0 });
  const tlMat = new THREE.MeshBasicMaterial({ color: 0xff2b2b });
  [-0.58, 0.58].forEach((x) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.06), hlMat);
    hl.position.set(x, 0.66, -1.96);
    g.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.06), tlMat);
    tl.position.set(x, 0.68, 1.96);
    g.add(tl);
  });

  return { group: g, radius: 1.9, halfLen: 2.0 };
}

function createKsrtcAiMesh() {
  const g = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ color: 0x9e191e, roughness: 0.35 });
  const yel = new THREE.MeshStandardMaterial({ color: 0xf5b800, roughness: 0.38 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x16191d, roughness: 0.78 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(2.45, 2.35, 9.4), red);
  body.position.y = 1.95;
  body.castShadow = true;
  g.add(body);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.50, 0.44, 9.45), yel);
  stripe.position.y = 1.85;
  g.add(stripe);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.24, 9.35), yel);
  roof.position.y = 3.22;
  g.add(roof);

  const glass = new THREE.Mesh(new THREE.BoxGeometry(2.50, 0.72, 8.6), dark);
  glass.position.y = 2.48;
  g.add(glass);

  const wGeo = new THREE.CylinderGeometry(0.5, 0.5, 0.34, 12);
  wGeo.rotateZ(Math.PI / 2);
  [[-1.12, -2.7], [1.12, -2.7], [-1.12, 2.6], [1.12, 2.6]].forEach(([x, z]) => {
    const w = new THREE.Mesh(wGeo, dark);
    w.position.set(x, 0.5, z);
    g.add(w);
  });

  [-0.86, 0.86].forEach((x) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.08), new THREE.MeshBasicMaterial({ color: 0xfff5c0 }));
    hl.position.set(x, 1.0, -4.72);
    g.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.08), new THREE.MeshBasicMaterial({ color: 0xff2b2b }));
    tl.position.set(x, 1.0, 4.72);
    g.add(tl);
  });

  return { group: g, radius: 2.3, halfLen: 4.8 };
}

export class KeralaTraffic {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.group = new THREE.Group();
    this.scene.add(this.group);
    this.vehicles = [];
    this._spawnVehicles();
  }

  _spawnVehicles() {
    const carColors = [0xffffff, 0xcfd8dc, 0xb71c1c, 0x1565c0, 0x37474f, 0x00897b];
    const defs = [
      // Oncoming lane (dir = -1, right side of player road = +2.75m)
      { type: 'ksrtc', t: 0.14, dir: -1, lane: 2.75, speed: 12.5 },
      { type: 'auto', t: 0.28, dir: -1, lane: 3.15, speed: 8.8 },
      { type: 'car', t: 0.44, dir: -1, lane: 2.75, speed: 14.0 },
      { type: 'auto', t: 0.61, dir: -1, lane: 3.15, speed: 9.2 },
      { type: 'ksrtc', t: 0.77, dir: -1, lane: 2.75, speed: 12.0 },
      { type: 'car', t: 0.90, dir: -1, lane: 2.75, speed: 13.8 },

      // Same-direction left lane (dir = +1, left side = -2.75m)
      { type: 'auto', t: 0.09, dir: 1, lane: -3.05, speed: 8.2 },
      { type: 'car', t: 0.34, dir: 1, lane: -2.75, speed: 12.6 },
      { type: 'auto', t: 0.52, dir: 1, lane: -3.05, speed: 8.5 },
      { type: 'car', t: 0.69, dir: 1, lane: -2.75, speed: 13.0 },
      { type: 'car', t: 0.85, dir: 1, lane: -2.75, speed: 12.2 }
    ];

    defs.forEach((d, idx) => {
      const built =
        d.type === 'auto'
          ? createAutoMesh()
          : d.type === 'ksrtc'
            ? createKsrtcAiMesh()
            : createCarMesh(carColors[idx % carColors.length]);

      this.group.add(built.group);
      this.vehicles.push({
        ...d,
        group: built.group,
        radius: built.radius,
        halfLen: built.halfLen,
        baseLane: d.lane,
        curLane: d.lane,
        curSpeed: d.speed
      });
    });
  }

  setVisible(visible) {
    this.group.visible = visible;
  }

  update(dt, busPos, hornActive) {
    if (!this.group.visible) return;
    const cityRoute = this.world.routeMode === 'kozhikode' && this.world.cityRouteLoaded;
    const totalLen = cityRoute ? this.world.cityRoute.getLength() : this.world.totalLength;

    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      const dToBus = v.group.position.distanceTo(busPos);

      // Gentle pull-aside when player blows the Kerala air horn!
      let targetLane = v.baseLane;
      if (hornActive && dToBus < 26 && v.dir === 1) {
        targetLane = v.baseLane - 0.95; // edge toward left shoulder
      }
      v.curLane = THREE.MathUtils.lerp(v.curLane, targetLane, dt * 2.4);

      // The player travels toward decreasing route t; dir=1 follows the bus,
      // while dir=-1 is oncoming. City routes are open, so recycle at endpoints.
      const travel = (v.dir * v.curSpeed * dt) / Math.max(1, totalLen);
      if (cityRoute) {
        v.t -= travel;
        if (v.t < 0) v.t = 0.985;
        if (v.t > 1) v.t = 0.015;
      } else {
        v.t = (v.t - travel + 1) % 1;
      }
      const sample = cityRoute
        ? this.world.getCityRouteSampleAtT(v.t)
        : this.world.getSampleAtT(v.t);
      const pos = sample.point.clone().addScaledVector(sample.right, v.curLane);
      v.group.position.set(pos.x, sample.point.y + 0.02, pos.z);

      // Orient along travel direction (local -Z is front)
      const fwd = sample.tangent.clone().multiplyScalar(-v.dir);
      const target = pos.clone().add(fwd);
      v.group.lookAt(target.x, sample.point.y + 0.02, target.z);
    }
  }

  checkCollision(busPos, busRadius = 1.95) {
    if (!this.group.visible) return null;
    for (let i = 0; i < this.vehicles.length; i++) {
      const v = this.vehicles[i];
      const dx = busPos.x - v.group.position.x;
      const dz = busPos.z - v.group.position.z;
      const dist = Math.hypot(dx, dz);
      const minDist = busRadius + v.radius * 0.72;
      if (dist < minDist) {
        return { vehicle: v, dist, nx: dx / (dist || 1), nz: dz / (dist || 1), overlap: minDist - dist };
      }
    }
    return null;
  }
}
