import { loadVehicle } from "../vehicles/vehicle.js?v=real-bus-auto-glb-20261222";
const B = window.BABYLON;
function makeMaterial(scene,name,color){const m=new B.StandardMaterial(name,scene);m.diffuseColor=B.Color3.FromHexString(color);return m;}
export function createPedestrians(scene,count=18){
 const people=[],shirts=["#3b806e","#d39b42","#416d9a","#a95448","#d9d5c6"];
 for(let i=0;i<count;i++){
  const root=new B.TransformNode("resident-"+i,scene),shirt=makeMaterial(scene,"resident-shirt-"+i,shirts[i%shirts.length]),skin=makeMaterial(scene,"resident-skin-"+i,"#a97758"),pants=makeMaterial(scene,"resident-pants-"+i,"#29394a");
  const torso=B.MeshBuilder.CreateCapsule("resident-body",{height:.85,radius:.23,tessellation:6},scene);torso.position.y=.95;torso.material=shirt;torso.parent=root;
  const head=B.MeshBuilder.CreateSphere("resident-head",{diameter:.34,segments:8},scene);head.position.y=1.55;head.material=skin;head.parent=root;
  const legs=[];for(const side of [-1,1]){const leg=B.MeshBuilder.CreateCapsule("resident-leg",{height:.65,radius:.1,tessellation:6},scene);leg.position.set(side*.12,.36,0);leg.material=pants;leg.parent=root;legs.push(leg);}
  const route=i%4,side=i%2===0?-1:1,along=-250+((i*67)%500),direction=i%3===0?-1:1;
  const lane=route===0?{x:side*10,z:null}:route===1?{x:null,z:side*10}:route===2?{x:160+side*10,z:null}:{x:null,z:160+side*10};
  const x=lane.x===null?along:lane.x,z=lane.z===null?along:lane.z;
  root.position.set(x,.04,z);
  const person={root,legs,phase:i*1.7,target:null,lane,direction,pause:(i%4)*.18,name:["Ravi","Meera","Arjun","Anjali","Nikhil","Lakshmi"][i%6]};
  person.nextTarget=()=>lane.x===null?new B.Vector3(B.Scalar.Clamp(root.position.x+person.direction*32,-300,300),.04,lane.z):new B.Vector3(lane.x,.04,B.Scalar.Clamp(root.position.z+person.direction*32,-300,300));
  person.target=person.nextTarget();
  people.push(person);
 }
 return people;
}
export function updatePedestrians(people,dt){
 for(const p of people){
  p.phase+=dt*5;const d=p.target.subtract(p.root.position);d.y=0;const dist=d.length();
  if(p.pause>0){p.pause-=dt;}
  else if(dist<1.4){p.direction*=-1;p.pause=.5+(p.phase%0.8);p.target=p.nextTarget();}
  else{d.normalize();p.root.position.addInPlace(d.scale(dt*0.9));p.root.position.y=.04;p.root.rotationQuaternion=null;p.root.rotation.y=Math.atan2(d.x,d.z);}
  for(let i=0;i<p.legs.length;i++)p.legs[i].rotation.x=Math.sin(p.phase+i*Math.PI)*.28;
 }
}

function makeTrafficMaterial(scene,name,color,emissive=false){
 const m=new B.StandardMaterial(name,scene);m.diffuseColor=B.Color3.FromHexString(color);m.specularColor=new B.Color3(.22,.22,.22);
 if(emissive)m.emissiveColor=B.Color3.FromHexString(color).scale(.35);return m;
}
function trafficBox(scene,parent,name,size,pos,mat){
 const mesh=B.MeshBuilder.CreateBox(name,{width:size[0],height:size[1],depth:size[2]},scene);
 mesh.position.set(pos[0],pos[1],pos[2]);mesh.material=mat;mesh.parent=parent;mesh.isPickable=false;return mesh;
}
function makeTrafficLabel(scene,parent,text,x,y,z){
 const tex=new B.DynamicTexture("traffic-label-"+text,{width:512,height:128},scene,false);
 tex.hasAlpha=true;const ctx=tex.getContext();ctx.clearRect(0,0,512,128);ctx.fillStyle="#f6eee0";ctx.fillRect(0,0,512,128);
 ctx.fillStyle="#b62828";ctx.font="bold 66px Arial";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(text,256,65);tex.update();
 const mat=new B.StandardMaterial("traffic-label-mat-"+text,scene);mat.diffuseTexture=tex;mat.emissiveColor=new B.Color3(.12,.12,.12);mat.specularColor=B.Color3.Black();
 const label=trafficBox(scene,parent,"traffic-label",[1.75,.42,.035],[x,y,z],mat);label.rotation.y=x>0?Math.PI/2:-Math.PI/2;
}
function createFallbackTrafficVehicle(scene,kind,position){
 const isBus=kind==="ksrtc",isBike=kind==="bike",isAuto=kind==="auto";
 const width=isBus?2.55:isBike?.9:isAuto?1.55:1.9,height=isBus?2.75:isBike?1.2:isAuto?1.9:1.65,depth=isBus?10.8:isBike?2.1:isAuto?2.8:4.5;
 const chassis=B.MeshBuilder.CreateBox("fallback-"+kind+"-chassis",{width,height,depth},scene);
 chassis.position.copyFrom(position);chassis.position.y=height/2+.075;chassis.isVisible=false;
 const aggregate=new B.PhysicsAggregate(chassis,B.PhysicsShapeType.BOX,{mass:isBus?9200:isBike?190:isAuto?650:1250,friction:.85,restitution:.02},scene);
 aggregate.body.setLinearDamping(.12);aggregate.body.setAngularDamping(.08);
 const visual=new B.TransformNode("fallback-"+kind+"-visual",scene);visual.parent=chassis;
 const dark=makeTrafficMaterial(scene,"traffic-dark-"+kind,"#202629"),glass=makeTrafficMaterial(scene,"traffic-glass-"+kind,"#244b5a"),rubber=makeTrafficMaterial(scene,"traffic-rubber-"+kind,"#17191a");
 if(isBus){
  const cream=makeTrafficMaterial(scene,"ksrtc-cream","#e9dfc8"),red=makeTrafficMaterial(scene,"ksrtc-red","#b72e2d"),black=makeTrafficMaterial(scene,"ksrtc-black","#252a2b");
  trafficBox(scene,visual,"ksrtc-body",[2.48,2.48,10.35],[0,.02,0],cream);
  trafficBox(scene,visual,"ksrtc-red-lower",[2.51,.78,10.4],[0,-.72,0],red);
  trafficBox(scene,visual,"ksrtc-roof",[2.5,.12,10.4],[0,1.28,0],cream);
  trafficBox(scene,visual,"ksrtc-front-windscreen",[2.05,.88,.07],[0,.62,5.22],glass);
  trafficBox(scene,visual,"ksrtc-front-destination",[1.55,.3,.08],[0,1.15,5.24],black);
  trafficBox(scene,visual,"ksrtc-front-bumper",[2.5,.22,.22],[0,-1.02,5.28],dark);
  trafficBox(scene,visual,"ksrtc-rear-window",[1.95,.75,.07],[0,.62,-5.22],glass);
  for(const side of [-1,1]){
   for(let i=0;i<7;i++){
    const z=-4.15+i*1.38;
    trafficBox(scene,visual,"ksrtc-side-window",[.07,.78,1.08],[side*1.255,.58,z],glass);
    trafficBox(scene,visual,"ksrtc-window-pillar",[.09,.94,.12],[side*1.27,.58,z-.61],dark);
   }
   trafficBox(scene,visual,"ksrtc-side-red-stripe",[.035,.12,9.9],[side*1.27,-.12,0],red);
   makeTrafficLabel(scene,visual,"KSRTC",side*1.285,-.54,0);
  }
  for(const z of [-3.65,0,3.65])for(const x of [-1.28,1.28]){
   const wheel=B.MeshBuilder.CreateCylinder("ksrtc-wheel",{diameter:.82,height:.28,tessellation:12},scene);
   wheel.rotation.z=Math.PI/2;wheel.position.set(x,-.91,z);wheel.material=rubber;wheel.parent=visual;
   const hub=B.MeshBuilder.CreateCylinder("ksrtc-hub",{diameter:.35,height:.3,tessellation:10},scene);
   hub.rotation.z=Math.PI/2;hub.position.set(x*1.01,-.91,z);hub.material=dark;hub.parent=visual;
  }
  for(const x of [-.82,.82]){
   trafficBox(scene,visual,"ksrtc-headlamp",[.38,.25,.08],[x,-.35,5.25],makeTrafficMaterial(scene,"bus-headlamp-"+x,"#f8e8b3",true));
   trafficBox(scene,visual,"ksrtc-taillamp",[.32,.35,.08],[x,-.55,-5.25],makeTrafficMaterial(scene,"bus-taillamp-"+x,"#d83a32",true));
  }
 }else if(isBike){
  const frame=makeTrafficMaterial(scene,"bike-frame","#a52e29");
  const body=B.MeshBuilder.CreateCylinder("bike-body",{height:1.25,diameter:.38,tessellation:8},scene);body.rotation.z=Math.PI/2;body.position.y=-.05;body.material=frame;body.parent=visual;
  for(const z of [-.68,.68]){
   const wheel=B.MeshBuilder.CreateTorus("bike-wheel",{diameter:.78,thickness:.09,tessellation:12},scene);wheel.position.set(0,-.45,z);wheel.rotation.y=Math.PI/2;wheel.material=rubber;wheel.parent=visual;
  }
  trafficBox(scene,visual,"bike-tank",[.58,.48,.78],[0,.25,-.05],frame);
  trafficBox(scene,visual,"bike-seat",[.48,.16,.72],[0,.48,-.48],dark);
  trafficBox(scene,visual,"bike-headlamp",[.35,.32,.12],[0,.12,.95],glass);
 }else if(isAuto){
  const green=makeTrafficMaterial(scene,"auto-green","#18744b"),yellow=makeTrafficMaterial(scene,"auto-yellow","#e6c52e");
  trafficBox(scene,visual,"auto-lower-body",[1.48,.78,2.55],[0,-.18,0],green);
  trafficBox(scene,visual,"auto-roof",[1.48,.12,2.15],[0,.88,-.05],yellow);
  trafficBox(scene,visual,"auto-front-screen",[1.18,.62,.06],[0,.42,1.27],glass);
  trafficBox(scene,visual,"auto-rear-panel",[1.25,.58,.07],[0,.38,-1.28],green);
  for(const side of [-1,1]){
   trafficBox(scene,visual,"auto-side-canopy",[.07,.68,1.55],[side*.73,.43,-.12],green);
   trafficBox(scene,visual,"auto-side-opening",[.075,.48,1.12],[side*.78,.36,-.08],dark);
  }
  trafficBox(scene,visual,"auto-front-bumper",[1.5,.14,.16],[0,-.53,1.38],dark);
  trafficBox(scene,visual,"auto-headlamp-left",[.2,.18,.08],[-.48,-.2,1.34],makeTrafficMaterial(scene,"auto-lamp-left","#fff0bd",true));
  trafficBox(scene,visual,"auto-headlamp-right",[.2,.18,.08],[.48,-.2,1.34],makeTrafficMaterial(scene,"auto-lamp-right","#fff0bd",true));
  for(const x of [-.82,.82])for(const z of [-.82,.9]){
   const wheel=B.MeshBuilder.CreateCylinder("auto-wheel",{diameter:.55,height:.18,tessellation:10},scene);
   wheel.rotation.z=Math.PI/2;wheel.position.set(x,-.65,z);wheel.material=rubber;wheel.parent=visual;
  }
 }else{
  const paint=makeTrafficMaterial(scene,kind+"-paint",kind==="taxi"?"#d7b331":kind==="van"?"#e8e2d5":"#416d91");
  trafficBox(scene,visual,"taxi-body",[1.88,.88,4.35],[0,-.05,0],paint);
  trafficBox(scene,visual,"taxi-cabin",[1.62,.82,2.2],[0,.72,-.15],paint);
  trafficBox(scene,visual,"taxi-windshield",[1.48,.58,.06],[0,.78,.98],glass);
  trafficBox(scene,visual,"taxi-rear-glass",[1.48,.55,.06],[0,.78,-1.28],glass);
  for(const side of [-1,1])for(const z of [-.72,.55]){
   trafficBox(scene,visual,"taxi-side-window",[.06,.52,1.0],[side*.83,.78,z],glass);
  }
  for(const x of [-.95,.95])for(const z of [-1.45,1.45]){
   const wheel=B.MeshBuilder.CreateCylinder("taxi-wheel",{diameter:.68,height:.22,tessellation:12},scene);wheel.rotation.z=Math.PI/2;wheel.position.set(x,-.48,z);wheel.material=rubber;wheel.parent=visual;
  }
 }
 return{kind,mesh:chassis,visual,body:aggregate.body,wheels:[],speed:0,maxSpeed:isBus?23:isBike?28:42,accel:isBus?5.5:isBike?8:10.5,wheelBase:isBus?5.8:isBike?1.25:2.75,maxSteer:isBus?.32:isBike?.55:.48,steer:0,entered:false};
}

export async function loadTraffic(scene,quality="medium"){
 // Spread Kerala traffic over both east-west and north-south roads.
 // These are procedural vehicles because the repository currently contains no
 // separate KSRTC/taxi/bike GLBs; the Grand Vitara remains the player's vehicle.
 const defs=[
  {kind:"ksrtc",axis:"x",position:new B.Vector3(-310,1.45,-1.7),direction:1,speed:10},
  {kind:"taxi",axis:"x",position:new B.Vector3(285,.9,161.7),direction:-1,speed:14},
  {kind:"bike",axis:"x",position:new B.Vector3(-280,.675,-158.3),direction:1,speed:12},
  {kind:"auto",axis:"x",position:new B.Vector3(210,1,1.7),direction:-1,speed:9},
  {kind:"car",axis:"x",position:new B.Vector3(-105,.9,158.3),direction:1,speed:13},
  {kind:"bike",axis:"x",position:new B.Vector3(35,.675,-161.7),direction:-1,speed:10},
  {kind:"auto",axis:"x",position:new B.Vector3(265,1,-158.3),direction:-1,speed:9},
  {kind:"ksrtc",axis:"z",position:new B.Vector3(-1.7,1.45,-310),direction:1,speed:9},
  {kind:"taxi",axis:"z",position:new B.Vector3(161.7,.9,285),direction:-1,speed:13},
  {kind:"bike",axis:"z",position:new B.Vector3(-158.3,.675,-275),direction:1,speed:11},
  {kind:"auto",axis:"z",position:new B.Vector3(1.7,1,125),direction:-1,speed:9},
  {kind:"car",axis:"z",position:new B.Vector3(158.3,.9,-115),direction:1,speed:14},
  {kind:"bike",axis:"z",position:new B.Vector3(-161.7,.675,40),direction:-1,speed:10},
  {kind:"taxi",axis:"z",position:new B.Vector3(-1.7,.9,235),direction:-1,speed:12}
 ];
 const limit=quality==="low"?4:quality==="high"?14:9,loaded=[];
 for(const item of defs.slice(0,limit)){
  try{
   // Only spawn a traffic vehicle when its actual GLB exists and loads.
   // Never replace a missing model with procedural boxes.
   const vehicle=await loadVehicle(scene,item.kind,item.position);
   const yaw=item.axis==="x"?(item.direction>0?Math.PI/2:-Math.PI/2):(item.direction>0?0:Math.PI);
   vehicle.mesh.rotationQuaternion=B.Quaternion.FromEulerAngles(0,yaw,0);
   loaded.push({...item,vehicle,min:-320,max:320});
  }catch(error){
   console.warn("[Kerala Open World] Skipping "+item.kind+" traffic: real GLB unavailable or failed to load.",error.message);
  }
 }
 console.info("[Kerala Open World] real GLB traffic vehicles loaded:",loaded.length);
 return loaded;
}
export function updateTraffic(traffic){
 for(const item of traffic){
  const v=item.vehicle,coordinate=item.axis==="x"?v.mesh.position.x:v.mesh.position.z;
  if(coordinate>item.max||coordinate<item.min){
   item.direction*=-1;
   const yaw=item.axis==="x"?(item.direction>0?Math.PI/2:-Math.PI/2):(item.direction>0?0:Math.PI);
   v.mesh.rotationQuaternion=B.Quaternion.FromEulerAngles(0,yaw,0);
  }
  const vel=v.body.getLinearVelocity();v.body.setAngularVelocity(B.Vector3.Zero());
  v.body.setLinearVelocity(item.axis==="x"
   ?new B.Vector3(item.direction*item.speed,vel.y,0)
   :new B.Vector3(0,vel.y,item.direction*item.speed));
  v.speed=item.speed;
 }
}
