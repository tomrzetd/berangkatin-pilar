// Educational fixed-step traffic flow on a polyline, SI units. No real-world driving authority.
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function routeFrom(points){
 const lengths=[0];for(let i=1;i<points.length;i++) lengths.push(lengths[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));
 return {points,lengths,total:lengths.at(-1)};
}
// Blend angles along the shortest arc (including the ±π seam).
export const angleDiff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
// Round only the joins of the mapped corridor. Limit shortcut distance to
// 0.65 m, preserving the OSM road geometry and enough clearance for two lanes.
export function smoothRoute(points){
 const pts=[],yaws=[];
 const unit=(a,b)=>{const n=Math.hypot(b[0]-a[0],b[1]-a[1]);return [(b[0]-a[0])/n,(b[1]-a[1])/n,n]};
 const push=(p,v)=>{if(pts.length&&Math.hypot(p[0]-pts.at(-1)[0],p[1]-pts.at(-1)[1])<1e-6)return;pts.push(p);yaws.push(Math.atan2(v[0],v[1]));};
 push(points[0],unit(points[0],points[1]));
 for(let i=1;i<points.length-1;i++){
  const a=points[i-1],b=points[i],c=points[i+1],u=unit(a,b),v=unit(b,c);
  const turn=Math.acos(clamp(u[0]*v[0]+u[1]*v[1],-1,1));
  const trim=Math.min(9,u[2]*.45,v[2]*.45,1.3/Math.max(.01,Math.sin(turn/2)));
  const n=Math.max(4,Math.ceil(2*trim/.45));
  for(let j=0;j<=n;j++){
   const t=j/n,w=1-t;
   push([b[0]+trim*(-u[0]*w*w+v[0]*t*t),b[1]+trim*(-u[1]*w*w+v[1]*t*t)],
    [u[0]*w+v[0]*t,u[1]*w+v[1]*t]);
  }
 }
 push(points.at(-1),unit(points.at(-2),points.at(-1)));
 return {...routeFrom(pts),yaws};
}
export function sampleRoute(route,s,offset=0){
 s=clamp(s,0,route.total);let lo=1,hi=route.lengths.length-1;while(lo<hi){const mid=(lo+hi)>>1;if(route.lengths[mid]<s)lo=mid+1;else hi=mid}const i=lo;
 const a=route.points[i-1],b=route.points[i],l=route.lengths[i]-route.lengths[i-1]||1,t=(s-route.lengths[i-1])/l;
 const yaw=route.yaws?route.yaws[i-1]+angleDiff(route.yaws[i],route.yaws[i-1])*t:Math.atan2(b[0]-a[0],b[1]-a[1]);
 // Three.js models face local +Z, driver right is local -X.
 return {x:a[0]+(b[0]-a[0])*t-Math.cos(yaw)*offset,z:a[1]+(b[1]-a[1])*t+Math.sin(yaw)*offset,yaw};
}
// The shared vehicle core defines heading and curvature as positive to the
// driver's right. Three.js yaw is positive toward local +X, so both negate.
export function rightCurvature(route,s){
 const a=clamp(s-1.25,0,route.total),b=clamp(s+1.25,0,route.total);
 return b>a?-angleDiff(sampleRoute(route,b).yaw,sampleRoute(route,a).yaw)/(b-a):0;
}
export function vehicleRoutePose(route,state){
 const p=sampleRoute(route,state.s,state.l);
 return {...p,roadYaw:p.yaw,yaw:p.yaw-state.heading};
}
// Kuningan uses enclosed vehicles only until its two-wheeler NPCs have complete rider rigs.
export const CITY_TRAFFIC_KINDS=Object.freeze(['car']);
export function createTraffic(route,{count=10,speed=9,signalAt=route.total*.7,kinds=CITY_TRAFFIC_KINDS}={}){
 if(!Array.isArray(kinds)||!kinds.length||kinds.some(k=>!['car','motor','bike'].includes(k)))throw new TypeError('Unsupported traffic kinds');
 const agents=Array.from({length:count},(_,i)=>({id:i,kind:kinds[i%kinds.length],s:(i+.35)*route.total/(count+1),v:0,wait:0,passed:0}));
 return {route,agents,signalAt,elapsed:0,green:18,red:13,maxSpeed:speed,passed:0,delay:0,phase:'green',queue:0};
}
const length=a=>a.kind==='car'?4.55:a.kind==='motor'?2.1:1.8;
export function stepTraffic(t,dt,{blocked=()=>false}={}){
 t.elapsed+=dt;let phase=t.elapsed%(t.green+t.red+3);t.phase=phase<t.green?'green':phase<t.green+3?'amber':'red';t.queue=0;
 const sorted=[...t.agents].sort((a,b)=>b.s-a.s);
 for(let i=0;i<sorted.length;i++){
  const a=sorted[i],leader=sorted[i-1],old=a.s;
  let gap=leader?leader.s-a.s-(length(a)+length(leader))*.5-2:Infinity;
  if(t.phase!=='green'&&a.s<t.signalAt-.25)gap=Math.min(gap,t.signalAt-a.s-length(a)*.5-1.2);
  const desired=t.maxSpeed*(a.kind==='bike'?.52:a.kind==='motor'?1.04:.92);
  const safe=Math.min(desired,Math.sqrt(2*3.2*Math.max(0,gap)),Math.max(0,gap/1.15));
  a.v=clamp(a.v+clamp(safe-a.v,-4*dt,2.25*dt),0,desired);
  let advance=Math.max(0,Math.min(a.v*dt,gap));
  if(advance>0&&blocked(a,a.s+advance))advance=0;
  a.s+=advance;
  if(advance<a.v*dt-1e-8)a.v=advance/dt;
  if(a.s< t.signalAt&&a.v<.65){a.wait+=dt;t.delay+=dt;if(t.signalAt-a.s<65)t.queue++}
  if(old<t.signalAt&&a.s>=t.signalAt){a.passed++;t.passed++}
  if(a.s>=t.route.total-2){const min=Math.min(...t.agents.filter(x=>x!==a).map(x=>x.s),Infinity);if(min>length(a)+5&&!blocked(a,0)){a.s=0;a.v=0}else{a.s=t.route.total-2;a.v=0}}
 }
 return t;
}
