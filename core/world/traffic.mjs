// Educational fixed-step traffic flow on a polyline, SI units. No real-world driving authority.
export const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function routeFrom(points){
 const lengths=[0];for(let i=1;i<points.length;i++) lengths.push(lengths[i-1]+Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]));
 return {points,lengths,total:lengths.at(-1)};
}
export function sampleRoute(route,s,offset=0){
 s=clamp(s,0,route.total);let i=1;while(i<route.lengths.length-1&&route.lengths[i]<s)i++;
 const a=route.points[i-1],b=route.points[i],l=route.lengths[i]-route.lengths[i-1]||1,t=(s-route.lengths[i-1])/l,dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l;
 return {x:a[0]+(b[0]-a[0])*t-dz*offset,z:a[1]+(b[1]-a[1])*t+dx*offset,yaw:Math.atan2(dx,dz)};
}
export function createTraffic(route,{count=10,speed=9,signalAt=route.total*.7}={}){
 const agents=Array.from({length:count},(_,i)=>({id:i,kind:i%5===1||i%5===3?'motor':i%5===4?'bike':'car',s:(i+.35)*route.total/(count+1),v:0,wait:0,passed:0}));
 return {route,agents,signalAt,elapsed:0,green:18,red:13,maxSpeed:speed,passed:0,delay:0,phase:'green',queue:0};
}
const length=a=>a.kind==='car'?4.55:a.kind==='motor'?2.1:1.8;
export function stepTraffic(t,dt){
 t.elapsed+=dt;let phase=t.elapsed%(t.green+t.red+3);t.phase=phase<t.green?'green':phase<t.green+3?'amber':'red';t.queue=0;
 const sorted=[...t.agents].sort((a,b)=>b.s-a.s);
 for(let i=0;i<sorted.length;i++){
  const a=sorted[i],leader=sorted[i-1],old=a.s;
  let gap=leader?leader.s-a.s-(length(a)+length(leader))*.5-2:Infinity;
  if(t.phase!=='green'&&a.s<t.signalAt-.25)gap=Math.min(gap,t.signalAt-a.s-length(a)*.5-1.2);
  const desired=t.maxSpeed*(a.kind==='bike'?.52:a.kind==='motor'?1.04:.92);
  const safe=Math.min(desired,Math.sqrt(2*3.2*Math.max(0,gap)),Math.max(0,gap/1.15));
  a.v=clamp(a.v+clamp(safe-a.v,-4*dt,2.25*dt),0,desired);
  const advance=Math.max(0,Math.min(a.v*dt,gap));
  a.s+=advance;
  if(advance<a.v*dt-1e-8)a.v=advance/dt;
  if(a.s< t.signalAt&&a.v<.65){a.wait+=dt;t.delay+=dt;if(t.signalAt-a.s<65)t.queue++}
  if(old<t.signalAt&&a.s>=t.signalAt){a.passed++;t.passed++}
  if(a.s>=t.route.total-2){const min=Math.min(...t.agents.filter(x=>x!==a).map(x=>x.s),Infinity);if(min>length(a)+5){a.s=0;a.v=0}else{a.s=t.route.total-2;a.v=0}}
 }
 return t;
}
