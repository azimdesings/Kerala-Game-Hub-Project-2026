import { CONFIG } from "../core/config.js";

const B = window.BABYLON;

export async function loadVehicle(scene, kind = "grandVitara", position = new B.Vector3(4, 1.25, 12)) {
  const file = CONFIG.vehicleAssets[kind];
  if (!file) throw new Error("Unknown vehicle type: " + kind);
  const url = CONFIG.assetRoot + file;
  const collider = B.MeshBuilder.CreateBox("vehicle-physics-chassis", {
    width: kind === "ksrtc" ? 2.55 : 1.95,
    height: kind === "ksrtc" ? 2.75 : 1.35,
    depth: kind === "ksrtc" ? 10.8 : 4.55
  }, scene);
  collider.position.copyFrom(position);
  collider.isVisible = false;
  collider.checkCollisions = true;

  const aggregate = new B.PhysicsAggregate(collider, B.PhysicsShapeType.BOX, {
    mass: kind === "ksrtc" ? 9200 : 1480,
    friction: 0.85,
    restitution: 0.02
  }, scene);
  aggregate.body.setLinearDamping(0.12);
  aggregate.body.setAngularDamping(0.95);

  try {
    const result = await B.SceneLoader.ImportMeshAsync("", CONFIG.assetRoot, file, scene);
    const imported = result.meshes.filter(m => m !== result.meshes[0] || m.getTotalVertices() > 0);
    const visuals = new B.TransformNode(kind + "-visual-root", scene);
    visuals.parent = collider;
    for (const mesh of imported) {
      if (mesh === result.meshes[0] && mesh.getTotalVertices() === 0) continue;
      mesh.parent = visuals;
      mesh.isPickable = false;
      mesh.receiveShadows = true;
    }
    visuals.computeWorldMatrix(true);
    const bounds = visuals.getHierarchyBoundingVectors(true);
    const size = bounds.max.subtract(bounds.min);
    const longest = Math.max(size.x, size.z, 0.1);
    const targetLength = kind === "ksrtc" ? 10.7 : 4.6;
    const scale = targetLength / longest;
    visuals.scaling.setAll(scale);
    visuals.position.y = kind === "ksrtc" ? -0.1 : -0.2;
    visuals.computeWorldMatrix(true);
    return {
      kind, mesh: collider, visual: visuals, body: aggregate.body,
      speed: 0, maxSpeed: kind === "ksrtc" ? 23 : 42,
      accel: kind === "ksrtc" ? 5.5 : 10.5,
      turnRate: kind === "ksrtc" ? 0.48 : 1.25,
      wheels: [], entered: false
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
  const speedFactor = Math.min(1, Math.abs(vehicle.speed) / 5);
  const brake = input.brake ? 0.72 : 1;
  vehicle.speed += forwardInput * vehicle.accel * dt;
  if (!forwardInput) vehicle.speed *= Math.max(0, 1 - 0.8 * dt);
  vehicle.speed *= brake;
  vehicle.speed = B.Scalar.Clamp(vehicle.speed, -vehicle.maxSpeed * 0.28, vehicle.maxSpeed);
  const steering = input.left ? -1 : input.right ? 1 : 0;
  const yaw = vehicle.mesh.rotation.y;
  const nextYaw = yaw + steering * vehicle.turnRate * speedFactor * Math.sign(vehicle.speed || 1) * dt;
  vehicle.mesh.rotationQuaternion = B.Quaternion.FromEulerAngles(0, nextYaw, 0);
  const forward = new B.Vector3(Math.sin(nextYaw), 0, Math.cos(nextYaw));
  const current = vehicle.body.getLinearVelocity();
  vehicle.body.setLinearVelocity(new B.Vector3(
    forward.x * vehicle.speed, current.y, forward.z * vehicle.speed
  ));
  if (input.handbrake) {
    vehicle.speed *= 0.94;
    vehicle.body.setLinearVelocity(new B.Vector3(forward.x * vehicle.speed, current.y, forward.z * vehicle.speed));
  }
}
