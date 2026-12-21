import { CONFIG } from "../core/config.js";
const B=window.BABYLON;
export async function loadVehicle(scene,kind="grandVitara",position=new B.Vector3(4,1.25,12)){
 const file=CONFIG.vehicleAssets[kind];if(!file)throw new Error("Unknown vehicle type: "+kind);
 const url=CONFIG.assetRoot+file,isBus=kind==="ksrtc",isBike=kind==="bike";
 const dims={width: isBus ? 2.55 : (isBike ? 0.9 : 1.95), height: isBus ? 2.75 : (isBike ? 1.2 : 1.35), depth: isBus ? 10.8 : (isBike ? 2.1 : 4.55)};
 const collider=B.MeshBuilder.CreateBox("vehicle-physics-chassis",dims,scene);collider.position.copyFrom(position);collider.isVisible=false;
 const aggregate=new B.PhysicsAggregate(collider,B.PhysicsShapeType.BOX,{mass:isBus?9200:isBike?190:1480,friction:.85,restitution:.02},scene);
 aggregate.body.setLinearDamping(.12);aggregate.body.setAngularDamping(.95);
 try{
  const result=await B.SceneLoader.ImportMeshAsync("",CONFIG.assetRoot,file,scene);
  const modelRoot=result.meshes.find(m=>!m.parent)||result.meshes[0];if(!modelRoot)throw new Error("The GLB contains no model root.");
  modelRoot.parent=collider;modelRoot.isPickable=false;modelRoot.computeWorldMatrix(true);
  const modelMeshes=[modelRoot,...modelRoot.getChildMeshes(false)];
  for(const m of modelMeshes){m.isPickable=false;m.receiveShadows=true;}
  const bounds=modelRoot.getHierarchyBoundingVectors(true),dimensions3=bounds.max.subtract(bounds.min);
  const longest=Math.max(dimensions3.x,dimensions3.z,.1),targetLength=isBus?10.7:isBike?2.1:4.6,scale=targetLength/longest;
  const origin = collider.getAbsolutePosition();
  const minLocal = bounds.min.subtract(origin);
  const centerLocal = bounds.min.add(bounds.max).scale(0.5).subtract(origin);
  modelRoot.scaling.scaleInPlace(scale);
  const halfHeight = dims.height / 2;
  modelRoot.position.x -= centerLocal.x * scale;
  modelRoot.position.z -= centerLocal.z * scale;
  modelRoot.position.y = -halfHeight - minLocal.y * scale;
  modelRoot.computeWorldMatrix(true);
  const wheelNodes=[...result.transformNodes,...result.meshes].filter(n=>/wheel|tyre|tire/i.test(n.name)&&n!==modelRoot);
  return{kind,mesh:collider,visual:modelRoot,body:aggregate.body,wheels:wheelNodes,speed:0,maxSpeed:isBus?23:isBike?28:42,accel:isBus?5.5:isBike?8:10.5,turnRate: isBus ? 0.48 : (isBike ? 1.55 : 1.25),entered:false};
 }catch(error){aggregate.dispose();collider.dispose();throw new Error("Could not load "+kind+" GLB at "+url+". "+(error?.message||error));}
}
export function driveVehicle(vehicle,input,dt){
 const forwardInput = (input.forward ? 1 : 0) - (input.reverse ? 1 : 0);
 const brake = input.brake ? 0.72 : 1;
 vehicle.speed+=forwardInput*vehicle.accel*dt;if(!forwardInput)vehicle.speed*=Math.max(0,1-.8*dt);vehicle.speed*=brake;
 if(input.handbrake)vehicle.speed*=Math.max(0,1-4.5*dt);
 vehicle.speed=B.Scalar.Clamp(vehicle.speed,-vehicle.maxSpeed*.28,vehicle.maxSpeed);
 const steering=(input.left?-1:0)+(input.right?1:0),speedFactor=Math.min(1,Math.abs(vehicle.speed)/5);
 vehicle.body.setAngularVelocity(new B.Vector3(0,steering*vehicle.turnRate*speedFactor*Math.sign(vehicle.speed||1),0));
 const yaw=vehicle.mesh.rotationQuaternion?vehicle.mesh.rotationQuaternion.toEulerAngles().y:vehicle.mesh.rotation.y;
 const forward=new B.Vector3(Math.sin(yaw),0,Math.cos(yaw)),current=vehicle.body.getLinearVelocity();
 vehicle.body.setLinearVelocity(new B.Vector3(forward.x*vehicle.speed,current.y,forward.z*vehicle.speed));
}
export function updateVehicleVisual(vehicle,dt){
 if(!vehicle?.wheels?.length)return;
 const spin=-vehicle.speed*dt/.34;
 for(const wheel of vehicle.wheels)wheel.rotate(B.Axis.X,spin,B.Space.LOCAL);
}
