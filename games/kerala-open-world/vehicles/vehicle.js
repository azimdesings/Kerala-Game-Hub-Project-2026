import { CONFIG } from "../core/config.js";

const B = window.BABYLON;

export async function loadVehicle(scene, kind = "grandVitara", position = new B.Vector3(4, 1.25, 12)) {
  const file = CONFIG.vehicleAssets[kind];
  if (!file) throw new Error("Unknown vehicle type: " + kind);
  const url = CONFIG.assetRoot + file;
  const isBus = kind === "ksrtc";
  const collider = B.MeshBuilder.CreateBox("vehicle-physics-chassis", {
    width: isBus ? 2.55 : kind === "bike" ? 0.9 : 1.95,
    height: isBus ? 2.75 : kind === "bike" ? 1.2 : 1.35,
    depth: isBus ? 10.8 : kind === "bike" ? 2.1 : 4.55
  }, scene);
  collider.position.copyFrom(position);
  collider.isVisible = false;
  const aggregate = new B.PhysicsAggregate(collider, B.PhysicsShapeType.BOX, {
    mass: isBus ? 9200 : kind === "bike" ? 190 : 1480,
    friction: 0.85, restitution: 0.02
  }, scene);
  aggregate.body.setLinearDamping(0.12);
  aggregate.body.setAngularDamping(0.95);

  try {
    const result = await B.SceneLoader.ImportMeshAsync("", CONFIG.assetRoot, file, scene);
    const modelRoot = result.meshes.find(m => !m.parent) || result.meshes[0];
    if (!modelRoot) throw new Error("The GLB contains no renderable model.");
    modelRoot.parent = collider;
    modelRoot.isPickable = false;
    const modelMeshes = [modelRoot, ...modelRoot.getChildMeshes(false)];
    for (const mesh of modelMeshes) {
      mesh.isPickable = false;
      mesh.receiveShadows = true;
    }
    modelRoot.computeWorldMatrix(true);
    const bounds = modelRoot.getHierarchyBoundingVectors(true);
    const dimensions = bounds.max.subtract(bounds.min);
    const longest = Math.max(dimensions.x, dimensions.z, 0.1);
    const targetLength = isBus ? 10.7 : kind === "bike" ? 2.1 : 4.6;
    modelRoot.scaling.scaleInPlace(targetLength / longest);
    modelRoot.position.y = isBus ? -0.1 : kind === "bike" ? -0.12 : -0.2;
    modelRoot.computeWorldMatrix(true);
    return {
      kind, mesh: collider, visual: modelRoot, body: aggregate.body,
      speed: 0, maxSpeed: isBus ? 23 : kind === "bike" ? 28 : 42,
      accel: isBus ? 5.5 : kind === "bike" ? 8 : 10.5,
      turnRate: isBus ? 0.48 : kind === "bike" ? 1.55 : 1.25,
      entered: false
    };
  } catch (error) {
    aggregate.dispose();
    collider.dispose();
    const reason = error?.message || String(error);
    throw new Error("Could not load " + kind + " asset at " + url + ". " + reason);
  }
}

export function driveVehicle(vehicle, input, dt) {
  const forwardInput = (input.forward ? 1 : 0) - (input.reverse ? 1 : 0);
  const brake = input.brake ? 0.72 : 1;
  vehicle.speed += forwardInput * vehicle.accel * dt;
  if (!forwardInput) vehicle.speed *= Math.max(0, 1 - 0.8 * dt);
  vehicle.speed *= brake;
  if (input.handbrake) vehicle.speed *= Math.max(0, 1 - 4.5 * dt);
  vehicle.speed = B.Scalar.Clamp(vehicle.speed, -vehicle.maxSpeed * 0.28, vehicle.maxSpeed);

  const steering = input.left ? -1 : input.right ? 1 : 0;
  const speedFactor = Math.min(1, Math.abs(vehicle.speed) / 5);
  vehicle.body.setAngularVelocity(new B.Vector3(
    0,
    steering * vehicle.turnRate * speedFactor * Math.sign(vehicle.speed || 1),
    0
  ));
  const yaw = vehicle.mesh.rotationQuaternion
    ? vehicle.mesh.rotationQuaternion.toEulerAngles().y
    : vehicle.mesh.rotation.y;
  const forward = new B.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  const current = vehicle.body.getLinearVelocity();
  vehicle.body.setLinearVelocity(new B.Vector3(
    forward.x * vehicle.speed, current.y, forward.z * vehicle.speed
  ));
}
