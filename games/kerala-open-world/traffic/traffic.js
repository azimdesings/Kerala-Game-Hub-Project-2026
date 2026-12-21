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
  const x=(i%2?-1:1)*(35+(i*23)%245),z=-250+(i*61)%500;root.position.set(x,.12,z);
  people.push({root,legs,phase:i*1.7,target:new B.Vector3(x+((i%3)-1)*20,.12,z+((i%4)-1.5)*24),home:new B.Vector3(x,.12,z),pause:(i%5)*.3,name:["Ravi","Meera","Arjun","Anjali","Nikhil","Lakshmi"][i%6]});
 }
 return people;
}
export function updatePedestrians(people,dt){
 for(const p of people){
  p.phase+=dt*5;const d=p.target.subtract(p.root.position);d.y=0;const dist=d.length();
  if(dist<1.4||p.pause>0){p.pause-=dt;if(p.pause<=0){const a=Math.random()*Math.PI*2,r=8+Math.random()*26;p.target=new B.Vector3(p.home.x+Math.cos(a)*r,.12,p.home.z+Math.sin(a)*r);p.pause=1+Math.random()*2.2;}}
  else{d.normalize();p.root.position.addInPlace(d.scale(dt*1.05));p.root.rotation.y=Math.atan2(d.x,d.z);}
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
