import { CONFIG } from "../core/config.js?v=20261221-fix2";
const B=window.BABYLON;
export async function loadVehicle(scene,kind="grandVitara",position=new B.Vector3(4,1.25,12)){
 const file=CONFIG.vehicleAssets[kind];if(!file)throw new Error("Unknown vehicle type: "+kind);
 const url=CONFIG.assetRoot+file,isBus=kind==="ksrtc",isBike=kind==="bike";
 const dims={width: isBus ? 2.55 : (isBike ? 0.9 : 2.55), height: isBus ? 2.75 : (isBike ? 1.2 : 1.85), depth: isBus ? 10.8 : (isBike ? 2.1 : 6.0)};
 const collider=B.MeshBuilder.CreateBox("vehicle-physics-chassis",dims,scene);collider.position.copyFrom(position);collider.position.y=dims.height/2+0.075;collider.isVisible=false;
 const aggregate=new B.PhysicsAggregate(collider,B.PhysicsShapeType.BOX,{mass:isBus?9200:isBike?190:1480,friction:.85,restitution:.02},scene);
 aggregate.body.setLinearDamping(.12);aggregate.body.setAngularDamping(.95);
 try{
  const result=await B.SceneLoader.ImportMeshAsync("",CONFIG.assetRoot,file,scene);
  const modelRoot=result.meshes.find(m=>!m.parent)||result.meshes[0];if(!modelRoot)throw new Error("The GLB contains no model root.");
  modelRoot.parent=collider;modelRoot.isPickable=false;modelRoot.computeWorldMatrix(true);
  const modelMeshes=[modelRoot,...modelRoot.getChildMeshes(false)];
  for(const m of modelMeshes){m.isPickable=false;m.receiveShadows=true;}
  const bounds=modelRoot.getHierarchyBoundingVectors(true),dimensions3=bounds.max.subtract(bounds.min);
  const longest=Math.max(dimensions3.x,dimensions3.z,.1),targetLength=isBus?10.7:isBike?2.1:6.0,scale=targetLength/longest;
  const origin = collider.getAbsolutePosition();
  const minLocal = bounds.min.subtract(origin);
  const centerLocal = bounds.min.add(bounds.max).scale(0.5).subtract(origin);
  modelRoot.scaling.scaleInPlace(scale);
  const halfHeight = dims.height / 2;
  modelRoot.position.x = -centerLocal.x * scale;
  modelRoot.position.z = -centerLocal.z * scale;
  modelRoot.position.y = -halfHeight - minLocal.y * scale;
  modelRoot.computeWorldMatrix(true);
  const wheelNodes=result.transformNodes.filter(n=>/(wheel|tyre|tire)/i.test(n.name)&&!/(steering|spare|arch|well)/i.test(n.name));
  return{kind,mesh:collider,visual:modelRoot,body:aggregate.body,wheels:wheelNodes,speed:0,maxSpeed:isBus?23:isBike?28:42,accel:isBus?5.5:isBike?8:10.5,turnRate: isBus ? 0.48 : (isBike ? 1.55 : 1.25),entered:false};
 }catch(error){aggregate.dispose();collider.dispose();throw new Error("Could not load "+kind+" GLB at "+url+". "+(error?.message||error));}
}
export function driveVehicle(vehicle,input,dt){
 const forwardInput = (input.forward ? 1 : 0) - (input.reverse ? 1 : 0);
 if(input.reverse){if(vehicle.speed>0.35)vehicle.speed=Math.max(0,vehicle.speed-vehicle.accel*2.8*dt);else vehicle.speed-=vehicle.accel*.72*dt;}else if(input.forward){vehicle.speed+=vehicle.accel*dt;}
 vehicle.speed *= Math.exp(-(input.brake ? 7.5 : 0.8) * dt);
 if(input.handbrake) vehicle.speed *= Math.exp(-5.5 * dt);
 vehicle.speed=B.Scalar.Clamp(vehicle.speed,-vehicle.maxSpeed*.28,vehicle.maxSpeed);
 const steering=(input.left?1:0)+(input.right?-1:0),speedFactor=Math.min(1,Math.abs(vehicle.speed)/5);
 vehicle.body.setAngularVelocity(new B.Vector3(0,steering*vehicle.turnRate*speedFactor*Math.sign(vehicle.speed||1),0));
 const yaw=vehicle.mesh.rotationQuaternion?vehicle.mesh.rotationQuaternion.toEulerAngles().y:vehicle.mesh.rotation.y;
 const forward=new B.Vector3(Math.sin(yaw),0,Math.cos(yaw));
 const right=new B.Vector3(forward.z,0,-forward.x);
 const current=vehicle.body.getLinearVelocity();
 const lateral=B.Vector3.Dot(current,right);
 const lateralRetention=Math.exp(-(input.handbrake?0.45:3.8)*dt);
 const targetVelocity=forward.scale(vehicle.speed).add(right.scale(lateral*lateralRetention));
 vehicle.body.setLinearVelocity(new B.Vector3(targetVelocity.x,current.y,targetVelocity.z));
}
export function updateVehicleVisual(vehicle,dt){
 if(!vehicle?.wheels?.length)return;
 const spin=-vehicle.speed*dt/.42;
 for(const wheel of vehicle.wheels)wheel.rotate(B.Axis.X,spin,B.Space.LOCAL);
}
