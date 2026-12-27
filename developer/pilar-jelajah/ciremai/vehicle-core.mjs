// Original PILAR road-constrained kinematic bicycle model.
// Coordinates: s along road centerline, l positive to the road's right,
// heading positive clockwise relative to the road tangent. SI units.
export const WHEELBASE=2.895, TRACK=1.72, EDGE=2.47, G=9.81;
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const expApproach=(x,y,tau,dt)=>x+(y-x)*(1-Math.exp(-dt/tau));
export function createVehicle(m=1450){
 return {s:32,l:-1.8,v:0,a:0,m,mode:'manual',target:0,lane:-1.8,
  brake:false,elapsed:0,collision:false,traveled:0,heading:0,steer:0,
  steerWanted:0,steerInput:0,programSteer:null,throttle:0,brakePedal:0,
  yawRate:0,latAccel:0,roll:0,pitch:0,accEnabled:false,aebEnabled:false,aebLatched:false,
  curveEnabled:false,avoidEnabled:false,avoidPhase:'idle',gap:7,wildlifeSafety:true,profile:null,
  targetEffective:0,controller:'MANUAL',steerLimited:false,stopDistance:0};
}
export function clearAssists(s){
 Object.assign(s,{accEnabled:false,aebEnabled:false,aebLatched:false,curveEnabled:false,avoidEnabled:false,
  avoidPhase:'idle',wildlifeSafety:true,programSteer:null,controller:'MANUAL',targetEffective:0});
}
export function enableAutonomy(s,{speed=55,lane=-1.8,avoid=false,gap=7}={}){
 Object.assign(s,{target:clamp(speed,0,100),lane,brake:false,accEnabled:true,
  aebEnabled:true,aebLatched:false,curveEnabled:true,avoidEnabled:avoid,avoidPhase:'idle',
  gap:clamp(gap,3,30),programSteer:null});
}
export function stoppingDistance(v,mu){return v*v/(2*Math.max(.1,mu)*G)}
export function safeCurveSpeed(curvature,mu){return Math.sqrt(Math.min(.38,mu*.56)*G/Math.max(.0001,Math.abs(curvature)))*3.6}
export function wheelAngles(delta){
 if(Math.abs(delta)<.00001)return [0,0];
 const r=WHEELBASE/Math.abs(Math.tan(delta)),sign=Math.sign(delta);
 // [local +X, local -X]; positive steering (road right) uses local -X as inner.
 return [sign*Math.atan(WHEELBASE/Math.max(.2,r+sign*TRACK/2)),
         sign*Math.atan(WHEELBASE/Math.max(.2,r-sign*TRACK/2))];
}
export function stepVehicle(s,ctx,dt){
 const wb=s.profile?.wheelbase||WHEELBASE,mu=ctx.mu,v=s.v,manual=s.mode==='manual',trial=s.mode==='trial',k=ctx.curvature;
 const sensed=ctx.distanceAt(s.s,s.l),targetLaneDist=ctx.distanceAt(s.s,s.lane);
 // Static test barricade only. Passing is allowed only if the other lane sensor is clear.
 if(!manual&&!trial&&s.avoidEnabled&&!ctx.wildlifeActive){
  if(s.avoidPhase==='idle'&&s.lane<0&&sensed<Math.max(47,v*4.0)&&ctx.distanceAt(s.s,1.8)>Math.max(38,v*3)){
   s.lane=1.8;s.avoidPhase='passing';
  }
  if(s.avoidPhase==='passing'&&s.s>ctx.obstacleS+17&&ctx.distanceAt(s.s,-1.8)>30){s.lane=-1.8;s.avoidPhase='done';}
 }
 let steering=manual?((ctx.right?1:0)-(ctx.left?1:0)):(s.programSteer??0);
 const direct=manual||s.programSteer!==null;
 // A/D is steering, not instant lateral translation. Release returns the
 // wheel and relative heading to neutral, while gentle curve feed-forward keeps the road usable.
 s.steerInput=expApproach(s.steerInput,steering,.105,dt);
 const pathK=k/Math.max(.75,1-k*s.l);
 const headingTarget=direct?0:clamp(Math.atan2((s.lane-s.l)*1.44,Math.max(5.0,v*.63+3)),-.38,.38);
 const feed=Math.atan(wb*pathK);
 const nominal=Math.min(.45,.46/(1+v*.028));
 const maxGrip=Math.atan((mu*.88*G*wb)/Math.max(1.8,v*v));
 const maxSteer=Math.min(nominal,maxGrip);
 let desired;
 if(trial){desired=v>.03?feed:0;}
 else if(direct){
  // Driver demand is blended with yaw damping. The steering response is continuous
  // and more sensitive at low speeds, with a speed/grip-dependent maximum.
  const centering=(1-Math.abs(s.steerInput))*(-s.heading*wb*3.7/Math.max(3,v));
  desired=feed+s.steerInput*nominal+centering;
  // Shoulder assist progressively counters outward input near the carriageway edge.
  const predicted=s.l+v*Math.sin(s.heading)*.42;const edgeBias=clamp((Math.abs(predicted)-(EDGE-.80))/.95,0,1);
  if(edgeBias>0&&Math.sign(predicted)*s.steerInput>0)
   desired=desired*(1-edgeBias*.82)+(feed-Math.sign(predicted)*.105)*edgeBias;
  if(v<.04&&Math.abs(s.steerInput)<.004)desired=0;
 }else{
  desired=feed+Math.atan(wb*2.1*(headingTarget-s.heading)/Math.max(v,3.5));
  if(v<.04&&s.target===0)desired=0;
 }
 s.steerLimited=Math.abs(desired)>maxSteer+.005;
 s.steerWanted=clamp(desired,-maxSteer,maxSteer);
 s.steer=expApproach(s.steer,s.steerWanted,.105+Math.min(v,20)*.003,dt);
 // Longitudinal force: throttle, friction-limited brake, rolling resistance and drag.
 s.stopDistance=stoppingDistance(v,mu);
 let gas=0,br=0,target=clamp(s.target,0,120)/3.6;
 s.controller=manual?'MANUAL':trial?'PRAKTIKUM':(s.accEnabled||s.aebEnabled||s.curveEnabled||s.avoidEnabled)?'AUTO · LANE KEEP':s.mode==='cruise'?'CRUISE':'LANE KEEP';
 if(manual){
  s.lane=s.l;
  gas=expApproach(s.throttle,ctx.gas?1:0,ctx.gas?.17:.13,dt);
  br=ctx.hardBrake?1:expApproach(s.brakePedal,ctx.brake?1:0,.10,dt);
 }else{
  if(s.curveEnabled){
   const cap=safeCurveSpeed(ctx.lookCurvature,mu)/3.6;
   if(cap<target){target=cap;s.controller='CURVE ADAPT'}
  }
  const wildlife=ctx.wildlifeActive&&s.wildlifeSafety;
  const d=Math.min(sensed,ctx.wildlifeActive?targetLaneDist:s.lane===ctx.obstacleL?targetLaneDist:Infinity);
  if((s.accEnabled||wildlife)&&Number.isFinite(d)){
   const comfort=Math.min(2.65,mu*G*.72);
   const safe=Math.min(Math.sqrt(2*comfort*Math.max(0,d-s.gap)),Math.max(0,(d-s.gap)/1.55));
   if(safe<target){target=safe;s.controller=wildlife?'AI · BERI JALAN SATWA':'ACC · JARAK'}
  }
  if(s.avoidEnabled&&s.avoidPhase==='passing')s.controller='AUTO · PINDAH LAJUR';
  gas=clamp((target-v)*.65,0,1);
  br=clamp((v-target)*.9,0,1);
  if(!(s.aebEnabled||wildlife)||!Number.isFinite(d))s.aebLatched=false;
  if((s.aebEnabled||wildlife)&&Number.isFinite(d)&&d<s.stopDistance+v*.32+1.6&&v>.1)s.aebLatched=true;
  if(s.aebLatched){gas=0;br=1;target=0;s.controller=wildlife?(v>.1?'AI · REM SATWA':'AI · TUNGGU SATWA'):(v>.1?'AEB · REM DARURAT':'AEB · TAHAN REM')}

 }
 if(s.brake){gas=0;br=1;target=0;s.controller='REM PENUH'}
 if(br>.03)gas=0;
 s.throttle=gas;s.brakePedal=br;s.targetEffective=manual?0:target*3.6;
 const drag=.5*1.225*(s.profile?.dragArea||.70)*v*v,rolling=s.m*G*.009;
 const a=(gas*(s.profile?.driveForce||4350)-br*mu*s.m*G-drag-(v>.03?rolling:0))/s.m;
 let vn=clamp(v+a*dt,0,(s.profile?.maxSpeed||120)/3.6),ds=(v+vn)*.5*dt;
 s.a=(vn-v)/dt;
 // Integrate the bicycle model in the road's Frenet frame. At zero speed
 // wheels can steer, but neither heading nor lateral position changes.
 let adv=ds,lat=s.l;
 let yawRate=vn*Math.tan(s.steer)/wb;
 if(!trial){
  adv=ds*Math.cos(s.heading)/Math.max(.75,1-k*s.l);
  const hn=clamp(s.heading+yawRate*dt-k*adv,-.65,.65);
  lat+=ds*Math.sin((s.heading+hn)*.5);
  s.heading=hn;
  if(Math.abs(lat)>EDGE){
   lat=clamp(lat,-EDGE,EDGE);
   if(Math.sign(lat)*s.heading>0)s.heading*=Math.exp(-dt*15);
   // Soft road-edge safety constraint (guided-road training, not off-road physics).
   vn=Math.max(0,vn-dt*.55);
  }
 }else{s.heading=0;lat=s.l;adv=ds;yawRate=vn*pathK;}
 const collisionDist=Math.min(ctx.distanceAt(s.s,lat),sensed);
 let event=null;
 if(!trial&&Number.isFinite(collisionDist)&&adv>=collisionDist&&(ctx.wildlifeActive||Math.abs(lat-ctx.obstacleL)<1.6||ctx.dynamicCollision)){
  adv=collisionDist;ds=Math.min(ds,adv);vn=0;s.a=0;s.target=0;s.brake=true;
  if(!s.collision)event='collision';s.collision=true;
 }else if(sensed>3)s.collision=false;
 s.l=lat;s.v=vn;s.s+=adv;s.traveled+=ds;s.elapsed+=dt;
 s.yawRate=vn<.03?0:yawRate;s.latAccel=s.yawRate*vn;
 s.roll=expApproach(s.roll,clamp(s.latAccel*.010,-.058,.058),.20,dt);
 s.pitch=expApproach(s.pitch,clamp(s.a*.007,-.034,.027),.19,dt);
 if(s.s>=ctx.roadEnd-5){s.s=ctx.roadEnd-5;s.v=0;s.target=0;s.brake=true;event='end';}
 return event;
}
