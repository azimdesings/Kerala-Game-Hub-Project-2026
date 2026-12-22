import { CONFIG } from "../core/config.js?v=bsk-vehicle-traffic-pass-20261222";
const B=window.BABYLON;
export async function loadVehicle(scene,kind="grandVitara",position=new B.Vector3(4,1.25,12)){
 const file=CONFIG.vehicleAssets[kind];if(!file)throw new Error("Unknown vehicle type: "+kind);
 const url=CONFIG.assetRoot+file,isBus=kind==="ksrtc",isBike=kind==="bike";
 const isAuto=kind==="auto";
 const dims={width:isBus?2.55:(isBike ? 0.9:isAuto?1.55:2.58),height:isBus?2.75:(isBike?1.2:isAuto?1.9:1.92),depth:isBus?10.8:(isBike?2.1:isAuto?2.8:6.45)};
 const collider=B.MeshBuilder.CreateBox("vehicle-physics-chassis",dims,scene);collider.position.copyFrom(position);collider.position.y=dims.height/2+0.075;collider.isVisible=false;
 const aggregate=new B.PhysicsAggregate(collider,B.PhysicsShapeType.BOX,{mass:isBus?9200:isBike?190:1480,friction:.85,restitution:.02},scene);
 aggregate.body.setLinearDamping(.12);aggregate.body.setAngularDamping(.08);
 try{
  const result=await B.SceneLoader.ImportMeshAsync("",CONFIG.assetRoot,file,scene);
  const modelRoot=result.meshes.find(m=>!m.parent)||result.meshes[0];if(!modelRoot)throw new Error("The GLB contains no model root.");
  modelRoot.parent=collider;modelRoot.isPickable=false;modelRoot.computeWorldMatrix(true);
  const modelMeshes=[modelRoot,...modelRoot.getChildMeshes(false)];
  const origin=collider.getAbsolutePosition();
  const min=new B.Vector3(Infinity,Infinity,Infinity),max=new B.Vector3(-Infinity,-Infinity,-Infinity);
  for(const m of modelMeshes){
   const groundPlane=/^plane(?:_|$)/i.test(m.name)||/^plane$/i.test(m.parent?.name||"");
   if(groundPlane){m.setEnabled(false);continue;}
   m.isPickable=false;m.receiveShadows=true;m.computeWorldMatrix(true);
   if(typeof m.getTotalVertices!=="function"||m.getTotalVertices()===0)continue;
   const bb=m.getBoundingInfo().boundingBox,lo=bb.minimumWorld,hi=bb.maximumWorld;
   min.x=Math.min(min.x,lo.x);min.y=Math.min(min.y,lo.y);min.z=Math.min(min.z,lo.z);
   max.x=Math.max(max.x,hi.x);max.y=Math.max(max.y,hi.y);max.z=Math.max(max.z,hi.z);
  }
  if(!Number.isFinite(min.x))throw new Error("Grand Vitara model has no visible body meshes.");
  const dimensions3=max.subtract(min);
  const minLocal=min.subtract(origin);
  const centerLocal=min.add(max).scale(0.5).subtract(origin);
  // Fit supplied bus and auto models to realistic road-vehicle proportions on each axis.
  // Other vehicles keep their existing uniform scale to preserve their original shape.
  const axisFit=(isBus||isAuto)
   ? {x:dims.width/Math.max(dimensions3.x,.1),y:dims.height/Math.max(dimensions3.y,.1),z:dims.depth/Math.max(dimensions3.z,.1)}
   : (()=>{const longest=Math.max(dimensions3.x,dimensions3.z,.1),s=(isBike?2.1:6.45)/longest;return{x:s,y:s,z:s};})();
  modelRoot.scaling.set(axisFit.x,axisFit.y,axisFit.z);
  const halfHeight=dims.height/2;
  modelRoot.position.x=-centerLocal.x*axisFit.x;
  modelRoot.position.z=-centerLocal.z*axisFit.z;
  modelRoot.position.y=-halfHeight-minLocal.y*axisFit.y;
  modelRoot.computeWorldMatrix(true);
  const wheelNodes=result.transformNodes.filter(n=>/^wheel(?:\.\d+)?$/i.test(n.name));
  const wheelData=wheelNodes.map(node=>{
   // The supplied GLB has wheel geometry offset from identity transform nodes.
   // Move each wheel node to the real geometry centre and counter-offset its child meshes,
   // preserving the visible model while creating a true axle pivot.
   const children=node.getChildMeshes(false).filter(m=>m.parent===node);
   if(!children.length)return null;
   let lo=new B.Vector3(Infinity,Infinity,Infinity),hi=new B.Vector3(-Infinity,-Infinity,-Infinity);
   for(const m of children){
    m.computeWorldMatrix(true);
    const bb=m.getBoundingInfo().boundingBox;
    lo=B.Vector3.Minimize(lo,bb.minimumWorld);hi=B.Vector3.Maximize(hi,bb.maximumWorld);
   }
   const centerWorld=lo.add(hi).scale(.5);
   node.parent?.computeWorldMatrix(true);
   const parentWorld=node.parent?.getWorldMatrix()||B.Matrix.Identity();
   const centerLocal=B.Vector3.TransformCoordinates(centerWorld,B.Matrix.Invert(parentWorld));
   const delta=centerLocal.subtract(node.position);
   node.position.addInPlace(delta);
   for(const m of children)m.position.subtractInPlace(delta);
   node.computeWorldMatrix(true);
   const p=node.getAbsolutePosition();
   const base=node.rotationQuaternion?node.rotationQuaternion.clone():B.Quaternion.FromEulerVector(node.rotation);
   return{node,base,front:/^(?:wheel|wheel\.002)$/i.test(node.name),side:p.x-collider.getAbsolutePosition().x};
  }).filter(Boolean);
  if(kind==="grandVitara"||kind==="taxi"){
   // The GLB's nose points to -Z; turn it to face the driving direction (+Z).
   const pivot=new B.TransformNode("vehicle-heading",scene);pivot.parent=collider;pivot.rotation.y=Math.PI;modelRoot.parent=pivot;
   for(const item of wheelData)item.side=-item.side;
  }
  return{kind,mesh:collider,visual:modelRoot,body:aggregate.body,wheels:wheelData,speed:0,maxSpeed:isBus?23:isBike?28:42,accel:isBus?5.5:isBike?8:10.5,wheelBase:isBus?5.8:isBike?1.25:2.75,maxSteer:isBus?.32:isBike?.55:.48,steer:0,entered:false};
 }catch(error){aggregate.dispose();collider.dispose();throw new Error("Could not load "+kind+" GLB at "+url+". "+(error?.message||error));}
}
export function driveVehicle(vehicle,input,dt){
 const forwardCommand=!!input.forward;
 const reverseCommand=!!input.reverse;
 if(forwardCommand&&!reverseCommand){
  vehicle.speed+=vehicle.accel*dt;
 }else if(reverseCommand&&!forwardCommand){
  if(vehicle.speed>0.35)vehicle.speed=Math.max(0,vehicle.speed-vehicle.accel*2.8*dt);
  else vehicle.speed-=vehicle.accel*.72*dt;
 }
 vehicle.speed*=Math.exp(-(input.brake?7.5:0.8)*dt);
 if(input.handbrake)vehicle.speed*=Math.exp(-5.5*dt);
 vehicle.speed=B.Scalar.Clamp(vehicle.speed,-vehicle.maxSpeed*.28,vehicle.maxSpeed);
 // The steering wheel's horizontal direction controls both the front wheels and vehicle yaw.
 const rawSteering=Number.isFinite(input.axisX)?input.axisX:((input.right?1:0)-(input.left?1:0));
 const steering=Math.abs(rawSteering)<.025?0:B.Scalar.Clamp(rawSteering,-1,1);
 vehicle.steer=steering;
 // Bicycle-model steering: wheel angle determines turn radius; road speed determines yaw rate.
 // This keeps small wheel movements as small arcs instead of fixed-angle snaps.
 const steerAngle=steering*vehicle.maxSteer;
 const yawRate=Math.abs(vehicle.speed)<.15?0:(vehicle.speed/vehicle.wheelBase)*Math.tan(steerAngle);
 vehicle.body.setAngularVelocity(new B.Vector3(0,yawRate,0));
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
 vehicle.spin=((vehicle.spin||0)-vehicle.speed*dt/.42)%(Math.PI*2);
 const spin=vehicle.spin,steer=vehicle.steer||0,max=vehicle.maxSteer||.48;
 for(const item of vehicle.wheels){
  const angle=item.front?steer*max:0;
  const sideFactor=item.side>=0?1:-1;
  const ackermann=item.front&&Math.abs(steer)>.001
   ?Math.atan((vehicle.wheelBase||2.75)/((vehicle.wheelBase||2.75)/Math.tan(Math.abs(angle))+(steer*sideFactor>0?-.8:.8)))
   :angle;
  const roll=B.Quaternion.RotationAxis(B.Axis.X,spin);
  // The GLB mirrors the left pivots. Apply roll in chassis space so every wheel uses the same verified X axle.
  const rollingRotation=roll.multiply(item.base);
  if(item.front&&Math.abs(steer)>.001){
   // wheel_rf_dummy is rotated 90 degrees around X in the GLB: local Z is the upright steering axis.
   const steeringRotation=B.Quaternion.RotationAxis(B.Axis.Z,(vehicle.kind==="grandVitara"?-1:1)*Math.sign(angle)*Math.abs(ackermann));
   // Steering uses the vehicle upright axis; roll is applied in chassis space so imported pivot rotation cannot tilt the axle.
   item.node.rotationQuaternion=steeringRotation.multiply(rollingRotation);
  }else{
   // Rear wheels only roll. Never apply steering yaw to the rear axle.
   item.node.rotationQuaternion=rollingRotation;
  }
 }
}
