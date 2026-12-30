/**
 * Kerala Bus Simulator — Articulated Realistic 3D Bus Builder
 * Authentic Indian Right-Hand Drive (RHD) layout:
 *   - Forward nose: -Z
 *   - Rear tail: +Z
 *   - Driver cockpit: +X (right side)
 *   - Passenger doors: -X (left / kerbside)
 * Supports dynamic liveries (Malabar Express, KSRTC, Sahyadri ZedOne)
 * plus optional loading of the repo's indian-state-transport-bus.glb model.
 */

import * as THREE from './vendor/three.module.min.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import {
  LIVERIES,
  createBusSideTexture,
  createDestinationBoardTexture,
  createPlateTexture
} from './textures.js';

export class KeralaBus {
  constructor(initialLiveryId = 'malabar') {
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);

    this.glbContainer = new THREE.Group();
    this.glbContainer.visible = false;
    this.body.add(this.glbContainer);
    this.glbLoaded = false;

    this.proceduralGroup = new THREE.Group();
    this.body.add(this.proceduralGroup);

    this.livery = LIVERIES[initialLiveryId] || LIVERIES.malabar;

    // Articulated references
    this.frontWheelPivots = [];
    this.allWheels = [];
    this.doors = [];
    this.wipers = [];
    this.steeringWheel = null;
    this.dashNeedle = null;
    this.talisman = null;

    // Lighting materials & real lights
    this.headlightMats = [];
    this.highBeamCones = [];
    this.headSpotLeft = null;
    this.headSpotRight = null;
    this.brakeMats = [];
    this.reverseMats = [];
    this.indLeftMats = [];
    this.indRightMats = [];
    this.cabinLight = null;
    this.cabinStripMat = null;

    // Paintable materials updated on livery switch
    this.sideMat = null;
    this.primaryMat = null;
    this.accentMat = null;
    this.roofMat = null;
    this.boardMat = null;
    this.plateMat = null;

    // Animation state
    this.doorOpenAmount = 0;
    this.wiperPhase = 0;
    this.wheelSpin = 0;

    // V2 uses only the supplied Prakash GLB. No procedural replacement bus is built.
    this.proceduralGroup.visible = false;
    this._buildLightsAndBeams();
    this.applyLivery('glb_state');
  }

  _buildProceduralBus() {
    const g = this.proceduralGroup;

    // Shared materials
    this.primaryMat = new THREE.MeshStandardMaterial({
      color: this.livery.primary,
      roughness: 0.28,
      metalness: 0.35
    });
    this.accentMat = new THREE.MeshStandardMaterial({
      color: this.livery.accent,
      roughness: 0.32,
      metalness: 0.4
    });
    this.roofMat = new THREE.MeshStandardMaterial({
      color: this.livery.roof,
      roughness: 0.42,
      metalness: 0.12
    });
    this.sideMat = new THREE.MeshStandardMaterial({
      map: createBusSideTexture(this.livery),
      roughness: 0.26,
      metalness: 0.28
    });
    const darkTrimMat = new THREE.MeshStandardMaterial({
      color: 0x16191d,
      roughness: 0.72,
      metalness: 0.18
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xdce4ea,
      roughness: 0.16,
      metalness: 0.92
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0b1d26,
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: 0.56,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06
    });
    const windshieldMat = new THREE.MeshPhysicalMaterial({
      color: 0x132b36,
      roughness: 0.06,
      metalness: 0.05,
      transparent: true,
      opacity: 0.30,
      side: THREE.DoubleSide,
      clearcoat: 1.0
    });

    // Main chassis / underbody skirt
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.34, 10.2), darkTrimMat);
    chassis.position.set(0, 0.62, 0);
    chassis.castShadow = true;
    g.add(chassis);

    // Lower floor & interior deck (hollowed at front for realistic cockpit view!)
    const floor = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.14, 10.1), new THREE.MeshStandardMaterial({
      color: 0x202428,
      roughness: 0.85
    }));
    floor.position.set(0, 0.86, 0);
    g.add(floor);

    // Side body walls (textured with livery + windows band!)
    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(10.25, 2.38), this.sideMat);
    leftWall.rotation.y = -Math.PI / 2;
    leftWall.position.set(-1.26, 2.02, 0);
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;
    g.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(10.25, 2.38), this.sideMat);
    rightWall.rotation.y = Math.PI / 2;
    rightWall.position.set(1.26, 2.02, 0);
    rightWall.castShadow = true;
    rightWall.receiveShadow = true;
    g.add(rightWall);

    // Solid side lower thickness + rear cabin block (leaving front cockpit open!)
    const rearCabin = new THREE.Mesh(new THREE.BoxGeometry(2.50, 2.38, 7.6), this.primaryMat);
    rearCabin.position.set(0, 2.02, 1.32);
    rearCabin.castShadow = true;
    rearCabin.receiveShadow = true;
    g.add(rearCabin);

    // Slight dark tint glazing strips along passenger cabin sides
    const leftGlassStrip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.82, 7.2), glassMat);
    leftGlassStrip.position.set(-1.27, 2.38, 0.9);
    g.add(leftGlassStrip);
    const rightGlassStrip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.82, 7.2), glassMat);
    rightGlassStrip.position.set(1.27, 2.38, 0.9);
    g.add(rightGlassStrip);

    // Front lower cowl & sculpted bumper
    const frontLower = new THREE.Mesh(new THREE.BoxGeometry(2.52, 0.98, 1.05), this.primaryMat);
    frontLower.position.set(0, 1.24, -4.65);
    frontLower.castShadow = true;
    g.add(frontLower);

    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.34, 0.36), darkTrimMat);
    frontBumper.position.set(0, 0.66, -5.18);
    frontBumper.castShadow = true;
    g.add(frontBumper);

    // Chrome bullbar / front grill accents (iconic Kerala tourist bus look!)
    const grill = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.32, 0.08), darkTrimMat);
    grill.position.set(0, 1.06, -5.18);
    g.add(grill);
    for (let i = -1; i <= 1; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.30, 0.045, 0.10), chromeMat);
      bar.position.set(0, 1.06 + i * 0.09, -5.20);
      g.add(bar);
    }

    // Accent chevron strip across front nose
    const noseAccent = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.14, 0.16), this.accentMat);
    noseAccent.position.set(0, 1.54, -5.14);
    g.add(noseAccent);

    // Front A-pillars framing the wide cockpit windshield
    const pillarGeo = new THREE.BoxGeometry(0.14, 1.62, 0.22);
    const leftPillar = new THREE.Mesh(pillarGeo, darkTrimMat);
    leftPillar.position.set(-1.19, 2.38, -4.92);
    leftPillar.rotation.x = 0.10;
    g.add(leftPillar);
    const rightPillar = new THREE.Mesh(pillarGeo, darkTrimMat);
    rightPillar.position.set(1.19, 2.38, -4.92);
    rightPillar.rotation.x = 0.10;
    g.add(rightPillar);

    // Front side quarter panels beside cockpit (low enough so mirrors work!)
    const fRightLow = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.96, 2.45), this.primaryMat);
    fRightLow.position.set(1.22, 1.24, -3.72);
    g.add(fRightLow);
    const fLeftLow = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.96, 2.45), this.primaryMat);
    fLeftLow.position.set(-1.22, 1.24, -3.72);
    g.add(fLeftLow);

    // Panoramic curved-look front windshield
    const windshield = new THREE.Mesh(new THREE.PlaneGeometry(2.30, 1.38), windshieldMat);
    windshield.position.set(0, 2.38, -4.96);
    windshield.rotation.x = 0.08;
    windshield.rotation.y = Math.PI;
    g.add(windshield);

    // Upper destination LED forehead box
    const forehead = new THREE.Mesh(new THREE.BoxGeometry(2.54, 0.44, 0.68), this.primaryMat);
    forehead.position.set(0, 3.16, -4.84);
    forehead.castShadow = true;
    g.add(forehead);

    this.boardMat = new THREE.MeshBasicMaterial({ map: createDestinationBoardTexture(this.livery) });
    const destBoard = new THREE.Mesh(new THREE.PlaneGeometry(1.94, 0.34), this.boardMat);
    destBoard.position.set(0, 3.16, -5.20);
    destBoard.rotation.y = Math.PI;
    g.add(destBoard);

    // Rear destination board too
    const rearBoard = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 0.28), this.boardMat);
    rearBoard.position.set(0, 3.04, 5.14);
    g.add(rearBoard);

    // Roof cap with AC unit pod & roof rack spoilers
    const roof = new THREE.Mesh(new THREE.BoxGeometry(2.50, 0.22, 10.22), this.roofMat);
    roof.position.set(0, 3.30, 0.02);
    roof.castShadow = true;
    roof.receiveShadow = true;
    g.add(roof);

    const acPod = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.28, 2.75), this.roofMat);
    acPod.position.set(0, 3.52, -0.5);
    acPod.castShadow = true;
    g.add(acPod);
    const acVent = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.14, 2.2), darkTrimMat);
    acVent.position.set(0, 3.54, -0.5);
    g.add(acVent);

    // Rear roof spoiler (classic Kerala private tourist bus!)
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.12, 0.56), this.accentMat);
    spoiler.position.set(0, 3.48, 4.92);
    spoiler.rotation.x = 0.22;
    g.add(spoiler);

    // Iconic front sun visor brow & top amber marker LEDs
    const visor = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.12, 0.38), darkTrimMat);
    visor.position.set(0, 2.94, -5.24);
    visor.rotation.x = 0.20;
    g.add(visor);

    // Front & rear yellow commercial Indian number plates
    this.plateMat = new THREE.MeshBasicMaterial({ map: createPlateTexture(this.livery.plate) });
    const frontPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.16), this.plateMat);
    frontPlate.position.set(0, 0.66, -5.37);
    frontPlate.rotation.y = Math.PI;
    g.add(frontPlate);
    const rearPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.16), this.plateMat);
    rearPlate.position.set(0, 0.72, 5.14);
    g.add(rearPlate);

    // Rear bumper & engine vent louvers
    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.34, 0.28), darkTrimMat);
    rearBumper.position.set(0, 0.66, 5.12);
    g.add(rearBumper);

    const rearGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 0.92), glassMat);
    rearGlass.position.set(0, 2.38, 5.13);
    g.add(rearGlass);

    // Twin chrome exhaust tailpipes at rear left
    const pipeGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.48, 12);
    const pipe1 = new THREE.Mesh(pipeGeo, chromeMat);
    pipe1.rotation.x = Math.PI / 2;
    pipe1.position.set(-0.78, 0.46, 5.22);
    g.add(pipe1);
    const pipe2 = new THREE.Mesh(pipeGeo, chromeMat);
    pipe2.rotation.x = Math.PI / 2;
    pipe2.position.set(-0.62, 0.46, 5.22);
    g.add(pipe2);

    // Rear-view bunny-ear side mirrors (classic Kerala bus silhouette!)
    this._buildMirror(g, -1, darkTrimMat, chromeMat);
    this._buildMirror(g, 1, darkTrimMat, chromeMat);

    // Animated twin windshield wipers
    this._buildWipers(g, darkTrimMat);

    // Animated left-side pneumatic passenger doors (front + rear)
    this._buildDoors(g, darkTrimMat, glassMat);

    // Realistic Right-Hand Drive (RHD) Cockpit Interior!
    this._buildCockpit(g, darkTrimMat, chromeMat);

    // Articulated 6 wheels (2 steerable front, 4 dual rear)
    this._buildWheels();

    // Lamp assemblies
    this._buildLampClusters(g);
  }

  _buildMirror(parent, side, darkMat, chromeMat) {
    const armGroup = new THREE.Group();
    const topArm = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.045, 0.045), darkMat);
    topArm.position.set(side * 1.46, 2.74, -5.08);
    armGroup.add(topArm);

    const dropArm = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.56, 0.045), darkMat);
    dropArm.position.set(side * 1.66, 2.48, -5.08);
    armGroup.add(dropArm);

    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.42, 0.24), darkMat);
    housing.position.set(side * 1.66, 2.34, -5.06);
    armGroup.add(housing);

    const mirrorGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.36), chromeMat);
    mirrorGlass.position.set(side * 1.66, 2.34, -4.93);
    armGroup.add(mirrorGlass);

    parent.add(armGroup);
  }

  _buildWipers(parent, darkMat) {
    [-0.58, 0.46].forEach((ox) => {
      const pivot = new THREE.Group();
      pivot.position.set(ox, 1.72, -5.08);

      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.68, 0.035), darkMat);
      arm.position.set(0, 0.34, 0);
      pivot.add(arm);

      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.72, 0.05), darkMat);
      blade.position.set(0.02, 0.58, 0.01);
      pivot.add(blade);

      pivot.rotation.z = -0.35;
      parent.add(pivot);
      this.wipers.push(pivot);
    });
  }

  _buildDoors(parent, darkMat, glassMat) {
    // Authentic Kerala kerbside (-X) pneumatic doors
    [-3.75, 3.35].forEach((dz) => {
      const doorFrame = new THREE.Group();
      doorFrame.position.set(-1.29, 1.82, dz);

      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.98, 0.96), this.accentMat);
      panel.position.set(0, 0, 0.48);
      doorFrame.add(panel);

      const dGlass = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.94, 0.72), glassMat);
      dGlass.position.set(0, 0.36, 0.48);
      doorFrame.add(dGlass);

      const grab = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.6, 6), darkMat);
      grab.position.set(-0.04, -0.05, 0.14);
      doorFrame.add(grab);

      // Hinge at front edge of doorway
      doorFrame.position.z = dz - 0.48;
      parent.add(doorFrame);
      this.doors.push(doorFrame);
    });
  }

  _buildCockpit(parent, darkMat, chromeMat) {
    // Curved dashboard console
    const dash = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.56, 0.88), new THREE.MeshStandardMaterial({
      color: 0x1a1e22,
      roughness: 0.78
    }));
    dash.position.set(0, 1.48, -4.52);
    parent.add(dash);

    // Instrument cluster hood (right side = driver!)
    const cluster = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.24, 0.26), darkMat);
    cluster.position.set(0.68, 1.80, -4.38);
    parent.add(cluster);

    // Glowing backlit speedometer dial canvas
    const dc = document.createElement('canvas');
    dc.width = 256;
    dc.height = 96;
    const dctx = dc.getContext('2d');
    dctx.fillStyle = '#071014';
    dctx.fillRect(0, 0, 256, 96);
    ['RPM', 'KM/H'].forEach((label, idx) => {
      const cx = idx === 0 ? 64 : 192;
      dctx.strokeStyle = idx === 0 ? '#ffb300' : '#40f0c8';
      dctx.lineWidth = 4;
      dctx.beginPath();
      dctx.arc(cx, 54, 34, Math.PI * 0.8, Math.PI * 2.2);
      dctx.stroke();
      dctx.fillStyle = '#dfe8ec';
      dctx.font = '700 12px monospace';
      dctx.textAlign = 'center';
      dctx.fillText(label, cx, 78);
    });
    const dialTex = new THREE.CanvasTexture(dc);
    dialTex.colorSpace = THREE.SRGBColorSpace;
    const dialFace = new THREE.Mesh(
      new THREE.PlaneGeometry(0.58, 0.19),
      new THREE.MeshBasicMaterial({ map: dialTex })
    );
    dialFace.position.set(0.68, 1.81, -4.24);
    parent.add(dialFace);

    // Steering column & animated 3D steering wheel (RHD x = +0.68!)
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.56, 10), darkMat);
    col.position.set(0.68, 1.66, -4.10);
    col.rotation.x = 0.82;
    parent.add(col);

    const sw = new THREE.Group();
    sw.position.set(0.68, 1.84, -3.90);
    sw.rotation.x = 0.62;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.032, 10, 28), darkMat);
    sw.add(rim);
    // 3 spokes + horn button
    for (let i = 0; i < 3; i++) {
      const ang = (i * Math.PI * 2) / 3 - Math.PI / 2;
      const sp = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.24, 0.025), chromeMat);
      sp.position.set(Math.cos(ang) * 0.11, Math.sin(ang) * 0.11, 0);
      sp.rotation.z = ang + Math.PI / 2;
      sw.add(sp);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.045, 16), darkMat);
    hub.rotation.x = Math.PI / 2;
    sw.add(hub);
    const logoDot = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 12), this.accentMat);
    logoDot.rotation.x = Math.PI / 2;
    sw.add(logoDot);
    parent.add(sw);
    this.steeringWheel = sw;

    // Classic Kerala dashboard ornament / swaying jasmine garland charm
    const talismanPivot = new THREE.Group();
    talismanPivot.position.set(0.0, 2.86, -4.70);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.28, 6), this.accentMat);
    cord.position.y = -0.14;
    talismanPivot.add(cord);
    const charm = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 10), new THREE.MeshStandardMaterial({
      color: 0xffd54f,
      emissive: 0xff8f00,
      emissiveIntensity: 0.4
    }));
    charm.position.y = -0.28;
    talismanPivot.add(charm);
    parent.add(talismanPivot);
    this.talisman = talismanPivot;

    // Cabin overhead ambient LED strip (iconic Kerala private bus interior!)
    this.cabinStripMat = new THREE.MeshBasicMaterial({ color: this.livery.cabinLed });
    const strip = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.03, 0.05), this.cabinStripMat);
    strip.position.set(0, 3.06, -4.35);
    parent.add(strip);

    // Driver seat silhouette (helps chase & orbit realism)
    const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.16, 0.52), darkMat);
    seatBase.position.set(0.68, 1.30, -3.28);
    parent.add(seatBase);
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.86, 0.14), darkMat);
    seatBack.position.set(0.68, 1.72, -3.02);
    parent.add(seatBack);
  }

  _buildWheels() {
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.90, metalness: 0.05 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xd0d6dc, roughness: 0.22, metalness: 0.88 });
    const hubMat = new THREE.MeshStandardMaterial({ color: 0x263238, roughness: 0.5, metalness: 0.5 });

    const makeWheel = (radius, width) => {
      const wg = new THREE.Group();
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 24), tireMat);
      tire.rotation.z = Math.PI / 2;
      tire.castShadow = true;
      wg.add(tire);

      const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.58, radius * 0.58, width + 0.02, 16), rimMat);
      rim.rotation.z = Math.PI / 2;
      wg.add(rim);

      const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.26, radius * 0.26, width + 0.06, 10), hubMat);
      hub.rotation.z = Math.PI / 2;
      wg.add(hub);

      // Spoke bar so wheel rotation is super obvious!
      const bar = new THREE.Mesh(new THREE.BoxGeometry(width + 0.07, radius * 0.95, 0.09), hubMat);
      wg.add(bar);

      return wg;
    };

    const r = 0.52;
    // Front steerable wheels
    [[-1.18, -3.05], [1.18, -3.05]].forEach(([x, z]) => {
      const pivot = new THREE.Group();
      pivot.position.set(x, r, z);
      const w = makeWheel(r, 0.34);
      pivot.add(w);
      this.root.add(pivot);
      this.frontWheelPivots.push(pivot);
      this.allWheels.push(w);
    });

    // Rear dual-tire drive axle
    [[-1.14, 2.75], [1.14, 2.75]].forEach(([x, z]) => {
      const w = makeWheel(r, 0.54);
      w.position.set(x, r, z);
      this.root.add(w);
      this.allWheels.push(w);
    });
  }

  _buildLampClusters(parent) {
    // Headlights
    [-0.90, 0.90].forEach((x) => {
      const mat = new THREE.MeshStandardMaterial({
        color: 0xfff8dc,
        emissive: 0xffe49c,
        emissiveIntensity: 0.4
      });
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.08), mat);
      lamp.position.set(x, 1.02, -5.19);
      parent.add(lamp);
      this.headlightMats.push(mat);

      // Fog lamps in bumper
      const fog = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 12), mat);
      fog.rotation.x = Math.PI / 2;
      fog.position.set(x, 0.68, -5.36);
      parent.add(fog);
    });

    // Front amber indicator lamps
    [-1.12, 1.12].forEach((x) => {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x6b3a00,
        emissive: 0xff9800,
        emissiveIntensity: 0
      });
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.08), mat);
      lamp.position.set(x, 1.24, -5.19);
      parent.add(lamp);
      const rLamp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.08), mat);
      rLamp.position.set(x, 1.28, 5.14);
      parent.add(rLamp);
      if (x < 0) this.indLeftMats.push(mat);
      else this.indRightMats.push(mat);
    });

    // Rear brake lights + tail LED bar
    [-0.86, 0.86].forEach((x) => {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x6a0c0c,
        emissive: 0xff1e1e,
        emissiveIntensity: 0.35
      });
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.08), mat);
      lamp.position.set(x, 1.08, 5.14);
      parent.add(lamp);
      this.brakeMats.push(mat);
    });

    // Reverse lights
    [-0.58, 0.58].forEach((x) => {
      const mat = new THREE.MeshStandardMaterial({
        color: 0x444444,
        emissive: 0xffffff,
        emissiveIntensity: 0
      });
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.10, 0.08), mat);
      lamp.position.set(x, 0.90, 5.14);
      parent.add(lamp);
      this.reverseMats.push(mat);
    });

    // Top roof marker LEDs (amber front, red rear)
    const frontAmber = new THREE.MeshBasicMaterial({ color: 0xffb300 });
    [-0.95, -0.45, 0, 0.45, 0.95].forEach((x) => {
      const dot = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.055, 0.05), frontAmber);
      dot.position.set(x, 3.36, -5.18);
      parent.add(dot);
    });
    const rearRed = new THREE.MeshBasicMaterial({ color: 0xff2a2a });
    [-0.9, 0, 0.9].forEach((x) => {
      const dot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.05), rearRed);
      dot.position.set(x, 3.36, 5.14);
      parent.add(dot);
    });
  }

  _buildLightsAndBeams() {
    // Real headlight SpotLights projecting forward on the asphalt!
    [-0.90, 0.90].forEach((x) => {
      const spot = new THREE.SpotLight(0xfff1c9, 0, 58, Math.PI / 5.2, 0.55, 1.3);
      spot.position.set(x, 1.15, -5.15);
      const target = new THREE.Object3D();
      target.position.set(x * 0.7, -0.6, -26);
      this.root.add(target);
      spot.target = target;
      this.root.add(spot);
      if (x < 0) this.headSpotLeft = spot;
      else this.headSpotRight = spot;

      // Subtle volumetric beam cone visible at dusk/night
      const coneGeo = new THREE.ConeGeometry(2.8, 16, 16, 1, true);
      coneGeo.translate(0, -8, 0);
      coneGeo.rotateX(Math.PI / 2);
      const coneMat = new THREE.MeshBasicMaterial({
        color: 0xffeeb5,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide
      });
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.set(x, 1.0, -5.2);
      cone.rotation.x = -0.07;
      this.root.add(cone);
      this.highBeamCones.push(coneMat);
    });

    // Interior cabin ambient PointLight
    this.cabinLight = new THREE.PointLight(0x3df5ff, 0, 9);
    this.cabinLight.position.set(0, 2.75, -3.5);
    this.root.add(this.cabinLight);
  }

  applyLivery() {
    // The supplied Prakash model is the sole vehicle in this build.
    this.livery = LIVERIES.glb_state;
    this.proceduralGroup.visible = false;
    this.glbContainer.visible = true;
    if (!this.glbLoaded) this._loadPrakashGlb();
  }

  _loadPrakashGlb() {
    this.glbLoaded = false;
    const loader = new GLTFLoader();
    loader.load(
      './assets/prakash.glb',
      (gltf) => {
        const model = gltf.scene;
        model.updateMatrixWorld(true);
        const bounds = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        bounds.getSize(size);
        bounds.getCenter(center);

        // Normalize the supplied model to a 10.4 m bus length while retaining
        // its original meshes, materials, windows and interior geometry.
        const length = Math.max(size.x, size.z, 0.001);
        const scale = 10.4 / length;
        model.scale.setScalar(scale);
        model.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);

        // Three.js vehicle forward is -Z. Rotate only when the longest axis is X.
        const orientation = new THREE.Group();
        if (size.x > size.z) orientation.rotation.y = Math.PI / 2;
        orientation.add(model);
        this.glbContainer.add(orientation);

        let importedSteeringWheel = null;
        model.traverse((obj) => {
          if (!importedSteeringWheel && /steer(ing)?[_ -]?wheel|volant/i.test(obj.name || '')) {
            importedSteeringWheel = obj;
          }
          if (obj.isMesh) {
            obj.castShadow = true;
            obj.receiveShadow = true;
            if (obj.material) {
              const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
              mats.forEach((mat) => {
                if ('envMapIntensity' in mat) mat.envMapIntensity = 0.8;
                mat.needsUpdate = true;
              });
            }
          }
        });
        if (importedSteeringWheel) {
          this.steeringWheel = importedSteeringWheel;
        } else {
          // The supplied GLB may not expose a separately named steering-wheel node.
          // Add a cockpit wheel in the right-hand-drive driver position so steering remains visible and animated.
          const wheel = new THREE.Group();
          wheel.position.set(0.68, 1.62, -3.55);
          const rim = new THREE.Mesh(
            new THREE.TorusGeometry(0.29, 0.035, 8, 28),
            new THREE.MeshStandardMaterial({ color: 0x17191b, roughness: 0.72 })
          );
          const hub = new THREE.Mesh(
            new THREE.CylinderGeometry(0.075, 0.075, 0.09, 12),
            new THREE.MeshStandardMaterial({ color: 0x9ba2a6, metalness: 0.72, roughness: 0.32 })
          );
          hub.rotation.x = Math.PI / 2;
          const spokeMat = new THREE.MeshStandardMaterial({ color: 0x25292d, metalness: 0.42, roughness: 0.55 });
          const spokeA = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.27, 0.045), spokeMat);
          spokeA.position.y = -0.13;
          const spokeB = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.04, 0.045), spokeMat);
          spokeB.position.set(0.12, 0.04, 0);
          wheel.add(rim, hub, spokeA, spokeB);
          this.glbContainer.add(wheel);
          this.steeringWheel = wheel;
        }
        this.glbContainer.visible = true;
        this.glbLoaded = true;
        this.glbContainer.updateMatrixWorld(true);
      },
      undefined,
      (error) => {
        this.glbLoaded = false;
        this.glbContainer.visible = false;
        console.error('Could not load ./assets/prakash.glb', error);
      }
    );
  }

  updateVisuals(dt, state) {
    const {
      steerAngle = 0,
      speedMs = 0,
      braking = false,
      reversing = false,
      headlights = 1, // 0 off, 1 low, 2 high
      cabinLightOn = false,
      indLeft = false,
      indRight = false,
      hazard = false,
      blinkOn = false,
      doorsOpen = false,
      wipersOn = false,
      bodyRoll = 0,
      bodyPitch = 0,
      bodyBounce = 0,
      nightFactor = 0
    } = state;

    // Suspension roll, dive/squat, speed-breaker bounce
    this.body.rotation.z = bodyRoll;
    this.body.rotation.x = bodyPitch;
    this.body.position.y = bodyBounce;

    // Front wheel steering & tire spin
    const maxWheelRad = 0.56;
    this.frontWheelPivots.forEach((p) => { p.rotation.y = steerAngle * maxWheelRad; });
    this.wheelSpin -= (speedMs * dt) / 0.52;
    this.allWheels.forEach((w) => { w.rotation.x = this.wheelSpin; });

    // Rotating 3D steering wheel in cockpit
    if (this.steeringWheel) {
      this.steeringWheel.rotation.z = steerAngle * 2.15;
    }

    // Swaying dashboard charm
    if (this.talisman) {
      this.talisman.rotation.z = THREE.MathUtils.lerp(this.talisman.rotation.z, -bodyRoll * 6.5, dt * 6);
      this.talisman.rotation.x = THREE.MathUtils.lerp(this.talisman.rotation.x, -bodyPitch * 5.0, dt * 6);
    }

    // Pneumatic passenger doors smooth swing
    const doorTarget = doorsOpen ? 1 : 0;
    this.doorOpenAmount = THREE.MathUtils.lerp(this.doorOpenAmount, doorTarget, dt * 4.2);
    this.doors.forEach((d) => {
      d.rotation.y = -this.doorOpenAmount * 1.15;
    });

    // Twin windshield wipers
    if (wipersOn) {
      this.wiperPhase += dt * 4.6;
      const sweep = Math.sin(this.wiperPhase) * 0.68;
      this.wipers.forEach((w) => { w.rotation.z = -0.2 + sweep; });
    } else {
      this.wipers.forEach((w) => {
        w.rotation.z = THREE.MathUtils.lerp(w.rotation.z, -0.78, dt * 5);
      });
    }

    // Headlights & volumetric beams
    const beamLevel = headlights === 2 ? 2.4 : headlights === 1 ? 1.1 : 0;
    const emissive = headlights === 2 ? 3.2 : headlights === 1 ? 1.6 : 0.1;
    this.headlightMats.forEach((m) => { m.emissiveIntensity = emissive; });
    if (this.headSpotLeft && this.headSpotRight) {
      const dist = headlights === 2 ? 78 : 48;
      const intensity = beamLevel * (32 + nightFactor * 75);
      this.headSpotLeft.intensity = intensity;
      this.headSpotRight.intensity = intensity;
      this.headSpotLeft.distance = dist;
      this.headSpotRight.distance = dist;
    }
    const coneOp = headlights > 0 ? Math.min(0.16, (0.04 + nightFactor * 0.11) * (headlights === 2 ? 1.25 : 0.85)) : 0;
    this.highBeamCones.forEach((cm) => { cm.opacity = coneOp; });

    // Brake & reverse lights
    this.brakeMats.forEach((m) => { m.emissiveIntensity = braking ? 3.0 : (headlights > 0 ? 0.9 : 0.2); });
    this.reverseMats.forEach((m) => { m.emissiveIntensity = reversing ? 2.2 : 0; });

    // Turn indicators / hazard lights
    const leftGlow = (indLeft || hazard) && blinkOn ? 3.2 : 0;
    const rightGlow = (indRight || hazard) && blinkOn ? 3.2 : 0;
    this.indLeftMats.forEach((m) => { m.emissiveIntensity = leftGlow; });
    this.indRightMats.forEach((m) => { m.emissiveIntensity = rightGlow; });

    // Cabin interior LED ambient glow
    const cabinPow = cabinLightOn ? 2.2 : nightFactor * 1.4;
    if (this.cabinLight) this.cabinLight.intensity = cabinPow;
  }
}
