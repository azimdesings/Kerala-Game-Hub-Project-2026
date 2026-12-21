import { CONFIG } from "./core/config.js";
import { buildWorld } from "./world/world.js";
import { createPlayer, updatePlayerAnimation } from "./player/player.js";
import { loadVehicle, driveVehicle } from "./vehicles/vehicle.js";
import { createPedestrians, updatePedestrians, loadTraffic, updateTraffic } from "./traffic/traffic.js";
import { createControls } from "./ui/mobile.js";
const B=window.BABYLON,canvas=document.getElementById("renderCanvas"),statusEl=document.getElementById("assetStatus"),loadingEl=document.getElementById("loadingStatus"),menuEl=document.getElementById("mainMenu"),hudEl=document.getElementById("gameHud"),pauseEl=document.getElementById("pauseMenu"),orientationEl=document.getElementById("orientationHint"),speedEl=document.getElementById("speedValue"),districtEl=document.getElementById("districtName"),toastEl=document.getElementById("toast"),dialogueEl=document.getElementById("npcDialogue"),controls=createControls();
let engine,scene,player,car=null,people=[],traffic=[],started=false,paused=true,yaw=Math.PI,pitch=.22,currentQuality="medium",lastToast=0,sunLight=null,hemiLight=null,worldTime=Math.PI/2;
const cameraTarget=new B.Vector3(0,1.3,0);
function toast(message){toastEl.textContent=message;toastEl.classList.add("visible");clearTimeout(lastToast);lastToast=setTimeout(()=>toastEl.classList.remove("visible"),2300);}
function updateOrientation(){orientationEl.classList.toggle("show",innerWidth<innerHeight&&matchMedia("(pointer: coarse)").matches);}
addEventListener("resize",updateOrientation);updateOrientation();
function setQuality(level){currentQuality=level;const s=CONFIG.graphics[level]||CONFIG.graphics.medium;if(engine)engine.setHardwareScalingLevel(s.scale);if(scene)scene.shadowsEnabled=s.shadows;toast("Graphics: "+level.toUpperCase());}
document.querySelectorAll("[data-quality]").forEach(b=>b.addEventListener("click",()=>setQuality(b.dataset.quality)));
for(const id of ["settingsPanel","controlsPanel","aboutPanel"]){const buttonId="open"+id.replace("Panel","").replace(/^./,c=>c.toUpperCase());document.getElementById(buttonId)?.addEventListener("click",()=>{const p=document.getElementById(id),open=p.classList.contains("hidden");for(const other of ["settingsPanel","controlsPanel","aboutPanel"])document.getElementById(other).classList.add("hidden");if(open)p.classList.remove("hidden");});}
function updateDistrict(p){districtEl.textContent=p.x< -25?"OLD KERALA TOWN":p.x>25?"MODERN DISTRICT":"CENTRAL JUNCTION";}
function updateMiniMap(pos){const c=document.getElementById("miniMap").getContext("2d"),w=256,h=256;c.clearRect(0,0,w,h);c.fillStyle="#172a25";c.fillRect(0,0,w,h);c.strokeStyle="#6d786c";c.lineWidth=5;c.beginPath();c.moveTo(0,h/2);c.lineTo(w,h/2);c.moveTo(w/2,0);c.lineTo(w/2,h);c.stroke();c.strokeStyle="#9f9d88";c.lineWidth=2;for(let i=1;i<6;i++){const p=i*w/6;c.beginPath();c.moveTo(p,0);c.lineTo(p,h);c.stroke();c.beginPath();c.moveTo(0,p);c.lineTo(w,p);c.stroke();}const px=w/2+B.Scalar.Clamp(pos.x/740,-.45,.45)*w,py=h/2+B.Scalar.Clamp(pos.z/740,-.45,.45)*h;c.fillStyle="#5ff0bd";c.beginPath();c.arc(px,py,5,0,Math.PI*2);c.fill();c.strokeStyle="#fff";c.lineWidth=2;c.stroke();}
function updateCamera(dt){const d=controls.consumeCamera();yaw-=d.x*.004;pitch=B.Scalar.Clamp(pitch+d.y*.003,-.05,.75);const f=car?.entered?car.mesh.position:player.mesh.position;cameraTarget.set(f.x,f.y+(car?.entered?1.4:1.25),f.z);const dist=car?.entered?8.8:7.2,offset=new B.Vector3(-Math.sin(yaw)*Math.cos(pitch)*dist,2.1+Math.sin(pitch)*dist,-Math.cos(yaw)*Math.cos(pitch)*dist);scene.activeCamera.position=B.Vector3.Lerp(scene.activeCamera.position,cameraTarget.clone().add(offset),1-Math.exp(-7*dt));scene.activeCamera.setTarget(cameraTarget);}
function toggleDrivingUI(v){document.getElementById("walkControls").classList.toggle("hidden",v);document.getElementById("driveControls").classList.toggle("hidden",!v);}
function enterExitVehicle(){
 if(!car){toast("Grand Vitara GLB is not in the repository assets folder yet.");return;}
 if(!car.entered&&B.Vector3.Distance(player.mesh.position,car.mesh.position)<7.5){
  car.entered=true;player.body.setMotionType(B.PhysicsMotionType.STATIC);player.body.setLinearVelocity(B.Vector3.Zero());player.mesh.setEnabled(false);toggleDrivingUI(true);toast("Grand Vitara ready — drive carefully!");
 }else if(car.entered){
  const p=car.mesh.position.add(new B.Vector3(3.2,.4,0));player.mesh.position.copyFrom(p);player.mesh.setEnabled(true);player.body.setMotionType(B.PhysicsMotionType.DYNAMIC);player.body.setLinearVelocity(B.Vector3.Zero());player.body.setAngularVelocity(B.Vector3.Zero());car.body.setLinearVelocity(B.Vector3.Zero());car.body.setAngularVelocity(B.Vector3.Zero());car.speed=0;car.entered=false;toggleDrivingUI(false);toast("You left the vehicle.");
 }else toast("Move closer to the Grand Vitara.");
}
function talkToNearestPerson(){if(!player||car?.entered)return;let nearest=null,dist=5.5;for(const p of people){const d=B.Vector3.Distance(player.mesh.position,p.root.position);if(d<dist){dist=d;nearest=p;}}if(!nearest){toast("Move closer to a pedestrian to talk.");return;}const lines=["നമസ്കാരം! നമ്മുടെ നാട്ടിലേക്ക് സ്വാഗതം!","അടുത്തുള്ള ചായക്കടയിലെ ചായ നല്ലതാണ്!","ഇവിടെ നിന്ന് ടൗൺ ജംഗ്ഷനിലേക്ക് നേരെ പോയാൽ മതി.","ശരി, പിന്നെ കാണാം. യാത്ര സുഖകരമാകട്ടെ!"];document.getElementById("npcName").textContent=nearest.name+" · നാട്ടുകാരൻ / നാട്ടുകാരി";document.getElementById("npcLine").textContent=lines[Math.floor(Math.random()*lines.length)];dialogueEl.classList.remove("hidden");setTimeout(()=>dialogueEl.classList.add("hidden"),4200);}
function updateDayNight(dt){
 worldTime+=dt*.018;const daylight=B.Scalar.Clamp((Math.sin(worldTime)+.25)/1.25,0,1);
 const nightFog=new B.Color3(.045,.09,.12),dayFog=new B.Color3(.66,.82,.88);
 scene.fogColor=B.Color3.Lerp(nightFog,dayFog,daylight);
 scene.clearColor=new B.Color4(scene.fogColor.r,scene.fogColor.g,scene.fogColor.b,1);
 sunLight.intensity=.12+1.85*daylight;hemiLight.intensity=.28+.65*daylight;
 const sunAngle=worldTime;sunLight.direction=new B.Vector3(-Math.cos(sunAngle),-Math.max(.08,Math.sin(sunAngle)),.22).normalize();
}
async function startGame(){
 if(started){paused=false;menuEl.classList.add("hidden");hudEl.classList.remove("hidden");loadingEl.classList.add("hidden");return;}
 started=true;paused=false;menuEl.classList.add("hidden");hudEl.classList.remove("hidden");loadingEl.textContent="Preparing the Kerala world…";loadingEl.classList.remove("hidden");
 try{
  if(!window.HavokPhysics)throw new Error("Havok physics library did not load. Check your internet connection and reload.");
  const havok=await window.HavokPhysics();scene=new B.Scene(engine);scene.clearColor=new B.Color4(.66,.82,.88,1);scene.fogMode=B.Scene.FOGMODE_EXP;scene.fogDensity=.00085;scene.fogColor=new B.Color3(.66,.82,.88);scene.enablePhysics(new B.Vector3(0,-9.81,0),new B.HavokPlugin(true,havok));
  hemiLight=new B.HemisphericLight("sky-light",new B.Vector3(0,1,0),scene);hemiLight.intensity=.85;
  sunLight=new B.DirectionalLight("sun-light",new B.Vector3(-.45,-1,.28),scene);sunLight.position=new B.Vector3(-80,130,-40);sunLight.intensity=2;
  const shadow=new B.ShadowGenerator(currentQuality==="high"?1536:currentQuality==="low"?256:768,sunLight);shadow.usePercentageCloserFiltering=true;shadow.bias=.0004;scene.shadowsEnabled=currentQuality!=="low";
  buildWorld(scene,currentQuality);player=createPlayer(scene,new B.Vector3(5,2.2,20),CONFIG.player);people=createPedestrians(scene,currentQuality==="low"?8:currentQuality==="high"?28:18);
  scene.activeCamera=new B.FreeCamera("third-person-camera",new B.Vector3(0,5,-9),scene);scene.activeCamera.fov=.85;scene.activeCamera.minZ=.1;scene.activeCamera.maxZ=850;scene.activeCamera.inputs.clear();
  loadingEl.textContent="Loading supplied Grand Vitara GLB…";
  try{car=await loadVehicle(scene,"grandVitara",new B.Vector3(10,1.1,20));for(const mesh of [car.visual,...car.visual.getChildMeshes(false)])shadow.addShadowCaster(mesh,true);statusEl.textContent="Grand Vitara GLB loaded";statusEl.className="asset-ok";}
  catch(e){statusEl.textContent="Vehicle asset missing: add assets/vehicles/suzuki_grand_vitara.glb";statusEl.className="asset-warn";console.warn(e);}
  loadingEl.textContent="Loading traffic assets…";traffic=await loadTraffic(scene,currentQuality);loadingEl.textContent="World ready";toast("Welcome to Kerala. Explore the two connected districts.");updateDistrict(player.mesh.position);setTimeout(()=>loadingEl.classList.add("hidden"),900);
 }catch(e){console.error(e);loadingEl.textContent="Could not start: "+(e.message||e);loadingEl.classList.remove("hidden");started=false;menuEl.classList.remove("hidden");hudEl.classList.add("hidden");}
}
document.getElementById("playButton").addEventListener("click",startGame);document.getElementById("pauseButton").addEventListener("click",()=>{paused=true;pauseEl.classList.remove("hidden");});document.getElementById("resumeButton").addEventListener("click",()=>{paused=false;pauseEl.classList.add("hidden");});document.getElementById("exitButton").addEventListener("click",()=>{paused=true;pauseEl.classList.add("hidden");hudEl.classList.add("hidden");menuEl.classList.remove("hidden");});
document.getElementById("enterButton").addEventListener("click",enterExitVehicle);document.getElementById("exitDriveButton").addEventListener("click",enterExitVehicle);document.getElementById("jumpButton").addEventListener("click",()=>{controls.jump=true;setTimeout(()=>controls.jump=false,140);});document.getElementById("talkButton").addEventListener("click",talkToNearestPerson);
document.addEventListener("keydown",e=>{if(e.key.toLowerCase()==="e"&&!e.repeat&&started&&!paused)enterExitVehicle();if(e.key.toLowerCase()==="f"&&!e.repeat&&started&&!paused)talkToNearestPerson();if(e.key==="Escape"&&started&&!paused){paused=true;pauseEl.classList.remove("hidden");}});
canvas.addEventListener("click",()=>{if(started&&!paused&&innerWidth>760&&canvas.requestPointerLock)canvas.requestPointerLock();});
engine=new B.Engine(canvas,true,{preserveDrawingBuffer:false,stencil:false,adaptToDeviceRatio:true,powerPreference:"high-performance"});engine.setHardwareScalingLevel(CONFIG.graphics.medium.scale);
engine.runRenderLoop(()=>{if(!scene)return;const dt=Math.min(engine.getDeltaTime()/1000,.04);if(!paused&&started){const input=controls.getMove();if(car?.entered){driveVehicle(car,{...input,brake:input.brake||input.run,handbrake:input.handbrake||input.jump},dt);speedEl.textContent=Math.round(Math.abs(car.speed)*3.6)+" km/h";}else{const forward=(input.forward?1:0)-(input.reverse?1:0),side=(input.right?1:0)-(input.left?1:0),speed=input.run?CONFIG.player.runSpeed:CONFIG.player.walkSpeed,wish=new B.Vector3(Math.sin(yaw)*forward+Math.cos(yaw)*side,0,Math.cos(yaw)*forward-Math.sin(yaw)*side);if(wish.lengthSquared()>1)wish.normalize();const current=player.body.getLinearVelocity();player.body.setLinearVelocity(new B.Vector3(wish.x*speed,current.y,wish.z*speed));if(input.jump&&player.grounded){player.body.applyImpulse(new B.Vector3(0,CONFIG.player.jumpSpeed*75,0),player.mesh.getAbsolutePosition());player.grounded=false;}if(player.mesh.position.y<1.2)player.grounded=true;if(wish.lengthSquared()>.02)player.mesh.rotation.y=Math.atan2(wish.x,wish.z);updatePlayerAnimation(player,dt,wish.length());speedEl.textContent=input.run?"RUN":"WALK";const dx=player.mesh.position.x,dz=player.mesh.position.z;if(Math.abs(dx)>345||Math.abs(dz)>345){player.mesh.position.x=B.Scalar.Clamp(dx,-345,345);player.mesh.position.z=B.Scalar.Clamp(dz,-345,345);}}updatePedestrians(people,dt);updateTraffic(traffic);updateCamera(dt);updateDistrict(car?.entered?car.mesh.position:player.mesh.position);updateMiniMap(car?.entered?car.mesh.position:player.mesh.position);updateDayNight(dt);}scene.render();});
addEventListener("resize",()=>engine.resize());document.addEventListener("visibilitychange",()=>{if(document.hidden&&started){paused=true;pauseEl.classList.remove("hidden");}});
