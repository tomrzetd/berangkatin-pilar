import {loadRijalFleet,makeRijalTraffic} from '../../../core/world/rijal-assets.mjs';
import {make125ZR,licensePlate,VEHICLE_PROFILES} from '../../../core/world/vehicles.mjs';
import {wetRoad,rainField,localReflectionProbe} from '../../../core/world/weather.mjs';
import {createVehicle,wheelAngles} from '../ciremai/vehicle-core.mjs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RGBELoader} from 'three/addons/loaders/RGBELoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {worldAssetURL} from '../../../core/world/assets.mjs';
import {smoothRoute,sampleRoute,createTraffic,stepTraffic,clamp,CITY_TRAFFIC_KINDS} from '../../../core/world/traffic.mjs';
import {CITY_LIMIT,FOOTPRINTS,NPC_LANE,ROAD_WIDTHS,createCityWorld,resetFreeVehicle,stepFreeVehicle,vehiclesMeet} from '../../../core/world/city-drive.mjs';
import {foodCart} from '../../../core/world/street-props.mjs';
const $=id=>document.getElementById(id),V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
let renderer,scene,cam,controls,city,traffic,route,carPrototype,carLodPrototype,rijalFleet,agents=[],lamps=[],records=[],lastSample=0,paused=false,mode='drive',clock=0,quality='auto',daylight,frameMean=0,frames=0,signalPose,citySky,roadMesh,roadMat,wetFX,rain,player,playerCar,playerVega,playerType='car',weather='clear',hemi,roadNormals,roadRough;
const state=createVehicle(),keys=new Set();let playerShell,playerWheels=[],world,probe,selection=null,selectionMarker,spawnPose=null,reflectionMaterials=[],mapBase,orbitYaw=0,orbitPitch=.36,orbitZoom=1,shadowStamp=0,lastShadowPos=V(1e6,0,0);let driveStep=0,driveLook=V(0,1,0),driveCam=0;
const rng=(n)=>{let x=Math.sin(n*127.1+311.7)*43758.5453;return x-Math.floor(x)};
const mat=(c,r=.8,m=0)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m});
const widths=ROAD_WIDTHS;
const loadText=t=>{$('loadText').textContent=t};
const vec=p=>V(p[0],0,p[1]);
function mesh(g,m,parent=scene){let o=new T.Mesh(g,m);o.receiveShadow=true;parent.add(o);return o}
function cvtex(w,h,draw){let c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t}
function facadeTex(base,roof=false){return cvtex(256,256,(c,w,h)=>{c.fillStyle=base;c.fillRect(0,0,w,h);for(let i=0;i<1200;i++){let g=Math.floor(rng(i)*80+90);c.fillStyle='rgba('+g+','+g+','+g+',.12)';c.fillRect(rng(1000+i)*w,rng(2000+i)*h,2+rng(i+3)*8,1+rng(i+7)*3)}if(roof){for(let y=0;y<h;y+=16){c.fillStyle='#382a2770';c.fillRect(0,y,w,2);for(let x=(y/16%2)*10;x<w;x+=20){c.fillRect(x,y,1,16)}}return}
 c.fillStyle='#61574955';c.fillRect(0,0,w,12);c.fillRect(0,h-18,w,18);c.fillStyle='#313e3b';c.fillRect(39,37,75,112);c.fillRect(147,37,75,112);for(let j=0;j<2;j++){let x=39+j*108;let grad=c.createLinearGradient(x,37,x+75,149);grad.addColorStop(0,'#99b4ab');grad.addColorStop(.52,'#526e70');grad.addColorStop(.54,'#3b5353');grad.addColorStop(1,'#273535');c.fillStyle=grad;c.fillRect(x+5,42,65,102);c.fillStyle='#bfb9aa';c.fillRect(x+34,42,3,102);c.fillRect(x+5,90,65,3);c.fillStyle='#ddd5ba';c.fillRect(x-5,146,85,7);c.fillStyle='#aaa492';c.fillRect(x-4,32,83,5);c.fillStyle='#423d35';c.fillRect(x-4,153,83,3)}c.fillStyle='#8b817966';c.fillRect(0,218,w,6);c.fillStyle='#eee0bd66';c.fillRect(0,225,w,3)});}
function batch(geos,m,cast=false){if(!geos.length)return;const merged=mergeGeometries(geos,false);if(merged){let o=mesh(merged,m);o.castShadow=cast}geos.forEach(g=>g.dispose());return merged?scene.children.at(-1):null}
function rectSegment(a,b,width,y){const dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz);if(l<.1)return null;const n=[-dz/l*width/2,dx/l*width/2];const pos=[a[0]+n[0],y,a[1]+n[1],a[0]-n[0],y,a[1]-n[1],b[0]-n[0],y,b[1]-n[1],a[0]+n[0],y,a[1]+n[1],b[0]-n[0],y,b[1]-n[1],b[0]+n[0],y,b[1]+n[1]];
 // Up-facing winding: road lighting must not use the underside normal.
 const fixed=[...pos.slice(0,3),...pos.slice(6,9),...pos.slice(3,6),...pos.slice(9,12),...pos.slice(15,18),...pos.slice(12,15)];
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(fixed,3));g.setAttribute('uv',new T.Float32BufferAttribute(Array.from({length:6},(_,i)=>[fixed[i*3]*.24,fixed[i*3+2]*.24]).flat(),2));g.setAttribute('normal',new T.Float32BufferAttribute(Array.from({length:6},()=>[0,1,0]).flat(),3));return g}
function roadJoint(p,width,y){
 const v=[],uv=[],n=[];for(let i=0;i<12;i++){const a=i*Math.PI/6,b=(i+1)*Math.PI/6;for(const [x,z] of [p,[p[0]+Math.cos(b)*width/2,p[1]+Math.sin(b)*width/2],[p[0]+Math.cos(a)*width/2,p[1]+Math.sin(a)*width/2]]){v.push(x,y,z);uv.push(x*.24,z*.24);n.push(0,1,0)}}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));return g
}
function clip(a,b,R=506){let p=a.slice(),q=b.slice(),dx=q[0]-p[0],dz=q[1]-p[1],lo=0,hi=1;for(const [v,w] of [[-dx,p[0]+R],[dx,R-p[0]],[-dz,p[1]+R],[dz,R-p[1]]]){if(Math.abs(v)<1e-9){if(w<0)return null;continue}let r=w/v;if(v<0)lo=Math.max(lo,r);else hi=Math.min(hi,r)}if(lo>hi)return null;return [[p[0]+lo*dx,p[1]+lo*dz],[p[0]+hi*dx,p[1]+hi*dz]]}
function createRoads(asphalt){
 const dark=new T.MeshStandardMaterial({color:0xc1bfb8,map:asphalt,normalMap:roadNormals,roughnessMap:roadRough,normalScale:new T.Vector2(.72,.72),roughness:.92,side:T.DoubleSide}),walk=mat(0x8e8a7e),white=mat(0xe6e1cd),roads=[],walks=[],marks=[];
 for(const rd of city.roads){let w=widths[rd.type]||4;for(const pt of rd.points){if(Math.abs(pt[0])<506&&Math.abs(pt[1])<506){roads.push(roadJoint(pt,w,.035));if(w>=4.8)walks.push(roadJoint(pt,w+2.7,.019));}}for(let i=1;i<rd.points.length;i++){let clipped=clip(rd.points[i-1],rd.points[i]);if(!clipped)continue;let [a,b]=clipped,l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<.15)continue;
 roads.push(rectSegment(a,b,w,.035));if(w>=4.8)walks.push(rectSegment(a,b,w+2.7,.019));if(w>=6&&rd.oneway!=='yes'){let dx=(b[0]-a[0])/l,dz=(b[1]-a[1])/l;for(let s=2;s+2<l;s+=9)marks.push(rectSegment([a[0]+dx*s,a[1]+dz*s],[a[0]+dx*(s+3),a[1]+dz*(s+3)],.11,.045))}
 }}
 roadMat=dark;roadMesh=batch(roads.filter(Boolean),dark);wetFX=wetRoad(renderer,scene,roadMat);batch(walks.filter(Boolean),walk);// Clear illustrative lane boundary even on mapped one-way segments, with no external textures.
 for(let d=6;d<route.total-4;d+=9){let a=sampleRoute(route,d),b=sampleRoute(route,d+3);marks.push(rectSegment([a.x,a.z],[b.x,b.z],.105,.063))}
 batch(marks.filter(Boolean),white);
}
function bounds(p){let xs=p.map(a=>a[0]),zs=p.map(a=>a[1]);return {minx:Math.min(...xs),maxx:Math.max(...xs),minz:Math.min(...zs),maxz:Math.max(...zs)}}
const wallcolors=['#b4a58d','#8c9c91','#b6a78f','#b8baad','#97998a','#b58d73'],roofcolors=['#92634d','#77776c','#91594b','#ad8e6a','#70746b'];
function buildingHeight(b){if(b.height>0)return clamp(b.height,2.6,35);if(b.type==='mosque')return 12;return 3.4+Math.floor(rng(+b.id)*2)*3.1}
function distantTerrain(){const g=new T.PlaneGeometry(3600,3100,92,80);g.rotateX(-Math.PI/2);g.translate(-1800,-7,-1450);const p=g.attributes.position,c=[];const col=new T.Color();for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),r=Math.hypot((x+2040)/1350,(z+1600)/1120),cone=Math.max(0,1-r),ridge=Math.sin(x*.026+Math.sin(z*.007)*2)*24+Math.sin(z*.019)*20;let h=Math.max(0,Math.pow(cone,1.65)*760+ridge*Math.min(cone*2,1));if(Math.abs(x)<590&&Math.abs(z)<590)h=0;p.setY(i,h-8);col.setHSL(.31+.035*Math.sin(z*.004),.23+.09*Math.sin(x*.007),.22+Math.min(.18,h*.00032));c.push(col.r,col.g,col.b)}g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.computeVertexNormals();let o=mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:1}));o.castShadow=false;o.receiveShadow=false}
function createBuildings(){
 const geoBy=Array.from({length:wallcolors.length},()=>[[],[]]),walls=wallcolors.map(c=>{const tex=facadeTex(c);return new T.MeshStandardMaterial({map:tex,bumpMap:tex,bumpScale:.025,roughness:.88,side:T.DoubleSide})}),roofs=roofcolors.map(c=>new T.MeshStandardMaterial({map:facadeTex(c,true),roughness:.95,side:T.DoubleSide}));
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
function roofDetail(){
 const tiles=mat(0x815c48,.93);tiles.map=facadeTex('#9b644b',true);const geo=[];
 for(const b of city.buildings){if(geo.length>105||b.points.length<4||b.type==='mosque')continue;const q=bounds(b.points),cx=(q.minx+q.maxx)/2,cz=(q.minz+q.maxz)/2,w=q.maxx-q.minx,d=q.maxz-q.minz;if(w<3||d<3||w>16||d>18||nearestRoute([cx,cz]).d>35)continue;
 let area=0;for(let i=0;i<b.points.length;i++){const a=b.points[i],z=b.points[(i+1)%b.points.length];area+=a[0]*z[1]-z[0]*a[1]}if(Math.abs(area/2)/(w*d)<.84)continue;
 const y=buildingHeight(b)+.045,h=Math.min(w,d)*.24,a=[cx-w*.5,y,cz-d*.5],bb=[cx+w*.5,y,cz-d*.5],c=[cx+w*.5,y,cz+d*.5],e=[cx-w*.5,y,cz+d*.5],r=[cx,y+h,cz-Math.max(0,d-w)*.32],t=[cx,y+h,cz+Math.max(0,d-w)*.32];
 const ps=[a,r,bb,bb,r,t,bb,t,c,c,t,e,e,t,r,e,r,a].flat(),g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(ps,3));g.setAttribute('uv',new T.Float32BufferAttribute(Array.from({length:ps.length/3},(_,i)=>[ps[i*3]*.3,ps[i*3+2]*.3]).flat(),2));g.computeVertexNormals();geo.push(g);
 }tiles.side=T.DoubleSide;batch(geo,tiles,true);
}
function streetDetails(){
 const group=new T.Group();scene.add(group);let shops=0;
 for(const b of city.buildings){let p=b.points,h=buildingHeight(b);if(h<2.4||b.type==='mosque'||shops>=45)continue;let best;
 for(let i=0;i<p.length;i++){let a=p[i],z=p[(i+1)%p.length],m=[(a[0]+z[0])/2,(a[1]+z[1])/2],nr=nearestRoute(m),l=Math.hypot(a[0]-z[0],a[1]-z[1]);if(l>3.4&&nr.d>5&&nr.d<14&&(!best||nr.d<best.d))best={...nr,m,l,a,z}}
 if(!best)continue;
 const {m,l,q}=best,dx=q[0]-m[0],dz=q[1]-m[1],norm=Math.hypot(dx,dz);if(norm<2)continue;
 const o=new T.Group();o.position.set(m[0]+dx/norm*.11,0,m[1]+dz/norm*.11);o.rotation.y=Math.atan2(dx,dz);group.add(o);let w=Math.min(6.4,l*.77);
 const door=mesh(new T.PlaneGeometry(w*.77,2.48),mat(0x404d49,.75),o);door.position.set(0,1.26,.04);
 const win=mesh(new T.PlaneGeometry(w*.7,1.5),new T.MeshStandardMaterial({color:0x708985,roughness:.25,metalness:.12}),o);win.position.set(0,1.58,.06);
 const sign=mesh(new T.PlaneGeometry(w,.76),new T.MeshStandardMaterial({map:signTexture(signNames[shops%signNames.length],shops),roughness:.87}),o);sign.position.set(0,2.78,.08);
 let awn=mesh(new T.BoxGeometry(w+.12,.12,1),mat(shops%3===0?0x7f4740:shops%3===1?0x627e65:0x9b8965),o);awn.position.set(0,2.5,.39);awn.rotation.x=-.08;for(let i of [-1,1]){const post=mesh(new T.BoxGeometry(.08,2.4,.08),mat(0x746f61,.5,.3),o);post.position.set(i*w*.48,1.2,.82);const q=o.localToWorld(post.position.clone());world.addBox(q.x,q.z,.11,.11,0,'Tiang toko');}const trim=mesh(new T.BoxGeometry(w,.08,.13),mat(0xd1cdb9),o);trim.position.set(0,1.0,.11);shops++;
 }
 // Repeated luminaire geometry, curbs and roadside greenery along the corridor.
 const poles=[],heads=[],curbs=[],poleM=mat(0x63716a,.45,.48),headM=mat(0xb4ab87,.38,.35),curbM=mat(0xb0aa9b);
 for(let s=8;s<route.total-8;s+=33){let p=sampleRoute(route,s,s%2?5.1:-5.1);let g=new T.CylinderGeometry(.045,.09,5.1,8);g.translate(p.x,2.55,p.z);poles.push(g);world.addBox(p.x,p.z,.12,.12,0,'Tiang lampu');let h=new T.BoxGeometry(.33,.12,.66);h.rotateY(p.yaw);h.translate(p.x,5.1,p.z);heads.push(h)}
 for(let s=12;s<route.total-4;s+=4){for(let l of [-4.02,4.02]){const a=sampleRoute(route,s,l),b=sampleRoute(route,s+3.8,l);const nr=world.nearest((a.x+b.x)/2,(a.z+b.z)/2,8);if(nr&&nr.d<nr.width/2-.15)continue;let g=new T.BoxGeometry(.17,.18,Math.hypot(a.x-b.x,a.z-b.z));g.rotateY(Math.atan2(b.x-a.x,b.z-a.z));g.translate((a.x+b.x)/2,.12,(a.z+b.z)/2);curbs.push(g)}}
 batch(poles,poleM);batch(heads,headM);batch(curbs,curbM);
 // Street food zone near the Taman Kota landmark. Illustrative placements, not actual businesses.
 const park=city.landmarks.find(l=>l.name==='Taman Kota')?.point||[-3,127];const plaza=mesh(new T.PlaneGeometry(28,14),mat(0xa5a18c));plaza.rotation.x=-Math.PI/2;plaza.position.set(park[0],.021,park[1]); 
 for(let i=0;i<5;i++){let g=foodCart();g.position.set(park[0]-11+i*4.5,.03,park[1]+4);g.rotation.y=Math.PI*.95;scene.add(g);world.addBox(g.position.x,g.position.z,1.35,.75,g.rotation.y,'Angkringan');for(let j=0;j<2;j++){let stool=mesh(new T.BoxGeometry(.44,.43,.44),mat(0x715239));stool.position.set(g.position.x+j*.68-.3,.22,g.position.z-2.1);world.addBox(stool.position.x,stool.position.z,.25,.25,0,'Bangku')}}
}
function buildRoute(){
 // Real Siliwangi way geometries, joined through OSM connector nodes; direction as mapped.
 let ids=['533768481','620522418','620522412','533768465','533768520','533768463'],pts=[];
 for(let id of ids){let w=city.roads.find(r=>r.id===id);if(!w)continue;let q=w.points.slice();if(id==='533768520')q.reverse();if(pts.length&&Math.hypot(pts.at(-1)[0]-q[0][0],pts.at(-1)[1]-q[0][1])<.5)q.shift();pts.push(...q)}
 // Trim to scene bounds, remove any coincident points.
 pts=pts.filter(p=>p[0]<480&&p[0]>-480&&p[1]<480&&p[1]>-480).filter((p,i,a)=>!i||Math.hypot(p[0]-a[i-1][0],p[1]-a[i-1][1])>.3);
 if(pts.length<4)throw Error('Koridor Siliwangi tidak ditemukan pada snapshot OSM');
 route=smoothRoute(pts);
}
function makeSignal(){
 const s=route.total*.84;signalPose=sampleRoute(route,s);let yaw=signalPose.yaw;const group=new T.Group();group.rotation.y=yaw;group.position.set(signalPose.x,0,signalPose.z);scene.add(group);
 const crossing=mat(0xebe6cb);for(let i=0;i<8;i++){let z=mesh(new T.BoxGeometry(.64,.012,3.7),crossing,group);z.position.set(-3.45+i*.98,.07,0)}
 const polemat=mat(0x505951,.44,.45),housing=mat(0x192622);
 for(const x of [-5.2,5.2]){const pole=mesh(new T.CylinderGeometry(.08,.1,4.6,10),polemat,group);pole.position.set(x,2.3,-1.7);const q=group.localToWorld(pole.position.clone());world.addBox(q.x,q.z,.13,.13,0,'Lampu lalu lintas');const body=mesh(new T.BoxGeometry(.36,1.05,.25),housing,group);body.position.set(x,4,-1.7);
  const set=[];for(let i=0;i<3;i++){let m=new T.MeshStandardMaterial({color:[0xbf2922,0xd5ac26,0x37a24c][i],emissive:[0x97221d,0xba8d16,0x39c362][i],emissiveIntensity:0,roughness:.4});let l=mesh(new T.SphereGeometry(.132,12,8),m,group);l.scale.z=.34;l.position.set(x,4.31-i*.31,-1.852);set.push(m)}lamps.push(set)
 }
 return s;
}
function normalizedCar(model){let g=new T.Group(),m=model.clone(true),b=new T.Box3().setFromObject(m),s=b.getSize(V()),c=b.getCenter(V()),f=4.55/s.z;m.scale.setScalar(f);m.position.set(-c.x*f,-b.min.y*f,-c.z*f);g.add(m);g.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=true}});return g}
const shadowTex=cvtex(128,128,(c,w,h)=>{let g=c.createRadialGradient(w/2,h/2,8,w/2,h/2,61);g.addColorStop(0,'rgba(0,0,0,.62)');g.addColorStop(.5,'rgba(0,0,0,.30)');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(0,0,w,h)});
function blobShadow(parent,kind){const shadow=mesh(new T.PlaneGeometry(kind==='car'?3.1:1.1,kind==='car'?5.2:2.5),new T.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false}),parent);shadow.rotation.x=-Math.PI/2;shadow.position.y=.014}
// Share each paint material across NPCs; never alter the original player Teslaroy.
const trafficPaints=[0x9fa7af,0x26343c,0x862c30,0x204d88,0xc8c6bd,0x535752],paintCache=new Map();
function makeTrafficCar(a){
 const custom=rijalFleet&&makeRijalTraffic(rijalFleet,a.id);if(custom)return custom;
 const g=new T.Group(),color=trafficPaints[a.id%trafficPaints.length];g.name='Traffic car '+a.id;g.userData.trafficKind='car';g.userData.wheels=[];g.userData.lowWheels=[];
 const tint=m=>{if(m.name!=='PILAR deep metallic teal')return m;const key=color+'|'+m.uuid;if(!paintCache.has(key)){const paint=m.clone();paint.color.setHex(color);paint.name='Traffic paint '+color.toString(16);paintCache.set(key,paint)}return paintCache.get(key)};
 const add=(proto,list)=>{const o=normalizedCar(proto);o.traverse(n=>{if(n.isMesh)n.material=Array.isArray(n.material)?n.material.map(tint):tint(n.material);if(/^Wheel(Front|Rear)[LR]$/.test(n.name))list.push(n)});g.add(o);return o};
 g.userData.near=add(carPrototype,g.userData.wheels);g.userData.far=carLodPrototype?add(carLodPrototype,g.userData.lowWheels):null;if(g.userData.far)g.userData.far.visible=false;
 return g
}
function npcPose(a,s=a.s){return {...sampleRoute(route,s,NPC_LANE),footprint:FOOTPRINTS.car,kind:'Kendaraan lain'}}
function npcVolumes(){return traffic?traffic.agents.map(a=>npcPose(a)):[]}
function playerVolume(){return {...state,footprint:FOOTPRINTS[playerType],kind:'Kendaraan pemain'}}
function npcBlocked(a,s){
 const p=npcPose(a,s);
 const v=player?playerVolume():null;if(v)v.footprint={halfWidth:v.footprint.halfWidth+.13,halfLength:v.footprint.halfLength+1.1};return !!world.hit(p,FOOTPRINTS.car,v?[v]:[]);
}
function makeAgents(){
 for(const g of agents)scene.remove(g);agents=[];
 traffic=createTraffic(route,{count:Number($('density').value),signalAt:route.total*.84,speed:9.7,kinds:CITY_TRAFFIC_KINDS});traffic.green=Number($('green').value);traffic.red=Number($('red').value);
 // Reset density without spawning through the player or a building.
 const placed=[];for(const a of traffic.agents){const origin=a.s;let did=false;for(const off of [0,5,-5,10,-10,15,-15,20,-20]){
  const s=clamp(origin+off,2.5,route.total-3),p=npcPose(a,s);
  if(!world.hit(p,FOOTPRINTS.car,[...placed,...(player?[playerVolume()]:[])])){a.s=s;placed.push(p);did=true;break}
 }if(!did){a.s=origin;a.inactive=true}}
 traffic.agents=traffic.agents.filter(a=>!a.inactive);traffic.agents.forEach((a,i)=>a.id=i);
 for(const a of traffic.agents){let g=makeTrafficCar(a);g.position.y=.06;blobShadow(g,'car');agents.push(g);scene.add(g)}
 records=[];lastSample=0;drawMetrics();updateAgents(0);
}
function updateTrafficLOD(){
 const limit=quality==='low'||quality==='auto'&&innerWidth<700?35:60;
 for(const g of agents){const d=g.userData;if(!d.far)continue;const dist=g.position.distanceTo(cam.position),useNear=d.near.visible?dist<limit+6:dist<limit-6;d.near.visible=useNear;d.far.visible=!useNear}
}
function updateAgents(dt){
 for(const a of traffic.agents){let g=agents[a.id],p=npcPose(a);g.position.set(p.x,.06,p.z);g.rotation.y=p.yaw;const data=g.userData;for(const w of [...data.wheels,...data.lowWheels])w.rotateX((w.userData.rollDir||1)*a.v*dt/(w.userData.rollRadius||.35));}
}
async function loadTrees(loader){
 // Reuse exactly the optimized Ciremai tree asset with independent transforms; limit nearby copies.
 const tree=(await loader.loadAsync(worldAssetURL('jacaranda-tree.glb'))).scene,box=new T.Box3().setFromObject(tree),height=box.getSize(V()).y;
 const park=city.landmarks.find(l=>l.name==='Taman Kota')?.point||[-3,127];const corners=[[-14,-11],[-9,-16],[14,-9],[20,5],[-18,7],[11,10]];
 for(let i=0;i<corners.length;i++){let tr=tree.clone(true),h=7+rng(i+100)*3;tr.scale.setScalar(h/height);tr.position.set(park[0]+corners[i][0],-box.min.y*h/height,park[1]+corners[i][1]);tr.rotation.y=rng(i+33)*6.28;scene.add(tr);world.addBox(tr.position.x,tr.position.z,.30,.30,0,'Pohon');tr.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=true}})}
 // Distant impostors are the alpha cutout of that same real tree, not low-poly spheres.
 const tex=await new T.TextureLoader().loadAsync(worldAssetURL('tree-impostor.png'));tex.colorSpace=T.SRGBColorSpace;
 const sm=new T.SpriteMaterial({map:tex,depthWrite:false,transparent:true,alphaTest:.35});
 for(let i=0;i<60;i++){let p=sampleRoute(route,25+i*(route.total-50)/60,(i%2?1:-1)*(8.5+rng(i)*2));let o=new T.Sprite(sm);let h=6+rng(i+32)*5;o.position.set(p.x,h/2,p.z);o.scale.set(h,h,1);scene.add(o);world.addBox(p.x,p.z,.23,.23,0,'Pohon')}
}
function resetDrive(p=null){
 driveStep=0;const start=sampleRoute(route,9);
 const target=p||spawnPose||world.placement(start.x,start.z,FOOTPRINTS[playerType],npcVolumes(),12)||world.placement(start.x,start.z,FOOTPRINTS[playerType],[],12);
 if(!target)return false;
 if(world.hit(target,FOOTPRINTS[playerType],npcVolumes())){setStatus('Lokasi belum bebas');return false}
 resetFreeVehicle(state,target,VEHICLE_PROFILES[playerType]);keys.clear();if(player)placePlayer(0,true);return true
}
const setStatus=t=>{$('driveStatus').textContent=t};
async function setupPlayer(){
 player=new T.Group();player.name='PILAR city player';scene.add(player);
 playerCar=normalizedCar(carPrototype);player.add(playerCar);
 playerCar.traverse(o=>{if(o.isMesh)o.castShadow=true});player.updateMatrixWorld(true);
 playerShell=new T.Group();playerShell.position.y=.55;playerCar.add(playerShell);player.updateMatrixWorld(true);
 const shell=playerCar.getObjectByName('teslaroadsterfix-1@teslaroy');if(shell)playerShell.attach(shell);
 const originals=new Map();playerCar.traverse(o=>{if(!o.isMesh)return;const change=m=>{
  if(!/metallic teal|glass|glazing|window|windshield|chrome|alloy rim/i.test(m.name))return m;
  if(!originals.has(m)){const n=m.clone();if(/metallic teal/i.test(m.name)){n.roughness=.23;n.metalness=.67;if(n.isMeshPhysicalMaterial){n.clearcoat=.88;n.clearcoatRoughness=.10}}n.envMapIntensity=1.05;originals.set(m,n);reflectionMaterials.push(n)}return originals.get(m)};
  o.material=Array.isArray(o.material)?o.material.map(change):change(o.material)
 });
 playerCar.traverse(o=>{if(/^Wheel(Front|Rear)[LR]$/.test(o.name)){
  const front=o.name.includes('Front'),side=Math.sign(o.getWorldPosition(V()).x);
  if(front){const f=o.parent.getWorldScale(V()).x,shift=-side*.145/f;o.position.x+=shift;for(const c of o.children)c.position.x-=shift}
  playerWheels.push({o,q:o.quaternion.clone(),front,side});
 }});
 licensePlate(playerShell,-2.29,-.02);blobShadow(playerCar,'car');
 playerVega=await make125ZR(worldAssetURL('125zr-pilar.glb'));if(playerVega.root.userData.fallback)$('vehicleType').querySelector('option[value="vega"]').textContent='125ZR · model cadangan';blobShadow(playerVega.root,'motor');player.add(playerVega.root);playerVega.root.visible=false;resetDrive();probe=localReflectionProbe(renderer,scene,reflectionMaterials,player);
}
function chooseVehicle(type){
 if(!player||!FOOTPRINTS[type])return;const prev=playerType;playerType=type;
 const p={x:state.x,z:state.z,yaw:state.yaw};
 if(!resetDrive(p)){playerType=prev;$('vehicleType').value=prev;setStatus('Ruang tidak cukup untuk kendaraan ini');return}
 playerCar.visible=type==='car';playerVega.root.visible=type==='vega';$('vehicleType').value=type;placePlayer(0,true)
}
function drivePhysics(dt){
 const near=world.nearest(state.x,state.z,8),onRoad=near&&near.d<=near.width/2,wet=weather==='rain'||weather==='fog';
 const dyn=npcVolumes();stepFreeVehicle(state,{mu:onRoad?(wet?.45:.8):wet?.27:.45,speedLimit:onRoad?18:6.5,gas:keys.has('w'),brake:keys.has('s'),hardBrake:keys.has(' '),left:keys.has('a'),right:keys.has('d')},dt,p=>world.hit(p,FOOTPRINTS[playerType],dyn));
}
function placePlayer(dt,snap=false){
 if(!player||!Number.isFinite(state.x))return;const yaw=state.yaw;
 player.position.set(state.x,.068,state.z);player.rotation.y=yaw;
 if(playerType==='vega')playerVega.animate({...state,traveled:state.wheelTravel});
 else{
  const [plus,minus]=wheelAngles(state.steer),spin=new T.Quaternion().setFromAxisAngle(V(1,0,0),state.wheelTravel/.35);
  for(const w of playerWheels){const angle=w.front?(w.side>0?plus:minus):0;w.o.quaternion.copy(new T.Quaternion().setFromAxisAngle(V(0,1,0),-angle)).multiply(w.q).multiply(spin);w.o.userData.steeringAngle=angle}
  playerShell.rotation.x=-state.pitch;playerShell.rotation.z=-state.roll;
 }
 if(mode!=='drive')return;
 const distance=playerType==='vega'?5.6:8.8,dir=V(Math.sin(yaw),0,Math.cos(yaw)),side=V(Math.cos(yaw),0,-Math.sin(yaw)),pos=V(state.x,0,state.z);
 const spin=driveCam===3?orbitYaw:driveCam===1?-.72+orbitYaw:orbitYaw,angle=yaw+spin,back=V(-Math.sin(angle),0,-Math.cos(angle)),r=distance*orbitZoom;
 const q=driveCam===2?pos.clone().addScaledVector(dir,playerType==='vega'?.67:1.8).add(V(0,playerType==='vega'?1.43:1.17,0)):pos.clone().addScaledVector(back,r*Math.cos(orbitPitch)).add(V(0,1.05+r*Math.sin(orbitPitch),0));
 const look=driveCam===2?pos.clone().addScaledVector(dir,24).add(V(0,1.1,0)):driveCam===0&&Math.abs(orbitYaw)<.03?pos.clone().addScaledVector(dir,Math.min(9,r*.85)).add(V(0,1.1,0)):pos.clone().add(V(0,.9,0));
 const a=snap?1:1-Math.exp(-dt*5.7);cam.position.lerp(q,a);driveLook.lerp(look,a);cam.lookAt(driveLook);const fov=driveCam===2?64:cam.aspect<.9?70:54;if(cam.fov!==fov){cam.fov=fov;cam.updateProjectionMatrix()}
}
function selectRoad(x,z,radius=12,flip=false){
 const p=world.placement(x,z,FOOTPRINTS[playerType],npcVolumes(),radius,flip);
 selection=p?{...p,clickX:x,clickZ:z,radius,flip}:null;
 $('putHere').disabled=!p;$('flipSpawn').disabled=!p;$('pickStatus').textContent=p?p.roadName+' · titik siap (lihat penanda)':'Pilih ruas jalan yang cukup lebar dan bebas kendaraan.';
 if(selectionMarker){selectionMarker.visible=!!p&&mode==='tour';if(p){selectionMarker.position.set(p.x,.105,p.z);selectionMarker.rotation.y=p.yaw}}
 return !!p
}
function putHere(){
 if(!selection)return false;const p={...selection};
 if(!resetDrive(p)){$('pickStatus').textContent='Titik terhalang sementara. Tunggu atau pilih ruas lain.';return false}
 spawnPose={x:p.x,z:p.z,yaw:p.yaw,roadName:p.roadName};
 driveCam=0;orbitYaw=0;orbitPitch=.36;orbitZoom=1;$('driveCamera').textContent='Chase';setMode('drive');selection=null;selectionMarker.visible=false;$('putHere').disabled=true;$('flipSpawn').disabled=true;$('pickStatus').textContent='Klik jalan di scene atau peta.';setStatus('Mulai dari '+p.roadName);drawMap();return true;
}
function setMode(m){
 mode=m;document.body.dataset.mode=m;['drive','tour'].forEach(id=>$(id).classList.toggle('active',id===m));controls.enabled=m==='tour';keys.clear();$('panel').classList.remove('open');
 if(selectionMarker)selectionMarker.visible=m==='tour'&&!!selection;cam.near=.2;cam.updateProjectionMatrix();
 if(m==='drive'){cam.fov=cam.aspect<.9?70:54;cam.updateProjectionMatrix();$('viewTitle').textContent='Kuningan · Drive';$('viewDetail').textContent='Berkendara bebas · WASD / sentuh';placePlayer(0,true);drawMap()}
 else{state.v=0;state.throttle=0;cam.fov=53;cam.updateProjectionMatrix();setTour($('savedView').value)}
}
function setTour(id){
 if(mode!=='tour')return;let title='Pusat Kota Kuningan',detail='Orbit / zoom · klik ruas jalan';
 if(id==='overview'){cam.position.set(335,480,525);controls.target.set(0,0,0)}
 else if(id==='siliwangi'){const p=sampleRoute(route,route.total*.72,-1.7),q=sampleRoute(route,route.total*.91,-1);cam.position.set(p.x,5,p.z);controls.target.set(q.x,1.5,q.z);title='Jalan Siliwangi'}
 else if(id==='driver'){const p=player.position;cam.position.set(p.x+7,6,p.z+10);controls.target.set(p.x,.9,p.z);title='Kamera kendaraan'}
 else{const l=city.landmarks.find(o=>o.name==='Taman Kota');const p=l?.point||[0,0];cam.position.set(p[0]+40,38,p[1]+65);controls.target.set(p[0],2,p[1]);title='Taman Kota'}
 $('viewTitle').textContent=title;$('viewDetail').textContent=detail;controls.update()
}
function moveTour(dt){
 const f=cam.getWorldDirection(V());f.y=0;f.normalize();const r=V(f.z,0,-f.x).negate(),speed=clamp(cam.position.y*.56,7,110)*dt;
 const delta=V();if(keys.has('w'))delta.add(f);if(keys.has('s'))delta.sub(f);if(keys.has('d'))delta.add(r);if(keys.has('a'))delta.sub(r);
 if(keys.has('q'))delta.y--;if(keys.has('e'))delta.y++;if(delta.lengthSq()>0){delta.normalize().multiplyScalar(speed);delta.y=clamp(cam.position.y+delta.y,2,650)-cam.position.y;cam.position.add(delta);controls.target.add(delta)}
 controls.update()
}
function setCityWeather(w){weather=w;$('weather').value=w;const wet=w==='rain'||w==='fog';wetFX?.set(w==='rain'?1:w==='fog'?.45:0);rain?.set(w==='rain');scene.background=w==='clear'?citySky||new T.Color(0xbdc7bc):new T.Color(0x9eafb7);scene.fog.color.set(w==='clear'?0xb4c6bd:0xa5b4ba);scene.fog.density=w==='fog'?.005:w==='rain'?.00165:.00048;daylight.intensity=w==='clear'?2.65:w==='cloud'?1.35:1.0;hemi.intensity=w==='clear'?1.2:1.45;if(roadMat)roadMat.color.set(wet?0x888d90:0xc1bfb8);renderer.shadowMap.needsUpdate=true}
const mapXY=(x,z,w=200,h=200)=>[w/2+x*w/1040,h/2+z*h/1040];
function drawMap(){
 const c=$('map'),x=c.getContext('2d'),w=c.width,h=c.height,f=p=>mapXY(p[0],p[1],w,h);
 if(!mapBase){mapBase=document.createElement('canvas');mapBase.width=w;mapBase.height=h;const b=mapBase.getContext('2d');b.fillStyle='#172924';b.fillRect(0,0,w,h);b.fillStyle='#3c5148';for(const o of city.buildings){b.beginPath();o.points.forEach((p,i)=>{let q=f(p);i?b.lineTo(...q):b.moveTo(...q)});b.closePath();b.fill()}b.strokeStyle='#82958b';b.lineWidth=1;for(const r of city.roads){b.beginPath();r.points.forEach((p,i)=>{let q=f(p);i?b.lineTo(...q):b.moveTo(...q)});b.stroke()}b.strokeStyle='#c4e9a2';b.lineWidth=1.6;b.beginPath();route.points.forEach((p,i)=>{let q=f(p);i?b.lineTo(...q):b.moveTo(...q)});b.stroke();for(const l of city.landmarks){let q=f(l.point);b.fillStyle='#74bfde';b.fillRect(q[0]-1.6,q[1]-1.6,3.2,3.2)}}
 x.drawImage(mapBase,0,0);for(const a of traffic.agents){let q=npcPose(a);x.fillStyle='#f4d9a2';x.beginPath();x.arc(...f([q.x,q.z]),2,0,7);x.fill()}
 if(player&&Number.isFinite(state.x)){const near=world.nearest(state.x,state.z,12);$('mapRoad').textContent=near?.road.name||'Jalan lokal';const q=f([state.x,state.z]);x.fillStyle='#f58c44';x.beginPath();x.arc(...q,4,0,7);x.fill();x.strokeStyle='#fff3d5';x.lineWidth=1;x.stroke();x.strokeStyle='#f58c44';x.lineWidth=2;x.beginPath();x.moveTo(...q);x.lineTo(q[0]+Math.sin(state.yaw)*7,q[1]+Math.cos(state.yaw)*7);x.stroke()}
 if(selection){const q=f([selection.x,selection.z]);x.strokeStyle='#d9f7a4';x.lineWidth=2;x.beginPath();x.arc(...q,5,0,7);x.stroke()}
}
function drawMetrics(){
 $('queue').textContent=traffic.queue;$('passed').textContent=traffic.passed;$('delay').textContent=(traffic.delay/Math.max(1,traffic.agents.length)).toFixed(1);const phase=traffic.phase,cy=traffic.elapsed%(traffic.green+traffic.red+3);$('phase').textContent={green:'Hijau',amber:'Kuning',red:'Merah'}[phase];$('lamp').style.background={green:'#74db73',amber:'#e2bf54',red:'#ef7164'}[phase];$('lamp').style.boxShadow='0 0 12px '+$('lamp').style.background;$('remaining').textContent=Math.ceil((phase==='green'?traffic.green:phase==='amber'?traffic.green+3:traffic.green+3+traffic.red)-cy)+' s';
 for(const set of lamps)set.forEach((m,i)=>m.emissiveIntensity=(i===(phase==='red'?0:phase==='amber'?1:2)?3:.07));
 const c=$('graph'),w=Math.max(180,c.clientWidth*2),h=200;if(c.width!==w)c.width=w;if(c.height!==h)c.height=h;const x=c.getContext('2d');x.fillStyle='#101e18';x.fillRect(0,0,w,h);x.strokeStyle='#3a5041';x.lineWidth=1;for(let i=1;i<=4;i++){x.beginPath();x.moveTo(24,i*38);x.lineTo(w-12,i*38);x.stroke()}x.strokeStyle='#d3e9a7';x.lineWidth=3;x.beginPath();let a=records.slice(-60);a.forEach((r,i)=>{let p=24+i*(w-36)/Math.max(1,59),y=h-18-r.queue/Math.max(1,traffic.agents.length)*(h-36);i?x.lineTo(p,y):x.moveTo(p,y)});x.stroke();drawMap()
}
function downloadCSV(){const body=['t_s,queue,passed,total_wait_s,signal,green_s,red_s',...records.map(r=>[r.time,r.queue,r.passed,r.delay,r.phase,r.green,r.red].join(','))].join('\n');const url=URL.createObjectURL(new Blob([body],{type:'text/csv'}));const a=document.createElement('a');a.href=url;a.download='PILAR-Kuningan-Mobilitas.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),500)}
function applyQuality(){quality=$('quality').value;const low=quality==='low'||(quality==='auto'&&innerWidth<700);renderer.shadowMap.enabled=!low;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;renderer.shadowMap.type=T.PCFSoftShadowMap;resize()}
function resize(){const r=$('world').parentElement.getBoundingClientRect();if(!r.width||!r.height)return;const low=quality==='low'||quality==='auto'&&innerWidth<700,limit=low?.9:quality==='high'?1.5:1.2,budget=low?550000:quality==='high'?2000000:1350000;renderer.setPixelRatio(Math.min(devicePixelRatio,limit,Math.sqrt(budget/(r.width*r.height))));renderer.setSize(r.width,r.height,false);cam.aspect=r.width/r.height;cam.updateProjectionMatrix()}
let last=performance.now(),acc=0,lastHUD=0;
function loop(now){
 requestAnimationFrame(loop);const realDt=Math.max(0,(now-last)/1000),dt=Math.min(.1,realDt);last=now;clock+=dt;frameMean+=realDt;frames++;
 if(!paused){acc+=dt;while(acc>=1/30){stepTraffic(traffic,1/30,{blocked:npcBlocked});acc-=1/30}updateAgents(dt);if(traffic.elapsed-lastSample>=1){lastSample=traffic.elapsed;records.push({time:Math.round(traffic.elapsed),queue:traffic.queue,passed:traffic.passed,delay:traffic.delay.toFixed(2),phase:traffic.phase,green:traffic.green,red:traffic.red});if(records.length>3600)records.shift()}}
 if(mode==='drive'){driveStep+=dt;while(driveStep>=1/120){drivePhysics(1/120);driveStep-=1/120}placePlayer(dt)}else moveTour(dt);
 updateTrafficLOD();rain?.update(cam.position,dt);
 if(now-lastHUD>350){lastHUD=now;drawMetrics();$('driveSpeed').textContent=Math.round(Math.abs(state.v)*3.6);$('driveSteer').textContent=(state.steer*180/Math.PI).toFixed(1)+'°';$('driveDistance').textContent=Math.round(state.traveled)+' m';setStatus(state.contact?'Terhalang · '+state.contact:state.v<-.04?'Mundur':'Manual');const near=world.nearest(state.x,state.z,12);if(mode==='drive'&&near){$('viewTitle').textContent=near.road.name||'Jalan lokal';}$('fps').textContent=Math.round(frames/Math.max(.001,frameMean))+' FPS · WebGL 2 · Lokal';frames=0;frameMean=0}
 const isDetail=quality==='high'||quality==='auto'&&innerWidth>=900;
 const center=mode==='drive'?player.position:controls.target;
 if(renderer.shadowMap.enabled&&now-shadowStamp>200&&center.distanceToSquared(lastShadowPos)>4){daylight.position.copy(center).add(V(65,90,-56));daylight.target.position.copy(center);renderer.shadowMap.needsUpdate=true;lastShadowPos.copy(center);shadowStamp=now}
 // Don't render planar and cube probe passes on the same frame.
 const planar=weather==='rain'&&isDetail&&mode==='drive';
 wetFX?.update(cam,now,.035,planar,[roadMesh,rain?.object,selectionMarker].filter(Boolean));
 probe?.update(now,player.position,mode==='drive'&&playerType==='car'&&isDetail&&!planar,[rain?.object,selectionMarker].filter(Boolean));
 renderer.render(scene,cam)
}
async function boot(){
 renderer=new T.WebGLRenderer({canvas:$('world'),antialias:innerWidth>700,powerPreference:'high-performance'});renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04;
 scene=new T.Scene();scene.background=new T.Color(0xbdc7bc);scene.fog=new T.FogExp2(0xb4c6bd,.00115);cam=new T.PerspectiveCamera(53,1,.25,4500);controls=new OrbitControls(cam,renderer.domElement);controls.enableDamping=true;controls.maxPolarAngle=Math.PI*.48;controls.minDistance=5;controls.maxDistance=850;controls.enablePan=true;controls.screenSpacePanning=true;
 hemi=new T.HemisphereLight(0xe6eef0,0x677862,1.25);scene.add(hemi);daylight=new T.DirectionalLight(0xffe0ab,2.45);daylight.position.set(75,110,-96);daylight.target.position.set(135,0,0);daylight.castShadow=true;Object.assign(daylight.shadow.camera,{left:-105,right:105,top:105,bottom:-105,near:.5,far:270});daylight.shadow.mapSize.set(1024,1024);daylight.shadow.bias=-.00025;daylight.shadow.normalBias=.065;scene.add(daylight,daylight.target);
 const ground=mesh(new T.PlaneGeometry(1100,1100),mat(0xa5a98b));ground.rotation.x=-Math.PI/2;
 const map=await fetch('./data/kuningan.json');if(!map.ok)throw Error('Peta lokal tidak ditemukan');city=await map.json();$('coverage').textContent=city.roads.length+' ruas jalan · '+city.buildings.length+' tapak bangunan';buildRoute();world=createCityWorld(city);
 loadText('Menata jalan dan bangunan…');let loader=new T.TextureLoader();let asphalt=await loader.loadAsync(worldAssetURL('asphalt_02-color.jpg'));asphalt.colorSpace=T.SRGBColorSpace;asphalt.wrapS=asphalt.wrapT=T.RepeatWrapping;asphalt.anisotropy=8;
 const groundTex=await loader.loadAsync(worldAssetURL('leafy_grass-color.jpg'));groundTex.colorSpace=T.SRGBColorSpace;groundTex.wrapS=groundTex.wrapT=T.RepeatWrapping;groundTex.repeat.set(180,180);ground.material.map=groundTex;ground.material.color.set(0x929d86);const gn=await loader.loadAsync(worldAssetURL('leafy_grass-normal.jpg'));gn.wrapS=gn.wrapT=T.RepeatWrapping;gn.repeat.set(180,180);ground.material.normalMap=gn;ground.material.normalScale.set(.6,.6);ground.material.needsUpdate=true;roadNormals=await loader.loadAsync(worldAssetURL('asphalt_02-normal.jpg'));roadRough=await loader.loadAsync(worldAssetURL('asphalt_02-rough.jpg'));for(const t of [roadNormals,roadRough]){t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;}createRoads(asphalt);distantTerrain();createBuildings();roofDetail();streetDetails();makeSignal();loadText('Memuat kendaraan dan vegetasi dari pustaka PILAR…');
 const gl=new GLTFLoader();carPrototype=(await gl.loadAsync(worldAssetURL('teslaroy-roadworthy.glb'))).scene;try{carLodPrototype=(await gl.loadAsync(worldAssetURL('teslaroy-traffic-lod.glb'))).scene}catch(e){console.warn('LOD kendaraan tidak tersedia; GLB utama dipakai',e.message)}
 try{const hdr=await new RGBELoader().loadAsync(worldAssetURL('sky.hdr'));hdr.mapping=T.EquirectangularReflectionMapping;const pm=new T.PMREMGenerator(renderer);scene.environment=pm.fromEquirectangular(hdr).texture;scene.environmentIntensity=.58;citySky=hdr;scene.background=hdr;scene.backgroundIntensity=.85;scene.backgroundRotation.y=1.1;pm.dispose()}catch(e){console.warn('HDRI:',e.message)}
 loadText('Memuat variasi mobil buatan Rizal…');rijalFleet=await loadRijalFleet(worldAssetURL);await loadTrees(gl);makeAgents();await setupPlayer();
 selectionMarker=new T.Group();const ring=new T.Mesh(new T.RingGeometry(1.6,1.83,40),new T.MeshBasicMaterial({color:0xcdf8a0,side:T.DoubleSide,depthTest:true}));ring.rotation.x=-Math.PI/2;selectionMarker.add(ring);const arrow=new T.Mesh(new T.ConeGeometry(.45,.95,3),new T.MeshBasicMaterial({color:0xcdf8a0}));arrow.rotation.x=Math.PI/2;arrow.position.z=.75;selectionMarker.add(arrow);selectionMarker.visible=false;scene.add(selectionMarker);
 rain=rainField(scene,700);setMode('drive');applyQuality();setCityWeather('clear');$('loading').hidden=true;requestAnimationFrame(loop)
}
for(const id of ['drive','tour'])$(id).addEventListener('click',()=>route&&setMode(id));
$('panelToggle').addEventListener('click',()=>{if(matchMedia('(max-width:900px)').matches){$('panel').classList.remove('closed');$('panel').classList.toggle('open')}else $('panel').classList.toggle('closed');requestAnimationFrame(()=>renderer&&resize())});$('panelClose').addEventListener('click',()=>$('panel').classList.remove('open'));
for(const id of ['green','red'])$(id).addEventListener('input',()=>{$(id+'Val').textContent=$(id).value;if(traffic)traffic[id]=Number($(id).value)});
$('density').addEventListener('change',()=>traffic&&makeAgents());$('reset').addEventListener('click',()=>{if(traffic){makeAgents();resetDrive()}});$('pause').addEventListener('click',()=>{paused=!paused;$('pause').textContent=paused?'Lanjut':'Jeda'});$('export').addEventListener('click',downloadCSV);$('quality').addEventListener('change',()=>renderer&&applyQuality());window.addEventListener('resize',()=>{if(matchMedia('(max-width:900px)').matches)$('panel').classList.remove('closed');renderer&&resize()});
$('savedView').onchange=e=>setTour(e.target.value);$('vehicleType').onchange=e=>chooseVehicle(e.target.value);$('weather').onchange=e=>scene&&setCityWeather(e.target.value);$('driveReset').onclick=()=>{if(player){driveCam=0;orbitYaw=0;orbitPitch=.36;orbitZoom=1;$('driveCamera').textContent='Chase';resetDrive()}};
$('driveCamera').onclick=()=>{if(player){driveCam=(driveCam+1)%4;orbitYaw=0;orbitPitch=.36;orbitZoom=1;$('driveCamera').textContent=['Chase','Scenic','Bonnet','Orbit'][driveCam];placePlayer(0,true)}};
$('mapShortcut').onclick=()=>{if(route){$('savedView').value='overview';setMode('tour')}};
$('putHere').onclick=putHere;$('flipSpawn').onclick=()=>selection&&selectRoad(selection.clickX,selection.clickZ,selection.radius,!selection.flip);
const canvas=$('world'),pointers=new Map();let down=null,pinch=0;
canvas.addEventListener('pointerdown',e=>{pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pointers.size===1)down={x:e.clientX,y:e.clientY,moved:false};else if(down)down.moved=true;if(mode==='drive')canvas.setPointerCapture(e.pointerId)});
canvas.addEventListener('pointermove',e=>{
 const prev=pointers.get(e.pointerId);if(!prev)return;
 if(down&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>5)down.moved=true;
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(mode!=='drive')return;
 if(pointers.size===2){const [a,b]=[...pointers.values()],d=Math.hypot(a.x-b.x,a.y-b.y);if(pinch>0)orbitZoom=clamp(orbitZoom*pinch/Math.max(1,d),.52,2.5);pinch=d;return}
 if(down?.moved){if(driveCam===2){driveCam=3;$('driveCamera').textContent='Orbit'}orbitYaw-= (e.clientX-prev.x)*.008;orbitPitch=clamp(orbitPitch+(e.clientY-prev.y)*.006,.08,1.35)}
});
function endPointer(e,cancel=false){
 pointers.delete(e.pointerId);pinch=0;
 if(!cancel&&mode==='tour'&&down&&!down.moved&&!pointers.size){const r=canvas.getBoundingClientRect(),ray=new T.Raycaster();ray.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),cam);const p=ray.ray.intersectPlane(new T.Plane(V(0,1,0),-.035),V());if(p)selectRoad(p.x,p.z,cam.position.y>70?22:12)}
 if(!pointers.size)down=null;
}
canvas.addEventListener('pointerup',e=>endPointer(e));canvas.addEventListener('pointercancel',e=>endPointer(e,true));
canvas.addEventListener('wheel',e=>{if(mode==='drive'&&driveCam!==2){e.preventDefault();orbitZoom=clamp(orbitZoom*Math.exp(e.deltaY*.001),.52,2.5)}},{passive:false});
$('map').addEventListener('click',e=>{if(mode==='drive'){$('savedView').value='driver';setMode('tour');return}const r=e.currentTarget.getBoundingClientRect();selectRoad(((e.clientX-r.left)/r.width-.5)*1040,((e.clientY-r.top)/r.height-.5)*1040,25)});
const keyName=k=>({ArrowUp:'w',ArrowDown:'s',ArrowLeft:'a',ArrowRight:'d'}[k]||k.toLowerCase());function control(k){if(!player)return;keys.add(k)}
addEventListener('keydown',e=>{if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;const k=keyName(e.key);if(['w','s','a','d',' ','q','e'].includes(k)){e.preventDefault();control(k)}});addEventListener('keyup',e=>keys.delete(keyName(e.key)));
function releaseKeys(){keys.clear();document.querySelectorAll('.pressed').forEach(b=>b.classList.remove('pressed'))}addEventListener('blur',releaseKeys);document.addEventListener('visibilitychange',releaseKeys);
for(const b of document.querySelectorAll('[data-key]')){b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);control(b.dataset.key);b.classList.add('pressed')};for(const ev of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(ev,()=>{keys.delete(b.dataset.key);b.classList.remove('pressed')})}
window.PILAR_CITY={state,get ready(){return !!player&&Number.isFinite(state.x)&&$('loading').hidden},get mode(){return mode},setMode,chooseVehicle,setCityWeather,resetDrive,selectRoad,putHere,get selection(){return selection},get spawnPose(){return spawnPose&&{...spawnPose}},get world(){return world},get pose(){return player?{x:state.x,z:state.z,yaw:state.yaw}:null},get player(){return player},get scene(){return scene},get renderer(){return renderer},get camera(){return cam},get traffic(){return traffic},get probe(){return probe}};
boot().catch(e=>{console.error(e);loadText('Tidak dapat memuat kota: '+e.message+' · Coba Chrome/Edge dengan WebGL 2 dan buka melalui PILAR Hub.')});
