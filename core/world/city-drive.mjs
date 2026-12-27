// PILAR original engine: world-space bicycle dynamics and broad-phase collision.
// Local coordinates are metres; Three.js forward = +Z, driver-right = -local X.
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const approach=(x,y,t,dt)=>x+(y-x)*(1-Math.exp(-dt/t));
export const CITY_LIMIT=504;
export const FOOTPRINTS=Object.freeze({car:{halfWidth:1.02,halfLength:2.29},vega:{halfWidth:.43,halfLength:1.11}});
export const ROAD_WIDTHS=Object.freeze({primary:7.8,secondary:7,tertiary:6.5,residential:4.8,living_street:3.6,unclassified:5,service:3.2,footway:1.6});
export const NPC_LANE=-1.65;
export const roadWidth=r=>ROAD_WIDTHS[r.type]||4;
export const isDriveRoad=r=>!['footway','pedestrian','path','steps','cycleway','track'].includes(r.type)&&roadWidth(r)>=3.2;
const bbox=p=>{let minx=Infinity,maxx=-Infinity,minz=Infinity,maxz=-Infinity;for(const [x,z] of p){minx=Math.min(minx,x);maxx=Math.max(maxx,x);minz=Math.min(minz,z);maxz=Math.max(maxz,z)}return {minx,maxx,minz,maxz}};
const intersects=(a,b)=>a.minx<=b.maxx&&a.maxx>=b.minx&&a.minz<=b.maxz&&a.maxz>=b.minz;
export class SpatialGrid{
 constructor(size=24){this.size=size;this.cells=new Map()}
 keys(b){const out=[];for(let x=Math.floor(b.minx/this.size);x<=Math.floor(b.maxx/this.size);x++)for(let z=Math.floor(b.minz/this.size);z<=Math.floor(b.maxz/this.size);z++)out.push(x+','+z);return out}
 add(entry,b){entry.bounds=b;for(const k of this.keys(b)){if(!this.cells.has(k))this.cells.set(k,[]);this.cells.get(k).push(entry)}return entry}
 query(b){const result=new Set();for(const k of this.keys(b))for(const o of this.cells.get(k)||[])if(intersects(o.bounds,b))result.add(o);return result}
}
export function boxPolygon(p,footprint){
 const {halfWidth:w,halfLength:l}=footprint,c=Math.cos(p.yaw),s=Math.sin(p.yaw);
 return [[-w,-l],[w,-l],[w,l],[-w,l]].map(([u,v])=>[p.x+c*u+s*v,p.z-s*u+c*v])
}
const orient=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function onSegment(a,b,p){return Math.abs(orient(a,b,p))<1e-7&&p[0]>=Math.min(a[0],b[0])-1e-7&&p[0]<=Math.max(a[0],b[0])+1e-7&&p[1]>=Math.min(a[1],b[1])-1e-7&&p[1]<=Math.max(a[1],b[1])+1e-7}
function segmentsMeet(a,b,c,d){const x=orient(a,b,c),y=orient(a,b,d),z=orient(c,d,a),w=orient(c,d,b);return (x*y<0&&z*w<0)||onSegment(a,b,c)||onSegment(a,b,d)||onSegment(c,d,a)||onSegment(c,d,b)}
function inside(p,poly){let yes=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const a=poly[i],b=poly[j];if(onSegment(a,b,p))return true;if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])yes=!yes}return yes}
export function polygonsMeet(a,b){
 if(!intersects(bbox(a),bbox(b)))return false;
 if(inside(a[0],b)||inside(b[0],a))return true;
 for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++)if(segmentsMeet(a[i],a[(i+1)%a.length],b[j],b[(j+1)%b.length]))return true;
 return false
}
export function vehiclesMeet(a,fa,b,fb){return polygonsMeet(boxPolygon(a,fa),boxPolygon(b,fb))}
export function createCityWorld(city){
 const solids=new SpatialGrid(),roads=new SpatialGrid();
 const addPolygon=(points,kind='Bangunan')=>{if(points.length>=3)solids.add({points,kind},bbox(points))};
 const addBox=(x,z,w,l,yaw=0,kind='Objek jalan')=>addPolygon(boxPolygon({x,z,yaw},{halfWidth:w,halfLength:l}),kind);
 for(const b of city.buildings)if(b.points.length>=3)addPolygon(b.points,'Bangunan');
 for(const r of city.roads){if(!isDriveRoad(r))continue;let width=roadWidth(r);for(let i=1;i<r.points.length;i++){
  const a=r.points[i-1],b=r.points[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);if(len<.15)continue;
  const pad=width/2+12;roads.add({a,b,dx,dz,len,width,road:r},{minx:Math.min(a[0],b[0])-pad,maxx:Math.max(a[0],b[0])+pad,minz:Math.min(a[1],b[1])-pad,maxz:Math.max(a[1],b[1])+pad});
 }}
 function nearest(x,z,radius=12){let best=null;for(const o of roads.query({minx:x-radius,maxx:x+radius,minz:z-radius,maxz:z+radius})){const t=clamp(((x-o.a[0])*o.dx+(z-o.a[1])*o.dz)/(o.len*o.len),0,1),qx=o.a[0]+o.dx*t,qz=o.a[1]+o.dz*t,d=Math.hypot(x-qx,z-qz);if(d<=radius&&(!best||d<best.d))best={...o,x:qx,z:qz,t,d,yaw:Math.atan2(o.dx,o.dz)};}return best}
 function hit(p,footprint,dynamic=[]){
  const poly=boxPolygon(p,footprint),b=bbox(poly);
  if(b.minx< -CITY_LIMIT||b.maxx>CITY_LIMIT||b.minz< -CITY_LIMIT||b.maxz>CITY_LIMIT)return 'Batas peta';
  for(const o of solids.query(b))if(polygonsMeet(poly,o.points))return o.kind;
  for(const o of dynamic){if(Math.abs(p.x-o.x)>7||Math.abs(p.z-o.z)>7)continue;if(vehiclesMeet(p,footprint,o,o.footprint||FOOTPRINTS.car))return o.kind||'Kendaraan'}return null
 }
 // Click exact road, snap to a physically clear lane, never teleport into solids.
 function placement(x,z,footprint,dynamic=[],radius=12,flip=false){
  const near=nearest(x,z,radius);if(!near||near.d>near.width/2+radius*.42)return null;
  const yaw=near.yaw+(flip?Math.PI:0),c=Math.cos(yaw),s=Math.sin(yaw),lane=Math.max(0,Math.min(near.width*.25,near.width/2-footprint.halfWidth-.13));
  for(const ds of [0,2,-2,4,-4,7,-7,11,-11])for(const offset of [lane,0,-lane]){
   const p={x:near.x+s*ds+c*offset,z:near.z+c*ds-s*offset,yaw,roadName:near.road.name||'Jalan lokal',roadId:near.road.id,offset};
   const nr=nearest(p.x,p.z,6);if(nr&&nr.d+footprint.halfWidth<=nr.width/2+.05&&!hit(p,footprint,dynamic))return p
  }return null
 }
 return {roads,solids,nearest,hit,placement,addPolygon,addBox}
}
export function resetFreeVehicle(s,p,profile){
 Object.assign(s,{x:p.x,z:p.z,yaw:p.yaw,v:0,a:0,m:profile.mass,profile,steer:0,steerInput:0,throttle:0,brakePedal:0,reverseWait:0,latAccel:0,yawRate:0,roll:0,pitch:0,traveled:0,wheelTravel:0,elapsed:0,collision:false,contact:null,brake:false});return s
}
// Speed-dependent smoothing matches the feel of Ciremai but has no Frenet/lane clamp.
export function stepFreeVehicle(s,input,dt,hit){
 const p=s.profile,wb=p.wheelbase||2.895,mu=input.mu||.8,old=s.v,abs=Math.abs(old);
 s.steerInput=approach(s.steerInput,(input.right?1:0)-(input.left?1:0),.105,dt);
 const nominal=Math.min(.48,.48/(1+abs*.028)),grip=Math.atan(mu*.88*9.81*wb/Math.max(1.8,old*old));
 s.steer=approach(s.steer,clamp(s.steerInput*nominal,-grip,grip),.105+Math.min(abs,20)*.003,dt);
 let gear=1,demand=0,brake=0;
 if(input.hardBrake||(input.gas&&input.brake)){brake=1;s.reverseWait=0}
 else if(input.gas){s.reverseWait=0;if(old<-.12)brake=1;else demand=1}
 else if(input.brake){if(old>.08){brake=1;s.reverseWait=0}else{s.reverseWait+=dt;if(s.reverseWait>.36){gear=-1;demand=.42}else brake=1}}
 else s.reverseWait=0;
 if(brake&&abs<.02)s.v=0;
 s.throttle=approach(s.throttle,demand,.16,dt);s.brakePedal=approach(s.brakePedal,brake,.08,dt);
 const sign=Math.sign(old),rolling=abs>.025?.009*9.81:0,drag=.5*1.225*(p.dragArea||.7)*old*abs/p.mass;
 let v=old+(gear*s.throttle*(p.driveForce||4350)/p.mass-sign*(s.brakePedal*mu*9.81+rolling)-drag)*dt;
 if(sign&&Math.sign(v)!==sign&&(brake||!demand||s.brakePedal>.03))v=0;
 if(!demand&&Math.abs(v)<.035)v=0;
 // Don't carry residual forward throttle into the brake/reverse transition.
 if(brake&&Math.abs(old)<.08)v=0;
 v=clamp(v,-4.5,Math.min((p.maxSpeed||100)/3.6,input.speedLimit||18));
 const ds=(old+v)*.5*dt,turn=-ds*Math.tan(s.steer)/wb,yaw=s.yaw+turn,mid=s.yaw+turn*.5;
 const candidate={x:s.x+Math.sin(mid)*ds,z:s.z+Math.cos(mid)*ds,yaw};
 const contact=hit(candidate);
 if(contact){s.v=0;s.contact=contact;s.collision=true;s.throttle=0;s.a=(0-old)/dt;s.yawRate=0}
 else{Object.assign(s,candidate);s.v=v;s.a=(v-old)/dt;s.traveled+=Math.abs(ds);s.wheelTravel+=ds;s.yawRate=turn/dt;s.collision=false;if(Math.abs(ds)>.001)s.contact=null}
 s.latAccel=-s.yawRate*s.v;s.roll=approach(s.roll,clamp(s.latAccel*.010,-.058,.058),.2,dt);s.pitch=approach(s.pitch,clamp(s.a*.007,-.034,.027),.19,dt);s.elapsed+=dt;
 return contact
}
