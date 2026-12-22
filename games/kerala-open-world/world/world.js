import { COLORS, CONFIG } from "../core/config.js?v=bsk-vehicle-traffic-pass-20261222";

const B = window.BABYLON;
const matCache = new Map();

function material(scene, color, name = "surface") {
  const key = name + ":" + color;
  if (matCache.has(key)) return matCache.get(key);
  const m = new B.StandardMaterial(key, scene);
  m.diffuseColor = B.Color3.FromHexString(color);
  m.specularColor = new B.Color3(0.12, 0.12, 0.12);
  m.specularPower = 32;
  matCache.set(key, m);
  return m;
}

function box(scene, name, size, pos, color, parent = null) {
  const mesh = B.MeshBuilder.CreateBox(name, {
    width: size[0], height: size[1], depth: size[2]
  }, scene);
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.material = typeof color === "string" ? material(scene, color) : color;
  if (parent) mesh.parent = parent;
  return mesh;
}


function textSignMaterial(scene,text,background="#174e42",foreground="#fff4dc"){
  const texture=new B.DynamicTexture("sign-texture-"+text,{width:1024,height:256},scene,false);
  const ctx=texture.getContext();ctx.fillStyle=background;ctx.fillRect(0,0,1024,256);
  ctx.fillStyle=foreground;ctx.font="bold 112px 'Noto Sans Malayalam','Noto Sans',sans-serif";
  ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(text,512,130);texture.update();
  const mat=new B.StandardMaterial("sign-material-"+text,scene);mat.diffuseTexture=texture;
  mat.emissiveColor=new B.Color3(.08,.08,.08);mat.specularColor=B.Color3.Black();return mat;
}

function staticCollider(scene, mesh, friction = 0.85) {
  new B.PhysicsAggregate(mesh, B.PhysicsShapeType.BOX,
    { mass: 0, friction, restitution: 0.02 }, scene);
}

const STREET_AXES = [-240,-160,-80,0,80,160,240];
function nearStreetAxis(value) { return STREET_AXES.some(axis => Math.abs(value-axis) < 12); }

function makeRoad(scene, x, z, width, depth, crosswalk = false) {
  const road = box(scene, "asphalt-road", [width, 0.16, depth], [x, 0.12, z], COLORS.asphalt);
  road.receiveShadows = true;
  const horizontal = width > depth;
  // Broken centre markings and fine edge lines make the grid read as paved roads,
  // rather than broad grey slabs with one continuous stripe.
  const span = horizontal ? width : depth;
  for (let along = -span / 2 + 8; along < span / 2 - 4; along += 18) {
    if (horizontal) {
      const dash=box(scene,"road-centre-dash",[8,.026,.13],[x+along,.215,z],"#e5d8a8");
      dash.isPickable=false;
    } else {
      const dash=box(scene,"road-centre-dash",[.13,.026,8],[x,.215,z+along],"#e5d8a8");
      dash.isPickable=false;
    }
  }
  const edgeMat="#d8d4c4";
  if(horizontal){
    for(const side of [-1,1])box(scene,"road-edge-line",[width-2,.022,.09],[x,.213,z+side*(depth*.43)],edgeMat);
  }else{
    for(const side of [-1,1])box(scene,"road-edge-line",[.09,.022,depth-2],[x+side*(width*.43),.213,z],edgeMat);
  }
  if (crosswalk) {
    for (let i = -4; i <= 4; i++) {
      if(horizontal)box(scene,"crosswalk-mark",[.72,.03,5.2],[x+i*1.05,.218,z+depth/2-4],"#eee9d9");
      else box(scene,"crosswalk-mark",[5.2,.03,.72],[x+width/2-4,.218,z+i*1.05],"#eee9d9");
    }
  }
  return road;
}

function makeTraditionalHouse(scene, x, z, seed) {
  const g = new B.TransformNode("traditional-kerala-house", scene);
  const w = 12 + (seed % 3) * 1.2, d = 10.5 + ((seed + 1) % 3), h = 6.4 + (seed % 2) * 0.65;
  const wall = box(scene, "house-walls", [w, h, d], [0, h / 2, 0], COLORS.village[seed % COLORS.village.length], g);
  const roofMat = material(scene, seed % 2 ? "#87483a" : "#9c5846", "terracotta");
  // Two sloping terracotta roof planes with a visible ridge, closer to Kerala nalukettu rooflines.
  const roofA = box(scene, "terracotta-roof-slope", [w * 1.16, 0.24, d * 0.62], [0, h + 1.05, -d * 0.19], roofMat, g);
  roofA.rotation.x = -0.42;
  const roofB = box(scene, "terracotta-roof-slope", [w * 1.16, 0.24, d * 0.62], [0, h + 1.05, d * 0.19], roofMat, g);
  roofB.rotation.x = 0.42;
  box(scene, "roof-ridge-cap", [w * 1.18, 0.26, 0.34], [0, h + 1.62, 0], "#704033", g);
  box(scene, "front-eave", [w * 1.2, 0.2, 0.38], [0, h + 0.35, d * 0.49], "#704033", g);
  // Deep front veranda and supports.
  box(scene, "veranda", [w * 0.76, 0.22, 2.2], [0, 0.16, d / 2 + 0.9], "#c9b99d", g);
  for (const px of [-w * 0.3, w * 0.3]) {
    const post = B.MeshBuilder.CreateCylinder("veranda-post", { diameter: 0.19, height: 3.8, tessellation: 8 }, scene);
    post.position.set(px, 1.9, d / 2 + 1.45);
    post.material = material(scene, "#e8dfcc");
    post.parent = g;
  }
  box(scene, "front-door", [1.25, 2.5, 0.14], [0, 1.25, d / 2 + 0.07], "#65412e", g);
  for (const px of [-w * 0.28, w * 0.28]) {
    box(scene, "window-frame", [1.55, 1.5, 0.15], [px, 3.5, d / 2 + 0.08], "#f4ead7", g);
    box(scene, "window-glass", [1.3, 1.28, 0.1], [px, 3.5, d / 2 + 0.16], "#477987", g);
  }
  g.position.set(x, 0, z);
  const collider = box(scene, "house-collider", [w + 0.2, h + 0.35, d + 0.2], [x, (h + 0.35) / 2, z], "#ffffff");
  collider.isVisible = false;
  staticCollider(scene, collider);
  return g;
}

const SHOPS=["ചായക്കട","പലചരക്ക് കട","ബേക്കറി","മെഡിക്കൽ സ്റ്റോർ","തുണിക്കട","ഹോട്ടൽ","സഹകരണ ബാങ്ക്","മൊബൈൽ ഷോപ്പ്"];
const signCache=new Map();
function addShopSign(scene,parent,seed,width,z){
  const text=SHOPS[seed%SHOPS.length];
  if(!signCache.has(text))signCache.set(text,textSignMaterial(scene,text));
  const sign=B.MeshBuilder.CreatePlane("shop-sign",{width,height:width/4},scene);
  sign.material=signCache.get(text);sign.parent=parent;sign.rotation.y=Math.PI;sign.position.set(0,3.55,z);
}

function makeModernBuilding(scene, x, z, seed) {
  const g = new B.TransformNode("kerala-shop-house", scene);
  const w = 11 + (seed % 3) * 1.5, d = 9 + (seed % 2), floors = 1 + seed % 2, h = floors * 3.6;
  box(scene, "house-walls", [w, h, d], [0, h / 2, 0], COLORS.village[seed % COLORS.village.length], g);
  const roof = material(scene, seed % 2 ? "#87483a" : "#9c5846", "terracotta");
  for (const s of [-1, 1]) box(scene, "terracotta-roof-slope", [w * 1.18, 0.24, d * 0.64], [0, h + 1.1, s * d * 0.27], roof, g).rotation.x = s * 0.42;
  box(scene, "roof-ridge-cap", [w * 1.2, 0.26, 0.34], [0, h + 2.45, 0], "#704033", g);
  box(scene, "terracotta-roof-veranda", [w * 1.1, 0.2, 2.4], [0, 3.05, d / 2 + 1], roof, g).rotation.x = 0.16;
  for (const px of [-w * 0.46, -w * 0.16, w * 0.16, w * 0.46]) box(scene, "veranda-pillar", [0.2, 2.9, 0.2], [px, 1.45, d / 2 + 1.9], "#5b3a29", g);
  for (const px of [-w * 0.27, w * 0.27]) box(scene, "shop-door", [2.2, 2.5, 0.14], [px, 1.25, d / 2 + 0.08], "#5b3a29", g);
  if (floors > 1) for (const px of [-w * 0.3, 0, w * 0.3]) box(scene, "wooden-window", [1.5, 1.4, 0.14], [px, 5.3, d / 2 + 0.08], "#3f5f4a", g);
  addShopSign(scene, g, seed, 6, d / 2 + 2.3);
  g.position.set(x, 0, z);
  const collider = box(scene, "commercial-building-collider", [w + 0.3, h + 0.3, d + 0.3], [x, (h + 0.3) / 2, z], "#ffffff");
  collider.isVisible = false;
  staticCollider(scene, collider);
  return g;
}

function makePalm(scene, x, z, scale = 1) {
  const g = new B.TransformNode("coconut-palm", scene);
  const trunk = B.MeshBuilder.CreateCylinder("palm-trunk", {
    height: 7.2 * scale, diameterTop: 0.22 * scale, diameterBottom: 0.48 * scale, tessellation: 7
  }, scene);
  trunk.position.y = 3.55 * scale;
  trunk.material = material(scene, "#79583d");
  trunk.parent = g;
  const leafMat = material(scene, "#287445", "palm-leaf");
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    const leaf = B.MeshBuilder.CreateCylinder("palm-frond", {
      height: 4.8 * scale, diameterTop: 0.025 * scale, diameterBottom: 0.19 * scale, tessellation: 5
    }, scene);
    leaf.position.set(Math.cos(a) * 1.8 * scale, 6.9 * scale, Math.sin(a) * 1.8 * scale);
    leaf.rotation.z = Math.PI / 2.7 * Math.cos(a);
    leaf.rotation.x = Math.PI / 2.7 * Math.sin(a);
    leaf.material = leafMat;
    leaf.parent = g;
  }
  g.position.set(x, 0, z);
  return g;
}

function makeBananaPlant(scene, x, z, scale = 1) {
  const g = new B.TransformNode("banana-plant", scene);
  const stem = B.MeshBuilder.CreateCylinder("banana-stem", {height:2.5*scale,diameter:.22*scale,tessellation:7}, scene);
  stem.position.y=1.2*scale; stem.material=material(scene,"#477344"); stem.parent=g;
  const leafMat=material(scene,"#39834a","banana-leaf");
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3;
    const leaf=B.MeshBuilder.CreatePlane("banana-leaf",{width:1.9*scale,height:.62*scale,sideOrientation:B.Mesh.DOUBLESIDE},scene);
    leaf.position.set(Math.cos(a)*.78*scale,2.15*scale,Math.sin(a)*.78*scale);
    leaf.rotation.y=a; leaf.rotation.z=(i%2?-.42:.42); leaf.material=leafMat; leaf.parent=g;
  }
  g.position.set(x,0,z); return g;
}

function makeStreetLamp(scene, x, z) {
  const g = new B.TransformNode("street-light", scene);
  const pole = B.MeshBuilder.CreateCylinder("lamp-pole", { height: 6.2, diameter: 0.13, tessellation: 8 }, scene);
  pole.position.y = 3.1; pole.material = material(scene, "#444b4a"); pole.parent = g;
  const arm = box(scene, "lamp-arm", [1.0, 0.1, 0.1], [0.42, 5.95, 0], "#444b4a", g);
  const lamp = B.MeshBuilder.CreateSphere("lamp-head", { diameter: 0.35, segments: 8 }, scene);
  lamp.position.set(0.85, 5.8, 0);
  const lm = new B.StandardMaterial("street-lamp-glow", scene);
  lm.diffuseColor = new B.Color3(1, 0.82, 0.51); lm.emissiveColor = new B.Color3(0.75, 0.53, 0.25);
  lamp.material = lm; lamp.parent = g; g.position.set(x, 0, z);
  const collider=box(scene,"street-lamp-collider",[.2,6.2,.2],[x,3.1,z],"#ffffff");collider.isVisible=false;staticCollider(scene,collider);
}

function makeBusStop(scene, x, z, label = "ബസ് സ്റ്റോപ്പ്") {
  const g = new B.TransformNode("kerala-bus-stop", scene);
  box(scene, "bus-shelter-platform", [8, 0.22, 3], [0, 0.15, 0], "#777f7c", g);
  for (const px of [-3.4, 3.4]) {
    const post = B.MeshBuilder.CreateCylinder("shelter-post", { height: 2.7, diameter: 0.13 }, scene);
    post.position.set(px, 1.45, 0); post.material = material(scene, "#4d5655"); post.parent = g;
  }
  box(scene, "shelter-roof", [8.2, 0.2, 3.3], [0, 2.85, 0], "#a5aaa5", g);
  box(scene, "bench-seat", [4.4, 0.18, 0.55], [0, 0.75, 0.9], "#80583a", g);
  const routeSign=box(scene, "route-sign", [2.5, 1.15, 0.12], [4.25, 2.0, 0], "#17624f", g);
  routeSign.material=textSignMaterial(scene,label,"#17624f");
  g.position.set(x, 0, z);
  const platformCollider=box(scene,"bus-stop-platform-collider",[8,.28,3],[x,.15,z],"#ffffff");
  platformCollider.isVisible=false;staticCollider(scene,platformCollider);
}

function makeTrafficSignal(scene,x,z){
  const g=new B.TransformNode("traffic-signal",scene);
  const pole=B.MeshBuilder.CreateCylinder("signal-pole",{height:5.8,diameter:.16,tessellation:8},scene);
  pole.position.set(0,2.9,0);pole.material=material(scene,"#41494a");pole.parent=g;
  box(scene,"signal-arm",[1.25,.12,.12],[.52,5.55,0],"#41494a",g);
  const housing=box(scene,"traffic-signal-housing",[.55,1.55,.42],[1.05,4.8,0],"#252c2d",g);
  for(const [i,color] of [[0,"#ed3434"],[1,"#edb64a"],[2,"#36c878"]]){
    const lens=B.MeshBuilder.CreateSphere("traffic-light-lens",{diameter:.31,segments:8},scene);
    lens.position.set(1.05,5.27-i*.47,.235);
    const lm=new B.StandardMaterial("signal-lens-"+color,scene);
    lm.diffuseColor=B.Color3.FromHexString(color);
    lm.emissiveColor=B.Color3.FromHexString(color).scale(.32);
    lens.material=lm;lens.parent=g;
  }
  g.position.set(x,0,z);
}

function makeFuelStation(scene,x,z){
  const g=new B.TransformNode("kerala-fuel-station",scene);
  box(scene,"fuel-station-apron",[28,.18,23],[0,.09,0],"#858984",g);
  box(scene,"fuel-station-canopy",[25,.55,13],[0,5.4,0],"#e9e5d7",g);
  box(scene,"fuel-station-brand-band",[25,.42,1.1],[0,5.85,6.1],"#c94435",g);
  for(const px of [-10,10])for(const pz of [-4.5,4.5]){
    const column=B.MeshBuilder.CreateCylinder("fuel-canopy-column",{height:5.2,diameter:.28,tessellation:10},scene);
    column.position.set(px,2.6,pz);column.material=material(scene,"#d5d2c7");column.parent=g;
  }
  for(const px of [-7,0,7]){
    const base=box(scene,"fuel-pump-base",[1.4,1.25,1.15],[px,.72,-.3],"#d9ddd9",g);
    box(scene,"fuel-pump-screen",[.95,.42,.08],[px,1.15,.29],"#1e3338",g);
    box(scene,"fuel-pump-hose",[.09,.9,.09],[px+.65,.75,.15],"#252a2a",g);
    box(scene,"fuel-pump-nozzle",[.18,.28,.14],[px+.65,.35,.18],"#252a2a",g);
  }
  const office=box(scene,"fuel-station-office",[8,4.2,5],[0,2.1,-9],"#eee2cb",g);
  box(scene,"fuel-station-window",[4,1.6,.12],[0,2.5,-6.43],"#315b68",g);
  g.position.set(x,0,z);
  const collider=box(scene,"fuel-station-collider",[8.2,4.3,5.2],[x,2.15,z-9],"#ffffff");
  collider.isVisible=false;staticCollider(scene,collider);
}

function makeRoadsideProps(scene) {
  // Tea stalls, benches, bins, electric poles and boundary fencing.
  const stallMat = material(scene, "#ead8b9");
  for (const [x, z, label, awning] of [
    [-205, 18, "ചായക്കട", "#a54c32"], [-125, -112, "ബേക്കറി", "#39734e"],
    [-85, 142, "പലചരക്ക്", "#376f82"], [128, 108, "CAFE", "#a45e39"],
    [225, -122, "MARKET", "#39734e"]
  ]) {
    const g = new B.TransformNode("roadside-shop", scene);
    box(scene, "shop-body", [8, 4.2, 6], [0, 2.1, 0], stallMat, g);
    box(scene, "shop-awning", [8.5, 0.42, 2], [0, 3.55, 3.65], awning, g);
    box(scene, "shop-counter", [5.5, 1.0, 0.65], [0, 0.8, 3.1], "#76513b", g);
    const sign = box(scene, "shop-sign", [7.4, 0.85, 0.14], [0, 4.0, 3.08], "#174e42", g);
    sign.material = textSignMaterial(scene, label);
    if (label === "ചായക്കട") {
      const steel = material(scene, "#aeb6b5", "tea-shop-steel");
      const kettle = B.MeshBuilder.CreateSphere("tea-kettle", {diameter:.62,segments:10}, scene);
      kettle.scaling.y=.72;kettle.position.set(-1.2,1.48,3.0);kettle.material=steel;kettle.parent=g;
      const lid=B.MeshBuilder.CreateCylinder("kettle-lid",{height:.08,diameter:.34,tessellation:10},scene);
      lid.position.set(-1.2,1.82,3);lid.material=steel;lid.parent=g;
      box(scene,"tea-stove",[1.05,.42,.72],[-1.2,.95,3.0],"#353a38",g);
      for(const cupX of [-.15,.35,.85]){
        const cup=B.MeshBuilder.CreateCylinder("tea-glass",{height:.34,diameter:.2,tessellation:10},scene);
        cup.position.set(cupX,1.48,3.0);cup.material=material(scene,"#e7e1d3","tea-glass");cup.parent=g;
      }
      for(const stoolX of [-3.2,3.2]){
        const seat=B.MeshBuilder.CreateCylinder("tea-stool-seat",{height:.14,diameter:.72,tessellation:10},scene);
        seat.position.set(stoolX,.48,5.1);seat.material=material(scene,"#80583a","tea-stool");seat.parent=g;
        const leg=B.MeshBuilder.CreateCylinder("tea-stool-leg",{height:.48,diameter:.09,tessellation:8},scene);
        leg.position.set(stoolX,.22,5.1);leg.material=steel;leg.parent=g;
      }
    }
    g.position.set(x, 0, z);
    const c = box(scene, "shop-collider", [8.2, 4.3, 6.2], [x, 2.15, z], "#ffffff");
    c.isVisible = false; staticCollider(scene, c);
  }
  for (const [x, z] of [[-28, -35], [-28, 35], [84, -35], [84, 35]]) makeBusStop(scene, x, z);
  for (let z = -270; z <= 270; z += 55) {
    makeStreetLamp(scene, -8.5, z);
    makeStreetLamp(scene, 8.5, z);
  }
  for (let x = -275; x <= 275; x += 65) {
    makeStreetLamp(scene, x, -8.5);
    makeStreetLamp(scene, x, 8.5);
  }
  for (const [x, z] of [[-238, 8], [-165, -8], [-80, 8], [80, -8], [165, 8], [238, -8]]) {
    const pole = B.MeshBuilder.CreateCylinder("electric-pole", { height: 8, diameter: 0.18, tessellation: 8 }, scene);
    pole.position.set(x, 4, z); pole.material = material(scene, "#5c584b");
    const poleCollider=box(scene,"electric-pole-collider",[.28,8,.28],[x,4,z],"#ffffff");poleCollider.isVisible=false;staticCollider(scene,poleCollider);
    box(scene, "transformer", [1.2, 0.75, 0.8], [x, 7.3, z], "#686e6a");
  }
}



function addImportedHouseCollider(scene, root, name) {
  root.computeWorldMatrix(true);
  const bounds=root.getHierarchyBoundingVectors(true);
  const size=bounds.max.subtract(bounds.min);
  const collider=B.MeshBuilder.CreateBox(name,{
    width:Math.max(.5,size.x),height:Math.max(.5,size.y),depth:Math.max(.5,size.z)
  },scene);
  collider.position.copyFrom(bounds.min.add(bounds.max).scale(.5));
  collider.isVisible=false;collider.isPickable=false;staticCollider(scene,collider,.92);
  return collider;
}

async function addImportedKeralaBuildings(scene) {
  const groups = [
    { file: "vehicles/traditional-kerala-house.glb", spots: [[-296,-290],[-240,-230],[-184,-170],[-128,170],[-184,230],[-240,290]] },
    { file: "vehicles/kerala-style-house.glb", spots: [[-296,-230],[-240,-170],[-184,170],[-128,230],[-240,290],[-296,170]] }
  ];
  for (const group of groups) {
    try {
      const result = await B.SceneLoader.ImportMeshAsync("", CONFIG.assetRoot, group.file, scene);
      const root = result.meshes.find(mesh => !mesh.parent) || result.meshes[0];
      if (!root) continue;
      root.computeWorldMatrix(true);
      const bounds = root.getHierarchyBoundingVectors(true);
      const size = bounds.max.subtract(bounds.min);
      const factor = 18.5 / Math.max(size.x, size.z, 0.1);
      root.scaling.scaleInPlace(factor);
      root.computeWorldMatrix(true);
      const scaled = root.getHierarchyBoundingVectors(true);
      root.position.x -= (scaled.min.x + scaled.max.x) / 2;
      root.position.z -= (scaled.min.z + scaled.max.z) / 2;
      root.position.y -= scaled.min.y;
      for (const mesh of result.meshes) { mesh.isPickable = false; mesh.receiveShadows = true; }
      const originX = root.position.x, originZ = root.position.z;
      root.position.x += group.spots[0][0];
      root.position.z += group.spots[0][1];
      addImportedHouseCollider(scene,root,"imported-house-collider-0");
      for (let i = 1; i < group.spots.length; i++) {
        const clone = root.clone("imported-kerala-house-" + i, null, false);
        if (clone) {
          clone.position.x = originX + group.spots[i][0] - group.spots[0][0] + group.spots[0][0];
          clone.position.z = originZ + group.spots[i][1] - group.spots[0][1] + group.spots[0][1];
          addImportedHouseCollider(scene,clone,"imported-house-collider-"+i);
        }
      }
    } catch (error) {
      console.warn("Building asset unavailable: " + group.file, error);
    }
  }
}


function makeBlobUrl(bytes, mime) {
  const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
  window.__keralaAssetUrls = window.__keralaAssetUrls || [];
  window.__keralaAssetUrls.push(url);
  return url;
}

async function importGLBEntry(zip, entryPath, scene, texturePrefix = "") {
  const entry = zip.file(entryPath);
  if (!entry) throw new Error("Missing GLB in archive: " + entryPath);
  let bytes = await entry.async("uint8array");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint32(0, true) === 0x46546c67 && view.getUint32(4, true) === 2) {
    const jsonLength = view.getUint32(12, true);
    const jsonType = view.getUint32(16, true);
    if (jsonType === 0x4e4f534a) {
      const jsonText = new TextDecoder().decode(bytes.subarray(20, 20 + jsonLength)).trim();
      const gltf = JSON.parse(jsonText);
      for (const image of (gltf.images || [])) {
        if (!image.uri || image.uri.startsWith("data:") || /^https?:/i.test(image.uri)) continue;
        const candidates = [texturePrefix + image.uri, texturePrefix + image.uri.replace(/^.*\//, "")];
        const textureEntry = candidates.map(name => zip.file(name)).find(Boolean);
        if (!textureEntry) continue;
        const ext = image.uri.split(".").pop().toLowerCase();
        const mime = ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
        image.uri = makeBlobUrl(await textureEntry.async("uint8array"), mime);
      }
      const encoded = new TextEncoder().encode(JSON.stringify(gltf));
      const paddedLength = Math.ceil(encoded.length / 4) * 4;
      const restStart = 20 + jsonLength;
      const rest = bytes.subarray(restStart);
      const output = new Uint8Array(12 + 8 + paddedLength + rest.length);
      const out = new DataView(output.buffer);
      out.setUint32(0, 0x46546c67, true);
      out.setUint32(4, 2, true);
      out.setUint32(8, output.length, true);
      out.setUint32(12, paddedLength, true);
      out.setUint32(16, 0x4e4f534a, true);
      output.set(encoded, 20);
      output.fill(0x20, 20 + encoded.length, 20 + paddedLength);
      output.set(rest, 20 + paddedLength);
      bytes = output;
    }
  }
  const url = makeBlobUrl(bytes, "model/gltf-binary");
  return await B.SceneLoader.ImportMeshAsync("", "", url, scene, undefined, ".glb");
}

function placeImportedGroup(result, scene, name, position, targetSize, rotationY = 0) {
  const roots = result.meshes.filter(mesh => !mesh.parent);
  if (!roots.length) return null;
  const root = new B.TransformNode(name, scene);
  for (const mesh of roots) mesh.parent = root;
  root.computeWorldMatrix(true);
  let bounds = root.getHierarchyBoundingVectors(true);
  const size = bounds.max.subtract(bounds.min);
  const factor = targetSize / Math.max(size.x, size.z, 0.1);
  root.scaling.scaleInPlace(factor);
  root.computeWorldMatrix(true);
  bounds = root.getHierarchyBoundingVectors(true);
  root.position.set(
    position[0] - (bounds.min.x + bounds.max.x) / 2,
    position[1] - bounds.min.y,
    position[2] - (bounds.min.z + bounds.max.z) / 2
  );
  root.rotation.y = rotationY;
  for (const mesh of result.meshes) {
    mesh.isPickable = false;
    mesh.receiveShadows = true;
  }
  return root;
}

async function importIndianHousePack(scene, quality, spots) {
  const JSZip = await ensureJSZip();
  const response = await fetch(CONFIG.assetRoot + "vehicles/indian-city-houses-pack.zip");
  if (!response.ok) throw new Error("Indian house pack HTTP " + response.status);
  const zip = await JSZip.loadAsync(await response.arrayBuffer());
  const result = await importGLBEntry(zip, "source/Indian_City_House_Pack_All_20 final.glb", scene, "textures/");
  const houses = result.transformNodes.concat(result.meshes).filter(n => /^House_\d+$/.test(n.name));
  if (!houses.length) throw new Error("No houses found in the pack");
  const limit = Math.min(spots.length, quality === "low" ? 14 : quality === "high" ? 40 : 24);
  for (let i = 0; i < limit; i++) {
    const [x, z] = spots[i];
    const holder = new B.TransformNode("imported-city-house-" + i, scene);
    holder.scaling.z = -1; // same handedness flip as the glTF root
    const copy = houses[i % houses.length].instantiateHierarchy(holder, { doNotInstantiate: true });
    copy.position.set(0, 0, 0);
    let bounds = holder.getHierarchyBoundingVectors(true);
    const fit = Math.min(1, 16 / Math.max(bounds.max.x - bounds.min.x, bounds.max.z - bounds.min.z, 0.1));
    holder.scaling.scaleInPlace(fit);
    holder.computeWorldMatrix(true);
    bounds = holder.getHierarchyBoundingVectors(true);
    holder.position.set(x - (bounds.min.x + bounds.max.x) / 2, -bounds.min.y, z - (bounds.min.z + bounds.max.z) / 2);
    holder.computeWorldMatrix(true);
    for (const mesh of holder.getChildMeshes(false)) { mesh.isPickable = false; mesh.computeWorldMatrix(true); }
    addImportedHouseCollider(scene, holder, "city-house-collider-" + i);
  }
  result.meshes[0].setEnabled(false); // hide the original all-in-one layout
  return limit;
}

async function importCityRoadPack(scene, quality) {
  const JSZip = await ensureJSZip();
  const url = CONFIG.assetRoot + "vehicles/city-roads-glb-pack-72-free-cc0-3d-models-glb.zip";
  const response = await fetch(url);
  if (!response.ok) throw new Error("City road pack HTTP " + response.status);
  const zip = await JSZip.loadAsync(await response.arrayBuffer());
  const folder = "kenney_city_roads_glb_cc0_v1/models_glb/";
  // The procedural road grid already provides connected streets. Import only
  // roadside details from this pack to avoid stacking duplicate asphalt meshes.
  const props = [
    { file: "light-square.glb", pos: [15,0.23,14], size: 3.2, yaw: 0 },
    { file: "light-square.glb", pos: [-15,0.23,-14], size: 3.2, yaw: Math.PI },
    { file: "sign-highway-detailed.glb", pos: [18,0.23,-24], size: 5, yaw: -Math.PI / 2 },
    { file: "construction-barrier.glb", pos: [18,0.23,24], size: 2.5, yaw: Math.PI / 2 }
  ];
  const selected = quality === "low" ? props.slice(0,3) : props;
  for (const item of selected) {
    try {
      const result = await importGLBEntry(zip, folder + item.file, scene);
      placeImportedGroup(result, scene, "city-road-" + item.file, item.pos, item.size, item.yaw);
    } catch (error) {
      console.warn("Could not import city-road asset:", item.file, error);
    }
  }
  console.info("[Kerala Open World] imported city-road pack props:", selected.length);
}

async function ensureJSZip() {
  if (window.JSZip) return window.JSZip;
  await new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js";
    script.onload = resolve;
    script.onerror = () => reject(new Error("Could not load the ZIP asset reader"));
    document.head.appendChild(script);
  });
  if (!window.JSZip) throw new Error("ZIP asset reader unavailable");
  return window.JSZip;
}

async function importPackedNature(scene, quality) {
  const JSZip = await ensureJSZip();
  const url = CONFIG.assetRoot + "vehicles/nature-countryside-low-poly-3d-models-full.zip";
  const response = await fetch(url);
  if (!response.ok) throw new Error("Nature asset pack HTTP " + response.status);
  const zip = await JSZip.loadAsync(await response.arrayBuffer());
  const folder = "nature-countryside-low-poly-3d-models/models/";
  const placements = [
    { file: "palm_tree.glb", points: [[-326,-300],[-300,-170],[-330,40],[-300,285],[-260,320],[-100,315],[30,320],[120,315],[255,315],[320,250],[325,-245],[255,-320],[100,-320],[-90,-320]], height: 9.5 },
    { file: "tropical_tree.glb", points: [[-290,-260],[-250,-80],[-270,95],[-210,280],[-135,-285],[-70,285],[65,-280],[145,280],[220,-270],[285,100]], height: 8.5 },
    { file: "broadleaf_tree.glb", points: [[-315,-115],[-280,180],[-225,320],[-165,-320],[-95,210],[75,260],[145,-285],[205,190],[285,-90]], height: 7.5 },
    { file: "banana_plant.glb", points: [[-280,-220],[-250,245],[-190,-255],[-145,255],[-85,-255],[-45,245],[70,-245],[115,245],[175,-245],[225,245],[285,-220]], height: 3.2 },
    { file: "bush_green.glb", points: [[-305,-205],[-265,215],[-205,-190],[-155,205],[-95,-210],[-45,205],[55,-205],[105,205],[165,-205],[215,205],[275,-205],[305,205]], height: 1.5 }
  ];
  const maxInstances = quality === "low" ? 24 : quality === "high" ? 56 : 40;
  let placed = 0;
  for (const item of placements) {
    if (placed >= maxInstances) break;
    const entry = zip.file(folder + item.file);
    if (!entry) { console.warn("Nature model missing in pack:", item.file); continue; }
    const blob = await entry.async("blob");
    const objectUrl = URL.createObjectURL(blob);
    try {
      const imported = await B.SceneLoader.ImportMeshAsync("", "", objectUrl, scene, undefined, ".glb");
      const roots = imported.meshes.filter(mesh => !mesh.parent);
      if (!roots.length) continue;
      const group = new B.TransformNode("nature-" + item.file.replace(".glb",""), scene);
      for (const root of roots) root.parent = group;
      group.computeWorldMatrix(true);
      let bounds = group.getHierarchyBoundingVectors(true);
      const size = bounds.max.subtract(bounds.min);
      const factor = item.height / Math.max(size.y, 0.1);
      group.scaling.scaleInPlace(factor);
      group.computeWorldMatrix(true);
      bounds = group.getHierarchyBoundingVectors(true);
      group.position.y -= bounds.min.y;
      for (const mesh of imported.meshes) {
        mesh.isPickable = false;
        mesh.receiveShadows = true;
      }
      const count = Math.min(item.points.length, Math.max(1, Math.ceil(maxInstances / placements.length)));
      for (let i = 0; i < count && placed < maxInstances; i++) {
        const [x,z] = item.points[i];
        const instance = i === 0 ? group : group.clone("nature-" + item.file + "-" + i, null, false);
        if (!instance) continue;
        instance.position.x = x;
        instance.position.z = z;
        placed++;
      }
    } catch (error) {
      console.warn("Could not import packed nature model:", item.file, error);
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }
  console.info("[Kerala Open World] imported nature instances:", placed);
}

export const TEA_SPOT={x:19,z:-34};
function solid(scene,name,size,pos,color){const b=box(scene,name,size,pos,color);staticCollider(scene,b);return b;}
function boardSign(scene,text,width,pos,facePlusZ){
  const p=B.MeshBuilder.CreatePlane("landmark-sign",{width,height:width/4},scene);
  p.material=textSignMaterial(scene,text);p.position.set(...pos);p.rotation.y=facePlusZ?Math.PI:0;
}
function makeTeaShop(scene){
  const {x,z}=TEA_SPOT;
  solid(scene,"tea-back-wall",[7,3.4,.25],[x,1.7,z-3],"#d9c29a");
  for(const s of [-1,1]) solid(scene,"tea-side-wall",[.25,3.4,6],[x+s*3.4,1.7,z],"#d9c29a");
  solid(scene,"tea-counter",[3.2,1.1,.7],[x-1.4,.55,z-1.4],"#6b4630");
  solid(scene,"tea-bench",[2.4,.5,.6],[x+1.8,.25,z+.4],"#7a5236");
  box(scene,"tea-roof",[7.8,.25,7.2],[x,3.55,z],"#8d4a39");
  boardSign(scene,"നാടൻ ചായക്കട",5.5,[x,4.3,z+3.55],true);
}
function makePoliceStation(scene){
  const x=-24,z=32;
  solid(scene,"police-walls",[14,7,10],[x,3.5,z],"#e9dfc4");
  box(scene,"police-band",[14.1,.7,10.1],[x,3.6,z],"#1f4e8c");
  box(scene,"police-roof",[15,.4,11],[x,7.2,z],"#9c5846");
  box(scene,"police-door",[2,2.8,.12],[x,1.4,z-5.07],"#4a3426");
  for(const fx of [-4.5,4.5]) for(const y of [2,5.3]) box(scene,"police-window",[2,1.3,.12],[x+fx,y,z-5.07],"#315c70");
  boardSign(scene,"കേരള പോലീസ്",7,[x,5.3,z-5.15],false);
}

function makeKeralaGroundMaterial(scene, terrainMesh) {
  const ground = new B.StandardMaterial("kerala-natural-ground", scene);
  ground.diffuseColor = B.Color3.FromHexString("#718b4e");
  ground.specularColor = new B.Color3(0.025, 0.03, 0.02);
  // The city-print terrain is deliberately given a subtle repeating grass texture
  // instead of one flat green fill. Keep the material fallback if UVs are absent.
  if (terrainMesh.isVerticesDataPresent(B.VertexBuffer.UVKind)) {
    const texture = new B.DynamicTexture("kerala-grass-texture", { width: 256, height: 256 }, scene, false);
    const ctx = texture.getContext();
    const pixels = ctx.createImageData(256, 256);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      const i = (y * 256 + x) * 4;
      const broad = Math.sin(x * 0.045 + Math.sin(y * 0.025) * 2.1) * 5
        + Math.cos(y * 0.038 + Math.sin(x * 0.019) * 1.7) * 4;
      const fine = Math.sin(x * 1.73 + y * 2.31) * 3;
      const shade = broad + fine;
      pixels.data[i] = 104 + shade;
      pixels.data[i + 1] = 132 + shade;
      pixels.data[i + 2] = 73 + shade * 0.65;
      pixels.data[i + 3] = 255;
    }
    ctx.putImageData(pixels, 0, 0);
    texture.update(false);
    texture.uScale = 42;
    texture.vScale = 42;
    texture.wrapU = B.Texture.WRAP_ADDRESSMODE;
    texture.wrapV = B.Texture.WRAP_ADDRESSMODE;
    texture.anisotropicFilteringLevel = 4;
    ground.diffuseTexture = texture;
  }
  return ground;
}

export async function buildWorld(scene, quality = "medium") {
  // Prefer the supplied real Kozhikode GLB map. It contains separate terrain,
  // building, water, road, rail and vegetation layers; do not stack the old
  // procedural grid over this imported city.
  try {
    const mapResult = await B.SceneLoader.ImportMeshAsync(
      "", CONFIG.assetRoot + "new/", "kozhikode-terraprinter.com.glb", scene
    );
    const mapRoot = mapResult.meshes.find(mesh => !mesh.parent) || mapResult.meshes[0];
    if (!mapRoot) throw new Error("Kozhikode GLB has no scene root.");
    // Expand the source 200 mm city print into a roughly 1.4 km playable region.
    // Keep the vertical scale modest so roads/buildings stay close to the terrain.
    mapRoot.scaling.set(7000, 700, 7000);
    // The terrain layer starts at Y=0. Never bury the whole map below the player.
    mapRoot.position.y = -1.0; // Lower the visible city to align it with the player/camera view.
    // Keep the imported city layers aligned with the playable ground.
    // The source terrain contains small vertical offsets (0–3.5 m after
    // scaling) which put the player and camera underneath the visible map.
    const terrainMesh = mapResult.meshes.find(mesh => /^Terrain$/i.test(mesh.name));
    if (!terrainMesh) throw new Error("Kozhikode GLB is missing its Terrain layer.");

    const roadLayer = mapResult.meshes.find(mesh => /^Roads?$/i.test(mesh.name));
    if (roadLayer) {
      roadLayer.scaling.x *= 0.72;
      roadLayer.scaling.z *= 0.72;
      // Roads in this printable model are elevated in source coordinates.
      // Reduce only their vertical offset so they sit close to the walkable surface.
      roadLayer.scaling.y *= 0.2;
    }
    const buildingLayer = mapResult.meshes.find(mesh => /^Buildings?$/i.test(mesh.name));
    if (buildingLayer) buildingLayer.scaling.y *= 2.8;

    // Flatten the tiny source height variation. This is a city-print mesh,
    // not a game-ready terrain heightmap; leaving it at 700x vertical scale
    // creates a 3.5 m ground ridge that hides the player and fills the camera.
    const terrainPositions = terrainMesh.getVerticesData(B.VertexBuffer.PositionKind);
    if (terrainPositions) {
      for (let i = 1; i < terrainPositions.length; i += 3) terrainPositions[i] = 0.0001;
      terrainMesh.updateVerticesData(B.VertexBuffer.PositionKind, terrainPositions);
      const terrainNormals = [];
      B.VertexData.ComputeNormals(terrainPositions, terrainMesh.getIndices(), terrainNormals);
      terrainMesh.updateVerticesData(B.VertexBuffer.NormalKind, terrainNormals);
      terrainMesh.refreshBoundingInfo();
    }
    // Replace the model's dark print-surface material with a readable Kerala
    // grass/earth base; roads, buildings and water remain separate GLB layers.
    terrainMesh.material = makeKeralaGroundMaterial(scene, terrainMesh);
    mapRoot.computeWorldMatrix(true);
    for (const mesh of mapResult.meshes) {
      mesh.isPickable = false;
      mesh.receiveShadows = false;
      mesh.computeWorldMatrix(true);
    }

    // Stable lightweight collision plane under the flattened visible terrain.
    const walkableFloor = B.MeshBuilder.CreateBox("kozhikode-walkable-floor", {
      width: 1400, height: 0.3, depth: 1400
    }, scene);
    walkableFloor.position.set(0, -1.15, 0);
    walkableFloor.isVisible = false;
    walkableFloor.isPickable = false;
    new B.PhysicsAggregate(
      walkableFloor, B.PhysicsShapeType.BOX,
      { mass: 0, friction: 0.35, restitution: 0 }, scene
    );
    // Keep the combined city/buildings render-only; one giant overlapping
    // building collider can trap the player. Terrain remains the walkable collider.
    // BSK-inspired environment dressing: the real Kozhikode map stays the base,
    // while the supplied Kerala house and tropical foliage packs add local character.
    try {
      await addImportedKeralaBuildings(scene);
      console.info("[Kerala Open World] imported Kerala house landmarks around the map.");
    } catch (houseError) {
      console.warn("[Kerala Open World] Kerala house dressing skipped:", houseError);
    }
    try {
      await importPackedNature(scene, quality);
    } catch (natureError) {
      console.warn("[Kerala Open World] tropical foliage dressing skipped:", natureError);
    }
    console.info("[Kerala Open World] Kozhikode GLB map loaded:", {
      layers: mapResult.meshes.map(mesh => mesh.name),
      terrainVertices: terrainMesh.getTotalVertices?.() || 0,
      scale: [7000, 700, 7000],
      terrainMaterial: "procedural grass texture",
      environmentDressing: "Kerala houses + quality-scaled tropical foliage"
    });
    return {
      mapType: "Kozhikode GLB",
      villageCenter: new B.Vector3(-340, 0, 50),
      modernCenter: new B.Vector3(350, 0, 50),
      roadRoutes: []
    };
  } catch (mapError) {
    console.error("[Kerala Open World] Kozhikode map import failed; using existing Kerala world instead.", mapError);
  }
  const ground = B.MeshBuilder.CreateGround("kerala-terrain", {
    width: 740, height: 740, subdivisions: 48, updatable: true
  }, scene);
  const positions = ground.getVerticesData(B.VertexBuffer.PositionKind);
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i], z = positions[i + 2];
    const gentle = Math.sin(x * 0.012) * 0.035 + Math.cos(z * 0.015) * 0.025;
    positions[i + 1] = gentle;
  }
  ground.updateVerticesData(B.VertexBuffer.PositionKind, positions);
  const normals = [];
  B.VertexData.ComputeNormals(positions, ground.getIndices(), normals);
  ground.updateVerticesData(B.VertexBuffer.NormalKind, normals);
  ground.refreshBoundingInfo();
  ground.material = material(scene, COLORS.grass, "terrain");
  ground.receiveShadows = true;
  new B.PhysicsAggregate(ground, B.PhysicsShapeType.MESH, { mass: 0, friction: 1.1 }, scene);

  // One connected road grid links the older village (west) and modern district (east).
  makeRoad(scene, 0, 0, 690, 15, true);
  makeRoad(scene, 0, 0, 15, 690, true);
  for (const p of [-240, -160, -80, 80, 160, 240]) {
    makeRoad(scene, p, 0, 8, 680);
    makeRoad(scene, 0, p, 680, 8);
  }
  // Sidewalk strips along the central roads.
  for (const s of [-1, 1]) {
    box(scene, "main-sidewalk", [690, 0.22, 2.0], [0, 0.12, s * 9.0], "#b7b4a7");
    box(scene, "main-sidewalk", [2.0, 0.22, 690], [s * 9.0, 0.12, 0], "#b7b4a7");
  }

  // Traditional residential blocks on the western half.
  let seed = 17;
  const villageXStep = quality === "low" ? 42 : quality === "high" ? 27 : 33;
  const villageZStep = quality === "low" ? 44 : quality === "high" ? 28 : 34;
  for (let x = -310; x <= -35; x += villageXStep) {
    for (let z = -305; z <= 305; z += villageZStep) {
      seed = (seed * 9301 + 49297) % 233280;
      if (nearStreetAxis(x) || nearStreetAxis(z) || seed % 5 === 0) continue;
      makeTraditionalHouse(scene, x, z, seed);
      if (seed % 3 === 0) makePalm(scene, x - 8, z + 9, 0.78 + (seed % 4) * 0.06);
      if (seed % 7 === 0) makeBananaPlant(scene, x + 7, z - 7, 0.8);
    }
  }

  // Eastern half: tiled-roof shop-houses mixed with houses from the Indian city pack.
  const houseSpots = [];
  const cityXStep = quality === "low" ? 60 : quality === "high" ? 40 : 49;
  const cityZStep = quality === "low" ? 62 : quality === "high" ? 42 : 51;
  for (let x = 35; x <= 310; x += cityXStep) {
    for (let z = -300; z <= 300; z += cityZStep) {
      seed = (seed * 9301 + 49297) % 233280;
      if (nearStreetAxis(x) || nearStreetAxis(z) || seed % 4 === 0) continue;
      if (seed % 3 !== 1) { houseSpots.push([x, z, seed]); continue; }
      makeModernBuilding(scene, x, z, seed);
      if (seed % 3 === 0) makePalm(scene, x + 11, z + 10, 0.9);
      if (seed % 8 === 0) makeBananaPlant(scene, x - 10, z - 9, 0.82);
    }
  }

  // Green belts and roadside tree rows, with lower foliage density on phones.
  const density = quality === "low" ? 0.38 : quality === "high" ? 0.95 : 0.68;
  for (let i = 0; i < 210 * density; i++) {
    const x = -330 + ((i * 73) % 660), z = -330 + ((i * 137) % 660);
    // Keep trees and palms out of every marked street, not only the two central roads.
    const nearAnyRoad = nearStreetAxis(x) || nearStreetAxis(z);
    if (!nearAnyRoad && (i % 3 === 0 || x < -30)) makePalm(scene, x, z, 0.65 + (i % 5) * 0.08);
  }
  makeRoadsideProps(scene);
  await addImportedKeralaBuildings(scene);
  try {
    await importPackedNature(scene, quality);
  } catch (error) {
    console.warn("Packed nature assets skipped; procedural Kerala vegetation remains active.", error);
  }
  let placed = 0;
  try {
    placed = await importIndianHousePack(scene, quality, houseSpots);
  } catch (error) {
    console.warn("Indian house pack failed; using shop-houses instead.", error);
  }
  // Any spot without a pack house gets a shop-house, so there are no empty plots.
  for (const [x, z, seed] of houseSpots.slice(placed)) makeModernBuilding(scene, x, z, seed);
  try {
    await importCityRoadPack(scene, quality);
  } catch (error) {
    console.warn("City road pack skipped; procedural Kerala roads remain active.", error);
  }

  // Kerala roadside details: laterite compound walls, banana groves and drainage edges.
  const laterite = material(scene, "#985f45", "laterite");
  for (let z=-285; z<=285; z+=38) {
    if (Math.abs(z)<22) continue;
    const wall=box(scene,"laterite-compound-wall",[.42,1.15,18],[-326,.58,z],"#985f45");
    wall.material=laterite;
    box(scene,"wall-cap",[.58,.12,18],[-326,1.2,z],"#c6a17d");
  }
  for (const [x,z] of [[-292,-250],[-285,230],[-55,-265],[-45,260],[55,-260],[295,245],[300,-250]]) {
    makeBananaPlant(scene,x,z,1.05);
    makePalm(scene,x+5,z+4,1.05);
  }
  for (const z of [-160,160]) {
    box(scene,"roadside-drain",[620,.22,.42],[0,.12,z+5.7],"#777f78");
    for(let x=-300;x<=300;x+=24) box(scene,"drain-cover",[1.1,.08,.5],[x,.27,z+5.7],"#aaa99d");
  }

  // Signalised junctions and a compact petrol station add recognisable street landmarks.
  for(const [x,z] of [[-12,-12],[12,12],[-172,12],[172,-12],[12,172],[-12,-172]]) makeTrafficSignal(scene,x,z);
  makeFuelStation(scene,282,278);
  makeTeaShop(scene);
  makePoliceStation(scene);

  // Painted parking bays beside the modern market plaza.
  for(let row=0;row<2;row++)for(let col=0;col<7;col++){
    const px=165+col*6.2,pz=56+row*9.2;
    box(scene,"parking-bay-line",[.12,.025,8.2],[px,.29,pz],"#eee7cf");
  }

  // Landmark gateway and zone identity boards.
  box(scene, "village-gateway-left", [1, 6.5, 1], [-18, 3.25, -22], "#eee2c9");
  box(scene, "village-gateway-right", [1, 6.5, 1], [18, 3.25, -22], "#eee2c9");
  const gatewaySign=box(scene, "gateway-sign", [38, 1.2, 0.7], [0, 6.2, -22], "#17624f");
  gatewaySign.material=textSignMaterial(scene,"കേരളത്തിലേക്ക് സ്വാഗതം","#17624f");
  box(scene, "market-square-plaza", [52, 0.2, 36], [188, 0.16, 30], "#aaa99d");

  return {
    villageCenter: new B.Vector3(-170, 0, 25),
    modernCenter: new B.Vector3(175, 0, 25),
    roadRoutes: [
      [new B.Vector3(-315, 0.6, 0), new B.Vector3(315, 0.6, 0)],
      [new B.Vector3(0, 0.6, -315), new B.Vector3(0, 0.6, 315)],
      [new B.Vector3(-315, 0.6, 160), new B.Vector3(315, 0.6, 160)],
      [new B.Vector3(-315, 0.6, -160), new B.Vector3(315, 0.6, -160)]
    ]
  };
}
