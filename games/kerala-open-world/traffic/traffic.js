import { loadVehicle } from "../vehicles/vehicle.js?v=kerala-style-20261222";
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
 const isBus=kind==="ksrtc",isBike=kind==="bike";
 const width=isBus?2.55:isBike?.9:1.9,height=isBus?2.75:isBike?1.2:1.65,depth=isBus?10.8:isBike?2.1:4.5;
 const chassis=B.MeshBuilder.CreateBox("fallback-"+kind+"-chassis",{width,height,depth},scene);
 chassis.position.copyFrom(position);chassis.position.y=height/2+.075;chassis.isVisible=false;
 const aggregate=new B.PhysicsAggregate(chassis,B.PhysicsShapeType.BOX,{mass:isBus?9200:isBike?190:1250,friction:.85,restitution:.02},scene);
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
 }else{
  const paint=makeTrafficMaterial(scene,"taxi-yellow","#d7b331");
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
 const defs=[
  {kind:"ksrtc",position:new B.Vector3(-310,1.45,0),direction:1,speed:11,min:-320,max:320},
  {kind:"taxi",position:new B.Vector3(285,.75,160),direction:-1,speed:15,min:-320,max:320},
  {kind:"bike",position:new B.Vector3(-280,.675,-160),direction:1,speed:12,min:-320,max:320}
 ],loaded=[];
 for(const item of (quality==="low"?defs.slice(0,1):defs)){
  let vehicle;
  try{vehicle=await loadVehicle(scene,item.kind,item.position);}
  catch(error){console.warn("Traffic GLB unavailable; creating detailed procedural "+item.kind+" fallback.",error.message);vehicle=createFallbackTrafficVehicle(scene,item.kind,item.position);}
  const yaw=item.direction>0?Math.PI/2:-Math.PI/2;vehicle.mesh.rotationQuaternion=B.Quaternion.FromEulerAngles(0,yaw,0);loaded.push({...item,vehicle});
 }
 return loaded;
}
export function updateTraffic(traffic){
 for(const item of traffic){
  const v=item.vehicle,x=v.mesh.position.x;
  if(x>item.max||x<item.min){item.direction*=-1;v.mesh.rotationQuaternion=B.Quaternion.FromEulerAngles(0,item.direction*Math.PI/2,0);}
  const vel=v.body.getLinearVelocity();v.body.setAngularVelocity(B.Vector3.Zero());
  v.body.setLinearVelocity(new B.Vector3(item.direction*item.speed,vel.y,0));v.speed=item.speed;
 }
}
