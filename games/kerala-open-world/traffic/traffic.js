const B = window.BABYLON;

function makeMaterial(scene, name, color) {
  const m = new B.StandardMaterial(name, scene);
  m.diffuseColor = B.Color3.FromHexString(color);
  return m;
}

export function createPedestrians(scene, count = 18) {
  const people = [];
  const shirts = ["#3b806e", "#d39b42", "#416d9a", "#a95448", "#d9d5c6"];
  for (let i = 0; i < count; i++) {
    const root = new B.TransformNode("resident-" + i, scene);
    const shirt = makeMaterial(scene, "resident-shirt-" + i, shirts[i % shirts.length]);
    const skin = makeMaterial(scene, "resident-skin-" + i, "#a97758");
    const pants = makeMaterial(scene, "resident-pants-" + i, "#29394a");
    const torso = B.MeshBuilder.CreateCapsule("resident-body", { height: 0.85, radius: 0.23, tessellation: 6 }, scene);
    torso.position.y = 0.95; torso.material = shirt; torso.parent = root;
    const head = B.MeshBuilder.CreateSphere("resident-head", { diameter: 0.34, segments: 8 }, scene);
    head.position.y = 1.55; head.material = skin; head.parent = root;
    const legs = [];
    for (const side of [-1, 1]) {
      const leg = B.MeshBuilder.CreateCapsule("resident-leg", { height: 0.65, radius: 0.1, tessellation: 6 }, scene);
      leg.position.set(side * 0.12, 0.36, 0); leg.material = pants; leg.parent = root; legs.push(leg);
    }
    const x = (i % 2 ? -1 : 1) * (35 + (i * 23) % 245);
    const z = -250 + (i * 61) % 500;
    root.position.set(x, 0.12, z);
    people.push({
      root, legs, phase: i * 1.7,
      target: new B.Vector3(x + ((i % 3) - 1) * 20, 0.12, z + ((i % 4) - 1.5) * 24),
      home: new B.Vector3(x, 0.12, z), pause: (i % 5) * 0.3,
      name: ["Ravi", "Meera", "Arjun", "Anjali", "Nikhil", "Lakshmi"][i % 6]
    });
  }
  return people;
}

export function updatePedestrians(people, dt, playerPosition) {
  for (const person of people) {
    person.phase += dt * 5;
    const direction = person.target.subtract(person.root.position);
    direction.y = 0;
    const distance = direction.length();
    if (distance < 1.4 || person.pause > 0) {
      person.pause -= dt;
      if (person.pause <= 0) {
        const a = Math.random() * Math.PI * 2;
        const r = 8 + Math.random() * 26;
        person.target = new B.Vector3(
          person.home.x + Math.cos(a) * r, 0.12,
          person.home.z + Math.sin(a) * r
        );
        person.pause = 1 + Math.random() * 2.2;
      }
    } else {
      direction.normalize();
      person.root.position.addInPlace(direction.scale(dt * 1.05));
      person.root.rotation.y = Math.atan2(direction.x, direction.z);
    }
    for (let i = 0; i < person.legs.length; i++) {
      person.legs[i].rotation.x = Math.sin(person.phase + i * Math.PI) * 0.28;
    }
  }
}

export function updateTraffic(_traffic, _dt) {
  // Vehicle traffic is activated when the corresponding licensed GLB files are placed in assets/vehicles.
  // This deliberately avoids spawning fake box-shaped cars when an asset is missing.
}
