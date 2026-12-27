// Original reusable vehicle geometry. Local front +Z; meters.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {makeRider} from './vega-rider.mjs';
const M=(color,roughness=.6,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
function part(parent,g,m,x=0,y=0,z=0){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
function tube(parent,a,b,r,m,r2=r){const p=new T.Vector3(...a),q=new T.Vector3(...b),d=q.clone().sub(p),o=part(parent,new T.CylinderGeometry(r2,r,d.length(),12),m);o.position.copy(p.add(q).multiplyScalar(.5));o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return o}
function ell(parent,x,y,z,sx,sy,sz,m){let o=part(parent,new T.SphereGeometry(1,20,12),m,x,y,z);o.scale.set(sx,sy,sz);return o}
function fairing(parent,outline,width,m,x=0){const s=new T.Shape(outline.map(([z,y])=>new T.Vector2(z,y)));const g=new T.ExtrudeGeometry(s,{depth:width,bevelEnabled:true,bevelSegments:3,steps:1,bevelSize:.025,bevelThickness:.023,curveSegments:10});g.translate(0,0,-width/2);g.rotateY(-Math.PI/2);return part(parent,g,m,x)}
export function licensePlate(parent,z=-2.27,y=.48,label='R 12 AL',width=.43){
 const c=document.createElement('canvas');c.width=512;c.height=144;let x=c.getContext('2d');x.fillStyle='#131719';x.fillRect(0,0,512,144);x.strokeStyle='#d4d8d6';x.lineWidth=7;x.strokeRect(10,10,492,124);x.font='bold 91px Arial,sans-serif';x.fillStyle='#f5f5eb';x.textAlign='center';x.textBaseline='middle';x.fillText(label,256,75);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;
 const rear=part(parent,new T.PlaneGeometry(width,width*144/512),new T.MeshStandardMaterial({map:t,roughness:.5,metalness:.1}),0,y,z);rear.rotation.y=Math.PI;return rear
}
export const VEHICLE_PROFILES={car:{mass:1450,wheelbase:2.895,maxSpeed:120,driveForce:4350,dragArea:.70},vega:{mass:185,wheelbase:1.20,maxSpeed:90,driveForce:850,dragArea:.55}};
export function makeVega(color=0xe6470e){
 const root=new T.Group(),body=new T.Group();root.add(body);root.name='Vega 2006 · original underbone study';
 const paint=new T.MeshPhysicalMaterial({color,metalness:.35,roughness:.27,clearcoat:.85,clearcoatRoughness:.21}),dark=M(0x151b20,.85),rubber=M(0x17191a,.96),steel=M(0xbfc5c7,.38,.85),alu=M(0x7b8589,.44,.65),matte=M(0x353b3d,.7),red=new T.MeshStandardMaterial({color:0x941a1c,roughness:.25,emissive:0x9e1718,emissiveIntensity:.8}),amber=M(0xff9c31,.22),glass=new T.MeshPhysicalMaterial({color:0xdfe7e9,metalness:.25,roughness:.1,clearcoat:1}),seat=M(0x151b1c,.92);
 const radius=.285;
 const alloy=M(0x363e43,.32,.85),polished=M(0xadb9be,.27,.85);
 function wheel(z){const pivot=new T.Group();pivot.position.set(0,radius,z);body.add(pivot);const spin=new T.Group();pivot.add(spin);
  const tire=part(spin,new T.TorusGeometry(.245,.047,14,48),rubber);tire.rotation.y=Math.PI/2;
  for(const side of [-1,1]){const rim=part(spin,new T.TorusGeometry(.216,.017,10,48),polished,side*.032);rim.rotation.y=Math.PI/2}
  const barrel=part(spin,new T.CylinderGeometry(.219,.219,.067,48,1,true),alloy);barrel.rotation.z=Math.PI/2;
  const hub=part(spin,new T.CylinderGeometry(.063,.063,.10,24),alloy);hub.rotation.z=Math.PI/2;
  // Five cast alloy racing spokes, swept profile and bevelled edges.
  const shape=new T.Shape();shape.moveTo(.04,-.027);shape.lineTo(.105,-.037);shape.lineTo(.211,-.007);shape.lineTo(.216,.030);shape.lineTo(.105,.017);shape.lineTo(.04,.026);shape.closePath();
  for(let i=0;i<5;i++){const g=new T.ExtrudeGeometry(shape,{depth:.047,bevelEnabled:true,bevelThickness:.006,bevelSize:.006,bevelSegments:2});g.translate(0,0,-.0235);g.rotateY(Math.PI/2);const spoke=part(spin,g,alloy);spoke.rotation.x=i*Math.PI*2/5}
  const disk=part(spin,new T.RingGeometry(.08,.138,32),polished,.065);disk.rotation.y=Math.PI/2;disk.material=polished.clone();disk.material.side=T.DoubleSide;
  const caliper=part(pivot,new T.BoxGeometry(.049,.077,.074),M(0x672a1d,.42,.6),.078,.075,-.098);
  return {pivot,spin}
 }
 const rear=wheel(-.60),front=wheel(.60);
 for(let x of [-.085,.085]){tube(body,[x,.29,-.60],[x,.48,-.08],.023,matte);tube(body,[x,.29,-.60],[x,.72,-.36],.022,steel);tube(body,[x,.34,-.56],[x,.58,-.42],.038,dark);tube(front.pivot,[x,.02,0],[x,.65,-.09],.023,steel);tube(front.pivot,[x,.1,-.015],[x,.36,-.06],.034,matte)}
 // Front mudguard and fork-mounted steering assembly.
 const fender=part(front.pivot,new T.SphereGeometry(.305,28,12,0,Math.PI*2,0,Math.PI*.35),paint,0,0,.015);fender.scale.set(.38,1,1.02);
 tube(body,[0,.42,-.30],[0,.55,.30],.049,matte);tube(body,[0,.55,.30],[0,.97,.48],.047,matte);
 ell(body,0,.57,-.36,.18,.13,.42,paint);ell(body,0,.76,-.30,.181,.071,.46,seat);
 // Raised rear grab rail and contrasting black under-seat trim from supplied references.
 for(let x of [-.13,.13])tube(body,[x,.74,-.54],[x,.81,-.78],.018,dark);tube(body,[-.13,.81,-.78],[.13,.81,-.78],.018,dark);
 // Side fairings, step-through spine, engine, side panels.
 fairing(body,[[-.73,.57],[-.69,.75],[-.34,.76],[-.11,.60],[-.27,.49],[-.59,.48]],.095,paint,.095);
 fairing(body,[[-.73,.57],[-.69,.75],[-.34,.76],[-.11,.60],[-.27,.49],[-.59,.48]],.095,paint,-.095);
 // Original painted chevrons, inspired by the orange/black reference photos.
 for(let side of [-1,1]){fairing(body,[[-.72,.61],[-.45,.68],[-.19,.61],[-.46,.58]],.006,dark,side*.145);fairing(body,[[-.68,.63],[-.42,.675],[-.26,.635],[-.45,.62]],.005,M(0xf2d8c2,.42),side*.152);fairing(body,[[-.60,.616],[-.45,.641],[-.31,.624],[-.47,.604]],.005,M(0x497c83,.43),side*.158);}
 fairing(body,[[.05,.38],[.46,.42],[.51,.84],[.34,.92],[.21,.70],[.03,.57]],.27,paint);fairing(body,[[.15,.51],[.43,.53],[.42,.85],[.30,.86],[.22,.68]],.095,dark,.13);fairing(body,[[.15,.51],[.43,.53],[.42,.85],[.30,.86],[.22,.68]],.095,dark,-.13);
 ell(body,0,.50,.02,.14,.13,.20,alu);
 for(let i=0;i<7;i++)part(body,new T.BoxGeometry(.245,.011,.14),steel,0,.41+i*.022,.10);
 ell(body,.13,.42,-.12,.036,.10,.13,alu);ell(body,-.13,.42,-.12,.036,.10,.13,alu);
 for(let x of [-.24,.24])tube(body,[Math.sign(x)*.105,.40,-.02],[x,.40,-.02],.024,rubber);
 tube(body,[.12,.38,.08],[.19,.27,-.31],.025,steel);tube(body,[.19,.27,-.27],[.19,.29,-.79],.057,steel);tube(body,[.19,.29,-.79],[.19,.29,-.83],.04,dark);
 const steering=new T.Group(),grips=[];front.pivot.add(steering);steering.position.set(0,.67,-.09);
 ell(steering,0,.017,.045,.165,.116,.14,dark);ell(steering,0,.007,.145,.128,.074,.03,glass);
 for(let x of [-.15,.15]){ell(steering,x,-.04,.094,.045,.035,.037,amber);tube(steering,[0,.048,0],[x*1.9,.05,-.065],.019,steel);tube(steering,[x*1.65,.05,-.065],[x*2.05,.05,-.08],.029,rubber);tube(steering,[x*1.4,.05,-.05],[x*1.8,.23,-.07],.008,steel);ell(steering,x*1.8,.23,-.07,.073,.042,.013,matte);const grip=new T.Object3D();grip.position.set(x*1.85,.05,-.073);steering.add(grip);grips.push(grip)}
 ell(body,0,.67,-.775,.13,.055,.043,red);for(let x of [-.16,.16])ell(body,x,.635,-.75,.044,.032,.034,amber);
 part(body,new T.BoxGeometry(.13,.29,.04),dark,0,.48,-.79);
 const rider=makeRider(body,grips);rider.animate({steer:0,a:0});
 return {root,body,rider,frontPivot:front.pivot,frontWheel:front.spin,rearWheel:rear.spin,brakeMaterial:red,animate(s){front.pivot.rotation.y=-s.steer;front.spin.rotation.x=rear.spin.rotation.x=s.traveled/radius;body.rotation.z=Math.max(-.31,Math.min(.31,-s.latAccel/9.81*.8));rider.animate(s);red.emissiveIntensity=s.brake||s.brakePedal>.15?3:.8}};
}

// "125ZR" by Shazwan Jafri, CC BY 4.0 (https://skfb.ly/pMAUN).
// Offline derivative: mesh/material batches and calibrated axle pivots.
export async function make125ZR(url){
 let model;
 try{model=(await new GLTFLoader().loadAsync(url)).scene}
 catch(error){console.warn('125ZR unavailable; local procedural fallback',error);const fallback=makeVega();fallback.root.userData.fallback=true;return fallback}
 const root=new T.Group(),body=new T.Group();root.name='Yamaha 125ZR · Shazwan Jafri';root.add(body);body.add(model);
 const frontPivot=new T.Group(),frontWheel=new T.Group(),rearWheel=new T.Group();
 frontPivot.name='125ZR front steering pivot';frontPivot.position.set(0,.266213,.603747);body.add(frontPivot);frontPivot.add(frontWheel);
 frontWheel.name='125ZR front wheel';rearWheel.name='125ZR rear wheel';rearWheel.position.set(0,.282105,-.596694);body.add(rearWheel);
 root.updateMatrixWorld(true);
 const meshes=[];model.traverse(o=>{if(o.isMesh)meshes.push(o)});
 let steeringParts=0,frontParts=0,rearParts=0;const lamps=[];
 for(const o of meshes){
  o.castShadow=true;o.receiveShadow=true;
  if(o.name.startsWith('frontWheel__')){frontWheel.attach(o);frontParts++}
  else if(o.name.startsWith('rearWheel__')){rearWheel.attach(o);rearParts++}
  else if(o.name.startsWith('steering__')){frontPivot.attach(o);steeringParts++}
  else body.attach(o);
  for(const m of Array.isArray(o.material)?o.material:[o.material])if(m?.name==='Material.007'){
   m.emissive=new T.Color(0x7b0810);m.emissiveIntensity=.7;lamps.push(m)
  }
 }
 model.removeFromParent();
 if(!frontParts||!rearParts||!steeringParts)throw Error('125ZR asset pivot groups are incomplete');
 const grips=[-.238411,.238411].map(x=>{const g=new T.Object3D();g.position.set(x,.873848-.266213,.319252-.603747);frontPivot.add(g);return g});
 const rider=makeRider(body,grips);
 root.userData.asset='125zr-pilar.glb';root.userData.partCounts={frontParts,rearParts,steeringParts};
 const axis=new T.Vector3(0,1,-.36).normalize();
 return {root,body,rider,frontPivot,frontWheel,rearWheel,animate(s){
  frontPivot.quaternion.setFromAxisAngle(axis,-s.steer);
  frontWheel.rotation.x=s.traveled/.2662;rearWheel.rotation.x=s.traveled/.2821;
  body.rotation.z=Math.max(-.31,Math.min(.31,-s.latAccel/9.81*.8));rider.animate(s);
  for(const m of lamps)m.emissiveIntensity=s.brake||s.brakePedal>.15?2.4:.7;
 }};
}
