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
 const {routeFrom,sampleRoute,createTraffic,stepTraffic}=await import('../../core/world/traffic.mjs');
 const r=routeFrom([[0,0],[0,150],[50,350],[50,500]]);assert.equal(sampleRoute(r,10).z,10);
 for(const count of [6,10,18]){const t=createTraffic(r,{count,signalAt:220});t.green=8;t.red=15;let sawRed=false,sawQueue=false;
  for(let i=0;i<30*240;i++){const old=t.agents.map(a=>a.s);stepTraffic(t,1/30);if(t.phase==='red'){sawRed=true;for(const a of t.agents)assert(!(old[a.id]<t.signalAt-.25&&a.s>=t.signalAt),'red crossing blocked')}sawQueue||=t.queue>0;assert(t.agents.every(a=>Number.isFinite(a.s)&&a.v>=0&&a.s>=0&&a.s<=r.total));const sorted=[...t.agents].sort((a,b)=>a.s-b.s);for(let j=1;j<sorted.length;j++)assert(sorted[j].s-sorted[j-1].s>=1.6,'vehicles remain separated')}
  assert(sawRed&&sawQueue&&t.passed>0&&t.delay>0)
 }
 console.log('PASS 15 reusable assets, ODbL snapshot, traffic signal and following · 3 densities');
})().catch(e=>{console.error(e);process.exit(1)})
