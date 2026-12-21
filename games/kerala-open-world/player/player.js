const B=window.BABYLON;
function mat(scene,name,color){const m=new B.StandardMaterial(name,scene);m.diffuseColor=B.Color3.FromHexString(color);m.roughness=.88;return m;}
export function createPlayer(scene,startPosition,config){
 const collider=B.MeshBuilder.CreateCapsule("player-collider",{height:config.height,radius:config.radius,tessellation:12},scene);
 collider.position.copyFrom(startPosition);collider.isVisible=false;collider.rotationQuaternion=B.Quaternion.Identity();
 const aggregate=new B.PhysicsAggregate(collider,B.PhysicsShapeType.CAPSULE,{mass:75,friction:.15,restitution:0},scene);
 aggregate.body.setLinearDamping(.15);aggregate.body.setAngularDamping(100);aggregate.body.setAngularVelocity(B.Vector3.Zero());aggregate.body.setMassProperties({inertia:new B.Vector3(0,0,0)});
 const visual=new B.TransformNode("player-visual",scene);visual.parent=collider;visual.rotationQuaternion=null;
 const shirt=mat(scene,"player-shirt","#247a68"),pants=mat(scene,"player-trousers","#26364b"),skin=mat(scene,"player-skin","#ad7656"),hair=mat(scene,"player-hair","#211c19"),shoes=mat(scene,"player-shoes","#252525");
 const torso=B.MeshBuilder.CreateCapsule("player-torso",{height:.92,radius:.28,tessellation:8},scene);torso.position.y=.47;torso.material=shirt;torso.parent=visual;
 const head=B.MeshBuilder.CreateSphere("player-head",{diameter:.39,segments:12},scene);head.position.y=1.18;head.material=skin;head.parent=visual;
 const hairCap=B.MeshBuilder.CreateSphere("player-hair",{diameter:.405,segments:10,slice:.48},scene);hairCap.position.y=1.25;hairCap.material=hair;hairCap.parent=visual;
 const limbs=[];
 for(const side of [-1,1]){
  const arm=B.MeshBuilder.CreateCapsule("player-arm",{height:.68,radius:.095,tessellation:7},scene);arm.position.set(side*.34,.46,0);arm.rotation.z=side*-.12;arm.material=shirt;arm.parent=visual;
  const leg=B.MeshBuilder.CreateCapsule("player-leg",{height:.68,radius:.115,tessellation:7},scene);leg.position.set(side*.15,-.39,0);leg.material=pants;leg.parent=visual;
  const shoe=B.MeshBuilder.CreateBox("player-shoe",{width:.24,height:.13,depth:.34},scene);shoe.position.set(side*.15,-.79,.08);shoe.material=shoes;shoe.parent=visual;limbs.push({arm,leg});
 }
 const backpack=B.MeshBuilder.CreateBox("player-backpack",{width:.42,height:.48,depth:.18},scene);backpack.position.set(0,.48,-.25);backpack.material=mat(scene,"backpack","#bb7c2e");backpack.parent=visual;
 return{mesh:collider,body:aggregate.body,visual,limbs,walkingTime:0,grounded:true};
}
export function updatePlayerAnimation(player,dt,moveAmount){
 player.walkingTime+=dt*(moveAmount>.1?10:2);const stride=Math.sin(player.walkingTime)*Math.min(1,moveAmount)*.55;
 for(let i=0;i<player.limbs.length;i++){player.limbs[i].leg.rotation.x=i===0?stride:-stride;player.limbs[i].arm.rotation.x=i===0?-stride*.65:stride*.65;}
}
