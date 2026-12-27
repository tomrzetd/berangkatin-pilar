import assert from 'node:assert/strict';
import {createVehicle,clearAssists,enableAutonomy,stepVehicle,wheelAngles,stoppingDistance,safeCurveSpeed,obstacleDistance,predictTrajectory} from './vehicle-core.mjs';
const MU={dry:.8,wet:.45,slip:.25},dt=1/120;
const roadX=d=>34*(1-Math.cos((d-32)/55))+55*Math.sin(d/260)+12*Math.sin((d-80)/112);
const roadY=d=>48+.012*d+4.2*Math.sin(d/190)+1.4*Math.sin(d/75);
const dx=d=>(roadX(d+.2)-roadX(d-.2))/.4;
const arc=[0];for(let i=1;i<=1760;i++)arc.push(arc.at(-1)+Math.hypot(roadX(i)-roadX(i-1),roadY(i)-roadY(i-1),1));
function routeD(s){let lo=0,hi=arc.length-1;while(hi-lo>1){let mid=(lo+hi)>>1;if(arc[mid]<s)lo=mid;else hi=mid}return lo+(s-arc[lo])/(arc[hi]-arc[lo])}
function curvature(s){const d=routeD(s);return (dx(d+.6)-dx(d-.6))/1.2/Math.pow(1+dx(d)**2,1.5)}
const obstacleS=arc[165],obstacleL=-1.8;
function ctx(s,mu,obstacle=true,keys={}){return {mu,curvature:curvature(s.s),lookCurvature:Math.max(...Array.from({length:7},(_,i)=>Math.abs(curvature(s.s+i*7)))),distanceAt:(pos,l,heading)=>!obstacle?Infinity:obstacleDistance(pos,l,heading,obstacleS,obstacleL,s.profile?.wheelbase===1.2?.50:1.12,s.profile?.wheelbase===1.2?1.05:2.28),obstacleS,obstacleL,roadEnd:arc.at(-1),...keys}}
const report={};function step(s,secs,mu=.8,obstacle=true,keys={}){let ev=[];for(let i=0;i<Math.ceil(secs/dt);i++){let e=stepVehicle(s,ctx(s,mu,obstacle,keys),dt);if(e&&!ev.includes(e))ev.push(e);assert(Number.isFinite(s.s+s.l+s.v+s.heading+s.steer));assert(Math.abs(s.l)<=2.4700001);}return ev}
let s=createVehicle();s.v=12;s.mode='manual';step(s,1,.8,false,{gas:true,right:true});
assert(s.l>-1.8&&s.heading>0&&s.steer>0&&s.latAccel>0&&s.roll>0);assert(s.l<2.47);
const during={l:s.l,heading:s.heading,steer:s.steer,roll:s.roll,frontAngles:wheelAngles(s.steer)};
assert(during.frontAngles[1]>during.frontAngles[0]);step(s,2,.8,false,{gas:true});assert(Math.abs(s.heading)<.10);assert(Math.abs(s.steerInput)<.02);
report.manual={during,release:{l:s.l,heading:s.heading,steer:s.steer}};
s=createVehicle();s.v=12;s.l=0;step(s,.65,.8,false,{left:true});assert(s.heading<0&&s.l<0&&s.steer<0);assert(wheelAngles(s.steer)[0]<wheelAngles(s.steer)[1]);
report.left={l:s.l,heading:s.heading,steer:s.steer};
s=createVehicle();step(s,.55,.8,false,{right:true});assert(s.steer>.1&&s.l===-1.8&&s.heading===0);step(s,1,.8,false);assert(Math.abs(s.steer)<.02);report.stationary='front wheels move, body position stays fixed, return to neutral';
let grip=[];for(const mu of [.8,.45,.25]){s=createVehicle();s.v=23;s.l=0;step(s,.6,mu,false,{right:true});grip.push(Math.abs(s.steer));}assert(grip[0]>grip[1]&&grip[1]>grip[2]);report.grip=grip;
for(const mu of [.8,.45,.25]){
 s=createVehicle();s.mode='cruise';enableAutonomy(s,{speed:55,lane:-1.8,avoid:false});let ev=step(s,45,mu,true);assert(!ev.includes('collision'),'ACC collision '+mu);assert(s.v<.4,'ACC not stopped '+mu+' '+s.v);assert(obstacleS-s.s-2.35>=3.5);report['ACC_'+mu]={v:s.v,gap:obstacleS-s.s-2.35,l:s.l};
}
for(const mu of [.8,.45,.25]){
 s=createVehicle();s.mode='cruise';enableAutonomy(s,{speed:55,lane:-1.8,avoid:true});let ev=step(s,45,mu,true);assert(!ev.includes('collision'),'avoid collided '+mu+' '+JSON.stringify(s));assert(s.s>obstacleS+20,'avoid did not pass '+mu);assert.equal(s.avoidPhase,'done');assert(Math.abs(s.l+1.8)<.25);report['AVOID_'+mu]={s:s.s,l:s.l,v:s.v,phase:s.avoidPhase};
}
s=createVehicle();s.mode='cruise';s.target=50;s.aebEnabled=true;s.s=obstacleS-19;s.v=13.89;const ev=step(s,30,.8,true);assert(!ev.includes('collision'),'AEB collision');assert(s.v<.001&&s.s<obstacleS-2.35);report.AEB={dist:obstacleS-s.s-2.35,v:s.v,controller:s.controller};
const trials=[];for(const speed of [30,40,60,80])for(const mass of [1000,1450,2200]){
 const ds=[];for(const mu of [.8,.45,.25]){let u=createVehicle(mass);u.mode='trial';u.target=speed;let start;for(let k=0;k<30000;k++){stepVehicle(u,ctx(u,mu,false),dt);if(start===undefined&&u.v>=speed/3.6-.15){start=u.traveled;u.brake=true;u.target=0}if(start!==undefined&&u.v<.015){ds.push(u.traveled-start);break}}}
 assert(ds.length===3&&ds[0]<ds[1]&&ds[1]<ds[2],JSON.stringify({speed,mass,ds}));trials.push({speed,mass,distances:ds});
}
report.brakingTrials=trials;console.log(JSON.stringify(report,null,2));console.log('PASS manual steering, return, grip, AEB, ACC, avoidance and 36 braking trials');

// A crossing animal blocks both lanes: even with static avoidance enabled,
// brake safely, remain in the lane and resume only after the simulated crossing clears.
for(const mu of [.8,.45,.25]){
 const v=createVehicle();v.s=32;v.v=12;v.mode='cruise';enableAutonomy(v,{speed:45,lane:-1.8,avoid:true});const animalS=108;let active=true,seenBrake=false;
 for(let i=0;i<2400;i++){const distanceAt=(s,l)=>active?Math.max(0,animalS-s-2.5):Infinity;stepVehicle(v,{mu,curvature:0,lookCurvature:0,distanceAt,wildlifeActive:active,obstacleS:200,obstacleL:-1.8,roadEnd:1000},1/60);if(v.controller.includes('SATWA'))seenBrake=true;assert(v.l<0);if(i===1100){assert(seenBrake);assert(v.v<.25);assert(v.s<animalS-2.5);active=false}}
 assert(v.v>3);assert(!v.collision);
}
console.log('PASS wildlife conservative lane protection and safe resume (3 surfaces)');

// Real conservative footprint sensor, every simulated step checked for contact,
// including activation late, differing lane/heading, wet and slippery roads.
let safetyCases=0,avoids=0;
for(const mu of [.8,.45,.25])for(const speed of [35,60,90])for(const avoid of [false,true])for(const type of ['car','vega']){
 const u=createVehicle(type==='car'?1450:185);
 if(type==='vega')u.profile={wheelbase:1.2,driveForce:850,maxSpeed:90,dragArea:.55};
 u.mode='cruise';u.v=speed/3.6;u.s=obstacleS-92;u.l=-1.8;enableAutonomy(u,{speed,lane:-1.8,avoid,gap:7});
 for(let i=0;i<6000;i++){
  const ev=stepVehicle(u,ctx(u,mu),dt);
  assert.notEqual(ev,'collision');assert(!u.collision);assert(ctx(u,mu).distanceAt(u.s,u.l,u.heading)>0,'contact '+JSON.stringify({type,mu,speed,avoid,u}));
 }
 if(avoid&&u.s>obstacleS+15)avoids++;
 if(!avoid){assert(u.s<obstacleS-2);assert(u.v<.1)}
 safetyCases++;
}
for(const mu of [.8,.45,.25]){
 const u=createVehicle();u.s=obstacleS-10;u.v=22;u.mode='program';enableAutonomy(u,{speed:80,avoid:false});u.aebEnabled=u.accEnabled=false;
 for(let i=0;i<600;i++){assert.notEqual(stepVehicle(u,ctx(u,mu),dt),'collision');assert(ctx(u,mu).distanceAt(u.s,u.l,u.heading)>0);assert(!u.collision)}
 assert(u.v<.01);assert(u.s<obstacleS-3);safetyCases++;
}
const pv=createVehicle();pv.mode='cruise';pv.v=12;pv.s=obstacleS-56;enableAutonomy(pv,{speed:60,avoid:true});const before=JSON.stringify(pv),prediction=predictTrajectory(pv,u=>ctx(u,.8));assert.equal(JSON.stringify(pv),before);assert(prediction.points.length>3&&prediction.points.every(p=>Number.isFinite(p.s+p.l)));assert(prediction.points.some(p=>p.l>0));console.log('PASS '+safetyCases+' footprint safety cases; '+avoids+' successful overtakes; trajectory prediction is side-effect free');
