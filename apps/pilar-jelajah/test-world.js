// Zero-dependency tests automatically discovered by tests/jalankan-semua.mjs.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..');
(async()=>{
 const catalog=JSON.parse(fs.readFileSync(path.join(root,'assets/world/catalog.json')));
 const {WORLD_ASSETS,worldAssetURL}=await import('../../core/world/assets.mjs');
 const bundled=catalog.assets.filter(a=>a.status==='bundled');assert.equal(bundled.length,Object.keys(WORLD_ASSETS).length);
 for(const a of bundled){
  const b=fs.readFileSync(path.join(root,'assets/world',a.path));assert.equal(b.length,a.bytes);assert.equal(crypto.createHash('sha256').update(b).digest('hex'),a.sha256);
  assert(a.source&&a.license);assert.equal(worldAssetURL(a.id,'https://example.invalid/pilar/apps/ciremai-drive-lab/index.html'),'https://example.invalid/pilar/assets/world/'+a.path);
  if(a.path.endsWith('.glb')){assert.equal(b.subarray(0,4).toString(),'glTF');assert.equal(b.readUInt32LE(8),b.length);const j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());assert(j.meshes.length);assert((j.images||[]).every(x=>!x.uri||x.uri.startsWith('data:')))}
 }
 assert(catalog.assets.filter(a=>a.status==='candidate').every(a=>!a.path));
 const d=JSON.parse(fs.readFileSync(path.join(root,'apps/kuningan-virtual-city/data/kuningan.json')));
 assert.equal(d.meta.license,'ODbL-1.0');assert(d.roads.length>100&&d.buildings.length>2000);assert(d.landmarks.some(x=>x.name==='Taman Kota'));
 const {routeFrom,smoothRoute,sampleRoute,rightCurvature,vehicleRoutePose,angleDiff,createTraffic,stepTraffic,CITY_TRAFFIC_KINDS}=await import('../../core/world/traffic.mjs');
 const r=routeFrom([[0,0],[0,150],[50,350],[50,500]]);assert.equal(sampleRoute(r,10).z,10);
 // Regression: same steering core as Ciremai, projected onto the actual
 // Three.js road frame. Test both keyboard directions and heading wrap.
 const {createVehicle,stepVehicle}=await import('../../developer/pilar-jelajah/ciremai/vehicle-core.mjs');
 for(const points of [[[0,0],[0,100]],[[0,0],[0,-100]],[[0,0],[-100,0]],[[0,0],[100,0]]]){
  const straight=smoothRoute(points);
  for(const sign of [-1,1]){
   const st=createVehicle();Object.assign(st,{s:12,l:0,v:8});
   const start=vehicleRoutePose(straight,st),ctx={mu:.8,curvature:0,lookCurvature:0,distanceAt:()=>Infinity,roadEnd:straight.total};
   for(let i=0;i<72;i++)stepVehicle(st,{...ctx,left:sign<0,right:sign>0},1/120);
   const end=vehicleRoutePose(straight,st),center=sampleRoute(straight,st.s);
   const lateral=(end.x-center.x)*(-Math.cos(center.yaw))+(end.z-center.z)*Math.sin(center.yaw);
   assert(sign*lateral>.2&&sign*st.steer>.05,'physical steering sign');
   assert(sign*angleDiff(center.yaw,end.yaw)>.05,'visual yaw follows driver direction');
   assert(Math.sign(angleDiff(start.yaw,end.yaw))===sign);
   const held=Math.abs(st.steer);for(let i=0;i<120;i++)stepVehicle(st,ctx,1/120);
   assert(Math.abs(st.steer)<held*.5,'gradual return after release');
  }
 }
 const right=smoothRoute([[0,0],[0,40],[-10,80]]),left=smoothRoute([[0,0],[0,40],[10,80]]);
 assert(rightCurvature(right,40)>0&&rightCurvature(left,40)<0);
 let pts=[];for(const id of ['533768481','620522418','620522412','533768465','533768520','533768463']){let q=d.roads.find(r=>r.id===id).points.slice();if(id==='533768520')q.reverse();if(pts.length&&Math.hypot(pts.at(-1)[0]-q[0][0],pts.at(-1)[1]-q[0][1])<.5)q.shift();pts.push(...q)}
 pts=pts.filter(p=>p[0]<480&&p[0]>-480&&p[1]<480&&p[1]>-480).filter((p,i,a)=>!i||Math.hypot(p[0]-a[i-1][0],p[1]-a[i-1][1])>.3);
 const cityRoute=smoothRoute(pts),raw=routeFrom(pts);assert(Math.abs(cityRoute.total-raw.total)<4);
 const distanceToRoad=p=>Math.min(...pts.slice(1).map((b,i)=>{const a=pts[i],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p.x-a[0])*dx+(p.z-a[1])*dz)/(dx*dx+dz*dz)));return Math.hypot(p.x-a[0]-dx*t,p.z-a[1]-dz*t)}));
 for(let s=0;s<cityRoute.total-.1;s+=.1){const a=sampleRoute(cityRoute,s),b=sampleRoute(cityRoute,s+.1);assert(distanceToRoad(a)<.66,'rounded path remains on mapped road');assert(Math.abs(angleDiff(b.yaw,a.yaw))<.025,'no abrupt yaw at joins');assert(Number.isFinite(rightCurvature(cityRoute,s)))}
 assert.deepEqual(CITY_TRAFFIC_KINDS,['car']);
 const cfg=createTraffic(r,{count:6,kinds:['car','motor','bike']});
 assert.deepEqual(cfg.agents.map(a=>a.kind),['car','motor','bike','car','motor','bike']);
 assert.throws(()=>createTraffic(r,{kinds:[]}),TypeError);

 for(const count of [6,10,18]){const t=createTraffic(r,{count,signalAt:220,kinds:CITY_TRAFFIC_KINDS});assert.equal(t.agents.length,count);assert(t.agents.every(a=>a.kind==='car'),'No riderless two-wheeler NPCs');t.green=8;t.red=15;let sawRed=false,sawQueue=false;
  for(let i=0;i<30*240;i++){const old=t.agents.map(a=>a.s);stepTraffic(t,1/30);if(t.phase==='red'){sawRed=true;for(const a of t.agents)assert(!(old[a.id]<t.signalAt-.25&&a.s>=t.signalAt),'red crossing blocked')}sawQueue||=t.queue>0;assert(t.agents.every(a=>Number.isFinite(a.s)&&a.v>=0&&a.s>=0&&a.s<=r.total));const sorted=[...t.agents].sort((a,b)=>a.s-b.s);for(let j=1;j<sorted.length;j++)assert(sorted[j].s-sorted[j-1].s >=4.55-1e-6,'cars remain separated')}
  assert(sawRed&&sawQueue&&t.passed>0&&t.delay>0)
 }
 const triangleCount=name=>{const b=fs.readFileSync(path.join(root,'assets/world/models',name)),j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());return j.meshes.reduce((n,m)=>n+m.primitives.reduce((sum,p)=>sum+(j.accessors[p.indices]?.count||j.accessors[p.attributes.POSITION].count)/3,0),0)};assert(triangleCount('teslaroy-traffic-lod.glb')<triangleCount('teslaroy-roadworthy.glb')*.25);
 const motor=fs.readFileSync(path.join(root,'assets/world/models/125zr-pilar.glb')),mj=JSON.parse(motor.subarray(20,20+motor.readUInt32LE(12)).toString());
 assert(mj.asset.extras.author.includes('Shazwan Jafri'));assert(mj.asset.extras.license.includes('CC-BY-4.0'));
 for(const kind of ['body','steering','frontWheel','rearWheel'])assert(mj.nodes.some(n=>n.name?.startsWith(kind+'__')));
 assert(mj.meshes.length<70&&triangleCount('125zr-pilar.glb')<100000);
 const rijalNames=[...Array.from({length:8},(_,i)=>'car-lite'+(i+2)+'.glb'),'cadas.glb','cadas2.glb','benteng-old.glb'];
 for(const name of rijalNames){
  const b=fs.readFileSync(path.join(root,'assets/world/models',name)),j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12)).toString());
  assert.equal(j.asset.extras.author,'Rizal Abdurrahman');
  if(name.startsWith('car-')){assert(j.nodes.some(n=>n.name==='body'));for(let i=0;i<4;i++)assert(j.nodes.some(n=>n.name==='wheel_'+i));assert(triangleCount(name)<20000,'mobile NPC triangle budget');}
 }
 assert.equal(bundled.filter(a=>a.creator==='Rizal Abdurrahman').length,11);
 console.log('PASS '+bundled.length+' reusable assets incl. 11 Rizal models, ODbL snapshot, traffic signal and car-only following · 3 densities · steering/yaw in 4 directions, OSM corner continuity');
})().catch(e=>{console.error(e);process.exit(1)})
