import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RGBELoader} from 'three/addons/loaders/RGBELoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {worldAssetURL} from '../../../core/world/assets.mjs';
import {routeFrom,sampleRoute,createTraffic,stepTraffic,clamp} from '../../../core/world/traffic.mjs';
import {pedestrian,animateWalk,twoWheeler,foodCart} from '../../../core/world/street-props.mjs';
const $=id=>document.getElementById(id),V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
let renderer,scene,cam,controls,city,traffic,route,carPrototype,agents=[],pedestrians=[],lamps=[],records=[],lastSample=0,paused=false,mode='street',clock=0,quality='auto',daylight,frameMean=0,frames=0,signalPose,rideId=0,citySky;
const rng=(n)=>{let x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)};
const mat=(c,r=.8,m=0)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m});
const widths={primary:7.8,secondary:7,tertiary:6.5,residential:4.8,living_street:3.6,unclassified:5,service:3.2,footway:1.6};
const loadText=t=>{$('loadText').textContent=t};
const vec=p=>V(p[0],0,p[1]);
function mesh(g,m,parent=scene){let o=new T.Mesh(g,m);o.receiveShadow=true;parent.add(o);return o}
function cvtex(w,h,draw){let c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t}
function facadeTex(base,roof=false){return cvtex(256,256,(c,w,h)=>{c.fillStyle=base;c.fillRect(0,0,w,h);for(let i=0;i<1200;i++){let g=Math.floor(rng(i)*80+90);c.fillStyle='rgba('+g+','+g+','+g+',.12)';c.fillRect(rng(1000+i)*w,rng(2000+i)*h,2+rng(i+3)*8,1+rng(i+7)*3)}if(roof){for(let y=0;y<h;y+=16){c.fillStyle='#382a2770';c.fillRect(0,y,w,2);for(let x=(y/16%2)*10;x<w;x+=20){c.fillRect(x,y,1,16)}}return}
 c.fillStyle='#313e3b';c.fillRect(39,37,75,112);c.fillRect(147,37,75,112);for(let j=0;j<2;j++){let x=39+j*108;let grad=c.createLinearGradient(x,37,x+75,149);grad.addColorStop(0,'#99b4ab');grad.addColorStop(.52,'#526e70');grad.addColorStop(.54,'#3b5353');grad.addColorStop(1,'#273535');c.fillStyle=grad;c.fillRect(x+5,42,65,102);c.fillStyle='#bfb9aa';c.fillRect(x+34,42,3,102);c.fillRect(x+5,90,65,3);c.fillStyle='#ddd5ba';c.fillRect(x-5,146,85,7)}c.fillStyle='#8b817966';c.fillRect(0,218,w,6);c.fillStyle='#eee0bd66';c.fillRect(0,225,w,3)});}
function batch(geos,m,cast=false){if(!geos.length)return;const merged=mergeGeometries(geos,false);if(merged){let o=mesh(merged,m);o.castShadow=cast}geos.forEach(g=>g.dispose())}
function rectSegment(a,b,width,y){const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<.1)return null;const n=[-dz/l*width/2,dx/l*width/2];const pos=[a[0]+n[0],y,a[1]+n[1],a[0]-n[0],y,a[1]-n[1],b[0]-n[0],y,b[1]-n[1],a[0]+n[0],y,a[1]+n[1],b[0]-n[0],y,b[1]-n[1],b[0]+n[0],y,b[1]+n[1]];
 // Up-facing winding: road lighting must not use the underside normal.
 const fixed=[...pos.slice(0,3),...pos.slice(6,9),...pos.slice(3,6),...pos.slice(9,12),...pos.slice(15,18),...pos.slice(12,15)];
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(fixed,3));g.setAttribute('uv',new T.Float32BufferAttribute(Array.from({length:6},(_,i)=>[fixed[i*3]*.24,fixed[i*3+2]*.24]).flat(),2));g.setAttribute('normal',new T.Float32BufferAttribute(Array.from({length:6},()=>[0,1,0]).flat(),3));return g}
function clip(a,b,R=506){let p=a.slice(),q=b.slice(),dx=q[0]-p[0],dz=q[1]-p[1],lo=0,hi=1;for(const [v,w] of [[-dx,p[0]+R],[dx,R-p[0]],[-dz,p[1]+R],[dz,R-p[1]]]){if(Math.abs(v)<1e-9){if(w<0)return null;continue}let r=w/v;if(v<0)lo=Math.max(lo,r);else hi=Math.min(hi,r)}if(lo>hi)return null;return [[p[0]+lo*dx,p[1]+lo*dz],[p[0]+hi*dx,p[1]+hi*dz]]}
function createRoads(asphalt){
 const dark=new T.MeshStandardMaterial({color:0xc1bfb8,map:asphalt,roughness:.92,side:T.DoubleSide}),walk=mat(0xada898),white=mat(0xe6e1cd),roads=[],walks=[],marks=[];
 for(const rd of city.roads){let w=widths[rd.type]||4;for(let i=1;i<rd.points.length;i++){let clipped=clip(rd.points[i-1],rd.points[i]);if(!clipped)continue;let [a,b]=clipped,l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.15)continue;
 roads.push(rectSegment(a,b,w,.035));if(w>=4.8)walks.push(rectSegment(a,b,w+2.7,.019));if(w>=6&&rd.oneway!=='yes'){let dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l;for(let s=2;s+2<l;s+=9)marks.push(rectSegment([a[0]+dx*s,a[1]+dz*s],[a[0]+dx*(s+3),a[1]+dz*(s+3)],.11,.045))}
 }}
 batch(roads.filter(Boolean),dark);batch(walks.filter(Boolean),walk);batch(marks.filter(Boolean),white);
}
function bounds(p){let xs=p.map(a=>a[0]),zs=p.map(a=>a[1]);return {minx:Math.min(...xs),maxx:Math.max(...xs),minz:Math.min(...zs),maxz:Math.max(...zs)}}
const wallcolors=['#b4a58d','#8c9c91','#b6a78f','#b8baad','#97998a','#b58d73'],roofcolors=['#92634d','#77776c','#91594b','#ad8e6a','#70746b'];
function buildingHeight(b){if(b.height>0)return clamp(b.height,2.6,35);if(b.type==='mosque')return 12;return 3.4+Math.floor(rng(+b.id)*2)*3.1}
function createBuildings(){
 const geoBy=Array.from({length:wallcolors.length},()=>[[],[]]),walls=wallcolors.map(c=>new T.MeshStandardMaterial({map:facadeTex(c),roughness:.88,side:T.DoubleSide})),roofs=roofcolors.map(c=>new T.MeshStandardMaterial({map:facadeTex(c,true),roughness:.95,side:T.DoubleSide}));
 for(const b of city.buildings){let p=b.points;if(p.length<3)continue;let h=buildingHeight(b);let sh=new T.Shape(p.map(x=>new T.Vector2(x[0],-x[1])));let g;
 try{g=new T.ExtrudeGeometry(sh,{depth:h,bevelEnabled:false,curveSegments:1});g.rotateX(-Math.PI/2)}catch{continue}
 let idx=Math.floor(rng(+b.id+9)*wallcolors.length);
 // Separate sides/roof for batching, scale repeating UV in meters.
 const pos=g.attributes.position,nor=g.attributes.normal,uv=g.attributes.uv;for(const gr of g.groups){const temp=new T.BufferGeometry();const end=gr.start+gr.count;temp.setAttribute('position',new T.BufferAttribute(pos.array.slice(gr.start*3,end*3),3));temp.setAttribute('normal',new T.BufferAttribute(nor.array.slice(gr.start*3,end*3),3));temp.setAttribute('uv',new T.BufferAttribute(uv.array.slice(gr.start*2,end*2).map(v=>v*(gr.materialIndex? .25:.6)),2));geoBy[idx][gr.materialIndex?1:0].push(temp)}g.dispose();
 }
 for(let i=0;i<geoBy.length;i++){batch(geoBy[i][0],roofs[i%roofs.length],true);batch(geoBy[i][1],walls[i],true)}
 // The mosque's real footprint is rendered above. Add an explicitly illustrative rooftop dome.
 const mosque=city.buildings.find(b=>b.type==='mosque'&&b.name.toLowerCase().includes('syiarul'));
 if(mosque){const p=city.landmarks.find(l=>l.id===mosque.id)?.point; if(p){let dome=mesh(new T.SphereGeometry(5.4,28,14,0,Math.PI*2,0,Math.PI/2),mat(0x50725e,.45,.25));dome.position.set(p[0],12,p[1]);const tip=mesh(new T.ConeGeometry(.25,1.8,10),mat(0xb9a66b,.35,.6));tip.position.set(p[0],18.1,p[1])}}
}
function nearestRoute(p){let best={d:Infinity};for(let i=1;i<route.points.length;i++){let a=route.points[i-1],b=route.points[i],dx=b[0]-a[0],dz=b[1]-a[1],l2=dx*dx+dz*dz,u=clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dz)/l2,0,1),q=[a[0]+u*dx,a[1]+u*dz],d=Math.hypot(p[0]-q[0],p[1]-q[1]);if(d<best.d)best={d,q}}return best}
const signNames=['WARUNG KOPI','TOKO SEMBAKO','BENGKEL','KEDAI MAKAN','TOKO BUKU','KUNINGAN MART','NASI KUNING','KEDAI TEH'];
function signTexture(t,idx){return cvtex(512,128,(c,w,h)=>{c.fillStyle=['#51413a','#40644d','#c8ac68','#354d5a'][idx%4];c.fillRect(0,0,w,h);c.fillStyle='#eae4cf';c.fillRect(6,6,w-12,3);c.fillRect(6,h-9,w-12,3);c.font='bold 46px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(t,w/2,h/2);})}
function streetDetails(){
 const group=new T.Group();scene.add(group);let shops=0;
 for(const b of city.buildings){let p=b.points,h=buildingHeight(b);if(h<2.4||b.type==='mosque'||shops>=32)continue;let best;
 for(let i=0;i<p.length;i++){let a=p[i],z=p[(i+1)%p.length],m=[(a[0]+z[0])/2,(a[1]+z[1])/2],nr=nearestRoute(m),l=Math.hypot(a[0]-z[0],a[1]-z[1]);if(l>3.4&&nr.d>5&&nr.d<14&&(!best||nr.d<best.d))best={...nr,m,l,a,z}}
 if(!best)continue;
 const {m,l,q}=best,dx=q[0]-m[0],dz=q[1]-m[1],norm=Math.hypot(dx,dz);if(norm<2)continue;
 const o=new T.Group();o.position.set(m[0]+dx/norm*.11,0,m[1]+dz/norm*.11);o.rotation.y=Math.atan2(dx,dz);group.add(o);let w=Math.min(6.4,l*.77);
 const door=mesh(new T.PlaneGeometry(w*.77,2.48),mat(0x404d49,.75),o);door.position.set(0,1.26,.04);
 const win=mesh(new T.PlaneGeometry(w*.7,1.5),new T.MeshStandardMaterial({color:0x708985,roughness:.25,metalness:.12}),o);win.position.set(0,1.58,.06);
 const sign=mesh(new T.PlaneGeometry(w,.76),new T.MeshStandardMaterial({map:signTexture(signNames[shops%signNames.length],shops),roughness:.87}),o);sign.position.set(0,2.78,.08);
 let awn=mesh(new T.BoxGeometry(w+.12,.12,1),mat(shops%3===0?0x7f4740:shops%3===1?0x627e65:0x9b8965),o);awn.position.set(0,2.5,.39);awn.rotation.x=-.08;shops++;
 }
 // Street food zone near the Taman Kota landmark. Illustrative placements, not actual businesses.
 const park=city.landmarks.find(l=>l.name==='Taman Kota')?.point||[-3,127];const plaza=mesh(new T.PlaneGeometry(28,14),mat(0xa5a18c));plaza.rotation.x=-Math.PI/2;plaza.position.set(park[0],.021,park[1]); 
 for(let i=0;i<5;i++){let g=foodCart();g.position.set(park[0]-11+i*4.5,.03,park[1]+4);g.rotation.y=Math.PI*.95;scene.add(g);for(let j=0;j<2;j++){let stool=mesh(new T.BoxGeometry(.44,.43,.44),mat(0x715239));stool.position.set(g.position.x+j*.68-.3,.22,g.position.z-2.1)}}
}
function buildRoute(){
 // Real Siliwangi way geometries, joined through OSM connector nodes; direction as mapped.
 let ids=['533768481','620522418','620522412','533768465','533768520','533768463'],pts=[];
 for(let id of ids){let w=city.roads.find(r=>r.id===id);if(!w)continue;let q=w.points.slice();if(id==='533768520')q.reverse();if(pts.length&&Math.hypot(pts.at(-1)[0]-q[0][0],pts.at(-1)[1]-q[0][1])<.5)q.shift();pts.push(...q)}
 // Trim to scene bounds, remove any coincident points.
 pts=pts.filter(p=>p[0]<480&&p[0]>-480&&p[1]<480&&p[1]>-480).filter((p,i,a)=>!i||Math.hypot(p[0]-a[i-1][0],p[1]-a[i-1][1])>.3);
 if(pts.length<4)throw Error('Koridor Siliwangi tidak ditemukan pada snapshot OSM');
 route=routeFrom(pts);
}
function makeSignal(){
 const s=route.total*.84;signalPose=sampleRoute(route,s);let yaw=signalPose.yaw;const group=new T.Group();group.rotation.y=yaw;group.position.set(signalPose.x,0,signalPose.z);scene.add(group);
 const crossing=mat(0xebe6cb);for(let i=0;i<8;i++){let z=mesh(new T.BoxGeometry(.64,.012,3.7),crossing,group);z.position.set(-3.45+i*.98,.07,0)}
 const polemat=mat(0x505951,.44,.45),housing=mat(0x192622);
 for(const x of [-5.2,5.2]){const pole=mesh(new T.CylinderGeometry(.08,.1,4.6,10),polemat,group);pole.position.set(x,2.3,-1.7);const body=mesh(new T.BoxGeometry(.36,1.05,.25),housing,group);body.position.set(x,4,-1.7);
  const set=[];for(let i=0;i<3;i++){let m=new T.MeshStandardMaterial({color:[0xbf2922,0xd5ac26,0x37a24c][i],emissive:[0x97221d,0xba8d16,0x39c362][i],emissiveIntensity:0,roughness:.4});let l=mesh(new T.SphereGeometry(.132,12,8),m,group);l.scale.z=.34;l.position.set(x,4.31-i*.31,-1.852);set.push(m)}lamps.push(set)
 }
 return s;
}
function normalizedCar(model){let g=new T.Group(),m=model.clone(true),b=new T.Box3().setFromObject(m),s=b.getSize(V()),c=b.getCenter(V()),f=4.55/s.z;m.scale.setScalar(f);m.position.set(-c.x*f,-b.min.y*f,-c.z*f);g.add(m);g.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=true}});return g}
const shadowTex=cvtex(128,128,(c,w,h)=>{let g=c.createRadialGradient(w/2,h/2,8,w/2,h/2,61);g.addColorStop(0,'rgba(0,0,0,.62)');g.addColorStop(.5,'rgba(0,0,0,.30)');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(0,0,w,h)});
function blobShadow(parent,kind){const shadow=mesh(new T.PlaneGeometry(kind==='car'?3.1:1.1,kind==='car'?5.2:2.5),new T.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false}),parent);shadow.rotation.x=-Math.PI/2;shadow.position.y=.014}
function makeAgents(){
 for(const g of agents)scene.remove(g);agents=[];
 traffic=createTraffic(route,{count:Number($('density').value),signalAt:route.total*.84,speed:9.7});traffic.green=Number($('green').value);traffic.red=Number($('red').value);
 for(const a of traffic.agents){let g=a.kind==='car'?normalizedCar(carPrototype):twoWheeler(a.kind,[0xc44932,0x567d82,0x707782,0x41484b][a.id%4]);g.position.y=.06;blobShadow(g,a.kind);agents.push(g);scene.add(g)}
 records=[];lastSample=0;drawMetrics();updateAgents(0);
}
function updateAgents(dt){
 for(const a of traffic.agents){let g=agents[a.id],p=sampleRoute(route,a.s,-1.7);g.position.set(p.x,.06,p.z);g.rotation.y=p.yaw;g.userData.wheels?.forEach(w=>w.rotateX(a.v*dt/.32));}
}
function createPeople(){
 for(let i=0;i<16;i++){const g=pedestrian([0xad795d,0x618e88,0x5b667f,0x817560,0x9d9b83][i%5]);scene.add(g);pedestrians.push({g,s:route.total*.55+i*5.5,dir:i%2?1:-1,side:i%2?5.0:-5.0,phase:rng(i)*6,cross:i>12})}
}
function updatePeople(dt){
 for(const p of pedestrians){if(p.cross){let phase=traffic.elapsed%(traffic.green+traffic.red+3),a=clamp((phase-traffic.green-3)/Math.max(4,traffic.red-2),0,1);let start=p.side<0?-5.3:5.3,end=-start,x=start+(end-start)*a;const t=sampleRoute(route,traffic.signalAt+(p.phase-3)*.5,x);p.g.position.set(t.x,.07,t.z);p.g.rotation.y=t.yaw+(start<0?-Math.PI/2:Math.PI/2);animateWalk(p.g,clock+p.phase,traffic.phase==='red'&&a<1?1:0)}else{p.s+=p.dir*dt*.85;if(p.s<route.total*.54)p.dir=1;if(p.s>route.total*.97)p.dir=-1;let t=sampleRoute(route,p.s,p.side);p.g.position.set(t.x,.07,t.z);p.g.rotation.y=t.yaw+(p.dir<0?Math.PI:0);animateWalk(p.g,clock+p.phase)}}
}
async function loadTrees(loader){
 // Reuse exactly the optimized Ciremai tree asset with independent transforms; limit nearby copies.
 const tree=(await loader.loadAsync(worldAssetURL('jacaranda-tree.glb'))).scene,box=new T.Box3().setFromObject(tree),height=box.getSize(V()).y;
 const park=city.landmarks.find(l=>l.name==='Taman Kota')?.point||[-3,127];const corners=[[-14,-11],[-9,-16],[14,-9],[20,5],[-18,7],[11,10]];
 for(let i=0;i<corners.length;i++){let tr=tree.clone(true),h=7+rng(i+100)*3;tr.scale.setScalar(h/height);tr.position.set(park[0]+corners[i][0],-box.min.y*h/height,park[1]+corners[i][1]);tr.rotation.y=rng(i+33)*6.28;scene.add(tr);tr.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=true}})}
 // Distant impostors are the alpha cutout of that same real tree, not low-poly spheres.
 const tex=await new T.TextureLoader().loadAsync(worldAssetURL('tree-impostor.png'));tex.colorSpace=T.SRGBColorSpace;
 const sm=new T.SpriteMaterial({map:tex,depthWrite:false,transparent:true,alphaTest:.35});
 for(let i=0;i<20;i++){let p=sampleRoute(route,25+i*(route.total-50)/20,(i%2?1:-1)*(8.5+rng(i)*2));let o=new T.Sprite(sm);let h=5+rng(i+32)*5;o.position.set(p.x,h/2,p.z);o.scale.set(h,h,1);scene.add(o)}
}
function setMode(m){mode=m;['street','overview','ride'].forEach(id=>$(id).classList.toggle('active',id===m));controls.enabled=m!=='ride';
 const pose=sampleRoute(route,route.total*.68,-.4);if(m==='overview'){scene.background=new T.Color(0xa5b4ad);cam.near=5;cam.updateProjectionMatrix();scene.fog.density=.0006;cam.position.set(355,550,575);controls.target.set(0,0,0);$('viewTitle').textContent='Pusat Kota Kuningan';$('viewDetail').textContent='Peta nyata · 1 km × 1 km (sekitar)'}
 else if(m==='street'){scene.background=citySky||new T.Color(0xbdc7bc);cam.near=.25;cam.updateProjectionMatrix();scene.fog.density=.00115;const from=sampleRoute(route,route.total*.72,-1.7),t=sampleRoute(route,route.total*.91,-1.0);cam.position.set(from.x,3.2,from.z);controls.target.set(t.x,1.55,t.z);$('viewTitle').textContent='Jalan Siliwangi';$('viewDetail').textContent='Seret untuk melihat sekitar · geometri OSM'}
 else{scene.background=citySky||new T.Color(0xbdc7bc);cam.near=.25;cam.updateProjectionMatrix();scene.fog.density=.00115;const a=traffic.agents.find(x=>x.kind==='car'&&x.s>route.total*.5)||traffic.agents[0];rideId=a.id;const p=sampleRoute(route,a.s,-1.7);cam.position.set(p.x-Math.sin(p.yaw)*8,3.6,p.z-Math.cos(p.yaw)*8);$('viewTitle').textContent='Ikuti kendaraan';$('viewDetail').textContent='Perspektif perjalanan · model Teslaroy'}
 controls.update();
}
function drawMap(){let c=$('map'),x=c.getContext('2d'),w=c.width,h=c.height,f=p=>[w/2+p[0]/5.2,h/2+p[1]/5.2];x.fillStyle='#172924';x.fillRect(0,0,w,h);x.strokeStyle='#455d55';x.lineWidth=1;
 for(const r of city.roads){x.beginPath();r.points.forEach((p,i)=>{let q=f(p);i?x.lineTo(...q):x.moveTo(...q)});x.stroke()}
 x.strokeStyle='#c4e9a2';x.lineWidth=2;x.beginPath();route.points.forEach((p,i)=>{let q=f(p);i?x.lineTo(...q):x.moveTo(...q)});x.stroke();for(const a of traffic.agents){let q=sampleRoute(route,a.s);x.fillStyle='#f4d9a2';x.beginPath();x.arc(...f([q.x,q.z]),2,0,7);x.fill()}}
function drawMetrics(){
 $('queue').textContent=traffic.queue;$('passed').textContent=traffic.passed;$('delay').textContent=(traffic.delay/traffic.agents.length).toFixed(1);const phase=traffic.phase,cy=traffic.elapsed%(traffic.green+traffic.red+3);$('phase').textContent={green:'Hijau',amber:'Kuning',red:'Merah'}[phase];$('lamp').style.background={green:'#74db73',amber:'#e2bf54',red:'#ef7164'}[phase];$('lamp').style.boxShadow='0 0 12px '+$('lamp').style.background;$('remaining').textContent=Math.ceil((phase==='green'?traffic.green:phase==='amber'?traffic.green+3:traffic.green+3+traffic.red)-cy)+' s';
 for(const set of lamps)set.forEach((m,i)=>m.emissiveIntensity=(i===(phase==='red'?0:phase==='amber'?1:2)?3:.07));
 const c=$('graph'),w=Math.max(180,c.clientWidth*2),h=200;if(c.width!==w)c.width=w;if(c.height!==h)c.height=h;const x=c.getContext('2d');x.fillStyle='#101e18';x.fillRect(0,0,w,h);x.strokeStyle='#3a5041';x.lineWidth=1;for(let i=1;i<=4;i++){x.beginPath();x.moveTo(24,i*38);x.lineTo(w-12,i*38);x.stroke()}x.strokeStyle='#d3e9a7';x.lineWidth=3;x.beginPath();let a=records.slice(-60);a.forEach((r,i)=>{let p=24+i*(w-36)/Math.max(1,59),y=h-18-r.queue/Math.max(1,traffic.agents.length)*(h-36);i?x.lineTo(p,y):x.moveTo(p,y)});x.stroke();drawMap()
}
function downloadCSV(){const body=['t_s,queue,passed,total_wait_s,signal,green_s,red_s',...records.map(r=>[r.time,r.queue,r.passed,r.delay,r.phase,r.green,r.red].join(','))].join('\n');const url=URL.createObjectURL(new Blob([body],{type:'text/csv'}));const a=document.createElement('a');a.href=url;a.download='PILAR-Kuningan-Mobilitas.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),500)}
function applyQuality(){quality=$('quality').value;const low=quality==='low'||(quality==='auto'&&innerWidth<700);renderer.shadowMap.enabled=!low;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.setPixelRatio(Math.min(devicePixelRatio,low?1:quality==='high'?1.6:1.25));resize()}
function resize(){const r=$('world').parentElement.getBoundingClientRect();renderer.setSize(r.width,r.height,false);cam.aspect=r.width/r.height;cam.updateProjectionMatrix()}
let last=performance.now(),acc=0,lastHUD=0;
function loop(now){requestAnimationFrame(loop);const dt=Math.min(.1,Math.max(0,(now-last)/1000));last=now;clock+=dt;frameMean+=dt;frames++;if(!paused){acc+=dt;while(acc>=1/30){stepTraffic(traffic,1/30);acc-=1/30}updateAgents(dt);updatePeople(dt);if(traffic.elapsed-lastSample>=1){lastSample=traffic.elapsed;records.push({time:Math.round(traffic.elapsed),queue:traffic.queue,passed:traffic.passed,delay:traffic.delay.toFixed(2),phase:traffic.phase,green:traffic.green,red:traffic.red});if(records.length>3600)records.shift()}}
 if(mode==='ride'){let a=traffic.agents[rideId]||traffic.agents[0],p=sampleRoute(route,a.s,-1.7),q=sampleRoute(route,a.s+12,-1.7),x=V(p.x-Math.sin(p.yaw)*8,3.6,p.z-Math.cos(p.yaw)*8);cam.position.lerp(x,1-Math.exp(-dt*4));cam.lookAt(q.x,1.2,q.z)}else controls.update();
 if(now-lastHUD>350){lastHUD=now;drawMetrics();$('fps').textContent=Math.round(frames/Math.max(.001,frameMean))+' FPS · WebGL 2 · Lokal';frames=0;frameMean=0}
 renderer.render(scene,cam)
}
async function boot(){
 renderer=new T.WebGLRenderer({canvas:$('world'),antialias:innerWidth>700,powerPreference:'high-performance'});renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.02;
 scene=new T.Scene();scene.background=new T.Color(0xbdc7bc);scene.fog=new T.FogExp2(0xb4c6bd,.00115);cam=new T.PerspectiveCamera(53,1,.25,1600);controls=new OrbitControls(cam,renderer.domElement);controls.enableDamping=true;controls.maxPolarAngle=Math.PI*.48;controls.minDistance=5;controls.maxDistance=780;
 const hemi=new T.HemisphereLight(0xe6eef0,0x677862,1.25);scene.add(hemi);daylight=new T.DirectionalLight(0xffe0ab,2.45);daylight.position.set(75,110,-96);daylight.target.position.set(135,0,0);daylight.castShadow=true;Object.assign(daylight.shadow.camera,{left:-105,right:105,top:105,bottom:-105,near:.5,far:270});daylight.shadow.mapSize.set(1024,1024);daylight.shadow.bias=-.00025;daylight.shadow.normalBias=.065;scene.add(daylight,daylight.target);
 const ground=mesh(new T.PlaneGeometry(1100,1100),mat(0xa5a98b));ground.rotation.x=-Math.PI/2;
 const map=await fetch('./data/kuningan.json');if(!map.ok)throw Error('Peta lokal tidak ditemukan');city=await map.json();$('coverage').textContent=city.roads.length+' ruas jalan · '+city.buildings.length+' tapak bangunan';buildRoute();
 loadText('Menata jalan dan bangunan…');let loader=new T.TextureLoader();let asphalt=await loader.loadAsync(worldAssetURL('asphalt_02-color.jpg'));asphalt.colorSpace=T.SRGBColorSpace;asphalt.wrapS=asphalt.wrapT=T.RepeatWrapping;asphalt.anisotropy=8;
 const groundTex=await loader.loadAsync(worldAssetURL('leafy_grass-color.jpg'));groundTex.colorSpace=T.SRGBColorSpace;groundTex.wrapS=groundTex.wrapT=T.RepeatWrapping;groundTex.repeat.set(180,180);ground.material.map=groundTex;ground.material.color.set(0x929d86);ground.material.needsUpdate=true;createRoads(asphalt);createBuildings();streetDetails();makeSignal();loadText('Memuat kendaraan dan vegetasi dari pustaka PILAR…');
 const gl=new GLTFLoader();carPrototype=(await gl.loadAsync(worldAssetURL('teslaroy-roadworthy.glb'))).scene;
 try{const hdr=await new RGBELoader().loadAsync(worldAssetURL('sky.hdr'));hdr.mapping=T.EquirectangularReflectionMapping;const pm=new T.PMREMGenerator(renderer);scene.environment=pm.fromEquirectangular(hdr).texture;scene.environmentIntensity=.58;citySky=hdr;scene.background=hdr;scene.backgroundIntensity=.85;scene.backgroundRotation.y=1.1;pm.dispose()}catch(e){console.warn('HDRI:',e.message)}
 await loadTrees(gl);createPeople();makeAgents();setMode('street');applyQuality();$('loading').hidden=true;requestAnimationFrame(loop)
}
for(const id of ['street','overview','ride'])$(id).addEventListener('click',()=>route&&setMode(id));
$('panelToggle').addEventListener('click',()=>{if(matchMedia('(max-width:900px)').matches){$('panel').classList.remove('closed');$('panel').classList.toggle('open')}else $('panel').classList.toggle('closed');requestAnimationFrame(()=>renderer&&resize())});$('panelClose').addEventListener('click',()=>$('panel').classList.remove('open'));
for(const id of ['green','red'])$(id).addEventListener('input',()=>{$(id+'Val').textContent=$(id).value;if(traffic)traffic[id]=Number($(id).value)});
$('density').addEventListener('change',()=>traffic&&makeAgents());$('reset').addEventListener('click',()=>traffic&&makeAgents());$('pause').addEventListener('click',()=>{paused=!paused;$('pause').textContent=paused?'Lanjut':'Jeda'});$('export').addEventListener('click',downloadCSV);$('quality').addEventListener('change',()=>renderer&&applyQuality());window.addEventListener('resize',()=>{if(matchMedia('(max-width:900px)').matches)$('panel').classList.remove('closed');renderer&&resize()});
boot().catch(e=>{console.error(e);loadText('Tidak dapat memuat kota: '+e.message+' · Coba Chrome/Edge dengan WebGL 2 dan buka melalui PILAR Hub.')});
