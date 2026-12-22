import { CONFIG } from "./core/config.js?v=bsk-vehicle-traffic-pass-20261222";
import { buildWorld, TEA_SPOT } from "./world/world.js?v=bsk-map-environment-pass-20261222";
import { createPlayer, updatePlayerAnimation } from "./player/player.js?v=grand-vitara-20261221";
import { loadVehicle, driveVehicle, updateVehicleVisual } from "./vehicles/vehicle.js?v=bsk-vehicle-traffic-pass-20261222";
import { createPedestrians, updatePedestrians, loadTraffic, updateTraffic } from "./traffic/traffic.js?v=bsk-traffic-density-pass-20261222";
import { createControls } from "./ui/mobile.js?v=real-bus-auto-glb-20261222";
const B=window.BABYLON,mobileDevice=matchMedia("(pointer: coarse)").matches,canvas=document.getElementById("renderCanvas"),statusEl=document.getElementById("assetStatus"),loadingEl=document.getElementById("loadingStatus"),menuEl=document.getElementById("mainMenu"),hudEl=document.getElementById("gameHud"),pauseEl=document.getElementById("pauseMenu"),orientationEl=document.getElementById("orientationHint"),speedEl=document.getElementById("speedValue"),districtEl=document.getElementById("districtName"),toastEl=document.getElementById("toast"),dialogueEl=document.getElementById("npcDialogue"),controls=createControls();
let engine,scene,player,car=null,people=[],traffic=[],started=false,paused=true,yaw=0,pitch=.08,currentQuality=(matchMedia("(pointer: coarse)").matches?"low":"medium"),lastToast=0,sunLight=null,hemiLight=null,worldTime=Math.PI/2,cameraSensitivity=.004,rainSystem=null,rainActive=false;
const cameraTarget=new B.Vector3(0,1.3,0);
let lookHold=0;
function teleport(item,pos){item.body.disablePreStep=false;item.mesh.position.copyFrom(pos);item.mesh.computeWorldMatrix(true);item.body.setLinearVelocity(B.Vector3.Zero());item.body.setAngularVelocity(B.Vector3.Zero());scene.onAfterPhysicsObservable.addOnce(()=>{item.body.disablePreStep=true;});}
function resetControls(){controls.reset?.();}
function toast(message){toastEl.textContent=message;toastEl.classList.add("visible");clearTimeout(lastToast);lastToast=setTimeout(()=>toastEl.classList.remove("visible"),2300);}
function updateOrientation(){orientationEl.classList.toggle("show",innerWidth<innerHeight&&matchMedia("(pointer: coarse)").matches);}
addEventListener("resize",updateOrientation);updateOrientation();
function qualityScale(level){const s=CONFIG.graphics[level]||CONFIG.graphics.medium;return s.scale;}
function setQuality(level){currentQuality=level;const s=CONFIG.graphics[level]||CONFIG.graphics.medium;if(engine)engine.setHardwareScalingLevel(qualityScale(level));if(scene)scene.shadowsEnabled=s.shadows;toast("Graphics: "+level.toUpperCase());}
document.querySelectorAll("[data-quality]").forEach(b=>b.addEventListener("click",()=>setQuality(b.dataset.quality)));document.getElementById("cameraSensitivity").addEventListener("input",e=>{cameraSensitivity=Number(e.target.value);});document.getElementById("controlScale").addEventListener("input",e=>{document.documentElement.style.setProperty("--touch-control-scale",e.target.value);});
for(const id of ["settingsPanel","controlsPanel","aboutPanel"]){const buttonId="open"+id.replace("Panel","").replace(/^./,c=>c.toUpperCase());document.getElementById(buttonId)?.addEventListener("click",()=>{const p=document.getElementById(id),open=p.classList.contains("hidden");for(const other of ["settingsPanel","controlsPanel","aboutPanel"])document.getElementById(other).classList.add("hidden");if(open)p.classList.remove("hidden");resetControls();});}
function updateDistrict(p){districtEl.textContent=p.x< -25?"OLD KERALA TOWN":p.x>25?"MODERN DISTRICT":"CENTRAL JUNCTION";}
function updateTeaRoof(p){const inside=Math.abs(p.x-TEA_SPOT.x)<3.5&&Math.abs(p.z-TEA_SPOT.z)<3.2;for(const n of scene.meshes)if(n.name==="tea-roof")n.isVisible=!inside;}
function updateMiniMap(pos){const c=document.getElementById("miniMap").getContext("2d"),w=256,h=256;c.clearRect(0,0,w,h);c.fillStyle="#172a25";c.fillRect(0,0,w,h);c.strokeStyle="#6d786c";c.lineWidth=5;c.beginPath();c.moveTo(0,h/2);c.lineTo(w,h/2);c.moveTo(w/2,0);c.lineTo(w/2,h);c.stroke();c.strokeStyle="#9f9d88";c.lineWidth=2;for(let i=1;i<6;i++){const p=i*w/6;c.beginPath();c.moveTo(p,0);c.lineTo(p,h);c.stroke();c.beginPath();c.moveTo(0,p);c.lineTo(w,p);c.stroke();}const px=w/2+B.Scalar.Clamp(pos.x/1400,-.45,.45)*w,py=h/2+B.Scalar.Clamp(pos.z/1400,-.45,.45)*h;c.fillStyle="#5ff0bd";c.beginPath();c.arc(px,py,5,0,Math.PI*2);c.fill();c.strokeStyle="#fff";c.lineWidth=2;c.stroke();}
function updateCamera(dt){const d=controls.consumeCamera();yaw+=d.x*cameraSensitivity;pitch=B.Scalar.Clamp(pitch+d.y*cameraSensitivity*.75,-.05,.75);if(!car?.entered&&player.mesh.position.y<-.45){teleport(player,new B.Vector3(5,0.12,0));player.body.setLinearVelocity(B.Vector3.Zero());player.body.setAngularVelocity(B.Vector3.Zero());}if(car?.entered&&car.mesh.position.y<-.65){teleport(car,new B.Vector3(10,-0.25,0));car.body.setLinearVelocity(B.Vector3.Zero());car.body.setAngularVelocity(B.Vector3.Zero());}if(car?.entered){lookHold=d.x||d.y?1.5:lookHold-dt;if(lookHold<=0){const q=car.mesh.rotationQuaternion,h=q?q.toEulerAngles().y:car.mesh.rotation.y;yaw+=Math.atan2(Math.sin(h-yaw),Math.cos(h-yaw))*(1-Math.exp(-4*dt));}}const f=car?.entered?car.mesh.position:player.mesh.position;cameraTarget.set(f.x,Math.max(1.25,f.y+(car?.entered?1.4:1.25)),f.z);const dist=car?.entered?12:8,offset=new B.Vector3(-Math.sin(yaw)*Math.cos(pitch)*dist,Math.max(2.2,1.6+Math.sin(pitch)*dist),-Math.cos(yaw)*Math.cos(pitch)*dist);const desired=cameraTarget.clone().add(offset);desired.y=Math.max(2.8,desired.y);scene.activeCamera.position=B.Vector3.Lerp(scene.activeCamera.position,desired,1-Math.exp(-7*dt));scene.activeCamera.setTarget(cameraTarget);}
function toggleDrivingUI(v){controls.driving=v;if(!v){controls.carSteer=0;controls.carSteerTarget=0;}document.getElementById("walkControls").classList.toggle("hidden",v);document.getElementById("driveControls").classList.toggle("hidden",!v);document.getElementById("mobileLayer").classList.toggle("driving",v);}
function enterExitVehicle(){
 if(!car){toast("Grand Vitara GLB is not in the repository assets folder yet.");return;}
 if(!car.entered&&B.Vector3.Distance(player.mesh.position,car.mesh.position)<7.5){
  car.entered=true;player.body.setMotionType(B.PhysicsMotionType.STATIC);player.body.setLinearVelocity(B.Vector3.Zero());player.mesh.setEnabled(false);toggleDrivingUI(true);toast("Grand Vitara ready — drive carefully!");
 }else if(car.entered){
  // Exit beside the car, using its current heading rather than a fixed world direction.
  const rotation=car.mesh.rotationQuaternion;
  const carYaw=rotation?rotation.toEulerAngles().y:car.mesh.rotation.y;
  const right=new B.Vector3(Math.cos(carYaw),0,-Math.sin(carYaw));
  const exitPosition=car.mesh.position.add(right.scale(2.25));
  exitPosition.y=car.mesh.position.y;
  player.body.setMotionType(B.PhysicsMotionType.STATIC);
  player.visual.rotation.y=carYaw;
  teleport(player,exitPosition);
  player.mesh.setEnabled(true);
  player.body.setLinearVelocity(B.Vector3.Zero());
  player.body.setAngularVelocity(B.Vector3.Zero());
  player.body.setMotionType(B.PhysicsMotionType.DYNAMIC);
  car.body.setLinearVelocity(B.Vector3.Zero());car.body.setAngularVelocity(B.Vector3.Zero());car.speed=0;car.entered=false;toggleDrivingUI(false);toast("You left the vehicle.");
 }else toast("Move closer to the Grand Vitara.");
}
function talkToNearestPerson(){if(!player||car?.entered)return;if(Math.hypot(player.mesh.position.x-TEA_SPOT.x,player.mesh.position.z-TEA_SPOT.z)<3.5){document.getElementById("npcName").textContent="ചായക്കടക്കാരൻ";document.getElementById("npcLine").textContent="വരൂ, ഇരിക്കൂ! ചൂട് ചായയും പഴംപൊരിയും ഉണ്ട്.";dialogueEl.classList.remove("hidden");setTimeout(()=>dialogueEl.classList.add("hidden"),4200);return;}let nearest=null,dist=5.5;for(const p of people){const d=B.Vector3.Distance(player.mesh.position,p.root.position);if(d<dist){dist=d;nearest=p;}}if(!nearest){toast("Move closer to a pedestrian to talk.");return;}const lines=["നമസ്കാരം! നമ്മുടെ നാട്ടിലേക്ക് സ്വാഗതം!","അടുത്തുള്ള ചായക്കടയിലെ ചായ നല്ലതാണ്!","ഇവിടെ നിന്ന് ടൗൺ ജംഗ്ഷനിലേക്ക് നേരെ പോയാൽ മതി.","ശരി, പിന്നെ കാണാം. യാത്ര സുഖകരമാകട്ടെ!"];document.getElementById("npcName").textContent=nearest.name+" · നാട്ടുകാരൻ / നാട്ടുകാരി";document.getElementById("npcLine").textContent=lines[Math.floor(Math.random()*lines.length)];dialogueEl.classList.remove("hidden");setTimeout(()=>dialogueEl.classList.add("hidden"),4200);}
function createRainSystem(scene,quality,emitter){
 const capacity=quality==="low"?360:quality==="high"?1100:700;
 const texture=new B.DynamicTexture("kerala-rain-streak",{width:16,height:64},scene,false);
 const ctx=texture.getContext();ctx.clearRect(0,0,16,64);
 const gradient=ctx.createLinearGradient(8,0,8,64);
 gradient.addColorStop(0,"rgba(205,225,238,0)");
 gradient.addColorStop(.35,"rgba(205,225,238,.55)");
 gradient.addColorStop(1,"rgba(225,239,248,.9)");
 ctx.fillStyle=gradient;ctx.fillRect(6,0,4,64);texture.hasAlpha=true;texture.update(false);
 const system=new B.ParticleSystem("kerala-rain",capacity,scene);
 system.particleTexture=texture;system.emitter=emitter;
 system.minEmitBox=new B.Vector3(-28,9,-28);system.maxEmitBox=new B.Vector3(28,25,28);
 system.direction1=new B.Vector3(-1,-1,-.4);system.direction2=new B.Vector3(1,-1,.4);
 system.minEmitPower=17;system.maxEmitPower=24;system.minLifeTime=.55;system.maxLifeTime=1.05;
 system.minSize=.045;system.maxSize=.085;system.emitRate=quality==="low"?420:quality==="high"?1300:850;
 system.gravity=new B.Vector3(0,-3.5,0);system.updateSpeed=.012;
 system.blendMode=B.ParticleSystem.BLENDMODE_STANDARD;
 system.start();system.stop();
 return system;
}
function setRain(enabled){
 rainActive=!!enabled;
 if(rainSystem){if(rainActive)rainSystem.start();else rainSystem.stop();}
 const button=document.getElementById("rainButton");
 if(button){button.textContent=rainActive?"☀️":"🌧";button.setAttribute("aria-label",rainActive?"Turn rain off":"Turn rain on");button.title=rainActive?"Clear weather":"Rain weather";}
 toast(rainActive?"Rain started":"Rain stopped");
}
function updateDayNight(dt){
 worldTime+=dt*.018;const daylight=B.Scalar.Clamp((Math.sin(worldTime)+.25)/1.25,0,1);
 const nightFog=new B.Color3(.045,.09,.12),dayFog=new B.Color3(.66,.82,.88);
 scene.fogColor=B.Color3.Lerp(nightFog,dayFog,daylight);
 scene.clearColor=new B.Color4(scene.fogColor.r,scene.fogColor.g,scene.fogColor.b,1);
 sunLight.intensity=(.12+1.85*daylight)*(rainActive?.58:1);hemiLight.intensity=(.28+.65*daylight)*(rainActive?.78:1);scene.fogDensity=(currentQuality==="low"?.00028:.00042)*(.78+.22*daylight)*(rainActive?1.65:1);if(rainActive)scene.fogColor=B.Color3.Lerp(scene.fogColor,new B.Color3(.34,.43,.48),.45);
 const sunAngle=worldTime;sunLight.direction=new B.Vector3(-Math.cos(sunAngle),-Math.max(.08,Math.sin(sunAngle)),.22).normalize();
}
async function startGame(){
 if(started){paused=false;menuEl.classList.add("hidden");hudEl.classList.remove("hidden");loadingEl.classList.add("hidden");return;}
 started=true;paused=true;menuEl.classList.add("hidden");hudEl.classList.remove("hidden");loadingEl.textContent="Preparing the Kerala world…";loadingEl.classList.remove("hidden");
 try{
  if(!window.HavokPhysics)throw new Error("Havok physics library did not load. Check your internet connection and reload.");
  const havok=await window.HavokPhysics();scene=new B.Scene(engine);scene.clearColor=new B.Color4(.48,.72,.86,1);scene.fogMode=B.Scene.FOGMODE_EXP2;scene.fogDensity=currentQuality==="low"?.00028:.00042;scene.fogColor=new B.Color3(.66,.82,.88);scene.enablePhysics(new B.Vector3(0,-9.81,0),new B.HavokPlugin(true,havok));
  hemiLight=new B.HemisphericLight("sky-light",new B.Vector3(0,1,0),scene);hemiLight.intensity=.85;hemiLight.diffuse=new B.Color3(1,1,1);hemiLight.groundColor=new B.Color3(.48,.43,.34);
  sunLight=new B.DirectionalLight("sun-light",new B.Vector3(-.45,-1,.28),scene);sunLight.position=new B.Vector3(-80,130,-40);sunLight.intensity=1.2;
  const shadow=new B.ShadowGenerator(currentQuality==="high"?1536:currentQuality==="low"?256:768,sunLight);shadow.usePercentageCloserFiltering=true;shadow.bias=.0004;shadow.normalBias=.025;shadow.darkness=.22;scene.shadowsEnabled=currentQuality!=="low";
  scene.imageProcessingConfiguration.toneMappingEnabled=true;
  scene.imageProcessingConfiguration.toneMappingType=B.ImageProcessingConfiguration.TONEMAPPING_ACES;
  scene.imageProcessingConfiguration.exposure=1.12;
  scene.imageProcessingConfiguration.contrast=1.08;
  const worldData=await buildWorld(scene,currentQuality);
  // Select only large environment meshes as shadow casters; keep mobile shadow cost bounded.
  if(currentQuality!=="low"){
   let casterCount=0;
   for(const mesh of scene.meshes){
    if(casterCount>=180)break;
    if(!mesh.isVisible||mesh.getTotalVertices?.()<20)continue;
    if(/house-walls|terracotta-roof|building-core|roof-parapet|palm-trunk|palm-frond|imported/i.test(mesh.name)){
     shadow.addShadowCaster(mesh,false);casterCount++;
    }
   }
  }
  player=createPlayer(scene,new B.Vector3(5,0.12,0),CONFIG.player);rainSystem=createRainSystem(scene,currentQuality,player.mesh);people=createPedestrians(scene,currentQuality==="low"?8:currentQuality==="high"?28:18);if(currentQuality!=="low"){for(const mesh of player.visual.getChildMeshes(false))shadow.addShadowCaster(mesh,false);for(const person of people)for(const mesh of person.root.getChildMeshes(false))shadow.addShadowCaster(mesh,false);}
  scene.activeCamera=new B.FreeCamera("third-person-camera",new B.Vector3(5,7,-18),scene);scene.activeCamera.fov=1.0;scene.activeCamera.minZ=.1;scene.activeCamera.maxZ=2600;scene.activeCamera.inputs.clear();scene.activeCamera.setTarget(new B.Vector3(5,2.3,0));scene.activeCamera.inertia=0;scene.activeCamera.speed=0;scene.activeCamera.viewport=new B.Viewport(0,0,1,1);engine.resize();
  loadingEl.textContent="Loading supplied Grand Vitara GLB…";
  try{car=await loadVehicle(scene,"grandVitara",new B.Vector3(10,-0.25,0));for(const mesh of [car.visual,...car.visual.getChildMeshes(false)])shadow.addShadowCaster(mesh,true);statusEl.textContent="Grand Vitara GLB loaded";statusEl.className="asset-ok";}
  catch(e){statusEl.textContent="Grand Vitara model found, but loading failed. Check model format/network; see console.";statusEl.className="asset-warn";console.error("Grand Vitara GLB load failed:",e);}
  loadingEl.textContent="Loading traffic assets…";try{traffic=await loadTraffic(scene,currentQuality);if(currentQuality!=="low")for(const item of traffic)for(const mesh of item.vehicle.visual.getChildMeshes(false))shadow.addShadowCaster(mesh,false);}catch(trafficError){traffic=[];console.warn("Traffic could not be loaded; continuing without moving traffic.",trafficError);}loadingEl.textContent="World ready";paused=false;
  const worldMeshes=scene.meshes.filter(m=>m.isEnabled()&&m.isVisible);
  const worldStats="Scene check: "+worldMeshes.length+" visible meshes / "+scene.meshes.length+" total · camera "+(scene.activeCamera?"OK":"MISSING");
  console.info("[Kerala Open World]",worldStats,"camera position",scene.activeCamera?.position.asArray(),"player",player.mesh.position.asArray());
  statusEl.textContent=(worldData?.mapType?worldData.mapType+" · ":"")+(car?"Grand Vitara GLB loaded":"Vehicle model unavailable")+" · "+traffic.length+" real GLB traffic vehicles · "+worldStats;statusEl.className=car?"asset-ok":"asset-warn";
  toast("World objects created: "+worldMeshes.length);
  updateDistrict(player.mesh.position);setTimeout(()=>loadingEl.classList.add("hidden"),900);
 }catch(e){console.error(e);loadingEl.textContent="Could not start: "+(e.message||e);loadingEl.classList.remove("hidden");started=false;menuEl.classList.remove("hidden");hudEl.classList.add("hidden");}
}
document.getElementById("playButton").addEventListener("click",startGame);document.getElementById("pauseButton").addEventListener("click",()=>{resetControls();paused=true;pauseEl.classList.remove("hidden");});document.getElementById("fullscreenButton").addEventListener("click",async()=>{try{if(!document.fullscreenElement){if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();try{if(screen.orientation&&screen.orientation.lock)await screen.orientation.lock("landscape");}catch(e){}}else if(document.exitFullscreen)await document.exitFullscreen();}catch(e){toast("Fullscreen is unavailable in this browser.");}});document.getElementById("rainButton").addEventListener("click",()=>{if(!rainSystem){toast("Weather is still loading.");return;}setRain(!rainActive);});document.getElementById("resumeButton").addEventListener("click",()=>{resetControls();paused=false;pauseEl.classList.add("hidden");});document.getElementById("exitButton").addEventListener("click",()=>{resetControls();paused=true;pauseEl.classList.add("hidden");hudEl.classList.add("hidden");menuEl.classList.remove("hidden");});
document.getElementById("enterButton").addEventListener("click",enterExitVehicle);document.getElementById("exitDriveButton").addEventListener("click",enterExitVehicle);document.getElementById("jumpButton").addEventListener("click",()=>{controls.jump=true;setTimeout(()=>controls.jump=false,140);});document.getElementById("talkButton").addEventListener("click",talkToNearestPerson);
document.addEventListener("keydown",e=>{if(e.key.toLowerCase()==="e"&&!e.repeat&&started&&!paused)enterExitVehicle();if(e.key.toLowerCase()==="f"&&!e.repeat&&started&&!paused)talkToNearestPerson();if(e.key==="Escape"&&started&&!paused){paused=true;pauseEl.classList.remove("hidden");}});
canvas.addEventListener("click",()=>{if(started&&!paused&&innerWidth>760&&canvas.requestPointerLock)canvas.requestPointerLock();});
engine=new B.Engine(canvas,!mobileDevice,{preserveDrawingBuffer:false,stencil:false,adaptToDeviceRatio:false,powerPreference:"high-performance"});engine.setHardwareScalingLevel(qualityScale(currentQuality));
engine.runRenderLoop(()=>{if(!scene||!player||!scene.activeCamera||paused||!started)return;const dt=Math.min(engine.getDeltaTime()/1000,.04);if(!paused&&started){const input=controls.getMove();if(car?.entered){driveVehicle(car,{...input,brake:input.brake||input.run,handbrake:input.handbrake||input.jump},dt);updateVehicleVisual(car,dt);speedEl.textContent=Math.round(Math.abs(car.speed)*3.6)+" km/h";}else{const forward=input.axisY??((input.forward?1:0)-(input.reverse?1:0)),side=input.axisX??((input.right?1:0)-(input.left?1:0)),speed=input.run?CONFIG.player.runSpeed:CONFIG.player.walkSpeed,forwardDir=new B.Vector3(Math.sin(yaw),0,Math.cos(yaw)),rightDir=new B.Vector3(Math.cos(yaw),0,-Math.sin(yaw)),wish=forwardDir.scale(forward).add(rightDir.scale(side));if(wish.lengthSquared()>1)wish.normalize();const current=player.body.getLinearVelocity();player.body.setAngularVelocity(B.Vector3.Zero());if(player.mesh.position.y<=1.02&&Math.abs(current.y)<.65)player.grounded=true;else if(current.y>.65)player.grounded=false;player.body.setAngularVelocity(B.Vector3.Zero());if(input.jump&&player.grounded){player.body.applyImpulse(new B.Vector3(0,CONFIG.player.jumpSpeed*75,0),player.mesh.getAbsolutePosition());player.grounded=false;}player.body.setLinearVelocity(new B.Vector3(wish.x*speed,current.y,wish.z*speed));if(wish.lengthSquared()>.02)player.visual.rotation.y=Math.atan2(wish.x,wish.z);updatePlayerAnimation(player,dt,wish.length());speedEl.textContent=input.run?"RUN":"WALK";const dx=player.mesh.position.x,dz=player.mesh.position.z;if(Math.abs(dx)>690||Math.abs(dz)>690){teleport(player,new B.Vector3(B.Scalar.Clamp(dx,-690,690),player.mesh.position.y,B.Scalar.Clamp(dz,-690,690)));}}updatePedestrians(people,dt);updateTraffic(traffic);for(const item of traffic)updateVehicleVisual(item.vehicle,dt);updateCamera(dt);updateTeaRoof(player.mesh.position);updateDistrict(car?.entered?car.mesh.position:player.mesh.position);updateMiniMap(car?.entered?car.mesh.position:player.mesh.position);updateDayNight(dt);}try{scene.render();}catch(renderError){console.error("Kerala scene render failed:",renderError);statusEl.textContent="3D RENDER ERROR: "+(renderError?.message||renderError);statusEl.className="asset-warn";paused=true;loadingEl.textContent="3D rendering error — check graphics compatibility.";loadingEl.classList.remove("hidden");}});
addEventListener("resize",()=>engine.resize());document.addEventListener("visibilitychange",()=>{if(document.hidden){resetControls();}if(document.hidden&&started){paused=true;pauseEl.classList.remove("hidden");}});
