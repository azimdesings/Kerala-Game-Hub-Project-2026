if(!window.BABYLON) throw new Error("Babylon.js engine did not load from cdn.babylonjs.com (the engine script request failed).");
const { Engine, Scene, Vector3, Color3, Color4, HemisphericLight, DirectionalLight, ArcRotateCamera, FollowCamera, MeshBuilder, StandardMaterial, PBRMaterial, SceneLoader, TransformNode, Quaternion, Scalar, FreeCamera } = window.BABYLON;
if(!SceneLoader || !SceneLoader.ImportMeshAsync) throw new Error("Babylon SceneLoader is unavailable.");
window.__bsk3MainReady=true;

const canvas=document.getElementById("game");
const engine=new Engine(canvas,true,{preserveDrawingBuffer:false,stencil:false,adaptToDeviceRatio:true});
engine.setHardwareScalingLevel(Math.min(1.5,Math.max(1,window.devicePixelRatio||1)));
const scene=new Scene(engine);scene.clearColor=new Color4(.53,.72,.82,1);scene.collisionsEnabled=true;
scene.fogMode=Scene.FOGMODE_EXP;scene.fogColor=new Color3(.53,.72,.82);scene.fogDensity=.0018;
const hemi=new HemisphericLight("sky-light",new Vector3(0,1,0),scene);hemi.intensity=.88;
const sun=new DirectionalLight("sun",new Vector3(-.45,-1,.35),scene);sun.position=new Vector3(100,150,-80);sun.intensity=1.25;
const mat=(name,color,rough=.85)=>{const m=new PBRMaterial(name,scene);m.albedoColor=Color3.FromHexString(color);m.roughness=rough;return m};
const grass=mat("Kerala grass","#5c8b4d"),asphalt=mat("Road asphalt","#343b3c"),edge=mat("Road edge","#d9d4c3"),soil=mat("Road shoulder","#967d59");
const ground=MeshBuilder.CreateGround("terrain-base",{width:6200,height:6200,subdivisions:2},scene);ground.material=grass;ground.checkCollisions=true;
function road(z,width=20,length=760){const r=MeshBuilder.CreateGround("Kerala highway",{width,height:length},scene);r.rotation.x=0;r.position.set(0,.04,z);r.material=asphalt;r.checkCollisions=true;for(let x of [-width/2+.4,width/2-.4]){const line=MeshBuilder.CreateBox("road-edge-mark",{width:.12,height:.025,depth:length},scene);line.position.set(x,.08,z);line.material=edge;}for(let p=-length/2+8;p<length/2;p+=18){const dash=MeshBuilder.CreateBox("centre-line",{width:.14,height:.03,depth:7},scene);dash.position.set(0,.09,z+p);dash.material=edge;}}
road(0,20,5000);
const palmBark=mat("shared-palm-bark","#725239"),palmLeaf=mat("shared-palm-leaf","#277446");
function palm(x,z,s=1){const root=new TransformNode("coconut-palm",scene);root.position.set(x,0,z);const trunk=MeshBuilder.CreateCylinder("palm-trunk",{height:7*s,diameterTop:.2*s,diameterBottom:.4*s,tessellation:8},scene);trunk.position.y=3.5*s;trunk.material=palmBark;trunk.parent=root;const leafMat=palmLeaf;for(let i=0;i<9;i++){const a=i*Math.PI*2/9;const leaf=MeshBuilder.CreateCylinder("palm-frond",{height:4.3*s,diameterTop:.025*s,diameterBottom:.2*s,tessellation:5},scene);leaf.position.set(Math.cos(a)*1.65*s,6.65*s,Math.sin(a)*1.65*s);leaf.rotation.z=Math.PI/2.5*Math.cos(a);leaf.rotation.x=Math.PI/2.5*Math.sin(a);leaf.material=leafMat;leaf.parent=root;}}
for(let z=-340;z<=340;z+=32){palm(-22-(z%3)*2,z,.85+(Math.abs(z/32)%3)*.08);palm(23+(z%4),z+12,.9);}
function field(x,z,w,d,color){const f=MeshBuilder.CreateGround("paddy-field",{width:w,height:d},scene);f.position.set(x,.015,z);f.material=mat("field-"+color,color,.95);}
for(let z=-280;z<300;z+=95){field(-105,z,110,72,"#719b54");field(115,z+35,120,82,"#6b9650");}
const assetRoot="../../kerala-open-world/assets/";
const modelRoot="https://raw.githubusercontent.com/azimdesings/Kerala-Game-Hub-Project-2026/main/games/kerala-open-world/assets/";
let busRoot=null,busMeshes=[],buildingBounds=[],drivableRoadLength=5000,busPosition=new Vector3(0,0,0),busSpawnPosition=new Vector3(0,0,0),roadCenterPosition=new Vector3(0,0,0),roadStartAlong=-2500,roadAxis="z",roadHeading=0,drivableRoadWidth=20,heading=0,speed=0,steer=0,paused=false,started=false,cameraMode=0,routeStop=0,serviceTime=0;
const keys={forward:false,reverse:false,left:false,right:false,brake:false,horn:false};
let camera,cockpit=null;
function makeCamera(){camera=new FollowCamera("chase-camera",new Vector3(0,5,-12),scene);camera.radius=17;camera.heightOffset=5.2;camera.rotationOffset=180;camera.cameraAcceleration=.045;camera.maxCameraSpeed=12;camera.lockedTarget=busRoot||ground;scene.activeCamera=camera;camera.attachControl(canvas,true);}
function makeBusProxy(){const root=new TransformNode("bus-root",scene);root.position.copyFrom(busPosition);const body=MeshBuilder.CreateBox("temporary-bus-collider",{width:2.55,height:2.85,depth:10.8},scene);body.parent=root;body.position.y=1.45;body.isVisible=false;return root;}
async function loadBus(){const r=await SceneLoader.ImportMeshAsync("",modelRoot+"new/","indian-state-transport-bus.glb",scene);const importedRoot=r.meshes.find(m=>!m.parent)||r.meshes[0];if(!importedRoot||!r.meshes.some(m=>m.getTotalVertices?.()>0))throw new Error("Bus GLB loaded without visible meshes");const root=new TransformNode("KSRTC-bus-root",scene);importedRoot.parent=root;for(const m of r.meshes){m.isPickable=false;m.receiveShadows=true;}root.position.copyFrom(busPosition);root.computeWorldMatrix(true);const bounds=root.getHierarchyBoundingVectors(true),size=bounds.max.subtract(bounds.min);const scale=Math.min(2.65/Math.max(size.x,.01),3.2/Math.max(size.y,.01),11.2/Math.max(size.z,.01));root.scaling.setAll(scale);root.position.y=-bounds.min.y*scale;root.rotation.y=0;root.computeWorldMatrix(true);busMeshes=r.meshes;return root;}
async function loadEnvironment(){
 let mapRoot=null;
 try{
  const r=await SceneLoader.ImportMeshAsync("",modelRoot+"new/","kozhikode-terraprinter.com.glb",scene);
  const roots=r.meshes.filter(m=>!m.parent),renderable=r.meshes.filter(m=>m.getTotalVertices?.()>0);
  if(!roots.length||!renderable.length)throw new Error("Kozhikode map contains no renderable mesh");
  mapRoot=new TransformNode("kozhikode-map-root",scene);
  for(const node of roots)node.parent=mapRoot;
  mapRoot.computeWorldMatrix(true);
  // Use one measured, uniform scale. The previous 7000x vertical scale
  // amplified the GLB export-origin offset and left the road above the bus.
  let bounds=mapRoot.getHierarchyBoundingVectors(true);
  const rawSize=bounds.max.subtract(bounds.min),span=Math.max(rawSize.x,rawSize.z);
  if(!Number.isFinite(span)||span<.001)throw new Error("Map has invalid horizontal dimensions");
  const candidates=renderable.filter(m=>/(road|street|asphalt|highway|carriage|track)/i.test(m.name||""));
  if(!candidates.length)throw new Error("No named road surface found in the Kozhikode GLB");
  const road=candidates.sort((a,b)=>{
   const aa=a.getBoundingInfo().boundingBox,bb=b.getBoundingInfo().boundingBox;
   return ((bb.maximumWorld.x-bb.minimumWorld.x)*(bb.maximumWorld.z-bb.minimumWorld.z))-((aa.maximumWorld.x-aa.minimumWorld.x)*(aa.maximumWorld.z-aa.minimumWorld.z));
  })[0];
  const rawRoadBox=road.getBoundingInfo().boundingBox;
  const rawRoadLength=Math.max(rawRoadBox.maximum.x-rawRoadBox.minimum.x,rawRoadBox.maximum.z-rawRoadBox.minimum.z);
  if(!Number.isFinite(rawRoadLength)||rawRoadLength<.001)throw new Error("Detected road has invalid source length");
  const uniformScale=5000/rawRoadLength;
  mapRoot.scaling.setAll(uniformScale);mapRoot.computeWorldMatrix(true);
  for(const m of renderable)m.computeWorldMatrix(true);
  // Never use the terrain's lowest point as the road height.
  let rb=road.getBoundingInfo().boundingBox;
  mapRoot.position.x-=(rb.minimumWorld.x+rb.maximumWorld.x)/2;
  mapRoot.position.z-=(rb.minimumWorld.z+rb.maximumWorld.z)/2;
  mapRoot.computeWorldMatrix(true);for(const m of renderable)m.computeWorldMatrix(true);
  rb=road.getBoundingInfo().boundingBox;
  const roadY=rb.minimumWorld.y;
  if(!Number.isFinite(roadY))throw new Error("Road surface height is invalid");
  mapRoot.position.y-=roadY;
  mapRoot.computeWorldMatrix(true);
  for(const m of renderable){m.isPickable=false;m.receiveShadows=true;m.computeWorldMatrix(true);}
  rb=road.getBoundingInfo().boundingBox;
  const roadSpanX=rb.maximumWorld.x-rb.minimumWorld.x,roadSpanZ=rb.maximumWorld.z-rb.minimumWorld.z;
  const roadWidth=Math.min(roadSpanX,roadSpanZ),roadLength=Math.max(roadSpanX,roadSpanZ);
  if(roadWidth<5||roadLength<25)throw new Error("Detected road mesh has invalid dimensions");
  // Spawn at the measured road mesh centre, never at a guessed offset.
  // Follow the road's dominant horizontal axis for initial travel direction.
  roadAxis=roadSpanX>roadSpanZ?"x":"z";
  roadHeading=roadAxis==="x"?Math.PI/2:0;
  drivableRoadLength=Math.min(5000,roadLength);
  drivableRoadWidth=roadWidth;
  roadCenterPosition.set((rb.minimumWorld.x+rb.maximumWorld.x)/2,0,(rb.minimumWorld.z+rb.maximumWorld.z)/2);
  roadStartAlong=roadAxis==="x"?rb.minimumWorld.x:rb.minimumWorld.z;
  buildBusStand();
  busPosition.copyFrom(busSpawnPosition);
  heading=roadHeading;
  // Cache solid building footprints for deterministic vehicle collision.
  const namedBuildings=renderable.filter(m=>/(building|house|home|shop|mall|office|hotel|school|hospital|station|temple|mosque|church|garage|warehouse)/i.test(m.name||""));
  const fallbackBuildings=namedBuildings.length?namedBuildings:renderable.filter(m=>{
   const n=(m.name||"").toLowerCase();
   if(/road|street|asphalt|highway|terrain|ground|tree|palm|leaf|grass|water|river|bridge|lamp|pole|fence|wall|rock/i.test(n))return false;
   const b=m.getBoundingInfo().boundingBox,w=b.maximumWorld.x-b.minimumWorld.x,h=b.maximumWorld.y-b.minimumWorld.y,d=b.maximumWorld.z-b.minimumWorld.z;
   return w>3&&d>3&&h>2&&w<100&&d<100&&h<100;
  });
  buildingBounds=fallbackBuildings.map(m=>{const b=m.getBoundingInfo().boundingBox;return {name:m.name,minX:b.minimumWorld.x,maxX:b.maximumWorld.x,minZ:b.minimumWorld.z,maxZ:b.maximumWorld.z};});
  ground.setEnabled(false);window.__bsk3MapLoaded=true;window.__bsk3MapGroundY=0;
  console.info("Kozhikode map aligned; road spawn and building collision bounds ready",{roadMesh:road.name,uniformScale,roadWidth,roadLength,roadY:rb.minimumWorld.y,buildingColliders:buildingBounds.length,spawn:busPosition.asArray()});
  return true;
 }catch(e){
  if(mapRoot&&!mapRoot.isDisposed?.())mapRoot.dispose(false,false);
  ground.setEnabled(true);window.__bsk3MapLoaded=false;
  roadAxis="z";roadHeading=0;drivableRoadLength=5000;drivableRoadWidth=20;
  roadCenterPosition.set(0,0,0);roadStartAlong=-2500;buildBusStand();
  busPosition.copyFrom(busSpawnPosition);heading=roadHeading;
  console.warn("Kozhikode map rejected; safe fallback road enabled.",e);return false;
 }
}
function addStandBox(name,w,h,d,x,y,z,material,parent=scene){
 const box=MeshBuilder.CreateBox(name,{width:w,height:h,depth:d},scene);
 box.position.set(x,y,z);box.material=material;if(parent)box.parent=parent;return box;
}
function buildBusStand(){
 const axisStart=roadStartAlong,spawnAlong=axisStart-44;
 if(roadAxis==="z")busSpawnPosition.set(roadCenterPosition.x,0,spawnAlong);
 else busSpawnPosition.set(spawnAlong,0,roadCenterPosition.z);
 const lane=MeshBuilder.CreateGround("muddy-bus-stand-access-track",{width:10,height:48},scene);
 lane.material=soil;lane.position.set(busSpawnPosition.x,0.025,busSpawnPosition.z+(roadAxis==="z"?22:0));
 if(roadAxis==="x"){lane.rotation.y=Math.PI/2;lane.position.set(busSpawnPosition.x+22,0.025,busSpawnPosition.z);}
 const bay=MeshBuilder.CreateGround("bus-stand-parking-bay",{width:28,height:32},scene);
 bay.material=soil;bay.position.set(busSpawnPosition.x,0.04,busSpawnPosition.z);if(roadAxis==="x")bay.rotation.y=Math.PI/2;
 const roofMat=mat("bus-stand-roof","#315b50"),postMat=mat("bus-stand-concrete","#b9b3a0"),signMat=mat("bus-stand-sign","#176b4b");
 const shelter=new TransformNode("Kerala-bus-stand-shelter",scene);if(roadAxis==="x")shelter.rotation.y=Math.PI/2;
 const sideOffset=roadAxis==="z"?-10:10;
 if(roadAxis==="z")shelter.position.set(busSpawnPosition.x+sideOffset,0,busSpawnPosition.z);
 else shelter.position.set(busSpawnPosition.x,0,busSpawnPosition.z+sideOffset);
 addStandBox("bus-stand-roof",13,.45,8,0,4.2,0,roofMat,shelter);
 for(const x of [-5.8,5.8])for(const z of [-3.2,3.2])addStandBox("bus-stand-pillar",.35,4,.35,x,2,z,postMat,shelter);
 addStandBox("bus-stand-bench",5,.55,.8,0,1,1.8,postMat,shelter);
 addStandBox("BUS-STAND-SIGN",9,1.5,.25,0,5.5,0,signMat,shelter);
 const board=addStandBox("bus-stand-name-board",7,.9,.12,0,5.5,-.2,mat("bus-stand-lettering","#f4e9c7"),shelter);
 window.__bsk3BusStandSpawn=busSpawnPosition.asArray();
 console.info("Bus stand and muddy access path created; bus spawn:",window.__bsk3BusStandSpawn);
}
function showToast(t){const el=document.getElementById("toast");el.textContent=t;el.classList.add("show");clearTimeout(showToast.timer);showToast.timer=setTimeout(()=>el.classList.remove("show"),2300);}
function setHud(){document.getElementById("speed").textContent=Math.round(Math.abs(speed)*3.6);document.getElementById("gear").textContent=speed<-.15?"R":speed>.15?"D":"N";}
function updateMission(){const text=document.getElementById("missionText");const title=document.getElementById("missionTitle");if(routeStop===0){title.textContent="DEPART BUS STAND";text.textContent="Follow the muddy path to the main road";}else if(routeStop===1){title.textContent="GHAT ROUTE • 1 KM";text.textContent="Continue the 5 km journey";}else if(routeStop===2){title.textContent="GHAT ROUTE • 2.5 KM";text.textContent="Halfway through the route";}else{text.textContent="5 km route completed • Service earnings ₹850";title.textContent="SERVICE COMPLETE";}}
function resetBus(){busPosition.copyFrom(busSpawnPosition);heading=roadHeading;speed=0;steer=0;if(busRoot){busRoot.position.copyFrom(busPosition);busRoot.rotation.y=heading;}routeStop=0;updateMission();showToast("Bus returned to stand");}
function hitsBuilding(pos){
 const halfW=2.05,halfL=5.8;
 for(const b of buildingBounds){
  if(pos.x+halfW>b.minX&&pos.x-halfW<b.maxX&&pos.z+halfL>b.minZ&&pos.z-halfL<b.maxZ)return b;
 }
 return null;
}
function drive(dt){
 const accel=keys.forward?5.6:0,braking=keys.brake?11:0;
 if(accel)speed+=accel*dt;if(keys.reverse)speed-=4.2*dt;
 if(braking)speed=Math.sign(speed)*Math.max(0,Math.abs(speed)-braking*dt);
 if(!keys.forward&&!keys.reverse&&!keys.brake)speed*=Math.exp(-.19*dt);
 speed=Scalar.Clamp(speed,-4.5,22);
 const target=(keys.right?1:0)-(keys.left?1:0);
 steer+=(target-steer)*Math.min(1,dt*4.5);
 const yawRate=(speed/5.8)*Math.tan(steer*.32),nextHeading=heading+yawRate*dt;
 const next=new Vector3(busPosition.x+Math.sin(nextHeading)*speed*dt,0,busPosition.z+Math.cos(nextHeading)*speed*dt);
 const roadLimit=Math.max(drivableRoadWidth/2-2.2,2);
 const crossAxis=roadAxis==="x"?next.z-roadCenterPosition.z:next.x-roadCenterPosition.x;
 const alongAxis=roadAxis==="x"?next.x-roadCenterPosition.x:next.z-roadCenterPosition.z;
 const roadStartOffset=-drivableRoadLength/2;
 const onMainRoad=Math.abs(crossAxis)<=roadLimit&&alongAxis>=roadStartOffset-2&&alongAxis<=drivableRoadLength/2;
 const onStandBay=Math.abs(crossAxis)<=13&&alongAxis>=roadStartOffset-62&&alongAxis<=roadStartOffset-27;
 const onMuddyPath=Math.abs(crossAxis)<=5.5&&alongAxis>roadStartOffset-30&&alongAxis<roadStartOffset+4;
 const obstacle=hitsBuilding(next);
 if((onMainRoad||onStandBay||onMuddyPath)&&!obstacle){heading=nextHeading;busPosition=next;}
 else{speed=0;if(obstacle)showToast("Building collision • Stand or road blocked");else showToast("Stay on the muddy path or main road");}
 if(busRoot){busRoot.position.x=busPosition.x;busRoot.position.z=busPosition.z;busRoot.rotation.y=heading;}
 const routeProgress=alongAxis-roadStartOffset;
 if(routeStop===0&&routeProgress>1000){routeStop=1;updateMission();showToast("1 km completed • Continue the route");}
 if(routeStop===1&&routeProgress>2500){routeStop=2;updateMission();showToast("Halfway • 2.5 km completed");}
 if(routeStop===2&&routeProgress>=Math.min(5000,drivableRoadLength)){routeStop=3;updateMission();showToast("5 km route completed • ₹850 earned");}
 setHud();
}
function animate(){engine.runRenderLoop(()=>{const dt=Math.min(engine.getDeltaTime()/1000,.04);if(started&&!paused)drive(dt);scene.render();});}
function bindHold(){document.querySelectorAll("[data-hold]").forEach(b=>{const k=b.dataset.hold==="throttle"?"forward":b.dataset.hold;const on=e=>{e.preventDefault();b.setPointerCapture?.(e.pointerId);keys[k]=true;};const off=e=>{e.preventDefault();keys[k]=false;};b.addEventListener("pointerdown",on);["pointerup","pointercancel"].forEach(ev=>b.addEventListener(ev,off));});}
function bindInput(){window.addEventListener("keydown",e=>{if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"," "].includes(e.key))e.preventDefault();if(e.key==="w"||e.key==="ArrowUp")keys.forward=true;if(e.key==="s"||e.key==="ArrowDown")keys.reverse=true;if(e.key==="a"||e.key==="ArrowLeft")keys.left=true;if(e.key==="d"||e.key==="ArrowRight")keys.right=true;if(e.key===" "||e.key==="b")keys.brake=true;if(e.key.toLowerCase()==="h")keys.horn=true;if(e.key==="Escape")togglePause();});window.addEventListener("keyup",e=>{if(e.key==="w"||e.key==="ArrowUp")keys.forward=false;if(e.key==="s"||e.key==="ArrowDown")keys.reverse=false;if(e.key==="a"||e.key==="ArrowLeft")keys.left=false;if(e.key==="d"||e.key==="ArrowRight")keys.right=false;if(e.key===" "||e.key==="b")keys.brake=false;if(e.key.toLowerCase()==="h")keys.horn=false;});}
function togglePause(){if(!started)return;paused=!paused;document.getElementById("pauseScreen").classList.toggle("hidden",!paused);if(paused)Object.keys(keys).forEach(k=>keys[k]=false);}
document.getElementById("start").addEventListener("click",async()=>{window.__bsk3StartHandlerRan=true;document.getElementById("menu").classList.add("hidden");document.getElementById("loading").classList.remove("hidden");try{if(window.__bsk3LoaderError||!window.BABYLON.GLTFFileLoader)throw new Error("Babylon GLB loader did not register. The loader script from cdn.babylonjs.com failed.");await loadEnvironment();busRoot=await loadBus();makeCamera();camera.lockedTarget=busRoot;started=true;document.getElementById("hud").classList.remove("hidden");document.getElementById("loading").classList.add("hidden");showToast("W to accelerate • S reverse • A/D steer");animate();}catch(e){console.error("BSK 3 startup failed:",e);document.getElementById("loading").textContent="3D startup failed: "+e.message;}}); 
document.getElementById("pause").addEventListener("click",togglePause);document.getElementById("resume").addEventListener("click",togglePause);document.getElementById("restart").addEventListener("click",()=>{resetBus();paused=false;document.getElementById("pauseScreen").classList.add("hidden");});document.getElementById("exit").addEventListener("click",()=>location.href="../../index.html");document.getElementById("full").addEventListener("click",()=>{if(!document.fullscreenElement)document.documentElement.requestFullscreen?.();else document.exitFullscreen?.();});document.getElementById("camera").addEventListener("click",()=>{if(!camera||!busRoot)return;cameraMode=(cameraMode+1)%3;if(cameraMode===2){if(!cockpit){cockpit=new FreeCamera("driver-cockpit",Vector3.Zero(),scene);cockpit.parent=busRoot;cockpit.position.set(0,2.35,2.9);cockpit.rotation.set(0,0,0);cockpit.minZ=.05;}scene.activeCamera=cockpit;cockpit.attachControl(canvas,true);showToast("Driver cockpit view");}else{scene.activeCamera=camera;camera.radius=cameraMode===1?8:17;camera.heightOffset=cameraMode===1?2.8:5.2;showToast(cameraMode===1?"Close chase camera":"Chase camera");}});bindHold();bindInput();window.addEventListener("blur",()=>Object.keys(keys).forEach(k=>keys[k]=false));window.addEventListener("resize",()=>engine.resize());
