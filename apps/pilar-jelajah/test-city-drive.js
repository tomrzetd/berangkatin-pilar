const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const {createCityWorld,FOOTPRINTS,resetFreeVehicle,stepFreeVehicle,vehiclesMeet,polygonsMeet}=await import('../../core/world/city-drive.mjs');
 const {createTraffic,stepTraffic,smoothRoute,sampleRoute}=await import('../../core/world/traffic.mjs');
 const road=(id,points)=>({id,type:'primary',name:id,points});
 const map={roads:[road('Utara',[[0,-90],[0,90]]),road('Barat',[[-90,0],[90,0]])],buildings:[{points:[[8,13],[13,13],[13,18],[8,18]]}]};
 const w=createCityWorld(map),foot=FOOTPRINTS.car,profile={mass:1450,wheelbase:2.895,maxSpeed:100,driveForce:4350};
 const p=w.placement(0,-30,foot);assert(p&&p.roadId==='Utara');assert(!w.hit(p,foot));
 const q=w.placement(-30,0,foot);assert(q&&q.roadId==='Barat');assert(!w.hit(q,foot));assert(!w.placement(50,50,foot));
 const rev=w.placement(-30,0,foot,[],12,true);assert(rev&&Math.abs(Math.cos(q.yaw-rev.yaw)+1)<1e-8);
 assert.equal(w.hit({x:10,z:15,yaw:.3},foot),'Bangunan');
 assert.equal(w.hit({x:504,z:0,yaw:0},foot),'Batas peta');
 w.addBox(0,12,.18,.18,0,'Tiang');assert.equal(w.hit({x:0,z:10,yaw:0},foot),'Tiang');
 assert(vehiclesMeet({x:0,z:0,yaw:0},foot,{x:0,z:1.5,yaw:Math.PI/2},foot));
 assert(!vehiclesMeet({x:0,z:0,yaw:0},foot,{x:3,z:0,yaw:0},foot));
 assert(!polygonsMeet([[0,0],[2,0],[2,2],[0,2]],[[3,0],[4,0],[4,2],[3,2]]));
 const step=(s,inp,seconds,hit=()=>null)=>{for(let i=0;i<seconds*120;i++)stepFreeVehicle(s,{mu:.8,...inp},1/120,hit)};
 for(const sign of [-1,1]){const s={};resetFreeVehicle(s,{x:0,z:-12,yaw:0},profile);s.v=5;step(s,{gas:true,left:sign<0,right:sign>0},1.1);assert(sign*s.x<-.5&&sign*s.yaw<-.15,'driver direction');const angle=Math.abs(s.steer);step(s,{},1);assert(Math.abs(s.steer)<angle*.1,'steering release')}
 // A real 90 degree turn with no road-s / lane constraint.
 const s={};resetFreeVehicle(s,{x:0,z:-7,yaw:0},profile);s.v=5;
 for(let i=0;i<720&&s.yaw> -Math.PI/2;i++)stepFreeVehicle(s,{mu:.8,right:true},1/120,()=>null);
 assert(s.yaw<= -Math.PI/2&&s.x< -3,'can leave original road heading');const oldX=s.x;step(s,{gas:true},2);assert(s.x<oldX-3);
 // Swept motion stops in front of solid and then reverses away.
 const wall=createCityWorld({roads:map.roads,buildings:[{points:[[-3,5],[3,5],[3,7],[-3,7]]}]});const a={};resetFreeVehicle(a,{x:0,z:0,yaw:0},profile);a.v=13;
 step(a,{gas:true},2,c=>wall.hit(c,foot));assert(a.contact==='Bangunan'&&a.z<2.72&&!wall.hit(a,foot)&&a.v===0);
 step(a,{brake:true},2,c=>wall.hit(c,foot));assert(a.v<0&&a.z<2&&a.contact===null,'reverse away');
 const obstacle={x:0,z:9,yaw:0,footprint:foot,kind:'Kendaraan lain'};resetFreeVehicle(a,{x:0,z:0,yaw:0},profile);a.v=10;
 step(a,{gas:true},2,c=>w.hit(c,foot,[obstacle]));assert(a.contact==='Kendaraan lain'&&!vehiclesMeet(a,foot,obstacle,foot),'player cannot overlap NPC');
 // NPC itself cannot drive through a parked user.
 const r=smoothRoute([[0,0],[0,100]]),t=createTraffic(r,{count:1,signalAt:90});t.agents[0].s=12;t.agents[0].v=8;const parked={x:0,z:25,yaw:0};
 for(let i=0;i<300;i++)stepTraffic(t,1/30,{blocked:(a,s)=>vehiclesMeet(sampleRoute(r,s),foot,parked,foot)});
 assert(t.agents[0].s<20.43&&t.agents[0].s>17&&t.agents[0].v===0,'NPC yields to player');
 // Real offline OSM: placement must return physically clear points on multiple distinct roads.
 const city=JSON.parse(fs.readFileSync(path.join(__dirname,'../kuningan-virtual-city/data/kuningan.json'))),real=createCityWorld(city),ids=new Set();
 for(const road of city.roads){const v=road.points[Math.floor(road.points.length/2)];if(!v||Math.abs(v[0])>470||Math.abs(v[1])>470)continue;const p=real.placement(...v,foot);if(p){assert(!real.hit(p,foot));ids.add(p.roadId)}}
 assert(ids.size>=80,'placement supports many roads');
 console.log('PASS free steering & 90° turn; swept collision, reverse, NPC yielding, safe Put Here on '+ids.size+' mapped roads');
})().catch(e=>{console.error(e);process.exit(1)})
