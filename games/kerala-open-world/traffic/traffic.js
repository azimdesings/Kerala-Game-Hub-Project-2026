import { loadVehicle } from "../vehicles/vehicle.js";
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
export async function loadTraffic(scene,quality="medium"){
 const defs=[
  {kind:"ksrtc",position:new B.Vector3(-310,1.45,0),direction:1,speed:11,min:-320,max:320},
  {kind:"taxi",position:new B.Vector3(285,.75,160),direction:-1,speed:15,min:-320,max:320},
  {kind:"bike",position:new B.Vector3(-280,.675,-160),direction:1,speed:12,min:-320,max:320}
 ],loaded=[];
 for(const item of (quality==="low"?defs.slice(0,1):defs)){
  try{const vehicle=await loadVehicle(scene,item.kind,item.position);const yaw=item.direction>0?Math.PI/2:-Math.PI/2;vehicle.mesh.rotationQuaternion=B.Quaternion.FromEulerAngles(0,yaw,0);loaded.push({...item,vehicle});}
  catch(error){console.info("Traffic asset not installed:",item.kind,error.message);}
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
