import * as T from 'three';
// Original PILAR reusable low/medium-detail street props, meters, +Z forward.
const M=(color,roughness=.72,metalness=0)=>new T.MeshStandardMaterial({color,roughness,metalness});
const rubber=M(0x15181a,.92),metal=M(0x989b9a,.28,.75),black=M(0x292c2c),chrome=M(0xccccca,.23,.83),skin=M(0xb68565),cloth=M(0x504c44),seat=M(0x262323),light=M(0xd9ddd2,.2),tail=M(0xc8301f,.32);
const boxG=new T.BoxGeometry(1,1,1),sphereG=new T.SphereGeometry(1,12,8),cylG=new T.CylinderGeometry(1,1,1,12),wheelG=new T.TorusGeometry(1,.12,8,28),coneG=new T.ConeGeometry(1,1,12);
function shape(g,mat,x,y,z,scX,scY,scZ){const o=new T.Mesh(g,mat);o.position.set(x,y,z);o.scale.set(scX,scY,scZ);o.castShadow=true;o.receiveShadow=true;return o}
const box=(m,x,y,z,a,b,c)=>shape(boxG,m,x,y,z,a,b,c),sphere=(m,x,y,z,a,b,c)=>shape(sphereG,m,x,y,z,a,b,c);
function rod(mat,a,b,r){let p=new T.Vector3(...a),q=new T.Vector3(...b),d=q.clone().sub(p);let o=shape(cylG,mat,...p.clone().add(q).multiplyScalar(.5).toArray(),r,d.length(),r);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return o}
function wheel(r,w,z){const g=new T.Group();g.position.set(0,r,z);const t=shape(wheelG,rubber,0,0,0,r*.89,r*.89,w);t.rotation.y=Math.PI/2;g.add(t);let rim=shape(wheelG,metal,0,0,0,r*.69,r*.69,w*.55);rim.rotation.y=Math.PI/2;g.add(rim);for(let i=0;i<8;i++){let a=i*Math.PI/4;g.add(rod(metal,[0,0,0],[0,Math.sin(a)*r*.72,Math.cos(a)*r*.72],.012))}return g}
export function pedestrian(color=0x617e75){
 const g=new T.Group(),top=M(color),pants=M(0x41484e),hair=M(0x28201c),shoe=M(0x282829);
 g.add(sphere(top,0,1.24,0,.205,.34,.12),sphere(skin,0,1.67,0,.112,.145,.10),sphere(hair,0,1.72,-.018,.119,.083,.105));
 const legs=[],arms=[];
 for(const side of [-1,1]){const leg=new T.Group();leg.position.set(side*.099,.98,0);leg.add(rod(pants,[0,0,0],[0,-.43,0],.071),rod(pants,[0,-.43,0],[0,-.83,.01],.06),box(shoe,0,-.88,.055,.13,.09,.23));g.add(leg);legs.push(leg);
 const arm=new T.Group();arm.position.set(side*.2,1.42,0);arm.add(rod(top,[0,0,0],[side*.06,-.25,0],.059),rod(skin,[side*.06,-.25,0],[side*.08,-.49,.02],.047),sphere(skin,side*.08,-.51,.02,.045,.061,.045));g.add(arm);arms.push(arm)}
 g.userData.legs=legs;g.userData.arms=arms;return g;
}
export function animateWalk(g,t,speed=1){const p=Math.sin(t*5.5)*.48*Math.min(1,speed);g.userData.legs?.forEach((l,i)=>l.rotation.x=p*(i?1:-1));g.userData.arms?.forEach((l,i)=>l.rotation.x=-p*(i?1:-1)*.7)}
export function twoWheeler(kind='motor',color=0xb53428,withRider=true){
 const g=new T.Group(),m=M(color,.38,.1),motor=kind==='motor',r=motor?.30:.335,z=motor?.72:.62;
 const rear=wheel(r,motor?.12:.043,-z),front=wheel(r,motor?.11:.04,z);g.add(rear,front);
 for(let s of [-1,1]){g.add(rod(metal,[s*.07,r,z],[s*.07,1,z-.17],.022));g.add(rod(black,[s*.04,.54,-.25],[s*.04,r,-z],.023))}
 g.add(rod(m,[0,.55,-z],[0,.64,.24],.035),rod(m,[0,.55,-z],[0,.98,-.12],.032),rod(m,[0,.98,-.12],[0,.64,.24],.032),rod(m,[0,.64,.24],[0,.97,z-.17],.032),rod(metal,[-.26,1.07,z-.17],[.26,1.07,z-.17],.024),box(seat,0,.97,-.2,motor?.34:.18,.07,motor?.52:.28));
 if(motor){g.add(sphere(m,0,.68,-.23,.285,.29,.61),sphere(m,0,.85,.40,.23,.26,.24),sphere(light,0,.92,.54,.15,.095,.06),box(tail,0,.77,-.74,.17,.08,.045),box(black,0,.39,.01,.26,.12,.75),sphere(chrome,.16,.37,-.48,.07,.07,.32))}
 if(withRider){const rider=pedestrian(color===0x707782?0x355365:0x777b6b);rider.position.set(0,.46,-.10);rider.scale.set(.92,.83,.92);
 rider.userData.legs.forEach((l,i)=>{l.rotation.x=-.75;l.rotation.z=(i?1:-1)*.20});rider.userData.arms.forEach((l,i)=>{l.rotation.x=-.95;l.rotation.z=(i?1:-1)*.15});
 if(motor){rider.add(sphere(M(0x383e43,.35),0,1.69,0,.145,.16,.14),sphere(M(0x303b42,.15,.15),0,1.68,.108,.115,.065,.045))}
 g.add(rider);}g.userData.wheels=[rear,front];return g;
}
export function foodCart(){
 const g=new T.Group(),wood=M(0x69442c),frame=M(0x47342b),canvas=M(0x94602a),glass=M(0x7b938f,.22,.05),stainless=M(0x9e9e93,.4,.5),cream=M(0xc0ad81),food=M(0xa77335);
 g.add(box(wood,0,.69,0,1.65,.7,.72),box(cream,0,1.08,0,1.78,.085,.84),box(frame,0,.2,0,1.8,.08,.9));
 for(const x of [-.83,.83])for(const z of [-.35,.35])g.add(rod(frame,[x,.2,z],[x,1.98,z],.027));
 g.add(box(glass,0,1.45,-.36,1.64,.62,.04),box(glass,-.83,1.45,0,.04,.62,.7),box(glass,.83,1.45,0,.04,.62,.7),box(cream,0,1.43,0,1.58,.04,.71));
 for(let i=0;i<7;i++){g.add(sphere(food,-.61+i*.19,1.16,.15,.08,.055,.07),sphere(cream,-.61+i*.19,1.51,-.1,.07,.06,.07))}
 g.add(box(canvas,0,2.03,0,2.08,.09,1.25),box(cream,0,1.81,.60,2.02,.2,.04),shape(cylG,stainless,-.57,1.2,.1,.14,.22,.14));
 for(const x of [-.9,.9]){const w=shape(wheelG,rubber,x,.35,0,.34,.34,.13);w.rotation.y=Math.PI/2;g.add(w);g.add(rod(metal,[x,.35,-.28],[x,.35,.28],.014),rod(metal,[x,.10,0],[x,.60,0],.014))}
 g.add(rod(frame,[.89,.8,-.2],[1.38,.8,-.2],.026),rod(frame,[.89,.8,.2],[1.38,.8,.2],.026));
 return g;
}
